/**
 * Desktop widgets of the first four themes; the others are in scenes/sculpts.js. Each is rendered once per theme and then patched
 * in place every second, so its animations never restart.
 *
 * Drop shadows are cast by one static silhouette rather than a filter around the moving
 * art, which keeps an always-on-top widget cheap to repaint. Every drawing keeps a margin
 * inside its viewBox so neither the shadow nor a moving part reaches the window edge.
 */
import { fmtClock } from "./format.js";
import { t } from "./i18n.js";
import { VINYL_DISCS } from "./worlds.js";
import { widgetDetails } from "./scenes/details.js";
import { renderSculpt, patchSculpt } from "./scenes/sculpts.js";

let uid = 0;

const NEEDLE = { near: -50, glare: 20, dynamic: 85, interaction: 155, cumulative: -120 };
const TIDE_TOP = 112;
const TIDE_SPAN = 118;

const PAUSE = "M207.500 276.500h3.600v12h-3.600zM214.900 276.500h3.600v12h-3.600z";
const PLAY = "M209 275.800L219.500 282.500L209 289.200Z";

const clampPct = (v) => Math.max(0, Math.min(100, Number(v) || 0));
const shortName = (task) => String(task || "常规").replace("编程编辑", "编程").replace("其他", "常规");
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const tideY = (pct) => (TIDE_TOP + (1 - pct / 100) * TIDE_SPAN).toFixed(1);
const armAngle = (pct, lifted) => (lifted ? -20 : 9 + (100 - pct) * 0.12).toFixed(1);
const vuAngle = (pct) => (-46 + pct * 0.92).toFixed(1);

function metaText(theme, task, pct, { paused, resting, rested }) {
  if (resting) return rested ? "休息够了" : "正在休息";
  if (paused) return "已暂停";
  if (theme === 2) return `${shortName(task)} · 潮位 ${pct}%`;
  if (theme === 3) return `${shortName(task)} · ${pct}%`;
  if (theme === 5) return `${shortName(task)} · 茶还剩 ${pct}%`;
  return `${shortName(task)} · 体力 ${pct}%`;
}

const shadow = (id, color, opacity) =>
  `<filter id="${id}sh" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="6"/></filter>
   <style>.${id}sil{fill:${color};opacity:${opacity}}</style>`;

const pine = (x, y, h, dark, light) => {
  const s = h / 100;
  const tier = (top, w, bottom) =>
    `<path d="M0 ${top}L${w} ${bottom}Q${w * 0.5} ${bottom - 5} 0 ${bottom - 1}Q${-w * 0.5} ${bottom - 5} ${-w} ${bottom}Z" fill="${dark}"/>` +
    `<path d="M0 ${top}L${-w} ${bottom}Q${-w * 0.6} ${bottom - 5} ${-w * 0.22} ${bottom - 3}Z" fill="${light}" opacity=".55"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-14" width="8" height="16" fill="#4a3022"/>${tier(-46, 29, -10)}${tier(-73, 23, -36)}${tier(-100, 17, -64)}</g>`;
};

