export function capsule(k, env) {
  const { x } = env;
  const { line, repeat, rnd, wrap } = k;
  const p = (d, c, attr = "") => `<path d="${d}" fill="${c}" ${attr}/>`;
  const box = (px, py, w, h, c, attr = "") => `<rect x="${px}" y="${py}" width="${w}" height="${h}" fill="${c}" ${attr}/>`;
  let a = `<rect width="800" height="280" fill="${k.grad(["#070b1a", "#101a38"], { lit: true })}"/>` + k.stars(150, 260);
  a += `<ellipse cx="420" cy="60" rx="230" ry="44" transform="rotate(-18 420 60)" fill="${k.grad([["#6f7bd8", 0], ["#8f7bd8", 0.28], ["#6f7bd8", 0]], { lit: true })}"/>`;
  a += '<g transform="translate(330 24) rotate(16)"><g class="meteor" style="animation-delay:4s"><path d="M0 0h50" stroke="#fff" stroke-width="1.600"/></g></g>';
  // The Earth, lit from the side the real sun is on
  const lightAt = { dawn: [0.06, 0.5], day: [0.42, 0.28], dusk: [0.95, 0.42], night: [0.5, 0.98] }[k.phase];
  const eid = `${k.id}earth`;
  const land = (dx) => wrap(dx, 0, p("M-120 -60Q-90 -96 -40 -88Q-8 -84 -20 -54Q-46 -44 -44 -20Q-70 8 -88 -10Q-126 -20 -120 -60ZM-60 24Q-30 14 -14 36Q-6 70 -34 100Q-52 96 -56 66Q-72 40 -60 24ZM30 -90Q80 -112 134 -84Q150 -50 118 -36Q96 -10 74 -30Q40 -32 26 -58ZM40 -12Q78 -20 92 12Q88 54 60 66Q38 40 40 -12ZM118 40Q148 32 152 58Q136 76 116 64Z", "#5fa56c") + p("M-100 -60Q-80 -76 -50 -70Q-60 -50 -84 -44ZM52 -76Q90 -92 116 -74Q96 -56 66 -60Z", "#c9b679", 'opacity=".7"'));
  a += `<defs><clipPath id="${eid}"><circle r="150"/></clipPath><radialGradient id="${eid}s" cx="${lightAt[0]}" cy="${lightAt[1]}" r="1"><stop stop-color="#fff" stop-opacity=".25"/><stop offset=".38" stop-color="#0a1430" stop-opacity="0"/><stop offset=".86" stop-color="#050a1c" stop-opacity=".86"/></radialGradient></defs>`;
  a += wrap(630, 262, k.lit(0, 0, 196, "#6fc4ff", 0.75) + `<circle r="150" fill="${k.grad(["#4fa8e0", "#1c5fa8"], { lit: true })}"/><g clip-path="url(#${eid})"><g class="turn">${land(0) + land(300)}</g><g class="turn slow" opacity=".75">${[0, 300].map((d) => wrap(d, 0, `<path d="M-130 -30q60 -22 110 0M-70 -104q50 -10 96 6M10 6q60 -20 120 4M-110 52q50 16 96 -4M60 -50q40 -10 76 6M-20 84q60 14 116 -8" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity=".72"/>`)).join("")}</g>${k.phase === "night" || k.phase === "dusk" ? repeat(40, () => `<circle cx="${rnd(-120, 120).toFixed(0)}" cy="${rnd(-130, 10).toFixed(0)}" r="1.300" fill="#ffd98a" class="mote"/>`) : ""}</g><circle r="150" fill="url(#${eid}s)"/>`);
  a += k.moon(388, 66, 17, x.moon) + wrap(470, 104, `<g class="float">${box(-7, -5, 14, 10, "#d8dee8") + box(-30, -4, 20, 8, "#3f6ec0") + box(10, -4, 20, 8, "#3f6ec0") + line("M0 -5V-13", "#d8dee8", 1.2)}<circle cy="-14" r="2" fill="#ff7a5a" class="winlight"/></g>`);
  a += star(k, 620, 53, 1) + star(k, 724, 80, .75);
  // Hull around one wide window
  const hull = "#c3cad6", shade = "#8d97a9", deep = "#4b566d";
  a += `<path fill-rule="evenodd" d="M0 0H800V280H0ZM322 14Q276 14 276 60V196Q276 224 304 224H750Q784 224 784 190V54Q784 14 744 14Z" fill="${k.grad([hull, shade], { lit: true })}"/>` + `<path d="M322 14Q276 14 276 60V196Q276 224 304 224H750Q784 224 784 190V54Q784 14 744 14Z" fill="none" stroke="${deep}" stroke-width="6"/><path d="M326 20Q282 20 282 62V194Q282 218 306 218H748Q778 218 778 188V56Q778 20 742 20Z" fill="none" stroke="#eef2f8" stroke-width="1.500" opacity=".7"/>`;
  a += p("M520 14H532V224H520Z", shade) + p("M530 14H532V224H530Z", deep) + p("M306 34L356 24L300 92Z", "#ffffff", 'opacity=".1"') + repeat(8, (i) => `<circle cx="${300 + i * 66}" cy="7.500" r="2" fill="${deep}"/>`);
  a += p("M0 226H800V280H0Z", "#39445b") + p("M0 224H800V231H0Z", "#dfe4ec") + box(560, 238, 96, 30, "#0c1a2c", 'rx="5"') + `<path d="M566 254h14l5 -9 7 17 6 -12 4 4h48" fill="none" stroke="#6ff0c4" stroke-width="1.800" class="shimmer" stroke-linejoin="round"/>`;
  a += repeat(9, (i) => `<rect x="${672 + (i % 5) * 20}" y="${240 + Math.floor(i / 5) * 15}" width="13" height="9" rx="2" fill="${["#ff8a5c", "#6fd0ff", "#ffd36e", "#8ef0b0"][i % 4]}" class="${i % 3 ? "" : "winlight"}" opacity=".9"/>`) + `<circle cx="532" cy="254" r="13" fill="#1a2438" stroke="#dfe4ec" stroke-width="2.500"/><path class="sweep" style="transform-origin:532px 254px" d="M532 254L539 246" stroke="#ffb45e" stroke-width="2.400" stroke-linecap="round"/>`;
  a += wallScreen(k);
  // Weightless things
  a += `<g transform="translate(330 153)"><g class="orbit-plant">${p("M-13 -4H13L10 15H-10Z", "#e8ecf3") + p("M-15 -8H15V-3H-15Z", "#ff9a62") + repeat(5, (i) => `<g transform="rotate(${-52 + i * 26} 0 -8)">${p("M0 -8Q-7 -22 0 -36Q7 -22 0 -8Z", i % 2 ? "#4f9a68" : "#74bd83")}</g>`)}</g></g>`;
  a += `<g transform="translate(424 178) rotate(-18)"><g class="orbit-mail" style="animation-delay:-2.600s">${p("M-14 -9H14V9H-14Z", "#f0e6cf") + line("M-9 -4H9M-9 0H9M-9 4H3", "#8d97a9", 1.200)}</g></g>`;
  return a + `<g fill="#b98452">${[[462, 162], [470, 170], [458, 174]].map(([px, py], i) => `<circle cx="${px}" cy="${py}" r="${4 - i}" class="ripple" style="animation-delay:-${i}s"/>`).join("")}</g>`;
}

