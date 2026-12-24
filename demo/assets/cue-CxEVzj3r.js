import{s as M,w as H,i as I,a as S,f as b,b as C,t as E,c as P,l as j,d as B,e as f,T as R,g as s,p as o,h as A,j as l,k as D,m as F,o as N,n as U}from"./audio-c3lmZqe4.js";const L=e=>String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),W=424,G=20;let c=!1,m=null,x=!1,v=null,_="",z="";function k(){const e=document.getElementById("cue-card");if(!c||!e)return;const a=Math.ceil(e.offsetHeight+2*G),i=`${a}@${window.devicePixelRatio}`;i!==z&&(z=i,s("fit_cue",{width:W,height:a,ratio:window.devicePixelRatio}))}function u(e){clearTimeout(v),!(!e||x)&&(v=setTimeout(async()=>{x||!c||(m?.live.prompt&&await o("fade"),await s("show_cue",{show:!1}))},e))}async function $(e,a={}){const i=m?.desk?.theme??0;if(e==="start_rest")A(m?.config,"start"),await o("start_rest"),c&&(await s("show_cue",{show:!1}),await s("open_main"));else if(e==="replace_activity"){l(i);const t=await o("replace_activity");t?.state&&y(t.state)}else e==="snooze"||e==="ignore"?(l(i),await o(e),c&&await s("show_cue",{show:!1})):e==="eyes"||e==="eyes_skip"?(l(i),await o("checkin",{answer:e==="eyes"?Number(a.answer):null}),c&&await s("show_cue",{show:!1})):e==="cam_yes"||e==="cam_no"?(l(i),await o("camera_answer",{open:e==="cam_yes"}),c&&await s("show_cue",{show:!1})):e==="tip_cal"?(l(i),await o("camera_tip_done"),c&&(await s("show_cue",{show:!1}),await s("open_main")),D({type:"calibrate"})):e==="tip_done"||e==="tip_never"?(l(i),e==="tip_never"&&await o("save_config",{config:{camera_tips:!1}}),await o("camera_tip_done"),c&&await s("show_cue",{show:!1})):e==="confirm_return"&&(a.rested&&F(i,!0),await o("confirm_return",a),c&&await s("show_cue",{show:!1}))}function y(e){if(!e||C(e.config))return;m=e;const a=E(e.desk.theme);document.body.dataset.theme=String(a),P(e),document.body.classList.toggle("no-motion",e.config?.motion===!1),j(e.config?.fps),B(e.desk.sound!==!1);const i=document.getElementById("cue-root"),t=e.live.prompt,n=e.live.pending_return,w=!t&&!n&&e.live.checkin,g=!t&&!n&&!w&&e.camera?.hold==="ask",d=!t&&!n&&!w&&!g&&e.camera?.tip;if(!t&&!n&&!w&&!g&&!d){_="",z="",i.innerHTML="";return}const T=t?`p:${t.key}:${t.activity}:${t.seconds}:${t.escalation}:${a}`:n?`r:${n.away_s}:${a}`:g?`a:${a}`:d?`t:${d.id}:${a}`:`c:${a}`;if(T===_){k();return}if(_=T,t){const r=t.trigger==="pomodoro_end"?"番茄钟完成":t.debrief?"游戏结束":t.pre_due_note?"现在正好有空":"该休息了";i.innerHTML=f(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:12px;font-weight:700;color:var(--accent);">${r}</span>
          <span style="font-size:11.5px;color:var(--muted);">鼠标移上来就不会消失</span>
        </div>
        <div style="font-size:17px;font-weight:750;margin-bottom:4px;">${L(t.activity)} · ${t.seconds} 秒</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:13px;">${L(t.reason)}</div>
        <div style="display:flex;gap:7px;">
          <button class="btn-primary" data-cact="start_rest" style="flex:1;padding:8px 14px;font-size:13px;">开始休息</button>
          <button class="btn-ghost" data-cact="replace_activity" style="padding:8px 10px;font-size:12px;">换一个</button>
          <button class="btn-ghost" data-cact="snooze" style="padding:8px 10px;font-size:12px;">稍后</button>
          <button class="btn-ghost" data-cact="ignore" style="padding:8px 10px;font-size:12px;">忽略</button>
        </div>
      </div>`),u(14e3)}else if(n){const r=Math.max(1,Math.round(n.away_s/60));i.innerHTML=f(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:6px;">回到电脑</div>
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${n.seen?`你离开了约 ${r} 分钟，去放松眼睛了吗？`:`刚才约 ${r} 分钟没操作，是去休息了吗？`}</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">看手机也算用眼，选「在看手机」会接着计时。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="ret_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">刚休息过</button>
          <button class="btn-ghost" data-cact="ret_no" style="padding:8px 12px;font-size:12.5px;">在看手机</button>
        </div>
      </div>`),u(n.seen?25e3:9e3)}else if(g)i.innerHTML=f(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">这次要打开摄像头吗？</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">画面只在本机看一眼就丢掉。以后也可以在主页或设置里打开。</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="cam_yes" style="flex:1;padding:8px 12px;font-size:12.5px;">打开</button>
          <button class="btn-ghost" data-cact="cam_no" style="padding:8px 12px;font-size:12.5px;">这次不开</button>
        </div>
      </div>`),u(3e4);else if(d){const[r,h]=R[d.kind],p=d.kind==="cal"||d.kind==="lens";i.innerHTML=f(`
      <div class="cue-card" id="cue-card">
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${r}</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px;">${h(d.cm)}</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" data-cact="${p?"tip_cal":"tip_done"}" style="flex:1;padding:8px 12px;font-size:12.5px;">${p?"去校准":"知道了"}</button>
          <button class="btn-ghost" data-cact="${p?"tip_done":"tip_never"}" style="padding:8px 12px;font-size:12.5px;">${p?"以后再说":"不再提示"}</button>
        </div>
      </div>`),u(p?22e3:9e3)}else i.innerHTML=f(`
      <div class="cue-card" id="cue-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:15px;font-weight:700;">现在眼睛累吗？</span>
          <button class="link-btn" data-cact="eyes_skip">这次不答</button>
        </div>
        <div style="display:flex;gap:8px;">
          ${["不累","有点累","很累"].map((r,h)=>`<button class="btn-ghost" data-cact="eyes" data-answer="${h}" style="flex:1;padding:8px 6px;font-size:13px;">${r}</button>`).join("")}
        </div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:8px;">用来检查负荷估得准不准，一天最多问两次。</div>
      </div>`),clearTimeout(v);k()}function K(){const e=document.getElementById("cue-root");e.addEventListener("mouseenter",()=>{x=!0,clearTimeout(v)}),e.addEventListener("mouseleave",()=>{x=!1,u(7e3)}),e.addEventListener("click",a=>{const i=a.target.closest("[data-cact]");if(!i)return;const t=i.dataset.cact;t==="ret_yes"?$("confirm_return",{rested:!0}):t==="ret_no"?$("confirm_return",{rested:!1}):$(t,{answer:i.dataset.answer})})}async function q(){M(),N(U),H(()=>E(m?.desk?.theme)),K(),c=await I(),await S(),y(await b()),window.addEventListener("resize",k),document.addEventListener("visibilitychange",async()=>{document.hidden||y(await b())}),setInterval(async()=>{y(await b())},1e3)}q();
