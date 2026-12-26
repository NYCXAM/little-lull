/**
 * Draggable round timer, 5 to 180 minutes. One turn is one hour, as on a kitchen timer:
 * dragging past twelve o'clock starts another turn, and while running the arc unwinds
 * on the same scale. Used by the main window and by the desktop widget.
 */
import { playDialSet, playDialTick } from "./audio.js";
import { fmtClock } from "./format.js";
import { say, t } from "./i18n.js";

export const MIN_MINUTES = 5;
export const MAX_MINUTES = 180;
const TURN = 60;
const clamp = (m) => Math.max(MIN_MINUTES, Math.min(MAX_MINUTES, m));

export function mountPomodoroDial(container, { onSetMinutes, compact = false } = {}) {
  let state = { theme: 0, minutes: 25, left: 1500, running: false };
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
         aria-label="番茄钟时长（分钟）" aria-valuemin="${MIN_MINUTES}" aria-valuemax="${MAX_MINUTES}">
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
      <div class="pom-sub">拖动调整</div>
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
    digits.textContent = fmtClock(shownSec);
    sub.textContent = t(dragging ? `${state.minutes} 分钟` : state.running ? "专注中" : shownSec < state.minutes * 60 ? "已暂停" : "拖动调整");
    svg.setAttribute("aria-valuenow", state.minutes);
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
    if (state.running) return; // a stray click must not throw away a running round
    ev.stopPropagation();
    ev.preventDefault();
    dragging = true;
    before = ticked = state.minutes;
    try { svg.setPointerCapture(ev.pointerId); } catch {}
    state.running = false;
    lastDeg = pointerDeg(ev);
    // Of the hours this angle could mean, take the one nearest to the current setting.
    const base = (lastDeg / 360) * TURN;
    const options = [0, 1, 2, 3].map((k) => base + k * TURN).filter((m) => m <= MAX_MINUTES + 0.5);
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
    if (onSetMinutes) onSetMinutes(state.minutes);
  }

  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);
  svg.addEventListener("keydown", (ev) => {
    const step = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[ev.key];
    if (!step || state.running) return;
    ev.preventDefault();
    ticked = state.minutes;
    wind(state.minutes + step);
    state.left = state.minutes * 60;
    render();
    if (onSetMinutes) onSetMinutes(state.minutes);
  });

  render();

  return {
    update(next) {
      if (dragging) {
        state.theme = next.theme ?? state.theme;
        return;
      }
      Object.assign(state, next);
      render();
    },
  };
}
