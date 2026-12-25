"""Desk controls added with the resizable widget: long rounds, bulk edits, reset and reminder holds."""
from datetime import datetime, timedelta
import json
from unittest.mock import patch
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest

from eyecare.bridge import OWN_EXE, THEME_SOUNDS, HeadlessController, _secs
from eyecare.core.archive import Archive
from eyecare.core.workspace import SCALE_RANGE, Desk


def task(text, done=False):
    return dict(text=text, done=done, rounds=0)


def signal(**extra):
    base = dict(session=1, valid=1, releases=0, clicks=0, moving=0, scroll=0, turns=0, idle=0,
                other_active=0, session_slots=0, pad_active=0, no_pad=False)
    return SimpleNamespace(**(base | extra))


class DeskFileTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "desk.json"

    def test_widget_choices_survive_a_restart(self):
        d = Desk(self.path)
        d.set_scale(.6)
        d.data.update(widget_modules=["todo", "today"], widget_layouts={"today": "stack"}, note_height=180, widget_open=True)
        d.write()
        again = Desk(self.path).data
        self.assertEqual(again["widget_scale"], .6)
        self.assertEqual(again["widget_modules"], ["todo", "today"])
        self.assertEqual(again["widget_layouts"], {"today": "stack"})
        self.assertEqual(again["note_height"], 180)
        self.assertTrue(again["widget_open"])

    def test_old_three_step_size_becomes_a_scale(self):
        for size, scale in enumerate((.84, 1., 1.16)):
            self.path.write_text(json.dumps(dict(size=size)), encoding="utf-8")
            self.assertEqual(Desk(self.path).data["widget_scale"], scale)

    def test_scale_stays_within_half_of_small_and_large(self):
        d = Desk()
        d.set_scale(.1)
        self.assertEqual(d.data["widget_scale"], SCALE_RANGE[0])
        self.assertAlmostEqual(SCALE_RANGE[0], .84 / 2)
        d.set_scale(9)
        self.assertEqual(d.data["widget_scale"], 1.16)

    def test_clearing_done_tasks_keeps_the_star_and_can_be_undone(self):
        d = Desk()
        d.data["tasks"] = [task("a", True), task("b"), task("c", True), task("d")]
        d.data["active_task"] = 3
        before = list(d.data["tasks"])
        gone = d.drop_tasks(lambda i, t: t["done"])
        self.assertEqual([t["text"] for t in d.data["tasks"]], ["b", "d"])
        self.assertEqual(d.task["text"], "d")
        d.data["tasks"].append(task("e"))
        d.restore_tasks(gone)
        self.assertEqual(d.data["tasks"][:4], before)
        self.assertEqual(d.task["text"], "d")


