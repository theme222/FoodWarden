#ifndef DOOR_CONFIG_H_
#define DOOR_CONFIG_H_

#include <Arduino.h>
#include <stdint.h>

// ==============================================================================
// Node 'D' (Door Closer Actuator) — Hardware & System Configuration
// Target Hardware: KidBright32 V1.3 (ESP32-WROOM-32)
// ==============================================================================

namespace door_config {

// ------------------------------------------------------------------------------
// 0. Firmware Mode & Torque Profile Toggles
//    - Default env (`pio run --target upload`): full fridge FreeRTOS + MQTTS
//      firmware (PWM 210/175/130, stall 1200 mA close / 500 mA retract).
//    - Demo env (`pio run -e demo --target upload`): lightweight cardboard-box
//      demo profile (`DOOR_DEMO=1`, PWM 150/130/100, stall 300 mA).
//    - Debug env (`pio run -e debug --target upload`): standalone Serial CLI
//      + S2 close test (`DOOR_DEBUG=1`).
// ------------------------------------------------------------------------------
#ifdef DOOR_DEBUG
constexpr bool DEBUG = true;
#else
constexpr bool DEBUG = false;
#endif

#ifdef DOOR_DEMO
constexpr bool DEMO_PROFILE      = true;
constexpr const char* PROFILE_NAME = "DEMO";
#else
constexpr bool DEMO_PROFILE      = false;
constexpr const char* PROFILE_NAME = "FRIDGE";
#endif

// ------------------------------------------------------------------------------
// 1. I2C Bus Pin Allocations
//    - I2C0 (Onboard Bus): HT16K33 16x8 LED Matrix (0x70) + Option B INA219
//    - I2C1 (JST KB Chain): LM73 Temp Sensor (0x4D) + Option A INA219
// ------------------------------------------------------------------------------
constexpr int PIN_I2C0_SDA = 21;  // Vertical Header Pin 4 (SDA0)
constexpr int PIN_I2C0_SCL = 22;  // Vertical Header Pin 3 (SCL0)

constexpr int PIN_I2C1_SDA = 4;   // JST-PH KB Chain Pin 2 (SDA1)
constexpr int PIN_I2C1_SCL = 5;   // JST-PH KB Chain Pin 3 (SCL1)

// Set to true if INA219 is wired to JST KB Chain (IO4/IO5, Option A).
// Set to false if INA219 is wired to Vertical Header (IO21/IO22, Option B).
constexpr bool INA219_USE_I2C1 = false;

constexpr uint8_t I2C_ADDR_INA219  = 0x40;
constexpr uint8_t I2C_ADDR_HT16K33 = 0x70;
constexpr uint32_t I2C_FREQ_HZ     = 100000;  // 100 kHz Standard Mode (breadboard noise immunity)
constexpr uint16_t I2C_TIMEOUT_MS  = 50;      // Defensive non-blocking bus timeout

// ------------------------------------------------------------------------------
// 2. Motor Driver (Toshiba TB6612FNG) + Worm Gear Motor (JGY-370 12V)
//    - Clockwise (CW):         AIN1 = LOW,  AIN2 = HIGH (Door Closing Action)
//    - Counter-Clockwise (CCW):AIN1 = HIGH, AIN2 = LOW  (Arm Retraction Action)
//    - Short-Brake:            AIN1 = HIGH, AIN2 = HIGH, PWMA = 0
//    - Coast / Stop:           AIN1 = LOW,  AIN2 = LOW,  PWMA = 0
// ------------------------------------------------------------------------------
constexpr int PIN_MOTOR_PWMA = 23;  // Vertical Header Pin 7 (IO23)
constexpr int PIN_MOTOR_AIN1 = 19;  // Vertical Header Pin 6 (IO19)
constexpr int PIN_MOTOR_AIN2 = 18;  // Vertical Header Pin 5 (IO18)

constexpr uint8_t PWM_LEDC_CHANNEL    = 0;
constexpr uint32_t PWM_FREQ_HZ        = 20000;  // 20 kHz (ultrasonic, silent PWM)
constexpr uint8_t PWM_RESOLUTION_BITS = 8;      // 0 - 255 duty cycle

#ifdef DOOR_DEMO
constexpr uint8_t PWM_DUTY_CLOSING    = 150;    // Gentle forward push for cardboard-box demo (0-255)
constexpr uint8_t PWM_DUTY_RETRACTING = 130;    // Gentle reverse retraction for demo (0-255)
constexpr uint8_t PWM_DUTY_HOMING     = 100;    // Gentle boot homing speed for demo (0-255)
#else
constexpr uint8_t PWM_DUTY_CLOSING    = 210;    // Forward push speed for full fridge door (0-255)
constexpr uint8_t PWM_DUTY_RETRACTING = 175;    // Reverse retraction speed (0-255; un-wedges flexed arm cleanly)
constexpr uint8_t PWM_DUTY_HOMING     = 130;    // Boot homing speed (0-255; breaks stiction if reset while wedged)
#endif
constexpr uint16_t PWM_SOFT_START_MS  = 250;    // Ramp duration to reduce inrush spike

// Dead-time between CW closing drive and CCW retraction so back-EMF & inductive current settle
constexpr uint32_t REVERSE_BRAKE_HOLD_MS = 80;  // Active short-brake dwell before reversing
constexpr uint32_t REVERSE_COAST_HOLD_MS = 20;  // High-Z coast dwell before energizing CCW

// Pre-motion audible warning pattern (3 x 120 ms beeps = 720 ms before motor starts)
constexpr uint16_t WARNING_BEEP_STEP_MS  = 120;
constexpr uint8_t WARNING_BEEP_STEPS     = 6;
constexpr uint32_t WARNING_BEEP_FREQ_HZ  = 2200;

// Brief CW push after IR detects closed to seat gasket without over-flexing the arm
constexpr uint32_t POST_IR_SEAL_DELAY_MS = 30;

// ------------------------------------------------------------------------------
// 3. Door & Position Sensors + KidBright32 Onboard Peripherals
// ------------------------------------------------------------------------------
// TCRT5000 Digital IR Obstacle Sensor (LOW = Door Closed / Reflection <= 5mm)
constexpr int PIN_IR_DOOR_CLOSED = 34;  // Input-only GPIO34 (IN3)

// Mechanical Roller Lever Microswitch (COM -> 3.3V, NO -> IO35 + 1k ext. pulldown to GND; HIGH = Homed)
// Note: GPIO35 is input-only with no internal pull-up/pull-down; external 1k pulldown is required.
constexpr int PIN_LIMIT_SWITCH              = 35;    // Input-only GPIO35 (IN4)
constexpr uint8_t LIMIT_SWITCH_ACTIVE_LEVEL = HIGH;  // Active HIGH when pressed to 3.3V

// KidBright32 Onboard Pushbuttons (Active LOW with INPUT_PULLUP)
constexpr int PIN_BTN_EMERGENCY_ABORT = 16;  // Button S1 (Hardware Emergency Abort ISR)
constexpr int PIN_BTN_DEBUG_CLOSE     = 14;  // Button S2 (Manual Debug Close Trigger ISR)

// KidBright32 Onboard Piezo Buzzer & Status LEDs
constexpr int PIN_BUZZER   = 13;
constexpr int PIN_LED_BT   = 17;  // Active LOW onboard LED
constexpr int PIN_LED_WIFI = 2;   // Active LOW onboard LED
constexpr int PIN_LED_NTP  = 15;  // Active LOW onboard LED
constexpr int PIN_LED_IOT  = 12;  // Active LOW onboard LED

// Switch / Button ISR Software Debounce Window
constexpr uint32_t ISR_DEBOUNCE_MS = 50;

// ------------------------------------------------------------------------------
// 4. Current Sensing & Mechanical Safety Thresholds
//    Calibrated for the bench JGY-370 12V worm gear motor (20-70 mA free-run)
// ------------------------------------------------------------------------------
constexpr uint16_t CURRENT_NORMAL_MIN_MA          = 20;
#ifdef DOOR_DEMO
constexpr uint16_t CURRENT_WARNING_MA             = 150;
constexpr uint16_t CURRENT_STALL_LIMIT_MA         = 300;   // Cardboard-box demo closing obstruction cutoff
constexpr uint16_t CURRENT_STALL_LIMIT_RETRACT_MA = 300;   // Cardboard-box demo retraction/homing jam cutoff
#else
constexpr uint16_t CURRENT_WARNING_MA             = 300;
constexpr uint16_t CURRENT_STALL_LIMIT_MA         = 1200;  // Closing push obstruction cutoff
constexpr uint16_t CURRENT_STALL_LIMIT_RETRACT_MA = 500;   // Lower retraction/homing jam cutoff to protect limit switch tower
#endif
constexpr uint16_t CURRENT_FAULT_SENTINEL_MA      = 0xFFFF;

// Ignore startup DC motor inrush current for the first 150 ms of closing movement
constexpr uint32_t CURRENT_INRUSH_BLANKING_MS  = 150;
// Longer blanking on CCW retraction/homing so a flexed arm can peel off the closed door
constexpr uint32_t CURRENT_RETRACT_BLANKING_MS = 350;

// Number of consecutive >= CURRENT_STALL_LIMIT_MA samples at 100 Hz (10 ms) required to trip
// (2 samples * 10 ms = 20 ms response time, well within <= 100 ms requirement)
constexpr uint8_t CURRENT_STALL_CONSECUTIVE_SAMPLES = 2;

// Consecutive INA219 I2C read failures before latching INA219_I2C_UNRESPONSIVE
// (3 samples * 10 ms = 30 ms moving, within <= 100 ms cutoff; 300 ms while idle)
constexpr uint8_t INA219_FAULT_CONSECUTIVE_ERRORS = 3;

// Consecutive valid INA219 reads required to auto-recover from INA219 I2C fault
constexpr uint8_t INA219_RECOVERY_CONSECUTIVE_OK = 3;

// Re-probe / I2C bus recovery interval while INA219 is faulted
constexpr uint32_t INA219_RECOVERY_PROBE_MS = 500;

// Hard motion timeout (default 30 seconds if not overridden by CLOSE_DOOR cmd)
constexpr uint32_t DEFAULT_MOTION_TIMEOUT_S  = 30;
constexpr uint32_t DEFAULT_MOTION_TIMEOUT_MS = DEFAULT_MOTION_TIMEOUT_S * 1000UL;

// ------------------------------------------------------------------------------
// 5. FreeRTOS Task Priorities, Stack Sizes, Core Affinity & Timing
// ------------------------------------------------------------------------------
// Priority hierarchy: CurrentMonitor (4) > MotorControl (3) > MqttComm (2)
constexpr UBaseType_t TASK_PRIO_CURRENT_MONITOR = 4;
constexpr UBaseType_t TASK_PRIO_MOTOR_CONTROL   = 3;
constexpr UBaseType_t TASK_PRIO_MQTT_COMM       = 2;

constexpr uint32_t STACK_SIZE_CURRENT_MONITOR = 4096;
constexpr uint32_t STACK_SIZE_MOTOR_CONTROL   = 6144;
constexpr uint32_t STACK_SIZE_MQTT_COMM       = 8192;  // TLS requires larger stack

constexpr BaseType_t CORE_APP_SAFETY = 1;  // Core 1 for deterministic real-time control
constexpr BaseType_t CORE_NET_COMM   = 0;  // Core 0 alongside Wi-Fi / LwIP stack

// Sampling & loop intervals
constexpr uint32_t CURRENT_SAMPLE_MOVING_MS = 10;    // 100 Hz while motor is active
constexpr uint32_t CURRENT_SAMPLE_IDLE_MS   = 100;   // 10 Hz while motor is idle
constexpr uint32_t MOTOR_FSM_TICK_MS        = 20;    // 50 Hz IR & timeout check while moving
constexpr uint32_t LED_MATRIX_REFRESH_MS    = 100;   // 10 Hz current display update on 16x8 LED
constexpr uint32_t MQTT_LOOP_INTERVAL_MS    = 10;    // 100 Hz PubSubClient keepalive pump
constexpr uint32_t TELEMETRY_INTERVAL_MS    = 1000;  // 1 Hz periodic telemetry stream

// Queue depths
constexpr UBaseType_t INCOMING_MSG_QUEUE_LENGTH = 8;   // Commands from Gateway 'C' (xIncomingMsgQueue)
constexpr UBaseType_t OUTGOING_MSG_QUEUE_LENGTH = 16;  // Events to Gateway 'C' (xOutgoingMsgQueue)

// ------------------------------------------------------------------------------
// 6. MQTTS Topics & Reconnection Backoff (per interface/CBD.md)
// ------------------------------------------------------------------------------
constexpr const char* TOPIC_DOOR_CMD       = "fridge/door/cmd";
constexpr const char* TOPIC_DOOR_EVENT     = "fridge/door/event";
constexpr const char* TOPIC_DOOR_TELEMETRY = "fridge/door/telemetry";
constexpr const char* TOPIC_DOOR_TIME_REQ  = "fridge/door/time/req";
constexpr const char* TOPIC_DOOR_TIME_RES  = "fridge/door/time/res";
constexpr const char* TOPIC_DOOR_STATUS    = "fridge/door/status";

constexpr uint32_t TIME_RESYNC_INTERVAL_S   = 604800UL;  // 7 days in seconds
constexpr uint32_t RECONNECT_BACKOFF_MIN_MS = 1000;      // 1s initial MQTTS backoff
constexpr uint32_t RECONNECT_BACKOFF_MAX_MS = 16000;     // 16s max MQTTS backoff
constexpr uint32_t WIFI_CONNECT_TIMEOUT_MS         = 10000;  // Uninterrupted 10s Wi-Fi assoc/DHCP window
constexpr uint32_t WIFI_RECONNECT_MAX_MS           = 20000;  // 20s max Wi-Fi retry interval
constexpr uint32_t WIFI_RESET_SETTLE_MS            = 250;    // Delay between WiFi.disconnect(true) & begin()
constexpr uint8_t WIFI_AUTH_EXPIRE_ROTATE_THRESHOLD = 2;     // Rotate STA MAC after N reason=2 (stale AP entry)
constexpr uint16_t MQTT_KEEPALIVE_S                = 10;     // Faster dead-link detection
constexpr uint16_t MQTT_SOCKET_TIMEOUT_S           = 5;      // Prevent 15-30s TLS/socket stalls

// Expected DNS SAN / Common Name inside Mosquitto's server.crt for TLS verification.
// Matches `DNS:foodwarden-gateway.local` in server.crt even when connecting by IP.
constexpr const char* MQTT_TLS_SERVER_CN = "foodwarden-gateway.local";

}  // namespace door_config

#endif  // DOOR_CONFIG_H_
