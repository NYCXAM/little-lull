// The camera window talks to this computer only. Its face detector would send usage statistics to Google every minute.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { hasBrowser, launch, sleep } from "./browser.mjs";

const doll = readFileSync(resolve(import.meta.dirname, "doll.js"), "utf8");
let browser;
before(async () => {
  if (!hasBrowser) return;
  process.env.TAURI_ENV_PLATFORM = "windows"; // the desktop build is the one with the camera window
  browser = await launch();
});
after(() => browser?.close());

/** The page with a drawn face in front of a made-up camera. A minute between two statistics lasts a second here. */
async function watched(path) {
  const page = await browser.page(700, 500);
  const outside = [];
  await page.send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  page.on("Fetch.requestPaused", ({ requestId, request }) => {
    const here = /^(data|blob):/.test(request.url) || new URL(request.url).hostname === "127.0.0.1";
    if (!here) outside.push(request.url);
    page.send(...(here ? ["Fetch.continueRequest", { requestId }] : ["Fetch.failRequest", { requestId, errorReason: "Failed" }])); // not even a test lets it out
  });
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.refused = [];
    document.addEventListener("securitypolicyviolation", (ev) => refused.push(ev.blockedURI));
    const every = window.setInterval;
    window.setInterval = (f, ms, ...a) => every(f, ms === 60000 ? 1000 : ms, ...a);
    const get = window.fetch;
    window.told = [];
    window.fetch = (url, how) => {
      if (!String(url).includes("/api/")) return get(url, how);
      if (String(url).includes("/api/camera")) told.push(JSON.parse(how.body));
      return Promise.resolve(new Response(JSON.stringify({ ok: true, run: true, cal: {} })));
    };
    ${doll}
    fakeCamera();
    every(() => dollBlink(230, 0.9), 1500);` });
  await page.send("Page.navigate", { url: browser.site + path });
  return { page, outside };
}

test("without a face somebody is looked for, and nobody is found in an empty picture", { skip: !hasBrowser }, async () => {
  const { page, outside } = await watched("eye.html");
  const told = async (what) => { for (let i = 0; i < 100; i++) { await sleep(200); if (await page.run(`(window.told ?? []).some((r) => ${what})`)) return true; } return false; };
  assert.ok(await told("r.face === 1"));
  assert.ok(!(await page.run("told.some((r) => r.person !== null && r.person !== undefined)")), "a face that blinks is enough");
  await page.run("told.length = 0; doll.x = -2000");
  assert.ok(await told("r.face === 0 && r.person === false"));
  assert.deepEqual(outside, []);
});

test("with the camera on nothing leaves this computer, and faces are still found", { skip: !hasBrowser }, async () => {
  const { page, outside } = await watched("eye.html");
  let told = [];
  for (let i = 0; i < 100 && told.filter((r) => r.face === 1).length < 8; i++) {
    await sleep(200);
    told = (await page.run("window.told")) ?? [];
  }
  assert.ok(told.filter((r) => r.face === 1).length >= 8, JSON.stringify(told.at(-1)));
  assert.ok(told.reduce((sum, r) => sum + (r.blinks || 0), 0) >= 2, JSON.stringify(told));
  assert.deepEqual(outside, []);
  const refused = await page.run("refused");
  assert.equal(refused.length, 1, "tried once, refused, not tried again: " + refused); // 0 means the detector no longer tries, or this test no longer sees it
  assert.match(refused[0], /googleapis/);
});

test("the camera window may only reach this computer", () => {
  const html = readFileSync(resolve(import.meta.dirname, "../eye.html"), "utf8");
  const rule = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(rule, /^default-src 'none';/);
  for (const host of rule.match(/\w+:\/\/[^ ;"]+/g)) assert.match(host, /^http:\/\/(127\.0\.0\.1:\*|ipc\.localhost)$/);
  assert.doesNotMatch(rule, /\*(?!$|[ ;])|https:|data:|'unsafe-(inline|eval)'/);
});
