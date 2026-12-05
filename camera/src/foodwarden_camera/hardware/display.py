"""OS Display Keep-Alive Controller for Node 'C' (Pi-top [4] HDMI Output).

Prevents Raspberry Pi OS (both X11 and Wayland/labwc/wayfire) from turning off
the HDMI video signal ("No Signal" blue screen) while FoodWarden manages visual
sleep itself via a pure-black PyQt overlay controlled by the SEN0018 PIR sensor
and physical Pi-top buttons.
"""

from __future__ import annotations

import logging
import os
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

logger = logging.getLogger(__name__)


class DisplayKeepAlive:
    """Keeps Linux HDMI video sync alive across X11, Wayland, and systemd-logind."""

    def __init__(
        self,
        keepalive_interval_s: float = 45.0,
        wake_throttle_s: float = 2.0,
    ) -> None:
        self.keepalive_interval_s = max(5.0, float(keepalive_interval_s))
        self.wake_throttle_s = max(0.0, float(wake_throttle_s))

        self._lock = threading.Lock()
        self._stop_event = threading.Event()
        self._running = False
        self._thread: threading.Thread | None = None
        self._inhibit_proc: subprocess.Popen[bytes] | None = None
        self._last_wake_monotonic: float = -1000.0

    @staticmethod
    def is_active_linux_display() -> bool:
        """Returns True when running on Linux with a real (non-offscreen) display."""
        if not sys.platform.startswith("linux"):
            return False
        return os.getenv("QT_QPA_PLATFORM", "").strip().lower() != "offscreen"

    @staticmethod
    def build_display_env() -> dict[str, str]:
        """Builds an environment with DISPLAY and Wayland socket variables populated."""
        env = os.environ.copy()
        if not env.get("DISPLAY"):
            env["DISPLAY"] = ":0"

        runtime_dir = env.get("XDG_RUNTIME_DIR", "").strip()
        if not runtime_dir:
            getuid = getattr(os, "getuid", None)
            if callable(getuid):
                candidate = Path(f"/run/user/{getuid()}")
                if candidate.is_dir():
                    runtime_dir = str(candidate)
                    env["XDG_RUNTIME_DIR"] = runtime_dir

        if not env.get("WAYLAND_DISPLAY") and runtime_dir:
            rt_path = Path(runtime_dir)
            default_sock = rt_path / "wayland-0"
            if default_sock.exists():
                env["WAYLAND_DISPLAY"] = "wayland-0"
            else:
                try:
                    for entry in sorted(rt_path.iterdir()):
                        if entry.name.startswith("wayland-") and not entry.name.endswith(".lock"):
                            env["WAYLAND_DISPLAY"] = entry.name
                            break
                except OSError:
                    pass

        return env

    @staticmethod
    def x11_keepalive_commands(*, force_on: bool = True) -> list[list[str]]:
        """Returns X11 xset commands ordered so DPMS stays disabled.

        Note: In X.Org ``xset``, both ``dpms force on`` and ``dpms 0 0 0`` implicitly
        call ``DPMSEnable``. ``xset -dpms`` MUST run *after* them, otherwise DPMS is
        silently re-enabled and cuts HDMI after the default 10-minute timeout.
        """
        cmds: list[list[str]] = []
        if force_on:
            cmds.append(["xset", "dpms", "force", "on"])
        cmds.extend(
            [
                ["xset", "dpms", "0", "0", "0"],
                ["xset", "-dpms"],
                ["xset", "s", "off"],
                ["xset", "s", "noblank"],
                ["xset", "s", "reset"],
            ]
        )
        return cmds

    @staticmethod
    def _run_cmd(
        cmd: list[str],
        env: dict[str, str],
        *,
        capture_output: bool = False,
    ) -> subprocess.CompletedProcess[str] | None:
        """Runs a display utility command if installed, swallowing non-fatal errors."""
        if not cmd or shutil.which(cmd[0]) is None:
            return None
        try:
            if capture_output:
                return subprocess.run(
                    cmd,
                    env=env,
                    check=False,
                    timeout=3.0,
                    capture_output=True,
                    text=True,
                )
            return subprocess.run(
                cmd,
                env=env,
                check=False,
                timeout=3.0,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                text=True,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            logger.debug("Could not invoke %s: %s", " ".join(cmd), exc)
            return None

    @staticmethod
    def _parse_disabled_wlr_randr_outputs(stdout: str) -> list[str]:
        """Extracts output names marked ``Enabled: no`` from ``wlr-randr`` output."""
        disabled: list[str] = []
        current_output: str | None = None
        for raw_line in stdout.splitlines():
            if not raw_line.strip():
                continue
            if not raw_line[0].isspace():
                current_output = raw_line.split()[0]
            elif current_output and raw_line.strip().lower() == "enabled: no":
                disabled.append(current_output)
        return disabled

    def _stop_idle_daemons(self, env: dict[str, str]) -> None:
        """Stops Wayland swayidle (which calls ``wlopm --off *``) and pokes xscreensaver."""
        # On Raspberry Pi OS Bookworm (labwc), swayidle turns off HDMI after 600s of no
        # keyboard/mouse HID input, ignoring GPIO PIR and I2C Pi-top buttons.
        self._run_cmd(["pkill", "-x", "swayidle"], env)
        self._run_cmd(["xscreensaver-command", "-deactivate"], env)

    def _ensure_wayland_outputs_on(self, env: dict[str, str], *, force_on: bool) -> None:
        """Ensures Wayland (labwc/wayfire) HDMI outputs stay powered on."""
        if shutil.which("wlopm") is not None:
            if force_on:
                self._run_cmd(["wlopm", "--on", "*"], env)
                return

            status = self._run_cmd(["wlopm"], env, capture_output=True)
            if status is not None and status.returncode == 0:
                any_off = any(
                    line.strip().lower().endswith(" off") for line in status.stdout.splitlines()
                )
                if any_off:
                    logger.info("Detected Wayland output powered off; forcing HDMI back ON")
                    self._run_cmd(["wlopm", "--on", "*"], env)
            return

        if shutil.which("wlr-randr") is not None:
            status = self._run_cmd(["wlr-randr"], env, capture_output=True)
            if status is not None and status.returncode == 0:
                for output_name in self._parse_disabled_wlr_randr_outputs(status.stdout):
                    logger.info("Detected disabled Wayland output %s; enabling", output_name)
                    self._run_cmd(["wlr-randr", "--output", output_name, "--on"], env)

    def prevent_wayland_sleep(self, *, force_on: bool = True) -> None:
        """Stops Wayland idle blanking and ensures HDMI outputs are powered on."""
        if not self.is_active_linux_display():
            return
        env = self.build_display_env()
        self._stop_idle_daemons(env)
        self._ensure_wayland_outputs_on(env, force_on=force_on)

    def prevent_os_sleep(self, *, force_on: bool = True) -> None:
        """Disables OS screen blanking across X11 and Wayland and keeps HDMI synced."""
        if not self.is_active_linux_display():
            return
        env = self.build_display_env()
        self._stop_idle_daemons(env)
        for cmd in self.x11_keepalive_commands(force_on=force_on):
            self._run_cmd(cmd, env)
        self._ensure_wayland_outputs_on(env, force_on=force_on)

    def ensure_awake(self, *, force: bool = False) -> None:
        """Wakes OS HDMI signal on button press or PIR activity (throttled unless forced)."""
        if not self.is_active_linux_display():
            return

        now = time.monotonic()
        with self._lock:
            if not force and (now - self._last_wake_monotonic) < self.wake_throttle_s:
                return
            self._last_wake_monotonic = now

        self.prevent_os_sleep(force_on=True)

    def _start_systemd_inhibit(self) -> None:
        """Holds a systemd-logind idle/sleep inhibitor while FoodWarden is running."""
        if shutil.which("systemd-inhibit") is None or shutil.which("sleep") is None:
            return
        with self._lock:
            if self._inhibit_proc is not None and self._inhibit_proc.poll() is None:
                return
            try:
                self._inhibit_proc = subprocess.Popen(
                    [
                        "systemd-inhibit",
                        "--what=idle:sleep",
                        "--who=FoodWarden",
                        "--why=Smart fridge kiosk display managed by PIR",
                        "--mode=block",
                        "sleep",
                        "infinity",
                    ],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
            except OSError as exc:
                logger.debug("Could not start systemd-inhibit lock: %s", exc)
                self._inhibit_proc = None

    def _stop_systemd_inhibit(self) -> None:
        """Releases the systemd-logind idle/sleep inhibitor."""
        with self._lock:
            proc = self._inhibit_proc
            self._inhibit_proc = None
        if proc is None:
            return
        try:
            if proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=2.0)
        except (OSError, subprocess.SubprocessError):
            try:
                proc.kill()
            except OSError:
                pass

    def _keepalive_loop(self) -> None:
        """Periodically re-asserts OS no-blank settings so nothing re-enables HDMI sleep."""
        while not self._stop_event.wait(timeout=self.keepalive_interval_s):
            try:
                self.prevent_os_sleep(force_on=False)
            except Exception:  # noqa: BLE001
                logger.debug("Periodic display keep-alive pass failed", exc_info=True)

    def start(self) -> None:
        """Immediately disables OS screen blanking and starts background keep-alive."""
        if not self.is_active_linux_display():
            return
        with self._lock:
            if self._running:
                return
            self._running = True
            self._stop_event.clear()

        self.prevent_os_sleep(force_on=True)
        self._start_systemd_inhibit()

        self._thread = threading.Thread(
            target=self._keepalive_loop,
            daemon=True,
            name="DisplayKeepAliveLoop",
        )
        self._thread.start()
        logger.info(
            "OS display keep-alive active (interval=%.0fs; HDMI signal kept synced)",
            self.keepalive_interval_s,
        )

    def stop(self) -> None:
        """Stops the background keep-alive thread and releases systemd inhibit lock."""
        with self._lock:
            self._running = False
            self._stop_event.set()
            thread = self._thread
            self._thread = None

        if thread is not None and thread.is_alive():
            thread.join(timeout=2.0)
        self._stop_systemd_inhibit()
