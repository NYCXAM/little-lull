/** Text helpers and plain names shared by the main window, the widget and the reminder card. */
import { say } from "./i18n.js";

export const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Themes are numbered 0-9; anything else falls back to the first. */
export const THEMES = 11;
export const themeId = (t) => (Number.isInteger(Number(t)) && t >= 0 && t < THEMES ? Number(t) : 0);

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
  "当日累积": "今日累计",
  "键鼠输入": "键鼠操作",
  "亮区": "画面偏亮",
  "文字细节": "看小字",
  "颜色": "鲜艳色彩",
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
