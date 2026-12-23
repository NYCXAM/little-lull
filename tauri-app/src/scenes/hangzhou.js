/** Hangzhou, scene by scene. The lines of verse are classics, long out of copyright. */

const SEASON = (month) => (month >= 3 && month <= 5 ? "spring" : month >= 6 && month <= 8 ? "summer" : month >= 9 && month <= 11 ? "autumn" : "winter");
const LEAVES = {
  spring: { c: "#7cab4f", c2: "#b3d36c" },
  summer: { c: "#4f8a4a", c2: "#82b25a" },
  autumn: { c: "#a08a3e", c2: "#cdb356" },
  winter: { bare: true },
};

function su(k, { x }) {
  const { path, line, repeat, rnd, wrap } = k;
  let a = k.sky(170) + (k.phase === "night" ? k.moon(470, 52, 20, x.moon) : k.sun(470, 64, 20, "#fff3cf"));
  a += k.hills(118, 44, "#8fb0b4", { step: 120 }) + k.hills(140, 48, "#6f9a92", { step: 105 }) + k.baochu(690, 108, 0.62) + k.hills(156, 34, "#5a8a75", { step: 84 }) + k.mist(152, 40, 0.7);
  a += k.water(163, "#5d9a92");
  // The causeway with one of its six arched bridges
  const dyke = path("M330 186Q470 178 560 182H830V197H330Q310 192 330 186Z", "#7fa45a") + path("M330 192Q560 189 830 191V198H330Z", "#5f7f4b");
  const bridge = wrap(596, 190, path("M-62 0Q-34 -4 -22 -14Q0 -25 22 -14Q34 -4 62 0V6H17A17 17 0 0 0 -17 6H-62Z", "#b7b3a4") + line("M-60 -7Q-34 -11 -22 -21Q0 -32 22 -21Q34 -11 60 -7", "#d8d4c6", 2) + repeat(9, (i) => { const t = -52 + i * 13, y = -8 - 17 * Math.max(0, 1 - Math.abs(t) / 44); return line(`M${t} ${y.toFixed(1)}v7`, "#d8d4c6", 1.6); }));
  let bank = "";
  [[352, 88], [420, 104], [492, 92], [700, 112], [782, 122]].forEach(([tx, h]) => (bank += k.willow(tx, 186, h, LEAVES.spring)));
  [[386, 56], [456, 62], [528, 58], [662, 60], [742, 66]].forEach(([tx, h], i) => (bank += k.tree(tx, 187, h, i % 2 ? ["#f7b9c6", "#fbd6dc", "#ef93aa"] : ["#f3a0b6", "#fbd0d9", "#fff0f2"])));
  a += k.mirror(dyke + bridge + bank, 197, 0.26, 0.7) + dyke + bridge + bank;
  a += k.person(574, 172, 0.8, "#4a6fa0") + k.person(584, 169, 0.8, "#c65f5f") + k.person(640, 183, 0.8, "#6b7f5a");
  a += k.ripples(204, 24) + k.boat(470 + x.p * 60, 232, 1.05) + k.flock(58);
  a += k.falling(12, () => path("M0 0q4 -5 8 0q-4 4 -8 0z", "#f7b3c2"), { from: 320 });
  return a + `<g transform="translate(790 -26)">${repeat(9, (i) => `<g class="sway" style="animation-delay:-${i * 0.7}s"><path d="M${-i * 12} 0q-6 ${40 + rnd(0, 20)} ${-4 + i} ${74 + rnd(0, 48)}" fill="none" stroke="${k.tone(i % 2 ? "#7cab4f" : "#a5cc62")}" stroke-width="3" stroke-dasharray="5 2.6" stroke-linecap="round"/></g>`)}</g>`;
}

function quyuan(k, { x }) {
  const { path, line, repeat, rnd, wrap, rect } = k;
  let a = k.sky(170) + (k.phase === "night" ? k.moon(520, 48, 20, x.moon) : k.sun(520, 46, 18));
  a += '<g class="clouds" opacity=".8">' + path("M380 60q14 -14 34 -7q14 -20 40 -6q22 -4 28 13zM640 44q10 -10 26 -5q14 -12 30 0q14 0 16 9z", "#ffffff") + "</g>";
  a += k.hills(120, 38, "#83aeb0", { step: 115 }) + k.hills(142, 36, "#5b9186", { step: 92 }) + k.mist(150, 30, 0.5) + k.water(158, "#47867d");
  a += repeat(16, (i) => k.bush(330 + i * 34, 162, 46, rnd(14, 30), i % 2 ? "#4c7f55" : "#5f9560")) + k.willow(368, 163, 78, LEAVES.summer) + k.willow(772, 164, 96, LEAVES.summer);
  // Waterside hall and the zigzag bridge
  const hall = rect(650, 128, 78, 32, "#8e4d38") + repeat(6, (i) => rect(652 + i * 14.4, 128, 2.4, 34, "#5e2f22")) + repeat(5, (i) => `<rect x="${656 + i * 14.4}" y="134" width="9" height="15" fill="${k.mix(k.tone("#6e5340"), "#ffd07a", k.lamp)}"/>`) + k.eave(689, 128, 56, 17, "#454f4c") + k.eave(689, 110, 30, 12, "#454f4c") + rect(642, 158, 94, 7, "#b7ae9c");
  a += k.mirror(hall, 166, 0.25) + hall;
  const zig = "M400 182L470 176L500 188L566 180L596 192L652 170";
  a += line(zig, "#7a5a40", 7) + line(zig, "#c29a6c", 4.500) + repeat(18, (i) => { const seg = [[400, 182], [470, 176], [500, 188], [566, 180], [596, 192], [652, 170]]; const t = (i / 17) * 5, j = Math.min(4, Math.floor(t)), u = t - j, px = seg[j][0] + (seg[j + 1][0] - seg[j][0]) * u, py = seg[j][1] + (seg[j + 1][1] - seg[j][1]) * u; return line(`M${px.toFixed(1)} ${(py - 9).toFixed(1)}v16`, "#8a6546", 1.5); });
  a += k.person(536, 182, 0.9, "#e9e2cf", "#d9b36a") + k.person(548, 181, 0.72, "#d9705a");
  // Lotus, larger towards the viewer
  const leaves = [];
  for (let i = 0; i < 74; i++) leaves.push([rnd(280, 820), 192 + rnd(0, 1) ** 0.9 * 84]);
  leaves.sort((p, q) => p[1] - q[1]);
  leaves.forEach(([lx, ly], i) => {
    const s = 0.34 + (ly - 190) / 88;
    a += k.lotusLeaf(lx, ly, 25 * s, ["#4d8f5a", "#5fa463", "#3f7d52", "#78b26a"][i % 4], i % 3 ? 0 : 9 * s);
    if (i % 5 === 1) a += line(`M${lx + 8} ${ly}q3 ${-12 * s} 0 ${-22 * s}`, "#4d7a4b", 1.8) + k.lotus(lx + 8, ly - 20 * s, 0.95 * s, i % 2 ? "#f29bb2" : "#f6c4cf");
    if (i % 11 === 4) a += line(`M${lx - 6} ${ly}q-2 ${-9 * s} 1 ${-18 * s}`, "#4d7a4b", 1.6) + wrap(lx - 5, ly - 18 * s, path("M0 2Q-5 -5 0 -13Q5 -5 0 2Z", "#ee8fa8"), s);
  });
  return a + `<g transform="translate(618 206)"><g class="firefly" style="animation-duration:9s">${line("M0 0h13", "#c2473a", 2)}<path d="M3 0L-1 -7M7 0L10 -7M3 0L0 6M7 0L10 6" stroke="#f4fbffcc" stroke-width="2.2" stroke-linecap="round"/></g></g>` + k.ripples(166, 12, "#ffffff", 0.3, 300);
}

