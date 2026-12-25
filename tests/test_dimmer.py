"""Dimming the screen: what is wanted, how slowly it comes, and who may not be touched. The real matrix is never set."""
from datetime import datetime, timedelta
import time
import unittest

from eyecare.bridge import HeadlessController
from eyecare.core.dimmer import DIM_MAX, Dimming, wanted
from eyecare.core.engine import validate
from eyecare.core.inputs import Summary
from eyecare.core.live import defaults, upgrade
from eyecare.platforms import Availability
from eyecare.platforms.windows.dimmer import Dimmer, Pointer, _matrix

SEEN = dict(night=True, dark=True, load=1.3, monitor=.9)


def run(d, c, seconds, **kw):
    return [d.tick(c, **SEEN | kw) for _ in range(seconds)]


class Wanted(unittest.TestCase):
    def need(self, **kw):
        return wanted(**dict(night=False, dark=False, load=0., page=.95, monitor=.95) | kw)[0]

    def test_without_a_camera_only_a_bright_screen_in_the_evening(self):
        for load in (0, 2):
            self.assertEqual(self.need(load=load), 0)  # by day
            self.assertEqual(self.need(load=load, night=True, page=.2), 0)  # a dark page
            self.assertEqual(self.need(load=load, night=True, monitor=.3), 0)  # a monitor that is turned down
        self.assertEqual(self.need(night=True), 1)
        self.assertTrue(0 < self.need(dark=True) < 1)
        steps = [self.need(night=True, page=p / 10) for p in range(11)]
        self.assertEqual(steps, sorted(steps))

    def test_what_is_not_known_counts_for_little(self):
        known = self.need(night=True)
        self.assertTrue(0 < self.need(night=True, monitor=None) < .6 * known)
        self.assertTrue(0 < self.need(night=True, page=None) < .6 * known)
        self.assertTrue(0 < self.need(night=True, page=None, monitor=None) < .3 * known)

    def test_with_a_camera_it_is_how_far_the_screen_outshines_the_room(self):
        self.assertEqual(self.need(room=.1), 1)  # by day too
        self.assertLess(self.need(room=1), .15)
        self.assertLess(self.need(room=1, night=True), .3)
        self.assertLess(self.need(room=.1, page=.3), .3)
        for a, b in ((dict(page=.5), dict(page=.8)), (dict(monitor=.4), dict(monitor=.8))):
            self.assertLess(self.need(room=.4, **a), self.need(room=.4, **b))
        steps = [self.need(room=r / 10) for r in range(11)]
        self.assertEqual(steps, sorted(steps, reverse=True))

    def test_tiredness_only_adds_a_little(self):
        self.assertEqual(self.need(load=2, eyes=1), 0)
        part = dict(night=True, page=.6)
        self.assertTrue(self.need(**part) < self.need(**part, load=2) <= 1.25 * self.need(**part) + .001)
        self.assertGreater(self.need(**part, load=.9, eyes=1), self.need(**part, load=.9))
        self.assertLess(self.need(**part, load=.9, eyes=.3), self.need(**part, load=.9))


