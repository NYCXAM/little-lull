export function rain(k) {
  const { path, line, repeat, rnd, rect, circle, oval, wrap } = k;
  // Outside: a street seen through wet glass
  const [top, low] = { dawn: ["#7f93a8", "#d8c3bb"], day: ["#8fa3ae", "#c7d2d2"], dusk: ["#4b4f73", "#c78a78"], night: ["#121b31", "#37475f"] }[k.phase];
  const on = Math.max(0.35, k.lamp);
  let a = `<rect width="800" height="280" fill="${k.grad([top, low], { lit: true })}"/>`;
  a += repeat(16, (i) => { const x = 250 + i * 36, h = rnd(50, 128); return rect(x, 206 - h, rnd(28, 46), h, i % 2 ? "#5e7082" : "#71828f", 'opacity=".55"'); });
  let flickers = 0;
  a += repeat(12, (i) => { const x = 262 + i * 47, h = rnd(40, 92), w = rnd(38, 54); return rect(x, 212 - h, w, h, i % 2 ? "#4a5a6a" : "#586875", 'opacity=".85"') + repeat(Math.floor(h / 15), (r) => repeat(3, (c) => (rnd() < 0.55 ? `<rect x="${(x + 6 + c * (w / 3.2)).toFixed(1)}" y="${(218 - h + r * 14).toFixed(1)}" width="7" height="8" rx="1" fill="#ffcf83" opacity="${(on * rnd(0.4, 0.9)).toFixed(2)}" ${rnd() < 0.12 && flickers++ < 14 ? 'class="winlight"' : ""}/>` : ""))); });
  a += path("M240 212H800V250H240Z", "#3f4b55") + repeat(9, (i) => k.glitter(290 + i * 60, 214, 9, ["#ffc56e", "#ff8f6b", "#8fd0ff"][i % 3], 7, 0.45 * on + 0.1));
  // Street lamps, a tram, umbrellas
  a += [340, 500, 690].map((x) => line(`M${x} 214V148q0 -9 11 -9`, "#2d3740", 2.4) + k.lit(x + 12, 142, 30, "#ffd58c", on * 0.8) + `<circle cx="${x + 12}" cy="142" r="3.400" fill="#ffe7b3"/>`).join("");
  a += `<g class="tram">${wrap(0, 214, rect(0, -31, 92, 25, "#b5493c", 'rx="6"') + rect(0, -14, 92, 4, "#e9dcc4") + repeat(5, (i) => `<rect x="${6 + i * 17}" y="-27" width="13" height="11" rx="2" fill="#ffe0a0" opacity="${0.55 + on * 0.45}"/>`) + circle(18, -4, 5, "#262d33") + circle(74, -4, 5, "#262d33") + line("M46 -31L38 -46H54Z", "#2d3740", 1.2))}</g>`;
  a += [[424, "#d9a441"], [448, "#5f8fc0"], [596, "#c9566a"], [742, "#6aa483"]].map(([x, c], i) => k.person(x, 224, 1.1, "#38444e") + wrap(x, 201, path("M-14 4Q-9 -9 0 -9T14 4Q7 1 0 2T-14 4Z", c), 1 + (i % 2) * 0.12)).join("");
  a += wetGlass(k, k.id);
  // Room: frame, curtain, sill
  const wood = "#5d4534", edge = "#7c5f48";
  a += rect(0, 0, 262, 280, "#3a332f") + rect(0, 0, 800, 9, wood) + rect(254, 0, 11, 226, wood) + rect(263, 0, 2, 222, edge) + rect(524, 0, 9, 222, wood) + rect(533, 0, 2, 222, edge) + rect(254, 88, 546, 6, wood) + rect(254, 94, 546, 1.500, edge);
  a += path("M170 0H262Q246 60 254 130T246 224H150Z", "#8d9a94") + repeat(4, (i) => line(`M${184 + i * 20} 0Q${170 + i * 20} 110 ${168 + i * 21} 222`, "#76837d", 2.4)) + path("M800 0H748Q768 60 760 120T772 224H800Z", "#8d9a94") + line("M778 0Q790 110 784 222", "#76837d", 2.4);
  a += rect(0, 220, 800, 60, "#6e523d") + rect(0, 220, 800, 5, "#a07d5e") + line("M0 250H800", "#5d4433", 1);
  a += lampsAndBooks(k);
  // On the sill: books, plant, mug, candle
  a += wrap(302, 222, rect(-34, -9, 68, 9, "#3f6474") + rect(-30, -18, 62, 9, "#b96a4b") + rect(-32, -26, 64, 8, "#d8c393") + rect(-34, -7, 68, 1.500, "#e8dcc4") + rect(-30, -16, 62, 1.500, "#f0e2c8"));
  a += wrap(536, 222, path("M-19 -27H19L14 2H-14Z", "#d8d2c4") + rect(-21, -31, 42, 6, "#ebe6da") + repeat(9, (i) => { const t = -66 + i * 16.500; return `<g transform="rotate(${t} 0 -28)">${path(`M0 -28Q-9 -50 0 ${-68 - (i % 3) * 10}Q9 -50 0 -28Z`, i % 2 ? "#4f7a5c" : "#6a9670")}${line(`M0 -30V${-60 - (i % 3) * 9}`, "#8fb58c", 0.8)}</g>`; }));
  a += (k.dark ? k.lit(444, 196, 74, "#ffb45e", 0.55 * on) : "") + wrap(444, 222, rect(-9, -19, 18, 19, "#efe6d2", 'rx="2"') + line("M0 -19V-23", "#3a332f", 1.2) + `<g class="flame"><path d="M0 -36Q-5 -27 0 -23Q5 -27 0 -36Z" fill="#ffd27a"/></g>`);
  a += wrap(612, 222, circle(20, -13, 8, "none", `stroke="${k.tone("#d9e0dd")}" stroke-width="4"`) + path("M-16 -28H18Q18 0 8 0H-6Q-16 0 -16 -28Z", "#d9e0dd") + oval(1, -28, 17, 4, "#c2cbc7") + oval(1, -27.500, 14, 2.800, "#6b4630") + path("M-10 -16q5 -6 10 0q5 6 10 0", "none", `stroke="${k.tone("#6f8f9a")}" stroke-width="2"`) + `<g class="puffs"><path class="steam" d="M-4 -33q-6 -7 0 -14t0 -12M7 -33q-5 -6 0 -12" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity=".7"/></g>`);
  return a;
}

