"""Unit tests for the headless Tauri 2 local HTTP+JSON IPC bridge (eyecare.bridge)."""
from datetime import datetime, timedelta
from http.server import ThreadingHTTPServer
import json
import threading
import unittest
from unittest.mock import MagicMock
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from eyecare.bridge import HeadlessController, make_handler
from eyecare.core.inputs import Summary
from eyecare.core.vision import Frame
from eyecare.platforms import Availability, WindowInfo


class TestLocalBridge(unittest.TestCase):
    def setUp(self):
        self.token = "test-secret-token"
        self.ctrl = HeadlessController(testing=True)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(self.ctrl, self.token))
        self.port = self.server.server_address[1]
        self.base = f"http://127.0.0.1:{self.port}"
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)

    def _get(self, path, token=None):
        headers = {}
        if token is not None:
            headers["X-EyeCare-Token"] = token
        req = Request(f"{self.base}{path}", headers=headers, method="GET")
        with urlopen(req, timeout=3) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))

    def _post(self, path, body, token=None):
        headers = {"Content-Type": "application/json"}
        if token is not None:
            headers["X-EyeCare-Token"] = token
        req = Request(f"{self.base}{path}", data=json.dumps(body).encode("utf-8"), headers=headers, method="POST")
        with urlopen(req, timeout=3) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))

    def test_auth_enforced_and_health_ok(self):
        with self.assertRaises(HTTPError) as ctx:
            self._get("/api/health", token="wrong-token")
        self.assertEqual(ctx.exception.code, 401)

        code, data = self._get("/api/health", token=self.token)
        self.assertEqual(code, 200)
        self.assertTrue(data["ok"])

    def test_state_snapshot_contains_all_phase1_to_4_sections(self):
        code, snap = self._get("/api/state", token=self.token)
        self.assertEqual(code, 200)
        self.assertIn("live", snap)
        self.assertIn("signals", snap)
        self.assertIn("desk", snap)
        self.assertIn("analytics", snap)
        self.assertIn("config", snap)
        self.assertIn("stamina", snap["live"])
        self.assertIn("ml", snap["analytics"])
        self.assertIn("timing_rows", snap["analytics"])
        self.assertEqual(snap["config"]["max_break_s"], 120)

    def test_desk_theme_pomodoro_todo_and_widget_customization(self):
        # Switch world theme to Vinyl Tea Room (3)
        _, res = self._post("/api/action", {"action": "desk_set_theme", "payload": {"theme": 3}}, token=self.token)
        self.assertTrue(res["ok"])
        self.assertEqual(res["state"]["desk"]["theme"], 3)

        # Drag Pomodoro ring to 40 min & toggle running
        _, res = self._post("/api/action", {"action": "desk_pom_set", "payload": {"minutes": 40}}, token=self.token)
        self.assertEqual(res["state"]["desk"]["minutes"], 40)
        self.assertEqual(res["state"]["desk"]["left"], 2400)

        # Add, focus, and check off a Todo
        self._post("/api/action", {"action": "desk_task_add", "payload": {"text": "测试不规则黑胶摆件"}}, token=self.token)
        _, res = self._post("/api/action", {"action": "desk_task_toggle", "payload": {"index": 0}}, token=self.token)
        self.assertTrue(res["state"]["desk"]["tasks"][0]["done"])

        # Customize Large desktop widget modules & hide charts
        _, res = self._post(
            "/api/action",
            {
                "action": "desk_widget_config",
                "payload": {"scale": 1.16, "show_charts": False, "widget_modules": ["pomodoro", "todo", "stamina"]},
            },
            token=self.token,
        )
        self.assertAlmostEqual(res["state"]["desk"]["scale"], 1.16)
        self.assertFalse(res["state"]["desk"]["show_charts"])
        self.assertEqual(res["state"]["desk"]["widget_modules"], ["pomodoro", "todo", "stamina"])

    def test_sound_choice_is_remembered_per_theme(self):
        def act(action, **payload):
            return self._post("/api/action", {"action": action, "payload": payload}, token=self.token)[1]

        self.assertEqual(act("desk_set_theme", theme=3)["state"]["config"]["sound_preset"], "bowl")
        self.assertEqual(act("desk_set_sound", preset="wood")["state"]["config"]["sound_preset"], "wood")
        # Another theme keeps its own voice, and coming back restores the choice.
        self.assertEqual(act("desk_set_theme", theme=0)["state"]["config"]["sound_preset"], "drop")
        self.assertEqual(act("desk_set_theme", theme=3)["state"]["config"]["sound_preset"], "wood")
        # Saving the settings form pairs the voice with the current theme too.
        act("save_config", config={"sound_preset": "bell"})
        act("desk_set_theme", theme=1)
        self.assertEqual(act("desk_set_theme", theme=3)["state"]["config"]["sound_preset"], "bell")
        self.assertFalse(act("desk_set_sound", preset="missing")["ok"])

    def test_rest_and_natural_rest_actions(self):
        _, res = self._post("/api/action", {"action": "start_rest"}, token=self.token)
        self.assertTrue(res["ok"])
        self.assertIsNotNone(res["state"]["live"]["rest"])

        _, res = self._post("/api/action", {"action": "complete_rest", "payload": {"elapsed": 75}}, token=self.token)
        self.assertTrue(res["ok"])
        self.assertIsNone(res["state"]["live"]["rest"])

        _, res = self._post("/api/action", {"action": "mark_rested", "payload": {"seconds": 120}}, token=self.token)
        self.assertTrue(res["ok"])
        self.assertIn("已", res["note"])


