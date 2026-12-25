/**
 * What a camera could tell about the eyes, worked out from a few numbers per picture:
 * how closed the lids are (0 to 1), how wide an iris is in pixels, how far the head is turned, how bright the picture is.
 * No picture reaches this file and none is kept. Times are in milliseconds.
 */

export const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : NaN;
};

/**
 * Fewer pictures a second than this and most blinks fall between two of them: a cheap camera slows down like this in a dim room.
 * Then nothing is said about blinks, instead of "hardly any". Measured with a drawn face: 12 of 12 at 15 a second, 10 at 10, 3 at 7.5.
 */
export const ENOUGH = 9;

/**
 * How far the lids must drop below usual, and how long after a blink the next one can come. A blink on request reads 0.4 to 0.5 above
 * usual, an ordinary one while reading often only 0.15. Set with 90 moments one person marked as blink or not (2026-12-23):
 * 36 of 38 found while reading and 2 false ones; with the old 0.24 it was 31. Where the reading trembles from picture to picture
 * (bad light, a poor camera) the drop has to be that much larger, up to `most`: too few is better than invented ones.
 */
export const LIDS = { drop: 0.1, tremble: 4, most: 0.24, pause: 250, longest: 700 };

/** Counts blinks. Lids that stay shut are resting eyes; narrowed eyes are the person's normal, so it adapts. */
export class Blinks {
  constructor() {
    this.recent = []; // what the lids usually look like
    this.shut = 0;
    this.low = 1; // the most open reading of late: a blink is a quick rise from it, a glance down a slow one
    this.peak = 0;
    this.ended = -Infinity;
    this.times = [];
    this.seen = 0;
    this.last = 0;
    this.resting = false;
  }

  tick(now, closed) {
    const step = this.last ? now - this.last : 0;
    this.last = now;
    if (closed === null || step > 500) {
      this.shut = 0; // the face was gone: half a blink is no blink
      this.low = 1;
      return false;
    }
    this.seen += step;
    if (this.recent.length < 20) { // first learn how open these eyes usually are
      this.low = Math.min(this.low, closed);
      this.recent.push(closed);
      return false;
    }
    let blinked = false;
    if (!this.shut) {
      this.low = Math.min(this.low + 0.01, closed);
      const tremble = median(this.recent.slice(1).map((v, i) => Math.abs(v - this.recent[i])));
      const drop = Math.min(LIDS.most, Math.max(LIDS.drop, LIDS.tremble * tremble));
      if (closed > median(this.recent) + drop && closed - this.low > 0.8 * drop && now - this.ended >= LIDS.pause) {
        this.shut = now;
        this.peak = closed;
      }
    } else {
      this.peak = Math.max(this.peak, closed);
      if (closed < (this.low + this.peak) / 2) { // half open again
        blinked = now - this.shut <= LIDS.longest;
        if (blinked) this.times.push(now);
        this.ended = now;
        this.shut = 0;
        this.low = closed;
      }
    }
    const long = this.shut && now - this.shut > 1500;
    this.resting = Boolean(long) && closed > 0.5;
    if (long && !this.resting) { // half open for this long: looking down or squinting, so learn again
      this.recent = [];
      this.shut = 0;
      this.low = 1;
    }
    if (!this.shut && !blinked) {
      this.recent.push(closed);
      if (this.recent.length > 90) this.recent.shift();
    }
    this.times = this.times.filter((t) => now - t < 60000);
    return blinked;
  }

  /** Per minute; null until the eyes were in view for twenty seconds. */
  get rate() {
    return this.seen < 20000 ? null : (this.times.length * 60000) / Math.min(60000, this.seen);
  }
}

/** Screen distance in centimetres. An iris is 11.7 mm wide in nearly everyone, so its size gives the distance. */
export class Distance {
  constructor(width = 640, fieldOfView = 55) {
    this.focal = width / 2 / Math.tan((fieldOfView * Math.PI) / 360);
    this.list = [];
  }

  /** The person sits at a measured distance once: this takes the camera's own lens into account. */
  calibrate(cm) {
    this.focal = (cm * median(this.list)) / 1.17;
  }

  /** turned: degrees away from the screen in front. An iris seen from the side is narrower by the cosine; further round it is a guess. */
  tick(iris, turned = 0) {
    if (iris > 2 && Math.abs(turned) < 25) this.list.push(iris / Math.cos((turned * Math.PI) / 180));
    if (this.list.length > 45) this.list.shift();
  }

  get cm() {
    return this.list.length < 10 ? null : (this.focal * 1.17) / median(this.list);
  }
}

/**
 * How much of the picture moved between two seconds (0 to 1). Each is the mean of all its pictures: a single one from
 * a cheap camera in a dim room is so noisy that an empty chair seems to fidget. What changes everywhere alike is light.
 */
