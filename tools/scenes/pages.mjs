// Draws random pages of each kind in headless Edge and saves screenshots for train.py.
//   node tools/scenes/pages.mjs <out folder> <pages per kind> [seed]
//   node tools/scenes/pages.mjs <out folder> --urls list.txt      lines of "kind url", then optional shard "0/3"
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const EDGE = process.env.EDGE || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const [out, count, extra] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

let seed = Number(extra) || 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const int = (a, b) => Math.floor(a + rnd() * (b - a + 1));
const pick = (list) => list[int(0, list.length - 1)];
const chance = (p) => rnd() < p;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");

const CN = "长时间看着屏幕会让眼睛疲劳，所以每隔一段时间应该抬头看看远处。我们把正在阅读的文字大小和亮度都算进去，然后决定什么时候提醒你休息；湖边的风很轻，柳树刚刚发芽，船慢慢划过三座石塔。今天下午的会议改到周四，请把上次的数据整理好发给大家。";
const EN = "the quick brown fox jumps over lazy dogs while reading long documents about systems memory quiet rooms and warm light because people often forget to rest their eyes after an hour of careful work on small printed text in the evening".split(" ");
let english = false;
const words = (n) => {
  if (english) return times(Math.ceil(n / 3), () => pick(EN) + " ").trim();
  const from = int(0, CN.length - 1);
  return (CN + CN).slice(from, from + n).padEnd(n, CN);
};
const para = (a, b) => `<p>${words(int(a, b))}${english ? "." : "。"}</p>`;
const photo = (w, h) => {
  const hue = int(0, 359);
  const blobs = times(int(5, 14), () => `<circle cx="${int(0, 400)}" cy="${int(0, 300)}" r="${int(10, 120)}" fill="hsl(${hue + int(-70, 70)} ${int(15, 80)}% ${int(12, 85)}%)" opacity="${(0.4 + rnd() * 0.5).toFixed(2)}"/>`);
  const lines = times(int(0, 40), () => `<path d="M${int(0, 400)} ${int(0, 300)}l${int(-60, 60)} ${int(-60, 60)}" stroke="hsl(${hue + int(-40, 40)} 40% ${int(10, 90)}%)" stroke-width="${int(1, 5)}"/>`);
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" style="display:block;width:${w};height:${h}"><defs><linearGradient id="g${hue}" x2="0" y2="1"><stop stop-color="hsl(${hue} ${int(20, 70)}% ${int(30, 85)}%)"/><stop offset="1" stop-color="hsl(${hue + int(20, 90)} ${int(20, 60)}% ${int(10, 60)}%)"/></linearGradient></defs><rect width="400" height="300" fill="url(#g${hue})"/>${blobs}${lines}</svg>`;
};
const CODE = [
  "def tick(self, now, ctx):", "    if self.last == now:", "        return False", "    self.count += 1", "",
  "    for key, value in rates.items():", "        total += value * weight[key]", "", "class Signals(Base):",
  '    """Credit each second."""', "        x = min(1.0, a / b)", "const state = await fetchState(token);",
  "  if (!state.live) return null;", "export function render(items) {", "  return items.map((i) => i.name).join(', ');", "}",
  "    std::vector<int> bands(rows);", "    while (from < last && !done) step(from++);", "# keep the newest value only",
];
const INK = ["#c586c0", "#9cdcfe", "#ce9178", "#4ec9b0", "#dcdcaa", "#6a9955"], INK_LIGHT = ["#af00db", "#0451a5", "#a31515", "#267f99", "#795e26", "#008000"];
const codeLines = (n, dark) => times(n, () => {
  const line = pick(CODE).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<div>${line.replace(/[A-Za-z_]+/g, (w) => (chance(0.45) ? `<b style="color:${pick(dark ? INK : INK_LIGHT)}">${w}</b>` : w)) || "&nbsp;"}</div>`;
});

const KINDS = {
  代码(t) {
    const side = chance(0.75), term = chance(0.35), two = chance(0.35), size = int(12, 18);
    const pane = () => `<div class=code style="flex:1;padding:8px 20px;overflow:hidden;border-left:1px solid ${t.line}">${codeLines(90, t.dark)}</div>`;
    return `<style>.code{font:${size}px/1.5 Consolas,monospace;white-space:pre}.code b{font-weight:400}</style><div style="display:flex;height:100%">
      ${side ? `<div style="width:${int(180, 320)}px;background:${t.pane};padding:10px;font-size:13px;line-height:24px">${times(40, (i) => `<div style="padding-left:${int(0, 3) * 14}px">${pick(["src", "core", "tests", "index", "timeline", "widgets"])}_${i}.${pick(["py", "ts", "css"])}</div>`)}</div>` : ""}
      <div style="flex:1;display:flex;flex-direction:column;min-width:0"><div style="display:flex;flex:1;min-height:0">${pane()}${two ? pane() : ""}</div>
      ${term ? `<div class=code style="height:${int(180, 340)}px;border-top:1px solid ${t.line};padding:8px 20px;overflow:hidden">${codeLines(20, t.dark)}</div>` : ""}</div></div>`;
  },
  文档(t) {
    const size = int(15, 21), bg = t.dark ? "#111" : pick(["#e6e6e6", "#f0f0f0", "#f9fbfd"]);
    const plain = chance(0.3);
    return `<div style="background:${t.pane};padding:10px 16px;border-bottom:1px solid ${t.line};font-size:14px">${times(int(1, 3), () => `<div style="height:30px">${times(int(8, 22), () => `<span style="display:inline-block;margin-right:${int(8, 22)}px">${english ? pick(EN) : words(2)}</span>`)}</div>`)}</div>
      <div style="background:${plain ? t.bg : bg};padding:${int(10, 40)}px 0;height:100%"><div style="width:${int(700, 900)}px;margin:0 auto;padding:${int(50, 90)}px ${int(60, 100)}px;background:${t.bg};min-height:100%;font-size:${size}px;line-height:1.7;box-shadow:0 1px 6px #0003">
      <h1 style="font-size:${size * 1.8}px">${words(12)}</h1>${times(int(2, 9), () => (chance(0.25) ? `<h3>${words(8)}</h3>` : "") + para(40, 260))}</div></div>`;
  },
  聊天(t) {
    const size = int(14, 17), mine = t.dark ? pick(["#2b5278", "#1f6f54", "#3b3b60"]) : pick(["#a8e6b8", "#cfe5ff", "#e8e3ff"]), bubble = chance(0.7), side = chance(0.85);
    const avatar = (s) => `<i style="flex:none;width:${s}px;height:${s}px;border-radius:${chance(0.5) ? "50%" : "8px"};background:hsl(${int(0, 359)} 50% 55%)"></i>`;
    return `<div style="display:flex;height:100%;font-size:${size}px">
      ${side ? `<div style="width:${int(240, 360)}px;background:${t.pane};padding:10px;overflow:hidden">${times(24, () => `<div style="display:flex;gap:10px;align-items:center;height:${int(58, 70)}px">${avatar(42)}<div style="overflow:hidden;white-space:nowrap"><div>${words(6)}</div><div style="opacity:.6;font-size:13px">${words(14)}</div></div></div>`)}</div>` : ""}
      <div style="flex:1;display:flex;flex-direction:column;min-width:0"><div style="flex:1;overflow:hidden;padding:16px ${side ? 24 : int(24, 300)}px;display:flex;flex-direction:column;justify-content:flex-end">
      ${times(22, () => { const me = bubble && chance(0.45); return `<div style="display:flex;gap:10px;margin:${int(6, 16)}px 0;flex:none;${me ? "flex-direction:row-reverse" : ""}">${avatar(38)}<div style="max-width:60%;padding:9px 13px;border-radius:12px;line-height:1.5;${bubble ? `background:${me ? mine : t.pane}` : ""}">${bubble ? "" : `<b>${words(4)}</b><br>`}${chance(0.08) ? photo("240px", "160px") : words(int(3, 70))}</div></div>`; })}
      </div><div style="border-top:1px solid ${t.line};height:${int(60, 160)}px;padding:14px 20px;opacity:.7">${words(8)}</div></div></div>`;
  },
  表格(t) {
    const w = int(80, 170), h = int(21, 34), size = int(12, 15), full = chance(0.6);
    const cell = (i, j) => (chance(full ? 0.92 : 0.5) ? (j % 5 === 0 ? words(5) : chance(0.7) ? (rnd() * 10 ** int(2, 6)).toFixed(int(0, 2)) : words(4)) : "");
    if (chance(0.4)) { const c = int(3, 11), pad = int(5, 14), zebra = chance(0.5); return `<style>table{border-collapse:collapse;width:100%;font-size:${size + 1}px}td{padding:${pad}px;border-bottom:1px solid ${t.line};${chance(0.5) ? "" : `border:1px solid ${t.line}`}}tr:nth-child(2n){background:${zebra ? t.pane : "none"}}</style><div style="width:${int(55, 98)}%;margin:0 auto"><table>${times(60, (i) => `<tr>${times(c, (j) => `<td>${j === 1 ? words(int(4, 14)) : (rnd() * 10 ** int(1, 7)).toFixed(int(0, 2))}</td>`)}</tr>`)}</table></div>`; }
    const head = t.dark ? "#2d3b36" : pick(["#e3f0e8", "#eef1f6", "#fff"]);
    return `<style>table{border-collapse:collapse;font-size:${size}px}td{border:1px solid ${t.line};width:${w}px;min-width:${w}px;height:${h}px;padding:0 6px;white-space:nowrap;overflow:hidden;max-width:${w}px}tr:first-child td{background:${head}}</style>
      ${chance(0.7) ? `<div style="height:${int(50, 130)}px;background:${t.pane};padding:10px;font-size:13px">${times(16, () => `<span style="margin-right:20px">${words(3)}</span>`)}</div>` : ""}
      <table>${times(70, (i) => `<tr>${times(38, (j) => `<td>${cell(i, j)}</td>`)}</tr>`)}</table>`;
  },
  文章(t) {
    const size = int(13, 21), cols = chance(0.12) ? 2 : 1, left = chance(0.5), right = chance(0.35), wide = chance(0.3);
    const link = (n) => `<span style="color:${t.dark ? "#7ab7ff" : "#2a5db0"}">${words(n)}</span>`;
    const rail = (w) => `<div style="flex:none;width:${w}px;padding-top:30px;font-size:${int(12, 15)}px;line-height:${pick([1.7, 2, 2.3])};overflow:hidden">${times(int(14, 50), () => `<div style="padding-left:${int(0, 2) * 12}px">${chance(0.6) ? link(int(3, 14)) : words(int(3, 14))}</div>`)}</div>`;
    const box = () => `<div style="float:right;width:${int(220, 320)}px;margin:0 0 14px 22px;padding:10px;background:${t.pane};border:1px solid ${t.line};font-size:13px;line-height:1.6">${photo("100%", int(120, 260) + "px")}${times(int(4, 14), () => `<div style="display:flex;gap:10px"><b style="width:38%">${words(4)}</b><span style="flex:1">${words(int(4, 18))}</span></div>`)}</div>`;
    const list = () => `<ul>${times(int(3, 9), () => `<li>${chance(0.4) ? link(int(3, 12)) + " " : ""}${words(int(6, 70))}</li>`)}</ul>`;
    const snippet = () => `<div style="background:${t.pane};padding:12px 16px;margin:0 0 1em;font:${size - 2}px/1.5 Consolas,monospace;white-space:pre;overflow:hidden">${codeLines(int(2, 12), t.dark)}</div>`;
    const tech = chance(0.35), boxed = chance(0.3);
    const block = () => { const r = rnd(); return r < 0.13 ? `<h2 style="font-size:${(size * (1.2 + rnd() * 0.6)).toFixed(0)}px">${words(int(4, 18))}</h2>` : r < 0.24 ? list() : r < 0.32 && tech ? snippet() : r < 0.36 ? photo(pick(["100%", "60%", "260px"]), int(140, 360) + "px") : r < 0.4 && boxed ? box() : `<p>${words(int(20, 200))} ${link(int(3, 10))} ${words(int(5, 160))}${english ? "." : "。"}</p>`; };
    return `<div style="display:flex;${chance(0.75) ? "justify-content:center;" : ""}gap:${int(24, 60)}px;padding:0 24px">
      ${left ? rail(int(160, 300)) : ""}
      <article style="flex:0 1 ${wide ? int(980, 1500) : int(560, 940)}px;font-size:${size}px;line-height:${(1.35 + rnd() * 0.6).toFixed(2)};columns:${cols};margin-top:-${chance(0.35) ? 0 : int(0, 1400)}px;padding:20px 0;${chance(0.3) ? "font-family:Georgia,SimSun,serif" : ""}">
      <h1>${words(16)}</h1>${times(46, block)}</article>${right ? rail(int(160, 260)) : ""}</div>`;
  },
  图文(t) {
    const cols = int(2, 6), gap = int(8, 24), feed = chance(0.25), size = int(13, 17);
    const even = chance(0.5) ? int(120, 320) : 0;
    const card = () => `<div style="break-inside:avoid;margin-bottom:${gap}px;background:${chance(0.5) ? t.pane : "none"};border-radius:10px;overflow:hidden">${photo("100%", (even || int(feed ? 300 : 140, feed ? 520 : 380)) + "px")}<div style="padding:8px 10px;font-size:${size}px;line-height:1.45">${words(int(8, 34))}<div style="opacity:.6;font-size:12px">${words(6)}</div></div></div>`;
    return feed ? `<div style="width:${int(480, 680)}px;margin:-${int(0, 300)}px auto 0">${times(10, card)}</div>`
      : `<div style="columns:${cols};column-gap:${gap}px;padding:${gap}px;margin-top:-${int(0, 200)}px">${times(cols * 9, card)}</div>`;
  },
  幻灯片(t) {
    const edit = chance(0.4), hue = int(0, 359), deep = chance(0.35), pic = chance(0.55);
    const slide = (scale) => `<div style="background:${deep ? `hsl(${hue} 40% 18%)` : "#fff"};color:${deep ? "#fff" : "#222"};width:100%;height:100%;padding:5% 6%;box-sizing:border-box;font-size:${scale * int(20, 30)}px;overflow:hidden;position:relative">
      <div style="font-size:1.9em;font-weight:700;color:${deep ? "#fff" : `hsl(${hue} 60% 35%)`}">${words(int(6, 16))}</div><div style="display:flex;gap:5%;margin-top:4%"><ul style="flex:1;line-height:2">${times(int(2, 6), () => `<li>${words(int(6, 22))}</li>`)}</ul>${pic ? `<div style="flex:1">${photo("100%", "300px")}</div>` : ""}</div></div>`;
    return edit ? `<div style="height:110px;background:${t.pane};padding:10px;font-size:13px">${times(18, () => `<span style="margin-right:22px">${words(3)}</span>`)}</div><div style="display:flex;height:calc(100% - 110px);background:${t.dark ? "#222" : "#e6e6e6"}"><div style="width:220px;padding:12px;overflow:hidden">${times(7, () => `<div style="height:112px;margin-bottom:14px">${slide(0.22)}</div>`)}</div><div style="flex:1;display:grid;place-items:center"><div style="width:86%;aspect-ratio:16/9">${slide(1.1)}</div></div></div>`
      : `<div style="height:100%;background:#000;display:grid;place-items:center"><div style="width:100%;aspect-ratio:16/9;max-height:100%">${slide(1.5)}</div></div>`;
  },
  画面(t) {
    const player = chance(0.4), sub = chance(0.5);
    const film = `<div style="position:relative;background:#000">${photo("100%", player ? "62vh" : "100vh")}${sub ? `<div style="position:absolute;bottom:6%;width:100%;text-align:center;color:#fff;font-size:${int(24, 40)}px;text-shadow:0 0 4px #000">${words(int(6, 20))}</div>` : ""}</div>`;
    return player ? `<div style="display:flex;gap:24px;padding:20px"><div style="flex:1">${film}<h2>${words(18)}</h2>${para(20, 60)}</div><div style="width:360px">${times(9, () => `<div style="display:flex;gap:8px;margin-bottom:10px">${photo("160px", "90px")}<div style="font-size:14px;flex:1">${words(18)}</div></div>`)}</div></div>` : film;
  },
  画布(t) {
    const g = t.dark ? "#2b2b2b" : "#d4d4d4";
    return `<div style="height:${int(30, 80)}px;background:${t.pane};padding:6px 12px;font-size:13px">${times(12, () => `<span style="margin-right:18px">${words(2)}</span>`)}</div><div style="display:flex;height:100%;background:${g}"><div style="width:${int(44, 90)}px;background:${t.pane};padding:10px">${times(14, () => `<i style="display:block;width:22px;height:22px;margin:0 auto 14px;border:2px solid ${t.fg}88;border-radius:4px"></i>`)}</div>
      <div style="flex:1;display:grid;place-items:start center;padding-top:${int(20, 90)}px"><div style="width:${int(45, 85)}%">${chance(0.75) ? photo("100%", int(420, 760) + "px") : `<div style="height:${int(420, 760)}px;background:#fff;position:relative">${times(int(4, 12), () => `<i style="position:absolute;left:${int(0, 80)}%;top:${int(0, 80)}%;width:${int(40, 260)}px;height:${int(30, 200)}px;border-radius:${int(0, 40)}px;background:hsl(${int(0, 359)} 60% 65%)"></i>`)}</div>`}</div></div>
      <div style="width:${int(240, 340)}px;background:${t.pane};padding:14px;font-size:13px;line-height:32px">${times(30, () => `<div style="display:flex;justify-content:space-between"><span>${words(4)}</span><span>${int(0, 100)}</span></div>`)}</div></div>`;
  },
};
function page(kind) {
  english = chance(0.5);
  const dark = chance(0.45);
  const t = dark ? { dark, bg: pick(["#1e1e1e", "#0d1117", "#18181b", "#212121"]), fg: pick(["#d4d4d4", "#c9d1d9", "#eee"]), pane: "#29292d", line: "#444" }
    : { dark, bg: pick(["#fff", "#fff", "#fdf6e3", "#fafafa"]), fg: pick(["#222", "#333", "#111"]), pane: pick(["#f1f2f4", "#f7f7f7", "#e9edf2"]), line: "#d0d0d0" };
  const bar = kind === "画面" && chance(0.6) ? "" : `<div style="height:${pick([32, 40, 84, 120])}px;background:${dark ? "#202124" : "#dee1e6"};padding:9px 14px;box-sizing:border-box;font-size:13px;flex:none">${times(int(1, 6), () => `<span style="margin-right:40px">${words(8)}</span>`)}</div>`;
  return `<!doctype html><meta charset=utf-8><style>html,body{margin:0;height:100%;overflow:hidden}body{display:flex;flex-direction:column;background:${t.bg};color:${t.fg};font-family:"Segoe UI","Microsoft YaHei",sans-serif}main{flex:1;min-height:0;overflow:hidden}p{margin:0 0 1em}</style>${bar}<main>${KINDS[kind](t)}</main>`;
}
const SIZES = [[3440, 1392], [1720, 1392], [1720, 1392], [2300, 1392], [1080, 1872], [1080, 1872], [1920, 1032], [1280, 900], [1500, 1000]];

const profile = mkdtempSync(join(tmpdir(), "scene-pages-"));
const edge = spawn(EDGE, ["--headless=new", "--mute-audio", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--edge-skip-compat-layer-relaunch", "--disable-extensions", "about:blank"], { stdio: "ignore" });
process.on("exit", () => edge.kill());
const portFile = join(profile, "DevToolsActivePort");
let port = "";
for (let i = 0; i < 100 && !port; i++) {
  await new Promise((ok) => setTimeout(ok, 100));
  if (existsSync(portFile)) port = readFileSync(portFile, "utf8").trim();
}
const [number, path] = port.split(/\s+/);
const ws = new WebSocket(`ws://127.0.0.1:${number}${path}`);
await new Promise((ok) => ws.addEventListener("open", ok));
let id = 0; const waits = new Map();
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); waits.get(m.id)?.(m.result || {}); waits.delete(m.id); });
const send = (method, params = {}, sessionId) => new Promise((ok) => { waits.set(++id, ok); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
const cdp = (method, params) => send(method, params, sessionId);
const shot = async (name, [width, height]) => {
  const { data } = await cdp("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
  writeFileSync(join(out, `${name}__${width}x${height}.png`), Buffer.from(data, "base64"));
};
if (count === "--urls") {
  const [shard, shards] = (process.argv[5] || "0/1").split("/").map(Number);
  let i = 0;
  for (const line of readFileSync(extra, "utf8").split(/\r?\n/).filter(Boolean)) {
    const [kind, link] = line.split(/\s+/), size = SIZES[i % SIZES.length], id = String(i++).padStart(3, "0");
    if (i % shards !== shard) continue;
    await cdp("Emulation.setDeviceMetricsOverride", { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
    await cdp("Page.navigate", { url: link });
    await new Promise((ok) => setTimeout(ok, 3500));
    for (const y of [0, 1100, 2600]) {
      await cdp("Runtime.evaluate", { expression: `scrollTo(0,${y})` });
      await new Promise((ok) => setTimeout(ok, 500));
      await shot(`${kind}_${id}_${y}`, size);
    }
  }
} else {
  const { frameTree } = await cdp("Page.getFrameTree");
  for (const kind of Object.keys(KINDS)) for (let i = 0; i < Number(count); i++) {
    const size = pick(SIZES);
    await cdp("Emulation.setDeviceMetricsOverride", { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
    await cdp("Page.setDocumentContent", { frameId: frameTree.frame.id, html: page(kind) });
    await shot(`${kind}_${String(i).padStart(3, "0")}`, size);
  }
}
await send("Browser.close");
process.exit(0);
