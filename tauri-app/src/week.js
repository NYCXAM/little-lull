/**
 * The picture of the week: the landscape, the seven days and the first lines of the weekly summary on one sheet.
 * It is painted here on a canvas, so what you see is the file, and it goes nowhere until the user saves or copies it.
 */
import { isTauri, tauriCall } from "./api.js";
import { NAME } from "./brand.js";
import { fmtMins } from "./format.js";
import { getLang, say, t } from "./i18n.js";
import { pairColors } from "./palette.js";
import { mountPet } from "./pet.js";
import { PHASES, SCENES, viewOf } from "./sky.js";
import { WORLDS, keepTime, renderHeroWorld } from "./worlds.js";

const [W, H] = [1080, 1440]; // 3:4, the tall format of 小红书
const VIEW = 640; // how much of it is landscape
const EDGE = 72;
const PET = 236; // width of the animal that sits on the sheet
const FEW = 3; // with fewer breaks than that in a week, the days show screen time instead

// ---- Drawings as pictures ----

const LOOK = ["transform", "transform-origin", "transform-box", "opacity", "display"];

/** A drawing on the page as an image, stopped as it is now: a picture sees neither the style sheet nor its movements. */
async function picture(svg, box, width, height) {
  const copy = svg.cloneNode(true);
  const still = copy.querySelectorAll("*");
  svg.querySelectorAll("*").forEach((el, i) => {
    if (!el.hasAttribute("class") && !el.hasAttribute("style")) return;
    const now = getComputedStyle(el);
    const look = LOOK.map((k) => [k, now.getPropertyValue(k)]).filter(([, v]) => v && v !== "none");
    if (now.display === "none") look.push(["display", "none"]);
    for (const [k, v] of look) still[i].style.setProperty(k, v);
  });
  copy.style.color = getComputedStyle(svg).color;
  for (const [k, v] of Object.entries({ viewBox: box.join(" "), width, height, preserveAspectRatio: "xMidYMid slice" })) copy.setAttribute(k, v);
  const img = new Image();
  const loaded = new Promise((done, failed) => Object.assign(img, { onload: done, onerror: () => failed(new Error("the drawing is not a picture")) }));
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await loaded;
  return img;
}

/** The part of the landscape around its heart that fills the top of the sheet. */
async function landscape(bench, state, view) {
  bench.innerHTML = say(renderHeroWorld(view.theme, { progress: 0.4, task: state.live.coarse_task, ...view }));
  const svg = bench.firstElementChild;
  keepTime(svg);
  const wide = (280 * W) / VIEW;
  const left = Math.max(0, Math.min(800 - wide, view.scene.focus * 800 - wide / 2));
  return picture(svg, [left, 0, wide, 280], W, VIEW);
}

/** With some air around its box of 110 × 96: tails and ripples reach over it. */
const AIR = 16;
async function animal(bench, theme) {
  const host = document.createElement("div");
  bench.replaceChildren(host);
  mountPet(host, theme, {});
  const svg = host.firstElementChild;
  for (const a of svg.getAnimations({ subtree: true })) a.currentTime = 0; // eyes open
  const k = PET / 110;
  return { k, img: await picture(svg, [-AIR, -AIR, 110 + 2 * AIR, 96 + 2 * AIR], (110 + 2 * AIR) * k, (96 + 2 * AIR) * k) };
}

// ---- The sheet ----

const day = (date) => new Date(`${date}T12:00`);
const written = (date, how) => day(date).toLocaleDateString(getLang() === "en" ? "en-US" : "zh-CN", how);

/** Lines no wider than `width`. Chinese breaks anywhere except before a closing mark. */
export function wrapped(text, width, measure) {
  const lines = [""];
  for (const piece of text.match(/\s+|[「（“]*[\u3400-\u9fff][，。、；：？！）」”]*|[^\s\u3400-\u9fff「（“]+|./gu) || []) {
    const longer = lines.at(-1) + piece;
    if (lines.at(-1) && measure(longer.trimEnd()) > width) lines.push(piece.trimStart());
    else lines[lines.length - 1] = longer;
  }
  return lines.map((s) => s.trim());
}

