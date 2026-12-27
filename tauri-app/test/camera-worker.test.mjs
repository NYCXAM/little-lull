// Platform selection and equivalence between the in-page (Windows) and classic Worker (macOS) camera paths.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createEyeEngine, shouldUseWorker } from "../src/eye-core.js";
import { EVERY, IDLE_EVERY } from "../src/lens.js";
import { bootWorker } from "../src/eye-worker-entry.js";

test("platform selection keeps Windows in-page and puts macOS WKWebView in a Worker", () => {
  assert.equal(shouldUseWorker({ platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0)", hasWindowProcessor: true, hasWorker: true, search: "" }), false);
  assert.equal(shouldUseWorker({ platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0)", hasWindowProcessor: false, hasWorker: true, search: "" }), false);
  assert.equal(shouldUseWorker({ platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", hasWindowProcessor: false, hasWorker: true, search: "" }), true);
  assert.equal(shouldUseWorker({ platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Edg/130.0", hasWindowProcessor: true, hasWorker: true, search: "" }), false);
  assert.equal(shouldUseWorker({ platform: "MacIntel", userAgent: "", hasWindowProcessor: false, hasWorker: false, search: "" }), false);
  assert.equal(shouldUseWorker({ platform: "Win32", userAgent: "", hasWindowProcessor: true, hasWorker: true, search: "?worker=1" }), true);
  assert.equal(shouldUseWorker({ platform: "MacIntel", userAgent: "", hasWindowProcessor: false, hasWorker: true, search: "?worker=0" }), false);
});

/** Build a synthetic MediaPipe FaceLandmarker result with the given yaw (deg), blink score, and iris px width. */
function fakeFaceResult(yawDeg, closed, irisPx) {
  const rad = (yawDeg * Math.PI) / 180;
  const pts = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  pts[469] = { x: 0.4, y: 0.4 };
  pts[471] = { x: 0.4 + irisPx / 640, y: 0.4 };
  pts[474] = { x: 0.6, y: 0.4 };
  pts[476] = { x: 0.6 + irisPx / 640, y: 0.4 };
  const matrix = new Float32Array(16);
  matrix[8] = Math.sin(rad);
  matrix[10] = Math.cos(rad);
  return {
    faceLandmarks: [pts],
    faceBlendshapes: [{ categories: [{ categoryName: "eyeBlinkLeft", score: closed }, { categoryName: "eyeBlinkRight", score: closed }] }],
    facialTransformationMatrixes: [{ data: matrix }],
  };
}

/** Build a deterministic sequence of 11 seconds x 16 frames = 176 frames with blinks, movement, and absence. */
function buildSequence() {
  const seconds = [];
  let t = 1000;
  for (let sec = 0; sec < 11; sec++) {
    const frames = [];
    for (let f = 0; f < 16; f++) {
      t += 62;
      const present = sec < 6;
      const blinking = (sec === 2 && (f === 4 || f === 5)) || (sec === 4 && (f === 8 || f === 9));
      const closed = blinking ? 0.72 : 0.12;
      const luma = sec >= 5 ? 18 : 110;
      const rgba = new Uint8ClampedArray(32 * 24 * 4);
      for (let i = 0; i < 768; i++) {
        const v = luma + ((sec === 3 && i < 200) ? 35 : 0);
        rgba[4 * i] = rgba[4 * i + 1] = rgba[4 * i + 2] = v;
        rgba[4 * i + 3] = 255;
      }
      frames.push({
        now: t,
        rgba,
        face: present ? fakeFaceResult(3, closed, 13.5) : { faceLandmarks: [], faceBlendshapes: [], facialTransformationMatrixes: [] },
        person: sec >= 6 && sec < 9,
      });
    }
    seconds.push(frames);
  }
  return seconds;
}

/** Run the sequence directly through createEyeEngine (in-page path) vs via a message-passing Worker scope. */
async function runWithEngine(sequence, viaMessagePort) {
  let clock = 900;
  let currentFrame = null;
  const reports = [];
  const track = { label: "Synthetic Camera", stopped: false, stop() { this.stopped = true; } };

  const makeHost = (reportEyes, requestTrack) => ({
    faceBase: "./face",
    now: () => clock,
    setTimeout: (fn) => { fn(); return 1; },
    setInterval: () => 1,
    clearInterval: () => {},
    makeCanvas: (w, h) => ({ width: w, height: h }),
    draw: () => {},
    readSmall: () => currentFrame.rgba,
    detector: async () => ({ detectForVideo: () => currentFrame.face }),
    bodies: async () => ({ detect: () => ({ detections: currentFrame.person ? [{ boundingBox: { width: 240 } }] : [] }) }),
    pace: (step) => (frame) => step(frame, frame.now),
    watch: async (_track, going, step) => {
      // Wait for driver to push each second's frames through pump().
      driver.step = step;
      driver.going = going;
      await new Promise((resolve) => { driver.finish = resolve; });
    },
    expose: async () => false,
    tellPeers: () => {},
    reportEyes,
    requestTrack,
  });

  const driver = { step: null, going: () => false, finish: null };
  let engine;

  if (!viaMessagePort) {
    engine = createEyeEngine(makeHost(
      async (told) => { reports.push(told); return { run: true, cal: { k: 810, yaw: 0 }, border: [0.5, 0.2] }; },
      async () => ({ track, label: track.label, stop: () => track.stop() }),
    ));
  } else {
    // Wire the Worker's message protocol (need-track / track / fetch /api/camera) over a pair of handlers.
    let workerOnMessage = null;
    const pageReceive = (msg) => {
      if (msg.type === "need-track") {
        queueMicrotask(() => workerOnMessage({ data: { type: "track", seq: msg.seq, track, label: track.label } }));
      }
    };
    const fakeScope = {
      postMessage: (msg) => pageReceive(msg),
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      fetch: async (_url, opts) => {
        reports.push(JSON.parse(opts.body));
        return { ok: true, json: async () => ({ run: true, cal: { k: 810, yaw: 0 }, border: [0.5, 0.2] }) };
      },
      set onmessage(fn) { workerOnMessage = fn; },
      get onmessage() { return workerOnMessage; },
    };
    let pendingTrack = null;
    let seq = 0;
    const requestTrack = () => new Promise((resolve, reject) => {
      pendingTrack = { seq: ++seq, resolve, reject };
      fakeScope.postMessage({ type: "need-track", seq });
    });
    workerOnMessage = (ev) => {
      if (ev.data.type === "track" && pendingTrack?.seq === ev.data.seq) {
        const p = pendingTrack;
        pendingTrack = null;
        p.resolve({ track: ev.data.track, label: ev.data.label, stop: () => ev.data.track.stop() });
      }
    };
    engine = createEyeEngine(makeHost(
      async (told) => {
        const res = await fakeScope.fetch("http://127.0.0.1:1/api/camera", { method: "POST", body: JSON.stringify(told) });
        return res.json();
      },
      requestTrack,
    ));
  }

  // Tick 0 triggers open()
  await engine.report();
  for (let i = 0; i < 10 && !driver.step; i++) await new Promise((r) => setTimeout(r, 5));
  assert.ok(driver.step, "camera loop started");

  for (const frames of sequence) {
    for (const f of frames) {
      clock = f.now;
      currentFrame = f;
      driver.step(f);
    }
    await engine.report();
  }
  engine.stop();
  driver.finish?.();
  assert.equal(track.stopped, true, "camera track stopped on close");
  return reports;
}

test("in-page and Worker camera paths produce identical reports on the same frame sequence", async () => {
  const sequence = buildSequence();
  const pageReports = await runWithEngine(sequence, false);
  const workerReports = await runWithEngine(sequence, true);
  assert.equal(pageReports.length, 12);
  assert.deepEqual(workerReports, pageReports);
  // Sanity-check the computed metrics themselves.
  const active = pageReports.slice(1);
  assert.equal(active[0].face, 1);
  assert.ok(active[0].cm > 55 && active[0].cm < 65, `distance ${active[0].cm}`);
  assert.equal(active.reduce((s, r) => s + (r.blinks || 0), 0), 2, "both synthetic blinks counted");
  assert.ok(active[3].moving > 0.2, "movement detected");
  assert.equal(active[6].face, 0);
  assert.ok(active.slice(6, 9).some((r) => r.person === true), "seated person detected when face is absent");
  assert.ok(active.slice(9).some((r) => r.person === false), "empty chair detected");
});

test("bootWorker stops stale tracks and reports shutdown cleanly", () => {
  const posted = [];
  const scope = {
    postMessage: (m) => posted.push(m),
    setTimeout,
    fetch: async () => ({ ok: false }),
    onmessage: null,
  };
  bootWorker(scope);
  let stopped = false;
  scope.onmessage({ data: { type: "track", seq: 99, track: { stop() { stopped = true; } }, label: "Late" } });
  assert.equal(stopped, true, "late or unexpected track is stopped immediately");
  scope.onmessage({ data: { type: "shutdown" } });
});

test("directVideoFrame skips 640x480 canvas draw for face frames and still matches reports", async () => {
  class FakeVideoFrame {
    constructor(f) { Object.assign(this, f); this.displayWidth = 640; this.displayHeight = 480; }
  }
  const prevVF = globalThis.VideoFrame;
  globalThis.VideoFrame = FakeVideoFrame;
  try {
    const sequence = buildSequence();
    const canvasReports = await runWithEngine(sequence, false);
    let clock = 900;
    let currentFrame = null;
    let drawCalls = 0;
    const reports = [];
    const track = { label: "Synthetic Camera", stopped: false, stop() { this.stopped = true; } };
    const driver = { step: null, finish: null };
    const engine = createEyeEngine({
      faceBase: "./face",
      directVideoFrame: true,
      now: () => clock,
      setTimeout: (fn) => { fn(); return 1; },
      setInterval: () => 1,
      clearInterval: () => {},
      makeCanvas: (w, h) => ({ width: w, height: h }),
      draw: () => { drawCalls++; },
      readSmall: () => currentFrame.rgba,
      detector: async () => ({ detectForVideo: (input) => { assert.ok(input instanceof FakeVideoFrame); return currentFrame.face; } }),
      bodies: async () => ({ detect: () => ({ detections: currentFrame.person ? [{ boundingBox: { width: 240 } }] : [] }) }),
      pace: (step) => (frame) => step(frame, frame.now),
      watch: async (_track, _going, step) => { driver.step = step; await new Promise((r) => { driver.finish = r; }); },
      expose: async () => false,
      tellPeers: () => {},
      reportEyes: async (told) => { reports.push(told); return { run: true, cal: { k: 810, yaw: 0 }, border: [0.5, 0.2] }; },
      requestTrack: async () => ({ track, label: track.label, stop: () => track.stop() }),
    });
    await engine.report();
    for (let i = 0; i < 10 && !driver.step; i++) await new Promise((r) => setTimeout(r, 5));
    for (const frames of sequence) {
      for (const f of frames) {
        clock = f.now;
        currentFrame = f;
        driver.step(new FakeVideoFrame(f));
      }
      await engine.report();
    }
    engine.stop();
    driver.finish?.();
    assert.deepEqual(reports, canvasReports);
    assert.ok(drawCalls <= 5, `expected draw only on rare body fallback, got ${drawCalls}`);
  } finally {
    if (prevVF === undefined) delete globalThis.VideoFrame;
    else globalThis.VideoFrame = prevVF;
  }
});

test("macOS adaptivePace lowers to 5 fps when no face or turned away and restores 15 fps immediately on return", async () => {
  const emptyRgba = new Uint8ClampedArray(32 * 24 * 4).fill(110);
  for (const adaptive of [true, false]) {
    let clock = 1000;
    let currentFace = fakeFaceResult(2, 0.1, 13.5);
    const intervals = [];
    const reports = [];
    const driver = { step: null, interval: null, finish: null };
    const track = { label: "Synthetic Camera", stop() {} };
    const engine = createEyeEngine({
      faceBase: "./face",
      adaptivePace: adaptive,
      now: () => clock,
      setTimeout: (fn) => { fn(); return 1; },
      setInterval: () => 1,
      clearInterval: () => {},
      makeCanvas: (w, h) => ({ width: w, height: h }),
      draw: () => {},
      readSmall: () => emptyRgba,
      detector: async () => ({ detectForVideo: () => currentFace }),
      bodies: async () => ({ detect: () => ({ detections: [] }) }),
      pace: (step, interval) => {
        driver.interval = interval;
        return (frame) => {
          step(frame, clock);
          intervals.push(interval());
        };
      },
      watch: async (_track, _going, step) => { driver.step = step; await new Promise((r) => { driver.finish = r; }); },
      expose: async () => false,
      tellPeers: () => {},
      reportEyes: async (told) => { reports.push(told); return { run: true, cal: { k: 810, yaw: 0 }, border: [0.5, 0.2] }; },
      requestTrack: async () => ({ track, label: track.label, stop: () => {} }),
    });
    await engine.report();
    for (let i = 0; i < 10 && !driver.step; i++) await new Promise((r) => setTimeout(r, 5));

    // Front face -> full 15 fps (62 ms)
    clock = 1200;
    driver.step({});
    assert.equal(intervals.at(-1), EVERY);

    // No face for 2 seconds -> macOS adaptive switches to 5 fps (200 ms), Windows stays 62 ms
    currentFace = { faceLandmarks: [], faceBlendshapes: [], facialTransformationMatrixes: [] };
    clock = 3000;
    driver.step({});
    assert.equal(intervals.at(-1), adaptive ? IDLE_EVERY : EVERY);
    await engine.report();
    const idleReport = reports.at(-1);
    if (adaptive) assert.equal(idleReport.slow, false, "intentional 5 fps throttle must not flag slow camera");

    // Front face returns -> immediately back to 15 fps (62 ms) on that very frame
    currentFace = fakeFaceResult(4, 0.1, 13.5);
    clock = 3200;
    driver.step({});
    assert.equal(intervals.at(-1), EVERY);

    // Head turned >= 25 deg (not counting blinks) for 2 seconds -> macOS drops to 5 fps again
    currentFace = fakeFaceResult(35, 0.1, 13.5);
    clock = 5000;
    driver.step({});
    assert.equal(intervals.at(-1), adaptive ? IDLE_EVERY : EVERY);

    engine.stop();
    driver.finish?.();
  }
});