function lampsAndBooks(k) {
  const glow = (r) => [1, .66, .33].map((s, i) =>
    `<circle cy="5" r="${r*s}" fill="#ffab57" opacity="${[.05,.09,.15][i]}"/>`).join("");
  const books = k.repeat(5, i => k.wrap(34 + i * 23, 0,
    `<rect y="${181 + i%3*12}" width="22" height="${99 - i%3*12}" rx="3" fill="${['#65362b','#3c5550','#98604a','#624638','#3c4948'][i]}"/>
    <path d="M3 231h16M3 237h16M3 268h16" stroke="#dec188" stroke-width="1.5" stroke-linecap="round"/>`));
  return '<path d="M42 0V64M150 0V95" stroke="#b09a79" stroke-width="2"/>' +
    k.wrap(42, 68, '<path d="M-24 0Q0-32 24 0Z" fill="#d49457"/><circle cy="5" r="9" fill="#fff0bd"/>' + glow(52)) +
    k.wrap(150, 96, '<circle cy="5" r="11" fill="#ffe4a5"/>' + glow(50), .76) + k.wrap(5, 38, books, .65);
}

// Each outline runs clockwise. Its lower arc carries the reflected sky.
const lenses = [
  ["M-2 .2C-2-2.6 1.7-2.7", "2 -.1", "C2.2 2.3-1.9 2.7-2 .2", -.7,-1],
  ["M-2.5 0C-2.2-2 1.9-2.4", "2.5 -.3", "C3 1.9-2.7 2.4-2.5 0", -.9,-.9],
  ["M-1.9 .3C-1.8-1.1-.4-3.6 .5-3Q1.4-2.7", "1.9 .1", "C2.4 2.9-2.1 3.2-1.9 .3", -.4,-1.6],
  ["M-2.3 .4C-2.6-2.5-.7-1.5 .3-2S2.7-1.7", "2.4 .3", "C2.1 2.6-2.1 2.3-2.3 .4", -1.2,-.8],
  ["M-1.7 .5C-1.9-1-.9-2-.6-3.7Q0-5 1-2.4L", "1.8 .2", "C2.4 3-1.5 3.4-1.7 .5", -.6,-1.4],
  ["M-2.6 .2C-2.4-1.3-1.7-2.4-.3-2Q2-1.8", "2.2 .2", "C2.5 2.1-.9 2.1-2 1.3Q-2.7 .9-2.6 .2", -1,-1.1],
  ["M-2 .2Q-2.2-1.9-.9-2.2C.6-2.5 1.9-1.1", "2 .1", "C2.3 2.5-1.8 2.8-2 .2", -.8,-1.4],
];

