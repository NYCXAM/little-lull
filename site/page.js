/**
 * The product page. It runs through one day from top to bottom, and everything drawn on it comes from the app's
 * own code, so the page never falls behind the app.
 */
import "../tauri-app/src/styles.css";
import "./page.css";
import { say, setLang, t } from "../tauri-app/src/i18n.js";
import { GALLERY, WORLDS, keepTime, renderHeroWorld } from "../tauri-app/src/worlds.js";
import { renderSculpturalWidget } from "../tauri-app/src/widgets.js";
import { mountAmbient } from "../tauri-app/src/ambient.js";
import { mountPet } from "../tauri-app/src/pet.js";
import { pairColors } from "../tauri-app/src/palette.js";
import { PHASES, SCENES } from "../tauri-app/src/sky.js";
import { limitFrames } from "../tauri-app/src/frames.js";
import { playAmbience, stopAmbience, playCueMelody, playNav, playOpen, playThemeWarp, wireTouch } from "../tauri-app/src/audio.js";
import { startStory } from "./story.js";
import { VOICE, startPlay } from "./play.js";
import { startInside } from "./inside.js";
import { startTour } from "./tour.js";
import { heart, still, stillWidget } from "./still.js";
import { WORDS } from "./words.js";

const lang = setLang(document.documentElement.lang === "en" ? "en" : "zh");
const words = WORDS[lang];
const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hour = new Date().getHours() + new Date().getMinutes() / 60;
const asked = new URLSearchParams(location.search).get("theme");
const now = {
  theme: asked in WORLDS ? Number(asked) : 4, scene: 0,
  phase: hour < 5.5 || hour >= 18.5 ? "night" : hour < 8 ? "dawn" : hour < 16.5 ? "day" : "dusk",
};
const sample = { timeStr: "16:05", scene: t("写代码") };
const followers = []; // the parts further down that wear the same theme

/** Crops around the heart of the picture; spare width opens to both sides. */
function frame() {
  const { clientWidth: W, clientHeight: H } = $("view");
  const w = Math.max(W, (H * 800) / 280);
  for (const art of $("view").children) Object.assign(art.style, { width: `${w}px`, height: `${(w * 280) / 800}px`, left: `${Math.min(0, Math.max(W - w, W * (W > 900 ? 0.42 : 0.5) - art.dataset.focus * w))}px` });
}

/** Hangs a picture of the place over what is there. */
function hang(art) {
  art.dataset.focus = SCENES[now.theme][now.scene].focus;
  $("view").append(art);
  frame();
  return art;
}
/** Everything under `art` goes. */
const clear = (art) => {
  while (art.previousElementSibling) art.previousElementSibling.remove();
};

