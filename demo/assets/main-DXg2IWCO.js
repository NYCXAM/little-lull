const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./event-BpJs8Uy7.js","./core-BUhCcD2K.js"])))=>i.map(i=>d[i]);
import{i as Ge,j as L,_ as Ye,v as y,R as Ot,c as T,x as At,y as pe,z as Je,m as P,k as K,L as Qe,A as Be,G as Xe,t as j,B as _,h as N,C as Ze,D as $e,W as Ie,S as le,E as et,P as qt,F as tt,s as zt,r as Nt,w as Ht,a as Rt,f as Z,p as te,H as st,o as Wt,I as Dt,b as Se,J as at,d as Ft,l as Vt,K as nt,g as it,M as Kt,n as ot,N as ge,O as Ut,Q as Gt,U as Me,V as Yt,X as Jt,Y as ke,q as W,Z as Qt,$ as Xt,a0 as dt,a1 as J,a2 as A,a3 as Zt,a4 as es,a5 as ts,a6 as ss,a7 as q,a8 as Q,a9 as as,e as ns,aa as Te,ab as Ce,ac as is,ad as ct,ae as ce,af as lt,ag as os,u as ds}from"./audio-CZptRu8G.js";import{a as ee,M as we,s as rt,b as ut,m as cs,c as ls,d as rs,e as us,r as ms,p as ps,f as gs}from"./sortable-TGv5GXcq.js";const D=400,F=140,vs=[255,253,245],Pe=.6,he=e=>(e/=255)<=.04045?e/12.92:((e+.055)/1.055)**2.4,je=([e,t,s])=>.2126*he(e)+.7152*he(t)+.0722*he(s),fs=(e,t)=>{const s=je(e),n=je(t);return(Math.max(s,n)+.05)/(Math.min(s,n)+.05)},hs=e=>[0,1,2].map(t=>Math.round(e.reduce((s,n)=>s+n[t],0)/e.length*.45));function bs(e,t,s){for(let n=0;n<Pe;n+=.03)if(e.filter(r=>fs(vs,r.map((i,c)=>i+(t[c]-i)*n))<s).length<=e.length*.06)return n;return Pe}async function ys(e){const t=e.cloneNode(!0);t.setAttribute("xmlns","http://www.w3.org/2000/svg"),t.setAttribute("width",D),t.setAttribute("height",F),t.insertAdjacentHTML("afterbegin","<style>.beacon-flash{opacity:0}</style>");const s=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(t)],{type:"image/svg+xml"}));try{const n=new Image;n.src=s,await n.decode();const o=Object.assign(document.createElement("canvas"),{width:D,height:F}).getContext("2d",{willReadFrequently:!0});return o.drawImage(n,0,0,D,F),o.getImageData(0,0,D,F).data}finally{URL.revokeObjectURL(s)}}function $s(e,t,s){const n=document.createRange();n.selectNodeContents(e);const o=n.getBoundingClientRect(),r=t.getScreenCTM()?.inverse();if(!r||!o.width)return[];const i=(m,p)=>[(m*r.a+r.e)*D/800,(p*r.d+r.f)*F/280],[c,f]=i(o.left-3,o.top),[d,u]=i(o.right+3,o.bottom),g=[];for(let m=Math.max(0,Math.floor(f));m<=Math.min(F-1,u);m++)for(let p=Math.max(0,Math.floor(c));p<=Math.min(D-1,d);p++){const w=(m*D+p)*4;g.push([s[w],s[w+1],s[w+2]])}return g}function ks(e,t){let s="",n=null,o=0;async function r(i=s){const c=++o,f=e.querySelector(".hero-svg");if(!(!f||!e.offsetWidth)){if(i!==s||!n){const d=await ys(f).catch(()=>null);if(c!==o||!d||!f.isConnected)return;[s,n]=[i,d]}for(const[d,u]of t){const g=$s(d,f,n);if(!g.length)continue;const m=hs(g);d.style.setProperty("--shade",`rgb(${m})`),d.style.setProperty("--veil",bs(g,m,u).toFixed(2))}}}return new ResizeObserver(()=>r()).observe(e),r}const ws=24*36e5,z={info:null,step:"",percent:0};function _s({info:e,step:t,percent:s}){const n=e.found;return t==="checking"?y("正在检查…"):t==="download"?s<100?y("正在下载 {n}%",{n:s}):y("正在安装，马上会重新打开"):t==="no-download"?y("下载没有完成，再试一次，或去下载页手动下载"):t==="no-verify"?y("下载的文件没有通过验证，没有安装。请去下载页看看"):t==="no-install"?y("Windows 没有让安装包运行。可以去下载页手动安装"):t==="silent"?y("没查到，可能连不上 GitHub。等会儿再试，或去下载页看看"):n?e.installed?y("有新版本 {v}。更新时会重启，设置和统计都会保留",{v:n}):y("有新版本 {v}。这份是自己编译的，请到下载页看看",{v:n}):y(t==="latest"?"已经是最新版本":"只问 GitHub 有没有新版本，不带使用数据")}const xs=(e,t)=>`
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
  </section>`,Es=()=>!!z.info;function re(){const{info:e,step:t}=z,s=t==="checking"||t==="download",n=document.getElementById("btn-update");n.hidden=!e?.found,e?.found&&(n.textContent=y("更新到 {v}",{v:e.found}));const o=document.getElementById("update-card");if(!o||(o.hidden=!e,!e))return;document.getElementById("update-version").textContent=y("当前 {v}",{v:e.version}),document.getElementById("update-line").textContent=_s(z);const r={check:!e.found,install:e.found&&e.installed,page:t==="silent"||t.startsWith("no-")||e.found&&!e.installed};for(const i of o.querySelectorAll("[data-update]"))i.hidden=!r[i.dataset.update],i.disabled=s}const ue=e=>(Object.assign(z,{step:e,percent:0}),re());async function mt(e=!1){if(z.step==="checking"||z.step==="download")return;const t=z.step;ue("checking");const s=await L("check_update");s&&(z.info.found=s.found),ue(s?.ok?s.found?"":"latest":e?t:"silent")}async function Bs(){ue("download");const e=await L("install_update");ue(`no-${e||"install"}`)}function Is(e){const t=e.target.closest("[data-update]")?.dataset.update;return t==="check"&&mt(),t==="install"&&Bs(),t==="page"&&L("open_link",{url:`${Ot}/releases/latest`}),!!t}async function Ms(e){if(!await Ge()||(z.info=await L("update_info"),!z.info))return;re();const{listen:t}=await Ye(async()=>{const{listen:n}=await import("./event-BpJs8Uy7.js");return{listen:n}},__vite__mapDeps([0,1]),import.meta.url);t("update-progress",n=>{z.percent=n.payload,re()});let s=0;setInterval(()=>{!e()||Date.now()<s||(s=Date.now()+ws,mt(!0))},6e4)}const oe=(e,t,s)=>`<div class="tour-picks" role="group">${t.map(([n,o])=>`<button type="button" data-set="${e}" data-value="${n}" class="${String(n)===String(s)?"on":""}" aria-pressed="${String(n)===String(s)}">${o}</button>`).join("")}</div>`,G=(e,t)=>`<div class="tour-field"><span>${e}</span>${t}</div>`,Y=(e,t,s,n="")=>`<label class="tour-tick"><input type="checkbox" data-tick="${e}" ${s?"checked":""} /><span>${t}${n?`<small>${n}</small>`:""}</span></label>`,Oe=[{title:"一分钟，调成你的样子",text:"它会估算你的眼睛有多累，挑一个不打断你的时候提醒休息。先选语言和喜欢的风景，之后都能在设置里改。",body:({desk:e})=>`
      <div class="tour-picks" role="group" aria-label="界面语言">${Qe.map(([t,s])=>`<button type="button" data-lang="${t}" translate="no" lang="${t}" class="${t===Be()?"on":""}">${s}</button>`).join("")}</div>
      <div class="tour-themes">${Xe.map(t=>`<button type="button" data-theme-id="${t.id}" class="${j(e.theme)===t.id?"on":""}" aria-pressed="${j(e.theme)===t.id}">
        <i style="background:linear-gradient(100deg, ${t.heroBg} 42%, ${t.swatch} 42% 72%, ${t.swatch2} 72%)"></i>${t.name}</button>`).join("")}</div>`},{at:"#hero-map",title:"多久休息一次",text:"大数字是离下次休息还有多久。看小字、画面偏亮、操作密集时走得快一些，轻松时走得慢一些。快到时间时，它等你停手、切换窗口或暂停视频才开口。",body:({config:e})=>G("平时多久提醒",oe("adaptive_min",[20,25,30,45,60].map(t=>[t,`${t} 分`]),Math.round(e.adaptive_s/60)))+G("每次最多休息",oe("max_break_s",[60,90,120,180].map(t=>[t,`${t} 秒`]),e.max_break_s))},{at:".scene-row",title:"要不要让它看画面",text:"打开后，它能分清你在写代码、看视频还是读长文，也算得更准。画面只在这台电脑上算出亮度、文字多少和变化，不保存截图，也不上传。不打开也能用，只按时间和键鼠估算。",body:({signals:e})=>oe("capture",[["on","打开"],["off","先不用"]],e.capture_requested?"on":"off")},{macHide:!0,title:"要不要加上摄像头",text:"这一步可选，不打开也能正常使用。打开后，休息提醒会更准，也能提醒你坐得太近。",body:At},{at:"#view-main .desk-top-split > .desk-card",title:"专心一段时间",text:"拖动圆环定时长，按开始就行。专注时默认不打扰你，结束时再建议休息。",body:({config:e})=>G("专注期间的休息提醒",oe("pom_remind",[["smart","太累才提醒"],["always","照常"],["never","不提醒"]],e.pom_remind||"smart"))},{at:".desk-notes",title:"把要做的事放在旁边",text:"写下今天要做的一件事。做完打勾，如果眼睛也累了，它会顺便问你要不要歇一下。",body:()=>'<form class="tour-todo"><input class="field-input" maxlength="80" placeholder="今天要做的一件事" aria-label="今天要做的一件事" /><button class="btn-ghost">添加</button></form>'},{at:".widget-studio-card",title:"放一个摆件在桌面上",text:"它一直在桌面一角，点一下就能开始休息。选几样你想随时看到的，挂在它下面。",body:({desk:e})=>{const t=ee(e);return`<div class="tour-picks" role="group">${["pomodoro","todo","load","today","hours","rest"].map(s=>`<button type="button" data-card="${s}" class="${t.includes(s)?"on":""}" aria-pressed="${t.includes(s)}">${we[s].label}</button>`).join("")}</div>
        ${Y("widget","现在就放到桌面上",e.widget_open)}`}},{title:"最后几个习惯",text:"",body:e=>{const{config:t,sound_presets:s=[],zones:n=[],sky:o}=e,r=T(e),i=r&&e.startup_status?e.startup_status==="enabled":!!t.startup;return G("提醒的声音",`<span class="tour-row"><select data-change="sound">${s.map(c=>`<option value="${c.code}" ${t.sound_preset===c.code?"selected":""}>${_(c.label)}</option>`).join("")}</select><button type="button" class="btn-ghost" data-listen>试听</button></span>`)+G("时区",`<select data-change="zone"><option value="">${o?.local.here?`自动（${o.local.here}）`:"自动"}</option>${n.map(c=>`<option value="${c.id}" ${t.zone===c.id?"selected":""}>${c.label}</option>`).join("")}</select>`)+`<div class="tour-ticks">${Y("startup",r?"登录时自动启动":"开机时自动启动",i,r?"安静地待在菜单栏里":"安静地待在托盘里")}
        ${Y("post_game","打完一局游戏后建议休息",t.post_game!==!1,"游戏进行中到了时间，也会在角落提醒")}
        ${Y("pet","显示小动物",t.pet!==!1,"你坐久了它会打哈欠")}
        ${Es()?Y("update_check","自动检查新版本",t.update_check,"每天问一次 GitHub，不带使用数据。装不装由你点"):""}</div>`}},{title:"准备好了",text:"到时候，屏幕角落会出现这样一张卡片，不抢键盘，也不挡你打字：",body:({live:e})=>`<div class="tour-cue" inert>
        <small>现在正好有空</small><b>${_(e.choice?.name||"室内远眺")} · ${e.choice?.seconds||60} 秒</b>
        <span class="tour-row"><i class="btn-primary">开始休息</i><i class="btn-ghost">换一个</i><i class="btn-ghost">稍后</i></span></div>
      <ul class="tour-tips"><li>没点卡片，它会自己收起，2 分钟后再来，之后间隔越来越长。</li><li>已经歇过了？点「刚休息过」，时间重新算。</li><li>不想被打扰，点「免打扰」或「❚❚」。</li><li>认错了你在做的事，在「不对？」里改，下次就认得。</li></ul>`}];function Ls(e,t=0){document.querySelector(".tour")?.remove();const s=document.createElement("div");s.className="tour",s.innerHTML='<div class="tour-shade"></div><div class="tour-ring"></div><div class="tour-card" role="dialog" aria-modal="true" tabindex="-1"></div>';const[n,o,r]=s.children,i=T(e.state())?Oe.filter(v=>!v.macHide):Oe;let c=Math.max(0,Math.min(i.length-1,t)),f=0;const d=()=>j(e.state().desk.theme);function u(){const{title:v,text:h,body:$}=i[c],E=c===i.length-1;r.innerHTML=N(`
      <h2>${v}</h2>${h?`<p>${h}</p>`:""}
      <div class="tour-body">${$(e.state())}</div>
      <footer><span class="tour-dots" aria-label="第 ${c+1} 步，共 ${i.length} 步">${i.map((B,M)=>`<i class="${M===c?"on":M<c?"past":""}"></i>`).join("")}</span>
        ${E?"":'<button type="button" class="link-btn" data-go="close">跳过</button>'}
        ${c?'<button type="button" class="btn-ghost" data-go="back">上一步</button>':""}
        <button type="button" class="btn-primary" data-go="${E?"close":"next"}">${E?"开始用":"下一步"}</button></footer>`),r.setAttribute("aria-label",r.querySelector("h2").textContent),g()}function g(){const h=(i[c].at&&document.querySelector(i[c].at))?.getBoundingClientRect(),$=innerWidth,E=innerHeight;s.classList.toggle("is-middle",!h?.width);const{offsetWidth:B,offsetHeight:M}=r;if(!h?.width){n.style.clipPath="none",r.style.translate=`${Math.round(($-B)/2)}px ${Math.round(Math.max(12,(E-M)/2))}px`;return}const[C,S,x,k]=[Math.max(4,h.left-6),Math.max(4,h.top-6),Math.min($-4,h.right+6),Math.min(E-4,h.bottom+6)];n.style.clipPath=`path(evenodd, "M0 0H${$}V${E}H0Z M${C+18} ${S}H${x-18}Q${x} ${S} ${x} ${S+18}V${k-18}Q${x} ${k} ${x-18} ${k}H${C+18}Q${C} ${k} ${C} ${k-18}V${S+18}Q${C} ${S} ${C+18} ${S}Z")`,Object.assign(o.style,{left:`${C}px`,top:`${S}px`,width:`${x-C}px`,height:`${k-S}px`});const O=(ne,ie)=>Math.round(Math.max(12,Math.min(ie-12,ne))),I={x:O((C+x-B)/2,$-B),y:O((S+k-M)/2,E-M)},fe=[[$-x-B,x+14,I.y],[C-B,C-B-14,I.y],[E-k-M,I.x,k+14],[S-M,I.x,S-M-14]],[Ct,Pt,jt]=fe.reduce((ne,ie)=>ie[0]>ne[0]?ie:ne);r.style.translate=Ct>=20?`${Math.round(Pt)}px ${Math.round(jt)}px`:`${$-B-12}px ${E-M-12}px`}function m(v){Ze(d(),v-c),c=v,document.querySelector(i[c].at||null)?.scrollIntoView({block:"center"}),r.classList.remove("is-in"),r.offsetWidth,r.classList.add("is-in"),u(),r.focus({preventScroll:!0})}function p(){clearInterval(f),s.remove(),removeEventListener("resize",g),document.removeEventListener("keydown",l,!0),e.dispatch("save_config",{config:{toured:!0}}),e.onClose?.()}const w=async(v,h)=>{P(d()),v==="capture"?h==="on"!=!!e.state().signals.capture_requested&&(h==="on"&&T(e.state())&&e.requestScreenPermission&&await e.requestScreenPermission(),await e.dispatch("toggle_capture")):v==="adaptive_min"?await e.dispatch("save_config",{config:{adaptive_s:h*60,fixed_s:h*60}}):await e.dispatch("save_config",{config:{[v]:Number(h)||h}}),u()};s.addEventListener("click",async v=>{if(await pe(v,e,u))return;const h=v.target.closest("button");if(!h)return;const $=h.dataset;if($.go==="close")return p();if($.go)return m(c+($.go==="next"?1:-1));if($.lang)return e.lang($.lang,c);if($.set)return w($.set,$.value);if($.themeId)return Je(Number($.themeId)),await e.dispatch("desk_set_theme",{theme:Number($.themeId)}),u();if($.card){const E=ee(e.state().desk);return P(d()),await e.dispatch("desk_widget_config",{widget_modules:E.includes($.card)?E.filter(B=>B!==$.card):[...E,$.card]}),u()}"listen"in $&&K(e.state().config,"start",{force:!0})}),s.addEventListener("toggle",g,!0),s.addEventListener("change",async v=>{const{change:h,tick:$}=v.target.dataset;h==="sound"?(await e.dispatch("desk_set_sound",{preset:v.target.value}),K(e.state().config,"start",{force:!0})):h==="zone"?await e.dispatch("save_config",{config:{zone:v.target.value}}):$==="widget"?await e.widget(v.target.checked):$==="startup"&&T(e.state())&&e.setStartup?(await e.setStartup(v.target.checked),u()):$&&await e.dispatch("save_config",{config:{[$]:v.target.checked}})}),s.addEventListener("submit",async v=>{v.preventDefault();const h=v.target.querySelector("input"),$=h.value.trim();if(!$)return h.focus();h.value="",P(d()),await e.dispatch("desk_task_add",{text:$}),m(c+1)});function l(v){if(v.key==="Escape")return v.stopPropagation(),p();if(v.key!=="Tab")return;const h=[...r.querySelectorAll("button, input, select")],$=v.shiftKey?h[0]:h.at(-1);(document.activeElement===$||!r.contains(document.activeElement)||v.shiftKey&&document.activeElement===r)&&(v.preventDefault(),(v.shiftKey?h.at(-1):h[0]).focus())}document.addEventListener("keydown",l,!0),addEventListener("resize",g),document.body.append(s),m(c),f=setInterval(g,500)}function Ss(e,t,s){document.querySelector(".vista-view")?.remove();const n=document.createElement("div");n.tabIndex=-1;let o=0,r="";const i=document.activeElement;function c(){const g=e(),m=$e(g),p=[m.theme,m.scene.id,m.phase,m.held,m.picked,m.season,g.live.paused].join("|");if(p===r)return f();r=p,n.className=`vista-view ${Ie[m.theme].tone==="dark"||m.phase==="night"?"is-dark":""} ${g.live.paused?"paused":""}`;const w=le[m.theme],l=(v,h,$,E)=>`<button data-${v}="${h}" class="${E?"on":""}">${$}</button>`;n.innerHTML=N(`
      <button class="vista-close" data-close title="关闭（Esc）" aria-label="关闭">×</button>
      <div class="vista-frame">${et(m.theme,{progress:.4,resting:!1,paused:g.live.paused,task:g.live.coarse_task,...m}).replace("xMaxYMid slice","xMidYMid meet")}<div class="pet-host"></div></div>
      ${w.length>1?`<div class="vista-row">${l("scene","","跟着时间换",!m.picked)}${w.map(v=>l("scene",v.id,v.name,m.picked&&v.id===m.scene.id)).join("")}</div>`:""}
      <div class="vista-row">${l("phase","","此刻",!m.held)}${qt.map(([v,h])=>l("phase",v,h,m.held===v)).join("")}</div>`),tt(n.querySelector(".hero-svg")),f()}function f(){const g=e(),m=$e(g).theme;ut(n.querySelector(".pet-host"),m,g.live,m===9&&g.config.pet!==!1)}function d(){clearInterval(o),n.remove(),document.removeEventListener("keydown",u),i?.focus(),s?.()}const u=g=>g.key==="Escape"&&d();n.addEventListener("click",async g=>{const m=g.target.closest(".pet-host");if(m)return rt(m);const p=g.target.closest("button");if(p){if("close"in p.dataset)return d();await t("phase"in p.dataset?{vista_phase:p.dataset.phase}:{vista:p.dataset.scene}),c()}}),document.addEventListener("keydown",u),document.body.append(n),c(),n.focus(),o=setInterval(c,2e4)}const de='<svg viewBox="0 0 20 20"><path d="M2 18C1 7 8 1 19 1c0 11-6 18-17 17zM2 18L13 7" fill="currentColor" stroke="var(--bg)" stroke-width="1"/></svg>',Ts=[{kind:"leaf",count:13,size:[10,22],time:[22,40],art:de},{kind:"sand",count:20,size:[2,5],time:[14,30],art:""},{kind:"star",count:34,size:[1.5,3.5],time:[4,10],art:""},{kind:"ember",count:16,size:[5,16],time:[18,34],art:""},{kind:"petal",count:16,size:[7,14],time:[20,38],art:de},{kind:"gold",count:24,size:[3,6],time:[16,32],art:""},{kind:"rain",count:30,size:[14,34],time:[1.6,3.2],art:""},{kind:"snow",count:30,size:[2.5,6],time:[16,34],art:""},{kind:"maple",count:12,size:[9,17],time:[20,36],art:de},{kind:"star",count:40,size:[1.2,3.2],time:[4,11],art:""},{kind:"leaf",count:12,size:[8,15],time:[22,40],art:de}];function Cs(e,t){const s=Ts[t],n=([o,r])=>o+Math.random()*(r-o);e.className=`ambient ambient-${s.kind}`,e.innerHTML='<b class="glow g1"></b><b class="glow g2"></b>'+Array.from({length:s.count},()=>{const o=n(s.time);return`<i style="left:${(Math.random()*100).toFixed(1)}%;top:${(Math.random()*100).toFixed(1)}%;--s:${n(s.size).toFixed(1)}px;--t:${o.toFixed(1)}s;--d:-${(Math.random()*o).toFixed(1)}s">${s.art}</i>`}).join("")}const Ps=["编程编辑","阅读","视频","游戏","其他"],Ae=e=>`${String(Math.floor(e/60)).padStart(2,"0")}:${String(Math.round(e)%60).padStart(2,"0")}`,pt=[["smart","智能"],["always","照常"],["never","不提醒"]],js={smart:"先不打扰，太累时才提醒",always:"到时间就提醒",never:"直到这轮结束"},gt={near:"小字阅读",glare:"画面偏亮",dynamic:"画面变化",interaction:"持续操作",cumulative:"连续用眼"};function se(e,t){e&&(e.classList.remove(t),e.offsetWidth,e.classList.add(t))}function vt(e){return{编程编辑:"</>",阅读:"Aa",视频:"▶",游戏:"◈",写代码:"</>",写文档:"¶",聊天:"…",填表格:"▦",读长文:"Aa",刷图文:"▣",看幻灯片:"▭",看视频:"▶",修图设计:"✎","用 AI":"✦"}[e]||"◎"}function qe(e){return e.includes("闭眼")||e.includes("眨眼")?"☾":e.includes("走动")||e.includes("肩颈")?"↗":"◎"}function Os(e,t,s,n){const o=(e||[]).map(m=>Array.isArray(m)?m[t]:null),r=120,i=26;if(!o.length||o.every(m=>m==null))return`<svg class="metric-spark" viewBox="0 0 ${r} ${i}" preserveAspectRatio="none"><line x1="0" y1="${i-5}" x2="${r}" y2="${i-5}" stroke="${s}" stroke-opacity="0.24" stroke-dasharray="3 3" stroke-width="1.2"/></svg>`;const c=o.map(m=>m==null?0:Math.max(0,Math.min(1.15,Number(m)))),f=c.length;if(t===0||n===3){const m=r/Math.max(1,f),p=c.map((w,l)=>{const v=Math.max(2,Math.min(i-2,w*(i-3)));return`<rect x="${(l*m).toFixed(1)}" y="${(i-v).toFixed(1)}" width="${Math.max(1.1,m-.8).toFixed(1)}" height="${v.toFixed(1)}" rx="0.8" fill="${s}" fill-opacity="${(.35+Math.min(.6,w*.6)).toFixed(2)}"/>`}).join("");return`<svg class="metric-spark" viewBox="0 0 ${r} ${i}" preserveAspectRatio="none">${p}</svg>`}const d=r/Math.max(1,f-1),g=c.map((m,p)=>`${(p*d).toFixed(1)},${(i-2-Math.min(1,m)*(i-6)).toFixed(1)}`).join(" ");return`<svg class="metric-spark" viewBox="0 0 ${r} ${i}" preserveAspectRatio="none">
    <polygon points="0,${i} ${g} ${r},${i}" fill="${s}" fill-opacity="0.16"/>
    <polyline points="${g}" fill="none" stroke="${s}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`}const a={view:"main",setPage:"remind",columns:"",allApps:!1,state:null,apps:[],opened:!1,breakSuggestBanner:!1,restedPopover:!1,focusPopover:!1,recapMode:"daily",tlScope:"round",selectedTlId:null,profileRange:7,profileMetric:"load",lastHeroKey:"",widgetPrevTheme:-1,lastToastId:0,lastCueKey:"",lastRestTick:-1,lastPomTick:-1,popTodo:-1,theme:-1,noteDirty:!1,noteSaveTimer:null,pomDial:null,armed:"",cleared:0,clearedTimer:null,noteFit:"",scaling:!1,chipSorter:null,inTauri:!1,macStartupStatus:"",stopTicker:null,tickerUsesWorker:!1};async function b(e,t={}){const s=await te(e,t);return s&&s.state?U(s.state):U(await Z()),s}function As(){const e=document.getElementById("app-root");e.innerHTML=N(`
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
                    <span class="hero-line">剩余精力<b id="brief-left"></b></span>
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
                <div class="stamina-head">
                  <div class="stamina-title">
                    <span>用眼状态</span>
                    <span class="dom-pill" id="dom-pill">主要来源：小字阅读</span>
                  </div>
                  <span class="stamina-note" id="stamina-note">剩余精力 45%</span>
                </div>
                <div class="stamina-bar-wrap">
                  <div class="stamina-fill" id="stamina-fill" style="width:45%"></div>
                  <div class="stamina-debt-zone hidden" id="stamina-debt-zone"></div>
                </div>
                <div class="load-strip" id="load-strip"></div>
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
  `),a.pomDial=cs(document.getElementById("pom-dial-container"),{onSetMinutes:t=>b("desk_pom_set",{minutes:t})}),qs()}function qs(){const e=document.getElementById("titlebar");e.addEventListener("mousedown",d=>{d.button!==0||d.target.closest("button")||a.inTauri&&L("win_start_drag")}),e.addEventListener("dblclick",d=>{d.target.closest("button")||a.inTauri&&L("win_toggle_maximize")}),document.getElementById("win-controls").addEventListener("click",d=>{const u=d.target.closest("[data-win]");if(!u||!a.inTauri)return;const g=u.dataset.win;g==="min"?L("win_minimize"):g==="max"?L("win_toggle_maximize"):g==="close"&&L("win_close")}),document.querySelector(".nav-center").addEventListener("click",async d=>{const u=d.target.closest("[data-nav]");if(!u)return;const g=["main","analytics","settings"];u.dataset.nav!==a.view&&Ze(j(a.state?.desk?.theme),g.indexOf(u.dataset.nav)-g.indexOf(a.view)),a.view=u.dataset.nav,a.state&&ae(),Le(a.view),se(document.getElementById(`view-${a.view}`),"view-enter"),a.columns="",a.view==="analytics"&&a.state&&wt(a.state),a.view!=="settings"&&xe(!0),a.view==="settings"&&a.state&&(a.apps=await st(),T(a.state)&&a.inTauri&&await xt(a.state),H(a.state))}),document.getElementById("btn-launch-widget").addEventListener("click",ze),document.getElementById("btn-update").addEventListener("click",()=>{a.setPage="general",document.querySelector('[data-nav="settings"]').click()}),document.getElementById("btn-sound-toggle").addEventListener("click",async()=>{const u=(await b("desk_sound_toggle"))?.sound??a.state?.desk?.sound??!0;it(u),u&&P(a.state?.desk?.theme||0)}),document.getElementById("hero-art").addEventListener("click",async d=>{!d.target.closest("[data-prop='tonearm']")||!a.state||(Yt(3,"tonearm"),await b("toggle_pause"))}),document.getElementById("btn-pause").addEventListener("click",()=>{Jt(j(a.state?.desk?.theme),!!a.state?.live.paused),b("toggle_pause")}),document.getElementById("hero-map").addEventListener("click",d=>{d.target.closest("button, .popover, .pet, [data-prop]")||be(a.opened)}),document.querySelector(".view-scroll").addEventListener("click",d=>{d.target.matches(".view-scroll, #view-main")&&be(!0)}),window.addEventListener("blur",()=>{clearTimeout(a.awayTimer),a.awayTimer=setTimeout(()=>!document.hasFocus()&&ft(),Ns)}),window.addEventListener("focus",()=>clearTimeout(a.awayTimer)),document.addEventListener("keydown",d=>{d.key==="Escape"&&!document.querySelector(".vista-view, .tour")&&!d.target.closest?.("input, textarea, select")&&be(!0)}),document.getElementById("cam-strip").addEventListener("click",d=>pe(d,{state:()=>a.state,dispatch:b},()=>{})),document.getElementById("brief-start").addEventListener("click",()=>document.getElementById("btn-start-rest").click()),document.getElementById("hero-vista").addEventListener("click",()=>{a.state&&(ke(j(a.state.desk.theme)),Ss(()=>a.state,d=>b("desk_widget_config",d),()=>ke(j(a.state.desk.theme),!1)))}),document.getElementById("hero-spots").addEventListener("click",d=>{const u=d.target.closest("[data-spot]");u&&b("desk_widget_config",{vista:u.dataset.spot})});for(const d of["hero-pet","rest-pet"])document.getElementById(d).addEventListener("click",u=>{rt(u.currentTarget),P(j(a.state?.desk?.theme))});document.getElementById("scene-fix").addEventListener("change",async d=>{const u=d.target.value;d.target.value="",d.target.blur(),u&&await b("correct_scene",{label:u})}),document.getElementById("scene-pin").addEventListener("click",d=>{const{app:u,kind:g}=d.currentTarget.dataset;b("set_app_kind",{app:u,kind:g})}),document.getElementById("btn-focus").addEventListener("click",d=>{d.stopPropagation(),a.focusPopover=!a.focusPopover,a.restedPopover=!1,document.getElementById("focus-popover").classList.toggle("hidden",!a.focusPopover),document.getElementById("rested-popover").classList.add("hidden")}),document.getElementById("focus-popover").addEventListener("click",d=>{const u=d.target.closest("[data-focus-min]");u&&(a.focusPopover=!1,document.getElementById("focus-popover").classList.add("hidden"),P(a.state?.desk?.theme||0),b("set_focus",{minutes:Number(u.dataset.focusMin)}))}),document.getElementById("btn-toggle-capture").addEventListener("click",async()=>{T(a.state)&&!a.state?.signals?.capture_requested&&await It(),b("toggle_capture")}),document.getElementById("blind-note").addEventListener("click",d=>{d.target.closest("#btn-open-screen-perm")&&L("open_screen_recording_settings")}),document.getElementById("btn-toggle-charts").addEventListener("click",()=>{const d=a.state?.desk?.show_charts??!0;P(a.state?.desk?.theme||0),b("desk_widget_config",{show_charts:!d})}),document.getElementById("btn-replace-act").addEventListener("click",()=>{P(a.state?.desk?.theme||0),b("replace_activity")}),document.getElementById("btn-start-rest").addEventListener("click",()=>{K(a.state?.config,"start"),b("start_rest")}),document.getElementById("btn-mark-rested").addEventListener("click",d=>{d.stopPropagation(),a.restedPopover=!a.restedPopover,a.focusPopover=!1,document.getElementById("rested-popover").classList.toggle("hidden",!a.restedPopover),document.getElementById("focus-popover").classList.add("hidden")}),document.getElementById("rested-popover").addEventListener("click",d=>{const u=d.target.closest("[data-rested-s]");u&&(a.restedPopover=!1,document.getElementById("rested-popover").classList.add("hidden"),W(a.state?.desk?.theme||0,!0),b("mark_rested",{seconds:Number(u.dataset.restedS)}))}),document.addEventListener("click",()=>{a.focusPopover&&(a.focusPopover=!1,document.getElementById("focus-popover")?.classList.add("hidden")),a.restedPopover&&(a.restedPopover=!1,document.getElementById("rested-popover")?.classList.add("hidden"))}),document.getElementById("btn-pom-toggle").addEventListener("click",()=>{P(a.state?.desk?.theme||0),b("desk_pom_toggle")}),document.getElementById("btn-pom-reset").addEventListener("click",()=>{P(a.state?.desk?.theme||0),b("desk_pom_reset")}),document.getElementById("pom-presets").addEventListener("click",d=>{const u=Number(d.target.closest("[data-pom-min]")?.dataset.pomMin);!u||a.state?.desk?.running||(P(a.state?.desk?.theme||0),b("desk_pom_set",{minutes:u}))}),document.getElementById("pom-remind").addEventListener("change",d=>{b("save_config",{config:{pom_remind:d.target.value}})}),document.getElementById("todo-foot").addEventListener("click",async d=>{if(clearTimeout(a.clearedTimer),P(a.state?.desk?.theme||0),d.target.closest("[data-todo='clear']")){const u=await te("desk_tasks_clear_done");a.cleared=u?.removed||0,a.clearedTimer=setTimeout(()=>{a.cleared=0,a.state&&yt(a.state)},8e3),U(u?.state||await Z())}else d.target.closest("[data-todo='undo']")&&(a.cleared=0,await b("desk_tasks_undo_clear"))});const t=document.getElementById("todo-input"),s=()=>{const d=t.value.trim();d&&(t.value="",P(a.state?.desk?.theme||0),a.popTodo=(a.state?.desk?.tasks||[]).length,b("desk_task_add",{text:d}))};document.getElementById("btn-todo-add").addEventListener("click",s),t.addEventListener("keydown",d=>{d.key==="Enter"&&s()}),document.getElementById("view-main").addEventListener("click",Re),document.getElementById("view-main").addEventListener("change",He),document.getElementById("view-analytics").addEventListener("click",Re),document.getElementById("view-analytics").addEventListener("change",He),document.getElementById("todo-list").addEventListener("click",async d=>{const u=d.target.closest("[data-tidx]");if(!u)return;const g=Number(u.dataset.tidx);if(d.target.closest("[data-tact='toggle']")){const m=a.state?.desk?.tasks?.[g]?.done;W(a.state?.desk?.theme||0,!m),a.popTodo=g,(await b("desk_task_toggle",{index:g}))?.suggest_break&&(a.breakSuggestBanner=!0,_e(a.state))}else d.target.closest("[data-tact='focus']")?(P(a.state?.desk?.theme||0),await b("desk_task_focus",{index:g})):d.target.closest("[data-tact='delete']")&&await b("desk_task_delete",{index:g})});const n=document.getElementById("quick-note");n.addEventListener("input",()=>{a.noteDirty=!0,ve(),document.getElementById("note-status").textContent=y("保存中..."),clearTimeout(a.noteSaveTimer),a.noteSaveTimer=setTimeout(async()=>{await b("desk_note_save",{text:n.value}),a.noteDirty=!1;const d=document.getElementById("note-status");d&&(d.textContent=y("已保存"))},550)});const o=document.getElementById("widget-attach-chips"),r=document.getElementById("widget-preview-stage"),i=d=>{const u=r.getBoundingClientRect();return d.clientX>=u.left&&d.clientX<=u.right&&d.clientY>=u.top&&d.clientY<=u.bottom},c=d=>(P(a.state?.desk?.theme||0),b("desk_widget_config",{widget_modules:d}));o.addEventListener("click",d=>{const u=d.target.closest("[data-attach-chip]")?.dataset.attachChip;if(!u)return;const g=ee(a.state.desk);c(g.includes(u)?g.filter(m=>m!==u):[...g,u])}),a.chipSorter=ls(o,{item:"[data-attach-chip]",onMove:(d,u)=>r.classList.toggle("drop-active",i(u)),onDrop:(d,u)=>{r.classList.remove("drop-active");const g=d.dataset.attachChip,m=ee(a.state.desk),p=[...o.children].map(l=>l.dataset.attachChip),w=p.filter(l=>m.includes(l)||l===g);u&&(m.includes(g)||p.indexOf(g)<m.length)?c(w):u&&i(u)?c([...m,g]):ht(a.state.desk)}});const f=document.getElementById("widget-scale");f.addEventListener("input",()=>{a.scaling=!0,bt(Number(f.value)/100),ot({type:"scale",value:Number(f.value)/100})}),f.addEventListener("change",async()=>{a.scaling=!1,await b("desk_widget_config",{scale:Number(f.value)/100})}),document.getElementById("btn-open-widget-desk").addEventListener("click",ze),document.getElementById("rest-sanctuary").addEventListener("click",d=>{d.target.closest("[data-ract='complete']")?(W(a.state?.desk?.theme||0,!0),b("complete_rest")):d.target.closest("[data-ract='interrupt']")&&b("interrupt_rest")}),document.getElementById("inline-return-banner").addEventListener("click",d=>{d.target.closest("[data-ret='yes']")?(W(a.state?.desk?.theme||0,!0),b("confirm_return",{rested:!0})):d.target.closest("[data-ret='no']")&&b("confirm_return",{rested:!1})}),document.getElementById("inline-feeling-banner").addEventListener("click",d=>{d.target.closest("[data-feel='better']")?(W(a.state?.desk?.theme||0,!0),b("eye_feedback",{tired:!1})):d.target.closest("[data-feel='tired']")?b("eye_feedback",{tired:!0}):d.target.closest("[data-feel='skip']")&&b("eye_feedback",{tired:null})}),document.getElementById("inline-todo-break-banner").addEventListener("click",d=>{d.target.closest("[data-tb='start']")?(a.breakSuggestBanner=!1,K(a.state?.config,"start"),b("start_rest")):d.target.closest("[data-tb='dismiss']")&&(a.breakSuggestBanner=!1,_e(a.state))})}async function ze(){if(P(a.state?.desk?.theme||0),a.inTauri){const e=await L("toggle_widget");await b("desk_widget_config",{widget_open:!!e})}else{const e=a.state?.desk?.theme??0;window.open(`widget.html?theme=${e}`,"_blank","width=400,height=720")}}function zs(e){const t=j(e.desk.theme),s=e.live,n=s.stamina,o=Math.max(0,Math.min(1,s.load/Math.max(1,s.target))),r=Math.round(o*20),i=$e(e);document.body.dataset.phase=i.hour,ns(e,i);const c=`${t}|${i.scene.id}|${i.phase}|${i.season}|${s.paused}|${!!s.rest}|${t===3?s.coarse_task:""}|${r}`;document.getElementById("hero-map").classList.toggle("paused",s.paused),c!==a.lastHeroKey&&(a.lastHeroKey=c,document.getElementById("hero-art").innerHTML=N(et(t,{progress:o,paused:s.paused,resting:!!s.rest,task:s.coarse_task,...i})),tt(document.getElementById("hero-art")),document.getElementById("hero-map").style.setProperty("--focus",i.scene.focus));const f=le[t],d=document.getElementById("hero-spots");A(d,f.length<2?"":'<button class="spot-auto" data-spot="" title="跟着时间和季节自动换景">自动</button>'+f.map(v=>`<button data-spot="${v.id}" aria-label="换到${v.name}"><i></i><span>${v.name}</span></button>`).join(""));for(const v of d.children)v.classList.toggle("on",v.dataset.spot?v.dataset.spot===i.scene.id:!i.picked);ut(document.getElementById("hero-pet"),t,s,e.config.pet!==!1,i.scene.id,i.phase),document.getElementById("hero-kicker").textContent=y(s.paused?"提醒已暂停":s.focus_left>0?`免打扰还剩 ${J(s.focus_left)}`:s.idle_paused?"你没有在操作，计时已暂停":e.desk.holding?"距离下次休息 · 番茄钟期间先不打扰":"距离下次休息"),document.getElementById("hero-digits").textContent=J(s.estimate),document.getElementById("hero-mode-tag").textContent=y(e.config.strategy==="fixed"?"固定时间提醒":"按用眼负荷计时");const u=e.desk.tasks||[],g=e.desk.active_task>=0?u[e.desk.active_task]:null,m=document.getElementById("hero-focus-task");g&&!g.done?(m.textContent=y("当前：{a}",{a:g.text}),m.classList.remove("hidden")):m.classList.add("hidden"),document.getElementById("btn-pause").textContent=s.paused?"▶":"❚❚",document.getElementById("btn-pause").classList.toggle("active",s.paused),document.getElementById("btn-focus").classList.toggle("active",s.focus_left>0),document.getElementById("hero-rail-fill").style.width=`${Math.min(100,Math.round(o*100))}%`;const p=Math.max(0,1-(n.cap_ratio??1)),w=document.getElementById("hero-rail-debt");p>.01?(w.style.width=`${Math.round(p*100)}%`,w.classList.remove("hidden")):w.classList.add("hidden"),document.getElementById("hero-elapsed").textContent=y(`已用 ${J(s.streak)}`),document.getElementById("hero-target").textContent=y(`目标 ${J(s.target)}`),a.legible??=ks(document.getElementById("hero-map"),[...document.querySelectorAll("#hero-map .hero-line")].map(v=>[v,v.id==="hero-digits"?1.4:1.9]));const l=`${t}|${i.scene.id}|${i.phase}|${i.season}`;l!==a.lastPicture&&a.legible(a.lastPicture=l)}function ae(e=a.state){const t=e.config?.home_layout||"even";t!=="immerse"&&(a.opened=!1);const s=t==="immerse"&&a.opened?"wide":t;document.body.classList.toggle("immersed",s==="immerse"&&a.view==="main"),document.body.classList.toggle("can-immerse",t==="immerse"&&a.opened),document.getElementById("hero-map").title=t!=="immerse"?"":y(a.opened?"点一下画面，只看景色":"点一下画面，看全部");const n=document.getElementById("view-main");n.dataset.layout!==s&&(n.dataset.layout=s,R(e),ve())}const Ns=1e4;function ft(){a.opened&&(a.opened=!1,ae())}function be(e){a.view!=="main"||a.state?.config?.home_layout!=="immerse"||a.opened!==e||(a.opened=!e,ke(j(a.state.desk.theme),!e),ae(),se(document.getElementById("view-main"),"view-enter"))}const Hs=[["immerse","沉浸","只有景色和时间；点画面展开，再点一下或离开 10 秒收回"],["view","赏景","整幅景色铺满上方，其他往下排"],["wide","宽景","景色占大半，信息仍在一屏里"],["even","均衡","景色和信息各占一半"],["info","信息","景色收成一条，多看数据和统计"]];function Rs(e){const t=j(e.desk.theme),s=e.live,n=e.signals,o=s.stamina,r=document.getElementById("rest-sanctuary"),i=document.getElementById("work-surface");if(s.rest){r.classList.remove("hidden"),i.classList.add("hidden"),r.classList.toggle("is-dimmed",!!s.rest.dim_rest);const x=s.rest.left;x>0&&x<=5&&x!==a.lastRestTick?(a.lastRestTick=x,dt(t,x)):x>5&&(a.lastRestTick=-1);const k=document.getElementById("rest-pet"),O=e.config.pet!==!1;rs(k,t,s,O),document.getElementById("rest-body").innerHTML=N(`
      ${O?"":`<div class="rest-orb"><span style="font-size:32px;">${qe(s.rest.activity)}</span></div>`}
      <div class="rest-clock">${J(x)}</div>
      <div style="font-size:19px;font-weight:700;">${_(s.rest.activity)}</div>
      <div style="max-width:420px;opacity:0.84;font-size:13.5px;">${_(s.rest.guide)}</div>
      <div style="font-size:12px;opacity:0.7;">
        ${s.rest.milestone?"休息够了，回来操作就会自动结束":`已休息 ${s.rest.elapsed} 秒，共 ${s.rest.target} 秒`}
      </div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn-primary" data-ract="complete">${s.rest.milestone?"结束休息":"提前结束"}</button>
        <button class="btn-ghost" data-ract="interrupt">中断</button>
      </div>`);return}r.classList.add("hidden"),i.classList.remove("hidden"),a.lastRestTick=-1,zs(e),document.getElementById("scene-tile").textContent=vt(s.scene||s.coarse_task),document.getElementById("scene-title").textContent=y(n.scene?.title||s.coarse_task);const c=[n.scene?.evidence,n.scene?.detail].filter(Boolean);document.getElementById("scene-sub").textContent=y(c.join(" · ")||"根据当前应用和操作判断");const f=document.getElementById("scene-fix");f.classList.toggle("hidden",!n.scene?.can_correct),f.classList.toggle("is-asking",!!n.scene?.unsure),document.activeElement!==f&&A(f,`<option value="">${n.scene?.unsure?"在做什么？":"不对？"}</option>${(e.scene_choices||[]).map(x=>`<option value="${x}">${x}</option>`).join("")}`);const d=document.getElementById("scene-pin");d.classList.toggle("hidden",!n.scene?.pin),Object.assign(d.dataset,{app:n.scene?.pin||"",kind:n.scene?.title||""}),d.textContent=y(`这个应用一直算「${n.scene?.title}」`);const u=T(e),g=document.querySelector('#win-controls [data-win="close"]');g&&(g.title=y(u?"隐藏到菜单栏":"隐藏到托盘"));const m=document.getElementById("btn-toggle-capture");m.classList.remove("hidden"),m.textContent=y(n.capture_requested?"正在分析屏幕":"开启屏幕分析");const p=e.desk.show_charts!==!1;document.getElementById("btn-toggle-charts").textContent=y(p?"收起曲线":"显示曲线");const w=document.getElementById("signals-grid");w.classList.toggle("hidden",!p),w.classList.toggle("no-dim",u),document.getElementById("m-box-4").classList.toggle("hidden",u);const l=u&&!!n.permission_denied,v=document.getElementById("blind-note");if(v.classList.toggle("hidden",!l&&!n.paused),l?A(v,'<span>没有录屏权限，其他功能照常。打开权限后无需重开，回到这里再点一次「开启屏幕分析」即可。</span> <button type="button" class="btn-ghost" id="btn-open-screen-perm" style="padding:3px 9px;font-size:12px;margin-left:6px;">打开录屏权限设置</button>'):n.paused&&(v.textContent=y("没有在分析画面：{a}",{a:y(Zt(n.paused,u))}),m.textContent=y("屏幕分析暂停中")),A(document.getElementById("cam-strip"),!u&&p?es(e.camera):""),p){const x=n.values||[null,null,null,null],k=I=>I==null?"—":`${Math.round(I*100)}%`;document.getElementById("m-val-0").textContent=y(s.level_label||"适中"),document.getElementById("m-val-1").textContent=k(x[1]),document.getElementById("m-val-2").textContent=k(x[2]),document.getElementById("m-val-3").textContent=k(x[3]),u||(document.getElementById("m-val-4").textContent=y(ts(e.dim)));const O=ss(t);for(let I=0;I<(u?4:5);I++)A(document.getElementById(`m-spark-${I}`),Os(n.history,I,O[I],t))}document.getElementById("dom-pill").textContent=y(`主要来源：${gt[o.dominant_dim]||o.dominant_label||"连续用眼"}`),document.getElementById("stamina-note").textContent=y(o.overtime>0?`已超时 ${q(o.overtime)}`:`剩余精力 ${o.stamina_pct}%`);const h=Math.round((o.cap_ratio??1)*100),$=Math.max(0,Math.min(h,Math.round((o.remaining_ratio??0)*h))),E=document.getElementById("stamina-fill");E.style.width=`${$}%`,E.style.background=o.stamina_pct>55?"var(--accent)":o.stamina_pct>25?"#e09a40":"#d65d42";const B=document.getElementById("stamina-debt-zone");h<99?(B.style.width=`${100-h}%`,B.classList.remove("hidden")):B.classList.add("hidden"),Ws(t,(s.shares||[]).filter(x=>x.ratio>.005)),document.getElementById("reason-box").textContent=y(s.reason||"正在根据画面和操作估算。");const M=document.getElementById("debt-banner");o.debt_note&&!(s.reason||"").includes(o.debt_note)?(M.textContent=y(o.debt_note),M.classList.remove("hidden")):M.classList.add("hidden"),document.getElementById("stats-strip").innerHTML=N(`
    <span>今日用眼<b>${q(s.daily)}</b></span>
    <span>有效休息<b>${s.today_effective} 次</b></span>
    <span>上次休息<b>${s.last_break?q(s.last_break.seconds):"暂无"}</b></span>
  `);const C={today:q(s.daily),left:`${Math.max(0,Math.round(o.stamina_pct))}%`,rests:`${s.today_effective} 次`};for(const[x,k]of Object.entries(C))document.getElementById(`brief-${x}`).textContent=y(k);A(document.getElementById("footer-ornament"),os(t));const S=s.choice||{name:"室内远眺",seconds:70};document.getElementById("proposal-icon").textContent=qe(S.name),document.getElementById("proposal-name").textContent=y(`${S.name} · ${S.seconds} 秒`),document.getElementById("brief-rest").textContent=y(`建议休息：${S.name} ${S.seconds} 秒`),_e(e)}function Ws(e,t){const s=document.getElementById("load-strip"),n=new Set(t.map(o=>o.name));[...s.children].forEach(o=>n.has(o.dataset.name)||o.remove()),t.forEach((o,r)=>{let i=[...s.children].find(c=>c.dataset.name===o.name);i||(i=document.createElement("div"),i.dataset.name=o.name,s.insertBefore(i,s.children[r]||null)),i.style.flexGrow=o.ratio,i.style.background=Te(e,o.name),i.title=y(`${Ce(o.name)} ${Math.round(o.ratio*100)}%`)}),A(document.getElementById("load-legend"),t.map(o=>`<span><i style="background:${Te(e,o.name)}"></i>${_(Ce(o.name))} <b>${Math.round(o.ratio*100)}%</b></span>`).join(""))}function _e(e){const t=e.live,s=document.getElementById("inline-return-banner");if(t.pending_return){const r=Math.max(1,Math.round(t.pending_return.away_s/60));A(s,`
      ${t.pending_return.seen?`<span>你离开了约 <b>${r} 分钟</b>，去放松眼睛了吗？</span>`:`<span>刚才约 <b>${r} 分钟</b> 没操作电脑，是去休息了吗？</span>`}
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-ret="yes" style="padding:5px 11px;font-size:12px;">刚休息过</button>
        <button class="btn-ghost" data-ret="no" style="padding:5px 10px;font-size:12px;">在看手机</button>
      </div>`),s.classList.remove("hidden")}else s.classList.add("hidden");const n=document.getElementById("inline-feeling-banner");t.feeling&&!t.rest?(A(n,`
      <span>休息完眼睛舒服些了吗？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-feel="better" style="padding:5px 11px;font-size:12px;">舒服多了</button>
        <button class="btn-ghost" data-feel="tired" style="padding:5px 10px;font-size:12px;">还是有点累</button>
        <button class="btn-ghost" data-feel="skip" style="padding:5px 8px;font-size:12px;">跳过</button>
      </div>`),n.classList.remove("hidden")):n.classList.add("hidden");const o=document.getElementById("inline-todo-break-banner");a.breakSuggestBanner&&!t.rest?(A(o,`
      <span>刚完成一项待办，要不要顺便休息 ${t.choice?.seconds||70} 秒？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-tb="start" style="padding:5px 11px;font-size:12px;">开始休息</button>
        <button class="btn-ghost" data-tb="dismiss" style="padding:5px 10px;font-size:12px;">先不用</button>
      </div>`),o.classList.remove("hidden")):o.classList.add("hidden")}function ht(e){if(a.chipSorter?.active)return;const t=T(a.state),s=ee(e).filter(i=>!t||i!=="camera"),n=[...s,...Object.keys(we).filter(i=>(!t||i!=="camera")&&!s.includes(i))],o=document.getElementById("widget-attach-chips"),r=n.map(i=>`<button class="chip-toggle ${s.includes(i)?"on":""}" data-attach-chip="${i}">${s.includes(i)?"✓":"+"} ${we[i].label}</button>`).join("");A(o,r)}function bt(e){const t=Math.round(e*100);document.getElementById("widget-scale").value=t,document.getElementById("widget-scale-val").textContent=`${t}%`}function ve(){const e=document.getElementById("quick-note"),t=document.getElementById("todo-list");if(!t.offsetParent)return;const s=getComputedStyle(e.closest(".notes"));if(s.display==="flex"&&s.flexDirection==="row"||matchMedia("(max-width: 1019px)").matches){e.style.maxHeight=a.noteFit="";return}const o=e.closest(".desk-card"),r=[e.value,t.innerHTML,o.clientWidth,o.clientHeight].join("|");if(r===a.noteFit)return;a.noteFit=r,e.style.maxHeight="68px";const i=t.offsetHeight+e.offsetHeight,c=[...t.children],f=c.length?c.at(-1).offsetTop+c.at(-1).offsetHeight-c[0].offsetTop:0;e.style.maxHeight=`${Math.round(Math.max(68,i*.45,i-Math.max(90,f+6)))}px`}function yt(e){const t=e.desk,s=j(t.theme);document.getElementById("desk-rounds").textContent=y(`今日 ${t.rounds||0} 轮`),a.pomDial&&a.pomDial.update({theme:s,minutes:t.minutes,left:t.left,running:t.running}),t.running&&t.left>0&&t.left<=5&&t.left!==a.lastPomTick?(a.lastPomTick=t.left,dt(s,t.left)):(!t.running||t.left>5)&&(a.lastPomTick=-1);const n=!t.running&&t.left>=t.minutes*60;document.getElementById("btn-pom-toggle").textContent=y(t.running?"暂停":n?"开始":"继续"),document.querySelectorAll("[data-pom-min]").forEach(m=>{m.classList.toggle("on",Number(m.dataset.pomMin)===t.minutes),m.disabled=t.running});const o=document.getElementById("pom-remind"),r=e.config.pom_remind||"smart";document.activeElement!==o&&(o.value=r),document.getElementById("pom-remind-help").textContent=y(js[r]);const i=t.tasks||[],c=i.filter(m=>m.done).length;document.getElementById("todo-count").textContent=`${c} / ${i.length}`;const f=i.length?i.map((m,p)=>`
      <div class="todo-item ${a.popTodo===p?"pop":""} ${m.done?"is-done":""} ${t.active_task===p&&!m.done?"is-focus":""}" data-tidx="${p}">
        <button class="todo-check" data-tact="toggle">${m.done?"✓":""}</button>
        <span class="todo-text">${Me(_(m.text))}</span>
        ${m.done?"":`<button class="todo-act" data-tact="focus" title="设为当前专注事项">${t.active_task===p?"★":"☆"}</button>`}
        <button class="todo-act" data-tact="delete" title="删除">×</button>
      </div>`).join(""):'<div class="scene-sub" style="text-align:center;padding:14px 4px;">暂无待办</div>';A(document.getElementById("todo-list"),f),A(document.getElementById("todo-foot"),a.cleared?`<span>已清除 ${a.cleared} 条</span><button class="link-btn" data-todo="undo">撤销</button>`:c?`<button class="link-btn" data-todo="clear">清除已完成（${c}）</button>`:""),a.popTodo=-1;const d=document.getElementById("quick-note");!a.noteDirty&&document.activeElement!==d&&d.value!==(t.note||"")&&(d.value=t.note||""),ve(),ht(t),a.scaling||bt(t.scale??1);const u=document.getElementById("widget-preview-stage"),g=us(e.live);a.widgetPrevTheme!==s||!u.firstElementChild?(a.widgetPrevTheme=s,u.innerHTML=N(`<div class="w-art">${ms(s,g)}<div class="pet-host"></div></div>`)):ps(u.querySelector(".sculpt-svg"),s,g),gs(u.querySelector(".pet-host"),s,e.live,e.config.pet!==!1)}const me=(e,t,s)=>`<div class="seg-picker">${t.map(([n,o])=>`<button data-${e}="${n}" class="${n===s?"active":""}">${o}</button>`).join("")}</div>`;function $t(e){const t=e.analytics,s=(a.recapMode==="daily"?t.recap_daily:t.recap_weekly)||[];return`
    <div class="desk-head"><h3>用眼小结</h3>${me("recap",[["daily","今日"],["weekly","本周"]],a.recapMode)}</div>
    <ul class="recap-list" data-keep-scroll>
      ${s.length?s.map(n=>`<li>${_(n)}</li>`).join(""):"<li>记录积累后会在这里总结你的用眼变化。</li>"}
    </ul>`}const Ne={load:{name:"用眼量",help:"额外负担：看小字、画面偏亮、操作密集等让眼睛更累，折算成时间叠在上面。"},intensity:{name:"费眼程度",help:"柱子越高越费眼。1.4 倍表示用 1 分钟，相当于平常看 1.4 分钟。"},accept:{name:"休息意愿",help:"这个时段提醒你时，你愿意去休息的比例。"}};function Ds(e,t,s){const n=(c,f)=>Number(c?.[f])||0;if(t!=="load"){const c=t==="accept"?e.accept_rate:e.intensity,f=t==="accept"?1:Math.max(1.5,...(c||[]).map(d=>Number(d)||0));return{top:t==="accept"?"100%":`${f.toFixed(1)} 倍`,cols:Array.from({length:24},(d,u)=>{const g=c?.[u];return g==null?{parts:[],tip:"记录还不够"}:t==="accept"?{parts:[g],tip:`${Math.round(g*100)}% 愿意休息`}:{parts:[(g-1)/(f-1)],tip:`费眼程度 ${g.toFixed(2)} 倍`}})}}const o=e.avg_hours||s||[],r=Array.from({length:24},(c,f)=>{const d=n(e.avg_use_s,f);return d?{use:d,extra:n(e.avg_extra_s,f)}:{use:n(o,f),extra:0,old:!0}}),i=Math.max(900,Math.ceil(Math.max(...r.map(c=>c.use+c.extra))/900)*900);return{top:lt(i),cols:r.map(c=>{if(!c.use)return{parts:[],tip:"没有记录"};const f=c.old?`总负荷 ${q(c.use)}`:`用眼 ${q(c.use)} · 额外负担 +${q(c.extra)}`;return{parts:[c.use/i,c.extra/i],tip:f}})}}function Fs(e){const t=e.analytics,s=(a.profileRange===30?t.peak_30:t.peak_7)||t.peak_7||{},n=a.profileMetric,o=Ne[n],[r,i]=ct(e.desk.theme),{cols:c,top:f}=Ds(s,n,t.today_hours),d=new Set(s.peaks||[]),u=p=>String(p).padStart(2,"0"),g=c.map(({parts:p,tip:w},l)=>{const v=p.map((h,$)=>h>.004?`<i style="height:${Math.max(1.5,h*100).toFixed(1)}%;background:${$?i:r}"></i>`:"").reverse().join("");return`<div class="bar24-col ${d.has(l)?"peak":""}" data-tip="${u(l)}:00–${u(l+1)}:00 · ${w}" style="--i:${l}">
        <div class="bar24-plot"><div class="bar24-fill">${v}</div></div>
        <span class="bar24-lbl">${l%4===0||d.has(l)?u(l):""}</span>
      </div>`}).join(""),m=n==="load"?`<span><i style="background:${r}"></i>用眼时长</span><span><i style="background:${i}"></i>额外负担</span>`:"";return`
    <div class="desk-head"><h3>分时用眼统计</h3>${me("prange",[[7,"近 7 天"],[30,"近 30 天"]],a.profileRange)}</div>
    <div class="hours-sub">
      <span class="scene-sub">最费眼的时段：<b>${_(s.peak_text||"统计中")}</b></span>
      ${me("pmetric",Object.entries(Ne).map(([p,w])=>[p,w.name]),n)}
    </div>
    <div class="bar24" data-top="${f}">${g}</div>
    <div class="load-legend hours-legend">${m}<span class="scene-sub">${n==="load"?"每小时平均。":""}${o.help}</span></div>`}function Vs(e={}){const t=["near","glare","dynamic","interaction"].filter(s=>e[s]>=5).sort((s,n)=>e[n]-e[s]).map(s=>`${gt[s]} +${q(e[s])}`);return t.length?`额外负担：${t.join("，")}`:"没有明显的额外负担"}function Ks(e){const t=e.analytics,s=j(e.desk.theme),n=(a.tlScope==="round"?t.timeline_round:t.timeline_today)||[];n.length&&!n.some(p=>p.id===a.selectedTlId)&&(a.selectedTlId=n[0].id);const o=n.find(p=>p.id===a.selectedTlId)||null,r=n.filter(p=>p.kind==="segment"),i=Math.max(60,...r.map(p=>p.duration_s||0)),c=p=>p.scene||p.task,f={};for(const p of r)f[c(p)]=(f[c(p)]||0)+(p.duration_s||0);const d=Object.entries(f).filter(([,p])=>p>0).sort((p,w)=>w[1]-p[1]),u=e.scene_choices||Ps,g=d.length?`<div class="task-mix">${d.map(([p,w])=>`<div style="flex-grow:${w};background:${ce(s,p)}" title="${p} ${q(w)}"></div>`).join("")}</div>
       <div class="load-legend task-legend">${d.map(([p,w])=>`<span><i style="background:${ce(s,p)}"></i>${p} <b>${q(w)}</b></span>`).join("")}</div>`:"",m=n.map(p=>{const w=p.id===a.selectedTlId?"active":"";if(p.kind==="segment"){const v=Math.max(8,Math.round((p.duration_s||0)/i*100));return`<div class="tl-row ${w}" data-tlid="${p.id}">
          <span class="tl-time">${_(p.start_label)}</span>
          <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${v}%;background:${ce(s,c(p))}"></div></div>
          <span><b>${_(c(p))}</b> ${p.user_label?"✓":""}</span>
          <span class="tl-time">${q(p.duration_s)}</span>
        </div>`}const l=["rest","natural_rest"].includes(p.event_type);return`<div class="tl-row ${w}" data-tlid="${p.id}">
        <span class="tl-time">${_(p.time_label)}</span>
        <span class="tl-event">${l?"☾ 休息":"◌ 提醒"}</span>
        <span>${_(p.title)}</span>
        <span class="tl-time">${p.duration_s?q(p.duration_s):""}</span>
      </div>`}).join("");return`
    <div class="desk-head"><h3>使用时间线</h3>${me("tlscope",[["round","本轮"],["today","今日"]],a.tlScope)}</div>
    ${g}
    <div class="tl-list" data-keep-scroll>
      ${m||'<div class="scene-sub" style="padding:14px;text-align:center;">切到其他应用工作后，这里会按时间列出每一段。</div>'}
    </div>
          ${o?`<div class="tl-detail">
                  ${o.kind==="segment"?`<div><b>${_(o.start_label)} · ${_(c(o))}</b>（${q(o.duration_s)}）</div>
                         <div style="margin-top:4px;color:var(--muted);">
                           ${Vs(o.load_delta)}
                         </div>
                         ${(o.notes||[]).length?`<div style="margin-top:4px;">${o.notes.map(p=>`<div>• ${_(p)}</div>`).join("")}</div>`:""}
                         <div class="tl-fb-row">
                           <button class="btn-ghost" data-annotate="${o.id}" data-alabel="correct" style="padding:4px 9px;font-size:12px;">识别准确</button>
                           <select class="field-input" data-annotate-pick="${o.id}" style="padding:3px 6px;font-size:12px;">
                             <option value="">改为…</option>${u.filter(p=>p!==c(o)).map(p=>`<option value="${p}">${p}</option>`).join("")}</select>
                         </div>`:`<div><b>${_(o.time_label)} · ${_(o.title)}</b></div>
                         <div style="margin-top:4px;color:var(--muted);">${_(o.detail||"")}</div>`}
                </div>`:""}`}function Us(e){const t=(e.analytics.timing_rows||[]).map(s=>{const n=Math.round((s.posterior??0)*100);return`<div class="accept-row"><span>${_(s.label)}</span>
        <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${n}%;background:var(--accent)"></div></div>
        <b>${n}%</b><span class="tl-time">${s.resolved||0} 次</span></div>`}).join("");return`${$t(e)}
    <div class="desk-head" style="margin-top:18px;"><h3>什么时候提醒，你更愿意休息</h3></div>
    <div class="accept-rows">${t||'<span class="scene-sub">有提醒记录后显示。</span>'}</div>`}const Gs={recap:$t,habits:Us,hours:Fs,timeline:Ks,scenes:Xs,check:Zs,timing:Js,learn:Qs,apps:e=>is(e,ct(e.desk.theme),a.allApps,ge(e))};function R(e){a.view!=="settings"&&document.querySelectorAll(`#view-${a.view} [data-insight]`).forEach(t=>{(a.view==="analytics"||t.offsetParent!==null)&&A(t,Gs[t.dataset.insight](e))})}async function He(e){const t=e.target.closest("[data-annotate-pick]");if(!t?.value)return;const s=t.value;t.blur(),W(j(a.state?.desk?.theme),!0),await b("annotate_timeline",{entry_id:Number(t.dataset.annotatePick),label:s})}async function Re(e){const t=n=>e.target.closest(`[data-${n}]`)?.dataset[n],s={recap:"recapMode",tlscope:"tlScope",pmetric:"profileMetric"};for(const[n,o]of Object.entries(s)){const r=t(n);if(r)return a[o]=r,R(a.state),xe(n==="pmetric")}if(t("prange"))a.profileRange=Number(t("prange")),R(a.state),xe(!0);else if(t("annotate")){const n=e.target.closest("[data-annotate]");W(a.state?.desk?.theme||0,!0),await b("annotate_timeline",{entry_id:Number(n.dataset.annotate),label:n.dataset.alabel})}else t("tlid")?(a.selectedTlId=Number(t("tlid")),R(a.state)):t("apps")==="open"?(a.setPage="camera",document.querySelector('[data-nav="settings"]').click()):t("apps")?(a.allApps=t("apps")==="all",R(a.state)):t("cam")&&await pe(e,{dispatch:b},()=>{})}function xe(e){e&&document.querySelectorAll(".bar24").forEach(t=>se(t,"grow"))}const We=(e,t,s)=>`已有 ${e?.samples||0} ${s}${(e?.samples||0)<(e?.min_samples||t)?`，到 ${e?.min_samples||t} 次后启用`:""}`,kt=["scenes","check","timing","learn"];function wt(e){const t=document.getElementById("view-analytics"),s=f=>`<section class="desk-card" data-insight="${f}"></section>`;t.querySelector(".analytics-grid")||(t.innerHTML=`<div class="analytics-grid">
      <div class="analytics-col">${["recap","timeline","apps"].map(s).join("")}</div>
      <div class="analytics-col">${["hours",...kt].map(s).join("")}</div>
    </div>`),R(e);const{timing_rows:n=[],scenes:o={},checkin:r}=e.analytics,{rows:i=[]}=e.camera?.apps||{},c=[t.clientWidth,e.config.camera,i.length>1&&Math.min(i.length,6),r?.count>0,n.length,Object.keys(o).length>>2].join();c!==a.columns&&(a.columns=c,Ys(t))}function Ys(e){const t=[...e.querySelectorAll(".analytics-col")],s=kt.map(u=>e.querySelector(`[data-insight="${u}"]`)),n=t[0].offsetLeft===t[1].offsetLeft,o=u=>u.offsetHeight&&u.offsetHeight+14,[r,i]=t.map(u=>[...u.children].filter(g=>!s.includes(g)).reduce((g,m)=>g+o(m),0)),c=u=>Math.abs(r-i+s.reduce((g,m,p)=>g+(u&1<<p?o(m):-o(m)),0)),f=[...Array(2**s.length).keys()],d=n?0:f.reduce((u,g)=>c(g)<c(u)?g:u);s.forEach((u,g)=>t[d&1<<g?0:1].append(u))}function Js(e){return`
    <div class="desk-head">
      <h3>什么时候提醒，你更愿意休息</h3>
      <small>以后会优先选这些时候</small>
    </div>
    <table class="data-table">
      <thead><tr><th>时机</th><th>愿意休息</th><th>提醒过</th><th>最早什么时候提醒</th></tr></thead>
      <tbody>
        ${(e.analytics.timing_rows||[]).map(s=>`<tr>
              <td>${_(s.label)}</td>
              <td><b>${Math.round((s.posterior??0)*100)}%</b></td>
              <td>${s.resolved||0} 次</td>
              <td>${s.trigger==="threshold"||s.pre_due_gate>1?"到时间再提醒":`负荷到 ${Math.round((s.pre_due_gate??.85)*100)}%`}</td>
            </tr>`).join("")}
      </tbody>
    </table>`}function Qs(e){const t=e.analytics.ml||{};return`
    <div class="desk-head">
      <h3>软件学到了什么</h3>
      <small>${_(t.mode||"只学习，不改变提醒")}</small>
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
    </div>`}function Xs(e){const t=j(e.desk.theme),s=Object.entries(e.analytics.scenes||{}).map(([o,r])=>[o,Object.values(r).reduce((i,c)=>i+c,0)]).filter(([,o])=>o>=30).sort((o,r)=>r[1]-o[1]),n=s[0]?.[1]||1;return`<div class="desk-head"><h3>今天的时间花在哪</h3><small>按天保存，只存时长</small></div>
    ${s.length?`<div class="scene-time">${s.map(([o,r])=>`<span>${vt(o)} ${_(o)}</span><div class="tl-bar-track"><div class="tl-bar-fill" style="width:${Math.max(3,r/n*100).toFixed(0)}%;background:${ce(t,o)}"></div></div><b>${lt(r)}</b>`).join("")}</div>`:'<div class="scene-sub">用上几分钟后，这里会列出每种场景的时长。</div>'}`}function Zs(e){const t=e.analytics.checkin;if(!t)return"";const s=Math.max(1,...t.table.flat()),n=["不累","有点累","很累"];return`<div class="desk-head"><h3>负荷估得准不准</h3><small>偶尔问一句「眼睛累吗」来核对</small></div>
    <div class="scene-sub">${t.ready?`估算和你的感受对得上 <b>${Math.round((t.match??0)*100)}%</b>，只看时长是 ${Math.round((t.time_match??0)*100)}%。${(t.match??0)>(t.time_match??0)+.03?"看画面和操作确实更准。":"目前还没比只看时长更准。"}${Math.abs(t.gain-1)>=.05?`画面的影响已按你调到 ${Math.round(t.gain*100)}%。`:""}`:`已回答 ${t.count} 次，满 ${t.need} 次后告诉你准不准。`}</div>
    ${t.count?`<div class="check-grid"><span></span>${n.map(r=>`<span>${r}</span>`).join("")}${["估算：轻","估算：中","估算：重"].map((r,i)=>`<span>${r}</span>${t.table[i].map((c,f)=>`<span class="cell ${i===f?"hit":""}" style="--v:${Math.round(c/s*46)}">${c||"·"}</span>`).join("")}`).join("")}</div><div class="scene-sub" style="margin-top:6px;">落在框里的越多，说明估得越准。</div>`:""}`}const _t=[["remind","提醒与休息","M12 7v5l3.500 2M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 0 0 0-17"],["look","外观","M4 5.500h16v13H4zM4 16l4.500-5 3.500 4 2.500-2.500L20 17M15.500 9.200h.01"],["screen","屏幕","M3.500 5h17v11.500h-17zM9 20h6M12 16.500V20"],["camera","摄像头","M3.500 7h11.500v10H3.500zM15 11l5.500-3v8L15 13"],["apps","应用","M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM16.500 13.500v6M13.500 16.500h6"],["general","通用","M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"]];function ea(e){a.setPage=_t.some(([t])=>t===e)?e:"remind",document.querySelectorAll("[data-set-page]").forEach(t=>t.setAttribute("aria-selected",t.dataset.setPage===a.setPage)),document.querySelectorAll(".set-page").forEach(t=>t.classList.toggle("hidden",t.id!==`set-${a.setPage}`))}const De=()=>document.querySelectorAll("[data-needs]").forEach(e=>{const t=document.getElementById(`cfg-${e.dataset.needs}`);t&&(e.inert=!t.checked)});async function xt(e){const t=await L("get_startup_status");!t||!t.status||(a.macStartupStatus=t.status,t.status!==e?.startup_status&&await b("sync_startup",{status:t.status,error:""}))}async function Et(e){const t=await L("set_startup_enabled",{enabled:e});if(!t)return;a.macStartupStatus=t.status||"";const s=t.error?"macOS 没有允许修改开机启动项":"";await b("sync_startup",{startup:e,status:a.macStartupStatus,error:s}),s?V(s):e&&a.macStartupStatus==="requiresApproval"?V("需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动"):V("已自动保存")}function H(e){const t=document.getElementById("view-settings"),s=e.config||{},n=e.sound_presets||[],o=j(e.desk?.theme),r=T(e),i=ge(e),c=a.macStartupStatus||e.startup_status||"",f=r&&!!s.startup&&!!c&&c!=="enabled",d=r&&c?c==="enabled":!!s.startup,u=r?e.startup_error||(c==="requiresApproval"?"需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动":f?"你在系统设置里关闭了开机自启，软件不会自动重新打开。如需恢复，请重新勾选或在系统设置中开启":"安静地待在菜单栏，上次开着的摆件会回到原来的位置"):e.startup_error||"安静地待在托盘，上次开着的摆件会回到原来的位置",g=(l,v,h,$,E,B,M="",C="")=>`
    <div class="form-row">
      ${C?`<div><div>${v}</div><div class="scene-sub">${C}</div></div>`:`<span>${v}</span>`}
      <div class="stepper">
        <button type="button" class="step-btn" data-step="${l}" data-delta="${-B}">−</button>
        <input type="number" id="cfg-${l}" value="${h}" min="${$}" max="${E}" step="${B}" />
        <button type="button" class="step-btn" data-step="${l}" data-delta="${B}">+</button>
        ${M?`<span class="scene-sub" style="min-width:22px;">${M}</span>`:""}
      </div>
    </div>`,m=(l,v,h,$="")=>`
    <div class="form-row">
      <div><div>${v}</div>${$?`<div class="scene-sub">${$}</div>`:""}</div>
      <input type="checkbox" id="cfg-${l}" ${h?"checked":""} />
    </div>`,p=(l,v)=>`<div class="set-page ${a.setPage===l?"":"hidden"}" id="set-${l}" role="tabpanel" aria-labelledby="set-tab-${l}">${v}</div>`;t.innerHTML=N(`
    <aside class="set-side">
      <div class="set-nav" role="tablist" aria-label="设置分类">
        ${_t.map(([l,v,h])=>`<button type="button" role="tab" id="set-tab-${l}" aria-controls="set-${l}" aria-selected="${a.setPage===l}" data-set-page="${l}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${h}"/></svg><span>${v}</span></button>`).join("")}
      </div>
      <div class="set-extra">
        <div class="seg-picker" role="group" aria-label="界面语言">${Qe.map(([l,v])=>`<button type="button" data-lang-pick="${l}" class="${l===Be()?"active":""}" translate="no" lang="${l}">${v}</button>`).join("")}</div>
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
          ${g("adaptive_min","连续用眼多久提醒",Math.round((s[s.strategy==="fixed"?"fixed_s":"adaptive_s"]||1800)/60),10,90,5,"分","按用眼负荷调整时，轻松的话最多晚六分之一，费眼的话最多早三分之一")}
          ${g("max_break_s","每次最多休息",s.max_break_s??120,45,300,15,"秒","当天用眼越久，建议的休息越长，但不超过这里")}
          ${g("effective_break_s","休息多久才算数",s.effective_break_s??60,20,180,10,"秒")}
          ${g("return_prompt_min","离开多久后，回来时询问是否休息过",Math.round((s.return_prompt_s||300)/60),2,20,1,"分")}
          <div class="form-row">
            <div><div>番茄钟期间的休息提醒</div><div class="scene-sub">智能：先不打扰，负荷超过平时两倍才提醒；番茄钟结束时会建议休息</div></div>
            <select id="cfg-pom_remind">
              ${pt.map(([l,v])=>`<option value="${l}" ${(s.pom_remind||"smart")===l?"selected":""}>${v}</option>`).join("")}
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
                ${n.map(l=>`<option value="${l.code}" ${s.sound_preset===l.code?"selected":""}>${_(l.label)}</option>`).join("")}
              </select>
              <button type="button" class="btn-ghost" id="btn-test-sound" style="padding:5px 9px;font-size:12px;">试听</button>
            </div>
          </div>
          <div data-needs="sound">
            ${g("volume","音量",s.volume??80,10,100,10,"%")}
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
        ${Xe.map(l=>`
          <button type="button" class="theme-card ${o===l.id?"active":""}" data-theme-pick="${l.id}">
            <div class="theme-swatch-bar">
              <span style="flex:1.2;background:${l.heroBg}"></span>
              <span style="flex:1;background:${l.swatch}"></span>
              <span style="flex:1;background:${l.swatch2}"></span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b>${l.name}</b>
              <span class="scene-sub">${le[l.id].length>1?`${le[l.id].length} 处景色`:l.mode}</span>
            </div>
            <span class="scene-sub">${l.desc}</span>
          </button>`).join("")}
        </div>
      </section>
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>主页布局</h3></div>
        <div class="layout-row">
        ${Hs.map(([l,v,h])=>`
          <button type="button" class="layout-card ${(s.home_layout||"even")===l?"active":""}" data-layout-pick="${l}">
            <span class="layout-sketch sketch-${l}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <span><b>${v}</b><span class="scene-sub">${h}</span></span>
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
            <select id="cfg-zone"><option value="">${e.sky?.local.here?`自动（${e.sky.local.here}）`:"自动"}</option>${(e.zones||[]).map(l=>`<option value="${l.id}" ${s.zone===l.id?"selected":""}>${l.label}</option>`).join("")}</select>
          </div>
        </section>
        <section class="desk-card">
          <div class="desk-head"><h3>桌面摆件</h3></div>
          <div class="form-row">
            <div><div>有程序全屏时</div><div class="scene-sub">只管摆件所在的那块屏幕，提醒照常弹出</div></div>
            <select id="cfg-widget_fullscreen">${[["show","一直显示"],["hide","隐藏摆件"]].map(([l,v])=>`<option value="${l}" ${(s.widget_fullscreen||"show")===l?"selected":""}>${v}</option>`).join("")}</select>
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
            <select id="cfg-fps">${Ut.map(l=>`<option value="${l}" ${(s.fps||60)===l?"selected":""}>${l} 帧</option>`).join("")}</select>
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
            ${g("visual_percent","画面对计时的影响",s.visual_percent??100,0,150,10,"%")}
          </div>
          <div class="form-row">
            <div><div>屏幕亮度</div><div class="scene-sub">${r?"Mac 版读不到屏幕亮度，保持未知，可以自己选一档":e.signals.backlight_read!=null?`读到当前屏幕是 ${Math.round(e.signals.backlight_read*100)}%`:"这块屏幕读不到亮度，可以自己选一档"}</div></div>
            <select id="cfg-backlight">${[["auto",r?"保持未知":"自动读取"],["low","偏暗"],["mid","适中"],["high","偏亮"]].map(([l,v])=>`<option value="${l}" ${(s.backlight||"auto")===l?"selected":""}>${v}</option>`).join("")}</select>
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
          ${m("auto_dim","屏幕太亮时，慢慢调暗",!!s.auto_dim,"晚上画面偏亮时才调，白天不调。开了摄像头，就看画面比房间亮多少。开头很慢，再渐渐加快。所有显示器一起变，有些截图和录屏也会跟着变暗")}
          <div class="scene-sub" id="dim-guess" style="margin:8px 0;" hidden></div>
          ${g("dim_max","最多调暗",s.dim_max??30,10,50,5,"%")}
          <div data-needs="auto_dim">
            ${m("dim_games","玩游戏和全屏时也调",!!s.dim_games,"画面可能会晚约 0.01 秒出现，玩拼反应的游戏最好别开")}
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
      </section>`:Gt(e,{stepField:g,checkField:m}))}
    ${p("apps",`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>单独设置应用</h3><small>类型认错时直接指定，点亮的就是在这个应用里关掉的</small></div>
        <div id="off-list"></div>
        <div class="kind-add">
          <input type="text" class="field-input" id="off-app" list="off-apps" maxlength="120" placeholder="${r?"选择或输入应用名":"选择或输入程序名"}" />
          <datalist id="off-apps">${a.apps.map(l=>`<option value="${_(r?Q(l,i):l)}"></option>`).join("")}</datalist>
          <button type="button" class="btn-ghost" id="btn-off-add">添加</button>
        </div>
        ${a.apps.length?`<div class="scene-sub" style="margin:10px 0 6px;">正在运行，点一下加入：</div>
               <div class="chip-row">
                 ${a.apps.slice(0,10).map(l=>`<button type="button" class="chip-toggle" data-off-add="${_(l)}">+ ${Me(_(r?Q(l,i):l))}</button>`).join("")}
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
          ${r&&(f||c==="requiresApproval")?'<div class="form-row"><span></span><button type="button" class="btn-ghost" id="btn-open-login-items">打开登录项设置</button></div>':""}
        </section>
        ${r?"":xs(s,m)}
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
  `),De(),St(s),Tt(e),nt(e),re(),t.querySelectorAll("select").forEach(l=>{l.addEventListener("wheel",v=>v.preventDefault(),{passive:!1})});const w=()=>K({sound_preset:document.getElementById("cfg-sound_preset").value,volume:Number(document.getElementById("cfg-volume").value)},"start",{force:!0});document.getElementById("cfg-sound_preset").addEventListener("change",l=>{w(),b("desk_set_sound",{preset:l.target.value})}),t.onchange=async l=>{if(De(),l.target.dataset.kindOf)return ia(l.target.dataset.kindOf,l.target.value);const v=l.target.dataset.offEye;if(v)return X(v,[...(a.state.config.app_off?.[v]||[]).filter(h=>!h.startsWith("camera")),...l.target.value?[l.target.value]:[]]);if(r&&l.target.id==="cfg-startup"){await Et(l.target.checked),H(a.state);return}l.target.id.startsWith("cfg-")&&l.target.id!=="cfg-sound_preset"&&Ve()},document.getElementById("off-app").addEventListener("keydown",l=>{l.key==="Enter"&&!l.isComposing&&document.getElementById("btn-off-add").click()}),t.onclick=async l=>{const v=l.target.closest("[data-theme-pick]");if(v){const k=Number(v.dataset.themePick);Je(k);const I=(await te("desk_set_theme",{theme:k}))?.state||await Z();oa(l,()=>{U(I),H(I)});return}const h=l.target.closest("[data-lang-pick]");if(h)return Bt(h.dataset.langPick);if(l.target.closest("#btn-tour"))return Mt();if(Is(l))return;const $=l.target.closest("[data-set-page]");if($)return $.dataset.setPage===a.setPage?void 0:(a.armed&&ye(""),ea($.dataset.setPage),document.querySelector(".view-scroll").scrollTop=0,se(document.getElementById(`set-${a.setPage}`),"view-enter"),P(a.state?.desk?.theme||0));const E=l.target.closest("[data-layout-pick]");if(E){const k=await b("save_config",{config:{home_layout:E.dataset.layoutPick}});return H(k?.state||a.state)}const B=l.target.closest("[data-step]");if(B){const k=document.getElementById(`cfg-${B.dataset.step}`);k&&(k.value=String(Math.max(Number(k.min),Math.min(Number(k.max),Number(k.value)+Number(B.dataset.delta)))),P(a.state?.desk?.theme||0),clearTimeout(a.stepTimer),a.stepTimer=setTimeout(Ve,400));return}if(await pe(l,{state:()=>a.state,dispatch:b},()=>H(a.state)))return;const M=l.target.closest("[data-off-switch]");if(M){const k=M.closest("[data-off-of]").dataset.offOf,O=a.state.config.app_off?.[k]||[],I=M.dataset.offSwitch;return P(a.state?.desk?.theme||0),X(k,O.includes(I)?O.filter(fe=>fe!==I):[...O,I])}const C=l.target.closest("[data-off-drop]");if(C)return X(C.dataset.offDrop,null);const S=l.target.closest("[data-off-add]");if(S)return Ue(S.dataset.offAdd);if(l.target.closest("#btn-off-add")){const k=document.getElementById("off-app");k.value.trim()&&await Ue(k.value.trim())&&(k.value="");return}if(l.target.closest("#btn-open-login-items"))return void L("open_login_items_settings");if(l.target.closest("#btn-widget-reset"))return void L("reset_widget");if(l.target.closest("#btn-dim-try"))return void b("preview_dim");if(l.target.closest("#btn-test-sound")){w();return}const x=l.target.closest("[data-reset]");if(x){const k=x.dataset.reset,O=a.armed===k;if(ye(O?"":k),!O)return;const I=await b(k);H(I?.state||a.state),V(Ee[k].done);return}a.armed&&ye("")}}function Fe(){const e=at();document.title=e,L("set_words",{titles:{main:e,widget:`${e} · ${y("桌面摆件")}`,cue:`${e} · ${y("提醒")}`},menu:[y("打开主界面"),y("显示 / 隐藏桌面摆件"),y("重置摆件位置"),y("退出{a}",{a:e})]})}function Le(e){document.querySelectorAll("[data-nav]").forEach(t=>t.classList.toggle("active",t.dataset.nav===e));for(const t of["main","analytics","settings"])document.getElementById(`view-${t}`).classList.toggle("hidden",t!==e)}function ta(){document.querySelector(".vista-view [data-close]")?.click(),a.view!=="main"&&(Le(a.view="main"),se(document.getElementById("view-main"),"view-enter")),document.querySelector(".view-scroll").scrollTop=0}function sa(){try{const e=JSON.parse(sessionStorage.back||"null");return delete sessionStorage.back,e}catch{return null}}async function Bt(e,t=""){if(e!==Be()){try{sessionStorage.back=JSON.stringify({view:a.view,page:a.setPage,step:t,top:document.querySelector(".view-scroll").scrollTop,look:{...document.body.dataset}})}catch{}await te("save_config",{config:{lang:e}}),as(e)}}async function It(){return!T(a.state)||!a.inTauri?!0:!!await L("request_screen_permission")}function Mt(e=0){document.querySelector('[data-nav="main"]').click(),a.opened=a.state.config.home_layout==="immerse",ae(),Ls({state:()=>a.state,dispatch:b,lang:Bt,setStartup:Et,requestScreenPermission:It,widget:async t=>{a.inTauri&&await L("toggle_widget",{open:t}),await b("desk_widget_config",{widget_open:t})}},e)}function aa(){const e=i=>document.getElementById(`cfg-${i}`),t=i=>{const c=e(i);if(!c)return;const f=Math.round(Number(c.value))||Number(c.min);return Number(c.value=String(Math.max(Number(c.min),Math.min(Number(c.max),f))))},s=["startup","sky","ui_sky","pet","checkin","game_kind","pre_due","auto_end_rest","post_game","game_cue","hourly_adapt","ml_assist","sound","dim_rest","motion","visual_trial","capture_games","auto_dim","dim_games","camera_auto","camera_tips","camera_scene","camera_apps","update_check"],n={};for(const i of s){if(i==="startup"&&T(a.state))continue;const c=e(i);c&&(n[i]=c.checked)}for(const i of["strategy","pom_remind","zone","backlight","widget_fullscreen"]){const c=e(i);c&&(n[i]=c.value)}for(const i of["max_break_s","effective_break_s","visual_percent","volume","dim_max","near_cm"]){const c=t(i);c!==void 0&&(n[i]=c)}e("fps")&&(n.fps=Number(e("fps").value));const o=t("adaptive_min");o!==void 0&&(n.adaptive_s=o*60,n.fixed_s=o*60);const r=t("return_prompt_min");return r!==void 0&&(n.return_prompt_s=r*60),n}async function Ve(){clearTimeout(a.stepTimer);const e=a.state?.config||{},t=Object.fromEntries(Object.entries(aa()).filter(([n,o])=>JSON.stringify(o)!==JSON.stringify(e[n])));if(!Object.keys(t).length)return;const s=await b("save_config",{config:t});V(s?.ok===!1?"没有保存成功，请再试一次":s?.state?.startup_error||"已自动保存")}function V(e){const t=document.getElementById("settings-save-msg");t.textContent=y(e),t.classList.add("on"),clearTimeout(a.noteTimer),a.noteTimer=setTimeout(()=>t.classList.remove("on"),1800)}const na=[["","摄像头照常"],["camera","在前台时关摄像头"],["camera_open","开着就关摄像头"]],Ke=[["remind","不提醒"],["watch","不检测"],["dim","不调亮度"]];async function Lt(e,t){const s=await b(e,t);return V(s?.ok===!1?"这个程序名用不了":"已自动保存"),St(a.state?.config),s?.ok!==!1}async function ia(e,t){return a.state?.config?.app_off?.[e]||await b("set_app_off",{app:e,off:[]}),Lt("set_app_kind",{app:e,kind:t})}const X=(e,t)=>Lt("set_app_off",{app:e,off:t});function Ue(e){if(T(a.state)){const s=String(e||"").trim();if(!s)return!1;const n=s.toLowerCase(),o=ge(a.state),i=Object.entries(o).find(([,c])=>c.toLowerCase()===n)?.[0]||n;return X(i,a.state?.config?.app_off?.[i]||[])}const t=e.toLowerCase().replace(/^[^.]+$/,"$&.exe");return X(t,a.state?.config?.app_off?.[t]||[])}function St(e){const t=e?.app_kinds||{},s=e?.app_off||{},n=T(a.state),o=ge(a.state),r=n?Ke.filter(([i])=>i==="remind"||i==="watch"):Ke;document.getElementById("off-list").innerHTML=N([...new Set([...Object.keys(t),...Object.keys(s)])].sort((i,c)=>n?Q(i,o).localeCompare(Q(c,o)):i.localeCompare(c)).map(i=>{const c=n?Q(i,o):i;return`
      <div class="form-row app-row" data-off-of="${_(i)}">
        <span class="kind-name">${Me(_(c))}</span>
        <span class="kind-set">
          <select data-kind-of="${_(i)}" aria-label="${_(c)} 的类型"><option value="">自动判断类型</option>${(a.state?.scene_choices||[]).map(f=>`<option value="${f}" ${f===t[i]?"selected":""}>${f}</option>`).join("")}</select>
          ${r.map(([f,d])=>`<button type="button" class="chip-toggle ${s[i]?.includes(f)?"on":""}" data-off-switch="${f}" aria-pressed="${!!s[i]?.includes(f)}">${d}</button>`).join("")}
          ${n?"":`<select data-off-eye="${_(i)}" aria-label="用这个应用时的摄像头">${na.map(([f,d])=>`<option value="${f}" ${(s[i]?.find(u=>u.startsWith("camera"))||"")===f?"selected":""}>${d}</option>`).join("")}</select>`}
          <button type="button" class="btn-ghost" data-off-drop="${_(i)}" aria-label="从名单里去掉 ${_(c)}">×</button>
        </span>
      </div>`}).join(""))}function Tt(e){const t=document.getElementById("dim-now");if(t&&e.dim){t.textContent=Qt(e.dim);const s=document.getElementById("dim-guess");s.textContent=Xt(e.dim),s.hidden=!s.textContent}}const Ee={reset_config:{label:"恢复默认设置",ask:"计时、提醒、声音、动画和氛围会回到默认值，开机启动不变。习惯记录、统计、待办、便签、主题、单独设置的应用和屏幕分析授权都会保留。",done:"已恢复默认设置"},reset_learning:{label:"重置习惯记录",ask:"软件学到的提醒偏好和活动偏好会清空，无法撤销。设置不变。",done:"已重置习惯记录"}};function ye(e){a.armed=e,document.querySelectorAll("[data-reset]").forEach(t=>{const s=t.dataset.reset===e;t.classList.toggle("is-danger",s),t.textContent=y(s?"确定，继续":Ee[t.dataset.reset].label)}),document.getElementById("reset-note").textContent=y(Ee[e]?.ask||"")}function oa(e,t){if(document.body.classList.contains("no-motion")||matchMedia("(prefers-reduced-motion: reduce)").matches||a.revealing||!document.startViewTransition)return t();a.revealing=!0;const{clientX:n,clientY:o}=e,r=Math.hypot(Math.max(n,innerWidth-n),Math.max(o,innerHeight-o)),i=document.startViewTransition(t);i.finished.finally(()=>a.revealing=!1),i.ready.then(()=>document.documentElement.animate({clipPath:[`circle(0 at ${n}px ${o}px)`,`circle(${r}px at ${n}px ${o}px)`]},{duration:620,easing:"cubic-bezier(.4,0,.2,1)",pseudoElement:"::view-transition-new(root)"})).catch(()=>{})}function U(e){if(!e||Ft(e.config))return;a.state=e;const t=!!e.live.rest;t&&a.resting===!1&&ta(),a.resting=t;const s=j(e.desk?.theme);document.body.classList.toggle("no-motion",e.config?.motion===!1),Vt(e.config?.fps),Tt(e),nt(e),ae(e),a.theme!==s&&(a.theme=s,Cs(document.getElementById("ambient"),s)),document.body.dataset.theme=String(s),document.getElementById("brand-badge").textContent=Ie[s].badge;const n=e.desk?.sound!==!1;if(it(n),document.getElementById("btn-sound-toggle").textContent=n?"🔊":"🔇",e.last_toast&&e.last_toast.id>a.lastToastId&&(a.lastToastId=e.last_toast.id,e.last_toast.sound&&e.config?.sound!==!1&&K(e.config,e.last_toast.sound)),a.inTauri){T(e)||Kt(e);const o=e.live.prompt?`p:${e.live.prompt.key}:${e.live.prompt.escalation}`:e.live.pending_return?`r:${e.live.pending_return.away_s}`:e.live.checkin?"c":!T(e)&&e.camera?.hold==="ask"?"a":!T(e)&&e.camera?.tip?`t:${e.camera.tip.id}`:"";o!==a.lastCueKey&&(a.lastCueKey=o,o&&ot({type:"cue"}),L("show_cue",{show:!!o}))}Rs(e),yt(e),a.view==="analytics"?wt(e):R(e)}async function da(){zt(),Nt(ds);const e=sa();e&&Object.assign(document.body.dataset,e.look),As(),e&&(Le(a.view=e.view),a.setPage=e.page),a.inTauri=await Ge(),Fe(),a.inTauri&&L("fit_main",{ratio:window.devicePixelRatio||1}),window.addEventListener("resize",()=>a.state&&R(a.state)),new ResizeObserver(ve).observe(document.getElementById("quick-note").closest(".desk-card")),document.addEventListener("visibilitychange",()=>{document.body.classList.toggle("asleep",document.hidden),document.hidden&&ft()}),Ht(()=>j(a.state?.desk?.theme)),await Rt(),Fe();const t=new URLSearchParams(window.location.search);let s=await Z();if(t.has("theme")){const i=await te("desk_set_theme",{theme:j(t.get("theme"))});i?.state&&(s=i.state)}if(U(s),a.inTauri){T(s)&&await xt(s),s?.desk?.widget_open&&L("toggle_widget",{open:!0});const{listen:i}=await Ye(async()=>{const{listen:c}=await import("./event-BpJs8Uy7.js");return{listen:c}},__vite__mapDeps([0,1]),import.meta.url);i("widget-visible",c=>a.state?.desk.widget_open!==c.payload&&b("desk_widget_config",{widget_open:c.payload}))}Ms(()=>a.state?.config?.update_check===!0);let n=t.get("view"),o=t.get("tour")??(s?.config?.toured===!1?0:"");if(e)o=e.step,e.view==="settings"&&s&&(a.apps=await st(),H(s)),document.querySelector(".view-scroll").scrollTop=e.top;else if(n){const i=document.querySelector(`[data-nav="${n}"]`);i&&i.click()}o!==""&&s&&Mt(Number(o)||0);const r=async()=>{const i=await Z();U(i),a.stopTicker&&a.tickerUsesWorker!==T(i)&&(a.stopTicker(),a.tickerUsesWorker=T(i),a.stopTicker=Se(r,1e3,a.tickerUsesWorker))};Wt(i=>{i.type==="changed"&&r(),!(i.type!=="calibrate"||document.querySelector(".tour"))&&(a.setPage="camera",document.querySelector('[data-nav="settings"]').click(),Dt({state:()=>a.state,dispatch:b},()=>H(a.state)))}),a.tickerUsesWorker=T(s),a.stopTicker=Se(r,1e3,a.tickerUsesWorker)}da();
