/** Night train: a lower berth, a little conductor and a sleeping car. */

function compartment(k, env) {
  const { phase, lamp, rnd, repeat, path, rect, oval, circle, line, wrap, grad, lit } = k;
  const pane = `${k.id}pane`, warm = "#ffda91";
  const brass = grad(["#805136", "#efc57c", "#a97340", "#76462e"], { across: true, lit: true });
  const wood = grad(["#80533d", "#b87c51", "#674132"]);
  const wall = grad(["#162f30", "#24463d", "#122f2d"], { lit: true });

  // The wall and the folded blanket at the foot of the berth.
  let a = rect(0, 0, 800, 280, wall) + rect(248, 0, 15, 280, wood) + rect(251, 0, 2, 280, "#cea16a");
  a += path("M0 235Q74 221 143 243T255 248V280H0Z", "#294c48") +
    line("M0 243Q74 229 143 251T255 256", "#43635a", 3);
  a += rect(268, 12, 516, 208, wood, 'rx="34"') + rect(273, 17, 506, 198, brass, 'rx="29"') +
    rect(275, 19, 502, 194, "#332f2b", 'rx="27"');

  // The sky stays still behind the passing countryside.
  a += `<defs><clipPath id="${pane}"><rect x="278" y="22" width="496" height="188" rx="24"/></clipPath></defs><g clip-path="url(#${pane})">`;
  a += k.sky(133);
  if (phase === "night") a += k.moon(582, 59, 17, env.x.moon);
  else {
    if (phase === "dusk") a += lit(589, 111, 127, "#ffad60", 0.62);
    a += k.sun(582, phase === "day" ? 60 : 96, 16);
    const cloud = path("M0 0Q4 -8 19 -7C26 -25 50 -24 58 -10Q76 -13 84 -4Q105 -4 106 0Z", "#fff9ec", 'opacity=".55"');
    a += wrap(353, 72, cloud) + wrap(642, 58, cloud, 0.72) + wrap(471, 89, cloud, 0.46);
  }

  // Build each tile once. Flat ends overlap a pixel to hide subpixel seams.
  const pass = (cls, tile) => `<g class="${cls}">${wrap(0, 0, tile)}${wrap(800, 0, tile)}</g>`;
  const cottage = (x, y, s, on) => wrap(x, y,
    rect(-13, -13, 26, 13, "#dfc99e") + rect(4, -20, 4, 9, "#846153") +
    path("M-16 -12L-8 -21H8L16 -12Z", "#784945") + rect(-2, -8, 5, 8, "#674939") +
    path("M-10 -9h5v5h-5ZM6 -9h4v5H6Z", "#44545a") +
    (on ? lit(-8, -7, 11, warm, lamp * 0.5) + `<path d="M-10 -9h5v5h-5ZM6 -9h4v5H6Z" fill="${warm}" opacity="${lamp}"/>` : ""), s);

  // Two distant ridges and a village tucked between them.
  let far = path("M-1 115H12C74 115 91 68 179 99S274 121 355 91S480 130 570 112S663 69 723 98Q756 115 788 115H801V220H-1Z", grad(["#839ca4", "#d7dfc4"])) +
    path("M-1 129H16C100 129 133 96 212 118S349 106 418 119S520 107 620 128S735 129 787 129H801V220H-1Z", "#74918b");
  far += repeat(14, (i) => cottage((i < 6 ? 137 : 379) + i * 13, rnd(134, 140), rnd(0.32, 0.58), i % 3 === 1));
  a += pass("rail-far", far);
  if (phase === "dawn") a += k.mist(130, 56, 0.78);

  // Fields, windbreaks and farmhouses.
  let mid = path("M-1 148H15C110 148 154 130 230 145S357 130 449 144S605 149 690 142Q747 148 785 148H801V220H-1Z", "#97b56d") +
    path("M-1 171H12Q97 171 217 153T447 163T707 166Q758 171 787 171H801V220H-1Z", "#66955e") +
    path("M35 169Q177 147 263 157Q165 159 104 176ZM598 177L755 153L704 171Z", "#c4bd72");
  mid += repeat(38, (i) => k.pine((i < 29 ? 20 : 210) + i * 14, 151 + rnd(0, 6), rnd(10, 31), i % 3 ? "#456f60" : "#557e62"));
  mid += cottage(88, 159, 1, true) + cottage(118, 160, 0.72, false) + cottage(403, 160, 0.88, true) + cottage(676, 165, 1.1, true);

  // The iron span and its broken reflection.
  let bridge = path("M212 150Q337 158 246 183L167 215H415Q316 191 357 166Q362 154 212 150Z", grad(["#bed6cd", "#62959d"])) +
    line("M252 185h24m9 3h42m-108 9h36m43 4h51m-79 -25h33", "#dce9dc", 1.5);
  const iron = "#3b5054";
  bridge += rect(291, 164, 10, 24, iron) + rect(288, 183, 16, 5, iron) +
    rect(216, 162, 160, 4, iron) + repeat(2, (i) => wrap(220 + i * 76, 162,
      line("M0 0L19 -18H57L76 0M19 -18V0L38 -18L57 0V-18M38 -18V0", iron, 2))) +
    line("M216 160H376", "#b89976", 1.3);
  a += pass("rail-mid", mid + wrap(220, 0, bridge));
  if (phase === "dawn") a += k.mist(165, 32, 0.42);

  // The wire meets the next tile at the bottom of its sag.
  const post = "#293c3c";
  let near = line("M-1 104H0Q100 104 200 84Q400 124 600 84Q700 104 800 104H801", post, 1.3) +
    line("M-1 111H0Q100 111 200 91Q400 131 600 91Q700 111 800 111H801", post);
  near += repeat(2, (i) => wrap(200 + i * 400, 0, rect(-3, 77, 6, 144, post) +
    line("M-16 86H16M-16 93H16M-12 93L0 106L12 93", post, 3) +
    path("M-13 81h4v4h-4ZM9 81h4v4H9Z", "#87a59d")));
  near += rect(717, 155, 5, 60, post) + rect(710, 136, 19, 33, post, 'rx="9"') +
    circle(719.5, 159, 5, "#53645d") + lit(719.5, 146, 17, "#ff9d5e", lamp * 0.65) +
    '<circle cx="719.5" cy="146" r="5" fill="#ef9861"/>';
  near += rect(-1, 202, 802, 15, "#254a42") + repeat(26, (i) => k.bush(25 + i * 30, 207, rnd(29, 48), rnd(9, 29), i % 2 ? "#315f49" : "#254a42"));
  a += pass("rail-near", near);

  // A little of the compartment reflected in the glass.
  a += path("M430 22H473L363 210H320ZM488 22H499L389 210H378Z", "#ffffff", 'opacity=".055"') +
    `<g opacity="${0.17 * lamp}">${lit(405, 142, 54, warm)}<path d="M377 140Q380 114 405 115T433 140Z" fill="#93cd9d"/><path d="M381 141H429M405 141V199" stroke="#ffdf9d" stroke-width="4"/></g></g>`;

  // Gathered curtains, brass tiebacks and the rail above the window.
  const curtain = path("M0 11H78Q67 87 26 126Q45 162 46 207Q24 214 0 205Z", grad(["#426861", "#749080", "#345953"], { across: true })) +
    line("M19 14Q23 74 10 126Q20 166 16 205M51 14Q48 82 20 126Q35 170 33 205", "#304f48", 5) +
    line("M66 14Q57 82 25 120M31 14Q34 77 15 120", "#a0ae91", 2) +
    path("M0 119L30 124V132L0 127Z", brass) + line("M26 130q10 6 7 17", "#c49d5f", 2) + oval(33, 149, 3, 6, brass);
  a += wrap(265, 0, curtain) + wrap(787, 0, curtain, [-1, 1]) +
    rect(262, 6, 528, 6, brass, 'rx="3"') + repeat(2, (i) => circle(263 + i * 526, 9, 5, brass));

  // The little wooden table.
  a += rect(262, 214, 538, 66, wood) + rect(262, 214, 538, 4, "#c49467") +
    line("M262 246H800M262 274H800", "#5c392c", 1.4) + rect(262, 275, 538, 5, "#55372c");
  a += lit(365, 232, 108, "#ffb556", lamp * 0.56);

  // A green glass reading lamp with a pull chain.
  const shade = "M-41 0Q-39 -31 -16 -31H16Q39 -31 41 0Z";
  a += wrap(355, 157, oval(3, 81, 40, 6, "#312927", 'opacity=".5"') +
    oval(0, 78, 29, 6, brass) + path("M-23 76Q-4 72 -4 59V-32H4V59Q4 72 23 76Z", brass) +
    circle(0, 56, 7, brass) + circle(0, -32, 5, brass) + lit(0, 4, 79, "#ffbe58", lamp * 0.76) +
    path(shade, grad(["#185449", "#489771", "#1b6451"], { lit: true })) +
    line("M-32 -12Q-28 -25 -15 -25H7", "#b5dbac", 3, 'opacity=".6"') +
    oval(0, 0, 41, 5, brass) + `<ellipse rx="38" ry="3.5" fill="#fff0b7" opacity="${0.5 + lamp * 0.5}"/>` +
    line("M27 3V30", "#cba35d", 1.4) + circle(27, 31, 3, brass));

  // Tea in a chased metal holder.
  const silver = grad(["#676668", "#e2cfaa", "#877766", "#c2b8a1"], { across: true, lit: true });
  a += wrap(444, 241, oval(3, 2, 25, 5, "#332729", 'opacity=".45"') +
    line("M14 -27C36 -31 30 -5 14 -7", silver, 4) + rect(-16, -43, 32, 41, "#e4ece4", 'rx="3" opacity=".6"') +
    rect(-15, -36, 30, 29, grad(["#ce803a", "#732e20"], { lit: true })) + oval(0, -36, 15, 3, "#eba454") +
    oval(0, -43, 16, 3, "none", 'stroke="#f3e2c5"') + rect(-17, -24, 34, 23, silver, 'rx="3"') +
    path("M-12 -13L0 -21L12 -13L0 -5Z", "#68584a") + circle(0, -13, 4, brass) + oval(0, -1, 19, 3, silver) +
    repeat(2, (i) => `<g class="steam${i ? " p2" : ""}"><path d="M${i ? 6 : -5} -47q-6 -7 0 -15t0 -13" fill="none" stroke="#fff4da" stroke-width="2.4" stroke-linecap="round"/></g>`));

  // A ribbon bookmark and a punched ticket.
  const paper = grad(["#e9d4a3", "#fff0c8", "#b29471"], { across: true });
  const page = path("M0 0Q24 -11 54 -6L67 26Q31 21 0 32Z", paper) +
    repeat(5, (i) => line(`M9 ${3 + i * 4}q19 -6 ${i === 4 ? 25 : 38 + i * 2} -5`, "#9f8868", 1.1));
  a += wrap(553, 233, path("M-59 -7H59L73 30L0 36L-73 30Z", "#733e35") + page + wrap(0, 0, page, [-1, 1]) +
    path("M0 0L5 0L9 40L5 37L1 41Z", "#bc4937"));
  return a + `<g transform="translate(377 253) rotate(-7)">` + path("M0 0H62V6a4 4 0 0 0 0 8V20H0V14a4 4 0 0 0 0 -8Z", "#efc48a") +
    line("M46 1V19", "#825342", 1, 'stroke-dasharray="2 2"') + line("M9 6H37M9 14H24", "#935043", 2) + circle(53, 10, 3, "#b55540") + "</g>";
}

