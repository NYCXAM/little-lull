"""A round lasts about as long as the user set it: longer when it is easy, shorter when it is hard, within limits."""
from datetime import datetime, timedelta
import unittest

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

    def test_the_clock_goes_on_after_a_restart(self):
        m = self.live()
        for _ in range(900):
            m.step(m.u.now + timedelta(seconds=1), "other", "low", lambda: True, rates=ORDINARY, effort=.2)
        self.assertAlmostEqual(Live(m.c, m.u.now, m.snapshot()).estimate(), m.estimate(), delta=1)


if __name__ == "__main__":
    unittest.main()
