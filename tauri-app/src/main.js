/**
 * Main Workspace Controller for Adaptive Eye Care (Tauri 2).
 * Clean human copy, frameless custom draggable titlebar, fullscreen responsive layout,
 * theme picker tucked cleanly inside Settings, Pomodoro & Todo/Note side-by-side,
 * and drag-or-click organic desktop widget customization.
 */
import { initBridge, fetchState, fetchOpenApps, performAction, tauriCall, isTauri } from "./api.js";
import {
  setAudioEnabled,
  playThemeWarp,
  playPropSound,
  playTodoCheck,
  playApproachingEnd,
  playCueMelody,
  playSnap,
} from "./audio.js";
import { mountPomodoroDial } from "./pomodoro.js";
import { WORLDS, renderHeroWorld, renderOrnament } from "./worlds.js";
import { renderSculpturalWidget, patchSculpturalWidget } from "./widgets.js";
import { loadColor, sparkColors, taskColor } from "./palette.js";
import { mountAmbient } from "./ambient.js";

const TASK_CHOICES = ["编程编辑", "阅读", "视频", "游戏", "其他"];
const ATTACH_OPTIONS = [
  { key: "pomodoro", label: "番茄钟" },
  { key: "todo", label: "待办" },
  { key: "note", label: "随手记" },
  { key: "charts", label: "监测曲线" },
];

const PLAIN_DOM = {
  near: "小字阅读",
  glare: "画面偏亮",
  dynamic: "画面变化",
  interaction: "持续操作",
  cumulative: "连续用眼",
};

const PLAIN_TRIGGER = {
  post_game: "游戏结束后",
  video_pause: "视频暂停时",
  code_pause: "停下输入时",
  window_switch: "切换窗口时",
  threshold: "计时到点",
  work_pause: "操作停顿",
  exit_immersive: "退出全屏时",
};

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Replace markup only when it changed, so scroll position, hover and animations survive the 1 s refresh. */
const htmlCache = new WeakMap();
function setHTML(el, html) {
  if (htmlCache.get(el) === html) return false;
  htmlCache.set(el, html);
  const scroll = [...el.querySelectorAll("[data-keep-scroll]")].map((n) => n.scrollTop);
  el.innerHTML = html;
  el.querySelectorAll("[data-keep-scroll]").forEach((n, i) => (n.scrollTop = scroll[i] || 0));
  return true;
}