const f = x => +x.toFixed(1);
function lensDefs(id) {
  const glass = (name, light) => `<linearGradient id="${id}${name}" x2="0" y2="1">
    <stop stop-color="#0b182b" stop-opacity=".87"/><stop offset=".39" stop-color="#27394c" stop-opacity=".44"/>
    <stop offset=".59" stop-color="${light}" stop-opacity=".22"/><stop offset=".86" stop-color="${light}"/>
    <stop offset="1" stop-color="#7394ab" stop-opacity=".6"/></linearGradient>`;
  return glass("cool", "#e2f6ff") + glass("warm", "#ffde93") +
    lenses.map(([top, join, base, x, y], i) => `<g id="${id}lens${i}">
      <path d="${top} ${join}${base}Z" fill="url(#${id}${i === 6 ? "warm" : "cool"})" />
      <path d="M${join}${base}" fill="none" stroke="#152136" stroke-width=".29" opacity=".8"/>
      <path d="M${join}${base}" fill="none" stroke="#f4fcff" stroke-width=".16" transform="translate(0 -.18) scale(.94 .94)" opacity=".85"/>
      <ellipse cx="${x}" cy="${y}" rx=".41" ry=".29" transform="rotate(-32 ${x} ${y})" fill="#fff"/>
    </g>`).join("");
}

function lens(id, i, x, y, scale, angle, opacity) {
  return `<use href="#${id}lens${i}" transform="translate(${f(x)} ${f(y)}) rotate(${Math.round(angle)}) scale(${scale.toFixed(2)})" opacity="${opacity.toFixed(2)}"/>`;
}

// Each run stays in a single pane. A zero duration leaves a resting head.
const tracks = [
  [291, 9, 88, 11], [384, 27, 88, 7.4], [466, 14, 61, 0],
  [564, 32, 88, 9], [706, 9, 74, 0],
  [324, 96, 185, 0], [418, 111, 220, 12], [506, 95.5, 220, 8.2],
  [598, 128, 193, 0], [671, 102, 220, 15], [746, 95.5, 220, 10.4]
];
const widgetTracks = [
  [96,30,73,9], [142,42,67,0], [212,35,73,12],
  [116,79,210,14], [174,95,174,0], [237,79,210,8]
];
const lamps = [352, 512, 702];

