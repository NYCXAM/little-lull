/** The product page. Landscapes and widgets are drawn by the app's own code, so the page never falls behind it. */
import "../tauri-app/src/styles.css";
import "./page.css";
import { GALLERY, WORLDS, keepTime, renderHeroWorld } from "../tauri-app/src/worlds.js";
import { patchSculpturalWidget, renderSculpturalWidget } from "../tauri-app/src/widgets.js";
import { mountPet } from "../tauri-app/src/pet.js";
import { pairColors } from "../tauri-app/src/palette.js";
import { fmtClock } from "../tauri-app/src/format.js";
import { PHASES, SCENES } from "../tauri-app/src/sky.js";
import { limitFrames } from "../tauri-app/src/frames.js";
import { startTour } from "./tour.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hour = new Date().getHours() + new Date().getMinutes() / 60;
const now = { theme: 4, scene: 0, phase: hour < 5.5 || hour >= 18.5 ? "night" : hour < 8 ? "dawn" : hour < 16.5 ? "day" : "dusk" };

/** Crops around the heart of the picture; spare width opens to both sides. */
function frame() {
  const svg = $("view").firstElementChild;
  const { clientWidth: W, clientHeight: H } = $("view");
  const w = Math.max(W, (H * 800) / 280);
  svg.style.cssText = `width:${w}px;height:${(w * 280) / 800}px;left:${Math.min(0, Math.max(W - w, W * (W > 900 ? 0.4 : 0.5) - SCENES[now.theme][now.scene].focus * w))}px`;
}

function draw() {
  const world = WORLDS[now.theme];
  const scenes = SCENES[now.theme];
  const scene = scenes[now.scene];
  document.body.dataset.theme = now.theme;
  document.body.style.setProperty("--deep", world.heroBg);
  document.body.style.setProperty("--light", world.tone === "light" ? world.swatch2 : world.swatch);
  $("view").innerHTML = renderHeroWorld(now.theme, { scene, phase: now.phase, progress: 0.4 }).replace(/preserveAspectRatio="[^"]*"/, "");
  keepTime($("view").firstElementChild);
  $("piece").innerHTML = renderSculpturalWidget(now.theme, { timeStr: "16:05", scene: "读长文" });
  frame(); // the widget can change how tall the picture is
  $("where").textContent = scenes.length > 1 ? `${world.name} · ${scene.name}` : world.name;
  $("next").hidden = scenes.length < 2;
  for (const b of document.querySelectorAll("[data-hour]")) b.setAttribute("aria-pressed", b.dataset.hour === now.phase);
  for (const b of document.querySelectorAll("[data-world]")) b.setAttribute("aria-pressed", Number(b.dataset.world) === now.theme);

  // Everything further down wears the same theme
  for (const wall of document.querySelectorAll(".wall")) {
    wall.innerHTML = renderHeroWorld(now.theme, { scene, phase: now.phase, progress: 0.4 }).replace("xMaxYMid", "xMidYMid");
    keepTime(wall.firstElementChild);
  }
  $("big").innerHTML = renderSculpturalWidget(now.theme, clock());
  placeSpot();
  for (const box of document.querySelectorAll("[data-mood]")) mountPet(box, now.theme, MOODS[box.dataset.mood]);
  for (const a of document.querySelector('[data-mood="yawn"]').getAnimations({ subtree: true })) a.effect.updateTiming({ duration: 5000 }); // the real one yawns less often
  mountPet(document.querySelector(".nap"), now.theme, MOODS.asleep);
  pairColors(now.theme).forEach((c, i) => $("day").style.setProperty(`--c${i}`, c));
}

const MOODS = { awake: {}, yawn: { stamina: { stamina_pct: 10 } }, asleep: { rest: true } };

$("hours").innerHTML = PHASES.map(([id, name]) => `<button type="button" data-hour="${id}">${name}</button>`).join("");
$("themes").innerHTML = GALLERY.map((w) => `<button type="button" data-world="${w.id}"><i style="background:linear-gradient(90deg,${w.heroBg} 34%,${w.swatch} 34% 67%,${w.swatch2} 67%)"></i>${w.name}</button>`).join("");
document.querySelector(".pick").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.hour) now.phase = b.dataset.hour;
  else if (b.dataset.world) Object.assign(now, { theme: Number(b.dataset.world), scene: 0 });
  else now.scene = (now.scene + 1) % SCENES[now.theme].length;
  draw();
});


