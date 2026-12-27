"""Dimming the screen: what is wanted, how slowly it comes, and who may not be touched. The real matrix is never set."""
from dataclasses import replace
from datetime import datetime, timedelta
import json
from pathlib import Path
import sys
import tempfile
import time
import unittest
from unittest.mock import Mock, patch

from eyecare.bridge import HeadlessController
from eyecare.core.dimmer import DIM_MAX, FIRST_SPEED, MOST_SPEED, Dimming, Glide, parts_of, wanted
from eyecare.core.engine import validate
from eyecare.core.inputs import Summary
from eyecare.core.live import defaults, upgrade
from eyecare.core.vision import Frame
from eyecare.platforms import Availability, WindowInfo
if sys.platform == "win32":
    from eyecare.platforms.windows.dimmer import Dimmer, Pointer, _matrix
    from eyecare.platforms.windows.display import Backlight, held
    from eyecare.platforms.windows.lamps import EMPTY, PER_HOUR, RESERVE, RESTED, Lamps, light, split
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
            self.assertLess(max(max(seen[:i + 1]) - v for i, v in enumerate(seen)), .015, page)  # put right once, by little


    def test_the_same_page_is_dimmed_the_same_whatever_came_before(self):
        # Max, 2026-12-26: 7 % with a browser, 0 % after a glance at a dark second screen, and 0 % still, back on a page as light
        see = dict(night=False, dark=True, load=.6, monitor=.95, room=.5)
        c = self.c | dict(dim_max=40)
        for lamp in (True, False):
            want = .4 * wanted(page=.51, **see)[0]
            self.assertTrue(.02 < want < .05, want)
            seen = []
            for before in (None, .1, .55, .95):
                d = Dimming()
                d.lamp = lamp
                for i in range(100 if before else 0):
                    d.tick(c, page=before, app="x", **see)
                for i in range(100):
                    d.tick(c, page=.51, app="y", **see)
                seen.append(d.shown)
            self.assertLess(max(abs(v - want) for v in seen), .011, (lamp, want, seen))


