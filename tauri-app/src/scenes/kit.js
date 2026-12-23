/**
 * Drawing helpers for the landscape scenes (800 x 280 SVG).
 * Everything a scene draws goes through tone(), which tints it for the time of day;
 * lights are drawn with plain colours so they stay bright at night.
 * Animations sit on inner <g> nodes so CSS never replaces an SVG transform.
 */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a, b, t) => {
  const [p, q] = [rgb(a), rgb(b)];
  return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

/** top, middle, horizon, haze, [tint, strength] */
const TIMES = {
  dawn: ["#8fb0cb", "#f0cdbf", "#ffe6c4", "#f6e0d2", ["#eab79c", 0.16]],
  day: ["#8fc3da", "#cfe6e4", "#f6f1d8", "#e4efe6", ["#ffffff", 0]],
  dusk: ["#5d5f92", "#e08a6b", "#ffd08a", "#f0b591", ["#7a3b4a", 0.34]],
  night: ["#0c1734", "#1d3157", "#42597c", "#2c4266", ["#0d1a38", 0.64]],
};

let uid = 0;

/** How far a boat has moved since the scene was composed, `reach` over a whole round. */
export const drift = (x, reach) => (x.p - 0.45) * reach;

export function makeKit({ phase = "day", seed = 84, paused = false, resting = false, progress = 0.4 } = {}) {
  const id = `sc${++uid}`;
  const [skyTop, skyMid, skyLow, haze, [tint, strength]] = TIMES[phase] || TIMES.day;
  let defs = "";
  let n = 0;
  let s = seed;
  const rnd = (a = 0, b = 1) => a + (b - a) * ((s = (s * 16807) % 2147483647) / 2147483647);
  const f = (v) => +Number(v).toFixed(1);
  const repeat = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join("");
  const tone = (c) => (c[0] === "#" && c.length === 7 ? mix(c, tint, strength) : c);
  const wrap = (x, y, art, k = 1, attr = "") => `<g transform="translate(${f(x)} ${f(y)}) scale(${Array.isArray(k) ? k.join(" ") : k})" ${attr}>${art}</g>`;

  /** Vertical (or horizontal) gradient from [colour, opacity?] stops; returns a fill. */
  const grad = (stops, { across = false, lit = false, box = null } = {}) => {
    const key = `${id}g${++n}`;
    const at = box ? `gradientUnits="userSpaceOnUse" x1="${box[0]}" y1="${box[1]}" x2="${box[2]}" y2="${box[3]}"` : `x2="${+across}" y2="${+!across}"`;
    defs += `<linearGradient id="${key}" ${at}>${stops
      .map((st, i) => {
        const [c, o = 1] = [].concat(st);
        return `<stop offset="${f((i / (stops.length - 1)) * 100)}%" stop-color="${lit ? c : tone(c)}" stop-opacity="${o}"/>`;
      })
      .join("")}</linearGradient>`;
    return `url(#${key})`;
  };
  const glowFill = (c, o = 0.9) => {
    const key = `${id}g${++n}`;
    defs += `<radialGradient id="${key}"><stop stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
    return `url(#${key})`;
  };

  const path = (d, c, attr = "") => `<path d="${d}" fill="${tone(c)}" ${attr}/>`;
  const line = (d, c, w = 1, attr = "") => `<path d="${d}" fill="none" stroke="${tone(c)}" stroke-width="${w}" stroke-linecap="round" ${attr}/>`;
  const circle = (x, y, r, c, attr = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${tone(c)}" ${attr}/>`;
  const oval = (x, y, rx, ry, c, attr = "") => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${tone(c)}" ${attr}/>`;
  const rect = (x, y, w, h, c, attr = "") => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${tone(c)}" ${attr}/>`;
  const lit = (x, y, r, c, o = 0.9, attr = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${glowFill(c, o)}" ${attr}/>`;
  const dark = phase === "night" || phase === "dusk";
  const lamp = phase === "night" ? 1 : phase === "dusk" ? 0.75 : phase === "dawn" ? 0.35 : 0.12;

  const sky = (low = 200) => `<path d="M0 0H800V280H0Z" fill="${grad([skyTop, skyMid, skyLow], { lit: true, box: [0, 0, 0, low] })}"/>` + (phase === "night" ? stars() : "");
  const stars = (count = 60, h = 120) => repeat(count, () => `<circle cx="${f(rnd(0, 800))}" cy="${f(rnd(0, h))}" r="${f(rnd(0.4, 1.4))}" fill="#fffbe3" class="mote" style="animation-delay:-${f(rnd(0, 8))}s"/>`);

  /** One soft range of hills, fading into the haze at its foot. */
  const hills = (y, amp, c, { step = 90, fade = 0.75, foot = y + 60, from = -40, to = 840 } = {}) => {
    const pts = [];
    for (let x = from; x <= to + step; x += step * rnd(0.7, 1.3)) pts.push([x, y - amp * rnd(0, 1)]);
    let d = `M${f(from)} ${f(foot)}V${f(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      d += `Q${f(a[0])} ${f(a[1])} ${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
    }
    const last = pts[pts.length - 1];
    return `<path d="${d}L${f(last[0])} ${f(last[1])}V${f(foot)}Z" fill="${grad([c, mix(c, haze, fade)], { box: [0, y - amp, 0, foot] })}"/>`;
  };
  const mist = (y, h, o = 0.6) => `<g class="clouds"><rect x="-40" y="${y - h / 2}" width="880" height="${h}" fill="${grad([[haze, 0], [haze, o], [haze, 0]], { lit: true })}"/></g>`;

  const water = (y, near = "#4f8f95", far = null) =>
    `<rect y="${y}" width="800" height="${280 - y}" fill="${grad([far || mix(skyLow, near, 0.35), near], { box: [0, y, 0, 280] })}"/>`;
  const ripples = (y, count = 26, c = "#ffffff", o = 0.34, from = 0, to = 800) => {
    const set = () => repeat(count, () => { const yy = y + rnd(0, 1) ** 1.5 * (276 - y); return `<path d="M${f(rnd(from, to))} ${f(yy)}h${f(rnd(8, 20) + (yy - y) * 0.35)}" stroke="${c}" stroke-width="${f(0.8 + (yy - y) * 0.012)}" stroke-linecap="round"/>`; });
    return `<g opacity="${o}"><g class="shimmer">${set()}</g><g class="shimmer s2">${set()}</g></g>`;
  };
  /** A column of light on the water under the sun, the moon or a lamp. */
  const glitter = (x, y, w, c, count = 26, o = 0.7) =>
    `<g class="ripple" opacity="${o}">${repeat(count, (i) => { const t = i / count, half = w * (0.25 + t * 0.75) * rnd(0.3, 1); return `<path d="M${f(x - half + rnd(-w, w) * 0.25)} ${f(y + t * (276 - y))}h${f(half * 1.6)}" stroke="${c}" stroke-width="${f(1 + t * 1.6)}" stroke-linecap="round" opacity="${f(0.9 - t * 0.6)}"/>`; })}</g>`;
  /** Mirror of something standing on the water line. */
  const mirror = (art, y, o = 0.24, squash = 0.8) => `<g transform="translate(0 ${f(y * (1 + squash))}) scale(1 -${squash})" opacity="${o}">${art.replace(/ class="[^"]*"|<defs>.*?<\/defs>/gs, "")}</g>`;

  const sun = (x, y, r = 24, c = "#fff1c4") => `<g class="halo">${lit(x, y, r * 3.4, c, 0.6)}</g><circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${c}"/>`;
  /** `age` 0 new, 0.5 full, 1 new again. */
  const moon = (x, y, r = 24, age = 0.5) => {
    const k = Math.cos(age * Math.PI * 2); // 1 new, -1 full
    const right = age < 0.5;
    const d = `M0 ${-r}A${r} ${r} 0 0 ${right ? 1 : 0} 0 ${r}A${f(Math.max(0.1, Math.abs(k) * r))} ${r} 0 0 ${(k > 0) === right ? 0 : 1} 0 ${-r}Z`;
    return `<g class="halo">${lit(x, y, r * 3.2, "#fff4cf", 0.42)}</g><circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="#fff4cf" opacity=".1"/>` + wrap(x, y, `<path d="${d}" fill="#fff6d9"/>`);
  };

  const flock = (y, c = "#2d4551") =>
    `<g class="flock">${[[0, 0], [20, 8], [38, -3], [55, 11], [74, 3]].map(([dx, dy], i) => `<path class="wing" style="animation-delay:-${f(i * 0.23)}s" d="M${dx} ${y + dy}q5 -6 9 0q4 -6 9 0" fill="none" stroke="${tone(c)}" stroke-width="1.6" stroke-linecap="round"/>`).join("")}</g>`;
  const falling = (count, drawOne, { from = 240, to = 800, slow = 12, cls = "leaf" } = {}) =>
    repeat(count, (i) => `<g transform="translate(${f(from + ((i + rnd()) / count) * (to - from))} 0)"><g class="${cls}" style="animation-delay:-${f(rnd(0, slow))}s;animation-duration:${f(slow * rnd(0.8, 1.5))}s">${drawOne(i)}</g></g>`);
  const snowfall = (count = 46) => falling(count, () => `<circle r="${f(rnd(0.8, 2.3))}" fill="#fff" opacity=".9"/>`, { from: 0, slow: 13, cls: "flake" });

  /** Weeping willow. Dashed strokes read as leaves on each strand. */
  const willow = (x, y, h, { c = "#6f9f4e", c2 = "#a5c866", trunk = "#5a4634", strands = 34, bare = false } = {}) => {
    const w = h * 0.62;
    const crown = (i) => { const t = (i / (strands - 1)) * 2 - 1; return [t * w * 0.72 + rnd(-4, 4), -h * (0.98 - Math.abs(t) ** 2.2 * 0.34) + rnd(-4, 4), t]; };
    const layer = (k) => `<g class="sway" style="animation-delay:-${f(k * 1.7)}s">${repeat(strands, (i) => {
      if (i % 3 !== k) return "";
      const [sx, sy, t] = crown(i);
      const len = h * rnd(0.42, 0.8) * (1 - Math.abs(t) * 0.12);
      const bend = t * w * 0.3 + rnd(-3, 3);
      const col = bare ? "#8b8078" : i % 2 ? c : c2;
      return `<path d="M${f(sx * 0.55)} ${f(sy + 4)}Q${f(sx + bend * 0.7)} ${f(sy - 2)} ${f(sx + bend)} ${f(Math.min(-3, sy + len))}" fill="none" stroke="${tone(col)}" stroke-width="${f(bare ? 0.8 : h * 0.021)}" ${bare ? "" : `stroke-dasharray="${f(h * 0.034)} ${f(h * 0.018)}"`} stroke-linecap="round"/>`;
    })}</g>`;
    const wood = path(`M${f(-h * 0.05)} 0Q${f(-h * 0.01)} ${f(-h * 0.4)} ${f(-h * 0.06)} ${f(-h * 0.7)}L${f(-h * 0.28)} ${f(-h * 0.95)}L${f(-h * 0.02)} ${f(-h * 0.78)}L${f(h * 0.06)} ${f(-h)}L${f(h * 0.05)} ${f(-h * 0.74)}L${f(h * 0.3)} ${f(-h * 0.92)}L${f(h * 0.06)} ${f(-h * 0.62)}Q${f(h * 0.03)} ${f(-h * 0.3)} ${f(h * 0.06)} 0Z`, trunk);
    return wrap(x, y, wood + layer(0) + layer(1) + layer(2));
  };
  /** Blossom or foliage tree made of soft clumps. */
  const tree = (x, y, h, colours, { trunk = "#5b4032", dots = 46, clumps = 9, spread = 0.42 } = {}) => {
    const at = () => { const a = rnd(0, 6.28), r = Math.sqrt(rnd()) * h * spread; return [Math.cos(a) * r, -h * 0.68 + Math.sin(a) * r * 0.72]; };
    return wrap(x, y,
      path(`M${f(-h * 0.04)} 0L${f(-h * 0.02)} ${f(-h * 0.42)}L${f(-h * 0.24)} ${f(-h * 0.74)}L${f(0)} ${f(-h * 0.52)}L${f(h * 0.2)} ${f(-h * 0.8)}L${f(h * 0.04)} ${f(-h * 0.4)}L${f(h * 0.05)} 0Z`, trunk) +
      `<g opacity=".88">${repeat(clumps, (i) => { const [a, b] = at(); return circle(a * 0.8, b, h * rnd(0.13, 0.21), colours[i % 2]); })}</g>` +
      repeat(dots, (i) => { const [a, b] = at(); return circle(a, b, h * rnd(0.014, 0.034), colours[i % colours.length]); }));
  };
  const bush = (x, y, w, h, c) => path(`M${f(x - w / 2)} ${f(y)}Q${f(x - w / 2)} ${f(y - h * 0.8)} ${f(x - w * 0.22)} ${f(y - h * 0.86)}Q${f(x)} ${f(y - h * 1.2)} ${f(x + w * 0.2)} ${f(y - h * 0.84)}Q${f(x + w / 2)} ${f(y - h * 0.8)} ${f(x + w / 2)} ${f(y)}Z`, c);
  const pine = (x, y, h, c, snow = false) =>
    wrap(x, y, path("M-3 0V-14H3V0Z", "#4c3527") + [[-10, 26], [-34, 21], [-58, 15]].map(([b, w]) => path(`M0 ${b - 36}L${w} ${b}Q0 ${b - 7} ${-w} ${b}Z`, c) + (snow ? path(`M0 ${b - 36}L${w * 0.72} ${b - 11}Q${w * 0.3} ${b - 19} 0 ${b - 15}Q${-w * 0.36} ${b - 20} ${-w * 0.72} ${b - 11}Z`, "#f7fbff") : "")).join(""), h / 94);

  /** Upturned Chinese eave centred on x with its tips at y. */
  const eave = (x, y, half, rise, c, snow = false) =>
    path(`M${f(x - half)} ${f(y)}Q${f(x - half * 0.62)} ${f(y - rise * 0.25)} ${f(x - half * 0.4)} ${f(y - rise)}H${f(x + half * 0.4)}Q${f(x + half * 0.62)} ${f(y - rise * 0.25)} ${f(x + half)} ${f(y)}Q${f(x)} ${f(y - rise * 0.1 + 2.4)} ${f(x - half)} ${f(y)}Z`, c) +
    (snow ? path(`M${f(x - half * 0.86)} ${f(y - rise * 0.24)}Q${f(x - half * 0.6)} ${f(y - rise * 0.5)} ${f(x - half * 0.42)} ${f(y - rise - 1.4)}H${f(x + half * 0.42)}Q${f(x + half * 0.6)} ${f(y - rise * 0.5)} ${f(x + half * 0.86)} ${f(y - rise * 0.24)}Q${f(x)} ${f(y - rise * 0.55)} ${f(x - half * 0.86)} ${f(y - rise * 0.24)}Z`, "#f8fbff") : "");
  /** Leifeng Pagoda: five broad storeys. */
  const leifeng = (x, y, k = 1, { rim = false } = {}) => {
    let art = rect(-31, -6, 62, 6, "#8d8478") + rect(-27, -10, 54, 4, "#a89c8b");
    let base = -10;
    [24, 21, 18, 15, 12].forEach((half, i) => {
      const h = 13 - i;
      art += rect(-half, base - h, half * 2, h, "#7a4a34");
      art += repeat(5, (j) => `<rect x="${f(-half + 3 + j * ((half * 2 - 6) / 4.4))}" y="${f(base - h + 4)}" width="${f(half * 0.2)}" height="${h - 6}" fill="${mix(tone("#3c2418"), "#ffcf7a", lamp)}"/>`);
      art += rect(-half - 2, base - 2.4, half * 2 + 4, 2.4, "#c9a566");
      art += eave(0, base - h, half + 9, 7, "#4a3a34") + (rim ? `<path d="M${half * 0.4} ${base - h - 7}Q${half * 0.62} ${base - h - 2} ${half + 9} ${base - h}" stroke="#ffd79a" fill="none"/>` : "");
      base -= h + 7;
    });
    art += eave(0, base + 6, 13, 13, "#4a3a34") + rect(-1.1, base - 22, 2.2, 16, "#d9b25a") + circle(0, base - 9, 3, "#e8c66a") + circle(0, base - 15, 2, "#e8c66a");
    return wrap(x, y, (dark ? lit(0, -52, 74, "#ffc36b", 0.34 * lamp) : "") + art, k);
  };
  /** Baochu Pagoda: a slender brick needle. */
  const baochu = (x, y, k = 1) => wrap(x, y, path("M-5 0L-3.4 -40Q0 -47 3.4 -40L5 0Z", "#a98a6e") + repeat(6, (i) => rect(-5 + i * 0.25, -6 - i * 6, 10 - i * 0.5, 1.4, "#7f6550")) + rect(-0.8, -58, 1.6, 14, "#8a7a68") + circle(0, -50, 1.8, "#8a7a68"), k);
  /** One of the three stone lantern towers in the lake. */
  const lantern = (x, y, k = 1) => {
    const glow = 0.25 + lamp * 0.75;
    const hole = (cx, rx) => `<ellipse cx="${cx}" cy="-21" rx="${rx}" ry="3.2" fill="${mix(tone("#4c4a42"), "#ffd98a", glow)}"/>`;
    return wrap(x, y, (dark ? lit(0, -21, 30, "#ffd98a", 0.7 * lamp) : "") +
      path("M-9 0L-7 -8H7L9 0Z", "#8f8c82") + path("M-4 -8L-5 -12H5L4 -8Z", "#7d7a70") +
      path("M-11 -21Q-11 -31 0 -31T11 -21Q11 -12 0 -12T-11 -21Z", "#b3afa2") + hole(-6.5, 1.8) + hole(0, 3) + hole(6.5, 1.8) +
      path("M-14 -30Q-7 -33 -4 -39H4Q7 -33 14 -30Q0 -27 -14 -30Z", "#76736a") + path("M-3 -39Q-5 -44 0 -45T3 -39Z M-1.6 -45Q-2.600 -50 0 -54Q2.600 -50 1.600 -45Z", "#9a968a"), k);
  };
  const person = (x, y, k, coat, hat = null) => wrap(x, y, path("M-3.500 0L-4.500 -10Q0 -15 4.500 -10L3.500 0Z", coat) + circle(0, -14.500, 2.700, "#e9c6a4") + (hat ? path("M-6 -15.500Q0 -21 6 -15.500Z", hat) : path("M-2.900 -14.600Q-3 -18 0 -18T2.900 -14.600Q0 -16.500 -2.900 -14.600Z", "#2b2522")), k);
  /** Rowing boat with an awning and a boatman; it bobs on an inner group. */
  const boat = (x, y, k = 1, { awning = "#7c5a3c", lampOn = true } = {}) =>
    wrap(x, y, `<g class="ripple">` + oval(0, 5, 44, 3, "#1c3a40", 'opacity=".25"') +
      path("M-42 -5Q-20 5 0 5T46 -8L36 6Q0 12 -32 6Z", "#4d3323") + path("M-42 -5Q-20 5 0 5T46 -8L44 -5Q20 8 0 8T-38 -2Z", "#8a6242") +
      path("M-16 0V-10Q0 -25 18 -11V1Q0 5 -16 0Z", awning) + line("M-8 1V-14M0 2V-17M9 1V-15", "#5c412b", 1) +
      (lampOn ? lit(20, -7, 12, "#ffcf7a", lamp) + `<circle cx="20" cy="-7" r="1.900" fill="#ffd98a"/>` : "") +
      person(-29, -1, 0.95, "#3f5a66", "#c9a566") + line("M-27 -9L-47 9", "#6a4b34", 1.500) + "</g>", k);
  /** White wall, dark tiles, stepped gable: a house of the south. */
  const house = (x, y, w, h, { doors = true, lanterns = 0 } = {}) => {
    const roof = h * 0.36;
    let a = rect(0, -h, w, h, "#eeeae0") + rect(0, -h * 0.12, w, h * 0.12, "#b9b4a8");
    a += path(`M-5 ${f(-h)}Q${f(w * 0.1)} ${f(-h - roof * 0.3)} ${f(w * 0.14)} ${f(-h - roof)}H${f(w * 0.86)}Q${f(w * 0.9)} ${f(-h - roof * 0.3)} ${f(w + 5)} ${f(-h)}Z`, "#3f444a") + line(`M${f(w * 0.12)} ${f(-h - roof)}H${f(w * 0.88)}`, "#24282c", 2);
    const cols = Math.max(1, Math.round(w / 17));
    if (doors) a += repeat(cols, (i) => { const wx = (w / cols) * (i + 0.5) - 4.500; return rect(wx - 1, -h * 0.72, 11, h * 0.36, "#5a3c2a") + `<rect x="${f(wx)}" y="${f(-h * 0.69)}" width="9" height="${f(h * 0.3)}" fill="${mix(tone("#6e5a48"), "#ffcd77", lamp * ((i * 7 + Math.round(x)) % 5 ? 0.95 : 0.2))}"/>` + line(`M${f(wx + 4.500)} ${f(-h * 0.69)}v${f(h * 0.3)}`, "#5a3c2a", 0.9); });
    a += repeat(lanterns, (i) => { const lx = (w / (lanterns + 1)) * (i + 1); return `<g class="swing" style="transform-origin:${f(lx)}px ${f(-h)}px">${dark ? lit(lx, -h + 8, 13, "#ff7a4a", 0.7 * lamp) : ""}<path d="M${f(lx)} ${f(-h)}v4" stroke="#3a2a22"/><ellipse cx="${f(lx)}" cy="${f(-h + 8)}" rx="4" ry="4.600" fill="${mix(tone("#c8382c"), "#ff6a3c", lamp * 0.7)}"/></g>`; });
    return wrap(x, y, a);
  };
  const lotus = (x, y, k, c = "#f0a3b4") => wrap(x, y, path("M0 0Q-15 -3 -13 -13Q-6 -10 0 0Q15 -3 13 -13Q6 -10 0 0Z", mix(c, "#ffffff", 0.3)) + path("M0 0Q-11 -8 -6 -19Q-1 -13 0 0Q11 -8 6 -19Q1 -13 0 0Z", c) + path("M0 0Q-5 -11 0 -22Q5 -11 0 0Z", mix(c, "#ffffff", 0.45)), k);
  const lotusLeaf = (x, y, rx, c, stem = 0) =>
    (stem ? line(`M${f(x)} ${f(y)}q3 ${f(stem / 2)} 0 ${f(stem)}`, "#4d7a4b", 1.8) : "") +
    oval(x, y, rx, rx * 0.34, c) + `<path d="M${f(x)} ${f(y)}l${f(-rx * 0.8)} ${f(-rx * 0.1)}M${f(x)} ${f(y)}l${f(rx * 0.75)} ${f(-rx * 0.14)}M${f(x)} ${f(y)}l${f(rx * 0.3)} ${f(rx * 0.28)}M${f(x)} ${f(y)}l${f(-rx * 0.4)} ${f(rx * 0.25)}" stroke="${tone(mix(c, "#e9f5cf", 0.45))}" stroke-width=".8" fill="none"/>`;
  const smoke = (x, y, k = 1, c = "#fffaf0") => wrap(x, y, `<g class="smoke"><path d="M0 0q-10 -8 0 -17t-2 -18" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".55"/></g>`, k);

  return {
    id, phase, dark, lamp, haze, paused, resting, progress, rnd, repeat, tone, mix, wrap, grad, path, line, circle, oval, rect, lit, sky, stars, hills, mist, water, ripples,
    glitter, mirror, sun, moon, flock, falling, snowfall, willow, tree, bush, pine, eave, leifeng, baochu, lantern, person, boat, house, lotus, lotusLeaf, smoke,
    svg: (art, cls = "hero-svg") => `<svg viewBox="0 0 800 280" preserveAspectRatio="xMaxYMid slice" class="${cls}" aria-hidden="true"><defs>${defs}</defs>${art}</svg>`,
  };
}
