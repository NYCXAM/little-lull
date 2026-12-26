/**
 * Procedural Web Audio tactile soundscape with its own material and reminder voice for each theme.
 * Zero external audio files, ultra-low latency (<5ms), gentle attack/release envelopes.
 */

let ctx = null;
let enabled = true;

let told = null; // who wants to know of every sound
/** `fn(name)` is called for each sound of this page, so that one nobody asked for can be traced. */
export const onSound = (fn) => (told = fn);
let lastTold = "";
let toldAt = -Infinity;
function heard(name, forced = false) {
  const now = performance.now();
  if (!told || (!enabled && !forced) || (name === lastTold && now - toldAt < 800)) return;
  [lastTold, toldAt] = [name, now];
  told(name);
}

export function setAudioEnabled(v) {
  enabled = Boolean(v);
}

/*
 * After half a minute of silence the browser lets go of the sound device, and the device itself may doze off.
 * Waking it takes a moment, long enough to swallow a whole click. So the pointer coming back to the window wakes it
 * with a whisper nobody can hear, and a sound asked for sooner than that waits for the rest of WAKE_S.
 */
const WAKE_S = 0.25;
const DOZE_MS = 20000;
let awakeAt = -Infinity; // when the device was last woken
let heardAt = -Infinity; // when it last had something to play

function wake() {
  if (ctx.state !== "running") ctx.resume().catch(() => {}); // suspended, or interrupted by another app
  const now = performance.now();
  if (now - heardAt > DOZE_MS) {
    noiseBurst(ctx, { dur: WAKE_S * 2, gain: 0.0005, bandHz: 400, q: 0.5 });
    awakeAt = now; // after the whisper, which itself must not wait
  }
  heardAt = now;
}
/** The moment a sound asked for now can start. */
const soon = (ac) => ac.currentTime + Math.max(0, WAKE_S - (performance.now() - awakeAt) / 1000);

function openCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!ctx && AC) ctx = new AC();
  if (ctx) wake();
  return ctx;
}

function ensureCtx(force = false) {
  if (!enabled && !force) return null;
  lastSound = performance.now();
  return openCtx();
}

function note(ac, freq, { start = 0, dur = 0.25, gain = 0.08, type = "sine", bend = 0, filterHz = 2800 } = {}) {
  const t0 = soon(ac) + start;
  const osc = ac.createOscillator();
  const filt = ac.createBiquadFilter();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (bend) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * (1 + bend)), t0 + Math.min(0.06, dur * 0.5));
  filt.type = "lowpass";
  filt.frequency.setValueAtTime(filterHz, t0);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.014);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(filt);
  filt.connect(amp);
  amp.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(ac, { start = 0, dur = 0.045, gain = 0.035, bandHz = 1800, q = 2.0 } = {}) {
  const t0 = soon(ac) + start;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filt = ac.createBiquadFilter();
  filt.type = "bandpass";
  filt.frequency.setValueAtTime(bandHz, t0);
  filt.Q.setValueAtTime(q, t0);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  src.connect(filt);
  filt.connect(amp);
  amp.connect(ac.destination);
  src.start(t0);
}

const ROOTS = [349.23, 293.66, 392.0, 220.0, 329.63, 293.66, 261.63, 349.23, 293.66, 392.0, 349.23]; // one per theme

/**
 * What a press feels like in each theme: pitch, wave, length, lowpass, bend, and a breath of noise (level, band).
 * Every interface sound is made from this one touch, so a theme always sounds like one material.
 */
const TOUCH = [
  { hz: 480, wave: "triangle", dur: 0.07, cut: 1800, bend: -0.06 },                    // hollow wood
  { hz: 780, wave: "sine", dur: 0.04, cut: 3600, noise: [0.03, 3200] },                // brass compass
  { hz: 620, wave: "sine", dur: 0.09, cut: 2600, bend: 0.14 },                         // a drop of water
  { hz: 260, wave: "triangle", dur: 0.05, cut: 950, noise: [0.035, 1100] },            // amplifier knob
  { hz: 587, wave: "triangle", dur: 0.16, cut: 2400, bend: -0.03, noise: [0.01, 2600] }, // plucked string
  { hz: 1174, wave: "sine", dur: 0.12, cut: 5200, noise: [0.008, 4200] },              // porcelain
  { hz: 700, wave: "sine", dur: 0.06, cut: 2200, bend: 0.3 },                          // rain on a sill
  { hz: 1046, wave: "sine", dur: 0.18, cut: 4600 },                                    // ice
  { hz: 392, wave: "triangle", dur: 0.08, cut: 1500, bend: -0.12, noise: [0.018, 900] }, // bamboo
  { hz: 880, wave: "sine", dur: 0.06, cut: 3200, bend: -0.2 },                         // cabin switch
  { hz: 440, wave: "sine", dur: 0.1, cut: 1700, bend: 0.06, noise: [0.02, 700] },      // oar in water
];
let lastSound = -1000;

