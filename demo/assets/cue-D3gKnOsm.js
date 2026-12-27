const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./event-Cs6lN1fb.js","./core-BUhCcD2K.js"])))=>i.map(i=>d[i]);
import{s as j,w as O,i as R,_ as D,a as N,f as w,o as V,b as F,c as b,d as U,t as I,e as W,l as q,g as G,h as K,j as h,T as J,k as d,p as Q,m as p,n as y,q as X,r as Y,u as Z,v as ee}from"./audio-DBVN3FuL.js";const te=3e4,ae=7e3;function ie({setTimeout:e=globalThis.setTimeout.bind(globalThis),clearTimeout:a=globalThis.clearTimeout.bind(globalThis),onExpire:t=()=>{},moveMs:i=te,leaveMs:n=ae}={}){let o=null,l=!1;function f(){o!==null&&(a(o),o=null)}function r(m){f(),!(!m||m<=0)&&(o=e(()=>{o=null,l=!1,t()},m))}return{arm(m){f(),l=!!(m&&m>0),l&&r(m)},onMove(){l&&r(i)},onLeave(){l&&r(n)},disarm(){l=!1,f()},isArmed(){return l}}}async function se({hasPrompt:e,fade:a,hide:t}){try{e&&await a()}catch{}finally{await t()}}const L=e=>String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),ne=424,oe=20;let c=!1,x=null,k="",T="",E=0;const s=ie({onExpire:async()=>{c&&await se({hasPrompt:!!x?.live.prompt,fade:()=>p("fade"),hide:()=>d("show_cue",{show:!1})})}});function $(){const e=document.getElementById("cue-card");if(!c||!e)return;const a=Math.ceil(e.offsetHeight+2*oe+(b(x)?6:0)),t=`${a}@${window.devicePixelRatio}`;t!==T&&(T=t,d("fit_cue",{width:ne,height:a,ratio:window.devicePixelRatio}))}const S={pom_more:"desk_pom_more",pom_skip:"desk_pom_skip",pom_go:"desk_pom_toggle",pom_stop:"desk_pom_reset"};async function z(e,a={}){const t=x?.desk?.theme??0;if(e==="start_rest")s.disarm(),Q(x?.config,"start"),await p("start_rest"),c&&(await d("show_cue",{show:!1}),await d("open_main"));else if(S[e])s.disarm(),y(t),await p(S[e]),c&&await d("show_cue",{show:!1});else if(e==="replace_activity"){y(t);const i=await p("replace_activity");i?.state&&_(i.state)}else e==="snooze"?(s.disarm(),y(t),await p("snooze",a.minutes?{minutes:Number(a.minutes)}:{}),c&&await d("show_cue",{show:!1})):e==="eyes"||e==="eyes_skip"?(s.disarm(),y(t),await p("checkin",{answer:e==="eyes"?Number(a.answer):null}),c&&await d("show_cue",{show:!1})):e==="cam_yes"||e==="cam_no"?(s.disarm(),y(t),await p("camera_answer",{open:e==="cam_yes"}),c&&await d("show_cue",{show:!1})):e==="tip_cal"?(s.disarm(),y(t),await p("camera_tip_done"),c&&(await d("show_cue",{show:!1}),await d("open_main")),X({type:"calibrate"})):e==="tip_done"||e==="tip_never"?(s.disarm(),y(t),e==="tip_never"&&await p("save_config",{config:{camera_tips:!1}}),await p("camera_tip_done"),c&&await d("show_cue",{show:!1})):e==="confirm_return"&&(s.disarm(),a.rested&&Y(t,!0),await p("confirm_return",a),c&&await d("show_cue",{show:!1}))}function _(e){if(!e||U(e.config))return;x=e;const a=I(e.desk.theme);document.body.dataset.theme=String(a),W(e),document.body.classList.toggle("no-motion",e.config?.motion===!1),q(e.config?.fps,b(e)),G(e.desk.sound!==!1),K(b(e));const t=document.getElementById("cue-root"),i=e.live.prompt,n=e.live.pending_return,o=!i&&!n&&e.desk.card,l=!i&&!n&&!o&&e.live.checkin,f=!i&&!n&&!o&&!l&&e.camera?.hold==="ask",r=!i&&!n&&!o&&!l&&!f&&e.camera?.tip;if(!i&&!n&&!o&&!l&&!f&&!r){k="",T="",s.disarm(),t.innerHTML="";return}const m=i?`p:${i.key}:${i.activity}:${i.seconds}:${i.escalation}:${a}`:n?`r:${n.away_s}:${a}`:o?`b:${o}:${a}`:f?`a:${a}`:r?`t:${r.id}:${a}`:`c:${a}`;if(m===k){$();return}if(k=m,i){const u=i.debrief?"游戏结束":i.pre_due_note?"现在正好有空":"该休息了";t.innerHTML=h(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:12px;font-weight:700;color:var(--accent);">${u}</span>
          <span style="font-size:11.5px;color:var(--muted);">鼠标移上来就不会消失</span>
        </div>
        <div style="font-size:17px;font-weight:750;margin-bottom:4px;">${L(i.activity)} · ${i.seconds} 秒</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:13px;">${L(i.reason)}</div>
        <div style="display:flex;gap:7px;">
          <button class="btn-primary" data-cact="start_rest" style="flex:1;padding:8px 14px;font-size:13px;">开始休息</button>
          <button class="btn-ghost" data-cact="replace_activity" style="padding:8px 10px;font-size:12px;">换一个</button>
          <span class="split-btn">
            <button class="btn-ghost" data-cact="snooze" title="5 分钟后再提醒">稍后</button>
            <button class="btn-ghost" data-cact="later" aria-expanded="false" aria-controls="cue-later" aria-label="选多久以后再提醒" title="选多久以后再提醒"><svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg></button>
          </span>
        </div>
        <div class="cue-later" id="cue-later" hidden>
          <span>过多久再提醒？</span>
          ${[5,10,15].map(v=>`<button class="btn-ghost" data-cact="snooze" data-minutes="${v}">${v} 分钟</button>`).join("")}
        </div>
      </div>`),s.arm(14e3)}else if(n){const u=Math.max(1,Math.round(n.away_s/60));t.innerHTML=h(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:6px;">回到电脑</div>
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${n.seen?`你离开了约 ${u} 分钟，去放松眼睛了吗？`:`刚才约 ${u} 分钟没操作，是去休息了吗？`}</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">看手机也算用眼，选「在看手机」会接着计时。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="ret_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">刚休息过</button>
          <button class="btn-ghost" data-cact="ret_no" style="padding:8px 12px;font-size:12.5px;">在看手机</button>
        </div>
      </div>`),s.arm(n.seen?25e3:9e3)}else if(o){const{minutes:u,break_minutes:v}=e.desk,[g,A,H,...P]=o==="break"?["番茄钟完成",`休息 ${v} 分钟`,"看看远处，或者起来走走。手停下来，就开始算休息。",["start_rest","开始休息"],["pom_more","再专注 5 分钟"],["pom_skip","跳过"]]:["番茄钟休息结束",`开始 ${u} 分钟专注`,"回来操作电脑，就会自动开始。",["pom_go","开始专注"],["pom_stop","结束番茄钟"]];t.innerHTML=h(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:6px;">${g}</div>
        <div style="font-size:17px;font-weight:750;margin-bottom:4px;">${A}</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:13px;">${H}</div>
        <div style="display:flex;gap:7px;">
          ${P.map(([B,C],M)=>`<button class="${M?"btn-ghost":"btn-primary"}" data-cact="${B}" style="${M?"":"flex:1;"}padding:8px 12px;font-size:12.5px;">${C}</button>`).join("")}
        </div>
      </div>`),s.arm(0)}else if(f)t.innerHTML=h(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">这次要打开摄像头吗？</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">画面只在本机看一眼就丢掉。以后也可以在主页或设置里打开。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="cam_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">打开</button>
          <button class="btn-ghost" data-cact="cam_no" style="padding:8px 12px;font-size:12.5px;">这次不开</button>
        </div>
      </div>`),s.arm(3e4);else if(r){const[u,v]=J[r.kind],g=r.kind==="cal"||r.kind==="lens";t.innerHTML=h(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${u}</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">${v(r.cm,b(e))}</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="${g?"tip_cal":"tip_done"}" style="flex:1;padding:8px 12px;font-size:12.5px;">${g?"去校准":"知道了"}</button>
          <button class="btn-ghost" data-cact="${g?"tip_done":"tip_never"}" style="padding:8px 12px;font-size:12.5px;">${g?"以后再说":"不再提示"}</button>
        </div>
      </div>`),s.arm(g?22e3:9e3)}else t.innerHTML=h(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:15px;font-weight:700;">现在眼睛累吗？</span>
          <button class="link-btn" data-cact="eyes_skip">这次不答</button>
        </div>
        <div style="display:flex;gap:8px;">
          ${["不累","有点累","很累"].map((u,v)=>`<button class="btn-ghost" data-cact="eyes" data-answer="${v}" style="flex:1;padding:8px 6px;font-size:13px;">${u}</button>`).join("")}
        </div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:8px;">用来检查负荷估得准不准，一天最多问两次。</div>
      </div>`),s.arm(0);$()}function re(){const e=document.getElementById("cue-root");e.addEventListener("mousemove",()=>{const a=performance.now();a-E<250||(E=a,s.onMove())}),e.addEventListener("mouseleave",()=>{s.onLeave()}),e.addEventListener("click",a=>{const t=a.target.closest("[data-cact]");if(!t)return;const i=t.dataset.cact;if(i==="ret_yes")z("confirm_return",{rested:!0});else if(i==="ret_no")z("confirm_return",{rested:!1});else if(i==="later"){const n=document.getElementById("cue-later");n.hidden=!n.hidden,t.setAttribute("aria-expanded",String(!n.hidden)),$()}else z(i,{answer:t.dataset.answer,minutes:t.dataset.minutes})})}async function de(){if(j(),Z(ee),O(()=>I(x?.desk?.theme)),re(),c=await R(),c)try{const{listen:a}=await D(async()=>{const{listen:t}=await import("./event-Cs6lN1fb.js");return{listen:t}},__vite__mapDeps([0,1]),import.meta.url);await a("cue-hover",({payload:t})=>{t?s.onMove():s.onLeave()})}catch{}await N();const e=await w();_(e),window.addEventListener("resize",$),document.addEventListener("visibilitychange",async()=>{document.hidden||_(await w())}),V(async a=>{(a?.type==="cue"||a?.type==="changed")&&_(await w())}),F(async()=>{document.hidden&&b(x)||_(await w())},1e3,b(e))}de();
