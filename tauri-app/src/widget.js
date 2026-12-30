/**
 * Floating desktop widget (widget.html): a drawn sculpture with information cards hanging
 * under it. The sculpture, the card list and each card body are built separately and then
 * patched every second, so resizing or reordering never restarts the animations.
 */
import { widgetDozes } from "./doze.js";
import { drawingsPerSecond, limitFrames, sleepPage } from "./frames.js";
import { initBridge, fetchState, performAction, tauriCall, isTauri, noteSound, onPeer, startTicker } from "./api.js";
import { wireTouch, onSound, setAudioEnabled, setAudioMac, playPropSound, playTodoCheck, playSnap, playApproachingEnd, playCueMelody } from "./audio.js";
import { MODULES, attachedModules, layoutOf, mountModule } from "./modules.js";
import { followLang, say, startLang, t } from "./i18n.js";
import { isMac, setHTML, setText, themeId } from "./format.js";
import { strokePet } from "./pet.js";
import { seatOnWidget } from "./seat.js";
import { shadeLike } from "./shade.js";
import { makeSortable } from "./sortable.js";
import { CELL, solidMap } from "./solid.js";
import { WORLDS } from "./worlds.js";
import { artOf, renderSculpturalWidget, patchSculpturalWidget } from "./widgets.js";

const MIN_PCT = 42; // half of the old small size; the same range as SCALE_RANGE in workspace.py
const MAX_PCT = 116; // the old large size
const ART = 316; // sculpture width at 100%
const CARDS = 304; // card row width before zoom; matches .widget-attachments
const PAD = 8; // matches .widget-root padding
const EDIT_WIDTH = Math.ceil((ART * MAX_PCT) / 100) + 6;

const st = {
  state: null,
  inTauri: false,
  theme: -1,
  cardSig: "",
  lastDims: "",
  sizedAt: 0,
  maxHeight: Infinity,
  editing: false,
  scale: null, // while the slider is moving, ahead of the saved value
  patches: {},
  sorter: null,
  undo: null,
  lastPomTick: -1,
  through: false, // clicks go to the game underneath
  solid: { sig: "", at: 0, map: "" }, // the map of the widget and the air around it that the shell was last told
  full: "", // the choice for full screen that the shell was last told
};
const $ = (id) => document.getElementById(id);
const cardZoom = (scale) => 0.5 + 0.5 * scale; // text shrinks more slowly than the drawing
const currentScale = () => st.scale ?? st.state?.desk?.scale ?? 1;

/** Fit the window to what is actually laid out, in the page's own pixels, so nothing is cut off. */
async function syncWindowSize() {
  const stage = $("widget-stage");
  const cards = $("w-attachments");
  if (!stage || !st.inTauri) return;
  // Only when the cards would run off the screen do they scroll.
  const room = st.maxHeight - 2 * PAD - (stage.offsetHeight - cards.getBoundingClientRect().height);
  const wanted = cards.scrollHeight * cardZoom(currentScale());
  cards.classList.toggle("is-capped", wanted > room + 1);
  cards.style.maxHeight = wanted > room + 1 ? `${Math.max(120, room) / cardZoom(currentScale())}px` : "";

  const width = Math.ceil(stage.offsetWidth + 2 * PAD);
  const height = Math.ceil(stage.offsetHeight + 2 * PAD);
  // Windows text size enlarges the page but not the window, so the page reports its real scale.
  const ratio = window.devicePixelRatio || 1;
  const key = `${width}x${height}@${ratio}`;
  // A resize can get lost, which would leave the lower part cut off, so a window of another size is asked again.
  const off = Math.max(Math.abs(window.innerWidth - width), Math.abs(window.innerHeight - Math.min(height, st.maxHeight)));
  if (key === st.lastDims && (off < 6 || Date.now() - st.sizedAt < 500)) return;
  st.lastDims = key;
  st.sizedAt = Date.now();
  const limit = await tauriCall("resize_widget", { width, height, ratio });
  const max = limit ? limit / ratio : Infinity;
  if (Math.abs(max - st.maxHeight) > 1) {
    st.maxHeight = max;
    syncWindowSize();
  }
}

/** Over a game in front the widget is only to be looked at: a click that lands on it belongs to the game. */
async function stepAside(playing) {
  if (st.inTauri && (playing || st.through)) st.through = Boolean(await tauriCall("widget_click_through", { on: playing }));
}