/* ---- 0 · 松间湖: a log cabin on its own mossy islet ---- */
function cabin(id, { timeStr, pct, paused, resting, meta }) {
  const lit = paused ? "#8a7a69" : "#ffe59a";
  const islet = "M18 254Q30 232 92 230H232Q294 232 304 254Q300 284 160 288Q22 284 18 254Z";
  const shingles = (sx) =>
    repeat(9, (i) => {
      const t = (i + 0.6) / 9.4;
      const x = 160 + sx * (4 + 122 * t);
      const y = 26 + 100 * t;
      return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${-sx * 5} ${22 - t * 6}" stroke="#7a2f1c" stroke-width="1.6" opacity=".6"/>`;
    });
  return `
  <svg class="sculpt-svg" viewBox="0 0 320 306" data-wtheme="0" role="img" aria-label="松间湖木屋摆件">
    <defs>
      <linearGradient id="${id}roof" x2=".9" y2="1"><stop stop-color="#e58a5c"/><stop offset=".5" stop-color="#c35a38"/><stop offset="1" stop-color="#8b3822"/></linearGradient>
      <linearGradient id="${id}wall" x2="0" y2="1"><stop stop-color="#5a3d2b"/><stop offset="1" stop-color="#332117"/></linearGradient>
      <linearGradient id="${id}grass" x2="0" y2="1"><stop stop-color="#8fb765"/><stop offset="1" stop-color="#42744a"/></linearGradient>
      <linearGradient id="${id}lake" x2="0" y2="1"><stop stop-color="#7cc8b4"/><stop offset="1" stop-color="#2f7f7c"/></linearGradient>
      <linearGradient id="${id}bar"><stop stop-color="#5cc79c"/><stop offset="1" stop-color="#d6ee9f"/></linearGradient>
      <radialGradient id="${id}halo"><stop stop-color="#ffe9a6" stop-opacity=".95"/><stop offset="1" stop-color="#ffe9a6" stop-opacity="0"/></radialGradient>
      ${shadow(id, "#0a241c", 0.36)}
    </defs>
    <g filter="url(#${id}sh)"><path class="${id}sil" transform="translate(0 7)" d="M160 22L292 128L258 140V232L304 254Q300 284 160 288Q22 284 18 254L62 232V140L28 128Z"/></g>

    <path d="${islet}" fill="url(#${id}lake)"/>
    <g class="ripple" fill="none" stroke="#dff7ec" stroke-width="1.8" stroke-linecap="round" opacity=".75">
      <path d="M36 262q18 8 40 9M244 272q26 -2 42 -10M112 280q44 4 84 0"/>
    </g>
    <path d="M34 246Q42 222 100 222H222Q280 222 286 246Q270 268 160 270Q50 268 34 246Z" fill="url(#${id}grass)"/>
    <path d="M34 246Q50 268 160 270T286 246Q284 262 262 268Q160 284 58 268Q36 262 34 246Z" fill="#6b4c33"/>
    ${pine(44, 240, 138, "#1f5a44", "#4f9a70")}${pine(278, 240, 118, "#1f5a44", "#4f9a70")}${pine(74, 236, 92, "#2b6b50", "#63ab7c")}

    <rect x="206" y="34" width="24" height="56" rx="2" fill="#7d6555"/>
    <path d="M206 46h24M206 58h24M206 70h24M218 34v12M212 46v12M224 46v12M218 58v12" stroke="#574437" stroke-width="1.4"/>
    <rect x="202" y="29" width="32" height="8" rx="2.5" fill="#54402f"/>
    <g class="puffs" fill="#fffaf0"><circle class="puff" cx="218" cy="24" r="6"/><circle class="puff p2" cx="218" cy="24" r="5"/><circle class="puff p3" cx="218" cy="24" r="4"/></g>

    <path d="M62 120L160 44L258 120V236H62Z" fill="url(#${id}wall)"/>
    ${repeat(8, (i) => `<path d="M62 ${134 + i * 13}H258" stroke="#1f130c" stroke-width="1.7" opacity=".6"/><path d="M62 ${136 + i * 13}H258" stroke="#9a7050" stroke-width="1" opacity=".32"/>`)}
    ${repeat(8, (i) => `<circle cx="62" cy="${128 + i * 13}" r="6.2" fill="#8d6243"/><circle cx="62" cy="${128 + i * 13}" r="3" fill="none" stroke="#5d3d28"/><circle cx="258" cy="${128 + i * 13}" r="6.2" fill="#75503a"/><circle cx="258" cy="${128 + i * 13}" r="3" fill="none" stroke="#4d3120"/>`)}

    <path d="M160 52L238 112H82Z" fill="#6f4a33"/>
    ${repeat(9, (i) => `<path d="M${96 + i * 16} 112V${112 - Math.max(0, 48 - Math.abs(i - 4) * 12)}" stroke="#4b3021" stroke-width="1.3" opacity=".7"/>`)}
    <g class="widget-action" data-wact="toggle_pause"><title>点亮着的窗：暂停 / 继续提醒</title>
    <circle data-slot="glow" cx="160" cy="88" r="34" fill="url(#${id}halo)" opacity="${paused ? 0.08 : 0.8}"/>
    <circle data-slot="win" cx="160" cy="88" r="15" fill="${lit}" stroke="#3b2417" stroke-width="3.5"/>
    <path d="M160 74V102M146 88H174" stroke="#3b2417" stroke-width="2.4"/></g>

    <path d="M160 20L294 126L274 141L160 51L46 141L26 126Z" fill="url(#${id}roof)" stroke="#5d2415" stroke-width="2" stroke-linejoin="round"/>
    ${shingles(1)}${shingles(-1)}
    <path d="M160 20L294 126L288 130L160 29L32 130L26 126Z" fill="#ffd0a0" opacity=".38"/>
    <path d="M52 108q10 -14 24 -14q-2 9 -13 17zM232 76q12 3 20 14q-9 1 -20 -8z" fill="#7da65b"/>

    <text data-slot="time" x="160" y="166" text-anchor="middle" fill="#fffdf2" font-size="47" font-weight="700" font-family="Segoe UI, sans-serif" letter-spacing="-1.5">${timeStr}</text>
    <rect class="w-meta" x="82" y="174" width="156" height="23" rx="11.5" fill="#140c07" opacity=".62"/>
    <text class="w-meta" data-slot="meta" x="160" y="190" text-anchor="middle" fill="#f3ffe9" font-size="13.5" font-weight="600">${meta}</text>
    <rect x="78" y="203" width="164" height="7" rx="3.5" fill="#fff" opacity=".2"/>
    <rect data-slot="bar" x="78" y="203" width="${(1.64 * pct).toFixed(1)}" height="7" rx="3.5" fill="url(#${id}bar)"/>

    <path d="M44 232H276L288 250H32Z" fill="#c4915a"/><path d="M32 250H288V257H32Z" fill="#85592f"/>
    ${repeat(9, (i) => `<path d="M${68 + i * 23} 232L${60 + i * 25} 250" stroke="#8f6338" stroke-width="1.3"/>`)}
    <path d="M56 257v13M264 257v13M112 257v16M208 257v16" stroke="#66431f" stroke-width="6" stroke-linecap="round"/>

    <g fill="#f7f0d8"><circle cx="50" cy="262" r="2.6"/><circle cx="278" cy="258" r="2.4"/></g>
    <path d="M46 262h9l-1.5 7h-6z" fill="#efe2c4"/><path d="M41 263q9.500 -14 19 0z" fill="#d6543c"/>
    <path d="M268 266q-2 -11 -7 -14M271 266q1 -12 7 -17M274 266q4 -8 10 -10" stroke="#a9cf74" stroke-width="2.2" fill="none" stroke-linecap="round"/>

    <g class="widget-action" data-wact="start_rest">
      <title>开始休息</title>
      <path d="M118 214v10M202 214v10" stroke="#e6c48b" stroke-width="2"/>
      <rect x="103" y="220" width="114" height="33" rx="10" fill="#206f55" stroke="#dcf3ab" stroke-width="2"/>
      <path d="M109 227H211" stroke="#fff" stroke-width="1.4" opacity=".2" stroke-linecap="round"/>
      <text data-slot="rest" x="160" y="242" text-anchor="middle" fill="#fff" font-size="14.5" font-weight="700">${resting ? "休息中" : "开始休息"}</text>
    </g>

    <g class="widget-action" data-wact="toggle_pause">
      <title>点击挂灯：暂停 / 继续提醒</title>
      <path d="M276 126v14" stroke="#4d2c1b" stroke-width="2.5"/>
      <g class="swing" style="transform-origin:276px 140px">
        <circle data-slot="lglow" cx="276" cy="160" r="29" fill="url(#${id}halo)" opacity="${paused ? 0.08 : 0.9}"/>
        <path d="M266 146h20l4 26h-28z" fill="#3b2417"/>
        <path data-slot="lbody" d="M269 149h14l3 20h-20z" fill="${lit}"/>
        <path d="M276 149v20M264 146q12 -13 24 0z" stroke="#3b2417" stroke-width="1.6" fill="#5a3722"/>
        <rect x="260" y="171" width="32" height="4.500" rx="2" fill="#5a3722"/>
        <rect x="256" y="136" width="40" height="42" fill="transparent"/>
      </g>
    </g>
    <g fill="#fff3a8">${[[30, 170], [96, 226], [298, 206], [22, 214], [246, 222]].map(([x, y], i) => `<circle class="firefly" style="animation-delay:-${i * 1.7}s" cx="${x}" cy="${y}" r="2.300"/>`).join("")}</g>
    ${widgetDetails(0)}
  </svg>`;
}

