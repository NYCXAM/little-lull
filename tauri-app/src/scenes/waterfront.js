/** West Lake from the water: shores, the three stone towers, 苏堤 and 曲院风荷. */
import {drift} from './kit.js'
import {hall as pavilion} from './pavilions.js'
import {stoneBridge} from './stone.js'

export function shore(k,y){
 const {repeat,rnd,oval,path}=k
 return path(`M0 ${y}q105-65 216-25t208 4t228-5t180 18v22H0Z`,'#365e57')+
  repeat(3,row=>repeat(155,j=>{
  const x=j*5.3+rnd(-3,3),cy=y-4-(2-row)*8-(2-row)*8*Math.sin(x*.012)**2-rnd(0,5)
  const colors=[['#65917c','#729581','#5b857a'],['#386f60','#457760','#498065'],['#315c54','#2d564e','#376858']][row]
  return oval(x,cy,rnd(5,12),rnd(4,10),colors[Math.floor(rnd(0,3))])
 }))
}
export function pools(k,x){
 const {grad,wrap,rect,lit,path,line,circle,oval,repeat,mirror}=k
 const night=k.phase==='night'
 const full=(1-Math.cos(x.moon*Math.PI*2))/2 // how much of the moon is lit, and so its image in the water
 const rock=grad(['#343a3b','#686a61','#c3b596','#e9daba'],{across:true})
 function tower(x,y,s){
 const art=wrap(x,y,path('M-23 0V-6L-17-12H17L23-6V0ZM-17-12L-13-19H13L17-12ZM-12-19Q-31-34-14-56H14Q31-34 12-19Z',rock)+
 path('M-23-56Q-16-62-9-62V-76H9V-62Q16-62 23-56ZM-18-76L-8-81Q-14-88-5-94Q-10-99-2-105L0-116 3-105Q11-98 5-94Q13-87 8-81L18-76Z',rock)+
 line('M-20-5H20M-17-12H17M-14-19H14M-22-56H22M-17-76H17M-6-94H6','#b3aa93',1.7)+
 line('M-18-9H18M-17-53H17M-12-74H12M-5-81H5','#343632',1.7)+rect(-5,-73,6,10,'#282929')+
 [-13,5].map((cx,j)=>oval(cx,-37,4+j*2,6.7,'#d0c097')+oval(cx,-37,3+j*2,5.4,'#262728')+(k.dark?lit(cx,-37,15,'#ff9b38',.88)+'<ellipse cx="'+cx+'" cy="-37" rx="2.6" ry="4" fill="#ffe493"/>':'')).join(''),s)
 return mirror(art,y,.44,.77)+art+oval(x,y,27*s,2,'#233e49','opacity=".7"')+line(`M${x-37*s} ${y+2}h${20*s}m${23*s} 1h${26*s}`,'#efefe0',1.4)
 }
 const hill=shore(k,139)
 return (night?rect(0,0,800,150,grad(['#0c2350','#245499','#5894bf'],{lit:true}))+k.stars():k.sky(151))+
 (night?k.moon(377,59,18,x.moon):k.sun(377,44,18))+
 k.hills(104,32,'#8aa5b0',{step:131})+k.hills(123,34,'#648382')+
 k.leifeng(587,103,.62,{rim:k.dark})+hill+
 (night?rect(0,139,800,141,grad(['#173459','#3167a4','#0d2d59'],{lit:true})):k.water(139,'#467c91'))+
 mirror(hill,139,.37,.85)+k.glitter(377,150,39,'#f7eed5',36,.68)+
 (night?lit(377,229,25,'#e9f6ff',.64*full)+'<ellipse cx="377" cy="229" rx="15" ry="12" fill="#e5f5ff" opacity="'+(.74*full).toFixed(2)+'"/>':'')+
 k.ripples(141,115,'#ccedff',.26)+tower(469,175,.46)+tower(677,187,.6)+tower(195,226,1.19)+k.boat(331+drift(x,24),160,.45)+
 k.ripples(192,34,'#bfdae6',.32)
}
function backdrop(k,y,x){
 return k.sky(y)+(k.phase==='night'?k.moon(478,51,22,x.moon):k.sun(478,51,20))+k.hills(y-54,34,'#95b7b8',{step:112})+k.hills(y-31,30,'#67928b')+k.mist(y-22,35,.67)+shore(k,y)+k.water(y,'#498489')+k.ripples(y+5,63,'#daeae4',.4)
}
export function causeway(k,x){
 const {path,repeat,tree,willow}=k
 const bank=path('M-5 160L364 174V190L0 209ZM582 175L800 168V191L582 189Z','#638254')+
 path('M0 171L360 177V184L0 191ZM582 178L800 175V181L582 184Z','#dfc593')+stoneBridge(k,471,189,.71,'spring')+
 repeat(8,j=>{const x=[13,102,198,287,337,615,707,794][j];return willow(x,174,j===0?158:65+Math.abs(x-470)*.17,{c:'#699a47',c2:'#a9c85b'})})+
 repeat(7,j=>tree([57,146,237,310,659,750,795][j],182,51+j%3*9,['#ee9ca4','#ffced0','#ffe8e1']))+
 k.person(462,149,.86,'#b63936')+k.person(476,149,.8,'#ebd8a3')
 return backdrop(k,149,x)+k.mirror(bank,198,.23,.58)+bank+k.ripples(210,29)+k.boat(557+drift(x,60),237,1.02)+k.flock(57)+
 k.falling(25,()=>path('M0 0q4-6 8-1q-4 5-8 1','#ffc6d2'),{from:0})
}
export function lotus(k,x){
 const {repeat,rnd,rect,line,path,wrap,grad,oval,circle}=k
 const hall=pavilion(k,646,154,.86,false)
 const corners=[[-6,166],[192,172],[272,192],[393,179],[453,194],[564,157]]
 const walk='M'+corners.map(p=>p.join(' ')).join('L')
 const rail=line(walk,'#493932',10)+line(walk,'#e2b783',5)+
  wrap(0,-15,line(walk,'#883729',2.7)+wrap(0,6,line(walk,'#ae5540',1.5)))+
  corners.map(([x,y],j)=>{
   if(!j)return ''
   const [u,v]=corners[j-1],n=Math.ceil((x-u)/22)
   return repeat(n,i=>wrap(x+(u-x)*i/n,y+(v-y)*i/n,
    rect(-2,3,4,10,'#543e32')+line('M0 -18V3','#893328',3)+
    rect(-2,-19,4,3,'#e9c292')+line('M-1-14V1','#c57245',.8)+
    line('M-6 13H7','#b3d6bb',.9)+line('M-1 15l2 8','#605747',2,'opacity=".42"')))
  }).join('')
 const pads=Array.from({length:92},()=>[rnd(-10,817),rnd(204,298)]).sort((a,b)=>a[1]-b[1])
 const greens=['#468060','#719d4e','#428464','#92ae57'].map(c=>grad([c,k.mix(c,'#0c493e',.58)]))
 const pink=grad(['#d94e76','#ffadc1','#fff3de'])
 const blossom=wrap(0,0,repeat(7,j=>wrap(0,0,path('M0 0Q-7 -7 0 -23Q8 -8 0 0Z',pink),1,`transform-origin="0 0" style="transform:rotate(${(j-3)*19}deg)"`))+
  oval(0,-4,4,2,'#f8bd43')+path('M0 0Q-12 0 -17 -9Q-7 -9 0 0Q6 -10 17 -9Q10 1 0 0Z',pink))
 return backdrop(k,143,x)+k.mirror(hall,171,.36)+
 path('M0 143L185 158V170H0ZM710 160L800 144V175H714Z','#54825a')+
 repeat(12,i=>k.bush(i<9?i*18:725+(i-9)*36,156,24,8+i%4*2,['#63874e','#86a657','#537d49'][i%3]))+
 k.willow(76,157,131)+k.willow(771,159,100)+hall+rail+
 k.person(363,182,1,'#f5ebe1','#ba3e33')+k.person(353,183,.88,'#71878b')+
 pads.map(([x,y],j)=>{
 const s=(y-156)/86
 const flower=j%7===0,bud=j%9===0
 const h=23+j%13
 return wrap(x,y,oval(1,4,23,6,'#205148','opacity=".35"')+
 path('M-1 0L-21 -3C-13 -11 12 -10 21 -4C35 5 6 10 -12 7Q-27 4 -23 0Z',greens[j%4])+
 line('M-19-3Q-7-10 11-7M0 0L14-4M0 0L-6 5M0 0L16 4M0 0L-4-6','#d8e5ad',.65,'opacity=".48"')+
 (j%4?'':oval(8,1,2,1.2,'#deeee4','opacity=".73"'))+
 (flower||bud?line(`M0 1q-3 -12 3 -${h}`,'#356844',1.5)+wrap(3,1-h,flower?blossom:path('M0 0Q-8 -6 0 -17Q8 -4 0 0Z',pink),.72+j%5*.075):''),s)
 }).join('')
}
