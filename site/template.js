/** The markup of the product page, written once for both languages. */
import { NAME, REPO } from "../tauri-app/src/brand.js";
import { WORDS } from "./words.js";

const HOME = "https://little-lull.maxcai.dev";
// The app's own icon. The files are in public/; the demo has no link of its own and is served /favicon.ico.
const ICONS = `<link rel="icon" href="/favicon.ico" sizes="32x32" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />`;
const KEYS = [12, 11, 10, 7];
const cue = ({ badge, what, why }, buttons = "") => `<div class="cue-card"><small>${badge}</small><strong>${what}</strong><p>${why}</p>${buttons}</div>`;
const lines = (n) => "<i></i>".repeat(n);
const steps = (list) => `<ol>${list.map(([a, b]) => `<li><button type="button"><b>${a}</b>${b}</button></li>`).join("")}</ol>`;
/** A page of code under the 12 by 8 patches that are read from it. */
const CODE = `<div class="source">${lines(14)}</div><div class="grid">${lines(96)}</div>`;
/** An eye with the points around its lids, and the width of its iris. */
const EYE = `<svg viewBox="0 0 480 310"><defs><clipPath id="lids"><path d="M40 145Q240-58 440 145 240 322 40 145Z"/></clipPath></defs>
          <path class="brow" d="M38 83Q220-23 425 80"/>
          <g class="lids"><g clip-path="url(#lids)"><path fill="#fff9e6" d="M0 0h480v310H0z"/><g class="iris"><circle cx="240" cy="145" r="70" fill="#5ba184" stroke="#245747" stroke-width="7"/><circle cx="240" cy="145" r="42" fill="#132f30"/><circle cx="267" cy="120" r="12" fill="#fff9e6"/><path d="M170 145h140" stroke="#ffbc64" stroke-width="3" stroke-dasharray="5 5"/><circle cx="170" cy="145" r="6" fill="#ffbc64"/><circle cx="310" cy="145" r="6" fill="#ffbc64"/></g></g>
            <path class="rim" d="M40 145Q240-58 440 145 240 322 40 145Z"/><path class="dots" d="M40 145h.1M140 69h.1M240 44h.1M340 69h.1M440 145h.1M140 211h.1M240 233h.1M340 211h.1"/></g>
          <path class="ruler" d="M170 260v20M170 270h140M310 260v20"/></svg>`;

