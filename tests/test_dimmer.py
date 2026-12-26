"""Dimming the screen: what is wanted, how slowly it comes, and who may not be touched. The real matrix is never set."""
from datetime import datetime, timedelta
import json
from pathlib import Path
import sys
import tempfile
import time
import unittest

from eyecare.bridge import HeadlessController
from eyecare.core.dimmer import DIM_MAX, FIRST_SPEED, MOST_SPEED, Dimming, Glide, wanted
from eyecare.core.engine import validate
from eyecare.core.inputs import Summary
from eyecare.core.live import defaults, upgrade
from eyecare.platforms import Availability
if sys.platform == "win32":
    from eyecare.platforms.windows.dimmer import Dimmer, Pointer, _matrix
    from eyecare.platforms.windows.display import Backlight, held
    from eyecare.platforms.windows.lamps import EMPTY, RESERVE, Lamps, light, split
else:
    Pointer = object

SEEN = dict(night=True, dark=True, load=1.3, monitor=.9)
FIRST = 1.4 * FIRST_SPEED  # the first second of a new way, which already gathers speed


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


class Curve(unittest.TestCase):
    def way(self, start, goal, sudden=False):
        g = Glide()
        g.at, g.sudden, out = start, sudden, [start]
        while g.at != goal:
            out.append(g.step(goal))
            self.assertLess(len(out), 60)
        return out

    def test_it_can_be_seen_from_the_first_seconds_gathers_speed_and_lands_softly(self):
        up, down, lamp = self.way(0, .4), self.way(.4, 0), self.way(0, .4, True)
        self.assertTrue(.015 < up[2] < .025)
        self.assertTrue(.06 < up[5] < .1)
        self.assertTrue(14 < next(i for i, v in enumerate(up) if v > .38) < 20)
        self.assertLess(down[0] - down[5], .1)
        self.assertGreater(down[0] - down[5], up[5])
        self.assertGreater(lamp[5], up[5])
        steps = [b - a for a, b in zip(up, up[1:])]
        self.assertLess(steps[0], FIRST)
        self.assertLessEqual(max(steps), MOST_SPEED + 1e-9)
        top = steps.index(max(steps))
        self.assertEqual(steps[:top], sorted(steps[:top]))
        self.assertLess(max(b / a for a, b in zip(steps[:top], steps[1:top])), 1.5)  # no sudden start
        self.assertLess(steps[-2], .003)

    def test_a_goal_that_moves_on_keeps_the_speed_and_one_behind_starts_anew(self):
        g = Glide()
        for _ in range(8):
            g.step(.4)
        fast, at = g.speed, g.at
        g.step(.5)
        self.assertGreaterEqual(g.speed, fast)
        at = g.at
        self.assertTrue(0 < at - g.step(0) < FIRST)


