"""Application configuration for FoodWarden Node 'C' (Camera & Edge Gateway)."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv, set_key
from pydantic import BaseModel, Field

# Automatically load .env if present
env_path = Path(__file__).resolve().parent.parent.parent / ".env"
load_dotenv(dotenv_path=env_path)

# Calibrated LDR door-open threshold matching Node 'F' (`LDR_DOOR_OPEN_THRESHOLD = 50`).
LIGHT_OPEN_LDR: int = 50
DEFAULT_CONTRADICTION_DURATION_S: int = 60


class GatewaySettings(BaseModel):
    """Central configuration for Gateway Node 'C' loaded from environment."""

    # Node Identification
    node_id: str = Field(default="C0", description="Gateway node identifier")

    # BLE Telemetry Decryption (Node 'F' -> Node 'C' via FUC.md)
    aes_key_hex: str = Field(
        default=os.getenv("AES_KEY", "000102030405060708090a0b0c0d0e0f"),
        description="16-byte pre-shared AES key as 32 hex characters",
    )

    # Local Mosquitto MQTT Broker over TLS (Node 'C' <-> Node 'D' via CBD.md)
    mqtt_broker_host: str = Field(
        default=os.getenv("MQTT_BROKER_HOST", "127.0.0.1"),
        description="Local MQTT broker hostname or IP",
    )
    mqtt_broker_port: int = Field(
        default=int(os.getenv("MQTT_BROKER_PORT", "8883")),
        description="Local MQTT broker port (8883 for TLS)",
    )
    mqtt_username: str = Field(
        default=os.getenv("MQTT_USERNAME", "foodwarden_client"),
        description="MQTT client username",
    )
    mqtt_password: str = Field(
        default=os.getenv("MQTT_PASSWORD", ""),
        description="MQTT client password",
    )
    mqtt_tls_ca_cert: str = Field(
        default=os.getenv("MQTT_TLS_CA_CERT", "/etc/mosquitto/certs/ca.crt"),
        description="CA certificate path for MQTT TLS",
    )
    mqtt_tls_server_cert: str = Field(
        default=os.getenv("MQTT_TLS_SERVER_CERT", "/etc/mosquitto/certs/server.crt"),
        description="Server certificate path for MQTT broker",
    )
    mqtt_tls_server_key: str = Field(
        default=os.getenv("MQTT_TLS_SERVER_KEY", "/etc/mosquitto/certs/server.key"),
        description="Server private key path for MQTT broker",
    )

    # Gateway Cloud Backend REST Client (Node 'C' <-> Server 'S' via CBS.md)
    firebase_api_base_url: str = Field(
        default=os.getenv(
            "FIREBASE_API_BASE_URL",
            "https://foodwarden.newisnooby.workers.dev/api",
        ),
        description="Base URL for Server 'S' REST API",
    )
    gateway_token: str = Field(
        default=os.getenv("GATEWAY_TOKEN", ""),
        description="Permanent Bearer API token for Firebase Cloud Functions",
    )
    mock_cloud: bool = Field(
        default=os.getenv("MOCK_CLOUD", "false").lower() in ("true", "1", "yes"),
        description="Enable simulated cloud responses for local testing without backend",
    )

    # Local Offline SQLite Queue Path (Rubric E4 Store-and-Forward)
    sqlite_db_path: str = Field(
        default=os.getenv("SQLITE_DB_PATH", "foodwarden_gateway.db"),
        description="Local SQLite database file path for buffering offline events",
    )

    # Hardware & Peripherals
    webcam_index: int = Field(
        default=int(os.getenv("WEBCAM_INDEX", "0")),
        description="OpenCV VideoCapture index (/dev/video0 -> 0)",
    )
    yolo_model_path: str = Field(
        default=os.getenv("YOLO_MODEL_PATH", "yolo26n.pt"),
        description="YOLO weights file path (default: yolo26n.pt)",
    )
    pir_gpio_pin: int = Field(
        default=int(os.getenv("PIR_GPIO_PIN", "22")),
        description="Pi-top Hub GPIO pin for PIR motion sensor",
    )

    # Runtime UI & Power-Saving Timeouts
    autocomplete_timeout_s: int = Field(
        default=int(os.getenv("AUTOCOMPLETE_TIMEOUT_S", "10")),
        description="Seconds until Check-In/Check-Out action auto-completes",
    )
    sleep_timeout_s: int = Field(
        default=int(os.getenv("SLEEP_TIMEOUT_S", "600")),
        description="Seconds of inactivity before screen and camera turn off",
    )
    door_close_timeout_s: int = Field(
        default=int(os.getenv("DOOR_CLOSE_TIMEOUT_S", "60")),
        description="Seconds door remains open with no human before sending CLOSE_DOOR",
    )
    ldr_light_open_threshold: int = Field(
        default=int(os.getenv("LDR_LIGHT_OPEN_THRESHOLD", str(LIGHT_OPEN_LDR))),
        description="Node 'F' LDR threshold (>= value means interior fridge light ON / door open)",
    )
    contradiction_duration_s: int = Field(
        default=int(
            os.getenv("CONTRADICTION_DURATION_S", str(DEFAULT_CONTRADICTION_DURATION_S))
        ),
        description=(
            "Continuous seconds Node 'F' LDR and Node 'D' IR must contradict "
            "before sending CONTRADICTION_ERROR"
        ),
    )

    ui_language: str = Field(
        default=os.getenv("UI_LANGUAGE", "th"),
        description="LCD UI language: 'th' (default) or 'en'",
    )

    @property
    def aes_key(self) -> bytes:
        """Returns the 16-byte decoded AES key."""
        return bytes.fromhex(self.aes_key_hex)

    def save_runtime_settings(
        self,
        gateway_token: str,
        autocomplete_timeout_s: int,
        sleep_timeout_s: int,
        pir_gpio_pin: int | None = None,
        door_close_timeout_s: int | None = None,
        target_env_path: Path | None = None,
    ) -> None:
        """Updates runtime settings in memory and persists them to the .env file."""
        self.gateway_token = gateway_token
        self.autocomplete_timeout_s = autocomplete_timeout_s
        self.sleep_timeout_s = sleep_timeout_s
        if pir_gpio_pin is not None:
            self.pir_gpio_pin = pir_gpio_pin
        if door_close_timeout_s is not None:
            self.door_close_timeout_s = max(3, door_close_timeout_s)

        resolved_path = target_env_path or env_path
        resolved_path.parent.mkdir(parents=True, exist_ok=True)
        if not resolved_path.exists():
            resolved_path.touch()

        set_key(str(resolved_path), "GATEWAY_TOKEN", gateway_token)
        set_key(str(resolved_path), "AUTOCOMPLETE_TIMEOUT_S", str(autocomplete_timeout_s))
        set_key(str(resolved_path), "SLEEP_TIMEOUT_S", str(sleep_timeout_s))
        if pir_gpio_pin is not None:
            set_key(str(resolved_path), "PIR_GPIO_PIN", str(pir_gpio_pin))
        if door_close_timeout_s is not None:
            set_key(str(resolved_path), "DOOR_CLOSE_TIMEOUT_S", str(self.door_close_timeout_s))

    def save_ui_language(self, lang: str, target_env_path: Path | None = None) -> None:
        """Updates the UI language in memory and persists UI_LANGUAGE to the .env file."""
        self.ui_language = "en" if lang == "en" else "th"
        resolved_path = target_env_path or env_path
        resolved_path.parent.mkdir(parents=True, exist_ok=True)
        if not resolved_path.exists():
            resolved_path.touch()
        set_key(str(resolved_path), "UI_LANGUAGE", self.ui_language)


settings = GatewaySettings()
