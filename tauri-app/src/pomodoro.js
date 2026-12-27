/**
 * Draggable round timer, 5 to 180 minutes. One turn is one hour, as on a kitchen timer:
 * dragging past twelve o'clock starts another turn, and while running the arc unwinds
 * on the same scale. It sets both halves of a pomodoro, the focus and the break, and shows which one runs.
 * Used by the main window, by the desktop widget and by the site.
 */
import { playDialSet, playDialTick } from "./audio.js";
import { fmtClock, setText } from "./format.js";
import { say, t } from "./i18n.js";

export const MIN_MINUTES = 5;
export const MAX_MINUTES = 180;
const TURN = 60;
/** The shortest and the longest of each half. */
export const LIMITS = { focus: [MIN_MINUTES, MAX_MINUTES], break: [1, 60] };
export const PRESETS = { focus: [25, 45, 60, 90, 120], break: [3, 5, 10, 15, 20] };

/** What the two buttons say. No second one before the start, or while the next round waits. */
export const pomButtons = ({ running, waiting, fresh, phase }) => ({
  toggle: running ? "暂停" : waiting ? "开始专注" : fresh ? "开始" : "继续",
  skip: fresh || waiting ? "" : phase === "break" ? "跳过休息" : "去休息",
});
/** Where the pomodoro is, in a word or two. */
export const pomStatus = ({ running, waiting, phase }) =>
  waiting ? "等你回来" : phase === "break" ? (running ? "休息中" : "休息已暂停") : running ? "专注中" : "专注已暂停";

/** Two tabs that choose which half to set, before the start. While it runs they show which one it is. */
export function mountPomodoroTabs(el, onPick) {
  let picked = "focus";
  let desk = null;
  el.classList.add("pom-tabs");
  el.innerHTML = say(`<div class="seg-picker" role="group" aria-label="番茄钟的专注和休息">
    <button type="button" data-half="focus"></button><button type="button" data-half="break"></button></div>`);
  const tabs = [...el.querySelectorAll("button")];
  el.addEventListener("click", (ev) => {
    const half = ev.target.closest("[data-half]")?.dataset.half;
    if (!half || !desk?.fresh) return;
    picked = half;
    draw();
    onPick();
  });
  const half = () => (desk?.fresh === false ? desk.phase : picked);
  function draw() {
    for (const b of tabs) {
      const on = b.dataset.half === half();
      setText(b, b.dataset.half === "break" ? `休息 ${desk.break_minutes}` : `专注 ${desk.minutes}`);
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on);
      b.disabled = !desk.fresh;
    }
    el.classList.toggle("is-break", half() === "break");
  }
  return {
    half,
    update(next) {
      desk = next;
      if (!desk.fresh) picked = "focus";
      draw();
    },
  };
}

