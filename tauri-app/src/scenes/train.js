/** Night train: the scene, a little conductor and a sleeping car. */
import { compartment } from "./compartment.js";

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
