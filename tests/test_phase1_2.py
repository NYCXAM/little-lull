"""Tests for Phase 1-2 features (dense text baseline, continuous recovery, game recovery,
natural rest tiers, trigger tracking)."""
from dataclasses import replace
from datetime import datetime, timedelta
import unittest

from eyecare.core.archive import Archive
from eyecare.core.engine import Usage, apply_recovery, load_seconds, suggested_seconds
from eyecare.core.game_session import GameSession, PostGameHistory
from eyecare.core.live import Live, defaults, upgrade
from eyecare.core.timing import TimingStats
from eyecare.core.vision import Frame, TextBaseline, local_text_density, logical_height, visual_rate


class Phase1CalibrationAndTrackingTests(unittest.TestCase):
    def test_text_baseline_ultrawide_dense_and_relative_small(self):
        tb = TextBaseline()
        # Simulate ultrawide reading with 16 px font and moderate margins (density 0.145 < old 0.20!).
        normal_page = Frame(.7, .9, 1.0, .7, .05, 0.0, .5, .36, 16, .01, .145, .5, 0, 0)
        self.assertAlmostEqual(local_text_density(normal_page), .145 / .36, places=3)
        # Even before baseline warm-up, ultrawide calibrated gate catches dense text!
        is_dense, is_small, _, _, _ = tb.classify(normal_page, dpi=96)
        self.assertTrue(is_dense)
        self.assertFalse(is_small)
        # Warm up personal baseline at 16 px logical height.
        for _ in range(200):
            tb.observe(normal_page, dpi=96)
        self.assertTrue(tb.ready)
        self.assertEqual(tb.median_height, 16.0)
        # Reading 13 px footnotes is >12 px absolute, but clearly smaller than 16 px personal median!
        smaller_font = replace(normal_page, height=13, density=.10, text=.28)
        is_dense_s, is_small_s, small_score, _, rel_small = tb.classify(smaller_font, dpi=96)
        self.assertTrue(rel_small)
        self.assertTrue(is_small_s)
        self.assertTrue(is_dense_s)
        self.assertGreater(small_score, 0.3)
        # DPI normalization: 18 px at 150% DPI (144) == 12 px logical -> small!
        self.assertAlmostEqual(logical_height(18, 144), 12.0, places=2)
        hi_dpi_small = replace(normal_page, height=18)
        _, is_small_dpi, _, _, _ = tb.classify(hi_dpi_small, dpi=144)
        self.assertTrue(is_small_dpi)
        # Visual detail rate increases when font is smaller than personal baseline.
        r_norm = visual_rate(normal_page, False, 0.0, [0.0], baseline=tb, dpi=96)
        r_small = visual_rate(replace(normal_page, height=12), False, 0.0, [0.0], baseline=tb, dpi=96)
        self.assertGreater(r_small["detail"], r_norm["detail"])
        # Persistence round-trip.
        tb2 = TextBaseline(tb.snapshot())
        self.assertTrue(tb2.ready)
        self.assertEqual(tb2.median_height, 16.0)

    def test_archive_hourly_normalized_intensity_separates_duration_from_strain(self):
        now = datetime(2026, 12, 22, 10, 0, 0)
        a = Archive({}, now)
        # Hour 10: used 1000s at light load (1.02x) -> total 1020
        for i in range(1000):
            a.second(now.replace(hour=10) + timedelta(seconds=i), 1.02, False, False, None, night=False)
        # Hour 22: used 700s at heavy load (1.42x) -> total 994 (lower total than hour 10, HIGHER intensity!)
        for i in range(700):
            a.second(now.replace(hour=22) + timedelta(seconds=i), 1.42, False, False, None, night=True)
        a.record_prompt(now.replace(hour=22), "post_game", "shown")
        a.record_prompt(now.replace(hour=22), "post_game", "accept")
        a.record_proactive(now.replace(hour=10))
        a.feedback("tired", 2, when=now.replace(hour=22))
        prof = a.peak_profile(7)
        self.assertAlmostEqual(prof["intensity"][10], 1.02, places=2)
        self.assertAlmostEqual(prof["intensity"][22], 1.42, places=2)
        self.assertGreater(prof["normalized_preview"][22], prof["normalized_preview"][10])
        self.assertEqual(prof["accept_rate"][22], 1.0)
        self.assertEqual(prof["proactive_rate"][10], 1.0)
        self.assertEqual(prof["tired_rate"][22], 1.0)

    def test_timing_stats_learning_and_persistence(self):
        ts = TimingStats()
        for _ in range(8):
            ts.record("post_game", "shown")
            ts.record("post_game", "accept")
        for _ in range(8):
            ts.record("threshold", "shown")
            ts.record("threshold", "ignore")
        self.assertGreater(ts.posterior_rate("post_game"), 0.75)
        self.assertLess(ts.posterior_rate("threshold"), 0.25)
        rows = ts.summary_rows()
        self.assertEqual(rows[0]["trigger"], "post_game")
        ts2 = TimingStats(ts.snapshot())
        self.assertAlmostEqual(ts2.posterior_rate("post_game"), ts.posterior_rate("post_game"), places=3)


