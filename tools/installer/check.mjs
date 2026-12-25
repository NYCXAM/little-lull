// Installs, starts, updates and removes the `--test` build on this computer, beside the real app and without touching it:
//   py -3.13 tools/installer/build.py --test
//   node tools/installer/check.mjs
// The app is started with an empty environment, so it cannot find a Python, Node or repository of this computer.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const NAME = "歇一会 安装测试", ID = "com.adaptiveeyecare.installertest", EXE = "eyecare-installer-test.exe";
const LOCAL = process.env.LOCALAPPDATA, DIR = join(LOCAL, NAME), WEB = join(LOCAL, ID);
const HOME = join(tmpdir(), "eyecare-installer-test"), DATA = join(HOME, "AdaptiveEyeCare");
const RUN = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run", ENTRY = "AdaptiveEyeCareInstallerTest";
const UNINSTALL = `HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${NAME}`;
const LINKS = [join(process.env.APPDATA, "Microsoft/Windows/Start Menu/Programs", NAME + ".lnk")];
const out = resolve(import.meta.dirname, "../../local/installer/test/out");
const setup = join(out, readdirSync(out).find((f) => f.endsWith("-setup.exe")));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, ms = 45000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) { const r = await what(); if (r) return r; } return null; };
let bad = 0;
const check = (ok, text) => { console.log(ok ? "ok  " : "FAIL", text); if (!ok) bad++; };
const reg = (key, value) => { try { return execFileSync("reg", ["query", key, ...(value ? ["/v", value] : [])], { stdio: ["ignore", "pipe", "ignore"] }).toString(); } catch { return ""; } };
/** Programs that run out of the installed folder. */
const running = () => JSON.parse(execFileSync("powershell", ["-NoProfile", "-Command",
  `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ConvertTo-Json @(Get-Process | Where-Object { $_.Path -and $_.Path.Contains('\\${NAME}\\') } | ForEach-Object { $_.ProcessName })`]).toString() || "[]");

const install = () => execFileSync(setup, ["/S"], { timeout: 100000 });
async function uninstall(...args) {
  execFileSync(join(DIR, "uninstall.exe"), ["/S", ...args], { env: { ...process.env, TEMP: tmpdir(), TMP: tmpdir() } }); // goes on from a copy of itself
  return until(() => !existsSync(DIR) && !reg(UNINSTALL));
}

/** Finds a window of the app by its address and returns a way to ask its page things. */
async function attach(address) {
  const page = await until(async () => {
    try { return (await (await fetch("http://127.0.0.1:9337/json")).json()).find((p) => p.type === "page" && address.test(p.url)); } catch { return null; }
  });
  if (!page) return null;
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const waiting = new Map(), asked = [];
  let id = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) waiting.get(m.id)(m.result);
    if (m.method === "Network.requestWillBeSent") asked.push({ id: m.params.requestId, url: m.params.request.url });
    if (m.method === "Network.responseReceived") { const r = asked.find((x) => x.id === m.params.requestId); if (r) r.answered = true; }
  };
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
  const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }))?.result?.value;
  return { send, run, asked, close: () => ws.close() };
}

/** Starts the app the way the sign-in entry does. */
async function start() {
  const windows = process.env.SystemRoot;
  const env = { SystemRoot: windows, windir: windows, SystemDrive: "C:", PATH: `${windows}\\System32;${windows}`, TEMP: tmpdir(), TMP: tmpdir(),
    USERPROFILE: process.env.USERPROFILE, APPDATA: process.env.APPDATA, LOCALAPPDATA: HOME, ProgramData: process.env.ProgramData,
    ProgramFiles: process.env.ProgramFiles, "ProgramFiles(x86)": process.env["ProgramFiles(x86)"] };
  spawn(join(DIR, EXE), ["--tray"], { cwd: tmpdir(), env, detached: true, stdio: "ignore" }).unref();
  const page = await attach(/localhost\/(index\.html)?$/);
  if (!page) return null;
  const bridge = await until(async () => { const b = await page.run(`window.__TAURI_INTERNALS__.invoke("get_bridge")`); return b?.ready && b; });
  const api = (path, body) => fetch(`http://127.0.0.1:${bridge.port}/api/${path}`, { method: body ? "POST" : "GET", headers: { "X-EyeCare-Token": bridge.token }, body: body && JSON.stringify(body) }).then((r) => r.json());
  return { ...page, bridge, api };
}

