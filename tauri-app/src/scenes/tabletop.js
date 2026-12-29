/** The table under the window of the night train, one function per object. `t` holds the tools of the compartment. */

// ---- wood ----
/** The planks: quiet joints and a bevel along the front edge. */
function wood(t) {
  const { w, p, r, dim, wash, solid, pen, walnut, define, clip, inside } = t;
  define(clip("table", r(260, 213, 540, 56, "#ffffff")));
  const joints = "M341 213l-26 56M428 213l-14 56M512 213l-2 56M607 213l13 56M699 213l28 56M771 213l39 56";
  const dark = "#42231b", light = "#edb477";
  const knot = "M-23 19C-13 3-18-2-6-5Q2-7 9-18M-17 17C-11 6-13-3-4-3S6-9 12-15M-9 0C-5-4 10-2 7 1S-6 4-9 0ZM-4 1q3-2 7-1M-7 15C0-3 10 12 17-13";
  return r(260, 213, 540, 67, wash("#56382e", "#98603f", "#75442f")) +
    inside("table",
      p("M341 213h87l-14 56h-99ZM512 213h95l13 56H510ZM699 213h72l39 56h-83Z", solid(light), dim(.062)) +
      p("M428 213h84l-2 56h-96ZM771 213H810V269Z", solid(dark), dim(.045)) +
      pen(joints, dark, .88, dim(.43)) + w(.85, 0, pen(joints, light, .55, dim(.29))) +
      pen("M284 213q-8 17-34 48M301 213q-16 19-39 56M324 234q-4 15-22 35M351 213q-10 29-24 56M388 213q-5 21-18 56M472 213l-7 56M567 213q1 35 8 56M624 213q5 24 17 56M654 213q7 22 12 28t11 28M686 213q6 21 27 56M721 213l9 14M766 213q10 22 37 56", dark, .47, dim(.28)) +
      pen("M292 213q-8 20-36 56M295 246q-10 15-18 23M318 213l-6 9M376 213l-20 56M452 213l-10 56M534 213l3 56M641 213q13 45 19 56M677 213q9 26 26 56M734 247l12 22M757 213q7 17 33 52", light, .36, dim(.27)) +
      w(304, 231, pen(knot, dark, .54, dim(.34))) +
      w(750, 237, pen(knot, dark, .46, dim(.32)), [-1.15, .85])) +
    r(260, 269, 540, 11, walnut) +
    r(260, 268, 540, 2.4, wash("#935b39", "#d69a61", "#77412d")) +
    pen("M263 269h37m6 0h9M356 268.9q51 .4 86 0M471 269h19m6 0h53M618 269h39M737 269h31", "#ffdaa0", .42, dim(.48));
}

// ---- linen ----
/** A linen runner with a narrow woven border, and the lamplight on it. */
function linen(t) {
  const { L, n, w, p, r, f, dim, wash, silk, solid, pen, pool, umber, define, clip, inside } = t;
  const front = "M336 258Q368 253 397 255T451 256Q477 254 496 255T547 255";
  const cloth = front + "L520 217Q468 217 442 219Q391 216.8 353 219Q346 237 336 258Z";
  const ridge = silk(["#644430", 0], ["#704831", .17], ["#ffe5b9", .24], ["#ffe5b9", 0]);
  const flax = "#f6dfbb", seam = "#78503b";
  const threads = n(42, i => `M${354 + i * 47 % 161} ${f(220 + i * 13 % 33 + Math.sin(i))}h${f(1.6 + Math.sin(i * 4))}`);
  const fringe = n(19, i => `M${f(353.5 - .86 * i)} ${220 + 2 * i}q-2 .6 ${f(-4 + Math.sin(i))} ${f(.7 * Math.cos(i))}`);
  define(clip("linen", p(cloth, "#fff")));
  return w(.6, 1.4, p(cloth, solid(umber), dim(.43))) +
    pen(fringe, "#b29370", .68) + w(0, .54, pen(fringe, flax, .27)) +
    pen(front, seam, 1.55) +
    p(cloth, wash("#b69b7b", "#c3aa88", "#ad9275")) +
    inside("linen",
      pen(threads, flax, .29, dim(.37)) +
      w(1, 1.3, pen(threads, seam, .21, dim(.24))) +
      `<g transform="translate(384 218) skewX(-26)">${p("M0 0Q-2 22-9 39H5Q3 17 0 0Z", ridge)}</g>` +
      `<g transform="translate(447 218) skewX(34)">${p("M0 0Q4 17-6 39H10Q9 23 0 0Z", ridge)}</g>` +
      pen("M366 256Q380 240 384 218M449 219Q471 240 474 256", flax, .64, dim(.22)) +
      w(0, -3.6, pen(front, seam, 1.12, dim(.42))) +
      pen("M359 218Q351 239 341 254", seam, 1, dim(.46)) +
      w(0, -2, pen(front, seam, .85, dim(.35))) +
      w(0, -2, pen(front, flax, .64, 'stroke-dasharray=".4 1.4 .35 1.6"')) +
      pen("M355 220L339 256", flax, .63, 'stroke-dasharray=".4 1.2"') +
      r(471, 216, 77, 43, silk(["#56311f", 0], ["#56311f", .16], ["#56311f", .46]))) +
    pool(427, 236, 107, 26, "#ff9136", .76 * L) +
    pool(405, 236, 74, 21, "#ffcf72", .94 * L) +
    pool(401, 261, 7, 8, "#ffb058", .23 * L) +
    pool(400, 191, 46, 54, "#ffa342", .17 * L);
}

