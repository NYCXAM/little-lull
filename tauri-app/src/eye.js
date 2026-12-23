/**
 * The window nobody sees that holds the camera open (eye.html). It exists only while the camera is switched on.
 * Every picture is looked at once, here, and dropped: what leaves this file is a handful of numbers a second,
 * sent to the app's own background process on this computer. Nothing is written down.
 */
import { initBridge, onPeer, reportEyes, tellPeers } from "./api.js";
import { Blinks, Dark, Distance, Jump, median, movedShare, Screens } from "./signals.js";

const [W, H] = [640, 480];
const EVERY = 62; // ms between two pictures looked at: about 15 a second
const LIGHT = { every: 60000, soon: 5000, exposure: 312, settle: 1200, read: 1300 }; // now and then the room is read at one fixed exposure
const FACE = "./face";

const canvas = new OffscreenCanvas(W, H);
const paint = canvas.getContext("2d");
const small = new OffscreenCanvas(32, 24).getContext("2d", { willReadFrequently: true });
small.imageSmoothingQuality = "high"; // every pixel counts, not a few picked ones
const blinks = new Blinks();
const distance = new Distance(W);
const screens = new Screens();
const dark = new Dark();
const jump = new Jump();

let state = "starting";
let face = null; // the detector, kept while the window lives
let stream = null;
let run = 0; // grows with every start and stop, so that an old loop ends itself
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
  return { n: 0, faces: 0, eyes: 0, straight: 0, blinks: 0, luma: [], sum: new Float32Array(768) };
}

async function detector() {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks(`${FACE}/wasm`);
  const make = (delegate) => FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${FACE}/face_landmarker.task`, delegate },
    runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true,
  });
  return make("GPU").catch(() => make("CPU"));
}

/** One picture in, a few numbers out. */
function examine(source, now) {
  paint.drawImage(source, 0, 0, W, H);
  small.drawImage(canvas, 0, 0, 32, 24);
  const rgba = small.getImageData(0, 0, 32, 24).data;
  const px = new Uint8Array(768);
  let luma = 0;
  for (let i = 0; i < 768; i++) luma += px[i] = 0.2126 * rgba[4 * i] + 0.7152 * rgba[4 * i + 1] + 0.0722 * rgba[4 * i + 2];
  luma /= 768;

  const r = face.detectForVideo(canvas, now);
  const points = r.faceLandmarks[0];
  let yaw = null, closed = null, iris = 0;
  if (points) {
    const width = (a, b) => Math.hypot((points[a].x - points[b].x) * W, (points[a].y - points[b].y) * H);
    const lids = Object.fromEntries(r.faceBlendshapes[0].categories.map((c) => [c.categoryName, c.score]));
    const m = r.facialTransformationMatrixes[0].data;
    yaw = (Math.atan2(m[8], m[10]) * 180) / Math.PI;
    closed = (lids.eyeBlinkLeft + lids.eyeBlinkRight) / 2;
    iris = Math.max(width(469, 471), width(474, 476)); // the wider one: the far eye looks narrow on a turned head
  }
  look?.rows.push({ yaw, iris });
  if (light) { // a fixed exposure can hide the face, so these pictures tell only about the light
    if (now - light.from > LIGHT.settle) light.list.push(luma);
    return;
  }
  second.n++;
  for (let i = 0; i < 768; i++) second.sum[i] += px[i];
  second.luma.push(luma);
  dark.tick(now, luma);
  if (blinks.tick(now, closed)) second.blinks++;
  if (yaw !== null) {
    second.faces++;
    const turned = Math.abs(yaw - screens.main);
    if (turned < 25) second.eyes++;
    if (turned < 25 && screens.side === "main") second.straight++;
  }
  screens.tick(now, yaw);
  if (screens.side === "main") distance.tick(iris, yaw === null ? 0 : yaw - screens.main);
}

/** Pictures straight from the camera: a hidden window draws no video. */
async function watch(track, mine) {
  let next = 0;
  const step = (source) => {
    const now = performance.now();
    if (now < next) return;
    next = Math.max(next + EVERY, now + EVERY / 2);
    examine(source, now);
  };
  if ("MediaStreamTrackProcessor" in window) {
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    while (mine === run) {
      const { value, done } = await reader.read();
      if (done) break;
      try { step(value); } finally { value.close(); }
    }
    reader.cancel().catch(() => {});
  } else {
    const video = Object.assign(document.createElement("video"), { muted: true, srcObject: stream });
    await video.play();
    while (mine === run && track.readyState === "live") {
      step(video);
      await new Promise((r) => setTimeout(r, EVERY));
    }
  }
}

const WRONG = { NotAllowedError: "denied", SecurityError: "denied", NotFoundError: "missing", OverconstrainedError: "missing", NotReadableError: "busy", AbortError: "busy" };

async function open() {
  const mine = ++run;
  state = "starting";
  try {
    face ??= await detector();
    if (mine !== run) return;
    const got = await navigator.mediaDevices.getUserMedia({ video: { width: W, height: H, frameRate: { ideal: 30 } } });
    if (mine !== run) return got.getTracks().forEach((t) => t.stop());
    stream = got;
    state = "on";
    lit = performance.now() - LIGHT.every + 5000;
    await watch(stream.getVideoTracks()[0], mine);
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
    Object.assign(told, {
      face: round(last.face), moving: round(movedShare(mean, before), 1000), blinks: s.blinks, eyes: s.n ? round(s.eyes / s.n) : 0,
      cm: last.face >= 0.3 ? round(last.cm, 10) : null, luma: s.n ? round(median(s.luma)) : null, room: round(room),
      side: screens.mode, dark: dark.before !== null,
    });
    room = null;
    before = mean; // nothing to compare with after a pause: the exposure was another one
    if (s.n && jump.tick(median(s.luma))) lamp = true;
  }
  const said = await reportEyes(told);
  if (!said) return; // the background process is starting again
  if (JSON.stringify(said.cal) !== JSON.stringify(cal)) {
    cal = said.cal;
    if (cal.k) distance.focal = cal.k / 1.17;
    screens.main = cal.yaw ?? 0;
    screens.second = cal.side ?? screens.main + 60; // not told of a second screen: turning the head is just that
  }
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
    lit = performance.now();
    if (room !== null && was !== null && Math.abs(room - was) > 0.25 * Math.max(room, was)) lamp = true; // it changed: look once more
  }
}
let opening = false;

onPeer((msg) => msg.type === "eye-ask" && answer(msg));
initBridge().then(() => setInterval(report, 1000));
