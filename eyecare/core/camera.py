"""What an optional camera adds, from one small report of numbers a second.

The pictures stay in the window that opens the camera (tauri-app/src/eye.js); not one reaches this process.
Reports are used and dropped. Kept on disk are only the calibration and, if the user asks for it, sums per app.
"""
from collections import deque
from math import atan, degrees
from statistics import median

from eyecare.core.vision import unit

STALE_S = 5  # no report for this long: carry on without the camera
AWAY_S = 20  # no face, no input and nothing moving for this long: the chair is empty
ALONE_S = 75  # no face and no input for this long: empty too, whatever still moves in the picture
DARK, LIGHT = .17, .3  # shares of the light at the calibration: up to here the lamps are off, from here on they are on
NOISE = 2  # by which two readings of the same room differ
LIT = 60  # brightness of a lit room at the fixed exposure, at most: calibrated by day, an evening with the lamps on is not a dark room
BACK = 3  # somebody without a face found this many times in a row is back at the desk, one mistake is not
SAT_S = 10  # somebody was found this lately: still there, though the last looks may have missed
SLOW_S = 10  # the camera sends too few pictures to count blinks for this long: say so
PAN_S = 5  # the whole picture shifted this close to losing the face: the screen was tilted, nobody left
STATUE_S = 90  # a face that has not blinked for this long, from somebody who does: a chair or a picture taken for one
WEIGHT = .4  # the camera's say in how fast the load grows; the screen and the hands keep the rest
USUAL = 56  # centimetres to the screen, for somebody who has not calibrated
REACH = 2 / 7  # this share nearer than usual strains as much as distance can, as much farther is as easy as it gets
TOO_NEAR = 50  # below this it strains whatever is usual, fully from ten centimetres less
SCREEN = .4  # a page of ordinary brightness, while the screen is not being read
SMALL_TEXT = 22  # minutes of arc from the top to the bottom of a line. Below it capitals are under 16, the usual minimum
SIDES = ("main", "both", "second")
HANDS_S = 10  # the screen the hands were last at work on counts for this long, whatever the turn of the head says
STATES = ("off", "starting", "on", "denied", "busy", "missing", "failed")
CAL = dict(yaw=(-90, 90), side=(-90, 90), k=(50, 5000), cm=(30, 120), black=(0, 255), white=(0, 255), level=(0, 1), lens=(1, 2**32), asked=(0, 1))
CAMERAS = 6  # calibrations kept for cameras that are not in use, such as the one at the desk
# How long something must last before it is worth a word, and how long until the same is said again.
TIPS = dict(font=(20, 1200), near=(20, 600), head=(30, 900), lamp=(60, 3600), lens=(15, 10**8), cal=(60, 10**8))
ONCE = ("lens", "cal")  # said once for every camera, and long enough to act on
AFTER_FONT = 120  # leaning in was just explained by small text; if it goes on, the distance is named after all
TIP_S = 12
ONCE_S = 25


def valid_cal(cal):
    return type(cal) is dict and all(
        k in CAL and type(v) in (int, float) and CAL[k][0] <= v <= CAL[k][1] for k, v in cal.items())


def valid_cals(cals):
    return type(cals) is dict and len(cals) <= CAMERAS and all(type(k) is str and k.isdigit() and valid_cal(v) for k, v in cals.items())


def valid_edges(edges):
    return type(edges) is list and len(edges) <= CAMERAS + 1 and all(
        type(e) is list and len(e) == 3 and all(type(v) in (int, float) and -90 <= v <= 90 for v in e) for e in edges)


def border(cal, edges, guess=.5):
    """Where looking at the other screen begins (0: the middle of the main one, 1: of the other), and how far back
    towards the main one it ends. Between the edge of the main screen and the middle of the other when that edge was
    calibrated, `guess` from the sizes of the screens otherwise. An edge, [yaw, side, edge], belongs to the calibration
    with the same yaw and side: after a new one it means nothing."""
    mine = next((e[2] for e in edges if e[:2] == [cal.get("yaw"), cal.get("side")]), None)
    if mine is None or cal["side"] == cal["yaw"]:
        return guess, .12 if guess > .5 else .2
    at = min(.8, max(.2, (mine - cal["yaw"]) / (cal["side"] - cal["yaw"])))
    return round(at + .3 * (1 - at), 3), round(.2 * (1 - at), 3)


