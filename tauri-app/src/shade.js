/** The interface takes the landscape's time of day (shades.css); every window does this for itself. */
import { setNightColors } from "./palette.js";
import { viewOf } from "./sky.js";
import { WORLDS } from "./worlds.js";

let turning;

export function shadeLike(state, view = viewOf(state)) {
  const { dataset, classList } = document.body;
  const shade = state.config?.ui_sky === false ? "" : view.phase;
  const own = WORLDS[view.theme].tone;
  const night = shade === "night" && own === "light";
  setNightColors(night);
  // Fade when only the hour changes; a change of theme has its own transition
  if (dataset.shade !== undefined && dataset.shade !== shade && dataset.shadeOf === String(view.theme)) {
    classList.add("shade-turning");
    clearTimeout(turning);
    turning = setTimeout(() => classList.remove("shade-turning"), 1700);
  }
  Object.assign(dataset, { tone: night ? "dark" : own, shade, shadeOf: view.theme });
}
