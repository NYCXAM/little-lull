// The product page in both languages, opened the way visitors get it.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { hasBrowser, launch, sleep } from "./browser.mjs";
import { WORDS } from "../../site/words.js";

const keys = (o, at = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${at}${k}.`) : [`${at}${k}`]));

test("both languages say the same things", () => {
  assert.deepEqual(keys(WORDS.en).sort(), keys(WORDS.zh).sort());
  assert.ok(!/[\u3400-\u9fff]/.test(JSON.stringify({ ...WORDS.en, other: "" })));
});

/** Chinese a reader of the English page could meet: words, labels, small pictures and the app in its frames. */
const CHINESE = `(async () => {
  const han = /[\\u3400-\\u9fff\\u3001\\u3002\\uff01-\\uff5e]/, found = new Set(), pictures = new Set();
  const walk = (doc) => {
    for (const el of doc.querySelectorAll("body, body *")) {
      if (/^(script|style)$/i.test(el.tagName) || el.lang === "zh-CN" || el.closest("[data-kind], select")) continue;
      for (const n of el.childNodes) if (n.nodeType === 3 && han.test(n.data) && !/^[中文龙井]+$/.test(n.data.trim())) found.add(n.data.trim());
      for (const a of ["title", "aria-label", "placeholder", "alt"]) if (han.test(el.getAttribute(a) || "")) found.add(a + ": " + el.getAttribute(a));
      if (el.tagName === "IMG" && el.src.startsWith("blob:")) pictures.add(el.src);
      if (el.tagName === "IFRAME" && el.contentDocument?.body) walk(el.contentDocument);
    }
  };
  walk(document);
  for (const url of pictures) for (const [, a, b] of (await (await fetch(url)).text()).matchAll(/>([^<]+)<|(?:title|aria-label)="([^"]*)"/g)) if (han.test(a || b) && !/^[龙井]$/.test(a || b)) found.add("picture: " + (a || b));
  return [...found];
})()`;

let browser;
before(async () => { if (hasBrowser) browser = await launch({ site: true }); });
after(() => browser?.close());

test("the page", { skip: !hasBrowser && "Microsoft Edge is not installed" }, async (t) => {
  await Promise.all(["zh", "en"].map((lang) => t.test(lang, async () => {
    const page = await browser.page(1440, 860);
    await page.open(`${lang}/`);
    await sleep(500);
    assert.equal((await page.run(`document.documentElement.lang`)).slice(0, 2), lang);
    for (const width of [1440, 768, 390]) {
      await page.size(width, 860);
      await sleep(200);
      assert.ok(await page.run(`document.documentElement.scrollWidth <= innerWidth`), `${width}: nothing sticks out sideways`);
    }
    const other = await page.run(`[...document.querySelectorAll("a")].find((a) => a.hreflang)?.getAttribute("href")`);
    assert.match(other, new RegExp(`/${lang === "zh" ? "en" : "zh"}/`), "a link to the other language");
    assert.deepEqual(page.errors, []);
  })));

  await t.test("no Chinese is left on the English page, in any theme", async () => {
    const page = await browser.page(1440, 860);
    for (let theme = 0; theme < 12; theme++) {
      await page.open(`en/?theme=${theme}`);
      if (!theme) await sleep(700); // the small pictures come one by one
      assert.deepEqual(await page.run(CHINESE), [], `theme ${theme}`);
    }
  });

  await t.test("the words on the widget stay clear of the bars behind them, in any theme and language", async () => {
    const page = await browser.page(1440, 860);
    for (const lang of ["en", "zh"])
      for (let theme = 0; theme < 12; theme++) {
        await page.open(`${lang}/?theme=${theme}`);
        const [end, start, long, max] = await page.run(`(() => {
          const at = (slot) => document.querySelector("#piece [data-slot=" + slot + "]"), words = at("meta");
          return [words.getBoundingClientRect().right, at("sbars")?.getBoundingClientRect().left ?? null, words.getComputedTextLength(), Number(at("strain").dataset.max)];
        })()`);
        if (theme === 3) assert.ok(long <= max, `${lang} ${theme}: ${long} wide, there is room for ${max}`); // the turntable has its needle instead
        else assert.ok(start - end > 0, `${lang} ${theme}: words end at ${end}, bars start at ${start}`);
      }
  });

  await t.test("the desk piece shows every card to its end, in English too", async () => {
    const page = await browser.page(1280, 640);
    await page.open("en/?theme=1"); // the balloon is the tallest
    await page.run(`document.documentElement.style.scrollBehavior = "auto"; document.getElementById("widget").scrollIntoView()`);
    for (const add of ["", "charts", "mix", "camera", "note", "hours", "today"]) {
      if (add) await page.run(`document.querySelector('[data-hang="${add}"]').click()`);
      const look = `(() => { const f = document.getElementById("real"), d = f.contentDocument, cards = d.querySelectorAll(".attach-card"); return { cards: cards.length, room: cards.length ? f.offsetHeight - cards[cards.length - 1].getBoundingClientRect().bottom : -1 }; })()`;
      let seen;
      for (let i = 0; i < 60; i++) { // it loads anew, then the frame grows to its size
        await sleep(100);
        seen = await page.run(look);
        if (i > 4 && seen.cards === (add ? 3 : 2) && seen.room >= 4) break;
      }
      assert.ok(seen.cards === (add ? 3 : 2) && seen.room >= 4, `${add || "at first"}: ${JSON.stringify(seen)}`);
      assert.deepEqual(await page.run(CHINESE), [], `with ${add || "the first cards"}`);
    }
  });

  await t.test("and its edit panel to the side, on a phone too", async () => {
    for (const width of [1280, 390, 360]) {
      const page = await browser.page(width, 780);
      await page.open("en/?theme=1");
      await page.run(`document.documentElement.style.scrollBehavior = "auto"; document.getElementById("widget").scrollIntoView()`);
      const inside = `document.getElementById("real").contentDocument`;
      for (let i = 0; i < 60 && !(await page.run(`Boolean(${inside}.querySelector(".attach-card"))`)); i++) await sleep(100);
      await page.run(`${inside}.querySelector('[data-hact="edit"]').click()`);
      await sleep(600);
      const seen = await page.run(`(() => { const f = document.getElementById("real"), r = f.getBoundingClientRect(), d = f.contentDocument; return { spare: d.documentElement.clientWidth - d.getElementById("widget-stage").getBoundingClientRect().right, left: r.left, right: innerWidth - r.right }; })()`);
      assert.ok(seen.spare >= 0 && seen.left >= 0 && seen.right >= 0, `${width}: ${JSON.stringify(seen)}`);
      assert.deepEqual(await page.run(CHINESE), []);
    }
  });

  await t.test("how long a round lasts, as in tests/test_round_length.py", async () => {
    const page = await browser.page(1440, 860);
    await page.open("en/");
    const pick = async (look, hand) => page.run(`(() => { document.querySelectorAll('[data-pick="page"] button')[${look}].click(); document.querySelectorAll('[data-pick="hand"] button')[${hand}].click(); return Number(document.getElementById("mins").textContent); })()`);
    assert.equal(await pick(1, 1), 30, "ordinary use takes the time that was set");
    assert.equal(await pick(0, 0), 35, "easy use, a sixth more at most");
    assert.equal(await pick(2, 2), 20, "hard use, a third less at most");
    assert.equal(await pick(2, 1), 22, "the number in the tile about small print");
  });

  await t.test("everything that can be pressed answers with a sound", async () => {
    const page = await browser.page(1440, 860);
    await page.open("zh/");
    await page.run(`document.documentElement.style.scrollBehavior = "auto"; window.sounds = 0;
      for (const [kind, counts] of [[OscillatorNode, () => true], [AudioBufferSourceNode, (n) => n.buffer.duration > 0.6]]) { const start = kind.prototype.start; kind.prototype.start = function (...a) { if (counts(this)) sounds++; return start.apply(this, a); }; } 1`);
    for (const what of ['[data-hour="day"]', '#themes [data-world="0"]', '#themes [data-world="4"]', "#next", "#steps li:nth-child(1) button", "#steps li:nth-child(3) button", '[data-pick="page"] button:last-child', "#camPick button", '[data-hang="note"]', '#shelf [data-world="9"]', "#nap", '[data-pet="7"]', "#bars button", '[data-stop="stats"]']) {
      await page.run(`document.querySelector(${JSON.stringify(what)}).scrollIntoView({ block: "center" })`);
      await sleep(150);
      const before = await page.run("sounds");
      await page.click(what);
      await sleep(60);
      assert.ok(await page.run("sounds") > before, what);
    }
    await page.click("#steps li:nth-child(1) button");
    assert.deepEqual(page.errors, []);
  });

  await t.test("the landscape keeps its size while the page moves, and a new one ends as one moving picture", async () => {
    const page = await browser.page(1440, 860);
    await page.open("zh/?theme=0");
    const wide = `document.querySelector("#view svg").getBoundingClientRect().width`;
    const before = await page.run(wide);
    await page.run(`document.documentElement.style.scrollBehavior = "auto"; scrollTo(0, 400)`);
    await sleep(100);
    assert.equal(await page.run(wide), before, "at a new size every layer is painted anew, and a quick scroll shows it half done");
    for (const theme of [10, 5, 9]) {
      await page.run(`document.querySelector('#themes [data-world="${theme}"]').click()`);
      await sleep(theme === 5 ? 20 : 250);
      await page.run(`scrollBy(0, ${theme === 5 ? -200 : 200})`);
    }
    const seen = `[...document.querySelectorAll("#view > *")].map((el) => el.localName).join()`;
    for (let i = 0; i < 40 && (await page.run(seen)) !== "svg"; i++) await sleep(100);
    assert.equal(await page.run(seen), "svg");
    assert.equal(await page.run(`document.getElementById("where").textContent`), "太空舱");
    assert.deepEqual(page.errors, []);
  });

  await t.test("the pictures of what you are doing come one at a time", async () => {
    const page = await browser.page(1440, 860);
    await page.open("zh/");
    const most = await page.run(`(() => {
      const turns = document.querySelector(".t-scene").getAnimations({ subtree: true }).filter((a) => a.animationName === "turn");
      let most = 0;
      for (let ms = 12000; ms < 24000; ms += 50) {
        for (const a of turns) { a.pause(); a.currentTime = ms; }
        most = Math.max(most, [...document.querySelectorAll(".t-scene .win > div")].filter((d) => Number(getComputedStyle(d).opacity) > 0.02).length);
      }
      return most;
    })()`);
    assert.equal(most, 1);
  });

  await t.test("all twelve landscapes and pets fill complete rows", async () => {
    const page = await browser.page(1766, 980);
    await page.open("zh/?theme=11");
    for (const [width, themes, pets] of [[1766, 6, 12], [1366, 6, 12], [1120, 6, 6], [960, 4, 6], [390, 2, 3]]) {
      await page.size(width, 980);
      for (const [id, columns] of [["themes", themes], ["hill", pets]]) {
        const rows = await page.run(`(() => {
          const counts = {};
          for (const el of document.getElementById("${id}").children) {
            counts[el.offsetTop] = (counts[el.offsetTop] || 0) + 1;
          }
          return Object.values(counts);
        })()`);
        assert.deepEqual(rows, Array(12 / columns).fill(columns), id + " at " + width);
      }
    }
  });

  await t.test("the twelfth theme has a sound preview and a shareable week on mobile", async () => {
    const page = await browser.page(390, 850);
    await page.open("en/?theme=11");
    await sleep(450);
    assert.deepEqual(await page.run('["themes", "hill"].map(id => document.getElementById(id).children.length)'), [12, 12]);
    const pressed = 'document.getElementById("listen").getAttribute("aria-pressed")';
    assert.equal(await page.run(pressed), "false");
    await page.run('document.getElementById("listen").click()');
    assert.equal(await page.run(pressed), "true");
    await page.run(`document.querySelector('#themes [data-world="6"]').click()`);
    assert.equal(await page.run(pressed), "false");
    await sleep(750);
    await page.run('document.getElementById("weekly").click()');
    const ready = '!!document.querySelector(".week-view [data-save]:enabled")';
    for (let i = 0; i < 80 && !await page.run(ready); i++) await sleep(150);
    assert.equal(await page.run(ready), true, JSON.stringify(page.errors));
    assert.deepEqual(page.errors, []);
  });

  await t.test("the first screen leads to the newest release, in both languages", async () => {
    for (const [lang, width, height] of [["zh", 1440, 860], ["en", 1440, 860], ["zh", 390, 660], ["en", 390, 660]]) {
      const page = await browser.page(width, height);
      await page.open(`${lang}/`);
      const get = await page.run(`(() => { const a = document.querySelector(".go .main"); return { to: a.href, low: a.getBoundingClientRect().bottom }; })()`);
      assert.equal(get.to, "https://github.com/NYCXAM/little-lull/releases/latest");
      assert.ok(get.low < height, `${lang} at ${width}: seen without scrolling`);
    }
  });

  await t.test("on a phone the landscape stays behind the desk piece, and the demo opens over the whole screen", async () => {
    const page = await browser.page(390, 760);
    await page.open("en/?theme=9");
    const wall = await page.run(`(() => {
      const [far, near] = document.querySelectorAll("#widget .wall");
      return { far: getComputedStyle(far).display, near: near.offsetHeight, wide: near.offsetWidth, page: document.documentElement.clientWidth };
    })()`);
    assert.equal(wall.far, "none");
    assert.ok(wall.near > 400 && wall.near < 760, `${wall.near} px: no taller than the screen, or the picture is blown up`);
    assert.ok(wall.wide >= wall.page, "from edge to edge");

    await page.run(`document.documentElement.style.scrollBehavior = "auto"; document.getElementById("screen").scrollIntoView({ block: "center" })`);
    await sleep(300);
    const at = await page.run("scrollY");
    const full = `document.getElementById("try").classList.contains("full")`;
    for (const way of ["#shut", "back"]) {
      await page.click("#enter");
      await sleep(400);
      const seen = await page.run(`(() => {
        const box = (id) => { const r = document.querySelector(id).getBoundingClientRect(); return [r.top, r.bottom, r.width, r.height]; };
        return { frame: box("#screen iframe"), shut: box("#shut"), tall: innerHeight, inner: document.querySelector("#screen iframe").contentWindow.innerWidth };
      })()`);
      assert.ok(seen.shut[0] >= 0 && seen.shut[1] <= seen.frame[0], "the way back stands above the demo");
      assert.ok(seen.shut[3] >= 44);
      assert.ok(seen.frame[1] <= seen.tall && seen.frame[3] > 600);
      assert.ok(Math.abs(seen.inner - seen.frame[2]) <= 1, "at its real size, not scaled down");
      if (way === "back") await page.run("history.back(); 1");
      else await page.click(way);
      await sleep(300);
      assert.equal(await page.run(full), false, way);
      assert.equal(await page.run("scrollY"), at, "back where it was");
    }

    await page.run(`document.querySelector('[data-stop="settings"]').click()`);
    await sleep(2000);
    assert.equal(await page.run(full), true);
    const app = await page.run(`(() => {
      const doc = document.querySelector("#screen iframe").contentDocument;
      return { side: doc.documentElement.scrollWidth - doc.documentElement.clientWidth, tab: doc.querySelector('[data-nav="settings"]').offsetHeight };
    })()`);
    assert.ok(app.side <= 0 && app.tab >= 40);
    assert.deepEqual(page.errors, []);
  });
});
