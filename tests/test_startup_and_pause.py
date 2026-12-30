"""Pausing, themes saved by earlier versions, the sign-in entry and the shell/bridge lifetime."""
from datetime import datetime, timedelta
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from eyecare.bridge import SHARED_SOUNDS, THEME_SOUNDS, HeadlessController
from eyecare.core.config import ROOT
from eyecare.core.live import Live, defaults
from eyecare.core.workspace import Desk
if sys.platform == "win32":
    from eyecare.platforms.windows.integration import startup_command

NOW = datetime(2026, 12, 22, 10, 0)


def run(m, seconds, ctx="other"):
    for _ in range(seconds):
        m.step(m.u.now + timedelta(seconds=1), ctx, "normal", lambda: True, active_input=True)


class PauseTests(unittest.TestCase):
    def test_pause_freezes_the_clock_and_resumes_where_it_was(self):
        m = Live(defaults(), NOW)
        run(m, 120)
        before = (m.u.streak, m.u.daily, m.estimate())
        m.paused = True
        run(m, 300)
        self.assertEqual((m.u.streak, m.u.daily, m.estimate()), before)
        self.assertFalse(m.u.idle_paused)
        m.paused = False
        run(m, 10)
        self.assertEqual(m.u.streak, before[0] + 10)
        self.assertIsNone(m.pending_return)

    def test_a_card_put_off_and_the_time_between_two_cards_wait_too(self):
        def due(m):
            while not m.prompt:
                run(m, 1)

        def rest(m, seconds):
            m.action("start")
            run(m, seconds)
            m.action("complete", elapsed=seconds)

        for name, then in dict(put_off=lambda m: m.action("snooze"), untouched=lambda m: m.fade(), on_the_screen=lambda m: None,
                               rested=lambda m: rest(m, 60), broken_off=lambda m: rest(m, 5)).items():
            with self.subTest(name):
                m = Live(defaults(), NOW)
                due(m)
                then(m)
                if not m.prompt:
                    run(m, 20)
                m.paused = True
                m.cancel()
                left = m.estimate()
                self.assertGreater(left, 0)
                run(m, 900, "code")
                self.assertEqual(m.estimate(), left)
                m.paused = False
                run(m, 10)
                self.assertEqual(m.estimate(), left - 10)

    def test_a_rest_during_the_pause_still_ends(self):
        m = Live(defaults(), NOW)
        run(m, 600)
        m.paused = True
        m.action("start")
        run(m, 60)
        self.assertEqual(m.t - m.rest[1], 60)

    def test_a_long_lock_still_counts_as_a_rest_while_paused(self):
        m = Live(defaults(), NOW)
        run(m, 120)
        m.paused = True
        run(m, m.c["away_reset_s"] + 1, "locked")
        self.assertEqual(m.u.streak, 0)

    def test_button_reports_the_state(self):
        c = HeadlessController(testing=True)
        self.assertTrue(c.perform("toggle_pause")["paused"])
        self.assertTrue(c.state_snapshot()["live"]["paused"])
        self.assertFalse(c.perform("toggle_pause")["paused"])


