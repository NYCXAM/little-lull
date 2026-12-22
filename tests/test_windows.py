import unittest
from pathlib import Path
from unittest.mock import MagicMock,Mock,patch
from eyecare.core.retry import Backoff
from eyecare.platforms.windows.integration import Hotkeys, parse_key, command, set_startup, NAME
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

    def test_keys(self):
        user=Mock()
        user.RegisterHotKey.side_effect=[True,False]
        keys=Hotkeys(1,user)
        error=keys.apply(dict(rest="Ctrl+Alt+A",focus="Shift+F6",pause=""))
        self.assertIn("冲突",error)
        self.assertEqual(keys.bound,{200:"rest"})
        keys.clear()
        user.UnregisterHotKey.assert_called_once_with(keys.handle,200)
        with self.assertRaises(ValueError):parse_key("A")

    def test_run(self):
        self.assertEqual(command(Path("D:/A B")),r'"D:\A B\.venv\Scripts\pythonw.exe" "D:\A B\tray_start.pyw" --tray')
        registry=MagicMock()
        key=registry.CreateKeyEx.return_value.__enter__.return_value
        set_startup(True,registry)
        registry.SetValueEx.assert_called_once_with(key,NAME,0,registry.REG_SZ,command())
        registry.QueryValueEx.return_value=("other",1)
        set_startup(False,registry)
        registry.DeleteValue.assert_not_called()
        registry.QueryValueEx.return_value=(command(),1)
        set_startup(False,registry)
        registry.DeleteValue.assert_called_once_with(key,NAME)

    def test_upgrade(self):
        c=defaults() | dict(capture_authorized=True,capture_start=True,volume=9,post_game=False)
        self.assertEqual(upgrade(c),c)
        del c["capture_scope"]
        self.assertFalse(upgrade(c)["capture_authorized"])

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

    def test_reconnect(self):
        from eyecare.ui.desktop import QApplication,Window,Summary
        app=QApplication.instance() or QApplication([])
        w=Window(True)
        w.live.c["capture_authorized"]=True
        for reason in ("图形接口异常 · HRESULT 887A0026","采样异常 · 2","display_changed"):
            monitor=w.monitor=Mock()
            monitor.running.return_value=False
            monitor.sample.return_value=(0,None,reason)
            w.observe(w.live.u.now,"code","code.exe",Summary(),-1,"unknown",False)
            monitor.close.assert_called_once()
            self.assertTrue(w.capture_requested)
        self.assertEqual(w.capture_health.failures,3)
        w.rebuild()
        self.assertTrue(w.capture_requested)
        for _ in range(5):w.fail()
        self.assertIn("纯时间",w.health_note.text())
        self.assertFalse(w.paused)
        w.deleteLater()
        app.processEvents()
