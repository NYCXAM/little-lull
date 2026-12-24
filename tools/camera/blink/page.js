/**
 * How well does the app count blinks? It reads the camera with the app's own code (lens.js, signals.js).
 * Pictures stay in this page's memory until it closes; only numbers are written, to tools/camera/vendor on this computer.
 */
import { WANTED, detector, draw, paced, readFace, watch } from "/@app/lens.js";
import { Blinks } from "/@app/signals.js";
import { count, match, maybe } from "./score.js";

const page = document.getElementById("page");
const mirror = document.getElementById("mirror");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const canvas = new OffscreenCanvas(640, 480);
const FACE = new URL("/face", location.href).href;

let face, stream, part = null; // the part being recorded
let blinks = new Blinks();
let now = null; // the last face seen
const parts = [];
const faceAt = [];

function examine(source, t) {
  draw(canvas, source);
  const r = face.detectForVideo(canvas, t);
  now = readFace(r, canvas);
  const hit = blinks.tick(t, now ? now.closed : null);
  if (!part) return;
  const eyes = r.faceLandmarks[0]?.length ? [33, 263, 159, 145, 386, 374].map((i) => r.faceLandmarks[0][i]) : null;
  if (eyes) part.box = [eyes[0].x, eyes[0].y, eyes[1].x, eyes[1].y];
  const m = r.facialTransformationMatrixes[0]?.data;
  const lids = r.faceBlendshapes[0]?.categories.filter((c) => /^eye(Blink|LookDown)/.test(c.categoryName)).map((c) => +c.score.toFixed(3));
  const gap = eyes && [[2, 3], [4, 5]].map(([a, b]) => +(Math.hypot(eyes[a].x - eyes[b].x, ((eyes[a].y - eyes[b].y) * canvas.height) / 640) * 640).toFixed(2));
  part.rows.push([Math.round(t), now && +now.closed.toFixed(3), now && +now.yaw.toFixed(1), m ? +((Math.atan2(-m[9], Math.hypot(m[8], m[10])) * 180) / Math.PI).toFixed(1) : null, now && +now.iris.toFixed(1), lids ?? null, gap]);
  if (hit) part.counted.push(Math.round(t));
}

/** Keeps the picture for the second look, in memory. */
function keep(source) {
  if (!part?.keep) return;
  const mine = part;
  const c = new OffscreenCanvas(640, 480);
  draw(c, source);
  const row = { t: Math.round(performance.now()), blob: null, box: mine.box };
  mine.shots.push(row);
  c.convertToBlob({ type: "image/jpeg", quality: 0.9 }).then((b) => (row.blob = b));
}

const show = (html) => (page.innerHTML = html);
/** Shows a page with a button and waits for it, or for the space bar. Returns the pressed button's name. */
function press(html, buttons) {
  show(`${html}<div class="go">${buttons.map(([id, name], i) => `<button type="button" data-id="${id}" class="${i ? "plain" : ""}">${name}</button>`).join("")}</div>`);
  return new Promise((done) => {
    const end = (id) => (removeEventListener("keydown", key), done(id));
    const key = (ev) => ev.code === "Space" && !ev.target.closest?.("button, input") && (ev.preventDefault(), end(buttons[0][0]));
    addEventListener("keydown", key);
    page.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => end(b.dataset.id)));
  });
}

const EYE = `<svg viewBox="0 0 300 180" role="img" aria-label="眼睛"><path d="M30 90Q150 -20 270 90Q150 200 30 90Z" fill="#fff" stroke="#17413f" stroke-width="6"/><g class="lid"><circle cx="150" cy="90" r="42" fill="#3b7d76"/><circle cx="150" cy="90" r="18" fill="#12201f"/></g><path class="shut" d="M30 90Q150 150 270 90" fill="none" stroke="#17413f" stroke-width="10" stroke-linecap="round" opacity="0"/><circle class="ring" cx="150" cy="90" r="150" fill="none" stroke="#e08a2e" stroke-width="7" opacity="0"/></svg>`;

