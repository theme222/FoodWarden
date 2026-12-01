#ifndef BLE_GATT_H_
#define BLE_GATT_H_

#include <Arduino.h>
#include <NimBLEDevice.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/event_groups.h>
#include <stdint.h>
#include <string.h>
#include <sys/time.h>

#include "config.h"
#include "crypto.h"
#include "node_state.h"

#if __has_include("secrets.h")
#include "secrets.h"
#ifndef FRIDGE_HAVE_SECRETS
#define FRIDGE_HAVE_SECRETS 1
#endif
#endif

// NimBLE GATT Server for Node 'F' per interface/FUC.md:
//   Service   0000FFF0-0000-1000-8000-00805F9B34FB
//   FFF1      encrypted telemetry (Read, Notify)
//   FFF2      8-byte little-endian Unix timestamp (Write, Read)

namespace fridge_ble_detail {
enum {
  EVT_CONNECTED = 1 << 0,
  EVT_DISCONNECTED = 1 << 1,
  EVT_TIME_WRITTEN = 1 << 2,
  EVT_SUBSCRIBED = 1 << 3,
  EVT_READ = 1 << 4,
};

inline NimBLEServer *server = nullptr;
inline NimBLECharacteristic *telemetry_chr = nullptr;
inline NimBLECharacteristic *time_chr = nullptr;
inline EventGroupHandle_t events = nullptr;
inline NodeState *session_state = nullptr; // valid only inside bleGattRunSession
inline volatile uint16_t conn_handle = 0xFFFF;
inline volatile bool packet_ready = false; // FFF1 holds this session's packet
inline bool ble_ready = false;

inline const char *activeNodeId() {
#ifdef FRIDGE_NODE_ID
  return FRIDGE_NODE_ID;
#else
  return fridge_config::DEFAULT_NODE_ID;
#endif
}

inline void applyTimeSync(uint64_t new_unix_s) {
  struct timeval now;
  gettimeofday(&now, nullptr);
  const int64_t delta = static_cast<int64_t>(new_unix_s) - static_cast<int64_t>(now.tv_sec);

  struct timeval tv;
  tv.tv_sec = static_cast<time_t>(new_unix_s);
  tv.tv_usec = 0;
  settimeofday(&tv, nullptr);

  // Samples buffered before the sync were stamped with the old clock; shifting
  // by the same delta keeps their spacing exact.
  if (session_state != nullptr) {
    for (uint8_t i = 0; i < session_state->sample_count; i++) {
      session_state->samples[i].timestamp_s += static_cast<uint64_t>(delta);
    }
  }
}

class ServerCallbacks : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer *, ble_gap_conn_desc *desc) override {
    conn_handle = desc->conn_handle;
    xEventGroupSetBits(events, EVT_CONNECTED);
  }
  void onDisconnect(NimBLEServer *) override {
    conn_handle = 0xFFFF;
    xEventGroupSetBits(events, EVT_DISCONNECTED);
  }
};

class TimeCallbacks : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *chr) override {
    NimBLEAttValue value = chr->getValue();
    if (value.size() != 8) return; // FUC.md: exactly 8 bytes (uint64_t, LE)
    uint64_t ts = 0;
    memcpy(&ts, value.data(), 8); // ESP32 is little-endian
    applyTimeSync(ts);
    xEventGroupSetBits(events, EVT_TIME_WRITTEN);
  }
};

class TelemetryCallbacks : public NimBLECharacteristicCallbacks {
  // A read before the packet is in place returns a stale/empty value: not a delivery.
  void onRead(NimBLECharacteristic *) override {
    if (packet_ready) xEventGroupSetBits(events, EVT_READ);
  }
  void onSubscribe(NimBLECharacteristic *, ble_gap_conn_desc *, uint16_t sub_value) override {
    if (sub_value & 1) xEventGroupSetBits(events, EVT_SUBSCRIBED); // notifications on
  }
};

inline ServerCallbacks server_callbacks;
inline TimeCallbacks time_callbacks;
inline TelemetryCallbacks telemetry_callbacks;

inline bool waitDisconnected() {
  return (xEventGroupWaitBits(events, EVT_DISCONNECTED, pdFALSE, pdFALSE,
                              pdMS_TO_TICKS(fridge_config::BLE_DISCONNECT_WAIT_MS)) &
          EVT_DISCONNECTED) != 0;
}

