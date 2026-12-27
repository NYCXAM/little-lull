/**
 * Shared camera analysis engine used identically in-page (Windows) and inside a classic Worker (macOS WKWebView).
 * Every picture is looked at once in memory and dropped: only numbers leave this engine.
 */
import { EVERY, IDLE_EVERY, WIDTH, bodies, detector, draw, lensOf, paced, readFace, watch } from "./lens.js";
import { Blinks, Dark, Distance, ENOUGH, Jump, median, movedShare, Pan, Screens, seated } from "./signals.js";

export const LIGHT = { every: 60000, soon: 5000, exposure: 312, settle: 1200, read: 1300 }; // now and then the room is read at one fixed exposure
export const BODY = { every: 2000, unblinking: 30000 }; // without a face, or with one that does not blink, somebody is looked for
export const WRONG = {
  NotAllowedError: "denied",
  SecurityError: "denied",
  NotFoundError: "missing",
  OverconstrainedError: "missing",
  NotReadableError: "busy",
  AbortError: "busy",
};

/**
 * Decide whether the camera pipeline should run inside a classic Worker.
 * Windows always stays on the in-page path; macOS WKWebView lacks window.MediaStreamTrackProcessor
 * and throttles page timers behind fullscreen apps, so it runs in a classic Worker.
 */
export function shouldUseWorker({
  platform = globalThis.navigator?.platform || "",
  userAgent = globalThis.navigator?.userAgent || "",
  hasWindowProcessor = "MediaStreamTrackProcessor" in globalThis,
  hasWorker = typeof Worker !== "undefined",
  search = globalThis.location?.search || "",
} = {}) {
  const params = new URLSearchParams(search);
  if (params.get("worker") === "1") return Boolean(hasWorker);
  if (params.get("worker") === "0") return false;
  const mac = /Mac/i.test(platform) || /Macintosh|Mac OS X/i.test(userAgent);
  return Boolean(mac && !hasWindowProcessor && hasWorker);
}

const round = (v, k = 100) => (v === null || !Number.isFinite(v) ? null : Math.round(v * k) / k);

