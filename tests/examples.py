"""Scripted days that run both policies second by second."""
from datetime import datetime

from eyecare.core.engine import LABEL, Policy, Usage, classify, validate

def segment(exe, seconds, level="low", **extra):
    return dict(exe=exe, seconds=seconds, input=level, **extra)

def case(name, *segments, start="09:00:00", **overrides):
    return dict(name=name, start="2026-01-01T"+start, segments=segments, overrides=overrides)

pdf = "SumatraPDF.exe"
game = "StreetFighter6.exe"
fps = "cs2.exe"
code = "Code.exe"
desk = "explorer.exe"
cases = [
    case("格斗连段 → 短暂停顿 → 桌面", segment(game, 1560, "high"),
         segment(game, 12), segment(desk, 15)),
    case("FPS · 静止架点", segment(fps, 1800)),
    case("PDF · 安静阅读", segment(pdf, 1800)),
    case("整场没有安全时机", segment(game, 3600, "high"), segment(game, 1800)),
    case("白天稍后 → 凌晨两点", segment(pdf, 1800),
         segment(pdf, 28800, action="snooze"), start="17:30:00", snooze_s=28800, sunset=1200),
    case("等待期间离机重置", segment(fps, 1800), dict(context="locked", seconds=360),
         segment(desk, 60)),
    case("连续忽略 → 中断 → 完成", segment(pdf, 1500),
         segment(pdf, 900, action="ignore"), segment(pdf, 901, action="ignore"),
         dict(action="start", seconds=20), segment(pdf, 600, action="interrupt"),
         dict(action="start", seconds=90), segment(pdf, 10, action="complete")),
    case("双屏 → 缺失 → 睡眠 → 恢复", segment(code, 180, "normal", displays=2),
         dict(context="missing", seconds=120), dict(context="sleep", seconds=300),
         segment(pdf, 60), start="23:58:00"),
    case("编码 · 高输入后停顿", segment(code, 1600, "high"), segment(code, 60)),
    case("编码 · 仅关闭输入加权", segment(code, 1600, "high"), segment(code, 60), input_bonus=0),
    case("编码 · 仅关闭高输入推迟", segment(code, 1600, "high"), segment(code, 60), defer_high=False),
]


def replay(case, c):
    validate(c)
    u = Usage(datetime.fromisoformat(case["start"]))
    policies = [Policy(False), Policy(True)]
    rows, t, previous = [], 0, None
    segments = case["segments"]
    started = None
    for index, segment in enumerate(segments):
        ctx = (classify(segment["exe"], c["apps"]) if "exe" in segment
               else segment.get("context", "unknown"))
        level = segment.get("input", "unknown")
        seconds = segment.get("seconds", 0)
        action = segment.get("action")
        if (ctx not in LABEL or level not in ("high", "low", "normal", "elevated", "unknown")
                or type(seconds) is not int or seconds < 0
                or action not in (None, "start", "complete", "interrupt", "ignore", "snooze")):
            raise ValueError(segment)
        if (action == "start" and policies[0].running) or (
                action in ("interrupt", "complete") and not policies[0].running):
            raise ValueError("invalid break sequence")
        if action=="start":started=t
        if action == "start" or (policies[0].running and action not in ("complete","interrupt")):
            ctx = "rest"
        note = {"low":"低输入 · 不能证明离开", "high":"高输入",
                "normal":"常规输入", "elevated":"偏高输入", "unknown":"输入未知"}[level]
        for step in range(seconds+1):
            reset = False
            if not step and action=="complete" and t-started>=c["effective_break_s"]:
                u.reset_round()
                u.last=u.now.strftime("%m-%d %H:%M:%S")
                reset=True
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


def build(c, scenarios):
    results = []
    for item in scenarios:
        overrides = item.get("overrides", {})
        results.append(replay(item, c | overrides) | dict(overrides=overrides))
    return results
