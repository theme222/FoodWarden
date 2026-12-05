# Node 'F' (Fridge Internal Sensor) — Hardware & Software Architecture

This document specifies the hardware pinouts, sensor bus interfaces, power architecture, and firmware stack for **Node `'F'`** (`fridge/`), the battery-powered internal environmental sensor node installed inside the refrigerator compartment.

* **Related Documents:**
  * [`README.md`](README.md) — Setup, build, flash, and test commands
  * [`GOAL.md`](GOAL.md) — Feature and edge-case checklist
  * [`SUMMARY.md`](../SUMMARY.md) — System-wide architecture
  * **Interfaces:** [`FUC.md`](../interface/FUC.md) (BLE GATT Telemetry & Time Sync)

---

## 1. Hardware Architecture & Exact Pin Numbers

### A. Microcontroller & Power
* **Board:** **KidBright32** (powered by **ESP32-WROOM-32**, Dual-Core Xtensa 32-bit LX6 @ 240 MHz, 520 KB SRAM, 4 MB Flash).
* **Enclosure:** Moisture-sealed IP65 plastic enclosure containing **silica gel desiccant packets** mounted inside the fridge near the door gasket.
* **Battery Power:**
  * **18650 Battery Pack with BMS Protection:** Wemos 18650 Battery Shield V3 (with **DW01A** overcharge/over-discharge protection IC) in **Normal mode** supplying `5V` via Micro-USB (kept alive across deep sleep by a periodic LED matrix load pulse — see §5 and [`POWER.md`](POWER.md)), or `3.2V` LiFePO4 pack with 1S BMS connected directly to the `3V3` and `GND` pins.

### B. Sensor & Peripheral Pinout Table

| Component | Part Number / IC | Interface / Bus | KidBright32 / ESP32 Exact Pin(s) | I2C Address / Range | Purpose |
|---|---|---|---|---|---|
| **Light Sensor** | Onboard LDR Phototransistor | Analog ADC (`ADC1_CH0`) | **`GPIO 36`** (`SENSOR_VP` / `SVP`) | 12-bit ADC (`0–4095`). The raw reading rises in the dark, so firmware inverts it and maps it to `0` (dark) – `1000` (bright); see [`include/ldr_scale.h`](include/ldr_scale.h) | Detects internal fridge light to determine whether the fridge door is open or closed. |
| **Temperature & Humidity Sensor** | **Sensirion SHT31** Module (replaces the onboard LM73) | External **KB Chain `I2C1`** (`Wire1`) | • `SDA` = **`GPIO 4`**<br>• `SCL` = **`GPIO 5`**<br>• `VCC` = **`3V3`**<br>• `GND` = **`GND`** | **`0x44`** | Measures internal refrigerator compartment temperature (`centi-degrees C`, transmitted) and relative humidity (used only to compensate the SGP40, not transmitted). |
| **VOC Gas Sensor** | **Sensirion SGP40** Module | External **KB Chain `I2C1`** (`Wire1`) | • `SDA` = **`GPIO 4`**<br>• `SCL` = **`GPIO 5`**<br>• `VCC` = **`3V3`**<br>• `GND` = **`GND`** | **`0x59`** | Measures Volatile Organic Compounds (`VOC Index: 0–500`) emitted by spoiling food. Shares `I2C1` with the SHT31. |
| **LED Dot Matrix** | Onboard **16×8 Red LED Matrix** (`HT16K33` driver) | Onboard **`I2C0`** (`Wire`) | • `SDA` = **`GPIO 21`**<br>• `SCL` = **`GPIO 22`** | **`0x70`** | Displays manual `S1` diagnostic readouts and emits an 800 ms keep-alive load pulse every 20 s (brightness 15/15) so the Wemos V3 battery shield stays awake in Normal mode (disabled during deep sleep). |
| **Button 1 (`S1`)** | Onboard Pushbutton `S1` | Digital Input (Active-LOW, Pull-up) | **`GPIO 16`** (not an RTC GPIO, see §6) | Digital (`LOW` when pressed) | Hardware interrupt (while awake) and once-per-wake poll to display live sensor readings on the LED dot matrix. Cannot wake the chip from deep sleep. |
| **Button 2 (`S2`)** | Onboard Pushbutton `S2` | Digital Input (Active-LOW, Pull-up) | **`GPIO 14`** (`RTC_GPIO16`) | Digital (`LOW` when pressed) | Hardware interrupt / wake trigger to force an immediate BLE GATT connection and RTC time recalibration ([`FUC.md`](../interface/FUC.md)). |
| **Status Indicators** | Onboard LEDs & Buzzer | Digital Output | • Wi-Fi LED = **`GPIO 2`**<br>• IoT LED = **`GPIO 12`**<br>• Buzzer = **`GPIO 13`** | Digital Output | The Wi-Fi LED (`GPIO 2`) is driven to its off level (HIGH, active-LOW LED) on every wake and RTC-held off through deep sleep, since Node F never uses Wi-Fi. The IoT LED and buzzer are not driven. GPIO 12 is a boot strapping pin (flash voltage) and must not be held high during reset. |

