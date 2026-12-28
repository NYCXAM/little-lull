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
 * `fade` times a second and climbs by `rise` of its pitch meanwhile; without `hz` it is a tick.
 */
function scatterLoop(ac, seconds, count, drop, random) {
  const len = Math.floor(seconds * RATE);
  const buf = ac.createBuffer(2, len, RATE);
  const [left, right] = [buf.getChannelData(0), buf.getChannelData(1)];
  for (let n = 0; n < count; n++) {
    const { hz = 0, rise = 0, fade, gain } = drop();
    const from = Math.floor(random() * len);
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
  const live = new Set();
  const noise = noiseLoop(ac, 11, random);
  const far = echo(ac, 2.6, random);
  far.connect(out);

  const begin = (src, at, until, from = 0) => {
    live.add(src);
    src.onended = () => live.delete(src);
    src.start(at, from);
    if (until) src.stop(until);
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
    live,
    random,
    /** Air: noise around one pitch. `gust` is how far it swells, `drift` how far its pitch wanders with that. */
    air(hz, level, { q = 0.6, gust = 0.5, drift = 0.25, type = "bandpass", pace = 1 } = {}) {
      const g = gain(level, out);
      const f = filter(type, hz, q, g);
      if (gust) {
        sway(g.gain, level * gust * 0.6, 0.061 * pace);
        sway(g.gain, level * gust * 0.4, 0.143 * pace);
        sway(f.frequency, hz * drift, 0.061 * pace);
      }
      loop(noise, f);
    },
    scatter(seconds, count, drop, level, cut = 9000) {
      loop(scatterLoop(ac, seconds, count, drop, random), filter("lowpass", cut, 0.5, gain(level, out)));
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

/** Birds by day and crickets by night, the way the landscape has it. */
const voices = (k, night, level = 1) => {
  const { random, tone } = k;
  if (night) {
    return { every: [2.6, 5.5], first: 2, play(at) {
      const [side, hz] = [between(random, -0.8, 0.8), between(random, 3900, 4500)];
      const chirps = 2 + Math.floor(random() * 3);
      for (let c = 0; c < chirps; c++) for (let i = 0; i < 4; i++) tone(at + c * 0.34 + i * 0.043, hz, { dur: 0.05, attack: 0.012, level: 0.035 * level, side, wet: 0.3 });
    } };
  }
  return { every: [4.5, 11], first: 3, play(at) {
    const [side, base] = [between(random, -0.85, 0.85), between(random, 2300, 3600)];
    const notes = 2 + Math.floor(random() * 4);
    for (let i = 0; i < notes; i++) {
      const hz = base * between(random, 0.88, 1.2);
      tone(at + i * between(random, 0.15, 0.2), hz, { to: hz * (random() < 0.6 ? 1.22 : 0.8), dur: between(random, 0.07, 0.15), attack: 0.02, level: between(random, 0.06, 0.11) * level, side, wet: 0.7 });
    }
  } };
};

/** Water against a bank or a boat: a soft push and a few bubbles after it. */
const lapping = (k, every, level = 1) => ({ every, first: 0.6, play(at) {
  const { random } = k;
  const side = between(random, -0.6, 0.6);
  k.breath(at, { hz: 260, top: between(random, 600, 950), rise: between(random, 0.25, 0.5), fall: between(random, 0.7, 1.3), level: between(random, 0.22, 0.4) * level, side });
  for (let i = 0, n = Math.floor(random() * 4); i < n; i++) {
    const hz = between(random, 380, 820);
    k.tone(at + between(random, 0.3, 1), hz, { to: hz * 1.5, dur: 0.07, attack: 0.006, level: between(random, 0.04, 0.09) * level, side, wet: 0.2 });
  }
} });

/** A bubble in running water: the smaller it is, the higher it sounds and the sooner it is gone. */
const bubble = (random, low, high) => () => {
  const hz = low * (high / low) ** random();
  return { hz, rise: between(random, 0.05, 0.5), fade: 0.043 * hz + 0.0014 * hz ** 1.5, gain: 0.2 * random() ** 2.5 * (low / hz) ** 0.4 };
};

/**
 * One for each theme. make() sets up the bed and returns what happens in front of it; `level` brings them all to the
 * same loudness, measured over a minute, halfway between big speakers and those of a laptop.
 */
export const SCAPES = [
  { // the pines and the lake
    name: "松林的风和湖水",
    level: 0.91,
    make(k, night) {
      k.air(480, 0.5, { gust: 0.7 });
      k.air(2300, 0.12, { gust: 0.9, q: 0.8 }); // the needles
      return [lapping(k, [2.6, 5], 0.7), voices(k, night)];
    },
  },
  { // wind over the sand, and the burner of a balloon now and then
    name: "吹过沙谷的风",
    level: 0.68,
    make(k) {
      k.air(260, 0.8, { gust: 0.8, drift: 0.35 });
      k.air(620, 0.22, { q: 5, gust: 0.95, drift: 0.3, pace: 1.3 });
      k.air(4200, 0.07, { type: "highpass", gust: 0.95 }); // the sand itself
      return [{ every: [17, 28], first: 8, play: (at) => k.breath(at, { hz: 220, top: 700, rise: 0.5, fall: 2.4, level: 0.5, side: between(k.random, -0.5, 0.5) }) }];
    },
  },
  { // waves
    name: "一阵阵海浪",
    level: 1,
    make(k) {
      k.air(240, 0.35, { type: "lowpass", gust: 0.4 });
      return [{ every: [6.5, 9.5], first: 0.2, play(at) {
        const side = between(k.random, -0.35, 0.35);
        const [rise, big] = [between(k.random, 2.2, 3.2), between(k.random, 0.75, 1.1)];
        k.breath(at, { hz: 220, top: 1500, rise, fall: 5.5, level: 0.8 * big, side });
        k.breath(at + rise * 0.8, { type: "highpass", hz: 3400, top: 2400, rise: 0.7, fall: 4.5, level: 0.13 * big, side: -side }); // the foam runs back
      } }];
    },
  },
  { // a record turning, with slow chords
    name: "唱片的沙沙声和慢和弦",
    level: 3.4,
    make(k) {
      const { random } = k;
      k.air(1800, 0.035, { gust: 0 });
      k.air(130, 0.1, { type: "lowpass", gust: 0.3, pace: 9 }); // the turntable
      k.scatter(12.6, 95, () => ({ fade: between(random, 900, 2600), gain: 0.5 * random() ** 4 + 0.02 }), 0.6, 5200);
      const chords = [[174.61, 261.63, 329.63, 440], [164.81, 246.94, 293.66, 392], [146.83, 261.63, 349.23, 440], [130.81, 246.94, 329.63, 392]];
      let n = 0;
      return [{ every: [6.4, 7.2], first: 1, play(at) {
        chords[n++ % chords.length].forEach((hz, i) => {
          const start = at + i * between(random, 0.05, 0.12);
          k.tone(start, hz, { dur: 7, attack: 0.05, level: 0.075, side: (i - 1.5) * 0.25, wet: 0.35 });
          k.tone(start, hz * 2, { dur: 3, attack: 0.03, level: 0.022, side: (i - 1.5) * 0.25, wet: 0.35 });
        });
      } }];
    },
  },
  { // West Lake: water, a breeze, and the evening bell from across it
    name: "湖水、微风和远处的钟声",
    level: 1.17,
    make(k, night) {
      k.air(420, 0.42, { gust: 0.6 });
      k.air(2600, 0.07, { gust: 0.9 });
      const bell = [[1, 0.1, 9], [1.19, 0.05, 7], [1.51, 0.035, 5], [2.02, 0.05, 4], [2.74, 0.02, 2.5]];
      return [lapping(k, [1.8, 3.6]), voices(k, night, 0.8),
        { every: [24, 36], first: 5, play: (at) => bell.forEach(([ratio, level, dur]) => k.tone(at, 164.8 * ratio, { dur, attack: 0.03, level, side: 0.3, wet: 0.6 })) }];
    },
  },
  { // a stream between the tea hills
    name: "山间的溪水",
    level: 1.43,
    make(k, night) {
      k.air(520, 0.3, { gust: 0.3, pace: 2 });
      k.scatter(13, 1100, bubble(k.random, 420, 2600), 1.1);
      return [voices(k, night)];
    },
  },
  { // rain on the window
    name: "打在窗上的雨",
    level: 1.2,
    make(k) {
      const { random } = k;
      k.air(1500, 0.2, { type: "highpass", gust: 0.25 });
      k.air(400, 0.28, { type: "lowpass", gust: 0.3 });
      k.scatter(13, 1500, () => ({ fade: between(random, 500, 1600), gain: 0.22 * random() ** 3 }), 0.8, 6500);
      return [{ every: [0.35, 1.3], first: 0.5, play(at) { // from the frame onto the sill
        const hz = between(random, 620, 1500);
        k.tone(at, hz, { to: hz * 1.25, dur: 0.08, attack: 0.003, level: between(random, 0.03, 0.11), side: between(random, -0.7, 0.7), wet: 0.25 });
      } }];
    },
  },
  { // a hot spring in the snow: water running into the pool, and the wind outside
    name: "流进温泉的水",
    level: 1.1,
    make(k) {
      const { random } = k;
      k.air(230, 0.5, { type: "lowpass", gust: 0.6 });
      k.air(700, 0.16, { gust: 0.2, pace: 3 });
      k.scatter(13, 800, bubble(random, 260, 1100), 1.3, 3200);
      return [{ every: [3.5, 8], first: 2.5, play(at) {
        const hz = between(random, 700, 1100);
        k.tone(at, hz, { to: hz * 1.35, dur: 0.16, attack: 0.004, level: between(random, 0.07, 0.13), side: between(random, -0.6, 0.6), wet: 0.9 });
      } }];
    },
  },
  { // a thin run of water, bamboo leaves, and the bamboo that fills, tips and knocks
    name: "细细的流水和惊鹿",
    level: 1.77,
    make(k) {
      const { random } = k;
      k.air(3000, 0.09, { gust: 0.9 });
      k.air(380, 0.2, { gust: 0.5 });
      k.scatter(13, 420, bubble(random, 600, 2400), 1.5);
      return [{ every: [12, 17], first: 5, play(at) {
        k.breath(at - 0.9, { hz: 500, top: 1300, rise: 0.4, fall: 0.6, level: 0.25, side: 0.25 }); // the water pours out
        k.tone(at, 430, { to: 370, dur: 0.16, attack: 0.002, level: 0.2, type: "triangle", side: 0.25, wet: 0.7 });
        k.tone(at, 1130, { to: 980, dur: 0.05, attack: 0.001, level: 0.06, side: 0.25, wet: 0.7 });
        k.tone(at + 0.21, 425, { to: 370, dur: 0.1, attack: 0.002, level: 0.05, type: "triangle", side: 0.25, wet: 0.7 }); // and bounces once
      } }];
    },
  },
  { // the hum of the cabin
    name: "舱里低低的嗡鸣",
    level: 2.16,
    make(k) {
      const { random } = k;
      k.air(210, 0.14, { type: "lowpass", gust: 0.2 });
      k.air(900, 0.07, { gust: 0.3 }); // the air supply
      [[82.4, 0.03, -0.2], [123.5, 0.035, 0.3], [164.8, 0.045, -0.4], [165.5, 0.045, 0.4], [247.4, 0.035, 0.1], [329.6, 0.026, -0.1], [494.4, 0.01, 0.2]].forEach(([hz, level, side]) => k.drone(hz, level, 0.45, side));
      return [{ every: [6, 11], first: 3, play(at) {
        const hz = 329.63 * [1, 1.125, 1.5, 1.6875, 2, 2.25][Math.floor(random() * 6)];
        k.tone(at, hz, { dur: 5, attack: 1.8, level: 0.03, side: between(random, -0.7, 0.7), wet: 0.9 });
        k.tone(at + 0.6, hz * 1.5, { dur: 4, attack: 1.8, level: 0.012, side: between(random, -0.7, 0.7), wet: 0.9 });
      } }];
    },
  },
  { // in the boat: the oar goes in, pushes, and drips
    name: "湖水和船桨",
    level: 1.3,
    make(k, night) {
      const { random } = k;
      k.air(400, 0.34, { gust: 0.6 });
      k.air(2400, 0.06, { gust: 0.9 }); // the willows
      return [lapping(k, [1.6, 3.2], 0.8), voices(k, night, 0.8), { every: [5.2, 6.4], first: 2, play(at) {
        k.breath(at, { hz: 320, top: 1100, rise: 0.55, fall: 1.4, level: 0.5, side: 0.35 });
        for (let i = 0; i < 5; i++) {
          const hz = between(random, 700, 1300);
          k.tone(at + 1.7 + i * between(random, 0.16, 0.3), hz, { to: hz * 1.4, dur: 0.06, attack: 0.004, level: 0.08 * 0.8 ** i, side: 0.35, wet: 0.3 });
        }
      } }];
    },
  },
  { // in the sleeping car: the wheels over the joints, a glass that tinkles in its holder, a whistle far ahead
    name: "车轮轻响和远处的汽笛",
    level: 1.6,
    make(k) {
      const { random } = k;
      k.air(120, 0.34, { type: "lowpass", gust: 0.25, pace: 2 }); // the floor
      k.air(520, 0.3, { gust: 0.4, pace: 1.4 }); // the air along the carriage
      const wheel = (at, level, side) => {
        k.breath(at, { hz: 420, top: 1100, rise: 0.014, fall: 0.2, level: 0.42 * level, side });
        k.tone(at, 165, { to: 118, dur: 0.16, attack: 0.008, level: 0.12 * level, type: "triangle", side });
      };
      return [
        { every: [2.5, 2.5], first: 0.4, play(at) { // two axles of one bogie, then the two of the next
          const soft = between(random, 0.8, 1);
          [[0, 1, -0.2], [0.19, 0.82, -0.2], [0.78, 0.7, 0.3], [0.97, 0.56, 0.3]].forEach(([after, level, side]) => wheel(at + after, level * soft, side));
        } },
        { every: [9, 17], first: 5, play(at) {
          const hz = between(random, 2300, 2700);
          for (let i = 0; i < 3; i++) k.tone(at + i * between(random, 0.09, 0.14), hz * (i % 2 ? 1.06 : 1), { dur: 0.3, attack: 0.004, level: 0.013 * 0.7 ** i, side: 0.4, wet: 0.3 });
        } },
        { every: [34, 52], first: 11, play(at) { // a long call, and a short one after it
          for (const [after, dur, level] of [[0, 2.6, 1], [2.3, 1.5, 0.7]])
            [311.13, 369.99, 466.16, 523.25].forEach((hz, i) => k.tone(at + after, hz, { to: hz * 0.975, dur, attack: 0.35, level: (0.032 - i * 0.005) * level, side: -0.3, wet: 0.95 }));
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
    stop(at) {
      for (const src of k.live) try { src.stop(at); } catch {}
    },
  };
}
