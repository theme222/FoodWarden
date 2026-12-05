# Node 'D' (Door Closer Actuator) — Hardware & Software Architecture

This document specifies the hardware pinouts, power isolation architecture, actuator control lines, and firmware stack for **Node `'D'`** (`door/`), the external motorized door-closing safety node mounted on top of the refrigerator.

* **Related Documents:**
  * [`README.md`](README.md) — Setup, build, flash, and test commands
  * [`GOAL.md`](GOAL.md) — Safety fail-safes, feature, and edge-case checklist
  * [`SUMMARY.md`](../SUMMARY.md) — System-wide architecture
  * **Interface:** [`CBD.md`](../interface/CBD.md) (Camera ↔ Door MQTT over TLS)

---

## 1. Hardware Architecture & Exact Pin Numbers

### A. Microcontroller & Dual-Rail Power Architecture
* **Board:** **KidBright32 V1.3** (powered by **ESP32-WROOM-32**, Dual-Core Xtensa 32-bit LX6 @ 240 MHz, 520 KB SRAM, 4 MB Flash).
* **12V DC Wall Power Input:**
  * `12V (+)` → **LM2596 Buck Converter `IN+`** **AND** **INA219 `VIN+`** *(22 AWG wire)*
  * `GND (-)` → **LM2596 Buck Converter `IN-`** *(Common Ground star point, 22 AWG wire)*
* **5V Regulated Microcontroller Power:**
  * **LM2596 `OUT+`** (tuned to `5.0V`) → Micro-USB cable **Red wire (`+5V`)** → KidBright32 Micro-USB port
  * **LM2596 `OUT-`** → Micro-USB cable **Black wire (`GND`)** → KidBright32 Micro-USB port & Breadboard **`GND` Rail**

### B. Actuator, Driver & Sensor Pinout Table

| Component | Part Number / Model | Interface / Bus | KidBright32 V1.3 / ESP32 Exact Pin(s) | Electrical Details | Role & Safety Function |
|---|---|---|---|---|---|
| **Current Reader** | **Texas Instruments INA219** Breakout | **Option A (JST-PH KB Chain `I2C1`):**<br>`SDA1 = IO4`, `SCL1 = IO5`<br>**Option B (Vertical Header `I2C0`):**<br>`SDA0 = IO21`, `SCL0 = IO22` | • **Option A (JST):** Pin 2 (`IO4` / `SDA1`), Pin 3 (`IO5` / `SCL1`)<br>• **Option B (Vertical):** Pin 4 (`IO21` / `SDA0`), Pin 3 (`IO22` / `SCL0`)<br>• `VCC` = Breadboard **`3.3V` Rail**<br>• `GND` = Breadboard **`GND` Rail** | • I2C Addr: **`0x40`**<br>• Shunt (`0.1 Ω`): `VIN+` to `12V (+)`, `VIN-` to `TB6612FNG VM` | High-side DC current monitor sampling motor draw at `≥ 50 Hz` to detect physical obstructions/stalls and trigger immediate retraction. |
| **Motor Driver** | **Toshiba TB6612FNG** Dual H-Bridge | Digital GPIO + Hardware `LEDC` PWM | • `PWMA` = **`IO23`** (Vertical Header Pin 7)<br>• `AIN1` = **`IO19`** (Vertical Header Pin 6)<br>• `AIN2` = **`IO18`** (Vertical Header Pin 5)<br>• `STBY` = Breadboard **`3.3V` Rail** (Pulled permanently `HIGH`) | • `VCC` = Breadboard **`3.3V` Rail**<br>• `GND` & `PGND` = Breadboard **`GND` Rail** *(22 AWG for `PGND`)*<br>• `VM` = **`12V`** (from `INA219 VIN-`, *22 AWG*)<br>• `AO1`, `AO2` = Motor tabs 1 & 2 *(22 AWG)* | Controls speed (`PWMA`) and direction (`AIN1`/`AIN2`):<br>• **Clockwise (CW)** = Closing action (forward push)<br>• **Counter-Clockwise (CCW)** = Retraction action<br>• Active short-brake on stop/abort. |
| **Worm Gear Motor** | **JGY-370 12V DC Worm Gear Motor** (`18 RPM`) | 2-Wire DC Motor Output (`AO1`, `AO2`) | Driven via **TB6612FNG** (`IO23`, `IO19`, `IO18`) | `12V DC` (*22 AWG* leads), high-torque self-locking worm gear | Drives the mechanical arm: **Clockwise (CW)** pushes refrigerator door shut; **Counter-Clockwise (CCW)** retracts arm to home position so users can open the door freely. |
| **Limit Switch** | Mechanical Roller Lever Microswitch (`NO`/`NC`) | Digital Input (`1 kΩ` Ext. Pulldown + Hardware ISR) | **`IO35`** (Input-only `IN4`) | • `COM` = Breadboard **`3.3V` Rail**<br>• `NO` = **`IO35`** + **`1 kΩ` resistor to `GND` Rail** (`RISING` edge trigger, active `HIGH`) | Hardware fail-safe home stop: triggers an `IRAM_ATTR` ISR when the motorized arm is fully retracted. |
| **Close-Range IR Sensor** | **TCRT5000** Digital IR Obstacle Sensor | Digital Input | **`IO34`** (Input-only `IN3`) | • `VCC` = Breadboard **`3.3V` Rail**<br>• `GND` = Breadboard **`GND` Rail**<br>• `DO` = **`IO34`** | Detects when the refrigerator door has completely closed (`SUCCESS` state), immediately stopping forward motion and starting arm retraction. |
| **Onboard Peripherals** | • **16×8 LED Matrix (`HT16K33`)**<br>• **Temp Sensor (`LM73MK-1`)**<br>• **Buttons (`S1`, `S2`)**<br>• **Buzzer** | • `I2C0` (`IO21`/`IO22`): `HT16K33` (`0x70`)<br>• `I2C1` (`IO4`/`IO5`): `LM73` (`0x4D`)<br>• Digital GPIO | • `S1` = **`IO16`**<br>• `S2` = **`IO14`**<br>• Buzzer = **`IO13`**<br>• Status LEDs: `BT` (`IO17`), `WIFI` (`IO2`), `NTP` (`IO15`), `IOT` (`IO12`) | `3.3V` Onboard Logic | `S1` (`IO16`) acts as a manual hardware emergency abort ISR; `S2` (`IO14`) acts as a manual debug door-close trigger ISR (enforcing all timeouts and current stops); 16×8 LED Matrix (`0x70`) displays live current (`mA`) while the motor is running; buzzer (`IO13`) sounds an audible warning prior to and during door movement. |