/** The moving landscape. */
function live() {
  const box = document.createElement("div");
  box.innerHTML = say(renderHeroWorld(now.theme, { scene: SCENES[now.theme][now.scene], phase: now.phase, progress: 0.4 }).replace(/preserveAspectRatio="[^"]*"/, ""));
  const art = hang(box.firstElementChild);
  keepTime(art);
  return art;
}

function draw() {
  const world = WORLDS[now.theme];
  const scenes = SCENES[now.theme];
  const scene = scenes[now.scene];
  document.body.dataset.theme = now.theme;
  document.body.style.setProperty("--deep", world.heroBg);
  mountAmbient($("air"), now.theme);
  $("piece").innerHTML = say(renderSculpturalWidget(now.theme, sample));
  $("where").textContent = scenes.length > 1 ? `${t(world.name)} · ${t(scene.name)}` : t(world.name);
  $("next").hidden = scenes.length < 2;
  for (const b of document.querySelectorAll("[data-hour]")) b.setAttribute("aria-pressed", b.dataset.hour === now.phase);
  for (const b of document.querySelectorAll("[data-world]")) b.setAttribute("aria-pressed", Number(b.dataset.world) === now.theme);
  pairColors(now.theme).forEach((c, i) => $("day").style.setProperty(`--c${i}`, c));
  for (const [sel, phase] of [["#stage", "day"], [".tiles", "day"], ["#widget", "dusk"], ["footer", "night"]]) {
    for (const wall of document.querySelectorAll(`${sel} .wall`)) wall.style.cssText = `background-image:url(${still(now.theme, phase, scene)});background-position:${heart(now.theme, scene)}`;
  }
  document.querySelectorAll(".skies i").forEach((el, i) => (el.style.backgroundImage = `url(${still(now.theme, ["day", "dusk", "night"][i], scene)})`));
  for (const nap of document.querySelectorAll(".nap")) mountPet(nap, now.theme, { rest: true });
  followers.forEach((f) => f(now.theme));
}

// Only a deliberate click starts sound. Changing scenery or leaving the tab ends it.
let previewTimer;
const listen = $("listen");
function previewLabel(active) {
  listen.setAttribute("aria-pressed", String(active));
  listen.querySelector("b").textContent = (active ? words.stop : words.listen) + " · " + t(WORLDS[now.theme].name);
}
function quiet() {
  if (previewTimer) stopAmbience();
  clearTimeout(previewTimer);
  previewTimer = null;
  previewLabel(false);
}
listen.addEventListener("click", () => {
  if (previewTimer) return quiet();
  playAmbience(now.theme, { volume: 70 }, 15, { night: now.phase === "night", force: true });
  previewLabel(true);
  previewTimer = setTimeout(quiet, 15000);
});
previewLabel(false);
document.addEventListener("visibilitychange", () => { if (document.hidden) quiet(); });
window.addEventListener("pagehide", quiet);
$("weekly").addEventListener("click", async () => {
  quiet();
  const [{ openWeek }, { fetchState }] = await Promise.all([import("../tauri-app/src/week.js"), import("../tauri-app/src/api.js")]);
  const demo = await fetchState();
  openWeek({ ...demo, desk: { ...demo.desk, theme: now.theme, vista: SCENES[now.theme][now.scene].id, vista_phase: now.phase } });
  const dialog = document.querySelector(".week-view");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-label", words.picture);
  dialog.querySelector("h3").textContent = words.picture;
});

let turn = 0;
let rolled = -Infinity; // when the page last moved
const settled = async (mine) => {
  while (mine === turn && performance.now() - rolled < 200) await new Promise((r) => setTimeout(r, 60));
  return mine === turn;
};

/**
 * The new place opens in a circle from where it was picked. The circle belongs to the header, so the page can be
 * scrolled meanwhile. It shows one flat picture; the moving landscape, made of a hundred layers, fades in over it
 * once the page stands still, because a browser that is busy scrolling draws only some of them at first.
 */
async function change(what, ev) {
  const mine = ++turn;
  Object.assign(now, what);
  quiet();
  draw();
  if (calm) return clear(live());
  const from = ev.target.closest("button").getBoundingClientRect();
  const flat = new Image();
  flat.alt = "";
  flat.src = still(now.theme, now.phase, SCENES[now.theme][now.scene]);
  try {
    await flat.decode();
  } catch {
    return mine === turn && clear(live());
  }
  if (mine !== turn) return; // another place was picked meanwhile
  hang(flat);
  $("piece").animate([{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], { duration: 420, easing: "cubic-bezier(.2,.9,.3,1.2)" });
  const box = flat.getBoundingClientRect();
  const [x, y] = [from.x + from.width / 2 - box.x, from.y + from.height / 2 - box.y];
  const near = Math.hypot(Math.max(0, -x, x - box.width), Math.max(0, -y, y - box.height));
  const far = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  await flat.animate({ clipPath: [`circle(${near}px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 700, easing: "cubic-bezier(.4,0,.2,1)" }).finished;
  if (mine !== turn) return;
  clear(flat);
  if (!(await settled(mine))) return;
  const art = live();
  await art.animate({ opacity: [0, 1] }, { duration: 500 }).finished;
  if (mine === turn) clear(art);
}

$("hours").innerHTML = PHASES.map(([id, name]) => `<button type="button" data-hour="${id}">${t(name)}</button>`).join("");
$("themes").innerHTML = GALLERY.map((w) => `<button type="button" data-world="${w.id}"><i></i><b>${t(w.name)}</b></button>`).join("");
/** To another theme, with the chord the app plays there. */
const go = (b, ev) => {
  playThemeWarp(Number(b.dataset.world));
  change({ theme: Number(b.dataset.world), scene: 0 }, ev);
};
$("places").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.hour) {
    const hours = PHASES.map(([id]) => id);
    playNav(now.theme, hours.indexOf(b.dataset.hour) - hours.indexOf(now.phase) || 1);
    change({ phase: b.dataset.hour }, ev);
  } else if (b.dataset.world) go(b, ev);
  else if (b.id === "next") {
    playOpen(now.theme);
    change({ scene: (now.scene + 1) % SCENES[now.theme].length }, ev);
  }
});
$("shelf").innerHTML = GALLERY.map((w) => `<button type="button" data-world="${w.id}" aria-label="${t(w.name)}"><img alt="" /></button>`).join("");
$("shelf").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (b) go(b, ev);
});
// The small pictures are drawn a moment later, so the first view comes up at once
const small = [...$("themes").children].map((b) => () => (b.firstElementChild.style.cssText = `background-image:url(${still(Number(b.dataset.world), SCENES[b.dataset.world][0].at)});background-position:${heart(Number(b.dataset.world))}`))
  .concat([...$("shelf").children].map((b) => () => (b.firstElementChild.src = stillWidget(Number(b.dataset.world), sample))));
(function step() {
  small.shift()?.();
  if (small.length) setTimeout(step, 16);
})();

// ---- One day, from six in the morning at the top to half past eleven at the bottom ----
const nav = document.querySelector("nav");
const skies = [...document.querySelectorAll("section, header, footer")];
let queued = false;
function pass() {
  queued = false;
  const far = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
  const at = 360 + Math.round((far * 1050) / 5) * 5;
  $("clock").textContent = `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
  const under = skies.find((s) => s.getBoundingClientRect().bottom > 40);
  nav.classList.toggle("night", under?.dataset.sky === "dark");
  nav.classList.toggle("moon", at >= 1110);
  if (scrollY < innerHeight && !calm) $("top").style.setProperty("--away", (scrollY / innerHeight).toFixed(3));
}
addEventListener("scroll", () => {
  rolled = performance.now();
  if (!queued) requestAnimationFrame(pass);
  queued = true;
}, { passive: true });
if (!calm) $("top").addEventListener("pointermove", (ev) => {
  $("top").style.setProperty("--x", (ev.clientX / innerWidth - 0.5).toFixed(3));
  $("top").style.setProperty("--y", (ev.clientY / innerHeight - 0.5).toFixed(3));
});
$("lang").addEventListener("click", (ev) => {
  try { localStorage.setItem("site-lang", ev.currentTarget.lang === "en" ? "en" : "zh"); } catch {} // private windows may refuse
  const here = skies.findLast((s) => s.id && s.getBoundingClientRect().top < innerHeight / 2);
  ev.currentTarget.search = `?theme=${now.theme}`;
  ev.currentTarget.hash = here && here.id !== "top" ? here.id : "";
});

wireTouch(() => now.theme); // every other button, slider and link answers with the app's own touch
const chime = () => playCueMelody({ sound_preset: VOICE[now.theme] });
startStory({ words, calm, sound: [null, chime, () => playOpen(now.theme)] });
followers.push(startPlay({ words, lang, calm }));
draw();
live();
pass();
limitFrames(60);
new ResizeObserver(frame).observe($("view"));

// Pictures rest while nobody can see them.
const rest = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle("asleep", !e.isIntersecting)));
for (const el of document.querySelectorAll("#top, #stage, .tile, #camera, #pets, footer")) rest.observe(el);

startInside(document, calm);
startTour({ theme: () => now.theme, words, lang });
