export function rain(k) {
  const { rect } = k;
  const [top, low] = { dawn: ["#7f93a8", "#d8c3bb"], day: ["#8fa3ae", "#c7d2d2"], dusk: ["#4b4f73", "#c78a78"], night: ["#121b31", "#37475f"] }[k.phase];
  let a = rect(0,0,800,220,k.grad([top, low], { lit: true }));
  a += skyline(k) + houses(k) + pavement(k) + tram(k) + streetLights(k) + walkers(k);
  a += wetGlass(k, k.id);
  a += lampsAndBooks(k) + frame(k) + curtains(k) + sill(k);
  return a;
}

function lampsAndBooks(k) {
  const {rect:r,line:l,path:p,oval:o,wrap:w} = k;
  const wall = r(0,0,262,220,k.grad(["#352e2e","#433832","#322b27"]))+
    l("M11 0V220M15 0V220M121 0V220","#140f14",1,dim(.2));
  const shade = silk(k,"#643a30","#a96338","#c88a52","#955431","#512e28");
  const socket = silk(k,"#4f352c","#c09460","#725038","#392721");
  const pendant = (x,y,s) => k.lit(x,y,72*s,"#ffaf56",.13)+
    l(`M${x} 0V${y-16*s}`,"rgb(157,117,80)",1.5)+w(x,y,
      r(-4,-23,8,10,socket,'rx="2"')+
      p("M-24 0Q-21-3-18-9C-12-21 12-21 18-9Q21-3 24 0Z",shade)+
      l("M-19-5Q-13-16-6-16M-5-20H5","rgb(244,189,128)",.9,dim(.55))+
      o(0,0,24,4.4,wash(k,"#753c26","#f4af5e","#e59f52"))+
      r(-4,-3,8,6,socket)+k.lit(0,4,25,"#ffae56",.34)+
      o(0,5,7,7.6,wash(k,"#ffce7d","#ffedb4"))+
      p("M-24 0Q0-6 24 0Q0-9-24 0","#613728"),s);
  const books = [[23,15,64,"#883f2f"],[39,13,57,"#40685e"],[53,15,50,"#a46243"],
    [69,12,68,"#665041"],[82,17,59,"#485a57"]].map(([x,b,h,color],i)=>{
    const spine = k.grad(["#271e20",color,k.mix(color,"#ffdc9f",.15),color,"#292120"],{across:true});
    const band = i%2 ? 15 : 9;
    return w(x,219.7,`<g transform="rotate(${i===4?12:0})">`+
      r(0,-h,b,h,spine,'rx="2"')+
      l(`M2 ${2-h}q${b/2-2}-1 ${b-4} 0M2-3h${b-4}`,"#daac74",.8,dim(.68))+
      p(`M1 ${band-h}h${b-2}v1H1Zm0 3h${b-2}v.6H1ZM1-9h${b-2}v1H1Z`,socket)+
      r(2,band-h+7,b-4,10,"#251a1b",dim(.32))+"</g>");
  }).join("");
  return wall+pendant(42,68,1)+pendant(143,93,.69)+books;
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

// Include the drop radius in the clearance around the sill objects.
function nearSill(x,y,r) {
  const gap = 4+1.5*r;
  return [[268,196,338],[427,214,461],[435,198,453],[440,185,448],
    [514,188,558],[596,189,630],[629,195,643]].some(([left,top,right]) =>
    Math.hypot(Math.max(left-x,0,x-right),Math.max(top-y,0)) <= gap);
}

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
      if (onTrack(x,y,r) || (!small && nearSill(x,y,r))) return;
      dust[+(r > .43)] += `M${f(x)} ${f(y)}h.01`;
      return;
    }
    if (used.some(([a,b,s]) => Math.hypot(a-x,b-y) < r+s+.6)) return;
    used.push([x,y,r]);
    const warm = !small && lamps.some(t => Math.hypot(t-x,142-y) < 28);
    const i = warm ? 6 : Math.floor(rnd(0,6));
    const drop = lens(id, i, x,y,r/2,rnd(-23,23),rnd(.52,.77) + .07*r);
    if (!onTrack(x,y,r) && (small || !nearSill(x,y,r))) drops += drop;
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
        if (!onTrack(a,b,.3) && !nearSill(a,b,.3)) veil += `M${a} ${b}h.01`;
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
    if (!small && x===598) end = 180;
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
    // Follow the centre cubic between the ribbon edges.
    const [, path] = ribbon(nodes.map(([a,b]) => [f(a-x),f(b-y),0]));
    const rhythm = i%2 === 0 ? "rainLinger" : i%3 === 0 ? "rainTwice" : "rainRun";
    const stop = rhythm === "rainLinger" ? 3 : 2;
    const [bx,by] = nodes[stop];
    art += lens(id,0,bx,by,.38*scale,0,.56);
    if (rhythm === "rainTwice") art += lens(id,0,nodes[4][0],nodes[4][1],.38*scale,0,.56);
    art += `<clipPath id="${id}run${i}"><rect x="${x-5}" y="${y}" width="10" height="${h}"/></clipPath>
      <g clip-path="url(#${id}run${i})"><g transform="translate(${x} ${y})">
        <g class="rain-runner" style="offset-path:path('${path}');animation-name:${rhythm};animation-duration:${seconds}s;animation-delay:-${f(seconds*rnd(.16,.94))}s">
          <g transform="scale(${scale})">
            <path d="M0-15Q-.4-8-1-2H1Q.2-7 0-15" fill="url(#${id}tail)"/>
            <use href="#${id}lens4" fill-opacity="1"/>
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
      if (r < .12 && a > 2 && !nearSill(x+a,y+h-1,1)) water += lens(id,1,a,-1,.44+r*4,0,.68);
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
  let cool = "", warm = "", tiles = "";
  const layer = (name, count, min, max, width, opacity, seconds, rows) => {
    const tile = id + name, height = rows*280, drift = f(height*.22);
    // Preserve the first row's random draws for the seeded glass.
    let seed = count;
    const extra = () => (seed = seed*16807 % 2147483647)/2147483647;
    // Cover the extra width swept out by the slant.
    const perRow = Math.round(count*582/540);
    const d = k.repeat(perRow*rows, i => {
      const rnd = i < count ? k.rnd : extra;
      const length = f(min+(max-min)*rnd()), x = f(266+582*rnd());
      const y = f(280*Math.floor(i/perRow)-45+280*rnd());
      if (name !== "near") return `M${x} ${y}v${length}`;
      if (i%2) return "";
      const half = f(length/2);
      return `M${x} ${y}q-.9 ${half} 0 ${length}q.9 -${half} 0 -${length}Z`;
    });
    // Shear all strokes together to keep the exact slope.
    tiles += `<path id="${tile}" d="${d}" transform="matrix(1 0 -.22 1 0 0)" ${name==="near" ? 'fill="currentColor" stroke="none"' : ""}/>`;
    const group = `<g class="rainfall" style="--rain-x:-${drift}px;--rain-y:${height}px;animation-duration:${seconds*rows}s" stroke-width="${width}" opacity="${opacity}">
      <use href="#${tile}" x="${drift}" y="-${height}"/><use href="#${tile}"/>
    </g>`;
    cool += group;
    if (name !== "far") warm += group;
  };
  layer("far",358,2,7,.39,.29,2.1,2);
  layer("middle",148,6,16,.67,.43,1.24,3);
  layer("near",44,26,44,1,.18,.82,4);
  return `<defs>${tiles}<clipPath id="${id}cones"><path d="${lamps.map(x => `M${x-5} 140h10l25 65h-60Z`).join("")}"/></clipPath></defs>
    <g fill="none" stroke-linecap="round">
      <g color="#def1ff" stroke="#def1ff">${cool}</g>
      <g color="#fff1bc" stroke="#fff1bc" clip-path="url(#${id}cones)" opacity="${k.lamp}">${warm}</g>
    </g>`;
}

function ledge(k) {
  const groups = ["","",""];
  for (let i=0; i<18; i++) {
    const h = f(1.1 + (i*7%13)/10);
    groups[i%3] += k.wrap(f(k.rnd(270,763)), f(k.rnd(216,219)),
      `<path d="M0 0Q-1.6-.8-2.9 0M0 0Q1.6-.8 2.9 0M0 0L-1.6-${h}M0 0L1.5-${f(2.7-h*.6)}${i%4 ? "" : `M0 0V-${f(h+.4)}`}"/>`,
      f(k.rnd(.45,1.1)));
  }
  const splashes = groups.map((drops,i) =>
    `<g class="rain-splash" style="animation-name:rainSplash${i};animation-duration:${[1.3,1.7,2.3][i]}s;animation-delay:-${[.1,.7,1.5][i]}s" stroke="#e4f5ff" stroke-linecap="round" stroke-width=".4" stroke-dasharray="1.4 6" fill="none">${drops}</g>`
  ).join("");
  return k.rect(265,215,535,5,"#596b79") + k.line("M265 215H800","#abbfc8",.7) + splashes;
}

export function widgetGlass(k, id) {
  // Follow the inside edges of the translucent curtains.
  return `<defs><clipPath id="${id}cloth"><path d="M86 16H234Q242 90 260 128Q272 152 278 158V210H42V158Q48 152 60 128Q78 90 86 16Z"/></clipPath></defs>
    <g clip-path="url(#${id}cloth)">${wetGlass(k, id, true)}</g>`;
}

const dim = a => `opacity="${a}"`;
const wash = (k, ...colors) => k.grad(colors, { lit: true });
const silk = (k, ...colors) => k.grad(colors, { lit: true, across: true });

function skyline(k) {
  const { rnd, repeat, path:p, line:l, rect:r, wrap:w } = k;
  const blue = k.dark ? "#526887" : "#647f95";
  const far = repeat(16,i => {
    const y = f(154-rnd(50,128)*.7), width = f(rnd(28,46));
    return w(250+i*36,y, p(`M0 110V0H5V-7H8V0H${width}V110Z`,blue));
  });
  const towers = p("M305 130V60H310L316 49L319 28L322 49L328 60H332V130ZM479 128V68H485V50H487V68H496V128ZM631 135V83Q630 63 645 58V50H648V58Q663 63 662 83V135Z",blue);
  const middle = repeat(12,i => {
    const h = rnd(40,92), width = f(rnd(38,54)), y = i===5 ? 112 : f(169-h*.85);
    let lights = ["","",""], dark = "", blinds = "";
    const [left,b,height] = [
      [[5,12,28],4,10], [[6,22,29],5,8], [[4,11,25],4,11], [[6,16,30],6,9]
    ][i%4];
    // Group distant windows by the light in the room.
    for (let row=0; row<Math.floor(h/15); row++) for (let col=0; col<3; col++) {
      const a = left[col], top = 6+row*14;
      const gap = b===6 && col===1 && row%2;
      const d = gap ? "" : "M"+a+" "+top+"h"+b+"v"+height+"h-"+b+"Z";
      if (d && (row*3+col+i)%7===2) blinds += "M"+a+" "+top+"h"+b+"v4h-"+b+"Z";
      if (rnd()<.55) {
        const level = Math.floor(rnd(0,3));
        lights[rnd()<.12 ? 2 : level] += d;
      } else dark += d;
    }
    const roof = [
      "M-2 0L20-22L42 0ZM28-10V-20H32V-7Z",
      "M-2 0L4-17H35L42 0ZM9-15V-24H13V-15Z",
      "M-1 0V-4H42V0ZM4-4V-12H18V-4Z",
      "M-2 0L8-11H34L43 0ZM22-8V-19H27V-8Z"
    ][i===5 ? 2 : i%4];
    return w(253+i*45,y,r(0,0,width,104,"#667689") + p(roof,"#394c62") +
      l("M0 1H40M2 3H38","#aabaca",.7) + p(dark,"#394958") +
      lights.map((d,j) => `<path d="${d}" fill="#ffd798" opacity="${(.14+j*.19)*(.42+k.lamp)}"/>`).join("") +
      p(blinds,"#455468",dim(.8))+
      (i%3===1 ? l("M24-16V-35M17-31H31M21-27H29M17-33V-29","#38485d",.85) : ""));
  });
  return `<g opacity=".38">${far+towers}</g><g opacity=".74">${middle}</g>` +
    w(491,64,p("M-10 0H10V18H-10Z","#67595a")+p("M-13 0L0-7L13 0Z","#35485a")+
      l("M-10 4H10M-10 15H10M-8 18L-11 48M8 18L11 48M-8 20L10 36M8 20L-10 36","#334359",1.4)) +
    r(250,49,550,144,wash(k,[blue,0],[blue,.19],[k.dark?"#8796b4":"#d9e9e8",.47]));
}

function houses(k) {
  const { path:p, line:l, wrap:w, rect:r, repeat } = k;
  const trim = "#a4a1a0", ink = "#29394b";
  const balcony = length => l(`M0 0h${length}M0 6h${length}`,ink,1.3) +
    l(repeat(Math.floor(length/3),j=>`M${j*3+1} 0v6`),ink,.66);
  const facade = (x,y,width,color,roof,windows) => {
    const glass = ["","","",""];
    let frames="", ledges="", curtains="";
    for (const [a,b,u,v,t,arch] of windows) {
      glass[t] += `M${a} ${b+v}v-${v}${arch ? `q${u/2} -7 ${u} 0` : `h${u}`}v${v}Z`;
      frames += `M${a+u/2} ${b}v${v}M${a} ${b+3}h${u}`;
      ledges += `M${a-1} ${b+v+.6}h${u+2}`;
      if (t===2) curtains += `M${a} ${b}q5 4 1 ${v}h-1ZM${a+u} ${b}q-5 6-1 ${v}h1Z`;
    }
    return w(x,y,r(0,0,width,192-y,color)+p(roof,"#354256")+
      r(0,0,5,190-y,ink,dim(.26))+r(-2,-2,width+4,4,trim)+r(0,2,width,2,ink,dim(.55))+
      glass.map((d,i)=>d ? `<path d="${d}" fill="${i ? ["","#e9b782","#ffcc87","#fff0bd"][i] : k.tone(ink)}" opacity="${i ? f(.21 + k.lamp*(.21+i*.18)) : .85}"/>` : "").join("") +
      p(curtains,"#985754",dim(.73))+l(frames,ink,.7)+l(ledges,trim,1.3)+
      l(`M${width-4} 3v${180-y}l-2 3`,ink,2.2)+l(`M${width-4.6} 4v${180-y}`,trim,.6));
  };
  return facade(258,119,78,"#827881","M-3-2L7-22H69L81-2ZM52-18V-32H58V-18Z",
    [[18,-13,8,10,2,1],[45,-13,8,10,0,1],[12,10,12,19,0],[30,10,12,19,3],[48,10,12,19,2],[9,44,22,24,1],[42,44,22,24,0]]) +
    w(268,144,balcony(53)) +
    p("M265 163L270 157H287L291 163ZM265 188H291L287 192H270Z",ink)+
    p("M267 163L271 165V187L267 188ZM289 163L285 165V187L289 188Z",ink,dim(.46))+
    l("M271 164V187H285V164M266 170H290",ink,1.2)+
    p("M292 148l-1-4h2q-5-5 0-3q0-7 2 0q6-4 1 3h2l-1 4Z",ink)+
    facade(390,123,85,"#927c73","M-4-2L42-29L89-2ZM14-11V-26H20V-12Z",
    [[37,-15,10,10,2,1],[10,10,11,17,1,1],[27,10,11,17,2,1],[48,10,11,17,0,1],[65,10,11,17,3,1]]) +
    w(413,144,balcony(40)) + cafe(k) +
    facade(548,112,63,"#68717b","M-2-2V-7H65V-2ZM9-7V-14H17V-7Z",
    [[9,9,17,16,2],[34,9,17,16,0],[9,33,10,16,3],[24,33,10,16,1],[39,33,10,16,0],[10,59,38,18,2]]) +
    w(555,156,balcony(46)) + p("M549 176L555 166H600L609 176Z","#406257") +
    facade(661,125,101,"#816e6b","M-3-2L14-17H89L104-2ZM65-14V-27H70V-14Z",
    [[11,12,14,22,0,1],[33,12,14,22,2,1],[55,12,14,22,1,1],[77,12,14,22,0,1],[11,42,27,18,1],[56,42,34,18,3]]) +
    w(690,153,balcony(46)) +
    w(622,132,p("M0 57V-8H27V57Z","#69717c")+p("M-3-8Q-1-24 11-28L14-42L16-28Q29-24 30-8Z",ink)+
      l("M-3-8H30M0-5H27M0 16H27",trim,1.6)+r(6,0,5,12,ink)+r(16,0,5,12,ink)) +
    r(252,103,548,90,wash(k,["#a9c3de",0],["#90a6bf",.14]));
}

