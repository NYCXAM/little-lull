/**
 * Everything the user sees of the optional camera: the settings card, the page of the tour, the calibration.
 * The camera itself runs in a window of its own (eye.js); this file only switches it on and shows its numbers.
 */
import { isTauri, onPeer, tauriCall, tellPeers } from "./api.js";
import { appLabel, esc, isMac, setText } from "./format.js";
import { own, say, t } from "./i18n.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Words ----
const REFUSED = "没有拿到许可，摄像头不会打开。改变主意的话，再开启一次，会重新询问。";
const BLOCKED = "Windows 没有允许桌面应用使用摄像头。在 Windows 设置里打开「允许桌面应用访问你的摄像头」，再试一次。";
const MAC_BLOCKED = "没有摄像头的使用许可。请在「系统设置 → 隐私与安全性 → 摄像头」里打开「歇一会」，然后重新打开软件。";
const MAC_CAMERA_SETTINGS = "x-apple.systempreferences:com.apple.preference.security?Privacy_Camera";
const STATE = {
  starting: "正在打开摄像头…", denied: "没有摄像头的使用许可，关掉再打开会重新询问", busy: "摄像头正被别的应用使用，稍后自动再试",
  missing: "没有找到摄像头", failed: "摄像头没有打开，稍后自动再试", off: "正在准备…",
};
const MAC_DENIED = "没有摄像头的使用许可，请在系统设置 → 隐私与安全性 → 摄像头里打开并重开软件";
const HOLD = { ask: "等你决定这次要不要打开", no: "这次没有打开", app: "按你的应用设置，已关闭摄像头", paused: "计时暂停，摄像头已关闭", locked: "电脑锁定，摄像头已关闭", rest: "休息中，摄像头已关闭", idle: "离开较久，摄像头已暂时关闭，操作时自动恢复" };

/** One line on what the camera sees right now. */
export function cameraLine(cam, mac = false) {
  if (!cam?.on) return "没有打开";
  if (cam.hold) return HOLD[cam.hold] || "";
  if (cam.state !== "on") return mac && cam.state === "denied" ? MAC_DENIED : (STATE[cam.state] || STATE.off);
  if (cam.presence === "away") return "座位空着，计时已暂停";
  if (cam.presence === "body") return "在座位上，没看到脸";
  if (cam.presence !== "here") return "检测不到头部";
  const roomText = !mac && cam.dark ? "房间很暗" : cam.room != null && (cam.room < 0.5 ? "房间偏暗" : "房间够亮");
  return [cam.cm && `离屏幕约 ${cam.cm} 厘米`, cam.rate != null && `每分钟眨眼 ${cam.rate} 次`, roomText]
    .filter(Boolean).join(" · ") || "看到你了";
}

export const TIP = {
  font: ["字太小了，放大一点", (cm, mac = false) => mac ? `你凑到了约 ${cm} 厘米，又在看小字。按 Command 和 + 放大，比凑近舒服。` : `你凑到了约 ${cm} 厘米，又在看小字。按 Ctrl 和 + 放大，比凑近舒服。`],
  near: ["离屏幕有点近", (cm) => `现在约 ${cm} 厘米，往后靠一靠。`],
  head: ["检测不到头部", () => "计时照常进行。坐回画面里，或者调一下摄像头、笔记本屏幕的角度。"],
  cal: ["校准一下摄像头吧", (_cm, mac = false) => mac ? "约一分钟。校准后，离屏幕多远才准。" : "约一分钟。校准后，离屏幕多远、看的是哪块屏和房间亮度才准。"],
  lens: ["换了摄像头，校准一次吧", () => "每个摄像头看到的远近不一样。校准结果会分开记住，换回来不用重做。"],
  lamp: ["开盏灯吧", () => "房间很暗，只有屏幕亮着，这样眼睛更容易累。"],
};

const minutes = (s) => (s < 90 ? `${s} 秒` : `${Math.round(s / 60)} 分钟`);
/** What the last absence was taken for, for a while after it. */
const GAP = {
  away: (s) => `刚才离开了 ${minutes(s)}，计时停过`,
  body: (s) => `刚才 ${minutes(s)}没看到你的脸，但你在座位上，计时没停`,
  hands: (s) => `刚才 ${minutes(s)}没看到你，但有键鼠操作，计时没停`,
  moving: (s) => `刚才 ${minutes(s)}没看到你，但画面在动，计时没停`,
};

