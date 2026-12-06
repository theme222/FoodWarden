#ifndef TELEMETRY_TYPES_H_
#define TELEMETRY_TYPES_H_

#include <stddef.h>
#include <stdint.h>

#include "config.h"

// Local mirror of interface/FUC.md §3.A. Keep in sync with the contract; do not
// include files from interface/ directly.

// Plaintext AAD Header (15 bytes, unencrypted, authenticated via GCM AAD)
struct __attribute__((packed)) TelemetryHeader {
  uint8_t version;         // Protocol format version (0x01)
  char node_id[2];         // 2-byte ASCII node identifier (e.g. "F0")
  uint8_t session_salt[8]; // Random 64-bit session salt generated on cold boot
  uint32_t counter;        // Monotonic sequence counter per session (Little-Endian)
};

// Individual Sensor Reading with dedicated timestamp (14 bytes)
struct __attribute__((packed)) SensorSample {
  uint64_t timestamp_s; // Second-accurate Unix timestamp (Little-Endian)
  int16_t temp_cdeg;    // Centi-degrees Celsius; 0x8000 = Error
  uint16_t voc_index;   // Gas Index 1-500; 0 = warming up; 0xFFFF = Error / withheld
  uint16_t light_ldr;   // Light level 0 (dark) - 1000 (bright), see ldr_scale.h; 0xFFFF = Error
};

// Encrypted Payload Structure (1 + N * 14 bytes)
struct __attribute__((packed)) SensorPacketPayload {
  uint8_t sample_count;                               // Number of batched samples (1 to 6)
  SensorSample samples[fridge_config::NODE_BATCH_SIZE]; // Batched readings (up to 84 bytes)
};

// Complete Sensirion Gas Index Algorithm state carried in RTC_DATA_ATTR across deep sleep.
// Kept opaque here so pure-logic headers stay free of hardware/library includes.
struct VocAlgorithmState {
  bool valid; // false on cold boot: the algorithm starts fresh
  uint8_t params[fridge_config::VOC_ALGORITHM_STATE_BYTES];
};

// Full local sensor reading including non-transmitted diagnostics.
struct SensorReading {
  int16_t temp_cdeg;  // SENSOR_TEMP_ERROR on failure
  uint16_t voc_index; // Raw algorithm output: 0 = warming up, SENSOR_VOC_ERROR on failure
  uint16_t light_ldr; // 0 = dark .. 1000 = bright (ldr_scale.h); SENSOR_LIGHT_ERROR on failure
  float humidity_rh;  // %RH, or negative if unavailable (diagnostic only, not transmitted)
  uint16_t voc_sraw;  // SGP40 raw signal fed to the algorithm, 0 if not read (diagnostic only)
  int16_t sgp40_err;  // SGP40 driver error code, 0 = OK, -1 = not found (diagnostic only)
};

constexpr size_t TELEMETRY_MAX_PACKET_LEN =
    sizeof(TelemetryHeader) + sizeof(SensorPacketPayload) + fridge_config::TELEMETRY_TAG_LEN;

static_assert(sizeof(TelemetryHeader) == 15, "TelemetryHeader must be 15 bytes");
static_assert(sizeof(SensorSample) == 14, "SensorSample must be 14 bytes");
static_assert(sizeof(SensorPacketPayload) == 85, "SensorPacketPayload must be 85 bytes");
static_assert(TELEMETRY_MAX_PACKET_LEN == 116, "TELEMETRY_MAX_PACKET_LEN must be 116 bytes");

#endif // TELEMETRY_TYPES_H_
