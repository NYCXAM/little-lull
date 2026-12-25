const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./event-BpJs8Uy7.js","./core-BUhCcD2K.js"])))=>i.map(i=>d[i]);
import{i as Re,g as M,_ as De,q as y,R as Et,r as le,u as We,j as B,h as D,v as It,e as O,x as Fe,t as L,L as Ve,y as $e,G as Ke,z as w,A as ve,W as ke,S as ie,B as Ge,P as Bt,C as Ue,s as Lt,o as Mt,w as St,a as Tt,f as G,p as Y,D as Ye,E as Ct,F as Je,b as jt,l as Pt,H as Qe,d as Xe,I as Ot,J as At,K as zt,M as we,N as Nt,O as Ht,Q as ge,m as N,k as qt,U as Rt,V as Dt,X as Ze,Y as K,Z as T,$ as Wt,a0 as Ft,a1 as Vt,a2 as S,a3 as Kt,c as Gt,a4 as Ie,a5 as Be,a6 as Ut,a7 as et,a8 as ae,a9 as tt,aa as Yt,n as Jt,ab as Qt}from"./audio-CIfM4Geq.js";import{a as U,M as fe,s as st,b as at,m as Xt,c as Zt,d as es,e as ts,r as ss,p as as,f as ns}from"./sortable-Ix3cftfz.js";const H=400,R=140,is=[255,253,245],Le=.6,ue=e=>(e/=255)<=.04045?e/12.92:((e+.055)/1.055)**2.4,Me=([e,t,s])=>.2126*ue(e)+.7152*ue(t)+.0722*ue(s),os=(e,t)=>{const s=Me(e),o=Me(t);return(Math.max(s,o)+.05)/(Math.min(s,o)+.05)},ds=e=>[0,1,2].map(t=>Math.round(e.reduce((s,o)=>s+o[t],0)/e.length*.45));function cs(e,t,s){for(let o=0;o<Le;o+=.03)if(e.filter(l=>os(is,l.map((d,p)=>d+(t[p]-d)*o))<s).length<=e.length*.06)return o;return Le}async function ls(e){const t=e.cloneNode(!0);t.setAttribute("xmlns","http://www.w3.org/2000/svg"),t.setAttribute("width",H),t.setAttribute("height",R),t.insertAdjacentHTML("afterbegin","<style>.beacon-flash{opacity:0}</style>");const s=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(t)],{type:"image/svg+xml"}));try{const o=new Image;o.src=s,await o.decode();const i=Object.assign(document.createElement("canvas"),{width:H,height:R}).getContext("2d",{willReadFrequently:!0});return i.drawImage(o,0,0,H,R),i.getImageData(0,0,H,R).data}finally{URL.revokeObjectURL(s)}}function rs(e,t,s){const o=document.createRange();o.selectNodeContents(e);const i=o.getBoundingClientRect(),l=t.getScreenCTM()?.inverse();if(!l||!i.width)return[];const d=(u,m)=>[(u*l.a+l.e)*H/800,(m*l.d+l.f)*R/280],[p,f]=d(i.left-3,i.top),[n,c]=d(i.right+3,i.bottom),r=[];for(let u=Math.max(0,Math.floor(f));u<=Math.min(R-1,c);u++)for(let m=Math.max(0,Math.floor(p));m<=Math.min(H-1,n);m++){const k=(u*H+m)*4;r.push([s[k],s[k+1],s[k+2]])}return r}function us(e,t){let s="",o=null,i=0;async function l(d=s){const p=++i,f=e.querySelector(".hero-svg");if(!(!f||!e.offsetWidth)){if(d!==s||!o){const n=await ls(f).catch(()=>null);if(p!==i||!n||!f.isConnected)return;[s,o]=[d,n]}for(const[n,c]of t){const r=rs(n,f,o);if(!r.length)continue;const u=ds(r);n.style.setProperty("--shade",`rgb(${u})`),n.style.setProperty("--veil",cs(r,u,c).toFixed(2))}}}return new ResizeObserver(()=>l()).observe(e),l}const ms=24*36e5,C={info:null,step:"",percent:0};function ps({info:e,step:t,percent:s}){const o=e.found;return t==="checking"?y("正在检查…"):t==="download"?s<100?y("正在下载 {n}%",{n:s}):y("正在安装，马上会重新打开"):t==="no-download"?y("下载没有完成，再试一次，或去下载页手动下载"):t==="no-verify"?y("下载的文件没有通过验证，没有安装。请去下载页看看"):t==="no-install"?y("Windows 没有让安装包运行。可以去下载页手动安装"):t==="silent"?y("没查到，可能连不上 GitHub。等会儿再试，或去下载页看看"):o?e.installed?y("有新版本 {v}。更新时会重启，设置和统计都会保留",{v:o}):y("有新版本 {v}。这份是自己编译的，请到下载页看看",{v:o}):y(t==="latest"?"已经是最新版本":"只问 GitHub 有没有新版本，不带使用数据")}const vs=(e,t)=>`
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
  </section>`,gs=()=>!!C.info;function oe(){const{info:e,step:t}=C,s=t==="checking"||t==="download",o=document.getElementById("btn-update");o.hidden=!e?.found,e?.found&&(o.textContent=y("更新到 {v}",{v:e.found}));const i=document.getElementById("update-card");if(!i||(i.hidden=!e,!e))return;document.getElementById("update-version").textContent=y("当前 {v}",{v:e.version}),document.getElementById("update-line").textContent=ps(C);const l={check:!e.found,install:e.found&&e.installed,page:t==="silent"||t.startsWith("no-")||e.found&&!e.installed};for(const d of i.querySelectorAll("[data-update]"))d.hidden=!l[d.dataset.update],d.disabled=s}const de=e=>(Object.assign(C,{step:e,percent:0}),oe());async function nt(e=!1){if(C.step==="checking"||C.step==="download")return;const t=C.step;de("checking");const s=await M("check_update");s&&(C.info.found=s.found),de(s?.ok?s.found?"":"latest":e?t:"silent")}async function fs(){de("download");const e=await M("install_update");de(`no-${e||"install"}`)}function hs(e){const t=e.target.closest("[data-update]")?.dataset.update;return t==="check"&&nt(),t==="install"&&fs(),t==="page"&&M("open_link",{url:`${Et}/releases/latest`}),!!t}async function bs(e){if(!await Re()||(C.info=await M("update_info"),!C.info))return;oe();const{listen:t}=await De(async()=>{const{listen:o}=await import("./event-BpJs8Uy7.js");return{listen:o}},__vite__mapDeps([0,1]),import.meta.url);t("update-progress",o=>{C.percent=o.payload,oe()});let s=0;setInterval(()=>{!e()||Date.now()<s||(s=Date.now()+ms,nt(!0))},6e4)}const te=(e,t,s)=>`<div class="tour-picks" role="group">${t.map(([o,i])=>`<button type="button" data-set="${e}" data-value="${o}" class="${String(o)===String(s)?"on":""}" aria-pressed="${String(o)===String(s)}">${i}</button>`).join("")}</div>`,F=(e,t)=>`<div class="tour-field"><span>${e}</span>${t}</div>`,V=(e,t,s,o="")=>`<label class="tour-tick"><input type="checkbox" data-tick="${e}" ${s?"checked":""} /><span>${t}${o?`<small>${o}</small>`:""}</span></label>`,A=[{title:"一分钟，调成你的样子",text:"它会估算你的眼睛有多累，挑一个不打断你的时候提醒休息。先选语言和喜欢的风景，之后都能在设置里改。",body:({desk:e})=>`
      <div class="tour-picks" role="group" aria-label="界面语言">${Ve.map(([t,s])=>`<button type="button" data-lang="${t}" translate="no" lang="${t}" class="${t===$e()?"on":""}">${s}</button>`).join("")}</div>
      <div class="tour-themes">${Ke.map(t=>`<button type="button" data-theme-id="${t.id}" class="${L(e.theme)===t.id?"on":""}" aria-pressed="${L(e.theme)===t.id}">
        <i style="background:linear-gradient(100deg, ${t.heroBg} 42%, ${t.swatch} 42% 72%, ${t.swatch2} 72%)"></i>${t.name}</button>`).join("")}</div>`},{at:"#hero-map",title:"多久休息一次",text:"大数字是离下次休息还有多久。看小字、画面偏亮、操作密集时走得快一些，轻松时走得慢一些。快到时间时，它等你停手、切换窗口或暂停视频才开口。",body:({config:e})=>F("平时多久提醒",te("adaptive_min",[20,25,30,45,60].map(t=>[t,`${t} 分`]),Math.round(e.adaptive_s/60)))+F("每次最多休息",te("max_break_s",[60,90,120,180].map(t=>[t,`${t} 秒`]),e.max_break_s))},{at:".scene-row",title:"要不要让它看画面",text:"打开后，它能分清你在写代码、看视频还是读长文，也算得更准。画面只在这台电脑上算出亮度、文字多少和变化，不保存截图，也不上传。不打开也能用，只按时间和键鼠估算。",body:({signals:e})=>te("capture",[["on","打开"],["off","先不用"]],e.capture_requested?"on":"off")},{title:"要不要加上摄像头",text:"这一步可选，不打开也能正常使用。打开后，休息提醒会更准，也能提醒你坐得太近。",body:It},{at:"#view-main .desk-top-split > .desk-card",title:"专心一段时间",text:"拖动圆环定时长，按开始就行。专注时默认不打扰你，结束时再建议休息。",body:({config:e})=>F("专注期间的休息提醒",te("pom_remind",[["smart","太累才提醒"],["always","照常"],["never","不提醒"]],e.pom_remind||"smart"))},{at:".desk-notes",title:"把要做的事放在旁边",text:"写下今天要做的一件事。做完打勾，如果眼睛也累了，它会顺便问你要不要歇一下。",body:()=>'<form class="tour-todo"><input class="field-input" maxlength="80" placeholder="今天要做的一件事" aria-label="今天要做的一件事" /><button class="btn-ghost">添加</button></form>'},{at:".widget-studio-card",title:"放一个摆件在桌面上",text:"它一直在桌面一角，点一下就能开始休息。选几样你想随时看到的，挂在它下面。",body:({desk:e})=>{const t=U(e);return`<div class="tour-picks" role="group">${["pomodoro","todo","load","today","hours","rest"].map(s=>`<button type="button" data-card="${s}" class="${t.includes(s)?"on":""}" aria-pressed="${t.includes(s)}">${fe[s].label}</button>`).join("")}</div>
        ${V("widget","现在就放到桌面上",e.widget_open)}`}},{title:"最后几个习惯",text:"",body:({config:e,sound_presets:t=[],zones:s=[],sky:o})=>F("提醒的声音",`<span class="tour-row"><select data-change="sound">${t.map(i=>`<option value="${i.code}" ${e.sound_preset===i.code?"selected":""}>${w(i.label)}</option>`).join("")}</select><button type="button" class="btn-ghost" data-listen>试听</button></span>`)+F("时区",`<select data-change="zone"><option value="">${o?.local.here?`自动（${o.local.here}）`:"自动"}</option>${s.map(i=>`<option value="${i.id}" ${e.zone===i.id?"selected":""}>${i.label}</option>`).join("")}</select>`)+`<div class="tour-ticks">${V("startup","开机时自动启动",e.startup,"安静地待在托盘里")}
        ${V("post_game","打完一局游戏后建议休息",e.post_game!==!1,"游戏进行中到了时间，也会在角落提醒")}
        ${V("pet","显示小动物",e.pet!==!1,"你坐久了它会打哈欠")}
        ${gs()?V("update_check","自动检查新版本",e.update_check,"每天问一次 GitHub，不带使用数据。装不装由你点"):""}</div>`},{title:"准备好了",text:"到时候，屏幕角落会出现这样一张卡片，不抢键盘，也不挡你打字：",body:({live:e})=>`<div class="tour-cue" inert>
        <small>现在正好有空</small><b>${w(e.choice?.name||"室内远眺")} · ${e.choice?.seconds||60} 秒</b>
        <span class="tour-row"><i class="btn-primary">开始休息</i><i class="btn-ghost">换一个</i><i class="btn-ghost">稍后</i></span></div>
      <ul class="tour-tips"><li>没点卡片，它会自己收起，2 分钟后再来，之后间隔越来越长。</li><li>已经歇过了？点「刚休息过」，时间重新算。</li><li>不想被打扰，点「免打扰」或「❚❚」。</li><li>认错了你在做的事，在「不对？」里改，下次就认得。</li></ul>`}];function ys(e,t=0){document.querySelector(".tour")?.remove();const s=document.createElement("div");s.className="tour",s.innerHTML='<div class="tour-shade"></div><div class="tour-ring"></div><div class="tour-card" role="dialog" aria-modal="true" tabindex="-1"></div>';const[o,i,l]=s.children;let d=Math.max(0,Math.min(A.length-1,t)),p=0;const f=()=>L(e.state().desk.theme);function n(){const{title:g,text:v,body:$}=A[d],_=d===A.length-1;l.innerHTML=O(`
      <h2>${g}</h2>${v?`<p>${v}</p>`:""}
      <div class="tour-body">${$(e.state())}</div>
      <footer><span class="tour-dots" aria-label="第 ${d+1} 步，共 ${A.length} 步">${A.map((h,x)=>`<i class="${x===d?"on":x<d?"past":""}"></i>`).join("")}</span>
        ${_?"":'<button type="button" class="link-btn" data-go="close">跳过</button>'}
        ${d?'<button type="button" class="btn-ghost" data-go="back">上一步</button>':""}
        <button type="button" class="btn-primary" data-go="${_?"close":"next"}">${_?"开始用":"下一步"}</button></footer>`),l.setAttribute("aria-label",l.querySelector("h2").textContent),c()}function c(){const v=(A[d].at&&document.querySelector(A[d].at))?.getBoundingClientRect(),$=innerWidth,_=innerHeight;s.classList.toggle("is-middle",!v?.width);const{offsetWidth:h,offsetHeight:x}=l;if(!v?.width){o.style.clipPath="none",l.style.translate=`${Math.round(($-h)/2)}px ${Math.round(Math.max(12,(_-x)/2))}px`;return}const[E,I,j,P]=[Math.max(4,v.left-6),Math.max(4,v.top-6),Math.min($-4,v.right+6),Math.min(_-4,v.bottom+6)];o.style.clipPath=`path(evenodd, "M0 0H${$}V${_}H0Z M${E+18} ${I}H${j-18}Q${j} ${I} ${j} ${I+18}V${P-18}Q${j} ${P} ${j-18} ${P}H${E+18}Q${E} ${P} ${E} ${P-18}V${I+18}Q${E} ${I} ${E+18} ${I}Z")`,Object.assign(i.style,{left:`${E}px`,top:`${I}px`,width:`${j-E}px`,height:`${P-I}px`});const Ee=(Z,ee)=>Math.round(Math.max(12,Math.min(ee-12,Z))),X={x:Ee((E+j-h)/2,$-h),y:Ee((I+P-x)/2,_-x)},kt=[[$-j-h,j+14,X.y],[E-h,E-h-14,X.y],[_-P-x,X.x,P+14],[I-x,X.x,I-x-14]],[wt,_t,xt]=kt.reduce((Z,ee)=>ee[0]>Z[0]?ee:Z);l.style.translate=wt>=20?`${Math.round(_t)}px ${Math.round(xt)}px`:`${$-h-12}px ${_-x-12}px`}function r(g){Fe(f(),g-d),d=g,document.querySelector(A[d].at||null)?.scrollIntoView({block:"center"}),l.classList.remove("is-in"),l.offsetWidth,l.classList.add("is-in"),n(),l.focus({preventScroll:!0})}function u(){clearInterval(p),s.remove(),removeEventListener("resize",c),document.removeEventListener("keydown",k,!0),e.dispatch("save_config",{config:{toured:!0}}),e.onClose?.()}const m=async(g,v)=>{B(f()),g==="capture"?v==="on"!=!!e.state().signals.capture_requested&&await e.dispatch("toggle_capture"):g==="adaptive_min"?await e.dispatch("save_config",{config:{adaptive_s:v*60,fixed_s:v*60}}):await e.dispatch("save_config",{config:{[g]:Number(v)||v}}),n()};s.addEventListener("click",async g=>{if(await le(g,e,n))return;const v=g.target.closest("button");if(!v)return;const $=v.dataset;if($.go==="close")return u();if($.go)return r(d+($.go==="next"?1:-1));if($.lang)return e.lang($.lang,d);if($.set)return m($.set,$.value);if($.themeId)return We(Number($.themeId)),await e.dispatch("desk_set_theme",{theme:Number($.themeId)}),n();if($.card){const _=U(e.state().desk);return B(f()),await e.dispatch("desk_widget_config",{widget_modules:_.includes($.card)?_.filter(h=>h!==$.card):[..._,$.card]}),n()}"listen"in $&&D(e.state().config,"start",{force:!0})}),s.addEventListener("toggle",c,!0),s.addEventListener("change",async g=>{const{change:v,tick:$}=g.target.dataset;v==="sound"?(await e.dispatch("desk_set_sound",{preset:g.target.value}),D(e.state().config,"start",{force:!0})):v==="zone"?await e.dispatch("save_config",{config:{zone:g.target.value}}):$==="widget"?await e.widget(g.target.checked):$&&await e.dispatch("save_config",{config:{[$]:g.target.checked}})}),s.addEventListener("submit",async g=>{g.preventDefault();const v=g.target.querySelector("input"),$=v.value.trim();if(!$)return v.focus();v.value="",B(f()),await e.dispatch("desk_task_add",{text:$}),r(d+1)});function k(g){if(g.key==="Escape")return g.stopPropagation(),u();if(g.key!=="Tab")return;const v=[...l.querySelectorAll("button, input, select")],$=g.shiftKey?v[0]:v.at(-1);(document.activeElement===$||!l.contains(document.activeElement)||g.shiftKey&&document.activeElement===l)&&(g.preventDefault(),(g.shiftKey?v.at(-1):v[0]).focus())}document.addEventListener("keydown",k,!0),addEventListener("resize",c),document.body.append(s),r(d),p=setInterval(c,500)}function $s(e,t,s){document.querySelector(".vista-view")?.remove();const o=document.createElement("div");o.tabIndex=-1;let i=0,l="";const d=document.activeElement;function p(){const r=e(),u=ve(r),m=[u.theme,u.scene.id,u.phase,u.held,u.picked,u.season,r.live.paused].join("|");if(m===l)return f();l=m,o.className=`vista-view ${ke[u.theme].tone==="dark"||u.phase==="night"?"is-dark":""} ${r.live.paused?"paused":""}`;const k=ie[u.theme],g=(v,$,_,h)=>`<button data-${v}="${$}" class="${h?"on":""}">${_}</button>`;o.innerHTML=O(`
      <button class="vista-close" data-close title="关闭（Esc）" aria-label="关闭">×</button>
      <div class="vista-frame">${Ge(u.theme,{progress:.4,resting:!1,paused:r.live.paused,task:r.live.coarse_task,...u}).replace("xMaxYMid slice","xMidYMid meet")}<div class="pet-host"></div></div>
      ${k.length>1?`<div class="vista-row">${g("scene","","跟着时间换",!u.picked)}${k.map(v=>g("scene",v.id,v.name,u.picked&&v.id===u.scene.id)).join("")}</div>`:""}
      <div class="vista-row">${g("phase","","此刻",!u.held)}${Bt.map(([v,$])=>g("phase",v,$,u.held===v)).join("")}</div>`),Ue(o.querySelector(".hero-svg")),f()}function f(){const r=e(),u=ve(r).theme;at(o.querySelector(".pet-host"),u,r.live,u===9&&r.config.pet!==!1)}function n(){clearInterval(i),o.remove(),document.removeEventListener("keydown",c),d?.focus(),s?.()}const c=r=>r.key==="Escape"&&n();o.addEventListener("click",async r=>{const u=r.target.closest(".pet-host");if(u)return st(u);const m=r.target.closest("button");if(m){if("close"in m.dataset)return n();await t("phase"in m.dataset?{vista_phase:m.dataset.phase}:{vista:m.dataset.scene}),p()}}),document.addEventListener("keydown",c),document.body.append(o),p(),o.focus(),i=setInterval(p,2e4)}const se='<svg viewBox="0 0 20 20"><path d="M2 18C1 7 8 1 19 1c0 11-6 18-17 17zM2 18L13 7" fill="currentColor" stroke="var(--bg)" stroke-width="1"/></svg>',ks=[{kind:"leaf",count:13,size:[10,22],time:[22,40],art:se},{kind:"sand",count:20,size:[2,5],time:[14,30],art:""},{kind:"star",count:34,size:[1.5,3.5],time:[4,10],art:""},{kind:"ember",count:16,size:[5,16],time:[18,34],art:""},{kind:"petal",count:16,size:[7,14],time:[20,38],art:se},{kind:"gold",count:24,size:[3,6],time:[16,32],art:""},{kind:"rain",count:30,size:[14,34],time:[1.6,3.2],art:""},{kind:"snow",count:30,size:[2.5,6],time:[16,34],art:""},{kind:"maple",count:12,size:[9,17],time:[20,36],art:se},{kind:"star",count:40,size:[1.2,3.2],time:[4,11],art:""},{kind:"leaf",count:12,size:[8,15],time:[22,40],art:se}];function ws(e,t){const s=ks[t],o=([i,l])=>i+Math.random()*(l-i);e.className=`ambient ambient-${s.kind}`,e.innerHTML='<b class="glow g1"></b><b class="glow g2"></b>'+Array.from({length:s.count},()=>{const i=o(s.time);return`<i style="left:${(Math.random()*100).toFixed(1)}%;top:${(Math.random()*100).toFixed(1)}%;--s:${o(s.size).toFixed(1)}px;--t:${i.toFixed(1)}s;--d:-${(Math.random()*i).toFixed(1)}s">${s.art}</i>`}).join("")}const _s=["编程编辑","阅读","视频","游戏","其他"],Se=e=>`${String(Math.floor(e/60)).padStart(2,"0")}:${String(Math.round(e)%60).padStart(2,"0")}`,it=[["smart","智能"],["always","照常"],["never","不提醒"]],xs={smart:"先不打扰，太累时才提醒",always:"到时间就提醒",never:"直到这轮结束"},ot={near:"小字阅读",glare:"画面偏亮",dynamic:"画面变化",interaction:"持续操作",cumulative:"连续用眼"};function J(e,t){e&&(e.classList.remove(t),e.offsetWidth,e.classList.add(t))}function dt(e){return{编程编辑:"</>",阅读:"Aa",视频:"▶",游戏:"◈",写代码:"</>",写文档:"¶",聊天:"…",填表格:"▦",读长文:"Aa",刷图文:"▣",看幻灯片:"▭",看视频:"▶",修图设计:"✎","用 AI":"✦"}[e]||"◎"}function Te(e){return e.includes("闭眼")||e.includes("眨眼")?"☾":e.includes("走动")||e.includes("肩颈")?"↗":"◎"}function Es(e,t,s,o){const i=(e||[]).map(u=>Array.isArray(u)?u[t]:null),l=120,d=26;if(!i.length||i.every(u=>u==null))return`<svg class="metric-spark" viewBox="0 0 ${l} ${d}" preserveAspectRatio="none"><line x1="0" y1="${d-5}" x2="${l}" y2="${d-5}" stroke="${s}" stroke-opacity="0.24" stroke-dasharray="3 3" stroke-width="1.2"/></svg>`;const p=i.map(u=>u==null?0:Math.max(0,Math.min(1.15,Number(u)))),f=p.length;if(t===0||o===3){const u=l/Math.max(1,f),m=p.map((k,g)=>{const v=Math.max(2,Math.min(d-2,k*(d-3)));return`<rect x="${(g*u).toFixed(1)}" y="${(d-v).toFixed(1)}" width="${Math.max(1.1,u-.8).toFixed(1)}" height="${v.toFixed(1)}" rx="0.8" fill="${s}" fill-opacity="${(.35+Math.min(.6,k*.6)).toFixed(2)}"/>`}).join("");return`<svg class="metric-spark" viewBox="0 0 ${l} ${d}" preserveAspectRatio="none">${m}</svg>`}const n=l/Math.max(1,f-1),r=p.map((u,m)=>`${(m*n).toFixed(1)},${(d-2-Math.min(1,u)*(d-6)).toFixed(1)}`).join(" ");return`<svg class="metric-spark" viewBox="0 0 ${l} ${d}" preserveAspectRatio="none">
    <polygon points="0,${d} ${r} ${l},${d}" fill="${s}" fill-opacity="0.16"/>
    <polyline points="${r}" fill="none" stroke="${s}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`}const a={view:"main",setPage:"remind",columns:"",allApps:!1,state:null,apps:[],opened:!1,breakSuggestBanner:!1,restedPopover:!1,focusPopover:!1,recapMode:"daily",tlScope:"round",selectedTlId:null,profileRange:7,profileMetric:"load",lastHeroKey:"",widgetPrevTheme:-1,lastToastId:0,lastCueKey:"",lastRestTick:-1,lastPomTick:-1,popTodo:-1,theme:-1,noteDirty:!1,noteSaveTimer:null,pomDial:null,armed:"",cleared:0,clearedTimer:null,noteFit:"",scaling:!1,chipSorter:null,inTauri:!1};async function b(e,t={}){const s=await Y(e,t);return s&&s.state?W(s.state):W(await G()),s}function Is(){const e=document.getElementById("app-root");e.innerHTML=O(`
    <div class="ambient" id="ambient" aria-hidden="true"></div>
    <header class="topbar" id="titlebar">
      <div class="brand">
        <div class="brand-badge" id="brand-badge">◎</div>
        <span translate="no">${Je()}</span>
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
                <div class="metric-box"><div class="metric-lbl">屏幕调暗</div><div class="metric-val" id="m-val-4">0%</div><div id="m-spark-4"></div></div>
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
                  <select id="pom-remind">${it.map(([t,s])=>`<option value="${t}">${s}</option>`).join("")}</select>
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
  `),a.pomDial=Xt(document.getElementById("pom-dial-container"),{onSetMinutes:t=>b("desk_pom_set",{minutes:t})}),Bs()}function Bs(){const e=document.getElementById("titlebar");e.addEventListener("mousedown",n=>{n.button!==0||n.target.closest("button")||a.inTauri&&M("win_start_drag")}),e.addEventListener("dblclick",n=>{n.target.closest("button")||a.inTauri&&M("win_toggle_maximize")}),document.getElementById("win-controls").addEventListener("click",n=>{const c=n.target.closest("[data-win]");if(!c||!a.inTauri)return;const r=c.dataset.win;r==="min"?M("win_minimize"):r==="max"?M("win_toggle_maximize"):r==="close"&&M("win_close")}),document.querySelector(".nav-center").addEventListener("click",async n=>{const c=n.target.closest("[data-nav]");if(!c)return;const r=["main","analytics","settings"];c.dataset.nav!==a.view&&Fe(L(a.state?.desk?.theme),r.indexOf(c.dataset.nav)-r.indexOf(a.view)),a.view=c.dataset.nav,a.state&&Q(),_e(a.view),J(document.getElementById(`view-${a.view}`),"view-enter"),a.columns="",a.view==="analytics"&&a.state&&vt(a.state),a.view!=="settings"&&be(!0),a.view==="settings"&&a.state&&(a.apps=await Ye(),q(a.state))}),document.getElementById("btn-launch-widget").addEventListener("click",Ce),document.getElementById("btn-update").addEventListener("click",()=>{a.setPage="general",document.querySelector('[data-nav="settings"]').click()}),document.getElementById("btn-sound-toggle").addEventListener("click",async()=>{const c=(await b("desk_sound_toggle"))?.sound??a.state?.desk?.sound??!0;Xe(c),c&&B(a.state?.desk?.theme||0)}),document.getElementById("hero-art").addEventListener("click",async n=>{!n.target.closest("[data-prop='tonearm']")||!a.state||(Nt(3,"tonearm"),await b("toggle_pause"))}),document.getElementById("btn-pause").addEventListener("click",()=>{Ht(L(a.state?.desk?.theme),!!a.state?.live.paused),b("toggle_pause")}),document.getElementById("hero-map").addEventListener("click",n=>{n.target.closest("button, .popover, .pet, [data-prop]")||me(a.opened)}),document.querySelector(".view-scroll").addEventListener("click",n=>{n.target.matches(".view-scroll, #view-main")&&me(!0)}),window.addEventListener("blur",()=>{clearTimeout(a.awayTimer),a.awayTimer=setTimeout(()=>!document.hasFocus()&&ct(),Ms)}),window.addEventListener("focus",()=>clearTimeout(a.awayTimer)),document.addEventListener("keydown",n=>{n.key==="Escape"&&!document.querySelector(".vista-view, .tour")&&!n.target.closest?.("input, textarea, select")&&me(!0)}),document.getElementById("cam-strip").addEventListener("click",n=>le(n,{state:()=>a.state,dispatch:b},()=>{})),document.getElementById("brief-start").addEventListener("click",()=>document.getElementById("btn-start-rest").click()),document.getElementById("hero-vista").addEventListener("click",()=>{a.state&&(ge(L(a.state.desk.theme)),$s(()=>a.state,n=>b("desk_widget_config",n),()=>ge(L(a.state.desk.theme),!1)))}),document.getElementById("hero-spots").addEventListener("click",n=>{const c=n.target.closest("[data-spot]");c&&b("desk_widget_config",{vista:c.dataset.spot})});for(const n of["hero-pet","rest-pet"])document.getElementById(n).addEventListener("click",c=>{st(c.currentTarget),B(L(a.state?.desk?.theme))});document.getElementById("scene-fix").addEventListener("change",async n=>{const c=n.target.value;n.target.value="",n.target.blur(),c&&await b("correct_scene",{label:c})}),document.getElementById("scene-pin").addEventListener("click",n=>{const{app:c,kind:r}=n.currentTarget.dataset;b("set_app_kind",{app:c,kind:r})}),document.getElementById("btn-focus").addEventListener("click",n=>{n.stopPropagation(),a.focusPopover=!a.focusPopover,a.restedPopover=!1,document.getElementById("focus-popover").classList.toggle("hidden",!a.focusPopover),document.getElementById("rested-popover").classList.add("hidden")}),document.getElementById("focus-popover").addEventListener("click",n=>{const c=n.target.closest("[data-focus-min]");c&&(a.focusPopover=!1,document.getElementById("focus-popover").classList.add("hidden"),B(a.state?.desk?.theme||0),b("set_focus",{minutes:Number(c.dataset.focusMin)}))}),document.getElementById("btn-toggle-capture").addEventListener("click",()=>b("toggle_capture")),document.getElementById("btn-toggle-charts").addEventListener("click",()=>{const n=a.state?.desk?.show_charts??!0;B(a.state?.desk?.theme||0),b("desk_widget_config",{show_charts:!n})}),document.getElementById("btn-replace-act").addEventListener("click",()=>{B(a.state?.desk?.theme||0),b("replace_activity")}),document.getElementById("btn-start-rest").addEventListener("click",()=>{D(a.state?.config,"start"),b("start_rest")}),document.getElementById("btn-mark-rested").addEventListener("click",n=>{n.stopPropagation(),a.restedPopover=!a.restedPopover,a.focusPopover=!1,document.getElementById("rested-popover").classList.toggle("hidden",!a.restedPopover),document.getElementById("focus-popover").classList.add("hidden")}),document.getElementById("rested-popover").addEventListener("click",n=>{const c=n.target.closest("[data-rested-s]");c&&(a.restedPopover=!1,document.getElementById("rested-popover").classList.add("hidden"),N(a.state?.desk?.theme||0,!0),b("mark_rested",{seconds:Number(c.dataset.restedS)}))}),document.addEventListener("click",()=>{a.focusPopover&&(a.focusPopover=!1,document.getElementById("focus-popover")?.classList.add("hidden")),a.restedPopover&&(a.restedPopover=!1,document.getElementById("rested-popover")?.classList.add("hidden"))}),document.getElementById("btn-pom-toggle").addEventListener("click",()=>{B(a.state?.desk?.theme||0),b("desk_pom_toggle")}),document.getElementById("btn-pom-reset").addEventListener("click",()=>{B(a.state?.desk?.theme||0),b("desk_pom_reset")}),document.getElementById("pom-presets").addEventListener("click",n=>{const c=Number(n.target.closest("[data-pom-min]")?.dataset.pomMin);!c||a.state?.desk?.running||(B(a.state?.desk?.theme||0),b("desk_pom_set",{minutes:c}))}),document.getElementById("pom-remind").addEventListener("change",n=>{b("save_config",{config:{pom_remind:n.target.value}})}),document.getElementById("todo-foot").addEventListener("click",async n=>{if(clearTimeout(a.clearedTimer),B(a.state?.desk?.theme||0),n.target.closest("[data-todo='clear']")){const c=await Y("desk_tasks_clear_done");a.cleared=c?.removed||0,a.clearedTimer=setTimeout(()=>{a.cleared=0,a.state&&ut(a.state)},8e3),W(c?.state||await G())}else n.target.closest("[data-todo='undo']")&&(a.cleared=0,await b("desk_tasks_undo_clear"))});const t=document.getElementById("todo-input"),s=()=>{const n=t.value.trim();n&&(t.value="",B(a.state?.desk?.theme||0),a.popTodo=(a.state?.desk?.tasks||[]).length,b("desk_task_add",{text:n}))};document.getElementById("btn-todo-add").addEventListener("click",s),t.addEventListener("keydown",n=>{n.key==="Enter"&&s()}),document.getElementById("view-main").addEventListener("click",Oe),document.getElementById("view-main").addEventListener("change",Pe),document.getElementById("view-analytics").addEventListener("click",Oe),document.getElementById("view-analytics").addEventListener("change",Pe),document.getElementById("todo-list").addEventListener("click",async n=>{const c=n.target.closest("[data-tidx]");if(!c)return;const r=Number(c.dataset.tidx);if(n.target.closest("[data-tact='toggle']")){const u=a.state?.desk?.tasks?.[r]?.done;N(a.state?.desk?.theme||0,!u),a.popTodo=r,(await b("desk_task_toggle",{index:r}))?.suggest_break&&(a.breakSuggestBanner=!0,he(a.state))}else n.target.closest("[data-tact='focus']")?(B(a.state?.desk?.theme||0),await b("desk_task_focus",{index:r})):n.target.closest("[data-tact='delete']")&&await b("desk_task_delete",{index:r})});const o=document.getElementById("quick-note");o.addEventListener("input",()=>{a.noteDirty=!0,re(),document.getElementById("note-status").textContent=y("保存中..."),clearTimeout(a.noteSaveTimer),a.noteSaveTimer=setTimeout(async()=>{await b("desk_note_save",{text:o.value}),a.noteDirty=!1;const n=document.getElementById("note-status");n&&(n.textContent=y("已保存"))},550)});const i=document.getElementById("widget-attach-chips"),l=document.getElementById("widget-preview-stage"),d=n=>{const c=l.getBoundingClientRect();return n.clientX>=c.left&&n.clientX<=c.right&&n.clientY>=c.top&&n.clientY<=c.bottom},p=n=>(B(a.state?.desk?.theme||0),b("desk_widget_config",{widget_modules:n}));i.addEventListener("click",n=>{const c=n.target.closest("[data-attach-chip]")?.dataset.attachChip;if(!c)return;const r=U(a.state.desk);p(r.includes(c)?r.filter(u=>u!==c):[...r,c])}),a.chipSorter=Zt(i,{item:"[data-attach-chip]",onMove:(n,c)=>l.classList.toggle("drop-active",d(c)),onDrop:(n,c)=>{l.classList.remove("drop-active");const r=n.dataset.attachChip,u=U(a.state.desk),m=[...i.children].map(g=>g.dataset.attachChip),k=m.filter(g=>u.includes(g)||g===r);c&&(u.includes(r)||m.indexOf(r)<u.length)?p(k):c&&d(c)?p([...u,r]):lt(a.state.desk)}});const f=document.getElementById("widget-scale");f.addEventListener("input",()=>{a.scaling=!0,rt(Number(f.value)/100),qt({type:"scale",value:Number(f.value)/100})}),f.addEventListener("change",async()=>{a.scaling=!1,await b("desk_widget_config",{scale:Number(f.value)/100})}),document.getElementById("btn-open-widget-desk").addEventListener("click",Ce),document.getElementById("rest-sanctuary").addEventListener("click",n=>{n.target.closest("[data-ract='complete']")?(N(a.state?.desk?.theme||0,!0),b("complete_rest")):n.target.closest("[data-ract='interrupt']")&&b("interrupt_rest")}),document.getElementById("inline-return-banner").addEventListener("click",n=>{n.target.closest("[data-ret='yes']")?(N(a.state?.desk?.theme||0,!0),b("confirm_return",{rested:!0})):n.target.closest("[data-ret='no']")&&b("confirm_return",{rested:!1})}),document.getElementById("inline-feeling-banner").addEventListener("click",n=>{n.target.closest("[data-feel='better']")?(N(a.state?.desk?.theme||0,!0),b("eye_feedback",{tired:!1})):n.target.closest("[data-feel='tired']")?b("eye_feedback",{tired:!0}):n.target.closest("[data-feel='skip']")&&b("eye_feedback",{tired:null})}),document.getElementById("inline-todo-break-banner").addEventListener("click",n=>{n.target.closest("[data-tb='start']")?(a.breakSuggestBanner=!1,D(a.state?.config,"start"),b("start_rest")):n.target.closest("[data-tb='dismiss']")&&(a.breakSuggestBanner=!1,he(a.state))})}async function Ce(){if(B(a.state?.desk?.theme||0),a.inTauri){const e=await M("toggle_widget");await b("desk_widget_config",{widget_open:!!e})}else{const e=a.state?.desk?.theme??0;window.open(`widget.html?theme=${e}`,"_blank","width=400,height=720")}}function Ls(e){const t=L(e.desk.theme),s=e.live,o=s.stamina,i=Math.max(0,Math.min(1,s.load/Math.max(1,s.target))),l=Math.round(i*20),d=ve(e);document.body.dataset.phase=d.hour,Gt(e,d);const p=`${t}|${d.scene.id}|${d.phase}|${d.season}|${s.paused}|${!!s.rest}|${t===3?s.coarse_task:""}|${l}`;document.getElementById("hero-map").classList.toggle("paused",s.paused),p!==a.lastHeroKey&&(a.lastHeroKey=p,document.getElementById("hero-art").innerHTML=O(Ge(t,{progress:i,paused:s.paused,resting:!!s.rest,task:s.coarse_task,...d})),Ue(document.getElementById("hero-art")),document.getElementById("hero-map").style.setProperty("--focus",d.scene.focus));const f=ie[t],n=document.getElementById("hero-spots");T(n,f.length<2?"":'<button class="spot-auto" data-spot="" title="跟着时间和季节自动换景">自动</button>'+f.map(v=>`<button data-spot="${v.id}" aria-label="换到${v.name}"><i></i><span>${v.name}</span></button>`).join(""));for(const v of n.children)v.classList.toggle("on",v.dataset.spot?v.dataset.spot===d.scene.id:!d.picked);at(document.getElementById("hero-pet"),t,s,e.config.pet!==!1,d.scene.id,d.phase),document.getElementById("hero-kicker").textContent=y(s.paused?"提醒已暂停":s.focus_left>0?`免打扰还剩 ${K(s.focus_left)}`:s.idle_paused?"你没有在操作，计时已暂停":e.desk.holding?"距离下次休息 · 番茄钟期间先不打扰":"距离下次休息"),document.getElementById("hero-digits").textContent=K(s.estimate),document.getElementById("hero-mode-tag").textContent=y(e.config.strategy==="fixed"?"固定时间提醒":"按用眼负荷计时");const c=e.desk.tasks||[],r=e.desk.active_task>=0?c[e.desk.active_task]:null,u=document.getElementById("hero-focus-task");r&&!r.done?(u.textContent=y("当前：{a}",{a:r.text}),u.classList.remove("hidden")):u.classList.add("hidden"),document.getElementById("btn-pause").textContent=s.paused?"▶":"❚❚",document.getElementById("btn-pause").classList.toggle("active",s.paused),document.getElementById("btn-focus").classList.toggle("active",s.focus_left>0),document.getElementById("hero-rail-fill").style.width=`${Math.min(100,Math.round(i*100))}%`;const m=Math.max(0,1-(o.cap_ratio??1)),k=document.getElementById("hero-rail-debt");m>.01?(k.style.width=`${Math.round(m*100)}%`,k.classList.remove("hidden")):k.classList.add("hidden"),document.getElementById("hero-elapsed").textContent=y(`已用 ${K(s.streak)}`),document.getElementById("hero-target").textContent=y(`目标 ${K(s.target)}`),a.legible??=us(document.getElementById("hero-map"),[...document.querySelectorAll("#hero-map .hero-line")].map(v=>[v,v.id==="hero-digits"?1.4:1.9]));const g=`${t}|${d.scene.id}|${d.phase}|${d.season}`;g!==a.lastPicture&&a.legible(a.lastPicture=g)}function Q(e=a.state){const t=e.config?.home_layout||"even";t!=="immerse"&&(a.opened=!1);const s=t==="immerse"&&a.opened?"wide":t;document.body.classList.toggle("immersed",s==="immerse"&&a.view==="main"),document.body.classList.toggle("can-immerse",t==="immerse"&&a.opened),document.getElementById("hero-map").title=t!=="immerse"?"":y(a.opened?"点一下画面，只看景色":"点一下画面，看全部");const o=document.getElementById("view-main");o.dataset.layout!==s&&(o.dataset.layout=s,z(e),re())}const Ms=1e4;function ct(){a.opened&&(a.opened=!1,Q())}function me(e){a.view!=="main"||a.state?.config?.home_layout!=="immerse"||a.opened!==e||(a.opened=!e,ge(L(a.state.desk.theme),!e),Q(),J(document.getElementById("view-main"),"view-enter"))}const Ss=[["immerse","沉浸","只有景色和时间；点画面展开，再点一下或离开 10 秒收回"],["view","赏景","整幅景色铺满上方，其他往下排"],["wide","宽景","景色占大半，信息仍在一屏里"],["even","均衡","景色和信息各占一半"],["info","信息","景色收成一条，多看数据和统计"]];function Ts(e){const t=L(e.desk.theme),s=e.live,o=e.signals,i=s.stamina,l=document.getElementById("rest-sanctuary"),d=document.getElementById("work-surface");if(s.rest){l.classList.remove("hidden"),d.classList.add("hidden"),l.classList.toggle("is-dimmed",!!s.rest.dim_rest);const h=s.rest.left;h>0&&h<=5&&h!==a.lastRestTick?(a.lastRestTick=h,Ze(t,h)):h>5&&(a.lastRestTick=-1);const x=document.getElementById("rest-pet"),E=e.config.pet!==!1;es(x,t,s,E),document.getElementById("rest-body").innerHTML=O(`
      ${E?"":`<div class="rest-orb"><span style="font-size:32px;">${Te(s.rest.activity)}</span></div>`}
      <div class="rest-clock">${K(h)}</div>
      <div style="font-size:19px;font-weight:700;">${w(s.rest.activity)}</div>
      <div style="max-width:420px;opacity:0.84;font-size:13.5px;">${w(s.rest.guide)}</div>
      <div style="font-size:12px;opacity:0.7;">
        ${s.rest.milestone?"休息够了，回来操作就会自动结束":`已休息 ${s.rest.elapsed} 秒，共 ${s.rest.target} 秒`}
      </div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn-primary" data-ract="complete">${s.rest.milestone?"结束休息":"提前结束"}</button>
        <button class="btn-ghost" data-ract="interrupt">中断</button>
      </div>`);return}l.classList.add("hidden"),d.classList.remove("hidden"),a.lastRestTick=-1,Ls(e),document.getElementById("scene-tile").textContent=dt(s.scene||s.coarse_task),document.getElementById("scene-title").textContent=y(o.scene?.title||s.coarse_task);const p=[o.scene?.evidence,o.scene?.detail].filter(Boolean);document.getElementById("scene-sub").textContent=y(p.join(" · ")||"根据当前应用和操作判断");const f=document.getElementById("scene-fix");f.classList.toggle("hidden",!o.scene?.can_correct),f.classList.toggle("is-asking",!!o.scene?.unsure),document.activeElement!==f&&T(f,`<option value="">${o.scene?.unsure?"在做什么？":"不对？"}</option>${(e.scene_choices||[]).map(h=>`<option value="${h}">${h}</option>`).join("")}`);const n=document.getElementById("scene-pin");n.classList.toggle("hidden",!o.scene?.pin),Object.assign(n.dataset,{app:o.scene?.pin||"",kind:o.scene?.title||""}),n.textContent=y(`这个应用一直算「${o.scene?.title}」`),document.getElementById("btn-toggle-capture").textContent=y(o.capture_requested?"正在分析屏幕":"开启屏幕分析");const c=e.desk.show_charts!==!1;document.getElementById("btn-toggle-charts").textContent=y(c?"收起曲线":"显示曲线"),document.getElementById("signals-grid").classList.toggle("hidden",!c);const r=document.getElementById("blind-note");if(r.classList.toggle("hidden",!o.paused),o.paused&&(r.textContent=y("没有在分析画面：{a}",{a:y(o.paused)}),document.getElementById("btn-toggle-capture").textContent=y("屏幕分析暂停中")),T(document.getElementById("cam-strip"),c?Wt(e.camera):""),c){const h=o.values||[null,null,null,null],x=I=>I==null?"—":`${Math.round(I*100)}%`;document.getElementById("m-val-0").textContent=y(s.level_label||"适中"),document.getElementById("m-val-1").textContent=x(h[1]),document.getElementById("m-val-2").textContent=x(h[2]),document.getElementById("m-val-3").textContent=x(h[3]),document.getElementById("m-val-4").textContent=y(Ft(e.dim));const E=Vt(t);for(let I=0;I<5;I++)T(document.getElementById(`m-spark-${I}`),Es(o.history,I,E[I],t))}document.getElementById("dom-pill").textContent=y(`主要来源：${ot[i.dominant_dim]||i.dominant_label||"连续用眼"}`),document.getElementById("stamina-note").textContent=y(i.overtime>0?`已超时 ${S(i.overtime)}`:`剩余精力 ${i.stamina_pct}%`);const u=Math.round((i.cap_ratio??1)*100),m=Math.max(0,Math.min(u,Math.round((i.remaining_ratio??0)*u))),k=document.getElementById("stamina-fill");k.style.width=`${m}%`,k.style.background=i.stamina_pct>55?"var(--accent)":i.stamina_pct>25?"#e09a40":"#d65d42";const g=document.getElementById("stamina-debt-zone");u<99?(g.style.width=`${100-u}%`,g.classList.remove("hidden")):g.classList.add("hidden"),Cs(t,(s.shares||[]).filter(h=>h.ratio>.005)),document.getElementById("reason-box").textContent=y(s.reason||"正在根据画面和操作估算。");const v=document.getElementById("debt-banner");i.debt_note&&!(s.reason||"").includes(i.debt_note)?(v.textContent=y(i.debt_note),v.classList.remove("hidden")):v.classList.add("hidden"),document.getElementById("stats-strip").innerHTML=O(`
    <span>今日用眼<b>${S(s.daily)}</b></span>
    <span>有效休息<b>${s.today_effective} 次</b></span>
    <span>上次休息<b>${s.last_break?S(s.last_break.seconds):"暂无"}</b></span>
  `);const $={today:S(s.daily),left:`${Math.max(0,Math.round(i.stamina_pct))}%`,rests:`${s.today_effective} 次`};for(const[h,x]of Object.entries($))document.getElementById(`brief-${h}`).textContent=y(x);T(document.getElementById("footer-ornament"),Yt(t));const _=s.choice||{name:"室内远眺",seconds:70};document.getElementById("proposal-icon").textContent=Te(_.name),document.getElementById("proposal-name").textContent=y(`${_.name} · ${_.seconds} 秒`),document.getElementById("brief-rest").textContent=y(`建议休息：${_.name} ${_.seconds} 秒`),he(e)}function Cs(e,t){const s=document.getElementById("load-strip"),o=new Set(t.map(i=>i.name));[...s.children].forEach(i=>o.has(i.dataset.name)||i.remove()),t.forEach((i,l)=>{let d=[...s.children].find(p=>p.dataset.name===i.name);d||(d=document.createElement("div"),d.dataset.name=i.name,s.insertBefore(d,s.children[l]||null)),d.style.flexGrow=i.ratio,d.style.background=Ie(e,i.name),d.title=y(`${Be(i.name)} ${Math.round(i.ratio*100)}%`)}),T(document.getElementById("load-legend"),t.map(i=>`<span><i style="background:${Ie(e,i.name)}"></i>${w(Be(i.name))} <b>${Math.round(i.ratio*100)}%</b></span>`).join(""))}function he(e){const t=e.live,s=document.getElementById("inline-return-banner");if(t.pending_return){const l=Math.max(1,Math.round(t.pending_return.away_s/60));T(s,`
      ${t.pending_return.seen?`<span>你离开了约 <b>${l} 分钟</b>，去放松眼睛了吗？</span>`:`<span>刚才约 <b>${l} 分钟</b> 没操作电脑，是去休息了吗？</span>`}
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-ret="yes" style="padding:5px 11px;font-size:12px;">刚休息过</button>
        <button class="btn-ghost" data-ret="no" style="padding:5px 10px;font-size:12px;">在看手机</button>
      </div>`),s.classList.remove("hidden")}else s.classList.add("hidden");const o=document.getElementById("inline-feeling-banner");t.feeling&&!t.rest?(T(o,`
      <span>休息完眼睛舒服些了吗？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-feel="better" style="padding:5px 11px;font-size:12px;">舒服多了</button>
        <button class="btn-ghost" data-feel="tired" style="padding:5px 10px;font-size:12px;">还是有点累</button>
        <button class="btn-ghost" data-feel="skip" style="padding:5px 8px;font-size:12px;">跳过</button>
      </div>`),o.classList.remove("hidden")):o.classList.add("hidden");const i=document.getElementById("inline-todo-break-banner");a.breakSuggestBanner&&!t.rest?(T(i,`
      <span>刚完成一项待办，要不要顺便休息 ${t.choice?.seconds||70} 秒？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-tb="start" style="padding:5px 11px;font-size:12px;">开始休息</button>
        <button class="btn-ghost" data-tb="dismiss" style="padding:5px 10px;font-size:12px;">先不用</button>
      </div>`),i.classList.remove("hidden")):i.classList.add("hidden")}function lt(e){if(a.chipSorter?.active)return;const t=U(e),s=[...t,...Object.keys(fe).filter(l=>!t.includes(l))],o=document.getElementById("widget-attach-chips"),i=s.map(l=>`<button class="chip-toggle ${t.includes(l)?"on":""}" data-attach-chip="${l}">${t.includes(l)?"✓":"+"} ${fe[l].label}</button>`).join("");T(o,i)}function rt(e){const t=Math.round(e*100);document.getElementById("widget-scale").value=t,document.getElementById("widget-scale-val").textContent=`${t}%`}function re(){const e=document.getElementById("quick-note"),t=document.getElementById("todo-list");if(!t.offsetParent)return;const s=getComputedStyle(e.closest(".notes"));if(s.display==="flex"&&s.flexDirection==="row"||matchMedia("(max-width: 1019px)").matches){e.style.maxHeight=a.noteFit="";return}const i=e.closest(".desk-card"),l=[e.value,t.innerHTML,i.clientWidth,i.clientHeight].join("|");if(l===a.noteFit)return;a.noteFit=l,e.style.maxHeight="68px";const d=t.offsetHeight+e.offsetHeight,p=[...t.children],f=p.length?p.at(-1).offsetTop+p.at(-1).offsetHeight-p[0].offsetTop:0;e.style.maxHeight=`${Math.round(Math.max(68,d*.45,d-Math.max(90,f+6)))}px`}function ut(e){const t=e.desk,s=L(t.theme);document.getElementById("desk-rounds").textContent=y(`今日 ${t.rounds||0} 轮`),a.pomDial&&a.pomDial.update({theme:s,minutes:t.minutes,left:t.left,running:t.running}),t.running&&t.left>0&&t.left<=5&&t.left!==a.lastPomTick?(a.lastPomTick=t.left,Ze(s,t.left)):(!t.running||t.left>5)&&(a.lastPomTick=-1);const o=!t.running&&t.left>=t.minutes*60;document.getElementById("btn-pom-toggle").textContent=y(t.running?"暂停":o?"开始":"继续"),document.querySelectorAll("[data-pom-min]").forEach(u=>{u.classList.toggle("on",Number(u.dataset.pomMin)===t.minutes),u.disabled=t.running});const i=document.getElementById("pom-remind"),l=e.config.pom_remind||"smart";document.activeElement!==i&&(i.value=l),document.getElementById("pom-remind-help").textContent=y(xs[l]);const d=t.tasks||[],p=d.filter(u=>u.done).length;document.getElementById("todo-count").textContent=`${p} / ${d.length}`;const f=d.length?d.map((u,m)=>`
      <div class="todo-item ${a.popTodo===m?"pop":""} ${u.done?"is-done":""} ${t.active_task===m&&!u.done?"is-focus":""}" data-tidx="${m}">
        <button class="todo-check" data-tact="toggle">${u.done?"✓":""}</button>
        <span class="todo-text">${we(w(u.text))}</span>
        ${u.done?"":`<button class="todo-act" data-tact="focus" title="设为当前专注事项">${t.active_task===m?"★":"☆"}</button>`}
        <button class="todo-act" data-tact="delete" title="删除">×</button>
      </div>`).join(""):'<div class="scene-sub" style="text-align:center;padding:14px 4px;">暂无待办</div>';T(document.getElementById("todo-list"),f),T(document.getElementById("todo-foot"),a.cleared?`<span>已清除 ${a.cleared} 条</span><button class="link-btn" data-todo="undo">撤销</button>`:p?`<button class="link-btn" data-todo="clear">清除已完成（${p}）</button>`:""),a.popTodo=-1;const n=document.getElementById("quick-note");!a.noteDirty&&document.activeElement!==n&&n.value!==(t.note||"")&&(n.value=t.note||""),re(),lt(t),a.scaling||rt(t.scale??1);const c=document.getElementById("widget-preview-stage"),r=ts(e.live);a.widgetPrevTheme!==s||!c.firstElementChild?(a.widgetPrevTheme=s,c.innerHTML=O(`<div class="w-art">${ss(s,r)}<div class="pet-host"></div></div>`)):as(c.querySelector(".sculpt-svg"),s,r),ns(c.querySelector(".pet-host"),s,e.live,e.config.pet!==!1)}const ce=(e,t,s)=>`<div class="seg-picker">${t.map(([o,i])=>`<button data-${e}="${o}" class="${o===s?"active":""}">${i}</button>`).join("")}</div>`;function mt(e){const t=e.analytics,s=(a.recapMode==="daily"?t.recap_daily:t.recap_weekly)||[];return`
    <div class="desk-head"><h3>用眼小结</h3>${ce("recap",[["daily","今日"],["weekly","本周"]],a.recapMode)}</div>
    <ul class="recap-list" data-keep-scroll>
      ${s.length?s.map(o=>`<li>${w(o)}</li>`).join(""):"<li>记录积累后会在这里总结你的用眼变化。</li>"}
    </ul>`}const je={load:{name:"用眼量",help:"额外负担：看小字、画面偏亮、操作密集等让眼睛更累，折算成时间叠在上面。"},intensity:{name:"费眼程度",help:"柱子越高越费眼。1.4 倍表示用 1 分钟，相当于平常看 1.4 分钟。"},accept:{name:"休息意愿",help:"这个时段提醒你时，你愿意去休息的比例。"}};function js(e,t,s){const o=(p,f)=>Number(p?.[f])||0;if(t!=="load"){const p=t==="accept"?e.accept_rate:e.intensity,f=t==="accept"?1:Math.max(1.5,...(p||[]).map(n=>Number(n)||0));return{top:t==="accept"?"100%":`${f.toFixed(1)} 倍`,cols:Array.from({length:24},(n,c)=>{const r=p?.[c];return r==null?{parts:[],tip:"记录还不够"}:t==="accept"?{parts:[r],tip:`${Math.round(r*100)}% 愿意休息`}:{parts:[(r-1)/(f-1)],tip:`费眼程度 ${r.toFixed(2)} 倍`}})}}const i=e.avg_hours||s||[],l=Array.from({length:24},(p,f)=>{const n=o(e.avg_use_s,f);return n?{use:n,extra:o(e.avg_extra_s,f)}:{use:o(i,f),extra:0,old:!0}}),d=Math.max(900,Math.ceil(Math.max(...l.map(p=>p.use+p.extra))/900)*900);return{top:tt(d),cols:l.map(p=>{if(!p.use)return{parts:[],tip:"没有记录"};const f=p.old?`总负荷 ${S(p.use)}`:`用眼 ${S(p.use)} · 额外负担 +${S(p.extra)}`;return{parts:[p.use/d,p.extra/d],tip:f}})}}function Ps(e){const t=e.analytics,s=(a.profileRange===30?t.peak_30:t.peak_7)||t.peak_7||{},o=a.profileMetric,i=je[o],[l,d]=et(e.desk.theme),{cols:p,top:f}=js(s,o,t.today_hours),n=new Set(s.peaks||[]),c=m=>String(m).padStart(2,"0"),r=p.map(({parts:m,tip:k},g)=>{const v=m.map(($,_)=>$>.004?`<i style="height:${Math.max(1.5,$*100).toFixed(1)}%;background:${_?d:l}"></i>`:"").reverse().join("");return`<div class="bar24-col ${n.has(g)?"peak":""}" data-tip="${c(g)}:00–${c(g+1)}:00 · ${k}" style="--i:${g}">
        <div class="bar24-plot"><div class="bar24-fill">${v}</div></div>
        <span class="bar24-lbl">${g%4===0||n.has(g)?c(g):""}</span>
      </div>`}).join(""),u=o==="load"?`<span><i style="background:${l}"></i>用眼时长</span><span><i style="background:${d}"></i>额外负担</span>`:"";return`
    <div class="desk-head"><h3>分时用眼统计</h3>${ce("prange",[[7,"近 7 天"],[30,"近 30 天"]],a.profileRange)}</div>
    <div class="hours-sub">
      <span class="scene-sub">最费眼的时段：<b>${w(s.peak_text||"统计中")}</b></span>
      ${ce("pmetric",Object.entries(je).map(([m,k])=>[m,k.name]),o)}
    </div>
    <div class="bar24" data-top="${f}">${r}</div>
    <div class="load-legend hours-legend">${u}<span class="scene-sub">${o==="load"?"每小时平均。":""}${i.help}</span></div>`}function Os(e={}){const t=["near","glare","dynamic","interaction"].filter(s=>e[s]>=5).sort((s,o)=>e[o]-e[s]).map(s=>`${ot[s]} +${S(e[s])}`);return t.length?`额外负担：${t.join("，")}`:"没有明显的额外负担"}function As(e){const t=e.analytics,s=L(e.desk.theme),o=(a.tlScope==="round"?t.timeline_round:t.timeline_today)||[];o.length&&!o.some(m=>m.id===a.selectedTlId)&&(a.selectedTlId=o[0].id);const i=o.find(m=>m.id===a.selectedTlId)||null,l=o.filter(m=>m.kind==="segment"),d=Math.max(60,...l.map(m=>m.duration_s||0)),p=m=>m.scene||m.task,f={};for(const m of l)f[p(m)]=(f[p(m)]||0)+(m.duration_s||0);const n=Object.entries(f).filter(([,m])=>m>0).sort((m,k)=>k[1]-m[1]),c=e.scene_choices||_s,r=n.length?`<div class="task-mix">${n.map(([m,k])=>`<div style="flex-grow:${k};background:${ae(s,m)}" title="${m} ${S(k)}"></div>`).join("")}</div>
       <div class="load-legend task-legend">${n.map(([m,k])=>`<span><i style="background:${ae(s,m)}"></i>${m} <b>${S(k)}</b></span>`).join("")}</div>`:"",u=o.map(m=>{const k=m.id===a.selectedTlId?"active":"";if(m.kind==="segment"){const v=Math.max(8,Math.round((m.duration_s||0)/d*100));return`<div class="tl-row ${k}" data-tlid="${m.id}">
          <span class="tl-time">${w(m.start_label)}</span>
          <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${v}%;background:${ae(s,p(m))}"></div></div>
          <span><b>${w(p(m))}</b> ${m.user_label?"✓":""}</span>
          <span class="tl-time">${S(m.duration_s)}</span>
        </div>`}const g=["rest","natural_rest"].includes(m.event_type);return`<div class="tl-row ${k}" data-tlid="${m.id}">
        <span class="tl-time">${w(m.time_label)}</span>
        <span class="tl-event">${g?"☾ 休息":"◌ 提醒"}</span>
        <span>${w(m.title)}</span>
        <span class="tl-time">${m.duration_s?S(m.duration_s):""}</span>
      </div>`}).join("");return`
    <div class="desk-head"><h3>使用时间线</h3>${ce("tlscope",[["round","本轮"],["today","今日"]],a.tlScope)}</div>
    ${r}
    <div class="tl-list" data-keep-scroll>
      ${u||'<div class="scene-sub" style="padding:14px;text-align:center;">切到其他应用工作后，这里会按时间列出每一段。</div>'}
    </div>
          ${i?`<div class="tl-detail">
                  ${i.kind==="segment"?`<div><b>${w(i.start_label)} · ${w(p(i))}</b>（${S(i.duration_s)}）</div>
                         <div style="margin-top:4px;color:var(--muted);">
                           ${Os(i.load_delta)}
                         </div>
                         ${(i.notes||[]).length?`<div style="margin-top:4px;">${i.notes.map(m=>`<div>• ${w(m)}</div>`).join("")}</div>`:""}
                         <div class="tl-fb-row">
                           <button class="btn-ghost" data-annotate="${i.id}" data-alabel="correct" style="padding:4px 9px;font-size:12px;">识别准确</button>
                           <select class="field-input" data-annotate-pick="${i.id}" style="padding:3px 6px;font-size:12px;">
                             <option value="">改为…</option>${c.filter(m=>m!==p(i)).map(m=>`<option value="${m}">${m}</option>`).join("")}</select>
                         </div>`:`<div><b>${w(i.time_label)} · ${w(i.title)}</b></div>
                         <div style="margin-top:4px;color:var(--muted);">${w(i.detail||"")}</div>`}
                </div>`:""}`}function zs(e){const t=(e.analytics.timing_rows||[]).map(s=>{const o=Math.round((s.posterior??0)*100);return`<div class="accept-row"><span>${w(s.label)}</span>
        <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${o}%;background:var(--accent)"></div></div>
        <b>${o}%</b><span class="tl-time">${s.resolved||0} 次</span></div>`}).join("");return`${mt(e)}
    <div class="desk-head" style="margin-top:18px;"><h3>什么时候提醒，你更愿意休息</h3></div>
    <div class="accept-rows">${t||'<span class="scene-sub">有提醒记录后显示。</span>'}</div>`}const Ns={recap:mt,habits:zs,hours:Ps,timeline:As,scenes:Ds,check:Ws,timing:qs,learn:Rs,apps:e=>Ut(e,et(e.desk.theme),a.allApps)};function z(e){a.view!=="settings"&&document.querySelectorAll(`#view-${a.view} [data-insight]`).forEach(t=>{(a.view==="analytics"||t.offsetParent!==null)&&T(t,Ns[t.dataset.insight](e))})}async function Pe(e){const t=e.target.closest("[data-annotate-pick]");if(!t?.value)return;const s=t.value;t.blur(),N(L(a.state?.desk?.theme),!0),await b("annotate_timeline",{entry_id:Number(t.dataset.annotatePick),label:s})}async function Oe(e){const t=o=>e.target.closest(`[data-${o}]`)?.dataset[o],s={recap:"recapMode",tlscope:"tlScope",pmetric:"profileMetric"};for(const[o,i]of Object.entries(s)){const l=t(o);if(l)return a[i]=l,z(a.state),be(o==="pmetric")}if(t("prange"))a.profileRange=Number(t("prange")),z(a.state),be(!0);else if(t("annotate")){const o=e.target.closest("[data-annotate]");N(a.state?.desk?.theme||0,!0),await b("annotate_timeline",{entry_id:Number(o.dataset.annotate),label:o.dataset.alabel})}else t("tlid")?(a.selectedTlId=Number(t("tlid")),z(a.state)):t("apps")==="open"?(a.setPage="camera",document.querySelector('[data-nav="settings"]').click()):t("apps")?(a.allApps=t("apps")==="all",z(a.state)):t("cam")&&await le(e,{dispatch:b},()=>{})}function be(e){e&&document.querySelectorAll(".bar24").forEach(t=>J(t,"grow"))}const Ae=(e,t,s)=>`已有 ${e?.samples||0} ${s}${(e?.samples||0)<(e?.min_samples||t)?`，到 ${e?.min_samples||t} 次后启用`:""}`,pt=["scenes","check","timing","learn"];function vt(e){const t=document.getElementById("view-analytics"),s=f=>`<section class="desk-card" data-insight="${f}"></section>`;t.querySelector(".analytics-grid")||(t.innerHTML=`<div class="analytics-grid">
      <div class="analytics-col">${["recap","timeline","apps"].map(s).join("")}</div>
      <div class="analytics-col">${["hours",...pt].map(s).join("")}</div>
    </div>`),z(e);const{timing_rows:o=[],scenes:i={},checkin:l}=e.analytics,{rows:d=[]}=e.camera?.apps||{},p=[t.clientWidth,e.config.camera,d.length>1&&Math.min(d.length,6),l?.count>0,o.length,Object.keys(i).length>>2].join();p!==a.columns&&(a.columns=p,Hs(t))}function Hs(e){const t=[...e.querySelectorAll(".analytics-col")],s=pt.map(c=>e.querySelector(`[data-insight="${c}"]`)),o=t[0].offsetLeft===t[1].offsetLeft,i=c=>c.offsetHeight&&c.offsetHeight+14,[l,d]=t.map(c=>[...c.children].filter(r=>!s.includes(r)).reduce((r,u)=>r+i(u),0)),p=c=>Math.abs(l-d+s.reduce((r,u,m)=>r+(c&1<<m?i(u):-i(u)),0)),f=[...Array(2**s.length).keys()],n=o?0:f.reduce((c,r)=>p(r)<p(c)?r:c);s.forEach((c,r)=>t[n&1<<r?0:1].append(c))}function qs(e){return`
    <div class="desk-head">
      <h3>什么时候提醒，你更愿意休息</h3>
      <small>以后会优先选这些时候</small>
    </div>
    <table class="data-table">
      <thead><tr><th>时机</th><th>愿意休息</th><th>提醒过</th><th>最早什么时候提醒</th></tr></thead>
      <tbody>
        ${(e.analytics.timing_rows||[]).map(s=>`<tr>
              <td>${w(s.label)}</td>
              <td><b>${Math.round((s.posterior??0)*100)}%</b></td>
              <td>${s.resolved||0} 次</td>
              <td>${s.trigger==="threshold"||s.pre_due_gate>1?"到时间再提醒":`负荷到 ${Math.round((s.pre_due_gate??.85)*100)}%`}</td>
            </tr>`).join("")}
      </tbody>
    </table>`}function Rs(e){const t=e.analytics.ml||{};return`
    <div class="desk-head">
      <h3>软件学到了什么</h3>
      <small>${w(t.mode||"只学习，不改变提醒")}</small>
    </div>
    <div class="ml-card-item">
      <b>你会不会接受提醒</b> · ${Ae(t.accept,20,"次回应")}
      <div class="scene-sub">${t.accept?.accuracy!=null?`猜对了 ${Math.round(t.accept.accuracy*100)}%`:"记录够了才会开始判断"}</div>
    </div>
    <div class="ml-card-item">
      <b>你适合多久休息一次</b> · ${Ae(t.threshold,15,"次休息")}
      <div class="scene-sub">建议间隔为你设定时间的 ${Math.round((t.last_threshold_mult??1)*100)}%</div>
    </div>
    <div class="ml-card-item">
      <b>你在做什么</b> · 你确认或改过 ${t.task?.samples||0} 段
      <div class="scene-sub">认错时，在使用时间线里点那一段就能改</div>
    </div>`}function Ds(e){const t=L(e.desk.theme),s=Object.entries(e.analytics.scenes||{}).map(([i,l])=>[i,Object.values(l).reduce((d,p)=>d+p,0)]).filter(([,i])=>i>=30).sort((i,l)=>l[1]-i[1]),o=s[0]?.[1]||1;return`<div class="desk-head"><h3>今天的时间花在哪</h3><small>按天保存，只存时长</small></div>
    ${s.length?`<div class="scene-time">${s.map(([i,l])=>`<span>${dt(i)} ${w(i)}</span><div class="tl-bar-track"><div class="tl-bar-fill" style="width:${Math.max(3,l/o*100).toFixed(0)}%;background:${ae(t,i)}"></div></div><b>${tt(l)}</b>`).join("")}</div>`:'<div class="scene-sub">用上几分钟后，这里会列出每种场景的时长。</div>'}`}function Ws(e){const t=e.analytics.checkin;if(!t)return"";const s=Math.max(1,...t.table.flat()),o=["不累","有点累","很累"];return`<div class="desk-head"><h3>负荷估得准不准</h3><small>偶尔问一句「眼睛累吗」来核对</small></div>
    <div class="scene-sub">${t.ready?`估算和你的感受对得上 <b>${Math.round((t.match??0)*100)}%</b>，只看时长是 ${Math.round((t.time_match??0)*100)}%。${(t.match??0)>(t.time_match??0)+.03?"看画面和操作确实更准。":"目前还没比只看时长更准。"}${Math.abs(t.gain-1)>=.05?`画面的影响已按你调到 ${Math.round(t.gain*100)}%。`:""}`:`已回答 ${t.count} 次，满 ${t.need} 次后告诉你准不准。`}</div>
    ${t.count?`<div class="check-grid"><span></span>${o.map(l=>`<span>${l}</span>`).join("")}${["估算：轻","估算：中","估算：重"].map((l,d)=>`<span>${l}</span>${t.table[d].map((p,f)=>`<span class="cell ${d===f?"hit":""}" style="--v:${Math.round(p/s*46)}">${p||"·"}</span>`).join("")}`).join("")}</div><div class="scene-sub" style="margin-top:6px;">落在框里的越多，说明估得越准。</div>`:""}`}const gt=[["remind","提醒与休息","M12 7v5l3.500 2M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 0 0 0-17"],["look","外观","M4 5.500h16v13H4zM4 16l4.500-5 3.500 4 2.500-2.500L20 17M15.500 9.200h.01"],["screen","屏幕","M3.500 5h17v11.500h-17zM9 20h6M12 16.500V20"],["camera","摄像头","M3.500 7h11.500v10H3.500zM15 11l5.500-3v8L15 13"],["apps","应用","M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM16.500 13.500v6M13.500 16.500h6"],["general","通用","M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"]];function Fs(e){a.setPage=gt.some(([t])=>t===e)?e:"remind",document.querySelectorAll("[data-set-page]").forEach(t=>t.setAttribute("aria-selected",t.dataset.setPage===a.setPage)),document.querySelectorAll(".set-page").forEach(t=>t.classList.toggle("hidden",t.id!==`set-${a.setPage}`))}const ze=()=>document.querySelectorAll("[data-needs]").forEach(e=>e.inert=!document.getElementById(`cfg-${e.dataset.needs}`).checked);function q(e){const t=document.getElementById("view-settings"),s=e.config||{},o=e.sound_presets||[],i=L(e.desk?.theme),l=(n,c,r,u,m,k,g="",v="")=>`
    <div class="form-row">
      ${v?`<div><div>${c}</div><div class="scene-sub">${v}</div></div>`:`<span>${c}</span>`}
      <div class="stepper">
        <button type="button" class="step-btn" data-step="${n}" data-delta="${-k}">−</button>
        <input type="number" id="cfg-${n}" value="${r}" min="${u}" max="${m}" step="${k}" />
        <button type="button" class="step-btn" data-step="${n}" data-delta="${k}">+</button>
        ${g?`<span class="scene-sub" style="min-width:22px;">${g}</span>`:""}
      </div>
    </div>`,d=(n,c,r,u="")=>`
    <div class="form-row">
      <div><div>${c}</div>${u?`<div class="scene-sub">${u}</div>`:""}</div>
      <input type="checkbox" id="cfg-${n}" ${r?"checked":""} />
    </div>`,p=(n,c)=>`<div class="set-page ${a.setPage===n?"":"hidden"}" id="set-${n}" role="tabpanel" aria-labelledby="set-tab-${n}">${c}</div>`;t.innerHTML=O(`
    <aside class="set-side">
      <div class="set-nav" role="tablist" aria-label="设置分类">
        ${gt.map(([n,c,r])=>`<button type="button" role="tab" id="set-tab-${n}" aria-controls="set-${n}" aria-selected="${a.setPage===n}" data-set-page="${n}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${r}"/></svg><span>${c}</span></button>`).join("")}
      </div>
      <div class="set-extra">
        <div class="seg-picker" role="group" aria-label="界面语言">${Ve.map(([n,c])=>`<button type="button" data-lang-pick="${n}" class="${n===$e()?"active":""}" translate="no" lang="${n}">${c}</button>`).join("")}</div>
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
          ${l("adaptive_min","连续用眼多久提醒",Math.round((s[s.strategy==="fixed"?"fixed_s":"adaptive_s"]||1800)/60),10,90,5,"分","按用眼负荷调整时，轻松的话最多晚六分之一，费眼的话最多早三分之一")}
          ${l("max_break_s","每次最多休息",s.max_break_s??120,45,300,15,"秒","当天用眼越久，建议的休息越长，但不超过这里")}
          ${l("effective_break_s","休息多久才算数",s.effective_break_s??60,20,180,10,"秒")}
          ${l("return_prompt_min","离开多久后，回来时询问是否休息过",Math.round((s.return_prompt_s||300)/60),2,20,1,"分")}
          <div class="form-row">
            <div><div>番茄钟期间的休息提醒</div><div class="scene-sub">智能：先不打扰，负荷超过平时两倍才提醒；番茄钟结束时会建议休息</div></div>
            <select id="cfg-pom_remind">
              ${it.map(([n,c])=>`<option value="${n}" ${(s.pom_remind||"smart")===n?"selected":""}>${c}</option>`).join("")}
            </select>
          </div>
        </section>
        <section class="desk-card">
          <div class="desk-head"><h3>声音</h3></div>
          ${d("sound","播放提示音",s.sound!==!1)}
          <div class="form-row" data-needs="sound">
            <div><div>提示音色</div><div class="scene-sub">每个主题各记一种，当前是「${ke[i].name}」</div></div>
            <div style="display:flex;gap:6px;align-items:center;">
              <select id="cfg-sound_preset">
                ${o.map(n=>`<option value="${n.code}" ${s.sound_preset===n.code?"selected":""}>${w(n.label)}</option>`).join("")}
              </select>
              <button type="button" class="btn-ghost" id="btn-test-sound" style="padding:5px 9px;font-size:12px;">试听</button>
            </div>
          </div>
          <div data-needs="sound">
            ${l("volume","音量",s.volume??80,10,100,10,"%")}
          </div>
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>什么时候提醒</h3><small>习惯数据只存在这台电脑上</small></div>
          <div class="scene-sub">看视频、玩游戏和全屏时也会提醒，卡片在主屏右下角，不抢键盘。有些游戏独占全屏，卡片显示不出来，会先响一声，退出后再弹。想让某个应用不提醒，到「单独设置应用」里加上它。</div>
          ${d("pre_due","快到时间时，趁你停手提醒",s.pre_due!==!1,"比如刚切换窗口、停下打字或暂停视频")}
          ${d("auto_end_rest","休息够了，回来操作就自动结束",s.auto_end_rest!==!1)}
          ${d("post_game","游戏结束后建议休息",s.post_game!==!1)}
          ${d("game_cue","玩游戏时，等你停手再提醒",!!s.game_cue,"到时间后，停手 10 秒就弹卡片，最多等 3 分钟；关掉就到点直接弹")}
          ${d("hourly_adapt","在你最费眼的时段提前提醒",!!s.hourly_adapt)}
          ${d("checkin","偶尔问一句「眼睛累吗」",s.checkin!==!1,"一天最多两次，用来检查负荷估得准不准")}
          ${d("ml_assist","根据过往习惯调整提醒",!!s.ml_assist,"关闭时只学习，不改变提醒")}
        </section>
      </div>`)}
    ${p("look",`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>外观主题</h3><small>切换界面与桌面摆件风格</small></div>
        <div class="theme-gallery">
        ${Ke.map(n=>`
          <button type="button" class="theme-card ${i===n.id?"active":""}" data-theme-pick="${n.id}">
            <div class="theme-swatch-bar">
              <span style="flex:1.2;background:${n.heroBg}"></span>
              <span style="flex:1;background:${n.swatch}"></span>
              <span style="flex:1;background:${n.swatch2}"></span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b>${n.name}</b>
              <span class="scene-sub">${ie[n.id].length>1?`${ie[n.id].length} 处景色`:n.mode}</span>
            </div>
            <span class="scene-sub">${n.desc}</span>
          </button>`).join("")}
        </div>
      </section>
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>主页布局</h3></div>
        <div class="layout-row">
        ${Ss.map(([n,c,r])=>`
          <button type="button" class="layout-card ${(s.home_layout||"even")===n?"active":""}" data-layout-pick="${n}">
            <span class="layout-sketch sketch-${n}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <span><b>${c}</b><span class="scene-sub">${r}</span></span>
          </button>`).join("")}
        </div>
      </section>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>景色</h3></div>
          ${d("sky","景色随日出日落变化",s.sky!==!1,e.sky?`今天日出 ${Se(e.sky.local.rise)}，日落 ${Se(e.sky.local.set)}`:"")}
          ${d("ui_sky","界面配色跟着景色的时间变",s.ui_sky!==!1,"景色到了夜里，界面也换成深色；清晨和黄昏稍微偏暖")}
          <div class="form-row">
            <div><div>时区</div><div class="scene-sub">用来估算日出日落，不联网。自动就是跟随电脑，也可以自己选</div></div>
            <select id="cfg-zone"><option value="">${e.sky?.local.here?`自动（${e.sky.local.here}）`:"自动"}</option>${(e.zones||[]).map(n=>`<option value="${n.id}" ${s.zone===n.id?"selected":""}>${n.label}</option>`).join("")}</select>
          </div>
        </section>
        <section class="desk-card">
          <div class="desk-head"><h3>桌面摆件</h3></div>
          <div class="form-row">
            <div><div>有程序全屏时</div><div class="scene-sub">只管摆件所在的那块屏幕，提醒照常弹出</div></div>
            <select id="cfg-widget_fullscreen">${[["show","一直显示"],["hide","隐藏摆件"]].map(([n,c])=>`<option value="${n}" ${(s.widget_fullscreen||"show")===n?"selected":""}>${c}</option>`).join("")}</select>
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
          ${d("pet","显示小动物",s.pet!==!1,"你坐久了它会打哈欠，你休息时它也睡")}
          ${d("motion","播放动画",s.motion!==!1,"关闭后背景、摆件和切换效果都会静止")}
          <div class="form-row" data-needs="motion">
            <div><div>动画帧率</div><div class="scene-sub">越高越顺，也越耗电</div></div>
            <select id="cfg-fps">${At.map(n=>`<option value="${n}" ${(s.fps||60)===n?"selected":""}>${n} 帧</option>`).join("")}</select>
          </div>
          ${d("dim_rest","闭眼休息时调暗界面",s.dim_rest!==!1)}
        </section>
      </div>`)}
    ${p("screen",`
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>画面分析</h3></div>
          ${d("visual_trial","把画面内容计入负荷",s.visual_trial!==!1,"看小字、画面偏亮时会早些提醒；不保存截图")}
          <div data-needs="visual_trial">
            ${l("visual_percent","画面对计时的影响",s.visual_percent??100,0,150,10,"%")}
          </div>
          <div class="form-row">
            <div><div>屏幕亮度</div><div class="scene-sub">${e.signals.backlight_read!=null?`读到当前屏幕是 ${Math.round(e.signals.backlight_read*100)}%`:"这块屏幕读不到亮度，可以自己选一档"}</div></div>
            <select id="cfg-backlight">${[["auto","自动读取"],["low","偏暗"],["mid","适中"],["high","偏亮"]].map(([n,c])=>`<option value="${n}" ${(s.backlight||"auto")===n?"selected":""}>${c}</option>`).join("")}</select>
          </div>
          ${d("capture_games","玩游戏时也分析画面",!!s.capture_games)}
          ${d("game_kind","猜游戏类型（测试）",s.game_kind!==!1,"只统计按键属于哪一类，不记录按了什么；目前不影响提醒")}
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>自动调暗屏幕</h3><small id="dim-now"></small></div>
          ${d("auto_dim","屏幕太亮时，慢慢调暗",!!s.auto_dim,"晚上画面偏亮时才调，白天不调。开了摄像头，就看画面比房间亮多少。开头很慢，再渐渐加快。所有显示器一起变，有些截图和录屏也会跟着变暗")}
          <div class="scene-sub" id="dim-guess" style="margin:8px 0;" hidden></div>
          ${l("dim_max","最多调暗",s.dim_max??30,10,50,5,"%")}
          <div data-needs="auto_dim">
            ${d("dim_games","玩游戏和全屏时也调",!!s.dim_games,"画面可能会晚约 0.01 秒出现，玩拼反应的游戏最好别开")}
          </div>
          <div class="form-row">
            <div><div>先看看效果</div><div class="scene-sub">调到最暗，几秒后自动恢复</div></div>
            <button type="button" class="btn-ghost" id="btn-dim-try">试一下</button>
          </div>
        </section>
      </div>`)}
    ${p("camera",zt(e,{stepField:l,checkField:d}))}
    ${p("apps",`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>单独设置应用</h3><small>类型认错时直接指定，点亮的就是在这个应用里关掉的</small></div>
        <div id="off-list"></div>
        <div class="kind-add">
          <input type="text" class="field-input" id="off-app" list="off-apps" maxlength="120" placeholder="选择或输入程序名" />
          <datalist id="off-apps">${a.apps.map(n=>`<option value="${w(n)}"></option>`).join("")}</datalist>
          <button type="button" class="btn-ghost" id="btn-off-add">添加</button>
        </div>
        ${a.apps.length?`<div class="scene-sub" style="margin:10px 0 6px;">正在运行，点一下加入：</div>
               <div class="chip-row">
                 ${a.apps.slice(0,10).map(n=>`<button type="button" class="chip-toggle" data-off-add="${w(n)}">+ ${we(w(n))}</button>`).join("")}
               </div>`:""}
        <details class="set-more"><summary>这些开关是什么意思</summary>
          <div class="scene-sub">不提醒：不弹提醒，也不响提示音。不检测：不分析画面，也不猜你在做什么，用眼时间照常算。不调亮度：用它时屏幕保持原样，适合修图和看电影。摄像头：开会或直播要用时，让给那个应用。</div>
          <div class="scene-sub">指定类型后不再猜，全屏打字也不会当成游戏。浏览器里什么页面都有，最好别指定。</div>
        </details>
      </section>`)}
    ${p("general",`
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>启动</h3></div>
          ${d("startup","开机时自动启动",!!s.startup,e.startup_error||"安静地待在托盘，上次开着的摆件会回到原来的位置")}
        </section>
        ${vs(s,d)}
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
  `),ze(),yt(s),$t(e),Qe(e),oe(),t.querySelectorAll("select").forEach(n=>{n.addEventListener("wheel",c=>c.preventDefault(),{passive:!1})});const f=()=>D({sound_preset:document.getElementById("cfg-sound_preset").value,volume:Number(document.getElementById("cfg-volume").value)},"start",{force:!0});document.getElementById("cfg-sound_preset").addEventListener("change",n=>{f(),b("desk_set_sound",{preset:n.target.value})}),t.onchange=async n=>{if(ze(),n.target.dataset.kindOf)return Js(n.target.dataset.kindOf,n.target.value);const c=n.target.dataset.offEye;if(c)return ne(c,[...(a.state.config.app_off?.[c]||[]).filter(r=>!r.startsWith("camera")),...n.target.value?[n.target.value]:[]]);n.target.id.startsWith("cfg-")&&n.target.id!=="cfg-sound_preset"&&He()},document.getElementById("off-app").addEventListener("keydown",n=>{n.key==="Enter"&&!n.isComposing&&document.getElementById("btn-off-add").click()}),t.onclick=async n=>{const c=n.target.closest("[data-theme-pick]");if(c){const h=Number(c.dataset.themePick);We(h);const E=(await Y("desk_set_theme",{theme:h}))?.state||await G();Qs(n,()=>{W(E),q(E)});return}const r=n.target.closest("[data-lang-pick]");if(r)return ft(r.dataset.langPick);if(n.target.closest("#btn-tour"))return ht();if(hs(n))return;const u=n.target.closest("[data-set-page]");if(u)return u.dataset.setPage===a.setPage?void 0:(a.armed&&pe(""),Fs(u.dataset.setPage),document.querySelector(".view-scroll").scrollTop=0,J(document.getElementById(`set-${a.setPage}`),"view-enter"),B(a.state?.desk?.theme||0));const m=n.target.closest("[data-layout-pick]");if(m){const h=await b("save_config",{config:{home_layout:m.dataset.layoutPick}});return q(h?.state||a.state)}const k=n.target.closest("[data-step]");if(k){const h=document.getElementById(`cfg-${k.dataset.step}`);h&&(h.value=String(Math.max(Number(h.min),Math.min(Number(h.max),Number(h.value)+Number(k.dataset.delta)))),B(a.state?.desk?.theme||0),clearTimeout(a.stepTimer),a.stepTimer=setTimeout(He,400));return}if(await le(n,{state:()=>a.state,dispatch:b},()=>q(a.state)))return;const g=n.target.closest("[data-off-switch]");if(g){const h=g.closest("[data-off-of]").dataset.offOf,x=a.state.config.app_off?.[h]||[],E=g.dataset.offSwitch;return B(a.state?.desk?.theme||0),ne(h,x.includes(E)?x.filter(I=>I!==E):[...x,E])}const v=n.target.closest("[data-off-drop]");if(v)return ne(v.dataset.offDrop,null);const $=n.target.closest("[data-off-add]");if($)return qe($.dataset.offAdd);if(n.target.closest("#btn-off-add")){const h=document.getElementById("off-app");h.value.trim()&&await qe(h.value.trim())&&(h.value="");return}if(n.target.closest("#btn-widget-reset"))return void M("reset_widget");if(n.target.closest("#btn-dim-try"))return void b("preview_dim");if(n.target.closest("#btn-test-sound")){f();return}const _=n.target.closest("[data-reset]");if(_){const h=_.dataset.reset,x=a.armed===h;if(pe(x?"":h),!x)return;const E=await b(h);q(E?.state||a.state),xe(ye[h].done);return}a.armed&&pe("")}}function Ne(){const e=Je();document.title=e,M("set_words",{titles:{main:e,widget:`${e} · ${y("桌面摆件")}`,cue:`${e} · ${y("提醒")}`},menu:[y("打开主界面"),y("显示 / 隐藏桌面摆件"),y("重置摆件位置"),y("退出{a}",{a:e})]})}function _e(e){document.querySelectorAll("[data-nav]").forEach(t=>t.classList.toggle("active",t.dataset.nav===e));for(const t of["main","analytics","settings"])document.getElementById(`view-${t}`).classList.toggle("hidden",t!==e)}function Vs(){document.querySelector(".vista-view [data-close]")?.click(),a.view!=="main"&&(_e(a.view="main"),J(document.getElementById("view-main"),"view-enter")),document.querySelector(".view-scroll").scrollTop=0}function Ks(){try{const e=JSON.parse(sessionStorage.back||"null");return delete sessionStorage.back,e}catch{return null}}async function ft(e,t=""){if(e!==$e()){try{sessionStorage.back=JSON.stringify({view:a.view,page:a.setPage,step:t,top:document.querySelector(".view-scroll").scrollTop,look:{...document.body.dataset}})}catch{}await Y("save_config",{config:{lang:e}}),Kt(e)}}function ht(e=0){document.querySelector('[data-nav="main"]').click(),a.opened=a.state.config.home_layout==="immerse",Q(),ys({state:()=>a.state,dispatch:b,lang:ft,widget:async t=>{a.inTauri&&await M("toggle_widget",{open:t}),await b("desk_widget_config",{widget_open:t})}},e)}function Gs(){const e=i=>document.getElementById(`cfg-${i}`),t=i=>{const l=e(i),d=Math.round(Number(l.value))||Number(l.min);return Number(l.value=String(Math.max(Number(l.min),Math.min(Number(l.max),d))))},s=["startup","sky","ui_sky","pet","checkin","game_kind","pre_due","auto_end_rest","post_game","game_cue","hourly_adapt","ml_assist","sound","dim_rest","motion","visual_trial","capture_games","auto_dim","dim_games","camera_auto","camera_tips","camera_scene","camera_apps","update_check"],o=t("adaptive_min")*60;return{...Object.fromEntries(s.map(i=>[i,e(i).checked])),...Object.fromEntries(["strategy","pom_remind","zone","backlight","widget_fullscreen"].map(i=>[i,e(i).value])),...Object.fromEntries(["max_break_s","effective_break_s","visual_percent","volume","dim_max","near_cm"].map(i=>[i,t(i)])),fps:Number(e("fps").value),adaptive_s:o,fixed_s:o,return_prompt_s:t("return_prompt_min")*60}}async function He(){clearTimeout(a.stepTimer);const e=a.state?.config||{},t=Object.fromEntries(Object.entries(Gs()).filter(([o,i])=>JSON.stringify(i)!==JSON.stringify(e[o])));if(!Object.keys(t).length)return;const s=await b("save_config",{config:t});xe(s?.ok===!1?"没有保存成功，请再试一次":s?.state?.startup_error||"已自动保存")}function xe(e){const t=document.getElementById("settings-save-msg");t.textContent=y(e),t.classList.add("on"),clearTimeout(a.noteTimer),a.noteTimer=setTimeout(()=>t.classList.remove("on"),1800)}const Us=[["","摄像头照常"],["camera","在前台时关摄像头"],["camera_open","开着就关摄像头"]],Ys=[["remind","不提醒"],["watch","不检测"],["dim","不调亮度"]];async function bt(e,t){const s=await b(e,t);return xe(s?.ok===!1?"这个程序名用不了":"已自动保存"),yt(a.state?.config),s?.ok!==!1}async function Js(e,t){return a.state?.config?.app_off?.[e]||await b("set_app_off",{app:e,off:[]}),bt("set_app_kind",{app:e,kind:t})}const ne=(e,t)=>bt("set_app_off",{app:e,off:t});function qe(e){const t=e.toLowerCase().replace(/^[^.]+$/,"$&.exe");return ne(t,a.state?.config?.app_off?.[t]||[])}function yt(e){const t=e?.app_kinds||{},s=e?.app_off||{};document.getElementById("off-list").innerHTML=O([...new Set([...Object.keys(t),...Object.keys(s)])].sort((o,i)=>o.localeCompare(i)).map(o=>`
      <div class="form-row app-row" data-off-of="${w(o)}">
        <span class="kind-name">${we(w(o))}</span>
        <span class="kind-set">
          <select data-kind-of="${w(o)}" aria-label="${w(o)} 的类型"><option value="">自动判断类型</option>${(a.state?.scene_choices||[]).map(i=>`<option value="${i}" ${i===t[o]?"selected":""}>${i}</option>`).join("")}</select>
          ${Ys.map(([i,l])=>`<button type="button" class="chip-toggle ${s[o]?.includes(i)?"on":""}" data-off-switch="${i}" aria-pressed="${!!s[o]?.includes(i)}">${l}</button>`).join("")}
          <select data-off-eye="${w(o)}" aria-label="用这个应用时的摄像头">${Us.map(([i,l])=>`<option value="${i}" ${(s[o]?.find(d=>d.startsWith("camera"))||"")===i?"selected":""}>${l}</option>`).join("")}</select>
          <button type="button" class="btn-ghost" data-off-drop="${w(o)}" aria-label="从名单里去掉 ${w(o)}">×</button>
        </span>
      </div>`).join(""))}function $t(e){const t=document.getElementById("dim-now");if(t&&e.dim){t.textContent=Rt(e.dim);const s=document.getElementById("dim-guess");s.textContent=Dt(e.dim),s.hidden=!s.textContent}}const ye={reset_config:{label:"恢复默认设置",ask:"计时、提醒、声音、动画和氛围会回到默认值，开机启动不变。习惯记录、统计、待办、便签、主题、单独设置的应用和屏幕分析授权都会保留。",done:"已恢复默认设置"},reset_learning:{label:"重置习惯记录",ask:"软件学到的提醒偏好和活动偏好会清空，无法撤销。设置不变。",done:"已重置习惯记录"}};function pe(e){a.armed=e,document.querySelectorAll("[data-reset]").forEach(t=>{const s=t.dataset.reset===e;t.classList.toggle("is-danger",s),t.textContent=y(s?"确定，继续":ye[t.dataset.reset].label)}),document.getElementById("reset-note").textContent=y(ye[e]?.ask||"")}function Qs(e,t){if(document.body.classList.contains("no-motion")||matchMedia("(prefers-reduced-motion: reduce)").matches||a.revealing||!document.startViewTransition)return t();a.revealing=!0;const{clientX:o,clientY:i}=e,l=Math.hypot(Math.max(o,innerWidth-o),Math.max(i,innerHeight-i)),d=document.startViewTransition(t);d.finished.finally(()=>a.revealing=!1),d.ready.then(()=>document.documentElement.animate({clipPath:[`circle(0 at ${o}px ${i}px)`,`circle(${l}px at ${o}px ${i}px)`]},{duration:620,easing:"cubic-bezier(.4,0,.2,1)",pseudoElement:"::view-transition-new(root)"})).catch(()=>{})}function W(e){if(!e||jt(e.config))return;a.state=e;const t=!!e.live.rest;t&&a.resting===!1&&Vs(),a.resting=t;const s=L(e.desk?.theme);document.body.classList.toggle("no-motion",e.config?.motion===!1),Pt(e.config?.fps),$t(e),Qe(e),Q(e),a.theme!==s&&(a.theme=s,ws(document.getElementById("ambient"),s)),document.body.dataset.theme=String(s),document.getElementById("brand-badge").textContent=ke[s].badge;const o=e.desk?.sound!==!1;if(Xe(o),document.getElementById("btn-sound-toggle").textContent=o?"🔊":"🔇",e.last_toast&&e.last_toast.id>a.lastToastId&&(a.lastToastId=e.last_toast.id,e.last_toast.sound&&e.config?.sound!==!1&&D(e.config,e.last_toast.sound)),a.inTauri){Ot(e);const i=e.live.prompt?`p:${e.live.prompt.key}:${e.live.prompt.escalation}`:e.live.pending_return?`r:${e.live.pending_return.away_s}`:e.live.checkin?"c":e.camera?.hold==="ask"?"a":e.camera?.tip?`t:${e.camera.tip.id}`:"";i!==a.lastCueKey&&(a.lastCueKey=i,M("show_cue",{show:!!i}))}Ts(e),ut(e),a.view==="analytics"?vt(e):z(e)}async function Xs(){Lt(),Mt(Jt);const e=Ks();e&&Object.assign(document.body.dataset,e.look),Is(),e&&(_e(a.view=e.view),a.setPage=e.page),a.inTauri=await Re(),Ne(),a.inTauri&&M("fit_main",{ratio:window.devicePixelRatio||1}),window.addEventListener("resize",()=>a.state&&z(a.state)),new ResizeObserver(re).observe(document.getElementById("quick-note").closest(".desk-card")),document.addEventListener("visibilitychange",()=>{document.body.classList.toggle("asleep",document.hidden),document.hidden&&ct()}),St(()=>L(a.state?.desk?.theme)),await Tt(),Ne();const t=new URLSearchParams(window.location.search);let s=await G();if(t.has("theme")){const d=await Y("desk_set_theme",{theme:L(t.get("theme"))});d?.state&&(s=d.state)}if(W(s),a.inTauri){s?.desk?.widget_open&&M("toggle_widget",{open:!0});const{listen:d}=await De(async()=>{const{listen:p}=await import("./event-BpJs8Uy7.js");return{listen:p}},__vite__mapDeps([0,1]),import.meta.url);d("widget-visible",p=>a.state?.desk.widget_open!==p.payload&&b("desk_widget_config",{widget_open:p.payload}))}bs(()=>a.state?.config?.update_check===!0);let o=t.get("view"),i=t.get("tour")??(s?.config?.toured===!1?0:"");if(e)i=e.step,e.view==="settings"&&s&&(a.apps=await Ye(),q(s)),document.querySelector(".view-scroll").scrollTop=e.top;else if(o){const d=document.querySelector(`[data-nav="${o}"]`);d&&d.click()}i!==""&&s&&ht(Number(i)||0);const l=async()=>W(await G());Ct(d=>{d.type==="changed"&&l(),!(d.type!=="calibrate"||document.querySelector(".tour"))&&(a.setPage="camera",document.querySelector('[data-nav="settings"]').click(),Qt({state:()=>a.state,dispatch:b},()=>q(a.state)))}),setInterval(l,1e3)}Xs();