/** `half()` says which half the ring sets before the start; left out, it is the focus. */
export function mountPomodoroDial(container, { onSetMinutes, compact = false, half = () => "focus" } = {}) {
  let state = { theme: 0, minutes: 25, left: 1500, running: false, phase: "focus" };
  const clamp = (m) => Math.max(LIMITS[state.phase][0], Math.min(LIMITS[state.phase][1], m));
  let dragging = false;
  let lastDeg = 0;
  let wound = 25; // unrounded minutes while dragging
  let ticked = 25; // the minute last heard
  let before = 25; // the length before this drag

  const size = compact ? 138 : 158;
  const cx = size / 2;
  const cy = size / 2;
  const r = compact ? 52 : 60;
  const circ = 2 * Math.PI * r;

  container.classList.add("pom-dial-host");
  container.classList.toggle("is-compact", compact);
  container.innerHTML = say(`
    <svg class="pom-svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="slider" tabindex="0"
         aria-label="专注时长（分钟）" aria-valuemin="${MIN_MINUTES}" aria-valuemax="${MAX_MINUTES}">
      <g class="pom-deco"></g>
      <circle class="pom-track" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke-width="${compact ? 7.5 : 9}"/>
      <circle class="pom-laps" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke-width="${compact ? 7.5 : 9}" opacity="0"/>
      <circle class="pom-arc" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke-width="${compact ? 7.5 : 9}"
              stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ}"
              transform="rotate(-90 ${cx} ${cy})"/>
      <g class="pom-knob-wrap">
        <circle class="pom-knob-halo" cx="${cx}" cy="${cy - r}" r="${compact ? 10 : 12.5}"/>
        <circle class="pom-knob" cx="${cx}" cy="${cy - r}" r="${compact ? 6 : 7.5}"/>
      </g>
    </svg>
    <div class="pom-center">
      <div class="pom-digits">25:00</div>
      <div class="pom-sub">拖动调专注</div>
    </div>
  `);

  const svg = container.querySelector(".pom-svg");
  const deco = container.querySelector(".pom-deco");
  const arc = container.querySelector(".pom-arc");
  const laps = container.querySelector(".pom-laps");
  const knobWrap = container.querySelector(".pom-knob-wrap");
  const digits = container.querySelector(".pom-digits");
  const sub = container.querySelector(".pom-sub");

  function drawDeco(world) {
    const theme = world % 4; // four ring styles, shared among the themes
    let html = "";
    if (theme === 0) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
        const x1 = cx + Math.cos(a) * (r + 7);
        const y1 = cy + Math.sin(a) * (r + 7);
        const x2 = cx + Math.cos(a) * (r + 11);
        const y2 = cy + Math.sin(a) * (r + 11);
        html += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" opacity="0.28" stroke-width="1.5" stroke-linecap="round"/>`;
      }
    } else if (theme === 1) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2 - Math.PI / 2;
        const major = k % 6 === 0;
        const r1 = r + 7;
        const r2 = r + (major ? 13 : 10);
        html += `<line x1="${(cx + Math.cos(a) * r1).toFixed(1)}" y1="${(cy + Math.sin(a) * r1).toFixed(1)}" x2="${(cx + Math.cos(a) * r2).toFixed(1)}" y2="${(cy + Math.sin(a) * r2).toFixed(1)}" stroke="currentColor" opacity="${major ? 0.55 : 0.24}" stroke-width="${major ? 1.8 : 1}"/>`;
      }
    } else if (theme === 2) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
        html += `<circle cx="${(cx + Math.cos(a) * (r + 9)).toFixed(1)}" cy="${(cy + Math.sin(a) * (r + 9)).toFixed(1)}" r="${k % 3 === 0 ? 2 : 1.1}" fill="currentColor" opacity="${k % 3 === 0 ? 0.58 : 0.24}"/>`;
      }
    } else {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2 - Math.PI / 2;
        html += `<circle cx="${(cx + Math.cos(a) * (r + 9)).toFixed(1)}" cy="${(cy + Math.sin(a) * (r + 9)).toFixed(1)}" r="${k % 6 === 0 ? 1.8 : 0.9}" fill="currentColor" opacity="${k % 6 === 0 ? 0.5 : 0.22}"/>`;
      }
    }
    deco.innerHTML = html;
  }

  let renderedTheme = -1;

  function render() {
    if (renderedTheme !== state.theme) {
      renderedTheme = state.theme;
      drawDeco(state.theme);
    }
    const shownSec = dragging ? state.minutes * 60 : state.left;
    const turns = shownSec / 60 / TURN;
    const full = Math.max(0, Math.ceil(turns) - 1); // whole turns under the current one
    const ratio = turns - full;
    arc.style.strokeDashoffset = (circ * (1 - ratio)).toFixed(2);
    laps.setAttribute("opacity", full ? 0.28 + 0.16 * (full - 1) : 0);
    knobWrap.setAttribute("transform", `rotate(${(ratio * 360).toFixed(1)} ${cx} ${cy})`);
    const pause = state.phase === "break";
    const idle = state.fresh ?? (!state.running && shownSec >= state.minutes * 60);
    digits.textContent = fmtClock(shownSec);
    setText(sub, dragging ? (pause ? `休息 ${state.minutes} 分钟` : `专注 ${state.minutes} 分钟`) : !idle ? pomStatus(state) : pause ? "拖动调休息" : "拖动调专注");
    const [min, max] = LIMITS[state.phase];
    for (const [name, value] of [["aria-valuenow", state.minutes], ["aria-valuemin", min], ["aria-valuemax", max], ["aria-label", t(pause ? "休息时长（分钟）" : "专注时长（分钟）")]]) svg.setAttribute(name, value);
    container.classList.toggle("is-break", pause);
    container.classList.toggle("is-dragging", dragging);
    container.classList.toggle("is-running", state.running);
    container.classList.toggle("is-urgent", state.running && state.left > 0 && state.left <= 5);
  }

  function pointerDeg(ev) {
    const rect = svg.getBoundingClientRect();
    const x = ev.clientX - (rect.left + rect.width / 2);
    const y = ev.clientY - (rect.top + rect.height / 2);
    return ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360;
  }

  function wind(minutes) {
    wound = clamp(minutes);
    const m = Math.round(wound);
    if (m === state.minutes) return;
    state.minutes = m;
    if (playDialTick(state.theme, ticked, m)) ticked = m;
  }

  svg.addEventListener("pointerdown", (ev) => {
    if (state.running || state.waiting) return; // a stray click must not throw away a running round
    ev.stopPropagation();
    ev.preventDefault();
    dragging = true;
    before = ticked = state.minutes;
    try { svg.setPointerCapture(ev.pointerId); } catch {}
    state.running = false;
    lastDeg = pointerDeg(ev);
    // Of the hours this angle could mean, take the one nearest to the current setting.
    const base = (lastDeg / 360) * TURN;
    const options = [0, 1, 2, 3].map((k) => base + k * TURN).filter((m) => m <= LIMITS[state.phase][1] + 0.5);
    wind(options.reduce((a, b) => (Math.abs(b - state.minutes) < Math.abs(a - state.minutes) ? b : a)));
    render();
  });

  svg.addEventListener("pointermove", (ev) => {
    if (!dragging) return;
    ev.stopPropagation();
    const deg = pointerDeg(ev);
    const turn = ((deg - lastDeg + 540) % 360) - 180;
    lastDeg = deg;
    wind(wound + (turn / 360) * TURN);
    render();
  });

  function endDrag(ev) {
    if (!dragging) return;
    ev.stopPropagation();
    dragging = false;
    state.left = state.minutes * 60;
    try { svg.releasePointerCapture(ev.pointerId); } catch {}
    render();
    if (state.minutes !== before) playDialSet(state.theme, state.minutes);
    if (onSetMinutes) onSetMinutes(state.minutes, state.phase);
  }

  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);
  svg.addEventListener("keydown", (ev) => {
    const by = state.phase === "break" ? 1 : 5;
    const step = { ArrowUp: by, ArrowRight: by, ArrowDown: -by, ArrowLeft: -by }[ev.key];
    if (!step || state.running || state.waiting) return;
    ev.preventDefault();
    ticked = state.minutes;
    wind(state.minutes + step);
    state.left = state.minutes * 60;
    render();
    if (onSetMinutes) onSetMinutes(state.minutes, state.phase);
  });

  render();

  return {
    update(next) {
      if (dragging) {
        state.theme = next.theme ?? state.theme;
        return;
      }
      const { phase = "focus", break_minutes, ...rest } = next;
      Object.assign(state, rest);
      state.phase = next.fresh ? half() : phase;
      if (state.phase === "break") state.minutes = break_minutes;
      if (next.fresh) state.left = state.minutes * 60;
      render();
    },
  };
}
