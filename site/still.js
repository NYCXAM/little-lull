/** Landscapes as plain pictures: the same drawings without their movement, for thumbnails and wallpapers. */
import { renderHeroWorld } from "../tauri-app/src/worlds.js";
import { SCENES } from "../tauri-app/src/sky.js";
import { renderSculpturalWidget } from "../tauri-app/src/widgets.js";
import { say } from "../tauri-app/src/i18n.js";

const made = new Map();
/** Things that only make sense while they move are left out. */
const QUIET = "<style>.leaf,.gust,.flock,.roll,.meteor,.mote,.smoke{display:none}</style>";

function picture(key, draw) {
  if (!made.has(key)) {
    const svg = say(draw()).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/(<svg[^>]*>)/, `$1${QUIET}`).replace("data-passenger ", 'data-passenger="" '); // a picture must be strict XML
    made.set(key, URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
  }
  return made.get(key);
}

export function still(theme, phase, scene = SCENES[theme][0]) {
  return picture(`${theme}|${scene.id}|${phase}`, () => renderHeroWorld(theme, { scene, phase, progress: 0.4 }).replace("<svg ", '<svg width="1600" height="560" '));
}
export function stillWidget(theme, data) {
  return picture(`w${theme}`, () => renderSculpturalWidget(theme, data).replace(/viewBox="(\S+) (\S+) (\S+) (\S+)"/, (all, x, y, w, h) => `${all} width="${w}" height="${h}"`));
}
export const heart = (theme, scene = SCENES[theme][0]) => `${Math.round(scene.focus * 100)}% 50%`;