class DeskTests(unittest.TestCase):
    def test_older_desk_moves_to_the_new_default_once(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "desk.json"
            path.write_text(json.dumps(dict(theme=2, note="hi")), encoding="utf-8")
            desk = Desk(path)
            self.assertEqual((desk.data["theme"], desk.data["note"]), (4, "hi"))
            desk.data["theme"] = 2
            desk.write()
            self.assertEqual(Desk(path).data["theme"], 2)

    def test_scene_choice_is_kept(self):
        c = HeadlessController(testing=True)
        c.perform("desk_widget_config", dict(vista="duanqiao"))
        self.assertEqual(c.state_snapshot()["desk"]["vista"], "duanqiao")
        c.perform("desk_set_theme", dict(theme=4))  # the same theme again
        self.assertEqual(c.state_snapshot()["desk"]["vista"], "duanqiao")
        c.perform("desk_set_theme", dict(theme=5))
        self.assertEqual(c.state_snapshot()["desk"]["vista"], "")

    def test_time_of_day_is_kept_until_it_follows_the_clock_again(self):
        c = HeadlessController(testing=True)
        phase = lambda: c.state_snapshot()["desk"]["vista_phase"]
        for value, want in (("night", "night"), ("noon", "night"), ("", "")):
            c.perform("desk_widget_config", dict(vista_phase=value))
            self.assertEqual(phase(), want)
        c.perform("desk_widget_config", dict(vista_phase="dusk"))
        c.perform("desk_widget_config", dict(vista="su"))
        self.assertEqual(phase(), "dusk")
        c.perform("desk_set_theme", dict(theme=10))
        self.assertEqual(phase(), "")

    def test_own_voices_leave_the_pairs_you_made(self):
        self.assertEqual(len(set(THEME_SOUNDS)), 12)
        c = HeadlessController(testing=True)
        c.desk.data.update(sounds=[*SHARED_SOUNDS], voice_rev=0, theme=4)
        c.desk.data["sounds"][5] = "bell"  # chosen by hand
        for _ in range(2):
            c._ensure_desk_extensions()
            want = [*THEME_SOUNDS]
            want[5] = "bell"
            self.assertEqual(c.desk.data["sounds"], want)
        c.perform("desk_set_sound", dict(preset=SHARED_SOUNDS[4]))  # the old voice again, on purpose
        c._ensure_desk_extensions()
        self.assertEqual(c.desk.data["sounds"][4], SHARED_SOUNDS[4])

    def test_a_theme_that_is_new_since_the_file_was_saved_gets_its_own_voice(self):
        c = HeadlessController(testing=True)
        for voice_rev in (0, 1):
            c.desk.data.update(sounds=[*(SHARED_SOUNDS, THEME_SOUNDS)[voice_rev][:11]], voice_rev=voice_rev, theme=11)
            c._ensure_desk_extensions()
            self.assertEqual(c.desk.data["sounds"], [*THEME_SOUNDS])
            self.assertEqual(c.live.c["sound_preset"], "platform")

    def test_scenes_that_moved_to_the_lake_theme_are_followed(self):
        moved = [((4, "santan"), (10, "santan")), ((4, "leifeng"), (10, "leifeng")), ((10, "bench"), (10, "bench")),
                 ((4, "su"), (4, "su")), ((4, ""), (4, "")), ((4, "gone"), (4, "gone")), ((7, "santan"), (7, "santan"))]
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "desk.json"
            for (theme, vista), want in moved:
                path.write_text(json.dumps(dict(theme=theme, vista=vista, theme_rev=1, note="hi", minutes=40)), encoding="utf-8")
                for _ in range(2):  # reading it again changes nothing more
                    desk = Desk(path)
                    self.assertEqual((desk.data["theme"], desk.data["vista"]), want)
                    self.assertEqual((desk.data["note"], desk.data["minutes"]), ("hi", 40))
                    desk.write()


class LifetimeTests(unittest.TestCase):
    @unittest.skipUnless(sys.platform == "win32", "Windows startup registry command test")
    def test_sign_in_entry_is_quoted_and_quiet(self):
        self.assertEqual(startup_command(r"C:\My Apps\eye.exe"), r'"C:\My Apps\eye.exe" --tray')

    def test_bridge_ends_with_its_shell(self):
        with tempfile.TemporaryDirectory() as folder:
            env = os.environ | {
                "PYTHONUTF8": "1",
                "EYECARE_DATA": folder,
                "LOCALAPPDATA": folder,
            }
            p = subprocess.Popen([sys.executable, "-m", "eyecare.bridge", "--demo", "--attached"], cwd=ROOT.parent, env=env,
                                 stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
            try:
                self.assertTrue(p.stdout.readline())
                p.stdin.close()
                p.wait(12)
            finally:
                if p.poll() is None:
                    p.kill()
                p.stdout.close()


if __name__ == "__main__":
    unittest.main()
