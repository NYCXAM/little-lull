/**
 * Main Workspace Controller for Adaptive Eye Care (Tauri 2).
 * Builds the page once, then patches it from the state the bridge returns every second.
 */
import { dozes } from "./doze.js";
import { RATES, limitFrames, sleepPage } from "./frames.js";
import { initBridge, fetchState, noteSound, fetchOpenApps, knownAppNames, performAction, tauriCall, isTauri, onPeer, tellPeers, startTicker } from "./api.js";
import {
  setAudioEnabled,
  setAudioMac,
  onSound,
  playThemeWarp,
  playPropSound,
  playTodoCheck,
  playApproachingEnd,
  playCueMelody,
  playAmbience,
  stopAmbience,
  playSnap,
  playNav,
  playOpen,
  playSwitch,
  wireTouch,
} from "./audio.js";
import { PRESETS, mountPomodoroDial, mountPomodoroTabs, pomButtons } from "./pomodoro.js";
import { GALLERY, WORLDS, keepTime, renderHeroWorld, renderOrnament } from "./worlds.js";
import { artOf, renderSculpturalWidget, patchSculpturalWidget } from "./widgets.js";
import { loadColor, pairColors, sparkColors, taskColor } from "./palette.js";
import { LANGS, appName, followLang, getLang, own, say, startLang, switchLang, t } from "./i18n.js";
import { appLabel, esc, fmtClock, fmtDur, fmtMins, isMac, loadName, macText, setHTML, setText, themeId, bigClock, dimCell, dimLine, dimEach, dimGuess, PACE_NAMES, paceLines, paceMark } from "./format.js";
import { SCENES, viewOf } from "./sky.js";
import { SCAPES } from "./soundscape.js";
import { mountPet, strokePet } from "./pet.js";
import { seatInScene, seatOnWidget } from "./seat.js";
import { keepLegible } from "./legible.js";
import { shadeLike } from "./shade.js";
import { openTour } from "./tour.js";
import { appsCard, calibrate, cameraCard, cameraClick, cameraStrip, followCamera, patchCamera } from "./camera-ui.js";
import { openVista } from "./vista.js";
import { openWeek } from "./week.js";
import { MODULES, attachedModules } from "./modules.js";
import { makeSortable } from "./sortable.js";
import { mountAmbient } from "./ambient.js";
import { followUpdates, showUpdate, updateCard, updateClick } from "./update.js";

