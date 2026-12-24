/** "It doesn't just go off": typing, stopping and resting, told by one keyboard that goes quiet. */
const $ = (id) => document.getElementById(id);
const STAY = [6200, 5200, 5200]; // how long each step stays while they play by themselves
const BEATS = 46;
const TICK = 110;

export function startStory({ words, calm, sound }) {
  const stage = $("stage");
  const steps = [...$("steps").children];
  const keys = [...stage.querySelectorAll(".keys i")];
  $("beats").innerHTML = "<i></i>".repeat(BEATS);
  const bars = [...$("beats").children];
  let beats = [];
  let step = 0;
  let ticks = 0;
  let typed = 0;
  let auto = !calm;
  let seen = false;

  const busy = () => (Math.random() < 0.12 ? 0.3 : 0.55 + Math.random() * 0.45);
  const paint = () => bars.forEach((b, i) => {
    b.style.transform = `scaleY(${beats[i] || 0.04})`;
    b.classList.toggle("still", !beats[i]);
  });
  const clock = (left) => ($("left").textContent = left === 60 ? "1:00" : `0:${String(left).padStart(2, "0")}`);

  function show(i) {
    step = i;
    ticks = 0;
    stage.className = `s${i}${calm ? " calm" : ""}`;
    steps.forEach((li, k) => li.classList.toggle("on", k === i));
    stage.parentElement.style.setProperty("--stay", `${auto ? STAY[i] : 0}ms`);
    $("steps").classList.toggle("auto", auto);
    // Each step looks right on its own, however it was reached
    beats = Array.from({ length: BEATS }, (_, k) => (i === 0 || (i === 1 && k < BEATS - 8) ? busy() : 0));
    if (i === 0) typed = Math.round(words.typed.length * 0.35);
    $("typed").textContent = i === 0 ? words.typed.slice(0, typed) : words.typed;
    keys.forEach((k) => k.classList.remove("hit"));
    $("still").textContent = calm ? 3 : 1;
    clock(60);
    paint();
  }

  function tick() {
    if (!seen || document.hidden) return;
    ticks++;
    if (step === 0) {
      keys.forEach((k) => k.classList.remove("hit"));
      for (let n = 0; n < 3; n++) keys[Math.floor(Math.random() * keys.length)].classList.add("hit");
      typed = Math.min(words.typed.length, typed + words.typed.length / 85);
      $("typed").textContent = words.typed.slice(0, typed);
    }
    if (step < 2) {
      beats = [...beats.slice(1), step === 0 ? busy() : 0];
      paint();
    }
    if (step === 1) $("still").textContent = Math.min(3, 1 + Math.floor((ticks * TICK) / 700));
    if (step === 2) clock(Math.max(0, 60 - Math.floor((ticks * TICK) / 1000)));
    if (auto && ticks * TICK >= STAY[step]) show((step + 1) % 3);
  }

  steps.forEach((li, i) => li.firstElementChild.addEventListener("click", () => {
    auto = false;
    if (i === 1) setTimeout(() => step === 1 && sound[1](), 950); // as its card slides in
    else sound[i]?.();
    show(i);
  }));
  show(0);
  if (calm) return;
  setInterval(tick, TICK);
  new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.25 }).observe(stage);
}
