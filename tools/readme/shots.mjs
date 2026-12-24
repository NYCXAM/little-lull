// The pictures in the READMEs, taken from the demo pages with sample data in a hidden, silent Edge.
// Run from tauri-app:  node ../tools/readme/shots.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { launch, sleep } from "../../tauri-app/test/browser.mjs";

const OUT = resolve(import.meta.dirname, "../../docs/images");
const NOON = "2026-10-14T14:20:00"; // the light in the pictures follows the clock
const browser = await launch();

/** `at` is what to cut out of the page; `clear` leaves the page's own background away. */
async function shot(lang, name, path, { size = [1240, 760], theme = 0, at = null, clear = false, before = "", time = NOON } = {}) {
  const page = await browser.page(...size);
  await page.send("Emulation.setDeviceMetricsOverride", { width: size[0], height: size[1], deviceScaleFactor: 1.5, mobile: false });
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `{
    const D = Date, shift = new D("${time}") - D.now();
    window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + shift); } static now() { return D.now() + shift; } };
  }` });
  await page.open(`${path}${path.includes("?") ? "&" : "?"}lang=${lang}&theme=${theme}`);
  await sleep(900);
  if (before) await page.run(`void (${before})`);
  await sleep(1300);
  const clip = at && (await page.run(`(() => { const r = document.querySelector(${JSON.stringify(at)}).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 }; })()`));
  if (clear) await page.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  const { data } = await page.send("Page.captureScreenshot", { format: "webp", quality: 86, ...(clip && { clip }) });
  mkdirSync(resolve(OUT, lang), { recursive: true });
  const bytes = Buffer.from(data, "base64");
  writeFileSync(resolve(OUT, lang, `${name}.webp`), bytes);
  console.log(lang, name, `${Math.round(bytes.length / 1024)} KB`, page.errors.join(" "));
}

const pick = (id) => `(document.querySelector('[data-layout-pick="${id}"]').click(), document.querySelector('[data-nav="main"]').click())`;
/** Holds every animation at one moment, so the drawing is not caught between two states. */
const hold = (ms) => `document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ${ms}; })`;

for (const lang of ["zh", "en"]) {
  await shot(lang, "main", "index.html");
  await shot(lang, "immerse", "index.html?view=settings", { theme: 3, before: pick("immerse"), time: "2026-10-14T17:05:00" });
  await shot(lang, "stats", "index.html?view=analytics", { size: [1240, 690] });
  await shot(lang, "camera", "index.html?view=settings&camera", { size: [1240, 660], before: `(document.querySelector('[data-set-page="camera"]').click(), setTimeout(() => { ${hold(600)} }, 900))` });
  await shot(lang, "widget", "widget.html?camera", { size: [330, 420], clear: true });
  await shot(lang, "card", "cue.html?due", { size: [424, 230], clear: true });
}
await browser.close();
process.exit(0);