```text
+-------------------------------------------------------------------------------+
|                  KidBright32 — Node 'F' (ESP32-WROOM-32)                      |
|                                                                               |
|  +-------------------------------------------------------------------------+  |
|  |                 ESP32 Dual-Core MCU + ULP / RTC Memory                  |  |
|  +-------------------------------------------------------------------------+  |
|         |                     |                     |               |         |
|         v                     v                     v               v         |
|  [Internal I2C0]       [KB Chain I2C1]         [ADC1_CH0]      [GPIO ISRs]    |
|   SDA: GPIO 21          SDA: GPIO 4             GPIO 36         S1: GPIO 16   |
|   SCL: GPIO 22          SCL: GPIO 5                             S2: GPIO 14   |
|         |                     |                     |               |         |
+---------|---------------------|---------------------|---------------|---------+
          |                     |                     |               |
          |                     +--> SHT31 Temp/RH    +--> LDR Light  +--> Buttons
          |                     |    (Addr: 0x44)          Sensor          (S1 / S2)
          |                     +--> SGP40 VOC
          |                          (Addr: 0x59)
          +--> 16x8 LED Matrix
               (HT16K33: 0x70)
```

---

## 2. Software & Firmware Stack Architecture

| Layer | Specific Technology / Library | Details & Role |
|---|---|---|
| **Language** | **C++ (`C++17` / `gnu++17`)** | Compiled via `xtensa-esp32-elf-g++` toolchain with strict struct packing (`__attribute__((packed))`). |
| **Build System** | **PlatformIO (`pio`)** | Configured in [`platformio.ini`](platformio.ini) (`platform = espressif32`, `board = esp32dev`, `framework = arduino`). |
| **RTOS & Power Management** | **FreeRTOS (ESP-IDF)** + **ESP32 Deep Sleep (`esp_sleep.h`)** | Coordinates discrete FreeRTOS tasks (`vSensorTask`, `vBleGattTask`, `vDisplayTask`) via queues/semaphores, and enters cyclic deep sleep (`esp_deep_sleep_start()`) storing state in `RTC_DATA_ATTR` SRAM (E1, E3). |
| **BLE GATT Server** | **ESP32 BLE (`NimBLE-Arduino` / `BLEDevice.h`)** | Hosts GATT Telemetry Service `0000FFF0...`, allowing Gateway `'C'` to write Unix timestamps to Characteristic `0000FFF2...` and read/notify encrypted sensor telemetry on `0000FFF1...` ([`FUC.md`](../interface/FUC.md)). |
| **Application Cryptography** | **mbedTLS (`mbedtls/gcm.h`, `esp_random()`)** | Hardware-accelerated **AES-128-GCM** authenticated encryption using `AES_KEY` from `secrets.h`, generating a unique 12-byte IV and 16-byte authentication tag per packet with AAD header verification (E5). |
| **Sensor Drivers** | • **`Wire` (`TwoWire`)**<br>• **`Sensirion I2C SGP40`** & **`Sensirion Gas Index Algorithm`**<br>• **`Sensirion I2C SHT3x`**<br>• **HT16K33 LED Matrix Driver** | Dual I2C controller configuration (`Wire.begin(21, 22)` for the LED Matrix; `Wire1.begin(4, 5)` for SHT31 + SGP40) with bus timeout protection to prevent I2C lockups if a sensor is unplugged. |

