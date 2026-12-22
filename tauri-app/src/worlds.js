/**
 * Four distinct miniature worlds:
 *   0 松间湖 (Morning Botanical Light)
 *   1 赤砂谷 (Sunlit Apricot-Terracotta Desert Light)
 *   2 月潮湾 (Midnight Indigo Observatory Dark)
 *   3 黑胶茶室 (Dark Espresso Walnut & Brass Gold Dark)
 *
 * All SVG animations live on INNER <g> nodes (never on <g transform="...">)
 * so CSS transforms never override SVG positioning.
 * Sculptural desktop widgets support in-place DOM patching for zero-flicker 60fps animation.
 */

export const WORLDS = [
  {
    id: 0,
    name: "松间湖",
    desc: "浅绿护眼 · 林间木屋",
    mode: "浅色",
    swatch: "#226b52",
    swatch2: "#d8eee1",
    heroBg: "#113d32",
    attachClass: "attach-pier",
    attachName: "木屋栈桥",
  },
  {
    id: 1,
    name: "赤砂谷",
    desc: "明暖沙色 · 荒漠热气球",
    mode: "浅色",
    swatch: "#d96524",
    swatch2: "#fdebd6",
    heroBg: "#8a3c19",
    attachClass: "attach-ropes",
    attachName: "气球吊挂",
  },
  {
    id: 2,
    name: "月潮湾",
    desc: "静谧深蓝 · 月夜灯塔",
    mode: "深色",
    swatch: "#63bce0",
    swatch2: "#13223b",
    heroBg: "#0d1831",
    attachClass: "attach-chains",
    attachName: "潮汐浮卡",
  },
  {
    id: 3,
    name: "黑胶茶室",
    desc: "深胡桃木 · 暖金黑胶",
    mode: "深色",
    swatch: "#e0a254",
    swatch2: "#241c17",
    heroBg: "#2b1912",
    attachClass: "attach-sleeves",
    attachName: "唱片抽屉",
  },
];

export const VINYL_DISCS = {
  "编程编辑": { label: "#2b8a6b", ring: "#b7f0d6", rim: "#171c1a", tag: "编程" },
  "阅读": { label: "#7d5ba6", ring: "#e5d4fa", rim: "#1c1824", tag: "阅读" },
  "视频": { label: "#2f74b5", ring: "#c7e4ff", rim: "#151c26", tag: "视频" },
  "游戏": { label: "#cf4f34", ring: "#ffd2b8", rim: "#241715", tag: "游戏" },
  "休息": { label: "#d99d4e", ring: "#fff1c3", rim: "#211c19", tag: "休息" },
  "其他": { label: "#c98b44", ring: "#ffebc2", rim: "#201b18", tag: "日常" },
};

let uid = 0;

/**
 * Hero Miniature World SVG (800x280).
 * Clean, well-proportioned illustrations with zero SVG/CSS transform clashes.
 */
