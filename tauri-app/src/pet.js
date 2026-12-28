/**
 * One small animal per theme. It sits with you, yawns once you have been at it for long,
 * and curls up while you rest or are away.
 */
import {say} from './i18n.js'
import {egret} from './scenes/egret.js'
import {raccoon} from './scenes/train.js'

const NAMES=['小狐狸','耳廓狐','小海獭','黑猫','白鹭','橘猫','灰猫','水豚','柴犬','宇航猫','小松鼠','小浣熊']
const SAYS={awake:'陪着你',yawn:'困了，你也该歇歇了',asleep:'睡着了'}

const ink='#392c30', cream='#fff3da'
const path=(d,c,w=0)=>`<path d="${d}" fill="${w?'none':c}" stroke="${w?c:'none'}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const oval=(x,y,rx,ry,c)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`
const group=(name,s)=>`<g class="${name}" style="transform-box:fill-box;transform-origin:center bottom">${s}</g>`
/** What shows between yawns, and what shows during one. */
const gape=(calm,yawning)=>`<g class="pet-calm">${calm}</g><g class="pet-gape">${yawning}</g>`
const lids=(x,y,mood,open,squint)=>mood==='yawn'?gape(open,path(`M${x-3.5} ${y}q3.5 -3 7 0`,squint,1.8)):open
const eye=(x,y,mood,c=ink)=>mood==='asleep'?path(`M${x-4} ${y}q4 4 8 0`,c,2):
  lids(x,y,mood,group('pet-eyes',oval(x,y,3,3.6,c)+oval(x+1,y-1.4,1,1,'white')),c===ink?ink:'#ffd473')
/** The mouth opens at `mouth` and moves with the head. */
const head=(mood,[x,y],art)=>group('pet-head',art+(mood==='yawn'?`<g class="pet-gape"><g class="jaw">${oval(x,y,5.3,6.8,'#662d2a')+oval(x,y+3.4,3.7,2.3,'#ef9988')}</g></g>`:''))

