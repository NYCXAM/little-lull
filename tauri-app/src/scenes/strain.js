/**
 * How hard the eyes work, on every desktop widget: a word next to what is being done, and three bars that
 * fill up from easy to hard. On a widget too small for words the bars stay and grow.
 */
import { t } from "../i18n.js";
import { PACE_NAMES, paceLevel } from "../format.js";

const SIZE = 13.5;
const BARS = 20; // their width, with the gap to the words
const REST = 0.26; // a bar that is not reached yet
const lit = (d) => (d.paused || d.resting || d.idle ? 0 : paceLevel(d.speed) + 1);
/** About how wide the words are, for a drawing that is not on show; on the page they are measured. */
const guess = (text) => [...text].reduce((w, c) => w + (c > "\u2e80" ? SIZE : c === " " ? 3.7 : 7.4), 0);
const place = (x, y, max, long) => {
  const k = Math.min(1, max / (long + BARS));
  return { size: (SIZE * k).toFixed(2), words: (x - (BARS * k) / 2).toFixed(1), bars: `translate(${(x + (long * k) / 2 - 4 * k).toFixed(1)} ${y}) scale(${k.toFixed(3)})` };
};

export const strainName = (d) => PACE_NAMES[paceLevel(d.speed)];
const strainTitle = (d) => (lit(d) ? ["用眼强度", strainName(d), d.when].filter(Boolean).join(" · ") : "用眼强度");

/** The line of words with the bars behind it. `max` is the room there is; without `bars` a drawing shows the strain itself; `edge` outlines bars that end up on a pale ground. */
export function strainLine(d, x, y, fill, { max = 144, bars = true, edge = "" } = {}) {
  const at = place(x, y, max, guess(t(d.meta)));
  return `<g data-slot="strain" data-x="${x}" data-y="${y}" data-max="${max}" fill="${fill}"><title data-slot="stitle">${strainTitle(d)}</title>
    <text class="w-meta" data-slot="meta" x="${bars && lit(d) ? at.words : x}" y="${y}" text-anchor="middle" font-size="${at.size}" font-weight="600">${d.meta}</text>
    ${bars ? `<g class="w-strain" data-slot="sbars" transform="${at.bars}" ${edge ? `stroke="${edge}" stroke-width="2.4" paint-order="stroke"` : ""} ${lit(d) ? "" : `display="none"`}>${[5, 8.5, 12].map((h, i) => `<rect x="${(i * 5.1).toFixed(1)}" y="${-h}" width="3.9" height="${h}" rx="1.1" opacity="${i < lit(d) ? 1 : REST}"/>`).join("")}</g>` : ""}</g>`;
}

export function patchStrain(svg, d) {
  const q = (slot) => svg.querySelector(`[data-slot="${slot}"]`);
  const set = (el, name, value) => el.getAttribute(name) !== String(value) && el.setAttribute(name, value);
  const line = q("strain");
  const words = q("meta");
  const bars = q("sbars");
  const { x, y, max } = line.dataset;
  const title = t(strainTitle(d));
  if (q("stitle").textContent !== title) q("stitle").textContent = title;
  set(words, "font-size", SIZE);
  // 0 where the words are left out. Behind another tab nothing can be measured
  const long = words.getComputedTextLength() || (svg.getClientRects().length ? 0 : guess(words.textContent));
  if (!bars || !lit(d)) {
    if (long) set(words, "font-size", (SIZE * Math.min(1, max / long)).toFixed(2));
    set(words, "x", x);
    if (bars) set(bars, "display", "none");
    return;
  }
  const at = place(+x, +y, +max, long);
  bars.removeAttribute("display");
  set(bars, "transform", long ? at.bars : `translate(${x - 9.5} ${+y + 1}) scale(1.35)`);
  if (long) {
    set(words, "font-size", at.size);
    set(words, "x", at.words);
  }
  [...bars.children].forEach((b, i) => set(b, "opacity", i < lit(d) ? 1 : REST));
}