export function renderHeroWorld(theme, { progress = 0.45, paused = false, resting = false, task = "编程编辑" } = {}) {
  const id = `hw${++uid}`;
  const url = (n) => `url(#${id}${n})`;
  const grad = (n, a, b, h = false) =>
    `<linearGradient id="${id}${n}" x2="${+h}" y2="${+!h}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const path = (d, c, attr = "") => `<path d="${d}" fill="${c}" ${attr}/>`;
  const circle = (x, y, r, c, attr = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${attr}/>`;
  const line = (d, c, w = 1) => path(d, "none", `stroke="${c}" stroke-width="${w}" stroke-linecap="round"`);
  const group = (x, y, k, art, attr = "") => `<g transform="translate(${x} ${y}) scale(${k})" ${attr}>${art}</g>`;
  const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  let seed = 84;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const p = Math.max(0, Math.min(1, progress));
  const [sky, land, shade] = [
    ["#9ecab7", "#fff1be", "#0e372e"],
    ["#f4a45e", "#ffebbd", "#7d3519"],
    ["#12203f", "#688ca9", "#0c1733"],
    ["#47271b", "#8a4d2c", "#26140e"],
  ][theme % 4];

  let defs =
    grad("sky", sky, land) +
    grad("sea", "#4e87a6", "#13274c") +
    grad("wood", "#5e3322", "#2d1811", true);

  let art = path("M0 0H800V280H0Z", url("sky"));

  if (theme === 0) {
    // ---- WORLD 0: 松间湖 (Properly grounded timber cabin on raised deck + lake + gliding canoe) ----
    const pine = (x, y, h, c) =>
      group(x, y, h / 100, path("M-1 0V-12L-24 -10L-12 -27L-20 -24L-9 -43L-16 -39L-6 -59L-11 -56L0 -100L10 -57L6 -60L15 -39L9 -42L20 -24L12 -27L24 -10L2 -12V0Z", c));
    const grove = (x, y, n, dx, h, dy, c) => repeat(n, (i) => pine(x + i * dx, y + dy * i + rnd() * 8, h * (0.35 + rnd() * 0.75), c));
    defs += grad("mist", "#bed9b3", "#f7ebc0") + grad("pond", "#9ac6ab", "#3b7f73");
    art = path("M0 0H800V280H0Z", url("mist"));
    art += grove(0, 155, 84, 10, 104, 0, "#a0ba90") + grove(0, 159, 63, 13, 78, 0, "#6c987d");
    art += path("M0 156H800V280H0Z", url("pond"));
    art += repeat(38, () => line("M" + (310 + rnd() * 470).toFixed(0) + " " + (160 + rnd() * 72).toFixed(0) + "h" + (rnd() * 38 + 8).toFixed(0), "#f7eeb078", 1.5));
    // Distant shore bank behind cabin
    art += path("M0 130Q320 112 460 152L648 164L520 176L320 202H0Z", "#476e54");
    art += grove(258, 160, 16, 15, 174, -0.2, "#356450");
    // Sunlit meadow bank where cabin cleanly stands ON TOP
    art += path("M0 162Q395 144 585 170L668 175L580 185L435 186L345 224H0Z", "#7da061");

    // Raised lakeside cabin with clear foundation walls, front deck & warm windows (NOT half-buried!)
    const winColor = paused ? "#8f7d68" : resting ? "#ffd884" : "#ffeba8";
    const glowOp = paused ? 0.06 : 0.28;
    art += group(
      526, 173, 1.0,
      // Timber stilts + elevated deck platform resting right above grass/shore
      path("M-54 0H76V8H-54Z", "#5c3e2c") +
        path("M-46 8H-40V18H-46ZM20 8H26V18H20ZM62 8H68V18H62Z", "#462f21") +
        // Side timber wall & front facade wall (clear vertical height!)
        path("M-48 -36H14V0H-48Z", "#6b4a34") +
        path("M14 -36H70V0H14Z", "#8f5136") +
        // Gable triangle above vertical wall
        path("M-48 -36L-17 -82L14 -36Z", "#e3a054") +
        path("M-40 -36L-17 -70L6 -36Z", "#543c2e") +
        // Warm glow & paned windows + wooden cabin door
        circle(-17, -34, 34, "#ffe69c", `opacity="${glowOp}"`) +
        path("M-28 -44L-17 -62L-6 -44Z", winColor) +
        path("M-34 -32H-21V-14H-34ZM-14 -32H-1V-14H-14Z", winColor) +
        // Roof slopes with crisp overhanging eaves
        path("M-58 -32L-17 -90L24 -32H15L-17 -77L-49 -32Z", "#4c2f23") +
        path("M-17 -90H46L82 -32H22Z", "#c65f40") +
        repeat(5, (i) => line("M" + (-6 + i * 11) + " -86l34 52", "#9c4730", 1.7)) +
        // Chimney + inner animated smoke (no transform conflict)
        path("M30 -72V-98H40V-58Z", "#4e3829") +
        '<g class="smoke">' + line("M35 -104q-12 -8 -2 -17t-3 -17", "#fff8deaa", 4.5) + "</g>"
    );

    // Wooden pier meeting the lake cleanly
    art += path("M438 186H498L540 214H439Z", "#d3a76a") + repeat(5, (i) => line("M439 " + (189 + i * 5.2) + "h" + (60 + i * 7), "#9c714a", 1.3));
    art += path("M438 212H541V217H438Z M529 203H535V223H529Z M502 184H507V201H502Z", "#735336");

    // Canoe smoothly gliding with progress (animation on INNER <g>!)
    const canoeDx = Math.round((p - 0.45) * 84);
    art += `<g transform="translate(${canoeDx} 0)"><g class="ripple">` +
      path("M582 198Q618 209 662 193L648 206H595Z", "#b05637") +
      line("M608 203l28 -15", "#694437", 2.8) +
      line("M578 210q42 4 84 0", "#fff4c977", 1.5) +
      "</g></g>";

    // Sunbeams & framing foreground pines
    art += `<g transform="translate(${Math.round((p - 0.5) * 32)} 0)">` +
      path("M505 0H538L404 196L338 220ZM566 0H638L504 210H446Z", "#fff3b826") + "</g>";
    art += path("M0 120Q340 134 460 260L612 280H0ZM800 176Q754 208 622 256L520 280H800Z", "#214d3b");
    const trunk = (x, y, k, c) =>
      group(x, y, k, path("M-27 12L-10 -13L-5 -213L8 -213L12 -18L31 11Z M0 -92L-65 -135L0 -100L66 -155L6 -88Z", c) + pine(0, -83, 240, c));
    art += trunk(336, 192, 1.4, "#143f33") + trunk(396, 190, 0.9, "#27553f") + trunk(766, 214, 1.42, "#153e34") + trunk(706, 208, 1.0, "#28553f");
    art += path("M0 198Q360 146 516 280H0ZM800 185Q698 195 616 280H800Z", "#113d32");
    art += repeat(18, () => circle((320 + rnd() * 420).toFixed(1), (92 + rnd() * 140).toFixed(1), (rnd() * 1.8 + 0.6).toFixed(1), "#ffe995", `class="mote" style="animation-delay:-${(rnd() * 7).toFixed(1)}s"`));
  } else if (theme === 1) {
    // ---- WORLD 1: 赤砂谷 (Bright sunlit desert golden hour + terracotta dunes + gently bobbing balloon) ----
    const sunX = Math.round(548 + (p - 0.5) * 80);
    const sunY = Math.round(70 + Math.abs(p - 0.5) * 28);
    art += `<g>${circle(sunX, sunY, 72, "#fff9dc", 'opacity=".13"') + circle(sunX, sunY, 52, "#fff9dc", 'opacity=".22"') + circle(sunX, sunY, 35, "#fffbe6")}</g>`;
    art += '<g class="clouds" opacity=".48">' + path("M348 56q11 -7 38 -6q23 -15 52 1l32 5Z M615 88q30 -5 54 -5q14 -13 45 0l49 5Z", "#fff8dc") + "</g>";
    art += group(466, 76, 0.86, `<g class="fly">${line("M0 4q5 -3 11 4q1 -7 9 -8 M26 -6q4 -1 7 3q1 -4 6 -5", shade, 1.6)}</g>`);
    art += path("M0 96L382 122L434 102L504 140L645 94L674 101L800 68V280H0Z", "#f0a45c");
    art += path("M605 158L650 119L664 54L674 52L679 34H717L738 109L799 87V229Z", "#d47044") + path("M679 34L702 35L691 51L678 54L672 124L646 131L664 54L674 52Z", "#f9bd78");
    art += path("M0 106Q223 74 438 152Q573 186 800 102V280H0Z", "#f4b967");
    art += path("M0 136Q284 100 432 150Q622 240 800 124V280H0Z", "#df8444");
    art += path("M0 170Q218 64 443 172T800 168V280H0Z", "#ba5631");
    art += path("M800 140Q658 143 521 212Q416 246 248 236L333 280H800Z", "#ffc982") + path("M800 140Q593 172 556 280H800Z", "#e07b3c");
    art += path("M800 208Q656 184 486 261L423 280H800Z", "#9d4428");
    const cactus = (x, y, k) => group(x, y, k, line("M0 0V-78 M0 -26Q-24 -26 -24 -39V-53 M0 -43Q19 -43 19 -54V-66", "#733622", 10));
    art += cactus(710, 232, 1.18) + cactus(744, 233, 0.54) + cactus(386, 208, 0.68) + path("M0 174Q314 120 498 280H0ZM800 212Q680 209 580 280H800Z", "#7d3820");
    // Gently bobbing hot-air balloon (animation on INNER <g class="float">!)
    const bx = Math.round(460 + p * 60);
    const by = Math.round(74 - p * 22);
    art += group(
      bx, by, 0.94,
      '<g class="float">' +
        path("M0 32C-72 -41 72 -41 0 32", "#c84b26") +
        path("M0 32C-32 -38 32 -38 0 32", "#fff0bc") +
        line("M-6 31L-4 37 M6 31L4 37", "#6b2b18", 1.5) +
        path("M-6 36H6L4.5 45H-4.5Z", "#853820") +
        "</g>"
    );
  } else if (theme === 2) {
    // ---- WORLD 2: 月潮湾 (Moonlit bay + lighthouse beam + cleanly gliding sailboat!) ----
    art += `<g>${circle(571, 74, 68, "#fff5d7", 'opacity=".09"') + circle(571, 74, 51, "#fff5d7", 'opacity=".16"') + circle(571, 74, 35, "#fff5d7")}</g>`;
    art += repeat(76, () => circle((rnd() * 800).toFixed(1), (rnd() * 124).toFixed(1), (rnd() * 1.3 + 0.3).toFixed(1), "#fffddd", `class="mote" style="animation-delay:-${(rnd() * 8).toFixed(1)}s"`));
    art += path("M0 115L300 95L460 148L535 134L641 150L735 98L800 124V280H0Z", "#3e5377");
    art += path("M0 152H800V280H0Z", url("sea"));
    art += '<g class="ripple">' + repeat(50, () => { const y = rnd() * 106; return line("M" + (569 + (rnd() - 0.5) * (y + 14) - 20).toFixed(0) + " " + (153 + y).toFixed(0) + "h" + (4 + rnd() * 32).toFixed(0), "#ffeab577", 1.7); }) + "</g>";
    art += repeat(24, () => line("M" + (200 + rnd() * 600).toFixed(0) + " " + (157 + rnd() * 102).toFixed(0) + "h" + (rnd() * 48 + 5).toFixed(0), "#9ecbd444", 1.8));
    art += path("M800 103L713 139L670 146L627 180L800 201Z", "#263b5c");
    const beamOp = paused ? 0.1 : 0.34;
    art += group(
      675, 84, 1,
      `<g class="beam">${path("M0 0L-310 6L-308 -42Z", `rgba(255,241,188,${beamOp})`)}</g>` +
        path("M-7 7H7L16 82H-16Z", "#ffebcb") +
        path("M0 7H7L16 82H3Z", "#c3b7ab") +
        path("M-9 25H9L11 41H-11Z M-13 58H13L15 72H-15Z", "#ce5f52") +
        path("M-12 7H12V11H-12ZM-12 -5L0 -16L12 -5Z", "#172742") +
        path("M-7 -5H7V7H-7Z", paused ? "#8ea0b5" : "#ffdf91") +
        circle(0, 0, 20, "#ffe8ab44")
    );
    art += path("M800 139L740 154L705 143L664 158L619 194L570 210L800 228ZM0 87L320 151L426 160L492 192L0 280Z", "#152743");
    art += path("M0 140L346 176L464 259L527 280H0ZM800 173L706 199L637 252L529 280H800Z", "#101c35");
    // FIXED: Sailboat animation is on INNER <g class="ripple">, NEVER on the outer transform group!
    const sx = Math.round(448 + p * 82);
    art += group(sx, 179, 1.05, `<g class="ripple">${path("M0 0H31L25 5H6Z M14 -34V-3H0Z M17 -25L29 -3H17Z", "#e8d8c1")}</g>`);
  } else {
    // ---- WORLD 3: 黑胶茶室 (Rich Dark Espresso Walnut Studio + Glowing Amber Window + Spinning LP) ----
    const disc = VINYL_DISCS[resting ? "休息" : task] || VINYL_DISCS["其他"];
    const armAngle = paused || resting ? -24 : 2;
    defs += grad("window", "#6b362b", "#df9a5e") + grad("table", "#5c3320", "#29150e");
    art = path("M0 0H800V280H0Z", url("wood"));
    art += repeat(13, (i) => line("M" + (255 + 45 * i) + " 0v228", "#1f100b66", 2));
    art += path("M452 188V103A129 129 0 0 1 710 103V188Z", "#26130e") + path("M465 180V105A116 116 0 0 1 697 105V180Z", url("window"));
    art += circle(601, 88, 42, "#ffd98c", 'opacity="0.88"') + path("M465 133L505 116L566 130L670 98L697 108V182H465Z", "#5c2f24");
    art += repeat(13, (i) => { const x = 465 + i * 18, h = 15 + rnd() * 41; return path("M" + x + " 180v-" + h.toFixed(0) + "h18v" + h.toFixed(0) + "Z", "#3e1f18") + line("M" + (x + 6) + " " + (189 - h).toFixed(0) + "v5", "#f5be6b", 3.5); });
    art += path("M537 0H545V180H537ZM617 0H625V180H617ZM465 98H697V105H465Z M444 175H715V187H444Z", "#351b13");
    art += path("M0 188H800V280H0Z", url("table")) + line("M288 190H800", "#c98b4e", 2.5);
    art += group(425, 0, 1, line("M0 0V51", "#1e110c", 4) + circle(0, 78, 17, "#ffd982") + path("M-46 76Q-34 43 0 43T46 76Z", "#22453b") + line("M-46 76H46", "#e0a254", 3.5));
    art += group(755, 141, 1, repeat(8, (i) => `<g transform="rotate(${-71 + i * 19})">` + path("M0 0Q-32 -42 0 -" + (63 + rnd() * 54).toFixed(0) + "Q24 -54 0 0Z", i % 2 ? "#355136" : "#1d352a") + "</g>") + path("M-34 -7H34L25 50H-25Z", "#9e623a") + line("M-34 0H34", "#4a2417", 5));
    art += group(667, 198, 1,
      circle(28, -18, 11, "none", 'stroke="#f0d2a2" stroke-width="6"') +
        path("M-31 -34H31Q30 2 11 3H-11Q-29 0 -31 -34Z", "#f0d2a2") +
        path("M-29 -33Q0 -40 29 -33Q0 -26 -29 -33Z", "#522c1d") +
        '<g class="smoke">' + line("M-8 -45q-12 -8 0 -19t0 -16M9 -41q-8 -9 1 -17", "#ffeec6aa", 3) + "</g>"
    );
    const spinCls = paused ? "" : "spin";
    const vinyl = group(
      0, 0, 0.54,
      circle(4, 8, 162, "#120a07cc") +
        circle(0, 0, 161, "#d9a566") +
        circle(0, 0, 155, disc.rim) +
        repeat(24, (i) => circle(0, 0, 56 + i * 4, "none", 'stroke="#4a403a" stroke-width="1"')) +
        `<g class="${spinCls}">` +
        path("M0 0L-136 -70A153 153 0 0 1 -38 -148Z M0 0L136 70A153 153 0 0 1 38 148Z", "#fff3cb18") +
        circle(0, 0, 52, disc.label) +
        circle(0, 0, 39, "none", `stroke="${disc.ring}" stroke-width="2.2"`) +
        circle(0, 0, 7, "#fff1c3") +
        "</g>"
    );
    const arm = group(
      102, -46, 0.54,
      `<g class="arm" style="transform:rotate(${armAngle}deg)">` +
        circle(0, 0, 26, "#2c1913") +
        circle(0, 0, 19, "#c4945a") +
        line("M0 0L-23 105L-78 150", "#170d0988", 13) +
        line("M0 0L-25 100L-80 145", "#f5d08e", 8) +
        path("M-75 127L-61 145L-89 164L-103 147Z", "#d9a45f") +
        "</g>",
      'class="map-prop" data-prop="tonearm" title="点击唱针：暂停 / 继续"'
    );
    art += group(
      490, 181, 1,
      '<g transform="matrix(1 .03 -.38 .53 0 0)">' +
        path("M-101 -101H147V117H-101Z", "#2b160f") +
        path("M-101 -101H147V98H-101Z", "#b87c44") +
        path("M-95 -95H141V92H-95Z", "#5e3621") +
        vinyl + arm +
        circle(116, 65, 12, "#241812") + circle(114, 62, 10, "#e0ad68") + circle(116, 34, 4.5, paused ? "#665245" : "#ffca72") +
        "</g>"
    );
  }

  return `<svg viewBox="0 0 800 280" preserveAspectRatio="xMidYMid slice" class="hero-svg" aria-hidden="true"><defs>${defs}</defs>${art}</svg>`;
}

