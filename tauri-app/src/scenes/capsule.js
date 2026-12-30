export function capsule(k, env) {
  return space(k, env.x.moon) + earth(k) + satellite(k) + hull(k) + wallScreen(k) + consoleDeck(k) + floating(k);
}

function space(k, age = .5) {
  const { rnd, repeat, wrap } = k;
  const phase = Math.cos(age * Math.PI * 2);
  const moon = `<circle r="17" fill="#414464"/>
    <path d="M0-17A17 17 0 0 ${+(age < .5)} 0 17A${Math.max(.1, Math.abs(17 * phase))} 17 0 0 ${+((phase > 0) !== (age < .5))} 0-17Z" fill="#fff4d3"/>`;
  const cluster = (x, y, w, h, n) => repeat(n, (i) => {
    const dx = rnd(-w, w);
    return `<circle cx="${(x + dx).toFixed(1)}" cy="${(y - dx * .32 + rnd(-h, h)).toFixed(1)}" r="${i % 7 ? .45 : 1}" fill="#dce4ff" opacity="${rnd(.3, .9).toFixed(2)}"/>`;
  });
  return `<path fill="#0d142c" d="M0 0H800V280H0Z"/>
    <path fill="#1b2141" d="M265 74Q366 72 445 32T607 0C565 45 521 39 455 72Q395 102 265 118Z"/>
    <path fill="#28294f" d="M265 98Q330 75 376 72T485 35L536 22Q488 51 433 65T358 87Z"/>
    <path fill="#34335a" d="M307 88Q350 73 376 76L412 66L371 82Z M443 57L477 41L501 36Z"/>
    ${cluster(409, 59, 119, 18, 75) + cluster(682, 89, 67, 17, 27) + cluster(393, 192, 65, 13, 19)}
    ${repeat(64, (i) => `<circle cx="${rnd(282, 777).toFixed(1)}" cy="${rnd(22, 216).toFixed(1)}" r="${i % 5 ? .72 : 1.2}" fill="#fff4d3" class="mote" style="animation-delay:-${i % 9}s"/>`)}
    ${star(k, 592, 79, .85) + star(k, 724, 80, .65) + star(k, 353, 102, .55)}
    <g transform="translate(643 85) rotate(-23) scale(1 .47)">
      <path fill="#575280" d="M-29 6C-24-15 16-18 16-5C16 4-2 5-6 2C12 3 15-8 3-8Q-15-9-29 6M29-6C24 15-16 18-16 5C-16-4 2-5 6-2C-12-3-15 8-3 8Q15 9 29-6"/>
      <ellipse rx="8" ry="4" fill="#afa0cb"/>
    </g>
    <g transform="translate(330 24) rotate(16)"><g class="meteor" style="animation-delay:4s"><path d="M0 0h50" stroke="#fff" stroke-width="1.6"/></g></g>
    ${wrap(388, 66, moon)}`;
}

