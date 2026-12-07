#ifndef DOOR_MQTT_COMM_TASK_H_
#define DOOR_MQTT_COMM_TASK_H_

#include <Arduino.h>
#include <PubSubClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <esp_system.h>
#include <esp_wifi.h>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>
#include <freertos/task.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/time.h>
#include <time.h>

#include "config.h"
#include "controllers.h"
#include "protocol_codec.h"
#include "rtos_state.h"
#include "secrets.h"
#include "types.h"

// ==============================================================================
// Node 'D' (Door Closer Actuator) — vMqttCommTask (Priority 2, Core 0)
// Manages Wi-Fi & TLS 1.2/1.3 MQTTS connection to Gateway 'C', LWT lifecycle,
// time synchronization, 1 Hz telemetry, and event/command queuing (E4, E5).
// ==============================================================================

namespace door_tasks {

inline void notifyMotorNetworkLostIfClosing() {
  const door_types::SharedDoorStatus snap = door_rtos::getSharedStatus();
  if (snap.motor_state == door_types::MotorState::CLOSING &&
      door_rtos::state().motor_task_handle != nullptr) {
    xTaskNotify(door_rtos::state().motor_task_handle,
                door_types::NOTIFY_NETWORK_LOST, eSetBits);
  }
}

inline void handleIncomingMqttMessage(char* topic, uint8_t* payload,
                                      unsigned int length) {
  if (topic == nullptr || payload == nullptr || length == 0) {
    return;
  }
  const char* raw = reinterpret_cast<const char*>(payload);

  if (strcmp(topic, door_config::TOPIC_DOOR_TIME_RES) == 0) {
    uint64_t epoch_s = 0;
    if (door_protocol::parseTimeResJson(raw, length, DOOR_NODE_ID, epoch_s)) {
      door_rtos::setUnixTimestamp(epoch_s);
      door_controllers::setStatusLed(door_controllers::StatusLed::NTP, true);
      Serial.printf("[TIME] Synced Unix epoch: %llu\n",
                    static_cast<unsigned long long>(epoch_s));
    }
    return;
  }

  if (strcmp(topic, door_config::TOPIC_DOOR_CMD) == 0) {
    door_types::DoorCommandMsg cmd;
    if (!door_protocol::parseDoorCommandJson(raw, length, DOOR_NODE_ID, cmd)) {
      Serial.println("[MQTTS] Ignored invalid or foreign command payload");
      return;
    }
    const uint64_t rx_us = door_rtos::nowUs();
    door_rtos::state().mqtt_rx_us = rx_us;
    Serial.printf("[TIMING] node=%s evt=MQTT_RX t_us=%llu action=%s cmd_id=%s\n",
                  DOOR_NODE_ID, static_cast<unsigned long long>(rx_us),
                  (cmd.action == door_types::CommandAction::ABORT) ? "ABORT"
                                                                   : "CLOSE_DOOR",
                  cmd.cmd_id);

    if (cmd.action == door_types::CommandAction::ABORT) {
      Serial.printf("[MQTTS <- CMD] ABORT (cmd_id=%s, reason=%s)\n",
                    cmd.cmd_id, cmd.reason);
      door_rtos::updateMqttState(true, cmd.cmd_id);
      if (door_rtos::state().motor_task_handle != nullptr) {
        xTaskNotify(door_rtos::state().motor_task_handle,
                    door_types::NOTIFY_REMOTE_ABORT, eSetBits);
      }
      return;
    }
    Serial.printf("[MQTTS <- CMD] CLOSE_DOOR (cmd_id=%s, timeout_s=%lu)\n",
                  cmd.cmd_id, static_cast<unsigned long>(cmd.timeout_s));
    QueueHandle_t in_q = door_rtos::state().incoming_queue;
    if (in_q != nullptr) {
      xQueueSend(in_q, &cmd, 0);
    }
  }
}

inline volatile uint8_t g_consecutive_auth_expire = 0;
inline volatile bool g_wifi_mac_rotation_needed   = false;

inline uint32_t nextBackoffMs(uint32_t current_ms,
                              uint32_t max_ms = door_config::RECONNECT_BACKOFF_MAX_MS) {
  const uint32_t doubled = current_ms * 2UL;
  return (doubled > max_ms) ? max_ms : doubled;
}

inline void startWifiSta(bool reset_radio, bool rotate_mac = false) {
  if (reset_radio) {
    // Tear down STA cleanly and wait for Core 0 Wi-Fi task to finish before
    // re-associating; immediate WiFi.disconnect()+begin() races and stalls ESP32 STA.
    WiFi.disconnect(true, false);
    vTaskDelay(pdMS_TO_TICKS(door_config::WIFI_RESET_SETTLE_MS));
  }
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);

