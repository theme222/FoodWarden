#include "bench_tune.h"

#ifdef FRIDGE_BENCH_TUNE

#include <Arduino.h>
#include <Wire.h>
#include <driver/gpio.h>
#include <esp_sleep.h>
#include <string.h>

// KidBright32 pins (ARCHITECTURE.md §1.B)
static const int PIN_BTN_S1 = 16;   // Active-LOW, not an RTC GPIO (polled on wake & during pulse)
static const int PIN_WIFI_LED = 2;  // Onboard Wi-Fi LED, kept dark through sleep
static const int PIN_MAT_SDA = 21;  // Onboard I2C0 -> HT16K33 LED matrix
static const int PIN_MAT_SCL = 22;
static const uint8_t MAT_ADDR = 0x70;

#ifndef FRIDGE_LED_OFF_LEVEL
#define FRIDGE_LED_OFF_LEVEL 1
#endif

#ifndef MATRIX_RAM_LAYOUT
#define MATRIX_RAM_LAYOUT 3
#endif

// HT16K33 commands
static const uint8_t HT_OSC_ON = 0x21;
static const uint8_t HT_OSC_STANDBY = 0x20;
static const uint8_t HT_DISP_ON = 0x81;
static const uint8_t HT_DISP_OFF = 0x80;
static const uint8_t HT_BRIGHTNESS = 0xE0; // | 0..15

static const uint32_t I2C_CLK_HZ = 100000;
static const uint32_t I2C_TIMEOUT_MS = 50;
static const uint8_t SCROLL_BRIGHTNESS = 4; // readable text brightness for S1 readout
static const uint16_t SCROLL_STEP_MS = 85;
static const size_t MAT_COLS = 16;
static const size_t FONT_W = 5;
static const size_t MAX_TEXT_COLS = 128;

// Survives deep sleep; resets to 0 on cold boot / battery shield shutoff.
RTC_DATA_ATTR static uint32_t wakeCount = 0;

struct BenchGlyph {
  char ch;
  uint8_t cols[FONT_W];
};

// 5x7 font (bit 0 = top row, bit 6 = bottom row) for "B15 800MS 4S".
static const BenchGlyph BENCH_FONT[] = {
    {' ', {0x00, 0x00, 0x00, 0x00, 0x00}}, {'0', {0x3E, 0x51, 0x49, 0x45, 0x3E}},
    {'1', {0x00, 0x42, 0x7F, 0x40, 0x00}}, {'2', {0x42, 0x61, 0x51, 0x49, 0x46}},
    {'3', {0x21, 0x41, 0x45, 0x4B, 0x31}}, {'4', {0x18, 0x14, 0x12, 0x7F, 0x10}},
    {'5', {0x27, 0x45, 0x45, 0x45, 0x39}}, {'6', {0x3C, 0x4A, 0x49, 0x49, 0x30}},
    {'7', {0x01, 0x71, 0x09, 0x05, 0x03}}, {'8', {0x36, 0x49, 0x49, 0x49, 0x36}},
    {'9', {0x06, 0x49, 0x49, 0x29, 0x1E}}, {'B', {0x7F, 0x49, 0x49, 0x49, 0x36}},
    {'M', {0x7F, 0x02, 0x0C, 0x02, 0x7F}}, {'S', {0x26, 0x49, 0x49, 0x49, 0x32}},
};

static const uint8_t UNKNOWN_GLYPH[FONT_W] = {0x02, 0x01, 0x51, 0x09, 0x06};

static const uint8_t *glyphFor(char c) {
  for (size_t i = 0; i < sizeof(BENCH_FONT) / sizeof(BENCH_FONT[0]); i++) {
    if (BENCH_FONT[i].ch == c) return BENCH_FONT[i].cols;
  }
  return UNKNOWN_GLYPH;
}

static void wifiLedOff() {
  gpio_set_level((gpio_num_t)PIN_WIFI_LED, FRIDGE_LED_OFF_LEVEL);
  gpio_set_direction((gpio_num_t)PIN_WIFI_LED, GPIO_MODE_OUTPUT);
  gpio_hold_dis((gpio_num_t)PIN_WIFI_LED);
}

static void wifiLedHoldOffInSleep() {
  digitalWrite(PIN_WIFI_LED, FRIDGE_LED_OFF_LEVEL);
  gpio_hold_en((gpio_num_t)PIN_WIFI_LED);
}

static bool htSendCmd(uint8_t cmd) {
  Wire.beginTransmission(MAT_ADDR);
  Wire.write(cmd);
  return Wire.endTransmission() == 0;
}

