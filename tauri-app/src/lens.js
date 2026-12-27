import { SURE } from "./signals.js";

/** From the camera to a few numbers about a face. Shared by the app's camera window (eye.js) and the test page in tools/camera/blink. */

export const WIDTH = 640;
export const EVERY = 62; // ms between two pictures looked at: about 15 a second
export const IDLE_EVERY = 200; // ms between pictures when no face or not counting blinks (~5 a second)

export async function detector(base = "./face") {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks(`${base}/wasm`);
  const make = (delegate) => FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${base}/face_landmarker.task`, delegate },
    runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true,
  });
  return make("GPU").catch(() => make("CPU"));
}

/** Finds people whose face is not in view. A model eighteen times smaller saw one in an empty chair. */
export async function bodies(base = "./face") {
  const { ObjectDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
  return ObjectDetector.createFromOptions(await FilesetResolver.forVisionTasks(`${base}/wasm`), {
    baseOptions: { modelAssetPath: `${base}/efficientdet_lite0.tflite`, delegate: "CPU" },
    runningMode: "IMAGE", scoreThreshold: SURE, categoryAllowlist: ["person"],
  });
}

/** What the camera is asked for. */
export const WANTED = { video: { width: WIDTH, height: 480, frameRate: { ideal: 30 } } };

/** A number that tells cameras apart. Their names stay here. */
export const lensOf = (name) => (name ? [...name].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261) || 1 : null);

/** The picture on the canvas, 640 wide and as high as its own shape asks for: a squeezed face reads wrong. */
export function draw(canvas, source) {
  const [w, h] = [source.displayWidth || source.videoWidth || source.width, source.displayHeight || source.videoHeight || source.height];
  const high = Math.round((WIDTH * h) / w) || 480;
  if (canvas.height !== high) canvas.height = high;
  canvas.getContext("2d").drawImage(source, 0, 0, WIDTH, high);
}

/** Head turned (degrees), lids closed (0 to 1), iris width (pixels); null without a face. */
export function readFace(r, canvas) {
  const points = r.faceLandmarks[0];
  if (!points) return null;
  const width = (a, b) => Math.hypot((points[a].x - points[b].x) * canvas.width, (points[a].y - points[b].y) * canvas.height);
  const lids = Object.fromEntries(r.faceBlendshapes[0].categories.map((c) => [c.categoryName, c.score]));
  const m = r.facialTransformationMatrixes[0].data;
  return {
    yaw: (Math.atan2(m[8], m[10]) * 180) / Math.PI,
    closed: (lids.eyeBlinkLeft + lids.eyeBlinkRight) / 2,
    iris: Math.max(width(469, 471), width(474, 476)), // the wider one: the far eye looks narrow on a turned head
  };
}

/** Pictures straight from the camera: a hidden window draws no video. Ends when `going` says no or the camera does. */
export async function watch(track, going, step) {
  if ("MediaStreamTrackProcessor" in globalThis) {
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const stop = () => reader.cancel().catch(() => {});
    track.addEventListener?.("ended", stop, { once: true });
    try {
      while (going()) {
        const { value, done } = await reader.read();
        if (done) break;
        try { step(value); } finally { value.close(); }
      }
    } finally {
      track.removeEventListener?.("ended", stop);
      reader.cancel().catch(() => {});
    }
  } else {
    const video = Object.assign(document.createElement("video"), { muted: true, srcObject: new MediaStream([track]) });
    await video.play();
    while (going() && track.readyState === "live") {
      step(video);
      await new Promise((r) => setTimeout(r, EVERY));
    }
  }
}

/** Lets a picture through about every 62 ms (or `interval()` ms when adaptive), however many the camera sends. */
export function paced(step, interval = () => EVERY) {
  let next = 0;
  return (source) => {
    const now = performance.now();
    if (now < next) return;
    step(source, now);
    const gap = typeof interval === "function" ? interval() : EVERY;
    next = Math.max(next + gap, now + gap / 2);
  };
}
