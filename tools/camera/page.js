/** Runs the camera test: one guided pass, live readings, and a line of numbers per step at the end. */
import { Blinks, Distance, Presence, Screens, median, Dark } from "./signals.js";

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const fake = query.get("fake");
const lightOnly = query.get("only") === "light";
const SPEED = Number(fake) || 1; // the stand-in can run faster than a person
const clock = () => performance.now() * SPEED;
const FPS = 15;
const blinks = new Blinks();
const distance = new Distance();
const presence = new Presence();
const screens = new Screens();
const dark = new Dark();
const now = {}; // the latest readings
let detector;
let stream;
let costs = [];
const trace = []; // numbers only, to set the limits by afterwards

/** One picture in, the few numbers out. */
async function realDetector() {
  const { FaceLandmarker, FilesetResolver } = await import("./vendor/vision_bundle.mjs");
  const files = await FilesetResolver.forVisionTasks("./vendor/wasm");
  const face = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "./vendor/face_landmarker.task", delegate: "GPU" },
    runningMode: "VIDEO",
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });
  const small = new OffscreenCanvas(32, 24).getContext("2d", { willReadFrequently: true });
  return (t) => {
    const video = $("video");
    const r = face.detectForVideo(video, t);
    small.drawImage(video, 0, 0, 32, 24);
    const px = small.getImageData(0, 0, 32, 24).data;
    let luma = 0;
    for (let i = 0; i < px.length; i += 4) luma += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    luma /= px.length / 4;
    const set = stream.getVideoTracks()[0].getSettings();
    const points = r.faceLandmarks[0];
    if (!points) return { luma, exposure: set.exposureTime, yaw: null, closed: null, iris: 0 };
    const W = video.videoWidth;
    const H = video.videoHeight;
    const width = (a, b) => Math.hypot((points[a].x - points[b].x) * W, (points[a].y - points[b].y) * H);
    const lids = Object.fromEntries(r.faceBlendshapes[0].categories.map((c) => [c.categoryName, c.score]));
    const m = r.facialTransformationMatrixes[0].data;
    return {
      luma,
      exposure: set.exposureTime,
      yaw: (Math.atan2(m[8], m[10]) * 180) / Math.PI,
      closed: (lids.eyeBlinkLeft + lids.eyeBlinkRight) / 2,
      iris: Math.max(width(469, 471), width(474, 476)), // the wider one: the far eye looks narrow on a turned head
    };
  };
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

/** start() may set something up; judge(log) gives [passed, what was measured]. log holds the readings of the step. */
const STEPS = [
  { say: "坐好，离屏幕大约 60 厘米（一臂远），看着主屏中间。", s: 12,
    judge: (log) => {
      if (!distance.list.length) return [false, "看不到脸。请坐到摄像头前面，光线亮一点。"];
      distance.calibrate(60);
      screens.main = mean(log.filter((r) => r.yaw !== null).map((r) => r.yaw));
      const seen = log.filter((r) => r.yaw !== null).length / log.length;
      return [seen > 0.8, `看到脸 ${Math.round(seen * 100)}%，正脸角度 ${screens.main.toFixed(0)}°，每次计算 ${mean(costs).toFixed(0)} 毫秒`];
    } },
  { say: "转头看副屏中间，保持不动。", s: 8,
    judge: (log) => {
      const yaw = log.slice(log.length >> 1).filter((r) => r.yaw !== null).map((r) => r.yaw);
      if (yaw.length) screens.second = mean(yaw);
      return [yaw.length > 5 && Math.abs(screens.second - screens.main) > 12, `副屏角度 ${screens.second.toFixed(0)}°，相差 ${Math.abs(screens.second - screens.main).toFixed(0)}°`];
    } },
  { say: "看回主屏，正常地眨眼 10 次，大约一秒半一次。", s: 20, start: () => (now.blinks = 0),
    judge: () => [Math.abs(now.blinks - 10) <= 2, `数到 ${now.blinks} 次，应为 10 次`] },
  { say: "把头凑近屏幕，大约 40 厘米。", s: 10,
    judge: (log) => {
      const cm = log.at(-1).cm;
      return [cm > 32 && cm < 48, `算出 ${cm?.toFixed(0)} 厘米`];
    } },
  { say: "坐回去。在两块屏之间快速来回看，一两秒换一次。", s: 25, start: () => (now.turned = screens.changed),
    judge: (log) => {
      const both = log.filter((r) => r.mode === "both").length / log.length;
      const turns = log.filter((r, i) => i && r.side !== log[i - 1].side).length;
      return [screens.changed - now.turned <= 2 && both > 0.6, `转头 ${turns} 次，换屏 ${screens.changed - now.turned} 次，取平均的时间占 ${Math.round(both * 100)}%`];
    } },
  { say: "一直看着副屏，像在看视频，可以偶尔瞄一眼主屏。", s: 25,
    judge: (log) => {
      const at = log.findIndex((r) => r.mode === "second");
      return [at >= 0, at >= 0 ? `${Math.round((log[at].t - log[0].t) / 1000)} 秒后改成只看副屏` : "没有切到副屏"];
    } },
  { say: "离开座位，走出画面。听到提示音再回来。", s: 28,
    judge: (log) => {
      const at = log.findIndex((r) => r.away);
      return [at >= 0, at >= 0 ? `离开被认出，用了 ${Math.round((log[at].t - log[0].t) / 1000)} 秒` : "没有认出离开"];
    } },
  { say: "坐回来。把房间的灯关掉（或用手挡住窗户方向的光）。", s: 15,
    judge: (log) => {
      const at = log.findIndex((r) => r.dark);
      return [at >= 0, at >= 0 ? "关灯被认出" : "没有认出关灯"];
    } },
];

