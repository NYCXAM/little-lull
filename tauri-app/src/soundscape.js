/**
 * What each theme sounds like during a break: wind, waves, rain, a stream. Nothing is recorded, all of it is made here
 * from noise and a few tones, so there are no files to ship and it never comes round to the same place twice.
 *
 * A scape has a bed, which plays by itself until it is stopped, and now and then something in front of it: a bird,
 * a wave, the knock of the bamboo. Those are planned a few seconds ahead by fill(), so that a late timer costs a bird
 * and not the wind.
 */
const RATE = 24000; // of the noise and the drops: nothing here needs more, and it halves the work

const QUIET = 4e-4; // a drop is not followed any further down than this

const between = (random, a, b) => a + random() * (b - a);

/** Pink noise that runs on into its own beginning. Each ear has its own, which is what makes it wide. */
function noiseLoop(ac, seconds, random) {
  const len = Math.floor(seconds * RATE);
  const seam = Math.floor(RATE * 0.5);
  const buf = ac.createBuffer(2, len, RATE);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    const tail = new Float32Array(seam);
    let [a, b, c] = [0, 0, 0];
    for (let i = 0; i < len + seam; i++) {
      const white = random() * 2 - 1;
      a = 0.99765 * a + white * 0.099046;
      b = 0.963 * b + white * 0.2965164;
      c = 0.57 * c + white * 1.0526913;
      const pink = (a + b + c + white * 0.1848) * 0.16;
      if (i < len) out[i] = pink;
      else tail[i - len] = pink;
    }
    for (let i = 0; i < seam; i++) {
      const x = (i / seam) * (Math.PI / 2);
      out[i] = out[i] * Math.sin(x) + tail[i] * Math.cos(x);
    }
  }
  return buf;
}

/**
 * Many small sounds thrown at random into one loop: bubbles for a stream, drops for rain, dust on a record.
 * What runs over the end goes on at the beginning. `drop()` gives { hz, rise, fade, gain }: a tone that dies away
 * `fade` times a second and climbs by `rise` of its pitch meanwhile; without `hz` it is a tick. `at` is its moment in
 * the loop, for drops that keep a rhythm or come in groups.
 */
function scatterLoop(ac, seconds, count, drop, random) {
  const len = Math.floor(seconds * RATE);
  const buf = ac.createBuffer(2, len, RATE);
  const [left, right] = [buf.getChannelData(0), buf.getChannelData(1)];
  for (let n = 0; n < count; n++) {
    const { hz = 0, rise = 0, fade, gain, at: moment = random() * seconds } = drop(n);
    const from = Math.floor((moment / seconds) * len) % len;
    const side = between(random, 0.15, 0.85);
    const [l, r] = [gain * Math.cos((side * Math.PI) / 2), gain * Math.sin((side * Math.PI) / 2)];
    const last = Math.min(len, Math.ceil((Math.log(gain / QUIET) / fade) * RATE));
    let phase = 0;
    for (let i = 0; i < last; i++) {
      const t = i / RATE;
      const gone = Math.exp(-fade * t);
      phase += (2 * Math.PI * hz * (1 + rise * (1 - gone))) / RATE;
      const x = (hz ? Math.sin(phase) * Math.min(1, t / 0.002) : random() * 2 - 1) * gone;
      const at = (from + i) % len;
      left[at] += x * l;
      right[at] += x * r;
    }
  }
  return buf;
}

/**
 * Water that runs without a pause. Each band { hz, q, rate, level } is a narrow strip of noise that jumps up and down
 * `rate` times a second, each for itself. That unrest is what is heard as gurgling, where even noise is only a hiss.
 */
function flowLoop(ac, seconds, bands, random) {
  const len = Math.floor(seconds * RATE);
  const seam = Math.floor(RATE * 0.25);
  const buf = ac.createBuffer(2, len, RATE);
  const out = buf.getChannelData(0);
  for (const { hz, q, rate, level } of bands) {
    const turn = (2 * Math.PI * hz) / RATE;
    const keep = Math.exp(-turn / (2 * q));
    const [back1, back2] = [2 * keep * Math.cos(turn), -keep * keep];
    const loud = level * Math.sqrt((1 - keep * keep) * 2) * Math.sin(turn); // about the same for any width and pitch
    const hop = Math.floor(RATE / rate);
    let [y1, y2, now, next, step] = [0, 0, random() ** 2.5 * 2, 0, 0];
    for (let i = 0; i < len + seam; i++) {
      if (i % hop === 0) {
        next = random() ** 2.5 * 2;
        step = (next - now) / hop;
      }
      now += step;
      const y = random() * 2 - 1 + back1 * y1 + back2 * y2;
      y2 = y1;
      y1 = y;
      if (i >= len) out[i - len] += y * loud * now * (1 - (i - len) / seam); // runs on into the beginning
      else out[i] += y * loud * now * (i < seam ? i / seam : 1);
    }
  }
  const right = buf.getChannelData(1); // the same water, but never the same moment of it
  const apart = Math.floor(len * 0.37);
  right.set(out.subarray(apart));
  right.set(out.subarray(0, apart), len - apart);
  return buf;
}