function beads(k, id, small) {
  const { rnd } = k;
  const dust = ["", ""];
  const used = [];
  let drops = "";
  const onTrack = (x,y,r) => (small ? widgetTracks : tracks).some(([a,b,c]) => y >= b && y <= c && Math.abs(x-a) < 1.8+r);
  // Keep the original clear lanes so the seeded clusters stay in place.
  const lanes = [296, 365, 399, 487, 558, 639, 672, 734];
  const add = (x,y,r) => {
    if (!small && lanes.some(t => Math.abs(x-t) < 2.7+r)) return;
    if (r < .7) {
      if (onTrack(x,y,r)) return;
      dust[+(r > .43)] += `M${f(x)} ${f(y)}h.01`;
      return;
    }
    if (used.some(([a,b,s]) => Math.hypot(a-x,b-y) < r+s+.6)) return;
    used.push([x,y,r]);
    const warm = !small && lamps.some(t => Math.hypot(t-x,142-y) < 28);
    const i = warm ? 6 : Math.floor(rnd(0,6));
    const drop = lens(id, i, x,y,r/2,rnd(-23,23),rnd(.52,.77) + .07*r);
    if (!onTrack(x,y,r)) drops += drop;
  };
  const point = () => small ? [rnd(60,260), rnd(32,208)] : [rnd(265,784), rnd(9,219)];
  for (let i = 0; i < (small ? 19 : 48); i++) {
    const [x,y] = point(), w = rnd(9,36), h = rnd(7,23);
    add(x,y, i%5 ? rnd(.9,1.7) : rnd(2.05,2.8));
    for (let n = 0; n < (small ? 11 : 18); n++) {
      add(x+w*(rnd()-rnd()), y+h*(rnd()-rnd()), n%6 ? rnd(.22,.64) : rnd(.72,1.28));
    }
  }
  for (let i = 0; i < (small ? 64 : 240); i++) add(...point(), i%5 ? rnd(.25,.64) : rnd(.8,1.75));
  if (!small) {
    const heavy = [[278,55],[338,29],[405,72],[453,43],[514,58],[581,61],
      [664,36],[718,77],[316,150],[393,129],[573,117],[653,164],[731,138]];
    for (const [x,y] of heavy) {
      const r = rnd(1.5,2);
      for (let j=0; j<16; j++) {
        const a = x + j*.65*Math.cos(j*2.4), b = y + j*.65*Math.sin(j*2.4);
        if (onTrack(a,b,r) || used.some(([u,v,s]) => Math.hypot(a-u,b-v) < r+s+1)) continue;
        drops += lens(id,Math.floor(rnd(0,6)),a,b,r/2,rnd(-19,19),.91);
        break;
      }
    }
    let veil = "";
    const spray = (x,y,w,h,n) => {
      for (let j=0; j<n; j++) {
        const a = f(x+w*(rnd()-rnd())), b = f(y+h*(rnd()-rnd()));
        if (!onTrack(a,b,.3)) veil += `M${a} ${b}h.01`;
      }
    };
    used.forEach(([x,y],i) => { if (i%8 === 0) spray(x,y,28,16,14); });
    for (const [x,y] of [[553,43],[616,75],[738,52],[604,145],[710,190],[754,126]])
      spray(x,y,34,24,39);
    for (const y of [88,220]) for (const x of [278,511,547,761]) spray(x,y-8,23,12,15);
    drops += `<path id="${id}veil" d="${veil}" fill="none" stroke-linecap="round" stroke-width=".54"/>
      <use href="#${id}veil" stroke="#122940" opacity=".48"/>
      <use href="#${id}veil" stroke="#effbff" opacity=".69" y=".25"/>`;
  }
  return dust.map((d,i) => `<path id="${id}fine${i}" d="${d}" stroke-linecap="round" stroke-width="${i ? 1.1 : .68}" fill="none"/>
    <use href="#${id}fine${i}" stroke="#081c32" opacity=".56"/>
    <use href="#${id}fine${i}" stroke="#ecfaff" opacity=".73" y="${i ? .53 : .36}"/>`).join("") + drops;
}

// Smooth cubic sides share vertical tangents at changes of width.
function ribbon(nodes) {
  const side = (points, sign) => {
    let d = "", prev;
    for (const [cx,y,r] of points) {
      const x = f(cx + sign*r);
      if (!prev) d += `${x} ${y}`;
      else {
        const dy = (y-prev[1])*.42;
        d += `C${prev[0]} ${f(prev[1]+dy)} ${x} ${f(y-dy)} ${x} ${y}`;
      }
      prev = [x,y];
    }
    return d;
  };
  const edge = side(nodes, 1);
  return [`M${edge}L${side([...nodes].reverse(), -1)}Z`, `M${edge}`];
}

