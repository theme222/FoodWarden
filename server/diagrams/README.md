# FoodWarden diagram guide (26 code-level & quantitative diagrams)

These 26 diagrams describe the complete implemented FoodWarden architecture on `main` across all four subsystems (`fridge/`, `camera/`, `door/`, and `server/`), external AI/messaging services (`Gemini 3.5 Flash Lite` and `LINE Messaging API`), and verified hardware benchmarks in [latency_results/](../../latency_results/README.md). Start with [fridge.svg](fridge.svg) for slide overviews or [system-detailed.svg](system-detailed.svg) for full system documentation, then drill into wire layouts, FreeRTOS tasks, state machines, Python class modules, D1 ER schemas, API maps, and quantitative metric charts.

## Coverage and implementation status

All four subsystems are implemented on `main`:

- **Cloud Backend & Web UI (`server/`):** [Hono Worker](../workers/index.ts), [FridgeRoom Durable Object](../workers/durable-objects/fridge-room.ts), [D1 migrations 0001-0011](../migrations/), and [React + Tailwind v4 + Base UI app](../src/main.tsx).
- **Gateway (`camera/`):** [Node `'C'` entrypoint](../../camera/src/foodwarden_camera/main.py) on Pi-top [4] running YOLO26n, Bleak BLE central, Mosquitto MQTTS broker, PyQt6 5-inch LCD UI, and SQLite store-and-forward queue.
- **Fridge Sensor (`fridge/`):** [Node `'F'` firmware](../../fridge/src/main.cpp) on KidBright32 sampling SHT31, SGP40, and LDR over FreeRTOS deep-sleep cycles with AES-128-GCM BLE GATT telemetry.
- **Door Closer (`door/`):** [Node `'D'` firmware](../../door/src/main.cpp) on KidBright32 running 3 FreeRTOS tasks with INA219 stall cutoff, TCRT5000 IR detection, limit switch ISR, and MQTTS fail-safes.

## Complete 26-Diagram Index

### A. System Architecture, Physical Connections & Failure Recovery

| Diagram                                                                     | Type              | Scope                                                                                       | Primary code / spec sources                                                                                                                                       |
| --------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [System overview](fridge.svg) / [source](fridge.mmd)                        | `flowchart`       | Compact 7-node high-level topology (`F0`, `C0`, `D0`, `S`, Web UI, `G`, `L`)                | [SUMMARY.md](../../SUMMARY.md)                                                                                                                                    |
| [System detail](system-detailed.svg) / [source](system-detailed.mmd)        | `flowchart`       | End-to-end subsystem boundaries, buses, FreeRTOS, queues, DO, D1/R2 & Cron                  | [SUMMARY.md](../../SUMMARY.md), [Worker](../workers/index.ts), [App](../src/app/App.tsx)                                                                          |
| [Physical network](network.svg) / [source](network.mmd)                     | `sequenceDiagram` | BLE GATT (`FFF0`), local MQTTS (`8883`), offline store-and-forward & 60 s heartbeat         | [FUC](../../interface/FUC.md), [CBD](../../interface/CBD.md), [CBS](../../interface/CBS.md)                                                                       |
| [Failure & recovery](failure-recovery.svg) / [source](failure-recovery.mmd) | `flowchart`       | Internet outage, Wi-Fi drop, BLE retry holdoff, I2C sentinel/recovery & Pi-top power caveat | [Door Arch](../../door/ARCHITECTURE.md), [Fridge Arch](../../fridge/ARCHITECTURE.md), [OfflineQueue](../../camera/src/foodwarden_camera/storage/offline_queue.py) |

### B. Hardware Block Diagrams (M1 & M2 Evidence)