/** Watches the app's own programs and its browser part for `seconds`: addresses outside this computer they are connected to,
 *  and whether the browser part has loaded Microsoft's sign-in library. That library fetches the profile of the account signed in
 *  to Windows past every rule given to the browser part, so it must not be loaded, whether or not this computer has such an account. */
const watch = (seconds = 0) => {
  const lines = execFileSync("powershell", ["-NoProfile", "-Command", `$end = (Get-Date).AddSeconds(${seconds})
  do {
    $all = Get-CimInstance Win32_Process; $mine = @{}
    $all | Where-Object { $_.Name -eq '${EXE}' } | ForEach-Object { $mine[[int]$_.ProcessId] = $_ }
    do { $n = $mine.Count; $all | Where-Object { $up = $mine[[int]$_.ParentProcessId]; $up -and -not $mine[[int]$_.ProcessId] -and $_.CreationDate -ge $up.CreationDate } |
      ForEach-Object { $mine[[int]$_.ProcessId] = $_ } } while ($mine.Count -gt $n) # a number used again belongs to an older program
    Get-NetTCPConnection -ErrorAction SilentlyContinue | Where-Object { $mine[[int]$_.OwningProcess] -and $_.RemoteAddress -notmatch '^(127\\.|::1$|::$|0\\.0\\.0\\.0$)' } |
      ForEach-Object { "outside $($mine[[int]$_.OwningProcess].Name) $($_.RemoteAddress):$($_.RemotePort)" }
    $mine.Values | Where-Object { $_.Name -eq 'msedgewebview2.exe' -and $_.CommandLine -notmatch '--type=' } | ForEach-Object { 'browser'
      if ((Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue).Modules.ModuleName -contains 'oneauth.dll') { 'signin' } }
    Start-Sleep -Milliseconds 200
  } while ((Get-Date) -lt $end)`]).toString().split(/\r?\n/).filter(Boolean);
  return { outside: [...new Set(lines.filter((l) => l.startsWith("outside ")).map((l) => l.slice(8)))], browser: lines.includes("browser"), signin: lines.includes("signin") };
};
const connections = () => watch().outside;

/** The camera window of the installed app: first the browser part's made-up camera, then a drawn face that blinks. */
async function camera(app) {
  const outside = new Set(connections());
  await app.api("action", { action: "save_config", payload: { config: { camera: true } } });
  const eye = await attach(/\/eye\.html$/);
  if (!eye) return check(false, "the camera window opens");
  const names = await until(async () => { // the page may still be loading
    const l = await eye.run(`navigator.mediaDevices?.enumerateDevices().then((l) => l.filter((d) => d.kind === "videoinput").map((d) => d.label))`);
    return l?.[0] && l;
  }, 10000);
  check(names?.length && names.every((n) => /^fake/i.test(n)), `only the made-up camera is there: ${names}`);
  const now = async () => (await app.api("state")).camera;
  check(await until(async () => (await now()).state === "on", 15000), "the camera starts in the app's own window");
  await eye.send("Network.enable");
  await eye.send("Page.enable");
  await eye.send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.refused = [];
    document.addEventListener("securitypolicyviolation", (ev) => refused.push(ev.blockedURI));
    const every = window.setInterval;
    window.setInterval = (f, ms, ...a) => every(f, ms === 60000 ? 1000 : ms, ...a); // a minute between two statistics lasts a second
    ${readFileSync(resolve(import.meta.dirname, "../../tauri-app/test/doll.js"), "utf8")}
    fakeCamera();
    every(() => dollBlink(230, 0.9), 1500);` });
  await eye.send("Page.reload");
  const seen = await until(async () => { const c = await now(); return c.presence === "here" && c.cm && c; }, 20000);
  check(seen, `a drawn face is found, ${seen?.cm} cm away`);
  for (const end = Date.now() + 8000; Date.now() < end;) connections().forEach((c) => outside.add(c));
  const refused = await eye.run("refused");
  check(refused?.length && refused.every((u) => /googleapis/.test(u)), `the detector's statistics are refused: ${refused}`);
  const answered = eye.asked.filter((r) => r.answered && !/^(data|blob):/.test(r.url) && !/^(127\.0\.0\.1|(\w+\.)?localhost)$/.test(new URL(r.url).hostname));
  check(!answered.length, `the camera window reached nothing outside: ${answered.map((r) => r.url)}`);
  check(!outside.size, `no program of the app is connected to the outside: ${[...outside]}`);
  eye.close();
}

