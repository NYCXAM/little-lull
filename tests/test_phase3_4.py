"""Tests for Phase 3 (Timeline, Active Timing Policy, Optional Hourly Adapt, Daily/Weekly Recap)
and Phase 4 (Pure-Python Local Behavioral Small Models: Accept, BreakThreshold, TaskClassifier)."""
from datetime import datetime, timedelta
import json
import unittest

from PySide6.QtCore import Qt

from eyecare.core.archive import Archive
from eyecare.core.live import Live, defaults
from eyecare.core.ml import (
    AcceptPredictor,
    BehaviorModels,
    BreakThresholdModel,
    TaskClassifier,
    extract_accept_features,
    extract_threshold_features,
)
from eyecare.core.recap import daily_recap, weekly_recap
from eyecare.core.timeline import Timeline, segment_summary
from eyecare.core.timing import TimingStats
from eyecare.core.vision import Frame
from eyecare.ui.desktop import QApplication, STYLE
from eyecare.ui.views import Trends


class Phase3TimelineRecapTimingTests(unittest.TestCase):
    def test_timeline_debounce_events_drilldown_and_privacy(self):
        now = datetime(2026, 12, 22, 21, 0, 0)
        tl = Timeline(now.date())
        read_f = Frame(.7, .9, 1.0, .65, .05, 0.0, .5, .40, 14, .01, .18, .5, 0, 0)
        # 25s reading
        for _ in range(25):
            tl.tick(now, ctx="pdf", task="阅读", confidence="中",
                    load_deltas=dict(near=0.15, glare=0.05, cumulative=1.0),
                    frame=read_f, local_density=0.45, logical_h=14.0, wheel=True)
            now += timedelta(seconds=1)
        # Brief 6s Alt-Tab to other app should NOT fragment reading segment!
        for _ in range(6):
            tl.tick(now, ctx="other", task="其他", confidence="弱",
                    load_deltas=dict(cumulative=1.0), active=True)
            now += timedelta(seconds=1)
        self.assertEqual(len(tl.entries), 1)
        self.assertEqual(tl.entries[0]["task"], "阅读")
        # Sustained 20s coding splits cleanly into a second segment.
        for _ in range(20):
            tl.tick(now, ctx="code", task="编程编辑", confidence="较强",
                    load_deltas=dict(near=0.1, interaction=0.25, cumulative=1.0),
                    frame=read_f, local_density=0.40, logical_h=13.0, typing=True, active=True, level="normal", effort=0.4)
            now += timedelta(seconds=1)
        self.assertEqual(len(tl.entries), 2)
        self.assertEqual(tl.entries[1]["task"], "编程编辑")
        tl.add_note(now, "负荷达 88%，趁编程停顿提前提醒")
        tl.add_event(now, "prompt", "建议休息 · 室内远眺 60s", "趁编程停顿空档提前提醒")
        info = segment_summary(tl.entries[1])
        self.assertIn("编程编辑", info["headline"])
        self.assertIn("负荷来源", info["load_text"])
        self.assertIn("画面", info["signal_text"])
        self.assertIn("提前提醒", info["decision_text"])
        # Privacy check: snapshot contains no Frame objects or exe names
        blob = json.dumps(tl.snapshot(), ensure_ascii=False)
        self.assertNotIn(".exe", blob)
        self.assertNotIn("Frame", blob)

    def test_active_timing_policy_pre_due_and_grace_hold(self):
        ts = TimingStats()
        # High-acceptance video_pause -> aggressive 0.82 pre-due gate
        for _ in range(6):
            ts.record("video_pause", "shown")
            ts.record("video_pause", "accept")
        self.assertEqual(ts.pre_due_threshold("video_pause"), 0.82)
        # Low-acceptance window_switch -> suppressed during pre-due (>1.0)
        for _ in range(8):
            ts.record("window_switch", "shown")
            ts.record("window_switch", "ignore")
        self.assertGreater(ts.pre_due_threshold("window_switch"), 1.0)
        # Low threshold acceptance + high code_pause acceptance -> brief grace hold past 100%
        for _ in range(8):
            ts.record("threshold", "shown")
            ts.record("threshold", "ignore")
        for _ in range(6):
            ts.record("code_pause", "shown")
            ts.record("code_pause", "accept")
        hold, reason = ts.should_wait_for_better("code", 1.02, 10, 180)
        self.assertTrue(hold)
        self.assertIn("写代码停手后", reason)
        # Past grace cap (60s) -> never holds forever!
        hold_late, _ = ts.should_wait_for_better("code", 1.02, 65, 180)
        self.assertFalse(hold_late)

    def test_due_desktop_reminder_does_not_wait_indefinitely_on_typing(self):
        now = datetime(2026, 12, 22, 15, 0, 0)
        m = Live(defaults() | dict(adaptive_s=5, minimum_s=5, max_defer_s=180), now)
        delivered_at = None
        for i in range(25):
            if m.step(m.u.now + timedelta(seconds=1), "code", "normal", lambda: True, typing=True):
                delivered_at = i + 1
                break
        self.assertIsNotNone(delivered_at)
        self.assertLessEqual(delivered_at, 16)
        self.assertTrue(m.prompt)

    def test_optional_hourly_adaptation_toggle(self):
        now = datetime(2026, 12, 22, 22, 0, 0)
        c = defaults() | dict(adaptive_s=1200, minimum_s=600, hourly_adapt=False)
        m = Live(c, now)
        # Seed 6 days of data chronologically: hour 10 light (1.0x), hour 22 heavy (1.45x) + tired feedback
        for d in range(6, 0, -1):
            day = now.replace(hour=10) - timedelta(days=d)
            for i in range(900):
                m.archive.second(day + timedelta(seconds=i), 1.0, False, False, None)
            eve = now.replace(hour=22) - timedelta(days=d)
            for i in range(900):
                m.archive.second(eve + timedelta(seconds=i), 1.45, False, False, None, night=True)
            m.archive.feedback("tired", 2, when=eve)
        m.archive.advance(now)
        # Disabled by default -> adaptive_s unchanged
        self.assertEqual(m.policy_config()["adaptive_s"], 1200)
        # Enabled -> 22:00 gets tightened gently with explicit explanation
        m.c["hourly_adapt"] = True
        self.assertLess(m.policy_config()["adaptive_s"], 1200)
        self.assertIn("提醒会早一些", m.hourly_note)

    def test_daily_and_weekly_intelligent_recap(self):
        now = datetime(2026, 12, 22, 22, 30, 0)
        a = Archive({}, now)
        # Prior week (days ago 7..11): longer streaks (36 min), lower night bright (20%)
        for ago in range(7, 12):
            day = str(now.date() - timedelta(days=ago))
            a.days[day] = dict(
                use_s=7200, idle_s=0, high_s=1000, bright_s=1000, dense_s=400, dynamic_s=200,
                visual_s=4000, night_visual_s=1000, night_bright_s=200,
                away_reset=0, natural_rests=1, proactive_rests=1,
                start=4, complete=4, effective=3, interrupt=1, rest_s=240,
                segments=3, current_s=0, longest_s=2800, hours=[0.] * 24,
                hour_use_s=[0] * 24, hour_high_s=[0] * 24, hour_proactive=[0] * 24,
                hour_prompt=[0] * 24, hour_accept=[0] * 24, hour_fb={}, triggers={},
                activities={"室内远眺": 3}, feedback={"better": 2, "tired": 2},
            )
        # Current week (days ago 0..4): shorter streaks (24 min -> -16 min!), higher night bright (45% -> +25%)
        for ago in range(0, 5):
            day = str(now.date() - timedelta(days=ago))
            a.days[day] = dict(
                use_s=7200, idle_s=0, high_s=800, bright_s=1800, dense_s=1600, dynamic_s=200,
                visual_s=4000, night_visual_s=1000, night_bright_s=450,
                away_reset=0, natural_rests=2, proactive_rests=3,
                start=5, complete=5, effective=5, interrupt=0, rest_s=360,
                segments=5, current_s=0, longest_s=1800, hours=[0.] * 24,
                hour_use_s=[0] * 24, hour_high_s=[0] * 24, hour_proactive=[0] * 24,
                hour_prompt=[0] * 24, hour_accept=[0] * 24, hour_fb={}, triggers={},
                activities={"离屏走动": 4}, feedback={"better": 4, "tired": 1},
            )
        a.today = a.days[str(now.date())]
        ts = TimingStats()
        for _ in range(5):
            ts.record("post_game", "shown"); ts.record("post_game", "accept")
            ts.record("threshold", "shown"); ts.record("threshold", "ignore")
        w_lines = weekly_recap(a, ts)
        joined = "\n".join(w_lines)
        self.assertIn("减少", joined)
        self.assertIn("晚上看偏亮画面", joined)
        self.assertIn("游戏结束后", joined)
        d_lines = daily_recap(a, ts)
        self.assertTrue(1 <= len(d_lines) <= 4)


