#include "tasks.h"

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
#include "matrix.h"
#include "matrix_text.h"
#include "door_voc_filter.h"
#include "sensors.h"
#include "telemetry_types.h"

#if __has_include("secrets.h")
#include "secrets.h"
#endif
#ifndef FRIDGE_NODE_ID
#define FRIDGE_NODE_ID "F0"
#endif

// Pins (ARCHITECTURE.md §1.B)
#define PIN_BUTTON_S1 16 // not an RTC GPIO on the ESP32: cannot wake from deep sleep
#define PIN_BUTTON_S2 14 // RTC_GPIO16: ext0 wake source
#define PIN_LED_WIFI 2   // onboard Wi-Fi LED, RTC-capable pad, kept off
// KidBright32 status LEDs are active-LOW (cathode to the GPIO): HIGH = off.
#ifndef FRIDGE_LED_OFF_LEVEL
#define FRIDGE_LED_OFF_LEVEL 1
#endif

static const uint32_t BLE_ADVERTISING_TIMEOUT_MS = 5000; // GOAL.md: 5 s then give up
static const uint32_t BLE_STARTUP_MARGIN_MS = 2000;      // NimBLE init + encryption, generous
static const uint32_t DISPLAY_IDLE_WINDOW_MS = 300;      // time to catch a button press
// Wemos 18650 Battery Shield V3 (Normal mode) keep-alive pulse: all 16x8 LEDs
// at brightness 15/15 for 800 ms every 4 wakes (20 s, see node_state.h).
static const uint8_t KEEPALIVE_BRIGHTNESS = 15;
static const uint32_t KEEPALIVE_PULSE_MS = 800;
static const uint32_t KEEPALIVE_WAIT_MARGIN_MS = 2000;
// Max wait for the S1 readout to finish. Worst case "T-30.0C", "V500", "L1000"
// at 100 ms/column is about 147 steps = 14.7 s, plus two 0.4 s gaps.
static const uint32_t DISPLAY_SLEEP_GATE_MS = 18000;

enum {
  EVT_READING_READY = 1 << 0,  // sensor task published g_last_reading
  EVT_FORCE_BLE = 1 << 1,      // S2: send now
  EVT_BLE_DONE = 1 << 2,       // BLE task finished the requested session
  EVT_DISPLAY_DONE = 1 << 3,   // display task is idle, OK to sleep
  EVT_KEEPALIVE_DONE = 1 << 4, // display task finished the keep-alive pulse
};

enum { NOTIFY_S1 = 1 << 0, NOTIFY_S2 = 1 << 1, NOTIFY_KEEPALIVE = 1 << 2 };

static NodeState *g_state = nullptr;
static EventGroupHandle_t g_events = nullptr;
static QueueHandle_t g_bleRequests = nullptr;
static TaskHandle_t g_displayTask = nullptr;
static SensorReading g_last_reading;                 // written before EVT_READING_READY is set
static volatile SendOutcome g_ble_outcome = SEND_OK; // written before EVT_BLE_DONE is set
static volatile bool g_s1_ran_this_wake = false;     // S1 already drove the LED matrix this wake

struct BleRequest {
  bool unused;
};

// --- Button ISRs: do nothing but notify the display task (E2) ---------------

static void IRAM_ATTR isrButtonS1() {
  BaseType_t woken = pdFALSE;
  xTaskNotifyFromISR(g_displayTask, NOTIFY_S1, eSetBits, &woken);
  if (woken == pdTRUE) portYIELD_FROM_ISR();
}

static void IRAM_ATTR isrButtonS2() {
  BaseType_t woken = pdFALSE;
  xTaskNotifyFromISR(g_displayTask, NOTIFY_S2, eSetBits, &woken);
  if (woken == pdTRUE) portYIELD_FROM_ISR();
}

// --- BLE task --------------------------------------------------------------