export const TRAIN = { id: "train", name: "夜行列车", at: "night", draw: compartment };

/** The little conductor. His striped tail becomes a blanket at bedtime. */
export function raccoon(mood, { path, oval, group, head, eye, ink, cream }) {
  const coat = "#98877a", mask = "#40393c", pale = "#f6e4c7", low = mood === "asleep";
  const ear = (x) => oval(x, 23, 11, 11, pale) + oval(x, 23, 8, 8, mask) + oval(x, 25, 5, 5, "#b58071");
  const face = head(mood, [48, 53], ear(26) + ear(70) +
    path("M17 39Q21 16 48 16T79 39L83 46Q74 62 48 62T13 46Z", coat) +
    path("M16 41Q26 24 42 32L48 40L54 32Q70 24 80 41Q74 60 48 61Q22 60 16 41Z", pale) +
    path("M15 43Q30 29 42 37Q48 42 54 37Q66 29 81 43Q70 56 57 50L48 46L39 50Q26 56 15 43Z", mask) +
    eye(35, 42, mood, "#ffda87") + eye(61, 42, mood, "#ffda87") +
    oval(48, 51, 12, 8, cream) + oval(48, 47, 4.5, 3, ink) + path("M48 49v3m-5 1q3 3 5-1q2 4 5 1", ink, 1.4));

  if (low) return group("pet-breath", oval(61, 65, 38, 22, coat) + oval(62, 73, 28, 13, pale)) +
    path("M49 64Q66 60 71 70L83 66L77 78L55 81Z", "#c44539") +
    `<g transform="translate(-10 22) rotate(-9 48 42)">${face}</g>` + oval(33, 84, 10, 4, mask) +
    group("pet-tail", path("M91 54C119 77 87 93 49 88Q32 84 45 75C57 68 84 79 91 54Z", "#b4a18b") +
      path("M91 54Q98 59 100 66L84 65Q89 62 91 54ZM75 71Q89 70 96 80L85 86Q82 76 68 73ZM59 73Q72 76 73 88L62 89Q63 79 52 73ZM45 75Q54 78 52 88Q32 85 45 75Z", mask));

  return group("pet-tail", path("M58 84C100 99 115 48 96 39C80 32 91 63 60 64Z", "#baa790") +
    path("M85 49Q88 32 99 41Q104 45 104 53Q95 48 85 49ZM79 59Q91 54 104 62L101 71Q89 61 72 62ZM67 65Q83 66 93 80L84 85Q79 74 65 72Z", mask)) +
    group("pet-breath", oval(48, 67, 25, 21, coat) + oval(48, 71, 16, 16, pale)) +
    path("M30 62L42 74M66 62L54 74", "#75645d", 10) + oval(42, 74, 6, 5, mask) + oval(54, 74, 6, 5, mask) +
    path("M26 52Q48 59 70 52L66 62L47 68L29 61Z", "#c33f35") + path("M64 59L78 60L74 65L78 71L62 64Z", "#e15b43") +
    face + oval(32, 84, 9, 4, mask) + oval(64, 84, 9, 4, mask);
}

