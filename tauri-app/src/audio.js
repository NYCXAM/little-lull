/**
 * Procedural Web Audio tactile soundscape synchronized with all 4 miniature worlds.
 * Zero external audio files, ultra-low latency (<5ms), gentle attack/release envelopes.
 */

let ctx = null;
let enabled = true;

export function setAudioEnabled(v) {
  enabled = Boolean(v);
}

function ensureCtx() {
  if (!enabled) return null;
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

const ROOTS = [349.23, 293.66, 392.0, 220.0]; // Pine(F4), Desert(D4), Moon(G4), Vinyl(A3)

/** Magnetic per-minute tactile click while dragging the circular Pomodoro ring */
export function playDialTick(theme, minuteValue = 25) {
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
  const r = ROOTS[theme % 4];
  const chords = [
    [1, 1.25, 1.5, 2],       // Pine Lake: major ninth calm
    [1, 1.5, 1.875, 2.25],   // Red Sand: open fifth expedition
    [1, 1.2, 1.5, 1.8],      // Moon Tide: midnight shimmer
    [1, 1.25, 1.5, 1.778],   // Vinyl Tea Room: warm dominant/jazz 7th
  ][theme % 4];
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
  const r = ROOTS[theme % 4];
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
  const r = ROOTS[theme % 4];
  const step = Math.max(0, 5 - secondsLeft);
  const mult = [1, 1.125, 1.25, 1.5, 1.875][Math.min(4, step)];
  note(ac, r * mult, { dur: 0.24, gain: 0.036 + step * 0.005, type: "sine", filterHz: 2200 });
}

/** Soft resolving melody for reminder start / break complete */
export function playCueMelody(theme, kind = "start") {
  const ac = ensureCtx();
  if (!ac) return;
  const r = ROOTS[theme % 4];
  const seq = kind === "finish" ? [1.5, 1.68, 1.25, 1.12, 1.0] : [1.0, 1.25, 1.5, 1.33];
  seq.forEach((m, i) => {
    note(ac, r * m, {
      start: i * 0.19,
      dur: i === seq.length - 1 ? 0.65 : 0.36,
      gain: 0.068,
      type: theme === 1 ? "triangle" : "sine",
      filterHz: 2400,
    });
  });
}

/** Tactile magnetic snap when reordering widget modules */
export function playSnap(theme) {
  const ac = ensureCtx();
  if (!ac) return;
  noiseBurst(ac, { dur: 0.025, gain: 0.035, bandHz: 2100, q: 3.0 });
  note(ac, ROOTS[theme % 4] * 1.5, { dur: 0.09, gain: 0.045, type: "triangle" });
}