/** What the picture says, in the reader's language. */
export function weekWords({ week, recap_weekly = [] }) {
  const resting = week.rests >= FEW;
  const [first, last] = [week.days[0].date, week.days.at(-1).date].map((d) => written(d, { month: "short", day: "numeric" }));
  const total = fmtMins(week.use_s);
  return {
    dates: `${first} – ${last}`,
    title: t(resting ? `本周好好休息了 ${week.rests} 次` : `本周用眼 ${total}`),
    caption: resting ? `${t("每天好好休息的次数")} · ${t(`一周用眼 ${total}`)}` : t("每天用眼几小时"),
    bars: week.days.map((d) => ({
      name: written(d.date, { weekday: "short" }),
      value: resting ? d.rests : d.use_s / 3600,
      label: !d.use_s ? "" : resting ? String(d.rests) : (d.use_s / 3600).toFixed(1),
    })),
    lines: recap_weekly.map((s) => t(s)),
    foot: t("只在本机统计，什么都不上传"),
  };
}

function paint(canvas, words, { scene, pet, theme }) {
  const css = getComputedStyle(document.body);
  const [paper, ink, muted, line, display, sans] = ["--paper", "--ink", "--muted", "--line", "--font-display", "--font-sans"].map((k) => css.getPropertyValue(k).trim());
  const c = canvas.getContext("2d");
  const right = W - EDGE;
  const write = (text, x, y, size, { color = ink, weight = 400, font = sans, align = "left", most } = {}) => {
    c.font = `${weight} ${size}px ${font}`;
    const wide = c.measureText(text).width;
    if (most && wide > most) c.font = `${weight} ${Math.floor((size * most) / wide)}px ${font}`;
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(text, x, y);
  };

  c.fillStyle = paper;
  c.fillRect(0, 0, W, H);
  c.drawImage(scene, 0, 0, W, VIEW);
  if (pet) c.drawImage(pet.img, right - PET - AIR * pet.k, VIEW - (AIR + 90) * pet.k, pet.img.width, pet.img.height);

  write(words.dates, EDGE, VIEW + 82, 30, { color: muted });
  write(words.title, EDGE, VIEW + 162, 64, { weight: 700, font: display, most: right - EDGE });
  write(words.caption, EDGE, VIEW + 216, 27, { color: muted, most: right - EDGE });

  const [base, tall, thick] = [VIEW + 450, 150, 56];
  const step = (right - EDGE) / words.bars.length;
  const top = Math.max(...words.bars.map((b) => b.value)) || 1;
  words.bars.forEach(({ name, value, label }, i) => {
    const mid = EDGE + step * (i + 0.5);
    const high = (value / top) * tall;
    c.fillStyle = pairColors(theme)[0];
    c.beginPath();
    if (high) c.roundRect(mid - thick / 2, base - high, thick, high, [Math.min(10, high), Math.min(10, high), 0, 0]);
    c.fill();
    write(label, mid, base - high - 14, 27, { weight: 600, align: "center" });
    write(name, mid, base + 42, 26, { color: muted, align: "center" });
  });
  c.fillStyle = line;
  c.fillRect(EDGE, base, right - EDGE, 2);

  // Two sentences, a little smaller if that spares them a second line, and only what stays clear of the last line
  const said = words.lines.slice(0, 2);
  const set = (size) => {
    c.font = `400 ${size}px ${sans}`;
    return said.map((s) => wrapped(s, right - EDGE, (part) => c.measureText(part).width));
  };
  const size = [30, 28, 26].find((n) => set(n).every((rows) => rows.length === 1)) || 28;
  let y = base + 112;
  for (const rows of set(size)) {
    if (y + (rows.length - 1) * 40 > H - 108) break;
    for (const row of rows) {
      write(row, EDGE, y, size);
      y += 40;
    }
    y += 14;
  }

  write(`${NAME.zh} ${NAME.en}`, EDGE, H - 48, 28, { weight: 700 });
  write(words.foot, right, H - 48, 24, { color: muted, align: "right" });
}

// ---- The page around it ----