export function movedShare(now, before, step = 12) {
  if (!now || !before) return 0;
  const change = Array.from(now, (v, i) => v - before[i]);
  const light = median(change);
  const n = change.filter((d) => Math.abs(d - light) > step).length;
  return n > now.length * 0.6 ? 0 : n / now.length;
}

/** Did the light jump just now? The camera evens it out within seconds, so the last few are compared. */
export class Jump {
  constructor() {
    this.list = [];
  }

  tick(luma) {
    this.list.push(luma);
    if (this.list.length > 4) this.list.shift();
    const [low, high] = [Math.min(...this.list), Math.max(...this.list)];
    if (this.list.length < 2 || high - low < 12 || high < low * 1.3) return false;
    this.list = [];
    return true;
  }
}

const COLS = 32, ROWS = 24, SIDE = 8;
const LOW = 14; // below this row of the picture are shoulders, which move when somebody gets up
/** What one side of the picture did since `a`: rows it shifted by, "bare" when a plain wall shows nothing, "no" otherwise. */
function sideShift(a, b, from) {
  // Edges instead of brightness: a wall that gets darker towards the corner looks the same wherever it is.
  const edge = (p, x, y) => [p[(y + 1) * COLS + x] - p[(y - 1) * COLS + x], p[y * COLS + x + 1] - p[y * COLS + x - 1]];
  const alike = (dx, dy) => {
    let ab = 0, aa = 0, bb = 0, n = 0;
    for (let y = Math.max(1, 1 - dy); y < Math.min(LOW, ROWS - 1 - dy); y++) {
      for (let x = Math.max(from, 1, 1 - dx); x < Math.min(from + SIDE, COLS - 1, COLS - 1 - dx); x++) {
        const [u, v] = [edge(a, x, y), edge(b, x + dx, y + dy)];
        ab += u[0] * v[0] + u[1] * v[1];
        aa += u[0] ** 2 + u[1] ** 2;
        bb += v[0] ** 2 + v[1] ** 2;
        n++;
      }
    }
    return { is: ab / Math.sqrt(aa * bb || 1), seen: aa / n };
  };
  const stayed = alike(0, 0);
  if (stayed.seen < 30) return "bare";
  if (stayed.is > 0.75) return "no";
  let best = { is: 0, y: 0 };
  for (let y = -10; y <= 10; y++) for (let x = -2; x <= 2; x++) { // a hinge moves the picture up or down only
    const { is, seen } = alike(x, y);
    if (is > best.is && seen >= 30) best = { is, y };
  }
  return best.is > 0.8 && best.is > stayed.is + 0.25 && Math.abs(best.y) >= 2 ? best.y : "no";
}

/**
 * Did the camera itself move, as when a laptop's screen is tilted? Then the background shifts on the left and on the right;
 * when somebody gets up it stays where it was. Without anything to hold on to in the background the answer is no.
 */
export function shifted(now, before) {
  const [a, b] = [sideShift(before, now, 0), sideShift(before, now, COLS - SIDE)];
  if (a === "no" || b === "no" || (a === "bare" && b === "bare")) return false;
  return a === "bare" || b === "bare" || Math.abs(a - b) <= 2;
}

/** Looks for such a shift about eight times a second, always against the picture from before anything moved. */
export class Pan {
  constructor() {
    this.clear();
  }

  clear() {
    this.steady = this.last = null;
    this.at = -Infinity;
    this.calm = 0;
  }

  tick(now, px) {
    if (now - this.at < 115) return false;
    this.at = now;
    const change = this.last && Array.from(px, (v, i) => v - this.last[i]);
    const light = change && median(change);
    this.calm = change && change.reduce((sum, d) => sum + Math.abs(d - light), 0) / px.length < 3 ? this.calm + 1 : 0;
    this.last = px;
    const found = Boolean(this.steady) && this.calm < 3 && shifted(px, this.steady);
    if (this.calm >= 3 || !this.steady) this.steady = px;
    return found;
  }
}

/**
 * Is somebody sitting there, whether or not the face can be seen? `boxes` are the people found, `width` that of the picture.
 * Tried with one photo of a bent head (2026-12-24), moved, darkened and made grainy 70 times: found 96 times in 100, with the
 * face painted over 89 times, never in the same chair painted empty. Somebody further back in the room is not the one at the desk.
 */
export const SURE = 0.3;
export const seated = (boxes, width) => boxes.some((b) => b.width >= width / 4);

/** Has the person left? A face out of view is not enough: somebody typing is there, whatever the camera sees. */
export class Presence {
  constructor(after = 20000) {
    this.after = after;
    this.since = null;
    this.away = false;
  }

  tick(now, face, input = false) {
    if (face || input) {
      this.since = now;
      this.away = false;
    } else {
      this.since ??= now;
      this.away = now - this.since >= this.after;
    }
    return this.away;
  }
}

