/**
 * Desktop widgets of the newer themes, all 320 x 306. They share one set of data slots
 * (time, meta, rest, bar, tide, picon), so patchSculpt() keeps every one of them up to date.
 */
import { t } from "../i18n.js";
import { trainCar } from "./train.js";
import { widgetDetails } from "./details.js";
import { makeKit } from "./kit.js";
import { strainLine } from "./strain.js";
import { willow } from "./trees.js";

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
  strainLine(d, x, y, fill, { max: 140 });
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

/* ---- 4 · 西湖亭桥: an open pavilion on the lake under a willow, with one of the stone lanterns ---- */
/** Willow, posts, beam and the single eave, drawn with the scenes' kit: the willow is the one on 苏堤. */
function openPavilion(tiles){
 const k=makeKit({phase:'day'})
 const {line,path,rect,repeat,wrap,circle}=k
 const tree=wrap(39,246,willow(k,0,0,125,{c:'#507e40',c2:'#8fb858'}),[.55,1])
 const beam='#48362b',jade='#294c49',gold='#d5b271'
 const roof=path('M20 85Q81 108 145 39L160 27 175 39Q239 108 300 85Q287 113 160 114Q33 113 20 85Z',tiles)+
 repeat(33,i=>{
  const t=(i-16)/16
  return line(`M${160+t*14} 39Q${160+t*60} ${90+17*t*t} ${160+t*128} ${109-16*t*t}`,'#88afa0',1.2,'opacity=".72"')
 })+
 line('M20 85Q81 108 145 39L160 27 175 39Q239 108 300 85M20 85Q40 113 160 113T300 85',jade,4)+
 line('M24 89Q65 110 160 110T296 89M155 28H165',gold,2)+
 line('M24 86Q95 114 160 30Q225 114 296 86',jade,3.5)+
 path('M153 34L155 27Q149 20 160 9Q171 20 165 27L167 34Z',gold)+
 line('M152 33H168M156 27H164','#86652f',2)
 const posts=[1,-1].map(d=>wrap(160,0,
  rect(64,112,6,123,'#68544a')+rect(81,108,11,132,'#833d2d')+
  rect(83,113,3,119,'#bd6950')+rect(79,228,15,11,'#90877a')+
  path('M49 120H101L92 128H85Q74 129 69 146L65 146V130Z',beam)+
  line('M53 123H93M68 135L78 125',gold,1.6)+
  rect(75,115,23,6,'#a95b3b')+circle(86,119,1.8,gold),[d,1])).join('')
 return tree+posts+rect(61,106,198,16,beam)+rect(65,110,190,8,jade)+
 repeat(17,i=>line(`M${67+i*11} 113l5 3 5-3`,gold,1.3))+roof
}

