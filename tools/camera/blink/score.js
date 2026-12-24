/** What the page works out from its lists of times. Times are in milliseconds. */
import { Blinks, median } from "../../../tauri-app/src/signals.js";

/** Which blinks were counted, and how many of the counts belong to none. A count comes when the lids are open again. */
export function match(real, counted, before = 350, after = 1300) {
  const left = [...counted];
  const missed = real.filter((t) => {
    const i = left.findIndex((c) => c >= t - before && c <= t + after);
    if (i >= 0) left.splice(i, 1);
    return i < 0;
  });
  return { real: real.length, found: real.length - missed.length, missed, extra: left };
}

/** The app's own counting, run over rows of [time, closed or null]. */
export function count(rows) {
  const b = new Blinks();
  return rows.filter(([t, closed]) => b.tick(t, closed)).map(([t]) => t);
}

/** Every moment the lids went down a little, far below what the app asks for: the person says which were blinks. */
export function maybe(rows, rise = 0.07) {
  const out = [];
  rows.forEach(([t, closed], i) => {
    if (closed === null) return;
    const usual = median(rows.slice(Math.max(0, i - 25), i + 26).map((r) => r[1]).filter((v) => v !== null));
    if (closed < usual + rise) return;
    const last = out.at(-1);
    if (last && t - last.to < 200) {
      last.to = t;
      if (closed > last.top) [last.top, last.t] = [closed, t];
    } else out.push({ t, from: t, to: t, top: closed });
  });
  return out;
}
