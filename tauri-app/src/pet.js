/**
 * One small animal per theme. It sits with you, yawns once you have been at it for long,
 * and curls up while you rest or are away.
 */
const KINDS = [
  { name: "小狐狸", coat: "#d9773a", belly: "#fff3e2", ear: "tall", tail: "#fff3e2" },
  { name: "耳廓狐", coat: "#e8c48f", belly: "#fff6e6", ear: "huge", tail: "#6b4a35" },
  { name: "小海獭", coat: "#8a6a55", belly: "#e9d9c4", ear: "round", tail: "#6b5040" },
  { name: "黑猫", coat: "#3a3440", belly: "#564e5e", ear: "tall", tail: "#3a3440", eye: "#f0c24a" },
  { name: "鸳鸯", duck: true },
  { name: "橘猫", coat: "#e79a48", belly: "#fff1dc", ear: "tall", tail: "#c97a2c", stripes: "#c97a2c" },
  { name: "灰猫", coat: "#8d99a6", belly: "#eef1f4", ear: "tall", tail: "#6f7b88", stripes: "#6f7b88" },
  { name: "水豚", coat: "#a5764c", belly: "#c39a6e", ear: "tiny", tail: "", snout: true },
  { name: "柴犬", coat: "#d9924f", belly: "#fff5e6", ear: "tall", tail: "#fff5e6", curl: true },
  { name: "宇航猫", coat: "#f1ede6", belly: "#ffffff", ear: "tall", tail: "#e0a45a", patch: "#e0a45a", helmet: true },
  { name: "小松鼠", coat: "#a9663a", belly: "#fbe9d0", ear: "round", tail: "#d79a63", bushy: true },
];

