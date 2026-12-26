// The sound of the focus timer's ring: it climbs with the minutes, and rests on a steady note every quarter of an hour.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dialStep } from "../src/audio.js";

const THEMES = [...Array(11).keys()];
const wind = (theme, from, to) => {
  const step = Math.sign(to - from);
  const heard = [];
  for (let m = from; m !== to; m += step) heard.push({ at: m + step, ...dialStep(theme, m, m + step) });
  return heard;
};

test("every minute is higher than the one before, up to three hours", () => {
  for (const theme of THEMES) {
    const ticks = wind(theme, 5, 180).filter((s) => !s.weight);
    ticks.slice(1).forEach((s, i) => assert.ok(s.pitch > ticks[i].pitch, `${theme} at ${s.at}`));
  }
});

test("each quarter of the first hour rests higher than the last, a step below the note before it", () => {
  for (const theme of THEMES) {
    const marks = wind(theme, 4, 60).filter((s) => s.weight);
    assert.deepEqual(marks.map((s) => s.at), [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]);
    for (let q = 2; q < 12; q += 3) {
      assert.ok(marks[q].pitch < marks[q - 1].pitch, `${theme} at ${marks[q].at}`);
      if (q > 2) assert.ok(marks[q].pitch > marks[q - 3].pitch, `${theme} at ${marks[q].at}`);
    }
    const back = wind(theme, 61, 5).filter((s) => s.weight);
    assert.deepEqual(back.map((s) => s.pitch), marks.map((s) => s.pitch).reverse(), "the same tune on the way down");
  }
});

test("a quick turn skips minutes, not their marks", () => {
  assert.equal(dialStep(0, 57, 63).weight, 3);
  assert.equal(dialStep(0, 63, 57).weight, 3);
  assert.equal(dialStep(0, 28, 33).weight, 2);
  assert.equal(dialStep(0, 33, 34).weight, 0);
  assert.equal(dialStep(0, 30, 31).weight, 0); // the mark it stood on has been heard already
  assert.equal(dialStep(0, 7, 5).weight, 1);
});
