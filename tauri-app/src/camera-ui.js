/**
 * Everything the user sees of the optional camera: the settings card, the page of the tour, the calibration.
 * The camera itself runs in a window of its own (eye.js); this file only switches it on and shows its numbers.
 */
import { isTauri, onPeer, tauriCall, tellPeers } from "./api.js";
import { esc } from "./format.js";
import { own, say, t } from "./i18n.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Words ----
const REFUSED = "没有拿到许可，摄像头不会打开。改变主意的话，再点一次「打开摄像头」，会重新询问。";
const BLOCKED = "Windows 没有允许桌面应用使用摄像头。在 Windows 设置里打开「允许桌面应用访问你的摄像头」，再试一次。";
const STATE = {
  starting: "正在打开摄像头…", denied: "没有摄像头的使用许可，关掉再打开会重新询问", busy: "摄像头正被别的应用使用，稍后自动再试",
  missing: "没有找到摄像头", failed: "摄像头没有打开，稍后自动再试", off: "正在准备…",
};
const HOLD = { app: "按你的应用设置，已关闭摄像头", paused: "计时暂停，摄像头已关闭", locked: "电脑锁定，摄像头已关闭", rest: "休息中，摄像头已关闭" };

/** One line on what the camera sees right now. */
export function cameraLine(cam) {
  if (!cam?.on) return "没有打开";
  if (cam.hold) return HOLD[cam.hold] || "";
  if (cam.state !== "on") return STATE[cam.state] || STATE.off;
  if (cam.presence === "away") return "座位空着，计时已暂停";
  if (cam.presence !== "here") return "检测不到头部";
  return [cam.cm && `离屏幕约 ${cam.cm} 厘米`, cam.rate != null && `每分钟眨眼 ${cam.rate} 次`, cam.dark ? "房间很暗" : cam.room != null && (cam.room < 0.5 ? "房间偏暗" : "房间够亮")]
    .filter(Boolean).join(" · ") || "看到你了";
}

export const TIP = {
  font: ["字太小了，放大一点", (cm) => `你凑到了约 ${cm} 厘米，又在看小字。按 Ctrl 和 + 放大，比凑近舒服。`],
  near: ["离屏幕有点近", (cm) => `现在约 ${cm} 厘米，往后靠一靠。`],
  head: ["检测不到头部", () => "计时照常进行。坐回画面里，或者调一下摄像头的角度。"],
  lamp: ["开盏灯吧", () => "屏幕很亮，房间很暗，这样眼睛更容易累。"],
};

const WITH = [
  ["什么时候提醒休息", "只看屏幕内容、键鼠和时间", "再加上眨眼、距离和房间亮度，最多占四成。状态好会晚一点提醒，疲劳时会早一点"],
  ["离开座位", "一段时间没操作才算离开", "座位空了约 20 秒就暂停计时，回来时问你有没有放松"],
  ["低头看书、看长文", "可能被当成离开", "看得到你，就接着计时"],
  ["看副屏时", "只分析正在操作的那块屏", "两块屏来回看，取两边的平均；一直看副屏，就只分析副屏。需要打开屏幕分析，并在校准时记住副屏"],
  ["自动调暗屏幕", "按时间、页面亮度和用眼负荷", "再加上房间实际有多亮、眼睛有多累"],
  ["坐得太近、字太小、房间太暗", "不能提醒", "可以提醒"],
  ["景色随房间变暗", "不能用", "可以用"],
  ["哪个应用最费眼", "不能用", "可以用，需要单独打开"],
];

const LINKS = [
  ["MediaPipe", "在本机识别人脸的开源组件，Apache 2.0", "https://github.com/google-ai-edge/mediapipe"],
  ["Face Landmarker", "识别眼睛和头部位置的模型", "https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker"],
  ["@mediapipe/tasks-vision", "软件里使用的安装包，版本 1.5.0", "https://www.npmjs.com/package/@mediapipe/tasks-vision"],
  ["Microsoft Edge WebView2", "打开摄像头和显示界面", "https://developer.microsoft.com/microsoft-edge/webview2/"],
];

const PRIVACY = "画面只在这台电脑的内存里看一眼就丢掉，不保存，不上传。距离和眨眼这些读数也不记录。保存在本机的只有校准结果，和你单独打开「哪个应用最费眼」后每个应用的累计数字。";