export function createEyeEngine(host) {
  const faceBase = host.faceBase ?? "./face";
  const nowFn = host.now ?? (() => performance.now());
  const setTimer = host.setTimeout ?? ((fn, ms) => setTimeout(fn, ms));
  const setEvery = host.setInterval ?? ((fn, ms) => setInterval(fn, ms));
  const clearEvery = host.clearInterval ?? ((id) => clearInterval(id));
  const makeDetector = host.detector ?? (() => detector(faceBase));
  const makeBodies = host.bodies ?? (() => bodies(faceBase));
  const watchTrack = host.watch ?? watch;
  const drawFrame = host.draw ?? draw;
  const makeCanvas = host.makeCanvas ?? ((w, h) => new OffscreenCanvas(w, h));
  const readSmall = host.readSmall ?? ((source) => {
    small.drawImage(source, 0, 0, 32, 24);
    return small.getImageData(0, 0, 32, 24).data;
  });

  const canvas = makeCanvas(WIDTH, 480);
  const smallCanvas = host.readSmall ? null : makeCanvas(32, 24);
  const small = smallCanvas ? smallCanvas.getContext("2d", { willReadFrequently: true }) : null;
  if (small) small.imageSmoothingQuality = "high"; // every pixel counts, not a few picked ones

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
  let active = null; // { track, label, stop }
  let run = 0; // grows with every start and stop, so that an old loop ends itself
  let lens = null; // which camera it is, as a number
  let retry = 0;
  let cal = {};
  let light = null; // { from, list } while the exposure is fixed
  let lit = 0;
  let room = null;
  let lamp = false; // the light jumped: read the room as soon as possible
  let level = null; // the last reading
  let look = null; // { rows } while the calibration is watching
  let second = fresh();
  let before = null; // the small picture of a second ago
  let last = { face: 0, cm: null };
  let opening = false;
  let wantDiag = false;
  let timerId = null;
  let frontAt = 0; // last timestamp when a front-facing face (where blinks are counted) was seen

  function fresh() {
    return { n: 0, faces: 0, eyes: 0, straight: 0, blinks: 0, ms: 0, pan: false, person: null, throttled: false, luma: [], sum: new Float32Array(768) };
  }

  /** One picture in, a few numbers out. */
  function examine(source, now) {
    let input = canvas;
    let dims = canvas;
    if (host.directVideoFrame && typeof VideoFrame !== "undefined" && source instanceof VideoFrame) {
      const w = source.displayWidth || source.codedWidth || WIDTH;
      const h = source.displayHeight || source.codedHeight || 480;
      const high = Math.round((WIDTH * h) / w) || 480;
      input = source;
      dims = { width: WIDTH, height: high };
    } else {
      drawFrame(canvas, source);
    }
    const rgba = readSmall(input);
    const px = new Uint8Array(768);
    let luma = 0;
    for (let i = 0; i < 768; i++) luma += px[i] = 0.2126 * rgba[4 * i] + 0.7152 * rgba[4 * i + 1] + 0.0722 * rgba[4 * i + 2];
    luma /= 768;

    const t0 = nowFn();
    const detected = face.detectForVideo(input, now);
    const dt = Math.max(0, nowFn() - t0);
    const { yaw, closed, iris } = readFace(detected, dims) ?? { yaw: null, closed: null, iris: 0 };
    look?.rows.push({ yaw, iris });
    if (light) { // a fixed exposure can hide the face, so these pictures tell only about the light
      if (now - light.from > LIGHT.settle) light.list.push(luma);
      return;
    }
    second.n++;
    second.ms += dt;
    for (let i = 0; i < 768; i++) second.sum[i] += px[i];
    second.luma.push(luma);
    if (pan.tick(now, px)) second.pan = true;
    dark.tick(now, luma);
    const blinked = blinks.tick(now, closed);
    if (blinked) blinkedAt = now;
    if ((yaw === null || now - blinkedAt > BODY.unblinking) && now - asked >= BODY.every) {
      if (input !== canvas) drawFrame(canvas, source);
      findBody(now);
    }
    if (yaw !== null) {
      second.faces++;
      const turned = Math.abs(yaw - screens.main);
      if (turned < 25) { // a blink counts only where the time counts too, or looking at the second screen would seem full of them
        second.eyes++;
        if (blinked) second.blinks++;
        if (screens.side === "main") frontAt = now;
      }
      if (turned < 25 && screens.side === "main") second.straight++;
    }
    if (host.adaptivePace && !look && now - frontAt >= 1500) second.throttled = true;
    screens.tick(now, yaw);
    if (screens.side === "main") distance.tick(iris, yaw === null ? 0 : yaw - screens.main);
  }

  /** Bent over a book or another computer the face is lost, or its lids read as shut: is there still somebody? */
  function findBody(now) {
    asked = now;
    body ??= makeBodies().then((d) => (body = d), (e) => console.warn("bodies:", e?.message));
    if (body?.detect) second.person = seated(body.detect(canvas).detections.map((d) => d.boundingBox), WIDTH);
  }

  async function open() {
    const mine = ++run;
    state = "starting";
    try {
      face ??= await makeDetector();
      if (mine !== run) return;
      const got = await host.requestTrack();
      if (mine !== run) {
        got?.stop?.();
        got?.track?.stop?.();
        return;
      }
      active = got;
      lens = lensOf(got.label);
      state = "on";
      frontAt = nowFn();
      lit = nowFn() - LIGHT.every + 5000;
      const pace = host.pace ?? paced;
      const interval = host.adaptivePace ? () => (look || nowFn() - frontAt < 1500 ? EVERY : IDLE_EVERY) : () => EVERY;
      await watchTrack(got.track, () => mine === run, pace(examine, interval));
      if (mine === run) throw new DOMException("the camera went away", "NotReadableError");
    } catch (e) {
      if (mine !== run) return;
      console.warn("camera:", e?.name, e?.message);
      close(WRONG[e?.name] || "failed");
      retry = nowFn() + (state === "busy" ? 15000 : 30000);
    }
  }

  function close(as) {
    run++;
    active?.stop?.();
    active?.track?.stop?.();
    active = null;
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

  /** The brightness of the room at the fixed exposure, or null if this camera cannot hold one. */
  async function readLight(ms = LIGHT.read) {
    if (light || !active) return null;
    const mine = (light = { from: Infinity, list: [] });
    const fixed = await (host.expose ? host.expose(LIGHT.exposure) : Promise.resolve(false));
    if (fixed) {
      mine.from = nowFn();
      await new Promise((r) => setTimer(r, LIGHT.settle + ms));
    }
    if (host.expose) await host.expose();
    if (fixed) await new Promise((r) => setTimer(r, 1500)); // back to its own exposure before the face counts again
    if (light === mine) light = null;
    return mine.list.length > 3 ? median(mine.list) : null;
  }

  /** What a calibration step asks for: where the head points and how large the iris is, or how light it is. */
  async function answer({ id, what, ms }) {
    if (!active) return host.tellPeers({ type: "eye-told", id, state });
    if (what === "light") {
      while (light) await new Promise((r) => setTimer(r, 100));
      lit = nowFn(); // the regular reading can wait
      return host.tellPeers({ type: "eye-told", id, state, luma: await readLight(ms) });
    }
    while (light) await new Promise((r) => setTimer(r, 100));
    const mine = (look = { rows: [] });
    await new Promise((r) => setTimer(r, ms));
    if (look === mine) look = null;
    const seen = mine.rows.filter((r) => r.yaw !== null);
    host.tellPeers({
      type: "eye-told", id, state, seen: seen.length / Math.max(1, mine.rows.length),
      yaw: seen.length ? median(seen.map((r) => r.yaw)) : null, iris: seen.length ? median(seen.map((r) => r.iris)) : null,
    });
  }

  function snapshotSecond() {
    const s = second;
    second = fresh();
    const told = { state };
    const mean = s.n ? s.sum.map((v) => v / s.n) : null;
    if (state === "on") {
      if (s.n) last = { face: s.faces / s.n, cm: s.straight ? distance.cm : null }; // a turned head says nothing about the distance
      const low = s.n < ENOUGH;
      Object.assign(told, {
        face: round(last.face), moving: round(movedShare(mean, before), 1000), blinks: low ? 0 : s.blinks, eyes: low ? 0 : round(s.eyes / s.n), slow: low && !s.throttled && s.n > 0,
        cm: last.face >= 0.3 ? round(last.cm, 10) : null, luma: s.n ? round(median(s.luma)) : null, room: round(room),
        side: screens.mode, dark: dark.before !== null, pan: s.pan, person: s.person, lens,
      });
      if (wantDiag) told.diag = { n: s.n, faces: s.faces, ms: s.n ? round(s.ms / s.n, 10) : null };
      room = null;
      before = mean; // nothing to compare with after a pause: the exposure was another one
      if (s.n && jump.tick(median(s.luma))) lamp = true;
    }
    return told;
  }

  async function report() {
    const told = snapshotSecond();
    const said = await host.reportEyes(told);
    if (!said) return; // the background process is starting again
    if ("diag" in said) wantDiag = Boolean(said.diag);
    if (JSON.stringify(said.cal) !== JSON.stringify(cal)) {
      cal = said.cal;
      const focal = cal.k ? cal.k / 1.17 : USUAL;
      if (focal !== distance.focal) distance.list = [];
      distance.focal = focal;
      screens.main = cal.yaw ?? 0;
      screens.second = cal.side ?? screens.main + 60; // not told of a second screen: turning the head is just that
    }
    [screens.border, screens.slack] = said.border ?? [0.5, 0.2];
    const now = nowFn();
    if (!said.run) {
      if (state !== "starting" || active) close("starting");
      retry = 0;
    } else if (!active && state !== "starting" ? now >= retry : !active && !opening) {
      opening = true;
      open().finally(() => (opening = false));
    }
    if (active && !light && !look && now - lit > (lamp ? LIGHT.soon : LIGHT.every)) {
      lit = Infinity;
      lamp = false;
      const was = level;
      room = await readLight().catch(() => null);
      if (room !== null) level = room;
      jump.list = [];
      pan.clear();
      lit = nowFn();
      if (room !== null && was !== null && Math.abs(room - was) > 0.25 * Math.max(room, was)) lamp = true; // it changed: look once more
    }
  }

  function start() {
    if (timerId !== null) return;
    timerId = setEvery(report, 1000);
  }

  function stop() {
    if (timerId !== null) {
      clearEvery(timerId);
      timerId = null;
    }
    close("starting");
  }

  return { start, stop, report, answer, examine, snapshotSecond, open, close, getState: () => state };
}
