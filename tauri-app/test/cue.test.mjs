import test from "node:test";
import assert from "node:assert/strict";
import { createCueTimer, dismissCue, LEAVE_DISMISS_MS, MOVE_DISMISS_MS } from "../src/cue-timer.js";

function fakeClock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    advance(ms) {
      const target = now + ms;
      while (true) {
        let soonest = null;
        for (const [id, t] of timers) {
          if (t.at <= target && (!soonest || t.at < soonest.at)) soonest = { id, ...t };
        }
        if (!soonest) break;
        now = soonest.at;
        timers.delete(soonest.id);
        soonest.fn();
      }
      now = target;
    },
    pending() {
      return timers.size;
    },
  };
}

test("cue timer dismisses fresh card in 14 s even after prior card hid without mouseleave", () => {
  const clock = fakeClock();
  let expired = 0;
  const timer = createCueTimer({ setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, onExpire: () => expired++ });

  // Card 1 appears, pointer moves over it, user clicks snooze and card hides without mouseleave.
  timer.arm(14000);
  clock.advance(2000);
  timer.onMove();
  timer.disarm();
  assert.equal(clock.pending(), 0);

  // Card 2 appears later with nobody touching it: must still expire at 14.0 s.
  timer.arm(14000);
  clock.advance(13999);
  assert.equal(expired, 0);
  clock.advance(1);
  assert.equal(expired, 1);
  assert.equal(timer.isArmed(), false);
});

test("pointer movement extends armed card to 30 s and leaving sets 7 s", () => {
  const clock = fakeClock();
  let expired = 0;
  const timer = createCueTimer({ setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, onExpire: () => expired++ });

  timer.arm(14000);
  clock.advance(10000);
  timer.onMove();
  clock.advance(20000);
  assert.equal(expired, 0);
  timer.onMove();
  clock.advance(MOVE_DISMISS_MS - 1);
  assert.equal(expired, 0);

  timer.onLeave();
  clock.advance(LEAVE_DISMISS_MS - 1);
  assert.equal(expired, 0);
  clock.advance(1);
  assert.equal(expired, 1);
});

test("check-in card without auto-dismiss never gains a timer from mouse movement or leave", () => {
  const clock = fakeClock();
  let expired = 0;
  const timer = createCueTimer({ setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, onExpire: () => expired++ });

  timer.arm(0);
  assert.equal(timer.isArmed(), false);
  timer.onMove();
  timer.onLeave();
  assert.equal(clock.pending(), 0);
  clock.advance(120000);
  assert.equal(expired, 0);
});

test("dismissCue still hides the cue window when fade action throws", async () => {
  let faded = 0;
  let hidden = 0;
  await dismissCue({
    hasPrompt: true,
    fade: async () => {
      faded++;
      throw new Error("bridge unavailable");
    },
    hide: async () => {
      hidden++;
    },
  });
  assert.equal(faded, 1);
  assert.equal(hidden, 1);
});