function cafe(k) {
  const { path:p, line:l, rect:r, wrap:w, repeat } = k;
  const wood = "#493c3c";
  return w(394,155,r(0,0,77,38,wood)+r(3,5,71,29,wash(k,"#b86c45","#ffda8a","#f6a660"),dim(.56+.44*k.lamp))+
    p("M5 31V27H35V31ZM9 27V24H14V27M24 27Q19 20 25 21Q31 20 29 27M52 34V22Q54 18 56 21V24H58V34Z",wood,dim(.8))+
    l("M3 15H74M18 15V34M36 10V36M48 10V36M61 15V34M37 32H47",wood,1.6)+
    repeat(3,i=>w([10,26,67][i],11,l("M0 0V7",wood,.6)+
      '<path d="M-3 9L-1 6H1L3 9Z" fill="#895647"/><circle cy="9" r="1.2" fill="#fff2b7" class="winlight"/>'))+
    p("M-4 10L2 0H75L81 10V13H-4Z","#984c45")+
    p(repeat(8,i=>`M${2+i*9} 0h4l${f((i-4)*1.3)} 10v3h-5v-3Z`),"#edc796")+
    l("M-4 10H81","#533c3c",.68)+
    w(68,38,p("M-4-7Q-10-14-5-13Q-5-19 0-15Q4-18 4-13Q11-12 4-7Z","#394d3b")+
      p("M-6-8H6L4 0H-4Z","#99593e")+l("M-6-8H6","#eac282",1.4)));
}

