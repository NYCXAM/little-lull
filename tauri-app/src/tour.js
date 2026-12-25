/**
 * The first-run tour. Each step lights up a real part of the home page and lets the user set it on the
 * spot; everything takes effect at once, so leaving half-way keeps what was chosen.
 */
import { playCueMelody, playNav, playSnap, playThemeWarp } from "./audio.js";
import { esc, isMac, themeId } from "./format.js";
import { LANGS, getLang, say } from "./i18n.js";
import { cameraClick, cameraPage } from "./camera-ui.js";
import { MODULES, attachedModules } from "./modules.js";
import { canUpdate } from "./update.js";
import { GALLERY } from "./worlds.js";

const pick = (key, options, now) =>
  `<div class="tour-picks" role="group">${options.map(([v, label]) => `<button type="button" data-set="${key}" data-value="${v}" class="${String(v) === String(now) ? "on" : ""}" aria-pressed="${String(v) === String(now)}">${label}</button>`).join("")}</div>`;
const field = (label, control) => `<div class="tour-field"><span>${label}</span>${control}</div>`;
const tick = (key, label, on, sub = "") => `<label class="tour-tick"><input type="checkbox" data-tick="${key}" ${on ? "checked" : ""} /><span>${label}${sub ? `<small>${sub}</small>` : ""}</span></label>`;

/** `at` is what gets lit up; without it the card stands in the middle. */
const STEPS = [
  {
    title: "一分钟，调成你的样子",
    text: "它会估算你的眼睛有多累，挑一个不打断你的时候提醒休息。先选语言和喜欢的风景，之后都能在设置里改。",
    body: ({ desk }) => `
      <div class="tour-picks" role="group" aria-label="界面语言">${LANGS.map(([id, name]) => `<button type="button" data-lang="${id}" translate="no" lang="${id}" class="${id === getLang() ? "on" : ""}">${name}</button>`).join("")}</div>
      <div class="tour-themes">${GALLERY.map((w) => `<button type="button" data-theme-id="${w.id}" class="${themeId(desk.theme) === w.id ? "on" : ""}" aria-pressed="${themeId(desk.theme) === w.id}">
        <i style="background:linear-gradient(100deg, ${w.heroBg} 42%, ${w.swatch} 42% 72%, ${w.swatch2} 72%)"></i>${w.name}</button>`).join("")}</div>`,
  },
  {
    at: "#hero-map",
    title: "多久休息一次",
    text: "大数字是离下次休息还有多久。看小字、画面偏亮、操作密集时走得快一些，轻松时走得慢一些。快到时间时，它等你停手、切换窗口或暂停视频才开口。",
    body: ({ config }) => field("平时多久提醒", pick("adaptive_min", [20, 25, 30, 45, 60].map((n) => [n, `${n} 分`]), Math.round(config.adaptive_s / 60)))
      + field("每次最多休息", pick("max_break_s", [60, 90, 120, 180].map((n) => [n, `${n} 秒`]), config.max_break_s)),
  },
  {
    at: ".scene-row",
    title: "要不要让它看画面",
    text: "打开后，它能分清你在写代码、看视频还是读长文，也算得更准。画面只在这台电脑上算出亮度、文字多少和变化，不保存截图，也不上传。不打开也能用，只按时间和键鼠估算。",
    body: ({ signals }) => pick("capture", [["on", "打开"], ["off", "先不用"]], signals.capture_requested ? "on" : "off"),
  },
  {
    macHide: true,
    title: "要不要加上摄像头",
    text: "这一步可选，不打开也能正常使用。打开后，休息提醒会更准，也能提醒你坐得太近。",
    body: cameraPage,
  },
  {
    at: "#view-main .desk-top-split > .desk-card",
    title: "专心一段时间",
    text: "拖动圆环定时长，按开始就行。专注时默认不打扰你，结束时再建议休息。",
    body: ({ config }) => field("专注期间的休息提醒", pick("pom_remind", [["smart", "太累才提醒"], ["always", "照常"], ["never", "不提醒"]], config.pom_remind || "smart")),
  },
  {
    at: ".desk-notes",
    title: "把要做的事放在旁边",
    text: "写下今天要做的一件事。做完打勾，如果眼睛也累了，它会顺便问你要不要歇一下。",
    body: () => `<form class="tour-todo"><input class="field-input" maxlength="80" placeholder="今天要做的一件事" aria-label="今天要做的一件事" /><button class="btn-ghost">添加</button></form>`,
  },
  {
    at: ".widget-studio-card",
    title: "放一个摆件在桌面上",
    text: "它一直在桌面一角，点一下就能开始休息。选几样你想随时看到的，挂在它下面。",
    body: ({ desk }) => {
      const on = attachedModules(desk);
      return `<div class="tour-picks" role="group">${["pomodoro", "todo", "load", "today", "hours", "rest"].map((k) => `<button type="button" data-card="${k}" class="${on.includes(k) ? "on" : ""}" aria-pressed="${on.includes(k)}">${MODULES[k].label}</button>`).join("")}</div>
        ${tick("widget", "现在就放到桌面上", desk.widget_open)}`;
    },
  },
  {
    title: "最后几个习惯",
    text: "",
    body: (state) => {
      const { config, sound_presets: sounds = [], zones = [], sky } = state;
      const mac = isMac(state);
      const startupOn = mac && state.startup_status ? state.startup_status === "enabled" : Boolean(config.startup);
      return field("提醒的声音", `<span class="tour-row"><select data-change="sound">${sounds.map((p) => `<option value="${p.code}" ${config.sound_preset === p.code ? "selected" : ""}>${esc(p.label)}</option>`).join("")}</select><button type="button" class="btn-ghost" data-listen>试听</button></span>`)
      + field("时区", `<select data-change="zone"><option value="">${sky?.local.here ? `自动（${sky.local.here}）` : "自动"}</option>${zones.map((z) => `<option value="${z.id}" ${config.zone === z.id ? "selected" : ""}>${z.label}</option>`).join("")}</select>`)
      + `<div class="tour-ticks">${tick("startup", mac ? "登录时自动启动" : "开机时自动启动", startupOn, mac ? "安静地待在菜单栏里" : "安静地待在托盘里")}
        ${tick("post_game", "打完一局游戏后建议休息", config.post_game !== false, "游戏进行中到了时间，也会在角落提醒")}
        ${tick("pet", "显示小动物", config.pet !== false, "你坐久了它会打哈欠")}
        ${canUpdate() ? tick("update_check", "自动检查新版本", config.update_check, "每天问一次 GitHub，不带使用数据。装不装由你点") : ""}</div>`;
    },
  },
  {
    title: "准备好了",
    text: "到时候，屏幕角落会出现这样一张卡片，不抢键盘，也不挡你打字：",
    body: ({ live }) => `<div class="tour-cue" inert>
        <small>现在正好有空</small><b>${esc(live.choice?.name || "室内远眺")} · ${live.choice?.seconds || 60} 秒</b>
        <span class="tour-row"><i class="btn-primary">开始休息</i><i class="btn-ghost">换一个</i><i class="btn-ghost">稍后</i></span></div>
      <ul class="tour-tips"><li>没点卡片，它会自己收起，2 分钟后再来，之后间隔越来越长。</li><li>已经歇过了？点「刚休息过」，时间重新算。</li><li>不想被打扰，点「免打扰」或「❚❚」。</li><li>认错了你在做的事，在「不对？」里改，下次就认得。</li></ul>`,
  },
];

