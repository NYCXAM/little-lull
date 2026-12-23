/**
 * The egret of West Lake. The neck is anchored to the breast, only the skull tilts at the atlas,
 * and the lower bill hinges at its base. `eyes` is drawn by pet.js, like those of the others.
 */
export function egret(eyes){
 return `<g class="egret">
 <path d="M48 57L45 86l-9 2m9-2 6 2M58 57l7 14-13 14-7 1" stroke="#43525b" stroke-linecap="round" stroke-width="2.6" fill="none"/>
 <path d="M24 89q15-3 30 0t32-1M39 93h32" stroke="#a7d4de" stroke-width="1.6" fill="none"/>
 <g class="pet-breath">
 <path d="M34 43Q48 35 71 46L99 57 85 58 93 62 72 62Q36 78 30 55Z" fill="#ccdee7"/>
 <path d="M33 44Q55 33 74 47L93 54 76 53 85 57Q51 67 33 54Z" fill="#fffef7"/>
 <path d="M49 46Q62 53 74 52M46 51q12 6 20 5M46 55q8 4 14 4" stroke="#c1d6df" stroke-width="1.4" fill="none"/>
 </g>
 <g class="egret-neck">
 <path d="M44 55C16 47 61 28 40 20" stroke="#c3d8e1" stroke-width="12" stroke-linecap="round" fill="none"/>
 <path d="M43 54C20 47 60 28 39 19" stroke="#fffefa" stroke-width="9.6" stroke-linecap="round" fill="none"/>
 <g class="pet-head egret-skull">
 <path d="M33 13Q48 6 60 19Q48 13 42 18L55 22 38 21Z" fill="#fdfdf9"/>
 <ellipse cx="34" cy="18" rx="12.5" ry="8.1" fill="#fffefa"/>
 <path d="M26 18L3 21 25 21Z" fill="#84492e"/>
 <path class="bill-throat" d="M26 19L9 20L12 25Q22 22 26 20Z" fill="#b96948"/>
 <g class="bill-lower"><path d="M26 19L3 21Q13 23 25 22Z" fill="#d58a2e"/><path d="M6 21L25 19" stroke="#975224" stroke-width=".85"/></g>
 <path d="M27 16Q21 15 2 21L26 19Z" fill="#f2ac3f"/>
 <path d="M5 20L24 18.6" stroke="#9d5b29" stroke-width=".8"/>
 <ellipse cx="30" cy="17" rx="4.3" ry="3.8" fill="#f8c564"/>
 ${eyes}
 </g></g></g>`
}
