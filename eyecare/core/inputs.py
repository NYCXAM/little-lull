"""Per-interval aggregate input and adaptive effort estimates."""
from collections import defaultdict, deque
from dataclasses import dataclass
from statistics import median


@dataclass
class Summary:
    releases: int = 0
    clicks: int = 0
    moving: int = 0
    valid: int = 0
    session: int = 0
    scroll: int = 0
    pad_active: int = 0
    other_active: int = 0
    session_slots: int = 0
    turns: int = 0
    rights: int = 0  # right clicks
    drag: int = 0  # 50 ms slices with the left button held and the mouse moving
    move_keys: int = -1  # 50 ms slices with a movement key held; only counted in games
    skills: int = -1  # skill keys pressed; only counted in games
    cursor: int = -1  # 1 shown, 0 hidden, -1 unknown


class Baselines:
    def __init__(self):
        self.history=defaultdict(lambda:deque(maxlen=180))
        self.recent=deque(maxlen=5)
        self.previous=None
        self.effort=0.

    def level(self,ctx,s,pad=-1):
        self.effort=0.
        if ctx!=self.previous or not s.valid:
            self.recent.clear()
        self.previous=ctx
        if not s.valid:
            return "unknown"
        # Straight cursor glides stay normal; rapid direction reversals (whipping/flicking) raise effort.
        turns=max(0,getattr(s,"turns",0))
        mouse=min(1.25,.45*min(1,s.moving/18)+.80*min(1,turns/7))
        score=min(1,s.releases/8)+min(1,s.clicks/4)+mouse
        fallback=getattr(s,"session_slots",0)
        if fallback>0:
            # Elevated foreground cannot distinguish casual glide from frantic combat;
            # use a steep duty curve so only near-continuous activity (>=18/20 slices) hits high.
            duty=min(1.,fallback/20.)
            score=max(score,1.35*(duty**2.2))
        # Use the stronger signal, avoiding additive double counting from remappers.
        if pad>=0:
            score=max(score,min(1.3,pad/8))
        self.recent.append(score)
        past=self.history[ctx]
        threshold=min(1.20,max(1.,1.2*median(past))) if len(past)>=30 else 1.
        past.append(score)
        if len(self.recent)<3:
            return "unknown"
        smooth=sum(self.recent)/len(self.recent)
        self.effort=min(1,smooth/threshold)
        return "high" if self.effort>=1 else "elevated" if self.effort>=.7 else "low" if smooth<.2 else "normal"