/** Replay an entry animation by toggling its class. */
function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function fmtClock(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function fmtDur(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (s >= 3600) return `${Math.floor(s / 3600)} 小时 ${Math.floor((s % 3600) / 60)} 分`;
  if (s >= 60) return `${Math.floor(s / 60)} 分 ${s % 60} 秒`;
  return `${s} 秒`;
}

function taskIcon(task) {
  return { "编程编辑": "</>", "阅读": "Aa", "视频": "▶", "游戏": "◈", "其他": "◎" }[task] || "◎";
}

function activityIcon(name) {
  if (name.includes("闭眼") || name.includes("眨眼")) return "☾";
  if (name.includes("走动") || name.includes("肩颈")) return "↗";
  return "◎";
}

function renderSparkSVG(history, idx, color, theme) {
  const pts = (history || []).map((row) => (Array.isArray(row) ? row[idx] : null));
  const W = 120;
  const H = 26;
  if (!pts.length || pts.every((v) => v == null)) {
    return `<svg class="metric-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" y1="${H - 5}" x2="${W}" y2="${H - 5}" stroke="${color}" stroke-opacity="0.24" stroke-dasharray="3 3" stroke-width="1.2"/></svg>`;
  }
  const clean = pts.map((v) => (v == null ? 0 : Math.max(0, Math.min(1.15, Number(v)))));
  const n = clean.length;
  if (idx === 0 || theme === 3) {
    const bw = W / Math.max(1, n);
    const bars = clean
      .map((v, i) => {
        const bh = Math.max(2, Math.min(H - 2, v * (H - 3)));
        return `<rect x="${(i * bw).toFixed(1)}" y="${(H - bh).toFixed(1)}" width="${Math.max(1.1, bw - 0.8).toFixed(1)}" height="${bh.toFixed(1)}" rx="0.8" fill="${color}" fill-opacity="${(0.35 + Math.min(0.6, v * 0.6)).toFixed(2)}"/>`;
      })
      .join("");
    return `<svg class="metric-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${bars}</svg>`;
  }
  const step = W / Math.max(1, n - 1);
  const coords = clean.map((v, i) => `${(i * step).toFixed(1)},${(H - 2 - Math.min(1, v) * (H - 6)).toFixed(1)}`);
  const poly = coords.join(" ");
  return `<svg class="metric-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <polygon points="0,${H} ${poly} ${W},${H}" fill="${color}" fill-opacity="0.16"/>
    <polyline points="${poly}" fill="none" stroke="${color}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;
}

const ui = {
  view: "main",
  state: null,
  apps: [],
  breakSuggestBanner: false,
  restedPopover: false,
  focusPopover: false,
  recapMode: "daily",
  tlScope: "round",
  selectedTlId: null,
  profileRange: 7,
  profileMetric: "load",
  lastHeroKey: "",
  widgetPrevTheme: -1,
  lastToastId: 0,
  lastCueKey: "",
  lastRestTick: -1,
  lastPomTick: -1,
  popTodo: -1,
  theme: -1,
  noteDirty: false,
  noteSaveTimer: null,
  pomDial: null,
  settingsSavedMsg: "",
  inTauri: false,
};

async function dispatch(action, payload = {}) {
  const res = await performAction(action, payload);
  if (res && res.state) applyState(res.state);
  else applyState(await fetchState());
  return res;
}

function buildShell() {
  const root = document.getElementById("app-root");
  root.innerHTML = `
    <div class="ambient" id="ambient" aria-hidden="true"></div>
    <header class="topbar" id="titlebar">
      <div class="brand">
        <div class="brand-badge" id="brand-badge">◎</div>
        <span>歇一会</span>
      </div>

      <nav class="nav-center" aria-label="主导航">
        <button class="nav-tab active" data-nav="main">主页</button>
        <button class="nav-tab" data-nav="analytics">统计与时间线</button>
        <button class="nav-tab" data-nav="settings">设置</button>
      </nav>

      <div class="topbar-right">
        <button class="pill-btn accent-soft" id="btn-launch-widget">桌面摆件</button>
        <button class="pill-btn" id="btn-sound-toggle" title="交互音效">🔊</button>
        <div class="win-controls" id="win-controls">
          <button class="win-btn" data-win="min" title="最小化">─</button>
          <button class="win-btn" data-win="max" title="最大化 / 还原">□</button>
          <button class="win-btn close" data-win="close" title="隐藏到托盘">×</button>
        </div>
      </div>
    </header>

    <div class="view-scroll">
      <!-- VIEW 1: MAIN WORKSPACE -->
      <main id="view-main" class="workspace-grid">
        <section class="surface" id="main-card">
          <div id="rest-sanctuary" class="rest-sanctuary hidden"></div>

          <div id="work-surface">
            <div class="hero-map" id="hero-map">
              <div class="hero-art" id="hero-art"></div>
              <div class="hero-scrim"></div>
              <div class="hero-overlay">
                <div class="hero-top">
                  <div>
                    <div class="hero-kicker" id="hero-kicker">距离下次休息</div>
                    <div class="hero-digits" id="hero-digits">16:05</div>
                    <div class="hero-sub">
                      <span id="hero-mode-tag">自适应计时</span>
                      <span class="focus-task-tag hidden" id="hero-focus-task"></span>
                    </div>
                  </div>
                  <div class="hero-actions">
                    <button class="glass-btn icon-only" id="btn-pause" title="暂停 / 继续">❚❚</button>
                    <div class="menu-wrap">
                      <button class="glass-btn" id="btn-focus">临时专注</button>
                      <div class="popover hidden" id="focus-popover" style="top:calc(100% + 8px);bottom:auto;">
                        <button data-focus-min="15">15 分钟内不提醒</button>
                        <button data-focus-min="30">30 分钟内不提醒</button>
                        <button data-focus-min="60">60 分钟内不提醒</button>
                        <button data-focus-min="0">取消临时专注</button>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="hero-rail-wrap">
                  <div class="hero-rail-track">
                    <div class="hero-rail-fill" id="hero-rail-fill" style="width:45%">
                      <span class="hero-rail-thumb"></span>
                    </div>
                    <div class="hero-rail-debt hidden" id="hero-rail-debt"></div>
                  </div>
                  <div class="hero-rail-meta">
                    <span id="hero-elapsed">已用 13:55</span>
                    <span id="hero-target">目标 30:00</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="card-body">
              <div class="scene-row">
                <div class="scene-left">
                  <div class="scene-tile" id="scene-tile">&lt;/&gt;</div>
                  <div>
                    <div class="scene-title" id="scene-title">编程编辑</div>
                    <div class="scene-sub" id="scene-sub">根据当前应用与输入估算</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button class="btn-ghost" id="btn-toggle-capture" style="padding:5px 10px;font-size:12px;">屏幕采样</button>
                  <button class="btn-ghost" id="btn-toggle-charts" style="padding:5px 10px;font-size:12px;">收起曲线</button>
                </div>
              </div>

              <div class="signals-grid" id="signals-grid">
                <div class="metric-box"><div class="metric-lbl">输入强度</div><div class="metric-val" id="m-val-0">适中</div><div id="m-spark-0"></div></div>
                <div class="metric-box"><div class="metric-lbl">屏幕亮区</div><div class="metric-val" id="m-val-1">34%</div><div id="m-spark-1"></div></div>
                <div class="metric-box"><div class="metric-lbl">文字密集度</div><div class="metric-val" id="m-val-2">54%</div><div id="m-spark-2"></div></div>
                <div class="metric-box"><div class="metric-lbl">画面变化</div><div class="metric-val" id="m-val-3">8%</div><div id="m-spark-3"></div></div>
              </div>

              <div>
                <div class="stamina-head">
                  <div class="stamina-title">
                    <span>用眼状态</span>
                    <span class="dom-pill" id="dom-pill">主要来源：小字阅读</span>
                  </div>
                  <span class="stamina-note" id="stamina-note">剩余精力 45%</span>
                </div>
                <div class="stamina-bar-wrap">
                  <div class="stamina-fill" id="stamina-fill" style="width:45%"></div>
                  <div class="stamina-debt-zone hidden" id="stamina-debt-zone"></div>
                </div>
                <div class="load-strip" id="load-strip"></div>
                <div class="load-legend" id="load-legend"></div>
              </div>

              <div class="reason-box" id="reason-box"></div>
              <div class="debt-banner hidden" id="debt-banner"></div>
              <div class="stats-strip" id="stats-strip"></div>
            </div>

            <div id="inline-return-banner" class="inline-banner hidden"></div>
            <div id="inline-feeling-banner" class="inline-banner hidden"></div>
            <div id="inline-todo-break-banner" class="inline-banner hidden"></div>

            <footer class="card-footer">
              <div class="footer-ornament" id="footer-ornament"></div>
              <div class="proposal-left">
                <div class="scene-tile" id="proposal-icon" style="width:38px;height:38px;">◎</div>
                <div>
                  <div class="scene-sub">建议休息</div>
                  <div class="proposal-name" id="proposal-name">室内远眺 · 70 秒</div>
                </div>
              </div>
              <div class="footer-btns">
                <button class="btn-ghost" id="btn-replace-act">换一个</button>
                <div class="menu-wrap">
                  <button class="btn-ghost" id="btn-mark-rested">刚休息过 ▾</button>
                  <div class="popover hidden" id="rested-popover">
                    <button data-rested-s="30">离开约 30 秒</button>
                    <button data-rested-s="60">休息约 1 分钟</button>
                    <button data-rested-s="120">休息约 2 分钟</button>
                    <button data-rested-s="180">走动约 3 分钟</button>
                    <button data-rested-s="300">休息 5 分钟以上</button>
                  </div>
                </div>
                <button class="btn-primary" id="btn-start-rest">开始休息</button>
              </div>
            </footer>
          </div>
        </section>

        <!-- RIGHT SIDE: Pomodoro (left) + Todo & Note (right) side-by-side, Widget Studio below -->
        <aside class="desk-column">
          <div class="desk-top-split">
            <section class="desk-card">
              <div class="desk-head">
                <h3>番茄钟</h3>
                <small id="desk-rounds">今日 0 轮</small>
              </div>
              <div class="pom-layout">
                <div id="pom-dial-container"></div>
                <div class="pom-controls">
                  <button class="btn-primary" id="btn-pom-toggle" style="padding:7px 16px;font-size:12.5px;">开始</button>
                  <button class="btn-ghost" id="btn-pom-reset">重置</button>
                </div>
              </div>
            </section>

            <section class="desk-card">
              <div class="desk-head">
                <h3>待办</h3>
                <small id="todo-count">0 / 0</small>
              </div>
              <div class="todo-input-row">
                <input type="text" class="field-input" id="todo-input" placeholder="记一件事，回车添加..." maxlength="80" />
                <button class="btn-ghost" id="btn-todo-add">添加</button>
              </div>
              <div class="todo-list" id="todo-list"></div>

              <div class="desk-head" style="margin-top:10px;margin-bottom:6px;">
                <h3 style="font-size:13.5px;">随手记</h3>
                <small id="note-status">仅存本机</small>
              </div>
              <textarea class="quick-note" id="quick-note" placeholder="临时备忘，自动保存在本地..."></textarea>
            </section>
          </div>

          <!-- Compact Interactive Desktop Widget Card (Drag or Click modules onto the widget!) -->
          <section class="desk-card widget-studio-card">
            <div class="desk-head" style="margin-bottom:8px;">
              <h3>桌面摆件</h3>
              <small id="widget-attach-hint">拖进左侧预览或点击，直接挂到摆件上</small>
            </div>
            <div class="widget-studio-row">
              <div class="widget-preview-stage" id="widget-preview-stage" title="将右侧标签拖到这里，直接挂载到桌面摆件"></div>
              <div class="widget-studio-controls">
                <div class="chip-row" id="widget-attach-chips">
                  ${ATTACH_OPTIONS.map(
                    (o) => `<button class="chip-toggle" draggable="true" data-attach-chip="${o.key}">+ ${o.label}</button>`
                  ).join("")}
                </div>
                <div style="display:flex;gap:8px;align-items:center;">
                  <div class="seg-picker" id="widget-size-picker">
                    <button data-wsize="0">小</button>
                    <button data-wsize="1" class="active">标准</button>
                    <button data-wsize="2">大</button>
                  </div>
                  <button class="btn-primary" id="btn-open-widget-desk" style="flex:1;padding:7px 14px;font-size:12.5px;">显示桌面摆件</button>
                </div>
              </div>
            </div>
          </section>
        </aside>

        <!-- Shown only where a large window leaves room for them -->
        <section class="desk-card insight insight-hours" data-insight="hours"></section>
        <section class="desk-card insight insight-timeline" data-insight="timeline"></section>
        <section class="desk-card insight insight-recap" data-insight="habits"></section>
      </main>

      <!-- VIEW 2: ANALYTICS & TIMELINE -->
      <section id="view-analytics" class="hidden"></section>

      <!-- VIEW 3: SETTINGS (INCLUDING 4-THEME GALLERY) -->
      <section id="view-settings" class="hidden"></section>
    </div>
  `;

  ui.pomDial = mountPomodoroDial(document.getElementById("pom-dial-container"), {
    onSetMinutes: (mins) => dispatch("desk_pom_set", { minutes: mins }),
  });

  wireStaticEvents();
}

function wireStaticEvents() {
  // Custom Frameless Titlebar Drag & Double-Click Maximize
  const bar = document.getElementById("titlebar");
  bar.addEventListener("mousedown", (ev) => {
    if (ev.button !== 0 || ev.target.closest("button")) return;
    if (ui.inTauri) tauriCall("win_start_drag");
  });
  bar.addEventListener("dblclick", (ev) => {
    if (ev.target.closest("button")) return;
    if (ui.inTauri) tauriCall("win_toggle_maximize");
  });
  document.getElementById("win-controls").addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-win]");
    if (!btn || !ui.inTauri) return;
    const act = btn.dataset.win;
    if (act === "min") tauriCall("win_minimize");
    else if (act === "max") tauriCall("win_toggle_maximize");
    else if (act === "close") tauriCall("win_close");
  });

  // Navigation tabs
  document.querySelector(".nav-center").addEventListener("click", async (ev) => {
    const nav = ev.target.closest("[data-nav]");
    if (!nav) return;
    ui.view = nav.dataset.nav;
    document.querySelectorAll("[data-nav]").forEach((b) => b.classList.toggle("active", b.dataset.nav === ui.view));
    document.getElementById("view-main").classList.toggle("hidden", ui.view !== "main");
    document.getElementById("view-analytics").classList.toggle("hidden", ui.view !== "analytics");
    document.getElementById("view-settings").classList.toggle("hidden", ui.view !== "settings");
    replay(document.getElementById(`view-${ui.view}`), "view-enter");
    if (ui.view === "analytics" && ui.state) renderAnalyticsView(ui.state);
    if (ui.view !== "settings") growBars(true);
    if (ui.view === "settings" && ui.state) {
      ui.apps = await fetchOpenApps();
      renderSettingsView(ui.state);
    }
  });

  document.getElementById("btn-launch-widget").addEventListener("click", openWidgetWindow);
  document.getElementById("btn-sound-toggle").addEventListener("click", async () => {
    const res = await dispatch("desk_sound_toggle");
    const on = res?.sound ?? ui.state?.desk?.sound ?? true;
    setAudioEnabled(on);
    if (on) playSnap(ui.state?.desk?.theme || 0);
  });

  // Only functional Hero prop: clicking vinyl tonearm pauses/resumes
  document.getElementById("hero-art").addEventListener("click", async (ev) => {
    const propEl = ev.target.closest("[data-prop='tonearm']");
    if (!propEl || !ui.state) return;
    playPropSound(3, "tonearm");
    await dispatch("toggle_pause");
  });

  document.getElementById("btn-pause").addEventListener("click", () => {
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("toggle_pause");
  });

  document.getElementById("btn-focus").addEventListener("click", (ev) => {
    ev.stopPropagation();
    ui.focusPopover = !ui.focusPopover;
    ui.restedPopover = false;
    document.getElementById("focus-popover").classList.toggle("hidden", !ui.focusPopover);
    document.getElementById("rested-popover").classList.add("hidden");
  });
  document.getElementById("focus-popover").addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-focus-min]");
    if (!btn) return;
    ui.focusPopover = false;
    document.getElementById("focus-popover").classList.add("hidden");
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("set_focus", { minutes: Number(btn.dataset.focusMin) });
  });

  document.getElementById("btn-toggle-capture").addEventListener("click", () => dispatch("toggle_capture"));
  document.getElementById("btn-toggle-charts").addEventListener("click", () => {
    const cur = ui.state?.desk?.show_charts ?? true;
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("desk_widget_config", { show_charts: !cur });
  });

  document.getElementById("btn-replace-act").addEventListener("click", () => {
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("replace_activity");
  });
  document.getElementById("btn-start-rest").addEventListener("click", () => {
    playCueMelody(ui.state?.config, "start");
    dispatch("start_rest");
  });
  document.getElementById("btn-mark-rested").addEventListener("click", (ev) => {
    ev.stopPropagation();
    ui.restedPopover = !ui.restedPopover;
    ui.focusPopover = false;
    document.getElementById("rested-popover").classList.toggle("hidden", !ui.restedPopover);
    document.getElementById("focus-popover").classList.add("hidden");
  });
  document.getElementById("rested-popover").addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-rested-s]");
    if (!btn) return;
    ui.restedPopover = false;
    document.getElementById("rested-popover").classList.add("hidden");
    playTodoCheck(ui.state?.desk?.theme || 0, true);
    dispatch("mark_rested", { seconds: Number(btn.dataset.restedS) });
  });

  document.addEventListener("click", () => {
    if (ui.focusPopover) {
      ui.focusPopover = false;
      document.getElementById("focus-popover")?.classList.add("hidden");
    }
    if (ui.restedPopover) {
      ui.restedPopover = false;
      document.getElementById("rested-popover")?.classList.add("hidden");
    }
  });

  document.getElementById("btn-pom-toggle").addEventListener("click", () => {
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("desk_pom_toggle");
  });
  document.getElementById("btn-pom-reset").addEventListener("click", () => {
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("desk_pom_reset");
  });

  // Todo list
  const todoInput = document.getElementById("todo-input");
  const submitTodo = () => {
    const txt = todoInput.value.trim();
    if (!txt) return;
    todoInput.value = "";
    playSnap(ui.state?.desk?.theme || 0);
    ui.popTodo = (ui.state?.desk?.tasks || []).length;
    dispatch("desk_task_add", { text: txt });
  };
  document.getElementById("btn-todo-add").addEventListener("click", submitTodo);
  todoInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") submitTodo();
  });

  document.getElementById("view-main").addEventListener("click", onInsightClick);
  document.getElementById("view-analytics").addEventListener("click", onInsightClick);

  document.getElementById("todo-list").addEventListener("click", async (ev) => {
    const row = ev.target.closest("[data-tidx]");
    if (!row) return;
    const idx = Number(row.dataset.tidx);
    if (ev.target.closest("[data-tact='toggle']")) {
      const wasDone = ui.state?.desk?.tasks?.[idx]?.done;
      playTodoCheck(ui.state?.desk?.theme || 0, !wasDone);
      ui.popTodo = idx;
      const res = await dispatch("desk_task_toggle", { index: idx });
      if (res?.suggest_break) {
        ui.breakSuggestBanner = true;
        updateBanners(ui.state);
      }
    } else if (ev.target.closest("[data-tact='focus']")) {
      playSnap(ui.state?.desk?.theme || 0);
      await dispatch("desk_task_focus", { index: idx });
    } else if (ev.target.closest("[data-tact='delete']")) {
      await dispatch("desk_task_delete", { index: idx });
    }
  });

  // Quick Note
  const noteEl = document.getElementById("quick-note");
  noteEl.addEventListener("input", () => {
    ui.noteDirty = true;
    document.getElementById("note-status").textContent = "保存中...";
    clearTimeout(ui.noteSaveTimer);
    ui.noteSaveTimer = setTimeout(async () => {
      await dispatch("desk_note_save", { text: noteEl.value });
      ui.noteDirty = false;
      const st = document.getElementById("note-status");
      if (st) st.textContent = "已保存";
    }, 550);
  });

  // Drag OR Click info chips directly onto the Desktop Widget preview!
  const toggleWidgetAttach = async (key) => {
    const cur = (ui.state?.desk?.widget_modules || []).filter((k) => ["pomodoro", "todo", "note", "charts"].includes(k));
    const idx = cur.indexOf(key);
    if (idx >= 0) cur.splice(idx, 1);
    else cur.push(key);
    playSnap(ui.state?.desk?.theme || 0);
    await dispatch("desk_widget_config", { widget_modules: cur });
  };

  document.getElementById("widget-attach-chips").addEventListener("click", (ev) => {
    const chip = ev.target.closest("[data-attach-chip]");
    if (chip) toggleWidgetAttach(chip.dataset.attachChip);
  });
  document.getElementById("widget-attach-chips").addEventListener("dragstart", (ev) => {
    const chip = ev.target.closest("[data-attach-chip]");
    if (chip) ev.dataTransfer.setData("text/plain", chip.dataset.attachChip);
  });
  const dropStage = document.getElementById("widget-preview-stage");
  dropStage.addEventListener("dragover", (ev) => {
    ev.preventDefault();
    dropStage.classList.add("drop-active");
  });
  dropStage.addEventListener("dragleave", () => dropStage.classList.remove("drop-active"));
  dropStage.addEventListener("drop", async (ev) => {
    ev.preventDefault();
    dropStage.classList.remove("drop-active");
    const key = ev.dataTransfer.getData("text/plain");
    if (["pomodoro", "todo", "note", "charts"].includes(key)) {
      const cur = (ui.state?.desk?.widget_modules || []).filter((k) => ["pomodoro", "todo", "note", "charts"].includes(k));
      if (!cur.includes(key)) {
        cur.push(key);
        playSnap(ui.state?.desk?.theme || 0);
        await dispatch("desk_widget_config", { widget_modules: cur });
      }
    }
  });

  document.getElementById("widget-size-picker").addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-wsize]");
    if (!btn) return;
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("desk_widget_config", { size: Number(btn.dataset.wsize) });
  });
  document.getElementById("btn-open-widget-desk").addEventListener("click", openWidgetWindow);

  // Rest & Inline Banners
  document.getElementById("rest-sanctuary").addEventListener("click", (ev) => {
    if (ev.target.closest("[data-ract='complete']")) {
      playTodoCheck(ui.state?.desk?.theme || 0, true);
      dispatch("complete_rest");
    } else if (ev.target.closest("[data-ract='interrupt']")) {
      dispatch("interrupt_rest");
    }
  });
  document.getElementById("inline-return-banner").addEventListener("click", (ev) => {
    if (ev.target.closest("[data-ret='yes']")) {
      playTodoCheck(ui.state?.desk?.theme || 0, true);
      dispatch("confirm_return", { rested: true });
    } else if (ev.target.closest("[data-ret='no']")) {
      dispatch("confirm_return", { rested: false });
    }
  });
  document.getElementById("inline-feeling-banner").addEventListener("click", (ev) => {
    if (ev.target.closest("[data-feel='better']")) {
      playTodoCheck(ui.state?.desk?.theme || 0, true);
      dispatch("eye_feedback", { tired: false });
    } else if (ev.target.closest("[data-feel='tired']")) {
      dispatch("eye_feedback", { tired: true });
    } else if (ev.target.closest("[data-feel='skip']")) {
      dispatch("eye_feedback", { tired: null });
    }
  });
  document.getElementById("inline-todo-break-banner").addEventListener("click", (ev) => {
    if (ev.target.closest("[data-tb='start']")) {
      ui.breakSuggestBanner = false;
      playCueMelody(ui.state?.config, "start");
      dispatch("start_rest");
    } else if (ev.target.closest("[data-tb='dismiss']")) {
      ui.breakSuggestBanner = false;
      updateBanners(ui.state);
    }
  });
}

async function openWidgetWindow() {
  playSnap(ui.state?.desk?.theme || 0);
  if (ui.inTauri) {
    const open = await tauriCall("toggle_widget");
    await dispatch("desk_widget_config", { widget_open: Boolean(open) });
  } else {
    const theme = ui.state?.desk?.theme ?? 0;
    const size = ui.state?.desk?.size ?? 1;
    window.open(`/widget.html?theme=${theme}&size=${size}`, "_blank", "width=380,height=620");
  }
}

function updateHero(state) {
  const theme = state.desk.theme % 4;
  const live = state.live;
  const st = live.stamina;
  const progress = Math.max(0, Math.min(1, live.load / Math.max(1, live.target)));
  const progressBucket = Math.round(progress * 20);
  const heroKey = `${theme}|${live.paused}|${Boolean(live.rest)}|${live.coarse_task}|${progressBucket}`;

  if (heroKey !== ui.lastHeroKey) {
    ui.lastHeroKey = heroKey;
    document.getElementById("hero-art").innerHTML = renderHeroWorld(theme, {
      progress,
      paused: live.paused,
      resting: Boolean(live.rest),
      task: live.coarse_task,
    });
  }
  document.getElementById("hero-map").classList.toggle("paused", live.paused);
  document.getElementById("hero-kicker").textContent = live.paused
    ? "提醒已暂停"
    : live.focus_left > 0
    ? `临时专注剩余 ${fmtClock(live.focus_left)}`
    : live.idle_paused
    ? "无操作，已暂停计时"
    : "距离下次休息";
  document.getElementById("hero-digits").textContent = fmtClock(live.estimate);
  document.getElementById("hero-mode-tag").textContent = state.config.strategy === "fixed" ? "固定计时" : "自适应计时";

  const tasks = state.desk.tasks || [];
  const activeTask = state.desk.active_task >= 0 ? tasks[state.desk.active_task] : null;
  const tagEl = document.getElementById("hero-focus-task");
  if (activeTask && !activeTask.done) {
    tagEl.textContent = `当前：${activeTask.text}`;
    tagEl.classList.remove("hidden");
  } else {
    tagEl.classList.add("hidden");
  }

  document.getElementById("btn-pause").textContent = live.paused ? "▶" : "❚❚";
  document.getElementById("btn-pause").classList.toggle("active", live.paused);
  document.getElementById("btn-focus").classList.toggle("active", live.focus_left > 0);

  document.getElementById("hero-rail-fill").style.width = `${Math.min(100, Math.round(progress * 100))}%`;
  const debtRatio = Math.max(0, 1 - (st.cap_ratio ?? 1));
  const debtRail = document.getElementById("hero-rail-debt");
  if (debtRatio > 0.01) {
    debtRail.style.width = `${Math.round(debtRatio * 100)}%`;
    debtRail.classList.remove("hidden");
  } else {
    debtRail.classList.add("hidden");
  }
  document.getElementById("hero-elapsed").textContent = `已用 ${fmtClock(live.streak)}`;
  document.getElementById("hero-target").textContent = `目标 ${fmtClock(live.target)}`;
}

function updateMainBody(state) {
  const theme = state.desk.theme % 4;
  const live = state.live;
  const sig = state.signals;
  const st = live.stamina;

  const restBox = document.getElementById("rest-sanctuary");
  const workBox = document.getElementById("work-surface");
  if (live.rest) {
    restBox.classList.remove("hidden");
    workBox.classList.add("hidden");
    restBox.classList.toggle("is-dimmed", Boolean(live.rest.dim_rest));
    const left = live.rest.left;
    if (left > 0 && left <= 5 && left !== ui.lastRestTick) {
      ui.lastRestTick = left;
      playApproachingEnd(theme, left);
    } else if (left > 5) {
      ui.lastRestTick = -1;
    }
    restBox.innerHTML = `
      <div class="rest-orb"><span style="font-size:32px;">${activityIcon(live.rest.activity)}</span></div>
      <div class="rest-clock">${fmtClock(left)}</div>
      <div style="font-size:19px;font-weight:700;">${esc(live.rest.activity)}</div>
      <div style="max-width:420px;opacity:0.84;font-size:13.5px;">${esc(live.rest.guide)}</div>
      <div style="font-size:12px;opacity:0.7;">
        ${live.rest.milestone ? "已达建议休息时长，恢复操作后会自动结束" : `已休息 ${live.rest.elapsed} 秒 / 目标 ${live.rest.target} 秒`}
      </div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn-primary" data-ract="complete">${live.rest.milestone ? "结束休息" : "提前结束"}</button>
        <button class="btn-ghost" data-ract="interrupt">中断</button>
      </div>`;
    return;
  }
  restBox.classList.add("hidden");
  workBox.classList.remove("hidden");
  ui.lastRestTick = -1;

  updateHero(state);

  document.getElementById("scene-tile").textContent = taskIcon(live.coarse_task);
  document.getElementById("scene-title").textContent = sig.scene?.title || live.coarse_task;
  const subParts = [sig.scene?.evidence, sig.scene?.detail].filter(Boolean);
  document.getElementById("scene-sub").textContent = subParts.join(" · ") || "按当前应用与输入估算";

  document.getElementById("btn-toggle-capture").textContent = sig.capture_requested ? `采样中` : "开启屏幕采样";
  const showCharts = state.desk.show_charts !== false;
  document.getElementById("btn-toggle-charts").textContent = showCharts ? "收起曲线" : "显示曲线";
  document.getElementById("signals-grid").classList.toggle("hidden", !showCharts);

  if (showCharts) {
    const vals = sig.values || [null, null, null, null];
    const pctStr = (v) => (v == null ? "—" : `${Math.round(v * 100)}%`);
    document.getElementById("m-val-0").textContent = live.level_label || "适中";
    document.getElementById("m-val-1").textContent = pctStr(vals[1]);
    document.getElementById("m-val-2").textContent = pctStr(vals[2]);
    document.getElementById("m-val-3").textContent = pctStr(vals[3]);
    const colors = sparkColors(theme);
    for (let i = 0; i < 4; i++) {
      setHTML(document.getElementById(`m-spark-${i}`), renderSparkSVG(sig.history, i, colors[i], theme));
    }
  }

  document.getElementById("dom-pill").textContent = `主要来源：${PLAIN_DOM[st.dominant_dim] || st.dominant_label || "连续用眼"}`;
  document.getElementById("stamina-note").textContent =
    st.overtime > 0 ? `已超时 ${fmtDur(st.overtime)}` : `剩余精力 ${st.stamina_pct}%`;

  const capPct = Math.round((st.cap_ratio ?? 1) * 100);
  const fillPct = Math.max(0, Math.min(capPct, Math.round((st.remaining_ratio ?? 0) * capPct)));
  const fillEl = document.getElementById("stamina-fill");
  fillEl.style.width = `${fillPct}%`;
  fillEl.style.background = st.stamina_pct > 55 ? "var(--accent)" : st.stamina_pct > 25 ? "#e09a40" : "#d65d42";

  const debtZone = document.getElementById("stamina-debt-zone");
  if (capPct < 99) {
    debtZone.style.width = `${100 - capPct}%`;
    debtZone.classList.remove("hidden");
  } else {
    debtZone.classList.add("hidden");
  }

  updateLoadShares(theme, (live.shares || []).filter((s) => s.ratio > 0.005));

  document.getElementById("reason-box").textContent = live.reason || "按本地画面与输入节奏持续估算。";
  const debtBanner = document.getElementById("debt-banner");
  if (st.debt_note) {
    debtBanner.textContent = st.debt_note;
    debtBanner.classList.remove("hidden");
  } else {
    debtBanner.classList.add("hidden");
  }

  document.getElementById("stats-strip").innerHTML = `
    <span>今日用眼<b>${fmtDur(live.daily)}</b></span>
    <span>有效休息<b>${live.today_effective} 次</b></span>
    <span>上次休息<b>${live.last_break ? fmtDur(live.last_break.seconds) : "暂无"}</b></span>
  `;

  setHTML(document.getElementById("footer-ornament"), renderOrnament(theme));
  const ch = live.choice || { name: "室内远眺", seconds: 70 };
  document.getElementById("proposal-icon").textContent = activityIcon(ch.name);
  document.getElementById("proposal-name").textContent = `${ch.name} · ${ch.seconds} 秒`;

  updateBanners(state);
}

/** Segments are keyed by category name, so widths glide instead of being redrawn. */
function updateLoadShares(theme, shares) {
  const strip = document.getElementById("load-strip");
  const seen = new Set(shares.map((s) => s.name));
  [...strip.children].forEach((el) => seen.has(el.dataset.name) || el.remove());
  shares.forEach((s, i) => {
    let seg = [...strip.children].find((el) => el.dataset.name === s.name);
    if (!seg) {
      seg = document.createElement("div");
      seg.dataset.name = s.name;
      strip.insertBefore(seg, strip.children[i] || null);
    }
    seg.style.flexGrow = s.ratio;
    seg.style.background = loadColor(theme, s.name);
    seg.title = `${s.name} ${Math.round(s.ratio * 100)}%`;
  });
  setHTML(
    document.getElementById("load-legend"),
    shares
      .map((s) => `<span><i style="background:${loadColor(theme, s.name)}"></i>${esc(s.name)} <b>${Math.round(s.ratio * 100)}%</b></span>`)
      .join("")
  );
}

function updateBanners(state) {
  const live = state.live;
  const retEl = document.getElementById("inline-return-banner");
  if (live.pending_return) {
    const mins = Math.max(1, Math.round(live.pending_return.away_s / 60));
    setHTML(retEl, `
      <span>刚才约 <b>${mins} 分钟</b> 没操作电脑，是去休息了吗？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-ret="yes" style="padding:5px 11px;font-size:12px;">刚休息过</button>
        <button class="btn-ghost" data-ret="no" style="padding:5px 10px;font-size:12px;">在看手机</button>
      </div>`);
    retEl.classList.remove("hidden");
  } else {
    retEl.classList.add("hidden");
  }

  const feelEl = document.getElementById("inline-feeling-banner");
  if (live.feeling && !live.rest) {
    setHTML(feelEl, `
      <span>休息完眼睛舒服些了吗？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-feel="better" style="padding:5px 11px;font-size:12px;">舒服多了</button>
        <button class="btn-ghost" data-feel="tired" style="padding:5px 10px;font-size:12px;">还是有点累</button>
        <button class="btn-ghost" data-feel="skip" style="padding:5px 8px;font-size:12px;">跳过</button>
      </div>`);
    feelEl.classList.remove("hidden");
  } else {
    feelEl.classList.add("hidden");
  }

  const tbEl = document.getElementById("inline-todo-break-banner");
  if (ui.breakSuggestBanner && !live.rest) {
    setHTML(tbEl, `
      <span>刚完成一项待办，要不要顺便休息 ${live.choice?.seconds || 70} 秒？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-tb="start" style="padding:5px 11px;font-size:12px;">开始休息</button>
        <button class="btn-ghost" data-tb="dismiss" style="padding:5px 10px;font-size:12px;">先不用</button>
      </div>`);
    tbEl.classList.remove("hidden");
  } else {
    tbEl.classList.add("hidden");
  }
}

function updateDesk(state) {
  const desk = state.desk;
  const theme = desk.theme % 4;
  document.getElementById("desk-rounds").textContent = `今日 ${desk.rounds || 0} 轮`;

  if (ui.pomDial) {
    ui.pomDial.update({ theme, minutes: desk.minutes, left: desk.left, running: desk.running });
  }
  if (desk.running && desk.left > 0 && desk.left <= 5 && desk.left !== ui.lastPomTick) {
    ui.lastPomTick = desk.left;
    playApproachingEnd(theme, desk.left);
  } else if (!desk.running || desk.left > 5) {
    ui.lastPomTick = -1;
  }
  document.getElementById("btn-pom-toggle").textContent = desk.running ? "暂停" : "开始";

  const tasks = desk.tasks || [];
  const doneCount = tasks.filter((t) => t.done).length;
  document.getElementById("todo-count").textContent = `${doneCount} / ${tasks.length}`;
  const todoHTML = tasks.length
    ? tasks
        .map(
          (t, i) => `
      <div class="todo-item ${ui.popTodo === i ? "pop" : ""} ${t.done ? "is-done" : ""} ${desk.active_task === i && !t.done ? "is-focus" : ""}" data-tidx="${i}">
        <button class="todo-check" data-tact="toggle">${t.done ? "✓" : ""}</button>
        <span class="todo-text">${esc(t.text)}</span>
        ${!t.done ? `<button class="todo-act" data-tact="focus" title="设为当前专注事项">${desk.active_task === i ? "★" : "☆"}</button>` : ""}
        <button class="todo-act" data-tact="delete" title="删除">×</button>
      </div>`
        )
        .join("")
    : `<div class="scene-sub" style="text-align:center;padding:14px 4px;">暂无待办</div>`;
  setHTML(document.getElementById("todo-list"), todoHTML);
  ui.popTodo = -1;

  const noteEl = document.getElementById("quick-note");
  if (!ui.noteDirty && document.activeElement !== noteEl && noteEl.value !== (desk.note || "")) {
    noteEl.value = desk.note || "";
  }

  // Update attach chips & zero-flicker sculptural preview in Widget Studio
  const attached = new Set((desk.widget_modules || []).filter((k) => ["pomodoro", "todo", "note", "charts"].includes(k)));
  document.querySelectorAll("[data-attach-chip]").forEach((btn) => {
    const on = attached.has(btn.dataset.attachChip);
    btn.classList.toggle("on", on);
    const lbl = ATTACH_OPTIONS.find((o) => o.key === btn.dataset.attachChip)?.label || "";
    btn.textContent = on ? `✓ ${lbl}` : `+ ${lbl}`;
  });
  document.querySelectorAll("#widget-size-picker [data-wsize]").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.wsize) === desk.size);
  });

  const stage = document.getElementById("widget-preview-stage");
  const wData = {
    timeStr: fmtClock(state.live.estimate),
    staminaPct: state.live.stamina.stamina_pct,
    task: state.live.coarse_task,
    domDim: state.live.stamina.dominant_dim,
    paused: state.live.paused,
    resting: Boolean(state.live.rest),
  };
  if (ui.widgetPrevTheme !== theme || !stage.querySelector("svg")) {
    ui.widgetPrevTheme = theme;
    stage.innerHTML = renderSculpturalWidget(theme, wData);
  } else {
    patchSculpturalWidget(stage.querySelector("svg"), theme, wData);
  }
}

const seg = (attr, options, active) =>
  `<div class="seg-picker">${options
    .map(([v, label]) => `<button data-${attr}="${v}" class="${v === active ? "active" : ""}">${label}</button>`)
    .join("")}</div>`;

function recapCard(state) {
  const an = state.analytics;
  const items = (ui.recapMode === "daily" ? an.recap_daily : an.recap_weekly) || [];
  return `
    <div class="desk-head"><h3>用眼小结</h3>${seg("recap", [["daily", "今日"], ["weekly", "本周"]], ui.recapMode)}</div>
    <ul class="recap-list" data-keep-scroll>
      ${items.length ? items.map((l) => `<li>${esc(l)}</li>`).join("") : "<li>记录积累后会在这里总结你的用眼变化。</li>"}
    </ul>`;
}

function hoursCard(state) {
  const an = state.analytics;
  const prof = (ui.profileRange === 30 ? an.peak_30 : an.peak_7) || an.peak_7 || {};
  const metric = ui.profileMetric;
  const series = (metric === "intensity" ? prof.intensity : metric === "accept" ? prof.accept_rate : prof.avg_hours || an.today_hours) || [];
  const max = metric === "accept" ? 1 : Math.max(1e-6, ...series.map((v) => Number(v) || 0));
  const peaks = new Set(prof.peaks || []);
  const label = (v) => (metric === "accept" ? `${Math.round(v * 100)}%` : metric === "intensity" ? `${v.toFixed(2)}×` : fmtDur(v));
  const hh = (h) => String(h).padStart(2, "0");
  const bars = Array.from({ length: 24 }, (_, h) => {
    const v = Number(series[h]) || 0;
    const tip = `${hh(h)}:00–${hh(h + 1)}:00 · ${v > 0 ? label(v) : "暂无记录"}`;
    return `<div class="bar24-col ${peaks.has(h) ? "peak" : ""}" data-tip="${tip}" style="--i:${h}">
      <div class="bar24-plot"><div class="bar24-fill ${v > 0 ? "" : "empty"}" style="height:${v > 0 ? Math.max(4, (v / max) * 100).toFixed(1) : 0}%"></div></div>
      <span class="bar24-lbl">${h % 4 === 0 ? hh(h) : ""}</span>
    </div>`;
  }).join("");
  return `
    <div class="desk-head"><h3>分时用眼统计</h3>${seg("prange", [[7, "近 7 天"], [30, "近 30 天"]], ui.profileRange)}</div>
    <div class="hours-sub">
      <span class="scene-sub"><i class="peak-key"></i>用眼高峰时段：<b>${esc(prof.peak_text || "统计中")}</b></span>
      ${seg("pmetric", [["load", "累计负荷"], ["intensity", "单位强度"], ["accept", "接受率"]], metric)}
    </div>
    <div class="bar24">${bars}</div>`;
}

function timelineCard(state) {
  const an = state.analytics;
  const theme = state.desk.theme % 4;
  const tlItems = (ui.tlScope === "round" ? an.timeline_round : an.timeline_today) || [];
  if (tlItems.length && !tlItems.some((e) => e.id === ui.selectedTlId)) ui.selectedTlId = tlItems[0].id;
  const selected = tlItems.find((e) => e.id === ui.selectedTlId) || null;
  const segments = tlItems.filter((e) => e.kind === "segment");
  const maxDur = Math.max(60, ...segments.map((e) => e.duration_s || 0));
  const totals = TASK_CHOICES.map((t) => [t, segments.reduce((sum, e) => sum + (e.task === t ? e.duration_s || 0 : 0), 0)]).filter(([, v]) => v > 0);
  const mix = totals.length
    ? `<div class="task-mix">${totals.map(([t, v]) => `<div style="flex-grow:${v};background:${taskColor(theme, t)}" title="${t} ${fmtDur(v)}"></div>`).join("")}</div>
       <div class="load-legend task-legend">${totals.map(([t, v]) => `<span><i style="background:${taskColor(theme, t)}"></i>${t} <b>${fmtDur(v)}</b></span>`).join("")}</div>`
    : "";
  const rows = tlItems
    .map((item) => {
      const active = item.id === ui.selectedTlId ? "active" : "";
      if (item.kind === "segment") {
        const pct = Math.max(8, Math.round(((item.duration_s || 0) / maxDur) * 100));
        return `<div class="tl-row ${active}" data-tlid="${item.id}">
          <span class="tl-time">${esc(item.start_label)}</span>
          <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${pct}%;background:${taskColor(theme, item.task)}"></div></div>
          <span><b>${esc(item.task)}</b> ${item.user_label ? "✓" : ""}</span>
          <span class="tl-time">${fmtDur(item.duration_s)}</span>
        </div>`;
      }
      const rest = ["rest", "natural_rest"].includes(item.event_type);
      return `<div class="tl-row ${active}" data-tlid="${item.id}">
        <span class="tl-time">${esc(item.time_label)}</span>
        <span class="tl-event">${rest ? "☾ 休息" : "◌ 提醒"}</span>
        <span>${esc(item.title)}</span>
        <span class="tl-time">${item.duration_s ? fmtDur(item.duration_s) : ""}</span>
      </div>`;
    })
    .join("");
  return `
    <div class="desk-head"><h3>使用时间线</h3>${seg("tlscope", [["round", "本轮"], ["today", "今日"]], ui.tlScope)}</div>
    ${mix}
    <div class="tl-list" data-keep-scroll>
      ${rows || `<div class="scene-sub" style="padding:14px;text-align:center;">切到其他应用工作后，这里会按时间列出每一段。</div>`}
    </div>
          ${
            selected
              ? `<div class="tl-detail">
                  ${
                    selected.kind === "segment"
                      ? `<div><b>${esc(selected.start_label)} · ${esc(selected.task)}</b>（${fmtDur(selected.duration_s)}）</div>
                         <div style="margin-top:4px;color:var(--muted);">
                           小字阅读 +${Math.round(selected.load_delta?.near || 0)}s · 亮区 +${Math.round(selected.load_delta?.glare || 0)}s · 画面变化 +${Math.round(selected.load_delta?.dynamic || 0)}s · 操作 +${Math.round(selected.load_delta?.interaction || 0)}s
                         </div>
                         ${(selected.notes || []).length ? `<div style="margin-top:4px;">${selected.notes.map((n) => `<div>• ${esc(n)}</div>`).join("")}</div>` : ""}
                         <div class="tl-fb-row">
                           <button class="btn-ghost" data-annotate="${selected.id}" data-alabel="correct" style="padding:4px 9px;font-size:12px;">识别准确</button>
                           ${TASK_CHOICES.filter((t) => t !== selected.task)
                             .map((t) => `<button class="btn-ghost" data-annotate="${selected.id}" data-alabel="${t}" style="padding:4px 9px;font-size:12px;">改为 ${t}</button>`)
                             .join("")}
                         </div>`
                      : `<div><b>${esc(selected.time_label)} · ${esc(selected.title)}</b></div>
                         <div style="margin-top:4px;color:var(--muted);">${esc(selected.detail || "")}</div>`
                  }
                </div>`
              : ""
          }`;
}

/** Recap plus acceptance by moment, for the tall right-hand column of the home page. */
function habitsCard(state) {
  const rows = (state.analytics.timing_rows || [])
    .map((r) => {
      const pct = Math.round((r.posterior ?? 0) * 100);
      return `<div class="accept-row"><span>${esc(PLAIN_TRIGGER[r.trigger] || r.label)}</span>
        <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${pct}%;background:var(--accent)"></div></div>
        <b>${pct}%</b><span class="tl-time">${r.resolved || 0} 次</span></div>`;
    })
    .join("");
  return `${recapCard(state)}
    <div class="desk-head" style="margin-top:18px;"><h3>不同时机的休息接受率</h3></div>
    <div class="accept-rows">${rows || '<span class="scene-sub">有提醒记录后显示。</span>'}</div>`;
}

const INSIGHT_CARDS = { recap: recapCard, habits: habitsCard, hours: hoursCard, timeline: timelineCard };

/** Fill the insight cards on whichever page shows them; cards hidden by the layout are skipped. */
function renderInsights(state) {
  if (ui.view === "settings") return;
  document.querySelectorAll(`#view-${ui.view} [data-insight]`).forEach((el) => {
    if (el.offsetParent !== null) setHTML(el, INSIGHT_CARDS[el.dataset.insight](state));
  });
}

