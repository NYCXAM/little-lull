// The sound of the focus timer's ring: it climbs with the minutes, and each quarter of an hour is confirmed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dialStep } from "../src/audio.js";

const wind = (theme, from, to) => {
  const step = Math.sign(to - from);
  const heard = [];
  for (let m = from; m !== to; m += step) heard.push({ at: m + step, ...dialStep(theme, m, m + step) });
  return heard;
};

test("every minute is higher than the one before, and the quarters keep to the same climb", () => {
  for (let theme = 0; theme < 11; theme++) {
    const up = wind(theme, 4, 180);
    up.slice(1).forEach((s, i) => assert.ok(s.pitch > up[i].pitch, `${theme} at ${s.at}`));
    assert.deepEqual(up.filter((s) => s.quarter).map((s) => s.at), [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180]);
    assert.deepEqual(wind(theme, 181, 5).reverse(), up, "the same on the way down");
  }
});

test("a quick turn skips minutes, not the quarters", () => {
  assert.ok(dialStep(0, 57, 63).quarter);
  assert.ok(dialStep(0, 63, 57).quarter);
  assert.equal(dialStep(0, 28, 33).pitch, dialStep(0, 29, 30).pitch);
  assert.ok(!dialStep(0, 33, 37).quarter);
  assert.ok(!dialStep(0, 30, 31).quarter); // the quarter it stood on has been heard already
});
