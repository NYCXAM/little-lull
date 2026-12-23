/**
 * Desktop widgets of the newer themes, all 320 x 306. They share one set of data slots
 * (time, meta, rest, bar, tide, picon), so patchSculpt() keeps every one of them up to date.
 */
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const PAUSE = "M-5 -6h3.6v12h-3.6zM1.4 -6h3.6v12h-3.600z";
const PLAY = "M-3.500 -6.500L6 0L-3.500 6.500Z";
const lg = (id, stops, across = false) => `<linearGradient id="${id}" x2="${+across}" y2="${+!across}">${stops.map(([c, o = 1], i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}" stop-opacity="${o}"/>`).join("")}</linearGradient>`;
const rg = (id, c, o = 0.95) => `<radialGradient id="${id}"><stop stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;

const frame = (id, label, d, { defs = "", silhouette, shade = "#0b1c22", art }) => `
  <svg class="sculpt-svg ${d.paused ? "is-off" : ""}" viewBox="0 0 320 306" role="img" aria-label="${label}">
    <defs>${defs}<filter id="${id}sh" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="6"/></filter></defs>
    <g filter="url(#${id}sh)"><path transform="translate(0 7)" d="${silhouette}" fill="${shade}" opacity=".36"/></g>
    ${art}
  </svg>`;
const time = (d, x, y, fill, size = 47, font = "Segoe UI, sans-serif", weight = 700) =>
  `<text data-slot="time" x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-size="${size}" font-weight="${weight}" font-family="${font}" letter-spacing="-1.5">${d.timeStr}</text>`;
const meta = (d, x, y, fill, bg = "") =>
  (bg ? `<rect class="w-meta" x="${x - 78}" y="${y - 16}" width="156" height="23" rx="11.500" fill="${bg}"/>` : "") +
  `<text class="w-meta" data-slot="meta" x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-size="13.500" font-weight="600">${d.metaText}</text>`;
const bar = (d, x, y, w, track, fill, h = 7) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${track}"/><rect data-slot="bar" data-max="${w}" x="${x}" y="${y}" width="${((w * d.pct) / 100).toFixed(1)}" height="${h}" rx="${h / 2}" fill="${fill}"/>`;
const restBtn = (d, x, y, w, fill, stroke, ink = "#fff", rx = 10) => `
  <g class="widget-action" data-wact="start_rest"><title>开始休息</title>
    <rect x="${x - w / 2}" y="${y}" width="${w}" height="33" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
    <text data-slot="rest" x="${x}" y="${y + 22}" text-anchor="middle" fill="${ink}" font-size="14.500" font-weight="700">${d.resting ? "休息中" : "开始休息"}</text>
  </g>`;
/** Anything drawn in `art` pauses on a click; the round badge says so. */
const pauseBtn = (d, x, y, fill, stroke, ink, art = "", hit = "") => `
  <g class="widget-action" data-wact="toggle_pause"><title data-slot="ptitle">${d.paused ? "继续提醒" : "暂停提醒"}</title>
    ${art}${hit ? `<path d="${hit}" fill="transparent"/>` : ""}
    <circle cx="${x}" cy="${y}" r="13" fill="${fill}" stroke="${stroke}" stroke-width="1.800"/>
    <path data-slot="picon" transform="translate(${x} ${y})" d="${d.paused ? PLAY : PAUSE}" fill="${ink}"/>
  </g>`;

