// The widget and dashboard share the foreground scenario and the same rest clock.
function picker(id,initial,select){
 const buttons=[...$(id).children]
 function update(i){
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  select(i)
 }
 buttons.forEach((b,i)=>b.onclick=()=>{tone('tap',b);update(i)})
 update(initial)
}
function fitWidget(){
 const box=$('widget'),stage=$('stage')
 if(!stage.clientWidth)return
 const width=[224,328,466][+box.dataset.size]
 const ratio=Math.min(1,stage.clientWidth/width)
 box.style.width=width+'px'
 box.style.transform='scale('+ratio+')'
 stage.style.height=box.offsetHeight*ratio+'px'
}
picker('sizes',1,i=>{$('widget').dataset.size=i;fitWidget()})
picker('levels',1,i=>{$('widget').dataset.level=i;fitWidget()})
new ResizeObserver(fitWidget).observe($('stage'))
$('pop').addEventListener('click',()=>{fitWidget();window.scrollTo(0,0)})
let series=0,day=6
function week(){
 const values=series?[5,4,7,6,5,4,completed]:[216,178,245,197,231,136,65]
 const names=['六天前','五天前','四天前','三天前','前天','昨天','今天']
 $('statDay').textContent=names[day]
 $('statValue').textContent=series?values[day]+' 次有效休息':Math.floor(values[day]/60)+' 小时 '+values[day]%60+' 分钟'
 $('week').innerHTML=values.map((v,i)=>'<button aria-pressed="'+(i===day)+'" title="'+names[i]+' · '+v+(series?' 次':' 分钟')+'"><i style="height:'+Math.round(v/Math.max(...values)*78)+'px"></i>'+names[i]+'</button>').join('')
 ;[...$('week').children].forEach((b,i)=>b.onclick=()=>{tone();day=i;week()})
}
picker('series',0,i=>{series=i;week()})
new MutationObserver(week).observe($('summary'),{childList:true})
$('distribution').innerHTML=modes.map(([name,icon],i)=>{
 const v=[32,21,12][i]
 return '<div class="row">'+ic(icon)+'<span>'+name+'</span><div><i style="width:'+100*v/65+'%"></i></div><b>'+v+' 分</b></div>'
}).join('')

// Independent of the eye-care countdown. Do not silently suppress break reminders.
let minutes=25,breakPhase=false,finished=0,remaining=1500,deadline=0
function paintPom(){
 $('phase').textContent=breakPhase?'短休息':'专注时段'
 $('rounds').textContent='已完成 '+finished+' 轮'
 $('pomTime').textContent=format(remaining)
 $('dial').style.setProperty('--angle',360*(1-remaining/(breakPhase?300:minutes*60))+'deg')
 $('pomRun').innerHTML=ic(deadline?'pause':'play')+(deadline?'暂停':remaining===(breakPhase?300:minutes*60)?'开始':'继续')
}
function restartPom(){
 deadline=0;remaining=breakPhase?300:minutes*60;paintPom()
}
picker('lengths',1,i=>{minutes=[15,25,45][i];breakPhase=false;restartPom()})
$('pomRun').onclick=()=>{
 tone('open')
 if(deadline){remaining=Math.max(1,Math.ceil((deadline-Date.now())/1000));deadline=0}
 else deadline=Date.now()+remaining*1000
 paintPom()
}
$('pomReset').innerHTML=ic('swap')
$('pomReset').onclick=()=>{tone();restartPom()}
setInterval(()=>{
 if(!deadline)return
 remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000))
 if(!remaining){
  if(!breakPhase)finished++
  breakPhase=!breakPhase
  restartPom();tone('end',$('dial'))
 }else paintPom()
},250)

function syncScreen(){
 const full=!!document.fullscreenElement
 $('full').hidden=!document.fullscreenEnabled||!body.classList.contains('solo')
 $('full').title=full?'退出全屏':'进入全屏'
 $('full').innerHTML=ic(full?'back':'expand')+'<span>'+$('full').title+'</span>'
}
$('full').onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{
  sheet('全屏不可用','<p>当前浏览器不允许网页进入全屏。可使用浏览器的全屏菜单查看宽屏布局。</p>')
 }
}
document.addEventListener('fullscreenchange',syncScreen)
$('expand').addEventListener('click',()=>{
 if(!body.classList.contains('solo')&&document.fullscreenElement)document.exitFullscreen()
 syncScreen()
})
syncScreen()
