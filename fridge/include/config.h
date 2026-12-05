#ifndef FRIDGE_CONFIG_H_
#define FRIDGE_CONFIG_H_

#include <stddef.h>
#include <stdint.h>

// ==============================================================================
// Node 'F' (Fridge Internal Sensor) — Central Hardware & Firmware Configuration
// Target Hardware: KidBright32 V1.3 (ESP32-WROOM-32)
// Pure C++ (no Arduino/ESP-IDF includes) so host unit tests share this file.
// ==============================================================================

namespace fridge_config {

// ------------------------------------------------------------------------------
// 0. Firmware Mode & Debug Settings
//    - Standalone keep-alive bench tuner is selected via PlatformIO env:
//        pio run -e bench_tune --target upload
//      which defines FRIDGE_BENCH_TUNE=1.
// ------------------------------------------------------------------------------
#ifdef FRIDGE_BENCH_TUNE
constexpr bool BENCH_TUNE_MODE = true;
#else
constexpr bool BENCH_TUNE_MODE = false;
#endif

constexpr bool LOG_PACKETS          = false;  // true -> print `packet=<hex>` to Serial
constexpr uint32_t SERIAL_BAUD_RATE = 115200;
constexpr const char* DEFAULT_NODE_ID = "F0";  // Fallback if secrets.h omits FRIDGE_NODE_ID

// ------------------------------------------------------------------------------
// 1. GPIO Pin Allocations & I2C Bus Configuration
//    - I2C0 (Wire):  GPIO 21/22 (onboard HT16K33 16x8 LED matrix @ 0x70;
//                    also auto-probed for external SHT31/SGP40 sensors)
//    - I2C1 (Wire1): GPIO 4/5 (KB Chain external SHT31 + SGP40; onboard LM73/RTC)
// ------------------------------------------------------------------------------
constexpr int PIN_I2C0_SDA  = 21;
constexpr int PIN_I2C0_SCL  = 22;
constexpr int PIN_I2C1_SDA  = 4;
constexpr int PIN_I2C1_SCL  = 5;
constexpr int PIN_LDR       = 36;  // ADC1_CH0 (onboard LDR phototransistor)
constexpr int PIN_BUTTON_S1 = 16;  // Not an RTC GPIO: polled on wake + ISR while awake
constexpr int PIN_BUTTON_S2 = 14;  // RTC_GPIO16: ext0 deep-sleep wake source
constexpr int PIN_LED_WIFI  = 2;   // Onboard Wi-Fi LED (RTC-held off through deep sleep)

// KidBright32 status LEDs are active-LOW (cathode to GPIO): 1 (HIGH) = off.
constexpr int LED_OFF_LEVEL = 1;

constexpr uint8_t I2C_ADDR_MATRIX = 0x70;  // Onboard HT16K33 16x8 LED matrix
constexpr uint8_t I2C_ADDR_SHT31  = 0x44;  // Sensirion SHT31 temperature/humidity
constexpr uint8_t I2C_ADDR_SGP40  = 0x59;  // Sensirion SGP40 VOC sensor

constexpr uint32_t I2C_CLOCK_HZ   = 100000;  // 100 kHz Standard Mode
constexpr uint32_t I2C_TIMEOUT_MS = 50;      // Defensive non-blocking bus timeout

// ------------------------------------------------------------------------------
// 2. LDR Scaling, Door-Open Detection & VOC Filtering
//    Raw KidBright LDR rises in the dark; ldrScale() inverts it and maps
//    [LDR_DARK_FLOOR .. LDR_ADC_MAX] onto [0 .. LDR_LIGHT_MAX].
// ------------------------------------------------------------------------------
constexpr uint8_t LDR_ADC_RESOLUTION_BITS = 12;
constexpr uint16_t LDR_ADC_MAX            = 4095;  // 12-bit ADC full scale
constexpr uint16_t LDR_LIGHT_MAX          = 1000;  // Top of transmitted light scale
constexpr uint16_t LDR_DARK_FLOOR         = 3095;  // Inverted ADC <= this maps to 0 (dark)

// Calibrated door-open LDR threshold shared by Node 'F' and Node 'C' (LIGHT_OPEN_LDR).
constexpr uint16_t LDR_DOOR_OPEN_THRESHOLD = 50;
constexpr bool LDR_OPEN_IS_LOW             = false;  // false: open when light > threshold

// Door-open VOC masking cooldown: 12 samples x 5 s = 60 s after door closes.
constexpr uint8_t DOOR_COOLDOWN_PACKETS = 12;

// SGP40 default compensation ticks (50 %RH, 25 degC) when SHT31 is unavailable,
// plus low-power hot-plate heat-up delay between warm-up and real measurement.
constexpr uint16_t SGP40_DEFAULT_RH_TICKS = 0x8000;
constexpr uint16_t SGP40_DEFAULT_T_TICKS  = 0x6666;
constexpr uint32_t SGP40_HEATUP_MS        = 170;
constexpr int32_t VOC_INDEX_MIN           = 0;
constexpr int32_t VOC_INDEX_MAX           = 500;

// Bytes reserved in RTC memory for Sensirion GasIndexAlgorithmParams (~200 B).
constexpr size_t VOC_ALGORITHM_STATE_BYTES = 256;

// ------------------------------------------------------------------------------
// 3. Sampling Cadence, Batching & FUC.md Wire Protocol Constants
// ------------------------------------------------------------------------------
constexpr uint32_t SAMPLE_INTERVAL_S      = 5;  // Deep-sleep wake interval (seconds)
constexpr uint8_t NODE_BATCH_SIZE         = 6;  // 6 wakes x 5 s = 30 s per normal batch
constexpr uint8_t NODE_DOOR_ALERT_ATTEMPTS = 3; // Door-close retries (3 x 5 s = 15 s)

constexpr uint8_t TELEMETRY_PROTOCOL_VERSION = 0x01;
constexpr size_t TELEMETRY_TAG_LEN           = 16;  // AES-128-GCM tag bytes
constexpr size_t TELEMETRY_IV_LEN            = 12;  // 8-byte salt + 4-byte LE counter

// Explicit wire error sentinels (interface/FUC.md & interface/README.md §2.D)
constexpr int16_t SENSOR_TEMP_ERROR   = static_cast<int16_t>(-32768);  // 0x8000
constexpr uint16_t SENSOR_VOC_ERROR   = 0xFFFF;
constexpr uint16_t SENSOR_LIGHT_ERROR = 0xFFFF;
constexpr uint16_t VOC_NULL_SENTINEL  = 0xFFFF;  // Withheld VOC during door-open / cooldown

// ------------------------------------------------------------------------------
// 4. BLE GATT Server Configuration (interface/FUC.md §1 & §6)
// ------------------------------------------------------------------------------
constexpr const char* BLE_DEVICE_NAME  = "FoodWarden-Fridge";
constexpr const char* BLE_UUID_SERVICE   = "0000FFF0-0000-1000-8000-00805F9B34FB";
constexpr const char* BLE_UUID_TELEMETRY = "0000FFF1-0000-1000-8000-00805F9B34FB";
constexpr const char* BLE_UUID_TIME_SYNC = "0000FFF2-0000-1000-8000-00805F9B34FB";

constexpr uint16_t BLE_PREFERRED_MTU          = 247;   // Gateway negotiates >= 128
constexpr uint32_t BLE_ADVERTISING_TIMEOUT_MS = 5000;  // Give up if Gateway absent
constexpr uint32_t BLE_STARTUP_MARGIN_MS      = 2000;  // NimBLE init + encryption margin
constexpr uint32_t BLE_TIME_SYNC_WAIT_MS      = 3000;  // Wait for FFF2 time write
constexpr uint32_t BLE_DELIVERY_WAIT_MS       = 3000;  // Wait for FFF1 notify/read
constexpr uint32_t BLE_DISCONNECT_WAIT_MS     = 1500;  // Peer close wait + forced close wait

// ------------------------------------------------------------------------------
// 5. LED Matrix (HT16K33), Battery-Shield Keep-Alive & Bench Tune
// ------------------------------------------------------------------------------
// HT16K33 RAM mapping:
//   1: linear column x -> RAM byte x
//   2: Adafruit-style backpack
//   3: KidBright32 (two 8x8 modules side-by-side, rows wired bottom-up)
constexpr uint8_t MATRIX_RAM_LAYOUT = 3;

constexpr size_t MATRIX_COLS            = 16;
constexpr size_t MATRIX_FONT_WIDTH      = 5;
constexpr size_t MATRIX_MAX_TEXT_COLS   = 160;
constexpr size_t MATRIX_READING_ITEMS   = 3;
constexpr size_t MATRIX_READING_ITEM_LEN = 12;

constexpr uint8_t MATRIX_DEFAULT_BRIGHTNESS = 4;    // 0..15 for S1 diagnostic scroll
constexpr uint16_t MATRIX_SCROLL_STEP_MS    = 100;  // ms per column for S1 readout
constexpr uint32_t MATRIX_ITEM_GAP_MS       = 400;  // blank pause between S1 items

// HT16K33 command opcodes
constexpr uint8_t HT16K33_CMD_OSC_ON      = 0x21;
constexpr uint8_t HT16K33_CMD_OSC_STANDBY = 0x20;
constexpr uint8_t HT16K33_CMD_DISP_ON     = 0x81;
constexpr uint8_t HT16K33_CMD_DISP_OFF    = 0x80;
constexpr uint8_t HT16K33_CMD_BRIGHTNESS  = 0xE0;  // OR with 0..15

// Wemos 18650 Battery Shield V3 (Normal mode) keep-alive pulse (cold-fridge tuned):
// All 16x8 LEDs at brightness 15/15 for 800 ms every 4 wakes (20 s). Set interval 0 to disable.
constexpr uint8_t KEEPALIVE_INTERVAL_WAKES  = 4;
constexpr uint8_t KEEPALIVE_BRIGHTNESS      = 15;
constexpr uint32_t KEEPALIVE_PULSE_MS       = 800;
constexpr uint32_t KEEPALIVE_WAIT_MARGIN_MS = 2000;

// Standalone [env:bench_tune] tuning parameters
constexpr uint8_t BENCH_BRIGHTNESS         = 15;
constexpr uint32_t BENCH_PULSE_MS          = 800;
constexpr uint32_t BENCH_INTERVAL_S        = 20;
constexpr uint8_t BENCH_SCROLL_BRIGHTNESS  = 4;
constexpr uint16_t BENCH_SCROLL_STEP_MS    = 85;
constexpr size_t BENCH_MAX_TEXT_COLS       = 128;
constexpr uint32_t BENCH_S1_POLL_MS        = 10;
constexpr uint32_t BENCH_PRE_SCROLL_DELAY_MS = 150;

// ------------------------------------------------------------------------------
// 6. FreeRTOS Task Priorities, Stack Sizes, Queues & Sleep Timings
// ------------------------------------------------------------------------------
constexpr uint8_t TASK_PRIO_BLE     = 4;
constexpr uint8_t TASK_PRIO_SENSOR  = 3;
constexpr uint8_t TASK_PRIO_DISPLAY = 2;

constexpr uint32_t TASK_STACK_BLE     = 8192;
constexpr uint32_t TASK_STACK_SENSOR  = 4096;
constexpr uint32_t TASK_STACK_DISPLAY = 3072;

constexpr uint32_t BLE_REQUEST_QUEUE_LEN  = 1;
constexpr uint32_t DISPLAY_IDLE_WINDOW_MS = 300;    // Window to catch S1/S2 press
constexpr uint32_t DISPLAY_SLEEP_GATE_MS  = 18000;  // Max wait for S1 scroll to finish
constexpr uint32_t READING_READY_WAIT_MS  = 2000;   // S1 wait for vSensorTask reading
constexpr uint32_t FORCE_BLE_POLL_MS      = 20;     // Wait for S2 force-BLE event bit
constexpr uint32_t MIN_SLEEP_MS           = 100;    // Clamp when wake overruns cycle

}  // namespace fridge_config

#endif  // FRIDGE_CONFIG_H_