/** The four readings for the home page and the desktop card: [name, value, a word more, whether it stands out]. Null while there is nothing to read. */
export function cameraCells(cam, mac = false) {
  if (!cam?.on || cam.hold || cam.state !== "on") return null;
  const here = cam.presence === "here";
  const seen = cam.aside;
  const where = cam.presence === "away" ? "座位空着" : cam.presence === "body" ? "在座位上" : !here ? "看不到头部" : (mac || !cam.second) ? "看到你了" : { main: "主屏", both: "两块屏", second: "副屏" }[cam.side];
  const gap = here && cam.gap && cam.gap.ago < 300 && !(seen && seen.ago < cam.gap.ago) ? GAP[cam.gap.why](cam.gap.seconds) : "";
  const more = cam.presence === "away" ? "计时已暂停" : gap ? gap
    : seen && !seen.now ? `刚才看了副屏 ${minutes(seen.seconds)}` : seen?.now && seen.title ? seen.title : "";
  return [
    ["离屏幕", here && cam.cm ? `${cam.cm} 厘米` : "—", cam.near ? "太近了" : cam.usual ? `平时约 ${cam.usual} 厘米` : "校准后更准", cam.near],
    ["眨眼", here && cam.rate != null ? `${cam.rate} 次/分` : "—", here && cam.slow && cam.rate == null ? "画面太慢，开灯试试" : here && cam.rate == null ? "正在数，约一分半" : cam.why?.includes("眨眼偏少") ? "偏少" : "", cam.why?.includes("眨眼偏少")],
    mac
      ? ["房间", "Mac 不支持", "", false, true]
      : ["房间", cam.dark ? "很暗" : cam.room == null ? "—" : cam.room < 0.5 ? "偏暗" : "够亮", cam.room == null && !cam.dark ? "校准后显示" : "", cam.dark],
    ["在看", where, more, cam.presence === "away"],
  ];
}

/** What the camera changes: [what, without it, with it]. The product page shows the same list. */
export const WITH = [
  ["什么时候提醒休息", "只看屏幕内容、键鼠和时间", "再加上眨眼、距离和房间亮度，最多占四成。状态好会晚一点提醒，疲劳时会早一点"],
  ["离开座位", "一段时间没操作才算离开", "座位空了约 20 秒就暂停计时，回来时问你有没有放松"],
  ["低头看书、看长文", "可能被当成离开", "看得到你，就接着计时"],
  ["看副屏时", "只分析正在操作的那块屏", "两块屏来回看，取两边的平均；一直看副屏，就只分析副屏。需要打开屏幕分析，并在校准时记住副屏"],
  ["自动调暗屏幕", "晚上才调，看画面和显示器有多亮", "看画面比房间亮多少，差得越多调得越多，白天房间暗也会调"],
  ["坐得太近、字太小、房间太暗", "不能提醒", "可以提醒"],
  ["景色随房间变暗", "不能用", "可以用"],
  ["哪个应用最费眼", "不能用", "可以用，需要单独打开"],
];

const WITH_MAC = [
  ["什么时候提醒休息", "只看屏幕内容、键鼠和时间", "再加上眨眼和距离，最多占四成。状态好会晚一点提醒，疲劳时会早一点"],
  ["离开座位", "一段时间没操作才算离开", "座位空了约 20 秒就暂停计时，回来时问你有没有放松"],
  ["低头看书、看长文", "可能被当成离开", "看得到你，就接着计时"],
  ["坐得太近、字太小", "不能提醒", "可以提醒"],
  ["哪个应用最费眼", "不能用", "可以用，需要单独打开"],
];

const LINKS = [
  ["MediaPipe", "在本机识别人脸的开源组件，Apache 2.0", "https://github.com/google-ai-edge/mediapipe"],
  ["Face Landmarker", "识别眼睛和头部位置的模型", "https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker"],
  ["EfficientDet-Lite0", "看不到脸时，判断座位上有没有人的模型", "https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector"],
  ["@mediapipe/tasks-vision", "软件里使用的安装包，版本 1.5.0", "https://www.npmjs.com/package/@mediapipe/tasks-vision"],
  ["Microsoft Edge WebView2", "打开摄像头和显示界面", "https://developer.microsoft.com/microsoft-edge/webview2/"],
];

const LINKS_MAC = [
  ...LINKS.slice(0, -1),
  ["Apple WebKit (WKWebView)", "打开摄像头和显示界面", "https://webkit.org/"],
];

const PRIVACY = "画面只在这台电脑的内存里看一眼就丢掉，不保存，不上传。距离和眨眼这些读数也不记录。保存在本机的只有校准结果，和你单独打开「哪个应用最费眼」后每个应用的累计数字。";

