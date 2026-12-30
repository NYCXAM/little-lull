/** Time of day, moon and season for the scenes. Times come from the bridge as local minutes. */
import { WEST_LAKE, ON_THE_LAKE, HANGZHOU, westLakeNow, onTheLakeNow, hangzhouNow, SEASON } from "./scenes/hangzhou.js";
import { PLACES } from "./scenes/places.js";
import { TRAIN } from "./scenes/train.js";
import { themeId } from "./format.js";

export const PHASES = [["dawn", "清晨"], ["day", "白天"], ["dusk", "黄昏"], ["night", "夜晚"]];
const HOME = { 4: westLakeNow, 5: hangzhouNow, 10: onTheLakeNow }; // the Hangzhou themes, and which scene suits the hour
/** Scenes of each theme. The first four are drawn for one time of day, `at`. */
export const SCENES = [
  [{ id: "pine", name: "松间湖", at: "day" }], [{ id: "sand", name: "赤砂谷", at: "day" }],
  [{ id: "bay", name: "月潮湾", at: "night" }], [{ id: "vinyl", name: "黑胶茶室", at: "dusk" }],
  WEST_LAKE, HANGZHOU, ...PLACES.map((p) => [p]), ON_THE_LAKE, [TRAIN],
];
/** Where the heart of each picture is, from its left edge: a narrower window crops around it. */
const FOCUS = { pine: 0.66, sand: 0.62, bay: 0.46, vinyl: 0.68, duanqiao: 0.55, su: 0.56, quyuan: 0.68, pinghu: 0.68, longjing: 0.7, jiuxi: 0.5, manlong: 0.55, gongchen: 0.48, qiantang: 0.6, rain: 0.68, onsen: 0.66, kyoto: 0.66, capsule: 0.68, santan: 0.48, leifeng: 0.68, bench: 0.6, train: 0.66 };
for (const scene of SCENES.flat()) scene.focus = FOCUS[scene.id];

function phaseOf({ rise, set, now }) {
  if (now < rise - 40 || now >= set + 40) return "night";
  if (now < rise + 70) return "dawn";
  return now < set - 70 ? "day" : "dusk";
}

/** The lamp went out: dusk for a moment, then night, and the same way back. */
const ROOM = { dark: false, at: 0 };
function roomPhase(dark, hour) {
  if (dark !== ROOM.dark) Object.assign(ROOM, { dark, at: Date.now() });
  if (hour === "night" || (!dark && !ROOM.at)) return hour;
  if (Date.now() - ROOM.at < 40000) return "dusk";
  return dark ? "night" : hour;
}

/** 0 new moon, 0.5 full moon. */
const moonAge = (when = Date.now()) => {
  const turns = (when / 86400000 - 10962.76) / 29.530588; // new moon of 6 January 2000
  return turns - Math.floor(turns);
};

/**
 * What the current theme should show. The scene and the time of day are chosen apart: each is either
 * picked by hand (desk.vista, desk.vista_phase) or, when empty, follows the clock.
 */
export function viewOf(state) {
  const theme = themeId(state.desk?.theme);
  const cfg = state.config || {};
  const list = SCENES[theme];
  const src = state.sky?.local;
  const live = cfg.sky !== false && src;
  const month = src?.month || new Date().getMonth() + 1;
  const hour = live ? phaseOf(src) : "";
  const picked = list.find((s) => s.id === state.desk?.vista);
  const auto = HOME[theme]?.(hour || "day", month);
  const scene = picked || list.find((s) => s.id === auto) || list[0];
  const held = PHASES.some(([id]) => id === state.desk?.vista_phase) ? state.desk.vista_phase : "";
  const room = live ? roomPhase(Boolean(cfg.camera && cfg.camera_scene !== false && state.camera?.dark), hour) : "";
  return { theme, scene, picked: Boolean(picked), phase: held || room || hour || scene.at, held, hour: hour || scene.at, season: (picked && scene.season) || SEASON(month), moon: live ? moonAge() : 0.42, clock: src?.clock };
}
