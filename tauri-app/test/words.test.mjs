// English everywhere: every sentence the background process can say, and every page as it is shown.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { hasBrowser, launch, sleep } from "./browser.mjs";
import { HAN, own, say, setLang, t } from "../src/i18n.js";
import { EN } from "../src/en.js";
import { dimLine } from "../src/format.js";

const core = (name) => readFileSync(resolve(import.meta.dirname, "../../eyecare", name), "utf8");

test("sentences, numbers and the user's own words", () => {
  setLang("en");
  assert.equal(t("连续用眼 1 分 5 秒，画面偏亮，提醒会早约 40 秒。"), "1 min 5 s without a break; bright screen. The reminder comes about 40 s sooner.");
  assert.equal(t("刚玩了约 30 分钟游戏（99% 的时间操作密集，中途停下 2 次），闭眼或看看远处，歇一会儿吧。"), "About 30 min of gaming (busy input 99% of the time, 2 pauses). Close your eyes or look far away for a while.");
  assert.equal(t("今日 1 轮"), "1 today");
  assert.equal(t("今日 2 轮"), "2 today");
  assert.equal(t("当前：{a}", { a: "阅读" }), "Now: 阅读");
  assert.equal(say(`<b title="关闭">待办</b><i data-kind="阅读">${own("阅读 <u>1</u>")}</i><i>阅读</i>`),
    `<b title="Close">To-do</b><i data-kind="阅读"><span translate="no">阅读 <u>1</u></span></i><i>Reading</i>`);
  setLang("zh");
  assert.equal(t("今日 2 轮"), "今日 2 轮");
  assert.equal(say("<b>待办</b>"), "<b>待办</b>");
});

