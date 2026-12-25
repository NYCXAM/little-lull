"""Cross-platform unit tests for the macOS desktop adapter using fake helper output."""
from datetime import datetime, timedelta
import io
import json
import os
from pathlib import Path
import queue
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import MagicMock

from eyecare.core.daylight import NEAR, ZONES
from eyecare.core.inputs import Summary
from eyecare.core.live import defaults
from eyecare.core.vision import REASONS
from eyecare.bridge import OWN_EXE, HeadlessController
from eyecare.platforms import Availability, WindowInfo
from eyecare.platforms.mac import apps, capture, helper, services, timezones


def _tick(
    *,
    front="com.microsoft.VSCode",
    before=None,
    name="Visual Studio Code",
    wid=101,
    mode="normal",
    scale=2.0,
    primary=True,
    pointer_primary=True,
    screen_beside="",
    window_part=0.85,
    locked=False,
    locked_documented=False,
    locked_supplemental=False,
    sleeping=False,
    screen_asleep=False,
    session_active=True,
    on_console=True,
    open_apps=None,
    inp=None,
):
    base_inp = {
        "releases": 3,
        "clicks": 1,
        "moving": 4,
        "valid": 1,
        "session": 1,
        "scroll": 2,
        "pad_active": -1,
        "other_active": 1,
        "session_slots": 0,
        "turns": 1,
        "rights": 0,
        "drag": 0,
        "move_keys": -1,
        "skills": -1,
        "cursor": -1,
        "pad_changes": -1,
        "pad_slot": -1,
    }
    if inp:
        base_inp.update(inp)
    return {
        "ts_mono_ms": 1000,
        "front_bundle_before": front if before is None else before,
        "input": base_inp,
        "window": {
            "front_bundle_id": front,
            "front_app_name": name,
            "front_pid": 4242,
            "window_id": wid,
            "window_bounds": {"x": 0, "y": 33, "w": 1470, "h": 923},
            "window_mode": mode,
            "window_part": window_part,
            "screen_primary": primary,
            "screen_scale": scale,
            "pointer_primary": pointer_primary,
            "screen_beside": screen_beside,
            "locked": locked,
            "locked_documented": locked_documented,
            "locked_supplemental": locked_supplemental,
            "sleeping": sleeping,
            "screen_asleep": screen_asleep,
            "session_active": session_active,
            "on_console": on_console,
            "open_apps": open_apps if open_apps is not None else [
                {"bundle_id": front, "name": name},
                {"bundle_id": "com.apple.Safari", "name": "Safari"},
                {"bundle_id": "com.adaptiveeyecare.assistant", "name": "歇一会"},
            ],
        },
    }


class _QueueStream:
    def __init__(self):
        self._q: queue.Queue[str | None] = queue.Queue()
        self.closed = False

    def push(self, obj: dict) -> None:
        self._q.put(json.dumps(obj) + "\n")

    def eof(self) -> None:
        self._q.put(None)

    def __iter__(self):
        return self

    def __next__(self) -> str:
        item = self._q.get()
        if item is None:
            raise StopIteration
        return item

    def close(self) -> None:
        self.closed = True
        self._q.put(None)


class _FakeProc:
    def __init__(self):
        self.stdin = io.StringIO()
        self.stdout = _QueueStream()
        self.killed = False
        self.waited = False

    def wait(self, timeout=None):
        self.waited = True
        return 0

    def kill(self):
        self.killed = True
        self.stdout.eof()