---

## 3. VOC Sampling & Door-Open Masking

Opening the fridge door pushes warm, humid room air over the SGP40, which causes artificial VOC Index spikes. Implemented in [`include/sensors.h`](include/sensors.h) and [`include/door_voc_filter.h`](include/door_voc_filter.h):

* **Uninterrupted polling:** every 5-second cycle the SGP40 raw signal is read and fed to the Gas Index Algorithm (configured with a 5 s sampling interval), regardless of door state, so its baseline never breaks. The SHT31 temperature and humidity are passed to the SGP40 for compensation.
* **Door detection:** LDR reading (`GPIO 36`) above `fridge_config::LDR_DOOR_OPEN_THRESHOLD` (`50` on the `0–1000` light scale, configured in [`include/config.h`](include/config.h) to match Node `'C'`) means the door is open.
* **Masking:** while the door is open the transmitted `voc_index` is `VOC_NULL_SENTINEL` (`0xFFFF`) and a cooldown counter is set to 12. After the door closes the counter decrements once per sample (12 × 5 s = 60 s), still transmitting `0xFFFF`, then the real index resumes.
* **Deep sleep:** the cooldown counter and the complete Gas Index Algorithm state (`GasIndexAlgorithmParams`, about 200 bytes, see [`include/voc_algorithm.h`](include/voc_algorithm.h)) live in `RTC_DATA_ATTR` memory. Each wake is a fresh boot that processes one sample, so restoring only the baseline (`set_states()`, two floats) is not enough: it does not restore the uptime counter, every wake would restart the 45 s initial blackout, and the index would read 0 forever. The host simulation checks that one-sample-per-boot output equals a never-sleeping algorithm exactly.
* **Unit tests:** [`test/test_door_voc_filter`](test/test_door_voc_filter/test_main.cpp) (run on the board with `pio test`).

---

## 4. Source File Map & Runtime Flow

| File | Role | Host-testable |
|---|---|---|
| [`src/main.cpp`](src/main.cpp) | Cold-boot init (session salt), `bleInUse()` hook, starts tasks (or dispatches to `benchTuneRun()` under `[env:bench_tune]`); `NodeState` lives in `RTC_DATA_ATTR` | No |
| [`include/config.h`](include/config.h) | Central `fridge_config` constants: pins, I2C addresses, LDR/VOC thresholds, BLE/FreeRTOS timings, matrix layout, keep-alive, and bench-tune settings | Yes |
| [`include/tasks.h`](include/tasks.h) | `vSensorTask` (prio 3), `vBleGattTask` (prio 4), `vDisplayTask` (prio 2); event group + queue; button ISRs; battery-shield keep-alive pulse; deep-sleep entry | No |
| [`include/sensors.h`](include/sensors.h) | SHT31, SGP40 + Gas Index Algorithm, LDR; failures return sentinels | No |
| [`include/voc_algorithm.h`](include/voc_algorithm.h) | Gas Index Algorithm with its full state kept in RTC memory across deep sleep | Yes (VOC simulation) |
| [`include/door_voc_filter.h`](include/door_voc_filter.h) | Door-open detection and 12-packet VOC cooldown | Yes |
| [`include/ldr_scale.h`](include/ldr_scale.h) | Raw 12-bit LDR inversion and `0–1000` light scaling | Yes |
| [`include/node_state.h`](include/node_state.h) | RTC state, 6-sample buffer, counter, send / retry rules, keep-alive wake counter | Yes |
| [`include/telemetry_types.h`](include/telemetry_types.h) | Local mirror of the `FUC.md` structs, `VocAlgorithmState`, `SensorReading` (sizes `static_assert`ed) | Yes |
| [`include/crypto.h`](include/crypto.h) | Packet building, AES-128-GCM with the 15-byte header as AAD | Yes (with a host AES-GCM stand-in) |
| [`include/ble_gatt.h`](include/ble_gatt.h) | NimBLE GATT server, time sync, notify/read delivery | No |
| [`include/matrix.h`](include/matrix.h), [`include/matrix_text.h`](include/matrix_text.h) | HT16K33 driver (diagnostic scrolling + `matrixPulseLoad()` keep-alive); text/font rendering | Text part: yes |
| [`include/bench_tune.h`](include/bench_tune.h) | Standalone Wemos keep-alive bench tuning mode (`[env:bench_tune]` in `platformio.ini`) | Constants/format: yes |
| [`tools/decrypt_packet.py`](tools/decrypt_packet.py) | Gateway-side decrypt and validation of a captured packet | n/a |
| [`tools/host_test/`](tools/host_test/run_host_tests.sh) | PC test runner: Unity suites, VOC simulation, packet check | n/a |