/** Sixteen seconds at a desk, four for each thing the camera looks at: how far, how often the eyes blink, how light, anybody there. */
export function cameraPicture(mac = false) {
  const label = mac
    ? "摄像头看三样东西：离屏幕多远、眨眼多不多、人在不在（房间亮度：Mac 不支持）"
    : "摄像头看四样东西：离屏幕多远、眨眼多不多、房间亮不亮、人在不在";
  const steps = ["离屏幕多远", "眨眼多不多", "房间亮不亮", "人在不在"].map((s, i) =>
    mac && i === 2
      ? `<button type="button" data-cam-scene="${i}" class="is-na" aria-label="房间亮度：Mac 不支持"><span>${s}</span><small>Mac 不支持</small></button>`
      : `<button type="button" data-cam-scene="${i}">${s}</button>`
  ).join("");
  return `
  <figure class="cam-show">
  <svg class="cam-picture" viewBox="0 -26 440 240" role="img" aria-label="${label}">
    <defs>
      <clipPath id="cam-clip"><rect y="-26" width="440" height="240" rx="16" /></clipPath>
      <linearGradient id="cam-beam" x1="0" x2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".34" /><stop offset="1" stop-color="var(--accent)" stop-opacity="0" /></linearGradient>
      <linearGradient id="cam-screenlight" x1="0" x2="1"><stop offset="0" stop-color="#cfeaff" stop-opacity=".6" /><stop offset="1" stop-color="#cfeaff" stop-opacity="0" /></linearGradient>
      <linearGradient id="cam-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdf94" stop-opacity=".75" /><stop offset="1" stop-color="#ffdf94" stop-opacity="0" /></linearGradient>
      <linearGradient id="cam-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9d4ee" /><stop offset="1" stop-color="#e9f4f3" /></linearGradient>
    </defs>
    <g clip-path="url(#cam-clip)">
      <rect class="cam-wall" y="-26" width="440" height="240" /><rect class="cam-floor" y="184" width="440" height="30" />
      <g class="cam-window"><rect x="318" y="26" width="84" height="74" rx="8" fill="url(#cam-sky)" />
        <circle class="cam-sun" cx="380" cy="46" r="8" />
        <g class="cam-night"><rect x="318" y="26" width="84" height="74" rx="8" /><circle cx="380" cy="46" r="7" /><path d="M334 44h.1M352 60h.1M340 78h.1M388 76h.1" /></g>
        <path class="cam-frame" d="M360 26v74M318 63h84" /><rect class="cam-frame" x="318" y="26" width="84" height="74" rx="8" /></g>
      <g class="cam-plant"><path d="M404 184c-2-22-12-30-20-34M404 184c0-28 4-38 14-46M404 184c-1-18-1-32-6-44" /><path class="cam-pot" d="M392 168h24l-4 20h-16z" /></g>
      <path class="cam-cord" d="M186 -26v52" /><path class="cam-shade" d="M166 44q3-18 20-18t20 18z" /><path class="cam-glow" d="M168 46l-46 140h128l-46-140z" fill="url(#cam-light)" />
      <g class="cam-chair"><path d="M288 98q10 2 9 16l-5 50" /><path d="M240 167h54" /><path d="M267 169v14M246 190q21-13 42 0" /></g>
      <g class="cam-body">
        <path class="cam-legs" d="M266 157h-43q-9 0-9 9v20h-10" />
        <path class="cam-shirt" d="M240 106q4-14 20-14 20 0 22 22l2 48h-42z" />
        <g class="cam-face"><path class="cam-skin" d="M250 82h16v14q-8 7-16 0z" /><path class="cam-skin" d="M238 50q18-8 30 6 6 26-10 33-16 5-19-9l-1-7-5-3 5-8z" />
          <path class="cam-hair" d="M237 53q0-20 23-19 23 2 21 26-1 18-12 24-1-12-5-20-4 2-7-2 1-8-20-9z" />
          <g class="cam-wink"><circle cx="243" cy="62" r="2.3" /></g></g>
        <path class="cam-arm" d="M262 108q-6 26-22 27h-38" /><circle class="cam-skin cam-hand" cx="200" cy="134" r="5.5" />
      </g>
      <g class="cam-walk"><g transform="translate(520 -42) scale(-1 1)"><path class="cam-legs cam-stride" d="M261 154v68h-9" /><path class="cam-legs cam-stride is-other" d="M261 154v68h-9" />
        <path class="cam-shirt" d="M240 106q4-14 20-14 20 0 22 22l2 48h-42z" /><g class="cam-head"><path class="cam-skin" d="M250 82h16v14q-8 7-16 0z" /><path class="cam-skin" d="M238 50q18-8 30 6 6 26-10 33-16 5-19-9l-1-7-5-3 5-8z" />
          <path class="cam-hair" d="M237 53q0-20 23-19 23 2 21 26-1 18-12 24-1-12-5-20-4 2-7-2 1-8-20-9z" />
          <g class="cam-wink"><circle cx="243" cy="62" r="2.3" /></g></g>
        <path class="cam-arm cam-swing" d="M262 108q2 22-4 44" /></g></g>
      <path class="cam-cone" d="M76 60L262 16v106z" fill="url(#cam-beam)" />
      <path class="cam-desk" d="M34 142h180" /><path class="cam-leg" d="M96 145v40M74 187h44" /><path class="cam-keys" d="M172 138h34" />
      <path class="cam-stand" d="M70 112v26M54 139h34" /><rect class="cam-screen" x="64" y="66" width="10" height="56" rx="4" />
      <rect class="cam-lens" x="62" y="55" width="16" height="9" rx="4" /><circle class="cam-dot" cx="75" cy="59.500" r="1.8" />
      <rect class="cam-dusk" y="-26" width="440" height="240" />
      <path class="cam-shine" d="M76 70L236 48v92L76 118z" fill="url(#cam-screenlight)" /><rect class="cam-lit" x="73" y="70" width="3" height="48" rx="1.5" />
      <g class="cam-far"><g class="cam-rule"><path d="M82 90H232M82 84v12M232 84v12" /></g>
        <g class="cam-tag is-far"><rect x="122" y="76" width="70" height="26" rx="13" /><text x="157" y="93.500">80 厘米</text></g>
        <g class="cam-tag is-near"><rect x="102" y="76" width="70" height="26" rx="13" /><text x="137" y="93.500">45 厘米</text></g></g>
      <g class="cam-lids"><path class="cam-wire" d="M246 60L300 58" /><circle class="cam-glass" cx="340" cy="62" r="42" />
        <g class="cam-eye"><path class="cam-white" d="M310 63q30-29 60 0-30 25-60 0z" /><circle class="cam-iris" cx="340" cy="61" r="11" /><circle class="cam-pupil" cx="340" cy="61" r="5" /><circle fill="#fff" cx="344" cy="57" r="2.4" />
          <path class="cam-points" d="M310 63h.1M320 55.500h.1M331 50.500h.1M349 50.500h.1M360 55.500h.1M370 63h.1M358 71h.1M340 75.500h.1M322 71h.1" /></g>
        <path class="cam-shut" d="M311 64q29 14 58 0" /></g>
      <g class="cam-stop"><rect x="96" y="70" width="112" height="30" rx="15" /><path d="M112 79v12M118 79v12" /><text x="160" y="90">计时暂停</text></g>
    </g>
  </svg>
  <figcaption class="cam-steps">${steps}</figcaption></figure>`;
}
export const PICTURE = cameraPicture(false);