class Following(unittest.TestCase):
    def setUp(self):
        self.c = defaults() | dict(auto_dim=True, dim_max=DIM_MAX)
        self.d = Dimming()

    def test_waits_comes_slowly_and_stops_at_the_limit(self):
        steps = run(self.d, self.c, 110, page=1.)
        self.assertEqual((set(steps), self.d.state, self.d.why), ({0}, "soon", []))
        steps = run(self.d, self.c, 200, page=1.)
        self.assertLessEqual(max(b - a for a, b in zip([0] + steps, steps)), .0041)
        self.assertAlmostEqual(steps[-1], DIM_MAX / 100)
        self.assertEqual((self.d.state, self.d.why), ("on", ["night", "tired"]))
        self.assertAlmostEqual(run(self.d, self.c | dict(dim_max=10), 60, page=1.)[-1], .1)

    def test_gives_way_at_once_and_comes_back_soon(self):
        run(self.d, self.c, 300, page=1.)
        self.assertEqual(run(self.d, self.c, 1, hold="full"), [0])
        self.assertEqual(self.d.state, "full")
        self.assertAlmostEqual(run(self.d, self.c, 20, page=1.)[-1], .5)
        self.assertEqual(run(self.d, self.c, 1, hold="off"), [0])
        self.assertEqual(run(self.d, self.c, 5)[-1], 0)  # switched on anew, it starts from nothing

    def test_a_lamp_that_goes_out_is_followed_within_half_a_minute(self):
        c = self.c | dict(dim_max=40)
        day = dict(night=False, dark=False, load=.8, page=.8)
        self.assertEqual(run(self.d, c, 200, room=1., **day)[-1], 0)
        dark = run(self.d, c, 25, room=.1, **day)
        self.assertAlmostEqual(dark[-1], .4)
        self.assertLessEqual(max(b - a for a, b in zip([0] + dark, dark)), .0201)
        self.assertEqual(self.d.why, ["room", "tired"])
        self.assertLess(run(self.d, c, 25, room=1., **day)[-1], .01)

    def show(self, *parts):
        """What is shown while (seconds, app, page) follow each other, after a long time with a bright app."""
        shown = run(self.d, self.c, 400, page=.95, app="bright")[-1:]
        for seconds, app, page in parts:
            shown += [self.d.tick(self.c, **SEEN, app=app, page=page(i) if callable(page) else page) for i in range(seconds)]
        return shown, max(abs(b - a) for a, b in zip(shown, shown[1:]))

    def test_a_film_is_followed_by_its_average_and_slowly(self):
        shown, step = self.show((600, "bright", lambda i: (.05, .9, .3, .75)[i // 4 % 4]))
        self.assertLessEqual(step, .0061)
        self.assertLess(max(shown[400:]) - min(shown[400:]), .05)

    def test_another_app_is_followed_sooner(self):
        slow = self.show((25, "bright", .1))[0]
        self.d = Dimming()
        quick, step = self.show((25, "dark", .1))
        self.assertGreater(slow[-1], .4)
        self.assertLess(quick[-1], .25)
        self.assertLessEqual(step, .0251)
        self.assertEqual(self.show((2, "dark", .1), (30, "bright", .95))[0][1:], [.5] * 32)  # only passed through
        flash = self.show((1, "", None), (2, "explorer.exe", .5), (25, "dark", .1))[0]
        self.assertLess(flash[-1], .25)  # what flashes up on the way does not count as an app

    def test_flipping_between_light_and_dark_windows_does_not_pump(self):
        for every in (1, 2, 5, 10):
            self.d = Dimming()
            shown, step = self.show(*[(every, *(("dark", .1), ("bright", .95))[i % 2]) for i in range(300 // every)])
            self.assertLess(max(shown[-100:]) - min(shown[-100:]), .08, every)
            self.assertLess(max(abs(b - a) for a, b in zip(shown[60:], shown[61:])), .007, every)

    def test_without_a_picture_it_falls_back_to_a_little(self):
        run(self.d, self.c, 300, page=1.)
        self.assertAlmostEqual(run(self.d, self.c, 10, page=None)[-1], .5)  # a moment without one changes nothing
        blind = run(self.d, self.c, 200, page=None)[-1]
        self.assertTrue(.1 < blind < .35, blind)
        self.assertEqual(self.d.unknown, ["page"])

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


class FakePointer(Pointer):
    def __init__(self, now=0, saved=0):
        self.value, self.user = now, saved

    def now(self):
        return self.value

    def saved(self):
        return self.user

    def put(self, n):
        self.value = n


class Matrix(unittest.TestCase):
    def setUp(self):
        self.mag = FakeMag()
        self.p = FakePointer(-1)  # left behind by a run that was killed
        self.d = Dimmer(self.mag, foreign=lambda: False, pointer=self.p)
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

    def test_the_pointer_is_darkened_with_the_picture_except_in_games(self):
        self.until(lambda: self.p.value == 0)
        self.d.set(.2)
        self.until(lambda: self.p.value == -1)
        self.d.set(.2, pointer=False)
        self.until(lambda: self.p.value == 0)
        self.d.set(.2)
        self.until(lambda: self.p.value == -1)
        self.d.set(0)
        self.until(lambda: self.p.value == 0)
        self.d.set(.2)
        self.until(lambda: self.p.value == -1)
        self.d.close()
        self.assertEqual(self.p.value, 0)

    def test_the_users_own_trails_are_left_alone(self):
        for now, saved in ((7, 7), (-1, -1)):
            p = FakePointer(now, saved)
            p.draw(True)
            p.draw(False)
            self.assertEqual(p.value, now)
        p = FakePointer(0)
        p.draw(True)
        p.value = 5  # changed in the mouse settings meanwhile
        p.draw(False)
        self.assertEqual(p.value, 5)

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
        self.ctrl.live.c["backlight"] = "high"
        self.assertEqual(self.use("code.exe", 60)["state"], "soon")
        self.assertGreater(self.use("code.exe", 140)["amount"], .1)
        self.ctrl.perform("set_app_off", dict(app="Photoshop", off=["dim"]))
        self.assertEqual(self.use("photoshop.exe"), dict(amount=0, state="app", why=["night"], unknown=["page"], problem=""))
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
