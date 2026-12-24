import random
import sys
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import MagicMock

from eyecare.bridge import HeadlessController
from eyecare.core.inputs import Summary
from eyecare.core.play import PlayOrWatch
from eyecare.platforms import Availability, WindowInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools" / "play"))
import simulate


def still(**k):
    return Summary(**dict(valid=1, session=1, cursor=0, move_keys=0, skills=0) | k)


def fighting(i):
    return still(releases=2, clicks=i % 2, moving=12, turns=3, move_keys=10)


class PlayOrWatchTests(unittest.TestCase):
    def test_hands_tell_a_game_from_a_film(self):
        rule = PlayOrWatch()
        self.assertEqual([rule.tick(1, fighting(i)) for i in range(12)][-1], "游戏")
        self.assertEqual([rule.tick(2, still()) for _ in range(PlayOrWatch.FIRST - 1)][-1], "")
        self.assertEqual(rule.tick(2, still()), "视频")

    def test_a_cutscene_is_still_the_game_but_a_film_after_it_is_not(self):
        rule = PlayOrWatch()
        for i in range(120):
            rule.tick(1, fighting(i))
        self.assertEqual({rule.tick(1, still()) for _ in range(PlayOrWatch.PATIENCE - 1)}, {"游戏"})
        self.assertEqual([rule.tick(1, still()) for _ in range(5)][-1], "视频")

    def test_a_typed_comment_is_not_play(self):
        rule = PlayOrWatch()
        out = [rule.tick(1, still(releases=4) if i % 40 < 12 else still()) for i in range(300)]
        self.assertEqual(set(out[PlayOrWatch.FIRST:]), {"视频"})

    def test_a_game_that_hides_its_counts_is_not_a_film(self):
        rule = PlayOrWatch()
        out = [rule.tick(1, still(session_slots=14 if i % 10 < 7 else 0)) for i in range(120)]
        self.assertEqual(set(out[PlayOrWatch.FIRST:]), {"游戏"})
        out = [rule.tick(2, still(session_slots=8 if i % 60 < 3 else 0)) for i in range(300)]
        self.assertEqual(set(out[PlayOrWatch.FIRST:]), {"视频"})

    def test_made_up_sessions(self):
        for truth, group, skip in (("游戏", simulate.GAMES, {"挂机、自走棋"}), ("视频", simulate.VIDEOS, set())):
            for name, make in group.items():
                if name not in skip:
                    right, wrong, *_ = simulate.score(make, truth, simulate.new_rule, sessions=8, seconds=600, seed="t")
                    self.assertGreater(right, .8, name)
                    self.assertLess(wrong, .15, name)


class InTheApp(unittest.TestCase):
    def setUp(self):
        self.c = HeadlessController(testing=True)
        self.c.backend = MagicMock(BROWSERS=set())
        self.c.backend.foreground_id.return_value = 7
        self.c.backend.snapshot.return_value = WindowInfo(7, True, False, 96)
        self.c.backlight = self.c.game_process = None
        self.c._allowed_shell = lambda: Availability.BUSY
        self.c._observe = lambda *a, **k: setattr(self.c.signals, "motion", "持续大范围变化")
        self.now = datetime(2026, 3, 2, 14, 0)
        self.c.live.u.now = self.now

    def run_for(self, seconds, make, exe="film.exe"):
        for i in range(seconds):
            self.now += timedelta(seconds=1)
            self.c.sample((self.now, exe, exe, make(i), -1, -1))

    def test_a_film_in_full_screen_is_a_film(self):
        self.run_for(200, lambda i: still())
        m = self.c.live
        self.assertEqual(m.ctx, "busy")
        self.assertEqual(self.c.last_scene_card["title"], "看视频")
        self.assertEqual(m.timeline.entries[-1]["task"], "视频")
        self.assertEqual(m.game_session_s, 0)  # the first half minute is not a game either

    def due(self, seconds, make, exe="film.exe", **config):
        """A break falls due a minute in. How long until the card is there, None when it never came."""
        self.heard = []
        self.c._emit_event = lambda kind, *a, **k: self.heard.append(kind)
        m = self.c.live
        m.change_settings(m.c | dict(adaptive_s=60, minimum_s=60) | config)
        self.c.backend.foreground_exe.return_value = exe
        for i in range(seconds):
            self.run_for(1, lambda _: make(i), exe)
            if m.prompt:
                return i + 1

    def test_a_film_in_full_screen_is_reminded(self):
        self.assertLess(self.due(200, lambda i: still()), 70)
        self.assertEqual(self.heard, ["prompt"])

    def test_a_game_is_reminded(self):
        self.assertLess(self.due(400, fighting), 60 + 180 + 15)

    def test_an_app_set_to_be_left_alone_is_not(self):
        self.assertIsNone(self.due(400, lambda i: still(), app_off={"film.exe": ["remind"]}))

    def test_a_lull_brings_one_card(self):
        self.assertIn(self.due(400, lambda i: fighting(i) if i < 90 else still()), range(98, 104))
        self.assertEqual((self.c.live.prompt_trigger, self.heard), ("game_lull", ["prompt"]))
        self.run_for(30, lambda i: still())
        self.assertEqual(self.heard, ["prompt"])

    def test_a_game_that_owns_the_screen_gets_the_sound(self):
        self.c._allowed_shell = lambda: Availability.FULLSCREEN
        self.assertIsNone(self.due(400, fighting, sound=True, quiet_night=False))
        self.assertEqual(self.heard, ["game_cue"])

    def test_a_game_stays_a_game(self):
        self.run_for(200, fighting)
        self.assertEqual(self.c.live.ctx, "immersive")
        self.assertGreater(self.c.live.game_session_s, 150)
        self.c.backend.count_game_keys.assert_called_with(True)

    def test_exclusive_full_screen_needs_no_guess(self):
        self.c._allowed_shell = lambda: Availability.FULLSCREEN
        self.run_for(120, lambda i: still())
        self.assertEqual(self.c.live.ctx, "immersive")


if __name__ == "__main__":
    unittest.main()
