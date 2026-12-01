# Node 'F' — Power Profile & Battery Runtime (`POWER.md`)

> [!IMPORTANT]
> **All phase currents on the 5 V rail were measured with a handheld multimeter on 2026-11-29 (29 consecutive wakes, Pi-top offline, powered via Node `'D'`'s stripped 5 V micro-USB buck converter).** Phase durations (sensor wake and connected BLE session) and the Wemos battery shield's own boost/quiescent current are still modeled estimates; see section 4 for remaining measurements.

* **Related Documents:** [`README.md`](README.md) | [`ARCHITECTURE.md`](ARCHITECTURE.md) | [`GOAL.md`](GOAL.md)

---

## 1. What the firmware does each cycle

| Phase | When | Radio | Notes |
|---|---|---|---|
| Deep sleep | Most of every 5 s | Off | `esp_deep_sleep_start()`, RTC memory kept, timer + S2 (`GPIO 14`) wake |
| Sample wake | Every 5 s | Off | Boot, read SHT31 + SGP40 + LDR (about 0.35 s, including the 170 ms SGP40 heat-up), append to RTC buffer, back to sleep |
| Battery-shield keep-alive | Every 4th wake (20 s) | Off | All 16×8 LED matrix pixels lit at brightness `15/15` for `800 ms`, then HT16K33 returned to standby. Runs after `sensorsRead()` (zero LDR/SGP40 interference) and before BLE (no current-peak overlap); skipped if S1 ran |
| BLE session | Every 6th wake (30 s), every wake while the door is open, on door close, on S2 | On | Advertise up to 5 s, connect, time sync, send; ends as soon as the Gateway disconnects |
| LED matrix readout | Only when S1 is held at wake | Off | Scroll about 4–15 s, then display and oscillator off (resets keep-alive counter) |

### Why the keep-alive pulse is needed (Wemos 18650 Battery Shield V3)

The Wemos 18650 Battery Shield V3 has two output modes:
* **`HOLD` mode:** Engages an always-on dummy load resistor (~62 Ω, ~80 mA continuous on 5 V), which drains an 18650 pack in a few days and is unusable for multi-week operation.
* **`NORMAL` mode:** Cuts 5 V output automatically if load current stays below its internal threshold (~50–80 mA) for ~32 s. Deep sleep (`3.0 mA`) and sample wakes (`46.5 mA`) stay below cutoff, and BLE sessions occur every 30 s with borderline average current (`53.5 mA`, brief 160 mA RF cal peak), causing intermittent shutoffs.

Empirical bench + cold-fridge (4 °C) tuning using `[env:bench_tune]` ([`include/bench_tune.h`](include/bench_tune.h)):
* Brightness `8/15` (measured `95 mA` on the 5 V rail) for `250 ms` every `15 s`: failed (~32 s shutoff after 3 blinks).
* Brightness `8/15` (`95 mA`) for `500 ms`: worked at room temperature (~25 °C), but shut off overnight at 4 °C inside the fridge (cold MOSFET `R_DS(on)` drop raises the shield's effective current threshold and shifts its internal RC debounce window).
* **Brightness `15/15` (measured `224.33 ± 0.52 mA` on 5 V) for `800 ms` every `20 s` (4 wakes):** clears a ~50–80 mA IP5306 threshold by ~3×–4× and stayed alive reliably inside the 4 °C fridge. Adopted in [`include/config.h`](include/config.h) (`KEEPALIVE_INTERVAL_WAKES = 4`, `KEEPALIVE_BRIGHTNESS = 15`, `KEEPALIVE_PULSE_MS = 800`).

---

## 2. Measured Current Statistics (2026-11-29, 5 V Rail)

* **Setup:** 29 consecutive wake cycles (~2.4 min) captured on a handheld multimeter (~2–3 Hz sampling) inline on the **5 V rail** via Node `'D'`'s stripped micro-USB buck converter (KidBright32 + SHT31 + SGP40 + onboard LDR; Wemos battery shield not inline; Pi-top Gateway offline; zero firmware reboots).
* **Standard deviation convention:** Sample standard deviation `s` (denominator `n − 1`).

| Phase / State | `n` | Min (mA) | Max (mA) | Mean (mA) | Std Dev `s` (mA) | Median (mA) | Notes |
|---|---:|---:|---:|---:|---:|---:|---|
| **Deep Sleep** | 30 | `3.0` | `3.0` | `3.00` | `0.00` | `3.0` | Rock-solid 5 V floor (board USB bridge + regulator + LEDs, ~200× above the 15 µA ESP32-only `interface/FUC.md` target) |
| **Sensor Read (Normal)** | 16 | `42.0` | `48.0` | `46.50` | `2.42` | `48.0` | Mode is `48 mA`; `42–43 mA` dips reflect 2–3 Hz meter sampling jitter |
| **Sensor Read (+5 LED lead-ins)** | 21 | `42.0` | `48.0` | `46.81` | `2.18` | `48.0` | Includes the `47–48 mA` sensor read immediately before each LED pulse |
| **Elevated Active / BLE (isolated)** | 4 | `51.0` | `55.0` | `53.25` | `1.71` | `53.5` | `+6.8 mA` bump over normal sensor read; brief ~160 mA RF cal spike smoothed by meter |
| **Elevated Active / BLE (all)** | 6 | `51.0` | `55.0` | `53.50` | `1.52` | `53.5` | Includes W15 tail (`53 mA`) and W18 lead-in (`55 mA`) |
| **LED Matrix Keep-Alive (clean)** | 6 | `224.0` | `225.0` | `224.33` | `0.52` | `224.0` | Brightness `15/15`, `800 ms` every 20 s; ~3×–4× above shield cutoff |
| **LED Matrix Keep-Alive (+W15 ramp)** | 7 | `173.0` | `225.0` | `217.00` | `19.41` | `224.0` | W15 (`173 mA`) was a meter transition sample during ramp/overlap, not a true current drop |
| **Lingering Low-Active (W5, W15, W24)** | 4 | `7.0` | `22.0` | `13.75` | `6.18` | `13.0` | Extended `10–20 mA` periods during 5 s BLE advertising timeouts while Pi-top was offline; followed by 100 ms clamped sleep (`include/tasks.h`) into the next wake |

* **Firmware verification of offline BLE behavior:** On `SEND_NO_CONNECTION`, `BLE_ADVERTISING_TIMEOUT_MS` caps each attempt at `5.0 s` (`include/config.h`) and `retry_holdoff` holds off for a full `6` wakes (`30 s`, `include/node_state.h`), preventing an unreachable Gateway from keeping the radio active every 5 s while the door is closed.

---

## 3. Energy Budget & Projected 18650 Runtime

Inputs (using clean 2026-11-29 measured means on the 5 V rail):

| Quantity | Value | Source |
|---|---|---|
| Sleep current (5 V rail) | `3.00 mA` (`s = 0.00`) | **Measured**, 2026-11-29 |
| Sample wake: current / duration | `46.50 mA` (`s = 2.42`) / `0.35 s` | Current **measured**; duration assumed (to be measured) |
| Keep-alive pulse: current / duration / cadence | `224.33 mA` (`s = 0.52`) / `0.80 s` / every `20 s` (4 wakes) | Current **measured**; duration fixed in firmware (`KEEPALIVE_PULSE_MS = 800`) |
| BLE session: current / duration / cadence | `53.50 mA` (`s = 1.52`, brief 160 mA RF cal peak) / `1.5 s` online (`5.0 s` offline) / every `30 s` (6 wakes) | Current **measured**; connected duration assumed |
| 3.7 V → 5 V boost scaling | `5.0 / (3.7 × 0.85) = 1.59×` | Estimated (~85% boost efficiency); shield standby/LED quiescent (~3 mA est.) added separately |
| Battery capacity | `2 × 18650` parallel = `7000 mAh` (`5600 mAh` @ 80% usable); or `1 × 18650` = `3500 mAh` (`2800 mAh` usable) | Cell label; DW01A cutoff reduces usable capacity |

### 60 s Closed-Door Block (`LCM(20 s, 30 s)` = 12 sample wakes + 3 keep-alive pulses + 2 BLE sessions)

Normal operation (Gateway `'C'` online, `1.5 s` BLE):

```text
sample wakes     : 12 × 0.35 s ×  46.50 mA =  195.3 mA·s (18.7%)
keep-alive pulses:  3 × 0.80 s × 224.33 mA =  538.4 mA·s (51.5%)
BLE sessions     :  2 × 1.50 s ×  53.50 mA =  160.5 mA·s (15.4%)
sleep            : 50.40 s     ×   3.00 mA =  151.2 mA·s (14.5%)
total (5 V rail) : 1045.4 mA·s per 60 s    =   17.42 mA average
```

Worst-case closed-door (Gateway `'C'` offline, `5.0 s` BLE timeout):

```text
sample wakes     : 12 × 0.35 s ×  46.50 mA =  195.3 mA·s (14.0%)
keep-alive pulses:  3 × 0.80 s × 224.33 mA =  538.4 mA·s (38.5%)
BLE timeouts     :  2 × 5.00 s ×  53.50 mA =  535.0 mA·s (38.2%)
sleep            : 43.40 s     ×   3.00 mA =  130.2 mA·s ( 9.3%)
total (5 V rail) : 1398.9 mA·s per 60 s    =   23.32 mA average
```

### Projected Runtime Summary (3.7 V Cell Side)

| Scenario | 5 V Rail Avg | 3.7 V Cell Avg (`×1.59`, node only) | 3.7 V Cell Avg (`+3 mA` shield Q est.) | `2 × 18650` (`5600 mAh` usable) | `1 × 18650` (`2800 mAh` usable) |
|---|---:|---:|---:|---:|---:|
| **Closed door, Gateway online (`1.5 s` BLE)** | `17.42 mA` | `27.70 mA` | `~30.7 mA` | **`~7.6–8.4 days`** | **`~3.8–4.2 days`** |
| **Closed door, Gateway offline (`5.0 s` BLE)** | `23.32 mA` | `37.07 mA` | `~40.1 mA` | **`~5.8–6.3 days`** | **`~2.9–3.1 days`** |
| **Door open, Gateway online** | `30.05 mA` | `47.78 mA` | `~50.8 mA` | `~4.6–4.9 days` | `~2.3–2.4 days` |
| **Door open, Gateway offline** | `58.22 mA` | `92.57 mA` | `~95.6 mA` | `~2.4–2.5 days` | `~1.2–1.3 days` |

* **Door open 10 min/day (Gateway online)** adds only `(30.05 − 17.42) × 10/1440 = 0.09 mA` on 5 V, leaving runtime essentially unchanged (`~7.6–8.4 days` on `2 × 18650`).
* **Trade-off note:** The `224.33 mA` keep-alive pulse accounts for 51.5% of the closed-door 5 V budget, intentionally prioritizing 4 °C cold-fridge reliability over maximum runtime (and still ~3×–4× lower battery drain than Wemos `HOLD` mode's ~80 mA continuous dummy load). Do not reduce `KEEPALIVE_BRIGHTNESS` / `KEEPALIVE_PULSE_MS` without re-validating cold inside the 4 °C fridge on the actual Wemos shield.

---

## 4. Measurement Procedure & Verification Log (Rubric E3)

1. Measure inline on the 5 V supply (for board-only draw) and inline with the 3.7 V 18650 cell (to capture true boost efficiency and Wemos shield quiescent draw directly).
2. **Sleep current:** Remove USB serial cable and read steady current between 5 s wakes.
3. **Sample wake, keep-alive, and BLE durations:** Capture `[TIMING]` serial timestamps (`WAKE`, `SENSORS_DONE`, `KEEPALIVE_DONE`, `BLE_DONE`, `SLEEP_ENTER`) with the Gateway connected to replace the assumed `0.35 s` and `1.5 s` durations.
4. **SGP40 heater check:** Confirm deep-sleep floor remains `3.0 mA` (no milliamp-level SGP40 heater draw during sleep) and VOC readings remain valid.
5. **Cold-battery runtime check:** Verify multi-day runtime inside the 4 °C fridge compartment and record actual discharge duration below.

| Measurement | Value | Date / setup |
|---|---|---|
| Deep sleep current (5 V rail) | `3.00 ± 0.00 mA` (`min 3.0, max 3.0, n = 30`) | 2026-11-29, handheld multimeter on 5 V buck rail |
| Sample wake current (5 V rail) / duration | `46.50 ± 2.42 mA` (`min 42.0, max 48.0, n = 16`) / _TBD_ (`0.35 s` assumed) | 2026-11-29, handheld multimeter on 5 V buck rail |
| Keep-alive pulse (15/15, 800 ms, 20 s) | `224.33 ± 0.52 mA` (`min 224.0, max 225.0, n = 6`) / `800 ms` | 2026-11-29, handheld multimeter on 5 V buck rail; cold-fridge verified |
| BLE active current (5 V rail) / duration | `53.50 ± 1.52 mA` (`min 51.0, max 55.0, n = 6`; earlier 160 mA peak) / _TBD_ (`1.5 s` online assumed) | 2026-11-29, Pi-top offline (5.0 s timeout) |
| Wemos shield 3.7 V quiescent & boost efficiency | _TBD_ (`~3 mA` Q, `85%` eff. assumed) | Measure inline with 18650 cell |
| Closed-door average current (Gateway online) | `17.42 mA` (5 V rail) → `27.70 mA` (`~30.7 mA` w/ shield Q) at 3.7 V | Computed, section 3 |
| Projected runtime (`2 × 18650` / `1 × 18650`) | `~7.6–8.4 days` / `~3.8–4.2 days` (Gateway online, closed door) | Computed, section 3 |