const near = (log) => median(log.slice(-Math.ceil(log.length / 2)).map((r) => r.luma)); // the settled half of a step
const percent = (a, b) => `${Math.round((100 * a) / b)}%`;
const faces = (log) => percent(log.filter((r) => r.yaw !== null).length, log.length);
const light = { locked: false };

/** Hold the exposure still, at a length that shows the room neither black nor white. */
async function lockExposure() {
  const track = stream?.getVideoTracks()[0];
  const can = track?.getCapabilities?.() ?? {};
  light.can = { modes: can.exposureMode, time: can.exposureTime, now: track?.getSettings().exposureTime };
  if (!can.exposureMode?.includes("manual") || !can.exposureTime) return;
  const { min, max } = can.exposureTime;
  let time = Math.min(max, Math.max(min, track.getSettings().exposureTime || 300));
  for (let i = 0; i < 6; i++) {
    await track.applyConstraints({ advanced: [{ exposureMode: "manual", exposureTime: time }] });
    await pause(700);
    if (now.luma > 60 && now.luma < 180) break;
    time = Math.min(max, Math.max(min, now.luma <= 60 ? time * 2 : time / 2));
  }
  light.locked = true;
  light.time = time;
}

/** Give the camera back the way it was. */
async function freeExposure() {
  if (light.locked) await stream?.getVideoTracks()[0].applyConstraints({ advanced: [{ exposureMode: "continuous" }] }).catch(() => {});
  light.locked = false;
}

/** The light on its own: one time off, whenever the person is ready. */
const LIGHT = [
  { say: "灯开着，坐好看屏幕。", s: 5, judge: (log) => [true, `开灯，自动曝光：画面亮度 ${(light.on = near(log)).toFixed(0)}，看到脸 ${faces(log)}`] },
  { say: "灯先别关，正在锁定曝光。", s: 5, start: lockExposure,
    judge: (log) => [light.locked, light.locked ? `开灯，锁定曝光：画面亮度 ${(light.onLocked = near(log)).toFixed(0)}` : "这个摄像头不让锁定曝光"] },
  { say: "现在把灯关掉。关好以后按空格。", wait: true, s: 6,
    judge: (log) => (light.locked ? [near(log) < light.onLocked * 0.6, `关灯，锁定曝光：画面亮度 ${near(log).toFixed(0)}，是开灯时的 ${percent(near(log), light.onLocked)}`] : [false, `关灯：画面亮度 ${near(log).toFixed(0)}`]) },
  { say: "保持关灯，再等几秒。", s: 10, start: freeExposure,
    judge: (log) => [near(log) < light.on * 0.7, `关灯，自动曝光：画面亮度 ${near(log).toFixed(0)}，是开灯时的 ${percent(near(log), light.on)}，看到脸 ${faces(log)}`] },
];

