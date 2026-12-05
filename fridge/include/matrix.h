#ifndef MATRIX_H_
#define MATRIX_H_

#include <Arduino.h>
#include <Wire.h>
#include <stdint.h>
#include <string.h>

#include "config.h"
#include "matrix_text.h"

// Onboard 16x8 red LED matrix (HT16K33) driver on I2C0 (config.h).

namespace fridge_matrix_detail {
inline bool started = false;
inline bool bus_shared = false; // sensors also use Wire: never end() it here

inline void releaseBus() {
  if (!bus_shared) Wire.end();
}

inline bool sendCommand(uint8_t cmd) {
  Wire.beginTransmission(fridge_config::I2C_ADDR_MATRIX);
  Wire.write(cmd);
  return Wire.endTransmission() == 0;
}

// Pushes 16 column bitmaps (bit 0 = top row) to the HT16K33 display RAM.
inline bool writeFrame(const uint8_t cols[fridge_config::MATRIX_COLS]) {
  uint8_t ram[16];
  memset(ram, 0, sizeof(ram));
  if constexpr (fridge_config::MATRIX_RAM_LAYOUT == 3) {
    // KidBright32: two 8x8 modules share COM0-7; left on even bytes, right on odd.
    // Rows are wired bottom-up, so flip each column vertically.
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
  Wire.write(static_cast<uint8_t>(0x00)); // display RAM start address
  Wire.write(ram, sizeof(ram));
  return Wire.endTransmission() == 0;
}
} // namespace fridge_matrix_detail

// Tell the driver another user (the sensors) shares I2C0, so it must leave the
// bus running when the display is off or missing.
inline void matrixShareBus(bool shared) { fridge_matrix_detail::bus_shared = shared; }

// Power up the HT16K33 and clear it. Returns false if the chip does not answer
// (the node keeps running without a display).
inline bool matrixBegin() {
  Wire.begin(fridge_config::PIN_I2C0_SDA, fridge_config::PIN_I2C0_SCL,
             fridge_config::I2C_CLOCK_HZ);
  Wire.setTimeOut(fridge_config::I2C_TIMEOUT_MS);

  Wire.beginTransmission(fridge_config::I2C_ADDR_MATRIX);
  if (Wire.endTransmission() != 0) {
    fridge_matrix_detail::releaseBus();
    return false;
  }

  uint8_t blank[fridge_config::MATRIX_COLS] = {0};
  const bool ok =
      fridge_matrix_detail::sendCommand(fridge_config::HT16K33_CMD_OSC_ON) &&
      fridge_matrix_detail::writeFrame(blank) &&
      fridge_matrix_detail::sendCommand(
          static_cast<uint8_t>(fridge_config::HT16K33_CMD_BRIGHTNESS |
                               (fridge_config::MATRIX_DEFAULT_BRIGHTNESS & 0x0F))) &&
      fridge_matrix_detail::sendCommand(fridge_config::HT16K33_CMD_DISP_ON);
  fridge_matrix_detail::started = ok;
  if (!ok) fridge_matrix_detail::releaseBus();
  return ok;
}

// Scroll `text` across the display from right to left, `step_ms` per column.
inline void matrixScrollText(const char *text, uint16_t step_ms) {
  if (!fridge_matrix_detail::started) return;

  // Layout: 16 blank columns, the text, 16 blank columns, so it scrolls in and out.
  uint8_t strip[fridge_config::MATRIX_COLS + fridge_config::MATRIX_MAX_TEXT_COLS +
                fridge_config::MATRIX_COLS];
  memset(strip, 0, sizeof(strip));
  const size_t n =
      matrixRenderText(text, strip + fridge_config::MATRIX_COLS, fridge_config::MATRIX_MAX_TEXT_COLS);
  const size_t total = fridge_config::MATRIX_COLS + n + fridge_config::MATRIX_COLS;

  for (size_t offset = 0; offset + fridge_config::MATRIX_COLS <= total; offset++) {
    if (!fridge_matrix_detail::writeFrame(strip + offset)) return; // display unplugged mid-scroll
    vTaskDelay(pdMS_TO_TICKS(step_ms));
  }
}

// Blank the display and put the HT16K33 oscillator in standby to save power.
inline void matrixOff() {
  if (!fridge_matrix_detail::started) return;
  uint8_t blank[fridge_config::MATRIX_COLS] = {0};
  fridge_matrix_detail::writeFrame(blank);
  fridge_matrix_detail::sendCommand(fridge_config::HT16K33_CMD_DISP_OFF);
  fridge_matrix_detail::sendCommand(fridge_config::HT16K33_CMD_OSC_STANDBY);
  fridge_matrix_detail::releaseBus();
  fridge_matrix_detail::started = false;
}

// Light all 16x8 LEDs at `brightness` (0..15) for `duration_ms`, then blank
// and return the HT16K33 to standby. Used as a short keep-alive load pulse for
// battery shields with light-load auto-shutoff (e.g. Wemos V3 in Normal mode).
// Returns false if the HT16K33 does not answer.
inline bool matrixPulseLoad(uint8_t brightness, uint32_t duration_ms) {
  Wire.begin(fridge_config::PIN_I2C0_SDA, fridge_config::PIN_I2C0_SCL,
             fridge_config::I2C_CLOCK_HZ);
  Wire.setTimeOut(fridge_config::I2C_TIMEOUT_MS);

  Wire.beginTransmission(fridge_config::I2C_ADDR_MATRIX);
  if (Wire.endTransmission() != 0) {
    fridge_matrix_detail::releaseBus();
    return false;
  }

  uint8_t full[fridge_config::MATRIX_COLS];
  memset(full, 0xFF, sizeof(full));
  const bool ok =
      fridge_matrix_detail::sendCommand(fridge_config::HT16K33_CMD_OSC_ON) &&
      fridge_matrix_detail::writeFrame(full) &&
      fridge_matrix_detail::sendCommand(
          static_cast<uint8_t>(fridge_config::HT16K33_CMD_BRIGHTNESS | (brightness & 0x0F))) &&
      fridge_matrix_detail::sendCommand(fridge_config::HT16K33_CMD_DISP_ON);
  if (ok) {
    vTaskDelay(pdMS_TO_TICKS(duration_ms));
    uint8_t blank[fridge_config::MATRIX_COLS] = {0};
    fridge_matrix_detail::writeFrame(blank);
    fridge_matrix_detail::sendCommand(fridge_config::HT16K33_CMD_DISP_OFF);
    fridge_matrix_detail::sendCommand(fridge_config::HT16K33_CMD_OSC_STANDBY);
  }
  fridge_matrix_detail::releaseBus();
  return ok;
}

#endif // MATRIX_H_
