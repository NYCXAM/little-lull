/**
 * How a picture becomes numbers: patches light up over a page of code, an iris grows as somebody leans in.
 * Drawn after Astra's storyboard for the film about the app. Every picture is worked out from its time alone,
 * so a step can be picked at any moment. Times are in seconds.
 */
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
const BLINKS = [10.65, 12.12];

/**
 * The two pictures: how long one lasts, when each step starts, the clearest moment of each step for those who want
 * nothing to move, and how it looks at a time. The patches come and go quickly: many visitors stay only a few seconds.
 */
const FILMS = {
  screen: {
    lasts: 6.6,
    starts: [0, 0.7, 2.5, 4.1],
    clear: [0.5, 2.4, 4, 5.4],
    ready(film) {
      const [source, ...cells] = [film.querySelector(".source"), ...film.querySelectorAll(".grid i")];
      return (d) => {
        const gone = 1 - ease((d - 5.6) / 0.6);
        source.style.opacity = (1 - 0.68 * ease((d - 2.5) / 1.2)) * gone + (1 - gone);
        cells.forEach((el, i) => {
          const v = ((i * 13) % 31) / 31;
          el.style.opacity = ease((d - 0.7 - i * 0.012) / 0.45) * (0.42 + v * 0.58) * gone;
          el.style.backgroundColor = `rgb(249 196 114 / ${0.15 + v * 0.7 * ease((d - 2.4) / 1.4)})`;
        });
      };
    },
  },
  eye: {
    lasts: 13,
    starts: [0, 3.25, 6.5, 9.75],
    clear: [2.6, 5.85, 9.1, 12.35],
    ready(film) {
      const [iris, lids, ruler, count] = [".iris", ".lids", ".ruler", ".count"].map((s) => film.querySelector(s));
      return (d) => {
        const near = 0.8 + 0.47 * (ease((d - 3.25) / 2.65) - ease((d - 12.45) / 0.55));
        const shut = Math.max(...BLINKS.map((at) => ease(1 - Math.abs(d - at) / 0.22)));
        iris.style.transform = `scale(${near})`;
        ruler.style.transform = `scaleX(${near})`;
        ruler.style.opacity = 1 - ease(d - 9) + ease((d - 12.45) / 0.55);
        lids.style.transform = `scaleY(${1 - 0.966 * shut})`;
        count.style.opacity = ease((d - 9.75) / 0.3);
        count.lastElementChild.textContent = BLINKS.filter((at) => d > at + 0.21).length;
      };
    },
  },
};

/** Plays every film in `root` while it can be seen. A click on a step goes there. */
export function startInside(root, calm) {
  for (const film of root.querySelectorAll("[data-film]")) {
    const { lasts, starts, clear, ready } = FILMS[film.dataset.film];
    const draw = ready(film);
    const steps = [...film.querySelectorAll("li")];
    let at = 0;
    let before = 0;
    let frame = 0;
    const show = () => {
      draw(at);
      steps.forEach((li, i) => li.classList.toggle("on", i === starts.findLastIndex((from) => at >= from)));
    };
    const tick = (now) => {
      at = (at + Math.min(0.1, (now - before) / 1000)) % lasts;
      before = now;
      show();
      frame = requestAnimationFrame(tick);
    };
    const go = (i) => {
      at = calm ? clear[i] : starts[i];
      show();
    };
    steps.forEach((li, i) => li.firstElementChild.addEventListener("click", () => go(i)));
    go(calm ? 1 : 0);
    if (calm) continue;
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      before = performance.now();
      if (e.isIntersecting) frame = requestAnimationFrame(tick);
    }, { threshold: 0.2 }).observe(film);
  }
}
