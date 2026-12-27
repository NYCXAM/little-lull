"""Tests for macOS release packaging helpers: add_to_release.py and notices.py."""
import base64
import importlib.util
import io
import json
import os
from pathlib import Path
import plistlib
import subprocess
import tarfile
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
TAURI_CLI = ROOT / "tauri-app" / "node_modules" / "@tauri-apps" / "cli" / "tauri.js"


def _load_module(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


add_to_release_mod = _load_module("add_to_release", "tools/mac/add_to_release.py")
notices_mod = _load_module("installer_notices", "tools/installer/notices.py")


def _make_fake_app_tarball(path: Path, version: str, app_name: str = "歇一会.app") -> Path:
    plist_bytes = plistlib.dumps(
        {
            "CFBundleIdentifier": "com.adaptiveeyecare.assistant",
            "CFBundleName": "歇一会",
            "CFBundleShortVersionString": version,
            "CFBundleVersion": version,
        }
    )
    with tarfile.open(path, "w:gz") as tf:
        info = tarfile.TarInfo(f"{app_name}/Contents/Info.plist")
        info.size = len(plist_bytes)
        tf.addfile(info, io.BytesIO(plist_bytes))
        exe_data = b"#!/bin/sh\necho ok\n"
        exe = tarfile.TarInfo(f"{app_name}/Contents/MacOS/adaptive-eye-care")
        exe.size = len(exe_data)
        exe.mode = 0o755
        tf.addfile(exe, io.BytesIO(exe_data))
    return path


class AddToReleaseTests(unittest.TestCase):
    def setUp(self):
        self.td = Path(tempfile.mkdtemp(prefix="eyecare_add_release_"))
        self.addCleanup(lambda: __import__("shutil").rmtree(self.td, ignore_errors=True))
        self.key = self.td / "test-update.key"
        self.latest = self.td / "latest.json"
        self.base_manifest = {
            "version": "2.2.0",
            "pub_date": "2026-12-26T20:00:00Z",
            "platforms": {
                "windows-x86_64": {
                    "url": "https://github.com/NYCXAM/little-lull/releases/download/v2.2.0/Little-Lull_2.2.0_x64-setup.exe",
                    "signature": "WIN_SIG_PLACEHOLDER",
                }
            },
        }
        self.latest.write_text(json.dumps(self.base_manifest, indent=2) + "\n", encoding="utf-8")

    def _generate_temp_key(self) -> Path:
        if not TAURI_CLI.is_file():
            self.skipTest("tauri CLI not installed in tauri-app/node_modules")
        subprocess.run(
            ["node", str(TAURI_CLI), "signer", "generate", "--ci", "-w", str(self.key)],
            cwd=ROOT / "tauri-app",
            check=True,
            capture_output=True,
        )
        return self.key

    def test_signs_and_merges_darwin_idempotently_while_preserving_windows(self):
        self._generate_temp_key()
        tarball = _make_fake_app_tarball(self.td / "Little-Lull_2.2.0_arm64.app.tar.gz", "2.2.0")

        old_env = os.environ.get("LITTLE_LULL_KEY")
        os.environ["LITTLE_LULL_KEY"] = str(self.key)
        try:
            res1 = add_to_release_mod.add_to_release(tarball, self.latest)
            raw1 = self.latest.read_text(encoding="utf-8")

            self.assertEqual(res1["version"], "2.2.0")
            self.assertEqual(res1["pub_date"], "2026-12-26T20:00:00Z")
            self.assertEqual(res1["platforms"]["windows-x86_64"], self.base_manifest["platforms"]["windows-x86_64"])
            mac = res1["platforms"]["darwin-aarch64"]
            self.assertEqual(
                mac["url"],
                "https://github.com/NYCXAM/little-lull/releases/download/v2.2.0/Little-Lull_2.2.0_arm64.app.tar.gz",
            )
            decoded = base64.b64decode(mac["signature"]).decode("utf-8")
            self.assertIn("version:2.2.0", decoded)
            self.assertIn("file:Little-Lull_2.2.0_arm64.app.tar.gz", decoded)

            # Second run must produce byte-for-byte identical latest.json
            res2 = add_to_release_mod.add_to_release(tarball, self.latest)
            raw2 = self.latest.read_text(encoding="utf-8")
            self.assertEqual(res1, res2)
            self.assertEqual(raw1, raw2)
        finally:
            if old_env is None:
                os.environ.pop("LITTLE_LULL_KEY", None)
            else:
                os.environ["LITTLE_LULL_KEY"] = old_env

    def test_rejects_missing_files_version_mismatch_and_missing_windows_entry(self):
        self.key.write_text("dummy", encoding="utf-8")
        tarball = _make_fake_app_tarball(self.td / "Little-Lull_2.2.0_arm64.app.tar.gz", "2.2.0")

        with self.assertRaises(FileNotFoundError):
            add_to_release_mod.add_to_release(self.td / "missing.app.tar.gz", self.latest, key_path=self.key)

        with self.assertRaises(FileNotFoundError):
            add_to_release_mod.add_to_release(tarball, self.td / "missing.json", key_path=self.key)

        with self.assertRaises(FileNotFoundError):
            add_to_release_mod.add_to_release(tarball, self.latest, key_path=self.td / "missing.key")

        bad_ver_tar = _make_fake_app_tarball(self.td / "Little-Lull_2.2.0_arm64_bad.app.tar.gz", "2.1.9")
        with self.assertRaisesRegex(ValueError, "Version mismatch"):
            add_to_release_mod.add_to_release(bad_ver_tar, self.latest, key_path=self.key)

        bad_name_tar = _make_fake_app_tarball(self.td / "Little-Lull_2.1.0_arm64.app.tar.gz", "2.2.0")
        with self.assertRaisesRegex(ValueError, "Filename version mismatch"):
            add_to_release_mod.add_to_release(bad_name_tar, self.latest, key_path=self.key)

        no_win = self.td / "no_win.json"
        no_win.write_text(json.dumps({"version": "2.2.0", "platforms": {}}), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "windows-x86_64"):
            add_to_release_mod.add_to_release(tarball, no_win, key_path=self.key)


class NoticesPlatformTests(unittest.TestCase):
    def test_macos_notices_includes_standalone_python_and_openssl_without_windows_tools(self):
        if not (ROOT / "tauri-app" / "node_modules" / "@mediapipe" / "tasks-vision").exists():
            self.skipTest("frontend node_modules not installed")
        td = Path(tempfile.mkdtemp(prefix="eyecare_notices_"))
        self.addCleanup(lambda: __import__("shutil").rmtree(td, ignore_errors=True))
        py = td / "runtime"
        (py / "lib" / "python3.13").mkdir(parents=True)
        (py / "lib" / "python3.13" / "LICENSE.txt").write_text("PSF TEST LICENSE\n", encoding="utf-8")
        (py / "lib" / "libpython3.13.dylib").write_bytes(b"\x00OpenSSL 3.5.10 1 Dec 2026\x00")
        out = td / "THIRD-PARTY-NOTICES.txt"

        try:
            count, _ = notices_mod.write(out, ROOT, py, platform="macos")
        except FileNotFoundError:
            self.skipTest("cargo/rustc not available on PATH")
        text = out.read_text(encoding="utf-8")
        self.assertGreater(count, 50)
        self.assertIn("Python 3.13 (python-build-standalone, runtime folder)", text)
        self.assertIn("OpenSSL 3.5.10 (bundled in standalone Python)", text)
        self.assertIn("libffi (bundled in standalone Python _ctypes)", text)
        self.assertIn("libmpdec / mpdecimal (bundled in standalone Python _decimal)", text)
        self.assertIn("tauri-nspanel", text)
        self.assertNotIn("Microsoft WebView2 SDK loader", text)
        self.assertNotIn("NSIS (the installer itself)", text)


if __name__ == "__main__":
    unittest.main()
