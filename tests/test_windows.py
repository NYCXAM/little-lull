import os
import sys
import unittest
from unittest.mock import MagicMock,patch
from eyecare.core.retry import Backoff
if sys.platform == "win32":
    from eyecare.platforms.windows.integration import NAME, hold_data, set_startup, startup_command
from eyecare.core.live import defaults, upgrade

class Integration(unittest.TestCase):
    def test_backoff(self):
        b=Backoff()
        self.assertEqual([b.fail(0) for _ in range(5)],[2,5,15,30,30])
        b.success(1)
        b.success(60)
        self.assertEqual(b.failures,5)
        b.success(61)
        self.assertEqual(b.fail(100),102)

    @unittest.skipUnless(sys.platform == "win32", "Windows startup registry test")
    def test_startup_entry(self):
        exe=r"D:\A B\adaptive-eye-care.exe"
        self.assertEqual(startup_command(exe),r'"D:\A B\adaptive-eye-care.exe" --tray')
        registry=MagicMock()
        key=registry.CreateKeyEx.return_value.__enter__.return_value
        set_startup(True,exe,registry)
        registry.SetValueEx.assert_called_once_with(key,NAME,0,registry.REG_SZ,startup_command(exe))
        registry.QueryValueEx.return_value=("other",1)
        set_startup(False,exe,registry)
        registry.DeleteValue.assert_not_called()
        registry.QueryValueEx.return_value=(startup_command(exe),1)
        set_startup(False,exe,registry)
        registry.DeleteValue.assert_called_once_with(key,NAME)

    @unittest.skipUnless(sys.platform == "win32", "Windows named mutex test")
    def test_one_writer(self):
        name="eyecare-test-%d"%os.getpid()
        self.assertTrue(hold_data(name))
        self.assertFalse(hold_data(name))

    def test_upgrade(self):
        c=defaults() | dict(capture_authorized=True,capture_start=True,volume=9,post_game=False)
        self.assertEqual(upgrade(c),c)
        del c["capture_scope"]
        self.assertFalse(upgrade(c)["capture_authorized"])

    @unittest.skipUnless(sys.platform == "win32", "Windows capture monitor test")
    def test_child_exit_and_reaping(self):
        import subprocess,sys
        from eyecare.platforms.windows.capture import Monitor
        for script in ("print('bad record')","raise SystemExit(2)","import time; time.sleep(30)"):
            child=subprocess.Popen([sys.executable,"-c",script],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
            with patch("eyecare.platforms.windows.capture.subprocess.Popen",return_value=child):
                monitor=Monitor(defaults())
            if "sleep" not in script:monitor.thread.join(4)
            monitor.close()
            self.assertIsNotNone(child.poll())
            self.assertFalse(monitor.thread.is_alive())
            self.assertTrue(child.stdout.closed and child.stderr.closed)
