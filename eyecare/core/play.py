"""Playing or watching? The picture moves either way; what the hands do is different.

Players act all the time, in most ten-second stretches. Viewers leave the mouse alone for minutes,
and when they do something (pause, seek, volume, a comment) it is one short burst.
Uses the per-second counts only, never which key it was.
"""
from collections import OrderedDict, deque

BLOCK = 10  # seconds
KEEP = 9  # blocks, i.e. the last minute and a half


class PlayOrWatch:
    FIRST = 25  # seconds before the first verdict
    PATIENCE = 150  # a game in this window may show a cutscene or a queue this long and stays a game

    def __init__(self):
        self.windows = OrderedDict()
        self.key = None
        self.label = ""

    def _fresh(self):
        return dict(seconds=deque(maxlen=BLOCK * KEEP), label="", quiet=0, played=0)

    @staticmethod
    def second(s, controller=False):
        """(deliberate presses, strong sign of play, any movement) of one second."""
        # A game running with administrator rights: Windows hides the counts and only tells in which of the
        # 20 slices of this second something was touched.
        hidden = s.session_slots if not (s.releases or s.clicks or s.moving) else 0
        steering = bool(s.move_keys >= 6 or s.cursor == 0 and s.moving >= 8 or controller or hidden >= 6)
        # Keys alone, with no movement key held and the mouse at rest, are somebody writing a comment.
        writing = s.releases >= 2 and not s.clicks and s.moving < 3 and not steering
        return 0 if writing else min(6, s.releases + s.clicks), steering, (s.moving >= 3 or hidden > 0) and not writing

    def tick(self, key, s, *, controller=False):
        """"游戏", "视频" or "" while undecided. Call once a second while something moves on a full screen."""
        if key != self.key:
            self.key = key
            self.windows.setdefault(key, self._fresh())
            self.windows.move_to_end(key)
            while len(self.windows) > 8:
                self.windows.popitem(last=False)
        w = self.windows[key]
        if not s.valid:
            return self._say(w)
        w["seconds"].append(self.second(s, controller))
        rows = list(w["seconds"])
        n = len(rows)
        w["quiet"] = 0 if rows[-1][0] or rows[-1][1] else w["quiet"] + 1
        if n < self.FIRST:
            # Nobody steers a video for ten seconds, so a clear game need not wait.
            if sum(r[1] for r in rows) >= 10:
                w["label"] = "游戏"
            return self._say(w)
        blocks = [rows[max(0, i - BLOCK):i] for i in range(n, 0, -BLOCK)]
        blocks = [b for b in blocks if len(b) >= BLOCK // 2]
        spread = sum(any(r[0] or r[1] for r in b) for b in blocks) / len(blocks)
        presses = sum(r[0] for r in rows) * 60 / n
        steer = sum(r[1] for r in rows) / n
        hands = sum(bool(r[0] or r[1] or r[2]) for r in rows) / n
        playing = steer >= .2 or spread >= .6 and presses >= 12 and hands >= .22
        watching = spread <= .4 and steer < .08 and hands < .3 or spread < .75 and presses < 7 and hands < .22
        if playing:
            w["label"] = "游戏"
            w["played"] = min(600, w["played"] + 1)
        elif watching and not (w["played"] >= 45 and w["quiet"] < self.PATIENCE):
            w["label"] = "视频"
            w["played"] = 0
        return self._say(w)

    def _say(self, w):
        self.label = w["label"]
        return self.label
