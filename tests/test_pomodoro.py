"""Focus and break taking turns, and the break counting as rest for the eyes."""
from datetime import datetime, timedelta
import json
from pathlib import Path
import tempfile
import unittest

from eyecare.bridge import OWN_EXE, HeadlessController
from eyecare.core.workspace import GONE_S, Desk
from tests.test_desk_controls import signal

FOCUS, BREAK = 25 * 60, 5 * 60


class TurnsTest(unittest.TestCase):
    def setUp(self):
        self.now = 0
        self.d = Desk(clock=lambda: self.now)

    def tick(self, seconds, **how):
        """The first thing that happened within these seconds, one sample each."""
        for _ in range(seconds):
            self.now += 1
            if turned := self.d.tick(how.get("resting", False), how.get("away", False)):
                return turned

    def test_focus_and_break_take_turns(self):
        d = self.d
        self.assertTrue(d.fresh)
        d.toggle()
        self.assertIsNone(self.tick(FOCUS - 1))
        self.assertEqual(self.tick(1), "break")
        self.assertEqual((d.phase, d.left, d.on_break, d.data["rounds"]), ("break", BREAK, True, 1))
        self.assertEqual(self.tick(BREAK), "focus")
        self.assertEqual((d.phase, d.left, d.waiting, d.deadline), ("focus", FOCUS, True, None))
        self.assertFalse(d.fresh)
        d.toggle()  # the user is back
        self.assertEqual(self.tick(FOCUS), "break")
        self.assertEqual(d.data["rounds"], 2)

    def test_pausing_keeps_the_half_and_what_is_left(self):
        d = self.d
        d.turn("break")
        self.tick(100)
        d.toggle()
        self.assertIsNone(self.tick(500))
        self.assertEqual((d.phase, d.left, d.on_break), ("break", BREAK - 100, False))
        d.toggle()
        self.assertEqual(self.tick(BREAK - 100), "focus")

    def test_a_little_longer_counts_no_second_round(self):
        d = self.d
        d.toggle()
        self.tick(FOCUS)
        d.more()
        self.assertEqual((d.phase, d.left), ("focus", 300))
        self.assertEqual(self.tick(300), "break")
        self.assertEqual((d.data["rounds"], d.left), (1, BREAK))

    def test_a_locked_screen_stops_the_focus_but_not_the_break(self):
        d = self.d
        d.toggle()
        self.tick(600)
        self.tick(400, away=True)
        self.tick(1)
        self.assertIsNotNone(d.deadline)
        self.assertAlmostEqual(d.left, FOCUS - 600, delta=2)
        d.turn("break")
        self.assertEqual(self.tick(BREAK, away=True), "focus")

    def test_after_a_long_absence_the_focus_waits_for_a_click(self):
        d = self.d
        d.toggle()
        self.tick(600)
        self.tick(GONE_S + 5, away=True)
        self.tick(20)
        self.assertIsNone(d.deadline)
        self.assertAlmostEqual(d.left, FOCUS - 600, delta=2)

    def test_sleep_is_the_same_whether_the_clock_ran_on_or_not(self):
        for ran_on in (True, False):
            with self.subTest(ran_on=ran_on):
                d = self.d
                d.reset()
                d.toggle()
                self.tick(600)
                self.now += 700 if ran_on else 1
                self.assertIsNone(d.tick(False, gap=700))
                self.assertEqual((d.left, d.deadline is not None), (FOCUS - 600, True))
                d.turn("break")
                self.tick(60)
                self.now += 100 if ran_on else 1
                self.assertIsNone(d.tick(False, gap=100))
                self.assertEqual(d.left, BREAK - 160)
                self.now += 1000 if ran_on else 1
                self.assertEqual(d.tick(False, gap=1000), "focus")
                self.assertEqual(d.held, 1000 - (BREAK - 160))

    def test_nobody_comes_back(self):
        d = self.d
        d.turn("break")
        self.assertEqual(self.tick(BREAK), "focus")
        self.assertEqual(self.tick(GONE_S + 5), "gone")
        self.assertTrue(d.fresh)

    def test_lengths_are_kept_and_an_older_file_gets_the_usual_break(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "desk.json"
            path.write_text(json.dumps(dict(minutes=45, rounds=3, note="x", theme=2, theme_rev=1)), encoding="utf-8")
            d = Desk(path)
            self.assertEqual((d.data["minutes"], d.data["break_minutes"], d.data["note"], d.left), (45, 5, "x", 2700))
            d.set_break(10)
            self.assertEqual((d.phase, d.left), ("focus", 2700))
            d.write()
            self.assertEqual(Desk(path).data["break_minutes"], 10)
            d.set_break(500)
            self.assertEqual(d.data["break_minutes"], 60)


class RestTest(unittest.TestCase):
    def setUp(self):
        self.c = HeadlessController(testing=True)
        self.c.backend = None
        self.now = datetime(2026, 3, 2, 14, 0)
        self.clock = 0
        self.c.desk.clock = lambda: self.clock
        self.c.live.u.now = self.now
        self.c.live.c["checkin"] = False
        self.sounds = []
        emit = self.c._emit_event
        self.c._emit_event = lambda kind, *a, sound=None: (self.sounds.append((kind, sound)), emit(kind, *a, sound=sound))

    def tick(self, n=1, exe="code.exe", gap=1, **signals):
        for _ in range(n):
            self.now += timedelta(seconds=gap)
            self.clock += gap
            self.c.sample((self.now, exe, exe, signal(**signals), -1, -1))

    def work(self, n=1, **how):
        self.tick(n, **({"releases": 2} | how))

    def desk(self):
        return self.c.state_snapshot()["desk"]

    def to_break(self):
        self.c.perform("desk_pom_toggle")
        self.work(FOCUS)
        self.assertTrue(self.c.desk.on_break)

    def test_the_whole_way_round(self):
        c, m = self.c, self.c.live
        self.to_break()
        self.assertEqual(self.sounds, [("pomodoro_break", "start")])
        self.assertEqual((self.desk()["phase"], self.desk()["card"], m.prompt), ("break", "break", None))
        self.work(5)
        self.assertIsNone(m.rest)  # still at it
        self.tick(16)
        s = c.state_snapshot()
        self.assertTrue(s["live"]["rest"]["pomodoro"])
        self.assertEqual(s["live"]["rest"]["left"], s["desk"]["left"])
        self.assertEqual(s["desk"]["card"], "")
        self.tick(BREAK)
        self.assertEqual(self.sounds[1:], [("pomodoro_back", "finish")])
        self.assertTrue(c.desk.waiting and m.rest and m.milestone)
        self.assertEqual(self.desk()["card"], "back")
        self.work(7)
        self.assertIsNone(m.rest)
        self.assertEqual((m.archive.today["effective"], m.archive.today["complete"], m.archive.today["start"]), (1, 1, 1))
        self.assertGreaterEqual(m.last_break["seconds"], BREAK)
        self.assertLess(m.u.streak, 10)
        self.assertEqual((self.desk()["phase"], self.desk()["running"], self.desk()["card"]), ("focus", True, ""))
        self.assertIsNone(m.pending_return)
        self.assertEqual(m.timing.buckets["pomodoro_end"]["accept"], 1)

    def test_pausing_everything_stops_the_pomodoro_as_well(self):
        c = self.c
        c.perform("desk_pom_toggle")
        self.work(600)
        c.perform("toggle_pause")
        self.work(FOCUS)
        self.assertEqual((self.desk()["left"], self.desk()["running"], self.desk()["held"]), (FOCUS - 600, False, True))
        self.assertEqual(self.sounds, [])
        c.perform("toggle_pause")
        self.work(10)
        self.assertEqual((self.desk()["left"], self.desk()["running"], self.desk()["held"]), (FOCUS - 610, True, False))

    def test_a_pomodoro_stopped_or_changed_by_hand_is_left_alone(self):
        c = self.c
        c.perform("desk_pom_toggle")
        self.work(600)
        c.perform("desk_pom_toggle")
        c.perform("toggle_pause")
        c.perform("toggle_pause")
        self.assertFalse(self.desk()["running"])  # it stood still already
        c.perform("desk_pom_toggle")
        c.perform("toggle_pause")
        c.perform("desk_pom_reset")
        c.perform("toggle_pause")
        self.assertTrue(self.desk()["fresh"])
        c.perform("toggle_pause")
        c.perform("desk_pom_toggle")  # started during the pause, so it runs
        self.work(10)
        self.assertEqual((self.desk()["running"], self.desk()["left"]), (True, FOCUS - 10))

    def test_the_break_of_the_pomodoro_and_the_next_round_wait_for_the_pause_to_end(self):
        c, m = self.c, self.c.live
        self.to_break()
        self.tick(30)
        self.assertTrue(m.rest)
        left = self.desk()["left"]
        c.perform("toggle_pause")
        self.tick(BREAK)
        self.assertEqual((self.desk()["phase"], self.desk()["left"], m.rest), ("break", left, None))
        c.perform("toggle_pause")
        self.tick(left)
        self.assertTrue(c.desk.waiting)
        c.perform("toggle_pause")
        self.work(20)
        self.assertTrue(c.desk.waiting)
        c.perform("toggle_pause")
        self.work(7)
        self.assertEqual((self.desk()["phase"], self.desk()["running"]), ("focus", True))

    def test_a_focus_round_that_a_rest_had_stopped_does_not_go_on_during_the_pause(self):
        c = self.c
        c.perform("desk_pom_toggle")
        self.work(600)
        c.perform("start_rest")
        self.tick(5)
        c.perform("toggle_pause")
        c.perform("complete_rest", dict(elapsed=60))
        left = self.desk()["left"]
        self.work(100)
        self.assertEqual((self.desk()["left"], self.desk()["running"]), (left, False))
        c.perform("toggle_pause")
        self.work(10)
        self.assertEqual((self.desk()["left"], self.desk()["running"]), (left - 10, True))

    def test_working_through_the_break_is_no_rest_and_brings_no_second_reminder(self):
        c, m = self.c, self.c.live
        c.can_deliver = lambda exe: True
        m.c["pom_remind"] = "always"
        self.to_break()
        shown = sum(m.archive.today["hour_prompt"])
        before = m.u.streak
        for _ in range(BREAK - 1):
            self.work()
            self.assertIsNone(m.prompt)
        self.assertEqual(sum(m.archive.today["hour_prompt"]), shown)
        self.assertEqual(self.desk()["card"], "")  # it does not stay for the whole break
        self.assertGreaterEqual(m.u.streak, before + BREAK - 2)
        self.assertEqual(m.archive.today["effective"], 0)
        self.work(3)
        self.assertEqual((self.desk()["phase"], self.desk()["running"]), ("focus", True))

    def test_an_open_reminder_goes_when_the_break_comes(self):
        c, m = self.c, self.c.live
        m.c["pom_remind"] = "always"
        c.perform("desk_pom_toggle")
        for _ in range(FOCUS):
            self.work()
        self.assertIsNone(m.prompt)
        self.assertEqual(self.desk()["card"], "break")

    def test_back_for_a_moment_counts_what_there_was(self):
        c, m = self.c, self.c.live
        self.to_break()
        self.tick(100)
        self.work(6)
        self.assertIsNone(m.rest)
        self.assertEqual(m.last_break["seconds"], 100)
        self.assertTrue(c.desk.on_break)
        self.tick(20)
        self.assertEqual(m.pom_rest, "quiet")

    def test_locking_the_screen_is_rest(self):
        c, m = self.c, self.c.live
        self.to_break()
        self.tick(BREAK + 60, session=0)
        self.assertTrue(m.rest and c.desk.waiting)
        self.assertEqual(self.desk()["card"], "")
        self.work(8)
        self.assertEqual((m.archive.today["effective"], m.archive.today["interrupt"], m.archive.today["away_reset"]), (1, 0, 0))
        self.assertAlmostEqual(m.last_break["seconds"], BREAK + 60, delta=3)
        self.assertIsNotNone(c.desk.deadline)

    def test_sleeping_through_the_break(self):
        c, m = self.c, self.c.live
        self.to_break()
        self.work(3)
        self.work(gap=400)
        self.assertTrue(m.rest and c.desk.waiting)
        self.work(8)
        self.assertEqual(m.archive.today["effective"], 1)
        self.assertGreaterEqual(m.last_break["seconds"], 390)
        self.assertEqual(self.desk()["running"], True)

    def test_a_night_away_is_no_rest_of_eight_hours(self):
        for how in ("asleep", "locked", "idle"):
            with self.subTest(how=how):
                self.setUp()
                c, m = self.c, self.c.live
                self.to_break()
                self.tick(30)
                if how == "asleep":
                    self.tick(gap=8 * 3600)
                else:
                    self.tick(GONE_S + BREAK + 60, session=0 if how == "locked" else 1)
                self.assertIsNone(m.rest)
                self.assertLessEqual(m.archive.today["rest_s"], GONE_S + BREAK + 60)
                self.work(20)
                self.assertEqual((self.desk()["fresh"], self.desk()["running"]), (True, False))

    def test_skipping_both_ways(self):
        c, m = self.c, self.c.live
        self.to_break()
        c.perform("desk_pom_skip")
        self.assertEqual((self.desk()["phase"], self.desk()["running"], self.desk()["card"]), ("focus", True, ""))
        self.assertEqual(m.timing.buckets["pomodoro_end"]["ignore"], 1)
        self.work(60)
        c.perform("desk_pom_skip")
        self.assertTrue(c.desk.on_break and m.rest)
        self.assertEqual(c.desk.data["rounds"], 1)
        self.tick(90)
        c.perform("desk_pom_skip")
        self.assertIsNone(m.rest)
        self.assertEqual((m.last_break["seconds"], self.desk()["phase"]), (90, "focus"))

    def test_a_break_dropped_at_once_leaves_no_trace(self):
        c, m = self.c, self.c.live
        self.to_break()
        c.perform("start_rest")
        self.tick(5)
        c.perform("complete_rest")
        self.assertEqual((m.rest, m.archive.today["start"], m.archive.today["complete"]), (None, 0, 0))
        self.assertEqual((self.desk()["phase"], self.desk()["running"]), ("focus", True))

    def test_pausing_and_resetting_end_the_rest(self):
        c, m = self.c, self.c.live
        self.to_break()
        self.tick(80)
        c.perform("desk_pom_toggle")
        self.assertIsNone(m.rest)
        self.assertEqual((self.desk()["phase"], self.desk()["running"], self.desk()["left"]), ("break", False, BREAK - 80))
        self.tick(40)
        self.assertIsNone(m.rest)
        self.assertFalse(m.pom_hold)
        c.perform("start_rest")
        self.assertTrue(c.desk.on_break and m.rest)
        c.perform("desk_pom_reset")
        self.assertIsNone(m.rest)
        self.assertTrue(self.desk()["fresh"])

    def test_a_break_of_the_eyes_within_the_focus_only_holds_it(self):
        c, m = self.c, self.c.live
        c.perform("desk_pom_toggle")
        self.work(300)
        c.perform("start_rest")
        self.tick(60)
        self.assertEqual((m.pom_rest, self.desk()["running"]), ("", False))
        c.perform("complete_rest", dict(elapsed=60))
        self.work(2)
        self.assertTrue(self.desk()["running"])
        self.assertAlmostEqual(self.desk()["left"], FOCUS - 300, delta=3)

    def test_our_own_window_neither_ends_the_rest_nor_starts_the_round(self):
        c, m = self.c, self.c.live
        self.to_break()
        c.perform("start_rest")
        self.work(BREAK + 30, exe=OWN_EXE)
        self.assertTrue(m.rest and c.desk.waiting)
        c.perform("complete_rest")
        self.assertIsNone(m.rest)
        self.assertTrue(self.desk()["running"])

    def test_the_break_has_something_to_do_for_minutes(self):
        c, m = self.c, self.c.live
        for hour in (14, 23):
            m.u.now = m.u.now.replace(hour=hour)
            for name in ("短暂闭眼", "轻柔完整眨眼", "放松肩颈"):
                m.selected = name
                c.perform("desk_pom_skip")
                self.assertEqual(m.rest[2]["seconds"], BREAK)
                self.assertNotIn(m.rest[2]["name"], ("短暂闭眼", "轻柔完整眨眼"))
                c.perform("desk_pom_reset")

    def test_lengths_from_the_page(self):
        c = self.c
        c.perform("desk_pom_set", dict(minutes=50))
        c.perform("desk_pom_set", dict(minutes=10, phase="break"))
        d = self.desk()
        self.assertEqual((d["minutes"], d["break_minutes"], d["left"], d["fresh"]), (50, 10, 3000, True))


if __name__ == "__main__":
    unittest.main()
