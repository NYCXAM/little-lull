"""Qt event tests with invisible Windows test surfaces and stubbed audio."""
import unittest
from datetime import timedelta
from unittest.mock import patch
from PySide6.QtTest import QTest
from PySide6.QtCore import QPoint
from eyecare.desktop import QApplication,Qt,Window,STYLE,Summary


class NotificationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app=QApplication.instance() or QApplication([])
        cls.app.setQuitOnLastWindowClosed(False)
        cls.app.setStyleSheet(STYLE)

    def setUp(self):
        self.addCleanup(patch.stopall)
        patch.object(QApplication,"activeWindow",return_value=None).start()
        self.exe=patch("eyecare.desktop.foreground_exe",return_value="code.exe").start()
        patch("eyecare.desktop.allowed_now",return_value=True).start()
        self.sound=patch("eyecare.desktop.winsound.PlaySound").start()
        self.w=Window(testing=True)
        self.w.setAttribute(Qt.WA_DontShowOnScreen)
        self.w.cue.setAttribute(Qt.WA_DontShowOnScreen)
        self.w.live.c.update(adaptive_s=1,minimum_s=3,cooldown_s=8)
        self.w.live.c["activities"]=[dict(name="休息",seconds=1,night=True)]
        self.step()
        self.assertTrue(self.w.cue.isVisible())
        self.assertTrue(self.w.live.prompt)

    def step(self):
        w=self.w
        now=w.live.u.now+timedelta(seconds=1)
        s=Summary(0,0,0,1,1)
        w.sample((now,"code.exe","code.exe",s,-1,-1))

    def tearDown(self):
        w=self.w
        w.guard.stop()
        w.alarm.stop()
        w.cue.hide()
        w.hide()
        w.cue.deleteLater()
        w.deleteLater()
        self.app.processEvents()
        patch.stopall()

    def start(self):
        w=self.w
        QTest.mouseClick(w.cue.begin,Qt.LeftButton)
        self.assertFalse(w.cue.isVisible())
        self.assertTrue(w.isVisible())
        self.assertIs(w.pages.currentWidget(),w.rest_page)
        self.assertEqual(w.rest_page.clock.text(),"00:01")
        self.assertTrue(w.alarm.isActive())

    def test_direct_start_and_end_once(self):
        w=self.w
        self.start()
        w.hide()
        QTest.qWait(1150)
        self.assertFalse(w.live.rest)
        self.assertTrue(w.live.finished)
        self.assertTrue(w.cue.isVisible())
        self.assertTrue(w.cue.begin.isHidden())
        self.assertEqual(w.rest_page.clock.text(),"00:00")
        self.assertFalse(w.isVisible())
        self.assertEqual(self.sound.call_count,2)
        self.step()
        w.notify_end()
        self.assertTrue(w.cue.isVisible())
        self.assertEqual(self.sound.call_count,2)
        self.assertEqual(w.live.u.daily,2)
        QTest.mouseClick(w.cue,Qt.LeftButton,pos=QPoint(8,8))
        self.assertFalse(w.cue.isVisible())
        self.assertTrue(w.live.finished)
        self.assertNotIn("complete",w.live.stats["1/code"])
        w.act("complete")
        self.assertFalse(w.live.finished)
        self.assertEqual(w.live.stats["1/code"]["complete"],1)

    def test_body_dismiss(self):
        w=self.w
        QTest.mouseClick(w.cue,Qt.LeftButton,pos=w.cue.heading.geometry().center())
        self.assertFalse(w.cue.isVisible())
        self.assertIsNone(w.live.prompt)
        self.assertFalse(w.isVisible())
        self.assertEqual(w.live.stats["1/code"]["ignore"],1)
        self.assertEqual(w.live.block-w.live.t,8)

    def test_timeout_same_as_body(self):
        w=self.w
        self.assertEqual(w.cue.timeout.interval(),10000)
        w.cue.timeout.start(20)
        QTest.qWait(70)
        self.assertFalse(w.cue.isVisible())
        self.assertFalse(w.live.prompt)
        self.assertEqual(w.live.stats["1/code"]["ignore"],1)
        self.assertFalse(w.live.rest)
        self.assertFalse(w.alarm.isActive())

    def test_early_stop(self):
        w=self.w
        self.start()
        w.act("interrupt")
        w.finish_timer()
        self.assertFalse(w.alarm.isActive())
        self.assertFalse(w.cue.isVisible())
        self.assertEqual(self.sound.call_count,1)
        self.assertEqual(w.live.stats["1/code"]["interrupt"],1)

    def test_game_before_start(self):
        w=self.w
        self.exe.return_value="cs2.exe"
        QTest.mouseClick(w.cue.begin,Qt.LeftButton)
        self.assertFalse(w.live.rest)
        self.assertFalse(w.cue.isVisible())

    def test_defer_alarm_in_game(self):
        w=self.w
        self.start()
        self.exe.return_value="cs2.exe"
        w.deadline=0
        w.finish_timer()
        self.assertTrue(w.end_pending)
        self.assertFalse(w.cue.isVisible())
        self.assertEqual(self.sound.call_count,1)
        self.exe.return_value="code.exe"
        w.notify_end()
        self.assertFalse(w.end_pending)
        self.assertTrue(w.cue.isVisible())
        self.assertEqual(self.sound.call_count,2)

    def test_daylight_crossing_withdraws_without_start(self):
        from datetime import datetime
        from eyecare.live import defaults
        w=self.w
        w.live.c["activities"]=defaults()["activities"]
        w.live.u.now=datetime(2026,12,2,16,59,59)
        w.offered=w.live.choice()
        self.assertTrue(w.offered["daylight"])
        with patch("eyecare.desktop.datetime") as clock:
            clock.now.return_value=datetime(2026,12,2,17)
            w.start_from_cue()
        self.assertFalse(w.live.rest)
        self.assertFalse(w.live.prompt)
        self.assertFalse(w.cue.isVisible())
        self.assertEqual(w.live.stats["1/code"]["withdrawn"],1)

    def test_signal_surface_matches_model(self):
        from eyecare.vision import Frame
        w=self.w
        w.live.c["adaptive_s"]=1200
        w.live.u.streak=600
        w.live.u.high=100
        self.assertEqual(w.live.comparison(),(600,550,550))
        frame=Frame(.6,.88,1,.81,.01,.02,.4,.3,11,0,.23,.5)
        w.signals.tick(w.live.u.now+timedelta(seconds=1),"other","low",Summary(0,0,0,1,1),
                       -1,2,(1,frame,""),"浏览器")
        w.refresh()
        self.assertIn("疑似阅读",w.scene_label.text())
        self.assertIn("亮区 81%",w.details.text())
        self.assertIn("重叠 0:01",w.exposure.text())
        self.assertIn("加输入 9:10",w.compare.text())
        self.assertIn("差 0 秒",w.compare.text())
        w.signals.round.clear()
        w.refresh()
        self.assertIn("重叠 未知",w.exposure.text())
        w.scope.setCurrentIndex(1)
        self.assertIn("重叠 0:01",w.exposure.text())

    def test_separate_capture_exclusion_and_silent_guidance(self):
        from eyecare.desktop import Preferences,defaults
        dlg=Preferences(self.w,defaults())
        dlg.names["capture_exclude"].setText("Reader.exe")
        dlg.fields["motion"].setChecked(False)
        dlg.fields["sound"].setChecked(False)
        with patch("eyecare.desktop.QMessageBox.warning") as warning:
            dlg.apply()
            warning.assert_not_called()
        self.assertEqual(dlg.cfg["capture_exclude"],["reader.exe"])
        self.assertEqual(dlg.cfg["exclude"],[])
        self.assertFalse(dlg.cfg["motion"])
        self.assertFalse(dlg.cfg["sound"])