function leifeng(k, { x }) {
  const { path } = k;
  let a = k.sky(176);
  const sx = 486;
  a += k.phase === "night" ? k.moon(sx, 62, 22, x.moon) : k.sun(sx, k.phase === "dusk" ? 122 : 74, 25, "#fff0b8");
  a += '<g class="clouds" opacity=".55">' + path("M300 74q40 -10 88 -3q50 -9 120 4l60 3q-90 8 -170 5zM560 48q46 -8 96 0t100 3q-60 9 -110 6z", "#ffd7a6") + "</g>";
  a += k.hills(150, 40, "#8a7f9a", { step: 130 }) + k.hills(162, 28, "#6d6a86", { step: 96 }) + k.mist(160, 26, 0.5);
  const hill = path("M520 178Q560 152 606 140Q650 128 700 142Q760 156 830 160V180H500Z", "#4c5f4d") + k.repeat(26, (i) => k.bush(536 + i * 11.500, 170 - Math.sin((i / 25) * 2.6) * 20, 26, 18, i % 2 ? "#3f5644" : "#56694c")) + k.leifeng(650, 146, 1.12, { rim: k.phase === "dusk" }) + k.repeat(16, (i) => k.bush(560 + i * 15, 178, 28, 16, i % 2 ? "#33483a" : "#45593f"));
  a += k.water(177, "#4a6f86") + k.mirror(hill, 178, 0.42, 0.86) + hill;
  a += k.phase === "night" ? k.glitter(sx, 184, 34, "#fff2c9", 24, 0.6) : k.glitter(sx, 180, 48, "#ffe39a", 34, 0.85);
  a += k.ripples(184, 20, "#ffe9c2", 0.32) + k.boat(400 + x.p * 50, 226, 0.95, { awning: "#4a3428" }) + wrapBoat(k, 560, 200);
  return a + k.flock(92, "#3a2c3c") + k.willow(782, 214, 150, { c: "#4a5a3c", c2: "#6e7a48" });
}
const wrapBoat = (k, x, y) => k.boat(x, y, 0.5, { awning: "#5a4030" });

function santan(k, { x }) {
  const { path, line, repeat, rect } = k;
  const night = k.phase === "night";
  let a = k.sky(170) + (night || k.phase === "dusk" ? k.moon(548, 56, 27, night ? x.moon : 0.5) : k.sun(548, 56, 20));
  a += k.hills(134, 38, "#7d9aa6", { step: 118 }) + k.hills(150, 26, "#567d80", { step: 86 }) + k.mist(150, 34, 0.55) + k.water(160, "#2f6673");
  // Xiaoyingzhou, the island behind the towers
  const isle = path("M590 166Q640 154 830 156V170H590Z", "#4d6b47") + repeat(13, (i) => k.bush(612 + i * 17, 166, 34, 22 + (i % 4) * 7, i % 2 ? "#3f6549" : "#55784c")) + rect(690, 140, 40, 22, "#8e4d38") + repeat(3, (i) => `<rect x="${695 + i * 12}" y="145" width="7" height="11" fill="${k.mix(k.tone("#6e5340"), "#ffd07a", k.lamp)}"/>`) + k.eave(710, 141, 32, 12, "#3f4644") + k.willow(640, 167, 62, LEAVES[x.season] || LEAVES.summer);
  a += k.mirror(isle, 169, 0.3) + isle;
  a += night ? k.glitter(548, 172, 40, "#fff3cf", 32, 0.75) : k.glitter(548, 172, 34, "#ffffff", 20, 0.4);
  [[432, 214, 1.16], [548, 196, 0.92], [660, 224, 1.3]].forEach(([tx, ty, s]) => {
    const t = k.lantern(tx, ty, s);
    a += k.mirror(t, ty, 0.34, 0.7) + t + (k.dark ? k.glitter(tx, ty + 6, 12 * s, "#ffd98a", 12, 0.8) : "") + line(`M${tx - 18 * s} ${ty + 1}h${36 * s}`, "#d8efe6", 1.3, 'opacity=".5"');
  });
  return a + k.ripples(172, 24, "#cfe9ea", 0.32) + k.boat(740 - x.p * 50, 196, 0.62) + (night ? "" : k.flock(80)) + k.willow(796, 262, 190, LEAVES[x.season] || LEAVES.summer);
}

