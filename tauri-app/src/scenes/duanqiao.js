/** 断桥: the bridge itself, and the lake under snow. */
import {drift} from './kit.js'
// Long causeway, low parapet and a single short barrel vault.
export function brokenBridge(k,x,y,s,winter){
 const {path,line,wrap,repeat,grad,rect}=k
 const stone=winter?['#748498','#526175','#37475a']:['#c6bfac','#afa890','#887f73']
 const cap=winter?'#f7fcff':'#e4dfcd'
 const profile='M-200 -8L-29 -30Q0 -34 29 -30L200 -8'
 const body=profile+'V0H25A25 24 0 0 0 -25 0H-200Z'
 const inside=path('M-25 0A25 24 0 0 1 25 0H14A20 21 0 0 0 -25 0Z',grad(['#1c2a38','#49566a']))
 const joints=repeat(6,j=>{
  const d=3+4*j,u=Math.min(197,(29-d)*7.6+22)
  const edge=d>=24?0:Math.sqrt(1-(d/26)**2)*27
  return repeat(2,i=>wrap(0,0,line(`M${edge} -${d}H${u}`,stone[0],.64,'opacity=".65"')+
   repeat(Math.floor((u-edge)/13),n=>line(`M${edge+4+(j%2)*5+n*13} -${d}v3.5`,stone[0],.62)),[i?1:-1,1]))
 })
 const rim=line('M-26 0A26 25 0 0 1 26 0',stone[0],3.6)+repeat(17,j=>{
  const a=j*Math.PI/16
  return line(`M${24*Math.cos(a)} ${-23*Math.sin(a)}l${4*Math.cos(a)} ${-4*Math.sin(a)}`,stone[2],.82)
 })
 const rail=wrap(0,-4,line(profile,stone[1],3)+line(profile,cap,1.5))+
 repeat(33,j=>{const u=j*12.4-198.4;return rect(u,-37+Math.abs(u)*.124,1.65,6,stone[0])})
 return wrap(x,y,inside+path(body,grad(stone))+joints+rim+
 line(profile,stone[2],2.8)+line(profile,cap,winter?2.4:1.4)+rail+
 line('M-198 0H-26M26 0H199',stone[2],1.6),s)
}

function winterWood(k,x,y,size,lean,depth,color){
 const {rnd,wrap,line}=k
 let wood='',frost=''
 function fork(u,v,a,len,d){
  const end=u+len*Math.cos(a),top=v+len*Math.sin(a)
  const bend=rnd(-.15,.15)*len
  const curve=`M${u.toFixed(1)} ${v.toFixed(1)}Q${((u+end)/2+bend).toFixed(1)} ${((v+top)/2).toFixed(1)} ${end.toFixed(1)} ${top.toFixed(1)}`
  const width=.52+d*d*.255
  wood+=line(curve,color,width)
  if(d>0)frost+=wrap(0,-width*.31,line(curve,'#f4faff',width*.42))
  if(!d)return
  fork(end,top,a+rnd(-.32,.23),len*rnd(.62,.89),d-1)
  fork(end,top,a+(rnd()<.5?1:-1)*rnd(.43,1),len*rnd(.42,.77),d-1)
  if(d>=3)fork((end+u)/2+bend/2,(top+v)/2,a+rnd(-1.2,1.2),len*.68,d-2)
 }
 fork(0,0,lean,46,depth)
 return wrap(x,y,wood+frost,size)
}

