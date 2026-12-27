"""What the camera's numbers do. No camera is opened here: the reports are made up."""
from datetime import datetime, timedelta
import json
import unittest
from unittest.mock import MagicMock

from eyecare.bridge import CAMERA_IDLE_OFF_S, OWN_EXE, HeadlessController
from eyecare.core.camera import AWAY_S, AppEyes, Camera, arc_minutes, border
from eyecare.core.engine import validate
from eyecare.core.inputs import Summary
from eyecare.core.live import defaults
from eyecare.core.vision import Frame
from eyecare.platforms import Availability, WindowInfo

CAL = dict(yaw=0, side=35, k=780, cm=60, black=47.9, white=81.9, level=1)


def look(**k):
    return dict(state="on", face=1, moving=0, blinks=0, eyes=1, cm=60, luma=90, room=None, side="main", dark=False) | k


def page(light):
    """A still page with some text, dark or bright all over."""
    return Frame(p10=light, median=light, p90=light, bright=light, saturation=0, tint=0, contrast=.4, text=.3, height=16, change=0, density=.1, cost=1, cluster=0, unchanged=0)


class Numbers(unittest.TestCase):
    def setUp(self):
        self.c = defaults() | dict(camera=True, camera_cal=CAL)
        self.cam, self.mono = Camera(), 100.

    def run_for(self, seconds, blink_every=0, active=False, **k):
        tips = []
        see = {n: k.pop(n) for n in ("page", "monitor", "dimmed", "glow", "text", "dpi") if n in k}
        for i in range(seconds):
            self.mono += 1
            self.cam.report(look(blinks=int(bool(blink_every) and i % blink_every == 0), **k), self.mono)
            self.cam.tick(self.c, self.mono, active=active, **see)
            tip = self.cam.next_tip()
            if tip:
                tips.append(tip["kind"])
        return tips

    def test_an_empty_chair_is_not_a_hidden_head(self):
        self.run_for(10)
        self.assertEqual(self.cam.presence, "here")
        self.run_for(AWAY_S - 1, face=0, cm=None)
        self.assertEqual(self.cam.presence, "here")
        self.run_for(1, face=0, cm=None)
        self.assertEqual(self.cam.presence, "away")
        self.run_for(30, face=0, moving=.2, cm=None)  # somebody walks past
        self.assertEqual(self.cam.presence, "away")
        self.run_for(1)  # one picture mistaken for a face
        self.run_for(1, face=0, cm=None)
        self.assertEqual(self.cam.presence, "away")
        self.run_for(2)
        self.assertEqual(self.cam.presence, "here")
        for sign in (dict(active=True), dict(moving=.1)):
            self.run_for(2)
            self.run_for(60, face=0, cm=None, **sign)
            self.assertEqual(self.cam.presence, "head", sign)

    def test_a_covered_lens_or_no_face_ever_proves_nothing(self):
        self.run_for(200, face=0, cm=None)
        self.assertEqual(self.cam.presence, "")
        self.run_for(10)
        self.run_for(200, face=0, cm=None, luma=0)
        self.assertEqual(self.cam.presence, "")

    def test_it_moves_the_reminder_both_ways_and_only_with_what_it_saw(self):
        self.assertEqual(self.cam.load()[0], 0)
        self.run_for(200, blink_every=3, room=60, page=.3)
        weight, calm = self.cam.load()
        self.assertGreater(weight, .3)
        self.assertLessEqual(weight, .4)
        self.assertLess(calm, .1)
        self.run_for(300, blink_every=20, cm=38, room=15, page=.8)
        self.assertGreater(self.cam.load()[1], .6)
        self.assertEqual(set(self.cam.why()), {"眨眼偏少", "越坐越近", "房间比屏幕暗很多"})
        self.cam.tick(self.c, self.mono + 30, active=True)  # the window died
        self.assertEqual((self.cam.load()[0], self.cam.state, self.cam.presence), (0, "off", ""))

    def test_the_distance_is_measured_against_the_calibration(self):
        def near(cal, cm, seconds=20):
            self.cam.clear()
            self.c["camera_cal"] = cal
            self.run_for(seconds, cm=cm)
            return self.cam.parts["near"]
        far = CAL | dict(cm=85)
        self.assertAlmostEqual(near(far, 85), .5)
        self.assertAlmostEqual(near(far, 73), .75, delta=.01)
        self.assertEqual((near(far, 60), near(far, 110)), (1, 0))
        self.assertGreater(near(far, 70), near(CAL, 70))
        for cal in (CAL | dict(cm=45), CAL | dict(cm=36)):  # always this near is not at ease
            self.assertAlmostEqual(near(cal, 45), .75, delta=.01)
            self.assertEqual(near(cal, 39), 1)
        self.assertAlmostEqual(near({}, 56), .5)
        self.assertEqual((near({}, 40), near({}, 72)), (1, 0))

    def test_coming_nearer_counts_once(self):
        for cal, want in ((CAL | dict(cm=60), .5), ({}, 1)):  # calibrated: 60 is usual, however far back the round began
            self.cam.clear()
            self.c["camera_cal"] = cal
            self.run_for(260, cm=75)
            self.run_for(100, cm=60)
            self.assertAlmostEqual(self.cam.closer, .2)
            self.assertAlmostEqual(self.cam.parts["near"], want, delta=.01)

    def test_how_far_each_sign_moves_the_pace(self):
        def pace(**parts):
            self.cam.parts = dict(blink=.5, near=.5, light=.5) | parts
            weight, rate = self.cam.load()
            return weight * rate
        for sign, most in (("blink", .112), ("near", .106), ("light", .062)):
            self.assertAlmostEqual(pace(**{sign: 1}) - pace(), most, delta=.001)
            self.assertAlmostEqual(pace() - pace(**{sign: 0}), most, delta=.001)

    def test_blinks_between_two_ticks_are_all_counted(self):
        for i in range(100):
            self.mono += 1
            self.cam.report(look(blinks=1, eyes=.5), self.mono)
            self.cam.report(look(eyes=.5), self.mono)
            self.cam.tick(self.c, self.mono, active=True)
            self.cam.tick(self.c, self.mono, active=True)  # and none twice
        self.assertAlmostEqual(self.cam.rate, 60)

    def test_room_light_leaves_out_what_the_screen_adds(self):
        self.run_for(3, room=47.9 + 34 * .9, page=.9, monitor=1)
        self.assertGreater(self.cam.room, .9)
        self.assertFalse(self.cam.dark)
        self.cam.clear()
        self.run_for(8, room=8.5 + 34 * .9, page=.9, monitor=1)
        self.assertLess(self.cam.room, .1)
        self.assertTrue(self.cam.dark)
        self.cam.clear()
        self.c["camera_cal"] = {}
        self.run_for(8, room=8, dark=True)  # not calibrated: only that the lamp went out is known
        self.assertEqual((self.cam.room, self.cam.dark), (None, True))

    def test_a_face_lit_by_the_screen_is_no_other_room(self):
        # Max, 2026-12-26, with his numbers: the light of a dim room seemed to change with what the two screens showed
        self.c["camera_cal"] = CAL | dict(black=72.5, white=90.8, level=.95)
        for lit in (.4, .7, 1.4):  # how much of the screens' light the face really gets, against what is reckoned
            self.cam.clear()
            seen = set()
            for glow in (.9, .1, .5, .9, .3, .1, .9) * 3:
                self.run_for(3, room=30 + 18.3 * lit * glow / .95, glow=glow, monitor=.95)
                seen.add(self.cam.room)
            self.assertEqual(len(seen), 1, (lit, seen))
            now = self.cam.room
            self.run_for(1, room=30 + 18.3 * lit * .9, glow=.1, monitor=.95)  # the other screen turned white a moment ago, nobody told yet
            self.run_for(1, room=None, glow=.9, monitor=.95)
            self.assertEqual(self.cam.room, now)
            self.run_for(1, room=6 + 18.3 * lit * .9, glow=.9, monitor=.95)  # but a lamp that goes out is seen in the first reading
            self.assertLess(self.cam.room, .25)

    def test_the_numbers_of_an_evening_are_one_lit_room(self):
        # (mean of the picture, light of the screens) as noted on 2026-12-26 from 20:33 to 21:13, about once a minute
        noted = [(59.9, .30), (58.7, .63), (56.1, .63), (53.2, .61), (46.9, .59), (49.6, .59), (48.7, .59), (51., .6), (42.3, .59), (43.2, .59), (42.6, .5),
                 (36.1, .49), (30.6, .5), (53.3, .54), (52.3, .58), (50.6, .58), (33., .27), (26.3, .27), (49.1, .56), (36.4, .56), (35.2, .46), (33.1, .46),
                 (32.8, .46), (30.2, .46), (39.9, .46), (32.5, .46), (40.8, .46), (50.7, .55), (38.4, .6), (49., .6), (40.9, .61), (42., .63), (36.3, .53),
                 (34.2, .54), (48.1, .54), (45.1, .6), (35.8, .6), (36.6, .6)]
        self.c["camera_cal"] = CAL | dict(black=72.5, white=90.8, level=.95)
        for raw, glow in noted:
            self.run_for(1, room=raw, glow=glow, monitor=.95)
            self.assertEqual(self.cam.room, 1, (raw, glow))
        self.run_for(2, room=5 + 8, glow=.5, monitor=.95)
        self.assertLess(self.cam.room, .1)

    def test_calibrated_by_day_an_evening_with_lamps_is_not_a_dark_room(self):
        self.c["camera_cal"] = CAL | dict(black=190, white=225)
        self.run_for(5, room=200)
        self.assertGreater(self.cam.room, .9)
        self.run_for(8, room=62)  # the lamps and the screen, as measured at night
        self.assertGreater(self.cam.room, .3)
        self.assertFalse(self.cam.dark)
        self.run_for(12, room=8)
        self.assertTrue(self.cam.dark)

    def test_a_camera_too_slow_for_blinks_says_nothing_about_them(self):
        self.run_for(200, blink_every=5)
        self.run_for(400, eyes=0, slow=True, active=False)  # in front of a film in a dim room, not a move
        self.assertEqual(self.cam.presence, "here")
        self.assertIsNone(self.cam.rate)
        self.assertNotIn("blink", self.cam.parts)
        self.assertTrue(self.cam.snapshot()["slow"])
        self.run_for(120, blink_every=5)
        self.assertFalse(self.cam.snapshot()["slow"])
        self.assertAlmostEqual(self.cam.rate, 12, delta=1)

    def test_small_text_is_named_instead_of_the_distance(self):
        self.assertAlmostEqual(arc_minutes(13, 109, 60), 17.4, delta=.2)
        self.assertEqual(self.run_for(60, cm=42, text=13, dpi=109), ["font"])
        self.setUp()
        self.assertEqual(self.run_for(60, cm=42, text=30, dpi=109), ["near"])
        self.setUp()
        self.setUp()
        self.assertEqual(self.run_for(200, cm=42, text=13, dpi=109), ["font", "near"])  # said once, then the distance itself
        self.setUp()
        self.assertEqual(self.run_for(600, cm=58, text=13, dpi=109), [])  # small, but nobody leans in

    def test_tips_are_rare_and_can_be_switched_off(self):
        self.assertEqual(self.run_for(1500, cm=40), ["near"] * 3)
        self.assertEqual(self.run_for(100, face=0, moving=.1, cm=None), ["head"])
        self.setUp()
        self.c["camera_tips"] = False
        self.assertEqual(self.run_for(300, cm=40), [])
        self.setUp()
        self.assertEqual(self.run_for(300, room=10, page=.9), ["lamp"])
        self.setUp()
        self.assertEqual(self.run_for(90, room=5, page=.3, monitor=.95, dimmed=.25), ["lamp"])  # darkened by us, on a dark page

    def test_a_flickering_empty_chair_is_still_empty(self):
        self.run_for(10)
        for i in range(60):
            self.run_for(1, face=0, cm=None, moving=.05 if i % 8 == 0 else 0)
        self.assertEqual(self.cam.presence, "away")

    def test_whatever_moves_in_an_empty_room_cannot_keep_the_clock_running(self):
        self.run_for(10)
        self.run_for(80, face=0, cm=None, moving=.3)  # a video lighting the wall, a curtain, a cat
        self.assertEqual((self.cam.presence, self.cam.away_s), ("away", 80))
        self.run_for(2)
        self.assertEqual((self.cam.gap["why"], self.cam.gap["seconds"]), ("away", 81))
        self.run_for(200, face=0, cm=None, active=True)  # typing is being there
        self.assertEqual(self.cam.presence, "head")
        self.run_for(2)
        self.assertEqual(self.cam.gap["why"], "hands")
        self.run_for(40, face=0, cm=None, moving=.3)
        self.run_for(2)
        self.assertEqual(self.cam.gap["why"], "moving")

    def test_a_chair_taken_for_a_face_does_not_blink(self):
        self.run_for(200, blink_every=5)
        self.run_for(100)
        self.assertEqual(self.cam.presence, "away")
        self.run_for(4, blink_every=2)
        self.assertEqual(self.cam.presence, "here")
        self.run_for(100, active=True)  # hardly blinking, but at work
        self.assertEqual(self.cam.presence, "here")
        self.setUp()
        self.run_for(400, eyes=.2)  # lids that cannot be read prove nothing
        self.assertEqual(self.cam.presence, "here")

    def look_down(self, seconds, person=True, **k):
        for i in range(seconds):  # looked for every other second
            self.run_for(1, person=person if i % 2 == 0 else None, **k)

    def test_a_bent_head_at_another_computer_is_not_an_empty_chair(self):
        self.run_for(200, blink_every=5)
        self.look_down(300)  # the face is found, its lids read as shut
        self.assertEqual(self.cam.presence, "here")
        self.look_down(300, face=0, cm=None)  # and here it is lost
        self.assertEqual((self.cam.presence, self.cam.away_s), ("body", 0))
        self.look_down(8, person=False, face=0, cm=None)  # a few looks that miss
        self.assertEqual(self.cam.presence, "body")
        self.run_for(2)
        self.assertEqual(self.cam.gap["why"], "body")
        self.assertNotIn("head", self.cam.said)

    def test_nobody_found_is_nobody_there(self):
        self.run_for(200, blink_every=5)
        self.look_down(100, person=False)  # a chair taken for a face
        self.assertEqual(self.cam.presence, "away")
        self.setUp()
        self.run_for(10)
        self.look_down(AWAY_S, person=False, face=0, cm=None)
        self.assertEqual(self.cam.presence, "away")
        self.look_down(2, face=0, cm=None)  # one mistake
        self.look_down(4, person=False, face=0, cm=None)
        self.assertEqual(self.cam.presence, "away")
        self.look_down(6, face=0, cm=None)  # sits down with the head bent at once
        self.assertEqual(self.cam.presence, "body")

    def test_a_lamp_counts_at_once_in_both_directions(self):
        self.run_for(20, room=60, page=.3)
        self.run_for(7, room=2, page=.3)
        self.assertTrue(self.cam.dark)
        self.run_for(3, room=60, page=.3)
        self.assertFalse(self.cam.dark)
        self.assertGreater(self.cam.room, .9)

    def test_a_tilted_screen_is_not_somebody_leaving(self):
        for before in (0, 2):  # the shift comes with the last look at the face, or a little earlier
            self.setUp()
            self.run_for(10)
            self.run_for(1, pan=True)
            self.run_for(before)
            self.run_for(300, face=0, cm=None)
            self.assertEqual((self.cam.presence, self.cam.away_s), ("head", 0))
            self.run_for(3)
            self.run_for(AWAY_S, face=0, cm=None)  # sits right again, and leaves later
            self.assertEqual(self.cam.presence, "away")
        self.setUp()
        self.run_for(10)
        self.run_for(1, pan=True)
        self.run_for(30)  # tilted, face still in view
        self.run_for(AWAY_S, face=0, cm=None)
        self.assertEqual(self.cam.presence, "away")

    def test_nonsense_in_a_report_is_not_seen(self):
        for bad in (None, [], dict(state="on", face="x", cm=float("nan"), blinks=-3, room=1e9, side=7), dict(state=4)):
            self.cam.report(bad, self.mono)
            self.cam.tick(self.c, self.mono, active=False)
        self.assertEqual(self.cam.presence, "")


