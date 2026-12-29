"""Desktop service implementations resolved by eyecare.platforms.backend."""
from eyecare.platforms import WindowInfo
from . import DATA, window
from .capture import Monitor, capture_stopped
from .dimmer import Dimmer
from .display import Backlight
from .focus import foreground_exe, open_apps, running_apps, window_exe, BROWSERS
from .inputs import count_game_keys, input_session
from .integration import GameProcess, hold_data, notification_state, set_startup, time_zone
from .media import media_use
from .window import fg as foreground_id

CAPTURE_HELP = "屏幕分析程序不可用，请运行 native/build.cmd"


def snapshot():
    state = window.snapshot()
    if state is None:
        return None
    return WindowInfo(state.hwnd, state.full, state.confined, state.dpi or 96, state.pitch, state.primary, window.pointer_on_main(), *window.border(), state.part,
                      state.screen, window.screens(state.screen))


def owner_of(window_id):
    return window_exe(window_id), window.dpi_for(window_id) or 96