export function page(lang) {
  const w = WORDS[lang];
  const name = NAME[lang];
  const ogImg = `${HOME}/og-image.jpg?v=2`;
  const ogAlt = lang === "zh"
    ? "歇一会（Little Lull）— 支持 Windows 和 macOS 的免费开源智能护眼助手"
    : "Little Lull — Smart break reminders that adapt to your activity. Free & open source for Windows & macOS";
  const tile = (id, art) => `
        <article class="tile t-${id}">
          <div class="scene" aria-hidden="true">${art}</div>
          <h3>${w.uses[id][0]}</h3><p>${w.uses[id][1]}</p>
        </article>`;
  return `<!doctype html>
<html lang="${lang === "zh" ? "zh-CN" : "en"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${name}</title>
  <meta name="description" content="${w.about}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${HOME}/${lang}/" />
  <meta property="og:site_name" content="${name}" />
  <meta property="og:title" content="${name}" />
  <meta property="og:description" content="${w.about}" />
  <meta property="og:image" content="${ogImg}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="2000" />
  <meta property="og:image:height" content="1000" />
  <meta property="og:image:alt" content="${ogAlt}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${name}" />
  <meta name="twitter:description" content="${w.about}" />
  <meta name="twitter:image" content="${ogImg}" />
  ${ICONS}
  <link rel="canonical" href="${HOME}/${lang}/" />
  <link rel="alternate" hreflang="zh-CN" href="../zh/" />
  <link rel="alternate" hreflang="en" href="../en/" />
</head>
<body>
  <nav>
    <a class="name" href="#top">${name}</a>
    <span class="hour" aria-hidden="true"><i></i><b id="clock">06:00</b></span>
    <a class="at" href="#how">${w.nav.how}</a>
    <a class="at" href="#uses">${w.nav.uses}</a>
    <a class="at" href="#widget">${w.nav.widget}</a>
    <a class="at" href="#try">${w.nav.try}</a>
    <a class="at" href="#privacy">${w.nav.privacy}</a>
    <a id="lang" href="../${lang === "zh" ? "en" : "zh"}/" lang="${lang === "zh" ? "en" : "zh-CN"}" hreflang="${lang === "zh" ? "en" : "zh-CN"}">${w.other}</a>
  </nav>

  <header id="top" data-sky="dark">
    <div id="view"></div>
    <div id="air"></div>
    <div class="front">
      <div class="words">
        <h1>${w.title}</h1>
        <p>${w.lead}</p>
        <p class="go">${w.goGet.map((x) => `<a class="main" href="${REPO}/releases/latest">${x}</a>`).join("")}<a href="#try">${w.goTry}</a><a href="${REPO}">${w.goHub}</a></p>
      </div>
      <div id="piece"></div>
    </div>
  </header>

  <section id="places">
    <div class="line">
      <h2>${w.themesTitle}</h2>
      <div class="now"><b id="where"></b><button id="next" type="button">${w.nextScene}</button><span id="hours"></span></div>
    </div>
    <p class="lead">${w.themesLead}</p>
    <div id="themes"></div>
    <div class="listen-row">
      <button id="listen" type="button" aria-pressed="false"><span></span><b></b></button>
      <p>${w.surround}</p>
    </div>
  </section>

  <section id="how">
    <h2>${w.howTitle}</h2>
    <p class="lead">${w.howLead}</p>
    <div id="stage" class="s0" aria-hidden="true">
      <div class="wall"></div>
      <div class="editor"><header>${lines(3)}<span>${w.doc}</span></header><p><span id="typed"></span><i class="caret"></i></p></div>
      <div class="keys">${KEYS.map((n) => `<div>${"<i></i>".repeat(n)}</div>`).join("")}</div>
      <div class="pulse"><span>${w.keyboard}</span><div id="beats"></div><b class="busy">${w.busy}</b><b class="quiet">${w.quiet}<em id="still">1</em></b></div>
      <div class="rings">${lines(3)}</div>
      ${cue(w.cue, `<p class="acts"><span class="yes">${w.cue.yes}</span><span>${w.cue.swap}</span><span>${w.cue.later}</span></p>`)}
      <div class="rest"><div class="nap"></div><strong id="left">1:00</strong><span>${w.restLine}</span></div>
    </div>
    <ol id="steps">${w.steps.map(([a, b]) => `<li><button type="button"><i></i><b>${a}</b>${b}</button></li>`).join("")}</ol>
  </section>

  <section id="uses">
    <h2>${w.usesTitle}</h2>
    <p class="lead">${w.usesLead}</p>
    <div class="tiles">
      ${tile("game", `<div class="wall"></div><div class="win"><div class="world"></div><i class="aim"></i><i class="hp"></i><u>30 / 90</u><em><span>${w.busy}</span><span>${w.quiet}</span></em></div>${cue(w.lull)}`)}
      ${tile("video", `<div class="wall"></div><div class="win"><div class="film"></div><span class="bar"><i></i></span><b class="play"></b></div>${cue(w.paused)}`)}
      ${tile("small", `<div class="sheet">${`${w.tiny} `.repeat(6)}</div><div class="lens"><div>${w.tiny} ${w.tiny}</div></div><div class="short"><i></i><span>${w.minutes.replace("{n}", 30)}</span><span>${w.minutes.replace("{n}", 22)}</span></div>`)}
      ${tile("pomodoro", `<div id="dial"></div>`)}
      ${tile("away", `<div class="wall"></div><div class="lock"><b><span>12:04</span><span>12:15</span></b><em><span>${w.lockAway}</span><span>${w.lockDone}</span></em></div>`)}
      ${tile("scene", `<div class="win"><div class="k0">${lines(7)}</div><div class="k1">${lines(5)}</div><div class="k2">${lines(20)}</div><div class="k3">${lines(8)}</div></div><p class="guess">${w.scenes.map((s) => `<b>${s}</b>`).join("")}</p>`)}
      ${tile("night", `<div class="ui"><div class="skies"><i></i><i></i><i></i></div><div class="panes">${lines(3)}</div></div><b class="orb"></b>`)}
      ${tile("dim", `<div class="mon"><div class="wall"></div><div class="paper">${lines(6)}</div><b></b></div><p class="lum"><span>${w.bright}</span><i><u></u></i><em><span>100%</span><span>72%</span></em></p>`)}
      ${tile("apps", `<ul>${w.appRows.map(([app, ...off]) => `<li><b>${app}</b><span>${w.appOff.map((s, i) => `<i class="${off.includes(i) ? "on" : ""}">${s}</i>`).join("")}</span></li>`).join("")}</ul>`)}
      ${tile("setup", `<div class="wall"></div><div class="card"><header><b>中文</b><b>English</b></header><ol>${w.setupSteps.map((s) => `<li>${s}</li>`).join("")}</ol><strong>${w.setupDone}</strong></div>`)}
    </div>
  </section>

  <section id="load">
    <div class="half">
      <div>
        <h2>${w.loadTitle}</h2>
        <p class="lead">${w.loadLead}</p>
        <p class="q" id="q1">${w.looking}</p>
        <div class="choice" role="group" aria-labelledby="q1" data-pick="page"></div>
        <p class="q" id="q2">${w.hands}</p>
        <div class="choice" role="group" aria-labelledby="q2" data-pick="hand"></div>
      </div>
      <div class="answer" aria-live="polite">
        <p>${w.round}</p>
        <p class="big"><span id="mins"></span> ${w.unit}</p>
        <div class="track"><i id="round"></i></div>
        <p class="ends"><span>0</span><span>${w.half}</span></p>
        <p id="early"></p>
      </div>
    </div>
  </section>

  <section id="camera">
    <div class="half">
      <div id="cam"></div>
      <div>
        <h2>${w.camTitle}</h2>
        <p class="lead">${w.camLead} <a href="#inside">${w.camHow}</a></p>
        <div class="choice" id="camPick" role="group" aria-label="${w.camTitle}">${w.camPick.map((s, i) => `<button type="button" data-i="${i}">${s}</button>`).join("")}</div>
        <dl id="camList" aria-live="polite"></dl>
      </div>
    </div>
  </section>

  <section id="widget" data-sky="dark">
    <div class="wall"></div>
    <div class="half">
      <div>
        <h2>${w.widgetTitle}</h2>
        <p class="lead">${w.widgetLead}</p>
        <div class="choice" id="hang">${Object.entries(w.modules).map(([id, label]) => `<button type="button" data-hang="${id}">${label}</button>`).join("")}</div>
        <p class="small">${w.widgetNote}</p>
      </div>
      <div class="wall"></div>
      <iframe id="real" title="${w.widgetTitle}" src="about:blank"></iframe>
    </div>
    <div class="shelf"><p>${w.shelf}</p><div id="shelf"></div></div>
  </section>

  <section id="pets" data-sky="dark">
    <h2>${w.petsTitle}</h2>
    <p class="lead">${w.petsLead}</p>
    <div class="sat">
      <label for="sat">${w.sat} <output id="satFor"></output></label>
      <input id="sat" type="range" min="0" max="40" value="6" />
      <button id="nap" type="button" aria-pressed="false">${w.nap}</button>
      <b id="mood" aria-live="polite"></b>
    </div>
    <div id="hill"></div>
  </section>

  <section id="day" data-sky="dark">
    <div class="half">
      <div>
        <h2>${w.dayTitle}</h2>
        <p class="lead">${w.dayLead}</p>
        <p id="read" aria-live="polite"></p>
        <p class="lead">${w.weekNote}</p>
        <button type="button" id="weekly" aria-haspopup="dialog">${w.picture}</button>
      </div>
      <div class="chart">
        <p class="key"><span><i></i>${w.use}</span><span><i></i>${w.extra}</span><small>${w.sample}</small></p>
        <div id="bars"></div>
      </div>
    </div>
  </section>

  <section id="try" data-sky="dark">
    <h2>${w.tryTitle}</h2>
    <p class="lead">${w.tryLead}</p>
    <div id="tour" class="choice"></div>
    <p id="hint" aria-live="polite">${w.tryHint}</p>
    <div id="screen"><p class="demobar"><button id="shut" type="button">${w.tryBack}</button><span id="doing"></span></p><iframe title="${w.frame}" src="about:blank"></iframe><button id="enter" type="button"><b>${w.tryOpen}</b></button></div>
    <p class="small alone">${w.trySmall} <a href="../demo/index.html?lang=${lang}" target="_blank" rel="noopener">${w.tryAlone}</a></p>
  </section>

  <section id="privacy" data-sky="dark">
    <h2>${w.privacyTitle}</h2>
    <div class="two">
      <div><h3>${w.sees}</h3><ul>${w.seesList.map((s) => `<li>${s}</li>`).join("")}</ul><p>${w.seesNote}</p></div>
      <div><h3>${w.wont}</h3><ul class="no">${w.wontList.map((s) => `<li>${s}</li>`).join("")}</ul></div>
    </div>
  </section>

  <section id="inside" data-sky="dark">
    <h2>${w.insideTitle}</h2>
    <p class="lead">${w.insideLead}</p>
    <div class="reel" data-film="screen">
      <div class="shot" aria-hidden="true"><div class="code">${CODE}</div><p>${w.screenShot}</p></div>
      <div><h3>${w.screen}</h3>${steps(w.screenSteps)}<p>${w.screenWith}</p></div>
    </div>
    <div class="reel" data-film="eye">
      <div class="shot" aria-hidden="true">${EYE}<p>${w.eyeShot}<span class="count">${w.blinks} <b>0</b></span></p></div>
      <div><h3>${w.eye}</h3>${steps(w.eyeSteps)}<p>${w.eyeWith}</p></div>
    </div>
    <h3 class="made">${w.madeWith}</h3>
    <ul class="parts">${w.parts.map(([part, does, terms, url]) => `<li><a href="${url}">${part}</a><span>${does}</span><small>${terms}</small></li>`).join("")}</ul>
    <p class="small">${w.madeNote} <a href="${REPO}/blob/main/${lang === "zh" ? "README.zh-CN.md#怎么实现的" : "README.md#how-it-works"}">${w.madeMore}</a></p>
  </section>

  <footer data-sky="dark">
    <div class="wall"></div>
    <div class="nap"></div>
    <p class="bye">${w.bye}</p>
    <p class="fine"><span>${w.foot}</span><a href="${REPO}">GitHub</a></p>
  </footer>
  <script type="module" src="../page.js"></script>
</body>
</html>`;
}