const TASK_CHOICES = ["编程编辑", "阅读", "视频", "游戏", "其他"];
const clockOf = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(Math.round(min) % 60).padStart(2, "0")}`;
const POM_REMIND = [["smart", "智能"], ["always", "照常"], ["never", "不提醒"]];
const POM_REMIND_HELP = {
  smart: "先不打扰，太累时才提醒",
  always: "到时间就提醒",
  never: "只在番茄钟休息时提醒",
};

const PLAIN_DOM = {
  near: "小字阅读",
  glare: "画面偏亮",
  dynamic: "画面变化",
  interaction: "持续操作",
  cumulative: "连续用眼",
};

/** Replay an entry animation by toggling its class. */
function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function taskIcon(task) {
  return {
    "编程编辑": "</>", "阅读": "Aa", "视频": "▶", "游戏": "◈", "写代码": "</>", "写文档": "¶", "聊天": "…", "填表格": "▦",
    "读长文": "Aa", "刷图文": "▣", "看幻灯片": "▭", "看视频": "▶", "修图设计": "✎", "用 AI": "✦",
  }[task] || "◎";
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
  setPage: "remind", // the open page of the settings
  columns: "", // what the two columns of the statistics were evened out for
  allApps: false,
  state: null,
  apps: [],
  opened: false, // 沉浸 has been clicked open
  touched: Date.now(), // pointer or keyboard in this window
  leftAt: Date.now(),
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
  pomTabs: null,
  armed: "", // the reset button waiting for a second click
  cleared: 0, // to-dos just removed in bulk, while undo is offered
  clearedTimer: null,
  noteFit: "",
  scaling: false,
  chipSorter: null,
  inTauri: false,
  macStartupStatus: "",
  stopTicker: null,
  tickerUsesWorker: false,
};

async function dispatch(action, payload = {}) {
  const res = await performAction(action, payload);
  if (res && res.state) applyState(res.state);
  else applyState(await fetchState());
  return res;
}

function buildShell() {
  const root = document.getElementById("app-root");
  root.innerHTML = say(`
    <div class="ambient" id="ambient" aria-hidden="true"></div>
    <header class="topbar" id="titlebar">
      <div class="brand">
        <div class="brand-badge" id="brand-badge">◎</div>
        <span translate="no">${appName()}</span>
      </div>

      <nav class="nav-center" aria-label="主导航">
        <button class="nav-tab active" data-nav="main">主页</button>
        <button class="nav-tab" data-nav="analytics">统计与时间线</button>
        <button class="nav-tab" data-nav="settings">设置</button>
      </nav>

      <div class="topbar-right">
        <button class="pill-btn accent-soft" id="btn-update" hidden></button>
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
          <div id="rest-sanctuary" class="rest-sanctuary hidden"><div class="rest-pet pet-host" id="rest-pet"></div><div id="rest-body" style="display:contents"></div></div>

          <div id="work-surface">
            <div class="hero-map" id="hero-map">
              <div class="hero-art" id="hero-art"></div>
              <div class="hero-frame"><div class="pet-host" id="hero-pet"></div></div>
              <div class="hero-overlay">
                <div class="hero-top">
                  <div>
                    <div><span class="hero-kicker hero-line" id="hero-kicker">距离下次休息</span></div>
                    <div><span class="hero-digits hero-line" id="hero-digits">16:05</span></div>
                    <div class="hero-sub">
                      <span id="hero-mode-tag" class="hero-line">按用眼负荷计时</span>
                      <span class="focus-task-tag hidden" id="hero-focus-task"></span>
                    </div>
                  </div>
                  <div class="hero-side"><div class="hero-actions">
                    <button class="glass-btn icon-only" id="hero-vista" title="全屏看这幅景，或换一处" aria-label="全屏看这幅景，或换一处"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/></svg></button>
                    <button class="glass-btn icon-only" id="btn-pause" title="暂停 / 继续">❚❚</button>
                    <div class="menu-wrap">
                      <button class="glass-btn" id="btn-focus">免打扰</button>
                      <div class="popover hidden" id="focus-popover" style="top:calc(100% + 8px);bottom:auto;">
                        <button data-focus-min="15">15 分钟内不提醒</button>
                        <button data-focus-min="30">30 分钟内不提醒</button>
                        <button data-focus-min="60">60 分钟内不提醒</button>
                        <button data-focus-min="0">恢复提醒</button>
                      </div>
                    </div>
                  </div></div>
                </div>

                <div class="hero-rail-wrap">
                  <div class="brief">
                    <span class="hero-line">今日用眼<b id="brief-today"></b></span>
                    <span class="hero-line">用眼强度<b id="brief-pace"></b></span>
                    <span class="hero-line">有效休息<b id="brief-rests"></b></span>
                    <span class="brief-more hero-line">点一下画面，看全部</span>
                    <span class="brief-rest hero-line" id="brief-rest"></span>
                    <button class="btn-primary" id="brief-start">开始休息</button>
                  </div>
                  <div class="hero-rail-track">
                    <div class="hero-rail-fill" id="hero-rail-fill" style="width:45%">
                      <span class="hero-rail-thumb"></span>
                    </div>
                    <div class="hero-rail-debt hidden" id="hero-rail-debt"></div>
                  </div>
                  <div class="hero-rail-meta">
                    <span id="hero-elapsed" class="hero-line">已用 13:55</span>
                    <div class="hero-spots hero-line" id="hero-spots"></div>
                    <span id="hero-target" class="hero-line">目标 30:00</span>
                  </div>
                </div>
              </div>
            </div>

            <div id="work-body">
            <div class="card-body">
              <div class="scene-row">
                <div class="scene-left">
                  <div class="scene-tile" id="scene-tile">&lt;/&gt;</div>
                  <div>
                    <div class="scene-title"><span id="scene-title">编程编辑</span>
                      <select class="scene-fix hidden" id="scene-fix" title="告诉它你在做什么，下次就认得"></select>
                      <button class="scene-pin hidden" id="scene-pin"></button></div>
                    <div class="scene-sub" id="scene-sub">根据当前应用和操作判断</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button class="btn-ghost" id="btn-toggle-capture" style="padding:5px 10px;font-size:12px;">屏幕分析</button>
                  <button class="btn-ghost" id="btn-toggle-charts" style="padding:5px 10px;font-size:12px;">收起曲线</button>
                </div>
              </div>

              <div class="metric-lbl hidden" id="blind-note"></div>
              <div class="signals-grid" id="signals-grid">
                <div class="metric-box"><div class="metric-lbl">操作强度</div><div class="metric-val" id="m-val-0">适中</div><div id="m-spark-0"></div></div>
                <div class="metric-box"><div class="metric-lbl">高亮面积</div><div class="metric-val" id="m-val-1">34%</div><div id="m-spark-1"></div></div>
                <div class="metric-box"><div class="metric-lbl">文字多少</div><div class="metric-val" id="m-val-2">54%</div><div id="m-spark-2"></div></div>
                <div class="metric-box"><div class="metric-lbl">画面变化</div><div class="metric-val" id="m-val-3">8%</div><div id="m-spark-3"></div></div>
                <div class="metric-box" id="m-box-4"><div class="metric-lbl">屏幕调暗</div><div class="metric-val" id="m-val-4">0%</div><div id="m-spark-4"></div></div>
              </div>
              <div id="cam-strip"></div>

              <div>
                <div class="pace-head">
                  <div class="pace-title">
                    <span>用眼强度</span>
                    <span class="pace-pill" id="pace-pill"></span>
                    <span class="pace-speed" id="pace-speed"></span>
                  </div>
                  <span class="pace-when" id="pace-when"></span>
                </div>
                <div class="pace" id="pace">
                  <div class="pace-track"><i></i><i></i><i></i></div>
                  <span class="pace-mark" id="pace-mark"></span>
                  <div class="pace-names">${PACE_NAMES.map((n) => `<span>${n}</span>`).join("")}</div>
                </div>
                <div class="load-strip" id="load-strip" title="这轮用眼的来源"></div>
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
                <div id="pom-tabs"></div>
                <div id="pom-dial-container"></div>
                <div class="chip-row pom-presets" id="pom-presets"></div>
                <div class="pom-controls">
                  <button class="btn-primary" id="btn-pom-toggle" style="padding:7px 16px;font-size:12.5px;">开始</button>
                  <button class="btn-ghost hidden" id="btn-pom-skip"></button>
                  <button class="btn-ghost" id="btn-pom-reset" title="重新开始" aria-label="重新开始">↺</button>
                </div>
                <label class="pom-remind">专注时的提醒
                  <select id="pom-remind">${POM_REMIND.map(([v, name]) => `<option value="${v}">${name}</option>`).join("")}</select>
                </label>
                <div class="scene-sub pom-remind-help" id="pom-remind-help"></div>
              </div>
            </section>

            <section class="desk-card desk-notes">
              <div class="notes"><div class="todo-part">
              <div class="desk-head">
                <h3>待办</h3>
                <small id="todo-count">0 / 0</small>
              </div>
              <div class="todo-input-row">
                <input type="text" class="field-input" id="todo-input" placeholder="记一件事，回车添加..." maxlength="80" />
                <button class="btn-ghost" id="btn-todo-add">添加</button>
              </div>
              <div class="todo-list" id="todo-list"></div>
              <div class="todo-foot" id="todo-foot"></div>
              </div><div class="note-part">
              <div class="desk-head" style="margin-top:10px;margin-bottom:6px;">
                <h3 style="font-size:13.5px;">随手记</h3>
                <small id="note-status">仅存本机</small>
              </div>
              <textarea class="quick-note" id="quick-note" placeholder="记点什么，会自动保存…"></textarea>
              </div></div>
            </section>
          </div>

          <!-- 赏景 only: the curves of the screen analysis, brought here by arrange() -->
          <section class="desk-card signals-card" id="signals-card">
            <div class="desk-head"><h3>屏幕分析</h3></div>
          </section>

          <!-- Desktop widget: contents, order and size -->
          <section class="desk-card widget-studio-card">
            <div class="desk-head" style="margin-bottom:8px;">
              <h3>桌面摆件</h3>
              <small id="widget-attach-hint">点一下添加或移除，拖动调整顺序</small>
            </div>
            <div class="widget-studio-row">
              <div class="widget-preview-stage" id="widget-preview-stage" title="也可以把右侧的标签拖到这里"></div>
              <div class="widget-studio-controls">
                <div class="chip-row" id="widget-attach-chips"></div>
                <div class="studio-foot">
                  <label class="w-size"><span>大小</span>
                    <input type="range" id="widget-scale" min="42" max="116" step="1" aria-label="摆件大小" /><b id="widget-scale-val"></b></label>
                  <button class="btn-primary" id="btn-open-widget-desk" style="padding:7px 14px;font-size:12.5px;">显示 / 隐藏</button>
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

      <!-- VIEW 3: SETTINGS -->
      <section id="view-settings" class="hidden"></section>
    </div>
  `);

  ui.pomTabs = mountPomodoroTabs(document.getElementById("pom-tabs"), () => updatePomodoro(ui.state));
  ui.pomDial = mountPomodoroDial(document.getElementById("pom-dial-container"), {
    half: ui.pomTabs.half,
    onSetMinutes: (minutes, phase) => dispatch("desk_pom_set", { minutes, phase }),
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
    const tabs = ["main", "analytics", "settings"];
    if (nav.dataset.nav !== ui.view) playNav(themeId(ui.state?.desk?.theme), tabs.indexOf(nav.dataset.nav) - tabs.indexOf(ui.view));
    ui.view = nav.dataset.nav;
    if (ui.state) arrange();
    showOnly(ui.view);
    replay(document.getElementById(`view-${ui.view}`), "view-enter");
    ui.columns = "";
    if (ui.view === "analytics" && ui.state) renderAnalyticsView(ui.state);
    if (ui.view !== "settings") growBars(true);
    if (ui.view === "settings" && ui.state) {
      ui.apps = await fetchOpenApps();
      if (isMac(ui.state) && ui.inTauri) await refreshMacStartup(ui.state);
      renderSettingsView(ui.state);
    }
  });

  document.getElementById("btn-launch-widget").addEventListener("click", openWidgetWindow);
  document.getElementById("btn-update").addEventListener("click", () => {
    ui.setPage = "general";
    document.querySelector('[data-nav="settings"]').click();
  });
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
    playSwitch(themeId(ui.state?.desk?.theme), Boolean(ui.state?.live.paused));
    dispatch("toggle_pause");
  });

  document.getElementById("hero-map").addEventListener("click", (ev) => {
    if (!ev.target.closest("button, .popover, .pet, [data-prop]")) immerse(ui.opened);
  });
  // The gaps between the cards are background too
  document.querySelector(".view-scroll").addEventListener("click", (ev) => {
    if (ev.target.matches(".view-scroll, #view-main")) immerse(true);
  });
  // Left alone for a while, the landscape comes back by itself
  window.addEventListener("blur", () => {
    ui.leftAt = Date.now();
    clearTimeout(ui.awayTimer);
    ui.awayTimer = setTimeout(() => !document.hasFocus() && settle(), AWAY_MS);
  });
  window.addEventListener("focus", () => {
    clearTimeout(ui.awayTimer);
    touched();
  });
  for (const type of ["pointermove", "pointerdown", "wheel", "keydown"]) window.addEventListener(type, touched, { passive: true, capture: true });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !document.querySelector(".vista-view, .tour") && !ev.target.closest?.("input, textarea, select")) immerse(true);
  });
  document.getElementById("cam-strip").addEventListener("click", (ev) => cameraClick(ev, { state: () => ui.state, dispatch }, () => {}));
  document.getElementById("brief-start").addEventListener("click", () => document.getElementById("btn-start-rest").click());
  document.getElementById("hero-vista").addEventListener("click", () => {
    if (!ui.state) return;
    playOpen(themeId(ui.state.desk.theme));
    openVista(() => ui.state, (choice) => dispatch("desk_widget_config", choice), () => playOpen(themeId(ui.state.desk.theme), false));
  });
  document.getElementById("hero-spots").addEventListener("click", (ev) => {
    const spot = ev.target.closest("[data-spot]");
    if (spot) dispatch("desk_widget_config", { vista: spot.dataset.spot });
  });
  for (const id of ["hero-pet", "rest-pet"]) {
    document.getElementById(id).addEventListener("click", (ev) => {
      strokePet(ev.currentTarget);
      playSnap(themeId(ui.state?.desk?.theme));
    });
  }
  document.getElementById("scene-fix").addEventListener("change", async (ev) => {
    const label = ev.target.value;
    ev.target.value = "";
    ev.target.blur();
    if (label) await dispatch("correct_scene", { label });
  });
  document.getElementById("scene-pin").addEventListener("click", (ev) => {
    const { app, kind } = ev.currentTarget.dataset;
    dispatch("set_app_kind", { app, kind });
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

  document.getElementById("btn-toggle-capture").addEventListener("click", async () => {
    if (isMac(ui.state) && !ui.state?.signals?.capture_requested) {
      await requestMacScreenPermission();
    }
    dispatch("toggle_capture");
  });
  document.getElementById("blind-note").addEventListener("click", (ev) => {
    if (ev.target.closest("#btn-open-screen-perm")) tauriCall("open_screen_recording_settings");
  });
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
  document.getElementById("btn-pom-skip").addEventListener("click", () => {
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("desk_pom_skip");
  });
  document.getElementById("btn-pom-reset").addEventListener("click", () => {
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("desk_pom_reset");
  });
  document.getElementById("pom-presets").addEventListener("click", (ev) => {
    const minutes = Number(ev.target.closest("[data-pom-min]")?.dataset.pomMin);
    if (!minutes || ui.state?.desk?.running) return;
    playSnap(ui.state?.desk?.theme || 0);
    dispatch("desk_pom_set", { minutes, phase: ui.pomTabs.half() });
  });
  document.getElementById("pom-remind").addEventListener("change", (ev) => {
    dispatch("save_config", { config: { pom_remind: ev.target.value } });
  });
  document.getElementById("todo-foot").addEventListener("click", async (ev) => {
    clearTimeout(ui.clearedTimer);
    playSnap(ui.state?.desk?.theme || 0);
    if (ev.target.closest("[data-todo='clear']")) {
      const res = await performAction("desk_tasks_clear_done");
      ui.cleared = res?.removed || 0;
      ui.clearedTimer = setTimeout(() => {
        ui.cleared = 0;
        if (ui.state) updateDesk(ui.state);
      }, 8000);
      applyState(res?.state || (await fetchState()));
    } else if (ev.target.closest("[data-todo='undo']")) {
      ui.cleared = 0;
      await dispatch("desk_tasks_undo_clear");
    }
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
  document.getElementById("view-main").addEventListener("change", onInsightChange);
  document.getElementById("view-analytics").addEventListener("click", onInsightClick);
  document.getElementById("view-analytics").addEventListener("change", onInsightChange);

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
    fitNote();
    document.getElementById("note-status").textContent = t("保存中...");
    clearTimeout(ui.noteSaveTimer);
    ui.noteSaveTimer = setTimeout(async () => {
      await dispatch("desk_note_save", { text: noteEl.value });
      ui.noteDirty = false;
      const st = document.getElementById("note-status");
      if (st) st.textContent = t("已保存");
    }, 550);
  });

  // Widget contents: click to add or remove, drag to reorder or onto the preview
  const chips = document.getElementById("widget-attach-chips");
  const stage = document.getElementById("widget-preview-stage");
  const overStage = (ev) => {
    const r = stage.getBoundingClientRect();
    return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
  };
  const setModules = (keys) => {
    playSnap(ui.state?.desk?.theme || 0);
    return dispatch("desk_widget_config", { widget_modules: keys });
  };
  chips.addEventListener("click", (ev) => {
    const key = ev.target.closest("[data-attach-chip]")?.dataset.attachChip;
    if (!key) return;
    const cur = attachedModules(ui.state.desk);
    setModules(cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]);
  });
  ui.chipSorter = makeSortable(chips, {
    item: "[data-attach-chip]",
    onMove: (_el, ev) => stage.classList.toggle("drop-active", overStage(ev)),
    onDrop: (el, ev) => {
      stage.classList.remove("drop-active");
      const key = el.dataset.attachChip;
      const cur = attachedModules(ui.state.desk);
      const shown = [...chips.children].map((n) => n.dataset.attachChip);
      const next = shown.filter((k) => cur.includes(k) || k === key);
      // An unused chip joins when dropped on the preview or in among the used ones.
      if (ev && (cur.includes(key) || shown.indexOf(key) < cur.length)) setModules(next);
      else if (ev && overStage(ev)) setModules([...cur, key]);
      else updateChips(ui.state.desk);
    },
  });

  const scale = document.getElementById("widget-scale");
  scale.addEventListener("input", () => {
    ui.scaling = true;
    showScale(Number(scale.value) / 100);
    tellPeers({ type: "scale", value: Number(scale.value) / 100 });
  });
  scale.addEventListener("change", async () => {
    ui.scaling = false;
    await dispatch("desk_widget_config", { scale: Number(scale.value) / 100 });
  });
  document.getElementById("btn-open-widget-desk").addEventListener("click", openWidgetWindow);

  // Rest & Inline Banners
  document.getElementById("rest-sanctuary").addEventListener("click", (ev) => {
    if (ev.target.closest("[data-ract='complete']")) {
      playTodoCheck(ui.state?.desk?.theme || 0, true);
      dispatch("complete_rest");
    } else if (ev.target.closest("[data-ract='interrupt']")) {
      dispatch("interrupt_rest");
    } else if (ev.target.closest("[data-ract='sound']")) {
      dispatch("save_config", { config: { rest_sound: !ui.state?.live.rest?.ambience } });
    } else if (ev.target.closest("[data-ract='stop']")) {
      playSnap(ui.state?.desk?.theme || 0);
      dispatch("desk_pom_reset");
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
    window.open(`widget.html?theme=${theme}`, "_blank", "width=400,height=720");
  }
}

function updateHero(state) {
  const theme = themeId(state.desk.theme);
  const live = state.live;
  const st = live.stamina;
  const progress = Math.max(0, Math.min(1, live.load / Math.max(1, live.target)));
  const progressBucket = Math.round(progress * 20);
  const view = viewOf(state);
  document.body.dataset.phase = view.hour;
  shadeLike(state, view);
  const heroKey = `${theme}|${view.scene.id}|${view.phase}|${view.season}|${live.paused}|${Boolean(live.rest)}|${theme === 3 ? live.coarse_task : ""}|${progressBucket}`;

  document.getElementById("hero-map").classList.toggle("paused", live.paused);
  if (heroKey !== ui.lastHeroKey) {
    ui.lastHeroKey = heroKey;
    document.getElementById("hero-art").innerHTML = say(renderHeroWorld(theme, {
      progress,
      paused: live.paused,
      resting: Boolean(live.rest),
      task: live.coarse_task,
      ...view,
    }));
    keepTime(document.getElementById("hero-art"));
    document.getElementById("hero-map").style.setProperty("--focus", view.scene.focus);
  }
  const clock = bigClock(state);
  const spots = SCENES[theme];
  const spotRow = document.getElementById("hero-spots");
  setHTML(spotRow, spots.length < 2 ? "" :
    `<button class="spot-auto" data-spot="" title="跟着时间和季节自动换景">自动</button>` +
    spots.map((s) => `<button data-spot="${s.id}" aria-label="换到${s.name}"><i></i><span>${s.name}</span></button>`).join(""));
  for (const b of spotRow.children) b.classList.toggle("on", b.dataset.spot ? b.dataset.spot === view.scene.id : !view.picked);
  seatInScene(document.getElementById("hero-pet"), theme, live, state.config.pet !== false, view.scene.id, view.phase);
  setText(document.getElementById("hero-kicker"), live.paused
    ? "提醒已暂停"
    : clock.half
    ? { focus: "专注中 · 距离番茄钟休息", break: "番茄钟休息时间", back: "休息好了 · 回来就开始专注" }[clock.half]
    : live.focus_left > 0
    ? `免打扰还剩 ${fmtClock(live.focus_left)}`
    : live.meeting
    ? "可能在开会，先不提醒"
    : live.idle_paused
    ? "你没有在操作，计时已暂停"
    : "距离下次休息");
  const users = (live.meeting?.apps || []).map((app) => appLabel(app, knownAppNames(state)));
  document.getElementById("hero-kicker").title = !live.meeting ? "" : users.length ? t("{a} 正在用麦克风或摄像头", { a: users.join(", ") }) : t("别的软件正在用麦克风或摄像头");
  document.getElementById("hero-map").dataset.half = clock.half;
  setText(document.getElementById("hero-digits"), fmtClock(clock.left));
  setText(document.getElementById("hero-mode-tag"), clock.half ? `专注 ${state.desk.minutes} 分钟，休息 ${state.desk.break_minutes} 分钟` : state.config.strategy === "fixed" ? "固定时间提醒" : "按用眼负荷计时");

  const tasks = state.desk.tasks || [];
  const activeTask = state.desk.active_task >= 0 ? tasks[state.desk.active_task] : null;
  const tagEl = document.getElementById("hero-focus-task");
  if (activeTask && !activeTask.done) {
    setText(tagEl, "当前：{a}", { a: activeTask.text });
    tagEl.classList.remove("hidden");
  } else {
    tagEl.classList.add("hidden");
  }

  setText(document.getElementById("btn-pause"), live.paused ? "▶" : "❚❚");
  document.getElementById("btn-pause").classList.toggle("active", live.paused);
  document.getElementById("btn-focus").classList.toggle("active", live.focus_left > 0);

  // Under the big clock is its own way there and back: the pomodoro's while that counts, else the round of the eyes
  const { total } = state.desk;
  const gone = clock.half === "back" ? 0 : total - clock.left;
  document.getElementById("hero-rail-fill").style.width = `${Math.min(100, Math.round((clock.half ? gone / total : progress) * 100))}%`;
  const debtRatio = clock.half ? 0 : Math.max(0, 1 - (st.cap_ratio ?? 1));
  const debtRail = document.getElementById("hero-rail-debt");
  if (debtRatio > 0.01) {
    debtRail.style.width = `${Math.round(debtRatio * 100)}%`;
    debtRail.classList.remove("hidden");
  } else {
    debtRail.classList.add("hidden");
  }
  setText(document.getElementById("hero-elapsed"), clock.half ? `已过 ${fmtClock(gone)}` : `已用 ${fmtClock(live.streak)}`);
  setText(document.getElementById("hero-target"), clock.half ? `共 ${fmtClock(total)}` : `目标 ${fmtClock(live.target)}`);

  ui.legible ??= keepLegible(document.getElementById("hero-map"), [
    ...document.querySelectorAll("#hero-map .hero-line"),
  ].map((el) => [el, el.id === "hero-digits" ? 1.4 : 1.9])); // large figures need less
  const picture = `${theme}|${view.scene.id}|${view.phase}|${view.season}`;
  if (picture !== ui.lastPicture) ui.legible((ui.lastPicture = picture));
}

/** The chosen layout, or what 沉浸 opens into after a click. */
function arrange(state = ui.state) {
  const chosen = state.config?.home_layout || "even";
  if (chosen !== "immerse") ui.opened = false;
  const layout = chosen === "immerse" && ui.opened ? "wide" : chosen;
  document.body.classList.toggle("immersed", layout === "immerse" && ui.view === "main");
  document.body.classList.toggle("can-immerse", chosen === "immerse" && ui.opened);
  document.getElementById("hero-map").title = chosen !== "immerse" ? "" : t(ui.opened ? "点一下画面，只看景色" : "点一下画面，看全部");
  const main = document.getElementById("view-main");
  if (main.dataset.layout === layout) return;
  main.dataset.layout = layout;
  // 赏景 has the curves in a card of their own above the widget's, the others under the scene
  const grid = document.getElementById("signals-grid");
  if (layout === "view") document.getElementById("signals-card").append(grid);
  else document.getElementById("cam-strip").before(grid);
  renderInsights(state);
  fitNote();
}

const AWAY_MS = 10000;
/** Back to the landscape without a sound, for when nobody is looking. */
function settle() {
  if (!ui.opened) return;
  ui.opened = false;
  arrange();
}

/** Stops the landscape while the window is hidden, and on a Mac also while nobody uses it. */
function nap() {
  if (!isMac(ui.state)) return document.body.classList.toggle("asleep", document.hidden);
  sleepPage(dozes({
    now: Date.now(), touched: ui.touched, leftAt: ui.leftAt, hidden: document.hidden, focused: document.hasFocus(),
    watching: Boolean(ui.resting || document.querySelector(".vista-view") || (innerHeight >= screen.height && innerWidth >= screen.width)),
  }));
}
function touched(ev) {
  if (ev?.type === "pointermove") {
    const at = `${ev.screenX},${ev.screenY}`;
    if (at === ui.pointerAt) return; // the page moved under a pointer at rest
    ui.pointerAt = at;
  }
  ui.touched = Date.now();
  if (document.body.classList.contains("asleep")) nap();
}

/** 沉浸: `on` closes everything but the landscape, off opens it. */
function immerse(on) {
  if (ui.view !== "main" || ui.state?.config?.home_layout !== "immerse" || ui.opened !== on) return;
  ui.opened = !on;
  playOpen(themeId(ui.state.desk.theme), !on);
  arrange();
  replay(document.getElementById("view-main"), "view-enter");
}

const LAYOUTS = [
  ["immerse", "沉浸", "只有景色和时间；点画面展开，再点一下或离开 10 秒收回"],
  ["view", "赏景", "整幅景色铺满上方，其他往下排"],
  ["wide", "宽景", "景色占大半，信息仍在一屏里"],
  ["even", "均衡", "景色和信息各占一半"],
  ["info", "信息", "景色收成一条，多看数据和统计"],
];

/** The curves of the screen analysis. Their card in 赏景 is always there, also during a break. */
function updateCharts(state, theme) {
  const show = state.desk.show_charts !== false || document.getElementById("view-main").dataset.layout === "view";
  document.getElementById("signals-grid").classList.toggle("hidden", !show);
  if (!show) return;
  const { live, signals: sig } = state;
  const vals = sig.values || [null, null, null, null];
  const pctStr = (v) => (v == null ? "—" : `${Math.round(v * 100)}%`);
  setText(document.getElementById("m-val-0"), live.level_label || "适中");
  setText(document.getElementById("m-val-1"), pctStr(vals[1]));
  setText(document.getElementById("m-val-2"), pctStr(vals[2]));
  setText(document.getElementById("m-val-3"), pctStr(vals[3]));
  setText(document.getElementById("m-val-4"), dimCell(state.dim));
  const colors = sparkColors(theme);
  for (let i = 0; i < 5; i++) {
    setHTML(document.getElementById(`m-spark-${i}`), renderSparkSVG(sig.history, i, colors[i], theme));
  }
}

function updateMainBody(state) {
  const theme = themeId(state.desk.theme);
  updateCharts(state, theme);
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
    const pom = live.rest.pomodoro; // the ring counts its last seconds
    if (!pom && left > 0 && left <= 5 && left !== ui.lastRestTick) {
      ui.lastRestTick = left;
      playApproachingEnd(theme, left);
    } else if (left > 5) {
      ui.lastRestTick = -1;
    }
    const pet = document.getElementById("rest-pet");
    const petOn = state.config.pet !== false;
    mountPet(pet, theme, live, petOn);
    // The buttons stay the same ones from second to second, or a click between two of them would be lost
    const { milestone } = live.rest;
    const { minutes } = state.desk;
    const ambience = state.desk.sound === false || !left || !SCAPES[theme] ? null : live.rest.ambience;
    const [go, stop] = pom ? [[milestone ? "开始专注" : "跳过休息，开始专注", "complete"], ["结束番茄钟", "stop"]] : [[milestone ? "结束休息" : "提前结束", "complete"], ["中断", "interrupt"]];
    setHTML(document.getElementById("rest-body"), `
      ${petOn ? "" : `<div class="rest-orb"><span style="font-size:32px;">${activityIcon(live.rest.activity)}</span></div>`}
      ${pom ? `<div class="rest-kind">${milestone ? "番茄钟休息结束" : "番茄钟休息"}</div>` : ""}
      <div class="rest-clock"></div>
      <div style="font-size:19px;font-weight:700;">${esc(live.rest.activity)}</div>
      <div style="max-width:420px;opacity:0.84;font-size:13.5px;">${esc(live.rest.guide)}</div>
      ${ambience ? `<div style="font-size:12px;opacity:0.84;">不用看着倒计时，结束时会响一声</div>` : ""}
      <div class="rest-note" style="font-size:12px;opacity:0.7;"></div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn-primary" data-ract="${go[1]}">${go[0]}</button>
        <button class="btn-ghost" data-ract="${stop[1]}">${stop[0]}</button>
        ${ambience == null ? "" : `<button class="btn-ghost" data-ract="sound">${ambience ? "关掉背景音" : "放背景音"}</button>`}
      </div>`);
    setText(document.querySelector("#rest-body .rest-clock"), fmtClock(left));
    setText(document.querySelector("#rest-body .rest-note"), pom
      ? (milestone ? `回来操作电脑，就开始 ${minutes} 分钟专注` : `你回来后，自动开始 ${minutes} 分钟专注`)
      : milestone ? (live.rest.elapsed < state.config.effective_break_s ? `歇满 ${state.config.effective_break_s} 秒，用眼时间就重新计算` : "休息够了，回来操作就会自动结束") : `已休息 ${live.rest.elapsed} 秒，共 ${live.rest.target} 秒`);
    return;
  }
  restBox.classList.add("hidden");
  workBox.classList.remove("hidden");
  ui.lastRestTick = -1;

  updateHero(state);

  setText(document.getElementById("scene-tile"), taskIcon(live.scene || live.coarse_task));
  setText(document.getElementById("scene-title"), sig.scene?.title || live.coarse_task);
  const subParts = [sig.scene?.evidence, sig.scene?.detail].filter(Boolean);
  setText(document.getElementById("scene-sub"), subParts.join(" · ") || "根据当前应用和操作判断");

  const fix = document.getElementById("scene-fix");
  fix.classList.toggle("hidden", !sig.scene?.can_correct);
  fix.classList.toggle("is-asking", Boolean(sig.scene?.unsure));
  if (document.activeElement !== fix) {
    setHTML(fix, `<option value="">${sig.scene?.unsure ? "在做什么？" : "不对？"}</option>${(state.scene_choices || []).map((t) => `<option value="${t}">${t}</option>`).join("")}`);
  }

  // Told once is a hint; the button makes it hold for this app from now on.
  const pin = document.getElementById("scene-pin");
  pin.classList.toggle("hidden", !sig.scene?.pin);
  Object.assign(pin.dataset, { app: sig.scene?.pin || "", kind: sig.scene?.title || "" });
  setText(pin, `这个应用一直算「${sig.scene?.title}」`);

  const mac = isMac(state);
  const closeBtn = document.querySelector('#win-controls [data-win="close"]');
  if (closeBtn) closeBtn.title = t(mac ? "隐藏到菜单栏" : "隐藏到托盘");
  const capBtn = document.getElementById("btn-toggle-capture");
  capBtn.classList.remove("hidden");
  const showCharts = state.desk.show_charts !== false;
  setText(document.getElementById("btn-toggle-charts"), showCharts ? "收起曲线" : "显示曲线");
  const permDenied = mac && Boolean(sig.permission_denied);
  const blind = document.getElementById("blind-note"); // why three of the four numbers are missing
  blind.classList.toggle("hidden", !permDenied && !sig.paused);
  let capLabel = sig.capture_requested ? "正在分析屏幕" : "开启屏幕分析";
  if (permDenied) {
    setHTML(
      blind,
      `<span>没有录屏权限，其他功能照常。打开权限后无需重开，回到这里再点一次「开启屏幕分析」即可。</span> <button type="button" class="btn-ghost" id="btn-open-screen-perm" style="padding:3px 9px;font-size:12px;margin-left:6px;">打开录屏权限设置</button>`
    );
  } else if (sig.paused) {
    setHTML(blind, `<span translate="no">${esc(t("没有在分析画面：{a}", { a: t(macText(sig.paused, mac)) }))}</span>`);
    capLabel = "屏幕分析暂停中";
  }
  setText(capBtn, capLabel);

  setHTML(document.getElementById("cam-strip"), showCharts ? cameraStrip(state.camera, mac) : "");

  const pace = paceLines(live);
  for (const [id, text] of [["pace-pill", pace.name], ["pace-speed", pace.speed], ["pace-when", { focus: live.stamina.overtime ? pace.when : "番茄钟到点再休息", break: "现在就可以休息" }[bigClock(state).half] ?? pace.when], ["brief-pace", pace.name]])
    setText(document.getElementById(id), text);
  const gauge = document.getElementById("pace");
  gauge.dataset.level = pace.level;
  gauge.title = t(pace.help);
  gauge.classList.toggle("is-still", pace.still);
  document.getElementById("pace-mark").style.left = `${Math.round(paceMark(live.pace.speed) * 100)}%`; // whole steps: it glides for a second, and tiny ones never let the page rest

  updateLoadShares(theme, (live.shares || []).filter((s) => s.ratio > 0.005));

  const why = pace.why || live.reason || "正在根据画面和操作估算。";
  setText(document.getElementById("reason-box"), why);
  const debtBanner = document.getElementById("debt-banner");
  if (st.debt_note && !pace.why && !why.includes(st.debt_note)) {
    setText(debtBanner, st.debt_note);
    debtBanner.classList.remove("hidden");
  } else {
    debtBanner.classList.add("hidden");
  }

  setHTML(document.getElementById("stats-strip"), `
    <span>今日用眼<b>${fmtDur(live.daily)}</b></span>
    <span>有效休息<b>${live.today_effective} 次</b></span>
    <span>上次休息<b>${live.last_break ? fmtDur(live.last_break.seconds) : "暂无"}</b></span>
  `);

  const brief = { today: fmtDur(live.daily), rests: `${live.today_effective} 次` };
  for (const [k, v] of Object.entries(brief)) setText(document.getElementById(`brief-${k}`), v);

  setHTML(document.getElementById("footer-ornament"), renderOrnament(theme));
  const ch = live.choice || { name: "室内远眺", seconds: 70 };
  setText(document.getElementById("proposal-icon"), activityIcon(ch.name));
  setText(document.getElementById("proposal-name"), `${ch.name} · ${ch.seconds} 秒`);
  setText(document.getElementById("brief-rest"), `建议休息：${ch.name} ${ch.seconds} 秒`);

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
    seg.title = t(`${loadName(s.name)} ${Math.round(s.ratio * 100)}%`);
  });
  setHTML(
    document.getElementById("load-legend"),
    shares
      .map((s) => `<span><i style="background:${loadColor(theme, s.name)}"></i>${esc(loadName(s.name))} <b>${Math.round(s.ratio * 100)}%</b></span>`)
      .join("")
  );
}

function updateBanners(state) {
  const live = state.live;
  const retEl = document.getElementById("inline-return-banner");
  if (live.pending_return) {
    const mins = Math.max(1, Math.round(live.pending_return.away_s / 60));
    setHTML(retEl, `
      ${live.pending_return.seen ? `<span>你离开了约 <b>${mins} 分钟</b>，去放松眼睛了吗？</span>` : `<span>刚才约 <b>${mins} 分钟</b> 没操作电脑，是去休息了吗？</span>`}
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