function continents(id) {
  return `<path id="${id}land" fill="#65ac89" d="
    M-141-114Q-113-128-92-121C-82-119-86-113-72-117S-57-113-60-109
    C-44-110-43-98-24-98Q-29-92-38-94C-47-96-42-86-54-84
    Q-62-82-60-76L-55-67Q-62-66-68-74C-75-80-86-71-81-65
    Q-74-53-61-53C-50-52-56-44-38-42L-31-32L-58-29
    Q-70-47-88-55C-103-63-108-80-104-83Q-100-89-112-93
    C-122-99-126-84-138-90Q-121-98-125-104Z
    M-41-122Q-30-136-8-127C-18-122-4-122-19-114Q-30-100-34-111Q-35-119-41-122Z
    M6-101C14-106 14-119 25-112Q19-106 23-103Q33-104 32-112
    C36-121 47-112 52-115S59-109 70-115Q78-119 85-112
    C95-107 109-116 115-102Q125-95 141-93Q135-84 123-90
    Q119-89 116-80C108-80 120-95 101-89Q90-84 101-77
    Q96-68 85-68C73-69 76-57 80-50Q72-50 65-63
    C55-71 52-53 46-48Q43-49 39-61Q36-70 24-72
    L31-64Q27-60 18-60L11-75Q-3-82-8-75Q-19-74-16-86
    Q-6-85-10-93Q2-99 9-92Q17-87 15-97Z
    M-21-71C-8-78-5-68 6-70Q13-70 17-55Q20-52 27-54
    C24-48 14-45 13-34L9-19H-10Q-7-43-16-43C-39-40-37-62-21-71Z
    M-22-99Q-17-113-16-99T-22-99Z M102-66Q109-71 109-76Q112-68 102-63Z
    M87-54Q97-53 97-48Q91-44 87-54Z M-72-62q8-2 13 3q-11 0-13-3Z M-56-58q4-2 6 1q-4 2-6-1Z"/>
    <path fill="#acc181" d="M-102-97Q-94-111-80-106C-71-103-66-107-56-98C-65-93-75-99-78-87Q-80-80-94-88Z
    M21-87C38-90 33-104 50-100S72-106 84-102Q80-91 63-92C47-93 47-75 21-87Z
    M-31-57Q-24-72-10-69C-5-67 6-69 12-55C6-58-1-46-11-53Q-15-57-31-57Z"/>
    <path fill="#d5f3ed" d="M-84-154H92Q76-128 56-135C44-136 49-125 27-132Q18-135 10-129
    C-2-127-2-141-23-134S-46-137-68-131Z M-37-122Q-27-132-12-126C-15-121-24-121-29-114Q-33-120-37-122Z
    M-4-124Q0-127 4-125Q0-119-4-124Z"/>`;
}

function cities(k, id) {
  // Coastal routes with denser settlements near harbours.
  const routes = [
    [[-103,-80],[-99,-70],[-90,-60]], [[-65,-76],[-59,-85],[-48,-89],[-44,-96]],
    [[-15,-81],[-6,-82],[-7,-91],[3,-93],[12,-88]], [[-20,-68],[-11,-70],[-3,-67]],
    [[15,-73],[20,-64]], [[42,-64],[46,-54],[52,-62]], [[68,-66],[74,-61]],
    [[83,-71],[92,-73],[97,-79]], [[105,-67],[108,-71]]
  ];
  const dots = [[], []];
  const point = (x, y, large) => dots[+large].push(`M${x.toFixed(2)} ${y.toFixed(2)}h.01`);
  routes.forEach((route, i) => {
    for (let j = 1; j < route.length; j++) {
      const [x, y] = route[j - 1], dx = route[j][0] - x, dy = route[j][1] - y;
      const length = Math.hypot(dx, dy);
      for (let d = 0; d < length; d += k.rnd(1.4, 3.4)) {
        point(x + dx*d/length + k.rnd(-.6,.6), y + dy*d/length + k.rnd(-.8,.8), k.rnd() < .24);
      }
    }
    if ([1,2,7].includes(i)) {
      const [x,y] = route[1];
      for (let n = 0; n < 14; n++) point(x + k.rnd(-4,4), y + k.rnd(-2,2), n < 2);
    }
  });
  return `<g clip-path="url(#${id}coasts)" stroke-linecap="round">
    <path stroke="#ffd477" stroke-width=".86" d="${dots[0].join("")}"/>
    <path stroke="#fff0ac" stroke-width="1.55" d="${dots[1].join("")}"/>
  </g>`;
}

function clouds() {
  return `<path d="M-122-74Q-94-103-57-98L-71-96Q-44-97-21-86Q-67-100-122-74Z
    M-93-81Q-68-96-41-87Q-66-91-93-81Z M-9-112Q19-129 65-120L43-119Q66-118 81-111Q34-122-9-112Z
    M-44-51C-9-52-2-85-26-80C-43-77-34-64-20-71C-28-65-40-67-39-73C-37-91 5-87-11-66Q-19-54-44-51Z
    M-52-65Q-51-79-34-83Q-51-73-43-67Q-36-61-20-67Q-42-55-52-65Z
    M40-53C78-52 85-96 124-74Q102-81 87-67L96-71Q66-48 40-53Z M64-58Q80-76 99-79Q83-73 64-58Z
    M-145-38Q-113-62-83-49Q-113-54-145-38Z"/>`;
}