export function renderOrnament(theme) {
  const drawings = [
    '<path d="M0 68Q48 18 98 49T230 42V80H0Z" opacity=".4"/>' + [22, 48, 75, 121, 153, 185, 209].map((x, i) => `<path transform="translate(${x} 68) scale(${[0.5, 0.86, 0.62, 0.28, 0.58, 0.95, 0.46][i]})" d="M-3 0V-10H-23L-13 -25H-19L-8 -42H-13L0 -70L13 -42H8L19 -25H13L23 -10H3V0Z"/>`).join(""),
    '<circle cx="122" cy="40" r="23"/><path d="M0 62Q66 21 125 62L230 36V80H0Z" opacity=".6"/><path d="M0 77Q79 68 150 49T230 57V80H0Z"/>',
    '<path d="M98 64L105 12H118L126 64ZM101 10L111 2L122 10Z M104 14L16 32V17Z"/>' + [0, 1, 2].map((i) => `<path fill="none" stroke="currentColor" stroke-width="3" d="M0 ${56 + i * 10}q23 -13 46 0t46 0t46 0t46 0t46 0"/>`).join(""),
    '<path d="M51 36H135Q135 76 93 77T51 36ZM36 78H156V81H36Z"/><path fill="none" stroke="currentColor" stroke-width="5" d="M130 43C164 30 162 66 124 62M79 28Q67 22 80 9M98 29Q86 17 100 2M115 29Q108 19 116 14"/>',
  ];
  return `<svg viewBox="0 0 230 80" fill="currentColor" aria-hidden="true">${drawings[theme % 4]}</svg>`;
}