/** The room or the valley around a sound: noise that dies away. */
function echo(ac, seconds, random) {
  const len = Math.floor(seconds * ac.sampleRate);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < len; i++) {
      low += 0.35 * (random() * 2 - 1 - low); // far away the high notes go first
      d[i] = low * (1 - i / len) ** 2 * Math.exp((-4 * i) / len);
    }
  }
  const conv = ac.createConvolver();
  conv.buffer = buf;
  return conv;
}

/** The tools a scene is made with. Everything started is remembered, so that all of it can be stopped. */
function kit(ac, out, random) {
  const live = new Map(); // each source that has not ended, and when it does by itself
  let end = Infinity;
  const noise = noiseLoop(ac, 11, random);
  const far = echo(ac, 2.6, random);
  far.connect(out);

  const begin = (src, at, until = Infinity, from = 0) => {
    live.set(src, until);
    src.onended = () => live.delete(src);
    src.start(at, from);
    const last = Math.min(until, end);
    if (last < Infinity) src.stop(last);
  };
  const gain = (value, to) => {
    const g = ac.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  const filter = (type, hz, q, to) => {
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    f.connect(to);
    return f;
  };
  const pan = (side, to) => {
    const p = ac.createStereoPanner();
    p.pan.value = side;
    p.connect(to);
    return p;
  };
  /** Moves a setting up and down for ever. Two of them together do not repeat within a break. */
  const sway = (param, depth, hz) => {
    const osc = ac.createOscillator();
    osc.frequency.value = hz * between(random, 0.85, 1.15);
    osc.connect(gain(depth, param));
    begin(osc, ac.currentTime);
  };
  const loop = (buffer, to) => {
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(to);
    begin(src, ac.currentTime);
  };

  return {
    random,
    stop(at) {
      end = at;
      for (const [src, until] of live) src.stop(Math.min(until, at));
    },
    /** Air: noise around one pitch. `gust` is how far it swells, `drift` how far its pitch wanders with that. */
    air(hz, level, { q = 0.6, gust = 0.5, drift = 0.25, type = "bandpass", pace = 1 } = {}) {
      const g = gain(level, out);
      const f = filter(type, hz, q, g);
      if (gust) {
        sway(g.gain, level * gust * 0.6, 0.061 * pace);
        sway(g.gain, level * gust * 0.4, 0.143 * pace);
        if (drift) sway(f.frequency, hz * drift, 0.061 * pace);
      }
      loop(noise, f);
    },
    scatter(seconds, count, drop, level, cut = 9000) {
      loop(scatterLoop(ac, seconds, count, drop, random), filter("lowpass", cut, 0.5, gain(level, out)));
    },
    flow(seconds, bands, level) {
      loop(flowLoop(ac, seconds, bands, random), gain(level, out));
    },
    /** A tone that never ends, breathing slowly. */
    drone(hz, level, breath = 0.4, side = 0) {
      const g = gain(level, pan(side, out));
      const osc = ac.createOscillator();
      osc.frequency.value = hz;
      osc.connect(g);
      sway(g.gain, level * breath, 0.05);
      begin(osc, ac.currentTime);
    },
    /** One breath of noise: up over `rise` seconds and gone over `fall`, its pitch going from `hz` to `top` and back. */
    breath(at, { hz, top = hz, rise, fall, level, q = 0.5, type = "lowpass", side = 0 }) {
      const g = gain(0, pan(side, out));
      const f = filter(type, hz, q, g);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level, at + rise);
      g.gain.setTargetAtTime(0, at + rise, fall / 4);
      f.frequency.setValueAtTime(hz, at);
      f.frequency.exponentialRampToValueAtTime(top, at + rise);
      f.frequency.setTargetAtTime(hz, at + rise, fall / 3);
      const src = ac.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      src.connect(f);
      begin(src, at, at + rise + fall * 1.5, random() * noise.duration);
    },
    /** A blown note, held for `dur` seconds: a flute, an owl, a horn. `sway` is how far its pitch trembles. */
    blow(at, hz, { dur, attack = 0.06, level, side = 0, wet = 0, sway: depth = 0 }) {
      const p = pan(side, gain(1 - wet * 0.6, out));
      if (wet) p.connect(gain(wet, far));
      const g = gain(0, p);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level, at + attack);
      g.gain.setValueAtTime(level, at + Math.max(attack, dur));
      g.gain.setTargetAtTime(0, at + Math.max(attack, dur), 0.06 + attack / 3);
      const end = at + Math.max(attack, dur) + 0.4 + attack * 2;
      for (const [n, part] of [[1, 1], [2, 0.14], [3, 0.05]]) {
        const osc = ac.createOscillator();
        osc.frequency.value = hz * n;
        osc.connect(gain(part, g));
        if (depth) {
          const wave = ac.createOscillator();
          wave.frequency.value = 5.2;
          wave.connect(gain(hz * n * depth, osc.frequency));
          begin(wave, at, end);
        }
        begin(osc, at, end);
      }
    },
    /** One tone. `to` is the pitch it slides to, `wet` how much of it comes back from around. */
    tone(at, hz, { to = hz, dur, level, attack = 0.01, type = "sine", side = 0, wet = 0 }) {
      const p = pan(side, gain(1 - wet * 0.6, out));
      if (wet) p.connect(gain(wet, far));
      const g = gain(0, p);
      const osc = ac.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, at);
      if (to !== hz) osc.frequency.exponentialRampToValueAtTime(to, at + dur);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level, at + attack);
      g.gain.setTargetAtTime(0, at + attack, dur / 5);
      osc.connect(g);
      begin(osc, at, at + attack + dur * 1.4);
    },
  };
}

