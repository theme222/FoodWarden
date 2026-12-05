#ifndef DOOR_VOC_FILTER_H_
#define DOOR_VOC_FILTER_H_

#include <stdint.h>

#include "config.h"
#include "telemetry_types.h"

// Door-open VOC masking. Opening the fridge door pushes warm, humid room air
// over the SGP40 and causes artificial VOC spikes. While the door is open, and
// for fridge_config::DOOR_COOLDOWN_PACKETS samples after it closes, the
// reported VOC index is replaced with fridge_config::VOC_NULL_SENTINEL. The Gas
// Index Algorithm itself must still be fed every cycle (see sensors.h) so its
// baseline stays valid.
//
// Pure logic with no Arduino dependencies so it can be unit tested on a host.

// True if the LDR reading says the door is open. An LDR fault counts as closed.
static inline bool doorIsOpen(uint16_t light_ldr) {
  if (light_ldr == fridge_config::SENSOR_LIGHT_ERROR) return false;
  if constexpr (fridge_config::LDR_OPEN_IS_LOW) {
    return light_ldr < fridge_config::LDR_DOOR_OPEN_THRESHOLD;
  } else {
    return light_ldr > fridge_config::LDR_DOOR_OPEN_THRESHOLD;
  }
}

// Returns the VOC value to transmit.
//   cooldown_packets_remaining: caller-owned state; place it in RTC_DATA_ATTR
//     so it survives deep sleep.
//   light_ldr: scaled LDR reading. SENSOR_LIGHT_ERROR is treated as "door state
//     unknown" and does not start a new cooldown.
//   voc_index: real algorithm output (or SENSOR_VOC_ERROR if the SGP40 failed).
static inline uint16_t doorVocFilter(uint8_t &cooldown_packets_remaining,
                                     uint16_t light_ldr, uint16_t voc_index) {
  if (doorIsOpen(light_ldr)) {
    cooldown_packets_remaining = fridge_config::DOOR_COOLDOWN_PACKETS;
    return fridge_config::VOC_NULL_SENTINEL;
  }
  if (cooldown_packets_remaining > 0) {
    cooldown_packets_remaining--;
    return fridge_config::VOC_NULL_SENTINEL;
  }
  return voc_index;
}

#endif // DOOR_VOC_FILTER_H_