const SCENE = 4000; // ms for each of the four
/** Show one of the four at once, twice over; then the picture goes on by itself. Where nothing may move it stands still at its clearest moment. */
export function playScene(figure, i) {
  const all = figure.getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().duration === 4 * SCENE);
  const still = all.every((a) => getComputedStyle(a.effect.target, a.effect.pseudoElement).animationPlayState === "paused");
  const to = (ms) => all.forEach((a) => (a.currentTime = ms));
  clearTimeout(figure.again);
  to(i * SCENE + (still ? SCENE * 0.52 : 0));
  if (!still) figure.again = setTimeout(() => to(i * SCENE), SCENE - 60);
}
globalThis.document?.addEventListener("click", (ev) => {
  const b = ev.target.closest?.("[data-cam-scene]");
  if (b) playScene(b.closest(".cam-show"), Number(b.dataset.camScene));
});

const table = (mac) => `<table class="cam-table"><thead><tr><th></th><th>不开摄像头</th><th>打开摄像头</th></tr></thead><tbody>${(mac ? WITH_MAC : WITH).map(([what, no, yes]) => `<tr><th>${what}</th><td>${no}</td><td>${yes}</td></tr>`).join("")}</tbody></table>`;
const links = (mac) => `<ul class="cam-links">${(mac ? LINKS_MAC : LINKS).map(([name, what, url]) => `<li><a href="${url}" data-link="${url}" target="_blank" rel="noreferrer" translate="no">${name}</a><span>${what}</span></li>`).join("")}</ul>`;
const more = (mac) => `
  <details class="cam-more"><summary>开和不开有什么区别</summary>${table(mac)}</details>
  <details class="cam-more"><summary>用到的开源组件</summary>${links(mac)}</details>`;

