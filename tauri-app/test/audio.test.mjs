// The sound of the focus timer's ring: it moves away from the theme's note and comes back, and never just climbs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dialStep } from "../src/audio.js";

const marks = (theme, from, to) => {
  const step = Math.sign(to - from);
  const heard = [];
  for (let m = from; m !== to; m += step) heard.push(dialStep(theme, m, m + step));
  return heard.filter((s) => s.weight).map((s) => s.pitch);
};

test("wound up or down, the ring is home at every quarter of an hour", () => {
  for (let theme = 0; theme < 11; theme++)
    for (const [from, to] of [[5, 180], [180, 5]]) {
      const heard = marks(theme, from, to);
      assert.equal(heard.length, 35);
      assert.equal(heard.at(-1), 1);
      for (let i = 0; i + 3 <= heard.length; i++) assert.ok(heard.slice(i, i + 3).includes(1), `${theme}: ${heard}`);
    }
});

test("a quick turn skips minutes, not their marks", () => {
  assert.equal(dialStep(0, 57, 63).weight, 3);
  assert.equal(dialStep(0, 63, 57).weight, 3);
  assert.equal(dialStep(0, 28, 33).weight, 2);
  assert.equal(dialStep(0, 33, 34).weight, 0);
  assert.equal(dialStep(0, 30, 31).weight, 0); // the mark it stood on has been heard already
  assert.equal(dialStep(0, 7, 5).weight, 2);
});