/** A head that leans in and out, an eye that blinks and a lamp that goes out: the three things it looks at. */
const PICTURE = `
  <svg class="cam-picture" viewBox="0 0 360 118" role="img" aria-label="摄像头看三样东西：离屏幕多远、眨眼多不多、房间亮不亮">
    <g class="cam-room"><rect width="360" height="118" rx="14" /></g>
    <g class="cam-lamp"><path d="M318 0v18" /><path d="M302 34q16-28 32 0z" /><path class="cam-glow" d="M302 36l-22 60h76l-22-60z" /></g>
    <rect class="cam-screen" x="22" y="26" width="10" height="58" rx="4" /><path class="cam-stand" d="M27 84v14M14 99h27" />
    <circle class="cam-lens" cx="28" cy="20" r="4" />
    <g class="cam-head"><path class="cam-line" d="M-120 48H-34" />
      <circle cx="0" cy="48" r="28" /><path d="M-38 118q4-36 38-36t38 36z" />
      <g class="cam-eye"><ellipse cx="-13" cy="45" rx="6.5" ry="5" /><circle cx="-15" cy="45" r="2.6" /></g></g>
  </svg>`;

const table = () => `<table class="cam-table"><thead><tr><th></th><th>不开摄像头</th><th>打开摄像头</th></tr></thead><tbody>${WITH.map(([what, no, yes]) => `<tr><th>${what}</th><td>${no}</td><td>${yes}</td></tr>`).join("")}</tbody></table>`;
const links = () => `<ul class="cam-links">${LINKS.map(([name, what, url]) => `<li><a href="${url}" data-link="${url}" target="_blank" rel="noreferrer" translate="no">${name}</a><span>${what}</span></li>`).join("")}</ul>`;
const more = () => `
  <details class="cam-more"><summary>开和不开有什么区别</summary>${table()}</details>
  <details class="cam-more"><summary>用到的开源组件</summary>${links()}</details>`;

const switches = (cam, cal) => `
  <div class="cam-row">
    <button type="button" class="${cam?.on ? "btn-ghost" : "btn-primary"}" data-cam="${cam?.on ? "off" : "on"}">${cam?.on ? "关掉摄像头" : "打开摄像头"}</button>
    ${cam?.on ? `<button type="button" class="${cal?.k ? "btn-ghost" : "btn-primary"}" data-cam="cal">${cal?.k ? "重新校准" : "校准，约一分钟"}</button>` : ""}
    <span class="scene-sub" data-cam-line>${cameraLine(cam)}</span>
  </div>
  <div class="scene-sub cam-problem" role="alert"></div>`;

/** The page of the tour. */
export const cameraPage = ({ camera, config }) => `
  ${PICTURE}
  <ul class="tour-tips"><li>离屏幕多远：按眼睛在画面里的大小估算。</li><li>眨眼多不多：盯久了眨眼会变少。</li><li>房间有多亮：和屏幕亮度比一比。</li></ul>
  ${switches(camera, config.camera_cal)}
  <div class="scene-sub">${PRIVACY}</div>${more()}`;

/** The card in the settings. `field` and `check` are the page's own rows. */
export function cameraCard(state, { stepField, checkField }) {
  const c = state.config || {};
  const cam = state.camera || {};
  return `
    <section class="desk-card wide-card" id="camera-card">
      <div class="desk-head"><h3>摄像头</h3><small>可选，不打开也能正常使用</small></div>
      <div class="cam-top">${PICTURE}<div><div class="scene-sub">${PRIVACY}</div>${switches(cam, c.camera_cal)}</div></div>
      ${checkField("camera_tips", "坐姿和光线提示", c.camera_tips !== false, "太近、字太小、房间太暗或检测不到头部时提示，同一种提示至少隔 10 分钟；玩游戏和全屏时不弹")}
      ${stepField("near_cm", "离屏幕多近时提示", c.near_cm ?? 45, 30, 70, 5, "厘米")}
      ${checkField("camera_scene", "关灯后，景色慢慢入夜", c.camera_scene !== false, "你手动选了时段就不会变")}
      ${checkField("camera_apps", "哪个应用最费眼", Boolean(c.camera_apps), "只保存每个应用的累计数字：用了多久、眨眼几次、平均多远。关掉就会清空")}
      <div id="cam-apps"></div>
      ${more()}
    </section>`;
}

/** The apps people blink least in and sit closest to. */
function appsTable(cam, on) {
  if (!on) return "";
  const rows = cam?.apps || [];
  const list = rows.map((r) => `<tr><th>${own(esc(r.app))}</th><td>${r.minutes} 分钟</td><td>每分钟眨眼 ${r.rate} 次</td><td>${r.cm ? `约 ${r.cm} 厘米` : ""}</td></tr>`).join("");
  return `${rows.length ? `<div class="scene-sub">最费眼的排在前面：眨眼比平均少，坐得比平均近。</div><table class="cam-table">${list}</table>` : `<div class="scene-sub">还没有结果。每个应用用满 10 分钟才会列出来。</div>`}
    <button type="button" class="btn-ghost" data-cam="clear">清除这些数字</button>`;
}

