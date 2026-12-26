import{h as I,ak as le,a2 as yt,v as G,al as oe,K as re,am as Vt,an as K,ao as St,ap as ie,a8 as ce,aq as rt,a9 as ne,t as nt,a3 as Z,B as R,ai as V,ag as fe,ar as mt,ad as de,ae as pe,c as he,as as $e,at as ge,a6 as ue,a7 as Me,ah as Qt,V as ye}from"./audio-pxvWXTEe.js";const xt=5,it=180,st=60,me=t=>Math.max(xt,Math.min(it,t));function xe(t,{onSetMinutes:a,compact:s=!1}={}){let e={theme:0,minutes:25,left:1500,running:!1},l=!1,o=0,r=25,n=25,c=25;const i=s?138:158,f=i/2,d=i/2,p=s?52:60,u=2*Math.PI*p;t.classList.add("pom-dial-host"),t.classList.toggle("is-compact",s),t.innerHTML=I(`
    <svg class="pom-svg" viewBox="0 0 ${i} ${i}" width="${i}" height="${i}" role="slider" tabindex="0"
         aria-label="番茄钟时长（分钟）" aria-valuemin="${xt}" aria-valuemax="${it}">
      <g class="pom-deco"></g>
      <circle class="pom-track" cx="${f}" cy="${d}" r="${p}" fill="none" stroke-width="${s?7.5:9}"/>
      <circle class="pom-laps" cx="${f}" cy="${d}" r="${p}" fill="none" stroke-width="${s?7.5:9}" opacity="0"/>
      <circle class="pom-arc" cx="${f}" cy="${d}" r="${p}" fill="none" stroke-width="${s?7.5:9}"
              stroke-linecap="round" stroke-dasharray="${u}" stroke-dashoffset="${u}"
              transform="rotate(-90 ${f} ${d})"/>
      <g class="pom-knob-wrap">
        <circle class="pom-knob-halo" cx="${f}" cy="${d-p}" r="${s?10:12.5}"/>
        <circle class="pom-knob" cx="${f}" cy="${d-p}" r="${s?6:7.5}"/>
      </g>
    </svg>
    <div class="pom-center">
      <div class="pom-digits">25:00</div>
      <div class="pom-sub">拖动调整</div>
    </div>
  `);const $=t.querySelector(".pom-svg"),m=t.querySelector(".pom-deco"),S=t.querySelector(".pom-arc"),Kt=t.querySelector(".pom-laps"),Jt=t.querySelector(".pom-knob-wrap"),te=t.querySelector(".pom-digits"),ee=t.querySelector(".pom-sub");function ae(y){const x=y%4;let Q="";if(x===0)for(let M=0;M<12;M++){const k=M/12*Math.PI*2-Math.PI/2,Y=f+Math.cos(k)*(p+7),et=d+Math.sin(k)*(p+7),at=f+Math.cos(k)*(p+11),se=d+Math.sin(k)*(p+11);Q+=`<line x1="${Y.toFixed(1)}" y1="${et.toFixed(1)}" x2="${at.toFixed(1)}" y2="${se.toFixed(1)}" stroke="currentColor" opacity="0.28" stroke-width="1.5" stroke-linecap="round"/>`}else if(x===1)for(let M=0;M<24;M++){const k=M/24*Math.PI*2-Math.PI/2,Y=M%6===0,et=p+7,at=p+(Y?13:10);Q+=`<line x1="${(f+Math.cos(k)*et).toFixed(1)}" y1="${(d+Math.sin(k)*et).toFixed(1)}" x2="${(f+Math.cos(k)*at).toFixed(1)}" y2="${(d+Math.sin(k)*at).toFixed(1)}" stroke="currentColor" opacity="${Y?.55:.24}" stroke-width="${Y?1.8:1}"/>`}else if(x===2)for(let M=0;M<12;M++){const k=M/12*Math.PI*2-Math.PI/2;Q+=`<circle cx="${(f+Math.cos(k)*(p+9)).toFixed(1)}" cy="${(d+Math.sin(k)*(p+9)).toFixed(1)}" r="${M%3===0?2:1.1}" fill="currentColor" opacity="${M%3===0?.58:.24}"/>`}else for(let M=0;M<24;M++){const k=M/24*Math.PI*2-Math.PI/2;Q+=`<circle cx="${(f+Math.cos(k)*(p+9)).toFixed(1)}" cy="${(d+Math.sin(k)*(p+9)).toFixed(1)}" r="${M%6===0?1.8:.9}" fill="currentColor" opacity="${M%6===0?.5:.22}"/>`}m.innerHTML=Q}let wt=-1;function A(){wt!==e.theme&&(wt=e.theme,ae(e.theme));const y=l?e.minutes*60:e.left,x=y/60/st,Q=Math.max(0,Math.ceil(x)-1),M=x-Q;S.style.strokeDashoffset=(u*(1-M)).toFixed(2),Kt.setAttribute("opacity",Q?.28+.16*(Q-1):0),Jt.setAttribute("transform",`rotate(${(M*360).toFixed(1)} ${f} ${d})`),te.textContent=yt(y),ee.textContent=G(l?`${e.minutes} 分钟`:e.running?"专注中":y<e.minutes*60?"已暂停":"拖动调整"),$.setAttribute("aria-valuenow",e.minutes),t.classList.toggle("is-dragging",l),t.classList.toggle("is-running",e.running),t.classList.toggle("is-urgent",e.running&&e.left>0&&e.left<=5)}function kt(y){const x=$.getBoundingClientRect(),Q=y.clientX-(x.left+x.width/2),M=y.clientY-(x.top+x.height/2);return(Math.atan2(M,Q)*180/Math.PI+450)%360}function pt(y){r=me(y);const x=Math.round(r);x!==e.minutes&&(e.minutes=x,le(e.theme,n,x)&&(n=x))}$.addEventListener("pointerdown",y=>{if(e.running)return;y.stopPropagation(),y.preventDefault(),l=!0,c=n=e.minutes;try{$.setPointerCapture(y.pointerId)}catch{}e.running=!1,o=kt(y);const x=o/360*st,Q=[0,1,2,3].map(M=>x+M*st).filter(M=>M<=it+.5);pt(Q.reduce((M,k)=>Math.abs(k-e.minutes)<Math.abs(M-e.minutes)?k:M)),A()}),$.addEventListener("pointermove",y=>{if(!l)return;y.stopPropagation();const x=kt(y),Q=(x-o+540)%360-180;o=x,pt(r+Q/360*st),A()});function bt(y){if(l){y.stopPropagation(),l=!1,e.left=e.minutes*60;try{$.releasePointerCapture(y.pointerId)}catch{}A(),e.minutes!==c&&oe(e.theme,e.minutes),a&&a(e.minutes)}}return $.addEventListener("pointerup",bt),$.addEventListener("pointercancel",bt),$.addEventListener("keydown",y=>{const x={ArrowUp:5,ArrowRight:5,ArrowDown:-5,ArrowLeft:-5}[y.key];!x||e.running||(y.preventDefault(),n=e.minutes,pt(e.minutes+x),e.left=e.minutes*60,A(),a&&a(e.minutes))}),A(),{update(y){if(l){e.theme=y.theme??e.theme;return}Object.assign(e,y),A()}}}const ct=13.5,Lt=20,Ct=.26,j=t=>t.paused||t.resting||t.idle?0:Vt(t.speed)+1,we=t=>[...t].reduce((a,s)=>a+(s>"⺀"?ct:s===" "?3.7:7.4),0),_t=(t,a,s,e)=>{const l=Math.min(1,s/(e+Lt));return{size:(ct*l).toFixed(2),words:(t-Lt*l/2).toFixed(1),bars:`translate(${(t+e*l/2-4*l).toFixed(1)} ${a}) scale(${l.toFixed(3)})`}},Gt=t=>re[Vt(t.speed)],Tt=t=>j(t)?["用眼强度",Gt(t),t.when].filter(Boolean).join(" · "):"用眼强度";function B(t,a,s,e,{max:l=144,bars:o=!0,edge:r=""}={}){const n=_t(a,s,l,we(t.meta));return`<g data-slot="strain" data-x="${a}" data-y="${s}" data-max="${l}" fill="${e}"><title data-slot="stitle">${Tt(t)}</title>
    <text class="w-meta" data-slot="meta" x="${o&&j(t)?n.words:a}" y="${s}" text-anchor="middle" font-size="${n.size}" font-weight="600">${t.meta}</text>
    ${o?`<g class="w-strain" data-slot="sbars" transform="${n.bars}" ${r?`stroke="${r}" stroke-width="2.4" paint-order="stroke"`:""} ${j(t)?"":'display="none"'}>${[5,8.5,12].map((c,i)=>`<rect x="${(i*5.1).toFixed(1)}" y="${-c}" width="3.9" height="${c}" rx="1.1" opacity="${i<j(t)?1:Ct}"/>`).join("")}</g>`:""}</g>`}function ke(t,a){const s=u=>t.querySelector(`[data-slot="${u}"]`),e=(u,$,m)=>u.getAttribute($)!==String(m)&&u.setAttribute($,m),l=s("strain"),o=s("meta"),r=s("sbars"),{x:n,y:c,max:i}=l.dataset,f=G(Tt(a));s("stitle").textContent!==f&&(s("stitle").textContent=f),e(o,"font-size",ct);const d=o.getComputedTextLength();if(!r||!j(a)){d&&e(o,"font-size",(ct*Math.min(1,i/d)).toFixed(2)),e(o,"x",n),r&&e(r,"display","none");return}const p=_t(+n,+c,+i,d);r.removeAttribute("display"),e(r,"transform",d?p.bars:`translate(${n-9.5} ${+c+1}) scale(1.35)`),d&&(e(o,"font-size",p.size),e(o,"x",p.words)),[...r.children].forEach((u,$)=>e(u,"opacity",$<j(a)?1:Ct))}const L=(t,a)=>Array.from({length:t},(s,e)=>a(e)).join(""),Pt="M-5 -6h3.6v12h-3.6zM1.4 -6h3.6v12h-3.600z",At="M-3.500 -6.500L6 0L-3.500 6.500Z",b=(t,a,s=!1)=>`<linearGradient id="${t}" x2="${+s}" y2="${+!s}">${a.map(([e,l=1],o)=>`<stop offset="${o/(a.length-1)}" stop-color="${e}" stop-opacity="${l}"/>`).join("")}</linearGradient>`,J=(t,a,s=.95)=>`<radialGradient id="${t}"><stop stop-color="${a}" stop-opacity="${s}"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>`,D=(t,a,s,{defs:e="",silhouette:l,shade:o="#0b1c22",art:r})=>`
  <svg class="sculpt-svg ${s.paused?"is-off":""}" viewBox="0 0 320 306" role="img" aria-label="${a}">
    <defs>${e}<filter id="${t}sh" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="6"/></filter></defs>
    <g filter="url(#${t}sh)"><path transform="translate(0 7)" d="${l}" fill="${o}" opacity=".36"/></g>
    ${r}
  </svg>`,N=(t,a,s,e,l=47,o="Segoe UI, sans-serif",r=700)=>`<text data-slot="time" x="${a}" y="${s}" text-anchor="middle" fill="${e}" font-size="${l}" font-weight="${r}" font-family="${o}" letter-spacing="-1.5">${t.timeStr}</text>`,O=(t,a,s,e,l="")=>(l?`<rect class="w-meta" x="${a-78}" y="${s-16}" width="156" height="23" rx="11.500" fill="${l}"/>`:"")+B(t,a,s,e,{max:140}),tt=(t,a,s,e,l,o,r=7)=>`<rect x="${a}" y="${s}" width="${e}" height="${r}" rx="${r/2}" fill="${l}"/><rect data-slot="bar" data-max="${e}" x="${a}" y="${s}" width="${(e*t.pct/100).toFixed(1)}" height="${r}" rx="${r/2}" fill="${o}"/>`,U=(t,a,s,e,l,o,r="#fff",n=10)=>`
  <g class="widget-action" data-wact="start_rest"><title>开始休息</title>
    <rect x="${a-e/2}" y="${s}" width="${e}" height="33" rx="${n}" fill="${l}" stroke="${o}" stroke-width="2"/>
    <text data-slot="rest" x="${a}" y="${s+22}" text-anchor="middle" fill="${r}" font-size="14.500" font-weight="700">${t.resting?"休息中":"开始休息"}</text>
  </g>`,P=(t,a,s,e,l,o,r="",n="")=>`
  <g class="widget-action" data-wact="toggle_pause"><title data-slot="ptitle">${t.paused?"继续提醒":"暂停提醒"}</title>
    ${r}${n?`<path d="${n}" fill="transparent"/>`:""}
    <circle cx="${a}" cy="${s}" r="13" fill="${e}" stroke="${l}" stroke-width="1.800"/>
    <path data-slot="picon" transform="translate(${a} ${s})" d="${t.paused?At:Pt}" fill="${o}"/>
  </g>`;function be(t){const a=St({phase:"day"}),{line:s,path:e,rect:l,repeat:o,wrap:r,circle:n}=a,c=r(39,246,ie(a,0,0,125,{c:"#507e40",c2:"#8fb858"}),[.55,1]),i="#48362b",f="#294c49",d="#d5b271",p=e("M20 85Q81 108 145 39L160 27 175 39Q239 108 300 85Q287 113 160 114Q33 113 20 85Z",t)+o(33,$=>{const m=($-16)/16;return s(`M${160+m*14} 39Q${160+m*60} ${90+17*m*m} ${160+m*128} ${109-16*m*m}`,"#88afa0",1.2,'opacity=".72"')})+s("M20 85Q81 108 145 39L160 27 175 39Q239 108 300 85M20 85Q40 113 160 113T300 85",f,4)+s("M24 89Q65 110 160 110T296 89M155 28H165",d,2)+s("M24 86Q95 114 160 30Q225 114 296 86",f,3.5)+e("M153 34L155 27Q149 20 160 9Q171 20 165 27L167 34Z",d)+s("M152 33H168M156 27H164","#86652f",2),u=[1,-1].map($=>r(160,0,l(64,112,6,123,"#68544a")+l(81,108,11,132,"#833d2d")+l(83,113,3,119,"#bd6950")+l(79,228,15,11,"#90877a")+e("M49 120H101L92 128H85Q74 129 69 146L65 146V130Z",i)+s("M53 123H93M68 135L78 125",d,1.6)+l(75,115,23,6,"#a95b3b")+n(86,119,1.8,d),[$,1])).join("");return c+u+l(61,106,198,16,i)+l(65,110,190,8,f)+o(17,$=>s(`M${67+$*11} 113l5 3 5-3`,d,1.3))+p}function Qe(t,a){return D(t,"西湖湖心亭摆件",a,{defs:b(`${t}tile`,[["#5f8f86"],["#2f5a55"]])+b(`${t}lake`,[["#8fd0c6"],["#2f7c80"]])+b(`${t}bar`,[["#e88aa0"],["#ffd9a0"]],!0)+J(`${t}glow`,"#ffdf95"),silhouette:"M20 85Q81 108 145 39L160 27 175 39Q239 108 300 85Q287 113 160 114Q33 113 20 85Z M63 110H257V122H63Z M68 119H79V236H68Z M241 119H252V236H241Z M50 231H270L306 256Q300 288 160 292Q20 288 14 256Z",art:`
      <path d="M12 256Q30 234 92 232H228Q290 234 308 256Q300 288 160 291Q20 288 12 256Z" fill="url(#${t}lake)"/>
      <g class="ripple" fill="none" stroke="#e8fbf5" stroke-width="1.800" stroke-linecap="round" opacity=".8"><path d="M34 268q18 7 40 8M236 280q26 -2 42 -10M108 284q44 3 84 0"/></g>
      ${be(`url(#${t}tile)`)}
      ${N(a,160,176,"#20403b").replace("<text",'<text paint-order="stroke" stroke="#fff9e6" stroke-width="4" stroke-linejoin="round"')}
      <rect x="86" y="181" width="148" height="20" rx="10" fill="#f6f1dc" opacity=".94"/>${O(a,160,196,"#4a5f56")}${tt(a,84,204,152,"#d9cba8",`url(#${t}bar)`)}
      <path d="M46 238H274L284 254H36Z" fill="#c9c3b3"/><path d="M36 254H284V262H36Z" fill="#96907f"/>
      ${L(13,s=>`<path d="M${52+s*18} 226v14" stroke="#e9e3d2" stroke-width="4"/>`)}<path d="M46 226H274" stroke="#e9e3d2" stroke-width="4" stroke-linecap="round"/>
      <g transform="translate(70 276)"><ellipse rx="25" ry="8" fill="#3f8757"/><ellipse cx="-6" cy="-2" rx="15" ry="4" fill="#62a86c" opacity=".7"/><path d="M4 -3Q-11 -8 -8 -20Q-1 -14 4 -3Q19 -8 16 -20Q9 -14 4 -3Z" fill="#fbd0d9"/><path d="M4 -3Q-4 -14 4 -27Q12 -14 4 -3Z" fill="#f290aa"/></g>
      ${U(a,160,224,118,"#2f6f66","#f3dc9e")}
      ${P(a,284,270,"#2f5a55","#f3dc9e","#fff3cf",`
        <circle class="when-on" cx="284" cy="218" r="32" fill="url(#${t}glow)"/>
        <path d="M273 258L276 240H292L295 258Z" fill="#a9a698"/><path d="M279 240v-6h10v6z" fill="#8f8c80"/><ellipse cx="284" cy="219" rx="18" ry="16" fill="#c4c0b1"/><path d="M296 208Q302 214 302 220Q300 230 291 234Q298 222 296 208Z" fill="#8f8c80" opacity=".6"/>
        <g class="lampface"><circle cx="284" cy="219" r="5.500"/><ellipse cx="272" cy="219" rx="2.800" ry="5"/><ellipse cx="296" cy="219" rx="2.800" ry="5"/></g>
        <path d="M262 206Q276 202 279 192H289Q292 202 306 206Q284 211 262 206Z" fill="#8a877b"/><path d="M280 192Q277 184 284 181Q291 184 288 192ZM282 181Q280 174 284 168Q288 174 286 181Z" fill="#b0ac9e"/>`,"M260 166H310V284H260Z")}`})}function Le(t,a){const s=(e,l,o,r=1)=>`<g transform="translate(${e} ${l}) rotate(${o}) scale(${r})"><path d="M0 0Q-6 -13 0 -27Q6 -13 0 0Z" fill="#6f9a3c"/><path d="M0 0Q3 -10 10 -17Q9 -5 0 0Z" fill="#8db44e"/></g>`;return D(t,"龙井茶杯摆件",a,{defs:b(`${t}tea`,[["#dfe39a",.96],["#c3cc62",.98]])+b(`${t}wood`,[["#a9764c"],["#6d4529"]])+b(`${t}vase`,[["#b9dcc9"],["#6fa891"]],!0)+`<clipPath id="${t}in"><path d="M84 34H236L226 226Q225 236 214 236H106Q95 236 94 226Z"/></clipPath>`,silhouette:"M76 24H244L236 240H304L296 292H24L16 240H84Z",art:`
      <path d="M76 26H244L234 228Q232 244 216 244H104Q88 244 86 228Z" fill="#f7faf1" opacity=".93"/>
      <g clip-path="url(#${t}in)">
        <g class="tide" data-slot="tide" data-top="52" data-span="150" transform="translate(0 ${(52+(1-a.pct/100)*150).toFixed(1)})">
          <rect x="70" y="0" width="180" height="230" fill="url(#${t}tea)"/><ellipse cx="160" cy="0" rx="78" ry="6" fill="#eef0b8"/><ellipse cx="160" cy="0" rx="78" ry="6" fill="none" stroke="#a9b24a" stroke-width="1.200"/>
          <g class="float">${s(116,26,-12,.8)}${s(204,32,14,.76)}${s(178,21,4,.6)}</g>
        </g>
        ${s(108,236,-16)}${s(128,238,6,1.1)}${s(148,237,-7,.9)}${s(170,238,9)}${s(192,237,-5,1.15)}${s(211,236,15,.9)}
      </g>
      <path d="M76 26H244L234 228Q232 244 216 244H104Q88 244 86 228Z" fill="none" stroke="#dfe9df" stroke-width="4"/><path d="M76 26H244L234 228Q232 244 216 244H104Q88 244 86 228Z" fill="none" stroke="#7f9a8a" stroke-width="1.200"/>
      <path d="M94 44L101 214" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/><path d="M226 60L221 150" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>
      <g class="puffs when-on" fill="none" stroke="#fbfff2" stroke-width="3.400" stroke-linecap="round"><path class="steam" d="M140 20q-7 -5 0 -11t0 -8"/><path class="steam p2" d="M176 20q-7 -5 0 -11t0 -8"/></g>
      <rect x="94" y="86" width="132" height="84" rx="14" fill="#fbfdf3" opacity=".84"/>
      ${N(a,160,134,"#2f4422")}${O(a,160,157,"#4d6338")}
      <g transform="translate(38 246)"><path d="M-3 -44Q-20 -92 -8 -130M-6 -84Q-26 -96 -30 -112M-8 -104Q10 -112 14 -128" fill="none" stroke="#6b4e33" stroke-width="2.600" stroke-linecap="round"/>
        ${[[-16,-118],[-2,-126],[12,-122],[-30,-106],[-22,-90],[4,-104]].map(([e,l],o)=>`<path d="M${e} ${l}q${o%2?13:-13} -9 ${o%2?21:-21} 1q${o%2?-9:9} 9 ${o%2?-21:21} -1z" fill="${o%2?"#4f7d45":"#6b9a52"}"/>`).join("")}
        ${L(24,e=>`<circle cx="${(-10+Math.cos(e*2.4)*(6+e%7*3)).toFixed(1)}" cy="${(-108+Math.sin(e*2.4)*(6+e%6*3)).toFixed(1)}" r="2.500" fill="${e%3?"#f3bd3f":"#ffe08a"}"/>`)}
        <path d="M-9 -46H9L7 -36Q20 -26 18 -10Q16 2 8 4H-8Q-16 2 -18 -10Q-20 -26 -7 -36Z" fill="url(#${t}vase)"/></g>
      <path d="M22 244H298L306 262H14Z" fill="url(#${t}wood)"/><path d="M14 262H306L300 290H20Z" fill="#5a3822"/><path d="M26 247H294" stroke="#d9a878" stroke-width="1.600" opacity=".7"/>
      ${U(a,152,250,122,"#4f7d45","#eef0b8")}
      ${P(a,278,268,"#3f2616","#eef0b8","#eef0b8",`<path d="M258 186h40v58h-40z" fill="#4f7d45"/><path d="M256 180q0 -8 22 -8t22 8v9h-44z" fill="#3f6638"/><path d="M260 191q18 3 36 0M260 239q18 3 36 0" fill="none" stroke="#b8bd78" stroke-width="1.4"/>
<rect x="267" y="198" width="22" height="36" rx="5" fill="#e3dfba"/>
<rect x="269" y="200" width="18" height="32" rx="3" fill="none" stroke="#a59860" stroke-width=".9"/>
<text translate="no" text-anchor="middle" font-family="KaiTi,STKaiti,serif" font-size="11.5" font-weight="500" fill="#475434"><tspan x="278" y="214">龙</tspan><tspan x="278" y="227">井</tspan></text>`)}`})}function ve(t,a){return D(t,"雨天窗边摆件",a,{defs:b(`${t}sky`,[["#2c3f57"],["#50697c"]])+b(`${t}bar`,[["#8fc3d9"],["#ffd59a"]],!0)+J(`${t}glow`,"#ffc06a")+`<clipPath id="${t}in"><rect x="56" y="30" width="208" height="180" rx="6"/></clipPath>`,silhouette:"M40 14H280V206H308V262H292V292H28V262H12V206H40Z",art:`
      <rect x="42" y="16" width="236" height="204" rx="12" fill="#a27b58"/><rect x="42" y="16" width="236" height="204" rx="12" fill="none" stroke="#6d4d35" stroke-width="2"/><rect x="50" y="24" width="220" height="192" rx="8" fill="#7b5a41"/>
      <g clip-path="url(#${t}in)">
        <rect x="56" y="30" width="208" height="180" fill="url(#${t}sky)"/>
        ${L(7,s=>{const e=34+s*29%40;return`<rect x="${58+s*30}" y="${210-e}" width="26" height="${e}" fill="#2b3a4c"/>${L(4,l=>`<rect x="${63+s*30+l%2*10}" y="${216-e+Math.floor(l/2)*13}" width="6" height="7" fill="#ffcf83" opacity="${(s+l)%3?.75:.15}"/>`)}`})}
        <g class="rainfall" opacity=".55">${L(44,s=>`<path d="M${56+s*47%214} ${-260+s*83%470}l-2 13" stroke="#dcebf4" stroke-width="1.200"/>`)}</g>
        ${L(24,s=>`<ellipse cx="${62+s*53%198}" cy="${36+s*37%166}" rx="${1.4+s%3*.7}" ry="${1.8+s%3*.9}" fill="#e8f4fa" opacity=".5"/>`)}
        ${L(5,s=>`<g transform="translate(${76+s*42} 26)"><g class="trickle" style="animation-delay:-${s*2.3}s"><path d="M0 0V-34" stroke="#eaf5fa" stroke-width="1.400" opacity=".4"/><ellipse rx="2.600" ry="3.600" fill="#eef8fc" opacity=".85"/></g></g>`)}
      </g>
      <path d="M160 30V92M160 172V210M56 76H264" stroke="#a27b58" stroke-width="6"/>
      <rect x="82" y="92" width="156" height="82" rx="14" fill="#152433" opacity=".72"/>
      ${N(a,160,138,"#f3f8fb")}${O(a,160,160,"#c5d8e4")}
      <path d="M42 16H86Q78 90 60 128Q48 152 42 158Z" fill="#dfe3dc" opacity=".95"/><path d="M278 16H234Q242 90 260 128Q272 152 278 158Z" fill="#dfe3dc" opacity=".95"/><path d="M54 18Q54 90 47 142M70 18Q66 84 53 132M266 18Q266 90 273 142M250 18Q254 84 267 132" stroke="#b5bcb5" stroke-width="2" fill="none"/>
      <path d="M14 212H306L300 228H20Z" fill="#c39a72"/><path d="M20 228H300V262H20Z" fill="#8d6749"/><path d="M34 262H286V284H34Z" fill="#6d4d35"/>
      ${tt(a,40,238,62,"#5a3f2b",`url(#${t}bar)`,8)}
      <g transform="translate(62 214)"><path d="M-17 -24H17L13 1H-13Z" fill="#d9795a"/><rect x="-19" y="-28" width="38" height="7" rx="2" fill="#e8957a"/>${L(7,s=>`<g transform="rotate(${-62+s*20.5} 0 -26)"><path d="M0 -26Q-8 -44 0 ${-60-s%2*9}Q8 -44 0 -26Z" fill="${s%2?"#5b8f6c":"#7db487"}"/></g>`)}</g>
      ${U(a,172,231,118,"#33566b","#ffd59a")}
      ${P(a,272,246,"#3f2c1f","#ffd59a","#ffe6c0",`<g transform="translate(16 0)"><circle class="when-on" cx="262" cy="176" r="38" fill="url(#${t}glow)"/><path d="M249 184H275V213H249Z" fill="#f3e9d4"/><path d="M249 184Q253 192 256 186Q262 196 267 186Q271 190 275 184Z" fill="#fffaf0"/><path d="M262 184V178" stroke="#3a332f" stroke-width="1.800"/><g class="when-on"><path class="flame" d="M262 160Q254 173 262 180Q270 173 262 160Z" fill="#ffb84f"/></g></g>`,"M254 146H306V262H254Z")}`})}function Ze(t,a){const s=(e,l,o)=>`<ellipse cx="${e}" cy="${l}" rx="${o}" ry="${o*.6}" fill="#65737d"/><ellipse cx="${e-o*.12}" cy="${l-o*.16}" rx="${o*.8}" ry="${o*.4}" fill="#8593a0"/><path d="M${e-o*.86} ${l-o*.18}Q${e-o*.4} ${l-o*.8} ${e+o*.2} ${l-o*.62}T${e+o*.86} ${l-o*.1}Q${e+o*.3} ${l-o*.3} ${e} ${l-o*.16}T${e-o*.86} ${l-o*.18}Z" fill="#fbfdff"/>`;return D(t,"雪山温泉摆件",a,{defs:b(`${t}peak`,[["#7f9fc4"],["#33557e"]])+b(`${t}pool`,[["#b5e8e4"],["#4a9fa8"]])+b(`${t}bar`,[["#ff9d7a"],["#ffe0a6"]],!0)+J(`${t}glow`,"#ffcf7a"),silhouette:"M160 14L214 74L246 62L300 224L308 262Q290 290 160 292Q30 290 12 262L20 224L78 78L104 92Z",art:`
      <path d="M160 14L208 70L244 58L300 232H20L76 74L106 90Z" fill="url(#${t}peak)"/>
      <path d="M160 14L208 70L196 84L182 74L168 92L152 76L136 94L124 82L106 90Z" fill="#fff"/><path d="M160 14L168 92L152 76L136 94L124 82L106 90Z" fill="#dce8f4"/><path d="M244 58L262 112L250 104L240 114L228 98L214 76Z" fill="#fff"/><path d="M76 74L98 86L88 100L76 94L62 112Z" fill="#fff"/>
      ${[[40,236,74],[62,238,52],[262,238,60],[242,236,42]].map(([e,l,o])=>`<g transform="translate(${e} ${l}) scale(${o/94})"><path d="M-3 0V-14H3V0Z" fill="#4c3527"/>${[[-10,26],[-34,21],[-58,15]].map(([r,n])=>`<path d="M0 ${r-36}L${n} ${r}Q0 ${r-7} ${-n} ${r}Z" fill="#2f5f5c"/><path d="M0 ${r-36}L${n*.72} ${r-11}Q${n*.3} ${r-19} 0 ${r-15}Q${-n*.36} ${r-20} ${-n*.72} ${r-11}Z" fill="#fbfdff"/>`).join("")}</g>`).join("")}
      <rect x="78" y="112" width="164" height="86" rx="16" fill="#1d3655" opacity=".62"/>
      ${N(a,160,158,"#fdfeff")}${O(a,160,180,"#d9e8f5")}${tt(a,92,187,136,"#ffffff40",`url(#${t}bar)`,6)}
      <path d="M12 262Q20 226 160 222Q300 226 308 262Q296 290 160 292Q24 290 12 262Z" fill="#7c8a96"/><ellipse cx="160" cy="257" rx="122" ry="27" fill="url(#${t}pool)"/>
      <g class="ripple" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" opacity=".8"><path d="M62 254q18 6 34 5M226 268q20 0 34 -6M78 270q12 4 26 4"/></g>
      ${[[26,262,17],[52,280,18],[92,289,14],[128,292,13],[194,292,13],[230,288,15],[44,240,13],[270,240,12],[88,230,11],[226,230,11]].map(([e,l,o])=>s(e,l,o)).join("")}
      <g class="puffs when-on" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" opacity=".9"><path class="steam" d="M92 236q-9 -8 0 -17t0 -16"/><path class="steam p2" d="M226 238q-9 -8 0 -17t0 -16"/></g>
      ${U(a,160,240,118,"#a5683f","#ffe9c4")}
      ${P(a,288,272,"#2f4a66","#ffe9c4","#ffe9c4",`<circle class="when-on" cx="288" cy="214" r="33" fill="url(#${t}glow)"/><path d="M283 226h10v32h-10z" fill="#7c868c"/><path d="M272 226h32v-6h-32zM275 201h26v19h-26z" fill="#98a2a6"/><g class="lampface"><rect x="280" y="204" width="16" height="13"/></g><path d="M264 201Q280 196 283 187H293Q296 196 312 201Z" fill="#6f797e"/><path d="M264 200Q278 188 283 184H293Q298 188 312 200Q298 194 288 195T264 200Z" fill="#fff"/>`,"M262 182H314V288H262Z")}`})}function He(t,a){const s="M0 -7L1.900 -2.400L7 -3L3.400 0.800L5.600 5.400L0.800 3L0 8L-0.800 3L-5.600 5.400L-3.400 0.800L-7 -3L-1.900 -2.400Z",e=[[70,58,1.5],[92,46,1.2],[58,82,1.2],[112,40,1],[86,72,1.3],[104,62,.9],[134,36,1.1],[62,104,.9],[122,54,.8],[76,92,.8]];return D(t,"京都庭院摆件",a,{defs:b(`${t}wall`,[["#ece2cd"],["#d3c4a6"]])+b(`${t}view`,[["#fdf8ea"],["#f2e6cb"]])+b(`${t}wood`,[["#a87b54"],["#7a5437"]])+b(`${t}bar`,[["#c8402c"],["#eda24d"]],!0)+J(`${t}glow`,"#ffcf7a")+`<clipPath id="${t}in"><circle cx="160" cy="132" r="102"/></clipPath>`,silhouette:"M36 20H284V234H306V290H14V234H36Z",art:`
      <rect x="36" y="22" width="248" height="222" rx="6" fill="url(#${t}wall)"/><rect x="30" y="14" width="260" height="13" rx="3" fill="#5a3d29"/><rect x="36" y="27" width="9" height="215" fill="#6d4b33"/><rect x="275" y="27" width="9" height="215" fill="#6d4b33"/>
      <circle cx="160" cy="132" r="108" fill="#5a3d29"/>
      <g clip-path="url(#${t}in)">
        <circle cx="160" cy="132" r="102" fill="url(#${t}view)"/><circle cx="206" cy="72" r="18" fill="#f5d9a8"/>
        <path d="M50 178Q110 158 170 176T270 168V240H50Z" fill="#86a37a"/><path d="M50 196H270V240H50Z" fill="#e6dcc4"/>${L(6,l=>`<path d="M50 ${203+l*6}Q160 ${197+l*7} 270 ${203+l*6}" stroke="#c4b697" stroke-width="1.500" fill="none"/>`)}
        <path d="M214 208Q216 184 230 182Q246 186 248 210Z" fill="#7a7b7d"/><path d="M190 210Q194 198 204 198Q214 200 216 211Z" fill="#929497"/>
        <path d="M46 112Q82 66 152 34M72 78Q98 74 116 60M96 58Q104 44 112 40" fill="none" stroke="#4c382d" stroke-width="5" stroke-linecap="round"/>
        <g class="sway">${e.map(([l,o,r],n)=>`<path transform="translate(${l} ${o}) rotate(${n*37}) scale(${r*1.5})" d="${s}" fill="${["#c8402c","#e4703a","#9d2a22"][n%3]}"/>`).join("")}</g>
        ${L(3,l=>`<g transform="translate(${100+l*52} -6) scale(.8)"><g class="leaf" style="animation-delay:-${l*4}s"><path d="${s}" fill="#d9573a"/></g></g>`)}
      </g>
      <circle cx="160" cy="132" r="105" fill="none" stroke="#8a6345" stroke-width="5"/>
      ${N(a,160,148,"#3b2a22",47,"Georgia, 'Songti SC', serif",600)}
      ${O(a,160,170,"#6b5140")}${tt(a,96,179,128,"#d6c8a8",`url(#${t}bar)`,6)}
      <path d="M22 240H298L306 256H14Z" fill="url(#${t}wood)"/><path d="M14 256H306V288H14Z" fill="#5d3f2a"/><path d="M60 241L50 256M116 241L110 256M204 241L210 256M260 241L270 256" stroke="#5d3f2a" stroke-width="1.300"/>
      <g transform="translate(50 240)"><ellipse cy="1" rx="26" ry="4" fill="#3c2a22"/><path d="M-15 0Q-20 -20 -4 -20T11 0Z" fill="#4a4f50"/><path d="M-14 -17Q-4 -34 7 -17" fill="none" stroke="#4a4f50" stroke-width="2.400"/><path d="M13 0L11 -10H24L22 0Z" fill="#c7d3c2"/><path class="steam when-on" d="M17 -13q-4 -5 0 -10t0 -8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>
      ${U(a,160,246,118,"#a63a2a","#f8e6c2","#fff8ea",5)}
      ${P(a,280,272,"#3b2a22","#f8e6c2","#f8e6c2",`<circle class="when-on" cx="280" cy="194" r="34" fill="url(#${t}glow)"/><path d="M275 208h10v38h-10z" fill="#8a8c85"/><path d="M262 208h36v-7h-36zM267 180h26v21h-26z" fill="#a3a59d"/><g class="lampface"><rect x="272" y="184" width="16" height="13"/></g><path d="M252 181Q271 176 275 166H285Q289 176 308 181Q280 187 252 181Z" fill="#74766f"/><path d="M277 166Q274 160 280 155Q286 160 283 166Z" fill="#a3a59d"/>`,"M250 154H310V288H250Z")}`})}function qe(t,a){const s=e=>`<g transform="translate(${e} 104)"><rect width="42" height="74" rx="4" fill="#2f5fb0" stroke="#dfe7f3" stroke-width="2.500"/><path d="M14 0V74M28 0V74M0 18.500H42M0 37H42M0 55.500H42" stroke="#8fb6ee" stroke-width="1.200"/></g>`;return D(t,"太空舱摆件",a,{shade:"#050a1a",defs:b(`${t}hull`,[["#ffffff"],["#aab5c8"]])+b(`${t}ring`,[["#62e0ff"],["#8ef0b0"]],!0)+`<radialGradient id="${t}glass" cx=".4" cy=".3" r=".9"><stop stop-color="#24407a"/><stop offset="1" stop-color="#070d22"/></radialGradient>`+J(`${t}jet`,"#7fd6ff"),silhouette:"M160 14C224 14 248 78 250 135Q251 218 205 262H115Q69 218 70 135C72 78 96 14 160 14Z",art:`
      <path d="M46 134H76V148H46ZM244 134H274V148H244Z" fill="#8b97ad"/>${s(4)}${s(274)}
      <path d="M116 256H204L216 282H104Z" fill="#6b778f"/><path d="M104 282H216V288H104Z" fill="#4a556c"/>
      <path d="M160 14C224 14 248 78 250 135Q251 218 205 262H115Q69 218 70 135C72 78 96 14 160 14Z" fill="url(#${t}hull)" stroke="#7f8ba3" stroke-width="2"/>
      <path d="M95 74Q110 36 150 26" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M160 16V6" stroke="#8b97ad" stroke-width="3"/><circle cx="160" cy="6" r="4" fill="#ff7a5a" class="winlight"/>
      <g transform="translate(16 12.8) scale(.9)"><circle cx="160" cy="128" r="92" fill="#8b97ad"/><circle cx="160" cy="128" r="82" fill="url(#${t}glass)"/>
      ${L(26,e=>`<circle cx="${(160+Math.cos(e*2.399)*(14+e*17%62)).toFixed(1)}" cy="${(128+Math.sin(e*2.399)*(14+e*17%62)).toFixed(1)}" r="${.8+e%3*.5}" fill="#fff" class="mote" style="animation-delay:-${(e*.7).toFixed(1)}s"/>`)}
      <g transform="translate(206 86)"><circle r="13" fill="#e9b56a"/><path d="M-12 -4Q0 1 12 -4M-12 4Q0 9 12 3" stroke="#c98a45" stroke-width="2" fill="none"/><ellipse rx="22" ry="5" transform="rotate(-18)" fill="none" stroke="#f6dca8" stroke-width="2"/></g>
      <path d="M90 170A82 82 0 0 0 230 170Q160 146 90 170Z" fill="#3d8fd6"/><path d="M104 172Q120 160 140 166Q138 180 118 186ZM168 164Q196 160 212 172Q198 188 178 182Z" fill="#62b07a"/>
      <circle cx="160" cy="128" r="87" fill="none" stroke="#2a3550" stroke-width="7"/><circle data-slot="ring" cx="160" cy="128" r="87" fill="none" stroke="url(#${t}ring)" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="${a.pct} 200" transform="rotate(-90 160 128)"/>
      </g>
      <rect x="88" y="98" width="144" height="70" rx="16" fill="#060c1e" opacity=".66"/>
      ${N(a,160,140,"#eaf6ff",47,"Consolas, 'Segoe UI', monospace")}${O(a,160,160,"#a9c8e8")}
      <path d="M106 93Q120 71 142 66" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".4"/>
      ${L(4,e=>`<circle cx="${[86,234,96,224][e]}" cy="${[92,92,206,206][e]}" r="2.600" fill="#7f8ba3"/>`)}
      ${U(a,152,226,112,"#ff8a5c","#ffffff","#2b1408",16)}
      ${P(a,228,242,"#1c2a48","#ffffff","#8ef0b0",`<g class="when-on"><ellipse cx="160" cy="292" rx="46" ry="13" fill="url(#${t}jet)"/><path class="flame jet" d="M136 288Q160 326 184 288Z" fill="#7fd6ff"/><path class="flame jet" d="M147 288Q160 309 173 288Z" fill="#f2fdff"/></g>`,"M116 262H204L216 282V310H104V282Z")}`})}function ze(t,a){const s=(e,l,o)=>`<g transform="translate(${e} ${l}) scale(${o})">
 <ellipse rx="38" ry="4" fill="#153c48" opacity=".45"/>
 <g fill="url(#${t}stone)" stroke="#354644" stroke-width=".9">
 <path d="M-22 0v-6l4-5h36l4 5v6Q0 3-22 0Z M-18-11l4-6h28l4 6Z"/>
 <path d="M-11-16C-31-29-20-50-13-51H13C21-48 28-29 11-16Z"/>
 <path d="M-21-51Q-19-56-9-57V-69H9V-57Q19-56 21-51Q0-49-21-51Z"/>
 <path d="M-17-69Q-13-73-6-73Q-15-84-5-86Q-11-92-3-97L0-107 3-97Q11-92 5-86Q15-84 6-73Q13-73 17-69Z"/>
 </g>
 <path d="M-18-6H19M-16-12H16M-18-53H18M-14-70H14M-7-85H7" stroke="#f7e4bb" opacity=".7" stroke-width="1.6"/>
 <g fill="#403f36" stroke="#e1c694" stroke-width="1.3"><circle cx="-6" cy="-34" r="6"/><ellipse cx="14" cy="-34" rx="3.5" ry="5.5"/><path d="M-5-59v-7h5v7z"/></g>
 <circle class="lampface" cx="-6" cy="-34" r="4"/><circle class="when-on" cx="-6" cy="-34" r="16" fill="url(#${t}shine)"/>
 <path d="M-24 1h48m-42 5h32m-34 6h30m-21 6h15m-17 7h11" stroke="#294953" stroke-width="3" opacity=".55"/>
 <path d="M-37 3h31m17 0h18M-23 9h15m2 6h21" stroke="#f9f4da" stroke-width="1.3"/></g>`;return`
  <svg class="sculpt-svg ${a.paused?"is-off":""}" viewBox="0 0 320 306" role="img" aria-label="三潭印月摆件">
 <defs>
 <linearGradient id="${t}stone"><stop stop-color="#414944"/><stop offset=".44" stop-color="#737369"/><stop offset=".8" stop-color="#b1a587"/><stop offset="1" stop-color="#e3d5af"/></linearGradient>
 <linearGradient id="${t}water" x2="0" y2="1"><stop stop-color="#b9d8cc"/><stop offset=".32" stop-color="#569697"/><stop offset=".63" stop-color="#215868"/><stop offset="1" stop-color="#153e50"/></linearGradient>
 <radialGradient id="${t}shine"><stop stop-color="#ffcd65" stop-opacity=".8"/><stop offset="1" stop-color="#ffb549" stop-opacity="0"/></radialGradient>
 <clipPath id="${t}shore"><path d="M9 146Q10 103 54 70Q113 23 207 49Q308 75 311 158L305 236Q295 286 161 291Q22 289 15 242Z"/></clipPath>
 </defs>
 <g clip-path="url(#${t}shore)">
 <rect width="320" height="300" fill="#dce9e3"/><circle cx="180" cy="79" r="29" fill="#fff7d9"/>
 <path d="M0 99Q48 46 102 81T199 78T320 79V143H0" fill="#abc3bf"/>
 <path d="M0 103Q50 76 90 92T201 91T322 93V133H0" fill="#709695"/>
 <g fill="#355b60"><path d="M85 49v50h2V49Z"/>${L(6,e=>`<path transform="translate(86 ${61+e*6}) scale(${.55+e*.09})" d="M-17 0Q-7-1 0-7Q7-1 17 0L10 2V8H-10V2Z"/>`)}</g>
 <path d="M0 110Q67 81 111 100T207 101T320 99V135H0Z" fill="#446d65"/>
 ${L(80,e=>`<circle cx="${e*4}" cy="${106-8*Math.sin(e/9)-e*13%7}" r="${4+e%5}" fill="${["#335953","#40675a","#567e67"][e%3]}"/>`)}
 <path d="M0 113H320V300H0Z" fill="url(#${t}water)"/>
 ${L(155,e=>`<path d="M${e*71%320} ${114+e*37%174}h${4+e*7%24}" stroke="${e%3?"#eeffed":"#14495a"}" stroke-width="${.6+e%3*.4}" opacity="${e%4*.06+.04}"/>`)}
 </g>
 ${s(66,135,.52)}${s(272,141,.62)}${s(206,161,1.14)}
 <g text-anchor="middle" fill="#fff9df" font-family="Segoe UI,sans-serif" font-weight="650">
 <text data-slot="time" x="163" y="210" font-size="46" letter-spacing="-2">${a.timeStr}</text>
 ${B(a,163,230,"#fff9df")}
 ${tt(a,105,237,116,"#ffffff44","#ffe0a1",4)}
 <g class="widget-action" data-wact="start_rest"><title>开始休息</title><rect x="109" y="249" width="106" height="30" rx="15" stroke="#9fd6cb" fill="#163d45"/><text data-slot="rest" x="162" y="269" font-size="14">${a.resting?"休息中":"开始休息"}</text></g>
 </g>
 ${P(a,247,254,"#dfefdb","none","#204e55","","M164 32H249V166H164ZM249 70H299V150H249ZM42 74H91V142H42Z")}
 </svg>`}const Ve=[Qe,Le,ve,Ze,He,qe,ze],Se=(t,a,s)=>Ve[t](a,s).replace(/<\/svg>\s*$/,`${K(t+4)}</svg>`);function Ce(t,a,s){const e=i=>t.querySelector(`[data-slot="${i}"]`),l=(i,f,d)=>i&&i.getAttribute(f)!==String(d)&&i.setAttribute(f,d);t.classList.toggle("is-off",s);const o=e("bar");o&&l(o,"width",(o.dataset.max*a/100).toFixed(1));const r=e("tide");r&&l(r,"transform",`translate(0 ${(+r.dataset.top+(1-a/100)*r.dataset.span).toFixed(1)})`),l(e("ring"),"stroke-dasharray",`${a} 200`),l(e("picon"),"d",s?At:Pt);const n=e("ptitle"),c=G(s?"继续提醒":"暂停提醒");n&&n.textContent!==c&&(n.textContent=c)}let _e=0;const Ft={near:-50,glare:20,dynamic:85,interaction:155,cumulative:-120},Ge=112,Te=118,jt="M207.500 276.500h3.600v12h-3.600zM214.900 276.500h3.600v12h-3.600z",Et="M209 275.800L219.500 282.500L209 289.200Z",It=t=>Math.max(0,Math.min(100,Number(t)||0)),Pe=t=>String(t||"常规").replace("编程编辑","编程").replace("其他","常规"),z=(t,a)=>Array.from({length:t},(s,e)=>a(e)).join(""),Bt=t=>(Ge+(1-t/100)*Te).toFixed(1),Dt=(t,a)=>(a?-20:9+(100-t)*.12).toFixed(1),Nt=t=>(-46+(t.paused||t.resting||t.idle?0:ne(t.speed))*92).toFixed(1);function Ot(t){return t.resting?t.rested?"休息够了":"正在休息":t.paused?"已暂停":t.idle?"没在操作":`${Pe(t.scene||t.task)} · ${Gt(t)}`}const ft=(t,a,s)=>`<filter id="${t}sh" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="6"/></filter>
   <style>.${t}sil{fill:${a};opacity:${s}}</style>`,ht=(t,a,s,e,l)=>{const o=s/100,r=(n,c,i)=>`<path d="M0 ${n}L${c} ${i}Q${c*.5} ${i-5} 0 ${i-1}Q${-c*.5} ${i-5} ${-c} ${i}Z" fill="${e}"/><path d="M0 ${n}L${-c} ${i}Q${-c*.6} ${i-5} ${-c*.22} ${i-3}Z" fill="${l}" opacity=".55"/>`;return`<g transform="translate(${t} ${a}) scale(${o})"><rect x="-4" y="-14" width="8" height="16" fill="#4a3022"/>${r(-46,29,-10)}${r(-73,23,-36)}${r(-100,17,-64)}</g>`};function Ae(t,a){const{timeStr:s,pct:e,paused:l,resting:o}=a,r=l?"#8a7a69":"#ffe59a",n="M18 254Q30 232 92 230H232Q294 232 304 254Q300 284 160 288Q22 284 18 254Z",c=i=>z(9,f=>{const d=(f+.6)/9.4,p=160+i*(4+122*d),u=26+100*d;return`<path d="M${p.toFixed(1)} ${u.toFixed(1)}l${-i*5} ${22-d*6}" stroke="#7a2f1c" stroke-width="1.6" opacity=".6"/>`});return`
  <svg class="sculpt-svg" viewBox="0 0 320 306" data-wtheme="0" role="img" aria-label="松间湖木屋摆件">
    <defs>
      <linearGradient id="${t}roof" x2=".9" y2="1"><stop stop-color="#e58a5c"/><stop offset=".5" stop-color="#c35a38"/><stop offset="1" stop-color="#8b3822"/></linearGradient>
      <linearGradient id="${t}wall" x2="0" y2="1"><stop stop-color="#5a3d2b"/><stop offset="1" stop-color="#332117"/></linearGradient>
      <linearGradient id="${t}grass" x2="0" y2="1"><stop stop-color="#8fb765"/><stop offset="1" stop-color="#42744a"/></linearGradient>
      <linearGradient id="${t}lake" x2="0" y2="1"><stop stop-color="#7cc8b4"/><stop offset="1" stop-color="#2f7f7c"/></linearGradient>
      <linearGradient id="${t}bar"><stop stop-color="#5cc79c"/><stop offset="1" stop-color="#d6ee9f"/></linearGradient>
      <radialGradient id="${t}halo"><stop stop-color="#ffe9a6" stop-opacity=".95"/><stop offset="1" stop-color="#ffe9a6" stop-opacity="0"/></radialGradient>
      ${ft(t,"#0a241c",.36)}
    </defs>
    <g filter="url(#${t}sh)"><path class="${t}sil" transform="translate(0 7)" d="M160 22L292 128L258 140V232L304 254Q300 284 160 288Q22 284 18 254L62 232V140L28 128Z"/></g>

    <path d="${n}" fill="url(#${t}lake)"/>
    <g class="ripple" fill="none" stroke="#dff7ec" stroke-width="1.8" stroke-linecap="round" opacity=".75">
      <path d="M36 262q18 8 40 9M244 272q26 -2 42 -10M112 280q44 4 84 0"/>
    </g>
    <path d="M34 246Q42 222 100 222H222Q280 222 286 246Q270 268 160 270Q50 268 34 246Z" fill="url(#${t}grass)"/>
    <path d="M34 246Q50 268 160 270T286 246Q284 262 262 268Q160 284 58 268Q36 262 34 246Z" fill="#6b4c33"/>
    ${ht(44,240,138,"#1f5a44","#4f9a70")}${ht(278,240,118,"#1f5a44","#4f9a70")}${ht(74,236,92,"#2b6b50","#63ab7c")}

    <rect x="206" y="34" width="24" height="56" rx="2" fill="#7d6555"/>
    <path d="M206 46h24M206 58h24M206 70h24M218 34v12M212 46v12M224 46v12M218 58v12" stroke="#574437" stroke-width="1.4"/>
    <rect x="202" y="29" width="32" height="8" rx="2.5" fill="#54402f"/>
    <g class="puffs" fill="#fffaf0"><circle class="puff" cx="218" cy="24" r="6"/><circle class="puff p2" cx="218" cy="24" r="5"/><circle class="puff p3" cx="218" cy="24" r="4"/></g>

    <path d="M62 120L160 44L258 120V236H62Z" fill="url(#${t}wall)"/>
    ${z(8,i=>`<path d="M62 ${134+i*13}H258" stroke="#1f130c" stroke-width="1.7" opacity=".6"/><path d="M62 ${136+i*13}H258" stroke="#9a7050" stroke-width="1" opacity=".32"/>`)}
    ${z(8,i=>`<circle cx="62" cy="${128+i*13}" r="6.2" fill="#8d6243"/><circle cx="62" cy="${128+i*13}" r="3" fill="none" stroke="#5d3d28"/><circle cx="258" cy="${128+i*13}" r="6.2" fill="#75503a"/><circle cx="258" cy="${128+i*13}" r="3" fill="none" stroke="#4d3120"/>`)}

    <path d="M160 52L238 112H82Z" fill="#6f4a33"/>
    ${z(9,i=>`<path d="M${96+i*16} 112V${112-Math.max(0,48-Math.abs(i-4)*12)}" stroke="#4b3021" stroke-width="1.3" opacity=".7"/>`)}
    <g class="widget-action" data-wact="toggle_pause"><title>点亮着的窗：暂停 / 继续提醒</title>
    <circle data-slot="glow" cx="160" cy="88" r="34" fill="url(#${t}halo)" opacity="${l?.08:.8}"/>
    <circle data-slot="win" cx="160" cy="88" r="15" fill="${r}" stroke="#3b2417" stroke-width="3.5"/>
    <path d="M160 74V102M146 88H174" stroke="#3b2417" stroke-width="2.4"/></g>

    <path d="M160 20L294 126L274 141L160 51L46 141L26 126Z" fill="url(#${t}roof)" stroke="#5d2415" stroke-width="2" stroke-linejoin="round"/>
    ${c(1)}${c(-1)}
    <path d="M160 20L294 126L288 130L160 29L32 130L26 126Z" fill="#ffd0a0" opacity=".38"/>
    <path d="M52 108q10 -14 24 -14q-2 9 -13 17zM232 76q12 3 20 14q-9 1 -20 -8z" fill="#7da65b"/>

    <text data-slot="time" x="160" y="166" text-anchor="middle" fill="#fffdf2" font-size="47" font-weight="700" font-family="Segoe UI, sans-serif" letter-spacing="-1.5">${s}</text>
    <rect class="w-meta" x="82" y="174" width="156" height="23" rx="11.5" fill="#140c07" opacity=".62"/>
    ${B(a,160,190,"#f3ffe9")}
    <rect x="78" y="203" width="164" height="7" rx="3.5" fill="#fff" opacity=".2"/>
    <rect data-slot="bar" x="78" y="203" width="${(1.64*e).toFixed(1)}" height="7" rx="3.5" fill="url(#${t}bar)"/>

    <path d="M44 232H276L288 250H32Z" fill="#c4915a"/><path d="M32 250H288V257H32Z" fill="#85592f"/>
    ${z(9,i=>`<path d="M${68+i*23} 232L${60+i*25} 250" stroke="#8f6338" stroke-width="1.3"/>`)}
    <path d="M56 257v13M264 257v13M112 257v16M208 257v16" stroke="#66431f" stroke-width="6" stroke-linecap="round"/>

    <g fill="#f7f0d8"><circle cx="50" cy="262" r="2.6"/><circle cx="278" cy="258" r="2.4"/></g>
    <path d="M46 262h9l-1.5 7h-6z" fill="#efe2c4"/><path d="M41 263q9.500 -14 19 0z" fill="#d6543c"/>
    <path d="M268 266q-2 -11 -7 -14M271 266q1 -12 7 -17M274 266q4 -8 10 -10" stroke="#a9cf74" stroke-width="2.2" fill="none" stroke-linecap="round"/>

    <g class="widget-action" data-wact="start_rest">
      <title>开始休息</title>
      <path d="M118 214v10M202 214v10" stroke="#e6c48b" stroke-width="2"/>
      <rect x="103" y="220" width="114" height="33" rx="10" fill="#206f55" stroke="#dcf3ab" stroke-width="2"/>
      <path d="M109 227H211" stroke="#fff" stroke-width="1.4" opacity=".2" stroke-linecap="round"/>
      <text data-slot="rest" x="160" y="242" text-anchor="middle" fill="#fff" font-size="14.5" font-weight="700">${o?"休息中":"开始休息"}</text>
    </g>

    <g class="widget-action" data-wact="toggle_pause">
      <title>点击挂灯：暂停 / 继续提醒</title>
      <path d="M276 126v14" stroke="#4d2c1b" stroke-width="2.5"/>
      <g class="swing" style="transform-origin:276px 140px">
        <circle data-slot="lglow" cx="276" cy="160" r="29" fill="url(#${t}halo)" opacity="${l?.08:.9}"/>
        <path d="M266 146h20l4 26h-28z" fill="#3b2417"/>
        <path data-slot="lbody" d="M269 149h14l3 20h-20z" fill="${r}"/>
        <path d="M276 149v20M264 146q12 -13 24 0z" stroke="#3b2417" stroke-width="1.6" fill="#5a3722"/>
        <rect x="260" y="171" width="32" height="4.500" rx="2" fill="#5a3722"/>
        <rect x="256" y="136" width="40" height="42" fill="transparent"/>
      </g>
    </g>
    <g fill="#fff3a8">${[[30,170],[96,226],[298,206],[22,214],[246,222]].map(([i,f],d)=>`<circle class="firefly" style="animation-delay:-${d*1.7}s" cx="${i}" cy="${f}" r="2.300"/>`).join("")}</g>
    ${K(0)}
  </svg>`}function Fe(t,a){const{timeStr:s,pct:e,domDim:l,paused:o,resting:r}=a,n=$=>`C${150+82*$} 14 ${150+116*$} 80 ${150+92*$} 142C${150+78*$} 178 ${150+42*$} 200 ${150+27*$} 222`,c=$=>`C${150+42*$} 200 ${150+78*$} 178 ${150+92*$} 142C${150+116*$} 80 ${150+82*$} 14 150 14`,i=[-1,-.8,-.5,-.17,.17,.5,.8,1],f=["#b94a26","#f6cf8e","#dd6f34","#fbe4b4","#dd6f34","#f6cf8e","#b94a26"],d=`M150 14${n(1)}H123${c(-1)}Z`,p=f.map(($,m)=>`<path d="M150 14${n(i[m+1])}L${150+27*i[m]} 222${c(i[m])}Z" fill="${$}"/>`).join(""),u=i.slice(1,-1).map($=>`<path d="M150 14${n($)}" fill="none" stroke="#7d2f16" stroke-width="1" opacity=".38"/>`).join("");return`
  <svg class="sculpt-svg" viewBox="0 0 300 370" data-wtheme="1" role="img" aria-label="赤砂谷热气球摆件">
    <defs>
      <clipPath id="${t}env"><path d="${d}"/></clipPath>
      <radialGradient id="${t}lit" cx="34%" cy="24%" r="80%"><stop stop-color="#fff8dc" stop-opacity=".5"/><stop offset=".42" stop-color="#fff8dc" stop-opacity="0"/><stop offset="1" stop-color="#571a0b" stop-opacity=".62"/></radialGradient>
      <linearGradient id="${t}belt" x2="0" y2="1"><stop stop-color="#7a2a16"/><stop offset="1" stop-color="#4d160b"/></linearGradient>
      <linearGradient id="${t}flame" x2="0" y2="1"><stop stop-color="#fff9d8"/><stop offset=".45" stop-color="#ffd057"/><stop offset="1" stop-color="#f0702a"/></linearGradient>
      <radialGradient id="${t}heat"><stop stop-color="#ffdf86" stop-opacity=".9"/><stop offset="1" stop-color="#ffb14d" stop-opacity="0"/></radialGradient>
      <pattern id="${t}weave" width="12" height="10" patternUnits="userSpaceOnUse"><rect width="12" height="10" fill="#8c5228"/><path d="M0 2.500h6M6 7.500h6" stroke="#c98a4b" stroke-width="3.400" stroke-linecap="round"/><path d="M6 0v5M0 5v5M12 5v5" stroke="#613415" stroke-width="1.200"/></pattern>
      ${ft(t,"#521d0f",.32)}
    </defs>
    <g data-slot="float" class="${o?"":"float-gentle"}">
      <g filter="url(#${t}sh)"><path class="${t}sil" transform="translate(0 7)" d="${d}M102 302H198V350H102Z"/></g>
      ${p}
      <g clip-path="url(#${t}env)">
        <path d="M30 60Q150 84 270 60" fill="none" stroke="#fff1c9" stroke-width="7" opacity=".85"/>
        <path d="M30 60Q150 84 270 60" fill="none" stroke="#a63c1c" stroke-width="2.500" stroke-dasharray="7 6"/>
        <path d="M20 86Q150 112 280 86V136Q150 162 20 136Z" fill="url(#${t}belt)"/>
        <path d="M20 86Q150 112 280 86M20 136Q150 162 280 136" fill="none" stroke="#f7cf83" stroke-width="3"/>
        <path d="M20 81Q150 107 280 81M20 141Q150 167 280 141" fill="none" stroke="#fff0c6" stroke-width="1.600" stroke-dasharray="2 5" stroke-linecap="round"/>
      </g>
      ${u}
      <path d="${d}" fill="url(#${t}lit)"/>
      <path d="M92 40Q66 66 68 98" fill="none" stroke="#fffbe8" stroke-width="6" stroke-linecap="round" opacity=".5"/>
      <ellipse cx="150" cy="16" rx="17" ry="4.500" fill="#8c3218"/>
      <g class="flag"><path d="M150 14V3" stroke="#6b2b18" stroke-width="2"/><path d="M150 3q8 -3 15 1q-7 4 -15 4z" fill="#ffe188"/></g>

      <text data-slot="time" x="150" y="139" text-anchor="middle" fill="#fffaf0" font-size="44" font-weight="700" font-family="Georgia, serif" letter-spacing="-.5">${s}</text>
      <rect class="w-meta" x="77" y="160" width="146" height="23" rx="11.500" fill="#451408" opacity=".86"/>
      ${B(a,150,176,"#fff4dc",{max:134,edge:"#451408"})}
      <path d="M103 192Q150 207 197 192" fill="none" stroke="#451408" stroke-opacity=".5" stroke-width="7" stroke-linecap="round"/>
      <path data-slot="bar" d="M103 192Q150 207 197 192" fill="none" stroke="#ffe188" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${e} 200"/>

      <path d="M121 220H179L174 230H126Z" fill="#7d2f16"/><path d="M121 220q7 7 14.500 0q7 7 14.500 0q7 7 14.500 0q7 7 14.500 0" fill="#fbe4b4"/>
      <path d="M126 229L99 305M174 229L201 305M138 229L120 305M162 229L180 305" stroke="#c79656" stroke-width="2"/>
      <g class="widget-action" data-wact="toggle_pause">
        <title>点击火焰：暂停 / 继续提醒</title>
        <circle data-slot="lglow" cx="150" cy="240" r="24" fill="url(#${t}heat)" opacity="${o?0:.95}"/>
        <path data-slot="flame" class="flame" d="M150 223Q161 237 156 247Q150 253 144 247Q139 237 150 223Z" fill="url(#${t}flame)" opacity="${o?.12:1}"/>
        <path d="M141 249H159L156 258H144Z" fill="#4b2a1a"/><path d="M139 248H161" stroke="#e8bd77" stroke-width="2.500" stroke-linecap="round"/>
        <rect x="128" y="222" width="44" height="36" fill="transparent"/>
      </g>

      <g data-passenger class="pet-basket" transform="translate(103 239) scale(.85)"></g>
      <g transform="translate(0 46)">
      <g class="widget-action" data-wact="start_rest">
        <title>开始休息</title>
        <path d="M102 262H198L192 298Q190 306 182 306H118Q110 306 108 298Z" fill="url(#${t}weave)" stroke="#5a2c14" stroke-width="1.600"/>
        <rect x="97" y="256" width="106" height="11" rx="5.500" fill="#6a2f18" stroke="#eabb74" stroke-width="1.500"/>
        <path d="M104 261.500H196" stroke="#eabb74" stroke-width="1.200" stroke-dasharray="4 4"/>
        <rect x="113" y="272" width="74" height="25" rx="8" fill="#4a1c0d" stroke="#eabb74" stroke-width="1.500"/>
        <g data-slot="needle" transform="translate(128 284.500) rotate(${Ft[l]||0})"><path d="M0 -8L3 0H-3Z" fill="#ffe188"/><path d="M0 8L3 0H-3Z" fill="#e0703f"/></g>
        <circle cx="128" cy="284.500" r="9.500" fill="none" stroke="#eabb74" stroke-width="1.200"/>
        <text data-slot="rest" x="162" y="289.500" text-anchor="middle" fill="#fff4dc" font-size="14" font-weight="700">${r?"休息中":"休息"}</text>
      </g>
      <g fill="#c99355" stroke="#6d3d1c" stroke-width="1.200"><path d="M96 268q-9 3 -8 15q1 7 8 7t8 -7q1 -12 -8 -15zM204 268q-9 3 -8 15q1 7 8 7t8 -7q1 -12 -8 -15z"/></g>
      </g>
      ${K(1)}
    </g>
    <g fill="#fff6e2" stroke="#efcfa0" stroke-width="1">
      <path class="cloudlet" d="M14 236q2 -10 13 -9q5 -12 18 -7q10 -3 13 7q10 1 9 9z"/>
      <path class="cloudlet c2" d="M232 226q2 -8 11 -7q5 -10 16 -5q9 -2 11 6q8 1 8 6z"/>
    </g>
  </svg>`}function je(t,a){const{timeStr:s,pct:e,paused:l,resting:o}=a,r=(c,i,f=80)=>`M-80 ${c}${z(7,()=>`q${f/4} ${-i} ${f/2} 0t${f/2} 0`)}V190H-80Z`,n=[[92,108,1.4],[134,76,1.8],[168,92,1.2],[196,78,1.7],[218,98,1.2],[148,110,1.1],[82,130,1.2],[184,116,1.1]];return`
  <svg class="sculpt-svg" viewBox="0 0 320 324" data-wtheme="2" role="img" aria-label="月潮湾水晶球摆件">
    <defs>
      <clipPath id="${t}orb"><circle cx="160" cy="154" r="99"/></clipPath>
      <linearGradient id="${t}sky" x2="0" y2="1"><stop stop-color="#0b1532"/><stop offset=".55" stop-color="#243f70"/><stop offset="1" stop-color="#52739b"/></linearGradient>
      <linearGradient id="${t}deep" x2="0" y2="1"><stop stop-color="#4fb4d8" stop-opacity=".92"/><stop offset=".6" stop-color="#1c5a8a" stop-opacity=".97"/><stop offset="1" stop-color="#0f2f59"/></linearGradient>
      <linearGradient id="${t}rim" x2="1" y2="1"><stop stop-color="#e6fbff"/><stop offset=".45" stop-color="#6fbfe0"/><stop offset="1" stop-color="#2d5c8e"/></linearGradient>
      <linearGradient id="${t}base" x2="0" y2="1"><stop stop-color="#30507f"/><stop offset="1" stop-color="#101f3d"/></linearGradient>
      <linearGradient id="${t}ray" x1="1" x2="0"><stop stop-color="#fff0b8" stop-opacity=".8"/><stop offset="1" stop-color="#fff0b8" stop-opacity="0"/></linearGradient>
      <radialGradient id="${t}moon"><stop offset=".3" stop-color="#fff4cf" stop-opacity=".6"/><stop offset="1" stop-color="#fff4cf" stop-opacity="0"/></radialGradient>
      <radialGradient id="${t}glass" cx="36%" cy="28%" r="78%"><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#b8ecff" stop-opacity=".34"/></radialGradient>
      ${ft(t,"#050b18",.5)}
    </defs>
    <g filter="url(#${t}sh)"><path class="${t}sil" transform="translate(0 7)" d="M160 52A102 102 0 0 1 226 232L250 302H70L94 232A102 102 0 0 1 160 52Z"/></g>

    <path d="M151 52q9 -5 18 0l3 7h-24z" fill="#d9b673"/>
    <path d="M165 20a16 16 0 1 0 10 27a13 13 0 1 1 -10 -27z" fill="#ffe6a4" stroke="#b98f4a" stroke-width="1.300"/>
    <path class="glint" d="M181 20l2 5l5 2l-5 2l-2 5l-2 -5l-5 -2l5 -2z" fill="#fff6d6"/>

    <g clip-path="url(#${t}orb)">
      <rect x="58" y="52" width="204" height="204" fill="url(#${t}sky)"/>
      <g fill="#fffbe0">${n.map(([c,i,f],d)=>`<circle class="glint" style="animation-delay:-${d*.9}s" cx="${c}" cy="${i}" r="${f}"/>`).join("")}</g>
      <circle cx="112" cy="90" r="32" fill="url(#${t}moon)"/><circle cx="112" cy="90" r="14" fill="#fff4cf"/>
      <g fill="#e9d8a8"><circle cx="107" cy="86" r="3"/><circle cx="117" cy="93" r="2.200"/><circle cx="111" cy="97" r="1.500"/></g>
      <path class="cloudlet" d="M120 102q3 -8 12 -6q7 -7 15 0q8 0 9 6z" fill="#a9c4e2" opacity=".5"/>
      <path d="M50 160L84 132L108 148L138 124L170 150L200 134L270 160V260H50Z" fill="#1c3257"/>
      <path d="M50 172Q100 150 150 166T270 152V260H50Z" fill="#132545"/>

      <g class="widget-action" data-wact="toggle_pause">
        <title>点击灯塔：暂停 / 继续提醒</title>
        <g data-slot="ray" class="ray" style="transform-origin:232px 104px" opacity="${l?0:1}"><path d="M232 104L92 78V128Z" fill="url(#${t}ray)"/></g>
        <path d="M212 170q6 -22 20 -22t32 22z" fill="#0d1a33"/>
        <path d="M226 112h12l5 48h-22z" fill="#f7ead2"/><path d="M225 122h14l1.200 11h-16.400zM223 142h18l1.200 11h-20.400z" fill="#d6594b"/><path d="M233 112h5l5 48h-7z" fill="#24324e" opacity=".28"/>
        <rect x="223" y="109" width="18" height="4" rx="1.500" fill="#182c4d"/>
        <rect data-slot="lbody" x="226.500" y="98" width="11" height="11" rx="2" fill="${l?"#607794":"#ffe69e"}"/>
        <path d="M224 98q8 -12 16 0z" fill="#d6594b"/><circle cx="232" cy="90" r="1.800" fill="#ffe69e"/>
        <circle data-slot="lglow" cx="232" cy="104" r="22" fill="url(#${t}moon)" opacity="${l?0:1}"/>
        <rect x="216" y="86" width="34" height="76" fill="transparent"/>
      </g>

      <g data-slot="tide" class="tide" transform="translate(0 ${Bt(e)})">
        <g class="wave w2"><path d="${r(-3,11)}" fill="#8fd6ee" opacity=".45"/></g>
        <g class="ripple"><g transform="translate(76 -12)"><path d="M0 8H28L22 15H6Z" fill="#8c4a34"/><path d="M13 -14V6H1Z" fill="#fff5de"/><path d="M15 -10L25 6H15Z" fill="#e9c98f"/></g></g>
        <g class="wave"><path d="${r(0,9)}" fill="url(#${t}deep)"/></g>
        <g class="wave w2" fill="none" stroke="#d9f6ff" stroke-width="1.600" opacity=".7"><path d="M-80 9${z(7,()=>"q20 -7 40 0t40 0")}"/></g>
      </g>
      <path d="M86 238q-6 -14 0 -26t-2 -20M96 244q8 -14 2 -26M226 242q8 -12 2 -26t4 -18" fill="none" stroke="#1f7d78" stroke-width="3.500" stroke-linecap="round" opacity=".75"/>
      <g class="fish" fill="#ffc27a"><path d="M118 226q9 -8 19 0q-10 8 -19 0zM118 226l-7 -5v10z"/><circle cx="132" cy="225" r="1.200" fill="#3c2418"/></g>
      <g fill="none" stroke="#d9f6ff" stroke-width="1.200"><circle class="bubble" cx="104" cy="232" r="2.600"/><circle class="bubble p2" cx="206" cy="236" r="3.200"/><circle class="bubble p3" cx="180" cy="238" r="2"/></g>
    </g>

    <g pointer-events="none">
    <circle cx="160" cy="154" r="100" fill="url(#${t}glass)" stroke="url(#${t}rim)" stroke-width="4"/>
    <path d="M78 134A86 86 0 0 1 126 76" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"/><circle cx="138" cy="70" r="3.200" fill="#fff" opacity=".55"/>
    <path d="M236 196A88 88 0 0 1 206 228" fill="none" stroke="#c9f1ff" stroke-width="4" stroke-linecap="round" opacity=".4"/>

    <text data-slot="time" x="156" y="170" text-anchor="middle" fill="#fff" stroke="#0a1730" stroke-opacity=".5" stroke-width="5" paint-order="stroke" stroke-linejoin="round" font-size="47" font-weight="600" font-family="Segoe UI, sans-serif">${s}</text>
    <rect class="w-meta" x="84" y="182" width="152" height="24" rx="12" fill="#0a1730" opacity=".8" stroke="#9be0fa" stroke-opacity=".4"/>
    ${B(a,160,198.5,"#e6f7ff")}
    </g>

    <path d="M88 240Q160 268 232 240L250 292Q252 304 240 304H80Q68 304 70 292Z" fill="url(#${t}base)" stroke="#7fc7e6" stroke-width="1.500"/>
    <path d="M88 240Q160 268 232 240L235 249Q160 278 85 249Z" fill="#e0be7e"/>
    <path d="M85 249Q160 278 235 249" fill="none" stroke="#8a6832" stroke-width="1.300"/>
    <g fill="none" stroke="#7fc7e6" stroke-width="1.500" opacity=".5"><path d="M78 296q5 -6 10 0t10 0M222 296q5 -6 10 0t10 0"/></g>
    <g class="widget-action" data-wact="start_rest">
      <title>开始休息</title>
      <rect x="90" y="268" width="100" height="29" rx="14.500" fill="#9bdcf2" stroke="#fff" stroke-opacity=".7" stroke-width="1.300"/>
      <text data-slot="rest" x="140" y="287.500" text-anchor="middle" fill="#0b1a30" font-size="14" font-weight="700">${o?"休息中":"开始休息"}</text>
    </g>
    <g class="widget-action" data-wact="toggle_pause">
      <title data-slot="ptitle">${l?"继续提醒":"暂停提醒"}</title>
      <circle cx="213" cy="282.500" r="14.500" fill="#16294b" stroke="#9bdcf2" stroke-width="1.600"/>
      <path data-slot="picon" d="${l?Et:jt}" fill="#d9f6ff"/>
    </g>
    ${K(2)}
  </svg>`}function Ee(t,a){const{timeStr:s,pct:e,task:l,paused:o,resting:r}=a,n=rt[r?"休息":l]||rt.其他;return`
  <svg class="sculpt-svg" viewBox="0 -52 344 330" data-wtheme="3" role="img" aria-label="黑胶唱机摆件">
    <defs>
      <linearGradient id="${t}wood" x2="1" y2="1"><stop stop-color="#8a5534"/><stop offset=".5" stop-color="#5f3621"/><stop offset="1" stop-color="#371d12"/></linearGradient>
      <linearGradient id="${t}brass" x2="1" y2="1"><stop stop-color="#ffe9b8"/><stop offset=".5" stop-color="#d9a358"/><stop offset="1" stop-color="#8d5d28"/></linearGradient>
      <linearGradient id="${t}btn" x2="0" y2="1"><stop stop-color="#f1bb6c"/><stop offset="1" stop-color="#c97f34"/></linearGradient>
      <radialGradient id="${t}wax"><stop offset=".4" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>
      <clipPath id="${t}deck"><rect x="50" y="36" width="276" height="214" rx="20"/></clipPath>
      ${ft(t,"#120804",.5)}
    </defs>
    <g filter="url(#${t}sh)"><path class="${t}sil" transform="translate(0 7)" d="M70 36H306Q326 36 326 56V234Q326 254 306 254H70Q50 254 50 234V200A100 100 0 0 1 50 64Q50 36 70 36Z"/></g>

    <rect x="74" y="246" width="30" height="14" rx="4" fill="#1d0f09"/><rect x="272" y="246" width="30" height="14" rx="4" fill="#1d0f09"/>
    <rect x="50" y="36" width="276" height="218" rx="20" fill="#27130b"/>
    <rect x="50" y="36" width="276" height="211" rx="20" fill="url(#${t}wood)"/>
    <g clip-path="url(#${t}deck)" fill="none" stroke="#2f180e" stroke-width="1.400" opacity=".5">
      ${z(12,c=>`<path d="M40 ${48+c*18}q70 ${c%2?9:-7} 140 1t160 ${c%3?-4:7}"/>`)}
      <path d="M236 214q22 -16 46 0t-46 0zM246 214q12 -8 26 0t-26 0z"/>
    </g>
    <rect x="55" y="41" width="266" height="201" rx="16" fill="none" stroke="url(#${t}brass)" stroke-width="1.800"/>
    <g fill="url(#${t}brass)" stroke="#5c3818" stroke-width=".8"><circle cx="312" cy="52" r="3.500"/><circle cx="312" cy="231" r="3.500"/><circle cx="66" cy="52" r="3.500"/></g>

    <g transform="translate(122 136)">
      <circle cy="6" r="101" fill="#0d0604" opacity=".5"/>
      <circle r="100" fill="url(#${t}brass)"/>
      <g class="spin">${z(48,c=>`<circle cx="${(97*Math.cos(c*Math.PI/24)).toFixed(1)}" cy="${(97*Math.sin(c*Math.PI/24)).toFixed(1)}" r="1.300" fill="#5a3818"/>`)}</g>
      <circle data-slot="disc-rim" r="94" fill="${n.rim}"/>
      ${z(16,c=>`<circle r="${43+c*3.1}" fill="none" stroke="#fff" stroke-opacity="${c%5===4?.02:.1}" stroke-width="${c%5===4?2.4:.8}"/>`)}
      <circle r="94" fill="url(#${t}wax)"/>
      <path d="M0 0L-82 -45A94 94 0 0 1 -44 -83ZM0 0L82 45A94 94 0 0 1 44 83Z" fill="#fff6da" opacity=".13"/>
      <path d="M0 0L-70 -62A94 94 0 0 1 -56 -75ZM0 0L70 62A94 94 0 0 1 56 75Z" fill="#fff6da" opacity=".16"/>
      <path d="M-66 20A69 69 0 0 0 -30 62" stroke="#fff6da" stroke-opacity=".2" stroke-width="1.500" fill="none"/>
      <g data-slot="spin" class="spin">
        <circle data-slot="disc-label" r="40" fill="${n.label}"/>
        <circle data-slot="disc-ring" r="34" fill="none" stroke="${n.ring}" stroke-width="1.600"/>
        <path d="M-12 -27q12 -7 24 0M-14 27q14 6 28 0" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>
        <circle cx="0" cy="-32" r="1.800" fill="#fff" opacity=".8"/>
      </g>
      <rect x="-58" y="-21" width="116" height="42" rx="21" fill="#170c08" opacity=".93" stroke="url(#${t}brass)" stroke-width="1.800"/>
      <text data-slot="time" y="10.500" text-anchor="middle" fill="#fff9eb" font-size="31" font-weight="700" font-family="Georgia, serif">${s}</text>
    </g>

    <g transform="translate(290 143)">
      <rect x="-27" y="-23" width="54" height="42" rx="6" fill="#1a0e08" stroke="url(#${t}brass)" stroke-width="1.800"/>
      <rect x="-22" y="-18" width="44" height="29" rx="3" fill="#fbe7bd"/>
      <path d="M-16 0A22 22 0 0 1 16 0" fill="none" stroke="#6b4527" stroke-width="1.300"/><path d="M9.500 -5A22 22 0 0 1 16 0" fill="none" stroke="#c8402a" stroke-width="2.800"/>
      <g data-slot="vu" class="pivot vu" style="transform:translate(0px,11px) rotate(${Nt(a)}deg)"><path d="M0 0V-23" stroke="#3a2013" stroke-width="1.700" stroke-linecap="round"/></g>
      <rect x="-22" y="8" width="44" height="6" fill="#1a0e08"/>
    </g>

    <g class="widget-action" data-wact="toggle_pause" transform="translate(284 78)">
      <title>点击唱针：暂停 / 继续提醒</title>
      <circle r="23" fill="#1d0f09" stroke="url(#${t}brass)" stroke-width="2.500"/><circle r="15" fill="#3a2114"/>
      <g data-slot="arm" class="arm" style="transform:rotate(${Dt(e,o||r)}deg)">
        <path d="M13 -16L-12 22Q-30 52 -66 65" fill="none" stroke="#120805" stroke-opacity=".5" stroke-width="9" stroke-linecap="round" transform="translate(3 5)"/>
        <path d="M13 -16L-12 22Q-30 52 -66 65" fill="none" stroke="url(#${t}brass)" stroke-width="5.500" stroke-linecap="round"/>
        <path d="M13 -16L-12 22Q-30 52 -66 65" fill="none" stroke="#fff6da" stroke-width="1.300" stroke-linecap="round" opacity=".8"/>
        <rect x="-9" y="-10" width="18" height="18" rx="4" transform="translate(15 -19) rotate(33)" fill="#2b1810" stroke="url(#${t}brass)" stroke-width="1.800"/>
        <path d="M-60 57L-54 69L-74 78L-81 66Z" fill="#2b1810" stroke="url(#${t}brass)" stroke-width="1.500"/>
      </g>
      <circle r="8" fill="url(#${t}brass)"/><circle r="2.500" fill="#4a2c16"/>
      <circle data-slot="led" cx="-28" cy="-22" r="3.200" fill="${o?"#6b4c3c":"#ffb347"}"/>
    </g>

    <rect class="w-meta" x="214" y="174" width="104" height="24" rx="9" fill="#170c08" opacity=".85" stroke="#e0ad66" stroke-opacity=".4"/>
    ${B(a,266,190.5,"#fdeccf",{max:96,bars:!1})}
    <g class="widget-action" data-wact="start_rest">
      <title>开始休息</title>
      <rect x="214" y="204" width="104" height="33" rx="11" fill="#2a150c"/><rect x="214" y="203" width="104" height="31" rx="11" fill="url(#${t}btn)" stroke="#ffe5b5" stroke-width="1.300"/>
      <text data-slot="rest" x="266" y="223.500" text-anchor="middle" fill="#24120a" font-size="14.500" font-weight="700">${r?"休息中":"开始休息"}</text>
    </g>

    <g transform="translate(52 236)">
      <g class="puffs" fill="none" stroke="#fff3d8" stroke-width="2.600" stroke-linecap="round"><path class="steam" d="M-7 -21q-6 -6 0 -12t0 -11"/><path class="steam p2" d="M6 -21q-6 -6 0 -12t0 -11"/></g>
      <ellipse cy="20" rx="34" ry="7" fill="#20110a"/><ellipse cy="17.500" rx="32" ry="6" fill="#e9d3a9"/><ellipse cy="16.500" rx="20" ry="3" fill="#c3a676"/>
      <path d="M20 -8q16 -3 14 8t-19 10" fill="none" stroke="#f4e3c1" stroke-width="4.500"/>
      <path d="M-22 -14H22Q22 15 6 17H-6Q-22 15 -22 -14Z" fill="#f4e3c1"/><path d="M8 -14H22Q22 15 6 17Q14 6 8 -14Z" fill="#b8925f" opacity=".45"/>
      <path d="M-21 -3Q0 4 21 -3" fill="none" stroke="#2b8a6b" stroke-width="2.500"/>
      <ellipse cy="-14" rx="22" ry="5.500" fill="#fbeed3"/><ellipse cy="-13.500" rx="18" ry="3.800" fill="#8d4a22"/>
    </g>
    ${K(3)}
  </svg>`}const x2=t=>({timeStr:yt(t.rest?t.rest.left:t.estimate),staminaPct:t.stamina.stamina_pct,task:t.coarse_task,scene:t.scene,domDim:t.stamina.dominant_dim,speed:t.pace.speed,when:ce(t).when,idle:!!t.idle_paused,paused:t.paused,resting:!!t.rest,rested:!!t.rest?.milestone});function w2(t,a={}){const s={timeStr:"16:05",staminaPct:72,task:"编程编辑",domDim:"near",speed:1,paused:!1,resting:!1,...a};s.pct=It(s.staminaPct);const e=`sw${++_e}`;return s.meta=Ot(s),t>3?Se(t-4,e,s):[Ae,Fe,je,Ee][t](e,s)}function k2(t,a,s){if(!t)return;const{timeStr:e,staminaPct:l,task:o,domDim:r,paused:n,resting:c}=s,i=It(l),f=u=>t.querySelector(`[data-slot="${u}"]`),d=(u,$)=>{const m=f(u),S=G($);m&&m.textContent!==S&&(m.textContent=S)},p=(u,$,m)=>{const S=f(u);S&&S.getAttribute($)!==String(m)&&S.setAttribute($,m)};if(d("time",e),d("meta",Ot(s)),ke(t,s),d("rest",c?"休息中":a===1?"休息":"开始休息"),a>3)return Ce(t,i,n);if(a===0){const u=n?"#8a7a69":"#ffe59a";p("win","fill",u),p("lbody","fill",u),p("glow","opacity",n?.08:.8),p("lglow","opacity",n?.08:.9),p("bar","width",(1.64*i).toFixed(1))}else if(a===1)p("bar","stroke-dasharray",`${i} 200`),p("lglow","opacity",n?0:.95),p("flame","opacity",n?.12:1),p("needle","transform",`translate(128 284.500) rotate(${Ft[r]||0})`),f("float")?.classList.toggle("float-gentle",!n);else if(a===2)p("tide","transform",`translate(0 ${Bt(i)})`),p("lbody","fill",n?"#607794":"#ffe69e"),p("lglow","opacity",n?0:1),p("ray","opacity",n?0:1),p("picon","d",n?Et:jt),d("ptitle",n?"继续提醒":"暂停提醒");else{const u=rt[c?"休息":o]||rt.其他;p("disc-rim","fill",u.rim),p("disc-label","fill",u.label),p("disc-ring","stroke",u.ring),p("led","fill",n?"#6b4c3c":"#ffb347");const $=f("arm");$&&($.style.transform=`rotate(${Dt(i,n||c)}deg)`);const m=f("vu");m&&(m.style.transform=`translate(0px, 11px) rotate(${Nt(s)}deg)`)}}function Ie(t){return`<g class="egret">
 <path d="M48 57L45 86l-9 2m9-2 6 2M58 57l7 14-13 14-7 1" stroke="#43525b" stroke-linecap="round" stroke-width="2.6" fill="none"/>
 <path d="M24 89q15-3 30 0t32-1M39 93h32" stroke="#a7d4de" stroke-width="1.6" fill="none"/>
 <g class="pet-breath">
 <path d="M34 43Q48 35 71 46L99 57 85 58 93 62 72 62Q36 78 30 55Z" fill="#ccdee7"/>
 <path d="M33 44Q55 33 74 47L93 54 76 53 85 57Q51 67 33 54Z" fill="#fffef7"/>
 <path d="M49 46Q62 53 74 52M46 51q12 6 20 5M46 55q8 4 14 4" stroke="#c1d6df" stroke-width="1.4" fill="none"/>
 </g>
 <g class="egret-neck">
 <path d="M44 55C16 47 61 28 40 20" stroke="#c3d8e1" stroke-width="12" stroke-linecap="round" fill="none"/>
 <path d="M43 54C20 47 60 28 39 19" stroke="#fffefa" stroke-width="9.6" stroke-linecap="round" fill="none"/>
 <g class="pet-head egret-skull">
 <path d="M33 13Q48 6 60 19Q48 13 42 18L55 22 38 21Z" fill="#fdfdf9"/>
 <ellipse cx="34" cy="18" rx="12.5" ry="8.1" fill="#fffefa"/>
 <path d="M26 18L3 21 25 21Z" fill="#84492e"/>
 <path class="bill-throat" d="M26 19L9 20L12 25Q22 22 26 20Z" fill="#b96948"/>
 <g class="bill-lower"><path d="M26 19L3 21Q13 23 25 22Z" fill="#d58a2e"/><path d="M6 21L25 19" stroke="#975224" stroke-width=".85"/></g>
 <path d="M27 16Q21 15 2 21L26 19Z" fill="#f2ac3f"/>
 <path d="M5 20L24 18.6" stroke="#9d5b29" stroke-width=".8"/>
 <ellipse cx="30" cy="17" rx="4.3" ry="3.8" fill="#f8c564"/>
 ${t}
 </g></g></g>`}const vt=["小狐狸","耳廓狐","小海獭","黑猫","白鹭","橘猫","灰猫","水豚","柴犬","宇航猫","小松鼠"],Be={awake:"陪着你",yawn:"困了，你也该歇歇了",asleep:"睡着了"},v="#392c30",C="#fff3da",h=(t,a,s=0)=>`<path d="${t}" fill="${s?"none":a}" stroke="${s?a:"none"}" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"/>`,g=(t,a,s,e,l)=>`<ellipse cx="${t}" cy="${a}" rx="${s}" ry="${e}" fill="${l}"/>`,T=(t,a)=>`<g class="${t}" style="transform-box:fill-box;transform-origin:center bottom">${a}</g>`,Ut=(t,a)=>`<g class="pet-calm">${t}</g><g class="pet-gape">${a}</g>`,Yt=(t,a,s,e,l)=>s==="yawn"?Ut(e,h(`M${t-3.5} ${a}q3.5 -3 7 0`,l,1.8)):e,E=(t,a,s,e=v)=>s==="asleep"?h(`M${t-4} ${a}q4 4 8 0`,e,2):Yt(t,a,s,T("pet-eyes",g(t,a,3,3.6,e)+g(t+1,a-1.4,1,1,"white")),e===v?v:"#ffd473"),dt=(t,[a,s],e)=>T("pet-head",e+(t==="yawn"?`<g class="pet-gape"><g class="jaw">${g(a,s,5.3,6.8,"#662d2a")+g(a,s+3.4,3.7,2.3,"#ef9988")}</g></g>`:""));function De(t){return T("pet-breath",h("M13 78Q10 41 55 42Q98 33 104 76Q74 90 13 78Z","#99613f")+h("M61 47Q92 40 100 68Q88 57 62 59Z","#ba8051")+h("M78 51l4 3m2-1 4 3m-17-4 3 2","#dfaa72",1.8))+dt(t,[16,70],g(58,31,7,8,"#79452f")+h("M6 63Q7 50 18 45Q28 24 48 28Q68 29 69 60Q69 81 39 79L15 76Q5 74 6 63Z","#c08a59")+g(49,33,6,7,"#814c30")+g(49,34,3,4,"#613c2b")+h("M6 58Q13 49 25 54Q34 60 31 74Q7 82 5 68Z","#855238")+g(11,58,3.5,2.4,v)+h("M8 69q7 3 13-1M24 63l10-2m-9 6 11 1",v,1.4)+h("M28 45q5 3 11-1",v,2.5)+g(38,52,5,2.7,"#de976e")+g(35,21,12,9,"#ff982c")+g(31,18,4,1.8,"#ffcb65")+h("M35 13Q39 4 47 8Q43 15 35 13","#65884a"))+h("M78 37q-5-5 0-10t0-10M89 41q-5-6 0-11","#fff9e5",2.4)}const $t=(t,a,s)=>g(t,a,s,s*.92,"#f0a21f")+g(t-s*.2,a-s*.25,s*.68,s*.55,"#ffc94a")+h(`M${t} ${a-s*.8}q${s*.2} ${-s*.5} ${s*.8} ${-s*.5}q${-s*.1} ${s*.6} ${-s*.8} ${s*.5}`,"#5f8a4a");function Ne(t){const a=[-46,-34,-20,-6,8,22,35,46].map(s=>`M${55+s} ${(72+11*Math.sqrt(1-(s/56)**2)).toFixed(1)}L${(55+s*.87).toFixed(1)} ${(89+9*Math.sqrt(1-(s/56)**2)).toFixed(1)}`).join("");return g(55,95,60,7,"#2c6f7a55")+`<g class="tub">${g(55,72,58,13,"#8a5a34")+g(55,72,58,12,"#dba768")+g(55,72.5,53.5,9.8,"#7a4d2c")+g(55,73.5,52.5,8.8,"#7fcdcf")}
    <g transform="translate(9 9) scale(.84)">${t}</g>
    ${h("M2.6 73Q26 76.500 52 74.500T107.4 73Q106 82.300 55 82.300T2.6 73Z","#7fcdcf")+h("M9 75.500q12 2.500 25 1t24 0t24 0t18-1M40 80h13","#e9ffff",1.5)}
    <g class="tub-fruit">${$t(97,71.5,5.6)+$t(85.5,75.5,5)+$t(20,76.5,4.8)}</g>
    ${h("M-3 72C-2 88 112 88 113 72L105 92Q95 101 55 101T5 92Z","#b97b45")+h("M-3 72C-2 88 112 88 113 72L112 76C108 91 2 91 -2 76Z","#e6b678")+h(a,"#8f5a30",1.1)+h("M0 82.500C12 95.500 98 95.500 110 82.500","#c9a15a",3)+h("M3.500 90C18 101 92 101 106.500 90","#c9a15a",2.6)}</g>`+h("M-7 94Q2 103 26 103.500M117 94Q108 103 84 103.500M40 105.500h30","#e9ffff",1.6)}function Oe(t){return h("M59 72Q103 83 101 55Q94 68 68 57Z","#694438")+g(57,68,36,19,"#78503e")+g(53,68,25,13,"#ebc49e")+dt(t,[31,56],g(13,35,7,7,"#603b31")+g(49,33,7,7,"#603b31")+g(31,44,24,20,"#976c50")+g(31,50,21,13,"#f5dac0")+E(19,42,t)+E(43,42,t)+g(31,48,5,3.4,v)+h("M31 50v3m-5 1q4 2 5-1q3 3 6 0M17 51L4 49m13 6L5 57m40-6 13-2m-13 6 12 2",v,1.3))+h("M54 68Q41 51 55 52Q59 45 65 52Q79 51 65 68Z","#ffad98")+h("M60 66l-6-10m7 10V54m1 12 5-10","#fff0c9",1.6)+g(47,67,8,5,"#654234")+g(73,66,8,5,"#654234")+h("M5 82q12-3 25 0t26 0t28 0t21-1M28 89h41","#abdeea",2)}function Rt(t,a){const[s,e,l,o,r]={0:["#d86131",C,"M23 39L18 6 43 22 59 22 80 6 76 40Z","M61 84Q107 93 106 42Q98 56 82 58Q72 61 61 84Z","M21 39Q37 38 50 54Q65 36 79 39L50 64Z"],1:["#dfaa68","#fff5d5","M30 50Q4 39 6 2Q30 3 43 34H58Q77 3 99 2Q98 39 70 50Z","M60 86Q97 90 102 67L84 70Z","M24 47L42 44 50 53 59 44 76 47Q50 78 24 47"],3:["#393447","#e2c5a1","M24 36L22 12 42 24H58L76 12 76 40Z","M67 87Q99 89 95 58Q92 43 84 56Q93 77 67 76Z",""],5:["#e89140",C,"M21 39L21 13 43 25H56L77 13 79 39Z","M64 83Q99 89 99 60L90 56Q85 76 64 73Z","M29 51L50 40 70 51Q50 70 29 51"],6:["#7b8a9d","#f3f1e9","M21 41L17 18 42 26H57L81 18 79 41Z","M57 85Q103 93 105 71L93 66Z","M23 45Q43 50 50 29Q56 50 77 45L50 63Z"],8:["#cb7537",C,"M22 40Q15 1 34 15L44 24H56L68 14Q87 3 78 40Z","M68 73C105 83 110 38 86 42Q68 44 80 61Q93 49 90 61Q86 68 70 62Z","M21 42Q34 42 40 48Q50 39 60 48Q69 42 79 42Q73 64 50 64T21 42"],10:["#ac542d","#ffdcac","M23 39Q14 5 34 17L43 28H57L68 16Q84 5 77 39Z","M65 87C124 82 111 2 83 7C61 10 65 41 88 36Q78 26 86 23C102 27 82 51 65 60Z","M22 44Q36 39 50 54Q66 39 78 44Q73 66 50 64T22 44"]}[t],n=t===6,c=t===1,i={0:"",1:h("M11 9Q16 35 35 40Q26 16 11 9M92 9Q85 35 66 40Q77 16 92 9","#efb49b"),3:h("M32 59Q50 64 68 59","#d34546",5)+g(50,66,5,5,"#ffc655")+h("M48 67h4","#795332",1),5:h("M39 27l4 8m7-10v9m11-7-4 8M23 42l7 2m41 0 6-2","#af5426",3),6:h("M33 31l5 5m29-5-5 5M24 41l6 2m40 0 6-2","#45556b",3),8:g(38,34,4,2.5,e)+g(62,34,4,2.5,e)+h("M32 59L54 77 70 58Q50 65 32 59","#b93432"),10:g(50,74,9,11,"#80432b")+h("M39 71Q50 58 61 71Z","#562f22")+g(38,73,6,4,e)+g(62,73,6,4,e)}[t],f=t===3?"#ffc762":v;return T("pet-tail",h(o,s)+(t===0?h("M85 57Q98 55 106 42Q107 60 97 72L95 64 89 65Z",e):"")+(t===10?h("M79 77Q103 54 99 29","#ea9652",5):""))+T("pet-breath",g(n?61:50,n?76:70,n?39:23,n?14:22,s)+g(50,73,14,16,e))+`<g transform="${n?"translate(-6 21) rotate(-8 50 45)":c?"translate(0 4)":"translate(0 0)"}">`+dt(a,[50,56],h(l,s)+g(50,43,c?25:29,21,s)+h(r,e)+i+E(38,42,a,f)+E(62,42,a,f)+g(50,49,4,2.8,t===3?"#eda19b":v)+h("M50 51v2m-5 1q3 3 5-1q2 4 5 1",t===3?e:v,1.4)+([3,5,6].includes(t)?h("M28 49L14 47m14 6-13 2m57-6 14-2m-14 6 13 2",t===3?e:"#654336",1.3):""))+"</g>"+g(36,87,10,5,e)+g(64,87,10,5,e)}function Ue(t){const a="#e99847";return T("pet-tail",h("M72 76Q105 85 97 42Q94 32 89 40Q96 70 73 64Z",a)+h("M92 46l6 1m-6 8h6","#a45727",3))+T("pet-breath",g(62,66,27,22,a)+g(55,68,12,19,C)+h("M78 54l-7 4m12 2-9 5","#ae5728",3))+dt(t,[47,52],h("M22 40L21 12 40 25 57 25 71 11 72 40Z",a)+g(47,40,26,20,a)+h("M23 44Q41 45 47 35Q52 46 71 44Q47 76 23 44",C)+h("M38 24l3 7m6-9v8m9-6-3 7","#a2572b",3)+E(36,40,t)+E(58,40,t)+g(47,46,3,2,v)+h("M26 46l-12-2m12 6-10 2m52-6 12-2m-12 6 9 2",v,1.3))+h("M41 64L40 84M57 66L57 85",a,11)+g(39,86,9,5,C)+g(57,86,9,5,C)+g(77,85,9,5,C)}function Ye(t){return Ie(t==="asleep"?'<path d="M27 17q3 3 6 0" fill="none" stroke="#354448" stroke-width="1.5"/>':Yt(30,17,t,'<g class="pet-eyes"><circle cx="30" cy="17" r="2.8" fill="#253441"/><circle cx="31" cy="16" r=".94" fill="white"/></g>',v))}const _="#f1ede6",W="#e0a45a",ot="#33251f",lt=(t,a=1.8,s=ot)=>`<path d="${t}" fill="none" stroke="${s}" stroke-width="${a}" stroke-linecap="round" stroke-linejoin="round"/>`;function Zt(t,a){const s=o=>`<path d="M${o*17} -5L${o*17} -25L${o*4} -15Z" fill="${o>0?W:_}" stroke="${_}" stroke-width="3" stroke-linejoin="round"/><path d="M${o*14} -10L${o*14.5} -18L${o*7.5} -15Z" fill="#f2b6a6"/>`,e=`<g class="pet-eyes"><circle cx="-9" cy="-3" r="3" fill="${ot}"/><circle cx="9" cy="-3" r="3" fill="${ot}"/><circle cx="-8" cy="-4.200" r="1" fill="#fff"/><circle cx="10" cy="-4.200" r="1" fill="#fff"/></g>${lt("M0 5v2M0 7q-3 3 -5 1M0 7q3 3 5 1",1.4)}`,l={awake:e,yawn:Ut(e,`${lt("M-12.500 -4q3.500 -3 7 0M5.500 -4q3.500 -3 7 0")}<ellipse cy="10" rx="5.500" ry="6.500" fill="#7a2f2c"/><ellipse cy="13" rx="3.500" ry="2.800" fill="#f08d86"/>`),asleep:lt("M-12.500 -3q3.500 3 7 0M5.500 -3q3.500 3 7 0")+lt("M-3 8q3 2 6 0",1.4)};return`<g class="${a?"pet-ear":""}">${s(-1)}${s(1)}</g><ellipse rx="20" ry="17.500" fill="${_}"/><path d="M2 -18Q20 -16 18 0Q6 0 2 -18Z" fill="${W}"/><ellipse cy="6" rx="10" ry="7.500" fill="#ffffff"/><path d="M-3 1.500H3L0 5Z" fill="${ot}"/><ellipse cx="-14" cy="4" rx="3.200" ry="2" fill="#f0988c" opacity=".5"/><ellipse cx="14" cy="4" rx="3.200" ry="2" fill="#f0988c" opacity=".5"/>${l[t]}<circle cy="-3" r="29" fill="#cfe9ff" opacity=".22"/><circle cy="-3" r="29" fill="none" stroke="#e8eef7" stroke-width="3"/><path d="M-19 -14Q-14 -23 -5 -26" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`}function Re(t){if(t==="asleep")return`<g class="pet-breath"><ellipse cx="62" cy="70" rx="36" ry="19" fill="${_}"/><path d="M64 52Q92 50 96 68Q78 72 64 52Z" fill="${W}"/><path d="M94 74Q86 92 56 87Q46 85 42 82" fill="none" stroke="${_}" stroke-width="10" stroke-linecap="round"/><path d="M54 87Q46 85 42 82" fill="none" stroke="${W}" stroke-width="10" stroke-linecap="round"/></g><g transform="translate(36 68)">${Zt("asleep",!1)}</g><g fill="currentColor" font-family="Segoe UI, sans-serif" font-weight="800"><text class="pet-z" x="76" y="34" font-size="13">z</text><text class="pet-z z2" x="85" y="24" font-size="16">z</text><text class="pet-z z3" x="95" y="13" font-size="19">Z</text></g>`;const a=h("M33 63Q50 72 67 63","#6697bc",4)+g(77,38,5,9,"#89b1cd")+g(77,38,2.5,5,"#e0f6ff")+h("M44 74h12v9H44Z","#547499")+h("M47 77h3","#a2f4fb",2)+g(54,80,1.3,1.3,"#ffa24c")+h("M87 13l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z","#ffe29d");return`<g class="pet-tail" style="transform-origin:70px 82px"><path d="M68 83Q92 84 92 62" fill="none" stroke="${_}" stroke-width="9" stroke-linecap="round"/><path d="M92 68V60" stroke="${W}" stroke-width="9" stroke-linecap="round"/></g><g class="pet-breath"><path d="M28 88Q24 56 50 52Q76 56 72 88Z" fill="${_}"/><ellipse cx="50" cy="74" rx="12" ry="14" fill="#ffffff"/></g><ellipse cx="40" cy="87" rx="8" ry="5" fill="#ffffff"/><ellipse cx="60" cy="87" rx="8" ry="5" fill="#ffffff"/><g transform="translate(50 40)"><g class="pet-head">${Zt(t,!0)}</g></g>${a}`}const Ht={2:Oe,4:Ye,7:t=>Ne(De(t)),5:t=>t==="asleep"?Rt(5,t):Ue(t)},We=g(54,89,39,4,"#18253830");function Xe(t,a){return t===9?Re(a):(t===7?"":We)+(Ht[t]?Ht[t](a):Rt(t,a))+(a==="asleep"?'<text class="pet-z" x="80" y="22" fill="white" font-size="18">Z</text>':"")}const Ke=t=>t.rest||t.idle_paused?"asleep":t.paused?"awake":(t.stamina?.stamina_pct??100)<=25||t.stamina?.overtime>0?"yawn":"awake";function Mt(t,a,s,e=!0){const l=Ke(s),o=e?`${a}|${l}`:"";if(t.dataset.pet===o)return;t.dataset.pet=o,t.classList.toggle("hidden",!e);const r=t instanceof SVGElement?"g":'svg viewBox="0 0 110 96"';t.innerHTML=I(e?`<${r} class="pet pet-${l}" role="img" aria-label="${vt[a]}"><title>${vt[a]}${Be[l]}</title>${Xe(a,l)}</${r.slice(0,3).trim()}>`:"")}function b2(t){const a=t.firstElementChild;a&&(a.classList.remove("is-happy"),a.getBoundingClientRect(),a.classList.add("is-happy"))}const gt=(t,a,s)=>t.repeat(a,e=>s(t.rnd(28,268),t.rnd(56,100),e)),F=(t,a,s,e,l="")=>`<path d="M-6 200Q8 96 44 58Q74 34 122 35Q196 36 278 22V200Z" fill="${t.grad([s,e],{box:[0,34,0,130]})}"/>`+t.path("M20 104Q34 66 62 48Q90 35 122 35Q196 36 278 22V31Q200 47 124 45Q84 46 58 62Q36 78 20 104Z",a)+l,H=(t,a,s,e,l)=>t.wrap(a,s,t.path("M-7 0Q-9 -9 -13 -13Q-4 -11 -2 -3Q-2 -12 1 -18Q4 -10 3 -3Q6 -10 12 -12Q8 -6 7 0Z",l),e),q=(t,a,s,e,l)=>t.oval(a,s+e*.2,e,e*.5,t.mix(l,"#20262a",.35))+t.oval(a,s,e,e*.46,l),qt=(t,a,s,e,l="")=>t.path("M22 200V54L44 33H278V200Z",s)+t.path("M16 56L42 31H278V56Z",a)+t.path("M16 56H278V61H16Z",t.mix(s,"#10181c",.3))+t.repeat(6,o=>t.line(`M${70+o*40} 31L${52+o*42} 56`,e,1))+t.line("M29 43.500H278",e,1)+t.repeat(6,o=>t.line(`M22 ${76+o*16}H278`,e,1.2)+t.repeat(6,r=>t.line(`M${46+r*44+o%2*22} ${61+o*16}v15`,e,1.2)))+l,zt=(t,a,s,e,l)=>`<path transform="translate(${a.toFixed(1)} ${s.toFixed(1)}) rotate(${l})" d="M0 0q4 -5 9 0q-4 5 -9 0z" fill="${t.tone(e)}"/>`,Je={pine:t=>F(t,"#4f8a55","#2f6444","#17402f",H(t,46,60,1,"#5f9a5c")+H(t,186,42,.9,"#5f9a5c")+H(t,232,36,1.2,"#4f8a55")+q(t,178,50,9,"#8a9a90")+[[58,66],[70,60],[206,50],[216,56]].map(([a,s],e)=>t.circle(a,s,2.4,e%2?"#ffd777":"#fff6de")).join("")),sand:t=>F(t,"#e08a4a","#a34a24","#6d2c17",q(t,184,46,10,"#c77544")+q(t,200,51,6,"#b7673a")+H(t,54,58,.9,"#8a4a22")+H(t,226,37,1,"#8a4a22")+t.line("M70 74q50 -12 110 -4M92 90q60 -10 130 -8","#c9683a",1.4,'opacity=".7"')),longjing:t=>F(t,"#86ad5e","#4f8044","#2f5a34",t.repeat(3,a=>t.repeat(9,s=>t.path(`M${20+s*30+a*9} ${84+a*20}q3 -17 16 -17t16 17z`,a%2?"#5c9049":"#467a40")))+q(t,180,47,9,"#b3ad98")+H(t,218,40,.9,"#76a552")),jiuxi:t=>F(t,"#87944f","#5c6b3b","#38472f",q(t,182,47,11,"#a3a58a")+q(t,50,62,8,"#a3a58a")+gt(t,22,(a,s,e)=>zt(t,a,s-8,["#d37731","#b5472a","#e0a13e"][e%3],e*47))+H(t,226,38,1,"#839055")),manlong:t=>F(t,"#9db45e","#6f8f45","#4a6a38",q(t,184,47,10,"#b9b09a")+gt(t,46,(a,s)=>t.circle(a,s-10,1.5,"#ffcf4a"))+H(t,52,59,1,"#86a552")+H(t,226,38,1,"#86a552")),gongchen:t=>qt(t,"#b3ae9e","#7d7a70","#5f5c54",t.path("M196 44V22Q196 16 203 16T210 22V44Q203 48 196 44Z","#6d6a62")+t.oval(203,19,9,4,"#8d8a80")+t.line("M197 33q-14 14 -30 13t-28 12","#a58a5e",2)+t.repeat(8,a=>t.oval(30+a*33,63,t.rnd(5,11),2.2,"#6f8a52"))),qiantang:t=>qt(t,"#8492a6","#3e4c63","#2c394f",`<path d="M16 58.500H278" stroke="#ffcb71" stroke-width="2" opacity="${(.35+t.lamp*.6).toFixed(2)}"/>`+t.repeat(5,a=>t.lit(40+a*52,60,15,"#ffbf73",.2+t.lamp*.5))+t.rect(200,6,4,32,"#26334a")+t.lit(202,6,24,"#ffd58c",t.lamp)+'<circle cx="202" cy="6" r="4.500" fill="#ffe7b3"/>'),kyoto:t=>F(t,"#86a45c","#5f8049","#3c5a37",q(t,186,46,12,"#94969a")+q(t,206,51,7,"#77787a")+q(t,50,62,8,"#94969a")+gt(t,12,(a,s,e)=>zt(t,a,s-8,["#c8402c","#e67a3c"][e%2],e*53))+H(t,232,37,.9,"#76984f"))};function t2(t,a){const s=Je[t];if(!s)return"";const e=St({phase:a,seed:31}),l=s(e)+e.oval(120,40,36,4,"#10181c",'opacity=".28"');return e.svg(l,"ledge").replace('viewBox="0 0 800 280" preserveAspectRatio="xMaxYMid slice"','viewBox="0 0 272 200"')}const e2=[[66,56,28],[3,47,29],[0,69,29],[57,5.5,26],[0,69,29],[8,57,31],[48,46,31],[2.5,64.5,26],[56.5,54,29],[0,55,30],[2,51,30]],a2={2:6,3:7,7:6,9:7,10:4},s2=15,l2=t=>`<svg class="skiff" viewBox="${t}" aria-hidden="true">
<ellipse cx="55" cy="260" rx="48" ry="4" fill="#0b3546" opacity=".65"/>
<path d="M3 230Q41 244 109 229L90 252Q56 261 18 251Z" fill="#5b3425"/>
<path d="M4 231Q55 244 108 229L102 236Q57 250 10 237Z" fill="#e6ac68"/>
<path d="M17 245Q52 253 96 244" fill="none" stroke="#ae6237" stroke-width="3"/>
<path d="M5 257h22m42 1h30m-77 6h30" stroke="#bce3da" stroke-width="2" stroke-linecap="round"/>
</svg>`;function Wt(t,a,s){const e=t.parentElement.querySelector(":scope > .skiff");a&&!e&&t.insertAdjacentHTML("afterend",l2(s)),a||e?.remove()}function Q2(t,a,s,e){const[l,o,r]=e2[a];Object.assign(t.style,{left:`${l}%`,top:`${o}%`,width:`${r}%`});const n=t.parentElement.querySelector("[data-passenger]");n&&Mt(n,a,s,e),Mt(t,a,s,e&&!n),Wt(t,e&&a===10,"0 0 320 306")}function o2(t,a,s,e){t.dataset.ground!==a&&(t.dataset.ground=a,t.parentElement.querySelector(":scope > .ledge")?.remove(),a&&t.insertAdjacentHTML("beforebegin",t2(s,e)))}function L2(t,a,s,e,l,o){t.parentElement.style.setProperty("--at",`${l==="bench"?s2:a2[a]??5}%`),t.classList.toggle("orbit-cat",a===9),Mt(t,a,s,e),o2(t,e&&o?`${l}|${o}`:"",l,o),Wt(t,e&&a===10&&l!=="bench","0 228 112 42")}const w=(t,a,s=!1)=>({id:t,name:a,half:s}),Xt={pomodoro:{label:"番茄钟",layouts:[w("ring","圆环",!0),w("line","横条"),w("mini","只看时间",!0)]},todo:{label:"待办",layouts:[w("list","清单"),w("one","只看当前一件",!0)]},note:{label:"随手记",layouts:[w("wide","整行"),w("half","半行",!0)]},charts:{label:"实时监测",layouts:[w("spark","数字和曲线"),w("nums","只看数字"),w("grid","数字小块",!0)]},camera:{label:"摄像头",layouts:[w("row","一行"),w("stack","小块",!0)]},today:{label:"今日概况",layouts:[w("row","一行"),w("stack","小块",!0)]},load:{label:"休息进度",layouts:[w("bar","进度条"),w("top","累在哪里",!0)]},hours:{label:"分时用眼",layouts:[w("bars","24 小时")]},mix:{label:"今天做了什么",layouts:[w("bar","一行"),w("list","小块",!0)]},rest:{label:"休息建议",layouts:[w("half","小块",!0),w("row","一行")]}},v2=t=>(t.widget_modules||[]).filter(a=>Xt[a]);function Z2(t,a){const s=Xt[a].layouts;return s.find(e=>e.id===t.widget_layouts?.[a])||s[0]}const ut=t=>t==null?"—":`${Math.round(t*100)}%`,X=t=>`<i class="wm-dot" style="background:${t}"></i>`;function r2(t,a,s){const e=(t||[]).slice(-30).map(o=>Math.max(0,Math.min(1,Number(o?.[a])||0)));if(e.length<2)return'<svg class="wm-spark" viewBox="0 0 72 18"></svg>';const l=e.map((o,r)=>`${(r*72/(e.length-1)).toFixed(1)},${(16-o*14).toFixed(1)}`).join(" ");return`<svg class="wm-spark" viewBox="0 0 72 18" preserveAspectRatio="none">
    <polygon points="0,18 ${l} 72,18" fill="${s}" fill-opacity=".2"/>
    <polyline points="${l}" fill="none" stroke="${s}" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`}function i2(t,a,{dispatch:s,note:e}){const l=f=>`<button type="button" class="btn-ghost wm-icon" data-pom-step="${f}" title="${f<0?"减":"加"} 5 分钟">${f<0?"−":"+"}</button>`,o='<button type="button" class="btn-primary" data-wmod="pom_toggle"></button>',r='<button type="button" class="btn-ghost wm-icon" data-wmod="pom_reset" title="重新开始">↺</button>';t.innerHTML=I(a==="ring"?`<div class="wm-dial"></div><div class="wm-btns">${o}${r}</div>`:a==="line"?`<div class="wm-line"><b class="wm-num" data-t></b><div class="wm-bar"><i></i></div>${l(-5)}${l(5)}${r}${o}</div>`:`<b class="wm-num is-big" data-t></b><div class="wm-btns">${l(-5)}${o}${l(5)}</div>`);const n=a==="ring"?xe(t.querySelector(".wm-dial"),{compact:!0,onSetMinutes:f=>s("desk_pom_set",{minutes:f})}):null;let c=null;t.addEventListener("click",f=>{const d=Number(f.target.closest("[data-pom-step]")?.dataset.pomStep);d&&s("desk_pom_set",{minutes:Math.max(xt,Math.min(it,c.minutes+d))})});const i=t.querySelector('[data-wmod="pom_toggle"]');return f=>{c=f.desk;const d=!c.running&&c.left>=c.minutes*60;if(e(c.rounds?`今日 ${c.rounds} 轮`:""),i.textContent=G(c.running?"暂停":d?"开始":"继续"),n?.update({theme:nt(c.theme),minutes:c.minutes,left:c.left,running:c.running}),n)return;t.querySelector("[data-t]").textContent=yt(c.left),t.querySelectorAll("[data-pom-step]").forEach(u=>u.classList.toggle("hidden",!d)),t.querySelector('[data-wmod="pom_reset"]')?.classList.toggle("hidden",d);const p=t.querySelector(".wm-bar i");p&&(p.style.width=`${Math.min(100,c.left/(c.minutes*60)*100)}%`)}}function c2(t,a,{note:s}){const e=(r,n)=>`<div class="todo-item ${r.done?"is-done":""}" data-wtidx="${n}">
    <button type="button" class="todo-check" data-wmod="todo_toggle">${r.done?"✓":""}</button>
    <span class="todo-text">${ye(R(r.text))}</span></div>`;if(a==="one")return r=>{const{tasks:n=[],active_task:c}=r.desk,i=n.filter(d=>!d.done).length,f=n[c]&&!n[c].done?c:n.findIndex(d=>!d.done);s(i>1?`还有 ${i-1} 件`:""),Z(t,f<0?'<div class="wm-sub">都做完了</div>':e(n[f],f))};t.innerHTML=I(`<div class="todo-input-row"><input type="text" class="field-input" id="w-todo-inp" placeholder="记一件事" maxlength="80" />
    <button type="button" class="btn-ghost wm-icon" data-wmod="todo_add" title="添加">+</button></div>
    <div class="wm-todos"></div><div class="wm-foot"></div>`);const l=t.querySelector(".wm-todos"),o=t.querySelector(".wm-foot");return(r,{undo:n})=>{const c=r.desk.tasks||[],i=c.filter(f=>f.done).length;s(c.length?`${i} / ${c.length}`:""),Z(l,c.map(e).join("")||'<div class="wm-sub">还没有待办</div>'),Z(o,n?`<span>已清除 ${n} 条</span><button type="button" class="link-btn" data-wmod="todo_undo">撤销</button>`:i?`<button type="button" class="link-btn" data-wmod="todo_clear">清除已完成（${i}）</button>`:"")}}function n2(t,a,{dispatch:s}){t.innerHTML=I(`<textarea class="quick-note" id="w-note" placeholder="记点什么…"></textarea>
    <div class="note-grip" title="拖动调整高度，双击恢复自动"></div>`);const e=t.firstElementChild,l=t.lastElementChild;let o=0,r=!1,n=null;e.addEventListener("input",()=>{r=!0,clearTimeout(o),o=setTimeout(async()=>{const f=e.value;await s("desk_note_save",{text:f}),r=e.value!==f},550)});const c=f=>{e.classList.toggle("is-sized",f>0),e.style.height=f>0?`${f}px`:""};l.addEventListener("pointerdown",f=>{l.setPointerCapture(f.pointerId),n={y:f.screenY,from:e.offsetHeight,k:e.getBoundingClientRect().height/e.offsetHeight,h:0}}),l.addEventListener("pointermove",f=>{!n||f.screenY===n.y||(n.h=Math.round(Math.max(40,Math.min(600,n.from+(f.screenY-n.y)/n.k))),c(n.h))});const i=async()=>{const f=n?.h;f&&await s("desk_widget_config",{note_height:f}),n=null};return l.addEventListener("pointerup",i),l.addEventListener("pointercancel",i),l.addEventListener("dblclick",()=>s("desk_widget_config",{note_height:0})),f=>{n||c(f.desk.note_height||0),!r&&document.activeElement!==e&&e.value!==(f.desk.note||"")&&(e.value=f.desk.note||"")}}function f2(t,a,{note:s}){return e=>{const{dim:l}=e;s(l&&l.state!=="off"?`◐ ${ue(l)}`:"","屏幕现在调暗了多少");const o=e.signals?.values||[],r=nt(e.desk.theme),n=Me(r).map(i=>mt(r,i)),c=[["操作",e.live.level_label||"适中"],["高亮",ut(o[1])],["文字",ut(o[2])],["变化",ut(o[3])]];Z(t,`<div class="wm-cells ${a==="grid"?"is-grid":""}">${c.map(([i,f],d)=>`<div class="wm-cell"><span>${i}</span><b>${R(f)}</b>${a==="spark"?r2(e.signals?.history,d,n[d]):""}</div>`).join("")}</div>`)}}function d2(t,a,{note:s}){return e=>{const{camera:l}=e,o=he(e),r=$e(l,o),n=r?.[3][2];if(s(n||""),!r)return Z(t,l?.on?`<div class="wm-sub wm-wait is-${a}">${ge(l,o)}</div>`:'<div class="wm-sub">摄像头功能没有启用，可以在设置里打开</div>');Z(t,a==="stack"?r.map(([c,i,,f])=>`<div class="wm-row ${f?"is-loud":""}"><span>${c}</span><b>${i}</b></div>`).join(""):`<div class="wm-cells is-fit">${r.map(([c,i,,f])=>`<div class="wm-cell ${f?"is-loud":""}"><span>${c}</span><b>${i}</b></div>`).join("")}</div>`)}}function p2(t,a){return({live:s})=>{const e=[["用眼",V(s.daily)],["休息",`${s.today_effective||0} 次`],["最长连续",V(s.today_longest_s)]];Z(t,a==="stack"?e.map(([l,o])=>`<div class="wm-row"><span>${l}</span><b>${o}</b></div>`).join(""):`<div class="wm-cells is-three">${e.map(([l,o])=>`<div class="wm-cell"><span>${l}</span><b>${o}</b></div>`).join("")}</div>`)}}function h2(t,a,{note:s}){return({live:e,desk:l})=>{const o=nt(l.theme),r=e.stamina;if(a==="bar"){const c=Math.max(0,Math.min(1,e.load/Math.max(1,e.target))),i=e.paused?"提醒已暂停":e.rest?"正在休息":r.overtime>0?`已经超过 ${V(r.overtime)}`:`还能用约 ${V(e.estimate)}`;s(i),Z(t,`<div class="wm-bar is-thick"><i style="width:${(c*100).toFixed(1)}%;${r.overtime>0?"background:#e0633b":""}"></i></div>`);return}s("额外负担");const n=(e.shares||[]).filter(c=>c.name!=="基础时长"&&c.ratio>.01).sort((c,i)=>i.ratio-c.ratio).slice(0,3);Z(t,n.length?n.map(c=>`<div class="wm-row"><span>${X(mt(o,de(o,c.name)))}${pe(c.name)}</span><b>${Math.round(c.ratio*100)}%</b></div>`).join(""):'<div class="wm-sub">目前没有额外负担</div>')}}function $2(t){return({analytics:a,desk:s})=>{const[e,l]=fe(s.theme,!0),o=a.today_use||[],r=a.today_hours||[],n=Math.max(60,...r,...o),c=Array.from({length:24},(i,f)=>{const d=o[f]||0,p=d?Math.max(0,(r[f]||0)-d):0;return`<div title="${`${f} 点：${d?`用眼 ${V(d)}，额外负担相当于 ${V(p)}`:"没有记录"}`}">${p/n>.02?`<i style="height:${(p/n*100).toFixed(1)}%;background:${l}"></i>`:""}${d?`<i style="height:${Math.max(3,d/n*100).toFixed(1)}%;background:${e}"></i>`:""}</div>`}).join("");Z(t,`<div class="wm-hours">${c}</div><div class="wm-axis"><span>0</span><span>6</span><span>12</span><span>18</span><span>24 点</span></div>
      <div class="wm-legend"><span>${X(e)}用眼时长</span><span>${X(l)}额外负担</span></div>`)}}function g2(t,a){return({analytics:s,desk:e})=>{const l=nt(e.theme),o=Object.fromEntries(Object.entries(s.scenes||{}).map(([c,i])=>[c,Object.values(i).reduce((f,d)=>f+d,0)]));if(!Object.keys(o).length)for(const c of s.timeline_today||[])c.kind==="segment"&&(o[c.scene||c.task]=(o[c.scene||c.task]||0)+(c.duration_s||0));const r=Object.entries(o).filter(([,c])=>c>=30).sort((c,i)=>i[1]-c[1]),n=c=>Qt(l,c).startsWith("var")?"#8f9a96":mt(l,Qt(l,c));if(!r.length)return Z(t,'<div class="wm-sub">记录几分钟后会显示在这里</div>');Z(t,a==="list"?r.slice(0,4).map(([c,i])=>`<div class="wm-row"><span>${X(n(c))}${R(c)}</span><b>${V(i)}</b></div>`).join(""):`<div class="task-mix">${r.map(([c,i])=>`<div style="flex-grow:${i};background:${n(c)}" title="${R(c)} ${V(i)}"></div>`).join("")}</div>
         <div class="wm-legend">${r.map(([c,i])=>`<span>${X(n(c))}${R(c)} ${V(i)}</span>`).join("")}</div>`)}}function u2(t,a){return t.innerHTML=I(`<div class="wm-rest ${a==="row"?"is-row":""}"><div><b data-n></b><span data-s></span></div>
    <div class="wm-btns"><button type="button" class="btn-primary" data-wact="start_rest">开始</button>
    <button type="button" class="btn-ghost" data-wmod="replace">换一个</button></div></div>`),({live:s})=>{t.querySelector("[data-n]").textContent=G(s.choice?.name||"室内远眺"),t.querySelector("[data-s]").textContent=G(`${s.choice?.seconds||60} 秒`)}}const M2={pomodoro:i2,todo:c2,note:n2,charts:f2,camera:d2,today:p2,load:h2,hours:$2,mix:g2,rest:u2},H2=(t,a,s,e)=>M2[t](a,s,e),y2=6;function q2(t,{item:a,enabled:s=()=>!0,onStart:e,onMove:l,onDrop:o}){let r=null;function n(i){const{el:f,dx:d,dy:p}=r;f.style.transform="none";const u=f.getBoundingClientRect(),$=u.width/f.offsetWidth||1;f.style.transform=`translate(${(i.clientX-d-u.left)/$}px, ${(i.clientY-p-u.top)/$}px)`}function c(i,f){if(!r)return;const{el:d,active:p}=r;if(r=null,!p)return;d.style.transform="",d.classList.remove("is-held");const u=$=>$.stopPropagation();window.addEventListener("click",u,{capture:!0,once:!0}),setTimeout(()=>window.removeEventListener("click",u,{capture:!0}),0),o?.(d,f?i:null)}return t.addEventListener("pointerdown",i=>{const f=i.target.closest(a);if(i.button!==0||!f||!t.contains(f)||!s(i))return;const d=f.getBoundingClientRect();r={el:f,x:i.clientX,y:i.clientY,dx:i.clientX-d.left,dy:i.clientY-d.top,over:null,active:!1}}),t.addEventListener("pointermove",i=>{if(!r)return;if(!i.buttons)return c(i,!1);if(!r.active){if(Math.hypot(i.clientX-r.x,i.clientY-r.y)<y2)return;r.active=!0,t.setPointerCapture(i.pointerId),r.el.classList.add("is-held"),e?.(r.el)}const d=[...t.querySelectorAll(a)].filter(p=>p!==r.el).find(p=>{const u=p.getBoundingClientRect();return i.clientX>=u.left&&i.clientX<=u.right&&i.clientY>=u.top&&i.clientY<=u.bottom});if(d&&d!==r.over){const p=r.el.compareDocumentPosition(d)&Node.DOCUMENT_POSITION_FOLLOWING;d[p?"after":"before"](r.el)}r.over=d||null,n(i),l?.(r.el,i)}),t.addEventListener("pointerup",i=>c(i,!0)),t.addEventListener("pointercancel",i=>c(i,!1)),{get active(){return!!r?.active}}}export{Xt as M,v2 as a,L2 as b,q2 as c,Mt as d,x2 as e,Q2 as f,H2 as g,Z2 as l,xe as m,k2 as p,w2 as r,b2 as s};
