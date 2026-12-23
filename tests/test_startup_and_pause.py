"""Pausing, themes saved by earlier versions, the sign-in entry and the shell/bridge lifetime."""
from datetime import datetime, timedelta
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from eyecare.bridge import HeadlessController
from eyecare.core.config import ROOT
from eyecare.core.live import Live, defaults
from eyecare.core.workspace import Desk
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


class LifetimeTests(unittest.TestCase):
    def test_sign_in_entry_is_quoted_and_quiet(self):
        self.assertEqual(startup_command(r"C:\My Apps\eye.exe"), r'"C:\My Apps\eye.exe" --tray')

    def test_bridge_ends_with_its_shell(self):
        env = os.environ | {"PYTHONUTF8": "1"}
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