| Diagram                                                                   | Type        | Scope                                                                                                                     | Primary hardware docs                                                              |
| ------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [Fridge sensor hardware](fridge-sensor.svg) / [source](fridge-sensor.mmd) | `flowchart` | `2x18650` + Wemos V3 (`DW01A`), KidBright32, SHT31 (`0x44`), SGP40 (`0x59`), LDR (`GPIO 36`), HT16K33 (`0x70`), `S1`/`S2` | [Fridge Arch](../../fridge/ARCHITECTURE.md), [Fridge Power](../../fridge/POWER.md) |
| [Gateway hardware](gateway.svg) / [source](gateway.mmd)                   | `flowchart` | Pi-top [4] (RPi 4), Logitech C270 (`M1`), SEN0018 PIR (`GPIO 22`, `M1`), 5" HDMI LCD & `Up/Down/O/X`                      | [Camera Arch](../../camera/ARCHITECTURE.md)                                        |
| [Door hardware](door-closer.svg) / [source](door-closer.mmd)              | `flowchart` | `12 V`/`5 V` rails, INA219 (`0x40`), TB6612FNG (`IO23/19/18`), JGY-370 (`M2`), TCRT5000 (`IO34`), Limit ISR (`IO35`)      | [Door Arch](../../door/ARCHITECTURE.md)                                            |

### C. Code-Level Embedded Firmware, Wire Packet & Gateway Modules (E1-E5)

| Diagram                                                                           | Type              | Scope                                                                                                                 | Primary source files                                                                                                                  |
| --------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| [RTOS & ISR tasks](rtos-tasks.svg) / [source](rtos-tasks.mmd)                     | `flowchart`       | Exact FreeRTOS tasks, priorities, core pinning, queues, event groups, spinlocks & `IRAM_ATTR` ISRs (`E1`, `E2`)       | [Door main](../../door/src/main.cpp), [Door RTOS](../../door/include/rtos_state.h), [Fridge tasks](../../fridge/include/tasks.h)      |
| [FUC packet wire layout](fuc-packet-layout.svg) / [source](fuc-packet-layout.mmd) | `packet-beta`     | Exact byte/bit wire layout of BLE GATT `0000FFF1` (`15B` AAD + AES-128-GCM ciphertext + `16B` Tag)                    | [FUC](../../interface/FUC.md), [Fridge crypto](../../fridge/include/crypto.h)                                                         |
| [Fridge sleep FSM](fridge-sleep-fsm.svg) / [source](fridge-sleep-fsm.mmd)         | `stateDiagram-v2` | Deep sleep (`3.00 mA`), sensor wake (`340.1 ms`), keep-alive pulse (`800 ms`/`20 s`) & BLE GATT (`E3`)                | [Fridge tasks](../../fridge/include/tasks.h), [NodeState](../../fridge/include/node_state.h)                                          |
| [Sensor telemetry](sensor-telemetry.svg) / [source](sensor-telemetry.mmd)         | `sequenceDiagram` | SHT31+SGP40+LDR sampling, `FFF2` RTC sync, AES-128-GCM `FFF1` notify, SQLite queue & D1 rollups                       | [FUC](../../interface/FUC.md), [Telemetry](../workers/lib/telemetry.ts)                                                               |
| [Door firmware FSM](door-fsm.svg) / [source](door-fsm.mmd)                        | `stateDiagram-v2` | Code-level C++ `MotorState` FSM (`HOMING_ON_BOOT`, `PRE_WARN_BEEP`, `CLOSING`, `ABORT_BRAKE`, `FAULT` auto-probe)     | [Door types](../../door/include/types.h), [Door Arch](../../door/ARCHITECTURE.md)                                                     |
| [Door safety overview](door-safety.svg) / [source](door-safety.mmd)               | `flowchart`       | 4 independent fail-safes (`IO35` ISR, INA219 stall, `30 s` timeout, MQTTS/`S1` abort) & offline safety loop           | [CBD](../../interface/CBD.md), [Door Arch](../../door/ARCHITECTURE.md)                                                                |
| [Gateway class modules](gateway-modules.svg) / [source](gateway-modules.mmd)      | `classDiagram`    | Python classes & methods (`GatewayOrchestrator`, `VisionDetector`, `BLEReceiver`, `CloudSyncManager`, `OfflineQueue`) | [Orchestrator](../../camera/src/foodwarden_camera/orchestrator.py), [Detector](../../camera/src/foodwarden_camera/vision/detector.py) |
| [Gateway workflows](gateway-workflows.svg) / [source](gateway-workflows.mmd)      | `sequenceDiagram` | PyQt6 5" LCD one-button Check-In/Out (`O`/`X`) with YOLO26n & separate autonomous MQTTS door loop                     | [Camera Arch](../../camera/ARCHITECTURE.md), [CBD](../../interface/CBD.md), [CBS](../../interface/CBS.md)                             |

