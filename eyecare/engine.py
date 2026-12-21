"""Deterministic local wall clock. One step per elapsed second, shared by both policies."""
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from eyecare.daylight import options
from eyecare.focus import LABEL, classify

AWAY = {"locked", "sleep", "rest"}
SAFE = {"desktop", "pdf", "code", "other"}


def validate(c):
    for key, value in c.items():
        if key.endswith("_s") and (type(value) is not int or value < 1):
            raise ValueError(key)
    if not (0 <= c["night_start"] < 24 and 0 <= c["night_end"] < 24
            and c["night_start"] != c["night_end"]):
        raise ValueError("night_start / night_end")
    if c["ceiling"] not in ("off", "passive") or type(c["defer_high"]) is not bool:
        raise ValueError("ceiling / defer_high")
    if not all(0 <= c[k] <= 1 for k in ("daily_bonus", "input_bonus")):
        raise ValueError("bonus must be in [0,1]")
    names = [n.casefold() for group in c["apps"].values() for n in group]
    if len(names) != len(set(names)) or set(c["apps"]) - (SAFE | {"fight","fps"}):
        raise ValueError("ambiguous or invalid app mapping")
    for a in c["activities"]:
        if not a["name"] or type(a["night"]) is not bool or type(a["seconds"]) is not int or a["seconds"] < 1:
            raise ValueError("activity")


def timing_reason(ctx, intensity, adaptive, c):
    if ctx in AWAY or ctx == "missing":
        return LABEL[ctx]
    elif ctx in ("fight", "fps"):
        return ("游戏静默 · 低输入仍可能架点或处于回合中" if intensity == "low"
                  else "游戏静默 · 无法确认回合结束")
    elif ctx not in SAFE:
        return "场景未确认"
    elif c.get("still_wait"):
        return "画面静止且无操作，等待变化"
    elif adaptive and c["defer_high"] and intensity == "high":
        return "持续高输入"
    else:
        return "可提示"


def activity(now, c):
    start, end = c["night_start"], c["night_end"]
    night = (now.hour - start) % 24 < (end - start) % 24
    period = "夜间室内静音" if night else "白天"
    for a in options(c,now):
        return f'{period} · {a["name"]} {a["seconds"]}s'
    return None


@dataclass
class Usage:
    now: datetime
    streak: int = 0
    daily: int = 0
    away: int = 0
    missing: int = 0
    high: int = 0
    late: int = 0
    last: str = "无记录"
    gap: bool = False

    def tick(self, ctx, intensity, c):
        # Credit [now, now+1) once regardless of display count.
        if ctx in AWAY:
            self.away += 1
        else:
            self.away = 0
            if ctx == "missing":
                self.missing += 1
                self.gap = True
            else:
                self.streak += 1
                self.daily += 1
                self.high += intensity == "high"
                self.late += self.daily > c["daily_after_s"]
        before = self.now.date()
        self.now += timedelta(seconds=1)
        if before != self.now.date():
            self.daily = 0
        effective = self.away == c["effective_break_s"]
        if effective:
            self.streak = self.high = self.late = 0
            self.gap = False
        if self.away >= c["effective_break_s"]:
            self.last = self.now.strftime("%m-%d %H:%M:%S")
        return effective


def load_seconds(u,c,*,inputs=True,visual_seconds=0):
    # Same time base for every ablation. The caller bounds the optional visual trial.
    return u.streak + u.late*c["daily_bonus"] + (u.high*c["input_bonus"] if inputs else 0) + visual_seconds


