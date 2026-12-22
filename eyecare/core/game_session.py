"""Rich post-game session metrics and personalized recovery planning."""


class PostGameHistory:
    """Remember personal post-game rest durations and preferred activities."""

    def __init__(self, saved=None):
        saved = saved or {}
        self.count = int(saved.get("count", 0))
        self.avg_seconds = float(saved.get("avg_seconds", 0.0))
        self.activities = dict(saved.get("activities", {}))

    def snapshot(self):
        return dict(
            count=self.count,
            avg_seconds=round(self.avg_seconds, 1),
            activities=dict(self.activities),
        )

    def reset(self):
        self.count = 0
        self.avg_seconds = 0.0
        self.activities.clear()

    def record(self, seconds, activity_name):
        if seconds <= 0:
            return
        self.count += 1
        alpha = 1.0 / min(self.count, 6)
        self.avg_seconds = (1.0 - alpha) * self.avg_seconds + alpha * seconds if self.count > 1 else float(seconds)
        if activity_name:
            self.activities[activity_name] = self.activities.get(activity_name, 0) + 1

    def favorite_activity(self):
        if not self.activities:
            return None
        return max(self.activities, key=self.activities.get)


class GameSession:
    """Track game session intensity, continuous bursts, mid-game lulls, and deferred wait."""

    def __init__(self, saved=None):
        saved = saved or {}
        self.duration_s = int(saved.get("duration_s", 0))
        self.active_s = int(saved.get("active_s", 0))
        self.high_s = int(saved.get("high_s", 0))
        self.current_burst_s = int(saved.get("current_burst_s", 0))
        self.max_burst_s = int(saved.get("max_burst_s", 0))
        self.quiet_run_s = int(saved.get("quiet_run_s", 0))
        self.lull_count = int(saved.get("lull_count", 0))
        self.lull_total_s = int(saved.get("lull_total_s", 0))
        self.longest_lull_s = int(saved.get("longest_lull_s", 0))
        self.deferred_s = int(saved.get("deferred_s", 0))
        self.visual_s = float(saved.get("visual_s", 0.0))
        self.settled = int(saved.get("settled", 0))
        self.away_after_s = int(saved.get("away_after_s", 0))
        self._lull_counted = False

    def snapshot(self):
        return dict(
            duration_s=self.duration_s,
            active_s=self.active_s,
            high_s=self.high_s,
            current_burst_s=self.current_burst_s,
            max_burst_s=self.max_burst_s,
            quiet_run_s=self.quiet_run_s,
            lull_count=self.lull_count,
            lull_total_s=self.lull_total_s,
            longest_lull_s=self.longest_lull_s,
            deferred_s=self.deferred_s,
            visual_s=round(self.visual_s, 2),
            settled=self.settled,
            away_after_s=self.away_after_s,
        )

    def reset(self):
        self.duration_s = self.active_s = self.high_s = 0
        self.current_burst_s = self.max_burst_s = 0
        self.quiet_run_s = self.lull_count = self.lull_total_s = self.longest_lull_s = 0
        self.deferred_s = 0
        self.visual_s = 0.0
        self.settled = self.away_after_s = 0
        self._lull_counted = False

    @property
    def high_ratio(self):
        denom = self.active_s if self.active_s >= 30 else self.duration_s
        return self.high_s / denom if denom > 0 else 0.0

    def tick_game(self, level, elapsed, *, active=None, due_waiting=False, visual_delta=0.0):
        if elapsed != 1:
            return
        self.duration_s += 1
        self.settled = 0
        self.away_after_s = 0
        if due_waiting:
            self.deferred_s += 1
        if visual_delta > 0:
            self.visual_s += visual_delta
        is_active = (level in ("normal", "elevated", "high")) if active is None else bool(active)
        if level == "high":
            self.high_s += 1
        if is_active:
            self.active_s += 1
            self.current_burst_s += 1
            if self.current_burst_s > self.max_burst_s:
                self.max_burst_s = self.current_burst_s
            self.quiet_run_s = 0
            self._lull_counted = False
        else:
            self.quiet_run_s += 1
            if self.quiet_run_s >= 5:
                self.current_burst_s = 0
            if self.quiet_run_s == 15 and not self._lull_counted:
                self.lull_count += 1
                self.lull_total_s += 15
                self._lull_counted = True
            elif self.quiet_run_s > 15:
                self.lull_total_s += 1
            if self.quiet_run_s > self.longest_lull_s:
                self.longest_lull_s = self.quiet_run_s

    def tick_outside(self, ctx, elapsed, eligible_set):
        """Advance post-game settle / post-game away tracking. Returns 'natural_rest' if auto-recovered."""
        if not self.duration_s:
            return None
        if ctx in ("locked", "sleep"):
            if elapsed > 0:
                self.away_after_s += elapsed
            self.settled = 0
            if self.away_after_s >= 90:
                return "natural_rest"
            return None
        if ctx in eligible_set and elapsed == 1:
            self.settled += 1
            if self.settled > 60:
                self.reset()
        else:
            self.settled = 0
        return None

    def recovery_plan(self, c, base_seconds, history=None):
        """Compute personalized post-game recovery seconds, deep fatigue debt, preferred activity group, and debrief copy."""
        mins = max(1, round(self.duration_s / 60))
        hr = self.high_ratio
        # Lull relief: games with generous matchmaking/loading pauses leave less acute eye tension.
        lull_relief = min(0.25, self.lull_total_s / max(600.0, float(self.duration_s)))
        intensity_mult = 1.0 + 0.40 * hr + 0.22 * min(1.0, self.max_burst_s / 900.0) - lull_relief
        effective_game_s = self.duration_s * max(0.75, intensity_mult) + 0.35 * min(1800, self.deferred_s)

        # Anchor: 20m light -> ~60s, 30m high -> ~90s, 60m high -> ~120s, 90-120m marathon -> up to 1.5x max_break_s.
        max_break = c["max_break_s"]
        stretch_cap = int(round(max_break * 1.5))
        if effective_game_s <= 1800:
            raw = 60 + max(0.0, (effective_game_s - 1200) / 600.0) * 30.0
        elif effective_game_s <= 3600:
            raw = 90 + (effective_game_s - 1800) / 1800.0 * 30.0
        else:
            raw = 120 + min(60.0, (effective_game_s - 3600) / 3600.0 * 60.0)

        if self.high_s >= 300:
            raw = max(raw, 90.0)
        # Blend gently with personal historical post-game rest habits if established.
        if history and history.count >= 3 and history.avg_seconds >= 45:
            raw = 0.80 * raw + 0.20 * min(stretch_cap, history.avg_seconds)

        allow_stretch = self.duration_s >= 3300 or self.deferred_s >= 600 or effective_game_s >= 4200
        cap = stretch_cap if allow_stretch else max_break
        seconds = min(cap, max(base_seconds, 60, 5 * round(raw / 5)))
        extended = seconds > max_break

        # Deep fatigue debt contributed by prolonged/intense gaming beyond a standard round.
        debt_add = 0.0
        if self.duration_s >= 2400 or effective_game_s >= 3000:
            over_s = max(0.0, effective_game_s - 1800.0)
            debt_add = min(c["adaptive_s"] * 0.55, over_s * 0.14)

        # Activity affinity ranking based on session profile.
        if self.duration_s >= 3000 or self.max_burst_s >= 900 or extended:
            preferred = ("离屏走动", "放松肩颈", "室内远眺", "室内闭眼静坐", "看窗外远处")
        elif hr >= 0.45 or self.max_burst_s >= 480:
            preferred = ("室内闭眼静坐", "放松肩颈", "室内远眺", "看窗外远处", "离屏走动")
        else:
            preferred = ("室内闭眼静坐", "室内远眺", "看窗外远处", "放松肩颈", "离屏走动")

        fav = history.favorite_activity() if history and history.count >= 3 else None
        if fav and fav in preferred:
            preferred = (fav,) + tuple(x for x in preferred if x != fav)

        facts = []
        if self.duration_s >= 600 and hr >= 0.25:
            facts.append(f"高强度占 {hr:.0%}")
        if self.max_burst_s >= 300:
            facts.append(f"最长连续操作 {round(self.max_burst_s / 60)} 分钟")
        if self.deferred_s >= 120:
            facts.append(f"提醒已推迟 {round(self.deferred_s / 60)} 分钟")
        if self.lull_count >= 2 and self.lull_total_s >= 90:
            facts.append(f"局间停顿 {self.lull_count} 次")
        fact_str = f"（{'，'.join(facts[:3])}）" if facts else ""
        if self.duration_s >= 3000 or extended:
            advice = f"建议离屏走动或放松肩颈约 {seconds} 秒。"
        else:
            advice = "适合闭眼或远眺片刻。"
        summary = f"刚结束约 {mins} 分钟游戏{fact_str}，{advice}"
        if extended:
            summary += f" 已按长时负荷突破上限至 {seconds} 秒。"

        return dict(
            seconds=int(seconds),
            extended=extended,
            debt_add=round(debt_add, 1),
            preferred=preferred,
            summary=summary,
            mins=mins,
            high_ratio=hr,
            max_burst_s=self.max_burst_s,
            deferred_s=self.deferred_s,
            lull_total_s=self.lull_total_s,
        )