test("the gaps in a translation are the ones in its key", () => {
  for (const [key, said] of Object.entries(EN)) {
    const gaps = new Set([...key.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
    const used = new Set([...said.matchAll(/\{(\w+)/g)].map((m) => m[1]));
    assert.deepEqual([...used].filter((g) => !gaps.has(g)), [], key);
    assert.ok(!HAN.test(said), key);
  }
});

// Lines that never reach the screen: they stay in stored records or in the technical log.
const UNSEEN = /模拟轻提示|撤销建议|离机重置|计时"|高输入 \{|无已显示|产生建议|推迟 ·|无符合时段|无记录|HDR|夜间室内/;
/** Chinese text in Python source, with 7 standing in for whatever is filled in. */
const spoken = (source) => [...source.matchAll(/(?<![\w])(f?)"((?:[^"\\\n]|\\.)*)"/g)]
  .map((m) => (m[1] ? m[2].replace(/\{[^{}]*:\.\d%\}/g, "7%").replace(/\{(?:[^{}]|\{[^{}]*\})*\}/g, "7") : m[2]))
  .filter((s) => HAN.test(s) && !UNSEEN.test(s));

test("the background process", () => {
  setLang("en");
  // The recap builds "more" and "less" into its sentences; both ways have to be known.
  const recap = spoken(core("core/recap.py").replace(/verb = .*/g, "").replaceAll("晚上看偏亮画面的时间比上周{verb}", "晚上看偏亮画面的时间比上周变多").replaceAll("{verb}", "增加"));
  const lines = [...recap, ...recap.map((s) => s.replace("增加", "减少").replace("变多", "变少")), ...spoken(core("core/timing.py")),
    ...spoken(core("core/insights.py").replace(/^LABELS=.*|^ADVICE=.*|return f".*/gm, "")), // LABELS are keys; format.js names them
    ...spoken(core("core/game_session.py").replace("{fact_str}，{advice}", "（{x}），{advice}")), ...spoken(core("settings.json").replaceAll('":"', '" "'))];
  const missing = lines
    .map((s) => [s, t(s)]).filter(([, said]) => HAN.test(said));
  assert.deepEqual(missing, []);
  setLang("zh");
});

test("what the dimmed screen is said to do", () => {
  const dim = { amount: 0.12, state: "on", why: ["night", "tired"], problem: "" };
  assert.equal(dimLine(dim), "现在调暗了 12%，因为天黑了，眼睛也有点累");
  setLang("en");
  assert.equal(dimLine(dim), "Dimmed by 12% as it is dark outside and your eyes are a little tired");
  for (const other of [...["night", "tired"].map((k) => ({ why: [k] })), ...["off", "paused", "app", "full", "idle"].map((state) => ({ state })), { problem: "filter" }, { problem: "failed" }])
    assert.ok(!HAN.test(dimLine({ ...dim, ...other })), JSON.stringify(other));
  assert.ok(!HAN.test(t("不检测这个应用") + t("只记用眼时间") + t("应用已排除")));
  setLang("zh");
});

let browser;
before(async () => { if (hasBrowser) browser = await launch(); });
after(() => browser?.close());
const opts = { skip: !hasBrowser && "Microsoft Edge is not installed" };

/** Chinese left on the page, outside what the user wrote and what is painted into a picture. */
const LEFT = `(() => {
  const han = /[\\u3400-\\u9fff]/, out = [];
  const walk = (n) => {
    if (n.nodeType === 3) return han.test(n.data) && out.push(n.data.trim());
    if (n.nodeType !== 1 || n.getAttribute("translate") === "no" || n.tagName === "SCRIPT" || n.tagName === "STYLE") return;
    for (const a of ["title", "placeholder", "aria-label", "data-tip", "label"]) if (han.test(n.getAttribute(a) || "")) out.push(a + ": " + n.getAttribute(a));
    n.childNodes.forEach(walk);
  };
  walk(document.body);
  return [...new Set(out)];
})()`;

test("pages in English", opts, async (t) => {
  await t.test("main window", async () => {
    const page = await browser.page(1280, 860);
    for (const theme of [0, 3, 4, 8, 10]) {
      await page.open(`index.html?lang=en&theme=${theme}`);
      assert.deepEqual(await page.run(LEFT), [], `home ${theme}`);
    }
    for (const view of ["analytics", "settings"]) {
      await page.run(`document.querySelector('[data-nav="${view}"]').click()`);
      await sleep(200);
      assert.deepEqual(await page.run(LEFT), [], view);
    }
    await page.run(`document.querySelector('[data-nav="main"]').click(); document.getElementById("btn-start-rest").click()`);
    await sleep(100);
    assert.deepEqual(await page.run(LEFT), [], "break");
    assert.equal(await page.run(`document.documentElement.lang`), "en");
    assert.deepEqual(page.errors, []);
  });
  await t.test("tour", async () => {
    const page = await browser.page(1240, 760);
    await page.open("index.html?tour=0&lang=zh");
    await page.click('.tour [data-lang="en"]');
    await sleep(1500);
    for (let i = 0; i < 8; i++) {
      assert.deepEqual(await page.run(LEFT), [], `step ${i + 1}`);
      if (i < 7) await page.click('.tour [data-go="next"]');
    }
  });
  await t.test("widget", async () => {
    const page = await browser.page(420, 900);
    for (const theme of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      await page.open(`widget.html?lang=en&theme=${theme}&attach=pomodoro,todo,note,charts,today,load,hours,mix,rest${theme === 0 ? "&edit=1" : ""}`);
      assert.deepEqual(await page.run(LEFT), [], `widget ${theme}`);
    }
  });
  await t.test("switching in the settings", async () => {
    const page = await browser.page(1280, 860);
    await page.open("index.html?lang=zh&view=settings");
    await page.run(`document.querySelector('[data-lang-pick="en"]').click()`);
    await sleep(1500);
    assert.equal(await page.run(`document.querySelector(".nav-tab.active").textContent`), "Settings", "back on the same page, in English");
    assert.deepEqual(await page.run(LEFT), []);
  });
});
