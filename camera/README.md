# Node 'C': Camera Logger & Edge Gateway (`camera/`)

**Node `'C'`** is the local edge processor and communication gateway for the **FoodWarden** system. It provides one of the two primary user-facing interfaces in the ecosystem, running a full-screen **PyQt6** application on the fridge-mounted 5-inch LCD (`800×480`) controlled by the 4 physical Pi-top buttons (`Up`, `Down`, `O`, `X`). All on-screen instructions, prompts, and food items are displayed **by default in Thai with an English translation**.

Running on a **Pi-top [4] (Raspberry Pi 4)** in **Python 3.11**, Node `'C'` captures food items via a 720p USB webcam, runs local **YOLO26 Nano (`yolo26n.pt`)** object detection for grocery cropping and real-time human presence detection, receives and decrypts `AES-128-GCM` BLE GATT telemetry from Node `'F'`, hosts the local **Mosquitto MQTT over TLS** broker (`port 8883`), and synchronizes data with the Cloudflare backend (Server `'S'`).

---

## 1. Documentation & File Index

### Local Subproject Files
* **[`ARCHITECTURE.md`](ARCHITECTURE.md):** Hardware components, Pi-top [4] button/display connections, OS environment (Bookworm 64-bit), and Python 3.11 software stack.
* **[`GOAL.md`](GOAL.md):** Incremental checklist of required features, use cases, edge-case handlers, and tests.
* **[`pyproject.toml`](pyproject.toml) & [`.python-version`](.python-version):** `uv` project configuration pinned to Python `3.11`.
* **[`.env.example`](.env.example):** Symlink to the root environment variable template ([`../.env.example`](../.env.example)).
* **[`src/foodwarden_camera/__init__.py`](src/foodwarden_camera/__init__.py):** Application package entrypoint.
* **[`src/foodwarden_camera/ui/i18n.py`](src/foodwarden_camera/ui/i18n.py):** All LCD UI strings in Thai and English. The language is chosen in Settings (default Thai) and saved as `UI_LANGUAGE=th|en` in `.env`.
* **[`src/foodwarden_camera/assets/fonts/`](src/foodwarden_camera/assets/fonts/):** Bundled UI fonts (SIL OFL 1.1): **Lexend** for Latin text and **K2D** for Thai text. They are loaded at start-up by [`ui/fonts.py`](src/foodwarden_camera/ui/fonts.py), so the Pi-top needs no font installation.

### System & Interface References
* **Root Documentation:** [`SUMMARY.md`](../SUMMARY.md) | [`AGENTS.md`](../AGENTS.md) | [`RUBRIC.md`](../RUBRIC.md)
* **Communication Contracts ([`interface/`](../interface/README.md)):**
  * [`FUC.md`](../interface/FUC.md) — Fridge (`'F'`) ↔ Camera (`'C'`) BLE GATT Telemetry & Time Sync (`AES-128-GCM`)
  * [`CBD.md`](../interface/CBD.md) — Camera (`'C'`) ↔ Door (`'D'`) MQTTS Actuation & Safety
  * [`CBS.md`](../interface/CBS.md) — Camera (`'C'`) ↔ Server (`'S'`) HTTPS Cloud Sync

---

## 2. Development & Execution Commands (`uv`)

> [!IMPORTANT]
> Use **Python 3.11** (enforced via `.python-version`) on **Raspberry Pi OS Bookworm (64-bit)** with `uv`. Override `pillow>=10.0.0` in `[tool.uv]` to ensure modern compatibility.

### Setup & Dependencies
```bash
# 1. Copy environment template and populate credentials
cp .env.example .env

# 2. Sync virtual environment and install dependencies (Python 3.11)
uv sync
```

### Run Application
```bash
# Run the main gateway application
uv run foodwarden-camera
```

### Format & Lint (`ruff`)
```bash
# Format code
uv run ruff format .

# Run linter checks
uv run ruff check .
```

### Typecheck (`mypy`)
```bash
# Run strict static type checking
uv run mypy src
```

### Test (`pytest`)
```bash
# Run unit and integration test suite
uv run pytest
```

---

## 3. Pi-top [4] Hardware Deployment (`deploy/`)

* **[`deploy/setup-pitop.sh`](deploy/setup-pitop.sh):** Automated installation script for Raspberry Pi OS Bookworm (64-bit) setting up Mosquitto TLS, system dependencies, Python 3.11 venv, and desktop autostart.
* **[`deploy/check-hardware.py`](deploy/check-hardware.py):** Hardware diagnostics script verifying Logitech C270 webcam, SEN0018 PIR sensor (GPIO 22), Pi-top physical buttons, Mosquitto MQTTS port `8883`, and BLE adapter.
* **[`deploy/generate-certs.sh`](deploy/generate-certs.sh):** Generates local Root CA and Mosquitto server TLS certificates (`ca.crt`, `server.crt`, `server.key`).
* **[`deploy/mosquitto-tls.conf`](deploy/mosquitto-tls.conf):** Mosquitto MQTTS broker configuration on port `8883` with TLS 1.2+ and username/password authentication.
* **[`deploy/foodwarden-camera.desktop`](deploy/foodwarden-camera.desktop):** XDG Desktop Autostart entry launching the full-screen UI on boot.
* **[`deploy/foodwarden-camera.service`](deploy/foodwarden-camera.service):** `systemd` service unit for unattended auto-boot and crash recovery into the full-screen PyQt6 UI on Display `:0`.