function touch(theme, pitch = 1, { start = 0, gain = 0.045, long = 1, bend } = {}) {
  const ac = ensureCtx();
  if (!ac) return;
  const t = TOUCH[theme] || TOUCH[0];
  if (t.noise) noiseBurst(ac, { start, dur: 0.022, gain: t.noise[0], bandHz: t.noise[1] * pitch, q: 2.5 });
  note(ac, t.hz * pitch, { start, dur: t.dur * long, gain, type: t.wave, bend: bend ?? t.bend, filterHz: t.cut });
}

/** Any button without a sound of its own. */
const playTap = (theme) => {
  heard("tap");
  touch(theme, 1, { gain: 0.034 });
};
/** Between pages: up when moving right along the tabs, down when moving back. */
export function playNav(theme, step = 1) {
  heard("nav");
  touch(theme, step > 0 ? 0.84 : 1.12, { gain: 0.036 });
  touch(theme, step > 0 ? 1.12 : 0.84, { start: 0.075, gain: 0.042, long: 1.5 });
}
export function playSwitch(theme, on) {
  heard("switch");
  touch(theme, on ? 1 : 1.12, { gain: 0.04 });
  touch(theme, on ? 1.335 : 0.84, { start: 0.06, gain: 0.04, long: 1.4 });
}
/** The full-window view opens with three rising touches and closes with them falling. */
export function playOpen(theme, open = true) {
  heard("open");
  (open ? [0.75, 1, 1.5] : [1.5, 1, 0.75]).forEach((p, i) => touch(theme, p, { start: i * 0.06, gain: 0.034, long: 1.8 }));
}
/** A slider passing its marks; `at` runs from 0 to 1. */
const playSlide = (theme, at) => {
  heard("slide");
  touch(theme, 0.8 + 0.7 * at, { gain: 0.026, long: 0.8 });
};

/*
 * The focus timer's ring. Every minute is a quiet tick a little higher than the last, all the way to three hours.
 * Over the ticks lies a tune, one note every five minutes: up, up, and a step back down to rest on the quarter,
 * so that the climb breathes out on its way. From 5 to 60 minutes it goes from a fourth below the theme's note
 * to the octave above it.
 */
const TUNES = { // the notes at 5, 10 ... 60 minutes
  major: [0.75, 1.125, 1, 1.125, 1.5, 1.25, 1.5, 1.667, 1.5, 1.667, 2.25, 2],
  minor: [0.75, 1.2, 1, 1.125, 1.5, 1.2, 1.333, 1.778, 1.5, 1.778, 2.25, 2],
  miyako: [0.75, 1.067, 1, 1.067, 1.5, 1.333, 1.5, 1.6, 1.5, 1.6, 2.133, 2], // the scale of Kyoto
};
const TUNE = ["major", "major", "minor", "major", "major", "major", "minor", "major", "miyako", "major", "major"]; // one per theme
const tuneOf = (theme) => TUNES[TUNE[theme] || "major"];
const DIAL_GAP_MS = 40; // a fast turn ticks no quicker than this, or the ticks run together into a whirr
let dialAt = -Infinity;

/** The pitch of a minute's tick: a smooth climb through the notes the tune rests on. */
function climb(theme, minute) {
  const tune = tuneOf(theme);
  const rests = [[5, tune[0]], [15, tune[2]], [30, tune[5]], [45, tune[8]], [60, tune[11]], [180, 3]];
  const k = Math.max(1, rests.findIndex(([m]) => minute <= m));
  const [[m0, p0], [m1, p1]] = [rests[k - 1], rests[k]];
  return p0 * (p1 / p0) ** ((minute - m0) / (m1 - m0));
}
/** The pitch of a five-minute mark. Past the hour the tune is over, and the marks keep to the notes nearest the climb. */
function markPitch(theme, minute) {
  const tune = tuneOf(theme);
  if (minute <= 60) return tune[minute / 5 - 1];
  const at = climb(theme, minute);
  return [2, tune[10], 2 * tune[5], 3].reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a));
}

