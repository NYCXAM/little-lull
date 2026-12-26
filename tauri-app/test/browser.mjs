// Opens the real pages (vite build, demo data) in a hidden Edge and talks to it over its debugging port.
import { spawn } from "node:child_process";
import http from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { build } from "vite";

const EDGE = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
].find(existsSync);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm" };
export const hasBrowser = Boolean(EDGE);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The app's pages; with `site`, the product page with the app under demo/, the way `npm run site` lays them out. */
export async function launch({ site: withSite = false } = {}) {
  const work = mkdtempSync(join(tmpdir(), "eyecare-pages-"));
  const root = join(work, "dist");
  const app = resolve(import.meta.dirname, "..");
  if (withSite) await build({ configFile: resolve(app, "../site/vite.config.js"), logLevel: "error", build: { outDir: root } });
  await build({ root: app, base: "./", logLevel: "error", build: { outDir: withSite ? join(root, "demo") : root } });
  const server = http.createServer((req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    const file = resolve(root, "." + path + (path.endsWith("/") ? "index.html" : ""));
    if (!file.startsWith(root) || !existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const site = `http://127.0.0.1:${server.address().port}/`;
  const profile = join(work, "profile");
  // Without the second line Edge starts itself again as another process, which would outlive the test.
  const edge = spawn(EDGE, ["--headless=new", "--mute-audio", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run",
    "--edge-skip-compat-layer-relaunch", "--lang=zh-CN", "--accept-lang=zh-CN", "--disable-extensions", "--disable-background-networking", "--disable-component-update", "about:blank"], { stdio: "ignore" });
  process.on("exit", () => edge.kill());
  const portFile = join(profile, "DevToolsActivePort");
  while (!existsSync(portFile) || !readFileSync(portFile, "utf8").includes("\n")) await sleep(50);
  const devtools = `http://127.0.0.1:${readFileSync(portFile, "utf8").split("\n")[0]}`;

  const sockets = [];

  return {
    site,
    async page(width, height) {
      const target = await (await fetch(`${devtools}/json/new?about:blank`, { method: "PUT" })).json();
      const ws = new WebSocket(target.webSocketDebuggerUrl);
      await new Promise((r) => (ws.onopen = r));
      sockets.push(ws);
      const waiting = new Map();
      const errors = [];
      const hears = [];
      let id = 0;
      let loaded;
      ws.onmessage = ({ data }) => {
        const m = JSON.parse(data);
        if (m.id) waiting.get(m.id)(m.result || m.error);
        if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description);
        if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value ?? a.description).join(" "));
        if (m.method === "Page.loadEventFired") loaded?.();
        hears.forEach((f) => f(m));
      };
      const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
      await send("Runtime.enable");
      await send("Page.enable");
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      const run = async (expression) => {
        const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
        return r.result.value;
      };
      const mouse = (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
      return {
        errors, run, send,
        on: (method, f) => hears.push((m) => m.method === method && f(m.params)),
        size: (w, h) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }),
        async open(path) {
          const done = new Promise((r) => (loaded = r));
          await send("Page.navigate", { url: site + path });
          await done;
          for (let i = 0; i < 100 && !(await run(`Boolean(document.querySelector(".hero-svg, .sculpt-svg"))`)); i++) await sleep(20);
        },
        /** A real click at the middle of the element, so anything lying over it is found out. */
        async click(selector) {
          const [x, y] = await run(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
          await mouse("mousePressed", x, y);
          await mouse("mouseReleased", x, y);
          await sleep(60);
        },
        /** A PNG of what is on screen, for looking at by hand. */
        async shot(file) {
          const { data } = await send("Page.captureScreenshot", { format: "png" });
          writeFileSync(file, Buffer.from(data, "base64"));
          },
        async hover(selector) {
          const [x, y] = await run(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
          await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
        },
        async key(key, code) {
          for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, code: key, windowsVirtualKeyCode: code });
        },
      };
    },
    async close() {
      sockets.forEach((ws) => ws.close());
      const gone = new Promise((r) => edge.once("exit", r));
      edge.kill();
      await gone;
      server.closeAllConnections();
      server.close();
      rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    },
  };
}
