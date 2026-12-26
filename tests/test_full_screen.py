"""Something covering one screen must not stop the look at the window in use on another."""
from datetime import datetime, timedelta
import sys
import unittest
from unittest.mock import MagicMock

from eyecare.bridge import OWN_EXE, HeadlessController
from eyecare.core.inputs import Summary
from eyecare.platforms import Availability, WindowInfo
if sys.platform == "win32":
    from eyecare.platforms.windows.window import State


class Sampler:
    def __init__(self):
        self.on = True

    def running(self):
        return self.on

    def sample(self, window_id=None):
        return 0, None, "waiting"

    def close(self):
        self.on = False


class FullScreen(unittest.TestCase):
    def setUp(self):
        self.c = HeadlessController(testing=True)
        self.c.backend = None

    def look(self, shell, ctx="code", exe="code.exe", full=False, n=1):
        self.c.monitor, self.c.capture_requested = self.c.monitor or Sampler(), True
        for i in range(n):
            self.c._observe(datetime(2026, 3, 2, 14, 0, i), ctx, exe, Summary(0, 0, 0, 0, 1), -1, "low", full=full, shell_state=shell)
        return self.c.monitor is not None

    def test_a_game_on_the_other_screen(self):
        self.assertTrue(self.look(Availability.BUSY))
        self.assertTrue(self.look(Availability.BUSY, full=True))
        self.assertFalse(self.look(Availability.FULLSCREEN))
        self.assertTrue(self.look(Availability.FULLSCREEN, full=True))
        self.assertFalse(self.look(Availability.BLOCKED, full=True))

    def test_what_was_left_out_stays_out_in_full_screen(self):
        self.c.live.c["app_off"] = {"bank.exe": ["watch"], "chat.exe": ["remind", "dim"]}
        for shell in Availability:
            self.assertFalse(self.look(shell, exe="bank.exe", full=True), shell)
        self.assertTrue(self.look(Availability.BUSY, exe="chat.exe", full=True))  # its other switches change nothing here
        self.c.live.c["capture_games"] = False
        self.assertFalse(self.look(Availability.BUSY, ctx="fps", exe="game.exe", full=True))

    def test_says_why_after_a_few_seconds(self):
        paused = lambda: self.c.state_snapshot()["signals"]["paused"]
        self.look(Availability.BLOCKED, n=4)
        self.assertEqual(paused(), "")
        self.look(Availability.BLOCKED, n=5)
        self.assertEqual(paused(), "Windows 正在演示或已锁屏")

    @unittest.skipUnless(sys.platform == "win32", "Windows window geometry test")
    def test_a_window_slightly_larger_than_its_screen(self):
        screen = (0, 0, 3440, 1440)
        full = lambda bounds, style: State(1, bounds, bounds, "d", (), screen, style, 96).full
        self.assertTrue(full((-8, -31, 3448, 1448), 0x14ca0000))
        self.assertTrue(full(screen, 0x15ca0000))
        self.assertFalse(full((-8, -8, 3448, 1448), 0x15ca0000))  # maximised, with the task bar hidden
        self.assertFalse(full(screen, 0x15070000))  # the same for ChatGPT, which draws its own title bar
        self.assertTrue(full(screen, 0x15020000))  # full screen, begun from a maximised window
        self.assertTrue(full(screen, 0x14070000))  # a game in a window without borders that kept its frame
        self.assertFalse(full((0, 0, 3440, 1400), 0x14ca0000))


class Clicks(unittest.TestCase):
    """The desktop widget lets clicks through to a game, and to nothing else."""

    def setUp(self):
        self.c = HeadlessController(testing=True)
        self.c.backend = MagicMock(BROWSERS={"chrome.exe"})
        self.c.backlight = self.c.game_process = self.c.dimmer = None
        self.c._allowed_shell = lambda: Availability.AVAILABLE
        self.now = self.c.live.u.now = datetime(2026, 3, 2, 14)

    def use(self, exe, n, full, before=None):
        b = self.c.backend
        b.foreground_id.return_value, b.foreground_exe.return_value = hash(exe), exe
        b.snapshot.return_value = WindowInfo(hash(exe), full, full, 96, 109)
        seen = []
        for _ in range(n):
            self.now += timedelta(seconds=1)
            self.c.sample((self.now, before or exe, exe, Summary(releases=2, clicks=1, valid=1, session=1), -1, -1))
            seen.append(self.c.state_snapshot()["live"]["playing"])
        return seen

    def test_only_while_a_game_is_in_front(self):
        self.assertNotIn(True, self.use("code.exe", 5, False))
        self.assertTrue(all(self.use("game.exe", 30, True)[3:]))
        self.assertTrue(all(self.use("overlay.exe", 1, True, before="game.exe")))  # in the middle of a change
        self.assertNotIn(True, self.use(OWN_EXE, 3, False)[1:])
        self.assertTrue(self.use("game.exe", 5, True)[-1])
        self.c.perform("start_rest")
        self.assertNotIn(True, self.use("code.exe", 5, False)[1:])


if __name__ == "__main__":
    unittest.main()
