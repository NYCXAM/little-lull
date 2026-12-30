// English everywhere: every sentence the background process can say, and every page as it is shown.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { hasBrowser, launch, sleep } from "./browser.mjs";
import { HAN, own, say, setLang, t } from "../src/i18n.js";
import { EN } from "../src/en.js";
import { bigClock, dimEach, dimGuess, dimLine, paceLevel, paceLines, paceMark, setText } from "../src/format.js";
import { PICTURE, TIP, cameraCells, cameraLine, cameraPicture } from "../src/camera-ui.js";
import { updateLine } from "../src/update.js";
import { weekWords, wrapped } from "../src/week.js";

const core = (name) => readFileSync(resolve(import.meta.dirname, "../../eyecare", name), "utf8");

test("setText skips identical writes and updates when text changes", () => {
  let writes = 0;
  let cur = "开始";
  const el = {
    get textContent() { return cur; },
    set textContent(v) { writes++; cur = v; },
  };
  assert.equal(setText(el, "开始"), false);
  assert.equal(writes, 0);
  assert.equal(setText(el, "暂停"), true);
  assert.equal(writes, 1);
  assert.equal(cur, "暂停");
  assert.equal(setText(el, "暂停"), false);
  assert.equal(writes, 1);
  assert.equal(setText(null, "x"), false);
  setLang("en"); // translated here, and only once
  assert.equal(setText(el, "暂停"), true);
  assert.equal(cur, t("暂停"));
  assert.equal(setText(el, "更新到 {v}", { v: "2.3.0" }), true);
  assert.ok(cur.includes("2.3.0") && !HAN.test(cur));
  assert.equal(setText(el, t("更新到 {v}", { v: "2.3.0" })), false);
  setLang("zh");
});