/** Keep what is on the page up to date, once a second. */
export function patchCamera(state) {
  document.querySelectorAll("[data-cam-line]").forEach((el) => (el.textContent = t(cameraLine(state.camera))));
  const apps = document.getElementById("cam-apps");
  const html = say(appsTable(state.camera, state.config?.camera_apps));
  if (apps && apps.dataset.now !== html) apps.innerHTML = apps.dataset.now = html;
}

// ---- Switching ----
let shown = null;
/** The window with the camera lives exactly as long as the setting is on. */
export function followCamera(state) {
  const on = Boolean(state.config?.camera);
  if (on !== shown) tauriCall("camera_window", { open: (shown = on) });
}

/** Asks for the permission here, where a question can be seen, and lets go of the camera at once. Returns what went wrong. */
async function permission() {
  if (!(await isTauri())) return "这里是网页预览，摄像头只在桌面软件里能用。";
  const answer = async () => (await navigator.permissions.query({ name: "camera" }).catch(() => null))?.state;
  if ((await answer()) === "denied") await tauriCall("forget_camera_answer", { origin: location.origin }); // a no from before: ask again
  try {
    (await navigator.mediaDevices.getUserMedia({ video: true })).getTracks().forEach((track) => track.stop());
    return "";
  } catch (e) {
    if (e?.name === "NotAllowedError") return (await answer()) === "granted" ? BLOCKED : REFUSED;
    return { NotFoundError: "没有找到摄像头。接上以后再试一次。", NotReadableError: "摄像头正被别的应用使用。关掉那个应用后再试一次。" }[e?.name] || "摄像头没有打开，请再试一次。";
  }
}

/** Clicks inside the card or the tour page. Returns true when one was for the camera. `redraw` shows the page again. */
export async function cameraClick(ev, app, redraw) {
  const link = ev.target.closest("[data-link]");
  if (link && (await isTauri())) {
    ev.preventDefault();
    tauriCall("open_link", { url: link.dataset.link });
    return true;
  }
  const button = ev.target.closest("[data-cam]");
  if (!button) return false;
  const what = button.dataset.cam;
  if (what === "clear") await app.dispatch("camera_apps_clear");
  else if (what === "off") await app.dispatch("save_config", { config: { camera: false } });
  else if (what === "cal") return calibrate(app, redraw), true;
  else {
    button.disabled = true;
    const wrong = await permission();
    if (wrong) {
      button.disabled = false;
      const line = button.closest(".cam-row").nextElementSibling;
      line.textContent = t(wrong);
      if (wrong === BLOCKED) line.insertAdjacentHTML("beforeend", say(` <a href="#" data-link="ms-settings:privacy-webcam">打开 Windows 设置</a>`));
      return true;
    }
    await app.dispatch("save_config", { config: { camera: true } });
  }
  redraw();
  return true;
}

// ---- Calibration ----
let asked = 0;
/** Lets the camera window look for a moment and tell what it saw; null when it does not answer. */
function ask(what, ms) {
  const id = `${Date.now()}-${++asked}`;
  return new Promise((done) => {
    const late = setTimeout(() => (stop(), done(null)), ms + 12000);
    const stop = onPeer((msg) => msg.type === "eye-told" && msg.id === id && (clearTimeout(late), stop(), done(msg)));
    tellPeers({ type: "eye-ask", id, what, ms });
  });
}

const NO_FACE = "没有看清你的脸。坐到摄像头前面，光线亮一点，再试一次。";

