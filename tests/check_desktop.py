"""Run manually in an interactive Windows session. Displays a brief silent test cue."""
import ctypes as ct
from datetime import datetime
from unittest.mock import patch
from eyecare.desktop import (QApplication,Window,STYLE,icon,QTimer,Preferences,Qt,
                     Summary,QSystemTrayIcon,foreground_exe,allowed_now)
from eyecare.live import category,ELIGIBLE


def check():
    app=QApplication([])
    app.setWindowIcon(icon())
    app.setStyleSheet(STYLE)
    app.setQuitOnLastWindowClosed(False)
    w=Window(testing=True)
    assert QSystemTrayIcon.isSystemTrayAvailable()
    w.tray.show()
    app.processEvents()
    assert w.tray.isVisible()
    with patch.object(w,"open_status"):
        w.actions["start"].trigger()
    assert w.live.rest
    w.actions["interrupt"].trigger()
    assert not w.live.rest
    dlg=Preferences(w,w.live.c)
    dlg.apply()
    assert dlg.cfg["sound"] and dlg.cfg["all_apps"]
    assert w.cue.windowFlags() & Qt.WindowDoesNotAcceptFocus
    assert not w.cue.windowFlags() & Qt.WindowTransparentForInput
    with patch("eyecare.desktop.foreground_exe",return_value="code.exe"),patch("eyecare.desktop.allowed_now",return_value=True),patch("eyecare.desktop.winsound.PlaySound") as sound:
        w.live.c["adaptive_s"]=1
        w.live.block=0
        s=Summary(0,0,0,1,1)
        from datetime import timedelta
        snap=w.live.u.now+timedelta(seconds=1)
        with patch.object(w.cue,"present") as present:
            w.sample((snap,"code.exe","code.exe",s,0,0))
            assert present.call_count==sound.call_count==1
        w.actions["snooze"].trigger()
        assert w.live.snooze and not w.live.prompt
    QTimer.singleShot(80,lambda:app.activeModalWidget().accept())
    w.report()
    exe=foreground_exe()
    if exe and category(exe,w.live.c) in ELIGIBLE and allowed_now():
        get=ct.windll.user32.GetForegroundWindow
        get.restype=ct.c_void_p
        before=get()
        w.tip_target=exe
        w.cue.present("歇一会 · 提示测试","正在检查窗口焦点，随即自动消失。")
        app.processEvents()
        assert w.cue.isVisible()
        assert get()==before
        with patch("eyecare.desktop.foreground_exe",return_value="cs2.exe"):
            w.check_cue()
            assert not w.cue.isVisible()
        print("native cue focus unchanged; simulated game switch hid cue")
    else:
        print("native cue skipped: unsafe foreground")
    w.shutdown()
    print("tray, settings, manual break, sound dispatch, snooze and report passed")


if __name__=="__main__":check()