function earth(k) {
  const id = k.id + "earth";
  const shade = {
    dawn: "M-48-151Q93-111 118 0H160V-160H-48Z",
    day: "M65-151Q113-113 113 0H160V-160H65Z",
    dusk: "M28-151Q85-117 67 0H-160V-160H28Z",
    night: "M-96-151Q-87-80-144 0H160V-160H-96Z",
  }[k.phase];
  const lights = k.dark ? cities(k, id) : "";
  // The map and the lights share the same 300-unit period.
  const turn = (name, slow = "") => `<g class="turn${slow}"><use href="#${id}${name}"/><use href="#${id}${name}" x="300"/></g>`;
  return k.wrap(630, 262, `<defs>
    <clipPath id="${id}"><circle r="150"/></clipPath>
    <clipPath id="${id}shade"><path d="${shade}"/></clipPath>
    <g id="${id}map">${continents(id)}</g><g id="${id}cloud">${clouds()}</g>
    <clipPath id="${id}coasts"><use href="#${id}land"/></clipPath>
    <g id="${id}ports">${lights}</g>
    </defs>
    <circle r="152" fill="#9ddcf6"/>
    <g clip-path="url(#${id})">
      <circle r="150" fill="#449bd2"/>
      ${turn("map")}<g fill="#f2fbff" opacity=".84">${turn("cloud", " slow")}</g>
      <path d="${shade}" fill="#08173b" opacity=".76"/>
      ${lights ? `<g clip-path="url(#${id}shade)" fill="#394965">${turn("ports") + turn("cloud", " slow")}</g>` : ""}
    </g>`);
}

function satellite(k) {
  const wing = `<rect width="23" height="11" rx="1" fill="#4977c8"/>
    <path stroke="#90b6ec" stroke-width=".6" d="M0 5.5H23M6 0V11M12 0V11M18 0V11"/>`;
  return k.wrap(466, 104, `<g class="float">
    <path d="M-15-1H15V1H-15Z M-6-5L-10-14H-9L-4-5Z" fill="#98aac7"/>
    ${k.wrap(-35,-5,wing) + k.wrap(12,-5,wing)}
    <path fill="#e7ebf4" d="M-8-6H8V6H-8Z"/>
    <path fill="#94a6c1" d="M3-6H8V6H-8V3H3Z"/>
    <circle cx="-3" cy="-1" r="2.4" fill="#34496e"/>
    <path d="M-16-10Q-4-7-5-19Z" fill="#dee7f6"/>
    <path d="M-10-14L-15-20M6-6V-14" stroke="#b6c5dc"/>
    <circle cx="6" cy="-14" r="1.6" fill="#ff805c" class="winlight"/>
  </g>`);
}

