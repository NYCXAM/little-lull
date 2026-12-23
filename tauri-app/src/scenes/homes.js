/** Tea house, village house and the timber houses along the canal. */
function lattice(k,x,y,w,h,light){
 const {rect,line,repeat,wrap,grad}=k
 return wrap(x,y,rect(0,0,w,h,'#472c26')+rect(2,2,w-4,h-4,grad(light?['#a55026','#ffd17b']:['#243737','#72837c'],{lit:light}))+
 repeat(3,j=>line(`M${w*(j+1)/4} 2V${h-2}`,'#563225',1))+
 line(`M2 7H${w-2}M2 ${h-7}H${w-2}`,'#59362b',1.4))
}
function lantern(k,x,y){
 return k.wrap(x,y,k.line('M0 0v22','#5a321e',1.2)+k.lit(0,12,21,'#ff922a',k.dark?.55:.12)+
 k.oval(0,12,6,8,k.grad(['#992219','#f75028','#a8281c'],{across:true,lit:true}))+
 k.line('M-4 5h8m-8 14h8M0 20v6','#ffc871',1.4))
}
export function teaHouse(k){
 const {path,rect,line,repeat,grad,oval}=k
 return oval(214,201,111,11,'#526742','opacity=".58"')+
 path('M135 194V131L170 109 202 124V201Z','#c5bca1')+
 path('M171 123L300 126V193L171 201Z','#f0e5c9')+
 path('M126 139L166 101 304 109 324 137 175 136Z',grad(['#61645e','#343e3b']))+
 repeat(25,j=>line(`M${168+5.5*j} ${103+j*.29}l${j*.9-13} 29`,'#777e73',1.25))+
 line('M156 101Q175 105 306 107M126 139L170 135 323 138','#292f2d',4)+
 path('M170 137L319 139 290 150 170 147Z','#867759')+
 lattice(k,140,154,22,30,k.dark)+lattice(k,181,151,33,47,true)+lattice(k,227,150,28,30,k.dark)+lattice(k,261,150,29,30,k.dark)+
 repeat(4,j=>line(`M${174+j*42} 137v${64-j*2}`,'#533729',4))+
 path('M163 200L305 192V198L164 207Z','#6a5848')+line('M165 200L305 192','#bea780',2)+
 lantern(k,177,135)+lantern(k,293,137)+k.smoke(207,101,.7)+
 path('M182 201H215L222 210H172Z','#bbb399')+line('M178 205h39','#817868',1.5)+
 k.bush(141,198,23,17,'#496739')+k.bush(281,197,34,12,'#597143')+k.bush(302,198,19,17,'#6c8342')
}

export function villageHouse(k,x,y,w,h,tea){
 const {path,line,rect,wrap,grad,repeat,oval}=k
 const small=w<60, ridge=tea?22:12
 const roof=grad(['#6b736e','#303c3e','#202e30'])
 const tiles=repeat(17,j=>line(`M${ridge+4*j} -71l${-ridge+6+j*1.8} 19`,'#92978b',1.05,'opacity=".65"'))
 const wall=path('M1-2V-48L20-70 34-50V0Z','#b1b69f')+path('M26-51L100-49V-3L26 0Z','#f4e7c9')+
 path('M25-50H103L92-39 26-41Z','#98977e')+rect(0,-4,101,5,'#716956')
 const top=path(`M-8-48L${ridge}-74H${ridge+64}Q96-55 111-49Q67-45-8-48Z`,roof)+tiles+
 line(`M${ridge-4}-75h72M-8-48Q46-44 111-49`,'#273331',3.2)+
 line('M-6-46Q40-42 110-47','#a39068',1.4)
 const wing=small?path('M-2-46V-62H5V-74H18V-80H32V-46Z','#d9d7bd')+line('M-3-62H5V-74H18V-80H32','#374441',3):''
 const porch=tea?
  rect(28,-39,69,34,'#564332')+repeat(4,j=>lattice(k,30+j*17,-37,14,26,k.dark||j===2))+
  repeat(5,j=>line(`M${28+j*17} -46v44`,'#5a3825',2.8))+line('M26-10H99','#b88551',2.4)+
  (small?'':path('M30-40h13v18l-6-3-7 3Z','#8b3825')+circleSign(k)):
  lattice(k,36,-37,16,34,true)+lattice(k,63,-36,23,21,k.dark)+lantern(k,30,-46)+
  (small?'':lantern(k,92,-46)+path('M34-3h20l7 6H28Z','#a5997f'))
 return wrap(tea?x:x-24,tea?y:y-2,oval(48,1,58,6,'#405139','opacity=".41"')+wall+wing+lattice(k,6,-34,12,19,false)+top+porch+
 (small?'':k.bush(8,-3,16,9,'#4c683b')),[w/100,h/(tea?(small?47:43):(small?42:38))])
}
function circleSign(k){return k.circle(36,-33,3.1,'#f3d190')}

