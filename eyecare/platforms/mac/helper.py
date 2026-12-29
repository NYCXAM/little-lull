"""Manage the native macOS Swift helper subprocess and parse its 1 Hz JSON lines."""
import json
import os
from pathlib import Path
import subprocess
import sys
import threading
import time
from typing import Any, Callable

from eyecare.core.config import ROOT
from eyecare.core.inputs import Summary
from eyecare.platforms import Availability, MediaUse, WindowInfo
from .apps import (
    DEFAULT_DISPLAY_NAMES,
    OWN_BUNDLE_ID,
    OWN_EXE,
    SHARED_MIC_BUNDLES,
    SYSTEM_MIC_BUNDLES,
    canonical_app_id,
    strip_helper_bundle,
    suppress_fullscreen,
)

STALE_AFTER_S = 3.0
OWN_CAMERA_GRACE_S = 5.0  # our own camera takes a moment to close, and the helper looks only every two seconds
LOGIN_WINDOW_BUNDLE = "com.apple.loginwindow"


def is_locked_documented(win: dict[str, Any]) -> bool:
    """Detect screen lock, sleep, or fast user switch from documented macOS signals alone."""
    front = str(win.get("front_bundle_id") or "").strip().casefold()
    if front == LOGIN_WINDOW_BUNDLE:
        return True
    if win.get("locked_documented"):
        return True
    if win.get("screen_asleep") or win.get("sleeping"):
        return True
    if win.get("session_active") is False:
        return True
    if win.get("on_console") is False:
        return True
    return False


def is_locked(win: dict[str, Any]) -> bool:
    """Documented lock detection first, with undocumented signals strictly as optional supplement."""
    return is_locked_documented(win) or bool(win.get("locked_supplemental")) or bool(win.get("locked"))


def parse_sample(tick: dict[str, Any]) -> tuple[str, str, Summary, int, int]:
    """Translate one helper JSON tick into (before_exe, after_exe, Summary, pad_changes, pad_slot)."""
    win = tick.get("window") or {}
    raw = tick.get("input") or {}
    before = canonical_app_id(tick.get("front_bundle_before") or win.get("front_bundle_id") or "")
    after = canonical_app_id(win.get("front_bundle_id") or "")
    locked = is_locked(win)

    if locked or int(raw.get("valid", 0)) != 1 or int(raw.get("session", 0)) != 1:
        session = 0 if locked else int(raw.get("session", -1))
        sample = Summary(
            releases=0,
            clicks=0,
            moving=0,
            valid=0,
            session=session,
            scroll=-1,
            pad_active=-1,
            other_active=-1,
            session_slots=-1,
            turns=-1,
            rights=0,
            drag=0,
            move_keys=-1,
            skills=-1,
            cursor=-1,
        )
        return before, after, sample, -1, -1

    sample = Summary(
        releases=max(0, min(30, int(raw.get("releases", 0)))),
        clicks=max(0, min(30, int(raw.get("clicks", 0)))),
        moving=max(0, min(20, int(raw.get("moving", 0)))),
        valid=1,
        session=1,
        scroll=max(0, min(20, int(raw.get("scroll", 0)))),
        pad_active=int(raw.get("pad_active", -1)),
        other_active=int(raw.get("other_active", 0)),
        session_slots=int(raw.get("session_slots", 0)),
        turns=max(0, min(30, int(raw.get("turns", 0)))),
        rights=max(0, min(30, int(raw.get("rights", 0)))),
        drag=max(0, min(20, int(raw.get("drag", 0)))),
        move_keys=-1,
        skills=-1,
        cursor=-1,
    )
    pad_changes = int(raw.get("pad_changes", -1))
    pad_slot = int(raw.get("pad_slot", -1))
    return before, after, sample, pad_changes, pad_slot


