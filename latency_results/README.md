# FoodWarden Quantitative Latency, Power & PDR Benchmark Results

This directory contains raw trial CSV logs collected on real FoodWarden hardware using [`camera/deploy/measure_latency.py`](../camera/deploy/measure_latency.py) following the [`interface/TIMING.md`](../interface/TIMING.md) instrumentation contract and [`resources/Latency_Testing_Guide.md`](../resources/Latency_Testing_Guide.md).

## Measurement Methodology

* **Single-Clock Cross-Node Timing:** Cross-subsystem paths (`Path 1`, `Path 2`, `Path 3`) correlate `[TIMING]` records using the Pi-top [4] Gateway's single `CLOCK_MONOTONIC` clock (`time.perf_counter_ns() // 1000`), eliminating cross-device RTC clock skew and the `1 s` integer resolution limit of production telemetry timestamps.
* **Microsecond Intra-Node Hardware Timing:** Local microcontroller reflexes (`Path 4` on Node `'D'`) and deep-sleep wake phases (`Path 5` on Node `'F'`) are timed directly on the ESP32 using `esp_timer_get_time()` (`1 µs` resolution, IRAM-safe, unaffected by Unix epoch resyncs).
* **UART Serialization Overhead:** For cross-node paths stamped on UART line arrival at `115200 baud`, raw host timestamps include ~6–15 ms of ESP32 serial TX buffer drain time (see [Anomalies & Engineering Observations](#anomalies--engineering-observations)).

## Dataset Index

| Path | Raw CSV | Scope | Trials / Windows | Key Result (Mean / Median) |
|---|---|---|---:|---|
| **Path 1** | [`path1_f_to_s.csv`](path1_f_to_s.csv) | Node `'F'` → `'C'` (BLE AES-GCM) → `'S'` (HTTPS D1) | `N = 20` | `1886.5 ms` / `1780.2 ms` (`2143.7 ms` incl. sensor read) |
| **Path 2** | [`path2_vision_abort.csv`](path2_vision_abort.csv) | YOLO26n Person → MQTTS `ABORT` → `'D'` Brake | `N = 20` | `974.3 ms` / `949.1 ms` (`57.2 ms` excl. YOLO) |
| **Path 3** | [`path3_door_close.csv`](path3_door_close.csv) | Door-Ajar → MQTTS `CLOSE_DOOR` → `'D'` Motor CW | `N = 20` | `73.1 ms` MQTTS RTT; `805.2 ms` incl. `731.2 ms` beeps |
| **Path 4** | [`path4_door_local.csv`](path4_door_local.csv) | Node `'D'` Local Safety Reflexes (ISRs + INA219) | `N = 10–33` (66 events) | Limit ISR `60.7 µs`; S1 ISR `64.3 µs`; Stall `11.41 ms` |
| **Path 5** | [`path5_f_power.csv`](path5_f_power.csv) | Node `'F'` Deep-Sleep Duty Cycle & Wake Phases (E3) | `N = 30` wakes (5 BLE) | `340.1 ms` sample wake; `20.2%` active / `79.8%` sleep |
| **Path 6A** | [`path6_pdr_open_air.csv`](path6_pdr_open_air.csv) | BLE PDR & RSSI — Open-Air Baseline (~2.0 m) | `5` windows (`100` pkts) | `100.00%` PDR (`100/100`), RSSI `-72.14 dBm` |
| **Path 6B** | [`path6_pdr_closed_fridge.csv`](path6_pdr_closed_fridge.csv) | BLE PDR & RSSI — Sealed Closed Fridge (~1.4 m) | `22` windows (`440` pkts) | `99.77%` PDR (`439/440`), RSSI `-62.64 dBm` |

---

## Detailed Results by Path

### Path 1 — Sensor → Gateway → Cloud (`F → C → S`)

Source: [`path1_f_to_s.csv`](path1_f_to_s.csv) (`N = 20`, counters `15..35` with `samples = 1` per packet, triggered every `5 s` in lit-LDR mode).

| Metric | Unit | N | Mean | SD | Median | Min | Max | P95 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| F Sensor Read (`SHT31` + `SGP40` + `LDR`) | ms | 20 | 257.19 | 0.00 | 257.19 | 257.17 | 257.19 | 257.19 |
| F → C (`BLE GATT` + `AES-128-GCM` decrypt) | ms | 20 | 1524.46 | 335.33 | 1420.72 | 1137.11 | 2350.11 | 2098.40 |
| C → S (`HTTPS POST` + Cloudflare Worker + D1) | ms | 20 | 358.04 | 53.79 | 351.13 | 276.69 | 483.37 | 463.74 |
| End-to-End `SENSORS_DONE → CLOUD_TELEM_DONE` | ms | 20 | 1886.52 | 342.07 | 1780.21 | 1455.74 | 2733.28 | 2467.84 |

* **Note:** `End-to-End` in `path1_f_to_s.csv` measures from `SENSORS_DONE` to Cloudflare D1 commit (`1886.52 ms` mean; ~4 ms Gateway queueing overhead between BLE decrypt and HTTPS transmit). Including the deterministic `257.19 ms` sensor read gives **`2143.71 ms` mean** from wake sensor start to cloud persistence.

---

### Path 2 — Vision Human Detection → Reflexive MQTTS Abort (`C → D`)

Source: [`path2_vision_abort.csv`](path2_vision_abort.csv) (`N = 20`).

| Metric | Unit | N | Mean | SD | Median | Min | Max | P95 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| YOLO26n Person Inference (Pi-top CPU) | ms | 20 | 917.08 | 90.53 | 895.22 | 846.83 | 1277.39 | 965.57 |
| C → D MQTTS Transit (`MQTT_TX_CMD → MQTT_RX`) | ms | 20 | 52.87 | 4.24 | 52.93 | 44.98 | 64.34 | 57.33 |
| D Internal `MQTT_RX → ABORT_BRAKE` | µs | 20 | 10787.95 | 28.31 | 10778.00 | 10773.00 | 10902.00 | 10808.00 |
| C TX → D Motor Short-Brake | ms | 20 | 57.20 | 4.77 | 56.92 | 48.75 | 72.35 | 61.50 |
| End-to-End Vision → Motor Short-Brake | ms | 20 | 974.28 | 93.97 | 949.10 | 901.60 | 1349.74 | 1021.92 |

* **Breakdown:** `94.1%` of total vision-abort latency is on-device YOLO26n CPU inference (`917.1 ms` mean), while MQTTS TLS delivery + ESP32 braking takes only **`57.2 ms` mean (`61.5 ms` P95)**.

---

### Path 3 — Door-Ajar Auto-Close Command → Motor Energized (`C → D`)

Source: [`path3_door_close.csv`](path3_door_close.csv) (`N = 20`).

| Metric | Unit | N | Mean | SD | Median | Min | Max | P95 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| YOLO26n Pre-Close Person Check | ms | 20 | 885.06 | 37.58 | 878.95 | 835.87 | 969.00 | 946.90 |
| C → D MQTTS Transit (via UART `MQTT_RX`) | ms | 20 | 68.32 | 29.98 | 65.20 | 36.23 | 173.63 | 97.59 |
| D Internal `MQTT_RX → CLOSING_START` | µs | 20 | 19967.10 | 6600.00 | 19356.50 | 11566.00 | 30910.00 | 30858.00 |
| C TX → D `CLOSING_START` (via UART) | ms | 20 | 89.03 | 28.47 | 76.70 | 61.07 | 177.41 | 140.27 |
| C → D → C True MQTTS RTT (`CMD → CLOSING` ACK) | ms | 20 | 73.12 | 27.89 | 66.35 | 49.13 | 168.05 | 122.22 |
| Pre-Motion Safety Warning Beeps *(intentional: 6 × 120 ms)* | ms | 20 | 731.22 | 1.58 | 730.94 | 730.16 | 737.88 | 731.21 |
| C TX → Motor CW Energized *(incl. warning beeps)* | ms | 20 | 805.18 | 27.32 | 796.71 | 781.90 | 897.03 | 851.19 |

* **Intentional vs. System Latency:** The `731.2 ms` warning beep sequence (`6 × 120 ms` nominal + `~11 ms` FreeRTOS tick quantization) is an intentional safety delay before energizing the worm-gear motor. Excluding the warning beeps, command delivery + FSM acceptance takes **`73.1 ms` round-trip over MQTTS**.

---

### Path 4 — Node `'D'` Local Hardware Safety Reflexes (ESP32 Only)

Source: [`path4_door_local.csv`](path4_door_local.csv) (`66` total events: `33` Limit Switch ISRs, `11` INA219 Stall Cutoffs, `10` S1 Emergency Abort ISRs, `12` IR Gasket Seal Retractions).

> **Bench Test Conditions:** Because the 3D-printed motorized door arm was being reprinted during this run, `CURRENT_STALL_LIMIT_MA` was temporarily lowered to **`150 mA`** in `door/include/config.h` and physical stall resistance was applied to the motor shaft with pliers (`10–12` manual cycles per trigger type instead of `20`). The measured electronic cutoff latency (`11.41 ms` from first over-current sample to H-bridge short-brake; `224 µs` from 2nd-sample trip to brake) is independent of the mA threshold and arm geometry because it exercises the identical `100 Hz` INA219 sampling task, 2-sample consecutive filter, and `xTaskNotify` braking path.

| Metric | Unit | N | Mean | SD | Median | Min | Max | P95 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Limit Switch ISR → Motor Short-Brake | µs | 33 | 60.70 | 34.57 | 48.00 | 39.00 | 191.00 | 173.00 |
| S1 Emergency Abort ISR → Motor Short-Brake | µs | 10 | 64.30 | 17.34 | 56.00 | 51.00 | 97.00 | 97.00 |
| INA219 Stall Trip (2nd Sample) → Short-Brake | µs | 11 | 224.00 | 52.52 | 207.00 | 199.00 | 381.00 | 381.00 |
| INA219 1st Over-Current Sample → Short-Brake | ms | 11 | 11.41 | 0.62 | 11.22 | 11.16 | 13.27 | 13.27 |
| Measured Current at Stall Cutoff *(threshold = 150 mA)* | mA | 11 | 167.82 | 11.97 | 166.00 | 156.00 | 192.00 | 192.00 |
| Post-IR Gasket Seal Delay *(intentional: 75 ms)* | ms | 12 | 80.32 | 0.46 | 80.03 | 79.67 | 80.99 | 80.99 |

* **Safety Margin:** All hardware ISR cutoffs complete in **`< 200 µs` (`0.2 ms`)**, and INA219 obstruction stall detection + braking completes in **`11.41 ms` mean (`13.27 ms` max)**—nearly **9× faster** than the `≤ 100 ms` safety requirement.
* **Limit Switch Breakdown:** `11 × FOR_OBSTRUCTION`, `11 × FOR_SUCCESS`, `10 × FOR_MANUAL_ABORT`, and `1 × BOOT_HOMING` (row 58, `191 µs`).

---

### Path 5 — Node `'F'` Deep-Sleep Duty Cycle & Active Phase Timing (E3)

Source: [`path5_f_power.csv`](path5_f_power.csv) (`N = 30` consecutive 5 s wakes in dark/batched mode: `25` sample-only wakes + `5` BLE transmit wakes, every 6th wake = 30 s).

| Metric | Unit | N | Mean | SD | Median | Min | Max | P95 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Sensor Read (`SHT31` + `SGP40` + `LDR`) | ms | 30 | 257.19 | 0.00 | 257.19 | 257.17 | 257.19 | 257.19 |
| Sample-Only Awake — Normal *(no keep-alive)* | ms | 21 | 340.06 | 0.00 | 340.06 | 340.05 | 340.06 | 340.06 |
| Sample-Only Awake — Keep-Alive Pulse *(every 4th wake)* | ms | 4 | 1132.57 | 0.00 | 1132.57 | 1132.57 | 1132.57 | 1132.57 |
| Sample-Only Awake — Combined | ms | 25 | 466.86 | 296.53 | 340.06 | 340.05 | 1132.57 | 1132.57 |
| BLE Advertising → Gateway Connect | ms | 5 | 331.95 | 108.27 | 281.46 | 217.70 | 472.07 | 472.07 |
| BLE Connect → AES-GCM TX Complete | ms | 5 | 720.16 | 38.75 | 704.27 | 699.91 | 789.29 | 789.29 |
| BLE Total GATT Session *(incl. clean disconnect)* | ms | 5 | 2836.06 | 88.89 | 2794.81 | 2760.42 | 2956.69 | 2956.69 |
| BLE-Wake Total Awake — Normal *(no keep-alive)* | ms | 2 | 3210.81 | 114.48 | 3210.81 | 3129.86 | 3291.76 | 3291.76 |
| BLE-Wake Total Awake — Keep-Alive Pulse | ms | 3 | 3949.48 | 81.39 | 3904.69 | 3900.32 | 4043.43 | 4043.43 |
| BLE-Wake Total Awake — Combined | ms | 5 | 3654.01 | 412.65 | 3900.32 | 3129.86 | 4043.43 | 4043.43 |

* **Keep-Alive Bimodality Explained:** The `~792.5 ms` step occurring on trials `4, 8, 12, 16, 20, 24, 28` (every exact multiple of 4 wakes = `20 s`) is the intentional `800 ms` Wemos 18650 Battery Shield V3 keep-alive LED pulse (`KEEPALIVE_INTERVAL_WAKES = 4`, `KEEPALIVE_PULSE_MS = 800` in [`fridge/include/config.h`](../fridge/include/config.h)) that prevents the battery shield's auto-shutoff from killing deep sleep.
* **Measured Active Duty Cycle (60 s / 12-wake supercycle):**
  * `8 × 340.06 ms` (normal sample) + `2 × 1132.57 ms` (keep-alive sample) + `1 × 3210.81 ms` (normal BLE) + `1 × 3949.48 ms` (keep-alive BLE) = **`12.15 s` active / `60.0 s` (`20.2%` awake, `79.8%` deep sleep)**.
  * Without the external battery-shield keep-alive pulse, awake time drops to `9.77 s / 60 s` (`16.3%` awake, `83.7%` deep sleep).
  * All `5/5` BLE sessions completed with `ble_outcome = 0` (`SEND_OK`).

---

### Path 6 — Windowed BLE Packet Delivery Rate (PDR) & RSSI Comparison

Sources: [`path6_pdr_open_air.csv`](path6_pdr_open_air.csv) (`5` windows × `20` packets = `100` attempts) and [`path6_pdr_closed_fridge.csv`](path6_pdr_closed_fridge.csv) (`22` windows × `20` packets = `440` attempts).

| Condition | Metric | Unit | Windows (N) | Mean | SD | Median | Min | Max | P95 | Totals |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Open-Air Baseline (~2.0 m)** | Windowed BLE PDR | % | 5 | 100.00 | 0.00 | 100.00 | 100.00 | 100.00 | 100.00 | `100/100` rx, `0` missed, `0` corrupt, `0` replay |
| **Open-Air Baseline (~2.0 m)** | BLE RSSI (Mean/Window) | dBm | 5 | -72.14 | 1.80 | -72.40 | -74.00 | -70.00 | -70.00 | — |
| **Sealed Closed Fridge (~1.4 m)** | Windowed BLE PDR | % | 22 | 99.77 | 1.07 | 100.00 | 95.00 | 100.00 | 100.00 | `439/440` rx, `1` missed, `0` corrupt, `0` replay |
| **Sealed Closed Fridge (~1.4 m)** | BLE RSSI (Mean/Window) | dBm | 22 | -62.64 | 1.27 | -62.35 | -66.30 | -61.00 | -61.40 | — |

---

## Anomalies & Engineering Observations

1. **Path 6 RSSI Difference (`-62.6 dBm` closed fridge at ~1.4 m vs. `-72.1 dBm` open air at ~2.0 m):**
   * The closed-fridge run recorded **~9.5 dB stronger RSSI** than the open-air baseline because the physical separation differed: Node `'F'` was positioned **~1.4 m** from the Pi-top [4] inside the refrigerator vs. **~2.0 m** away during the open-air bench test (plus antenna orientation/multipath differences). Both sit ~20–30 dB above BLE's ~`-90 dBm` sensitivity floor.
   * Reliability is rock-solid across both runs: **`539/540` total packets (`99.81%` overall PDR)** with **zero** AES-128-GCM tag corruptions and **zero** replay drops.
2. **Path 2 & Path 3 UART Serial Buffer Lag vs. True MQTTS Speed:**
   * In **Path 2**, `d_rx_to_brake_us` is consistently `10.78 ms` (`10,773–10,902 µs`), whereas `c_tx_to_brake_ms - c_to_d_mqtt_ms` is only `4.33 ms`. This happens because Node `'D'` logs two debug lines (`[TIMING] ... evt=MQTT_RX` and `[MQTTS <- CMD] ABORT`, ~125 bytes total ≈ `10.8 ms` at `115200 baud`) before calling `xTaskNotify(..., NOTIFY_REMOTE_ABORT)`. Even with debug logging inline, `C TX → D Motor Brake` is `57.2 ms`.
   * In **Path 3**, true over-the-air MQTTS RTT (`c_cmd_to_ack_rtt_ms = 73.12 ms` mean, measured purely on Node `'C'`) is **faster** than UART-stamped one-way `c_tx_to_closing_ms` (`89.03 ms` mean) because `CLOSING_START` waits behind queued serial lines at `115200 baud` while the Wi-Fi/MQTTS ACK does not. Use `c_cmd_to_ack_rtt_ms` (`73.1 ms` mean / `66.4 ms` median) as the clean wireless RTT metric.
   * **Path 3 Trial 9** had a single Wi-Fi contention spike (`173.6 ms` transit / `168.1 ms` RTT) due to Pi-top's shared `phy#0` radio running `wlan0` and `wlan_ap0` on channel 7.
3. **Path 2 Trial 7 YOLO Outlier (`1277.4 ms`):**
   * 19 of 20 YOLO26n person-inference trials fell tightly within `846.8–965.6 ms` (`median = 895.2 ms`); Trial 7 spiked to `1277.4 ms` (typical Raspberry Pi 4 CPU scheduling/thermal jitter), yielding a max end-to-end `Vision → Brake` of `1349.7 ms`.
4. **Path 1 Counter Gap (`19 → 21`):**
   * Counter `20` was missed between Trial 5 and Trial 6 (`10 s` gap instead of `5 s`) during the 20-trial rapid lit-LDR run. All 20 captured trials committed cleanly to Cloudflare D1 (`277–483 ms` HTTPS latency).
5. **Path 4 Row 58 (`BOOT_HOMING`) & Lower Trial Count / Stall Limit:**
   * Row 58 recorded one `LIMIT_ISR_BRAKE` with `reason=BOOT_HOMING` (`191 µs`, right after `IR_RETRACT` on Row 57) from a board reset during bench testing; it is valid ISR data and raises the `LIMIT_ISR_BRAKE` max from `173 µs` to `191 µs` (median stays `48.0 µs`).
   * Remember to restore `CURRENT_STALL_LIMIT_MA` from `150` back to `750` in [`door/include/config.h`](../door/include/config.h) once the reprinted door arm is installed.