// ---- What the scenes share. An event is { every: [least, most] seconds, first, play(at) } ----

/** Three birds, each with its own place and its own short song that it keeps to. */
const birds = (k, level = 1) => {
  const { random } = k;
  const flock = [-0.7, 0.1, 0.75].map((side, i) => {
    const base = [2350, 3100, 3900][i] * between(random, 0.92, 1.08);
    let after = 0;
    const song = Array.from({ length: 3 + Math.floor(random() * 3) }, () => {
      const hz = base * [0.84, 1, 1.12, 1.26][Math.floor(random() * 4)];
      const note = { after, hz, to: hz * (random() < 0.5 ? 1.18 : 0.82), dur: between(random, 0.09, 0.2) };
      after += note.dur + between(random, 0.04, 0.12);
      return note;
    });
    return { side, song, long: after };
  });
  return { every: [2.8, 6.5], first: 1.2, play(at) {
    const { side, song, long } = flock[Math.floor(random() * 3)];
    const loud = between(random, 0.06, 0.13) * level;
    for (let n = 0, times = random() < 0.4 ? 2 : 1; n < times; n++) song.forEach(({ after, hz, to, dur }) => k.tone(at + n * (long + 0.35) + after, hz, { to, dur, attack: 0.025, level: loud, side, wet: 0.6 }));
  } };
};

const crickets = (k, level = 1) => {
  const { random } = k;
  return { every: [1.6, 3.4], first: 1, play(at) {
    const [side, hz] = random() < 0.6 ? [-0.6, 4150] : [0.65, 4600];
    const chirps = 2 + Math.floor(random() * 3);
    for (let c = 0; c < chirps; c++) for (let i = 0; i < 4; i++) k.tone(at + c * 0.34 + i * 0.043, hz, { dur: 0.05, attack: 0.012, level: 0.03 * level, side, wet: 0.3 });
  } };
};

/** Birds by day and crickets by night, the way the landscape has it. */
const voices = (k, night, level) => (night ? crickets(k, level) : birds(k, level));

/*
 * Water. No two themes share one, and none of them is a swell of noise: every few seconds that sounds like something
 * rushing past. Each sets up its own bed, if it has one, and returns its events.
 */