// Nine ripples per column keep the seeded glass positions stable.
function reflection(k,x,y,width,color,strength,height) {
  const d = k.repeat(9,j => {
    const v = k.rnd(), t = (j+.75*v)/9;
    const offset = f(t*t*height+.45*j);
    const drift = f(width*(v-.5)*(.65+t));
    const b = f(width*(.32+.68*(v*79%1))*(1-.36*t));
    const h = f((.65+.72*(v*23%1))*(1-.5*t));
    return "M"+f(drift-b)+" "+offset+"q"+b+" -"+h+" "+f(2*b)+" 0q-"+b+" "+h+" -"+f(2*b)+" 0Z";
  });
  return k.wrap(x,y,k.path(d,wash(k,color,[color,.72],[color,.09]),dim(strength)));
}

function pavement(k) {
  const { rect:r, path:p, line:l, wrap:w } = k;
  const pools = [352,404,426,448,468,512,580,702,732];
  const reflections = pools.map((x,i) => {
    const lamp = lamps.includes(x), shop = i>0 && i<5;
    return reflection(k,x,200.6,lamp?7:shop?14:8,lamp?"#ffeab0":"#ffb366",
      lamp ? 1 : shop ? .88 : .36,11);
  }).join("");
  return r(250,190,550,27,"#65717c")+
    p("M396 190H468L483 199H381Z",wash(k,["#ffc46a",.75],["#ffc46a",.13]))+
    l("M250 198H800","#9ba6ae",1.4)+l("M250 199H800","#263445",1.5)+
    r(250,200,550,15,k.grad(["#334356","#687889"]))+
    `<g opacity="${.28+.55*k.lamp}">${reflections}</g>`+
    l("M250 203H800M250 208H800","#b3bdc6",.57,dim(.71))+
    [[381,210],[480,206],[659,212]].map(([x,y],i)=>w(x,y,
      p("M-19 0Q-10-3 2-2T18 0Q12 2-13 1Z","#273851",dim(.46))+
      l("M-6 0a6 1 0 1 0 12 0a6 1 0 1 0-12 0M6-1q5-1 9 0M-15 0h5","#c1cfdf",.52),1-i*.12)).join("");
}

