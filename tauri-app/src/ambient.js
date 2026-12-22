/**
 * Slow particles behind the workspace, one set per theme: leaves, sand, stars, lamp dust.
 * Only transform and opacity animate, so the compositor does the work.
 */
const LEAF = '<svg viewBox="0 0 20 20"><path d="M2 18C1 7 8 1 19 1c0 11-6 18-17 17zM2 18L13 7" fill="currentColor" stroke="var(--bg)" stroke-width="1"/></svg>';
const SETS = [
  { kind: "leaf", count: 13, size: [10, 22], time: [22, 40], art: LEAF },
  { kind: "sand", count: 20, size: [2, 5], time: [14, 30], art: "" },
  { kind: "star", count: 34, size: [1.5, 3.5], time: [4, 10], art: "" },
  { kind: "ember", count: 16, size: [5, 16], time: [18, 34], art: "" },
];

export function mountAmbient(host, theme) {
  const set = SETS[theme % 4];
  const between = ([a, b]) => a + Math.random() * (b - a);
  host.className = `ambient ambient-${set.kind}`;
  host.innerHTML =
    '<b class="glow g1"></b><b class="glow g2"></b>' +
    Array.from({ length: set.count }, () => {
      const time = between(set.time);
      return `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;--s:${between(set.size).toFixed(1)}px;--t:${time.toFixed(1)}s;--d:-${(Math.random() * time).toFixed(1)}s">${set.art}</i>`;
    }).join("");
}
