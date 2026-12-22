"""Architectural checks without a running capture helper or input registration."""
import ast
import subprocess
import sys
import unittest
from unittest.mock import Mock, patch

from eyecare.core.config import ROOT
from eyecare.core.inputs import Summary


class PlatformBoundary(unittest.TestCase):
    def test_shared_dependencies(self):
        for layer in ("core", "ui"):
            forbidden = ("ctypes", "winreg", "winsound", "win32api", "subprocess",
                         "eyecare.platforms.windows", "eyecare.platforms.macos")
            if layer == "core":
                forbidden += ("PySide6", "eyecare.ui", "eyecare.platforms")
            for path in (ROOT / layer).rglob("*.py"):
                tree = ast.parse(path.read_text(encoding="utf-8-sig"))
                for node in ast.walk(tree):
                    if isinstance(node, ast.ImportFrom):
                        names = [node.module or ""]
                    elif isinstance(node, ast.Import):
                        names = [alias.name for alias in node.names]
                    else:
                        continue
                    for name in names:
                        self.assertFalse(name.startswith(forbidden), (path, name))

    def test_imports_without_backend(self):
        # Use a fresh interpreter so other tests cannot mask eager dependencies.
        subprocess.run([sys.executable, "-c", """
import sys
from eyecare.core.live import defaults
from eyecare.core.audio import synth
assert defaults() and synth("beat", 15)
assert "PySide6" not in sys.modules
from eyecare.ui.desktop import Window
assert not any(name.startswith(("eyecare.platforms.windows", "eyecare.platforms.macos"))
               for name in sys.modules)
"""], cwd=ROOT.parent, check=True)

    @unittest.skipUnless(sys.platform == "win32", "Windows adapter")
    def test_input_translation_and_cleanup(self):
        from eyecare.platforms.windows import inputs
        lib = Mock()
        def populate(ptr):
            ptr._obj.releases = 8
            ptr._obj.valid = 1
        lib.sample.side_effect = populate
        lib.scrollSlots.return_value = 3
        lib.mouseTurns.return_value = 6
        lib.controllerChanges.return_value = 2
        lib.singleController.return_value = 0
        with patch.object(inputs, "library", return_value=lib), patch.object(
                inputs, "foreground_exe", side_effect=["a", "b"]):
            with inputs.input_session() as read:
                before, after, sample, changes, slot = read()
                self.assertIsInstance(sample, Summary)
                self.assertEqual((before, after, changes, slot), ("a", "b", 2, 0))
                self.assertEqual((sample.releases, sample.valid, sample.scroll, sample.turns),
                                 (8, 1, 3, 6))
            lib.endProbe.assert_called_once()
            lib.beginProbe.return_value = 0
            with self.assertRaises(RuntimeError), inputs.input_session():
                self.fail("registration failure must abort the session")
            self.assertEqual(lib.endProbe.call_count, 2)