### C. Detailed Connection & Wiring Reference

#### 1. Power Supply & Regulation Rails
* **12V DC Wall Power Input:**
  * `12V (+)` → LM2596 Buck Converter **`IN+`** **AND** INA219 **`VIN+`** *(22 AWG wire)*
  * `GND (-)` → LM2596 Buck Converter **`IN-`** *(Common Ground star point, 22 AWG wire)*
* **5V Regulated Microcontroller Power:**
  * LM2596 **`OUT+`** (tuned to `5.0V`) → Micro-USB cable **Red wire (`+5V`)** → KidBright32 Micro-USB port
  * LM2596 **`OUT-`** → Micro-USB cable **Black wire (`GND`)** → KidBright32 Micro-USB port & Breadboard **`GND` Rail**

#### 2. Motor Driver & Actuator (TB6612FNG + JGY-370 Motor)
* **High-Power Drive (`12V`):**
  * `VM` → INA219 **`VIN-`** *(Current-monitored 12V rail, 22 AWG wire)*
  * `PGND` → Breadboard **`GND` Rail** *(22 AWG wire)*
  * `AO1` → JGY-370 Motor tab 1 *(22 AWG wire)*
  * `AO2` → JGY-370 Motor tab 2 *(22 AWG wire)*
* **Logic & Control Signals (`3.3V`):**
  * `VCC` → Breadboard **`3.3V` Rail**
  * `GND` → Breadboard **`GND` Rail**
  * `STBY` → Breadboard **`3.3V` Rail** *(Pulled permanently `HIGH` to enable driver)*
  * `PWMA` → KidBright **`IO23`** *(Vertical 8-pin header pin 7)*
  * `AIN1` → KidBright **`IO19`** *(Vertical 8-pin header pin 6)*
  * `AIN2` → KidBright **`IO18`** *(Vertical 8-pin header pin 5)*
* **Rotational Direction & Actuation Semantics:**
  * **Clockwise (CW):** Drives mechanical arm forward to perform the **door closing action**.
  * **Counter-Clockwise (CCW):** Drives mechanical arm backward to perform the **retraction action** (returns to Home Limit Switch).
  * **Active Short-Brake:** Motor leads tied across H-bridge to quickly arrest mechanical inertia upon contact, stall, or abort.

