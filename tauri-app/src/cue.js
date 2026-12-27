/**
 * Floating Non-Focus-Stealing Reminder & Return Confirmation Window (cue.html).
 * Clean human copy, hover extends auto-dismiss, transparent frameless shell.
 */
import { limitFrames } from "./frames.js";
import { initBridge, fetchState, performAction, tauriCall, isTauri, noteSound, tellPeers, onPeer, startTicker } from "./api.js";
import { followLang, say, startLang } from "./i18n.js";
import { isMac, themeId } from "./format.js";
import { shadeLike } from "./shade.js";
import { TIP } from "./camera-ui.js";
import { wireTouch, onSound, setAudioEnabled, setAudioMac, playCueMelody, playTodoCheck, playSnap } from "./audio.js";
import { createCueTimer, dismissCue } from "./cue-timer.js";

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const CUE_WIDTH = 424;
const CUE_MARGIN = 20; // room for the card's shadow; matches .cue-card in styles.css

let inTauri = false;
let currentState = null;
let lastRenderKey = "";
let lastFit = "";
let lastMoveAt = 0;

const dismissTimer = createCueTimer({
  onExpire: async () => {
    if (!inTauri) return;
    await dismissCue({
      hasPrompt: Boolean(currentState?.live.prompt),
      fade: () => performAction("fade"),
      hide: () => tauriCall("show_cue", { show: false }),
    });
  },
});

/** Ask for a window that fits the card. The scale goes along because Windows text size enlarges the page, not the window. */
function fitWindow() {
  const card = document.getElementById("cue-card");
  if (!inTauri || !card) return;
  const height = Math.ceil(card.offsetHeight + 2 * CUE_MARGIN + (isMac(currentState) ? 6 : 0));
  const key = `${height}@${window.devicePixelRatio}`;
  if (key === lastFit) return;
  lastFit = key;
  tauriCall("fit_cue", { width: CUE_WIDTH, height, ratio: window.devicePixelRatio });
}

const POMODORO = { pom_more: "desk_pom_more", pom_skip: "desk_pom_skip", pom_go: "desk_pom_toggle", pom_stop: "desk_pom_reset" };

async function act(action, payload = {}) {
  const theme = currentState?.desk?.theme ?? 0;
  if (action === "start_rest") {
    dismissTimer.disarm();
    playCueMelody(currentState?.config, "start");
    await performAction("start_rest");
    if (inTauri) {
      await tauriCall("show_cue", { show: false });
      await tauriCall("open_main");
    }
  } else if (POMODORO[action]) {
    dismissTimer.disarm();
    playSnap(theme);
    await performAction(POMODORO[action]);
    if (inTauri) await tauriCall("show_cue", { show: false });
  } else if (action === "replace_activity") {
    playSnap(theme);
    const res = await performAction("replace_activity");
    if (res?.state) render(res.state);
  } else if (action === "snooze") {
    dismissTimer.disarm();
    playSnap(theme);
    await performAction("snooze", payload.minutes ? { minutes: Number(payload.minutes) } : {});
    if (inTauri) await tauriCall("show_cue", { show: false });
  } else if (action === "eyes" || action === "eyes_skip") {
    dismissTimer.disarm();
    playSnap(theme);
    await performAction("checkin", { answer: action === "eyes" ? Number(payload.answer) : null });
    if (inTauri) await tauriCall("show_cue", { show: false });
  } else if (action === "cam_yes" || action === "cam_no") {
    dismissTimer.disarm();
    playSnap(theme);
    await performAction("camera_answer", { open: action === "cam_yes" });
    if (inTauri) await tauriCall("show_cue", { show: false });
  } else if (action === "tip_cal") {
    dismissTimer.disarm();
    playSnap(theme);
    await performAction("camera_tip_done");
    if (inTauri) {
      await tauriCall("show_cue", { show: false });
      await tauriCall("open_main");
    }
    tellPeers({ type: "calibrate" });
  } else if (action === "tip_done" || action === "tip_never") {
    dismissTimer.disarm();
    playSnap(theme);
    if (action === "tip_never") await performAction("save_config", { config: { camera_tips: false } });
    await performAction("camera_tip_done");
    if (inTauri) await tauriCall("show_cue", { show: false });
  } else if (action === "confirm_return") {
    dismissTimer.disarm();
    if (payload.rested) playTodoCheck(theme, true);
    await performAction("confirm_return", payload);
    if (inTauri) await tauriCall("show_cue", { show: false });
  }
}