/* ---- 1 · 赤砂谷: a striped balloon with a woven basket ---- */
function balloon(id, { timeStr, pct, domDim, paused, resting, meta }) {
  // One family of curves runs from the crown to the mouth; t is the position across the envelope.
  const down = (t) => `C${150 + 82 * t} 14 ${150 + 116 * t} 80 ${150 + 92 * t} 142C${150 + 78 * t} 178 ${150 + 42 * t} 200 ${150 + 27 * t} 222`;
  const up = (t) => `C${150 + 42 * t} 200 ${150 + 78 * t} 178 ${150 + 92 * t} 142C${150 + 116 * t} 80 ${150 + 82 * t} 14 150 14`;
  const edges = [-1, -0.8, -0.5, -0.17, 0.17, 0.5, 0.8, 1];
  const tints = ["#b94a26", "#f6cf8e", "#dd6f34", "#fbe4b4", "#dd6f34", "#f6cf8e", "#b94a26"];
  const envelope = `M150 14${down(1)}H123${up(-1)}Z`;
  const gores = tints
    .map((c, i) => `<path d="M150 14${down(edges[i + 1])}L${150 + 27 * edges[i]} 222${up(edges[i])}Z" fill="${c}"/>`)
    .join("");
  const seams = edges.slice(1, -1).map((t) => `<path d="M150 14${down(t)}" fill="none" stroke="#7d2f16" stroke-width="1" opacity=".38"/>`).join("");
  return `
  <svg class="sculpt-svg" viewBox="0 0 300 370" data-wtheme="1" role="img" aria-label="赤砂谷热气球摆件">
    <defs>
      <clipPath id="${id}env"><path d="${envelope}"/></clipPath>
      <radialGradient id="${id}lit" cx="34%" cy="24%" r="80%"><stop stop-color="#fff8dc" stop-opacity=".5"/><stop offset=".42" stop-color="#fff8dc" stop-opacity="0"/><stop offset="1" stop-color="#571a0b" stop-opacity=".62"/></radialGradient>
      <linearGradient id="${id}belt" x2="0" y2="1"><stop stop-color="#7a2a16"/><stop offset="1" stop-color="#4d160b"/></linearGradient>
      <linearGradient id="${id}flame" x2="0" y2="1"><stop stop-color="#fff9d8"/><stop offset=".45" stop-color="#ffd057"/><stop offset="1" stop-color="#f0702a"/></linearGradient>
      <radialGradient id="${id}heat"><stop stop-color="#ffdf86" stop-opacity=".9"/><stop offset="1" stop-color="#ffb14d" stop-opacity="0"/></radialGradient>
      <pattern id="${id}weave" width="12" height="10" patternUnits="userSpaceOnUse"><rect width="12" height="10" fill="#8c5228"/><path d="M0 2.500h6M6 7.500h6" stroke="#c98a4b" stroke-width="3.400" stroke-linecap="round"/><path d="M6 0v5M0 5v5M12 5v5" stroke="#613415" stroke-width="1.200"/></pattern>
      ${shadow(id, "#521d0f", 0.32)}
    </defs>
    <g data-slot="float" class="${paused ? "" : "float-gentle"}">
      <g filter="url(#${id}sh)"><path class="${id}sil" transform="translate(0 7)" d="${envelope}M102 302H198V350H102Z"/></g>
      ${gores}
      <g clip-path="url(#${id}env)">
        <path d="M30 60Q150 84 270 60" fill="none" stroke="#fff1c9" stroke-width="7" opacity=".85"/>
        <path d="M30 60Q150 84 270 60" fill="none" stroke="#a63c1c" stroke-width="2.500" stroke-dasharray="7 6"/>
        <path d="M20 86Q150 112 280 86V136Q150 162 20 136Z" fill="url(#${id}belt)"/>
        <path d="M20 86Q150 112 280 86M20 136Q150 162 280 136" fill="none" stroke="#f7cf83" stroke-width="3"/>
        <path d="M20 81Q150 107 280 81M20 141Q150 167 280 141" fill="none" stroke="#fff0c6" stroke-width="1.600" stroke-dasharray="2 5" stroke-linecap="round"/>
      </g>
      ${seams}
      <path d="${envelope}" fill="url(#${id}lit)"/>
      <path d="M92 40Q66 66 68 98" fill="none" stroke="#fffbe8" stroke-width="6" stroke-linecap="round" opacity=".5"/>
      <ellipse cx="150" cy="16" rx="17" ry="4.500" fill="#8c3218"/>
      <g class="flag"><path d="M150 14V3" stroke="#6b2b18" stroke-width="2"/><path d="M150 3q8 -3 15 1q-7 4 -15 4z" fill="#ffe188"/></g>

      <text data-slot="time" x="150" y="139" text-anchor="middle" fill="#fffaf0" font-size="44" font-weight="700" font-family="Georgia, serif" letter-spacing="-.5">${timeStr}</text>
      <rect class="w-meta" x="77" y="160" width="146" height="23" rx="11.500" fill="#451408" opacity=".86"/>
      <text class="w-meta" data-slot="meta" x="150" y="176" text-anchor="middle" fill="#fff4dc" font-size="13.500" font-weight="600">${meta}</text>
      <path d="M103 192Q150 207 197 192" fill="none" stroke="#451408" stroke-opacity=".5" stroke-width="7" stroke-linecap="round"/>
      <path data-slot="bar" d="M103 192Q150 207 197 192" fill="none" stroke="#ffe188" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${pct} 200"/>

      <path d="M121 220H179L174 230H126Z" fill="#7d2f16"/><path d="M121 220q7 7 14.500 0q7 7 14.500 0q7 7 14.500 0q7 7 14.500 0" fill="#fbe4b4"/>
      <path d="M126 229L99 305M174 229L201 305M138 229L120 305M162 229L180 305" stroke="#c79656" stroke-width="2"/>
      <g class="widget-action" data-wact="toggle_pause">
        <title>点击火焰：暂停 / 继续提醒</title>
        <circle data-slot="lglow" cx="150" cy="240" r="24" fill="url(#${id}heat)" opacity="${paused ? 0 : 0.95}"/>
        <path data-slot="flame" class="flame" d="M150 223Q161 237 156 247Q150 253 144 247Q139 237 150 223Z" fill="url(#${id}flame)" opacity="${paused ? 0.12 : 1}"/>
        <path d="M141 249H159L156 258H144Z" fill="#4b2a1a"/><path d="M139 248H161" stroke="#e8bd77" stroke-width="2.500" stroke-linecap="round"/>
        <rect x="128" y="222" width="44" height="36" fill="transparent"/>
      </g>

      <g data-passenger class="pet-basket" transform="translate(103 239) scale(.85)"></g>
      <g transform="translate(0 46)">
      <g class="widget-action" data-wact="start_rest">
        <title>开始休息</title>
        <path d="M102 262H198L192 298Q190 306 182 306H118Q110 306 108 298Z" fill="url(#${id}weave)" stroke="#5a2c14" stroke-width="1.600"/>
        <rect x="97" y="256" width="106" height="11" rx="5.500" fill="#6a2f18" stroke="#eabb74" stroke-width="1.500"/>
        <path d="M104 261.500H196" stroke="#eabb74" stroke-width="1.200" stroke-dasharray="4 4"/>
        <rect x="113" y="272" width="74" height="25" rx="8" fill="#4a1c0d" stroke="#eabb74" stroke-width="1.500"/>
        <g data-slot="needle" transform="translate(128 284.500) rotate(${NEEDLE[domDim] || 0})"><path d="M0 -8L3 0H-3Z" fill="#ffe188"/><path d="M0 8L3 0H-3Z" fill="#e0703f"/></g>
        <circle cx="128" cy="284.500" r="9.500" fill="none" stroke="#eabb74" stroke-width="1.200"/>
        <text data-slot="rest" x="162" y="289.500" text-anchor="middle" fill="#fff4dc" font-size="14" font-weight="700">${resting ? "休息中" : "休息"}</text>
      </g>
      <g fill="#c99355" stroke="#6d3d1c" stroke-width="1.200"><path d="M96 268q-9 3 -8 15q1 7 8 7t8 -7q1 -12 -8 -15zM204 268q-9 3 -8 15q1 7 8 7t8 -7q1 -12 -8 -15z"/></g>
      </g>
      ${widgetDetails(1)}
    </g>
    <g fill="#fff6e2" stroke="#efcfa0" stroke-width="1">
      <path class="cloudlet" d="M14 236q2 -10 13 -9q5 -12 18 -7q10 -3 13 7q10 1 9 9z"/>
      <path class="cloudlet c2" d="M232 226q2 -8 11 -7q5 -10 16 -5q9 -2 11 6q8 1 8 6z"/>
    </g>
  </svg>`;
}

