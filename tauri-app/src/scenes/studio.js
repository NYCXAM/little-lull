/** 月潮湾, 黑胶茶室 and the courtyard in front of the Kyoto garden. */
import {drift,mix} from './kit.js'

/** 月潮湾. Always drawn as the night it was made for; the rest of the day is graded in worlds.js. */
export function bay(k){
 const {grad,repeat,line,path,rect,circle,lit,oval}=k
 const sky=grad(['#0e1839','#354979','#ed9e83'],{lit:true})
 const ocean=grad(['#547fa2','#224672','#102746'],{lit:true})
 const lamp=`<path d="M165 163L174 86H188L201 163" fill="#f5e9d2"/><path d="M169 123L171 106H191L194 123ZM165 155L168 139H196L200 155Z" fill="#bd5141"/>
 <path d="M168 87H194V91H168ZM167 73L181 62 196 73Z" fill="#162541"/><rect x="172" y="74" width="18" height="12" fill="#ffd889"/><path d="M177 74v12m8-12v12" stroke="#73382c"/>`
 return rect(0,0,800,160,sky)+k.stars()+lit(527,75,89,'#ffdfa9',.46)+
 '<circle cx="527" cy="75" r="29" fill="#fff6d9"/>'+
 k.hills(142,32,'#617b9e',{step:129})+k.hills(155,23,'#394c72',{step:80})+
 rect(0,156,800,124,ocean)+k.glitter(527,157,65,'#ffe6af',46,.84)+k.ripples(159,62,'#89d5ff',.33)+
 path('M0 114L57 103 113 146 169 145 221 155 277 180 319 190H0Z','#243958')+
 path('M800 89L733 112 706 146 658 155 618 177H800Z','#263d61')+
 path('M800 127L748 146 699 180 653 185 634 193H800Z','#182746')+
 beacon(k)+lamp+lit(181,80,41,'#ffcc77',.76)+
 path('M0 154L37 149 93 162 146 151 212 158 251 181 296 201 0 204Z','#172742')+
 repeat(14,j=>oval(15+j*20,199+Math.sin(j)*5,17,7,'#1a2c48'))+
 k.wrap(405+drift({p:k.progress},60),184,'<path d="M-32 0H31L19 8H-20Z" fill="#152440"/><path d="M0-46V-3H-24ZM4-35L24-4H4Z" fill="#f4dbb7"/><path d="M0 9L-18 14 3 16 16 12Z" fill="#e7ceac" opacity=".25"/>')+
 repeat(8,j=>line(`M${13+j*95} ${224+j%3*19}q15 -4 32 0t27 0`,'#77bbde',1.4,'opacity=".52"'))+
 path('M0 242L40 237 105 256 146 254 202 280H0Z','#111d34')+
 repeat(22,j=>line(`M${j*5} 266l${j%4*5-9} -${12+j*9%38}`,'#243d50',3))
}
const GLASS={dawn:['#8f7fa0','#ffcfa0'],day:['#86b9cf','#eee6cb'],dusk:['#653f59','#d87b58','#f9bd72'],night:['#10183a','#42365c']}
const SUN={dawn:'#ffe2b8',day:'#fff3c8',dusk:'#ffe4a0',night:'#f3ecd0'}
/** 黑胶茶室. The lamplight stays; the hour shows through the window, the task on the label. */
export function recordRoom(k,{at,disc}){
 const {grad,repeat,rect,line,path,oval,circle,lit,wrap}=k
 const g=(...colors)=>grad(colors,{lit:true})
 const ring=(x,y,r,c,w)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`
 const window=rect(304,0,375,196,g(...GLASS[at]))+lit(519,102,105,'#ffdd7d',at==='night'?.18:.5)+
 `<circle cx="519" cy="102" r="${at==='night'?24:37}" fill="${SUN[at]}"/>`+
 repeat(21,j=>{const h=23+(j*29%55),x=304+j*18;return rect(x,192-h,19,h,'#553542')+repeat(3,m=>rect(x+4,200-h+m*7,6,3,j%2?'#f7ad67':'#846051'))})+
 repeat(4,j=>rect(301+j*125,0,7,193,'#402633'))+rect(302,65,378,5,'#452731')+rect(294,183,398,12,'#341e1d')
 return rect(0,0,800,280,g('#281a21','#60392a'))+window+
 repeat(2,j=>wrap(13,89+j*93,repeat(18,n=>{const h=48+n*13%29;return rect(n*13,-h,12,h,['#9d5131','#614342','#b88b5e','#38615c','#75332d'][n%5])+line(`M${n*13+3} -13h6m-6 -4h6`,'#efbd76',1.5)})+rect(-15,0,270,9,'#2c1819')+rect(-15,0,270,2,'#ae6240')))+
 tabletop(k)+
 wrap(282,0,line('M0 0V52','#211922',3)+lit(0,97,87,'#ffb54f',.63)+circle(0,87,15,'#ffde8f')+path('M-48 86Q-30 53-7 53H7Q36 56 48 86Z','#26463e')+line('M-47 86H47','#d6a361',3))+
 speaker(k)+
 deck(k,disc)+
 china(k)+
 foliage(k)
}
export function garden(k){
 const {path,line,repeat,oval,circle,rect}=k
 return courtyard(k)+path('M0 237Q35 173 107 193T226 218L262 250H0Z','#637546')+
 oval(114,227,97,19,'#42583f')+oval(114,224,89,16,'#739c96')+
 repeat(7,i=>line(`M${42+i*17} ${221+i%3*6}h26`,'#cbdac4',1.4))+
 repeat(9,j=>k.wrap(32+j*21,236+Math.sin(j*.42)*9,
    oval(0,0,14,6+j%4,'#535f59')+oval(-1,-2,12,5+j%3,'#828677')+line('M-8 -4l6 -1','#b8b7a0',1)))+
 repeat(5,j=>k.bush(27+j*33,205-j%2*9,32,18,['#596e39','#789351','#ad6531'][j%3]))+
 repeat(5,j=>k.lotusLeaf(55+j*26,221+Math.sin(j)*7,10,'#527b55'))+
 repeat(4,j=>k.wrap(313+j*32,228-j*11,
   oval(0,2,20-j*2,6,'#766f60')+oval(-1,-1,20-j*2,5,'#aaa18a')+line('M-10 -3l8 -1','#d4cab1',1.4)))+
 repeat(7,j=>line(`M${285+j*12} 165v30`,'#9a744f',3))+line('M283 170h77m-77 15h77','#705236',3)+
 k.wrap(195,218,rect(-6,-37,12,37,'#827f72')+rect(-14,-43,28,9,'#9e9b87')+rect(-11,-63,22,20,'#68665b')+rect(-7,-60,14,14,'#ffe19d')+line('M0-60v14m-7-7H7','#866747',1.5)+k.eave(0,-64,26,14,'#656a62')+circle(0,-82,5,'#817f70'))+pondDetails(k)
}

function speaker(k){
 const {rect,oval,circle,line,path,repeat,grad,wrap}=k
 const cone=(y,r)=>wrap(56,y,
  circle(0,0,r+3,'#1b1216')+circle(0,0,r,grad(['#d3a16b','#614435','#c59154']))+
  circle(0,0,r-2,'#1d181b')+circle(0,0,r-5,grad(['#18151a','#594944','#252129'],{across:true}))+
  circle(0,0,r-8,grad(['#17161c','#383239','#655652']))+
  circle(0,0,r*.34,grad(['#867670','#322b2c','#16161c']))+
  repeat(4,j=>circle(Math.cos(j*1.57+.78)*r*.91,Math.sin(j*1.57+.78)*r*.91,1.15,'#c69e75')))
 return wrap(53,106,oval(59,124,61,6,'#221414','opacity=".85"')+
 path('M8 4L44-7H132L104 4Z','#c28257')+path('M104 4L132-7V93L104 124Z',grad(['#65321f','#3e241a'],{across:true}))+
 repeat(5,j=>line(`M${106+j*5} ${5-j*2}v${112-j*4}`,'#bd754b',.8,'opacity=".42"'))+
 rect(8,4,96,120,grad(['#ac6e46','#693722','#3d2118']),'rx="3"')+
 rect(14,9,84,111,'#241d1c','rx="4"')+
 repeat(22,j=>line(`M18 ${13+j*5}h77`,'#544441',.6))+
 cone(36,18)+cone(86,30)+rect(82,111,10,4,'#e4ae64'))
}
function beacon(k){
 const fade=k.grad([['#fff9d6',.67],['#ffecae',.24],['#fff6c8',0]],{across:true,lit:true})
 return k.wrap(181,80,`<g class="beacon"><path d="M0 -3L327 -37V36L0 3Z" fill="${fade}"/></g><g class="beacon-flash">${k.lit(0,0,75,'#fff6cb',.9)}</g>`)
}
function deck(k,disc){
 const {path,rect,oval,line,circle,grad,repeat,wrap}=k
 const metal=grad(['#735544','#ffe4ad','#b58b5f','#5b4637'],{lit:true})
 const wax=grad(['#48403f','#191920','#24222a','#101015'],{across:true,lit:true})
 const label=grad(disc.tag==='编程'?['#3a9585','#11524d']:[disc.label,mix(disc.label,'#0d1512',.5)],{lit:true})
 const tonearm='M514 165L506 186Q504 194 494 196L449 204'
 const ring=(r,color,w)=>`<circle r="${r}" fill="none" stroke="${color}" stroke-width="${w}"/>`
 const record=circle(0,0,105,wax)+repeat(25,j=>ring(32+j*2.85,j%6?'#4a4245':'#635552',j%6?.65:1.2))+
 '<path fill="#fae9cb" opacity=".13" d="M-98-35A104 104 0 0 1-65-81L-18-22-27-10ZM98 35A104 104 0 0 1 65 81L18 22 27 10Z"/>'+
 '<g class="platter">'+circle(0,0,29,label)+ring(26,'#ebc591',1.6)+ring(14,'#edcf97',.8)+
 line('M-11-17Q0-24 11-17','#f1c997',3)+repeat(5,j=>circle(-8+j*4,19,1.1,'#efcc90'))+'</g>'+
 circle(0,0,5,metal)
 return oval(397,254,187,7,'#271519','opacity=".48"')+
 rect(242,245,39,12,'#261b19','rx="4"')+rect(518,245,39,12,'#261b19','rx="4"')+
 rect(218,232,360,19,grad(['#ab5930','#66311e','#3a201b']),'rx="4"')+
 path('M218 233L262 150H545L578 233Z',grad(['#c7814b','#774223']))+
 repeat(11,j=>line(`M${262-j*3.9} ${149+j*8}q80 -4 149 0t${130+j*7} 0`,'#532c24',.85,'opacity=".5"'))+
 line('M221 234H575','#d59352',2)+line('M222 247H574','#2a1917',2)+
 oval(373,193,115,45,'#17171b')+oval(373,190,114,44,metal)+oval(373,188,112,43,'#241e20')+
 wrap(373,187,record,[1,.38])+
 oval(517,167,20,10,'#362522')+oval(517,163,18,9,metal)+oval(517,161,11,5,'#3b2c24')+
 line('M515 170L506 191 450 210','#3d251e',6)+line(tonearm,'#443430',7)+line(tonearm,metal,5)+line(tonearm,'#fff1c9',1.1)+
 path('M433 203L454 197 459 204 437 211Z','#211d1d')+line('M437 204L451 200','#c59459',2)+circle(436,210,1.7,'#eb5935')+
 '<g class="map-prop" data-prop="tonearm"><title>点击唱臂：暂停 / 继续</title><path d="M500 150H538V178L508 204 440 218 430 200 492 186Z" fill="transparent"/></g>'+
 [504,529,553].map((u,j)=>oval(u,221,8,4,'#35231b')+rect(u-7,214,14,7,metal)+oval(u,214,7,3.2,'#f1c281')+line(`M${u} 214l${j*3-4} -2`,'#593a27',1.4)).join('')+
 rect(477,238,52,7,'#251b1c','rx="2"')+repeat(11,j=>rect(480+j*4.2,240,2.5,3,j<8?'#e7b966':'#75452b'))+
 circle(548,241,2.5,'#ffc55e')+k.lit(548,241,9,'#ffc55e',.57)
}
function foliage(k){
 const {wrap,line,path,oval,grad,repeat}=k
 const colors=[['#203e37','#467153'],['#36583e','#91a550'],['#264f45','#5d926d']]
 const fills=colors.map(pair=>grad(pair,{lit:true,across:true}))
 return wrap(732,169,oval(1,47,34,6,'#452522','opacity=".6"')+
 oval(0,0,36,8,'#42271d')+
 [-68,51,27,-28,2,68,-51,39,-14].map((a,j)=>{
  const len=[66,78,103,87,114,56,79,66,74][j]
  return `<g transform="rotate(${a}) scale(1 ${len/100})">`+
  line('M0 0Q-6-24 0-46','#6e8950',2.5)+
  path('M0-22C-22-38-23-75 5-100C17-74 22-49 0-22Z',fills[j%3])+
  path('M0-22Q-10-55 5-100Q-25-72-18-49Z','#aec16d','opacity=".22"')+
  line('M0-19Q-8-53 4-95','#c4cb78',1.15,'opacity=".67"')+
  repeat(4,n=>line(`M-3 ${-40-n*10}l11 -11m-11 11l-10 -8`,'#c0ce8c',.9,'opacity=".45"'))+'</g>'
 }).join('')+
 path('M-36 0Q0 8 36 0L28 43Q0 53-28 43Z',grad(['#a45832','#dc8a4d','#7c3627','#532a24'],{lit:true,across:true}))+
 path('M-39-4Q0 5 39-4V6Q0 15-39 6Z',grad(['#f7ae61','#ad542d']))+
 line('M-32 18Q0 26 32 18M-31 22Q0 30 31 22','#e4a96b',1.4)+
 line('M-26 42Q0 49 26 42','#55271e',2))
}

function tabletop(k){
 const {grad,rect,path,line,repeat,oval}=k
 const wood=grad(['#643828','#a8613d','#9a5235','#73371f'],{lit:true})
 return rect(0,166,800,114,wood)+
 line('M0 166H800','#361f1b',4)+line('M0 169H800','#dda16b',1.4)+
 repeat(16,j=>{const x=j*85-240,u=410+(x-410)*.6
 return line(`M${u} 169L${x} 280`,'#4f2b20',1.5,'opacity=".48"')+
 line(`M${u+2} 169L${x+3} 280`,'#e5a767',.9,'opacity=".46"')+
 repeat(5,n=>{const x0=x+n*14+5,d=410+(x0-410)*.6
 return line(`M${d} 169q${(x0-d)*.44+n*2} 48 ${x0-d} 110`,n%2?'#f3b37e':'#4f201c',.8,'opacity=".22"')})})+
 path('M322 171H563L660 280H190Z','#fac378','opacity=".1"')+
 path('M256 175H545L588 252 564 263H175Z','#351914','opacity=".57"')+
 path('M83 201L184 208 146 241H0V222Z','#331921','opacity=".57"')+
 oval(617,237,61,12,'#4a2118','opacity=".46"')+
 path('M692 202L747 197 800 217 760 232 706 217Z','#411e15','opacity=".54"')+
 rect(0,275,800,5,'#4c271c')+line('M0 274H800','#c78150',2)
}
function china(k){
 const {wrap,oval,grad,path,line,lit}=k
 return wrap(638,230,oval(-1,6,49,8,'#341815','opacity=".9"')+
 oval(0,3,48,9,'#a26545')+oval(0,0,49,10,'#e3bd8b')+oval(0,-1,44,8,'#ffe1ac')+
 oval(0,-1,34,6,'#c79266')+oval(-2,0,24,5,'#6c402b')+
 line('M23-33C54-46 46-14 23-12','#c09065',7)+line('M23-35C53-47 46-17 23-14','#ffe6bf',4)+
 path('M-29-39H29Q29-8 15-2Q0 3-15-2Q-29-8-29-39',grad(['#976045','#f2c586','#fff0cb','#d9a973'],{lit:true,across:true}))+
 line('M-27-27Q0-18 27-27','#a65c3b',2)+oval(0,-39,29,7,'#fff2d1')+
 oval(0,-39,26,5.5,'#743e28')+oval(0,-38,24,4,'#43231d')+line('M-18-39q9-3 19-2','#b77f50',1.4)+
 k.smoke(-7,-46,1)+k.smoke(8,-44,.72))
}

function courtyard(k){
 const {wrap,oval,path,line,repeat,rect}=k
 // Broken light falls across the moss. Keep the raked gravel clear.
 return repeat(2,i=>wrap(455+i*148,217+i*27,
  repeat(24,j=>oval(Math.cos(j*2.4)*(20+j%6*4),Math.sin(j*2.4)*6,2+j%3,.9,j%2?'#8b9d57':'#5c7b48'))))+
 repeat(7,j=>wrap(285+j*12,170,line('M-2 -1l4 3m-4 0l4 -3M-2 14l4 3m-4 0l4 -3','#514335',1.3)))+
 wrap(727,251,oval(0,1,23,6,'#344e45')+oval(0,-1,19,5,'#8eb9b0')+
  oval(2,-1,9,2,'none',`stroke="${k.tone('#bde0ca')}" stroke-width=".9"`)+
  line('M3 -1q1 -8 5 -10','#d4eee0',1.8)+
  path('M6 -14L55 -27V-20L6 -8Z','#738b42')+line('M6 -14L55 -27','#c5cb7c',1.5)+
  line('M20 -19l2 7M42 -25l2 7','#455735',2)+oval(6,-11,2,3,'#384029'))+
 repeat(14,i=>wrap(691+i*7,229+Math.sin(i*2.3)*6-i*.82,path('M0 0Q-1-6-6-9L0-4L4-12L2 0Z',i%3?'#879949':'#b5ad56')))+
 wrap(365,249,oval(0,3,32,2,'#382920','opacity=".45"')+
  rect(-28,1,57,2,'#b67f48')+line('M-12 -9Q-5 -13 5 -9M-10 -4H5','#777360',1.2)+
  path('M-13 -10L-24 -15L-19 -8L-12 -5Z','#41433d')+rect(-8,-15,5,3,'#534b3d')+
  path('M13 -7H24L22 0H15Z','#e6d7b3')+oval(18.5,-7,5.5,1.5,'#829454')+line('M15 -3H22','#729496',1.3))
}
function pondDetails(k){
 const {wrap,oval,path,line,repeat}=k
 return [[95,224,0],[132,231,1]].map(([x,y,d])=>wrap(x,y,
  path('M-10 0Q-6 -4 4 -1L10 -3L8 0L10 3L4 1Q-6 4-10 0Z','#fff1d2')+
  oval(-6,0,2.5,2,'#da5328')+oval(.5,-.5,2,1.3,'#ea8741')+line('M-15 4h11m5 1h12','#b2d2b9',.9),[d?-1:1,1])).join('')+
 repeat(7,i=>wrap(24+i*23,202+Math.cos(i*4)*5,path('M0 0L-5-12L0 -6L5-17L3-4L11-9L5 0Z','#91aa54')))+
 line('M189 211H201M186 214H204M190 185V209M181 175H208','#bcb595',1.5)+
 k.lit(195,165,28,'#ffd583',.16+.46*k.lamp)
}
