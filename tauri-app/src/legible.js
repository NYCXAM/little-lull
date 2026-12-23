/**
 * Words on the landscape are always light and carry a fine shadow of their own. Where the picture under a line is
 * too bright for that alone, this darkens the picture itself a little, in its own colour: usually not at all.
 */
const W = 400, H = 140; // the picture is read at half its drawing size
const INK = [255, 253, 245];
const MOST = 0.6;

const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** The colour a shadow would have on this patch: its own average, darker. */
export const shadeOf = (pixels) => [0, 1, 2].map((i) => Math.round((pixels.reduce((sum, p) => sum + p[i], 0) / pixels.length) * 0.45));

/** The thinnest veil that brings nearly all of `pixels` to the contrast `want` against the words. */
export function veilFor(pixels, veil, want) {
  for (let a = 0; a < MOST; a += 0.03) {
    const low = pixels.filter((p) => contrast(INK, p.map((v, i) => v + (veil[i] - v) * a)) < want).length;
    if (low <= pixels.length * 0.06) return a;
  }
  return MOST;
}

async function read(svg) {
  const copy = svg.cloneNode(true);
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", W);
  copy.setAttribute("height", H);
  copy.insertAdjacentHTML("afterbegin", "<style>.beacon-flash{opacity:0}</style>");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const pen = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d", { willReadFrequently: true });
    pen.drawImage(img, 0, 0, W, H);
    return pen.getImageData(0, 0, W, H).data;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Pixels of the picture under an element's words, a few pixels around them included. */
function under(el, svg, data) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const box = range.getBoundingClientRect();
  const m = svg.getScreenCTM()?.inverse();
  if (!m || !box.width) return [];
  const to = (x, y) => [((x * m.a + m.e) * W) / 800, ((y * m.d + m.f) * H) / 280];
  const [x0, y0] = to(box.left - 3, box.top), [x1, y1] = to(box.right + 3, box.bottom);
  const out = [];
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, y1); y++)
    for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, x1); x++) {
      const i = (y * W + x) * 4;
      out.push([data[i], data[i + 1], data[i + 2]]);
    }
  return out;
}

/** `lines`: [[element, contrast wanted]]. Sets --veil (0 to 1) and --shade (its colour) on each element. */
export function keepLegible(map, lines) {
  let picture = "", data = null, turn = 0;
  async function run(key = picture) {
    const mine = ++turn;
    const svg = map.querySelector(".hero-svg");
    if (!svg || !map.offsetWidth) return;
    if (key !== picture || !data) {
      const fresh = await read(svg).catch(() => null);
      if (mine !== turn || !fresh || !svg.isConnected) return;
      [picture, data] = [key, fresh];
    }
    for (const [el, want] of lines) {
      const pixels = under(el, svg, data);
      if (!pixels.length) continue;
      const shade = shadeOf(pixels);
      el.style.setProperty("--shade", `rgb(${shade})`);
      el.style.setProperty("--veil", veilFor(pixels, shade, want).toFixed(2));
    }
  }
  new ResizeObserver(() => run()).observe(map);
  return run;
}
