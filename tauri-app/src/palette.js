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
];

const LOAD_ORDER = ["基础时长", "当日累积", "键鼠输入", "亮区", "文字细节", "画面变化", "颜色"];
const TASK_SLOT = { "编程编辑": 0, "阅读": 3, "视频": 1, "游戏": 2 };

export function loadColor(theme, name) {
  const i = LOAD_ORDER.indexOf(name);
  return i < 0 ? "var(--muted)" : SLOTS[theme % 4][i];
}

export function taskColor(theme, task) {
  const i = TASK_SLOT[task];
  return i == null ? "var(--muted)" : SLOTS[theme % 4][i];
}

/** Input / bright / text / motion sparklines share the hue of the matching load category. */
export function sparkColors(theme) {
  return SLOTS[theme % 4].slice(2, 6);
}

/** Screen time and the extra load on top of it, validated as a pair on each card surface. */
const PAIRS = [["#0f7d58", "#d9801a"], ["#d96524", "#1f7fa8"], ["#3f9fd6", "#dd6a58"], ["#cc8c38", "#22998a"]];
const PIER_PAIR = ["#3fb083", "#dd8636"]; // the dark cards under the cabin widget
export function pairColors(theme, onWidget = false) {
  return onWidget && theme % 4 === 0 ? PIER_PAIR : PAIRS[theme % 4];
}

/** The pier cards are dark although that theme is light, so its category colours are lifted. */
export const liftForPier = (theme, color) => (theme % 4 === 0 ? `color-mix(in srgb, ${color} 58%, white)` : color);