// ---- The desktop widget: a real countdown that a click on the picture stops ----
const timer = { left: 965, paused: false };
const clock = () => ({ timeStr: fmtClock(timer.left), staminaPct: 72, scene: "读长文", paused: timer.paused });
const patch = () => patchSculpturalWidget($("big").firstElementChild, now.theme, clock());
/** Puts the pulsing mark over whatever pauses this theme's widget. */
function placeSpot() {
  const hit = $("big").querySelector('[data-wact="toggle_pause"]').getBoundingClientRect();
  const box = $("big").parentElement.getBoundingClientRect();
  $("spot").style.translate = `${hit.left + hit.width / 2 - box.left}px ${hit.top + hit.height / 2 - box.top}px`;
}
const toggle = () => {
  timer.paused = !timer.paused;
  patch();
  $("paused").textContent = timer.paused ? "停住了。再点一下继续。" : "又开始走了。每个主题能点的东西都不一样，换个主题找找看。";
};
$("spot").addEventListener("click", toggle);
$("big").addEventListener("click", (ev) => ev.target.closest('[data-wact="toggle_pause"]') && toggle());
$("size").addEventListener("input", (ev) => {
  $("big").style.setProperty("--k", ev.target.value / 100);
  $("pct").textContent = `${ev.target.value}%`;
  placeSpot();
});
setInterval(() => {
  if (timer.paused || document.hidden) return;
  timer.left = timer.left > 1 ? timer.left - 1 : 965;
  patch();
}, 1000);

// ---- How a reminder waits: three steps that play by themselves until one is picked ----
const steps = [...$("steps").children];
let step = 0;
let play = 0;
function show(i) {
  step = i;
  $("stage").className = `s${i}`;
  steps.forEach((li, k) => li.classList.toggle("on", k === i));
}
const next = () => show((step + 1) % 3);
steps.forEach((li, i) => li.firstElementChild.addEventListener("click", () => {
  clearInterval(play);
  play = -1;
  show(i);
}));
show(0);
new IntersectionObserver(([e]) => {
  if (play === -1 || calm) return;
  clearInterval(play);
  play = e.isIntersecting ? setInterval(next, 4200) : 0;
}, { threshold: 0.35 }).observe($("stage"));

// ---- How long a round lasts. The same sum as load_seconds() in eyecare/core/engine.py: points per second, 1800 to fill ----
const PICKS = {
  page: [["舒服的画面", 0.05], ["普通网页", 0.2], ["满屏小字，又亮", 0.45]],
  hand: [["几乎不动", 0], ["正常打字", 0.25], ["一直很忙", 0.5]],
};
const picked = { page: 1, hand: 1 };
function reckon() {
  const mins = 30 / (1 + PICKS.page[picked.page][1] + PICKS.hand[picked.hand][1]);
  $("mins").textContent = Math.round(mins);
  $("round").style.width = `${(mins / 30) * 100}%`;
  $("early").textContent = `到了 ${Math.round(mins * 0.85)} 分钟左右，要是你正好停手，它会提前一点提醒。`;
  for (const b of document.querySelectorAll("[data-pick] button")) b.setAttribute("aria-pressed", picked[b.parentElement.dataset.pick] === Number(b.dataset.i));
}
for (const box of document.querySelectorAll("[data-pick]")) {
  box.innerHTML = PICKS[box.dataset.pick].map(([name], i) => `<button type="button" data-i="${i}">${name}</button>`).join("");
  box.addEventListener("click", (ev) => {
    if (!ev.target.dataset.i) return;
    picked[box.dataset.pick] = Number(ev.target.dataset.i);
    reckon();
  });
}
reckon();

// ---- A day in hours: minutes of use, and what hard pages added ----
const DAY = [[9, 32, 5], [10, 48, 12], [11, 41, 9], [12, 14, 2], [13, 26, 4], [14, 50, 17], [15, 46, 19], [16, 38, 11], [17, 22, 4], [18, 8, 1], [19, 18, 3], [20, 35, 8], [21, 52, 23], [22, 44, 21]];
const told = ([h, use, more]) => `${h} 点：用了 ${use} 分钟，画面和操作又加了 ${more} 分钟的负担。`;
$("bars").innerHTML = DAY.map(([h, use, more], i) => `<button type="button" data-i="${i}" aria-label="${told(DAY[i])}"><span style="--v:${more};--d:${i}"></span><span style="--v:${use};--d:${i}"></span><em>${h}</em></button>`).join("");
const read = (i) => {
  $("read").textContent = told(DAY[i]);
  [...$("bars").children].forEach((b, k) => b.classList.toggle("on", k === i));
};
for (const kind of ["pointerover", "focusin", "click"]) $("bars").addEventListener(kind, (ev) => ev.target.closest("button") && read(Number(ev.target.closest("button").dataset.i)));
read(12);
new IntersectionObserver(([e], seen) => {
  if (!e.isIntersecting) return;
  if (!calm) $("bars").classList.add("grow");
  seen.disconnect();
}, { threshold: 0.4 }).observe($("bars"));

draw();
limitFrames(60);
new ResizeObserver(frame).observe($("view"));
new ResizeObserver(placeSpot).observe($("big"));

// Pictures rest while nobody can see them.
const rest = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle("asleep", !e.isIntersecting)));
for (const id of ["top", "widget", "pets"]) rest.observe($(id));

startTour({ theme: () => now.theme });
