/** A timber hall by the water, and 平湖秋月 which is built round it. */
import {drift} from './kit.js'
// Waterfront timber frame, tiled ridges and pierced screens.
export function hall(k,x,y,s,autumn){
 const {line,rect,wrap,path,repeat,circle,grad,lit}=k
 const timber=autumn?'#66352a':'#904330',trim='#d8ad6d'
 const roof=grad(['#55706c','#273e43','#394f4f'])
 const window=grad(k.dark?['#ffb65a','#ffe7a7','#ec9743']:['#87968b','#d6d4aa','#a2b596'],{lit:k.dark})
 const tiles=(h,w)=>wrap(0,h,
  path('M-92 -6Q-66 1 -34 -26H34Q66 1 92 -6Q81 5 0 4Q-81 5 -92 -6Z',roof)+
  repeat(33,i=>{const a=i-16;return line(`M${a*2.05} -25Q${a*3.12} -6 ${a*5} ${1-a*a*.017}`,'#9db2a5',.85,'opacity=".54"')})+
  line('M-92 -6Q-78 3 0 3T92 -6M-40 -29Q-36 -25 -29 -26H29Q36 -25 40 -29','#293d40',3)+
  line('M-86 -3Q-62 4 0 4T86 -3M-34 -27H34',trim,1.1)+
  repeat(25,i=>circle(i*6-72,4-(i-12)**2*.029,.85,'#b69666')),w)
 const frame=rect(-66,-52,132,52,timber)+repeat(8,i=>wrap(i*16-62,-45,
  rect(0,0,12,36,window)+line('M4 0V36M8 0V36M0 7H12M0 10H12M0 27H12M0 30H12','#734631',.95)+
  line('M0 0L6 7L12 0M0 36L6 29L12 36','#794f36',.8)))+
  repeat(5,i=>wrap(i*33-66,0,rect(-2.5,-51,5,51,'#623728')+rect(-2,-48,1,43,'#cc8553')+rect(-4,-5,8,5,'#aca18c')+path('M-10-50H10L4-43H-4Z',timber)))+
  rect(-72,-56,144,7,'#603927')+line('M-72 -51H72M-64 -8H64',trim,1.2)+
  (autumn?rect(-35,-73,70,21,timber)+repeat(12,i=>rect(-32+i*5.5,-70,3,12,window))+tiles(-73,.61):'')+
  tiles(-56,1)+rect(-14,-53,28,10,'#273835')+line('M-11 -51H11V-45H-11Z',trim,.8)+
  [-74,74].map(a=>wrap(a,-54,line('M0 0V25','#793b2c',1.5)+k.oval(0,14,5.6,8,'#cb5c35')+line('M-3 6H3M-3 22H3',trim,2)+lit(0,14,19,'#ff9a34',k.lamp*.8))).join('')
 return wrap(x,y,rect(-102,0,216,10,'#8b897b')+rect(-102,0,216,3,'#d6cdb3')+
  repeat(9,i=>rect(-99+i*25,10,6,10,'#716d61'))+frame+
  [-1,1].map(d=>wrap(0,0,line('M68 -11H100M68 -5H100','#c2b99e',2)+repeat(4,i=>rect(67+i*10,-14,3,14,'#d1cab7')),[d,1])).join(''),s)
}

export function autumnLake(k,shore,x){
 const {grad,rect,line,wrap,repeat,lit,path,rnd}=k
 const night=k.phase==='night'
 const house=hall(k,683,185,1.06,true)
 const trees=k.tree(788,182,114,['#bd502b','#e88635','#8d402c'])+k.tree(589,185,76,['#ca7633','#e7ae4b','#995327'])
 const ridge=shore(k,149)
 const lights=repeat(18,i=>{
  const x=[165,267,429,537][i%4]+rnd(-24,24),y=rnd(141,148)
  return lit(x,y,rnd(2,5),'#ffb965',.31)+k.circle(x,y,rnd(.45,1.25),'#ffdd92')+line(`M${x} 151v${rnd(1,7)}`,'#ffd582',1,'opacity=".55"')
 })
 const bank=path('M0 219Q63 237 94 236T218 282H0Z','#343f36')+
 k.tree(22,242,222,['#b8542d','#d99037','#97392b'])+
 repeat(21,j=>{const x=68+j*4.9,y=235+(x-68)**2*.0029
  return wrap(x,y,path('M0 0Q-1 -17 -10 -26Q0 -19 1 -6Q3 -26 9 -32Q5 -18 3 0Z',j%3?'#475337':'#8f7135'),rnd(.34,1.16))})+
 repeat(64,j=>{const x=rnd(-5,183),y=230+x*.26+rnd(-4,14);return k.oval(x,y,rnd(2,6),1.6,j%2?'#e1a345':'#ba512a')})
 return (night?rect(0,0,800,155,grad(['#101e3c','#384f77','#b39994'],{lit:true}))+k.stars():k.sky(155))+
 (k.dark?k.moon(365,61,27,x.moon)+lit(365,61,98,'#ffecb2',.26):k.sun(365,61,22))+
 '<g class="clouds">'+path('M214 72Q265 63 306 70Q343 67 373 75Q290 74 214 72ZM397 43Q425 36 472 42L511 44Z','#eee5d6','opacity=".24"')+'</g>'+
 k.hills(114,21,'#8494a3',{step:130})+k.hills(128,29,'#627e86')+k.mist(125,35,.55)+
 '<g opacity=".72">'+ridge+'</g>'+k.mist(144,23,.32)+
 (night?rect(0,149,800,132,grad(['#293f5c','#455674','#142941'],{lit:true})):k.water(149,'#416b76'))+
 k.mirror(ridge,149,.21)+k.mirror(trees+house,206,.36,.68)+(k.dark?lights:'')+
 k.glitter(365,151,62,'#fff0b7',48,.76)+lit(365,218,75,'#ffe3ab',.17)+
 k.ripples(152,81,'#dbeaf4',.26)+k.glitter(687,209,42,'#ffba64',29,.46)+
 trees+lit(682,161,108,'#ffac44',k.lamp*.36)+house+
 k.person(593,184,.93,'#eca450')+k.person(604,184,1,'#7398ac')+k.boat(252+drift(x,34),196,.8)+
 k.flock(74,'#bcc3ce')+bank+k.falling(10,i=>path('M0 0q5 -7 11 0q-7 5 -11 0Z',i%2?'#d55228':'#e59d37'),{from:0})
}
