/**
 * Categorical colours for load shares, sparklines and the timeline.
 * One fixed 7-slot order per theme, checked against that theme's card surface for
 * lightness, chroma and adjacent colour-blind separation. Colour follows the
 * category name, never its position, so hiding a category does not repaint the rest.
 */
const SLOTS = [
  ["#0f7d58", "#3b78d0", "#c9482f", "#7d57c4", "#0c9aa6", "#d9801a", "#b8488a"], // 松间湖
  ["#d96524", "#1f7fa8", "#c08a00", "#7c52b8", "#3f9150", "#3f6fd0", "#b83352"], // 赤砂谷
  ["#3f9fd6", "#dd6a58", "#8d7be8", "#1fa37f", "#cf8a24", "#cc62aa", "#a8952a"], // 月潮湾
  ["#cc8c38", "#22998a", "#d9604a", "#5c8cd8", "#93942c", "#b073c6", "#4aa35e"], // 黑胶茶室
  ["#0a8f7e", "#4a6fd0", "#c9482f", "#8d57b8", "#5a8f24", "#d9527a", "#b57f00"], // 西湖亭桥
  ["#5d8a24", "#3b78d0", "#c9482f", "#7d57c4", "#0c9aa6", "#d08a10", "#b8488a"], // 杭城茶叙
  ["#cf8a34", "#3f9fd6", "#dd6a58", "#8d7be8", "#a8952a", "#cc62aa", "#4aa35e"], // 雨天窗边
  ["#c2553a", "#2f7fc4", "#b88600", "#7d57c4", "#0f9484", "#d07a1a", "#b8488a"], // 雪山温泉
  ["#b5402e", "#0f7fa6", "#bf8600", "#7c52b8", "#4f8a3c", "#3f6fd0", "#c05a90"], // 京都庭院
  ["#2f9fd0", "#dd6a58", "#8d7be8", "#1fa37f", "#cf8a24", "#cc62aa", "#a8952a"], // 太空舱
  ["#b8486e", "#2f7fc4", "#c9602f", "#0c9aa6", "#b57f00", "#7d57c4", "#3f9150"], // 西湖泛舟
  ["#cf8a34", "#3f9fd6", "#dd6a58", "#8d7be8", "#4aa35e", "#cc62aa", "#a8952a"], // 夜行列车
];

// After dark the light themes borrow a set checked on dark cards; each keeps its order.
const NIGHT_OF = { 0: 2, 1: 3, 4: 2, 5: 3, 7: 2, 8: 3, 10: 2 };
let night = false;
export const setNightColors = (on) => (night = on);
const own = (theme) => (night ? NIGHT_OF[theme] ?? theme : theme);

const LOAD_ORDER = ["基础时长", "键鼠输入", "亮区", "文字细节", "画面变化", "颜色"];
const TASK_SLOT = {
  "编程编辑": 0, "阅读": 3, "视频": 1, "游戏": 2,
  "写代码": 0, "看视频": 1, "读长文": 3, "写文档": 4, "聊天": 5, "刷图文": 6,
};
/** Less common scenes borrow a relative's hue at half strength; every use has a text label beside it. */
const TINTS = { "填表格": 4, "看幻灯片": 3, "修图设计": 5, "用 AI": 2 };

export function loadColor(theme, name) {
  const i = LOAD_ORDER.indexOf(name);
  return i < 0 ? "var(--muted)" : SLOTS[own(theme)][i];
}

export function taskColor(theme, task) {
  if (task in TINTS) return `color-mix(in srgb, ${SLOTS[own(theme)][TINTS[task]]} 52%, var(--muted))`;
  const i = TASK_SLOT[task];
  return i == null ? "var(--muted)" : SLOTS[own(theme)][i];
}

/** Input / bright / text / motion sparklines share the hue of the matching load category; dimming takes a free one. */
export function sparkColors(theme) {
  const slots = SLOTS[own(theme)];
  return [...slots.slice(2, 6), slots[0]];
}

/** Screen time and the extra load on top of it, validated as a pair on each card surface. */
const PAIRS = [["#0f7d58", "#d9801a"], ["#d96524", "#1f7fa8"], ["#3f9fd6", "#dd6a58"], ["#cc8c38", "#22998a"],
  ["#0a8f7e", "#e0702f"], ["#5d8a24", "#3b78d0"], ["#cf8a34", "#3f9fd6"], ["#c2553a", "#2f7fc4"], ["#b5402e", "#0f7fa6"], ["#2f9fd0", "#dd6a58"], ["#b8486e", "#2f7fc4"], ["#cf8a34", "#3f9fd6"]];
const PIER_PAIR = ["#3fb083", "#dd8636"]; // the dark cards under the cabin widget
export function pairColors(theme, onWidget = false) {
  return onWidget && theme === 0 ? PIER_PAIR : PAIRS[own(theme)];
}

/** The pier cards are dark although that theme is light, so its category colours are lifted. */
export const liftForPier = (theme, color) => (theme === 0 ? `color-mix(in srgb, ${color} 58%, white)` : color);
