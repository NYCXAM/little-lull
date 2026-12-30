/** Rainy window, snowy hot spring, Kyoto garden and space capsule. */

import { capsule } from "./capsule.js";
import { sceneDetails } from "./details.js";
import { garden } from "./studio.js";
import { detailedTrees } from "./trees.js";

function rain(k) {
  const { path, line, repeat, rnd, rect, circle, oval, wrap } = k;
  // Outside: a street seen through wet glass
  const [top, low] = { dawn: ["#7f93a8", "#d8c3bb"], day: ["#8fa3ae", "#c7d2d2"], dusk: ["#4b4f73", "#c78a78"], night: ["#121b31", "#37475f"] }[k.phase];
  const on = Math.max(0.35, k.lamp);
  let a = `<rect width="800" height="280" fill="${k.grad([top, low], { lit: true })}"/>`;
  a += repeat(16, (i) => { const x = 250 + i * 36, h = rnd(50, 128); return rect(x, 206 - h, rnd(28, 46), h, i % 2 ? "#5e7082" : "#71828f", 'opacity=".55"'); });
  a += repeat(12, (i) => { const x = 262 + i * 47, h = rnd(40, 92), w = rnd(38, 54); return rect(x, 212 - h, w, h, i % 2 ? "#4a5a6a" : "#586875", 'opacity=".85"') + repeat(Math.floor(h / 15), (r) => repeat(3, (c) => (rnd() < 0.55 ? `<rect x="${(x + 6 + c * (w / 3.2)).toFixed(1)}" y="${(218 - h + r * 14).toFixed(1)}" width="7" height="8" rx="1" fill="#ffcf83" opacity="${(on * rnd(0.4, 0.9)).toFixed(2)}" ${rnd() < 0.12 ? 'class="winlight"' : ""}/>` : ""))); });
  a += path("M240 212H800V250H240Z", "#3f4b55") + repeat(9, (i) => k.glitter(290 + i * 60, 214, 9, ["#ffc56e", "#ff8f6b", "#8fd0ff"][i % 3], 7, 0.45 * on + 0.1));
  // Street lamps, a tram, umbrellas
  a += [340, 500, 690].map((x) => line(`M${x} 214V148q0 -9 11 -9`, "#2d3740", 2.4) + k.lit(x + 12, 142, 30, "#ffd58c", on * 0.8) + `<circle cx="${x + 12}" cy="142" r="3.400" fill="#ffe7b3"/>`).join("");
  a += `<g class="tram">${wrap(0, 214, rect(0, -31, 92, 25, "#b5493c", 'rx="6"') + rect(0, -14, 92, 4, "#e9dcc4") + repeat(5, (i) => `<rect x="${6 + i * 17}" y="-27" width="13" height="11" rx="2" fill="#ffe0a0" opacity="${0.55 + on * 0.45}"/>`) + circle(18, -4, 5, "#262d33") + circle(74, -4, 5, "#262d33") + line("M46 -31L38 -46H54Z", "#2d3740", 1.2))}</g>`;
  a += [[424, "#d9a441"], [448, "#5f8fc0"], [596, "#c9566a"], [742, "#6aa483"]].map(([x, c], i) => k.person(x, 224, 1.1, "#38444e") + wrap(x, 201, path("M-14 4Q-9 -9 0 -9T14 4Q7 1 0 2T-14 4Z", c), 1 + (i % 2) * 0.12)).join("");
  a += `<g class="rainfall" opacity=".5">${repeat(2, (j) => repeat(56, () => { const x = rnd(230, 830), y = rnd(-280, 0) + j * 280; return `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l-3 ${rnd(9, 17).toFixed(0)}" stroke="#e6f1f7" stroke-width="1"/>`; }))}</g>`;
  // Drops on the pane; a few run down
  a += repeat(70, () => { const x = rnd(262, 790), y = rnd(8, 214), r = rnd(0.9, 3.4); return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${r.toFixed(1)}" ry="${(r * 1.2).toFixed(1)}" fill="#dfeef5" opacity=".34"/><circle cx="${(x - r * 0.3).toFixed(1)}" cy="${(y - r * 0.4).toFixed(1)}" r="${(r * 0.32).toFixed(1)}" fill="#fff" opacity=".85"/>`; });
  a += repeat(9, (i) => `<g transform="translate(${290 + i * 58} 0)"><g class="trickle" style="animation-delay:-${(i * 1.9).toFixed(1)}s;animation-duration:${8 + (i % 4) * 2.500}s"><path d="M0 0V-44" stroke="#eaf5fa" stroke-width="1.400" opacity=".35"/><ellipse rx="2.600" ry="3.600" fill="#eef8fc" opacity=".8"/></g></g>`);
  // Room: frame, curtain, sill
  const wood = "#5d4534", edge = "#7c5f48";
  a += rect(0, 0, 262, 280, "#3a332f") + rect(0, 0, 800, 9, wood) + rect(254, 0, 11, 226, wood) + rect(263, 0, 2, 222, edge) + rect(524, 0, 9, 222, wood) + rect(533, 0, 2, 222, edge) + rect(254, 88, 546, 6, wood) + rect(254, 94, 546, 1.500, edge);
  a += path("M170 0H262Q246 60 254 130T246 224H150Z", "#8d9a94") + repeat(4, (i) => line(`M${184 + i * 20} 0Q${170 + i * 20} 110 ${168 + i * 21} 222`, "#76837d", 2.4)) + path("M800 0H748Q768 60 760 120T772 224H800Z", "#8d9a94") + line("M778 0Q790 110 784 222", "#76837d", 2.4);
  a += rect(0, 220, 800, 60, "#6e523d") + rect(0, 220, 800, 5, "#a07d5e") + line("M0 250H800", "#5d4433", 1);
  // On the sill: books, plant, mug, candle
  a += wrap(302, 222, rect(-34, -9, 68, 9, "#3f6474") + rect(-30, -18, 62, 9, "#b96a4b") + rect(-32, -26, 58, 8, "#d8c393") + rect(-34, -7, 68, 1.500, "#e8dcc4") + rect(-30, -16, 62, 1.500, "#f0e2c8"));
  a += wrap(536, 222, path("M-19 -27H19L14 2H-14Z", "#d8d2c4") + rect(-21, -31, 42, 6, "#ebe6da") + repeat(9, (i) => { const t = -66 + i * 16.500; return `<g transform="rotate(${t} 0 -28)">${path(`M0 -28Q-9 -50 0 ${-68 - (i % 3) * 10}Q9 -50 0 -28Z`, i % 2 ? "#4f7a5c" : "#6a9670")}${line(`M0 -30V${-60 - (i % 3) * 9}`, "#8fb58c", 0.8)}</g>`; }));
  a += (k.dark ? k.lit(444, 196, 74, "#ffb45e", 0.55 * on) : "") + wrap(444, 222, rect(-9, -19, 18, 19, "#efe6d2", 'rx="2"') + line("M0 -19V-23", "#3a332f", 1.2) + `<g class="flame"><path d="M0 -36Q-5 -27 0 -23Q5 -27 0 -36Z" fill="#ffd27a"/></g>`);
  a += wrap(612, 222, circle(20, -13, 8, "none", `stroke="${k.tone("#d9e0dd")}" stroke-width="4"`) + path("M-16 -28H18Q18 0 8 0H-6Q-16 0 -16 -28Z", "#d9e0dd") + oval(1, -28, 17, 4, "#c2cbc7") + oval(1, -27.500, 14, 2.800, "#6b4630") + path("M-10 -16q5 -6 10 0q5 6 10 0", "none", `stroke="${k.tone("#6f8f9a")}" stroke-width="2"`) + `<g class="puffs"><path class="steam" d="M-4 -33q-6 -7 0 -14t0 -12M7 -33q-5 -6 0 -12" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity=".7"/></g>`);
  return a;
}

function onsen(k, { x }) {
  const { path, line, repeat, rnd, rect, circle, oval, wrap } = k;
  let a = k.sky(170) + (k.phase === "night" ? k.moon(452, 48, 21, x.moon) + aurora(k) : k.sun(452, 56, 18, "#fffbe8"));
  a += path("M250 176L392 92L452 124L590 26L640 58L672 46L830 160V190H250Z", "#7f9cb8") + path("M590 26L640 58L672 46L742 96L700 88L676 104L648 82L616 100L590 74L556 96L520 82Z", "#fbfdff") + path("M590 26L616 100L590 74L556 96L520 82Z", "#dfeaf4") + path("M392 92L424 109L404 114L388 106L366 116Z", "#f4f9fd");
  a += k.mist(146, 54, 0.75) + path("M-10 178Q180 140 380 160Q560 176 830 148V290H-10Z", "#e3edf4") + repeat(30, (i) => k.pine(262 + i * 20 + rnd(-6, 6), 170 - Math.sin(i / 5) * 5, rnd(30, 60), "#54786f", true));
  // Inn with lit paper windows
  const pane = k.mix(k.tone("#d8c7a0"), "#ffd98f", Math.max(0.3, k.lamp));
  a += (k.dark ? k.lit(700, 152, 100, "#ffc26a", 0.5 * k.lamp) : "") + wrap(634, 182, rect(0, -44, 140, 44, "#6d4936") + repeat(6, (i) => `<rect x="${6 + i * 22}" y="-37" width="18" height="27" fill="${pane}"/><path d="M${15 + i * 22} -37v27M${6 + i * 22} -28h18M${6 + i * 22} -19h18" stroke="${k.tone("#5a3a2b")}" stroke-width="1"/>`) + path("M-16 -42L22 -72H118L156 -42Z", "#4b5259") + path("M-18 -43L22 -77H118L158 -43Q140 -48 118 -46Q70 -52 22 -46Q0 -49 -18 -43Z", "#fbfdff") + rect(48, -96, 44, 22, "#6d4936") + `<rect x="54" y="-91" width="32" height="13" fill="${pane}"/>` + path("M38 -94L56 -110H84L102 -94Q70 -100 38 -94Z", "#fbfdff")) + k.smoke(744, 74, 1);
  // Rock pool
  a += path("M270 290Q286 214 420 206Q560 196 690 200Q836 204 860 290Z", "#6f7f88") + `<path d="M306 290Q326 226 430 219Q560 209 690 212Q812 216 836 290Z" fill="${k.grad(["#a9dcd8", "#4f9ca3"])}"/>`;
  const stone = (sx, sy, w) => oval(sx, sy, w, w * 0.56, "#66737b") + oval(sx - w * 0.1, sy - w * 0.16, w * 0.84, w * 0.36, "#828f96") + path(`M${sx - w * 0.86} ${sy - w * 0.2}Q${sx - w * 0.5} ${sy - w * 0.72} ${sx} ${sy - w * 0.66}T${sx + w * 0.84} ${sy - w * 0.16}Q${sx + w * 0.4} ${sy - w * 0.32} ${sx} ${sy - w * 0.22}T${sx - w * 0.86} ${sy - w * 0.2}Z`, "#fbfdff");
  a += [[322, 238, 24], [364, 222, 21], [410, 213, 18], [458, 208, 17], [510, 205, 16], [562, 206, 17], [612, 209, 18], [664, 205, 18], [712, 204, 18], [762, 206, 21], [806, 220, 25], [298, 264, 29]].map(([p, q, r]) => stone(p, q, r)).join("");
  a += wrap(500, 236, oval(0, 5, 24, 5, "#3f7f88", 'opacity=".5"') + rect(-22, -3, 44, 6, "#a57a50", 'rx="2"') + path("M-9 -3Q-11 -16 -4 -17H1Q7 -15 6 -3Z", "#e9ecec") + rect(9, -9, 7, 6, "#e9ecec"));
  a += k.ripples(232, 12, "#ffffff", 0.5, 350, 720);
  a += repeat(9, (i) => `<g transform="translate(${370 + i * 45} ${rnd(214, 240).toFixed(0)})"><g class="vapour" style="animation-delay:-${(i * 1.3).toFixed(1)}s"><g transform="scale(1 .5)">${k.lit(0, 0, rnd(30, 48), "#ffffff", 0.5)}</g></g></g>`);
  // Stone lantern and foreground
  const glow = k.mix(k.tone("#6b6a60"), "#ffd98a", Math.max(0.2, k.lamp));
  a += (k.dark ? k.lit(330, 178, 44, "#ffcf7a", 0.8 * k.lamp) : "") + wrap(330, 226, rect(-5, -30, 10, 30, "#8a8f90") + rect(-13, -36, 26, 6, "#9ba0a0") + rect(-10, -52, 20, 16, "#8a8f90") + `<rect x="-6" y="-49" width="12" height="10" fill="${glow}"/>` + path("M-19 -52Q-8 -56 -5 -63H5Q8 -56 19 -52Z", "#767b7c") + path("M-19 -53Q-8 -62 -5 -66H5Q8 -62 19 -53Q8 -57 0 -57T-19 -53Z", "#fbfdff"));
  a += k.pine(792, 200, 124, "#3f655e", true) + k.pine(398, 190, 74, "#4b7168", true) + path("M-10 290V236Q150 214 288 262Q306 274 312 290Z", "#eef4f9") + circle(0, 0, 0.1, "#ffffff");
  return a + line("M660 206l-14 -30m14 30l-2 -34m2 34l12 -26", "#7a5a40", 1.6) + repeat(7, (i) => circle(646 + i * 4.400, 176 + ((i * 7) % 14), 2, "#c8403a")) + k.snowfall(50);
}
const aurora = (k) => `<g class="clouds" opacity=".4"><path d="M250 122Q410 22 540 66T840 34V84Q660 104 540 106Q390 112 250 122Z" fill="${k.grad([["#7ff0c4", 0], ["#7ff0c4", 0.7], ["#8ba6ff", 0]], { lit: true })}"/></g>`;

function kyoto(k, { x }) {
  const { path, line, repeat, rnd, rect, oval, wrap } = k;
  const leaves = { spring: ["#f7bfce", "#fbdbe2", "#ec97b0"], summer: ["#5f9a4e", "#8cbd62", "#45803f"], autumn: ["#c8402c", "#e67a3c", "#9d2a22"], winter: ["#c8402c", "#e67a3c", "#9d2a22"] }[x.season];
  let a = k.sky(160) + (k.phase === "night" ? k.moon(480, 52, 24, x.moon) : k.sun(480, 58, 18));
  a += k.hills(112, 42, "#8fa9a0", { step: 116 }) + k.hills(136, 34, "#6b8f7c", { step: 88 }) + k.mist(140, 36, 0.7);
  // Five-storey pagoda beyond the wall
  a += wrap(636, 152, repeat(5, (i) => rect(-15 + i * 1.500, -13 - i * 17, 30 - i * 3, 12, "#7a4433") + `<rect x="${-8 + i}" y="${-11 - i * 17}" width="${16 - i * 2}" height="7" fill="${k.mix(k.tone("#4a2a20"), "#ffcf7a", k.lamp * 0.8)}"/>` + path(`M${-30 + i * 2.300} ${-11 - i * 17}Q${-16 + i} ${-15 - i * 17} ${-13 + i} ${-20 - i * 17}H${13 - i}Q${16 - i} ${-15 - i * 17} ${30 - i * 2.300} ${-11 - i * 17}Q0 ${-14 - i * 17} ${-30 + i * 2.300} ${-11 - i * 17}Z`, "#3f3a3a")) + rect(-1, -116, 2, 30, "#b08d4a") + repeat(4, (i) => rect(-3.500, -112 + i * 5, 7, 1.400, "#b08d4a")), 0.96);
  a += repeat(15, (i) => k.bush(286 + i * 38, 166, 52, rnd(18, 36), i % 2 ? "#4f7a55" : "#648d5e"));
  a += rect(-10, 156, 850, 26, "#d9cdb4") + rect(-10, 152, 850, 7, "#4c4a48") + rect(-10, 159, 850, 2, "#35322f") + line("M-10 176H840", "#b9a98c", 1.500);
  // Raked gravel and rock islands
  a += path("M-10 182H840V290H-10Z", "#e3dcca") + repeat(15, (i) => line(`M-10 ${188 + i * 6 + i * i * 0.13}H840`, "#c7bda6", 1 + i * 0.06));
  const isle = (cx, cy, w, art) => repeat(4, (i) => `<ellipse cx="${cx}" cy="${cy}" rx="${w + 9 + (3 - i) * 8}" ry="${(w + 9 + (3 - i) * 8) * 0.3}" fill="${k.tone("#e3dcca")}" stroke="${k.tone("#c1b69d")}" stroke-width="1.300"/>`) + oval(cx, cy, w, w * 0.26, "#6f8f4e") + art;
  const rock = (cx, cy, w, h) => path(`M${cx - w / 2} ${cy}Q${cx - w * 0.46} ${cy - h * 0.8} ${cx - w * 0.1} ${cy - h}Q${cx + w * 0.3} ${cy - h * 0.9} ${cx + w / 2} ${cy}Z`, "#77787a") + path(`M${cx - w * 0.36} ${cy - h * 0.3}Q${cx - w * 0.3} ${cy - h * 0.8} ${cx - w * 0.06} ${cy - h * 0.9}L${cx + w * 0.02} ${cy - h * 0.3}Z`, "#94969a");
  a += isle(470, 218, 44, rock(456, 220, 30, 34) + rock(484, 222, 26, 19)) + isle(604, 246, 34, rock(604, 248, 40, 22));
  // Lantern, bamboo water spout, maple
  const glow = k.mix(k.tone("#6b6a60"), "#ffd98a", Math.max(0.2, k.lamp));
  a += path("M664 290Q672 214 730 204Q790 196 840 204V290Z", "#5f8049") + (k.dark ? k.lit(650, 172, 46, "#ffcf7a", 0.85 * k.lamp) : "") + wrap(650, 218, rect(-5, -28, 10, 28, "#8d8f88") + rect(-14, -34, 28, 6, "#a0a29a") + rect(-10, -50, 20, 16, "#8d8f88") + `<rect x="-6" y="-47" width="12" height="10" fill="${glow}"/>` + path("M-22 -49Q-9 -53 -6 -61H6Q9 -53 22 -49Q0 -52 -22 -49Z", "#74766f") + path("M-3 -61Q-4 -67 0 -70Q4 -67 3 -61Z", "#8d8f88"));
  a += wrap(752, 246, oval(-26, 8, 24, 8, "#7c7d7a") + oval(-26, 5, 18, 5, "#5f9ca2") + line("M14 12V-22", "#7fa05a", 5) + `<g class="spout" style="transform-origin:8px -8px">${line("M30 -15L-16 -3", "#8fb068", 7) + line("M30 -16L-14 -5", "#b7d08a", 2)}</g>` + line("M-17 -1Q-21 2 -22 6", "#dff3f3", 1.800));
  a += k.tree(790, 228, 172, leaves, { dots: 150, clumps: 16, spread: 0.46, trunk: "#4c382d" }) + k.tree(396, 184, 74, leaves, { dots: 50 });
  // Veranda in the foreground, where the visitor sits
  a += path("M-10 290V252H452L520 290Z", "#8a6345") + path("M-10 252H452L460 257H-10Z", "#b98d63") + repeat(4, (i) => line(`M${-10} ${264 + i * 8}H${474 + i * 14}`, "#6e4c34", 1)) + rect(268, 0, 12, 254, "#5a3f2d") + rect(278, 0, 2, 254, "#7c5a41") + rect(-10, 0, 850, 8, "#5a3f2d");
  a += wrap(366, 254, oval(0, 2, 36, 5, "#5a3f2d", 'opacity=".5"') + rect(-30, -4, 60, 5, "#3c2a22", 'rx="2"') + path("M-14 -4Q-20 -22 -2 -22T12 -4Z", "#4a4f50") + line("M-12 -20Q-2 -34 9 -20", "#4a4f50", 2) + path("M17 -4L15 -13H27L25 -4Z", "#c7d3c2") + `<g class="puffs"><path class="steam" d="M21 -16q-4 -5 0 -10t0 -8" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/></g>`);
  return a + k.falling(16, (i) => path(x.season === "spring" ? "M0 0q4 -5 8 0q-4 4 -8 0z" : "M0 0l3 -5 1 4 5 -2 -2 4 4 2 -5 1 0 4 -3 -3 -4 2 1 -4z", leaves[i % 3]), { from: 400 });
}

const wooded = (draw) => (k, env) => {
  detailedTrees(k);
  return draw(k, env);
};

export const PLACES = [
  { id: "rain", name: "雨天窗边", at: "dusk", draw: (k) => rain(k) + sceneDetails(6) },
  { id: "onsen", name: "雪山温泉", at: "night", draw: wooded((k, env) => onsen(k, env) + sceneDetails(7)) },
  { id: "kyoto", name: "京都庭院", at: "day", season: "autumn", draw: wooded((k, env) => kyoto(k, env) + sceneDetails(8) + garden(k)) },
  { id: "capsule", name: "太空舱", at: "day", draw: capsule },
];