/** A ring closes in on an eye; when it arrives the eye shuts, and so does the person. Returns the moments. */
async function cues(n) {
  show(`<div class="cue">${EYE}</div>`);
  const [ring, lid, shut, white] = [".ring", ".lid", ".shut", "path"].map((s) => page.querySelector(s));
  const at = [];
  await wait(1800);
  for (let i = 0; i < n; i++) {
    const from = performance.now();
    await new Promise((done) => (function step() {
      const k = Math.min(1, (performance.now() - from) / 1100);
      ring.setAttribute("r", 150 - 100 * k);
      ring.setAttribute("opacity", k);
      k < 1 ? requestAnimationFrame(step) : done();
    })());
    at.push(Math.round(performance.now()));
    window.dispatchEvent(new Event("blink-now"));
    const closed = (on) => (lid.setAttribute("opacity", on ? 0 : 1), white.setAttribute("opacity", on ? 0 : 1), shut.setAttribute("opacity", on ? 1 : 0), on || ring.setAttribute("opacity", 0));
    closed(true);
    await wait(190);
    closed(false);
    await wait(1100 + Math.random() * 1500);
  }
  return at;
}

const READ = `<h1>照平时的样子读一遍</h1><p class="text">湖边的小路上，天刚亮就有人散步。卖早点的铺子支起蒸笼，白汽顺着屋檐往上飘，被风一吹就散了。桥下停着两条木船，船夫坐在船头整理缆绳，偶尔抬头看看水面。对岸的山还罩着一层薄雾，只露出塔尖。有个孩子蹲在石阶上喂鱼，一小块馒头掉下去，水里立刻聚起一圈红色。</p><p class="text">到了中午，雾全散了，湖面亮得像铺了一层碎银。游客多起来，桥上走走停停，拍照的人把路堵住一半。茶馆的老板搬出几把竹椅，放在柳树底下，泡一壶茶可以坐到太阳偏西。傍晚起风，柳条一齐往东边摆，最后一班船慢慢靠岸，灯一盏一盏亮起来，水里也跟着多了一排灯。</p>`;
const LINE = "周三下午三点开会，记得带上打印好的两份表格和一支笔。";

const QUICK = location.search === "?quick"; // a short run, to check the page itself
async function live(ms) {
  await wait(QUICK ? ms / 5 : ms);
  return [];
}
const PLAN = [
  { id: "normal", name: "平时的坐姿", n: 12, keep: true, about: "坐成平时的样子看屏幕。橙色的圈会慢慢缩小，圈碰到眼睛、眼睛闭上的那一刻，你也眨一下。像平时那样轻轻眨，不用用力，中间尽量别眨。一共 12 次，约 45 秒。" },
  { id: "read", name: "读一段文字", keep: true, about: "这一步没有提示。照平时的样子读屏幕上的文字，约 50 秒，读完了就再看一遍。想眨就眨，不用数。", run: () => (show(READ), live(50000)) },
  { id: "type", name: "低头打字", keep: true, about: "照着抄一句话，可以低头看键盘，约 25 秒。抄完了就再抄一遍，写错没关系。这里也不用管眨眼。", run: () => (show(`<h1>照着抄，可以低头看键盘</h1><p class="text">${LINE}</p><input class="type" aria-label="抄在这里" />`), page.querySelector("input").focus(), live(25000)) },
  { id: "far", name: "往后靠", n: 8, about: "往后靠，离屏幕远一些，像看视频那样。然后继续跟着圆圈眨，一共 8 次。" },
  { id: "tilt", name: "换个角度", n: 8, about: "模仿笔记本屏幕开合：把摄像头往上或往下扳一点，让脸偏到画面的上边或下边，但还看得全。右下角是现在的画面。扳好后坐回平时的样子，再跟着圆圈眨 8 次。" },
  { id: "side", name: "看着副屏", n: 10, side: true, about: "先把摄像头扳回原位，再把这个网页的窗口拖到副屏上。身子坐在原来的位置，像平时看副屏那样转过头去，跟着圆圈眨 10 次。没有副屏就跳过这一步和下一步。" },
  { id: "sideread", name: "在副屏上读字", keep: true, side: true, about: "网页留在副屏上，照平时的样子读一段文字，约 40 秒。想眨就眨，不用数。读完可以把网页拖回主屏。", run: () => (show(READ), live(40000)) },
];

