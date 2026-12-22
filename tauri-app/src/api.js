/**
 * Unified local IPC client connecting Tauri 2 webviews to eyecare.bridge (127.0.0.1).
 * Automatically falls back to URL query params (?bridge=...&token=...) or an interactive
 * local preview state when opened outside Tauri for rapid UI inspection.
 */

let _tauriInvoke = null;
let _bridge = { port: 0, token: "", ready: false, baseUrl: "" };
let _demoState = null;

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

export async function tauriCall(cmd, args = {}) {
  const invoke = await getTauriInvoke();
  if (!invoke) return null;
  try {
    return await invoke(cmd, args);
  } catch (err) {
    console.warn("tauriCall failed:", cmd, err);
    return null;
  }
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
  while (Date.now() < deadline) {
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
    await new Promise((r) => setTimeout(r, 140));
  }
  return _bridge;
}

function headers() {
  const h = { "Content-Type": "application/json" };
  if (_bridge.token) h["X-EyeCare-Token"] = _bridge.token;
  return h;
}

export async function fetchState() {
  if (!_bridge.ready || !_bridge.baseUrl) {
    return getDemoState();
  }
  try {
    const res = await fetch(`${_bridge.baseUrl}/api/state`, { headers: headers() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return getDemoState();
  }
}

export async function fetchOpenApps() {
  if (!_bridge.ready || !_bridge.baseUrl) return ["code.exe", "chrome.exe", "sumatrapdf.exe", "streetfighter6.exe"];
  try {
    const res = await fetch(`${_bridge.baseUrl}/api/apps`, { headers: headers() });
    if (!res.ok) return [];
    const data = await res.json();
    return data.apps || [];
  } catch {
    return [];
  }
}

export async function performAction(action, payload = {}) {
  if (!_bridge.ready || !_bridge.baseUrl) {
    return applyDemoAction(action, payload);
  }
  const res = await fetch(`${_bridge.baseUrl}/api/action`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ action, payload }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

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
  const nowStr = new Date().toTimeString().slice(0, 8);
  return {
    ts: Date.now() / 1000,
    now: nowStr,
    demo: true,
    live: {
      estimate: 965,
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
        relief_s: 0,
        load: 985,
        remaining: 815,
        overtime: 0,
        remaining_ratio: 0.453,
        cap_ratio: 1.0,
        stamina_pct: 45,
        dominant_dim: "near",
        dominant_label: "近距文字",
        micro_break_s: 35,
        debt_note: "",
        dimensions: { near: 98, glare: 56, dynamic: 14, interaction: 112, cumulative: 835 },
      },
      shares: [
        { name: "基础时长", ratio: 0.68 },
        { name: "当日累积", ratio: 0.05 },
        { name: "键鼠输入", ratio: 0.11 },
        { name: "亮区", ratio: 0.06 },
        { name: "文字细节", ratio: 0.08 },
        { name: "画面变化", ratio: 0.01 },
        { name: "颜色", ratio: 0.01 },
      ],
      contributions: { base_s: 835, daily_s: 0, input_s: 112, visual_bright_s: 56, visual_detail_s: 98, visual_motion_s: 14, visual_color_s: 6 },
      reason: "连续用眼 13 分 55 秒，文字或小字较密集、键鼠操作频繁，预计提前约 2 分 30 秒。",
      hourly_note: "",
      ml_note: "",
      ctx: "code",
      ctx_label: "编辑器",
      coarse_task: "编程编辑",
      level: "normal",
      level_label: "适中",
      idle_paused: false,
      focus_left: 0,
      paused: false,
      enabled: true,
      rest: null,
      prompt: null,
      pending_return: null,
      feeling: false,
      feedback: false,
      choice: { name: "室内远眺", seconds: 70, guide: "看向房间远端的真实物体，放松睫状肌。" },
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
      scene: { title: "编程编辑", evidence: "连续键入 · 类文字块密集 · 画面稳定", source: "有效 · 主屏 SDR", detail: "行高约 13 px（常态 15 px）" },
      status: "有效",
      capture_requested: true,
      values: [0.46, 0.34, 0.54, 0.08],
      history: hist,
      input_text: "键盘 3 次 · 点击 1 次 · 移动 150 ms",
      lines: [],
      joint_summary: "本轮联合检测 13:55，疑似读写 12:18（小行高 02:10）",
      text_baseline: { ready: true, median_h: 15, count: 620, last_small: false, last_rel_small: true },
    },
    desk: {
      theme: 0,
      size: 1,
      show_charts: true,
      widget_modules: [],
      widget_open: false,
      tasks: [
        { text: "梳理 Tauri 2 四主题交互地图细节", done: false, rounds: 1 },
        { text: "校准密集文字个人基线阈值", done: true, rounds: 2 },
        { text: "测试黑胶与木屋不规则桌面摆件", done: false, rounds: 0 },
      ],
      active_task: 0,
      note: "晚间写代码记得调低屏幕亮度，每完成一轮番茄钟顺便远眺 70 秒。",
      minutes: 25,
      left: 1500,
      running: false,
      rounds: 2,
      sound: true,
    },
    analytics: {
      today_hours: hours,
      peak_7: {
        avg_hours: hours,
        avg_use_s: hours.map((v) => Math.round(v * 0.78)),
        intensity: hours.map((v) => (v > 0 ? +(1.05 + (v / 3100) * 0.35).toFixed(2) : null)),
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
        "今日平均连续用眼 23 分钟，比近 7 天均值减少 5 分钟。",
        "今日密集文字占比达 42%，更适合穿插室内远眺放松睫状肌。",
        "目前「游戏退出后」的休息接受率最高（82%，11 次）。",
      ],
      recap_weekly: [
        "本周平均连续使用时间比上周减少 7 分钟（31 分 → 24 分）。",
        "晚间高亮画面占比比上周降低 9%（当前 34%）。",
        "「游戏退出后」的休息接受率最高（82%），「持续使用达到阈值」最低（31%）。",
        "本周有效休息完成率 94%（较上周 +8%）。",
      ],
      timeline_round: [
        {
          kind: "segment", id: 1, round_id: 1, start_label: "21:00", duration_s: 1080, task: "阅读", original_task: "阅读",
          confidence: "中", user_label: null,
          load_delta: { near: 185, glare: 62, dynamic: 8, interaction: 35, cumulative: 1080 },
          visual: { frames: 900, bright: 520, contrast: 480, text: 410, local_density: 390, height_sum: 11700, height_n: 900, change: 27, cluster: 0, night: 900, small: 420 },
          inputs: { ticks: 1080, low: 620, normal: 410, elevated: 40, high: 10, effort: 240, active: 460, typing: 20, wheel: 290, pad: 0 },
          notes: ["21:16 检测到行高 13 px 低于个人常态 15 px，计入近距小字负荷"],
        },
        {
          kind: "segment", id: 2, round_id: 1, start_label: "21:18", duration_s: 720, task: "编程编辑", original_task: "编程编辑",
          confidence: "较强", user_label: "correct",
          load_delta: { near: 92, glare: 38, dynamic: 12, interaction: 128, cumulative: 720 },
          visual: { frames: 680, bright: 210, contrast: 360, text: 290, local_density: 265, height_sum: 9520, height_n: 680, change: 24, cluster: 0, night: 680, small: 80 },
          inputs: { ticks: 720, low: 110, normal: 380, elevated: 190, high: 40, effort: 410, active: 610, typing: 480, wheel: 85, pad: 0 },
          notes: ["21:29 负荷达 89%，趁停止编码输入空档提前 1 分 45 秒温和提醒"],
        },
        { kind: "event", id: 3, round_id: 1, time_label: "21:30", event_type: "prompt", title: "建议休息 · 室内远眺 70s", duration_s: 0, detail: "趁刚停止编码输入的空档，提前约 1 分 45 秒温和提醒。" },
        { kind: "event", id: 4, round_id: 1, time_label: "21:31", event_type: "rest", title: "室内远眺 75 秒", duration_s: 75, detail: "有效休息，已重置本轮负荷。" },
      ],
      timeline_today: [],
      timing_rows: [
        { trigger: "post_game", label: "游戏退出后", shown: 11, resolved: 11, accept: 9, snooze: 1, ignore: 1, raw_rate: 0.82, posterior: 0.76, pre_due_gate: 0.82 },
        { trigger: "video_pause", label: "视频暂停后", shown: 9, resolved: 9, accept: 6, snooze: 1, ignore: 2, raw_rate: 0.67, posterior: 0.63, pre_due_gate: 0.82 },
        { trigger: "code_pause", label: "编程或编辑停手后", shown: 15, resolved: 15, accept: 9, snooze: 3, ignore: 3, raw_rate: 0.60, posterior: 0.58, pre_due_gate: 0.82 },
        { trigger: "window_switch", label: "切换窗口后", shown: 14, resolved: 14, accept: 6, snooze: 3, ignore: 5, raw_rate: 0.43, posterior: 0.44, pre_due_gate: 0.88 },
        { trigger: "threshold", label: "持续使用达到阈值", shown: 16, resolved: 16, accept: 5, snooze: 4, ignore: 7, raw_rate: 0.31, posterior: 0.34, pre_due_gate: 0.93 },
      ],
      ml: {
        mode: "仅观察（影子评估）",
        accept: { name: "提醒接受概率预测", samples: 28, ready: true, min_samples: 20, accuracy: 0.74, base_accuracy: 0.58, brier: 0.18, base_brier: 0.24 },
        threshold: { name: "个人休息阈值预测", samples: 16, ready: true, min_samples: 15, mae: 0.08, base_mae: 0.13 },
        task: { name: "持续任务场景分类", samples: 9, ready: true, min_samples: 5, accuracy: 0.89 },
        last_accept_pred: 0.71,
        last_accept_explain: "编程停顿(+) · 负荷占比(+)",
        last_threshold_mult: 0.96,
        last_task_pred: ["编程编辑", "较强", 0.88],
      },
    },
    config: {
      adaptive_s: 1800, fixed_s: 1800, minimum_s: 600, snooze_s: 600, cooldown_s: 900,
      max_break_s: 120, min_break_s: 15, effective_break_s: 60, idle_pause_s: 120,
      away_reset_s: 300, return_prompt_s: 300, post_game_s: 1200, post_game_settle_s: 8,
      visual_percent: 100, volume: 80, sound_preset: "drop", sound: true, enabled: true,
      pre_due: true, auto_end_rest: true, post_game: true, game_cue: true, long_breaks: true,
      visual_trial: true, capture_games: true, hourly_adapt: false, ml_assist: false, quiet_night: false,
      dim_rest: true, audio_guide: true, strategy: "adaptive", ceiling: "card",
    },
    sound_presets: [
      { code: "bell", label: "晨雾轻铃" },
      { code: "wood", label: "暖木琴" },
      { code: "drop", label: "溪水微澜" },
      { code: "bowl", label: "暮色颂钵" },
    ],
    last_toast: null,
  };
}

function getDemoState() {
  if (!_demoState) {
    _demoState = buildDemoState();
    _demoState.analytics.timeline_today = [..._demoState.analytics.timeline_round];
  }
  if (_demoState.desk.running && _demoState.desk.left > 0) {
    _demoState.desk.left = Math.max(0, _demoState.desk.left - 1);
  }
  if (_demoState.live.rest) {
    _demoState.live.rest.elapsed += 1;
    _demoState.live.rest.left = Math.max(0, _demoState.live.rest.target - _demoState.live.rest.elapsed);
    if (_demoState.live.rest.left === 0) _demoState.live.rest.milestone = true;
  }
  return _demoState;
}

const demoSounds = ["drop", "wood", "bell", "bowl"];

function applyDemoAction(action, p = {}) {
  const s = getDemoState();
  let extra = {};
  if (action === "desk_set_theme") {
    s.desk.theme = Number(p.theme || 0) % 4;
    s.config.sound_preset = demoSounds[s.desk.theme];
  } else if (action === "desk_set_sound") {
    s.config.sound_preset = demoSounds[s.desk.theme] = p.preset;
  }
  else if (action === "desk_pom_set") {
    s.desk.minutes = Math.max(5, Math.min(90, Number(p.minutes || 25)));
    s.desk.left = s.desk.minutes * 60;
    s.desk.running = false;
  } else if (action === "desk_pom_toggle") s.desk.running = !s.desk.running;
  else if (action === "desk_pom_reset") {
    s.desk.running = false;
    s.desk.left = s.desk.minutes * 60;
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
  } else if (action === "desk_note_save") {
    s.desk.note = String(p.text || "");
  } else if (action === "desk_widget_config") {
    if ("size" in p) s.desk.size = Number(p.size) % 3;
    if ("show_charts" in p) s.desk.show_charts = Boolean(p.show_charts);
    if (Array.isArray(p.widget_modules)) s.desk.widget_modules = p.widget_modules;
    if ("widget_open" in p) s.desk.widget_open = Boolean(p.widget_open);
  } else if (action === "desk_sound_toggle") {
    s.desk.sound = !s.desk.sound;
  } else if (action === "toggle_pause") {
    s.live.paused = !s.live.paused;
  } else if (action === "set_focus") {
    s.live.focus_left = Number(p.minutes || 30) * 60;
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
    if (action === "complete_rest") {
      s.live.streak = 0;
      s.live.stamina.stamina_pct = 100;
      s.live.stamina.remaining_ratio = 1.0;
    }
  } else if (action === "replace_activity") {
    const list = s.live.activities;
    const idx = (list.indexOf(s.live.choice.name) + 1) % list.length;
    s.live.choice = { ...s.live.choice, name: list[idx] };
  } else if (action === "mark_rested") {
    s.live.streak = 0;
    s.live.stamina.stamina_pct = 100;
    s.live.stamina.remaining_ratio = 1.0;
    extra.note = `已记录自然休息 ${p.seconds || 120} 秒，本轮用眼负荷已重置。`;
  } else if (action === "annotate_timeline") {
    const seg = s.analytics.timeline_round.find((e) => e.id === Number(p.entry_id));
    if (seg) {
      seg.user_label = p.label;
      if (p.label !== "correct") seg.task = p.label;
      s.analytics.ml.task.samples += 1;
    }
  } else if (action === "save_config" && p.config) {
    Object.assign(s.config, p.config);
    demoSounds[s.desk.theme] = s.config.sound_preset;
  }
  return { ok: true, ...extra, state: s };
}
