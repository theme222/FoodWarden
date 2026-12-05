#ifndef BENCH_TUNE_H_
#define BENCH_TUNE_H_

#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

#include "config.h"

// Standalone bench-tuning mode for Node 'F' (Wemos battery shield keep-alive).
// Flash with: pio run -e bench_tune --target upload
// Edit BENCH_BRIGHTNESS / BENCH_PULSE_MS / BENCH_INTERVAL_S in include/config.h.

// Formats the active bench settings for scrolling on the 16x8 LED matrix and Serial,
// e.g. "B15 800MS 20S". Pure C++ so host unit tests can verify it without ESP32 headers.
static inline int benchTuneFormatSettings(char *out, size_t cap) {
  return snprintf(out, cap, "B%u %luMS %luS",
                  static_cast<unsigned>(fridge_config::BENCH_BRIGHTNESS),
                  static_cast<unsigned long>(fridge_config::BENCH_PULSE_MS),
                  static_cast<unsigned long>(fridge_config::BENCH_INTERVAL_S));
}

#ifdef FRIDGE_BENCH_TUNE

#include <Arduino.h>
#include <Wire.h>
#include <driver/gpio.h>
#include <esp_sleep.h>
#include <string.h>

#include "matrix_text.h"

// Survives deep sleep; resets to 0 on cold boot / battery shield shutoff.
RTC_DATA_ATTR static uint32_t bench_wake_count = 0;

namespace fridge_bench_detail {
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

inline bool htSendCmd(uint8_t cmd) {
  Wire.beginTransmission(fridge_config::I2C_ADDR_MATRIX);
  Wire.write(cmd);
  return Wire.endTransmission() == 0;
}

inline bool htWriteCols(const uint8_t cols[fridge_config::MATRIX_COLS]) {
  uint8_t ram[16];
  memset(ram, 0, sizeof(ram));
  if constexpr (fridge_config::MATRIX_RAM_LAYOUT == 3) {
    for (uint8_t x = 0; x < fridge_config::MATRIX_COLS; x++) {
      uint8_t col = cols[x];
      uint8_t flipped = 0;
      for (uint8_t y = 0; y < 8; y++) {
        if (col & (1U << y)) flipped |= static_cast<uint8_t>(1U << (7U - y));
      }
      ram[2 * (x % 8) + (x >= 8 ? 1 : 0)] = flipped;
    }
  } else if constexpr (fridge_config::MATRIX_RAM_LAYOUT == 2) {
    for (uint8_t x = 0; x < fridge_config::MATRIX_COLS; x++) {
      for (uint8_t y = 0; y < 8; y++) {
        if (cols[x] & (1U << y)) {
          ram[2 * y + (x >= 8 ? 1 : 0)] |= static_cast<uint8_t>(1U << (x % 8));
        }
      }
    }
  } else {
    memcpy(ram, cols, fridge_config::MATRIX_COLS);
  }
  Wire.beginTransmission(fridge_config::I2C_ADDR_MATRIX);
  Wire.write(static_cast<uint8_t>(0x00));
  Wire.write(ram, sizeof(ram));
  return Wire.endTransmission() == 0;
}

inline bool htFillAll(uint8_t byte_val) {
  uint8_t cols[fridge_config::MATRIX_COLS];
  memset(cols, byte_val, sizeof(cols));
  return htWriteCols(cols);
}

inline void htShutdown() {
  htFillAll(0x00);
  htSendCmd(fridge_config::HT16K33_CMD_DISP_OFF);
  htSendCmd(fridge_config::HT16K33_CMD_OSC_STANDBY);
  Wire.end();
}

// Lights all 16x8 LEDs for `duration_ms` while polling S1 so a press during the flash is caught.
inline bool pulseMatrixAndPollS1(uint8_t brightness, uint32_t duration_ms) {
  bool s1_pressed = (digitalRead(fridge_config::PIN_BUTTON_S1) == LOW);

  Wire.begin(fridge_config::PIN_I2C0_SDA, fridge_config::PIN_I2C0_SCL,
             fridge_config::I2C_CLOCK_HZ);
  Wire.setTimeOut(fridge_config::I2C_TIMEOUT_MS);

  const bool ok =
      htSendCmd(fridge_config::HT16K33_CMD_OSC_ON) && htFillAll(0xFF) &&
      htSendCmd(static_cast<uint8_t>(fridge_config::HT16K33_CMD_BRIGHTNESS | (brightness & 0x0F))) &&
      htSendCmd(fridge_config::HT16K33_CMD_DISP_ON);

  if (ok) {
    const uint32_t t0 = millis();
    while ((millis() - t0) < duration_ms) {
      if (digitalRead(fridge_config::PIN_BUTTON_S1) == LOW) s1_pressed = true;
      delay(fridge_config::BENCH_S1_POLL_MS);
    }
    htShutdown();
  } else {
    Serial.println("[BENCH] WARN: HT16K33 (0x70) did not ACK on GPIO 21/22");
    Wire.end();
  }

  return s1_pressed;
}

inline void scrollSettings(const char *text) {
  uint8_t strip[fridge_config::MATRIX_COLS + fridge_config::BENCH_MAX_TEXT_COLS +
                fridge_config::MATRIX_COLS];
  memset(strip, 0, sizeof(strip));
  const size_t n =
      matrixRenderText(text, strip + fridge_config::MATRIX_COLS, fridge_config::BENCH_MAX_TEXT_COLS);

  Wire.begin(fridge_config::PIN_I2C0_SDA, fridge_config::PIN_I2C0_SCL,
             fridge_config::I2C_CLOCK_HZ);
  Wire.setTimeOut(fridge_config::I2C_TIMEOUT_MS);

  const bool ok = htSendCmd(fridge_config::HT16K33_CMD_OSC_ON) && htFillAll(0x00) &&
                  htSendCmd(static_cast<uint8_t>(fridge_config::HT16K33_CMD_BRIGHTNESS |
                                                 (fridge_config::BENCH_SCROLL_BRIGHTNESS & 0x0F))) &&
                  htSendCmd(fridge_config::HT16K33_CMD_DISP_ON);
  if (ok) {
    const size_t total = fridge_config::MATRIX_COLS + n + fridge_config::MATRIX_COLS;
    for (size_t offset = 0; offset + fridge_config::MATRIX_COLS <= total; offset++) {
      if (!htWriteCols(strip + offset)) break;
      delay(fridge_config::BENCH_SCROLL_STEP_MS);
    }
    htShutdown();
  } else {
    Wire.end();
  }
}

inline void enterDeepSleep(uint32_t sleep_ms) {
  Serial.flush();
  esp_sleep_enable_timer_wakeup(static_cast<uint64_t>(sleep_ms) * 1000ULL);
  wifiLedHoldOffInSleep();
  esp_deep_sleep_start();
}
} // namespace fridge_bench_detail