class MacAppMappingTests(unittest.TestCase):
    def test_bundle_mapping_and_self_and_safari(self):
        self.assertEqual(apps.canonical_app_id("com.microsoft.VSCode"), "code.exe")
        self.assertEqual(apps.canonical_app_id("com.apple.Finder"), "explorer.exe")
        self.assertEqual(apps.canonical_app_id("com.adaptiveeyecare.assistant"), OWN_EXE)
        self.assertEqual(apps.canonical_app_id("com.apple.Safari"), "com.apple.safari")
        self.assertIn("com.apple.safari", services.BROWSERS)
        self.assertEqual(apps.canonical_app_id("com.example.CustomApp"), "com.example.customapp")
        self.assertEqual(apps.canonical_app_id(""), "")
        # Reverse canonical -> all matching bundle IDs (case-insensitive)
        self.assertEqual(
            apps.bundle_ids_for_canonical("CODE.EXE"),
            {"com.microsoft.vscode", "com.microsoft.vscodeinsiders"},
        )
        self.assertEqual(apps.bundle_ids_for_canonical("com.apple.Safari"), {"com.apple.safari"})
        self.assertEqual(apps.bundle_ids_for_canonical(""), set())

    def test_fullscreen_suppression_for_work_apps_only(self):
        for bundle in (
            "com.microsoft.VSCode",
            "com.microsoft.Word",
            "md.obsidian",
            "com.tencent.xinWeChat",
            "com.microsoft.Excel",
            "com.adobe.Acrobat.Pro",
            "com.apple.dt.Xcode",
            "com.apple.Notes",
            "com.apple.Preview",
        ):
            info = helper.parse_window_info(_tick(front=bundle, mode="fullscreen"))
            self.assertIsNotNone(info, bundle)
            self.assertFalse(info.full, bundle)
            self.assertFalse(info.confined, bundle)

        for bundle in (
            "org.videolan.vlc",
            "com.colliderli.iina",
            "com.google.Chrome",
            "com.apple.Safari",
            "com.apple.iWork.Keynote",
            "com.example.UnknownGame",
        ):
            info = helper.parse_window_info(_tick(front=bundle, mode="fullscreen"))
            self.assertIsNotNone(info, bundle)
            self.assertTrue(info.full, bundle)
            self.assertFalse(info.confined, bundle)

        # Split View fullscreen must not count as full even for browsers/video.
        split = helper.parse_window_info(_tick(front="com.apple.Safari", mode="split_fullscreen"))
        self.assertIsNotNone(split)
        self.assertFalse(split.full)

        # Normal and maximized windows are not full.
        for mode in ("normal", "maximized"):
            info = helper.parse_window_info(_tick(front="org.videolan.vlc", mode=mode))
            self.assertIsNotNone(info)
            self.assertFalse(info.full, mode)


class DocumentedLockDetectionTests(unittest.TestCase):
    def test_lock_detected_without_undocumented_signals(self):
        # Explicitly verify lock detection when CGSSessionScreenIsLocked and
        # com.apple.screenIsLocked are unavailable (locked=False, locked_supplemental=False).
        cases = [
            dict(front="com.apple.loginwindow", name="loginwindow"),
            dict(screen_asleep=True),
            dict(sleeping=True),
            dict(session_active=False),
            dict(on_console=False),
        ]
        for case in cases:
            tick = _tick(locked=False, locked_documented=False, locked_supplemental=False, **case)
            self.assertTrue(helper.is_locked_documented(tick["window"]), case)
            self.assertTrue(helper.is_locked(tick["window"]), case)
            _, _, s, changes, slot = helper.parse_sample(tick)
            self.assertEqual((s.valid, s.session, changes, slot), (0, 0, -1, -1), case)
            self.assertIsNone(helper.parse_window_info(tick), case)

        # Unlocked normal state must NOT report locked.
        ok_tick = _tick()
        self.assertFalse(helper.is_locked_documented(ok_tick["window"]))
        self.assertFalse(helper.is_locked(ok_tick["window"]))


