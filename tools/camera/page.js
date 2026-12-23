/** Runs the camera test: one guided pass, live readings, and a line of numbers per step at the end. */
import { Blinks, Distance, Presence, Screens, median, Dark } from "./signals.js";

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const fake = query.get("fake");
const only = query.get("only"); // "light" or "screen": one of the short tests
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

const light = { levels: [], locked: false };

/** Ask for a fixed exposure, or for the camera's own (no time given). */
async function expose(time) {
  const track = stream?.getVideoTracks()[0];
  const can = track?.getCapabilities?.() ?? {};
  light.can = { modes: can.exposureMode, time: can.exposureTime };
  if (!can.exposureMode?.includes("manual") || !can.exposureTime) return false;
  const wanted = time ? { exposureMode: "manual", exposureTime: Math.min(can.exposureTime.max, Math.max(can.exposureTime.min, time)) } : { exposureMode: "continuous" };
  light.locked = Boolean(time);
  return track.applyConstraints({ advanced: [wanted] }).then(() => true, () => false);
}

/** The settled brightness over the next seconds. */
async function settled(seconds) {
  const from = trace.length;
  for (let s = seconds; s > 0 && detector; s--) {
    $("left").textContent = s;
    await pause(1000);
  }
  return median(trace.slice(from + Math.floor((trace.length - from) / 2)).map((r) => r[5]));
}

/** One level of light, read three ways. A short and a long fixed exposure must differ, or fixing it does not work. */
const level = (name, say) => ({
  say: `${say}弄好以后按空格。`,
  wait: true,
  s: 0,
  async start() {
    const row = { name, auto: await settled(8) };
    if (await expose(312)) row.long = await settled(4);
    if (await expose(78)) row.short = await settled(4);
    await expose();
    light.levels.push(row);
  },
  judge: () => {
    const { auto, long, short } = light.levels.at(-1);
    return [true, `${name}：自动曝光 ${auto?.toFixed(0)}，固定长曝光 ${long?.toFixed(0) ?? "不支持"}，固定短曝光 ${short?.toFixed(0) ?? "不支持"}`];
  },
});
/**
 * The screen as a lamp of known strength: black, grey, white, black, at two fixed exposures.
 * White less black is what the screen adds; black alone is the room.
 */
const patches = (name, say) => ({
  say: `${say}这个窗口放在主屏上。弄好以后按空格，屏幕会慢慢变白再变黑，大约 25 秒，看着屏幕别动。`,
  wait: true,
  s: 0,
  async start() {
    const patch = $("patch");
    await document.documentElement.requestFullscreen?.().catch(() => {}); // the space bar allows it
    patch.hidden = false;
    const row = { name, full: Boolean(document.fullscreenElement), rows: [] };
    let shade = 0;
    for (const next of [0, 186, 255, 0]) { // 186 gives half the light of 255
      for (let i = 1; i <= 24; i++) { // no sudden white in a dark room
        const v = Math.round(shade + ((next - shade) * i) / 24);
        patch.style.background = `rgb(${v},${v},${v})`;
        await pause(60);
      }
      shade = next;
      const got = { shade };
      for (const time of [312, 625]) if (await expose(time)) got[time] = await settled(2.5);
      row.rows.push(got);
    }
    await expose();
    patch.hidden = true;
    await document.exitFullscreen?.().catch(() => {});
    light.levels.push(row);
  },
  judge: () => {
    const { rows, full } = light.levels.at(-1);
    const text = rows.map((r) => `${{ 0: "黑", 186: "灰", 255: "白" }[r.shade]} ${r[312]?.toFixed(1) ?? "?"}/${r[625]?.toFixed(1) ?? "?"}`).join("，");
    return [full && rows[2][625] > rows[0][625], `${name}：${text}`];
  },
});
const SCREEN = [patches("开灯", "把灯打开。"), patches("关灯", "把灯全部关掉。")];
const LIGHT = [
  level("全开", "把房间的灯全部打开。"),
  level("开一部分", "只留一部分灯，比平时暗一些。"),
  level("全关", "把灯全部关掉，屏幕照常亮着。"),
  level("再次全开", "把灯重新全部打开。"),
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
  const steps = { light: LIGHT, screen: SCREEN }[only] ?? STEPS;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    $("say").textContent = `第 ${i + 1} 步（共 ${steps.length} 步）：${step.say}`;
    detector.step = i;
    if (step.wait && !fake) await new Promise((done) => {
      const press = (ev) => ev.code === "Space" && (ev.preventDefault(), removeEventListener("keydown", press), done());
      addEventListener("keydown", press);
    });
    else await pause(fake ? 600 : 2500); // time to read it and move
    await step.start?.();
    if (!detector) return clearInterval(timer);
    now.log = [];
    for (let s = step.s; s > 0 && detector; s--) {
      $("left").textContent = s;
      await pause(1000);
    }
    if (!detector) return clearInterval(timer);
    const [ok, text] = step.judge(now.log);
    if (!only && i === 0 && !ok) {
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
  if (light.locked) await expose();
  close();
  $("left").textContent = "";
  $("say").textContent = "测完了，摄像头已关闭。";
  await fetch("/result", { method: "POST", body: JSON.stringify({ rows, cost: mean(costs), light: only ? light : undefined, trace }) }).catch(() => {});
  document.body.dataset.done = JSON.stringify(rows);
}

function close() {
  stream?.getTracks().forEach((track) => track.stop());
  detector = null;
  $("stop").hidden = true;
}

$("go").onclick = run;
if (only) $("say").textContent = `${only === "light" ? "只测灯光，共 4 步" : "白屏校准，共 2 步"}，每步等你按空格才开始。点"打开摄像头"开始。`;
$("stop").onclick = async () => {
  if (light.locked) await expose();
  close();
  $("say").textContent = "摄像头已关闭。";
};
