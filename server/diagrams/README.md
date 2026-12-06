# FoodWarden diagram guide

These diagrams describe the implemented FoodWarden architecture on `main` across all four subsystems (`fridge/`, `camera/`, `door/`, and `server/`) plus external integrations (`Gemini 3.5 Flash Lite` and `LINE Messaging API`). They are split by concern so labels and connector paths stay readable in reports, slides, and docs. Start with [system-detailed.svg](system-detailed.svg), then open the focused diagrams below.

## Coverage and implementation status

All four subsystems are implemented on `main`:

- **Cloud Backend & Web UI (`server/`):** [Hono Worker](../workers/index.ts), [FridgeRoom Durable Object](../workers/durable-objects/fridge-room.ts), [D1 migrations 0001–0011](../migrations/), and [React + Tailwind v4 + Base UI app](../src/main.tsx).
- **Gateway (`camera/`):** [Node `'C'` entrypoint](../../camera/src/foodwarden_camera/main.py) on Pi-top [4] running YOLO26n, Bleak BLE central, Mosquitto MQTTS broker, PyQt6 5-inch LCD UI, and SQLite store-and-forward queue.
- **Fridge Sensor (`fridge/`):** [Node `'F'` firmware](../../fridge/src/main.cpp) on KidBright32 sampling SHT31, SGP40, and LDR over FreeRTOS deep-sleep cycles with AES-128-GCM BLE GATT telemetry.
- **Door Closer (`door/`):** [Node `'D'` firmware](../../door/src/main.cpp) on KidBright32 running 3 FreeRTOS tasks with INA219 stall cutoff, TCRT5000 IR detection, limit switch ISR, and MQTTS fail-safes.

| Diagram                                                                      | Scope                                                                                                                             | Primary implementation / contract sources                                                                                                                                                                                         |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [System detail](system-detailed.svg) / [source](system-detailed.mmd)         | Full end-to-end architecture: all 4 nodes, local safety, D1/R2/DO, React UI, Gemini & LINE                                        | [SUMMARY.md](../../SUMMARY.md), [Worker](../workers/index.ts), [App](../src/app/App.tsx)                                                                                                                                          |
| [System overview](fridge.svg) / [source](fridge.mmd)                         | Compact 7-node high-level system topology                                                                                         | [SUMMARY.md](../../SUMMARY.md)                                                                                                                                                                                                    |
| [Physical network](network.svg) / [source](network.mmd)                      | BLE GATT (`FFF0`), local MQTTS (`8883`), offline store-and-forward, HTTPS sync & 60 s heartbeat                                   | [FUC](../../interface/FUC.md), [CBD](../../interface/CBD.md), [CBS](../../interface/CBS.md)                                                                                                                                       |
| [Cloud overview](cloud.svg) / [source](cloud.mmd)                            | Cloudflare Workers, Better Auth, D1 (`0001–0011`), R2, FridgeRoom DO, Cron, Gemini & LINE                                         | [Worker](../workers/index.ts), [wrangler.jsonc](../wrangler.jsonc)                                                                                                                                                                |
| [Data model](data-model.svg) / [source](data-model.mmd)                      | Logical D1 table groups across migrations `0001–0011` (including packs, rollups, uptime, alert jobs, audit log)                   | [Migrations](../migrations/)                                                                                                                                                                                                      |
| [Server access](server-access.svg) / [source](server-access.mmd)             | Maintenance gate, Origin CSRF/CSWSH checks, Bearer SHA-256, Better Auth RBAC, LINE HMAC-SHA256 & `audit_log`                      | [Middleware](../workers/routes/middleware.ts), [Auth](../workers/lib/auth.ts), [Fridges](../workers/lib/fridges.ts), [Audit](../workers/lib/audit.ts)                                                                             |
| [Dashboard data](dashboard-data.svg) / [source](dashboard-data.mmd)          | Per-user `SessionCache`, SWR snapshots, `useFridgeRoom` WSS guards, lazy `ChartPlotPanel`, 24h/72h Uptime & Restore Undo          | [App](../src/app/App.tsx), [SessionCache](../src/components/session-cache.tsx), [FridgeRoom hook](../src/features/fridges/useFridgeRoom.ts), [Charts](../src/features/monitoring/Charts.tsx)                                      |
| [Inventory flow](inventory-flow.svg) / [source](inventory-flow.mmd)          | Camera check-in/out drafts, Gemini 3.5 Flash Lite, multi-pack (`1–48`), FEFO matching, soft-delete Restore Undo & R2 GC           | [Inventory routes](../workers/routes/inventory.ts), [Operations](../workers/lib/operations.ts), [AI inventory](../workers/lib/ai-inventory.ts)                                                                                    |
| [LINE delivery](line-delivery.svg) / [source](line-delivery.mmd)             | Personal/family pairing, HMAC-SHA256 webhook, 15-min sustained alerts, leased outboxes & Cron (`*/5`, `0 23` UTC)                 | [LINE routes](../workers/routes/line.ts), [Pairing](../workers/lib/line-pairing.ts), [Alert jobs](../workers/lib/alert-jobs.ts), [Family LINE](../workers/lib/line.ts), [Personal LINE](../workers/lib/personal-notifications.ts) |
| [Sensor telemetry](sensor-telemetry.svg) / [source](sensor-telemetry.mmd)    | SHT31 + SGP40 + LDR sampling, `FFF2` RTC sync, AES-128-GCM `FFF1` notify, SQLite queue & cloud rollups                            | [FUC](../../interface/FUC.md), [Fridge Arch](../../fridge/ARCHITECTURE.md), [Telemetry](../workers/lib/telemetry.ts), [Telemetry alerts](../workers/lib/telemetry-alerts.ts)                                                      |
| [Door safety](door-safety.svg) / [source](door-safety.mmd)                   | 4 independent fail-safes: Limit ISR (`IO35`), INA219 cutoff, `30 s` timeout, MQTTS / `S1` abort & offline safety loop             | [CBD](../../interface/CBD.md), [Door Arch](../../door/ARCHITECTURE.md)                                                                                                                                                            |
| [Gateway workflows](gateway-workflows.svg) / [source](gateway-workflows.mmd) | PyQt6 5-inch LCD workflows (`O`/`X`), local YOLO26n crop/person check, PIR wake & separate MQTTS safety loop                      | [Camera Arch](../../camera/ARCHITECTURE.md), [CBD](../../interface/CBD.md), [CBS](../../interface/CBS.md)                                                                                                                         |
| [Gateway hardware](gateway.svg) / [source](gateway.mmd)                      | Pi-top [4], Logitech C270 webcam, SEN0018 PIR (`GPIO 22`), 5-inch HDMI LCD & `Up/Down/O/X` chassis buttons                        | [Camera Arch](../../camera/ARCHITECTURE.md)                                                                                                                                                                                       |
| [Fridge sensor hardware](fridge-sensor.svg) / [source](fridge-sensor.mmd)    | `2x18650` + Wemos V3 (`DW01A`), KidBright32, SHT31 (`0x44`), SGP40 (`0x59`), LDR (`GPIO 36`), HT16K33 (`0x70`) & `S1`/`S2`        | [Fridge Arch](../../fridge/ARCHITECTURE.md), [Fridge Power](../../fridge/POWER.md)                                                                                                                                                |
| [Door hardware](door-closer.svg) / [source](door-closer.mmd)                 | `12 V` / `5 V` rails, INA219 (`0x40`), TB6612FNG (`IO23/19/18`), JGY-370 motor, TCRT5000 (`IO34`), Limit ISR (`IO35`) & `S1`/`S2` | [Door Arch](../../door/ARCHITECTURE.md)                                                                                                                                                                                           |