/** Used modules first and in their order on the widget; the rest follow. */
function updateChips(desk) {
  if (ui.chipSorter?.active) return;
  const cur = attachedModules(desk);
  const keys = [...cur, ...Object.keys(MODULES).filter((k) => !cur.includes(k))];
  const box = document.getElementById("widget-attach-chips");
  const html = keys
    .map((k) => `<button class="chip-toggle ${cur.includes(k) ? "on" : ""}" data-attach-chip="${k}">${cur.includes(k) ? "✓" : "+"} ${MODULES[k].label}</button>`)
    .join("");
  setHTML(box, html);
}

function showScale(scale) {
  const pct = Math.round(scale * 100);
  document.getElementById("widget-scale").value = pct;
  setText(document.getElementById("widget-scale-val"), `${pct}%`);
}

/** The note grows with its text inside a card of fixed height, but always leaves room for the to-dos. */
function fitNote() {
  const note = document.getElementById("quick-note");
  const list = document.getElementById("todo-list");
  if (!list.offsetParent) return;
  // Beside the to-dos the note takes the whole height. A limit measured there would be too tall once it is below them again.
  const pair = getComputedStyle(note.closest(".notes"));
  const beside = pair.display === "flex" && pair.flexDirection === "row";
  if (beside || matchMedia("(max-width: 1019px)").matches) {
    note.style.maxHeight = ui.noteFit = "";
    return;
  }
  const card = note.closest(".desk-card");
  const key = [note.value, list.innerHTML, card.clientWidth, card.clientHeight].join("|");
  if (key === ui.noteFit) return;
  ui.noteFit = key;
  note.style.maxHeight = "68px"; // measured at its smallest, the pair cannot overflow the card
  const room = list.offsetHeight + note.offsetHeight;
  const rows = [...list.children];
  const need = rows.length ? rows.at(-1).offsetTop + rows.at(-1).offsetHeight - rows[0].offsetTop : 0;
  note.style.maxHeight = `${Math.round(Math.max(68, room * 0.45, room - Math.max(90, need + 6)))}px`;
}