One wake cycle:

```text
timer / S2 wake -> boot -> vSensorTask: read sensors, feed VOC algorithm, apply door mask,
                   append sample to RTC buffer
                -> keep-alive due? (every 4th wake = 20 s, unless S1 already ran)
                     yes -> vDisplayTask: matrixPulseLoad(15, 800 ms) then HT16K33 off
                -> send? (batch of 6 ready, door open or just closed, or S2 held)
                     yes -> vBleGattTask: advertise <= 5 s, Gateway connects, writes time,
                            node encrypts + notifies/serves packet, Gateway disconnects
                            (node forces it after 1.5 s)
                -> wait for vDisplayTask to be idle (S1 readout finished)
                -> esp_deep_sleep_start() for the rest of the 5 s cycle
```

---

## 5. Design Decisions Not Fixed by `interface/`

These are firmware behaviours the interface documents leave open. They are internal and do not change the wire format.

* **Transport:** the `FUC.md` design (connectable GATT server, batches of 1 to 6 samples) is used. A "22-byte advertisement every 5 seconds" description appeared in a separate issue text and is **not** implemented.
* **Time sync:** when the Gateway writes a new time to `0000FFF2...`, buffered sample timestamps are shifted by the same delta, so samples taken before the first sync end up with correct Unix times. Before any sync, timestamps count from 1970.
* **Counter:** `counter` is consumed only when a connected session builds a packet, starting at 1 for each session salt.
* **No-connection retry:** if the Gateway does not connect within 5 s, the batch is kept and the next attempt waits for a whole new batch of 6 samples (oldest overwritten). A door change or `S2` still sends immediately. If a connection was made but the exchange failed, the batch is discarded.
* **Door-change send (no waiting for the batch):** when the light crosses `LDR_DOOR_OPEN_THRESHOLD` in either direction (closed → open, or open → closed), the current buffer is sent on that same wake instead of waiting for 6 samples. Close is sent too so the Gateway's 60 s door-ajar timer stops as soon as the door shuts. While the door stays open, every wake (5 s) is sent, not just the first one, so the Gateway gets live readings for as long as the light is on.
* **Door-close retry:** if the close send does not reach the Gateway (no connection or a failed exchange), it is retried on each following wake, ignoring the no-connection hold-off, for up to `NODE_DOOR_ALERT_ATTEMPTS` = 3 attempts (≤ 15 s). After that the normal batch schedule takes over, so a Gateway that is down cannot keep the radio busy. Logic in [`include/node_state.h`](include/node_state.h); the serial log shows `door=` and `alert=` (attempts left) every wake.
* **LDR fault:** an invalid LDR reading counts as "door closed" (no new cooldown), so a dead LDR cannot hide VOC forever.
* **`0xFFFF` for VOC** means both "sensor error" and "withheld during door-open/cooldown"; the Gateway cannot tell them apart.
* **BLE device name** is `FoodWarden-Fridge`; the documents only define the service UUID.
* **Delivery:** the packet is notified only if the Gateway subscribed **and** the negotiated MTU fits the whole packet (NimBLE would silently truncate a notification to MTU − 3 bytes); otherwise the Gateway must read `0000FFF1...` (long reads work). A read that happens before the packet is in place does not count as delivery. After delivery the node waits up to 1.5 s for the Gateway to disconnect, so a queued notification is not cut off, then disconnects itself.
* **Battery-shield keep-alive pulse:** Wemos 18650 Battery Shield V3 in Normal mode cuts 5 V after ~32 s of light load, while HOLD mode drains ~80 mA continuously. Every `KEEPALIVE_INTERVAL_WAKES` = 4 wakes (20 s), `vDisplayTask` lights all 16×8 matrix LEDs at brightness `15/15` for `800 ms` (`matrixPulseLoad()`), then powers the HT16K33 off. It runs strictly after `sensorsRead()` (so the onboard LDR `GPIO 36` and SGP40 are unaffected) and finishes before BLE starts (so LED load never stacks onto BLE TX current peaks on a cold battery). If `S1` already ran a diagnostic readout on that wake, the pulse is skipped and the counter resets. Setting `KEEPALIVE_INTERVAL_WAKES` to `0` in [`include/config.h`](include/config.h) disables it.