function hull(k) {
  const opening = "M322 14Q276 14 276 60V196Q276 224 304 224H750Q784 224 784 190V54Q784 14 744 14Z";
  const rivet = (x, y) => `<circle cx="${x}" cy="${y}" r="1.45" fill="#505d76"/>`;
  return `<path fill-rule="evenodd" d="M0 0H800V280H0Z${opening}" fill="#b4bece"/>
    <path d="M0 20H215L231 4H278M238 0V224M0 198H24L34 188M15 20V198M792 0V224M272 170H238" fill="none" stroke="#939fb3"/>
    <path d="M0 0H800V3H0Z M0 213H266L280 224H0Z" fill="#9ca8bb"/>
    <path d="${opening}" fill="none" stroke="#505b73" stroke-width="7"/>
    <path d="M326 20Q282 20 282 62V194Q282 218 306 218H748Q778 218 778 188V56Q778 20 742 20Z" fill="none" stroke="#97a7c1" stroke-width="1.5"/>
    ${k.repeat(10, i => rivet(310 + i * 49, 7)) + k.repeat(5, i => rivet(270, 55 + i * 34) + rivet(790, 55 + i * 34))}
    <path d="M520 14H532V224H520Z" fill="#93a1b8"/>
    <path d="M529 14H532V224H529Z M517 95H535V112H517Z M515 14H537V24H515Z M515 207H537V224H515Z" fill="#52617a"/>
    <rect x="519" y="96" width="14" height="13" rx="2" fill="#c3cddd"/>
    ${rivet(523,102) + rivet(529,102)}
    <path d="M247 11H263V19H247Z M247 147H263V155H247Z" fill="#68768c"/>
    <rect x="251" y="13" width="8" height="139" rx="4" fill="#8491a7"/>
    <rect x="251" y="13" width="5" height="137" rx="2" fill="#dee4ec"/>
    <path d="M249 100Q242 134 252 137Q264 140 259 100" fill="none" stroke="#756b72" stroke-width="4"/>
    <path d="M250 102Q245 132 253 136Q260 135 258 102" fill="none" stroke="#aa8d82" stroke-width="3"/>
    <rect x="247" y="97" width="15" height="8" rx="2" fill="#89767a"/>
    <rect x="249" y="98" width="10" height="6" rx="1" fill="#695f69" stroke="#c9c0b6" stroke-width="1.5"/>
    <path d="M253 98V104" stroke="#c9c0b6" stroke-width="1.5"/>
    <rect x="242" y="175" width="23" height="37" rx="4" fill="#909db2"/>
    <rect x="243" y="176" width="21" height="34" rx="3" fill="#c4ccda"/>
    <rect x="247" y="182" width="13" height="6" rx="2" fill="#66738a"/>
    <path d="M249 183H258V185H249Z" fill="#e0e6ef"/>
    <path d="M7 0V139Q7 157 16 161V206Q16 218 28 218H45" stroke="#77859d" stroke-width="5" fill="none"/>
    <path d="M7 0V139Q7 157 16 161V206Q16 218 28 218H45" stroke="#d4dcea" stroke-width="2" fill="none"/>
    <rect x="44" y="214" width="10" height="8" rx="2" fill="#57657d"/>
    <path d="M42 215H48V221H42Z" fill="#aab7c9"/>
    <path d="M43 215V221M46 215V221" stroke="#79879f"/>
    <rect x="168" y="195" width="60" height="17" rx="4" fill="#909eb5"/>
    ${k.repeat(3, i => `<rect x="173" y="${198 + i * 4}" width="50" height="2" rx="1" fill="#51617b"/>`)}`;
}

function star(k, x, y, size) {
  return k.wrap(x, y, '<path d="M0-6L1-1 5 0 1 1 0 6-1 1-5 0-1-1Z" fill="#fff1bf"/>', size);
}