/**
 * High-craft irregular-silhouette sculptural desktop widgets (rendered ONCE per theme;
 * patched in-place every second by patchSculpturalWidget for zero animation reset!).
 */
export function renderSculpturalWidget(theme, data = {}) {
  const id = `sw${++uid}`;
  const { timeStr = "16:05", staminaPct = 72, task = "编程", domDim = "near", paused = false, resting = false } = data;
  const pct = Math.max(0, Math.min(100, staminaPct));
  const shortTask = task.replace("编程编辑", "编程").replace("其他", "常规");

  if (theme === 0) {
    // 0 · 松间湖 -> 湖畔尖顶木屋（大字清晰、屋檐挂灯可点暂停、木栈道可点休息）
    const winGlow = paused ? "#837668" : "#ffeb9e";
    const fillW = (182 * pct) / 100;
    return `
      <svg class="sculpt-svg" viewBox="0 0 300 264" data-wtheme="0" aria-label="松间湖木屋摆件">
        <defs>
          <linearGradient id="${id}roof" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#d46b46"/><stop offset="1" stop-color="#8c3922"/></linearGradient>
          <linearGradient id="${id}wall" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1b5242"/><stop offset="1" stop-color="#0f3328"/></linearGradient>
          <linearGradient id="${id}water" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#48b08c"/><stop offset="1" stop-color="#bfe99b"/></linearGradient>
          <filter id="${id}sh" x="-16%" y="-14%" width="132%" height="136%">
            <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#0a241c" flood-opacity="0.34"/>
          </filter>
        </defs>
        <g filter="url(#${id}sh)">
          <!-- Chimney + curling smoke -->
          <rect x="196" y="24" width="20" height="44" rx="4" fill="#523728"/>
          <g class="smoke"><path d="M206 18q-10 -8 -2 -14t-3 -10" fill="none" stroke="#fff8decc" stroke-width="4.5" stroke-linecap="round"/></g>
          <!-- Solid timber cabin body -->
          <path d="M38 110 L150 18 L262 110 L262 212 Q262 226 248 226 L52 226 Q38 226 38 212 Z" fill="url(#${id}wall)" stroke="#2c6f59" stroke-width="1.5"/>
          <!-- Pitched cedar roof overhang -->
          <path d="M18 118 L150 10 L282 118 L266 130 L150 34 L34 130 Z" fill="url(#${id}roof)" stroke="#4c281a" stroke-width="2.5" stroke-linejoin="round"/>
          <!-- Warm attic window -->
          <circle data-slot="glow" cx="150" cy="64" r="26" fill="${winGlow}" opacity="${paused ? 0.05 : 0.22}"/>
          <path data-slot="win" d="M134 74 L150 48 L166 74 Z" fill="${winGlow}"/>
          <!-- Hanging clickable brass porch lantern (click = pause/resume) -->
          <g class="widget-action" data-wact="toggle_pause" style="cursor:pointer">
            <line x1="258" y1="124" x2="258" y2="144" stroke="#e0bc7d" stroke-width="2.2"/>
            <circle data-slot="lglow" cx="258" cy="158" r="22" fill="${winGlow}" opacity="${paused ? 0.06 : 0.34}"/>
            <path data-slot="lbody" d="M247 143 H269 L266 170 H250 Z" fill="${winGlow}" stroke="#593824" stroke-width="2.2"/>
            <rect x="245" y="139" width="26" height="5" rx="2.5" fill="#593824"/>
            <title>点击挂灯：暂停 / 继续提醒</title>
          </g>
          <!-- Big high-contrast countdown -->
          <text data-slot="time" x="150" y="134" text-anchor="middle" fill="#ffffff" font-size="48" font-weight="700" font-family="Segoe UI, sans-serif" letter-spacing="-1.5">${timeStr}</text>
          <!-- High-contrast task & stamina pill -->
          <rect x="74" y="148" width="152" height="24" rx="12" fill="#092119b8" stroke="#85cfa855" stroke-width="1"/>
          <text data-slot="meta" x="150" y="164.5" text-anchor="middle" fill="#e8fff2" font-size="13.5" font-weight="600">${paused ? "已暂停" : `${shortTask} · 体力 ${pct}%`}</text>
          <!-- Stamina bar -->
          <rect x="59" y="184" width="182" height="8" rx="4" fill="#ffffff26"/>
          <rect data-slot="bar" x="59" y="184" width="${fillW.toFixed(1)}" height="8" rx="4" fill="url(#${id}water)"/>
          <!-- Timber lakeside deck & clickable rest button -->
          <rect x="28" y="218" width="244" height="16" rx="7" fill="#c99a60" stroke="#755032" stroke-width="1.8"/>
          <g class="widget-action" data-wact="start_rest" style="cursor:pointer">
            <rect x="98" y="204" width="104" height="32" rx="16" fill="#237a5e" stroke="#d8f2a2" stroke-width="1.8"/>
            <text data-slot="rest" x="150" y="225" text-anchor="middle" fill="#ffffff" font-size="14" font-weight="700">${resting ? "休息中" : "开始休息"}</text>
          </g>
        </g>
      </svg>`;
  }

  if (theme === 1) {
    // 1 · 赤砂谷 -> 荒漠热气球（精致分段球囊、火焰可点暂停、底部吊篮可点休息，下方可自然垂挂信息卡）
    const dimAngle = { near: -50, glare: 20, dynamic: 85, interaction: 155, cumulative: -120 }[domDim] || 0;
    const burnColor = paused ? "#7a5343" : "#ffe282";
    const dashOff = (108 * (1 - pct / 100)).toFixed(1);
    return `
      <svg class="sculpt-svg" viewBox="0 0 280 296" data-wtheme="1" aria-label="赤砂谷热气球摆件">
        <defs>
          <radialGradient id="${id}bal" cx="36%" cy="28%" r="72%">
            <stop stop-color="#f8b263"/><stop offset="0.52" stop-color="#d45c2a"/><stop offset="1" stop-color="#7c2816"/>
          </radialGradient>
          <linearGradient id="${id}brass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fae0a0"/><stop offset="1" stop-color="#b57636"/></linearGradient>
          <filter id="${id}sh" x="-16%" y="-12%" width="132%" height="132%">
            <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#521d0f" flood-opacity="0.34"/>
          </filter>
        </defs>
        <g filter="url(#${id}sh)">
          <g data-slot="float" class="${paused ? "" : "float-gentle"}">
            <!-- Stitched teardrop canopy -->
            <path d="M140 12 C222 12 246 80 222 136 C204 174 174 186 164 198 H116 C106 186 76 174 58 136 C34 80 58 12 140 12 Z" fill="url(#${id}bal)"/>
            <!-- Sunlit center gore highlight -->
            <path d="M140 12 C182 12 190 84 176 140 C166 172 156 186 150 198 H130 C124 186 114 172 104 140 C90 84 98 12 140 12 Z" fill="#fff1c4" opacity="0.22"/>
            <!-- Decorative horizontal sand-gold bands -->
            <path d="M56 108 Q140 128 224 108" fill="none" stroke="#ffe5a3" stroke-width="2.5" opacity="0.6"/>
            <path d="M74 54 Q140 68 206 54" fill="none" stroke="#fff3cf" stroke-width="1.6" opacity="0.35"/>
            <!-- Oversized legible serif countdown -->
            <text data-slot="time" x="140" y="106" text-anchor="middle" fill="#ffffff" font-size="48" font-weight="700" font-family="Georgia, serif" letter-spacing="-0.5">${timeStr}</text>
            <!-- Crisp high-contrast dark amber pill for detected task -->
            <rect x="64" y="122" width="152" height="25" rx="12.5" fill="#4f1c0fd4" stroke="#ffdfa066" stroke-width="1"/>
            <text data-slot="meta" x="140" y="139" text-anchor="middle" fill="#fff7e6" font-size="13.5" font-weight="600">${paused ? "已暂停" : `${shortTask} · 体力 ${pct}%`}</text>
            <!-- Curved stamina arc along lower envelope -->
            <path d="M88 164 Q140 179 192 164" fill="none" stroke="#ffffff33" stroke-width="6" stroke-linecap="round"/>
            <path data-slot="bar" d="M88 164 Q140 179 192 164" fill="none" stroke="#ffe188" stroke-width="6" stroke-linecap="round" stroke-dasharray="108" stroke-dashoffset="${dashOff}"/>
            <!-- Rigging cables + clickable burner flame -->
            <g class="widget-action" data-wact="toggle_pause" style="cursor:pointer">
              <line x1="120" y1="198" x2="113" y2="222" stroke="#d49c59" stroke-width="2.2"/>
              <line x1="160" y1="198" x2="167" y2="222" stroke="#d49c59" stroke-width="2.2"/>
              <ellipse data-slot="lglow" cx="140" cy="210" rx="16" ry="10" fill="${burnColor}" opacity="${paused ? 0.14 : 0.85}"/>
              <path d="M140 200 Q147 209 140 218 Q133 209 140 200 Z" fill="#fffbe0"/>
              <title>点击火焰：暂停 / 继续提醒</title>
            </g>
            <!-- Clickable Woven Gondola Basket + Compass -->
            <g class="widget-action" data-wact="start_rest" style="cursor:pointer">
              <rect x="94" y="220" width="92" height="58" rx="16" fill="#6b2e1b" stroke="url(#${id}brass)" stroke-width="3.2"/>
              <line x1="96" y1="234" x2="184" y2="234" stroke="#e5b370" stroke-width="1.2" opacity="0.55"/>
              <g data-slot="needle" transform="translate(116 254) rotate(${dimAngle})">
                <polygon points="0,-10 3,0 0,3 -3,0" fill="#ffe188"/>
                <polygon points="0,10 3,0 0,-3 -3,0" fill="#d96741"/>
              </g>
              <circle cx="116" cy="254" r="13" fill="none" stroke="#f5d593" stroke-width="1.2" stroke-dasharray="2 3" opacity="0.7"/>
              <text data-slot="rest" x="155" y="259" text-anchor="middle" fill="#fff7e6" font-size="14" font-weight="700">${resting ? "休息中" : "休息"}</text>
            </g>
          </g>
        </g>
      </svg>`;
  }

  if (theme === 2) {
    // 2 · 月潮湾 -> 月夜灯塔与玻璃潮汐球（海面随体力实时升降，大字极清）
    const waterY = Math.round(118 + (1 - pct / 100) * 108);
    return `
      <svg class="sculpt-svg" viewBox="0 0 296 290" data-wtheme="2" aria-label="月潮湾灯塔摆件">
        <defs>
          <clipPath id="${id}orbClip"><circle cx="148" cy="178" r="88"/></clipPath>
          <linearGradient id="${id}orbBg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0d1b38"/><stop offset="1" stop-color="#19335c"/></linearGradient>
          <linearGradient id="${id}tide" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#69c6e8" stop-opacity="0.88"/><stop offset="1" stop-color="#1d4f7a" stop-opacity="0.96"/></linearGradient>
          <filter id="${id}sh" x="-16%" y="-14%" width="132%" height="132%">
            <feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="#050b18" flood-opacity="0.52"/>
          </filter>
        </defs>
        <g filter="url(#${id}sh)">
          <!-- Lighthouse lantern dome + dual beams (click = pause/resume) -->
          <g class="widget-action" data-wact="toggle_pause" style="cursor:pointer">
            <path data-slot="beam1" class="beam" d="M148 56 L18 26 L18 76 Z" fill="#ffeaa8" opacity="${paused ? 0.04 : 0.24}"/>
            <path data-slot="beam2" class="beam" d="M148 56 L278 26 L278 76 Z" fill="#ffeaa8" opacity="${paused ? 0.04 : 0.2}"/>
            <path d="M124 72 H172 L166 92 H130 Z" fill="#cf6052"/>
            <rect data-slot="lbody" x="130" y="40" width="36" height="32" rx="4" fill="${paused ? "#607794" : "#ffe69e"}" stroke="#192c4c" stroke-width="2.5"/>
            <path d="M120 40 Q148 10 176 40 Z" fill="#182c4d" stroke="#8fd4ed" stroke-width="1.8"/>
            <circle cx="148" cy="16" r="4.5" fill="#ffe69e"/>
            <title>点击灯塔顶：暂停 / 继续提醒</title>
          </g>
          <!-- Large Crystal Tidal Sphere -->
          <circle cx="148" cy="178" r="90" fill="url(#${id}orbBg)" stroke="#7ccae8" stroke-width="3.2"/>
          <g clip-path="url(#${id}orbClip)">
            <circle cx="106" cy="116" r="1.6" fill="#fff9d6" opacity="0.85"/>
            <circle cx="188" cy="118" r="2.0" fill="#fff9d6" opacity="0.8"/>
            <circle cx="168" cy="102" r="1.2" fill="#fff9d6" opacity="0.65"/>
            <!-- Animated water wave group translated smoothly by waterY -->
            <g data-slot="tide" transform="translate(0 ${waterY})">
              <g class="ripple">
                <path d="M36 0 Q92 -12 148 0 T260 0 V200 H36 Z" fill="url(#${id}tide)"/>
                <path d="M36 0 Q92 -12 148 0 T260 0" fill="none" stroke="#dcf6ff" stroke-width="2.2" opacity="0.9"/>
              </g>
            </g>
          </g>
          <path d="M84 134 A76 76 0 0 1 132 100" fill="none" stroke="#ffffff55" stroke-width="4" stroke-linecap="round"/>
          <!-- Big crisp countdown -->
          <text data-slot="time" x="148" y="172" text-anchor="middle" fill="#ffffff" font-size="46" font-weight="400" font-family="Segoe UI, sans-serif" letter-spacing="0.5">${timeStr}</text>
          <!-- High-contrast frosted pill -->
          <rect x="74" y="186" width="148" height="24" rx="12" fill="#0b1a34cc" stroke="#9be0fa55" stroke-width="1"/>
          <text data-slot="meta" x="148" y="202.5" text-anchor="middle" fill="#e6f7ff" font-size="13.5" font-weight="600">${paused ? "已暂停" : `${shortTask} · 潮位 ${pct}%`}</text>
          <!-- Clickable rest pill at lower orb -->
          <g class="widget-action" data-wact="start_rest" style="cursor:pointer">
            <rect x="104" y="220" width="88" height="28" rx="14" fill="#8fd4ed" stroke="#ffffffaa" stroke-width="1.2"/>
            <text data-slot="rest" x="148" y="238.5" text-anchor="middle" fill="#0b1a30" font-size="13.5" font-weight="700">${resting ? "休息中" : "开始休息"}</text>
          </g>
        </g>
      </svg>`;
  }

  // 3 · 黑胶茶室 -> 深胡桃木黑胶唱机（丝滑持续旋转零闪烁、大字清晰任务牌、可点唱针臂暂停）
  const disc = VINYL_DISCS[resting ? "休息" : task] || VINYL_DISCS["其他"];
  const armRot = paused ? -26 : 0;
  return `
    <svg class="sculpt-svg" viewBox="0 0 326 254" data-wtheme="3" aria-label="黑胶唱机摆件">
      <defs>
        <linearGradient id="${id}walnut" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5c3522"/><stop offset="1" stop-color="#28160f"/></linearGradient>
        <filter id="${id}sh" x="-14%" y="-14%" width="128%" height="132%">
          <feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="#120804" flood-opacity="0.52"/>
        </filter>
      </defs>
      <g filter="url(#${id}sh)">
        <!-- Asymmetric dark espresso walnut plinth -->
        <rect x="52" y="34" width="260" height="202" rx="24" fill="url(#${id}walnut)" stroke="#d9a25e" stroke-width="2.4"/>
        <rect x="62" y="44" width="240" height="182" rx="18" fill="#3a2116" opacity="0.65"/>
        <!-- Oversized circular vinyl platter overhanging top-left -->
        <g transform="translate(116 120)">
          <circle cx="0" cy="5" r="106" fill="#0d0604" opacity="0.55"/>
          <circle cx="0" cy="0" r="104" fill="#d9a566"/>
          <circle data-slot="disc-rim" cx="0" cy="0" r="99" fill="${disc.rim}"/>
          ${Array.from({ length: 15 }, (_, i) => `<circle cx="0" cy="0" r="${46 + i * 3.3}" fill="none" stroke="#473e38" stroke-width="0.9"/>`).join("")}
          <!-- Smooth nonstop spinning layer (NEVER torn down per second!) -->
          <g data-slot="spin" class="spin">
            <path d="M0 0 L-82 -44 A94 94 0 0 1 -22 -91 Z M0 0 L82 44 A94 94 0 0 1 22 91 Z" fill="#fff2c81c"/>
            <circle data-slot="disc-label" cx="0" cy="0" r="42" fill="${disc.label}"/>
            <circle data-slot="disc-ring" cx="0" cy="0" r="34" fill="none" stroke="${disc.ring}" stroke-width="1.8"/>
            <circle cx="0" cy="-24" r="2.2" fill="${disc.ring}"/>
            <circle cx="0" cy="24" r="2.2" fill="${disc.ring}"/>
          </g>
          <circle cx="0" cy="0" r="4.5" fill="#fff0c0"/>
          <!-- High-contrast central countdown pill -->
          <rect x="-56" y="-20" width="112" height="40" rx="20" fill="#180d09e6" stroke="#e8b87499" stroke-width="1.5"/>
          <text data-slot="time" x="0" y="10" text-anchor="middle" fill="#fff9eb" font-size="30" font-weight="700" font-family="Georgia, serif">${timeStr}</text>
        </g>
        <!-- Articulated brass tonearm (click = lift to pause / drop to resume) -->
        <g class="widget-action" data-wact="toggle_pause" transform="translate(274 70)" style="cursor:pointer">
          <circle cx="0" cy="0" r="21" fill="#24130c" stroke="#e0ad66" stroke-width="2.5"/>
          <circle cx="0" cy="0" r="10.5" fill="#c99456"/>
          <g data-slot="arm" class="arm" style="transform:rotate(${armRot}deg)">
            <path d="M0 0 L-8 48 L-34 70" fill="none" stroke="#140a0788" stroke-width="10" stroke-linecap="round"/>
            <path d="M0 0 L-10 45 L-36 67" fill="none" stroke="#f7d698" stroke-width="6" stroke-linecap="round"/>
            <rect x="-48" y="60" width="20" height="11" rx="3" transform="rotate(-34 -38 66)" fill="#dfa85e" stroke="#3b1e12" stroke-width="1.5"/>
          </g>
          <title>点击唱针：暂停 / 继续提醒</title>
        </g>
        <!-- Big crisp task & stamina readout right on walnut deck -->
        <rect x="200" y="158" width="100" height="24" rx="10" fill="#1a0e09cc" stroke="#e0ad6655" stroke-width="1"/>
        <text data-slot="meta" x="250" y="174.5" text-anchor="middle" fill="#fce8c8" font-size="13" font-weight="600">${paused ? "已暂停" : `${shortTask} · ${pct}%`}</text>
        <!-- Brass rest button -->
        <g class="widget-action" data-wact="start_rest" style="cursor:pointer">
          <rect x="200" y="190" width="100" height="32" rx="12" fill="#d99748" stroke="#ffe5b5" stroke-width="1.4"/>
          <text data-slot="rest" x="250" y="211" text-anchor="middle" fill="#24120a" font-size="14" font-weight="750">${resting ? "休息中" : "开始休息"}</text>
        </g>
      </g>
    </svg>`;
}