const WATER = {
  /** The lake under a wooden pier: slow, low and hollow. */
  pier(k) {
    const { random } = k;
    k.flow(11, [{ hz: 230, q: 3, rate: 3.5, level: 1 }, { hz: 390, q: 3, rate: 5, level: 0.6 }], 0.006);
    return [{ every: [2.2, 4.6], first: 0.8, play(at) {
      const side = between(random, -0.2, 0.6);
      for (let i = 0, n = 1 + Math.floor(random() * 3); i < n; i++) {
        const hz = between(random, 165, 260);
        const when = at + i * between(random, 0.3, 0.55);
        k.tone(when, hz, { to: hz * 1.45, dur: 0.24, attack: 0.045, level: 0.13 * 0.65 ** i, side, wet: 0.45 });
        k.tone(when + 0.05, hz * 2.1, { to: hz * 3.2, dur: 0.12, attack: 0.02, level: 0.035 * 0.65 ** i, side, wet: 0.45 });
      }
    } }];
  },
  /** Ripples running along a stone bank: small, high and light, a handful at a time. */
  ripples(k) {
    const { random } = k;
    const groups = Array.from({ length: 6 }, (_, i) => [i * 2.3 + between(random, 0, 0.7), between(random, 0.9, 1.7), between(random, 0.5, 1)]);
    k.flow(9, [{ hz: 640, q: 2.5, rate: 4, level: 0.8 }, { hz: 1050, q: 2.5, rate: 6, level: 1 }, { hz: 1700, q: 2.5, rate: 8, level: 0.7 }], 0.004);
    k.scatter(14, 210, (n) => {
      const [from, long, loud] = groups[n % 6];
      const x = (random() + random()) / 2; // most of them in the middle of the group
      return { at: from + x * long, hz: between(random, 1000, 2600) * (1.15 - 0.3 * x), rise: 0.22, fade: between(random, 60, 130), gain: 0.16 * loud * random() ** 1.5 };
    }, 0.5, 6000);
    return [];
  },
  /** An oar: it goes in with a gulp, and drips more and more slowly once it is out. */
  oar(k) {
    const { random } = k;
    return [{ every: [5.4, 6.6], first: 1, play(at) {
      for (let i = 0; i < 5; i++) k.tone(at + i * 0.075, 250 + i * 14, { to: 290 + i * 14, dur: 0.06, attack: 0.012, level: 0.03, type: "triangle", side: 0.35, wet: 0.2 }); // in its socket
      [[0.5, 210, 0.2], [0.68, 290, 0.13], [0.8, 250, 0.09], [0.95, 380, 0.06]].forEach(([after, hz, level]) => {
        const deep = hz * between(random, 0.9, 1.1);
        k.tone(at + after, deep, { to: deep * 1.9, dur: 0.17, attack: 0.02, level, side: 0.35, wet: 0.2 });
      });
      for (let i = 0, t = at + 2; i < 6; i++, t += 0.16 + i * 0.07) k.tone(t, between(random, 950, 1250), { to: 1500, dur: 0.07, attack: 0.003, level: 0.08 * 0.85 ** i, side: 0.4, wet: 0.5 });
    } }];
  },
  /** A brook over stones: quick, bright, never the same and never still. */
  brook(k) {
    const stones = [[380, 9, 0.9], [560, 11, 1], [820, 13, 0.9], [1200, 15, 0.7], [1750, 17, 0.5], [2600, 20, 0.3]];
    k.flow(9, stones.map(([hz, rate, level]) => ({ hz, q: 3, rate, level })), 0.0065);
    k.scatter(11, 200, () => {
      const hz = 600 * 4 ** k.random();
      return { hz, rise: between(k.random, 0.1, 0.4), fade: 0.05 * hz, gain: 0.12 * k.random() ** 2 };
    }, 0.5);
    return [];
  },
  /** A thick spout falling into a deep pool, and bubbles that come up from the ground. */
  spring(k) {
    const { random } = k;
    k.flow(13, [{ hz: 175, q: 3, rate: 5, level: 1 }, { hz: 290, q: 4, rate: 7, level: 1 }, { hz: 470, q: 5, rate: 8, level: 0.5 }], 0.009);
    return [{ every: [4, 8], first: 2, play(at) {
      const [side, base] = [between(random, -0.6, 0.6), between(random, 150, 200)];
      for (let i = 0, t = at, n = 4 + Math.floor(random() * 4); i < n; i++, t += 0.19 - i * 0.015) k.tone(t, base * (1 + i * 0.09), { to: base * (1.7 + i * 0.12), dur: 0.15, attack: 0.02, level: between(random, 0.08, 0.14), side, wet: 0.35 });
    } }];
  },
  /** A thread of water out of a bamboo pipe: drop after drop into a stone basin that rings a little. */
  thread(k) {
    const { random } = k;
    const ring = [880, 1174.7, 1318.5, 1760];
    k.scatter(12.6, 84, (n) => ({ at: n * 0.15 + between(random, 0, 0.035), hz: ring[Math.floor(random() ** 1.5 * 4)] * between(random, 0.94, 1.06), rise: 0.08, fade: between(random, 40, 75), gain: between(random, 0.03, 0.1) }), 0.4);
    return [];
  },
  /** Rain: dry taps on the pane, the tin of the sill, and the hollow pipe of the gutter. */
  rain(k) {
    const { random } = k;
    k.air(1500, 0.016, { type: "highpass", gust: 0.4 });
    k.scatter(13, 520, () => ({ fade: between(random, 260, 900), gain: 0.3 * random() ** 2.4 }), 0.42, 4200);
    let beat = 0;
    return [{ every: [0.3, 1], first: 0.4, play(at) {
      const [hz, level, side] = [between(random, 1000, 1500), between(random, 0.03, 0.09), between(random, -0.7, 0.7)];
      k.tone(at, hz, { to: hz * 0.7, dur: 0.05, attack: 0.001, level, type: "triangle", side, wet: 0.25 });
      k.tone(at, hz * 2.76, { dur: 0.09, attack: 0.001, level: level * 0.25, side, wet: 0.25 });
    } },
    { every: [1.55, 1.75], first: 1, play: (at) => beat++ % 9 < 6 && k.tone(at, 262, { to: 233, dur: 0.2, attack: 0.008, level: 0.07, side: 0.55, wet: 0.5 }) }];
  },
  /** The open sea from far away: a low roll without spray, and before one is gone the next is on its way. */
  sea(k) {
    const { random } = k;
    k.air(150, 0.07, { type: "lowpass", gust: 0.4 });
    return [{ every: [8.5, 12], first: 0.2, play(at) {
      const [side, big] = [between(random, -0.4, 0.4), between(random, 0.7, 1)];
      k.breath(at, { type: "bandpass", hz: 120, top: 230, q: 0.6, rise: between(random, 3.4, 4.6), fall: 7, level: 0.7 * big, side });
      k.breath(at + 3, { type: "bandpass", hz: 200, top: 420, q: 0.6, rise: 2, fall: 6, level: 0.16 * big, side: -side }); // it breaks, out there
    } }];
  },
};

