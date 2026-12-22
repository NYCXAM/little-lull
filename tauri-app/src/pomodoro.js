/**
 * Draggable Circular Pomodoro Dial (5..90 min) with crisp non-overflowing typography
 * and reliable pointer capture inside both the Main Workspace and Floating Desktop Widget.
 */
import { playDialTick } from "./audio.js";

export function mountPomodoroDial(container, { onSetMinutes, compact = false } = {}) {
  let state = { theme: 0, minutes: 25, left: 1500, running: false };
  let dragging = false;
  let lastMinute = 25;

  const size = compact ? 138 : 158;
  const cx = size / 2;
  const cy = size / 2;
  const r = compact ? 52 : 60;
  const circ = 2 * Math.PI * r;

  container.classList.add("pom-dial-host");
  container.classList.toggle("is-compact", compact);
  container.innerHTML = `
    <svg class="pom-svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="slider" aria-label="拖动圆环设置番茄钟时长">
      <g class="pom-deco"></g>
      <circle class="pom-track" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke-width="${compact ? 7.5 : 9}"/>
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
      <div class="pom-sub">拖动调时</div>
    </div>
  `;

  const svg = container.querySelector(".pom-svg");
  const deco = container.querySelector(".pom-deco");
  const arc = container.querySelector(".pom-arc");
  const knobWrap = container.querySelector(".pom-knob-wrap");
  const digits = container.querySelector(".pom-digits");
  const sub = container.querySelector(".pom-sub");

  function drawDeco(theme) {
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
    const ratio = state.running
      ? Math.max(0, Math.min(1, state.left / Math.max(60, state.minutes * 60)))
      : Math.max(5 / 90, Math.min(1, state.minutes / 90));
    const angleDeg = ratio * 360;
    arc.style.strokeDashoffset = (circ * (1 - ratio)).toFixed(2);
    knobWrap.setAttribute("transform", `rotate(${angleDeg.toFixed(1)} ${cx} ${cy})`);
    const shownSec = dragging ? state.minutes * 60 : state.left;
    const mm = String(Math.floor(shownSec / 60)).padStart(2, "0");
    const ss = String(shownSec % 60).padStart(2, "0");
    digits.textContent = `${mm}:${ss}`;
    sub.textContent = dragging ? `${state.minutes} 分钟` : state.running ? "专注中" : "拖动调时";
    container.classList.toggle("is-dragging", dragging);
    container.classList.toggle("is-running", state.running);
    container.classList.toggle("is-urgent", state.running && state.left > 0 && state.left <= 5);
  }

  function pointerToMinutes(ev) {
    const rect = svg.getBoundingClientRect();
    const x = ev.clientX - (rect.left + rect.width / 2);
    const y = ev.clientY - (rect.top + rect.height / 2);
    let deg = (Math.atan2(y, x) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const raw = Math.round((deg / 360) * 90);
    return Math.max(5, Math.min(90, raw));
  }

  svg.addEventListener("pointerdown", (ev) => {
    ev.stopPropagation();
    ev.preventDefault();
    dragging = true;
    try { svg.setPointerCapture(ev.pointerId); } catch {}
    const m = pointerToMinutes(ev);
    state.minutes = m;
    state.left = m * 60;
    state.running = false;
    lastMinute = m;
    playDialTick(state.theme, m);
    render();
  });

  svg.addEventListener("pointermove", (ev) => {
    if (!dragging) return;
    ev.stopPropagation();
    const m = pointerToMinutes(ev);
    if (m !== lastMinute) {
      lastMinute = m;
      state.minutes = m;
      state.left = m * 60;
      playDialTick(state.theme, m);
      render();
    }
  });

  function endDrag(ev) {
    if (!dragging) return;
    ev.stopPropagation();
    dragging = false;
    try { svg.releasePointerCapture(ev.pointerId); } catch {}
    render();
    if (onSetMinutes) onSetMinutes(state.minutes);
  }

  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);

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
