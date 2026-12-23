/** The current scene across the whole window, with its scenes and times of day to choose from. */
import { WORLDS, keepTime, renderHeroWorld } from "./worlds.js";
import { say } from "./i18n.js";
import { strokePet } from "./pet.js";
import { seatInScene } from "./seat.js";
import { PHASES, SCENES, viewOf } from "./sky.js";

/** What is chosen here goes to `save` and is still there after closing. */
export function openVista(getState, save, onClose) {
  document.querySelector(".vista-view")?.remove();
  const host = document.createElement("div");
  host.tabIndex = -1;
  let timer = 0;
  let drawn = "";
  const opener = document.activeElement;

  function draw() {
    const state = getState();
    const view = viewOf(state);
    const key = [view.theme, view.scene.id, view.phase, view.held, view.picked, view.season, state.live.paused].join("|");
    if (key === drawn) return seat(); // redrawing would restart the animations
    drawn = key;
    host.className = `vista-view ${WORLDS[view.theme].tone === "dark" || view.phase === "night" ? "is-dark" : ""} ${state.live.paused ? "paused" : ""}`;
    const scenes = SCENES[view.theme];
    const button = (kind, id, name, on) => `<button data-${kind}="${id}" class="${on ? "on" : ""}">${name}</button>`;
    host.innerHTML = say(`
      <button class="vista-close" data-close title="关闭（Esc）" aria-label="关闭">×</button>
      <div class="vista-frame">${renderHeroWorld(view.theme, { progress: 0.4, resting: false, paused: state.live.paused, task: state.live.coarse_task, ...view }).replace("xMaxYMid slice", "xMidYMid meet")}<div class="pet-host"></div></div>
      ${scenes.length > 1 ? `<div class="vista-row">${button("scene", "", "跟着时间换", !view.picked)}${scenes.map((s) => button("scene", s.id, s.name, view.picked && s.id === view.scene.id)).join("")}</div>` : ""}
      <div class="vista-row">${button("phase", "", "此刻", !view.held)}${PHASES.map(([id, name]) => button("phase", id, name, view.held === id)).join("")}</div>`);
    keepTime(host.querySelector(".hero-svg"));
    seat();
  }
  /** Only the weightless cat floats into the picture; the others stay on the main page. */
  function seat() {
    const state = getState();
    const theme = viewOf(state).theme;
    seatInScene(host.querySelector(".pet-host"), theme, state.live, theme === 9 && state.config.pet !== false);
  }
  function close() {
    clearInterval(timer);
    host.remove();
    document.removeEventListener("keydown", onKey);
    opener?.focus();
    onClose?.();
  }
  const onKey = (ev) => ev.key === "Escape" && close();
  host.addEventListener("click", async (ev) => {
    const pet = ev.target.closest(".pet-host");
    if (pet) return strokePet(pet);
    const btn = ev.target.closest("button");
    if (!btn) return;
    if ("close" in btn.dataset) return close();
    await save("phase" in btn.dataset ? { vista_phase: btn.dataset.phase } : { vista: btn.dataset.scene });
    draw();
  });
  document.addEventListener("keydown", onKey);
  document.body.append(host);
  draw();
  host.focus();
  // Follow the clock, and make way when a break starts.
  timer = setInterval(() => (getState()?.live.rest ? close() : draw()), 20000);
}
