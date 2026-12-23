/** The current scene across the whole window, like a mounted hand scroll. */
import { WORLDS, renderHeroWorld } from "./worlds.js";
import { PHASES, SCENES, viewOf } from "./sky.js";

export function openVista(getState, save) {
  document.querySelector(".vista-view")?.remove();
  const host = document.createElement("div");
  host.tabIndex = -1;
  let phase = ""; // a time of day tried out here only
  let timer = 0;
  let drawn = "";

  function draw() {
    const state = getState();
    const view = viewOf(state);
    const at = phase || view.phase;
    const key = [view.theme, view.scene.id, at, phase, view.picked, view.season].join("|");
    if (key === drawn) return; // redrawing would restart the animations
    drawn = key;
    host.className = `vista-view ${WORLDS[view.theme].tone === "dark" || at === "night" ? "is-dark" : ""}`;
    const scenes = SCENES[view.theme];
    const button = (kind, id, name, on) => `<button data-${kind}="${id}" class="${on ? "on" : ""}">${name}</button>`;
    host.innerHTML = `
      <button class="vista-close" data-close title="关闭（Esc）">×</button>
      <div class="vista-head"><h2>${view.scene.name}</h2>${view.scene.verse ? `<p>${view.scene.verse}　—　${view.scene.by}</p>` : `<p>${WORLDS[view.theme].desc}</p>`}</div>
      <div class="vista-frame">${renderHeroWorld(view.theme, { progress: 0.4, resting: false, paused: state.live.paused, task: state.live.coarse_task, ...view, phase: at }).replace("xMaxYMid slice", "xMidYMid meet")}</div>
      ${scenes.length > 1 ? `<div class="vista-row">${button("scene", "", "跟着时间换", !view.picked)}${scenes.map((s) => button("scene", s.id, s.name, view.picked && s.id === view.scene.id)).join("")}</div>` : ""}
      <div class="vista-row">${button("phase", "", "此刻", !phase)}${PHASES.map(([id, name]) => button("phase", id, name, phase === id)).join("")}</div>`;
  }
  function close() {
    clearInterval(timer);
    host.remove();
    document.removeEventListener("keydown", onKey);
  }
  const onKey = (ev) => ev.key === "Escape" && close();
  host.addEventListener("click", async (ev) => {
    const btn = ev.target.closest("button");
    if (!btn) return;
    if ("close" in btn.dataset) return close();
    if ("phase" in btn.dataset) phase = btn.dataset.phase;
    else {
      phase = "";
      await save(btn.dataset.scene);
    }
    draw();
  });
  document.addEventListener("keydown", onKey);
  document.body.append(host);
  draw();
  host.focus();
  // Follow the clock, and make way when a break starts.
  timer = setInterval(() => (getState()?.live.rest ? close() : draw()), 20000);
}
