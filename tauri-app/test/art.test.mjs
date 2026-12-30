// Everything that can be drawn, drawn once: no broken numbers, no missing or repeated ids.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WORLDS, GALLERY, renderHeroWorld } from "../src/worlds.js";
import { SCENES, PHASES, viewOf } from "../src/sky.js";
import { renderSculpturalWidget } from "../src/widgets.js";

const CSS = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const MOVING = new Set([...CSS.matchAll(/^\.([\w-]+)[^{\n]*\{[^}]*\banimation(?:-name)?:/gm)].map((m) => m[1]));

function check(svg, name) {
  assert.doesNotMatch(svg, /NaN|undefined|Infinity|\[object/, name);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${name}: repeated id`);
  for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), `${name}: ${id} is not defined`);
  // What moves inside <defs> and is shown by <use> escapes the frame rate, the sleeping page and the switch for movement.
  let depth = 0;
  for (const [, shut, tag, attrs] of svg.matchAll(/<(\/?)(\w+)([^>]*)>/g)) {
    if (tag === "defs") depth += shut ? -1 : 1;
    else if (depth) for (const c of attrs.match(/class="([^"]*)"/)?.[1].split(" ") ?? []) assert.ok(!MOVING.has(c), `${name}: ${c} moves inside defs`);
  }
}

test("12 themes, 21 scenes, every time of day", () => {
  assert.equal(WORLDS.length, 12);
  assert.deepEqual(GALLERY.map((w) => w.id), [4, 10, 5, 6, 11, 7, 8, 9, 0, 1, 2, 3]);
  assert.equal(SCENES.flat().length, 21);
  assert.equal(new Set(SCENES.flat().map((s) => s.id)).size, 21);
  SCENES.forEach((list, theme) => list.forEach((scene) => PHASES.forEach(([phase]) =>
    [{}, { paused: true, moon: 0 }, { resting: true, moon: 1, progress: 0 }, { progress: 1, task: "游戏" }].forEach((more) =>
      check(renderHeroWorld(theme, { scene, phase, ...more }), `${scene.id} ${phase}`)))));
});

test("every widget, from full to empty, running, paused and resting", () => {
  for (let theme = 0; theme < 12; theme++)
    for (const staminaPct of [0, 20, 72, 100])
      for (const more of [{}, { speed: 0.7 }, { speed: 1.4 }, { idle: true }, { paused: true }, { resting: true }]) {
        const svg = renderSculpturalWidget(theme, { timeStr: "07:42", staminaPct, task: "阅读", scene: "读长文", ...more });
        check(svg, `widget ${theme} at ${staminaPct}`);
        assert.match(svg, /07:42/);
        assert.match(svg, more.paused ? /已暂停/ : more.resting ? /正在休息/ : more.idle ? /没在操作/ : new RegExp(`读长文 · ${more.speed > 1 ? "费眼" : more.speed ? "轻松" : "普通"}<`));
        const bars = [...(svg.match(/data-slot="sbars".*?<\/g>/)?.[0] ?? "").matchAll(/opacity="([\d.]+)"/g)].filter((m) => m[1] === "1").length;
        const lit = more.paused || more.resting || more.idle ? 0 : more.speed > 1 ? 3 : more.speed ? 1 : 2;
        assert.equal(bars, theme === 3 ? 0 : lit, `widget ${theme}: bars lit, the turntable has its needle`);
        for (const action of ["toggle_pause", "start_rest"]) assert.ok(svg.includes(`data-wact="${action}"`), `${theme} ${action}`);
      }
});

const NOW = { dawn: 370, day: 720, dusk: 1080, night: 1300 };
const at = (theme, month, phase, vista = "", vista_phase = "") =>
  viewOf({ desk: { theme, vista, vista_phase }, config: {}, sky: { local: { rise: 360, set: 1080, now: NOW[phase], month, clock: "" } } });

test("the scene that suits the hour and the season stays within its theme", () => {
  for (const theme of [4, 5, 10])
    for (const month of [1, 4, 7, 10])
      for (const [phase] of PHASES) {
        const view = at(theme, month, phase);
        assert.equal(view.phase, phase);
        assert.ok(SCENES[theme].includes(view.scene), `${theme} ${month} ${phase}`);
      }
  assert.deepEqual(["dawn", "day", "dusk", "night"].map((p) => at(10, 7, p).scene.id), ["bench", "bench", "leifeng", "santan"]);
  assert.deepEqual([4, 7, 10, 1].map((m) => at(4, m, "day").scene.id), ["su", "quyuan", "pinghu", "duanqiao"]);
  assert.equal(at(4, 4, "night").scene.id, "pinghu");
});

test("the light follows the clock for any scene, unless a time of day is held", () => {
  for (const vista of ["", "duanqiao", "su", "pinghu"])
    for (const [phase] of PHASES) {
      assert.equal(at(4, 7, phase, vista).phase, phase);
      const held = at(4, 7, phase, vista, "dusk");
      assert.deepEqual([held.phase, held.hour, held.scene.id], ["dusk", phase, at(4, 7, phase, vista).scene.id]);
    }
});

test("a scene picked by hand comes first; one from another theme is ignored", () => {
  assert.equal(at(10, 7, "night", "bench").scene.id, "bench");
  assert.equal(at(4, 7, "day", "su").picked, true);
  for (const stray of ["santan", "gone"]) assert.deepEqual([at(4, 7, "day", stray).scene.id, at(4, 7, "day", stray).picked], ["quyuan", false]);
});