class ControllerTest(unittest.TestCase):
    def setUp(self):
        self.c = HeadlessController(testing=True)
        self.c.backend = None
        self.now = datetime(2026, 3, 2, 14, 0)
        self.c.live.u.now = self.now

    def tick(self, exe="code.exe", n=1, **signals):
        for _ in range(n):
            self.now += timedelta(seconds=1)
            self.c.sample((self.now, exe, exe, signal(**signals), -1, -1))

    def test_rounds_may_run_up_to_three_hours(self):
        for asked, kept in ((90, 90), (180, 180), (400, 180), (1, 5)):
            self.c.perform("desk_pom_set", dict(minutes=asked))
            self.assertEqual(self.c.state_snapshot()["desk"]["minutes"], kept)

    def test_smart_hold_waits_but_not_forever(self):
        c, m = self.c, self.c.live
        c.perform("desk_pom_set", dict(minutes=120))
        self.assertFalse(c._pomodoro_hold())
        c.perform("desk_pom_toggle")
        target = m.stamina_state()["effective_target"]
        real = m.stamina_state
        load = [1.5]
        m.stamina_state = lambda: real() | dict(load=load[0] * target, effective_target=target)
        self.assertTrue(c._pomodoro_hold())
        load[0] = 2.1
        self.assertFalse(c._pomodoro_hold())
        c.desk.left = 600  # nearly done, so a little more patience
        self.assertTrue(c._pomodoro_hold())
        m.c["pom_remind"] = "always"
        self.assertFalse(c._pomodoro_hold())
        m.c["pom_remind"], load[0] = "never", 9
        self.assertTrue(c._pomodoro_hold())

    def test_reset_keeps_habits_exclusions_and_the_desk(self):
        c, m = self.c, self.c.live
        c.perform("save_config", dict(config=dict(adaptive_s=3000, pom_remind="never", capture=True, volume=5)))
        c.perform("desk_set_theme", dict(theme=2))
        c.perform("desk_set_sound", dict(preset="wood"))
        c.perform("desk_task_add", dict(text="keep me"))
        m.c["app_off"] = {"secret.exe": ["remind"]}
        m.habits.delay["code"] = 7
        c.perform("reset_config", {})
        self.assertNotEqual(m.c["adaptive_s"], 3000)
        self.assertEqual(m.c["pom_remind"], "smart")
        self.assertEqual((m.c["home_layout"], m.c["ui_sky"]), ("even", True))
        self.assertTrue(m.c["capture"])
        self.assertEqual(m.c["app_off"], {"secret.exe": ["remind"]})
        self.assertEqual(m.habits.delay["code"], 7)
        self.assertEqual(c.desk.data["theme"], 2)
        self.assertEqual(c.desk.data["tasks"][-1]["text"], "keep me")
        self.assertEqual(m.c["sound_preset"], THEME_SOUNDS[2])

    def test_home_layout_is_checked_and_kept(self):
        c, m = self.c, self.c.live
        c.perform("save_config", {"config": {"home_layout": "view", "ui_sky": False}})
        self.assertEqual((m.c["home_layout"], m.c["ui_sky"]), ("view", False))
        for name in ("even", "info", "wide", "immerse", "view"):
            c.perform("save_config", {"config": {"home_layout": name}})
        self.assertEqual(m.c["fps"], 60)
        c.perform("save_config", {"config": {"fps": 30}})
        self.assertEqual(m.c["fps"], 30)
        self.assertEqual(m.c["widget_fullscreen"], "show")
        c.perform("save_config", {"config": {"widget_fullscreen": "hide"}})
        self.assertEqual(m.c["widget_fullscreen"], "hide")
        for wrong in ({"fps": 45}, {"home_layout": "sideways"}, {"widget_fullscreen": True}):
            with self.assertRaises(ValueError):
                c.perform("save_config", {"config": wrong})
        self.assertEqual((m.c["home_layout"], m.c["widget_fullscreen"]), ("view", "hide"))
        c.perform("reset_config", {})
        self.assertEqual(m.c["widget_fullscreen"], "show")

    def test_an_app_taken_off_the_list_has_nothing_of_its_own_left(self):
        c = self.c
        c.perform("set_app_kind", dict(app="claude.exe", kind="用 AI"))
        c.perform("set_app_kind", dict(app="cad.exe", kind="写代码"))
        c.perform("set_app_off", dict(app="claude.exe", off=["dim"]))
        self.assertEqual(c.live.c["app_kinds"]["claude.exe"], "用 AI")
        c.perform("set_app_off", dict(app="claude.exe", off=None))
        self.assertEqual((c.live.c["app_kinds"], c.live.c["app_off"]), ({"cad.exe": "写代码"}, {}))

    def test_app_kinds_are_set_changed_and_kept_on_reset(self):
        c, m = self.c, self.c.live
        c.last_app = "claude.exe"
        c.last_scene_card = dict(title="聊天", evidence="", source="", detail="", can_correct=True)
        self.assertTrue(c.perform("set_app_kind", dict(app=" Claude ", kind="用 AI"))["ok"])
        self.assertEqual(m.c["app_kinds"], {"claude.exe": "用 AI"})
        self.assertEqual((c.last_scene_card["title"], c.last_scene_card["can_correct"]), ("用 AI", False))
        for app, kind in (("", "聊天"), (OWN_EXE, "聊天"), ("x.exe", "胡说")):
            self.assertFalse(c.perform("set_app_kind", dict(app=app, kind=kind))["ok"])
        c.perform("reset_config", {})
        self.assertEqual(m.c["app_kinds"], {"claude.exe": "用 AI"})
        c.perform("set_app_kind", dict(app="claude.exe", kind=""))
        self.assertEqual(m.c["app_kinds"], {})

    def test_a_named_app_is_not_taken_for_a_game(self):
        told = HeadlessController._as_told
        self.assertEqual(told("other", "immersive", "用 AI", True), "other")
        self.assertEqual(told("other", "busy", "写代码", False), "other")
        self.assertEqual(told("other", "immersive", None, True), "immersive")
        self.assertEqual(told("busy", "busy", "用 AI", True), "busy")  # Windows says so itself
        self.assertEqual(told("other", "immersive", "看视频", True), "busy")
        self.assertEqual(told("other", "video", "看视频", False), "video")
        self.assertEqual(told("immersive", "video", "游戏", True), "immersive")
        self.assertEqual(told("locked", "locked", "游戏", True), "locked")

    def test_a_reminder_taken_back_does_not_keep_popping_up(self):
        from eyecare.core.live import Live, defaults
        from eyecare.core.engine import ORDINARY
        self.enterContext(patch.dict(ORDINARY, input=0, visual=0))  # a second counts as one here
        def replay(where, minutes=60):
            now = datetime(2026, 12, 23, 10)
            m, shown = Live(defaults() | dict(adaptive_s=1800, checkin=False), now), []
            for i in range(1, minutes * 60):
                now += timedelta(seconds=1)
                m.sealed = where(i) != "other"  # a game that lets no window over it
                if m.step(now, where(i), "low", lambda: True):
                    shown.append(i)
            return m, shown
        # A moment of such a game every 30 s: first at 30:00, once more, then five minutes apart
        m, shown = replay(lambda i: "busy" if i > 1700 and i % 30 < 3 else "other")
        gaps = [b - a for a, b in zip(shown, shown[1:])]
        self.assertEqual(shown[0], 1800 + 3)
        self.assertTrue(gaps[0] < 60 and all(g >= 300 for g in gaps[1:]), gaps)
        self.assertEqual(sum(m.archive.today["hour_prompt"]), 0 if not m.prompt else 1)
        # One long spell: back ten calm seconds after it ends
        m, shown = replay(lambda i: "immersive" if 1850 < i < 1950 else "other")
        self.assertEqual(shown, [1800, 1959])
        # Never calm for ten seconds: it does not come back
        m, shown = replay(lambda i: "busy" if i > 1805 and i % 9 < 2 else "other")
        self.assertEqual(len(shown), 1)

    def test_a_late_sample_leaves_no_hole_in_the_curve(self):
        from eyecare.core.vision import Frame, Signals
        f = Frame(.8, .98, 1, .9, .02, 0, .8, .7, 18, .01, .3, 1)
        s, now = Signals("2026-12-23"), datetime(2026, 12, 23, 10)
        def tick(i, stamp):
            s.tick(now + timedelta(seconds=i), "other", "low", signal(), 0, 0, (stamp, f, ""), "其他应用")
            return s.exposure or s.cached
        self.assertEqual([bool(tick(i, stamp)) for i, stamp in enumerate((1, 2, 2, 3))], [True] * 4)
        self.assertFalse([tick(i, 3) for i in range(4, 9)][-1])  # a long silence does show

    def test_own_window_is_a_picture_too_but_teaches_nothing(self):
        from eyecare.core.vision import Frame, Signals
        f = Frame(.8, .98, 1, .9, .02, 0, .8, .7, 18, .01, .3, 1)
        s, now = Signals("2026-12-23"), datetime(2026, 12, 23, 10)
        for i in range(5):
            s.tick(now + timedelta(seconds=i), "assistant", "low", signal(), 0, 0, (i + 1, f, ""), "助手")
            self.assertTrue(s.exposure and s.rates)
        self.assertEqual(s.status, "有效")
        self.assertEqual((s.text_baseline.count, s.baseline, sum(s.today.values())), (0, {}, 0))
        m = self.c.live
        before = m.visual_bonus
        m.step(m.u.now + timedelta(seconds=1), "assistant", "low", lambda: False, rates={"bright": .2}, frame=f)
        self.assertGreater(m.visual_bonus, before)

    def test_bulk_clear_and_undo_actions(self):
        c = self.c
        c.desk.data["tasks"] = [task("a", True), task("b"), task("c", True)]
        self.assertEqual(c.perform("desk_tasks_clear_done", {})["removed"], 2)
        self.assertEqual(len(c.desk.data["tasks"]), 1)
        c.perform("desk_tasks_undo_clear", {})
        self.assertEqual([t["text"] for t in c.desk.data["tasks"]], ["a", "b", "c"])

    def test_widget_options_are_cleaned(self):
        c = self.c
        c.perform("desk_widget_config", dict(widget_modules=["hours", "nope", "hours", "note"], layout=dict(note="x", nope="y"), note_height=9999))
        d = c.state_snapshot()["desk"]
        self.assertEqual(d["widget_modules"], ["hours", "note"])
        self.assertEqual(d["widget_layouts"], {"note": "x"})
        self.assertEqual(d["note_height"], 600)

    def test_card_stays_while_moving_between_ordinary_apps(self):
        c, m = self.c, self.c.live
        c.can_deliver = lambda exe: True
        m.c["adaptive_s"] = m.c["fixed_s"] = 60
        for i in range(400):
            self.tick(("code.exe", "explorer.exe")[i // 5 % 2])
            if m.prompt:
                break
        self.assertTrue(m.prompt)
        first = m.prompt
        for i in range(30):
            self.tick(("chrome.exe", "code.exe")[i // 3 % 2])
        self.assertIs(m.prompt, first)

    def test_own_window_does_not_replace_the_last_app(self):
        self.tick("code.exe", 5)
        card = self.c.last_scene_card
        self.tick(OWN_EXE, 5)
        self.assertEqual(self.c.last_app, "code.exe")
        self.assertIs(self.c.last_scene_card, card)

    def test_returning_reports_how_long_the_user_was_away(self):
        self.c.live.pending_return = dict(seconds=420)
        self.assertEqual(self.c.state_snapshot()["live"]["pending_return"]["away_s"], 420)

    def test_durations_read_naturally(self):
        self.assertEqual([_secs(v) for v in (45, 1200, 90, 3700)], ["45 秒", "20 分钟", "1 分 30 秒", "1 小时 1 分"])


class ExtraLoadTest(unittest.TestCase):
    def test_extra_is_load_beyond_the_time_spent(self):
        a = Archive({}, datetime(2026, 3, 2, 14, 0))
        a.today.update(hours=[0.] * 24, hour_use_s=[0.] * 24)
        a.today["hours"][10], a.today["hour_use_s"][10] = 1800., 1200.
        a.today["hours"][11] = 900.  # an older record without a duration
        p = a.peak_profile()
        self.assertAlmostEqual(p["avg_extra_s"][10], 600.)
        self.assertEqual(p["avg_extra_s"][11], 0.)


if __name__ == "__main__":
    unittest.main()
