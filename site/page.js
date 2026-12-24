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
import { startStory } from "./story.js";
import { startPlay } from "./play.js";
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
  const svg = $("view").firstElementChild;
  const { clientWidth: W, clientHeight: H } = $("view");
  const w = Math.max(W, (H * 800) / 280);
  svg.style.cssText = `width:${w}px;height:${(w * 280) / 800}px;left:${Math.min(0, Math.max(W - w, W * (W > 900 ? 0.42 : 0.5) - SCENES[now.theme][now.scene].focus * w))}px`;
}

function draw() {
  const world = WORLDS[now.theme];
  const scenes = SCENES[now.theme];
  const scene = scenes[now.scene];
  document.body.dataset.theme = now.theme;
  document.body.style.setProperty("--deep", world.heroBg);
  $("view").innerHTML = say(renderHeroWorld(now.theme, { scene, phase: now.phase, progress: 0.4 }).replace(/preserveAspectRatio="[^"]*"/, ""));
  keepTime($("view").firstElementChild);
  frame();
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

/** The new place opens in a circle from where it was picked. */
function change(what, ev) {
  Object.assign(now, what);
  if (!document.startViewTransition || calm) return draw();
  const box = ev.target.closest("button").getBoundingClientRect();
  const at = `${box.x + box.width / 2}px ${box.y + box.height / 2}px`;
  document.startViewTransition(draw).ready.then(() => {
    document.documentElement.animate({ clipPath: [`circle(0 at ${at})`, `circle(150vmax at ${at})`] }, { duration: 750, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" });
  }).catch(() => {}); // skipped when another one starts first
}

$("hours").innerHTML = PHASES.map(([id, name]) => `<button type="button" data-hour="${id}">${t(name)}</button>`).join("");
$("themes").innerHTML = GALLERY.map((w) => `<button type="button" data-world="${w.id}"><i></i><b>${t(w.name)}</b></button>`).join("");
$("places").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.hour) change({ phase: b.dataset.hour }, ev);
  else if (b.dataset.world) change({ theme: Number(b.dataset.world), scene: 0 }, ev);
  else change({ scene: (now.scene + 1) % SCENES[now.theme].length }, ev);
});
$("shelf").innerHTML = GALLERY.map((w) => `<button type="button" data-world="${w.id}" aria-label="${t(w.name)}"><img alt="" /></button>`).join("");
$("shelf").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (b) change({ theme: Number(b.dataset.world), scene: 0 }, ev);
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

startStory({ words, calm });
followers.push(startPlay({ words, lang, calm }));
draw();
pass();
limitFrames(60);
new ResizeObserver(frame).observe($("view"));

// Pictures rest while nobody can see them.
const rest = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle("asleep", !e.isIntersecting)));
for (const el of document.querySelectorAll("#top, #stage, .tile, #camera, #pets, footer")) rest.observe(el);

startTour({ theme: () => now.theme, words, lang });
