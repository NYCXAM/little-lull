/**
 * The window nobody sees that holds the camera open (eye.html). It exists only while the camera is switched on.
 * Every picture is looked at once, here, and dropped: what leaves this file is a handful of numbers a second,
 * sent to the app's own background process on this computer. Nothing is written down.
 *
 * Windows runs directly in the page; macOS WKWebView runs frame processing, 1 s aggregation and bridge reporting
 * inside a classic blob: Worker (dynamically importing the shared engine) while keeping only getUserMedia here.
 */
import { initBridge, isTauri, onPeer, reportEyes, tauriCall, tellPeers } from "./api.js";
import { WANTED } from "./lens.js";
import { createEyeEngine, shouldUseWorker } from "./eye-core.js";

const isMacHost = /Mac/i.test(navigator.platform || "") || /Macintosh|Mac OS X/i.test(navigator.userAgent || "");

/** On macOS desktop, never invoke getUserMedia unless TCC is already authorized (startup/retry/resume must never prompt). */
async function ensureCameraAuthorized() {
  if (!isMacHost || !(await isTauri())) return;
  const status = await tauriCall("camera_permission_status");
  if (status !== "authorized") {
    throw new DOMException(`camera permission ${status || "unknown"}`, "NotAllowedError");
  }
}

async function runInPage() {
  let stream = null;
  const expose = async (time) => {
    const track = stream?.getVideoTracks()[0];
    const can = track?.getCapabilities?.() ?? {};
    if (!can.exposureMode?.includes("manual") || !can.exposureTime) return false;
    const wanted = time
      ? { exposureMode: "manual", exposureTime: Math.min(can.exposureTime.max, Math.max(can.exposureTime.min, time)) }
      : { exposureMode: "continuous" };
    return track.applyConstraints({ advanced: [wanted] }).then(() => true, () => false);
  };
  const engine = createEyeEngine({
    faceBase: "./face",
    reportEyes,
    tellPeers,
    expose,
    async requestTrack() {
      await ensureCameraAuthorized();
      const got = await navigator.mediaDevices.getUserMedia(WANTED);
      stream = got;
      const track = got.getVideoTracks()[0];
      return {
        track,
        label: track?.label || "",
        stop: () => {
          got.getTracks().forEach((t) => t.stop());
          if (stream === got) stream = null;
        },
      };
    },
  });
  onPeer((msg) => msg.type === "eye-ask" && engine.answer(msg));
  window.addEventListener("pagehide", () => engine.stop());
  await initBridge();
  engine.start();
}

async function runInWorker() {
  const bridge = await initBridge();
  const inTauri = await isTauri();
  const baseUrl = bridge.baseUrl || (inTauri ? "" : location.origin);
  const faceBase = new URL("./face", location.href).href.replace(/\/$/, "");
  const workerModuleUrl = new URL(import.meta.env.DEV ? "/src/eye-worker-entry.js" : "./eye-worker.js", location.href).href;

  // Classic blob: Worker inherits eye.html's <meta> CSP in WKWebView & Chromium while allowing
  // MediaPipe's importScripts() and dynamic ES module import(). Buffer messages until import() settles.
  const bootstrap = `const q=[];self.onmessage=(e)=>q.push(e);import(${JSON.stringify(workerModuleUrl)}).then((m)=>{(m.bootWorker||self.__bootEyeWorker)(self);q.forEach((e)=>self.onmessage(e));q.length=0;},(e)=>self.postMessage({type:"fatal",error:String(e)}));`;
  const blobUrl = URL.createObjectURL(new Blob([bootstrap], { type: "text/javascript" }));
  const worker = new Worker(blobUrl);
  URL.revokeObjectURL(blobUrl);

  worker.onmessage = async (ev) => {
    const data = ev.data || {};
    if (data.type === "need-track") {
      const { seq } = data;
      try {
        await ensureCameraAuthorized();
        // Worker path processes at ~15 fps (paced 62 ms); requesting 15 fps avoids transferring unused frames.
        const got = await navigator.mediaDevices.getUserMedia({ video: { ...WANTED.video, frameRate: { ideal: 15 } } });
        const [track, ...extra] = got.getVideoTracks();
        extra.forEach((t) => t.stop());
        got.getAudioTracks().forEach((t) => t.stop());
        if (!track) throw new DOMException("no video track", "NotFoundError");
        worker.postMessage({ type: "track", seq, track, label: track.label || "" }, [track]);
      } catch (e) {
        worker.postMessage({ type: "track-error", seq, name: e?.name || "NotReadableError", message: e?.message || "" });
      }
    } else if (data.type === "need-bridge") {
      const info = await initBridge(0);
      const nextUrl = info.baseUrl || (inTauri ? "" : location.origin);
      if (nextUrl) worker.postMessage({ type: "bridge", baseUrl: nextUrl, token: info.token || "" });
    } else if (data.type === "tell-peers") {
      tellPeers(data.msg);
    } else if (data.type === "csp-violation") {
      if (Array.isArray(window.refused)) window.refused.push(data.blockedURI);
    } else if (data.type === "fatal") {
      console.warn("camera worker:", data.error);
    }
  };
  worker.onerror = (ev) => console.warn("camera worker error:", ev.message);

  onPeer((msg) => msg.type === "eye-ask" && worker.postMessage({ type: "eye-ask", msg }));
  const shutdown = () => {
    try { worker.postMessage({ type: "shutdown" }); } catch {}
    worker.terminate();
  };
  window.addEventListener("pagehide", shutdown);
  window.addEventListener("beforeunload", shutdown);

  worker.postMessage({
    type: "init",
    bridge: { baseUrl, token: bridge.token || "" },
    faceBase,
  });
}

if (shouldUseWorker()) runInWorker();
else runInPage();
