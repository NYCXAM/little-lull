/** Night train: the compartment and what passes outside, the raccoon, and the sleeping car for the desktop. */

function compartment(k) {
  const { rect, repeat, wrap, lit, path } = k;
  const land = (cls, c, y) => `<g class="${cls}">${repeat(2, (i) => wrap(i * 800, 0, path(`M0 ${y}Q200 ${y - 40} 400 ${y}T800 ${y}V230H0Z`, c)))}</g>`;
  return k.sky(200) + land("rail-far", "#51706a", 150) + land("rail-mid", "#34564b", 180) + land("rail-near", "#1f3a31", 212) +
    path("M0 0H800V280H0ZM276 22V214H776V22Z", "#24433a", 'fill-rule="evenodd"') + rect(262, 214, 538, 66, "#7a5234") + lit(700, 180, 60, "#ffcf7a", 0.6);
}
export const TRAIN = { id: "train", name: "夜行列车", at: "night", draw: compartment };

export function raccoon(mood, { path, oval, group, head, eye }) {
  return group("pet-breath", oval(50, 70, 23, 22, "#7d8288")) + head(mood, [50, 56], oval(50, 43, 29, 21, "#7d8288") + path("M22 40H78V50H22Z", "#392c30") + eye(38, 42, mood, "#ffd473") + eye(62, 42, mood, "#ffd473"));
}

export function trainCar(id, d, { frame, time, meta, restBtn, pauseBtn }) {
  return frame(id, "夜行列车摆件", d, {
    silhouette: "M20 40H300V250H20Z",
    art: `<path d="M20 40H300V250H20Z" fill="#24433a"/>${time(d, 160, 140, "#fff3d6")}${meta(d, 160, 164, "#d9e3d6")}${restBtn(d, 160, 200, 118, "#7a5234", "#ffd58a")}${pauseBtn(d, 270, 220, "#10201b", "#ffd58a", "#ffd58a")}`,
  });
}
