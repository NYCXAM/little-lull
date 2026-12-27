/**
 * Keeps the endless animations (landscape, animals, falling leaves) to the frame rate chosen in the settings.
 * Left alone, a browser redraws them as often as the monitor refreshes, up to 180 times a second or more.
 * They are held at rate 0 and moved on by hand, so `.paused` and `.asleep` still stop them.
 * Short ones, such as a card sliding in, run by themselves.
 *
 * On a Mac an animation at rate 0 still counts as running, and the whole window is drawn again for it 60 times a
 * second. There they are paused in earnest between the steps, and nothing steps while the page is asleep. The drawings,
 * by far the dearest to draw again and slow in all they do, take at most 30 steps a second,
 * and fewer where drawingsPerSecond() says so.
 */
export const RATES = [30, 60, 120];

const LOOK_MS = 250;

let wanted = 0;
let timer = 0;
let last = 0;
let mac = false;
let asleep = false;
let stopped = new WeakSet(); // on a Mac: those the style sheet wants to stand still
let looked = 0;
let drawn = 0; // when the drawings moved last
let step = 0;
let steps = 60;
let most = 30;
let every = 1; // the drawings move once in so many steps
let slept = 0;
let sleptFrom = 0; // since when, 0 while things move

/** How long the movements of this page have been going, without the time they stood still on a Mac. */
export const sceneTime = () => (sleptFrom || document.timeline.currentTime) - slept;

const endless = (a) => a.effect?.getComputedTiming().iterations === Infinity;

function tickMac() {
  const now = performance.now();
  const passed = now - last;
  last = now;
  const draw = ++step % every === 0;
  const waited = now - drawn;
  if (draw) drawn = now;
  const all = document.getAnimations().filter(endless);
  // Once paused by hand, an animation no longer follows its style (`.paused`), so that is looked up now and then.
  const look = now - looked >= LOOK_MS;
  if (look) {
    looked = now;
    stopped = new WeakSet(all.filter((a) => getComputedStyle(a.effect.target, a.effect.pseudoElement).animationPlayState === "paused"));
  }
  for (const a of all) {
    if (stopped.has(a)) continue;
    if (a.playState === "running") a.pause();
    if (!a.effect.target.ownerSVGElement) a.currentTime += passed;
    else if (draw) a.currentTime += waited;
  }
}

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

/** Held animations stay paused, so that none of them starts again by itself while the page sleeps. */
async function applyMac() {
  clearInterval(timer);
  timer = 0;
  const still = () => document.hidden || document.body.classList.contains("asleep");
  if (still()) {
    sleptFrom ||= performance.now();
    return;
  }
  if (sleptFrom) slept += performance.now() - sleptFrom;
  sleptFrom = 0;
  if (!wanted) return;
  const rate = wanted;
  const screen = await refreshRate();
  if (rate !== wanted || timer || still()) return;
  last = drawn = performance.now();
  looked = 0;
  steps = Math.min(rate, screen);
  drawingsPerSecond(most);
  timer = setInterval(tickMac, 1000 / steps);
}

/** On a Mac only. */
export function drawingsPerSecond(n) {
  most = n;
  every = Math.max(1, Math.round(steps / most));
}

/** Stops every movement on the page, or lets it go on from where it stood. */
export function sleepPage(on) {
  if (document.body.classList.toggle("asleep", on) === asleep) return;
  asleep = on;
  if (mac) applyMac();
}

async function apply() {
  if (mac) return applyMac();
  release();
  if (document.hidden || !wanted) return;
  const rate = wanted;
  const screen = await refreshRate();
  if (rate !== wanted || timer || document.hidden) return;
  if (rate > screen * 0.95) return; // the monitor is no faster than that anyway
  last = performance.now();
  timer = setInterval(tick, 1000 / rate);
}

export function limitFrames(rate, onMac = false) {
  const next = RATES.includes(Number(rate)) ? Number(rate) : 60;
  if (next === wanted && onMac === mac) return;
  if (onMac !== mac) release();
  mac = onMac;
  if (!wanted) document.addEventListener("visibilitychange", apply);
  wanted = next;
  apply();
}
