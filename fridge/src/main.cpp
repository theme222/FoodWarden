#include <Arduino.h>
#include <esp_system.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include "config.h"
#ifdef FRIDGE_BENCH_TUNE
#include "bench_tune.h"
#else
#include "node_state.h"
#include "tasks.h"
#endif

#if __has_include("secrets.h")
#include "secrets.h"
#ifndef FRIDGE_HAVE_SECRETS
#define FRIDGE_HAVE_SECRETS 1
#endif
#endif

// Arduino-ESP32 3.x frees BLE controller memory in initArduino() unless the
// sketch declares BLE usage, and NimBLE-Arduino 1.4.x does not declare it.
// Keep this strong non-inline C symbol in main.cpp so the linker always keeps it.
extern "C" bool bleInUse(void) { return !fridge_config::BENCH_TUNE_MODE; }

#ifndef FRIDGE_BENCH_TUNE
// Survives deep sleep; cleared on power loss.
RTC_DATA_ATTR static NodeState node;

// Warn on the serial log when telemetry cannot be sent securely.
static void checkSecrets() {
#ifndef FRIDGE_HAVE_SECRETS
  Serial.println("WARNING: no secrets.h, BLE telemetry is disabled");
#else
  bool example_key = true; // template key 00 01 02 ... 0F
  for (uint8_t i = 0; i < sizeof(AES_KEY); i++) {
    if (AES_KEY[i] != i) example_key = false;
  }
  if (example_key) {
    Serial.println("WARNING: AES_KEY is the example key, replace it in include/secrets.h");
  }
#endif
}
#endif

void setup() {
  Serial.begin(fridge_config::SERIAL_BAUD_RATE);

#ifdef FRIDGE_BENCH_TUNE
  benchTuneRun();
  return;
#else
  if (!node.initialised) {
    uint8_t salt[8];
    esp_fill_random(salt, sizeof(salt));
    nodeStateColdBoot(node, salt);
    Serial.println("cold boot: new session salt");
    checkSecrets();
  }

  tasksStart(node);
#endif
}

// All work happens in the FreeRTOS tasks; the chip deep-sleeps from vSensorTask.
void loop() { vTaskDelay(portMAX_DELAY); }
