#ifndef TASKS_H_
#define TASKS_H_

#include <Arduino.h>
#include <driver/gpio.h>
#include <driver/rtc_io.h>
#include <esp_sleep.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/event_groups.h>
#include <freertos/queue.h>
#include <freertos/task.h>
#include <sys/time.h>

#include "ble_gatt.h"
#include "config.h"
#include "door_voc_filter.h"
#include "matrix.h"
#include "matrix_text.h"
#include "node_state.h"
#include "sensors.h"
#include "telemetry_types.h"

// FreeRTOS task orchestration for Node 'F':
//   vBleGattTask (priority 4) run BLE send sessions on request
//   vSensorTask  (priority 3) sample, decide to send, then go to deep sleep
//   vDisplayTask (priority 2) button handling (ISR -> task notification) & keep-alive

namespace fridge_tasks_detail {
enum {
  EVT_READING_READY = 1 << 0,  // sensor task published g_last_reading
  EVT_FORCE_BLE = 1 << 1,      // S2: send now
  EVT_BLE_DONE = 1 << 2,       // BLE task finished the requested session
  EVT_DISPLAY_DONE = 1 << 3,   // display task is idle, OK to sleep
  EVT_KEEPALIVE_DONE = 1 << 4, // display task finished the keep-alive pulse
};

enum { NOTIFY_S1 = 1 << 0, NOTIFY_S2 = 1 << 1, NOTIFY_KEEPALIVE = 1 << 2 };

struct BleRequest {
  bool unused;
};

inline NodeState *g_state = nullptr;
inline EventGroupHandle_t g_events = nullptr;
inline QueueHandle_t g_ble_requests = nullptr;
inline TaskHandle_t g_display_task = nullptr;
inline SensorReading g_last_reading;
inline volatile SendOutcome g_ble_outcome = SEND_OK;
inline volatile bool g_s1_ran_this_wake = false;

// --- Button ISRs: do nothing but notify the display task (E2) ----------------

// Use `static` (not `inline`) on IRAM_ATTR ISRs: Xtensa GCC places COMDAT
// `inline` literal pools after `.iram1` text, causing l32r linker relocation errors.
static void IRAM_ATTR isrButtonS1() {
  BaseType_t woken = pdFALSE;
  xTaskNotifyFromISR(g_display_task, NOTIFY_S1, eSetBits, &woken);
  if (woken == pdTRUE) portYIELD_FROM_ISR();
}

static void IRAM_ATTR isrButtonS2() {
  BaseType_t woken = pdFALSE;
  xTaskNotifyFromISR(g_display_task, NOTIFY_S2, eSetBits, &woken);
  if (woken == pdTRUE) portYIELD_FROM_ISR();
}

// --- BLE task ----------------------------------------------------------------

inline void vBleGattTask(void *) {
  BleRequest request;
  for (;;) {
    if (xQueueReceive(g_ble_requests, &request, portMAX_DELAY) == pdTRUE) {
      g_ble_outcome = bleGattRunSession(*g_state, fridge_config::BLE_ADVERTISING_TIMEOUT_MS);
      xEventGroupSetBits(g_events, EVT_BLE_DONE);
    }
  }
}

// --- Display / button task ---------------------------------------------------

inline void showLiveReading() {
  xEventGroupWaitBits(g_events, EVT_READING_READY, pdFALSE, pdFALSE,
                      pdMS_TO_TICKS(fridge_config::READING_READY_WAIT_MS));
  const SensorReading &r = g_last_reading;

  char items[fridge_config::MATRIX_READING_ITEMS][fridge_config::MATRIX_READING_ITEM_LEN];
  matrixFormatReadingItems(items, r.temp_cdeg, r.voc_index, r.light_ldr);
  Serial.printf("[S1] %s %s %s\n", items[0], items[1], items[2]);

  // Scroll temperature, VOC and light one at a time, then power display off.
  if (matrixBegin()) {
    for (size_t i = 0; i < fridge_config::MATRIX_READING_ITEMS; i++) {
      if (i > 0) vTaskDelay(pdMS_TO_TICKS(fridge_config::MATRIX_ITEM_GAP_MS));
      matrixScrollText(items[i], fridge_config::MATRIX_SCROLL_STEP_MS);
    }
    matrixOff();
  }
}

inline void vDisplayTask(void *) {
  pinMode(fridge_config::PIN_BUTTON_S1, INPUT_PULLUP);
  pinMode(fridge_config::PIN_BUTTON_S2, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(fridge_config::PIN_BUTTON_S1), isrButtonS1, FALLING);
  attachInterrupt(digitalPinToInterrupt(fridge_config::PIN_BUTTON_S2), isrButtonS2, FALLING);

  // S2 woke us if wake cause is ext0; S1 cannot wake the chip, so poll at boot.
  uint32_t pending = 0;
  if (esp_sleep_get_wakeup_cause() == ESP_SLEEP_WAKEUP_EXT0) pending |= NOTIFY_S2;
  if (digitalRead(fridge_config::PIN_BUTTON_S1) == LOW) {
    pending |= NOTIFY_S1;
    g_s1_ran_this_wake = true;
  }

  bool idle_window_done = false;
  for (;;) {
    uint32_t bits = 0;
    if (pending == 0) {
      if (!idle_window_done) {
        if (xTaskNotifyWait(0, UINT32_MAX, &bits,
                            pdMS_TO_TICKS(fridge_config::DISPLAY_IDLE_WINDOW_MS)) != pdTRUE) {
          idle_window_done = true;
          xEventGroupSetBits(g_events, EVT_DISPLAY_DONE);
          xTaskNotifyWait(0, UINT32_MAX, &bits, portMAX_DELAY);
          xEventGroupClearBits(g_events, EVT_DISPLAY_DONE);
        }
      } else {
        xEventGroupSetBits(g_events, EVT_DISPLAY_DONE);
        xTaskNotifyWait(0, UINT32_MAX, &bits, portMAX_DELAY);
        xEventGroupClearBits(g_events, EVT_DISPLAY_DONE);
      }
    } else {
      bits = pending;
      pending = 0;
    }

    if (bits & NOTIFY_S2) xEventGroupSetBits(g_events, EVT_FORCE_BLE);
    if (bits & NOTIFY_S1) {
      g_s1_ran_this_wake = true;
      showLiveReading();
    }
    if (bits & NOTIFY_KEEPALIVE) {
      if (!g_s1_ran_this_wake &&
          !matrixPulseLoad(fridge_config::KEEPALIVE_BRIGHTNESS,
                           fridge_config::KEEPALIVE_PULSE_MS)) {
        Serial.println("WARNING: keep-alive matrix pulse failed (HT16K33 did not ACK)");
      }
      idle_window_done = true;
      xEventGroupSetBits(g_events, EVT_KEEPALIVE_DONE);
    }
  }
}

// --- Onboard Wi-Fi LED -------------------------------------------------------

inline void wifiLedOff() {
  gpio_set_level(static_cast<gpio_num_t>(fridge_config::PIN_LED_WIFI),
                 fridge_config::LED_OFF_LEVEL);
  gpio_set_direction(static_cast<gpio_num_t>(fridge_config::PIN_LED_WIFI), GPIO_MODE_OUTPUT);
  gpio_hold_dis(static_cast<gpio_num_t>(fridge_config::PIN_LED_WIFI));
}

inline void wifiLedHoldOffInSleep() {
  digitalWrite(fridge_config::PIN_LED_WIFI, fridge_config::LED_OFF_LEVEL);
  gpio_hold_en(static_cast<gpio_num_t>(fridge_config::PIN_LED_WIFI));
}

// --- Sensor task: orchestrates one wake cycle then sleeps --------------------

inline void goToSleep(uint32_t awake_ms) {
  const char *node_id = fridge_ble_detail::activeNodeId();
  bleGattShutdown();
  const uint64_t sleep_us = static_cast<uint64_t>(esp_timer_get_time());
  Serial.printf("[TIMING] node=%s evt=SLEEP_ENTER t_us=%llu awake_us=%llu\n", node_id,
                static_cast<unsigned long long>(sleep_us),
                static_cast<unsigned long long>(sleep_us));
  Serial.flush();

  const uint64_t cycle_ms = static_cast<uint64_t>(fridge_config::SAMPLE_INTERVAL_S) * 1000ULL;
  const uint64_t sleep_ms =
      awake_ms >= cycle_ms ? fridge_config::MIN_SLEEP_MS : (cycle_ms - awake_ms);

  esp_sleep_enable_timer_wakeup(sleep_ms * 1000ULL);
  esp_sleep_enable_ext0_wakeup(static_cast<gpio_num_t>(fridge_config::PIN_BUTTON_S2), 0);
  rtc_gpio_pullup_en(static_cast<gpio_num_t>(fridge_config::PIN_BUTTON_S2));
  rtc_gpio_pulldown_dis(static_cast<gpio_num_t>(fridge_config::PIN_BUTTON_S2));
  wifiLedHoldOffInSleep();
  esp_deep_sleep_start();
}

inline void vSensorTask(void *) {
  const uint32_t start_ms = millis();
  const uint64_t wake_us = static_cast<uint64_t>(esp_timer_get_time());
  const char *node_id = fridge_ble_detail::activeNodeId();
  NodeState &node = *g_state;

  Serial.printf("[TIMING] node=%s evt=WAKE t_us=%llu cause=%d\n", node_id,
                static_cast<unsigned long long>(wake_us),
                static_cast<int>(esp_sleep_get_wakeup_cause()));

  wifiLedOff();
  sensorsInit(node.voc);                       // algorithm state lives in RTC memory
  matrixShareBus(sensorsShareMatrixBus());     // before any S1 readout can touch Wire
  const SensorReading reading = sensorsRead(); // always feeds the VOC algorithm
  const uint64_t sensors_done_us = static_cast<uint64_t>(esp_timer_get_time());
  g_last_reading = reading;
  xEventGroupSetBits(g_events, EVT_READING_READY);

  const bool door_open = doorIsOpen(reading.light_ldr);

  SensorSample sample;
  sample.timestamp_s = static_cast<uint64_t>(time(nullptr));
  sample.temp_cdeg = reading.temp_cdeg;
  sample.voc_index =
      doorVocFilter(node.cooldown_packets_remaining, reading.light_ldr, reading.voc_index);
  sample.light_ldr = reading.light_ldr;

  nodeStateTickHoldoff(node);
  nodeStateAppend(node, sample);
  nodeStateNoteDoor(node, door_open); // light crossed the threshold -> send now

  Serial.printf("[TIMING] node=%s evt=SENSORS_DONE t_us=%llu door=%d buf=%u read_us=%llu\n",
                node_id, static_cast<unsigned long long>(sensors_done_us),
                static_cast<int>(door_open), node.sample_count,
                static_cast<unsigned long long>(sensors_done_us - wake_us));

  Serial.printf(
      "t=%llu temp_cdeg=%d rh=%.1f sraw=%u sgp_err=%d voc_raw=%u voc_tx=%u light=%u door=%d "
      "alert=%u cooldown=%u buf=%u\n",
      static_cast<unsigned long long>(sample.timestamp_s), sample.temp_cdeg, reading.humidity_rh,
      reading.voc_sraw, reading.sgp40_err, reading.voc_index, sample.voc_index, sample.light_ldr,
      static_cast<int>(door_open), node.door_alert_attempts, node.cooldown_packets_remaining,
      node.sample_count);

  // Give the display task a moment to publish a manual S2 request.
  const bool force = (xEventGroupWaitBits(g_events, EVT_FORCE_BLE, pdFALSE, pdFALSE,
                                          pdMS_TO_TICKS(fridge_config::FORCE_BLE_POLL_MS)) &
                      EVT_FORCE_BLE) != 0;

  // Battery-shield keep-alive pulse: runs strictly after sensorsRead() and before BLE.
  const bool keepalive_due = nodeStateTickKeepalive(node);
  if (g_s1_ran_this_wake) {
    nodeStateResetKeepalive(node);
  } else if (keepalive_due) {
    const uint64_t ka_start_us = static_cast<uint64_t>(esp_timer_get_time());
    xEventGroupClearBits(g_events, EVT_KEEPALIVE_DONE);
    xTaskNotify(g_display_task, NOTIFY_KEEPALIVE, eSetBits);
    xEventGroupWaitBits(
        g_events, EVT_KEEPALIVE_DONE, pdFALSE, pdFALSE,
        pdMS_TO_TICKS(fridge_config::KEEPALIVE_PULSE_MS + fridge_config::KEEPALIVE_WAIT_MARGIN_MS));
    const uint64_t ka_done_us = static_cast<uint64_t>(esp_timer_get_time());
    Serial.printf("[TIMING] node=%s evt=KEEPALIVE_DONE t_us=%llu pulse_us=%llu\n", node_id,
                  static_cast<unsigned long long>(ka_done_us),
                  static_cast<unsigned long long>(ka_done_us - ka_start_us));
  }

  if (nodeStateShouldSend(node, force)) {
    const uint64_t ble_start_us = static_cast<uint64_t>(esp_timer_get_time());
    BleRequest request = {true};
    xEventGroupClearBits(g_events, EVT_BLE_DONE);
    xQueueSend(g_ble_requests, &request, portMAX_DELAY);
    const uint32_t guard_ms = bleGattMaxSessionMs(fridge_config::BLE_ADVERTISING_TIMEOUT_MS) +
                              fridge_config::BLE_STARTUP_MARGIN_MS;
    const EventBits_t done = xEventGroupWaitBits(g_events, EVT_BLE_DONE, pdFALSE, pdFALSE,
                                                 pdMS_TO_TICKS(guard_ms));
    const SendOutcome outcome = (done & EVT_BLE_DONE) ? g_ble_outcome : SEND_FAILED;
    nodeStateOnSendResult(node, outcome);
    const uint64_t ble_done_us = static_cast<uint64_t>(esp_timer_get_time());
    Serial.printf(
        "[TIMING] node=%s evt=BLE_DONE t_us=%llu outcome=%d counter=%lu session_us=%llu\n",
        node_id, static_cast<unsigned long long>(ble_done_us), static_cast<int>(outcome),
        static_cast<unsigned long>(node.counter),
        static_cast<unsigned long long>(ble_done_us - ble_start_us));
    Serial.printf("ble outcome=%d counter=%lu buf=%u\n", static_cast<int>(outcome),
                  static_cast<unsigned long>(node.counter), node.sample_count);
  }

  // Do not sleep while a button press is being handled.
  xEventGroupWaitBits(g_events, EVT_DISPLAY_DONE, pdFALSE, pdFALSE,
                      pdMS_TO_TICKS(fridge_config::DISPLAY_SLEEP_GATE_MS));

  goToSleep(millis() - start_ms);
}
} // namespace fridge_tasks_detail

// Creates the event group, queue and the three FreeRTOS tasks.
// `state` must outlive the tasks (it lives in RTC memory).
inline void tasksStart(NodeState &state) {
  fridge_tasks_detail::g_state = &state;
  fridge_tasks_detail::g_events = xEventGroupCreate();
  fridge_tasks_detail::g_ble_requests =
      xQueueCreate(fridge_config::BLE_REQUEST_QUEUE_LEN, sizeof(fridge_tasks_detail::BleRequest));

  xTaskCreate(fridge_tasks_detail::vDisplayTask, "display", fridge_config::TASK_STACK_DISPLAY,
              nullptr, fridge_config::TASK_PRIO_DISPLAY, &fridge_tasks_detail::g_display_task);
  xTaskCreate(fridge_tasks_detail::vBleGattTask, "ble", fridge_config::TASK_STACK_BLE, nullptr,
              fridge_config::TASK_PRIO_BLE, nullptr);
  xTaskCreate(fridge_tasks_detail::vSensorTask, "sensor", fridge_config::TASK_STACK_SENSOR, nullptr,
              fridge_config::TASK_PRIO_SENSOR, nullptr);
}

#endif // TASKS_H_
