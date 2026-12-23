"""Made-up sessions of playing and watching, second by second, to compare rules before real recordings exist.

Every session draws its own pace, so no two are alike. The numbers are assumptions, not measurements:
what comes out says whether a rule is sound, not how often it will be right on a real evening.
Run from the project folder: python tools/play/simulate.py
"""
import random
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from eyecare.core.fight import Interruption
from eyecare.core.inputs import Baselines, Summary
from eyecare.core.play import PlayOrWatch

R = random.Random()
u, chance = R.uniform, lambda p: R.random() < p


def some(rate):
    """A count with this mean."""
    n = int(rate)
    return n + chance(rate - n)


def quiet(**k):
    return Summary(**dict(valid=1, cursor=1, move_keys=0, skills=0) | k)


def spells(on, off):
    """True and False in stretches of these lengths."""
    while True:
        for _ in range(int(R.expovariate(1 / on)) + 1):
            yield True
        for _ in range(int(R.expovariate(1 / off)) + 1 if off else 0):
            yield False


def action(keys, clicks, move, held, hidden, lull=(30, 6), pad=False, skills=0):
    def make():
        k, c, m, h = (v * u(.6, 1.4) for v in (keys, clicks, move, held))
        busy = spells(*lull)
        for on in busy:
            if not on:
                yield quiet(cursor=1 - hidden, moving=some(u(0, 2))), False
            elif pad:
                yield quiet(cursor=0, pad_active=some(6)), chance(.9)
            else:
                yield quiet(releases=some(k), clicks=some(c), moving=min(20, some(m * u(.4, 1.5))), turns=some(m / 5),
                            move_keys=min(20, some(h * u(.3, 1.5))), cursor=1 - hidden, rights=some(c * .6), skills=some(skills)), False
    return make


def turns(think, act):
    """Card and turn-based games: a few clicks, then the other side moves."""
    def make():
        a, b = act * u(.7, 1.4), think * u(.7, 1.4)
        for on in spells(a, b):
            yield quiet(clicks=some(.45 if on else .02), moving=some(6 if on else .6)), False
    return make


def with_scenes(play, scene=70):
    def make():
        for on, row in zip(spells(200, scene), play()):
            yield row if on else (quiet(cursor=0), False)
    return make


def watching(nudge=90, press=150, comment=0, shaky=0.):
    """Hands off; now and then the mouse, a pause or a seek, or a comment typed in one go."""
    def make():
        a, b = nudge * u(.6, 1.6), press * u(.6, 1.6)
        typing = 0
        while True:
            if comment and not typing and chance(1 / comment):
                typing = int(u(4, 14))
            if typing:
                typing -= 1
                yield quiet(releases=some(3.5)), False
            elif chance(1 / b):
                for _ in range(int(u(1, 4))):
                    yield quiet(releases=some(.7), clicks=some(.7), moving=some(5)), False
            elif chance(1 / a):
                for _ in range(int(u(1, 5))):
                    yield quiet(moving=some(7)), False
            else:
                yield quiet(cursor=0, moving=some(shaky)), False
    return make


def feed():
    """Short videos: one key or one turn of the wheel for the next one."""
    gap = u(8, 30)
    while True:
        if chance(1 / gap):
            yield (quiet(releases=1) if chance(.5) else quiet(scroll=2, moving=1)), False
        else:
            yield quiet(), False


GAMES = {
    "MOBA": action(1.2, 1.6, 12, 0, 0, (40, 9), skills=.6),
    "射击（键鼠）": action(1.1, .9, 11, 9, 1, (30, 5)),
    "射击（等复活、看队友）": action(1.1, .9, 11, 9, 1, (45, 30)),
    "竞速（键盘）": action(.9, 0, 0, 13, 0, (60, 6)),
    "竞速（手柄）": action(0, 0, 0, 0, 1, (60, 6), pad=True),
    "角色扮演，带过场动画": with_scenes(action(.8, .5, 8, 8, 1)),
    "卡牌、回合制": turns(18, 16),
    "模拟经营（只用鼠标，很慢）": turns(12, 9),
    "挂机、自走棋": turns(45, 8),
}
VIDEOS = {
    "看视频，完全不动": watching(4000, 4000),
    "看视频，偶尔碰鼠标": watching(60, 180),
    "看视频，常快进暂停": watching(40, 30),
    "看视频，发弹幕": watching(90, 200, comment=60),
    "看视频，鼠标一直轻微抖": watching(60, 200, shaky=1.2),
    "刷短视频": feed,
}


def old_rule():
    it, levels, t = Interruption(), Baselines(), datetime(2026, 1, 1)
    def judge(s, pad):
        nonlocal t
        t += timedelta(seconds=1)
        active = bool(pad or s.releases or s.clicks or s.moving or s.scroll > 0)
        got = it.tick(t, 1, "other", full=True, confined=False, controller=pad, active=active, moving=True,
                      high=levels.level("other", s) == "high", sticky=90)
        return "游戏" if got == "immersive" else "视频" if got == "video" else ""
    return judge


def new_rule():
    rule = PlayOrWatch()
    return lambda s, pad: rule.tick(1, s, controller=pad)


def score(make, truth, rule, sessions=40, seconds=900, seed=0):
    """Share of seconds called right, wrong and undecided, and how long the first right verdict took."""
    seen, first, flips = Counter(), [], 0
    for i in range(sessions):
        R.seed(f"{seed}/{i}")
        judge, found, last = rule(), None, ""
        rows = make()
        for n in range(seconds):
            got = judge(*next(rows))
            seen[got] += 1
            found = n if found is None and got == truth else found
            flips += bool(last and got and got != last)
            last = got or last
        first.append(seconds if found is None else found)
    total = sum(seen.values())
    wrong = "视频" if truth == "游戏" else "游戏"
    return seen[truth] / total, seen[wrong] / total, seen[""] / total, sorted(first)[len(first) // 2], flips / sessions


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")  # a console without Chinese must not stop it
    seed = sys.argv[1] if len(sys.argv) > 1 else "a"
    print("画面都是全屏、一直在动。每行 40 段，每段 15 分钟。数据是模拟的。\n")
    for truth, group in (("游戏", GAMES), ("视频", VIDEOS)):
        for name, make in group.items():
            a, b = score(make, truth, old_rule, seed=seed), score(make, truth, new_rule, seed=seed)
            print(f"{truth} {name:<14}\t现在 {a[0]:4.0%}\t新 对 {b[0]:4.0%} 错 {b[1]:4.0%} 未定 {b[2]:4.0%}\t{b[3]:3d} 秒认出\t来回切 {b[4]:.1f} 次")
