/** Trees with visible boughs and leaves. detailedTrees() swaps them in for the simple ones of a kit. */
// Local seeds leave the placement of the rest of the scene unchanged.
function randomAt(x,y){
 let n=Math.abs(Math.round(1789*x+313*y))+1
 return (lo,hi)=>lo+(hi-lo)*((n=n*16807%2147483647)/2147483647)
}
export function crown(k,x,y,w,h,c,seed){
 const {path,wrap,repeat,mix}=k,r=randomAt(x+seed,y)
 const shade=mix(c,'#173029',.28),sun=mix(c,'#ffeca2',.24)
 // Work in a local ellipse and draw the little leaf groups as compound paths.
 const layer=(v,color)=>path('M-18 1Q-22-4-15-5Q-16-10-9-10Q-3-17 3-11Q11-13 12-7Q19-7 18-1Q22 5 13 6Q8 12 1 9Q-8 13-12 7Q-20 7-18 1Z',color,`transform="translate(${v} ${v*1.3})"`)
 const leaves=(count,color,cy)=>path(repeat(count,j=>{
  const angle=r(0,6.28),d=Math.sqrt(r(.03,1))
  const u=(15*d*Math.cos(angle)).toFixed(1),v=(cy+8*d*Math.sin(angle)).toFixed(1)
  return `M${u} ${v}q${j%2?2:-2}-2 4-1q-1 2-4 1Z`
 }),color,'opacity=".8"')
 return wrap(x,y,layer(2,shade)+layer(0,c)+leaves(19,sun,-3)+leaves(12,shade,2),[w/20,h/13])
}
export function detailedTrees(k){
 const simple=k.tree,pine=k.pine
 k.tree=(x,y,h,colors,opt={})=>{
  if(h<50)return simple(x,y,h,colors,opt)
  const {path,wrap,line,repeat,oval,mix}=k,r=randomAt(x,y)
  const bark=opt.trunk||'#543c2e', spread=(opt.spread||.42)*100
  const boughs=Array.from({length:h>95?14:9},(_,j)=>{
   const angle=j*2.4,d=Math.sqrt((j+1)/14)
   return [spread*d*Math.cos(angle),-69+26*d*Math.sin(angle),r(10,20),r(8,14)]
  })
  const canopy=(start,end)=>boughs.slice(start,end).map(([a,b,w,z],i)=>crown(k,a,b,w,z,colors[(i+start)%colors.length],x+i)).join('')
  let a=oval(1,-.5,17,2.5,'#263830','opacity=".28"')+canopy(0,5)+
   path('M-12 1L-5-6Q-3-25-6-43L-1-69 4-45Q2-23 5-6L12 1 2-1-3-3Z',bark)+
   path('M-4-3Q-1-18-4-45L0-48Q-2-19 1-6Z',mix(bark,'#e8b879',.36))+
   repeat(4,j=>line(`M${-3+j*1.7} -6q${r(-3,2)}-10 0 -${14+j*3}`,mix(bark,'#231e22',.5),.5))
  a+=boughs.map(([u,v],j)=>{
   const b=-26-j%4*6
   return path(`M-3 ${b}Q${u*.63} ${b-8} ${u} ${v}Q${u*.6} ${b-14} 2 ${b-7}Z`,bark)+
   line(`M${u*.65} ${v*.45+b*.55}l${u*.55} -12`,bark,1.1)
  }).join('')
  return wrap(x,y,a+canopy(5,boughs.length),h/100)
 }
 k.pine=(x,y,h,c,snow=false)=>h<46?pine(x,y,h,c,snow):fir(k,x,y,h,c,snow)
}
export function fir(k,x,y,h,c,snow){
 const {wrap,repeat,line,path,mix}=k,r=randomAt(x,y)
 const shade=mix(c,'#0d2630',.47),tip=mix(c,'#a8c88f',.3)
 let a=path('M-4 0L-1-98H1L4 0Z','#4f3c31')+line('M-2-2L0-82','#8b6949',1.3)
 for(let j=0;j<8;j++){
  const y0=-97+j*10.2,w=5+j*3.15
  for(const side of [-1,1]){
   const width=w*r(.76,1.15)
   a+=wrap(0,y0+r(-2,2),
    path('M-2-8Q6 2 29 13L22 13 26 17 15 14 16 17 7 13 9 16-2 11Z',shade)+
    path('M-1-9Q11 5 29 12L16 10 18 13 9 9 11 12-2 6Z',j%2?tip:c)+
    line('M0 2Q10 10 24 13',shade,1)+
    repeat(5,n=>line(`M${3+n*4} ${4+n*1.6}l4 5`,tip,.85))+
    (snow?path('M-1-9Q7-1 14 2T29 11Q27 14 20 10Q16 12 12 7Q7 9 5 4L-1 3Z','#bbd4df')+
    path('M-1-9Q8 0 17 3L28 10Q19 8 16 6L12 6 6 2 0 1Z','#f8fbff'):''),[side*width/29,.73+j*.038])
  }
 }
 return wrap(x,y,a,h/100)
}
export function osmanthus(k){
 const {line,path,repeat,wrap,circle}=k,r=randomAt(285,24)
 const bark=path('M0 269Q60 220 43-3H98L83 82Q126 67 195-6H218Q160 84 93 118L79 255 106 270 58 255Z','#453a2b')+
 path('M3 264Q64 200 53 42L68 0Q65 153 47 233Z','#685342')+
 repeat(13,j=>{const x=r(56,77),y=r(99,203);return line(`M${x} ${y}q5 -16 3 -${r(17,47)}`,j%2?'#9e794d':'#2b3029',r(1,2.7),'opacity=".62"')})+
 line('M75 135Q116 65 276 28M158 59Q195 73 236 51M99 95L145 5','#534330',8)+line('M81 127Q112 73 268 27','#a38455',2.4)
 const blooms=repeat(24,j=>{
  const x=9+j*13+r(-6,6),y=73-x*.18+r(-19,12)
  return crown(k,x,y,r(24,51),r(14,29),['#385a35','#5e7d3d','#648a43','#4e713e'][j%4],j)+
   repeat(4,n=>wrap(x+r(-19,19),y+r(-12,12),path('M0 1Q-6-4-1-4Q3-8 3-2Q9 0 3 2Q2 7 0 2Q-5 5-4 1Z',n%2?'#fbd579':'#ffbc40')+circle(.7,0,1.2,'#bf6920'),r(.49,.9)))
 })
 return bark+crown(k,228,55,28,19,"#536d37",6)+repeat(13,j=>crown(k,j*24,15-j*.8,41,32,['#314e33','#58713c','#466335'][j%3],j))+blooms
}