class _FakeMonitor:
    def __init__(self):
        self.closed = False

    def running(self):
        return not self.closed

    def sample(self, window_id=None):
        return 0.0, None, "waiting"

    def close(self):
        self.closed = True


class TestBridgeCaptureSwitch(unittest.TestCase):
    def _make_controller(self, *, is_game_app=None):
        ctrl = HeadlessController(testing=True)
        ctrl.live.c["capture_authorized"] = True
        ctrl.live.c["capture_games"] = False
        b = MagicMock()
        b.BROWSERS = {"msedge.exe", "chrome.exe"}
        b.CAPTURE_HELP = "help"
        b.capture_stopped.return_value = False
        b.notification_state.return_value = Availability.AVAILABLE
        b.time_zone.return_value = "UTC"
        b.count_game_keys.return_value = None
        if is_game_app is not None:
            b.is_game_app = is_game_app
        else:
            b.is_game_app.return_value = False
        created = []

        def make_mon(cfg, beside=False):
            m = _FakeMonitor()
            created.append(m)
            return m

        b.Monitor.side_effect = make_mon
        ctrl.backend = b
        ctrl.backlight = ctrl.dimmer = ctrl.game_process = None
        now = datetime(2026, 3, 2, 14, 0, 0)
        ctrl.live.u.now = now
        mon = _FakeMonitor()
        ctrl.monitor = mon
        ctrl.capture_requested = True
        return ctrl, b, mon, created, now

    def _tick(self, ctrl, b, now, before, exe, wid, *, session=1):
        b.foreground_id.return_value = wid
        b.foreground_exe.return_value = exe
        b.snapshot.return_value = WindowInfo(wid, False, False, 96, 109)
        ctrl.sample((now, before, exe, Summary(releases=1, clicks=0, valid=1, session=session), -1, -1))

    def test_single_app_switch_does_not_stop_capture(self):
        ctrl, b, mon, created, now = self._make_controller()
        self._tick(ctrl, b, now + timedelta(seconds=1), "code.exe", "code.exe", 101)
        self.assertIs(ctrl.monitor, mon)
        self.assertFalse(mon.closed)

        # Switching apps marks ctx="unknown" for one second, which must keep the running monitor alive.
        self._tick(ctrl, b, now + timedelta(seconds=2), "code.exe", "msedge.exe", 202)
        self.assertIs(ctrl.monitor, mon)
        self.assertFalse(mon.closed)
        self.assertEqual(len(created), 0)

        self._tick(ctrl, b, now + timedelta(seconds=3), "msedge.exe", "msedge.exe", 202)
        self.assertIs(ctrl.monitor, mon)
        self.assertFalse(mon.closed)
        self.assertEqual(len(created), 0)

    def test_first_reading_in_the_second_of_the_switch_is_kept(self):
        """On a still page the helper says `no_update` after its first reading, so that one must not get lost."""
        page = Frame(.9, .95, 1, .8, .02, 0, .8, .3, 12, 0, .2, 3, 0, 1)
        ctrl, b, mon, _, now = self._make_controller()
        self._tick(ctrl, b, now + timedelta(seconds=1), "code.exe", "code.exe", 101)
        mon.sample = lambda window_id=None: (1.0, page, "")
        self._tick(ctrl, b, now + timedelta(seconds=2), "code.exe", "msedge.exe", 202)
        self.assertIsNone(ctrl.signals.cached)  # the second of the switch itself does not count
        mon.sample = lambda window_id=None: (2.0, None, "no_update")
        self._tick(ctrl, b, now + timedelta(seconds=3), "msedge.exe", "msedge.exe", 202)
        self.assertEqual(ctrl.signals.cached, page)

        # But never for another window than the one it was taken from.
        ctrl, b, mon, _, now = self._make_controller()
        mon.sample = lambda window_id=None: (1.0, page, "")
        self._tick(ctrl, b, now + timedelta(seconds=1), "code.exe", "msedge.exe", 202)
        mon.sample = lambda window_id=None: (2.0, None, "no_update")
        self._tick(ctrl, b, now + timedelta(seconds=2), "msedge.exe", "msedge.exe", 303)
        self.assertIsNone(ctrl.signals.cached)

    def test_unknown_without_running_monitor_does_not_start_prematurely(self):
        ctrl, b, _mon, created, now = self._make_controller()
        ctrl.monitor = None
        ctrl.capture_requested = True
        self._tick(ctrl, b, now + timedelta(seconds=1), "code.exe", "msedge.exe", 202)
        self.assertIsNone(ctrl.monitor)
        self.assertEqual(len(created), 0)

    def test_locked_missing_excluded_and_game_still_stop_capture(self):
        # Locked session
        ctrl, b, mon, _, now = self._make_controller()
        self._tick(ctrl, b, now + timedelta(seconds=1), "code.exe", "code.exe", 101, session=0)
        self.assertIsNone(ctrl.monitor)
        self.assertTrue(mon.closed)

        # Missing session (and >3s time gap)
        ctrl, b, mon, _, now = self._make_controller()
        self._tick(ctrl, b, now + timedelta(seconds=1), "code.exe", "code.exe", 101, session=-1)
        self.assertIsNone(ctrl.monitor)
        self.assertTrue(mon.closed)

        ctrl, b, mon, _, now = self._make_controller()
        self._tick(ctrl, b, now + timedelta(seconds=10), "code.exe", "code.exe", 101, session=1)
        self.assertIsNone(ctrl.monitor)
        self.assertTrue(mon.closed)

        # Excluded ("不检测") app stops immediately, even on the switch second
        ctrl, b, mon, _, now = self._make_controller()
        ctrl.live.c["app_off"] = {"secret.exe": ["watch"]}
        self._tick(ctrl, b, now + timedelta(seconds=1), "code.exe", "secret.exe", 303)
        self.assertIsNone(ctrl.monitor)
        self.assertTrue(mon.closed)

        # Configured game (capture_games=False)
        ctrl, b, mon, _, now = self._make_controller()
        ctrl.live.c["apps"]["fps"] = ["cs2.exe"]
        self._tick(ctrl, b, now + timedelta(seconds=1), "cs2.exe", "cs2.exe", 404)
        self.assertIsNone(ctrl.monitor)
        self.assertTrue(mon.closed)

        # Platform-detected game (e.g. macOS LSApplicationCategoryType)
        ctrl, b, mon, _, now = self._make_controller(is_game_app=lambda exe: exe == "com.example.game")
        self._tick(ctrl, b, now + timedelta(seconds=1), "com.example.game", "com.example.game", 505)
        self.assertIsNone(ctrl.monitor)
        self.assertTrue(mon.closed)


if __name__ == "__main__":
    unittest.main()
