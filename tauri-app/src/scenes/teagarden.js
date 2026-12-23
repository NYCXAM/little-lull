/** 满陇桂雨: tea under the osmanthus. */
import {osmanthus} from './trees.js'
import {teaHouse,villageHouse} from './homes.js'

function visitor(k,x,y,s,side,coat,scarf,hair){
 const {path,line,oval,rect,circle,grad,wrap,mix}=k
 const cloth=grad([mix(coat,'#241724',.36),coat,mix(coat,'#fff2cb',.31)],{across:true})
 const skin='#edbc94'
 const face=oval(1,-42,6.7,7.9,skin)+path('M6-44L9-41 6-40Z',skin)+
 (hair?circle(-6,-48,4.3,'#32252a')+path('M-6-37Q-11-50 0-51Q6-52 8-46Q2-45-1-42L-3-34Z','#35242a')+
 line('M-9-44l6-4','#d59150',1.6):path('M-6-37Q-12-52 0-51L9-48 6-45H-1L-3-39Z','#30292c'))+
 circle(4,-43,.82,'#36272b')+oval(4,-40,1.6,.75,'#d98b71')+line('M5-38l1-.4','#984d42',.7)
 const chair=path('M-14-19H11V-15H-14Z','#613821')+line('M-10-16L-13 0M8-16L10 0M-11-7H9','#5f3828',3)+
 line('M-13-17L-16-35M-17-35H-6','#805231',3.2)+line('M-13-19H9','#c7844c',1.4)
 const legs=path('M-5-20Q6-23 15-18L17-3H10L7-13H-6Z','#283645')+
 path('M-4-18L9-16 8-3H2V-12L-6-14Z','#424958')+
 line('M4-2h6M13-2h7','#352c29',3.8)+line('M3 0h8m1 0h9','#e2cab0',1)
 const jacket=path('M-10-18Q-10-34-4-36L3-36Q10-31 8-20L-1-17Z',cloth)+
 path('M-5-35Q1-30 5-36L7-33 2-30 4-25-1-27Z',scarf)+
 line('M-6-18l2-7M-6-19l7-1',mix(coat,'#1b2032',.35),1)
 const hand=hair?line('M-2-29L6-22 16-30',coat,6)+circle(17,-30,2.7,skin)+
  path('M14-35H22L21-30H15Z','#e4ede3')+oval(18,-35,4,1.2,'#8e632c'):
  line('M-2-30L7-23 19-24',coat,6)+oval(20,-24,3.7,2,skin)
 return wrap(x,y,oval(0,1,21,3,'#293626','opacity=".42"')+chair+legs+jacket+face+hand,[side*s,s])
}
function tea(k){
 const {wrap,line,rect,path,oval,repeat,grad}=k
 const wood=grad(['#b27644','#56301e'])
 const cup=(x,y)=>wrap(x,y,oval(0,0,6.7,1.5,'#543526')+oval(0,-1,6,1.3,'#c9d8ce')+
 path('M-4-7H4L3-1H-3Z','#e7eadf')+oval(0,-7,4,1.2,'#a56d29')+line('M-3-4h6','#639890',.85))
 const pot=wrap(-7,-41,oval(0,2,14,2.7,'#634028')+
 line('M7-9Q20-13 15-6Q14-3 9-3','#854120',2.8)+path('M-8-4Q-14-6-17-13L-14-13Q-11-9-6-10Z','#9e532c')+
 path('M-8-12Q-16-4-7 0H7Q14-5 7-12Z',grad(['#b85f33','#67351e']))+oval(0,-12,8,2.1,'#b76538')+
 oval(0,-15,2.4,2,'#854623')+line('M-6-9l-1 3','#d68956',1.4)+k.smoke(-16,-16,.55))
 return wrap(442,263,
 path('M-120 2L-33-11 74-7 37 4-48 11Z','#35412b','opacity=".29"')+
 visitor(k,-74,-7,1.19,1,'#985248','#f8ca78',true)+visitor(k,68,-5,1.27,-1,'#3b6970','#d0dbb8',false)+
 repeat(2,j=>wrap(j?35:-35,0,path('M-4-35H3L4 0H-3Z',wood)+line('M-2-33V-3','#c18750',1.2)+rect(-5,-3,10,3,'#412719')))+
 line('M-36-13H35M-35-18L-18-33M36-18L19-33','#603823',3)+
 path('M-50-39H50V-32H-50Z',wood)+path('M-50-39L-42-46H42L50-39Z','#c08a57')+line('M-50-39H50','#f1ba78',1.4)+
 rect(-39,-36,78,3,'#633623')+oval(-4,-41,24,3.7,'#85582f')+pot+cup(29,-41)+
 oval(-31,-41,9,2.3,'#efe3c9')+oval(-34,-43,3.8,2.6,'#eebe57')+oval(-28,-43,3.2,2.7,'#eaa94b'))
}