function runners(k, id, runs, small) {
  const { rnd } = k;
  let wiped = "", art = "";
  const streak = points => {
    const [body, edge] = ribbon(points);
    wiped += body;
    art += `<path d="${body}" fill="#0c243c" opacity=".105"/>
      <path d="${edge}" fill="none" stroke="#e8f8ff" stroke-width=".42" stroke-dasharray="3 6 9 14 1 4" opacity=".23"/>`;
  };
  runs.forEach(([x,y,end,seconds],i) => {
    const h = end-y, scale = small ? .68 : 1;
    const nodes = Array.from({length: 7}, (_,j) => [
      x + (j && j < 6 ? f(rnd(-1.35,1.35)) : 0),
      f(y+h*j/6), j === 0 ? .35 : j === 6 ? .85 : rnd(.3,1.1)
    ]);
    if (!small && i === 6) {
      const [a,b] = nodes[3];
      streak([[x+9,125,.3],[x+7,146,.84],[a,b,.32]]);
      art += lens(id,2,x+9,125,.63,8,.7);
    }
    if (i%3 === 0 || i%3 === 2) {
      const gap = i%2 ? 2 : 3;
      const [a,b] = nodes[gap], [c,d] = nodes[gap+1];
      nodes[gap][2] = nodes[gap+1][2] = .3;
      streak(nodes.slice(0,gap+1));
      streak(nodes.slice(gap+1));
      for (const t of [.08,.31,.66,.85]) {
        art += lens(id,0,a+(c-a)*t,b+(d-b)*t,rnd(.18,.41),0,.56);
      }
    } else streak(nodes);
    if (y !== 9 && y !== 95.5 && y !== 30 && y !== 79)
      art += lens(id,3,x,y,.62*scale,8,.7);
    if (!seconds) {
      art += lens(id,4,x,end,1.16*scale,-4,.94);
      return;
    }
    // Compress the travel distance, then restore the shape of the drop.
    const sy = h/224;
    art += `<clipPath id="${id}run${i}"><rect x="${x-5}" y="${y}" width="10" height="${h}"/></clipPath><g clip-path="url(#${id}run${i})"><g transform="translate(${x} ${y}) scale(1 ${sy})">
      <g class="trickle" style="animation-duration:${seconds}s;animation-delay:-${f(seconds*rnd(.16,.94))}s">
        <g transform="scale(${scale} ${scale/sy})">
          <path d="M0-15Q-.45-8-1-2H1Q.2-7 0-15" fill="url(#${id}tail)"/>
          <use href="#${id}lens4"/>
        </g>
      </g>
    </g></g>`;
  });
  return { art, wiped };
}

function rails(k, id, panes) {
  return panes.map(([x,y,w,h]) => {
    const film = k.grad([["#293d53",.41],["#def5ff",.48]], {lit:true});
    let water = "", a = 0;
    while (a < w-14) {
      const l = f(k.rnd(6,14)), r = k.rnd();
      if (r < .12 && a > 2) water += lens(id,1,a,-1,.44+r*4,0,.68);
      if (r > .92) water += lens(id,2,a,1-h,.66,180,.64);
      a += l;
    }
    return k.wrap(x,y+h,k.rect(0,-1.4,w,1.4,film) + water);
  }).join("");
}

function mist(k, id, panes, wiped) {
  const corners = panes.map(([x,y,w,h]) => [1,-1].map(sign => {
    const sx = f(k.rnd(.6,1))*sign, sy = f(k.rnd(.54,1));
    return k.wrap(sign > 0 ? x : x+w, y+h,
      `<path d="M0 0V-22Q5-21 6-15T14-11Q18-14 23-8T33-6Q40-5 45 0Z" fill="url(#${id}mist)"/>`,[sx,sy]);
  }).join("")).join("");
  return `<defs><clipPath id="${id}clear"><path clip-rule="evenodd" d="M265 9H800V220H265Z${wiped}"/></clipPath></defs>
    <g clip-path="url(#${id}clear)">${corners}</g>`;
}

