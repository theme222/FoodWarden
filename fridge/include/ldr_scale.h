#ifndef LDR_SCALE_H_
#define LDR_SCALE_H_

#include <stdint.h>

#include "config.h"

// Converts the KidBright LDR's raw 12-bit ADC reading to the transmitted light
// level, 0 (dark) .. LDR_LIGHT_MAX (bright).
//
// The raw ADC rises as it gets darker, so it is inverted first (4095 - raw).
// On the bench board (2026-11-16) the inverted value read about 3080 in pitch
// black, 3800 in room light and 4095 under a flashlight, so everything below
// fridge_config::LDR_DARK_FLOOR is "dark" and the top 1000 counts map 1:1 onto
// 0..1000: pitch black -> 0, room light -> ~705, flashlight -> 1000.
//
// Pure logic with no Arduino dependencies so it can be unit tested on a host.

static inline uint16_t ldrScale(uint16_t adc_raw) {
  if (adc_raw > fridge_config::LDR_ADC_MAX) adc_raw = fridge_config::LDR_ADC_MAX;
  const int32_t inverted = static_cast<int32_t>(fridge_config::LDR_ADC_MAX) - adc_raw;
  if (inverted <= fridge_config::LDR_DARK_FLOOR) return 0;
  const int32_t level =
      (inverted - fridge_config::LDR_DARK_FLOOR) * fridge_config::LDR_LIGHT_MAX /
      (fridge_config::LDR_ADC_MAX - fridge_config::LDR_DARK_FLOOR);
  return static_cast<uint16_t>(level > fridge_config::LDR_LIGHT_MAX ? fridge_config::LDR_LIGHT_MAX
                                                                    : level);
}

#endif // LDR_SCALE_H_
