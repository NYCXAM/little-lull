import { test } from "node:test";
import assert from "node:assert/strict";
import { Blinks, Dark, Distance, ENOUGH, Jump, movedShare, Presence, roomInScreens, roomLight, Screens } from "../src/signals.js";
import { PLANS, blinkRun, lookRun } from "./simulate.mjs";

test("blinks are counted, resting eyes are not", () => {
  for (const o of [{}, { usual: 0.35 }, { shake: 0.07 }]) {
    const r = blinkRun({ fps: 15, perMinute: 14, ...o });
    assert.ok(r.found / r.real > 0.93 && r.extra / r.real < 0.05, JSON.stringify(r));
  }
  const b = new Blinks();
  for (let t = 1; t < 30000; t += 66) b.tick(t, t > 10000 && t < 20000 ? 0.95 : 0.1);
  assert.equal(b.times.length, 0);
});

test("where blinks are counted at all, most are found", () => {
  const sum = { real: 0, found: 0 };
  for (let k = 0; k < 8; k++) {
    const r = blinkRun({ fps: ENOUGH, perMinute: 8 + k, usual: 0.2, depth: 0.7 });
    sum.real += r.real;
    sum.found += r.found;
  }
  assert.ok(sum.found / sum.real > 0.85, JSON.stringify(sum));
});

test("distance from the iris, and after calibrating another lens", () => {
  const d = new Distance(640, 55);
  for (let i = 0; i < 45; i++) d.tick(14.4);
  assert.ok(Math.abs(d.cm - 50) < 1);
  d.calibrate(60);
  assert.ok(Math.abs(d.cm - 60) < 0.01);
});

test("typing means somebody is there", () => {
  const p = new Presence();
  p.tick(0, true);
  assert.equal(p.tick(19000, false), false);
  assert.equal(p.tick(20000, false), true);
  assert.equal(p.tick(21000, false, true), false);
});

test("room light next to the usual, with the values measured on a real camera", () => {
  assert.deepEqual([47.4, 42, 4.3].map((v) => roomLight(v, 46.4)), ["usual", "usual", "dark"]);
  assert.equal(roomLight(25, 46.4), "dim");
});

test("the white screen as a yardstick, with the values measured on a real camera", () => {
  assert.ok(Math.abs(roomInScreens(47.9, 81.9) - 1.4) < .05); // lamps on
  assert.ok(Math.abs(roomInScreens(8.5, 50.6) - .2) < .05); // lamps off
  assert.ok(Number.isNaN(roomInScreens(90, 90))); // daylight drowns the screen
});

test("a lamp going out is noticed, fewer lamps are not", () => {
  const run = (levels) => {
    const d = new Dark();
    return levels.map((v, i) => d.tick(i * 100, v));
  };
  const hold = (v, s) => Array(s * 10).fill(v);
  assert.ok(!run([...hold(100, 10), ...hold(50, 10), ...hold(101, 10)]).includes(true));
  const out = run([...hold(104, 12), ...hold(12, 1), ...hold(45, 15), ...hold(100, 5)]);
  assert.equal(out[12 * 10 + 20], true);
  assert.equal(out[27 * 10], true); // brightened by the camera, still dark
  assert.equal(out.at(-1), false);
});

test("two screens", () => {
  const share = (r, k) => r.time[k] / (r.time.main + r.time.both + r.time.second);
  const run = (name) => lookRun(PLANS[name]);
  assert.equal(run("只看主屏").changed, 0);
  for (const name of ["快速来回，各 1 秒", "来回看，各 2 秒", "来回看，各 4 秒", "对照着抄，主 8 副 3"]) {
    const r = run(name);
    assert.ok(share(r, "second") < 0.02 && r.changed <= 3, `${name} ${JSON.stringify(r)}`);
  }
  assert.ok(share(run("副屏看视频，偶尔回头 1 秒"), "second") > 0.8);
});

test("losing the face changes nothing", () => {
  const s = new Screens();
  for (let t = 0; t < 60000; t += 100) assert.equal(s.tick(t, null), "main");
});

test("noise and a changing light are nobody moving, a passing arm is", () => {
  const still = Float32Array.from({ length: 768 }, (_, i) => 40 + (i % 32));
  assert.equal(movedShare(still, null), 0);
  assert.equal(movedShare(still.map((v) => v + 30), still), 0);
  assert.equal(movedShare(still.map((v, i) => v + ((i * 7) % 11) - 5), still), 0);
  assert.ok(movedShare(still.map((v, i) => (i % 32 < 4 ? v + 60 : v)), still) > 0.1);
});

test("a lamp is noticed at once, both ways, and the camera settling is not a second one", () => {
  const jump = new Jump();
  const said = (list) => list.map((v) => jump.tick(v));
  assert.deepEqual(said([90, 91, 89, 90]), [false, false, false, false]);
  assert.deepEqual(said([30, 45, 50, 52]).filter(Boolean).length, 1);
  assert.deepEqual(said([53, 52, 54, 140]), [false, false, false, true]);
});

test("the distance holds while the head is turned a little", () => {
  const d = new Distance(640);
  d.focal = 1000;
  for (let i = 0; i < 20; i++) d.tick(20 * Math.cos((20 * Math.PI) / 180), 20);
  assert.ok(Math.abs(d.cm - 58.5) < 0.1);
  for (let i = 0; i < 60; i++) d.tick(5, 40);
  assert.ok(Math.abs(d.cm - 58.5) < 0.1);
});