// ---- lamp ----
/** The outline of the glass shade from a little above; the middle of its mouth is at (0, 0). */
export const SHADE = "M0-29.3C14-29.3 28-25.5 33.4-17.7C35.4-14.6 35-13 37-10.5C40-6.8 42-3.5 42 0A42 10 0 0 1-42 0" +
  "C-42-3.5-40-6.8-37-10.5C-35-13-35.4-14.6-33.4-17.7C-28-25.5-14-29.3 0-29.3Z";

/** The brass reading lamp; its foot stands at (400, 235). */
function lamp(t) {
  const { L, w, p, o, f, lit, dim, silk, wash, solid, pen, pool, umber, metal, walnut } = t;
  const brass = silk("#79462e", "#c68b50", "#f2bf78", "#bf8249", "#965630", "#603724", "#a16b43");
  const pale = "#ffdc99", dark = "#603726";
  const ring = (y, a) => w(0, y,
    p("M-5-1Q0 .4 5-1V.6Q0 2-5 .6Z", brass) +
    pen("M-5-1Q0 .4 5-1", pale, .36, dim(.78)) +
    pen("M-5 .6Q0 2 5 .6", dark, .43), a);

  const gleam = silk([pale, 0], [pale, .78], [pale, .35], [pale, 0]);
  const amber = silk(["#ffb456", 0], ["#ffd084", .86], ["#ffb456", 0]);

  // Felt sole, flat plate and rounded moulding.
  const foot = pool(-5, 87, 45, 9, umber, .65) +
    o(0, 82, 31, 8.5, solid("#392823")) +
    p("M-30.8 79V81A30.8 8.4 0 0 0 30.8 81V79Z", brass) +
    o(0, 79, 30.8, 8.4, walnut) +
    pen("M-30.8 79A30.8 8.4 0 0 0 30.8 79", gleam, .55) +
    o(0, 78.7, 28.6, 7.9, brass) +
    o(0, 78, 28.6, 7.9, wash("#73432e", "#c48a53", "#73412b")) +
    o(0, 78, 25.6, 7, walnut) +
    pen("M-27.8 78A27.8 7.65 0 0 0 27.8 78", gleam, .75) +
    p("M-24 78C-23 75-8 76-5 63H5C8 76 23 75 24 78A24 6.6 0 0 1-24 78Z", brass) +
    p("M-23 79C-13 76-8 72-5 65Q-8 76-16 82Z", gleam, dim(.67)) +
    ring(64, 1.17);

  // Turned knuckle and tapered tube.
  const tube = "M-3.8 51L-2.8 4H2.8L3.8 51Z";
  const stem = p(tube, silk("#925931", "#db9c55", "#f9ca83", "#d89b54", "#b37641",
      "#91532e", "#70422d", "#bf8651", "#855134")) +
    p(tube, wash(["#ffca72", .67 * L], ["#ffac47", .15 * L], ["#ffac47", 0])) +
    p("M-4.8 64C-9 57-4 57-3.8 51H3.8C4 57 9 57 4.8 64Q0 66-4.8 64Z", brass) +
    p("M-2 55Q-4.9 59-2.8 63Q-3.5 59-2 55Z", gleam) +
    ring(51, .97) + ring(54, 1.05) + ring(15, .85) +
    pen("M-3.6 48Q0 49 3.6 48M-3 19Q0 20 3 19", dark, .29, dim(.7));

  // Ball chain and fluted weight.
  const chain = pen("M26 1V31", "#ac7241", .35) +
    pen("M26 2V30", "#dfa861", 1.08, 'stroke-dasharray=".05 1.53"') +
    pen("M25.82 1.82V30", pale, .39, 'stroke-dasharray=".05 1.53"') +
    p("M25 30H27C27 32 29 32 28.5 35L27.7 38Q26 39 24.3 38L23.5 35C23 32 25 32 25 30Z", brass) +
    pen("M24.3 33L24.9 37M26 33V37.5M27.7 33L27.1 37", dark, .43) +
    pen("M24 32.6Q26 33 28 32.6M24.5 37.6Q26 38 27.5 37.6", pale, .32);

  // Cased glass with shallow flutes, seen from above like the foot: `on` places a point of its round.
  const on = (turn, radius, height) =>
    `${f(radius * Math.sin(turn))} ${f(radius * .24 * Math.cos(turn) - height * .815)}`;
  const flute = turn => `M${on(turn, 9, 32)}C${on(turn, 21, 31)} ${on(turn, 32.5, 27)} ${on(turn, 35.5, 16)}` +
    `C${on(turn, 37.5, 9)} ${on(turn, 41, 7)} ${on(turn, 42, 0)}`;
  const ribs = [-1.36, -1.04, -.71, -.36, .02, .39, .74, 1.07, 1.38].map(flute).join("");
  const level = (radius, height) =>
    `M${on(-1.5, radius, height)}A${radius} ${f(radius * .24)} 0 0 0 ${on(1.5, radius, height)}`;
  const glass = p(SHADE, wash("#123a35", "#256f58", "#4c8f5d", "#2c664b")) +
    p(SHADE, silk(["#0d2b2d", .62], ["#123a37", .2], ["#9ad9a4", .13], ["#123a37", .1], ["#0d2b2d", .6])) +
    pool(0, -4, 36, 13, "#e2da78", .5 * L) +
    pen(ribs, wash(["#113934", 0], ["#164038", .42], ["#183e33", .12]), 1.5) +
    w(-.6, 0, pen(ribs, wash(["#c0daa0", .1], ["#c4e19c", .5], ["#e6e39a", .22]), .66)) +
    p("M-34-14.5C-31-22-23-26.5-11-27.6C-19-24-25-19-28-11Q-31-10-34-14.5Z",
      wash(["#daefcf", 0], ["#daefcf", .42], ["#c1e4c9", 0])) +
    p("M12-27.4Q28-25 33-15.5Q26-22.5 13-24.8Z",
      wash(["#c9e8ec", 0], ["#c9e8ec", .3 - .16 * L], ["#acd6dc", 0])) +
    pen(level(41, 3.4), "#123a31", .5, dim(.6)) +
    w(0, .7, pen(level(41.4, 2.9), amber, .6, dim(.16 + .5 * L)));

  // Vented gallery and finial.
  const cap = p("M-10-29Q-10-32-4-33H4Q10-32 10-29Q0-26-10-29Z", brass) +
    pen("M-7-30.5l-.3 1M-4-31l-.2 1.8M-1-31v2M2-31v2M5-31l.2 1.6M7.6-30.4l.3 1", dark, .83) +
    pen("M-10-29Q0-26 10-29", metal, .86) +
    p("M-4-32Q-1-33-2-34C-4-38 4-38 2-34Q1-33 4-32Q0-30-4-32Z", brass) +
    pen("M-1.55-35Q-1.5-36-.4-36.18M-4-32Q-1-31 1-31.4", pale, .42);

  // The rolled lip hides the bulb; its under edge catches the light.
  const lip = p("M-42.3-.4A42.3 10.2 0 0 0 42.3-.4V1.2A42.3 10.4 0 0 1-42.3 1.2Z", brass) +
    pen("M-42-.3A42 10.1 0 0 0 42-.3", gleam, .42) +
    pen("M-41.6 1.6A41.6 10.3 0 0 0 41.6 1.6", dark, .4, dim(.8)) +
    pen("M-37 6.2A41.6 10.3 0 0 0 37 6.2", amber, .55, dim(.15 + .8 * L));

  return w(400, 152, foot + stem + chain +
    lit(0, 9, 34, "#ff8938", .3 * L) + pool(0, 14, 24, 13, "#ffac50", .4 * L) + w(0, -3, glass + w(0, 2, cap) + lip));
}