if (existsSync(DIR) || reg(UNINSTALL)) throw new Error(`${DIR} is left over from an earlier check: run its uninstall.exe first`);
rmSync(HOME, { recursive: true, force: true });
mkdirSync(HOME, { recursive: true });
const own = reg(RUN, "AdaptiveEyeCare");

install();
check(existsSync(join(DIR, EXE)) && existsSync(join(DIR, "THIRD-PARTY-NOTICES.txt")), "installed");
check(reg(UNINSTALL).includes("DisplayVersion"), "listed among the installed apps");
check(LINKS.every(existsSync), "start menu entry");

let app = await start();
check(app?.bridge, "the program starts and its background part answers");
check((await app.api("state")) && (await until(() => app.run(`Boolean(document.querySelector(".hero-svg, .sculpt-svg"))`), 10000)), "the main page is drawn");
const size = (path) => app.run(`fetch("/${path}").then((r) => r.arrayBuffer()).then((b) => b.byteLength)`);
check((await size("face/face_landmarker.task")) > 1e6 && (await size("face/efficientdet_lite0.tflite")) > 1e6 && (await size("face/wasm/vision_wasm_internal.wasm")) > 1e6, "the camera's models and program are inside");
await app.api("action", { action: "toggle_capture", payload: {} });
check(await until(() => running().includes("capture"), 8000), "the screen helper starts");
check(existsSync(DATA) && readdirSync(DATA).length, `settings are kept in the data folder: ${readdirSync(DATA)}`);
await camera(app);
app.close();

install();
check(await until(() => !running().length, 12000), "installing over the running app ends it, with all its parts");
app = await start();
check(app?.bridge, "it starts again after the update");
// Only from the second start on, when the browser part has a folder of its own, did it load the library, two seconds in.
const later = watch(12);
check(later.browser && !later.signin, "the browser part leaves Microsoft's sign-in library alone");
check(!later.outside.length, `nothing connects to the outside after the second start: ${later.outside}`);
app?.close();

execFileSync("reg", ["add", RUN, "/v", ENTRY, "/d", `"${join(DIR, EXE)}" --tray`, "/f"], { stdio: "ignore" });
check(await uninstall(), "uninstalling the running app leaves no folder behind");
check(!LINKS.some(existsSync) && !reg(RUN, ENTRY), "no start menu or sign-in entry is left");
check(existsSync(join(DATA, "preferences.json")), "settings stay by default");

install();
check(await uninstall("/DELETEAPPDATA"), "uninstalled again");
check(await until(() => !existsSync(DATA) && !existsSync(WEB), 10000), "settings are gone when that is chosen");
check(reg(RUN, "AdaptiveEyeCare") === own, "the real app's sign-in entry is as before");
rmSync(HOME, { recursive: true, force: true });
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
