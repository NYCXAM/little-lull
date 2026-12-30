/** Text helpers and plain names shared by the main window, the widget and the reminder card. */
import { getLang, say, t } from "./i18n.js";

export const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Themes are numbered from 0; anything else falls back to the first. */
export const THEMES = 12;
export const themeId = (t) => (Number.isInteger(Number(t)) && t >= 0 && t < THEMES ? Number(t) : 0);
export const isMac = (state) => state?.platform === "macos";
export const appLabel = (app, names) => (names && names[app]) || app;

const MAC_TEXT = {
  "Windows 正在演示或已锁屏": "系统正在演示或已锁屏",
  "系统忙碌或演示，采样暂停": "系统忙碌或正在演示，采样暂停",
  "屏幕分析程序不可用，请运行 native/build.cmd": "屏幕分析助手不可用，请重新安装或编译 Mac 助手",
  "采样协议异常，请重新编译 native": "采样协议异常，请重新编译 Mac 助手",
  "HDR 暂不可用 · 输入与时间估算，自动重试": "画面色彩空间未确认",
  "HDR 或色彩空间未确认": "画面色彩空间未确认",
};
export const macText = (text, mac) => (mac && MAC_TEXT[text]) || text;

const whole = (sec) => Math.max(0, Math.round(Number(sec) || 0));