function streetLights(k) {
  const ink = "#25323c", {path:p,line:l,wrap:w,oval:o} = k;
  const cone = wash(k,["#fff1b3",.6],["#ffd48a",.16],["#ffd48a",0]);
  return lamps.map(x => w(x-12,199,
    p("M8-57H16L40 2H-16Z",cone,dim(.26+k.lamp*.74)) +
    o(12,-1,19,2,"rgb(255,215,145)",dim(k.lamp*.34))+
    l("M0-8V-56Q0-67 12-65V-63",ink,1.9)+l("M0-46Q2-59 10-64",ink,.8)+
    p("M-4 0V-3H-2L-1-14H1L2-3H4V0ZM5-59Q9-65 12-64Q16-64 19-59Z",ink)+
    l("M-2-10H2M-3-3H3M5-59H19","#b09b77",.82)+
    k.lit(12,-57,17,"#ffca72",.46*k.lamp)+
    '<path d="M7-59H17Q16-54 12-54Q8-54 7-59Z" fill="#ffe8ad"/><path d="M10-58H14" stroke="#fffde1" stroke-width="2"/>')).join("");
}

function tram(k) {
  const {path:p,rect:r,line:l,wrap:w,repeat} = k, metal="#273344";
  const car = repeat(5,i=>reflection(k,8+i*19,2,10,i?"#ffc374":"#ffebac",.74,7))+
    l("M31-32L49-48L61-32M42-48H56M24-31H68",metal,1.4)+r(59,-35,18,4,metal)+
    [15,72].map(x=>w(x,0,r(-6,-6,20,5,metal)+k.circle(-2,-3,3.4,metal)+k.circle(10,-3,3.4,metal)+l("M-2-3H10","#838994",1.3))).join("")+
    r(0,-31,96,26,"#a64438",'rx="5"')+r(1,-29,94,17,"#edcc97",'rx="3"')+
    r(3,-32,90,3,"#626372",'rx="1.5"')+
    repeat(8,i=>w(4+i*11,-27,r(0,0,9,12,metal,'rx="1"')+r(1,1,7,10,"rgb(255,218,140)",dim(.55+.45*k.lamp))+
      ([2,4,7].includes(i)?p("M1 11Q1 8 4 8C0 3 9 3 6 8Q8 9 8 11Z",metal):"")))+
    [15,70].map(x=>w(x,-28,l("M0 0V22H10V0H0M5 1V22",metal,1))).join("")+
    k.lit(3,-10,9,"#ffc36a",.65)+'<circle cx="3" cy="-10" r="2" fill="#fff3b6"/>';
  return l("M250 155H800",metal,.65,dim(.8))+
    `<g class="tram">${w(0,203,car)}</g>`;
}

