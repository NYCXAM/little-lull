/**
 * Floating Transparent Organic Desktop Widget Controller (widget.html).
 * - True alpha-transparent frameless window (ZERO solid rectangle background)
 * - In-place SVG patching every second -> 60fps continuous Vinyl rotation with ZERO flicker!
 * - Organic World-Integrated Attachments (NO ugly generic rectangle menu!):
 *     0 松间湖: wooden lake-pier planks beneath cabin
 *     1 赤砂谷: stitched sandstone cargo cards hanging by twin ropes below hot-air balloon!
 *     2 月潮湾: luminous frosted glass cards tethered by moonlight chains below tidal orb
 *     3 黑胶茶室: walnut record-sleeve drawers nestled below turntable
 * - ZERO HTML5 draggable on interactive cards -> every button & circular Pomodoro dial works smoothly!
 */
import { initBridge, fetchState, performAction, tauriCall, isTauri } from "./api.js";
import { setAudioEnabled, playPropSound, playTodoCheck, playSnap, playApproachingEnd, playCueMelody } from "./audio.js";
import { mountPomodoroDial } from "./pomodoro.js";
import { WORLDS } from "./worlds.js";
import { renderSculpturalWidget, patchSculpturalWidget } from "./widgets.js";
import { sparkColors } from "./palette.js";