function star(k, x, y, size) {
  return k.wrap(x, y, '<path d="M0-6L1-1 5 0 1 1 0 6-1 1-5 0-1-1Z" fill="#fff1bf"/>', size);
}

function wallScreen(k) {
  return `<g pointer-events="none">
    <rect x="24" y="31" width="206" height="157" rx="17" fill="#515b73"/>
    <rect x="31" y="38" width="192" height="143" rx="12" fill="#18243e"/>
    ${k.repeat(26, (j) => star(k, 42 + j * 71 % 166, 47 + j * 31 % 124, .22 + j % 4 * .12))}
    ${ringedPlanet(k)}
    ${k.repeat(8, (j) => `<circle cx="${43 + j * 22}" cy="208" r="4" fill="${j % 3 ? "#455975" : "#85f7e7"}"/>`)}
  </g>`;
}

function ringedPlanet(k) {
  const disc = `${k.id}planet`;
  // Two ribbons split along the major axis.
  const half = (sweep) => `<path fill="#f9dc9d" d="M-81 0A81 16 0 0 ${sweep} 81 0H80A80 15 0 0 ${1 - sweep} -80 0Z
    M-79 0A79 14 0 0 ${sweep} 79 0H75A75 10 0 0 ${1 - sweep} -75 0Z"/>`;
  return `<g transform="translate(126 110) rotate(-20)">
    <defs><clipPath id="${disc}"><circle r="37"/></clipPath></defs>
    ${half(1)}
    <circle r="37" fill="#cb805a"/>
    <g clip-path="url(#${disc})">
      <circle cx="-3.5" cy="-10.9" r="29" fill="#eaae75"/>
      <path d="M-36-25Q0-15 36-25V-22Q0-11-36-22Z M-38-9Q0 1 38-9V-4Q0 6-38-4Z" fill="#f5c58a"/>
      <path d="M-34 20Q0 29 34 20V23Q0 33-34 23Z" fill="#df9664"/>
      <ellipse cx="-15" cy="5" rx="5" ry="2.2" fill="#cb805a"/>
      <path d="M-78 4A78 13 0 0 0 78 4" fill="none" stroke="#ad6047" stroke-width="3"/>
    </g>
    ${half(0)}
  </g>`;
}