/** A sleeping car with ten windows lit by the energy left in the round. */
export function trainCar(id, d, { frame, time, meta, restBtn, pauseBtn, repeat, lg, rg }) {
  const roof = "M14 48Q14 15 55 15H265Q306 15 306 48Q306 54 300 54H20Q14 54 14 48Z";
  const body = "M23 46H297V227Q297 241 283 241H37Q23 241 23 227Z";
  const rail = "M12 275H308V283H12Z";
  const ties = repeat(8, (i) => `M${24 + i * 36} 279h20l3 12h-26Z`);
  const wheels = [66, 112, 208, 254];
  const rim = (x) => `M${x - 20} 255a20 20 0 1 1 40 0a20 20 0 1 1 -40 0Z`;
  const windows = repeat(10, (i) => `<rect x="${43 + i * 24}" y="62" width="18" height="19" rx="4"/>`);

  const lantern = `
    <g class="when-on"><circle cx="269" cy="173" r="39" fill="url(#${id}light)"/></g>
    <path d="M259 148C248 120 290 120 279 148" stroke="#dcb673" stroke-width="4" fill="none"/>
    <path d="M249 156L259 144H279L289 156V194L283 201H255L249 194Z" fill="url(#${id}gold)" stroke="#573d31" stroke-width="2"/>
    <g class="lampface"><rect x="254" y="158" width="30" height="33" rx="6"/></g>
    <path d="M251 155H287M251 194H287M260 158V191M278 158V191" stroke="#916437" stroke-width="2"/>
    <g class="when-on"><path d="M269 163Q258 184 269 186Q280 184 269 163" fill="#fff6ce"/></g>`;

  return frame(id, "夜行列车摆件", d, {
    defs: lg(`${id}paint`, [["#38665a"], ["#235044"], ["#153831"]]) +
      lg(`${id}gold`, [["#aa7142"], ["#ffdf98"], ["#c28a4b"]], true) +
      lg(`${id}roof`, [["#82918a"], ["#495e5b"], ["#283c3d"]]) +
      rg(`${id}light`, "#ffc15c", 0.8) + `<clipPath id="${id}panes">${windows}</clipPath>`,
    silhouette: roof + body + "M38 236H282V255H38Z" + wheels.map(rim).join("") + rail + ties,
    art: `
      <path d="${ties}" fill="#80583d"/><path d="${rail}" fill="#444347"/><path d="M12 276H308" stroke="#a89a84" stroke-width="3"/>
      <path d="M38 236H282V255H38Z" fill="#242e30"/>
      ${wheels.map((x) => `<path d="${rim(x)}" fill="#20292c"/><circle cx="${x}" cy="255" r="15" fill="#52605c" stroke="#908b76" stroke-width="3"/><circle cx="${x}" cy="255" r="9" fill="#273334"/>`).join("")}
      <path d="M66 255H112M208 255H254" stroke="#957859" stroke-width="7"/>
      ${wheels.map((x) => `<circle cx="${x}" cy="255" r="5" fill="#e0b477"/>`).join("")}
      <path d="${body}" fill="url(#${id}paint)" stroke="#122f2c" stroke-width="3"/>
      <path d="${roof}" fill="url(#${id}roof)"/>
      ${repeat(8, (i) => `<path d="M${55 + i * 30} 17q-4 9 -4 25" stroke="#263d3d" stroke-width="3" opacity=".48"/>`)}
      <rect x="14" y="42" width="292" height="12" rx="6" fill="#f6e0b3"/>
      <path d="M23 53H297M24 88H296M24 185H296M25 231H295" stroke="#d8ab67" stroke-width="3"/>
      <g fill="#142e30" stroke="#92a183" stroke-width="1.5">${windows}</g>
      <g clip-path="url(#${id}panes)"><rect data-slot="bar" data-max="234" x="43" y="62" width="${(234 * d.pct / 100).toFixed(1)}" height="19" fill="#ffda8a"/></g>
      <path d="M36 97V173M284 97V119" stroke="#72917a" stroke-width="3" stroke-linecap="round"/>
      <rect x="70" y="95" width="180" height="82" rx="16" fill="#102b2c" stroke="url(#${id}gold)" stroke-width="4"/>
      <path d="M80 115Q80 104 91 104H117" fill="none" stroke="#42625c" stroke-width="2" stroke-linecap="round"/>
      <path d="M55 122A14 14 0 1 0 63 145Q46 144 55 122ZM58 115l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#eed092"/>
      ${time(d, 160, 139, "#fff5d9")}${meta(d, 160, 161, "#c9e0cf")}
      ${restBtn(d, 160, 192, 118, "#854635", "#ebc47f")}
      ${pauseBtn(d, 269, 211, "#392f29", "#ffd58a", "#ffe7b3", lantern, "M246 123H292V226H246Z")}`,
  });
}