export function fmtClock(sec) {
  const s = whole(sec);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function fmtDur(sec) {
  const s = whole(sec);
  if (s >= 3600) return `${Math.floor(s / 3600)} 小时 ${Math.floor((s % 3600) / 60)} 分`;
  if (s < 60) return `${s} 秒`;
  return s % 60 ? `${Math.floor(s / 60)} 分 ${s % 60} 秒` : `${s / 60} 分钟`;
}

/** Rounded to minutes, for places where seconds would only be noise. */
export function fmtMins(sec) {
  const m = Math.round(whole(sec) / 60);
  if (m < 60) return `${m} 分钟`;
  return m % 60 ? `${Math.floor(m / 60)} 小时 ${m % 60} 分` : `${m / 60} 小时`;
}

/** Stored category keys stay as they are; these are the names people read. */
const LOAD_NAMES = {
  "基础时长": "用眼时长",
  "键鼠输入": "键鼠操作",
  "亮区": "画面偏亮",
  "文字细节": "看小字",
  "颜色": "鲜艳色彩",
  "摄像头": "眨眼和距离",
};
export const loadName = (key) => LOAD_NAMES[key] || key;

/** Words of a line or a button in the reader's language, written only when they changed: a button rewritten between press and release loses the click. */
export function setText(el, text, values) {
  const said = String(t(text, values) ?? "");
  if (!el || el.textContent === said) return false;
  el.textContent = said;
  return true;
}

/**
 * What the big clock counts down to. During a pomodoro that is its own break, unless one for the eyes comes sooner.
 * Paused, it stands at what it showed; `held` is a pomodoro that was stopped with everything else.
 * `half`: "focus", "break", "back" while the next round waits for the user, or "" outside a pomodoro.
 */
export function bigClock({ live, desk }) {
  const now = (half, left = desk.left) => ({ half, left });
  if (live.paused && !desk.held) return now("", live.estimate);
  if (desk.waiting) return now("back");
  if (live.rest && !live.rest.pomodoro || !(desk.running || desk.held)) return now("", live.estimate);
  if (desk.phase === "break") return now("break");
  return desk.holding || desk.left <= live.estimate ? now("focus") : now("", live.estimate);
}

const htmlCache = new WeakMap();
/** Replace markup, in the reader's language, only when it changed, so scroll, hover and clicks survive the 1 s refresh. */
export function setHTML(el, html) {
  if (htmlCache.get(el) === html) return false;
  htmlCache.set(el, html);
  const scroll = [...el.querySelectorAll("[data-keep-scroll]")].map((n) => n.scrollTop);
  el.innerHTML = say(html);
  el.querySelectorAll("[data-keep-scroll]").forEach((n, i) => (n.scrollTop = scroll[i] || 0));
  return true;
}

/** How hard the eyes work right now: 1 is ordinary use, and the countdown runs that many times as fast. */
const PACE = [[6 / 7, 0], [0.93, 1 / 3], [1.15, 2 / 3], [1.5, 1]]; // the ends are the limits of a round, see engine.py
export const paceLevel = (speed) => (speed < PACE[1][0] ? 0 : speed > PACE[2][0] ? 2 : 1);
export const PACE_NAMES = ["轻松", "普通", "费眼"];
/** Where the pointer stands, 0 to 1; each level has a third. */
export function paceMark(speed) {
  const i = paceLevel(speed);
  const [[a, from], [b, to]] = [PACE[i], PACE[i + 1]];
  return Math.max(0, Math.min(1, from + ((speed - a) / (b - a)) * (to - from)));
}
const bySentence = (text) => text.split(/(?<=。)/).map((s) => t(s)).join(getLang() === "en" ? " " : "");
/** Pointer, what it does to the countdown, when this round's break comes, and why. */
export function paceLines(live) {
  const { speed, fixed, set_s, shift_s, why } = live.pace;
  const level = paceLevel(speed);
  const still = live.paused || live.idle_paused;
  const over = live.stamina.overtime;
  const off = Math.round((speed - 1) * 100);
  const mins = Math.round(Math.abs(shift_s) / 60);
  const none = shift_s == null; // fixed times, or the break is due already
  const set = `${Math.round(set_s / 60)} 分钟`;
  return {
    level,
    still,
    name: still ? "已暂停" : PACE_NAMES[level],
    speed: still || none || Math.abs(off) < 3 ? "" : `倒计时走得${off > 0 ? "快" : "慢"} ${Math.abs(off)}%`,
    when: over > 0 ? `已超时 ${fmtDur(over)}` : fixed ? `固定每 ${set}提醒` : live.prompt || none ? "现在就可以休息" : !mins ? "这轮按时休息" : `这轮会${shift_s > 0 ? "提前" : "推后"}约 ${mins} 分钟休息`,
    help: `指针是最近二十来秒有多费眼${fixed ? "" : "，越靠右，倒计时走得越快"}`,
    why: none ? "" : bySentence(`设定 ${set}一轮。${why || (still || level === 1 ? "目前和平时差不多。" : `照现在这样用下去，会${level ? "提前" : "推后"}休息。`)}`),
  };
}

/** What the dimmed screen is doing, in one line. */
export function dimLine({ amount, state, why, problem }) {
  if (problem === "filter") return t("Windows 的颜色滤镜或放大镜正在用，先不调");
  if (problem) return t("这台电脑上调不了，屏幕保持原样");
  const held = { off: "已关闭", paused: "已暂停，屏幕是原来的亮度", app: "这个应用设为不调亮度", full: "全屏中，先不调", idle: "现在不需要调暗", soon: "画面偏亮，开始慢慢调暗" }[state];
  const place = why.includes("room") ? "画面比房间亮" : "晚上画面偏亮";
  return t(held || `现在调暗了 ${Math.round(amount * 100)}%，因为${place}${why.includes("tired") ? "，眼睛也有点累" : ""}`);
}

/** With two monitors that are dimmed each by its own picture, how much each of them is. */
export const dimEach = ({ state, screens = [], problem }) =>
  screens.length !== 2 || problem || state === "off" ? "" : t(`（主屏 ${Math.round(screens[0] * 100)}%，副屏 ${Math.round(screens[1] * 100)}%）`);

/** The same as a number, for the live readings. */
export const dimCell = (dim) => (!dim || dim.state === "off" ? "未开" : `${Math.round(dim.amount * 100)}%`);

/** What had to be guessed about the screen, so that it is dimmed less than it might be. */
export function dimGuess({ state, unknown = [], refused, together, resting }) {
  const no = refused ? t("有显示器不支持屏幕调光，现在用的是软件调光。") : together && state !== "off" ? t("现在是软件调光，所有显示器一起变。想让每块屏分开调，请改成屏幕调光。") : resting && state !== "off" ? t("今天调得够多了，先保持不动，过几个小时再继续。") : "";
  if (state === "off" || !unknown.length) return no;
  const what = { page: "现在没有画面读数，不知道画面有多亮", monitor: "读不到显示器的亮度，可以在「屏幕亮度」里自己选一档" };
  return [no, ...[...unknown.map((k) => what[k]), "先调得轻一些"].map((s) => t(`${s}。`))].filter(Boolean).join(getLang() === "en" ? " " : "");
}
