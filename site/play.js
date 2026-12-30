/** The parts a visitor can play with: the focus timer, the length of a round, the desk piece, the animals and the chart. */
import { mountPomodoroDial } from "../tauri-app/src/pomodoro.js";
import { mountPet, strokePet } from "../tauri-app/src/pet.js";
import { GALLERY } from "../tauri-app/src/worlds.js";
import { playCueMelody, playNav, playSwitch } from "../tauri-app/src/audio.js";
import { say, t } from "../tauri-app/src/i18n.js";
import { PICTURE, WITH } from "../tauri-app/src/camera-ui.js";
import { still } from "./still.js";
import { fill } from "./words.js";

const $ = (id) => document.getElementById(id);
/** The reminder sound of each theme: the voice in audio.js and its name. */
const SOUNDS = [["drop", "溪水微澜"], ["wood", "暖木琴"], ["bell", "晨雾轻铃"], ["bowl", "暮色颂钵"], ["zheng", "湖上古筝"], ["cup", "茶盏清响"], ["eaves", "檐下雨滴"], ["icicle", "雪檐冰铃"], ["suikin", "庭院水琴"], ["orbit", "轨道微光"], ["flute", "泛舟竹笛"], ["platform", "站台晚钟"]];
export const VOICE = SOUNDS.map(([voice]) => voice);
const ANIMALS = ["小狐狸", "耳廓狐", "小海獭", "黑猫", "白鹭", "橘猫", "灰猫", "水豚", "柴犬", "宇航猫", "小松鼠", "小浣熊"];

