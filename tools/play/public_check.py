"""Run the rules over real League of Legends matches: github.com/smerdov/eSports_Sensors_Dataset (CC BY 4.0).

The files hold keys, clicks and mouse travel per second, averaged, so counts are drawn from those averages and
the seconds with movement are estimated from the travel. Put the data in tools/play/public first.
"""
import csv
import random
import sys
from pathlib import Path

from simulate import Summary, new_rule, old_rule

sys.stdout.reconfigure(errors="replace")
R = random.Random(1)
TRAVEL = 60  # mouse units in one 50 ms slice that count as moving; an estimate


def draw(mean):
    n = int(mean)
    return n + (R.random() < mean - n)


def match(folder):
    with (folder / "keyboard.csv").open() as k, (folder / "mouse.csv").open() as m:
        for a, b in zip(csv.DictReader(k), csv.DictReader(m)):
            keys, clicks, travel = (float(v or 0) for v in (a["buttons_pressed"], b["mouse_clicks"], b["mouse_movement"]))
            yield Summary(valid=1, cursor=1, move_keys=0, skills=draw(keys), releases=draw(keys), clicks=draw(clicks),
                          moving=min(20, int(travel / TRAVEL)))


results = []
for folder in sorted(Path(__file__).with_name("public").glob("matches/*/*")):
    if not (folder / "keyboard.csv").exists() or not (folder / "mouse.csv").exists():
        continue
    rows = list(match(folder))
    if len(rows) < 120:
        continue
    judge = new_rule()
    said = [judge(s, False) for s in rows]
    results.append((said.count("游戏") / len(rows), said.count("视频") / len(rows), len(rows),
                    sum(s.releases + s.clicks for s in rows) * 60 / len(rows), "/".join(folder.parts[-2:]),
                    next((i for i, v in enumerate(said) if v == "游戏"), None)))
n = len(results)
results.sort()
total = sum(r[2] for r in results)
print(f"{n} 段真实对局，共 {total / 3600:.1f} 小时")
print(f"认成游戏 {sum(r[0] * r[2] for r in results) / total:.1%}，误认成视频 {sum(r[1] * r[2] for r in results) / total:.1%}")
print(f"中位数每分钟按键加点击 {sorted(r[3] for r in results)[n // 2]:.0f} 次，第一次认出用 {sorted(r[5] if r[5] is not None else 9999 for r in results)[n // 2]} 秒")
print("最差的五段：")
for r in results[:5]:
    print(f"  {r[4]} 游戏 {r[0]:.0%} 视频 {r[1]:.0%}，{r[2]} 秒，每分钟 {r[3]:.0f} 次")
