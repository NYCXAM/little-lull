"""Opt-in one-minute Qt integration test. No visible surfaces, sounds or real inputs."""
from datetime import timedelta
from types import SimpleNamespace
import time
from unittest.mock import patch
from PySide6.QtTest import QTest
from eyecare.ui.desktop import QApplication,Qt,QTimer,Window,Summary


def check():
    app=QApplication([])
    app.setQuitOnLastWindowClosed(False)
    with (patch("eyecare.platforms.windows.services.foreground_id",return_value=1),
          patch("eyecare.platforms.windows.services.snapshot",return_value=SimpleNamespace(window_id=1,full=False,confined=False)),
          patch("eyecare.platforms.windows.services.foreground_exe",return_value="code.exe"),
          patch("eyecare.ui.desktop.allowed_now",return_value=True),
          patch("winsound.PlaySound") as chime,
          patch.object(QApplication,"activeWindow",return_value=None)):
        w=Window(True)
        for x in [w,w.cue]:
            x.setAttribute(Qt.WA_DontShowOnScreen)
        w.live.c.update(adaptive_s=1,min_break_s=60,max_break_s=60)
        def tick():
            w.sample((w.live.u.now+timedelta(seconds=1),"code.exe","code.exe",Summary(0,0,0,1,1),-1,-1))
        tick()
        assert w.cue.begin.isVisible()
        before=time.monotonic()
        QTest.mouseClick(w.cue.begin,Qt.LeftButton)
        assert w.live.rest and w.rest_page.clock.text()=="01:00"
        w.hide()
        sampler=QTimer()
        sampler.setTimerType(Qt.PreciseTimer)
        sampler.timeout.connect(tick)
        sampler.start(1000)
        times=[]
        w.alarm.timeout.connect(lambda: times.append(time.monotonic()-before))
        stop=QTimer()
        stop.setTimerType(Qt.PreciseTimer)
        stop.timeout.connect(app.quit)
        stop.start(62000)
        app.exec()
        print("timer",times,"chimes",chime.call_count,"elapsed_count",w.live.stats["1/code"].get("elapsed"))
        assert len(times)==1 and 59.95<times[0]<60.5 and chime.call_count==2 and w.live.milestone and w.live.rest
        assert w.live.stats["1/code"]["elapsed"]==1
        assert w.elapsed_rest()>=60
        w.act("complete")
        tick()
        assert w.live.u.streak<=3 and w.live.active==1


if __name__=="__main__":check()