/** What is heard on the way from one minute to another: the pitch, and its weight from 0 (a minute) to 3 (an hour). */
export function dialStep(theme, from, to) {
  const [low, high] = from < to ? [from + 1, to] : [to, from - 1];
  for (const [every, weight] of [[60, 3], [15, 2], [5, 1]]) {
    const mark = Math.floor(high / every) * every; // a quick turn skips minutes, but not their marks
    if (mark >= low) return { pitch: markPitch(theme, mark), weight };
  }
  return { pitch: climb(theme, to), weight: 0 };
}

/**
 * In the ring no touch may bend upwards: a row of them would keep asking a question.
 * The highest voices start lower here, to have room to climb, and high notes are softer, as they carry further.
 */
function dialTouch(theme, pitch, { gain, ...how }) {
  const t = TOUCH[theme] || TOUCH[0];
  const p = pitch * (t.hz > 1000 ? 0.75 : 1);
  touch(theme, p, { ...how, gain: gain / Math.max(1, pitch) ** 0.6, bend: Math.min(t.bend ?? 0, -0.03) });
}

/** The ring turned from one minute to another. False if it came too soon after the last tick to be heard. */
export function playDialTick(theme, from, to) {
  const now = performance.now();
  if (now - dialAt < DIAL_GAP_MS) return false;
  dialAt = now;
  heard("dial");
  const { pitch, weight } = dialStep(theme, from, to);
  dialTouch(theme, pitch, { gain: [0.029, 0.052, 0.06, 0.06][weight], long: [0.8, 1.6, 2.2, 2.6][weight] });
  if (weight === 3) dialTouch(theme, pitch / 2, { gain: 0.03, long: 3 });
  return true;
}
/** The ring let go at a new length: one step down to the theme's note, in the octave the ring had climbed to. */
export function playDialSet(theme, minutes) {
  heard("dial set");
  const home = minutes < 50 ? 1 : 2;
  dialTouch(theme, home * (tuneOf(theme)[10] / 2), { start: 0.03, gain: 0.032, long: 1.2 });
  dialTouch(theme, home, { start: 0.12, gain: 0.048, long: 2.6 });
  dialTouch(theme, home / 2, { start: 0.12, gain: 0.026, long: 3 });
}

/** Gives everything pressable on the page a sound, unless its own handler has just made one. */
export function wireTouch(getTheme) {
  for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, () => enabled && openCtx(), true);
  // Before the first press a page may not make sound at all, so moving only wakes what is already there.
  for (const type of ["pointermove", "focus"]) window.addEventListener(type, () => enabled && ctx && wake(), { passive: true });
  document.addEventListener("click", (ev) => {
    if (!ev.target.closest("button, summary, a[href]")) return;
    const pressed = performance.now();
    setTimeout(() => lastSound < pressed && playTap(getTheme())); // after the handlers, which come later
  }, true);
  document.addEventListener("change", (ev) => {
    if (ev.target.type === "checkbox") playSwitch(getTheme(), ev.target.checked);
    else if (ev.target.tagName === "SELECT" && performance.now() - lastSound > 60) setTimeout(() => performance.now() - lastSound > 60 && playTap(getTheme()));
  });
  let mark = null;
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (el.type !== "range") return;
    const at = (el.value - el.min) / (el.max - el.min || 1);
    const now = Math.round(at * 24);
    if (now === mark || performance.now() - lastSound < 40) return;
    mark = now;
    playSlide(getTheme(), at);
  });
}

