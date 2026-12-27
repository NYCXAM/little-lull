/**
 * Information cards that hang under the desktop widget. Each has one or more layouts;
 * `half` layouts take half a row, so small facts do not get a card as wide as a chart.
 * mount() builds a card body once and returns a function that patches it every second.
 */
import { LIMITS, mountPomodoroDial, mountPomodoroTabs, pomButtons, pomStatus } from "./pomodoro.js";
import { own, say, t } from "./i18n.js";
import { cameraCells, cameraLine } from "./camera-ui.js";
import { dimCell, esc, fmtClock, fmtMins, isMac, loadName, setHTML, setText, themeId } from "./format.js";
import { liftForPier, loadColor, pairColors, sparkColors, taskColor } from "./palette.js";

const layout = (id, name, half = false) => ({ id, name, half });

export const MODULES = {
  pomodoro: { label: "番茄钟", layouts: [layout("ring", "圆环", true), layout("line", "横条"), layout("mini", "只看时间", true)] },
  todo: { label: "待办", layouts: [layout("list", "清单"), layout("one", "只看当前一件", true)] },
  note: { label: "随手记", layouts: [layout("wide", "整行"), layout("half", "半行", true)] },
  charts: { label: "实时监测", layouts: [layout("spark", "数字和曲线"), layout("nums", "只看数字"), layout("grid", "数字小块", true)] },
  camera: { label: "摄像头", layouts: [layout("row", "一行"), layout("stack", "小块", true)] },
  today: { label: "今日概况", layouts: [layout("row", "一行"), layout("stack", "小块", true)] },
  load: { label: "休息进度", layouts: [layout("bar", "进度条"), layout("top", "累在哪里", true)] },
  hours: { label: "分时用眼", layouts: [layout("bars", "24 小时")] },
  mix: { label: "今天做了什么", layouts: [layout("bar", "一行"), layout("list", "小块", true)] },
  rest: { label: "休息建议", layouts: [layout("half", "小块", true), layout("row", "一行")] },
};

export const attachedModules = (desk) => (desk.widget_modules || []).filter((k) => MODULES[k]);

export function layoutOf(desk, key) {
  const all = MODULES[key].layouts;
  return all.find((l) => l.id === desk.widget_layouts?.[key]) || all[0];
}

const pct = (v) => (v == null ? "—" : `${Math.round(v * 100)}%`);
const swatch = (color) => `<i class="wm-dot" style="background:${color}"></i>`;