function pavilion(id, d) {
  return frame(id, "西湖湖心亭摆件", d, {
    defs: lg(`${id}tile`, [["#5f8f86"], ["#2f5a55"]]) + lg(`${id}lake`, [["#8fd0c6"], ["#2f7c80"]]) + lg(`${id}bar`, [["#e88aa0"], ["#ffd9a0"]], true) + rg(`${id}glow`, "#ffdf95"),
    silhouette: "M20 85Q81 108 145 39L160 27 175 39Q239 108 300 85Q287 113 160 114Q33 113 20 85Z M63 110H257V122H63Z M68 119H79V236H68Z M241 119H252V236H241Z M50 231H270L306 256Q300 288 160 292Q20 288 14 256Z",
    art: `
      <path d="M12 256Q30 234 92 232H228Q290 234 308 256Q300 288 160 291Q20 288 12 256Z" fill="url(#${id}lake)"/>
      <g class="ripple" fill="none" stroke="#e8fbf5" stroke-width="1.800" stroke-linecap="round" opacity=".8"><path d="M34 268q18 7 40 8M236 280q26 -2 42 -10M108 284q44 3 84 0"/></g>
      ${openPavilion(`url(#${id}tile)`)}
      ${time(d, 160, 176, "#20403b").replace("<text", '<text paint-order="stroke" stroke="#fff9e6" stroke-width="4" stroke-linejoin="round"')}
      <rect x="86" y="181" width="148" height="20" rx="10" fill="#f6f1dc" opacity=".94"/>${meta(d, 160, 196, "#4a5f56")}${bar(d, 84, 204, 152, "#d9cba8", `url(#${id}bar)`)}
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

/* ---- 5 · 杭城茶叙: a glass of Longjing; the tea is the energy left ---- */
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
      ${pauseBtn(d, 278, 268, "#3f2616", "#eef0b8", "#eef0b8", `<path d="M258 186h40v58h-40z" fill="#4f7d45"/><path d="M256 180q0 -8 22 -8t22 8v9h-44z" fill="#3f6638"/><path d="M260 191q18 3 36 0M260 239q18 3 36 0" fill="none" stroke="#b8bd78" stroke-width="1.4"/>
<rect x="267" y="198" width="22" height="36" rx="5" fill="#e3dfba"/>
<rect x="269" y="200" width="18" height="32" rx="3" fill="none" stroke="#a59860" stroke-width=".9"/>
<text translate="no" text-anchor="middle" font-family="KaiTi,STKaiti,serif" font-size="11.5" font-weight="500" fill="#475434"><tspan x="278" y="214">龙</tspan><tspan x="278" y="227">井</tspan></text>`)}`,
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
      ${pauseBtn(d, 272, 246, "#3f2c1f", "#ffd59a", "#ffe6c0", `<g transform="translate(16 0)"><circle class="when-on" cx="262" cy="176" r="38" fill="url(#${id}glow)"/><path d="M249 184H275V213H249Z" fill="#f3e9d4"/><path d="M249 184Q253 192 256 186Q262 196 267 186Q271 190 275 184Z" fill="#fffaf0"/><path d="M262 184V178" stroke="#3a332f" stroke-width="1.800"/><g class="when-on"><path class="flame" d="M262 160Q254 173 262 180Q270 173 262 160Z" fill="#ffb84f"/></g></g>`, "M254 146H306V262H254Z")}`,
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
    silhouette: "M160 14C224 14 248 78 250 135Q251 218 205 262H115Q69 218 70 135C72 78 96 14 160 14Z",
    art: `
      <path d="M46 134H76V148H46ZM244 134H274V148H244Z" fill="#8b97ad"/>${panel(4)}${panel(274)}
      <path d="M116 256H204L216 282H104Z" fill="#6b778f"/><path d="M104 282H216V288H104Z" fill="#4a556c"/>
      <path d="M160 14C224 14 248 78 250 135Q251 218 205 262H115Q69 218 70 135C72 78 96 14 160 14Z" fill="url(#${id}hull)" stroke="#7f8ba3" stroke-width="2"/>
      <path d="M95 74Q110 36 150 26" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M160 16V6" stroke="#8b97ad" stroke-width="3"/><circle cx="160" cy="6" r="4" fill="#ff7a5a" class="winlight"/>
      <g transform="translate(16 12.8) scale(.9)"><circle cx="160" cy="128" r="92" fill="#8b97ad"/><circle cx="160" cy="128" r="82" fill="url(#${id}glass)"/>
      ${repeat(26, (i) => `<circle cx="${(160 + Math.cos(i * 2.399) * (14 + ((i * 17) % 62))).toFixed(1)}" cy="${(128 + Math.sin(i * 2.399) * (14 + ((i * 17) % 62))).toFixed(1)}" r="${0.8 + (i % 3) * 0.5}" fill="#fff" class="mote" style="animation-delay:-${(i * 0.7).toFixed(1)}s"/>`)}
      <g transform="translate(206 86) rotate(-20)" fill="none" stroke="#f6dca8" stroke-width="2">
        <path d="M-22 0A22 5 0 0 1 22 0"/>
        <circle r="13" fill="#e9b56a" stroke="none"/>
        <path d="M-11 -4Q0 1 11 -4M-10 7Q0 11 10 7" stroke="#c98a45"/>
        <path d="M-22 0A22 5 0 0 0 22 0"/>
      </g>
      <path d="M90 170A82 82 0 0 0 230 170Q160 146 90 170Z" fill="#3d8fd6"/><path d="M104 172Q120 160 140 166Q138 180 118 186ZM168 164Q196 160 212 172Q198 188 178 182Z" fill="#62b07a"/>
      <circle cx="160" cy="128" r="87" fill="none" stroke="#2a3550" stroke-width="7"/><circle data-slot="ring" cx="160" cy="128" r="87" fill="none" stroke="url(#${id}ring)" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="${d.pct} 200" transform="rotate(-90 160 128)"/>
      </g>
      <rect x="88" y="98" width="144" height="70" rx="16" fill="#060c1e" opacity=".66"/>
      ${time(d, 160, 140, "#eaf6ff", 47, "Consolas, 'Segoe UI', monospace")}${meta(d, 160, 160, "#a9c8e8")}
      <path d="M106 93Q120 71 142 66" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".4"/>
      ${repeat(4, (i) => `<circle cx="${[86, 234, 96, 224][i]}" cy="${[92, 92, 206, 206][i]}" r="2.600" fill="#7f8ba3"/>`)}
      ${restBtn(d, 152, 226, 112, "#ff8a5c", "#ffffff", "#2b1408", 16)}
      ${pauseBtn(d, 228, 242, "#1c2a48", "#ffffff", "#8ef0b0", `<g class="when-on"><ellipse cx="160" cy="292" rx="46" ry="13" fill="url(#${id}jet)"/><path class="flame jet" d="M136 288Q160 326 184 288Z" fill="#7fd6ff"/><path class="flame jet" d="M147 288Q160 309 173 288Z" fill="#f2fdff"/></g>`, "M116 262H204L216 282V310H104V282Z")}`,
  });
}

/* ---- 10 · 西湖泛舟: the three stone towers seen across the lake; pressing any of them pauses ---- */
function lakeTowers(id, d) {
 const tower=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})">
 <ellipse rx="38" ry="4" fill="#153c48" opacity=".45"/>
 <g fill="url(#${id}stone)" stroke="#354644" stroke-width=".9">
 <path d="M-22 0v-6l4-5h36l4 5v6Q0 3-22 0Z M-18-11l4-6h28l4 6Z"/>
 <path d="M-11-16C-31-29-20-50-13-51H13C21-48 28-29 11-16Z"/>
 <path d="M-21-51Q-19-56-9-57V-69H9V-57Q19-56 21-51Q0-49-21-51Z"/>
 <path d="M-17-69Q-13-73-6-73Q-15-84-5-86Q-11-92-3-97L0-107 3-97Q11-92 5-86Q15-84 6-73Q13-73 17-69Z"/>
 </g>
 <path d="M-18-6H19M-16-12H16M-18-53H18M-14-70H14M-7-85H7" stroke="#f7e4bb" opacity=".7" stroke-width="1.6"/>
 <g fill="#403f36" stroke="#e1c694" stroke-width="1.3"><circle cx="-6" cy="-34" r="6"/><ellipse cx="14" cy="-34" rx="3.5" ry="5.5"/><path d="M-5-59v-7h5v7z"/></g>
 <circle class="lampface" cx="-6" cy="-34" r="4"/><circle class="when-on" cx="-6" cy="-34" r="16" fill="url(#${id}shine)"/>
 <path d="M-24 1h48m-42 5h32m-34 6h30m-21 6h15m-17 7h11" stroke="#294953" stroke-width="3" opacity=".55"/>
 <path d="M-37 3h31m17 0h18M-23 9h15m2 6h21" stroke="#f9f4da" stroke-width="1.3"/></g>`
 return `
  <svg class="sculpt-svg ${d.paused ? "is-off" : ""}" viewBox="0 0 320 306" role="img" aria-label="三潭印月摆件">
 <defs>
 <linearGradient id="${id}stone"><stop stop-color="#414944"/><stop offset=".44" stop-color="#737369"/><stop offset=".8" stop-color="#b1a587"/><stop offset="1" stop-color="#e3d5af"/></linearGradient>
 <linearGradient id="${id}water" x2="0" y2="1"><stop stop-color="#b9d8cc"/><stop offset=".32" stop-color="#569697"/><stop offset=".63" stop-color="#215868"/><stop offset="1" stop-color="#153e50"/></linearGradient>
 <radialGradient id="${id}shine"><stop stop-color="#ffcd65" stop-opacity=".8"/><stop offset="1" stop-color="#ffb549" stop-opacity="0"/></radialGradient>
 <clipPath id="${id}shore"><path d="M9 146Q10 103 54 70Q113 23 207 49Q308 75 311 158L305 236Q295 286 161 291Q22 289 15 242Z"/></clipPath>
 </defs>
 <g clip-path="url(#${id}shore)">
 <rect width="320" height="300" fill="#dce9e3"/><circle cx="180" cy="79" r="29" fill="#fff7d9"/>
 <path d="M0 99Q48 46 102 81T199 78T320 79V143H0" fill="#abc3bf"/>
 <path d="M0 103Q50 76 90 92T201 91T322 93V133H0" fill="#709695"/>
 <g fill="#355b60"><path d="M85 49v50h2V49Z"/>${repeat(6,i=>`<path transform="translate(86 ${61+i*6}) scale(${.55+i*.09})" d="M-17 0Q-7-1 0-7Q7-1 17 0L10 2V8H-10V2Z"/>`)}</g>
 <path d="M0 110Q67 81 111 100T207 101T320 99V135H0Z" fill="#446d65"/>
 ${repeat(80,i=>`<circle cx="${i*4}" cy="${106-8*Math.sin(i/9)-(i*13%7)}" r="${4+i%5}" fill="${['#335953','#40675a','#567e67'][i%3]}"/>`)}
 <path d="M0 113H320V300H0Z" fill="url(#${id}water)"/>
 ${repeat(155,i=>`<path d="M${i*71%320} ${114+i*37%174}h${4+i*7%24}" stroke="${i%3?'#eeffed':'#14495a'}" stroke-width="${.6+i%3*.4}" opacity="${i%4*.06+.04}"/>`)}
 </g>
 ${tower(66,135,.52)}${tower(272,141,.62)}${tower(206,161,1.14)}
 <g text-anchor="middle" fill="#fff9df" font-family="Segoe UI,sans-serif" font-weight="650">
 <text data-slot="time" x="163" y="210" font-size="46" letter-spacing="-2">${d.timeStr}</text>
 ${strainLine(d, 163, 230, "#fff9df")}
 ${bar(d, 105, 237, 116, "#ffffff44", "#ffe0a1", 4)}
 <g class="widget-action" data-wact="start_rest"><title>开始休息</title><rect x="109" y="249" width="106" height="30" rx="15" stroke="#9fd6cb" fill="#163d45"/><text data-slot="rest" x="162" y="269" font-size="14">${d.resting ? "休息中" : "开始休息"}</text></g>
 </g>
 ${pauseBtn(d, 247, 254, "#dfefdb", "none", "#204e55", "", "M164 32H249V166H164ZM249 70H299V150H249ZM42 74H91V142H42Z")}
 </svg>`;
}

/* ---- 11 · 夜行列车: one sleeping car; its row of windows is the energy left ---- */
const nightTrain = (id, d) => trainCar(id, d, { frame, time, meta, restBtn, pauseBtn, repeat, lg, rg });

const SCULPTS = [pavilion, teaGlass, rainWindow, hotSpring, roundWindow, spaceCraft, lakeTowers, nightTrain];
export const renderSculpt = (index, id, d) => SCULPTS[index](id, d).replace(/<\/svg>\s*$/, `${widgetDetails(index + 4)}</svg>`);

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
  const words = t(paused ? "继续提醒" : "暂停提醒");
  if (title && title.textContent !== words) title.textContent = words;
}