async function record(p) {
  mirror.hidden = true;
  part = { id: p.id, name: p.name, rows: [], counted: [], shots: [], keep: Boolean(p.keep), side: Boolean(p.side), box: null };
  const mine = part;
  mine.from = Math.round(performance.now());
  mine.cues = p.run ? (await p.run(), null) : await cues(QUICK ? 4 : p.n);
  await wait(400);
  part = null;
  parts.push(mine);
}

/** Small pictures of the eyes around each moment that might have been a blink; the person decides. */
async function decide(list) {
  show(`<h1>哪些是真的眨眼？</h1><p>下面是刚才读字和打字时，眼皮动过的时刻。每条从左到右是连续的画面。中间有闭上的就点“眨了”，只是往下看或者没闭上就点“没有”。这样才有正确答案可以对。</p><p class="soft">画面只在这个网页的内存里，关掉网页就没了。</p><div id="strips"></div><div class="go"><button type="button" id="done" disabled>都选好了</button></div>`);
  const host = document.getElementById("strips");
  for (const [i, m] of list.entries()) {
    const near = m.part.shots.filter((s) => s.blob && s.t > m.t - 210 && s.t < m.t + 330);
    const take = near.filter((_, k) => k % Math.ceil(near.length / 9) === 0).slice(0, 9);
    const row = document.createElement("div");
    row.className = "strip";
    row.innerHTML = `<b>${i + 1}</b><canvas width="1080" height="90"></canvas><div class="go"><button type="button" data-v="1">眨了</button><button type="button" data-v="0">没有</button></div>`;
    const g = row.querySelector("canvas").getContext("2d");
    for (const [k, s] of take.entries()) {
      const bmp = await createImageBitmap(s.blob);
      const [x1, y1, x2, y2] = s.box || m.part.box;
      const w = Math.hypot(x2 - x1, y2 - y1) * bmp.width * 1.5;
      g.drawImage(bmp, ((x1 + x2) / 2) * bmp.width - w / 2, ((y1 + y2) / 2) * bmp.height - w * 0.19, w, w * 0.38, k * 120, 0, 116, 90);
      bmp.close();
    }
    row.onclick = (ev) => {
      const v = ev.target.dataset.v;
      if (v === undefined) return;
      m.real = v === "1";
      row.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === ev.target));
      document.getElementById("done").disabled = list.some((x) => x.real === undefined);
    };
    host.append(row);
  }
  if (!list.length) document.getElementById("done").disabled = false;
  await new Promise((r) => (document.getElementById("done").onclick = r));
}