class PerApp(unittest.TestCase):
    def test_hardest_first(self):
        eyes = AppEyes()
        for i in range(700):
            eyes.add("code.exe", int(i % 12 == 0), 1, 50)
            eyes.add("chat.exe", int(i % 4 == 0), 1, 62)
        eyes.add("once.exe", 0, 1, 60)
        table = AppEyes(json.loads(json.dumps(eyes.rows))).table()
        code, chat = table["rows"]
        self.assertEqual((code["app"], chat["app"]), ("code.exe", "chat.exe"))
        self.assertEqual((code["rate"], code["cm"], code["minutes"]), (5, 50, 12))
        self.assertEqual((table["rate"], table["cm"]), (10, 56))
        self.assertTrue(.4 < code["less"] < .6 and .1 < code["near"] < .12)
        self.assertTrue(-.6 < chat["less"] < -.4 and -.12 < chat["near"] < -.1)
        self.assertEqual(AppEyes().table(), dict(rows=[], rate=None, cm=None))
        self.assertEqual(AppEyes(dict(a=[1, 2], b="x")).rows, {})


class InTheApp(unittest.TestCase):
    def setUp(self):
        self.c = HeadlessController(testing=True)
        b = self.c.backend = MagicMock(BROWSERS=set())
        b.foreground_id.return_value = 7
        b.foreground_exe.return_value = "code.exe"
        b.snapshot.return_value = WindowInfo(7, False, False, 96, 109)
        b.running_apps.return_value = set()
        self.c.backlight = self.c.game_process = self.c.dimmer = None
        self.c._allowed_shell = lambda: Availability.AVAILABLE
        self.now = datetime(2026, 12, 23, 14)
        self.c.live.u.now = self.now
        self.set(camera=True, camera_cal=CAL)

    def set(self, **k):
        self.assertTrue(self.c.perform("save_config", dict(config=k))["ok"])

    def seconds(self, n, exe="code.exe", hands=True, rep=None, session=1):
        for _ in range(n):
            self.now += timedelta(seconds=1)
            if rep is not None:
                self.c.camera_report(look(**rep))
            s = Summary(releases=int(hands), valid=1, session=session)
            self.c.sample((self.now, exe, exe, s, -1, -1))

    def test_off_by_default_and_nothing_is_kept(self):
        self.assertFalse(defaults()["camera"] or defaults()["camera_apps"])
        self.seconds(200, rep=dict(cm=41, blinks=0))
        self.assertTrue(self.c.live.u.camera_s)
        kept = json.dumps(self.c.live.snapshot())
        self.assertNotIn("camera", kept)
        self.set(camera=False)
        self.seconds(2, rep={})
        self.assertEqual((self.c.camera_report({})["run"], self.c.camera.presence), (False, ""))

    def test_the_records_are_the_same_with_and_without(self):
        self.seconds(300, rep=dict(cm=38))
        hours = sum(self.c.live.archive.today["hours"])
        self.setUp()
        self.set(camera=False)
        self.seconds(300)
        self.assertAlmostEqual(hours, sum(self.c.live.archive.today["hours"]), delta=.01)

    def test_leaving_stops_the_clock_and_coming_back_is_asked_about(self):
        self.seconds(400, rep={})
        used = self.c.live.u.streak
        self.seconds(AWAY_S + 120, hands=False, rep=dict(face=0, cm=None))
        self.assertLessEqual(self.c.live.u.streak - used, AWAY_S)
        self.assertTrue(self.c.live.u.idle_paused)
        self.seconds(2, rep={})
        asked = self.c.state_snapshot()["live"]["pending_return"]
        self.assertTrue(asked["seen"])
        self.assertAlmostEqual(asked["seconds"], AWAY_S + 120, delta=3)
        self.c.perform("confirm_return", dict(rested=True))
        self.assertLess(self.c.live.u.streak, 3)

    def test_minutes_at_another_computer_are_not_an_absence(self):
        self.seconds(200, rep=dict(blinks=1))
        used = self.c.live.u.streak
        self.c.signals.still = 500
        for face in (1, 0):
            self.seconds(300, hands=False, rep=dict(face=face, cm=None, person=True))
        self.seconds(3, rep={})
        self.assertIsNone(self.c.state_snapshot()["live"]["pending_return"])
        self.assertGreater(self.c.live.u.streak - used, 590)

    def test_leaving_our_own_window_open_with_something_moving(self):
        self.seconds(100, exe=OWN_EXE, rep={})
        self.seconds(150, exe=OWN_EXE, hands=False, rep=dict(face=0, cm=None, moving=.2))
        self.assertLess(self.c.live.u.streak, 180)
        self.seconds(3, exe=OWN_EXE, rep={})
        self.assertAlmostEqual(self.c.state_snapshot()["live"]["pending_return"]["seconds"], 150, delta=4)
        self.assertEqual(self.c.state_snapshot()["camera"]["gap"]["why"], "away")

    def test_reading_without_a_move_goes_on_counting(self):
        self.c.signals.still = 500
        self.seconds(5, hands=False, rep={})
        self.assertFalse(self.c.live.u.idle_paused)

    def test_closed_during_rest_pause_and_lock_and_for_single_apps(self):
        self.seconds(3, rep={})
        self.assertTrue(self.c.camera_report(look())["run"])
        self.c.perform("start_rest")
        self.seconds(2)
        self.assertEqual(self.c.camera_report(look())["why"], "rest")
        self.c.perform("complete_rest")
        self.c.perform("toggle_pause")
        self.seconds(2)
        self.assertEqual(self.c.camera_report(look())["why"], "paused")
        self.c.perform("toggle_pause")
        self.seconds(2, session=0)
        self.assertEqual(self.c.camera_report(look())["why"], "locked")
        self.c.perform("set_app_off", dict(app="zoom.exe", off=["camera"]))
        self.c.backend.running_apps.return_value = {"zoom.exe"}
        self.seconds(2)
        self.assertTrue(self.c.camera_report(look())["run"])  # runs behind, only the front one matters
        self.seconds(1, exe="zoom.exe")
        self.assertEqual(self.c.camera_report(look())["why"], "app")
        self.c.perform("set_app_off", dict(app="zoom.exe", off=["camera_open"]))
        self.seconds(3)
        self.assertEqual(self.c.camera_report(look())["why"], "app")
        self.c.backend.running_apps.return_value = set()
        self.seconds(3)
        self.assertTrue(self.c.camera_report(look())["run"])

    def test_sums_per_app_only_when_asked_for(self):
        self.seconds(20, rep=dict(blinks=1))
        self.assertEqual(self.c.app_eyes.rows, {})
        self.set(camera_apps=True)
        self.seconds(20, rep=dict(blinks=1))
        self.seconds(5, exe=OWN_EXE, rep=dict(blinks=1))
        self.assertEqual({k: v[0] for k, v in self.c.app_eyes.rows.items()}, {"code.exe": 20})
        self.assertEqual(self.c.state_snapshot()["camera"]["apps"], dict(rows=[], rate=None, cm=None))
        self.c.perform("camera_apps_clear")
        self.assertEqual(self.c.app_eyes.rows, {})
        self.seconds(5, rep={})
        self.set(camera_apps=False)
        self.assertEqual(self.c.app_eyes.rows, {})

    def two_screens(self, front=None, other=None, exe="player.exe", primary=True):
        """Screen 7 is worked on, window 9 is on the other one. Returns what the sampler of the other screen was told."""
        def screen(c, beside=False):
            self.opened += [beside]
            m = MagicMock(owner=9 if beside else 7)
            m.running.return_value = True
            m.sample.side_effect = lambda *_: (self.now.timestamp(), *((other, "") if beside else (front, "")))
            return m
        self.opened = []
        b = self.c.backend
        b.capture_stopped.return_value = False
        b.Monitor.side_effect = screen
        b.owner_of.return_value = (exe, 96)
        b.snapshot.return_value = WindowInfo(7, False, False, 96, 109, primary)
        self.set(capture_authorized=True)
        self.c.capture_requested = True

    def test_the_screen_that_is_looked_at_is_the_one_that_counts(self):
        dark, bright = page(.1), page(.9)
        self.two_screens(dark, bright)
        self.seconds(20, hands=False, rep=dict(side="main"))
        self.assertEqual(self.opened, [False])
        low = self.c.signals.rates["bright"]
        self.assertAlmostEqual(self.c._in_view()[1].bright, .1)
        self.seconds(20, hands=False, rep=dict(side="both"))
        self.assertEqual(self.opened, [False, True])
        self.assertAlmostEqual(self.c._in_view()[1].bright, .5)
        middle = self.c._in_view()[0]["bright"]
        self.assertEqual(self.c.last_app, "code.exe")  # the named activity stays with the window in use
        self.seconds(20, hands=False, rep=dict(side="second"))
        high = self.c._in_view()[0]["bright"]
        self.assertAlmostEqual(middle, (low + high) / 2, delta=.01)
        self.assertGreater(high, 3 * low)
        self.assertEqual((self.c.last_app, self.c.last_scene_card["source"]), ("player.exe", "副屏"))
        self.assertEqual(self.c.live.scenes.key, (9, "player.exe"))
        self.seconds(30, hands=False, rep=dict(side="main"))
        self.assertIsNone(self.c.aside_monitor)
        self.assertAlmostEqual(self.c._in_view()[1].bright, .1)

    def test_the_screen_the_hands_are_at_work_on_is_the_one_that_counts(self):
        """Looking at the edge of a wide main screen turns the head as far as the screen beside it does."""
        self.two_screens(page(.95), page(.01))
        at = lambda primary, pointer: setattr(self.c.backend.snapshot, "return_value", WindowInfo(7, False, False, 96, 109, primary, pointer, .7))
        bright = lambda: self.c._in_view()[1].bright
        at(True, True)
        self.seconds(30, rep=dict(side="second"))  # typing
        self.assertEqual((bright(), self.c.camera.side, self.opened), (.95, "main", [False]))
        self.assertEqual(self.c.camera_report(look())["border"], (.7, .12))
        self.seconds(9, hands=False, rep=dict(side="second"))
        self.assertEqual(bright(), .95)
        self.seconds(5, hands=False, rep=dict(side="second"))  # hands off, eyes over there
        self.assertEqual(bright(), .01)
        self.seconds(2, rep=dict(side="second"))
        self.assertEqual(bright(), .95)
        self.seconds(5, rep=dict(side="both"))
        self.assertAlmostEqual(bright(), .48)
        self.use = Summary(0, 0, 20, 1, 1)  # the mouse moves on the other screen, the window in front stays
        at(True, False)
        for _ in range(5):
            self.now += timedelta(seconds=1)
            self.c.camera_report(look(side="main"))
            self.c.sample((self.now, "code.exe", "code.exe", self.use, -1, -1))
        self.assertEqual((bright(), self.c.camera.side), (.01, "second"))

    def test_the_window_in_use_may_be_on_the_second_screen(self):
        self.two_screens(page(.1), page(.9), primary=False)
        self.seconds(20, hands=False, rep=dict(side="second"))
        self.assertEqual(self.opened, [False])
        self.seconds(20, hands=False, rep=dict(side="main"))
        self.assertAlmostEqual(self.c._in_view()[1].bright, .9)

    def test_an_app_that_is_not_to_be_watched_is_not_on_the_other_screen_either(self):
        self.two_screens(page(.1), page(.9))
        self.c.perform("set_app_off", dict(app="player.exe", off=["watch"]))
        self.seconds(20, hands=False, rep=dict(side="second"))
        self.assertEqual(self.c._in_view(), ({}, None))
        self.assertEqual(self.c.last_scene_card["title"], "在看副屏")
        self.assertFalse(self.c.last_scene_card["can_correct"])

    def test_the_other_screen_stays_closed_without_camera_calibration_or_capture(self):
        for change in (lambda: self.set(camera=False), lambda: self.set(camera_cal={k: v for k, v in CAL.items() if k != "side"}),
                       lambda: setattr(self.c, "capture_requested", False)):
            self.setUp()
            self.two_screens(page(.1), page(.9))
            change()
            self.seconds(20, hands=False, rep=dict(side="second"))
            self.assertNotIn(True, self.opened)
        self.setUp()
        self.two_screens(page(.1), page(.9))
        self.seconds(5, hands=False, rep=dict(side="second"))
        self.assertIsNotNone(self.c.aside_monitor)
        self.c.perform("start_rest")
        self.seconds(2)
        self.assertIsNone(self.c.aside_monitor)

    def test_the_own_window_in_front_changes_nothing_about_being_seen(self):
        self.seconds(400, exe=OWN_EXE, rep={})
        self.seconds(90, exe=OWN_EXE, hands=False, rep=dict(face=0, cm=None))
        self.assertEqual(self.c.camera.presence, "away")
        self.assertTrue(self.c.live.u.idle_paused)
        self.seconds(2, exe=OWN_EXE, rep={})
        self.assertTrue(self.c.live.pending_return["seen"])
        self.c.perform("confirm_return", dict(rested=True))
        self.seconds(40, exe=OWN_EXE, rep=dict(cm=38))
        self.assertEqual(self.c.camera.said.keys(), {"near"})

    def test_the_last_look_at_the_other_screen_can_be_read_afterwards(self):
        self.two_screens(page(.1), page(.9))
        self.seconds(30, exe=OWN_EXE, hands=False, rep=dict(side="second"))
        self.assertAlmostEqual(self.c._in_view()[1].bright, .9)
        self.seconds(5, exe=OWN_EXE, hands=False, rep=dict(side="main"))
        seen = self.c._aside_card()
        self.assertFalse(seen["now"])
        self.assertGreater(seen["seconds"], 20)

    def test_the_camera_can_wait_for_a_yes_at_every_start(self):
        self.set(camera_auto=False)
        self.assertEqual(self.c.camera_report(look())["run"], True)  # changed now, so it counts from the next start
        self.c.camera_answer = "ask"
        self.seconds(2)
        self.assertFalse(self.c.camera_report(look())["run"])
        self.c.perform("camera_answer", dict(open=False))
        self.assertEqual(self.c.state_snapshot()["camera"]["hold"], "no")
        self.c.perform("camera_answer", dict(open=True))
        self.seconds(1)
        self.assertTrue(self.c.camera_report(look())["run"])

    def test_every_camera_has_its_own_calibration_and_is_asked_about_once(self):
        def tips(n, **k):
            seen = []
            for _ in range(n):
                self.seconds(1, rep=k)
                tip = self.c.state_snapshot()["camera"]["tip"]
                if tip and tip["kind"] not in seen:
                    seen.append(tip["kind"])
            return seen
        self.assertEqual(tips(90, lens=7), [])  # calibrated before cameras were told apart
        self.assertEqual(self.c.live.c["camera_cal"], CAL | dict(lens=7))
        self.assertEqual(tips(90, lens=8), ["lens"])
        self.assertNotIn("k", self.c.live.c["camera_cal"])
        self.assertEqual(self.c.state_snapshot()["camera"]["usual"], None)
        self.assertEqual(tips(90, lens=7), [])
        self.assertEqual(self.c.live.c["camera_cal"], CAL | dict(lens=7))
        self.assertEqual(tips(90, lens=8), [])
        validate(self.c.live.c)
        self.set(camera_cal={}, camera_cals={})
        self.assertEqual(tips(90, lens=9), ["cal"])
        self.assertEqual(tips(90, lens=9), [])
        for bad in ("x", -1, True, 2**40):
            self.c.camera_report(look(lens=bad))
        self.assertEqual(self.c.live.c["camera_cal"]["lens"], 9)

    def test_the_edge_of_the_main_screen_can_be_calibrated(self):
        cal = CAL | dict(yaw=-4.6, side=25.8)
        self.assertEqual(border(cal, []), (.5, .2))
        self.assertEqual(border(cal, [], .7), (.7, .12))
        at, slack = border(cal, [[0, 32, 9], [-4.6, 25.8, 12.2]], .7)
        edge = (12.2 + 4.6) / 30.4
        self.assertTrue(edge < at - slack < at < .75)
        self.assertEqual(border(cal | dict(side=30), [[-4.6, 25.8, 12.2]], .7), (.7, .12))  # calibrated anew since
        self.assertEqual(border(dict(k=800), [[-4.6, 25.8, 12.2]], .7), (.7, .12))
        self.set(camera_cal=cal, camera_edges=[[-4.6, 25.8, 12.2]])
        self.assertEqual(self.c.camera_report(look())["border"], (at, slack))
        self.assertEqual(self.c.state_snapshot()["camera"]["beside"], "")

    def test_mac_closes_camera_after_five_minutes_away_without_losing_absence(self):
        # Test with idle_pause_s=0 so away state depends purely on camera presence (strictest test).
        self.c.mac_camera_sleep = True
        self.set(idle_pause_s=0)
        self.seconds(400, rep={})
        used = self.c.live.u.streak

        # Become away and stay idle for 1 s short of 5 minutes: camera must still be running.
        self.seconds(AWAY_S + CAMERA_IDLE_OFF_S - 2, hands=False, rep=dict(face=0, cm=None))
        self.assertEqual(self.c.camera.presence, "away")
        self.assertTrue(self.c.camera_report(look(face=0, cm=None))["run"])
        self.assertEqual(self.c.state_snapshot()["camera"]["hold"], "")
        self.assertIsNone(self.c.state_snapshot()["live"]["pending_return"])

        # One more second completes 5 consecutive minutes away + idle -> camera temporarily closes with hold="idle".
        self.seconds(1, hands=False, rep=dict(face=0, cm=None))
        reply = self.c.camera_report(look(face=0, cm=None))
        self.assertFalse(reply["run"])
        self.assertEqual(reply["why"], "idle")
        snap = self.c.state_snapshot()
        self.assertEqual(snap["camera"]["hold"], "idle")
        self.assertEqual(snap["camera"]["presence"], "away")
        self.assertTrue(self.c.live.u.idle_paused)
        self.assertIsNone(snap["live"]["pending_return"])

        # Stay away and idle for 120 more seconds with NO camera reports at all:
        # must remain away, timer stays paused, and no premature return prompt appears.
        paused_streak = self.c.live.u.streak
        self.seconds(120, hands=False, rep=None)
        snap = self.c.state_snapshot()
        self.assertEqual(snap["camera"]["hold"], "idle")
        self.assertEqual(snap["camera"]["presence"], "away")
        self.assertEqual(self.c.live.u.streak, paused_streak)
        self.assertIsNone(snap["live"]["pending_return"])

        # Keyboard/mouse activity immediately reopens the camera and asks "回到电脑" ONCE with total away duration.
        self.seconds(1, hands=True, rep=None)
        self.assertTrue(self.c.camera_report(look())["run"])
        self.assertEqual(self.c.state_snapshot()["camera"]["hold"], "")
        asked = self.c.state_snapshot()["live"]["pending_return"]
        self.assertIsNotNone(asked)
        self.assertTrue(asked["seen"])
        self.assertAlmostEqual(asked["seconds"], AWAY_S + CAMERA_IDLE_OFF_S + 120, delta=4)
        self.assertLessEqual(paused_streak - used, AWAY_S + 1)

        # Confirming return and resuming face reports must not trigger a duplicate return prompt.
        self.c.perform("confirm_return", dict(rested=True))
        self.seconds(5, hands=True, rep={})
        self.assertIsNone(self.c.state_snapshot()["live"]["pending_return"])

        # Non-Mac (Windows) must not enter "idle" sleep hold.
        self.setUp()
        self.c.mac_camera_sleep = False
        self.seconds(100, rep={})
        self.seconds(AWAY_S + CAMERA_IDLE_OFF_S + 30, hands=False, rep=dict(face=0, cm=None))
        self.assertTrue(self.c.camera_report(look(face=0, cm=None))["run"])
        self.assertEqual(self.c.state_snapshot()["camera"]["hold"], "")

    def test_bad_settings_are_refused(self):
        for bad in (dict(near_cm=5), dict(camera="yes"), dict(camera_cal=dict(k=-1)), dict(camera_cal=dict(face="x")), dict(camera_cals=dict(a=CAL)), dict(camera_cals={"7": dict(k=-1)}), dict(camera_edges=[[1, 2]]), dict(camera_edges=[[0, 30, 200]])):
            with self.assertRaises(ValueError, msg=bad):
                self.c.perform("save_config", dict(config=bad))


if __name__ == "__main__":
    unittest.main()