class Phase2ContinuousRecoveryAndGameTests(unittest.TestCase):
    def test_default_max_break_2min_and_upgrade_migration(self):
        c = defaults()
        self.assertEqual(c["max_break_s"], 120)
        self.assertEqual(c["return_prompt_s"], 300)
        # Old v2 default 90 migrates to 120; explicit custom 75 is preserved.
        old_default = dict(preferences_version=2, max_break_s=90, capture_scope="foreground")
        self.assertEqual(upgrade(old_default)["max_break_s"], 120)
        self.assertEqual(upgrade(dict(preferences_version=3, snooze_s=600))["snooze_s"], 300)
        self.assertEqual(upgrade(dict(preferences_version=4, snooze_s=600))["snooze_s"], 600)
        old_custom = dict(preferences_version=2, max_break_s=75, capture_scope="foreground")
        self.assertEqual(upgrade(old_custom)["max_break_s"], 75)

    def test_continuous_recovery_residual_debt_and_subsequent_frequency_reason(self):
        now = datetime(2026, 12, 22, 23, 0, 0)
        c = defaults() | dict(adaptive_s=1200, minimum_s=600, max_break_s=120)
        m = Live(c, now)
        # Simulate heavy prolonged session building deep fatigue debt.
        m.u.streak = 4200
        m.u.debt = 480.0
        m.u.debt_reason = "上场约 95 分钟游戏高负荷"
        # Suggested break stretches past max_break_s (120) up to 1.5x (180)!
        sug = suggested_seconds(m.u, c)
        self.assertGreater(sug, 120)
        self.assertLessEqual(sug, 180)
        # User only rests 60s (minimum effective break) -> acute resets, residual debt remains!
        m.action("start")
        m.action("complete", 60)
        self.assertEqual(m.u.streak, 0)
        self.assertGreater(m.u.debt, 100.0)
        self.assertIn("还没完全缓过来", m.debt_note)
        # Next round frequency is raised (adaptive_s shortened below 1200) to compensate!
        next_target = m.policy_config()["adaptive_s"]
        self.assertLess(next_target, 1200)
        self.assertGreaterEqual(next_target, 600)
        # A subsequent thorough 180s rest clears remaining debt and restores >= full target.
        m.action("start")
        m.action("complete", 180)
        self.assertLess(m.u.debt, 60.0)
        self.assertEqual(m.debt_note, "")
        self.assertGreaterEqual(m.policy_config()["adaptive_s"], 1200)

    def test_short_break_partial_relief_without_resetting_streak(self):
        c = defaults() | dict(adaptive_s=1200)
        u = Usage(datetime(2026, 12, 22, 14, 0, 0), streak=900, input_s=100)
        before_load = load_seconds(u, c)
        res = apply_recovery(u, c, 30, activity_name="放松肩颈", dominant_dim="interaction")
        self.assertFalse(res["effective"])
        self.assertGreater(res["relieved_s"], 50.0)
        self.assertEqual(u.streak, 900)
        self.assertLess(load_seconds(u, c), before_load - 50.0)

    def test_dominant_load_maps_to_matching_activity(self):
        c = defaults()
        # 1. Night glare dominant -> 室内闭眼静坐
        m_glare = Live(c, datetime(2026, 12, 22, 23, 30, 0))
        m_glare.u.streak = 1200
        m_glare.u.visual = {"bright": 220.0, "detail": 5.0, "motion": 0.0, "color": 30.0}
        self.assertEqual(m_glare.u.dominant_dimension(), "glare")
        self.assertEqual(m_glare.choice()["name"], "室内闭眼静坐")
        # 2. Near-vision small text dominant -> 室内远眺 (at night)
        m_near = Live(c, datetime(2026, 12, 22, 23, 30, 0))
        m_near.u.streak = 1200
        m_near.u.visual = {"bright": 5.0, "detail": 260.0, "motion": 0.0, "color": 0.0}
        self.assertEqual(m_near.u.dominant_dimension(), "near")
        self.assertEqual(m_near.choice()["name"], "室内远眺")
        # 3. Long marathon session -> 离屏走动
        m_long = Live(c, datetime(2026, 12, 22, 23, 30, 0))
        m_long.u.streak = 4200
        m_long.u.debt = 300.0
        self.assertEqual(m_long.choice()["name"], "离屏走动")

    def test_post_game_recovery_scales_with_duration_bursts_lulls_and_history(self):
        c = defaults() | dict(max_break_s=120)
        # 20-min light fighting game with generous matchmaking lulls
        gs_light = GameSession()
        for i in range(1200):
            active = (i % 90) < 60  # 30s lull every 90s
            gs_light.tick_game("normal" if active else "low", 1, active=active)
        plan_light = gs_light.recovery_plan(c, 60)
        self.assertEqual(plan_light["seconds"], 60)
        self.assertFalse(plan_light["extended"])
        self.assertGreater(gs_light.lull_count, 5)
        # 90-min intense non-stop FPS with deferred reminders
        gs_heavy = GameSession()
        for _ in range(5400):
            gs_heavy.tick_game("high", 1, active=True, due_waiting=True)
        hist = PostGameHistory()
        for _ in range(4):
            hist.record(150, "离屏走动")
        plan_heavy = gs_heavy.recovery_plan(c, 100, hist)
        self.assertGreater(plan_heavy["seconds"], 120)
        self.assertLessEqual(plan_heavy["seconds"], 180)
        self.assertTrue(plan_heavy["extended"])
        self.assertEqual(plan_heavy["preferred"][0], "离屏走动")
        self.assertGreater(plan_heavy["debt_add"], 150.0)
        self.assertIn("的时间操作密集", plan_heavy["summary"])
        self.assertIn("最长一口气打了", plan_heavy["summary"])

    def test_natural_rest_tiers_idle_return_manual_and_micro_breaks(self):
        now = datetime(2026, 12, 22, 15, 0, 0)
        c = defaults() | dict(idle_pause_s=10, return_prompt_s=300, away_reset_s=300)
        m = Live(c, now)
        # Build up 600s of use
        for _ in range(600):
            m.step(m.u.now + timedelta(seconds=1), "code", "normal", lambda: True)
        # Tier 2: 320s unlocked idle does NOT reset streak; returning sets pending_return!
        for i in range(320):
            m.step(m.u.now + timedelta(seconds=1), "code", "low", lambda: True, still=10 + i, resumed=False)
        self.assertTrue(m.u.idle_paused)
        self.assertEqual(m.u.streak, 600)
        m.step(m.u.now + timedelta(seconds=1), "code", "normal", lambda: True, still=0, resumed=True)
        self.assertIsNotNone(m.pending_return)
        self.assertGreaterEqual(m.pending_return["seconds"], 300)
        # User says "No, was on phone" -> keeps streak!
        m.confirm_return(False)
        self.assertIsNone(m.pending_return)
        self.assertGreaterEqual(m.u.streak, 600)
        # Tier 1 + Tier 4: short 35s lock -> partial micro-break relief without full reset!
        before_load = load_seconds(m.u, c)
        for _ in range(35):
            m.step(m.u.now + timedelta(seconds=1), "locked", "unknown", lambda: True)
        m.step(m.u.now + timedelta(seconds=1), "code", "normal", lambda: True)
        self.assertGreater(m.micro_break_total, 0)
        self.assertLess(load_seconds(m.u, c), before_load)
        # Tier 3: Manual "我刚休息过" (120s) -> resets round and logs natural rest!
        note = m.mark_rested(120)
        self.assertIn("重新开始计算", note)
        self.assertEqual(m.u.streak, 0)
        self.assertEqual(m.archive.today["natural_rests"], 1)