/** Interactive miniature map prop foley (lantern / balloon / lighthouse / tonearm / tea / canoe) */
export function playPropSound(theme, prop) {
  heard(`prop ${prop}`);
  const ac = ensureCtx();
  if (!ac) return;
  if (prop === "tonearm" || prop === "vinyl") {
    // Soft vinyl needle drop crackle + warm Rhodes seventh chord
    noiseBurst(ac, { dur: 0.09, gain: 0.035, bandHz: 2400, q: 1.5 });
    [220, 277.18, 329.63, 392.0].forEach((f, i) =>
      note(ac, f, { start: 0.04 + i * 0.035, dur: 0.48, gain: 0.045, type: "sine", filterHz: 1600 })
    );
  } else if (prop === "tea") {
    noiseBurst(ac, { dur: 0.18, gain: 0.022, bandHz: 3400, q: 1.2 });
    note(ac, 523.25, { start: 0.03, dur: 0.35, gain: 0.04, type: "sine" });
  } else if (prop === "lantern" || prop === "cabin") {
    note(ac, 392, { dur: 0.22, gain: 0.06, type: "triangle", filterHz: 1900 });
    note(ac, 523.25, { start: 0.09, dur: 0.36, gain: 0.055, type: "sine", filterHz: 2400 });
  } else if (prop === "stone") {
    note(ac, 659.25, { dur: 0.7, gain: 0.05, type: "sine", filterHz: 2600 });
    note(ac, 987.77, { start: 0.1, dur: 0.6, gain: 0.03, type: "sine", filterHz: 3000 });
  } else if (prop === "canoe") {
    note(ac, 440, { dur: 0.14, gain: 0.05, type: "sine", bend: 0.18 });
    note(ac, 587.33, { start: 0.08, dur: 0.24, gain: 0.045, type: "sine", bend: 0.09 });
  } else if (prop === "balloon" || prop === "burner") {
    noiseBurst(ac, { dur: 0.16, gain: 0.03, bandHz: 900, q: 1.1 });
    note(ac, 293.66, { start: 0.02, dur: 0.26, gain: 0.065, type: "triangle", filterHz: 1700 });
    note(ac, 440, { start: 0.11, dur: 0.32, gain: 0.055, type: "triangle", filterHz: 2100 });
  } else if (prop === "lighthouse" || prop === "sailboat") {
    note(ac, 587.33, { dur: 0.55, gain: 0.055, type: "sine", filterHz: 3000 });
    note(ac, 880, { start: 0.12, dur: 0.5, gain: 0.038, type: "sine", filterHz: 3200 });
  } else {
    playThemeWarp(theme);
  }
}

/** Atmospheric chord when teleporting to another miniature world */
export function playThemeWarp(theme) {
  heard("theme");
  const ac = ensureCtx();
  if (!ac) return;
  const r = ROOTS[theme];
  const chords = [
    [1, 1.25, 1.5, 2],       // Pine Lake: major ninth calm
    [1, 1.5, 1.875, 2.25],   // Red Sand: open fifth expedition
    [1, 1.2, 1.5, 1.8],      // Moon Tide: midnight shimmer
    [1, 1.25, 1.5, 1.778],   // Vinyl Tea Room: warm dominant/jazz 7th
    [1, 1.125, 1.5, 1.688, 2.25],  // West Lake: rising pentatonic, like a guzheng
    [1, 1.2, 1.35, 1.8, 2],        // Tea hills: softer pentatonic
    [1, 1.2, 1.5, 1.778],          // Rain: minor seventh
    [1, 1.5, 2, 2.5],              // Hot spring: open and high
    [1, 1.067, 1.333, 1.5, 2],     // Kyoto: miyako-bushi scale
    [1, 1.5, 2.25, 3],             // Capsule: stacked fifths
    [1, 1.125, 1.5, 2],           // Lakeside bench
  ][theme] ?? [1, 1.5, 2];
  if (theme === 3) noiseBurst(ac, { dur: 0.07, gain: 0.02, bandHz: 2200, q: 1.6 });
  chords.forEach((mult, idx) => {
    note(ac, r * mult, {
      start: idx * 0.055,
      dur: 0.42 + idx * 0.08,
      gain: 0.042,
      type: theme === 1 ? "triangle" : "sine",
      filterHz: theme === 3 ? 1500 : 2600,
    });
  });
}