// ---- The same pictures once more, as other cameras would have seen them ----
const tmp = new OffscreenCanvas(640, 480);
function altered(kind, bmp) {
  const [w, h] = [bmp.width, bmp.height];
  if (tmp.height !== h) tmp.height = h;
  const g = tmp.getContext("2d");
  g.globalCompositeOperation = "source-over";
  g.filter = "none";
  if (kind === "low") {
    const s = new OffscreenCanvas(w / 2, h / 2);
    s.getContext("2d").drawImage(bmp, 0, 0, w / 2, h / 2);
    g.drawImage(s, 0, 0, w, h);
  } else if (kind === "wide") { // a laptop's lens sees about 78 degrees instead of 55: everything is smaller
    g.filter = "blur(12px)";
    g.drawImage(bmp, 0, 0, w, h);
    g.filter = "none";
    g.drawImage(bmp, w * 0.18, h * 0.18, w * 0.64, h * 0.64);
  } else if (kind === "back") { // a bright window behind: the face is dark and noisy
    g.filter = "brightness(0.28)";
    g.drawImage(bmp, 0, 0, w, h);
    g.filter = "none";
    const px = g.getImageData(0, 0, w, h);
    for (let i = 0; i < px.data.length; i += 4) {
      const n = (Math.random() + Math.random() + Math.random() - 1.5) * 26;
      for (let k = 0; k < 3; k++) px.data[i + k] += n;
    }
    g.putImageData(px, 0, 0);
  } else {
    g.drawImage(bmp, 0, 0, w, h);
    if (kind === "sun") { // sun from one side: that half of the face is burnt out
      g.globalCompositeOperation = "lighter";
      const light = g.createLinearGradient(0, 0, w, 0);
      light.addColorStop(0, "rgb(235 230 215)");
      light.addColorStop(0.48, "rgb(150 145 130)");
      light.addColorStop(0.62, "rgb(0 0 0)");
      g.fillStyle = light;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "source-over";
    }
  }
  return tmp;
}
const OTHERS = [["same", "原样再算一遍"], ["fast", "每秒看 30 张", 0], ["slow", "昏暗时只有 7 张", 135], ["low", "低清（320×240）"], ["wide", "笔记本广角"], ["back", "背后是亮窗"], ["sun", "侧面阳光直射"]];

async function others(tell) {
  const out = {};
  const jobs = parts.filter((p) => p.keep && !p.side);
  const all = OTHERS.length * jobs.length;
  let n = 0;
  for (const [kind, , gap = 60] of OTHERS) {
    const eye = await detector(FACE);
    out[kind] = {};
    let clock = 1;
    for (const p of jobs) {
      const rows = [];
      let next = 0;
      for (const s of p.shots) {
        if (!s.blob || s.t < next) continue;
        next = s.t + gap;
        const bmp = await createImageBitmap(s.blob);
        const c = altered(kind, bmp);
        bmp.close();
        const f = readFace(eye.detectForVideo(c, (clock += 34)), c);
        rows.push([s.t, f && +f.closed.toFixed(3), f && +f.iris.toFixed(1)]);
        if (rows.length % 40 === 0) tell((n + (p.shots.indexOf(s) + 1) / p.shots.length) / all), await wait(0);
      }
      out[kind][p.id] = rows;
      tell(++n / all);
    }
    eye.close();
  }
  return out;
}

const share = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "—");
async function finish(more, sure) {
  const real = (p) => p.cues || sure.filter((m) => m.part === p && m.real).map((m) => m.t);
  const table = parts.map((p) => ({ part: p, m: match(real(p), p.counted) }));
  const rows = table.map(({ part: p, m }) => `<tr><td>${p.name}</td><td>${m.real}</td><td>${m.found}（${share(m.found, m.real)}）</td><td>${m.missed.length}</td><td>${m.extra.length}</td></tr>`).join("");
  const kept = parts.filter((p) => p.keep && !p.side);
  const second = Object.fromEntries(OTHERS.map(([kind]) => [kind, kept.map((p) => match(real(p), count(more[kind][p.id])))]));
  const sum = (list, f) => list.reduce((a, m) => a + f(m), 0);
  const cams = OTHERS.map(([kind, name]) => {
    const seen = kept.flatMap((p) => more[kind][p.id]);
    const all = sum(second[kind], (m) => m.real);
    return `<tr><td>${name}</td><td>${share(sum(second[kind], (m) => m.found), all)}</td><td>${sum(second[kind], (m) => m.extra.length)}</td><td>${share(seen.filter((r) => r[1] !== null).length, seen.length)}</td></tr>`;
  }).join("");
  const settings = stream.getVideoTracks()[0].getSettings();
  const saved = await fetch("/save", { method: "POST", body: JSON.stringify({
    camera: { width: settings.width, height: settings.height, rate: settings.frameRate },
    parts: parts.map((p) => ({ id: p.id, from: p.from, cues: p.cues, counted: p.counted, rows: p.rows, frames: p.shots.length })),
    sure: sure.map((m) => ({ part: m.part.id, t: m.t, from: m.from, to: m.to, top: m.top, real: m.real })), others: more,
  }) }).then((r) => r.ok, () => false);
  stream.getTracks().forEach((t) => t.stop());
  mirror.hidden = true;
  show(`<h1>测好了</h1><p>${saved ? "数字已经存在这台电脑上，回到对话里说一声“测好了”就行，不用抄。摄像头已经关了。" : "数字没有存下来。请把下面两张表截图发给我。摄像头已经关了。"}</p>
    <h2>你的眨眼</h2><table><tr><th>这一步</th><th>实际</th><th>认出</th><th>漏掉</th><th>多算</th></tr>${rows}</table>
    <p class="soft">跟着圆圈的几步里，“多算”也可能是你自己多眨的。</p>
    <h2>换成别的摄像头会怎样</h2><p class="soft">用刚才前三步的画面模拟出来的，不是真的换了摄像头。</p><table><tr><th>情形</th><th>认出</th><th>多算</th><th>看得到脸</th></tr>${cams}</table>`);
  document.body.dataset.done = saved ? "saved" : "lost";
}