---

## 6. Known Hardware Notes & Risks

* **Wemos Battery Shield V3 cold-temperature margin:** At room temperature (~25 °C), brightness `8/15` (~95 mA on 5 V) for `500 ms` reset the ~32 s auto-shutoff timer, whereas `250 ms` failed. Inside a 4 °C fridge, brightness `8/15` / `500 ms` shut off overnight (MOSFET `R_DS(on)` drops in the cold, raising the shield's effective current threshold, and internal RC timing drifts). Brightness `15/15` for `800 ms` every `20 s` stayed alive inside the fridge and is used in the main firmware; see [`POWER.md`](POWER.md).

* **S1 (`GPIO 16`) cannot wake the ESP32 from deep sleep.** Only RTC-capable GPIOs can (`0, 2, 4, 12-15, 25-27, 32-39`); `GPIO 16` is not one of them, so the `RTC_GPIO17` label that used to be in the pin table was incorrect. S2 (`GPIO 14`) wakes via `ext0`. S1 is handled by its interrupt while awake and polled once per wake, so a press is seen within one 5-second cycle only if it is still held.
* **LED matrix RAM mapping.** The 16x8 display is two 8x8 modules side by side. With the old mapping (column `x` = RAM byte `x`) the bench board showed the same squashed text on both halves, so the default is now `MATRIX_RAM_LAYOUT = 3` in [`include/config.h`](include/config.h): the left module on even RAM bytes and the right one on odd bytes. If the readout is still wrong, change `MATRIX_RAM_LAYOUT` to `1` or `2` in [`include/config.h`](include/config.h).
* **SGP40 power:** the SGP40 heater is turned off (idle mode, `0x3615`) after every reading, so it does not draw milliamps through deep sleep. Each wake uses Sensirion's low-power sequence: one warm-up measurement (result ignored), 170 ms heat-up, the real measurement, then heater off. The Gas Index Algorithm is configured for a 5 s interval and its full state is restored after each sleep (see §3). VOC accuracy in this mode should still be checked on hardware; see [`POWER.md`](POWER.md).
* **Sensor bus is auto-detected.** On the bench board (2026-11-16) a cold-boot I2C scan found the SHT31 and SGP40 on `GPIO 21/22` (`I2C0`, together with the matrix at `0x70`), not on `GPIO 4/5` (which only showed the onboard LM73 `0x4D` and RTC `0x6F`). `sensorsInit()` now uses whichever bus the sensors answer on, and the matrix driver leaves `I2C0` running when it is shared. Every cold boot prints both scans and `sensors on GPIO...` on the serial log.
* **LDR threshold:** `LDR_DOOR_OPEN_THRESHOLD` defaults to `50` in [`include/config.h`](include/config.h) (matching Node `'C'`); adjust it or `LDR_OPEN_IS_LOW` directly in [`include/config.h`](include/config.h) if needed after checking `light=` in the serial log.
* **AES key:** on a cold boot the node prints a warning if `include/secrets.h` is missing or still holds the example key `00 01 ... 0F`.
* **Not yet verified on hardware:** I2C addresses `0x44` / `0x59`, sensor reads, BLE exchange with Gateway `'C'`, ESP32 clock continuity across deep sleep, and all power numbers.
