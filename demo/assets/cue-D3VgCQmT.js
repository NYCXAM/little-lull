import{s as A,w as O,i as D,a as N,f as w,o as F,b as U,c as h,d as W,t as S,e as q,l as G,g as K,h as g,T as J,j as n,p as o,k as Q,m as u,n as V,q as X,r as Y,u as Z}from"./audio-3PV0N4Kv.js";const H=e=>String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),ee=424,te=20;let d=!1,m=null,_=!1,y=null,z="",L="";function $(){const e=document.getElementById("cue-card");if(!d||!e)return;const a=Math.ceil(e.offsetHeight+2*te+(h(m)?6:0)),t=`${a}@${window.devicePixelRatio}`;t!==L&&(L=t,n("fit_cue",{width:ee,height:a,ratio:window.devicePixelRatio}))}function v(e){clearTimeout(y),!(!e||_)&&(y=setTimeout(async()=>{_||!d||(m?.live.prompt&&await o("fade"),await n("show_cue",{show:!1}))},e))}const I={pom_more:"desk_pom_more",pom_skip:"desk_pom_skip",pom_go:"desk_pom_toggle",pom_stop:"desk_pom_reset"};async function T(e,a={}){const t=m?.desk?.theme??0;if(e==="start_rest")Q(m?.config,"start"),await o("start_rest"),d&&(await n("show_cue",{show:!1}),await n("open_main"));else if(I[e])u(t),await o(I[e]),d&&await n("show_cue",{show:!1});else if(e==="replace_activity"){u(t);const i=await o("replace_activity");i?.state&&x(i.state)}else e==="snooze"?(u(t),await o("snooze",a.minutes?{minutes:Number(a.minutes)}:{}),d&&await n("show_cue",{show:!1})):e==="eyes"||e==="eyes_skip"?(u(t),await o("checkin",{answer:e==="eyes"?Number(a.answer):null}),d&&await n("show_cue",{show:!1})):e==="cam_yes"||e==="cam_no"?(u(t),await o("camera_answer",{open:e==="cam_yes"}),d&&await n("show_cue",{show:!1})):e==="tip_cal"?(u(t),await o("camera_tip_done"),d&&(await n("show_cue",{show:!1}),await n("open_main")),V({type:"calibrate"})):e==="tip_done"||e==="tip_never"?(u(t),e==="tip_never"&&await o("save_config",{config:{camera_tips:!1}}),await o("camera_tip_done"),d&&await n("show_cue",{show:!1})):e==="confirm_return"&&(a.rested&&X(t,!0),await o("confirm_return",a),d&&await n("show_cue",{show:!1}))}function x(e){if(!e||W(e.config))return;m=e;const a=S(e.desk.theme);document.body.dataset.theme=String(a),q(e),document.body.classList.toggle("no-motion",e.config?.motion===!1),G(e.config?.fps),K(e.desk.sound!==!1);const t=document.getElementById("cue-root"),i=e.live.prompt,s=e.live.pending_return,r=!i&&!s&&e.desk.card,k=!i&&!s&&!r&&e.live.checkin,b=!i&&!s&&!r&&!k&&e.camera?.hold==="ask",l=!i&&!s&&!r&&!k&&!b&&e.camera?.tip;if(!i&&!s&&!r&&!k&&!b&&!l){z="",L="",t.innerHTML="";return}const M=i?`p:${i.key}:${i.activity}:${i.seconds}:${i.escalation}:${a}`:s?`r:${s.away_s}:${a}`:r?`b:${r}:${a}`:b?`a:${a}`:l?`t:${l.id}:${a}`:`c:${a}`;if(M===z){$();return}if(z=M,i){const c=i.debrief?"游戏结束":i.pre_due_note?"现在正好有空":"该休息了";t.innerHTML=g(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:12px;font-weight:700;color:var(--accent);">${c}</span>
          <span style="font-size:11.5px;color:var(--muted);">鼠标移上来就不会消失</span>
        </div>
        <div style="font-size:17px;font-weight:750;margin-bottom:4px;">${H(i.activity)} · ${i.seconds} 秒</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:13px;">${H(i.reason)}</div>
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
          ${[5,10,15].map(p=>`<button class="btn-ghost" data-cact="snooze" data-minutes="${p}">${p} 分钟</button>`).join("")}
        </div>
      </div>`),v(14e3)}else if(s){const c=Math.max(1,Math.round(s.away_s/60));t.innerHTML=g(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:6px;">回到电脑</div>
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${s.seen?`你离开了约 ${c} 分钟，去放松眼睛了吗？`:`刚才约 ${c} 分钟没操作，是去休息了吗？`}</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">看手机也算用眼，选「在看手机」会接着计时。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="ret_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">刚休息过</button>
          <button class="btn-ghost" data-cact="ret_no" style="padding:8px 12px;font-size:12.5px;">在看手机</button>
        </div>
      </div>`),v(s.seen?25e3:9e3)}else if(r){const{minutes:c,break_minutes:p}=e.desk,[f,P,j,...B]=r==="break"?["番茄钟完成",`休息 ${p} 分钟`,"看看远处，或者起来走走。手停下来，就开始算休息。",["start_rest","开始休息"],["pom_more","再专注 5 分钟"],["pom_skip","跳过"]]:["番茄钟休息结束",`开始 ${c} 分钟专注`,"回来操作电脑，就会自动开始。",["pom_go","开始专注"],["pom_stop","结束番茄钟"]];t.innerHTML=g(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:6px;">${f}</div>
        <div style="font-size:17px;font-weight:750;margin-bottom:4px;">${P}</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:13px;">${j}</div>
        <div style="display:flex;gap:7px;">
          ${B.map(([C,R],E)=>`<button class="${E?"btn-ghost":"btn-primary"}" data-cact="${C}" style="${E?"":"flex:1;"}padding:8px 12px;font-size:12.5px;">${R}</button>`).join("")}
        </div>
      </div>`),clearTimeout(y)}else if(b)t.innerHTML=g(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">这次要打开摄像头吗？</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">画面只在本机看一眼就丢掉。以后也可以在主页或设置里打开。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="cam_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">打开</button>
          <button class="btn-ghost" data-cact="cam_no" style="padding:8px 12px;font-size:12.5px;">这次不开</button>
        </div>
      </div>`),v(3e4);else if(l){const[c,p]=J[l.kind],f=l.kind==="cal"||l.kind==="lens";t.innerHTML=g(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${c}</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">${p(l.cm,h(e))}</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="${f?"tip_cal":"tip_done"}" style="flex:1;padding:8px 12px;font-size:12.5px;">${f?"去校准":"知道了"}</button>
          <button class="btn-ghost" data-cact="${f?"tip_done":"tip_never"}" style="padding:8px 12px;font-size:12.5px;">${f?"以后再说":"不再提示"}</button>
        </div>
      </div>`),v(f?22e3:9e3)}else t.innerHTML=g(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:15px;font-weight:700;">现在眼睛累吗？</span>
          <button class="link-btn" data-cact="eyes_skip">这次不答</button>
        </div>
        <div style="display:flex;gap:8px;">
          ${["不累","有点累","很累"].map((c,p)=>`<button class="btn-ghost" data-cact="eyes" data-answer="${p}" style="flex:1;padding:8px 6px;font-size:13px;">${c}</button>`).join("")}
        </div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:8px;">用来检查负荷估得准不准，一天最多问两次。</div>
      </div>`),clearTimeout(y);$()}function ie(){const e=document.getElementById("cue-root");e.addEventListener("mouseenter",()=>{_=!0,clearTimeout(y)}),e.addEventListener("mouseleave",()=>{_=!1,v(7e3)}),e.addEventListener("click",a=>{const t=a.target.closest("[data-cact]");if(!t)return;const i=t.dataset.cact;if(i==="ret_yes")T("confirm_return",{rested:!0});else if(i==="ret_no")T("confirm_return",{rested:!1});else if(i==="later"){const s=document.getElementById("cue-later");s.hidden=!s.hidden,t.setAttribute("aria-expanded",String(!s.hidden)),$()}else T(i,{answer:t.dataset.answer,minutes:t.dataset.minutes})})}async function ae(){A(),Y(Z),O(()=>S(m?.desk?.theme)),ie(),d=await D(),await N();const e=await w();x(e),window.addEventListener("resize",$),document.addEventListener("visibilitychange",async()=>{document.hidden||x(await w())}),F(async a=>{(a?.type==="cue"||a?.type==="changed")&&x(await w())}),U(async()=>{document.hidden&&h(m)||x(await w())},1e3,h(e))}ae();
