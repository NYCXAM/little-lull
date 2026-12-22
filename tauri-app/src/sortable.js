/**
 * Pointer-based reordering for cards and chips. HTML5 drag and drop does not reach the
 * page inside Tauri on Windows, and it cannot show the real card moving either.
 */
const START_PX = 6;

export function makeSortable(box, { item, enabled = () => true, onStart, onMove, onDrop }) {
  let drag = null;

  /** Keep the held item under the pointer wherever the layout has put it. */
  function follow(ev) {
    const { el, dx, dy } = drag;
    el.style.transform = "none";
    const r = el.getBoundingClientRect();
    const k = r.width / el.offsetWidth || 1; // CSS zoom on an ancestor
    el.style.transform = `translate(${(ev.clientX - dx - r.left) / k}px, ${(ev.clientY - dy - r.top) / k}px)`;
  }

  function finish(ev, dropped) {
    if (!drag) return;
    const { el, active } = drag;
    drag = null;
    if (!active) return;
    el.style.transform = "";
    el.classList.remove("is-held");
    // The click that follows a drag must not also toggle what was dragged.
    const stop = (e) => e.stopPropagation();
    window.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 0);
    onDrop?.(el, dropped ? ev : null);
  }

  box.addEventListener("pointerdown", (ev) => {
    const el = ev.target.closest(item);
    if (ev.button !== 0 || !el || !box.contains(el) || !enabled(ev)) return;
    const r = el.getBoundingClientRect();
    drag = { el, x: ev.clientX, y: ev.clientY, dx: ev.clientX - r.left, dy: ev.clientY - r.top, over: null, active: false };
  });
  box.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    if (!ev.buttons) return finish(ev, false); // released outside the window
    if (!drag.active) {
      if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < START_PX) return;
      drag.active = true;
      box.setPointerCapture(ev.pointerId); // the box stays put while its items move
      drag.el.classList.add("is-held");
      onStart?.(drag.el);
    }
    const others = [...box.querySelectorAll(item)].filter((n) => n !== drag.el);
    const over = others.find((n) => {
      const r = n.getBoundingClientRect();
      return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    });
    if (over && over !== drag.over) {
      const after = drag.el.compareDocumentPosition(over) & Node.DOCUMENT_POSITION_FOLLOWING;
      over[after ? "after" : "before"](drag.el);
    }
    drag.over = over || null;
    follow(ev);
    onMove?.(drag.el, ev);
  });
  box.addEventListener("pointerup", (ev) => finish(ev, true));
  box.addEventListener("pointercancel", (ev) => finish(ev, false));

  return { get active() { return Boolean(drag?.active); } };
}
