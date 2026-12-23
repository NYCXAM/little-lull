/**
 * Words in the reader's language. Everything is written in Chinese where it is used, here and in the
 * background process, and turned into English on its way to the screen: whole sentences and sentences
 * with gaps from en.js, longer ones clause by clause. What the user wrote stays as it is: `own()` marks it.
 * Anything missing in en.js shows in Chinese; test/words.test.mjs finds it.
 */
import { NAME } from "./brand.js";
import { EN } from "./en.js";

export const LANGS = [["zh", "中文"], ["en", "English"]];
export const HAN = /[\u3400-\u9fff]/;
let lang = "zh";

export const getLang = () => lang;
export function setLang(next) {
  lang = next === "en" ? "en" : "zh";
  if (typeof document !== "undefined") document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  return lang;
}
export const appName = () => NAME[lang];

// In a key, {n} {m} {k} stand for a number, {c} for a clock time, any other name for words; {w} goes on without a capital.
// In the English, {n|minute|minutes} picks the form that goes with the number.
const GAP = /\{(\w+)\}/g;
const FITS = { n: "[\\d.,]+", m: "[\\d.,]+", k: "[\\d.,]+", c: "[\\d:]+" };
const escape = (s) => s.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
const sentences = Object.keys(EN)
  .filter((key) => key.includes("{"))
  .sort((a, b) => b.replace(GAP, "").length - a.replace(GAP, "").length)
  .map((key) => ({
    shape: new RegExp(`^${key.split(/(\{\w+\})/).map((p) => (/^\{\w+\}$/.test(p) ? `(${FITS[p.slice(1, -1)] || ".+?"})` : escape(p))).join("")}$`),
    names: [...key.matchAll(GAP)].map((m) => m[1]),
    said: EN[key],
  }));

const FORMS = /\{(\w+)\|((?:[^{}|]|\{\w+\})*)\|((?:[^{}|]|\{\w+\})*)\}/g;
const fill = (text, values) =>
  text.replace(FORMS, (_all, k, one, many) => (Number(values[k]) === 1 ? one : many)).replace(GAP, (all, k) => values[k] ?? all);

const lower = (s) => s[0].toLowerCase() + s.slice(1);
const known = new Map();
/** One piece of text, or as much of it as en.js knows. */
function english(text) {
  if (!HAN.test(text)) return text;
  const lead = text.match(/^\s*/)[0];
  const tail = text.match(/\s*$/)[0];
  const core = text.trim();
  let said = known.get(core);
  if (said === undefined) {
    if (known.size > 3000) known.clear(); // countdowns make new ones all day
    known.set(core, (said = find(core)));
  }
  return lead + said + tail;
}

const JOINTS = [[/(?<=。)/, " "], [/ · /, " · "], [/；/, "; "], [/，/, ", "], [/、/, ", "], [/：/, ": "]];
function find(core) {
  if (core in EN) return EN[core];
  let partly = null;
  for (const { shape, names, said } of sentences) {
    const hit = shape.exec(core);
    if (!hit) continue;
    const out = fill(said, Object.fromEntries(names.map((k, i) => [k, k === "w" ? lower(english(hit[i + 1])) : english(hit[i + 1])])));
    if (!HAN.test(out)) return out;
    partly ??= out;
  }
  const marked = core.match(/^((?:(?:Aa|[^\u3400-\u9fff\w\s]+) )?(?:\d\d:\d\d )?)(.+)$/s); // an icon or a time in front
  if (marked?.[1]) return marked[1] + english(marked[2]);
  for (const [cut, glue] of JOINTS) {
    const parts = core.split(cut).filter(Boolean);
    if (parts.length > 1) return parts.map(english).join(glue);
  }
  if (core.endsWith("。")) return `${english(core.slice(0, -1))}.`;
  return partly ?? core;
}

/** `t("还有 5 分钟")`, or `t("当前：{a}", { a: name })` where the values are the user's own and stay as they are. */
export function t(text, values) {
  const said = lang === "en" && text ? (values ? EN[text] ?? text : english(String(text))) : text;
  return values ? fill(said, values) : said;
}

/** Marks text the user typed, so that no part of it is translated. */
export const own = (escaped) => `<span translate="no">${escaped}</span>`;

const READ_ALOUD = /\b(title|placeholder|aria-label|data-tip|data-top|label)="([^"]*)"/g;
/** The same for markup: the text between the tags and the attributes people get to read. */
export function say(html) {
  if (lang !== "en" || !HAN.test(html)) return html;
  let skip = ""; // the tag whose content is the user's own
  let depth = 0;
  return html.split(/(<[^>]*>)/).map((part) => {
    if (!part) return part;
    if (part[0] !== "<") return skip ? part : english(part);
    const tag = part.match(/^<\/?([\w-]+)/)?.[1];
    if (skip) {
      if (tag === skip && !part.endsWith("/>")) depth += part[1] === "/" ? -1 : 1;
      if (!depth) skip = "";
      return part;
    }
    if (part.includes('translate="no"')) {
      if (!part.endsWith("/>")) [skip, depth] = [tag, 1];
      return part;
    }
    return HAN.test(part) ? part.replace(READ_ALOUD, (_all, name, text) => `${name}="${english(text).replace(/"/g, "&quot;")}"`) : part;
  }).join("");
}

// ---- Which language ----
const asked = () => new URLSearchParams(location.search).get("lang");
const system = () => ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en");
const store = { get: () => { try { return localStorage.lang; } catch { return ""; } }, set: (v) => { try { localStorage.lang = v; } catch { /* a private window */ } } };

/** Before anything is drawn: the address, the last one used, or what the system speaks. */
export const startLang = () => setLang(asked() || store.get() || system());

/** Follow the saved setting ("" is not chosen yet). The page is drawn once, so a change loads it again. */
export function followLang(config) {
  const want = asked() || config?.lang || system();
  if (want === lang) return false;
  store.set(want);
  if (store.get() !== want) return false; // nowhere to remember it: loading again would never end
  location.reload();
  return true;
}

/** After the user picked one here. */
export function switchLang(next) {
  store.set(next);
  const url = new URL(location.href);
  if (!url.searchParams.has("lang")) return location.reload();
  url.searchParams.set("lang", next);
  location.replace(url);
}
