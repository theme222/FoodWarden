#ifndef SENSORS_H_
#define SENSORS_H_

#include <Arduino.h>
#include <SensirionI2CSgp40.h>
#include <SensirionI2cSht3x.h>
#include <Wire.h>
#include <math.h>
#include <stdint.h>

#include "config.h"
#include "ldr_scale.h"
#include "telemetry_types.h"
#include "voc_algorithm.h"

// SHT31 (temp/RH), SGP40 (VOC + Gas Index Algorithm), and onboard LDR driver.
// Auto-detects whether SHT31 + SGP40 sit on I2C1 (GPIO 4/5) or I2C0 (GPIO 21/22).

namespace fridge_sensors_detail {
inline SensirionI2cSht3x sht31;
inline SensirionI2CSgp40 sgp40;
inline VocAlgorithmState *voc_state = nullptr; // RTC memory, set by sensorsInit()
inline TwoWire *bus = &Wire1;                  // bus the sensors were found on

inline bool i2cDevicePresent(TwoWire &b, uint8_t address) {
  b.beginTransmission(address);
  return b.endTransmission() == 0;
}

inline bool i2cDevicePresent(uint8_t address) { return i2cDevicePresent(*bus, address); }

inline bool sensorsOn(TwoWire &b) {
  return i2cDevicePresent(b, fridge_config::I2C_ADDR_SHT31) ||
         i2cDevicePresent(b, fridge_config::I2C_ADDR_SGP40);
}

inline uint16_t rhToTicks(float rh) {
  if (rh < 0.0f) rh = 0.0f;
  if (rh > 100.0f) rh = 100.0f;
  return static_cast<uint16_t>(rh * 65535.0f / 100.0f);
}

inline uint16_t tempToTicks(float temp_c) {
  if (temp_c < -45.0f) temp_c = -45.0f;
  if (temp_c > 130.0f) temp_c = 130.0f;
  return static_cast<uint16_t>((temp_c + 45.0f) * 65535.0f / 175.0f);
}

// Cold-boot wiring diagnostic: list every address that ACKs on a bus.
inline void scanI2C(TwoWire &target_bus, const char *name) {
  Serial.printf("i2c scan %s:", name);
  int found = 0;
  for (uint8_t addr = 0x08; addr < 0x78; addr++) {
    target_bus.beginTransmission(addr);
    if (target_bus.endTransmission() == 0) {
      Serial.printf(" 0x%02X", addr);
      found++;
    }
  }
  Serial.println(found ? "" : " (nothing)");
}
} // namespace fridge_sensors_detail

// Initialise I2C buses, SHT31, SGP40, VOC algorithm state, and LDR pin.
// `voc` must live in RTC_DATA_ATTR and outlive all sensorsRead() calls.
inline void sensorsInit(VocAlgorithmState &voc) {
  Wire1.begin(fridge_config::PIN_I2C1_SDA, fridge_config::PIN_I2C1_SCL,
              fridge_config::I2C_CLOCK_HZ);
  Wire1.setTimeOut(fridge_config::I2C_TIMEOUT_MS);
  Wire.begin(fridge_config::PIN_I2C0_SDA, fridge_config::PIN_I2C0_SCL,
             fridge_config::I2C_CLOCK_HZ);
  Wire.setTimeOut(fridge_config::I2C_TIMEOUT_MS);

  if (!voc.valid) { // cold boot only: show what is wired
    fridge_sensors_detail::scanI2C(Wire1, "GPIO4/5 (onboard 0x4D 0x6F)");
    fridge_sensors_detail::scanI2C(Wire, "GPIO21/22 (matrix 0x70)");
  }

  // The SHT31 + SGP40 may sit on either 4-pin connector: GPIO 4/5 (I2C1) or
  // GPIO 21/22 (I2C0, shared with the LED matrix). Use whichever answers.
  if (fridge_sensors_detail::sensorsOn(Wire1) || !fridge_sensors_detail::sensorsOn(Wire)) {
    fridge_sensors_detail::bus = &Wire1;
    Wire.end(); // the matrix driver starts Wire itself when needed
  } else {
    fridge_sensors_detail::bus = &Wire;
    Wire1.end();
  }
  if (!voc.valid) {
    Serial.printf("sensors on %s\n",
                  fridge_sensors_detail::bus == &Wire ? "GPIO21/22" : "GPIO4/5");
  }

  fridge_sensors_detail::sht31.begin(*fridge_sensors_detail::bus, fridge_config::I2C_ADDR_SHT31);
  fridge_sensors_detail::sgp40.begin(*fridge_sensors_detail::bus);

  vocAlgorithmBegin(voc, static_cast<float>(fridge_config::SAMPLE_INTERVAL_S));
  fridge_sensors_detail::voc_state = &voc;

  analogReadResolution(fridge_config::LDR_ADC_RESOLUTION_BITS);
  analogSetPinAttenuation(fridge_config::PIN_LDR, ADC_11db);
}

