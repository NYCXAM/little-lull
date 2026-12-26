"""macOS DesktopServices implementation resolved by eyecare.platforms.backend."""
from contextlib import contextmanager
import os
from pathlib import Path

from eyecare.platforms import Availability, WindowInfo
from . import DATA, data_dir
from .apps import BROWSERS, canonical_app_id
from .capture import CAPTURE_HELP, Monitor as _BaseMonitor, capture_stopped
from .helper import HelperClient, parse_sample
from .timezones import time_zone

_client = HelperClient()
_locks: dict[str, object] = {}


def Monitor(config, seconds: int = 0, beside: bool = False):
    return _BaseMonitor(config, seconds=seconds, beside=beside, detected_games=_client.detected_game_bundles)


def is_game_app(exe: str) -> bool:
    """Mac-specific LSApplicationCategoryType == public.app-category.games detector."""
    return _client.is_game_app(exe)


class Backlight:
    """macOS exposes no public backlight brightness API; report unknown (None)."""

    level: float | None = None

    def look(self, window_id: int | None) -> None:
        return None

    def close(self) -> None:
        return None


class Dimmer:
    """Screen dimming is not implemented in Phase 2."""

    problem: str = ""

    def set(self, amount: float, pointer: bool = True) -> None:
        return None

    def close(self) -> None:
        return None


class GameProcess:
    """Track a foreground game's PID exit without saving identifiers."""

    def __init__(self, client: HelperClient | None = None):
        self._client = client or _client
        self._window: int | None = None
        self._pid: int | None = None

    def close(self) -> None:
        self._window = None
        self._pid = None

    def watch(self, window_id: int) -> None:
        if not window_id or self._window == window_id:
            return
        self.close()
        if self._client.foreground_id() == window_id:
            pid = self._client.foreground_pid()
            if pid and pid > 0:
                self._window = window_id
                self._pid = pid

    def exited(self) -> bool:
        if not self._pid:
            return False
        try:
            os.kill(self._pid, 0)
            return False
        except ProcessLookupError:
            self.close()
            return True
        except PermissionError:
            return False
        except OSError:
            return False


def foreground_id() -> int | None:
    return _client.foreground_id()


def foreground_exe() -> str:
    return _client.foreground_exe()


def open_apps() -> list[str]:
    return _client.open_apps()


def running_apps() -> set[str]:
    return _client.running_apps()


def app_names() -> dict[str, str]:
    """Friendly display names for known and currently open macOS apps."""
    return _client.app_names()


def resolve_app_input(name: str) -> str:
    """Resolve user-entered app name on macOS: match running/known apps first, else keep verbatim."""
    raw = str(name or "").strip()
    if not raw:
        return ""
    low = raw.casefold()
    # Exact bundle ID match in canonical mapping
    mapped = canonical_app_id(low)
    if mapped != low:
        return mapped
    names = _client.app_names()
    # Match existing canonical ID directly
    if low in names:
        return low
    # Match friendly display name (e.g. "Visual Studio Code", "Safari", "TextEdit")
    for app_id, display in names.items():
        if display.casefold() == low:
            return app_id
    # Partial match only if unambiguous against currently open apps
    open_ids = _client.open_apps()
    for app_id in open_ids:
        if names.get(app_id, "").casefold() == low:
            return app_id
    return low


def snapshot() -> WindowInfo | None:
    return _client.snapshot()


def owner_of(window_id: int) -> tuple[str, int]:
    return _client.owner_of(window_id)


def screen_count() -> int | None:
    return _client.screen_count()


def notification_state() -> Availability:
    return _client.notification_state()


@contextmanager
def input_session(client: HelperClient | None = None):
    c = client or _client
    c.start()
    last_seq = c.current_seq()

    def read_sample():
        nonlocal last_seq
        last_seq, tick = c.next_tick(last_seq)
        return parse_sample(tick)

    try:
        yield read_sample
    finally:
        c.stop()


def count_game_keys(on: bool) -> None:
    return None


def set_startup(enabled: bool, exe: str) -> None:
    """Login item registration on macOS is managed via SMAppService in the signed .app shell."""
    return None


def hold_data(name: str, directory: Path | None = None) -> bool:
    """Acquire an exclusive non-blocking file lock held for the lifetime of this process."""
    if name in _locks:
        return False
    base = directory or data_dir()
    base.mkdir(parents=True, exist_ok=True)
    lock_path = base / f".{name}.lock"
    fh = open(lock_path, "a+", encoding="utf-8")
    try:
        import fcntl
        fcntl.flock(fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        fh.close()
        return False
    except ImportError:
        fh.close()
        raise RuntimeError("hold_data file locking requires POSIX fcntl")
    _locks[name] = fh
    return True
