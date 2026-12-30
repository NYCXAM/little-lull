// The real main page and widget window, clicked like a person would.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hasBrowser, launch, sleep } from "./browser.mjs";

const THEMES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const HEALTH = `(() => {
  const ids = [...document.querySelectorAll("[id]")].map((n) => n.id);
  return { repeated: ids.filter((id, i) => ids.indexOf(id) !== i), broken: /NaN|undefined/.test(document.body.innerHTML), art: document.querySelectorAll(".hero-svg, .sculpt-svg").length };
})()`;
const healthy = async (page, name) => {
  const h = await page.run(HEALTH);
  assert.deepEqual([h.repeated, h.broken, h.art > 0, page.errors], [[], false, true, []], name);
};
let browser;
before(async () => { if (hasBrowser) browser = await launch(); });
after(() => browser?.close());
const opts = { skip: !hasBrowser && "Microsoft Edge is not installed", concurrency: true };

test("pages", opts, async (t) => {
  // Three pages at a time in one browser: each takes a few hundred megabytes.
  const widgets = t.test("widgets", async () => {
    const page = await browser.page(420, 520);
    for (const theme of THEMES) {
      await page.open(`widget.html?theme=${theme}`);
      await healthy(page, `widget ${theme}`);
      const pet = theme === 1 ? "[data-passenger]" : "#w-pet";
      assert.equal(await page.run(`document.querySelectorAll(".pet").length`), 1, "one animal");
      await page.click(`${pet} .pet-head`);
      assert.ok(await page.run(`Boolean(document.querySelector("${pet} .is-happy"))`), `${theme}: the animal can be stroked`);
      // The thing in the drawing that pauses it: nothing may lie over it, not even the animal's empty corners
      const prop = ["lbody", "flame", "lbody", null, [87, 63], [87, 70], [86.5, 58], [90, 71], [88, 56], [50, 97], [64, 40], [84, 56]][theme];
      const under = prop && await page.run(`(() => {
        const r = document.querySelector("${typeof prop === "string" ? `[data-slot=${prop}]` : ".sculpt-svg"}").getBoundingClientRect(), [x, y] = ${JSON.stringify(typeof prop === "string" ? [50, 50] : prop)};
        return document.elementFromPoint(r.x + (r.width * x) / 100, r.y + (r.height * y) / 100)?.closest("[data-wact]")?.dataset.wact;
      })()`);
      if (prop) assert.equal(under, "toggle_pause", `${theme}: the thing itself pauses`);
      if (theme === 0) {
        for (const want of [true, false]) {
          await page.click("[data-slot=win]");
          assert.equal(await page.run(`document.querySelector("[data-slot=meta]").textContent === "已暂停"`), want, "the lit window under the roof pauses too");
        }
      }
      // Pause from the badge or the part that does it, and go on again
      const button = { 0: "[data-slot=lbody]", 1: "[data-slot=flame]", 3: "[data-wact=toggle_pause] circle" }[theme] || "[data-slot=picon]";
      for (const want of [true, false]) {
        await page.click(button);
        assert.equal(await page.run(`document.querySelector("[data-slot=meta]").textContent === "已暂停"`), want, `${theme}: paused ${want}`);
      }
      // How hard the eyes work: the bars stand right behind the words, and the turntable has its needle
      const [words, bars] = await page.run(`["meta", "sbars"].map((s) => { const r = document.querySelector("[data-slot=" + s + "]")?.getBoundingClientRect(); return r && [r.left, r.right]; })`);
      if (theme === 3) assert.equal(bars, null);
      else assert.ok(bars[0] - words[1] > 1 && bars[0] - words[1] < 9, `${theme}: words end at ${words[1]}, bars start at ${bars[0]}`);
      // Live updates patch the drawing; they add nothing and replace nothing
      const [before, same, count] = await page.run(`(async () => {
        const svg = document.querySelector(".sculpt-svg"), pet = document.querySelector("${pet} .pet"), n = document.querySelectorAll("*").length, loops = () => document.getAnimations().filter((a) => a.effect.getTiming().iterations === Infinity).length, m = loops();
        await new Promise((r) => setTimeout(r, 2200));
        return [n, svg.isConnected && pet.isConnected && loops() === m, document.querySelectorAll("*").length];
      })()`);
      assert.ok(same && before === count, `${theme}: stable while running`);
      await page.click("[data-wact=start_rest] text");
      assert.equal(await page.run(`document.querySelector("[data-slot=rest]").textContent`), "休息中", `${theme}: rest`);
      assert.match(await page.run(`document.querySelector("${pet} .pet").getAttribute("class")`), /pet-asleep/);
    }
  });

  // The window ends 8px around the drawing and its cards: a shadow that reaches further shows as a hard edge on the desktop.
  const edges = t.test("nothing of the widget reaches the edge of its window", async () => {
    const page = await browser.page(420, 520);
    await page.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
    for (const theme of THEMES) {
      await page.open(`widget.html?theme=${theme}&scale=1.16&camera&attach=charts,camera`);
      const [w, h] = await page.run(`(() => { const s = document.getElementById("widget-stage"); return [s.offsetWidth + 16, s.offsetHeight + 16]; })()`);
      await page.size(w, h);
      await sleep(100);
      const { data } = await page.send("Page.captureScreenshot", { format: "png" });
      const most = await page.run(`(async () => {
        const img = await createImageBitmap(await (await fetch("data:image/png;base64,${data}")).blob());
        const pen = new OffscreenCanvas(img.width, img.height).getContext("2d");
        pen.drawImage(img, 0, 0);
        const alpha = (...box) => pen.getImageData(...box).data.reduce((m, v, i) => (i % 4 === 3 ? Math.max(m, v) : m), 0);
        return [alpha(0, 0, img.width, 1), alpha(img.width - 1, 0, 1, img.height), alpha(0, img.height - 1, img.width, 1), alpha(0, 0, 1, img.height), alpha(0, 0, img.width, img.height)];
      })()`);
      assert.equal(most.pop(), 255, `${theme}: the widget is in the picture`);
      assert.ok(Math.max(...most) <= 3, `${theme}: top, right, bottom, left ${most}`);
    }
  });

  // The shell lets clicks through where this map says that there is only air.
  const shape = t.test("the map of the widget agrees with its picture", async () => {
    const page = await browser.page(420, 700);
    await page.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
    const source = `data:text/javascript;base64,${readFileSync(new URL("../src/solid.js", import.meta.url)).toString("base64")}`;
    for (const theme of THEMES) {
      for (const [scale, attach, edit] of [[1, "charts,today", ""], [0.42, "charts", ""], [1.16, "camera", "&edit=1"]]) {
        await page.size(420, 900);
        await page.open(`widget.html?theme=${theme}&scale=${scale}&camera&attach=${attach}${edit}`);
        const [w, h] = await page.run(`(() => { const s = document.getElementById("widget-stage"); return [s.offsetWidth + 16, s.offsetHeight + 16]; })()`);
        await page.size(w, h);
        await sleep(150);
        const { data } = await page.send("Page.captureScreenshot", { format: "png" });
        const r = await page.run(`(async () => {
          const { solidMap, CELL } = await import(${JSON.stringify(source)});
          const { cols, map } = await solidMap(document.getElementById("widget-root"));
          const img = await createImageBitmap(await (await fetch("data:image/png;base64,${data}")).blob());
          const pen = new OffscreenCanvas(img.width, img.height).getContext("2d");
          pen.drawImage(img, 0, 0);
          const { data } = pen.getImageData(0, 0, img.width, img.height);
          const at = (x, y) => map[Math.floor(y / CELL) * cols + Math.floor(x / CELL)];
          const n = { shown: 0, lost: 0, empty: 0, blocked: 0 };
          for (let y = 2; y < img.height; y += CELL) for (let x = 2; x < img.width; x += CELL) {
            const alpha = data[(y * img.width + x) * 4 + 3] / 255;
            if (alpha > 0.9) { n.shown++; if (at(x, y) !== "2") n.lost++; }
            if (alpha < 0.1) { n.empty++; if (at(x, y) === "2") n.blocked++; }
          }
          const missed = [...document.querySelectorAll("[data-wact], [data-hact], .att-tool, .chip-toggle, input")].filter((e) => e.getBoundingClientRect().width).filter((e) => {
            const b = e.getBoundingClientRect();
            return at(b.x + b.width / 2, b.y + b.height / 2) !== (e.closest(".widget-hover-bar") ? "1" : "2") && !(e.closest(".widget-hover-bar") && at(b.x + b.width / 2, b.y + b.height / 2) === "2");
          }).map((e) => e.outerHTML.slice(0, 80));
          return { ...n, missed };
        })()`);
        const name = `${theme} at ${scale}${edit}: ${JSON.stringify(r)}`;
        assert.deepEqual(r.missed, [], name);
        assert.ok(r.lost < 0.03 * r.shown, name);
        assert.ok(r.blocked < 0.12 * r.empty, name);
      }
    }
    assert.deepEqual(page.errors, []);
  });

  const mains = [THEMES.slice(0, 6), THEMES.slice(6)].map((themes) => t.test(`main page, themes ${themes[0]} to ${themes.at(-1)}`, async () => {
    const page = await browser.page(1280, 860);
    for (const theme of themes) {
      await page.open(`index.html?theme=${theme}`);
      await healthy(page, `main ${theme}`);
      const clear = await page.run(`(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect(), pet = box("#hero-pet"), map = box("#hero-map"), rail = box(".hero-rail-wrap"), keys = box(".hero-actions");
        return pet.left > map.left + map.width * 0.7 && pet.bottom <= rail.top + 2 && pet.right <= map.right && pet.top >= keys.bottom - 2;
      })()`);
      assert.ok(clear, `${theme}: the animal keeps off the rail, the buttons and the edge`);
      assert.equal(await page.run(`document.getElementById("hero-vista").textContent.trim()`), "");

      await page.click("#hero-vista");
      const scenes = await page.run(`[...document.querySelectorAll("[data-scene]")].map((b) => b.dataset.scene)`);
      assert.equal(await page.run(`document.querySelectorAll(".vista-view h2, .vista-view p").length`), 0, "no title or verse");
      assert.equal(await page.run(`document.querySelectorAll(".vista-view .pet").length`), theme === 9 ? 1 : 0);
      for (const scene of scenes.length ? scenes : [null])
        for (const phase of ["dawn", "day", "dusk", "night"]) {
          if (scene !== null) await page.click(`[data-scene="${scene}"]`);
          await page.click(`.vista-view [data-phase="${phase}"]`);
          assert.ok(await page.run(`document.querySelector('.vista-view [data-phase="${phase}"]').classList.contains("on")`));
          await healthy(page, `${theme} ${scene} ${phase}`);
        }
      // What was chosen here is still there after closing
      await page.click(`.vista-view [data-phase="dawn"]`);
      if (scenes.length) await page.click(`[data-scene="${scenes.at(-1)}"]`);
      const chosen = `(() => { const s = document.querySelector("#hero-art .hero-svg").innerHTML.replace(/\\b(sc|hw|sw)\\d+/g, ""); return s; })()`;
      await page.key("Escape", 27);
      const dawn = await page.run(chosen);
      await page.click("#hero-vista");
      await page.click(`.vista-view [data-phase="night"]`);
      await page.key("Escape", 27);
      assert.notEqual(await page.run(chosen), dawn, `${theme}: the time of day is kept`);
      // The dots under the rail: one for each scene, and back to following the clock
      const dots = `[...document.querySelectorAll("#hero-spots button")].map((b) => b.dataset.spot + (b.classList.contains("on") ? "*" : ""))`;
      if (!scenes.length) assert.deepEqual(await page.run(dots), []);
      else {
        const list = scenes.slice(1);
        await page.click(`#hero-spots [data-spot="${list[0]}"]`);
        assert.deepEqual(await page.run(dots), ["", list[0] + "*", ...list.slice(1)]);
        await page.click(`#hero-spots [data-spot=""]`);
        assert.equal((await page.run(dots))[0], "*");
        await page.run(`document.getElementById("hero-vista").focus()`);
      }
      assert.deepEqual(await page.run(`[document.querySelectorAll(".vista-view").length, document.activeElement.id]`), [0, "hero-vista"]);
    }
  }));
  await Promise.all([widgets, edges, shape, ...mains]);

  await t.test("frame rate and the sample countdown", async () => {
    const page = await browser.page(1240, 760);
    await page.open("index.html?theme=4&view=settings");
    const digits = `document.getElementById("hero-digits").textContent`;
    const first = await page.run(digits);
    await page.run(`(() => { const e = document.getElementById("cfg-fps"); e.value = "30"; e.dispatchEvent(new Event("change", { bubbles: true })); document.querySelector('[data-nav="main"]').click(); })()`);
    await sleep(1500);
    const [moves, pace] = await page.run(`(async () => {
      const a = document.getAnimations().find((a) => a.effect.getComputedTiming().iterations === Infinity && a.playState === "running");
      let n = 0, seen = a.currentTime; const from = seen, t = performance.now();
      while (performance.now() - t < 1500) { await new Promise(requestAnimationFrame); if (a.currentTime !== seen) { n++; seen = a.currentTime; } }
      return [n / 1.5, (seen - from) / (performance.now() - t)];
    })()`);
    assert.ok(moves > 5 && moves < 36, `${moves} moves a second`);
    assert.ok(pace > 0.85 && pace < 1.15, `same speed as before: ${pace}`);
    assert.notEqual(await page.run(digits), first, "the countdown runs");
  });

  await t.test("on a Mac the landscape is paused between its steps and stands still behind another window", async () => {
    const page = await browser.page(1240, 760);
    await page.open("index.html?theme=4&mac&lang=zh");
    await sleep(1500);
    // A clock that can be moved on, and a window that can lose the focus
    await page.run(`(() => { const real = Date.now.bind(Date); window.ahead = 0; Date.now = () => real() + ahead; window.front = true; document.hasFocus = () => front;
      Object.defineProperty(screen, "height", { get: () => 2000 }); // the window does not fill the screen
      window.loops = () => document.getAnimations().filter((a) => a.effect.getComputedTiming().iterations === Infinity); window.one = loops().find((a) => a.animationName === "shimmer"); })()`);
    const look = `(async () => { const from = one.currentTime, t = performance.now(); await new Promise((r) => setTimeout(r, 1000));
      return { asleep: document.body.classList.contains("asleep"), moving: loops().filter((a) => a.playState === "running").length, pace: (one.currentTime - from) / (performance.now() - t) }; })()`;
    const awake = await page.run(look);
    assert.deepEqual([awake.asleep, awake.moving], [false, 0], "none of them runs by itself");
    assert.ok(awake.pace > 0.85 && awake.pace < 1.15, `same speed as before: ${awake.pace}`);
    await page.run(`front = false; dispatchEvent(new Event("blur"))`);
    assert.equal((await page.run(look)).asleep, false, "not at once");
    await page.run(`ahead += 10000`);
    await sleep(1300);
    const digits = `document.getElementById("hero-digits").textContent`;
    const before = await page.run(digits);
    assert.deepEqual(await page.run(look), { asleep: true, moving: 0, pace: 0 });
    await sleep(600);
    assert.notEqual(await page.run(digits), before, "the countdown goes on");
    const jump = await page.run(`(async () => { const from = one.currentTime; dispatchEvent(new PointerEvent("pointermove")); await new Promise((r) => setTimeout(r, 250)); return one.currentTime - from; })()`);
    assert.ok(jump >= 0 && jump < 400, `goes on from where it stood: ${jump}`);
    assert.equal((await page.run(look)).asleep, false, "the pointer over it wakes it");
    await page.run(`ahead += 10000`);
    await sleep(1300);
    await page.run(`dispatchEvent(new PointerEvent("pointermove"))`);
    assert.equal((await page.run(look)).asleep, true, "a pointer that only rests on it does not");
    // In front, but nobody there; the landscape across the window is there to be watched
    await page.run(`front = true; dispatchEvent(new Event("focus")); ahead += 60000`);
    await sleep(1300);
    assert.equal((await page.run(look)).asleep, true);
    await page.run(`document.getElementById("hero-vista").click(); dispatchEvent(new PointerEvent("pointermove")); ahead += 60000`);
    await sleep(1300);
    assert.equal((await page.run(look)).asleep, false);
    await page.run(`dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); document.querySelector("[data-close]")?.click(); document.getElementById("btn-pause").click()`);
    await sleep(700);
    const stands = await page.run(`(async () => { const l = loops().filter((a) => getComputedStyle(a.effect.target, a.effect.pseudoElement).animationPlayState === "paused"), at = l.map((a) => a.currentTime); await new Promise((r) => setTimeout(r, 400)); return [l.length > 0, l.every((a, i) => a.currentTime === at[i])]; })()`);
    assert.deepEqual(stands, [true, true], "what stops while reminders are paused still does");
    assert.deepEqual(page.errors, []);
  });

  await t.test("how hard the eyes work says something else than the countdown", async () => {
    const page = await browser.page(1240, 760);
    await page.open("index.html?theme=4&lang=zh");
    const [used, left, when, name, bold, inTrack, short] = await page.run(`(() => {
      const text = (id) => document.getElementById(id).textContent, sec = (s) => s.match(/(\\d+):(\\d+)/).slice(1).reduce((a, b) => a * 60 + Number(b), 0);
      const mark = document.getElementById("pace-mark").getBoundingClientRect(), track = document.querySelector(".pace-track").getBoundingClientRect();
      const third = Math.floor(((mark.x + mark.width / 2 - track.x) / track.width) * 3), names = [...document.querySelectorAll(".pace-names span")];
      return [sec(text("hero-elapsed")), sec(text("hero-digits")), text("pace-when"), text("pace-pill"), names.find((n) => getComputedStyle(n).fontWeight > 500).textContent, names[third].textContent, text("brief-pace")];
    })()`);
    assert.equal(when, `这轮会提前约 ${Math.round((1800 - used - left) / 60)} 分钟休息`, "time used, countdown and minutes named add up to the time set");
    assert.deepEqual([bold, inTrack, short], [name, name, name]);
    await page.click("#btn-pause");
    assert.deepEqual(await page.run(`[document.getElementById("pace-pill").textContent, document.getElementById("pace").classList.contains("is-still")]`), ["已暂停", true]);
  });

  await t.test("back on the home page the bars stand behind the words at once", async () => {
    const page = await browser.page(1240, 760);
    for (const lang of ["zh", "en"]) {
      await page.open(`index.html?theme=4&lang=${lang}`);
      await page.run(`document.querySelector('[data-nav="settings"]').click()`);
      await sleep(1300); // the widget is brought up to date once while it cannot be seen
      const [end, start] = await page.run(`(() => {
        document.querySelector('[data-nav="main"]').click();
        const at = (slot) => document.querySelector("#widget-preview-stage [data-slot=" + slot + "]").getBoundingClientRect();
        return [at("meta").right, at("sbars").left];
      })()`);
      assert.ok(start - end > 0, `${lang}: words end at ${end}, bars start at ${start}`);
    }
  });

  await t.test("buttons keep their text nodes across 1 s refreshes and update on state and language changes", async () => {
    const ids = ["btn-pause", "btn-toggle-capture", "btn-toggle-charts", "scene-pin", "btn-pom-toggle", "btn-sound-toggle"];
    const page = await browser.page(1240, 760);
    await page.open("index.html?theme=4&lang=zh");
    const elapsed0 = await page.run(`document.getElementById("hero-elapsed").textContent`);
    await page.run(`window.__nodes = Object.fromEntries(${JSON.stringify(ids)}.map((id) => [id, document.getElementById(id).firstChild]))`);
    await sleep(2300); // at least two 1 s refreshes
    const elapsed1 = await page.run(`document.getElementById("hero-elapsed").textContent`);
    assert.notEqual(elapsed1, elapsed0, "at least two refreshes ran");
    assert.deepEqual(
      await page.run(`Object.fromEntries(${JSON.stringify(ids)}.map((id) => [id, document.getElementById(id).firstChild === window.__nodes[id]]))`),
      Object.fromEntries(ids.map((id) => [id, true])),
      "every button keeps its original Text node while state is unchanged",
    );
    // Changing state updates each button's text cleanly
    await page.click("#btn-pause");
    await page.click("#btn-toggle-charts");
    await page.click("#btn-pom-toggle");
    await page.click("#btn-sound-toggle");
    assert.deepEqual(
      await page.run(`["btn-pause", "btn-toggle-charts", "btn-pom-toggle", "btn-sound-toggle"].map((id) => document.getElementById(id).textContent)`),
      ["▶", "显示曲线", "暂停", "🔇"],
    );
    // Rest screen buttons survive 1 s countdown refreshes too
    await page.click("#btn-start-rest");
    await sleep(120);
    const restClock0 = await page.run(`document.querySelector("#rest-body .rest-clock").textContent`);
    await page.run(`window.__restNodes = [document.querySelector('[data-ract="complete"]').firstChild, document.querySelector('[data-ract="interrupt"]').firstChild]`);
    await sleep(2200);
    assert.notEqual(await page.run(`document.querySelector("#rest-body .rest-clock").textContent`), restClock0);
    assert.deepEqual(
      await page.run(`[document.querySelector('[data-ract="complete"]').firstChild === window.__restNodes[0], document.querySelector('[data-ract="interrupt"]').firstChild === window.__restNodes[1]]`),
      [true, true],
      "rest buttons keep their Text nodes during countdown",
    );
    // English updates button text and keeps Text nodes across refreshes
    await page.open("index.html?theme=4&lang=en");
    assert.deepEqual(
      await page.run(`["btn-toggle-capture", "btn-toggle-charts", "btn-pom-toggle"].map((id) => document.getElementById(id).textContent)`),
      ["Analysing", "Hide charts", "Start"],
    );
    await page.run(`window.__enNodes = Object.fromEntries(${JSON.stringify(ids)}.map((id) => [id, document.getElementById(id).firstChild]))`);
    await sleep(2300);
    assert.deepEqual(
      await page.run(`Object.fromEntries(${JSON.stringify(ids)}.map((id) => [id, document.getElementById(id).firstChild === window.__enNodes[id]]))`),
      Object.fromEntries(ids.map((id) => [id, true])),
    );
    // Desktop widget pomodoro button keeps its Text node across refreshes and updates on click
    const widget = await browser.page(340, 680);
    await widget.open("widget.html?attach=pomodoro&lang=zh");
    await widget.run(`window.__wNode = document.querySelector('[data-wmod="pom_toggle"]').firstChild`);
    await sleep(2200);
    assert.equal(await widget.run(`document.querySelector('[data-wmod="pom_toggle"]').firstChild === window.__wNode`), true);
    await widget.click('[data-wmod="pom_toggle"]');
    assert.equal(await widget.run(`document.querySelector('[data-wmod="pom_toggle"]').textContent`), "暂停");
    assert.deepEqual([page.errors, widget.errors], [[], []]);
  });

  await t.test("layouts and the colours of the hour", async () => {
    const page = await browser.page(1240, 760);
    await page.open("index.html?theme=4&view=settings");
    const size = async (w, h) => { await page.size(w, h); await sleep(120); };
    const pick = async (layout) => {
      await page.run(`document.querySelector('[data-nav="settings"]').click()`);
      await page.run(`document.querySelector('[data-layout-pick="${layout}"]').click()`);
      await sleep(80);
      await page.run(`document.querySelector('[data-nav="main"]').click()`);
      await sleep(80);
    };
    const seen = `(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect(), map = box("#hero-map"), art = box("#hero-art"), pet = box("#hero-pet");
      const shown = [...document.querySelectorAll("#view-main .desk-card, #main-card, #work-body, .hero-map")].filter((e) => e.offsetWidth && getComputedStyle(e).display !== "contents" && !(e.matches(".hero-map") && e.closest("#main-card").offsetWidth)).map((e) => [e, e.getBoundingClientRect()]);
      const covered = shown.some(([a, r], i) => shown.some(([b, q], j) => j > i && !a.contains(b) && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1));
      const spilt = shown.filter(([e, r]) => [...e.querySelectorAll("button, textarea, .todo-list, .tl-list")].some((b) => {
        const list = b.parentElement.closest(".todo-list, .tl-list"); // rows out of sight in a scrolling list are fine
        return b.offsetParent && !(list && getComputedStyle(list).overflowY !== "visible") && b.getBoundingClientRect().bottom > r.bottom + 1;
      })).map(([e]) => e.querySelector("h3")?.textContent || e.id);
      const focus = Number(document.getElementById("hero-map").style.getPropertyValue("--focus"));
      return { map: [Math.round(map.width), Math.round(map.height)], covered, spilt, gap: art.left > map.left + 1 || art.right < map.right - 1,
        heart: (art.left + art.width * focus - map.left) / map.width, pet: pet.left >= map.left && pet.right <= map.right && pet.bottom <= box(".hero-rail-wrap").top + 2, note: document.getElementById("quick-note").offsetHeight, whole: Math.abs(art.width - map.width) < 2 && Math.abs(art.height - map.height) < 2 };
    })()`;
    const curves = `(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect(), card = box("#signals-card"), studio = box(".widget-studio-card");
      return { card: card.height > 0, grid: box("#signals-grid").height, above: card.bottom < studio.top, spare: studio.bottom - box(".widget-studio-row").bottom, ornament: [box(".footer-ornament svg").height, box(".footer-ornament").height] };
    })()`;
    for (const [w, h] of [[1240, 760], [1600, 960], [1970, 1060], [980, 700], [2293, 960]]) {
      await size(w, h);
      const tall = {};
      for (const layout of ["info", "even", "wide", "view", "immerse"]) {
        await pick(layout);
        const s = await page.run(seen);
        tall[layout] = s.map[1];
        assert.deepEqual([s.covered, s.spilt, s.gap, s.pet], [false, [], false, true], `${layout} at ${w}x${h}: ${JSON.stringify(s)}`);
        assert.ok(s.heart > 0.25 && s.heart < 0.85, `${layout} at ${w}x${h}: the heart of the picture is in view`);
        if (layout === "immerse") assert.deepEqual(s.map, [w, h], "the landscape is the window");
        if (layout === "wide" && w >= 1480) assert.ok(s.note > 200, `the note has room: ${s.note}`);
        if (layout === "view") assert.ok(s.map[0] > w * 0.9, "the landscape spans the window");
        const c = await page.run(curves);
        assert.ok(c.ornament[0] <= c.ornament[1] + 1, `${layout} at ${w}x${h}: the drawing in the footer is whole: ${c.ornament}`);
        assert.equal(c.card, layout === "view", `${layout} at ${w}x${h}: the curves have a card only in 赏景`);
        if (layout === "view") assert.ok(c.grid > 100 && c.above && c.spare < 30, `the curves stand above the widget's card, which has no empty room: ${JSON.stringify(c)}`);
      }
      assert.ok(tall.info < tall.even && tall.even < tall.view, `${w}x${h}: ${JSON.stringify(tall)}`);
    }
    // 宽景 with a full day behind it: long lists scroll in their cards and never squeeze the landscape
    await pick("wide");
    const fill = `(() => {
      const list = document.querySelector("#view-main .insight-timeline .tl-list"), todos = document.getElementById("todo-list"), note = document.getElementById("quick-note");
      if (list && list.children.length < 40) list.innerHTML = list.innerHTML.repeat(15);
      if (todos.children.length < 20) todos.innerHTML = todos.innerHTML.repeat(9);
      note.value = "一行很长的随手记\\n".repeat(60);
      return [list?.offsetHeight ? list.children.length : 0, todos.children.length];
    })()`;
    for (const h of [900, 1000, 1096, 1300]) {
      let last = 0;
      for (const w of [1300, 1479, 1480, 1700, 1970, 2300, 2600]) {
        await size(w, h);
        const [rows, todos] = await page.run(fill);
        assert.ok(todos >= 20 && (w < 1480 || rows >= 40), `the lists are long at ${w}x${h}: ${rows}, ${todos}`);
        await sleep(40);
        const s = await page.run(seen);
        assert.deepEqual([s.covered, s.spilt, s.gap, s.pet], [false, [], false, true], `long lists at ${w}x${h}: ${JSON.stringify(s)}`);
        assert.ok(s.map[1] >= Math.max(280, h * 0.32) - 1 && s.map[1] >= last - 24, `long lists at ${w}x${h}: ${s.map[1]} high after ${last}`);
        last = s.map[1];
      }
    }
    // One pixel either side of where the note moves from beside the to-dos to below them: it stays in its card
    const sides = new Set();
    for (const w of [1440, 1436, 1435, 1434, 1433, 1432, 1431, 1430, 1424, 1422, 1420, 1418, 1434, 1433]) {
      await size(w, 840);
      await page.run(fill);
      const [over, side] = await page.run(`[document.getElementById("quick-note").getBoundingClientRect().bottom - document.querySelector(".desk-notes").getBoundingClientRect().bottom, getComputedStyle(document.querySelector(".notes")).flexDirection]`);
      sides.add(side);
      assert.ok(over < 0, `the note leaves its card by ${over} at ${w}`);
    }
    assert.equal(sides.size, 2, "both arrangements were seen");
    // 沉浸: a click opens everything, Esc closes it again; the buttons on the picture still do their own thing
    await size(1240, 760);
    await pick("immerse");
    const now = `[document.getElementById("view-main").dataset.layout, document.body.classList.contains("immersed")]`;
    await page.click("#btn-pause");
    assert.deepEqual(await page.run(now), ["immerse", true]);
    await page.click("#btn-pause");
    await page.click("#hero-map");
    assert.deepEqual(await page.run(now), ["wide", false]);
    await page.key("Escape", 27);
    assert.deepEqual(await page.run(now), ["immerse", true]);
    await page.click("#hero-map");
    assert.deepEqual(await page.run(now), ["wide", false]);
    await page.click("#hero-map");
    assert.deepEqual(await page.run(now), ["immerse", true], "a second click on the picture closes it");
    // Ten seconds in another window close it too, unless you come back sooner
    await page.run(`(() => { const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 10000 ? 200 : ms, ...a); document.hasFocus = () => window.here; })()`);
    for (const [back, want] of [[true, ["wide", false]], [false, ["immerse", true]]]) {
      await page.click("#hero-map");
      await page.run(`window.here = false; window.dispatchEvent(new Event("blur"))`);
      if (back) await page.run(`window.here = true; window.dispatchEvent(new Event("focus"))`);
      await sleep(400);
      assert.deepEqual(await page.run(now), want, `back in time: ${back}`);
      if (back) await page.click("#hero-map");
    }
    await page.click("#brief-start");
    await sleep(150);
    assert.deepEqual(await page.run(`[document.getElementById("rest-sanctuary").offsetHeight, document.getElementById("hero-map").offsetHeight, document.querySelector(".hero-overlay").offsetHeight]`), [760, 760, 0], "a break keeps the landscape");
    await page.click("[data-ract=complete]");
    await sleep(150);
    // The interface follows the picture's hour, unless told not to
    await size(1240, 760);
    await pick("even");
    const paper = `getComputedStyle(document.querySelector(".desk-card")).backgroundColor.match(/\\d+/g).slice(0, 3).reduce((a, b) => a + Number(b), 0) / 3`;
    const at = async (phase) => {
      await page.click("#hero-vista");
      await page.click(`.vista-view [data-phase="${phase}"]`);
      await page.key("Escape", 27);
      await sleep(1900);
      return page.run(paper);
    };
    const [day, night] = [await at("day"), await at("night")];
    assert.ok(day > 235 && night < 60, `day ${day}, night ${night}`);
    await page.run(`(() => { document.querySelector('[data-nav="settings"]').click(); document.getElementById("cfg-ui_sky").click(); })()`);
    await sleep(2100);
    await page.run(`document.querySelector('[data-nav="main"]').click()`);
    assert.ok((await page.run(paper)) > 235, "switched off: the theme's own colours at night too");
    await healthy(page, "layouts");
  });

  await t.test("the ground under the animal", async () => {
    const page = await browser.page(1240, 760);
    const seen = `(() => {
      const box = (s) => document.querySelector(s)?.getBoundingClientRect(), map = box("#hero-map"), pet = box("#hero-pet"), g = box("#hero-map .ledge");
      return g && { n: document.querySelectorAll(".ledge").length, fills: g.right >= map.right - 1 && g.bottom >= map.bottom - 1, under: g.left < pet.left && g.top < pet.bottom && g.top + g.height * 0.2 > pet.bottom - pet.height * 0.12 && g.top + g.height * 0.2 < pet.bottom + 3 };
    })()`;
    for (const [theme, wanted] of [[0, true], [5, true], [2, false], [4, false], [7, false]]) {
      await page.open(`index.html?theme=${theme}&view=settings`);
      for (const layout of ["even", "info", "immerse"]) {
        await page.run(`(() => { document.querySelector('[data-nav="settings"]').click(); document.querySelector('[data-layout-pick="${layout}"]').click(); })()`);
        await sleep(80);
        await page.run(`document.querySelector('[data-nav="main"]').click()`);
        for (const [w, h] of [[980, 700], [1240, 760], [1970, 1060], [2646, 1107]]) {
          await page.size(w, h);
          await sleep(60);
          const s = await page.run(seen);
          if (wanted) assert.deepEqual(s, { n: 1, fills: true, under: true }, `theme ${theme}, ${layout} at ${w}x${h}`);
          else assert.ok(!s, `theme ${theme} needs none`);
        }
      }
    }
    await healthy(page, "grounds");
  });

  await t.test("the edges of the cards are not cut off at the top of a page", async () => {
    const page = await browser.page(1280, 860);
    for (const [view, first] of [["main", "#main-card"], ["analytics", "#view-analytics .desk-card"], ["settings", ".set-nav button"]]) {
      await page.open(`index.html?theme=8&view=${view}`);
      await page.run(`document.querySelector('[data-nav="${view}"]').click()`);
      await sleep(700);
      const [above, before] = await page.run(`(() => {
        const s = document.querySelector(".view-scroll").getBoundingClientRect(), e = document.querySelector("${first}").getBoundingClientRect();
        return [e.top - s.top, e.left - s.left];
      })()`);
      assert.ok(above >= 3 && before >= 3, `${view}: ${above} ${before}`); // the ring around a focused button
    }
  });

  await t.test("the statistics: apps next to the average, and columns of about the same height", async () => {
    const page = await browser.page(1640, 1100);
    const go = `document.querySelector('[data-nav="analytics"]').click()`;
    const apps = `[...document.querySelectorAll(".app-eyes-name b")].map((e) => e.textContent)`;
    for (const [query, most] of [["", 150], ["camera", 150], ["camera&apps=2", 150], ["camera&apps=1", 150], ["camera&apps=0", 150]]) {
      await page.open(`index.html?theme=4&${query}`);
      await page.run(go);
      await sleep(600);
      const [left, right] = await page.run(`[...document.querySelectorAll(".analytics-col")].map((c) => [...c.children].reduce((sum, e) => sum + (e.offsetHeight && e.offsetHeight + 14), 0))`);
      assert.ok(Math.abs(left - right) < most, `${query}: ${left} ${right}`);
      const card = await page.run(`document.querySelector('[data-insight="apps"]').offsetHeight`);
      assert.equal(card > 0, query !== "", "only with a camera");
      assert.equal((await page.run(apps)).length, { camera: 6, "camera&apps=2": 2 }[query] || 0, query);
    }
    await page.open("index.html?theme=4&camera");
    await page.run(go);
    await sleep(300);
    const bars = await page.run(`[...document.querySelectorAll(".app-eyes-row:not(.app-eyes-top)")].map((r) => [...r.querySelectorAll("i")].map((i) => (i.className ? 1 : -1) * parseFloat(i.style.width)))`);
    assert.ok(bars[0][0] > 40 && bars[0][1] > 0 && bars.at(-1)[0] < 0, JSON.stringify(bars));
    await page.run(`document.querySelector('[data-apps="all"]').click()`);
    assert.equal((await page.run(apps)).length, 8);
    await page.run(`document.querySelector('[data-apps="few"]').click()`);
    assert.equal((await page.run(apps)).length, 6);
    await page.run(`document.querySelector('[data-nav="settings"]').click()`);
    await sleep(300);
    assert.equal(await page.run(`document.querySelectorAll("#set-camera .cam-body .cam-table").length`), 0, "moved, not copied");
    assert.deepEqual(page.errors, []);
  });

  await t.test("the picture of the week", async () => {
    const page = await browser.page(1240, 760);
    const ready = async () => { for (let i = 0; i < 100 && !(await page.run(`Boolean(document.querySelector(".week-do [data-save]:enabled"))`)); i++) await sleep(50); };
    // Colours in the landscape, and ink in the bars, the sentences and the last line
    const look = `(() => {
      const c = document.querySelector(".week-view canvas"), pen = c.getContext("2d");
      const colours = (...box) => { const d = pen.getImageData(...box).data, seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return seen.size; };
      return [c.width, c.height, colours(0, 0, 1080, 560), colours(72, 900, 936, 180), colours(72, 1170, 936, 180), colours(72, 1360, 936, 40), pen.getImageData(0, 0, 1080, 560).data.reduce((sum, v) => (sum * 31 + v) % 1000003, 7)];
    })()`;
    for (const theme of THEMES) {
      await page.open(`index.html?theme=${theme}`);
      await page.run(`document.querySelector('[data-nav="analytics"]').click()`);
      await sleep(450); // the page slides in
      await page.click("#view-analytics [data-week]");
      await ready();
      const [w, h, ...inks] = await page.run(look);
      assert.deepEqual([w, h], [1080, 1440]);
      assert.ok(inks[0] > 200 && inks.slice(1, 4).every((n) => n > 10), `${theme}: ${inks}`);
      if (theme === 4) {
        const before = inks.at(-1);
        await page.click('.week-view [data-scene="su"]');
        await ready();
        assert.notEqual((await page.run(look)).at(-1), before, "another scene");
        assert.equal(await page.run(`document.querySelectorAll(".week-view .on").length`), 2);
      }
      await healthy(page, `week ${theme}`);
      await page.key("Escape", 27);
      assert.equal(await page.run(`document.querySelectorAll(".week-view").length`), 0);
    }
  });
  await t.test("the parts of the settings", async () => {
    const page = await browser.page(1240, 800);
    await page.open("index.html?theme=4&view=settings");
    const parts = await page.run(`[...document.querySelectorAll("[data-set-page]")].map((b) => b.dataset.setPage)`);
    assert.equal(parts.length, 6);
    for (const [w, h] of [[1240, 800], [980, 700], [700, 800]]) {
      await page.size(w, h);
      for (const part of parts) {
        await page.run(`document.querySelector('[data-set-page="${part}"]').click()`);
        await sleep(30);
        assert.deepEqual(await page.run(`(() => {
          const open = [...document.querySelectorAll(".set-page:not(.hidden)")], box = document.querySelector(".view-scroll");
          return [open.map((p) => p.id), document.querySelector('[data-set-page][aria-selected="true"]').dataset.setPage, box.scrollWidth <= box.clientWidth + 1, open[0].getBoundingClientRect().height > 60];
        })()`), [[`set-${part}`], part, true, true], `${part} at ${w}x${h}`);
      }
    }
    // Rows that hang on a switch go grey with it, and every setting still saves from a part that is not open
    assert.deepEqual(await page.run(`(() => { const row = document.getElementById("cfg-volume").closest("[data-needs]"), was = row.inert; document.getElementById("cfg-sound").click(); return [was, row.inert]; })()`), [false, true]);
    await sleep(200);
    assert.equal(await page.run(`document.getElementById("settings-save-msg").textContent`), "已自动保存");
    await healthy(page, "settings");
  });

  await t.test("settings keep themselves", async () => {
    const page = await browser.page(1240, 900);
    await page.open("index.html?theme=4&view=settings");
    const nav = (view) => page.run(`document.querySelector('[data-nav="${view}"]').click()`);
    // Nothing to press: a switch, and a run of clicks on a stepper both last.
    await page.run(`(() => {
      document.getElementById("cfg-pet").click();
      const full = document.getElementById("cfg-widget_fullscreen");
      full.value = "hide";
      full.dispatchEvent(new Event("change", { bubbles: true }));
      for (let i = 0; i < 3; i++) document.querySelector('[data-step="adaptive_min"][data-delta="5"]').click();
    })()`);
    await sleep(600);
    await nav("main");
    await nav("settings");
    await sleep(150);
    assert.deepEqual(await page.run(`[document.getElementById("cfg-pet").checked, document.getElementById("cfg-adaptive_min").value, document.getElementById("cfg-widget_fullscreen").value]`), [false, "45", "hide"]);
    // One app's own switches: starts with nothing off, each switch by itself, adding it twice changes nothing
    const offs = `[...document.querySelectorAll("[data-off-of]")].map((e) => [e.dataset.offOf, ...[...e.querySelectorAll("[aria-pressed=true]")].map((b) => b.dataset.offSwitch)])`;
    const add = (name) => page.run(`(() => { document.getElementById("off-app").value = "${name}"; document.getElementById("btn-off-add").click(); })()`);
    await add("Zoom");
    await sleep(120);
    assert.deepEqual(await page.run(offs), [["zoom.exe"]]);
    for (const k of ["remind", "dim", "watch", "remind"]) {
      await page.run(`document.querySelector('[data-off-switch="${k}"]').click()`);
      await sleep(120);
    }
    await add("zoom.exe");
    await sleep(120);
    await nav("main");
    await nav("settings");
    await sleep(150);
    assert.deepEqual(await page.run(offs), [["zoom.exe", "watch", "dim"]]);
    await page.run(`document.querySelector("[data-off-drop]").click()`);
    await sleep(120);
    assert.deepEqual(await page.run(offs), []);
    // Its kind sits in the same row: set, change, leave to the guess again, and gone with the row
    const kinds = `[...document.querySelectorAll("[data-kind-of]")].map((e) => [e.dataset.kindOf, e.value])`;
    const pick = (kind) => page.run(`(() => { const e = document.querySelector("[data-kind-of]"); e.value = "${kind}"; e.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    await add("claude.exe");
    await sleep(120);
    assert.deepEqual(await page.run(kinds), [["claude.exe", ""]]);
    for (const kind of ["用 AI", "写代码", "", "写代码"]) {
      await pick(kind);
      await sleep(120);
      assert.deepEqual(await page.run(kinds), [["claude.exe", kind]]);
    }
    await page.run(`document.querySelector("[data-off-drop]").click()`);
    await sleep(120);
    assert.deepEqual(await page.run(kinds), []);
    // The same from the main page: correct it once, then make it hold
    await nav("main");
    await page.run(`(() => { const e = document.getElementById("scene-fix"); e.value = "用 AI"; e.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    await sleep(120);
    await page.click("#scene-pin");
    await nav("settings");
    await sleep(150);
    assert.deepEqual(await page.run(kinds), [["claude.exe", "用 AI"]]);
    await healthy(page, "settings");
  });

  await t.test("the first press after a while is heard", async () => {
    const page = await browser.page(1240, 760);
    await page.open("index.html?theme=7");
    // Notes how long after the press each tone is due, and lets the clock jump
    await page.run(`(() => {
      window.due = []; window.skip = 0;
      const now = performance.now.bind(performance); performance.now = () => now() + skip;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (t) { window.ac = this.context; due.push(t - this.context.currentTime); return start.call(this, t); };
    })()`);
    const press = async () => {
      await page.run("due.length = 0");
      await page.click("#btn-pause");
      await sleep(400);
      return page.run("[due[0], ac.state]");
    };
    const heard = ([wait, state], sleepy, when) => {
      assert.equal(state, "running", when);
      assert.ok(sleepy ? wait > 0.05 && wait <= 0.25 : wait < 0.02, `${when}: ${wait}`);
    };
    heard(await press(), true, "the very first press waits for the device");
    heard(await press(), false, "the next one does not");
    await page.run("skip += 60000");
    heard(await press(), true, "after a minute of silence");
    await page.run("skip += 60000");
    await page.hover("#hero-digits");
    await sleep(400);
    heard(await press(), false, "the pointer coming back had already woken it");
    await page.run("ac.suspend()");
    heard(await press(), false, "when the system had suspended it");
    assert.deepEqual(page.errors, []);
  });

  await t.test("the camera: everything grey while it is off, readings everywhere while it is on", async () => {
    const page = await browser.page(1180, 900);
    const look = `({ grey: [...document.querySelectorAll("section.cam-body")].map((x) => x.inert), on: document.getElementById("cfg-camera").checked, boxes: document.querySelectorAll("#cam-now .cam-cell").length })`;
    await page.open("index.html?view=settings");
    assert.deepEqual(await page.run(look), { grey: [true, true, true], on: false, boxes: 4 });
    assert.equal(await page.run(`document.getElementById("cam-strip").childElementCount`), 0);
    await page.open("index.html?view=settings&camera");
    assert.deepEqual(await page.run(look), { grey: [false, false, false], on: true, boxes: 4 });
    assert.match(await page.run(`document.getElementById("cam-strip").textContent`), /62 厘米.*14 次\/分.*够亮.*主屏刚才看了副屏 2 分钟/);
    const widget = await browser.page(330, 700);
    await page.open("index.html?tour=3");
    const tour = `({ grey: document.querySelector(".tour .cam-body").inert, on: document.querySelector(".tour [data-cam].on").dataset.cam })`;
    assert.deepEqual(await page.run(tour), { grey: true, on: "off" });
    await page.open("index.html?tour=3&camera");
    assert.deepEqual(await page.run(tour), { grey: false, on: "on" });
    await page.run(`document.querySelector('.tour [data-cam-scene="3"]').click()`); // a click shows that part of the picture at once
    assert.ok((await page.run(`document.querySelector(".tour .cam-show").getAnimations({ subtree: true }).find((a) => a.animationName === "camSit").currentTime`)) >= 12000);
    await widget.open("widget.html?attach=charts");
    const live = `[document.querySelector(".att-note").textContent, document.querySelectorAll(".wm-cell").length]`;
    assert.deepEqual(await widget.run(live), ["", 4]);
    await widget.open("widget.html?attach=charts&dim=9");
    assert.deepEqual(await widget.run(live), ["◐ 9%", 4], "how much the screen is dimmed stands beside the title");
    await widget.open("widget.html?camera");
    assert.match(await widget.run(`document.body.textContent`), /离屏幕62 厘米/);
    assert.deepEqual([page.errors, widget.errors], [[], []]);
  });

  await t.test("room light says Not on Mac across home, settings, tour and narrow widgets, while Windows stays unchanged", async () => {
    const cases = [
      ["zh", "Mac 不支持", "摄像头看三样东西：离屏幕多远、眨眼多不多、人在不在（房间亮度：Mac 不支持）", "房间亮度：Mac 不支持", "够亮"],
      ["en", "Not on Mac", "The camera looks at three things: how far you sit, how often you blink, and whether you are there (room light: not on Mac)", "Room light: not on Mac", "Bright"],
    ];
    const page = await browser.page(1240, 860);
    for (const [lang, wantVal, wantAria, wantBtnAria, wantWinVal] of cases) {
      // Windows: unchanged
      await page.open(`index.html?view=settings&lang=${lang}`);
      assert.equal(await page.run(`document.querySelectorAll("#cam-now .cam-cell .metric-val")[2].textContent`), "—", `win off ${lang}`);
      await page.open(`index.html?view=settings&camera&lang=${lang}`);
      assert.equal(await page.run(`document.querySelectorAll("#cam-strip .cam-cell .metric-val")[2].textContent`), wantWinVal, `win on ${lang}`);
      assert.equal(await page.run(`document.querySelector("#set-camera .cam-steps button[data-cam-scene='2']").classList.contains("is-na")`), false, `win pic ${lang}`);

      // Mac: settings camera off & on, home strip, tour animation
      await page.open(`index.html?view=settings&mac&lang=${lang}`);
      assert.deepEqual(await page.run(`(() => {
        const c = document.querySelectorAll("#cam-now .cam-cell")[2];
        const svg = document.querySelector("#set-camera .cam-picture");
        const btn = document.querySelector("#set-camera .cam-steps button[data-cam-scene='2']");
        return [c.querySelector(".metric-val").textContent, c.classList.contains("is-na"), svg.getAttribute("aria-label"), btn.getAttribute("aria-label"), btn.classList.contains("is-na")];
      })()`), [wantVal, true, wantAria, wantBtnAria, true], `mac settings off ${lang}`);

      await page.open(`index.html?view=settings&camera&mac&lang=${lang}`);
      assert.deepEqual(await page.run(`(() => {
        const home = document.querySelectorAll("#cam-strip .cam-cell")[2];
        const set = document.querySelectorAll("#cam-now .cam-cell")[2];
        return [home.querySelector(".metric-val").textContent, home.classList.contains("is-na"), set.querySelector(".metric-val").textContent, set.classList.contains("is-na")];
      })()`), [wantVal, true, wantVal, true], `mac home+settings on ${lang}`);

      await page.open(`index.html?tour=3&mac&lang=${lang}`);
      assert.deepEqual(await page.run(`(() => {
        const svg = document.querySelector(".tour .cam-picture");
        const btn = document.querySelector(".tour .cam-steps button[data-cam-scene='2']");
        return [svg.getAttribute("aria-label"), btn.getAttribute("aria-label"), btn.classList.contains("is-na")];
      })()`), [wantAria, wantBtnAria, true], `mac tour ${lang}`);
    }
    // Mac widget camera card at narrowest (0.42) and normal (1.0) scales, in both row and stack layouts
    const widget = await browser.page(340, 700);
    for (const [lang, wantVal] of cases) {
      for (const scale of [0.42, 1]) {
        await widget.open(`widget.html?camera&mac&scale=${scale}&lang=${lang}`);
        const checkCard = `(() => {
          const card = document.querySelector(".attach-card[data-key='camera']");
          const cr = card.getBoundingClientRect();
          const na = card.querySelector(".is-na b");
          const nr = na.getBoundingClientRect();
          const cells = [...card.querySelectorAll(".wm-cell, .wm-row")];
          const clipped = cells.some((el) => el.getBoundingClientRect().right > cr.right + 1 || el.scrollWidth > el.clientWidth + 1);
          const wrapped = [...card.querySelectorAll(".wm-cell b, .wm-row b")].some((b) => b.getClientRects().length > 1);
          return { text: na.textContent, clipped, wrapped, cardOverflow: card.scrollWidth > card.clientWidth + 1, inCard: nr.right <= cr.right + 1 };
        })()`;
        const rowRes = await widget.run(checkCard);
        assert.deepEqual(rowRes, { text: wantVal, clipped: false, wrapped: false, cardOverflow: false, inCard: true }, `widget row ${lang} scale=${scale}`);
        await widget.run(`document.querySelector(".attach-card[data-key='camera'] [data-att-layout]").click()`);
        await sleep(120);
        const stackRes = await widget.run(checkCard);
        assert.deepEqual(stackRes, { text: wantVal, clipped: false, wrapped: false, cardOverflow: false, inCard: true }, `widget stack ${lang} scale=${scale}`);
      }
    }
    assert.deepEqual([page.errors, widget.errors], [[], []]);
  });

  await t.test("the camera's readings push no button out of the card", async () => {
    const page = await browser.page(1240, 760);
    await page.open("index.html?theme=4&camera");
    for (const [w, h] of [[1240, 760], [1240, 700], [1300, 899], [1480, 860], [1600, 1000]]) {
      await page.size(w, h);
      await sleep(120);
      const [over, hit, picture] = await page.run(`(() => {
        const b = document.getElementById("btn-start-rest"), r = b.getBoundingClientRect();
        return [r.bottom - document.getElementById("main-card").getBoundingClientRect().bottom, b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), document.getElementById("hero-map").offsetHeight];
      })()`);
      assert.ok(over < -8 && hit && picture >= 216, `${w}x${h}: ${over}, ${hit}, ${picture}`);
    }
  });
  await t.test("the card about a new camera leads to the calibration", async () => {
    const main = await browser.page(1180, 900);
    await main.open("index.html?camera");
    const card = await browser.page(420, 300);
    await card.open("cue.html?camera=lens");
    assert.match(await card.run(`document.getElementById("cue-card").textContent`), /换了摄像头[^]*去校准/);
    await card.run(`document.querySelector("[data-cact=tip_cal]").click()`);
    const seen = `({ page: document.querySelector("#set-camera:not(.hidden)") !== null, title: document.querySelector(".cam-cal h2")?.textContent })`;
    let now;
    for (let i = 0; i < 30 && !(now = await main.run(seen)).title; i++) await sleep(100);
    await sleep(300);
    now = await main.run(seen);
    assert.deepEqual(now, { page: true, title: "先记住你平时的位置" });
  });

  await t.test("the edge of the main screen can be added to a calibration", async () => {
    const page = await browser.page(1180, 900);
    await page.open("index.html?view=settings&camera");
    const look = `({ title: document.querySelector(".cam-cal h2")?.textContent, problem: document.querySelector(".cam-cal .cam-problem")?.textContent, dots: document.querySelectorAll(".cam-cal .tour-dots i").length, add: Boolean(document.querySelector("[data-cam=edge]")) })`;
    // Stands in for the camera window: how far the head is turned
    await page.run(`(() => { window.yaw = 30; window.dots = []; const bus = new BroadcastChannel("eyecare"); bus.onmessage = ({ data }) => { if (data.type === "cover") dots.push(data.dot); if (data.type === "eye-ask") bus.postMessage({ type: "eye-told", id: data.id, seen: 1, yaw, iris: 12 }); }; })()`);
    const go = async (yaw) => {
      await page.run(`yaw = ${yaw}; document.querySelector(".cam-cal [data-do=run]").click()`);
      await sleep(4200);
      return page.run(look);
    };
    assert.equal((await page.run(look)).add, true);
    await page.run(`document.querySelector("[data-cam=edge]").click()`);
    assert.deepEqual(await page.run(look), { title: "主屏到哪里为止？", problem: "", dots: 1, add: true });
    assert.match((await go(30)).problem, /几乎一样/);
    assert.match((await go(-15)).problem, /另一边/);
    assert.equal((await go(17)).title, "校准好了");
    await page.run(`document.querySelector(".cam-cal [data-do=close]").click()`);
    await sleep(200);
    assert.deepEqual(await page.run(look), { dots: 0, add: false });
    assert.deepEqual(await page.run("dots"), ["left", "left", "left"]);
    await page.run(`document.querySelector("#set-camera [data-cam=cal]").click()`);
    assert.equal((await page.run(look)).dots, 4); // in the whole calibration it is one of the steps
    assert.deepEqual(page.errors, []);
  });

  await t.test("a reminder can be put off for longer", async () => {
    for (const lang of ["zh", "en"]) {
      const card = await browser.page(424, 300);
      await card.open(`cue.html?due&lang=${lang}`);
      const box = `(() => { const c = document.getElementById("cue-card"); return { height: c.offsetHeight, wide: [...c.querySelectorAll("*")].some((n) => n.getBoundingClientRect().right > c.getBoundingClientRect().right), shown: [...c.querySelectorAll("button")].filter((b) => b.offsetHeight).map((b) => b.textContent.trim()) }; })()`;
      const shut = await card.run(box);
      await card.run(`document.querySelector("[data-cact=later]").click()`);
      const open = await card.run(box);
      assert.deepEqual([shut.wide, open.wide, shut.shown.length, open.shown.length], [false, false, 4, 7], lang);
      assert.ok(open.height > shut.height);
      if (lang === "zh") assert.deepEqual(open.shown, ["开始休息", "换一个", "稍后", "", "5 分钟", "10 分钟", "15 分钟"]);
      await card.run(`document.querySelector("[data-minutes='15']").click()`);
      await sleep(1300);
      assert.equal(await card.run(`document.getElementById("cue-card")`), null);
      assert.deepEqual(card.errors, []);
    }
  });

  await t.test("the way from the widget to the main window", async () => {
    const page = await browser.page(420, 520); // its own turn: a tab behind the others is slow to notice the pointer
    const home = `(() => {
      const b = document.querySelector("[data-hact=open_main]"), r = b.getBoundingClientRect(), bar = document.getElementById("w-hover-bar").getBoundingClientRect();
      return [getComputedStyle(b.parentElement).opacity, b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), bar.left >= 0 && bar.right <= innerWidth];
    })()`;
    for (const theme of THEMES) {
      await page.open(`widget.html?theme=${theme}`);
      await page.run(`document.getElementById("w-hover-bar").style.transition = "none"`);
      await page.hover("[data-slot=time]");
      assert.deepEqual(await page.run(home), ["1", true, true], `${theme}: the button shows as soon as the pointer is over the widget`);
    }
  });

  await t.test("during a break the widget counts the break", async () => {
    const page = await browser.page(420, 520);
    const shown = `[...document.querySelectorAll("[data-slot=time], [data-slot=meta]")].map((n) => n.textContent)`;
    for (const theme of THEMES) {
      await page.open(`widget.html?theme=${theme}`);
      const before = await page.run(shown);
      await page.run(`document.querySelector("[data-wact=start_rest]").dispatchEvent(new MouseEvent("click", { bubbles: true }))`);
      await sleep(150);
      const [time, meta] = await page.run(shown);
      assert.match(time, /^0[0-2]:[0-5]\d$/, `${theme}: ${before} became ${time}`);
      assert.equal(meta, "正在休息", String(theme));
      if (theme) continue;
      await sleep(2100);
      assert.notEqual((await page.run(shown))[0], time, "it runs");
    }
    assert.deepEqual(page.errors, []);
  });

  await t.test("the pomodoro says which half it is in, on the home page and on the widget", async () => {
    const page = await browser.page(1280, 860), widget = await browser.page(420, 520);
    const seen = `[document.querySelector("#pom-tabs .active").dataset.half, Boolean(document.querySelector("#pom-dial-container.is-break")), document.getElementById("btn-pom-skip").textContent]`;
    for (const [pom, half] of [["focus", "focus"], ["break", "break"]]) {
      await page.open(`index.html?pom=${pom}`);
      const [tab, tinted, skip] = await page.run(seen);
      assert.deepEqual([tab, tinted], [half, half === "break"], pom);
      assert.ok(skip, "the other half is one press away");
      await widget.open(`widget.html?pom=${pom}`);
      assert.match(await widget.run(`document.querySelector("[data-slot=meta]").textContent`), half === "break" ? /休息/ : /专注/, pom);
    }
    // Pressing goes on to the other half; until then the seconds never replace a button under the pointer
    await page.open("index.html?pom=focus");
    await page.run(`window.kept = [...document.querySelectorAll(".pom-controls button")].map((b) => [b, b.firstChild])`);
    await sleep(2200);
    assert.equal(await page.run(`window.kept.every(([b, text]) => b.isConnected && b.firstChild === text)`), true);
    await page.run(`document.getElementById("btn-pom-skip").click()`);
    await sleep(150);
    assert.equal((await page.run(seen))[0], "break");
    assert.deepEqual([...page.errors, ...widget.errors], []);
  });

  await t.test("both halves of the pomodoro can be set", async () => {
    const page = await browser.page(1280, 860);
    await page.open("index.html");
    const digits = `document.querySelector("#pom-dial-container .pom-digits").textContent`;
    const focus = await page.run(digits);
    await page.run(`document.querySelector('#pom-tabs [data-half="break"]').click()`);
    await sleep(100);
    assert.match(await page.run(digits), /^0?5:00$/);
    await page.run(`document.querySelector('[data-pom-min="10"]').click()`);
    await sleep(150);
    assert.equal(await page.run(digits), "10:00");
    await page.run(`document.querySelector('#pom-tabs [data-half="focus"]').click()`);
    await sleep(100);
    assert.equal(await page.run(digits), focus, "the length of the focus is as it was");
    assert.deepEqual(page.errors, []);
  });

  await t.test("a break brings its countdown into view from anywhere", async () => {
    const page = await browser.page(1100, 560);
    const seen = `(() => { const r = document.querySelector(".rest-clock")?.getBoundingClientRect(); return Boolean(r?.width) && r.top >= 0 && r.bottom <= innerHeight && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.className === "rest-clock"; })()`;
    const start = `document.getElementById("btn-start-rest").click()`; // the reminder and the widget reach this page as the same change of state
    const from = {
      settings: `document.querySelector('[data-nav="settings"]').click()`,
      analytics: `document.querySelector('[data-nav="analytics"]').click()`,
      "further down": `document.querySelector(".view-scroll").scrollTop = 9999`,
      "the full view": `document.getElementById("hero-vista").click()`,
    };
    for (const layout of ["even", "view", "immerse"]) {
      for (const [name, go] of Object.entries(from)) {
        await page.open("index.html?theme=4&view=settings");
        await page.run(`document.querySelector('[data-layout-pick="${layout}"]').click()`);
        await sleep(100);
        await page.run(`document.querySelector('[data-nav="main"]').click()`);
        await page.run(go);
        await sleep(100);
        if (name !== "further down") assert.equal(await page.run(seen), false);
        await page.run(start);
        await sleep(500);
        assert.equal(await page.run(seen), true, `${layout}, from ${name}`);
      }
    }
    await page.run(`document.querySelector('[data-nav="settings"]').click()`);
    await sleep(1300);
    assert.equal(await page.run(`document.getElementById("view-settings").classList.contains("hidden")`), false, "during the break other pages stay open");
    assert.deepEqual(page.errors, []);
  });

  await t.test("theme changes leave nothing behind", async () => {
    const page = await browser.page(1280, 860);
    await page.open("index.html?theme=1&view=settings");
    for (const theme of [1, 10, 9, 4, 1, 3]) {
      await page.run(`document.querySelector('[data-theme-pick="${theme}"]').click()`);
      await sleep(120);
      const seen = await page.run(`({ pets: document.querySelectorAll("#widget-preview-stage .pet").length, boats: document.querySelectorAll("#widget-preview-stage .skiff").length,
        afloat: document.querySelectorAll("#hero-map .orbit-cat").length, hidden: document.querySelector("#widget-preview-stage .pet-host").classList.contains("hidden") })`);
      assert.deepEqual(seen, { pets: 1, boats: Number(theme === 10), afloat: Number(theme === 9), hidden: theme === 1 }, `theme ${theme}`);
      await healthy(page, `after changing to ${theme}`);
    }
  });

  await t.test("the record turns on one axis", async () => {
    const page = await browser.page(420, 520);
    const sample = (parts) => page.run(`(() => {
      const nodes = ${JSON.stringify(parts)}.map((q) => document.querySelector(q)), turning = document.getAnimations().filter((a) => a.animationName === "spinLP");
      const centre = (n) => { const m = n.getScreenCTM(), x = n.cx.baseVal.value, y = n.cy.baseVal.value; return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; };
      const angles = new Set(); let first, off = 0;
      for (let i = 0; i < 72; i++) {
        for (const a of turning) { a.pause(); a.currentTime = (a.effect.getTiming().duration * i) / 72; }
        const m = nodes[0].getScreenCTM();
        angles.add(Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI));
        for (const n of nodes) { const c = centre(n); first ??= c; off = Math.max(off, Math.hypot(c[0] - first[0], c[1] - first[1])); }
      }
      return { angles: angles.size, off };
    })()`);
    await page.open("widget.html?theme=3");
    const disc = await sample(["[data-slot=disc-label]", "[data-slot=disc-ring]", "[data-slot=disc-rim]"]);
    await page.open("index.html?theme=3");
    const platter = await sample(["#hero-art .platter circle"]);
    for (const seen of [disc, platter]) assert.ok(seen.angles >= 65 && seen.off < 0.1, JSON.stringify(seen));
  });
});