async function tick() {
  if (!detector) return;
  const t = clock();
  const r = detector(t);
  costs = [...costs.slice(-99), clock() - t];
  if (blinks.tick(t, r.closed)) now.blinks = (now.blinks ?? 0) + 1;
  distance.tick(r.iris, r.yaw - screens.main);
  Object.assign(now, r, {
    t,
    cm: distance.cm,
    away: presence.tick(t, r.yaw !== null),
    mode: screens.tick(t, r.yaw),
    side: screens.side,
    dark: dark.tick(t, r.luma),
  });
  now.log?.push({ ...now, log: undefined });
  const short = (v) => (typeof v === "number" ? +v.toPrecision(4) : v ?? null);
  trace.push([detector.step, Math.round(t), short(r.yaw), short(r.closed), short(r.iris), short(r.luma), short(r.exposure), short(now.cm), now.mode, now.away]);
  const mode = { main: "只看主屏", both: "两屏平均", second: "只看副屏" }[now.mode];
  $("live").innerHTML = [["眨眼", blinks.rate === null ? "数够 20 秒再算" : `每分钟 ${blinks.rate.toFixed(0)} 次`], ["距离", now.cm ? `${now.cm.toFixed(0)} 厘米` : "…"],
    ["在座位上", now.away ? "离开了" : "在"], ["头的角度", now.yaw === null ? "看不到脸" : `${now.yaw.toFixed(0)}°`], ["分析", mode], ["房间", now.dark ? "灯灭了" : "亮着"], ["画面亮度", r.luma.toFixed(0)]]
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms / SPEED));

function beep() {
  const audio = new AudioContext();
  const tone = audio.createOscillator();
  tone.connect(audio.createGain()).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.25);
}

async function run() {
  $("go").hidden = true;
  $("say").textContent = "正在准备…";
  try {
    if (fake) detector = (await import("./fake.js")).default;
    else {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: 30 } });
      $("video").srcObject = stream;
      detector = await realDetector();
    }
  } catch (e) {
    close();
    $("say").textContent = `打不开：${e?.message ?? "人脸识别组件没有加载成功"}`;
    return;
  }
  $("stop").hidden = false;
  const timer = setInterval(tick, 1000 / FPS / SPEED);
  const rows = [];
  const steps = lightOnly ? LIGHT : STEPS;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    $("say").textContent = `${i + 1}/${steps.length} ${step.say}`;
    detector.step = i;
    if (step.wait && !fake) await new Promise((done) => {
      const press = (ev) => ev.code === "Space" && (ev.preventDefault(), removeEventListener("keydown", press), done());
      addEventListener("keydown", press);
    });
    else await pause(fake ? 600 : 2500); // time to read it and move
    await step.start?.();
    now.log = [];
    for (let s = step.s; s > 0 && detector; s--) {
      $("left").textContent = s;
      await pause(1000);
    }
    if (!detector) return clearInterval(timer);
    const [ok, text] = step.judge(now.log);
    if (!lightOnly && i === 0 && !ok) {
      $("say").textContent = text;
      await pause(4000);
      if (!detector) return clearInterval(timer);
      i = -1; // nothing after this works without a face
      continue;
    }
    rows.push({ step: step.say, ok, text });
    if (!fake) beep();
    $("results").innerHTML = rows.map((r) => `<tr><td class="${r.ok ? "ok" : "no"}">${r.ok ? "通过" : "没通过"}</td><td>${r.text}</td></tr>`).join("");
  }
  clearInterval(timer);
  await freeExposure();
  close();
  $("left").textContent = "";
  $("say").textContent = "测完了，摄像头已关闭。";
  await fetch("/result", { method: "POST", body: JSON.stringify({ rows, cost: mean(costs), light: lightOnly ? light : undefined, trace }) }).catch(() => {});
  document.body.dataset.done = JSON.stringify(rows);
}

function close() {
  stream?.getTracks().forEach((track) => track.stop());
  detector = null;
  $("stop").hidden = true;
}

$("go").onclick = run;
if (lightOnly) $("say").textContent = "只测开灯和关灯，大约半分钟。先让灯开着，再点\"打开摄像头\"。";
$("stop").onclick = async () => {
  await freeExposure();
  close();
  $("say").textContent = "摄像头已关闭。";
};