const problem = `<div class="scene-sub cam-problem" role="alert"></div>`;
const calButton = (cal) => `<button type="button" class="${cal?.k ? "btn-ghost" : "btn-primary"}" data-cam="cal">${cal?.k ? "重新校准" : "校准，约一分钟"}</button>`;
const openNow = `<button type="button" class="btn-primary" data-cam="open">现在打开</button>`;
const openMacCamSettings = `<button type="button" class="btn-ghost" data-link="${MAC_CAMERA_SETTINGS}" style="padding:3px 9px;font-size:12px;">打开摄像头权限设置</button>`;

/** The page of the tour. */
export const cameraPage = (state) => {
  const { camera, config } = state;
  const mac = isMac(state);
  return `
  <div class="tour-picks" role="group"><button type="button" data-cam="off" class="${camera?.on ? "" : "on"}" aria-pressed="${!camera?.on}">不开启</button><button type="button" data-cam="on" class="${camera?.on ? "on" : ""}" aria-pressed="${Boolean(camera?.on)}">开启摄像头</button></div>
  ${problem}
  <section class="cam-body cam-tour" ${camera?.on ? "" : "inert"}>${cameraPicture(mac)}
  <ul class="tour-tips"><li>离屏幕多远：按眼睛在画面里的大小估算。</li><li>眨眼多不多：盯久了眨眼会变少。</li>${mac ? "" : `<li>${"房间有多亮：和屏幕亮度比一比。"}</li>`}<li>人在不在：座位空了就暂停计时。</li></ul>
  <div class="cam-row">${calButton(config.camera_cal)}<span class="scene-sub" data-cam-line>${cameraLine(camera, mac)}</span></div></section>
  <div class="scene-sub">${PRIVACY}</div>${more(mac)}`;
};

/** The page in the settings. `field` and `check` are the page's own rows. With the feature off everything that hangs on it is grey. */
export function cameraCard(state, { stepField, checkField }) {
  const c = state.config || {};
  const cam = state.camera || {};
  const cal = c.camera_cal || {};
  const mac = isMac(state);
  const waits = cam.hold === "ask" || cam.hold === "no";
  const calNote = mac
    ? (cal.cm ? `校准过，你平时离屏幕约 ${cal.cm} 厘米` : "校准后，离屏幕多远才准")
    : (cal.cm ? (cal.side != null ? `校准过，你平时离屏幕约 ${cal.cm} 厘米，记住了副屏` : `校准过，你平时离屏幕约 ${cal.cm} 厘米，没有记副屏`) : "校准后，距离、副屏和房间亮度才准");
  return `
    <section class="desk-card wide-card" id="camera-card">
      <div class="desk-head"><h3>摄像头</h3><small>可选，不启用也能正常使用</small></div>
      <div class="form-row cam-master">
        <div><div>启用摄像头功能</div><div class="scene-sub">${cam.on ? "关掉后摄像头不再打开，下面的功能一起停用" : "现在没有启用：摄像头不会打开，识别组件也不会载入，下面的功能都停用"}</div></div>
        <input type="checkbox" id="cfg-camera" data-cam="${cam.on ? "off" : "on"}" ${cam.on ? "checked" : ""} />
      </div>
      ${problem}
      <div class="scene-sub">${PRIVACY}</div>${more(mac)}
    </section>
    <section class="desk-card wide-card cam-body" ${cam.on ? "" : "inert"}>
      <div class="cam-top">${cameraPicture(mac)}<div>
        <div class="desk-head"><h3>现在的读数</h3>${cam.on ? "" : `<small>${"未启用"}</small>`}</div>
        <div id="cam-now"></div>
        <div class="cam-row">${waits ? openNow : ""}${calButton(cal)}${!mac && cal.side != null && cam.beside && edgeOf(cal, c.camera_edges) == null ? `<button type="button" class="btn-primary" data-cam="edge">补记主屏的边</button>` : ""}<span class="scene-sub">${calNote}</span></div>
      </div></div>
    </section>
    <section class="desk-card cam-body" ${cam.on ? "" : "inert"}>
      <div class="desk-head"><h3>打开与提示</h3></div>
      ${checkField("camera_auto", "启动软件后自动打开摄像头", c.camera_auto !== false, "关掉后，每次启动会先弹窗问你")}
      ${checkField("camera_tips", mac ? "坐姿提示" : "坐姿和光线提示", c.camera_tips !== false, mac ? "太近、字太小或检测不到头部时提示，同一种提示至少隔 10 分钟；玩游戏和全屏时不弹" : "太近、字太小、房间太暗或检测不到头部时提示，同一种提示至少隔 10 分钟；玩游戏和全屏时不弹")}
      <div data-needs="camera_tips">${stepField("near_cm", "离屏幕多近时提示", c.near_cm ?? 45, 30, 110, 5, "厘米")}</div>
    </section>
    <section class="desk-card cam-body" ${cam.on ? "" : "inert"}>
      <div class="desk-head"><h3>更多用处</h3></div>
      ${mac ? "" : checkField("camera_scene", "关灯后，景色慢慢入夜", c.camera_scene !== false, "你手动选了时段就不会变")}
      ${checkField("camera_apps", "哪个应用最费眼", Boolean(c.camera_apps), "结果在「统计与时间线」里。只保存每个应用的累计数字：用了多久、眨眼几次、平均多远。关掉就会清空")}
    </section>`;
}

