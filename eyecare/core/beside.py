"""The screen beside the one in use, read only while the camera sees the head turned to it."""
from collections import deque
from dataclasses import replace

from eyecare.core.vision import motion_label, visual_rate

MIXED = ("p10", "median", "p90", "bright", "saturation", "contrast", "text", "density", "faint")


def share(side, primary):
    """How much of the looking goes to the screen without the window in front: 0, half or all of it.
    `side` is where the head points, `primary` whether the window in front is on the main screen."""
    return dict(main=0., both=.5, second=1.)[side if primary else dict(main="second", second="main").get(side, side)]


def mix(a, b, part):
    """Two readings (dicts of numbers) as one; what only one of them has counts in full."""
    if not a or not b:
        return dict(a or b or {})
    return {k: (1 - part) * a.get(k, 0) + part * b.get(k, 0) for k in a.keys() | b.keys()}


def mix_frames(a, b, part):
    """What both screens show together. Layout and line height cannot be averaged: they stay those of `a`."""
    if not a or not b:
        return a or b
    return replace(a, **{k: (1 - part) * getattr(a, k) + part * getattr(b, k) for k in MIXED})


class Beside:
    """The picture side of vision.Signals, without the hands: they work in the window in front."""
    def __init__(self):
        self.clear()

    def clear(self):
        self.owner = self.stamp = None
        self.frame = self.cached = None  # frame: drawn this second. cached: what is still on show
        self.frames, self.changes = deque(maxlen=3), deque(maxlen=10)
        self.rates = {}
        self.misses = 0
        self.known = False  # an answer came, if only that this screen may not be read

    @property
    def moving(self):
        return motion_label(self.frames, False) in ("持续大范围变化", "持续局部变化")

    def tick(self, sample, owner, night, *, baseline, dpi=96, backlight=None):
        stamp, f, reason = sample
        if f and stamp == self.stamp:
            f, reason = None, "duplicate"
        if (f or reason == "no_update") and owner != self.owner:
            self.clear()
            self.owner = owner
        held = not f and reason == "no_update" and self.cached is not None
        self.misses = 0 if f or held else self.misses + 1
        self.frame, self.stamp = f, stamp
        if f:
            self.frames.append(f)
            self.cached = f
        elif held:
            self.frames.clear()
        elif self.misses > 2:
            known = self.known or reason not in ("waiting", "switching", "timeout", "duplicate")
            self.clear()
            self.known = known
            return
        else:
            return
        self.known = True
        self.changes.append(max(0, f.change) if f else 0)
        raw = visual_rate(self.cached, night, None, self.changes, baseline=baseline, dpi=dpi, backlight=backlight)
        self.rates = {k: .75 * self.rates.get(k, 0) + .25 * v for k, v in raw.items()}
