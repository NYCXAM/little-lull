// All artwork is vector geometry. Each miniature has its own SVG resource IDs.
let serial=0
function landscape(theme){
 const id='s'+(++serial), url=n=>'url(#'+id+n+')'
 const grad=(n,a,b,h=false)=>`<linearGradient id="${id+n}" x2="${+h}" y2="${+!h}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
 const path=(d,c,attr='')=>`<path d="${d}" fill="${c}" ${attr}/>`
 const circle=(x,y,r,c,attr='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${attr}/>`
 const line=(d,c,w=1)=>path(d,'none',`stroke="${c}" stroke-width="${w}" stroke-linecap="round"`)
 const group=(x,y,k,art)=>`<g transform="translate(${x} ${y}) scale(${k})">${art}</g>`
 const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 let seed=84
 const rnd=()=> (seed=seed*16807%2147483647)/2147483647
 const [sky,land,shade]=[['#97c6b4','#fff1b8','#0e372e'],['#f09869','#ffdfa1','#642b20'],['#152444','#7395af','#0d1835'],['#d9a777','#ffe1ae','#4f2f22']][theme]
 let defs=grad('sky',sky,land)+grad('lake','#ffebac','#63ada0')+grad('sea','#558da9','#152b51')+grad('wood','#9a5b39','#593527',true)
 const birds=group(461,76,.86,`<g class="fly">${line('M0 4q5 -3 11 4q1 -7 9 -8 M26 -6q4 -1 7 3q1 -4 6 -5 M-15 20q3 -1 7 3q1 -5 6 -6',shade,1.7)}</g>`)
 let art=path('M0 0H800V280H0Z',url('sky'))
 if(theme===1||theme===2){
  const sun=theme===2?'#fff5d7':'#fff6cd'
  art+=`<g class="sun">${circle(571,77,68,sun,'opacity=".09"')+circle(571,77,51,sun,'opacity=".16"')+circle(571,77,35,sun)}</g>`
  art+='<g class="clouds" opacity=".44">'+path('M348 56q11 -7 38 -6q23 -15 52 1l32 5Z M615 88q30 -5 54 -5q14 -13 45 0l49 5Z M496 98q15 -7 48 -3l23 3Z',sun)+'</g>'
 }
 if(theme===0){
  const pine=(x,y,h,c)=>group(x,y,h/100,path('M-1 0V-12L-24 -10L-12 -27L-20 -24L-9 -43L-16 -39L-6 -59L-11 -56L0 -100L10 -57L6 -60L15 -39L9 -42L20 -24L12 -27L24 -10L2 -12V0Z',c))
  const grove=(x,y,n,dx,h,dy,c)=>repeat(n,i=>pine(x+i*dx,y+dy*i+rnd()*8,h*(.35+rnd()*.75),c))
  // Looking out from the woods, across a sunlit shore. The light moves with time.
  defs+=grad('mist','#c1d7b2','#f7e7aa')+grad('pond','#b8d6ad','#498e80')
  art=path('M0 0H800V280H0Z',url('mist'))
  art+=grove(0,157,84,10,105,0,'#a4bb92')+grove(0,161,63,13,79,0,'#709c80')
  art+=path('M0 157H800V280H0Z',url('pond'))
  art+=repeat(45,()=>line('M'+(310+rnd()*470)+' '+(159+rnd()*72)+'h'+(rnd()*40+8),'#f7eeb080',1.6))
  art+=path('M0 124Q347 97 478 150L653 163L516 175L327 204H0Z','#486e55')
  art+=grove(260,161,17,15,179,-.2,'#386854')
  art+=path('M0 156Q429 131 577 167L680 170L599 180L458 179L355 226H0Z','#87a564')
  art+=group(515,163,1.05,
   path('M-58 2L-21 -73H49L86 2Z','#934732')+
   path('M-55 0L-21 -68L15 0Z','#e6a052')+
   path('M-45 0L-21 -52L3 0Z','#513b2e')+
   path('M-33 -23L-21 -47L-9 -23ZM-32 -19H-23V-3H-32ZM-19 -19H-9V-3H-19Z','#ffe5a1')+
   path('M-60 3L-21 -78L20 3H12L-21 -64L-52 3Z','#55362a')+
   path('M-21 -78H50L91 3H20Z','#c25d3f')+
   repeat(6,i=>line('M'+(-13+i*11)+' -74l37 73','#984632',1.8))+
   path('M35 -54V-83H45V-38Z M-61 0H90V5H-61Z','#503b2a')+
   '<g class="smoke">'+line('M40 -90q-15 -9 -3 -20t-4 -22','#fff8deaa',5)+'</g>')
  art+=path('M438 174H498L543 206H439Z','#d3a76a')+repeat(5,i=>line('M439 '+(177+i*6)+'h'+(62+i*8),'#9c714a',1.4))
  art+=path('M438 203H544V209H438Z M531 194H537V216H531Z M504 172H509V191H504Z','#735336')
  art+='<g class="ripple">'+path('M578 190Q616 202 663 185L648 199H592Z','#af5536')+line('M606 196l30 -17','#694437',3)+'</g>'
  art+='<g class="shafts">'+path('M503 0H537L402 196L334 220ZM563 0H639L502 210H444ZM655 0H671L580 194H551Z','#fff3b82d')+'</g>'
  art+=path('M0 116Q343 131 464 261L612 280H0ZM800 174Q756 207 621 255L520 280H800Z','#224f3d')
  const trunk=(x,y,k,c)=>group(x,y,k,path('M-27 12L-10 -13L-5 -213L8 -213L12 -18L31 11Z M0 -92L-65 -135L0 -100L66 -155L6 -88Z',c)+pine(0,-83,240,c))
  art+=trunk(341,192,1.42,'#143f33')+trunk(403,189,.92,'#285640')+trunk(765,213,1.43,'#153e34')+trunk(704,207,1.03,'#295640')
  art+=path('M0 196Q362 142 518 280H0ZM800 183Q697 193 614 280H800Z','#113d32')
  art+=repeat(24,i=>circle(313+rnd()*430,91+rnd()*149,rnd()*2+.6,'#ffe995',`class="mote" style="animation-delay:-${rnd()*7}s"`))
 }else if(theme===1){
  art+=birds+path('M0 94L382 122L433 101L504 141L645 94L674 101L800 68V280H0Z','#e89959')
  art+=path('M605 158L650 119L664 54L674 52L679 34H717L738 109L799 87V229Z','#c16342')+path('M679 34L702 35L691 51L678 54L672 124L646 131L664 54L674 52Z','#f7b06c')
  art+=path('M0 104Q223 72 438 152Q573 186 800 100V280H0Z','#efae60')
  art+=path('M0 134Q284 98 432 150Q622 242 800 121V280H0Z','#d67a41')
  art+=path('M0 167Q218 59 443 171T800 167V280H0Z','#a74730')
  art+=path('M800 138Q658 141 521 211Q416 246 248 236L333 280H800Z','#ffc47a')+path('M800 138Q593 170 556 280H800Z','#da713b')
  art+=path('M800 207Q656 183 486 261L423 280H800Z','#903d2e')
  const cactus=(x,y,k)=>group(x,y,k,line('M0 0V-78 M0 -26Q-24 -26 -24 -39V-53 M0 -43Q19 -43 19 -54V-66','#64362b',10))
  art+=cactus(710,232,1.2)+cactus(743,233,.55)+cactus(387,208,.7)+path('M0 172Q314 117 498 280H0ZM800 211Q680 208 580 280H800Z','#683229')
  art+=group(479,54,.77,'<g class="float">'+path('M0 32C-72 -41 72 -41 0 32','#a43c27')+path('M0 32C-32 -38 32 -38 0 32','#ffedae')+path('M-5 33H5L4 41H-4Z','#74301e')+'</g>')
 }else if(theme===2){
  art+=repeat(86,i=>circle(rnd()*800,rnd()*125,rnd()*1.3+.3,'#fffddd',`class="mote" style="animation-delay:-${rnd()*8}s"`))
  art+=path('M0 115L300 95L460 148L535 134L641 150L735 98L800 124V280H0Z','#42567a')
  art+=path('M0 152H800V280H0Z',url('sea'))
  art+='<g class="ripple">'+repeat(60,i=>{let y=rnd()*108;return line('M'+(569+(rnd()-.5)*(y+14)-20)+' '+(153+y)+'h'+(4+rnd()*34),'#ffeab577',1.7)})+'</g>'
  art+=repeat(30,i=>line('M'+(200+rnd()*600)+' '+(157+rnd()*102)+'h'+(rnd()*51+5),'#9ecbd44d',2))
  art+=path('M800 103L713 139L670 146L627 180L800 201Z','#283d5e')
  art+=group(675,84,1,'<g class="beam">'+path('M0 0L-286 4L-285 -35Z','#fff1bc44')+'</g>'+path('M-7 7H7L16 82H-16Z','#ffebcb')+path('M0 7H7L16 82H3Z','#c3b7ab')+path('M-9 25H9L11 41H-11Z M-13 58H13L15 72H-15Z','#ce5f52')+path('M-12 7H12V11H-12ZM-12 -5L0 -16L12 -5Z','#172742')+path('M-7 -5H7V7H-7Z','#ffdf91')+circle(0,0,19,'#ffe8ab33'))
  art+=path('M800 139L740 154L705 143L664 158L619 194L570 210L800 228ZM0 87L320 151L426 160L492 192L0 280Z','#152743')
  art+=path('M0 140L346 176L464 259L527 280H0ZM800 173L706 199L637 252L529 280H800Z','#101c35')
  art+=group(484,179,1,path('M0 0H31L25 5H6Z M14 -34V-3H0Z M17 -25L29 -3H17Z','#e4d4bd'))
 }else{
  // Warm listening room, viewed from the tea table.
  defs+=grad('window','#dd8060','#ffda92')+grad('table','#ab6840','#643521')
  art=path('M0 0H800V280H0Z',url('wood'))
  art+=repeat(13,i=>line('M'+(255+45*i)+' 0v228','#532d2366',2))
  art+=path('M452 188V103A129 129 0 0 1 710 103V188Z','#49271f')+path('M465 180V105A116 116 0 0 1 697 105V180Z',url('window'))
  art+=circle(601,85,44,'#ffe7a1')+path('M465 133L505 116L566 130L670 98L697 108V182H465Z','#bc6547')
  art+=repeat(13,i=>{let x=465+i*18,h=15+rnd()*41;return path('M'+x+' 180v-'+h+'h18v'+h+'Z','#8f4738')+line('M'+(x+6)+' '+(189-h)+'v5','#ffc676',4)})
  art+=path('M537 0H545V180H537ZM617 0H625V180H617ZM465 98H697V105H465Z M444 175H715V187H444Z','#623626')
  art+=path('M0 188H800V280H0Z',url('table'))+line('M288 190H800','#eca967',3)
  art+=group(425,0,1,line('M0 0V51','#3f271d',4)+circle(0,78,16,'#ffda86')+path('M-46 76Q-34 43 0 43T46 76Z','#31594c')+line('M-46 76H46','#efb266',4))
  art+=group(755,141,1,repeat(8,i=>'<g transform="rotate('+(-71+i*19)+')">'+path('M0 0Q-32 -42 0 -'+(63+rnd()*54)+'Q24 -54 0 0Z',i%2?'#446143':'#243f32')+'</g>')+path('M-34 -7H34L25 50H-25Z','#d68c56')+line('M-34 0H34','#733b29',5))
  art+=group(685,210,1,path('M-40 0H21L39 12H-27Z','#e1ab69')+path('M-34 14H31L43 25H-28Z','#314938')+line('M-25 8H36','#ffdb9d',5))
  art+=group(667,198,1,circle(28,-18,11,'none','stroke="#ffe5b6" stroke-width="6"')+path('M-31 -34H31Q30 2 11 3H-11Q-29 0 -31 -34Z','#ffe3b2')+path('M-29 -33Q0 -40 29 -33Q0 -26 -29 -33Z','#643827')+'<g class="smoke">'+line('M-8 -45q-12 -8 0 -19t0 -16M9 -41q-8 -9 1 -17','#fff5ceaa',3)+'</g>')
  const vinyl=group(0,0,.53,circle(4,8,162,'#281b18aa')+circle(0,0,161,'#e8bd83')+circle(0,0,155,'#272322')+repeat(26,i=>circle(0,0,56+i*3.6,'none','stroke="#534742" stroke-width="1"'))+'<g class="spin">'+path('M0 0L-136 -70A153 153 0 0 1 -38 -148Z M0 0L136 70A153 153 0 0 1 38 148Z','#fff3cb13')+circle(0,0,51,'#dfa358')+circle(0,0,39,'none','stroke="#9a542d"')+path('M-32 13L-7 -22L5 -7L16 -16L32 13Z','#874526')+circle(0,0,6,'#fff1c3')+'</g>')
  const arm=group(102,-46,.53,'<g class="arm">'+circle(0,0,25,'#41261f')+circle(0,0,19,'#be905c')+line('M0 0L-23 105L-78 150','#25191677',13)+line('M0 0L-25 100L-80 145','#f7d69d',8)+path('M-75 127L-61 145L-89 164L-103 147Z','#d4a266')+'</g>')
  art+=group(490,181,1,'<g transform="matrix(1 .03 -.38 .53 0 0)">'+path('M-101 -101H147V117H-101Z','#4a2a20')+path('M-101 -101H147V98H-101Z','#d49a5b')+path('M-95 -95H141V92H-95Z','#885231')+vinyl+arm+circle(116,65,12,'#342821')+circle(114,62,10,'#e9b773')+circle(116,34,4,'#ffca72')+'</g>')

 }
 return `<svg viewBox="0 0 800 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${defs}</defs>${art}</svg>`
}