/** Satisfying todo check-off chime */
export function playTodoCheck(theme, checked = true) {
  heard("todo");
  const ac = ensureCtx();
  if (!ac) return;
  const r = ROOTS[theme];
  if (checked) {
    note(ac, r * 1.25, { dur: 0.16, gain: 0.06, type: "triangle" });
    note(ac, r * 1.5, { start: 0.07, dur: 0.24, gain: 0.065, type: "sine" });
    note(ac, r * 2.0, { start: 0.15, dur: 0.34, gain: 0.055, type: "sine" });
  } else {
    note(ac, r * 1.12, { dur: 0.12, gain: 0.04, type: "sine", bend: -0.06 });
  }
}

/** Gentle heartbeat/chime during the final 5 seconds of a break or Pomodoro */
export function playApproachingEnd(theme, secondsLeft) {
  heard(`countdown ${secondsLeft}`);
  const ac = ensureCtx();
  if (!ac) return;
  const r = ROOTS[theme];
  const step = Math.max(0, 5 - secondsLeft);
  const mult = [1, 1.125, 1.25, 1.5, 1.875][Math.min(4, step)];
  note(ac, r * mult, { dur: 0.24, gain: 0.036 + step * 0.005, type: "sine", filterHz: 2200 });
}

/*
 * Reminder voices, one for each theme; the names are in eyecare/core/audio.py. Root, attack, tuning offset and
 * partials (ratio, level, damping), then semitone melodies. Optional: `fade` (how fast a note dies, 2.4 unless
 * given), `sway` (vibrato: turns a second, depth) and `beats` (its own rhythm for the start melody).
 */
const VOICES = {
  bell: { root: 392, attack: 0.048, bend: 0, partials: [[2.01, 0.15, 5], [3, 0.045, 9]], start: [0, 4, 9, 7], finish: [7, 9, 4, 2, 0] },
  wood: { root: 293.66, attack: 0.042, bend: 0.008, partials: [[2, 0.2, 7], [4, 0.07, 15]], start: [0, 7, 4, 9], finish: [9, 7, 2, 4, 0] },
  drop: { root: 349.23, attack: 0.058, bend: -0.045, partials: [[1.5, 0.15, 4], [2, 0.07, 6]], start: [2, 0, 7, 4], finish: [4, 9, 7, 4, 0] },
  bowl: { root: 220, attack: 0.085, bend: 0, partials: [[1.009, 0.32, 1], [2.003, 0.22, 2], [3.007, 0.09, 4]], start: [0, 5, 7, 12], finish: [12, 7, 9, 5, 0] },
  zheng: { root: 293.66, attack: 0.006, bend: 0.03, fade: 3.4, partials: [[2, 0.42, 4], [3, 0.24, 7], [4, 0.13, 10], [5, 0.07, 14]], start: [0, 4, 7, 9, 12], finish: [12, 9, 7, 4, 0],
    beats: [[0, 0.6, 0.7], [0.11, 0.6, 0.78], [0.22, 0.6, 0.85], [0.36, 0.7, 0.9], [0.72, 1.1, 1]] },
  cup: { root: 659.25, attack: 0.004, bend: 0, fade: 5, partials: [[2.76, 0.34, 9], [5.4, 0.14, 18]], start: [0, 7, 4], finish: [7, 4, 9, 2, 0],
    beats: [[0, 0.5, 0.9], [0.34, 0.5, 0.75], [0.62, 0.9, 1]] },
  eaves: { root: 523.25, attack: 0.008, bend: -0.35, fade: 6, partials: [[2, 0.12, 9]], start: [7, 3, 10, 0, 5, 3], finish: [10, 7, 5, 3, 0],
    beats: [[0, 0.3, 0.8], [0.17, 0.3, 0.6], [0.42, 0.3, 0.95], [0.54, 0.3, 0.55], [0.83, 0.3, 0.8], [1.08, 0.5, 1]] },
  icicle: { root: 587.33, attack: 0.018, bend: 0, fade: 2.6, partials: [[2.41, 0.1, 7], [3.9, 0.02, 12]], start: [0, 7, 12], finish: [12, 9, 7, 4, 0],
    beats: [[0, 0.8, 0.9], [0.3, 0.8, 0.8], [0.66, 1.2, 0.78]] },
  suikin: { root: 392, attack: 0.005, bend: -0.16, fade: 3, partials: [[1.52, 0.3, 5], [2.7, 0.16, 8]], start: [0, 1, 5, 7], finish: [8, 7, 5, 1, 0],
    beats: [[0, 0.6, 0.9], [0.46, 0.5, 0.6], [0.66, 0.6, 0.85], [1.18, 0.9, 1]] },
  orbit: { root: 220, attack: 0.14, bend: 0, fade: 1.2, sway: [5, 0.004], partials: [[1.5, 0.4, 0.6], [2, 0.3, 1], [3, 0.12, 2]], start: [0, 7, 14], finish: [14, 12, 7, 2, 0],
    beats: [[0, 0.8, 0.8], [0.42, 0.8, 0.9], [0.84, 1.1, 1]] },
  flute: { root: 440, attack: 0.09, bend: -0.03, fade: 0.9, sway: [5.4, 0.006], partials: [[2, 0.16, 0.8], [3, 0.05, 1.5]], start: [0, 2, 4, 9, 7], finish: [9, 7, 4, 2, 0],
    beats: [[0, 0.34, 0.8], [0.27, 0.2, 0.6], [0.4, 0.5, 0.9], [0.8, 0.3, 0.8], [1.04, 0.9, 1]] },
};
const RHYTHMS = {
  start: [[0, 0.43, 0.84], [0.225, 0.39, 0.76], [0.43, 0.46, 1], [0.725, 0.62, 0.86]],
  finish: [[0, 0.48, 0.82], [0.255, 0.45, 0.96], [0.49, 0.44, 0.79], [0.71, 0.44, 0.7], [1.01, 0.68, 1]],
};
const VOICE_RATE = 16000;
const voiceCache = new Map();
let cueSource = null;

