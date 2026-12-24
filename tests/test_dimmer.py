"""Dimming the screen: what is wanted, how slowly it comes, and who may not be touched. The real matrix is never set."""
from datetime import datetime, timedelta
import sys
import time
import unittest

from eyecare.bridge import HeadlessController
from eyecare.core.dimmer import DIM_MAX, Dimming, wanted
from eyecare.core.engine import validate
from eyecare.core.inputs import Summary
from eyecare.core.live import defaults, upgrade
from eyecare.platforms import Availability
if sys.platform == "win32":
    from eyecare.platforms.windows.dimmer import Dimmer, _matrix

SEEN = dict(night=True, dark=True, load=1.3, monitor=.9)


def run(d, c, seconds, **kw):
    return [d.tick(c, **SEEN | kw) for _ in range(seconds)]


class Wanted(unittest.TestCase):
    def need(self, **kw):
        return wanted(**dict(night=False, dark=False, load=0., page=.9, monitor=.9) | kw)[0]

    def test_evening_and_tiredness_add_up(self):
        self.assertEqual(self.need(), 0)
        self.assertEqual(self.need(load=.6), 0)
        self.assertLess(self.need(dark=True), self.need(night=True))
        self.assertLess(self.need(night=True), self.need(night=True, load=1.1))
        self.assertEqual(self.need(night=True, load=2), 1)

    def test_dark_pages_and_dim_monitors_need_less(self):
        self.assertLess(self.need(night=True, page=.1), .6 * self.need(night=True))
        self.assertLess(self.need(night=True, monitor=.1), .5 * self.need(night=True))

    def test_a_measured_room_counts_for_more_than_the_clock(self):
        self.assertLess(self.need(night=True, room=1), .4 * self.need(night=True))
        steps = [self.need(dark=True, room=r / 10) for r in range(11)]
        self.assertEqual(steps, sorted(steps, reverse=True))

    def test_without_a_lamp_it_goes_all_the_way(self):
        for page in (None, .05, .9):  # not measured, a dark page, a white one
            for load in (0, .8, 2):
                for clock in ({}, dict(dark=True), dict(night=True)):
                    for room in (0, .1, .2):
                        self.assertEqual(self.need(page=page, load=load, room=room, monitor=.76, **clock), 1)

    def test_eyes_move_it_both_ways(self):
        self.assertGreater(self.need(load=.9, eyes=1), self.need(load=.9))
        self.assertLess(self.need(load=.9, eyes=.3), self.need(load=.9))