function spark(history, idx, color) {
  const pts = (history || []).slice(-30).map((row) => Math.max(0, Math.min(1, Number(row?.[idx]) || 0)));
  if (pts.length < 2) return `<svg class="wm-spark" viewBox="0 0 72 18"></svg>`;
  const line = pts.map((v, i) => `${((i * 72) / (pts.length - 1)).toFixed(1)},${(16 - v * 14).toFixed(1)}`).join(" ");
  return `<svg class="wm-spark" viewBox="0 0 72 18" preserveAspectRatio="none">
    <polygon points="0,18 ${line} 72,18" fill="${color}" fill-opacity=".2"/>
    <polyline points="${line}" fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function mountPomodoro(body, kind, { dispatch, note }) {
  const step = (d) => `<button type="button" class="btn-ghost wm-icon" data-pom-step="${d}" title="${d < 0 ? "调短" : "调长"}">${d < 0 ? "−" : "+"}</button>`;
  const toggle = `<button type="button" class="btn-primary" data-wmod="pom_toggle"></button>`;
  const skip = `<button type="button" class="btn-ghost wm-icon" data-wmod="pom_skip"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1.5v9L8 6zM9 1.5h1.6v9H9z"/></svg></button>`;
  const reset = `<button type="button" class="btn-ghost wm-icon" data-wmod="pom_reset" title="重新开始">↺</button>`;
  body.innerHTML = say(`<div class="wm-pom is-${kind}"><div class="wm-tabs"></div>${
    kind === "ring" ? `<div class="wm-dial"></div><div class="wm-btns">${toggle}${skip}${reset}</div>`
    : kind === "line" ? `<div class="wm-line"><b class="wm-num" data-t></b><div class="wm-bar"><i></i></div>${step(-1)}${step(1)}${reset}${skip}${toggle}</div>`
    : `<b class="wm-num is-big" data-t></b><div class="wm-btns">${step(-1)}${toggle}${skip}${step(1)}</div>`}</div>`);
  const set = (minutes, phase) => dispatch("desk_pom_set", { minutes, phase });
  let desk = null;
  const tabs = mountPomodoroTabs(body.querySelector(".wm-tabs"), () => show());
  const dial = kind === "ring" ? mountPomodoroDial(body.querySelector(".wm-dial"), { compact: true, half: tabs.half, onSetMinutes: set }) : null;
  body.addEventListener("click", (ev) => {
    const d = Number(ev.target.closest("[data-pom-step]")?.dataset.pomStep);
    if (!d) return;
    const half = tabs.half();
    const [min, max] = LIMITS[half];
    set(Math.max(min, Math.min(max, half === "break" ? desk.break_minutes + d : desk.minutes + 5 * d)), half);
  });
  const root = body.firstElementChild;
  const button = body.querySelector('[data-wmod="pom_toggle"]');
  const next = body.querySelector('[data-wmod="pom_skip"]');
  function show() {
    const { fresh } = desk;
    const said = pomButtons(desk);
    tabs.update(desk);
    note(!fresh && !dial ? pomStatus(desk) : desk.rounds ? `今日 ${desk.rounds} 轮` : "");
    root.classList.toggle("is-break", tabs.half() === "break");
    setText(button, said.toggle);
    next.classList.toggle("hidden", !said.skip);
    if (said.skip && next.title !== t(said.skip)) next.title = t(said.skip);
    dial?.update({ ...desk, theme: themeId(desk.theme) });
    body.querySelector('[data-wmod="pom_reset"]')?.classList.toggle("hidden", fresh && !dial);
    if (dial) return;
    const left = fresh && tabs.half() === "break" ? desk.break_minutes * 60 : desk.left;
    setText(body.querySelector("[data-t]"), fmtClock(left));
    body.querySelectorAll("[data-pom-step]").forEach((b) => b.classList.toggle("hidden", !fresh));
    const bar = body.querySelector(".wm-bar i");
    if (bar) bar.style.width = `${fresh ? 100 : Math.min(100, (left / desk.total) * 100)}%`;
  }
  return (state) => {
    desk = state.desk;
    show();
  };
}

function mountTodo(body, kind, { note }) {
  const row = (t, i) => `<div class="todo-item ${t.done ? "is-done" : ""}" data-wtidx="${i}">
    <button type="button" class="todo-check" data-wmod="todo_toggle">${t.done ? "✓" : ""}</button>
    <span class="todo-text">${own(esc(t.text))}</span></div>`;
  if (kind === "one") {
    return (state) => {
      const { tasks = [], active_task: star } = state.desk;
      const open = tasks.filter((t) => !t.done).length;
      const i = tasks[star] && !tasks[star].done ? star : tasks.findIndex((t) => !t.done);
      note(open > 1 ? `还有 ${open - 1} 件` : "");
      setHTML(body, i < 0 ? `<div class="wm-sub">都做完了</div>` : row(tasks[i], i));
    };
  }
  body.innerHTML =say( `<div class="todo-input-row"><input type="text" class="field-input" id="w-todo-inp" placeholder="记一件事" maxlength="80" />
    <button type="button" class="btn-ghost wm-icon" data-wmod="todo_add" title="添加">+</button></div>
    <div class="wm-todos"></div><div class="wm-foot"></div>`);
  const list = body.querySelector(".wm-todos");
  const foot = body.querySelector(".wm-foot");
  return (state, { undo }) => {
    const tasks = state.desk.tasks || [];
    const done = tasks.filter((t) => t.done).length;
    note(tasks.length ? `${done} / ${tasks.length}` : "");
    setHTML(list, tasks.map(row).join("") || `<div class="wm-sub">还没有待办</div>`);
    setHTML(foot, undo ? `<span>已清除 ${undo} 条</span><button type="button" class="link-btn" data-wmod="todo_undo">撤销</button>`
      : done ? `<button type="button" class="link-btn" data-wmod="todo_clear">清除已完成（${done}）</button>` : "");
  };
}