// ---- vase ----
/** A cutting in a little celadon vase. */
function vase(t) {
  const { w, p, o, dim, silk, solid, pen, pool, umber, L } = t;
  const jade = silk("#314b48", "#668675", "#a6b89c", "#657c64");
  const deep = solid("#294940"), clay = solid("#b89770");
  const leaf = silk("#3d6046", "#91a65c");
  const rim = "#f5c780";
  return w(328, 235,
    pool(-16, 4, 34, 6, umber, .58) + o(-1, 0, 10, 2.8, solid(umber), dim(.54)) +
    p("M-7-2v2a7 2 0 0 0 14 0v-2Z", clay) +
    p("M-7-28C-5-18-14-18-12-8Q-11-3-7-1A7 2 0 0 0 7-1C16-9 11-13 8-19Q6-23 7-28Z", jade) +
    p("M-7-28a7 2 0 0 0 14 0v3q-6 3-14 0ZM-11-6Q0 2 11-6Q8 1 0 1T-11-6Z", deep, dim(.47)) +
    pen("M-6.7-.1Q0 3.1 6.7-.1M-6-2Q0 .7 6-2", "#604931", .45, dim(.58)) +
    pen("M-7-24q6 3 14 0M-11.8-10Q0-4 12-10", "#d7a964", .74) +
    pen("M-9-15l4 2 3-2 4 1 2-4m-6 3-1-3-3-2M2-14l2 3 4-1 2 2M4-11l-2 5-4 1-1 2M-9-7l4-2 3 4", "#25473e", .18, dim(.27)) +
    pen("M-6-22C-6-18-11-16-11-11M-9-14l1-2", "#cdf0e9", .59, dim(.38 - .17 * L)) +
    pen("M6.6-23C7-17 15-12 10-6M9-14l1 2", rim, .82, dim(.48 + .32 * L)) +
    pool(6, -15, 5, 7, "#ffda91", .12 + .19 * L) +
    o(0, -28, 7.5, 2.1, jade) + o(0, -28, 6, 1.7, deep) +
    p("M-3-36Q-14-32-19-41Q-9-43-3-36M0-49Q-11-51-10-65Q-2-60 0-49M6-43Q10-56 21-57Q18-46 6-43", deep) +
    pen("M0-26.6Q0-53 12-71M-2-26.7Q-5-42-13-54M1-37Q11-44 18-46M3-51L-6-57M-5-37L-9-42M4-44L9-48", "#627947", 1.05) +
    p("M-6-39C-16-39-15-48-23-49Q-10-51-6-39ZM-10-49Q-20-53-18-61Q-10-59-10-49ZM-4-56Q-14-55-17-64C-8-63-6-63-4-56ZM8-42C13-52 19-48 24-51Q20-42 8-42ZM4-53Q4-61 14-66Q14-56 4-53ZM8-64C3-72 11-73 16-79Q18-69 8-64Z", leaf) +
    p("M-6-39Q-13-39-16-44L-23-49Q-12-50-6-39M-4-56Q-14-55-17-64Q-8-60-4-56", silk("#89a35f", "#486a46")) +
    p("M-22-49Q-12-47-6-39Q-15-39-22-49M8-42Q19-48 24-51Q20-42 8-42M8-64L16-79Q18-69 8-64", deep, dim(.32)) +
    pen("M-6-39Q-11-46-21-49M-10-49L-17-59M-4-56L-15-63M8-42L22-50M4-53L13-64M8-64Q10-71 15-77", "#c4d28a", .39) +
    pen("M-12-45l-1-3m1 3h-4M-10-60l-1-2M15-46l4 .3M9-59l3-1M11-70l3-2m-3 2v-3", "#d4da9d", .22) +
    pen("M-7.4-28a7.4 2.1 0 0 0 14.8 0", rim, .69));
}