/** `app`: state(), dispatch(action, payload), lang(id, step), widget(open), onClose() */
export function openTour(app, from = 0) {
  document.querySelector(".tour")?.remove();
  const host = document.createElement("div");
  host.className = "tour";
  host.innerHTML = `<div class="tour-shade"></div><div class="tour-ring"></div><div class="tour-card" role="dialog" aria-modal="true" tabindex="-1"></div>`;
  const [shade, ring, card] = host.children;
  const steps = isMac(app.state()) ? STEPS.filter((s) => !s.macHide) : STEPS;
  let step = Math.max(0, Math.min(steps.length - 1, from));
  let timer = 0;
  const theme = () => themeId(app.state().desk.theme);

  function draw() {
    const { title, text, body } = steps[step];
    const last = step === steps.length - 1;
    card.innerHTML = say(`
      <h2>${title}</h2>${text ? `<p>${text}</p>` : ""}
      <div class="tour-body">${body(app.state())}</div>
      <footer><span class="tour-dots" aria-label="第 ${step + 1} 步，共 ${steps.length} 步">${steps.map((_, i) => `<i class="${i === step ? "on" : i < step ? "past" : ""}"></i>`).join("")}</span>
        ${last ? "" : `<button type="button" class="link-btn" data-go="close">跳过</button>`}
        ${step ? `<button type="button" class="btn-ghost" data-go="back">上一步</button>` : ""}
        <button type="button" class="btn-primary" data-go="${last ? "close" : "next"}">${last ? "开始用" : "下一步"}</button></footer>`);
    card.setAttribute("aria-label", card.querySelector("h2").textContent);
    place();
  }

  /** Cut a hole around the part being explained and stand the card where most room is left. */
  function place() {
    const target = steps[step].at && document.querySelector(steps[step].at);
    const r = target?.getBoundingClientRect();
    const W = innerWidth;
    const H = innerHeight;
    host.classList.toggle("is-middle", !r?.width); // changes the card's width, so measure after it
    const { offsetWidth: w, offsetHeight: h } = card;
    if (!r?.width) {
      shade.style.clipPath = "none";
      card.style.translate = `${Math.round((W - w) / 2)}px ${Math.round(Math.max(12, (H - h) / 2))}px`;
      return;
    }
    const [l, t, x, y] = [Math.max(4, r.left - 6), Math.max(4, r.top - 6), Math.min(W - 4, r.right + 6), Math.min(H - 4, r.bottom + 6)];
    shade.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z M${l + 18} ${t}H${x - 18}Q${x} ${t} ${x} ${t + 18}V${y - 18}Q${x} ${y} ${x - 18} ${y}H${l + 18}Q${l} ${y} ${l} ${y - 18}V${t + 18}Q${l} ${t} ${l + 18} ${t}Z")`;
    Object.assign(ring.style, { left: `${l}px`, top: `${t}px`, width: `${x - l}px`, height: `${y - t}px` });
    const clamp = (v, max) => Math.round(Math.max(12, Math.min(max - 12, v)));
    const middle = { x: clamp((l + x - w) / 2, W - w), y: clamp((t + y - h) / 2, H - h) };
    const spots = [[W - x - w, x + 14, middle.y], [l - w, l - w - 14, middle.y], [H - y - h, middle.x, y + 14], [t - h, middle.x, t - h - 14]];
    const [room, cx, cy] = spots.reduce((a, b) => (b[0] > a[0] ? b : a));
    card.style.translate = room >= 20 ? `${Math.round(cx)}px ${Math.round(cy)}px` : `${W - w - 12}px ${H - h - 12}px`;
  }

  function go(to) {
    playNav(theme(), to - step);
    step = to;
    document.querySelector(steps[step].at || null)?.scrollIntoView({ block: "center" });
    card.classList.remove("is-in");
    void card.offsetWidth;
    card.classList.add("is-in");
    draw();
    card.focus({ preventScroll: true });
  }

  function close() {
    clearInterval(timer);
    host.remove();
    removeEventListener("resize", place);
    document.removeEventListener("keydown", onKey, true);
    app.dispatch("save_config", { config: { toured: true } });
    app.onClose?.();
  }

  const set = async (key, value) => {
    playSnap(theme());
    if (key === "capture") {
      if ((value === "on") !== Boolean(app.state().signals.capture_requested)) {
        if (value === "on" && isMac(app.state()) && app.requestScreenPermission) {
          await app.requestScreenPermission();
        }
        await app.dispatch("toggle_capture");
      }
    } else if (key === "adaptive_min") await app.dispatch("save_config", { config: { adaptive_s: value * 60, fixed_s: value * 60 } });
    else await app.dispatch("save_config", { config: { [key]: Number(value) || value } });
    draw();
  };

  host.addEventListener("click", async (ev) => {
    if (await cameraClick(ev, app, draw)) return;
    const b = ev.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.go === "close") return close();
    if (d.go) return go(step + (d.go === "next" ? 1 : -1));
    if (d.lang) return app.lang(d.lang, step);
    if (d.set) return set(d.set, d.value);
    if (d.themeId) {
      playThemeWarp(Number(d.themeId));
      await app.dispatch("desk_set_theme", { theme: Number(d.themeId) });
      return draw();
    }
    if (d.card) {
      const cur = attachedModules(app.state().desk);
      playSnap(theme());
      await app.dispatch("desk_widget_config", { widget_modules: cur.includes(d.card) ? cur.filter((k) => k !== d.card) : [...cur, d.card] });
      return draw();
    }
    if ("listen" in d) playCueMelody(app.state().config, "start", { force: true });
  });
  host.addEventListener("toggle", place, true); // something folded out: the card has grown
  host.addEventListener("change", async (ev) => {
    const { change, tick: key } = ev.target.dataset;
    if (change === "sound") {
      await app.dispatch("desk_set_sound", { preset: ev.target.value });
      playCueMelody(app.state().config, "start", { force: true });
    } else if (change === "zone") await app.dispatch("save_config", { config: { zone: ev.target.value } });
    else if (key === "widget") await app.widget(ev.target.checked);
    else if (key === "startup" && isMac(app.state()) && app.setStartup) {
      await app.setStartup(ev.target.checked);
      draw();
    } else if (key) await app.dispatch("save_config", { config: { [key]: ev.target.checked } });
  });
  host.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const input = ev.target.querySelector("input");
    const text = input.value.trim();
    if (!text) return input.focus();
    input.value = "";
    playSnap(theme());
    await app.dispatch("desk_task_add", { text });
    go(step + 1);
  });
  /** Escape leaves, Tab stays inside, and nothing reaches the page behind. */
  function onKey(ev) {
    if (ev.key === "Escape") {
      ev.stopPropagation();
      return close();
    }
    if (ev.key !== "Tab") return;
    const all = [...card.querySelectorAll("button, input, select")];
    const edge = ev.shiftKey ? all[0] : all.at(-1);
    if (document.activeElement === edge || !card.contains(document.activeElement) || (ev.shiftKey && document.activeElement === card)) {
      ev.preventDefault();
      (ev.shiftKey ? all.at(-1) : all[0]).focus();
    }
  }
  document.addEventListener("keydown", onKey, true);
  addEventListener("resize", place);
  document.body.append(host);
  go(step);
  timer = setInterval(place, 500); // the page below may still settle or scroll
}