function mountNote(body, _kind, { dispatch }) {
  body.innerHTML =say( `<textarea class="quick-note" id="w-note" placeholder="记点什么…"></textarea>
    <div class="note-grip" title="拖动调整高度，双击恢复自动"></div>`);
  const area = body.firstElementChild;
  const grip = body.lastElementChild;
  let timer = 0;
  let dirty = false;
  let held = null;
  area.addEventListener("input", () => {
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const text = area.value;
      await dispatch("desk_note_save", { text });
      dirty = area.value !== text;
    }, 550);
  });
  const size = (h) => {
    area.classList.toggle("is-sized", h > 0);
    area.style.height = h > 0 ? `${h}px` : "";
  };
  grip.addEventListener("pointerdown", (ev) => {
    grip.setPointerCapture(ev.pointerId);
    held = { y: ev.screenY, from: area.offsetHeight, k: area.getBoundingClientRect().height / area.offsetHeight, h: 0 };
  });
  grip.addEventListener("pointermove", (ev) => {
    if (!held || ev.screenY === held.y) return;
    held.h = Math.round(Math.max(40, Math.min(600, held.from + (ev.screenY - held.y) / held.k)));
    size(held.h);
  });
  const release = async () => {
    const h = held?.h;
    if (h) await dispatch("desk_widget_config", { note_height: h });
    held = null;
  };
  grip.addEventListener("pointerup", release);
  grip.addEventListener("pointercancel", release);
  grip.addEventListener("dblclick", () => dispatch("desk_widget_config", { note_height: 0 }));
  return (state) => {
    if (!held) size(state.desk.note_height || 0);
    if (!dirty && document.activeElement !== area && area.value !== (state.desk.note || "")) area.value = state.desk.note || "";
  };
}

function mountCharts(body, kind, { note }) {
  return (state) => {
    const { dim } = state; // beside the title, so that the four readings keep their room
    note(dim && dim.state !== "off" ? `◐ ${dimCell(dim)}` : "", "屏幕现在调暗了多少");
    const vals = state.signals?.values || [];
    const theme = themeId(state.desk.theme);
    const colors = sparkColors(theme).map((c) => liftForPier(theme, c));
    const cells = [["操作", state.live.level_label || "适中"], ["高亮", pct(vals[1])], ["文字", pct(vals[2])], ["变化", pct(vals[3])]];
    setHTML(body, `<div class="wm-cells ${kind === "grid" ? "is-grid" : ""}">${cells
      .map(([name, v], i) => `<div class="wm-cell"><span>${name}</span><b>${esc(v)}</b>${kind === "spark" ? spark(state.signals?.history, i, colors[i]) : ""}</div>`)
      .join("")}</div>`);
  };
}

function mountCamera(body, kind, { note }) {
  return (state) => {
    const { camera } = state;
    const mac = isMac(state);
    const cells = cameraCells(camera, mac);
    const seen = cells?.[3][2];
    note(seen || "");
    if (!cells) return setHTML(body, camera?.on
      ? `<div class="wm-sub wm-wait is-${kind}">${cameraLine(camera, mac)}</div>` // as tall as the readings: the widget keeps its size over a break
      : `<div class="wm-sub">摄像头功能没有启用，可以在设置里打开</div>`);
    setHTML(body, kind === "stack"
      ? cells.map(([k, v, , loud, muted]) => `<div class="wm-row ${loud ? "is-loud" : ""}${muted ? " is-na" : ""}"><span>${k}</span><b>${v}</b></div>`).join("")
      : `<div class="wm-cells is-fit">${cells.map(([k, v, , loud, muted]) => `<div class="wm-cell ${loud ? "is-loud" : ""}${muted ? " is-na" : ""}"><span>${k}</span><b>${v}</b></div>`).join("")}</div>`);
  };
}

function mountToday(body, kind) {
  return ({ live }) => {
    const facts = [["用眼", fmtMins(live.daily)], ["休息", `${live.today_effective || 0} 次`], ["最长连续", fmtMins(live.today_longest_s)]];
    setHTML(body, kind === "stack"
      ? facts.map(([k, v]) => `<div class="wm-row"><span>${k}</span><b>${v}</b></div>`).join("")
      : `<div class="wm-cells is-three">${facts.map(([k, v]) => `<div class="wm-cell"><span>${k}</span><b>${v}</b></div>`).join("")}</div>`);
  };
}