function walkers(k) {
  const {path:p,line:l,wrap:w,circle:c} = k;
  const figure = (coat,stride,bag) =>
    l(`M-2-10L${-2-stride}-1h-2M2-10L${2+stride}-1h2`,"#202836",1.8)+
    p("M-3-9L-3-19Q0-23 3-19L5-8H-5Z",coat)+
    c(0,-22,2.65,"#e0ad82")+p("M-3-21Q-4-27 2-25L3-23L-1-23L-1-20Z","#433337")+
    l(stride===1 ? "M-2-18Q-5-16-5-11M3-18L4-14L5-15" : "M-2-18L-4-13L-6-16M3-18L5-12",coat,1.7)+
    (bag ? l("M4-9Q5-15 7-9","#332a29",.8)+p("M2-10H9L10-3H2Z","#b97744") : "");
  const group = (x,y,s,color,people) => w(x,y,k.oval(0,0,11,1.2,"#1d2a36",dim(.45))+
    people+l("M-2-30V-15q0 3 2 1","#28313a",.86)+
    p("M-16-24Q-13-33-2-33Q9-33 13-24Q10-26 6-24Q2-26-2-24Q-6-26-10-24Q-13-26-16-24Z",color)+
    l("M-10-25Q-8-32-2-33Q4-32 6-25M-2-33V-34","#ffe5bc",.65,dim(.65)),s);
  return group(373,206,1.03,"#da9236",w(-6,0,figure("#444757",1,false))+w(3,0,figure("#a05642",0,false),.94))+
    group(484,196,.76,"#456f87",figure("#404353",2,true))+
    group(656,202,.89,"#b64c56",figure("#526369",1,false));
}


