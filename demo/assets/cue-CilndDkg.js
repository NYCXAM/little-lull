import{s as H,w as I,i as S,a as B,f as x,o as P,b as j,c as w,d as C,t as E,e as A,l as R,g as N,h as m,T as D,j as n,p as o,k as F,m as u,n as U,q as W,r as q,u as G}from"./audio-pxvWXTEe.js";const M=e=>String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),K=424,J=20;let c=!1,l=null,h=!1,b=null,z="",T="";function _(){const e=document.getElementById("cue-card");if(!c||!e)return;const i=Math.ceil(e.offsetHeight+2*J+(w(l)?6:0)),a=`${i}@${window.devicePixelRatio}`;a!==T&&(T=a,n("fit_cue",{width:K,height:i,ratio:window.devicePixelRatio}))}function g(e){clearTimeout(b),!(!e||h)&&(b=setTimeout(async()=>{h||!c||(l?.live.prompt&&await o("fade"),await n("show_cue",{show:!1}))},e))}async function k(e,i={}){const a=l?.desk?.theme??0;if(e==="start_rest")F(l?.config,"start"),await o("start_rest"),c&&(await n("show_cue",{show:!1}),await n("open_main"));else if(e==="replace_activity"){u(a);const t=await o("replace_activity");t?.state&&v(t.state)}else e==="snooze"?(u(a),await o("snooze",i.minutes?{minutes:Number(i.minutes)}:{}),c&&await n("show_cue",{show:!1})):e==="eyes"||e==="eyes_skip"?(u(a),await o("checkin",{answer:e==="eyes"?Number(i.answer):null}),c&&await n("show_cue",{show:!1})):e==="cam_yes"||e==="cam_no"?(u(a),await o("camera_answer",{open:e==="cam_yes"}),c&&await n("show_cue",{show:!1})):e==="tip_cal"?(u(a),await o("camera_tip_done"),c&&(await n("show_cue",{show:!1}),await n("open_main")),U({type:"calibrate"})):e==="tip_done"||e==="tip_never"?(u(a),e==="tip_never"&&await o("save_config",{config:{camera_tips:!1}}),await o("camera_tip_done"),c&&await n("show_cue",{show:!1})):e==="confirm_return"&&(i.rested&&W(a,!0),await o("confirm_return",i),c&&await n("show_cue",{show:!1}))}function v(e){if(!e||C(e.config))return;l=e;const i=E(e.desk.theme);document.body.dataset.theme=String(i),A(e),document.body.classList.toggle("no-motion",e.config?.motion===!1),R(e.config?.fps),N(e.desk.sound!==!1);const a=document.getElementById("cue-root"),t=e.live.prompt,s=e.live.pending_return,$=!t&&!s&&e.live.checkin,y=!t&&!s&&!$&&e.camera?.hold==="ask",d=!t&&!s&&!$&&!y&&e.camera?.tip;if(!t&&!s&&!$&&!y&&!d){z="",T="",a.innerHTML="";return}const L=t?`p:${t.key}:${t.activity}:${t.seconds}:${t.escalation}:${i}`:s?`r:${s.away_s}:${i}`:y?`a:${i}`:d?`t:${d.id}:${i}`:`c:${i}`;if(L===z){_();return}if(z=L,t){const r=t.trigger==="pomodoro_end"?"番茄钟完成":t.debrief?"游戏结束":t.pre_due_note?"现在正好有空":"该休息了";a.innerHTML=m(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:12px;font-weight:700;color:var(--accent);">${r}</span>
          <span style="font-size:11.5px;color:var(--muted);">鼠标移上来就不会消失</span>
        </div>
        <div style="font-size:17px;font-weight:750;margin-bottom:4px;">${M(t.activity)} · ${t.seconds} 秒</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:13px;">${M(t.reason)}</div>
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
      </div>`),g(14e3)}else if(s){const r=Math.max(1,Math.round(s.away_s/60));a.innerHTML=m(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:6px;">回到电脑</div>
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${s.seen?`你离开了约 ${r} 分钟，去放松眼睛了吗？`:`刚才约 ${r} 分钟没操作，是去休息了吗？`}</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">看手机也算用眼，选「在看手机」会接着计时。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="ret_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">刚休息过</button>
          <button class="btn-ghost" data-cact="ret_no" style="padding:8px 12px;font-size:12.5px;">在看手机</button>
        </div>
      </div>`),g(s.seen?25e3:9e3)}else if(y)a.innerHTML=m(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">这次要打开摄像头吗？</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">画面只在本机看一眼就丢掉。以后也可以在主页或设置里打开。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="cam_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">打开</button>
          <button class="btn-ghost" data-cact="cam_no" style="padding:8px 12px;font-size:12.5px;">这次不开</button>
        </div>
      </div>`),g(3e4);else if(d){const[r,p]=D[d.kind],f=d.kind==="cal"||d.kind==="lens";a.innerHTML=m(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${r}</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">${p(d.cm,w(e))}</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="${f?"tip_cal":"tip_done"}" style="flex:1;padding:8px 12px;font-size:12.5px;">${f?"去校准":"知道了"}</button>
          <button class="btn-ghost" data-cact="${f?"tip_done":"tip_never"}" style="padding:8px 12px;font-size:12.5px;">${f?"以后再说":"不再提示"}</button>
        </div>
      </div>`),g(f?22e3:9e3)}else a.innerHTML=m(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:15px;font-weight:700;">现在眼睛累吗？</span>
          <button class="link-btn" data-cact="eyes_skip">这次不答</button>
        </div>
        <div style="display:flex;gap:8px;">
          ${["不累","有点累","很累"].map((r,p)=>`<button class="btn-ghost" data-cact="eyes" data-answer="${p}" style="flex:1;padding:8px 6px;font-size:13px;">${r}</button>`).join("")}
        </div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:8px;">用来检查负荷估得准不准，一天最多问两次。</div>
      </div>`),clearTimeout(b);_()}function O(){const e=document.getElementById("cue-root");e.addEventListener("mouseenter",()=>{h=!0,clearTimeout(b)}),e.addEventListener("mouseleave",()=>{h=!1,g(7e3)}),e.addEventListener("click",i=>{const a=i.target.closest("[data-cact]");if(!a)return;const t=a.dataset.cact;if(t==="ret_yes")k("confirm_return",{rested:!0});else if(t==="ret_no")k("confirm_return",{rested:!1});else if(t==="later"){const s=document.getElementById("cue-later");s.hidden=!s.hidden,a.setAttribute("aria-expanded",String(!s.hidden)),_()}else k(t,{answer:a.dataset.answer,minutes:a.dataset.minutes})})}async function Q(){H(),q(G),I(()=>E(l?.desk?.theme)),O(),c=await S(),await B();const e=await x();v(e),window.addEventListener("resize",_),document.addEventListener("visibilitychange",async()=>{document.hidden||v(await x())}),P(async i=>{(i?.type==="cue"||i?.type==="changed")&&v(await x())}),j(async()=>{document.hidden&&w(l)||v(await x())},1e3,w(e))}Q();
