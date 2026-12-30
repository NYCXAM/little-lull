"""Deterministic local wall clock. One step per elapsed second, shared by both policies."""
from dataclasses import dataclass, field
from datetime import datetime, timedelta
import math
from eyecare.core.camera import valid_cal, valid_cals, valid_edges
from eyecare.core.daylight import ZONES, options
from eyecare.core.dimmer import DIM_MAX
from eyecare.core.focus import LABEL, classify
from eyecare.core.scenes import CHOICES

AWAY = {"locked", "sleep", "rest"}
SAFE = {"desktop", "pdf", "code", "other"}

# What ordinary use adds a second, for the hands and for the picture. It is taken off again, so that a round of
# ordinary use lasts as long as the user has set, easier use lasts longer and harder use ends sooner.
ORDINARY = dict(input=.1, visual=.1)
PACE_S = 20  # seconds that count for how hard the use is right now
SHORT_REST = math.log2(5)  # half of a full rest takes off four fifths. Chosen so that a short break is worth taking, not measured
SHORTEST, LONGEST = 2/3, 7/6  # of the time set, whatever happens. Not everything that tires shows, so it gives less than it takes


# What can be switched off for a single app: "camera" while it is in front, "camera_open" as long as it runs.
APP_OFF = ("remind", "watch", "dim", "camera", "camera_open")


