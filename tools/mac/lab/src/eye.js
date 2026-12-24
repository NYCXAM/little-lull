/**
 * Camera probe page (A2 / A3 / A4).
 * Reuses tauri-app/src/lens.js and tauri-app/face/face_landmarker.task under the exact CSP of tauri-app/eye.html.
 * Camera is NEVER opened automatically on load; only started on explicit command from the Lab UI / harness.
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { WANTED, WIDTH, detector, draw, paced, readFace, watch } from "@repo-lens";

const cspViolations = [];
document.addEventListener("securitypolicyviolation", (ev) => {
  const entry = {
    ts: Date.now(),
    blockedURI: ev.blockedURI,
    violatedDirective: ev.violatedDirective,
    effectiveDirective: ev.effectiveDirective,
    sourceFile: ev.sourceFile || "",
  };
  cspViolations.push(entry);
  invoke("report_eye_event", {
    kind: "csp_violation",
    payload: entry,
  }).catch(() => {});
});

function envSnapshot() {
  return {
    origin: window.location.origin,
    href: window.location.href,
    isSecureContext: window.isSecureContext,
    hasMediaDevices: Boolean(navigator.mediaDevices),
    hasGetUserMedia: typeof navigator.mediaDevices?.getUserMedia === "function",
    hasMediaStreamTrackProcessor: "MediaStreamTrackProcessor" in window,
    visibilityState: document.visibilityState,
    hidden: document.hidden,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    cspViolations: cspViolations.slice(),
  };
}

let face = null;
let stream = null;
let runId = 0;
let running = false;
let framesThisSec = 0;
let facesThisSec = 0;
let totalFrames = 0;
let startedAt = 0;
let minuteFrames = 0;
let minuteIndex = 0;
let lastFace = null;
let capabilities = null;
let settings = null;
let lastError = "";
let state = "idle";
let delegateInfo = "";
let reportTimer = null;

const canvas = new OffscreenCanvas(WIDTH, 480);

function emitStatus(extra = {}) {
  invoke("report_eye_event", {
    kind: "eye_status",
    payload: {
      state,
      running,
      fps: framesThisSec,
      faces_this_sec: facesThisSec,
      total_frames: totalFrames,
      elapsed_s: startedAt ? Math.round((performance.now() - startedAt) / 1000) : 0,
      last_face: lastFace,
      capabilities,
      settings,
      delegate_info: delegateInfo,
      csp_violations: cspViolations.slice(),
      visibility: document.visibilityState,
      hidden: document.hidden,
      error: lastError,
      env: envSnapshot(),
      ...extra,
    },
  }).catch(() => {});
}

window.addEventListener("error", (ev) => {
  invoke("report_eye_event", { kind: "js_error", payload: { message: ev.message, filename: ev.filename, lineno: ev.lineno } }).catch(() => {});
});
window.addEventListener("unhandledrejection", (ev) => {
  invoke("report_eye_event", { kind: "unhandled_rejection", payload: { reason: String(ev.reason) } }).catch(() => {});
});

async function startCamera() {
  const mine = ++runId;
  stopCamera(false);
  runId = mine;
  state = "starting";
  lastError = "";
  framesThisSec = 0;
  facesThisSec = 0;
  totalFrames = 0;
  minuteFrames = 0;
  minuteIndex = 0;
  emitStatus({ stage: "enter_startCamera" });

  try {
    if (!face) {
      emitStatus({ stage: "loading_detector" });
      const t0 = performance.now();
      face = await detector("./face");
      delegateInfo = `loaded in ${Math.round(performance.now() - t0)} ms`;
      emitStatus({ stage: "detector_loaded" });
    }
    if (mine !== runId) return;

    emitStatus({ stage: "calling_enumerateDevices" });
    const devs = await navigator.mediaDevices.enumerateDevices().catch((e) => [{ err: String(e) }]);
    emitStatus({ stage: "calling_getUserMedia", devices_count: devs.length, video_inputs: devs.filter((d) => d.kind === "videoinput").length });
    const got = await navigator.mediaDevices.getUserMedia(WANTED);
    emitStatus({ stage: "got_stream" });
    if (mine !== runId) {
      got.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = got;
    const track = stream.getVideoTracks()[0];
    capabilities = typeof track.getCapabilities === "function" ? track.getCapabilities() : { unsupported: true };
    settings = typeof track.getSettings === "function" ? track.getSettings() : null;
    running = true;
    state = "running";
    startedAt = performance.now();

    emitStatus({ event: "camera_started", stage: "starting_watch" });

    let secTick = 0;
    reportTimer = setInterval(() => {
      if (mine !== runId) return;
      secTick += 1;
      const fps = framesThisSec;
      const faces = facesThisSec;
      minuteFrames += fps;
      let minuteAvg = null;
      if (secTick % 60 === 0) {
        minuteIndex += 1;
        minuteAvg = +(minuteFrames / 60).toFixed(2);
        minuteFrames = 0;
      }
      invoke("report_eye_event", {
        kind: "eye_tick",
        payload: {
          state,
          fps,
          faces,
          total_frames: totalFrames,
          elapsed_s: secTick,
          minute_index: minuteAvg !== null ? minuteIndex : null,
          minute_avg_fps: minuteAvg,
          last_face: lastFace,
          csp_count: cspViolations.length,
          csp_uris: cspViolations.map((v) => v.blockedURI),
          visibility: document.visibilityState,
          hidden: document.hidden,
        },
      }).catch(() => {});
      framesThisSec = 0;
      facesThisSec = 0;
    }, 1000);

    await watch(
      track,
      () => mine === runId,
      paced((source, now) => {
        draw(canvas, source);
        const res = readFace(face.detectForVideo(canvas, now), canvas);
        framesThisSec += 1;
        totalFrames += 1;
        if (res) {
          facesThisSec += 1;
          lastFace = {
            yaw: +res.yaw.toFixed(1),
            closed: +res.closed.toFixed(3),
            iris: +res.iris.toFixed(1),
          };
        }
      })
    );
    if (mine === runId) {
      state = "ended";
      running = false;
      emitStatus();
    }
  } catch (e) {
    if (mine !== runId) return;
    state = "error";
    running = false;
    lastError = `${e?.name || "Error"}: ${e?.message || String(e)}`;
    emitStatus();
  }
}

function stopCamera(emit = true) {
  runId += 1;
  running = false;
  if (reportTimer) {
    clearInterval(reportTimer);
    reportTimer = null;
  }
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  state = "stopped";
  if (emit) emitStatus();
}

async function boot() {
  await listen("eye-cmd", (ev) => {
    const cmd = ev.payload?.cmd;
    if (cmd === "probe_env") emitStatus({ event: "env_probe" });
    else if (cmd === "start_camera") startCamera();
    else if (cmd === "stop_camera") stopCamera(true);
  });
  // Report A2 environment immediately without touching the camera
  emitStatus({ event: "eye_window_ready" });
}

boot();
