/**
 * Unified local IPC client connecting Tauri 2 webviews to eyecare.bridge (127.0.0.1).
 * A plain browser may pass ?bridge=...&token=..., or gets an interactive preview state.
 * The desktop app never shows preview data: while the bridge is away it keeps the last state.
 */

import { fmtDur, themeId } from "./format.js";
import { getLang, t } from "./i18n.js";

let _tauriInvoke = null;
let _bridge = { port: 0, token: "", ready: false, baseUrl: "" };
let _demoState = null;
let _lastState = null;
let _appNames = {};

async function getTauriInvoke() {
  if (_tauriInvoke !== null) return _tauriInvoke;
  try {
    if (window.__TAURI_INTERNALS__ || window.__TAURI__) {
      const mod = await import("@tauri-apps/api/core");
      _tauriInvoke = mod.invoke;
      return _tauriInvoke;
    }
  } catch {
    // Plain browser preview mode
  }
  _tauriInvoke = false;
  return false;
}

export async function isTauri() {
  return Boolean(await getTauriInvoke());
}

export async function tauriCall(cmd, args = {}, options) {
  const invoke = await getTauriInvoke();
  if (!invoke) return null;
  try {
    return await invoke(cmd, args, options);
  } catch (err) {
    console.warn("tauriCall failed:", cmd, err);
    return null;
  }
}

/** Leaves a line in sounds.log for a sound this window made. */
export async function noteSound(name) {
  if (!(await isTauri()) || !_bridge.ready) return;
  const page = window.location.pathname.replace(/^\/|\.html$/g, "") || "main";
  fetch(`${_bridge.baseUrl}/api/action`, { method: "POST", headers: headers(), body: JSON.stringify({ action: "sound_note", payload: { what: `${page}: ${name}` } }) }).catch(() => {});
}

export async function initBridge(timeoutMs = 6000) {
  const params = new URLSearchParams(window.location.search);
  const qBase = params.get("bridge");
  const qToken = params.get("token") || "";
  if (qBase) {
    _bridge = { port: 0, token: qToken, ready: true, baseUrl: qBase.replace(/\/$/, "") };
    return _bridge;
  }
  const invoke = await getTauriInvoke();
  if (!invoke) {
    _bridge = { port: 0, token: "", ready: false, baseUrl: "" };
    return _bridge;
  }
  const deadline = Date.now() + timeoutMs;
  while (true) {
    const info = await tauriCall("get_bridge");
    if (info && info.ready && info.port > 0) {
      _bridge = {
        port: info.port,
        token: info.token,
        ready: true,
        baseUrl: `http://127.0.0.1:${info.port}`,
      };
      return _bridge;
    }
    if (Date.now() >= deadline) return _bridge;
    await new Promise((r) => setTimeout(r, 140));
  }
}

function headers() {
  const h = { "Content-Type": "application/json" };
  if (_bridge.token) h["X-EyeCare-Token"] = _bridge.token;
  return h;
}