#### 3. Current Sensing (INA219 Breakout)
* **Power Shunt (In-line with Motor `12V`):**
  * `VIN+` → 12V Wall Adapter `(+)`
  * `VIN-` → TB6612FNG `VM`
* **Logic & I2C Interface:**
  * `VCC` → Breadboard **`3.3V` Rail**
  * `GND` → Breadboard **`GND` Rail**
  * **Option A (Via white JST-PH KB Chain Cable — `I2C1`):**
    * `SDA` → KidBright JST pin 2 (**`IO4` / `SDA1`**)
    * `SCL` → KidBright JST pin 3 (**`IO5` / `SCL1`**)
  * **Option B (Via center Vertical Header Strip — `I2C0`):**
    * `SDA` → KidBright Vertical pin 4 (**`IO21` / `SDA0`**)
    * `SCL` → KidBright Vertical pin 3 (**`IO22` / `SCL0`**)

#### 4. Door Sensors & Limit Switches
* **TCRT5000 IR Sensor (Door Closed Detect):**
  * `VCC` → Breadboard **`3.3V` Rail**
  * `GND` → Breadboard **`GND` Rail**
  * `DO` (Digital Out) → KidBright **`IO34`** *(Input-only `IN3`)*
* **Roller Limit Switch (Arm Retracted / Home Stop):**
  * `COM` (Common) → Breadboard **`3.3V` Rail**
  * `NO` (Normally Open) → KidBright **`IO35`** *(Input-only `IN4`, active-HIGH)*
  * **External Pull-Down:** **`1 kΩ` resistor** from **`IO35`** to **Breadboard `GND` Rail** *(required since ESP32 `IO34`/`IO35` have no internal pull-up/pull-down)*

#### 5. KidBright32 V1.3 Pin Allocation Quick Reference

| KidBright Physical Pin | GPIO Number | Function / Connected Peripheral |
|---|---|---|
| **Vertical Header Pin 2** | `3V3` | Supplies `3.3V` to Breadboard **`3.3V` Rail** |
| **Vertical Header Pin 3** | `IO22` (`SCL0`) | INA219 `SCL` *(Option B — shared with `HT16K33`)* |
| **Vertical Header Pin 4** | `IO21` (`SDA0`) | INA219 `SDA` *(Option B — shared with `HT16K33`)* |
| **Vertical Header Pin 5** | `IO18` | TB6612FNG `AIN2` (Motor Direction 2) |
| **Vertical Header Pin 6** | `IO19` | TB6612FNG `AIN1` (Motor Direction 1) |
| **Vertical Header Pin 7** | `IO23` | TB6612FNG `PWMA` (Motor Speed Control) |
| **Vertical Header Pin 8** | `GND` | Logic Ground to Breadboard **`GND` Rail** |
| **Input Header (`IN3`)** | `IO34` | TCRT5000 IR Sensor `DO` (Door Closed Detect, Input-only) |
| **Input Header (`IN4`)** | `IO35` | Roller Limit Switch Signal (Home Position Detect, Active HIGH, Input-only) |
| **JST KB Chain Pin 2** | `IO4` (`SDA1`) | INA219 `SDA` *(Option A — shared with `LM73MK-1`)* |
| **JST KB Chain Pin 3** | `IO5` (`SCL1`) | INA219 `SCL` *(Option A — shared with `LM73MK-1`)* |

#### 6. Common Ground (Star Ground) Checklist
Verify continuity (`0 Ω`) between:
* 12V Wall Adapter `(-)` / Buck `IN-`
* Buck Converter `OUT-`
* KidBright Micro-USB Ground & Board `GND`
* TB6612FNG `GND` and `PGND`
* INA219 `GND`
* TCRT5000 `GND`

```text
+-----------------------------------+
| 12V Mains Adapter & Power Rails   |
|                                   |
|   12V DC Input (+)                |
|     |                             |
|     +--> [LM2596 Buck] --(5V Micro-USB)----------+
|     |                                            |
|     v (VIN+)                                     |
|  +------------------------------+                |
|  | INA219 Current Shunt (0x40)  |                |
|  +------------------------------+                |
|     | (VIN- 12V Rail)                            |
|     v (VM)                                       |
|  +------------------------------+                |
|  | TB6612FNG Motor Driver       |                |
|  | - VCC, STBY: 3V3 Rail        |                |
|  | - GND, PGND: Common GND Rail |                |
|  | - AO1 / AO2: Motor Outputs   |                |
|  +------------------------------+                |
|         ^          |                             |
+---------|----------|-----------------------------|-------+
          |          |                             |
          |          +--> [JGY-370 Worm Gear Motor]|
          |               (12V DC, 18 RPM)         |
          |                                        v
+---------|------------------------------------------------+
|         |     KidBright32 V1.3 — Node 'D' (ESP32)        |
|         |                                                |
|         +--[PWMA: IO23, AIN1: IO19, AIN2: IO18]          |
|         <--[I2C: IO4/IO5 (I2C1) or IO21/IO22 (I2C0)]     |
|         <--[IO34: IN3]--(TCRT5000 IR Closed)              |
|         <--[IO35: IN4]--(Limit Switch Home ISR)           |
+----------------------------------------------------------+
```

