"""Cross-platform tests for the macOS Dimmer controller and exclusion boundaries.

Uses an injected fake sink so the entire suite runs identically on Windows and macOS.
"""
from datetime import timedelta
import time
import unittest
from unittest.mock import patch

import eyecare.bridge as bridge_mod
from eyecare.bridge import HeadlessController
from eyecare.core.inputs import Summary
from eyecare.core.live import defaults
from eyecare.platforms import Availability
from eyecare.platforms.mac.capture import build_exclusion_env
from eyecare.platforms.mac.dimmer import DARKEST, Dimmer


class FakeDimSink:
    def __init__(self, *, fail_after: int | None = None):
        self.log: list[float] = []
        self.pings = 0
        self.closed = False
        self.is_alive = True
        self._fail_after = fail_after

    def alive(self) -> bool:
        return self.is_alive and not self.closed

    def send(self, level: float) -> bool:
        if not self.alive():
            return False
        if self._fail_after is not None and len(self.log) >= self._fail_after:
            self.is_alive = False
            return False
        self.log.append(level)
        return True

    def ping(self) -> bool:
        if not self.alive():
            return False
        self.pings += 1
        return True

    def close(self) -> None:
        self.closed = True
        self.is_alive = False


class MacDimmerTests(unittest.TestCase):
    def until(self, pred, timeout: float = 3.0) -> None:
        end = time.monotonic() + timeout
        while not pred() and time.monotonic() < end:
            time.sleep(0.01)
        self.assertTrue(pred())

    def test_lazy_spawn_and_idle_teardown_leave_no_process_when_off(self):
        sinks: list[FakeDimSink] = []
        d = Dimmer(lambda: (sinks.append(FakeDimSink()) or sinks[-1]), idle_exit_s=0.15)
        self.addCleanup(d.close)

        for _ in range(5):
            d.set(0.0)
        time.sleep(0.08)
        self.assertEqual(len(sinks), 0)
        self.assertEqual(d.level, 0.0)
        self.assertEqual(d.problem, "")

        d.set(0.25, pointer=False)
        self.until(lambda: abs(d.level - 0.25) < 0.001)
        self.assertEqual(len(sinks), 1)
        self.assertFalse(sinks[0].closed)

        d.set(0.0)
        self.until(lambda: d.level == 0.0 and sinks[0].closed)
        self.assertEqual(sinks[0].log[-1], 0.0)

    def test_glides_within_bounds_and_close_cleans_up(self):
        sinks: list[FakeDimSink] = []
        d = Dimmer(lambda: (sinks.append(FakeDimSink()) or sinks[-1]))
        self.addCleanup(d.close)

        d.set(0.95)  # above 50% cap
        self.until(lambda: abs(d.level - (1.0 - DARKEST)) < 0.001)
        self.assertEqual(len(sinks), 1)
        self.assertGreater(len(sinks[0].log), 10)
        self.assertEqual(sinks[0].log, sorted(sinks[0].log))
        self.assertLessEqual(max(sinks[0].log), 0.5 + 1e-9)

        d.close()
        self.assertTrue(sinks[0].closed)
        self.assertEqual(d.level, 0.0)

    def test_goals_once_a_second_form_one_smooth_curve(self):
        sinks: list[FakeDimSink] = []
        d = Dimmer(lambda: (sinks.append(FakeDimSink()) or sinks[-1]))
        self.addCleanup(d.close)

        for i in range(1, 5):
            d.set(0.03 * i)
            time.sleep(1.0)
        self.until(lambda: d.level == d.goal)
        steps = [b - a for a, b in zip(sinks[0].log, sinks[0].log[1:])]
        self.assertGreater(min(steps), 0.0)
        # Allow an occasional OS scheduling hiccup on loaded CI runners while keeping the curve smooth.
        p95 = sorted(steps)[int(len(steps) * 0.95)]
        self.assertLess(p95, 0.006)
        self.assertLess(max(steps), 0.015)
        self.assertGreater(len(steps), 40)

    def test_silence_restores_automatically_without_external_wake(self):
        sinks: list[FakeDimSink] = []
        d = Dimmer(
            lambda: (sinks.append(FakeDimSink()) or sinks[-1]),
            silent_s=0.35,
            idle_exit_s=0.1,
        )
        self.addCleanup(d.close)

        d.set(0.25)
        self.until(lambda: abs(d.level - 0.25) < 0.001)
        # No more set() calls and no manual wake: watchdog must restore smoothly to 0.
        self.until(lambda: d.level == 0.0 and sinks[0].closed, timeout=3.0)
        self.assertEqual(sinks[0].log[-1], 0.0)

    def test_silence_clock_jump_matches_windows_contract(self):
        sinks: list[FakeDimSink] = []
        d = Dimmer(lambda: (sinks.append(FakeDimSink()) or sinks[-1]), idle_exit_s=0.1)
        self.addCleanup(d.close)

        d.set(0.2)
        self.until(lambda: abs(d.level - 0.2) < 0.001)
        d.heard -= 60.0
        d.wake.set()
        self.until(lambda: d.level == 0.0)

    def test_sink_crash_reports_problem_resets_level_and_recovers(self):
        sinks: list[FakeDimSink] = []

        def make():
            s = FakeDimSink(fail_after=3 if not sinks else None)
            sinks.append(s)
            return s

        d = Dimmer(make, retry_after_s=0.15)
        self.addCleanup(d.close)

        d.set(0.2)
        self.until(lambda: d.problem == "failed" and d.level == 0.0)
        self.assertEqual(len(sinks), 1)
        self.assertTrue(sinks[0].closed)

        # After backoff, a fresh set() respawns cleanly and clears problem.
        time.sleep(0.2)
        d.set(0.2)
        self.until(lambda: abs(d.level - 0.2) < 0.001 and d.problem == "")
        self.assertEqual(len(sinks), 2)

    def test_spawn_failure_sets_problem_and_clears_when_turned_off(self):
        def broken():
            raise OSError("helper missing")

        d = Dimmer(broken, retry_after_s=10.0)
        self.addCleanup(d.close)

        d.set(0.2)
        self.until(lambda: d.problem == "failed")
        self.assertEqual(d.level, 0.0)
        d.set(0.0)
        self.until(lambda: d.problem == "")

    def test_lamp_flag_is_ignored_and_status_flags_stay_false(self):
        sinks: list[FakeDimSink] = []
        d = Dimmer(lambda: (sinks.append(FakeDimSink()) or sinks[-1]), idle_exit_s=0.1)
        self.addCleanup(d.close)

        self.assertIs(d.lamp, False)
        self.assertIs(d.frozen, False)
        self.assertIs(d.refused, False)

        d.set(0.25, pointer=True, lamp=True)
        self.until(lambda: abs(d.level - 0.25) < 0.001)
        self.assertEqual(len(sinks), 1)
        self.assertAlmostEqual(sinks[0].log[-1], 0.25, places=3)
        self.assertIs(d.lamp, False)
        self.assertIs(d.frozen, False)
        self.assertIs(d.refused, False)
        self.assertEqual(d.problem, "")

        d.set(0.0, pointer=True, lamp=True)
        self.until(lambda: d.level == 0.0 and sinks[0].closed)
        self.assertIs(d.lamp, False)
        self.assertIs(d.frozen, False)
        self.assertIs(d.refused, False)

    def test_bridge_with_dim_by_lamp_uses_mac_overlay_dimmer_without_error(self):
        sinks: list[FakeDimSink] = []
        ctrl = HeadlessController(testing=True)
        ctrl._allowed_shell = lambda: Availability.AVAILABLE
        dimmer = Dimmer(lambda: (sinks.append(FakeDimSink()) or sinks[-1]), idle_exit_s=0.1)
        self.addCleanup(dimmer.close)
        ctrl.dimmer = dimmer

        now = ctrl.live.u.now.replace(hour=23, minute=0, second=0)
        ctrl.live.u.now = now
        ctrl.live.c["backlight"] = "high"

        with patch.object(bridge_mod.sys, "platform", "darwin"):
            res = ctrl.perform("save_config", dict(config=dict(auto_dim=True, dim_by="lamp")))
            self.assertTrue(res["ok"])
            self.assertEqual(ctrl.live.c["dim_by"], "lamp")
            for _ in range(60):
                now += timedelta(seconds=1)
                ctrl.sample((now, "com.microsoft.vscode", "com.microsoft.vscode", Summary(1, 0, 0, 0, 1), -1, -1))

            dim = ctrl.state_snapshot()["dim"]
            self.assertEqual(dim["state"], "on")
            self.assertGreater(dim["amount"], 0.1)
            self.assertIs(dim["lamp"], False)
            self.assertIs(dim["refused"], False)
            # Either one would tell the user to choose dimming by the monitor, which a Mac does not have.
            self.assertIs(dim["together"], False)
            self.assertIs(dim["resting"], False)
            self.assertEqual(dim["problem"], "")
            self.assertIs(ctrl.dimming.lamp, False)
            self.assertIs(ctrl.dimming.frozen, False)

            self.until(lambda: dimmer.level > 0.1)
            self.assertEqual(len(sinks), 1)
            self.assertGreater(sinks[0].log[-1], 0.1)

            ctrl.perform("save_config", dict(config=dict(auto_dim=False)))
            now += timedelta(seconds=1)
            ctrl.sample((now, "com.microsoft.vscode", "com.microsoft.vscode", Summary(1, 0, 0, 0, 1), -1, -1))
            self.until(lambda: dimmer.level == 0.0 and sinks[0].closed)

    def test_dim_exclusion_is_separate_from_watch_exclusion(self):
        cfg = defaults() | {
            "app_off": {
                "com.adobe.photoshop": ["dim"],
                "code.exe": ["watch"],
            },
            "capture_games": True,
        }
        bundles, exclude_games, overrides = build_exclusion_env(cfg)
        self.assertFalse(exclude_games)
        self.assertEqual(overrides, [])
        self.assertIn("com.microsoft.vscode", bundles)
        self.assertNotIn("com.adobe.photoshop", bundles)


if __name__ == "__main__":
    unittest.main()
