/** New versions: a card in the settings and a button in the title bar once there is one. The work is done in src-tauri/src/update.rs. */
import { isTauri, tauriCall } from "./api.js";
import { REPO } from "./brand.js";
import { setText } from "./format.js";
import { t } from "./i18n.js";

const DAY = 24 * 3600e3;
const now = { info: null, step: "", percent: 0 }; // step: "", checking, latest, silent, download, install, or no-… for what failed

/** What the card says. */
export function updateLine({ info, step, percent }) {
  const v = info.found;
  if (step === "checking") return t("正在检查…");
  if (step === "download") return percent < 100 ? t("正在下载 {n}%", { n: percent }) : t("正在安装，马上会重新打开");
  if (step === "no-download") return t("下载没有完成，再试一次，或去下载页手动下载");
  if (step === "no-verify") return t("下载的文件没有通过验证，没有安装。请去下载页看看");
  if (step === "no-install") return t(info.mac ? "未能完成更新，旧版本不受影响。请去下载页手动下载安装" : "Windows 没有让安装包运行。可以去下载页手动安装");
  if (step === "silent") return t("没查到，可能连不上 GitHub。等会儿再试，或去下载页看看");
  if (v && info.zip) return t("有新版本 {v}。请到下载页下载新的 zip，设置和统计都会保留", { v });
  if (v && info.reason === "move") return t("有新版本 {v}。先把「歇一会」拖进「应用程序」文件夹，再从那里打开就能直接更新，或去下载页下载", { v });
  if (v && info.reason === "readonly") return t("有新版本 {v}。当前账号无法改写「应用程序」里的软件，请去下载页手动下载安装", { v });
  if (v) return info.installed ? t("有新版本 {v}。更新时会重启，设置和统计都会保留", { v }) : t("有新版本 {v}。这份是自己编译的，请到下载页看看", { v });
  return t(step === "latest" ? "已经是最新版本" : "只问 GitHub 有没有新版本，不带使用数据");
}

export const updateCard = (config, checkField) => `
  <section class="desk-card" id="update-card" hidden>
    <div class="desk-head"><h3>版本与更新</h3><small id="update-version"></small></div>
    <div class="form-row">
      <div><div>检查新版本</div><div class="scene-sub" id="update-line" role="status"></div></div>
      <div class="set-resets update-buttons">
        <button type="button" class="btn-ghost" data-update="page">打开下载页</button>
        <button type="button" class="btn-ghost" data-update="check">检查</button>
        <button type="button" class="btn-primary" data-update="install">更新并重启</button>
      </div>
    </div>
    ${checkField("update_check", "自动检查新版本", config.update_check === true, "打开软件时和之后每天问一次。下载和安装都等你点")}
  </section>`;

/** Only desktop Tauri builds can look for new versions. */
export const canUpdate = () => Boolean(now.info);

/** Bring the card, if it is on the page, and the button in the title bar up to date. */
export function showUpdate() {
  const { info, step } = now;
  const busy = step === "checking" || step === "download";
  const pill = document.getElementById("btn-update");
  pill.hidden = !info?.found;
  if (info?.found) setText(pill, t("更新到 {v}", { v: info.found }));
  const card = document.getElementById("update-card");
  if (!card) return;
  card.hidden = !info; // a web preview cannot look for updates
  if (!info) return;
  setText(document.getElementById("update-version"), t("当前 {v}", { v: info.version }));
  setText(document.getElementById("update-line"), updateLine(now));
  const show = { check: !info.found, install: info.found && info.installed, page: step === "silent" || step.startsWith("no-") || (info.found && !info.installed) };
  for (const b of card.querySelectorAll("[data-update]")) {
    b.hidden = !show[b.dataset.update];
    b.disabled = busy;
  }
}

const go = (step) => (Object.assign(now, { step, percent: 0 }), showUpdate());

/** `quiet`: nobody is waiting for the answer, so a missing one is not mentioned. */
async function check(quiet = false) {
  if (now.step === "checking" || now.step === "download") return;
  const before = now.step;
  go("checking");
  const said = await tauriCall("check_update");
  if (said) now.info.found = said.found;
  go(said?.ok ? (said.found ? "" : "latest") : quiet ? before : "silent");
}

async function install() {
  go("download");
  const failed = await tauriCall("install_update"); // no answer when it works: the app is gone by then
  go(`no-${failed || "install"}`);
}

/** Was the click on one of the card's buttons? */
export function updateClick(ev) {
  const what = ev.target.closest("[data-update]")?.dataset.update;
  if (what === "check") check();
  if (what === "install") install();
  if (what === "page") tauriCall("open_link", { url: `${REPO}/releases/latest` });
  return Boolean(what);
}

/** `wanted` tells whether the user has switched the daily question on; it is looked at again every minute. */
export async function followUpdates(wanted) {
  if (!(await isTauri())) return;
  now.info = await tauriCall("update_info");
  if (!now.info) return;
  showUpdate();
  const { listen } = await import("@tauri-apps/api/event");
  listen("update-progress", (ev) => {
    now.percent = ev.payload;
    showUpdate();
  });
  let next = 0;
  setInterval(() => {
    if (!wanted() || Date.now() < next) return;
    next = Date.now() + DAY;
    check(true);
  }, 60e3);
}