function capy(mood){
  return group('pet-breath',path('M13 78Q10 41 55 42Q98 33 104 76Q74 90 13 78Z','#99613f')+
    path('M61 47Q92 40 100 68Q88 57 62 59Z','#ba8051')+
    path('M78 51l4 3m2-1 4 3m-17-4 3 2','#dfaa72',1.8))+
    head(mood,[16,70],oval(58,31,7,8,'#79452f')+path('M6 63Q7 50 18 45Q28 24 48 28Q68 29 69 60Q69 81 39 79L15 76Q5 74 6 63Z','#c08a59')+
      oval(49,33,6,7,'#814c30')+oval(49,34,3,4,'#613c2b')+path('M6 58Q13 49 25 54Q34 60 31 74Q7 82 5 68Z','#855238')+
      oval(11,58,3.5,2.4,ink)+path('M8 69q7 3 13-1M24 63l10-2m-9 6 11 1',ink,1.4)+
      path('M28 45q5 3 11-1',ink,2.5)+oval(38,52,5,2.7,'#de976e')+
      oval(35,21,12,9,'#ff982c')+oval(31,18,4,1.8,'#ffcb65')+path('M35 13Q39 4 47 8Q43 15 35 13','#65884a'))+
    path('M78 37q-5-5 0-10t0-10M89 41q-5-6 0-11','#fff9e5',2.4)
}
const yuzu=(x,y,r)=>oval(x,y,r,r*.92,'#f0a21f')+oval(x-r*.2,y-r*.25,r*.68,r*.55,'#ffc94a')+path(`M${x} ${y-r*.8}q${r*.2} ${-r*.5} ${r*.8} ${-r*.5}q${-r*.1} ${r*.6} ${-r*.8} ${r*.5}`,'#5f8a4a')
/** The capybara's wooden tub, brim-full, floating with a few yuzu in it: it brings its own water to any corner. */
function tub(bather){
  const seams=[-46,-34,-20,-6,8,22,35,46].map(x=>`M${55+x} ${(72+11*Math.sqrt(1-(x/56)**2)).toFixed(1)}L${(55+x*.87).toFixed(1)} ${(89+9*Math.sqrt(1-(x/56)**2)).toFixed(1)}`).join('')
  return oval(55,95,60,7,'#2c6f7a55')+
    `<g class="tub">${oval(55,72,58,13,'#8a5a34')+oval(55,72,58,12,'#dba768')+oval(55,72.5,53.5,9.8,'#7a4d2c')+oval(55,73.5,52.5,8.8,'#7fcdcf')}
    <g transform="translate(9 9) scale(.84)">${bather}</g>
    ${path('M2.6 73Q26 76.500 52 74.500T107.4 73Q106 82.300 55 82.300T2.6 73Z','#7fcdcf')+path('M9 75.500q12 2.500 25 1t24 0t24 0t18-1M40 80h13','#e9ffff',1.5)}
    <g class="tub-fruit">${yuzu(97,71.5,5.6)+yuzu(85.5,75.5,5)+yuzu(20,76.5,4.8)}</g>
    ${path('M-3 72C-2 88 112 88 113 72L105 92Q95 101 55 101T5 92Z','#b97b45')+path('M-3 72C-2 88 112 88 113 72L112 76C108 91 2 91 -2 76Z','#e6b678')+
      path(seams,'#8f5a30',1.1)+path('M0 82.500C12 95.500 98 95.500 110 82.500','#c9a15a',3)+path('M3.500 90C18 101 92 101 106.500 90','#c9a15a',2.6)}</g>`+
    path('M-7 94Q2 103 26 103.500M117 94Q108 103 84 103.500M40 105.500h30','#e9ffff',1.6)
}
function otter(mood){
  return path('M59 72Q103 83 101 55Q94 68 68 57Z','#694438')+oval(57,68,36,19,'#78503e')+oval(53,68,25,13,'#ebc49e')+
    head(mood,[31,56],oval(13,35,7,7,'#603b31')+oval(49,33,7,7,'#603b31')+oval(31,44,24,20,'#976c50')+oval(31,50,21,13,'#f5dac0')+
    eye(19,42,mood)+eye(43,42,mood)+oval(31,48,5,3.4,ink)+path('M31 50v3m-5 1q4 2 5-1q3 3 6 0M17 51L4 49m13 6L5 57m40-6 13-2m-13 6 12 2',ink,1.3))+
    path('M54 68Q41 51 55 52Q59 45 65 52Q79 51 65 68Z','#ffad98')+path('M60 66l-6-10m7 10V54m1 12 5-10','#fff0c9',1.6)+oval(47,67,8,5,'#654234')+oval(73,66,8,5,'#654234')+path('M5 82q12-3 25 0t26 0t28 0t21-1M28 89h41','#abdeea',2)
}
// Each silhouette has its own ears, coat markings, posture and tail.
function companion(i,mood){
 const [coat,light,ears,tail,mask]={
 0:['#d86131',cream,'M23 39L18 6 43 22 59 22 80 6 76 40Z','M61 84Q107 93 106 42Q98 56 82 58Q72 61 61 84Z','M21 39Q37 38 50 54Q65 36 79 39L50 64Z'],
 1:['#dfaa68','#fff5d5','M30 50Q4 39 6 2Q30 3 43 34H58Q77 3 99 2Q98 39 70 50Z','M60 86Q97 90 102 67L84 70Z','M24 47L42 44 50 53 59 44 76 47Q50 78 24 47'],
 3:['#393447','#e2c5a1','M24 36L22 12 42 24H58L76 12 76 40Z','M67 87Q99 89 95 58Q92 43 84 56Q93 77 67 76Z',''],
 5:['#e89140',cream,'M21 39L21 13 43 25H56L77 13 79 39Z','M64 83Q99 89 99 60L90 56Q85 76 64 73Z','M29 51L50 40 70 51Q50 70 29 51'],
 6:['#7b8a9d','#f3f1e9','M21 41L17 18 42 26H57L81 18 79 41Z','M57 85Q103 93 105 71L93 66Z','M23 45Q43 50 50 29Q56 50 77 45L50 63Z'],
 8:['#cb7537',cream,'M22 40Q15 1 34 15L44 24H56L68 14Q87 3 78 40Z','M68 73C105 83 110 38 86 42Q68 44 80 61Q93 49 90 61Q86 68 70 62Z','M21 42Q34 42 40 48Q50 39 60 48Q69 42 79 42Q73 64 50 64T21 42'],
 10:['#ac542d','#ffdcac','M23 39Q14 5 34 17L43 28H57L68 16Q84 5 77 39Z','M65 87C124 82 111 2 83 7C61 10 65 41 88 36Q78 26 86 23C102 27 82 51 65 60Z','M22 44Q36 39 50 54Q66 39 78 44Q73 66 50 64T22 44']
 }[i]
 const low=i===6, fennec=i===1
 const detail={
 0:'',
 1:path('M11 9Q16 35 35 40Q26 16 11 9M92 9Q85 35 66 40Q77 16 92 9','#efb49b'),
 3:path('M32 59Q50 64 68 59','#d34546',5)+oval(50,66,5,5,'#ffc655')+path('M48 67h4','#795332',1),
 5:path('M39 27l4 8m7-10v9m11-7-4 8M23 42l7 2m41 0 6-2','#af5426',3),
 6:path('M33 31l5 5m29-5-5 5M24 41l6 2m40 0 6-2','#45556b',3),
 8:oval(38,34,4,2.5,light)+oval(62,34,4,2.5,light)+path('M32 59L54 77 70 58Q50 65 32 59','#b93432'),
 10:oval(50,74,9,11,'#80432b')+path('M39 71Q50 58 61 71Z','#562f22')+oval(38,73,6,4,light)+oval(62,73,6,4,light)
 }[i]
 const eyes=i===3?'#ffc762':ink

 return group('pet-tail',path(tail,coat)+(i===0?path('M85 57Q98 55 106 42Q107 60 97 72L95 64 89 65Z',light):'')+(i===10?path('M79 77Q103 54 99 29','#ea9652',5):''))+
 group('pet-breath',oval(low?61:50,low?76:70,low?39:23,low?14:22,coat)+oval(50,73,14,16,light))+
 `<g transform="${low?'translate(-6 21) rotate(-8 50 45)':fennec?'translate(0 4)':'translate(0 0)'}">`+
 head(mood,[50,56],path(ears,coat)+oval(50,43,fennec?25:29,21,coat)+path(mask,light)+detail+
 eye(38,42,mood,eyes)+eye(62,42,mood,eyes)+oval(50,49,4,2.8,i===3?'#eda19b':ink)+path('M50 51v2m-5 1q3 3 5-1q2 4 5 1',i===3?light:ink,1.4)+
 ([3,5,6].includes(i)?path('M28 49L14 47m14 6-13 2m57-6 14-2m-14 6 13 2',i===3?light:'#654336',1.3):''))+'</g>'+
 oval(36,87,10,5,light)+oval(64,87,10,5,light)
}
/** The orange cat sits up while awake, and lies down like the others to sleep. */
function teaCat(mood){
 const coat='#e99847'
 return group('pet-tail',path('M72 76Q105 85 97 42Q94 32 89 40Q96 70 73 64Z',coat)+path('M92 46l6 1m-6 8h6','#a45727',3))+
 group('pet-breath',oval(62,66,27,22,coat)+oval(55,68,12,19,cream)+path('M78 54l-7 4m12 2-9 5','#ae5728',3))+
 head(mood,[47,52],path('M22 40L21 12 40 25 57 25 71 11 72 40Z',coat)+oval(47,40,26,20,coat)+path('M23 44Q41 45 47 35Q52 46 71 44Q47 76 23 44',cream)+path('M38 24l3 7m6-9v8m9-6-3 7','#a2572b',3)+eye(36,40,mood)+eye(58,40,mood)+oval(47,46,3,2,ink)+path('M26 46l-12-2m12 6-10 2m52-6 12-2m-12 6 9 2',ink,1.3))+
 path('M41 64L40 84M57 66L57 85',coat,11)+oval(39,86,9,5,cream)+oval(57,86,9,5,cream)+oval(77,85,9,5,cream)
}

