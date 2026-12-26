const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./event-BpJs8Uy7.js","./core-BUhCcD2K.js"])))=>i.map(i=>d[i]);
import{i as Ge,j as M,_ as Ye,v as k,R as jt,c as S,x as Ot,y as pe,z as Je,m as P,k as K,L as Qe,A as Be,G as Xe,t as j,B as x,h as N,C as Ze,D as ke,W as Ie,S as le,E as et,P as At,F as tt,s as qt,r as zt,w as Nt,a as Ht,f as Z,p as te,H as st,o as Rt,I as Wt,b as Se,J as at,K as Dt,d as Ft,l as Vt,M as nt,g as it,N as Kt,n as ot,O as ve,Q as Ut,U as Gt,V as Le,X as Yt,Y as Jt,Z as $e,q as W,$ as Qt,a0 as Xt,a1 as dt,a2 as J,a3 as O,a4 as Zt,a5 as es,a6 as ts,a7 as ss,a8 as as,a9 as ns,aa as q,ab as Q,ac as is,e as os,ad as Te,ae as Ce,af as ds,ag as ct,ah as ce,ai as lt,aj as cs,u as ls}from"./audio-CWypTcq2.js";import{a as ee,M as we,s as rt,b as ut,m as rs,c as us,d as ms,e as ps,r as vs,p as gs,f as fs}from"./sortable-8ipoRzjA.js";const D=400,F=140,hs=[255,253,245],Pe=.6,he=e=>(e/=255)<=.04045?e/12.92:((e+.055)/1.055)**2.4,je=([e,t,s])=>.2126*he(e)+.7152*he(t)+.0722*he(s),bs=(e,t)=>{const s=je(e),n=je(t);return(Math.max(s,n)+.05)/(Math.min(s,n)+.05)},ys=e=>[0,1,2].map(t=>Math.round(e.reduce((s,n)=>s+n[t],0)/e.length*.45));function ks(e,t,s){for(let n=0;n<Pe;n+=.03)if(e.filter(r=>bs(hs,r.map((i,l)=>i+(t[l]-i)*n))<s).length<=e.length*.06)return n;return Pe}async function $s(e){const t=e.cloneNode(!0);t.setAttribute("xmlns","http://www.w3.org/2000/svg"),t.setAttribute("width",D),t.setAttribute("height",F),t.insertAdjacentHTML("afterbegin","<style>.beacon-flash{opacity:0}</style>");const s=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(t)],{type:"image/svg+xml"}));try{const n=new Image;n.src=s,await n.decode();const o=Object.assign(document.createElement("canvas"),{width:D,height:F}).getContext("2d",{willReadFrequently:!0});return o.drawImage(n,0,0,D,F),o.getImageData(0,0,D,F).data}finally{URL.revokeObjectURL(s)}}function ws(e,t,s){const n=document.createRange();n.selectNodeContents(e);const o=n.getBoundingClientRect(),r=t.getScreenCTM()?.inverse();if(!r||!o.width)return[];const i=(m,p)=>[(m*r.a+r.e)*D/800,(p*r.d+r.f)*F/280],[l,f]=i(o.left-3,o.top),[d,u]=i(o.right+3,o.bottom),v=[];for(let m=Math.max(0,Math.floor(f));m<=Math.min(F-1,u);m++)for(let p=Math.max(0,Math.floor(l));p<=Math.min(D-1,d);p++){const $=(m*D+p)*4;v.push([s[$],s[$+1],s[$+2]])}return v}function _s(e,t){let s="",n=null,o=0;async function r(i=s){const l=++o,f=e.querySelector(".hero-svg");if(!(!f||!e.offsetWidth)){if(i!==s||!n){const d=await $s(f).catch(()=>null);if(l!==o||!d||!f.isConnected)return;[s,n]=[i,d]}for(const[d,u]of t){const v=ws(d,f,n);if(!v.length)continue;const m=ys(v);d.style.setProperty("--shade",`rgb(${m})`),d.style.setProperty("--veil",ks(v,m,u).toFixed(2))}}}return new ResizeObserver(()=>r()).observe(e),r}const xs=24*36e5,z={info:null,step:"",percent:0};function Es({info:e,step:t,percent:s}){const n=e.found;return t==="checking"?k("正在检查…"):t==="download"?s<100?k("正在下载 {n}%",{n:s}):k("正在安装，马上会重新打开"):t==="no-download"?k("下载没有完成，再试一次，或去下载页手动下载"):t==="no-verify"?k("下载的文件没有通过验证，没有安装。请去下载页看看"):t==="no-install"?k("Windows 没有让安装包运行。可以去下载页手动安装"):t==="silent"?k("没查到，可能连不上 GitHub。等会儿再试，或去下载页看看"):n&&e.zip?k("有新版本 {v}。请到下载页下载新的 zip，设置和统计都会保留",{v:n}):n?e.installed?k("有新版本 {v}。更新时会重启，设置和统计都会保留",{v:n}):k("有新版本 {v}。这份是自己编译的，请到下载页看看",{v:n}):k(t==="latest"?"已经是最新版本":"只问 GitHub 有没有新版本，不带使用数据")}const Bs=(e,t)=>`
  <section class="desk-card" id="update-card" hidden>
    <div class="desk-head"><h3>版本与更新</h3><small id="update-version"></small></div>
    <div class="form-row">
      <div><div>检查新版本</div><div class="scene-sub" id="update-line" role="status"></div></div>
      <div class="set-resets update-buttons">
        <button type="button" class="btn-ghost" data-update="page">打开下载页</button>
        <button type="button" class="btn-ghost" data-update="check">检查</button>
        <button type="button" class="btn-primary" data-update="install">更新并重启</button>
      </div>
    </div>
    ${t("update_check","自动检查新版本",e.update_check===!0,"打开软件时和之后每天问一次。下载和安装都等你点")}
  </section>`,Is=()=>!!z.info;function re(){const{info:e,step:t}=z,s=t==="checking"||t==="download",n=document.getElementById("btn-update");n.hidden=!e?.found,e?.found&&(n.textContent=k("更新到 {v}",{v:e.found}));const o=document.getElementById("update-card");if(!o||(o.hidden=!e,!e))return;document.getElementById("update-version").textContent=k("当前 {v}",{v:e.version}),document.getElementById("update-line").textContent=Es(z);const r={check:!e.found,install:e.found&&e.installed,page:t==="silent"||t.startsWith("no-")||e.found&&!e.installed};for(const i of o.querySelectorAll("[data-update]"))i.hidden=!r[i.dataset.update],i.disabled=s}const ue=e=>(Object.assign(z,{step:e,percent:0}),re());async function mt(e=!1){if(z.step==="checking"||z.step==="download")return;const t=z.step;ue("checking");const s=await M("check_update");s&&(z.info.found=s.found),ue(s?.ok?s.found?"":"latest":e?t:"silent")}async function Ls(){ue("download");const e=await M("install_update");ue(`no-${e||"install"}`)}function Ms(e){const t=e.target.closest("[data-update]")?.dataset.update;return t==="check"&&mt(),t==="install"&&Ls(),t==="page"&&M("open_link",{url:`${jt}/releases/latest`}),!!t}async function Ss(e){if(!await Ge()||(z.info=await M("update_info"),!z.info))return;re();const{listen:t}=await Ye(async()=>{const{listen:n}=await import("./event-BpJs8Uy7.js");return{listen:n}},__vite__mapDeps([0,1]),import.meta.url);t("update-progress",n=>{z.percent=n.payload,re()});let s=0;setInterval(()=>{!e()||Date.now()<s||(s=Date.now()+xs,mt(!0))},6e4)}const oe=(e,t,s)=>`<div class="tour-picks" role="group">${t.map(([n,o])=>`<button type="button" data-set="${e}" data-value="${n}" class="${String(n)===String(s)?"on":""}" aria-pressed="${String(n)===String(s)}">${o}</button>`).join("")}</div>`,G=(e,t)=>`<div class="tour-field"><span>${e}</span>${t}</div>`,Y=(e,t,s,n="")=>`<label class="tour-tick"><input type="checkbox" data-tick="${e}" ${s?"checked":""} /><span>${t}${n?`<small>${n}</small>`:""}</span></label>`,Oe=[{title:"一分钟，调成你的样子",text:"它会估算你的眼睛有多累，挑一个不打断你的时候提醒休息。先选语言和喜欢的风景，之后都能在设置里改。",body:({desk:e})=>`
      <div class="tour-picks" role="group" aria-label="界面语言">${Qe.map(([t,s])=>`<button type="button" data-lang="${t}" translate="no" lang="${t}" class="${t===Be()?"on":""}">${s}</button>`).join("")}</div>
      <div class="tour-themes">${Xe.map(t=>`<button type="button" data-theme-id="${t.id}" class="${j(e.theme)===t.id?"on":""}" aria-pressed="${j(e.theme)===t.id}">
        <i style="background:linear-gradient(100deg, ${t.heroBg} 42%, ${t.swatch} 42% 72%, ${t.swatch2} 72%)"></i>${t.name}</button>`).join("")}</div>`},{at:"#hero-map",title:"多久休息一次",text:"大数字是离下次休息还有多久。看小字、画面偏亮、操作密集时走得快一些，轻松时走得慢一些。快到时间时，它等你停手、切换窗口或暂停视频才开口。",body:({config:e})=>G("平时多久提醒",oe("adaptive_min",[20,25,30,45,60].map(t=>[t,`${t} 分`]),Math.round(e.adaptive_s/60)))+G("每次最多休息",oe("max_break_s",[60,90,120,180].map(t=>[t,`${t} 秒`]),e.max_break_s))},{at:".scene-row",title:"要不要让它看画面",text:"打开后，它能分清你在写代码、看视频还是读长文，也算得更准。画面只在这台电脑上算出亮度、文字多少和变化，不保存截图，也不上传。不打开也能用，只按时间和键鼠估算。",body:({signals:e})=>oe("capture",[["on","打开"],["off","先不用"]],e.capture_requested?"on":"off")},{macHide:!0,title:"要不要加上摄像头",text:"这一步可选，不打开也能正常使用。打开后，休息提醒会更准，也能提醒你坐得太近。",body:Ot},{at:"#view-main .desk-top-split > .desk-card",title:"专心一段时间",text:"拖动圆环定时长，按开始就行。专注时默认不打扰你，结束时再建议休息。",body:({config:e})=>G("专注期间的休息提醒",oe("pom_remind",[["smart","太累才提醒"],["always","照常"],["never","不提醒"]],e.pom_remind||"smart"))},{at:".desk-notes",title:"把要做的事放在旁边",text:"写下今天要做的一件事。做完打勾，如果眼睛也累了，它会顺便问你要不要歇一下。",body:()=>'<form class="tour-todo"><input class="field-input" maxlength="80" placeholder="今天要做的一件事" aria-label="今天要做的一件事" /><button class="btn-ghost">添加</button></form>'},{at:".widget-studio-card",title:"放一个摆件在桌面上",text:"它一直在桌面一角，点一下就能开始休息。选几样你想随时看到的，挂在它下面。",body:({desk:e})=>{const t=ee(e);return`<div class="tour-picks" role="group">${["pomodoro","todo","load","today","hours","rest"].map(s=>`<button type="button" data-card="${s}" class="${t.includes(s)?"on":""}" aria-pressed="${t.includes(s)}">${we[s].label}</button>`).join("")}</div>
        ${Y("widget","现在就放到桌面上",e.widget_open)}`}},{title:"最后几个习惯",text:"",body:e=>{const{config:t,sound_presets:s=[],zones:n=[],sky:o}=e,r=S(e),i=r&&e.startup_status?e.startup_status==="enabled":!!t.startup;return G("提醒的声音",`<span class="tour-row"><select data-change="sound">${s.map(l=>`<option value="${l.code}" ${t.sound_preset===l.code?"selected":""}>${x(l.label)}</option>`).join("")}</select><button type="button" class="btn-ghost" data-listen>试听</button></span>`)+G("时区",`<select data-change="zone"><option value="">${o?.local.here?`自动（${o.local.here}）`:"自动"}</option>${n.map(l=>`<option value="${l.id}" ${t.zone===l.id?"selected":""}>${l.label}</option>`).join("")}</select>`)+`<div class="tour-ticks">${Y("startup",r?"登录时自动启动":"开机时自动启动",i,r?"安静地待在菜单栏里":"安静地待在托盘里")}
        ${Y("post_game","打完一局游戏后建议休息",t.post_game!==!1,"游戏进行中到了时间，也会在角落提醒")}
        ${Y("pet","显示小动物",t.pet!==!1,"你坐久了它会打哈欠")}
        ${Is()?Y("update_check","自动检查新版本",t.update_check,"每天问一次 GitHub，不带使用数据。装不装由你点"):""}</div>`}},{title:"准备好了",text:"到时候，屏幕角落会出现这样一张卡片，不抢键盘，也不挡你打字：",body:({live:e})=>`<div class="tour-cue" inert>
        <small>现在正好有空</small><b>${x(e.choice?.name||"室内远眺")} · ${e.choice?.seconds||60} 秒</b>
        <span class="tour-row"><i class="btn-primary">开始休息</i><i class="btn-ghost">换一个</i><i class="btn-ghost">稍后</i></span></div>
      <ul class="tour-tips"><li>没点卡片，它会自己收起，2 分钟后再来，之后间隔越来越长。</li><li>已经歇过了？点「刚休息过」，时间重新算。</li><li>不想被打扰，点「免打扰」或「❚❚」。</li><li>认错了你在做的事，在「不对？」里改，下次就认得。</li></ul>`}];function Ts(e,t=0){document.querySelector(".tour")?.remove();const s=document.createElement("div");s.className="tour",s.innerHTML='<div class="tour-shade"></div><div class="tour-ring"></div><div class="tour-card" role="dialog" aria-modal="true" tabindex="-1"></div>';const[n,o,r]=s.children,i=S(e.state())?Oe.filter(g=>!g.macHide):Oe;let l=Math.max(0,Math.min(i.length-1,t)),f=0;const d=()=>j(e.state().desk.theme);function u(){const{title:g,text:h,body:y}=i[l],E=l===i.length-1;r.innerHTML=N(`
      <h2>${g}</h2>${h?`<p>${h}</p>`:""}
      <div class="tour-body">${y(e.state())}</div>
      <footer><span class="tour-dots" aria-label="第 ${l+1} 步，共 ${i.length} 步">${i.map((I,T)=>`<i class="${T===l?"on":T<l?"past":""}"></i>`).join("")}</span>
        ${E?"":'<button type="button" class="link-btn" data-go="close">跳过</button>'}
        ${l?'<button type="button" class="btn-ghost" data-go="back">上一步</button>':""}
        <button type="button" class="btn-primary" data-go="${E?"close":"next"}">${E?"开始用":"下一步"}</button></footer>`),r.setAttribute("aria-label",r.querySelector("h2").textContent),v()}function v(){const h=(i[l].at&&document.querySelector(i[l].at))?.getBoundingClientRect(),y=innerWidth,E=innerHeight;s.classList.toggle("is-middle",!h?.width);const{offsetWidth:I,offsetHeight:T}=r;if(!h?.width){n.style.clipPath="none",r.style.translate=`${Math.round((y-I)/2)}px ${Math.round(Math.max(12,(E-T)/2))}px`;return}const[B,_,L,w]=[Math.max(4,h.left-6),Math.max(4,h.top-6),Math.min(y-4,h.right+6),Math.min(E-4,h.bottom+6)];n.style.clipPath=`path(evenodd, "M0 0H${y}V${E}H0Z M${B+18} ${_}H${L-18}Q${L} ${_} ${L} ${_+18}V${w-18}Q${L} ${w} ${L-18} ${w}H${B+18}Q${B} ${w} ${B} ${w-18}V${_+18}Q${B} ${_} ${B+18} ${_}Z")`,Object.assign(o.style,{left:`${B}px`,top:`${_}px`,width:`${L-B}px`,height:`${w-_}px`});const C=(ne,ie)=>Math.round(Math.max(12,Math.min(ie-12,ne))),A={x:C((B+L-I)/2,y-I),y:C((_+w-T)/2,E-T)},fe=[[y-L-I,L+14,A.y],[B-I,B-I-14,A.y],[E-w-T,A.x,w+14],[_-T,A.x,_-T-14]],[Tt,Ct,Pt]=fe.reduce((ne,ie)=>ie[0]>ne[0]?ie:ne);r.style.translate=Tt>=20?`${Math.round(Ct)}px ${Math.round(Pt)}px`:`${y-I-12}px ${E-T-12}px`}function m(g){Ze(d(),g-l),l=g,document.querySelector(i[l].at||null)?.scrollIntoView({block:"center"}),r.classList.remove("is-in"),r.offsetWidth,r.classList.add("is-in"),u(),r.focus({preventScroll:!0})}function p(){clearInterval(f),s.remove(),removeEventListener("resize",v),document.removeEventListener("keydown",c,!0),e.dispatch("save_config",{config:{toured:!0}}),e.onClose?.()}const $=async(g,h)=>{P(d()),g==="capture"?h==="on"!=!!e.state().signals.capture_requested&&(h==="on"&&S(e.state())&&e.requestScreenPermission&&await e.requestScreenPermission(),await e.dispatch("toggle_capture")):g==="adaptive_min"?await e.dispatch("save_config",{config:{adaptive_s:h*60,fixed_s:h*60}}):await e.dispatch("save_config",{config:{[g]:Number(h)||h}}),u()};s.addEventListener("click",async g=>{if(await pe(g,e,u))return;const h=g.target.closest("button");if(!h)return;const y=h.dataset;if(y.go==="close")return p();if(y.go)return m(l+(y.go==="next"?1:-1));if(y.lang)return e.lang(y.lang,l);if(y.set)return $(y.set,y.value);if(y.themeId)return Je(Number(y.themeId)),await e.dispatch("desk_set_theme",{theme:Number(y.themeId)}),u();if(y.card){const E=ee(e.state().desk);return P(d()),await e.dispatch("desk_widget_config",{widget_modules:E.includes(y.card)?E.filter(I=>I!==y.card):[...E,y.card]}),u()}"listen"in y&&K(e.state().config,"start",{force:!0})}),s.addEventListener("toggle",v,!0),s.addEventListener("change",async g=>{const{change:h,tick:y}=g.target.dataset;h==="sound"?(await e.dispatch("desk_set_sound",{preset:g.target.value}),K(e.state().config,"start",{force:!0})):h==="zone"?await e.dispatch("save_config",{config:{zone:g.target.value}}):y==="widget"?await e.widget(g.target.checked):y==="startup"&&S(e.state())&&e.setStartup?(await e.setStartup(g.target.checked),u()):y&&await e.dispatch("save_config",{config:{[y]:g.target.checked}})}),s.addEventListener("submit",async g=>{g.preventDefault();const h=g.target.querySelector("input"),y=h.value.trim();if(!y)return h.focus();h.value="",P(d()),await e.dispatch("desk_task_add",{text:y}),m(l+1)});function c(g){if(g.key==="Escape")return g.stopPropagation(),p();if(g.key!=="Tab")return;const h=[...r.querySelectorAll("button, input, select")],y=g.shiftKey?h[0]:h.at(-1);(document.activeElement===y||!r.contains(document.activeElement)||g.shiftKey&&document.activeElement===r)&&(g.preventDefault(),(g.shiftKey?h.at(-1):h[0]).focus())}document.addEventListener("keydown",c,!0),addEventListener("resize",v),document.body.append(s),m(l),f=setInterval(v,500)}function Cs(e,t,s){document.querySelector(".vista-view")?.remove();const n=document.createElement("div");n.tabIndex=-1;let o=0,r="";const i=document.activeElement;function l(){const v=e(),m=ke(v),p=[m.theme,m.scene.id,m.phase,m.held,m.picked,m.season,v.live.paused].join("|");if(p===r)return f();r=p,n.className=`vista-view ${Ie[m.theme].tone==="dark"||m.phase==="night"?"is-dark":""} ${v.live.paused?"paused":""}`;const $=le[m.theme],c=(g,h,y,E)=>`<button data-${g}="${h}" class="${E?"on":""}">${y}</button>`;n.innerHTML=N(`
      <button class="vista-close" data-close title="关闭（Esc）" aria-label="关闭">×</button>
      <div class="vista-frame">${et(m.theme,{progress:.4,resting:!1,paused:v.live.paused,task:v.live.coarse_task,...m}).replace("xMaxYMid slice","xMidYMid meet")}<div class="pet-host"></div></div>
      ${$.length>1?`<div class="vista-row">${c("scene","","跟着时间换",!m.picked)}${$.map(g=>c("scene",g.id,g.name,m.picked&&g.id===m.scene.id)).join("")}</div>`:""}
      <div class="vista-row">${c("phase","","此刻",!m.held)}${At.map(([g,h])=>c("phase",g,h,m.held===g)).join("")}</div>`),tt(n.querySelector(".hero-svg")),f()}function f(){const v=e(),m=ke(v).theme;ut(n.querySelector(".pet-host"),m,v.live,m===9&&v.config.pet!==!1)}function d(){clearInterval(o),n.remove(),document.removeEventListener("keydown",u),i?.focus(),s?.()}const u=v=>v.key==="Escape"&&d();n.addEventListener("click",async v=>{const m=v.target.closest(".pet-host");if(m)return rt(m);const p=v.target.closest("button");if(p){if("close"in p.dataset)return d();await t("phase"in p.dataset?{vista_phase:p.dataset.phase}:{vista:p.dataset.scene}),l()}}),document.addEventListener("keydown",u),document.body.append(n),l(),n.focus(),o=setInterval(l,2e4)}const de='<svg viewBox="0 0 20 20"><path d="M2 18C1 7 8 1 19 1c0 11-6 18-17 17zM2 18L13 7" fill="currentColor" stroke="var(--bg)" stroke-width="1"/></svg>',Ps=[{kind:"leaf",count:13,size:[10,22],time:[22,40],art:de},{kind:"sand",count:20,size:[2,5],time:[14,30],art:""},{kind:"star",count:34,size:[1.5,3.5],time:[4,10],art:""},{kind:"ember",count:16,size:[5,16],time:[18,34],art:""},{kind:"petal",count:16,size:[7,14],time:[20,38],art:de},{kind:"gold",count:24,size:[3,6],time:[16,32],art:""},{kind:"rain",count:30,size:[14,34],time:[1.6,3.2],art:""},{kind:"snow",count:30,size:[2.5,6],time:[16,34],art:""},{kind:"maple",count:12,size:[9,17],time:[20,36],art:de},{kind:"star",count:40,size:[1.2,3.2],time:[4,11],art:""},{kind:"leaf",count:12,size:[8,15],time:[22,40],art:de}];function js(e,t){const s=Ps[t],n=([o,r])=>o+Math.random()*(r-o);e.className=`ambient ambient-${s.kind}`,e.innerHTML='<b class="glow g1"></b><b class="glow g2"></b>'+Array.from({length:s.count},()=>{const o=n(s.time);return`<i style="left:${(Math.random()*100).toFixed(1)}%;top:${(Math.random()*100).toFixed(1)}%;--s:${n(s.size).toFixed(1)}px;--t:${o.toFixed(1)}s;--d:-${(Math.random()*o).toFixed(1)}s">${s.art}</i>`}).join("")}const Os=["编程编辑","阅读","视频","游戏","其他"],Ae=e=>`${String(Math.floor(e/60)).padStart(2,"0")}:${String(Math.round(e)%60).padStart(2,"0")}`,pt=[["smart","智能"],["always","照常"],["never","不提醒"]],As={smart:"先不打扰，太累时才提醒",always:"到时间就提醒",never:"直到这轮结束"},qs={near:"小字阅读",glare:"画面偏亮",dynamic:"画面变化",interaction:"持续操作",cumulative:"连续用眼"};function se(e,t){e&&(e.classList.remove(t),e.offsetWidth,e.classList.add(t))}function vt(e){return{编程编辑:"</>",阅读:"Aa",视频:"▶",游戏:"◈",写代码:"</>",写文档:"¶",聊天:"…",填表格:"▦",读长文:"Aa",刷图文:"▣",看幻灯片:"▭",看视频:"▶",修图设计:"✎","用 AI":"✦"}[e]||"◎"}function qe(e){return e.includes("闭眼")||e.includes("眨眼")?"☾":e.includes("走动")||e.includes("肩颈")?"↗":"◎"}function zs(e,t,s,n){const o=(e||[]).map(m=>Array.isArray(m)?m[t]:null),r=120,i=26;if(!o.length||o.every(m=>m==null))return`<svg class="metric-spark" viewBox="0 0 ${r} ${i}" preserveAspectRatio="none"><line x1="0" y1="${i-5}" x2="${r}" y2="${i-5}" stroke="${s}" stroke-opacity="0.24" stroke-dasharray="3 3" stroke-width="1.2"/></svg>`;const l=o.map(m=>m==null?0:Math.max(0,Math.min(1.15,Number(m)))),f=l.length;if(t===0||n===3){const m=r/Math.max(1,f),p=l.map(($,c)=>{const g=Math.max(2,Math.min(i-2,$*(i-3)));return`<rect x="${(c*m).toFixed(1)}" y="${(i-g).toFixed(1)}" width="${Math.max(1.1,m-.8).toFixed(1)}" height="${g.toFixed(1)}" rx="0.8" fill="${s}" fill-opacity="${(.35+Math.min(.6,$*.6)).toFixed(2)}"/>`}).join("");return`<svg class="metric-spark" viewBox="0 0 ${r} ${i}" preserveAspectRatio="none">${p}</svg>`}const d=r/Math.max(1,f-1),v=l.map((m,p)=>`${(p*d).toFixed(1)},${(i-2-Math.min(1,m)*(i-6)).toFixed(1)}`).join(" ");return`<svg class="metric-spark" viewBox="0 0 ${r} ${i}" preserveAspectRatio="none">
    <polygon points="0,${i} ${v} ${r},${i}" fill="${s}" fill-opacity="0.16"/>
    <polyline points="${v}" fill="none" stroke="${s}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`}const a={view:"main",setPage:"remind",columns:"",allApps:!1,state:null,apps:[],opened:!1,breakSuggestBanner:!1,restedPopover:!1,focusPopover:!1,recapMode:"daily",tlScope:"round",selectedTlId:null,profileRange:7,profileMetric:"load",lastHeroKey:"",widgetPrevTheme:-1,lastToastId:0,lastCueKey:"",lastRestTick:-1,lastPomTick:-1,popTodo:-1,theme:-1,noteDirty:!1,noteSaveTimer:null,pomDial:null,armed:"",cleared:0,clearedTimer:null,noteFit:"",scaling:!1,chipSorter:null,inTauri:!1,macStartupStatus:"",stopTicker:null,tickerUsesWorker:!1};async function b(e,t={}){const s=await te(e,t);return s&&s.state?U(s.state):U(await Z()),s}function Ns(){const e=document.getElementById("app-root");e.innerHTML=N(`
    <div class="ambient" id="ambient" aria-hidden="true"></div>
    <header class="topbar" id="titlebar">
      <div class="brand">
        <div class="brand-badge" id="brand-badge">◎</div>
        <span translate="no">${at()}</span>
      </div>

      <nav class="nav-center" aria-label="主导航">
        <button class="nav-tab active" data-nav="main">主页</button>
        <button class="nav-tab" data-nav="analytics">统计与时间线</button>
        <button class="nav-tab" data-nav="settings">设置</button>
      </nav>

      <div class="topbar-right">
        <button class="pill-btn accent-soft" id="btn-update" hidden></button>
        <button class="pill-btn accent-soft" id="btn-launch-widget">桌面摆件</button>
        <button class="pill-btn" id="btn-sound-toggle" title="交互音效">🔊</button>
        <div class="win-controls" id="win-controls">
          <button class="win-btn" data-win="min" title="最小化">─</button>
          <button class="win-btn" data-win="max" title="最大化 / 还原">□</button>
          <button class="win-btn close" data-win="close" title="隐藏到托盘">×</button>
        </div>
      </div>
    </header>

    <div class="view-scroll">
      <!-- VIEW 1: MAIN WORKSPACE -->
      <main id="view-main" class="workspace-grid">
        <section class="surface" id="main-card">
          <div id="rest-sanctuary" class="rest-sanctuary hidden"><div class="rest-pet pet-host" id="rest-pet"></div><div id="rest-body" style="display:contents"></div></div>

          <div id="work-surface">
            <div class="hero-map" id="hero-map">
              <div class="hero-art" id="hero-art"></div>
              <div class="hero-frame"><div class="pet-host" id="hero-pet"></div></div>
              <div class="hero-overlay">
                <div class="hero-top">
                  <div>
                    <div><span class="hero-kicker hero-line" id="hero-kicker">距离下次休息</span></div>
                    <div><span class="hero-digits hero-line" id="hero-digits">16:05</span></div>
                    <div class="hero-sub">
                      <span id="hero-mode-tag" class="hero-line">按用眼负荷计时</span>
                      <span class="focus-task-tag hidden" id="hero-focus-task"></span>
                    </div>
                  </div>
                  <div class="hero-side"><div class="hero-actions">
                    <button class="glass-btn icon-only" id="hero-vista" title="全屏看这幅景，或换一处" aria-label="全屏看这幅景，或换一处"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/></svg></button>
                    <button class="glass-btn icon-only" id="btn-pause" title="暂停 / 继续">❚❚</button>
                    <div class="menu-wrap">
                      <button class="glass-btn" id="btn-focus">免打扰</button>
                      <div class="popover hidden" id="focus-popover" style="top:calc(100% + 8px);bottom:auto;">
                        <button data-focus-min="15">15 分钟内不提醒</button>
                        <button data-focus-min="30">30 分钟内不提醒</button>
                        <button data-focus-min="60">60 分钟内不提醒</button>
                        <button data-focus-min="0">恢复提醒</button>
                      </div>
                    </div>
                  </div></div>
                </div>

                <div class="hero-rail-wrap">
                  <div class="brief">
                    <span class="hero-line">今日用眼<b id="brief-today"></b></span>
                    <span class="hero-line">用眼强度<b id="brief-pace"></b></span>
                    <span class="hero-line">有效休息<b id="brief-rests"></b></span>
                    <span class="brief-more hero-line">点一下画面，看全部</span>
                    <span class="brief-rest hero-line" id="brief-rest"></span>
                    <button class="btn-primary" id="brief-start">开始休息</button>
                  </div>
                  <div class="hero-rail-track">
                    <div class="hero-rail-fill" id="hero-rail-fill" style="width:45%">
                      <span class="hero-rail-thumb"></span>
                    </div>
                    <div class="hero-rail-debt hidden" id="hero-rail-debt"></div>
                  </div>
                  <div class="hero-rail-meta">
                    <span id="hero-elapsed" class="hero-line">已用 13:55</span>
                    <div class="hero-spots hero-line" id="hero-spots"></div>
                    <span id="hero-target" class="hero-line">目标 30:00</span>
                  </div>
                </div>
              </div>
            </div>

            <div id="work-body">
            <div class="card-body">
              <div class="scene-row">
                <div class="scene-left">
                  <div class="scene-tile" id="scene-tile">&lt;/&gt;</div>
                  <div>
                    <div class="scene-title"><span id="scene-title">编程编辑</span>
                      <select class="scene-fix hidden" id="scene-fix" title="告诉它你在做什么，下次就认得"></select>
                      <button class="scene-pin hidden" id="scene-pin"></button></div>
                    <div class="scene-sub" id="scene-sub">根据当前应用和操作判断</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button class="btn-ghost" id="btn-toggle-capture" style="padding:5px 10px;font-size:12px;">屏幕分析</button>
                  <button class="btn-ghost" id="btn-toggle-charts" style="padding:5px 10px;font-size:12px;">收起曲线</button>
                </div>
              </div>

              <div class="metric-lbl hidden" id="blind-note"></div>
              <div class="signals-grid" id="signals-grid">
                <div class="metric-box"><div class="metric-lbl">操作强度</div><div class="metric-val" id="m-val-0">适中</div><div id="m-spark-0"></div></div>
                <div class="metric-box"><div class="metric-lbl">高亮面积</div><div class="metric-val" id="m-val-1">34%</div><div id="m-spark-1"></div></div>
                <div class="metric-box"><div class="metric-lbl">文字多少</div><div class="metric-val" id="m-val-2">54%</div><div id="m-spark-2"></div></div>
                <div class="metric-box"><div class="metric-lbl">画面变化</div><div class="metric-val" id="m-val-3">8%</div><div id="m-spark-3"></div></div>
                <div class="metric-box" id="m-box-4"><div class="metric-lbl">屏幕调暗</div><div class="metric-val" id="m-val-4">0%</div><div id="m-spark-4"></div></div>
              </div>
              <div id="cam-strip"></div>

              <div>
                <div class="pace-head">
                  <div class="pace-title">
                    <span>用眼强度</span>
                    <span class="pace-pill" id="pace-pill"></span>
                    <span class="pace-speed" id="pace-speed"></span>
                  </div>
                  <span class="pace-when" id="pace-when"></span>
                </div>
                <div class="pace" id="pace">
                  <div class="pace-track"><i></i><i></i><i></i></div>
                  <span class="pace-mark" id="pace-mark"></span>
                  <div class="pace-names">${Dt.map(t=>`<span>${t}</span>`).join("")}</div>
                </div>
                <div class="load-strip" id="load-strip" title="这轮用眼的来源"></div>
                <div class="load-legend" id="load-legend"></div>
              </div>

              <div class="reason-box" id="reason-box"></div>
              <div class="debt-banner hidden" id="debt-banner"></div>
              <div class="stats-strip" id="stats-strip"></div>
            </div>

            <div id="inline-return-banner" class="inline-banner hidden"></div>
            <div id="inline-feeling-banner" class="inline-banner hidden"></div>
            <div id="inline-todo-break-banner" class="inline-banner hidden"></div>

            <footer class="card-footer">
              <div class="footer-ornament" id="footer-ornament"></div>
              <div class="proposal-left">
                <div class="scene-tile" id="proposal-icon" style="width:38px;height:38px;">◎</div>
                <div>
                  <div class="scene-sub">建议休息</div>
                  <div class="proposal-name" id="proposal-name">室内远眺 · 70 秒</div>
                </div>
              </div>
              <div class="footer-btns">
                <button class="btn-ghost" id="btn-replace-act">换一个</button>
                <div class="menu-wrap">
                  <button class="btn-ghost" id="btn-mark-rested">刚休息过 ▾</button>
                  <div class="popover hidden" id="rested-popover">
                    <button data-rested-s="30">离开约 30 秒</button>
                    <button data-rested-s="60">休息约 1 分钟</button>
                    <button data-rested-s="120">休息约 2 分钟</button>
                    <button data-rested-s="180">走动约 3 分钟</button>
                    <button data-rested-s="300">休息 5 分钟以上</button>
                  </div>
                </div>
                <button class="btn-primary" id="btn-start-rest">开始休息</button>
              </div>
            </footer>
            </div>
          </div>
        </section>

        <!-- RIGHT SIDE: Pomodoro (left) + Todo & Note (right) side-by-side, Widget Studio below -->
        <aside class="desk-column">
          <div class="desk-top-split">
            <section class="desk-card">
              <div class="desk-head">
                <h3>番茄钟</h3>
                <small id="desk-rounds">今日 0 轮</small>
              </div>
              <div class="pom-layout">
                <div id="pom-dial-container"></div>
                <div class="chip-row pom-presets" id="pom-presets">
                  ${[25,45,60,90,120].map(t=>`<button class="chip-toggle" data-pom-min="${t}">${t}</button>`).join("")}
                </div>
                <div class="pom-controls">
                  <button class="btn-primary" id="btn-pom-toggle" style="padding:7px 16px;font-size:12.5px;">开始</button>
                  <button class="btn-ghost" id="btn-pom-reset">重置</button>
                </div>
                <label class="pom-remind">期间休息提醒
                  <select id="pom-remind">${pt.map(([t,s])=>`<option value="${t}">${s}</option>`).join("")}</select>
                </label>
                <div class="scene-sub pom-remind-help" id="pom-remind-help"></div>
              </div>
            </section>

            <section class="desk-card desk-notes">
              <div class="notes"><div class="todo-part">
              <div class="desk-head">
                <h3>待办</h3>
                <small id="todo-count">0 / 0</small>
              </div>
              <div class="todo-input-row">
                <input type="text" class="field-input" id="todo-input" placeholder="记一件事，回车添加..." maxlength="80" />
                <button class="btn-ghost" id="btn-todo-add">添加</button>
              </div>
              <div class="todo-list" id="todo-list"></div>
              <div class="todo-foot" id="todo-foot"></div>
              </div><div class="note-part">
              <div class="desk-head" style="margin-top:10px;margin-bottom:6px;">
                <h3 style="font-size:13.5px;">随手记</h3>
                <small id="note-status">仅存本机</small>
              </div>
              <textarea class="quick-note" id="quick-note" placeholder="记点什么，会自动保存…"></textarea>
              </div></div>
            </section>
          </div>

          <!-- Desktop widget: contents, order and size -->
          <section class="desk-card widget-studio-card">
            <div class="desk-head" style="margin-bottom:8px;">
              <h3>桌面摆件</h3>
              <small id="widget-attach-hint">点一下添加或移除，拖动调整顺序</small>
            </div>
            <div class="widget-studio-row">
              <div class="widget-preview-stage" id="widget-preview-stage" title="也可以把右侧的标签拖到这里"></div>
              <div class="widget-studio-controls">
                <div class="chip-row" id="widget-attach-chips"></div>
                <div class="studio-foot">
                  <label class="w-size"><span>大小</span>
                    <input type="range" id="widget-scale" min="42" max="116" step="1" aria-label="摆件大小" /><b id="widget-scale-val"></b></label>
                  <button class="btn-primary" id="btn-open-widget-desk" style="padding:7px 14px;font-size:12.5px;">显示 / 隐藏</button>
                </div>
              </div>
            </div>
          </section>
        </aside>

        <!-- Shown only where a large window leaves room for them -->
        <section class="desk-card insight insight-hours" data-insight="hours"></section>
        <section class="desk-card insight insight-timeline" data-insight="timeline"></section>
        <section class="desk-card insight insight-recap" data-insight="habits"></section>
      </main>

      <!-- VIEW 2: ANALYTICS & TIMELINE -->
      <section id="view-analytics" class="hidden"></section>

      <!-- VIEW 3: SETTINGS -->
      <section id="view-settings" class="hidden"></section>
    </div>
  `),a.pomDial=rs(document.getElementById("pom-dial-container"),{onSetMinutes:t=>b("desk_pom_set",{minutes:t})}),Hs()}function Hs(){const e=document.getElementById("titlebar");e.addEventListener("mousedown",d=>{d.button!==0||d.target.closest("button")||a.inTauri&&M("win_start_drag")}),e.addEventListener("dblclick",d=>{d.target.closest("button")||a.inTauri&&M("win_toggle_maximize")}),document.getElementById("win-controls").addEventListener("click",d=>{const u=d.target.closest("[data-win]");if(!u||!a.inTauri)return;const v=u.dataset.win;v==="min"?M("win_minimize"):v==="max"?M("win_toggle_maximize"):v==="close"&&M("win_close")}),document.querySelector(".nav-center").addEventListener("click",async d=>{const u=d.target.closest("[data-nav]");if(!u)return;const v=["main","analytics","settings"];u.dataset.nav!==a.view&&Ze(j(a.state?.desk?.theme),v.indexOf(u.dataset.nav)-v.indexOf(a.view)),a.view=u.dataset.nav,a.state&&ae(),Me(a.view),se(document.getElementById(`view-${a.view}`),"view-enter"),a.columns="",a.view==="analytics"&&a.state&&$t(a.state),a.view!=="settings"&&xe(!0),a.view==="settings"&&a.state&&(a.apps=await st(),S(a.state)&&a.inTauri&&await _t(a.state),H(a.state))}),document.getElementById("btn-launch-widget").addEventListener("click",ze),document.getElementById("btn-update").addEventListener("click",()=>{a.setPage="general",document.querySelector('[data-nav="settings"]').click()}),document.getElementById("btn-sound-toggle").addEventListener("click",async()=>{const u=(await b("desk_sound_toggle"))?.sound??a.state?.desk?.sound??!0;it(u),u&&P(a.state?.desk?.theme||0)}),document.getElementById("hero-art").addEventListener("click",async d=>{!d.target.closest("[data-prop='tonearm']")||!a.state||(Yt(3,"tonearm"),await b("toggle_pause"))}),document.getElementById("btn-pause").addEventListener("click",()=>{Jt(j(a.state?.desk?.theme),!!a.state?.live.paused),b("toggle_pause")}),document.getElementById("hero-map").addEventListener("click",d=>{d.target.closest("button, .popover, .pet, [data-prop]")||be(a.opened)}),document.querySelector(".view-scroll").addEventListener("click",d=>{d.target.matches(".view-scroll, #view-main")&&be(!0)}),window.addEventListener("blur",()=>{clearTimeout(a.awayTimer),a.awayTimer=setTimeout(()=>!document.hasFocus()&&gt(),Ws)}),window.addEventListener("focus",()=>clearTimeout(a.awayTimer)),document.addEventListener("keydown",d=>{d.key==="Escape"&&!document.querySelector(".vista-view, .tour")&&!d.target.closest?.("input, textarea, select")&&be(!0)}),document.getElementById("cam-strip").addEventListener("click",d=>pe(d,{state:()=>a.state,dispatch:b},()=>{})),document.getElementById("brief-start").addEventListener("click",()=>document.getElementById("btn-start-rest").click()),document.getElementById("hero-vista").addEventListener("click",()=>{a.state&&($e(j(a.state.desk.theme)),Cs(()=>a.state,d=>b("desk_widget_config",d),()=>$e(j(a.state.desk.theme),!1)))}),document.getElementById("hero-spots").addEventListener("click",d=>{const u=d.target.closest("[data-spot]");u&&b("desk_widget_config",{vista:u.dataset.spot})});for(const d of["hero-pet","rest-pet"])document.getElementById(d).addEventListener("click",u=>{rt(u.currentTarget),P(j(a.state?.desk?.theme))});document.getElementById("scene-fix").addEventListener("change",async d=>{const u=d.target.value;d.target.value="",d.target.blur(),u&&await b("correct_scene",{label:u})}),document.getElementById("scene-pin").addEventListener("click",d=>{const{app:u,kind:v}=d.currentTarget.dataset;b("set_app_kind",{app:u,kind:v})}),document.getElementById("btn-focus").addEventListener("click",d=>{d.stopPropagation(),a.focusPopover=!a.focusPopover,a.restedPopover=!1,document.getElementById("focus-popover").classList.toggle("hidden",!a.focusPopover),document.getElementById("rested-popover").classList.add("hidden")}),document.getElementById("focus-popover").addEventListener("click",d=>{const u=d.target.closest("[data-focus-min]");u&&(a.focusPopover=!1,document.getElementById("focus-popover").classList.add("hidden"),P(a.state?.desk?.theme||0),b("set_focus",{minutes:Number(u.dataset.focusMin)}))}),document.getElementById("btn-toggle-capture").addEventListener("click",async()=>{S(a.state)&&!a.state?.signals?.capture_requested&&await Bt(),b("toggle_capture")}),document.getElementById("blind-note").addEventListener("click",d=>{d.target.closest("#btn-open-screen-perm")&&M("open_screen_recording_settings")}),document.getElementById("btn-toggle-charts").addEventListener("click",()=>{const d=a.state?.desk?.show_charts??!0;P(a.state?.desk?.theme||0),b("desk_widget_config",{show_charts:!d})}),document.getElementById("btn-replace-act").addEventListener("click",()=>{P(a.state?.desk?.theme||0),b("replace_activity")}),document.getElementById("btn-start-rest").addEventListener("click",()=>{K(a.state?.config,"start"),b("start_rest")}),document.getElementById("btn-mark-rested").addEventListener("click",d=>{d.stopPropagation(),a.restedPopover=!a.restedPopover,a.focusPopover=!1,document.getElementById("rested-popover").classList.toggle("hidden",!a.restedPopover),document.getElementById("focus-popover").classList.add("hidden")}),document.getElementById("rested-popover").addEventListener("click",d=>{const u=d.target.closest("[data-rested-s]");u&&(a.restedPopover=!1,document.getElementById("rested-popover").classList.add("hidden"),W(a.state?.desk?.theme||0,!0),b("mark_rested",{seconds:Number(u.dataset.restedS)}))}),document.addEventListener("click",()=>{a.focusPopover&&(a.focusPopover=!1,document.getElementById("focus-popover")?.classList.add("hidden")),a.restedPopover&&(a.restedPopover=!1,document.getElementById("rested-popover")?.classList.add("hidden"))}),document.getElementById("btn-pom-toggle").addEventListener("click",()=>{P(a.state?.desk?.theme||0),b("desk_pom_toggle")}),document.getElementById("btn-pom-reset").addEventListener("click",()=>{P(a.state?.desk?.theme||0),b("desk_pom_reset")}),document.getElementById("pom-presets").addEventListener("click",d=>{const u=Number(d.target.closest("[data-pom-min]")?.dataset.pomMin);!u||a.state?.desk?.running||(P(a.state?.desk?.theme||0),b("desk_pom_set",{minutes:u}))}),document.getElementById("pom-remind").addEventListener("change",d=>{b("save_config",{config:{pom_remind:d.target.value}})}),document.getElementById("todo-foot").addEventListener("click",async d=>{if(clearTimeout(a.clearedTimer),P(a.state?.desk?.theme||0),d.target.closest("[data-todo='clear']")){const u=await te("desk_tasks_clear_done");a.cleared=u?.removed||0,a.clearedTimer=setTimeout(()=>{a.cleared=0,a.state&&bt(a.state)},8e3),U(u?.state||await Z())}else d.target.closest("[data-todo='undo']")&&(a.cleared=0,await b("desk_tasks_undo_clear"))});const t=document.getElementById("todo-input"),s=()=>{const d=t.value.trim();d&&(t.value="",P(a.state?.desk?.theme||0),a.popTodo=(a.state?.desk?.tasks||[]).length,b("desk_task_add",{text:d}))};document.getElementById("btn-todo-add").addEventListener("click",s),t.addEventListener("keydown",d=>{d.key==="Enter"&&s()}),document.getElementById("view-main").addEventListener("click",Re),document.getElementById("view-main").addEventListener("change",He),document.getElementById("view-analytics").addEventListener("click",Re),document.getElementById("view-analytics").addEventListener("change",He),document.getElementById("todo-list").addEventListener("click",async d=>{const u=d.target.closest("[data-tidx]");if(!u)return;const v=Number(u.dataset.tidx);if(d.target.closest("[data-tact='toggle']")){const m=a.state?.desk?.tasks?.[v]?.done;W(a.state?.desk?.theme||0,!m),a.popTodo=v,(await b("desk_task_toggle",{index:v}))?.suggest_break&&(a.breakSuggestBanner=!0,_e(a.state))}else d.target.closest("[data-tact='focus']")?(P(a.state?.desk?.theme||0),await b("desk_task_focus",{index:v})):d.target.closest("[data-tact='delete']")&&await b("desk_task_delete",{index:v})});const n=document.getElementById("quick-note");n.addEventListener("input",()=>{a.noteDirty=!0,ge(),document.getElementById("note-status").textContent=k("保存中..."),clearTimeout(a.noteSaveTimer),a.noteSaveTimer=setTimeout(async()=>{await b("desk_note_save",{text:n.value}),a.noteDirty=!1;const d=document.getElementById("note-status");d&&(d.textContent=k("已保存"))},550)});const o=document.getElementById("widget-attach-chips"),r=document.getElementById("widget-preview-stage"),i=d=>{const u=r.getBoundingClientRect();return d.clientX>=u.left&&d.clientX<=u.right&&d.clientY>=u.top&&d.clientY<=u.bottom},l=d=>(P(a.state?.desk?.theme||0),b("desk_widget_config",{widget_modules:d}));o.addEventListener("click",d=>{const u=d.target.closest("[data-attach-chip]")?.dataset.attachChip;if(!u)return;const v=ee(a.state.desk);l(v.includes(u)?v.filter(m=>m!==u):[...v,u])}),a.chipSorter=us(o,{item:"[data-attach-chip]",onMove:(d,u)=>r.classList.toggle("drop-active",i(u)),onDrop:(d,u)=>{r.classList.remove("drop-active");const v=d.dataset.attachChip,m=ee(a.state.desk),p=[...o.children].map(c=>c.dataset.attachChip),$=p.filter(c=>m.includes(c)||c===v);u&&(m.includes(v)||p.indexOf(v)<m.length)?l($):u&&i(u)?l([...m,v]):ft(a.state.desk)}});const f=document.getElementById("widget-scale");f.addEventListener("input",()=>{a.scaling=!0,ht(Number(f.value)/100),ot({type:"scale",value:Number(f.value)/100})}),f.addEventListener("change",async()=>{a.scaling=!1,await b("desk_widget_config",{scale:Number(f.value)/100})}),document.getElementById("btn-open-widget-desk").addEventListener("click",ze),document.getElementById("rest-sanctuary").addEventListener("click",d=>{d.target.closest("[data-ract='complete']")?(W(a.state?.desk?.theme||0,!0),b("complete_rest")):d.target.closest("[data-ract='interrupt']")&&b("interrupt_rest")}),document.getElementById("inline-return-banner").addEventListener("click",d=>{d.target.closest("[data-ret='yes']")?(W(a.state?.desk?.theme||0,!0),b("confirm_return",{rested:!0})):d.target.closest("[data-ret='no']")&&b("confirm_return",{rested:!1})}),document.getElementById("inline-feeling-banner").addEventListener("click",d=>{d.target.closest("[data-feel='better']")?(W(a.state?.desk?.theme||0,!0),b("eye_feedback",{tired:!1})):d.target.closest("[data-feel='tired']")?b("eye_feedback",{tired:!0}):d.target.closest("[data-feel='skip']")&&b("eye_feedback",{tired:null})}),document.getElementById("inline-todo-break-banner").addEventListener("click",d=>{d.target.closest("[data-tb='start']")?(a.breakSuggestBanner=!1,K(a.state?.config,"start"),b("start_rest")):d.target.closest("[data-tb='dismiss']")&&(a.breakSuggestBanner=!1,_e(a.state))})}async function ze(){if(P(a.state?.desk?.theme||0),a.inTauri){const e=await M("toggle_widget");await b("desk_widget_config",{widget_open:!!e})}else{const e=a.state?.desk?.theme??0;window.open(`widget.html?theme=${e}`,"_blank","width=400,height=720")}}function Rs(e){const t=j(e.desk.theme),s=e.live,n=s.stamina,o=Math.max(0,Math.min(1,s.load/Math.max(1,s.target))),r=Math.round(o*20),i=ke(e);document.body.dataset.phase=i.hour,os(e,i);const l=`${t}|${i.scene.id}|${i.phase}|${i.season}|${s.paused}|${!!s.rest}|${t===3?s.coarse_task:""}|${r}`;document.getElementById("hero-map").classList.toggle("paused",s.paused),l!==a.lastHeroKey&&(a.lastHeroKey=l,document.getElementById("hero-art").innerHTML=N(et(t,{progress:o,paused:s.paused,resting:!!s.rest,task:s.coarse_task,...i})),tt(document.getElementById("hero-art")),document.getElementById("hero-map").style.setProperty("--focus",i.scene.focus));const f=le[t],d=document.getElementById("hero-spots");O(d,f.length<2?"":'<button class="spot-auto" data-spot="" title="跟着时间和季节自动换景">自动</button>'+f.map(g=>`<button data-spot="${g.id}" aria-label="换到${g.name}"><i></i><span>${g.name}</span></button>`).join(""));for(const g of d.children)g.classList.toggle("on",g.dataset.spot?g.dataset.spot===i.scene.id:!i.picked);ut(document.getElementById("hero-pet"),t,s,e.config.pet!==!1,i.scene.id,i.phase),document.getElementById("hero-kicker").textContent=k(s.paused?"提醒已暂停":s.focus_left>0?`免打扰还剩 ${J(s.focus_left)}`:s.idle_paused?"你没有在操作，计时已暂停":e.desk.holding?"距离下次休息 · 番茄钟期间先不打扰":"距离下次休息"),document.getElementById("hero-digits").textContent=J(s.estimate),document.getElementById("hero-mode-tag").textContent=k(e.config.strategy==="fixed"?"固定时间提醒":"按用眼负荷计时");const u=e.desk.tasks||[],v=e.desk.active_task>=0?u[e.desk.active_task]:null,m=document.getElementById("hero-focus-task");v&&!v.done?(m.textContent=k("当前：{a}",{a:v.text}),m.classList.remove("hidden")):m.classList.add("hidden"),document.getElementById("btn-pause").textContent=s.paused?"▶":"❚❚",document.getElementById("btn-pause").classList.toggle("active",s.paused),document.getElementById("btn-focus").classList.toggle("active",s.focus_left>0),document.getElementById("hero-rail-fill").style.width=`${Math.min(100,Math.round(o*100))}%`;const p=Math.max(0,1-(n.cap_ratio??1)),$=document.getElementById("hero-rail-debt");p>.01?($.style.width=`${Math.round(p*100)}%`,$.classList.remove("hidden")):$.classList.add("hidden"),document.getElementById("hero-elapsed").textContent=k(`已用 ${J(s.streak)}`),document.getElementById("hero-target").textContent=k(`目标 ${J(s.target)}`),a.legible??=_s(document.getElementById("hero-map"),[...document.querySelectorAll("#hero-map .hero-line")].map(g=>[g,g.id==="hero-digits"?1.4:1.9]));const c=`${t}|${i.scene.id}|${i.phase}|${i.season}`;c!==a.lastPicture&&a.legible(a.lastPicture=c)}function ae(e=a.state){const t=e.config?.home_layout||"even";t!=="immerse"&&(a.opened=!1);const s=t==="immerse"&&a.opened?"wide":t;document.body.classList.toggle("immersed",s==="immerse"&&a.view==="main"),document.body.classList.toggle("can-immerse",t==="immerse"&&a.opened),document.getElementById("hero-map").title=t!=="immerse"?"":k(a.opened?"点一下画面，只看景色":"点一下画面，看全部");const n=document.getElementById("view-main");n.dataset.layout!==s&&(n.dataset.layout=s,R(e),ge())}const Ws=1e4;function gt(){a.opened&&(a.opened=!1,ae())}function be(e){a.view!=="main"||a.state?.config?.home_layout!=="immerse"||a.opened!==e||(a.opened=!e,$e(j(a.state.desk.theme),!e),ae(),se(document.getElementById("view-main"),"view-enter"))}const Ds=[["immerse","沉浸","只有景色和时间；点画面展开，再点一下或离开 10 秒收回"],["view","赏景","整幅景色铺满上方，其他往下排"],["wide","宽景","景色占大半，信息仍在一屏里"],["even","均衡","景色和信息各占一半"],["info","信息","景色收成一条，多看数据和统计"]];function Fs(e){const t=j(e.desk.theme),s=e.live,n=e.signals,o=s.stamina,r=document.getElementById("rest-sanctuary"),i=document.getElementById("work-surface");if(s.rest){r.classList.remove("hidden"),i.classList.add("hidden"),r.classList.toggle("is-dimmed",!!s.rest.dim_rest);const _=s.rest.left;_>0&&_<=5&&_!==a.lastRestTick?(a.lastRestTick=_,dt(t,_)):_>5&&(a.lastRestTick=-1);const L=document.getElementById("rest-pet"),w=e.config.pet!==!1;ms(L,t,s,w),document.getElementById("rest-body").innerHTML=N(`
      ${w?"":`<div class="rest-orb"><span style="font-size:32px;">${qe(s.rest.activity)}</span></div>`}
      <div class="rest-clock">${J(_)}</div>
      <div style="font-size:19px;font-weight:700;">${x(s.rest.activity)}</div>
      <div style="max-width:420px;opacity:0.84;font-size:13.5px;">${x(s.rest.guide)}</div>
      <div style="font-size:12px;opacity:0.7;">
        ${s.rest.milestone?"休息够了，回来操作就会自动结束":`已休息 ${s.rest.elapsed} 秒，共 ${s.rest.target} 秒`}
      </div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn-primary" data-ract="complete">${s.rest.milestone?"结束休息":"提前结束"}</button>
        <button class="btn-ghost" data-ract="interrupt">中断</button>
      </div>`);return}r.classList.add("hidden"),i.classList.remove("hidden"),a.lastRestTick=-1,Rs(e),document.getElementById("scene-tile").textContent=vt(s.scene||s.coarse_task),document.getElementById("scene-title").textContent=k(n.scene?.title||s.coarse_task);const l=[n.scene?.evidence,n.scene?.detail].filter(Boolean);document.getElementById("scene-sub").textContent=k(l.join(" · ")||"根据当前应用和操作判断");const f=document.getElementById("scene-fix");f.classList.toggle("hidden",!n.scene?.can_correct),f.classList.toggle("is-asking",!!n.scene?.unsure),document.activeElement!==f&&O(f,`<option value="">${n.scene?.unsure?"在做什么？":"不对？"}</option>${(e.scene_choices||[]).map(_=>`<option value="${_}">${_}</option>`).join("")}`);const d=document.getElementById("scene-pin");d.classList.toggle("hidden",!n.scene?.pin),Object.assign(d.dataset,{app:n.scene?.pin||"",kind:n.scene?.title||""}),d.textContent=k(`这个应用一直算「${n.scene?.title}」`);const u=S(e),v=document.querySelector('#win-controls [data-win="close"]');v&&(v.title=k(u?"隐藏到菜单栏":"隐藏到托盘"));const m=document.getElementById("btn-toggle-capture");m.classList.remove("hidden"),m.textContent=k(n.capture_requested?"正在分析屏幕":"开启屏幕分析");const p=e.desk.show_charts!==!1;document.getElementById("btn-toggle-charts").textContent=k(p?"收起曲线":"显示曲线");const $=document.getElementById("signals-grid");$.classList.toggle("hidden",!p),$.classList.toggle("no-dim",u),document.getElementById("m-box-4").classList.toggle("hidden",u);const c=u&&!!n.permission_denied,g=document.getElementById("blind-note");if(g.classList.toggle("hidden",!c&&!n.paused),c?O(g,'<span>没有录屏权限，其他功能照常。打开权限后无需重开，回到这里再点一次「开启屏幕分析」即可。</span> <button type="button" class="btn-ghost" id="btn-open-screen-perm" style="padding:3px 9px;font-size:12px;margin-left:6px;">打开录屏权限设置</button>'):n.paused&&(g.textContent=k("没有在分析画面：{a}",{a:k(Zt(n.paused,u))}),m.textContent=k("屏幕分析暂停中")),O(document.getElementById("cam-strip"),!u&&p?es(e.camera):""),p){const _=n.values||[null,null,null,null],L=C=>C==null?"—":`${Math.round(C*100)}%`;document.getElementById("m-val-0").textContent=k(s.level_label||"适中"),document.getElementById("m-val-1").textContent=L(_[1]),document.getElementById("m-val-2").textContent=L(_[2]),document.getElementById("m-val-3").textContent=L(_[3]),u||(document.getElementById("m-val-4").textContent=k(ts(e.dim)));const w=ss(t);for(let C=0;C<(u?4:5);C++)O(document.getElementById(`m-spark-${C}`),zs(n.history,C,w[C],t))}const h=as(s);for(const[_,L]of[["pace-pill",h.name],["pace-speed",h.speed],["pace-when",h.when],["brief-pace",h.name]])document.getElementById(_).textContent=k(L);const y=document.getElementById("pace");y.dataset.level=h.level,y.title=k(h.help),y.classList.toggle("is-still",h.still),document.getElementById("pace-mark").style.left=`${(ns(s.pace.speed)*100).toFixed(1)}%`,Vs(t,(s.shares||[]).filter(_=>_.ratio>.005));const E=h.why||s.reason||"正在根据画面和操作估算。";document.getElementById("reason-box").textContent=k(E);const I=document.getElementById("debt-banner");o.debt_note&&!h.why&&!E.includes(o.debt_note)?(I.textContent=k(o.debt_note),I.classList.remove("hidden")):I.classList.add("hidden"),document.getElementById("stats-strip").innerHTML=N(`
    <span>今日用眼<b>${q(s.daily)}</b></span>
    <span>有效休息<b>${s.today_effective} 次</b></span>
    <span>上次休息<b>${s.last_break?q(s.last_break.seconds):"暂无"}</b></span>
  `);const T={today:q(s.daily),rests:`${s.today_effective} 次`};for(const[_,L]of Object.entries(T))document.getElementById(`brief-${_}`).textContent=k(L);O(document.getElementById("footer-ornament"),cs(t));const B=s.choice||{name:"室内远眺",seconds:70};document.getElementById("proposal-icon").textContent=qe(B.name),document.getElementById("proposal-name").textContent=k(`${B.name} · ${B.seconds} 秒`),document.getElementById("brief-rest").textContent=k(`建议休息：${B.name} ${B.seconds} 秒`),_e(e)}function Vs(e,t){const s=document.getElementById("load-strip"),n=new Set(t.map(o=>o.name));[...s.children].forEach(o=>n.has(o.dataset.name)||o.remove()),t.forEach((o,r)=>{let i=[...s.children].find(l=>l.dataset.name===o.name);i||(i=document.createElement("div"),i.dataset.name=o.name,s.insertBefore(i,s.children[r]||null)),i.style.flexGrow=o.ratio,i.style.background=Te(e,o.name),i.title=k(`${Ce(o.name)} ${Math.round(o.ratio*100)}%`)}),O(document.getElementById("load-legend"),t.map(o=>`<span><i style="background:${Te(e,o.name)}"></i>${x(Ce(o.name))} <b>${Math.round(o.ratio*100)}%</b></span>`).join(""))}function _e(e){const t=e.live,s=document.getElementById("inline-return-banner");if(t.pending_return){const r=Math.max(1,Math.round(t.pending_return.away_s/60));O(s,`
      ${t.pending_return.seen?`<span>你离开了约 <b>${r} 分钟</b>，去放松眼睛了吗？</span>`:`<span>刚才约 <b>${r} 分钟</b> 没操作电脑，是去休息了吗？</span>`}
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-ret="yes" style="padding:5px 11px;font-size:12px;">刚休息过</button>
        <button class="btn-ghost" data-ret="no" style="padding:5px 10px;font-size:12px;">在看手机</button>
      </div>`),s.classList.remove("hidden")}else s.classList.add("hidden");const n=document.getElementById("inline-feeling-banner");t.feeling&&!t.rest?(O(n,`
      <span>休息完眼睛舒服些了吗？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-feel="better" style="padding:5px 11px;font-size:12px;">舒服多了</button>
        <button class="btn-ghost" data-feel="tired" style="padding:5px 10px;font-size:12px;">还是有点累</button>
        <button class="btn-ghost" data-feel="skip" style="padding:5px 8px;font-size:12px;">跳过</button>
      </div>`),n.classList.remove("hidden")):n.classList.add("hidden");const o=document.getElementById("inline-todo-break-banner");a.breakSuggestBanner&&!t.rest?(O(o,`
      <span>刚完成一项待办，要不要顺便休息 ${t.choice?.seconds||70} 秒？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-tb="start" style="padding:5px 11px;font-size:12px;">开始休息</button>
        <button class="btn-ghost" data-tb="dismiss" style="padding:5px 10px;font-size:12px;">先不用</button>
      </div>`),o.classList.remove("hidden")):o.classList.add("hidden")}function ft(e){if(a.chipSorter?.active)return;const t=S(a.state),s=ee(e).filter(i=>!t||i!=="camera"),n=[...s,...Object.keys(we).filter(i=>(!t||i!=="camera")&&!s.includes(i))],o=document.getElementById("widget-attach-chips"),r=n.map(i=>`<button class="chip-toggle ${s.includes(i)?"on":""}" data-attach-chip="${i}">${s.includes(i)?"✓":"+"} ${we[i].label}</button>`).join("");O(o,r)}function ht(e){const t=Math.round(e*100);document.getElementById("widget-scale").value=t,document.getElementById("widget-scale-val").textContent=`${t}%`}function ge(){const e=document.getElementById("quick-note"),t=document.getElementById("todo-list");if(!t.offsetParent)return;const s=getComputedStyle(e.closest(".notes"));if(s.display==="flex"&&s.flexDirection==="row"||matchMedia("(max-width: 1019px)").matches){e.style.maxHeight=a.noteFit="";return}const o=e.closest(".desk-card"),r=[e.value,t.innerHTML,o.clientWidth,o.clientHeight].join("|");if(r===a.noteFit)return;a.noteFit=r,e.style.maxHeight="68px";const i=t.offsetHeight+e.offsetHeight,l=[...t.children],f=l.length?l.at(-1).offsetTop+l.at(-1).offsetHeight-l[0].offsetTop:0;e.style.maxHeight=`${Math.round(Math.max(68,i*.45,i-Math.max(90,f+6)))}px`}function bt(e){const t=e.desk,s=j(t.theme);document.getElementById("desk-rounds").textContent=k(`今日 ${t.rounds||0} 轮`),a.pomDial&&a.pomDial.update({theme:s,minutes:t.minutes,left:t.left,running:t.running}),t.running&&t.left>0&&t.left<=5&&t.left!==a.lastPomTick?(a.lastPomTick=t.left,dt(s,t.left)):(!t.running||t.left>5)&&(a.lastPomTick=-1);const n=!t.running&&t.left>=t.minutes*60;document.getElementById("btn-pom-toggle").textContent=k(t.running?"暂停":n?"开始":"继续"),document.querySelectorAll("[data-pom-min]").forEach(m=>{m.classList.toggle("on",Number(m.dataset.pomMin)===t.minutes),m.disabled=t.running});const o=document.getElementById("pom-remind"),r=e.config.pom_remind||"smart";document.activeElement!==o&&(o.value=r),document.getElementById("pom-remind-help").textContent=k(As[r]);const i=t.tasks||[],l=i.filter(m=>m.done).length;document.getElementById("todo-count").textContent=`${l} / ${i.length}`;const f=i.length?i.map((m,p)=>`
      <div class="todo-item ${a.popTodo===p?"pop":""} ${m.done?"is-done":""} ${t.active_task===p&&!m.done?"is-focus":""}" data-tidx="${p}">
        <button class="todo-check" data-tact="toggle">${m.done?"✓":""}</button>
        <span class="todo-text">${Le(x(m.text))}</span>
        ${m.done?"":`<button class="todo-act" data-tact="focus" title="设为当前专注事项">${t.active_task===p?"★":"☆"}</button>`}
        <button class="todo-act" data-tact="delete" title="删除">×</button>
      </div>`).join(""):'<div class="scene-sub" style="text-align:center;padding:14px 4px;">暂无待办</div>';O(document.getElementById("todo-list"),f),O(document.getElementById("todo-foot"),a.cleared?`<span>已清除 ${a.cleared} 条</span><button class="link-btn" data-todo="undo">撤销</button>`:l?`<button class="link-btn" data-todo="clear">清除已完成（${l}）</button>`:""),a.popTodo=-1;const d=document.getElementById("quick-note");!a.noteDirty&&document.activeElement!==d&&d.value!==(t.note||"")&&(d.value=t.note||""),ge(),ft(t),a.scaling||ht(t.scale??1);const u=document.getElementById("widget-preview-stage"),v=ps(e.live);(a.widgetPrevTheme!==s||!u.firstElementChild)&&(a.widgetPrevTheme=s,u.innerHTML=N(`<div class="w-art">${vs(s,v)}<div class="pet-host"></div></div>`)),gs(u.querySelector(".sculpt-svg"),s,v),fs(u.querySelector(".pet-host"),s,e.live,e.config.pet!==!1)}const me=(e,t,s)=>`<div class="seg-picker">${t.map(([n,o])=>`<button data-${e}="${n}" class="${n===s?"active":""}">${o}</button>`).join("")}</div>`;function yt(e){const t=e.analytics,s=(a.recapMode==="daily"?t.recap_daily:t.recap_weekly)||[];return`
    <div class="desk-head"><h3>用眼小结</h3>${me("recap",[["daily","今日"],["weekly","本周"]],a.recapMode)}</div>
    <ul class="recap-list" data-keep-scroll>
      ${s.length?s.map(n=>`<li>${x(n)}</li>`).join(""):"<li>记录积累后会在这里总结你的用眼变化。</li>"}
    </ul>`}const Ne={load:{name:"用眼量",help:"额外负担：看小字、画面偏亮、操作密集等让眼睛更累，折算成时间叠在上面。"},intensity:{name:"费眼程度",help:"柱子越高越费眼。1.4 倍表示用 1 分钟，相当于平常看 1.4 分钟。"},accept:{name:"休息意愿",help:"这个时段提醒你时，你愿意去休息的比例。"}};function Ks(e,t,s){const n=(l,f)=>Number(l?.[f])||0;if(t!=="load"){const l=t==="accept"?e.accept_rate:e.intensity,f=t==="accept"?1:Math.max(1.5,...(l||[]).map(d=>Number(d)||0));return{top:t==="accept"?"100%":`${f.toFixed(1)} 倍`,cols:Array.from({length:24},(d,u)=>{const v=l?.[u];return v==null?{parts:[],tip:"记录还不够"}:t==="accept"?{parts:[v],tip:`${Math.round(v*100)}% 愿意休息`}:{parts:[(v-1)/(f-1)],tip:`费眼程度 ${v.toFixed(2)} 倍`}})}}const o=e.avg_hours||s||[],r=Array.from({length:24},(l,f)=>{const d=n(e.avg_use_s,f);return d?{use:d,extra:n(e.avg_extra_s,f)}:{use:n(o,f),extra:0,old:!0}}),i=Math.max(900,Math.ceil(Math.max(...r.map(l=>l.use+l.extra))/900)*900);return{top:lt(i),cols:r.map(l=>{if(!l.use)return{parts:[],tip:"没有记录"};const f=l.old?`总负荷 ${q(l.use)}`:`用眼 ${q(l.use)} · 额外负担 +${q(l.extra)}`;return{parts:[l.use/i,l.extra/i],tip:f}})}}function Us(e){const t=e.analytics,s=(a.profileRange===30?t.peak_30:t.peak_7)||t.peak_7||{},n=a.profileMetric,o=Ne[n],[r,i]=ct(e.desk.theme),{cols:l,top:f}=Ks(s,n,t.today_hours),d=new Set(s.peaks||[]),u=p=>String(p).padStart(2,"0"),v=l.map(({parts:p,tip:$},c)=>{const g=p.map((h,y)=>h>.004?`<i style="height:${Math.max(1.5,h*100).toFixed(1)}%;background:${y?i:r}"></i>`:"").reverse().join("");return`<div class="bar24-col ${d.has(c)?"peak":""}" data-tip="${u(c)}:00–${u(c+1)}:00 · ${$}" style="--i:${c}">
        <div class="bar24-plot"><div class="bar24-fill">${g}</div></div>
        <span class="bar24-lbl">${c%4===0||d.has(c)?u(c):""}</span>
      </div>`}).join(""),m=n==="load"?`<span><i style="background:${r}"></i>用眼时长</span><span><i style="background:${i}"></i>额外负担</span>`:"";return`
    <div class="desk-head"><h3>分时用眼统计</h3>${me("prange",[[7,"近 7 天"],[30,"近 30 天"]],a.profileRange)}</div>
    <div class="hours-sub">
      <span class="scene-sub">最费眼的时段：<b>${x(s.peak_text||"统计中")}</b></span>
      ${me("pmetric",Object.entries(Ne).map(([p,$])=>[p,$.name]),n)}
    </div>
    <div class="bar24" data-top="${f}">${v}</div>
    <div class="load-legend hours-legend">${m}<span class="scene-sub">${n==="load"?"每小时平均。":""}${o.help}</span></div>`}function Gs(e={}){const t=["near","glare","dynamic","interaction"].filter(s=>e[s]>=5).sort((s,n)=>e[n]-e[s]).map(s=>`${qs[s]} +${q(e[s])}`);return t.length?`额外负担：${t.join("，")}`:"没有明显的额外负担"}function Ys(e){const t=e.analytics,s=j(e.desk.theme),n=(a.tlScope==="round"?t.timeline_round:t.timeline_today)||[];n.length&&!n.some(p=>p.id===a.selectedTlId)&&(a.selectedTlId=n[0].id);const o=n.find(p=>p.id===a.selectedTlId)||null,r=n.filter(p=>p.kind==="segment"),i=Math.max(60,...r.map(p=>p.duration_s||0)),l=p=>p.scene||p.task,f={};for(const p of r)f[l(p)]=(f[l(p)]||0)+(p.duration_s||0);const d=Object.entries(f).filter(([,p])=>p>0).sort((p,$)=>$[1]-p[1]),u=e.scene_choices||Os,v=d.length?`<div class="task-mix">${d.map(([p,$])=>`<div style="flex-grow:${$};background:${ce(s,p)}" title="${p} ${q($)}"></div>`).join("")}</div>
       <div class="load-legend task-legend">${d.map(([p,$])=>`<span><i style="background:${ce(s,p)}"></i>${p} <b>${q($)}</b></span>`).join("")}</div>`:"",m=n.map(p=>{const $=p.id===a.selectedTlId?"active":"";if(p.kind==="segment"){const g=Math.max(8,Math.round((p.duration_s||0)/i*100));return`<div class="tl-row ${$}" data-tlid="${p.id}">
          <span class="tl-time">${x(p.start_label)}</span>
          <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${g}%;background:${ce(s,l(p))}"></div></div>
          <span><b>${x(l(p))}</b> ${p.user_label?"✓":""}</span>
          <span class="tl-time">${q(p.duration_s)}</span>
        </div>`}const c=["rest","natural_rest"].includes(p.event_type);return`<div class="tl-row ${$}" data-tlid="${p.id}">
        <span class="tl-time">${x(p.time_label)}</span>
        <span class="tl-event">${c?"☾ 休息":"◌ 提醒"}</span>
        <span>${x(p.title)}</span>
        <span class="tl-time">${p.duration_s?q(p.duration_s):""}</span>
      </div>`}).join("");return`
    <div class="desk-head"><h3>使用时间线</h3>${me("tlscope",[["round","本轮"],["today","今日"]],a.tlScope)}</div>
    ${v}
    <div class="tl-list" data-keep-scroll>
      ${m||'<div class="scene-sub" style="padding:14px;text-align:center;">切到其他应用工作后，这里会按时间列出每一段。</div>'}
    </div>
          ${o?`<div class="tl-detail">
                  ${o.kind==="segment"?`<div><b>${x(o.start_label)} · ${x(l(o))}</b>（${q(o.duration_s)}）</div>
                         <div style="margin-top:4px;color:var(--muted);">
                           ${Gs(o.load_delta)}
                         </div>
                         ${(o.notes||[]).length?`<div style="margin-top:4px;">${o.notes.map(p=>`<div>• ${x(p)}</div>`).join("")}</div>`:""}
                         <div class="tl-fb-row">
                           <button class="btn-ghost" data-annotate="${o.id}" data-alabel="correct" style="padding:4px 9px;font-size:12px;">识别准确</button>
                           <select class="field-input" data-annotate-pick="${o.id}" style="padding:3px 6px;font-size:12px;">
                             <option value="">改为…</option>${u.filter(p=>p!==l(o)).map(p=>`<option value="${p}">${p}</option>`).join("")}</select>
                         </div>`:`<div><b>${x(o.time_label)} · ${x(o.title)}</b></div>
                         <div style="margin-top:4px;color:var(--muted);">${x(o.detail||"")}</div>`}
                </div>`:""}`}function Js(e){const t=(e.analytics.timing_rows||[]).map(s=>{const n=Math.round((s.posterior??0)*100);return`<div class="accept-row"><span>${x(s.label)}</span>
        <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${n}%;background:var(--accent)"></div></div>
        <b>${n}%</b><span class="tl-time">${s.resolved||0} 次</span></div>`}).join("");return`${yt(e)}
    <div class="desk-head" style="margin-top:18px;"><h3>什么时候提醒，你更愿意休息</h3></div>
    <div class="accept-rows">${t||'<span class="scene-sub">有提醒记录后显示。</span>'}</div>`}const Qs={recap:yt,habits:Js,hours:Us,timeline:Ys,scenes:ta,check:sa,timing:Zs,learn:ea,apps:e=>ds(e,ct(e.desk.theme),a.allApps,ve(e))};function R(e){a.view!=="settings"&&document.querySelectorAll(`#view-${a.view} [data-insight]`).forEach(t=>{(a.view==="analytics"||t.offsetParent!==null)&&O(t,Qs[t.dataset.insight](e))})}async function He(e){const t=e.target.closest("[data-annotate-pick]");if(!t?.value)return;const s=t.value;t.blur(),W(j(a.state?.desk?.theme),!0),await b("annotate_timeline",{entry_id:Number(t.dataset.annotatePick),label:s})}async function Re(e){const t=n=>e.target.closest(`[data-${n}]`)?.dataset[n],s={recap:"recapMode",tlscope:"tlScope",pmetric:"profileMetric"};for(const[n,o]of Object.entries(s)){const r=t(n);if(r)return a[o]=r,R(a.state),xe(n==="pmetric")}if(t("prange"))a.profileRange=Number(t("prange")),R(a.state),xe(!0);else if(t("annotate")){const n=e.target.closest("[data-annotate]");W(a.state?.desk?.theme||0,!0),await b("annotate_timeline",{entry_id:Number(n.dataset.annotate),label:n.dataset.alabel})}else t("tlid")?(a.selectedTlId=Number(t("tlid")),R(a.state)):t("apps")==="open"?(a.setPage="camera",document.querySelector('[data-nav="settings"]').click()):t("apps")?(a.allApps=t("apps")==="all",R(a.state)):t("cam")&&await pe(e,{dispatch:b},()=>{})}function xe(e){e&&document.querySelectorAll(".bar24").forEach(t=>se(t,"grow"))}const We=(e,t,s)=>`已有 ${e?.samples||0} ${s}${(e?.samples||0)<(e?.min_samples||t)?`，到 ${e?.min_samples||t} 次后启用`:""}`,kt=["scenes","check","timing","learn"];function $t(e){const t=document.getElementById("view-analytics"),s=f=>`<section class="desk-card" data-insight="${f}"></section>`;t.querySelector(".analytics-grid")||(t.innerHTML=`<div class="analytics-grid">
      <div class="analytics-col">${["recap","timeline","apps"].map(s).join("")}</div>
      <div class="analytics-col">${["hours",...kt].map(s).join("")}</div>
    </div>`),R(e);const{timing_rows:n=[],scenes:o={},checkin:r}=e.analytics,{rows:i=[]}=e.camera?.apps||{},l=[t.clientWidth,e.config.camera,i.length>1&&Math.min(i.length,6),r?.count>0,n.length,Object.keys(o).length>>2].join();l!==a.columns&&(a.columns=l,Xs(t))}function Xs(e){const t=[...e.querySelectorAll(".analytics-col")],s=kt.map(u=>e.querySelector(`[data-insight="${u}"]`)),n=t[0].offsetLeft===t[1].offsetLeft,o=u=>u.offsetHeight&&u.offsetHeight+14,[r,i]=t.map(u=>[...u.children].filter(v=>!s.includes(v)).reduce((v,m)=>v+o(m),0)),l=u=>Math.abs(r-i+s.reduce((v,m,p)=>v+(u&1<<p?o(m):-o(m)),0)),f=[...Array(2**s.length).keys()],d=n?0:f.reduce((u,v)=>l(v)<l(u)?v:u);s.forEach((u,v)=>t[d&1<<v?0:1].append(u))}function Zs(e){return`
    <div class="desk-head">
      <h3>什么时候提醒，你更愿意休息</h3>
      <small>以后会优先选这些时候</small>
    </div>
    <table class="data-table">
      <thead><tr><th>时机</th><th>愿意休息</th><th>提醒过</th><th>最早什么时候提醒</th></tr></thead>
      <tbody>
        ${(e.analytics.timing_rows||[]).map(s=>`<tr>
              <td>${x(s.label)}</td>
              <td><b>${Math.round((s.posterior??0)*100)}%</b></td>
              <td>${s.resolved||0} 次</td>
              <td>${s.trigger==="threshold"||s.pre_due_gate>1?"到时间再提醒":`负荷到 ${Math.round((s.pre_due_gate??.85)*100)}%`}</td>
            </tr>`).join("")}
      </tbody>
    </table>`}function ea(e){const t=e.analytics.ml||{};return`
    <div class="desk-head">
      <h3>软件学到了什么</h3>
      <small>${x(t.mode||"只学习，不改变提醒")}</small>
    </div>
    <div class="ml-card-item">
      <b>你会不会接受提醒</b> · ${We(t.accept,20,"次回应")}
      <div class="scene-sub">${t.accept?.accuracy!=null?`猜对了 ${Math.round(t.accept.accuracy*100)}%`:"记录够了才会开始判断"}</div>
    </div>
    <div class="ml-card-item">
      <b>你适合多久休息一次</b> · ${We(t.threshold,15,"次休息")}
      <div class="scene-sub">建议间隔为你设定时间的 ${Math.round((t.last_threshold_mult??1)*100)}%</div>
    </div>
    <div class="ml-card-item">
      <b>你在做什么</b> · 你确认或改过 ${t.task?.samples||0} 段
      <div class="scene-sub">认错时，在使用时间线里点那一段就能改</div>
    </div>`}function ta(e){const t=j(e.desk.theme),s=Object.entries(e.analytics.scenes||{}).map(([o,r])=>[o,Object.values(r).reduce((i,l)=>i+l,0)]).filter(([,o])=>o>=30).sort((o,r)=>r[1]-o[1]),n=s[0]?.[1]||1;return`<div class="desk-head"><h3>今天的时间花在哪</h3><small>按天保存，只存时长</small></div>
    ${s.length?`<div class="scene-time">${s.map(([o,r])=>`<span>${vt(o)} ${x(o)}</span><div class="tl-bar-track"><div class="tl-bar-fill" style="width:${Math.max(3,r/n*100).toFixed(0)}%;background:${ce(t,o)}"></div></div><b>${lt(r)}</b>`).join("")}</div>`:'<div class="scene-sub">用上几分钟后，这里会列出每种场景的时长。</div>'}`}function sa(e){const t=e.analytics.checkin;if(!t)return"";const s=Math.max(1,...t.table.flat()),n=["不累","有点累","很累"];return`<div class="desk-head"><h3>负荷估得准不准</h3><small>偶尔问一句「眼睛累吗」来核对</small></div>
    <div class="scene-sub">${t.ready?`估算和你的感受对得上 <b>${Math.round((t.match??0)*100)}%</b>，只看时长是 ${Math.round((t.time_match??0)*100)}%。${(t.match??0)>(t.time_match??0)+.03?"看画面和操作确实更准。":"目前还没比只看时长更准。"}${Math.abs(t.gain-1)>=.05?`画面的影响已按你调到 ${Math.round(t.gain*100)}%。`:""}`:`已回答 ${t.count} 次，满 ${t.need} 次后告诉你准不准。`}</div>
    ${t.count?`<div class="check-grid"><span></span>${n.map(r=>`<span>${r}</span>`).join("")}${["估算：轻","估算：中","估算：重"].map((r,i)=>`<span>${r}</span>${t.table[i].map((l,f)=>`<span class="cell ${i===f?"hit":""}" style="--v:${Math.round(l/s*46)}">${l||"·"}</span>`).join("")}`).join("")}</div><div class="scene-sub" style="margin-top:6px;">落在框里的越多，说明估得越准。</div>`:""}`}const wt=[["remind","提醒与休息","M12 7v5l3.500 2M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 0 0 0-17"],["look","外观","M4 5.500h16v13H4zM4 16l4.500-5 3.500 4 2.500-2.500L20 17M15.500 9.200h.01"],["screen","屏幕","M3.500 5h17v11.500h-17zM9 20h6M12 16.500V20"],["camera","摄像头","M3.500 7h11.500v10H3.500zM15 11l5.500-3v8L15 13"],["apps","应用","M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM16.500 13.500v6M13.500 16.500h6"],["general","通用","M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"]];function aa(e){a.setPage=wt.some(([t])=>t===e)?e:"remind",document.querySelectorAll("[data-set-page]").forEach(t=>t.setAttribute("aria-selected",t.dataset.setPage===a.setPage)),document.querySelectorAll(".set-page").forEach(t=>t.classList.toggle("hidden",t.id!==`set-${a.setPage}`))}const De=()=>document.querySelectorAll("[data-needs]").forEach(e=>{const t=document.getElementById(`cfg-${e.dataset.needs}`);t&&(e.inert=!t.checked)});async function _t(e){const t=await M("get_startup_status");!t||!t.status||(a.macStartupStatus=t.status,t.status!==e?.startup_status&&await b("sync_startup",{status:t.status,error:""}))}async function xt(e){const t=await M("set_startup_enabled",{enabled:e});if(!t)return;a.macStartupStatus=t.status||"";const s=t.error?"macOS 没有允许修改开机启动项":"";await b("sync_startup",{startup:e,status:a.macStartupStatus,error:s}),s?V(s):e&&a.macStartupStatus==="requiresApproval"?V("需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动"):V("已自动保存")}function H(e){const t=document.getElementById("view-settings"),s=e.config||{},n=e.sound_presets||[],o=j(e.desk?.theme),r=S(e),i=ve(e),l=a.macStartupStatus||e.startup_status||"",f=r&&!!s.startup&&!!l&&l!=="enabled",d=r&&l?l==="enabled":!!s.startup,u=r?e.startup_error||(l==="requiresApproval"?"需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动":f?"你在系统设置里关闭了开机自启，软件不会自动重新打开。如需恢复，请重新勾选或在系统设置中开启":"安静地待在菜单栏，上次开着的摆件会回到原来的位置"):e.startup_error||"安静地待在托盘，上次开着的摆件会回到原来的位置",v=(c,g,h,y,E,I,T="",B="")=>`
    <div class="form-row">
      ${B?`<div><div>${g}</div><div class="scene-sub">${B}</div></div>`:`<span>${g}</span>`}
      <div class="stepper">
        <button type="button" class="step-btn" data-step="${c}" data-delta="${-I}">−</button>
        <input type="number" id="cfg-${c}" value="${h}" min="${y}" max="${E}" step="${I}" />
        <button type="button" class="step-btn" data-step="${c}" data-delta="${I}">+</button>
        ${T?`<span class="scene-sub" style="min-width:22px;">${T}</span>`:""}
      </div>
    </div>`,m=(c,g,h,y="")=>`
    <div class="form-row">
      <div><div>${g}</div>${y?`<div class="scene-sub">${y}</div>`:""}</div>
      <input type="checkbox" id="cfg-${c}" ${h?"checked":""} />
    </div>`,p=(c,g)=>`<div class="set-page ${a.setPage===c?"":"hidden"}" id="set-${c}" role="tabpanel" aria-labelledby="set-tab-${c}">${g}</div>`;t.innerHTML=N(`
    <aside class="set-side">
      <div class="set-nav" role="tablist" aria-label="设置分类">
        ${wt.map(([c,g,h])=>`<button type="button" role="tab" id="set-tab-${c}" aria-controls="set-${c}" aria-selected="${a.setPage===c}" data-set-page="${c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${h}"/></svg><span>${g}</span></button>`).join("")}
      </div>
      <div class="set-extra">
        <div class="seg-picker" role="group" aria-label="界面语言">${Qe.map(([c,g])=>`<button type="button" data-lang-pick="${c}" class="${c===Be()?"active":""}" translate="no" lang="${c}">${g}</button>`).join("")}</div>
        <button type="button" class="btn-ghost" id="btn-tour">新手教程</button>
        <span class="scene-sub">改动会自动保存</span>
      </div>
    </aside>
    <div class="set-main">
    ${p("remind",`
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>计时与休息</h3></div>
          <div class="form-row">
            <span>计时方式</span>
            <select id="cfg-strategy">
              <option value="adaptive" ${s.strategy!=="fixed"?"selected":""}>按用眼负荷调整</option>
              <option value="fixed" ${s.strategy==="fixed"?"selected":""}>固定时间</option>
            </select>
          </div>
          ${v("adaptive_min","连续用眼多久提醒",Math.round((s[s.strategy==="fixed"?"fixed_s":"adaptive_s"]||1800)/60),10,90,5,"分","按用眼负荷调整时，轻松的话最多晚六分之一，费眼的话最多早三分之一")}
          ${v("max_break_s","每次最多休息",s.max_break_s??120,45,300,15,"秒","当天用眼越久，建议的休息越长，但不超过这里")}
          ${v("effective_break_s","休息多久才算数",s.effective_break_s??60,20,180,10,"秒")}
          ${v("return_prompt_min","离开多久后，回来时询问是否休息过",Math.round((s.return_prompt_s||300)/60),2,20,1,"分")}
          <div class="form-row">
            <div><div>番茄钟期间的休息提醒</div><div class="scene-sub">智能：先不打扰，负荷超过平时两倍才提醒；番茄钟结束时会建议休息</div></div>
            <select id="cfg-pom_remind">
              ${pt.map(([c,g])=>`<option value="${c}" ${(s.pom_remind||"smart")===c?"selected":""}>${g}</option>`).join("")}
            </select>
          </div>
        </section>
        <section class="desk-card">
          <div class="desk-head"><h3>声音</h3></div>
          ${m("sound","播放提示音",s.sound!==!1)}
          <div class="form-row" data-needs="sound">
            <div><div>提示音色</div><div class="scene-sub">每个主题各记一种，当前是「${Ie[o].name}」</div></div>
            <div style="display:flex;gap:6px;align-items:center;">
              <select id="cfg-sound_preset">
                ${n.map(c=>`<option value="${c.code}" ${s.sound_preset===c.code?"selected":""}>${x(c.label)}</option>`).join("")}
              </select>
              <button type="button" class="btn-ghost" id="btn-test-sound" style="padding:5px 9px;font-size:12px;">试听</button>
            </div>
          </div>
          <div data-needs="sound">
            ${v("volume","音量",s.volume??80,10,100,10,"%")}
          </div>
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>什么时候提醒</h3><small>习惯数据只存在这台电脑上</small></div>
          <div class="scene-sub">看视频、玩游戏和全屏时也会提醒，卡片在主屏右下角，不抢键盘。有些游戏独占全屏，卡片显示不出来，会先响一声，退出后再弹。想让某个应用不提醒，到「单独设置应用」里加上它。</div>
          ${m("pre_due","快到时间时，趁你停手提醒",s.pre_due!==!1,"比如刚切换窗口、停下打字或暂停视频")}
          ${m("auto_end_rest","休息够了，回来操作就自动结束",s.auto_end_rest!==!1)}
          ${m("post_game","游戏结束后建议休息",s.post_game!==!1)}
          ${m("game_cue","玩游戏时，等你停手再提醒",!!s.game_cue,"到时间后，停手 10 秒就弹卡片，最多等 3 分钟；关掉就到点直接弹")}
          ${m("hourly_adapt","在你最费眼的时段提前提醒",!!s.hourly_adapt)}
          ${m("checkin","偶尔问一句「眼睛累吗」",s.checkin!==!1,"一天最多两次，用来检查负荷估得准不准")}
          ${m("ml_assist","根据过往习惯调整提醒",!!s.ml_assist,"关闭时只学习，不改变提醒")}
        </section>
      </div>`)}
    ${p("look",`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>外观主题</h3><small>切换界面与桌面摆件风格</small></div>
        <div class="theme-gallery">
        ${Xe.map(c=>`
          <button type="button" class="theme-card ${o===c.id?"active":""}" data-theme-pick="${c.id}">
            <div class="theme-swatch-bar">
              <span style="flex:1.2;background:${c.heroBg}"></span>
              <span style="flex:1;background:${c.swatch}"></span>
              <span style="flex:1;background:${c.swatch2}"></span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b>${c.name}</b>
              <span class="scene-sub">${le[c.id].length>1?`${le[c.id].length} 处景色`:c.mode}</span>
            </div>
            <span class="scene-sub">${c.desc}</span>
          </button>`).join("")}
        </div>
      </section>
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>主页布局</h3></div>
        <div class="layout-row">
        ${Ds.map(([c,g,h])=>`
          <button type="button" class="layout-card ${(s.home_layout||"even")===c?"active":""}" data-layout-pick="${c}">
            <span class="layout-sketch sketch-${c}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <span><b>${g}</b><span class="scene-sub">${h}</span></span>
          </button>`).join("")}
        </div>
      </section>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>景色</h3></div>
          ${m("sky","景色随日出日落变化",s.sky!==!1,e.sky?`今天日出 ${Ae(e.sky.local.rise)}，日落 ${Ae(e.sky.local.set)}`:"")}
          ${m("ui_sky","界面配色跟着景色的时间变",s.ui_sky!==!1,"景色到了夜里，界面也换成深色；清晨和黄昏稍微偏暖")}
          <div class="form-row">
            <div><div>时区</div><div class="scene-sub">用来估算日出日落，不联网。自动就是跟随电脑，也可以自己选</div></div>
            <select id="cfg-zone"><option value="">${e.sky?.local.here?`自动（${e.sky.local.here}）`:"自动"}</option>${(e.zones||[]).map(c=>`<option value="${c.id}" ${s.zone===c.id?"selected":""}>${c.label}</option>`).join("")}</select>
          </div>
        </section>
        <section class="desk-card">
          <div class="desk-head"><h3>桌面摆件</h3></div>
          <div class="form-row">
            <div><div>有程序全屏时</div><div class="scene-sub">只管摆件所在的那块屏幕，提醒照常弹出</div></div>
            <select id="cfg-widget_fullscreen">${[["show","一直显示"],["hide","隐藏摆件"]].map(([c,g])=>`<option value="${c}" ${(s.widget_fullscreen||"show")===c?"selected":""}>${g}</option>`).join("")}</select>
          </div>
          ${a.inTauri?`<div class="form-row">
            <div><div>找不到摆件？</div><div class="scene-sub">把它放回主屏右上角，隐藏了也会显示出来</div></div>
            <button type="button" class="btn-ghost" id="btn-widget-reset">重置摆件位置</button>
          </div>`:""}
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>动画</h3></div>
          ${m("pet","显示小动物",s.pet!==!1,"你坐久了它会打哈欠，你休息时它也睡")}
          ${m("motion","播放动画",s.motion!==!1,"关闭后背景、摆件和切换效果都会静止")}
          <div class="form-row" data-needs="motion">
            <div><div>动画帧率</div><div class="scene-sub">越高越顺，也越耗电</div></div>
            <select id="cfg-fps">${Ut.map(c=>`<option value="${c}" ${(s.fps||60)===c?"selected":""}>${c} 帧</option>`).join("")}</select>
          </div>
          ${m("dim_rest","闭眼休息时调暗界面",s.dim_rest!==!1)}
        </section>
      </div>`)}
    ${p("screen",`
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>画面分析</h3></div>
          ${m("visual_trial","把画面内容计入负荷",s.visual_trial!==!1,"看小字、画面偏亮时会早些提醒；不保存截图")}
          <div data-needs="visual_trial">
            ${v("visual_percent","画面对计时的影响",s.visual_percent??100,0,150,10,"%")}
          </div>
          <div class="form-row">
            <div><div>屏幕亮度</div><div class="scene-sub">${r?"Mac 版读不到屏幕亮度，保持未知，可以自己选一档":e.signals.backlight_read!=null?`读到当前屏幕是 ${Math.round(e.signals.backlight_read*100)}%`:"这块屏幕读不到亮度，可以自己选一档"}</div></div>
            <select id="cfg-backlight">${[["auto",r?"保持未知":"自动读取"],["low","偏暗"],["mid","适中"],["high","偏亮"]].map(([c,g])=>`<option value="${c}" ${(s.backlight||"auto")===c?"selected":""}>${g}</option>`).join("")}</select>
          </div>
          ${m("capture_games","玩游戏时也分析画面",!!s.capture_games)}
          ${m("game_kind","猜游戏类型（测试）",s.game_kind!==!1,"只统计按键属于哪一类，不记录按了什么；目前不影响提醒")}
        </section>
      </div>
      <div class="set-col">
        ${r?`
        <section class="desk-card">
          <div class="desk-head"><h3>自动调暗屏幕</h3><small>Mac 版还不支持</small></div>
          <div class="scene-sub">Mac 版还不支持。</div>
        </section>`:`
        <section class="desk-card">
          <div class="desk-head"><h3>自动调暗屏幕</h3><small id="dim-now"></small></div>
          ${m("auto_dim","屏幕太亮时，慢慢调暗",!!s.auto_dim,"晚上画面偏亮时才调，白天不调。开了摄像头，就看画面比房间亮多少。开头很慢，再渐渐加快")}
          <div class="form-row">
            <div><div>调暗方式</div><div class="scene-sub">软件调光把所有显示器的画面一起变暗，有些截图和录屏也会变暗，有的显示器上文字周围会有亮点。屏幕调光直接调低显示器的亮度，白底更干净，但要每台显示器都支持</div></div>
            <select id="cfg-dim_by">${[["picture","软件调光"],["lamp","屏幕调光"]].map(([c,g])=>`<option value="${c}" ${(s.dim_by||"picture")===c?"selected":""}>${g}</option>`).join("")}</select>
          </div>
          <div class="scene-sub" id="dim-guess" style="margin:8px 0;" hidden></div>
          ${v("dim_max","最多调暗",s.dim_max??30,10,50,5,"%")}
          <div data-needs="auto_dim">
            ${m("dim_games","玩游戏和全屏时也调",!!s.dim_games,"用软件调光时，画面可能会晚约 0.01 秒出现，玩拼反应的游戏最好别开")}
          </div>
          <div class="form-row">
            <div><div>先看看效果</div><div class="scene-sub">调到最暗，几秒后自动恢复</div></div>
            <button type="button" class="btn-ghost" id="btn-dim-try">试一下</button>
          </div>
        </section>`}
      </div>`)}
    ${p("camera",r?`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>摄像头</h3><small>Mac 版还不支持</small></div>
        <div class="scene-sub">Mac 版还不支持摄像头、眨眼距离检测与副屏视线识别，不会申请摄像头权限。</div>
      </section>`:Gt(e,{stepField:v,checkField:m}))}
    ${p("apps",`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>单独设置应用</h3><small>类型认错时直接指定，点亮的就是在这个应用里关掉的</small></div>
        <div id="off-list"></div>
        <div class="kind-add">
          <input type="text" class="field-input" id="off-app" list="off-apps" maxlength="120" placeholder="${r?"选择或输入应用名":"选择或输入程序名"}" />
          <datalist id="off-apps">${a.apps.map(c=>`<option value="${x(r?Q(c,i):c)}"></option>`).join("")}</datalist>
          <button type="button" class="btn-ghost" id="btn-off-add">添加</button>
        </div>
        ${a.apps.length?`<div class="scene-sub" style="margin:10px 0 6px;">正在运行，点一下加入：</div>
               <div class="chip-row">
                 ${a.apps.slice(0,10).map(c=>`<button type="button" class="chip-toggle" data-off-add="${x(c)}">+ ${Le(x(r?Q(c,i):c))}</button>`).join("")}
               </div>`:""}
        <details class="set-more"><summary>这些开关是什么意思</summary>
          <div class="scene-sub">${r?"不提醒：不弹提醒，也不响提示音。不检测：不分析画面，也不猜你在做什么，用眼时间照常算。自动调暗与摄像头在 Mac 版还不支持。":"不提醒：不弹提醒，也不响提示音。不检测：不分析画面，也不猜你在做什么，用眼时间照常算。不调亮度：用它时屏幕保持原样，适合修图和看电影。摄像头：开会或直播要用时，让给那个应用。"}</div>
          <div class="scene-sub">指定类型后不再猜，全屏打字也不会当成游戏。浏览器里什么页面都有，最好别指定。</div>
        </details>
      </section>`)}
    ${p("general",`
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>启动</h3></div>
          ${m("startup",r?"登录时自动启动":"开机时自动启动",d,u)}
          ${r&&(f||l==="requiresApproval")?'<div class="form-row"><span></span><button type="button" class="btn-ghost" id="btn-open-login-items">打开登录项设置</button></div>':""}
        </section>
        ${r?"":Bs(s,m)}
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>重新开始</h3></div>
          <div class="set-resets">
            <button type="button" class="btn-ghost" data-reset="reset_config">恢复默认设置</button>
            <button type="button" class="btn-ghost" data-reset="reset_learning">重置习惯记录</button>
          </div>
          <div class="scene-sub" id="reset-note"></div>
        </section>
      </div>`)}
    </div>
    <div class="save-toast" id="settings-save-msg" role="status"></div>
  `),De(),Mt(s),St(e),nt(e),re(),t.querySelectorAll("select").forEach(c=>{c.addEventListener("wheel",g=>g.preventDefault(),{passive:!1})});const $=()=>K({sound_preset:document.getElementById("cfg-sound_preset").value,volume:Number(document.getElementById("cfg-volume").value)},"start",{force:!0});document.getElementById("cfg-sound_preset").addEventListener("change",c=>{$(),b("desk_set_sound",{preset:c.target.value})}),t.onchange=async c=>{if(De(),c.target.dataset.kindOf)return ca(c.target.dataset.kindOf,c.target.value);const g=c.target.dataset.offEye;if(g)return X(g,[...(a.state.config.app_off?.[g]||[]).filter(h=>!h.startsWith("camera")),...c.target.value?[c.target.value]:[]]);if(r&&c.target.id==="cfg-startup"){await xt(c.target.checked),H(a.state);return}c.target.id.startsWith("cfg-")&&c.target.id!=="cfg-sound_preset"&&Ve()},document.getElementById("off-app").addEventListener("keydown",c=>{c.key==="Enter"&&!c.isComposing&&document.getElementById("btn-off-add").click()}),t.onclick=async c=>{const g=c.target.closest("[data-theme-pick]");if(g){const w=Number(g.dataset.themePick);Je(w);const A=(await te("desk_set_theme",{theme:w}))?.state||await Z();la(c,()=>{U(A),H(A)});return}const h=c.target.closest("[data-lang-pick]");if(h)return Et(h.dataset.langPick);if(c.target.closest("#btn-tour"))return It();if(Ms(c))return;const y=c.target.closest("[data-set-page]");if(y)return y.dataset.setPage===a.setPage?void 0:(a.armed&&ye(""),aa(y.dataset.setPage),document.querySelector(".view-scroll").scrollTop=0,se(document.getElementById(`set-${a.setPage}`),"view-enter"),P(a.state?.desk?.theme||0));const E=c.target.closest("[data-layout-pick]");if(E){const w=await b("save_config",{config:{home_layout:E.dataset.layoutPick}});return H(w?.state||a.state)}const I=c.target.closest("[data-step]");if(I){const w=document.getElementById(`cfg-${I.dataset.step}`);w&&(w.value=String(Math.max(Number(w.min),Math.min(Number(w.max),Number(w.value)+Number(I.dataset.delta)))),P(a.state?.desk?.theme||0),clearTimeout(a.stepTimer),a.stepTimer=setTimeout(Ve,400));return}if(await pe(c,{state:()=>a.state,dispatch:b},()=>H(a.state)))return;const T=c.target.closest("[data-off-switch]");if(T){const w=T.closest("[data-off-of]").dataset.offOf,C=a.state.config.app_off?.[w]||[],A=T.dataset.offSwitch;return P(a.state?.desk?.theme||0),X(w,C.includes(A)?C.filter(fe=>fe!==A):[...C,A])}const B=c.target.closest("[data-off-drop]");if(B)return X(B.dataset.offDrop,null);const _=c.target.closest("[data-off-add]");if(_)return Ue(_.dataset.offAdd);if(c.target.closest("#btn-off-add")){const w=document.getElementById("off-app");w.value.trim()&&await Ue(w.value.trim())&&(w.value="");return}if(c.target.closest("#btn-open-login-items"))return void M("open_login_items_settings");if(c.target.closest("#btn-widget-reset"))return void M("reset_widget");if(c.target.closest("#btn-dim-try"))return void b("preview_dim");if(c.target.closest("#btn-test-sound")){$();return}const L=c.target.closest("[data-reset]");if(L){const w=L.dataset.reset,C=a.armed===w;if(ye(C?"":w),!C)return;const A=await b(w);H(A?.state||a.state),V(Ee[w].done);return}a.armed&&ye("")}}function Fe(){const e=at();document.title=e,M("set_words",{titles:{main:e,widget:`${e} · ${k("桌面摆件")}`,cue:`${e} · ${k("提醒")}`},menu:[k("打开主界面"),k("显示 / 隐藏桌面摆件"),k("重置摆件位置"),k("退出{a}",{a:e})]})}function Me(e){document.querySelectorAll("[data-nav]").forEach(t=>t.classList.toggle("active",t.dataset.nav===e));for(const t of["main","analytics","settings"])document.getElementById(`view-${t}`).classList.toggle("hidden",t!==e)}function na(){document.querySelector(".vista-view [data-close]")?.click(),a.view!=="main"&&(Me(a.view="main"),se(document.getElementById("view-main"),"view-enter")),document.querySelector(".view-scroll").scrollTop=0}function ia(){try{const e=JSON.parse(sessionStorage.back||"null");return delete sessionStorage.back,e}catch{return null}}async function Et(e,t=""){if(e!==Be()){try{sessionStorage.back=JSON.stringify({view:a.view,page:a.setPage,step:t,top:document.querySelector(".view-scroll").scrollTop,look:{...document.body.dataset}})}catch{}await te("save_config",{config:{lang:e}}),is(e)}}async function Bt(){return!S(a.state)||!a.inTauri?!0:!!await M("request_screen_permission")}function It(e=0){document.querySelector('[data-nav="main"]').click(),a.opened=a.state.config.home_layout==="immerse",ae(),Ts({state:()=>a.state,dispatch:b,lang:Et,setStartup:xt,requestScreenPermission:Bt,widget:async t=>{a.inTauri&&await M("toggle_widget",{open:t}),await b("desk_widget_config",{widget_open:t})}},e)}function oa(){const e=i=>document.getElementById(`cfg-${i}`),t=i=>{const l=e(i);if(!l)return;const f=Math.round(Number(l.value))||Number(l.min);return Number(l.value=String(Math.max(Number(l.min),Math.min(Number(l.max),f))))},s=["startup","sky","ui_sky","pet","checkin","game_kind","pre_due","auto_end_rest","post_game","game_cue","hourly_adapt","ml_assist","sound","dim_rest","motion","visual_trial","capture_games","auto_dim","dim_games","camera_auto","camera_tips","camera_scene","camera_apps","update_check"],n={};for(const i of s){if(i==="startup"&&S(a.state))continue;const l=e(i);l&&(n[i]=l.checked)}for(const i of["strategy","pom_remind","zone","backlight","dim_by","widget_fullscreen"]){const l=e(i);l&&(n[i]=l.value)}for(const i of["max_break_s","effective_break_s","visual_percent","volume","dim_max","near_cm"]){const l=t(i);l!==void 0&&(n[i]=l)}e("fps")&&(n.fps=Number(e("fps").value));const o=t("adaptive_min");o!==void 0&&(n.adaptive_s=o*60,n.fixed_s=o*60);const r=t("return_prompt_min");return r!==void 0&&(n.return_prompt_s=r*60),n}async function Ve(){clearTimeout(a.stepTimer);const e=a.state?.config||{},t=Object.fromEntries(Object.entries(oa()).filter(([n,o])=>JSON.stringify(o)!==JSON.stringify(e[n])));if(!Object.keys(t).length)return;const s=await b("save_config",{config:t});V(s?.ok===!1?"没有保存成功，请再试一次":s?.state?.startup_error||"已自动保存")}function V(e){const t=document.getElementById("settings-save-msg");t.textContent=k(e),t.classList.add("on"),clearTimeout(a.noteTimer),a.noteTimer=setTimeout(()=>t.classList.remove("on"),1800)}const da=[["","摄像头照常"],["camera","在前台时关摄像头"],["camera_open","开着就关摄像头"]],Ke=[["remind","不提醒"],["watch","不检测"],["dim","不调亮度"]];async function Lt(e,t){const s=await b(e,t);return V(s?.ok===!1?"这个程序名用不了":"已自动保存"),Mt(a.state?.config),s?.ok!==!1}async function ca(e,t){return a.state?.config?.app_off?.[e]||await b("set_app_off",{app:e,off:[]}),Lt("set_app_kind",{app:e,kind:t})}const X=(e,t)=>Lt("set_app_off",{app:e,off:t});function Ue(e){if(S(a.state)){const s=String(e||"").trim();if(!s)return!1;const n=s.toLowerCase(),o=ve(a.state),i=Object.entries(o).find(([,l])=>l.toLowerCase()===n)?.[0]||n;return X(i,a.state?.config?.app_off?.[i]||[])}const t=e.toLowerCase().replace(/^[^.]+$/,"$&.exe");return X(t,a.state?.config?.app_off?.[t]||[])}function Mt(e){const t=e?.app_kinds||{},s=e?.app_off||{},n=S(a.state),o=ve(a.state),r=n?Ke.filter(([i])=>i==="remind"||i==="watch"):Ke;document.getElementById("off-list").innerHTML=N([...new Set([...Object.keys(t),...Object.keys(s)])].sort((i,l)=>n?Q(i,o).localeCompare(Q(l,o)):i.localeCompare(l)).map(i=>{const l=n?Q(i,o):i;return`
      <div class="form-row app-row" data-off-of="${x(i)}">
        <span class="kind-name">${Le(x(l))}</span>
        <span class="kind-set">
          <select data-kind-of="${x(i)}" aria-label="${x(l)} 的类型"><option value="">自动判断类型</option>${(a.state?.scene_choices||[]).map(f=>`<option value="${f}" ${f===t[i]?"selected":""}>${f}</option>`).join("")}</select>
          ${r.map(([f,d])=>`<button type="button" class="chip-toggle ${s[i]?.includes(f)?"on":""}" data-off-switch="${f}" aria-pressed="${!!s[i]?.includes(f)}">${d}</button>`).join("")}
          ${n?"":`<select data-off-eye="${x(i)}" aria-label="用这个应用时的摄像头">${da.map(([f,d])=>`<option value="${f}" ${(s[i]?.find(u=>u.startsWith("camera"))||"")===f?"selected":""}>${d}</option>`).join("")}</select>`}
          <button type="button" class="btn-ghost" data-off-drop="${x(i)}" aria-label="从名单里去掉 ${x(l)}">×</button>
        </span>
      </div>`}).join(""))}function St(e){const t=document.getElementById("dim-now");if(t&&e.dim){t.textContent=Qt(e.dim);const s=document.getElementById("dim-guess");s.textContent=Xt(e.dim),s.hidden=!s.textContent}}const Ee={reset_config:{label:"恢复默认设置",ask:"计时、提醒、声音、动画和氛围会回到默认值，开机启动不变。习惯记录、统计、待办、便签、主题、单独设置的应用和屏幕分析授权都会保留。",done:"已恢复默认设置"},reset_learning:{label:"重置习惯记录",ask:"软件学到的提醒偏好和活动偏好会清空，无法撤销。设置不变。",done:"已重置习惯记录"}};function ye(e){a.armed=e,document.querySelectorAll("[data-reset]").forEach(t=>{const s=t.dataset.reset===e;t.classList.toggle("is-danger",s),t.textContent=k(s?"确定，继续":Ee[t.dataset.reset].label)}),document.getElementById("reset-note").textContent=k(Ee[e]?.ask||"")}function la(e,t){if(document.body.classList.contains("no-motion")||matchMedia("(prefers-reduced-motion: reduce)").matches||a.revealing||!document.startViewTransition)return t();a.revealing=!0;const{clientX:n,clientY:o}=e,r=Math.hypot(Math.max(n,innerWidth-n),Math.max(o,innerHeight-o)),i=document.startViewTransition(t);i.finished.finally(()=>a.revealing=!1),i.ready.then(()=>document.documentElement.animate({clipPath:[`circle(0 at ${n}px ${o}px)`,`circle(${r}px at ${n}px ${o}px)`]},{duration:620,easing:"cubic-bezier(.4,0,.2,1)",pseudoElement:"::view-transition-new(root)"})).catch(()=>{})}function U(e){if(!e||Ft(e.config))return;a.state=e;const t=!!e.live.rest;t&&a.resting===!1&&na(),a.resting=t;const s=j(e.desk?.theme);document.body.classList.toggle("no-motion",e.config?.motion===!1),Vt(e.config?.fps),St(e),nt(e),ae(e),a.theme!==s&&(a.theme=s,js(document.getElementById("ambient"),s)),document.body.dataset.theme=String(s),document.getElementById("brand-badge").textContent=Ie[s].badge;const n=e.desk?.sound!==!1;if(it(n),document.getElementById("btn-sound-toggle").textContent=n?"🔊":"🔇",e.last_toast&&e.last_toast.id>a.lastToastId&&(a.lastToastId=e.last_toast.id,e.last_toast.sound&&e.config?.sound!==!1&&K(e.config,e.last_toast.sound)),a.inTauri){S(e)||Kt(e);const o=e.live.prompt?`p:${e.live.prompt.key}:${e.live.prompt.escalation}`:e.live.pending_return?`r:${e.live.pending_return.away_s}`:e.live.checkin?"c":!S(e)&&e.camera?.hold==="ask"?"a":!S(e)&&e.camera?.tip?`t:${e.camera.tip.id}`:"";o!==a.lastCueKey&&(a.lastCueKey=o,o&&ot({type:"cue"}),M("show_cue",{show:!!o}))}Fs(e),bt(e),a.view==="analytics"?$t(e):R(e)}async function ra(){qt(),zt(ls);const e=ia();e&&Object.assign(document.body.dataset,e.look),Ns(),e&&(Me(a.view=e.view),a.setPage=e.page),a.inTauri=await Ge(),Fe(),a.inTauri&&M("fit_main",{ratio:window.devicePixelRatio||1}),window.addEventListener("resize",()=>a.state&&R(a.state)),new ResizeObserver(ge).observe(document.getElementById("quick-note").closest(".desk-card")),document.addEventListener("visibilitychange",()=>{document.body.classList.toggle("asleep",document.hidden),document.hidden&&gt()}),Nt(()=>j(a.state?.desk?.theme)),await Ht(),Fe();const t=new URLSearchParams(window.location.search);let s=await Z();if(t.has("theme")){const i=await te("desk_set_theme",{theme:j(t.get("theme"))});i?.state&&(s=i.state)}if(U(s),a.inTauri){S(s)&&await _t(s),s?.desk?.widget_open&&M("toggle_widget",{open:!0});const{listen:i}=await Ye(async()=>{const{listen:l}=await import("./event-BpJs8Uy7.js");return{listen:l}},__vite__mapDeps([0,1]),import.meta.url);i("widget-visible",l=>a.state?.desk.widget_open!==l.payload&&b("desk_widget_config",{widget_open:l.payload}))}Ss(()=>a.state?.config?.update_check===!0);let n=t.get("view"),o=t.get("tour")??(s?.config?.toured===!1?0:"");if(e)o=e.step,e.view==="settings"&&s&&(a.apps=await st(),H(s)),document.querySelector(".view-scroll").scrollTop=e.top;else if(n){const i=document.querySelector(`[data-nav="${n}"]`);i&&i.click()}o!==""&&s&&It(Number(o)||0);const r=async()=>{const i=await Z();U(i),a.stopTicker&&a.tickerUsesWorker!==S(i)&&(a.stopTicker(),a.tickerUsesWorker=S(i),a.stopTicker=Se(r,1e3,a.tickerUsesWorker))};Rt(i=>{i.type==="changed"&&r(),!(i.type!=="calibrate"||document.querySelector(".tour"))&&(a.setPage="camera",document.querySelector('[data-nav="settings"]').click(),Wt({state:()=>a.state,dispatch:b},()=>H(a.state)))}),a.tickerUsesWorker=S(s),a.stopTicker=Se(r,1e3,a.tickerUsesWorker)}ra();