## Recommended diagrams for Report & Slides

- **System Architecture & Protocols (Overview):** [fridge.svg](fridge.svg) (compact slide visual), [system-detailed.svg](system-detailed.svg) (full report architecture), [network.svg](network.svg) (BLE + MQTTS + HTTPS protocol sequence).
- **Embedded Nodes Hardware & Safety:** [fridge-sensor.svg](fridge-sensor.svg), [gateway.svg](gateway.svg), [door-closer.svg](door-closer.svg), plus [sensor-telemetry.svg](sensor-telemetry.svg) and [door-safety.svg](door-safety.svg) for FreeRTOS / E1–E5 engineering evidence.
- **Cloud Backend, AI & Web Dashboard (Server section):** [cloud.svg](cloud.svg), [inventory-flow.svg](inventory-flow.svg), [server-access.svg](server-access.svg), [data-model.svg](data-model.svg), [line-delivery.svg](line-delivery.svg), and [dashboard-data.svg](dashboard-data.svg).

## Current implementation notes

- **Gateway (`C0`):** Uses **YOLO26n** (`yolo26n.pt`), **PyQt6**, and Raspberry Pi OS **Bookworm (64-bit)** on Pi-top [4], with DFRobot SEN0018 PIR (`GPIO 22`) wake/sleep and SQLite `OfflineQueue`.
- **Fridge Sensor (`F0`):** Uses **Sensirion SHT31** (`I2C1`, `0x44`) for temperature + RH% compensation alongside **SGP40** (`I2C1`, `0x59`) and onboard **LDR** (`GPIO 36`), powered by `2x18650` + Wemos V3 (`DW01A`) with an `800 ms` HT16K33 keep-alive pulse every `20 s`.
- **Door Closer (`D0`):** Enforces a `30 s` hard timeout (`CBD.md`), `IO35` limit switch ISR, `IO16` (`S1`) emergency abort ISR, `IO34` TCRT5000 closed check, and INA219 (`0x40` @ `100 Hz`) stall cutoff (`>= 750 mA` calibrated / `1200 mA` nominal spec).
- **Cloudflare Backend (`S`):** Implements D1 migrations `0001–0011`, sustained `15-minute` anomaly evaluation (`temp > 8 C` or `voc_index >= 250`) via `alert_jobs`, AI quota enforcement (`2000/day` global, `500/day` owner, `40/min` fridge), Origin checks on REST mutations and WebSocket upgrades, and Cron schedules (`*/5 * * * *` and `0 23 * * *` UTC).

## Transparent SVG rendering

[render.ts](render.ts) preserves a transparent canvas. Dark connector lines, arrowheads, and sequence lifelines receive a narrow white outline through an SVG filter so diagrams remain legible on both light and dark slide or document backgrounds. Pele theme variables are resolved to literal SVG values for compatibility across browsers, PDF exporters, Google Docs, Word, and PowerPoint.

Render one diagram from this directory:

```bash
bun run render cloud.mmd cloud.svg
```

Render all diagrams in PowerShell from this directory:

```powershell
Get-ChildItem -Filter *.mmd | ForEach-Object {
    bun run render $_.Name ($_.BaseName + '.svg')
    if ($LASTEXITCODE -ne 0) { throw "Render failed: $($_.Name)" }
}
```

The `.mmd` files are editable diagram sources. Repository Markdown files use relative links and do not embed Mermaid code blocks. Generated `.svg` files are checked in for direct viewing and insertion into reports and slides.