class SummaryAndHelperTests(unittest.TestCase):
    def test_summary_matches_windows_semantics_without_controller(self):
        before, after, s, changes, slot = helper.parse_sample(
            _tick(
                before="com.apple.Safari",
                front="com.microsoft.VSCode",
                inp=dict(releases=45, clicks=5, moving=25, scroll=22, turns=40, rights=35, drag=21),
            )
        )
        self.assertEqual((before, after), ("com.apple.safari", "code.exe"))
        self.assertIsInstance(s, Summary)
        self.assertEqual((s.releases, s.clicks, s.moving, s.valid, s.session), (30, 5, 20, 1, 1))
        self.assertEqual((s.scroll, s.turns, s.rights, s.drag), (20, 30, 30, 20))
        self.assertEqual((s.move_keys, s.skills, s.cursor), (-1, -1, -1))
        self.assertEqual((s.pad_active, changes, slot), (-1, -1, -1))

    def test_input_session_blocks_times_out_and_restarts(self):
        procs: list[_FakeProc] = []
        offset = [0.0]

        def spawn(_bin):
            p = _FakeProc()
            procs.append(p)
            return p

        client = helper.HelperClient(spawn=spawn, clock=lambda: time.monotonic() + offset[0], stale_s=0.35)
        with services.input_session(client) as read:
            self.assertEqual(len(procs), 1)
            # Push first tick slightly asynchronously to verify read() blocks until data arrives.
            def deliver():
                time.sleep(0.05)
                procs[0].stdout.push(_tick(front="com.apple.Safari", name="Safari"))

            threading.Thread(target=deliver, daemon=True).start()
            t0 = time.monotonic()
            before, after, s, changes, slot = read()
            self.assertGreaterEqual(time.monotonic() - t0, 0.03)
            self.assertEqual((before, after, s.valid, changes, slot), ("com.apple.safari", "com.apple.safari", 1, -1, -1))
            self.assertEqual(client.notification_state(), Availability.AVAILABLE)
            self.assertEqual(client.open_apps(), ["com.apple.safari"])
            self.assertEqual(client.app_names()["com.apple.safari"], "Safari")

            # Stale data (> stale_s old) reports BLOCKED.
            offset[0] += 1.0
            self.assertEqual(client.notification_state(), Availability.BLOCKED)

            # No new line within timeout raises TimeoutError.
            with self.assertRaises(TimeoutError):
                read()

        # Re-entering input_session after exit/crash spawns a fresh helper and recovers.
        with services.input_session(client) as read:
            self.assertEqual(len(procs), 2)
            procs[1].stdout.push(_tick(front="com.apple.loginwindow", name="loginwindow", locked=False, locked_documented=False, locked_supplemental=False))
            _, _, s2, _, _ = read()
            self.assertEqual((s2.valid, s2.session), (0, 0))
            self.assertEqual(client.notification_state(), Availability.BLOCKED)
            # Simulate helper crash -> RuntimeError triggers bridge retry.
            procs[1].stdout.eof()
            with self.assertRaises(RuntimeError):
                read()

    def test_stubs_and_import_safety(self):
        # Importing eyecare.platforms.mac must never spawn the helper or have top-level Unix-only imports.
        import ast

        mac_dir = Path(__file__).resolve().parents[1] / "eyecare" / "platforms" / "mac"
        for path in mac_dir.glob("*.py"):
            tree = ast.parse(path.read_text(encoding="utf-8"))
            for node in tree.body:
                names = []
                if isinstance(node, ast.Import):
                    names = [a.name for a in node.names]
                elif isinstance(node, ast.ImportFrom) and node.module:
                    names = [node.module]
                for mod in names:
                    self.assertNotIn(mod.split(".")[0], {"fcntl", "termios", "pwd", "grp", "objc", "AppKit", "Foundation"}, path)
        subprocess.run(
            [sys.executable, "-c", "import eyecare.platforms.mac.services as s; assert s._client._proc is None"],
            cwd=Path(__file__).resolve().parents[1],
            check=True,
        )
        with self.assertRaises(OSError) as ctx:
            services.Monitor({}, beside=True)
        self.assertIn("副屏", str(ctx.exception))
        with tempfile.TemporaryDirectory() as td:
            self.assertFalse(capture.capture_stopped(Path(td)))
            (Path(td) / "STOP").write_text("stop", encoding="utf-8")
            self.assertTrue(capture.capture_stopped(Path(td)))
        self.assertIsNone(services.Backlight().level)
        dim = services.Dimmer()
        self.assertEqual(dim.problem, "")
        self.assertIsNone(dim.set(0.2, pointer=False))
        self.assertIsNone(services.count_game_keys(True))

    def test_window_info_new_fields(self):
        info = helper.parse_window_info(_tick(pointer_primary=False, screen_beside="left", window_part=0.42))
        self.assertIsNotNone(info)
        self.assertEqual(info.dpi, 96)  # 1x logical point capture on Mac always reports dpi=96
        self.assertIs(info.pointer, False)
        self.assertEqual(info.border, 0.5)
        self.assertEqual(info.beside, "left")
        self.assertAlmostEqual(info.part, 0.42)
        # Missing / invalid fields fall back safely to WindowInfo defaults.
        fallback = helper.parse_window_info(_tick(pointer_primary=None, screen_beside="up", window_part=1.5))
        self.assertIsNone(fallback.pointer)
        self.assertEqual(fallback.beside, "")
        self.assertEqual(fallback.part, 1.0)

    def test_exclusion_env_and_category_games(self):
        c = defaults() | {
            "app_off": {"code.exe": ["watch"], "com.apple.safari": ["remind"]},
            "app_kinds": {"com.balatro.localthunk": "其他"},
            "capture_games": False,
        }
        detected = {"com.megacrit.slaythespire2", "com.balatro.localthunk"}
        bundles, exclude_games, overrides = capture.build_exclusion_env(c, detected)
        self.assertTrue(exclude_games)
        self.assertIn("com.microsoft.vscode", bundles)
        self.assertIn("com.microsoft.vscodeinsiders", bundles)
        self.assertNotIn("com.apple.safari", bundles)
        # Detected game without override is excluded; user-pinned non-game is NOT excluded.
        self.assertIn("com.megacrit.slaythespire2", bundles)
        self.assertNotIn("com.balatro.localthunk", bundles)
        self.assertIn("com.balatro.localthunk", overrides)

        # With capture_games=True, category games are allowed.
        bundles2, exclude_games2, _ = capture.build_exclusion_env(c | {"capture_games": True}, detected)
        self.assertFalse(exclude_games2)
        self.assertNotIn("com.megacrit.slaythespire2", bundles2)

    def test_bridge_category_game_hook_and_user_override(self):
        ctrl = HeadlessController(testing=True)
        backend = MagicMock(BROWSERS={"com.apple.safari"})
        backend.foreground_id.return_value = 500
        backend.foreground_exe.return_value = "com.megacrit.slaythespire2"
        backend.snapshot.return_value = WindowInfo(500, False, False, 96, 0, True)
        backend.notification_state.return_value = Availability.AVAILABLE
        backend.capture_stopped.return_value = False
        backend.is_game_app.side_effect = lambda exe: exe == "com.megacrit.slaythespire2"
        ctrl.backend = backend
        ctrl.backlight = ctrl.game_process = ctrl.dimmer = None
        now = ctrl.live.u.now = datetime(2026, 3, 2, 14, 0, 0)

        # Unpinned Mac category game -> treated as game (playing=True, capture skipped by default).
        for _ in range(3):
            now += timedelta(seconds=1)
            ctrl.sample((now, "com.megacrit.slaythespire2", "com.megacrit.slaythespire2", Summary(2, 1, 2, 1, 1), -1, -1))
        snap = ctrl.state_snapshot()
        self.assertTrue(snap["live"]["playing"])
        self.assertEqual(snap["live"]["ctx"], "immersive")

        # User-pinned kind ALWAYS takes precedence over LSApplicationCategoryType.
        ctrl.live.c["app_kinds"]["com.megacrit.slaythespire2"] = "写代码"
        for _ in range(3):
            now += timedelta(seconds=1)
            ctrl.sample((now, "com.megacrit.slaythespire2", "com.megacrit.slaythespire2", Summary(2, 1, 2, 1, 1), -1, -1))
        snap2 = ctrl.state_snapshot()
        self.assertFalse(snap2["live"]["playing"])
        self.assertEqual(snap2["live"]["ctx"], "other")

    def test_bridge_screen_permission_stops_without_retry(self):
        class DeniedMonitor:
            def running(self):
                return False
            def sample(self, window_id=None):
                return 0.0, None, "screen_permission"
            def close(self):
                return None

        ctrl = HeadlessController(testing=True)
        backend = MagicMock(BROWSERS=set())
        backend.foreground_id.return_value = 42
        backend.foreground_exe.return_value = "code.exe"
        backend.snapshot.return_value = WindowInfo(42, False, False, 96, 0, True)
        backend.notification_state.return_value = Availability.AVAILABLE
        backend.capture_stopped.return_value = False
        backend.is_game_app.return_value = False
        ctrl.backend = backend
        ctrl.backlight = ctrl.game_process = ctrl.dimmer = None
        ctrl.monitor = DeniedMonitor()
        ctrl.capture_requested = True

        now = ctrl.live.u.now = datetime(2026, 3, 2, 14, 0, 0)
        ctrl.sample((now + timedelta(seconds=1), "code.exe", "code.exe", Summary(1, 0, 0, 1, 1), -1, -1))
        snap = ctrl.state_snapshot()
        self.assertFalse(ctrl.capture_requested)
        self.assertIsNone(ctrl.monitor)
        self.assertTrue(snap["signals"]["permission_denied"])
        self.assertEqual(snap["signals"]["status"], REASONS["screen_permission"])
        # Timer keeps counting normally despite missing screen permission.
        self.assertEqual(snap["live"]["streak"], 1)

    def test_resolve_app_input(self):
        self.assertEqual(services.resolve_app_input("Visual Studio Code"), "code.exe")
        self.assertEqual(services.resolve_app_input("Safari"), "com.apple.safari")
        self.assertEqual(services.resolve_app_input("com.microsoft.VSCode"), "code.exe")
        # Unknown manual entries stay verbatim lowercase without .exe appended.
        self.assertEqual(services.resolve_app_input("MyCustomTool"), "mycustomtool")
        self.assertEqual(services.resolve_app_input("org.example.MyApp"), "org.example.myapp")


