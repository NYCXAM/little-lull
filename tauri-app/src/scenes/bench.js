/** 湖畔长椅: West Lake from a bench, looking across to the Bai causeway and 断桥. */
import {brokenBridge} from './duanqiao.js'
const LEAVES = { c: "#4f8a4a", c2: "#82b25a" };
const rowBoat = (k, x, y, s) => {
  const { path, line, repeat, oval, rect, person } = k;
  const canopy = repeat(8, (i) => path(`M${-30 + i * 7.5} -25.5h7.5v3q-3.75 4 -7.5 0z`, i % 2 ? "#f6f1e2" : "#3f7fa0"));
  return k.wrap(x, y, `<g class="ripple">${oval(0, 6, 56, 3.4, "#1c3a40", 'opacity=".25"')}${line("M42 -20L66 6", "#6a4b34", 1.8)}${path("M-58 -6Q-30 3 0 3T58 -9L46 5Q0 11 -44 5Z", "#5b3a25")}${path("M-58 -6Q-30 3 0 3T58 -9L55 -5Q24 6 0 6T-54 -3Z", "#a0693c")}
    ${line("M-27 1V-24M27 0V-24", "#6d4629", 2)}${line("M-9 2V-24M9 2V-24", "#6d4629", 1.4)}${person(-17, 1, 0.92, "#d9705a")}${person(-1, 2, 0.92, "#f0ead8")}${person(16, 1, 0.8, "#6b86b8")}${path("M-50 3Q0 10 50 0L46 5Q0 11 -44 5Z", "#5b3a25")}
    ${path("M-33 -25Q0 -37 33 -25V-23H-33Z", "#f6f1e2")}${canopy}${line("M-33 -25Q0 -37 33 -25", "#3f7fa0", 1.2)}${person(43, -4, 1.12, "#35566a", "#d3aa62")}${line("M43 -14L49 -13", "#35566a", 2.4)}${k.dark ? k.lit(0, -18, 18, "#ffcf7a", 0.8 * k.lamp) + '<circle cy="-19" r="1.800" fill="#ffd98a"/>' : ""}</g>`, s);
};
export function bench(k, x) {
  const { path, line, repeat, rnd, wrap, rect, circle, oval } = k;
  const low = k.phase === "dusk" ? 104 : 54;
  let a = k.sky(150) + (k.phase === "night" ? k.moon(420, 46, 19, x.moon) : k.sun(k.phase === "dusk" ? 372 : 420, low, 19));
  a += '<g class="clouds" opacity=".6">' + path("M470 50q12 -12 30 -6q14 -16 36 -4q20 -3 26 10zM330 78q10 -8 24 -4q12 -10 28 0q12 0 14 4z", "#ffffff") + "</g>";
  a += k.hills(104, 40, "#9db9c0", { step: 126 }) + k.hills(120, 36, "#7ba2a0", { step: 100 }) + k.baochu(592, 92, 0.72) + k.hills(132, 24, "#5d8c7c", { step: 82 }) + k.mist(130, 34, 0.7);
  a += k.water(138, "#4a8f8e");
  // Broken Bridge at the end of the Bai causeway
  const dyke = path("M250 141Q330 136 370 137H392V145H250ZM628 137H840V146H628Z", "#6f9a5c") + path("M250 143H392V146H250ZM628 143H840V147H628Z", "#aaa796");
  const bridge = brokenBridge(k,510,146,.62,false);
  const kiosk = wrap(642, 142, rect(-8, -16, 1.8, 16, "#8e3f33") + rect(6.2, -16, 1.8, 16, "#8e3f33") + rect(-2.5, -13, 5, 13, "#8d8a82") + k.eave(0, -15.5, 14, 8, "#4b5357") + k.eave(0, -22, 7, 5, "#4b5357"));
  let trees = "";
  [[263, 30], [294, 36], [327, 32], [363, 38], [670, 40], [701, 34], [736, 40], [773, 36]].forEach(([tx, h], i) => (trees += i % 3 === 1 ? k.tree(tx, 140, h, ["#5f9460", "#7dac6a", "#4c7f55"]) : k.willow(tx, 140, h, { ...LEAVES, strands: 26 })));
  const far = trees + dyke + bridge + kiosk;
  a += k.mirror(far, 146, 0.3, 0.75) + far + k.person(504, 125, 0.5, "#f0ead8", "#c8372f") + k.person(515, 125, 0.5, "#4a6fa0") + k.person(460, 131, 0.45, "#c65f5f");
  a += k.phase === "night" ? k.glitter(420, 150, 30, "#fff2c9", 24, 0.6) : k.phase === "dusk" ? k.glitter(372, 150, 40, "#ffe39a", 28, 0.8) : k.glitter(420, 150, 26, "#ffffff", 14, 0.35);
  a += k.ripples(152, 26, "#ffffff", 0.32, 230) + rowBoat(k, 620, 163, 0.42) + rowBoat(k, 474 + x.p * 40, 185, 1);
  // Lotus along the shore, larger towards the bench
  const leaves = Array.from({ length: 58 }, (_, i) => { const u = rnd(0, 1); return [i % 3 ? 548 + u * 270 : 150 + u * 240, 0]; });
  leaves.forEach((p) => { const edge = p[0] > 500 ? (p[0] - 548) / 270 : (390 - p[0]) / 240; p[1] = 210 - rnd(0, 1) * (8 + 32 * Math.min(1, edge * 1.4)); });
  leaves.sort((p, q) => p[1] - q[1]).forEach(([lx, ly], i) => {
    const z = 0.36 + (ly - 168) / 74;
    a += k.lotusLeaf(lx, ly, 24 * z, ["#4d8f5a", "#5fa463", "#3f7d52", "#78b26a"][i % 4], i % 3 ? 0 : 8 * z);
    if (i % 5 === 1) a += line(`M${lx + 6} ${ly}q3 ${-10 * z} 0 ${-20 * z}`, "#4d7a4b", 1.6) + k.lotus(lx + 6, ly - 18 * z, 0.86 * z, i % 2 ? "#f29bb2" : "#f6c4cf");
    if (i % 13 === 5) a += line(`M${lx - 6} ${ly}q-2 ${-8 * z} 1 ${-17 * z}`, "#4d7a4b", 1.4) + wrap(lx - 5, ly - 17 * z, path("M0 2Q-5 -5 0 -13Q5 -5 0 2Z", "#ee8fa8"), z);
  });
  a += `<g transform="translate(566 176)"><g class="firefly" style="animation-duration:9s">${line("M0 0h11", "#c2473a", 1.8)}<path d="M3 0L-1 -6M6 0L9 -6" stroke="#f4fbffcc" stroke-width="2" stroke-linecap="round"/></g></g>`;
  // Stone edge of the path
  a+=rect(0,207,800,73,'#c6c3b2')+rect(0,207,800,3,'#ece7d7')+
    repeat(11,j=>line(`M${j*80} 210l${j*7-36} 40`,'#9d9c90',1))+
    k.willow(28,215,242)+k.willow(797,215,227)
  // Long edges converge to the left. The slat ends share one receding side.
  a+=path('M57 218L718 223 793 288H-36Z','#402c21')
  const left=[57,43,24,-1,-33],right=[718,730,746,765,792],ys=[218,227,239,255,277]
  for(let j=0;j<4;j++){
    const x=left[j],u=right[j],y=ys[j],v=ys[j+1],s=5+j
    a+=path(`M${x} ${y}L${u} ${y+s}L${right[j+1]-2} ${v+s-2}L${left[j+1]+2} ${v-2}Z`,j%2?'#ac7048':'#b97e50')+
    line(`M${x} ${y}L${u} ${y+s}`,'#e5bd89',1.6)+
    repeat(8,n=>line(`M${n*78+64} ${y+4+n*.75}l${rnd(23,71)} .5`,'#8f5435',.9))+
    circle(u-10,y+s+(v-y)*.4,1.8,'#e7ca98')
  }
  a+=armrest(k,89,222,-1)+armrest(k,698,227,1)
  a+=oval(545,249,17,3,'#7f4933')+path('M533 224H557L554 248Q545 252 536 248Z','#faf3df')+rect(534,231,22,9,'#71954c')+oval(545,224,12,3,'#ede6d5')+oval(545,224,10,2,'#88502c')+k.smoke(545,220,.7)
  return a+k.flock(62)
}

function armrest(k,x,y,direction){
 const {line,wrap,oval,circle}=k
 const edge='M0 0V-20Q0-35 15-29L54 0Q63 6 63 20V44'
 return wrap(x,y,
 line('M-4 0L57 46 78 46 6-1Z','#452717',5,'opacity=".29"')+
 [0,63].map((u,j)=>oval(u,j*44,10,3.4,'#263631')+oval(u,j*44-1,8,2.3,'#59645b')+circle(u+5,j*44-1,1.1,'#e7c08b')).join('')+
 line('M1-14Q10-11 15 2T47 20Q62 22 62 34M27 12Q38 16 41 10T35 2Q30 2 32 6','#35433d',3.5)+
 line(edge,'#172727',8)+line(edge,'#46544c',5)+
 line('M-1-5V-20Q0-34 15-30L55-1Q65 6 65 19V42','#98a393',1.5)+
 line('M6-28Q11-32 18-27L54 0','#543221',9)+
 line('M6-29Q11-33 18-28L54-1','#bd8251',6)+
 line('M8-31Q12-34 19-29L54-3','#e5b581',1.6),[direction,1])
}