class Beside(unittest.TestCase):
    f = staticmethod(lambda v, rest=-1, share=1.: Frame(v, v, v, 0, 0, 0, 0, 0, 0, 0, 0, 0, rest=rest, share=share))

    def test_a_split_screen_is_a_compromise(self):
        self.assertEqual(parts_of(None), [])
        mean = lambda parts: sum(s * v for s, v in parts)
        self.assertAlmostEqual(mean(parts_of(self.f(.9))), .9)
        self.assertAlmostEqual(mean(parts_of(self.f(.9, .1, .5))), .58)
        self.assertAlmostEqual(mean(parts_of(self.f(.1, .9, .5))), .42)  # the window in use counts for more
        self.assertAlmostEqual(mean(parts_of(self.f(.8, .8, .5))), .8)
        self.assertLess(mean(parts_of(self.f(.95, .1, .05))), .2)  # our widget says little

    def test_a_white_half_beside_a_dark_one_is_still_dimmed(self):
        # Max, 2026-12-26: 7 % with Claude on the whole screen, 0 % with our dark settings beside it, whichever was in use
        see = dict(night=False, dark=True, load=.6, monitor=.95, room=1)
        def end(f, app):
            d = Dimming()
            for _ in range(60):
                d.tick(defaults() | dict(auto_dim=True, dim_max=40), page=parts_of(f), app=app, **see)
            return d.shown
        whole, claude, ours = end(self.f(.96), "c"), end(self.f(.96, .13, .5), "c"), end(self.f(.13, .96, .5), "o")
        self.assertAlmostEqual(whole, .078, delta=.01)
        self.assertTrue(.02 < ours < claude < whole, (ours, claude, whole))
        self.assertLess(claude - ours, .02)

    def test_lines_with_and_without_it(self):
        old = "0.1 " * 46
        self.assertEqual((Frame.parse(old).rest, Frame.parse(old).share, len(Frame.parse(old).layout)), (-1, 1, 28))
        new = Frame.parse(old + "0.5 0.25")
        self.assertEqual((new.rest, new.share, len(new.layout)), (.5, .25, 28))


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

    def test_each_monitor_goes_its_own_way(self):
        cable = FakeCable(a=95, b=76)
        d = self.dimmer(cable)
        d.set(.3, lamp=True, each=dict(a=.3, b=0))
        self.until(lambda: (d.shown, d.level) == (dict(a=.3, b=0), max(dict(a=.3, b=0).values())))
        at = lambda base, amount: round(100 * split(base, amount)[0])
        self.assertEqual((d.level, cable.set), (.3, dict(a=at(.95, .3), b=76)))
        n = len([1 for k, _ in cable.log if k == "a"])
        d.set(.1, lamp=True, each=dict(a=.3, b=.1))
        self.until(lambda: (d.shown, d.level) == (dict(a=.3, b=.1), max(dict(a=.3, b=.1).values())))
        self.assertEqual(cable.set, dict(a=at(.95, .3), b=at(.76, .1)))
        self.assertEqual(len([1 for k, _ in cable.log if k == "a"]), n)  # the other one was left alone
        d.set(0, lamp=True, each=dict(a=0, b=.1))
        self.until(lambda: (d.shown, d.level) == (dict(a=0, b=.1), max(dict(a=0, b=.1).values())))
        self.assertTrue(d.lamp)
        self.assertEqual(cable.set["a"], 95)
        d.set(0, lamp=True, each=dict(a=0, b=0))
        self.until(lambda: not d.lamp)
        self.assertEqual((cable.set, self.note.exists(), self.mag.log), (dict(a=95, b=76), False, []))

    def test_a_monitor_that_comes_or_goes(self):
        cable = FakeCable(a=95)
        d = self.dimmer(cable)
        d.set(.3, lamp=True, each=dict(a=.3))
        self.until(lambda: (d.shown, d.level) == (dict(a=.3), max(dict(a=.3).values())))
        cable.set["b"] = 76
        d.set(.3, lamp=True, each=dict(a=.3, b=.2))
        self.until(lambda: (d.shown, d.level) == (dict(a=.3, b=.2), max(dict(a=.3, b=.2).values())))
        self.assertEqual(json.loads(self.note.read_text()), dict(a=95, b=76))
        d.close()
        self.assertEqual(cable.set, dict(a=95, b=76))

    def test_silence_brings_all_of_them_back(self):
        cable = FakeCable(a=95, b=76)
        d = self.dimmer(cable)
        d.set(.3, lamp=True, each=dict(a=.3, b=.1))
        self.until(lambda: (d.shown, d.level) == (dict(a=.3, b=.1), max(dict(a=.3, b=.1).values())))
        d.heard -= 60
        d.wake.set()
        self.until(lambda: not d.lamp)
        self.assertEqual(cable.set, dict(a=95, b=76))

    def test_what_the_matrix_takes_is_what_all_of_them_want(self):
        x = Lamps(FakeCable(a=30, b=95), self.note, sleep=lambda s: None)
        x.start()
        self.assertGreater(x.show(dict(a=.5, b=.5), last=True), -1)
        self.assertEqual(x.show(dict(a=.5, b=0), last={"a"}), 0)  # it would darken b as well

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
        cable = FakeCable(a=95)
        x = Lamps(cable, self.note, clock=lambda: self.t, sleep=lambda s: None, wall=lambda: self.t)
        x.start()
        for i in range(RESERVE * 3):
            self.t += .5
            x.show(.4 * (i % 2), last=True)
        self.assertEqual(x.frozen, {"a"})
        self.assertLessEqual(len(x.cable.log), RESERVE + 2)
        self.assertEqual(cable.set["a"], 95)  # never stuck in the dark
        x.back()
        x = Lamps(cable, self.note, clock=lambda: self.t, sleep=lambda s: None, wall=lambda: self.t)
        self.assertLess(x.count("a", "a"), EMPTY)  # a new start does not make it forget
        self.t += (RESTED + 1) * 3600 / PER_HOUR
        x.count("a", "a")
        self.assertEqual(x.frozen, set())
        d, c = Dimming(), defaults() | dict(auto_dim=True)
        run(d, c, 60, page=.6)
        d.frozen, was = True, d.target
        run(d, c, 60, page=.95)
        self.assertEqual(d.target, was)
        self.assertEqual(run(d, c, 1, hold="app"), [0])
        self.assertEqual(run(d, c, 30, page=.95)[-1], 0)  # a game that comes and goes costs nothing more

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
        self.assertEqual(self.use("photoshop.exe"), dict(amount=0, state="app", why=["night"], unknown=["page"], lamp=False, screens=[], together=False, resting=False, refused=False, problem=""))
        self.assertGreater(self.use("code.exe", 25)["amount"], .1)
        game = self.ctrl.live.c["apps"]["fps"][0].casefold()
        self.assertEqual(self.use(game)["state"], "full")
        self.shell = Availability.BUSY
        self.assertEqual(self.use("code.exe")["state"], "full")
        self.ctrl.perform("save_config", dict(config=dict(dim_games=True)))
        self.assertEqual(self.use(game, 25)["state"], "on")

    def two(self, by="lamp"):
        """Two screens, 1 the main one, with pictures of their own; returns look(screen, exe, page, seconds)."""
        c = self.ctrl
        c.live.c["backlight"] = "high"
        c.perform("save_config", dict(config=dict(dim_by=by)))
        c.backend = Mock(BROWSERS=set())
        c.backend.capture_stopped.return_value = True
        c.dimmer = Mock(lamp=by == "lamp", frozen=False, refused=False, problem="", foreign=lambda: False, lamps=None)

        def look(screen, exe, page, seconds=60, part=1.):
            c.backend.foreground_id.return_value = screen
            c.backend.snapshot.return_value = WindowInfo(screen, False, False, 96, 109, screen == 1, part=part, screen=screen, screens=(1, 2))
            c.signals.tick = lambda *a, **k: setattr(c.signals, "cached", page if page is None or isinstance(page, Frame) else Beside.f(page))
            self.use(exe, seconds)
            return c.dimmer.set.call_args
        return look

    def test_each_screen_goes_by_its_own_picture(self):
        look = self.two()
        first = look(1, "code.exe", .95).kwargs["each"]
        self.assertGreater(first[1], .1)
        self.assertLess(first[2], first[1])  # nothing is known of it yet
        glance = look(2, "chrome.exe", .05).kwargs["each"]
        self.assertEqual(glance[2], 0)
        self.assertAlmostEqual(glance[1], first[1], delta=.01)  # as it was
        self.assertEqual(self.ctrl.state_snapshot()["dim"]["amount"], 0)
        self.assertEqual(self.ctrl.state_snapshot()["dim"]["screens"], [round(glance[1], 3), 0])
        back = look(1, "code.exe", .95, 1).kwargs["each"]
        self.assertAlmostEqual(back[1], first[1], delta=.01)

    def test_the_main_screen_stays_put_while_the_other_is_in_use(self):
        # Max, 2026-12-26: 9 % on the main screen, then 0 % and 13 % after a click on the second one, with nothing changed on it
        look, cam = self.two(), self.ctrl.camera
        cam.lit = lambda: .8
        first = look(1, "claude.exe", .95).kwargs["each"][1]
        self.assertGreater(first, .1)
        seen = set()
        for room, eyes in ((1., .1), (.6, .9), (.9, .2), (None, 0.), (.7, 1.)):
            cam.lit, cam.strain = (lambda room=room: room), (lambda eyes=eyes: (eyes, 1.))
            for part, page in ((0., None), (1., .95), (.5, .93), (0., None)):  # where the head seems to point
                self.ctrl._look_aside = lambda *a, p=part, f=page: self.aside(p, f)
                seen.add(round(look(2, "chrome.exe", .05, 8).kwargs["each"][1], 4))
        self.assertEqual(seen, {round(first, 4)})
        self.ctrl._look_aside = lambda *a: self.aside(1., .3)  # a page changed on it, and the user looks at it
        self.assertLess(look(2, "chrome.exe", .05, 60).kwargs["each"][1], first - .05)

    def aside(self, part, page):
        c = self.ctrl
        c.aside_part, c.aside_exe, c.aside.cached = part, "claude.exe" if part else "", None if page is None else Beside.f(page)

    def test_coming_back_finds_the_screen_as_it_was(self):
        # Max, 2026-12-26: 8 % on the main screen, 0 % on the second one, and 2 % back on the main one
        look, c = self.two(), self.ctrl
        c.camera.lit = lambda: .8
        first = look(1, "claude.exe", .95, 40).kwargs["each"]
        look(2, "chrome.exe", .05, 40)
        c.camera.lit = lambda: .95
        for back in range(6):
            for page in (.05, None, .5, .95, .95, .94):  # what is read at first may still be the other screen, or half drawn
                self.assertAlmostEqual(look(1, "claude.exe", page, 1).kwargs["each"][1], first[1], 6)
            self.assertAlmostEqual(look(1, "explorer.exe", .94, 20).kwargs["each"][1], first[1], 6)  # another window, the same light
            second = look(2, "chrome.exe", .95, 2).kwargs["each"]
            self.assertAlmostEqual(second[1], first[1], 6)
            self.assertEqual(second[2], look(2, "chrome.exe", .05, 5).kwargs["each"][2])
        self.assertLess(look(1, "claude.exe", .1, 60).kwargs["each"][1], .01)  # but a dark page is followed

    def test_the_reader_of_the_other_screen_starts_anew_when_they_change_places(self):
        look, c = self.two(), self.ctrl
        look(1, "claude.exe", .95)
        c.aside.cached, c.aside.known = Beside.f(.05), True  # the second screen, looked at before the click on it
        look(2, "chrome.exe", .05, 1)
        self.assertIsNone(c.aside.cached)
        self.assertEqual(c.aside_part, 0)

    def test_all_together_a_look_at_the_other_screen_changes_nothing(self):
        # from Max's notes of 2026-12-26: 25, 12, 0, 13, 25 % within seconds, on the same two pages
        look, c = self.two("picture"), self.ctrl
        look(2, "chrome.exe", .15, 10)
        look(1, "claude.exe", .93, 60)
        first, seen = c.dimming.target, set()
        self.assertGreater(first, .02)
        for part, side in ((.5, .15), (0, None), (.5, None), (1, .15), (.5, .15), (0, None)):
            for _ in range(8):
                c.aside.cached = side and Beside.f(side)
                c.aside_part = part
                look(1, "claude.exe", .93, 1, part=part or 1)
                seen.add(round(c.dimming.target, 6))
        self.assertEqual(len(seen), 1, seen)
        look(1, "claude.exe", .1, 40)
        self.assertLess(c.dimming.target, .01)

    def test_both_halves_of_a_split_screen_get_the_same(self):
        look = self.two()
        whole_ = lambda f: replace(f, whole=.52)
        first = look(1, "claude.exe", whole_(Beside.f(.95, .1, .5)), 60, part=.5).kwargs["each"][1]
        self.assertGreater(first, .02)
        for _ in range(5):
            self.assertAlmostEqual(look(1, "settings.exe", whole_(Beside.f(.1, .95, .5)), 30, part=.5).kwargs["each"][1], first, 6)
            self.assertAlmostEqual(look(1, "claude.exe", whole_(Beside.f(.95, .1, .5)), 30, part=.5).kwargs["each"][1], first, 6)

    def test_the_notes_only_when_asked_for(self):
        look, c = self.two(), self.ctrl
        folder = Path(tempfile.mkdtemp())
        c.state_path = folder / "x.json"
        look(1, "secret-name.exe", .95, 3)
        self.assertFalse((folder / "dimming.log").exists())
        with patch.dict("os.environ", EYECARE_DIM_LOG="1"):
            look(1, "secret-name.exe", .95, 3)
            look(2, "chrome.exe", .05, 3)
        text = (folder / "dimming.log").read_text(encoding="utf-8")
        rows = [json.loads(v) for v in text.splitlines()]
        self.assertEqual([r["use"] for r in rows], [0, 0, 0, 1, 1, 1])
        self.assertNotIn("secret", text)

    @unittest.skipIf(sys.platform == "darwin", "the camera of a Mac does not tell the light of the room")
    def test_the_light_of_the_room_goes_out_for_both(self):
        look, cam = self.two(), self.ctrl.camera
        cam.lit = lambda: 1.
        first = look(1, "claude.exe", .95).kwargs["each"][1]
        cam.lit = lambda: 0.
        self.assertEqual(look(2, "chrome.exe", .05, 60).kwargs["each"][1], first)  # one reading may be wrong
        self.assertGreater(look(2, "chrome.exe", .05, 60).kwargs["each"][1], first + .1)

    def test_the_room_does_not_change_with_the_screen_in_use(self):
        look, c = self.two(), self.ctrl
        look(1, "claude.exe", .95)
        main = c._glow()
        look(2, "chrome.exe", .05)
        both = c._glow()
        look(1, "claude.exe", .95)
        self.assertAlmostEqual(c._glow(), both, delta=.01)
        self.assertLess(both, main)  # now the dark page on the second one is known
        for screen, exe, page in ((2, "chrome.exe", .05), (1, "claude.exe", .95)) * 2:
            look(screen, exe, page, 5)
            self.assertAlmostEqual(c._glow(), both, delta=.01)

    def test_monitors_that_were_set_to_look_alike_count_as_alike(self):
        # Max, 2026-12-26: 95 and 76 are what makes his two monitors equally bright, but white on the second one was never dimmed
        look, c = self.two(), self.ctrl
        c.live.c["backlight"], c.live.c["dim_max"] = "auto", 30
        c.camera.lit = lambda: 1.
        c.backlight = Mock(level=.95, of=lambda s: {1: .95, 2: .76}[s])
        main = look(1, "a.exe", 1.).kwargs["each"][1]
        c.backlight.level = .76
        second = look(2, "b.exe", 1.).kwargs["each"][2]
        self.assertGreater(main, .06)
        self.assertAlmostEqual(second, main, delta=.01)
        c.backlight.of = lambda s: {1: None, 2: .76}[s]  # a main one that does not say
        self.assertEqual(c.backlight_level(), .76)
        c.backlight.of = lambda s: None
        c.backlight.level = None
        self.assertIsNone(c.backlight_level())

    def test_a_game_on_one_screen_stays_bright(self):
        look = self.two()
        game = self.ctrl.live.c["apps"]["fps"][0].casefold()
        look(1, game, .95)
        each = look(2, "code.exe", .95).kwargs["each"]
        self.assertEqual(each[1], 0)
        self.assertGreater(each[2], .1)

    def test_together_when_the_picture_is_darkened(self):
        look = self.two("picture")
        call = look(1, "code.exe", .95)
        self.assertGreater(call.args[0], .1)
        self.assertNotIn("each", call.kwargs)
        self.assertTrue(self.ctrl.state_snapshot()["dim"]["together"])
        self.assertEqual(self.ctrl.state_snapshot()["dim"]["screens"], [])
        self.assertLess(look(2, "chrome.exe", .05).args[0], .01)
        look = self.two()
        self.ctrl.dimmer.refused = True  # one of the monitors cannot
        self.assertNotIn("each", look(1, "code.exe", .95).kwargs)

    def test_a_light_and_a_dark_half(self):
        look = self.two()
        light_ = look(1, "code.exe", Beside.f(.95, .1, .5), 120, part=.5).kwargs["each"][1]
        dark = look(1, "chrome.exe", Beside.f(.1, .95, .5), 120, part=.5).kwargs["each"][1]
        alone = look(1, "code.exe", .95, 120).kwargs["each"][1]
        self.assertTrue(0 < dark <= light_ < alone, (dark, light_, alone))
        self.assertLess(light_ - dark, .12)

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