function duanqiao(k, { x }) {
  const { path, line, repeat, rnd, wrap, rect, circle } = k;
  let a = k.sky(180) + (k.phase === "night" ? k.moon(430, 48, 19, x.moon) : k.sun(430, 58, 17, "#fffbea"));
  a += k.hills(126, 52, "#a9bccb", { step: 128, fade: 0.9 }) + k.hills(146, 48, "#8fa6b6", { step: 98, fade: 0.9 });
  a += wrap(0, 0, path("M560 146Q640 84 720 104Q780 112 840 134V150H560Z", "#7f97a3") + path("M596 122Q650 86 716 102Q770 110 820 124Q760 116 712 112Q650 104 596 122Z", "#f6fafd")) + k.baochu(700, 104, 0.9);
  a += k.mist(150, 40, 0.8) + k.water(160, "#7fa3b0", "#dbe7ea");
  a += path("M640 172Q740 160 840 164V188H640Z", "#eef4f7");
  // Broken Bridge: snow on the shaded slope, bare stone at the crown
  const span = path("M392 196Q470 188 516 166Q570 142 624 166Q670 188 752 196V204H612A42 42 0 0 0 528 204H392Z", "#a7a69e");
  const joints = repeat(5, (i) => line(`M${430 + i * 22} ${194 - i * 5}v8M${640 + i * 22} ${174 + i * 5}v24`, "#8a8981", 0.9)) + line("M523 204A47 47 0 0 1 617 204", "#c9c7bc", 5);
  const rail = line("M396 186Q470 178 516 156Q570 132 624 156Q670 178 748 186", "#cfccc2", 2.6) + repeat(17, (i) => { const t = i / 16, bx = 400 + t * 344, by = 186 - 50 * Math.max(0, 1 - Math.abs(t - 0.5) * 2.1) ** 0.86; return line(`M${bx.toFixed(1)} ${by.toFixed(1)}v11`, "#cfccc2", 2) + circle(bx, by - 1, 2.2, "#f7fafc"); });
  const snow = path("M392 196Q470 188 516 166L534 157L536 162Q490 186 400 199ZM606 158L624 166Q670 188 752 196L744 199Q660 190 606 163Z", "#ffffff");
  const kiosk = wrap(738, 192, rect(-15, -32, 3, 32, "#8e3f33") + rect(12, -32, 3, 32, "#8e3f33") + rect(-5, -26, 10, 26, "#8d8a82") + k.eave(0, -31, 26, 15, "#4b5357", true) + k.eave(0, -45, 12, 9, "#4b5357", true));
  const bridge = span + joints + snow + rail + kiosk;
  a += k.mirror(bridge, 204, 0.32, 0.72) + bridge;
  // Two people under one oil-paper umbrella
  a += k.person(562, 148, 0.98, "#f3f3f0") + k.person(573, 148, 1.04, "#3d5f86") + wrap(568, 128, path("M-17 3Q-10 -10 0 -11T17 3Q8 0 0 1T-17 3Z", "#c8372f") + line("M0 -13V12M0 -11L-9 1M0 -11L9 1", "#7a1f1a", 0.8)) + k.person(664, 180, 0.8, "#7d6a90") + k.person(470, 184, 0.8, "#8b7351");
  const bare = (tx, ty, h) => k.willow(tx, ty, h, { bare: true, trunk: "#5b5049", strands: 42 }) + wrap(tx, ty, path(`M${-h * 0.28} ${-h * 0.95}L${-h * 0.02} ${-h * 0.8}L${h * 0.05} ${-h}L${h * 0.05} ${-h * 0.78}L${h * 0.3} ${-h * 0.92}L${h * 0.05} ${-h * 0.7}L0 ${-h * 0.74}Z`, "#f4f8fb", 'opacity=".85"'));
  a += bare(420, 196, 84) + bare(794, 214, 140) + path("M680 250Q750 214 830 212V290H640Z", "#f3f7fa") + path("M280 280Q330 252 420 262Q470 268 500 290H280Z", "#e9f0f5");
  a += repeat(6, (i) => line(`M${700 + i * 17} ${248 - i * 5}q${rnd(-3, 3)} -16 ${rnd(-5, 5)} -26`, "#a08a5c", 1.4)) + k.ripples(214, 16, "#ffffff", 0.45, 260, 680);
  return a + k.boat(470 + x.p * 40, 238, 0.86, { awning: "#dfe6ea" }) + k.snowfall(54);
}

function pinghu(k, { x }) {
  const { path, line, repeat, rect } = k;
  const night = k.phase === "night";
  let a = k.sky(180) + (night || k.phase === "dusk" ? k.moon(500, 60, 31, 0.5) : k.sun(500, 60, 20));
  a += k.hills(136, 34, "#7b93a6", { step: 126 }) + k.hills(152, 24, "#5d7a88", { step: 92 }) + k.mist(156, 34, 0.6) + k.water(166, "#2d5a72");
  a += night || k.phase === "dusk" ? k.glitter(500, 172, 56, "#fff2c4", 44, 0.8) : k.glitter(500, 172, 40, "#ffffff", 20, 0.4);
  const win = k.mix(k.tone("#6e5340"), "#ffd07a", Math.max(0.2, k.lamp));
  const hall =
    rect(588, 192, 240, 12, "#a9a294") + rect(588, 192, 240, 3, "#cbc4b4") + repeat(9, (i) => rect(594 + i * 27, 204, 5, 14, "#8a8376")) +
    rect(640, 146, 128, 46, "#7f3f2f") + repeat(8, (i) => `<rect x="${646 + i * 15}" y="152" width="11" height="28" fill="${win}"/><path d="M${651.5 + i * 15} 152v28M${646 + i * 15} 162h11" stroke="${k.tone("#5a2c20")}"/>`) + repeat(6, (i) => rect(638 + i * 25.400, 146, 3, 46, "#5a2c20")) +
    k.eave(704, 147, 92, 20, "#3e4644") + rect(674, 116, 60, 13, "#7f3f2f") + k.eave(704, 117, 54, 19, "#3e4644") + line("M682 98H726", "#2c3331", 3) +
    line("M590 182H640M590 187H640M768 182H826", "#c6bdaa", 2) + repeat(4, (i) => line(`M${592 + i * 15} 178v14`, "#c6bdaa", 2));
  a += k.mirror(hall, 218, 0.34, 0.6) + (k.dark ? k.lit(704, 166, 96, "#ffc66e", 0.42 * k.lamp) : "") + hall;
  a += k.tree(606, 193, 78, ["#c98a2e", "#e3b04b", "#a86a24"]) + k.tree(792, 194, 104, ["#b9502c", "#dc7f3e", "#8f3a22"]);
  a += k.person(622, 191, 0.95, "#e6ddc8") + k.person(611, 191, 0.95, "#5b6f8f");
  a += k.ripples(178, 24, "#dcecf0", 0.3) + k.boat(396 + x.p * 50, 218, 0.9);
  a += `<g class="clouds" opacity=".5">${path("M420 84q34 -8 74 -1q36 -7 88 4q-70 8 -162 -3z", "#dfe6ee")}</g>`;
  return a + k.flock(46, "#c9d4e2") + k.falling(8, (i) => path("M0 0q6 -6 11 0q-5 6 -11 0z", i % 2 ? "#dc7f3e" : "#e3b04b"), { from: 560 });
}

