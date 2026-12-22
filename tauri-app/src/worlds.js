/**
 * Four distinct miniature worlds:
 *   0 松间湖 (Morning Botanical Light)
 *   1 赤砂谷 (Sunlit Apricot-Terracotta Desert Light)
 *   2 月潮湾 (Midnight Indigo Observatory Dark)
 *   3 黑胶茶室 (Dark Espresso Walnut & Brass Gold Dark)
 *
 * All SVG animations live on INNER <g> nodes (never on <g transform="...">)
 * so CSS transforms never override SVG positioning.
 * The desktop widgets live in widgets.js.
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
  // A flock crossing the sky; wings beat on inner paths.
  const flock = (y, color, cls = "") =>
    `<g class="flock ${cls}">` + [[0, 0], [22, 9], [40, -3], [58, 12]].map(([dx, dy], i) =>
      `<path class="wing" style="animation-delay:-${i * 0.23}s" d="M${dx} ${y + dy}q5 -6 9 0q4 -6 9 0" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>`).join("") + "</g>";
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
    const glints = () => repeat(19, () => line("M" + (310 + rnd() * 470).toFixed(0) + " " + (160 + rnd() * 72).toFixed(0) + "h" + (rnd() * 38 + 8).toFixed(0), "#f7eeb0", 1.5));
    art += `<g class="shimmer">${glints()}</g><g class="shimmer s2">${glints()}</g>` + flock(48, "#2f5a48");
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
    art += `<g transform="translate(${Math.round((p - 0.5) * 32)} 0)"><g class="godray">` +
      path("M505 0H538L404 196L338 220ZM566 0H638L504 210H446Z", "#fff3b83a") + "</g></g>";
    art += path("M0 120Q340 134 460 260L612 280H0ZM800 176Q754 208 622 256L520 280H800Z", "#214d3b");
    const trunk = (x, y, k, c) =>
      group(x, y, k, path("M-27 12L-10 -13L-5 -213L8 -213L12 -18L31 11Z M0 -92L-65 -135L0 -100L66 -155L6 -88Z", c) + pine(0, -83, 240, c));
    art += trunk(336, 192, 1.4, "#143f33") + trunk(396, 190, 0.9, "#27553f") + trunk(766, 214, 1.42, "#153e34") + trunk(706, 208, 1.0, "#28553f");
    art += path("M0 198Q360 146 516 280H0ZM800 185Q698 195 616 280H800Z", "#113d32");
    art += repeat(18, () => circle((320 + rnd() * 420).toFixed(1), (92 + rnd() * 140).toFixed(1), (rnd() * 1.8 + 0.6).toFixed(1), "#ffe995", `class="mote" style="animation-delay:-${(rnd() * 7).toFixed(1)}s"`));
    art += repeat(9, (i) => `<g transform="translate(${320 + i * 52} 0)"><g class="leaf" style="animation-delay:-${(i * 2.3).toFixed(1)}s;animation-duration:${11 + (i % 4) * 2}s">${path("M0 0q7 -7 13 0q-6 7 -13 0z", ["#e3b04b", "#d9793f", "#a9c46c"][i % 3])}</g></g>`);
  } else if (theme === 1) {
    // ---- WORLD 1: 赤砂谷 (Bright sunlit desert golden hour + terracotta dunes + gently bobbing balloon) ----
    const sunX = Math.round(548 + (p - 0.5) * 80);
    const sunY = Math.round(70 + Math.abs(p - 0.5) * 28);
    art += `<g>${`<g class="halo">${circle(sunX, sunY, 78, "#fff9dc", 'opacity=".2"')}</g>` + circle(sunX, sunY, 52, "#fff9dc", 'opacity=".22"') + circle(sunX, sunY, 35, "#fffbe6")}</g>`;
    art += '<g class="clouds" opacity=".48">' + path("M348 56q11 -7 38 -6q23 -15 52 1l32 5Z M615 88q30 -5 54 -5q14 -13 45 0l49 5Z", "#fff8dc") + "</g>";
    art += flock(62, shade);
    art += path("M0 96L382 122L434 102L504 140L645 94L674 101L800 68V280H0Z", "#f0a45c");
    art += path("M605 158L650 119L664 54L674 52L679 34H717L738 109L799 87V229Z", "#d47044") + path("M679 34L702 35L691 51L678 54L672 124L646 131L664 54L674 52Z", "#f9bd78");
    art += path("M0 106Q223 74 438 152Q573 186 800 102V280H0Z", "#f4b967");
    art += path("M0 136Q284 100 432 150Q622 240 800 124V280H0Z", "#df8444");
    art += path("M0 170Q218 64 443 172T800 168V280H0Z", "#ba5631");
    art += path("M800 140Q658 143 521 212Q416 246 248 236L333 280H800Z", "#ffc982") + path("M800 140Q593 172 556 280H800Z", "#e07b3c");
    art += path("M800 208Q656 184 486 261L423 280H800Z", "#9d4428");
    const cactus = (x, y, k) => group(x, y, k, line("M0 0V-78 M0 -26Q-24 -26 -24 -39V-53 M0 -43Q19 -43 19 -54V-66", "#733622", 10));
    art += cactus(710, 232, 1.18) + cactus(744, 233, 0.54) + cactus(386, 208, 0.68) + path("M0 174Q314 120 498 280H0ZM800 212Q680 209 580 280H800Z", "#7d3820");
    // Wind-blown sand and a rolling tumbleweed
    art += repeat(12, (i) => `<g transform="translate(0 ${168 + ((i * 37) % 96)})"><g class="gust" style="animation-delay:-${(i * 1.3).toFixed(1)}s;animation-duration:${7 + (i % 5)}s">${line("M0 0h" + (24 + ((i * 13) % 40)), "#ffe7b8aa", 1.5)}</g></g>`);
    art += `<g transform="translate(0 236)"><g class="roll"><g class="spin fast">${circle(0, 0, 9, "none", 'stroke="#6f3a1c" stroke-width="1.6"') + line("M-8 -3q8 9 16 2M-6 6q5 -13 13 -10M-2 -9q-4 9 3 17", "#8a4c26", 1.4)}</g></g></g>`;
    // A second balloon far away
    art += group(640, 58, 0.34, `<g class="float">${path("M0 32C-72 -41 72 -41 0 32", "#8f4aa0") + path("M0 32C-32 -38 32 -38 0 32", "#ffd99a") + path("M-6 36H6L4.5 45H-4.5Z", "#6b2b18")}</g>`);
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
    art += `<g>${`<g class="halo">${circle(571, 74, 74, "#fff5d7", 'opacity=".15"')}</g>` + circle(571, 74, 51, "#fff5d7", 'opacity=".16"') + circle(571, 74, 35, "#fff5d7")}</g>`;
    art += repeat(76, () => circle((rnd() * 800).toFixed(1), (rnd() * 124).toFixed(1), (rnd() * 1.3 + 0.3).toFixed(1), "#fffddd", `class="mote" style="animation-delay:-${(rnd() * 8).toFixed(1)}s"`));
    art += [[300, 18, 0], [470, 8, 5], [690, 26, 9]].map(([x, y, d]) => `<g transform="translate(${x} ${y}) rotate(24)"><g class="meteor" style="animation-delay:${d}s">${line("M0 0h46", "#fffbe0", 1.8) + circle(46, 0, 1.8, "#fff")}</g></g>`).join("");
    art += path("M0 115L300 95L460 148L535 134L641 150L735 98L800 124V280H0Z", "#3e5377");
    art += path("M0 152H800V280H0Z", url("sea"));
    art += '<g class="ripple">' + repeat(50, () => { const y = rnd() * 106; return line("M" + (569 + (rnd() - 0.5) * (y + 14) - 20).toFixed(0) + " " + (153 + y).toFixed(0) + "h" + (4 + rnd() * 32).toFixed(0), "#ffeab577", 1.7); }) + "</g>";
    art += repeat(24, () => line("M" + (200 + rnd() * 600).toFixed(0) + " " + (157 + rnd() * 102).toFixed(0) + "h" + (rnd() * 48 + 5).toFixed(0), "#9ecbd444", 1.8));
    art += path("M800 103L713 139L670 146L627 180L800 201Z", "#263b5c");
    const beamOp = paused ? 0.1 : 0.34;
    art += group(
      675, 84, 1,
      `<g class="${paused ? "" : "sweep"}">${path("M0 0L-310 6L-308 -42Z", `rgba(255,241,188,${beamOp})`)}</g>` +
        path("M-7 7H7L16 82H-16Z", "#ffebcb") +
        path("M0 7H7L16 82H3Z", "#c3b7ab") +
        path("M-9 25H9L11 41H-11Z M-13 58H13L15 72H-15Z", "#ce5f52") +
        path("M-12 7H12V11H-12ZM-12 -5L0 -16L12 -5Z", "#172742") +
        path("M-7 -5H7V7H-7Z", paused ? "#8ea0b5" : "#ffdf91") +
        circle(0, 0, 20, "#ffe8ab44")
    );
    art += path("M800 139L740 154L705 143L664 158L619 194L570 210L800 228ZM0 87L320 151L426 160L492 192L0 280Z", "#152743");
    art += path("M0 140L346 176L464 259L527 280H0ZM800 173L706 199L637 252L529 280H800Z", "#101c35");
    art += `<g class="wave">${line("M-80 214" + repeat(12, () => "q20 -6 40 0t40 0"), "#9ecbd4", 1.6)}</g><g class="wave w2" opacity=".6">${line("M-80 236" + repeat(12, () => "q20 -7 40 0t40 0"), "#9ecbd4", 1.8)}</g>`;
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
    art += repeat(13, (i) => { const x = 465 + i * 18, h = 15 + rnd() * 41; return path("M" + x + " 180v-" + h.toFixed(0) + "h18v" + h.toFixed(0) + "Z", "#3e1f18") + line("M" + (x + 6) + " " + (189 - h).toFixed(0) + "v5", "#f5be6b", 3.5).replace("<path", `<path class="winlight" style="animation-delay:-${(i * 1.7).toFixed(1)}s"`); });
    art += path("M537 0H545V180H537ZM617 0H625V180H617ZM465 98H697V105H465Z M444 175H715V187H444Z", "#351b13");
    art += path("M0 188H800V280H0Z", url("table")) + line("M288 190H800", "#c98b4e", 2.5);
    art += group(425, 0, 1, '<g class="lamp">' + path("M-44 76H44L104 190H-104Z", "#ffd98c", `opacity="${paused ? 0.03 : 0.11}"`) + line("M0 0V51", "#1e110c", 4) + circle(0, 78, 17, "#ffd982") + path("M-46 76Q-34 43 0 43T46 76Z", "#22453b") + line("M-46 76H46", "#e0a254", 3.5) + "</g>");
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

  if (theme % 4 === 3) {
    art += repeat(16, (i) => circle(350 + ((i * 61) % 170), 88 + ((i * 29) % 96), 0.8 + (i % 3) * 0.5, "#ffe3a6", `class="mote" style="animation-delay:-${(i * 0.8).toFixed(1)}s"`));
    if (!paused && !resting) {
      art += [0, 1, 2].map((i) => `<g transform="translate(${470 + i * 22} 150)"><g class="notes" style="animation-delay:-${i * 2.4}s">${path(i % 2 ? "M0 0a4.500 3.500 0 1 1 -2 -3V-18l12 -3V-6a4.500 3.500 0 1 1 -2 -3V-15l-8 2z" : "M0 0a4.500 3.500 0 1 1 -2 -3V-18q9 2 7 10q-2 -4 -5 -4z", "#ffe0a0")}</g></g>`).join("");
    }
  }

  return `<svg viewBox="0 0 800 280" preserveAspectRatio="xMaxYMid slice" class="hero-svg" aria-hidden="true"><defs>${defs}</defs>${art}</svg>`;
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

