/** The live demo in its frame, and the short tour that shows where to begin. */
const $ = (id) => document.getElementById(id);
const NEED = 1000; // narrower than this the app does not fit, so the whole frame is scaled down; it is never scaled up
const TALL = 860;

const go = (doc, view) => doc.querySelector(`[data-nav="${view}"]`).click();
const STOPS = [
  { name: "开始一次休息", hint: "休息开始了。看看远处就好，想停就点“提前结束”。", run: (doc) => doc.getElementById("btn-start-rest").click() },
  { name: "拧一下番茄钟", hint: "按住圆环上的圆点转，转过一圈就是一个多小时。", ring: ".pom-svg" },
  { name: "纠正它认错的事", hint: "它觉得你在写代码。不对的话，点“不对？”选一个，下次就记得。", ring: "#scene-fix" },
  { name: "让风景铺满窗口", hint: "这是沉浸布局。点一下画面看全部信息，按 Esc 收起。", async run(doc) {
    go(doc, "settings");
    for (let i = 0; i < 40 && !doc.querySelector('[data-layout-pick="immerse"]'); i++) await new Promise((r) => setTimeout(r, 50));
    doc.querySelector('[data-layout-pick="immerse"]').click();
    await new Promise((r) => setTimeout(r, 250));
    go(doc, "main");
  } },
  { name: "看看统计", hint: "这里有今天的小结、用眼时间线和最费眼的时段。", run: (doc) => go(doc, "analytics") },
  { name: "换个主题", hint: "点一个色块，界面、风景、摆件和小动物都会一起换。", run: (doc) => go(doc, "settings"), ring: "[data-theme-pick]:not(.active)" },
];

export function startTour({ theme }) {
  const screen = $("screen");
  const demo = screen.firstElementChild;

  /** A fresh copy every time, so a stop never meets what the last one left behind. */
  const load = () => new Promise((done) => {
    demo.onload = async () => {
      const doc = demo.contentDocument;
      doc.head.insertAdjacentHTML("beforeend", `<style>
        #win-controls { display: none !important; }
        .tour-ring { outline: 3px solid var(--accent) !important; outline-offset: 5px; border-radius: 12px; animation: tourRing 0.9s ease-in-out 5 alternate; }
        @keyframes tourRing { to { outline-offset: 11px; } }
      </style>`);
      for (let i = 0; i < 60 && !doc.querySelector(".pom-svg"); i++) await new Promise((r) => setTimeout(r, 50));
      await new Promise((r) => setTimeout(r, 150));
      done(doc);
    };
    demo.src = `demo/index.html?theme=${theme()}&t=${Date.now()}`;
  });

  $("tour").innerHTML = STOPS.map((s, i) => `<button type="button" data-stop="${i}">${s.name}</button>`).join("");
  let turn = 0;
  $("tour").addEventListener("click", async (ev) => {
    const i = ev.target.dataset.stop;
    if (!i) return;
    const mine = ++turn;
    for (const b of $("tour").children) b.setAttribute("aria-pressed", b === ev.target);
    $("hint").textContent = STOPS[i].hint;
    const doc = await load();
    if (mine !== turn) return; // another stop was picked meanwhile
    await STOPS[i].run?.(doc);
    if (STOPS[i].ring) doc.querySelector(STOPS[i].ring)?.classList.add("tour-ring");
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
