/** 钱塘江夜: the new town, its lights on the river, and the metro crossing it. */
// Lights use an untinted palette so the night tint only affects the scenery.
export function skyline(k,x){
 const {grad,rect,path,line,repeat,wrap,oval,lit,circle,rnd}=k
 const night=k.dark
 const light=c=>grad([c,c],{lit:true})
 const gold=light('#ffcb71'),ice=light('#96e6fb'),rose=light('#f39d8d')
 const glass=grad(['#2c4762','#1a2b4b','#0f2039'],{lit:night})
 const dark=light('#111d36'),edge=light('#475e79')
 const panes=[ice,gold,light('#ffefbd'),light('#729ace'),rose]
 const brass=grad(['#874219','#f79626','#ffe37a','#bd641f','#713d21'],{lit:night,across:true})
 const facade=grad(['#b56720','#ffb539','#ffe898','#d88424','#673719'],{lit:night})
 const block=(x,h,w,j,back)=>{
  const color=panes[j%5]
  const roof=j%4===1?path(`M0 0L${w*.65} -8H${w}V2H0Z`,glass):rect(3,-4,w*.63,5,edge)
  return wrap(x,145-h,rect(0,0,w,h,glass)+rect(w*.72,0,w*.28,h,dark)+roof+
    line(`M0 0h${w}`,color,j%3?.9:1.7)+
    (j%4?'':line('M4 0v-11',edge,1)+circle(4,-11,1,rose))+
    (j%3===2?line(`M2 0v${h}M${w-1} 0v${h}`,color,1,'opacity=".62"'):'')+
    repeat(Math.floor((h-3)/6),r=>repeat(Math.max(2,Math.floor(w/5)),n=>{
      const on=rnd(0,1)
      if(on<.36)return ''
      return rect(2+n*5,4+r*6,3,j%2?2:2.8,on>.82?panes[(n+j)%4]:color,`opacity="${back?.33:on.toFixed(1)}"`)
    })))
 }
 const far=repeat(40,j=>block(j*21-3,Math.floor(rnd(36,88)),21,j,true))
 let cursor=-6
 const near=repeat(31,j=>{
  const w=Math.round(rnd(17,38)),x=cursor
  cursor+=w-1
  const low=(x>245&&x<485)||(x>621&&x<784)
  return block(x,Math.round(rnd(26,low?48:90)),w,j,false)
 })
 const twin=(x,h,w)=>wrap(x,145,
  path(`M0 0L3 -${h-12} ${w-7} -${h} ${w} -${h-5}V0Z`,glass)+
  path(`M${w-7} -${h}L${w} -${h-5}V0H${w-8}Z`,dark)+
  repeat(8,j=>line(`M${j*(w-9)/8+1} -2L${j*(w-12)/8+3} -${h-15+j*1.5}`,j%3?edge:ice,j%3?.9:1.4))+
  repeat(19,j=>wrap(4,-6-j*5,
    line('M0 0h'+(w-13),edge,.9)+
    repeat(5,n=>(j*5+n*7+x)%8<3?'':rect(n*(w-13)/5,-3,(w-15)/5-1,1.9,(n+j)%6===0?gold:ice,'opacity=".68"'))))+
  line(`M3 -${h-12}l${w-10} -12 7 5`,ice,1.8)+lit(w-7,-h,8,'#63cfff',.55))
 const sphere=wrap(326,143,lit(0,-36,69,'#ffac29',.26)+
  rect(-40,-8,80,9,dark)+rect(-32,-10,64,4,brass)+
  oval(0,-39,34.5,34,brass)+
  repeat(15,j=>{
   const y=-70+j*4.4,r=34*Math.sqrt(1-((y+39)/34)**2)
   return line(`M${-r} ${y}q${r} 5 ${2*r} 0`,'#753618',1.1,'opacity=".85"')+
    line(`M${-r} ${y-.9}q${r} 5 ${2*r} 0`,gold,.75)
  })+
  repeat(17,j=>{
   const u=(j-8)/8
   return line(`M${u*7} -72C${u*43} -65 ${u*43} -19 ${u*15} -9`,j%2?gold:dark,j%2?.76:.55,'opacity=".75"')
  })+
  oval(0,-72,9,2.1,facade)+line('M-31-7H31M-39-2H39',gold,1.5)+
  repeat(9,j=>rect(-28+j*7,-6,3,4,gold))+lit(-11,-48,24,'#fff397',.48))
 const theatre=wrap(428,144,path('M-50 0Q-24-49 61-50Q1-41-12 0Z',grad(['#d6eff5','#567a96'],{lit:true}))+
  repeat(9,j=>line(`M${-47+j*4} -2Q${-23+j*3} -38 54 -49`,edge,.7))+
  path('M-11-3Q19-35 61-31L46-6Z',glass)+repeat(10,j=>line(`M${-4+j*5} -5l${2+j} -${4+j*2.1}`,ice,1.8))+
  line('M-44 0L55-4',gold,2))
 const petal=grad(['#f4daff','#a782de','#5465b2','#374375'],{lit:true})
 const stadium=wrap(697,145,lit(0,-13,87,'#9254ed',.24)+oval(0,-24,77,11,dark)+
   repeat(11,j=>{
    const t=(j-5)/5,x=t*66,h=26+12*(1-t*t)
    return wrap(x,-4+4*Math.abs(t),
     path(`M-8 1Q-17 -16 ${t*9} -${h}Q18 -17 8 1Z`,petal)+
     line(`M-8 0Q-17 -16 ${t*9} -${h}L5 -1`,ice,.95))
   })+path('M-79-9Q0 0 79-9L71 0H-71Z',dark)+
   repeat(26,j=>rect(-65+j*5,-5,3,4,j%2?gold:ice))+
   line('M-76-9Q0 0 76-9',ice,1.8))
 const promenade=rect(0,145,800,6,dark)+line('M0 146H800',gold,1)+
  repeat(41,j=>wrap(j*20,145,line('M0 0v-5',edge,1)+circle(0,-5,1.1,gold)+lit(0,-5,5,'#ffbf73',.64)))
 const city='<g opacity=".58">'+far+'</g>'+near+twin(522,124,37)+twin(568,109,32)+sphere+theatre+stadium+promenade
 const lightViolet=light("#c7a6ff")
 const bands=Array.from({length:5},()=>[])
 repeat(93,j=>{
  const x=j*8.8,dy=rnd(25,107)
  const ink=x>295&&x<360?gold:x>628&&x<770?lightViolet:panes[j%4]
  const marks=repeat(8,n=>`M${(x+rnd(-5,5)).toFixed(1)} ${(152+dy*n/8).toFixed(1)}h${rnd(2,11).toFixed(1)}v1.6h-6Z`)
  if(j%5!==2)bands[(j*3+Math.floor(j/5))%5].push(path(marks,ink,'opacity=".42"'))
  return ''
 })
 const glints=bands.map((marks,j)=>`<g class="river-light" style="animation-duration:${5+j*.73}s;animation-delay:-${j*2.1}s;animation-play-state:${k.paused?'paused':'running'}">${marks.join('')}</g>`).join('')
 return k.sky(149)+(k.phase==='night'?k.moon(206,37,15,x.moon):k.sun(206,46,18))+
  k.water(150,'#1c4563')+k.mirror(city,150,.22,.75)+city+glints+
  k.ripples(152,65,'#cee1f1',.22)+k.glitter(326,151,28,'#ffd989',27,.65)+train(k,{ice,edge,dark,gold,glass})
}
function train(k,{ice,edge,dark,gold,glass}){
 const {wrap,path,line,rect,oval,repeat,lit,grad}=k
 const enamel=grad(['#f5fbfd','#afc7d2','#62819a'],{lit:true})
 const windows=grad(['#ffce88','#ffe9b1','#be8d63'],{lit:true})
 const piers=repeat(6,j=>wrap(30+j*148,209,oval(21,45,34,4,'#142638')+
  path('M0 0H42L31 11V41H11V11Z',edge)+path('M0 0H42L31 11H11Z',enamel)+
  rect(23,11,8,30,dark)+rect(8,39,26,5,glass)+line('M12 13v24',ice,1)+line('M-4 45h28m5 3h15',ice,1.3)))
 const rail=rect(0,198,800,12,dark)+line('M0 199H800M0 207H800',edge,2)+
  repeat(49,j=>line(`M${j*17} 206l8-6 8 6`,edge,1.2))+repeat(33,j=>rect(j*25,201,7,1.6,gold))
 const cars=repeat(4,j=>wrap(j*107,196,
   rect(0,-16,106,14,dark)+path(j===3?'M0 0V-23H77Q95-21 107-3L106 0Z':'M0 0V-23H103V0Z',enamel)+
   rect(6,-24,52,2,edge)+rect(0,-7,102,3,ice)+
   repeat(j===3?6:8,n=>wrap(4+n*12,-19,
    rect(0,0,10,9,dark,'rx="1"')+rect(1,1,8,7,windows)+
    (n%3===1?path('M2 8V5Q5 2 7 6V8Z',edge):'')+
    (n===1||n===5?line('M-1 17V-1H11V17M5 1V16',edge,.9):'')))+
   (j===3?path('M78-20Q91-19 99-9H84Z',dark)+lit(104,-5,16,'#ffeac4',.86):'')+
   line('M0 0H104',dark,3)+oval(15,1,5,2,dark)+oval(87,1,5,2,dark)))
 return piers+rail+'<g class="crossing">'+cars+'</g>'
}