// True when sensorsInit() found the sensors on I2C0 (GPIO 21/22), the bus the
// LED matrix also uses, so the matrix must not shut that bus down.
inline bool sensorsShareMatrixBus() { return fridge_sensors_detail::bus == &Wire; }

// Read all sensors. The VOC algorithm is fed on every call regardless of door
// state. Never blocks on a missing sensor; failures return sentinels.
inline SensorReading sensorsRead() {
  SensorReading reading;
  reading.temp_cdeg = fridge_config::SENSOR_TEMP_ERROR;
  reading.voc_index = fridge_config::SENSOR_VOC_ERROR;
  reading.humidity_rh = -1.0f;
  reading.voc_sraw = 0;
  reading.sgp40_err = -1;

  // 1. LDR: inverted and scaled to 0 (dark) .. LDR_LIGHT_MAX (bright)
  reading.light_ldr = ldrScale(static_cast<uint16_t>(analogRead(fridge_config::PIN_LDR)));

  // 2. SHT31 temperature + humidity (single shot, high repeatability)
  uint16_t rh_ticks = fridge_config::SGP40_DEFAULT_RH_TICKS;
  uint16_t t_ticks = fridge_config::SGP40_DEFAULT_T_TICKS;
  if (fridge_sensors_detail::i2cDevicePresent(fridge_config::I2C_ADDR_SHT31)) {
    float temp_c = 0.0f;
    float rh = 0.0f;
    if (fridge_sensors_detail::sht31.measureSingleShot(REPEATABILITY_HIGH, false, temp_c, rh) ==
        0) {
      reading.temp_cdeg = static_cast<int16_t>(lroundf(temp_c * 100.0f));
      reading.humidity_rh = rh;
      rh_ticks = fridge_sensors_detail::rhToTicks(rh);
      t_ticks = fridge_sensors_detail::tempToTicks(temp_c);
    }
  }

  // 3. SGP40: always feed the Gas Index Algorithm, whatever the door state, so
  //    its moving baseline sees an uninterrupted stream. Sensirion low-power
  //    sequence: warm-up read, heat-up delay, real read, heater off.
  if (fridge_sensors_detail::i2cDevicePresent(fridge_config::I2C_ADDR_SGP40)) {
    if (fridge_sensors_detail::voc_state != nullptr) {
      uint16_t sraw = 0;
      uint16_t err = fridge_sensors_detail::sgp40.measureRawSignal(rh_ticks, t_ticks, sraw);
      if (err == 0) {
        delay(fridge_config::SGP40_HEATUP_MS);
        err = fridge_sensors_detail::sgp40.measureRawSignal(rh_ticks, t_ticks, sraw);
      }
      reading.sgp40_err = static_cast<int16_t>(err);
      reading.voc_sraw = sraw;
      if (err == 0) {
        const int32_t voc =
            vocAlgorithmProcess(*fridge_sensors_detail::voc_state, static_cast<int32_t>(sraw));
        if (voc >= fridge_config::VOC_INDEX_MIN && voc <= fridge_config::VOC_INDEX_MAX) {
          reading.voc_index = static_cast<uint16_t>(voc);
        }
      }
    }
    // Always put the SGP40 in idle mode (heater off) before deep sleep.
    fridge_sensors_detail::sgp40.turnHeaterOff();
  }

  return reading;
}

#endif // SENSORS_H_
