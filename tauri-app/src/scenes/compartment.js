import { crown, fir } from "./trees.js";

/** A lower berth on the night train, with the countryside passing beyond the glass. */
export function compartment(k, env) {
  const { id, phase, lamp: L, repeat: n, rnd, wrap: w, path: p, line: l, rect: r, oval: o, circle: c, grad: g, lit } = k;
  const night = phase === "night", day = phase === "day", dawn = phase === "dawn";
  const f = x => +x.toFixed(1), dim = a => `opacity="${a}"`;
  const wash = (...colors) => g(colors, { lit: true });
  const silk = (...colors) => g(colors, { across: true, lit: true });
  const metal = silk("#725037", "#d69b58", "#ffe2a1", "#ae7142", "#604135");
  const walnut = wash("#52332b", "#a56944", "#78432e", "#362523");
  const shadow = (x, y, b, h) => o(x, y, b, h, "#231a21", dim(.47));
  const use = (key, x, y, s = 1) => w(x, y, `<use href="#${id}${key}"/>`, s);
  const def = (key, a) => `<g id="${id}${key}">${a}</g>`;
  const pass = (key, a) => `<g class="rail-${key}">${def(key, a)}<use href="#${id}${key}" x="800"/></g>`;
  const clip = (key, a) => `<clipPath id="${id}${key}">${a}</clipPath>`;
  const inside = (key, a) => `<g clip-path="url(#${id}${key})">${a}</g>`;
  const dots = (count, x, y, dx, dy) => n(count, i => `M${x + i * dx} ${y + i * dy}h.1`);
  const gold = "#e1b16c", bark = "#514037";

  // Shared trees, hedges and farm buildings.
  const tree = shadow(3, 0, 12, 1.6) + crown(k, 7, -21, 10, 9, "#416c51", 1) +
    p("M-4 0Q0-6-2-19L-10-27-1-22 1-32 2-16 10-23 2-12 2-3 6 0Z", bark) +
    l("M-1-2L0-16M-1-12L-7-19", "#ac8151", .9) +
    crown(k, -7, -22, 10, 8, "#658847", 2) + crown(k, 0, -29, 12, 9, "#7a9956", 3);

  const tiles = g(["#926256", "#523f40"]), glass = wash("#b97039", "#ffdc8a", "#e59c47");
  const farm = shadow(4, 0, 29, 2.2) +
    p("M-22 0V-16L-14-27H14V0Z", "#e2c697") +
    p("M12 0V-16L18-26 25-15V-2Z", "#aa8166") +
    r(-18, -30, 4, 11, bark) + r(-19, -31, 6, 2, "#aa775c") +
    p("M-26-15L-17-27H19L12-15Z", tiles) +
    l(n(12, i => `M${-16 + 3 * i}-26l-7 10`), "#c58a67", .65) +
    l("M-26-15H12L19-27 27-15M-17-27H19M-22-1H12L25-3", "#493a36", 2) +
    (night ? l("M-17-27H19L26-16M-26-15H11", wash("#a9c8de", "#7498ad"), 1.25) : "") +
    r(-7, -12, 7, 12, bark) + l("M-5-10v9M-3-10v9", "#956440", .8) +
    [-19, 3, 16].map((x, i) => w(x, -12,
      r(-1, -1, 9, 10, "#493832") + r(0, 0, 7, 8, "#486066") +
      (i === 2 ? "" : lit(3, 4, 13, "#ffbc58", L * .5) + r(0, 0, 7, 8, glass, dim(L))) +
      l("M2 0V8M5 0V8M0 3H7M-1 9H8", bark, .8))).join("");

  const pane = r(277, 21, 498, 190, "#ffffff", 'rx="23"');
  let defs = clip("pane", pane) + def("oak", tree) +
    def("fir", shadow(2, 0, 9, 2) + fir(k, 0, 0, 40, "#396453", false)) +
    def("hedge", crown(k, 0, 0, 13, 7, "#517445", 5)) + def("farm", farm);

  // Open sky. Leave a clear circle around the moon.
  let sky = night
    ? r(0, 0, 800, 212, g(["#0e1935", "#243e65", "#627999"], { lit: true, box: [0, 0, 0, 134] }))
    : k.sky(130);
  if (night) {
    sky += n(63, () => {
      const x = rnd(309, 744), y = rnd(25, 105);
      return Math.hypot(x - 565, y - 58) < 26 ? "" :
        `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rnd(.35, 1.1))}" fill="#fff8db" opacity="${f(rnd(.4, .9))}"/>`;
    }) + k.moon(565, 58, 17, env.x.moon);
  } else {
    const cloud = p("M0 0Q7-9 21-6Q33-23 50-14Q69-17 75-6Q91-7 99 0Z", "#fffaf0", dim(.64)) +
      l("M19 4H63M70 4H82", "#ffffee", 1, dim(.55));
    sky += lit(565, 100, 114, dawn ? "#ffdfae" : "#ffac57", day ? .08 : .48) +
      k.sun(565, day ? 56 : 87, 15) +
      w(351, 62, cloud) + w(464, 77, cloud, .55) + w(622, 61, cloud, .83);
  }

  // Distant ridges, wooded valleys and the odd patch of cultivated hillside.
  const haze = (y, a) => r(-1, y, 802, 33, g([[k.haze, 0], [k.haze, a], [k.haze, 0]], { lit: true }));
  const edge = wash("#b3cee0", "#8eb6c6");
  const slopes = [[141, 88], [389, 88], [662, 84]].map(([x, y]) => w(x, y,
    p("M-77 20Q-38 13-8 0Q2-5 29 4L7 4Q-7 12-32 14Z", night ? edge : "#f5e4b3", dim(.19)) +
    p("M-14 25Q14 3 27 5Q49 14 76 22Q33 14 22 18Z", "#3c636c", dim(.28)) +
    l("M-52 20Q-26 15-9 9M-35 20L-12 14M30 11L54 20", night ? edge : "#dbe0b4", 1, dim(.39)) +
    p(n(34, j => `M${-55 + j * 3} ${f(21 - 5 * Math.sin(j * .16) + Math.cos(j * .7))}q1-${3 + j % 4} 3-2l2 4Z`),
      "#40665c", dim(.46)) +
    p("M-40 22L-8 17 1 19-31 24ZM7 17L24 14 44 20 20 19Z", "#cfcc82", dim(.29))
  )).join("");

  let far = p("M-1 103H9C77 103 96 59 184 86S258 111 338 88S420 71 490 92S576 103 637 80S723 103 791 103H801V215H-1Z",
    g(["#77949e", "#d3ddc6"])) +
    slopes + haze(88, dawn ? .72 : .32) +
    p("M-1 119H9C87 119 132 86 222 108S314 126 393 108S503 119 563 117S711 94 752 111Q772 119 791 119H801V215H-1Z",
      g(["#648981", "#a1b399"])) +
    haze(105, dawn ? .69 : .28);

  // A village gathered around its water tower.
  far += n(36, i => use("hedge", 13 + i * 22, 129 + Math.sin(i * .72) * 4, .83)) +
    w(530, 129,
      l("M-7 0L-5-21H5L7 0M-6-2L6-16M6-2L-6-16", bark, 1.5) +
      r(-8, -28, 16, 13, g(["#b37d60", "#785449"])) +
      p("M-11-28L0-35 11-28Z", "#48565b") +
      l("M-8-25H8M-8-17H8M-10-15H10", "#414b4c", 1.3) +
      l("M-5-26V-19", "#dcb783", 1.4));

  far += [[77, 132], [105, 128], [129, 132], [443, 130], [464, 127], [489, 132],
    [508, 130], [554, 130], [579, 128], [601, 132]]
    .map(([x, y], i) => use("farm", x, y, .34 + i % 3 * .05)).join("") +
    p("M-1 137H12Q117 137 190 128T365 136T566 132C675 125 745 137 788 137H801V215H-1Z", "#728e61");

  // Ploughed terraces and the lane to the station.
  let mid = p("M-1 151H8C77 151 132 130 208 139S335 128 410 141S566 134 646 141Q720 151 792 151H801V216H-1Z",
    night ? wash("#355865", "#244b50") : g(["#b7be75", "#688d52"])) +
    p("M-1 173H8Q145 173 213 153T436 167T665 160Q722 173 792 173H801V216H-1Z",
      night ? wash("#25494e", "#183b41") : "#699356") +
    p("M26 166Q176 132 260 145L119 174ZM620 173L718 152 784 155 699 182Z", "#c5af65") +
    l(n(16, i => `M${44 + i * 5} 166L${160 + i * 6} 145M${626 + i * 5} 174L${718 + i * 4} 155`),
      "#826f42", .8, dim(.6)) +
    l(n(10, i => `M${220 + i * 21} 193Q${262 + i * 16} 167 ${300 + i * 9} 144`), "#a7b85e", 2) +
    p("M150 145C268 157 94 166 207 182Q267 189 246 212H192C242 183 122 192 151 165Q187 151 150 145Z", "#d6bf8b") +
    l("M155 146C245 158 99 168 204 184Q247 190 224 209", "#ab9067", 1.2);

  mid += n(15, i => use("hedge", 23 + i * 11, 151 - i * .36, .55)) +
    n(10, i => use("hedge", 668 + i * 12, 168 + i * .5, .55));

  mid += [22, 46, 64, 199, 216, 231, 352, 371, 392, 623, 642, 707, 730, 754, 778]
    .map((x, i) => use(i % 3 ? "oak" : "fir", x, 151 + i % 4 * 2, .57 + (i * 7 % 5) * .13)).join("") +
    use("farm", 94, 157, .88) + use("farm", 145, 153, .62) +
    use("farm", 355, 160, .76) + use("farm", 678, 158, .96);

  const fence = l("M0-8H70M0-4H70" + n(11, i => `M${7 * i} 0v-11`), "#725d40", 1.5) +
    l("M0-9H70", "#ddc18b", .8);
  mid += w(67, 166, fence) + w(643, 169, fence) +
    n(3, i => w(40 + i * 25, 182 - i % 2 * 7, shadow(2, 0, 13, 2) +
      p("M-11 0Q-13-11-2-18L0-23 2-18Q12-10 11 0Z", g(["#d4ae50", "#98713b"])) +
      l("M-8-3Q-8-10-2-15M-4-2L0-14M1-2L2-11M-10-6H10", "#f4d982", .9)));

  // Sheep in the pasture and an orchard along the farm boundary.
  const sheep = shadow(0, 0, 7, 1.5) + l("M-4 0v-4M3 0v-4", bark, 1.3) +
    p("M-6-4Q-8-8-4-8Q-2-11 1-9Q6-10 6-5Q5-1 0-2Q-6-1-6-4Z", "#ede0be") +
    p("M4-7l5-1-1 5-3 1Z", bark);
  mid += w(368, 179, sheep) + w(387, 174, sheep, .8) + w(398, 182, sheep, .68) +
    n(5, i => use("oak", 722 + 14 * i, 177 + i * 2, .46 + i * .025));

  // Stone platform, steps and the timber shelter at the little halt.
  mid += p("M166 171Q209 180 246 170L255 181Q207 187 183 180Z", "#ceba8f") +
    w(243, 177,
      shadow(41, 11, 54, 3) + r(0, -4, 86, 14, g(["#675947", "#ab9980"])) +
      l(n(3, i => `M0 ${i * 4}h86` + n(7, j => `M${j * 12 + 3 + i % 2 * 5} ${i * 4}v-4`)),
        "#534c41", .7) +
      n(4, i => r(-12 + i * 3, 6 - i * 4, 15, 4, g(["#dfcb9f", "#766452"]))) +
      l("M29-6V-36M75-6V-36M29-24L40-35M75-24L64-35", bark, 2.5) +
      p("M22-34L31-43H74L82-34Z", tiles) +
      l(n(13, i => `M${32 + 3 * i}-42l-5 7`), "#c09d79", .8) +
      l("M22-34H82", bark, 2) +
      r(43, -32, 18, 7, "#30504b", 'rx="1"') + l("M46-29H58", "#d7c799", 1.2));

  mid += w(243, 177,
    r(0, -5, 86, 7, "#817665") + l("M0-6H86", "#d8c9a2", 3) +
    l("M13-6V-45Q13-51 21-51H27V-47M11-8H16M38-6V-21M65-6V-21", bark, 2.4) +
    l("M35-13H69M35-17H69M35-21H69", "#a16b42", 2.5) +
    l("M35-14H69", "#e3b579", .9) +
    p("M20-44L27-50 34-44 31-36H23Z", "#48443a") +
    lit(27, -41, 20, "#ffc067", L * .68) +
    r(23, -44, 8, 7, glass, 'rx="1"') + l("M27-44V-37", bark, .9));

  // Two iron spans on stone footings.
  const river = "M467 145Q509 149 448 169L399 214H636Q566 181 594 163Q617 146 467 145Z";
  defs += clip("river", p(river, "#ffffff"));
  const truss = "M433 159L454 140H496L517 159 538 140H580L601 159ZM454 140V159L475 140V159L496 140V159M538 140V159L559 140V159L580 140V159";
  const span = l(truss, "#344850", 2.5, 'stroke-linejoin="round"') +
    l("M430 160H604", "#344348", 4) +
    l("M433 157H601M454 139H496M538 139H580", "#b1916f", 1) +
    l(dots(9, 433, 159, 21, 0) + dots(3, 454, 141, 21, 0) + dots(3, 538, 141, 21, 0), "#d5ba8a", 1.5);
  const pier = p("M-7 0H7L10 21H-10Z", g(["#695e56", "#b7ab91"])) +
    p("M3 0H7L10 21H5Z", "#655f57") +
    l(n(5, i => `M-7 ${3 + i * 4}h15m-9 0v-3`), "#5c5952", .7) +
    l("M-9 1H9M-11 20H11", "#625d54", 3) + l("M-9 0H9", "#d9c6a5", 1);

  // Reflections broken by the current, and a skiff tied in the reeds.
  mid += p(river, g(["#c0d3c7", "#80a5a1", "#4b878c"])) +
    inside("river",
      (night ? w(542, 179, lit(0, 0, 40, "#96cff1", .4), [1, .75]) +
        l(n(21, i => `M${f(535 + 7 * Math.sin(i * 5))} ${161 + 2 * i}h${5 + i % 10}`), edge, 1.15, dim(.72)) : "") +
      k.mirror(span, 170, .28, .68) + k.mirror(w(517, 162, pier), 183, .36, .72) +
      l(n(55, i => `M${f(rnd(417, 599))} ${f(rnd(165, 205))}h${i % 13 + 4}`), "#dce7d0", 1, dim(.55)) +
      l("M420 173H596M433 180H575M458 187H601", "#72999a", 2, dim(.55))) +
    w(517, 162, pier) + w(443, 162, pier, .62) + w(588, 162, pier, .62) + span +
    w(562, 189, shadow(0, 3, 17, 2) +
      p("M-17-5Q0 0 17-6L12 1Q0 5-12 1Z", "#814936") +
      l("M-17-5Q0 0 17-6", "#e4bd78", 1.4) +
      l("M-7-8L10 4M14-4L29-11", bark, 1.3)) +
    l(n(19, i => `M${584 + i * 2} ${184 + i}l${i % 5 - 2}-${5 + i % 7}`), "#567341", 1.5);

  // Telegraph wires meet the next tile at the bottom of their sag.
  const iron = "#324042";
  let near = n(2, i => w(0, i * 6,
    l("M-1 114H0Q100 114 200 91Q400 137 600 91Q700 114 800 114H801", iron, 1.1))) +
    n(2, i => w(200 + i * 400, 0,
      p("M-4 216L-2 85H2L4 216Z", g(["#78624b", "#393a34"], { across: true })) +
      l("M-1 98Q1 129-1 166T0 210M2 119V152", "#392f30", .8) +
      l("M-15 95H15M-15 101H15M-14 102L0 116 14 102", iron, 2.6) +
      n(4, j => w(j % 2 ? 11 : -11, j < 2 ? 91 : 97,
        r(-2, -2, 4, 5, "#8da299", 'rx="1"') + l("M-2 0H2", "#e7dbb5", 1))))) +
    w(710, 191,
      l("M0 10V-42", iron, 5) +
      l("M-12 12V-46H-6V12" + n(9, i => `M-12 ${-40 + i * 6}h6`), iron, 1.4) +
      r(-8, -60, 17, 32, iron, 'rx="8"') +
      n(2, i => w(0, -52 + i * 15,
        c(0, 0, 6, "#1d3030") + c(0, 0, 4, i ? "#45635d" : glass) +
        p("M-7-3Q0-12 7-3L4-4Q0-7-7-3Z", "#78817b"))) +
      lit(0, -52, 17, "#ff9851", L * .7)) +
    p("M-1 206H6Q39 198 76 205T151 204Q182 197 213 205T287 203Q320 210 365 201Q395 200 424 206T498 205Q513 201 539 207T596 203Q640 198 673 206T744 203Q769 201 794 206H801V218H-1Z", "#24493e") +
    p(n(98, i => `M${f(6 + i * 8.1)} 212l-4-${7 + i * 7 % 11} 5 7 3-${6 + i * 5 % 9} 1 14Z`), "#355d43") +
    [63, 206, 391, 513, 566, 665, 736].map((x, i) => w(x, 209,
      p("M0 1Q0-11-6-18Q0-14 1-6Q3-18 6-21L2-3Q4-10 9-12L3 1Z", "#617847") +
      p("M-10 1Q-9-4-5-4L0-2 2 1ZM4 1L7-2 11-1 12 1Z", "#747762") +
      l("M-8-2l3-1 3 1M7-1h2", "#aca688", .8), .5 + i * 3 % 5 * .12)).join("");

  // A weathered milestone and irregular thickets along the cutting.
  near += w(123, 208,
    p("M-7 0V-25Q0-35 7-25V0Z", g(["#cfc6aa", "#867e6d"])) +
    l("M-5-22H5M-4-18H4M0-11V-5", bark, 2)) +
    [43, 166, 296, 362, 478, 636, 752].map((x, i) => w(x, 206,
      crown(k, -11, -5, 17, 10, "#375f4a", x) +
      crown(k, 5, -12, 17, 13, "#507846", x + 1) +
      crown(k, 18, -4, 13, 9, "#658541", x + 2) +
      crown(k, -1, -3, 14, 8, "#436742", x + 3),
      [.7 + i % 3 * .2, .7 + i % 4 * .17])).join("");

  // Each spray fans out from one root.
  const bloom = kind => {
    const ink = night ? "#92b1c7" : ["#f2e4bc", "#df8055", "#91a6dc", "#c9b071"][kind];
    if (kind === 3) return l("M0 0l-2-5m1 3l-2-1m2 0v-2M0 0l1-2", ink, .85);
    return p([
      "M0-1Q2-4 1 0Q4-1 1 1Q2 4 0 1Q-3 3-1 0Q-4-2 0-1Z",
      "M0 1Q-2 1-2-2L0-1Q3-3 2 0Z",
      "M0 1L-2-1-1-1-1-3 0-2 1-3 1-1 2-2 2 0Z"
    ][kind], ink) + c(0, 0, .65, night ? "#7898ae" : "#c58741");
  };
  const spray = (x, kind, count, height) => w(x, 209,
    p("M0 0Q-6-4-5-8L0-2Q2-8 6-9L1 0Z", "#617d47") +
    n(count, j => {
      const dx = f((j - (count - 1) / 2) * 4 + rnd(-1, 1));
      const h = f(height + rnd(-4, 4) - Math.abs(dx) * .4);
      return l(`M0 0Q${f(dx * .25)} -${f(h * .75)} ${dx} -${h}`, "#78904e", .8) +
        w(dx, -h, bloom(kind));
    }));
  near += `<g opacity="${night ? .38 : 1}">` +
    [[81, 0, 4, 15], [95, 2, 2, 11], [240, 3, 3, 18], [256, 1, 2, 14],
      [325, 2, 4, 16], [417, 1, 3, 16], [431, 0, 2, 11], [597, 3, 4, 19],
      [612, 0, 3, 14], [687, 2, 3, 12], [776, 1, 3, 16]]
      .map(args => spray(...args)).join("") + "</g>";

  const view = sky + pass("far", far) + (dawn ? k.mist(131, 40, .6) : "") +
    pass("mid", mid) + pass("near", near) +
    (night ? lit(565, 114, 155, "#90beef", .13) : "") +
    p("M410 20H436L337 211H311ZM446 20H454L355 211H347Z", "#ffffff", dim(.052)) +
    l("M459 36l-37 72M694 63l-19 39M703 56l-27 52", "#ffffff", 1, dim(.16));

  // Interior strokes share the light of the fabrics and fittings.
  const pen = (d, color, width = 1, attr = "") =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${attr}/>`;
  const solid = color => day ? color : wash(color, color);

  // Recessed panels behind the luggage rack.
  let room = r(0, 0, 800, 280, wash("#182d2c", "#30483d", "#402f29")) +
    n(5, i => w(3 + i * 51, 0,
      r(0, 22, 48, 215, silk("#24322e", "#483d32", "#29372f"), 'rx="4"') +
      pen("M3 213V31Q3 27 7 27H42V211", "#74503a", 1.5) +
      pen(n(7, j => `M${5 + j * 6} 33q-3 43 0 76t0 95`), "#927057", .65, dim(.46)))) +
    r(0, 147, 261, 11, walnut) + pen("M0 150H261", gold, 1);

  // A leather case, saddle stitching and brass buckles.
  room += w(43, 48,
    r(0, 0, 126, 57, silk("#553528", "#915739", "#60392e"), 'rx="9"') +
    pen("M48 0V-5Q48-11 55-11H72Q79-11 79-5V0M1 17H125", "#342523", 4) +
    pen("M4 15H122M5 51H121", "#d29a67", 1, 'stroke-dasharray="2 2"') +
    n(2, i => w(21 + 83 * i, 0,
      r(-5, 0, 10, 57, "#482921") + r(-6, 14, 12, 10, metal, 'rx="2"') +
      r(-4, 16, 8, 6, bark) + pen("M0 12V20", gold, 1.4))) +
    p("M0 12Q12 12 12 0H6Q0 0 0 7ZM126 12Q114 12 114 0H120Q126 0 126 7ZM0 45Q12 45 12 57H0ZM126 45Q114 45 114 57H126Z", metal) +
    r(55, 13, 16, 12, metal, 'rx="3"') + c(63, 19, 2, bark)) +
    pen(n(12, i => `M${26 + i * 12} 76l24 33M${50 + i * 12} 76l-24 33`), "#b89a74", 1.1) +
    pen("M23 75Q104 84 185 75M19 109H191", metal, 4);

  // The long end of the scarf hangs behind the shorter one.
  room += w(214, 62,
    c(0, 0, 7, metal) + pen("M0 0V14Q13 22 13 9", gold, 3) +
    p("M-6 15C-5 45-19 70-26 100L-9 105Q7 66 10 19Z", wash("#733639", "#b05a46", "#954437")) +
    p("M-3 22Q-3 51-23 100L-17 102Q-1 60 2 31Z", solid("#c47155")) +
    p("M7 23Q3 62-14 103L-9 105Q7 62 10 25Z", solid("#753739")) +
    pen("M-23 90l17 5M-24 94l16 5" +
      n(9, i => `M${-25 + i * 2} ${100 + i * .6}l-2 6`), "#d29d6c", 1.3) +
    p("M-6 16Q-6 47 4 79L23 75Q13 45 13 13Z", wash("#753535", "#bc644c", "#a95442")) +
    p("M-4 24Q-3 55 4 79L9 78Q0 49 2 25Z", solid("#843d38")) +
    p("M6 22Q4 49 14 77L19 76Q9 47 10 21Z", solid("#ce7657")) +
    pen("M2 69l18-4M3 73l18-4" +
      n(10, i => `M${4 + i * 2} ${79 - i * .44}l1 6`), "#dfab75", 1.3) +
    p("M-9 13Q-6 5 5 7Q17 8 16 17C12 33-16 37-9 13ZM-4 14Q0 21 10 13Q4 8-4 14Z",
      wash("#c27356", "#984838", "#602c30"), 'fill-rule="evenodd"') +
    pen("M-7 16Q-1 26 13 15M-7 22Q0 29 11 21", "#d88d65", 1.3)) +
    w(125, 128,
      r(-22, -10, 44, 20, metal, 'rx="8"') + r(-20, -8, 40, 16, "#193c39", 'rx="7"') +
      c(-15, 0, 1.6, metal) + c(15, 0, 1.6, metal) +
      p("M-9 0L-3-2 0-6 3-2 9 0 3 2 0 6-3 2Z", metal));

  // A feathered shadow keeps the lettering area quiet.
  defs += `<radialGradient id="${id}shade">` +
    '<stop offset=".59" stop-color="#132625" stop-opacity=".57"/>' +
    '<stop offset="1" stop-color="#142926" stop-opacity="0"/></radialGradient>';

  // Upper berth, safety rail and ladder.
  room += r(0, 0, 257, 20, walnut) + pen("M0 5H250M0 17H250", gold, 1.5) +
    pen("M0 2H206Q216 2 216 16M58 2V16M138 2V16", metal, 4) +
    w(6, 15,
      pen("M0 0V225M30 0V225", metal, 5) +
      pen(n(4, i => `M0 ${16 + 31 * i}h30`), "#756145", 5) +
      pen("M0 140h30M0 171h30M0 202h30", metal, 5) +
      pen("M-1 0V220M29 0V220", gold, 1)) +
    r(0, 0, 258, 192, `url(#${id}shade)`) +
    r(249, 0, 15, 280, silk("#352721", "#805238", "#412b25"));

  // Mattress, tucked sheet and a hollow in the pillow.
  room += r(0, 238, 253, 42, walnut) +
    r(-8, 218, 260, 45, wash("#c2b698", "#887b6b", "#514840"), 'rx="11"') +
    pen("M0 257H241Q249 257 250 249", "#d0b695", 1.5) +
    p("M0 214Q85 208 179 214H239Q256 215 250 241Q207 246 172 239T0 238Z",
      wash("#e1dbc0", "#a6afa2", "#738580")) +
    pen("M158 236Q203 244 247 237M215 236l21-6M235 236l9-5", "#eae2c5", 1.3) +
    shadow(184, 223, 64, 7);

  room += w(184, 201,
    p("M-60 4C-61-18-49-25-28-22Q-4-16 23-21C49-26 62-14 60 5Q60 23 40 24Q6 28-38 24Q-59 22-60 4Z",
      wash("#efe2bf", "#d8caaa", "#ae9f86", "#736f63")) +
    p("M-35-14Q-7-1 32-15Q5 5-35-14Z", wash(["#927e64", .38], ["#baa382", 0])) +
    pen("M-58 4C-52 23-28 15-4 19S51 21 58 6", "#847968", 2.6) +
    pen("M-58 3C-52 22-28 14-4 18S51 20 58 5", "#f4e7c7", 1.3) +
    pen("M-53-12q8 7 19 7M-56 10l12-3M52-12q-7 6-15 7M55 10l-14-6M-15-12q13 6 26 1",
      "#a69980", 1.3) +
    pen("M-49-14l11 6M45-15l-9 7M-53 12l12-3", "#fff1d0", 1.1));

  // The same curved selvedge gives each fold its woven stripes.
  const hem = "M-6 0C32-4 66 4 103 1S155-4 176 2";
  const wool = wash("#899887", "#58746a", "#304948");
  room += n(3, i => w(0, 244 - i * 16,
    p(hem + "Q188 9 176 16C135 10 111 21 72 16S19 14-6 16Z", wool) +
    w(0, 4, pen(hem, "#c09966", 2)) + w(0, 7, pen(hem, "#dfc899", .9)) +
    w(0, 11, pen(hem, "#263f40", 2.2)) + w(0, 14, pen(hem, "#172d32", 1.6)) +
    pen("M171 3q12 6 1 10", "#a4ad91", 1.3))) +
    p("M-6 213Q40 202 107 205Q158 202 176 214Q151 208 103 213T-6 213Z", solid("#819580")) +
    pen("M-4 212Q48 204 97 209T169 211", "#b6b89a", 1.5) +
    pen(n(15, i => `M${177 + 3 * Math.sin(i * .4)} ${215 + i * 2.9}q4 4 ${6 + i % 3} 9`),
      "#c8b78e", 1.45) +
    pen("M0 265H251", "#311f20", 5) + pen("M0 264H251", gold, 1.4);

  // A small caged berth lamp.
  room += w(66, 181,
    lit(0, 0, 46, "#ff953f", .08 + .32 * L) +
    c(0, 0, 18, metal) + c(0, 0, 15, "#584332") +
    c(0, 0, 13, wash("#d38a41", "#b7622b")) +
    lit(0, 0, 17, "#ffbc62", .65 + .17 * L) +
    lit(0, 0, 12, "#fff1c4", .84 + .15 * L) +
    pen("M-13-3H13M-12 5H12M0-13V13", metal, 1.7));

  // Ribbed green glass, also seen faintly in the window.
  const shade = "M-41 0Q-39-29-17-32H17Q39-29 41 0Z";
  const hood = p(shade, wash("#174b43", "#348365", "#72aa68", "#32634b")) +
    pen(n(7, i => `M${(i - 3) * 6}-30Q${(i - 3) * 12}-22 ${(i - 3) * 12} 0`), "#b5d897", 1, dim(.51)) +
    pen("M-32-16Q-27-27-15-27H5", "#d8ebac", 2, dim(.75)) +
    o(0, 0, 42, 6, metal) + o(0, 0, 40, 5, walnut) +
    o(0, .5, 38, 3.8, wash("#b86631", "#ffcf86")) +
    pen("M-38-2Q-16-7 17-5", "#d8b077", .9);

  // Moulded hardwood, a narrow upper sash and its catch.
  room += r(266, 10, 520, 212, walnut, 'rx="33"') +
    r(271, 15, 510, 202, metal, 'rx="28"') +
    r(274, 18, 504, 196, "#312721", 'rx="25"') +
    inside("pane", view +
      `<g opacity="${.05 * L}">${w(451, 134, lit(0, 0, 39, "#ff9844") + hood + pen("M0 4V93", metal, 5), .82)}</g>` +
      r(277, 31, 498, 5, walnut) + pen("M277 35H775", gold, 1)) +
    w(526, 33,
      r(-16, -5, 32, 10, metal, 'rx="4"') +
      c(-11, 0, 2, bark) + c(11, 0, 2, bark) + pen("M0 0l14-8", metal, 4));

  // Heavy gathered cloth with a woven selvedge and tassels.
  const drape = "M0 8H81Q74 79 31 128Q45 157 53 209Q22 215 0 208Z";
  const curtain = p(drape, silk("#223d39", "#486758", "#243f3c")) +
    n(5, i => p(`M${i * 15} 10h12Q${i * 13 + 12} 74 ${6 + i * 6} 127L${i * 10 + 10} 209l-8 1L${i * 6} 127Q${i * 13} 76 ${i * 15} 10Z`,
      silk("#233c39", "#608070", "#36594e"))) +
    pen("M77 11Q70 78 28 128Q42 167 49 207", "#af9464", 4) +
    pen("M77 11Q70 78 28 128Q42 167 49 207", "#e2c88f", 1.5, 'stroke-dasharray="2 3"') +
    p("M0 118L34 125V134L0 128Z", metal) +
    pen("M29 131Q44 136 40 151", gold, 2) +
    p("M40 149Q34 154 34 171H46Q46 154 40 149Z", metal) + c(40, 151, 4, metal);
  room += w(263, 0, curtain) + w(789, 0, curtain, [-1, 1]) +
    r(260, 5, 532, 6, metal, 'rx="3"') + n(2, i => c(260 + i * 532, 8, 5, metal));

  // Polished planks with quiet joints and a bevel along the front edge.
  defs += clip("table", r(260, 213, 540, 56, "#ffffff"));
  room += r(260, 213, 540, 67, wash("#56382e", "#98603f", "#75442f")) +
    inside("table", n(8, i => w(288 + i * 71, 213,
      p(`M0 0h71l${(i - 2) * 13} 58h-84Z`, i % 2 ? "#eac49a" : "#3b2723", dim(.075)) +
      pen(`M0 0l${(i - 3) * 13} 58`, "#462820", 1, dim(.44)) +
      pen(n(6, j => `M${j * 10 + 2} 0q${(i - 3) * 5 + j % 3} 26 ${(i - 3) * 13} 58`),
        i % 2 ? "#d29360" : "#492a21", .7, dim(.26))))) +
    n(4, i => w(306 + i * 144, 230 + i % 3 * 14,
      pen("M-9 0Q0-5 9 0Q0 5-9 0ZM-4 0H4", "#53352b", 1))) +
    r(260, 269, 540, 11, walnut) + pen("M260 269H800", "#d5945a", 2);

  // Window light and the quieter ends of the table.
  const pool = (x, y, rx, ry, color, alpha) => w(x, y, lit(0, 0, 1, color, alpha), [rx, ry]);
  const umber = "#25151a";
  if (!night) room += pool(513, 243, 264, 30, "#ffebb6", day ? .27 : .13) +
    pool(192, 229, 122, 48, "#ffdea0", day ? .28 : .12);
  room += r(260, 213, 540, 67, silk([umber, .38], [umber, 0], [umber, .16], [umber, .46]), dim(.3 + .7 * L)) +
    r(260, 213, 540, 56, wash([umber, 0], [umber, 0], [umber, .22]), dim(L));

  // The foot of the bedding falls into shade: the time that has passed is written over it.
  room += r(0, 236, 254, 32, wash(["#1d1718", 0], ["#1d1718", .55], ["#1d1718", .7]));

  // Linen, with a narrow woven border.
  const cloth = "M353 219Q398 217 442 219L520 217L547 255Q514 253 474 256T397 255Q371 254 336 258Z";
  defs += clip("linen", p(cloth, "#ffffff"));
  room += w(1, 1.6, p(cloth, umber, dim(.4))) +
    p(cloth, wash("#b69b7b", "#c3aa88", "#ad9275")) +
    inside("linen",
      pen(n(30, i => `M336 ${218 + i * 1.4}l212-2`), "#fff0cd", .36, dim(.14)) +
      pen(n(94, i => `M${350 + i * 2} 217l${f(i * .47 - 18)} 42`), "#664b37", .32, dim(.08)) +
      p("M361 258Q390 250 403 218Q396 245 380 258ZM461 218Q486 242 485 259L496 258Q485 234 461 218Z",
        silk(["#70503e", 0], ["#70503e", .15], ["#fff0cc", .12])) +
      pen("M360 219L344 252Q373 249 398 250T475 251Q516 248 545 250", "#855d4c", 1.4, dim(.62)) +
      pen("M355 221L340 255Q372 251 397 253T474 254Q515 251 544 253", "#f3dec0", .75, 'stroke-dasharray="1 2"') +
      r(471, 216, 77, 43, silk(["#56311f", 0], ["#56311f", .16], ["#56311f", .46]))) +
    pool(427, 236, 107, 26, "#ff9136", .76 * L) +
    pool(405, 236, 74, 21, "#ffcf72", .94 * L) +
    pool(401, 261, 7, 8, "#ffb058", .23 * L) +
    pool(400, 191, 46, 54, "#ffa342", .17 * L);

  // Turned brass and a knurled pull.
  const brass = silk("#68402d", "#ad6735", "#efbc73", "#b07a48", "#70402d", "#492c25");
  room += w(400, 152,
    pool(-5, 87, 45, 9, umber, .65) + shadow(0, 84, 31, 5) +
    o(0, 83, 31, 6, brass) + o(0, 81, 29, 5, walnut) +
    p("M-26 81Q-5 78-4 61V-32H4V61Q5 78 26 81Z", brass) +
    pen("M-2 9V54M-21 81Q-9 78-6 69", "#ffce87", .9, dim(.68)) +
    c(0, 59, 7, brass) + c(0, -33, 5, brass) +
    r(-6, 51, 12, 4, brass, 'rx="1"') +
    pen("M-5 52H5M-5 65H5", "#c99459", .8) +
    pen("M26 3V32", gold, 1.1) + r(23, 30, 6, 7, brass, 'rx="2"') +
    pen("M24 32v3M26 32v3M28 32v3", "#69432a", .7) +
    lit(0, 5, 36, "#ff8938", .26 * L) + hood +
    pool(0, 4, 36, 19, "#ffac50", .36 * L));

  // A cutting in a little celadon vase.
  room += w(328, 235,
    pool(-16, 4, 34, 6, umber, .58) + shadow(-1, 1, 12, 2.6) +
    p("M0-29Q-18-27-20-43Q-6-44 0-29ZM3-46Q1-62-12-65Q-12-53 3-46ZM4-40Q18-42 21-59Q9-58 4-40Z",
      silk("#263f37", "#516a42")) +
    pen("M0-15Q-3-46 12-69M0-24L-13-53M1-40L19-52", "#60764a", 1.5) +
    [-54, 48, -36, 34, -65, 20].map((angle, i) =>
      `<g transform="translate(${[-8, 10, -2, 5, 4, 10][i]} ${-37 - i * 5}) rotate(${angle})">` +
      p("M0 0Q-9-9 0-18Q9-9 0 0Z", silk("#41644c", "#88a25d")) +
      pen("M0 0V-15M0-7L4-11", "#bdd08a", .7) + "</g>").join("") +
    p("M-7-28H7Q5-21 11-15Q15-7 8 0Q0 3-8 0Q-15-7-11-15Q-5-21-7-28Z",
      silk("#314b48", "#658576", "#a2b093", "#677a61")) +
    pen("M7-26Q6-22 11-15Q14-9 10-4", "#ebbb7d", 1, dim(.73)) +
    pen("M-7-28H7M-11-10Q0-7 11-10", gold, 1.5));

  // Black tea, a spoon and a lemon wheel in a pierced metal holder.
  const silver = silk("#66534a", "#f5dfad", "#958574", "#cfbe98", "#65554c");
  room += w(472, 240,
    pool(17, 5, 36, 8, umber, .62) + shadow(1, 1, 19, 3) +
    pool(23, 5, 16, 5, "#ff872a", .74 * L) +
    pool(24, 5, 8, 2.5, "#ffda79", .85 * L) +
    pen("M13-26C36-33 31-4 14-7", silver, 4) +
    r(-16, -42, 32, 41, silk("#eccf94", "#586462", "#343332"), 'rx="4" opacity=".38"') +
    r(-15, -36, 30, 33, silk("#b95b20", "#df862c", "#98401e", "#57251b")) +
    pool(-6, -29, 9, 9, "#ffae39", .58 * L) +
    o(0, -36, 15, 3, wash("#b86a25", "#f4b342")) +
    pen("M5-29L18-56", silver, 2.6) + o(18, -56, 2, 3, silver) +
    o(-5, -35, 9, 4, wash("#fff4c1", "#efb932")) +
    pen("M-12-36L2-34M-5-38V-32", "#bd822b", .9) +
    o(0, -42, 16, 3, "none", 'stroke="#e2ceaa"') +
    pen("M-15-41Q-9-37 14-40M13-39V-25", "#d8ba8b", .8, dim(.65)) +
    pen("M-12-38V-25", "#ffe5b2", 1.6) +
    r(-17, -23, 34, 22, silver, 'rx="3"') +
    p(n(5, i => `M${-15 + i * 6}-12l3-7 3 7-3 7Z`), wash("#653821", "#ac5c27")) +
    pen("M-17-21H17M-17-4H17", gold, 1.3) + o(0, 0, 19, 3, silver) +
    n(2, i => `<g class="steam${i ? " p2" : ""}"><path d="M${i ? 6 : -6}-47q-6-7 0-14t0-14" stroke="#fff5da" stroke-width="2" fill="none"/></g>`));

  // The ticket slips under the cover.
  room += `<g transform="translate(471 250) rotate(-3) scale(.82)">` +
    p("M0 0H66V6a4 4 0 0 0 0 8V20H0V14a4 4 0 0 0 0-8Z", wash("#dcb482", "#b3794c")) +
    pen("M18 1V19", "#8a5239", 1, 'stroke-dasharray="2 2"') +
    pen("M24 5H52M24 10H45M24 14H36", "#914b36", 1.5) +
    c(10, 10, 4, solid("#99462f")) + "</g>";

  // The page block follows the curve of the spine.
  const page = (paper) =>
    p("M0 0Q24-10 51-5L63 25Q27 21 0 31Z", paper) +
    pen("M1 32Q28 23 63 27M1 34Q28 25 64 29", "#c49d6d", 1);
  room += w(575, 230,
    pool(14, 31, 74, 9, umber, .68) +
    p("M-54-5H54L68 30 0 37-68 30Z", wash("#92452f", "#492623")) +
    page(night || phase === "dusk"
      ? silk("#a47857", "#e6c99f", night ? "#d5b28b" : "#dbbc96", night ? "#a87b58" : "#b18763")
      : silk("#a47857", "#ead1a6", "#e6c9a1", "#bd956e")) +
    w(0, 0, page(silk("#af8056", "#efd5a6", "#f5d9a5", "#eac28b")), [-1, 1]) +
    pool(-47, 11, 26, 17, "#ffb450", .27 * L) +
    pen("M-62 24L-51-5Q-28-9-6-2", "#f7d197", 1.2) +
    pen(n(6, i => `M7 ${4 + i * 4}q18-5 ${i === 5 ? 24 : 39 + i * 2}-3`), "#85634b", .8, dim(.72)) +
    p("M-50 13L-37 2-29 9-22 4-10 15Z", solid("#89947b")) + c(-16, 3, 3, solid("#c39155")) +
    pen("M-51 17Q-28 15-9 19M-52 20Q-28 18-15 21", "#937455", .8, dim(.7)) +
    p("M42 24Q53 21 58 14L61 25Z", solid("#956a49")) +
    p("M45 24Q55 20 58 14Q57 23 63 25Z", wash("#c99963", "#efcf96")) +
    p("M-2 0H2L7 40 3 37-1 41Z", solid("#973a2c")));

  // Spectacles folded just in front of the linen.
  room += `<g transform="translate(429 260) rotate(-4)">` +
    pool(3, 3, 30, 6, umber, .52) +
    pen("M-23-1L-19-7 12-12Q18-13 19-10M23-1L19-8-11-11Q-17-12-18-9", "#74462b", 1.45) +
    pen("M-19-7L9-11.5M19-8L-8-10.7", "#d8a25e", .65) +
    pen("M-4-1Q0-5 4-1M-24-1h2M22-1h2", "#dda665", 1.2) +
    n(2, i => w(i ? 13 : -13, 0,
      o(0, 0, 9.5, 6, "#789999", 'fill-opacity=".17" stroke="#e0aa64" stroke-width="1.2"') +
      pen("M-8-3Q-5-7 2-6M-5-2l3-1", "#ffe3a9", .9) +
      pen("M-6 5Q2 8 8 3", "#916039", .8))) + "</g>";

  // A warm shadow around the open pane.
  const duskInk = solid("#411c09"), depth = dim(.018 + .09 * L);
  const surround = "M0 0H800V280H0ZM300 21H752A23 23 0 0 1 775 44V188A23 23 0 0 1 752 211H300A23 23 0 0 1 277 188V44A23 23 0 0 1 300 21Z";
  const fold = p(drape, duskInk, depth);
  room += p(surround, duskInk, `fill-rule="evenodd" ${depth}`) +
    inside("pane", w(263, 0, fold) + w(789, 0, fold, [-1, 1]));

  return `<defs>${defs}</defs>` + room;
}
