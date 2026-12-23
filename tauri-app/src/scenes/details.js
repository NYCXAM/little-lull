/** Small things laid over a scene or a widget: grass and flowers, snow, steam, raindrops, stars. */
import {fir} from './trees.js'
import {makeKit} from './kit.js'
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const line=(d,c,w=1,o=1)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" opacity="${o}" fill="none" stroke-linecap="round"/>`
const dot=(x,y,r,c,o=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`
const at=(x,y,k,s)=>`<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`
const leaf=(x,y,a,c,s=1)=>`<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 0Q-9-10 0-22Q8-12 0 0" fill="${c}"/>`
const flower=(x,y,k,c)=>at(x,y,k,repeat(5,i=>leaf(0,0,i*72,c,.68))+dot(0,0,3,'#ffd777'))
const star=(x,y,r)=>at(x,y,r,'<path d="M0-6L1-1 5 0 1 1 0 6-1 1-5 0-1-1Z" fill="#fff1bf"/>')
const grass=(x,y,k,c)=>at(x,y,k,leaf(0,0,-48,c,.75)+leaf(0,0,8,c)+leaf(1,0,55,c,.6))
const light=(x,y,r,c)=>dot(x,y,r,c,.05)+dot(x,y,r*.66,c,.09)+dot(x,y,r*.33,c,.15)
const water=(x,y,w,h,n,c)=>repeat(n,i=>line(`M${x+i*79%w} ${y+i*31%h}h${3+i*7%18}`,c,1+i%2*.5,.15+i%5*.09))
const steam=(x,y)=>at(x,y,1,repeat(3,i=>line(`M${i*14} ${-i*3}q-8-12 0-22t${i*4-5}-${13+i*6}`,'#fffaf1',1.8,.36)))
const maple=(x,y,a,s,c)=>`<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 7V0L-10-3-6-4-9-11-3-7 0-16 3-7 9-11 6-4 10-3 1 0Z" fill="${c}"/>`
const drops=(x,y,w,h,n)=>repeat(n,i=>at(x+i*73%w,y+i*37%h,.4+(i%5)/5,dot(0,1,2.6,'#22374e',.3)+line('M-1 1q0 2 2 1','#e0f2ff',1,.9)+line('M0-2v-4','#cde2fb',.8,.45)))

const overlay=art=>art?`<g pointer-events="none">${art}</g>`:''
/** On top of each theme's widget, by theme id. */
const ON_WIDGET=[

 repeat(9,j=>grass(39+j*7,250+j%3*4,.35+j%3*.12,'#67904b'))+flower(51,241,.46,'#ffdd99')+flower(74,246,.38,'#fff6de')+light(160,83,26,'#ffda74'),
 repeat(7,j=>at(90+j*20,88+Math.sin(j*.52)*5,1,`<path d="M-8 0h16L0 10Z" fill="${j%2?'#c46438':'#fff0ba'}"/>`))+line('M82 88Q150 98 218 88','#fff5c7',1.3),
 star(185,95,.85)+star(204,81,.56)+water(100,203,114,18,16,'#c1eef8'),
 repeat(6,j=>line(`M${62+j*6} 190q21 37 56 38`,'#fce1a0',.8,.26))+star(247,78,.85),
 flower(195,280,.83,'#ffb6bb')+flower(215,276,.48,'#ffd4c6')+water(80,271,114,17,14,'#fff7c8'),
 leaf(194,61,72,'#669442',.82)+leaf(196,61,110,'#89ac47',.7)+repeat(6,j=>dot(209+j*2,201-j*9,2+j%3,'#fffed2',.58)),
 drops(67,40,175,46,40)+light(258,183,31,'#ffbb59'),
 repeat(22,j=>dot(88+j*41%143,75+j*7%42,1+j%3*.5,'white',.73))+water(195,225,52,16,11,'#fff'),
 maple(105,209,53,.7,'#ae3823')+maple(129,219,101,.54,'#e58c36')+maple(62,230,78,.7,'#cb5635'),
 star(187,63,1)+star(111,89,.75)+repeat(6,j=>dot(130+j*12,201,2.2,j<4?'#94ede6':'#476481'))
]
export const widgetDetails=theme=>overlay(ON_WIDGET[theme])
function pines(x,y,s,snow=false){
 const kit=makeKit({phase:snow?'dusk':'day'})
 return fir(kit,x,y,s*133,snow?'#243849':'#214c3a',snow)
}
const gulls=(x,y,c)=>repeat(4,i=>at(x+i*21,y+[0,-9,-4,4][i],1-i*.09,line('M-9 0Q-3-4 0 1Q4-5 10-2',c,1.7)))
const twig=(c,fall)=>line('M-3 14Q80 28 142 10T254 8M51 22Q116 45 131 75M99 40L146 36M175 8Q224 44 260 37',c,5)+
 repeat(64,i=>{const x=i*43%278,y=11+Math.sin(x/49)*10+i*17%37
 return fall?maple(x,y,i*47,.65+i%4*.25,['#953629','#be4828','#df742b','#efad48'][i%4]):leaf(x,y,i*47,['#375d46','#67824d','#96a856'][i%3],.75+i%5*.16)})
const books=repeat(5,i=>`<g transform="translate(${34+i*23} 0)"><rect y="${181+i%3*12}" width="22" height="${99-i%3*12}" rx="3" fill="${['#65362b','#3c5550','#98604a','#624638','#3c4948'][i]}"/>${line('M3 231h16M3 237h16M3 268h16','#dec188',1.5)}</g>`)
/** On top of each theme's landscape, by theme id. Themes left empty are complete without. */
const ON_SCENE=[

repeat(14,j=>grass(12+j*20,248+Math.cos(j)*12,1+j%3*.45,'#285745'))+
 repeat(21,j=>flower(19+j*14,236+Math.cos(j*9)*16,.28+j%3*.09,j%2?'#ffcc74':'#fff7ce'))+light(520,150,44,'#ffd287')+water(556,215,118,22,21,'#e2efca'),
 '<path d="M0 159L31 149 55 74 106 71 123 120 154 127 184 151Z" fill="#b8542e"/><path d="M55 74L91 74 74 132 25 154Z" fill="#e28a48"/>'+
 line('M51 91h59M45 106h69M40 122l78-2','#753929',2,.5)+repeat(12,j=>line(`M${220+j*14} ${200+j*6}q46 -9 80 1`,'#f3a255',1.2,.55))+
 repeat(7,j=>grass(38+j*23,240+12*Math.sin(j),1+j%3*.6,'#b76939'))+gulls(342,86,'#814531'),
 '', '', '', '',
 drops(283,19,467,180,96)+line('M42 0V64M150 0V95','#b09a79',2)+
 at(42,68,1,'<path d="M-24 0Q0-32 24 0Z" fill="#d49457"/>'+dot(0,5,9,'#fff0bd')+light(0,5,52,'#ffab57'))+
 at(150,96,.76,dot(0,5,11,'#ffe4a5')+light(0,5,50,'#ffab57'))+at(5,38,.65,books)+steam(599,187),
 '<path d="M0 154L111 44 208 142 266 84 354 149 320 150 294 144 230 161 120 166 0 180Z" fill="#485978"/><path d="M60 95L111 44 168 102 123 78 128 94 104 74 87 95 92 78Z" fill="#a4b9d4"/><path d="M111 44L208 142 142 111Z M266 84L354 149 290 126Z" fill="#354869"/><path d="M227 123L266 84 300 109 271 99 266 109 256 101Z" fill="#9bb1cc"/>'+
 repeat(12,j=>pines(j*22,207+12*Math.sin(j),.39+(j*7%5)*.07,true))+repeat(6,j=>pines(j*35,225+12*Math.sin(j),.68+(j*7%5)*.14,true))+'<path d="M0 216Q112 193 282 242L310 280H0Z" fill="#a0b3ca"/><path d="M0 216Q112 193 282 242Q178 222 125 233T0 248Z" fill="#cddbee"/><path d="M0 262Q100 235 180 253T310 280H0Z" fill="#879fbf"/>'+
 repeat(90,j=>dot(j*137%800,j*67%268,.6+j%3*.64,'white',.65))+steam(430,244)+steam(556,252)+light(719,159,56,'#ffaf54'),
 twig('#52342b',true)+line('M75 23V78','#69412b',2)+at(75,104,1,'<rect x="-12" y="-32" width="24" height="64" rx="3" fill="#4d3128"/><rect x="-22" y="-27" width="44" height="54" rx="17" fill="#c84a2d"/>'+repeat(7,j=>line(`M-20 ${j*7-21}h40`,'#8a3424',1,.75))+light(0,0,35,'#ffa74e'))+repeat(11,j=>maple(45+j*41,254+j*13%24,j*71,.45+j%3*.2,j%2?'#d0602e':'#a42d1f')),
 '<rect x="24" y="31" width="206" height="157" rx="17" fill="#515b73"/><rect x="31" y="38" width="192" height="143" rx="12" fill="#18243e"/>'+
 repeat(26,j=>star(42+j*71%166,47+j*31%124,.22+j%4*.12))+dot(126,110,37,'#cb805a')+dot(119,101,29,'#eaae75')+
 '<ellipse cx="126" cy="110" rx="78" ry="13" transform="rotate(-20 126 110)" fill="none" stroke="#f9dc9d" stroke-width="5"/>'+
 repeat(8,j=>dot(43+j*22,208,4,j%3?'#455975':'#85f7e7'))+star(620,53,1)+star(724,80,.75)
]
export const sceneDetails=theme=>overlay(ON_SCENE[theme])