### D. Measured Quantitative Benchmarks (Rubric IV)

| Diagram                                                                            | Type           | Scope                                                                                                                           | Benchmark data source                               |
| ---------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| [Measured system latencies](metrics-latency.svg) / [source](metrics-latency.mmd)   | `xychart-beta` | Bar chart comparing `Path 1` (`2143.7 ms`), `Path 2` (`974.3 ms`), `Path 3` (`805.2 ms` / `73.1 ms` RTT) & `Path 4` (`11.4 ms`) | [latency_results/](../../latency_results/README.md) |
| [Node F0 power breakdown](metrics-power-pie.svg) / [source](metrics-power-pie.mmd) | `pie`          | `60 s` 5V energy budget: `51.5%` keep-alive, `18.7%` reads, `15.4%` BLE, `14.4%` sleep (`~7.6-8.4 days` on `2x18650`)           | [Fridge Power](../../fridge/POWER.md)               |
| [BLE Packet Delivery Rate](metrics-pdr.svg) / [source](metrics-pdr.mmd)            | `xychart-beta` | Open-air (`100.00%`, `100/100`) vs sealed closed fridge (`99.77%`, `439/440`), combined `99.81%`                                | [latency_results/](../../latency_results/README.md) |

### E. Cloud Backend, Database Schema, Security, AI & Web UI (`server/`)

| Diagram                                                                    | Type              | Scope                                                                                                                    | Primary implementation files                                                                                                                                                                 |
| -------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Cloud overview](cloud.svg) / [source](cloud.mmd)                          | `flowchart`       | Cloudflare Workers, Better Auth, D1 (`0001-0011`), R2, FridgeRoom DO, Cron, Gemini & LINE                                | [Worker](../workers/index.ts), [wrangler.jsonc](../wrangler.jsonc)                                                                                                                           |
| [Hono API route map](api-routes-map.svg) / [source](api-routes-map.mmd)    | `flowchart`       | All HTTP/WS endpoints across 7 route modules (`auth`, `docs`, `gateway`, `fridges`, `inventory`, `monitoring`, `line`)   | [Routes](../workers/routes/auth.ts), [Gateway](../workers/routes/gateway.ts), [Inventory](../workers/routes/inventory.ts)                                                                    |
| [Data model groups](data-model.svg) / [source](data-model.mmd)             | `flowchart`       | Logical D1 table ownership groups across migrations `0001-0011`                                                          | [Migrations](../migrations/)                                                                                                                                                                 |
| [D1 ER column schema](d1-er-schema.svg) / [source](d1-er-schema.mmd)       | `erDiagram`       | Column-level D1 schema (`PK`/`FK`/`UK`, `deleted_at_s`, `camera_checkin_packs`, `telemetry_rollups`, `audit_log`)        | [0001_init.sql](../migrations/0001_init.sql) - [0011_audit_log.sql](../migrations/0011_audit_log.sql)                                                                                        |
| [Server access & Origin](server-access.svg) / [source](server-access.mmd)  | `flowchart`       | Maintenance gate, Origin CSRF/CSWSH, Bearer SHA-256, Better Auth RBAC, LINE HMAC-SHA256 & `audit_log`                    | [Middleware](../workers/routes/middleware.ts), [Auth](../workers/lib/auth.ts), [Audit](../workers/lib/audit.ts)                                                                              |
| [Inventory & AI flow](inventory-flow.svg) / [source](inventory-flow.mmd)   | `sequenceDiagram` | Draft/commit idempotency, Gemini 3.5 Flash Lite, `1-48` pack disaggregation, FEFO match, soft-delete Restore Undo        | [Inventory routes](../workers/routes/inventory.ts), [Operations](../workers/lib/operations.ts), [AI inventory](../workers/lib/ai-inventory.ts)                                               |
| [LINE pairing & Cron](line-delivery.svg) / [source](line-delivery.mmd)     | `sequenceDiagram` | Personal/family pairing, HMAC-SHA256 webhook, `15-min` sustained alerts, leased outboxes & Cron (`*/5`, `0 23` UTC)      | [LINE routes](../workers/routes/line.ts), [Alert jobs](../workers/lib/alert-jobs.ts), [Telemetry alerts](../workers/lib/telemetry-alerts.ts)                                                 |
| [React dashboard state](dashboard-data.svg) / [source](dashboard-data.mmd) | `flowchart`       | Per-user `SessionCache`, SWR snapshots, `useFridgeRoom` WSS guards, lazy `ChartPlotPanel`, 24h/72h Uptime & Restore Undo | [App](../src/app/App.tsx), [SessionCache](../src/components/session-cache.tsx), [FridgeRoom hook](../src/features/fridges/useFridgeRoom.ts), [Charts](../src/features/monitoring/Charts.tsx) |

