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
        from types import SimpleNamespace
        patch("eyecare.desktop.fg",return_value=1).start()
        patch("eyecare.desktop.snapshot",return_value=SimpleNamespace(hwnd=1,full=False,confined=False)).start()
        self.exe=patch("eyecare.desktop.foreground_exe",return_value="code.exe").start()
        patch("eyecare.desktop.allowed_now",return_value=True).start()
        self.sound=patch("eyecare.audio.Player.play").start()
        self.w=Window(testing=True)
        self.w.setAttribute(Qt.WA_DontShowOnScreen)
        self.w.cue.setAttribute(Qt.WA_DontShowOnScreen)
        self.w.live.c.update(adaptive_s=1,min_break_s=1,max_break_s=1,minimum_s=3,cooldown_s=8)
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
        self.assertFalse(w.isVisible())
        self.assertIs(w.pages.currentWidget(),w.rest_page)
        self.assertEqual(w.rest_page.clock.text(),"00:01")
        self.assertTrue(w.alarm.isActive())

    def test_direct_start_and_end_once(self):
        w=self.w
        self.start()
        w.hide()
        QTest.qWait(1150)
        self.assertTrue(w.live.rest)
        self.assertTrue(w.live.milestone)
        self.assertTrue(w.cue.isVisible())
        self.assertEqual(w.cue.begin.text(),"结束休息")
        self.assertEqual(w.rest_page.clock.text(),"00:01")
        self.assertFalse(w.isVisible())
        self.assertEqual(self.sound.call_count,2)
        self.step()
        w.notify_end()
        self.assertTrue(w.cue.isVisible())
        self.assertEqual(self.sound.call_count,2)
        self.assertEqual(w.live.u.daily,1)
        QTest.mouseClick(w.cue,Qt.LeftButton,pos=QPoint(8,8))
        self.assertFalse(w.cue.isVisible())
        self.assertTrue(w.live.milestone)
        self.assertNotIn("complete",w.live.stats["1/code"])
        w.act("complete")
        self.assertFalse(w.live.milestone)
        self.assertEqual(w.live.stats["1/code"]["complete"],1)

    def test_monitor_suspension_and_stop(self):
        from unittest.mock import Mock
        w=self.w
        w.live.c["capture_authorized"]=True
        w.monitor=Mock()
        w.monitor.proc.poll.return_value=2
        w.monitor.sample.return_value=(0,None,"shared_display")
        self.step()
        self.assertTrue(w.capture_requested)
        self.assertIsNone(w.monitor)
        w.retry_after=0
        with patch("eyecare.desktop.Monitor") as factory:
            monitor=factory.return_value
            monitor.sample.return_value=(0,None,"waiting")
            self.step()
            factory.assert_called_once()
            monitor.proc.poll.return_value=2
            monitor.sample.return_value=(0,None,"capture_disabled")
            self.step()
            self.assertFalse(w.capture_requested)
            self.assertIsNone(w.monitor)

    def test_normal_launch_opens_dashboard_even_with_tray_preference(self):
        from eyecare.desktop import show_on_launch
        w=self.w
        w.live.c["presence"]="tray"
        with patch("eyecare.desktop.QSystemTrayIcon.isSystemTrayAvailable",return_value=True):
            show_on_launch(w,["app","--tray"])
            self.assertFalse(w.isVisible())
            show_on_launch(w,["app"])
            self.assertTrue(w.isVisible())
            self.assertIs(w.pages.currentWidget(),w.dashboard)

    def test_game_updates_without_focus_or_capture(self):
        from unittest.mock import Mock
        w=self.w
        w.withdraw()
        w.show()
        w.live.c.update(capture_authorized=True,adaptive_s=1200)
        w.capture_requested=True
        monitor=w.monitor=Mock()
        monitor.proc.poll.return_value=None
        w.diagnostics.click()
        # Exercise the normal visibility branch without touching the user's state.
        w.persist=Mock()
        w.game_process=Mock()
        w.game_process.exited.return_value=False
        w.testing=False
        for i in range(300):
            s=Summary(1,0,3,1,1)
            s.pad_active=1
            w.sample((w.live.u.now+timedelta(seconds=1),"streetfighter6.exe","streetfighter6.exe",s,8,0))
        monitor.close.assert_called_once()
        self.assertTrue(w.updatesEnabled())
        self.assertTrue(w.suspended)
        monitor.sample.assert_not_called()
        self.assertIn("5:00",w.current_scene.text())
        self.assertIn("游戏名单",w.evidence.text())
        self.assertIn("未授权",w.source.text())
        self.assertIn("手柄操作中",w.readout.text())
        self.assertIn("格斗游戏",w.scene_label.text())
        self.assertEqual(len(w.live_chart.samples),60)
        self.assertEqual(w.live_chart.values,["偏高","—","—","—"])
        self.assertFalse(w.cue.isVisible())
        with patch("eyecare.desktop.Monitor") as factory:
            factory.return_value.sample.return_value=(0,None,"waiting")
            self.step()
            factory.assert_called_once()
        w.monitor=None

    def test_enable_while_viewing_assistant(self):
        w=self.w
        w.withdraw()
        w.live.c["capture_authorized"]=True
        with patch("eyecare.desktop.Monitor") as factory:
            factory.return_value.proc.poll.return_value=None
            w.start_monitor()
            with patch.object(QApplication,"activeWindow",return_value=w):
                self.step()
            self.assertIn("检测已开启",w.source.text())
            self.assertNotIn("关闭",w.source.text())
            self.assertIn("等待前台",w.current_scene.text())
            w.stop_monitor()
            w.refresh()
            self.assertIn("已关闭",w.source.text())

    def test_full_screen_capture_and_silence(self):
        from types import SimpleNamespace
        from unittest.mock import Mock
        from eyecare.vision import Frame
        w=self.w
        w.withdraw()
        w.capture_requested=True
        w.live.c.update(capture_authorized=True,capture_games=True)
        w.monitor=Mock()
        w.monitor.proc.poll.return_value=None
        f=Frame(.6,.88,1,.81,.01,.02,.4,.3,11,0,.23,.5)
        with (patch("eyecare.desktop.allowed_now",return_value=False),
              patch("eyecare.desktop.notification_state",return_value=2) as shell,
              patch("eyecare.desktop.snapshot",return_value=SimpleNamespace(hwnd=1,full=True,confined=False))):
            for i,exe in enumerate(("code.exe","cs2.exe","cs2.exe")):
                if i==2:shell.return_value=3
                w.monitor.sample.return_value=(i+1,f,"")
                w.sample((w.live.u.now+timedelta(seconds=1),exe,exe,Summary(0,0,0,1,1),-1,-1))
                self.assertEqual(w.live_chart.values[1],"81%")
                self.assertFalse(w.cue.isVisible())
            self.assertGreater(w.live.visual_bonus,0)
            shell.return_value=4
            self.step()
            self.assertIsNone(w.monitor)
            self.assertIn("演示保护",w.source.text())
            self.assertEqual(w.live_chart.values[1],"—")

    def test_views(self):
        from eyecare.views import Trends
        w=self.w
        w.mini.setAttribute(Qt.WA_DontShowOnScreen)
        w.live.c["presence"]="mini"
        w.sync_presence()
        self.assertTrue(w.mini.isVisible())
        for ctx in ("locked","immersive","fps","video"):
            w.live.ctx=ctx
            w.sync_presence()
            self.assertFalse(w.mini.isVisible())
            self.assertFalse(w.guard.isActive())
            self.assertTrue(w.updatesEnabled())
        w.live.ctx="code"
        w.live.c["presence"]="companion"
        w.sync_presence()
        w.refresh()
        self.assertTrue(w.updatesEnabled())
        self.assertFalse(w.landscape.isHidden())
        self.assertTrue(w.diagnostic_card.isHidden())
        w.diagnostics.click()
        self.assertFalse(w.diagnostic_card.isHidden())
        dlg=Trends(w,w.live.archive)
        dlg.span.setCurrentIndex(1)
        self.assertEqual(len(dlg.charts[1].values),30)
        self.assertEqual(len(dlg.charts[0].values),24)
        self.assertFalse(dlg.grab().isNull())

    def test_cue_controls(self):
        w=self.w
        with patch.object(w,"open_status") as opened:
            QTest.mouseClick(w.cue.swap,Qt.LeftButton)
            self.assertTrue(w.live.prompt)
            QTest.mouseClick(w.cue.later,Qt.LeftButton)
            self.assertTrue(w.live.snooze)
            self.assertFalse(w.live.prompt)
            opened.assert_not_called()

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
        for _ in range(25):
            if not w.cue.isVisible():break
            QTest.qWait(10)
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
        w.live.c.update(max_break_s=90)
        w.live.c["activities"]=defaults()["activities"]
        w.live.u.now=datetime(2026,12,2,16,59,59)
        w.live.selected="看窗外远处"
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
        w.live.u.input_s=50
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

    def test_joint_credit_reaches_real_toast_and_respects_exclusion(self):
        from unittest.mock import Mock
        from eyecare.vision import Frame
        w=self.w
        w.withdraw()
        w.live.c.update(adaptive_s=1200,strategy="adaptive")
        w.live.u.streak=1179
        w.monitor=Mock()
        w.monitor.proc.poll.return_value=None
        f=Frame(.6,.88,1,.81,.01,.02,.4,.3,11,0,.23,.5)
        for i in range(20):
            s=Summary(0,0,0,1,1)
            s.scroll=int(i%3==0)
            w.monitor.sample.return_value=(i+1,f,"")
            w.sample((w.live.u.now+timedelta(seconds=1),"code.exe","code.exe",s,-1,-1))
            if w.live.prompt:break
        self.assertTrue(w.live.prompt)
        self.assertLess(w.live.u.streak,1199)
        self.assertIn("画面贡献",w.cue.details.text())
        w.live.c["exclude"]=["code.exe"]
        self.step()
        self.assertFalse(w.cue.isVisible())
        self.assertIsNone(w.signals.frame)
        w.monitor=None

    def test_separate_capture_exclusion_and_silent_guidance(self):
        from eyecare.desktop import Preferences,defaults
        with patch("eyecare.desktop.open_apps",return_value=["reader.exe","chat.exe"]):
            dlg=Preferences(self.w,defaults())
        dlg.app_table.item(1,2).setCheckState(Qt.Checked)
        dlg.app_table.item(0,1).setCheckState(Qt.Checked)
        with patch("eyecare.desktop.open_apps",return_value=["code.exe"]):
            dlg.reload_apps()
        self.assertGreaterEqual(dlg.app_table.rowCount(),3)
        self.assertEqual(dlg.app_table.item(0,0).text(),"code.exe")
        self.assertEqual(dlg.app_table.cellWidget(0,3).currentData(),"code")
        dlg.fields["motion"].setChecked(False)
        dlg.fields["sound"].setChecked(False)
        with patch("eyecare.desktop.QMessageBox.warning") as warning:
            dlg.apply()
            warning.assert_not_called()
        self.assertEqual(dlg.cfg["capture_exclude"],["reader.exe"])
        self.assertEqual(dlg.cfg["exclude"],["chat.exe"])
        self.assertFalse(dlg.cfg["motion"])
        self.assertFalse(dlg.cfg["sound"])

    def test_90s_advice_chimes_once_at_60_and_keeps_timing(self):
        from eyecare.live import defaults
        w=self.w
        w.withdraw()
        w.live.c=defaults() | dict(long_breaks=True)
        w.live.u.streak=4500
        w.refresh()
        w.act("start")
        self.assertEqual(w.live.rest[2]["seconds"],90)
        self.assertEqual(w.alarm.interval(),60005)
        start=w.started
        with patch("eyecare.desktop.time.monotonic",return_value=start+60.1):
            w.finish_timer()
            w.finish_timer()
            self.assertTrue(w.live.rest)
            self.assertTrue(w.live.milestone)
            self.assertEqual(w.rest_page.clock.text(),"01:00")
            self.assertEqual(self.sound.call_count,2)
        with patch("eyecare.desktop.time.monotonic",return_value=start+114.2):
            w.check_cue()
            self.assertEqual(w.rest_page.clock.text(),"01:54")
            QTest.mouseClick(w.cue.begin,Qt.LeftButton)
        self.assertIsNone(w.live.rest)
        self.assertEqual(w.live.last_break["seconds"],114)
        self.assertFalse(w.live.recovery)
        self.assertEqual(self.sound.call_count,2)

    def test_sf6_keeps_desktop_surface_and_chime_off(self):
        SF6="streetfighter6.exe"
        w=self.w
        w.withdraw()
        w.live.c.update(game_cue=True)
        w.live.block=w.live.p[w.live.active].until=0
        self.exe.return_value=SF6
        def sample(active):
            s=Summary(0,0,0,1,1)
            s.other_active=0
            s.pad_active=active
            w.sample((w.live.u.now+timedelta(seconds=1),SF6,SF6,s,active,0))
        with patch.object(w,"try_corner",return_value=True) as show:
            sample(1)
            for _ in range(9):sample(0)
            self.assertFalse(show.called)
            sample(0)
            sample(0)
            self.assertEqual(show.call_count,1)
            self.assertEqual(w.fight.counts["shown"],1)
            self.assertFalse(w.cue.isVisible())
            self.assertEqual(self.sound.call_count,1)
            self.exe.return_value="code.exe"
            self.step()
            self.assertFalse(w.cue.isVisible())

    def test_game_surface_stops_at_resume_or_focus_loss(self):
        from eyecare.passive import GameCorner,snapshot
        from dataclasses import replace
        import time
        corner=GameCorner()
        corner.setAttribute(Qt.WA_DontShowOnScreen)
        self.addCleanup(corner.deleteLater)
        self.assertTrue(corner.safe())
        self.assertTrue(corner.windowFlags() & Qt.WindowTransparentForInput)
        self.assertTrue(corner.windowFlags() & Qt.WindowDoesNotAcceptFocus)
        base=snapshot()
        if not base:self.skipTest("No interactive display")
        corner.base=base
        corner.started=time.monotonic()
        corner.slot=0
        with patch("eyecare.passive.snapshot",return_value=base),patch.object(corner.lib,"padIdle",return_value=0):
            corner.show()
            corner.poll()
            self.assertFalse(corner.isVisible())
        with patch("eyecare.passive.snapshot",return_value=replace(base,hwnd=0)):
            corner.show()
            corner.poll()
            self.assertFalse(corner.isVisible())
        self.assertIn(base.hwnd,corner.disabled)
        corner.disabled.clear()
        with patch("eyecare.passive.snapshot",return_value=replace(base,cursor=(0,0,1,1))):
            corner.show()
            corner.poll()
        self.assertFalse(corner.isVisible())
        self.assertIn(base.hwnd,corner.disabled)

    def test_assistant_preserves_last_external_frame_without_credit(self):
        from unittest.mock import Mock
        from eyecare.vision import Frame
        w=self.w
        w.withdraw()
        w.monitor=Mock()
        w.monitor.proc.poll.return_value=None
        f=Frame(.6,.88,1,.81,.01,.02,.4,.3,11,0,.23,.5)
        w.monitor.sample.return_value=(1.0,f,"")
        self.step()
        self.assertIsNotNone(w.signals.frame)
        before_visual=w.live.visual_bonus
        with patch.object(QApplication,"activeWindow",return_value=w),patch("eyecare.desktop.fg",return_value=2):
            w.sample((w.live.u.now+timedelta(seconds=1),"pythonw.exe","pythonw.exe",Summary(0,0,0,1,1),-1,-1))
        self.assertIsNotNone(w.signals.frame)
        self.assertIn("亮区 81%",w.details.text())
        self.assertEqual(w.signals.rates,{})
        self.assertEqual(w.live.visual_bonus,before_visual)
        w.monitor=None

    def test_window_switch_withdraw_requeues_prompt(self):
        from types import SimpleNamespace
        w=self.w
        w.live.c.update(adaptive_s=2,minimum_s=600)
        w.live.u.reset_round()
        w.live.change_settings(w.live.c)
        for _ in range(3):self.step()
        self.assertTrue(w.live.prompt)
        with (patch("eyecare.desktop.fg",return_value=99),
              patch("eyecare.desktop.snapshot",return_value=SimpleNamespace(hwnd=99,full=False,confined=False)),
              patch("eyecare.desktop.foreground_exe",return_value="chrome.exe")):
            w.sample((w.live.u.now+timedelta(seconds=1),"chrome.exe","chrome.exe",Summary(0,0,0,1,1),-1,-1))
            self.assertFalse(w.live.prompt)
            self.assertLessEqual(w.live.block-w.live.t,2)
            for _ in range(3):
                w.sample((w.live.u.now+timedelta(seconds=1),"chrome.exe","chrome.exe",Summary(0,0,0,1,1),-1,-1))
            self.assertTrue(w.live.prompt)

    def test_manual_start_tolerates_duration_step_up(self):
        from eyecare.live import defaults
        w=self.w
        w.withdraw()
        w.live.c=defaults()
        w.live.u.streak=220
        w.refresh()
        self.assertEqual(w.displayed["seconds"],25)
        w.live.u.streak=300
        w.act("start")
        self.assertIsNotNone(w.live.rest)
        self.assertEqual(w.live.rest[2]["name"],w.displayed["name"])

    def test_try_corner_allows_quns_busy_for_games_only(self):
        from unittest.mock import Mock
        w=self.w
        w.withdraw()
        w.corner=Mock()
        w.corner.show_for.return_value=True
        activity=dict(name="室内远眺",seconds=60,daylight=False)
        with patch("eyecare.desktop.allowed_now",return_value=False),patch("eyecare.desktop.notification_state",return_value=2):
            self.assertTrue(w.try_corner(activity,0,game=True))
            self.assertFalse(w.try_corner(activity,-1,game=False))
        with patch("eyecare.desktop.allowed_now",return_value=False),patch("eyecare.desktop.notification_state",return_value=3):
            self.assertFalse(w.try_corner(activity,0,game=True))
