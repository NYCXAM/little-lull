"""Does the estimate match how the eyes feel? A rare one-tap question answers that.

Only numbers and the answer are kept. With enough answers the estimate is compared with plain
screen time, and the weight of the screen part is nudged toward what fits the answers best.
"""
from collections import Counter

ANSWERS = ("不累", "有点累", "很累")
LEVELS = ("轻", "中", "重")


def _concordance(rows, score):
    """Share of differently answered pairs that the score puts in the same order."""
    good = total = 0
    for i, a in enumerate(rows):
        for b in rows[:i]:
            if a["answer"] == b["answer"]:
                continue
            d = (score(a) - score(b)) * (a["answer"] - b["answer"])
            total += 1
            good += 1 if d > 0 else .5 if d == 0 else 0
    return (good / total if total else None), total


def _load(row, gain=1.):
    return row["base"] + row.get("daily", 0) + row["input"] + row["debt"] + gain * row["visual"]


class Checkin:
    KEEP = 200
    PER_DAY = 2
    GAP_S = 3 * 3600
    READY = 8
    PAIRS = 10
    SHOW_S = 25

    def __init__(self, saved=None):
        saved = saved if isinstance(saved, dict) else {}
        self.rows = [r for r in saved.get("rows", []) if isinstance(r, dict) and r.get("answer") in (0, 1, 2)][-self.KEEP:]
        self.asked = [float(t) for t in saved.get("asked", [])][-10:]
        self.skipped = int(saved.get("skipped", 0))
        self.gain = float(saved.get("gain", 1.))
        self.pending = None
        self.shown = 0

    def snapshot(self):
        return dict(rows=self.rows, asked=self.asked, skipped=self.skipped, gain=round(self.gain, 3))

    def reset(self):
        self.__init__()

    @staticmethod
    def level(ratio):
        return 0 if ratio < .4 else 1 if ratio < .8 else 2

    def wanted(self):
        """The load level with the fewest answers, so that all three get compared."""
        seen = Counter(self.level(r["ratio"]) for r in self.rows)
        return min(range(3), key=lambda k: (seen[k], -k))

    def due(self, now, ratio):
        ts, day = now.timestamp(), now.date()
        gap = self.GAP_S * 2 ** min(4, self.skipped)
        if self.asked and ts - self.asked[-1] < gap:
            return False
        if sum(type(now).fromtimestamp(t).date() == day for t in self.asked) >= self.PER_DAY:
            return False
        # Wait for the wanted level, but not for more than a day.
        return self.level(ratio) == self.wanted() or bool(self.asked and ts - self.asked[-1] > 86400)

    def ask(self, now, facts):
        self.pending = facts
        self.shown = self.SHOW_S
        self.asked = (self.asked + [now.timestamp()])[-10:]

    def tick(self):
        """The question leaves by itself; no answer is an answer too."""
        if self.pending is not None:
            self.shown -= 1
            if self.shown <= 0:
                self.dismiss()

    def dismiss(self):
        if self.pending is not None:
            self.pending = None
            self.skipped += 1

    def withdraw(self):
        """Taken down by the app, not refused by the user."""
        if self.pending is not None:
            self.pending = None
            self.asked.pop()

    def answer(self, value):
        if self.pending is None or value not in (0, 1, 2):
            return False
        self.rows = (self.rows + [self.pending | dict(answer=value)])[-self.KEEP:]
        self.pending = None
        self.skipped = 0
        self.tune()
        return True

    def tune(self):
        _, pairs = _concordance(self.rows, _load)
        if len(self.rows) < self.READY or pairs < self.PAIRS:
            self.gain = 1.
            return
        best = max((g / 10 for g in range(6, 17)),
                   key=lambda g: (_concordance(self.rows, lambda r: _load(r, g))[0], -abs(g - 1)))
        trust = len(self.rows) / (len(self.rows) + 15)
        self.gain = round(1 + trust * (best - 1), 3)

    def summary(self):
        estimate, pairs = _concordance(self.rows, lambda r: _load(r, self.gain))
        time_only, _ = _concordance(self.rows, lambda r: r["base"])
        ready = len(self.rows) >= self.READY and pairs >= self.PAIRS
        table = [[sum(self.level(r["ratio"]) == lv and r["answer"] == a for r in self.rows) for a in range(3)]
                 for lv in range(3)]
        return dict(count=len(self.rows), need=self.READY, ready=ready, gain=self.gain, table=table,
                    match=estimate if ready else None, time_match=time_only if ready else None)