/** A plucked silk string, sliding up into its note. */
const pluck = (k, at, hz, level, side = 0, wet = 0.45) =>
  [[1, 1, 2.6], [2, 0.42, 1.7], [3, 0.2, 1.1], [4, 0.1, 0.7]].forEach(([n, part, dur]) => k.tone(at, hz * n, { dur, attack: 0.004, level: level * part, side, wet }));

/** A phrase of a few neighbouring notes out of a scale, now and then. */
const phrase = (k, scale, { every, first, notes, gap, play }) => ({ every, first, play(at) {
  const { random } = k;
  let step = Math.floor(random() * scale.length);
  for (let i = 0, n = Math.round(between(random, ...notes)); i < n; i++) {
    play(at, scale[step], i === n - 1);
    at += gap * [1, 1, 0.5, 1.5][Math.floor(random() * 4)];
    step = Math.max(0, Math.min(scale.length - 1, step + [-2, -1, -1, 1, 1, 2][Math.floor(random() * 6)]));
  }
} });

/** Wood on wood: a short hollow note. */
const knock = (k, at, hz, level, side = 0, wet = 0.7) => {
  k.tone(at, hz, { to: hz * 0.88, dur: 0.18, attack: 0.002, level, type: "triangle", side, wet });
  k.tone(at, hz * 2.63, { to: hz * 2.3, dur: 0.05, attack: 0.001, level: level * 0.3, side, wet });
};

/**
 * One for each theme. make() sets up the bed and returns what happens in front of it. The bed stays far behind, some
 * 15 decibels: it is there to fill the quiet, and the theme is told by what stands before it. `level` brings the
 * themes to the same loudness.
 */
