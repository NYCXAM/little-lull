"""Desktop service boundary. Importing shared UI must not load native code."""
from dataclasses import dataclass
from enum import Enum, auto
from functools import cache
from pathlib import Path
import sys
from typing import Callable, ContextManager, Protocol

from eyecare.core.inputs import Summary
from eyecare.core.vision import Frame


class Availability(Enum):
    BLOCKED = auto()
    BUSY = auto()
    FULLSCREEN = auto()
    AVAILABLE = auto()


KEYS = {"rest": "立即休息", "focus": "切换专注", "pause": "暂停或恢复"}


@dataclass(frozen=True)
class WindowInfo:
    window_id: int
    full: bool
    confined: bool
    dpi: int = 96


class Capture(Protocol):
    def running(self) -> bool: ...
    def sample(self, window_id: int | None = None) -> tuple[float, Frame | None, str]: ...
    def close(self) -> None: ...


class AudioPlayer(Protocol):
    def play(self, kind: str, volume: int, preset: str = "bell") -> None: ...
    def stop(self) -> None: ...


class GameWatch(Protocol):
    def watch(self, window_id: int) -> None: ...
    def exited(self) -> bool: ...
    def close(self) -> None: ...


class Corner(Protocol):
    game: bool
    def show_for(self, activity: dict, slot: int, *, game: bool, guard: Callable[[], bool]) -> bool: ...
    def isVisible(self) -> bool: ...
    def stop(self) -> None: ...


# Foreground before/after the interval, aggregate input, controller changes and slot.
ReadInput = Callable[[], tuple[str, str, Summary, int, int]]


class DesktopServices(Protocol):
    DATA: Path
    ENDPOINT: str
    CAPTURE_HELP: str
    BROWSERS: set[str]
    Player: Callable[[], AudioPlayer]
    GameProcess: Callable[[], GameWatch]
    GameCorner: Callable[[], Corner]
    Monitor: Callable[[dict], Capture]
    Events: Callable  # Qt signal source for hotkeys and session/display changes

    def foreground_id(self) -> int | None: ...
    def foreground_exe(self) -> str: ...
    def open_apps(self) -> list[str]: ...
    def snapshot(self) -> WindowInfo | None: ...
    def notification_state(self) -> Availability: ...
    def input_session(self) -> ContextManager[ReadInput]: ...
    def capture_stopped(self) -> bool: ...
    def cue_event(self, event_type, message) -> tuple[bool, int] | None: ...
    def parse_key(self, text: str) -> object: ...
    def set_startup(self, enabled: bool) -> None: ...


@cache
def backend() -> DesktopServices:
    if sys.platform == "win32":
        from .windows import services
        return services
    raise RuntimeError(f"No desktop adapter for {sys.platform}")
