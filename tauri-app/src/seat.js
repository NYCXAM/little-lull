/** Where each theme's animal sits: on the desktop widget, its preview in the settings, and in the landscape. */
import { mountPet } from "./pet.js";
import { drawLedge } from "./scenes/ledges.js";

/** Left, top and width in percent of the widget drawing. */
const ON_WIDGET = [[66, 56, 28], [3, 47, 29], [0, 69, 29], [57, 5.5, 26], [0, 69, 29], [8, 57, 31], [48, 46, 31], [2.5, 64.5, 26], [56.5, 54, 29], [0, 55, 30], [2, 51, 30], [2, 58, 29]];
/** Always in the bottom right corner: the distance from the right edge of the landscape, in percent; 5 unless listed. */
const IN_SCENE = { 2: 6, 3: 7, 7: 6, 9: 7, 10: 4, 11: 7 };
const ON_BENCH = 15; // on the seat, clear of its iron arm
/** The squirrel's boat, drawn in the coordinates of its widget. */
const skiff = (box) => `<svg class="skiff" viewBox="${box}" aria-hidden="true">
<ellipse cx="55" cy="260" rx="48" ry="4" fill="#0b3546" opacity=".65"/>
<path d="M3 230Q41 244 109 229L90 252Q56 261 18 251Z" fill="#5b3425"/>
<path d="M4 231Q55 244 108 229L102 236Q57 250 10 237Z" fill="#e6ac68"/>
<path d="M17 245Q52 253 96 244" fill="none" stroke="#ae6237" stroke-width="3"/>
<path d="M5 257h22m42 1h30m-77 6h30" stroke="#bce3da" stroke-width="2" stroke-linecap="round"/>
</svg>`;

/** Put the boat over the animal, or take it away; never a second one. */
function launch(host, afloat, box) {
  const boat = host.parentElement.querySelector(":scope > .skiff");
  if (afloat && !boat) host.insertAdjacentHTML("afterend", skiff(box));
  if (!afloat) boat?.remove();
}

/** `host` lies over the widget drawing. In 赤砂谷 the animal rides in the basket instead, and moves with it. */
export function seatOnWidget(host, theme, live, on) {
  const [left, top, width] = ON_WIDGET[theme];
  Object.assign(host.style, { left: `${left}%`, top: `${top}%`, width: `${width}%` });
  const basket = host.parentElement.querySelector("[data-passenger]");
  if (basket) mountPet(basket, theme, live, on);
  mountPet(host, theme, live, on && !basket);
  launch(host, on && theme === 10, "0 0 320 306");
}

/** Lay the scene's own ground under the animal; drawn again only when the scene or the hour changes. */
function layGround(host, key, sceneId, phase) {
  if (host.dataset.ground === key) return;
  host.dataset.ground = key;
  host.parentElement.querySelector(":scope > .ledge")?.remove();
  if (key) host.insertAdjacentHTML("beforebegin", drawLedge(sceneId, phase));
}

/** In the landscape. The bench is the one lake scene with somewhere dry to sit. `phase` is left out in the full-window view. */
export function seatInScene(host, theme, live, on, sceneId, phase) {
  host.parentElement.style.setProperty("--at", `${sceneId === "bench" ? ON_BENCH : IN_SCENE[theme] ?? 5}%`);
  host.classList.toggle("orbit-cat", theme === 9);
  mountPet(host, theme, live, on);
  layGround(host, on && phase ? `${sceneId}|${phase}` : "", sceneId, phase);
  launch(host, on && theme === 10 && sceneId !== "bench", "0 228 112 42");
}
