// The colours of the interface and of the words on the landscape stay readable at every hour.
import { test } from "node:test";
import assert from "node:assert/strict";
import { viewOf } from "../src/sky.js";
import { readFileSync } from "node:fs";
import { contrast, shadeOf, veilFor } from "../src/legible.js";
import { SCENES } from "../src/sky.js";

const css = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), "utf8");
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const vars = (text) => Object.fromEntries([...text.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], rgb(m[2])]));

test("every theme reads well at every time of day", () => {
  const own = Object.fromEntries([...css("styles.css").matchAll(/^body\[data-theme="(\d+)"\] \{([^}]*)\}/gm)].map((m) => [m[1], vars(m[2])]));
  const shades = [...css("shades.css").matchAll(/^body\[data-theme="(\d+)"\]\[data-shade="(\w+)"\] \{([^}]*)\}/gm)];
  assert.equal(shades.length, 33); // three hours for each of 11 themes; the fourth is the theme itself
  for (const [, theme, shade, body] of shades) {
    const c = { ...own[theme], ...vars(body) };
    for (const card of ["paper", "wash", "bg"]) {
      assert.ok(contrast(c.ink, c[card]) >= 7, `${theme} ${shade}: text on ${card}`);
      assert.ok(contrast(c.muted, c[card]) >= 4.2, `${theme} ${shade}: small text on ${card}`);
    }
    assert.ok(contrast(c["accent-ink"], c.accent) >= 3.4, `${theme} ${shade}: button`);
  }
});

test("words on the picture get no more veil than they need", () => {
  const patch = (...color) => Array.from({ length: 50 }, () => color);
  const deep = [22, 65, 63];
  assert.equal(veilFor(patch(12, 20, 40), deep, 3), 0, "night sky: none");
  assert.equal(veilFor(patch(90, 120, 110), deep, 3), 0, "a hill by day: none");
  const snow = veilFor(patch(235, 240, 246), deep, 3);
  assert.ok(snow > 0.2 && snow < 0.7, `snow needs some: ${snow}`);
  assert.ok(veilFor(patch(235, 240, 246), deep, 2.2) < snow, "large digits need less");
  const [r, g, b] = shadeOf(patch(200, 220, 240));
  assert.ok(r < g && g < b && b < 120, "the shade keeps the picture's own hue");
});

test("every scene says where its heart is", () => {
  for (const s of SCENES.flat()) assert.ok(s.focus > 0.3 && s.focus < 0.8, s.id);
});

test("the scenery follows a lamp that goes out, by way of dusk, and only when asked to", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1e12 });
  const at = (dark, config = {}, desk = {}) => viewOf({ config: { camera: true, ...config }, desk: { theme: 4, ...desk }, camera: { dark }, sky: { local: { rise: 360, set: 1080, now: 720, month: 5 } } }).phase;
  assert.equal(at(false), "day");
  assert.equal(at(true), "dusk");
  t.mock.timers.tick(41000);
  assert.equal(at(true), "night");
  assert.equal(at(true, {}, { vista_phase: "dawn" }), "dawn", "a time picked by hand stays");
  assert.equal(at(false), "dusk");
  t.mock.timers.tick(41000);
  assert.equal(at(false), "day");
  assert.equal(at(true, { camera_scene: false }), "day");
  assert.equal(at(true, { camera: false }), "day");
});