class TimezoneMappingTests(unittest.TestCase):
    def test_every_mapped_zone_is_valid_in_daylight(self):
        valid = set(ZONES) | set(NEAR)
        self.assertGreater(len(timezones.IANA_TO_WINDOWS), 50)
        for iana, win_zone in timezones.IANA_TO_WINDOWS.items():
            self.assertIn(win_zone, valid, f"{iana} -> {win_zone} not in ZONES|NEAR")

    def test_known_and_unknown_zones(self):
        self.assertEqual(timezones.map_iana_zone("America/New_York"), "Eastern Standard Time")
        self.assertEqual(timezones.map_iana_zone("Asia/Shanghai"), "China Standard Time")
        self.assertEqual(timezones.map_iana_zone("Asia/Urumqi"), "China West")
        self.assertEqual(timezones.map_iana_zone("Europe/London"), "GMT Standard Time")
        self.assertEqual(timezones.map_iana_zone("Mars/Olympus_Mons"), "")
        self.assertEqual(timezones.map_iana_zone(""), "")


class HoldDataTests(unittest.TestCase):
    def test_hold_data_exclusive_lock(self):
        from unittest.mock import patch
        import types

        with tempfile.TemporaryDirectory() as td:
            name = f"eyecare-mac-test-{os.getpid()}"
            try:
                if sys.platform == "win32":
                    fake = types.SimpleNamespace(LOCK_EX=2, LOCK_NB=4, flock=lambda fd, flags: None)
                    with patch.dict(sys.modules, {"fcntl": fake}):
                        self.assertTrue(services.hold_data(name, directory=Path(td)))
                        self.assertFalse(services.hold_data(name, directory=Path(td)))
                else:
                    self.assertTrue(services.hold_data(name, directory=Path(td)))
                    self.assertFalse(services.hold_data(name, directory=Path(td)))
            finally:
                fh = services._locks.pop(name, None)
                if fh is not None:
                    fh.close()


if __name__ == "__main__":
    unittest.main()