const WRONG = { NotAllowedError: "浏览器没有允许用摄像头。点地址栏旁边的摄像头图标，允许后再试。", NotFoundError: "没有找到摄像头。", NotReadableError: "摄像头正被别的程序用着。先在“歇一会”的设置里关掉摄像头，再试一次。" };
async function start() {
  let problem = "";
  for (;;) {
    await press(`<h1>眨眼测试</h1><p>看看软件数得准不准，约 8 分钟：先跟着圆圈眨，再照平时那样读字和打字，然后换个距离和角度，最后看着副屏再测一次。</p>
      <p>开始前，请先在“歇一会”的设置里关掉摄像头，两边不能同时用。测完再打开。</p>
      <p class="soft">画面不上传，也不存成文件，只留在这个网页的内存里，关掉就没了。存下来的只有数字。</p><p class="bad" role="alert">${problem}</p>`, [["go", "打开摄像头"]]);
    show(`<h1>正在打开…</h1><p class="soft">第一次要读识别模型，可能要等几秒。</p>`);
    try {
      face ??= await detector(FACE);
      stream = await navigator.mediaDevices.getUserMedia(WANTED);
      break;
    } catch (e) {
      problem = WRONG[e.name] || `没有打开：${e.message}`;
    }
  }
  mirror.srcObject = stream;
  mirror.play();
  const look = paced(examine);
  watch(stream.getVideoTracks()[0], () => true, (source) => (keep(source), look(source)));
  for (const [i, p] of PLAN.entries()) {
    mirror.hidden = false;
    for (;;) {
      const what = await press(`<p class="soft">第 ${i + 1} 步，共 ${PLAN.length} 步</p><h1>${p.name}</h1><p>${p.about}</p><p class="bad" role="alert"></p>`, [["go", "开始（空格）"], ["skip", "跳过这一步"]]);
      if (what === "skip") break;
      if (!now && (await press(`<h1>现在看不到你的脸</h1><p>看看右下角的画面，脸要完整，光线亮一点。</p>`, [["back", "好了，再试"], ["go", "就这样测"]])) === "back") continue;
      await record(p);
      break;
    }
  }
  mirror.hidden = true;
  const sure = parts.filter((p) => !p.cues).flatMap((p) => maybe(p.rows).map((m) => Object.assign(m, { part: p })));
  let done = 0;
  const running = others((k) => {
    done = k;
    const bar = page.querySelector("progress");
    if (bar) bar.value = k;
  });
  running.catch(() => {});
  await decide(sure);
  show(`<h1>正在模拟别的摄像头</h1><p>用刚才的画面再算几遍，不用看着，等它走完就好。</p><progress max="1" value="${done}"></progress>`);
  await finish(await running, sure);
}
start().catch((e) => (console.error(e), show(`<h1>出错了</h1><p class="bad">${e.message}</p><p>把这句话发给我就行。</p>`)));
