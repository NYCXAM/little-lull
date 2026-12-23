/**
 * Keeps the endless animations (landscape, animals, falling leaves) to the frame rate chosen in the settings.
 * Left alone, a browser redraws them as often as the monitor refreshes, up to 180 times a second or more.
 * They are held at rate 0 and moved on by hand, so `.paused` and `.asleep` still stop them.
 * Short ones, such as a card sliding in, run by themselves.
 */
export const RATES = [30, 60, 120];

let wanted = 0;
let timer = 0;
let last = 0;

function tick() {
  const now = performance.now();
  const passed = now - last;
  last = now;
  for (const a of document.getAnimations()) {
    if (a.playState !== "running") continue;
    if (a.playbackRate !== 0) {
      if (a.effect.getComputedTiming().iterations !== Infinity) continue;
      a.playbackRate = 0;
    }
    a.currentTime += passed;
  }
}

function release() {
  clearInterval(timer);
  timer = 0;
  for (const a of document.getAnimations()) if (a.playbackRate === 0) a.playbackRate = 1;
}

/** The monitor's own rate: the middle one of a few dozen frame gaps. */
const refreshRate = () => new Promise((done) => {
  const gaps = [];
  let before = 0;
  requestAnimationFrame(function next(t) {
    if (before) gaps.push(t - before);
    before = t;
    if (gaps.length < 24) return requestAnimationFrame(next);
    done(1000 / gaps.sort((a, b) => a - b)[12]);
  });
});

async function apply() {
  release();
  if (document.hidden || !wanted) return;
  const rate = wanted;
  const screen = await refreshRate();
  if (rate !== wanted || timer || document.hidden) return;
  if (rate > screen * 0.95) return; // the monitor is no faster than that anyway
  last = performance.now();
  timer = setInterval(tick, 1000 / rate);
}

export function limitFrames(rate) {
  const next = RATES.includes(Number(rate)) ? Number(rate) : 60;
  if (next === wanted) return;
  if (!wanted) document.addEventListener("visibilitychange", apply);
  wanted = next;
  apply();
}