/* ---- 2 · 月潮湾: a moonlit bay kept in a glass globe ---- */
function globe(id, { timeStr, pct, paused, resting, meta }) {
  const wave = (y, a, len = 80) => `M-80 ${y}${repeat(7, () => `q${len / 4} ${-a} ${len / 2} 0t${len / 2} 0`)}V190H-80Z`;
  const stars = [[92, 108, 1.4], [134, 76, 1.8], [168, 92, 1.2], [196, 78, 1.7], [218, 98, 1.2], [148, 110, 1.1], [82, 130, 1.2], [184, 116, 1.1]];
  return `
  <svg class="sculpt-svg" viewBox="0 0 320 324" data-wtheme="2" role="img" aria-label="月潮湾水晶球摆件">
    <defs>
      <clipPath id="${id}orb"><circle cx="160" cy="154" r="99"/></clipPath>
      <linearGradient id="${id}sky" x2="0" y2="1"><stop stop-color="#0b1532"/><stop offset=".55" stop-color="#243f70"/><stop offset="1" stop-color="#52739b"/></linearGradient>
      <linearGradient id="${id}deep" x2="0" y2="1"><stop stop-color="#4fb4d8" stop-opacity=".92"/><stop offset=".6" stop-color="#1c5a8a" stop-opacity=".97"/><stop offset="1" stop-color="#0f2f59"/></linearGradient>
      <linearGradient id="${id}rim" x2="1" y2="1"><stop stop-color="#e6fbff"/><stop offset=".45" stop-color="#6fbfe0"/><stop offset="1" stop-color="#2d5c8e"/></linearGradient>
      <linearGradient id="${id}base" x2="0" y2="1"><stop stop-color="#30507f"/><stop offset="1" stop-color="#101f3d"/></linearGradient>
      <linearGradient id="${id}ray" x1="1" x2="0"><stop stop-color="#fff0b8" stop-opacity=".8"/><stop offset="1" stop-color="#fff0b8" stop-opacity="0"/></linearGradient>
      <radialGradient id="${id}moon"><stop offset=".3" stop-color="#fff4cf" stop-opacity=".6"/><stop offset="1" stop-color="#fff4cf" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}glass" cx="36%" cy="28%" r="78%"><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#b8ecff" stop-opacity=".34"/></radialGradient>
      ${shadow(id, "#050b18", 0.5)}
    </defs>
    <g filter="url(#${id}sh)"><path class="${id}sil" transform="translate(0 7)" d="M160 52A102 102 0 0 1 226 232L250 302H70L94 232A102 102 0 0 1 160 52Z"/></g>

    <path d="M151 52q9 -5 18 0l3 7h-24z" fill="#d9b673"/>
    <path d="M165 20a16 16 0 1 0 10 27a13 13 0 1 1 -10 -27z" fill="#ffe6a4" stroke="#b98f4a" stroke-width="1.300"/>
    <path class="glint" d="M181 20l2 5l5 2l-5 2l-2 5l-2 -5l-5 -2l5 -2z" fill="#fff6d6"/>

    <g clip-path="url(#${id}orb)">
      <rect x="58" y="52" width="204" height="204" fill="url(#${id}sky)"/>
      <g fill="#fffbe0">${stars.map(([x, y, r], i) => `<circle class="glint" style="animation-delay:-${i * 0.9}s" cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>
      <circle cx="112" cy="90" r="32" fill="url(#${id}moon)"/><circle cx="112" cy="90" r="14" fill="#fff4cf"/>
      <g fill="#e9d8a8"><circle cx="107" cy="86" r="3"/><circle cx="117" cy="93" r="2.200"/><circle cx="111" cy="97" r="1.500"/></g>
      <path class="cloudlet" d="M120 102q3 -8 12 -6q7 -7 15 0q8 0 9 6z" fill="#a9c4e2" opacity=".5"/>
      <path d="M50 160L84 132L108 148L138 124L170 150L200 134L270 160V260H50Z" fill="#1c3257"/>
      <path d="M50 172Q100 150 150 166T270 152V260H50Z" fill="#132545"/>

      <g class="widget-action" data-wact="toggle_pause">
        <title>点击灯塔：暂停 / 继续提醒</title>
        <g data-slot="ray" class="ray" style="transform-origin:232px 104px" opacity="${paused ? 0 : 1}"><path d="M232 104L92 78V128Z" fill="url(#${id}ray)"/></g>
        <path d="M212 170q6 -22 20 -22t32 22z" fill="#0d1a33"/>
        <path d="M226 112h12l5 48h-22z" fill="#f7ead2"/><path d="M225 122h14l1.200 11h-16.400zM223 142h18l1.200 11h-20.400z" fill="#d6594b"/><path d="M233 112h5l5 48h-7z" fill="#24324e" opacity=".28"/>
        <rect x="223" y="109" width="18" height="4" rx="1.500" fill="#182c4d"/>
        <rect data-slot="lbody" x="226.500" y="98" width="11" height="11" rx="2" fill="${paused ? "#607794" : "#ffe69e"}"/>
        <path d="M224 98q8 -12 16 0z" fill="#d6594b"/><circle cx="232" cy="90" r="1.800" fill="#ffe69e"/>
        <circle data-slot="lglow" cx="232" cy="104" r="22" fill="url(#${id}moon)" opacity="${paused ? 0 : 1}"/>
        <rect x="216" y="86" width="34" height="76" fill="transparent"/>
      </g>

      <g data-slot="tide" class="tide" transform="translate(0 ${tideY(pct)})">
        <g class="wave w2"><path d="${wave(-3, 11)}" fill="#8fd6ee" opacity=".45"/></g>
        <g class="ripple"><g transform="translate(76 -12)"><path d="M0 8H28L22 15H6Z" fill="#8c4a34"/><path d="M13 -14V6H1Z" fill="#fff5de"/><path d="M15 -10L25 6H15Z" fill="#e9c98f"/></g></g>
        <g class="wave"><path d="${wave(0, 9)}" fill="url(#${id}deep)"/></g>
        <g class="wave w2" fill="none" stroke="#d9f6ff" stroke-width="1.600" opacity=".7"><path d="M-80 9${repeat(7, () => "q20 -7 40 0t40 0")}"/></g>
      </g>
      <path d="M86 238q-6 -14 0 -26t-2 -20M96 244q8 -14 2 -26M226 242q8 -12 2 -26t4 -18" fill="none" stroke="#1f7d78" stroke-width="3.500" stroke-linecap="round" opacity=".75"/>
      <g class="fish" fill="#ffc27a"><path d="M118 226q9 -8 19 0q-10 8 -19 0zM118 226l-7 -5v10z"/><circle cx="132" cy="225" r="1.200" fill="#3c2418"/></g>
      <g fill="none" stroke="#d9f6ff" stroke-width="1.200"><circle class="bubble" cx="104" cy="232" r="2.600"/><circle class="bubble p2" cx="206" cy="236" r="3.200"/><circle class="bubble p3" cx="180" cy="238" r="2"/></g>
    </g>

    <g pointer-events="none">
    <circle cx="160" cy="154" r="100" fill="url(#${id}glass)" stroke="url(#${id}rim)" stroke-width="4"/>
    <path d="M78 134A86 86 0 0 1 126 76" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"/><circle cx="138" cy="70" r="3.200" fill="#fff" opacity=".55"/>
    <path d="M236 196A88 88 0 0 1 206 228" fill="none" stroke="#c9f1ff" stroke-width="4" stroke-linecap="round" opacity=".4"/>

    <text data-slot="time" x="156" y="170" text-anchor="middle" fill="#fff" stroke="#0a1730" stroke-opacity=".5" stroke-width="5" paint-order="stroke" stroke-linejoin="round" font-size="47" font-weight="600" font-family="Segoe UI, sans-serif">${timeStr}</text>
    <rect class="w-meta" x="84" y="182" width="152" height="24" rx="12" fill="#0a1730" opacity=".8" stroke="#9be0fa" stroke-opacity=".4"/>
    <text class="w-meta" data-slot="meta" x="160" y="198.500" text-anchor="middle" fill="#e6f7ff" font-size="13.500" font-weight="600">${meta}</text>
    </g>

    <path d="M88 240Q160 268 232 240L250 292Q252 304 240 304H80Q68 304 70 292Z" fill="url(#${id}base)" stroke="#7fc7e6" stroke-width="1.500"/>
    <path d="M88 240Q160 268 232 240L235 249Q160 278 85 249Z" fill="#e0be7e"/>
    <path d="M85 249Q160 278 235 249" fill="none" stroke="#8a6832" stroke-width="1.300"/>
    <g fill="none" stroke="#7fc7e6" stroke-width="1.500" opacity=".5"><path d="M78 296q5 -6 10 0t10 0M222 296q5 -6 10 0t10 0"/></g>
    <g class="widget-action" data-wact="start_rest">
      <title>开始休息</title>
      <rect x="90" y="268" width="100" height="29" rx="14.500" fill="#9bdcf2" stroke="#fff" stroke-opacity=".7" stroke-width="1.300"/>
      <text data-slot="rest" x="140" y="287.500" text-anchor="middle" fill="#0b1a30" font-size="14" font-weight="700">${resting ? "休息中" : "开始休息"}</text>
    </g>
    <g class="widget-action" data-wact="toggle_pause">
      <title data-slot="ptitle">${paused ? "继续提醒" : "暂停提醒"}</title>
      <circle cx="213" cy="282.500" r="14.500" fill="#16294b" stroke="#9bdcf2" stroke-width="1.600"/>
      <path data-slot="picon" d="${paused ? PLAY : PAUSE}" fill="#d9f6ff"/>
    </g>
    ${widgetDetails(2)}
  </svg>`;
}

/* ---- 3 · 黑胶茶室: a walnut turntable with a VU meter and a cup of tea ---- */
/** The shine on the disc is lopsided, so it stays out of the turning group and off its axis. */
function turntable(id, { timeStr, pct, task, paused, resting, meta }) {
  const disc = VINYL_DISCS[resting ? "休息" : task] || VINYL_DISCS["其他"];
  return `
  <svg class="sculpt-svg" viewBox="0 -52 344 330" data-wtheme="3" role="img" aria-label="黑胶唱机摆件">
    <defs>
      <linearGradient id="${id}wood" x2="1" y2="1"><stop stop-color="#8a5534"/><stop offset=".5" stop-color="#5f3621"/><stop offset="1" stop-color="#371d12"/></linearGradient>
      <linearGradient id="${id}brass" x2="1" y2="1"><stop stop-color="#ffe9b8"/><stop offset=".5" stop-color="#d9a358"/><stop offset="1" stop-color="#8d5d28"/></linearGradient>
      <linearGradient id="${id}btn" x2="0" y2="1"><stop stop-color="#f1bb6c"/><stop offset="1" stop-color="#c97f34"/></linearGradient>
      <radialGradient id="${id}wax"><stop offset=".4" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>
      <clipPath id="${id}deck"><rect x="50" y="36" width="276" height="214" rx="20"/></clipPath>
      ${shadow(id, "#120804", 0.5)}
    </defs>
    <g filter="url(#${id}sh)"><path class="${id}sil" transform="translate(0 7)" d="M70 36H306Q326 36 326 56V234Q326 254 306 254H70Q50 254 50 234V200A100 100 0 0 1 50 64Q50 36 70 36Z"/></g>

    <rect x="74" y="246" width="30" height="14" rx="4" fill="#1d0f09"/><rect x="272" y="246" width="30" height="14" rx="4" fill="#1d0f09"/>
    <rect x="50" y="36" width="276" height="218" rx="20" fill="#27130b"/>
    <rect x="50" y="36" width="276" height="211" rx="20" fill="url(#${id}wood)"/>
    <g clip-path="url(#${id}deck)" fill="none" stroke="#2f180e" stroke-width="1.400" opacity=".5">
      ${repeat(12, (i) => `<path d="M40 ${48 + i * 18}q70 ${i % 2 ? 9 : -7} 140 1t160 ${i % 3 ? -4 : 7}"/>`)}
      <path d="M236 214q22 -16 46 0t-46 0zM246 214q12 -8 26 0t-26 0z"/>
    </g>
    <rect x="55" y="41" width="266" height="201" rx="16" fill="none" stroke="url(#${id}brass)" stroke-width="1.800"/>
    <g fill="url(#${id}brass)" stroke="#5c3818" stroke-width=".8"><circle cx="312" cy="52" r="3.500"/><circle cx="312" cy="231" r="3.500"/><circle cx="66" cy="52" r="3.500"/></g>

    <g transform="translate(122 136)">
      <circle cy="6" r="101" fill="#0d0604" opacity=".5"/>
      <circle r="100" fill="url(#${id}brass)"/>
      <g class="spin">${repeat(48, (i) => `<circle cx="${(97 * Math.cos((i * Math.PI) / 24)).toFixed(1)}" cy="${(97 * Math.sin((i * Math.PI) / 24)).toFixed(1)}" r="1.300" fill="#5a3818"/>`)}</g>
      <circle data-slot="disc-rim" r="94" fill="${disc.rim}"/>
      ${repeat(16, (i) => `<circle r="${43 + i * 3.1}" fill="none" stroke="#fff" stroke-opacity="${i % 5 === 4 ? 0.02 : 0.1}" stroke-width="${i % 5 === 4 ? 2.4 : 0.8}"/>`)}
      <circle r="94" fill="url(#${id}wax)"/>
      <path d="M0 0L-82 -45A94 94 0 0 1 -44 -83ZM0 0L82 45A94 94 0 0 1 44 83Z" fill="#fff6da" opacity=".13"/>
      <path d="M0 0L-70 -62A94 94 0 0 1 -56 -75ZM0 0L70 62A94 94 0 0 1 56 75Z" fill="#fff6da" opacity=".16"/>
      <path d="M-66 20A69 69 0 0 0 -30 62" stroke="#fff6da" stroke-opacity=".2" stroke-width="1.500" fill="none"/>
      <g data-slot="spin" class="spin">
        <circle data-slot="disc-label" r="40" fill="${disc.label}"/>
        <circle data-slot="disc-ring" r="34" fill="none" stroke="${disc.ring}" stroke-width="1.600"/>
        <path d="M-12 -27q12 -7 24 0M-14 27q14 6 28 0" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>
        <circle cx="0" cy="-32" r="1.800" fill="#fff" opacity=".8"/>
      </g>
      <rect x="-58" y="-21" width="116" height="42" rx="21" fill="#170c08" opacity=".93" stroke="url(#${id}brass)" stroke-width="1.800"/>
      <text data-slot="time" y="10.500" text-anchor="middle" fill="#fff9eb" font-size="31" font-weight="700" font-family="Georgia, serif">${timeStr}</text>
    </g>

    <g transform="translate(290 143)">
      <rect x="-27" y="-23" width="54" height="42" rx="6" fill="#1a0e08" stroke="url(#${id}brass)" stroke-width="1.800"/>
      <rect x="-22" y="-18" width="44" height="29" rx="3" fill="#fbe7bd"/>
      <path d="M-16 0A22 22 0 0 1 16 0" fill="none" stroke="#6b4527" stroke-width="1.300"/><path d="M-16 0A22 22 0 0 1 -9.500 -5" fill="none" stroke="#c8402a" stroke-width="2.800"/>
      <g data-slot="vu" class="pivot vu" style="transform:translate(0px,11px) rotate(${vuAngle(pct)}deg)"><path d="M0 0V-23" stroke="#3a2013" stroke-width="1.700" stroke-linecap="round"/></g>
      <rect x="-22" y="8" width="44" height="6" fill="#1a0e08"/>
    </g>

    <g class="widget-action" data-wact="toggle_pause" transform="translate(284 78)">
      <title>点击唱针：暂停 / 继续提醒</title>
      <circle r="23" fill="#1d0f09" stroke="url(#${id}brass)" stroke-width="2.500"/><circle r="15" fill="#3a2114"/>
      <g data-slot="arm" class="arm" style="transform:rotate(${armAngle(pct, paused || resting)}deg)">
        <path d="M13 -16L-12 22Q-30 52 -66 65" fill="none" stroke="#120805" stroke-opacity=".5" stroke-width="9" stroke-linecap="round" transform="translate(3 5)"/>
        <path d="M13 -16L-12 22Q-30 52 -66 65" fill="none" stroke="url(#${id}brass)" stroke-width="5.500" stroke-linecap="round"/>
        <path d="M13 -16L-12 22Q-30 52 -66 65" fill="none" stroke="#fff6da" stroke-width="1.300" stroke-linecap="round" opacity=".8"/>
        <rect x="-9" y="-10" width="18" height="18" rx="4" transform="translate(15 -19) rotate(33)" fill="#2b1810" stroke="url(#${id}brass)" stroke-width="1.800"/>
        <path d="M-60 57L-54 69L-74 78L-81 66Z" fill="#2b1810" stroke="url(#${id}brass)" stroke-width="1.500"/>
      </g>
      <circle r="8" fill="url(#${id}brass)"/><circle r="2.500" fill="#4a2c16"/>
      <circle data-slot="led" cx="-28" cy="-22" r="3.200" fill="${paused ? "#6b4c3c" : "#ffb347"}"/>
    </g>

    <rect class="w-meta" x="214" y="174" width="104" height="24" rx="9" fill="#170c08" opacity=".85" stroke="#e0ad66" stroke-opacity=".4"/>
    <text class="w-meta" data-slot="meta" x="266" y="190.500" text-anchor="middle" fill="#fdeccf" font-size="13.500" font-weight="600">${meta}</text>
    <g class="widget-action" data-wact="start_rest">
      <title>开始休息</title>
      <rect x="214" y="204" width="104" height="33" rx="11" fill="#2a150c"/><rect x="214" y="203" width="104" height="31" rx="11" fill="url(#${id}btn)" stroke="#ffe5b5" stroke-width="1.300"/>
      <text data-slot="rest" x="266" y="223.500" text-anchor="middle" fill="#24120a" font-size="14.500" font-weight="700">${resting ? "休息中" : "开始休息"}</text>
    </g>

    <g transform="translate(52 236)">
      <g class="puffs" fill="none" stroke="#fff3d8" stroke-width="2.600" stroke-linecap="round"><path class="steam" d="M-7 -21q-6 -6 0 -12t0 -11"/><path class="steam p2" d="M6 -21q-6 -6 0 -12t0 -11"/></g>
      <ellipse cy="20" rx="34" ry="7" fill="#20110a"/><ellipse cy="17.500" rx="32" ry="6" fill="#e9d3a9"/><ellipse cy="16.500" rx="20" ry="3" fill="#c3a676"/>
      <path d="M20 -8q16 -3 14 8t-19 10" fill="none" stroke="#f4e3c1" stroke-width="4.500"/>
      <path d="M-22 -14H22Q22 15 6 17H-6Q-22 15 -22 -14Z" fill="#f4e3c1"/><path d="M8 -14H22Q22 15 6 17Q14 6 8 -14Z" fill="#b8925f" opacity=".45"/>
      <path d="M-21 -3Q0 4 21 -3" fill="none" stroke="#2b8a6b" stroke-width="2.500"/>
      <ellipse cy="-14" rx="22" ry="5.500" fill="#fbeed3"/><ellipse cy="-13.500" rx="18" ry="3.800" fill="#8d4a22"/>
    </g>
    ${widgetDetails(3)}
  </svg>`;
}

/** What a widget shows of the state: during a break its clock counts the break, not the time to the next one. */
export const artOf = (live) => ({
  timeStr: fmtClock(live.rest ? live.rest.left : live.estimate),
  staminaPct: live.stamina.stamina_pct,
  task: live.coarse_task,
  scene: live.scene,
  domDim: live.stamina.dominant_dim,
  paused: live.paused,
  resting: Boolean(live.rest),
  rested: Boolean(live.rest?.milestone),
});

export function renderSculpturalWidget(theme, data = {}) {
  const d = { timeStr: "16:05", staminaPct: 72, task: "编程编辑", domDim: "near", paused: false, resting: false, ...data };
  d.pct = clampPct(d.staminaPct);
  const id = `sw${++uid}`;
  d.meta = metaText(theme, d.scene || d.task, d.pct, d);
  if (theme > 3) return renderSculpt(theme - 4, id, d);
  return [cabin, balloon, globe, turntable][theme](id, d);
}

/** Updates the widget in place every second; nothing is torn down, so nothing flickers. */
export function patchSculpturalWidget(svgEl, theme, { timeStr, staminaPct, task, scene, domDim, paused, resting, rested }) {
  if (!svgEl) return;
  const pct = clampPct(staminaPct);
  const q = (slot) => svgEl.querySelector(`[data-slot="${slot}"]`);
  const text = (slot, value) => {
    const el = q(slot);
    const said = t(value);
    if (el && el.textContent !== said) el.textContent = said;
  };
  const set = (slot, name, value) => {
    const el = q(slot);
    if (el && el.getAttribute(name) !== String(value)) el.setAttribute(name, value);
  };

  text("time", timeStr);
  text("meta", metaText(theme, scene || task, pct, { paused, resting, rested }));
  text("rest", resting ? "休息中" : theme === 1 ? "休息" : "开始休息");

  if (theme > 3) return patchSculpt(svgEl, pct, paused);
  if (theme === 0) {
    const lit = paused ? "#8a7a69" : "#ffe59a";
    set("win", "fill", lit);
    set("lbody", "fill", lit);
    set("glow", "opacity", paused ? 0.08 : 0.8);
    set("lglow", "opacity", paused ? 0.08 : 0.9);
    set("bar", "width", (1.64 * pct).toFixed(1));
  } else if (theme === 1) {
    set("bar", "stroke-dasharray", `${pct} 200`);
    set("lglow", "opacity", paused ? 0 : 0.95);
    set("flame", "opacity", paused ? 0.12 : 1);
    set("needle", "transform", `translate(128 284.500) rotate(${NEEDLE[domDim] || 0})`);
    q("float")?.classList.toggle("float-gentle", !paused);
  } else if (theme === 2) {
    set("tide", "transform", `translate(0 ${tideY(pct)})`);
    set("lbody", "fill", paused ? "#607794" : "#ffe69e");
    set("lglow", "opacity", paused ? 0 : 1);
    set("ray", "opacity", paused ? 0 : 1);
    set("picon", "d", paused ? PLAY : PAUSE);
    text("ptitle", paused ? "继续提醒" : "暂停提醒");
  } else {
    const disc = VINYL_DISCS[resting ? "休息" : task] || VINYL_DISCS["其他"];
    set("disc-rim", "fill", disc.rim);
    set("disc-label", "fill", disc.label);
    set("disc-ring", "stroke", disc.ring);
    set("led", "fill", paused ? "#6b4c3c" : "#ffb347");
    const arm = q("arm");
    if (arm) arm.style.transform = `rotate(${armAngle(pct, paused || resting)}deg)`;
    const vu = q("vu");
    if (vu) vu.style.transform = `translate(0px, 11px) rotate(${vuAngle(pct)}deg)`;
  }
}