def for_lens(cal, others, lens):
    """(calibration, the ones put aside) once this camera is the one in use, or None when nothing changes. A calibration
    from before cameras were told apart is taken for this camera's."""
    if cal.get("lens") == lens:
        return None
    if "lens" not in cal:
        return cal | dict(lens=lens), others
    others = {k: v for k, v in others.items() if k != str(cal["lens"])} | {str(cal["lens"]): cal}
    mine = others.pop(str(lens), dict(lens=lens))
    return mine, dict(list(others.items())[-CAMERAS:])


def arc_minutes(pixels, dpi, cm):
    """How large something on the screen looks from where the eyes are."""
    return degrees(2 * atan(pixels / dpi * 2.54 / 2 / cm)) * 60


def _number(value, low, high):
    return min(high, max(low, float(value))) if type(value) in (int, float) and value == value else None


class Camera:
    def __init__(self):
        self.said = {}  # tip -> when it was last given
        self.tip = None
        self.tips = 0
        self.t = 0
        self.testing = 0  # seconds left of a calibration: dimming and the holds wait
        self.clear()

    def clear(self):
        """Nothing is known, as after switching the camera off."""
        self.now, self.at = {}, None
        self.presence = ""  # here, body (somebody sits there, the face is not to be seen), head (maybe somebody), away, or "" when unknown
        self.seen = self.unseen = self.still = self.facing = 0
        self.alone = 0  # seconds without a face since the last input
        self.lifeless = 0.  # seconds a face was looked at without one blink
        self.stirred = self.touched = 0  # seconds in this absence that something moved, or that the hands were at work
        self.bodies = 0  # times in a row that somebody was found without a face
        self.bent = 0  # and how often in this absence
        self.sat = 10**6  # seconds since the last time
        self.panned = 10**6  # seconds since the whole picture shifted
        self.tilted = False  # the face was lost while it did, so an empty picture says nothing about the chair
        self.away_s = 0  # how long the chair has been empty
        self.hands = ("", 0)  # the screen the hands are at work on, and for how many seconds that still counts
        self.gap = None  # the last absence and what was made of it, so that the user can check it. Never saved
        self.lids = deque(maxlen=240)  # (blinks, share of the second the lids were readable)
        self.cm = None
        self.lamps = None  # what was left of the picture without the screens when `room` was decided, and their light then
        self.odd = 0  # readings in a row that say otherwise
        self.read = None  # the last number of the camera, for the notes
        self.room = None  # 0 dark to 1 as light as at the calibration, None while not measured
        self.dark_s = 0
        self.slow_s = 0
        self.held = {}
        self.parts = {}
        self.second = None  # (blinks, readable seconds, centimetres) of this tick, for the sums per app
        self.new_round()

    def new_round(self):
        self.first, self.last = deque(maxlen=240), deque(maxlen=90)  # distances at the start of the round, and lately

    def report(self, data, mono):
        """One second as the camera window saw it. Anything unexpected in it counts as not seen."""
        d = data if type(data) is dict else {}
        left = self.now  # what no tick has counted yet
        self.now = dict(
            state=d["state"] if d.get("state") in STATES else "failed",
            face=_number(d.get("face"), 0, 1) or 0., moving=_number(d.get("moving"), 0, 1) or 0.,
            blinks=int(_number(d.get("blinks"), 0, 5) or 0) + left.get("blinks", 0),
            eyes=(_number(d.get("eyes"), 0, 1) or 0.) + left.get("eyes", 0.),
            cm=_number(d.get("cm"), 15, 200), luma=_number(d.get("luma"), 0, 255), room=_number(d.get("room"), 0, 255),
            side=d["side"] if d.get("side") in SIDES else "main", dark=d.get("dark") is True, slow=d.get("slow") is True,
            pan=d.get("pan") is True or left.get("pan", False),
            person=d["person"] if type(d.get("person")) is bool else left.get("person"),
        )
        if self.now["room"] is None:
            self.now["room"] = left.get("room")
        self.at = mono

    @property
    def state(self):
        return self.now.get("state", "off")

    @property
    def rate(self):
        """Blinks a minute over the last minutes; None until the lids were in view for ninety seconds."""
        seen = sum(e for _, e in self.lids)
        return sum(b for b, _ in self.lids) * 60 / seen if seen >= 90 else None

    @property
    def closer(self):
        """By what share of the distance the eyes came nearer during this round."""
        if len(self.first) < 120 or len(self.last) < 60:
            return None
        start = median(self.first)
        return (start - median(self.last)) / start

    def handle(self, main):
        """Once a second: whether the hands were just at work on the main screen (True), the other one or nowhere (None)."""
        at, left = self.hands
        self.hands = (at, max(0, left - 1)) if main is None else ("main" if main else "second", HANDS_S)

    @property
    def side(self):
        """The screen that is looked at. The head cannot tell a glance at the near edge of a wide screen from one at the
        screen beside it; the hands can. Going back and forth stays "both"."""
        if self.presence != "here":
            return "main"
        seen, (at, left) = self.now.get("side", "main"), self.hands
        return at if left and seen != "both" else seen

    @property
    def dark(self):
        """The light is off. Waits a moment, so that a hand before the lens is not a night."""
        return self.dark_s >= 6

    def tick(self, c, mono, *, active, page=None, monitor=None, dimmed=0., glow=None, text=None, dpi=0):
        """Once a second. `text` is the height of a line on the screen in pixels, `dpi` the screen's real one.
        `page`, `monitor` and `dimmed` are of the screen that is looked at, `glow` is the light of all of them together."""
        self.t += 1
        self.testing = max(0, self.testing - 1)
        if self.tip and self.t - self.tip["t"] >= (ONCE_S if self.tip["kind"] in ONCE else TIP_S):
            self.tip = None
        if self.at is None or mono - self.at > STALE_S or self.state != "on":
            tips = self.said, self.tip, self.tips, self.t, self.testing
            state = self.state if self.at is not None and mono - self.at <= STALE_S else "off"
            self.clear()
            self.said, self.tip, self.tips, self.t, self.testing = tips
            self.now = dict(state=state)
            return
        r, cal = self.now, c["camera_cal"]
        self._look(r, active)
        self.slow_s = min(2 * SLOW_S, self.slow_s + 1) if r["slow"] else max(0, self.slow_s - 1)
        here = self.presence == "here"
        self.second = None
        if here:
            self.second = r["blinks"], r["eyes"], r["cm"]
            self.lids.append((r["blinks"], r["eyes"]))
            if r["cm"]:
                self.cm = r["cm"] if self.cm is None else self.cm + .3 * (r["cm"] - self.cm)
                (self.first if len(self.first) < 240 else self.last).append(r["cm"])
        shining = (SCREEN if page is None else page) * (1 if monitor is None else monitor) * (1 - dimmed)
        self._light(r, cal, shining if glow is None else glow, monitor)
        self.parts = self._parts(shining, cal) if here else {}
        r["blinks"] = r["eyes"] = 0  # counted; the same report may be looked at again
        r["room"], r["pan"], r["person"] = None, False, None
        if self.testing or not c["camera_tips"]:
            self.held.clear()
        else:
            self._tips(c, cal, here, shining / max(.1, 1 - dimmed), text, dpi)  # our own dimming is no lamp

    def _look(self, r, active):
        face = r["face"] >= .3
        self.panned = 0 if r["pan"] else self.panned + 1
        if r["person"] is not None:  # looked for every other second, and only while the face says too little
            self.bodies = self.bodies + 1 if r["person"] else 0
        elif face:
            self.bodies = 0
        there = bool(r["person"]) and (self.presence != "away" or self.bodies >= BACK)
        self.sat = 0 if there else self.sat + 1
        if active or r["blinks"] or there:  # eyes on something further down hardly show a blink
            self.lifeless = 0.
        elif face:
            self.lifeless += r["eyes"]
        elif self.unseen >= 5:
            self.lifeless = 0.
        statue = self.lifeless >= STATUE_S and sum(b for b, _ in self.lids) >= 6
        self.facing = self.facing + 1 if face and not statue else 0
        if self.facing and (self.unseen < 3 or self.facing >= 2):  # one second of a face in an empty chair is a mistake
            if self.unseen >= AWAY_S:
                why = "away" if self.away_s else "body" if self.bent >= 5 else "hands" if self.touched >= self.stirred else "moving"
                self.gap = dict(seconds=self.away_s or self.unseen, why=why, t=self.t)
            self.presence = "here"
            self.tilted = False
            self.unseen = self.still = self.alone = self.stirred = self.touched = self.bent = self.away_s = 0
            self.seen += 1
            return
        self.unseen += 1
        if self.unseen <= PAN_S and self.panned <= PAN_S:
            self.tilted = True
        self.alone = 0 if active or there else self.alone + 1
        self.touched += bool(active)
        self.bent += there
        self.stirred += r["moving"] >= .02 and not active
        if self.seen < 5 or r["luma"] is not None and r["luma"] < 2:
            self.presence = ""  # never saw a face, or the lens is covered: no reason to think that anybody left
            return
        if active or there or r["moving"] >= .02 and self.presence != "away":  # somebody walking past an empty chair is not a return
            self.still = 0 if active or there else max(0, self.still - 4)  # a flicker now and then does not fill an empty chair
        else:
            self.still += 1
        sitting = "body" if self.sat < SAT_S else "head"
        if self.tilted:  # the usual rule about hands and time decides, as without a camera
            self.presence = sitting if self.unseen >= AWAY_S else self.presence
        elif self.still >= AWAY_S or self.alone >= ALONE_S or statue:
            self.away_s = self.away_s + 1 if self.presence == "away" else self.alone + round(self.lifeless)
            self.presence = "away"
        elif self.unseen >= AWAY_S and (self.presence != "away" or active or there):
            self.presence = sitting

    def _light(self, r, cal, shining, monitor):
        if r["room"] is not None:
            self.read = r["room"], shining
        if r["room"] is not None and cal.get("white", 0) > cal.get("black", 0):
            # Take away what the screens themselves throw into the room, then compare with the calibration.
            white, most = cal["white"] - cal["black"], max(.1, cal.get("level", 1) if monitor is not None else 1)
            rest, share = max(0., r["room"] - white * shining / most), shining / most
            # The number is the mean of the whole picture with the face in it, and a screen lights the face. How much is only
            # roughly known: it depends on where the face is and what is on the screen. What that may explain is no other room.
            was, then = self.lamps or (None, 0)
            unsure = NOISE + white * (.6 * abs(share - then) + .15 * max(share, then))
            other = was is None or abs(rest - was) > unsure
            self.odd = self.odd + 1 if other else 0
            # One reading may have met a screen that had just changed. More than all screens can do is a lamp for certain.
            if other and (was is None or self.odd > 1 or abs(rest - was) > NOISE + 1.3 * white):
                self.lamps, self.odd = (rest, share), 0
                # Whoever sits in the picture covers more or less of it, which alone makes this go up and down between .35 and
                # .85 within minutes (Max, 2026-12-26, the same lamps and page). So it says little more than lamps on or off.
                self.room = unit((rest / max(1., min(LIT, cal["black"])) - DARK) / (LIGHT - DARK))
        off = self.room < .2 if self.room is not None else r["dark"]
        self.dark_s = min(9, self.dark_s + 1) if off else max(0, self.dark_s - 3)

    def lit(self):
        """The room as `room` above, or a guess from a lamp that went out."""
        return self.room if self.room is not None else .1 if self.dark else None

    def _near(self, cal):
        """How near the screen is, against where the user sat at the calibration."""
        known = "k" in cal and "cm" in cal
        usual = cal["cm"] if known else USUAL
        near = .5 + .5 * (usual - self.cm) / (usual * REACH)
        if self.cm < TOO_NEAR:  # somebody who always sits this near is not at ease there either
            near = max(near, .5 + .05 * (TOO_NEAR - self.cm))
        if not known and self.closer is not None and self.closer > 0:  # the centimetres may be off by a third, coming nearer shows all the same
            near = max(near, .5 + 2.5 * self.closer)
        return unit(near)

    def _parts(self, shining, cal):
        """Signs of strain, 0 none, .5 ordinary, 1 much. Only what was measured is in the list."""
        parts, lit = {}, self.lit()
        if self.rate is not None:
            parts["blink"] = unit((19 - self.rate) / 14)
        if self.cm is not None:
            parts["near"] = self._near(cal)
        if lit is not None:
            parts["light"] = .3 + .7 * (1 - lit) * unit(shining / .5)
        return parts

    SHARE = dict(blink=.4, near=.38, light=.22)

    def strain(self):
        """(how strained, how much of it was measured)"""
        sure = sum(self.SHARE[k] for k in self.parts)
        return (sum(v * self.SHARE[k] for k, v in self.parts.items()) / sure if sure else .5), sure

    def load(self):
        """(weight, extra load a second) for the estimate. An ordinary face gives what an ordinary page does, so that
        the camera moves the reminder both ways instead of only bringing it forward. What it cannot see has no say."""
        strain, sure = self.strain()
        return WEIGHT * sure, 1.4 * strain - .45

    def why(self):
        """What stands out, strongest first."""
        words = dict(blink="眨眼偏少", near="越坐越近" if (self.closer or 0) >= .1 else "离屏幕偏近", light="房间比屏幕暗很多")
        return [words[k] for k, v in sorted(self.parts.items(), key=lambda kv: -kv[1]) if v >= .7]

    def _tips(self, c, cal, here, shining, text, dpi):
        usual = cal.get("cm", 60)
        near = here and self.cm is not None and self.cm < c["near_cm"]
        leaning = here and self.cm is not None and self.cm < .88 * usual
        small = bool(text and text > 0 and dpi and arc_minutes(text, dpi, usual) < SMALL_TEXT)
        lit, told = self.lit(), self.t - self.said.get("font", -10**6)
        font = leaning and small and told >= TIPS["font"][1]
        new = "k" not in cal and not cal.get("asked")
        now = dict(font=font, near=near and not font and told >= AFTER_FONT, head=self.presence == "head",
                   lamp=self.presence in ("here", "body", "head") and lit is not None and lit < .3 and shining >= .1,
                   lens=here and new and bool(c["camera_cals"]), cal=here and new and not c["camera_cals"])
        for kind, on in now.items():
            self.held[kind] = self.held.get(kind, 0) + 1 if on else max(0, self.held.get(kind, 0) - 3)

    def next_tip(self):
        """Something to say now, if anything is due. The caller makes sure that it does not disturb."""
        if self.tip:
            return None
        for kind, (after, again) in TIPS.items():
            if self.held.get(kind, 0) >= after and self.t - self.said.get(kind, -again) >= again:
                self.tips += 1
                self.said[kind] = self.t
                self.held[kind] = 0
                self.tip = dict(id=self.tips, kind=kind, cm=round(self.cm) if self.cm else None, t=self.t)
                return self.tip
        return None

    def snapshot(self, near_cm=0):
        return dict(
            state=self.state, presence=self.presence, side=self.side, cm=round(self.cm) if self.cm else None,
            near=self.cm is not None and self.presence == "here" and self.cm < near_cm, rate=None if self.rate is None else round(self.rate), room=None if self.room is None else round(self.room, 2),
            gap=self.gap and dict(seconds=self.gap["seconds"], why=self.gap["why"], ago=self.t - self.gap["t"]),
            dark=self.dark, slow=self.slow_s >= SLOW_S, closer=None if self.closer is None else round(self.closer, 2), why=self.why(),
            tip=self.tip and {k: self.tip[k] for k in ("id", "kind", "cm")},
        )