function longjing(k, { x }) {
  const { path, line, repeat, rnd } = k;
  let a = k.sky(150) + (k.phase === "night" ? k.moon(560, 44, 19, x.moon) : k.sun(560, 48, 19));
  a += k.hills(104, 46, "#93b3a8", { step: 118 }) + k.mist(104, 34, 0.7) + k.hills(128, 44, "#6f9b80", { step: 96 }) + k.mist(130, 36, 0.75);
  /** A slope planted in contour rows of clipped tea. */
  const slope = (top, base, c, rows, size, from) => {
    let g = path(`M${from} 290V${top(from).toFixed(1)}${repeat(30, (i) => { const px = from + ((i + 1) / 30) * (840 - from); return `L${px.toFixed(0)} ${top(px).toFixed(1)}`; })}V290Z`, base);
    for (let r = 0; r < rows; r++) {
      const s = size * (0.62 + r * 0.17);
      let d = "";
      for (let px = from + rnd(0, 9); px < 830; px += s * 1.22) { const y = top(px) + 9 + r * size * (0.9 + r * 0.12); d += `M${px.toFixed(1)} ${y.toFixed(1)}q${(s * 0.1).toFixed(1)} ${(-s * 0.78).toFixed(1)} ${(s * 0.62).toFixed(1)} ${(-s * 0.76).toFixed(1)}t${(s * 0.6).toFixed(1)} ${(s * 0.72).toFixed(1)}z`; }
      g += path(d, c[r % c.length]);
    }
    return g;
  };
  a += slope((p) => 158 - 34 * Math.sin((p - 330) / 150) * (p > 330 ? 1 : 0.35), "#6f9a56", ["#5f8d4b", "#84ad5c"], 6, 11, -10);
  a += k.house(650, 168, 62, 30, { lanterns: 2 }) + k.house(716, 172, 50, 24) + k.smoke(698, 128, 0.8) + k.tree(632, 170, 50, ["#5f8b52", "#86ab5f", "#456f45"]) + k.tree(782, 176, 60, ["#4f7d4c", "#7ea35a", "#3d673f"]);
  a += slope((p) => 196 + 16 * Math.sin((p - 260) / 96), "#5c8a48", ["#4c7a40", "#76a552", "#5a8a47"], 7, 16, -10);
  a += slope((p) => 252 - 24 * Math.sin((p - 420) / 170), "#3f6e3c", ["#35633a", "#5c9049"], 3, 24, -10);
  [[440, 206, "#d95f4a"], [470, 212, "#4d7fb0"], [560, 222, "#e0a24a"], [598, 214, "#b55b86"]].forEach(([px, py, c]) => (a += k.person(px, py, 1.12, c, "#e8c988") + k.path(`M${px + 3} ${py - 6}h7l-1 6h-5z`, "#a87a46")));
  a += line("M676 178Q640 204 700 222T664 280", "#d9cba6", 4.500, 'opacity=".75"');
  return a + k.flock(54) + (k.phase === "dawn" ? k.mist(190, 46, 0.5) : "") + repeat(3, (i) => `<g transform="translate(${470 + i * 90} ${200 + i * 16})"><g class="firefly" style="animation-delay:-${i * 2}s"><path d="M0 0q-6 -7 -7 0q0 4 7 1q7 3 7 -1q-1 -7 -7 0z" fill="#fff6d6"/></g></g>`);
}

function jiuxi(k, { x }) {
  const { path, line, repeat, rnd, oval } = k;
  const fire = x.season === "autumn" || x.season === "winter";
  const pal = fire ? [["#d9713a", "#eda24d", "#b84a2a"], ["#e0a03c", "#f0c667", "#b97a2a"], ["#a8893f", "#cfb05a", "#7f6b34"]] : [["#5f9a55", "#93c06c", "#417a47"], ["#79ab58", "#a9cc74", "#578a4b"], ["#4f8a5c", "#7fb27a", "#3b6f4c"]];
  let a = k.sky(160) + (k.phase === "night" ? k.moon(556, 42, 18, x.moon) : "") + k.hills(96, 54, "#9ab8b2", { step: 120 }) + k.mist(100, 60, 0.85) + k.hills(136, 58, "#7aa08d", { step: 88 }) + k.mist(136, 50, 0.85);
  const spire = (tx, ty, h, [c, c2]) => k.wrap(tx, ty, path("M-2 0L0 -96L2 0Z", "#5e4637") + repeat(9, (i) => path(`M0 ${-98 + i * 9}Q${5 + i * 2} ${-90 + i * 9} ${7 + i * 2.300} ${-82 + i * 9}Q0 ${-87 + i * 9} ${-7 - i * 2.300} ${-82 + i * 9}Q${-5 - i * 2} ${-90 + i * 9} 0 ${-98 + i * 9}Z`, i % 2 ? c : c2)), h / 100);
  a += repeat(15, (i) => spire(330 + i * 34 + rnd(-6, 6), 172, rnd(74, 122), pal[i % 3])) + k.mist(164, 44, 0.8);
  // The stream comes down over ledges between two banks
  a += path("M-10 176H840V290H-10Z", "#5f8049") + path("M250 290Q330 196 452 184H640Q560 206 640 230Q700 252 690 290Z", "#8fc0b8") + path("M300 290Q380 206 470 192H604Q540 210 600 236Q650 258 640 290Z", "#b9dcd2", 'opacity=".7"');
  a += path("M840 168Q700 166 618 184Q556 204 640 226Q716 248 704 290H840Z", "#6d8a4e") + path("M-10 290V176Q240 170 440 180Q300 200 236 290Z", "#5f8049") + path("M-10 290V226Q120 214 210 290Z", "#4c6a3d") + path("M840 214Q760 214 742 290H840Z", "#4c6a3d");
  a += repeat(4, (i) => { const y = 190 + i * 20, l = 470 - i * 30, r = 590 + i * 14; return line(`M${l} ${y}Q${(l + r) / 2} ${y + 8} ${r} ${y + 1}`, "#f5fffb", 2.4, 'opacity=".85"') + `<g class="shimmer" style="animation-delay:-${i}s">${line(repeat(11, (j) => `M${(l + 8 + ((r - l - 16) * j) / 10).toFixed(0)} ${y + 5}v${rnd(4, 9).toFixed(1)}`), "#ffffff", 1.6)}</g>`; });
  a += repeat(8, (i) => { const px = 446 + i * 28, py = 222 + (i % 2) * 5 - i; return oval(px, py + 4, 13, 4, "#4b7a74", 'opacity=".4"') + oval(px, py, 11.500, 5, "#8c8a80") + oval(px - 1, py - 1.600, 9, 3, "#b5b2a5"); });
  a += k.person(530, 218, 1.16, "#c8574a") + k.person(558, 219, 1.02, "#46719c") + k.path("M524 200q6 -12 13 0q-6 -3 -13 0z", "#e0b04e");
  a += k.tree(742, 214, 132, pal[0], { dots: 90, clumps: 14 }) + k.tree(686, 196, 84, pal[1]) + k.tree(384, 196, 96, pal[2], { dots: 60 });
  a += repeat(10, (i) => oval(rnd(300, 760), rnd(236, 276), rnd(8, 20), rnd(4, 8), i % 2 ? "#7c7b72" : "#96948a"));
  return a + k.falling(16, (i) => path("M0 0q6 -7 12 0q-6 6 -12 0z", pal[i % 2][i % 3]), { from: 330 }) + k.mist(206, 40, 0.35);
}