// FUC.md §6: the Gateway closes the link once it has the packet. Waiting for
// that also gives a queued (unacknowledged) notification time to go out before
// the link is torn down. If it does not close in time, force it.
inline void disconnectPeer(bool let_peer_close) {
  if (let_peer_close && waitDisconnected()) return;
  if (conn_handle != 0xFFFF) server->disconnect(conn_handle);
  waitDisconnected();
}
} // namespace fridge_ble_detail

// Upper bound of the waits inside one bleGattRunSession() call.
inline uint32_t bleGattMaxSessionMs(uint32_t adv_timeout_ms) {
  return adv_timeout_ms + fridge_config::BLE_TIME_SYNC_WAIT_MS +
         fridge_config::BLE_DELIVERY_WAIT_MS + 2 * fridge_config::BLE_DISCONNECT_WAIT_MS;
}

// Bring up the NimBLE stack and the FUC.md GATT table.
inline void bleGattInit() {
  if (fridge_ble_detail::ble_ready) return;
  fridge_ble_detail::events = xEventGroupCreate();

  NimBLEDevice::init(fridge_config::BLE_DEVICE_NAME);
  NimBLEDevice::setMTU(fridge_config::BLE_PREFERRED_MTU);

  fridge_ble_detail::server = NimBLEDevice::createServer();
  // false: server_callbacks is static, so NimBLEDevice::deinit(true) must not delete it.
  fridge_ble_detail::server->setCallbacks(&fridge_ble_detail::server_callbacks, false);
  fridge_ble_detail::server->advertiseOnDisconnect(false);

  NimBLEService *service =
      fridge_ble_detail::server->createService(fridge_config::BLE_UUID_SERVICE);
  fridge_ble_detail::telemetry_chr = service->createCharacteristic(
      fridge_config::BLE_UUID_TELEMETRY, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY);
  fridge_ble_detail::telemetry_chr->setCallbacks(&fridge_ble_detail::telemetry_callbacks);
  fridge_ble_detail::time_chr = service->createCharacteristic(
      fridge_config::BLE_UUID_TIME_SYNC, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::WRITE);
  fridge_ble_detail::time_chr->setCallbacks(&fridge_ble_detail::time_callbacks);
  const uint64_t zero = 0;
  fridge_ble_detail::time_chr->setValue(reinterpret_cast<const uint8_t *>(&zero), sizeof(zero));
  service->start();

  NimBLEAdvertising *adv = NimBLEDevice::getAdvertising();
  adv->addServiceUUID(fridge_config::BLE_UUID_SERVICE);
  adv->setScanResponse(true);
  fridge_ble_detail::ble_ready = true;
}