def parse_window_info(tick: dict[str, Any]) -> WindowInfo | None:
    """Build WindowInfo from a helper tick, suppressing fullscreen on productivity apps."""
    win = tick.get("window") or {}
    if is_locked(win):
        return None
    wid = win.get("window_id")
    if wid is None:
        return None
    exe = canonical_app_id(win.get("front_bundle_id") or "")
    mode = str(win.get("window_mode") or "none")
    # Split View fullscreen is NOT full; productivity apps in native fullscreen report full=False.
    full = (mode == "fullscreen") and not suppress_fullscreen(exe)
    # ScreenCaptureKit captures at 1x logical point dimensions, so report dpi=96
    # to prevent logical_height() from dividing line height by the Retina scale twice.
    primary = bool(win.get("screen_primary", True))
    raw_pointer = win.get("pointer_primary")
    pointer = bool(raw_pointer) if isinstance(raw_pointer, bool) else None
    raw_beside = str(win.get("screen_beside") or "")
    beside = raw_beside if raw_beside in ("left", "right") else ""
    raw_part = win.get("window_part")
    part = max(0.0, min(1.0, float(raw_part))) if isinstance(raw_part, (int, float)) else 1.0
    raw_pitch = win.get("screen_pitch", 0)
    pitch = int(raw_pitch) if isinstance(raw_pitch, (int, float)) and 40 <= int(raw_pitch) <= 600 else 0
    return WindowInfo(
        window_id=int(wid),
        full=full,
        confined=False,
        dpi=96,
        pitch=pitch,
        primary=primary,
        pointer=pointer,
        border=0.5,
        beside=beside,
        part=part,
    )


def parse_media(tick: dict[str, Any], own_camera: bool = False) -> MediaUse:
    """Translate one helper tick's devices block into MediaUse without raising on bad data."""
    if not isinstance(tick, dict):
        return MediaUse()
    devices = tick.get("devices")
    if not isinstance(devices, dict):
        return MediaUse()

    raw_apps = devices.get("mic_apps")
    raw_unnamed = devices.get("mic_unnamed", 0)
    unnamed = raw_unnamed if (isinstance(raw_unnamed, int) and not isinstance(raw_unnamed, bool)) else 0

    microphone: bool | None
    counted_apps: set[str] = set()
    if isinstance(raw_apps, list):
        any_counted = False
        own_id = OWN_BUNDLE_ID.casefold()
        for entry in raw_apps:
            if not isinstance(entry, str):
                continue
            bid = entry.strip().casefold()
            if not bid or bid == own_id or bid.startswith("com.adaptiveeyecare."):
                continue
            if bid in SYSTEM_MIC_BUNDLES:
                continue
            any_counted = True
            if bid in SHARED_MIC_BUNDLES:
                unnamed += 1
                continue
            cid = canonical_app_id(strip_helper_bundle(bid))
            if cid and cid != OWN_EXE:
                counted_apps.add(cid)
        microphone = any_counted or unnamed > 0
        if unnamed > 0:  # a name alone would say that it is all, and hide a call behind an open voice channel
            counted_apps.clear()
    else:
        microphone = None

    raw_cam = devices.get("camera")
    if isinstance(raw_cam, bool):
        camera: bool | None = None if (raw_cam and own_camera) else raw_cam
    else:
        camera = None

    return MediaUse(microphone=microphone, camera=camera, apps=tuple(sorted(counted_apps)))


def find_helper_binary() -> Path:
    env = os.environ.get("EYECARE_HELPER")
    if env:
        p = Path(env)
        if p.exists():
            return p
    # Inside .app/Contents/Resources/runtime/bin/python3 -> Contents/MacOS/EyeCareHelper
    exe = Path(sys.executable).resolve()
    for parent in exe.parents:
        candidate = parent / "MacOS" / "EyeCareHelper"
        if candidate.exists():
            return candidate
    # Inside .app/Contents/Resources/eyecare -> Contents/MacOS/EyeCareHelper
    for parent in ROOT.resolve().parents:
        candidate = parent / "MacOS" / "EyeCareHelper"
        if candidate.exists():
            return candidate
    # Development build tree
    repo = ROOT.parent
    for mode in ("release", "debug"):
        candidate = repo / "native" / "mac" / ".build" / mode / "EyeCareHelper"
        if candidate.exists():
            return candidate
    return repo / "native" / "mac" / ".build" / "release" / "EyeCareHelper"


def _default_spawn(binary: Path):
    return subprocess.Popen(
        [str(binary)],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        text=True,
        encoding="utf-8",
        bufsize=1,
    )