// ---- teaGlass ----
/** Black tea, a spoon and a lemon wheel in a metal holder. */
function teaGlass(t) {
  const { L, n, w, p, o, f, dim, wash, silk, pen, pool, umber } = t;
  const silver = silk("#78604b", "#f6dca4", "#ae9271", "#857365", "#d1bc96", "#635044");
  const tea = silk("#913e1b", "#de812a", "#ad501e", "#75311a", "#59261c");
  const cream = "#ffe7b1", bronze = "#71472d";
  const arc = y => `M-17 ${y}a17 4.8 0 0 0 34 0`;
  const beads = n(25, i => {
    const a = (i - 12) * .12;
    return `M${f(17 * Math.sin(a))} ${f(-21.7 + 4.8 * Math.cos(a))}h.05`;
  });

  // Pierced leaves follow the curvature of the sleeve.
  const holes = n(7, i => {
    const a = (i - 3) * .41, b = Math.cos(a);
    const x = f(15.35 * Math.sin(a)), y = f(-13.4 + 4.6 * b);
    const u = f(2.6 * b), v = f(4.3 * b);
    return `M${x} ${f(y - 5.4)}c0 2.3 ${v} 3.4 ${u} 6.6Q${x} ${f(y + 4.1)} ${x} ${f(y + 5.4)}q0-1.3 -${u}-4.2C${f(x - v)} ${f(y - 2)} ${x} ${f(y - 3.1)} ${x} ${f(y - 5.4)}Z`;
  });
  const veins = n(7, i => {
    const a = (i - 3) * .41;
    return `M${f(15.35 * Math.sin(a))} ${f(-8 + 4.6 * Math.cos(a))}v-4.7l${f(1.6 * Math.cos(a))}-2.2`;
  });
  const scrolls = n(6, i => {
    const a = (i - 2.5) * .41, b = Math.cos(a);
    const x = f(15.35 * Math.sin(a)), y = f(-13.4 + 4.6 * b);
    return `M${x} ${y}c0-2 -${f(2.7 * b)}-3 -${f(1.5 * b)}-4.7s${f(3.5 * b)}-.5 ${f(2.6 * b)} .6q-${f(.8 * b)} .9 -${f(1.2 * b)}-.1`;
  });

  // A rolled handle with a thumb ledge.
  let art = pool(17, 5, 36, 8, umber, .62) + pool(1, 1, 22, 6, umber, .85) +
    pool(23, 5, 16, 5, "#ff872a", .74 * L) +
    pool(24, 5, 8, 2.5, "#ffda79", .85 * L) +
    p("M14-26C37-34 34-3 15-4V-9C28-8 31-26 15-21Z", silver) +
    pen("M16-21C30-26 29-9 17-9M30-18Q30-8 19-5", bronze, .83) +
    pen("M17-26Q26-28 29-21M18-8Q24-8 26-13", cream, .52) +
    p("M15-25Q20-30 25-28Q28-26 23-25L16-23Z", silver) +
    pen("M17-25Q21-28 24-27.6", cream, .49);

  art += pen("M-17-23a17 4.8 0 0 1 34 0", silver, .88) +
    p("M16-24L19-24 18-19 16-18ZM16-10L19-9 18-5H16Z", silver);

  // Back wall and the tea below the meniscus.
  art += p("M-16-42a16 4.5 0 0 1 32 0V-5a16 4.5 0 0 1-32 0Z",
      silk(["#ffe0a1", .45], ["#fce9bb", .08], ["#829592", .32])) +
    pen("M-16-42a16 4.5 0 0 1 32 0M-15-41.8a15 4.2 0 0 1 30 0", "#edd4a3", .5) +
    p("M-15-35V-5A15 4.2 0 0 0 15-5V-35Z", tea) +
    pool(-6, -26, 10, 17, "#ffae38", .58 * L) +
    o(0, -35, 15, 4.2, wash("#864222", "#c66820", "#efa43b")) +
    pen("M-15-35a15 4.2 0 0 0 30 0", "#ffcb69", .43) +
    pen("M-14.6-35.2Q-13-38 0-38.8", "#f4ad55", .31);

  // A floating wheel with a submerged rind.
  art += w(-5, -34.8,
    p("M-8.6 0a8.6 2.4 0 0 0 17.2 0v1.1a8.6 2.4 0 0 1-17.2 0Z",
      silk("#e99b2a", "#f5ad39", "#aa5219")) +
    o(0, 0, 8.6, 2.4, wash("#ffde66", "#eda02c")) +
    o(0, 0, 8, 2.1, wash("#fff3c0", "#ffe3a0")) +
    p("M-.6-.2L-6.9-.6Q-6-1.5-3.4-1.6ZM0-.3L-2.6-1.7Q0-2.1 2.5-1.7ZM.7-.2L3.4-1.6Q6-1.3 7-.5ZM1 0L7.3-.2Q7.6.4 6.4.8ZM.6.2L5.9 1Q4 1.7 1.7 1.8ZM0 .3L.8 1.8Q-2 2-4 1.5ZM-.7.2L-4.9 1.3Q-7 1-7.3.2ZM-1 0L-7.3 0-7-.4Z",
      wash("#f1bc42", "#ffd975")) +
    pen("M-8.4.5Q-7 2.5 1 2.4M3 2.3L5 2", "#ffbf51", .36));

  art += p("M-13.5-34Q-10-31 3.3-33.9Q1-30-6-31Q-13-31.5-13.5-34Z",
      wash(["#bc5219", .1], ["#b85218", .62])) +
    pen("M-12.8-33.3Q-9-31.4-3-32.1M-1-32.3L2-32.8", "#ffcc64", .28);

  // The spoon changes direction at the surface.
  art += p("M6.3-35L8.4-35 5-24Q3-21 2-24Z", wash(["#f5bc77", .78], ["#713319", .15])) +
    p("M7-35L15-54C16-59 21-59 19-54Q18-52 16.8-51L9-35Z", silver) +
    p("M9-35L17-51Q20-54 19-56Q20.7-54 17.7-50L9.6-35Z", silver) +
    pen("M16.5-53Q18-53 18.4-55M7-34L4-25", "#ffe1a3", .33, dim(.65)) +
    pen("M8-36L16-54Q17-57 18-57M5-34Q8-33 11-34", cream, .42) +
    pen("M-16-42a16 4.5 0 0 0 32 0", "#eac99b", .86) +
    pen("M-15-42a15 4.2 0 0 0 30 0M-16-42L-15.9-23M16-42V-23", "#fff1c9", .32) +
    p("M-13.7-39.4L-12-38.8-12.5-20-13.5-21ZM-10.9-38.4L-10.5-38.3-10.8-28ZM13-39L14-39.5 13.6-23 13-22Z",
      wash(["#fff2c9", .81], ["#ffcd81", .16])) +
    pen("M-15.4-42Q-15-39-5-38M5-37.8L9-38.3M-13-36V-31", cream, .6);

  // Flared foot, openwork and milled edges.
  art += o(0, 0, 19, 5.3, silver) +
    pen("M-19 0a19 5.3 0 0 0 38 0", bronze, .91) +
    pen("M-18.7-.5Q-18 3.7-4 4.4", cream, .48) +
    pen("M-18.7-.9a18.7 5.2 0 0 0 37.4 0", bronze, .58) +
    p("M-17-23A17 4.8 0 0 0 17-23V-5Q17-3 18.7-1A18.7 5.2 0 0 1-18.7-1Q-17-3-17-5Z" + holes,
      silver, 'fill-rule="evenodd"') +
    pen(holes, bronze, .36, dim(.75)) +
    w(0, .24, pen(veins, bronze, .94)) + pen(veins, silver, .81) +
    pen(scrolls, bronze, .65, dim(.78)) +
    w(0, -.23, pen(scrolls, cream, .31)) +
    pen("M-11-4.6Q-9-7-7-4.7M-5.4-4Q-3-6.5-1-3.7M1-3.7Q3-6.5 5.4-4M7-4.7Q9-7 11-4.6", bronze, .44) +
    pen("M-16.8-22.8Q-16-19-4-18.5M-16.8-6.5Q-16-3-6-2.1", cream, .85) +
    pen(arc(-23) + arc(-20.6) + arc(-6.5) + arc(-4.5), bronze, .66) +
    pen(arc(-22.8) + arc(-6.1) + arc(-3.8), "#e5b978", .65) +
    pen(beads, bronze, .89) + w(0, -.18, pen(beads, cream, .62)) +
    pen("M-16.3-4Q-15 .6-3 .8M4 .8Q10 .5 13-.6", cream, .34);

  const mist = wash(["#fff6dc", .08], ["#fff6dc", .8], ["#fff6dc", .38]);
  return w(472, 240, art +
    '<g class="steam">' + p("M-6-45C-17-56 2-62-8-76C5-64-13-54-6-45Z", mist) + "</g>" +
    '<g class="steam p2">' + p("M4-45C11-53-3-58 5-69C0-58 14-53 4-45Z", mist) + "</g>");
}