function ornament(theme){
 const drawings=[
  '<path d="M0 68Q48 18 98 49T230 42V80H0Z" opacity=".4"/>'+[22,48,75,121,153,185,209].map((x,i)=>'<path transform="translate('+x+' 68) scale('+[.5,.86,.62,.28,.58,.95,.46][i]+')" d="M-3 0V-10H-23L-13 -25H-19L-8 -42H-13L0 -70L13 -42H8L19 -25H13L23 -10H3V0Z"/>').join(''),
  '<circle cx="122" cy="40" r="23"/><path d="M0 62Q66 21 125 62L230 36V80H0Z" opacity=".6"/><path d="M0 77Q79 68 150 49T230 57V80H0Z"/>',
  '<path d="M98 64L105 12H118L126 64ZM101 10L111 2L122 10Z M104 14L16 32V17Z"/>'+[0,1,2].map(i=>'<path fill="none" stroke="currentColor" stroke-width="3" d="M0 '+(56+i*10)+'q23 -13 46 0t46 0t46 0t46 0t46 0"/>').join(''),
  '<path d="M51 36H135Q135 76 93 77T51 36ZM36 78H156V81H36Z"/><path fill="none" stroke="currentColor" stroke-width="5" d="M130 43C164 30 162 66 124 62M79 28Q67 22 80 9M98 29Q86 17 100 2M115 29Q108 19 116 14"/>'
 ]
 return '<svg viewBox="0 0 230 80" fill="currentColor">'+drawings[theme]+'</svg>'
}
