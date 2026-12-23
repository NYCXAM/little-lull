/** Time of day, moon and season for the scenes. Times come from the bridge as local minutes. */
import { BENCH, WEST_LAKE, HANGZHOU, westLakeNow, hangzhouNow, SEASON } from "./scenes/hangzhou.js";
import { PLACES } from "./scenes/places.js";
import { themeId } from "./format.js";

export const PHASES = [["dawn", "清晨"], ["day", "白天"], ["dusk", "黄昏"], ["night", "夜晚"]];
const HOME = [4, 5, 10]; // the Hangzhou themes
/** Scenes of each theme. The first four are drawn in worlds.js and have a time they were made for. */
export const SCENES = [
  [{ id: "pine", name: "松间湖", at: "day" }], [{ id: "sand", name: "赤砂谷", at: "day" }],
  [{ id: "bay", name: "月潮湾", at: "night" }], [{ id: "vinyl", name: "黑胶茶室", at: "dusk" }],
  WEST_LAKE, HANGZHOU, ...PLACES.map((p) => [p]), BENCH,
];
export const isHome = (theme) => HOME.includes(theme);

export function phaseOf({ rise, set, now }) {
  if (now < rise - 40 || now >= set + 40) return "night";
  if (now < rise + 70) return "dawn";
  return now < set - 70 ? "day" : "dusk";
}

/** 0 new moon, 0.5 full moon. */
export const moonAge = (when = Date.now()) => {
  const turns = (when / 86400000 - 10962.76) / 29.530588; // new moon of 6 January 2000
  return turns - Math.floor(turns);
};

/** What the current theme should show: a scene picked by hand, or the one that suits the hour. */
export function viewOf(state) {
  const theme = themeId(state.desk?.theme);
  const cfg = state.config || {};
  const list = SCENES[theme];
  const src = isHome(theme) && cfg.home_time ? state.sky?.home : state.sky?.local;
  const live = cfg.sky !== false && src;
  const month = src?.month || new Date().getMonth() + 1;
  const phase = live ? phaseOf(src) : "";
  const picked = list.find((s) => s.id === state.desk?.vista);
  const auto = theme === 4 ? westLakeNow(phase || "day", month) : theme === 5 ? hangzhouNow(phase || "day", month) : list[0].id;
  const scene = picked || list.find((s) => s.id === auto);
  return { theme, scene, picked: Boolean(picked), phase: picked && list.length > 1 ? scene.at : phase || scene.at, season: (picked && scene.season) || SEASON(month), moon: live ? moonAge() : 0.42, clock: src?.clock };
}