class Following(unittest.TestCase):
    def setUp(self):
        self.c = defaults() | dict(auto_dim=True, dim_max=DIM_MAX)
        self.d = Dimming()

    def test_begins_at_once_and_stops_at_the_limit(self):
        steps = run(self.d, self.c, 5, page=1.)
        self.assertTrue(0 < steps[0] < FIRST)
        self.assertLess(steps[-1], .1)
        self.assertEqual(self.d.why, ["night", "tired"])
        self.assertAlmostEqual(run(self.d, self.c, 40, page=1.)[-1], DIM_MAX / 100)
        self.assertEqual(self.d.state, "on")
        self.assertAlmostEqual(run(self.d, self.c | dict(dim_max=10), 60, page=1.)[-1], .1)

    def test_gives_way_at_once_and_comes_back_by_the_curve(self):
        run(self.d, self.c, 60, page=1.)
        self.assertEqual(run(self.d, self.c, 1, hold="full"), [0])
        self.assertEqual(self.d.state, "full")
        back = run(self.d, self.c, 35, page=1.)
        self.assertLess(back[0], FIRST)
        self.assertAlmostEqual(back[-1], .5)
        self.assertEqual(run(self.d, self.c, 1, hold="off"), [0])
        self.assertEqual((run(self.d, self.c, 5, hold="off")[-1], self.d.why), (0, []))

    def test_a_lamp_that_goes_out_is_followed_within_half_a_minute(self):
        c = self.c | dict(dim_max=40)
        day = dict(night=False, dark=False, load=.8, page=.8)
        self.assertEqual(run(self.d, c, 60, room=1., **day)[-1], 0)
        self.assertAlmostEqual(run(self.d, c, 28, room=.1, **day)[-1], .4)
        self.assertEqual(self.d.why, ["room", "tired"])
        self.assertLess(run(self.d, c, 25, room=1., **day)[-1], .01)

    # What can happen while the light is on its way: a new page or picture in the same app, another app, a lamp.
    SCENE = dict(page=.95, app="a", room=.1)
    EVENTS = {
        "page dark": dict(page=.1), "page bright": dict(page=.95),
        "app dark": dict(page=.1, app="b"), "app bright": dict(page=.95, app="c"),
        "lamp on": dict(room=1.), "lamp off": dict(room=.05),
        "app dark, lamp on": dict(page=.1, app="b", room=1.), "app bright, lamp off": dict(page=.95, app="c", room=.05),
    }
    # When it happens: the slow beginning, gathering speed, at full speed, landing, long there.
    WHEN = (1, 3, 9, 18, 80)

    def follow(self, *parts):
        """Plays (seconds, changes) and checks every second: no jump, never away from the goal, no sudden start."""
        d, scene, out, speed = Dimming(), dict(self.SCENE), [], 0.
        for seconds, change in parts:
            scene |= change
            for _ in range(seconds):
                before = d.shown
                step = d.tick(self.c, **SEEN | scene) - before
                self.assertLessEqual(abs(step), MOST_SPEED + 1e-9)
                self.assertGreaterEqual(step * (d.target - before), 0)  # never the wrong way
                self.assertLessEqual(abs(d.shown - d.target), abs(before - d.target) + 1e-9)
                same = step * speed > 0
                self.assertLessEqual(abs(step), (2.2 * abs(speed) if same else 0) + FIRST)
                speed = step
                out.append(d.shown)
        return d, scene, out

    def test_every_change_at_every_moment(self):
        for when in self.WHEN:
            for name, event in self.EVENTS.items():
                with self.subTest(when=when, event=name):
                    d, scene, _ = self.follow((when, {}), (150, event))
                    self.settled(d, scene)

    def test_every_two_changes_after_each_other_at_every_moment(self):
        for when in self.WHEN:
            for one, first in self.EVENTS.items():
                for two, second in self.EVENTS.items():
                    for gap in (1, 6, 14, 60):
                        with self.subTest(when=when, one=one, two=two, gap=gap):
                            d, scene, _ = self.follow((when, {}), (gap, first), (200, second))
                            self.settled(d, scene)

    def settled(self, d, scene):
        """In the end the way there makes no difference."""
        need = wanted(**{k: v for k, v in (SEEN | scene).items() if k != "app"})[0]
        self.assertAlmostEqual(d.shown, need * DIM_MAX / 100, delta=.025)
        self.assertEqual((d.glide.speed, d.glide.sudden, d.shown), (0, False, d.target))

    def test_interruptions_at_every_moment(self):
        for when in self.WHEN:
            for hold in ("full", "app", "paused"):
                for event in ({}, *self.EVENTS.values()):
                    with self.subTest(when=when, hold=hold, event=event):
                        d, scene, _ = self.follow((when, {}))
                        for _ in range(4):
                            self.assertEqual(d.tick(self.c, hold=hold, **SEEN | scene), 0)
                        scene |= event
                        self.assertLess(d.tick(self.c, **SEEN | scene), FIRST)  # from full light, by the curve
                        for _ in range(150):
                            d.tick(self.c, **SEEN | scene)
                        self.settled(d, scene)

    def test_a_preview_leaves_the_way_as_it_was(self):
        for when in self.WHEN:
            d, plain = self.follow((when, {}))[0], self.follow((when + 6, {}))[2]
            d.preview = 4
            shown = run(d, self.c, 6, **self.SCENE)
            self.assertEqual(shown[:4], [.5] * 4)
            self.assertEqual(shown[4:], plain[-2:])
        self.d.preview = 4
        self.assertEqual(run(self.d, self.c, 5, hold="off"), [.5] * 4 + [0])

    def show(self, *parts):
        """What is shown while (seconds, app, page) follow each other, after a long time with a bright app."""
        shown = run(self.d, self.c, 100, page=.95, app="bright")[-1:]
        for seconds, app, page in parts:
            shown += [self.d.tick(self.c, **SEEN, app=app, page=page(i) if callable(page) else page) for i in range(seconds)]
        return shown, max(abs(b - a) for a, b in zip(shown, shown[1:]))

    def test_a_film_is_followed_by_its_average(self):
        shown, _ = self.show((600, "bright", lambda i: (.05, .9, .3, .75)[i // 4 % 4]))
        self.assertLess(max(shown[300:]) - min(shown[300:]), .05)

    def test_turning_back_and_forth_does_not_flicker(self):
        for what in (("dark", .1), ("bright", .1)):  # another app, or the same one with another page
            for every, much in ((1, .012), (2, .025), (5, .1)):
                self.d = Dimming()
                shown, _ = self.show(*[(every, *(what, ("bright", .95))[i % 2]) for i in range(240 // every)])
                moves = [max(shown[i:i + 2 * every + 1]) - min(shown[i:i + 2 * every + 1]) for i in range(20, len(shown) - 2 * every)]
                if what[0] == "dark":
                    self.assertLess(max(moves), much, (what, every))
                self.assertLess(max(abs(b - a) for a, b in zip(shown, shown[1:])), .031)

    def test_our_widget_on_top_changes_nothing(self):
        run(self.d, self.c, 60, page=.95, app="a")
        self.assertEqual(set(run(self.d, self.c, 60, page=.1, app="us", small=True)), {self.d.target})
        self.assertGreater(self.d.shown, .4)

    def test_without_a_picture_it_falls_back_to_a_little(self):
        run(self.d, self.c, 100, page=1.)
        self.assertAlmostEqual(run(self.d, self.c, 10, page=None)[-1], .5)  # a moment without one changes nothing
        blind = run(self.d, self.c, 100, page=None)[-1]
        self.assertTrue(.1 < blind < .35, blind)
        self.assertEqual(self.d.unknown, ["page"])

    def test_reading_its_own_darkened_picture_does_not_make_it_swing(self):
        for page in (.35, .7, .97):  # 256 steps of grey, darkened by us, then scaled back with the matrix's three digits
            d, seen = Dimming(), []
            for i in range(200):
                left = 1 - d.shown
                read = min(1, round((page + .01 * (-1) ** i) * left * 255) / 255 / (round(left, 3) or 1))
                seen.append(d.tick(self.c, **SEEN, page=read))
            self.assertEqual(len(set(seen[120:])), 1, page)
            self.assertEqual(seen, sorted(seen))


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


class FakeCable:
    """Monitors as {name: setting}; None for one that cannot be asked. Never the real ones."""
    def __init__(self, **monitors):
        self.set, self.most, self.deaf, self.asleep, self.log = monitors, 100, set(), set(), []

    def look(self):
        return {n: (n, n if v is not None else None) for n, v in self.set.items()}

    def get(self, n):
        return None if n in self.asleep else (self.set[n], self.most)

    def put(self, n, v):
        if n in self.asleep:
            return False
        self.log.append((n, v))
        if n not in self.deaf:
            self.set[n] = v
        return True

    def close(self):
        pass


@unittest.skipUnless(sys.platform == "win32", "Windows monitors")
class Lamp(unittest.TestCase):
    def setUp(self):
        self.note = Path(tempfile.mkdtemp()) / "b.json"
        self.mag, self.t = FakeMag(), 0.
        held.clear()

    def dimmer(self, cable):
        d = Dimmer(self.mag, foreign=lambda: False, pointer=FakePointer(), lamps=Lamps(cable, self.note))
        self.addCleanup(d.close)
        return d

    until = lambda self, test: Matrix.until(self, test)

    def test_the_same_light_as_with_the_matrix(self):
        for base in (.3, .6, .95, 1.):
            for amount in (0, .1, .3, .5):
                setting, left = split(base, amount)
                self.assertTrue(0 <= setting <= base)
                self.assertAlmostEqual(light(setting) * (1 - left) ** 2.2, light(base) * (1 - amount) ** 2.2)
        self.assertEqual(split(.95, .4)[1], 0)
        self.assertGreater(split(.3, .5)[1], 0)  # it cannot go that low by itself

    def test_only_the_lamps_change_and_come_back(self):
        cable = FakeCable(a=95, b=80)
        d = self.dimmer(cable)
        d.set(.4, lamp=True)
        self.until(lambda: d.level == .4)
        self.assertTrue(d.lamp)
        self.assertEqual(cable.set, dict(a=14, b=round(100 * split(.8, .4)[0])))
        self.assertEqual(json.loads(self.note.read_text()), dict(a=95, b=80))
        self.assertEqual((held["a"], held["b"]), (.95, .8))
        self.assertEqual(self.mag.log, [])
        self.assertLess(len(cable.log), 14)
        d.set(0)
        self.until(lambda: not d.lamp)
        self.assertEqual((cable.set, held, self.note.exists()), (dict(a=95, b=80), {}, False))

    def test_the_picture_unless_chosen_and_changed_on_the_way(self):
        cable = FakeCable(a=95)
        d = self.dimmer(cable)
        d.set(.3)
        self.until(lambda: d.level == .3)
        self.assertEqual((cable.log, d.lamp, d.refused), ([], False, False))
        d.set(.3, lamp=True)
        self.until(lambda: d.lamp and d.level == .3)
        self.assertEqual(self.mag.now[0], 1)
        self.assertEqual(cable.set["a"], round(100 * split(.95, .3)[0]))
        d.set(.3)
        self.until(lambda: not d.lamp and d.level == .3)
        self.assertAlmostEqual(self.mag.now[0], .7, 5)
        self.assertEqual((cable.set["a"], self.note.exists()), (95, False))

    def test_a_slow_way_takes_few_changes_and_small_ones(self):
        cable = FakeCable(a=95)
        d, g = self.dimmer(cable), Glide()
        for _ in range(8):
            d.set(g.step(.4), lamp=True)
            time.sleep(1)
        self.until(lambda: d.level == d.goal)
        seen = [v for _, v in cable.log][1:]
        self.assertEqual(seen, sorted(seen, reverse=True))
        self.assertLess(max(a - b for a, b in zip(seen, seen[1:])), 7)
        self.assertLess(len(seen), 30)

    def test_one_monitor_that_cannot_leaves_it_to_the_matrix(self):
        for cable in (FakeCable(a=95, b=None), FakeCable(a=95, b=0), FakeCable(a=95, b=80)):
            cable.deaf = {"b"} if cable.set["b"] == 80 else set()
            before = dict(cable.set)
            d = self.dimmer(cable)
            d.set(.2, lamp=True)
            self.until(lambda: d.level == .2)
            self.assertEqual((d.lamp, d.refused), (False, True))
            self.assertAlmostEqual(self.mag.now[0], .8, 5)
            self.assertEqual(cable.set, before)
            d.close()
            self.assertEqual(self.mag.now[0], 1)

    def test_closing_puts_it_back_and_so_does_the_next_start(self):
        cable = FakeCable(a=95)
        d = self.dimmer(cable)
        d.set(.3, lamp=True)
        self.until(lambda: d.level == .3)
        d.close()
        self.assertEqual((cable.set["a"], self.note.exists()), (95, False))
        cable.set["a"] = 20  # killed while it was down
        self.note.write_text('{"a": 95, "gone": 70}')
        self.dimmer(cable)
        self.until(lambda: cable.set["a"] == 95)
        self.until(lambda: json.loads(self.note.read_text()) == dict(gone=70))  # not plugged in: still owed

    def test_a_monitor_that_sleeps_is_put_back_later(self):
        cable = FakeCable(a=95)
        x = Lamps(cable, self.note, sleep=lambda s: None)
        self.assertTrue(x.start())
        x.show(.3, last=True)
        cable.asleep = {"a"}
        x.back()
        self.assertEqual((x.on, x.owed), (False, dict(a=95)))
        cable.asleep = set()
        x.back()
        self.assertEqual((cable.set["a"], x.owed, self.note.exists()), (95, {}, False))

    def test_the_buttons_of_the_monitor_count(self):
        cable = FakeCable(a=60)
        x = Lamps(cable, self.note, clock=lambda: self.t, sleep=lambda s: None)
        x.start()
        x.show(.2, last=True)
        self.t += 10
        cable.set["a"] = seen = cable.set["a"] + 10  # a little lighter, please
        x.ask(.2)
        x.show(.2, last=True)
        self.assertAlmostEqual(cable.set["a"], seen, delta=1)
        x.back()
        self.assertGreater(cable.set["a"], 70)

    def test_many_changes_come_to_rest(self):
        x = Lamps(FakeCable(a=95), self.note, clock=lambda: self.t, sleep=lambda s: None)
        x.start()
        for i in range(RESERVE):
            self.t += .5
            x.show(.4 * (i % 2), last=True)
        self.assertTrue(x.frozen and x.reserve < EMPTY + 100)
        self.t += 1200
        x._count()
        self.assertFalse(x.frozen)
        d, c = Dimming(), defaults() | dict(auto_dim=True)
        run(d, c, 60, page=.6)
        d.frozen, was = True, d.target
        run(d, c, 60, page=.95)
        self.assertEqual(d.target, was)
        self.assertEqual(run(d, c, 1, hold="app"), [0])

    def test_the_reader_goes_on_reporting_the_users_own_setting(self):
        held[7] = .95
        b = Backlight(read=lambda m: .14)
        self.addCleanup(b.close)
        b.monitor = 7
        b.wake.set()
        self.until(lambda: b.level is not None)
        self.assertEqual(b.level, .95)


@unittest.skipUnless(sys.platform == "win32", "Windows Magnification API dimmer test")
class Matrix(unittest.TestCase):
    def setUp(self):
        self.mag = FakeMag()
        self.p = FakePointer(-1)  # left behind by a run that was killed
        self.d = Dimmer(self.mag, foreign=lambda: False, pointer=self.p, lamps=Lamps(FakeCable(), Path(tempfile.mkdtemp()) / "b.json"))  # no monitor here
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

    def test_goals_that_come_once_a_second_make_one_smooth_way(self):
        for i in range(1, 5):
            self.d.set(.03 * i)
            time.sleep(1)
        self.until(lambda: self.d.level == self.d.goal)
        steps = [a - b for a, b in zip(self.mag.log, self.mag.log[1:])]
        self.assertGreater(min(steps), 0)
        self.assertLess(max(steps), .006)  # a second's worth is .03
        self.assertGreater(len(steps), 60)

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
        self.assertEqual(self.use("code.exe", 3)["state"], "on")
        self.assertGreater(self.use("code.exe", 60)["amount"], .1)
        self.assertEqual(self.ctrl.last_values[4], self.ctrl.state_snapshot()["dim"]["amount"])
        self.ctrl.perform("set_app_off", dict(app="Photoshop", off=["dim"]))
        self.assertEqual(self.use("photoshop.exe"), dict(amount=0, state="app", why=["night"], unknown=["page"], lamp=False, refused=False, problem=""))
        self.assertGreater(self.use("code.exe", 25)["amount"], .1)
        game = self.ctrl.live.c["apps"]["fps"][0].casefold()
        self.assertEqual(self.use(game)["state"], "full")
        self.shell = Availability.BUSY
        self.assertEqual(self.use("code.exe")["state"], "full")
        self.ctrl.perform("save_config", dict(config=dict(dim_games=True)))
        self.assertEqual(self.use(game, 25)["state"], "on")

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