/** The bare address: on to the visitor's language, or the one they switched to last time. */
export const door = () => `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${NAME.zh} · ${NAME.en}</title>
  <meta name="description" content="${WORDS.en.about}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${HOME}/" />
  <meta property="og:site_name" content="${NAME.en}" />
  <meta property="og:title" content="${NAME.en} · ${NAME.zh}" />
  <meta property="og:description" content="${WORDS.en.about}" />
  <meta property="og:image" content="${HOME}/og-image.jpg?v=2" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="2000" />
  <meta property="og:image:height" content="1000" />
  <meta property="og:image:alt" content="Little Lull — Smart break reminders that adapt to your activity. Free &amp; open source for Windows &amp; macOS" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${NAME.en} · ${NAME.zh}" />
  <meta name="twitter:description" content="${WORDS.en.about}" />
  <meta name="twitter:image" content="${HOME}/og-image.jpg?v=2" />
  ${ICONS}
  <script>
    var kept = null;
    try { kept = localStorage.getItem("site-lang"); } catch (e) {}
    location.replace((kept || (/^zh/i.test(navigator.language) ? "zh" : "en")) + "/" + location.search + location.hash);
  </script>
</head>
<body><p><a href="zh/">中文</a> · <a href="en/">English</a></p></body>
</html>`;