function manlong(k, { x }) {
  const { path, repeat, rnd, circle, oval, rect, wrap } = k;
  const gold = ["#e8b23c", "#f6d471", "#c98f27"], green = ["#48713f", "#658f4b", "#375c37"];
  let a = k.sky(150) + (k.phase === "night" ? k.moon(540, 42, 24, 0.5) : k.sun(540, 50, 18)) + k.hills(110, 46, "#8fae9d", { step: 112 }) + k.mist(112, 40, 0.7) + k.hills(140, 40, "#6a9070", { step: 86 }) + k.mist(146, 30, 0.6);
  a += path("M-10 182Q420 158 840 170V290H-10Z", "#7e9a55") + path("M470 290Q520 220 566 196Q590 182 584 172H606Q622 190 640 212Q690 250 770 290Z", "#dcc79c") + repeat(26, () => { const t = rnd(), y = 178 + t * 100; return oval(594 + rnd(-1, 1) * (8 + t * 100), y, 3 + t * 8, 1.2 + t * 2.400, "#c6ad7e"); });
  a += k.house(640, 178, 74, 36, { lanterns: 2 }) + k.house(720, 182, 58, 28, { lanterns: 1 }) + k.smoke(706, 130, 0.8);
  const osm = (tx, ty, h) => k.tree(tx, ty, h, green, { dots: 20, clumps: 13, spread: 0.45 }) + wrap(tx, ty, repeat(Math.round(h * 1.1), () => { const an = rnd(0, 6.28), r = Math.sqrt(rnd()) * h * 0.46; return circle(Math.cos(an) * r, -h * 0.68 + Math.sin(an) * r * 0.72, rnd(1, 2.3), gold[Math.floor(rnd(0, 3))]); }));
  a += osm(424, 188, 78) + osm(500, 182, 62) + osm(660, 194, 58) + osm(362, 214, 118) + osm(764, 226, 136);
  // Tea under the blossom
  a += repeat(60, () => { const y = rnd(196, 276); return oval(rnd(300, 800), y, 1.700, 0.9, gold[Math.floor(rnd(0, 3))]); });
  a += wrap(504, 238, oval(0, 11, 42, 6, "#3f5a34", 'opacity=".4"') + rect(-30, -11, 4, 20, "#5d3e2b") + rect(26, -11, 4, 20, "#5d3e2b") + path("M-37 -15H37V-10H-37Z", "#8b5d3e") + path("M-9 -15q-1 -10 8 -10t8 10zM7 -22q8 -1 5 5l-5 1", "#7d4a35") + rect(-26, -20, 7, 5, "#e8efe6") + rect(17, -20, 7, 5, "#e8efe6") + `<g class="puffs"><path class="steam" d="M-22 -23q-3 -4 0 -8M21 -23q-3 -4 0 -8" fill="none" stroke="#fff" stroke-width="1.6"/></g>`, 1.12);
  a += k.person(452, 246, 1.5, "#8a5a86") + k.person(558, 246, 1.5, "#3f6a76") + k.person(612, 212, 0.9, "#cf6a48") + k.person(602, 211, 0.7, "#e9c54e");
  return a + k.falling(30, (i) => circle(0, 0, 1.900, gold[i % 3]), { from: 320, slow: 10 });
}

function gongchen(k, { x }) {
  const { path, line, repeat } = k;
  let a = k.sky(170) + (k.phase === "night" ? k.moon(552, 40, 19, x.moon) : k.sun(552, k.phase === "dusk" ? 92 : 52, 21, "#ffeeb8"));
  a += k.hills(132, 26, "#8d9db0", { step: 130 }) + k.mist(140, 40, 0.7);
  a += repeat(9, (i) => k.house(300 + i * 58, 166 - (i % 2) * 5, 50 + (i % 3) * 8, 26 + (i % 3) * 7, { lanterns: i % 3 })) + k.water(166, "#466f7c");
  // Gongchen Bridge: steep, three arches, at the head of the Grand Canal
  const top = (t) => 188 - 74 * (1 - Math.abs(t) ** 1.35);
  const deck = Array.from({ length: 25 }, (_, i) => { const t = (i - 12) / 12; return [570 + t * 214, top(t)]; });
  const over = deck.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
  const arch = (cx, r) => `M${cx - r} 204A${r} ${r * 1.12} 0 0 1 ${cx + r} 204Z`;
  const body =
    `<path fill-rule="evenodd" d="${over}L784 204H356Z ${arch(570, 48)} ${arch(466, 27)} ${arch(674, 27)}" fill="${k.grad(["#e0d6c0", "#aca08c"])}"/>` +
    [[570, 48], [466, 27], [674, 27]].map(([cx, r]) => line(`M${cx - r - 3} 204A${r + 3} ${r * 1.12 + 3} 0 0 1 ${cx + r + 3} 204`, "#e2d8c4", 4)).join("") +
    repeat(7, (i) => line(`M${386 + i * 6} ${200 - i * 2}h${20 + i * 5}M${734 - i * 9} ${200 - i * 2}h${20 + i * 3}`, "#877d6e", 0.8)) +
    `<path d="${over}" transform="translate(0 -9)" fill="none" stroke="${k.tone("#e6ddca")}" stroke-width="3"/>` + deck.filter((_, i) => i % 2 === 0).map(([px, py]) => line(`M${px.toFixed(1)} ${py.toFixed(1)}v-12`, "#e6ddca", 2.4)).join("");
  a += k.mirror(body, 205, 0.36, 0.62) + body;
  a += [[500, "#c65f4a"], [528, "#4b6f97"], [566, "#7c8a4e"], [604, "#a9688c"], [640, "#d2a24a"]].map(([px, c]) => k.person(px, top((px - 570) / 214) + 1, 0.86, c)).join("");
  a += k.house(742, 208, 92, 58, { lanterns: 3 }) + k.wrap(742, 208, path("M-22 0H100V12H-22Z", "#8f8878")) + k.house(304, 206, 70, 44, { lanterns: 2 });
  if (k.dark) a += repeat(9, (i) => k.glitter(330 + i * 56, 214, 7, i % 2 ? "#ffb35e" : "#ff8a5a", 9, 0.6 * k.lamp));
  a += k.ripples(212, 26, "#eadfc8", 0.3) + k.boat(560 - x.p * 60, 240, 1.24, { awning: "#a8463a" }) + k.boat(720, 222, 0.6);
  return a + k.willow(336, 226, 116, LEAVES[x.season] || LEAVES.spring) + (k.dark ? "" : k.flock(48));
}

