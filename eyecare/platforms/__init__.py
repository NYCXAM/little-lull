"""Desktop service boundary. Importing the core must not load native code."""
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


@dataclass(frozen=True)
class WindowInfo:
    window_id: int
    full: bool
    confined: bool
    dpi: int = 96
    pitch: int = 0  # pixels per inch of the screen itself, 0 when it does not say
    primary: bool = True  # on the main screen
    pointer: bool | None = None  # whether the mouse pointer is on the main screen, None when unknown
    border: float = .5  # where between the middles of the main (0) and the other screen (1) the main one ends, in angles
    beside: str = ""  # "left" or "right": where the only other screen stands, "" with one screen, three or one above
    part: float = 1.  # how much of its screen the window covers
    screen: int = 0  # the screen it is on, 0 when unknown
    screens: tuple = ()  # all of them, the main one first; empty where they cannot be told apart


@dataclass(frozen=True)
class MediaUse:
    """Whether other programs use a microphone or a camera at this moment. Only that they do: nothing is recorded or
    looked at, no device is opened for it, and nothing about it is saved. None: it cannot be told."""
    microphone: bool | None = None
    camera: bool | None = None
    apps: tuple[str, ...] = ()  # which ones, named as foreground_exe names them; empty or incomplete where it cannot be told


class Capture(Protocol):
    def running(self) -> bool: ...
    def sample(self, window_id: int | None = None) -> tuple[float, Frame | None, str]: ...
    def close(self) -> None: ...


class GameWatch(Protocol):
    def watch(self, window_id: int) -> None: ...
    def exited(self) -> bool: ...
    def close(self) -> None: ...


# Foreground before/after the interval, aggregate input, controller changes and slot.
ReadInput = Callable[[], tuple[str, str, Summary, int, int]]


class DesktopServices(Protocol):
    DATA: Path
    CAPTURE_HELP: str
    BROWSERS: set[str]
    GameProcess: Callable[[], GameWatch]
    Monitor: Callable[..., Capture]  # (config, beside=True): the other one of two screens
    Backlight: Callable  # background reader of the monitor brightness
    Dimmer: Callable  # darkens the picture on every monitor

    def foreground_id(self) -> int | None: ...
    def foreground_exe(self) -> str: ...
    def open_apps(self) -> list[str]: ...
    def running_apps(self) -> set[str]: ...
    def time_zone(self) -> str: ...
    def snapshot(self) -> WindowInfo | None: ...
    def owner_of(self, window_id: int) -> tuple[str, int]: ...  # program and dpi
    def notification_state(self) -> Availability: ...
    # own_camera: our own camera window may have the camera open. That use must not count as somebody else's; where the two
    # cannot be told apart, camera is None. Called about every two seconds, so it has to answer at once and must not raise.
    def media_use(self, own_camera: bool) -> MediaUse: ...
    def input_session(self) -> ContextManager[ReadInput]: ...
    def capture_stopped(self) -> bool: ...
    def count_game_keys(self, on: bool) -> None: ...
    def set_startup(self, enabled: bool, exe: str) -> None: ...
    def hold_data(self, name: str) -> bool: ...


@cache
def backend() -> DesktopServices:
    if sys.platform == "win32":
        from .windows import services
        return services
    if sys.platform == "darwin":
        from .mac import services
        return services
    raise RuntimeError(f"No desktop adapter for {sys.platform}")