export const SCAPES = [
  { // the pines and the lake
    name: "松林的风、湖水和布谷鸟",
    level: 1.8,
    make(k, night) {
      k.air(700, 0.045, { gust: 0.4, drift: 0 });
      return [...WATER.pier(k), voices(k, night, 0.8),
        { every: [11, 18], first: 3, play(at) {
          const side = between(k.random, -0.5, 0.5);
          if (night) [[0, 0.5], [0.85, 0.16], [1.12, 0.16], [1.4, 0.7]].forEach(([after, dur]) => k.blow(at + after, 349, { dur, level: 0.09, side, wet: 0.7 })); // an owl
          else for (let i = 0; i < 3; i++) for (const [after, hz, dur] of [[0, 659, 0.2], [0.36, 523, 0.34]]) k.blow(at + i * 1.35 + after, hz, { dur, level: 0.09, side, wet: 0.7 }); // a cuckoo
        } }];
    },
  },
  { // wind over the sand, the bells of a caravan far away, and the burner of a balloon
    name: "一阵阵风沙和远处的驼铃",
    level: 2.15,
    make(k) {
      const { random } = k;
      k.air(320, 0.05, { gust: 0.6 });
      return [{ every: [8, 12], first: 0.5, play: (at) => k.breath(at, { type: "bandpass", hz: 230, top: between(random, 360, 460), rise: between(random, 3.2, 4.4), fall: 5.5, level: between(random, 0.2, 0.32), side: between(random, -0.5, 0.5) }) },
        { every: [7, 12], first: 2.5, play(at) {
          const side = between(random, -0.5, 0.5);
          for (let i = 0, n = 3 + Math.floor(random() * 3); i < n; i++) [[1, 0.075, 1.6], [2.32, 0.04, 0.9], [3.85, 0.018, 0.5]].forEach(([ratio, level, dur]) =>
            k.tone(at + i * 0.82 + random() * 0.06, (i % 2 ? 554 : 622) * ratio, { dur, attack: 0.004, level: level * (1 - i * 0.12), side, wet: 0.6 }));
        } },
        { every: [22, 34], first: 11, play: (at) => k.breath(at, { hz: 220, top: 700, rise: 0.4, fall: 2, level: 0.22, side: between(random, -0.5, 0.5) }) }];
    },
  },
  { // waves, and the horn of the lighthouse
    name: "远处低沉的海浪和灯塔的雾笛",
    level: 1.05,
    make(k) {
      return [...WATER.sea(k),
      { every: [24, 34], first: 7, play: (at) => [[174.6, 0.08], [261.6, 0.025]].forEach(([hz, level]) => k.blow(at, hz, { dur: 2.4, attack: 0.5, level, side: -0.4, wet: 0.85 })) }];
    },
  },
  { // a record turning: slow chords and a few notes over them
    name: "黑胶唱片里的慢钢琴",
    level: 2.4,
    make(k) {
      const { random } = k;
      k.air(130, 0.04, { type: "lowpass", gust: 0.3, pace: 9 }); // the turntable
      k.scatter(12.6, 60, () => ({ fade: between(random, 900, 2600), gain: 0.4 * random() ** 4 + 0.02 }), 0.3, 5200);
      const chords = [[174.61, 261.63, 329.63, 440], [164.81, 246.94, 293.66, 392], [146.83, 261.63, 349.23, 440], [130.81, 246.94, 329.63, 392]];
      const over = [[523.25, 659.26, 783.99], [493.88, 587.33, 783.99], [523.25, 587.33, 698.46], [493.88, 659.26, 783.99]];
      const key = (at, hz, level, dur, side) => [[1, 1, 1], [2, 0.28, 0.5], [3, 0.08, 0.3]].forEach(([n, part, last]) => k.tone(at, hz * n, { dur: dur * last, attack: 0.008, level: level * part, side, wet: 0.35 }));
      let n = 0;
      return [{ every: [6.4, 6.8], first: 0.6, play(at) {
        const [chord, notes] = [chords[n % 4], over[n++ % 4]];
        chord.forEach((hz, i) => key(at + i * between(random, 0.05, 0.12), hz, 0.05, 6, (i - 1.5) * 0.25));
        for (let i = 0, t = at + 1.6, many = 2 + Math.floor(random() * 3); i < many; i++, t += [0.8, 0.8, 1.2][Math.floor(random() * 3)]) key(t, notes[Math.floor(random() * 3)], 0.04, 3, 0.3);
      } }];
    },
  },
  { // West Lake: water, the evening bell from across it, and somebody playing a zither
    name: "湖水、远处的钟声和古筝",
    level: 1.95,
    make(k, night) {
      k.air(420, 0.03, { gust: 0.4, drift: 0 });
      const bell = [[1, 0.13, 9], [1.19, 0.06, 7], [1.51, 0.045, 5], [2.02, 0.06, 4], [2.74, 0.025, 2.5]];
      return [...WATER.ripples(k), voices(k, night, 0.6),
        phrase(k, [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26], { every: [10, 16], first: 2, notes: [3, 6], gap: 0.62, play: (at, hz) => pluck(k, at, hz, 0.075, -0.35, 0.6) }),
        { every: [25, 36], first: 8, play: (at) => bell.forEach(([ratio, level, dur]) => k.tone(at, 164.8 * ratio, { dur, attack: 0.03, level, side: 0.35, wet: 0.6 })) }];
    },
  },
  { // a stream between the tea hills, and tea poured into a cup
    name: "山间的溪水、鸟鸣和倒茶声",
    level: 2.5,
    make(k, night) {
      const { random } = k;
      k.air(700, 0.02, { gust: 0.3, pace: 2 });
      return [...WATER.brook(k), voices(k, night, 0.9), { every: [19, 28], first: 5, play(at) {
        for (let i = 0; i < 44; i++) { // the fuller the cup, the higher it sounds
          const hz = (620 + i * 15) * between(random, 0.85, 1.2);
          k.tone(at + i * 0.062 + random() * 0.04, hz, { to: hz * 1.25, dur: 0.06, attack: 0.005, level: between(random, 0.03, 0.08), side: 0.3, wet: 0.2 });
        }
        [[2093, 0.05, 0.7], [5274, 0.015, 0.3]].forEach(([hz, level, dur]) => k.tone(at + 3.3, hz, { dur, attack: 0.002, level, side: 0.3, wet: 0.4 })); // set down
      } }];
    },
  },
  { // rain on the window: single drops near by, the shower far behind, thunder a long way off
    name: "雨点打在窗上和远处的闷雷",
    level: 3.6,
    make(k) {
      const { random } = k;
      return [...WATER.rain(k),
      { every: [24, 38], first: 9, play(at) {
        k.breath(at, { hz: 110, top: 240, rise: 0.9, fall: 3.5, level: 0.2, side: -0.3 });
        k.breath(at + 1.5, { hz: 100, top: 190, rise: 0.7, fall: 4, level: 0.14, side: 0.2 });
      } }];
    },
  },
  { // a hot spring in the snow: water running into the pool, a wooden pail set down, the wind outside
    name: "泉水流进池子和木桶的轻响",
    level: 3.4,
    make(k) {
      const { random } = k;
      k.air(230, 0.02, { type: "lowpass", gust: 0.6, drift: 0 });
      return [...WATER.spring(k),
        { every: [14, 22], first: 5, play(at) {
          const side = between(random, -0.4, 0.4);
          knock(k, at, 392, 0.24, side, 0.95);
          if (random() < 0.5) knock(k, at + 0.42, 440, 0.1, side, 0.95);
        } }];
    },
  },
  { // a thin run of water, drops in a buried jar, and the bamboo that fills, tips and knocks
    name: "细细的流水、水琴和惊鹿",
    level: 4,
    make(k) {
      const { random } = k;
      k.air(2600, 0.012, { gust: 0.9, drift: 0 }); // leaves
      return [...WATER.thread(k),
        phrase(k, [1046.5, 1108.73, 1396.91, 1567.98, 1661.22, 2093], { every: [4.5, 8], first: 1.2, notes: [1, 4], gap: 0.55, play: (at, hz) => k.tone(at, hz, { dur: 1.5, attack: 0.003, level: 0.045, side: -0.4, wet: 0.9 }) }),
        { every: [12, 17], first: 5, play(at) {
          for (let i = 0; i < 9; i++) k.tone(at - 0.85 + i * 0.07, 1318.5 * between(random, 0.7, 1.05), { dur: 0.09, attack: 0.003, level: 0.05, side: 0.25, wet: 0.3 }); // the water pours out
          knock(k, at, 430, 0.3, 0.25);
          knock(k, at + 0.21, 425, 0.08, 0.25); // and bounces once
        } }];
    },
  },
  { // the cabin: a chord that hangs in the air, signals from far away
    name: "缓慢漂浮的和声和远方的信号",
    level: 2,
    make(k) {
      const { random } = k;
      k.air(210, 0.015, { type: "lowpass", gust: 0.2 });
      [[123.5, 0.006, 0.3], [164.8, 0.006, -0.4], [165.1, 0.006, 0.4], [247.4, 0.005, 0.1]].forEach(([hz, level, side]) => k.drone(hz, level, 0.6, side));
      const pads = [[329.63, 493.88, 739.99], [293.66, 440, 659.26], [246.94, 369.99, 587.33], [277.18, 415.3, 659.26]];
      let n = 0;
      return [{ every: [7.5, 9.5], first: 0.8, play: (at) => pads[n++ % 4].forEach((hz, i) => k.blow(at + i * 0.5, hz, { dur: 5, attack: 2.2, level: 0.05 / (1 + i * 0.4), side: (i - 1) * 0.5, wet: 0.6 })) },
        { every: [9, 16], first: 4, play(at) {
          const side = between(random, -0.8, 0.8);
          for (let i = 0, many = 2 + Math.floor(random() * 3); i < many; i++) k.tone(at + i * 0.17, [1318.5, 1760, 1975.5][Math.floor(random() * 3)], { dur: 0.13, attack: 0.012, level: 0.035, side, wet: 0.8 });
        } }];
    },
  },
  { // in the boat: the oar creaks, pushes and drips, and a flute is heard across the water
    name: "摇橹、水滴和远处的竹笛",
    level: 2.1,
    make(k, night) {
      k.air(400, 0.025, { gust: 0.4, drift: 0 });
      const flute = phrase(k, [440, 493.88, 554.37, 659.26, 739.99, 880], { every: [13, 20], first: 3.5, notes: [3, 6], gap: 0.8, play: (at, hz, last) => k.blow(at, hz, { dur: last ? 1.8 : 0.6, attack: 0.09, level: 0.05, side: -0.5, wet: 0.8, sway: 0.006 }) });
      return [...WATER.oar(k), voices(k, night, 0.6), flute];
    },
  },
  { // in the sleeping car: the wheels rolling over the joints, a tea glass in its holder, a whistle far ahead, a crossing going by
    name: "车轮过铁轨、汽笛和茶杯的轻响",
    level: 3.7,
    make(k) {
      const { random } = k;
      k.air(130, 0.05, { type: "lowpass", gust: 0.3, pace: 2 }); // the floor
      k.air(420, 0.014, { gust: 0.4 }); // the air along the carriage
      // Felt through the bed more than heard: it swells and rolls away. Anything quicker or higher is a knock on the door
      const wheel = (at, level, side) => {
        k.breath(at, { hz: 150, top: 400, rise: 0.09, fall: 0.62, level: 0.3 * level, side });
        k.tone(at, 98, { to: 74, dur: 0.6, attack: 0.06, level: 0.055 * level, side });
        k.tone(at, 165, { to: 131, dur: 0.5, attack: 0.07, level: 0.085 * level, side }); // for speakers that do not reach down there
      };
      return [
        { every: [4.4, 4.4], first: 0.4, play(at) { // two axles of one bogie, then the two of the next
          const soft = between(random, 0.82, 1);
          [[0, 1, -0.15], [0.36, 0.8, -0.15], [1.5, 0.74, 0.2], [1.86, 0.58, 0.2]].forEach(([after, level, side]) => wheel(at + after, level * soft, side));
        } },
        { every: [8, 15], first: 3, play(at) { // the glass trembles
          const hz = between(random, 2300, 2700);
          for (let i = 0; i < 4; i++) k.tone(at + i * between(random, 0.09, 0.14), hz * (i % 2 ? 1.06 : 1), { dur: 0.35, attack: 0.004, level: 0.018 * 0.75 ** i, side: 0.4, wet: 0.3 });
        } },
        { every: [30, 46], first: 9, play(at) { // a long call and a short one from the other end of the valley
          for (const [after, dur] of [[0, 2.2], [3.3, 1.1]])
            [233.08, 277.18, 349.23, 392].forEach((hz, i) => k.blow(at + after, hz, { dur, attack: 0.55, level: 0.016 - i * 0.003, side: -0.35, wet: 1, sway: 0.002 }));
        } },
        { every: [38, 56], first: 19, play(at) { // the bell of a crossing comes, passes and is gone, a little lower
          for (let i = 0; i < 12; i++) {
            const near = Math.sin(((i + 1) / 13) * Math.PI) ** 2;
            const hz = (i % 2 ? 698.46 : 830.61) * (1.02 - 0.05 / (1 + Math.exp(6 - i)));
            [[1, 1, 0.6], [2.76, 0.25, 0.25]].forEach(([n, part, dur]) => k.tone(at + i * 0.46, hz * n, { dur, attack: 0.004, level: 0.03 * near * part, side: 0.8 - i * 0.14, wet: 0.5 }));
          }
        } },
      ];
    },
  },
];

/**
 * Starts the sound of a theme into `out`. fill(until) plans what happens before that moment of the audio clock;
 * stop(at) ends everything there and may be moved for as long as it has not come.
 */
export function startScape(ac, out, theme, { night = false, random = Math.random } = {}) {
  const scape = SCAPES[theme];
  const bus = ac.createGain();
  bus.gain.value = scape.level;
  bus.connect(out);
  const k = kit(ac, bus, random);
  const born = ac.currentTime;
  const events = scape.make(k, night).map((e) => ({ ...e, next: born + e.first + random() }));
  return {
    fill(until) {
      for (const e of events) {
        e.next = Math.max(e.next, ac.currentTime + 1); // after a gap things go on, they do not catch up
        for (; e.next < until; e.next += between(random, ...e.every)) e.play(e.next);
      }
    },
    stop: k.stop,
  };
}