// ---- ticket ----
/** The ticket slips under the cover of the book. */
function ticket(t) {
  const { id, n, p, wash, solid, pen, dim, pool, define, clip, inside, L } = t;
  const ink = "#87442e", rust = solid(ink), toast = "#f4cf97";
  const foot = "M0 15Q.1 17.9 1.4 18.25Q5 19.65 13 20H64Q66 20 66 18";
  const card = foot + "V1.6Q66 0 64 0H15L14.5.65 14 0H2Q.35 0 .2 1.3L0 2.1V15Z";
  const punch = "M7.6 8.3a1.6.68 0 1 0 3.2 0a1.6.68 0 1 0-3.2 0Z";
  const cuts = n(9, i => `M14.2 ${1 + 2 * i}h.6v1.2h-.6Z`);
  const marks = (x, y, lengths) => lengths.map(b => {
    const d = `M${+x.toFixed(2)} ${y}h${b}`;
    x += b + (b > 2 ? 1.2 : .55);
    return d;
  }).join("");

  const face = card + punch + cuts;
  define(clip("ticketFace", p(face, "white", 'clip-rule="evenodd"')));
  const flat = 'style="stroke-linecap:butt"';

  // The cover bears down diagonally across the stock.
  define(`<linearGradient id="${id}press" gradientUnits="userSpaceOnUse" x1="40" y1="10" x2="47" y2="13">` +
    '<stop stop-color="#482019" stop-opacity="0"/><stop offset=".7" stop-color="#482019" stop-opacity=".23"/>' +
    '<stop offset="1" stop-color="#482019" stop-opacity=".52"/></linearGradient>');

  return '<g transform="translate(471 250) rotate(-3) scale(.82)">' +
    pool(5, 19.3, 10, 2.3, "#301919", .57) +
    p(foot + "l.4.7Q66 21 64 21H13Q5 20.8 1.7 19Z", rust, dim(.57)) +
    p(foot + "v.45Q66 20.55 64 20.55H13Q5 20.2 1.4 18.7L0 16Z", wash("#b67849", "#874627")) +
    p(face, wash("#e6c798", "#dbaf7c", "#c18e60"), 'fill-rule="evenodd"') +
    inside("ticketFace",
      p("M0 5V0H46L2 .33Q.36.33 .32 2Z", solid(toast), dim(.55 + L * .22)) +
      pen("M14 1V19", toast, .2, dim(.65)) +

      // Fine rules and a faded green band.
      pen("M12.9 1H2Q1 1 1 2V16Q1 18 12.9 18.8ZM16 1H64V18.8H16Z", ink, .32) +
      pen("M12 1.8H2V16Q3 17.4 12 18ZM16.8 1.8H63V18H16.8Z", ink, .16, dim(.8)) +
      p("M2 3H12V7H2ZM37 3H63V7H37Z", solid("#68745c"), dim(.83)) +
      pen(marks(3, 5, [.6, 1.6, .7, .5, 2.1]) +
        marks(38, 5, [2, .8, 1, 3, .6, 1.5, 4]), toast, .86, flat) +
      pen(marks(3, 8.1, [1.5, .6, 1, 2.1, .5]) + marks(3, 12, [2, 1.2, .6, 1.8]) +
        marks(38, 9, [1, 2.4, .8, 3, 1.2, 4]) + marks(38, 13, [3, 1, .7, 2, 1.6, 3]), ink, .56, flat) +
      pen("M3 14H11M4 15H9M37 8V17M38 11H55M38 15H47", ink, .23, flat) +
      p("M7.35 8.3a1.85.94 0 0 1 3.7 0Q9.2 7 7.35 8.3Z", solid("#ffe0ac")) +

      // Interlaced lines and a second impression for the serial.
      pen(n(8, i => `M17.4 ${4 + i * 1.25}q1.5 ${i % 2 ? -2 : 2} 3 0t3 0 3 0 3 0 3 0 3 0`),
        "#796144", .16, dim(.29)) +
      p("M19 15.6h1.1v1.2H19ZM20.8 15.5h.6v1.3h-.6ZM22 15.7h1.4v1H22ZM25 15.5h1v1.4h-1ZM26.7 15.6h.8v1.2h-.8ZM28 15.5h1.2v1.3H28ZM30 15.8h.6v1H30ZM31.2 15.6h1.4v1.2h-1.4Z",
        solid("#566056"), dim(.85)) +

      // A small side elevation in the printer's ink.
      pen("M17.5 13.7H35.8M19 14.3H34M18 6Q26 1 35 5.7", ink, .25, flat) +
      p("M17.6 11.7L19.5 10V7.9H21L20.4 5.9H23L22.4 7.9H25V7Q26 5.4 27 7V7.9H29V6H28V5.3Q32 4.6 35 5.3V6H34.2V10.6H35V11.7ZM30 6.4V8.7H31.2V6.4ZM32 6.4V8.7H33.2V6.4Z",
        rust, 'fill-rule="evenodd"') +
      pen("M20 10.6H28.7M23.5 8.3V10M27.7 8.3V10", toast, .3) +
      p("M21 11.5a.9.9 0 1 0 .01 0M33 11.5a.9.9 0 1 0 .01 0", rust) +
      pen("M25 10.6a1.4 1.4 0 1 0 .01 0M29 10.6a1.4 1.4 0 1 0 .01 0M24 12.1H30", ink, .5) +

      // Light rolls over the lifted corner.
      pool(1, 17.7, 9, 4, "#ffe1a1", .7) +
      pool(5, 15.8, 6, 1.8, "#935932", .16) +
      p("M.1 12Q.3 16 6 19.4Q0 18.4 0 15Z", wash(["#ffdda6", 0], ["#ffe3b2", .74])) +
      p("M5 0Q6 1.3 7.4 .3L8 0ZM22 20Q23 18.7 24 19.4L25 20ZM.2 6Q1 7 .1 7.6Z", rust, dim(.24)) +
      p("M21 .1L19 2.3 19.4 2.1ZM18.6 2.7L16 5.7 18.5 3.2Z", rust, dim(.4)) +
      p("M21 .1L18.7 2.1 19 2.3ZM18.6 2.7L18 3 16 5.7Z", solid(toast), dim(.8)) +
      p("M38 0H66V20H32Z", `url(#${id}press)`)) + "</g>";
}

