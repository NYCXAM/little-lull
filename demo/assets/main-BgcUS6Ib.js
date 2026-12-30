const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./event-Cs6lN1fb.js","./core-BUhCcD2K.js"])))=>i.map(i=>d[i]);
import{i as Ne,k as j,_ as ut,x as I,R as Xt,y as S,c as C,z as Jt,A as Be,B as mt,n as A,p as ie,L as pt,C as Ie,G as gt,t as O,D as L,j as W,E as ft,F as oe,W as Se,S as ue,H as He,P as vt,I as Re,J as De,K as We,N as Ve,s as Qt,u as Zt,w as es,a as ts,f as me,m as ge,M as ht,o as ss,O as as,b as Ke,Q as bt,U as ns,V as is,d as os,g as yt,h as ds,X as kt,Y as cs,q as $t,l as ls,Z as wt,$ as fe,a0 as rs,a1 as us,a2 as ms,a3 as Fe,a4 as ps,a5 as gs,a6 as $e,r as Q,a7 as fs,a8 as vs,a9 as hs,aa as _t,ab as q,ac as J,ad as bs,ae as ys,af as ks,ag as Et,ah as $s,ai as R,aj as se,ak as ws,al as _s,am as Es,e as xs,an as Ge,ao as Ye,ap as Bs,aq as ke,ar as Is,as as Ss,v as Ls}from"./audio-CUjMXpKE.js";import{a as pe,M as Ae,s as xt,b as Bt,m as It,c as Ms,d as Ts,e as Ps,f as js,g as As,r as Cs,p as Os,h as qs,P as zs,i as Ns}from"./sortable-CkamRfgX.js";const Z=400,te=140,Hs=[255,253,245],Xe=.6,Te=e=>(e/=255)<=.04045?e/12.92:((e+.055)/1.055)**2.4,Je=([e,t,s])=>.2126*Te(e)+.7152*Te(t)+.0722*Te(s),Rs=(e,t)=>{const s=Je(e),n=Je(t);return(Math.max(s,n)+.05)/(Math.min(s,n)+.05)},Ds=e=>[0,1,2].map(t=>Math.round(e.reduce((s,n)=>s+n[t],0)/e.length*.45));function Ws(e,t,s){for(let n=0;n<Xe;n+=.03)if(e.filter(c=>Rs(Hs,c.map((o,r)=>o+(t[r]-o)*n))<s).length<=e.length*.06)return n;return Xe}async function Fs(e){const t=e.cloneNode(!0);t.setAttribute("xmlns","http://www.w3.org/2000/svg"),t.setAttribute("width",Z),t.setAttribute("height",te),t.insertAdjacentHTML("afterbegin","<style>.beacon-flash{opacity:0}</style>");const s=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(t)],{type:"image/svg+xml"}));try{const n=new Image;n.src=s,await n.decode();const i=Object.assign(document.createElement("canvas"),{width:Z,height:te}).getContext("2d",{willReadFrequently:!0});return i.drawImage(n,0,0,Z,te),i.getImageData(0,0,Z,te).data}finally{URL.revokeObjectURL(s)}}function Us(e,t,s){const n=document.createRange();n.selectNodeContents(e);const i=n.getBoundingClientRect(),c=t.getScreenCTM()?.inverse();if(!c||!i.width)return[];const o=(u,g)=>[(u*c.a+c.e)*Z/800,(g*c.d+c.f)*te/280],[r,m]=o(i.left-3,i.top),[d,p]=o(i.right+3,i.bottom),f=[];for(let u=Math.max(0,Math.floor(m));u<=Math.min(te-1,p);u++)for(let g=Math.max(0,Math.floor(r));g<=Math.min(Z-1,d);g++){const k=(u*Z+g)*4;f.push([s[k],s[k+1],s[k+2]])}return f}function Vs(e,t){let s="",n=null,i=0;async function c(o=s){const r=++i,m=e.querySelector(".hero-svg");if(!(!m||!e.offsetWidth)){if(o!==s||!n){const d=await Fs(m).catch(()=>null);if(r!==i||!d||!m.isConnected)return;[s,n]=[o,d]}for(const[d,p]of t){const f=Us(d,m,n);if(!f.length)continue;const u=Ds(f);d.style.setProperty("--shade",`rgb(${u})`),d.style.setProperty("--veil",Ws(f,u,p).toFixed(2))}}}return new ResizeObserver(()=>c()).observe(e),c}const Ks=24*36e5,D={info:null,step:"",percent:0};function Gs({info:e,step:t,percent:s}){const n=e.found;return t==="checking"?S("正在检查…"):t==="download"?s<100?S("正在下载 {n}%",{n:s}):S("正在安装，马上会重新打开"):t==="no-download"?S("下载没有完成，再试一次，或去下载页手动下载"):t==="no-verify"?S("下载的文件没有通过验证，没有安装。请去下载页看看"):t==="no-install"?S(e.mac?"未能完成更新，旧版本不受影响。请去下载页手动下载安装":"Windows 没有让安装包运行。可以去下载页手动安装"):t==="silent"?S("没查到，可能连不上 GitHub。等会儿再试，或去下载页看看"):n&&e.zip?S("有新版本 {v}。请到下载页下载新的 zip，设置和统计都会保留",{v:n}):n&&e.reason==="move"?S("有新版本 {v}。先把「歇一会」拖进「应用程序」文件夹，再从那里打开就能直接更新，或去下载页下载",{v:n}):n&&e.reason==="readonly"?S("有新版本 {v}。当前账号无法改写「应用程序」里的软件，请去下载页手动下载安装",{v:n}):n?e.installed?S("有新版本 {v}。更新时会重启，设置和统计都会保留",{v:n}):S("有新版本 {v}。这份是自己编译的，请到下载页看看",{v:n}):S(t==="latest"?"已经是最新版本":"只问 GitHub 有没有新版本，不带使用数据")}const Ys=(e,t)=>`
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
  </section>`,Xs=()=>!!D.info;function we(){const{info:e,step:t}=D,s=t==="checking"||t==="download",n=document.getElementById("btn-update");n.hidden=!e?.found,e?.found&&I(n,"更新到 {v}",{v:e.found});const i=document.getElementById("update-card");if(!i||(i.hidden=!e,!e))return;I(document.getElementById("update-version"),"当前 {v}",{v:e.version}),I(document.getElementById("update-line"),Gs(D));const c={check:!e.found,install:e.found&&e.installed,page:t==="silent"||t.startsWith("no-")||e.found&&!e.installed};for(const o of i.querySelectorAll("[data-update]"))o.hidden=!c[o.dataset.update],o.disabled=s}const _e=e=>(Object.assign(D,{step:e,percent:0}),we());async function St(e=!1){if(D.step==="checking"||D.step==="download")return;const t=D.step;_e("checking");const s=await j("check_update");s&&(D.info.found=s.found),_e(s?.ok?s.found?"":"latest":e?t:"silent")}async function Js(){_e("download");const e=await j("install_update");_e(`no-${e||"install"}`)}function Qs(e){const t=e.target.closest("[data-update]")?.dataset.update;return t==="check"&&St(),t==="install"&&Js(),t==="page"&&j("open_link",{url:`${Xt}/releases/latest`}),!!t}async function Zs(e){if(!await Ne()||(D.info=await j("update_info"),!D.info))return;we();const{listen:t}=await ut(async()=>{const{listen:n}=await import("./event-Cs6lN1fb.js");return{listen:n}},__vite__mapDeps([0,1]),import.meta.url);t("update-progress",n=>{D.percent=n.payload,we()});let s=0;setInterval(()=>{!e()||Date.now()<s||(s=Date.now()+Ks,St(!0))},6e4)}const be=(e,t,s)=>`<div class="tour-picks" role="group">${t.map(([n,i])=>`<button type="button" data-set="${e}" data-value="${n}" class="${String(n)===String(s)?"on":""}" aria-pressed="${String(n)===String(s)}">${i}</button>`).join("")}</div>`,de=(e,t)=>`<div class="tour-field"><span>${e}</span>${t}</div>`,ce=(e,t,s,n="")=>`<label class="tour-tick"><input type="checkbox" data-tick="${e}" ${s?"checked":""} /><span>${t}${n?`<small>${n}</small>`:""}</span></label>`,Qe=[{title:"一分钟，调成你的样子",text:"它会估算你的眼睛有多累，挑一个不打断你的时候提醒休息。先选语言和喜欢的风景，之后都能在设置里改。",body:({desk:e})=>`
      <div class="tour-picks" role="group" aria-label="界面语言">${pt.map(([t,s])=>`<button type="button" data-lang="${t}" translate="no" lang="${t}" class="${t===Ie()?"on":""}">${s}</button>`).join("")}</div>
      <div class="tour-themes">${gt.map(t=>`<button type="button" data-theme-id="${t.id}" class="${O(e.theme)===t.id?"on":""}" aria-pressed="${O(e.theme)===t.id}">
        <i style="background:linear-gradient(100deg, ${t.heroBg} 42%, ${t.swatch} 42% 72%, ${t.swatch2} 72%)"></i>${t.name}</button>`).join("")}</div>`},{at:"#hero-map",title:"多久休息一次",text:"大数字是离下次休息还有多久。看小字、画面偏亮、操作密集时走得快一些，轻松时走得慢一些。快到时间时，它等你停手、切换窗口或暂停视频才开口。",body:({config:e})=>de("平时多久提醒",be("adaptive_min",[20,25,30,45,60].map(t=>[t,`${t} 分`]),Math.round(e.adaptive_s/60)))+de("每次最多休息",be("max_break_s",[60,90,120,180].map(t=>[t,`${t} 秒`]),e.max_break_s))},{at:".scene-row",title:"要不要让它看画面",text:"打开后，它能分清你在写代码、看视频还是读长文，也算得更准。画面只在这台电脑上算出亮度、文字多少和变化，不保存截图，也不上传。不打开也能用，只按时间和键鼠估算。",body:({signals:e})=>be("capture",[["on","打开"],["off","先不用"]],e.capture_requested?"on":"off")},{title:"要不要加上摄像头",text:"这一步可选，不打开也能正常使用。打开后，休息提醒会更准，也能提醒你坐得太近。",body:Jt},{at:"#view-main .desk-top-split > .desk-card",title:"专心一段时间",text:"专注和休息会自动轮换，默认 25 分钟加 5 分钟，拖动圆环可以改。专注时默认不打扰你，到点叫你休息。",body:({config:e})=>de("专注期间的休息提醒",be("pom_remind",[["smart","太累才提醒"],["always","照常"],["never","不提醒"]],e.pom_remind||"smart"))},{at:".desk-notes",title:"把要做的事放在旁边",text:"写下今天要做的一件事。做完打勾，如果眼睛也累了，它会顺便问你要不要歇一下。",body:()=>'<form class="tour-todo"><input class="field-input" maxlength="80" placeholder="今天要做的一件事" aria-label="今天要做的一件事" /><button class="btn-ghost">添加</button></form>'},{at:".widget-studio-card",title:"放一个摆件在桌面上",text:"它一直在桌面一角，点一下就能开始休息。选几样你想随时看到的，挂在它下面。",body:({desk:e})=>{const t=pe(e);return`<div class="tour-picks" role="group">${["pomodoro","todo","load","today","hours","rest"].map(s=>`<button type="button" data-card="${s}" class="${t.includes(s)?"on":""}" aria-pressed="${t.includes(s)}">${Ae[s].label}</button>`).join("")}</div>
        ${ce("widget","现在就放到桌面上",e.widget_open)}`}},{title:"最后几个习惯",text:"",body:e=>{const{config:t,sound_presets:s=[],zones:n=[],sky:i}=e,c=C(e),o=c&&e.startup_status?e.startup_status==="enabled":!!t.startup;return de("提醒的声音",`<span class="tour-row"><select data-change="sound">${s.map(r=>`<option value="${r.code}" ${t.sound_preset===r.code?"selected":""}>${L(r.label)}</option>`).join("")}</select><button type="button" class="btn-ghost" data-listen>试听</button></span>`)+de("时区",`<select data-change="zone"><option value="">${i?.local.here?`自动（${i.local.here}）`:"自动"}</option>${n.map(r=>`<option value="${r.id}" ${t.zone===r.id?"selected":""}>${r.label}</option>`).join("")}</select>`)+`<div class="tour-ticks">${ce("startup",c?"登录时自动启动":"开机时自动启动",o,c?"安静地待在菜单栏里":"安静地待在托盘里")}
        ${ce("post_game","打完一局游戏后建议休息",t.post_game!==!1,"游戏进行中到了时间，也会在角落提醒")}
        ${ce("pet","显示小动物",t.pet!==!1,"你坐久了它会打哈欠")}
        ${Xs()?ce("update_check","自动检查新版本",t.update_check,"每天问一次 GitHub，不带使用数据。装不装由你点"):""}</div>`}},{title:"准备好了",text:"到时候，屏幕角落会出现这样一张卡片，不抢键盘，也不挡你打字：",body:({live:e})=>`<div class="tour-cue" inert>
        <small>现在正好有空</small><b>${L(e.choice?.name||"室内远眺")} · ${e.choice?.seconds||60} 秒</b>
        <span class="tour-row"><i class="btn-primary">开始休息</i><i class="btn-ghost">换一个</i><i class="btn-ghost">稍后</i></span></div>
      <ul class="tour-tips"><li>没点卡片，它会自己收起，2 分钟后再来，之后间隔越来越长。</li><li>已经歇过了？点「刚休息过」，时间重新算。</li><li>不想被打扰，点「免打扰」或「❚❚」。</li><li>认错了你在做的事，在「不对？」里改，下次就认得。</li></ul>`}];function ea(e,t=0){document.querySelector(".tour")?.remove();const s=document.createElement("div");s.className="tour",s.innerHTML='<div class="tour-shade"></div><div class="tour-ring"></div><div class="tour-card" role="dialog" aria-modal="true" tabindex="-1"></div>';const[n,i,c]=s.children,o=C(e.state())?Qe.filter(v=>!v.macHide):Qe;let r=Math.max(0,Math.min(o.length-1,t)),m=0;const d=()=>O(e.state().desk.theme);function p(){const{title:v,text:h,body:b}=o[r],M=r===o.length-1;c.innerHTML=W(`
      <h2>${v}</h2>${h?`<p>${h}</p>`:""}
      <div class="tour-body">${b(e.state())}</div>
      <footer><span class="tour-dots" aria-label="第 ${r+1} 步，共 ${o.length} 步">${o.map((B,E)=>`<i class="${E===r?"on":E<r?"past":""}"></i>`).join("")}</span>
        ${M?"":'<button type="button" class="link-btn" data-go="close">跳过</button>'}
        ${r?'<button type="button" class="btn-ghost" data-go="back">上一步</button>':""}
        <button type="button" class="btn-primary" data-go="${M?"close":"next"}">${M?"开始用":"下一步"}</button></footer>`),c.setAttribute("aria-label",c.querySelector("h2").textContent),f()}function f(){const h=(o[r].at&&document.querySelector(o[r].at))?.getBoundingClientRect(),b=innerWidth,M=innerHeight;s.classList.toggle("is-middle",!h?.width);const{offsetWidth:B,offsetHeight:E}=c;if(!h?.width){n.style.clipPath="none",c.style.translate=`${Math.round((b-B)/2)}px ${Math.round(Math.max(12,(M-E)/2))}px`;return}const[$,_,x,w]=[Math.max(4,h.left-6),Math.max(4,h.top-6),Math.min(b-4,h.right+6),Math.min(M-4,h.bottom+6)];n.style.clipPath=`path(evenodd, "M0 0H${b}V${M}H0Z M${$+18} ${_}H${x-18}Q${x} ${_} ${x} ${_+18}V${w-18}Q${x} ${w} ${x-18} ${w}H${$+18}Q${$} ${w} ${$} ${w-18}V${_+18}Q${$} ${_} ${$+18} ${_}Z")`,Object.assign(i.style,{left:`${$}px`,top:`${_}px`,width:`${x-$}px`,height:`${w-_}px`});const T=(F,X)=>Math.round(Math.max(12,Math.min(X-12,F))),P={x:T(($+x-B)/2,b-B),y:T((_+w-E)/2,M-E)},H=[[b-x-B,x+14,P.y],[$-B,$-B-14,P.y],[M-w-E,P.x,w+14],[_-E,P.x,_-E-14]],[z,Y,Me]=H.reduce((F,X)=>X[0]>F[0]?X:F);c.style.translate=z>=20?`${Math.round(Y)}px ${Math.round(Me)}px`:`${b-B-12}px ${M-E-12}px`}function u(v){ft(d(),v-r),r=v,document.querySelector(o[r].at||null)?.scrollIntoView({block:"center"}),c.classList.remove("is-in"),c.offsetWidth,c.classList.add("is-in"),p(),c.focus({preventScroll:!0})}function g(){clearInterval(m),s.remove(),removeEventListener("resize",f),document.removeEventListener("keydown",l,!0),e.dispatch("save_config",{config:{toured:!0}}),e.onClose?.()}const k=async(v,h)=>{A(d()),v==="capture"?h==="on"!=!!e.state().signals.capture_requested&&(h==="on"&&C(e.state())&&e.requestScreenPermission&&await e.requestScreenPermission(),await e.dispatch("toggle_capture")):v==="adaptive_min"?await e.dispatch("save_config",{config:{adaptive_s:h*60,fixed_s:h*60}}):await e.dispatch("save_config",{config:{[v]:Number(h)||h}}),p()};s.addEventListener("click",async v=>{if(await Be(v,e,p))return;const h=v.target.closest("button");if(!h)return;const b=h.dataset;if(b.go==="close")return g();if(b.go)return u(r+(b.go==="next"?1:-1));if(b.lang)return e.lang(b.lang,r);if(b.set)return k(b.set,b.value);if(b.themeId)return mt(Number(b.themeId)),await e.dispatch("desk_set_theme",{theme:Number(b.themeId)}),p();if(b.card){const M=pe(e.state().desk);return A(d()),await e.dispatch("desk_widget_config",{widget_modules:M.includes(b.card)?M.filter(B=>B!==b.card):[...M,b.card]}),p()}"listen"in b&&ie(e.state().config,"start",{force:!0})}),s.addEventListener("toggle",f,!0),s.addEventListener("change",async v=>{const{change:h,tick:b}=v.target.dataset;h==="sound"?(await e.dispatch("desk_set_sound",{preset:v.target.value}),ie(e.state().config,"start",{force:!0})):h==="zone"?await e.dispatch("save_config",{config:{zone:v.target.value}}):b==="widget"?await e.widget(v.target.checked):b==="startup"&&C(e.state())&&e.setStartup?(await e.setStartup(v.target.checked),p()):b&&await e.dispatch("save_config",{config:{[b]:v.target.checked}})}),s.addEventListener("submit",async v=>{v.preventDefault();const h=v.target.querySelector("input"),b=h.value.trim();if(!b)return h.focus();h.value="",A(d()),await e.dispatch("desk_task_add",{text:b}),u(r+1)});function l(v){if(v.key==="Escape")return v.stopPropagation(),g();if(v.key!=="Tab")return;const h=[...c.querySelectorAll("button, input, select")],b=v.shiftKey?h[0]:h.at(-1);(document.activeElement===b||!c.contains(document.activeElement)||v.shiftKey&&document.activeElement===c)&&(v.preventDefault(),(v.shiftKey?h.at(-1):h[0]).focus())}document.addEventListener("keydown",l,!0),addEventListener("resize",f),document.body.append(s),u(r),m=setInterval(f,500)}function ta(e,t,s){document.querySelector(".vista-view")?.remove();const n=document.createElement("div");n.tabIndex=-1;let i=0,c="";const o=document.activeElement;function r(){const f=e(),u=oe(f),g=[u.theme,u.scene.id,u.phase,u.held,u.picked,u.season,f.live.paused].join("|");if(g===c)return m();c=g,n.className=`vista-view ${Se[u.theme].tone==="dark"||u.phase==="night"?"is-dark":""} ${f.live.paused?"paused":""}`;const k=ue[u.theme],l=(v,h,b,M)=>`<button data-${v}="${h}" class="${M?"on":""}">${b}</button>`;n.innerHTML=W(`
      <button class="vista-close" data-close title="关闭（Esc）" aria-label="关闭">×</button>
      <div class="vista-frame">${He(u.theme,{progress:.4,resting:!1,paused:f.live.paused,task:f.live.coarse_task,...u}).replace("xMaxYMid slice","xMidYMid meet")}<div class="pet-host"></div></div>
      ${k.length>1?`<div class="vista-row">${l("scene","","跟着时间换",!u.picked)}${k.map(v=>l("scene",v.id,v.name,u.picked&&v.id===u.scene.id)).join("")}</div>`:""}
      <div class="vista-row">${l("phase","","此刻",!u.held)}${vt.map(([v,h])=>l("phase",v,h,u.held===v)).join("")}</div>`),Re(n.querySelector(".hero-svg")),m()}function m(){const f=e(),u=oe(f).theme;Bt(n.querySelector(".pet-host"),u,f.live,u===9&&f.config.pet!==!1)}function d(){clearInterval(i),n.remove(),document.removeEventListener("keydown",p),o?.focus(),s?.()}const p=f=>f.key==="Escape"&&d();n.addEventListener("click",async f=>{const u=f.target.closest(".pet-host");if(u)return xt(u);const g=f.target.closest("button");if(g){if("close"in g.dataset)return d();await t("phase"in g.dataset?{vista_phase:g.dataset.phase}:{vista:g.dataset.scene}),r()}}),document.addEventListener("keydown",p),document.body.append(n),r(),n.focus(),i=setInterval(r,2e4)}const[ae,le]=[1080,1440],U=640,N=72,Lt=236,sa=3,aa=["transform","transform-origin","transform-box","opacity","display"];async function Mt(e,t,s,n){const i=e.cloneNode(!0),c=i.querySelectorAll("*");e.querySelectorAll("*").forEach((m,d)=>{if(!m.hasAttribute("class")&&!m.hasAttribute("style"))return;const p=getComputedStyle(m),f=aa.map(u=>[u,p.getPropertyValue(u)]).filter(([,u])=>u&&u!=="none");p.display==="none"&&f.push(["display","none"]);for(const[u,g]of f)c[d].style.setProperty(u,g)}),i.style.color=getComputedStyle(e).color;for(const[m,d]of Object.entries({viewBox:t.join(" "),width:s,height:n,preserveAspectRatio:"xMidYMid slice"}))i.setAttribute(m,d);const o=new Image,r=new Promise((m,d)=>Object.assign(o,{onload:m,onerror:()=>d(new Error("the drawing is not a picture"))}));return o.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(i))}`,await r,o}async function na(e,t,s){e.innerHTML=W(He(s.theme,{progress:.4,task:t.live.coarse_task,...s}));const n=e.firstElementChild;Re(n);const i=280*ae/U,c=Math.max(0,Math.min(800-i,s.scene.focus*800-i/2));return Mt(n,[c,0,i,280],ae,U)}const V=16;async function ia(e,t){const s=document.createElement("div");e.replaceChildren(s),It(s,t,{});const n=s.firstElementChild;for(const c of n.getAnimations({subtree:!0}))c.currentTime=0;const i=Lt/110;return{k:i,img:await Mt(n,[-V,-V,110+2*V,96+2*V],(110+2*V)*i,(96+2*V)*i)}}const oa=e=>new Date(`${e}T12:00`),Ze=(e,t)=>oa(e).toLocaleDateString(Ie()==="en"?"en-US":"zh-CN",t);function da(e,t,s){const n=[""];for(const i of e.match(/\s+|[「（“]*[\u3400-\u9fff][，。、；：？！）」”]*|[^\s\u3400-\u9fff「（“]+|./gu)||[]){const c=n.at(-1)+i;n.at(-1)&&s(c.trimEnd())>t?n.push(i.trimStart()):n[n.length-1]=c}return n.map(i=>i.trim())}function ca({week:e,recap_weekly:t=[]}){const s=e.rests>=sa,[n,i]=[e.days[0].date,e.days.at(-1).date].map(o=>Ze(o,{month:"short",day:"numeric"})),c=De(e.use_s);return{dates:`${n} – ${i}`,title:S(s?`本周好好休息了 ${e.rests} 次`:`本周用眼 ${c}`),caption:s?`${S("每天好好休息的次数")} · ${S(`一周用眼 ${c}`)}`:S("每天用眼几小时"),bars:e.days.map(o=>({name:Ze(o.date,{weekday:"short"}),value:s?o.rests:o.use_s/3600,label:o.use_s?s?String(o.rests):(o.use_s/3600).toFixed(1):""})),lines:t.map(o=>S(o)),foot:S("只在本机统计，什么都不上传")}}function la(e,t,{scene:s,pet:n,theme:i}){const c=getComputedStyle(document.body),[o,r,m,d,p,f]=["--paper","--ink","--muted","--line","--font-display","--font-sans"].map(x=>c.getPropertyValue(x).trim()),u=e.getContext("2d"),g=ae-N,k=(x,w,T,P,{color:H=r,weight:z=400,font:Y=f,align:Me="left",most:F}={})=>{u.font=`${z} ${P}px ${Y}`;const X=u.measureText(x).width;F&&X>F&&(u.font=`${z} ${Math.floor(P*F/X)}px ${Y}`),u.fillStyle=H,u.textAlign=Me,u.fillText(x,w,T)};u.fillStyle=o,u.fillRect(0,0,ae,le),u.drawImage(s,0,0,ae,U),n&&u.drawImage(n.img,g-Lt-V*n.k,U-(V+90)*n.k,n.img.width,n.img.height),k(t.dates,N,U+82,30,{color:m}),k(t.title,N,U+162,64,{weight:700,font:p,most:g-N}),k(t.caption,N,U+216,27,{color:m,most:g-N});const[l,v,h]=[U+450,150,56],b=(g-N)/t.bars.length,M=Math.max(...t.bars.map(x=>x.value))||1;t.bars.forEach(({name:x,value:w,label:T},P)=>{const H=N+b*(P+.5),z=w/M*v;u.fillStyle=We(i)[0],u.beginPath(),z&&u.roundRect(H-h/2,l-z,h,z,[Math.min(10,z),Math.min(10,z),0,0]),u.fill(),k(T,H,l-z-14,27,{weight:600,align:"center"}),k(x,H,l+42,26,{color:m,align:"center"})}),u.fillStyle=d,u.fillRect(N,l,g-N,2);const B=t.lines.slice(0,2),E=x=>(u.font=`400 ${x}px ${f}`,B.map(w=>da(w,g-N,T=>u.measureText(T).width))),$=[30,28,26].find(x=>E(x).every(w=>w.length===1))||28;let _=l+112;for(const x of E($)){if(_+(x.length-1)*40>le-108)break;for(const w of x)k(w,N,_,$),_+=40;_+=14}k(`${Ve.zh} ${Ve.en}`,N,le-48,28,{weight:700}),k(t.foot,g,le-48,24,{color:m,align:"right"})}function ra(e){document.querySelector(".vista-view [data-close]")?.click();const t=document.activeElement,s=oe(e),n={scene:s.scene.id,phase:s.phase},i=ca(e.analytics),c=`little-lull-${e.analytics.week.days.at(-1).date}.png`,o=(E,$)=>`<div class="vista-row">${$.map(([_,x])=>`<button data-${E}="${_}">${x}</button>`).join("")}</div>`,r=ue[s.theme],m=document.createElement("div");m.className=`vista-view week-view ${Se[s.theme].tone==="dark"?"is-dark":""}`,m.tabIndex=-1,m.innerHTML=W(`
    <button class="vista-close" data-close title="关闭（Esc）" aria-label="关闭">×</button>
    <canvas width="${ae}" height="${le}" role="img"></canvas>
    <div class="week-side">
      <h3>本周小结图</h3>
      <p>图片在这台电脑上画好，不会上传。发给谁看，由你决定。</p>
      ${r.length>1?o("scene",r.map(E=>[E.id,E.name])):""}
      ${o("phase",vt)}
      <div class="week-do"><button class="btn-primary" data-save disabled>保存图片</button><button class="btn-ghost" data-copy disabled>复制图片</button></div>
      <div class="week-said" role="status"></div>
    </div>
    <div class="week-bench" aria-hidden="true"></div>`);const[d,p,f]=["canvas",".week-bench",".week-said"].map(E=>m.querySelector(E)),u=m.querySelectorAll(".week-do button");d.setAttribute("aria-label",[i.dates,i.title,...i.lines.slice(0,2)].join(" "));const g=(E,$="")=>{f.innerHTML=W(E+$)};let k=null,l=0;async function v(){const E=++l;k=null,u.forEach($=>$.disabled=!0),g("");for(const $ of["scene","phase"])m.querySelectorAll(`[data-${$}]`).forEach(_=>_.classList.toggle("on",_.dataset[$]===n[$]));try{const $={...s,...n,scene:r.find(T=>T.id===n.scene)},_=await na(p,e,$);if(E!==l)return;const x=e.config.pet===!1?null:await ia(p,$.theme);if(E!==l)return;la(d,i,{scene:_,pet:x,theme:$.theme});const w=await new Promise(T=>d.toBlob(T,"image/png"));if(E!==l)return;if(!w)throw new Error("no PNG");k=w,u.forEach(T=>T.disabled=!1)}catch($){if(E!==l)return;console.error("week picture:",$),g("图片没有画出来，换一处风景再试试")}}async function h(){if(!await Ne()){const $=Object.assign(document.createElement("a"),{href:URL.createObjectURL(k),download:c});return $.click(),setTimeout(()=>URL.revokeObjectURL($.href),1e4),g("已交给浏览器下载")}await j("save_picture",new Uint8Array(await k.arrayBuffer()),{headers:{name:c}})?g("已存到「图片」文件夹",'<button class="btn-ghost" data-show>打开文件夹</button>'):g("没有存成，可以先复制图片")}async function b(){try{await navigator.clipboard.write([new ClipboardItem({"image/png":k})]),g("已复制，可以直接粘贴")}catch(E){console.warn("copy failed:",E),g("没有复制成，可以先保存图片")}}function M(){l++,m.remove(),document.removeEventListener("keydown",B),t?.focus()}const B=E=>E.key==="Escape"&&M();m.addEventListener("click",E=>{const $=E.target.closest("button");if($){if("close"in $.dataset)return M();if("show"in $.dataset)return j("show_picture");if("save"in $.dataset)return h();if("copy"in $.dataset)return b();Object.assign(n,$.dataset),v()}}),document.addEventListener("keydown",B),document.body.append(m),m.focus(),v()}const ye='<svg viewBox="0 0 20 20"><path d="M2 18C1 7 8 1 19 1c0 11-6 18-17 17zM2 18L13 7" fill="currentColor" stroke="var(--bg)" stroke-width="1"/></svg>',ua=[{kind:"leaf",count:13,size:[10,22],time:[22,40],art:ye},{kind:"sand",count:20,size:[2,5],time:[14,30],art:""},{kind:"star",count:34,size:[1.5,3.5],time:[4,10],art:""},{kind:"ember",count:16,size:[5,16],time:[18,34],art:""},{kind:"petal",count:16,size:[7,14],time:[20,38],art:ye},{kind:"gold",count:24,size:[3,6],time:[16,32],art:""},{kind:"rain",count:30,size:[14,34],time:[1.6,3.2],art:""},{kind:"snow",count:30,size:[2.5,6],time:[16,34],art:""},{kind:"maple",count:12,size:[9,17],time:[20,36],art:ye},{kind:"star",count:40,size:[1.2,3.2],time:[4,11],art:""},{kind:"leaf",count:12,size:[8,15],time:[22,40],art:ye},{kind:"passing",count:14,size:[3,7],time:[16,34],art:""}];function ma(e,t){const s=ua[t],n=([i,c])=>i+Math.random()*(c-i);e.className=`ambient ambient-${s.kind}`,e.innerHTML='<b class="glow g1"></b><b class="glow g2"></b>'+Array.from({length:s.count},()=>{const i=n(s.time);return`<i style="left:${(Math.random()*100).toFixed(1)}%;top:${(Math.random()*100).toFixed(1)}%;--s:${n(s.size).toFixed(1)}px;--t:${i.toFixed(1)}s;--d:-${(Math.random()*i).toFixed(1)}s">${s.art}</i>`}).join("")}const pa=["编程编辑","阅读","视频","游戏","其他"],et=e=>`${String(Math.floor(e/60)).padStart(2,"0")}:${String(Math.round(e)%60).padStart(2,"0")}`,Tt=[["smart","智能"],["always","照常"],["never","不提醒"]],ga={smart:"先不打扰，太累时才提醒",always:"到时间就提醒",never:"只在番茄钟休息时提醒"},fa=[["always","一直"],["rest","休息时"],["off","不播放"]],va={near:"小字阅读",glare:"画面偏亮",dynamic:"画面变化",interaction:"持续操作",cumulative:"连续用眼"};function ve(e,t){e&&(e.classList.remove(t),e.offsetWidth,e.classList.add(t))}function Pt(e){return{编程编辑:"</>",阅读:"Aa",视频:"▶",游戏:"◈",写代码:"</>",写文档:"¶",聊天:"…",填表格:"▦",读长文:"Aa",刷图文:"▣",看幻灯片:"▭",看视频:"▶",修图设计:"✎","用 AI":"✦"}[e]||"◎"}function tt(e){return e.includes("闭眼")||e.includes("眨眼")?"☾":e.includes("走动")||e.includes("肩颈")?"↗":"◎"}function ha(e,t,s,n){const i=(e||[]).map(u=>Array.isArray(u)?u[t]:null),c=120,o=26;if(!i.length||i.every(u=>u==null))return`<svg class="metric-spark" viewBox="0 0 ${c} ${o}" preserveAspectRatio="none"><line x1="0" y1="${o-5}" x2="${c}" y2="${o-5}" stroke="${s}" stroke-opacity="0.24" stroke-dasharray="3 3" stroke-width="1.2"/></svg>`;const r=i.map(u=>u==null?0:Math.max(0,Math.min(1.15,Number(u)))),m=r.length;if(t===0||n===3){const u=c/Math.max(1,m),g=r.map((k,l)=>{const v=Math.max(2,Math.min(o-2,k*(o-3)));return`<rect x="${(l*u).toFixed(1)}" y="${(o-v).toFixed(1)}" width="${Math.max(1.1,u-.8).toFixed(1)}" height="${v.toFixed(1)}" rx="0.8" fill="${s}" fill-opacity="${(.35+Math.min(.6,k*.6)).toFixed(2)}"/>`}).join("");return`<svg class="metric-spark" viewBox="0 0 ${c} ${o}" preserveAspectRatio="none">${g}</svg>`}const d=c/Math.max(1,m-1),f=r.map((u,g)=>`${(g*d).toFixed(1)},${(o-2-Math.min(1,u)*(o-6)).toFixed(1)}`).join(" ");return`<svg class="metric-spark" viewBox="0 0 ${c} ${o}" preserveAspectRatio="none">
    <polygon points="0,${o} ${f} ${c},${o}" fill="${s}" fill-opacity="0.16"/>
    <polyline points="${f}" fill="none" stroke="${s}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`}const a={view:"main",setPage:"remind",columns:"",allApps:!1,state:null,apps:[],opened:!1,touched:Date.now(),leftAt:Date.now(),breakSuggestBanner:!1,restedPopover:!1,focusPopover:!1,recapMode:"daily",tlScope:"round",selectedTlId:null,profileRange:7,profileMetric:"load",lastHeroKey:"",widgetPrevTheme:-1,lastToastId:0,lastCueKey:"",lastRestTick:-1,lastPomTick:-1,popTodo:-1,theme:-1,noteDirty:!1,noteSaveTimer:null,pomDial:null,pomTabs:null,armed:"",cleared:0,clearedTimer:null,noteFit:"",scaling:!1,chipSorter:null,inTauri:!1,macStartupStatus:"",stopTicker:null,tickerUsesWorker:!1};async function y(e,t={}){const s=await ge(e,t);return s&&s.state?ee(s.state):ee(await me()),s}function ba(){const e=document.getElementById("app-root");e.innerHTML=W(`
    <div class="ambient" id="ambient" aria-hidden="true"></div>
    <header class="topbar" id="titlebar">
      <div class="brand">
        <div class="brand-badge" id="brand-badge">◎</div>
        <span translate="no">${bt()}</span>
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
                  <div class="pace-names">${ns.map(t=>`<span>${t}</span>`).join("")}</div>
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
                  <select id="pom-remind">${Tt.map(([t,s])=>`<option value="${t}">${s}</option>`).join("")}</select>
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

          <!-- 赏景 only: the curves of the screen analysis, brought here by arrange() -->
          <section class="desk-card signals-card" id="signals-card">
            <div class="desk-head"><h3>屏幕分析</h3></div>
          </section>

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
  `),a.pomTabs=Ms(document.getElementById("pom-tabs"),()=>Ot(a.state)),a.pomDial=Ts(document.getElementById("pom-dial-container"),{half:a.pomTabs.half,onSetMinutes:(t,s)=>y("desk_pom_set",{minutes:t,phase:s})}),ya()}function ya(){const e=document.getElementById("titlebar");e.addEventListener("mousedown",d=>{d.button!==0||d.target.closest("button")||a.inTauri&&j("win_start_drag")}),e.addEventListener("dblclick",d=>{d.target.closest("button")||a.inTauri&&j("win_toggle_maximize")}),document.getElementById("win-controls").addEventListener("click",d=>{const p=d.target.closest("[data-win]");if(!p||!a.inTauri)return;const f=p.dataset.win;f==="min"?j("win_minimize"):f==="max"?j("win_toggle_maximize"):f==="close"&&j("win_close")}),document.querySelector(".nav-center").addEventListener("click",async d=>{const p=d.target.closest("[data-nav]");if(!p)return;const f=["main","analytics","settings"];p.dataset.nav!==a.view&&ft(O(a.state?.desk?.theme),f.indexOf(p.dataset.nav)-f.indexOf(a.view)),a.view=p.dataset.nav,a.state&&he(),Ue(a.view),ve(document.getElementById(`view-${a.view}`),"view-enter"),a.columns="",a.view==="analytics"&&a.state&&Ht(a.state),a.view!=="settings"&&qe(!0),a.view==="settings"&&a.state&&(a.apps=await ht(),C(a.state)&&a.inTauri&&await Dt(a.state),K(a.state))}),document.getElementById("btn-launch-widget").addEventListener("click",st),document.getElementById("btn-update").addEventListener("click",()=>{a.setPage="general",document.querySelector('[data-nav="settings"]').click()}),document.getElementById("btn-sound-toggle").addEventListener("click",async()=>{const p=(await y("desk_sound_toggle"))?.sound??a.state?.desk?.sound??!0;yt(p),p&&A(a.state?.desk?.theme||0)}),document.getElementById("hero-art").addEventListener("click",async d=>{!d.target.closest("[data-prop='tonearm']")||!a.state||(ps(3,"tonearm"),await y("toggle_pause"))}),document.getElementById("btn-pause").addEventListener("click",()=>{gs(O(a.state?.desk?.theme),!!a.state?.live.paused),y("toggle_pause")}),document.getElementById("hero-map").addEventListener("click",d=>{d.target.closest("button, .popover, .pet, [data-prop]")||Pe(a.opened)}),document.querySelector(".view-scroll").addEventListener("click",d=>{d.target.matches(".view-scroll, #view-main")&&Pe(!0)}),window.addEventListener("blur",()=>{a.leftAt=Date.now(),clearTimeout(a.awayTimer),a.awayTimer=setTimeout(()=>!document.hasFocus()&&jt(),$a)}),window.addEventListener("focus",()=>{clearTimeout(a.awayTimer),Ce()});for(const d of["pointermove","pointerdown","wheel","keydown"])window.addEventListener(d,Ce,{passive:!0,capture:!0});document.addEventListener("keydown",d=>{d.key==="Escape"&&!document.querySelector(".vista-view, .tour")&&!d.target.closest?.("input, textarea, select")&&Pe(!0)}),document.getElementById("cam-strip").addEventListener("click",d=>Be(d,{state:()=>a.state,dispatch:y},()=>{})),document.getElementById("brief-start").addEventListener("click",()=>document.getElementById("btn-start-rest").click()),document.getElementById("hero-vista").addEventListener("click",()=>{a.state&&($e(O(a.state.desk.theme)),ta(()=>a.state,d=>y("desk_widget_config",d),()=>$e(O(a.state.desk.theme),!1)))}),document.getElementById("hero-spots").addEventListener("click",d=>{const p=d.target.closest("[data-spot]");p&&y("desk_widget_config",{vista:p.dataset.spot})});for(const d of["hero-pet","rest-pet"])document.getElementById(d).addEventListener("click",p=>{xt(p.currentTarget),A(O(a.state?.desk?.theme))});document.getElementById("scene-fix").addEventListener("change",async d=>{const p=d.target.value;d.target.value="",d.target.blur(),p&&await y("correct_scene",{label:p})}),document.getElementById("scene-pin").addEventListener("click",d=>{const{app:p,kind:f}=d.currentTarget.dataset;y("set_app_kind",{app:p,kind:f})}),document.getElementById("btn-focus").addEventListener("click",d=>{d.stopPropagation(),a.focusPopover=!a.focusPopover,a.restedPopover=!1,document.getElementById("focus-popover").classList.toggle("hidden",!a.focusPopover),document.getElementById("rested-popover").classList.add("hidden")}),document.getElementById("focus-popover").addEventListener("click",d=>{const p=d.target.closest("[data-focus-min]");p&&(a.focusPopover=!1,document.getElementById("focus-popover").classList.add("hidden"),A(a.state?.desk?.theme||0),y("set_focus",{minutes:Number(p.dataset.focusMin)}))}),document.getElementById("btn-toggle-capture").addEventListener("click",async()=>{C(a.state)&&!a.state?.signals?.capture_requested&&await Ut(),y("toggle_capture")}),document.getElementById("blind-note").addEventListener("click",d=>{d.target.closest("#btn-open-screen-perm")&&j("open_screen_recording_settings")}),document.getElementById("btn-toggle-charts").addEventListener("click",()=>{const d=a.state?.desk?.show_charts??!0;A(a.state?.desk?.theme||0),y("desk_widget_config",{show_charts:!d})}),document.getElementById("btn-replace-act").addEventListener("click",()=>{A(a.state?.desk?.theme||0),y("replace_activity")}),document.getElementById("btn-start-rest").addEventListener("click",()=>{ie(a.state?.config,"start"),y("start_rest")}),document.getElementById("btn-mark-rested").addEventListener("click",d=>{d.stopPropagation(),a.restedPopover=!a.restedPopover,a.focusPopover=!1,document.getElementById("rested-popover").classList.toggle("hidden",!a.restedPopover),document.getElementById("focus-popover").classList.add("hidden")}),document.getElementById("rested-popover").addEventListener("click",d=>{const p=d.target.closest("[data-rested-s]");p&&(a.restedPopover=!1,document.getElementById("rested-popover").classList.add("hidden"),Q(a.state?.desk?.theme||0,!0),y("mark_rested",{seconds:Number(p.dataset.restedS)}))}),document.addEventListener("click",()=>{a.focusPopover&&(a.focusPopover=!1,document.getElementById("focus-popover")?.classList.add("hidden")),a.restedPopover&&(a.restedPopover=!1,document.getElementById("rested-popover")?.classList.add("hidden"))}),document.getElementById("btn-pom-toggle").addEventListener("click",()=>{A(a.state?.desk?.theme||0),y("desk_pom_toggle")}),document.getElementById("btn-pom-skip").addEventListener("click",()=>{A(a.state?.desk?.theme||0),y("desk_pom_skip")}),document.getElementById("btn-pom-reset").addEventListener("click",()=>{A(a.state?.desk?.theme||0),y("desk_pom_reset")}),document.getElementById("pom-presets").addEventListener("click",d=>{const p=Number(d.target.closest("[data-pom-min]")?.dataset.pomMin);!p||a.state?.desk?.running||(A(a.state?.desk?.theme||0),y("desk_pom_set",{minutes:p,phase:a.pomTabs.half()}))}),document.getElementById("pom-remind").addEventListener("change",d=>{y("save_config",{config:{pom_remind:d.target.value}})}),document.getElementById("todo-foot").addEventListener("click",async d=>{if(clearTimeout(a.clearedTimer),A(a.state?.desk?.theme||0),d.target.closest("[data-todo='clear']")){const p=await ge("desk_tasks_clear_done");a.cleared=p?.removed||0,a.clearedTimer=setTimeout(()=>{a.cleared=0,a.state&&qt(a.state)},8e3),ee(p?.state||await me())}else d.target.closest("[data-todo='undo']")&&(a.cleared=0,await y("desk_tasks_undo_clear"))});const t=document.getElementById("todo-input"),s=()=>{const d=t.value.trim();d&&(t.value="",A(a.state?.desk?.theme||0),a.popTodo=(a.state?.desk?.tasks||[]).length,y("desk_task_add",{text:d}))};document.getElementById("btn-todo-add").addEventListener("click",s),t.addEventListener("keydown",d=>{d.key==="Enter"&&s()}),document.getElementById("view-main").addEventListener("click",it),document.getElementById("view-main").addEventListener("change",nt),document.getElementById("view-analytics").addEventListener("click",it),document.getElementById("view-analytics").addEventListener("change",nt),document.getElementById("todo-list").addEventListener("click",async d=>{const p=d.target.closest("[data-tidx]");if(!p)return;const f=Number(p.dataset.tidx);if(d.target.closest("[data-tact='toggle']")){const u=a.state?.desk?.tasks?.[f]?.done;Q(a.state?.desk?.theme||0,!u),a.popTodo=f,(await y("desk_task_toggle",{index:f}))?.suggest_break&&(a.breakSuggestBanner=!0,Oe(a.state))}else d.target.closest("[data-tact='focus']")?(A(a.state?.desk?.theme||0),await y("desk_task_focus",{index:f})):d.target.closest("[data-tact='delete']")&&await y("desk_task_delete",{index:f})});const n=document.getElementById("quick-note");n.addEventListener("input",()=>{a.noteDirty=!0,Le(),document.getElementById("note-status").textContent=S("保存中..."),clearTimeout(a.noteSaveTimer),a.noteSaveTimer=setTimeout(async()=>{await y("desk_note_save",{text:n.value}),a.noteDirty=!1;const d=document.getElementById("note-status");d&&(d.textContent=S("已保存"))},550)});const i=document.getElementById("widget-attach-chips"),c=document.getElementById("widget-preview-stage"),o=d=>{const p=c.getBoundingClientRect();return d.clientX>=p.left&&d.clientX<=p.right&&d.clientY>=p.top&&d.clientY<=p.bottom},r=d=>(A(a.state?.desk?.theme||0),y("desk_widget_config",{widget_modules:d}));i.addEventListener("click",d=>{const p=d.target.closest("[data-attach-chip]")?.dataset.attachChip;if(!p)return;const f=pe(a.state.desk);r(f.includes(p)?f.filter(u=>u!==p):[...f,p])}),a.chipSorter=js(i,{item:"[data-attach-chip]",onMove:(d,p)=>c.classList.toggle("drop-active",o(p)),onDrop:(d,p)=>{c.classList.remove("drop-active");const f=d.dataset.attachChip,u=pe(a.state.desk),g=[...i.children].map(l=>l.dataset.attachChip),k=g.filter(l=>u.includes(l)||l===f);p&&(u.includes(f)||g.indexOf(f)<u.length)?r(k):p&&o(p)?r([...u,f]):At(a.state.desk)}});const m=document.getElementById("widget-scale");m.addEventListener("input",()=>{a.scaling=!0,Ct(Number(m.value)/100),$t({type:"scale",value:Number(m.value)/100})}),m.addEventListener("change",async()=>{a.scaling=!1,await y("desk_widget_config",{scale:Number(m.value)/100})}),document.getElementById("btn-open-widget-desk").addEventListener("click",st),document.getElementById("rest-sanctuary").addEventListener("click",d=>{d.target.closest("[data-ract='complete']")?(Q(a.state?.desk?.theme||0,!0),y("complete_rest")):d.target.closest("[data-ract='interrupt']")?y("interrupt_rest"):d.target.closest("[data-ract='stop']")&&(A(a.state?.desk?.theme||0),y("desk_pom_reset"))}),document.getElementById("inline-return-banner").addEventListener("click",d=>{d.target.closest("[data-ret='yes']")?(Q(a.state?.desk?.theme||0,!0),y("confirm_return",{rested:!0})):d.target.closest("[data-ret='no']")&&y("confirm_return",{rested:!1})}),document.getElementById("inline-feeling-banner").addEventListener("click",d=>{d.target.closest("[data-feel='better']")?(Q(a.state?.desk?.theme||0,!0),y("eye_feedback",{tired:!1})):d.target.closest("[data-feel='tired']")?y("eye_feedback",{tired:!0}):d.target.closest("[data-feel='skip']")&&y("eye_feedback",{tired:null})}),document.getElementById("inline-todo-break-banner").addEventListener("click",d=>{d.target.closest("[data-tb='start']")?(a.breakSuggestBanner=!1,ie(a.state?.config,"start"),y("start_rest")):d.target.closest("[data-tb='dismiss']")&&(a.breakSuggestBanner=!1,Oe(a.state))})}async function st(){if(A(a.state?.desk?.theme||0),a.inTauri){const e=await j("toggle_widget");await y("desk_widget_config",{widget_open:!!e})}else{const e=a.state?.desk?.theme??0;window.open(`widget.html?theme=${e}`,"_blank","width=400,height=720")}}function ka(e){const t=O(e.desk.theme),s=e.live,n=s.stamina,i=Math.max(0,Math.min(1,s.load/Math.max(1,s.target))),c=Math.round(i*20),o=oe(e);document.body.dataset.phase=o.hour,xs(e,o);const r=`${t}|${o.scene.id}|${o.phase}|${o.season}|${s.paused}|${!!s.rest}|${t===3?s.coarse_task:""}|${c}`;document.getElementById("hero-map").classList.toggle("paused",s.paused),r!==a.lastHeroKey&&(a.lastHeroKey=r,document.getElementById("hero-art").innerHTML=W(He(t,{progress:i,paused:s.paused,resting:!!s.rest,task:s.coarse_task,...o})),Re(document.getElementById("hero-art")),document.getElementById("hero-map").style.setProperty("--focus",o.scene.focus));const m=Et(e),d=ue[t],p=document.getElementById("hero-spots");q(p,d.length<2?"":'<button class="spot-auto" data-spot="" title="跟着时间和季节自动换景">自动</button>'+d.map(B=>`<button data-spot="${B.id}" aria-label="换到${B.name}"><i></i><span>${B.name}</span></button>`).join(""));for(const B of p.children)B.classList.toggle("on",B.dataset.spot?B.dataset.spot===o.scene.id:!o.picked);Bt(document.getElementById("hero-pet"),t,s,e.config.pet!==!1,o.scene.id,o.phase),I(document.getElementById("hero-kicker"),s.paused?"提醒已暂停":m.half?{focus:"专注中 · 距离番茄钟休息",break:"番茄钟休息时间",back:"休息好了 · 回来就开始专注"}[m.half]:s.focus_left>0?`免打扰还剩 ${J(s.focus_left)}`:s.meeting?"可能在开会，先不提醒":s.idle_paused?"你没有在操作，计时已暂停":"距离下次休息");const f=(s.meeting?.apps||[]).map(B=>se(B,fe(e)));document.getElementById("hero-kicker").title=s.meeting?f.length?S("{a} 正在用麦克风或摄像头",{a:f.join(", ")}):S("别的软件正在用麦克风或摄像头"):"",document.getElementById("hero-map").dataset.half=m.half,I(document.getElementById("hero-digits"),J(m.left)),I(document.getElementById("hero-mode-tag"),m.half?`专注 ${e.desk.minutes} 分钟，休息 ${e.desk.break_minutes} 分钟`:e.config.strategy==="fixed"?"固定时间提醒":"按用眼负荷计时");const u=e.desk.tasks||[],g=e.desk.active_task>=0?u[e.desk.active_task]:null,k=document.getElementById("hero-focus-task");g&&!g.done?(I(k,"当前：{a}",{a:g.text}),k.classList.remove("hidden")):k.classList.add("hidden"),I(document.getElementById("btn-pause"),s.paused?"▶":"❚❚"),document.getElementById("btn-pause").classList.toggle("active",s.paused),document.getElementById("btn-focus").classList.toggle("active",s.focus_left>0);const{total:l}=e.desk,v=m.half==="back"?0:l-m.left;document.getElementById("hero-rail-fill").style.width=`${Math.min(100,Math.round((m.half?v/l:i)*100))}%`;const h=m.half?0:Math.max(0,1-(n.cap_ratio??1)),b=document.getElementById("hero-rail-debt");h>.01?(b.style.width=`${Math.round(h*100)}%`,b.classList.remove("hidden")):b.classList.add("hidden"),I(document.getElementById("hero-elapsed"),m.half?`已过 ${J(v)}`:`已用 ${J(s.streak)}`),I(document.getElementById("hero-target"),m.half?`共 ${J(l)}`:`目标 ${J(s.target)}`),a.legible??=Vs(document.getElementById("hero-map"),[...document.querySelectorAll("#hero-map .hero-line")].map(B=>[B,B.id==="hero-digits"?1.4:1.9]));const M=`${t}|${o.scene.id}|${o.phase}|${o.season}`;M!==a.lastPicture&&a.legible(a.lastPicture=M)}function he(e=a.state){const t=e.config?.home_layout||"even";t!=="immerse"&&(a.opened=!1);const s=t==="immerse"&&a.opened?"wide":t;document.body.classList.toggle("immersed",s==="immerse"&&a.view==="main"),document.body.classList.toggle("can-immerse",t==="immerse"&&a.opened),document.getElementById("hero-map").title=t!=="immerse"?"":S(a.opened?"点一下画面，只看景色":"点一下画面，看全部");const n=document.getElementById("view-main");if(n.dataset.layout===s)return;n.dataset.layout=s;const i=document.getElementById("signals-grid");s==="view"?document.getElementById("signals-card").append(i):document.getElementById("cam-strip").before(i),G(e),Le()}const $a=1e4;function jt(){a.opened&&(a.opened=!1,he())}function Ee(){if(!C(a.state))return document.body.classList.toggle("asleep",document.hidden);is(Ps({now:Date.now(),touched:a.touched,leftAt:a.leftAt,hidden:document.hidden,focused:document.hasFocus(),watching:!!(a.resting||document.querySelector(".vista-view")||innerHeight>=screen.height&&innerWidth>=screen.width)}))}function Ce(e){if(e?.type==="pointermove"){const t=`${e.screenX},${e.screenY}`;if(t===a.pointerAt)return;a.pointerAt=t}a.touched=Date.now(),document.body.classList.contains("asleep")&&Ee()}function Pe(e){a.view!=="main"||a.state?.config?.home_layout!=="immerse"||a.opened!==e||(a.opened=!e,$e(O(a.state.desk.theme),!e),he(),ve(document.getElementById("view-main"),"view-enter"))}const wa=[["immerse","沉浸","只有景色和时间；点画面展开，再点一下或离开 10 秒收回"],["view","赏景","整幅景色铺满上方，其他往下排"],["wide","宽景","景色占大半，信息仍在一屏里"],["even","均衡","景色和信息各占一半"],["info","信息","景色收成一条，多看数据和统计"]];function _a(e,t){const s=e.desk.show_charts!==!1||document.getElementById("view-main").dataset.layout==="view";if(document.getElementById("signals-grid").classList.toggle("hidden",!s),!s)return;const{live:n,signals:i}=e,c=i.values||[null,null,null,null],o=m=>m==null?"—":`${Math.round(m*100)}%`;I(document.getElementById("m-val-0"),n.level_label||"适中"),I(document.getElementById("m-val-1"),o(c[1])),I(document.getElementById("m-val-2"),o(c[2])),I(document.getElementById("m-val-3"),o(c[3])),I(document.getElementById("m-val-4"),_s(e.dim));const r=Es(t);for(let m=0;m<5;m++)q(document.getElementById(`m-spark-${m}`),ha(i.history,m,r[m],t))}function Ea(e){const t=O(e.desk.theme);_a(e,t);const s=e.live,n=e.signals,i=s.stamina,c=document.getElementById("rest-sanctuary"),o=document.getElementById("work-surface");if(s.rest){c.classList.remove("hidden"),o.classList.add("hidden"),c.classList.toggle("is-dimmed",!!s.rest.dim_rest);const _=s.rest.left,x=s.rest.pomodoro;!x&&_>0&&_<=5&&_!==a.lastRestTick?(a.lastRestTick=_,_t(t,_)):_>5&&(a.lastRestTick=-1);const w=document.getElementById("rest-pet"),T=e.config.pet!==!1;It(w,t,s,T);const{milestone:P}=s.rest,{minutes:H}=e.desk,[z,Y]=x?[[P?"开始专注":"跳过休息，开始专注","complete"],["结束番茄钟","stop"]]:[[P?"结束休息":"提前结束","complete"],["中断","interrupt"]];q(document.getElementById("rest-body"),`
      ${T?"":`<div class="rest-orb"><span style="font-size:32px;">${tt(s.rest.activity)}</span></div>`}
      ${x?`<div class="rest-kind">${P?"番茄钟休息结束":"番茄钟休息"}</div>`:""}
      <div class="rest-clock"></div>
      <div style="font-size:19px;font-weight:700;">${L(s.rest.activity)}</div>
      <div style="max-width:420px;opacity:0.84;font-size:13.5px;">${L(s.rest.guide)}</div>
      ${s.ambience&&_&&e.desk.sound!==!1?'<div style="font-size:12px;opacity:0.84;">不用看着倒计时，结束时会响一声</div>':""}
      <div class="rest-note" style="font-size:12px;opacity:0.7;"></div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn-primary" data-ract="${z[1]}">${z[0]}</button>
        <button class="btn-ghost" data-ract="${Y[1]}">${Y[0]}</button>
      </div>`),I(document.querySelector("#rest-body .rest-clock"),J(_)),I(document.querySelector("#rest-body .rest-note"),x?P?`回来操作电脑，就开始 ${H} 分钟专注`:`你回来后，自动开始 ${H} 分钟专注`:P?s.rest.elapsed<e.config.effective_break_s?`歇满 ${e.config.effective_break_s} 秒，用眼时间就重新计算`:"休息够了，回来操作就会自动结束":`已休息 ${s.rest.elapsed} 秒，共 ${s.rest.target} 秒`);return}c.classList.add("hidden"),o.classList.remove("hidden"),a.lastRestTick=-1,ka(e),I(document.getElementById("scene-tile"),Pt(s.scene||s.coarse_task)),I(document.getElementById("scene-title"),n.scene?.title||s.coarse_task);const r=[n.scene?.evidence,n.scene?.detail].filter(Boolean);I(document.getElementById("scene-sub"),r.join(" · ")||"根据当前应用和操作判断");const m=document.getElementById("scene-fix");m.classList.toggle("hidden",!n.scene?.can_correct),m.classList.toggle("is-asking",!!n.scene?.unsure),document.activeElement!==m&&q(m,`<option value="">${n.scene?.unsure?"在做什么？":"不对？"}</option>${(e.scene_choices||[]).map(_=>`<option value="${_}">${_}</option>`).join("")}`);const d=document.getElementById("scene-pin");d.classList.toggle("hidden",!n.scene?.pin),Object.assign(d.dataset,{app:n.scene?.pin||"",kind:n.scene?.title||""}),I(d,`这个应用一直算「${n.scene?.title}」`);const p=C(e),f=document.querySelector('#win-controls [data-win="close"]');f&&(f.title=S(p?"隐藏到菜单栏":"隐藏到托盘"));const u=document.getElementById("btn-toggle-capture");u.classList.remove("hidden");const g=e.desk.show_charts!==!1;I(document.getElementById("btn-toggle-charts"),g?"收起曲线":"显示曲线");const k=p&&!!n.permission_denied,l=document.getElementById("blind-note");l.classList.toggle("hidden",!k&&!n.paused);let v=n.capture_requested?"正在分析屏幕":"开启屏幕分析";k?q(l,'<span>没有录屏权限，其他功能照常。打开权限后无需重开，回到这里再点一次「开启屏幕分析」即可。</span> <button type="button" class="btn-ghost" id="btn-open-screen-perm" style="padding:3px 9px;font-size:12px;margin-left:6px;">打开录屏权限设置</button>'):n.paused&&(q(l,`<span translate="no">${L(S("没有在分析画面：{a}",{a:S(bs(n.paused,p))}))}</span>`),v="屏幕分析暂停中"),I(u,v),q(document.getElementById("cam-strip"),g?ys(e.camera,p):"");const h=ks(s);for(const[_,x]of[["pace-pill",h.name],["pace-speed",h.speed],["pace-when",{focus:s.stamina.overtime?h.when:"番茄钟到点再休息",break:"现在就可以休息"}[Et(e).half]??h.when],["brief-pace",h.name]])I(document.getElementById(_),x);const b=document.getElementById("pace");b.dataset.level=h.level,b.title=S(h.help),b.classList.toggle("is-still",h.still),document.getElementById("pace-mark").style.left=`${Math.round($s(s.pace.speed)*100)}%`,xa(t,(s.shares||[]).filter(_=>_.ratio>.005));const M=h.why||s.reason||"正在根据画面和操作估算。";I(document.getElementById("reason-box"),M);const B=document.getElementById("debt-banner");i.debt_note&&!h.why&&!M.includes(i.debt_note)?(I(B,i.debt_note),B.classList.remove("hidden")):B.classList.add("hidden"),q(document.getElementById("stats-strip"),`
    <span>今日用眼<b>${R(s.daily)}</b></span>
    <span>有效休息<b>${s.today_effective} 次</b></span>
    <span>上次休息<b>${s.last_break?R(s.last_break.seconds):"暂无"}</b></span>
  `);const E={today:R(s.daily),rests:`${s.today_effective} 次`};for(const[_,x]of Object.entries(E))I(document.getElementById(`brief-${_}`),x);q(document.getElementById("footer-ornament"),Is(t));const $=s.choice||{name:"室内远眺",seconds:70};I(document.getElementById("proposal-icon"),tt($.name)),I(document.getElementById("proposal-name"),`${$.name} · ${$.seconds} 秒`),I(document.getElementById("brief-rest"),`建议休息：${$.name} ${$.seconds} 秒`),Oe(e)}function xa(e,t){const s=document.getElementById("load-strip"),n=new Set(t.map(i=>i.name));[...s.children].forEach(i=>n.has(i.dataset.name)||i.remove()),t.forEach((i,c)=>{let o=[...s.children].find(r=>r.dataset.name===i.name);o||(o=document.createElement("div"),o.dataset.name=i.name,s.insertBefore(o,s.children[c]||null)),o.style.flexGrow=i.ratio,o.style.background=Ge(e,i.name),o.title=S(`${Ye(i.name)} ${Math.round(i.ratio*100)}%`)}),q(document.getElementById("load-legend"),t.map(i=>`<span><i style="background:${Ge(e,i.name)}"></i>${L(Ye(i.name))} <b>${Math.round(i.ratio*100)}%</b></span>`).join(""))}function Oe(e){const t=e.live,s=document.getElementById("inline-return-banner");if(t.pending_return){const c=Math.max(1,Math.round(t.pending_return.away_s/60));q(s,`
      ${t.pending_return.seen?`<span>你离开了约 <b>${c} 分钟</b>，去放松眼睛了吗？</span>`:`<span>刚才约 <b>${c} 分钟</b> 没操作电脑，是去休息了吗？</span>`}
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-ret="yes" style="padding:5px 11px;font-size:12px;">刚休息过</button>
        <button class="btn-ghost" data-ret="no" style="padding:5px 10px;font-size:12px;">在看手机</button>
      </div>`),s.classList.remove("hidden")}else s.classList.add("hidden");const n=document.getElementById("inline-feeling-banner");t.feeling&&!t.rest?(q(n,`
      <span>休息完眼睛舒服些了吗？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-feel="better" style="padding:5px 11px;font-size:12px;">舒服多了</button>
        <button class="btn-ghost" data-feel="tired" style="padding:5px 10px;font-size:12px;">还是有点累</button>
        <button class="btn-ghost" data-feel="skip" style="padding:5px 8px;font-size:12px;">跳过</button>
      </div>`),n.classList.remove("hidden")):n.classList.add("hidden");const i=document.getElementById("inline-todo-break-banner");a.breakSuggestBanner&&!t.rest?(q(i,`
      <span>刚完成一项待办，要不要顺便休息 ${t.choice?.seconds||70} 秒？</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn-primary" data-tb="start" style="padding:5px 11px;font-size:12px;">开始休息</button>
        <button class="btn-ghost" data-tb="dismiss" style="padding:5px 10px;font-size:12px;">先不用</button>
      </div>`),i.classList.remove("hidden")):i.classList.add("hidden")}function At(e){if(a.chipSorter?.active)return;const t=pe(e),s=[...t,...Object.keys(Ae).filter(c=>!t.includes(c))],n=document.getElementById("widget-attach-chips"),i=s.map(c=>`<button class="chip-toggle ${t.includes(c)?"on":""}" data-attach-chip="${c}">${t.includes(c)?"✓":"+"} ${Ae[c].label}</button>`).join("");q(n,i)}function Ct(e){const t=Math.round(e*100);document.getElementById("widget-scale").value=t,I(document.getElementById("widget-scale-val"),`${t}%`)}function Le(){const e=document.getElementById("quick-note"),t=document.getElementById("todo-list");if(!t.offsetParent)return;const s=getComputedStyle(e.closest(".notes"));if(s.display==="flex"&&s.flexDirection==="row"||matchMedia("(max-width: 1019px)").matches){e.style.maxHeight=a.noteFit="";return}const i=e.closest(".desk-card"),c=[e.value,t.innerHTML,i.clientWidth,i.clientHeight].join("|");if(c===a.noteFit)return;a.noteFit=c,e.style.maxHeight="68px";const o=t.offsetHeight+e.offsetHeight,r=[...t.children],m=r.length?r.at(-1).offsetTop+r.at(-1).offsetHeight-r[0].offsetTop:0;e.style.maxHeight=`${Math.round(Math.max(68,o*.45,o-Math.max(90,m+6)))}px`}function Ot({desk:e,config:t}){I(document.getElementById("desk-rounds"),`今日 ${e.rounds||0} 轮`),a.pomTabs.update(e),a.pomDial.update({...e,theme:O(e.theme)});const s=a.pomTabs.half();q(document.getElementById("pom-presets"),zs[s].map(r=>`<button class="chip-toggle" data-pom-min="${r}">${r}</button>`).join("")),document.querySelectorAll("[data-pom-min]").forEach(r=>{r.classList.toggle("on",Number(r.dataset.pomMin)===(s==="break"?e.break_minutes:e.minutes)),r.disabled=e.running||e.waiting});const n=Ns(e),i=document.getElementById("btn-pom-skip");I(document.getElementById("btn-pom-toggle"),n.toggle),n.skip&&I(i,n.skip),i.classList.toggle("hidden",!n.skip);const c=document.getElementById("pom-remind"),o=t.pom_remind||"smart";document.activeElement!==c&&(c.value=o),I(document.getElementById("pom-remind-help"),ga[o])}function qt(e){const t=e.desk,s=O(t.theme);Ot(e),t.running&&t.left>0&&t.left<=5&&t.left!==a.lastPomTick?(a.lastPomTick=t.left,_t(s,t.left)):(!t.running||t.left>5)&&(a.lastPomTick=-1);const n=t.tasks||[],i=n.filter(d=>d.done).length;I(document.getElementById("todo-count"),`${i} / ${n.length}`);const c=n.length?n.map((d,p)=>`
      <div class="todo-item ${a.popTodo===p?"pop":""} ${d.done?"is-done":""} ${t.active_task===p&&!d.done?"is-focus":""}" data-tidx="${p}">
        <button class="todo-check" data-tact="toggle">${d.done?"✓":""}</button>
        <span class="todo-text">${Fe(L(d.text))}</span>
        ${d.done?"":`<button class="todo-act" data-tact="focus" title="设为当前专注事项">${t.active_task===p?"★":"☆"}</button>`}
        <button class="todo-act" data-tact="delete" title="删除">×</button>
      </div>`).join(""):'<div class="scene-sub" style="text-align:center;padding:14px 4px;">暂无待办</div>';q(document.getElementById("todo-list"),c),q(document.getElementById("todo-foot"),a.cleared?`<span>已清除 ${a.cleared} 条</span><button class="link-btn" data-todo="undo">撤销</button>`:i?`<button class="link-btn" data-todo="clear">清除已完成（${i}）</button>`:""),a.popTodo=-1;const o=document.getElementById("quick-note");!a.noteDirty&&document.activeElement!==o&&o.value!==(t.note||"")&&(o.value=t.note||""),Le(),At(t),a.scaling||Ct(t.scale??1);const r=document.getElementById("widget-preview-stage"),m=As(e.live,t);(a.widgetPrevTheme!==s||!r.firstElementChild)&&(a.widgetPrevTheme=s,r.innerHTML=W(`<div class="w-art">${Cs(s,m)}<div class="pet-host"></div></div>`)),Os(r.querySelector(".sculpt-svg"),s,m),qs(r.querySelector(".pet-host"),s,e.live,e.config.pet!==!1)}const xe=(e,t,s)=>`<div class="seg-picker">${t.map(([n,i])=>`<button data-${e}="${n}" class="${n===s?"active":""}">${i}</button>`).join("")}</div>`;function zt(e){const t=e.analytics,s=(a.recapMode==="daily"?t.recap_daily:t.recap_weekly)||[];return`
    <div class="desk-head"><h3>用眼小结</h3>${xe("recap",[["daily","今日"],["weekly","本周"]],a.recapMode)}</div>
    <ul class="recap-list" data-keep-scroll>
      ${s.length?s.map(n=>`<li>${L(n)}</li>`).join(""):"<li>记录积累后会在这里总结你的用眼变化。</li>"}
    </ul>
    ${t.week?.use_s?'<button class="btn-ghost recap-picture" data-week="open">做成本周小结图</button>':""}`}const at={load:{name:"用眼量",help:"额外负担：看小字、画面偏亮、操作密集等让眼睛更累，折算成时间叠在上面。"},intensity:{name:"费眼程度",help:"柱子越高越费眼。1.4 倍表示用 1 分钟，相当于平常看 1.4 分钟。"},accept:{name:"休息意愿",help:"这个时段提醒你时，你愿意去休息的比例。"}};function Ba(e,t,s){const n=(r,m)=>Number(r?.[m])||0;if(t!=="load"){const r=t==="accept"?e.accept_rate:e.intensity,m=t==="accept"?1:Math.max(1.5,...(r||[]).map(d=>Number(d)||0));return{top:t==="accept"?"100%":`${m.toFixed(1)} 倍`,cols:Array.from({length:24},(d,p)=>{const f=r?.[p];return f==null?{parts:[],tip:"记录还不够"}:t==="accept"?{parts:[f],tip:`${Math.round(f*100)}% 愿意休息`}:{parts:[(f-1)/(m-1)],tip:`费眼程度 ${f.toFixed(2)} 倍`}})}}const i=e.avg_hours||s||[],c=Array.from({length:24},(r,m)=>{const d=n(e.avg_use_s,m);return d?{use:d,extra:n(e.avg_extra_s,m)}:{use:n(i,m),extra:0,old:!0}}),o=Math.max(900,Math.ceil(Math.max(...c.map(r=>r.use+r.extra))/900)*900);return{top:De(o),cols:c.map(r=>{if(!r.use)return{parts:[],tip:"没有记录"};const m=r.old?`总负荷 ${R(r.use)}`:`用眼 ${R(r.use)} · 额外负担 +${R(r.extra)}`;return{parts:[r.use/o,r.extra/o],tip:m}})}}function Ia(e){const t=e.analytics,s=(a.profileRange===30?t.peak_30:t.peak_7)||t.peak_7||{},n=a.profileMetric,i=at[n],[c,o]=We(e.desk.theme),{cols:r,top:m}=Ba(s,n,t.today_hours),d=new Set(s.peaks||[]),p=g=>String(g).padStart(2,"0"),f=r.map(({parts:g,tip:k},l)=>{const v=g.map((h,b)=>h>.004?`<i style="height:${Math.max(1.5,h*100).toFixed(1)}%;background:${b?o:c}"></i>`:"").reverse().join("");return`<div class="bar24-col ${d.has(l)?"peak":""}" data-tip="${p(l)}:00–${p(l+1)}:00 · ${k}" style="--i:${l}">
        <div class="bar24-plot"><div class="bar24-fill">${v}</div></div>
        <span class="bar24-lbl">${l%4===0||d.has(l)?p(l):""}</span>
      </div>`}).join(""),u=n==="load"?`<span><i style="background:${c}"></i>用眼时长</span><span><i style="background:${o}"></i>额外负担</span>`:"";return`
    <div class="desk-head"><h3>分时用眼统计</h3>${xe("prange",[[7,"近 7 天"],[30,"近 30 天"]],a.profileRange)}</div>
    <div class="hours-sub">
      <span class="scene-sub">最费眼的时段：<b>${L(s.peak_text||"统计中")}</b></span>
      ${xe("pmetric",Object.entries(at).map(([g,k])=>[g,k.name]),n)}
    </div>
    <div class="bar24" data-top="${m}">${f}</div>
    <div class="load-legend hours-legend">${u}<span class="scene-sub">${n==="load"?"每小时平均。":""}${i.help}</span></div>`}function Sa(e={}){const t=["near","glare","dynamic","interaction"].filter(s=>e[s]>=5).sort((s,n)=>e[n]-e[s]).map(s=>`${va[s]} +${R(e[s])}`);return t.length?`额外负担：${t.join("，")}`:"没有明显的额外负担"}function La(e){const t=e.analytics,s=O(e.desk.theme),n=(a.tlScope==="round"?t.timeline_round:t.timeline_today)||[];n.length&&!n.some(g=>g.id===a.selectedTlId)&&(a.selectedTlId=n[0].id);const i=n.find(g=>g.id===a.selectedTlId)||null,c=n.filter(g=>g.kind==="segment"),o=Math.max(60,...c.map(g=>g.duration_s||0)),r=g=>g.scene||g.task,m={};for(const g of c)m[r(g)]=(m[r(g)]||0)+(g.duration_s||0);const d=Object.entries(m).filter(([,g])=>g>0).sort((g,k)=>k[1]-g[1]),p=e.scene_choices||pa,f=d.length?`<div class="task-mix">${d.map(([g,k])=>`<div style="flex-grow:${k};background:${ke(s,g)}" title="${g} ${R(k)}"></div>`).join("")}</div>
       <div class="load-legend task-legend">${d.map(([g,k])=>`<span><i style="background:${ke(s,g)}"></i>${g} <b>${R(k)}</b></span>`).join("")}</div>`:"",u=n.map(g=>{const k=g.id===a.selectedTlId?"active":"";if(g.kind==="segment"){const v=Math.max(8,Math.round((g.duration_s||0)/o*100));return`<div class="tl-row ${k}" data-tlid="${g.id}">
          <span class="tl-time">${L(g.start_label)}</span>
          <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${v}%;background:${ke(s,r(g))}"></div></div>
          <span><b>${L(r(g))}</b> ${g.user_label?"✓":""}</span>
          <span class="tl-time">${R(g.duration_s)}</span>
        </div>`}const l=["rest","natural_rest"].includes(g.event_type);return`<div class="tl-row ${k}" data-tlid="${g.id}">
        <span class="tl-time">${L(g.time_label)}</span>
        <span class="tl-event">${l?"☾ 休息":"◌ 提醒"}</span>
        <span>${L(g.title)}</span>
        <span class="tl-time">${g.duration_s?R(g.duration_s):""}</span>
      </div>`}).join("");return`
    <div class="desk-head"><h3>使用时间线</h3>${xe("tlscope",[["round","本轮"],["today","今日"]],a.tlScope)}</div>
    ${f}
    <div class="tl-list" data-keep-scroll>
      ${u||'<div class="scene-sub" style="padding:14px;text-align:center;">切到其他应用工作后，这里会按时间列出每一段。</div>'}
    </div>
          ${i?`<div class="tl-detail">
                  ${i.kind==="segment"?`<div><b>${L(i.start_label)} · ${L(r(i))}</b>（${R(i.duration_s)}）</div>
                         <div style="margin-top:4px;color:var(--muted);">
                           ${Sa(i.load_delta)}
                         </div>
                         ${(i.notes||[]).length?`<div style="margin-top:4px;">${i.notes.map(g=>`<div>• ${L(g)}</div>`).join("")}</div>`:""}
                         <div class="tl-fb-row">
                           <button class="btn-ghost" data-annotate="${i.id}" data-alabel="correct" style="padding:4px 9px;font-size:12px;">识别准确</button>
                           <select class="field-input" data-annotate-pick="${i.id}" style="padding:3px 6px;font-size:12px;">
                             <option value="">改为…</option>${p.filter(g=>g!==r(i)).map(g=>`<option value="${g}">${g}</option>`).join("")}</select>
                         </div>`:`<div><b>${L(i.time_label)} · ${L(i.title)}</b></div>
                         <div style="margin-top:4px;color:var(--muted);">${L(i.detail||"")}</div>`}
                </div>`:""}`}function Ma(e){const t=(e.analytics.timing_rows||[]).map(s=>{const n=Math.round((s.posterior??0)*100);return`<div class="accept-row"><span>${L(s.label)}</span>
        <div class="tl-bar-track"><div class="tl-bar-fill" style="width:${n}%;background:var(--accent)"></div></div>
        <b>${n}%</b><span class="tl-time">${s.resolved||0} 次</span></div>`}).join("");return`${zt(e)}
    <div class="desk-head" style="margin-top:18px;"><h3>什么时候提醒，你更愿意休息</h3></div>
    <div class="accept-rows">${t||'<span class="scene-sub">有提醒记录后显示。</span>'}</div>`}const Ta={recap:zt,habits:Ma,hours:Ia,timeline:La,scenes:Ca,check:Oa,timing:ja,learn:Aa,apps:e=>Bs(e,We(e.desk.theme),a.allApps,fe(e))};function G(e){a.view!=="settings"&&document.querySelectorAll(`#view-${a.view} [data-insight]`).forEach(t=>{(a.view==="analytics"||t.offsetParent!==null)&&q(t,Ta[t.dataset.insight](e))})}async function nt(e){const t=e.target.closest("[data-annotate-pick]");if(!t?.value)return;const s=t.value;t.blur(),Q(O(a.state?.desk?.theme),!0),await y("annotate_timeline",{entry_id:Number(t.dataset.annotatePick),label:s})}async function it(e){const t=n=>e.target.closest(`[data-${n}]`)?.dataset[n],s={recap:"recapMode",tlscope:"tlScope",pmetric:"profileMetric"};for(const[n,i]of Object.entries(s)){const c=t(n);if(c)return a[i]=c,G(a.state),qe(n==="pmetric")}if(t("prange"))a.profileRange=Number(t("prange")),G(a.state),qe(!0);else if(t("annotate")){const n=e.target.closest("[data-annotate]");Q(a.state?.desk?.theme||0,!0),await y("annotate_timeline",{entry_id:Number(n.dataset.annotate),label:n.dataset.alabel})}else t("tlid")?(a.selectedTlId=Number(t("tlid")),G(a.state)):t("apps")==="open"?(a.setPage="camera",document.querySelector('[data-nav="settings"]').click()):t("apps")?(a.allApps=t("apps")==="all",G(a.state)):t("week")?($e(O(a.state.desk.theme)),ra(a.state)):t("cam")&&await Be(e,{dispatch:y},()=>{})}function qe(e){e&&document.querySelectorAll(".bar24").forEach(t=>ve(t,"grow"))}const ot=(e,t,s)=>`已有 ${e?.samples||0} ${s}${(e?.samples||0)<(e?.min_samples||t)?`，到 ${e?.min_samples||t} 次后启用`:""}`,Nt=["scenes","check","timing","learn"];function Ht(e){const t=document.getElementById("view-analytics"),s=m=>`<section class="desk-card" data-insight="${m}"></section>`;t.querySelector(".analytics-grid")||(t.innerHTML=`<div class="analytics-grid">
      <div class="analytics-col">${["recap","timeline","apps"].map(s).join("")}</div>
      <div class="analytics-col">${["hours",...Nt].map(s).join("")}</div>
    </div>`),G(e);const{timing_rows:n=[],scenes:i={},checkin:c}=e.analytics,{rows:o=[]}=e.camera?.apps||{},r=[t.clientWidth,e.config.camera,o.length>1&&Math.min(o.length,6),c?.count>0,n.length,Object.keys(i).length>>2].join();r!==a.columns&&(a.columns=r,Pa(t))}function Pa(e){const t=[...e.querySelectorAll(".analytics-col")],s=Nt.map(p=>e.querySelector(`[data-insight="${p}"]`)),n=t[0].offsetLeft===t[1].offsetLeft,i=p=>p.offsetHeight&&p.offsetHeight+14,[c,o]=t.map(p=>[...p.children].filter(f=>!s.includes(f)).reduce((f,u)=>f+i(u),0)),r=p=>Math.abs(c-o+s.reduce((f,u,g)=>f+(p&1<<g?i(u):-i(u)),0)),m=[...Array(2**s.length).keys()],d=n?0:m.reduce((p,f)=>r(f)<r(p)?f:p);s.forEach((p,f)=>t[d&1<<f?0:1].append(p))}function ja(e){return`
    <div class="desk-head">
      <h3>什么时候提醒，你更愿意休息</h3>
      <small>以后会优先选这些时候</small>
    </div>
    <table class="data-table">
      <thead><tr><th>时机</th><th>愿意休息</th><th>提醒过</th><th>最早什么时候提醒</th></tr></thead>
      <tbody>
        ${(e.analytics.timing_rows||[]).map(s=>`<tr>
              <td>${L(s.label)}</td>
              <td><b>${Math.round((s.posterior??0)*100)}%</b></td>
              <td>${s.resolved||0} 次</td>
              <td>${s.trigger==="threshold"||s.pre_due_gate>1?"到时间再提醒":`负荷到 ${Math.round((s.pre_due_gate??.85)*100)}%`}</td>
            </tr>`).join("")}
      </tbody>
    </table>`}function Aa(e){const t=e.analytics.ml||{};return`
    <div class="desk-head">
      <h3>软件学到了什么</h3>
      <small>${L(t.mode||"只学习，不改变提醒")}</small>
    </div>
    <div class="ml-card-item">
      <b>你会不会接受提醒</b> · ${ot(t.accept,20,"次回应")}
      <div class="scene-sub">${t.accept?.accuracy!=null?`猜对了 ${Math.round(t.accept.accuracy*100)}%`:"记录够了才会开始判断"}</div>
    </div>
    <div class="ml-card-item">
      <b>你适合多久休息一次</b> · ${ot(t.threshold,15,"次休息")}
      <div class="scene-sub">建议间隔为你设定时间的 ${Math.round((t.last_threshold_mult??1)*100)}%</div>
    </div>
    <div class="ml-card-item">
      <b>你在做什么</b> · 你确认或改过 ${t.task?.samples||0} 段
      <div class="scene-sub">认错时，在使用时间线里点那一段就能改</div>
    </div>`}function Ca(e){const t=O(e.desk.theme),s=Object.entries(e.analytics.scenes||{}).map(([i,c])=>[i,Object.values(c).reduce((o,r)=>o+r,0)]).filter(([,i])=>i>=30).sort((i,c)=>c[1]-i[1]),n=s[0]?.[1]||1;return`<div class="desk-head"><h3>今天的时间花在哪</h3><small>按天保存，只存时长</small></div>
    ${s.length?`<div class="scene-time">${s.map(([i,c])=>`<span>${Pt(i)} ${L(i)}</span><div class="tl-bar-track"><div class="tl-bar-fill" style="width:${Math.max(3,c/n*100).toFixed(0)}%;background:${ke(t,i)}"></div></div><b>${De(c)}</b>`).join("")}</div>`:'<div class="scene-sub">用上几分钟后，这里会列出每种场景的时长。</div>'}`}function Oa(e){const t=e.analytics.checkin;if(!t)return"";const s=Math.max(1,...t.table.flat()),n=["不累","有点累","很累"];return`<div class="desk-head"><h3>负荷估得准不准</h3><small>偶尔问一句「眼睛累吗」来核对</small></div>
    <div class="scene-sub">${t.ready?`估算和你的感受对得上 <b>${Math.round((t.match??0)*100)}%</b>，只看时长是 ${Math.round((t.time_match??0)*100)}%。${(t.match??0)>(t.time_match??0)+.03?"看画面和操作确实更准。":"目前还没比只看时长更准。"}${Math.abs(t.gain-1)>=.05?`画面的影响已按你调到 ${Math.round(t.gain*100)}%。`:""}`:`已回答 ${t.count} 次，满 ${t.need} 次后告诉你准不准。`}</div>
    ${t.count?`<div class="check-grid"><span></span>${n.map(c=>`<span>${c}</span>`).join("")}${["估算：轻","估算：中","估算：重"].map((c,o)=>`<span>${c}</span>${t.table[o].map((r,m)=>`<span class="cell ${o===m?"hit":""}" style="--v:${Math.round(r/s*46)}">${r||"·"}</span>`).join("")}`).join("")}</div><div class="scene-sub" style="margin-top:6px;">落在框里的越多，说明估得越准。</div>`:""}`}const Rt=[["remind","提醒与休息","M12 7v5l3.500 2M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 0 0 0-17"],["look","外观","M4 5.500h16v13H4zM4 16l4.500-5 3.500 4 2.500-2.500L20 17M15.500 9.200h.01"],["screen","屏幕","M3.500 5h17v11.500h-17zM9 20h6M12 16.500V20"],["camera","摄像头","M3.500 7h11.500v10H3.500zM15 11l5.500-3v8L15 13"],["apps","应用","M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM16.500 13.500v6M13.500 16.500h6"],["general","通用","M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"]];function qa(e){a.setPage=Rt.some(([t])=>t===e)?e:"remind",document.querySelectorAll("[data-set-page]").forEach(t=>t.setAttribute("aria-selected",t.dataset.setPage===a.setPage)),document.querySelectorAll(".set-page").forEach(t=>t.classList.toggle("hidden",t.id!==`set-${a.setPage}`))}const dt=()=>document.querySelectorAll("[data-needs]").forEach(e=>{const t=document.getElementById(`cfg-${e.dataset.needs}`);t&&(e.inert=!t.checked)});async function Dt(e){const t=await j("get_startup_status");!t||!t.status||(a.macStartupStatus=t.status,t.status!==e?.startup_status&&await y("sync_startup",{status:t.status,error:""}))}async function Wt(e){const t=await j("set_startup_enabled",{enabled:e});if(!t)return;a.macStartupStatus=t.status||"";const s=t.error?"macOS 没有允许修改开机启动项":"";await y("sync_startup",{startup:e,status:a.macStartupStatus,error:s}),s?ne(s):e&&a.macStartupStatus==="requiresApproval"?ne("需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动"):ne("已自动保存")}function K(e){const t=document.getElementById("view-settings"),s=e.config||{},n=e.sound_presets||[],i=O(e.desk?.theme),c=C(e),o=fe(e),r=a.macStartupStatus||e.startup_status||"",m=c&&!!s.startup&&!!r&&r!=="enabled",d=c&&r?r==="enabled":!!s.startup,p=c?e.startup_error||(r==="requiresApproval"?"需要在 macOS 系统设置 → 通用 → 登录项中允许本软件开机启动":m?"你在系统设置里关闭了开机自启，软件不会自动重新打开。如需恢复，请重新勾选或在系统设置中开启":"安静地待在菜单栏，上次开着的摆件会回到原来的位置"):e.startup_error||"安静地待在托盘，上次开着的摆件会回到原来的位置",f=(l,v,h,b,M,B,E="",$="")=>`
    <div class="form-row">
      ${$?`<div><div>${v}</div><div class="scene-sub">${$}</div></div>`:`<span>${v}</span>`}
      <div class="stepper">
        <button type="button" class="step-btn" data-step="${l}" data-delta="${-B}">−</button>
        <input type="number" id="cfg-${l}" value="${h}" min="${b}" max="${M}" step="${B}" />
        <button type="button" class="step-btn" data-step="${l}" data-delta="${B}">+</button>
        ${E?`<span class="scene-sub" style="min-width:22px;">${E}</span>`:""}
      </div>
    </div>`,u=(l,v,h,b="")=>`
    <div class="form-row">
      <div><div>${v}</div>${b?`<div class="scene-sub">${b}</div>`:""}</div>
      <input type="checkbox" id="cfg-${l}" ${h?"checked":""} />
    </div>`,g=(l,v)=>`<div class="set-page ${a.setPage===l?"":"hidden"}" id="set-${l}" role="tabpanel" aria-labelledby="set-tab-${l}">${v}</div>`;t.innerHTML=W(`
    <aside class="set-side">
      <div class="set-nav" role="tablist" aria-label="设置分类">
        ${Rt.map(([l,v,h])=>`<button type="button" role="tab" id="set-tab-${l}" aria-controls="set-${l}" aria-selected="${a.setPage===l}" data-set-page="${l}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${h}"/></svg><span>${v}</span></button>`).join("")}
      </div>
      <div class="set-extra">
        <div class="seg-picker" role="group" aria-label="界面语言">${pt.map(([l,v])=>`<button type="button" data-lang-pick="${l}" class="${l===Ie()?"active":""}" translate="no" lang="${l}">${v}</button>`).join("")}</div>
        <button type="button" class="btn-ghost" id="btn-tour">新手教程</button>
        <span class="scene-sub">改动会自动保存</span>
      </div>
    </aside>
    <div class="set-main">
    ${g("remind",`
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
          ${f("adaptive_min","连续用眼多久提醒",Math.round((s[s.strategy==="fixed"?"fixed_s":"adaptive_s"]||1800)/60),10,90,5,"分","按用眼负荷调整时，轻松的话最多晚六分之一，费眼的话最多早三分之一")}
          ${f("max_break_s","每次最多休息",s.max_break_s??120,45,300,15,"秒","当天用眼越久，建议的休息越长，但不超过这里")}
          ${f("effective_break_s","休息多久重新计时",s.effective_break_s??60,20,180,10,"秒","歇到一半，用眼时间就减少约八成，这样抽空歇一下也划算。这是为了方便坚持，不是医学标准。歇得更久，下一轮会长一些")}
          ${f("return_prompt_min","离开多久后，回来时询问是否休息过",Math.round((s.return_prompt_s||300)/60),2,20,1,"分")}
          <div class="form-row">
            <div><div>番茄钟专注时的休息提醒</div><div class="scene-sub">智能：先不打扰，负荷超过平时两倍才提醒。到了番茄钟自己的休息，不会再另外提醒</div></div>
            <select id="cfg-pom_remind">
              ${Tt.map(([l,v])=>`<option value="${l}" ${(s.pom_remind||"smart")===l?"selected":""}>${v}</option>`).join("")}
            </select>
          </div>
        </section>
        <section class="desk-card">
          <div class="desk-head"><h3>声音</h3></div>
          ${u("sound","播放提示音",s.sound!==!1)}
          <div class="form-row" data-needs="sound">
            <div><div>提示音色</div><div class="scene-sub">每个主题各记一种，当前是「${Se[i].name}」</div></div>
            <div style="display:flex;gap:6px;align-items:center;">
              <select id="cfg-sound_preset">
                ${n.map(l=>`<option value="${l.code}" ${s.sound_preset===l.code?"selected":""}>${L(l.label)}</option>`).join("")}
              </select>
              <button type="button" class="btn-ghost" id="btn-test-sound" style="padding:5px 9px;font-size:12px;">试听</button>
            </div>
          </div>
          <div class="form-row" data-needs="sound">
            <div><div>背景音</div><div class="scene-sub">当前是「${rs[i].name}」。选「一直」时，锁屏、开会和 10 分钟没操作时会停。提示音和按键音不受影响</div></div>
            <div style="display:flex;gap:10px;align-items:center;">
              <button type="button" class="btn-ghost" id="btn-test-scape" style="padding:5px 9px;font-size:12px;">试听</button>
              <select id="cfg-rest_sound" aria-label="背景音">
                ${fa.map(([l,v])=>`<option value="${l}" ${s.rest_sound===l?"selected":""}>${v}</option>`).join("")}
              </select>
            </div>
          </div>
          <div data-needs="sound">
            ${f("volume","音量",s.volume??80,10,100,10,"%")}
          </div>
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>什么时候提醒</h3><small>习惯数据只存在这台电脑上</small></div>
          <div class="scene-sub">看视频、玩游戏和全屏时也会提醒，卡片在主屏右下角，不抢键盘。你在打字时，它会等你停手，最多等 3 分钟。有些游戏独占全屏，卡片显示不出来，会先响一声，退出后再弹。想让某个应用不提醒，到「单独设置应用」里加上它。</div>
          ${u("pre_due","快到时间时，趁你停手提醒",s.pre_due!==!1,"比如刚切换窗口、停下打字或暂停视频")}
          ${u("auto_end_rest","休息够了，回来操作就自动结束",s.auto_end_rest!==!1)}
          ${u("post_game","游戏结束后建议休息",s.post_game!==!1)}
          ${u("game_cue","玩游戏时，等你停手再提醒",!!s.game_cue,"到时间后，停手 10 秒就弹卡片，最多等 3 分钟；关掉就到点直接弹")}
          ${u("meeting_quiet","开会时不提醒",s.meeting_quiet!==!1,"别的软件在用麦克风或摄像头时先不弹卡片，用完再提醒，Discord 除外。只看有没有在用，不录音，也不看画面")}
          ${u("hourly_adapt","在你最费眼的时段提前提醒",!!s.hourly_adapt)}
          ${u("checkin","偶尔问一句「眼睛累吗」",s.checkin!==!1,"一天最多两次，用来检查负荷估得准不准")}
          ${u("ml_assist","根据过往习惯调整提醒",!!s.ml_assist,"关闭时只学习，不改变提醒")}
        </section>
      </div>`)}
    ${g("look",`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>外观主题</h3><small>切换界面与桌面摆件风格</small></div>
        <div class="theme-gallery">
        ${gt.map(l=>`
          <button type="button" class="theme-card ${i===l.id?"active":""}" data-theme-pick="${l.id}">
            <div class="theme-swatch-bar">
              <span style="flex:1.2;background:${l.heroBg}"></span>
              <span style="flex:1;background:${l.swatch}"></span>
              <span style="flex:1;background:${l.swatch2}"></span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b>${l.name}</b>
              <span class="scene-sub">${ue[l.id].length>1?`${ue[l.id].length} 处景色`:l.mode}</span>
            </div>
            <span class="scene-sub">${l.desc}</span>
          </button>`).join("")}
        </div>
      </section>
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>主页布局</h3></div>
        <div class="layout-row">
        ${wa.map(([l,v,h])=>`
          <button type="button" class="layout-card ${(s.home_layout||"even")===l?"active":""}" data-layout-pick="${l}">
            <span class="layout-sketch sketch-${l}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <span><b>${v}</b><span class="scene-sub">${h}</span></span>
          </button>`).join("")}
        </div>
      </section>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>景色</h3></div>
          ${u("sky","景色随日出日落变化",s.sky!==!1,e.sky?`今天日出 ${et(e.sky.local.rise)}，日落 ${et(e.sky.local.set)}`:"")}
          ${u("ui_sky","界面配色跟着景色的时间变",s.ui_sky!==!1,"景色到了夜里，界面也换成深色；清晨和黄昏稍微偏暖")}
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
          ${u("pet","显示小动物",s.pet!==!1,"你坐久了它会打哈欠，你休息时它也睡")}
          ${u("motion","播放动画",s.motion!==!1,"关闭后背景、摆件和切换效果都会静止")}
          <div class="form-row" data-needs="motion">
            <div><div>动画帧率</div><div class="scene-sub">越高越顺，也越耗电</div></div>
            <select id="cfg-fps">${us.map(l=>`<option value="${l}" ${(s.fps||60)===l?"selected":""}>${l} 帧</option>`).join("")}</select>
          </div>
          ${u("dim_rest","闭眼休息时调暗界面",s.dim_rest!==!1)}
        </section>
      </div>`)}
    ${g("screen",`
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>画面分析</h3></div>
          ${u("visual_trial","把画面内容计入负荷",s.visual_trial!==!1,"看小字、画面偏亮时会早些提醒；不保存截图")}
          <div data-needs="visual_trial">
            ${f("visual_percent","画面对计时的影响",s.visual_percent??100,0,150,10,"%")}
          </div>
          <div class="form-row">
            <div><div>屏幕亮度</div><div class="scene-sub">${c?"Mac 版读不到屏幕亮度，保持未知，可以自己选一档":e.signals.backlight_read!=null?`读到${e.signals.monitors>1?"主屏":"当前屏幕"}是 ${Math.round(e.signals.backlight_read*100)}%${e.signals.monitors>1?"。其他屏幕按同样亮来算，请把它们调到看起来差不多亮":""}`:"这块屏幕读不到亮度，可以自己选一档"}</div></div>
            <select id="cfg-backlight">${[["auto",c?"保持未知":"自动读取"],["low","偏暗"],["mid","适中"],["high","偏亮"]].map(([l,v])=>`<option value="${l}" ${(s.backlight||"auto")===l?"selected":""}>${v}</option>`).join("")}</select>
          </div>
          ${u("capture_games","玩游戏时也分析画面",!!s.capture_games)}
          ${u("game_kind","猜游戏类型（测试）",s.game_kind!==!1,"只统计按键属于哪一类，不记录按了什么；目前不影响提醒")}
        </section>
      </div>
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>自动调暗屏幕</h3><small id="dim-now"></small></div>
          ${u("auto_dim","屏幕太亮时，慢慢调暗",!!s.auto_dim,c?"晚上画面偏亮时才调，白天不调。开头很慢，再渐渐加快。所有显示器一起变，系统截图和录屏也会跟着变暗":"晚上画面偏亮时才调，白天不调。开了摄像头，就看画面比房间亮多少。开头很慢，再渐渐加快")}
          ${c?"":`<div class="form-row">
            <div>调暗方式</div>
            <select id="cfg-dim_by">${[["picture","软件调光"],["lamp","屏幕调光"]].map(([l,v])=>`<option value="${l}" ${(s.dim_by||"picture")===l?"selected":""}>${v}</option>`).join("")}</select>
          </div>
          <dl class="dim-ways scene-sub">
            <div><dt>软件调光</dt><dd>把画面变暗，不动显示器的设置，没有次数限制。所有显示器一起变，有些截图和录屏也会变暗，有的显示器上文字周围会有亮点</dd></div>
            <div><dt>屏幕调光</dt><dd>直接调低显示器自己的亮度，白底更干净，每台按自己的画面分开调，但要每台都支持</dd><dd>有的显示器会记住每次亮度改动，次数太多，以后可能存不住设置，但不会伤屏幕。所以屏幕调光会尽量少调，当天调得太多时，亮度先停几个小时不变</dd></div>
          </dl>`}
          <div class="scene-sub" id="dim-guess" style="margin:8px 0;" hidden></div>
          ${f("dim_max","最多调暗",s.dim_max??30,10,50,5,"%")}
          <div data-needs="auto_dim">
            ${u("dim_games","玩游戏和全屏时也调",!!s.dim_games,c?"游戏和全屏视频时也会盖上暗色层，需要原画色彩或低干扰时建议关闭":"用软件调光时，画面可能会晚约 0.01 秒出现，玩拼反应的游戏最好别开")}
          </div>
          <div class="form-row">
            <div><div>先看看效果</div><div class="scene-sub">调到最暗，几秒后自动恢复</div></div>
            <button type="button" class="btn-ghost" id="btn-dim-try">试一下</button>
          </div>
        </section>
      </div>`)}
    ${g("camera",ms(e,{stepField:f,checkField:u}))}
    ${g("apps",`
      <section class="desk-card wide-card">
        <div class="desk-head"><h3>单独设置应用</h3><small>类型认错时直接指定，点亮的就是在这个应用里关掉的</small></div>
        <div id="off-list"></div>
        <div class="kind-add">
          <input type="text" class="field-input" id="off-app" list="off-apps" maxlength="120" placeholder="${c?"选择或输入应用名":"选择或输入程序名"}" />
          <datalist id="off-apps">${a.apps.map(l=>`<option value="${L(c?se(l,o):l)}"></option>`).join("")}</datalist>
          <button type="button" class="btn-ghost" id="btn-off-add">添加</button>
        </div>
        ${a.apps.length?`<div class="scene-sub" style="margin:10px 0 6px;">正在运行，点一下加入：</div>
               <div class="chip-row">
                 ${a.apps.slice(0,10).map(l=>`<button type="button" class="chip-toggle" data-off-add="${L(l)}">+ ${Fe(L(c?se(l,o):l))}</button>`).join("")}
               </div>`:""}
        <details class="set-more"><summary>这些开关是什么意思</summary>
          <div class="scene-sub">不提醒：不弹提醒，也不响提示音。不检测：不分析画面，也不猜你在做什么，用眼时间照常算。不调亮度：用它时屏幕保持原样，适合修图和看电影。摄像头：开会或直播要用时，让给那个应用。</div>
          <div class="scene-sub">指定类型后不再猜，全屏打字也不会当成游戏。浏览器里什么页面都有，最好别指定。</div>
        </details>
      </section>`)}
    ${g("general",`
      <div class="set-col">
        <section class="desk-card">
          <div class="desk-head"><h3>启动</h3></div>
          ${u("startup",c?"登录时自动启动":"开机时自动启动",d,p)}
          ${c&&(m||r==="requiresApproval")?'<div class="form-row"><span></span><button type="button" class="btn-ghost" id="btn-open-login-items">打开登录项设置</button></div>':""}
        </section>
        ${Ys(s,u)}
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
  `),dt(),Gt(s),Yt(e),wt(e),we(),t.querySelectorAll("select").forEach(l=>{l.addEventListener("wheel",v=>v.preventDefault(),{passive:!1})});const k=()=>ie({sound_preset:document.getElementById("cfg-sound_preset").value,volume:Number(document.getElementById("cfg-volume").value)},"start",{force:!0});document.getElementById("cfg-sound_preset").addEventListener("change",l=>{k(),y("desk_set_sound",{preset:l.target.value})}),t.onchange=async l=>{if(dt(),l.target.dataset.kindOf)return Wa(l.target.dataset.kindOf,l.target.value);const v=l.target.dataset.offEye;if(v)return re(v,[...(a.state.config.app_off?.[v]||[]).filter(h=>!h.startsWith("camera")),...l.target.value?[l.target.value]:[]]);if(c&&l.target.id==="cfg-startup"){await Wt(l.target.checked),K(a.state);return}l.target.id.startsWith("cfg-")&&l.target.id!=="cfg-sound_preset"&&lt()},document.getElementById("off-app").addEventListener("keydown",l=>{l.key==="Enter"&&!l.isComposing&&document.getElementById("btn-off-add").click()}),t.onclick=async l=>{const v=l.target.closest("[data-theme-pick]");if(v){const w=Number(v.dataset.themePick);mt(w);const P=(await ge("desk_set_theme",{theme:w}))?.state||await me();Fa(l,()=>{ee(P),K(P)});return}const h=l.target.closest("[data-lang-pick]");if(h)return Ft(h.dataset.langPick);if(l.target.closest("#btn-tour"))return Vt();if(Qs(l))return;const b=l.target.closest("[data-set-page]");if(b)return b.dataset.setPage===a.setPage?void 0:(a.armed&&je(""),qa(b.dataset.setPage),document.querySelector(".view-scroll").scrollTop=0,ve(document.getElementById(`set-${a.setPage}`),"view-enter"),A(a.state?.desk?.theme||0));const M=l.target.closest("[data-layout-pick]");if(M){const w=await y("save_config",{config:{home_layout:M.dataset.layoutPick}});return K(w?.state||a.state)}const B=l.target.closest("[data-step]");if(B){const w=document.getElementById(`cfg-${B.dataset.step}`);w&&(w.value=String(Math.max(Number(w.min),Math.min(Number(w.max),Number(w.value)+Number(B.dataset.delta)))),A(a.state?.desk?.theme||0),clearTimeout(a.stepTimer),a.stepTimer=setTimeout(lt,400));return}if(await Be(l,{state:()=>a.state,dispatch:y},()=>K(a.state)))return;const E=l.target.closest("[data-off-switch]");if(E){const w=E.closest("[data-off-of]").dataset.offOf,T=a.state.config.app_off?.[w]||[],P=E.dataset.offSwitch;return A(a.state?.desk?.theme||0),re(w,T.includes(P)?T.filter(H=>H!==P):[...T,P])}const $=l.target.closest("[data-off-drop]");if($)return re($.dataset.offDrop,null);const _=l.target.closest("[data-off-add]");if(_)return rt(_.dataset.offAdd);if(l.target.closest("#btn-off-add")){const w=document.getElementById("off-app");w.value.trim()&&await rt(w.value.trim())&&(w.value="");return}if(l.target.closest("#btn-open-login-items"))return void j("open_login_items_settings");if(l.target.closest("#btn-widget-reset"))return void j("reset_widget");if(l.target.closest("#btn-dim-try"))return void y("preview_dim");if(l.target.closest("#btn-test-scape")){a.ambience||kt(i,{volume:Number(document.getElementById("cfg-volume").value)},10,{night:oe(a.state).phase==="night",force:!0});return}if(l.target.closest("#btn-test-sound")){k();return}const x=l.target.closest("[data-reset]");if(x){const w=x.dataset.reset,T=a.armed===w;if(je(T?"":w),!T)return;const P=await y(w);K(P?.state||a.state),ne(ze[w].done);return}a.armed&&je("")}}function ct(){const e=bt();document.title=e,j("set_words",{titles:{main:e,widget:`${e} · ${S("桌面摆件")}`,cue:`${e} · ${S("提醒")}`},menu:[S("打开主界面"),S("显示 / 隐藏桌面摆件"),S("重置摆件位置"),S("退出{a}",{a:e})]})}function Ue(e){document.querySelectorAll("[data-nav]").forEach(t=>t.classList.toggle("active",t.dataset.nav===e));for(const t of["main","analytics","settings"])document.getElementById(`view-${t}`).classList.toggle("hidden",t!==e)}function za(){document.querySelector(".vista-view [data-close]")?.click(),a.view!=="main"&&(Ue(a.view="main"),ve(document.getElementById("view-main"),"view-enter")),document.querySelector(".view-scroll").scrollTop=0}function Na(){try{const e=JSON.parse(sessionStorage.back||"null");return delete sessionStorage.back,e}catch{return null}}async function Ft(e,t=""){if(e!==Ie()){try{sessionStorage.back=JSON.stringify({view:a.view,page:a.setPage,step:t,top:document.querySelector(".view-scroll").scrollTop,look:{...document.body.dataset}})}catch{}await ge("save_config",{config:{lang:e}}),ws(e)}}async function Ut(){return!C(a.state)||!a.inTauri?!0:!!await j("request_screen_permission")}function Vt(e=0){document.querySelector('[data-nav="main"]').click(),a.opened=a.state.config.home_layout==="immerse",he(),ea({state:()=>a.state,dispatch:y,lang:Ft,setStartup:Wt,requestScreenPermission:Ut,widget:async t=>{a.inTauri&&await j("toggle_widget",{open:t}),await y("desk_widget_config",{widget_open:t})}},e)}function Ha(){const e=o=>document.getElementById(`cfg-${o}`),t=o=>{const r=e(o);if(!r)return;const m=Math.round(Number(r.value))||Number(r.min);return Number(r.value=String(Math.max(Number(r.min),Math.min(Number(r.max),m))))},s=["startup","sky","ui_sky","pet","checkin","game_kind","pre_due","auto_end_rest","post_game","game_cue","meeting_quiet","hourly_adapt","ml_assist","sound","dim_rest","motion","visual_trial","capture_games","auto_dim","dim_games","camera_auto","camera_tips","camera_scene","camera_apps","update_check"],n={};for(const o of s){if(o==="startup"&&C(a.state))continue;const r=e(o);r&&(n[o]=r.checked)}for(const o of["strategy","pom_remind","rest_sound","zone","backlight","dim_by","widget_fullscreen"]){const r=e(o);r&&(n[o]=r.value)}for(const o of["max_break_s","effective_break_s","visual_percent","volume","dim_max","near_cm"]){const r=t(o);r!==void 0&&(n[o]=r)}e("fps")&&(n.fps=Number(e("fps").value));const i=t("adaptive_min");i!==void 0&&(n.adaptive_s=i*60,n.fixed_s=i*60);const c=t("return_prompt_min");return c!==void 0&&(n.return_prompt_s=c*60),n}async function lt(){clearTimeout(a.stepTimer);const e=a.state?.config||{},t=Object.fromEntries(Object.entries(Ha()).filter(([n,i])=>JSON.stringify(i)!==JSON.stringify(e[n])));if(!Object.keys(t).length)return;const s=await y("save_config",{config:t});ne(s?.ok===!1?"没有保存成功，请再试一次":s?.state?.startup_error||"已自动保存")}function ne(e){const t=document.getElementById("settings-save-msg");t.textContent=S(e),t.classList.add("on"),clearTimeout(a.noteTimer),a.noteTimer=setTimeout(()=>t.classList.remove("on"),1800)}const Ra=[["","摄像头照常"],["camera","在前台时关摄像头"],["camera_open","开着就关摄像头"]],Da=[["remind","不提醒"],["watch","不检测"],["dim","不调亮度"]];async function Kt(e,t){const s=await y(e,t);return ne(s?.ok===!1?"这个程序名用不了":"已自动保存"),Gt(a.state?.config),s?.ok!==!1}async function Wa(e,t){return a.state?.config?.app_off?.[e]||await y("set_app_off",{app:e,off:[]}),Kt("set_app_kind",{app:e,kind:t})}const re=(e,t)=>Kt("set_app_off",{app:e,off:t});function rt(e){if(C(a.state)){const s=String(e||"").trim();if(!s)return!1;const n=s.toLowerCase(),i=fe(a.state),o=Object.entries(i).find(([,r])=>r.toLowerCase()===n)?.[0]||n;return re(o,a.state?.config?.app_off?.[o]||[])}const t=e.toLowerCase().replace(/^[^.]+$/,"$&.exe");return re(t,a.state?.config?.app_off?.[t]||[])}function Gt(e){const t=e?.app_kinds||{},s=e?.app_off||{},n=C(a.state),i=fe(a.state),c=Da;document.getElementById("off-list").innerHTML=W([...new Set([...Object.keys(t),...Object.keys(s)])].sort((o,r)=>n?se(o,i).localeCompare(se(r,i)):o.localeCompare(r)).map(o=>{const r=n?se(o,i):o;return`
      <div class="form-row app-row" data-off-of="${L(o)}">
        <span class="kind-name">${Fe(L(r))}</span>
        <span class="kind-set">
          <select data-kind-of="${L(o)}" aria-label="${L(r)} 的类型"><option value="">自动判断类型</option>${(a.state?.scene_choices||[]).map(m=>`<option value="${m}" ${m===t[o]?"selected":""}>${m}</option>`).join("")}</select>
          ${c.map(([m,d])=>`<button type="button" class="chip-toggle ${s[o]?.includes(m)?"on":""}" data-off-switch="${m}" aria-pressed="${!!s[o]?.includes(m)}">${d}</button>`).join("")}
          <select data-off-eye="${L(o)}" aria-label="用这个应用时的摄像头">${Ra.map(([m,d])=>`<option value="${m}" ${(s[o]?.find(p=>p.startsWith("camera"))||"")===m?"selected":""}>${d}</option>`).join("")}</select>
          <button type="button" class="btn-ghost" data-off-drop="${L(o)}" aria-label="从名单里去掉 ${L(r)}">×</button>
        </span>
      </div>`}).join(""))}function Yt(e){const t=document.getElementById("dim-now");if(t&&e.dim){t.textContent=fs(e.dim)+vs(e.dim);const s=document.getElementById("dim-guess");s.textContent=hs(e.dim),s.hidden=!s.textContent}}const ze={reset_config:{label:"恢复默认设置",ask:"计时、提醒、声音、动画和氛围会回到默认值，开机启动不变。习惯记录、统计、待办、便签、主题、单独设置的应用和屏幕分析授权都会保留。",done:"已恢复默认设置"},reset_learning:{label:"重置习惯记录",ask:"软件学到的提醒偏好和活动偏好会清空，无法撤销。设置不变。",done:"已重置习惯记录"}};function je(e){a.armed=e,document.querySelectorAll("[data-reset]").forEach(t=>{const s=t.dataset.reset===e;t.classList.toggle("is-danger",s),t.textContent=S(s?"确定，继续":ze[t.dataset.reset].label)}),document.getElementById("reset-note").textContent=S(ze[e]?.ask||"")}function Fa(e,t){if(document.body.classList.contains("no-motion")||matchMedia("(prefers-reduced-motion: reduce)").matches||a.revealing||!document.startViewTransition)return t();a.revealing=!0;const{clientX:n,clientY:i}=e,c=Math.hypot(Math.max(n,innerWidth-n),Math.max(i,innerHeight-i)),o=document.startViewTransition(t);o.finished.finally(()=>a.revealing=!1),o.ready.then(()=>document.documentElement.animate({clipPath:[`circle(0 at ${n}px ${i}px)`,`circle(${c}px at ${n}px ${i}px)`]},{duration:620,easing:"cubic-bezier(.4,0,.2,1)",pseudoElement:"::view-transition-new(root)"})).catch(()=>{})}function ee(e){if(!e||os(e.config))return;a.state=e;const t=!!e.live.rest;t&&a.resting===!1&&za(),a.resting=t;const s=O(e.desk?.theme),n=e.desk?.sound!==!1;yt(n),ds(C(e)),e.last_toast&&e.last_toast.id>a.lastToastId&&(a.lastToastId=e.last_toast.id,e.last_toast.sound&&e.config?.sound!==!1&&ie(e.config,e.last_toast.sound));const i=e.config.rest_sound==="always"?30:e.live.rest?.left||0;if(e.live.ambience&&i>0&&n?(a.ambience=!0,kt(s,e.config,i,{night:oe(e).phase==="night"})):a.ambience&&(a.ambience=!1,Ss()),a.inTauri){cs(e);const c=e.live.prompt?`p:${e.live.prompt.key}:${e.live.prompt.escalation}`:e.live.pending_return?`r:${e.live.pending_return.away_s}`:e.desk.card?`b:${e.desk.card}`:e.live.checkin?"c":e.camera?.hold==="ask"?"a":e.camera?.tip?`t:${e.camera.tip.id}`:"";c!==a.lastCueKey&&(a.lastCueKey=c,c&&$t({type:"cue"}),j("show_cue",{show:!!c}))}document.hidden&&C(e)||(document.body.classList.toggle("no-motion",e.config?.motion===!1),ls(e.config?.fps,C(e)),Ee(),Yt(e),wt(e),he(e),a.theme!==s&&(a.theme=s,ma(document.getElementById("ambient"),s)),document.body.dataset.theme=String(s),I(document.getElementById("brand-badge"),Se[s].badge),I(document.getElementById("btn-sound-toggle"),n?"🔊":"🔇"),Ea(e),qt(e),a.view==="analytics"?Ht(e):G(e))}async function Ua(){Qt(),Zt(Ls);const e=Na();e&&Object.assign(document.body.dataset,e.look),ba(),e&&(Ue(a.view=e.view),a.setPage=e.page),a.inTauri=await Ne(),ct(),a.inTauri&&j("fit_main",{ratio:window.devicePixelRatio||1}),window.addEventListener("resize",()=>a.state&&G(a.state)),new ResizeObserver(Le).observe(document.getElementById("quick-note").closest(".desk-card")),Ee(),document.addEventListener("visibilitychange",()=>{document.hidden||(a.touched=Date.now()),Ee(),document.hidden?jt():a.state&&C(a.state)&&ee(a.state)}),es(()=>O(a.state?.desk?.theme)),await ts(),ct();const t=new URLSearchParams(window.location.search);let s=await me();if(t.has("theme")){const o=await ge("desk_set_theme",{theme:O(t.get("theme"))});o?.state&&(s=o.state)}if(ee(s),a.inTauri){C(s)&&await Dt(s),s?.desk?.widget_open&&j("toggle_widget",{open:!0});const{listen:o}=await ut(async()=>{const{listen:r}=await import("./event-Cs6lN1fb.js");return{listen:r}},__vite__mapDeps([0,1]),import.meta.url);o("main-hover",Ce),o("widget-visible",r=>a.state?.desk.widget_open!==r.payload&&y("desk_widget_config",{widget_open:r.payload}))}Zs(()=>a.state?.config?.update_check===!0);let n=t.get("view"),i=t.get("tour")??(s?.config?.toured===!1?0:"");if(e)i=e.step,e.view==="settings"&&s&&(a.apps=await ht(),K(s)),document.querySelector(".view-scroll").scrollTop=e.top;else if(n){const o=document.querySelector(`[data-nav="${n}"]`);o&&o.click()}i!==""&&s&&Vt(Number(i)||0);const c=async()=>{const o=await me();ee(o),a.stopTicker&&a.tickerUsesWorker!==C(o)&&(a.stopTicker(),a.tickerUsesWorker=C(o),a.stopTicker=Ke(c,1e3,a.tickerUsesWorker))};ss(o=>{o.type==="changed"&&c(),!(o.type!=="calibrate"||document.querySelector(".tour"))&&(a.setPage="camera",document.querySelector('[data-nav="settings"]').click(),as({state:()=>a.state,dispatch:y},()=>K(a.state)))}),a.tickerUsesWorker=C(s),a.stopTicker=Ke(c,1e3,a.tickerUsesWorker)}Ua();
