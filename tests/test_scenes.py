from datetime import datetime, timedelta, timezone
import unittest

from eyecare.core.checkin import Checkin
from eyecare.core.daylight import CITY_ZONE, NEAR, ZONES, daylight, settle, sky, zone_offset
from eyecare.core.inputs import Summary
from eyecare.core.live import Live, category, defaults, upgrade, validate
from eyecare.core.scenes import CHOICES, GameKind, Scenes, app_key, page_kinds
from eyecare.core.vision import Frame, TextBaseline, visual_rate

NOW = datetime(2026, 12, 22, 10, 0, 0)
LAYOUT = (.6, .8, .8, .5, .7, .7, .7, .6, .9, .9, .9, .9) + (.02,) * 8 + (.5,) * 4 + (.3, .05, .02, .2)


def frame(**changes):
    values = dict(p10=.8, median=.98, p90=1, bright=.9, saturation=.02, tint=0, contrast=.8, text=.7, height=18,
                  change=.01, density=.3, cost=1, cluster=0, unchanged=0, layout=LAYOUT)
    return Frame(**values | changes)


class SceneTests(unittest.TestCase):
    def run_for(self, scenes, exe, f, seconds=40, **rhythm):
        for _ in range(seconds):
            out = scenes.tick(1, exe, f, **rhythm)
        return out

    def test_page_numbers(self):
        kinds = page_kinds(frame())
        self.assertAlmostEqual(sum(kinds.values()), 1, places=6)
        self.assertEqual(page_kinds(frame(layout=())), {})

    def test_app_and_rhythm(self):
        self.assertEqual(self.run_for(Scenes(), "code.exe", None, typed=True)[0], "写代码")
        self.assertEqual(self.run_for(Scenes(), "winword.exe", frame(), typed=True)[0], "写文档")
        self.assertEqual(self.run_for(Scenes(), "excel.exe", None, clicks=True)[0], "填表格")
        # Nothing to go by: say so.
        self.assertEqual(self.run_for(Scenes(), "strange.exe", None), ("其他", "弱"))
        self.assertEqual(self.run_for(Scenes(), "chrome.exe", None)[0], "其他")

    def test_correction_is_remembered_without_names(self):
        scenes = Scenes()
        self.run_for(scenes, "strange.exe", frame())
        for _ in range(3):
            scenes.learn(*scenes.last, "聊天")
        saved = scenes.snapshot()
        self.assertNotIn("strange", str(saved))
        again = Scenes(saved)
        self.assertEqual(self.run_for(again, "strange.exe", frame())[0], "聊天")
        self.assertIn(app_key("STRANGE.exe"), saved["apps"])

    def test_no_flicker(self):
        scenes = Scenes()
        self.run_for(scenes, "chrome.exe", frame(), wheel=True)
        before = scenes.label
        changes = 0
        for i in range(60):  # one odd frame every ten seconds
            changes += scenes.tick(1, "chrome.exe", frame(text=0, density=0, saturation=.6) if i % 10 == 0 else frame(), wheel=i % 5 == 0)[0] != before
        self.assertEqual(changes, 0)

    def test_live_saves_scene_time_and_learns(self):
        m = Live(defaults(), NOW)
        for i in range(60):
            fine = m.scenes.tick(1, "winword.exe", frame(), typed=i % 2 == 0)
            m.step(m.u.now + timedelta(seconds=1), "other", "low", lambda: True, frame=frame(), fine=fine, active_input=True)
        spent = {k: sum(v.values()) for k, v in m.archive.today["scenes"].items()}
        self.assertGreater(spent[m.scenes.label], 40)
        entry = m.timeline.entries[-1]
        self.assertIn(entry["scene"], CHOICES)
        self.assertTrue(m.annotate_timeline(entry["id"], "聊天"))
        self.assertEqual((entry["scene"], entry["task"]), ("聊天", "其他"))
        self.assertEqual(m.scenes.apps[app_key("winword.exe")], {"聊天": 1})


