/** Text helpers and plain names shared by the main window, the widget and the reminder card. */
import { say, t } from "./i18n.js";

export const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Themes are numbered 0-9; anything else falls back to the first. */
export const THEMES = 11;
export const themeId = (t) => (Number.isInteger(Number(t)) && t >= 0 && t < THEMES ? Number(t) : 0);
export const isMac = (state) => state?.platform === "macos";
export const appLabel = (app, names) => (names && names[app]) || app;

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

/** What the dimmed screen is doing, in one line. */
export function dimLine({ amount, state, why, problem }) {
  if (problem === "filter") return t("Windows 的颜色滤镜或放大镜正在用，先不调");
  if (problem) return t("这台电脑上调不了，屏幕保持原样");
  const held = { off: "已关闭", paused: "已暂停，屏幕是原来的亮度", app: "这个应用设为不调亮度", full: "全屏中，先不调", idle: "现在不需要调暗" }[state];
  const place = why.includes("room") ? "房间很暗" : why.includes("night") ? "天黑了" : "";
  const cause = !place ? "眼睛有点累" : why.includes("tired") ? `${place}，眼睛也有点累` : place;
  return t(held || `现在调暗了 ${Math.round(amount * 100)}%，因为${cause}`);
}
