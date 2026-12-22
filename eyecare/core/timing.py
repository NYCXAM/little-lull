"""Reminder trigger taxonomy and exponentially decayed acceptance learning."""

TRIGGERS = {
    "threshold": "到时间直接提醒",
    "code_pause": "写代码停手后",
    "work_pause": "停下操作后",
    "window_switch": "切换窗口后",
    "post_game": "游戏结束后",
    "video_pause": "视频暂停后",
    "exit_immersive": "退出全屏后",
    "game_lull": "游戏中停手时",
    "pomodoro_end": "番茄钟结束后",
}

PRIOR_ALPHA = 1.5
PRIOR_BETA = 1.5
DECAY = 0.98


def _blank_bucket():
    return dict(shown=0, accept=0, snooze=0, ignore=0, withdrawn=0,
                ew_accept=0.0, ew_reject=0.0)


class TimingStats:
    """Track reminder acceptance per boundary/trigger kind locally."""

    def __init__(self, saved=None):
        self.buckets = {}
        for key, row in (saved or {}).items():
            if key in TRIGGERS and isinstance(row, dict):
                b = _blank_bucket()
                for k in ("shown", "accept", "snooze", "ignore", "withdrawn"):
                    b[k] = int(row.get(k, 0))
                b["ew_accept"] = float(row.get("ew_accept", b["accept"]))
                b["ew_reject"] = float(row.get("ew_reject", b["ignore"] + 0.5 * b["snooze"]))
                self.buckets[key] = b

    def snapshot(self):
        return {
            k: {
                "shown": b["shown"],
                "accept": b["accept"],
                "snooze": b["snooze"],
                "ignore": b["ignore"],
                "withdrawn": b["withdrawn"],
                "ew_accept": round(b["ew_accept"], 3),
                "ew_reject": round(b["ew_reject"], 3),
            }
            for k, b in self.buckets.items()
        }

    def reset(self):
        self.buckets.clear()

    def record(self, trigger, outcome):
        if trigger not in TRIGGERS:
            return
        b = self.buckets.setdefault(trigger, _blank_bucket())
        if outcome == "shown":
            b["shown"] += 1
        elif outcome == "accept":
            b["accept"] += 1
            b["ew_accept"] = b["ew_accept"] * DECAY + 1.0
            b["ew_reject"] = b["ew_reject"] * DECAY
        elif outcome == "ignore":
            b["ignore"] += 1
            b["ew_accept"] = b["ew_accept"] * DECAY
            b["ew_reject"] = b["ew_reject"] * DECAY + 1.0
        elif outcome == "snooze":
            b["snooze"] += 1
            b["ew_accept"] = b["ew_accept"] * DECAY
            b["ew_reject"] = b["ew_reject"] * DECAY + 0.5
        elif outcome == "withdrawn":
            b["withdrawn"] += 1

    def resolved(self, trigger):
        b = self.buckets.get(trigger)
        if not b:
            return 0
        return b["accept"] + b["snooze"] + b["ignore"]

    def posterior_rate(self, trigger):
        b = self.buckets.get(trigger)
        if not b:
            return PRIOR_ALPHA / (PRIOR_ALPHA + PRIOR_BETA)
        return (b["ew_accept"] + PRIOR_ALPHA) / (
            b["ew_accept"] + b["ew_reject"] + PRIOR_ALPHA + PRIOR_BETA
        )

    def raw_rate(self, trigger):
        b = self.buckets.get(trigger)
        if not b:
            return None
        denom = b["accept"] + b["snooze"] + b["ignore"]
        return b["accept"] / denom if denom else None

    def summary_rows(self):
        rows = []
        for key, label in TRIGGERS.items():
            b = self.buckets.get(key)
            if not b or not (b["shown"] or self.resolved(key)):
                continue
            res = self.resolved(key)
            rows.append(dict(
                trigger=key,
                label=label,
                shown=b["shown"],
                resolved=res,
                accept=b["accept"],
                snooze=b["snooze"],
                ignore=b["ignore"],
                raw_rate=self.raw_rate(key),
                posterior=self.posterior_rate(key),
                pre_due_gate=self.pre_due_threshold(key),
            ))
        rows.sort(key=lambda r: (r["raw_rate"] if r["raw_rate"] is not None else -1, r["resolved"]), reverse=True)
        return rows

    def pre_due_threshold(self, trigger):
        """Return load ratio threshold in [0.82, 1.01] for pre-due delivery based on learned acceptance."""
        if self.resolved(trigger) < 3:
            return 0.85
        p = self.posterior_rate(trigger)
        if p >= 0.55:
            return 0.82
        if p >= 0.40:
            return 0.88
        if p >= 0.32:
            return 0.93
        return 1.01  # Suppress low-acceptance boundary during pre-due window.

    def should_wait_for_better(self, ctx, load_ratio, wait_s, max_defer_s):
        """When raw threshold has proven low acceptance, briefly wait (<=60s) for a better boundary."""
        if self.resolved("threshold") < 5:
            return False, ""
        if self.posterior_rate("threshold") >= 0.38:
            return False, ""
        grace = min(60, max(0, max_defer_s // 2))
        if load_ratio >= 1.08 or wait_s >= grace:
            return False, ""
        candidates = ("code_pause", "window_switch") if ctx == "code" else (
            ("video_pause",) if ctx == "video" else ("work_pause", "window_switch")
        )
        best = max(candidates, key=lambda k: self.posterior_rate(k))
        if self.resolved(best) >= 3 and self.posterior_rate(best) >= 0.55:
            return True, f"到点就提醒你通常不太接受，先等一等「{TRIGGERS[best]}」的时机"
        return False, ""