// ---- book ----
/** An open book; the page block follows the curve of the spine. */
function book(t) {
  const { phase, night, L, n, w, p, c, f, dim, wash, silk, solid, pen, pool, umber } = t;
  const dusk = phase === "dusk", ink = "#74503c", light = "#ffdfa1";
  const rust = solid("#78392c"), sepia = solid("#76442c");
  const sage = solid("#788368"), pine = solid("#586b59");

  // Rounded boards and the rolled lip of the binding.
  const binding = pool(14, 31, 74, 9, umber, .68) +
    p("M-67 29Q-35 24 0 33Q35 23 68 29L69 31Q38 30 5 38Q0 40-6 38Z", sepia, dim(.49)) +
    p("M-68 28V30Q-68 31-66 31Q-32 29-6 37Q0 40 6 37Q33 29 66 31Q68 31 68 29V27Z",
      wash("#8c4931", "#502720", "#643128")) +
    p("M-68 28Q-68 29-66 29Q-31 27-5 35Q0 38 5 35Q34 26 66 29Q69 29 67 26L54-4Q53-5 51-5L0 0-53-5Z", rust) +
    pen("M-67 27L-53-4M-66 29Q-33 27-6 35M6 35Q32 27 65 29", "#d58c58", .43) +
    pen("M-65 26L-53-2M54 0L66 26M-5 36Q0 38 5 36", "#452620", .56, dim(.72));

  // The cut edges fan out towards the outer corners.
  const cut = silk("#976540", "#d9b47d", "#cba572", "#b2855b");
  const stack = side => w(0, 0,
    p("M0 30Q25 20 62 24L51-5L53-2L65 28Q31 25 0 35Z", cut) +
    pen(n(6, i => {
      const d = [.3, .83, 1.42, 2.17, 2.59, 3.28][i];
      const x = f(62 + d * .72 + .28 * Math.sin(i * side * 4));
      return `M1 ${f(30.7 + d)}Q28 ${f(20.4 + d)} ${x} ${f(24.5 + d)}L${f(x - 11)} ${f(d - 4)}`;
    }), "#74472e", .22, dim(.69)) +
    pen("M4 30.8Q28 22 63 25.7L52-3M10 30.6Q32 23.8 60 26.5M26 28.3Q45 26 64 27.6",
      light, .26, dim(.83)), [side, 1]);

  const left = "M0 0Q-22-10-51-5L-62 24.5Q-27 20.4 0 31Z";
  const right = "M0 0Q24-10 51-5L62 24.5Q28 20 0 31Z";
  const pages = stack(-1) + stack(1) +
    p(left, silk("#eac187", "#f6daa5", "#efd3a4", "#dfbd8c", "#a67650")) +
    p(right, silk("#946545", "#dec096", "#efd3aa", night ? "#d5b28b" : dusk ? "#dbbc96" : "#e6c9a1",
      night ? "#a87b58" : dusk ? "#b18763" : "#bd956e")) +
    pool(-47, 11, 26, 17, "#ffb450", .27 * L) +
    p("M-8-3Q-3-1.6 0 0L9-3.2L10 27.6L0 31L-9 27.9Z",
      silk([ink, 0], [ink, .13], [ink, .56], [ink, .09], [ink, 0])) +
    pen("M-61.8 24L-51-5Q-26-9.4-6-2.4M3-1.2Q24-9.6 50-5.1", light, .46, dim(.86)) +
    pen("M-61 24.4Q-27 20.5-1 30.6M2 30.2Q28 20 61 24.4", "#ffe6b2", .31);

  // A lake plate printed in two inks.
  const plate = pen("M-45-1.6Q-25-3.8-9 1.6L-10 15.9Q-28 11-50 13.2Z", ink, .38, dim(.77)) +
    pen("M-44.5-1Q-25-3.1-9.6 2L-10.5 15.2Q-29 10.5-49.2 12.6Z", ink, .16) +
    c(-18, 3.5, 2.15, solid("#c39155")) +
    p("M-46.5 6L-40 3.7L-37 4L-32 .7L-26 4.2L-23 3.6L-15 7L-11 6.4L-11 10L-47 8Z", sage, dim(.53)) +
    p("M-47.4 8.4L-46.5 5.6Q-42 5-39 2L-35 4.6L-33 4L-27 7Q-22 8-17 5.8L-14 5.2L-10.5 7L-10.8 11Q-26 7.5-47.4 8.4Z", sage) +
    pen(n(11, i => `M${f(-43 + i * 1.15)} 7.5l${f(1.6 + Math.sin(i * .3))} -${f(1.1 + 2 * Math.sin(i * .31))}`),
      "#f5d6a0", .21, dim(.69)) +
    p("M-48.5 12L-47 7.4L-43 8L-42 5L-41.5 8L-40.5 6L-40 8.6L-32 9.5L-39 10.2L-34 11.5ZM-11 9L-11.4 14.3L-23 12L-16 11.6L-19 10.5Z", pine) +
    pen("M-36 8.6h7M-31 9.6l9 .4M-37 10.6h4M-26 11l5 .3M-30 11.4h2M-22 9l6 .7M-38 1h5M-24 2.5h3", "#8e805d", .24) +
    p("M-28 10q2 .4 4 0l-1 .7h-2.3ZM-26.2 9.8V7.5l-1.6 2Z", pine) +
    pen("M-38 14.5Q-29 14.1-21 15.8", ink, .35, 'stroke-dasharray="2 .6 1 .5 3 .8" opacity=".7"');

  // Baselines follow the swell of the paper.
  const rows = [4, 5.85, 7.7, 9.6, 11.5, 14, 15.85, 17.8, 19.7, 22.2, 24.1, 26];
  const ends = [43, 46, 45, 47, 31, 48, 50, 47, 36, 49, 46, 28];
  const print = n(3, j => {
    const lines = n(4, i => {
      const a = i * 3 + j, y = rows[a], x = [0, 5, 9].includes(a) ? 10 : 6.6;
      const b = ends[a], slope = .36 - y * .001;
      const base = u => f(y - slope * u + .004 * u * u);
      return `M${x} ${base(x)}Q${f((x + b) / 2)} ${f(y - slope * (x + b) / 2 + .004 * x * b)} ${b} ${base(b)}`;
    });
    const dash = ["3 .8 1.6 .7 4.2 1 2 .7 3.6 .8", "1.8 .7 3.8 .9 2.5 .7 1 .6 4 .9", "2.7 .9 4.1 .7 1.5 .8 2 .6"][j];
    return p(lines, "none", `stroke="${ink}" stroke-width="${[.43, .36, .4][j]}" stroke-dasharray="${dash}" opacity=".72"`);
  }) + pen("M-49 17Q-28 15.1-9 20.6M-54 19.4Q-30 16.8-10 22.4M-54.6 21.3Q-39 19.5-25 21",
    ink, .36, 'stroke-dasharray="2.5 1 1.5 .9 3.4 1.1 2 .8" opacity=".64"');

  // The loose corner turns back over the next leaf.
  const curl = p("M38 23.6Q54 20 57.8 13.4L62 24.5Q49 22.9 38 23.6Z", sepia, dim(.38)) +
    p("M43 23.3Q56 21 57.8 13.4L62 24.5Q53 23.4 43 23.3Z", wash("#a47752", "#dfbe8d")) +
    p("M37 23.5C47 22.2 49.5 16.4 57.8 13.4Q55 21.8 37 23.5Z", silk("#bf9166", "#f3d6a1", "#fff0bd", "#c1956a")) +
    pen("M38 23.4Q54 21.8 57.8 13.4", "#f8dbab", .29);

  // The bookmark slips out between the leaves.
  const ribbon = p("M-1 29Q4 28 6 33L10 39L5 38L2 40Z", sepia, dim(.57)) +
    p("M-2.2 27Q.6 28 2.4 26.7C2.2 32 6 34 6.4 40L3 37.8L.1 41Q.4 36-1.2 33Q-2.7 30-2.2 27Z",
      silk("#753026", "#b64c34", "#97392b", "#742e24")) +
    p("M-2.2 27Q0 28 2.4 26.7L3 30Q1 31.5-1.9 30.9Z", wash(["#58251d", .76], ["#d47a4d", .34])) +
    pen("M-1.6 30.7Q.2 30 2.9 30M-.7 32Q1.2 35 1 39.2", "#df9160", .28, dim(.71));

  return w(575, 230, binding + pages + plate + print + curl + ribbon);
}