function sill(k) {
  const {path:p,line:l,rect:r,wrap:w,repeat} = k;
  const grain = repeat(13,i => `M${i*67-60} ${237+i*13%31}q28 -2 61 0t59 0`);
  const wood = k.grad(["#533825","#926548","#765039","#6c4934","#996848","#503529"]);
  const pool = (x,y,rx,ry,color,alpha) => w(x,y,k.lit(0,0,rx,color,alpha),[1,ry/rx]);
  return r(0,219.5,800,60.5,wood)+r(0,220,800,6,k.grad(["#533b30","#b4845a","#91613d"]))+
    l("M0 225H800M0 271H800","#392b24",1.3)+l("M0 226H800M0 273H800","#bb8960",.9)+
    l(grain,"#332529",.7,dim(.17))+l("M252 258q64-4 100 0t70 0M460 247q55 2 99-1t57 0","#f2c891",.53,dim(.12))+
    pool(445,222,92,23,"#ffa445",.38)+pool(444,221,28,6,"#ffe19c",.61)+
    [[83,218,85,6],[298,222,52,5],[393,223,35,3],[444,222,27,3],[535,222,34,5],[615,221,33,5]]
      .map(([x,y,a,b])=>pool(x,y,a,b,"#140f17",.89)).join("")+
    stack(k)+spectacles(k)+candle(k)+plant(k)+mug(k);
}

function stack(k) {
  const {path:p,line:l,wrap:w,rect:r,repeat} = k;
  const book = (x,y,b,h,cover,edge,flipped) => {
    const pages = k.grad(["#a99069","#e2c490","#ecddb8","#af926b"]);
    const rim = flipped ? silk(k,"#ffbf74",["#ffac50",0]) : silk(k,["#ffac50",0],"#ffbf74");
    return w(x,y,r(1,0,b-2,h,cover,'rx="1"')+
      r(4,1,b-6,h-2,pages)+
      p(`M7 0H3Q-1 0 0 ${h/2}Q0 ${h} 3 ${h}H7Z`,k.grad([cover,edge,cover]))+
      l(`M3 1H${b}M3 ${h-1}H${b}`,edge,.69)+
      l(repeat(3,i=>`M${8+i*9} ${2.6+i*1.2}h${b-15-i*11}`),"#986947",.34,dim(.55))+
      r(flipped?1:b-30,0,29,h,rim,dim(k.dark ? .36*k.lamp : 0))+
      l(`M${flipped && k.dark ? 3 : b-3} 2v${h-4}`,"rgb(255,224,169)",.55,dim(.55)),[flipped?-1:1,1]);
  };
  return book(268,213,70,9,"#274454","#72939b",false)+
    book(335,204,63,9,"#803d30","#c87044",true)+
    book(269,196,64,8,"#94643f","#e7b56a",false)+
    p("M314 201L320 201L324 214L321 212L319 216Z","#9c3c36")+
    l("M315 201L320 213","#e29668",.6);
}

function spectacles(k) {
  const {wrap:w,line:l,oval:o} = k;
  const brass = silk(k,"#714326","#e1b679","#82502b","#ffdf9c");
  const rim = '<ellipse rx="11" ry="3.5" fill="#bce5ee" fill-opacity=".13" stroke="'+brass+'" stroke-width="1"/>'+
    '<path d="M-8 0Q-5-3 2-2" fill="none" stroke="#fff2ca" stroke-width=".59" opacity=".75"/>';
  return w(391,220,o(0,2,27,2.8,"#2d1d1a",dim(.35))+
    l("M-26 0L14-9Q18-10 19-8M26 0L-10-8Q-17-9-18-7M-3 0Q0-2 3 0",brass,1.18)+
    w(-14,0,rim)+w(14,0,rim));
}