class HelperClient:
    """Owns the single EyeCareHelper child process and distributes its 1 Hz JSON ticks."""

    def __init__(
        self,
        *,
        spawn: Callable[[Path], Any] | None = None,
        clock: Callable[[], float] = time.monotonic,
        stale_s: float = STALE_AFTER_S,
        binary_finder: Callable[[], Path] = find_helper_binary,
    ):
        self._spawn = spawn or _default_spawn
        self._clock = clock
        self._stale_s = stale_s
        self._binary_finder = binary_finder

        self._cond = threading.Condition()
        self._proc = None
        self._reader = None
        self._latest: dict[str, Any] | None = None
        self._last_mono: float = 0.0
        self._seq: int = 0
        self._closed_generation: int = 0
        self._reader_alive: bool = False
        self._app_names: dict[str, str] = dict(DEFAULT_DISPLAY_NAMES)
        self._game_apps: set[str] = set()
        self._game_bundles: set[str] = set()
        self._own_camera_mono: float | None = None

    def start(self) -> None:
        with self._cond:
            if self._proc is not None and self._reader_alive:
                return
            self._stop_locked()
            binary = self._binary_finder()
            if self._spawn is _default_spawn and not binary.exists():
                raise FileNotFoundError(f"EyeCareHelper not found at {binary}")
            proc = self._spawn(binary)
            self._proc = proc
            self._closed_generation += 1
            gen = self._closed_generation
            self._reader_alive = True
            self._reader = threading.Thread(
                target=self._read_loop,
                args=(proc, gen),
                name="eyecare-mac-helper",
                daemon=True,
            )
            self._reader.start()

    def _read_loop(self, proc: Any, gen: int) -> None:
        try:
            stdout = proc.stdout
            if stdout is None:
                return
            for line in stdout:
                line = line.strip()
                if not line:
                    continue
                try:
                    tick = json.loads(line)
                except ValueError:
                    continue
                if not isinstance(tick, dict):
                    continue
                self._ingest(tick, gen)
        finally:
            with self._cond:
                if gen == self._closed_generation:
                    self._reader_alive = False
                    self._cond.notify_all()

    def _ingest(self, tick: dict[str, Any], gen: int) -> None:
        win = tick.get("window") or {}
        now = self._clock()
        with self._cond:
            if gen != self._closed_generation:
                return
            self._latest = tick
            self._last_mono = now
            self._seq += 1
            front_bid = str(win.get("front_bundle_id") or "")
            front_name = str(win.get("front_app_name") or "").strip()
            if front_bid and front_name:
                cid = canonical_app_id(front_bid)
                if cid and cid != OWN_EXE:
                    self._app_names[cid] = front_name
            for entry in win.get("open_apps") or []:
                if not isinstance(entry, dict):
                    continue
                bid = str(entry.get("bundle_id") or "")
                name = str(entry.get("name") or "").strip()
                cid = canonical_app_id(bid)
                if cid and cid != OWN_EXE and name:
                    self._app_names[cid] = name
            games_raw = win.get("game_bundles")
            if isinstance(games_raw, list):
                game_bundles = {str(b).strip().casefold() for b in games_raw if str(b).strip()}
                game_apps = {canonical_app_id(b) for b in game_bundles}
                if front_bid and win.get("front_is_game"):
                    fb_low = front_bid.strip().casefold()
                    game_bundles.add(fb_low)
                    game_apps.add(canonical_app_id(fb_low))
                game_apps.discard("")
                game_apps.discard(OWN_EXE)
                self._game_bundles = game_bundles
                self._game_apps = game_apps
            elif front_bid and win.get("front_is_game"):
                fb_low = front_bid.strip().casefold()
                cid = canonical_app_id(fb_low)
                if cid and cid != OWN_EXE:
                    self._game_bundles.add(fb_low)
                    self._game_apps.add(cid)
            self._cond.notify_all()

    def stop(self) -> None:
        with self._cond:
            proc, reader = self._stop_locked()
        self._cleanup_proc(proc, reader)

    def _stop_locked(self):
        self._closed_generation += 1
        self._reader_alive = False
        proc = self._proc
        reader = self._reader
        self._proc = None
        self._reader = None
        self._cond.notify_all()
        return proc, reader

    @staticmethod
    def _cleanup_proc(proc: Any, reader: threading.Thread | None) -> None:
        if proc is not None:
            try:
                if proc.stdin is not None:
                    proc.stdin.close()
            except OSError:
                pass
            try:
                proc.wait(timeout=1.5)
            except Exception:
                try:
                    proc.kill()
                except OSError:
                    pass
                try:
                    proc.wait(timeout=1.5)
                except Exception:
                    pass
            try:
                if proc.stdout is not None:
                    proc.stdout.close()
            except OSError:
                pass
        if reader is not None and reader.is_alive() and reader is not threading.current_thread():
            reader.join(timeout=1.5)

    def next_tick(self, after_seq: int, timeout: float | None = None) -> tuple[int, dict[str, Any]]:
        """Block until a tick newer than after_seq arrives; raise TimeoutError/RuntimeError otherwise."""
        limit = self._stale_s if timeout is None else timeout
        deadline = self._clock() + limit
        with self._cond:
            while self._seq <= after_seq:
                if not self._reader_alive:
                    raise RuntimeError("EyeCareHelper exited unexpectedly")
                remaining = deadline - self._clock()
                if remaining <= 0:
                    raise TimeoutError(f"No data from EyeCareHelper for {limit:.1f}s")
                self._cond.wait(timeout=min(remaining, 0.25))
            assert self._latest is not None
            return self._seq, self._latest

    def latest(self) -> tuple[dict[str, Any] | None, bool]:
        """Return (latest_tick, stale)."""
        with self._cond:
            if self._latest is None:
                return None, True
            stale = (self._clock() - self._last_mono) > self._stale_s
            return self._latest, stale

    def current_seq(self) -> int:
        with self._cond:
            return self._seq

    def app_names(self) -> dict[str, str]:
        with self._cond:
            return dict(self._app_names)

    def notification_state(self) -> Availability:
        tick, stale = self.latest()
        if stale or tick is None:
            return Availability.BLOCKED
        win = tick.get("window") or {}
        if is_locked(win):
            return Availability.BLOCKED
        return Availability.AVAILABLE

    def media_use(self, own_camera: bool) -> MediaUse:
        """Who else uses the microphone or a camera. macOS names no program for a camera, so ours hides the others."""
        with self._cond:
            now = self._clock()
            if own_camera:
                self._own_camera_mono = now
            own_or_grace = bool(own_camera) or (
                self._own_camera_mono is not None and (now - self._own_camera_mono) < OWN_CAMERA_GRACE_S
            )
            tick = self._latest
            stale = tick is None or (now - self._last_mono) > self._stale_s
        if stale or tick is None:
            return MediaUse()
        win = tick.get("window")
        if isinstance(win, dict) and is_locked(win):
            return MediaUse()
        return parse_media(tick, own_camera=own_or_grace)

    def foreground_id(self) -> int | None:
        tick, stale = self.latest()
        if stale or tick is None:
            return None
        wid = (tick.get("window") or {}).get("window_id")
        return int(wid) if wid is not None else None

    def foreground_exe(self) -> str:
        tick, stale = self.latest()
        if stale or tick is None:
            return ""
        return canonical_app_id((tick.get("window") or {}).get("front_bundle_id") or "")

    def foreground_pid(self) -> int | None:
        tick, stale = self.latest()
        if stale or tick is None:
            return None
        pid = (tick.get("window") or {}).get("front_pid")
        return int(pid) if pid is not None and int(pid) > 0 else None

    def snapshot(self) -> WindowInfo | None:
        tick, stale = self.latest()
        if stale or tick is None:
            return None
        return parse_window_info(tick)

    def open_apps(self) -> list[str]:
        tick, stale = self.latest()
        if stale or tick is None:
            return []
        out: set[str] = set()
        for entry in (tick.get("window") or {}).get("open_apps") or []:
            if not isinstance(entry, dict):
                continue
            cid = canonical_app_id(entry.get("bundle_id") or "")
            if cid and cid != OWN_EXE:
                out.add(cid)
        return sorted(out)

    def running_apps(self) -> set[str]:
        apps = set(self.open_apps())
        fg = self.foreground_exe()
        if fg and fg != OWN_EXE:
            apps.add(fg)
        return apps

    def is_game_app(self, exe: str) -> bool:
        key = canonical_app_id(exe)
        if not key:
            return False
        with self._cond:
            if key in self._game_apps:
                return True
            win = (self._latest or {}).get("window") or {}
            if win.get("front_is_game") and canonical_app_id(win.get("front_bundle_id") or "") == key:
                return True
            return False

    def detected_game_bundles(self) -> set[str]:
        with self._cond:
            return set(self._game_bundles)

    def owner_of(self, window_id: int) -> tuple[str, int]:
        tick, stale = self.latest()
        if stale or tick is None:
            return "", 96
        win = tick.get("window") or {}
        if win.get("window_id") == window_id:
            return canonical_app_id(win.get("front_bundle_id") or ""), 96
        return "", 96

    def screen_count(self) -> int | None:
        tick, stale = self.latest()
        if stale or tick is None:
            return None
        raw = (tick.get("window") or {}).get("screen_count")
        return int(raw) if isinstance(raw, int) and raw > 0 else None
