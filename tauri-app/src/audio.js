/**
 * Procedural Web Audio tactile soundscape synchronized with all 4 miniature worlds.
 * Zero external audio files, ultra-low latency (<5ms), gentle attack/release envelopes.
 */

let ctx = null;
let enabled = true;

export function setAudioEnabled(v) {
  enabled = Boolean(v);
}

function ensureCtx(force = false) {
  if (!enabled && !force) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function note(ac, freq, { start = 0, dur = 0.25, gain = 0.08, type = "sine", bend = 0, filterHz = 2800 } = {}) {
  const t0 = ac.currentTime + start;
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
  const t0 = ac.currentTime + start;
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

/** Magnetic per-minute tactile click while dragging the circular Pomodoro ring */
export function playDialTick(world, minuteValue = 25) {
  const theme = world % 4; // four feels, shared among the themes
  const ac = ensureCtx();
  if (!ac) return;
  const norm = Math.max(0, Math.min(1, (minuteValue - 5) / 85));
  const scale = 0.85 + norm * 0.45;
  if (theme === 0) {
    // Pine Lake: crisp hollow wood-block tap
    note(ac, 480 * scale, { dur: 0.055, gain: 0.055, type: "triangle", bend: -0.06, filterHz: 1800 });
  } else if (theme === 1) {
    // Red Sand: precision brass compass ratchet click
    noiseBurst(ac, { dur: 0.02, gain: 0.04, bandHz: 3200 * scale, q: 4.5 });
    note(ac, 780 * scale, { dur: 0.032, gain: 0.035, type: "sine", filterHz: 3600 });
  } else if (theme === 2) {
    // Moon Tide: tiny luminous water droplet
    note(ac, 620 * scale, { dur: 0.075, gain: 0.045, type: "sine", bend: 0.14, filterHz: 2600 });
  } else {
    // Vinyl Tea Room: tactile analog rotary knob detent
    noiseBurst(ac, { dur: 0.018, gain: 0.045, bandHz: 1100, q: 2.5 });
    note(ac, 260 * scale, { dur: 0.04, gain: 0.045, type: "triangle", filterHz: 950 });
  }
}

/** Interactive miniature map prop foley (lantern / balloon / lighthouse / tonearm / tea / canoe) */
export function playPropSound(theme, prop) {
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
  const ac = ensureCtx();
  if (!ac) return;
  const r = ROOTS[theme];
  const step = Math.max(0, 5 - secondsLeft);
  const mult = [1, 1.125, 1.25, 1.5, 1.875][Math.min(4, step)];
  note(ac, r * mult, { dur: 0.24, gain: 0.036 + step * 0.005, type: "sine", filterHz: 2200 });
}

/*
 * Reminder voices. Same four presets as eyecare/core/audio.py: root, attack, tuning offset and
 * partials (ratio, level, damping), then semitone melodies. Keep the two files in step.
 */
const VOICES = {
  bell: { root: 392, attack: 0.048, bend: 0, partials: [[2.01, 0.15, 5], [3, 0.045, 9]], start: [0, 4, 9, 7], finish: [7, 9, 4, 2, 0] },
  wood: { root: 293.66, attack: 0.042, bend: 0.008, partials: [[2, 0.2, 7], [4, 0.07, 15]], start: [0, 7, 4, 9], finish: [9, 7, 2, 4, 0] },
  drop: { root: 349.23, attack: 0.058, bend: -0.045, partials: [[1.5, 0.15, 4], [2, 0.07, 6]], start: [2, 0, 7, 4], finish: [4, 9, 7, 4, 0] },
  bowl: { root: 220, attack: 0.085, bend: 0, partials: [[1.009, 0.32, 1], [2.003, 0.22, 2], [3.007, 0.09, 4]], start: [0, 5, 7, 12], finish: [12, 7, 9, 5, 0] },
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
  const rhythm = RHYTHMS[kind];
  const out = new Float32Array(Math.ceil(Math.max(...rhythm.map(([s, d]) => s + d)) * VOICE_RATE) + 1);
  rhythm.forEach(([start, dur, level], n) => {
    const w = 2 * Math.PI * v.root * 2 ** (v[kind][n] / 12);
    const offset = Math.floor(start * VOICE_RATE);
    for (let i = 0; i < Math.floor(dur * VOICE_RATE); i++) {
      const t = i / VOICE_RATE;
      const phase = w * (t + v.bend * 0.05 * (1 - Math.exp(-t / 0.05)));
      const rise = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / v.attack));
      const tail = Math.max(0, (t - v.attack) / (dur - v.attack));
      let tone = Math.sin(phase);
      for (const [ratio, weight, damping] of v.partials) tone += weight * Math.exp(-damping * t) * Math.sin(ratio * phase);
      out[offset + i] += level * rise * (0.5 + 0.5 * Math.cos(Math.PI * tail)) * Math.exp(-2.4 * t) * tone;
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
  src.start();
}

/** Tactile magnetic snap when reordering widget modules */
export function playSnap(theme) {
  const ac = ensureCtx();
  if (!ac) return;
  noiseBurst(ac, { dur: 0.025, gain: 0.035, bandHz: 2100, q: 3.0 });
  note(ac, ROOTS[theme] * 1.5, { dur: 0.09, gain: 0.045, type: "triangle" });
}