const ATTACH_KEYS = ["pomodoro", "todo", "note", "charts"];
const ATTACH_LABELS = { pomodoro: "番茄钟", todo: "待办", note: "随手记", charts: "监测曲线" };

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function fmtClock(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function miniSpark(history, idx, color) {
  const pts = (history || []).slice(-30).map((row) => (Array.isArray(row) && row[idx] != null ? Math.max(0, Math.min(1, Number(row[idx]))) : 0));
  const W = 72;
  const H = 18;
  if (!pts.length) return `<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}"></svg>`;
  const step = W / Math.max(1, pts.length - 1);
  const coords = pts.map((v, i) => `${(i * step).toFixed(1)},${(H - 2 - v * (H - 4)).toFixed(1)}`).join(" ");
  return `<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="display:block;margin-top:2px;">
    <polygon points="0,${H} ${coords} ${W},${H}" fill="${color}" fill-opacity="0.2"/>
    <polyline points="${coords}" fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

const st = {
  state: null,
  inTauri: false,
  mountedTheme: -1,
  mountedAttachSig: "",
  lastDims: "",
  pickerOpen: false,
  pomDial: null,
  noteDirty: false,
  noteTimer: null,
  lastPomTick: -1,
};

function getAttachedKeys(desk) {
  return (desk.widget_modules || []).filter((k) => ATTACH_KEYS.includes(k));
}

const SCALES = [0.84, 1, 1.16];
const PAD = 8; // matches .widget-root padding in styles.css

/** Fit the window to what is actually laid out, in the page's own pixels, so nothing is cut off. */
function syncWindowSize() {
  const stage = document.getElementById("widget-stage");
  if (!stage || !st.inTauri) return;
  let height = stage.offsetHeight;
  if (st.pickerOpen) {
    const pop = document.getElementById("w-picker-pop");
    height = Math.max(height, pop.offsetTop + pop.offsetHeight + 12);
  }
  const width = Math.ceil(stage.offsetWidth + 2 * PAD);
  height = Math.ceil(height + 2 * PAD);
  // Windows text size enlarges the page but not the window, so the page reports its real scale.
  const ratio = window.devicePixelRatio || 1;
  const key = `${width}x${height}@${ratio}`;
  if (key === st.lastDims) return;
  st.lastDims = key;
  tauriCall("resize_widget", { width, height, ratio });
}

async function dispatch(action, payload = {}) {
  const res = await performAction(action, payload);
  if (res?.state) render(res.state);
  else render(await fetchState());
  return res;
}

function buildSkeleton(theme, size, attached, state) {
  const root = document.getElementById("widget-root");
  const world = WORLDS[theme];
  const wData = {
    timeStr: fmtClock(state.live.estimate),
    staminaPct: state.live.stamina.stamina_pct,
    task: state.live.coarse_task,
    domDim: state.live.stamina.dominant_dim,
    paused: state.live.paused,
    resting: Boolean(state.live.rest),
  };

  st.pomDial = null;
  root.innerHTML = `
    <div class="widget-stage ${state.live.paused ? "paused" : ""}" id="widget-stage" style="width:${Math.max(Math.round(316 * SCALES[size]), attached.length ? 320 : 0)}px">
      <div class="widget-hover-bar ${st.pickerOpen ? "is-open" : ""}" id="w-hover-bar">
        <button type="button" class="wh-btn" data-hact="toggle_picker" title="挂载信息到摆件">+</button>
        <button type="button" class="wh-btn" data-hact="cycle_size" title="切换大小">${size === 0 ? "中" : size === 1 ? "大" : "小"}</button>
        <button type="button" class="wh-btn" data-hact="open_main" title="打开主界面">⌂</button>
        <button type="button" class="wh-btn" data-hact="hide" title="隐藏摆件">×</button>
      </div>

      <div class="widget-picker-pop ${st.pickerOpen ? "" : "hidden"}" id="w-picker-pop">
        <div style="font-size:11.5px;font-weight:700;color:var(--muted);">挂到摆件上的信息</div>
        <div class="chip-row" style="flex-direction:column;gap:5px;">
          ${ATTACH_KEYS.map((k) => {
            const on = attached.includes(k);
            return `<button type="button" class="chip-toggle ${on ? "on" : ""}" style="width:100%;justify-content:space-between;" data-att-toggle="${k}">
              <span>${ATTACH_LABELS[k]}</span><span>${on ? "✓" : "+"}</span>
            </button>`;
          }).join("")}
        </div>
      </div>

      <div id="w-sculpt-wrap" style="width:${Math.round(316 * SCALES[size])}px;">
        ${renderSculpturalWidget(theme, wData)}
      </div>

      <div class="widget-attachments ${world.attachClass}" id="w-attachments">
        ${attached
          .map(
            (k) => `
          <div class="attach-card" data-att-card="${k}">
            <div class="att-head">
              <span>${ATTACH_LABELS[k]}</span>
              <button type="button" class="todo-act" data-att-remove="${k}" title="移出摆件">×</button>
            </div>
            <div data-att-body="${k}"></div>
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;

  // Mount interactive sub-widgets ONCE inside their organic world cards!
  if (attached.includes("pomodoro")) {
    const body = root.querySelector('[data-att-body="pomodoro"]');
    body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-around;gap:8px;">
        <div id="w-pom-dial"></div>
        <div style="display:flex;flex-direction:column;gap:7px;">
          <button type="button" class="btn-primary" data-wmod="pom_toggle" style="padding:7px 14px;font-size:12px;">开始</button>
          <button type="button" class="btn-ghost" data-wmod="pom_reset" style="padding:6px 12px;font-size:12px;">重置</button>
          <div style="font-size:11px;opacity:0.75;text-align:center;" id="w-pom-rounds">今日 0 轮</div>
        </div>
      </div>`;
    st.pomDial = mountPomodoroDial(body.querySelector("#w-pom-dial"), {
      compact: true,
      onSetMinutes: (mins) => dispatch("desk_pom_set", { minutes: mins }),
    });
  }

  if (attached.includes("todo")) {
    const body = root.querySelector('[data-att-body="todo"]');
    body.innerHTML = `
      <div class="todo-input-row" style="margin-bottom:6px;">
        <input type="text" class="field-input" id="w-todo-inp" placeholder="添一条待办..." style="padding:5px 8px;font-size:12px;" />
        <button type="button" class="btn-ghost" data-wmod="todo_add" style="padding:5px 9px;font-size:12px;">+</button>
      </div>
      <div id="w-todo-items" style="display:flex;flex-direction:column;gap:4px;max-height:84px;overflow-y:auto;"></div>`;
  }

  if (attached.includes("note")) {
    const body = root.querySelector('[data-att-body="note"]');
    body.innerHTML = `<textarea class="quick-note" id="w-note" style="min-height:52px;padding:6px 8px;font-size:12px;" placeholder="随手记点什么..."></textarea>`;
    const area = body.querySelector("#w-note");
    area.addEventListener("input", () => {
      st.noteDirty = true;
      clearTimeout(st.noteTimer);
      st.noteTimer = setTimeout(async () => {
        await dispatch("desk_note_save", { text: area.value });
        st.noteDirty = false;
      }, 550);
    });
  }
}

function patchInPlace(state, theme, attached) {
  const desk = state.desk;
  const live = state.live;

  // 1. Patch sculptural SVG in-place (ZERO innerHTML reset -> silky nonstop vinyl spin!)
  document.getElementById("widget-stage")?.classList.toggle("paused", live.paused);
  patchSculpturalWidget(document.querySelector("#w-sculpt-wrap svg"), theme, {
    timeStr: fmtClock(live.estimate),
    staminaPct: live.stamina.stamina_pct,
    task: live.coarse_task,
    domDim: live.stamina.dominant_dim,
    paused: live.paused,
    resting: Boolean(live.rest),
  });

  // 2. Patch picker popover visibility & active chips
  document.getElementById("w-hover-bar")?.classList.toggle("is-open", st.pickerOpen);
  document.getElementById("w-picker-pop")?.classList.toggle("hidden", !st.pickerOpen);
  document.querySelectorAll("[data-att-toggle]").forEach((b) => {
    const on = attached.includes(b.dataset.attToggle);
    b.classList.toggle("on", on);
    b.lastElementChild.textContent = on ? "✓" : "+";
  });

  // 3. Patch attached Pomodoro
  if (attached.includes("pomodoro") && st.pomDial) {
    st.pomDial.update({ theme, minutes: desk.minutes, left: desk.left, running: desk.running });
    const tBtn = document.querySelector('[data-wmod="pom_toggle"]');
    if (tBtn) tBtn.textContent = desk.running ? "暂停" : "开始";
    const rLbl = document.getElementById("w-pom-rounds");
    if (rLbl) rLbl.textContent = `今日 ${desk.rounds || 0} 轮`;
    if (desk.running && desk.left > 0 && desk.left <= 5 && desk.left !== st.lastPomTick) {
      st.lastPomTick = desk.left;
      playApproachingEnd(theme, desk.left);
    } else if (!desk.running || desk.left > 5) {
      st.lastPomTick = -1;
    }
  }

  // 4. Patch attached Todo list
  if (attached.includes("todo")) {
    const box = document.getElementById("w-todo-items");
    if (box) {
      const items = desk.tasks || [];
      box.innerHTML = items.length
        ? items
            .map(
              (t, i) => `
            <div class="todo-item ${t.done ? "is-done" : ""}" style="padding:4px 7px;font-size:12px;" data-wtidx="${i}">
              <button type="button" class="todo-check" data-wmod="todo_toggle" style="width:15px;height:15px;font-size:10px;">${t.done ? "✓" : ""}</button>
              <span class="todo-text">${esc(t.text)}</span>
            </div>`
            )
            .join("")
        : `<div class="scene-sub">暂无待办</div>`;
    }
  }

  // 5. Patch attached Note
  if (attached.includes("note")) {
    const area = document.getElementById("w-note");
    if (area && !st.noteDirty && document.activeElement !== area && area.value !== (desk.note || "")) {
      area.value = desk.note || "";
    }
  }

  // 6. Patch attached live Monitoring Charts
  if (attached.includes("charts")) {
    const body = document.querySelector('[data-att-body="charts"]');
    if (body) {
      const vals = state.signals?.values || [null, null, null, null];
      // The pier cards are dark even though that theme is light, so lift its colours.
      const cols = sparkColors(theme).map((c) => (theme === 0 ? `color-mix(in srgb, ${c} 58%, white)` : c));
      const pct = (v) => (v == null ? "—" : `${Math.round(v * 100)}%`);
      const colsData = [
        ["输入", live.level_label || "适中"],
        ["亮区", pct(vals[1])],
        ["文字", pct(vals[2])],
        ["变化", pct(vals[3])],
      ];
      body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;">
        ${colsData
          .map(
            ([lb, vl], i) => `<div style="background:rgba(128,128,128,0.12);border-radius:8px;padding:5px 5px 2px;">
              <div style="font-size:10px;opacity:0.78;">${lb}</div>
              <div style="font-size:12.5px;font-weight:700;font-family:var(--font-num);">${esc(vl)}</div>
              ${miniSpark(state.signals?.history, i, cols[i])}
            </div>`
          )
          .join("")}
      </div>`;
    }
  }
}

function wireEvents() {
  const root = document.getElementById("widget-root");

  // Only start native window drag on non-interactive sculptural surfaces!
  root.addEventListener("mousedown", (ev) => {
    if (ev.button !== 0) return;
    if (ev.target.closest("button, input, textarea, [data-wact], .pom-svg, .widget-picker-pop, .attach-card")) {
      return;
    }
    if (st.inTauri) tauriCall("widget_start_drag");
  });

  root.addEventListener("click", async (ev) => {
    const theme = st.state?.desk?.theme ?? 0;

    const hact = ev.target.closest("[data-hact]");
    if (hact) {
      const a = hact.dataset.hact;
      if (a === "toggle_picker") {
        st.pickerOpen = !st.pickerOpen;
        playSnap(theme);
        if (st.state) render(st.state);
      } else if (a === "cycle_size") {
        const next = ((st.state?.desk?.size ?? 1) + 1) % 3;
        playSnap(theme);
        await dispatch("desk_widget_config", { size: next });
      } else if (a === "open_main") {
        if (st.inTauri) tauriCall("open_main");
      } else if (a === "hide") {
        if (st.inTauri) tauriCall("toggle_widget", { open: false });
        await dispatch("desk_widget_config", { widget_open: false });
      }
      return;
    }

    const attToggle = ev.target.closest("[data-att-toggle]");
    if (attToggle) {
      const k = attToggle.dataset.attToggle;
      const cur = getAttachedKeys(st.state?.desk || {});
      const idx = cur.indexOf(k);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(k);
      playSnap(theme);
      await dispatch("desk_widget_config", { widget_modules: cur });
      return;
    }

    const attRem = ev.target.closest("[data-att-remove]");
    if (attRem) {
      const cur = getAttachedKeys(st.state?.desk || {}).filter((k) => k !== attRem.dataset.attRemove);
      playSnap(theme);
      await dispatch("desk_widget_config", { widget_modules: cur });
      return;
    }

    const wact = ev.target.closest("[data-wact]");
    if (wact) {
      const a = wact.dataset.wact;
      const prop = ["lantern", "burner", "lighthouse", "tonearm"][theme % 4];
      if (a === "toggle_pause") {
        playPropSound(theme, prop);
        await dispatch("toggle_pause");
      } else if (a === "start_rest") {
        playCueMelody(st.state?.config, "start");
        await dispatch("start_rest");
        if (st.inTauri) tauriCall("open_main");
      }
      return;
    }

    const wmod = ev.target.closest("[data-wmod]");
    if (wmod) {
      const a = wmod.dataset.wmod;
      if (a === "pom_toggle") {
        playSnap(theme);
        await dispatch("desk_pom_toggle");
      } else if (a === "pom_reset") {
        playSnap(theme);
        await dispatch("desk_pom_reset");
      } else if (a === "todo_add") {
        const inp = document.getElementById("w-todo-inp");
        const txt = inp?.value.trim();
        if (txt) {
          inp.value = "";
          playSnap(theme);
          await dispatch("desk_task_add", { text: txt });
        }
      } else if (a === "todo_toggle") {
        const row = ev.target.closest("[data-wtidx]");
        if (row) {
          playTodoCheck(theme, true);
          await dispatch("desk_task_toggle", { index: Number(row.dataset.wtidx) });
        }
      }
    }
  });

  root.addEventListener("keydown", async (ev) => {
    if (ev.key === "Enter" && ev.target.id === "w-todo-inp") {
      const txt = ev.target.value.trim();
      if (txt) {
        ev.target.value = "";
        playSnap(st.state?.desk?.theme ?? 0);
        await dispatch("desk_task_add", { text: txt });
      }
    }
  });
}

function render(state) {
  if (!state) return;
  st.state = state;
  const theme = state.desk.theme % 4;
  const size = state.desk.size % 3;
  const attached = getAttachedKeys(state.desk);

  document.body.dataset.theme = String(theme);
  setAudioEnabled(state.desk.sound !== false);
  document.body.classList.toggle("no-motion", state.config?.motion === false);

  const sig = `${theme}|${size}|${attached.join(",")}`;
  if (sig !== st.mountedAttachSig) {
    st.mountedAttachSig = sig;
    st.mountedTheme = theme;
    buildSkeleton(theme, size, attached, state);
  }
  patchInPlace(state, theme, attached);
  syncWindowSize();
}

async function boot() {
  wireEvents();
  st.inTauri = await isTauri();
  await initBridge();

  const params = new URLSearchParams(window.location.search);
  let state = await fetchState();
  if (params.has("theme")) {
    const res = await performAction("desk_set_theme", { theme: Number(params.get("theme")) % 4 });
    if (res?.state) state = res.state;
  }
  if (params.has("size")) {
    const res = await performAction("desk_widget_config", { size: Number(params.get("size")) % 3 });
    if (res?.state) state = res.state;
  }
  if (params.has("attach")) {
    const list = params.get("attach").split(",").filter(Boolean);
    const res = await performAction("desk_widget_config", { widget_modules: list });
    if (res?.state) state = res.state;
  }
  render(state);
  window.addEventListener("resize", syncWindowSize);

  setInterval(async () => {
    render(await fetchState());
  }, 1000);
}

boot();
