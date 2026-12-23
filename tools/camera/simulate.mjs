/** Made-up people in front of a made-up camera. node tools/camera/simulate.mjs */
import { Blinks, Distance, Screens } from "./signals.js";

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const noise = (s) => s * Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd());

/** Blinks close in ~90 ms and open in ~160 ms; frames come late now and then. */
export function blinkRun({ fps, perMinute, usual = 0.12, shake = 0.03, minutes = 4, depth = 0.9 }) {
  const b = new Blinks();
  let next = 1000;
  const starts = [];
  let found = 0;
  let extra = 0;
  const open = new Set();
  for (let t = 1; t < minutes * 60000; t += (1000 / fps) * (0.8 + 0.4 * rnd())) {
    while (t > next) {
      starts.push(next);
      open.add(next);
      next += 600 + (-Math.log(rnd()) * 60000) / perMinute;
    }
    const age = t - (starts.at(-1) ?? -1e9);
    const shape = age < 90 ? age / 90 : age < 250 ? 1 - (age - 90) / 160 : 0;
    if (b.tick(t, Math.min(1, Math.max(0, usual + (depth - usual) * shape + noise(shake))))) {
      const hit = [...open].find((s) => t - s < 600 && t >= s);
      if (hit) {
        open.delete(hit);
        found++;
      } else extra++;
    }
  }
  return { real: starts.length, found, extra };
}

/** Head turns between the screens take 350 ms; `plan` gives [side, seconds] in turn. */
export function lookRun(plan, { fps = 10, minutes = 5, shake = 3, lost = 0.1, angle = 35 } = {}) {
  const s = new Screens(0, angle);
  const time = { main: 0, both: 0, second: 0 };
  let naive = 0;
  let naiveSide = "main";
  let yaw = 0;
  let i = 0;
  let [side, left] = plan(0);
  left *= 1000;
  const step = 1000 / fps;
  const log = [];
  for (let t = 0; t < minutes * 60000; t += step) {
    if ((left -= step) <= 0) {
      [side, left] = plan(++i);
      left *= 1000;
    }
    const goal = side === "second" ? angle : 0;
    yaw += Math.sign(goal - yaw) * Math.min(Math.abs(goal - yaw), (angle * step) / 350);
    const seen = rnd() > (side === "second" ? lost * 2.5 : lost) ? yaw + noise(shake) : null;
    const before = s.mode;
    time[s.tick(t, seen)] += step;
    if (before !== s.mode) log.push([Math.round(t / 100) / 10, s.mode]);
    if (seen !== null && (seen > angle / 2 ? "second" : "main") !== naiveSide) {
      naiveSide = naiveSide === "main" ? "second" : "main";
      naive++;
    }
  }
  return { time, changed: s.changed, naive, log };
}

const back = (a, b) => (i) => (i % 2 ? ["second", b * (0.7 + 0.6 * rnd())] : ["main", a * (0.7 + 0.6 * rnd())]);
export const PLANS = {
  "只看主屏": () => ["main", 999],
  "偶尔瞄一眼副屏（1 秒）": back(20, 1),
  "快速来回，各 1 秒": back(1, 1),
  "来回看，各 2 秒": back(2, 2),
  "来回看，各 4 秒": back(4, 4),
  "对照着抄，主 8 副 3": back(8, 3),
  "副屏看视频，偶尔回头 1 秒": (i) => (i === 0 ? ["main", 20] : i % 2 ? ["second", 45] : ["main", 1]),
  "长时间轮换，各 30 秒": back(30, 30),
};

if (process.argv[1]?.endsWith("simulate.mjs")) {
  const pc = (x) => `${Math.round(100 * x)}%`;
  console.log("眨眼（模拟，每种 8 段，每段 4 分钟）");
  for (const fps of [8, 10, 15, 30]) {
    const cells = [["平时", {}], ["眯着眼", { usual: 0.35 }], ["画面抖", { shake: 0.07 }], ["半眨", { depth: 0.55 }]].map(([name, o]) => {
      const sum = { real: 0, found: 0, extra: 0 };
      for (let k = 0; k < 8; k++) for (const [key, v] of Object.entries(blinkRun({ fps, perMinute: 6 + k * 2, ...o }))) sum[key] += v;
      return `${name} 抓到 ${pc(sum.found / sum.real)} 误报 ${pc(sum.extra / sum.real)}`;
    });
    console.log(`  每秒 ${fps} 帧：`, cells.join("，"));
  }
  console.log("距离（模拟，眼珠宽度带误差）");
  for (const cm of [35, 50, 65, 80]) {
    const d = new Distance();
    const px = (d.focal * 1.17) / cm;
    for (let i = 0; i < 45; i++) d.tick(px + noise(0.4));
    console.log(`  真实 ${cm} cm，眼珠 ${px.toFixed(1)} 像素，算出 ${d.cm.toFixed(0)} cm`);
  }
  console.log("副屏（模拟，每秒 10 帧，5 分钟）");
  for (const [name, plan] of Object.entries(PLANS)) {
    const r = lookRun(plan);
    const all = Object.values(r.time).reduce((a, b) => a + b);
    console.log(`  ${name}：主 ${pc(r.time.main / all)} 平均 ${pc(r.time.both / all)} 副 ${pc(r.time.second / all)}，切换 ${r.changed} 次（跟着头转会切 ${r.naive} 次）`);
  }
}