def validate(c):
    for key, value in c.items():
        if key.endswith("_s") and (type(value) is not int or value < (0 if key in ('idle_pause_s','away_reset_s','return_prompt_s') else 1)):
            raise ValueError(key)
    if not (0 <= c["night_start"] < 24 and 0 <= c["night_end"] < 24
            and c["night_start"] != c["night_end"]):
        raise ValueError("night_start / night_end")
    if c["ceiling"] not in ("off","subtle","card","escalate","passive") or type(c["defer_high"]) is not bool:
        raise ValueError("ceiling / defer_high")
    if not all(0 <= c[k] <= 1 for k in ("input_bonus",)):
        raise ValueError("bonus must be in [0,1]")
    if not 0<=c.get("visual_percent",100)<=150:raise ValueError("视觉灵敏度超出范围")
    if c.get("pom_remind","smart") not in ("smart","always","never"):raise ValueError("pom_remind")
    if c.get("min_break_s",1)>c["max_break_s"]:raise ValueError("最短建议不能超过最长建议")
    if c.get("rest_sound","rest") not in ("always","rest","off"):raise ValueError("rest_sound")
    if c.get("home_layout","even") not in ("even","view","info","wide","immerse"):raise ValueError("home_layout")
    if c.get("widget_fullscreen","show") not in ("show","hide"):raise ValueError("widget_fullscreen")
    if c.get("backlight","auto") not in ("auto","low","mid","high"):raise ValueError("backlight")
    if c.get("dim_by","picture") not in ("picture","lamp"):raise ValueError("dim_by")
    if c.get("fps",60) not in (30,60,120):raise ValueError("fps")
    if c.get("lang","") not in ("","zh","en"):raise ValueError("lang")
    kinds = c.get("app_kinds", {})
    if type(kinds) is not dict or not all(type(k) is str and k == k.casefold() and v in CHOICES for k, v in kinds.items()):
        raise ValueError("app_kinds")
    if c.get("zone", "") not in ("", *ZONES):
        raise ValueError("zone")
    off = c.get("app_off", {})
    if type(off) is not dict or not all(type(k) is str and k == k.casefold() and type(v) is list and set(v) <= set(APP_OFF) for k, v in off.items()):
        raise ValueError("app_off")
    if not 10 <= c.get("dim_max", DIM_MAX) <= DIM_MAX or not all(type(c.get(k, False)) is bool for k in ("auto_dim", "dim_games")):
        raise ValueError("dim")
    if not all(type(c.get(k, False)) is bool for k in ("camera", "camera_auto", "camera_tips", "camera_scene", "camera_apps")) \
            or not 30 <= c.get("near_cm", 45) <= 110 or not valid_cal(c.get("camera_cal", {})) or not valid_cals(c.get("camera_cals", {})) or not valid_edges(c.get("camera_edges", [])):
        raise ValueError("camera")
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
    elif c.get("meeting_wait"):
        return "可能在开会"
    elif c.get("pom_wait"):
        return "番茄钟进行中"
    elif c.get("typing_wait"):
        return "等待操作间隙"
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

    input_s: float = 0
    visual: dict = field(default_factory=dict)
    camera_s: float = 0  # what the camera added or took away; may be negative
    ease_s: float = 0  # what ordinary use would have added
    idle_paused: bool = False
    away_reset: int = 0
    debt: float = 0.0
    debt_reason: str = ""
    pace: float = 1.0  # how fast the load grows at the moment; 1 is ordinary use

    def reset_round(self):
        self.pace = 1.0
        self.streak = self.high = self.late = 0
        self.input_s = self.camera_s = self.ease_s = 0
        self.visual.clear()
        self.gap = self.idle_paused = False

    def ease(self, share):
        """A short rest takes this share off the round: the time as well as everything that was added to it."""
        keep = 1 - share
        self.streak, self.high, self.late = (round(v * keep) for v in (self.streak, self.high, self.late))
        self.input_s *= keep
        self.camera_s *= keep
        self.ease_s *= keep
        self.visual = {k: v * keep for k, v in self.visual.items()}

    def raw(self):
        """The load before any limit."""
        return self.streak + self.input_s + sum(self.visual.values()) + self.camera_s - self.ease_s

    def contributions(self):
        return dict(base_s=self.streak, input_s=self.input_s,
                    **{"visual_"+k+"_s": self.visual.get(k,0)
                       for k in ("bright","detail","motion","color")}, camera_s=max(0,self.camera_s))

    def dimensions(self):
        return dict(
            near=float(self.visual.get("detail", 0.0)),
            glare=float(self.visual.get("bright", 0.0)) + float(self.visual.get("color", 0.0)),
            dynamic=float(self.visual.get("motion", 0.0)),
            interaction=float(self.input_s),
            cumulative=float(self.streak) + float(self.debt),
        )

    def dominant_dimension(self):
        extra = dict(
            near=float(self.visual.get("detail", 0.0)),
            glare=float(self.visual.get("bright", 0.0)) + float(self.visual.get("color", 0.0)),
            dynamic=float(self.visual.get("motion", 0.0)),
            interaction=float(self.input_s),
            cumulative=float(self.debt),
        )
        best = max(extra, key=extra.get)
        if extra[best] >= max(1.0, sum(extra.values()) * 0.18):
            return best
        return "cumulative" if self.streak > 0 else None

    def tick(self, ctx, intensity, c, *, idle=False, rates=None, effort=None, track_debt=False, camera=None):
        # Credit [now, now+1) once regardless of display count.
        self.idle_paused = idle
        if ctx in AWAY:
            self.away = 0 if ctx=="rest" else self.away+1
        else:
            self.away = 0
            if ctx == "missing":
                self.missing += 1
                self.gap = True
            elif not idle:
                grown = -self.raw()
                self.streak += 1
                self.daily += 1
                self.high += intensity == "high"
                self.late += self.daily > c["daily_after_s"]
                self.ease_s += ORDINARY["input"] + (ORDINARY["visual"] if rates else 0)  # a picture nobody measured is an ordinary one
                if effort is None:
                    effort = {"normal":.25,"elevated":.65,"high":1}.get(intensity,0)
                eff = min(1,max(0,effort))
                self.input_s += eff*c["input_bonus"]
                vsum = 0.0
                for key,rate in (rates or {}).items():
                    self.visual[key] = self.visual.get(key,0) + rate
                    vsum += rate
                if camera:
                    weight, rate = camera
                    self.camera_s += weight*(rate-eff*c["input_bonus"]-vsum)  # its share of the opinion replaces as much of the rest
                grown += self.raw()
                self.pace += (grown - self.pace) / PACE_S
                if track_debt and self.streak > c["adaptive_s"]:
                    # Deep fatigue debt builds slowly when pushing significantly past target.
                    debt_rate = 0.06 + 0.08 * eff + 0.08 * min(1.0, vsum / 0.3)
                    cap = c["adaptive_s"] * 0.55
                    self.debt = min(cap, self.debt + debt_rate)
                    if self.debt >= 60 and not self.debt_reason:
                        self.debt_reason = "之前超时用眼较久"
        before = self.now.date()
        self.now += timedelta(seconds=1)
        if before != self.now.date():
            self.daily = 0
        threshold = c.get("away_reset_s",300)
        effective = bool(threshold and self.away == threshold)
        if effective:
            self.reset_round()
            if self.debt > 0:
                self.debt = round(self.debt * math.exp(-threshold / 150.0), 1)
                if self.debt < 45.0:
                    self.debt = 0.0
                    self.debt_reason = ""
            self.away_reset += 1
        return effective