class GameKindTests(unittest.TestCase):
    def play(self, pad=-1, f=None, **values):
        kind = GameKind()
        s = Summary(valid=1, **values)
        for _ in range(60):
            kind.tick(s, f, pad)
        return kind.label

    def test_styles(self):
        picture = frame(change=.6, aim=0, mid=.3, rim=.35)
        self.assertEqual(self.play(rights=1, skills=1, move_keys=0, cursor=1, moving=12, clicks=1, f=picture), "MOBA")
        self.assertEqual(self.play(skills=0, move_keys=12, cursor=0, moving=12, clicks=1, f=picture), "射击")
        self.assertEqual(self.play(skills=0, move_keys=0, cursor=0, moving=2, f=frame(change=.6, aim=30, mid=.3, rim=.3)), "射击")
        self.assertEqual(self.play(pad=6, skills=0, move_keys=0, cursor=0, moving=0, pad_active=9,
                                   f=frame(change=.6, aim=0, mid=.12, rim=.5)), "竞速")
        self.assertEqual(self.play(skills=0, move_keys=0, cursor=1, moving=6, clicks=1, f=picture), "")


class LoadTests(unittest.TestCase):
    def rate(self, f, night=False, backlight=.7):
        baseline = TextBaseline()
        for _ in range(200):
            baseline.observe(frame(height=16))
        return sum(visual_rate(f, night, 0, [0] * 10, baseline=baseline, backlight=backlight).values())

    def test_hard_pages_shorten_the_round(self):
        calm = frame(p10=.1, median=.12, p90=.3, bright=0, contrast=.3, text=.15, height=24, density=.03)
        hard = frame(height=11, density=.45, text=.9)
        self.assertGreater(30 / (1 + self.rate(calm)), 29)
        self.assertLess(30 / (1 + self.rate(hard, True, .95)), 22)
        self.assertGreater(30 / (1 + self.rate(hard, True, 1.)), 17)

    def test_backlight_and_faint_text(self):
        page = frame()
        self.assertGreater(self.rate(page, backlight=.95), self.rate(page, backlight=.3) + .04)
        self.assertGreater(self.rate(frame(faint=.5)), self.rate(page) + .08)

    def test_old_height_baseline_is_measured_again(self):
        self.assertEqual(TextBaseline(dict(count=500, heights={"13": 500})).count, 0)
        kept = TextBaseline(TextBaseline().snapshot() | dict(count=500, heights={"18": 500}))
        self.assertTrue(kept.ready)


class CheckinTests(unittest.TestCase):
    def row(self, ratio, answer, visual=0):
        return dict(day="d", hour=9, ratio=ratio, base=ratio * 1000, daily=0, input=0, visual=visual, debt=0, answer=answer)

    def test_rare_and_backs_off(self):
        c, t = Checkin(), NOW
        self.assertFalse(c.due(t, .1))
        self.assertTrue(c.due(t, .9))
        c.ask(t, {})
        self.assertFalse(c.due(t + timedelta(hours=2), .9))
        for _ in range(c.SHOW_S):
            c.tick()
        self.assertIsNone(c.pending)
        self.assertEqual(c.skipped, 1)
        self.assertFalse(c.due(t + timedelta(hours=5), .9))
        self.assertTrue(c.due(t + timedelta(hours=7), .9))
        c.ask(t + timedelta(hours=7), {})
        c.withdraw()
        self.assertEqual(len(c.asked), 1)

    def test_validation_finds_the_screen_share(self):
        c = Checkin()
        # Same screen time every round; only the pages differ, and so do the eyes.
        for i in range(12):
            c.pending = self.row(.6, None, visual=(i % 3) * 200)
            self.assertTrue(c.answer(i % 3))
        s = c.summary()
        self.assertTrue(s["ready"])
        self.assertEqual((s["match"], s["time_match"]), (1, .5))
        self.assertTrue(.6 <= c.gain <= 1.6)
        # Answers that contradict the screen part turn it down, within limits.
        c = Checkin()
        for i in range(40):
            c.pending = self.row(.3 + .2 * (i % 3), None, visual=(2 - i % 3) * 260)
            c.answer(i % 3)
        self.assertTrue(.6 <= c.gain < .85)

    def test_live_asks_only_when_calm(self):
        m = Live(defaults(), NOW)
        m.ctx, m.u.streak = "other", 1600
        self.assertFalse(m.ask_eyes(0))
        self.assertTrue(m.ask_eyes(5))
        m.prompt = "x"
        self.assertFalse(m.ask_eyes(5))
        self.assertIsNone(m.checkin.pending)
        self.assertEqual(m.checkin.skipped, 0)