static bool htWriteCols(const uint8_t cols[MAT_COLS]) {
  uint8_t ram[16];
  memset(ram, 0, sizeof(ram));
#if MATRIX_RAM_LAYOUT == 3
  for (uint8_t x = 0; x < MAT_COLS; x++) {
    uint8_t col = cols[x];
    uint8_t flipped = 0;
    for (uint8_t y = 0; y < 8; y++) {
      if (col & (1U << y)) flipped |= (uint8_t)(1U << (7U - y));
    }
    ram[2 * (x % 8) + (x >= 8 ? 1 : 0)] = flipped;
  }
#elif MATRIX_RAM_LAYOUT == 2
  for (uint8_t x = 0; x < MAT_COLS; x++) {
    for (uint8_t y = 0; y < 8; y++) {
      if (cols[x] & (1U << y)) ram[2 * y + (x >= 8 ? 1 : 0)] |= (uint8_t)(1U << (x % 8));
    }
  }
#else
  memcpy(ram, cols, MAT_COLS);
#endif
  Wire.beginTransmission(MAT_ADDR);
  Wire.write((uint8_t)0x00);
  Wire.write(ram, sizeof(ram));
  return Wire.endTransmission() == 0;
}

static bool htFillAll(uint8_t byte_val) {
  uint8_t cols[MAT_COLS];
  memset(cols, byte_val, sizeof(cols));
  return htWriteCols(cols);
}

static void htShutdown() {
  htFillAll(0x00);
  htSendCmd(HT_DISP_OFF);
  htSendCmd(HT_OSC_STANDBY);
  Wire.end();
}

// Lights all 16x8 LEDs for `duration_ms` while polling S1 so a press during the flash is caught.
// Returns true if S1 was pressed at any point during the pulse.
static bool pulseMatrixAndPollS1(uint8_t brightness, uint32_t duration_ms) {
  bool s1_pressed = (digitalRead(PIN_BTN_S1) == LOW);

  Wire.begin(PIN_MAT_SDA, PIN_MAT_SCL, I2C_CLK_HZ);
  Wire.setTimeOut(I2C_TIMEOUT_MS);

  bool ok = htSendCmd(HT_OSC_ON) && htFillAll(0xFF) &&
            htSendCmd((uint8_t)(HT_BRIGHTNESS | (brightness & 0x0F))) &&
            htSendCmd(HT_DISP_ON);

  if (ok) {
    const uint32_t t0 = millis();
    while ((millis() - t0) < duration_ms) {
      if (digitalRead(PIN_BTN_S1) == LOW) s1_pressed = true;
      delay(10);
    }
    htShutdown();
  } else {
    Serial.println("[BENCH] WARN: HT16K33 (0x70) did not ACK on GPIO 21/22");
    Wire.end();
  }

  return s1_pressed;
}

static void scrollSettings(const char *text) {
  uint8_t strip[MAT_COLS + MAX_TEXT_COLS + MAT_COLS];
  memset(strip, 0, sizeof(strip));

  size_t n = 0;
  for (const char *p = text; *p != '\0'; p++) {
    const uint8_t *g = glyphFor(*p);
    for (size_t i = 0; i < FONT_W && n < MAX_TEXT_COLS; i++) strip[MAT_COLS + n++] = g[i];
    if (n < MAX_TEXT_COLS) strip[MAT_COLS + n++] = 0x00;
  }

  Wire.begin(PIN_MAT_SDA, PIN_MAT_SCL, I2C_CLK_HZ);
  Wire.setTimeOut(I2C_TIMEOUT_MS);

  bool ok = htSendCmd(HT_OSC_ON) && htFillAll(0x00) &&
            htSendCmd((uint8_t)(HT_BRIGHTNESS | (SCROLL_BRIGHTNESS & 0x0F))) &&
            htSendCmd(HT_DISP_ON);
  if (ok) {
    const size_t total = MAT_COLS + n + MAT_COLS;
    for (size_t offset = 0; offset + MAT_COLS <= total; offset++) {
      if (!htWriteCols(strip + offset)) break;
      delay(SCROLL_STEP_MS);
    }
    htShutdown();
  } else {
    Wire.end();
  }
}

static void enterDeepSleep(uint32_t sleep_ms) {
  Serial.flush();
  esp_sleep_enable_timer_wakeup((uint64_t)sleep_ms * 1000ULL);
  wifiLedHoldOffInSleep();
  esp_deep_sleep_start();
}

void benchTuneRun() {
  const uint32_t start_ms = millis();
  wifiLedOff();
  pinMode(PIN_BTN_S1, INPUT_PULLUP);

  wakeCount++;

  char settings[24];
  benchTuneFormatSettings(settings, sizeof(settings));
  Serial.printf("[BENCH] wake=%lu | %s\n", (unsigned long)wakeCount, settings);

  bool show_settings = (digitalRead(PIN_BTN_S1) == LOW);
  if (pulseMatrixAndPollS1(BENCH_BRIGHTNESS, BENCH_PULSE_MS)) {
    show_settings = true;
  }

  if (show_settings) {
    Serial.printf("[BENCH] S1 scroll: %s\n", settings);
    delay(150);
    scrollSettings(settings);
    enterDeepSleep(BENCH_INTERVAL_S * 1000U);
    return;
  }

  const uint32_t awake_ms = millis() - start_ms;
  const uint32_t interval_ms = BENCH_INTERVAL_S * 1000U;
  const uint32_t sleep_ms = awake_ms >= interval_ms ? 100U : (interval_ms - awake_ms);
  enterDeepSleep(sleep_ms);
}

#endif // FRIDGE_BENCH_TUNE