function qiantang(k, { x }) {
  const { path, line, repeat, rnd, rect, wrap } = k;
  const on = Math.max(0.16, k.lamp);
  const windows = (wx, wy, w, h, c = "#ffdd9a", density = 0.6, gap = 4) => {
    let d = "";
    for (let yy = wy + 3; yy < wy + h - 2; yy += gap) for (let xx = wx + 2; xx < wx + w - 2; xx += gap) if (rnd() < density) d += `M${xx.toFixed(1)} ${yy.toFixed(1)}h1.900v1.900h-1.900z`;
    return `<path d="${d}" fill="${c}" opacity="${(on * 0.9).toFixed(2)}"/>`;
  };
  const block = (bx, w, h, c = "#6d86a8") => rect(bx, 176 - h, w, h, c) + rect(bx, 176 - h, w * 0.22, h, "#8ba2c0") + windows(bx, 176 - h, w, h, rnd() < 0.3 ? "#bfe3ff" : "#ffdd9a");
  let a = k.sky(180) + (k.phase === "night" ? k.moon(430, 44, 18, x.moon) : k.sun(430, 60, 19)) + k.hills(150, 26, "#76899c", { step: 120 }) + k.mist(160, 30, 0.5);
  // Six Harmonies Pagoda on its hill, looking down the river
  let city = path("M250 178Q300 146 350 150Q400 156 430 178Z", "#3f5a4a");
  city += wrap(338, 154, repeat(7, (i) => rect(-17 + i * 1.700, -9 - i * 9.500, 34 - i * 3.400, 9, "#7d4636") + `<rect x="${-11 + i * 1.500}" y="${-7 - i * 9.500}" width="${22 - i * 3}" height="4" fill="${k.mix(k.tone("#4a2a20"), "#ffcf7a", on)}"/>` + k.eave(0, -8.500 - i * 9.500, 24 - i * 2, 3.600, "#3c3230")) + path("M-9 -74L0 -92L9 -74Z", "#3c3230") + (k.dark ? k.lit(0, -40, 62, "#ffc36b", 0.4 * on) : ""), 0.92);
  city += [[446, 16, 40], [464, 22, 62], [488, 18, 48], [508, 24, 78], [534, 18, 58]].map(([bx, w, h]) => block(bx, w, h)).join("");
  // Raffles City: two towers that twist like the river
  const twist = (tx, dir) => path(`M${tx} 176C${tx + 8 * dir} 140 ${tx - 9 * dir} 100 ${tx + 3 * dir} 58Q${tx + 13} 50 ${tx + 22 + 2 * dir} 60C${tx + 14 + 8 * dir} 104 ${tx + 30 - 4 * dir} 138 ${tx + 24} 176Z`, "#7f9dc4") + `<g class="winlight">${line(`M${tx + 5} 172C${tx + 15 * dir + 5} 134 ${tx + 4} 104 ${tx + 12} 62M${tx + 19} 172C${tx + 24} 134 ${tx + 10} 104 ${tx + 20} 64`, "#bfe8ff", 1.4, `opacity="${on}"`)}</g>` + windows(tx + 3, 72, 20, 100, "#d6efff", 0.4);
  city += twist(566, 1) + twist(600, -1) + [[632, 20, 70], [656, 26, 52], [756, 22, 84], [782, 24, 62]].map(([bx, w, h]) => block(bx, w, h)).join("");
  // The golden ball and the crescent theatre: sun and moon side by side
  city += (k.dark ? k.lit(704, 150, 60, "#ffbf4d", 0.6 * on) : "") + `<circle cx="704" cy="150" r="27" fill="${k.grad([k.mix(k.tone("#d8a13e"), "#ffd76f", on * 0.7), k.mix(k.tone("#a56a1f"), "#e59a35", on * 0.6)], { lit: true })}"/>` + line("M680 140Q704 150 728 140M677 152Q704 164 731 152M684 166Q704 174 724 166M704 123Q690 150 704 177M704 123Q718 150 704 177", "#8c5a1c", 0.9, 'opacity=".7"');
  city += path("M620 177Q634 142 668 146Q646 154 646 177Z", "#c9d8e6") + line("M628 176Q640 152 662 148M637 176Q644 158 660 150", "#7fb6d9", 1.1);
  city += rect(240, 174, 600, 6, "#38506b");
  a += k.water(180, "#23405f") + k.mirror(city, 180, 0.42, 0.8) + city;
  a += repeat(20, (i) => k.glitter(440 + i * 19, 184, 5, ["#ffcf7a", "#8fd6ff", "#ff9a7a", "#ffe9b0"][i % 4], 10, 0.6 * on));
  // Qiantang River Bridge with a train crossing
  a += path("M420 224H840V229H420Z M430 240H840V244H430Z", "#5b6f83") + repeat(21, (i) => line(`M${430 + i * 20} 240L${440 + i * 20} 229L${450 + i * 20} 240`, "#6d8298", 1.6)) + repeat(5, (i) => rect(452 + i * 88, 244, 13, 22, "#4a5c70") + rect(449 + i * 88, 262, 19, 5, "#5b6f83"));
  a += `<g class="train">${rect(0, 231, 92, 7, "#e9eef2") + `<path d="M4 233H86" stroke="${k.dark ? "#ffe6a3" : "#3e5a74"}" stroke-width="2.200" stroke-dasharray="4 2.400"/>`}</g>`;
  if (k.phase === "night") a += `<g class="sweep" style="transform-origin:578px 60px" opacity=".28"><path d="M578 60L470 -20H510ZM612 60L690 -20H730Z" fill="#bfe8ff"/></g>`;
  return a + k.ripples(188, 24, "#cfe2f2", 0.26);
}

