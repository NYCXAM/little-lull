/**
 * The window nobody sees that holds the camera open (eye.html). It exists only while the camera is switched on.
 * Every picture is looked at once, here, and dropped: what leaves this file is a handful of numbers a second,
 * sent to the app's own background process on this computer. Nothing is written down.
 */
import { initBridge, onPeer, reportEyes, tellPeers } from "./api.js";
import { WANTED, WIDTH, bodies, detector, draw, lensOf, paced, readFace, watch } from "./lens.js";
import { Blinks, Dark, Distance, ENOUGH, Jump, median, movedShare, Pan, Screens, seated } from "./signals.js";

const LIGHT = { every: 60000, soon: 5000, exposure: 312, settle: 1200, read: 1300 }; // now and then the room is read at one fixed exposure

const BODY = { every: 2000, unblinking: 30000 }; // without a face, or with one that does not blink, somebody is looked for

const canvas = new OffscreenCanvas(WIDTH, 480);
const small = new OffscreenCanvas(32, 24).getContext("2d", { willReadFrequently: true });
small.imageSmoothingQuality = "high"; // every pixel counts, not a few picked ones
const blinks = new Blinks();
const distance = new Distance(WIDTH);
const screens = new Screens();
const dark = new Dark();
const jump = new Jump();
const pan = new Pan();
const USUAL = distance.focal; // of a lens nobody measured

let state = "starting";
let face = null; // the detector, kept while the window lives
let body = null; // finds people without a face; loaded when it is first needed
let asked = 0;
let blinkedAt = 0;
let stream = null;
let run = 0; // grows with every start and stop, so that an old loop ends itself
let lens = null; // which camera it is, as a number
let retry = 0;
let cal = {};
let light = null; // { from, list, ask } while the exposure is fixed
let lit = 0;
let room = null;
let lamp = false; // the light jumped: read the room as soon as possible
let level = null; // the last reading
let look = null; // { until, rows, id } while the calibration is watching
let second = fresh();
let before = null; // the small picture of a second ago
let last = { face: 0, cm: null };

function fresh() {
  return { n: 0, faces: 0, eyes: 0, straight: 0, blinks: 0, pan: false, person: null, luma: [], sum: new Float32Array(768) };
}

/** One picture in, a few numbers out. */
function examine(source, now) {
  draw(canvas, source);
  small.drawImage(canvas, 0, 0, 32, 24);
  const rgba = small.getImageData(0, 0, 32, 24).data;
  const px = new Uint8Array(768);
  let luma = 0;
  for (let i = 0; i < 768; i++) luma += px[i] = 0.2126 * rgba[4 * i] + 0.7152 * rgba[4 * i + 1] + 0.0722 * rgba[4 * i + 2];
  luma /= 768;

  const { yaw, closed, iris } = readFace(face.detectForVideo(canvas, now), canvas) ?? { yaw: null, closed: null, iris: 0 };
  look?.rows.push({ yaw, iris });
  if (light) { // a fixed exposure can hide the face, so these pictures tell only about the light
    if (now - light.from > LIGHT.settle) light.list.push(luma);
    return;
  }
  second.n++;
  for (let i = 0; i < 768; i++) second.sum[i] += px[i];
  second.luma.push(luma);
  if (pan.tick(now, px)) second.pan = true;
  dark.tick(now, luma);
  const blinked = blinks.tick(now, closed);
  if (blinked) blinkedAt = now;
  if ((yaw === null || now - blinkedAt > BODY.unblinking) && now - asked >= BODY.every) findBody(now);
  if (yaw !== null) {
    second.faces++;
    const turned = Math.abs(yaw - screens.main);
    if (turned < 25) { // a blink counts only where the time counts too, or looking at the second screen would seem full of them
      second.eyes++;
      if (blinked) second.blinks++;
    }
    if (turned < 25 && screens.side === "main") second.straight++;
  }
  screens.tick(now, yaw);
  if (screens.side === "main") distance.tick(iris, yaw === null ? 0 : yaw - screens.main);
}

/** Bent over a book or another computer the face is lost, or its lids read as shut: is there still somebody? */
function findBody(now) {
  asked = now;
  body ??= bodies().then((d) => (body = d), (e) => console.warn("bodies:", e?.message));
  if (body.detect) second.person = seated(body.detect(canvas).detections.map((d) => d.boundingBox), WIDTH);
}

const WRONG = { NotAllowedError: "denied", SecurityError: "denied", NotFoundError: "missing", OverconstrainedError: "missing", NotReadableError: "busy", AbortError: "busy" };

async function open() {
  const mine = ++run;
  state = "starting";
  try {
    face ??= await detector();
    if (mine !== run) return;
    const got = await navigator.mediaDevices.getUserMedia(WANTED);
    if (mine !== run) return got.getTracks().forEach((t) => t.stop());
    stream = got;
    lens = lensOf(got.getVideoTracks()[0].label);
    state = "on";
    lit = performance.now() - LIGHT.every + 5000;
    await watch(stream.getVideoTracks()[0], () => mine === run, paced(examine));
    if (mine === run) throw new DOMException("the camera went away", "NotReadableError");
  } catch (e) {
    if (mine !== run) return;
    console.warn("camera:", e?.name, e?.message);
    close(WRONG[e?.name] || "failed");
    retry = performance.now() + (state === "busy" ? 15000 : 30000);
  }
}