class AppEyes:
    """Which app is hardest on the eyes: sums per app, kept only while the user wants them."""
    READY_S = 600
    MOST = 60

    def __init__(self, saved=None):
        self.rows = {}  # program -> [seconds, seconds with readable lids, blinks, seconds with a distance, centimetres]
        for app, row in (saved.items() if type(saved) is dict else ()):
            if type(row) is list and len(row) == 5 and all(type(v) in (int, float) and v >= 0 for v in row):
                self.rows[app] = row

    def add(self, app, blinks, eyes, cm):
        row = self.rows.setdefault(app, [0, 0., 0, 0, 0.])
        for i, v in enumerate((1, eyes, blinks, int(bool(cm)), cm or 0)):
            row[i] = round(row[i] + v, 1)
        if len(self.rows) > self.MOST:
            del self.rows[min(self.rows, key=lambda k: self.rows[k][0] if k != app else 1e9)]

    def table(self):
        """The apps used for ten minutes or more, hardest first, and the average of them all. `less` is how far the
        blinks lie below that average, `near` how far the distance does, both as a share of it."""
        rows = {k: v for k, v in self.rows.items() if v[0] >= self.READY_S and v[1] >= self.READY_S / 3}
        if not rows:
            return dict(rows=[], rate=None, cm=None)
        rate = sum(v[2] for v in rows.values()) * 60 / sum(v[1] for v in rows.values())
        far = sum(v[4] for v in rows.values()) / max(1, sum(v[3] for v in rows.values()))
        out = []
        for app, (seconds, eyes, blinks, n, total) in rows.items():
            mine, cm = blinks * 60 / eyes, total / n if n else None
            less, near = 1 - mine / rate if rate else 0, 1 - cm / far if cm and far else 0
            out.append(dict(app=app, minutes=round(seconds / 60), rate=round(mine), cm=cm and round(cm), less=round(less, 3), near=round(near, 3)))
        return dict(rows=sorted(out, key=lambda r: -r["less"] - r["near"]), rate=round(rate), cm=round(far) or None)