function mountLoad(body, kind, { note }) {
  return ({ live, desk }) => {
    const theme = themeId(desk.theme);
    const st = live.stamina;
    if (kind === "bar") {
      const ratio = Math.max(0, Math.min(1, live.load / Math.max(1, live.target)));
      const text = live.paused ? "提醒已暂停" : live.rest ? "正在休息" : st.overtime > 0 ? `已经超过 ${fmtMins(st.overtime)}` : `还能用约 ${fmtMins(live.estimate)}`;
      note(text);
      setHTML(body, `<div class="wm-bar is-thick"><i style="width:${(ratio * 100).toFixed(1)}%;${st.overtime > 0 ? "background:#e0633b" : ""}"></i></div>`);
      return;
    }
    note("额外负担");
    const extra = (live.shares || []).filter((s) => s.name !== "基础时长" && s.ratio > 0.01).sort((a, b) => b.ratio - a.ratio).slice(0, 3);
    setHTML(body, extra.length
      ? extra.map((s) => `<div class="wm-row"><span>${swatch(liftForPier(theme, loadColor(theme, s.name)))}${loadName(s.name)}</span><b>${Math.round(s.ratio * 100)}%</b></div>`).join("")
      : `<div class="wm-sub">目前没有额外负担</div>`);
  };
}

function mountHours(body) {
  return ({ analytics, desk }) => {
    const [base, over] = pairColors(desk.theme, true);
    const use = analytics.today_use || [];
    const load = analytics.today_hours || [];
    const max = Math.max(60, ...load, ...use);
    const cols = Array.from({ length: 24 }, (_, h) => {
      const u = use[h] || 0;
      const x = u ? Math.max(0, (load[h] || 0) - u) : 0;
      const tip = `${h} 点：${u ? `用眼 ${fmtMins(u)}，额外负担相当于 ${fmtMins(x)}` : "没有记录"}`;
      return `<div title="${tip}">${x / max > 0.02 ? `<i style="height:${((x / max) * 100).toFixed(1)}%;background:${over}"></i>` : ""}${u ? `<i style="height:${Math.max(3, (u / max) * 100).toFixed(1)}%;background:${base}"></i>` : ""}</div>`;
    }).join("");
    setHTML(body, `<div class="wm-hours">${cols}</div><div class="wm-axis"><span>0</span><span>6</span><span>12</span><span>18</span><span>24 点</span></div>
      <div class="wm-legend"><span>${swatch(base)}用眼时长</span><span>${swatch(over)}额外负担</span></div>`);
  };
}

function mountMix(body, kind) {
  return ({ analytics, desk }) => {
    const theme = themeId(desk.theme);
    const sums = Object.fromEntries(Object.entries(analytics.scenes || {}).map(([name, hours]) => [name, Object.values(hours).reduce((a, b) => a + b, 0)]));
    if (!Object.keys(sums).length) for (const e of analytics.timeline_today || []) if (e.kind === "segment") sums[e.scene || e.task] = (sums[e.scene || e.task] || 0) + (e.duration_s || 0);
    const rows = Object.entries(sums).filter(([, v]) => v >= 30).sort((a, b) => b[1] - a[1]);
    const color = (t) => (taskColor(theme, t).startsWith("var") ? "#8f9a96" : liftForPier(theme, taskColor(theme, t)));
    if (!rows.length) return setHTML(body, `<div class="wm-sub">记录几分钟后会显示在这里</div>`);
    setHTML(body, kind === "list"
      ? rows.slice(0, 4).map(([t, v]) => `<div class="wm-row"><span>${swatch(color(t))}${esc(t)}</span><b>${fmtMins(v)}</b></div>`).join("")
      : `<div class="task-mix">${rows.map(([t, v]) => `<div style="flex-grow:${v};background:${color(t)}" title="${esc(t)} ${fmtMins(v)}"></div>`).join("")}</div>
         <div class="wm-legend">${rows.map(([t, v]) => `<span>${swatch(color(t))}${esc(t)} ${fmtMins(v)}</span>`).join("")}</div>`);
  };
}

function mountRest(body, kind) {
  body.innerHTML =say( `<div class="wm-rest ${kind === "row" ? "is-row" : ""}"><div><b data-n></b><span data-s></span></div>
    <div class="wm-btns"><button type="button" class="btn-primary" data-wact="start_rest">开始</button>
    <button type="button" class="btn-ghost" data-wmod="replace">换一个</button></div></div>`);
  return ({ live }) => {
    setText(body.querySelector("[data-n]"), live.choice?.name || "室内远眺");
    setText(body.querySelector("[data-s]"), `${live.choice?.seconds || 60} 秒`);
  };
}

const MOUNT = {
  pomodoro: mountPomodoro, todo: mountTodo, note: mountNote, charts: mountCharts, camera: mountCamera, today: mountToday,
  load: mountLoad, hours: mountHours, mix: mountMix, rest: mountRest,
};
export const mountModule = (key, body, kind, ctx) => MOUNT[key](body, kind, ctx);