export function grove(k,x){
 const {path,line,oval,circle,repeat,wrap,rnd,grad}=k
 const a=k.sky(146)+(k.phase==='night'?k.moon(523,49,18,x.moon):k.sun(523,49,18))+
 k.hills(105,43,'#91aca1',{step:120})+k.mist(112,34,.7)+k.hills(139,43,'#6a906e',{step:86})+k.mist(147,34,.67)+
 path('M0 167Q430 150 800 166V280H0Z',grad(['#7d9c54','#9aa757','#697e41']))+
 path('M505 280Q558 225 608 193Q630 178 623 162H636Q673 237 800 280Z',grad(['#ccaf82','#f1d4a0']))+
 repeat(54,j=>{const t=rnd(0,1);return oval(631+rnd(-1,1)*(7+t*113),173+t*110,rnd(2,8),rnd(.8,2),'#c3a272','opacity=".52"')})+
 repeat(13,j=>k.bush(25+j*45,169,rnd(33,63),rnd(9,21),'#618345'))+
 villageHouse(k,643,177,78,36,false)+villageHouse(k,722,182,57,28,false)+k.smoke(665,111,.68)
 const tree=(x,y,h)=>path(`M${x} ${y-4}l${-h*.7} 10 18 5 ${h*.76} -11Z`,'#435530','opacity=".33"')+
 k.tree(x,y,h,['#426934','#679042','#355632'],{spread:.43})+
 repeat(Math.round(h*.7),j=>{
  const theta=rnd(0,6.28),d=Math.sqrt(rnd(0,1))*h*.34
  return wrap(x+Math.cos(theta)*d,y-h*.68+Math.sin(theta)*d*.72,
   path('M0 0Q-4-1-2-3Q0-4 1-2Q4-2 3 1Q2 3 0 2Q-3 4-3 1Z',j%2?'#ffe69a':'#ffc74f'),rnd(.3,.68))
 })
 return a+tree(422,179,74)+tree(527,176,53)+tree(712,194,56)+tree(350,210,129)+tree(795,222,152)+
 repeat(38,j=>oval(rnd(28,543),rnd(182,268),rnd(4,25),rnd(1,4),'#f5dc83','opacity=".18"'))+
 path('M58 280Q105 228 184 200H219Q172 228 160 280Z','#d8b57e')+
 repeat(8,j=>line(`M${187-j*15} ${203+j*10}h${36+j*7}`,'#ae885a',1.6))+
 teaHouse(k)+osmanthus(k)+
 repeat(110,j=>oval(rnd(0,770),rnd(207,280),rnd(1,2.4),.9,j%2?'#ffde83':'#efb547'))+
 repeat(16,j=>k.bush(7+j*4,269+j%3*4,rnd(12,30),rnd(8,22),j%2?'#5a743c':'#668844'))+
 tea(k)+k.falling(36,()=>circle(0,0,1.7,'#ffcb5b'),{from:0,slow:13})
}
