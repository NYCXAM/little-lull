/**
 * Something under each animal's feet that belongs to the scene: a bank, a quay, the edge of the pool.
 * The animal keeps to the corner of the window, not to a spot in the picture, so its ground goes with it.
 * Drawn 272 x 200; the animal stands at x 80 to 160 with its feet on y 40, and the rest runs out of the window.
 */
import { makeKit } from "./kit.js";

const spread = (k, n, draw) => k.repeat(n, (i) => draw(k.rnd(28, 268), k.rnd(56, 100), i));
/** A rounded bank with a lit crest; `more` lies on it. */
const bank = (k, crest, body, deep, more = "") =>
  `<path d="M-6 200Q8 96 44 58Q74 34 122 35Q196 36 278 22V200Z" fill="${k.grad([body, deep], { box: [0, 34, 0, 130] })}"/>` +
  k.path("M20 104Q34 66 62 48Q90 35 122 35Q196 36 278 22V31Q200 47 124 45Q84 46 58 62Q36 78 20 104Z", crest) + more;
const tuft = (k, x, y, s, c) => k.wrap(x, y, k.path("M-7 0Q-9 -9 -13 -13Q-4 -11 -2 -3Q-2 -12 1 -18Q4 -10 3 -3Q6 -10 12 -12Q8 -6 7 0Z", c), s);
const pebble = (k, x, y, r, c) => k.oval(x, y + r * 0.2, r, r * 0.5, k.mix(c, "#20262a", 0.35)) + k.oval(x, y, r, r * 0.46, c);
/** A paved edge above the water: flags on top, courses of stone in front. */
const quay = (k, top, face, joint, more = "") =>
  k.path("M22 200V54L44 33H278V200Z", face) + k.path("M16 56L42 31H278V56Z", top) + k.path("M16 56H278V61H16Z", k.mix(face, "#10181c", 0.3)) +
  k.repeat(6, (i) => k.line(`M${70 + i * 40} 31L${52 + i * 42} 56`, joint, 1)) + k.line("M29 43.500H278", joint, 1) +
  k.repeat(6, (r) => k.line(`M22 ${76 + r * 16}H278`, joint, 1.200) + k.repeat(6, (i) => k.line(`M${46 + i * 44 + (r % 2) * 22} ${61 + r * 16}v15`, joint, 1.200))) + more;
const snowStone = (k, x, y, w) => k.oval(x, y, w, w * 0.56, "#66737b") + k.oval(x - w * 0.1, y - w * 0.16, w * 0.84, w * 0.36, "#828f96") +
  k.path(`M${x - w * 0.86} ${y - w * 0.2}Q${x - w * 0.5} ${y - w * 0.72} ${x} ${y - w * 0.66}T${x + w * 0.84} ${y - w * 0.16}Q${x + w * 0.4} ${y - w * 0.32} ${x} ${y - w * 0.22}T${x - w * 0.86} ${y - w * 0.2}Z`, "#fbfdff");
const leaf = (k, x, y, c, turn) => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn})" d="M0 0q4 -5 9 0q-4 5 -9 0z" fill="${k.tone(c)}"/>`;