// ---- spectacles ----
/** Spectacles folded just in front of the linen. */
function spectacles(t) {
  const { L, w, p, pen, dim, silk, wash, pool, umber, define, clip, inside } = t;
  const brass = silk("#bb7940", "#ffda92", "#c28a50", "#edba72", "#946039");
  const shell = wash("#703c26", "#ac6033", "#502d24");
  const pair = (x, y) => [-14, 14].map(a =>
    `M${+(a - x).toFixed(2)} 0a${x} ${y} 0 1 0 ${2 * x} 0a${x} ${y} 0 1 0 -${2 * x} 0Z`).join("");
  const rim = pair(12, 3.5);
  define(clip("optics", p(rim, "white")));

  // Shadows at the bends and along the lower edges.
  const rest = pool(1, 1.6, 30, 6, umber, .44) +
    pen("M-26 1C-25 5-5 6-2 1M2 1C4 5 24 6 26 1M-24-4Q-20-7 11-6Q19-6 21-4", umber, .85, dim(.38)) +
    pool(-12, 4.9, 10, 1.3, "#ffbd59", .12 + .25 * L) +
    pool(17, 4.7, 9, 1.2, "#ffc96a", .11 + .26 * L) +
    pen("M-19 4.8Q-12 5.5-6 4M9 4.9Q18 5.6 24 3.5", "#ffc572", .55, dim(.18 + .29 * L));

  // Both temples turn inward at the hinge barrels.
  const arms = pen("M27 0Q28-5 22-5L-10-4.8", "#764526", .9) +
    pen("M27-.4Q27.6-5.2 22-5.2L-10-5", "#efbc77", .38) +
    p("M-8-5.5C-14-5.6-18-5.7-21-3.9Q-21.3-3-20-3.2Q-16-4.6-8-4.2Z", shell) +
    pen("M-27 0Q-28-6-23-6.5L10-8", "#734029", .9) +
    pen("M-27-.4Q-27.6-6-23-6.7L10-8.2", "#f7cb84", .42) +
    p("M7-8.4Q19-10.5 21-6.7Q21.2-5.9 20-6.2Q17-8.3 7-7.1Z", shell) +
    pen("M-19-4.5l1-.3M-15-5h2M9-8l1.5-.2M14-8.4l.8.1M17-8l1.4.4", "#edab58", .42, dim(.68));

  // Refraction lowers the hem slightly inside the glass.
  const lenses = inside("optics",
    p("M-27-4H27V2.35Q3 2.8-27-.85Z", wash("#cfad82", "#ba936b"), dim(.81)) +
    pen("M-27-.85Q3 2.8 27 2.35", "#70452e", .48) +
    pen("M-27-3.65Q3 0 27-.45", "#ffebc0", .48, 'stroke-dasharray="1.1 1.8"') +
    p(rim, wash(["#cbe4dc", .27], ["#9dc1bc", .09], ["#ffdf96", .2])) +
    pen("M-24 1Q-17 4-9 2.6M5 1.7Q12 4 21 2", "#ffdd94", .34, dim(.7)) +
    pen("M-21-1.1q1.3-.8 3.7-.95M-16.6-2.1h.5M6-.6q1-.8 2.6-1.1", "#fff1c9", .64));

  // Rolled brass rims, recessed inner edges and hinge pins.
  const frame = w(.1, .5, pen(rim, "#724126", .88)) +
    pen(pair(11.57, 3.1), "#92633f", .31) +
    pen(rim, brass, .79) +
    pen("M-25-1.4Q-22-3.4-15-3.5M3-1.4Q6-3.4 13-3.5M-16 3.5h4M15 3.5l3-.2", "#ffe0a0", .32) +
    p("M-25.4-1.3l-2.3.1v1.5l2.1.3ZM25.4-1.3l2.3.1V.3l-2.1.3Z", brass) +
    pen("M-27.1-1.35V.4M27.1-1.35V.4", "#86522f", .86) +
    pen("M-27.25-1.25V.1M26.95-1.25V.1", "#ffdc92", .31) +
    pen("M-27.5-.64h.8M26.7-.64h.8", "#70432c", .17);

  // Raised saddle and translucent pads on bent wires.
  const nose = pen("M-2.7-1Q0-4.2 2.7-1", "#784427", .88) +
    pen("M-2.7-1.3Q0-4.5 2.7-1.3", "#efbb71", .58) +
    pen("M-2.6 1Q-.4 1.6-2 2.6M2.6 1Q.6 1.5 2 2.4", "#dba663", .32) +
    p("M-3.4 2.5q.5-.9 2-.3q.7 1-1 1.1q-1.3 0-1-.8ZM1.3 2.5q.5-1 2-.6q.7.8-.9 1.2q-1 .2-1.1-.6Z",
      wash("#ffe3a8", "#aa7141"), dim(.88));

  return '<g transform="translate(429 256) rotate(-2)">' + rest + arms + lenses + frame + nose + '</g>';
}

/** Everything on the table, from the back to the front. */
const tabletop = (t) => linen(t) + lamp(t) + vase(t) + teaGlass(t) + ticket(t) + book(t) + spectacles(t);

export { tabletop, wood };
