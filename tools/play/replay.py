"""Run the rules over real recordings made with record.py. python tools/play/replay.py"""
import csv
import sys
from pathlib import Path

from simulate import Summary, new_rule, old_rule

sys.stdout.reconfigure(errors="replace")  # a console without Chinese must not stop it
for path in sorted(Path(__file__).with_name("recordings").glob("*.csv")):
    truth = path.stem.split("-")[2]
    with path.open(encoding="utf-8") as f:
        rows = [{k: int(v) for k, v in r.items()} for r in csv.DictReader(f)]
    line = []
    for name, rule in (("现在", old_rule), ("新", new_rule)):
        judge = rule()
        said = [judge(Summary(**{k: v for k, v in r.items() if k not in ("full", "pad")}), r["pad"] > 0 or r["pad_active"] > 0) for r in rows]
        line.append(f"{name} 游戏 {said.count('游戏') / len(said):4.0%} 视频 {said.count('视频') / len(said):4.0%}")
    hands = sum(bool(r["releases"] or r["clicks"] or r["moving"] >= 3) for r in rows) / len(rows)
    print(f"{path.stem:<30} {len(rows)} 秒，手在动 {hands:4.0%}   " + "   ".join(line))