function wetGlass(k, id, small = false) {
  const panes = small ? [[56,30,101,43],[163,30,101,43],[56,79,101,131],[163,79,101,131]]
    : [[265,9,259,79],[535,9,265,79],[265,95.5,259,124.5],[535,95.5,265,124.5]];
  const clip = panes.map(([x,y,w,h]) => `M${x} ${y}h${w}v${h}h-${w}Z`).join("");
  const runs = small ? widgetTracks : tracks;
  const outside = small ? "" : rainfall(k,id) + ledge(k) + rails(k,id,panes);
  const beadsOnGlass = beads(k,id,small);
  const { art, wiped } = runners(k,id,runs,small);
  return `<defs>${lensDefs(id)}
    <clipPath id="${id}panes"><path d="${clip}"/></clipPath>
    <linearGradient id="${id}tail" x2="0" y2="1"><stop stop-color="#bccfdf" stop-opacity="0"/><stop offset="1" stop-color="#dbf5ff" stop-opacity=".69"/></linearGradient>
    <radialGradient id="${id}mist" cx="0" cy="1" r="1"><stop stop-color="#ddf1ff" stop-opacity="${k.phase === "night" ? .105 : .16}"/><stop offset="1" stop-color="#dcf1ff" stop-opacity="0"/></radialGradient>
    </defs><g clip-path="url(#${id}panes)">
    ${outside}${small ? "" : mist(k,id,panes,wiped)}
    ${beadsOnGlass}
    ${art}
    </g>`;
}

function rainfall(k, id) {
  const { rnd, repeat } = k;
  // Keep the longest tails above the visible area when the tile wraps.
  const layer = (name, count, min, max, width, opacity, seconds) => {
    const tile = id + name;
    const near = name === "near";
    const d = repeat(count, i => {
      const l = f(rnd(min,max)), x = f(rnd(265,805)), y = f(rnd(-45,235));
      // Thin the foreground without moving the seeded beads.
      if (near && i%2) return "";
      const dx = f(-l*.22);
      return near ? `M${x} ${y}q${f(dx/2-.94)} ${l/2} ${dx} ${l}q${f(-dx/2+.94)} -${l/2} ${-dx} -${l}Z`
        : `M${x} ${y}l${dx} ${l}`;
    });
    return `<defs><path id="${tile}" d="${d}" ${near ? 'fill="currentColor" stroke="none"' : ""}/></defs>
      <g class="rainfall" style="animation-duration:${seconds}s" stroke-width="${width}" opacity="${opacity}">
        <use href="#${tile}" y="-280"/><use href="#${tile}"/>
      </g>`;
  };
  return `<defs><g id="${id}fall" fill="none" stroke-linecap="round">
    ${layer("far",358,2,7,.39,.29,2.1)}
    ${layer("middle",148,6,16,.67,.43,1.24)}
    ${layer("near",44,26,44,1,.18,.82)}
    </g><clipPath id="${id}cones"><path d="${lamps.map(x => `M${x-5} 140h10l25 65h-60Z`).join("")}"/></clipPath></defs>
    <use href="#${id}fall" color="#def1ff" stroke="#def1ff"/>
    <use href="#${id}fall" color="#fff1bc" stroke="#fff1bc" clip-path="url(#${id}cones)" opacity="${k.lamp}"/>`;
}

function ledge(k) {
  const splashes = k.repeat(18, i => k.wrap(k.rnd(270,763), k.rnd(216,219),
    `<path d="M-2.6 0a2.6 .42 0 1 0 5.2 0a2.6 .42 0 1 0-5.2 0M-.65-.25l-.8-1.15M.5-.25l.9-1.45${i%3 ? "" : "M0-.5v-1.6"}"
      stroke="#e4f5ff" stroke-linecap="round" stroke-width=".36" fill="none" opacity=".46"/>`, f(k.rnd(.45,1.1))));
  return k.rect(265,215,535,5,"#596b79") + k.line("M265 215H800","#abbfc8",.7) + splashes;
}

export function widgetGlass(k, id) {
  // Follow the inside edges of the translucent curtains.
  return `<defs><clipPath id="${id}cloth"><path d="M86 16H234Q242 90 260 128Q272 152 278 158V210H42V158Q48 152 60 128Q78 90 86 16Z"/></clipPath></defs>
    <g clip-path="url(#${id}cloth)">${wetGlass(k, id, true)}</g>`;
}