/**
 * Updates sculptural SVG DOM in-place every second (zero DOM teardown -> zero animation flash!).
 */
export function patchSculpturalWidget(svgEl, theme, { timeStr, staminaPct, task, domDim, paused, resting }) {
  if (!svgEl) return;
  const pct = Math.max(0, Math.min(100, staminaPct));
  const shortTask = String(task || "常规").replace("编程编辑", "编程").replace("其他", "常规");
  const q = (slot) => svgEl.querySelector(`[data-slot="${slot}"]`);

  const timeNode = q("time");
  if (timeNode) timeNode.textContent = timeStr;
  const restNode = q("rest");
  if (restNode) restNode.textContent = resting ? "休息中" : theme === 1 ? "休息" : "开始休息";

  const metaNode = q("meta");
  if (metaNode) {
    if (paused) metaNode.textContent = "已暂停";
    else if (theme === 2) metaNode.textContent = `${shortTask} · 潮位 ${pct}%`;
    else if (theme === 3) metaNode.textContent = `${shortTask} · ${pct}%`;
    else metaNode.textContent = `${shortTask} · 体力 ${pct}%`;
  }

  if (theme === 0) {
    const winGlow = paused ? "#837668" : "#ffeb9e";
    q("win")?.setAttribute("fill", winGlow);
    q("lbody")?.setAttribute("fill", winGlow);
    q("glow")?.setAttribute("opacity", paused ? "0.05" : "0.22");
    q("lglow")?.setAttribute("opacity", paused ? "0.06" : "0.34");
    q("bar")?.setAttribute("width", ((182 * pct) / 100).toFixed(1));
  } else if (theme === 1) {
    const dimAngle = { near: -50, glare: 20, dynamic: 85, interaction: 155, cumulative: -120 }[domDim] || 0;
    q("bar")?.setAttribute("stroke-dashoffset", (108 * (1 - pct / 100)).toFixed(1));
    q("lglow")?.setAttribute("opacity", paused ? "0.14" : "0.85");
    q("needle")?.setAttribute("transform", `translate(116 254) rotate(${dimAngle})`);
    q("float")?.classList.toggle("float-gentle", !paused);
  } else if (theme === 2) {
    const waterY = Math.round(118 + (1 - pct / 100) * 108);
    q("tide")?.setAttribute("transform", `translate(0 ${waterY})`);
    q("lbody")?.setAttribute("fill", paused ? "#607794" : "#ffe69e");
    q("beam1")?.setAttribute("opacity", paused ? "0.04" : "0.24");
    q("beam2")?.setAttribute("opacity", paused ? "0.04" : "0.2");
  } else if (theme === 3) {
    const disc = VINYL_DISCS[resting ? "休息" : task] || VINYL_DISCS["其他"];
    q("disc-rim")?.setAttribute("fill", disc.rim);
    q("disc-label")?.setAttribute("fill", disc.label);
    q("disc-ring")?.setAttribute("stroke", disc.ring);
    const arm = q("arm");
    if (arm) arm.style.transform = `rotate(${paused ? -26 : 0}deg)`;
  }
}