const LEDGES = {
  pine: (k) => bank(k, "#4f8a55", "#2f6444", "#17402f",
    tuft(k, 46, 60, 1, "#5f9a5c") + tuft(k, 186, 42, 0.9, "#5f9a5c") + tuft(k, 232, 36, 1.2, "#4f8a55") + pebble(k, 178, 50, 9, "#8a9a90") +
    [[58, 66], [70, 60], [206, 50], [216, 56]].map(([x, y], i) => k.circle(x, y, 2.400, i % 2 ? "#ffd777" : "#fff6de")).join("")),
  sand: (k) => bank(k, "#e08a4a", "#a34a24", "#6d2c17",
    pebble(k, 184, 46, 10, "#c77544") + pebble(k, 200, 51, 6, "#b7673a") + tuft(k, 54, 58, 0.9, "#8a4a22") + tuft(k, 226, 37, 1, "#8a4a22") +
    k.line("M70 74q50 -12 110 -4M92 90q60 -10 130 -8", "#c9683a", 1.400, 'opacity=".7"')),
  longjing: (k) => bank(k, "#86ad5e", "#4f8044", "#2f5a34",
    k.repeat(3, (r) => k.repeat(9, (i) => k.path(`M${20 + i * 30 + r * 9} ${84 + r * 20}q3 -17 16 -17t16 17z`, r % 2 ? "#5c9049" : "#467a40"))) + pebble(k, 180, 47, 9, "#b3ad98") + tuft(k, 218, 40, 0.9, "#76a552")),
  jiuxi: (k) => bank(k, "#87944f", "#5c6b3b", "#38472f",
    pebble(k, 182, 47, 11, "#a3a58a") + pebble(k, 50, 62, 8, "#a3a58a") + spread(k, 22, (x, y, i) => leaf(k, x, y - 8, ["#d37731", "#b5472a", "#e0a13e"][i % 3], i * 47)) + tuft(k, 226, 38, 1, "#839055")),
  manlong: (k) => bank(k, "#9db45e", "#6f8f45", "#4a6a38",
    pebble(k, 184, 47, 10, "#b9b09a") + spread(k, 46, (x, y) => k.circle(x, y - 10, 1.500, "#ffcf4a")) + tuft(k, 52, 59, 1, "#86a552") + tuft(k, 226, 38, 1, "#86a552")),
  gongchen: (k) => quay(k, "#b3ae9e", "#7d7a70", "#5f5c54",
    k.path("M196 44V22Q196 16 203 16T210 22V44Q203 48 196 44Z", "#6d6a62") + k.oval(203, 19, 9, 4, "#8d8a80") + k.line("M197 33q-14 14 -30 13t-28 12", "#a58a5e", 2) +
    k.repeat(8, (i) => k.oval(30 + i * 33, 63, k.rnd(5, 11), 2.200, "#6f8a52"))),
  qiantang: (k) => quay(k, "#8492a6", "#3e4c63", "#2c394f",
    `<path d="M16 58.500H278" stroke="#ffcb71" stroke-width="2" opacity="${(0.35 + k.lamp * 0.6).toFixed(2)}"/>` + k.repeat(5, (i) => k.lit(40 + i * 52, 60, 15, "#ffbf73", 0.2 + k.lamp * 0.5)) +
    k.rect(200, 6, 4, 32, "#26334a") + k.lit(202, 6, 24, "#ffd58c", k.lamp) + '<circle cx="202" cy="6" r="4.500" fill="#ffe7b3"/>'),
  // The pool comes round behind the capybara, with its rim of stones
  onsen: (k) => {
    const water = k.tone("#a3d8d5");
    return k.wrap(150, 48, k.lit(0, 0, 128, water, 1) + k.lit(0, 0, 118, water, 1) + k.lit(20, 0, 108, water, 1), [1, 0.36]) +
      `<path d="M90 14Q170 -4 278 20V66H64Q66 30 90 14Z" fill="${k.grad(["#a9dcd8", ["#a3d8d5", 1], ["#a3d8d5", 0]], { box: [0, 10, 0, 66] })}"/>` +
      [[80, 14, 14], [108, 6, 16], [144, 2, 18], [182, 3, 19], [220, 9, 20], [258, 18, 23]].map(([x, y, w]) => snowStone(k, x, y, w)).join("") +
      `<g class="shimmer">${k.line("M60 52h20M170 44h26M196 56h18M88 60h14", "#ffffff", 1.400, 'opacity=".7"')}</g>`;
  },
  kyoto: (k) => bank(k, "#86a45c", "#5f8049", "#3c5a37",
    pebble(k, 186, 46, 12, "#94969a") + pebble(k, 206, 51, 7, "#77787a") + pebble(k, 50, 62, 8, "#94969a") + spread(k, 12, (x, y, i) => leaf(k, x, y - 8, ["#c8402c", "#e67a3c"][i % 2], i * 53)) + tuft(k, 232, 37, 0.9, "#76984f")),
};

/** The ground for the animal in this scene, or nothing where the picture already offers it a place. */
export function drawLedge(sceneId, phase) {
  const draw = LEDGES[sceneId];
  if (!draw) return "";
  const k = makeKit({ phase, seed: 31 });
  const art = draw(k) + (sceneId === "onsen" ? "" : k.oval(120, 40, 36, 4, "#10181c", 'opacity=".28"'));
  return k.svg(art, "ledge").replace('viewBox="0 0 800 280" preserveAspectRatio="xMaxYMid slice"', 'viewBox="0 0 272 200"');
}