test("sentences, numbers and the user's own words", () => {
  setLang("en");
  assert.equal(t("连续用眼 1 分 5 秒，画面偏亮，提醒会早约 40 秒。"), "1 min 5 s without a break; bright screen. The reminder comes about 40 s sooner.");
  assert.equal(t("刚玩了约 30 分钟游戏（99% 的时间操作密集，中途停下 2 次），闭眼或看看远处，歇一会儿吧。"), "About 30 min of gaming (busy input 99% of the time, 2 pauses). Close your eyes or look far away for a while.");
  assert.equal(t("休息较短，用眼时间减少了 7 分 30 秒。"), "A short break took 7 min 30 s off the timer.");
  assert.equal(t("已记下你歇了 30 秒，用眼时间减少了 45 秒。"), "Noted: a short 30 s rest took 45 s off the timer.");
  for (const s of ["已记下你歇了 30 秒，用眼时间接着算。", "离开了 30 秒，用眼时间减少了 5 分钟。", "离开了 30 秒，用眼时间接着算。", "歇满 60 秒，用眼时间就重新计算"]) assert.ok(!HAN.test(t(s)), s);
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

test("why the screen is not being read", () => {
  setLang("en");
  const reasons = spoken(core("core/vision.py").match(/^REASONS=\{[^}]*\}/m)[0].replaceAll("HDR", "Hdr")).map((s) => s.replace("Hdr", "HDR"));
  assert.ok(reasons.length > 15);
  const bridge = core("bridge.py");
  const paused = spoken(bridge.slice(bridge.indexOf("self.blind_why = ("), bridge.indexOf("def backlight_level")));
  assert.equal(paused.length, 3);
  const more = ["有效", "无更新，等待首帧", "前台未确认或已排除", "应用已排除", "等待可以分析的应用", "正在开始", "图形接口异常 · HRESULT 887A0005", "采样异常 · 2",
    "本次采样结束", "采样协议异常，请重新编译 native", "前台窗口已切换，等待新帧", "已急停 · 移除 STOP 后需手动开启", "屏幕分析程序不可用，请运行 native/build.cmd", "屏幕分析暂停中"];
  assert.deepEqual([...reasons, ...paused, ...more].filter((s) => HAN.test(t(s))), []);
  assert.equal(t("没有在分析画面：{a}", { a: t("桌面锁定") }), "Not reading the screen: The desktop is locked");
  setLang("zh");
});

test("how hard the eyes work and what it does to the round", () => {
  assert.deepEqual([0.8, 6 / 7, 0.92, 1, 1.15, 1.2, 1.5, 2].map(paceLevel), [0, 0, 0, 1, 1, 2, 2, 2]);
  assert.deepEqual([0.8, 6 / 7, 0.93, 1.15, 1.5, 2].map((v) => +paceMark(v).toFixed(2)), [0, 0, 0.33, 0.67, 1, 1]);
  const live = { stamina: { overtime: 0 }, pace: { speed: 1.25, set_s: 1800, shift_s: 370, why: "键鼠操作较多、小字或文字较密，提前约 4 分钟。之前超时用眼较久，提前约 2 分钟。" } };
  const { name, speed, when } = paceLines(live);
  assert.deepEqual([name, speed, when], ["费眼", "倒计时走得快 25%", "这轮会提前约 6 分钟休息"]);
  setLang("en");
  assert.equal(t(when), "Break about 6 min early");
  assert.equal(paceLines(live).why, "Rounds are set to 30 min. About 4 min sooner: a lot of input, small or dense text. About 2 min sooner: you went well past the last break.");
  const live_py = core("core/live.py");
  const parts = spoken(live_py.slice(live_py.indexOf("why=dict(eyes="), live_py.indexOf("said=[")));
  assert.ok(parts.length >= 8);
  const lines = [...parts.map((p) => `${p}，推后约 3 分钟。`), ...[{ paused: true }, { prompt: {} }, { stamina: { overtime: 90 } }, { pace: { ...live.pace, shift_s: null } }, { pace: { ...live.pace, shift_s: null, fixed: true } },
    ...[0.88, 1, 1.3].flatMap((speed) => [0, -200].map((shift_s) => ({ pace: { speed, shift_s, set_s: 1800, why: "" } })))].flatMap((o) => Object.values(paceLines({ ...live, ...o })))];
  assert.deepEqual(lines.filter((s) => HAN.test(t(String(s)))), []);
  setLang("zh");
});

test("the big clock stands at what it showed when everything is paused", () => {
  const live = { paused: false, estimate: 900, rest: null };
  const running = { phase: "focus", left: 600, running: true, holding: true, waiting: false, held: false };
  const stopped = { ...running, running: false, held: true };
  for (const more of [{}, { phase: "break" }, { holding: false }, { holding: false, left: 1200 }])
    assert.deepEqual(bigClock({ live: { ...live, paused: true }, desk: { ...stopped, ...more } }), bigClock({ live, desk: { ...running, ...more } }));
  assert.deepEqual(bigClock({ live: { ...live, paused: true }, desk: { ...running, running: false } }), { half: "", left: 900 });
});

test("what the dimmed screen is said to do", () => {
  const dim = { amount: 0.12, state: "on", why: ["night", "tired"], problem: "" };
  assert.equal(dimLine(dim), "现在调暗了 12%，因为晚上画面偏亮，眼睛也有点累");
  setLang("en");
  assert.equal(dimLine(dim), "Dimmed by 12% as the screen is bright for the evening and your eyes are a little tired");
  for (const other of [...[["night"], ["room"], ["room", "tired"]].map((why) => ({ why })), ...["off", "paused", "app", "full", "idle", "soon"].map((state) => ({ state })), { problem: "filter" }, { problem: "failed" }])
    assert.ok(!HAN.test(dimLine({ ...dim, ...other })), JSON.stringify(other));
  assert.ok(!HAN.test(dimGuess({ state: "idle", unknown: ["page", "monitor"] })));
  assert.ok(/few hours/.test(dimGuess({ state: "on", resting: true })) && !HAN.test(dimGuess({ state: "on", resting: true })));
  assert.ok(/software/.test(dimGuess({ state: "off", refused: true })) && !HAN.test(dimGuess({ state: "on", unknown: ["page"], refused: true })));
  assert.equal(dimEach({ state: "on", screens: [0.12, 0], problem: "" }), " (main screen 12%, second screen 0%)");
  assert.match(dimGuess({ state: "on", together: true }), /^Dimmed by software, all/);
  assert.equal(dimEach({ state: "on", screens: [0.12] }) + dimEach({ state: "off", screens: [0, 0] }), "");
  assert.equal(dimGuess({ state: "off", unknown: ["page"] }) + dimGuess({ state: "on", unknown: [] }), "");
  assert.ok(!HAN.test(t("不检测这个应用") + t("只记用眼时间") + t("应用已排除")));
  setLang("zh");
});

test("what is said about new versions", () => {
  const info = { version: "2.0.0", installed: true, zip: false, found: null }, more = { ...info, found: "2.1.0" };
  assert.equal(updateLine({ info: more, step: "" }), "有新版本 2.1.0。更新时会重启，设置和统计都会保留");
  setLang("en");
  const lines = [["", info], ["", more], ["", { ...more, installed: false }], ["", { ...more, installed: false, zip: true }],
    ["", { ...more, installed: false, mac: true, reason: "move" }], ["", { ...more, installed: false, mac: true, reason: "readonly" }],
    ["no-install", { ...info, mac: true }],
    ...["checking", "latest", "silent", "download", "no-download", "no-verify", "no-install"].map((step) => [step, info])]
    .map(([step, info]) => updateLine({ info, step, percent: 40 }));
  lines.push(updateLine({ info, step: "download", percent: 100 }));
  assert.equal(new Set(lines).size, lines.length, "each says something of its own");
  assert.deepEqual([...lines, t("更新到 {v}", { v: "2.1.0" }), t("当前 {v}", { v: "2.0.0" })].filter((s) => HAN.test(s)), []);
  assert.ok(!/Windows/i.test(updateLine({ info: { ...info, mac: true }, step: "no-install" })));
  setLang("zh");
});

test("what the picture of the week says", () => {
  const days = [3, 0, 0, 2, 4, 1, 0].map((rests, i) => ({ date: `2026-12-${22 + i}`, use_s: i === 1 ? 0 : 7200, rests }));
  const week = { days, use_s: 43200, rests: 10 };
  const few = { week: { ...week, rests: 2 } };
  const zh = weekWords({ week, recap_weekly: ["本周平均每次连续用眼比上周减少了 7 分钟（31 分 → 24 分）。"] });
  assert.deepEqual([zh.dates, zh.title], ["12月22日 – 12月28日", "本周好好休息了 10 次"]);
  assert.deepEqual(zh.bars.map((b) => b.label), ["3", "", "0", "2", "4", "1", "0"], "a day without the computer is not a day without breaks");
  assert.deepEqual([weekWords(few).title, weekWords(few).bars[0].label], ["本周用眼 12 小时", "2.0"], "hardly any breaks: the hours instead");
  setLang("en");
  const en = weekWords({ week, recap_weekly: ["本周平均每次连续用眼比上周减少了 7 分钟（31 分 → 24 分）。"] });
  assert.deepEqual([en.dates, en.title, en.bars[0].name], ["Dec 22 – Dec 28", "10 proper breaks this week", "Tue"]);
  assert.ok(!HAN.test(JSON.stringify([en, weekWords(few)])));
  setLang("zh");
  const eight = (s) => wrapped(s, 8, (x) => x.length);
  assert.deepEqual(eight("今天看了很多小字。休息吧"), ["今天看了很多小", "字。休息吧"], "no line starts with a full stop");
  assert.deepEqual(eight("a break now and then"), ["a break", "now and", "then"]);
});

test("what the camera says", () => {
  setLang("en");
  const seen = { on: true, state: "on", hold: "", presence: "here", cm: 58, rate: 12, room: 0.9 };
  assert.equal(t(cameraLine(seen)), "About 58 cm from the screen · 12 blinks a minute · room bright enough");
  const others = [{ on: false }, { rate: 1, room: 0.3 }, { dark: true }, { cm: null, rate: null, room: null }, { presence: "away" }, { presence: "head" },
    ...["starting", "denied", "busy", "missing", "failed", "off"].map((state) => ({ state })), ...["app", "paused", "locked", "rest", "idle"].map((hold) => ({ hold }))];
  const lines = [...others.map((o) => cameraLine({ ...seen, ...o })), ...Object.values(TIP).flatMap(([title, text]) => [title, text(41)])];
  // Everything else in that file, with 7 for what is filled in
  const source = readFileSync(resolve(import.meta.dirname, "../src/camera-ui.js"), "utf8").replace(/\/\*[^]*?\*\/|\/\/ .*/g, "");
  lines.push(...[...source.matchAll(/"([^"\n]*)"/g)].map((m) => m[1]).filter((s) => HAN.test(s) && !s.includes("${")));
  assert.ok(lines.length > 80);
  assert.deepEqual(lines.filter((s) => HAN.test(t(s))), []);
  // Room light cell and animation copy: Windows unchanged, Mac explicitly states Not on Mac in both languages.
  const winRoom = cameraCells(seen, false)[2];
  const macRoom = cameraCells({ ...seen, room: null }, true)[2];
  assert.deepEqual(winRoom, ["房间", "够亮", "", undefined]);
  assert.deepEqual(macRoom, ["房间", "Mac 不支持", "", false, true]);
  assert.equal(t(macRoom[1]), "Not on Mac");
  assert.equal(PICTURE, cameraPicture(false));
  assert.ok(!PICTURE.includes("Mac 不支持") && cameraPicture(true).includes('aria-label="房间亮度：Mac 不支持"'));
  assert.ok(!HAN.test(say(cameraPicture(true))));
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
      if (view !== "analytics") continue;
      await page.click("#view-analytics [data-week]");
      assert.deepEqual(await page.run(LEFT), [], "the picture of the week");
      await page.key("Escape", 27);
    }
    await page.run(`document.querySelector('[data-nav="main"]').click(); document.getElementById("btn-start-rest").click()`);
    await sleep(100);
    assert.deepEqual(await page.run(LEFT), [], "break");
    assert.equal(await page.run(`document.documentElement.lang`), "en");
    assert.deepEqual(page.errors, []);
  });
  await t.test("the pomodoro, in all its states", async () => {
    const [page, widget, cue] = [await browser.page(1280, 860), await browser.page(420, 520), await browser.page(424, 300)];
    for (const pom of ["focus", "break", "rest", "back"]) {
      await page.open(`index.html?lang=en&pom=${pom}`);
      assert.deepEqual(await page.run(LEFT), [], `home, ${pom}`);
      await widget.open(`widget.html?lang=en&pom=${pom}&attach=pomodoro`);
      assert.deepEqual(await widget.run(LEFT), [], `widget, ${pom}`);
      if (pom === "focus" || pom === "rest") continue;
      await cue.open(`cue.html?lang=en&pom=${pom}`);
      assert.ok(await cue.run(`document.getElementById("cue-card").offsetHeight`), `a card for ${pom}`);
      assert.deepEqual(await cue.run(LEFT), [], `card, ${pom}`);
    }
    assert.deepEqual([...page.errors, ...widget.errors, ...cue.errors], []);
  });
  await t.test("tour", async () => {
    const page = await browser.page(1240, 760);
    await page.open("index.html?tour=0&lang=zh");
    // The card slides in first; a click on the way there would land beside the button
    const at = `JSON.stringify(document.querySelector('.tour [data-lang="en"]').getBoundingClientRect())`;
    for (let i = 0, was = ""; i < 50 && was !== (was = await page.run(at)); i++) await sleep(150);
    await page.click('.tour [data-lang="en"]');
    // It loads the page anew, which takes longer while the other tests run
    for (let i = 0; i < 50 && !(await page.run(`document.documentElement.lang === "en" && Boolean(document.querySelector(".tour"))`).catch(() => false)); i++) await sleep(100);
    await sleep(500);
    for (let i = 0; i < 9; i++) {
      assert.deepEqual(await page.run(LEFT), [], `step ${i + 1}`);
      if (i < 8) await page.click('.tour [data-go="next"]');
    }
  });
  await t.test("widget", async () => {
    const page = await browser.page(420, 900);
    for (const theme of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
      await page.open(`widget.html?lang=en&theme=${theme}&attach=pomodoro,todo,note,charts,today,load,hours,mix,rest${theme === 0 ? "&edit=1" : ""}`);
      assert.deepEqual(await page.run(LEFT), [], `widget ${theme}`);
    }
  });
  await t.test("switching in the settings", async () => {
    const page = await browser.page(1280, 860);
    await page.open("index.html?lang=zh&view=settings");
    await page.run(`document.querySelector('[data-set-page="look"]').click(); document.querySelector(".view-scroll").scrollTop = 120; document.querySelector('[data-lang-pick="en"]').click()`);
    // Watch it load: at no moment may the home page or other colours show
    const seen = new Set();
    for (let i = 0; i < 50; i++) {
      seen.add(await page.run(`document.querySelector(".nav-tab.active")?.dataset.nav`).catch(() => undefined));
      await sleep(25);
    }
    assert.deepEqual([...seen].filter(Boolean), ["settings"]);
    assert.equal(await page.run(`document.querySelector(".nav-tab.active").textContent`), "Settings", "back on the same page, in English");
    assert.equal(await page.run(`Math.round(document.querySelector(".view-scroll").scrollTop)`), 120, "and as far down");
    assert.equal(await page.run(`document.querySelector(".set-page:not(.hidden)").id`), "set-look", "in the same part of the settings");
    assert.deepEqual(await page.run(LEFT), []);
  });
});