@dataclass
class Policy:
    adaptive: bool
    due: int | None = None
    shown: bool = False
    running: bool = False
    until: int = 0
    snoozed_until: int = 0
    counts: dict = field(default_factory=lambda: dict(shown=0, ignore=0, start=0,
                                                      complete=0, interrupt=0, longest=0))

    user_pending: bool = False

    def decide(self, t, u, ctx, intensity, action, reset, c, *, visual_seconds=0):
        score = load_seconds(u,c,visual_seconds=visual_seconds) if self.adaptive else u.streak
        target = c["adaptive_s" if self.adaptive else "fixed_s"]
        need = score >= target
        reason = ("估算负荷" if self.adaptive else "计时") + f" {score:.1f}/{target}s"
        if self.adaptive:
            reason += f"（高输入 {u.high}s，累计使用加权段 {u.late}s）"
        timing = timing_reason(ctx, intensity, self.adaptive, c)
        choice = activity(u.now, c)
        events = []
        if not need and not self.user_pending and not reset:
            self.due = None
        wait = 0 if self.due is None else t - self.due
        self.counts["longest"] = max(wait, self.counts["longest"])
        # A previously displayed suggestion cannot stay active in an unsafe scene.
        if self.shown and timing != "可提示" and not reset and not action:
            self.shown = False
            events.append("撤下提示")
        if reset:
            events.append("有效休息 · 撤销建议" if self.due is not None or self.shown else "有效休息")
            self.due, self.shown = None, False
            self.user_pending = False
            self.snoozed_until = 0
        if action in ("complete", "interrupt") and self.running:
            self.running = False
            self.counts[action] += 1
            events.append("完成" if action == "complete" else "中断")
        elif action == "start":
            self.running = True
            self.due, self.shown = None, False
            self.user_pending = False
            self.snoozed_until = 0
            self.counts["start"] += 1
            events.append("开始休息")
        elif action in ("snooze", "ignore"):
            if self.shown:
                self.shown = False
                if action == "ignore":
                    self.counts["ignore"] += 1
                    self.due = None
                    self.until = max(self.until, t + c["cooldown_s"])
                    events.append("忽略")
                else:
                    self.user_pending = True
                    self.snoozed_until = t + c["snooze_s"]
                    self.due = t
                    events.append("稍后提醒")
            else:
                events.append("无已显示提示 · 跳过操作")
        blocked_until = max(self.until, self.snoozed_until)
        if need and not self.shown and not self.running and self.due is None and t >= blocked_until:
            self.due = t
            events.append("产生建议")
        if self.running:
            state = "休息中"
        elif self.shown:
            state = "已提示 · 等待回应"
        elif t < blocked_until:
            state = "稍后 / 间隔限制" if self.due is not None else "冷却中"
        elif self.due is None:
            state = "未到阈值"
        elif timing != "可提示":
            state = "推迟 · " + timing
        elif c["ceiling"] == "off":
            state = "推迟 · 提示关闭"
        elif not choice:
            state = "推迟 · 无合适活动"
        else:
            self.shown = True
            self.counts["shown"] += 1
            self.until = t + c["minimum_s"]
            events.append("模拟轻提示 · " + choice)
            state = "已提示 · 等待回应"
        result = dict(state=state, event=" / ".join(events), need=reason, timing=timing,
                      activity=choice or "无符合时段和时长的活动", wait=wait,
                      remaining=max(0, self.until-t, self.snoozed_until-t))
        # Stop the delivery stopwatch on display. Snooze starts a new wait.
        if self.shown:
            self.user_pending = False
            self.due = None
        return result



def replay(case, c):
    validate(c)
    u = Usage(datetime.fromisoformat(case["start"]))
    policies = [Policy(False), Policy(True)]
    rows, t, previous = [], 0, None
    segments = case["segments"]
    for index, segment in enumerate(segments):
        ctx = (classify(segment["exe"], c["apps"]) if "exe" in segment
               else segment.get("context", "unknown"))
        level = segment.get("input", "unknown")
        seconds = segment.get("seconds", 0)
        action = segment.get("action")
        if (ctx not in LABEL or level not in ("high", "low", "normal", "unknown")
                or type(seconds) is not int or seconds < 0
                or action not in (None, "start", "complete", "interrupt", "ignore", "snooze")):
            raise ValueError(segment)
        if (action == "start" and policies[0].running) or (
                action in ("interrupt", "complete") and not policies[0].running):
            raise ValueError("invalid break sequence")
        if action == "start" or (policies[0].running and action not in ("complete","interrupt")):
            ctx = "rest"
        note = {"low":"低输入 · 不能证明离开", "high":"高输入",
                "normal":"常规输入", "unknown":"输入未知"}[level]
        for step in range(seconds+1):
            reset = False
            if step:
                t += 1
                reset = u.tick(ctx, level, c)
                # At a shared boundary use the incoming foreground before delivery.
                # Explicit responses, however, follow the outgoing segment's decision.
                if (step == seconds and index+1 < len(segments) and not reset
                        and segments[index+1].get("action") not in ("ignore", "snooze")):
                    continue
            pair = [p.decide(t, u, ctx, level, action if not step else None, reset, c)
                    for p in policies]
            signature = [(r["state"], r["timing"], r["activity"]) for r in pair]
            if (step in (0, seconds) or signature != previous or any(r["event"] for r in pair)
                    or u.now.time() == datetime.min.time()):
                rows.append(dict(t=t, time=u.now.strftime("%m-%d %H:%M:%S"),
                                 context=LABEL[ctx], note=note, streak=u.streak,
                                 daily=u.daily, missing=u.missing, gap=u.gap, last=u.last,
                                 pair=pair))
            previous = signature
    return dict(name=case["name"], rows=rows, stats=[p.counts for p in policies])