  if (rotate_mac) {
    // Pi-top's wpa_supplicant AP (`wlan_ap0`) holds abruptly-disconnected STA MACs
    // for 600s and rejects re-auth with reason=2 (AUTH_EXPIRE). Rotating to a fresh
    // locally-administered unicast MAC bypasses the stale AP table immediately.
    uint8_t mac[6] = {0};
    WiFi.macAddress(mac);
    const uint32_t rnd = esp_random();
    mac[0] = static_cast<uint8_t>((mac[0] | 0x02U) & 0xFEU);
    mac[4] = static_cast<uint8_t>((rnd >> 8) & 0xFFU);
    mac[5] = static_cast<uint8_t>(rnd & 0xFFU);
    const esp_err_t mac_err = esp_wifi_set_mac(WIFI_IF_STA, mac);
    if (mac_err == ESP_OK) {
      Serial.printf(
          "[WIFI] Rotated STA MAC to %02X:%02X:%02X:%02X:%02X:%02X (bypass stale AP entry)\n",
          mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
    } else {
      Serial.printf("[WIFI] esp_wifi_set_mac failed (err=%d)\n",
                    static_cast<int>(mac_err));
    }
  }

  g_consecutive_auth_expire  = 0;
  g_wifi_mac_rotation_needed = false;

  // Node 'D' is 12V mains-powered: disable modem sleep so Pi-top's brcmfmac AP
  // never drops inbound CLOSE_DOOR / ABORT / PINGRESP packets for a sleeping STA.
  WiFi.setSleep(false);
  WiFi.setAutoReconnect(true);
  // Allow WPA1 (in addition to WPA2) so Node 'D' can join the Pi-top AP
  // (`raspberrypi-27D7` advertises WPA1); MQTT traffic remains TLS-encrypted.
  WiFi.setMinSecurity(WIFI_AUTH_WPA_PSK);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

inline bool connectMqttWithTls(WiFiClientSecure& tls_client, PubSubClient& mqtt) {
  // Ensure ESP32 POSIX clock is past the CA cert's notBefore (Nov 10 2026)
  // before mbedtls validates X.509 dates (cold boot starts at 1970-01-01).
  if (time(nullptr) < 1794800000L) {
    struct timeval tv;
    tv.tv_sec  = 1794800000L;  // 2026-11-16 baseline for TLS cert date check
    tv.tv_usec = 0;
    settimeofday(&tv, nullptr);
  }

  if (door_config::MQTT_TLS_SERVER_CN != nullptr) {
    IPAddress broker_ip;
    if (!WiFi.hostByName(MQTT_BROKER_HOST, broker_ip)) {
      Serial.printf("[MQTTS] Failed to resolve broker host '%s'\n",
                    MQTT_BROKER_HOST);
      return false;
    }
    tls_client.stop();
    if (!tls_client.connect(broker_ip, MQTT_BROKER_PORT,
                            door_config::MQTT_TLS_SERVER_CN, MQTT_TLS_CA_CERT,
                            nullptr, nullptr)) {
      char err_buf[128] = {0};
      const int err_code = tls_client.lastError(err_buf, sizeof(err_buf));
      Serial.printf("[MQTTS] TLS handshake failed (CN=%s, code=%d: %s)\n",
                    door_config::MQTT_TLS_SERVER_CN, err_code, err_buf);
      return false;
    }
    Serial.printf("[MQTTS] TLS verified (host=%s, CN=%s)\n", MQTT_BROKER_HOST,
                  door_config::MQTT_TLS_SERVER_CN);
  }

  char lwt_buf[128];
  door_protocol::serializeStatusJson(DOOR_NODE_ID, false, 0, lwt_buf,
                                     sizeof(lwt_buf));

  char client_id[32];
  snprintf(client_id, sizeof(client_id), "foodwarden-%s", DOOR_NODE_ID);

  if (!mqtt.connect(client_id, MQTT_USERNAME, MQTT_PASSWORD,
                    door_config::TOPIC_DOOR_STATUS, 1, true, lwt_buf)) {
    tls_client.stop();
    return false;
  }

  char status_buf[128];
  door_protocol::serializeStatusJson(DOOR_NODE_ID, true,
                                     door_rtos::getUnixTimestamp(), status_buf,
                                     sizeof(status_buf));
  mqtt.publish(door_config::TOPIC_DOOR_STATUS, status_buf, true);

  mqtt.subscribe(door_config::TOPIC_DOOR_CMD, 1);
  mqtt.subscribe(door_config::TOPIC_DOOR_TIME_RES, 1);

  char req_buf[64];
  door_protocol::serializeTimeReqJson(DOOR_NODE_ID, req_buf, sizeof(req_buf));
  mqtt.publish(door_config::TOPIC_DOOR_TIME_REQ, req_buf);
  return true;
}

inline const char* doorEventTypeName(door_types::DoorEventType type) {
  switch (type) {
    case door_types::DoorEventType::CLOSING:
      return "CLOSING";
    case door_types::DoorEventType::SUCCESS:
      return "SUCCESS";
    case door_types::DoorEventType::OBSTRUCTION_ERROR:
      return "OBSTRUCTION_ERROR";
    case door_types::DoorEventType::ABORTED:
      return "ABORTED";
    case door_types::DoorEventType::TIMEOUT_ERROR:
      return "TIMEOUT_ERROR";
    case door_types::DoorEventType::FAULT_LOCKOUT:
      return "FAULT_LOCKOUT";
  }
  return "UNKNOWN";
}

inline void flushOutgoingDoorEvents(PubSubClient& mqtt) {
  QueueHandle_t out_q = door_rtos::state().outgoing_queue;
  if (out_q == nullptr || !mqtt.connected()) {
    return;
  }
  door_types::DoorEventMsg evt;
  char json_buf[256];
  while (xQueuePeek(out_q, &evt, 0) == pdTRUE) {
    const size_t n = door_protocol::serializeDoorEventJson(
        DOOR_NODE_ID, evt, json_buf, sizeof(json_buf));
    if (n > 0 && mqtt.publish(door_config::TOPIC_DOOR_EVENT, json_buf)) {
      const uint64_t tx_us = door_rtos::nowUs();
      Serial.printf("[TIMING] node=%s evt=MQTT_TX_EVENT t_us=%llu type=%s ack_cmd_id=%s\n",
                    DOOR_NODE_ID, static_cast<unsigned long long>(tx_us),
                    doorEventTypeName(evt.type),
                    (evt.ack_cmd_id[0] != '\0') ? evt.ack_cmd_id : "-");
      Serial.printf("[MQTTS -> EVENT] %s\n", json_buf);
      xQueueReceive(out_q, &evt, 0);
    } else {
      break;  // Retry on next loop tick if publish failed
    }
  }
}

inline void vMqttCommTask(void* pvParameters) {
  (void)pvParameters;

  WiFi.onEvent(
      [](WiFiEvent_t event, WiFiEventInfo_t info) {
        (void)event;
        const uint8_t reason = info.wifi_sta_disconnected.reason;
        Serial.printf("[WIFI] STA disconnected event (reason=%u)\n",
                      static_cast<unsigned int>(reason));
        if (reason == WIFI_REASON_AUTH_EXPIRE) {
          const uint8_t count = static_cast<uint8_t>(g_consecutive_auth_expire + 1U);
          g_consecutive_auth_expire = count;
          if (count >= door_config::WIFI_AUTH_EXPIRE_ROTATE_THRESHOLD) {
            g_wifi_mac_rotation_needed = true;
          }
        }
      },
      ARDUINO_EVENT_WIFI_STA_DISCONNECTED);

  Serial.printf("[WIFI] Connecting to SSID '%s'...\n", WIFI_SSID);
  startWifiSta(false);

  WiFiClientSecure tls_client;
  tls_client.setCACert(MQTT_TLS_CA_CERT);
  tls_client.setTimeout(door_config::MQTT_SOCKET_TIMEOUT_S);
  tls_client.setHandshakeTimeout(door_config::MQTT_SOCKET_TIMEOUT_S);

  PubSubClient mqtt(tls_client);
  mqtt.setServer(MQTT_BROKER_HOST, MQTT_BROKER_PORT);
  mqtt.setCallback(handleIncomingMqttMessage);
  mqtt.setBufferSize(512);
  mqtt.setKeepAlive(door_config::MQTT_KEEPALIVE_S);
  mqtt.setSocketTimeout(door_config::MQTT_SOCKET_TIMEOUT_S);

  bool was_wifi_up          = false;
  bool was_mqtt_up          = false;
  uint32_t wifi_backoff_ms  = door_config::WIFI_CONNECT_TIMEOUT_MS;
  uint32_t mqtt_backoff_ms  = door_config::RECONNECT_BACKOFF_MIN_MS;
  uint32_t next_wifi_try_ms = millis() + wifi_backoff_ms;
  uint32_t next_mqtt_try_ms = 0;
  uint32_t last_telemetry_ms = 0;
  uint32_t last_time_req_ms  = 0;
  bool has_published_tele    = false;
  bool last_tele_ir_closed   = false;
  door_types::MotorState last_tele_motor_state =
      door_types::MotorState::HOMING_ON_BOOT;

  for (;;) {
    const uint32_t now_ms = millis();
    const bool wifi_up    = (WiFi.status() == WL_CONNECTED);

    if (wifi_up != was_wifi_up) {
      door_controllers::setStatusLed(door_controllers::StatusLed::WIFI, wifi_up);
      if (wifi_up) {
        g_consecutive_auth_expire  = 0;
        g_wifi_mac_rotation_needed = false;
        Serial.printf("[WIFI] Connected! IP=%s RSSI=%ld dBm\n",
                      WiFi.localIP().toString().c_str(),
                      static_cast<long>(WiFi.RSSI()));
        wifi_backoff_ms  = door_config::WIFI_CONNECT_TIMEOUT_MS;
        next_mqtt_try_ms = now_ms;
      } else {
        Serial.println("[WIFI] Disconnected from AP");
        notifyMotorNetworkLostIfClosing();
        // Give ESP32 auto-reconnect a full window before doing a hard STA reset.
        wifi_backoff_ms  = door_config::WIFI_CONNECT_TIMEOUT_MS;
        next_wifi_try_ms = now_ms + wifi_backoff_ms;
      }
      was_wifi_up = wifi_up;
    }

    if (!wifi_up) {
      if (was_mqtt_up) {
        was_mqtt_up = false;
        tls_client.stop();
        door_rtos::updateMqttState(false, nullptr);
        door_controllers::setStatusLed(door_controllers::StatusLed::IOT, false);
      }
      if (g_wifi_mac_rotation_needed) {
        Serial.println(
            "[WIFI] Repeated AUTH_EXPIRE (reason=2) -> resetting STA with fresh MAC...");
        startWifiSta(true, true);
        wifi_backoff_ms  = door_config::WIFI_CONNECT_TIMEOUT_MS;
        next_wifi_try_ms = millis() + wifi_backoff_ms;
      } else if (static_cast<int32_t>(now_ms - next_wifi_try_ms) >= 0) {
        Serial.printf(
            "[WIFI] Clean radio reset & reconnect to '%s' (status=%d, next=%lu ms)...\n",
            WIFI_SSID, static_cast<int>(WiFi.status()),
            static_cast<unsigned long>(wifi_backoff_ms));
        startWifiSta(true, false);
        next_wifi_try_ms = millis() + wifi_backoff_ms;
        wifi_backoff_ms  = nextBackoffMs(wifi_backoff_ms,
                                         door_config::WIFI_RECONNECT_MAX_MS);
      }
      vTaskDelay(pdMS_TO_TICKS(door_config::MQTT_LOOP_INTERVAL_MS));
      continue;
    }

    const bool mqtt_up = mqtt.connected();
    if (mqtt_up != was_mqtt_up) {
      door_rtos::updateMqttState(mqtt_up, nullptr);
      door_controllers::setStatusLed(door_controllers::StatusLed::IOT, mqtt_up);
      if (!mqtt_up) {
        Serial.println("[MQTTS] Connection lost");
        notifyMotorNetworkLostIfClosing();
      }
      was_mqtt_up = mqtt_up;
    }

    if (!mqtt_up) {
      if (static_cast<int32_t>(now_ms - next_mqtt_try_ms) >= 0) {
        Serial.printf("[MQTTS] Connecting to %s:%u...\n", MQTT_BROKER_HOST,
                      static_cast<unsigned int>(MQTT_BROKER_PORT));
        if (connectMqttWithTls(tls_client, mqtt)) {
          Serial.println(
              "[MQTTS] Connected! Published ONLINE & subscribed to cmd/time");
          mqtt_backoff_ms  = door_config::RECONNECT_BACKOFF_MIN_MS;
          last_time_req_ms = now_ms;
          door_rtos::updateMqttState(true, nullptr);
          door_controllers::setStatusLed(door_controllers::StatusLed::IOT, true);
          was_mqtt_up = true;
        } else {
          Serial.printf("[MQTTS] Connect failed (rc=%d) — retry in %lu ms\n",
                        mqtt.state(),
                        static_cast<unsigned long>(mqtt_backoff_ms));
          next_mqtt_try_ms = now_ms + mqtt_backoff_ms;
          mqtt_backoff_ms  = nextBackoffMs(mqtt_backoff_ms);
        }
      }
      vTaskDelay(pdMS_TO_TICKS(door_config::MQTT_LOOP_INTERVAL_MS));
      continue;
    }

    mqtt.loop();
    flushOutgoingDoorEvents(mqtt);

    const door_types::SharedDoorStatus tele_snap = door_rtos::getSharedStatus();
    const bool tele_state_changed =
        !has_published_tele ||
        (tele_snap.ir_door_closed != last_tele_ir_closed) ||
        (tele_snap.motor_state != last_tele_motor_state);
    const uint32_t tele_elapsed_ms = now_ms - last_telemetry_ms;
    if (tele_elapsed_ms >= door_config::TELEMETRY_INTERVAL_MS ||
        (tele_state_changed && tele_elapsed_ms >= 100UL)) {
      last_telemetry_ms = now_ms;
      char tele_buf[256];
      if (door_protocol::serializeTelemetryJson(
              DOOR_NODE_ID, door_rtos::getUnixTimestamp(), tele_snap, tele_buf,
              sizeof(tele_buf)) > 0 &&
          mqtt.publish(door_config::TOPIC_DOOR_TELEMETRY, tele_buf)) {
        has_published_tele    = true;
        last_tele_ir_closed   = tele_snap.ir_door_closed;
        last_tele_motor_state = tele_snap.motor_state;
      }
    }

    const uint32_t resync_ms = door_config::TIME_RESYNC_INTERVAL_S * 1000UL;
    if ((now_ms - last_time_req_ms) >= resync_ms) {
      last_time_req_ms = now_ms;
      char req_buf[64];
      door_protocol::serializeTimeReqJson(DOOR_NODE_ID, req_buf,
                                          sizeof(req_buf));
      mqtt.publish(door_config::TOPIC_DOOR_TIME_REQ, req_buf);
    }

    vTaskDelay(pdMS_TO_TICKS(door_config::MQTT_LOOP_INTERVAL_MS));
  }
}

}  // namespace door_tasks

#endif  // DOOR_MQTT_COMM_TASK_H_