def limits(set_s):
    """The shortest and the longest round for the time the user has set."""
    return round(set_s * SHORTEST), round(set_s * LONGEST)


def load_seconds(u,c,*,inputs=True,visual_seconds=None):
    """Load so far. With "span" in c (see Live.policy_config) it reaches the target within that many seconds of use."""
    visual = sum(u.visual.values()) if visual_seconds is None else visual_seconds
    raw = u.streak + (u.input_s if inputs else 0) + visual + u.camera_s - u.ease_s
    if "span" in c:
        shortest, longest = c["span"]
        raw = max(u.streak * c["adaptive_s"] / longest, min(u.streak * c["adaptive_s"] / shortest, raw))
    return max(0.0, raw)


def duration(v):
    v = max(0, int(v))
    if v >= 3600:
        return f"{v // 3600} 小时 {(v % 3600) // 60} 分"
    if v < 60:
        return f"{v} 秒"
    return f"{v // 60} 分 {v % 60} 秒" if v % 60 else f"{v // 60} 分钟"


def _activity_match_mult(activity_name, dominant_dim):
    if not activity_name or not dominant_dim:
        return 1.0
    if dominant_dim == "near" and ("远眺" in activity_name or "窗外" in activity_name):
        return 1.25
    if dominant_dim == "glare" and "闭眼" in activity_name:
        return 1.25
    if dominant_dim in ("interaction", "cumulative", "dynamic") and ("走动" in activity_name or "肩颈" in activity_name):
        return 1.25
    return 1.0


def apply_recovery(u, c, seconds, *, activity_name="", dominant_dim=None, full_reset=False):
    """A rest of effective_break_s starts the round over. A shorter one takes off part of it, most of that
    for its first seconds. What a longer one gives on top is Live.rest_bonus."""
    seconds = max(0, int(seconds))
    mult = _activity_match_mult(activity_name, dominant_dim)
    eff_s = seconds * mult
    used = u.streak
    if full_reset or seconds >= c["effective_break_s"]:
        u.reset_round()
        if u.debt > 0:
            u.debt = round(u.debt * math.exp(-eff_s / 115.0), 1)
            if u.debt < 45.0:
                u.debt = 0.0
                u.debt_reason = ""
        return dict(effective=True, remaining_debt=u.debt, relieved_s=used, matched=mult > 1.0)
    if seconds >= 15:
        u.ease(1 - (1 - seconds / c["effective_break_s"]) ** SHORT_REST)
        if u.debt > 0:
            u.debt = round(u.debt * math.exp(-eff_s / 240.0), 1)
            if u.debt < 45.0:
                u.debt = 0.0
                u.debt_reason = ""
        return dict(effective=False, remaining_debt=u.debt, relieved_s=used - u.streak, matched=mult > 1.0)
    return dict(effective=False, remaining_debt=u.debt, relieved_s=0, matched=False)


def suggested_seconds(u,c,wait=0):
    extra = max(0.0, (load_seconds(u,c)+u.ease_s-u.streak)/max(1,u.streak))
    # A normal 20-minute round should earn an effective break if followed.
    seconds = 20 + min(40,u.streak/30) + min(36,extra*95)
    seconds += min(40,max(0,u.daily-c["daily_after_s"])/540) + min(15,wait/30)  # a long day asks for longer rests, not for shorter rounds
    if c.get("long_breaks") and u.streak>=3600:seconds=max(seconds,90)
    if u.debt >= 60:
        seconds += min(90.0, u.debt / 6.0)
    cap = int(round(c["max_break_s"] * 1.5)) if u.debt >= 90 else c["max_break_s"]
    return min(cap,max(c.get("min_break_s",15),5*round(seconds/5)))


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

    def decide(self, t, u, ctx, intensity, action, reset, c, *, visual_seconds=None):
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
            label="有效休息" if action=="complete" else "离机重置"
            events.append(label+" · 撤销建议" if self.due is not None or self.shown else label)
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