export async function fetchState() {
  const live = await isTauri();
  if (!_bridge.ready || !_bridge.baseUrl) {
    if (!live) return getDemoState();
    await initBridge(0);
    if (!_bridge.ready) return _lastState;
  }
  try {
    const res = await fetch(`${_bridge.baseUrl}/api/state`, { headers: headers() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    _lastState = await res.json();
    return _lastState;
  } catch {
    return live ? _lastState : getDemoState();
  }
}

export async function fetchOpenApps() {
  if (!_bridge.ready || !_bridge.baseUrl) return ["code.exe", "chrome.exe", "sumatrapdf.exe", "streetfighter6.exe"];
  try {
    const res = await fetch(`${_bridge.baseUrl}/api/apps`, { headers: headers() });
    if (!res.ok) return [];
    const data = await res.json();
    if (data.names && typeof data.names === "object") _appNames = { ..._appNames, ...data.names };
    return data.apps || [];
  } catch {
    return [];
  }
}

export function knownAppNames(state) {
  return { ..._appNames, ...(state?.app_names || {}) };
}

/**
 * 1-second ticker. On macOS WKWebView, hidden pages throttle page-level setInterval;
 * a Web Worker timer keeps reminder cards, countdowns, and widget clocks on schedule.
 */
export function startTicker(fn, ms = 1000, useWorker = false) {
  const disableWorker = typeof location !== "undefined" && new URLSearchParams(location.search).has("noworker");
  if (useWorker && !disableWorker && typeof Worker !== "undefined" && typeof Blob !== "undefined") {
    try {
      const src = `setInterval(() => postMessage(0), ${Number(ms) || 1000});`;
      const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      const worker = new Worker(url);
      let fallbackId = null;
      worker.onmessage = () => fn();
      worker.onerror = () => {
        worker.terminate();
        URL.revokeObjectURL(url);
        if (fallbackId === null) fallbackId = setInterval(fn, ms);
      };
      return () => {
        if (fallbackId !== null) clearInterval(fallbackId);
        worker.terminate();
        URL.revokeObjectURL(url);
      };
    } catch {
      // Fall back to standard setInterval if Worker is unavailable.
    }
  }
  const id = setInterval(fn, ms);
  return () => clearInterval(id);
}

/** One second of the camera, in numbers (eye.js). The answer says whether it may stay open; null when nobody answers. */
export async function reportEyes(told) {
  try {
    if (!_bridge.ready) await initBridge(0);
    const res = await fetch(`${_bridge.baseUrl}/api/camera`, { method: "POST", headers: headers(), body: JSON.stringify(told) });
    if (res.ok) return await res.json();
  } catch { /* it is starting again, perhaps on another port */ }
  _bridge.ready = false;
  return null;
}

/** The windows tell each other about changes, so none has to wait for its next poll. */
const bus = new BroadcastChannel("eyecare");
bus.unref?.(); // in Node, where the tests run, it would keep the process alive
export const tellPeers = (msg) => bus.postMessage(msg);
export function onPeer(fn) {
  const hear = (ev) => fn(ev.data);
  bus.addEventListener("message", hear);
  return () => bus.removeEventListener("message", hear);
}

export async function performAction(action, payload = {}) {
  const live = await isTauri();
  if (!_bridge.ready || !_bridge.baseUrl) {
    return live ? { ok: false, state: _lastState } : applyDemoAction(action, payload);
  }
  const res = await fetch(`${_bridge.baseUrl}/api/action`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ action, payload }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data?.state) _lastState = data.state;
  tellPeers({ type: "changed" });
  return data;
}

const DEMO_WHY = (shift) => (shift < 30 ? "" : `小字或文字较密、键鼠操作较多，提前约 ${Math.max(1, Math.round(shift / 60))} 分钟。`);
// ---- Rich interactive fallback state for standalone Vite preview & visual testing ----
function buildDemoState() {
  const hist = Array.from({ length: 60 }, (_, i) => [
    +(0.25 + 0.45 * Math.abs(Math.sin(i * 0.27))).toFixed(2),
    +(0.42 + 0.14 * Math.sin(i * 0.11)).toFixed(2),
    +(0.48 + 0.16 * Math.cos(i * 0.14)).toFixed(2),
    +(0.06 + 0.08 * (i % 7 === 0 ? 1 : 0.2)).toFixed(2),
  ]);
  const hours = Array.from({ length: 24 }, (_, h) =>
    h < 9 ? 0 : h === 21 ? 2600 : h === 22 ? 3100 : h >= 10 && h <= 23 ? 600 + ((h * 317) % 1400) : 0
  );
  const use = hours.map((v, h) => Math.round(v / (1.08 + ((h * 7) % 5) * 0.11)));
  const nowStr = new Date().toTimeString().slice(0, 8);
  return {
    ts: Date.now() / 1000,
    now: nowStr,
    demo: true,
    live: {
      estimate: 815,
      streak: 835,
      daily: 4820,
      target: 1800,
      base_target: 1800,
      load: 985,
      stamina: {
        base_target: 1800,
        effective_target: 1800,
        debt_penalty: 0,
        debt: 0,
        load: 985,
        remaining: 815,
        overtime: 0,
        remaining_ratio: 0.453,
        cap_ratio: 1.0,
        stamina_pct: 45,
        dominant_dim: "near",
        dominant_label: "看小字",
        debt_note: "",
        dimensions: { near: 98, glare: 56, dynamic: 14, interaction: 112, cumulative: 835 },
      },
      pace: { speed: 1.22, fixed: false, set_s: 1800, shift_s: 150, why: DEMO_WHY(150) },
      shares: [
        { name: "基础时长", ratio: 0.68 },
        { name: "键鼠输入", ratio: 0.11 },
        { name: "亮区", ratio: 0.06 },
        { name: "文字细节", ratio: 0.08 },
        { name: "画面变化", ratio: 0.01 },
        { name: "颜色", ratio: 0.01 },
      ],
      contributions: { base_s: 835, input_s: 112, visual_bright_s: 56, visual_detail_s: 98, visual_motion_s: 14, visual_color_s: 6 },
      reason: "连续用眼 13 分 55 秒，小字比较密集、键鼠操作频繁，提醒会早约 2 分 30 秒。",
      hourly_note: "",
      ml_note: "",
      ctx: "code",
      ctx_label: "编辑器",
      coarse_task: "编程编辑",
      level: "normal",
      level_label: "适中",
      idle_paused: false,
      scene: "写代码",
      checkin: false,
      focus_left: 0,
      paused: false,
      enabled: true,
      rest: null,
      prompt: null,
      pending_return: null,
      meeting: null,
      feeling: false,
      feedback: false,
      choice: { name: "室内远眺", seconds: 70, guide: "看向房间里最远的东西，让眼睛放松。" },
      activities: ["室内远眺", "室内闭眼静坐", "放松肩颈", "离屏走动", "轻柔完整眨眼", "短暂闭眼"],
      last_break: { seconds: 96, effective: true, after_long: false },
      last_effective: "12-22 02:15:00",
      today_complete: 4,
      today_effective: 4,
      today_rest_s: 420,
      today_longest_s: 2140,
      night: false,
      daylight_ok: true,
      daylight_text: "手动 07:00 – 17:00",
      dark_today: false,
      highlights_label: "",
      game_session: { duration_s: 0, high_s: 0, max_burst_s: 0, deferred_s: 0, lull_count: 0 },
      result_state: "未到阈值",
      result_timing: "可提示",
    },
    signals: {
      scene: { title: "写代码", unsure: false, can_correct: true, evidence: "代码的排版，或常用的编程软件", source: "有效 · 主屏 SDR", detail: "文字行高约 13 像素（你平时约 15）" },
      status: "有效",
      backlight: 0.95,
      backlight_read: 0.95,
      capture_requested: true,
      permission_denied: false,
      values: [0.46, 0.34, 0.54, 0.08, 0],
      history: hist,
      input_text: "键盘 3 次 · 点击 1 次 · 移动 150 ms",
      lines: [],
      joint_summary: "本轮联合检测 13:55，疑似读写 12:18（小行高 02:10）",
      text_baseline: { ready: true, median_h: 15, count: 620, last_small: false, last_rel_small: true },
    },
    dim: { amount: 0, state: "off", why: [], unknown: [], lamp: false, screens: [], together: false, resting: false, refused: false, problem: "" },
    camera: { on: false, state: "off", hold: "off", presence: "", cm: null, rate: null, room: null, dark: false, tip: null, apps: null },
    desk: {
      theme: 4,
      vista: "",
      scale: 1,
      show_charts: true,
      widget_modules: [],
      widget_layouts: {},
      note_height: 0,
      holding: false,
      widget_open: false,
      tasks: [
        { text: t("写完周报"), done: false, rounds: 1 },
        { text: t("回邮件"), done: true, rounds: 2 },
        { text: t("订回杭州的机票"), done: false, rounds: 0 },
      ],
      active_task: 0,
      note: t("晚间写代码记得调低屏幕亮度，每完成一轮番茄钟顺便远眺 70 秒。"),
      minutes: 25,
      break_minutes: 5,
      phase: "focus",
      total: 1500,
      left: 1500,
      running: false,
      waiting: false,
      held: false,
      fresh: true,
      card: "",
      rounds: 2,
      sound: true,
    },
    sky: {
      local: { rise: 437, set: 1015, now: new Date().getHours() * 60 + new Date().getMinutes(), month: new Date().getMonth() + 1, clock: "", here: "中国" },
      home: { rise: 412, set: 1022, now: 610, month: new Date().getMonth() + 1, clock: "10:10" },
    },
    scene_choices: ["写代码", "写文档", "聊天", "用 AI", "填表格", "读长文", "刷图文", "看幻灯片", "看视频", "修图设计", "游戏", "其他"],
    zones: [["Pacific Standard Time", "美国太平洋沿岸 · UTC-8"], ["Eastern Standard Time", "美国东部 · UTC-5"], ["China Standard Time", "中国 · UTC+8"], ["Tokyo Standard Time", "日本 · UTC+9"]].map(([id, label]) => ({ id, label })),
    analytics: {
      scenes: { "写代码": { 9: 3000, 10: 2700 }, "读长文": { 11: 1900 }, "聊天": { 11: 900 }, "填表格": { 14: 700 }, "看视频": { 20: 1500 } },
      checkin: { count: 11, need: 8, ready: true, gain: 1.1, table: [[4, 1, 0], [1, 2, 1], [0, 1, 1]], match: 0.79, time_match: 0.64 },
      today_hours: hours,
      today_use: use,
      peak_7: {
        avg_hours: hours,
        avg_use_s: use,
        avg_extra_s: hours.map((v, h) => v - use[h]),
        intensity: hours.map((v, h) => (v > 0 ? +(v / use[h]).toFixed(2) : null)),
        accept_rate: hours.map((v, i) => (v > 0 ? (i >= 20 ? 0.62 : 0.78) : null)),
        proactive_rate: hours.map((v) => (v > 0 ? 0.35 : null)),
        preview: hours.map((v) => (v > 2200 ? 1.15 : 1.0)),
        normalized_preview: hours.map((v) => (v > 2200 ? 1.14 : 1.0)),
        peaks: [21, 22],
        peak_text: "21:00–23:00",
        max_preview: 1.15,
        active_days: 5,
        bright_ratio: 0.34,
        dense_ratio: 0.42,
        better: 11,
        tired: 3,
        complete: 16,
        effective: 15,
        interrupt: 1,
      },
      peak_30: null,
      recap_daily: [
        "今天平均每次连续用眼 23 分钟，比近 7 天平均减少了 5 分钟。",
        "今天有 42% 的时间在看密集文字，休息时多看看远处。",
        "「游戏结束后」提醒你最容易接受（11 次里有 9 次去休息了）。",
      ],
      recap_weekly: [
        "本周平均每次连续用眼比上周减少了 7 分钟（31 分 → 24 分）。",
        "晚上看偏亮画面的时间比上周变少了（43% → 34%）。",
        "「游戏结束后」提醒你最容易接受（82%），「到时间直接提醒」最不容易（31%）。",
        "本周开始的休息里，有 94% 休息够了时间（上周 86%）。",
      ],
      week: demoWeek(),
      timeline_round: [
        {
          kind: "segment", id: 1, round_id: 1, start_label: "21:00", duration_s: 1080, task: "阅读", original_task: "阅读",
          confidence: "中", user_label: null,
          load_delta: { near: 185, glare: 62, dynamic: 8, interaction: 35, cumulative: 1080 },
          visual: { frames: 900, bright: 520, contrast: 480, text: 410, local_density: 390, height_sum: 11700, height_n: 900, change: 27, cluster: 0, night: 900, small: 420 },
          inputs: { ticks: 1080, low: 620, normal: 410, elevated: 40, high: 10, effort: 240, active: 460, typing: 20, wheel: 290, pad: 0 },
          notes: ["21:16 文字行高 13 像素，比你平时的 15 小"],
        },
        {
          kind: "segment", id: 2, round_id: 1, start_label: "21:18", duration_s: 720, task: "编程编辑", original_task: "编程编辑",
          confidence: "较强", user_label: "correct",
          load_delta: { near: 92, glare: 38, dynamic: 12, interaction: 128, cumulative: 720 },
          visual: { frames: 680, bright: 210, contrast: 360, text: 290, local_density: 265, height_sum: 9520, height_n: 680, change: 24, cluster: 0, night: 680, small: 80 },
          inputs: { ticks: 720, low: 110, normal: 380, elevated: 190, high: 40, effort: 410, active: 610, typing: 480, wheel: 85, pad: 0 },
          notes: [],
        },
        { kind: "event", id: 3, round_id: 1, time_label: "21:30", event_type: "prompt", title: "建议室内远眺 70 秒", duration_s: 0, detail: "你刚停下打字，离该休息还差约 2 分钟，不如现在歇一会儿。" },
        { kind: "event", id: 4, round_id: 1, time_label: "21:31", event_type: "rest", title: "室内远眺 75 秒", duration_s: 75, detail: "休息充分，用眼时间重新开始计算。" },
      ],
      timeline_today: [],
      timing_rows: [
        { trigger: "post_game", label: "游戏结束后", shown: 11, resolved: 11, accept: 9, snooze: 1, ignore: 1, raw_rate: 0.82, posterior: 0.76, pre_due_gate: 0.82 },
        { trigger: "video_pause", label: "视频暂停后", shown: 9, resolved: 9, accept: 6, snooze: 1, ignore: 2, raw_rate: 0.67, posterior: 0.63, pre_due_gate: 0.82 },
        { trigger: "code_pause", label: "写代码停手后", shown: 15, resolved: 15, accept: 9, snooze: 3, ignore: 3, raw_rate: 0.60, posterior: 0.58, pre_due_gate: 0.82 },
        { trigger: "window_switch", label: "切换窗口后", shown: 14, resolved: 14, accept: 6, snooze: 3, ignore: 5, raw_rate: 0.43, posterior: 0.44, pre_due_gate: 0.88 },
        { trigger: "threshold", label: "到时间直接提醒", shown: 16, resolved: 16, accept: 5, snooze: 4, ignore: 7, raw_rate: 0.31, posterior: 0.34, pre_due_gate: 0.93 },
      ],
      ml: {
        mode: "只学习，不改变提醒",
        accept: { name: "你会不会接受提醒", samples: 28, ready: true, min_samples: 20, accuracy: 0.74, base_accuracy: 0.58, brier: 0.18, base_brier: 0.24 },
        threshold: { name: "你适合多久休息一次", samples: 16, ready: true, min_samples: 15, mae: 0.08, base_mae: 0.13 },
        task: { name: "你在做什么", samples: 9, ready: true, min_samples: 5, accuracy: 0.89 },
        last_accept_pred: 0.71,
        last_accept_explain: "编程停顿(+) · 负荷占比(+)",
        last_threshold_mult: 0.96,
        last_task_pred: ["编程编辑", "较强", 0.88],
      },
    },
    config: {
      lang: getLang(), toured: true, adaptive_s: 1800, fixed_s: 1800, minimum_s: 600, snooze_s: 300, cooldown_s: 900,
      max_break_s: 120, min_break_s: 15, effective_break_s: 60, idle_pause_s: 120,
      away_reset_s: 300, return_prompt_s: 300, post_game_s: 1200, post_game_settle_s: 8,
      visual_percent: 100, volume: 80, sound_preset: "drop", sound: true, rest_sound: "rest", enabled: true,
      pre_due: true, auto_end_rest: true, post_game: true, game_cue: true, meeting_quiet: true, long_breaks: true,
      visual_trial: true, capture_games: true, hourly_adapt: false, ml_assist: false, quiet_night: false,
      dim_rest: true, audio_guide: true, strategy: "adaptive", ceiling: "card", pom_remind: "smart",
      auto_dim: false, dim_by: "picture", dim_max: 30, dim_games: false,
    },
    sound_presets: [
      { code: "bell", label: "晨雾轻铃" },
      { code: "wood", label: "暖木琴" },
      { code: "drop", label: "溪水微澜" },
      { code: "bowl", label: "暮色颂钵" },
      { code: "zheng", label: "湖上古筝" },
      { code: "cup", label: "茶盏清响" },
      { code: "eaves", label: "檐下雨滴" },
      { code: "icicle", label: "雪檐冰铃" },
      { code: "suikin", label: "庭院水琴" },
      { code: "orbit", label: "轨道微光" },
      { code: "flute", label: "泛舟竹笛" },
      { code: "platform", label: "站台晚钟" },
    ],
    last_toast: null,
  };
}

/** Seven days up to today that fit the sums above. */
function demoWeek() {
  const days = [[14400, 3], [16200, 4], [12900, 2], [0, 0], [0, 0], [9600, 2], [4820, 4]].map(([use_s, rests], i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    return { date: [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-"), use_s, rests };
  });
  return { days, use_s: days.reduce((sum, d) => sum + d.use_s, 0), rests: days.reduce((sum, d) => sum + d.rests, 0) };
}

/** Made-up sums per app: minutes, blinks a minute, centimetres. `?apps=1` shows only so many. */
function demoApps() {
  const all = [["code.exe", 412, 11, 58], ["excel.exe", 96, 13, 55], ["chrome.exe", 655, 16, 63], ["figma.exe", 74, 17, 66], ["wechat.exe", 58, 19, 64], ["obsidian.exe", 35, 20, 65], ["potplayer.exe", 143, 21, 82], ["steam.exe", 12, 18, null]];
  const most = new URLSearchParams(location.search).get("apps");
  const rows = all.slice(0, most == null ? all.length : Number(most)).map(([app, minutes, rate, cm]) => ({ app, minutes, rate, cm, less: 1 - rate / 16, near: cm ? 1 - cm / 64 : 0 }));
  return { rows, rate: rows.length ? 16 : null, cm: rows.length ? 64 : null };
}

function getDemoState() {
  if (!_demoState) {
    _demoState = buildDemoState();
    const q = new URLSearchParams(globalThis.location?.search);
    const mac = q.has("mac");
    if (mac) {
      _demoState.platform = "macos";
      if (globalThis.location?.pathname?.endsWith("widget.html")) _demoState.desk.widget_open = true;
    }
    if (q.has("camera")) { // ?camera shows made-up readings: no page of the demo opens a camera
      Object.assign(_demoState.config, { camera: true, camera_cal: { k: 800, cm: 65, yaw: 0, side: 32 }, camera_edges: [], camera_apps: true });
      _demoState.desk.widget_modules = ["camera"];
      const tip = q.get("camera"); // ?camera=near and the like: with that card
      Object.assign(_demoState.camera, { on: true, hold: "", state: "on", presence: "here", tip: tip ? { id: 1, kind: tip, cm: 41 } : null, side: "main", second: !mac, beside: mac ? "" : "left", usual: 65, cm: 62, near: false, rate: 14, room: mac ? null : 0.9, why: [], apps: demoApps(), aside: mac ? null : { seconds: 140, title: "看视频", now: false, ago: 20 } });
    }
    if (q.has("due")) _demoState.live.prompt = { key: 1, activity: "室内远眺", seconds: 70, reason: "你刚切换了窗口，离该休息还差约 1 分 20 秒，不如现在歇一会儿。", pre_due_note: true }; // ?due shows the reminder
    const pom = q.get("pom"); // ?pom=focus, break, rest or back shows a pomodoro there
    if (pom) {
      const { desk, live } = _demoState;
      demoTurn(desk, pom === "focus" || pom === "back" ? "focus" : "break");
      if (pom === "back") Object.assign(desk, { running: false, waiting: true });
      else desk.left = Math.round(desk.total * 0.7);
      if (pom === "break" || pom === "back") desk.card = pom;
      if (pom === "rest" || pom === "back") demoRest(live, desk);
      if (pom === "back") Object.assign(live.rest, { left: 0, milestone: true });
    }
    const dim = Number(q.get("dim")); // ?dim=9 shows a dimmed screen
    if (dim) Object.assign(_demoState.dim, { amount: dim / 100, state: "on", why: ["night"] });
    _demoState.analytics.timeline_today = [..._demoState.analytics.timeline_round];
  }
  const seconds = Math.floor((Date.now() - _demoAt) / 1000);
  _demoAt += seconds * 1000;
  for (let i = 0; i < Math.min(seconds, 3600); i++) demoSecond(_demoState);
  return demoAmbience(_demoState);
}

function demoAmbience(s) {
  const { rest_sound: when } = s.config;
  s.live.ambience = !s.live.paused && (when === "always" || (when === "rest" && Boolean(s.live.rest && !s.live.rest.milestone)));
  return s;
}

/** The sample round runs like a real one: every second of use adds to the load. */
function demoSecond({ live, desk, signals }) {
  if (desk.running && desk.left > 0 && (desk.left -= 1) === 0) {
    if (live.rest?.pomodoro) endDemoRest(live);
    if (desk.phase === "focus") desk.rounds += 1;
    demoTurn(desk, desk.phase === "focus" ? "break" : "focus");
    if (desk.phase === "break") demoRest(live, desk);
  }
  const rest = live.rest;
  if (rest?.pomodoro) {
    rest.elapsed += 1;
    rest.left = rest.milestone ? 0 : desk.left;
    return;
  }
  if (rest) {
    rest.elapsed += 1;
    rest.left = Math.max(0, rest.target - rest.elapsed);
    if (!rest.left && !rest.milestone) {
      rest.milestone = true;
      _demoState.last_toast = { id: (_demoState.last_toast?.id ?? 0) + 1, sound: "finish" };
    }
    return;
  }
  if (live.paused) return;
  live.streak += 1;
  live.daily += 1;
  live.contributions.base_s = live.streak;
  live.pace.speed = +(1.14 + 0.2 * Math.sin(live.streak / 40)).toFixed(3); // typing comes and goes
  setDemoLoad(live, live.stamina.load + live.pace.speed);
  live.reason = `连续用眼 ${fmtDur(live.streak)}，小字比较密集、键鼠操作频繁，提醒会早一些。`;
  signals.history.push(signals.history.shift());
}

/** The pomodoro of the sample goes on to its other half. The real one is in eyecare/core/workspace.py. */
function demoTurn(desk, phase, running = true) {
  const left = 60 * (phase === "break" ? desk.break_minutes : desk.minutes);
  Object.assign(desk, { phase, left, total: left, running, waiting: false, fresh: !running, holding: running, card: "" });
}
function demoRest(live, desk) {
  const { name: activity, guide } = live.choice;
  live.rest = { activity, guide, target: desk.total, elapsed: 0, left: desk.left, milestone: false, dim_rest: false, pomodoro: true };
}
function endDemoRest(live) {
  live.rest = null;
  demoRested(live);
}

function setDemoLoad(live, load) {
  const st = live.stamina;
  live.load = st.load = load;
  st.remaining = Math.max(0, st.effective_target - load);
  st.overtime = Math.max(0, load - st.effective_target);
  st.remaining_ratio = st.remaining / st.effective_target;
  st.stamina_pct = Math.round(st.remaining_ratio * 100);
  live.estimate = Math.ceil(st.remaining);
  live.pace.shift_s = live.pace.set_s - live.streak - live.estimate;
  live.pace.why = DEMO_WHY(live.pace.shift_s);
}

/** After a break the round starts over. */
function demoRested(live, seconds = 60) {
  const keep = Math.max(0, 1 - seconds / 60) ** Math.log2(5); // as in engine.py
  live.streak = Math.round(live.streak * keep);
  live.contributions = Object.fromEntries(Object.entries(live.contributions).map(([k, v]) => [k, v * keep]));
  setDemoLoad(live, Math.round(live.load * keep));
}

let _demoAt = Date.now();
let _demoCleared = null;
const demoSounds = ["drop", "wood", "bell", "bowl", "zheng", "cup", "eaves", "icicle", "suikin", "orbit", "flute", "platform"];

function applyDemoAction(action, p = {}) {
  const s = getDemoState();
  let extra = {};
  if (action.startsWith("desk_pom_")) s.desk.held = false;
  if (action === "desk_set_theme") {
    if (themeId(p.theme) !== s.desk.theme) s.desk.vista = s.desk.vista_phase = "";
    s.desk.theme = themeId(p.theme);
    s.config.sound_preset = demoSounds[s.desk.theme];
  } else if (action === "desk_set_sound") {
    s.config.sound_preset = demoSounds[s.desk.theme] = p.preset;
  }
  else if (action === "desk_pom_set") {
    if (p.phase === "break") s.desk.break_minutes = Math.max(1, Math.min(60, Number(p.minutes || 5)));
    else s.desk.minutes = Math.max(5, Math.min(180, Number(p.minutes || 25)));
    if (s.desk.phase === (p.phase || "focus")) demoTurn(s.desk, s.desk.phase, false);
  } else if (action === "desk_pom_toggle") {
    if (s.live.rest?.pomodoro) endDemoRest(s.live);
    Object.assign(s.desk, { running: !s.desk.running, holding: !s.desk.running, waiting: false, fresh: false, card: "" });
  } else if (action === "desk_pom_skip" || action === "desk_pom_reset" || (action === "complete_rest" && s.live.rest?.pomodoro)) {
    if (s.live.rest?.pomodoro) endDemoRest(s.live);
    const back = action === "desk_pom_reset" || s.desk.phase === "break";
    demoTurn(s.desk, back ? "focus" : "break", action !== "desk_pom_reset");
    if (!back) demoRest(s.live, s.desk);
  } else if (action === "desk_task_add" && p.text) {
    s.desk.tasks.push({ text: String(p.text).trim(), done: false, rounds: 0 });
  } else if (action === "desk_task_toggle") {
    const t = s.desk.tasks[p.index];
    if (t) {
      t.done = !t.done;
      if (t.done && s.live.stamina.stamina_pct <= 50) extra.suggest_break = true;
    }
  } else if (action === "desk_task_focus") {
    s.desk.active_task = Number(p.index);
  } else if (action === "desk_task_delete") {
    s.desk.tasks.splice(p.index, 1);
  } else if (action === "desk_tasks_clear_done") {
    _demoCleared = s.desk.tasks;
    s.desk.tasks = s.desk.tasks.filter((t) => !t.done);
    extra.removed = _demoCleared.length - s.desk.tasks.length;
  } else if (action === "desk_tasks_undo_clear") {
    if (_demoCleared) s.desk.tasks = _demoCleared;
    _demoCleared = null;
  } else if (action === "reset_config") {
    Object.assign(s.config, buildDemoState().config);
  } else if (action === "desk_note_save") {
    s.desk.note = String(p.text || "");
  } else if (action === "desk_widget_config") {
    if ("scale" in p) s.desk.scale = Math.max(0.42, Math.min(1.16, Number(p.scale)));
    if ("note_height" in p) s.desk.note_height = Number(p.note_height);
    if (p.layout) Object.assign(s.desk.widget_layouts, p.layout);
    if ("show_charts" in p) s.desk.show_charts = Boolean(p.show_charts);
    if (Array.isArray(p.widget_modules)) s.desk.widget_modules = p.widget_modules;
    if ("vista" in p) s.desk.vista = String(p.vista);
    if ("vista_phase" in p) s.desk.vista_phase = String(p.vista_phase);
    if ("widget_open" in p) s.desk.widget_open = Boolean(p.widget_open);
  } else if (action === "desk_sound_toggle") {
    s.desk.sound = !s.desk.sound;
  } else if (action === "toggle_capture") {
    s.signals.capture_requested = !s.signals.capture_requested;
  } else if (action === "toggle_pause") {
    s.live.paused = !s.live.paused;
    if (s.live.paused && s.desk.running) {
      if (s.live.rest?.pomodoro) endDemoRest(s.live);
      Object.assign(s.desk, { running: false, held: true });
    } else if (!s.live.paused && s.desk.held) Object.assign(s.desk, { running: true, held: false });
  } else if (action === "set_focus") {
    s.live.focus_left = Number(p.minutes || 30) * 60;
  } else if (action === "start_rest" && s.desk.phase === "break") {
    if (!s.desk.running) Object.assign(s.desk, { running: true, holding: true });
    s.desk.card = "";
    demoRest(s.live, s.desk);
  } else if (action === "start_rest") {
    s.live.rest = {
      activity: s.live.choice.name,
      guide: s.live.choice.guide,
      target: s.live.choice.seconds,
      elapsed: 0,
      left: s.live.choice.seconds,
      milestone: false,
      dim_rest: false,
    };
  } else if (action === "complete_rest" || action === "interrupt_rest") {
    s.live.rest = null;
    if (action === "complete_rest") demoRested(s.live);
  } else if (action === "snooze" || action === "fade") {
    s.live.prompt = null;
  } else if (action === "replace_activity") {
    const list = s.live.activities;
    const idx = (list.indexOf(s.live.choice.name) + 1) % list.length;
    s.live.choice = { ...s.live.choice, name: list[idx] };
  } else if (action === "mark_rested") {
    const { seconds = 120 } = p;
    const before = s.live.streak;
    demoRested(s.live, seconds);
    extra.note = seconds < 60 ? `已记下你歇了 ${seconds} 秒，用眼时间减少了 ${fmtDur(before - s.live.streak)}。` : `已记下你休息了 ${seconds} 秒，用眼时间重新开始计算。`;
  } else if (action === "correct_scene") {
    s.live.scene = p.label;
    Object.assign(s.signals.scene, { title: p.label, evidence: "你告诉我的，下次会记得", unsure: false, pin: "claude.exe" });
  } else if (action === "checkin") {
    s.live.checkin = false;
  } else if (action === "annotate_timeline") {
    const seg = s.analytics.timeline_round.find((e) => e.id === Number(p.entry_id));
    if (seg) {
      seg.user_label = p.label;
      if (p.label !== "correct") seg.scene = p.label;
      s.analytics.ml.task.samples += 1;
    }
  } else if (action === "set_app_kind") {
    const { [p.app]: _, ...rest } = s.config.app_kinds || {};
    s.config.app_kinds = p.kind ? { ...rest, [p.app]: p.kind } : rest;
    Object.assign(s.signals.scene, { pin: "", can_correct: false, evidence: "你在设置里指定的" });
  } else if (action === "set_app_off") {
    const { [p.app]: _, ...rest } = s.config.app_off || {};
    s.config.app_off = p.off ? { ...rest, [p.app]: p.off } : rest;
    if (!p.off && s.config.app_kinds) delete s.config.app_kinds[p.app];
  } else if (action === "save_config" && p.config) {
    Object.assign(s.config, p.config);
    demoSounds[s.desk.theme] = s.config.sound_preset;
  }
  return { ok: true, ...extra, state: demoAmbience(s) };
}
