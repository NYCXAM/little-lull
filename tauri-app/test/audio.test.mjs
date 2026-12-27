import test from "node:test";
import assert from "node:assert/strict";
import { createIdleSuspender, IDLE_SUSPEND_MS } from "../src/audio.js";

function fakeClock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    now: () => now,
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
  };
}

test("macOS idle suspender waits past long melody end plus 20 s before suspending", () => {
  const clock = fakeClock();
  let suspends = 0;
  const ac = {
    state: "running",
    currentTime: 10.0,
    suspend: async () => {
      suspends++;
      ac.state = "suspended";
    },
  };
  const s = createIdleSuspender({
    idleMs: IDLE_SUSPEND_MS,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    getContext: () => ac,
    isEnabled: () => true,
  });

  // Schedule a 2.5 s melody starting now (ends at currentTime + 2.5 s).
  s.hold(ac, 12.5);
  clock.advance(2500); // melody finishes
  assert.equal(suspends, 0, "must never suspend mid-melody");
  clock.advance(IDLE_SUSPEND_MS - 1);
  assert.equal(suspends, 0, "still inside 20 s quiet window");
  clock.advance(1);
  assert.equal(suspends, 1, "suspends after 20 s of silence past melody end");
  assert.equal(ac.state, "suspended");

  // Next sound resumes and pushes out the idle timer again.
  ac.state = "running";
  ac.currentTime = 35.0;
  s.hold(ac, 35.3);
  clock.advance(15000);
  s.hold(ac, 35.5); // another sound resets the 20 s quiet window
  clock.advance(15000);
  assert.equal(suspends, 1, "second sound extended the quiet window");
  clock.advance(6000);
  assert.equal(suspends, 2, "suspends again 20 s after the second sound");
});

test("Windows leaves AudioContext unsuspended", () => {
  const clock = fakeClock();
  let suspends = 0;
  const ac = { state: "running", currentTime: 1.0, suspend: async () => { suspends++; } };
  const s = createIdleSuspender({
    idleMs: IDLE_SUSPEND_MS,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    getContext: () => ac,
    isEnabled: () => false,
  });

  s.hold(ac, 1.5);
  clock.advance(60000);
  assert.equal(suspends, 0);
});
