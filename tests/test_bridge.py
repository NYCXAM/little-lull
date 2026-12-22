"""Unit tests for the headless Tauri 2 local HTTP+JSON IPC bridge (eyecare.bridge)."""
from http.server import ThreadingHTTPServer
import json
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from eyecare.bridge import HeadlessController, make_handler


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


if __name__ == "__main__":
    unittest.main()