function candle(k) {
  const {wrap:w,path:p,oval:o,line:l} = k;
  const copper = silk(k,"#633b2b","#ffce83","#ae5e2b","#ffd899","#5b3423");
  return k.lit(444,196,54,"#ffb450",.2+.28*k.lamp)+w(444,221,
    p("M-17-4Q-16 2 0 2T17-4Z",copper)+o(0,-4,17,3,copper)+o(0,-4,15,2.3,"#8a4921")+
    p("M-9-20H9V-4C9-1-9-1-9-4Z",silk(k,"#975732","#e9b576","#ffdda3","#c4864e","#87432d"))+
    p("M-9-21Q-5-23 0-21T9-21V-16Q7-13 7-17C3-20 6-10 3-10C0-10 4-19-1-18Q-5-17-6-19Q-8-13-9-17Z",
      wash(k,"#fff0b3","#efbb7c"))+
    o(0,-21,7,1.4,"#b77235")+
    '<ellipse cy="-21" rx="6" ry="1.15" fill="#ffda81"/><path d="M0-21L-1-26" stroke="#613624" stroke-width="1.2"/>'+
    k.lit(0,-27,16,"#ffc05c",.85)+
    '<g class="flame"><path d="M0-23C-5-24-3-29 1-36C0-32 6-25 0-23Z" fill="#ffb12d"/><path d="M0-24Q-3-25 0-31Q3-25 0-24Z" fill="#fffbd1"/></g>');
}

function plant(k) {
  const {wrap:w,path:p,oval:o,line:l,repeat} = k;
  const glaze = k.phase==="night" ? silk(k,"#614432","#b77e49","#78664b","#354e53","#223746","#192935","#385067") :
    silk(k,"#43362e","#d59455","#cead77","#729591","#426567","#254149","#58807b");
  const leaves = [[-5,-4,-70,.78],[-4,-3,-43,1.1],[4,-4,42,.98],[1,-7,13,1.16],[-1,-6,-15,.84],[5,-1,68,.89],[-2,0,-56,.54]];
  const crown = leaves.map(([x,y,a,s],i) => {
    const curl = i%2 ? 5 : -4;
    return w(x,y,`<g transform="rotate(${a})">`+
      l("M0 10Q-1-7 1-21","#839059",1.4)+
      p(`M0-5C-11-12-10-33 ${curl}-45C${curl-3}-33 16-21 0-5Z`,k.grad(i%2 ? ["#90ad73","#416950","#233f3b"] : ["#759761","#34594b","#213c38"]))+
      p(`M0-5Q-4-22 ${curl}-45Q-10-17 0-5Z`,"#c2cc8a",dim(.32))+
      l(`M0-5Q-2-26 ${curl}-42`,"#bdc880",.71,dim(.76))+
      (k.dark && a<0 ? l("M0-5C-11-12-10-33 "+curl+"-45","rgb(255,185,99)",.85,dim(.52*k.lamp)) : "")+
      l("M-1-17L-6-24M-1-20L4-29M0-12L4-18","#b8c977",.46,dim(.5))+"</g>",s);
  }).join("");
  return w(536,192,
    p("M-22 25H22Q20 32 0 31Q-20 32-22 25Z",glaze)+o(0,25,22,3.5,glaze)+o(0,25,19,2.7,"#2e3636")+
    p("M-19 2H19L14 25Q0 29-14 25Z",glaze)+
    l("M-16 17Q0 21 16 17M-15 21Q0 25 15 21","#dfbd89",.84)+
    p(repeat(8,i=>`M${-15+i*3.8} ${18.5+(i>0&&i<7?1:0)}l1.4 1.5 1.4-1.5-1.4-1.5Z`),"#d8b681",dim(.72))+
    '<path d="M-11 6L-9 15M-9 6L-8 11" stroke="#fffad1" stroke-width="1.1" opacity=".55"/>'+
    o(0,0,21,4,glaze)+o(0,0,19,3,"#34291d")+crown+
    p("M-21 0Q0 6 21 0V5Q0 11-21 5Z",glaze)+
    '<path d="M-21 0Q0 6 21 0" fill="none" stroke="'+(k.phase==="night"?silk(k,"#ffce89","#968363","#7591a2"):"#ffe1ae")+'" stroke-width=".95"/>');
}