/** Tell the shell where the widget is and where only air, for the clicks that belong to what lies below. */
async function traceShape() {
  if (!st.inTauri) return;
  const seen = st.solid;
  const { live, desk } = st.state;
  const boxes = [...document.querySelectorAll(".w-art, #w-pet, .attach-card, .w-edit, .widget-hover-bar")].map((e) => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]);
  const sig = [st.theme, st.editing, live.paused, Boolean(live.rest), desk.widget_open, innerWidth, innerHeight, devicePixelRatio, boxes].join();
  if (sig === seen.sig && Date.now() - seen.at < 30000) return;
  Object.assign(seen, { sig, at: Date.now() });
  await new Promise((r) => setTimeout(r, 120)); // what has just changed may still be moving
  const found = seen.sig === sig && await solidMap($("widget-root"), () => new Promise((r) => setTimeout(() => r(seen.sig === sig))));
  if (!found || seen.sig !== sig || found.map === seen.map) return;
  seen.map = found.map;
  tauriCall("widget_solid", { cell: CELL * devicePixelRatio, ...found });
}

/** Shown or hidden over a full-screen program: the shell is told once at the start and at each change, and sees to it. */
function followFullScreen(choice = "show") {
  if (!st.inTauri || choice === st.full) return;
  st.full = choice;
  tauriCall("widget_full_screen", { hide: choice === "hide" });
}

async function dispatch(action, payload = {}) {
  const res = await performAction(action, payload);
  render(res?.state || (await fetchState()));
  return res;
}

function buildStage() {
  $("widget-root").innerHTML = say(`
    <div class="widget-stage" id="widget-stage">
      <div class="widget-hover-bar" id="w-hover-bar">
        <button type="button" class="wh-btn wh-home" data-hact="open_main" title="打开主界面" aria-label="打开主界面">⌂<span> 主界面</span></button>
        <button type="button" class="wh-btn" data-hact="edit" title="编辑摆件：大小、内容和顺序">✎</button>
        <button type="button" class="wh-btn" data-hact="hide" title="隐藏摆件">×</button>
      </div>
      <div class="w-edit hidden" id="w-edit">
        <label class="w-size"><span>大小</span>
          <input type="range" id="w-scale" min="${MIN_PCT}" max="${MAX_PCT}" step="1" aria-label="摆件大小" />
          <b id="w-scale-val"></b></label>
        <div class="chip-row" id="w-chips"></div>
        <div class="w-edit-foot"><span id="w-hint"></span><button type="button" class="btn-primary" data-hact="edit">完成</button></div>
      </div>
      <div class="w-art"><div id="w-sculpt-wrap"></div><div class="pet-host" id="w-pet"></div></div>
      <div class="widget-attachments" id="w-attachments"></div>
    </div>`);
  new ResizeObserver(() => {
    drawTies();
    syncWindowSize();
    if (st.state) traceShape();
  }).observe($("widget-stage"));
  st.sorter = makeSortable($("w-attachments"), {
    item: ".attach-card",
    enabled: (ev) => st.editing && !ev.target.closest("button"),
    onMove: drawTies,
    onDrop: async () => {
      const order = [...$("w-attachments").querySelectorAll(".attach-card")].map((n) => n.dataset.key);
      playSnap(st.theme);
      st.cardSig = cardSignature(st.theme, order, st.state.desk); // already in this order on screen
      drawTies();
      await dispatch("desk_widget_config", { widget_modules: order });
    },
  });
  const slider = $("w-scale");
  slider.addEventListener("input", () => {
    st.scale = Number(slider.value) / 100;
    applyScale();
  });
  slider.addEventListener("change", async () => {
    await performAction("desk_widget_config", { scale: st.scale });
    st.scale = null;
    render(await fetchState());
  });
}

function applyScale() {
  const scale = currentScale();
  const zoom = cardZoom(scale);
  const stage = $("widget-stage");
  const cards = $("w-attachments");
  const hasCards = cards.childElementCount > 0;
  $("w-sculpt-wrap").style.width = `${Math.round(ART * scale)}px`;
  cards.style.zoom = zoom;
  cards.style.marginTop = hasCards ? `${(-18 * scale) / zoom}px` : "0";
  stage.classList.toggle("is-tiny", scale < 0.62);
  stage.style.width = `${st.editing ? EDIT_WIDTH : Math.ceil(Math.max(ART * scale, hasCards ? CARDS * zoom : 0))}px`;
  if (document.activeElement !== $("w-scale") || st.scale == null) $("w-scale").value = Math.round(scale * 100);
  $("w-scale-val").textContent = `${Math.round(scale * 100)}%`;
  drawTies();
}

