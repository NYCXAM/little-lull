import { invoke } from "@tauri-apps/api/core";

let clickCount = 0;

document.querySelectorAll("[data-btn]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    clickCount += 1;
    const action = btn.dataset.btn;
    const res = await invoke("cue_button_clicked", { action, count: clickCount }).catch((e) => ({ error: String(e) }));
    const desc = document.getElementById("cue-desc");
    if (desc) {
      desc.textContent = `已点「${action}」(#${clickCount})，当前前台：${res?.frontmost ?? "?"}`;
    }
    if (action === "ignore") {
      await invoke("hide_cue").catch(() => {});
    }
  });
});
