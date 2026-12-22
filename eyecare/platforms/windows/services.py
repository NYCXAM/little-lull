"""Desktop service implementations resolved by eyecare.platforms.backend."""
import os

from eyecare.platforms import WindowInfo
from . import DATA, passive
from .audio import Player
from .capture import Monitor, capture_stopped
from .focus import foreground_exe, open_apps, BROWSERS
from .inputs import input_session
from .integration import (Events, GameProcess, cue_event, notification_state,
                          parse_key, set_startup)
from .passive import GameCorner, fg as foreground_id

ENDPOINT = "AdaptiveEyeCare-" + os.environ.get("USERNAME", "local")
CAPTURE_HELP = "采样程序不可用，请运行 benchmark/build.cmd"


def snapshot():
    state = passive.snapshot()
    if state is None:
        return None
    return WindowInfo(state.hwnd, state.full, state.confined, state.dpi or 96)