// Run one send session (call from the BLE task only).
inline SendOutcome bleGattRunSession(NodeState &state, uint32_t adv_timeout_ms) {
#ifndef FRIDGE_HAVE_SECRETS
  (void)state;
  (void)adv_timeout_ms;
  return SEND_FAILED; // cannot encrypt without AES_KEY
#else
  bleGattInit(); // lazy: the radio is only powered up when there is something to send
  fridge_ble_detail::session_state = &state;
  fridge_ble_detail::packet_ready = false;
  xEventGroupClearBits(fridge_ble_detail::events, 0xFF);

  // Consume one sequence counter per transmission attempt BEFORE advertising so
  // failed connections leave a visible gap for Gateway 'C' PDRTracker while
  // keeping every (salt, counter) IV unique.
  const uint32_t counter = nodeStateNextCounter(state);
  const char *node_id = fridge_ble_detail::activeNodeId();

  NimBLEAdvertising *adv = NimBLEDevice::getAdvertising();
  const uint64_t adv_start_us = static_cast<uint64_t>(esp_timer_get_time());
  Serial.printf("[TIMING] node=%s evt=BLE_ADV_START t_us=%llu counter=%lu buf=%u\n", node_id,
                static_cast<unsigned long long>(adv_start_us),
                static_cast<unsigned long>(counter), state.sample_count);
  adv->start();

  // 1. Wait for the Gateway to connect.
  EventBits_t bits =
      xEventGroupWaitBits(fridge_ble_detail::events, fridge_ble_detail::EVT_CONNECTED, pdFALSE,
                          pdFALSE, pdMS_TO_TICKS(adv_timeout_ms));
  adv->stop();
  if (!(bits & fridge_ble_detail::EVT_CONNECTED)) {
    fridge_ble_detail::session_state = nullptr;
    return SEND_NO_CONNECTION;
  }

  const uint64_t conn_us = static_cast<uint64_t>(esp_timer_get_time());
  Serial.printf("[TIMING] node=%s evt=BLE_CONN t_us=%llu adv_us=%llu\n", node_id,
                static_cast<unsigned long long>(conn_us),
                static_cast<unsigned long long>(conn_us - adv_start_us));

  SendOutcome outcome = SEND_FAILED;

  // 2. Wait for the Gateway to write the time (FUC.md §6 step order).
  bits = xEventGroupWaitBits(
      fridge_ble_detail::events,
      fridge_ble_detail::EVT_TIME_WRITTEN | fridge_ble_detail::EVT_DISCONNECTED, pdFALSE, pdFALSE,
      pdMS_TO_TICKS(fridge_config::BLE_TIME_SYNC_WAIT_MS));
  if (bits & fridge_ble_detail::EVT_TIME_WRITTEN) {
    const uint64_t sync_us = static_cast<uint64_t>(esp_timer_get_time());
    Serial.printf("[TIMING] node=%s evt=BLE_TIME_SYNC t_us=%llu sync_us=%llu\n", node_id,
                  static_cast<unsigned long long>(sync_us),
                  static_cast<unsigned long long>(sync_us - conn_us));
  }
  if (!(bits & fridge_ble_detail::EVT_DISCONNECTED)) {
    // 3. Encrypt and expose the telemetry using this attempt's unique counter.
    uint8_t packet[TELEMETRY_MAX_PACKET_LEN];
    const size_t len = buildEncryptedPacket(AES_KEY, node_id, state.session_salt, counter,
                                            state.samples, state.sample_count, packet,
                                            sizeof(packet));
    if (len > 0) {
      if constexpr (fridge_config::LOG_PACKETS) {
        // Debug aid: feed this line to tools/decrypt_packet.py to validate the packet.
        Serial.print("packet=");
        for (size_t i = 0; i < len; i++) Serial.printf("%02x", packet[i]);
        Serial.println();
      }
      fridge_ble_detail::telemetry_chr->setValue(packet, len);
      fridge_ble_detail::packet_ready = true;

      // 4. Deliver: notify if subscribed and MTU fits the whole packet, else
      //    the Gateway reads the value (ATT long read).
      const uint16_t conn = fridge_ble_detail::conn_handle;
      const bool can_notify =
          conn != 0xFFFF && fridge_ble_detail::server->getPeerMTU(conn) >= len + 3;
      const EventBits_t wanted =
          fridge_ble_detail::EVT_READ | fridge_ble_detail::EVT_DISCONNECTED |
          (can_notify ? static_cast<EventBits_t>(fridge_ble_detail::EVT_SUBSCRIBED) : 0);
      bits = xEventGroupWaitBits(fridge_ble_detail::events, wanted, pdFALSE, pdFALSE,
                                 pdMS_TO_TICKS(fridge_config::BLE_DELIVERY_WAIT_MS));
      if (can_notify && (bits & fridge_ble_detail::EVT_SUBSCRIBED)) {
        fridge_ble_detail::telemetry_chr->notify();
        outcome = SEND_OK;
      } else if (bits & fridge_ble_detail::EVT_READ) {
        outcome = SEND_OK;
      }
      if (outcome == SEND_OK) {
        const uint64_t tx_ok_us = static_cast<uint64_t>(esp_timer_get_time());
        Serial.printf(
            "[TIMING] node=%s evt=BLE_TX_OK t_us=%llu counter=%lu samples=%u tx_us=%llu\n",
            node_id, static_cast<unsigned long long>(tx_ok_us),
            static_cast<unsigned long>(counter), state.sample_count,
            static_cast<unsigned long long>(tx_ok_us - conn_us));
      }
    }
  }

  fridge_ble_detail::disconnectPeer(outcome == SEND_OK);
  fridge_ble_detail::packet_ready = false;
  fridge_ble_detail::session_state = nullptr;
  return outcome;
#endif
}

// Stop BLE and release its resources before deep sleep.
inline void bleGattShutdown() {
  if (!fridge_ble_detail::ble_ready) return;
  NimBLEDevice::deinit(true);
  fridge_ble_detail::ble_ready = false;
}

#endif // BLE_GATT_H_
