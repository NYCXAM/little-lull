/**
 * What a camera could tell about the eyes, worked out from a few numbers per picture:
 * how closed the lids are (0 to 1), how wide an iris is in pixels, how far the head is turned, how bright the picture is.
 * No picture reaches this file and none is kept. Times are in milliseconds.
 */

export const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : NaN;
};

/** Counts blinks. Lids that stay shut are resting eyes; narrowed eyes are the person's normal, so it adapts. */
export class Blinks {
  constructor() {
    this.recent = []; // what the lids usually look like
    this.shut = 0;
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
      return false;
    }
    this.seen += step;
    if (this.recent.length < 20) return this.recent.push(closed) < 0; // first learn how open these eyes usually are
    const usual = median(this.recent);
    // Measured on a real face: open lids read 0.15 to 0.3, a full blink only 0.55 to 0.7.
    const down = usual + 0.24;
    const up = usual + 0.15;
    let blinked = false;
    if (!this.shut && closed > down) this.shut = now;
    else if (this.shut && closed < up) {
      const took = now - this.shut;
      blinked = took <= 700;
      if (blinked) this.times.push(now);
      this.shut = 0;
    }
    const long = this.shut && now - this.shut > 1500;
    this.resting = Boolean(long) && closed > 0.5;
    if (long && !this.resting) { // half open for this long: looking down or squinting, so learn again
      this.recent = [];
      this.shut = 0;
    }
    if (!this.shut) {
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

  /** turned: degrees away from the screen in front. A turned head narrows the iris and would read as further away. */
  tick(iris, turned = 0) {
    if (iris > 2 && Math.abs(turned) < 10) this.list.push(iris);
    if (this.list.length > 45) this.list.shift();
  }

  get cm() {
    return this.list.length < 10 ? null : (this.focal * 1.17) / median(this.list);
  }
}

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
 * Did the light go out? A webcam cannot say how bright a room is: on a Logitech C270 the picture moved between
 * 50 and 100 with the lamp on all the time, the reported exposure never changed, and asking for a fixed one could
 * not be seen to work. A lamp going out still stands out, so only that is looked for.
 */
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
    this.mode = "main";
    this.side = "main"; // where the head points
    this.turning = null;
    this.arrived = 0;
    this.leftSecond = -Infinity;
    this.trail = []; // [time, side] over the last `stay`
    this.changed = 0;
  }

  /** yaw in degrees, or null when the face is not visible */
  tick(now, yaw) {
    const { settle, glance, stay, most, forget } = this.rules;
    if (yaw !== null) {
      const at = (yaw - this.main) / (this.second - this.main); // 0 main, 1 second
      const side = at > 0.5 ? "second" : at < 0.3 ? "main" : this.side;
      if (side === this.side) this.turning = null;
      else if (this.turning === null) this.turning = now;
      else if (now - this.turning >= settle) {
        if (this.side === "second") this.leftSecond = this.turning;
        this.side = side;
        this.arrived = this.turning;
        this.turning = null;
      }
    }
    this.trail.push([now, this.side]);
    while (now - this.trail[0][0] > stay) this.trail.shift();
    const share = this.trail.filter(([, side]) => side === "second").length / this.trail.length;
    const here = now - this.arrived;
    let mode = this.mode;
    if (this.side === "second" && now - this.trail[0][0] >= stay * 0.9 && share >= most) mode = "second";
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
