"""How well the trial game styles (MOBA, shooter, racing) hold up on the made-up sessions. python tools/play/styles.py"""
import sys
from collections import Counter
from types import SimpleNamespace

import simulate as sim
from eyecare.core.scenes import GameKind

# aim: a mark that stays in the exact middle; mid and rim: how much the middle and the edge of the picture move
PICTURES = {"没有画面": None, "普通画面": (0, .3, .35), "中间有准星": (30, .3, .35), "中间稳、四周快": (0, .1, .45)}
sys.stdout.reconfigure(errors="replace")  # a console without Chinese must not stop it
for name, make in sim.GAMES.items():
    line = []
    for look, p in PICTURES.items():
        f = p and SimpleNamespace(aim=p[0], mid=p[1], rim=p[2], change=.6)
        said = Counter()
        for i in range(12):
            sim.R.seed(f"k{i}")
            kind, rows = GameKind(), make()
            for n in range(400):
                s, pad = next(rows)
                got = kind.tick(s, f, 6 if pad else -1)
                if n >= 60:
                    said[got or "说不准"] += 1
        top, n = said.most_common(1)[0]
        line.append(f"{look}：{top} {n / sum(said.values()):.0%}")
    print(name, " | ".join(line))