function updatePomodoro({ desk, config }) {
  setText(document.getElementById("desk-rounds"), `今日 ${desk.rounds || 0} 轮`);

  ui.pomTabs.update(desk);
  ui.pomDial.update({ ...desk, theme: themeId(desk.theme) });
  const half = ui.pomTabs.half();
  setHTML(document.getElementById("pom-presets"), PRESETS[half].map((m) => `<button class="chip-toggle" data-pom-min="${m}">${m}</button>`).join(""));
  document.querySelectorAll("[data-pom-min]").forEach((b) => {
    b.classList.toggle("on", Number(b.dataset.pomMin) === (half === "break" ? desk.break_minutes : desk.minutes));
    b.disabled = desk.running || desk.waiting;
  });
  const said = pomButtons(desk);
  const skip = document.getElementById("btn-pom-skip");
  setText(document.getElementById("btn-pom-toggle"), said.toggle);
  if (said.skip) setText(skip, said.skip);
  skip.classList.toggle("hidden", !said.skip);

  const remind = document.getElementById("pom-remind");
  const mode = config.pom_remind || "smart";
  if (document.activeElement !== remind) remind.value = mode;
  setText(document.getElementById("pom-remind-help"), POM_REMIND_HELP[mode]);
}

function updateDesk(state) {
  const desk = state.desk;
  const theme = themeId(desk.theme);
  updatePomodoro(state);
  if (desk.running && desk.left > 0 && desk.left <= 5 && desk.left !== ui.lastPomTick) {
    ui.lastPomTick = desk.left;
    playApproachingEnd(theme, desk.left);
  } else if (!desk.running || desk.left > 5) {
    ui.lastPomTick = -1;
  }

  const tasks = desk.tasks || [];
  const doneCount = tasks.filter((t) => t.done).length;
  setText(document.getElementById("todo-count"), `${doneCount} / ${tasks.length}`);
  const todoHTML = tasks.length
    ? tasks
        .map(
          (t, i) => `
      <div class="todo-item ${ui.popTodo === i ? "pop" : ""} ${t.done ? "is-done" : ""} ${desk.active_task === i && !t.done ? "is-focus" : ""}" data-tidx="${i}">
        <button class="todo-check" data-tact="toggle">${t.done ? "✓" : ""}</button>
        <span class="todo-text">${own(esc(t.text))}</span>
        ${!t.done ? `<button class="todo-act" data-tact="focus" title="设为当前专注事项">${desk.active_task === i ? "★" : "☆"}</button>` : ""}
        <button class="todo-act" data-tact="delete" title="删除">×</button>
      </div>`
        )
        .join("")
    : `<div class="scene-sub" style="text-align:center;padding:14px 4px;">暂无待办</div>`;
  setHTML(document.getElementById("todo-list"), todoHTML);
  setHTML(
    document.getElementById("todo-foot"),
    ui.cleared ? `<span>已清除 ${ui.cleared} 条</span><button class="link-btn" data-todo="undo">撤销</button>`
      : doneCount ? `<button class="link-btn" data-todo="clear">清除已完成（${doneCount}）</button>` : ""
  );
  ui.popTodo = -1;

  const noteEl = document.getElementById("quick-note");
  if (!ui.noteDirty && document.activeElement !== noteEl && noteEl.value !== (desk.note || "")) {
    noteEl.value = desk.note || "";
  }

  fitNote();
  updateChips(desk);
  if (!ui.scaling) showScale(desk.scale ?? 1);

  const stage = document.getElementById("widget-preview-stage");
  const wData = artOf(state.live, desk);
  if (ui.widgetPrevTheme !== theme || !stage.firstElementChild) {
    ui.widgetPrevTheme = theme;
    stage.innerHTML = say(`<div class="w-art">${renderSculpturalWidget(theme, wData)}<div class="pet-host"></div></div>`);
  }
  patchSculpturalWidget(stage.querySelector(".sculpt-svg"), theme, wData);
  seatOnWidget(stage.querySelector(".pet-host"), theme, state.live, state.config.pet !== false);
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
    </ul>
    ${an.week?.use_s ? '<button class="btn-ghost recap-picture" data-week="open">做成本周小结图</button>' : ""}`;
}

const HOUR_VIEWS = {
  load: { name: "用眼量", help: "额外负担：看小字、画面偏亮、操作密集等让眼睛更累，折算成时间叠在上面。" },
  intensity: { name: "费眼程度", help: "柱子越高越费眼。1.4 倍表示用 1 分钟，相当于平常看 1.4 分钟。" },
  accept: { name: "休息意愿", help: "这个时段提醒你时，你愿意去休息的比例。" },
};

/** Column heights are fractions of the plot; `parts` stack from the baseline up. */
function hourColumns(prof, metric, today) {
  const at = (list, h) => Number(list?.[h]) || 0;
  if (metric !== "load") {
    const list = metric === "accept" ? prof.accept_rate : prof.intensity;
    // Load is never below the time itself, so 1× is the floor and only the excess is drawn.
    const top = metric === "accept" ? 1 : Math.max(1.5, ...(list || []).map((v) => Number(v) || 0));
    return {
      top: metric === "accept" ? "100%" : `${top.toFixed(1)} 倍`,
      cols: Array.from({ length: 24 }, (_, h) => {
        const v = list?.[h];
        if (v == null) return { parts: [], tip: "记录还不够" };
        return metric === "accept"
          ? { parts: [v], tip: `${Math.round(v * 100)}% 愿意休息` }
          : { parts: [(v - 1) / (top - 1)], tip: `费眼程度 ${v.toFixed(2)} 倍` };
      }),
    };
  }
  const load = prof.avg_hours || today || [];
  const rows = Array.from({ length: 24 }, (_, h) => {
    const use = at(prof.avg_use_s, h);
    return use ? { use, extra: at(prof.avg_extra_s, h) } : { use: at(load, h), extra: 0, old: true };
  });
  const top = Math.max(900, Math.ceil(Math.max(...rows.map((r) => r.use + r.extra)) / 900) * 900);
  return {
    top: fmtMins(top),
    cols: rows.map((r) => {
      if (!r.use) return { parts: [], tip: "没有记录" };
      const tip = r.old ? `总负荷 ${fmtDur(r.use)}` : `用眼 ${fmtDur(r.use)} · 额外负担 +${fmtDur(r.extra)}`;
      return { parts: [r.use / top, r.extra / top], tip };
    }),
  };
}

function hoursCard(state) {
  const an = state.analytics;
  const prof = (ui.profileRange === 30 ? an.peak_30 : an.peak_7) || an.peak_7 || {};
  const metric = ui.profileMetric;
  const view = HOUR_VIEWS[metric];
  const [base, over] = pairColors(state.desk.theme);
  const { cols, top } = hourColumns(prof, metric, an.today_hours);
  const peaks = new Set(prof.peaks || []);
  const hh = (h) => String(h).padStart(2, "0");
  const bars = cols
    .map(({ parts, tip }, h) => {
      const fills = parts
        .map((v, i) => (v > 0.004 ? `<i style="height:${Math.max(1.5, v * 100).toFixed(1)}%;background:${i ? over : base}"></i>` : ""))
        .reverse()
        .join("");
      return `<div class="bar24-col ${peaks.has(h) ? "peak" : ""}" data-tip="${hh(h)}:00–${hh(h + 1)}:00 · ${tip}" style="--i:${h}">
        <div class="bar24-plot"><div class="bar24-fill">${fills}</div></div>
        <span class="bar24-lbl">${h % 4 === 0 || peaks.has(h) ? hh(h) : ""}</span>
      </div>`;
    })
    .join("");
  const legend = metric === "load"
    ? `<span><i style="background:${base}"></i>用眼时长</span><span><i style="background:${over}"></i>额外负担</span>`
    : "";
  return `
    <div class="desk-head"><h3>分时用眼统计</h3>${seg("prange", [[7, "近 7 天"], [30, "近 30 天"]], ui.profileRange)}</div>
    <div class="hours-sub">
      <span class="scene-sub">最费眼的时段：<b>${esc(prof.peak_text || "统计中")}</b></span>
      ${seg("pmetric", Object.entries(HOUR_VIEWS).map(([k, v]) => [k, v.name]), metric)}
    </div>
    <div class="bar24" data-top="${top}">${bars}</div>
    <div class="load-legend hours-legend">${legend}<span class="scene-sub">${metric === "load" ? "每小时平均。" : ""}${view.help}</span></div>`;
}

/** What a stretch of work cost beyond its length, in words. */
function extraLoad(delta = {}) {
  const parts = ["near", "glare", "dynamic", "interaction"]
    .filter((k) => delta[k] >= 5)
    .sort((a, b) => delta[b] - delta[a])
    .map((k) => `${PLAIN_DOM[k]} +${fmtDur(delta[k])}`);
  return parts.length ? `额外负担：${parts.join("，")}` : "没有明显的额外负担";
}

function timelineCard(state) {
  const an = state.analytics;
  const theme = themeId(state.desk.theme);
  const tlItems = (ui.tlScope === "round" ? an.timeline_round : an.timeline_today) || [];
  if (tlItems.length && !tlItems.some((e) => e.id === ui.selectedTlId)) ui.selectedTlId = tlItems[0].id;
  const selected = tlItems.find((e) => e.id === ui.selectedTlId) || null;
  const segments = tlItems.filter((e) => e.kind === "segment");
  const maxDur = Math.max(60, ...segments.map((e) => e.duration_s || 0));
  const nameOf = (e) => e.scene || e.task;
  const sums = {};
  for (const e of segments) sums[nameOf(e)] = (sums[nameOf(e)] || 0) + (e.duration_s || 0);
  const totals = Object.entries(sums).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const choices = state.scene_choices || TASK_CHOICES;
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
          <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${pct}%;background:${taskColor(theme, nameOf(item))}"></div></div>
          <span><b>${esc(nameOf(item))}</b> ${item.user_label ? "✓" : ""}</span>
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
                      ? `<div><b>${esc(selected.start_label)} · ${esc(nameOf(selected))}</b>（${fmtDur(selected.duration_s)}）</div>
                         <div style="margin-top:4px;color:var(--muted);">
                           ${extraLoad(selected.load_delta)}
                         </div>
                         ${(selected.notes || []).length ? `<div style="margin-top:4px;">${selected.notes.map((n) => `<div>• ${esc(n)}</div>`).join("")}</div>` : ""}
                         <div class="tl-fb-row">
                           <button class="btn-ghost" data-annotate="${selected.id}" data-alabel="correct" style="padding:4px 9px;font-size:12px;">识别准确</button>
                           <select class="field-input" data-annotate-pick="${selected.id}" style="padding:3px 6px;font-size:12px;">
                             <option value="">改为…</option>${choices.filter((t) => t !== nameOf(selected)).map((t) => `<option value="${t}">${t}</option>`).join("")}</select>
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
      return `<div class="accept-row"><span>${esc(r.label)}</span>
        <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${pct}%;background:var(--accent)"></div></div>
        <b>${pct}%</b><span class="tl-time">${r.resolved || 0} 次</span></div>`;
    })
    .join("");
  return `${recapCard(state)}
    <div class="desk-head" style="margin-top:18px;"><h3>什么时候提醒，你更愿意休息</h3></div>
    <div class="accept-rows">${rows || '<span class="scene-sub">有提醒记录后显示。</span>'}</div>`;
}