export function startPlay({ words, lang, calm }) {
  let theme = 4;

  document.querySelector(".t-game .world").style.backgroundImage = `url(${still(1, "day")})`; // a desert to play in
  document.querySelector(".t-video .film").style.backgroundImage = `url(${still(9, "day")})`; // and a film about space

  // ---- The app's own focus timer ----
  let minutes = 25;
  const dial = mountPomodoroDial($("dial"), { onSetMinutes: (m) => turn(m) });
  const turn = (m) => {
    minutes = m;
    dial.update({ theme, minutes, left: minutes * 60, running: false });
  };

  // ---- How long a round lasts. The same sum as in eyecare/core/engine.py: points per second, less what ordinary use adds, within SHORTEST and LONGEST ----
  const WEIGHT = { page: [0, 0.1, 0.45], hand: [0, 0.1, 0.5] };
  const SET = 30;
  const LONGEST = (SET * 7) / 6;
  const picked = { page: 1, hand: 1 };
  const reckon = () => {
    const mins = Math.min(LONGEST, Math.max((SET * 2) / 3, SET / (0.8 + WEIGHT.page[picked.page] + WEIGHT.hand[picked.hand])));
    $("mins").textContent = Math.round(mins);
    $("round").style.width = `${(mins / LONGEST) * 100}%`;
    $("early").textContent = fill(words.early, { n: Math.round(mins * 0.85) });
    for (const b of document.querySelectorAll("[data-pick] button")) b.setAttribute("aria-pressed", picked[b.parentElement.dataset.pick] === Number(b.dataset.i));
  };
  for (const box of document.querySelectorAll("[data-pick]")) {
    box.innerHTML = (box.dataset.pick === "page" ? words.pages : words.busyness).map((name, i) => `<button type="button" data-i="${i}">${name}</button>`).join("");
    box.addEventListener("click", (ev) => {
      if (!ev.target.dataset.i) return;
      playNav(theme, Number(ev.target.dataset.i) - picked[box.dataset.pick] || 1);
      picked[box.dataset.pick] = Number(ev.target.dataset.i);
      reckon();
    });
  }
  reckon();

  // ---- With and without the camera: the app's own picture and its own list ----
  $("cam").innerHTML = say(PICTURE);
  const SHOW = [0, 1, 3, 4, 5]; // the rows that differ most
  const compare = (i) => {
    $("camera").classList.toggle("off", i === 0);
    for (const b of $("camPick").children) b.setAttribute("aria-pressed", Number(b.dataset.i) === i);
    $("camList").innerHTML = SHOW.map((k, n) => `<div style="--i:${n}"><dt>${t(WITH[k][0])}</dt><dd>${t(WITH[k][1 + i])}</dd></div>`).join("");
  };
  $("camPick").addEventListener("click", (ev) => {
    if (!ev.target.dataset.i) return;
    playSwitch(theme, ev.target.dataset.i === "1");
    compare(Number(ev.target.dataset.i));
  });
  compare(1);

  // ---- The desk piece is the app's widget window itself, loaded once it comes near ----
  let hung = ["pomodoro", "todo"];
  let near = false;
  const hang = () => {
    for (const b of $("hang").children) b.setAttribute("aria-pressed", hung.includes(b.dataset.hang));
    if (near) $("real").contentWindow.location.replace(new URL(`../demo/widget.html?lang=${lang}&theme=${theme}&attach=${hung.join(",")}${hung.includes("camera") ? "&camera" : ""}`, location.href));
  };
  /** The frame is as large as what is in it: a card more, a line more on the list or the edit panel, and it grows. */
  $("real").addEventListener("load", async () => {
    const { contentDocument: doc, contentWindow: win } = $("real");
    for (let i = 0; i < 100 && !doc.getElementById("widget-stage"); i++) await new Promise((r) => setTimeout(r, 30));
    const stage = doc.getElementById("widget-stage");
    if (!stage) return;
    const fit = () => {
      const wide = Math.max(336, stage.offsetWidth + 16);
      const room = $("real").parentElement.clientWidth;
      Object.assign($("real").style, { width: `${wide}px`, height: `${Math.max(640, stage.offsetHeight + 24)}px`, zoom: Math.min(1, room / wide) }); // a phone shows it smaller
    };
    new win.ResizeObserver(fit).observe(stage);
  });
  $("hang").addEventListener("click", (ev) => {
    const id = ev.target.dataset.hang;
    if (!id) return;
    playSwitch(theme, !hung.includes(id));
    hung = hung.includes(id) ? hung.filter((k) => k !== id) : [id, ...hung].slice(0, 3); // three fit beside the text, the new one on top
    hang();
  });
  new IntersectionObserver(([e], seen) => {
    if (!e.isIntersecting) return;
    seen.disconnect();
    near = true;
    hang();
  }, { rootMargin: "500px" }).observe($("real"));

  // ---- Twelve animals on a hill ----
  $("hill").style.setProperty("--pet-count", GALLERY.length);
  $("hill").innerHTML = GALLERY.map((w, i) => `<button type="button" data-pet="${w.id}" style="--offset:${i - (GALLERY.length - 1) / 2}"><span></span><b>${t(ANIMALS[w.id])}</b><small>♪ ${t(SOUNDS[w.id][1])}</small></button>`).join("");
  let napping = false;
  const settle = () => {
    const sat = Number($("sat").value);
    const mood = napping ? "asleep" : sat >= 24 ? "yawn" : "awake";
    const live = { asleep: { rest: true }, yawn: { stamina: { stamina_pct: 10 } }, awake: {} }[mood];
    $("satFor").textContent = fill(words.satFor, { n: sat });
    $("mood").textContent = words.moods[mood];
    $("nap").textContent = napping ? words.wake : words.nap;
    $("nap").setAttribute("aria-pressed", napping);
    [...$("hill").children].forEach((b, i) => {
      const host = b.firstElementChild;
      const before = host.dataset.pet;
      mountPet(host, Number(b.dataset.pet), live);
      if (mood === "yawn" && host.dataset.pet !== before) {
        for (const a of host.getAnimations({ subtree: true })) if (/petGape|petCalm|petYawn|openJaw/.test(a.animationName)) a.effect.updateTiming({ duration: 5000, delay: -i * 420 }); // the real ones yawn less often
      }
    });
  };
  $("sat").addEventListener("input", () => {
    napping = false;
    settle();
  });
  $("nap").addEventListener("click", () => {
    napping = !napping;
    playSwitch(theme, !napping);
    if (!napping) $("sat").value = 0;
    settle();
  });
  $("hill").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    strokePet(b.firstElementChild);
    playCueMelody({ sound_preset: SOUNDS[b.dataset.pet][0], volume: 80 }, "start");
    b.classList.remove("rings-out");
    void b.offsetWidth;
    b.classList.add("rings-out");
  });
  settle();

  // ---- A day in hours: minutes of use, and what hard pages added ----
  const DAY = [[9, 32, 5], [10, 48, 12], [11, 41, 9], [12, 14, 2], [13, 26, 4], [14, 50, 17], [15, 46, 19], [16, 38, 11], [17, 22, 4], [18, 8, 1], [19, 18, 3], [20, 35, 8], [21, 52, 23], [22, 44, 21]];
  const told = ([h, use, more]) => fill(words.told, { h, use, more });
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

  return (next) => {
    theme = next;
    turn(minutes);
    hang();
  };
}