export function winterLake(k,x){
 const {path,line,repeat,rect,grad,wrap,oval,rnd,mirror}=k
 const sky=k.dark?k.sky(155)+k.moon(362,55,19,x.moon):rect(0,0,800,156,grad(['#bbcee6','#eef3fa','#d8e5f4']))
 const ridge=k.hills(126,28,'#b5c8de',{step:110})+k.hills(137,21,'#9fb5cb',{step:78})+k.mist(127,57,.74)
 const far=path('M0 153Q70 124 154 136T287 146Q338 141 359 152Q488 144 573 149T800 122V157H0Z','#8099b2')+
 repeat(99,j=>{
  const x=j*8.2,h=(x<238?17:5)+(x>617?20:0)
  const y=153-rnd(1,h)
  return oval(x,y,12,7,'#849cb5')+oval(x-1,y-3,11,5,'#cbd9e8')
 })
 const lake=rect(0,153,800,128,grad(['#c1d2e5','#9fb9d5','#536e91']))
 const island=path('M0 148L136 145 260 151 308 158V165H0Z','#64758a')+
 path('M0 146L130 140Q233 151 303 153L307 157L0 151Z','#f3f7fc')+
 repeat(14,j=>winterWood(k,j*15,147,rnd(.26,.54),rnd(-1.9,-1.25),4,'#627995'))+
 wrap(213,153,rect(-34,-4,68,4,'#34475a')+repeat(6,j=>rect(j*12-31,-24,2.5,20,'#364960'))+
 line('M-31 -11H30M-31 -8H30','#627183',1.6)+k.eave(0,-24,42,15,'#42566d',true)+
 path('M-42-27Q-21-25 -12-40H12Q21-25 42-27Q28-21-42-27Z','#f4f9ff')+
 line('M-41 -27Q0 -20 41 -27','#465974',1.7))
 const bank=path('M656 157L800 140V167H655Z','#6c8196')+
 repeat(11,j=>winterWood(k,687+j*12,153,rnd(.24,.59),rnd(-1.85,-1.13),4,'#72879a'))+
 path('M670 153Q748 149 800 142V148L665 160Z','#eef5ff')
 const bridge=brokenBridge(k,483,165,.97,true)+
 [[-146,.5],[-91,.53],[-84,.49],[-20,.56],[35,.53],[47,.57],[122,.46]].map(([u,s],i)=>
 k.person(483+u,133+Math.abs(u)*.124,s,i===4?'#a33c46':'#314456')).join('')
 const fence=repeat(13,i=>{
  const t=i/13,u=411-402*t**1.65,v=169+85*t,h=2+16*t
  const next=(i+1)/13
  return line(`M${u} ${v}v-${h}Q${u-330*t**.65/13} ${v-h+4} ${411-402*next**1.65} ${169+85*next-2-16*next}`,'#425872',.65+t)+
  line(`M${u} ${v+1}l-2 ${h*.77}`,'#516782',1,'opacity=".54"')
 })
 const skiff=wrap(309+drift(x,30),186,oval(0,5,28,3,'#66839e')+path('M-29-6Q-10 1 25-3L17 4H-17Z','#34485b')+line('M-28-6Q-10 0 25-3','#f5f9ff',2))
 const shore=path('M0 162Q92 202 272 280H0Z','#f3f8ff')+
 path('M0 178L182 280H0Z','#bdcde1')+
 repeat(37,i=>oval(rnd(0,115),rnd(234,280),rnd(2,7),1.4,'#dfeaf6'))+
 snowySeat(k)
 const frame=winterWood(k,-50,195,1.42,-1.18,7,'#364c67')+winterWood(k,-26,59,1.69,-.37,7,'#405776')+
 winterWood(k,4,7,1.52,.24,6,'#4f6581')
 return sky+ridge+far+k.mist(145,38,.58)+lake+mirror(far,154,.18,.68)+
 mirror(island+bank+bridge,165,.34,.66)+rect(458,153,50,12,grad(['#c1d2e5','#bdcfe2']))+island+bank+bridge+
 k.ripples(165,77,'#ecf7ff',.31)+fence+skiff+shore+frame+k.snowfall(53)
}

function snowySeat(k){
 const {line,path,grad}=k
 const iron='#263952',snow='#fafcff'
 // The far end recedes along the embankment. Seat depth points toward the lake.
 return path('M38 228L68 220L174 258L132 276L13 232Z','#738ca9','opacity=".47"')+
 line('M43 228Q44 207 58 211L68 221M46 224L66 220',iron,3)+
 line('M132 271Q134 241 153 243Q164 244 170 259M132 271L170 259',iron,4.3)+
 line('M48 222L137 262','#50637b',3)+
 path('M44 211L68 204L172 233L135 248L45 216Z',iron)+
 path('M44 209L68 201L173 229L172 235L136 244L44 214Z','#c4d7ee')+
 path('M44 209Q53 201 68 201L169 228Q178 230 165 234L135 242Z',snow)+
 line('M43 205Q58 192 67 205M134 232Q152 210 167 224L170 234',iron,3.6)+
 line('M137 227Q152 211 165 222',snow,3)+
 path('M37 190L128 213L136 245L44 214Z',grad(['#4d6280','#23364d']))+
 line('M41 200L131 225M43 207L133 235','#8da1b6',1.5)+
 line('M43 193L49 218M121 214L130 249',iron,3.3)+
 path('M34 192Q34 186 43 187L126 207Q135 209 132 217L126 216Q121 215 119 213L47 195Q40 195 34 192Z',snow)+
 line('M38 229h9M128 273h10M166 260h7','#d7e4f6',2)
}