const INSIGHT_CARDS = {
  recap: recapCard, habits: habitsCard, hours: hoursCard, timeline: timelineCard, scenes: sceneTimeCard, check: checkCard, timing: timingCard, learn: learnCard,
  apps: (state) => appsCard(state, pairColors(state.desk.theme), ui.allApps, knownAppNames(state)),
};

/** Fill the insight cards on whichever page shows them; cards hidden by the layout are skipped. */
function renderInsights(state) {
  if (ui.view === "settings") return;
  document.querySelectorAll(`#view-${ui.view} [data-insight]`).forEach((el) => {
    if (ui.view === "analytics" || el.offsetParent !== null) setHTML(el, INSIGHT_CARDS[el.dataset.insight](state));
  });
}

async function onInsightChange(ev) {
  const pick = ev.target.closest("[data-annotate-pick]");
  if (!pick?.value) return;
  const label = pick.value;
  pick.blur();
  playTodoCheck(themeId(ui.state?.desk?.theme), true);
  await dispatch("annotate_timeline", { entry_id: Number(pick.dataset.annotatePick), label });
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
  } else if (hit("apps") === "open") {
    ui.setPage = "camera";
    document.querySelector('[data-nav="settings"]').click();
  } else if (hit("apps")) {
    ui.allApps = hit("apps") === "all";
    renderInsights(ui.state);
  } else if (hit("week")) {
    playOpen(themeId(ui.state.desk.theme));
    openWeek(ui.state);
  } else if (hit("cam")) {
    await cameraClick(ev, { dispatch }, () => {});
  }
}

function growBars(on) {
  if (on) document.querySelectorAll(".bar24").forEach((el) => replay(el, "grow"));
}

const progress = (m, min, unit) => `已有 ${m?.samples || 0} ${unit}${(m?.samples || 0) < (m?.min_samples || min) ? `，到 ${m?.min_samples || min} 次后启用` : ""}`;

// The cards that go wherever there is room, from top to bottom.
const LOOSE = ["scenes", "check", "timing", "learn"];

function renderAnalyticsView(state) {
  const host = document.getElementById("view-analytics");
  const card = (id) => `<section class="desk-card" data-insight="${id}"></section>`;
  if (!host.querySelector(".analytics-grid")) {
    host.innerHTML = `<div class="analytics-grid">
      <div class="analytics-col">${["recap", "timeline", "apps"].map(card).join("")}</div>
      <div class="analytics-col">${["hours", ...LOOSE].map(card).join("")}</div>
    </div>`;
  }
  renderInsights(state);
  // Not while somebody reads: only for another width, or when a card has come, gone or grown by several lines.
  const { timing_rows: moments = [], scenes = {}, checkin } = state.analytics;
  const { rows = [] } = state.camera?.apps || {};
  const shape = [host.clientWidth, state.config.camera, rows.length > 1 && Math.min(rows.length, 6), checkin?.count > 0, moments.length, Object.keys(scenes).length >> 2].join();
  if (shape !== ui.columns) {
    ui.columns = shape;
    evenColumns(host);
  }
}

/** Share out the loose cards so that both columns end at about the same height. */
function evenColumns(host) {
  const columns = [...host.querySelectorAll(".analytics-col")];
  const cards = LOOSE.map((id) => host.querySelector(`[data-insight="${id}"]`));
  const single = columns[0].offsetLeft === columns[1].offsetLeft;
  const tall = (el) => el.offsetHeight && el.offsetHeight + 14;
  const [left, right] = columns.map((c) => [...c.children].filter((el) => !cards.includes(el)).reduce((sum, el) => sum + tall(el), 0));
  const uneven = (way) => Math.abs(left - right + cards.reduce((sum, el, i) => sum + (way & (1 << i) ? tall(el) : -tall(el)), 0));
  const ways = [...Array(2 ** cards.length).keys()];
  const best = single ? 0 : ways.reduce((a, b) => (uneven(b) < uneven(a) ? b : a));
  cards.forEach((el, i) => columns[best & (1 << i) ? 0 : 1].append(el));
}

