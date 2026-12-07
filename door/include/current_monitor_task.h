#ifndef DOOR_CURRENT_MONITOR_TASK_H_
#define DOOR_CURRENT_MONITOR_TASK_H_

#include <Arduino.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <stdint.h>

#include "config.h"
#include "controllers.h"
#include "protocol_codec.h"
#include "rtos_state.h"
#include "types.h"

// ==============================================================================
// Node 'D' (Door Closer Actuator) — vCurrentMonitorTask (Priority 4, Core 1)
// Samples INA219 at 100 Hz during motion (10 Hz idle), triggers stall/I2C fault
// notifications in <= 20 ms, and updates the KidBright32 16x8 LED matrix.
// ==============================================================================

namespace door_tasks {

inline bool isMotorStateActive(door_types::MotorState state) {
  return state == door_types::MotorState::CLOSING ||
         state == door_types::MotorState::RETRACTING ||
         state == door_types::MotorState::HOMING_ON_BOOT;
}

inline void sampleAndEvaluateCurrent(
    uint32_t now_ms, const door_types::SharedDoorStatus& status,
    door_protocol::Ina219HealthTracker& health, uint32_t& last_probe_ms,
    uint8_t& consecutive_stall_count, bool& fault_notified,
    bool& force_matrix_redraw) {
  door_rtos::RtosState& rtos = door_rtos::state();
  uint16_t current_ma        = door_config::CURRENT_FAULT_SENTINEL_MA;
  const bool moving          = isMotorStateActive(status.motor_state);

  // Faulted state: periodically re-probe / re-init the INA219 and auto-recover
  // once INA219_RECOVERY_CONSECUTIVE_OK clean readings succeed in a row.
  if (!health.healthy) {
    consecutive_stall_count = 0;
    bool read_ok            = false;
    bool attempted_probe    = false;

    if (health.consecutive_ok == 0) {
      if ((now_ms - last_probe_ms) >= door_config::INA219_RECOVERY_PROBE_MS) {
        last_probe_ms   = now_ms;
        attempted_probe = true;
        bool bus_reset  = false;
        if (door_controllers::recoverCurrentSensor(
                rtos.ina, rtos.matrix, rtos.matrix_hw_ok, bus_reset)) {
          read_ok = door_controllers::readCurrentMa(rtos.ina, current_ma);
        }
        if (bus_reset) {
          force_matrix_redraw = true;
        }
      }
    } else {
      attempted_probe = true;
      read_ok         = door_controllers::readCurrentMa(rtos.ina, current_ma);
    }

    if (!attempted_probe) {
      return;
    }

    const door_protocol::Ina219HealthTransition transition =
        door_protocol::evaluateIna219HealthSample(read_ok, health);
    if (!read_ok) {
      last_probe_ms = now_ms;
      door_rtos::updateCurrentMetrics(door_config::CURRENT_FAULT_SENTINEL_MA,
                                      false, 0);
      return;
    }

    if (transition == door_protocol::Ina219HealthTransition::RECOVERED) {
      rtos.ina_hw_ok = true;
      fault_notified = false;
      door_rtos::updateCurrentMetrics(current_ma, true, 0);
      Serial.printf("[INA219] I2C recovered (%u mA) -> notifying motor task\n",
                    current_ma);
      if (rtos.motor_task_handle != nullptr) {
        xTaskNotify(rtos.motor_task_handle,
                    door_types::NOTIFY_INA219_RECOVERED, eSetBits);
      }
    }
    return;
  }

  // Healthy state: sample current, attempting one fast re-init retry on error
  // (recovers brief contact glitches or VCC brownouts that wipe calibration).
  bool read_ok = door_controllers::readCurrentMa(rtos.ina, current_ma);
  if (!read_ok && door_controllers::initCurrentSensor(rtos.ina)) {
    read_ok = door_controllers::readCurrentMa(rtos.ina, current_ma);
  }

  const door_protocol::Ina219HealthTransition transition =
      door_protocol::evaluateIna219HealthSample(read_ok, health);

  if (!read_ok) {
    consecutive_stall_count = 0;
    if (transition == door_protocol::Ina219HealthTransition::TRIPPED_FAULT) {
      rtos.ina_hw_ok = false;
      last_probe_ms  = now_ms;
      door_rtos::updateCurrentMetrics(door_config::CURRENT_FAULT_SENTINEL_MA,
                                      false, 0);
      if (!fault_notified && rtos.motor_task_handle != nullptr) {
        Serial.printf(
            "[INA219] I2C fault (%u consecutive errors) -> notifying motor task\n",
            health.consecutive_errors);
        xTaskNotify(rtos.motor_task_handle, door_types::NOTIFY_INA219_FAULT,
                    eSetBits);
        fault_notified = true;
      }
    } else {
      Serial.printf("[INA219] Transient I2C error (%u/%u)\n",
                    health.consecutive_errors,
                    door_config::INA219_FAULT_CONSECUTIVE_ERRORS);
    }
    return;
  }

  fault_notified = false;
  if (!moving) {
    consecutive_stall_count = 0;
    door_rtos::updateCurrentMetrics(current_ma, true, 0);
    return;
  }

  const uint32_t elapsed_ms = now_ms - status.motion_start_ms;
  const bool is_closing     = (status.motor_state == door_types::MotorState::CLOSING);
  const uint16_t stall_limit_ma = is_closing
                                      ? door_config::CURRENT_STALL_LIMIT_MA
                                      : door_config::CURRENT_STALL_LIMIT_RETRACT_MA;
  const uint32_t blanking_ms    = is_closing
                                      ? door_config::CURRENT_INRUSH_BLANKING_MS
                                      : door_config::CURRENT_RETRACT_BLANKING_MS;
  const uint8_t prev_stall      = consecutive_stall_count;
  const bool tripped            = door_protocol::evaluateStallSample(
      elapsed_ms, current_ma, consecutive_stall_count, stall_limit_ma, blanking_ms);
  if (!tripped) {
    if (prev_stall == 0 && consecutive_stall_count > 0) {
      rtos.stall_first_over_us = door_rtos::nowUs();
    } else if (consecutive_stall_count == 0) {
      rtos.stall_first_over_us = 0;
    }
  }
  door_rtos::updateCurrentMetrics(current_ma, true, tripped ? current_ma : 0);

  if (tripped && rtos.motor_task_handle != nullptr) {
    const uint64_t trip_us = door_rtos::nowUs();
    rtos.stall_trip_us     = trip_us;
    if (rtos.stall_first_over_us == 0) {
      rtos.stall_first_over_us = trip_us;
    }
    Serial.printf("[INA219] Stall tripped (%u mA >= %u mA) -> notifying motor task\n",
                  current_ma, stall_limit_ma);
    consecutive_stall_count = 0;
    xTaskNotify(rtos.motor_task_handle, door_types::NOTIFY_OBSTRUCTION_STALL,
                eSetBits);
  }
}

inline void refreshCurrentDisplay(uint32_t now_ms,
                                  const door_types::SharedDoorStatus& status,
                                  door_types::MotorState& prev_state,
                                  uint32_t& last_matrix_ms,
                                  bool& force_matrix_redraw) {
  door_rtos::RtosState& rtos = door_rtos::state();
  if (!rtos.matrix_hw_ok) {
    return;
  }

  if (isMotorStateActive(status.motor_state)) {
    if (force_matrix_redraw ||
        (now_ms - last_matrix_ms) >= door_config::LED_MATRIX_REFRESH_MS) {
      last_matrix_ms      = now_ms;
      force_matrix_redraw = false;
      door_controllers::displayMatrixCurrentMa(rtos.matrix, status.current_ma);
    }
  } else if (force_matrix_redraw || status.motor_state != prev_state) {
    force_matrix_redraw = false;
    door_controllers::displayMatrixText(
        rtos.matrix,
        (status.motor_state == door_types::MotorState::FAULT) ? "ERR" : "OK");
  }
  prev_state = status.motor_state;
}

inline void vCurrentMonitorTask(void* pvParameters) {
  (void)pvParameters;

  door_rtos::RtosState& rtos         = door_rtos::state();
  door_protocol::Ina219HealthTracker health = {rtos.ina_hw_ok, 0, 0};
  uint32_t last_probe_ms             = millis();
  uint8_t consecutive_stall_count    = 0;
  bool fault_notified                = !rtos.ina_hw_ok;
  bool force_matrix_redraw           = false;
  uint32_t last_matrix_ms            = 0;
  door_types::MotorState prev_state  = door_types::MotorState::HOMING_ON_BOOT;

  for (;;) {
    const door_types::SharedDoorStatus status = door_rtos::getSharedStatus();
    const uint32_t now_ms                     = millis();

    sampleAndEvaluateCurrent(now_ms, status, health, last_probe_ms,
                             consecutive_stall_count, fault_notified,
                             force_matrix_redraw);

    const door_types::SharedDoorStatus updated = door_rtos::getSharedStatus();
    refreshCurrentDisplay(now_ms, updated, prev_state, last_matrix_ms,
                          force_matrix_redraw);

    const uint32_t period_ms = isMotorStateActive(updated.motor_state)
                                   ? door_config::CURRENT_SAMPLE_MOVING_MS
                                   : door_config::CURRENT_SAMPLE_IDLE_MS;
    vTaskDelay(pdMS_TO_TICKS(period_ms));
  }
}

}  // namespace door_tasks

#endif  // DOOR_CURRENT_MONITOR_TASK_H_
