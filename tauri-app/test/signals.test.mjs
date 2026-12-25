import { test } from "node:test";
import assert from "node:assert/strict";
import { Blinks, Dark, Distance, ENOUGH, Jump, movedShare, Pan, Presence, roomInScreens, roomLight, Screens, seated } from "../src/signals.js";
import { PLANS, blinkRun, lookRun } from "./simulate.mjs";

test("blinks are counted, resting eyes are not", () => {
  for (const o of [{}, { usual: 0.35 }, { shake: 0.07 }]) {
    const r = blinkRun({ fps: 15, perMinute: 14, ...o });
    assert.ok(r.found / r.real > 0.93 && r.extra / r.real < 0.05, JSON.stringify(r));
  }
  for (const shake of [0.01, 0.02]) { // the shallow ones of somebody reading
    const r = blinkRun({ fps: 15, perMinute: 14, usual: 0.17, depth: 0.35, shake, minutes: 8 });
    assert.ok(r.found / r.real > 0.93 && r.extra / r.real < 0.03, JSON.stringify(r));
  }
  const glance = new Blinks();
  for (let t = 1; t < 60000; t += 66) glance.tick(t, 0.15 + 0.12 * (1 - Math.cos(t / 1500)) / 2); // eyes going down the page and up again
  assert.equal(glance.times.length, 0);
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

test("somebody further back in the room is not the one at the desk", () => {
  assert.ok(seated([{ width: 90 }, { width: 300 }], 640));
  assert.ok(!seated([{ width: 90 }], 640));
  assert.ok(!seated([], 640));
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

test("the whole of a wide main screen is the main screen, up to its edge", () => {
  const look = (yaws, border = 0.7) => {
    const s = new Screens(-4.6, 25.8);
    [s.border, s.slack] = [border, 0.12];
    return yaws.flatMap(([yaw, seconds]) => Array.from({ length: seconds * 10 }, (_, i) => yaw + 2 * Math.sin(i))).map((yaw, i) => s.tick(i * 100, yaw));
  };
  assert.deepEqual([...new Set(look([[-4, 10], [12, 60]]))], ["main"]); // the edge next to the other screen
  assert.ok(look([[-4, 10], [12, 60]], 0.5).includes("second"));
  assert.equal(look([[-4, 10], [20, 30]]).at(-1), "second"); // really over there, turned less than while calibrating
  assert.equal(look([[-4, 10], [20, 2], [15.5, 60]]).at(-1), "both"); // between them: never the other one alone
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

/** The small picture of a room: shelves and a door left and right, or a bare wall, and somebody in the middle. */
function room({ up = 0, person = 0, bare = false, light = 1, seed = 1 }) {
  const px = new Uint8Array(768);
  for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) {
    const v = y + up + 40; // tilting moves everything by the same rows
    let c = 120 - y - x;
    if (!bare) c = ((v * 7919) % 97) + (((x * 31 + (v >> 1) * 17) % 13) * 6) + 40;
    if (person !== null && (Math.hypot((x - 16) / 6, (y + up - person - 11) / 6) < 1 || (y + up - person > 17 && Math.abs(x - 16) < 11))) c = 170 - 60 * ((y + up - person) % 5 === 0);
    px[y * 32 + x] = Math.max(0, Math.min(255, c * light + ((seed * (y * 32 + x) * 7) % 5) - 2));
  }
  return px;
}

test("a tilted screen is told from somebody getting up, a lamp and a bare wall", () => {
  const seen = (list) => {
    const p = new Pan();
    return list.map((o, i) => p.tick(i * 125 + 1, room({ seed: i + 1, ...o }))).includes(true);
  };
  const steps = (f) => [{}, {}, {}, {}, {}, ...[1, 2, 3, 4, 5, 6].map(f), f(6), f(6)];
  assert.ok(seen(steps((k) => ({ up: k * 2 }))), "fast");
  assert.ok(seen(steps((k) => ({ up: -k }))), "slow");
  assert.ok(!seen(steps((k) => ({ person: -k * 4 }))), "gets up");
  assert.ok(!seen(steps((k) => ({ person: -k * 4, bare: true }))), "gets up before a bare wall");
  assert.ok(!seen(steps((k) => ({ person: k > 2 ? null : 0 }))), "gone");
  assert.ok(!seen(steps((k) => ({ light: k > 2 ? 0.4 : 1 }))), "lamp");
  assert.ok(!seen(steps(() => ({}))), "nothing");
});