const cardSignature = (theme, keys, desk) => `${theme}|${keys.map((k) => `${k}:${layoutOf(desk, k).id}`).join(",")}`;

function buildCards(theme, keys, desk) {
  const box = $("w-attachments");
  box.className = `widget-attachments ${WORLDS[theme].attachClass}`;
  box.innerHTML = say(keys
    .map((k) => {
      const { layouts, label } = MODULES[k];
      const kind = layoutOf(desk, k);
      const next = layouts[(layouts.indexOf(kind) + 1) % layouts.length];
      return `<div class="attach-card ${kind.half ? "is-half" : ""}" data-key="${k}">
        <div class="att-head">
          <span class="att-grip" aria-hidden="true">⠿</span><span class="att-name">${label}</span><small class="att-note"></small>
          ${layouts.length > 1 ? `<button type="button" class="att-tool" data-att-layout="${next.id}" title="换成「${next.name}」">⇄</button>` : ""}
          <button type="button" class="att-tool" data-att-remove title="移除">×</button>
        </div>
        <div class="att-body"></div>
      </div>`;
    })
    .join(""));
  st.patches = {};
  for (const card of box.children) {
    const key = card.dataset.key;
    const noteEl = card.querySelector(".att-note");
    st.patches[key] = mountModule(key, card.querySelector(".att-body"), layoutOf(desk, key).id, {
      dispatch,
      note: (text, title = "") => {
        const said = t(text);
        if (noteEl.textContent !== said) noteEl.textContent = said;
        if (noteEl.title !== t(title)) noteEl.title = t(title);
      },
    });
  }
}

const TIES = {
  "attach-pier": `stroke="#b5844e" stroke-width="5" stroke-linecap="round"`,
  "attach-ropes": `stroke="#b07a3e" stroke-width="2.5" stroke-dasharray="4 2.5"`,
  "attach-chains": `stroke="#a0e0f8" stroke-opacity=".8" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round"`,
  "attach-knots": `stroke="#c8372f" stroke-width="2.5" stroke-linecap="round"`,
  "attach-stems": `stroke="#6f9f5c" stroke-width="3.5" stroke-linecap="round"`,
  "attach-bamboo": `stroke="#8aa85a" stroke-width="5" stroke-dasharray="11 1.5"`,
  "attach-ice": `stroke="#d5e6f4" stroke-width="3" stroke-linecap="round"`,
  "attach-noren": `stroke="#5a3d29" stroke-width="3"`,
  "attach-cables": `stroke="#6fdcff" stroke-width="2.5" stroke-linecap="round"`,
  "attach-couplers": `stroke="#8d9a92" stroke-width="4" stroke-dasharray="9 2.5"`,
};
const TIE_BASE = [110, 46, 60, 0, 104, 108, 0, 92, 116, 44, 104, 112]; // half width of each sculpture's foot
const PROP_SOUNDS = ["lantern", "burner", "lighthouse", "tonearm", "stone", "tea", "lantern", "stone", "stone", "lighthouse", "stone", "lantern"];