const cells = (list) => list.map(([name, value, note, loud, muted]) => `<div class="metric-box cam-cell ${loud ? "is-loud" : ""}${muted ? " is-na" : ""}"><div class="metric-lbl">${name}</div><div class="metric-val">${value}</div><div class="scene-sub">${note}</div></div>`).join("");

/** What the camera sees, as boxes, or one line on why there is nothing to see. */
export function cameraStrip(cam, mac = false) {
  if (!cam?.on) return "";
  const list = cameraCells(cam, mac);
  if (list) return `<div class="signals-grid cam-grid">${cells(list)}</div>`;
  const action = cam.hold === "ask" || cam.hold === "no" ? openNow : mac && cam.state === "denied" ? openMacCamSettings : "";
  return `<div class="cam-row cam-quiet"><span class="scene-sub">摄像头：${cameraLine(cam, mac)}</span>${action}</div>`;
}

const APPS = 6; // so many before the rest is asked for
/** A card of the statistics: how much less than usual the user blinks in each app, and how much closer they sit.
 *  `colours` are those for easier and harder, `all` shows every app. Without a camera there is only what it saw before, if anything. */
export function appsCard(state, colours, all, names) {
  const { camera, config } = state || {};
  const { rows = [], rate, cm } = camera?.apps || {};
  const mac = isMac(state);
  if (!config?.camera && rows.length < 2) return "";
  const head = (small) => `<div class="desk-head"><h3>哪个应用最费眼</h3><small>${small}</small></div>`;
  if (!config.camera_apps) {
    return `${head("")}<div class="app-eyes-off"><span class="scene-sub">打开后，会比较你在每个应用里眨眼多少、坐得多近。只存累计数字，随时可以清除。</span><button type="button" class="btn-ghost" data-apps="open">去设置里打开</button></div>`;
  }
  const clear = `<button type="button" class="link-btn" data-cam="clear">清除这些数字</button>`;
  if (rows.length < 2) return `${head("摄像头看到的")}<div class="scene-sub">每个应用用满 10 分钟才会列出来，有两个以上才能比较。${rows.length ? "现在有 1 个。" : ""}</div>${rows.length ? clear : ""}`;
  const most = Math.max(0.25, ...rows.flatMap((r) => [Math.abs(r.less), Math.abs(r.near)]));
  const share = (v) => `${Math.round(Math.abs(v) * 100)}%`;
  const bar = (v, tip) => `<span class="app-eyes-bar" title="${tip}"><i class="${v > 0 ? "hard" : ""}" style="width:${((Math.abs(v) / most) * 50).toFixed(1)}%"></i></span>`;
  const label = (app) => (mac ? appLabel(app, names).replace(/\.exe$/i, "") : app.replace(/\.exe$/i, ""));
  const list = (all ? rows : rows.slice(0, APPS)).map((r) => `<div class="app-eyes-row">
      <span class="app-eyes-name"><b>${own(esc(label(r.app)))}</b><span class="scene-sub">${r.minutes} 分钟</span></span>
      ${bar(r.less, Math.abs(r.less) < 0.005 ? "和平均一样" : r.less > 0 ? `眨眼比平均少 ${share(r.less)}` : `眨眼比平均多 ${share(r.less)}`)}<span>${r.rate} 次/分</span>
      ${r.cm ? `${bar(r.near, Math.abs(r.near) < 0.005 ? "和平均一样" : r.near > 0 ? `比平均近 ${share(r.near)}` : `比平均远 ${share(r.near)}`)}<span>${r.cm} 厘米</span>` : "<span></span><span>—</span>"}
    </div>`).join("");
  return `${head("最费眼的排在前面")}
    <div class="app-eyes" style="--easy:${colours[0]};--hard:${colours[1]}">
      <div class="app-eyes-row app-eyes-top"><span></span><span><b>眨眼</b> <span>平均 ${rate} 次/分</span></span><span><b>距离</b> <span>${cm ? `平均 ${cm} 厘米` : ""}</span></span></div>
      ${list}
    </div>
    <div class="load-legend app-eyes-foot"><span><i style="background:${colours[1]}"></i>眨眼更少、坐得更近</span><span><i style="background:${colours[0]}"></i>眨眼更多、坐得更远</span><span class="scene-sub">中线是你的平均</span>
      <span class="app-eyes-do">${rows.length > APPS ? `<button type="button" class="link-btn" data-apps="${all ? "few" : "all"}">${all ? "只看前几个" : `全部 ${rows.length} 个`}</button>` : ""}${clear}</span></div>`;
}