function render(state) {
  if (!state || followLang(state.config)) return;
  currentState = state;
  const theme = themeId(state.desk.theme);
  document.body.dataset.theme = String(theme);
  shadeLike(state);
  document.body.classList.toggle("no-motion", state.config?.motion === false);
  limitFrames(state.config?.fps, isMac(state));
  setAudioEnabled(state.desk.sound !== false);
  setAudioMac(isMac(state));

  const root = document.getElementById("cue-root");
  const prompt = state.live.prompt;
  const pending = state.live.pending_return;

  const pom = !prompt && !pending && state.desk.card; // "break" when the pomodoro's has come, "back" when it is over
  const asking = !prompt && !pending && !pom && state.live.checkin;

  const open = !prompt && !pending && !pom && !asking && state.camera?.hold === "ask"; // may the camera open this time?
  const tip = !prompt && !pending && !pom && !asking && !open && state.camera?.tip;

  if (!prompt && !pending && !pom && !asking && !open && !tip) {
    lastRenderKey = "";
    lastFit = "";
    dismissTimer.disarm();
    root.innerHTML = "";
    return;
  }

  const key = prompt
    ? `p:${prompt.key}:${prompt.activity}:${prompt.seconds}:${prompt.escalation}:${theme}`
    : pending ? `r:${pending.away_s}:${theme}` : pom ? `b:${pom}:${theme}` : open ? `a:${theme}` : tip ? `t:${tip.id}:${theme}` : `c:${theme}`;
  if (key === lastRenderKey) {
    fitWindow();
    return;
  }
  lastRenderKey = key;

  if (prompt) {
    const badge =
      prompt.debrief ? "游戏结束"
      : prompt.pre_due_note ? "现在正好有空"
      : "该休息了";
    root.innerHTML = say(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:12px;font-weight:700;color:var(--accent);">${badge}</span>
          <span style="font-size:11.5px;color:var(--muted);">鼠标移上来就不会消失</span>
        </div>
        <div style="font-size:17px;font-weight:750;margin-bottom:4px;">${esc(prompt.activity)} · ${prompt.seconds} 秒</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:13px;">${esc(prompt.reason)}</div>
        <div style="display:flex;gap:7px;">
          <button class="btn-primary" data-cact="start_rest" style="flex:1;padding:8px 14px;font-size:13px;">开始休息</button>
          <button class="btn-ghost" data-cact="replace_activity" style="padding:8px 10px;font-size:12px;">换一个</button>
          <span class="split-btn">
            <button class="btn-ghost" data-cact="snooze" title="5 分钟后再提醒">稍后</button>
            <button class="btn-ghost" data-cact="later" aria-expanded="false" aria-controls="cue-later" aria-label="选多久以后再提醒" title="选多久以后再提醒"><svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg></button>
          </span>
        </div>
        <div class="cue-later" id="cue-later" hidden>
          <span>过多久再提醒？</span>
          ${[5, 10, 15].map((n) => `<button class="btn-ghost" data-cact="snooze" data-minutes="${n}">${n} 分钟</button>`).join("")}
        </div>
      </div>`);
    dismissTimer.arm(14000);
  } else if (pending) {
    const mins = Math.max(1, Math.round(pending.away_s / 60));
    root.innerHTML = say(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:6px;">回到电脑</div>
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${pending.seen ? `你离开了约 ${mins} 分钟，去放松眼睛了吗？` : `刚才约 ${mins} 分钟没操作，是去休息了吗？`}</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">看手机也算用眼，选「在看手机」会接着计时。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="ret_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">刚休息过</button>
          <button class="btn-ghost" data-cact="ret_no" style="padding:8px 12px;font-size:12.5px;">在看手机</button>
        </div>
      </div>`);
    dismissTimer.arm(pending.seen ? 25000 : 9000); // whoever just came back is still sitting down
  } else if (pom) {
    const { minutes, break_minutes: rest } = state.desk;
    const [badge, title, text, ...buttons] = pom === "break"
      ? ["番茄钟完成", `休息 ${rest} 分钟`, "看看远处，或者起来走走。手停下来，就开始算休息。", ["start_rest", "开始休息"], ["pom_more", "再专注 5 分钟"], ["pom_skip", "跳过"]]
      : ["番茄钟休息结束", `开始 ${minutes} 分钟专注`, "回来操作电脑，就会自动开始。", ["pom_go", "开始专注"], ["pom_stop", "结束番茄钟"]];
    root.innerHTML = say(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:6px;">${badge}</div>
        <div style="font-size:17px;font-weight:750;margin-bottom:4px;">${title}</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:13px;">${text}</div>
        <div style="display:flex;gap:7px;">
          ${buttons.map(([id, name], i) => `<button class="${i ? "btn-ghost" : "btn-primary"}" data-cact="${id}" style="${i ? "" : "flex:1;"}padding:8px 12px;font-size:12.5px;">${name}</button>`).join("")}
        </div>
      </div>`);
    dismissTimer.arm(0); // the bridge takes it back
  } else if (open) {
    root.innerHTML = say(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">这次要打开摄像头吗？</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">画面只在本机看一眼就丢掉。以后也可以在主页或设置里打开。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="cam_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">打开</button>
          <button class="btn-ghost" data-cact="cam_no" style="padding:8px 12px;font-size:12.5px;">这次不开</button>
        </div>
      </div>`);
    dismissTimer.arm(30000);
  } else if (tip) {
    const [title, text] = TIP[tip.kind];
    const once = tip.kind === "cal" || tip.kind === "lens";
    root.innerHTML = say(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${title}</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">${text(tip.cm, isMac(state))}</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="${once ? "tip_cal" : "tip_done"}" style="flex:1;padding:8px 12px;font-size:12.5px;">${once ? "去校准" : "知道了"}</button>
          <button class="btn-ghost" data-cact="${once ? "tip_done" : "tip_never"}" style="padding:8px 12px;font-size:12.5px;">${once ? "以后再说" : "不再提示"}</button>
        </div>
      </div>`);
    dismissTimer.arm(once ? 22000 : 9000);
  } else {
    root.innerHTML = say(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:15px;font-weight:700;">现在眼睛累吗？</span>
          <button class="link-btn" data-cact="eyes_skip">这次不答</button>
        </div>
        <div style="display:flex;gap:8px;">
          ${["不累", "有点累", "很累"].map((t, i) => `<button class="btn-ghost" data-cact="eyes" data-answer="${i}" style="flex:1;padding:8px 6px;font-size:13px;">${t}</button>`).join("")}
        </div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:8px;">用来检查负荷估得准不准，一天最多问两次。</div>
      </div>`);
    dismissTimer.arm(0); // the bridge takes the question back by itself; mouse movement must never add a timer
  }
  fitWindow();
}