## Report Section-by-Section Diagram Guide (`<= 10 pages`)

- **System Design — Overview & Network:** [system-detailed.svg](system-detailed.svg), [network.svg](network.svg) (use [fridge.svg](fridge.svg) for Slides)
- **System Design — Sensor Node (`F0`), Gateway (`C0`) & Door (`D0`):** [fridge-sensor.svg](fridge-sensor.svg), [gateway.svg](gateway.svg), [door-closer.svg](door-closer.svg), [rtos-tasks.svg](rtos-tasks.svg), [fuc-packet-layout.svg](fuc-packet-layout.svg), [door-fsm.svg](door-fsm.svg)
- **System Design — Cloud, AI, Database, Dashboard & Message Format:** [cloud.svg](cloud.svg), [inventory-flow.svg](inventory-flow.svg), [server-access.svg](server-access.svg), [d1-er-schema.svg](d1-er-schema.svg) (or [data-model.svg](data-model.svg)), [dashboard-data.svg](dashboard-data.svg)
- **Test Results & Edge Cases / Failure Modes:** [failure-recovery.svg](failure-recovery.svg), [line-delivery.svg](line-delivery.svg)
- **Performance Metrics (Latency, PDR, Power):** [metrics-latency.svg](metrics-latency.svg), [metrics-pdr.svg](metrics-pdr.svg), [metrics-power-pie.svg](metrics-power-pie.svg), [fridge-sleep-fsm.svg](fridge-sleep-fsm.svg)

## Implementation & Hardware Verification Notes

- **Node `'F'` I2C & Power:** Firmware in [`fridge/include/sensors.h`](../../fridge/include/sensors.h) auto-detects **SHT31 (`0x44`)** and **SGP40 (`0x59`)** on either `I2C1 (GPIO 4/5)` or `I2C0 (GPIO 21/22)`, paired with onboard **LDR (`GPIO 36`)** and `HT16K33 (0x70)`. Battery projection (`~7.6-8.4 days` on `2x18650`, `17.42 mA` avg on 5V) combines measured 5V rail currents (`3.00 mA` sleep, `46.50 mA` read, `224.33 mA` keep-alive) and measured `path5_f_power.csv` wake durations (`20.2%` active / `79.8%` deep sleep) with a ~85% boost efficiency estimate.
- **Node `'D'` Current Threshold:** Nominal `CBD.md` spec uses `1200 mA`; production calibration in `config.h` is `750 mA` (`Path 4` bench reflex timing `11.41 ms` was recorded at `150 mA` with pliers while the 3D arm was reprinting; restore `CURRENT_STALL_LIMIT_MA = 750` for full arm install).
- **Gateway (`C0`) Power-Loss Caveat:** Because Pi-top [4]'s internal battery has degraded, AC loss requires manual Pi-top power-on before `systemd` autostart recovers the PyQt6 UI (reflected honestly in Rubric III Robustness `2/3` and [failure-recovery.svg](failure-recovery.svg)).

## Transparent SVG rendering

[render.ts](render.ts) preserves a transparent canvas. Dark connector lines, arrowheads, and sequence lifelines receive a narrow white outline through an SVG filter so diagrams remain legible on both light and dark slide or document backgrounds. Pele theme variables are resolved to literal SVG values for compatibility across browsers, PDF exporters, Google Docs, Word, and PowerPoint.

Render all 26 diagrams in PowerShell from `server/diagrams/`:

```powershell
Get-ChildItem -Filter *.mmd | Sort-Object Name | ForEach-Object {
    bun run render $_.Name ($_.BaseName + '.svg')
    if ($LASTEXITCODE -ne 0) { throw "Render failed: $($_.Name)" }
}
```