class Phase4LocalSmallModelTests(unittest.TestCase):
    def test_accept_predictor_learns_and_beats_baseline(self):
        model = AcceptPredictor()
        for i in range(30):
            # User accepts post_game (y=1) and ignores threshold (y=0)
            x_yes = extract_accept_features(load_ratio=1.0, streak_s=1800, daily_s=7200,
                                            hour=21, trigger="post_game", effort=0.1, quiet_s=10, hour_accept_prior=0.7)
            x_no = extract_accept_features(load_ratio=1.0, streak_s=1200, daily_s=3600,
                                           hour=14, trigger="threshold", effort=0.8, quiet_s=0, hour_accept_prior=0.3)
            model.observe(x_yes, 1.0)
            model.observe(x_no, 0.0)
        self.assertTrue(model.ready)
        p_yes = model.predict(x_yes)
        p_no = model.predict(x_no)
        self.assertGreater(p_yes, 0.75)
        self.assertLess(p_no, 0.25)
        summ = model.summary()
        self.assertGreater(summ["accuracy"], summ["base_accuracy"])
        self.assertLess(summ["brier"], summ["base_brier"])
        self.assertTrue(bool(model.explain(x_yes)))
        # Round-trip snapshot
        clone = AcceptPredictor(model.snapshot())
        self.assertAlmostEqual(clone.predict(x_yes), p_yes, places=3)

    def test_break_threshold_model_clamped_and_calibrated(self):
        model = BreakThresholdModel()
        x_night_glare = extract_threshold_features(
            dimensions=dict(near=10, glare=300, dynamic=0, interaction=50, cumulative=900),
            debt_ratio=0.3, hour=23, night=True, daily_s=18000, is_text_task=False,
        )
        x_day_light = extract_threshold_features(
            dimensions=dict(near=20, glare=10, dynamic=0, interaction=20, cumulative=1200),
            debt_ratio=0.0, hour=10, night=False, daily_s=1800, is_text_task=False,
        )
        for _ in range(18):
            model.observe(x_night_glare, 0.84, weight=1.0)
            model.observe(x_day_light, 1.14, weight=1.0)
        self.assertTrue(model.ready)
        m_night = model.effective_multiplier(x_night_glare)
        m_day = model.effective_multiplier(x_day_light)
        self.assertLess(m_night, m_day)
        self.assertGreaterEqual(m_night, 0.78)
        self.assertLessEqual(m_day, 1.22)
        summ = model.summary()
        self.assertLess(summ["mae"], summ["base_mae"])

    def test_task_classifier_markov_smoothing_and_online_correction(self):
        clf = TaskClassifier()
        # Coding feature vector
        x_code = [0.35, 0.45, 0.2, 0.2, 0.5, 0.03, 0.0, 0.9, 0.1, 0.9, 0.5, 0.0, 1.0, 0.0, 0.0]
        for _ in range(5):
            lbl, _, _ = clf.predict_smooth(x_code)
        self.assertEqual(lbl, "编程编辑")
        # Single noisy unknown frame should NOT cause immediate flip thanks to Markov smoothing
        x_noise = [0.05, 0.05, 0.0, 0.3, 0.2, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]
        lbl_after_blip, _, _ = clf.predict_smooth(x_noise)
        self.assertEqual(lbl_after_blip, "编程编辑")
        # User corrects an ambiguous browser-reading vector from "其他" -> "阅读" repeatedly
        x_web_read = [0.16, 0.30, 0.1, 0.75, 0.4, 0.04, 0.0, 0.0, 0.25, 0.1, 0.1, 0.0, 0.0, 0.0, 0.0]
        for _ in range(6):
            clf.observe(x_web_read, "阅读")
        probs = clf.raw_probs(x_web_read)
        self.assertEqual(max(probs, key=probs.get), "阅读")
        self.assertTrue(clf.summary()["ready"])

    def test_live_timeline_annotation_trains_ml_and_trends_3_tabs_render(self):
        app = QApplication.instance() or QApplication([])
        app.setStyleSheet(STYLE)
        now = datetime(2026, 12, 22, 21, 0, 0)
        m = Live(defaults(), now)
        f = Frame(.7, .9, 1.0, .7, .05, 0.0, .5, .35, 13, .01, .16, .5, 0, 0)
        for _ in range(10):
            m.step(m.u.now + timedelta(seconds=1), "other", "low", lambda: True,
                   frame=f, local_density=0.45, logical_h=13.0, wheel=True, scene=("疑似阅读", "中", "滚动"))
        seg_id = m.timeline.entries[0]["id"]
        self.assertTrue(m.annotate_timeline(seg_id, "阅读"))
        self.assertEqual(m.ml.task.labeled, 1)
        dlg = Trends(None, m.archive, m.timing, m.timeline, m.ml,
                     on_annotate=m.annotate_timeline, ml_assist=False)
        self.assertEqual(dlg.tabs.count(), 3)
        for idx in range(3):
            dlg.tabs.setCurrentIndex(idx)
            self.assertFalse(dlg.grab().isNull())
        dlg.deleteLater()
        app.processEvents()


if __name__ == "__main__":
    unittest.main()
