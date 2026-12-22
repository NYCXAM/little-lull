"""Synthetic examples only. Durations are seconds. Actions occur at segment entry."""
import json
from pathlib import Path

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
if __name__ == "__main__":
    Path(__file__).with_name("scenarios.json").write_text(
        json.dumps(cases, ensure_ascii=False, indent=2), encoding="utf-8")