const CAL = [
  {
    title: "先记住你平时的位置",
    text: "坐成平时的样子，看着主屏中间，头别动。用尺子量一下眼睛到屏幕多远，不方便量就估一下，手臂伸直大约是 60 厘米。",
    body: (cal) => `<label class="cam-row"><span>眼睛离屏幕</span><input type="number" class="field-input cam-cm" min="35" max="110" step="1" value="${cal.cm ?? 60}" /><span>厘米</span></label>`,
    go: "开始，看着主屏", busy: "看着主屏中间，约 4 秒…",
    async run(cal, card) {
      const cm = Math.min(110, Math.max(35, Number(card.querySelector(".cam-cm").value) || 60));
      card.querySelector(".cam-cm").disabled = true;
      await wait(600);
      const r = await ask("look", 4000);
      if (!r || !(r.seen > 0.6) || !(r.iris > 3)) return NO_FACE;
      Object.assign(cal, { cm, yaw: +r.yaw.toFixed(1), k: Math.round(r.iris * cm) });
    },
  },
  {
    title: "有第二块屏幕吗？",
    text: "有的话，点开始后转头看着它的中间。这样看副屏时，软件知道该分析哪块屏，也不会把距离算错。没有就跳过。",
    go: "开始，看着副屏", busy: "看着副屏中间，约 4 秒…", skip: "没有副屏",
    async run(cal) {
      await wait(1800);
      const r = await ask("look", 2500);
      if (!r || !(r.seen > 0.4)) return "转过去以后看不到你的脸。副屏太偏的话，跳过这一步也可以。";
      if (Math.abs(r.yaw - cal.yaw) < 12) return "头几乎没有转。如果副屏就在正前方，跳过这一步就好。";
      cal.side = +r.yaw.toFixed(1);
    },
    skipped: (cal) => delete cal.side,
  },
  {
    title: "记住房间的亮度",
    text: "把灯开成平时的样子。接下来所有屏幕会先变黑，慢慢变白，再变黑，约 20 秒。看着屏幕别动，按任意键可以停下。",
    go: "开始", busy: "正在比较屏幕和房间的亮度…", skip: "跳过",
    async run(cal, _card, app) {
      let stopped = false;
      const off = onPeer((msg) => msg.type === "cover-stop" && (stopped = true));
      const level = app.state().signals?.backlight_read ?? 1;
      const read = async (shade, settle) => {
        tellPeers({ type: "cover", shade });
        await wait(settle);
        return stopped ? null : await ask("light", 1300);
      };
      try {
        await app.dispatch("camera_testing", { seconds: 90 });
        await tauriCall("cover_screens", { open: true });
        await wait(1500);
        const got = [];
        for (const [shade, settle] of [[0, 1200], [255, 2200], [0, 2200]]) {
          const r = await read(shade, settle);
          if (stopped) return "已停下。准备好了可以再来一次。";
          if (r?.luma == null) return "这个摄像头不能固定曝光，量不出房间有多亮。跳过这一步也能用，仍然能认出关灯。";
          got.push(r.luma);
        }
        const black = (got[0] + got[2]) / 2;
        if (got[1] < black + 2) return "屏幕变白时画面几乎没有变亮。可能是窗外的光太强，拉上窗帘或晚上再试。";
        Object.assign(cal, { black: +black.toFixed(1), white: +got[1].toFixed(1), level });
      } finally {
        off();
        tauriCall("cover_screens", { open: false });
        app.dispatch("camera_testing", { seconds: 0 });
      }
    },
  },
];

/** Three short steps over the page. What was measured is kept after each, so leaving half-way loses nothing. */
export function calibrate(app, done = () => {}) {
  document.querySelector(".cam-cal")?.remove();
  const host = document.createElement("div");
  host.className = "tour is-middle cam-cal";
  host.innerHTML = `<div class="tour-shade"></div><div class="tour-card" role="dialog" aria-modal="true" tabindex="-1"></div>`;
  const card = host.lastElementChild;
  const cal = { ...(app.state().config.camera_cal || {}) };
  let step = 0;
  let busy = false;

  function draw(problem = "") {
    const s = CAL[step];
    card.innerHTML = say(s
      ? `<h2>${s.title}</h2><p>${s.text}</p><div class="tour-body">${s.body?.(cal) || ""}<div class="scene-sub cam-problem" role="alert">${problem}</div></div>
        <footer><span class="tour-dots" aria-label="第 ${step + 1} 步，共 ${CAL.length} 步">${CAL.map((_, i) => `<i class="${i === step ? "on" : i < step ? "past" : ""}"></i>`).join("")}</span>
        <button type="button" class="link-btn" data-do="close">以后再说</button>${s.skip ? `<button type="button" class="btn-ghost" data-do="skip">${s.skip}</button>` : ""}
        <button type="button" class="btn-primary" data-do="run">${s.go}</button></footer>`
      : `<h2>校准好了</h2><p>换了摄像头、挪了屏幕或者换了房间，再校准一次就行。</p><div class="tour-body"><div class="scene-sub" data-cam-line>${cameraLine(app.state().camera)}</div></div>
        <footer><span class="tour-dots"></span><button type="button" class="btn-primary" data-do="close">完成</button></footer>`);
    const { offsetWidth: w, offsetHeight: h } = card;
    card.style.translate = `${Math.round((innerWidth - w) / 2)}px ${Math.round(Math.max(12, (innerHeight - h) / 2))}px`;
  }
  const close = () => {
    host.remove();
    done();
  };
  host.addEventListener("click", async (ev) => {
    const what = ev.target.closest("[data-do]")?.dataset.do;
    if (!what || busy) return;
    if (what === "close") return close();
    const s = CAL[step];
    if (what === "skip") s.skipped?.(cal);
    else {
      busy = true;
      card.querySelectorAll("button").forEach((b) => (b.disabled = true));
      card.querySelector(".cam-problem").textContent = t(s.busy);
      const wrong = await s.run(cal, card, app).catch(() => "没有量出来，请再试一次。");
      busy = false;
      if (wrong) return draw(wrong);
    }
    await app.dispatch("save_config", { config: { camera_cal: cal } });
    step++;
    draw();
    card.focus({ preventScroll: true });
  });
  document.body.append(host);
  draw();
  card.focus({ preventScroll: true });
}
