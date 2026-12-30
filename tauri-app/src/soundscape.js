import { LOOP_PAD, SOUNDS } from "./sounds/index.js";

/**
 * What each theme sounds like during a break: wind, waves, rain, a stream. Some are made here from noise and a few
 * tones, others are put together from the files in sounds/.
 *
 * A scape has a bed, which plays by itself until it is stopped, and now and then something in front of it: a bird,
 * a wave, a bell. Those are planned a few seconds ahead by fill(), so that a late timer costs a bird and not the wind.
 */
const RATE = 24000; // of the noise: nothing here needs more, and it halves the work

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
  const files = new Map(); // name => promise of its samples. They are large, and go when the break is over
  const lastTake = new Map();
  let end = Infinity;
  let noises = null;
  const noise = () => (noises ??= noiseLoop(ac, 11, random));
  let valley = null;
  const far = () => {
    if (!valley) (valley = echo(ac, 2.6, random)).connect(out);
    return valley;
  };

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

  /** Plays a file as soon as it is open. One that comes too late, or cannot be read, is left out. */
  const play = (name, start) => {
    if (!files.has(name)) files.set(name, fetch(SOUNDS[name].url).then((r) => r.arrayBuffer()).then((data) => ac.decodeAudioData(data)));
    files.get(name).then((buffer) => {
      if (end > ac.currentTime) start(Object.assign(ac.createBufferSource(), { buffer }));
    }).catch((e) => console.warn(`sound ${name}:`, e));
  };

  return {
    random,
    stop(at) {
      end = at;
      for (const [src, until] of live) src.stop(Math.min(until, at));
    },
    /** A recorded bed. It comes in somewhere in the middle, unless it is music and has a beginning. */
    bed(name, level = 1, from = random()) {
      const { seconds } = SOUNDS[name];
      play(name, (src) => {
        Object.assign(src, { loop: true, loopStart: LOOP_PAD, loopEnd: LOOP_PAD + seconds });
        src.connect(gain(level, out));
        begin(src, ac.currentTime, Infinity, LOOP_PAD + from * seconds);
      });
    },
    /** One of the sounds in a file, a different one each time if it has several. `wet` puts it farther away. */
    sample(name, at, { level = 1, side = 0, wet = 0 } = {}) {
      const { takes } = SOUNDS[name];
      const last = lastTake.get(name);
      const choice = takes.length > 1 ? takes.filter((t) => t !== last) : takes;
      const take = choice[Math.floor(random() * choice.length)];
      lastTake.set(name, take);
      play(name, (src) => {
        if (at < ac.currentTime || at >= end) return;
        const p = pan(side, gain(level * (1 - wet * 0.6), out));
        if (wet) p.connect(gain(level * wet, far()));
        src.connect(p);
        begin(src, at, at + take[1], take[0]);
      });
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
      loop(noise(), f);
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
      src.buffer = noise();
      src.loop = true;
      src.connect(f);
      begin(src, at, at + rise + fall * 1.5, random() * noise().duration);
    },
    /** A blown note, held for `dur` seconds: a flute, an owl, a horn. `sway` is how far its pitch trembles. */
    blow(at, hz, { dur, attack = 0.06, level, side = 0, wet = 0, sway: depth = 0 }) {
      const p = pan(side, gain(1 - wet * 0.6, out));
      if (wet) p.connect(gain(wet, far()));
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
      if (wet) p.connect(gain(wet, far()));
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

/**
 * One for each theme. make() sets up the bed and returns what happens in front of it, each { every: [least, most]
 * seconds, first, play(at) }. The bed stays behind: it is there to fill the quiet, and the theme is told by what stands
 * before it. `level` brings the themes to the same loudness.
 */
export const SCAPES = [
  { // a cabin on a northern lake: wind in the spruces, a loon far out, and a sparrow in the trees by day
    name: "松林的风、潜鸟的长鸣和林中鸟叫",
    level: 1.35,
    make(k, night) {
      const { random } = k;
      k.bed("lake", 0.75);
      const loon = { every: night ? [13, 22] : [19, 31], first: 2, play: (at) => k.sample("loon", at, { level: 0.75, side: between(random, -0.5, 0.5), wet: 0.35 }) };
      const sparrow = { every: [11, 19], first: 9, play: (at) => k.sample("sparrow", at, { level: 0.5, side: between(random, -0.7, 0.7), wet: 0.6 }) };
      return night ? [loon] : [loon, sparrow];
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
      const { random } = k;
      k.air(150, 0.07, { type: "lowpass", gust: 0.4 });
      return [{ every: [8.5, 12], first: 0.2, play(at) { // a low roll without spray, and before one is gone the next is on its way
        const [side, big] = [between(random, -0.4, 0.4), between(random, 0.7, 1)];
        k.breath(at, { type: "bandpass", hz: 120, top: 230, q: 0.6, rise: between(random, 3.4, 4.6), fall: 7, level: 0.7 * big, side });
        k.breath(at + 3, { type: "bandpass", hz: 200, top: 420, q: 0.6, rise: 2, fall: 6, level: 0.16 * big, side: -side }); // it breaks, out there
      } },
      { every: [24, 34], first: 7, play: (at) => [[174.6, 0.08], [261.6, 0.025]].forEach(([hz, level]) => k.blow(at, hz, { dur: 2.4, attack: 0.5, level, side: -0.4, wet: 0.85 })) }];
    },
  },
  { // a record turning, from its first bar
    name: "唱片里的慢爵士钢琴",
    level: 1,
    make(k) {
      k.bed("record", 1, 0);
      return [];
    },
  },
  { // West Lake: slow water against the stone bank, birds in the willows, and the evening bell from across the water
    name: "缓缓拍岸的湖水、柳树间的鸟鸣和远处的古寺钟声",
    level: 1.25,
    make(k, night) {
      const { random } = k;
      k.bed("ripples", 0.6);
      if (night) k.bed("crickets", 0.12);
      const bell = { every: [32, 46], first: 3, play: (at) => k.sample("bell", at, { level: 1, side: 0.3, wet: 0.3 }) };
      const birds = { every: [6, 12], first: 1, play: (at) => k.sample("willow", at, { level: 0.5, side: between(random, -0.7, 0.4), wet: 0.4 }) };
      return night ? [bell] : [bell, birds];
    },
  },
  { // the tea hills: birds near and far, a cuckoo over the valley, and the brook behind them
    name: "满山的鸟鸣、布谷鸟和细细的山溪",
    level: 1.65,
    make(k, night) {
      const { random } = k;
      k.bed("brook", 0.42);
      if (night) k.bed("crickets", 0.35);
      if (night) return [];
      return [{ every: [2.4, 5], first: 0.5, play: (at) => k.sample("hillBirds", at, { level: between(random, 0.35, 0.8), side: between(random, -0.8, 0.8), wet: between(random, 0.1, 0.6) }) },
        { every: [22, 36], first: 6, play: (at) => k.sample("cuckoo", at, { level: 0.36, side: 0.5, wet: 0.5 }) }];
    },
  },
  { // rain on the window, heard from a warm room
    name: "隔着窗听的细雨",
    level: 1,
    make(k) {
      k.bed("rain");
      return [];
    },
  },
  { // a hot spring in the open air: a thick run of water into the stone bath, that gurgles now and then
    name: "厚厚的温泉水流和咕噜声",
    level: 1,
    make(k) {
      k.bed("onsen");
      return [];
    },
  },
  { // a dry garden: wind in the maples, a leaf over the gravel, small birds, and once in a while the bamboo
    name: "枫叶间的风、小鸟和一声竹筒轻响",
    level: 1.5,
    make(k, night) {
      const { random } = k;
      k.bed("garden", 0.6);
      if (night) k.bed("crickets", 0.2);
      const bamboo = { every: [19, 30], first: 5, play: (at) => k.sample("bamboo", at, { level: 0.6, side: 0.35, wet: 0.4 }) };
      const birds = { every: [5, 10], first: 1.5, play: (at) => k.sample("whiteEye", at, { level: 0.7, side: between(random, -0.7, 0.7), wet: 0.3 }) };
      return night ? [bamboo] : [bamboo, birds];
    },
  },
  { // the cabin: a low hum, and a chord that hangs in the air
    name: "舱内的低鸣和漂浮的和声",
    level: 1,
    make(k) {
      k.bed("capsule");
      return [];
    },
  },
  { // in the boat: water along the hull, and somebody playing a zither on the lake
    name: "桨声、水声和湖上的古筝",
    level: 1.85,
    make(k) {
      k.bed("boat", 0.5);
      return [{ every: [17, 25], first: 1.5, play: (at) => k.sample("zither", at, { level: 0.75, side: -0.25, wet: 0.35 }) }];
    },
  },
  { // in the sleeping car, heard through the pillow
    name: "隔着卧铺听的低沉车轮声",
    level: 1,
    make(k) {
      k.bed("train");
      return [];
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