export const WEST_LAKE = [
  { id: "duanqiao", name: "断桥残雪", verse: "断桥荒藓涩，空院落花深", by: "张祜", at: "day", season: "winter", draw: duanqiao },
  { id: "su", name: "苏堤春晓", verse: "最爱湖东行不足，绿杨阴里白沙堤", by: "白居易", at: "dawn", season: "spring", draw: su },
  { id: "quyuan", name: "曲院风荷", verse: "接天莲叶无穷碧，映日荷花别样红", by: "杨万里", at: "day", season: "summer", draw: quyuan },
  { id: "leifeng", name: "雷峰夕照", verse: "水光潋滟晴方好，山色空蒙雨亦奇", by: "苏轼", at: "dusk", season: "autumn", draw: leifeng },
  { id: "santan", name: "三潭印月", verse: "松排山面千重翠，月点波心一颗珠", by: "白居易", at: "night", season: "summer", draw: santan },
  { id: "pinghu", name: "平湖秋月", verse: "欲把西湖比西子，淡妆浓抹总相宜", by: "苏轼", at: "night", season: "autumn", draw: pinghu },
];
export const HANGZHOU = [
  { id: "longjing", name: "龙井茶山", verse: "从来佳茗似佳人", by: "苏轼", at: "dawn", season: "spring", draw: longjing },
  { id: "jiuxi", name: "九溪烟树", verse: "重重叠叠山，曲曲环环路", by: "俞樾", at: "day", season: "autumn", draw: jiuxi },
  { id: "manlong", name: "满陇桂雨", verse: "山寺月中寻桂子，郡亭枕上看潮头", by: "白居易", at: "day", season: "autumn", draw: manlong },
  { id: "gongchen", name: "拱宸桥", verse: "烟柳画桥，风帘翠幕，参差十万人家", by: "柳永", at: "dusk", season: "spring", draw: gongchen },
  { id: "qiantang", name: "钱塘江夜", verse: "江南忆，最忆是杭州", by: "白居易", at: "night", season: "summer", draw: qiantang },
];