/* ---- 4 · 西湖: a pavilion on the lake, with one of the stone lanterns ---- */
function pavilion(id, d) {
  const roof = (y, half, rise) => `
    <path d="M${160 - half} ${y}Q${160 - half * 0.7} ${y - rise * 0.2} ${160 - half * 0.42} ${y - rise}H${160 + half * 0.42}Q${160 + half * 0.7} ${y - rise * 0.2} ${160 + half} ${y}Q${160 + half * 0.8} ${y + 7} ${160 + half * 0.72} ${y + 5}Q160 ${y - 3} ${160 - half * 0.72} ${y + 5}Q${160 - half * 0.8} ${y + 7} ${160 - half} ${y}Z" fill="url(#${id}tile)" stroke="#1d3a37" stroke-width="1.800" stroke-linejoin="round"/>
    ${repeat(15, (i) => { const t = (i - 7) / 7; return `<path d="M${(160 + t * half * 0.4).toFixed(1)} ${y - rise + 2}Q${(160 + t * half * 0.58).toFixed(1)} ${(y - rise * 0.34).toFixed(1)} ${(160 + t * half * 0.76).toFixed(1)} ${y + 1}" fill="none" stroke="#1d3a37" stroke-width="1.200" opacity=".55"/>`; })}
    <path d="M${160 - half * 0.42} ${y - rise}H${160 + half * 0.42}" stroke="#d3b36a" stroke-width="4" stroke-linecap="round"/>`;
  return frame(id, "西湖湖心亭摆件", d, {
    defs: lg(`${id}tile`, [["#5f8f86"], ["#2f5a55"]]) + lg(`${id}lake`, [["#8fd0c6"], ["#2f7c80"]]) + lg(`${id}bar`, [["#e88aa0"], ["#ffd9a0"]], true) + rg(`${id}glow`, "#ffdf95"),
    silhouette: "M160 14L214 34L236 74L296 104L262 122V228L306 256Q300 288 160 292Q20 288 14 256L58 228V122L24 104L84 74L106 34Z",
    art: `
      <path d="M12 256Q30 234 92 232H228Q290 234 308 256Q300 288 160 291Q20 288 12 256Z" fill="url(#${id}lake)"/>
      <g class="ripple" fill="none" stroke="#e8fbf5" stroke-width="1.800" stroke-linecap="round" opacity=".8"><path d="M34 268q18 7 40 8M236 280q26 -2 42 -10M108 284q44 3 84 0"/></g>
      <g transform="translate(40 246)"><path d="M-3 4Q3 -60 -6 -104L4 -106Q10 -50 7 4Z" fill="#5b4634"/>
        ${repeat(3, (k) => `<g class="sway" style="animation-delay:-${k * 1.600}s">${repeat(7, (i) => { const t = (i * 3 + k - 10) / 10; return `<path d="M${(t * 12).toFixed(1)} -108Q${(t * 30).toFixed(1)} -124 ${(t * 40).toFixed(1)} ${(-34 - Math.abs(Math.sin(i * 2 + k)) * 30).toFixed(1)}" fill="none" stroke="${i % 2 ? "#8fc063" : "#5f9a4e"}" stroke-width="3.400" stroke-dasharray="5.500 2.800" stroke-linecap="round"/>`; })}</g>`)}</g>
      <circle cx="160" cy="26" r="5.500" fill="#e3c06c"/><path d="M160 8Q155 16 160 22Q165 16 160 8Z" fill="#e3c06c"/>
      <rect x="112" y="68" width="96" height="16" fill="#8e3f33"/>${repeat(7, (i) => `<rect x="${117 + i * 13}" y="71" width="8" height="11" fill="#f1d08c"/>`)}
      ${roof(70, 84, 38)}
      <rect x="62" y="116" width="196" height="122" fill="#f3ead6"/><rect x="62" y="116" width="196" height="16" fill="#2f5a55"/>
      ${repeat(12, (i) => `<path d="M${70 + i * 16.300} 120l6 4 6 -4v8l-6 -4 -6 4z" fill="#d3b36a" opacity=".85"/>`)}
      ${repeat(13, (i) => `<path d="M72 ${139 + i * 7.400}H248" stroke="#d9c9a5" stroke-width="1"/>`)}
      ${roof(116, 134, 32)}
      <rect x="62" y="120" width="12" height="120" rx="2" fill="#a8473a"/><rect x="246" y="120" width="12" height="120" rx="2" fill="#a8473a"/><path d="M65 122v116M249 122v116" stroke="#d98270" stroke-width="2" opacity=".7"/>
      ${time(d, 160, 176, "#20403b")}
      ${meta(d, 160, 196, "#4a5f56")}${bar(d, 84, 204, 152, "#d9cba8", `url(#${id}bar)`)}
      <path d="M46 238H274L284 254H36Z" fill="#c9c3b3"/><path d="M36 254H284V262H36Z" fill="#96907f"/>
      ${repeat(13, (i) => `<path d="M${52 + i * 18} 226v14" stroke="#e9e3d2" stroke-width="4"/>`)}<path d="M46 226H274" stroke="#e9e3d2" stroke-width="4" stroke-linecap="round"/>
      <g transform="translate(70 276)"><ellipse rx="25" ry="8" fill="#3f8757"/><ellipse cx="-6" cy="-2" rx="15" ry="4" fill="#62a86c" opacity=".7"/><path d="M4 -3Q-11 -8 -8 -20Q-1 -14 4 -3Q19 -8 16 -20Q9 -14 4 -3Z" fill="#fbd0d9"/><path d="M4 -3Q-4 -14 4 -27Q12 -14 4 -3Z" fill="#f290aa"/></g>
      ${restBtn(d, 160, 224, 118, "#2f6f66", "#f3dc9e")}
      ${pauseBtn(d, 284, 270, "#2f5a55", "#f3dc9e", "#fff3cf", `
        <circle class="when-on" cx="284" cy="218" r="32" fill="url(#${id}glow)"/>
        <path d="M273 258L276 240H292L295 258Z" fill="#a9a698"/><path d="M279 240v-6h10v6z" fill="#8f8c80"/><ellipse cx="284" cy="219" rx="18" ry="16" fill="#c4c0b1"/><path d="M296 208Q302 214 302 220Q300 230 291 234Q298 222 296 208Z" fill="#8f8c80" opacity=".6"/>
        <g class="lampface"><circle cx="284" cy="219" r="5.500"/><ellipse cx="272" cy="219" rx="2.800" ry="5"/><ellipse cx="296" cy="219" rx="2.800" ry="5"/></g>
        <path d="M262 206Q276 202 279 192H289Q292 202 306 206Q284 211 262 206Z" fill="#8a877b"/><path d="M280 192Q277 184 284 181Q291 184 288 192ZM282 181Q280 174 284 168Q288 174 286 181Z" fill="#b0ac9e"/>`, "M260 166H310V284H260Z")}`,
  });
}

/* ---- 5 · 茶山与运河: a glass of Longjing; the tea is the energy left ---- */
function teaGlass(id, d) {
  const leaf = (x, y, r, k = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})"><path d="M0 0Q-6 -13 0 -27Q6 -13 0 0Z" fill="#6f9a3c"/><path d="M0 0Q3 -10 10 -17Q9 -5 0 0Z" fill="#8db44e"/></g>`;
  return frame(id, "龙井茶杯摆件", d, {
    defs: lg(`${id}tea`, [["#dfe39a", 0.96], ["#c3cc62", 0.98]]) + lg(`${id}wood`, [["#a9764c"], ["#6d4529"]]) + lg(`${id}vase`, [["#b9dcc9"], ["#6fa891"]], true) + `<clipPath id="${id}in"><path d="M84 34H236L226 226Q225 236 214 236H106Q95 236 94 226Z"/></clipPath>`,
    silhouette: "M76 24H244L236 240H304L296 292H24L16 240H84Z",
    art: `
      <path d="M76 26H244L234 228Q232 244 216 244H104Q88 244 86 228Z" fill="#f7faf1" opacity=".93"/>
      <g clip-path="url(#${id}in)">
        <g class="tide" data-slot="tide" data-top="52" data-span="150" transform="translate(0 ${(52 + (1 - d.pct / 100) * 150).toFixed(1)})">
          <rect x="70" y="0" width="180" height="230" fill="url(#${id}tea)"/><ellipse cx="160" cy="0" rx="78" ry="6" fill="#eef0b8"/><ellipse cx="160" cy="0" rx="78" ry="6" fill="none" stroke="#a9b24a" stroke-width="1.200"/>
          <g class="float">${leaf(116, 26, -12, 0.8)}${leaf(204, 32, 14, 0.76)}${leaf(178, 21, 4, 0.6)}</g>
        </g>
        ${leaf(108, 236, -16)}${leaf(128, 238, 6, 1.100)}${leaf(148, 237, -7, 0.9)}${leaf(170, 238, 9)}${leaf(192, 237, -5, 1.150)}${leaf(211, 236, 15, 0.9)}
      </g>
      <path d="M76 26H244L234 228Q232 244 216 244H104Q88 244 86 228Z" fill="none" stroke="#dfe9df" stroke-width="4"/><path d="M76 26H244L234 228Q232 244 216 244H104Q88 244 86 228Z" fill="none" stroke="#7f9a8a" stroke-width="1.200"/>
      <path d="M94 44L101 214" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/><path d="M226 60L221 150" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>
      <g class="puffs when-on" fill="none" stroke="#fbfff2" stroke-width="3.400" stroke-linecap="round"><path class="steam" d="M140 20q-7 -5 0 -11t0 -8"/><path class="steam p2" d="M176 20q-7 -5 0 -11t0 -8"/></g>
      <rect x="94" y="86" width="132" height="84" rx="14" fill="#fbfdf3" opacity=".84"/>
      ${time(d, 160, 134, "#2f4422")}${meta(d, 160, 157, "#4d6338")}
      <g transform="translate(38 246)"><path d="M-3 -44Q-20 -92 -8 -130M-6 -84Q-26 -96 -30 -112M-8 -104Q10 -112 14 -128" fill="none" stroke="#6b4e33" stroke-width="2.600" stroke-linecap="round"/>
        ${[[-16, -118], [-2, -126], [12, -122], [-30, -106], [-22, -90], [4, -104]].map(([x, y], i) => `<path d="M${x} ${y}q${i % 2 ? 13 : -13} -9 ${i % 2 ? 21 : -21} 1q${i % 2 ? -9 : 9} 9 ${i % 2 ? -21 : 21} -1z" fill="${i % 2 ? "#4f7d45" : "#6b9a52"}"/>`).join("")}
        ${repeat(24, (i) => `<circle cx="${(-10 + Math.cos(i * 2.400) * (6 + (i % 7) * 3)).toFixed(1)}" cy="${(-108 + Math.sin(i * 2.400) * (6 + (i % 6) * 3)).toFixed(1)}" r="2.500" fill="${i % 3 ? "#f3bd3f" : "#ffe08a"}"/>`)}
        <path d="M-9 -46H9L7 -36Q20 -26 18 -10Q16 2 8 4H-8Q-16 2 -18 -10Q-20 -26 -7 -36Z" fill="url(#${id}vase)"/></g>
      <path d="M22 244H298L306 262H14Z" fill="url(#${id}wood)"/><path d="M14 262H306L300 290H20Z" fill="#5a3822"/><path d="M26 247H294" stroke="#d9a878" stroke-width="1.600" opacity=".7"/>
      ${restBtn(d, 152, 250, 122, "#4f7d45", "#eef0b8")}
      ${pauseBtn(d, 278, 268, "#3f2616", "#eef0b8", "#eef0b8", `<path d="M258 186h40v58h-40z" fill="#4f7d45"/><path d="M256 180q0 -8 22 -8t22 8v9h-44z" fill="#3f6638"/><rect x="264" y="198" width="28" height="36" rx="3" fill="#f7f2dc"/><text x="278" y="213" text-anchor="middle" font-size="13" font-weight="700" fill="#4a3a26" font-family="KaiTi, STKaiti, serif">龙</text><text x="278" y="228" text-anchor="middle" font-size="13" font-weight="700" fill="#4a3a26" font-family="KaiTi, STKaiti, serif">井</text>`)}`,
  });
}

/* ---- 6 · 雨天窗边: a small window with rain running down; the candle is the pause switch ---- */
function rainWindow(id, d) {
  return frame(id, "雨天窗边摆件", d, {
    defs: lg(`${id}sky`, [["#2c3f57"], ["#50697c"]]) + lg(`${id}bar`, [["#8fc3d9"], ["#ffd59a"]], true) + rg(`${id}glow`, "#ffc06a") + `<clipPath id="${id}in"><rect x="56" y="30" width="208" height="180" rx="6"/></clipPath>`,
    silhouette: "M40 14H280V206H308V262H292V292H28V262H12V206H40Z",
    art: `
      <rect x="42" y="16" width="236" height="204" rx="12" fill="#a27b58"/><rect x="42" y="16" width="236" height="204" rx="12" fill="none" stroke="#6d4d35" stroke-width="2"/><rect x="50" y="24" width="220" height="192" rx="8" fill="#7b5a41"/>
      <g clip-path="url(#${id}in)">
        <rect x="56" y="30" width="208" height="180" fill="url(#${id}sky)"/>
        ${repeat(7, (i) => { const h = 34 + ((i * 29) % 40); return `<rect x="${58 + i * 30}" y="${210 - h}" width="26" height="${h}" fill="#2b3a4c"/>${repeat(4, (j) => `<rect x="${63 + i * 30 + (j % 2) * 10}" y="${216 - h + Math.floor(j / 2) * 13}" width="6" height="7" fill="#ffcf83" opacity="${(i + j) % 3 ? 0.75 : 0.15}"/>`)}`; })}
        <g class="rainfall" opacity=".55">${repeat(44, (i) => `<path d="M${56 + ((i * 47) % 214)} ${-260 + ((i * 83) % 470)}l-2 13" stroke="#dcebf4" stroke-width="1.200"/>`)}</g>
        ${repeat(24, (i) => `<ellipse cx="${62 + ((i * 53) % 198)}" cy="${36 + ((i * 37) % 166)}" rx="${1.400 + (i % 3) * 0.7}" ry="${1.800 + (i % 3) * 0.9}" fill="#e8f4fa" opacity=".5"/>`)}
        ${repeat(5, (i) => `<g transform="translate(${76 + i * 42} 26)"><g class="trickle" style="animation-delay:-${i * 2.300}s"><path d="M0 0V-34" stroke="#eaf5fa" stroke-width="1.400" opacity=".4"/><ellipse rx="2.600" ry="3.600" fill="#eef8fc" opacity=".85"/></g></g>`)}
      </g>
      <path d="M160 30V92M160 172V210M56 76H264" stroke="#a27b58" stroke-width="6"/>
      <rect x="82" y="92" width="156" height="82" rx="14" fill="#152433" opacity=".72"/>
      ${time(d, 160, 138, "#f3f8fb")}${meta(d, 160, 160, "#c5d8e4")}
      <path d="M42 16H86Q78 90 60 128Q48 152 42 158Z" fill="#dfe3dc" opacity=".95"/><path d="M278 16H234Q242 90 260 128Q272 152 278 158Z" fill="#dfe3dc" opacity=".95"/><path d="M54 18Q54 90 47 142M70 18Q66 84 53 132M266 18Q266 90 273 142M250 18Q254 84 267 132" stroke="#b5bcb5" stroke-width="2" fill="none"/>
      <path d="M14 212H306L300 228H20Z" fill="#c39a72"/><path d="M20 228H300V262H20Z" fill="#8d6749"/><path d="M34 262H286V284H34Z" fill="#6d4d35"/>
      ${bar(d, 40, 238, 62, "#5a3f2b", `url(#${id}bar)`, 8)}
      <g transform="translate(62 214)"><path d="M-17 -24H17L13 1H-13Z" fill="#d9795a"/><rect x="-19" y="-28" width="38" height="7" rx="2" fill="#e8957a"/>${repeat(7, (i) => `<g transform="rotate(${-62 + i * 20.500} 0 -26)"><path d="M0 -26Q-8 -44 0 ${-60 - (i % 2) * 9}Q8 -44 0 -26Z" fill="${i % 2 ? "#5b8f6c" : "#7db487"}"/></g>`)}</g>
      ${restBtn(d, 172, 231, 118, "#33566b", "#ffd59a")}
      ${pauseBtn(d, 272, 246, "#3f2c1f", "#ffd59a", "#ffe6c0", `<circle class="when-on" cx="262" cy="176" r="38" fill="url(#${id}glow)"/><path d="M249 184H275V213H249Z" fill="#f3e9d4"/><path d="M249 184Q253 192 256 186Q262 196 267 186Q271 190 275 184Z" fill="#fffaf0"/><path d="M262 184V178" stroke="#3a332f" stroke-width="1.800"/><g class="when-on"><path class="flame" d="M262 160Q254 173 262 180Q270 173 262 160Z" fill="#ffb84f"/></g>`, "M240 150H296V262H240Z")}`,
  });
}

/* ---- 7 · 雪山温泉: a snow peak over a steaming pool ---- */
function hotSpring(id, d) {
  const rock = (x, y, w) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 0.6}" fill="#65737d"/><ellipse cx="${x - w * 0.12}" cy="${y - w * 0.16}" rx="${w * 0.8}" ry="${w * 0.4}" fill="#8593a0"/><path d="M${x - w * 0.86} ${y - w * 0.18}Q${x - w * 0.4} ${y - w * 0.8} ${x + w * 0.2} ${y - w * 0.62}T${x + w * 0.86} ${y - w * 0.1}Q${x + w * 0.3} ${y - w * 0.3} ${x} ${y - w * 0.16}T${x - w * 0.86} ${y - w * 0.18}Z" fill="#fbfdff"/>`;
  return frame(id, "雪山温泉摆件", d, {
    defs: lg(`${id}peak`, [["#7f9fc4"], ["#33557e"]]) + lg(`${id}pool`, [["#b5e8e4"], ["#4a9fa8"]]) + lg(`${id}bar`, [["#ff9d7a"], ["#ffe0a6"]], true) + rg(`${id}glow`, "#ffcf7a"),
    silhouette: "M160 14L214 74L246 62L300 224L308 262Q290 290 160 292Q30 290 12 262L20 224L78 78L104 92Z",
    art: `
      <path d="M160 14L208 70L244 58L300 232H20L76 74L106 90Z" fill="url(#${id}peak)"/>
      <path d="M160 14L208 70L196 84L182 74L168 92L152 76L136 94L124 82L106 90Z" fill="#fff"/><path d="M160 14L168 92L152 76L136 94L124 82L106 90Z" fill="#dce8f4"/><path d="M244 58L262 112L250 104L240 114L228 98L214 76Z" fill="#fff"/><path d="M76 74L98 86L88 100L76 94L62 112Z" fill="#fff"/>
      ${[[40, 236, 74], [62, 238, 52], [262, 238, 60], [242, 236, 42]].map(([x, y, h]) => `<g transform="translate(${x} ${y}) scale(${h / 94})"><path d="M-3 0V-14H3V0Z" fill="#4c3527"/>${[[-10, 26], [-34, 21], [-58, 15]].map(([b, w]) => `<path d="M0 ${b - 36}L${w} ${b}Q0 ${b - 7} ${-w} ${b}Z" fill="#2f5f5c"/><path d="M0 ${b - 36}L${w * 0.72} ${b - 11}Q${w * 0.3} ${b - 19} 0 ${b - 15}Q${-w * 0.36} ${b - 20} ${-w * 0.72} ${b - 11}Z" fill="#fbfdff"/>`).join("")}</g>`).join("")}
      <rect x="78" y="112" width="164" height="86" rx="16" fill="#1d3655" opacity=".62"/>
      ${time(d, 160, 158, "#fdfeff")}${meta(d, 160, 180, "#d9e8f5")}${bar(d, 92, 187, 136, "#ffffff40", `url(#${id}bar)`, 6)}
      <path d="M12 262Q20 226 160 222Q300 226 308 262Q296 290 160 292Q24 290 12 262Z" fill="#7c8a96"/><ellipse cx="160" cy="257" rx="122" ry="27" fill="url(#${id}pool)"/>
      <g class="ripple" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" opacity=".8"><path d="M62 254q18 6 34 5M226 268q20 0 34 -6M78 270q12 4 26 4"/></g>
      ${[[26, 262, 17], [52, 280, 18], [92, 289, 14], [128, 292, 13], [194, 292, 13], [230, 288, 15], [44, 240, 13], [270, 240, 12], [88, 230, 11], [226, 230, 11]].map(([x, y, w]) => rock(x, y, w)).join("")}
      <g class="puffs when-on" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" opacity=".9"><path class="steam" d="M92 236q-9 -8 0 -17t0 -16"/><path class="steam p2" d="M226 238q-9 -8 0 -17t0 -16"/></g>
      ${restBtn(d, 160, 240, 118, "#a5683f", "#ffe9c4")}
      ${pauseBtn(d, 288, 272, "#2f4a66", "#ffe9c4", "#ffe9c4", `<circle class="when-on" cx="288" cy="214" r="33" fill="url(#${id}glow)"/><path d="M283 226h10v32h-10z" fill="#7c868c"/><path d="M272 226h32v-6h-32zM275 201h26v19h-26z" fill="#98a2a6"/><g class="lampface"><rect x="280" y="204" width="16" height="13"/></g><path d="M264 201Q280 196 283 187H293Q296 196 312 201Z" fill="#6f797e"/><path d="M264 200Q278 188 283 184H293Q298 188 312 200Q298 194 288 195T264 200Z" fill="#fff"/>`, "M262 182H314V288H262Z")}`,
  });
}

/* ---- 8 · 京都庭院: a round window onto a maple and raked gravel ---- */
function roundWindow(id, d) {
  const star = "M0 -7L1.900 -2.400L7 -3L3.400 0.800L5.600 5.400L0.800 3L0 8L-0.800 3L-5.600 5.400L-3.400 0.800L-7 -3L-1.900 -2.400Z";
  const spray = [[70, 58, 1.500], [92, 46, 1.200], [58, 82, 1.200], [112, 40, 1], [86, 72, 1.300], [104, 62, 0.9], [134, 36, 1.100], [62, 104, 0.9], [122, 54, 0.8], [76, 92, 0.8]];
  return frame(id, "京都庭院摆件", d, {
    defs: lg(`${id}wall`, [["#ece2cd"], ["#d3c4a6"]]) + lg(`${id}view`, [["#fdf8ea"], ["#f2e6cb"]]) + lg(`${id}wood`, [["#a87b54"], ["#7a5437"]]) + lg(`${id}bar`, [["#c8402c"], ["#eda24d"]], true) + rg(`${id}glow`, "#ffcf7a") + `<clipPath id="${id}in"><circle cx="160" cy="132" r="102"/></clipPath>`,
    silhouette: "M36 20H284V234H306V290H14V234H36Z",
    art: `
      <rect x="36" y="22" width="248" height="222" rx="6" fill="url(#${id}wall)"/><rect x="30" y="14" width="260" height="13" rx="3" fill="#5a3d29"/><rect x="36" y="27" width="9" height="215" fill="#6d4b33"/><rect x="275" y="27" width="9" height="215" fill="#6d4b33"/>
      <circle cx="160" cy="132" r="108" fill="#5a3d29"/>
      <g clip-path="url(#${id}in)">
        <circle cx="160" cy="132" r="102" fill="url(#${id}view)"/><circle cx="206" cy="72" r="18" fill="#f5d9a8"/>
        <path d="M50 178Q110 158 170 176T270 168V240H50Z" fill="#86a37a"/><path d="M50 196H270V240H50Z" fill="#e6dcc4"/>${repeat(6, (i) => `<path d="M50 ${203 + i * 6}Q160 ${197 + i * 7} 270 ${203 + i * 6}" stroke="#c4b697" stroke-width="1.500" fill="none"/>`)}
        <path d="M214 208Q216 184 230 182Q246 186 248 210Z" fill="#7a7b7d"/><path d="M190 210Q194 198 204 198Q214 200 216 211Z" fill="#929497"/>
        <path d="M46 112Q82 66 152 34M72 78Q98 74 116 60M96 58Q104 44 112 40" fill="none" stroke="#4c382d" stroke-width="5" stroke-linecap="round"/>
        <g class="sway">${spray.map(([x, y, k], i) => `<path transform="translate(${x} ${y}) rotate(${i * 37}) scale(${k * 1.500})" d="${star}" fill="${["#c8402c", "#e4703a", "#9d2a22"][i % 3]}"/>`).join("")}</g>
        ${repeat(3, (i) => `<g transform="translate(${100 + i * 52} -6) scale(.8)"><g class="leaf" style="animation-delay:-${i * 4}s"><path d="${star}" fill="#d9573a"/></g></g>`)}
      </g>
      <circle cx="160" cy="132" r="105" fill="none" stroke="#8a6345" stroke-width="5"/>
      ${time(d, 160, 148, "#3b2a22", 47, "Georgia, 'Songti SC', serif", 600)}
      ${meta(d, 160, 170, "#6b5140")}${bar(d, 96, 179, 128, "#d6c8a8", `url(#${id}bar)`, 6)}
      <path d="M22 240H298L306 256H14Z" fill="url(#${id}wood)"/><path d="M14 256H306V288H14Z" fill="#5d3f2a"/><path d="M60 241L50 256M116 241L110 256M204 241L210 256M260 241L270 256" stroke="#5d3f2a" stroke-width="1.300"/>
      <g transform="translate(50 240)"><ellipse cy="1" rx="26" ry="4" fill="#3c2a22"/><path d="M-15 0Q-20 -20 -4 -20T11 0Z" fill="#4a4f50"/><path d="M-14 -17Q-4 -34 7 -17" fill="none" stroke="#4a4f50" stroke-width="2.400"/><path d="M13 0L11 -10H24L22 0Z" fill="#c7d3c2"/><path class="steam when-on" d="M17 -13q-4 -5 0 -10t0 -8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>
      ${restBtn(d, 160, 246, 118, "#a63a2a", "#f8e6c2", "#fff8ea", 5)}
      ${pauseBtn(d, 280, 272, "#3b2a22", "#f8e6c2", "#f8e6c2", `<circle class="when-on" cx="280" cy="194" r="34" fill="url(#${id}glow)"/><path d="M275 208h10v38h-10z" fill="#8a8c85"/><path d="M262 208h36v-7h-36zM267 180h26v21h-26z" fill="#a3a59d"/><g class="lampface"><rect x="272" y="184" width="16" height="13"/></g><path d="M252 181Q271 176 275 166H285Q289 176 308 181Q280 187 252 181Z" fill="#74766f"/><path d="M277 166Q274 160 280 155Q286 160 283 166Z" fill="#a3a59d"/>`, "M250 154H310V288H250Z")}`,
  });
}

/* ---- 9 · 太空舱: a small craft; the ring round its window is the energy left ---- */
function spaceCraft(id, d) {
  const panel = (x) => `<g transform="translate(${x} 104)"><rect width="42" height="74" rx="4" fill="#2f5fb0" stroke="#dfe7f3" stroke-width="2.500"/><path d="M14 0V74M28 0V74M0 18.500H42M0 37H42M0 55.500H42" stroke="#8fb6ee" stroke-width="1.200"/></g>`;
  return frame(id, "太空舱摆件", d, {
    shade: "#050a1a",
    defs: lg(`${id}hull`, [["#ffffff"], ["#aab5c8"]]) + lg(`${id}ring`, [["#62e0ff"], ["#8ef0b0"]], true) + `<radialGradient id="${id}glass" cx=".4" cy=".3" r=".9"><stop stop-color="#24407a"/><stop offset="1" stop-color="#070d22"/></radialGradient>` + rg(`${id}jet`, "#7fd6ff"),
    silhouette: "M160 14Q262 20 268 100H316V182H266Q262 240 216 262L206 292H114L104 262Q58 240 54 182H4V100H52Q58 20 160 14Z",
    art: `
      <path d="M46 134H60V148H46ZM260 134H274V148H260Z" fill="#8b97ad"/>${panel(4)}${panel(274)}
      <path d="M116 256H204L216 282H104Z" fill="#6b778f"/><path d="M104 282H216V288H104Z" fill="#4a556c"/>
      <ellipse class="when-on" cx="160" cy="292" rx="46" ry="13" fill="url(#${id}jet)"/>
      <path d="M160 16Q264 20 266 134Q266 236 210 262H110Q54 236 54 134Q56 20 160 16Z" fill="url(#${id}hull)" stroke="#7f8ba3" stroke-width="2"/>
      <path d="M76 82Q92 38 150 28" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M160 16V6" stroke="#8b97ad" stroke-width="3"/><circle cx="160" cy="6" r="4" fill="#ff7a5a" class="winlight"/>
      <circle cx="160" cy="128" r="92" fill="#8b97ad"/><circle cx="160" cy="128" r="82" fill="url(#${id}glass)"/>
      ${repeat(26, (i) => `<circle cx="${(160 + Math.cos(i * 2.399) * (14 + ((i * 17) % 62))).toFixed(1)}" cy="${(128 + Math.sin(i * 2.399) * (14 + ((i * 17) % 62))).toFixed(1)}" r="${0.8 + (i % 3) * 0.5}" fill="#fff" class="mote" style="animation-delay:-${(i * 0.7).toFixed(1)}s"/>`)}
      <g transform="translate(206 86)"><circle r="13" fill="#e9b56a"/><path d="M-12 -4Q0 1 12 -4M-12 4Q0 9 12 3" stroke="#c98a45" stroke-width="2" fill="none"/><ellipse rx="22" ry="5" transform="rotate(-18)" fill="none" stroke="#f6dca8" stroke-width="2"/></g>
      <path d="M90 170A82 82 0 0 0 230 170Q160 146 90 170Z" fill="#3d8fd6"/><path d="M104 172Q120 160 140 166Q138 180 118 186ZM168 164Q196 160 212 172Q198 188 178 182Z" fill="#62b07a"/>
      <circle cx="160" cy="128" r="87" fill="none" stroke="#2a3550" stroke-width="7"/><circle data-slot="ring" cx="160" cy="128" r="87" fill="none" stroke="url(#${id}ring)" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="${d.pct} 200" transform="rotate(-90 160 128)"/>
      <rect x="88" y="98" width="144" height="70" rx="16" fill="#060c1e" opacity=".66"/>
      ${time(d, 160, 140, "#eaf6ff", 47, "Consolas, 'Segoe UI', monospace")}${meta(d, 160, 160, "#a9c8e8")}
      <path d="M102 92Q116 64 142 56" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".4"/>
      ${repeat(4, (i) => `<circle cx="${[74, 246, 84, 236][i]}" cy="${[92, 92, 206, 206][i]}" r="2.600" fill="#7f8ba3"/>`)}
      ${restBtn(d, 152, 226, 112, "#ff8a5c", "#ffffff", "#2b1408", 16)}
      ${pauseBtn(d, 228, 242, "#1c2a48", "#ffffff", "#8ef0b0")}`,
  });
}

/* ---- 10 · 湖畔长椅: the stone towers of 三潭印月, moonlight in the round opening ---- */
function moonTowers(id, d) {
  const cap = "M160 40Q146 58 118 66Q82 76 44 98Q48 104 58 104Q160 88 262 104Q272 104 276 98Q238 76 202 66Q174 58 160 40Z";
  const small = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-15 0L-11 -12H11L15 0Z" fill="#8f8c80"/><path d="M-8 -12h16v-6h-16z" fill="#7d7a6e"/><ellipse cy="-34" rx="21" ry="18" fill="url(#${id}stone)"/><path d="M-27 -47Q-10 -53 -7 -63H7Q10 -53 27 -47Q0 -41 -27 -47Z" fill="#8a877a"/><path d="M-6 -63Q-9 -72 0 -75Q9 -72 6 -63ZM-3 -75Q-5 -83 0 -89Q5 -83 3 -75Z" fill="#aaa698"/><g class="lampface"><circle cy="-34" r="7"/><ellipse cx="-14" cy="-34" rx="3" ry="5.500"/><ellipse cx="14" cy="-34" rx="3" ry="5.500"/></g></g>`;
  return frame(id, "三潭印月摆件", d, {
    defs: `<radialGradient id="${id}stone" cx=".36" cy=".26" r=".9"><stop stop-color="#dcd8ca"/><stop offset=".55" stop-color="#b5b1a2"/><stop offset="1" stop-color="#7d7b70"/></radialGradient><radialGradient id="${id}moon"><stop stop-color="#fffdf0"/><stop offset=".72" stop-color="#ffefbd"/><stop offset="1" stop-color="#f1cf82"/></radialGradient>` +
      lg(`${id}cap`, [["#a5a294"], ["#6f6d62"]]) + lg(`${id}lake`, [["#8fd0c6"], ["#2f7480"]]) + lg(`${id}bar`, [["#d9628a"], ["#f3a77c"]], true) + rg(`${id}glow`, "#ffe39a"),
    silhouette: "M160 6L178 48L204 64L276 98L264 112Q286 160 254 208L212 238L306 260Q298 290 160 292Q22 290 14 260L108 238L66 208Q34 160 56 112L44 98L116 64L142 48Z",
    art: `
      <path d="M12 258Q34 238 96 236H224Q286 238 308 258Q300 290 160 292Q20 290 12 258Z" fill="url(#${id}lake)"/>
      <ellipse class="when-on" cx="160" cy="278" rx="66" ry="11" fill="#fff0bd" opacity=".55"/>
      <g class="ripple" fill="none" stroke="#f2fbf4" stroke-width="1.800" stroke-linecap="round" opacity=".8"><path d="M30 270q18 7 42 8M112 284q44 4 92 0M238 262q20 0 40 -4M52 252q12 -4 30 -4"/></g>
      ${small(34, 252, 0.72)}
      <path d="M116 252L126 232H194L204 252Q160 260 116 252Z" fill="#96938a"/><path d="M116 252Q160 260 204 252V260Q160 268 116 260Z" fill="#757268"/>
      <ellipse cx="160" cy="164" rx="108" ry="76" fill="url(#${id}stone)" stroke="#6c6a60" stroke-width="1.800"/>
      <path d="M84 208Q120 236 176 236Q222 232 246 204Q214 222 168 224Q118 224 84 208Z" fill="#6f8f5a" opacity=".55"/><path d="M62 134q10 -14 22 -18M70 196q-8 -10 -11 -22M250 188q8 -12 9 -24" stroke="#8d8a7e" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>
      <g stroke="#77746a" stroke-width="2"><ellipse cx="66" cy="164" rx="8" ry="25" fill="#f3d58f"/><ellipse cx="254" cy="164" rx="8" ry="25" fill="#f3d58f"/></g>
      <circle class="when-on" cx="160" cy="164" r="104" fill="url(#${id}glow)" opacity=".55"/>
      <circle cx="160" cy="163" r="73" fill="#8b887c"/><circle cx="160" cy="163" r="68" fill="url(#${id}moon)" stroke="#69675d" stroke-width="2"/>
      <path d="${cap}" fill="url(#${id}cap)" stroke="#5f5d54" stroke-width="1.800" stroke-linejoin="round"/><path d="M70 92Q112 76 128 66M250 92Q208 76 192 66M160 86V52" fill="none" stroke="#5f5d54" stroke-width="1.500" opacity=".6"/><path d="M58 98Q104 78 138 62" stroke="#d6d2c4" stroke-width="2.500" fill="none" stroke-linecap="round" opacity=".7"/>
      <path d="M146 50Q136 40 144 32Q160 24 176 32Q184 40 174 50Q160 55 146 50Z" fill="url(#${id}stone)" stroke="#6c6a60" stroke-width="1.500"/><path d="M152 30Q148 20 160 6Q172 20 168 30Q160 33 152 30Z" fill="url(#${id}stone)" stroke="#6c6a60" stroke-width="1.500"/>
      ${time(d, 160, 170, "#3b3323", 44)}${meta(d, 160, 191, "#6a5733")}${bar(d, 118, 200, 84, "#e2c98d", `url(#${id}bar)`)}
      <g transform="translate(78 281)"><ellipse rx="24" ry="7.500" fill="#3f8757"/><ellipse cx="-6" cy="-2" rx="14" ry="3.800" fill="#62a86c" opacity=".7"/><path d="M4 -3Q-11 -8 -8 -20Q-1 -14 4 -3Q19 -8 16 -20Q9 -14 4 -3Z" fill="#fbd0d9"/><path d="M4 -3Q-4 -14 4 -27Q12 -14 4 -3Z" fill="#f290aa"/></g>
      ${restBtn(d, 160, 236, 118, "#a8476a", "#ffe6c0")}
      ${pauseBtn(d, 284, 272, "#4a4940", "#ffe6c0", "#fff3cf", `<circle class="when-on" cx="284" cy="224" r="30" fill="url(#${id}glow)"/>${small(284, 254, 0.82)}`, "M258 178H310V286H258Z")}`,
  });
}

const SCULPTS = [pavilion, teaGlass, rainWindow, hotSpring, roundWindow, spaceCraft, moonTowers];
export const renderSculpt = (index, id, d) => SCULPTS[index](id, d);

export function patchSculpt(svg, pct, paused) {
  const q = (slot) => svg.querySelector(`[data-slot="${slot}"]`);
  const set = (el, name, value) => el && el.getAttribute(name) !== String(value) && el.setAttribute(name, value);
  svg.classList.toggle("is-off", paused);
  const width = q("bar");
  if (width) set(width, "width", ((width.dataset.max * pct) / 100).toFixed(1));
  const tide = q("tide");
  if (tide) set(tide, "transform", `translate(0 ${(+tide.dataset.top + (1 - pct / 100) * tide.dataset.span).toFixed(1)})`);
  set(q("ring"), "stroke-dasharray", `${pct} 200`);
  set(q("picon"), "d", paused ? PLAY : PAUSE);
  const title = q("ptitle");
  const words = paused ? "继续提醒" : "暂停提醒";
  if (title && title.textContent !== words) title.textContent = words;
}