/** Hang every card from whatever is above it: the sculpture's base, or one or two cards. */
function drawTies() {
  const box = $("w-attachments");
  box.querySelector(".w-ties")?.remove();
  const theme = Math.max(0, st.theme);
  const style = TIES[WORLDS[theme].attachClass];
  const cards = [...box.querySelectorAll(".attach-card:not(.is-held)")];
  if (!style || !cards.length) return;
  const mid = CARDS / 2;
  const base = (TIE_BASE[theme] * currentScale()) / cardZoom(currentScale());
  const pos = cards.map((c) => ({ l: c.offsetLeft, r: c.offsetLeft + c.offsetWidth, t: c.offsetTop, b: c.offsetTop + c.offsetHeight }));
  const top = Math.min(...pos.map((p) => p.t));
  const lines = [];
  for (const p of pos) {
    const c = (p.l + p.r) / 2;
    if (p.t < top + 4) {
      const paired = Math.abs(c - mid) > 20;
      const reach = Math.min(base, (p.r - p.l) / 2 - 18);
      for (const side of paired ? [Math.sign(c - mid)] : [-1, 1]) {
        const from = mid + side * (paired ? Math.min(base, Math.abs(c - mid)) : reach);
        const to = Math.max(p.l + 16, Math.min(p.r - 16, from + (theme === 1 ? side * 14 : 0)));
        lines.push([from, -8, to, p.t + 3]);
      }
      continue;
    }
    const above = pos.filter((q) => q.b <= p.t + 2);
    const row = Math.max(...above.map((q) => q.t));
    for (const q of above.filter((x) => x.t > row - 4)) {
      const a = Math.max(p.l, q.l);
      const b = Math.min(p.r, q.r);
      if (b - a < 24) continue;
      for (const x of b - a > 100 ? [a + 32, b - 32] : [(a + b) / 2]) lines.push([x, q.b - 3, x, p.t + 3]);
    }
  }
  box.insertAdjacentHTML("beforeend", `<svg class="w-ties" ${style}>${lines
    .map((l) => l.map((v) => v.toFixed(1)))
    .map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`)
    .join("")}</svg>`);
}

function patchEditor(desk, attached) {
  $("w-edit").classList.toggle("hidden", !st.editing);
  $("widget-stage").classList.toggle("is-editing", st.editing);
  $("w-hover-bar").classList.toggle("hidden", st.editing);
  if (!st.editing) return;
  const chips = Object.keys(MODULES)
    .map((k) => `<button type="button" class="chip-toggle ${attached.includes(k) ? "on" : ""}" data-att-toggle="${k}">${attached.includes(k) ? "✓" : "+"} ${MODULES[k].label}</button>`)
    .join("");
  setHTML($("w-chips"), chips);
  setText($("w-hint"), attached.length ? "拖动卡片调整顺序，⇄ 换样式" : "点选要挂在下面的内容");
}

const hiddenOnMac = () => Boolean(isMac(st.state) && (document.hidden || st.state?.desk?.widget_open === false));

/** Small and slow, it needs few steps a second, except under the pointer. */
const CALM = 15;
const syncAsleep = () => {
  const { live, signals } = st.state || {};
  sleepPage(document.hidden || hiddenOnMac() || Boolean(isMac(st.state) && widgetDozes({ quiet: signals?.quiet_s, resting: live?.rest, over: st.over })));
};

function render(state) {
  if (!state || followLang(state.config)) return;
  st.state = state;
  const { desk, live } = state;
  syncAsleep();
  if (hiddenOnMac()) {
    followFullScreen(state.config?.widget_fullscreen);
    return;
  }
  const theme = themeId(desk.theme);
  const attached = attachedModules(desk);
  document.body.dataset.theme = String(theme);
  shadeLike(state);
  document.body.classList.toggle("no-motion", state.config?.motion === false);
  limitFrames(state.config?.fps, isMac(state));
  setAudioEnabled(desk.sound !== false);
  setAudioMac(isMac(state));
  $("widget-stage").classList.toggle("paused", live.paused);

  const art = artOf(live, desk);
  if (st.theme !== theme) {
    st.theme = theme;
    $("w-sculpt-wrap").innerHTML = say(renderSculpturalWidget(theme, art));
  }
  patchSculpturalWidget($("w-sculpt-wrap").firstElementChild, theme, art); // also right after drawing: words are measured on the page
  seatOnWidget($("w-pet"), theme, live, state.config?.pet !== false);

  const sig = cardSignature(theme, attached, desk);
  if (sig !== st.cardSig && !st.sorter.active) {
    st.cardSig = sig;
    buildCards(theme, attached, desk);
  }
  const undo = st.undo && Date.now() < st.undo.until ? st.undo.count : 0;
  for (const patch of Object.values(st.patches)) patch(state, { undo });
  patchEditor(desk, attached);
  applyScale();

  if (desk.running && desk.left > 0 && desk.left <= 5) {
    if (desk.left !== st.lastPomTick && attached.includes("pomodoro")) playApproachingEnd(theme, desk.left);
    st.lastPomTick = desk.left;
  } else st.lastPomTick = -1;
  syncWindowSize();
  traceShape();
  stepAside(Boolean(live.playing));
  followFullScreen(state.config?.widget_fullscreen);
}

const setModules = (widget_modules) => {
  playSnap(st.theme);
  return dispatch("desk_widget_config", { widget_modules });
};

async function addTodo() {
  const input = $("w-todo-inp");
  const text = input?.value.trim();
  if (!text) return;
  input.value = "";
  playSnap(st.theme);
  await dispatch("desk_task_add", { text });
}

const HOVER = {
  edit() {
    st.editing = !st.editing;
    playSnap(st.theme);
    render(st.state);
  },
  open_main: () => tauriCall("open_main"),
  async hide() {
    tauriCall("toggle_widget", { open: false });
    await dispatch("desk_widget_config", { widget_open: false });
  },
};

const CARD_ACTIONS = {
  pom_toggle: () => dispatch("desk_pom_toggle"),
  pom_skip: () => dispatch("desk_pom_skip"),
  pom_reset: () => dispatch("desk_pom_reset"),
  replace: () => dispatch("replace_activity"),
  async todo_clear() {
    const res = await performAction("desk_tasks_clear_done");
    st.undo = { count: res?.removed || 0, until: Date.now() + 8000 };
    render(res?.state || (await fetchState()));
  },
  async todo_undo() {
    st.undo = null;
    await dispatch("desk_tasks_undo_clear");
  },
};

function wireEvents() {
  const root = $("widget-root");
  wireTouch(() => st.theme);
  // The drawing itself moves the window; anything you can press does not.
  root.addEventListener("mousedown", (ev) => {
    if (ev.button !== 0 || ev.target.closest("button, input, textarea, [data-wact], .attach-card, .w-edit, #w-pet, [data-passenger]")) return;
    if (st.inTauri) tauriCall("widget_start_drag");
  });

  root.addEventListener("click", async (ev) => {
    const hit = (name) => ev.target.closest(`[data-${name}]`);
    const cardKey = ev.target.closest(".attach-card")?.dataset.key;
    const attached = attachedModules(st.state?.desk || {});
    if (hit("hact")) return HOVER[hit("hact").dataset.hact]();
    if (hit("att-toggle")) {
      const k = hit("att-toggle").dataset.attToggle;
      return setModules(attached.includes(k) ? attached.filter((x) => x !== k) : [...attached, k]);
    }
    if (hit("att-remove")) return setModules(attached.filter((k) => k !== cardKey));
    if (hit("att-layout")) {
      playSnap(st.theme);
      return dispatch("desk_widget_config", { layout: { [cardKey]: hit("att-layout").dataset.attLayout } });
    }
    const pet = ev.target.closest("#w-pet, [data-passenger]");
    if (pet) {
      strokePet(pet);
      return playSnap(st.theme);
    }
    if (hit("wact")) {
      if (hit("wact").dataset.wact === "toggle_pause") {
        playPropSound(st.theme, PROP_SOUNDS[st.theme]);
        return dispatch("toggle_pause");
      }
      playCueMelody(st.state?.config, "start");
      await dispatch("start_rest");
      return tauriCall("open_main");
    }
    const wmod = hit("wmod")?.dataset.wmod;
    if (wmod === "todo_add") return addTodo();
    if (wmod === "todo_toggle") {
      const index = Number(hit("wtidx").dataset.wtidx);
      playTodoCheck(st.theme, !st.state.desk.tasks[index]?.done);
      return dispatch("desk_task_toggle", { index });
    }
    if (CARD_ACTIONS[wmod]) {
      playSnap(st.theme);
      return CARD_ACTIONS[wmod]();
    }
  });

  root.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && ev.target.id === "w-todo-inp") addTodo();
    if (ev.key === "Escape" && st.editing) HOVER.edit();
  });
}

async function boot() {
  startLang();
  onSound(noteSound);
  buildStage();
  wireEvents();
  st.inTauri = await isTauri();
  await initBridge();

  // Preview parameters for a plain browser, e.g. ?theme=2&scale=0.6&attach=todo,hours&edit=1
  const params = new URLSearchParams(window.location.search);
  if (params.has("theme")) await performAction("desk_set_theme", { theme: themeId(params.get("theme")) });
  if (params.has("scale")) await performAction("desk_widget_config", { scale: Number(params.get("scale")) });
  if (params.has("attach")) await performAction("desk_widget_config", { widget_modules: params.get("attach").split(",") });
  st.editing = params.has("edit");
  const initial = await fetchState();
  drawingsPerSecond(CALM);
  render(initial);

  const refresh = async () => render(await fetchState());
  syncAsleep();
  document.addEventListener("visibilitychange", () => {
    syncAsleep();
    if (!document.hidden && isMac(st.state)) refresh();
  });
  onPeer((msg) => {
    if (msg.type === "scale" && st.state) {
      st.scale = msg.value;
      applyScale();
    } else if (msg.type === "changed") {
      st.scale = null;
      refresh();
    }
  });
  window.addEventListener("resize", () => {
    syncWindowSize();
    traceShape();
  });
  startTicker(() => {
    if (hiddenOnMac()) return;
    refresh();
  }, 1000, isMac(initial));
  if (st.inTauri) {
    const { listen } = await import("@tauri-apps/api/event");
    listen("widget-touched", (ev) => {
      $("widget-root").classList.toggle("is-left", !ev.payload);
      st.over = ev.payload;
      drawingsPerSecond(st.over ? 30 : CALM);
      syncAsleep();
    });
  }
}

boot();