async function onInsightClick(ev) {
  const hit = (name) => ev.target.closest(`[data-${name}]`)?.dataset[name];
  const pick = { recap: "recapMode", tlscope: "tlScope", pmetric: "profileMetric" };
  for (const [attr, key] of Object.entries(pick)) {
    const v = hit(attr);
    if (v) {
      ui[key] = v;
      renderInsights(ui.state);
      return growBars(attr === "pmetric");
    }
  }
  if (hit("prange")) {
    ui.profileRange = Number(hit("prange"));
    renderInsights(ui.state);
    growBars(true);
  } else if (hit("annotate")) {
    const btn = ev.target.closest("[data-annotate]");
    playTodoCheck(ui.state?.desk?.theme || 0, true);
    await dispatch("annotate_timeline", { entry_id: Number(btn.dataset.annotate), label: btn.dataset.alabel });
  } else if (hit("tlid")) {
    ui.selectedTlId = Number(hit("tlid"));
    renderInsights(ui.state);
  }
}

function growBars(on) {
  if (on) document.querySelectorAll(".bar24").forEach((el) => replay(el, "grow"));
}

function renderAnalyticsView(state) {
  const host = document.getElementById("view-analytics");
  if (!host.querySelector(".analytics-grid")) {
    host.innerHTML = `<div class="analytics-grid">
      <div class="analytics-col">
        <section class="desk-card" data-insight="recap"></section>
        <section class="desk-card" data-insight="timeline"></section>
      </div>
      <div class="analytics-col">
        <section class="desk-card" data-insight="hours"></section>
        <div id="analytics-more" class="analytics-col"></div>
      </div>
    </div>`;
  }
  renderInsights(state);
  const an = state.analytics;
  const ml = an.ml || {};
  setHTML(document.getElementById("analytics-more"), `
        <section class="desk-card">
          <div class="desk-head">
            <h3>不同时机的休息接受率</h3>
            <small>优先在更容易接受的时机提醒</small>
          </div>
          <table class="data-table">
            <thead><tr><th>时机</th><th>接受率</th><th>次数</th><th>提前触发</th></tr></thead>
            <tbody>
              ${(an.timing_rows || [])
                .map(
                  (r) => `<tr>
                    <td>${esc(PLAIN_TRIGGER[r.trigger] || r.label)}</td>
                    <td><b>${Math.round((r.posterior ?? 0) * 100)}%</b></td>
                    <td>${r.resolved || 0} 次</td>
                    <td>${Math.round((r.pre_due_gate ?? 0.85) * 100)}%</td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </section>

        <section class="desk-card">
          <div class="desk-head">
            <h3>习惯学习状态</h3>
            <small>${esc(ml.mode || "仅记录")}</small>
          </div>
          <div class="ml-card-item">
            <b>提醒接受预测</b> · 已收集 ${ml.accept?.samples || 0} / ${ml.accept?.min_samples || 20} 次
            <div class="scene-sub">准确度 ${ml.accept?.accuracy != null ? `${Math.round(ml.accept.accuracy * 100)}%` : "积累中"}</div>
          </div>
          <div class="ml-card-item">
            <b>休息节奏偏好</b> · 已收集 ${ml.threshold?.samples || 0} / ${ml.threshold?.min_samples || 15} 次
            <div class="scene-sub">当前建议倍率 ${ml.last_threshold_mult != null ? `${Number(ml.last_threshold_mult).toFixed(2)}×` : "1.00×"}</div>
          </div>
          <div class="ml-card-item">
            <b>场景识别修正</b> · 已修正 ${ml.task?.samples || 0} 段
            <div class="scene-sub">点选左侧时间线记录可修正识别结果</div>
          </div>
        </section>`);
}

function renderSettingsView(state) {
  const host = document.getElementById("view-settings");
  const c = state.config || {};
  const presets = state.sound_presets || [];
  const curTheme = (state.desk?.theme ?? 0) % 4;

  const stepField = (id, label, val, min, max, step, unit = "") => `
    <div class="form-row">
      <span>${label}</span>
      <div class="stepper">
        <button type="button" class="step-btn" data-step="${id}" data-delta="${-step}">−</button>
        <input type="number" id="cfg-${id}" value="${val}" min="${min}" max="${max}" step="${step}" />
        <button type="button" class="step-btn" data-step="${id}" data-delta="${step}">+</button>
        ${unit ? `<span class="scene-sub" style="min-width:22px;">${unit}</span>` : ""}
      </div>
    </div>`;

  const checkField = (id, label, checked, sub = "") => `
    <div class="form-row">
      <div><div>${label}</div>${sub ? `<div class="scene-sub">${sub}</div>` : ""}</div>
      <input type="checkbox" id="cfg-${id}" ${checked ? "checked" : ""} />
    </div>`;

  host.innerHTML = `
    <section class="desk-card" style="margin-bottom:14px;">
      <div class="desk-head"><h3>外观主题</h3><small>切换界面与桌面摆件风格</small></div>
      <div class="theme-gallery" style="margin-bottom:0;">
        ${WORLDS.map(
          (w) => `
          <button type="button" class="theme-card ${curTheme === w.id ? "active" : ""}" data-theme-pick="${w.id}">
            <div class="theme-swatch-bar">
              <span style="flex:1.2;background:${w.heroBg}"></span>
              <span style="flex:1;background:${w.swatch}"></span>
              <span style="flex:1;background:${w.swatch2}"></span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b>${w.name}</b>
              <span class="scene-sub">${w.mode}</span>
            </div>
            <span class="scene-sub">${w.desc}</span>
          </button>`
        ).join("")}
      </div>
    </section>

    <div class="settings-grid">
      <section class="desk-card">
        <div class="desk-head"><h3>计时与休息</h3><small>默认最长休息 2 分钟</small></div>
        <div class="form-row">
          <span>计时方式</span>
          <select id="cfg-strategy">
            <option value="adaptive" ${c.strategy !== "fixed" ? "selected" : ""}>自适应负荷</option>
            <option value="fixed" ${c.strategy === "fixed" ? "selected" : ""}>固定间隔</option>
          </select>
        </div>
        ${stepField("adaptive_min", "基准用眼时长", Math.round((c.adaptive_s || 1800) / 60), 10, 90, 5, "分")}
        ${stepField("max_break_s", "最大休息时长", c.max_break_s ?? 120, 45, 300, 15, "秒")}
        ${stepField("effective_break_s", "有效休息门槛", c.effective_break_s ?? 60, 20, 180, 10, "秒")}
        ${stepField("return_prompt_min", "离开多久回来询问是否休息", Math.round((c.return_prompt_s || 300) / 60), 2, 20, 1, "分")}
        ${stepField("visual_percent", "画面分析权重", c.visual_percent ?? 100, 0, 150, 10, "%")}
      </section>

      <section class="desk-card">
        <div class="desk-head"><h3>提醒时机与习惯</h3><small>数据仅保存在本地</small></div>
        ${checkField("pre_due", "临近休息时趁操作空档提醒", c.pre_due !== false, "切窗口、停手或暂停视频时顺便提醒")}
        ${checkField("auto_end_rest", "休息够时长后恢复操作自动结束", c.auto_end_rest !== false)}
        ${checkField("post_game", "游戏结束后建议休息", c.post_game !== false)}
        ${checkField("game_cue", "游戏中停手空当轻提醒", c.game_cue !== false)}
        ${checkField("hourly_adapt", "按高峰时段微调提醒灵敏度", Boolean(c.hourly_adapt), "默认关闭，仅展示统计")}
        ${checkField("ml_assist", "启用本地习惯预测辅助提醒", Boolean(c.ml_assist), "默认仅观察，不直接改动提醒")}
      </section>

      <section class="desk-card">
        <div class="desk-head"><h3>声音与画面采样</h3></div>
        ${checkField("sound", "启用提示音", c.sound !== false)}
        <div class="form-row">
          <div><div>提示音色</div><div class="scene-sub">为「${WORLDS[curTheme].name}」单独记住，切换主题后仍保留</div></div>
          <div style="display:flex;gap:6px;align-items:center;">
            <select id="cfg-sound_preset">
              ${presets.map((p) => `<option value="${p.code}" ${c.sound_preset === p.code ? "selected" : ""}>${esc(p.label)}</option>`).join("")}
            </select>
            <button type="button" class="btn-ghost" id="btn-test-sound" style="padding:5px 9px;font-size:12px;">试听</button>
          </div>
        </div>
        ${stepField("volume", "音量", c.volume ?? 80, 10, 100, 10, "%")}
        ${checkField("dim_rest", "闭眼休息时调暗界面", c.dim_rest !== false)}
        ${checkField("motion", "界面与背景动效", c.motion !== false, "关闭后背景、摆件和切换动画都会静止")}
        ${checkField("visual_trial", "启用本地画面亮度与文字分析", c.visual_trial !== false, "不保存任何截图")}
        ${checkField("capture_games", "游戏窗口参与低频亮度分析", c.capture_games !== false)}
      </section>

      <section class="desk-card">
        <div class="desk-head"><h3>不提醒的应用</h3><small>无需联网 · 不用摄像头</small></div>
        <div class="scene-sub" style="margin-bottom:7px;">输入进程名（逗号分隔），这些应用前台时不弹窗：</div>
        <input type="text" class="field-input" id="cfg-exclude" style="width:100%;margin-bottom:10px;" value="${esc((c.exclude || []).join(", "))}" placeholder="例如：obs64.exe, zoom.exe" />
        ${
          ui.apps.length
            ? `<div class="scene-sub" style="margin-bottom:6px;">点击快速加入：</div>
               <div class="chip-row" style="margin-bottom:12px;">
                 ${ui.apps.slice(0, 10).map((a) => `<button type="button" class="chip-toggle" data-add-excl="${esc(a)}">+ ${esc(a)}</button>`).join("")}
               </div>`
            : ""
        }
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:auto;padding-top:10px;border-top:1px solid var(--line);">
          <button type="button" class="btn-ghost" id="btn-reset-learning">重置习惯记录</button>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="scene-sub" id="settings-save-msg">${esc(ui.settingsSavedMsg)}</span>
            <button type="button" class="btn-primary" id="btn-save-settings" style="padding:8px 18px;">保存设置</button>
          </div>
        </div>
      </section>
    </div>
  `;

  host.querySelectorAll("select").forEach((sel) => {
    sel.addEventListener("wheel", (ev) => ev.preventDefault(), { passive: false });
  });

  const previewSound = () =>
    playCueMelody(
      {
        sound_preset: document.getElementById("cfg-sound_preset").value,
        volume: Number(document.getElementById("cfg-volume").value),
      },
      "start",
      { force: true }
    );
  // Picking a voice takes effect at once and is remembered for this theme.
  document.getElementById("cfg-sound_preset").addEventListener("change", (ev) => {
    previewSound();
    dispatch("desk_set_sound", { preset: ev.target.value });
  });

  host.onclick = async (ev) => {
    const themeBtn = ev.target.closest("[data-theme-pick]");
    if (themeBtn) {
      const t = Number(themeBtn.dataset.themePick);
      playThemeWarp(t);
      const res = await performAction("desk_set_theme", { theme: t });
      const state = res?.state || (await fetchState());
      revealFrom(ev, () => {
        applyState(state);
        renderSettingsView(state);
      });
      return;
    }
    const stepBtn = ev.target.closest("[data-step]");
    if (stepBtn) {
      const inp = document.getElementById(`cfg-${stepBtn.dataset.step}`);
      if (inp) {
        inp.value = String(Math.max(Number(inp.min), Math.min(Number(inp.max), Number(inp.value) + Number(stepBtn.dataset.delta))));
        playSnap(ui.state?.desk?.theme || 0);
      }
      return;
    }
    const addEx = ev.target.closest("[data-add-excl]");
    if (addEx) {
      const inp = document.getElementById("cfg-exclude");
      const cur = inp.value.split(",").map((x) => x.trim()).filter(Boolean);
      if (!cur.includes(addEx.dataset.addExcl)) cur.push(addEx.dataset.addExcl);
      inp.value = cur.join(", ");
      playSnap(ui.state?.desk?.theme || 0);
      return;
    }
    if (ev.target.closest("#btn-test-sound")) {
      previewSound();
      return;
    }
    if (ev.target.closest("#btn-reset-learning")) {
      await dispatch("reset_learning");
      ui.settingsSavedMsg = "已重置习惯记录";
      document.getElementById("settings-save-msg").textContent = ui.settingsSavedMsg;
      return;
    }
    if (ev.target.closest("#btn-save-settings")) {
      const excl = document.getElementById("cfg-exclude").value.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
      const patch = {
        strategy: document.getElementById("cfg-strategy").value,
        adaptive_s: Number(document.getElementById("cfg-adaptive_min").value) * 60,
        max_break_s: Number(document.getElementById("cfg-max_break_s").value),
        effective_break_s: Number(document.getElementById("cfg-effective_break_s").value),
        return_prompt_s: Number(document.getElementById("cfg-return_prompt_min").value) * 60,
        visual_percent: Number(document.getElementById("cfg-visual_percent").value),
        pre_due: document.getElementById("cfg-pre_due").checked,
        auto_end_rest: document.getElementById("cfg-auto_end_rest").checked,
        post_game: document.getElementById("cfg-post_game").checked,
        game_cue: document.getElementById("cfg-game_cue").checked,
        hourly_adapt: document.getElementById("cfg-hourly_adapt").checked,
        ml_assist: document.getElementById("cfg-ml_assist").checked,
        sound: document.getElementById("cfg-sound").checked,
        sound_preset: document.getElementById("cfg-sound_preset").value,
        volume: Number(document.getElementById("cfg-volume").value),
        dim_rest: document.getElementById("cfg-dim_rest").checked,
        motion: document.getElementById("cfg-motion").checked,
        visual_trial: document.getElementById("cfg-visual_trial").checked,
        capture_games: document.getElementById("cfg-capture_games").checked,
        exclude: excl,
      };
      await dispatch("save_config", { config: patch });
      playTodoCheck(ui.state?.desk?.theme || 0, true);
      ui.settingsSavedMsg = "已保存";
      document.getElementById("settings-save-msg").textContent = ui.settingsSavedMsg;
    }
  };
}

/** Swap themes with a circle that opens from the pointer. */
function revealFrom(ev, update) {
  const still = document.body.classList.contains("no-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !document.startViewTransition) return update();
  const { clientX: x, clientY: y } = ev;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document
    .startViewTransition(update)
    .ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 620, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" }
      )
    )
    .catch(() => {});
}

function applyState(state) {
  if (!state) return;
  ui.state = state;
  const theme = (state.desk?.theme ?? 0) % 4;
  document.body.classList.toggle("no-motion", state.config?.motion === false);
  if (ui.theme !== theme) {
    ui.theme = theme;
    mountAmbient(document.getElementById("ambient"), theme);
  }
  document.body.dataset.theme = String(theme);
  document.getElementById("brand-badge").textContent = ["▲", "☀", "☾", "◉"][theme];

  const soundOn = state.desk?.sound !== false;
  setAudioEnabled(soundOn);
  document.getElementById("btn-sound-toggle").textContent = soundOn ? "🔊" : "🔇";

  if (state.last_toast && state.last_toast.id > ui.lastToastId) {
    ui.lastToastId = state.last_toast.id;
    if (state.last_toast.sound && state.config?.sound !== false) playCueMelody(state.config, state.last_toast.sound);
  }

  if (ui.inTauri) {
    const cueKey = state.live.prompt
      ? `p:${state.live.prompt.key}:${state.live.prompt.escalation}`
      : state.live.pending_return
      ? `r:${state.live.pending_return.away_s}`
      : "";
    if (cueKey !== ui.lastCueKey) {
      ui.lastCueKey = cueKey;
      tauriCall("show_cue", { show: Boolean(cueKey) }); // the reminder sizes itself
    }
  }

  updateMainBody(state);
  updateDesk(state);
  if (ui.view === "analytics") renderAnalyticsView(state);
  else renderInsights(state);
}

async function boot() {
  buildShell();
  ui.inTauri = await isTauri();
  if (ui.inTauri) tauriCall("fit_main", { ratio: window.devicePixelRatio || 1 });
  window.addEventListener("resize", () => ui.state && renderInsights(ui.state));
  document.addEventListener("visibilitychange", () => document.body.classList.toggle("asleep", document.hidden));
  await initBridge();

  const params = new URLSearchParams(window.location.search);
  let state = await fetchState();
  if (params.has("theme")) {
    const res = await performAction("desk_set_theme", { theme: Number(params.get("theme")) % 4 });
    if (res?.state) state = res.state;
  }
  applyState(state);

  if (params.has("view")) {
    const btn = document.querySelector(`[data-nav="${params.get("view")}"]`);
    if (btn) btn.click();
  }

  setInterval(async () => {
    applyState(await fetchState());
  }, 1000);
}

boot();
