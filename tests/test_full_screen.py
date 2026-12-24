"""Something covering one screen must not stop the look at the window in use on another."""
from datetime import datetime
import sys
import unittest

from eyecare.bridge import HeadlessController
from eyecare.core.inputs import Summary
from eyecare.platforms import Availability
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
        self.assertFalse(full((0, 0, 3440, 1400), 0x14ca0000))


if __name__ == "__main__":
    unittest.main()
