/** Which parts of the widget's window are the widget, and which are only air around it. The shell lets clicks on the air
 *  through to whatever lies below (lib.rs). It needs a map for that, as the page hears nothing of the mouse meanwhile. */
export const CELL = 4; // page pixels
export const AIR = "0";
export const BAR = "1"; // the buttons that appear on touching the widget, and the way to them: only counts coming from it
export const SOLID = "2";
const FAINT = 0.4; // a glow, steam or a shadow thinner than this is air
const WAY = 30; // cells from the buttons to the widget, at most
const PLAIN = ".attach-card, .w-edit"; // boxes that need no closer look

/** How much of what is behind it an element hides, 0-1, as far as its styles say. */
function cover(el, root) {
  const s = getComputedStyle(el);
  let a = 1;
  if (el instanceof SVGElement) {
    const of = (paint, share) => (paint === "none" ? 0 : Number(share) * alpha(paint));
    a = Math.max(of(s.fill, s.fillOpacity), of(s.stroke, s.strokeOpacity));
  }
  for (let e = el; e && e !== root; e = e.parentElement) a *= Number(getComputedStyle(e).opacity);
  return a;
}

function alpha(paint) {
  const id = paint.match(/url\("?#([^")]+)/)?.[1];
  if (!id) return Number(paint.match(/^rgba\(.*,\s*([\d.]+)\)/)?.[1] ?? 1);
  const stops = [...(document.getElementById(id)?.querySelectorAll("stop") || [])].map((x) => getComputedStyle(x));
  return stops.length ? stops.reduce((sum, s) => sum + Number(s.stopOpacity) * alpha(s.stopColor), 0) / stops.length : 1;
}

/** `rest` is awaited every few milliseconds, so that nothing on screen waits; it returns false to give up. */
export async function solidMap(root, rest = async () => true) {
  const art = root.querySelector(".w-art");
  const cols = Math.ceil(window.innerWidth / CELL);
  const rows = Math.ceil(window.innerHeight / CELL);
  const map = Array.from({ length: rows }, () => new Array(cols).fill(AIR));
  const span = (from, to, most) => [Math.max(0, Math.round(from / CELL)), Math.min(most, Math.round(to / CELL))];
  const area = (box) => [...span(box.left, box.right, cols), ...span(box.top, box.bottom, rows)];
  const fill = ([l, r, t, b], what) => {
    for (let y = t; y < b; y++) map[y].fill(what, l, r);
  };

  // The drawing: look at every other cell, and closer where they differ.
  const known = new Map();
  const solid = (el) => {
    if (!known.has(el)) known.set(el, art.contains(el) && !el.matches(".w-art, #w-sculpt-wrap, .pet-host, svg") && cover(el, root) >= FAINT);
    return known.get(el);
  };
  const looked = new Map();
  const look = (x, y) => {
    const k = y * cols + x;
    if (!looked.has(k)) {
      const at = [(x + 0.5) * CELL, (y + 0.5) * CELL];
      const top = document.elementFromPoint(...at);
      looked.set(k, Boolean(top) && top !== root && (solid(top) || document.elementsFromPoint(...at).some(solid)));
    }
    return looked.get(k);
  };
  const [l, r, t, b] = area(art.getBoundingClientRect());
  let since = performance.now();
  for (let y = t; y < b; y += 2) {
    if (performance.now() - since > 5) {
      if (!(await rest())) return null;
      since = performance.now();
    }
    for (let x = l; x < r; x += 2) {
      const here = look(x, y);
      const same = here === look(x + 2, y) && here === look(x, y + 2) && here === look(x + 2, y + 2);
      for (const [cx, cy] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) {
        if (cx < r && cy < b && (same ? here : look(cx, cy))) map[cy][cx] = SOLID;
      }
    }
  }
  // Leaves and railings: nobody aims at a gap of a cell or two.
  const drawn = map.map((row) => row.join(""));
  const on = (x, y) => drawn[y]?.[x] === SOLID;
  for (let y = t; y < b; y++) {
    for (let x = l; x < r; x++) {
      if (!on(x, y) && ((on(x - 1, y) || on(x - 2, y)) && (on(x + 1, y) || on(x + 2, y)) || (on(x, y - 1) || on(x, y - 2)) && (on(x, y + 1) || on(x, y + 2)))) map[y][x] = SOLID;
    }
  }
  for (const box of root.querySelectorAll(PLAIN)) if (box.offsetWidth) fill(area(box.getBoundingClientRect()), SOLID);

  const bar = root.querySelector(".widget-hover-bar");
  if (bar?.offsetWidth) {
    const [bl, br, bt, bb] = area(bar.getBoundingClientRect());
    const free = (x, y) => {
      if (map[y]?.[x] !== AIR && map[y]?.[x] !== BAR) return false;
      map[y][x] = BAR;
      return true;
    };
    for (let y = bt; y < bb; y++) for (let x = bl; x < br; x++) free(x, y);
    const lead = (way) => { // up to the widget, where it is near
      const cells = Array.from({ length: WAY }, (_, i) => way(i));
      cells.slice(0, Math.max(0, cells.findIndex(([x, y]) => map[y]?.[x] === SOLID))).forEach(([x, y]) => free(x, y));
    };
    for (let x = bl; x < br; x++) lead((i) => [x, bb + i]);
    for (let y = bt; y < bb; y++) lead((i) => [bl - 1 - i, y]);
  }
  return { cols, map: map.map((row) => row.join("")).join("") };
}
