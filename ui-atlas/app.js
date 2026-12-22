const $=id=>document.getElementById(id)
const icons={
 volume:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
 motion:'M3 8h11a3 3 0 1 0-3-3 M2 12h17a2 2 0 1 0-2-2 M5 16h9a3 3 0 1 1-3 3',
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
 back:'M3 12h18M10 5l-7 7 7 7',pause:'M8 5v14M16 5v14',play:'M6 4l13 8-13 8z',
 focus:'M12 3a9 9 0 1 0 9 9 8 8 0 0 1-9-9Z',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
 book:'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1ZM12 6v14',
 game:'M7 7h10q4 0 5 11-1 4-6-2H8q-5 6-6 2Q3 7 7 7M6 12h4m-2-2v4m8-3h.1m2 2h.1',
 down:'M5 9l7 7 7-7',right:'M9 5l7 7-7 7',arrow:'M4 12h16m-6-6 6 6-6 6',
 swap:'M3 11a9 9 0 0 1 16-5l2 3m0-5v5h-5M21 13a9 9 0 0 1-16 5l-2-3m0 5v-5h5',
 leaf:'M4 20q3-6 11-11M6 17Q1 5 21 3q0 19-15 14Z',check:'M4 12l5 5L20 6',close:'M5 5l14 14M19 5 5 19',
 pine:'M12 2 5 12h3l-5 7h18l-5-7h3ZM12 19v3',sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M19 5l-1 1M6 18l-1 1',
 wave:'M2 8q3-4 7 0t7 0 6 0M2 13q3-4 7 0t7 0 6 0M2 18q3-4 7 0t7 0 6 0',
 disc:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 12q0-5 6-7',
 eye:'M2 12q10-15 20 0-10 15-20 0ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 note:'M9 17V6l11-3v13M9 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 16a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0'
}
const ic=k=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`
const themes=[
 ['松间湖','pine','#32785c','风铃与木笛',392,[0,4,7,9],['#277858','#6599b0','#df994d','#957bb4','#c47478']],
 ['赤沙谷','sun','#bc592e','陶埙与手鼓',294,[0,5,7,12],['#ab4a28','#ce8c43','#638e86','#987965','#c16371']],
 ['月潮湾','wave','#629ac6','玻璃琴与潮汐',330,[0,7,12,14],['#81c9df','#98a9ec','#efc78d','#ad98df','#d79bbd']],
 ['黑胶茶室','disc','#af7343','暖木琴与拨弦',247,[0,4,7,11],['#935634','#b79046','#678879','#796f89','#be735e']]
]
const modes=[
 ['编写代码','code','连续键入 · 类文字块密集 · 画面稳定',['适中','32%','54%','8%'],[66,13,11,7,3],'1 分 31 秒'],
 ['阅读文档','book','偶尔滚动 · 文字区域稳定 · 亮区较多',['较低','72%','67%','4%'],[61,6,16,15,2],'2 分 12 秒'],
 ['沉浸模式','game','全屏游戏 · 持续输入 · 画面变化频繁',['较高','21%','6%','84%'],[60,18,3,5,14],'3 分 06 秒']
]
const activities=[['室内远眺',70],['轻缓眨眼',15],['闭眼放松',60]]
let theme=Number(location.hash.slice(1))||0,mode=0,task=0,paused=false,focus=false,rest=false,total=1800,elapsed=835,completed=1
if(!themes[theme])theme=0
let sound=true,motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,ctx,active,seq=0
const body=document.body,dialog=$('dialog')
function pulse(el){
 if(motion&&el)el.animate([{transform:'scale(.94)'},{transform:'scale(1.025)',offset:.62},{transform:'scale(1)'}],{duration:330,easing:'ease-out'})
}
function tone(kind='tap',el){
 pulse(el)
 if(motion&&navigator.vibrate&&navigator.userActivation?.isActive)navigator.vibrate(kind==='tap'?7:12)
 if(!sound||!window.AudioContext)return
 ctx??=new AudioContext()
 if(ctx.state==='suspended')ctx.resume()
 if(active)active.gain.setTargetAtTime(0,ctx.currentTime,.018)
 const bus=active=ctx.createGain();bus.connect(ctx.destination)
 const [, , , ,root,scale]=themes[theme]
 const phrase={tap:[1],open:[0,2],start:[0,1,3,2],beat:[0,1,0,2],end:[2,3,2,1,0]}[kind]
 const len=kind==='tap'?.115:kind==='open'?.23:[.53,.39,.72,.42][theme]
 const t=ctx.currentTime+.008
 setTimeout(()=>bus.disconnect(),2200)
 phrase.forEach((n,i)=>{
  const at=t+(kind==='beat'?[0,.13,.43,.56][i]:i*(kind==='open'?.1:.215))
  const hz=root*2**(scale[n]/12)*(kind==='tap'?.75:1)
  ;[[1,1],[2,[.15,.31,.08,.28][theme]],[theme===2?1.007:3,[.04,.09,.29,.12][theme]]].forEach(([ratio,gain],j)=>{
   const osc=ctx.createOscillator(),env=ctx.createGain()
   osc.frequency.setValueAtTime(hz*ratio*(theme===1?1.045:1),at)
   osc.frequency.exponentialRampToValueAtTime(hz*ratio,at+.07)
   env.gain.setValueAtTime(0,at);env.gain.linearRampToValueAtTime((kind==='tap'?.052:.105)*gain,at+(kind==='tap'?.008:.025))
   env.gain.exponentialRampToValueAtTime(.00001,at+len*(j===1?.7:1))
   osc.connect(env).connect(bus);osc.start(at);osc.stop(at+len+.02)
  })
  if(el&&i) setTimeout(()=>{if(bus===active)pulse(el)},(at-t)*1000)
 })
}
function toggles(){
 $('samples').querySelectorAll('button').forEach(b=>{b.disabled=!sound;b.title=sound?'试听旋律':'请先开启声音'})
 body.classList.toggle('still',!motion)
 for(const [id,on,label,icon] of [['motion',motion,'动效','motion'],['sound',sound,'声音',sound?'volume':'mute']]){
  $(id).innerHTML=ic(icon)+'<span>'+label+' '+(on?'开':'关')+'</span>'
  $(id).title=label+(on?'已开':'已关');$(id).setAttribute('aria-pressed',on);$(id).setAttribute('aria-label',$(id).title)
 }
}
$('sound').onclick=()=>{sound=!sound;if(!sound&&active)active.gain.setTargetAtTime(0,ctx.currentTime,.02);toggles();tone('open')}
$('motion').onclick=()=>{motion=!motion;toggles();tone('tap',$('motion'))}
function format(s){return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')}
function clock(){
 const p=elapsed/total
 body.style.setProperty('--track',100*p+'%')
 const used=rest?saved[0]:focus?saved[0]+elapsed:elapsed
 const extra=Math.round([91,132,186][mode]*used/835)
 const load=Math.min(100,Math.round((used+extra)*100/1800))
 $('bonus').textContent='本轮额外负荷 +'+Math.floor(extra/60)+' 分 '+extra%60+' 秒'
 body.style.setProperty('--load',load+'%')
 $('strain').textContent='负荷 '+load+'%'
 body.style.setProperty('--dx',(p-.48)*164+'px')
 body.style.setProperty('--dy',(Math.pow(2*p-1,2)*59-5)+'px')
 body.style.setProperty('--turn',(p-.48)*32+'deg')
 $('seek').max=total;$('seek').value=elapsed
 $('time').textContent=$('miniTime').textContent=format(total-elapsed)
 $('next').innerHTML=ic(rest?'eye':focus?'focus':'clock')+(paused?'计时已暂停':rest?activities[task][0]:focus?'专注剩余时间':'距离下次休息')
 $('miniLabel').textContent=paused?'已暂停':rest?'休息中':focus?'专注中':'下次休息'
 $('elapsed').textContent=(rest?'已休息 ':focus?'已专注 ':'本轮已用 ')+format(elapsed)
 $('target').textContent=(rest?'建议 ':focus?'专注 ':'本轮目标 ')+format(total)
 $('sub').textContent=rest?'松开肩膀，慢慢呼吸':focus?'暂时收起普通提醒':mode===2?'游戏保护中 · 等待安全空档':'自适应计时 · '+themes[theme][0]
}
function controls(){
 body.classList.toggle('resting',rest)
 body.classList.toggle('paused',paused)
 $('pause').innerHTML=ic(paused?'play':'pause');$('pause').title=paused?'继续计时':'暂停计时'
 $('focus').innerHTML=ic(focus?'close':'focus')+(focus?'结束专注':'临时专注')
 $('focus').hidden=rest;$('focus').style.display=rest?'none':''
 $('miniStart').innerHTML=ic(rest?'check':'play');$('miniStart').title=rest?'结束休息':'开始休息'
 $('begin').innerHTML=(rest?'结束休息':'开始休息')+ic(rest?'check':'arrow')
 $('swap').disabled=rest;$('swap').style.visibility=rest?'hidden':''
 $('proposal').textContent=activities[task][0]+' · '+activities[task][1]+' 秒'
 $('suggest').textContent=rest?'正在休息':'建议活动'
 $('restIcon').innerHTML=ic(rest?'eye':themes[theme][1])
 clock()
}
const labels=['输入强度','屏幕亮区','类文字块','画面变化'],factors=['基础时长','键鼠输入','文字细节','屏幕亮度','动态变化']
function chart(i,c){
 let seed=7+mode*37+i*21
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 let y=[.5,.32,.54,.08][i]
 const target=i?parseInt(modes[mode][3][i])/100:[.52,.18,.8][mode]
 const pts=Array.from({length:60},(_,n)=>{
  y=.69*y+.31*target+(rand()-.5)*(i===0?.7:i===3?.33:.2)
  return [n*3,29-26*Math.min(.98,Math.max(.035,y))]
 })
 const path='M'+pts.map(p=>p.join(' ')).join(' L')
 return `<svg viewBox="0 0 177 31" preserveAspectRatio="none"><defs><linearGradient id="g${i}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity=".04"/></linearGradient></defs>`+(i===0?pts.map(([x,y])=>`<rect x="${x}" y="${y}" width="2" height="${31-y}" rx="1" fill="${c}" opacity=".85"/>`).join(''):`<path d="${path} V32H0Z" fill="url(#g${i})"/><path d="${path}" stroke="${c}" fill="none" stroke-width="1.8"/>`)+'</svg>'
}
function metrics(){
 const [name,icon,why,values,parts]=modes[mode],pal=themes[theme][6]
 $('miniActivity').innerHTML=ic(icon)+name
 $('miniSignals').innerHTML=['输入','亮区','文字','变化'].map((v,j)=>'<span>'+v+'<b>'+values[j]+'</b></span>').join('')
 $('activityIcon').innerHTML=ic(icon)
 $('activity').innerHTML=name+ic('down')
 $('reason').textContent=why
 $('signals').innerHTML=labels.map((label,i)=>`<button class="metric" data-m="${i}"><span>${label}</span><b>${values[i]}</b>${chart(i,[pal[0],pal[3],pal[2],pal[1]][i])}</button>`).join('')
 $('load').innerHTML=parts.map((v,i)=>`<i style="flex:${v};background:${pal[i]}"></i>`).join('')
 $('legend').innerHTML=factors.map((n,i)=>`<span><i style="background:${pal[i]}"></i>${n} <b>${parts[i]}%</b></span>`).join('')
 $('summary').innerHTML='<span>今日用眼<b>1 小时 05 分</b></span><span>有效休息<b>'+completed+' 次</b></span><span>上次休息<b>'+(completed===1?'1 分 36 秒':lastRest+' 秒')+'</b></span>'
}
function change(i){
 const animate=motion&&body.hasAttribute('data-theme')
 theme=i;body.dataset.theme=i
 document.querySelectorAll('.skin').forEach((b,n)=>b.setAttribute('aria-pressed',n===i))
 $('motif').innerHTML=ornament(i)
 $('idx').textContent='0'+(i+1)+'  /  04';$('voice').textContent=themes[i][3]
 for(const el of [$('art'),$('miniArt')]){
  el.innerHTML=landscape(i)
  if(animate)el.animate([{transform:'scale(1.06) translateX(1%)',opacity:.68},{transform:'none',opacity:1}],{duration:660,easing:'cubic-bezier(.2,.8,.2,1)'})
 }
 controls();metrics()
}
function sheet(title,html){
 $('dialogTitle').textContent=title;$('inner').innerHTML=html
 if(!dialog.open)dialog.showModal()
}
function choose(title,items,fn){
 sheet(title,items.map((v,i)=>'<button data-pick="'+i+'">'+v+ic('right')+'</button>').join(''))
 $('inner').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{dialog.close();tone('tap');fn(i)})
}
function detail(i){
 const data=modes[mode]
 sheet(i==null?'近期判断 · '+data[0]:labels[i]+' · '+data[3][i],'<p>'+data[2]+'。以下为过去 60 秒的模拟信号。</p>'+labels.map((s,j)=>'<div class="row"><span>'+s+'</span><b>'+data[3][j]+'</b></div>').join('')+'<p>'+['键鼠活动综合估计，不记录输入内容。','高亮区域占画面的比例。','具有成行文字特征的区域占比。','连续采样间发生变化的画面区域占比。'][i??0]+'</p>')
}
let saved=null,lastRest=96
function reset(){rest=focus=paused=false;total=1800;elapsed=0;saved=null;controls()}
function finish(){
 tone('end',$('widget'))
 if(rest){
  const valid=elapsed>=15
  if(valid){lastRest=elapsed;completed++;reset()}else{rest=false;[elapsed,total,focus,paused]=saved;saved=null;controls()}
  metrics()
  choose(valid?'休息后感觉如何？':'休息不足 15 秒，已恢复原计时',valid?['舒服多了','还有些干涩','跳过反馈']:['继续'],()=>{})
 }else if(focus){[elapsed,total,focus,paused]=saved;saved=null;controls()}
 else{paused=true;controls();choose('该歇一会了',['开始休息','稍后 5 分钟'],i=>{if(i===0)start();else{total+=300;paused=false;controls()}})}
}
function start(){
 if(rest){finish();return}
 tone('start',$('widget'))
 if(!focus)saved=elapsed>=total?[0,1800,false,false]:[elapsed,total,focus,paused]
 focus=paused=false;rest=true;total=activities[task][1];elapsed=0;controls()
}
$('themes').innerHTML=themes.map(([n,k,c],i)=>`<button class="skin" style="--swatch:${c}" data-id="${i}"><span class="thumb">${landscape(i)}</span><span class="row">${ic(k)}${n}<span class="check">${ic('check')}</span></span></button>`).join('')
document.querySelectorAll('.skin').forEach((b,i)=>b.onclick=()=>{change(i);tone('open',b);location.hash=i})
$('samples').innerHTML=['开始','双拍','结束'].map((n,i)=>'<button>'+ic(['play','note','check'][i])+n+'</button>').join('')
$('samples').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
 if(!sound){tone('tap',$('sound'));$('sound').focus();return}tone(['start','beat','end'][i],b)
 const id=++seq;document.querySelectorAll('.playing').forEach(x=>x.classList.remove('playing'));b.classList.add('playing')
 setTimeout(()=>{if(id===seq)b.classList.remove('playing')},[1120,980,1420][i])
})
$('seek').oninput=e=>{elapsed=+e.target.value;clock()}
$('seek').onchange=()=>{tone();if(elapsed===total)finish()}
$('pause').onclick=()=>{paused=!paused;tone('tap',$('pause'));controls()}
$('focus').onclick=()=>{if(focus){finish();return}tone();choose('临时专注',[15,30,60].map(x=>x+' 分钟'),i=>{
 saved=[elapsed,total,focus,paused];focus=true;paused=false;total=[900,1800,3600][i];elapsed=0;controls()
})}
$('activity').onclick=()=>{tone();choose('切换模拟场景',modes.map(x=>x[0]),i=>{mode=i;metrics();clock()})}
$('detail').innerHTML='近 60 秒'+ic('right')
$('detail').onclick=()=>{tone();detail()}
$('signals').onclick=e=>{const b=e.target.closest('button');if(b){tone();detail(+b.dataset.m)}}
$('begin').onclick=$('miniStart').onclick=start
$('swap').innerHTML=ic('swap');$('swap').onclick=()=>{task=(task+1)%activities.length;tone('tap',$('proposal'));controls()}
$('close').innerHTML=ic('close');$('close').onclick=()=>{tone();dialog.close()}
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function wideLabel(){
 const on=body.classList.contains('solo')
 $('expand').title=on?'返回主题样册':'宽屏工作台'
 $('expand').innerHTML=ic(on?'back':'expand')+'<span>'+$('expand').title+'</span>'
}
wideLabel()
$('expand').onclick=()=>{body.classList.toggle('solo');tone();wideLabel();window.scrollTo(0,0)}
$('pop').onclick=()=>{body.classList.toggle('tiny');tone();popLabel()}
function popLabel(){$('pop').innerHTML=body.classList.contains('tiny')?'返回样册'+ic('back'):'单独预览'+ic('expand')}
document.onkeydown=e=>{if(e.key==='Escape'&&!dialog.open&&!document.fullscreenElement){if(body.classList.contains('tiny'))$('pop').click();else if(body.classList.contains('solo'))$('expand').click()}}
window.onhashchange=()=>{const i=Number(location.hash.slice(1));if(themes[i]&&i!==theme)change(i)}
toggles();popLabel();change(theme)
setInterval(()=>{
 if(paused||dialog.open||$('seek').matches(':active'))return
 elapsed=Math.min(total,elapsed+1);clock()
 if(rest&&task===1&&[4,8,11].includes(elapsed))tone('beat',$('restIcon'))
 if(elapsed>=total)finish()
},1000)
