// The sound of a break: it is planned ahead, knows its own end, and lets go of the sound device.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { setImmediate as turn } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { SCAPES, startScape } from "../src/soundscape.js";
import { LOOP_PAD, SOUNDS } from "../src/sounds/index.js";

/** As much of Web Audio as the sounds use. Every source is kept, with when it starts and stops. */
class FakeAudio {
  constructor() {
    Object.assign(this, { sampleRate: 8000, currentTime: 0, state: "running", destination: {}, sources: [], gains: [] });
  }
  param = (value = 0) => {
    const p = { value, said: [] };
    for (const how of ["setValueAtTime", "linearRampToValueAtTime", "exponentialRampToValueAtTime", "setTargetAtTime", "cancelScheduledValues"]) p[how] = (...a) => {
      assert.ok(a.every(Number.isFinite), `${how} ${a}`);
      p.said.push([how, ...a]);
    };
    return p;
  };
  node = (more = {}) => ({ connect() {}, ...more });
  source(more) {
    const src = this.node({ from: null, until: Infinity, start: (at, take) => { assert.ok(at >= this.currentTime, "never in the past"); Object.assign(src, { from: at, take }); }, stop: (at) => (src.until = at), ...more });
    this.sources.push(src);
    return src;
  }
  createGain() { const g = this.node({ gain: this.param(1) }); this.gains.push(g); return g; }
  createBiquadFilter() { return this.node({ frequency: this.param(), Q: this.param() }); }
  createStereoPanner() { return this.node({ pan: this.param() }); }
  createConvolver() { return this.node(); }
  createOscillator() { return this.source({ frequency: this.param() }); }
  createBufferSource() { return this.source({}); }
  createBuffer(channels, length, rate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { duration: length / rate, getChannelData: (i) => data[i], copyToChannel() {} };
  }
  async decodeAudioData() { return this.createBuffer(2, 8, 8000); }
  async resume() { this.state = "running"; }
  async suspend() { this.state = "suspended"; }
  playing(at) { return this.sources.filter((s) => s.from !== null && s.until > at); }
}

globalThis.fetch = async (url) => {
  assert.ok(existsSync(fileURLToPath(url)), `${url}`);
  return { arrayBuffer: async () => new ArrayBuffer(8) };
};

let ac;
globalThis.window = { AudioContext: function () { return (ac = new FakeAudio()); } };
const { playAmbience, setAudioEnabled, stopAmbience } = await import("../src/audio.js");
const config = { volume: 80 };
/** A break as the page plays it: asked for again every second. */
const rest = async (seconds, left, theme = 0) => {
  for (let i = 0; i < seconds; i++, ac.currentTime++) {
    playAmbience(theme, config, left - i);
    await turn(); // the files are open
  }
};

beforeEach(async () => {
  setAudioEnabled(true);
  playAmbience(0, config, 60);
  stopAmbience();
  await turn();
  ac.currentTime += 100;
  ac.sources.length = 0;
});

test("every theme has a sound of its own, by day and by night", async () => {
  assert.equal(new Set(SCAPES.map((s) => s.name)).size, SCAPES.length);
  for (let theme = 0; theme < SCAPES.length; theme++) for (const night of [false, true]) {
    const at = new FakeAudio();
    const sound = startScape(at, {}, theme, { night });
    await turn(); // its files are open
    assert.ok(at.sources.some((s) => s.from === 0 && s.until === Infinity), "the bed plays at once");
    for (; at.currentTime < 60; at.currentTime++) {
      sound.fill(at.currentTime + 4);
      await turn();
    }
    assert.ok(at.sources.length < 1500, `${theme} stays cheap: ${at.sources.length}`);
    sound.stop(61);
    assert.deepEqual(at.playing(61), []);
  }
});

test("a recorded bed goes round within its file, and a file that opens too late is not played", async () => {
  const at = new FakeAudio();
  const sound = startScape(at, {}, 6);
  await turn();
  const [bed] = at.sources;
  assert.deepEqual([bed.loop, bed.loopStart, bed.loopEnd], [true, LOOP_PAD, LOOP_PAD + SOUNDS.rain.seconds]);
  sound.stop(3);
  assert.deepEqual(at.playing(3), []);
  const late = new FakeAudio();
  startScape(late, {}, 6).stop(0);
  await turn();
  assert.deepEqual(late.sources, []);
});

test("the sounds in a file lie apart, and one is not heard twice in a row", async () => {
  for (const [name, { takes, seconds }] of Object.entries(SOUNDS)) {
    assert.ok(takes ? takes.every(([from, long], i) => from + long <= (takes[i + 1]?.[0] ?? Infinity)) : seconds >= 25, name);
  }
  const at = new FakeAudio();
  const sound = startScape(at, {}, 5);
  for (; at.currentTime < 60; at.currentTime++) {
    sound.fill(at.currentTime + 4);
    await turn();
  }
  const birds = at.sources.filter((s) => SOUNDS.hillBirds.takes.some(([from, long]) => from === s.take && Math.abs(s.until - s.from - long) < 1e-6)).map((s) => s.take);
  assert.ok(birds.length > 8 && birds.every((b, i) => b !== birds[i + 1]), `${birds}`);
});

test("it fades out by itself when the break is over, even if nobody asks again", async () => {
  const from = ac.currentTime;
  await rest(5, 30);
  assert.ok(ac.playing(from + 29).length);
  assert.deepEqual(ac.playing(from + 33), []);
});

test("asked again every second it is still one sound", async () => {
  await rest(1, 30);
  const bed = ac.sources.filter((s) => s.loop).length;
  await rest(20, 29);
  assert.ok(ac.sources.filter((s) => s.loop && s.until > ac.currentTime + 9).length <= bed);
});

test("ended early it is gone within a second, and at its own end it is left to fade", async () => {
  await rest(5, 30);
  stopAmbience();
  assert.deepEqual(ac.playing(ac.currentTime + 0.9), []);
  for (let theme = 0; theme < SCAPES.length; theme++) {
    const from = ac.currentTime;
    await rest(30, 30, theme);
    stopAmbience();
    assert.ok(ac.playing(from + 32).length, "under the reminder melody");
    assert.deepEqual(ac.playing(from + 33), [], `nothing of ${theme} is left, not even unheard`);
    ac.currentTime += 5;
  }
});

test("a theme without a sound stays silent", async () => {
  await rest(3, 30, 99);
  assert.deepEqual(ac.sources, []);
});

test("another theme takes over, and muting ends it", async () => {
  await rest(3, 30, 0);
  await rest(1, 27, 6);
  const now = ac.currentTime;
  assert.ok(ac.sources.some((s) => s.until < now + 1) && ac.playing(now + 20).length);
  setAudioEnabled(false);
  playAmbience(6, config, 26);
  assert.deepEqual(ac.playing(now + 1), []);
});

test("without an end in sight it plays on, still as one sound, and stops when nobody asks any more", async () => {
  const from = ac.currentTime;
  await rest(1, 30);
  const beds = ac.sources.filter((s) => s.loop).length;
  for (let i = 0; i < 300; i++, ac.currentTime++) {
    playAmbience(0, config, 30);
    await turn();
    assert.ok(ac.playing(ac.currentTime + 9).filter((s) => s.loop).length === beds, `${i}`);
  }
  assert.equal(ac.sources.filter((s) => s.loop).length, beds);
  assert.deepEqual(ac.playing(from + 301 + 33), []);
});
