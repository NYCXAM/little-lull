"""A round lasts about as long as the user set it: longer when it is easy, shorter when it is hard, within limits."""
from datetime import datetime, timedelta
import unittest

from eyecare.core.engine import SHORT_REST
from eyecare.core.live import Live, defaults

ORDINARY = dict(detail=.05, bright=.03, motion=.02)


class RoundLength(unittest.TestCase):
    def live(self, **config):
        return Live(defaults() | dict(strategy="adaptive", adaptive_s=1800, pre_due=False) | config, datetime(2026, 12, 23, 14))

    def round(self, m, effort, rates, ctx="other", camera=None):
        """Minutes until the card."""
        for i in range(1, 6000):
            if m.step(m.u.now + timedelta(seconds=1), ctx, "low", lambda: True, rates=rates, effort=effort, quiet_s=99, camera=camera):
                return i / 60

    def test_about_the_time_set(self):
        self.assertAlmostEqual(self.round(self.live(), .2, ORDINARY), 30, delta=.1)
        self.assertAlmostEqual(self.round(self.live(), .2, None), 30, delta=.1)  # a picture nobody measured shortens nothing

    def test_easy_and_hard_have_limits(self):
        self.assertAlmostEqual(self.round(self.live(), 0, dict(detail=.01)), 35, delta=.1)
        self.assertAlmostEqual(self.round(self.live(), .4, dict(detail=.2)), 25, delta=.1)
        self.assertAlmostEqual(self.round(self.live(), 1, dict(detail=.3, bright=.15)), 20, delta=.1)
        self.assertAlmostEqual(self.round(self.live(), 1, dict(detail=.3), camera=(.4, .85)), 20, delta=.1)
        self.assertAlmostEqual(self.round(self.live(adaptive_s=3600), 1, dict(detail=.3, bright=.15)), 40, delta=.1)

    def test_nothing_leaves_the_limits(self):
        for debt, bonus, sense in ((900, 0, 1), (900, 0, 1.35), (0, 300, .75)):
            for effort, rates in ((0, dict(detail=.01)), (1, dict(detail=.3, bright=.15))):
                m = self.live()
                m.u.debt, m.rest_bonus, m.habits.sensitivity = debt, bonus, sense
                self.assertTrue(19.9 <= self.round(m, effort, rates) <= 35.1, (debt, bonus, sense, effort))

    def test_the_day_does_not_shorten_it(self):
        m = self.live()
        m.u.daily = 6 * 3600
        self.assertAlmostEqual(self.round(m, .2, ORDINARY), 30, delta=.1)

    def test_a_short_rest_still_gives_time_back(self):
        plain, rested = self.live(), self.live()
        for m in (plain, rested):
            for _ in range(1200):
                m.step(m.u.now + timedelta(seconds=1), "other", "low", lambda: True, rates=ORDINARY, effort=.2)
        rested.mark_rested(40)
        self.assertGreater(rested.estimate(), plain.estimate() + 200)

    def test_sixty_seconds_are_the_measure(self):
        def lock(m, s):
            for _ in range(s):
                m.step(m.u.now + timedelta(seconds=1), "locked", "unknown", lambda: True)
            m.step(m.u.now + timedelta(seconds=1), "missing", "unknown", lambda: True)

        def pause(m, s):
            m.action("start")
            m.action("complete", s)

        def pomodoro(m, s):
            m.pomodoro_rest(300, "asked")
            m.t += s
            m.end_pomodoro_rest()

        for rest in (pause, pomodoro, lock, lambda m, s: m.mark_rested(s)):
            for strategy in ("adaptive", "fixed"):
                for seconds, used, left in ((15, 461, 1339), (30, 180, 1620), (45, 36, 1764), (60, 0, 1800), (90, 0, 1860)):
                    m = self.live(strategy=strategy, fixed_s=1800)
                    self.use(m, 900)
                    if rest is lock and seconds < 20:
                        continue  # a lock this short is no rest
                    rest(m, seconds)
                    self.assertEqual(m.u.streak, used, (strategy, seconds))
                    self.assertAlmostEqual(m.estimate(), left, delta=2, msg=(strategy, seconds))
                    self.assertAlmostEqual(Live(m.c, m.u.now, m.snapshot()).estimate(), m.estimate(), delta=1)

    def test_a_break_cut_short_or_a_moment_changes_nothing(self):
        m = self.live()
        self.use(m, 900)
        m.action("start")
        m.action("interrupt", 40)
        m.action("start")
        m.action("complete", 10)
        self.assertEqual(m.u.streak, 900)
        self.assertEqual(m.timeline.snapshot()["entries"][-1]["detail"], "休息较短，用眼时间接着算。")
        m.action("start")
        m.action("complete", 30)
        self.assertEqual(m.timeline.snapshot()["entries"][-1]["detail"], "休息较短，用眼时间减少了 12 分钟。")

    def test_the_clock_goes_on_after_a_restart(self):
        m = self.live()
        for _ in range(900):
            m.step(m.u.now + timedelta(seconds=1), "other", "low", lambda: True, rates=ORDINARY, effort=.2)
        self.assertAlmostEqual(Live(m.c, m.u.now, m.snapshot()).estimate(), m.estimate(), delta=1)

    def use(self, m, seconds, effort=.2, rates=ORDINARY):
        for _ in range(seconds):
            m.step(m.u.now + timedelta(seconds=1), "other", "low", lambda: True, rates=rates, effort=effort, quiet_s=0, typing=True)

    def adds_up(self, m):
        """The minutes that are named are the ones the countdown has moved."""
        p = m.pace_state()
        self.assertEqual(p["shift_s"], 1800 - m.u.streak - m.estimate())
        self.assertEqual(p["shift_s"], sum(part["seconds"] for part in p["parts"]))
        return p, {part["key"]: part["seconds"] for part in p["parts"]}

    def test_the_pointer_shows_the_present(self):
        m = self.live()
        self.use(m, 300)
        self.assertAlmostEqual(m.pace_state()["speed"], 1, delta=.02)
        self.use(m, 60, 1, dict(detail=.3))
        self.assertGreater(m.pace_state()["speed"], 1.4)
        self.use(m, 60, 0, dict(detail=.01))
        self.assertLess(m.pace_state()["speed"], .93)
        held = m.pace_state()["speed"]
        m.paused = True
        self.use(m, 30, 1, dict(detail=.3))
        self.assertEqual(m.pace_state()["speed"], held)

    def test_the_minutes_named_are_those_of_the_countdown(self):
        m = self.live()
        self.use(m, 600)
        self.assertEqual(self.adds_up(m)[0]["why"], "")
        self.use(m, 600, .4, dict(detail=.2))
        p, parts = self.adds_up(m)
        self.assertAlmostEqual(p["shift_s"], 120, delta=5)
        self.assertEqual(p["why"], "键鼠操作较多、小字或文字较密，提前约 2 分钟。")
        m.mark_rested(40)
        self.assertAlmostEqual(self.adds_up(m)[0]["shift_s"], 120 * (1 / 3) ** SHORT_REST, delta=5)  # what the round had moved shrinks with it
        for change, key in ((dict(debt=300, debt_reason="刚玩了约 30 分钟游戏"), "debt"), (dict(bonus=300), "rested"), (dict(sense=1.2), "habit"), (dict(recovery=True), "long")):
            for effort, rates in ((0, dict(detail=.01)), (.2, ORDINARY), (1, dict(detail=.3, bright=.15))):
                m = self.live(long_breaks=True)
                m.u.debt, m.u.debt_reason = change.get("debt", 0), change.get("debt_reason", "")
                m.rest_bonus, m.habits.sensitivity, m.recovery = change.get("bonus", 0), change.get("sense", 1), change.get("recovery", False)
                self.use(m, 300, effort, rates)
                self.assertIn(key, self.adds_up(m)[1])
        m = self.live()
        self.use(m, 1500)
        m.snooze = m.t + 900
        self.assertAlmostEqual(self.adds_up(m)[1]["wait"], -600, delta=5)

    def test_nothing_is_promised_once_it_is_due_or_fixed(self):
        m = self.live()
        self.use(m, 1900)
        self.assertIsNone(m.pace_state()["shift_s"])
        m = self.live(strategy="fixed")
        self.use(m, 300, 1, dict(detail=.3))
        p = m.pace_state()
        self.assertEqual((p["shift_s"], p["why"]), (None, ""))
        self.assertGreater(p["speed"], 1.4)


if __name__ == "__main__":
    unittest.main()