function mug(k) {
  const {wrap:w,path:p,oval:o,line:l} = k;
  const night = k.phase==="night";
  const china = night ? silk(k,"#765841","#bc905e","#847969","#55616a","#37495c","#27374a") :
    silk(k,"#71605b","#dcc8a0","#fcf0cb","#bcc9bf","#81989f","#556773");
  return w(612,221,
    l("M14-22C37-32 35-2 15-6",night?silk(k,"#34415a","#657387","#344050"):china,5.1)+
    l("M16-23C34-31 34-5 16-5",night?"rgb(132,153,170)":"rgb(243,233,198)",1.1)+
    p("M-16-27H18Q18-4 11-2L10 0Q0 2-9 0L-10-2Q-16-5-16-27Z",china)+
    l("M-15-19Q1-15 17-19M-12-7Q1-4 14-7","#46767a",.92)+
    l("M-13-14Q-10-17-6-13T2-13T10-13Q13-11 16-14","#49767e",1.25)+
    o(1,-27,17,4.6,china)+o(1,-27,15.5,3.4,"#6d4536")+
    p("M-14-26Q1-31 16-26Q2-21-14-26Z","#573527")+
    '<path d="M-15-28Q1-35 17-28M-10-22Q-10-14-8-10M-8-23V-20" fill="none" stroke="'+(night?silk(k,"#ffcc8e","#ac9f84","#899fb5"):"#fff9df")+'" stroke-width="1.3" opacity=".73"/>'+
    '<path d="M-11-26Q-5-28 3-27" stroke="#edbd82" fill="none" opacity=".67"/>'+
    '<g class="puffs"><path class="steam" d="M-4-33q-6-7 0-14t0-12M7-33q-5-6 0-12" fill="none" stroke="#fff" stroke-width="1.45" stroke-linecap="round" opacity=".55"/></g>');
}

function frame(k) {
  const {rect:r,path:p,line:l,circle:c} = k;
  const oak = ["#352821","#906343","#634632","#553a2a","#ad8057","#412b22"];
  const post = k.grad(oak,{across:true}), rail = k.grad(oak);
  const brass = silk(k,"#6a4934","#d4a36b","#815137");
  return r(253,0,547,9,rail)+r(254,0,11,220,post)+r(524,9,11,211,post)+
    r(254,88,546,7.5,rail)+
    r(524,88,11,7.5,post)+
    l("M254 0l11 9M524 9H535","#30231f",.65)+
    l("M265 88.5v6.5M524 88.5v6.5M535 88.5v6.5","#271e1d",2,dim(.38))+
    l("M265 88.5v6.5M524 88.5v6.5M535 88.5v6.5","#352821",.6)+
    l("M265 7.5H790M265 94H523M536 94H790M533 10.5V87M533 97V220","#e5bf87",.48,dim(.62))+
    l("M272 4q102 1 161 0t70 0M317 92q26-1 89 0t60 0M528 18q1 36 0 53M530 128q-1 23 0 62M576 91q23 1 70 0t90 0","#2d1918",.52,dim(.4))+
    r(526,99,7,22,"#392e29",'rx="2"')+r(526,98,7,22,brass,'rx="2"')+
    c(529.5,101,1,"#38291f")+c(529.5,117,1,"#38291f")+
    c(529.5,108,4,"#4a3326")+p("M527 108q0-3 4-2l13-4q6 0 4 4l-16 4q-5 2-5-2",wash(k,"#edc88e","#a56e40","#614333"))+
    l("M531 107l14-4","rgb(255,229,179)",.7);
}

function curtains(k) {
  const {path:p,line:l,wrap:w} = k;
  const fold = k.grad(["#52615e","#83918a","#9ca9a0","#6a7974","#465550"],{across:true});
  const cloth = k.grad(["#596a67","#a0aca2","#788781","#535e5a"],{across:true});
  const trim = "#c7bca0";
  const panel = p("M170 0H262C258 60 238 117 216 151Q218 183 247 219Q201 216 149 220Q167 178 166 150Z",cloth)+
    p("M177 0H204Q199 82 181 150Q184 180 172 219L152 220Q172 177 170 149Z",fold)+
    p("M201 0H238C230 68 209 127 199 151Q199 179 214 218H181Q192 172 188 151Q204 58 201 0",cloth)+
    p("M234 0H262Q252 95 216 151Q218 182 247 219L219 218Q202 173 206 150Q234 51 234 0",fold)+
    l("M258 0Q249 92 212 151Q216 182 241 216Q194 213 152 217",trim,1.5,dim(.74))+
    l("M255 0Q247 93 210 151Q212 177 237 214","#414d47",.7)+
    p("M165 143Q190 153 221 145L218 156Q191 164 165 153Z",k.grad(["#604332","#bf9262","#795538"],{across:true}))+
    l("M166 145Q192 154 220 147M166 151Q190 160 218 154",trim,.85)+
    l("M218 150q12 6 6 19","#b28656",2)+
    p("M221 169q3-5 6 0l3 13h-12Z",k.grad(["#684631","#d4a66a","#865736"],{across:true}));
  return panel+w(927,0,panel,[-.69,1]);
}
