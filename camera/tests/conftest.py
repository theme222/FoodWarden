"""Shared pytest fixtures."""

from collections.abc import Generator

import pytest

from foodwarden_camera.hardware.buttons import ButtonController
from foodwarden_camera.hardware.pir import PIRController
from foodwarden_camera.ui import i18n


@pytest.fixture(autouse=True)
def _isolate_pi_hardware(
    request: pytest.FixtureRequest,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Prevents unit tests on a real Pi-top from binding pitop ZMQ buttons or GPIO 22."""
    monkeypatch.setattr(ButtonController, "_init_hardware", lambda _self: None)
    if request.node.name != "test_pir_pinctrl_fallback_and_reconfigure":
        monkeypatch.setattr(PIRController, "_init_hardware", lambda _self: None)


@pytest.fixture(autouse=True)
def _reset_ui_language() -> Generator[None, None, None]:
    """UI language is process-global; every test starts (and ends) in Thai."""
    i18n.set_language("th")
    yield
    i18n.set_language("th")