// Each strand starts on its own arched bough. Forks and leaves share local coordinates.
export function willow(k,x,y,h,{c='#528448',c2='#8bb35d',bare=false}={}){
 const {wrap,path,line,rnd,repeat,oval}=k
 const bark='#594638'
 let a=path('M-8 0Q3-21-6-53L-2-74 4-53Q10-22 8 0Z',bark)+line('M-3-4Q4-23-3-55','#987653',1.8)
 if(h>90)a+=path('M-7 0Q1-26-5-50L-2-51Q3-23-2-3Z','#77614b')+
   line('M3-3Q5-18 2-29M-4-31L-5-45M0-18L1-31M2-39L1-48','#382e25',.7)+
   line('M-3-7Q0-18-1-28M-3-39L-4-49','#b8a17d',.55)
 for(const side of [-1,1]){
  for(let b=0;b<3;b++){
   const end=side*(52-b*15)*rnd(.84,1.14), high=-101-b*5+rnd(-7,6), start=-46-b*8
   const point=t=>[2*t*(1-t)*end*.42+t*t*end,(1-t)**2*start+2*t*(1-t)*high+t*t*(-76-b*9)]
   a+=line(`M0 ${start}Q${end*.42} ${high} ${end} ${-76-b*9}`,bark,2.7-b*.55)
   if(!bare)a+=repeat(8,j=>{const [u,v]=point(.47+j*.075);return oval(u,v,8+rnd(0,4),rnd(4,10),[c,'#628d44',c2][(b+j)%3])})
   // The sprays of a bough sway together: one movement each, times eight willows, is too much to redraw.
   a+=`<g class="willow-bough" style="transform-origin:0 ${start}px;animation-delay:-${(b*1.7+(side+1)*.6+Math.abs(x)%2.3).toFixed(2)}s">`+repeat(8,j=>{
    const [u,v]=point(.37+j*.088),len=rnd(23,54)-b*4,dx=side*rnd(4,13)
    const d=`M0 0q${dx} 6 ${dx} ${len}`
    rnd(0,5) // skipped on purpose: what follows is drawn from the same numbers as before
    return wrap(u,v,line(d,bare?'#71655c':'#537448',bare?.68:.8)+
    (bare?'':line(d,(j+b)%2?c2:c,h>100?1.3:2.3,'stroke-dasharray="4.5 1.1"')+
    repeat(h>65?9:0,n=>{const t=(n+1)/10,px=dx*t*(2-t),py=12*t*(1-t)+len*t*t
    return path(`M${px} ${py}q${n%2?5:-5} 2 ${n%2?4:-4} 7Z`,j%2?c:c2)})))
   })+'</g>'
  }
 }
 return wrap(x,y,a,h/100)
}