class Following(unittest.TestCase):
    def setUp(self):
        self.c = defaults() | dict(auto_dim=True, dim_max=DIM_MAX)
        self.d = Dimming()

    def test_comes_slowly_and_stops_at_the_limit(self):
        steps = run(self.d, self.c, 300, page=1.)
        self.assertLessEqual(max(b - a for a, b in zip([0] + steps, steps)), .0041)
        self.assertAlmostEqual(steps[-1], DIM_MAX / 100)
        self.assertEqual((self.d.state, self.d.why), ("on", ["night", "tired"]))
        self.assertAlmostEqual(run(self.d, self.c | dict(dim_max=10), 60, page=1.)[-1], .1)

    def test_gives_way_at_once_and_comes_back_soon(self):
        run(self.d, self.c, 300, page=1.)
        self.assertEqual(run(self.d, self.c, 1, hold="full"), [0])
        self.assertEqual(self.d.state, "full")
        self.assertAlmostEqual(run(self.d, self.c, 20)[-1], .5)
        self.assertEqual(run(self.d, self.c, 1, hold="off"), [0])
        self.assertLess(run(self.d, self.c, 5)[-1], .03)  # switched on anew, it starts from nothing

    def test_a_lamp_that_goes_out_is_followed_within_half_a_minute(self):
        c = self.c | dict(dim_max=40)
        evening = dict(night=False, load=.8, page=.15)
        lit = run(self.d, c, 200, room=1., **evening)[-1]
        self.assertTrue(0 < lit < .1, lit)
        dark = run(self.d, c, 25, room=.1, **evening)
        self.assertAlmostEqual(dark[-1], .4)
        self.assertLessEqual(max(b - a for a, b in zip([lit] + dark, dark)), .0201)
        self.assertEqual(self.d.why, ["room", "tired"])
        self.assertLess(run(self.d, c, 20, room=1., **evening)[-1], .1)

    def test_flipping_between_light_and_dark_windows_does_not_pump(self):
        run(self.d, self.c, 300, page=.5)
        shown = [self.d.tick(self.c, **SEEN, page=(.9 if i // 5 % 2 else .1)) for i in range(200)][60:]
        self.assertLess(max(shown) - min(shown), .1)
        self.assertLess(max(abs(b - a) for a, b in zip(shown, shown[1:])), .011)  # nothing that looks like a blink

    def test_reading_its_own_darkened_picture_does_not_make_it_swing(self):
        for page in (.35, .7, .97):  # 256 steps of grey, darkened by us, then scaled back with the matrix's three digits
            d, seen = Dimming(), []
            for i in range(400):
                left = 1 - d.shown
                read = min(1, round((page + .01 * (-1) ** i) * left * 255) / 255 / (round(left, 3) or 1))
                seen.append(d.tick(self.c, **SEEN, page=read))
            self.assertEqual(len(set(seen[250:])), 1, page)
            self.assertEqual(seen, sorted(seen))

    def test_preview_shows_the_most_for_a_moment(self):
        self.d.preview = 4
        self.assertEqual(run(self.d, self.c, 5, hold="off"), [.5] * 4 + [0])


class FakeMag:
    def __init__(self):
        self.now, self.log = list(_matrix(1.)), []

    def MagInitialize(self):
        return 1

    def MagUninitialize(self):
        return 1

    def MagGetFullscreenColorEffect(self, m):
        m[:] = self.now
        return 1

    def MagSetFullscreenColorEffect(self, m):
        self.now = list(m)
        self.log.append(m[0])
        return 1


@unittest.skipUnless(sys.platform == "win32", "Windows Magnification API dimmer test")
class Matrix(unittest.TestCase):
    def setUp(self):
        self.mag = FakeMag()
        self.d = Dimmer(self.mag, foreign=lambda: False)
        self.addCleanup(self.d.close)

    def until(self, test):
        end = time.monotonic() + 3
        while not test() and time.monotonic() < end:
            time.sleep(.01)
        self.assertTrue(test())

    def test_glides_within_bounds_and_leaves_no_trace(self):
        self.d.set(.9)  # far too much
        self.until(lambda: abs(self.mag.now[0] - .5) < .001)
        self.assertGreater(len(self.mag.log), 10)
        self.assertEqual(self.mag.log, sorted(self.mag.log, reverse=True))
        self.d.close()
        self.assertEqual(self.mag.now, list(_matrix(1.)))

    def test_someone_elses_colours_are_left_alone(self):
        self.d.set(.2)
        self.until(lambda: abs(self.mag.now[0] - .8) < .001)
        self.mag.now = theirs = [.5] * 25
        self.d.set(.1)
        self.until(lambda: self.d.problem == "filter")
        self.d.close()
        self.assertEqual(self.mag.now, theirs)

    def test_silence_brings_the_light_back(self):
        self.d.set(.2)
        self.until(lambda: abs(self.mag.now[0] - .8) < .001)
        self.d.heard -= 60
        self.d.wake.set()
        self.until(lambda: self.mag.now[0] == 1)


class InTheApp(unittest.TestCase):
    def setUp(self):
        self.ctrl = HeadlessController(testing=True)
        self.shell = Availability.AVAILABLE
        self.ctrl._allowed_shell = lambda: self.shell
        self.now = self.ctrl.live.u.now.replace(hour=23, minute=0, second=0)
        self.ctrl.live.u.now = self.now
        self.ctrl.perform("save_config", dict(config=dict(auto_dim=True)))

    def use(self, exe, seconds=1):
        for _ in range(seconds):
            self.now += timedelta(seconds=1)
            self.ctrl.sample((self.now, exe, exe, Summary(1, 0, 0, 0, 1), -1, -1))
        return self.ctrl.state_snapshot()["dim"]

    def test_off_until_asked_for(self):
        self.ctrl.perform("save_config", dict(config=dict(auto_dim=False)))
        self.assertEqual(self.use("code.exe", 30)["state"], "off")
        self.assertIs(defaults()["auto_dim"], False)
        self.assertIs(defaults()["dim_games"], False)

    def test_games_full_screen_and_chosen_apps_stay_bright(self):
        self.assertGreater(self.use("code.exe", 40)["amount"], .1)
        self.ctrl.perform("set_app_off", dict(app="Photoshop", off=["dim"]))
        self.assertEqual(self.use("photoshop.exe"), dict(amount=0, state="app", why=["night"], problem=""))
        self.assertGreater(self.use("code.exe", 5)["amount"], .1)
        game = self.ctrl.live.c["apps"]["fps"][0].casefold()
        self.assertEqual(self.use(game)["state"], "full")
        self.shell = Availability.BUSY
        self.assertEqual(self.use("code.exe")["state"], "full")
        self.ctrl.perform("save_config", dict(config=dict(dim_games=True)))
        self.assertEqual(self.use(game, 3)["state"], "on")

    def test_switches_of_an_app_are_separate(self):
        c, m = self.ctrl, self.ctrl.live
        c.perform("set_app_off", dict(app="a.exe", off=["remind"]))
        c.perform("set_app_off", dict(app="b.exe", off=["watch"]))
        self.use("a.exe", 3)
        self.assertTrue(m.quiet_app)
        m.u.streak = m.u.input_s = 5000
        self.use("a.exe", 30)
        self.assertIsNone(m.prompt)
        self.use("b.exe", 40)
        self.assertFalse(m.quiet_app)
        self.assertIsNotNone(m.prompt)  # not looked at, still reminded
        self.assertEqual(c.last_scene_card["title"], "不检测这个应用")
        self.use("a.exe")
        self.assertIsNone(m.prompt)

    def test_the_list_is_checked(self):
        c, m = self.ctrl, self.ctrl.live
        self.assertEqual(c.perform("set_app_off", dict(app="OBS64", off=["dim", "remind"]))["app"], "obs64.exe")
        self.assertEqual(m.c["app_off"], {"obs64.exe": ["remind", "dim"]})
        for bad in (dict(app="", off=[]), dict(app="x.exe", off=["all"]), dict(app="adaptive-eye-care.exe", off=[])):
            self.assertFalse(c.perform("set_app_off", bad)["ok"])
        c.perform("set_app_off", dict(app="obs64.exe", off=[]))
        self.assertEqual(m.c["app_off"], {"obs64.exe": []})
        c.perform("set_app_off", dict(app="obs64.exe", off=None))
        self.assertEqual(m.c["app_off"], {})
        for bad in (dict(dim_max=55), dict(auto_dim=1), dict(app_off={"X.exe": []}), dict(app_off={"x.exe": ["y"]})):
            with self.assertRaises(ValueError):
                validate(defaults() | bad)

    def test_what_was_learned_survives_an_app_that_is_left_alone(self):
        scenes = self.ctrl.live.scenes
        scenes.apps["code"] = {"写代码": 3.}
        self.ctrl.perform("set_app_off", dict(app="b.exe", off=["watch"]))
        self.use("b.exe", 2)
        self.assertEqual(scenes.apps, {"code": {"写代码": 3.}})


class OldLists(unittest.TestCase):
    def test_excluded_apps_are_carried_over(self):
        old = {k: v for k, v in defaults().items() if k not in ("app_off", "auto_dim", "dim_max", "dim_games")}
        c = upgrade(old | dict(exclude=["zoom.exe", "OBS64.exe"], capture_exclude=["bank.exe", "zoom.exe"]))
        self.assertEqual(c["app_off"], {"zoom.exe": ["remind", "watch"], "obs64.exe": ["remind", "watch"], "bank.exe": ["watch"]})
        self.assertFalse({"exclude", "capture_exclude"} & set(c))
        self.assertIs(c["auto_dim"], False)
        validate(c)
        self.assertEqual(upgrade(c)["app_off"], c["app_off"])


if __name__ == "__main__":
    unittest.main()