function wallScreen(k) {
  const stars = [[45,54],[55,86],[74,68],[82,102],[101,55],[115,61],[152,49],[166,69],[198,55],[213,64],[213,92],[181,121],[202,139],[164,156],[136,169],[95,153],[74,168],[48,152],[41,116]];
  const moon = (degrees, art) => {
    const a = degrees * Math.PI / 180;
    return k.wrap(86 * Math.cos(a), 53 * Math.sin(a), art);
  };
  return `<g pointer-events="none">
    <rect x="24" y="31" width="206" height="157" rx="17" fill="#515b73"/>
    <path d="M24 167V48Q24 31 41 31H213Q226 31 229 44L216 40H42Q32 40 32 50V160Z" fill="#77849d"/>
    <rect x="31" y="38" width="192" height="143" rx="12" fill="#18243e"/>
    ${[[31,38],[223,38],[31,181],[223,181]].map(([x,y]) => k.wrap(x,y,'<circle r="2" fill="#384761"/><path d="M-1 1L1-1" stroke="#a6b2c4" stroke-width=".7"/>')).join("")}
    <g transform="translate(126 110) rotate(-8)">
      <ellipse rx="86" ry="53" stroke="#3c4e6b" fill="none" stroke-width=".65" stroke-dasharray="2 3"/>
      ${moon(229, '<circle r="4.5" fill="#8596b0"/><path d="M0-4.5A4.5 4.5 0 0 0 0 4.5A2 4.5 0 0 1 0-4.5Z" fill="#c6d1df"/>')}
      ${moon(60, '<circle r="2.6" fill="#bcb2a4"/>')}
    </g>
    <g opacity=".65">${stars.map(([x,y],i) => i % 4 ? `<circle cx="${x}" cy="${y}" r="${i % 3 ? .7 : 1.2}" fill="#cde5fa"/>` : star(k,x,y,.44)).join("")}</g>
    <g opacity=".85">${ringedPlanet(k)}</g>
    <path d="M42 166V171H66V166M48 168V171M54 167V171M60 168V171" fill="none" stroke="#7f91ac"/>
    ${k.repeat(3,i => `<circle cx="${198 + 6*i}" cy="170" r="1" fill="#6e99b5"/>`)}
    <rect x="37" y="196" width="107" height="15" rx="7" fill="#8694aa"/>
    ${[46,58,70,94,106,132].map((x,i) => `<circle cx="${x}" cy="203.5" r="3.7" fill="${i === 0 || i === 3 ? "#85f7e7" : "#455975"}"/>`).join("")}
  </g>`;
}

function consoleDeck(k) {
  return `<path fill="#39445b" d="M0 226H800V280H0Z"/><path fill="#dfe4ec" d="M0 224H800V231H0Z"/>
    <rect x="318" y="235" width="330" height="40" rx="9" fill="#26324a"/>
    ${[330,352,386,408].map((x,i) => k.wrap(x,242,`<rect width="16" height="26" rx="3" fill="#131e32"/>
      <rect x="2" y="${i % 2 ? 11 : 3}" width="12" height="12" rx="2" fill="${["#ff8a5c","#72c0e1","#ffd36e","#8ef0b0"][i]}"/>
      <path d="M4 ${i % 2 ? 13 : 5}h8" stroke="#ffffff" opacity=".6"/>`)).join("")}
    <path d="M375 242V268M432 242V268" stroke="#47526a"/>
    <rect x="442" y="252" width="59" height="6" rx="3" fill="#101b30"/>
    <path d="M445 255H478" stroke="#70cbdd" stroke-width="2"/>
    ${k.repeat(9,i => `<path d="M${444 + i*7} 248v-${i%4 ? 2 : 5}" stroke="#91a1b9"/>`)}
    <rect x="473" y="248" width="9" height="14" rx="2" fill="#d6dfea"/>
    <circle cx="532" cy="254" r="16" fill="#111d32" stroke="#b1bed2" stroke-width="2"/>
    ${k.repeat(11,i => `<path transform="rotate(${-125 + i*25} 532 254)" d="M532 241v3" stroke="${i > 8 ? "#f89265" : "#c6d7e8"}"/>`)}
    <path class="sweep" style="transform-origin:532px 254px" d="M532 254L539 246" stroke="#ffb45e" stroke-width="2" stroke-linecap="round"/>
    <circle cx="532" cy="254" r="2.5" fill="#bac5d9"/>
    <rect x="559" y="240" width="79" height="30" rx="4" fill="#0c1a2c"/>
    <path d="M569 242V268M579 242V268M589 242V268M599 242V268M609 242V268M619 242V268M629 242V268M561 248H636M561 255H636M561 262H636" stroke="#203c50"/>
    <path d="M563 255H575L581 249L587 264L593 244L599 255H610L613 251L617 255H634" fill="none" stroke="#6ff0c4" stroke-width="1.5" stroke-linejoin="round"/>
  `;
}

function floating(k) {
  const sprig = [
    [-5,-13,-61, .73], [-2,-19,-23, .94], [2,-20,15,1], [5,-14,55,.82]
  ].map(([x,y,a,size],i) => `<path d="M0-6Q${x} -11 ${x} ${y}" stroke="#519875" stroke-width="1.5" fill="none"/>
    <g transform="translate(${x} ${y}) rotate(${a}) scale(${size})">
      <path fill="${i % 2 ? "#74bd83" : "#4f9a68"}" d="M0 0C-7-1-6-14 0-18C6-14 7-1 0 0Z"/>
    </g>`).join("");
  const crumb = `<path fill="#e9ac63" d="M-4-1L-1-4L3-3L4 1L1 4L-3 3Z"/><path fill="#af7047" d="M-3 3L2 1L3-3L4 1L1 4Z"/><circle cx="-1" cy="-1" r=".85" fill="#91593d"/>`;
  return `<g transform="translate(330 153)"><g class="orbit-plant">
    ${sprig}
    <path fill="#e8ecf3" d="M-13-4H13L10 15H-10Z"/>
    <path fill="#97abc6" d="M-13-4H13L10 15H4L7 0H-12Z"/>
    <rect x="-15" y="-8" width="30" height="6" rx="1" fill="#ff9a62"/>
    <path d="M-8 5H0M-7 8H-2" stroke="#739e9f" stroke-width="1.5"/>
    </g></g>
    <g transform="translate(424 178) rotate(-18)"><g class="orbit-mail" style="animation-delay:-2.6s">
      <path fill="#f0e6cf" d="M-16-10H16V10H-16Z"/>
      <path fill="#d0b594" d="M-16-10L0 2L16-10V-7L0 5L-16-7Z"/>
      <path fill="#fff3d7" d="M-16-10H16L0 2Z"/>
      <circle cy="1" r="2.8" fill="#db7451"/>
    </g></g>
    <g transform="translate(382 140) rotate(-38)">
      <path fill="#85b3cf" d="M-13-2H10L15 0L10 2H-13Z"/>
      <path fill="#f6ae68" d="M-14-2H-6V2H-14Z M-13-4H-3V-3H-13Z"/>
    </g>
    ${[[462,162],[472,169],[457,176]].map(([x,y],i) => k.wrap(x,y,`<g class="ripple" style="animation-delay:-${i}s">${crumb}</g>`,1-i*.24)).join("")}`;
}

function ringedPlanet(k) {
  const disc = `${k.id}planet`;
  // Two ribbons split along the major axis.
  const half = (sweep) => `<path fill="#f9dc9d" d="M-81 0A81 16 0 0 ${sweep} 81 0H80A80 15 0 0 ${1 - sweep} -80 0Z
    M-79 0A79 14 0 0 ${sweep} 79 0H75A75 10 0 0 ${1 - sweep} -75 0Z"/>`;
  return `<g transform="translate(126 110) rotate(-20)">
    <defs><clipPath id="${disc}"><circle r="37"/></clipPath></defs>
    ${half(1)}
    <circle r="37" fill="#cb805a"/>
    <g clip-path="url(#${disc})">
      <circle cx="-3.5" cy="-10.9" r="29" fill="#eaae75"/>
      <path d="M-36-25Q0-15 36-25V-22Q0-11-36-22Z M-38-9Q0 1 38-9V-4Q0 6-38-4Z" fill="#f5c58a"/>
      <path d="M-34 20Q0 29 34 20V23Q0 33-34 23Z" fill="#df9664"/>
      <ellipse cx="-15" cy="5" rx="5" ry="2.2" fill="#cb805a"/>
      <path d="M-78 4A78 13 0 0 0 78 4" fill="none" stroke="#ad6047" stroke-width="3"/>
    </g>
    ${half(0)}
  </g>`;
}
