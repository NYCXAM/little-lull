/**
 * Entry loaded via dynamic import() inside a classic blob: Worker on macOS WKWebView.
 * Runs MediaStreamTrackProcessor frame reading, FaceLandmarker/ObjectDetector, 1s aggregation,
 * and /api/camera reporting entirely inside the Worker without depending on page timers.
 */
import { createEyeEngine } from "./eye-core.js";

export function bootWorker(scope) {
  let bridge = { baseUrl: "", token: "" };
  let engine = null;
  let trackSeq = 0;
  let pendingTrack = null;

  scope.addEventListener?.("securitypolicyviolation", (ev) => {
    scope.postMessage({ type: "csp-violation", blockedURI: ev.blockedURI, violatedDirective: ev.violatedDirective });
  });

  async function reportEyes(told) {
    if (!bridge.baseUrl) {
      scope.postMessage({ type: "need-bridge" });
      return null;
    }
    const headers = { "Content-Type": "application/json" };
    if (bridge.token) headers["X-EyeCare-Token"] = bridge.token;
    try {
      const res = await scope.fetch(`${bridge.baseUrl}/api/camera`, {
        method: "POST",
        headers,
        body: JSON.stringify(told),
      });
      if (res.ok) return await res.json();
    } catch {
      // Bridge may be restarting on another port; ask the page to refresh.
    }
    bridge.baseUrl = "";
    scope.postMessage({ type: "need-bridge" });
    return null;
  }

  function requestTrack() {
    if (pendingTrack) {
      clearTimeout(pendingTrack.timer);
      pendingTrack.reject(new DOMException("superseded", "AbortError"));
      pendingTrack = null;
    }
    const seq = ++trackSeq;
    return new Promise((resolve, reject) => {
      const timer = scope.setTimeout(() => {
        if (pendingTrack?.seq === seq) {
          pendingTrack = null;
          reject(new DOMException("camera request timed out", "AbortError"));
        }
      }, 15000);
      pendingTrack = { seq, resolve, reject, timer };
      scope.postMessage({ type: "need-track", seq });
    });
  }

  scope.onmessage = (ev) => {
    const data = ev.data || {};
    if (data.type === "init") {
      bridge = { baseUrl: data.bridge?.baseUrl || "", token: data.bridge?.token || "" };
      engine?.stop();
      engine = createEyeEngine({
        faceBase: data.faceBase || "./face",
        reportEyes,
        tellPeers: (msg) => scope.postMessage({ type: "tell-peers", msg }),
        requestTrack,
        expose: async () => false,
        directVideoFrame: true,
        adaptivePace: true,
      });
      engine.start();
    } else if (data.type === "bridge") {
      bridge = { baseUrl: data.baseUrl || "", token: data.token || "" };
    } else if (data.type === "track") {
      const { seq, track, label } = data;
      if (pendingTrack && pendingTrack.seq === seq) {
        const p = pendingTrack;
        pendingTrack = null;
        clearTimeout(p.timer);
        p.resolve({ track, label, stop: () => track?.stop?.() });
      } else {
        track?.stop?.();
      }
    } else if (data.type === "track-error") {
      const { seq, name, message } = data;
      if (pendingTrack && pendingTrack.seq === seq) {
        const p = pendingTrack;
        pendingTrack = null;
        clearTimeout(p.timer);
        p.reject(new DOMException(message || "", name || "NotReadableError"));
      }
    } else if (data.type === "eye-ask") {
      engine?.answer(data.msg);
    } else if (data.type === "shutdown") {
      if (pendingTrack) {
        clearTimeout(pendingTrack.timer);
        pendingTrack.reject(new DOMException("shutdown", "AbortError"));
        pendingTrack = null;
      }
      engine?.stop();
    }
  };
}

if (typeof globalThis.WorkerGlobalScope !== "undefined" && globalThis instanceof globalThis.WorkerGlobalScope) {
  globalThis.__bootEyeWorker = bootWorker;
}
