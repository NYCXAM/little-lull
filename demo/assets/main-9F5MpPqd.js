const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./event-BpJs8Uy7.js","./core-BUhCcD2K.js"])))=>i.map(i=>d[i]);
import{i as Je,j as T,_ as Qe,v as k,R as At,c as O,x as qt,y as he,z as Xe,m as S,k as Y,L as Ze,A as Me,G as et,t as C,B as E,h as R,C as tt,D as _e,W as Se,S as pe,E as st,P as zt,F as at,s as Nt,r as Ht,w as Rt,a as Wt,f as te,p as ae,H as nt,o as Dt,I as Ft,b as Pe,J as it,K as Vt,d as Kt,g as ot,M as Ut,n as dt,l as Gt,N as ct,O as be,Q as Yt,U as Jt,V as Te,X as Qt,Y as Xt,Z as xe,q as D,$ as Zt,a0 as es,a1 as ts,a2 as lt,a3 as A,a4 as X,a5 as W,a6 as ss,a7 as as,a8 as ns,a9 as is,aa as os,ab as rt,ac as ds,ad as q,ae as Z,af as cs,e as ls,ag as je,ah as Oe,ai as rs,aj as ut,ak as me,al as mt,am as us,u as ms}from"./audio-3PV0N4Kv.js";import{a as se,M as Ee,s as pt,b as gt,m as ps,c as gs,d as vs,e as fs,f as hs,r as bs,p as ys,g as ks,P as $s,h as ws}from"./sortable-D04xYE38.js";const F=400,U=140,_s=[255,253,245],Ae=.6,ke=e=>(e/=255)<=.04045?e/12.92:((e+.055)/1.055)**2.4,qe=([e,t,s])=>.2126*ke(e)+.7152*ke(t)+.0722*ke(s),xs=(e,t)=>{const s=qe(e),n=qe(t);return(Math.max(s,n)+.05)/(Math.min(s,n)+.05)},Es=e=>[0,1,2].map(t=>Math.round(e.reduce((s,n)=>s+n[t],0)/e.length*.45));function Bs(e,t,s){for(let n=0;n<Ae;n+=.03)if(e.filter(r=>xs(_s,r.map((o,c)=>o+(t[c]-o)*n))<s).length<=e.length*.06)return n;return Ae}async function Is(e){const t=e.cloneNode(!0);t.setAttribute("xmlns","http://www.w3.org/2000/svg"),t.setAttribute("width",F),t.setAttribute("height",U),t.insertAdjacentHTML("afterbegin","<style>.beacon-flash{opacity:0}</style>");const s=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(t)],{type:"image/svg+xml"}));try{const n=new Image;n.src=s,await n.decode();const i=Object.assign(document.createElement("canvas"),{width:F,height:U}).getContext("2d",{willReadFrequently:!0});return i.drawImage(n,0,0,F,U),i.getImageData(0,0,F,U).data}finally{URL.revokeObjectURL(s)}}function Ls(e,t,s){const n=document.createRange();n.selectNodeContents(e);const i=n.getBoundingClientRect(),r=t.getScreenCTM()?.inverse();if(!r||!i.width)return[];const o=(p,m)=>[(p*r.a+r.e)*F/800,(m*r.d+r.f)*U/280],[c,f]=o(i.left-3,i.top),[d,u]=o(i.right+3,i.bottom),g=[];for(let p=Math.max(0,Math.floor(f));p<=Math.min(U-1,u);p++)for(let m=Math.max(0,Math.floor(c));m<=Math.min(F-1,d);m++){const w=(p*F+m)*4;g.push([s[w],s[w+1],s[w+2]])}return g}function Ms(e,t){let s="",n=null,i=0;async function r(o=s){const c=++i,f=e.querySelector(".hero-svg");if(!(!f||!e.offsetWidth)){if(o!==s||!n){const d=await Is(f).catch(()=>null);if(c!==i||!d||!f.isConnected)return;[s,n]=[o,d]}for(const[d,u]of t){const g=Ls(d,f,n);if(!g.length)continue;const p=Es(g);d.style.setProperty("--shade",`rgb(${p})`),d.style.setProperty("--veil",Bs(g,p,u).toFixed(2))}}}return new ResizeObserver(()=>r()).observe(e),r}const Ss=24*36e5,z={info:null,step:"",percent:0};function Ts({info:e,step:t,percent:s}){const n=e.found;return t==="checking"?k("正在检查…"):t==="download"?s<100?k("正在下载 {n}%",{n:s}):k("正在安装，马上会重新打开"):t==="no-download"?k("下载没有完成，再试一次，或去下载页手动下载"):t==="no-verify"?k("下载的文件没有通过验证，没有安装。请去下载页看看"):t==="no-install"?k("Windows 没有让安装包运行。可以去下载页手动安装"):t==="silent"?k("没查到，可能连不上 GitHub。等会儿再试，或去下载页看看"):n&&e.zip?k("有新版本 {v}。请到下载页下载新的 zip，设置和统计都会保留",{v:n}):n?e.installed?k("有新版本 {v}。更新时会重启，设置和统计都会保留",{v:n}):k("有新版本 {v}。这份是自己编译的，请到下载页看看",{v:n}):k(t==="latest"?"已经是最新版本":"只问 GitHub 有没有新版本，不带使用数据")}const Cs=(e,t)=>`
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
  </section>`,Ps=()=>!!z.info;function ge(){const{info:e,step:t}=z,s=t==="checking"||t==="download",n=document.getElementById("btn-update");n.hidden=!e?.found,e?.found&&(n.textContent=k("更新到 {v}",{v:e.found}));const i=document.getElementById("update-card");if(!i||(i.hidden=!e,!e))return;document.getElementById("update-version").textContent=k("当前 {v}",{v:e.version}),document.getElementById("update-line").textContent=Ts(z);const r={check:!e.found,install:e.found&&e.installed,page:t==="silent"||t.startsWith("no-")||e.found&&!e.installed};for(const o of i.querySelectorAll("[data-update]"))o.hidden=!r[o.dataset.update],o.disabled=s}const ve=e=>(Object.assign(z,{step:e,percent:0}),ge());async function vt(e=!1){if(z.step==="checking"||z.step==="download")return;const t=z.step;ve("checking");const s=await T("check_update");s&&(z.info.found=s.found),ve(s?.ok?s.found?"":"latest":e?t:"silent")}async function js(){ve("download");const e=await T("install_update");ve(`no-${e||"install"}`)}function Os(e){const t=e.target.closest("[data-update]")?.dataset.update;return t==="check"&&vt(),t==="install"&&js(),t==="page"&&T("open_link",{url:`${At}/releases/latest`}),!!t}async function As(e){if(!await Je()||(z.info=await T("update_info"),!z.info))return;ge();const{listen:t}=await Qe(async()=>{const{listen:n}=await import("./event-BpJs8Uy7.js");return{listen:n}},__vite__mapDeps([0,1]),import.meta.url);t("update-progress",n=>{z.percent=n.payload,ge()});let s=0;setInterval(()=>{!e()||Date.now()<s||(s=Date.now()+Ss,vt(!0))},6e4)}const re=(e,t,s)=>`<div class="tour-picks" role="group">${t.map(([n,i])=>`<button type="button" data-set="${e}" data-value="${n}" class="${String(n)===String(s)?"on":""}" aria-pressed="${String(n)===String(s)}">${i}</button>`).join("")}</div>`,J=(e,t)=>`<div class="tour-field"><span>${e}</span>${t}</div>`,Q=(e,t,s,n="")=>`<label class="tour-tick"><input type="checkbox" data-tick="${e}" ${s?"checked":""} /><span>${t}${n?`<small>${n}</small>`:""}</span></label>`,ze=[{title:"一分钟，调成你的样子",text:"它会估算你的眼睛有多累，挑一个不打断你的时候提醒休息。先选语言和喜欢的风景，之后都能在设置里改。",body:({desk:e})=>`
      <div class="tour-picks" role="group" aria-label="界面语言">${Ze.map(([t,s])=>`<button type="button" data-lang="${t}" translate="no" lang="${t}" class="${t===Me()?"on":""}">${s}</button>`).join("")}</div>
      <div class="tour-themes">${et.map(t=>`<button type="button" data-theme-id="${t.id}" class="${C(e.theme)===t.id?"on":""}" aria-pressed="${C(e.theme)===t.id}">
        <i style="background:linear-gradient(100deg, ${t.heroBg} 42%, ${t.swatch} 42% 72%, ${t.swatch2} 72%)"></i>${t.name}</button>`).join("")}</div>`},{at:"#hero-map",title:"多久休息一次",text:"大数字是离下次休息还有多久。看小字、画面偏亮、操作密集时走得快一些，轻松时走得慢一些。快到时间时，它等你停手、切换窗口或暂停视频才开口。",body:({config:e})=>J("平时多久提醒",re("adaptive_min",[20,25,30,45,60].map(t=>[t,`${t} 分`]),Math.round(e.adaptive_s/60)))+J("每次最多休息",re("max_break_s",[60,90,120,180].map(t=>[t,`${t} 秒`]),e.max_break_s))},{at:".scene-row",title:"要不要让它看画面",text:"打开后，它能分清你在写代码、看视频还是读长文，也算得更准。画面只在这台电脑上算出亮度、文字多少和变化，不保存截图，也不上传。不打开也能用，只按时间和键鼠估算。",body:({signals:e})=>re("capture",[["on","打开"],["off","先不用"]],e.capture_requested?"on":"off")},{title:"要不要加上摄像头",text:"这一步可选，不打开也能正常使用。打开后，休息提醒会更准，也能提醒你坐得太近。",body:qt},{at:"#view-main .desk-top-split > .desk-card",title:"专心一段时间",text:"专注和休息会自动轮换，默认 25 分钟加 5 分钟，拖动圆环可以改。专注时默认不打扰你，到点叫你休息。",body:({config:e})=>J("专注期间的休息提醒",re("pom_remind",[["smart","太累才提醒"],["always","照常"],["never","不提醒"]],e.pom_remind||"smart"))},{at:".desk-notes",title:"把要做的事放在旁边",text:"写下今天要做的一件事。做完打勾，如果眼睛也累了，它会顺便问你要不要歇一下。",body:()=>'<form class="tour-todo"><input class="field-input" maxlength="80" placeholder="今天要做的一件事" aria-label="今天要做的一件事" /><button class="btn-ghost">添加</button></form>'},{at:".widget-studio-card",title:"放一个摆件在桌面上",text:"它一直在桌面一角，点一下就能开始休息。选几样你想随时看到的，挂在它下面。",body:({desk:e})=>{const t=se(e);return`<div class="tour-picks" role="group">${["pomodoro","todo","load","today","hours","rest"].map(s=>`<button type="button" data-card="${s}" class="${t.includes(s)?"on":""}" aria-pressed="${t.includes(s)}">${Ee[s].label}</button>`).join("")}</div>
        ${Q("widget","现在就放到桌面上",e.widget_open)}`}},{title:"最后几个习惯",text:"",body:e=>{const{config:t,sound_presets:s=[],zones:n=[],sky:i}=e,r=O(e),o=r&&e.startup_status?e.startup_status==="enabled":!!t.startup;return J("提醒的声音",`<span class="tour-row"><select data-change="sound">${s.map(c=>`<option value="${c.code}" ${t.sound_preset===c.code?"selected":""}>${E(c.label)}</option>`).join("")}</select><button type="button" class="btn-ghost" data-listen>试听</button></span>`)+J("时区",`<select data-change="zone"><option value="">${i?.local.here?`自动（${i.local.here}）`:"自动"}</option>${n.map(c=>`<option value="${c.id}" ${t.zone===c.id?"selected":""}>${c.label}</option>`).join("")}</select>`)+`<div class="tour-ticks">${Q("startup",r?"登录时自动启动":"开机时自动启动",o,r?"安静地待在菜单栏里":"安静地待在托盘里")}
        ${Q("post_game","打完一局游戏后建议休息",t.post_game!==!1,"游戏进行中到了时间，也会在角落提醒")}
        ${Q("pet","显示小动物",t.pet!==!1,"你坐久了它会打哈欠")}
        ${Ps()?Q("update_check","自动检查新版本",t.update_check,"每天问一次 GitHub，不带使用数据。装不装由你点"):""}</div>`}},{title:"准备好了",text:"到时候，屏幕角落会出现这样一张卡片，不抢键盘，也不挡你打字：",body:({live:e})=>`<div class="tour-cue" inert>
        <small>现在正好有空</small><b>${E(e.choice?.name||"室内远眺")} · ${e.choice?.seconds||60} 秒</b>
        <span class="tour-row"><i class="btn-primary">开始休息</i><i class="btn-ghost">换一个</i><i class="btn-ghost">稍后</i></span></div>
      <ul class="tour-tips"><li>没点卡片，它会自己收起，2 分钟后再来，之后间隔越来越长。</li><li>已经歇过了？点「刚休息过」，时间重新算。</li><li>不想被打扰，点「免打扰」或「❚❚」。</li><li>认错了你在做的事，在「不对？」里改，下次就认得。</li></ul>`}];function qs(e,t=0){document.querySelector(".tour")?.remove();const s=document.createElement("div");s.className="tour",s.innerHTML='<div class="tour-shade"></div><div class="tour-ring"></div><div class="tour-card" role="dialog" aria-modal="true" tabindex="-1"></div>';const[n,i,r]=s.children,o=O(e.state())?ze.filter(v=>!v.macHide):ze;let c=Math.max(0,Math.min(o.length-1,t)),f=0;const d=()=>C(e.state().desk.theme);function u(){const{title:v,text:h,body:b}=o[c],_=c===o.length-1;r.innerHTML=R(`
      <h2>${v}</h2>${h?`<p>${h}</p>`:""}
      <div class="tour-body">${b(e.state())}</div>
      <footer><span class="tour-dots" aria-label="第 ${c+1} 步，共 ${o.length} 步">${o.map((L,P)=>`<i class="${P===c?"on":P<c?"past":""}"></i>`).join("")}</span>
        ${_?"":'<button type="button" class="link-btn" data-go="close">跳过</button>'}
        ${c?'<button type="button" class="btn-ghost" data-go="back">上一步</button>':""}
        <button type="button" class="btn-primary" data-go="${_?"close":"next"}">${_?"开始用":"下一步"}</button></footer>`),r.setAttribute("aria-label",r.querySelector("h2").textContent),g()}function g(){const h=(o[c].at&&document.querySelector(o[c].at))?.getBoundingClientRect(),b=innerWidth,_=innerHeight;s.classList.toggle("is-middle",!h?.width);const{offsetWidth:L,offsetHeight:P}=r;if(!h?.width){n.style.clipPath="none",r.style.translate=`${Math.round((b-L)/2)}px ${Math.round(Math.max(12,(_-P)/2))}px`;return}const[I,x,B,$]=[Math.max(4,h.left-6),Math.max(4,h.top-6),Math.min(b-4,h.right+6),Math.min(_-4,h.bottom+6)];n.style.clipPath=`path(evenodd, "M0 0H${b}V${_}H0Z M${I+18} ${x}H${B-18}Q${B} ${x} ${B} ${x+18}V${$-18}Q${B} ${$} ${B-18} ${$}H${I+18}Q${I} ${$} ${I} ${$-18}V${x+18}Q${I} ${x} ${I+18} ${x}Z")`,Object.assign(i.style,{left:`${I}px`,top:`${x}px`,width:`${B-I}px`,height:`${$-x}px`});const M=(ce,le)=>Math.round(Math.max(12,Math.min(le-12,ce))),j={x:M((I+B-L)/2,b-L),y:M((x+$-P)/2,_-P)},K=[[b-B-L,B+14,j.y],[I-L,I-L-14,j.y],[_-$-P,j.x,$+14],[x-P,j.x,x-P-14]],[oe,de,Ot]=K.reduce((ce,le)=>le[0]>ce[0]?le:ce);r.style.translate=oe>=20?`${Math.round(de)}px ${Math.round(Ot)}px`:`${b-L-12}px ${_-P-12}px`}function p(v){tt(d(),v-c),c=v,document.querySelector(o[c].at||null)?.scrollIntoView({block:"center"}),r.classList.remove("is-in"),r.offsetWidth,r.classList.add("is-in"),u(),r.focus({preventScroll:!0})}function m(){clearInterval(f),s.remove(),removeEventListener("resize",g),document.removeEventListener("keydown",l,!0),e.dispatch("save_config",{config:{toured:!0}}),e.onClose?.()}const w=async(v,h)=>{S(d()),v==="capture"?h==="on"!=!!e.state().signals.capture_requested&&(h==="on"&&O(e.state())&&e.requestScreenPermission&&await e.requestScreenPermission(),await e.dispatch("toggle_capture")):v==="adaptive_min"?await e.dispatch("save_config",{config:{adaptive_s:h*60,fixed_s:h*60}}):await e.dispatch("save_config",{config:{[v]:Number(h)||h}}),u()};s.addEventListener("click",async v=>{if(await he(v,e,u))return;const h=v.target.closest("button");if(!h)return;const b=h.dataset;if(b.go==="close")return m();if(b.go)return p(c+(b.go==="next"?1:-1));if(b.lang)return e.lang(b.lang,c);if(b.set)return w(b.set,b.value);if(b.themeId)return Xe(Number(b.themeId)),await e.dispatch("desk_set_theme",{theme:Number(b.themeId)}),u();if(b.card){const _=se(e.state().desk);return S(d()),await e.dispatch("desk_widget_config",{widget_modules:_.includes(b.card)?_.filter(L=>L!==b.card):[..._,b.card]}),u()}"listen"in b&&Y(e.state().config,"start",{force:!0})}),s.addEventListener("toggle",g,!0),s.addEventListener("change",async v=>{const{change:h,tick:b}=v.target.dataset;h==="sound"?(await e.dispatch("desk_set_sound",{preset:v.target.value}),Y(e.state().config,"start",{force:!0})):h==="zone"?await e.dispatch("save_config",{config:{zone:v.target.value}}):b==="widget"?await e.widget(v.target.checked):b==="startup"&&O(e.state())&&e.setStartup?(await e.setStartup(v.target.checked),u()):b&&await e.dispatch("save_config",{config:{[b]:v.target.checked}})}),s.addEventListener("submit",async v=>{v.preventDefault();const h=v.target.querySelector("input"),b=h.value.trim();if(!b)return h.focus();h.value="",S(d()),await e.dispatch("desk_task_add",{text:b}),p(c+1)});function l(v){if(v.key==="Escape")return v.stopPropagation(),m();if(v.key!=="Tab")return;const h=[...r.querySelectorAll("button, input, select")],b=v.shiftKey?h[0]:h.at(-1);(document.activeElement===b||!r.contains(document.activeElement)||v.shiftKey&&document.activeElement===r)&&(v.preventDefault(),(v.shiftKey?h.at(-1):h[0]).focus())}document.addEventListener("keydown",l,!0),addEventListener("resize",g),document.body.append(s),p(c),f=setInterval(g,500)}function zs(e,t,s){document.querySelector(".vista-view")?.remove();const n=document.createElement("div");n.tabIndex=-1;let i=0,r="";const o=document.activeElement;function c(){const g=e(),p=_e(g),m=[p.theme,p.scene.id,p.phase,p.held,p.picked,p.season,g.live.paused].join("|");if(m===r)return f();r=m,n.className=`vista-view ${Se[p.theme].tone==="dark"||p.phase==="night"?"is-dark":""} ${g.live.paused?"paused":""}`;const w=pe[p.theme],l=(v,h,b,_)=>`<button data-${v}="${h}" class="${_?"on":""}">${b}</button>`;n.innerHTML=R(`
      <button class="vista-close" data-close title="关闭（Esc）" aria-label="关闭">×</button>
      <div class="vista-frame">${st(p.theme,{progress:.4,resting:!1,paused:g.live.paused,task:g.live.coarse_task,...p}).replace("xMaxYMid slice","xMidYMid meet")}<div class="pet-host"></div></div>
      ${w.length>1?`<div class="vista-row">${l("scene","","跟着时间换",!p.picked)}${w.map(v=>l("scene",v.id,v.name,p.picked&&v.id===p.scene.id)).join("")}</div>`:""}
      <div class="vista-row">${l("phase","","此刻",!p.held)}${zt.map(([v,h])=>l("phase",v,h,p.held===v)).join("")}</div>`),at(n.querySelector(".hero-svg")),f()}function f(){const g=e(),p=_e(g).theme;gt(n.querySelector(".pet-host"),p,g.live,p===9&&g.config.pet!==!1)}function d(){clearInterval(i),n.remove(),document.removeEventListener("keydown",u),o?.focus(),s?.()}const u=g=>g.key==="Escape"&&d();n.addEventListener("click",async g=>{const p=g.target.closest(".pet-host");if(p)return pt(p);const m=g.target.closest("button");if(m){if("close"in m.dataset)return d();await t("phase"in m.dataset?{vista_phase:m.dataset.phase}:{vista:m.dataset.scene}),c()}}),document.addEventListener("keydown",u),document.body.append(n),c(),n.focus(),i=setInterval(c,2e4)}const ue='<svg viewBox="0 0 20 20"><path d="M2 18C1 7 8 1 19 1c0 11-6 18-17 17zM2 18L13 7" fill="currentColor" stroke="var(--bg)" stroke-width="1"/></svg>',Ns=[{kind:"leaf",count:13,size:[10,22],time:[22,40],art:ue},{kind:"sand",count:20,size:[2,5],time:[14,30],art:""},{kind:"star",count:34,size:[1.5,3.5],time:[4,10],art:""},{kind:"ember",count:16,size:[5,16],time:[18,34],art:""},{kind:"petal",count:16,size:[7,14],time:[20,38],art:ue},{kind:"gold",count:24,size:[3,6],time:[16,32],art:""},{kind:"rain",count:30,size:[14,34],time:[1.6,3.2],art:""},{kind:"snow",count:30,size:[2.5,6],time:[16,34],art:""},{kind:"maple",count:12,size:[9,17],time:[20,36],art:ue},{kind:"star",count:40,size:[1.2,3.2],time:[4,11],art:""},{kind:"leaf",count:12,size:[8,15],time:[22,40],art:ue}];function Hs(e,t){const s=Ns[t],n=([i,r])=>i+Math.random()*(r-i);e.className=`ambient ambient-${s.kind}`,e.innerHTML='<b class="glow g1"></b><b class="glow g2"></b>'+Array.from({length:s.count},()=>{const i=n(s.time);return`<i style="left:${(Math.random()*100).toFixed(1)}%;top:${(Math.random()*100).toFixed(1)}%;--s:${n(s.size).toFixed(1)}px;--t:${i.toFixed(1)}s;--d:-${(Math.random()*i).toFixed(1)}s">${s.art}</i>`}).join("")}const Rs=["编程编辑","阅读","视频","游戏","其他"],Ne=e=>`${String(Math.floor(e/60)).padStart(2,"0")}:${String(Math.round(e)%60).padStart(2,"0")}`,ft=[["smart","智能"],["always","照常"],["never","不提醒"]],Ws={smart:"先不打扰，太累时才提醒",always:"到时间就提醒",never:"只在番茄钟休息时提醒"},Ds={near:"小字阅读",glare:"画面偏亮",dynamic:"画面变化",interaction:"持续操作",cumulative:"连续用眼"};function ne(e,t){e&&(e.classList.remove(t),e.offsetWidth,e.classList.add(t))}function ht(e){return{编程编辑:"</>",阅读:"Aa",视频:"▶",游戏:"◈",写代码:"</>",写文档:"¶",聊天:"…",填表格:"▦",读长文:"Aa",刷图文:"▣",看幻灯片:"▭",看视频:"▶",修图设计:"✎","用 AI":"✦"}[e]||"◎"}function He(e){return e.includes("闭眼")||e.includes("眨眼")?"☾":e.includes("走动")||e.includes("肩颈")?"↗":"◎"}function Fs(e,t,s,n){const i=(e||[]).map(p=>Array.isArray(p)?p[t]:null),r=120,o=26;if(!i.length||i.every(p=>p==null))return`<svg class="metric-spark" viewBox="0 0 ${r} ${o}" preserveAspectRatio="none"><line x1="0" y1="${o-5}" x2="${r}" y2="${o-5}" stroke="${s}" stroke-opacity="0.24" stroke-dasharray="3 3" stroke-width="1.2"/></svg>`;const c=i.map(p=>p==null?0:Math.max(0,Math.min(1.15,Number(p)))),f=c.length;if(t===0||n===3){const p=r/Math.max(1,f),m=c.map((w,l)=>{const v=Math.max(2,Math.min(o-2,w*(o-3)));return`<rect x="${(l*p).toFixed(1)}" y="${(o-v).toFixed(1)}" width="${Math.max(1.1,p-.8).toFixed(1)}" height="${v.toFixed(1)}" rx="0.8" fill="${s}" fill-opacity="${(.35+Math.min(.6,w*.6)).toFixed(2)}"/>`}).join("");return`<svg class="metric-spark" viewBox="0 0 ${r} ${o}" preserveAspectRatio="none">${m}</svg>`}const d=r/Math.max(1,f-1),g=c.map((p,m)=>`${(m*d).toFixed(1)},${(o-2-Math.min(1,p)*(o-6)).toFixed(1)}`).join(" ");return`<svg class="metric-spark" viewBox="0 0 ${r} ${o}" preserveAspectRatio="none">
    <polygon points="0,${o} ${g} ${r},${o}" fill="${s}" fill-opacity="0.16"/>
    <polyline points="${g}" fill="none" stroke="${s}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`}const a={view:"main",setPage:"remind",columns:"",allApps:!1,state:null,apps:[],opened:!1,breakSuggestBanner:!1,restedPopover:!1,focusPopover:!1,recapMode:"daily",tlScope:"round",selectedTlId:null,profileRange:7,profileMetric:"load",lastHeroKey:"",widgetPrevTheme:-1,lastToastId:0,lastCueKey:"",lastRestTick:-1,lastPomTick:-1,popTodo:-1,theme:-1,noteDirty:!1,noteSaveTimer:null,pomDial:null,pomTabs:null,armed:"",cleared:0,clearedTimer:null,noteFit:"",scaling:!1,chipSorter:null,inTauri:!1,macStartupStatus:"",stopTicker:null,tickerUsesWorker:!1};async function y(e,t={}){const s=await ae(e,t);return s&&s.state?V(s.state):V(await te()),s}function Vs(){const e=document.getElementById("app-root");e.innerHTML=R(`
    <div class="ambient" id="ambient" aria-hidden="true"></div>
    <header class="topbar" id="titlebar">
      <div class="brand">
        <div class="brand-badge" id="brand-badge">◎</div>
        <span translate="no">${it()}</span>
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
                  <div class="pace-names">${Vt.map(t=>`<span>${t}</span>`).join("")}</div>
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
                <div id="pom-tabs"></div>
                <div id="pom-dial-container"></div>
                <div class="chip-row pom-presets" id="pom-presets"></div>
                <div class="pom-controls">
                  <button class="btn-primary" id="btn-pom-toggle" style="padding:7px 16px;font-size:12.5px;">开始</button>
                  <button class="btn-ghost hidden" id="btn-pom-skip"></button>
                  <button class="btn-ghost" id="btn-pom-reset" title="重新开始" aria-label="重新开始">↺</button>
                </div>
                <label class="pom-remind">专注时的提醒
                  <select id="pom-remind">${ft.map(([t,s])=>`<option value="${t}">${s}</option>`).join("")}</select>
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
  `),a.pomTabs=ps(document.getElementById("pom-tabs"),()=>$t(a.state)),a.pomDial=gs(document.getElementById("pom-dial-container"),{half:a.pomTabs.half,onSetMinutes:(t,s)=>y("desk_pom_set",{minutes:t,phase:s})}),Ks()}function Ks(){const e=document.getElementById("titlebar");e.addEventListener("mousedown",d=>{d.button!==0||d.target.closest("button")||a.inTauri&&T("win_start_drag")}),e.addEventListener("dblclick",d=>{d.target.closest("button")||a.inTauri&&T("win_toggle_maximize")}),document.getElementById("win-controls").addEventListener("click",d=>{const u=d.target.closest("[data-win]");if(!u||!a.inTauri)return;const g=u.dataset.win;g==="min"?T("win_minimize"):g==="max"?T("win_toggle_maximize"):g==="close"&&T("win_close")}),document.querySelector(".nav-center").addEventListener("click",async d=>{const u=d.target.closest("[data-nav]");if(!u)return;const g=["main","analytics","settings"];u.dataset.nav!==a.view&&tt(C(a.state?.desk?.theme),g.indexOf(u.dataset.nav)-g.indexOf(a.view)),a.view=u.dataset.nav,a.state&&ie(),Ce(a.view),ne(document.getElementById(`view-${a.view}`),"view-enter"),a.columns="",a.view==="analytics"&&a.state&&Et(a.state),a.view!=="settings"&&Ie(!0),a.view==="settings"&&a.state&&(a.apps=await nt(),O(a.state)&&a.inTauri&&await It(a.state),N(a.state))}),document.getElementById("btn-launch-widget").addEventListener("click",Re),document.getElementById("btn-update").addEventListener("click",()=>{a.setPage="general",document.querySelector('[data-nav="settings"]').click()}),document.getElementById("btn-sound-toggle").addEventListener("click",async()=>{const u=(await y("desk_sound_toggle"))?.sound??a.state?.desk?.sound??!0;ot(u),u&&S(a.state?.desk?.theme||0)}),document.getElementById("hero-art").addEventListener("click",async d=>{!d.target.closest("[data-prop='tonearm']")||!a.state||(Qt(3,"tonearm"),await y("toggle_pause"))}),document.getElementById("btn-pause").addEventListener("click",()=>{Xt(C(a.state?.desk?.theme),!!a.state?.live.paused),y("toggle_pause")}),document.getElementById("hero-map").addEventListener("click",d=>{d.target.closest("button, .popover, .pet, [data-prop]")||$e(a.opened)}),document.querySelector(".view-scroll").addEventListener("click",d=>{d.target.matches(".view-scroll, #view-main")&&$e(!0)}),window.addEventListener("blur",()=>{clearTimeout(a.awayTimer),a.awayTimer=setTimeout(()=>!document.hasFocus()&&bt(),Gs)}),window.addEventListener("focus",()=>clearTimeout(a.awayTimer)),document.addEventListener("keydown",d=>{d.key==="Escape"&&!document.querySelector(".vista-view, .tour")&&!d.target.closest?.("input, textarea, select")&&$e(!0)}),document.getElementById("cam-strip").addEventListener("click",d=>he(d,{state:()=>a.state,dispatch:y},()=>{})),document.getElementById("brief-start").addEventListener("click",()=>document.getElementById("btn-start-rest").click()),document.getElementById("hero-vista").addEventListener("click",()=>{a.state&&(xe(C(a.state.desk.theme)),zs(()=>a.state,d=>y("desk_widget_config",d),()=>xe(C(a.state.desk.theme),!1)))}),document.getElementById("hero-spots").addEventListener("click",d=>{const u=d.target.closest("[data-spot]");u&&y("desk_widget_config",{vista:u.dataset.spot})});for(const d of["hero-pet","rest-pet"])document.getElementById(d).addEventListener("click",u=>{pt(u.currentTarget),S(C(a.state?.desk?.theme))});document.getElementById("scene-fix").addEventListener("change",async d=>{const u=d.target.value;d.target.value="",d.target.blur(),u&&await y("correct_scene",{label:u})}),document.getElementById("scene-pin").addEventListener("click",d=>{const{app:u,kind:g}=d.currentTarget.dataset;y("set_app_kind",{app:u,kind:g})}),document.getElementById("btn-focus").addEventListener("click",d=>{d.stopPropagation(),a.focusPopover=!a.focusPopover,a.restedPopover=!1,document.getElementById("focus-popover").classList.toggle("hidden",!a.focusPopover),document.getElementById("rested-popover").classList.add("hidden")}),document.getElementById("focus-popover").addEventListener("click",d=>{const u=d.target.closest("[data-focus-min]");u&&(a.focusPopover=!1,document.getElementById("focus-popover").classList.add("hidden"),S(a.state?.desk?.theme||0),y("set_focus",{minutes:Number(u.dataset.focusMin)}))}),document.getElementById("btn-toggle-capture").addEventListener("click",async()=>{O(a.state)&&!a.state?.signals?.capture_requested&&await St(),y("toggle_capture")}),document.getElementById("blind-note").addEventListener("click",d=>{d.target.closest("#btn-open-screen-perm")&&T("open_screen_recording_settings")}),document.getElementById("btn-toggle-charts").addEventListener("click",()=>{const d=a.state?.desk?.show_charts??!0;S(a.state?.desk?.theme||0),y("desk_widget_config",{show_charts:!d})}),document.getElementById("btn-replace-act").addEventListener("click",()=>{S(a.state?.desk?.theme||0),y("replace_activity")}),document.getElementById("btn-start-rest").addEventListener("click",()=>{Y(a.state?.config,"start"),y("start_rest")}),document.getElementById("btn-mark-rested").addEventListener("click",d=>{d.stopPropagation(),a.restedPopover=!a.restedPopover,a.focusPopover=!1,document.getElementById("rested-popover").classList.toggle("hidden",!a.restedPopover),document.getElementById("focus-popover").classList.add("hidden")}),document.getElementById("rested-popover").addEventListener("click",d=>{const u=d.target.closest("[data-rested-s]");u&&(a.restedPopover=!1,document.getElementById("rested-popover").classList.add("hidden"),D(a.state?.desk?.theme||0,!0),y("mark_rested",{seconds:Number(u.dataset.restedS)}))}),document.addEventListener("click",()=>{a.focusPopover&&(a.focusPopover=!1,document.getElementById("focus-popover")?.classList.add("hidden")),a.restedPopover&&(a.restedPopover=!1,document.getElementById("rested-popover")?.classList.add("hidden"))}),document.getElementById("btn-pom-toggle").addEventListener("click",()=>{S(a.state?.desk?.theme||0),y("desk_pom_toggle")}),document.getElementById("btn-pom-skip").addEventListener("click",()=>{S(a.state?.desk?.theme||0),y("desk_pom_skip")}),document.getElementById("btn-pom-reset").addEventListener("click",()=>{S(a.state?.desk?.theme||0),y("desk_pom_reset")}),document.getElementById("pom-presets").addEventListener("click",d=>{const u=Number(d.target.closest("[data-pom-min]")?.dataset.pomMin);!u||a.state?.desk?.running||(S(a.state?.desk?.theme||0),y("desk_pom_set",{minutes:u,phase:a.pomTabs.half()}))}),document.getElementById("pom-remind").addEventListener("change",d=>{y("save_config",{config:{pom_remind:d.target.value}})}),document.getElementById("todo-foot").addEventListener("click",async d=>{if(clearTimeout(a.clearedTimer),S(a.state?.desk?.theme||0),d.target.closest("[data-todo='clear']")){const u=await ae("desk_tasks_clear_done");a.cleared=u?.removed||0,a.clearedTimer=setTimeout(()=>{a.cleared=0,a.state&&wt(a.state)},8e3),V(u?.state||await te())}else d.target.closest("[data-todo='undo']")&&(a.cleared=0,await y("desk_tasks_undo_clear"))});const t=document.getElementById("todo-input"),s=()=>{const d=t.value.trim();d&&(t.value="",S(a.state?.desk?.theme||0),a.popTodo=(a.state?.desk?.tasks||[]).length,y("desk_task_add",{text:d}))};document.getElementById("btn-todo-add").addEventListener("click",s),t.addEventListener("keydown",d=>{d.key==="Enter"&&s()}),document.getElementById("view-main").addEventListener("click",Fe),document.getElementById("view-main").addEventListener("change",De),document.getElementById("view-analytics").addEventListener("click",Fe),document.getElementById("view-analytics").addEventListener("change",De),document.getElementById("todo-list").addEventListener("click",async d=>{const u=d.target.closest("[data-tidx]");if(!u)return;const g=Number(u.dataset.tidx);if(d.target.closest("[data-tact='toggle']")){const p=a.state?.desk?.tasks?.[g]?.done;D(a.state?.desk?.theme||0,!p),a.popTodo=g,(await y("desk_task_toggle",{index:g}))?.suggest_break&&(a.breakSuggestBanner=!0,Be(a.state))}else d.target.closest("[data-tact='focus']")?(S(a.state?.desk?.theme||0),await y("desk_task_focus",{index:g})):d.target.closest("[data-tact='delete']")&&await y("desk_task_delete",{index:g})});const n=document.getElementById("quick-note");n.addEventListener("input",()=>{a.noteDirty=!0,ye(),document.getElementById("note-status").textContent=k("保存中..."),clearTimeout(a.noteSaveTimer),a.noteSaveTimer=setTimeout(async()=>{await y("desk_note_save",{text:n.value}),a.noteDirty=!1;const d=document.getElementById("note-status");d&&(d.textContent=k("已保存"))},550)});const i=document.getElementById("widget-attach-chips"),r=document.getElementById("widget-preview-stage"),o=d=>{const u=r.getBoundingClientRect();return d.clientX>=u.left&&d.clientX<=u.right&&d.clientY>=u.top&&d.clientY<=u.bottom},c=d=>(S(a.state?.desk?.theme||0),y("desk_widget_config",{widget_modules:d}));i.addEventListener("click",d=>{const u=d.target.closest("[data-attach-chip]")?.dataset.attachChip;if(!u)return;const g=se(a.state.desk);c(g.includes(u)?g.filter(p=>p!==u):[...g,u])}),a.chipSorter=vs(i,{item:"[data-attach-chip]",onMove:(d,u)=>r.classList.toggle("drop-active",o(u)),onDrop:(d,u)=>{r.classList.remove("drop-active");const g=d.dataset.attachChip,p=se(a.state.desk),m=[...i.children].map(l=>l.dataset.attachChip),w=m.filter(l=>p.includes(l)||l===g);u&&(p.includes(g)||m.indexOf(g)<p.length)?c(w):u&&o(u)?c([...p,g]):yt(a.state.desk)}});const f=document.getElementById("widget-scale");f.addEventListener("input",()=>{a.scaling=!0,kt(Number(f.value)/100),dt({type:"scale",value:Number(f.value)/100})}),f.addEventListener("change",async()=>{a.scaling=!1,await y("desk_widget_config",{scale:Number(f.value)/100})}),document.getElementById("btn-open-widget-desk").addEventListener("click",Re),document.getElementById("rest-sanctuary").addEventListener("click",d=>{d.target.closest("[data-ract='complete']")?(D(a.state?.desk?.theme||0,!0),y("complete_rest")):d.target.closest("[data-ract='interrupt']")?y("interrupt_rest"):d.target.closest("[data-ract='stop']")&&(S(a.state?.desk?.theme||0),y("desk_pom_reset"))}),document.getElementById("inline-return-banner").addEventListener("click",d=>{d.target.closest("[data-ret='yes']")?(D(a.state?.desk?.theme||0,!0),y("confirm_return",{rested:!0})):d.target.closest("[data-ret='no']")&&y("confirm_return",{rested:!1})}),document.getElementById("inline-feeling-banner").addEventListener("click",d=>{d.target.closest("[data-feel='better']")?(D(a.state?.desk?.theme||0,!0),y("eye_feedback",{tired:!1})):d.target.closest("[data-feel='tired']")?y("eye_feedback",{tired:!0}):d.target.closest("[data-feel='skip']")&&y("eye_feedback",{tired:null})}),document.getElementById("inline-todo-break-banner").addEventListener("click",d=>{d.target.closest("[data-tb='start']")?(a.breakSuggestBanner=!1,Y(a.state?.config,"start"),y("start_rest")):d.target.closest("[data-tb='dismiss']")&&(a.breakSuggestBanner=!1,Be(a.state))})}async function Re(){if(S(a.state?.desk?.theme||0),a.inTauri){const e=await T("toggle_widget");await y("desk_widget_config",{widget_open:!!e})}else{const e=a.state?.desk?.theme??0;window.open(`widget.html?theme=${e}`,"_blank","width=400,height=720")}}function Us(e){const t=C(e.desk.theme),s=e.live,n=s.stamina,i=Math.max(0,Math.min(1,s.load/Math.max(1,s.target))),r=Math.round(i*20),o=_e(e);document.body.dataset.phase=o.hour,ls(e,o);const c=`${t}|${o.scene.id}|${o.phase}|${o.season}|${s.paused}|${!!s.rest}|${t===3?s.coarse_task:""}|${r}`;document.getElementById("hero-map").classList.toggle("paused",s.paused),c!==a.lastHeroKey&&(a.lastHeroKey=c,document.getElementById("hero-art").innerHTML=R(st(t,{progress:i,paused:s.paused,resting:!!s.rest,task:s.coarse_task,...o})),at(document.getElementById("hero-art")),document.getElementById("hero-map").style.setProperty("--focus",o.scene.focus));const f=rt(e),d=pe[t],u=document.getElementById("hero-spots");A(u,d.length<2?"":'<button class="spot-auto" data-spot="" title="跟着时间和季节自动换景">自动</button>'+d.map(_=>`<button data-spot="${_.id}" aria-label="换到${_.name}"><i></i><span>${_.name}</span></button>`).join(""));for(const _ of u.children)_.classList.toggle("on",_.dataset.spot?_.dataset.spot===o.scene.id:!o.picked);gt(document.getElementById("hero-pet"),t,s,e.config.pet!==!1,o.scene.id,o.phase),document.getElementById("hero-kicker").textContent=k(s.paused?"提醒已暂停":f.half?{focus:"专注中 · 距离番茄钟休息",break:"番茄钟休息时间",back:"休息好了 · 回来就开始专注"}[f.half]:s.focus_left>0?`免打扰还剩 ${W(s.focus_left)}`:s.idle_paused?"你没有在操作，计时已暂停":"距离下次休息"),document.getElementById("hero-map").dataset.half=f.half,document.getElementById("hero-digits").textContent=W(f.left),document.getElementById("hero-mode-tag").textContent=k(f.half?`专注 ${e.desk.minutes} 分钟，休息 ${e.desk.break_minutes} 分钟`:e.config.strategy==="fixed"?"固定时间提醒":"按用眼负荷计时");const g=e.desk.tasks||[],p=e.desk.active_task>=0?g[e.desk.active_task]:null,m=document.getElementById("hero-focus-task");p&&!p.done?(m.textContent=k("当前：{a}",{a:p.text}),m.classList.remove("hidden")):m.classList.add("hidden"),document.getElementById("btn-pause").textContent=s.paused?"▶":"❚❚",document.getElementById("btn-pause").classList.toggle("active",s.paused),document.getElementById("btn-focus").classList.toggle("active",s.focus_left>0);const{total:w}=e.desk,l=f.half==="back"?0:w-f.left;document.getElementById("hero-rail-fill").style.width=`${Math.min(100,Math.round((f.half?l/w:i)*100))}%`;const v=f.half?0:Math.max(0,1-(n.cap_ratio??1)),h=document.getElementById("hero-rail-debt");v>.01?(h.style.width=`${Math.round(v*100)}%`,h.classList.remove("hidden")):h.classList.add("hidden"),document.getElementById("hero-elapsed").textContent=k(f.half?`已过 ${W(l)}`:`已用 ${W(s.streak)}`),document.getElementById("hero-target").textContent=k(f.half?`共 ${W(w)}`:`目标 ${W(s.target)}`),a.legible??=Ms(document.getElementById("hero-map"),[...document.querySelectorAll("#hero-map .hero-line")].map(_=>[_,_.id==="hero-digits"?1.4:1.9]));const b=`${t}|${o.scene.id}|${o.phase}|${o.season}`;b!==a.lastPicture&&a.legible(a.lastPicture=b)}function ie(e=a.state){const t=e.config?.home_layout||"even";t!=="immerse"&&(a.opened=!1);const s=t==="immerse"&&a.opened?"wide":t;document.body.classList.toggle("immersed",s==="immerse"&&a.view==="main"),document.body.classList.toggle("can-immerse",t==="immerse"&&a.opened),document.getElementById("hero-map").title=t!=="immerse"?"":k(a.opened?"点一下画面，只看景色":"点一下画面，看全部");const n=document.getElementById("view-main");n.dataset.layout!==s&&(n.dataset.layout=s,H(e),ye())}const Gs=1e4;function bt(){a.opened&&(a.opened=!1,ie())}function $e(e){a.view!=="main"||a.state?.config?.home_layout!=="immerse"||a.opened!==e||(a.opened=!e,xe(C(a.state.desk.theme),!e),ie(),ne(document.getElementById("view-main"),"view-enter"))}const Ys=[["immerse","沉浸","只有景色和时间；点画面展开，再点一下或离开 10 秒收回"],["view","赏景","整幅景色铺满上方，其他往下排"],["wide","宽景","景色占大半，信息仍在一屏里"],["even","均衡","景色和信息各占一半"],["info","信息","景色收成一条，多看数据和统计"]];function Js(e){const t=C(e.desk.theme),s=e.live,n=e.signals,i=s.stamina,r=document.getElementById("rest-sanctuary"),o=document.getElementById("work-surface");if(s.rest){r.classList.remove("hidden"),o.classList.add("hidden"),r.classList.toggle("is-dimmed",!!s.rest.dim_rest);const x=s.rest.left,B=s.rest.pomodoro;!B&&x>0&&x<=5&&x!==a.lastRestTick?(a.lastRestTick=x,lt(t,x)):x>5&&(a.lastRestTick=-1);const $=document.getElementById("rest-pet"),M=e.config.pet!==!1;fs($,t,s,M);const{milestone:j}=s.rest,{minutes:K}=e.desk,[oe,de]=B?[[j?"开始专注":"跳过休息，开始专注","complete"],["结束番茄钟","stop"]]:[[j?"结束休息":"提前结束","complete"],["中断","interrupt"]];A(document.getElementById("rest-body"),`
      ${M?"":`<div class="rest-orb"><span style="font-size:32px;">${He(s.rest.activity)}</span></div>`}
      ${B?`<div class="rest-kind">${j?"番茄钟休息结束":"番茄钟休息"}</div>`:""}
      <div class="rest-clock"></div>
      <div style="font-size:19px;font-weight:700;">${E(s.rest.activity)}</div>
      <div style="max-width:420px;opacity:0.84;font-size:13.5px;">${E(s.rest.guide)}</div>
      <div class="rest-note" style="font-size:12px;opacity:0.7;"></div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn-primary" data-ract="${oe[1]}">${oe[0]}</button>
        <button class="btn-ghost" data-ract="${de[1]}">${de[0]}</button>
      </div>`),X(document.querySelector("#rest-body .rest-clock"),W(x)),X(document.querySelector("#rest-body .rest-note"),B?j?`回来操作电脑，就开始 ${K} 分钟专注`:`你回来后，自动开始 ${K} 分钟专注`:j?"休息够了，回来操作就会自动结束":`已休息 ${s.rest.elapsed} 秒，共 ${s.rest.target} 秒`);return}r.classList.add("hidden"),o.classList.remove("hidden"),a.lastRestTick=-1,Us(e),document.getElementById("scene-tile").textContent=ht(s.scene||s.coarse_task),document.getElementById("scene-title").textContent=k(n.scene?.title||s.coarse_task);const c=[n.scene?.evidence,n.scene?.detail].filter(Boolean);document.getElementById("scene-sub").textContent=k(c.join(" · ")||"根据当前应用和操作判断");const f=document.getElementById("scene-fix");f.classList.toggle("hidden",!n.scene?.can_correct),f.classList.toggle("is-asking",!!n.scene?.unsure),document.activeElement!==f&&A(f,`<option value="">${n.scene?.unsure?"在做什么？":"不对？"}</option>${(e.scene_choices||[]).map(x=>`<option value="${x}">${x}</option>`).join("")}`);const d=document.getElementById("scene-pin");d.classList.toggle("hidden",!n.scene?.pin),Object.assign(d.dataset,{app:n.scene?.pin||"",kind:n.scene?.title||""}),d.textContent=k(`这个应用一直算「${n.scene?.title}」`);const u=O(e),g=document.querySelector('#win-controls [data-win="close"]');g&&(g.title=k(u?"隐藏到菜单栏":"隐藏到托盘"));const p=document.getElementById("btn-toggle-capture");p.classList.remove("hidden"),p.textContent=k(n.capture_requested?"正在分析屏幕":"开启屏幕分析");const m=e.desk.show_charts!==!1;document.getElementById("btn-toggle-charts").textContent=k(m?"收起曲线":"显示曲线"),document.getElementById("signals-grid").classList.toggle("hidden",!m);const l=u&&!!n.permission_denied,v=document.getElementById("blind-note");if(v.classList.toggle("hidden",!l&&!n.paused),l?A(v,'<span>没有录屏权限，其他功能照常。打开权限后无需重开，回到这里再点一次「开启屏幕分析」即可。</span> <button type="button" class="btn-ghost" id="btn-open-screen-perm" style="padding:3px 9px;font-size:12px;margin-left:6px;">打开录屏权限设置</button>'):n.paused&&(v.textContent=k("没有在分析画面：{a}",{a:k(ss(n.paused,u))}),p.textContent=k("屏幕分析暂停中")),A(document.getElementById("cam-strip"),m?as(e.camera,u):""),m){const x=n.values||[null,null,null,null],B=M=>M==null?"—":`${Math.round(M*100)}%`;document.getElementById("m-val-0").textContent=k(s.level_label||"适中"),document.getElementById("m-val-1").textContent=B(x[1]),document.getElementById("m-val-2").textContent=B(x[2]),document.getElementById("m-val-3").textContent=B(x[3]),document.getElementById("m-val-4").textContent=k(ns(e.dim));const $=is(t);for(let M=0;M<5;M++)A(document.getElementById(`m-spark-${M}`),Fs(n.history,M,$[M],t))}const h=os(s);for(const[x,B]of[["pace-pill",h.name],["pace-speed",h.speed],["pace-when",{focus:s.stamina.overtime?h.when:"番茄钟到点再休息",break:"现在就可以休息"}[rt(e).half]??h.when],["brief-pace",h.name]])document.getElementById(x).textContent=k(B);const b=document.getElementById("pace");b.dataset.level=h.level,b.title=k(h.help),b.classList.toggle("is-still",h.still),document.getElementById("pace-mark").style.left=`${(ds(s.pace.speed)*100).toFixed(1)}%`,Qs(t,(s.shares||[]).filter(x=>x.ratio>.005));const _=h.why||s.reason||"正在根据画面和操作估算。";document.getElementById("reason-box").textContent=k(_);const L=document.getElementById("debt-banner");i.debt_note&&!h.why&&!_.includes(i.debt_note)?(L.textContent=k(i.debt_note),L.classList.remove("hidden")):L.classList.add("hidden"),document.getElementById("stats-strip").innerHTML=R(`
    <span>今日用眼<b>${q(s.daily)}</b></span>
    <span>有效休息<b>${s.today_effective} 次</b></span>
    <span>上次休息<b>${s.last_break?q(s.last_break.seconds):"暂无"}</b></span>
  `);const P={today:q(s.daily),rests:`${s.today_effective} 次`};for(const[x,B]of Object.entries(P))document.getElementById(`brief-${x}`).textContent=k(B);A(document.getElementById("footer-ornament"),us(t));const I=s.choice||{name:"室内远眺",seconds:70};document.getElementById("proposal-icon").textContent=He(I.name),document.getElementById("proposal-name").textContent=k(`${I.name} · ${I.seconds} 秒`),document.getElementById("brief-rest").textContent=k(`建议休息：${I.name} ${I.seconds} 秒`),Be(e)}function Qs(e,t){const s=document.getElementById("load-strip"),n=new Set(t.map(i=>i.name));[...s.children].forEach(i=>n.has(i.dataset.name)||i.remove()),t.forEach((i,r)=>{let o=[...s.children].find(c=>c.dataset.name===i.name);o||(o=document.createElement("div"),o.dataset.name=i.name,s.insertBefore(o,s.children[r]||null)),o.style.flexGrow=i.ratio,o.style.background=je(e,i.name),o.title=k(`${Oe(i.name)} ${Math.round(i.ratio*100)}%`)}),A(document.getElementById("load-legend"),t.map(i=>`<span><i style="background:${je(e,i.name)}"></i>${E(Oe(i.name))} <b>${Math.round(i.ratio*100)}%</b></span>`).join(""))}function Be(e){const t=e.live,s=document.getElementById("inline-return-banner");if(t.pending_return){const r=Math.max(1,Math.round(t.pending_return.away_s/60));A(s,`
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
      </div>`),n.classList.remove("hidden")):n.classList.add("hidden");const i=document.getElementById("inline-todo-break-banner");a.breakSuggestBanner&&!t.rest?(A(i,`
      <span>刚完成一项待办，要不要顺便休息 ${t.choice?.seconds||70} 秒？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-tb="start" style="padding:5px 11px;font-size:12px;">开始休息</button>
        <button class="btn-ghost" data-tb="dismiss" style="padding:5px 10px;font-size:12px;">先不用</button>
      </div>`),i.classList.remove("hidden")):i.classList.add("hidden")}function yt(e){if(a.chipSorter?.active)return;const t=se(e),s=[...t,...Object.keys(Ee).filter(r=>!t.includes(r))],n=document.getElementById("widget-attach-chips"),i=s.map(r=>`<button class="chip-toggle ${t.includes(r)?"on":""}" data-attach-chip="${r}">${t.includes(r)?"✓":"+"} ${Ee[r].label}</button>`).join("");A(n,i)}function kt(e){const t=Math.round(e*100);document.getElementById("widget-scale").value=t,document.getElementById("widget-scale-val").textContent=`${t}%`}function ye(){const e=document.getElementById("quick-note"),t=document.getElementById("todo-list");if(!t.offsetParent)return;const s=getComputedStyle(e.closest(".notes"));if(s.display==="flex"&&s.flexDirection==="row"||matchMedia("(max-width: 1019px)").matches){e.style.maxHeight=a.noteFit="";return}const i=e.closest(".desk-card"),r=[e.value,t.innerHTML,i.clientWidth,i.clientHeight].join("|");if(r===a.noteFit)return;a.noteFit=r,e.style.maxHeight="68px";const o=t.offsetHeight+e.offsetHeight,c=[...t.children],f=c.length?c.at(-1).offsetTop+c.at(-1).offsetHeight-c[0].offsetTop:0;e.style.maxHeight=`${Math.round(Math.max(68,o*.45,o-Math.max(90,f+6)))}px`}function $t({desk:e,config:t}){document.getElementById("desk-rounds").textContent=k(`今日 ${e.rounds||0} 轮`),a.pomTabs.update(e),a.pomDial.update({...e,theme:C(e.theme)});const s=a.pomTabs.half();A(document.getElementById("pom-presets"),$s[s].map(c=>`<button class="chip-toggle" data-pom-min="${c}">${c}</button>`).join("")),document.querySelectorAll("[data-pom-min]").forEach(c=>{c.classList.toggle("on",Number(c.dataset.pomMin)===(s==="break"?e.break_minutes:e.minutes)),c.disabled=e.running||e.waiting});const n=ws(e),i=document.getElementById("btn-pom-skip");X(document.getElementById("btn-pom-toggle"),n.toggle),n.skip&&X(i,n.skip),i.classList.toggle("hidden",!n.skip);const r=document.getElementById("pom-remind"),o=t.pom_remind||"smart";document.activeElement!==r&&(r.value=o),X(document.getElementById("pom-remind-help"),Ws[o])}function wt(e){const t=e.desk,s=C(t.theme);$t(e),t.running&&t.left>0&&t.left<=5&&t.left!==a.lastPomTick?(a.lastPomTick=t.left,lt(s,t.left)):(!t.running||t.left>5)&&(a.lastPomTick=-1);const n=t.tasks||[],i=n.filter(d=>d.done).length;document.getElementById("todo-count").textContent=`${i} / ${n.length}`;const r=n.length?n.map((d,u)=>`
      <div class="todo-item ${a.popTodo===u?"pop":""} ${d.done?"is-done":""} ${t.active_task===u&&!d.done?"is-focus":""}" data-tidx="${u}">
        <button class="todo-check" data-tact="toggle">${d.done?"✓":""}</button>
        <span class="todo-text">${Te(E(d.text))}</span>
        ${d.done?"":`<button class="todo-act" data-tact="focus" title="设为当前专注事项">${t.active_task===u?"★":"☆"}</button>`}
        <button class="todo-act" data-tact="delete" title="删除">×</button>
      </div>`).join(""):'<div class="scene-sub" style="text-align:center;padding:14px 4px;">暂无待办</div>';A(document.getElementById("todo-list"),r),A(document.getElementById("todo-foot"),a.cleared?`<span>已清除 ${a.cleared} 条</span><button class="link-btn" data-todo="undo">撤销</button>`:i?`<button class="link-btn" data-todo="clear">清除已完成（${i}）</button>`:""),a.popTodo=-1;const o=document.getElementById("quick-note");!a.noteDirty&&document.activeElement!==o&&o.value!==(t.note||"")&&(o.value=t.note||""),ye(),yt(t),a.scaling||kt(t.scale??1);const c=document.getElementById("widget-preview-stage"),f=hs(e.live,t);(a.widgetPrevTheme!==s||!c.firstElementChild)&&(a.widgetPrevTheme=s,c.innerHTML=R(`<div class="w-art">${bs(s,f)}<div class="pet-host"></div></div>`)),ys(c.querySelector(".sculpt-svg"),s,f),ks(c.querySelector(".pet-host"),s,e.live,e.config.pet!==!1)}const fe=(e,t,s)=>`<div class="seg-picker">${t.map(([n,i])=>`<button data-${e}="${n}" class="${n===s?"active":""}">${i}</button>`).join("")}</div>`;function _t(e){const t=e.analytics,s=(a.recapMode==="daily"?t.recap_daily:t.recap_weekly)||[];return`
    <div class="desk-head"><h3>用眼小结</h3>${fe("recap",[["daily","今日"],["weekly","本周"]],a.recapMode)}</div>
    <ul class="recap-list" data-keep-scroll>
      ${s.length?s.map(n=>`<li>${E(n)}</li>`).join(""):"<li>记录积累后会在这里总结你的用眼变化。</li>"}
    </ul>`}const We={load:{name:"用眼量",help:"额外负担：看小字、画面偏亮、操作密集等让眼睛更累，折算成时间叠在上面。"},intensity:{name:"费眼程度",help:"柱子越高越费眼。1.4 倍表示用 1 分钟，相当于平常看 1.4 分钟。"},accept:{name:"休息意愿",help:"这个时段提醒你时，你愿意去休息的比例。"}};function Xs(e,t,s){const n=(c,f)=>Number(c?.[f])||0;if(t!=="load"){const c=t==="accept"?e.accept_rate:e.intensity,f=t==="accept"?1:Math.max(1.5,...(c||[]).map(d=>Number(d)||0));return{top:t==="accept"?"100%":`${f.toFixed(1)} 倍`,cols:Array.from({length:24},(d,u)=>{const g=c?.[u];return g==null?{parts:[],tip:"记录还不够"}:t==="accept"?{parts:[g],tip:`${Math.round(g*100)}% 愿意休息`}:{parts:[(g-1)/(f-1)],tip:`费眼程度 ${g.toFixed(2)} 倍`}})}}const i=e.avg_hours||s||[],r=Array.from({length:24},(c,f)=>{const d=n(e.avg_use_s,f);return d?{use:d,extra:n(e.avg_extra_s,f)}:{use:n(i,f),extra:0,old:!0}}),o=Math.max(900,Math.ceil(Math.max(...r.map(c=>c.use+c.extra))/900)*900);return{top:mt(o),cols:r.map(c=>{if(!c.use)return{parts:[],tip:"没有记录"};const f=c.old?`总负荷 ${q(c.use)}`:`用眼 ${q(c.use)} · 额外负担 +${q(c.extra)}`;return{parts:[c.use/o,c.extra/o],tip:f}})}}function Zs(e){const t=e.analytics,s=(a.profileRange===30?t.peak_30:t.peak_7)||t.peak_7||{},n=a.profileMetric,i=We[n],[r,o]=ut(e.desk.theme),{cols:c,top:f}=Xs(s,n,t.today_hours),d=new Set(s.peaks||[]),u=m=>String(m).padStart(2,"0"),g=c.map(({parts:m,tip:w},l)=>{const v=m.map((h,b)=>h>.004?`<i style="height:${Math.max(1.5,h*100).toFixed(1)}%;background:${b?o:r}"></i>`:"").reverse().join("");return`<div class="bar24-col ${d.has(l)?"peak":""}" data-tip="${u(l)}:00–${u(l+1)}:00 · ${w}" style="--i:${l}">
        <div class="bar24-plot"><div class="bar24-fill">${v}</div></div>
        <span class="bar24-lbl">${l%4===0||d.has(l)?u(l):""}</span>
      </div>`}).join(""),p=n==="load"?`<span><i style="background:${r}"></i>用眼时长</span><span><i style="background:${o}"></i>额外负担</span>`:"";return`
    <div class="desk-head"><h3>分时用眼统计</h3>${fe("prange",[[7,"近 7 天"],[30,"近 30 天"]],a.profileRange)}</div>
    <div class="hours-sub">
      <span class="scene-sub">最费眼的时段：<b>${E(s.peak_text||"统计中")}</b></span>
      ${fe("pmetric",Object.entries(We).map(([m,w])=>[m,w.name]),n)}
    </div>
    <div class="bar24" data-top="${f}">${g}</div>
    <div class="load-legend hours-legend">${p}<span class="scene-sub">${n==="load"?"每小时平均。":""}${i.help}</span></div>`}function ea(e={}){const t=["near","glare","dynamic","interaction"].filter(s=>e[s]>=5).sort((s,n)=>e[n]-e[s]).map(s=>`${Ds[s]} +${q(e[s])}`);return t.length?`额外负担：${t.join("，")}`:"没有明显的额外负担"}function ta(e){const t=e.analytics,s=C(e.desk.theme),n=(a.tlScope==="round"?t.timeline_round:t.timeline_today)||[];n.length&&!n.some(m=>m.id===a.selectedTlId)&&(a.selectedTlId=n[0].id);const i=n.find(m=>m.id===a.selectedTlId)||null,r=n.filter(m=>m.kind==="segment"),o=Math.max(60,...r.map(m=>m.duration_s||0)),c=m=>m.scene||m.task,f={};for(const m of r)f[c(m)]=(f[c(m)]||0)+(m.duration_s||0);const d=Object.entries(f).filter(([,m])=>m>0).sort((m,w)=>w[1]-m[1]),u=e.scene_choices||Rs,g=d.length?`<div class="task-mix">${d.map(([m,w])=>`<div style="flex-grow:${w};background:${me(s,m)}" title="${m} ${q(w)}"></div>`).join("")}</div>
       <div class="load-legend task-legend">${d.map(([m,w])=>`<span><i style="background:${me(s,m)}"></i>${m} <b>${q(w)}</b></span>`).join("")}</div>`:"",p=n.map(m=>{const w=m.id===a.selectedTlId?"active":"";if(m.kind==="segment"){const v=Math.max(8,Math.round((m.duration_s||0)/o*100));return`<div class="tl-row ${w}" data-tlid="${m.id}">
          <span class="tl-time">${E(m.start_label)}</span>
          <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${v}%;background:${me(s,c(m))}"></div></div>
          <span><b>${E(c(m))}</b> ${m.user_label?"✓":""}</span>
          <span class="tl-time">${q(m.duration_s)}</span>
        </div>`}const l=["rest","natural_rest"].includes(m.event_type);return`<div class="tl-row ${w}" data-tlid="${m.id}">
        <span class="tl-time">${E(m.time_label)}</span>
        <span class="tl-event">${l?"☾ 休息":"◌ 提醒"}</span>
        <span>${E(m.title)}</span>
        <span class="tl-time">${m.duration_s?q(m.duration_s):""}</span>
      </div>`}).join("");return`
    <div class="desk-head"><h3>使用时间线</h3>${fe("tlscope",[["round","本轮"],["today","今日"]],a.tlScope)}</div>
    ${g}
    <div class="tl-list" data-keep-scroll>
      ${p||'<div class="scene-sub" style="padding:14px;text-align:center;">切到其他应用工作后，这里会按时间列出每一段。</div>'}
    </div>
          ${i?`<div class="tl-detail">
                  ${i.kind==="segment"?`<div><b>${E(i.start_label)} · ${E(c(i))}</b>（${q(i.duration_s)}）</div>
                         <div style="margin-top:4px;color:var(--muted);">
                           ${ea(i.load_delta)}
                         </div>
                         ${(i.notes||[]).length?`<div style="margin-top:4px;">${i.notes.map(m=>`<div>• ${E(m)}</div>`).join("")}</div>`:""}
                         <div class="tl-fb-row">
                           <button class="btn-ghost" data-annotate="${i.id}" data-alabel="correct" style="padding:4px 9px;font-size:12px;">识别准确</button>
                           <select class="field-input" data-annotate-pick="${i.id}" style="padding:3px 6px;font-size:12px;">
                             <option value="">改为…</option>${u.filter(m=>m!==c(i)).map(m=>`<option value="${m}">${m}</option>`).join("")}</select>
                         </div>`:`<div><b>${E(i.time_label)} · ${E(i.title)}</b></div>
                         <div style="margin-top:4px;color:var(--muted);">${E(i.detail||"")}</div>`}
                </div>`:""}`}function sa(e){const t=(e.analytics.timing_rows||[]).map(s=>{const n=Math.round((s.posterior??0)*100);return`<div class="accept-row"><span>${E(s.label)}</span>
        <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${n}%;background:var(--accent)"></div></div>
        <b>${n}%</b><span class="tl-time">${s.resolved||0} 次</span></div>`}).join("");return`${_t(e)}
    <div class="desk-head" style="margin-top:18px;"><h3>什么时候提醒，你更愿意休息</h3></div>
    <div class="accept-rows">${t||'<span class="scene-sub">有提醒记录后显示。</span>'}</div>`}const aa={recap:_t,habits:sa,hours:Zs,timeline:ta,scenes:da,check:ca,timing:ia,learn:oa,apps:e=>rs(e,ut(e.desk.theme),a.allApps,be(e))};function H(e){a.view!=="settings"&&document.querySelectorAll(`#view-${a.view} [data-insight]`).forEach(t=>{(a.view==="analytics"||t.offsetParent!==null)&&A(t,aa[t.dataset.insight](e))})}async function De(e){const t=e.target.closest("[data-annotate-pick]");if(!t?.value)return;const s=t.value;t.blur(),D(C(a.state?.desk?.theme),!0),await y("annotate_timeline",{entry_id:Number(t.dataset.annotatePick),label:s})}async function Fe(e){const t=n=>e.target.closest(`[data-${n}]`)?.dataset[n],s={recap:"recapMode",tlscope:"tlScope",pmetric:"profileMetric"};for(const[n,i]of Object.entries(s)){const r=t(n);if(r)return a[i]=r,H(a.state),Ie(n==="pmetric")}if(t("prange"))a.profileRange=Number(t("prange")),H(a.state),Ie(!0);else if(t("annotate")){const n=e.target.closest("[data-annotate]");D(a.state?.desk?.theme||0,!0),await y("annotate_timeline",{entry_id:Number(n.dataset.annotate),label:n.dataset.alabel})}else t("tlid")?(a.selectedTlId=Number(t("tlid")),H(a.state)):t("apps")==="open"?(a.setPage="camera",document.querySelector('[data-nav="settings"]').click()):t("apps")?(a.allApps=t("apps")==="all",H(a.state)):t("cam")&&await he(e,{dispatch:y},()=>{})}function Ie(e){e&&document.querySelectorAll(".bar24").forEach(t=>ne(t,"grow"))}const Ve=(e,t,s)=>`已有 ${e?.samples||0} ${s}${(e?.samples||0)<(e?.min_samples||t)?`，到 ${e?.min_samples||t} 次后启用`:""}`,xt=["scenes","check","timing","learn"];function Et(e){const t=document.getElementById("view-analytics"),s=f=>`<section class="desk-card" data-insight="${f}"></section>`;t.querySelector(".analytics-grid")||(t.innerHTML=`<div class="analytics-grid">
      <div class="analytics-col">${["recap","timeline","apps"].map(s).join("")}</div>
      <div class="analytics-col">${["hours",...xt].map(s).join("")}</div>
    </div>`),H(e);const{timing_rows:n=[],scenes:i={},checkin:r}=e.analytics,{rows:o=[]}=e.camera?.apps||{},c=[t.clientWidth,e.config.camera,o.length>1&&Math.min(o.length,6),r?.count>0,n.length,Object.keys(i).length>>2].join();c!==a.columns&&(a.columns=c,na(t))}function na(e){const t=[...e.querySelectorAll(".analytics-col")],s=xt.map(u=>e.querySelector(`[data-insight="${u}"]`)),n=t[0].offsetLeft===t[1].offsetLeft,i=u=>u.offsetHeight&&u.offsetHeight+14,[r,o]=t.map(u=>[...u.children].filter(g=>!s.includes(g)).reduce((g,p)=>g+i(p),0)),c=u=>Math.abs(r-o+s.reduce((g,p,m)=>g+(u&1<<m?i(p):-i(p)),0)),f=[...Array(2**s.length).keys()],d=n?0:f.reduce((u,g)=>c(g)<c(u)?g:u);s.forEach((u,g)=>t[d&1<<g?0:1].append(u))}function ia(e){return`
    <div class="desk-head">
      <h3>什么时候提醒，你更愿意休息</h3>
      <small>以后会优先选这些时候</small>
    </div>
    <table class="data-table">
      <thead><tr><th>时机</th><th>愿意休息</th><th>提醒过</th><th>最早什么时候提醒</th></tr></thead>
      <tbody>
        ${(e.analytics.timing_rows||[]).map(s=>`<tr>
              <td>${E(s.label)}</td>
              <td><b>${Math.round((s.posterior??0)*100)}%</b></td>
              <td>${s.resolved||0} 次</td>
              <td>${s.trigger==="threshold"||s.pre_due_gate>1?"到时间再提醒":`负荷到 ${Math.round((s.pre_due_gate??.85)*100)}%`}</td>
            </tr>`).join("")}
      </tbody>
    </table>`}function oa(e){const t=e.analytics.ml||{};return`
    <div class="desk-head">
      <h3>软件学到了什么</h3>
      <small>${E(t.mode||"只学习，不改变提醒")}</small>
    </div>
    <div class="ml-card-item">
      <b>你会不会接受提醒</b> · ${Ve(t.accept,20,"次回应")}
      <div class="scene-sub">${t.accept?.accuracy!=null?`猜对了 ${Math.round(t.accept.accuracy*100)}%`:"记录够了才会开始判断"}</div>
    </div>
    <div class="ml-card-item">
      <b>你适合多久休息一次</b> · ${Ve(t.threshold,15,"次休息")}
      <div class="scene-sub">建议间隔为你设定时间的 ${Math.round((t.last_threshold_mult??1)*100)}%</div>
    </div>
    <div class="ml-card-item">
      <b>你在做什么</b> · 你确认或改过 ${t.task?.samples||0} 段
      <div class="scene-sub">认错时，在使用时间线里点那一段就能改</div>
    </div>`}function da(e){const t=C(e.desk.theme),s=Object.entries(e.analytics.scenes||{}).map(([i,r])=>[i,Object.values(r).reduce((o,c)=>o+c,0)]).filter(([,i])=>i>=30).sort((i,r)=>r[1]-i[1]),n=s[0]?.[1]||1;return`<div class="desk-head"><h3>今天的时间花在哪</h3><small>按天保存，只存时长</small></div>
    ${s.length?`<div class="scene-time">${s.map(([i,r])=>`<span>${ht(i)} ${E(i)}</span><div class="tl-bar-track"><div class="tl-bar-fill" style="width:${Math.max(3,r/n*100).toFixed(0)}%;background:${me(t,i)}"></div></div><b>${mt(r)}</b>`).join("")}</div>`:'<div class="scene-sub">用上几分钟后，这里会列出每种场景的时长。</div>'}`}function ca(e){const t=e.analytics.checkin;if(!t)return"";const s=Math.max(1,...t.table.flat()),n=["不累","有点累","很累"];return`<div class="desk-head"><h3>负荷估得准不准</h3><small>偶尔问一句「眼睛累吗」来核对</small></div>
    <div class="scene-sub">${t.ready?`估算和你的感受对得上 <b>${Math.round((t.match??0)*100)}%</b>，只看时长是 ${Math.round((t.time_match??0)*100)}%。${(t.match??0)>(t.time_match??0)+.03?"看画面和操作确实更准。":"目前还没比只看时长更准。"}${Math.abs(t.gain-1)>=.05?`画面的影响已按你调到 ${Math.round(t.gain*100)}%。`:""}`:`已回答 ${t.count} 次，满 ${t.need} 次后告诉你准不准。`}</div>
    ${t.count?`<div class="check-grid"><span></span>${n.map(r=>`<span>${r}</span>`).join("")}${["估算：轻","估算：中","估算：重"].map((r,o)=>`<span>${r}</span>${t.table[o].map((c,f)=>`<span class="cell ${o===f?"hit":""}" style="--v:${Math.round(c/s*46)}">${c||"·"}</span>`).join("")}`).join("")}</div><div class="scene-sub" style="margin-top:6px;">落在框里的越多，说明估得越准。</div>`:""}`}const Bt=[["remind","提醒与休息","M12 7v5l3.500 2M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 0 0 0-17"],["look","外观","M4 5.500h16v13H4zM4 16l4.500-5 3.500 4 2.500-2.500L20 17M15.500 9.200h.01"],["screen","屏幕","M3.500 5h17v11.500h-17zM9 20h6M12 16.500V20"],["camera","摄像头","M3.500 7h11.500v10H3.500zM15 11l5.500-3v8L15 13"],["apps","应用","M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM16.500 13.500v6M13.500 16.500h6"],["general","通用","M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"]];function la(e){a.setPage=Bt.some(([t])=>t===e)?e:"remind",document.querySelectorAll("[data-set-page]").forEach(t=>t.setAttribute("aria-selected",t.dataset.setPage===a.setPage)),document.querySelectorAll(".set-page").forEach(t=>t.classList.toggle("hidden",t.id!==`set-${a.setPage}`))}const Ke=()=>document.querySelectorAll("[data-needs]").forEach(e=>{const t=document.getElementById(`cfg-${e.dataset.needs}`);t&&(e.inert=!t.checked)});async function It(e){const t=await T("get_startup_status");!t||!t.status||(a.macStartupStatus=t.status,t.status!==e?.startup_status&&await y("sync_startup",{status:t.status,error:""}))}async function Lt(e){const t=await T("set_startup_enabled",{enabled:e});if(!t)return;a.macStartupStatus=t.status||"";const s=t.error?"macOS 没有允许修改开机启动项":"";await y("sync_startup",{startup:e,status:a.macStartupStatus,error:s}),s?G(s):e&&a.macStartupStatus==="requiresApproval"?G("需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动"):G("已自动保存")}function N(e){const t=document.getElementById("view-settings"),s=e.config||{},n=e.sound_presets||[],i=C(e.desk?.theme),r=O(e),o=be(e),c=a.macStartupStatus||e.startup_status||"",f=r&&!!s.startup&&!!c&&c!=="enabled",d=r&&c?c==="enabled":!!s.startup,u=r?e.startup_error||(c==="requiresApproval"?"需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动":f?"你在系统设置里关闭了开机自启，软件不会自动重新打开。如需恢复，请重新勾选或在系统设置中开启":"安静地待在菜单栏，上次开着的摆件会回到原来的位置"):e.startup_error||"安静地待在托盘，上次开着的摆件会回到原来的位置",g=(l,v,h,b,_,L,P="",I="")=>`
    <div class="form-row">
      ${I?`<div><div>${v}</div><div class="scene-sub">${I}</div></div>`:`<span>${v}</span>`}
      <div class="stepper">
        <button type="button" class="step-btn" data-step="${l}" data-delta="${-L}">−</button>
        <input type="number" id="cfg-${l}" value="${h}" min="${b}" max="${_}" step="${L}" />
        <button type="button" class="step-btn" data-step="${l}" data-delta="${L}">+</button>
        ${P?`<span class="scene-sub" style="min-width:22px;">${P}</span>`:""}
      </div>
    </div>`,p=(l,v,h,b="")=>`
    <div class="form-row">
      <div><div>${v}</div>${b?`<div class="scene-sub">${b}</div>`:""}</div>
      <input type="checkbox" id="cfg-${l}" ${h?"checked":""} />
    </div>`,m=(l,v)=>`<div class="set-page ${a.setPage===l?"":"hidden"}" id="set-${l}" role="tabpanel" aria-labelledby="set-tab-${l}">${v}</div>`;t.innerHTML=R(`
    <aside class="set-side">
      <div class="set-nav" role="tablist" aria-label="设置分类">
        ${Bt.map(([l,v,h])=>`<button type="button" role="tab" id="set-tab-${l}" aria-controls="set-${l}" aria-selected="${a.setPage===l}" data-set-page="${l}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${h}"/></svg><span>${v}</span></button>`).join("")}
      </div>
      <div class="set-extra">
        <div class="seg-picker" role="group" aria-label="界面语言">${Ze.map(([l,v])=>`<button type="button" data-lang-pick="${l}" class="${l===Me()?"active":""}" translate="no" lang="${l}">${v}</button>`).join("")}</div>
        <button type="button" class="btn-ghost" id="btn-tour">新手教程</button>
        <span class="scene-sub">改动会自动保存</span>
      </div>
    </aside>
    <div class="set-main">
    ${m("remind",`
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
            <div><div>番茄钟专注时的休息提醒</div><div class="scene-sub">智能：先不打扰，负荷超过平时两倍才提醒。到了番茄钟自己的休息，不会再另外提醒</div></div>
            <select id="cfg-pom_remind">
              ${ft.map(([l,v])=>`<option value="${l}" ${(s.pom_remind||"smart")===l?"selected":""}>${v}</option>`).join("")}
            </select>
          </div>
        </section>
        <section class="desk-card">
          <div class="desk-head"><h3>声音</h3></div>
          ${p("sound","播放提示音",s.sound!==!1)}
          <div class="form-row" data-needs="sound">
            <div><div>提示音色</div><div class="scene-sub">每个主题各记一种，当前是「${Se[i].name}」</div></div>
            <div style="display:flex;gap:6px;align-items:center;">
              <select id="cfg-sound_preset">
                ${n.map(l=>`<option value="${l.code}" ${s.sound_preset===l.code?"selected":""}>${E(l.label)}</option>`).join("")}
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
          ${p("pre_due","快到时间时，趁你停手提醒",s.pre_due!==!1,"比如刚切换窗口、停下打字或暂停视频")}
          ${p("auto_end_rest","休息够了，回来操作就自动结束",s.auto_end_rest!==!1)}
          ${p("post_game","游戏结束后建议休息",s.post_game!==!1)}
          ${p("game_cue","玩游戏时，等你停手再提醒",!!s.game_cue,"到时间后，停手 10 秒就弹卡片，最多等 3 分钟；关掉就到点直接弹")}
          ${p("hourly_adapt","在你最费眼的时段提前提醒",!!s.hourly_adapt)}
          ${p("checkin","偶尔问一句「眼睛累吗」",s.checkin!==!1,"一天最多两次，用来检查负荷估得准不准")}
          ${p("ml_assist","根据过往习惯调整提醒",!!s.ml_assist,"关闭时只学习，不改变提醒")}
        </section>
      </div>`)}
    ${m("look",`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>外观主题</h3><small>切换界面与桌面摆件风格</small></div>
        <div class="theme-gallery">
        ${et.map(l=>`
          <button type="button" class="theme-card ${i===l.id?"active":""}" data-theme-pick="${l.id}">
            <div class="theme-swatch-bar">
              <span style="flex:1.2;background:${l.heroBg}"></span>
              <span style="flex:1;background:${l.swatch}"></span>
              <span style="flex:1;background:${l.swatch2}"></span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b>${l.name}</b>
              <span class="scene-sub">${pe[l.id].length>1?`${pe[l.id].length} 处景色`:l.mode}</span>
            </div>
            <span class="scene-sub">${l.desc}</span>
          </button>`).join("")}
        </div>
      </section>
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>主页布局</h3></div>
        <div class="layout-row">
        ${Ys.map(([l,v,h])=>`
          <button type="button" class="layout-card ${(s.home_layout||"even")===l?"active":""}" data-layout-pick="${l}">
            <span class="layout-sketch sketch-${l}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <span><b>${v}</b><span class="scene-sub">${h}</span></span>
          </button>`).join("")}
        </div>
      </section>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>景色</h3></div>
          ${p("sky","景色随日出日落变化",s.sky!==!1,e.sky?`今天日出 ${Ne(e.sky.local.rise)}，日落 ${Ne(e.sky.local.set)}`:"")}
          ${p("ui_sky","界面配色跟着景色的时间变",s.ui_sky!==!1,"景色到了夜里，界面也换成深色；清晨和黄昏稍微偏暖")}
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
          ${p("pet","显示小动物",s.pet!==!1,"你坐久了它会打哈欠，你休息时它也睡")}
          ${p("motion","播放动画",s.motion!==!1,"关闭后背景、摆件和切换效果都会静止")}
          <div class="form-row" data-needs="motion">
            <div><div>动画帧率</div><div class="scene-sub">越高越顺，也越耗电</div></div>
            <select id="cfg-fps">${Yt.map(l=>`<option value="${l}" ${(s.fps||60)===l?"selected":""}>${l} 帧</option>`).join("")}</select>
          </div>
          ${p("dim_rest","闭眼休息时调暗界面",s.dim_rest!==!1)}
        </section>
      </div>`)}
    ${m("screen",`
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>画面分析</h3></div>
          ${p("visual_trial","把画面内容计入负荷",s.visual_trial!==!1,"看小字、画面偏亮时会早些提醒；不保存截图")}
          <div data-needs="visual_trial">
            ${g("visual_percent","画面对计时的影响",s.visual_percent??100,0,150,10,"%")}
          </div>
          <div class="form-row">
            <div><div>屏幕亮度</div><div class="scene-sub">${r?"Mac 版读不到屏幕亮度，保持未知，可以自己选一档":e.signals.backlight_read!=null?`读到${e.signals.monitors>1?"主屏":"当前屏幕"}是 ${Math.round(e.signals.backlight_read*100)}%${e.signals.monitors>1?"。其他屏幕按同样亮来算，请把它们调到看起来差不多亮":""}`:"这块屏幕读不到亮度，可以自己选一档"}</div></div>
            <select id="cfg-backlight">${[["auto",r?"保持未知":"自动读取"],["low","偏暗"],["mid","适中"],["high","偏亮"]].map(([l,v])=>`<option value="${l}" ${(s.backlight||"auto")===l?"selected":""}>${v}</option>`).join("")}</select>
          </div>
          ${p("capture_games","玩游戏时也分析画面",!!s.capture_games)}
          ${p("game_kind","猜游戏类型（测试）",s.game_kind!==!1,"只统计按键属于哪一类，不记录按了什么；目前不影响提醒")}
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>自动调暗屏幕</h3><small id="dim-now"></small></div>
          ${p("auto_dim","屏幕太亮时，慢慢调暗",!!s.auto_dim,r?"晚上画面偏亮时才调，白天不调。开头很慢，再渐渐加快。所有显示器一起变，系统截图和录屏也会跟着变暗":"晚上画面偏亮时才调，白天不调。开了摄像头，就看画面比房间亮多少。开头很慢，再渐渐加快")}
          ${r?"":`<div class="form-row">
            <div>调暗方式</div>
            <select id="cfg-dim_by">${[["picture","软件调光"],["lamp","屏幕调光"]].map(([l,v])=>`<option value="${l}" ${(s.dim_by||"picture")===l?"selected":""}>${v}</option>`).join("")}</select>
          </div>
          <dl class="dim-ways scene-sub">
            <div><dt>软件调光</dt><dd>把画面变暗，不动显示器的设置，没有次数限制。所有显示器一起变，有些截图和录屏也会变暗，有的显示器上文字周围会有亮点</dd></div>
            <div><dt>屏幕调光</dt><dd>直接调低显示器自己的亮度，白底更干净，每台按自己的画面分开调，但要每台都支持</dd><dd>有的显示器会记住每次亮度改动，次数太多，以后可能存不住设置，但不会伤屏幕。所以屏幕调光会尽量少调，当天调得太多时，亮度先停几个小时不变</dd></div>
          </dl>`}
          <div class="scene-sub" id="dim-guess" style="margin:8px 0;" hidden></div>
          ${g("dim_max","最多调暗",s.dim_max??30,10,50,5,"%")}
          <div data-needs="auto_dim">
            ${p("dim_games","玩游戏和全屏时也调",!!s.dim_games,r?"游戏和全屏视频时也会盖上暗色层，需要原画色彩或低干扰时建议关闭":"用软件调光时，画面可能会晚约 0.01 秒出现，玩拼反应的游戏最好别开")}
          </div>
          <div class="form-row">
            <div><div>先看看效果</div><div class="scene-sub">调到最暗，几秒后自动恢复</div></div>
            <button type="button" class="btn-ghost" id="btn-dim-try">试一下</button>
          </div>
        </section>
      </div>`)}
    ${m("camera",Jt(e,{stepField:g,checkField:p}))}
    ${m("apps",`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>单独设置应用</h3><small>类型认错时直接指定，点亮的就是在这个应用里关掉的</small></div>
        <div id="off-list"></div>
        <div class="kind-add">
          <input type="text" class="field-input" id="off-app" list="off-apps" maxlength="120" placeholder="${r?"选择或输入应用名":"选择或输入程序名"}" />
          <datalist id="off-apps">${a.apps.map(l=>`<option value="${E(r?Z(l,o):l)}"></option>`).join("")}</datalist>
          <button type="button" class="btn-ghost" id="btn-off-add">添加</button>
        </div>
        ${a.apps.length?`<div class="scene-sub" style="margin:10px 0 6px;">正在运行，点一下加入：</div>
               <div class="chip-row">
                 ${a.apps.slice(0,10).map(l=>`<button type="button" class="chip-toggle" data-off-add="${E(l)}">+ ${Te(E(r?Z(l,o):l))}</button>`).join("")}
               </div>`:""}
        <details class="set-more"><summary>这些开关是什么意思</summary>
          <div class="scene-sub">不提醒：不弹提醒，也不响提示音。不检测：不分析画面，也不猜你在做什么，用眼时间照常算。不调亮度：用它时屏幕保持原样，适合修图和看电影。摄像头：开会或直播要用时，让给那个应用。</div>
          <div class="scene-sub">指定类型后不再猜，全屏打字也不会当成游戏。浏览器里什么页面都有，最好别指定。</div>
        </details>
      </section>`)}
    ${m("general",`
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>启动</h3></div>
          ${p("startup",r?"登录时自动启动":"开机时自动启动",d,u)}
          ${r&&(f||c==="requiresApproval")?'<div class="form-row"><span></span><button type="button" class="btn-ghost" id="btn-open-login-items">打开登录项设置</button></div>':""}
        </section>
        ${r?"":Cs(s,p)}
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
  `),Ke(),Pt(s),jt(e),ct(e),ge(),t.querySelectorAll("select").forEach(l=>{l.addEventListener("wheel",v=>v.preventDefault(),{passive:!1})});const w=()=>Y({sound_preset:document.getElementById("cfg-sound_preset").value,volume:Number(document.getElementById("cfg-volume").value)},"start",{force:!0});document.getElementById("cfg-sound_preset").addEventListener("change",l=>{w(),y("desk_set_sound",{preset:l.target.value})}),t.onchange=async l=>{if(Ke(),l.target.dataset.kindOf)return va(l.target.dataset.kindOf,l.target.value);const v=l.target.dataset.offEye;if(v)return ee(v,[...(a.state.config.app_off?.[v]||[]).filter(h=>!h.startsWith("camera")),...l.target.value?[l.target.value]:[]]);if(r&&l.target.id==="cfg-startup"){await Lt(l.target.checked),N(a.state);return}l.target.id.startsWith("cfg-")&&l.target.id!=="cfg-sound_preset"&&Ge()},document.getElementById("off-app").addEventListener("keydown",l=>{l.key==="Enter"&&!l.isComposing&&document.getElementById("btn-off-add").click()}),t.onclick=async l=>{const v=l.target.closest("[data-theme-pick]");if(v){const $=Number(v.dataset.themePick);Xe($);const j=(await ae("desk_set_theme",{theme:$}))?.state||await te();fa(l,()=>{V(j),N(j)});return}const h=l.target.closest("[data-lang-pick]");if(h)return Mt(h.dataset.langPick);if(l.target.closest("#btn-tour"))return Tt();if(Os(l))return;const b=l.target.closest("[data-set-page]");if(b)return b.dataset.setPage===a.setPage?void 0:(a.armed&&we(""),la(b.dataset.setPage),document.querySelector(".view-scroll").scrollTop=0,ne(document.getElementById(`set-${a.setPage}`),"view-enter"),S(a.state?.desk?.theme||0));const _=l.target.closest("[data-layout-pick]");if(_){const $=await y("save_config",{config:{home_layout:_.dataset.layoutPick}});return N($?.state||a.state)}const L=l.target.closest("[data-step]");if(L){const $=document.getElementById(`cfg-${L.dataset.step}`);$&&($.value=String(Math.max(Number($.min),Math.min(Number($.max),Number($.value)+Number(L.dataset.delta)))),S(a.state?.desk?.theme||0),clearTimeout(a.stepTimer),a.stepTimer=setTimeout(Ge,400));return}if(await he(l,{state:()=>a.state,dispatch:y},()=>N(a.state)))return;const P=l.target.closest("[data-off-switch]");if(P){const $=P.closest("[data-off-of]").dataset.offOf,M=a.state.config.app_off?.[$]||[],j=P.dataset.offSwitch;return S(a.state?.desk?.theme||0),ee($,M.includes(j)?M.filter(K=>K!==j):[...M,j])}const I=l.target.closest("[data-off-drop]");if(I)return ee(I.dataset.offDrop,null);const x=l.target.closest("[data-off-add]");if(x)return Ye(x.dataset.offAdd);if(l.target.closest("#btn-off-add")){const $=document.getElementById("off-app");$.value.trim()&&await Ye($.value.trim())&&($.value="");return}if(l.target.closest("#btn-open-login-items"))return void T("open_login_items_settings");if(l.target.closest("#btn-widget-reset"))return void T("reset_widget");if(l.target.closest("#btn-dim-try"))return void y("preview_dim");if(l.target.closest("#btn-test-sound")){w();return}const B=l.target.closest("[data-reset]");if(B){const $=B.dataset.reset,M=a.armed===$;if(we(M?"":$),!M)return;const j=await y($);N(j?.state||a.state),G(Le[$].done);return}a.armed&&we("")}}function Ue(){const e=it();document.title=e,T("set_words",{titles:{main:e,widget:`${e} · ${k("桌面摆件")}`,cue:`${e} · ${k("提醒")}`},menu:[k("打开主界面"),k("显示 / 隐藏桌面摆件"),k("重置摆件位置"),k("退出{a}",{a:e})]})}function Ce(e){document.querySelectorAll("[data-nav]").forEach(t=>t.classList.toggle("active",t.dataset.nav===e));for(const t of["main","analytics","settings"])document.getElementById(`view-${t}`).classList.toggle("hidden",t!==e)}function ra(){document.querySelector(".vista-view [data-close]")?.click(),a.view!=="main"&&(Ce(a.view="main"),ne(document.getElementById("view-main"),"view-enter")),document.querySelector(".view-scroll").scrollTop=0}function ua(){try{const e=JSON.parse(sessionStorage.back||"null");return delete sessionStorage.back,e}catch{return null}}async function Mt(e,t=""){if(e!==Me()){try{sessionStorage.back=JSON.stringify({view:a.view,page:a.setPage,step:t,top:document.querySelector(".view-scroll").scrollTop,look:{...document.body.dataset}})}catch{}await ae("save_config",{config:{lang:e}}),cs(e)}}async function St(){return!O(a.state)||!a.inTauri?!0:!!await T("request_screen_permission")}function Tt(e=0){document.querySelector('[data-nav="main"]').click(),a.opened=a.state.config.home_layout==="immerse",ie(),qs({state:()=>a.state,dispatch:y,lang:Mt,setStartup:Lt,requestScreenPermission:St,widget:async t=>{a.inTauri&&await T("toggle_widget",{open:t}),await y("desk_widget_config",{widget_open:t})}},e)}function ma(){const e=o=>document.getElementById(`cfg-${o}`),t=o=>{const c=e(o);if(!c)return;const f=Math.round(Number(c.value))||Number(c.min);return Number(c.value=String(Math.max(Number(c.min),Math.min(Number(c.max),f))))},s=["startup","sky","ui_sky","pet","checkin","game_kind","pre_due","auto_end_rest","post_game","game_cue","hourly_adapt","ml_assist","sound","dim_rest","motion","visual_trial","capture_games","auto_dim","dim_games","camera_auto","camera_tips","camera_scene","camera_apps","update_check"],n={};for(const o of s){if(o==="startup"&&O(a.state))continue;const c=e(o);c&&(n[o]=c.checked)}for(const o of["strategy","pom_remind","zone","backlight","dim_by","widget_fullscreen"]){const c=e(o);c&&(n[o]=c.value)}for(const o of["max_break_s","effective_break_s","visual_percent","volume","dim_max","near_cm"]){const c=t(o);c!==void 0&&(n[o]=c)}e("fps")&&(n.fps=Number(e("fps").value));const i=t("adaptive_min");i!==void 0&&(n.adaptive_s=i*60,n.fixed_s=i*60);const r=t("return_prompt_min");return r!==void 0&&(n.return_prompt_s=r*60),n}async function Ge(){clearTimeout(a.stepTimer);const e=a.state?.config||{},t=Object.fromEntries(Object.entries(ma()).filter(([n,i])=>JSON.stringify(i)!==JSON.stringify(e[n])));if(!Object.keys(t).length)return;const s=await y("save_config",{config:t});G(s?.ok===!1?"没有保存成功，请再试一次":s?.state?.startup_error||"已自动保存")}function G(e){const t=document.getElementById("settings-save-msg");t.textContent=k(e),t.classList.add("on"),clearTimeout(a.noteTimer),a.noteTimer=setTimeout(()=>t.classList.remove("on"),1800)}const pa=[["","摄像头照常"],["camera","在前台时关摄像头"],["camera_open","开着就关摄像头"]],ga=[["remind","不提醒"],["watch","不检测"],["dim","不调亮度"]];async function Ct(e,t){const s=await y(e,t);return G(s?.ok===!1?"这个程序名用不了":"已自动保存"),Pt(a.state?.config),s?.ok!==!1}async function va(e,t){return a.state?.config?.app_off?.[e]||await y("set_app_off",{app:e,off:[]}),Ct("set_app_kind",{app:e,kind:t})}const ee=(e,t)=>Ct("set_app_off",{app:e,off:t});function Ye(e){if(O(a.state)){const s=String(e||"").trim();if(!s)return!1;const n=s.toLowerCase(),i=be(a.state),o=Object.entries(i).find(([,c])=>c.toLowerCase()===n)?.[0]||n;return ee(o,a.state?.config?.app_off?.[o]||[])}const t=e.toLowerCase().replace(/^[^.]+$/,"$&.exe");return ee(t,a.state?.config?.app_off?.[t]||[])}function Pt(e){const t=e?.app_kinds||{},s=e?.app_off||{},n=O(a.state),i=be(a.state),r=ga;document.getElementById("off-list").innerHTML=R([...new Set([...Object.keys(t),...Object.keys(s)])].sort((o,c)=>n?Z(o,i).localeCompare(Z(c,i)):o.localeCompare(c)).map(o=>{const c=n?Z(o,i):o;return`
      <div class="form-row app-row" data-off-of="${E(o)}">
        <span class="kind-name">${Te(E(c))}</span>
        <span class="kind-set">
          <select data-kind-of="${E(o)}" aria-label="${E(c)} 的类型"><option value="">自动判断类型</option>${(a.state?.scene_choices||[]).map(f=>`<option value="${f}" ${f===t[o]?"selected":""}>${f}</option>`).join("")}</select>
          ${r.map(([f,d])=>`<button type="button" class="chip-toggle ${s[o]?.includes(f)?"on":""}" data-off-switch="${f}" aria-pressed="${!!s[o]?.includes(f)}">${d}</button>`).join("")}
          <select data-off-eye="${E(o)}" aria-label="用这个应用时的摄像头">${pa.map(([f,d])=>`<option value="${f}" ${(s[o]?.find(u=>u.startsWith("camera"))||"")===f?"selected":""}>${d}</option>`).join("")}</select>
          <button type="button" class="btn-ghost" data-off-drop="${E(o)}" aria-label="从名单里去掉 ${E(c)}">×</button>
        </span>
      </div>`}).join(""))}function jt(e){const t=document.getElementById("dim-now");if(t&&e.dim){t.textContent=Zt(e.dim)+es(e.dim);const s=document.getElementById("dim-guess");s.textContent=ts(e.dim),s.hidden=!s.textContent}}const Le={reset_config:{label:"恢复默认设置",ask:"计时、提醒、声音、动画和氛围会回到默认值，开机启动不变。习惯记录、统计、待办、便签、主题、单独设置的应用和屏幕分析授权都会保留。",done:"已恢复默认设置"},reset_learning:{label:"重置习惯记录",ask:"软件学到的提醒偏好和活动偏好会清空，无法撤销。设置不变。",done:"已重置习惯记录"}};function we(e){a.armed=e,document.querySelectorAll("[data-reset]").forEach(t=>{const s=t.dataset.reset===e;t.classList.toggle("is-danger",s),t.textContent=k(s?"确定，继续":Le[t.dataset.reset].label)}),document.getElementById("reset-note").textContent=k(Le[e]?.ask||"")}function fa(e,t){if(document.body.classList.contains("no-motion")||matchMedia("(prefers-reduced-motion: reduce)").matches||a.revealing||!document.startViewTransition)return t();a.revealing=!0;const{clientX:n,clientY:i}=e,r=Math.hypot(Math.max(n,innerWidth-n),Math.max(i,innerHeight-i)),o=document.startViewTransition(t);o.finished.finally(()=>a.revealing=!1),o.ready.then(()=>document.documentElement.animate({clipPath:[`circle(0 at ${n}px ${i}px)`,`circle(${r}px at ${n}px ${i}px)`]},{duration:620,easing:"cubic-bezier(.4,0,.2,1)",pseudoElement:"::view-transition-new(root)"})).catch(()=>{})}function V(e){if(!e||Kt(e.config))return;a.state=e;const t=!!e.live.rest;t&&a.resting===!1&&ra(),a.resting=t;const s=C(e.desk?.theme),n=e.desk?.sound!==!1;if(ot(n),e.last_toast&&e.last_toast.id>a.lastToastId&&(a.lastToastId=e.last_toast.id,e.last_toast.sound&&e.config?.sound!==!1&&Y(e.config,e.last_toast.sound)),a.inTauri){Ut(e);const i=e.live.prompt?`p:${e.live.prompt.key}:${e.live.prompt.escalation}`:e.live.pending_return?`r:${e.live.pending_return.away_s}`:e.desk.card?`b:${e.desk.card}`:e.live.checkin?"c":e.camera?.hold==="ask"?"a":e.camera?.tip?`t:${e.camera.tip.id}`:"";i!==a.lastCueKey&&(a.lastCueKey=i,i&&dt({type:"cue"}),T("show_cue",{show:!!i}))}document.hidden&&O(e)||(document.body.classList.toggle("no-motion",e.config?.motion===!1),Gt(e.config?.fps),jt(e),ct(e),ie(e),a.theme!==s&&(a.theme=s,Hs(document.getElementById("ambient"),s)),document.body.dataset.theme=String(s),document.getElementById("brand-badge").textContent=Se[s].badge,document.getElementById("btn-sound-toggle").textContent=n?"🔊":"🔇",Js(e),wt(e),a.view==="analytics"?Et(e):H(e))}async function ha(){Nt(),Ht(ms);const e=ua();e&&Object.assign(document.body.dataset,e.look),Vs(),e&&(Ce(a.view=e.view),a.setPage=e.page),a.inTauri=await Je(),Ue(),a.inTauri&&T("fit_main",{ratio:window.devicePixelRatio||1}),window.addEventListener("resize",()=>a.state&&H(a.state)),new ResizeObserver(ye).observe(document.getElementById("quick-note").closest(".desk-card")),document.body.classList.toggle("asleep",document.hidden),document.addEventListener("visibilitychange",()=>{document.body.classList.toggle("asleep",document.hidden),document.hidden?bt():a.state&&O(a.state)&&V(a.state)}),Rt(()=>C(a.state?.desk?.theme)),await Wt(),Ue();const t=new URLSearchParams(window.location.search);let s=await te();if(t.has("theme")){const o=await ae("desk_set_theme",{theme:C(t.get("theme"))});o?.state&&(s=o.state)}if(V(s),a.inTauri){O(s)&&await It(s),s?.desk?.widget_open&&T("toggle_widget",{open:!0});const{listen:o}=await Qe(async()=>{const{listen:c}=await import("./event-BpJs8Uy7.js");return{listen:c}},__vite__mapDeps([0,1]),import.meta.url);o("widget-visible",c=>a.state?.desk.widget_open!==c.payload&&y("desk_widget_config",{widget_open:c.payload}))}As(()=>a.state?.config?.update_check===!0);let n=t.get("view"),i=t.get("tour")??(s?.config?.toured===!1?0:"");if(e)i=e.step,e.view==="settings"&&s&&(a.apps=await nt(),N(s)),document.querySelector(".view-scroll").scrollTop=e.top;else if(n){const o=document.querySelector(`[data-nav="${n}"]`);o&&o.click()}i!==""&&s&&Tt(Number(i)||0);const r=async()=>{const o=await te();V(o),a.stopTicker&&a.tickerUsesWorker!==O(o)&&(a.stopTicker(),a.tickerUsesWorker=O(o),a.stopTicker=Pe(r,1e3,a.tickerUsesWorker))};Dt(o=>{o.type==="changed"&&r(),!(o.type!=="calibrate"||document.querySelector(".tour"))&&(a.setPage="camera",document.querySelector('[data-nav="settings"]').click(),Ft({state:()=>a.state,dispatch:y},()=>N(a.state)))}),a.tickerUsesWorker=O(s),a.stopTicker=Pe(r,1e3,a.tickerUsesWorker)}ha();