class AppKindTests(unittest.TestCase):
    def test_ai_apps_are_known_without_being_told(self):
        s = Scenes()
        for _ in range(40):
            label, sure = s.tick(1, "claude.exe", frame(), typed=False)
        self.assertEqual(label, "用 AI")
        self.assertNotEqual(sure, "弱")

    def test_the_users_word_beats_the_list(self):
        c = defaults() | dict(app_kinds={"cs2.exe": "聊天", "mygame.exe": "游戏", "claude.exe": "用 AI", "muted.exe": "写代码"}, app_off={"muted.exe": ["watch"], "cs2.exe": ["watch"]})
        self.assertEqual([category(e, c) for e in ("cs2.exe", "mygame.exe", "claude.exe", "muted.exe", "code.exe")],
                         ["other", "immersive", "other", "other", "code"])


class SkyTests(unittest.TestCase):
    def tearDown(self):
        settle("")

    def test_every_zone_has_a_day(self):
        for zone in [*ZONES, *NEAR, "UTC+12", ""]:
            settle(zone)
            for month in (6, 12):
                day = datetime(2026, month, 21, 12, tzinfo=timezone(timedelta(minutes=zone_offset(NEAR.get(zone, zone), datetime(2026, month, 21).date()) if NEAR.get(zone, zone) in ZONES else 720)))
                for c in ({}, dict(zone=zone) if zone in ZONES else {}):
                    here = sky(c, day)
                    self.assertGreater(here["set"] - here["rise"], 5 * 60, (zone, c))
                    self.assertLess(here["set"] - here["rise"], 20 * 60, (zone, c))
                    self.assertNotEqual((here["rise"], here["set"]), (420, 1080), (zone, c))

    def test_summer_time(self):
        def ahead(zone, *day):
            return zone_offset(zone, datetime(2026, *day).date())
        self.assertEqual([ahead("Eastern Standard Time", *d) for d in ((3, 7), (3, 8), (10, 31), (11, 1))], [-300, -240, -240, -300])
        self.assertEqual([ahead("GMT Standard Time", *d) for d in ((3, 28), (3, 29), (10, 24), (10, 25))], [0, 60, 60, 0])
        self.assertEqual([ahead("AUS Eastern Standard Time", *d) for d in ((1, 1), (4, 4), (4, 5), (10, 3), (10, 4))], [660, 660, 600, 600, 660])
        self.assertEqual(ahead("China Standard Time", 7, 1), 480)

    def test_old_cities_become_their_zone(self):
        self.assertEqual(len(CITY_ZONE), 55)
        self.assertTrue(set(CITY_ZONE.values()) | set(NEAR.values()) <= set(ZONES))
        for city, zone in (("深圳", "China Standard Time"), ("乌鲁木齐", "China West"), ("纽约", "Eastern Standard Time"), ("", ""), ("亚特兰蒂斯", "")):
            old = {k: v for k, v in defaults().items() if k != "zone"} | dict(city=city, home_time=True)
            c = upgrade(old)
            self.assertEqual(c["zone"], zone)
            self.assertFalse({"city", "home_time"} & set(c))
            validate(c)
            self.assertEqual(upgrade(c)["zone"], zone)
        with self.assertRaises(ValueError):
            validate(defaults() | dict(zone="Mars"))

    def test_sun_at_home_and_elsewhere(self):
        east = datetime(2026, 12, 22, 9, 0, tzinfo=timezone(timedelta(hours=-5)))
        self.assertEqual(sky({}, east)["here"], "")
        guess = sky({}, east)
        settle("Eastern Standard Time")
        here = sky({}, east)  # New York itself: 7:17 and 16:32
        self.assertAlmostEqual(here["rise"], 7 * 60 + 17, delta=15)
        self.assertAlmostEqual(here["set"], 16 * 60 + 32, delta=20)
        self.assertLess(abs(guess["rise"] - here["rise"]), 25)
        self.assertEqual((here["now"], here["here"]), (540, "美国东部"))
        self.assertEqual({**sky(dict(zone="Eastern Standard Time"), east)}, here)
        far = sky(dict(zone="China Standard Time"), east)  # 22:00 there, long dark
        self.assertEqual((far["now"], far["clock"]), (22 * 60, "22:00"))
        self.assertLess(far["set"], 18 * 60)
        self.assertTrue(daylight(defaults(), east)[0])
        self.assertFalse(daylight(defaults() | dict(zone="China Standard Time"), east)[0])