/**
 * How light the room is, compared with this person's usual light: "dark", "dim" or "usual".
 * Both numbers are the brightness of the picture at the same fixed exposure (about 30 ms suits a lit room at night);
 * at its own exposure the camera makes up for part of the change. Measured on one Logitech C270 at night:
 * all lamps 46 and 47, some lamps 42, none 4. So dark is certain, and dim only counts when it is well below usual.
 * Daylight was never tried.
 */
export function roomLight(luma, usual) {
  const part = luma / usual;
  return part < 0.35 ? "dark" : part < 0.75 ? "dim" : "usual";
}

/**
 * The room's light, measured in "this screen, all white": the screen shows black, then white, at one fixed exposure.
 * Black alone is the room, white less black is the screen. Measured once, at night: 1.4 with the lamps on, 0.2 without.
 * The second screen stayed on both times and is part of "the room" here, so the lamps-off value is not a dark room:
 * a real calibration has to turn every screen black.
 * The two black readings of one run were 15% apart, so this gives steps, not a scale.
 */
export const roomInScreens = (black, white) => (white > black ? black / (white - black) : NaN);

/** Did the light go out? Works while the camera sets its own exposure, so nothing has to be fixed or calibrated. */
export class Dark {
  constructor() {
    this.list = [];
    this.before = null; // the usual brightness, while it is dark
  }

  tick(now, luma) {
    this.list.push([now, luma]);
    while (now - this.list[0][0] > 15000) this.list.shift();
    const part = (from, to) => median(this.list.filter(([t]) => now - t >= from && now - t < to).map(([, v]) => v));
    const current = part(0, 1500);
    if (this.before === null) {
      const usual = part(4000, 15000);
      if (now - this.list[0][0] > 6000 && current < 45 && current < usual * 0.45) this.before = usual;
    } else if (current > this.before * 0.7) this.before = null; // it brightens a dark picture by itself, but not this far
    return this.before !== null;
  }
}

export const LOOK = {
  settle: 300, // a turned head counts after this long
  glance: 1500, // shorter looks at the other screen change nothing
  stay: 12000, // the stretch looked back on
  most: 0.85, // this much of it on the second screen, and only that one is read
  forget: 20000, // both screens stay in the reading until the second was left alone this long
};

/**
 * Which screens to read: "main", "both" (their average) or "second".
 * Going back and forth keeps "both", so the named activity does not jump with every turn of the head.
 */
export class Screens {
  constructor(main = 0, second = 35, rules = {}) {
    this.rules = { ...LOOK, ...rules };
    this.main = main;
    this.second = second;
    this.border = 0.5; // where the main screen ends: 0 is its middle, 1 the middle of the second. Told by the app
    this.slack = 0.2; // coming back, it begins this much earlier
    this.mode = "main";
    this.side = "main"; // where the head points
    this.turning = null;
    this.arrived = 0;
    this.leftSecond = -Infinity;
    this.trail = []; // [time, side, clearly over there] over the last `stay`
    this.changed = 0;
  }

  /** yaw in degrees, or null when the face is not visible */
  tick(now, yaw) {
    const { settle, glance, stay, most, forget } = this.rules;
    let far = this.trail.at(-1)?.[2] ?? false;
    if (yaw !== null) {
      const at = (yaw - this.main) / (this.second - this.main); // 0 main, 1 second
      const side = at > this.border ? "second" : at < this.border - this.slack ? "main" : this.side;
      far = at > this.border;
      if (side === this.side) this.turning = null;
      else if (this.turning === null) this.turning = now;
      else if (now - this.turning >= settle) {
        if (this.side === "second") this.leftSecond = this.turning;
        this.side = side;
        this.arrived = this.turning;
        this.turning = null;
      }
    }
    this.trail.push([now, this.side, far]);
    while (now - this.trail[0][0] > stay) this.trail.shift();
    const share = this.trail.filter(([, side]) => side === "second").length / this.trail.length;
    const clear = this.trail.filter((t) => t[2]).length / this.trail.length > 0.6; // not merely along the edge between them
    const here = now - this.arrived;
    let mode = this.mode;
    if (this.side === "second" && now - this.trail[0][0] >= stay * 0.9 && share >= most && clear) mode = "second";
    else if (mode === "main" && this.side === "second" && here >= glance) mode = "both";
    else if (mode === "second" && share < most - 0.15) mode = "both";
    else if (mode === "both" && this.side === "main" && now - this.leftSecond >= forget) mode = "main";
    if (mode !== this.mode) this.changed++;
    this.mode = mode;
    return mode;
  }

  /** Shares of the main and the second screen in the reading. */
  get weights() {
    return { main: [1, 0], both: [0.5, 0.5], second: [0, 1] }[this.mode];
  }
}
