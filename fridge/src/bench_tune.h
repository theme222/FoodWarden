#ifndef BENCH_TUNE_H_
#define BENCH_TUNE_H_

#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

// Standalone bench-tuning mode for Node 'F' (Wemos battery shield keep-alive).
// Flash with: pio run -e bench_tune --target upload
// Kept completely separate from the main firmware (`tasks.cpp`, `sensors.cpp`, `ble_gatt.cpp`).
//
// Edit these three constants directly to tune:
static const uint8_t BENCH_BRIGHTNESS = 15;   // HT16K33 brightness (0..15)
static const uint32_t BENCH_PULSE_MS = 800;   // LED matrix pulse duration (ms)
static const uint32_t BENCH_INTERVAL_S = 20;   // seconds between pulses (deep sleep in between)

// Formats the active bench settings for scrolling on the 16x8 LED matrix and Serial,
// e.g. "B15 800MS 20S".
static inline int benchTuneFormatSettings(char *out, size_t cap) {
  return snprintf(out, cap, "B%u %luMS %luS", (unsigned)BENCH_BRIGHTNESS,
                  (unsigned long)BENCH_PULSE_MS, (unsigned long)BENCH_INTERVAL_S);
}

#ifdef FRIDGE_BENCH_TUNE
// Entrypoint called from setup() when FRIDGE_BENCH_TUNE is enabled. Does not return (deep sleeps).
void benchTuneRun();
#endif

#endif // BENCH_TUNE_H_
