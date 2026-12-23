// Learns the page kinds from drawn pages and writes eyecare/core/scene_weights.json.
//   node tools/scenes/train.mjs <drawn pages> <real pages> [--write]
import { writeFileSync } from "node:fs";
import { read } from "./features.mjs";

const args = process.argv.slice(2), save = args.includes("--write");
const [drawn, real] = args.filter((a) => !a.startsWith("--"));
const KINDS = ["代码", "文档", "聊天", "表格", "文章", "图文", "幻灯片", "画面", "画布"];
let seed = 5;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

// The same numbers in the same order as eyecare/core/scenes.py: page_numbers().
export function inputs(r) {
  const avg = (r[26] + r[27] + r[28] + r[29]) / 4, text = r[7];
  return [r[0], r[1], r[2], r[2] - r[0], r[3], r[4], r[6], text, r[10] / Math.max(0.08, text), Math.max(0, r[8]) / 40,
    ...r.slice(18, 26), ...r.slice(26, 30).map((v) => Math.abs(v - avg)), ...r.slice(30, 42), ...r.slice(42, 46)];
}
const HIDDEN = 14;
function train(rows, steps = 900) {
  const d = rows[0].x.length, k = KINDS.length;
  const mean = Array.from({ length: d }, (_, i) => rows.reduce((s, r) => s + r.x[i], 0) / rows.length);
  const std = mean.map((m, i) => Math.max(0.02, Math.sqrt(rows.reduce((s, r) => s + (r.x[i] - m) ** 2, 0) / rows.length)));
  const X = rows.map((r) => r.x.map((v, i) => (v - mean[i]) / std[i])), Y = rows.map((r) => KINDS.indexOf(r.kind));
  const size = (d + 1) * HIDDEN, total = size + (HIDDEN + 1) * k;
  const w = Float64Array.from({ length: total }, () => (rnd() - 0.5) * 0.5), m = new Float64Array(total), v = new Float64Array(total), g = new Float64Array(total);
  const h = new Float64Array(HIDDEN), p = new Float64Array(k);
  for (let t = 1; t <= steps; t++) {
    g.fill(0);
    for (let n = 0; n < X.length; n++) {
      const x = X[n];
      for (let j = 0; j < HIDDEN; j++) { let s = w[j * (d + 1) + d]; for (let i = 0; i < d; i++) s += w[j * (d + 1) + i] * (x[i] + (t % 2 ? 0 : (rnd() - 0.5) * 0.35)); h[j] = Math.tanh(s); }
      let z = 0;
      for (let c = 0; c < k; c++) { let s = w[size + c * (HIDDEN + 1) + HIDDEN]; for (let j = 0; j < HIDDEN; j++) s += w[size + c * (HIDDEN + 1) + j] * h[j]; p[c] = Math.exp(s); z += p[c]; }
      const back = new Float64Array(HIDDEN);
      for (let c = 0; c < k; c++) {
        const e = p[c] / z - (c === Y[n] ? 0.92 : 0.08 / (k - 1)), o = size + c * (HIDDEN + 1);
        for (let j = 0; j < HIDDEN; j++) { g[o + j] += e * h[j]; back[j] += e * w[o + j]; }
        g[o + HIDDEN] += e;
      }
      for (let j = 0; j < HIDDEN; j++) { const e = back[j] * (1 - h[j] * h[j]), o = j * (d + 1); for (let i = 0; i < d; i++) g[o + i] += e * x[i]; g[o + d] += e; }
    }
    const lr = 0.02 * Math.min(1, (steps - t + 1) / (steps * 0.4));
    for (let i = 0; i < total; i++) {
      const gi = g[i] / X.length + 0.0008 * w[i];
      m[i] = 0.9 * m[i] + 0.1 * gi; v[i] = 0.999 * v[i] + 0.001 * gi * gi;
      w[i] -= (lr * m[i]) / (1 - 0.9 ** t) / (Math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-8);
    }
  }
  const f = (a) => Array.from(a, (x) => +x.toFixed(4));
  return { kinds: KINDS, mean: f(mean), std: f(std),
    hidden: Array.from({ length: HIDDEN }, (_, j) => f(w.slice(j * (d + 1), (j + 1) * (d + 1)))),
    out: Array.from({ length: k }, (_, c) => f(w.slice(size + c * (HIDDEN + 1), size + (c + 1) * (HIDDEN + 1)))) };
}
export function guess(net, x) {
  const clip = (v) => Math.max(-3, Math.min(3, v));
  const z = x.map((v, i) => clip((v - net.mean[i]) / net.std[i]));
  const h = net.hidden.map((w) => Math.tanh(z.reduce((s, v, i) => s + v * w[i], w[z.length])));
  const o = net.out.map((w) => Math.exp(h.reduce((s, v, i) => s + v * w[i], w[h.length])));
  const sum = o.reduce((a, b) => a + b);
  return o.map((v) => v / sum);
}
function report(name, rows, predict) {
  const miss = {}; let ok = 0;
  rows.forEach((r, i) => { const p = predict(r, i), best = KINDS[p.indexOf(Math.max(...p))]; if (best === r.kind) ok++; else (miss[r.kind] ??= {})[best] = (miss[r.kind][best] || 0) + 1; });
  console.log(`${name}: ${ok}/${rows.length} = ${Math.round((100 * ok) / rows.length)}%`, JSON.stringify(miss));
}
const load = async (folder, options) => (await read(folder, options)).filter((r) => r.raw.length === 46)
  .map((r) => ({ ...r, site: Number(r.file.split("_")[1]), x: inputs(r.raw) }));
const rows = await load(drawn), light = await load(real);
const dark = (await load(real, { invert: true })).filter((r) => r.kind !== "图文");
const seen = [...light, ...dark];
const WEIGHT = 3; // real pages are few, so they count more
const all = (skip) => [...rows.filter((r) => r.site % 5 !== skip), ...Array.from({ length: WEIGHT }, () => seen.filter((r) => r.site % 5 !== skip)).flat()];
const nets = [0, 1, 2, 3, 4].map((f) => train(all(f), 350));
report("drawn, held out", rows, (r) => guess(nets[r.site % 5], r.x));
report("real pages, other sites only", light, (r) => guess(nets[r.site % 5], r.x));
report("real pages inverted", dark, (r) => guess(nets[r.site % 5], r.x));
for (const cut of [0.5, 0.7, 0.85]) {
  const sure = light.filter((r) => Math.max(...guess(nets[r.site % 5], r.x)) >= cut);
  report(`  at least ${cut} sure (${Math.round((100 * sure.length) / light.length)}% of pages)`, sure, (r) => guess(nets[r.site % 5], r.x));
}
const folds = args.find((a) => a.startsWith("--folds="));
if (folds) writeFileSync(folds.slice(8), JSON.stringify(nets));
const net = train(all(-1), 600);
if (save) writeFileSync("eyecare/core/scene_weights.json", JSON.stringify(net));