const INK = "#33251f";
const line = (d, w = 1.8, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function ears(k, sit) {
  const inner = "#f2b6a6";
  if (k.ear === "round" || k.ear === "tiny") {
    const r = k.ear === "tiny" ? 4 : 5;
    return `<circle cx="-14" cy="-13" r="${r}" fill="${k.coat}"/><circle cx="14" cy="-13" r="${r}" fill="${k.coat}"/><circle cx="-14" cy="-13" r="${r / 2}" fill="${inner}"/><circle cx="14" cy="-13" r="${r / 2}" fill="${inner}"/>`;
  }
  const h = k.ear === "huge" ? 36 : 25;
  const one = (s) => `<path d="M${s * 17} -5L${s * (k.ear === "huge" ? 23 : 17)} ${-h}L${s * 4} -15Z" fill="${k.patch && s > 0 ? k.patch : k.coat}" stroke="${k.coat}" stroke-width="3" stroke-linejoin="round"/><path d="M${s * 14} -10L${s * (k.ear === "huge" ? 19 : 14.500)} ${-h + 7}L${s * 7.500} -15Z" fill="${inner}"/>`;
  return `<g class="${sit ? "pet-ear" : ""}">${one(-1)}${one(1)}</g>`;
}

function head(k, face, sit) {
  const eye = k.eye || INK;
  const muzzle = k.snout
    ? `<rect x="-11" y="-3" width="22" height="16" rx="8" fill="${k.belly}"/><ellipse cx="-4" cy="2" rx="1.500" ry="2" fill="${INK}"/><ellipse cx="4" cy="2" rx="1.500" ry="2" fill="${INK}"/>`
    : `<ellipse cy="6" rx="10" ry="7.500" fill="${k.belly}"/><path d="M-3 1.500H3L0 5Z" fill="${INK}"/>`;
  const mark = (k.stripes ? line("M-5 -17v5M0 -18v6M5 -17v5", 2.400, k.stripes) : "") + (k.patch ? `<path d="M2 -18Q20 -16 18 0Q6 0 2 -18Z" fill="${k.patch}"/>` : "");
  const open = `<g class="pet-eyes"><circle cx="-9" cy="-3" r="3" fill="${eye}"/><circle cx="9" cy="-3" r="3" fill="${eye}"/><circle cx="-8" cy="-4.200" r="1" fill="#fff"/><circle cx="10" cy="-4.200" r="1" fill="#fff"/></g>${k.snout ? "" : line("M0 5v2M0 7q-3 3 -5 1M0 7q3 3 5 1", 1.400)}`;
  const shut = line("M-12.500 -3q3.500 3 7 0M5.500 -3q3.500 3 7 0") ;
  const faces = {
    awake: open,
    yawn: `<g class="pet-calm">${open}</g><g class="pet-gape">${line("M-12.500 -4q3.500 -3 7 0M5.500 -4q3.500 -3 7 0")}<ellipse cy="10" rx="5.500" ry="6.500" fill="#7a2f2c"/><ellipse cy="13" rx="3.500" ry="2.800" fill="#f08d86"/></g>`,
    asleep: shut + (k.snout ? "" : line("M-3 8q3 2 6 0", 1.400)),
  };
  return `${ears(k, sit)}<ellipse rx="20" ry="17.500" fill="${k.coat}"/>${mark}${muzzle}<ellipse cx="-14" cy="4" rx="3.200" ry="2" fill="#f0988c" opacity=".5"/><ellipse cx="14" cy="4" rx="3.200" ry="2" fill="#f0988c" opacity=".5"/>${faces[face]}${k.helmet ? '<circle cy="-3" r="29" fill="#cfe9ff" opacity=".22"/><circle cy="-3" r="29" fill="none" stroke="#e8eef7" stroke-width="3"/><path d="M-19 -14Q-14 -23 -5 -26" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>' : ""}`;
}

const zs = `<g fill="currentColor" font-family="Segoe UI, sans-serif" font-weight="800"><text class="pet-z" x="76" y="34" font-size="13">z</text><text class="pet-z z2" x="85" y="24" font-size="16">z</text><text class="pet-z z3" x="95" y="13" font-size="19">Z</text></g>`;

function mammal(k, mood) {
  if (mood === "asleep") {
    return `<g class="pet-breath"><ellipse cx="62" cy="70" rx="36" ry="19" fill="${k.coat}"/>${k.stripes ? line("M62 53q3 6 1 11M73 54q4 6 3 12M84 59q4 5 3 10", 3, k.stripes) : ""}${k.patch ? `<path d="M64 52Q92 50 96 68Q78 72 64 52Z" fill="${k.patch}"/>` : ""}${k.tail ? `<path d="M94 74Q86 92 56 87Q46 85 42 82" fill="none" stroke="${k.coat}" stroke-width="${k.bushy ? 19 : 10}" stroke-linecap="round"/><path d="M54 87Q46 85 42 82" fill="none" stroke="${k.tail}" stroke-width="10" stroke-linecap="round"/>` : ""}</g><g transform="translate(36 68)">${head(k, "asleep", false)}</g>${zs}`;
  }
  const tail = k.bushy
    ? `<g class="pet-tail" style="transform-origin:72px 84px"><path d="M66 82Q94 86 92 58Q90 36 74 42" fill="none" stroke="${k.coat}" stroke-width="20" stroke-linecap="round"/><path d="M70 82Q92 82 90 58Q88 42 77 44" fill="none" stroke="${k.tail}" stroke-width="8" stroke-linecap="round"/></g>`
    : !k.tail ? "" : k.curl
    ? `<g class="pet-tail" style="transform-origin:76px 74px"><path d="M74 76Q92 70 86 56Q78 48 72 58" fill="none" stroke="${k.coat}" stroke-width="10" stroke-linecap="round"/><path d="M80 53Q75 51 72 58" fill="none" stroke="${k.tail}" stroke-width="8" stroke-linecap="round"/></g>`
    : `<g class="pet-tail" style="transform-origin:70px 82px"><path d="M68 83Q92 84 92 62" fill="none" stroke="${k.coat}" stroke-width="9" stroke-linecap="round"/><path d="M92 68V60" stroke="${k.tail}" stroke-width="9" stroke-linecap="round"/></g>`;
  return `${tail}<g class="pet-breath"><path d="M28 88Q24 56 50 52Q76 56 72 88Z" fill="${k.coat}"/><ellipse cx="50" cy="74" rx="12" ry="14" fill="${k.belly}"/>${k.stripes ? line("M30 70h7M29 78h7M70 70h-7M71 78h-7", 2.600, k.stripes) : ""}</g><ellipse cx="40" cy="87" rx="8" ry="5" fill="${k.belly}"/><ellipse cx="60" cy="87" rx="8" ry="5" fill="${k.belly}"/><g transform="translate(50 40)"><g class="pet-head">${head(k, mood === "yawn" ? "yawn" : "awake", true)}</g></g>`;
}

/** The mandarin duck of the lake. */
function duck(mood) {
  const body = `<path d="M18 68Q14 88 46 89Q82 90 92 68Q96 58 86 60Q78 64 70 60Q50 50 32 58Q20 60 18 68Z" fill="#a8663c"/><path d="M18 68Q14 88 40 89Q30 76 34 58Q20 60 18 68Z" fill="#6b3a6a"/><path d="M34 60v24M39 58v28" stroke="#fff" stroke-width="2.600"/><path d="M58 64Q62 36 82 42Q86 56 72 68Z" fill="#ee8f3a"/><path d="M62 62Q66 46 79 45" fill="none" stroke="#fff3dc" stroke-width="2"/><path d="M70 74Q84 78 91 66" fill="none" stroke="#2f5a7c" stroke-width="5" stroke-linecap="round"/>`;
  const top = (eyes, bill) => `<path d="M-14 13Q-16 -11 3 -15Q20 -14 25 3Q12 1 11 17Q0 24 -14 13Z" fill="#e0813a"/><path d="M-13 -3Q-8 -19 6 -17Q22 -16 28 3Q16 -7 4 -7Q-6 -7 -13 -3Z" fill="#2f7a5c"/><path d="M-10 -2Q4 -9 22 2Q8 5 -8 3Z" fill="#fff6e4"/>${bill}${eyes}`;
  const eye = `<g class="pet-eyes"><circle cx="-2" cy="-1" r="2.700" fill="${INK}"/><circle cx="-1.200" cy="-2" r=".9" fill="#fff"/></g>`;
  const beak = '<path d="M-13 2L-25 6L-13 9Z" fill="#d6453a"/>';
  if (mood === "asleep") return `<g class="pet-breath">${body}</g><g transform="translate(46 54) scale(-1 1) rotate(12)">${top(line("M-6 0q3 3 7 0"), beak)}</g>${zs}`;
  const face = mood === "yawn" ? `<g class="pet-calm">${eye}${beak}</g><g class="pet-gape">${line("M-6 -1q3 -3 7 0")}<path d="M-12 1L-26 -3L-13 6ZM-12 8L-24 14L-11 11Z" fill="#d6453a"/></g>` : eye + beak;
  return `<g class="ripple"><g class="pet-breath">${body}</g><g transform="translate(34 42)"><g class="pet-head">${top("", face)}</g></g></g><path d="M12 91q14 -4 28 0t28 0t28 0" fill="none" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>`;
}

export const petMood = (live) =>
  live.rest || live.idle_paused ? "asleep" : live.paused ? "awake" : (live.stamina?.stamina_pct ?? 100) <= 25 || live.stamina?.overtime > 0 ? "yawn" : "awake";

const SAYS = { awake: "陪着你", yawn: "困了，你也该歇歇了", asleep: "睡着了" };

/** Draws only when the theme or the mood changes, so its animations keep running. */
export function mountPet(host, theme, live, on = true) {
  const mood = petMood(live);
  const key = on ? `${theme}|${mood}` : "";
  if (host.dataset.pet === key) return;
  host.dataset.pet = key;
  const k = KINDS[theme] || KINDS[0];
  host.classList.toggle("hidden", !on);
  host.innerHTML = on ? `<svg viewBox="0 0 110 96" class="pet pet-${mood}" role="img" aria-label="${k.name}"><title>${k.name}${SAYS[mood]}</title>${k.duck ? duck(mood) : mammal(k, mood)}</svg>` : "";
}

export function strokePet(host) {
  const svg = host.firstElementChild;
  if (!svg) return;
  svg.classList.remove("is-happy");
  void svg.getBoundingClientRect();
  svg.classList.add("is-happy");
}
