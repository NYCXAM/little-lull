// The sound of a break: it is planned ahead, knows its own end, and lets go of the sound device.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { SCAPES, startScape } from "../src/soundscape.js";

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
    const src = this.node({ from: null, until: Infinity, start: (at) => { assert.ok(at >= this.currentTime, "never in the past"); src.from = at; }, stop: (at) => (src.until = at), ...more });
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
  async resume() { this.state = "running"; }
  async suspend() { this.state = "suspended"; }
  playing(at) { return this.sources.filter((s) => s.from !== null && s.until > at); }
}

let ac;
globalThis.window = { AudioContext: function () { return (ac = new FakeAudio()); } };
const { playAmbience, setAudioEnabled, stopAmbience } = await import("../src/audio.js");
const config = { volume: 80 };
/** A break as the page plays it: asked for again every second. */
const rest = (seconds, left, theme = 0) => { for (let i = 0; i < seconds; i++, ac.currentTime++) playAmbience(theme, config, left - i); };

beforeEach(() => {
  setAudioEnabled(true);
  playAmbience(0, config, 60);
  stopAmbience();
  ac.currentTime += 100;
  ac.sources.length = 0;
});

test("every theme has a sound of its own, by day and by night", () => {
  assert.equal(new Set(SCAPES.map((s) => s.name)).size, SCAPES.length);
  for (let theme = 0; theme < SCAPES.length; theme++) for (const night of [false, true]) {
    const at = new FakeAudio();
    const sound = startScape(at, {}, theme, { night });
    const bed = at.sources.length;
    assert.ok(bed >= 1, "the bed plays at once");
    for (; at.currentTime < 60; at.currentTime++) sound.fill(at.currentTime + 4);
    assert.ok(at.sources.length > bed, `something happens in ${theme}`);
    assert.ok(at.sources.length < 1500, `${theme} stays cheap: ${at.sources.length}`);
    sound.stop(61);
    assert.deepEqual(at.playing(61), []);
  }
});

test("nothing rushes past on the lakes: noise is there from the start or not at all", () => {
  for (const theme of [0, 4, 10]) {
    const at = new FakeAudio();
    const sound = startScape(at, {}, theme);
    for (; at.currentTime < 60; at.currentTime++) sound.fill(at.currentTime + 4);
    assert.deepEqual(at.sources.filter((s) => s.buffer && s.from > 0), [], `${theme}`);
  }
});

test("it fades out by itself when the break is over, even if nobody asks again", () => {
  const from = ac.currentTime;
  rest(5, 30);
  assert.ok(ac.playing(from + 29).length);
  assert.deepEqual(ac.playing(from + 33), []);
});

test("asked again every second it is still one sound", () => {
  rest(1, 30);
  const bed = ac.sources.filter((s) => s.loop).length;
  rest(20, 29);
  assert.ok(ac.sources.filter((s) => s.loop && s.until > ac.currentTime + 9).length <= bed);
});

test("ended early it is gone within a second, and at its own end it is left to fade", () => {
  rest(5, 30);
  stopAmbience();
  assert.deepEqual(ac.playing(ac.currentTime + 0.9), []);
  for (let theme = 0; theme < SCAPES.length; theme++) {
    const from = ac.currentTime;
    rest(30, 30, theme);
    stopAmbience();
    assert.ok(ac.playing(from + 32).length, "under the reminder melody");
    assert.deepEqual(ac.playing(from + 33), [], `nothing of ${theme} is left, not even unheard`);
    ac.currentTime += 5;
  }
});

test("a theme without a sound stays silent", () => {
  rest(3, 30, 99);
  assert.deepEqual(ac.sources, []);
});

test("another theme takes over, and muting ends it", () => {
  rest(3, 30, 0);
  rest(1, 27, 6);
  const now = ac.currentTime;
  assert.ok(ac.sources.some((s) => s.until < now + 1) && ac.playing(now + 20).length);
  setAudioEnabled(false);
  playAmbience(6, config, 26);
  assert.deepEqual(ac.playing(now + 1), []);
});
