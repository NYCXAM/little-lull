import { test } from "node:test";
import assert from "node:assert/strict";
import { dozes, widgetDozes } from "../src/doze.js";

test("when the landscape of the main window may stand still", () => {
  const at = (now, more) => dozes({ now, touched: 0, focused: true, ...more });
  assert.deepEqual([at(59999), at(60000)], [false, true], "in front, but nobody touches it");
  assert.equal(at(600000, { watching: true }), false, "unless it is there to be watched");
  assert.deepEqual([at(100000, { focused: false, leftAt: 90001 }), at(100000, { focused: false, leftAt: 90000 })], [false, true], "behind another window");
  assert.equal(at(100000, { focused: false, leftAt: 90000, watching: true }), true, "a watched one too");
  assert.equal(at(100000, { focused: false, leftAt: 5000, touched: 95000 }), false, "the pointer went over it");
  assert.equal(at(0, { hidden: true, watching: true }), true);
});

test("when the widget may stand still", () => {
  assert.deepEqual([widgetDozes({}), widgetDozes({ quiet: 59 }), widgetDozes({ quiet: 60 })], [false, false, true]);
  assert.deepEqual([widgetDozes({ quiet: 90, resting: true }), widgetDozes({ quiet: 90, over: true })], [false, false], "a break is taken with the hands off");
});