function heron(mood){
 const open='<g class="pet-eyes"><circle cx="30" cy="17" r="2.8" fill="#253441"/><circle cx="31" cy="16" r=".94" fill="white"/></g>'
 return egret(mood==='asleep'?'<path d="M27 17q3 3 6 0" fill="none" stroke="#354448" stroke-width="1.5"/>':lids(30,17,mood,open,ink))
}

// ---- The astronaut cat ----
const COAT="#f1ede6",PATCH="#e0a45a",INK="#33251f";
const line = (d, w = 1.8, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function astroHead(face, sit) {
  const ear = (s) => `<path d="M${s * 17} -5L${s * 17} -25L${s * 4} -15Z" fill="${s > 0 ? PATCH : COAT}" stroke="${COAT}" stroke-width="3" stroke-linejoin="round"/><path d="M${s * 14} -10L${s * 14.5} -18L${s * 7.5} -15Z" fill="#f2b6a6"/>`;
  const open = `<g class="pet-eyes"><circle cx="-9" cy="-3" r="3" fill="${INK}"/><circle cx="9" cy="-3" r="3" fill="${INK}"/><circle cx="-8" cy="-4.200" r="1" fill="#fff"/><circle cx="10" cy="-4.200" r="1" fill="#fff"/></g>${line("M0 5v2M0 7q-3 3 -5 1M0 7q3 3 5 1", 1.4)}`;
  const faces = {
    awake: open,
    yawn: gape(open, `${line("M-12.500 -4q3.500 -3 7 0M5.500 -4q3.500 -3 7 0")}<ellipse cy="10" rx="5.500" ry="6.500" fill="#7a2f2c"/><ellipse cy="13" rx="3.500" ry="2.800" fill="#f08d86"/>`),
    asleep: line("M-12.500 -3q3.500 3 7 0M5.500 -3q3.500 3 7 0") + line("M-3 8q3 2 6 0", 1.4),
  };
  return `<g class="${sit ? "pet-ear" : ""}">${ear(-1)}${ear(1)}</g><ellipse rx="20" ry="17.500" fill="${COAT}"/><path d="M2 -18Q20 -16 18 0Q6 0 2 -18Z" fill="${PATCH}"/><ellipse cy="6" rx="10" ry="7.500" fill="#ffffff"/><path d="M-3 1.500H3L0 5Z" fill="${INK}"/><ellipse cx="-14" cy="4" rx="3.200" ry="2" fill="#f0988c" opacity=".5"/><ellipse cx="14" cy="4" rx="3.200" ry="2" fill="#f0988c" opacity=".5"/>${faces[face]}<circle cy="-3" r="29" fill="#cfe9ff" opacity=".22"/><circle cy="-3" r="29" fill="none" stroke="#e8eef7" stroke-width="3"/><path d="M-19 -14Q-14 -23 -5 -26" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}

function astronaut(mood) {
  if (mood === "asleep") {
    return `<g class="pet-breath"><ellipse cx="62" cy="70" rx="36" ry="19" fill="${COAT}"/><path d="M64 52Q92 50 96 68Q78 72 64 52Z" fill="${PATCH}"/><path d="M94 74Q86 92 56 87Q46 85 42 82" fill="none" stroke="${COAT}" stroke-width="10" stroke-linecap="round"/><path d="M54 87Q46 85 42 82" fill="none" stroke="${PATCH}" stroke-width="10" stroke-linecap="round"/></g><g transform="translate(36 68)">${astroHead("asleep", false)}</g><g fill="currentColor" font-family="Segoe UI, sans-serif" font-weight="800"><text class="pet-z" x="76" y="34" font-size="13">z</text><text class="pet-z z2" x="85" y="24" font-size="16">z</text><text class="pet-z z3" x="95" y="13" font-size="19">Z</text></g>`;
  }
  // Collar, oxygen tank, chest panel and a star
  const suit = path('M33 63Q50 72 67 63','#6697bc',4)+oval(77,38,5,9,'#89b1cd')+oval(77,38,2.5,5,'#e0f6ff')+path('M44 74h12v9H44Z','#547499')+path('M47 77h3','#a2f4fb',2)+oval(54,80,1.3,1.3,'#ffa24c')+path('M87 13l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z','#ffe29d');
  return `<g class="pet-tail" style="transform-origin:70px 82px"><path d="M68 83Q92 84 92 62" fill="none" stroke="${COAT}" stroke-width="9" stroke-linecap="round"/><path d="M92 68V60" stroke="${PATCH}" stroke-width="9" stroke-linecap="round"/></g><g class="pet-breath"><path d="M28 88Q24 56 50 52Q76 56 72 88Z" fill="${COAT}"/><ellipse cx="50" cy="74" rx="12" ry="14" fill="#ffffff"/></g><ellipse cx="40" cy="87" rx="8" ry="5" fill="#ffffff"/><ellipse cx="60" cy="87" rx="8" ry="5" fill="#ffffff"/><g transform="translate(50 40)"><g class="pet-head">${astroHead(mood, true)}</g></g>${suit}`;
}
const DRAW={11:mood=>raccoon(mood,{path,oval,group,head,eye,ink,cream}),2:otter,4:heron,7:mood=>tub(capy(mood)),5:mood=>mood==='asleep'?companion(5,mood):teaCat(mood)}
const shadow=oval(54,89,39,4,'#18253830')
function draw(theme,mood){
 if(theme===9)return astronaut(mood)
 return (theme===7?'':shadow)+(DRAW[theme]?DRAW[theme](mood):companion(theme,mood))+(mood==='asleep'?'<text class="pet-z" x="80" y="22" fill="white" font-size="18">Z</text>':'')
}

const petMood = (live) =>
  live.rest || live.idle_paused ? "asleep" : live.paused ? "awake" : (live.stamina?.stamina_pct ?? 100) <= 25 || live.stamina?.overtime > 0 ? "yawn" : "awake";

/**
 * Draws only when the theme or the mood changes, so its animations keep running.
 * `host` is an HTML box, or a <g> inside a widget for an animal that rides in it.
 */
export function mountPet(host, theme, live, on = true) {
  const mood = petMood(live);
  const key = on ? `${theme}|${mood}` : "";
  if (host.dataset.pet === key) return;
  host.dataset.pet = key;
  host.classList.toggle("hidden", !on);
  const tag = host instanceof SVGElement ? "g" : 'svg viewBox="0 0 110 96"';
  host.innerHTML = say(on ? `<${tag} class="pet pet-${mood}" role="img" aria-label="${NAMES[theme]}"><title>${NAMES[theme]}${SAYS[mood]}</title>${draw(theme, mood)}</${tag.slice(0, 3).trim()}>` : "");
}

export function strokePet(host) {
  const svg = host.firstElementChild;
  if (!svg) return;
  svg.classList.remove("is-happy");
  void svg.getBoundingClientRect();
  svg.classList.add("is-happy");
}