// Two receding axes share a corner, a waterline and a horizon. Project the
// timbers, plaster, balcony and tile courses through the same camera.
export function house(k,x,y,s,side,index,width){
 const {path,line,grad,mix,repeat,wrap}=k
 const type=(index+(side>0?2:0))%5
 const h=[80,122,104,66,115][type],w=[80,69,83,63,74][type],d=[46,53,41,51,50][type]
 const horizon=(y-129)/s+15
 const point=(u,v,z)=>{
  const f=1/(1+u*.0039+v*.0045)
  return [+(49+(-u+v)*f).toFixed(2),+(15-horizon+(horizon-z)*f).toFixed(2)]
 }
 const trace=pts=>'M'+pts.map(p=>point(...p).join(' ')).join('L')
 const plane=(pts,c,attr='')=>path(trace(pts)+'Z',c,attr)
 const beam=(pts,c,t=1)=>line(trace(pts),c,t)
 const wall=['#f0dfc4','#beafa0','#ede3cc','#a9714d','#cdbba4'][type]
 const dark='#382828',wood='#674331',edge='#b37e52'
 const end=mix(wall,'#191e30',side>0?.49:.39)
 const lit=grad(['#f19639','#ffdf91','#bd6628'],{lit:true})
 const glass=grad(['#202737','#576668'])
 function face(isEnd){
  const span=isEnd?d:w
  const P=(a,z,b=0)=>isEnd?[b,a,z]:[a,b,z]
  const panel=(a,b,lo,hi,c)=>plane([P(a,lo),P(b,lo),P(b,hi),P(a,hi)],c)
  const bar=(a,b,z,c,t)=>beam([P(a,z),P(b,z)],c,t)
  let out=panel(0,span,0,h,isEnd?end:wall)+panel(0,span,0,13,'#48413d')+
   bar(0,span,11,'#796b59',2)+bar(0,span,5,'#766456',1)+
   panel(0,span,h-10,h,isEnd?'#493938':'#84634d')
  if(!isEnd)out+=panel(0,span,13,54,wood)
  const window=(a,b,lo,hi,on)=>{
   let g=panel(a-2,b+2,lo-2,hi+2,dark)+panel(a,b,lo,hi,on?lit:glass)
   g+=repeat(3,i=>{const u=a+(i+1)*(b-a)/4;return beam([P(u,lo),P(u,hi)],dark,.94)})+
    bar(a,b,lo+6,wood,1.3)+bar(a,b,hi-6,wood,1.3)+bar(a-3,b+3,lo-2,dark,2.7)
   return g
  }
  const bays=isEnd?1:type===3?2:3
  out+=repeat(bays,i=>{
   const a=span*i/bays+5,b=span*(i+1)/bays-5
   return window(isEnd?12:a,isEnd?span-12:b,isEnd?24:17,47,k.dark&&(isEnd?type===1:(i+index)%4!==0))+
   (h>90?window(isEnd?14:a,isEnd?span-14:b,h-39,h-15,k.dark&&(!isEnd||type===4)):'')
  })
  out+=repeat(isEnd?2:bays+1,i=>{
   const a=i*span/(isEnd?1:bays)
   return beam([P(a,4),P(a,h)],dark,3)+beam([P(a+.9,13),P(a+.9,h)],edge,.7)
  })
  if(!isEnd){
   // Cantilevered timber walkway, set out from the wall.
   out+=plane([P(0,13),P(w,13),P(w,13,-11),P(0,13,-11)],'#ab805a')+
    beam([P(w,13,-11),P(0,13,-11),P(0,13)],dark,3)+
    repeat(6,i=>beam([P(i*w/5,1,-10),P(i*w/5,24,-10)],dark,2))+
    beam([P(w,24,-10),P(0,24,-10),P(0,24)],wood,2.3)
   if(h>85)out+=plane([P(-3,57),P(w+3,57),P(w+3,51,-13),P(-3,51,-13)],'#393338')+
    repeat(15,j=>beam([P(j*w/14,57),P(j*w/14,51,-13)],'#796759',1))+
    beam([P(-3,51,-13),P(w+3,51,-13)],dark,3)
  }
  return out
 }
 const roof=grad(['#595658','#262531'])
 let art=face(true)+face(false)+
  plane([[0,0,h],[0,d/2,h+25],[0,d,h]],end)+
  beam([[0,d,h],[0,d/2,h+25],[0,0,h]],'#292933',4)+
  plane([[-5,-7,h-3],[w+6,-7,h-3],[w+6,d/2,h+25],[-5,d/2,h+25]],roof)+
  repeat(21,i=>{const a=-5+i*(w+11)/20;return beam([[a,-7,h-3],[a,d/2,h+25]],'#77716a',1)})+
  beam([[-5,d/2,h+25],[w+6,d/2,h+25]],'#292933',3.6)+
  beam([[w+6,-7,h-3],[-5,-7,h-3],[-5,d/2,h+25],[-5,d+3,h-3]],'#272632',3.5)+
  beam([[w+6,-7,h-5],[-5,-7,h-5]],'#ac9576',1)
 if(type===2||type===4){
  const steps=[[0,-2,h-3],[0,-2,h+6],[0,d*.23,h+6],[0,d*.23,h+18],[0,d*.37,h+18],[0,d*.37,h+29],[0,d*.63,h+29],[0,d*.63,h+18],[0,d*.8,h+18],[0,d*.8,h+8],[0,d+1,h+8],[0,d+1,h-2]]
  art+=plane(steps,end)+beam(steps,'#292936',3)+beam([[0,1,h-3],[0,d,h-3]],'#948479',1.4)
 }
 if(type===1||type===4){
  const [a,b]=point(3,-5,h-12)
  art+=wrap(a,b,k.rect(-4,-2,10,37,'#382723')+k.rect(-3,-1,8,35,'#885030')+
   repeat(3,i=>line(`M-1 ${5+i*11}h4m-2 -2v6m-2 -1h4`,'#ffd387',1.1)))
 }
 if(type!==0)art+=[6,w-7].map((u,j)=>{
  const [a,b]=point(u,-11,h>85?51:h-4)
  return lantern(k,a,b)+(j===0&&type===1?lantern(k,a,b+21):'')
 }).join('')
 return wrap(x,y,art,[s*side*width,s])
}