// Entrypoint called from setup() when FRIDGE_BENCH_TUNE is enabled. Does not return.
inline void benchTuneRun() {
  const uint32_t start_ms = millis();
  fridge_bench_detail::wifiLedOff();
  pinMode(fridge_config::PIN_BUTTON_S1, INPUT_PULLUP);

  bench_wake_count++;

  char settings[24];
  benchTuneFormatSettings(settings, sizeof(settings));
  Serial.printf("[BENCH] wake=%lu | %s\n", static_cast<unsigned long>(bench_wake_count), settings);

  bool show_settings = (digitalRead(fridge_config::PIN_BUTTON_S1) == LOW);
  if (fridge_bench_detail::pulseMatrixAndPollS1(fridge_config::BENCH_BRIGHTNESS,
                                                fridge_config::BENCH_PULSE_MS)) {
    show_settings = true;
  }

  if (show_settings) {
    Serial.printf("[BENCH] S1 scroll: %s\n", settings);
    delay(fridge_config::BENCH_PRE_SCROLL_DELAY_MS);
    fridge_bench_detail::scrollSettings(settings);
    fridge_bench_detail::enterDeepSleep(fridge_config::BENCH_INTERVAL_S * 1000U);
    return;
  }

  const uint32_t awake_ms = millis() - start_ms;
  const uint32_t interval_ms = fridge_config::BENCH_INTERVAL_S * 1000U;
  const uint32_t sleep_ms =
      awake_ms >= interval_ms ? fridge_config::MIN_SLEEP_MS : (interval_ms - awake_ms);
  fridge_bench_detail::enterDeepSleep(sleep_ms);
}

#endif // FRIDGE_BENCH_TUNE

#endif // BENCH_TUNE_H_
