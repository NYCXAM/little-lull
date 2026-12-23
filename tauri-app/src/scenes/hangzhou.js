/** Hangzhou, scene by scene. */
import { bench } from "./bench.js";
import { canal, river, stream } from "./canal.js";
import { winterLake } from "./duanqiao.js";
import { villageHouse } from "./homes.js";
import { autumnLake } from "./pavilions.js";
import { softenTowers } from "./stone.js";
import { grove } from "./teagarden.js";
import { detailedTrees, willow } from "./trees.js";
import { causeway, lotus, pools, shore } from "./waterfront.js";

const SEASON = (month) => (month >= 3 && month <= 5 ? "spring" : month >= 6 && month <= 8 ? "summer" : month >= 9 && month <= 11 ? "autumn" : "winter");

function leifeng(k, x) {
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
  a += k.flock(92, "#3a2c3c") + k.willow(782, 214, 150, { c: "#4a5a3c", c2: "#6e7a48" });
  a += path("M678 280Q730 210 800 202V280Z", "#344f42") + k.pine(23, 286, 199, "#2b453b") + k.pine(92, 278, 105, "#344d40") + path("M0 243L62 248 155 280H0Z", "#293f3a");
  return a + k.ripples(203, 15, "#fff0b9", 0.3, 189, 362);
}
const wrapBoat = (k, x, y) => k.boat(x, y, 0.5, { awning: "#5a4030" });

function longjing(k, x) {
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
  a += villageHouse(k, 650, 168, 62, 30, true) + villageHouse(k, 716, 172, 50, 24, true) + k.smoke(698, 128, 0.8) + k.tree(632, 170, 50, ["#5f8b52", "#86ab5f", "#456f45"]) + k.tree(782, 176, 60, ["#4f7d4c", "#7ea35a", "#3d673f"]);
  a += slope((p) => 196 + 16 * Math.sin((p - 260) / 96), "#5c8a48", ["#4c7a40", "#76a552", "#5a8a47"], 7, 16, -10);
  a += slope((p) => 252 - 24 * Math.sin((p - 420) / 170), "#3f6e3c", ["#35633a", "#5c9049"], 3, 24, -10);
  [[440, 206, "#d95f4a"], [470, 212, "#4d7fb0"], [560, 222, "#e0a24a"], [598, 214, "#b55b86"]].forEach(([px, py, c]) => (a += k.person(px, py, 1.12, c, "#e8c988") + k.path(`M${px + 3} ${py - 6}h7l-1 6h-5z`, "#a87a46")));
  a += line("M676 178Q640 204 700 222T664 280", "#d9cba6", 4.500, 'opacity=".75"');
  a += k.flock(54) + (k.phase === "dawn" ? k.mist(190, 46, 0.5) : "") + repeat(3, (i) => `<g transform="translate(${470 + i * 90} ${200 + i * 16})"><g class="firefly" style="animation-delay:-${i * 2}s"><path d="M0 0q-6 -7 -7 0q0 4 7 1q7 3 7 -1q-1 -7 -7 0z" fill="#fff6d6"/></g></g>`);
  return a + k.wrap(700, 150, k.lit(0, 0, 133, k.haze, 0.39) + k.lit(38, 18, 104, k.haze, 0.24), [1, 0.46]);
}

/** Every scene here is drawn with the detailed trees; all but 三潭印月 have hazier pagodas. */
const scene = (draw, haze = true) => (k, { x }) => {
  detailedTrees(k);
  if (haze) softenTowers(k);
  k.willow = (px, y, h, opt) => willow(k, px, y, h, opt);
  return draw(k, x);
};

/** Theme 4, 西湖亭桥. */
export const WEST_LAKE = [
  { id: "duanqiao", name: "断桥残雪", at: "day", season: "winter", draw: scene(winterLake) },
  { id: "su", name: "苏堤春晓", at: "dawn", season: "spring", draw: scene(causeway) },
  { id: "quyuan", name: "曲院风荷", at: "day", season: "summer", draw: scene(lotus) },
  { id: "pinghu", name: "平湖秋月", at: "night", season: "autumn", draw: scene((k, x) => autumnLake(k, shore, x)) },
];
/** Theme 10, 西湖泛舟. */
export const ON_THE_LAKE = [
  { id: "santan", name: "三潭印月", at: "night", season: "summer", draw: scene(pools, false) },
  { id: "leifeng", name: "雷峰夕照", at: "dusk", season: "autumn", draw: scene(leifeng) },
  { id: "bench", name: "湖畔长椅", at: "day", season: "summer", draw: scene(bench) },
];
/** Theme 5, 杭城茶叙. */
export const HANGZHOU = [
  { id: "longjing", name: "龙井茶山", at: "dawn", season: "spring", draw: scene(longjing) },
  { id: "jiuxi", name: "九溪烟树", at: "day", season: "autumn", draw: scene(stream) },
  { id: "manlong", name: "满陇桂雨", at: "day", season: "autumn", draw: scene(grove) },
  { id: "gongchen", name: "拱宸桥", at: "dusk", season: "spring", draw: scene(canal) },
  { id: "qiantang", name: "钱塘江夜", at: "night", season: "summer", draw: scene(river) },
];

/** The scene that suits the hour, for each of the three themes. */
export const westLakeNow = (phase, month) => (phase === "night" ? "pinghu" : { spring: "su", summer: "quyuan", autumn: "pinghu", winter: "duanqiao" }[SEASON(month)]);
export const onTheLakeNow = (phase) => ({ dusk: "leifeng", night: "santan" })[phase] || "bench";
export const hangzhouNow = (phase, month) => {
  if (phase === "night") return "qiantang";
  if (phase === "dusk") return "gongchen";
  if (phase === "dawn") return "longjing";
  return { spring: "longjing", summer: "gongchen", autumn: "manlong", winter: "jiuxi" }[SEASON(month)];
};
export { SEASON };
