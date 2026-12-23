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
});