static void vBleGattTask(void *) {
  BleRequest request;
  for (;;) {
    if (xQueueReceive(g_bleRequests, &request, portMAX_DELAY) == pdTRUE) {
      g_ble_outcome = bleGattRunSession(*g_state, BLE_ADVERTISING_TIMEOUT_MS);
      xEventGroupSetBits(g_events, EVT_BLE_DONE);
    }
  }
}

// --- Display / button task -------------------------------------------------

static const uint16_t MATRIX_SCROLL_STEP_MS = 100; // per column; slower is easier to read
static const uint32_t MATRIX_ITEM_GAP_MS = 400;   // blank pause between items

static void showLiveReading() {
  xEventGroupWaitBits(g_events, EVT_READING_READY, pdFALSE, pdFALSE, pdMS_TO_TICKS(2000));
  const SensorReading &r = g_last_reading;

  char items[MATRIX_READING_ITEMS][MATRIX_READING_ITEM_LEN];
  matrixFormatReadingItems(items, r.temp_cdeg, r.voc_index, r.light_ldr);
  Serial.printf("[S1] %s %s %s\n", items[0], items[1], items[2]);

  // Scroll temperature, VOC and light one at a time, then power the display
  // down to save battery (GOAL.md).
  if (matrixBegin()) {
    for (int i = 0; i < MATRIX_READING_ITEMS; i++) {
      if (i > 0) vTaskDelay(pdMS_TO_TICKS(MATRIX_ITEM_GAP_MS));
      matrixScrollText(items[i], MATRIX_SCROLL_STEP_MS);
    }
    matrixOff();
  }
}