---

## 2. Software & Firmware Stack Architecture

| Layer | Specific Technology / Library | Details & Role |
|---|---|---|
| **Language** | **C++ (`C++17` / `gnu++17`)** | Compiled via `xtensa-esp32-elf-g++` toolchain with strict type safety. |
| **Build System** | **PlatformIO (`pio`)** | Configured in [`platformio.ini`](platformio.ini) (`platform = espressif32`, `board = esp32dev`, `framework = arduino`). |
| **RTOS Multitasking** | **FreeRTOS (ESP-IDF)** | Implements 3 prioritized tasks (`vCurrentMonitorTask` at priority 4 on Core 1 for stall safety, `vMotorControlTask` at priority 3 on Core 1 for actuator state machine, `vMqttCommTask` at priority 2 on Core 0 for TLS network I/O). Inter-task communication uses `xIncomingMsgQueue` (commands), `xOutgoingMsgQueue` (events), direct task notifications (`xTaskNotify`), and a `portMUX_TYPE` hardware spinlock protecting `g_doorStatus` (E1). |
| **Interrupt-Driven I/O** | **ESP32 Hardware GPIO ISRs (`IRAM_ATTR`)** | Attaches hardware interrupts on Limit Switch (`IO35` `RISING`), Emergency Abort Button (`S1` / `IO16`), and Manual Debug Close Button (`S2` / `IO14`) using `xTaskNotifyFromISR()` and `portYIELD_FROM_ISR()` for microsecond motor reaction without polling loops (E2). |
| **Motor Control Driver** | **ESP32 `LEDC` Hardware PWM + TB6612FNG State Machine** | Drives `PWMA` (`IO23`), `AIN1` (`IO19`), and `AIN2` (`IO18`) across states (`HOMING_ON_BOOT`, `IDLE`, `CLOSING`, `RETRACTING`, `FAULT`) with hard 30-second motion timeouts. Motor start timestamp `motion_start_ms` is recorded in shared status to coordinate the 150 ms startup inrush blanking window. |
| **Current Sensing Driver** | **`Adafruit INA219`** over `I2C1` (`IO4`/`IO5`) or `I2C0` (`IO21`/`IO22`) at `100 kHz` | Continuously reads shunt current (`mA`) at 100 Hz during motion (10 Hz idle). Transient I2C glitches attempt an immediate re-init retry and require 3 consecutive failed reads (`30 ms` moving / `300 ms` idle) before entering `FAULT` (`"INA219_I2C_UNRESPONSIVE"`); while faulted for I2C loss only, `vCurrentMonitorTask` re-probes every `500 ms` (resetting the I2C bus if wedged) and auto-recovers after 3 consecutive valid reads. If current exceeds the calibrated stall limit (`750 mA` in `config.h`; `1200 mA` nominal spec) during `CLOSING`, triggers immediate motor brake and retraction (`OBSTRUCTION_ERROR`). If exceeded during `RETRACTING` or `HOMING_ON_BOOT`, cuts motor power instantly and permanently locks out in `FAULT` (`"RETRACTION_MECHANICAL_JAM"`). |
| **Onboard Display** | **`Adafruit_8x16minimatrix` (`HT16K33` @ `0x70`)** | Renders real-time motor current draw (`mA`) on the KidBright32 16×8 LED dot matrix while the motor is running. |
| **MQTT over TLS Client** | **`WiFiClientSecure`** + **`PubSubClient`** + **`ArduinoJson`** | Connects to local Mosquitto broker on Gateway `'C'` over TLS port `8883`. Validates broker certificate using `MQTT_TLS_CA_CERT` and authenticates via credentials in `secrets.h`. Receives `CLOSE_DOOR` / `ABORT` via `xIncomingMsgQueue`, publishes events via `xOutgoingMsgQueue`, and streams 1 Hz telemetry ([`CBD.md`](../interface/CBD.md), E4, E5). |
