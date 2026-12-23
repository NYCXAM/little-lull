/** The live demo in its frame, and the short tour that shows where to begin. */
const $ = (id) => document.getElementById(id);
const NEED = 1000; // narrower than this the app does not fit, so the whole frame is scaled down; it is never scaled up
const TALL = 860;

const go = (doc, view) => doc.querySelector(`[data-nav="${view}"]`).click();
const STOPS = {
  rest: { run: (doc) => doc.getElementById("btn-start-rest").click() },
  dial: { ring: ".pom-svg" },
  fix: { ring: "#scene-fix" },
  immerse: { async run(doc) {
    go(doc, "settings");
    for (let i = 0; i < 40 && !doc.querySelector('[data-layout-pick="immerse"]'); i++) await new Promise((r) => setTimeout(r, 50));
    doc.querySelector('[data-layout-pick="immerse"]').click();
    await new Promise((r) => setTimeout(r, 250));
    go(doc, "main");
  } },
  guide: { ask: "&tour=0" },
  settings: { run: (doc) => go(doc, "settings"), ring: ".set-nav" },
  camera: { ask: "&camera", async run(doc) {
    go(doc, "settings");
    for (let i = 0; i < 40 && !doc.querySelector('[data-set-page="camera"]'); i++) await new Promise((r) => setTimeout(r, 50));
    doc.querySelector('[data-set-page="camera"]').click();
  }, ring: ".cam-master" },
  stats: { run: (doc) => go(doc, "analytics") },
  theme: { run: (doc) => go(doc, "settings"), ring: "[data-theme-pick]:not(.active)" },
};

export function startTour({ theme, words, lang }) {
  const screen = $("screen");
  const demo = screen.firstElementChild;

  /** A fresh copy every time, so a stop never meets what the last one left behind. */
  const load = (ask = "") => new Promise((done) => {
    demo.onload = async () => {
      const doc = demo.contentDocument;
      doc.head.insertAdjacentHTML("beforeend", `<style>
        #win-controls { display: none !important; }
        .site-ring { outline: 3px solid var(--accent) !important; outline-offset: 5px; border-radius: 12px; animation: siteRing 0.9s ease-in-out 5 alternate; }
        @keyframes siteRing { to { outline-offset: 11px; } }
      </style>`);
      for (let i = 0; i < 60 && !doc.querySelector(".pom-svg"); i++) await new Promise((r) => setTimeout(r, 50));
      await new Promise((r) => setTimeout(r, 150));
      done(doc);
    };
    demo.src = `../demo/index.html?lang=${lang}&theme=${theme()}&t=${Date.now()}${ask}`;
  });

  $("tour").innerHTML = Object.keys(STOPS).map((id) => `<button type="button" data-stop="${id}">${words.stops[id][0]}</button>`).join("");
  let turn = 0;
  $("tour").addEventListener("click", async (ev) => {
    const id = ev.target.dataset.stop;
    if (!id) return;
    const mine = ++turn;
    for (const b of $("tour").children) b.setAttribute("aria-pressed", b === ev.target);
    $("hint").textContent = words.stops[id][1];
    const doc = await load(STOPS[id].ask);
    if (mine !== turn) return; // another stop was picked meanwhile
    await STOPS[id].run?.(doc);
    if (STOPS[id].ring) doc.querySelector(STOPS[id].ring)?.classList.add("site-ring");
    screen.scrollIntoView({ block: "nearest" });
  });

  new IntersectionObserver(([e], seen) => {
    if (!e.isIntersecting) return;
    if (!turn) load();
    seen.disconnect();
  }, { rootMargin: "600px" }).observe(screen);
  new ResizeObserver(([e]) => {
    const wide = Math.max(NEED, e.contentRect.width);
    const k = e.contentRect.width / wide;
    demo.style.cssText = `width:${wide}px;height:${TALL}px;${k < 1 ? `transform:scale(${k})` : ""}`;
    screen.style.height = `${TALL * k}px`;
  }).observe(screen);
}