function close(as) {
  run++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  light = null;
  room = level = null;
  lamp = false;
  before = null;
  jump.list = [];
  pan.clear();
  distance.list = [];
  second = fresh();
  last = { face: 0, cm: null };
  state = as;
}

/** Ask for a fixed exposure, or for the camera's own (no time given). */
async function expose(time) {
  const track = stream?.getVideoTracks()[0];
  const can = track?.getCapabilities?.() ?? {};
  if (!can.exposureMode?.includes("manual") || !can.exposureTime) return false;
  const wanted = time
    ? { exposureMode: "manual", exposureTime: Math.min(can.exposureTime.max, Math.max(can.exposureTime.min, time)) }
    : { exposureMode: "continuous" };
  return track.applyConstraints({ advanced: [wanted] }).then(() => true, () => false);
}

/** The brightness of the room at the fixed exposure, or null if this camera cannot hold one. */
async function readLight(ms = LIGHT.read) {
  if (light || !stream) return null;
  const mine = (light = { from: Infinity, list: [] });
  const fixed = await expose(LIGHT.exposure);
  if (fixed) {
    mine.from = performance.now();
    await new Promise((r) => setTimeout(r, LIGHT.settle + ms));
  }
  await expose();
  if (fixed) await new Promise((r) => setTimeout(r, 1500)); // back to its own exposure before the face counts again
  if (light === mine) light = null;
  return mine.list.length > 3 ? median(mine.list) : null;
}

/** What a calibration step asks for: where the head points and how large the iris is, or how light it is. */
async function answer({ id, what, ms }) {
  if (!stream) return tellPeers({ type: "eye-told", id, state });
  if (what === "light") {
    while (light) await new Promise((r) => setTimeout(r, 100));
    lit = performance.now(); // the regular reading can wait
    return tellPeers({ type: "eye-told", id, state, luma: await readLight(ms) });
  }
  while (light) await new Promise((r) => setTimeout(r, 100));
  const mine = (look = { rows: [] });
  await new Promise((r) => setTimeout(r, ms));
  if (look === mine) look = null;
  const seen = mine.rows.filter((r) => r.yaw !== null);
  tellPeers({
    type: "eye-told", id, state, seen: seen.length / Math.max(1, mine.rows.length),
    yaw: seen.length ? median(seen.map((r) => r.yaw)) : null, iris: seen.length ? median(seen.map((r) => r.iris)) : null,
  });
}

const round = (v, k = 100) => (v === null || !Number.isFinite(v) ? null : Math.round(v * k) / k);

async function report() {
  const s = second;
  second = fresh();
  const told = { state };
  const mean = s.n ? s.sum.map((v) => v / s.n) : null;
  if (state === "on") {
    if (s.n) last = { face: s.faces / s.n, cm: s.straight ? distance.cm : null }; // a turned head says nothing about the distance
    const slow = s.n < ENOUGH;
    Object.assign(told, {
      face: round(last.face), moving: round(movedShare(mean, before), 1000), blinks: slow ? 0 : s.blinks, eyes: slow ? 0 : round(s.eyes / s.n), slow: slow && s.n > 0,
      cm: last.face >= 0.3 ? round(last.cm, 10) : null, luma: s.n ? round(median(s.luma)) : null, room: round(room),
      side: screens.mode, dark: dark.before !== null, pan: s.pan, person: s.person, lens,
    });
    room = null;
    before = mean; // nothing to compare with after a pause: the exposure was another one
    if (s.n && jump.tick(median(s.luma))) lamp = true;
  }
  const said = await reportEyes(told);
  if (!said) return; // the background process is starting again
  if (JSON.stringify(said.cal) !== JSON.stringify(cal)) {
    cal = said.cal;
    const focal = cal.k ? cal.k / 1.17 : USUAL;
    if (focal !== distance.focal) distance.list = [];
    distance.focal = focal;
    screens.main = cal.yaw ?? 0;
    screens.second = cal.side ?? screens.main + 60; // not told of a second screen: turning the head is just that
  }
  [screens.border, screens.slack] = said.border ?? [0.5, 0.2];
  const now = performance.now();
  if (!said.run) {
    if (state !== "starting" || stream) close("starting");
    retry = 0;
  } else if (!stream && state !== "starting" ? now >= retry : !stream && !opening) {
    opening = true;
    open().finally(() => (opening = false));
  }
  if (stream && !light && !look && now - lit > (lamp ? LIGHT.soon : LIGHT.every)) {
    lit = Infinity;
    lamp = false;
    const was = level;
    room = await readLight().catch(() => null);
    if (room !== null) level = room;
    jump.list = [];
    pan.clear();
    lit = performance.now();
    if (room !== null && was !== null && Math.abs(room - was) > 0.25 * Math.max(room, was)) lamp = true; // it changed: look once more
  }
}
let opening = false;

onPeer((msg) => msg.type === "eye-ask" && answer(msg));
initBridge().then(() => setInterval(report, 1000));