/** Seen from a lakeside bench: the seat runs along the bottom, the willow is at your side. */
function bench(k, { x }) {
  const { path, line, repeat, rnd, wrap, rect, circle, oval } = k;
  const low = k.phase === "dusk" ? 104 : 54;
  let a = k.sky(150) + (k.phase === "night" ? k.moon(420, 46, 19, x.moon) : k.sun(k.phase === "dusk" ? 372 : 420, low, 19));
  a += '<g class="clouds" opacity=".6">' + path("M470 50q12 -12 30 -6q14 -16 36 -4q20 -3 26 10zM330 78q10 -8 24 -4q12 -10 28 0q12 0 14 4z", "#ffffff") + "</g>";
  a += k.hills(104, 40, "#9db9c0", { step: 126 }) + k.hills(120, 36, "#7ba2a0", { step: 100 }) + k.baochu(592, 92, 0.72) + k.hills(132, 24, "#5d8c7c", { step: 82 }) + k.mist(130, 34, 0.7);
  a += k.water(138, "#4a8f8e");
  // Broken Bridge at the end of the Bai causeway
  const dyke = path("M250 141Q330 136 420 137H452V145H250ZM588 137H840V146H588Z", "#6f9a5c") + path("M250 143H452V146H250ZM588 143H840V147H588Z", "#aaa796");
  const bridge = path("M436 146Q470 140 492 130Q520 116 548 130Q570 140 604 146H543A23 23 0 0 0 497 146Z", "#bdbab0") + line("M494 146A26 26 0 0 1 546 146", "#dcd9ce", 3) +
    line("M438 140Q470 134 492 123Q520 109 548 123Q570 134 602 140", "#dedbd0", 1.8) + repeat(15, (i) => { const t = i / 14; return line(`M${(440 + t * 160).toFixed(1)} ${(140 - 24 * Math.sin(Math.PI * t) ** 1.6).toFixed(1)}v6`, "#dedbd0", 1.3); });
  const kiosk = wrap(596, 142, rect(-8, -16, 1.8, 16, "#8e3f33") + rect(6.2, -16, 1.8, 16, "#8e3f33") + rect(-2.5, -13, 5, 13, "#8d8a82") + k.eave(0, -15.5, 14, 8, "#4b5357") + k.eave(0, -22, 7, 5, "#4b5357"));
  let trees = "";
  [[274, 30], [316, 36], [356, 32], [402, 38], [634, 40], [676, 34], [716, 40], [764, 36]].forEach(([tx, h], i) => (trees += i % 3 === 1 ? k.tree(tx, 140, h, ["#5f9460", "#7dac6a", "#4c7f55"]) : k.willow(tx, 140, h, { ...LEAVES.summer, strands: 26 })));
  const far = trees + dyke + bridge + kiosk;
  a += k.mirror(far, 146, 0.3, 0.75) + far + k.person(515, 117, 0.5, "#f0ead8", "#c8372f") + k.person(526, 117, 0.5, "#4a6fa0") + k.person(470, 136, 0.45, "#c65f5f");
  a += k.phase === "night" ? k.glitter(420, 150, 30, "#fff2c9", 24, 0.6) : k.phase === "dusk" ? k.glitter(372, 150, 40, "#ffe39a", 28, 0.8) : k.glitter(420, 150, 26, "#ffffff", 14, 0.35);
  a += k.ripples(152, 26, "#ffffff", 0.32, 230) + rowBoat(k, 620, 163, 0.42) + rowBoat(k, 474 + x.p * 40, 185, 1);
  // Lotus along the shore, larger towards the bench
  const leaves = Array.from({ length: 58 }, (_, i) => { const u = rnd(0, 1); return [i % 3 ? 548 + u * 270 : 150 + u * 240, 0]; });
  leaves.forEach((p) => { const edge = p[0] > 500 ? (p[0] - 548) / 270 : (390 - p[0]) / 240; p[1] = 210 - rnd(0, 1) * (8 + 32 * Math.min(1, edge * 1.4)); });
  leaves.sort((p, q) => p[1] - q[1]).forEach(([lx, ly], i) => {
    const z = 0.36 + (ly - 168) / 74;
    a += k.lotusLeaf(lx, ly, 24 * z, ["#4d8f5a", "#5fa463", "#3f7d52", "#78b26a"][i % 4], i % 3 ? 0 : 8 * z);
    if (i % 5 === 1) a += line(`M${lx + 6} ${ly}q3 ${-10 * z} 0 ${-20 * z}`, "#4d7a4b", 1.6) + k.lotus(lx + 6, ly - 18 * z, 0.86 * z, i % 2 ? "#f29bb2" : "#f6c4cf");
    if (i % 13 === 5) a += line(`M${lx - 6} ${ly}q-2 ${-8 * z} 1 ${-17 * z}`, "#4d7a4b", 1.4) + wrap(lx - 5, ly - 17 * z, path("M0 2Q-5 -5 0 -13Q5 -5 0 2Z", "#ee8fa8"), z);
  });
  a += `<g transform="translate(566 176)"><g class="firefly" style="animation-duration:9s">${line("M0 0h11", "#c2473a", 1.8)}<path d="M3 0L-1 -6M6 0L9 -6" stroke="#f4fbffcc" stroke-width="2" stroke-linecap="round"/></g></g>`;
  // Stone edge of the path
  a += path("M0 207H800V280H0Z", "#c9c4b4") + rect(0, 207, 800, 3, "#e6e2d5") + repeat(12, (i) => line(`M${34 + i * 68} 210v12`, "#a39e8f", 1)) + repeat(16, (i) => line(`M${rnd(200, 800).toFixed(0)} 208q${rnd(-4, 4).toFixed(1)} -6 ${rnd(-6, 6).toFixed(1)} -11`, "#6f9a5c", 1.4));
  // The willow beside the bench
  a += path("M770 226Q784 214 780 150Q778 60 758 0H806Q800 90 804 150Q806 206 822 226Z", "#5a4634") + line("M785 212Q791 150 786 84M795 216Q797 150 792 50", "#7a6048", 2) + line("M774 30Q734 6 684 10M782 58Q756 24 716 24", "#5a4634", 5);
  a += `<g>${repeat(30, (i) => { const wx = 596 + i * 7.2, len = 34 + 74 * (i / 30) ** 1.2 + rnd(-10, 26); return `<g class="sway" style="animation-delay:-${(i * 0.37).toFixed(1)}s"><path d="M${wx.toFixed(1)} ${(-6 + rnd(0, 10)).toFixed(1)}q${rnd(-7, 3).toFixed(1)} ${(len * 0.5).toFixed(1)} ${rnd(-7, 5).toFixed(1)} ${len.toFixed(1)}" fill="none" stroke="${k.tone(i % 3 ? "#6fa050" : "#a3c866")}" stroke-width="3" stroke-dasharray="5.5 2.6" stroke-linecap="round"/></g>`; })}</g>`;
  // The bench: iron arm at the far end, four long slats, room for one more
  const slat = (y, h, c) => rect(0, y, 768, h, c) + rect(0, y, 768, 1.6, k.mix(c, "#ffffff", 0.32)) + rect(0, y + h - 2, 768, 2, k.mix(c, "#2a170c", 0.4));
  a += rect(0, 219, 776, 61, "#33241a") + slat(221, 9, "#a87448") + slat(232.5, 12, "#b27d4f") + slat(247, 15, "#a87448") + slat(264.5, 19, "#b88356");
  a += repeat(26, (i) => { const row = i % 4; return line(`M${rnd(180, 700).toFixed(0)} ${[225, 238, 254, 273][row]}h${rnd(20, 70).toFixed(0)}`, "#8a5c38", 0.9, 'opacity=".55"'); }) + repeat(4, (i) => circle(748, [225.5, 238.5, 254.5, 273][i], 1.6, "#e2d2b8"));
  a += line("M764 282V214Q764 194 746 194Q732 194 732 205Q732 213 740 213Q746 212 745 206", "#2f3533", 5.5) + line("M764 236Q780 232 780 216Q779 206 771 208", "#2f3533", 4) + line("M762.500 276V215Q762 196 746 195.500", "#6d7875", 1.2);
  a += `<g transform="translate(-66 0)">` + oval(618, 241, 14, 3, "#5d3b22", 'opacity=".45"') + path("M606 216H630L627 240Q618 243 609 240Z", "#f7f3e8") + rect(607, 222, 22, 9, "#7fa45a") + oval(618, 216, 12, 3, "#ddd6c4") + oval(618, 216.4, 9.5, 2.1, "#8a5a2e") + k.smoke(618, 212, 0.62) + "</g>";
  return a + k.flock(62) + k.falling(9, () => path("M0 0q5 -3 11 0q-5 3 -11 0z", "#a3c866"), { from: 380 });
}
/** The hand-sculled sightseeing boat of the lake: cloth canopy on posts, guests inside, boatman at the stern. */
const rowBoat = (k, x, y, s) => {
  const { path, line, repeat, oval, rect, person } = k;
  const canopy = repeat(8, (i) => path(`M${-30 + i * 7.5} -25.5h7.5v3q-3.75 4 -7.5 0z`, i % 2 ? "#f6f1e2" : "#3f7fa0"));
  return k.wrap(x, y, `<g class="ripple">${oval(0, 6, 56, 3.4, "#1c3a40", 'opacity=".25"')}${line("M42 -20L66 6", "#6a4b34", 1.8)}${path("M-58 -6Q-30 3 0 3T58 -9L46 5Q0 11 -44 5Z", "#5b3a25")}${path("M-58 -6Q-30 3 0 3T58 -9L55 -5Q24 6 0 6T-54 -3Z", "#a0693c")}
    ${line("M-27 1V-24M27 0V-24", "#6d4629", 2)}${line("M-9 2V-24M9 2V-24", "#6d4629", 1.4)}${person(-17, 1, 0.92, "#d9705a")}${person(-1, 2, 0.92, "#f0ead8")}${person(16, 1, 0.8, "#6b86b8")}${path("M-50 3Q0 10 50 0L46 5Q0 11 -44 5Z", "#5b3a25")}
    ${path("M-33 -25Q0 -37 33 -25V-23H-33Z", "#f6f1e2")}${canopy}${line("M-33 -25Q0 -37 33 -25", "#3f7fa0", 1.2)}${person(43, -4, 1.12, "#35566a", "#d3aa62")}${line("M43 -14L49 -13", "#35566a", 2.4)}${k.dark ? k.lit(0, -18, 18, "#ffcf7a", 0.8 * k.lamp) + '<circle cy="-19" r="1.800" fill="#ffd98a"/>' : ""}</g>`, s);
};
export const BENCH = [{ id: "bench", name: "湖畔长椅", verse: "最爱湖东行不足，绿杨阴里白沙堤", by: "白居易", at: "day", season: "summer", draw: bench }];

/** Which view the hour and the month call for. */
export const westLakeNow = (phase, month) => {
  const s = SEASON(month);
  if (phase === "dusk") return "leifeng";
  if (phase === "night") return s === "autumn" ? "pinghu" : "santan";
  return { spring: "su", summer: "quyuan", autumn: "pinghu", winter: "duanqiao" }[s];
};
export const hangzhouNow = (phase, month) => {
  if (phase === "night") return "qiantang";
  if (phase === "dusk") return "gongchen";
  if (phase === "dawn") return "longjing";
  return { spring: "longjing", summer: "gongchen", autumn: "manlong", winter: "jiuxi" }[SEASON(month)];
};
export { SEASON };
