/** 拱宸桥, 钱塘江 and 九溪. */
import {drift} from './kit.js'
import {skyline} from './skyline.js'
import {canalBoat} from './boat.js'
import {stoneBridge} from './stone.js'
import {house} from './homes.js'
export function canal(k,x){
 const {repeat,grad,line,path,rect,oval,wrap,lit}=k
 const sky=k.sky(133)+k.hills(112,49,'#68867a',{step:103})+k.mist(116,38,.68)+k.water(127,'#315961','#cdb58a')
 const bridge=stoneBridge(k,389,148,.93,'canal')+k.person(382,88,.79,'#d37348')+k.person(370,89,.76,'#acc2c8')
 const farBank=path('M193 136Q274 119 345 130T499 124L588 135V139H193Z','#52665a')+
  repeat(56,j=>oval(202+j*7,131+Math.sin(j*.38)*3,8,5+3*Math.sin(j*3),'#536856'))+
  repeat(21,j=>lit(250+j*14,135,3.5,'#ffe19a',.62))
 let a=sky+farBank+k.mirror(farBank,139,.23,.62)+k.mirror(bridge,148,.38,.64)+bridge
 for(const side of [-1,1]){
  let x=389+side*147
  for(let j=0;j<6;j++){
   const scale=(side>0?[.32,.49,.57,.87,1.22,1.55]:[.29,.43,.67,.79,1.16,1.42])[j]
   const width=(side>0?[1.1,.86,1.23,.75,1.2,1]:[.84,1.14,.76,1.3,.8,1])[j]
   const y=144+Math.abs(x-389)*.141+(side===1?0:8)
   const block=house(k,x,y,scale,side,j,width)
   a+=k.mirror(block,y+scale*14,.24,.74)+block
   x+=side*92*scale*width
  }
 }
 a+=repeat(35,j=>{const x=j*71%800;if(x>245&&x<535)return "";return line(`M${x} ${186+Math.abs(x-389)*.12}v${12+j*29%89}`,j%2?grad(['#ffc650','#faf097'],{lit:true}):'#1c3c45',2+j%6,'opacity=".46"')})+
 k.glitter(404,159,44,'#ffe3aa',31,.59)+k.ripples(192,96,'#ffedc2',.31)+
 canalBoat(k,462-drift(x,18),174,.37)+canalBoat(k,341+drift(x,40),239,1.13)+
 k.tree(5,175,205,['#294b38','#456849','#617d4d'],{spread:.53})
 return a
}
export function river(k,x){return skyline(k,x)+lookout(k)}
export function stream(k){
 const {repeat,oval,path,tree,rnd,line}=k
 let a=k.sky(145)+k.hills(92,64,'#588574')+k.hills(131,72,'#446857')+k.mist(113,52,.86)+k.water(132,'#497e74')
 const colors=[['#ce6238','#9c3b24','#e59542'],['#375d42','#518055','#597442'],['#b18835','#cfa042','#9b6925']]
  const edge=side=>repeat(80,j=>{const [x,y]=streamEdge(j/79,side);return (j?'L':'M')+x+' '+y})
 a+=path(edge(-1)+'H0V132Z'+edge(1)+'H800V132Z','#526347')
 for(const side of [-1,1])for(let j=0;j<10;j++){
 const x=403+side*(57+j*39),y=138+j*9
 a+=tree(x,y,62+j*16,colors[(j+(side===1?1:0))%3],{spread:.39,dots:29})
 }
 a+=k.mist(150,36,.34)+k.ripples(197,26,'#e6f8ee',.37,352,496)
 const stones=[[328,203],[363,208],[400,211],[438,206],[476,200],[512,205],[547,211],[582,214]]
 a+=stones.map(([x,y],j)=>oval(x,y+4,17,7,'#3a4d48')+oval(x,y,16,6,'#a3a58a')+line(`M${x-11} ${y-1}h17`,'#d9d6bd',1.4)).join('')
 a+=repeat(76,j=>{const x=rnd(0,800),y=rnd(226,280);return x>245&&x<537?'':oval(x,y,rnd(6,23),rnd(3,9),['#566847','#6b8249','#839055','#414f39'][j%4])})
 return a+banks(k)+k.falling(22,()=>path('M0 0q6-6 12 0q-5 6-12 0','#d37731'),{from:0})
}
// A small foreground parapet separates the viewer from the railway across the river.
function lookout(k){
 const {path,rect,line,repeat}=k
 return path('M580 280L692 259H800V280Z','#192536')+
 repeat(6,j=>rect(651+j*30,253,4,28,'#1d2832'))+
 line('M637 253H800','#172532',6)+line('M637 251H800','#e1ba80',1.6)
}
function banks(k){
 const {repeat,oval,line,rnd,path}=k
 const moss=(x,y,r)=>oval(x,y,r,.45*r,'#384e42')+oval(x,y-r*.14,r*.88,r*.37,'#748369')+oval(x-2,y-r*.27,r*.6,r*.21,'#9fab67')
 return repeat(64,j=>{
 const t=(j/64)**.92,side=j%2?-1:1,[x,y]=streamEdge(t,side)
 return moss(x+side*rnd(-3,9),y,3+t*rnd(5,16))
 })+repeat(29,j=>{const x=rnd(24,781),y=rnd(167,241)
 return (x>240&&x<601)?'':k.bush(x,y,rnd(14,34),rnd(7,16),['#758c45','#4b6b42','#8d7636'][j%3])})+
 repeat(22,j=>{const x=rnd(320,510),y=rnd(230,280)
 return path(`M${x} ${y}q5-4 12 0q-7 5-12 0`,j%2?'#e8ae49':'#c45832')})+
 repeat(9,j=>line(`M${365+j*9} ${164+j%3*3}q6 1 8 5`,'#d5eadf',1.8,'opacity=".76"'))
}

function streamEdge(t,side){
 const center=398-57*Math.sin(6.6*t)
 return [center+side*(22+126*t),132+t*150]
}