function voiceSamples(preset, kind) {
  const key = `${preset}:${kind}`;
  if (voiceCache.has(key)) return voiceCache.get(key);
  const v = VOICES[preset];
  const rhythm = (kind === "start" && v.beats) || RHYTHMS[kind];
  const out = new Float32Array(Math.ceil(Math.max(...rhythm.map(([s, d]) => s + d)) * VOICE_RATE) + 1);
  rhythm.forEach(([start, dur, level], n) => {
    const w = 2 * Math.PI * v.root * 2 ** (v[kind][n] / 12);
    const offset = Math.floor(start * VOICE_RATE);
    for (let i = 0; i < Math.floor(dur * VOICE_RATE); i++) {
      const t = i / VOICE_RATE;
      const [turns, depth] = v.sway || [1, 0];
      const phase = w * (t + v.bend * 0.05 * (1 - Math.exp(-t / 0.05)) - (depth * Math.cos(2 * Math.PI * turns * t)) / (2 * Math.PI * turns));
      const rise = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / v.attack));
      const tail = Math.max(0, (t - v.attack) / (dur - v.attack));
      let tone = Math.sin(phase);
      for (const [ratio, weight, damping] of v.partials) tone += weight * Math.exp(-damping * t) * Math.sin(ratio * phase);
      out[offset + i] += level * rise * (0.5 + 0.5 * Math.cos(Math.PI * tail)) * Math.exp(-(v.fade ?? 2.4) * t) * tone;
    }
  });
  const peak = out.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-6);
  for (let i = 0; i < out.length; i++) out[i] /= peak;
  voiceCache.set(key, out);
  return out;
}

/**
 * Reminder melody in the voice and volume chosen in Settings.
 * `force` lets the preview button sound even while interface sounds are muted.
 */
export function playCueMelody(config, kind = "start", { force = false } = {}) {
  heard(`melody ${kind}`, force);
  const ac = ensureCtx(force);
  if (!ac) return;
  const samples = voiceSamples(VOICES[config?.sound_preset] ? config.sound_preset : "bell", RHYTHMS[kind] ? kind : "start");
  const buf = ac.createBuffer(1, samples.length, VOICE_RATE);
  buf.copyToChannel(samples, 0);
  const src = ac.createBufferSource();
  const amp = ac.createGain();
  src.buffer = buf;
  amp.gain.value = 0.26 * (Math.max(0, Math.min(100, Number(config?.volume ?? 80))) / 100);
  src.connect(amp);
  amp.connect(ac.destination);
  try { cueSource?.stop(); } catch {}
  cueSource = src;
  src.start(soon(ac));
}

/** Something falls into place */
export function playSnap(theme) {
  heard("snap");
  touch(theme, 1);
  touch(theme, 1.5, { start: 0.028, gain: 0.03 });
}
