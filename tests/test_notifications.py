"""Qt event tests with invisible Windows test surfaces and stubbed audio."""
import unittest
from eyecare.platforms import Availability
from datetime import timedelta
from unittest.mock import patch
from PySide6.QtTest import QTest
from PySide6.QtCore import QPoint
from eyecare.ui.desktop import QApplication,Qt,Window,STYLE,Summary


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
        patch("eyecare.platforms.windows.services.foreground_id",return_value=1).start()
        patch("eyecare.platforms.windows.services.snapshot",return_value=SimpleNamespace(window_id=1,full=False,confined=False)).start()
        self.exe=patch("eyecare.platforms.windows.services.foreground_exe",return_value="code.exe").start()
        patch("eyecare.ui.desktop.allowed_now",return_value=True).start()
        self.sound=patch("eyecare.platforms.windows.audio.Player.play").start()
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
        w.monitor.running.return_value=False
        w.monitor.sample.return_value=(0,None,"shared_display")
        self.step()
        self.assertTrue(w.capture_requested)
        self.assertIsNone(w.monitor)
        w.retry_after=0
        with patch("eyecare.platforms.windows.services.Monitor") as factory:
            monitor=factory.return_value
            monitor.sample.return_value=(0,None,"waiting")
            self.step()
            factory.assert_called_once()
            monitor.running.return_value=False
            monitor.sample.return_value=(0,None,"capture_disabled")
            self.step()
            self.assertFalse(w.capture_requested)
            self.assertIsNone(w.monitor)

    def test_normal_launch_opens_dashboard_even_with_tray_preference(self):
        from eyecare.ui.desktop import show_on_launch
        w=self.w
        w.live.c["presence"]="tray"
        with patch("eyecare.ui.desktop.QSystemTrayIcon.isSystemTrayAvailable",return_value=True):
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
        monitor.running.return_value=True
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
        with patch("eyecare.platforms.windows.services.Monitor") as factory:
            factory.return_value.sample.return_value=(0,None,"waiting")
            self.step()
            factory.assert_called_once()
        w.monitor=None

    def test_enable_while_viewing_assistant(self):
        w=self.w
        w.withdraw()
        w.live.c["capture_authorized"]=True
        with patch("eyecare.platforms.windows.services.Monitor") as factory:
            factory.return_value.running.return_value=True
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
        from eyecare.core.vision import Frame
        w=self.w
        w.withdraw()
        w.capture_requested=True
        w.live.c.update(capture_authorized=True,capture_games=True)
        w.monitor=Mock()
        w.monitor.running.return_value=True
        f=Frame(.6,.88,1,.81,.01,.02,.4,.3,11,0,.23,.5)
        with (patch("eyecare.ui.desktop.allowed_now",return_value=False),
              patch("eyecare.platforms.windows.services.notification_state",return_value=Availability.BUSY) as shell,
              patch("eyecare.platforms.windows.services.snapshot",return_value=SimpleNamespace(window_id=1,full=True,confined=False))):
            for i,exe in enumerate(("code.exe","cs2.exe","cs2.exe")):
                if i==2:shell.return_value=Availability.FULLSCREEN
                w.monitor.sample.return_value=(i+1,f,"")
                self.exe.return_value=exe
                w.sample((w.live.u.now+timedelta(seconds=1),exe,exe,Summary(0,0,0,1,1),-1,-1))
                self.assertEqual(w.live_chart.values[1],"81%")
                if exe=="cs2.exe":self.assertFalse(w.cue.isVisible())
            self.assertGreater(w.live.visual_bonus,0)
            shell.return_value=Availability.BLOCKED
            self.exe.return_value="code.exe"
            self.step()
            self.assertIsNone(w.monitor)
            self.assertIn("演示保护",w.source.text())
            self.assertEqual(w.live_chart.values[1],"—")

    def test_views(self):
        from eyecare.ui.views import Trends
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
        self.assertEqual(len(dlg.charts[0].values),24)
        self.assertEqual(len(dlg.charts[1].values),24)
        self.assertEqual(len(dlg.charts[2].values),30)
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
        from eyecare.core.live import defaults
        w=self.w
        w.live.c.update(max_break_s=90)
        w.live.c["activities"]=defaults()["activities"]
        w.live.u.now=datetime(2026,12,2,16,59,59)
        w.live.selected="看窗外远处"
        w.offered=w.live.choice()
        self.assertTrue(w.offered["daylight"])
        with patch("eyecare.ui.desktop.datetime") as clock:
            clock.now.return_value=datetime(2026,12,2,17)
            w.start_from_cue()
        self.assertFalse(w.live.rest)
        self.assertFalse(w.live.prompt)
        self.assertFalse(w.cue.isVisible())
        self.assertEqual(w.live.stats["1/code"]["withdrawn"],1)

    def test_signal_surface_matches_model(self):
        from eyecare.core.vision import Frame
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
        from eyecare.core.vision import Frame
        w=self.w
        w.withdraw()
        w.live.c.update(adaptive_s=1200,strategy="adaptive")
        w.live.u.streak=1179
        w.monitor=Mock()
        w.monitor.running.return_value=True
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
        from eyecare.ui.desktop import Preferences,defaults
        with patch("eyecare.platforms.windows.services.open_apps",return_value=["reader.exe","chat.exe"]):
            dlg=Preferences(self.w,defaults())
        dlg.app_table.item(1,2).setCheckState(Qt.Checked)
        dlg.app_table.item(0,1).setCheckState(Qt.Checked)
        with patch("eyecare.platforms.windows.services.open_apps",return_value=["code.exe"]):
            dlg.reload_apps()
        self.assertGreaterEqual(dlg.app_table.rowCount(),3)
        self.assertEqual(dlg.app_table.item(0,0).text(),"code.exe")
        self.assertEqual(dlg.app_table.cellWidget(0,3).currentData(),"code")
        dlg.fields["motion"].setChecked(False)
        dlg.fields["sound"].setChecked(False)
        with patch("eyecare.ui.desktop.QMessageBox.warning") as warning:
            dlg.apply()
            warning.assert_not_called()
        self.assertEqual(dlg.cfg["capture_exclude"],["reader.exe"])
        self.assertEqual(dlg.cfg["exclude"],["chat.exe"])
        self.assertFalse(dlg.cfg["motion"])
        self.assertFalse(dlg.cfg["sound"])

    def test_90s_advice_chimes_once_at_target_and_keeps_timing(self):
        from eyecare.core.live import defaults
        w=self.w
        w.withdraw()
        w.live.c=defaults() | dict(long_breaks=True)
        w.live.u.streak=4500
        w.refresh()
        w.act("start")
        self.assertEqual(w.live.rest[2]["seconds"],90)
        self.assertEqual(w.alarm.interval(),90005)
        start=w.started
        with patch("eyecare.ui.desktop.time.monotonic",return_value=start+60.1):
            w.finish_timer()
            self.assertFalse(w.live.milestone)
            self.assertEqual(self.sound.call_count,1)
        with patch("eyecare.ui.desktop.time.monotonic",return_value=start+90.1):
            w.finish_timer()
            w.finish_timer()
            self.assertTrue(w.live.rest)
            self.assertTrue(w.live.milestone)
            self.assertEqual(w.rest_page.clock.text(),"01:30")
            self.assertEqual(self.sound.call_count,2)
        with patch("eyecare.ui.desktop.time.monotonic",return_value=start+114.2):
            w.check_cue()
            self.assertEqual(w.rest_page.clock.text(),"01:54")
            QTest.mouseClick(w.cue.begin,Qt.LeftButton)
        self.assertIsNone(w.live.rest)
        self.assertEqual(w.live.last_break["seconds"],114)
        self.assertFalse(w.live.recovery)
        self.assertEqual(self.sound.call_count,2)

    def test_game_corner_chimes_once_without_desktop_surface(self):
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
        from unittest.mock import Mock
        w.corner=Mock(game=True)
        w.corner.isVisible.return_value=False
        def show_corner(*args,**kwargs):
            w.corner.isVisible.return_value=True
            return True
        w.corner.show_for.side_effect=show_corner
        self.sound.reset_mock()
        with patch.object(w.player,"stop") as stop:
            sample(1)
            for _ in range(9):sample(0)
            w.corner.show_for.assert_not_called()
            self.sound.assert_not_called()
            stop.reset_mock()
            sample(0)
            sample(0)
            w.corner.show_for.assert_called_once()
            self.assertEqual(w.fight.counts["shown"],1)
            self.assertFalse(w.cue.isVisible())
            self.sound.assert_called_once_with("start",w.live.c["volume"],w.live.c["sound_preset"])
            stop.assert_not_called()
            w.corner.isVisible.return_value=False
            sample(1)
            stop.assert_called_once()
            self.exe.return_value="code.exe"
            self.step()
            self.assertFalse(w.cue.isVisible())

    def test_game_chime_respects_silence_and_foreground(self):
        w=self.w
        w.withdraw()
        w.live.ctx="fight"
        w.exe=self.exe.return_value="streetfighter6.exe"
        w.live.c.update(game_cue=True,ceiling="card",sound=True,quiet_night=False)
        self.assertTrue(w.audio_safe(game=True))
        self.assertFalse(w.audio_safe())
        for override in (dict(sound=False),dict(game_cue=False),dict(ceiling="subtle"),
                         dict(exclude=[w.exe]),dict(quiet_night=True,night_start=22,night_end=7)):
            with patch.dict(w.live.c,override), patch("eyecare.ui.desktop.datetime") as clock:
                clock.now.return_value.hour=23
                self.assertFalse(w.audio_safe(game=True))
        with patch("eyecare.platforms.windows.services.foreground_id",return_value=2):
            self.assertFalse(w.audio_safe(game=True))
        self.sound.reset_mock()
        with patch.object(w.fight,"tick",return_value=True), patch.object(w.live,"game_cue",return_value=False):
            w.game_sample(w.live.u.now,"fight",w.exe,Summary(),0,0)
        self.sound.assert_not_called()

    def test_game_surface_stops_at_resume_or_focus_loss(self):
        from eyecare.platforms.windows.passive import GameCorner,snapshot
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
        with patch("eyecare.platforms.windows.passive.snapshot",return_value=base),patch.object(corner.lib,"padIdle",return_value=0):
            corner.show()
            corner.poll()
            self.assertFalse(corner.isVisible())
        with patch("eyecare.platforms.windows.passive.snapshot",return_value=replace(base,hwnd=0)):
            corner.show()
            corner.poll()
            self.assertFalse(corner.isVisible())
        self.assertIn(base.hwnd,corner.disabled)
        corner.disabled.clear()
        with patch("eyecare.platforms.windows.passive.snapshot",return_value=replace(base,cursor=(0,0,1,1))):
            corner.show()
            corner.poll()
        self.assertFalse(corner.isVisible())
        self.assertIn(base.hwnd,corner.disabled)

    def test_assistant_preserves_last_external_frame_without_credit(self):
        from unittest.mock import Mock
        from eyecare.core.vision import Frame
        w=self.w
        w.withdraw()
        w.monitor=Mock()
        w.monitor.running.return_value=True
        f=Frame(.6,.88,1,.81,.01,.02,.4,.3,11,0,.23,.5)
        w.monitor.sample.return_value=(1.0,f,"")
        self.step()
        self.assertIsNotNone(w.signals.frame)
        before_visual=w.live.visual_bonus
        with patch.object(QApplication,"activeWindow",return_value=w),patch("eyecare.platforms.windows.services.foreground_id",return_value=2):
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
        with (patch("eyecare.platforms.windows.services.foreground_id",return_value=99),
              patch("eyecare.platforms.windows.services.snapshot",return_value=SimpleNamespace(window_id=99,full=False,confined=False)),
              patch("eyecare.platforms.windows.services.foreground_exe",return_value="chrome.exe")):
            w.sample((w.live.u.now+timedelta(seconds=1),"chrome.exe","chrome.exe",Summary(0,0,0,1,1),-1,-1))
            self.assertFalse(w.live.prompt)
            self.assertLessEqual(w.live.block-w.live.t,2)
            for _ in range(3):
                w.sample((w.live.u.now+timedelta(seconds=1),"chrome.exe","chrome.exe",Summary(0,0,0,1,1),-1,-1))
            self.assertTrue(w.live.prompt)

    def test_manual_start_tolerates_duration_step_up(self):
        from eyecare.core.live import defaults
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
        with patch("eyecare.ui.desktop.allowed_now",return_value=False),patch("eyecare.platforms.windows.services.notification_state",return_value=Availability.BUSY):
            self.assertTrue(w.try_corner(activity,0,game=True))
            self.assertFalse(w.try_corner(activity,-1,game=False))
        with patch("eyecare.ui.desktop.allowed_now",return_value=False),patch("eyecare.platforms.windows.services.notification_state",return_value=Availability.FULLSCREEN):
            self.assertFalse(w.try_corner(activity,0,game=True))

    def test_elevated_game_session_fallback_enters_immersive_and_reports(self):
        from types import SimpleNamespace
        w=self.w
        w.withdraw()
        with (patch("eyecare.ui.desktop.allowed_now",return_value=False),
              patch("eyecare.platforms.windows.services.notification_state",return_value=Availability.BUSY),
              patch("eyecare.platforms.windows.services.foreground_id",return_value=77),
              patch("eyecare.platforms.windows.services.snapshot",return_value=SimpleNamespace(window_id=77,full=True,confined=True)),
              patch("eyecare.platforms.windows.services.foreground_exe",return_value="silverpalaceclient-win64-shipping.exe")):
            for _ in range(4):
                s=Summary(0,0,0,1,1)
                s.other_active=1
                s.session_slots=16
                w.sample((w.live.u.now+timedelta(seconds=1),"silverpalaceclient-win64-shipping.exe",
                          "silverpalaceclient-win64-shipping.exe",s,-1,-1))
            self.assertEqual(w.live.ctx,"immersive")
            self.assertEqual(w.live.level,"elevated")
            self.assertIn("受限前景 · 会话活动 800 ms",w.readout.text())
            for _ in range(5):
                s=Summary(0,0,0,1,1)
                s.other_active=1
                s.session_slots=19
                w.sample((w.live.u.now+timedelta(seconds=1),"silverpalaceclient-win64-shipping.exe",
                          "silverpalaceclient-win64-shipping.exe",s,-1,-1))
        self.assertEqual(w.live.ctx,"immersive")
        self.assertEqual(w.live.level,"high")
        self.assertIn("受限前景 · 会话活动 950 ms",w.readout.text())
        self.assertIn("受限前景 · 会话活动 950 ms",w.inputs.text())

    def test_audio_and_popup_allowed_with_unfocused_game_and_blocked_only_when_muted(self):
        from eyecare.ui.desktop import Preferences
        from types import SimpleNamespace
        w=self.w
        w.withdraw()
        # Unfocused game on Monitor 1 sets QUNS_BUSY (2); Monitor 2 code.exe must still allow sound & popups.
        with (patch("eyecare.ui.desktop.allowed_now",return_value=False),
              patch("eyecare.platforms.windows.services.notification_state",return_value=Availability.BUSY),
              patch("eyecare.platforms.windows.services.snapshot",return_value=SimpleNamespace(window_id=1,full=False,confined=False))):
            w.live.ctx="code"
            self.assertTrue(w.audio_safe())
            self.assertTrue(w.can_deliver("code.exe"))
            # Explicitly muted app must stay silent and block delivery.
            w.live.c["exclude"]=["code.exe"]
            self.assertFalse(w.audio_safe())
            self.assertFalse(w.can_deliver("code.exe"))
            w.live.c["exclude"]=[]
            # Preview sound button in Settings must work regardless of QUNS_BUSY.
            from PySide6.QtWidgets import QPushButton
            dlg=Preferences(w,w.live.c)
            preview_btn=next(b for b in dlg.findChildren(QPushButton) if b.text()=="试听开始")
            with patch.object(w.player,"play") as play:
                dlg.tone.setCurrentIndex(1)
                preview_btn.click()
                play.assert_called_once_with("start",dlg.numbers["volume"][0].value(),dlg.tone.currentData())

    def test_pre_due_boundary_delivery(self):
        from types import SimpleNamespace
        w=self.w
        w.withdraw()
        w.live.c.update(adaptive_s=100,minimum_s=10,pre_due=True,strategy="adaptive")
        w.live.u.reset_round()
        w.live.change_settings(w.live.c)
        w.live.block=w.live.p[1].until=0
        w.live.u.streak=88
        w.prev_ctx="code"
        w.window_id=1
        w.exe="code.exe"
        # Switch to chrome.exe and settle for 2 quiet seconds -> triggers pre-due at 90% load!
        with (patch("eyecare.platforms.windows.services.foreground_id",return_value=2),
              patch("eyecare.platforms.windows.services.snapshot",return_value=SimpleNamespace(window_id=2,full=False,confined=False)),
              patch("eyecare.platforms.windows.services.foreground_exe",return_value="chrome.exe")):
            for _ in range(2):
                w.sample((w.live.u.now+timedelta(seconds=1),"chrome.exe","chrome.exe",Summary(0,0,0,1,1),-1,-1))
        self.assertTrue(w.live.prompt)
        self.assertIn("还差约",w.live.pre_due_note)
        self.assertIn("还差约",w.cue.details.text())

    def test_auto_complete_rest_after_milestone_on_sustained_return(self):
        from eyecare.core.live import defaults
        w=self.w
        w.withdraw()
        w.live.c=defaults() | dict(auto_end_rest=True)
        w.live.u.streak=1200
        w.refresh()
        w.act("start")
        start=w.started
        # Milestone has passed (70s elapsed on 60s break).
        with patch("eyecare.ui.desktop.time.monotonic",return_value=start+70.0):
            w.finish_timer()
            self.assertTrue(w.live.milestone)
            # Single accidental 1-slice mouse bump does not end rest.
            w.sample((w.live.u.now+timedelta(seconds=1),"code.exe","code.exe",Summary(0,0,1,1,1),-1,-1))
            self.assertTrue(w.live.rest)
            # 6 consecutive seconds of real keyboard/mouse activity auto-completes rest!
            for _ in range(6):
                w.sample((w.live.u.now+timedelta(seconds=1),"code.exe","code.exe",Summary(2,0,3,1,1),-1,-1))
        self.assertIsNone(w.live.rest)
        self.assertEqual(w.live.last_break["seconds"],64)
        self.assertEqual(w.live.stats["auto_rest"]["complete"],1)

    def test_preferences_wheel_blocked_on_combos_allowed_on_spinbox(self):
        from eyecare.ui.desktop import Preferences,defaults
        from PySide6.QtGui import QWheelEvent
        from PySide6.QtCore import QPointF
        dlg=Preferences(self.w,defaults())
        with patch("eyecare.platforms.windows.services.open_apps",return_value=["code.exe"]):
            dlg.reload_apps()
        combo=dlg.app_table.cellWidget(0,3)
        before_idx=combo.currentIndex()
        ev=QWheelEvent(QPointF(5,5),QPointF(5,5),QPoint(0,120),QPoint(0,120),
                       Qt.NoButton,Qt.NoModifier,Qt.NoScrollPhase,False)
        QApplication.sendEvent(combo,ev)
        self.assertEqual(combo.currentIndex(),before_idx)
        # Numeric spinbox still accepts wheel!
        sb=dlg.numbers["adaptive_s"][0]
        before_val=sb.value()
        ev2=QWheelEvent(QPointF(5,5),QPointF(5,5),QPoint(0,120),QPoint(0,120),
                        Qt.NoButton,Qt.NoModifier,Qt.NoScrollPhase,False)
        QApplication.sendEvent(sb,ev2)
        self.assertEqual(sb.value(),before_val+1)