function wire() {
  const root = document.getElementById("cue-root");
  root.addEventListener("mousemove", () => {
    const now = performance.now();
    if (now - lastMoveAt < 250) return;
    lastMoveAt = now;
    dismissTimer.onMove();
  });
  root.addEventListener("mouseleave", () => {
    dismissTimer.onLeave();
  });
  root.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-cact]");
    if (!btn) return;
    const a = btn.dataset.cact;
    if (a === "ret_yes") act("confirm_return", { rested: true });
    else if (a === "ret_no") act("confirm_return", { rested: false });
    else if (a === "later") {
      const more = document.getElementById("cue-later");
      more.hidden = !more.hidden;
      btn.setAttribute("aria-expanded", String(!more.hidden));
      fitWindow();
    } else act(a, { answer: btn.dataset.answer, minutes: btn.dataset.minutes });
  });
}

async function boot() {
  startLang();
  onSound(noteSound);
  wireTouch(() => themeId(currentState?.desk?.theme));
  wire();
  inTauri = await isTauri();
  if (inTauri) {
    try {
      const { listen } = await import("@tauri-apps/api/event");
      await listen("cue-hover", ({ payload }) => {
        if (payload) dismissTimer.onMove();
        else dismissTimer.onLeave();
      });
    } catch {}
  }
  await initBridge();
  const initial = await fetchState();
  render(initial);
  window.addEventListener("resize", fitWindow);
  document.addEventListener("visibilitychange", async () => {
    if (!document.hidden) render(await fetchState());
  });
  onPeer(async (msg) => {
    if (msg?.type === "cue" || msg?.type === "changed") render(await fetchState());
  });
  startTicker(async () => {
    if (document.hidden && isMac(currentState)) return;
    render(await fetchState());
  }, 1000, isMac(initial));
}

boot();