/** How often a reminder was welcome, by the moment it came. */
function timingCard(state) {
  const an = state.analytics;
  return `
    <div class="desk-head">
      <h3>什么时候提醒，你更愿意休息</h3>
      <small>以后会优先选这些时候</small>
    </div>
    <table class="data-table">
      <thead><tr><th>时机</th><th>愿意休息</th><th>提醒过</th><th>最早什么时候提醒</th></tr></thead>
      <tbody>
        ${(an.timing_rows || [])
          .map(
            (r) => `<tr>
              <td>${esc(r.label)}</td>
              <td><b>${Math.round((r.posterior ?? 0) * 100)}%</b></td>
              <td>${r.resolved || 0} 次</td>
              <td>${r.trigger === "threshold" || r.pre_due_gate > 1 ? "到时间再提醒" : `负荷到 ${Math.round((r.pre_due_gate ?? 0.85) * 100)}%`}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>`;
}

function learnCard(state) {
  const ml = state.analytics.ml || {};
  return `
    <div class="desk-head">
      <h3>软件学到了什么</h3>
      <small>${esc(ml.mode || "只学习，不改变提醒")}</small>
    </div>
    <div class="ml-card-item">
      <b>你会不会接受提醒</b> · ${progress(ml.accept, 20, "次回应")}
      <div class="scene-sub">${ml.accept?.accuracy != null ? `猜对了 ${Math.round(ml.accept.accuracy * 100)}%` : "记录够了才会开始判断"}</div>
    </div>
    <div class="ml-card-item">
      <b>你适合多久休息一次</b> · ${progress(ml.threshold, 15, "次休息")}
      <div class="scene-sub">建议间隔为你设定时间的 ${Math.round((ml.last_threshold_mult ?? 1) * 100)}%</div>
    </div>
    <div class="ml-card-item">
      <b>你在做什么</b> · 你确认或改过 ${ml.task?.samples || 0} 段
      <div class="scene-sub">认错时，在使用时间线里点那一段就能改</div>
    </div>`;
}

/** Today's time per scene. */
function sceneTimeCard(state) {
  const theme = themeId(state.desk.theme);
  const rows = Object.entries(state.analytics.scenes || {})
    .map(([name, hours]) => [name, Object.values(hours).reduce((a, b) => a + b, 0)])
    .filter(([, v]) => v >= 30)
    .sort((a, b) => b[1] - a[1]);
  const top = rows[0]?.[1] || 1;
  return `<div class="desk-head"><h3>今天的时间花在哪</h3><small>按天保存，只存时长</small></div>
    ${rows.length ? `<div class="scene-time">${rows.map(([t, v]) => `<span>${taskIcon(t)} ${esc(t)}</span><div class="tl-bar-track"><div class="tl-bar-fill" style="width:${Math.max(3, (v / top) * 100).toFixed(0)}%;background:${taskColor(theme, t)}"></div></div><b>${fmtMins(v)}</b>`).join("")}</div>` : '<div class="scene-sub">用上几分钟后，这里会列出每种场景的时长。</div>'}`;
}

/** Does the load estimate agree with what the eyes say? */
function checkCard(state) {
  const c = state.analytics.checkin;
  if (!c) return "";
  const most = Math.max(1, ...c.table.flat());
  const names = ["不累", "有点累", "很累"];
  const verdict = c.ready
    ? `估算和你的感受对得上 <b>${Math.round((c.match ?? 0) * 100)}%</b>，只看时长是 ${Math.round((c.time_match ?? 0) * 100)}%。${(c.match ?? 0) > (c.time_match ?? 0) + 0.03 ? "看画面和操作确实更准。" : "目前还没比只看时长更准。"}${Math.abs(c.gain - 1) >= 0.05 ? `画面的影响已按你调到 ${Math.round(c.gain * 100)}%。` : ""}`
    : `已回答 ${c.count} 次，满 ${c.need} 次后告诉你准不准。`;
  return `<div class="desk-head"><h3>负荷估得准不准</h3><small>偶尔问一句「眼睛累吗」来核对</small></div>
    <div class="scene-sub">${verdict}</div>
    ${c.count ? `<div class="check-grid"><span></span>${names.map((n) => `<span>${n}</span>`).join("")}${["估算：轻", "估算：中", "估算：重"].map((n, i) => `<span>${n}</span>${c.table[i].map((v, j) => `<span class="cell ${i === j ? "hit" : ""}" style="--v:${Math.round((v / most) * 46)}">${v || "·"}</span>`).join("")}`).join("")}</div><div class="scene-sub" style="margin-top:6px;">落在框里的越多，说明估得越准。</div>` : ""}`;
}

/** The settings by what they are about: id, name, icon. */
const SET_PAGES = [
  ["remind", "提醒与休息", "M12 7v5l3.500 2M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 0 0 0-17"],
  ["look", "外观", "M4 5.500h16v13H4zM4 16l4.500-5 3.500 4 2.500-2.500L20 17M15.500 9.200h.01"],
  ["screen", "屏幕", "M3.500 5h17v11.500h-17zM9 20h6M12 16.500V20"],
  ["camera", "摄像头", "M3.500 7h11.500v10H3.500zM15 11l5.500-3v8L15 13"],
  ["apps", "应用", "M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM16.500 13.500v6M13.500 16.500h6"],
  ["general", "通用", "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"],
];

/** Every page of the settings stays in the document; only one shows. */
function openSettings(id) {
  ui.setPage = SET_PAGES.some(([k]) => k === id) ? id : "remind";
  document.querySelectorAll("[data-set-page]").forEach((b) => b.setAttribute("aria-selected", b.dataset.setPage === ui.setPage));
  document.querySelectorAll(".set-page").forEach((p) => p.classList.toggle("hidden", p.id !== `set-${ui.setPage}`));
}

/** Rows that do nothing while the switch they hang on is off. */
const greyOut = () =>
  document.querySelectorAll("[data-needs]").forEach((row) => {
    const ctrl = document.getElementById(`cfg-${row.dataset.needs}`);
    if (ctrl) row.inert = !ctrl.checked;
  });

async function refreshMacStartup(state) {
  const info = await tauriCall("get_startup_status");
  if (!info || !info.status) return;
  ui.macStartupStatus = info.status;
  if (info.status !== state?.startup_status) {
    await dispatch("sync_startup", { status: info.status, error: "" });
  }
}

async function setMacStartup(enabled) {
  const res = await tauriCall("set_startup_enabled", { enabled });
  if (!res) return;
  ui.macStartupStatus = res.status || "";
  const errText = res.error ? "macOS 没有允许修改开机启动项" : "";
  await dispatch("sync_startup", { startup: enabled, status: ui.macStartupStatus, error: errText });
  if (errText) settingsNote(errText);
  else if (enabled && ui.macStartupStatus === "requiresApproval") settingsNote("需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动");
  else settingsNote("已自动保存");
}

function renderSettingsView(state) {
  const host = document.getElementById("view-settings");
  const c = state.config || {};
  const presets = state.sound_presets || [];
  const curTheme = themeId(state.desk?.theme);
  const mac = isMac(state);
  const names = knownAppNames(state);
  const macStatus = ui.macStartupStatus || state.startup_status || "";
  const macStartupExternalOff = mac && Boolean(c.startup) && Boolean(macStatus) && macStatus !== "enabled";
  const startupChecked = mac && macStatus ? macStatus === "enabled" : Boolean(c.startup);
  const startupSub = mac
    ? state.startup_error ||
      (macStatus === "requiresApproval"
        ? "需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动"
        : macStartupExternalOff
        ? "你在系统设置里关闭了开机自启，软件不会自动重新打开。如需恢复，请重新勾选或在系统设置中开启"
        : "安静地待在菜单栏，上次开着的摆件会回到原来的位置")
    : state.startup_error || "安静地待在托盘，上次开着的摆件会回到原来的位置";

  const stepField = (id, label, val, min, max, step, unit = "", sub = "") => `
    <div class="form-row">
      ${sub ? `<div><div>${label}</div><div class="scene-sub">${sub}</div></div>` : `<span>${label}</span>`}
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

  const page = (id, html) => `<div class="set-page ${ui.setPage === id ? "" : "hidden"}" id="set-${id}" role="tabpanel" aria-labelledby="set-tab-${id}">${html}</div>`;
  host.innerHTML = say(`
    <aside class="set-side">
      <div class="set-nav" role="tablist" aria-label="设置分类">
        ${SET_PAGES.map(([id, name, icon]) => `<button type="button" role="tab" id="set-tab-${id}" aria-controls="set-${id}" aria-selected="${ui.setPage === id}" data-set-page="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><span>${name}</span></button>`).join("")}
      </div>
      <div class="set-extra">
        <div class="seg-picker" role="group" aria-label="界面语言">${LANGS.map(([id, name]) => `<button type="button" data-lang-pick="${id}" class="${id === getLang() ? "active" : ""}" translate="no" lang="${id}">${name}</button>`).join("")}</div>
        <button type="button" class="btn-ghost" id="btn-tour">新手教程</button>
        <span class="scene-sub">改动会自动保存</span>
      </div>
    </aside>
    <div class="set-main">
    ${page("remind", `
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>计时与休息</h3></div>
          <div class="form-row">
            <span>计时方式</span>
            <select id="cfg-strategy">
              <option value="adaptive" ${c.strategy !== "fixed" ? "selected" : ""}>按用眼负荷调整</option>
              <option value="fixed" ${c.strategy === "fixed" ? "selected" : ""}>固定时间</option>
            </select>
          </div>
          ${stepField("adaptive_min", "连续用眼多久提醒", Math.round((c[c.strategy === "fixed" ? "fixed_s" : "adaptive_s"] || 1800) / 60), 10, 90, 5, "分", "按用眼负荷调整时，轻松的话最多晚六分之一，费眼的话最多早三分之一")}
          ${stepField("max_break_s", "每次最多休息", c.max_break_s ?? 120, 45, 300, 15, "秒", "当天用眼越久，建议的休息越长，但不超过这里")}
          ${stepField("effective_break_s", "休息多久重新计时", c.effective_break_s ?? 60, 20, 180, 10, "秒", "歇到一半，用眼时间就减少约八成，这样抽空歇一下也划算。这是为了方便坚持，不是医学标准。歇得更久，下一轮会长一些")}
          ${stepField("return_prompt_min", "离开多久后，回来时询问是否休息过", Math.round((c.return_prompt_s || 300) / 60), 2, 20, 1, "分")}
          <div class="form-row">
            <div><div>番茄钟专注时的休息提醒</div><div class="scene-sub">智能：先不打扰，负荷超过平时两倍才提醒。到了番茄钟自己的休息，不会再另外提醒</div></div>
            <select id="cfg-pom_remind">
              ${POM_REMIND.map(([v, name]) => `<option value="${v}" ${(c.pom_remind || "smart") === v ? "selected" : ""}>${name}</option>`).join("")}
            </select>
          </div>
        </section>
        <section class="desk-card">
          <div class="desk-head"><h3>声音</h3></div>
          ${checkField("sound", "播放提示音", c.sound !== false)}
          <div class="form-row" data-needs="sound">
            <div><div>提示音色</div><div class="scene-sub">每个主题各记一种，当前是「${WORLDS[curTheme].name}」</div></div>
            <div style="display:flex;gap:6px;align-items:center;">
              <select id="cfg-sound_preset">
                ${presets.map((p) => `<option value="${p.code}" ${c.sound_preset === p.code ? "selected" : ""}>${esc(p.label)}</option>`).join("")}
              </select>
              <button type="button" class="btn-ghost" id="btn-test-sound" style="padding:5px 9px;font-size:12px;">试听</button>
            </div>
          </div>
          <div class="form-row" data-needs="sound">
            <div><div>休息时放背景音</div><div class="scene-sub">${SCAPES[curTheme] ? `当前是「${SCAPES[curTheme].name}」。关掉后，提示音和按键音照常` : "当前主题还没有背景音"}</div></div>
            <div style="display:flex;gap:10px;align-items:center;">
              <button type="button" class="btn-ghost" id="btn-test-scape" style="padding:5px 9px;font-size:12px;">试听</button>
              <input type="checkbox" id="cfg-rest_sound" aria-label="休息时放背景音" ${c.rest_sound !== false ? "checked" : ""} />
            </div>
          </div>
          <div data-needs="sound">
            ${stepField("volume", "音量", c.volume ?? 80, 10, 100, 10, "%")}
          </div>
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>什么时候提醒</h3><small>习惯数据只存在这台电脑上</small></div>
          <div class="scene-sub">看视频、玩游戏和全屏时也会提醒，卡片在主屏右下角，不抢键盘。你在打字时，它会等你停手，最多等 3 分钟。有些游戏独占全屏，卡片显示不出来，会先响一声，退出后再弹。想让某个应用不提醒，到「单独设置应用」里加上它。</div>
          ${checkField("pre_due", "快到时间时，趁你停手提醒", c.pre_due !== false, "比如刚切换窗口、停下打字或暂停视频")}
          ${checkField("auto_end_rest", "休息够了，回来操作就自动结束", c.auto_end_rest !== false)}
          ${checkField("post_game", "游戏结束后建议休息", c.post_game !== false)}
          ${checkField("game_cue", "玩游戏时，等你停手再提醒", Boolean(c.game_cue), "到时间后，停手 10 秒就弹卡片，最多等 3 分钟；关掉就到点直接弹")}
          ${checkField("meeting_quiet", "开会时不提醒", c.meeting_quiet !== false, "别的软件在用麦克风或摄像头时先不弹卡片，用完再提醒，Discord 除外。只看有没有在用，不录音，也不看画面")}
          ${checkField("hourly_adapt", "在你最费眼的时段提前提醒", Boolean(c.hourly_adapt))}
          ${checkField("checkin", "偶尔问一句「眼睛累吗」", c.checkin !== false, "一天最多两次，用来检查负荷估得准不准")}
          ${checkField("ml_assist", "根据过往习惯调整提醒", Boolean(c.ml_assist), "关闭时只学习，不改变提醒")}
        </section>
      </div>`)}
    ${page("look", `
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>外观主题</h3><small>切换界面与桌面摆件风格</small></div>
        <div class="theme-gallery">
        ${GALLERY.map(
          (w) => `
          <button type="button" class="theme-card ${curTheme === w.id ? "active" : ""}" data-theme-pick="${w.id}">
            <div class="theme-swatch-bar">
              <span style="flex:1.2;background:${w.heroBg}"></span>
              <span style="flex:1;background:${w.swatch}"></span>
              <span style="flex:1;background:${w.swatch2}"></span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b>${w.name}</b>
              <span class="scene-sub">${SCENES[w.id].length > 1 ? `${SCENES[w.id].length} 处景色` : w.mode}</span>
            </div>
            <span class="scene-sub">${w.desc}</span>
          </button>`
        ).join("")}
        </div>
      </section>
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>主页布局</h3></div>
        <div class="layout-row">
        ${LAYOUTS.map(([id, name, desc]) => `
          <button type="button" class="layout-card ${(c.home_layout || "even") === id ? "active" : ""}" data-layout-pick="${id}">
            <span class="layout-sketch sketch-${id}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <span><b>${name}</b><span class="scene-sub">${desc}</span></span>
          </button>`).join("")}
        </div>
      </section>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>景色</h3></div>
          ${checkField("sky", "景色随日出日落变化", c.sky !== false, state.sky ? `今天日出 ${clockOf(state.sky.local.rise)}，日落 ${clockOf(state.sky.local.set)}` : "")}
          ${checkField("ui_sky", "界面配色跟着景色的时间变", c.ui_sky !== false, "景色到了夜里，界面也换成深色；清晨和黄昏稍微偏暖")}
          <div class="form-row">
            <div><div>时区</div><div class="scene-sub">用来估算日出日落，不联网。自动就是跟随电脑，也可以自己选</div></div>
            <select id="cfg-zone"><option value="">${state.sky?.local.here ? `自动（${state.sky.local.here}）` : "自动"}</option>${(state.zones || []).map((z) => `<option value="${z.id}" ${c.zone === z.id ? "selected" : ""}>${z.label}</option>`).join("")}</select>
          </div>
        </section>
        <section class="desk-card">
          <div class="desk-head"><h3>桌面摆件</h3></div>
          <div class="form-row">
            <div><div>有程序全屏时</div><div class="scene-sub">只管摆件所在的那块屏幕，提醒照常弹出</div></div>
            <select id="cfg-widget_fullscreen">${[["show", "一直显示"], ["hide", "隐藏摆件"]].map(([v, n]) => `<option value="${v}" ${(c.widget_fullscreen || "show") === v ? "selected" : ""}>${n}</option>`).join("")}</select>
          </div>
          ${ui.inTauri ? `<div class="form-row">
            <div><div>找不到摆件？</div><div class="scene-sub">把它放回主屏右上角，隐藏了也会显示出来</div></div>
            <button type="button" class="btn-ghost" id="btn-widget-reset">重置摆件位置</button>
          </div>` : ""}
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>动画</h3></div>
          ${checkField("pet", "显示小动物", c.pet !== false, "你坐久了它会打哈欠，你休息时它也睡")}
          ${checkField("motion", "播放动画", c.motion !== false, "关闭后背景、摆件和切换效果都会静止")}
          <div class="form-row" data-needs="motion">
            <div><div>动画帧率</div><div class="scene-sub">越高越顺，也越耗电</div></div>
            <select id="cfg-fps">${RATES.map((n) => `<option value="${n}" ${(c.fps || 60) === n ? "selected" : ""}>${n} 帧</option>`).join("")}</select>
          </div>
          ${checkField("dim_rest", "闭眼休息时调暗界面", c.dim_rest !== false)}
        </section>
      </div>`)}
    ${page("screen", `
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>画面分析</h3></div>
          ${checkField("visual_trial", "把画面内容计入负荷", c.visual_trial !== false, "看小字、画面偏亮时会早些提醒；不保存截图")}
          <div data-needs="visual_trial">
            ${stepField("visual_percent", "画面对计时的影响", c.visual_percent ?? 100, 0, 150, 10, "%")}
          </div>
          <div class="form-row">
            <div><div>屏幕亮度</div><div class="scene-sub">${mac ? "Mac 版读不到屏幕亮度，保持未知，可以自己选一档" : state.signals.backlight_read != null ? `读到${state.signals.monitors > 1 ? "主屏" : "当前屏幕"}是 ${Math.round(state.signals.backlight_read * 100)}%${state.signals.monitors > 1 ? "。其他屏幕按同样亮来算，请把它们调到看起来差不多亮" : ""}` : "这块屏幕读不到亮度，可以自己选一档"}</div></div>
            <select id="cfg-backlight">${[[ "auto", mac ? "保持未知" : "自动读取"], ["low", "偏暗"], ["mid", "适中"], ["high", "偏亮"]].map(([v, n]) => `<option value="${v}" ${(c.backlight || "auto") === v ? "selected" : ""}>${n}</option>`).join("")}</select>
          </div>
          ${checkField("capture_games", "玩游戏时也分析画面", Boolean(c.capture_games))}
          ${checkField("game_kind", "猜游戏类型（测试）", c.game_kind !== false, "只统计按键属于哪一类，不记录按了什么；目前不影响提醒")}
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>自动调暗屏幕</h3><small id="dim-now"></small></div>
          ${checkField("auto_dim", "屏幕太亮时，慢慢调暗", Boolean(c.auto_dim), mac ? "晚上画面偏亮时才调，白天不调。开头很慢，再渐渐加快。所有显示器一起变，系统截图和录屏也会跟着变暗" : "晚上画面偏亮时才调，白天不调。开了摄像头，就看画面比房间亮多少。开头很慢，再渐渐加快")}
          ${mac ? "" : `<div class="form-row">
            <div>调暗方式</div>
            <select id="cfg-dim_by">${[["picture", "软件调光"], ["lamp", "屏幕调光"]].map(([v, n]) => `<option value="${v}" ${(c.dim_by || "picture") === v ? "selected" : ""}>${n}</option>`).join("")}</select>
          </div>
          <dl class="dim-ways scene-sub">
            <div><dt>软件调光</dt><dd>把画面变暗，不动显示器的设置，没有次数限制。所有显示器一起变，有些截图和录屏也会变暗，有的显示器上文字周围会有亮点</dd></div>
            <div><dt>屏幕调光</dt><dd>直接调低显示器自己的亮度，白底更干净，每台按自己的画面分开调，但要每台都支持</dd><dd>有的显示器会记住每次亮度改动，次数太多，以后可能存不住设置，但不会伤屏幕。所以屏幕调光会尽量少调，当天调得太多时，亮度先停几个小时不变</dd></div>
          </dl>`}
          <div class="scene-sub" id="dim-guess" style="margin:8px 0;" hidden></div>
          ${stepField("dim_max", "最多调暗", c.dim_max ?? 30, 10, 50, 5, "%")}
          <div data-needs="auto_dim">
            ${checkField("dim_games", "玩游戏和全屏时也调", Boolean(c.dim_games), mac ? "游戏和全屏视频时也会盖上暗色层，需要原画色彩或低干扰时建议关闭" : "用软件调光时，画面可能会晚约 0.01 秒出现，玩拼反应的游戏最好别开")}
          </div>
          <div class="form-row">
            <div><div>先看看效果</div><div class="scene-sub">调到最暗，几秒后自动恢复</div></div>
            <button type="button" class="btn-ghost" id="btn-dim-try">试一下</button>
          </div>
        </section>
      </div>`)}
    ${page("camera", cameraCard(state, { stepField, checkField }))}
    ${page("apps", `
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>单独设置应用</h3><small>类型认错时直接指定，点亮的就是在这个应用里关掉的</small></div>
        <div id="off-list"></div>
        <div class="kind-add">
          <input type="text" class="field-input" id="off-app" list="off-apps" maxlength="120" placeholder="${mac ? "选择或输入应用名" : "选择或输入程序名"}" />
          <datalist id="off-apps">${ui.apps.map((a) => `<option value="${esc(mac ? appLabel(a, names) : a)}"></option>`).join("")}</datalist>
          <button type="button" class="btn-ghost" id="btn-off-add">添加</button>
        </div>
        ${
          ui.apps.length
            ? `<div class="scene-sub" style="margin:10px 0 6px;">正在运行，点一下加入：</div>
               <div class="chip-row">
                 ${ui.apps.slice(0, 10).map((a) => `<button type="button" class="chip-toggle" data-off-add="${esc(a)}">+ ${own(esc(mac ? appLabel(a, names) : a))}</button>`).join("")}
               </div>`
            : ""
        }
        <details class="set-more"><summary>这些开关是什么意思</summary>
          <div class="scene-sub">不提醒：不弹提醒，也不响提示音。不检测：不分析画面，也不猜你在做什么，用眼时间照常算。不调亮度：用它时屏幕保持原样，适合修图和看电影。摄像头：开会或直播要用时，让给那个应用。</div>
          <div class="scene-sub">指定类型后不再猜，全屏打字也不会当成游戏。浏览器里什么页面都有，最好别指定。</div>
        </details>
      </section>`)}
    ${page("general", `
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>启动</h3></div>
          ${checkField("startup", mac ? "登录时自动启动" : "开机时自动启动", startupChecked, startupSub)}
          ${mac && (macStartupExternalOff || macStatus === "requiresApproval") ? `<div class="form-row"><span></span><button type="button" class="btn-ghost" id="btn-open-login-items">打开登录项设置</button></div>` : ""}
        </section>
        ${updateCard(c, checkField)}
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>重新开始</h3></div>
          <div class="set-resets">
            <button type="button" class="btn-ghost" data-reset="reset_config">恢复默认设置</button>
            <button type="button" class="btn-ghost" data-reset="reset_learning">重置习惯记录</button>
          </div>
          <div class="scene-sub" id="reset-note"></div>
        </section>
      </div>`)}
    </div>
    <div class="save-toast" id="settings-save-msg" role="status"></div>
  `);

  greyOut();
  renderApps(c);
  showDimming(state);
  patchCamera(state);
  showUpdate();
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

  host.onchange = async (ev) => {
    greyOut();
    if (ev.target.dataset.kindOf) return setKind(ev.target.dataset.kindOf, ev.target.value);
    const eye = ev.target.dataset.offEye;
    if (eye) return setOff(eye, [...(ui.state.config.app_off?.[eye] || []).filter((k) => !k.startsWith("camera")), ...(ev.target.value ? [ev.target.value] : [])]);
    if (mac && ev.target.id === "cfg-startup") {
      await setMacStartup(ev.target.checked);
      renderSettingsView(ui.state);
      return;
    }
    if (ev.target.id.startsWith("cfg-") && ev.target.id !== "cfg-sound_preset") saveSettings();
  };
  document.getElementById("off-app").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && !ev.isComposing) document.getElementById("btn-off-add").click();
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
    const langBtn = ev.target.closest("[data-lang-pick]");
    if (langBtn) return chooseLang(langBtn.dataset.langPick);
    if (ev.target.closest("#btn-tour")) return startTour();
    if (updateClick(ev)) return;
    const tab = ev.target.closest("[data-set-page]");
    if (tab) {
      if (tab.dataset.setPage === ui.setPage) return;
      if (ui.armed) armReset("");
      openSettings(tab.dataset.setPage);
      document.querySelector(".view-scroll").scrollTop = 0;
      replay(document.getElementById(`set-${ui.setPage}`), "view-enter");
      return playSnap(ui.state?.desk?.theme || 0);
    }
    const layoutBtn = ev.target.closest("[data-layout-pick]");
    if (layoutBtn) {
      const res = await dispatch("save_config", { config: { home_layout: layoutBtn.dataset.layoutPick } });
      return renderSettingsView(res?.state || ui.state);
    }
    const stepBtn = ev.target.closest("[data-step]");
    if (stepBtn) {
      const inp = document.getElementById(`cfg-${stepBtn.dataset.step}`);
      if (inp) {
        inp.value = String(Math.max(Number(inp.min), Math.min(Number(inp.max), Number(inp.value) + Number(stepBtn.dataset.delta))));
        playSnap(ui.state?.desk?.theme || 0);
        clearTimeout(ui.stepTimer);
        ui.stepTimer = setTimeout(saveSettings, 400); // one save for a run of clicks
      }
      return;
    }
    if (await cameraClick(ev, { state: () => ui.state, dispatch }, () => renderSettingsView(ui.state))) return;
    const spare = ev.target.closest("[data-off-switch]");
    if (spare) {
      const app = spare.closest("[data-off-of]").dataset.offOf;
      const now = ui.state.config.app_off?.[app] || [];
      const what = spare.dataset.offSwitch;
      playSnap(ui.state?.desk?.theme || 0);
      return setOff(app, now.includes(what) ? now.filter((k) => k !== what) : [...now, what]);
    }
    const forget = ev.target.closest("[data-off-drop]");
    if (forget) return setOff(forget.dataset.offDrop, null);
    const running = ev.target.closest("[data-off-add]");
    if (running) return addOff(running.dataset.offAdd);
    if (ev.target.closest("#btn-off-add")) {
      const app = document.getElementById("off-app");
      if (app.value.trim() && (await addOff(app.value.trim()))) app.value = "";
      return;
    }
    if (ev.target.closest("#btn-open-login-items")) return void tauriCall("open_login_items_settings");
    if (ev.target.closest("#btn-widget-reset")) return void tauriCall("reset_widget");
    if (ev.target.closest("#btn-dim-try")) return void dispatch("preview_dim");
    if (ev.target.closest("#btn-test-scape")) {
      if (!ui.ambience) playAmbience(curTheme, { volume: Number(document.getElementById("cfg-volume").value) }, 10, { night: viewOf(ui.state).phase === "night", force: true });
      return;
    }
    if (ev.target.closest("#btn-test-sound")) {
      previewSound();
      return;
    }
    const reset = ev.target.closest("[data-reset]");
    if (reset) {
      const kind = reset.dataset.reset;
      const confirmed = ui.armed === kind;
      armReset(confirmed ? "" : kind);
      if (!confirmed) return;
      const res = await dispatch(kind);
      renderSettingsView(res?.state || ui.state);
      settingsNote(RESETS[kind].done);
      return;
    }
    if (ui.armed) armReset("");
  };
}

/** What the system shows of the app: window titles and the tray. */
function nameWindows() {
  const name = appName();
  document.title = name;
  tauriCall("set_words", {
    titles: { main: name, widget: `${name} · ${t("桌面摆件")}`, cue: `${name} · ${t("提醒")}` },
    menu: [t("打开主界面"), t("显示 / 隐藏桌面摆件"), t("重置摆件位置"), t("退出{a}", { a: name })],
  });
}

function showOnly(view) {
  document.querySelectorAll("[data-nav]").forEach((b) => b.classList.toggle("active", b.dataset.nav === view));
  for (const id of ["main", "analytics", "settings"]) document.getElementById(`view-${id}`).classList.toggle("hidden", id !== view);
}

/** A break began, here, on the reminder or on the widget: its countdown comes into view, whatever was open or scrolled to. */
function showRest() {
  document.querySelector(".vista-view [data-close]")?.click();
  if (ui.view !== "main") {
    showOnly((ui.view = "main"));
    replay(document.getElementById("view-main"), "view-enter");
  }
  document.querySelector(".view-scroll").scrollTop = 0;
}

/** What was on show before the page loaded again for another language: page, tour step, scroll, colours. Read once. */
function takeBack() {
  try {
    const back = JSON.parse(sessionStorage.back || "null");
    delete sessionStorage.back;
    return back;
  } catch { return null; /* a private window */ }
}

/** Saved for all windows; this one loads again and comes back to the same page. */
async function chooseLang(lang, tourStep = "") {
  if (lang === getLang()) return;
  try { sessionStorage.back = JSON.stringify({ view: ui.view, page: ui.setPage, step: tourStep, top: document.querySelector(".view-scroll").scrollTop, look: { ...document.body.dataset } }); } catch { /* a private window */ }
  await performAction("save_config", { config: { lang } });
  switchLang(lang);
}

async function requestMacScreenPermission() {
  if (!isMac(ui.state) || !ui.inTauri) return true;
  return Boolean(await tauriCall("request_screen_permission"));
}

/** The parts it points at are on the home page, so go there and open up 沉浸 for as long as it runs. */
function startTour(step = 0) {
  document.querySelector('[data-nav="main"]').click();
  ui.opened = ui.state.config.home_layout === "immerse";
  arrange();
  openTour({
    state: () => ui.state,
    dispatch,
    lang: chooseLang,
    setStartup: setMacStartup,
    requestScreenPermission: requestMacScreenPermission,
    widget: async (open) => {
      if (ui.inTauri) await tauriCall("toggle_widget", { open });
      await dispatch("desk_widget_config", { widget_open: open });
    },
  }, step);
}

/** What the page says now, in the form the background process keeps it. */
function settingsOnPage() {
  const el = (id) => document.getElementById(`cfg-${id}`);
  const num = (id) => {
    const f = el(id);
    if (!f) return undefined;
    const v = Math.round(Number(f.value)) || Number(f.min);
    return Number((f.value = String(Math.max(Number(f.min), Math.min(Number(f.max), v)))));
  };
  const checks = ["startup", "sky", "ui_sky", "pet", "checkin", "game_kind", "pre_due", "auto_end_rest", "post_game", "game_cue", "meeting_quiet", "hourly_adapt",
    "ml_assist", "sound", "rest_sound", "dim_rest", "motion", "visual_trial", "capture_games", "auto_dim", "dim_games", "camera_auto", "camera_tips", "camera_scene", "camera_apps", "update_check"];
  const out = {};
  for (const k of checks) {
    if (k === "startup" && isMac(ui.state)) continue;
    const f = el(k);
    if (f) out[k] = f.checked;
  }
  for (const k of ["strategy", "pom_remind", "zone", "backlight", "dim_by", "widget_fullscreen"]) {
    const f = el(k);
    if (f) out[k] = f.value;
  }
  for (const k of ["max_break_s", "effective_break_s", "visual_percent", "volume", "dim_max", "near_cm"]) {
    const v = num(k);
    if (v !== undefined) out[k] = v;
  }
  if (el("fps")) out.fps = Number(el("fps").value);
  const adaptiveMin = num("adaptive_min");
  if (adaptiveMin !== undefined) {
    out.adaptive_s = adaptiveMin * 60;
    out.fixed_s = adaptiveMin * 60;
  }
  const retMin = num("return_prompt_min");
  if (retMin !== undefined) out.return_prompt_s = retMin * 60;
  return out;
}

/** Every change is kept at once; only what differs is sent. */
async function saveSettings() {
  clearTimeout(ui.stepTimer);
  const now = ui.state?.config || {};
  const patch = Object.fromEntries(Object.entries(settingsOnPage()).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(now[k])));
  if (!Object.keys(patch).length) return;
  const res = await dispatch("save_config", { config: patch });
  settingsNote(res?.ok === false ? "没有保存成功，请再试一次" : res?.state?.startup_error || "已自动保存");
}

function settingsNote(text) {
  const note = document.getElementById("settings-save-msg");
  note.textContent = t(text);
  note.classList.add("on");
  clearTimeout(ui.noteTimer);
  ui.noteTimer = setTimeout(() => note.classList.remove("on"), 1800);
}

// What can be switched off for one app, in the order shown.
const EYE = [["", "摄像头照常"], ["camera", "在前台时关摄像头"], ["camera_open", "开着就关摄像头"]];
const OFF = [["remind", "不提醒"], ["watch", "不检测"], ["dim", "不调亮度"]];

async function setApp(action, payload) {
  const res = await dispatch(action, payload);
  settingsNote(res?.ok === false ? "这个程序名用不了" : "已自动保存");
  renderApps(ui.state?.config);
  return res?.ok !== false;
}

/** An empty kind leaves it to the guess again; the app stays listed with its switches. */
async function setKind(app, kind) {
  if (!ui.state?.config?.app_off?.[app]) await dispatch("set_app_off", { app, off: [] });
  return setApp("set_app_kind", { app, kind });
}

const setOff = (app, off) => setApp("set_app_off", { app, off });

/** A new app is only listed; one already there keeps its switches. */
function addOff(name) {
  if (isMac(ui.state)) {
    const raw = String(name || "").trim();
    if (!raw) return false;
    const low = raw.toLowerCase();
    const names = knownAppNames(ui.state);
    const matched = Object.entries(names).find(([, label]) => label.toLowerCase() === low)?.[0];
    const key = matched || low;
    return setOff(key, ui.state?.config?.app_off?.[key] || []);
  }
  const app = name.toLowerCase().replace(/^[^.]+$/, "$&.exe");
  return setOff(app, ui.state?.config?.app_off?.[app] || []);
}

/** Every app with something of its own: what it is, and what is switched off in it. */
function renderApps(c) {
  const kinds = c?.app_kinds || {};
  const off = c?.app_off || {};
  const mac = isMac(ui.state);
  const names = knownAppNames(ui.state);
  const switches = OFF;
  document.getElementById("off-list").innerHTML = say([...new Set([...Object.keys(kinds), ...Object.keys(off)])]
    .sort((a, b) => (mac ? appLabel(a, names).localeCompare(appLabel(b, names)) : a.localeCompare(b)))
    .map((app) => {
      const shown = mac ? appLabel(app, names) : app;
      return `
      <div class="form-row app-row" data-off-of="${esc(app)}">
        <span class="kind-name">${own(esc(shown))}</span>
        <span class="kind-set">
          <select data-kind-of="${esc(app)}" aria-label="${esc(shown)} 的类型"><option value="">自动判断类型</option>${(ui.state?.scene_choices || []).map((t) => `<option value="${t}" ${t === kinds[app] ? "selected" : ""}>${t}</option>`).join("")}</select>
          ${switches.map(([k, name]) => `<button type="button" class="chip-toggle ${off[app]?.includes(k) ? "on" : ""}" data-off-switch="${k}" aria-pressed="${Boolean(off[app]?.includes(k))}">${name}</button>`).join("")}
          <select data-off-eye="${esc(app)}" aria-label="用这个应用时的摄像头">${EYE.map(([k, name]) => `<option value="${k}" ${(off[app]?.find((x) => x.startsWith("camera")) || "") === k ? "selected" : ""}>${name}</option>`).join("")}</select>
          <button type="button" class="btn-ghost" data-off-drop="${esc(app)}" aria-label="从名单里去掉 ${esc(shown)}">×</button>
        </span>
      </div>`;
    })
    .join(""));
}

/** One line on what the screen is doing, kept up to date while the settings are open. */
function showDimming(state) {
  const line = document.getElementById("dim-now");
  if (line && state.dim) {
    line.textContent = dimLine(state.dim) + dimEach(state.dim);
    const guess = document.getElementById("dim-guess");
    guess.textContent = dimGuess(state.dim);
    guess.hidden = !guess.textContent;
  }
}

const RESETS = {
  reset_config: {
    label: "恢复默认设置",
    ask: "计时、提醒、声音、动画和氛围会回到默认值，开机启动不变。习惯记录、统计、待办、便签、主题、单独设置的应用和屏幕分析授权都会保留。",
    done: "已恢复默认设置",
  },
  reset_learning: {
    label: "重置习惯记录",
    ask: "软件学到的提醒偏好和活动偏好会清空，无法撤销。设置不变。",
    done: "已重置习惯记录",
  },
};

/** Both resets need a second click on the same button; what it does is spelled out meanwhile. */
function armReset(kind) {
  ui.armed = kind;
  document.querySelectorAll("[data-reset]").forEach((b) => {
    const on = b.dataset.reset === kind;
    b.classList.toggle("is-danger", on);
    b.textContent = t(on ? "确定，继续" : RESETS[b.dataset.reset].label);
  });
  document.getElementById("reset-note").textContent = t(RESETS[kind]?.ask || "");
}

/** Swap themes with a circle that opens from the pointer. */
function revealFrom(ev, update) {
  const still = document.body.classList.contains("no-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Starting a second one while the first still runs can crash the browser engine.
  if (still || ui.revealing || !document.startViewTransition) return update();
  ui.revealing = true;
  const { clientX: x, clientY: y } = ev;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const swap = document.startViewTransition(update);
  swap.finished.finally(() => (ui.revealing = false));
  swap.ready
    .then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 620, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" }
      )
    )
    .catch(() => {});
}

function applyState(state) {
  if (!state || followLang(state.config)) return;
  ui.state = state;
  const resting = Boolean(state.live.rest);
  if (resting && ui.resting === false) showRest(); // only as it begins: during a break every page can be opened
  ui.resting = resting;
  const theme = themeId(state.desk?.theme);
  const soundOn = state.desk?.sound !== false;
  setAudioEnabled(soundOn);
  setAudioMac(isMac(state));

  if (state.last_toast && state.last_toast.id > ui.lastToastId) {
    ui.lastToastId = state.last_toast.id;
    if (state.last_toast.sound && state.config?.sound !== false) playCueMelody(state.config, state.last_toast.sound);
  }

  const { rest } = state.live;
  if (rest?.ambience && rest.left > 0 && soundOn) {
    ui.ambience = true;
    playAmbience(theme, state.config, rest.left, { night: viewOf(state).phase === "night" });
  } else if (ui.ambience) {
    ui.ambience = false;
    stopAmbience();
  }

  if (ui.inTauri) {
    followCamera(state);
    const cueKey = state.live.prompt
      ? `p:${state.live.prompt.key}:${state.live.prompt.escalation}`
      : state.live.pending_return
      ? `r:${state.live.pending_return.away_s}`
      : state.desk.card
      ? `b:${state.desk.card}`
      : state.live.checkin
      ? "c"
      : state.camera?.hold === "ask"
      ? "a"
      : state.camera?.tip
      ? `t:${state.camera.tip.id}`
      : "";
    if (cueKey !== ui.lastCueKey) {
      ui.lastCueKey = cueKey;
      if (cueKey) tellPeers({ type: "cue" });
      tauriCall("show_cue", { show: Boolean(cueKey) }); // the reminder sizes itself
    }
  }

  if (document.hidden && isMac(state)) return;

  document.body.classList.toggle("no-motion", state.config?.motion === false);
  limitFrames(state.config?.fps, isMac(state));
  nap();
  showDimming(state);
  patchCamera(state);
  arrange(state);
  if (ui.theme !== theme) {
    ui.theme = theme;
    mountAmbient(document.getElementById("ambient"), theme);
  }
  document.body.dataset.theme = String(theme);
  setText(document.getElementById("brand-badge"), WORLDS[theme].badge);
  setText(document.getElementById("btn-sound-toggle"), soundOn ? "🔊" : "🔇");

  updateMainBody(state);
  updateDesk(state);
  if (ui.view === "analytics") renderAnalyticsView(state);
  else renderInsights(state);
}

async function boot() {
  startLang();
  onSound(noteSound);
  const back = takeBack();
  if (back) Object.assign(document.body.dataset, back.look); // no other colours and no other page in between
  buildShell();
  if (back) {
    showOnly((ui.view = back.view));
    ui.setPage = back.page;
  }
  ui.inTauri = await isTauri();
  nameWindows();
  if (ui.inTauri) tauriCall("fit_main", { ratio: window.devicePixelRatio || 1 });
  window.addEventListener("resize", () => ui.state && renderInsights(ui.state));
  new ResizeObserver(fitNote).observe(document.getElementById("quick-note").closest(".desk-card"));
  nap();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) ui.touched = Date.now();
    nap();
    if (document.hidden) settle(); // next time it opens on the landscape again
    else if (ui.state && isMac(ui.state)) applyState(ui.state);
  });
  wireTouch(() => themeId(ui.state?.desk?.theme));
  await initBridge();
  nameWindows(); // the first call is lost when this page is quicker than the tray

  const params = new URLSearchParams(window.location.search);
  let state = await fetchState();
  if (params.has("theme")) {
    const res = await performAction("desk_set_theme", { theme: themeId(params.get("theme")) });
    if (res?.state) state = res.state;
  }
  applyState(state);
  if (ui.inTauri) {
    if (isMac(state)) await refreshMacStartup(state);
    if (state?.desk?.widget_open) tauriCall("toggle_widget", { open: true });
    // The tray menu can show or hide the widget too; remember it for the next start.
    const { listen } = await import("@tauri-apps/api/event");
    listen("main-hover", touched); // over a window that is not the current one, the page itself hears nothing
    listen("widget-visible", (ev) => ui.state?.desk.widget_open !== ev.payload && dispatch("desk_widget_config", { widget_open: ev.payload }));
  }

  followUpdates(() => ui.state?.config?.update_check === true);

  let view = params.get("view");
  let step = params.get("tour") ?? (state?.config?.toured === false ? 0 : "");
  if (back) {
    step = back.step;
    if (back.view === "settings" && state) {
      ui.apps = await fetchOpenApps();
      renderSettingsView(state);
    }
    document.querySelector(".view-scroll").scrollTop = back.top;
  } else if (view) {
    const btn = document.querySelector(`[data-nav="${view}"]`);
    if (btn) btn.click();
  }

  if (step !== "" && state) startTour(Number(step) || 0);

  const refresh = async () => {
    const next = await fetchState();
    applyState(next);
    if (ui.stopTicker && ui.tickerUsesWorker !== isMac(next)) {
      ui.stopTicker();
      ui.tickerUsesWorker = isMac(next);
      ui.stopTicker = startTicker(refresh, 1000, ui.tickerUsesWorker);
    }
  };
  onPeer((msg) => {
    if (msg.type === "changed") refresh();
    if (msg.type !== "calibrate" || document.querySelector(".tour")) return; // asked for on the reminder card
    ui.setPage = "camera";
    document.querySelector('[data-nav="settings"]').click();
    calibrate({ state: () => ui.state, dispatch }, () => renderSettingsView(ui.state));
  });
  ui.tickerUsesWorker = isMac(state);
  ui.stopTicker = startTicker(refresh, 1000, ui.tickerUsesWorker);
}

boot();