static void vDisplayTask(void *) {
  pinMode(PIN_BUTTON_S1, INPUT_PULLUP);
  pinMode(PIN_BUTTON_S2, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PIN_BUTTON_S1), isrButtonS1, FALLING);
  attachInterrupt(digitalPinToInterrupt(PIN_BUTTON_S2), isrButtonS2, FALLING);

  // The ISRs only see presses while awake. S2 woke us if the wake cause is ext0;
  // S1 cannot wake the chip, so a held S1 is picked up by polling at boot.
  uint32_t pending = 0;
  if (esp_sleep_get_wakeup_cause() == ESP_SLEEP_WAKEUP_EXT0) pending |= NOTIFY_S2;
  if (digitalRead(PIN_BUTTON_S1) == LOW) {
    pending |= NOTIFY_S1;
    g_s1_ran_this_wake = true;
  }

  bool idle_window_done = false;
  for (;;) {
    uint32_t bits = 0;
    if (pending == 0) {
      if (!idle_window_done) {
        // Wait a short window for a press, then report idle so the node can sleep.
        if (xTaskNotifyWait(0, UINT32_MAX, &bits, pdMS_TO_TICKS(DISPLAY_IDLE_WINDOW_MS)) != pdTRUE) {
          idle_window_done = true;
          xEventGroupSetBits(g_events, EVT_DISPLAY_DONE);
          // Keep listening until the sensor task puts the chip to sleep.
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
      // Skip if S1 already drove the matrix on this wake; otherwise run the load pulse.
      if (!g_s1_ran_this_wake && !matrixPulseLoad(KEEPALIVE_BRIGHTNESS, KEEPALIVE_PULSE_MS)) {
        Serial.println("WARNING: keep-alive matrix pulse failed (HT16K33 did not ACK)");
      }
      idle_window_done = true;
      xEventGroupSetBits(g_events, EVT_KEEPALIVE_DONE);
    }
  }
}

// --- Onboard Wi-Fi LED ------------------------------------------------------
// Node F never uses Wi-Fi, so the Wi-Fi LED must stay dark. The pad is latched
// at the "off" level before deep sleep (RTC hold) so it does not float and
// glow while asleep; the hold is released on wake and re-applied before sleep.
// The off level and output direction are set while the hold still latches the
// pad, so releasing the hold goes straight to "off". Releasing first would let
// the reset defaults (output 0, GPIO2 pull-down) light the LED for an instant
// on every wake.
static void wifiLedOff() {
  gpio_set_level((gpio_num_t)PIN_LED_WIFI, FRIDGE_LED_OFF_LEVEL);
  gpio_set_direction((gpio_num_t)PIN_LED_WIFI, GPIO_MODE_OUTPUT);
  gpio_hold_dis((gpio_num_t)PIN_LED_WIFI);
}

static void wifiLedHoldOffInSleep() {
  digitalWrite(PIN_LED_WIFI, FRIDGE_LED_OFF_LEVEL);
  gpio_hold_en((gpio_num_t)PIN_LED_WIFI);
}

// --- Sensor task: orchestrates one wake cycle then sleeps -----------------

static void goToSleep(uint32_t awake_ms) {
  bleGattShutdown();
  const uint64_t sleep_us = (uint64_t)esp_timer_get_time();
  Serial.printf("[TIMING] node=%s evt=SLEEP_ENTER t_us=%llu awake_us=%llu\n", FRIDGE_NODE_ID,
                (unsigned long long)sleep_us, (unsigned long long)sleep_us);
  Serial.flush();

  const uint64_t cycle_ms = (uint64_t)SAMPLE_INTERVAL_S * 1000ULL;
  uint64_t sleep_ms = awake_ms >= cycle_ms ? 100 : cycle_ms - awake_ms;

  esp_sleep_enable_timer_wakeup(sleep_ms * 1000ULL);
  esp_sleep_enable_ext0_wakeup((gpio_num_t)PIN_BUTTON_S2, 0); // wake on press (LOW)
  rtc_gpio_pullup_en((gpio_num_t)PIN_BUTTON_S2);
  rtc_gpio_pulldown_dis((gpio_num_t)PIN_BUTTON_S2);
  wifiLedHoldOffInSleep();
  esp_deep_sleep_start();
}

static void vSensorTask(void *) {
  const uint32_t start_ms = millis();
  const uint64_t wake_us = (uint64_t)esp_timer_get_time();
  NodeState &node = *g_state;

  Serial.printf("[TIMING] node=%s evt=WAKE t_us=%llu cause=%d\n", FRIDGE_NODE_ID,
                (unsigned long long)wake_us, (int)esp_sleep_get_wakeup_cause());

  wifiLedOff();
  sensorsInit(node.voc);                       // algorithm state lives in RTC memory
  matrixShareBus(sensorsShareMatrixBus());     // before any S1 readout can touch Wire
  const SensorReading reading = sensorsRead(); // always feeds the VOC algorithm
  const uint64_t sensors_done_us = (uint64_t)esp_timer_get_time();
  g_last_reading = reading;
  xEventGroupSetBits(g_events, EVT_READING_READY);

  const bool door_open = doorIsOpen(reading.light_ldr);

  SensorSample sample;
  sample.timestamp_s = (uint64_t)time(nullptr);
  sample.temp_cdeg = reading.temp_cdeg;
  sample.voc_index =
      doorVocFilter(node.cooldown_packets_remaining, reading.light_ldr, reading.voc_index);
  sample.light_ldr = reading.light_ldr;

  nodeStateTickHoldoff(node);
  nodeStateAppend(node, sample);
  nodeStateNoteDoor(node, door_open); // light crossed the threshold -> send now

  Serial.printf("[TIMING] node=%s evt=SENSORS_DONE t_us=%llu door=%d buf=%u read_us=%llu\n",
                FRIDGE_NODE_ID, (unsigned long long)sensors_done_us, (int)door_open,
                node.sample_count, (unsigned long long)(sensors_done_us - wake_us));

  Serial.printf("t=%llu temp_cdeg=%d rh=%.1f sraw=%u sgp_err=%d voc_raw=%u voc_tx=%u light=%u door=%d alert=%u "
                "cooldown=%u buf=%u\n",
                (unsigned long long)sample.timestamp_s, sample.temp_cdeg, reading.humidity_rh,
                reading.voc_sraw, reading.sgp40_err, reading.voc_index, sample.voc_index,
                sample.light_ldr, (int)door_open, node.door_alert_attempts,
                node.cooldown_packets_remaining, node.sample_count);

  // Give the display task a moment to publish a manual S2 request.
  const bool force =
      (xEventGroupWaitBits(g_events, EVT_FORCE_BLE, pdFALSE, pdFALSE, pdMS_TO_TICKS(20)) &
       EVT_FORCE_BLE) != 0;

  // Battery-shield keep-alive pulse (every 4 wakes = 20 s): runs strictly after
  // sensorsRead() (so the onboard LDR and SGP40 are never affected) and before
  // BLE (so the LED matrix load and BLE TX peak never overlap on a cold battery).
  const bool keepalive_due = nodeStateTickKeepalive(node);
  if (g_s1_ran_this_wake) {
    // S1 readout already drives the LED matrix for several seconds.
    nodeStateResetKeepalive(node);
  } else if (keepalive_due) {
    const uint64_t ka_start_us = (uint64_t)esp_timer_get_time();
    xEventGroupClearBits(g_events, EVT_KEEPALIVE_DONE);
    xTaskNotify(g_displayTask, NOTIFY_KEEPALIVE, eSetBits);
    xEventGroupWaitBits(g_events, EVT_KEEPALIVE_DONE, pdFALSE, pdFALSE,
                        pdMS_TO_TICKS(KEEPALIVE_PULSE_MS + KEEPALIVE_WAIT_MARGIN_MS));
    const uint64_t ka_done_us = (uint64_t)esp_timer_get_time();
    Serial.printf("[TIMING] node=%s evt=KEEPALIVE_DONE t_us=%llu pulse_us=%llu\n", FRIDGE_NODE_ID,
                  (unsigned long long)ka_done_us, (unsigned long long)(ka_done_us - ka_start_us));
  }

  if (nodeStateShouldSend(node, force)) {
    const uint64_t ble_start_us = (uint64_t)esp_timer_get_time();
    BleRequest request = {true};
    xEventGroupClearBits(g_events, EVT_BLE_DONE);
    xQueueSend(g_bleRequests, &request, portMAX_DELAY);
    // Guard against a hung BLE stack only: it must be longer than any normal
    // session, or sleep would deinit NimBLE while the BLE task is still using it.
    const uint32_t guard_ms =
        bleGattMaxSessionMs(BLE_ADVERTISING_TIMEOUT_MS) + BLE_STARTUP_MARGIN_MS;
    const EventBits_t done = xEventGroupWaitBits(g_events, EVT_BLE_DONE, pdFALSE, pdFALSE,
                                                 pdMS_TO_TICKS(guard_ms));
    const SendOutcome outcome = (done & EVT_BLE_DONE) ? g_ble_outcome : SEND_FAILED;
    nodeStateOnSendResult(node, outcome);
    const uint64_t ble_done_us = (uint64_t)esp_timer_get_time();
    Serial.printf("[TIMING] node=%s evt=BLE_DONE t_us=%llu outcome=%d counter=%lu session_us=%llu\n",
                  FRIDGE_NODE_ID, (unsigned long long)ble_done_us, (int)outcome,
                  (unsigned long)node.counter, (unsigned long long)(ble_done_us - ble_start_us));
    Serial.printf("ble outcome=%d counter=%lu buf=%u\n", (int)outcome,
                  (unsigned long)node.counter, node.sample_count);
  }

  // Do not sleep while a button press is being handled.
  xEventGroupWaitBits(g_events, EVT_DISPLAY_DONE, pdFALSE, pdFALSE, pdMS_TO_TICKS(DISPLAY_SLEEP_GATE_MS));

  goToSleep(millis() - start_ms);
}

void tasksStart(NodeState &state) {
  g_state = &state;
  g_events = xEventGroupCreate();
  g_bleRequests = xQueueCreate(1, sizeof(BleRequest));

  xTaskCreate(vDisplayTask, "display", 3072, nullptr, 2, &g_displayTask);
  xTaskCreate(vBleGattTask, "ble", 8192, nullptr, 4, nullptr);
  xTaskCreate(vSensorTask, "sensor", 4096, nullptr, 3, nullptr);
}