/** Keep what is on the page up to date, once a second. */
export function patchCamera(state) {
  const mac = isMac(state);
  document.querySelectorAll("[data-cam-line]").forEach((el) => setText(el, cameraLine(state.camera, mac)));
  const now = document.getElementById("cam-now");
  const boxes = say(state.camera?.on ? cameraStrip(state.camera, mac) : cells(["离屏幕", "眨眼", "房间", "在看"].map((n) => (mac && n === "房间" ? [n, "Mac 不支持", "", false, true] : [n, "—", ""]))).replace(/^/, `<div class="signals-grid cam-grid">`) + "</div>");
  if (now && now.dataset.now !== boxes) now.innerHTML = now.dataset.now = boxes;
}

// ---- Switching ----
let shown = null;
/** The window with the camera lives as long as the setting is on, and not before a yes where one was asked for. */
export function followCamera(state) {
  const paused = isMac(state) ? ["ask", "no", "idle"] : ["ask", "no"];
  const on = Boolean(state.config?.camera) && !paused.includes(state.camera?.hold);
  if (on !== shown) tauriCall("camera_window", { open: (shown = on) });
}

/** Asks for the permission here, where a question can be seen, and lets go of the camera at once. Returns what went wrong. */
async function permission(mac = false) {
  if (!(await isTauri())) return "这里是网页预览，摄像头只在桌面软件里能用。";
  if (mac) {
    const status = await tauriCall("camera_permission_status");
    if (status === "denied" || status === "restricted") return MAC_BLOCKED;
    try {
      (await navigator.mediaDevices.getUserMedia({ video: true })).getTracks().forEach((track) => track.stop());
      return "";
    } catch (e) {
      if (e?.name === "NotAllowedError" || e?.name === "SecurityError") return MAC_BLOCKED;
      return { NotFoundError: "没有找到摄像头。接上以后再试一次。", NotReadableError: "摄像头正被别的应用使用。关掉那个应用后再试一次。" }[e?.name] || "摄像头没有打开，请再试一次。";
    }
  }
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
  else if (what === "open") await app.dispatch("camera_answer", { open: true });
  else if (what === "cal") return calibrate(app, redraw), true;
  else if (what === "edge") return calibrate(app, redraw, EDGE), true;
  else {
    const mac = isMac(app.state?.());
    button.disabled = true;
    const wrong = await permission(mac);
    if (wrong) {
      button.disabled = false;
      if (button.type === "checkbox") button.checked = false;
      const line = button.closest(".tour-picks, .cam-master").nextElementSibling;
      line.textContent = t(wrong);
      if (wrong === BLOCKED) line.insertAdjacentHTML("beforeend", say(` <a href="#" data-link="ms-settings:privacy-webcam">打开 Windows 设置</a>`));
      else if (wrong === MAC_BLOCKED) line.insertAdjacentHTML("beforeend", say(` <button type="button" class="btn-ghost" data-link="${MAC_CAMERA_SETTINGS}" style="padding:3px 9px;font-size:12px;margin-left:6px;">打开摄像头权限设置</button>`));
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

/** What was measured at the edge belongs to this very calibration; see `border` in core/camera.py. */
const edgeOf = (cal, edges = []) => edges.find(([yaw, side]) => yaw === cal.yaw && side === cal.side)?.[2];

const EDGE = {
  title: "主屏到哪里为止？",
  text: "接下来屏幕会变暗，主屏靠近副屏的那条边上有一个亮点。像平时那样转头看着它，约 5 秒。这样看主屏边上时，就不会当成在看副屏。",
  go: "开始，看着亮点", busy: "看着主屏边上的亮点，约 5 秒…", skip: "跳过",
  async run(cal, _card, app) {
    let stopped = false;
    const off = onPeer((msg) => msg.type === "cover-stop" && (stopped = true));
    try {
      await app.dispatch("camera_testing", { seconds: 60 });
      await tauriCall("cover_screens", { open: true });
      await wait(1200);
      tellPeers({ type: "cover", shade: 96, dot: app.state().camera.beside, says: t("看着这个点") }); // light enough to see the face by
      await wait(2200);
      const r = stopped ? null : await ask("look", 2500);
      if (stopped) return "已停下。准备好了可以再来一次。";
      if (!r || !(r.seen > 0.4) || r.yaw === null) return NO_FACE;
      const at = (r.yaw - cal.yaw) / (cal.side - cal.yaw);
      if (at < -0.2) return "头转到另一边去了。看着屏幕边上的亮点，再试一次。";
      if (at > 0.8) return "和看副屏中间时几乎一样，分不清。像平时那样看着亮点再试一次，还是不行就重新校准，或者跳过这一步。";
      return { edge: +r.yaw.toFixed(1) };
    } finally {
      off();
      tauriCall("cover_screens", { open: false });
      app.dispatch("camera_testing", { seconds: 120 });
    }
  },
};

const CAL = [
  {
    title: "先记住你平时的位置",
    text: "坐成平时的样子，看着主屏中间，头别动。用尺子量一下眼睛到屏幕多远，不方便量就估一下，手臂伸直大约是 60 厘米。以后坐得比这近，就算更费眼。",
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
    second: true,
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
  EDGE, // only with one other screen, to the left or right
  {
    light: true,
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

/** A few short steps over the page, or `only` one of them. What was measured is kept after each, so leaving half-way loses nothing. */
export function calibrate(app, done = () => {}, only = null) {
  document.querySelector(".cam-cal")?.remove();
  const host = document.createElement("div");
  host.className = "tour is-middle cam-cal";
  host.innerHTML = `<div class="tour-shade"></div><div class="tour-card" role="dialog" aria-modal="true" tabindex="-1"></div>`;
  const card = host.lastElementChild;
  const state = app.state();
  const mac = isMac(state);
  const singleScreen = state.camera?.screens === 1;
  const cal = { ...(state.config.camera_cal || {}) };
  let edges = state.config.camera_edges || [];
  const steps = only
    ? [only]
    : CAL.filter((s) => {
        if (mac && s.light) return false;
        if ((mac || singleScreen) && (s.second || s === EDGE)) return false;
        if (s === EDGE && !state.camera?.beside) return false;
        return true;
      });
  let step = 0;
  let busy = false;

  function draw(problem = "") {
    const s = steps[step];
    card.innerHTML = say(s
      ? `<h2>${s.title}</h2><p>${s.text}</p><div class="tour-body">${s.body?.(cal) || ""}<div class="scene-sub cam-problem" role="alert">${problem}</div></div>
        <footer><span class="tour-dots" aria-label="第 ${step + 1} 步，共 ${steps.length} 步">${steps.map((_, i) => `<i class="${i === step ? "on" : i < step ? "past" : ""}"></i>`).join("")}</span>
        <button type="button" class="link-btn" data-do="close">以后再说</button>${s.skip ? `<button type="button" class="btn-ghost" data-do="skip">${s.skip}</button>` : ""}
        <button type="button" class="btn-primary" data-do="run">${s.go}</button></footer>`
      : `<h2>校准好了</h2><p>挪了屏幕或者换了房间，再校准一次就行。每个摄像头的校准会分开记住。</p><div class="tour-body"><div class="scene-sub" data-cam-line>${cameraLine(app.state().camera, mac)}</div></div>
        <footer><span class="tour-dots"></span><button type="button" class="btn-primary" data-do="close">完成</button></footer>`);
    const { offsetWidth: w, offsetHeight: h } = card;
    card.style.translate = `${Math.round((innerWidth - w) / 2)}px ${Math.round(Math.max(12, (innerHeight - h) / 2))}px`;
  }
  const close = () => {
    host.remove();
    app.dispatch("camera_testing", { seconds: 0 });
    done();
  };
  host.addEventListener("click", async (ev) => {
    const what = ev.target.closest("[data-do]")?.dataset.do;
    if (!what || busy) return;
    if (what === "close") return close();
    const s = steps[step];
    if (what === "skip") s.skipped?.(cal);
    else {
      busy = true;
      card.querySelectorAll("button").forEach((b) => (b.disabled = true));
      card.querySelector(".cam-problem").textContent = t(s.busy);
      const wrong = await s.run(cal, card, app).catch(() => "没有量出来，请再试一次。");
      busy = false;
      if (typeof wrong === "string") return draw(wrong);
      if (wrong) edges = [...edges.filter(([yaw, side]) => yaw !== cal.yaw || side !== cal.side), [cal.yaw, cal.side, wrong.edge]].slice(-7);
    }
    await app.dispatch("save_config", { config: { camera_cal: cal, camera_edges: edges } });
    step++;
    if (steps[step] === EDGE && cal.side == null) step++;
    draw();
    card.focus({ preventScroll: true });
  });
  document.body.append(host);
  app.dispatch("camera_testing", { seconds: 120 }); // no tips and no dimming meanwhile
  draw();
  card.focus({ preventScroll: true });
}