/** Opens over the main page. Which scene and hour it shows is chosen here and forgotten again. */
export function openWeek(state) {
  document.querySelector(".vista-view [data-close]")?.click();
  const opener = document.activeElement;
  const usual = viewOf(state);
  const pick = { scene: usual.scene.id, phase: usual.phase };
  const words = weekWords(state.analytics);
  const file = `little-lull-${state.analytics.week.days.at(-1).date}.png`;
  const chips = (kind, all) => `<div class="vista-row">${all.map(([id, name]) => `<button data-${kind}="${id}">${name}</button>`).join("")}</div>`;
  const scenes = SCENES[usual.theme];
  const host = document.createElement("div");
  host.className = `vista-view week-view ${WORLDS[usual.theme].tone === "dark" ? "is-dark" : ""}`;
  host.tabIndex = -1;
  host.innerHTML = say(`
    <button class="vista-close" data-close title="关闭（Esc）" aria-label="关闭">×</button>
    <canvas width="${W}" height="${H}" role="img"></canvas>
    <div class="week-side">
      <h3>本周小结图</h3>
      <p>图片在这台电脑上画好，不会上传。发给谁看，由你决定。</p>
      ${scenes.length > 1 ? chips("scene", scenes.map((s) => [s.id, s.name])) : ""}
      ${chips("phase", PHASES)}
      <div class="week-do"><button class="btn-primary" data-save disabled>保存图片</button><button class="btn-ghost" data-copy disabled>复制图片</button></div>
      <div class="week-said" role="status"></div>
    </div>
    <div class="week-bench" aria-hidden="true"></div>`);
  const [canvas, bench, said] = ["canvas", ".week-bench", ".week-said"].map((s) => host.querySelector(s));
  const doers = host.querySelectorAll(".week-do button");
  canvas.setAttribute("aria-label", [words.dates, words.title, ...words.lines.slice(0, 2)].join(" "));
  const tell = (text, more = "") => { said.innerHTML = say(text + more); };
  let blob = null;
  let turn = 0;

  async function draw() {
    const mine = ++turn;
    blob = null;
    doers.forEach((b) => (b.disabled = true));
    tell("");
    for (const kind of ["scene", "phase"]) host.querySelectorAll(`[data-${kind}]`).forEach((b) => b.classList.toggle("on", b.dataset[kind] === pick[kind]));
    try {
      const view = { ...usual, ...pick, scene: scenes.find((s) => s.id === pick.scene) };
      const scene = await landscape(bench, state, view);
      if (mine !== turn) return;
      const pet = state.config.pet === false ? null : await animal(bench, view.theme);
      if (mine !== turn) return;
      paint(canvas, words, { scene, pet, theme: view.theme });
      const made = await new Promise((done) => canvas.toBlob(done, "image/png"));
      if (mine !== turn) return;
      if (!made) throw new Error("no PNG");
      blob = made;
      doers.forEach((b) => (b.disabled = false));
    } catch (err) {
      if (mine !== turn) return;
      console.error("week picture:", err);
      tell("图片没有画出来，换一处风景再试试");
    }
  }

  async function save() {
    if (!(await isTauri())) {
      const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: file });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      return tell("已交给浏览器下载");
    }
    const name = await tauriCall("save_picture", new Uint8Array(await blob.arrayBuffer()), { headers: { name: file } });
    if (name) tell("已存到「图片」文件夹", '<button class="btn-ghost" data-show>打开文件夹</button>');
    else tell("没有存成，可以先复制图片");
  }

  async function copy() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      tell("已复制，可以直接粘贴");
    } catch (err) {
      console.warn("copy failed:", err);
      tell("没有复制成，可以先保存图片");
    }
  }

  function close() {
    turn++;
    host.remove();
    document.removeEventListener("keydown", onKey);
    opener?.focus();
  }
  const onKey = (ev) => ev.key === "Escape" && close();
  host.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button");
    if (!btn) return;
    if ("close" in btn.dataset) return close();
    if ("show" in btn.dataset) return tauriCall("show_picture");
    if ("save" in btn.dataset) return save();
    if ("copy" in btn.dataset) return copy();
    Object.assign(pick, btn.dataset);
    draw();
  });
  document.addEventListener("keydown", onKey);
  document.body.append(host);
  host.focus();
  draw();
}
