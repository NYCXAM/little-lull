import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

const $ = (id) => document.getElementById(id);
const logEl = $("log");
const logLines = [];

function log(msg) {
  const ts = new Date().toTimeString().slice(0, 8);
  logLines.push(`[${ts}] ${msg}`);
  if (logLines.length > 200) logLines.shift();
  logEl.textContent = logLines.join("\n");
  logEl.scrollTop = logEl.scrollHeight;
}

function setBadge(id, text, cls = "") {
  const el = $(id);
  el.textContent = text;
  el.className = "badge" + (cls ? " " + cls : "");
}

async function testA1() {
  const info = await invoke("get_bridge_info");
  if (!info.ready || !info.port) {
    $("a1-res").textContent = `后台未就绪 (${info.error || "starting"})`;
    return;
  }
  const url = `http://127.0.0.1:${info.port}/api/state`;
  const t0 = performance.now();
  try {
    const res = await fetch(url, {
      headers: { "X-EyeCare-Token": info.token },
    });
    const ms = (performance.now() - t0).toFixed(1);
    const data = await res.json();
    const ok = res.ok && Boolean(data?.live);
    const summary = `HTTP ${res.status} (${ms}ms) origin=${window.location.origin} demo=${data?.demo}`;
    $("a1-res").textContent = summary;
    log(`A1 ${ok ? "PASS" : "FAIL"}: ${summary}`);
    await invoke("log_probe_result", {
      tag: "A1",
      payload: { ok, status: res.status, ms: Number(ms), origin: window.location.origin, url, demo: data?.demo },
    });
  } catch (e) {
    const err = `${e?.name || "Error"}: ${e?.message || String(e)}`;
    $("a1-res").textContent = `FAILED: ${err} (origin=${window.location.origin})`;
    log(`A1 FAIL: ${err}`);
    await invoke("log_probe_result", {
      tag: "A1",
      payload: { ok: false, error: err, origin: window.location.origin, url },
    });
  }
}

async function sendHelper(cmdObj) {
  await invoke("helper_command", { cmd: cmdObj });
}

function updateHelperTick(t) {
  setBadge("ef-status", `PID ${t.pid} · dt=${t.dt_ms}ms · ${t.rss_mb}MB`, "ok");

  // E: input
  const inp = t.input || {};
  $("e-keys").textContent = String(inp.releases ?? "-");
  $("e-clicks").textContent = String(inp.clicks ?? "-");
  $("e-scroll").textContent = `${inp.scroll ?? "-"} / ${inp.scroll_events ?? "-"}`;
  $("e-totals").textContent =
    `releases=${inp.total_releases} clicks=${inp.total_clicks} rights=${inp.total_rights} scroll_ev=${inp.total_scroll_events} (raw keyUp combined=${inp.combined_key_up_raw} hid=${inp.hid_key_up_raw})`;
  $("e-motion").textContent =
    `moving=${inp.moving}/20 drag=${inp.drag}/20 turns=${inp.turns} locChanges=${inp.mouse_location_changes} move_keys=${inp.move_keys} skills=${inp.skills} cursor=${inp.cursor}`;
  $("e-extra").textContent =
    `last_scroll_burst=${inp.last_scroll_burst_ms}ms (${inp.last_scroll_burst_events} ev) | InputMonitoring=${inp.preflight_listen_access} | pads=${inp.controllers_count}`;

  // F: window & session
  const w = t.window || {};
  $("f-app").textContent = w.front_app_name || w.front_bundle_id || "-";
  const wb = w.window_bounds ? `(${Math.round(w.window_bounds.x)},${Math.round(w.window_bounds.y)} ${Math.round(w.window_bounds.w)}×${Math.round(w.window_bounds.h)})` : "none";
  $("f-win").textContent =
    `mode=${w.window_mode} bounds=${wb} notch=${w.safe_area_top}pt menubar=${w.menubar_window_present} screens=${w.screen_count} acts=${w.activate_count}`;
  $("f-sess").textContent =
    `onConsole=${w.session_on_console} locked(undoc)=${w.session_screen_locked_undoc} distLock=${w.dist_screen_locked_undoc} saver=${w.dist_screensaver_active_undoc} lid=${w.clamshell_closed} appNapPrevent=${t.app_nap_prevented}`;

  // C: capture
  const c = t.capture || {};
  setBadge("c-status", `${c.status} (${c.mode})`, c.status === "ok" ? "ok" : c.status === "denied" || c.status === "error" ? "err" : "");
  $("c-luma").textContent = c.mean_luma != null ? c.mean_luma.toFixed(4) : "-";
  $("c-percentiles").textContent =
    c.patch_p50 != null ? `${c.patch_p10.toFixed(3)} / ${c.patch_p50.toFixed(3)} / ${c.patch_p90.toFixed(3)} (n=${c.patches_count}, frames=${c.frame_count})` : "-";
  $("c-meta").textContent =
    c.frame_width ? `${c.frame_width}×${c.frame_height} | cap=${c.capture_ms}ms calc=${c.compute_ms}ms total=${c.total_ms}ms` : "-";
  $("c-err").textContent =
    `preflight=${c.preflight_access} excluded=[${(c.excluded_apps_matched || []).join(",")}] ${c.error || ""}`;

  // D: dimmer
  const d = t.dimmer || {};
  const dimText =
    d.gamma_level < 0.999 ? `Gamma ${Math.round(d.gamma_level * 100)}%`
    : d.overlay_alpha > 0.001 ? `Overlay ${Math.round((1 - d.overlay_alpha) * 100)}%`
    : "正常 100%";
  setBadge("d-status", dimText, d.gamma_level < 0.999 || d.overlay_alpha > 0.001 ? "warn" : "ok");
  $("d-gamma").textContent = `level=${d.gamma_level} err=${d.gamma_cg_error} readback_r_max=${d.gamma_readback_r_max}`;
  $("d-overlay").textContent = `alpha=${d.overlay_alpha} level=${d.overlay_level} winIDs=[${(d.overlay_window_ids || []).join(",")}]`;
}

function wireUI() {
  // B: Cue cards
  async function triggerCue(delayMs) {
    const sel = $("b-mode").value;
    setBadge("b-status", delayMs ? `${delayMs / 1000}s 后弹出...` : "弹出中...", "warn");
    const res = await invoke("show_cue", { mode: sel, delayMs });
    setBadge("b-status", `已弹出 (${sel})`, "ok");
    $("b-front").textContent = `前: ${res.front_before} → 后: ${res.front_after}`;
    log(`Cue (${sel}, delay=${delayMs}ms): before=${res.front_before} after=${res.front_after}`);
  }
  $("btn-cue-5s").onclick = () => triggerCue(5000);
  $("btn-cue-now").onclick = () => triggerCue(0);
  $("btn-cue-hide").onclick = async () => {
    await invoke("hide_cue");
    setBadge("b-status", "已隐藏");
  };
  $("btn-policy-acc").onclick = async () => {
    await invoke("set_activation_policy", { policy: "accessory" });
    log("ActivationPolicy -> Accessory");
  };
  $("btn-policy-reg").onclick = async () => {
    await invoke("set_activation_policy", { policy: "regular" });
    log("ActivationPolicy -> Regular");
  };

  // C: Capture
  $("btn-cap-start").onclick = () => {
    const mode = $("c-mode").value;
    const raw = $("c-exclude").value.trim();
    const bundle_ids = raw ? raw.split(",").map((s) => s.trim()).filter(Boolean) : [];
    const exclude_self = $("c-exclude-self").checked;
    sendHelper({ cmd: "capture_start", mode, bundle_ids, exclude_self });
    log(`Capture start mode=${mode} exclude=${JSON.stringify(bundle_ids)} exclude_self=${exclude_self}`);
  };
  $("btn-cap-stop").onclick = () => {
    sendHelper({ cmd: "capture_stop" });
    log("Capture stop");
  };
  $("btn-cap-excl").onclick = () => {
    const raw = $("c-exclude").value.trim();
    const bundle_ids = raw ? raw.split(",").map((s) => s.trim()).filter(Boolean) : [];
    const exclude_self = $("c-exclude-self").checked;
    sendHelper({ cmd: "capture_set_exclude", bundle_ids, exclude_self });
    log(`Capture exclusions updated: ${JSON.stringify(bundle_ids)} exclude_self=${exclude_self}`);
  };

  // D: Dimmer
  function applyDim(brightness) {
    const mode = $("d-mode").value;
    if (mode === "gamma") {
      sendHelper({ cmd: "dim_overlay", alpha: 0.0 });
      sendHelper({ cmd: "dim_gamma", level: brightness });
    } else {
      sendHelper({ cmd: "dim_gamma", level: 1.0 });
      sendHelper({ cmd: "dim_overlay", alpha: +(1.0 - brightness).toFixed(2), level_name: "screenSaver" });
    }
    log(`Dimmer (${mode}) -> ${Math.round(brightness * 100)}%`);
  }
  $("btn-dim-85").onclick = () => applyDim(0.85);
  $("btn-dim-70").onclick = () => applyDim(0.70);
  $("btn-dim-restore").onclick = () => {
    sendHelper({ cmd: "dim_restore" });
    log("Dimmer restored to 100%");
  };

  // A: Bridge & Camera
  $("btn-a1-test").onclick = () => testA1();
  $("btn-a2-probe").onclick = async () => {
    const winMode = $("a-win-mode").value;
    await invoke("open_eye_window", { mode: winMode });
    await invoke("send_eye_cmd", { cmd: "probe_env" });
    log(`Opened eye window (${winMode}) and requested A2 env probe (camera NOT started)`);
  };
  $("btn-cam-start").onclick = async () => {
    const winMode = $("a-win-mode").value;
    await invoke("open_eye_window", { mode: winMode });
    setTimeout(() => invoke("send_eye_cmd", { cmd: "start_camera" }), 400);
    setBadge("a-status", `启动中 (${winMode})`, "warn");
    log(`Camera start requested (${winMode})`);
  };
  $("btn-cam-stop").onclick = async () => {
    await invoke("send_eye_cmd", { cmd: "stop_camera" });
    await invoke("close_eye_window");
    setBadge("a-status", "已关闭");
    $("a3-fps").textContent = "-";
    log("Camera stopped & eye window closed");
  };

  // E & F
  $("btn-e-reset").onclick = () => {
    sendHelper({ cmd: "reset_input_totals" });
    log("Input cumulative totals reset");
  };
  $("btn-nap-on").onclick = () => {
    sendHelper({ cmd: "app_nap", prevent: true });
    log("App Nap prevention ON (ProcessInfo.beginActivity)");
  };
  $("btn-nap-off").onclick = () => {
    sendHelper({ cmd: "app_nap", prevent: false });
    log("App Nap prevention OFF");
  };
  $("btn-clear-log").onclick = () => {
    logLines.length = 0;
    logEl.textContent = "";
  };
}

async function boot() {
  wireUI();

  await listen("helper-tick", (ev) => updateHelperTick(ev.payload));
  await listen("cue-clicked", (ev) => {
    const p = ev.payload;
    $("b-clicks").textContent = `${p.count} (${p.action})`;
    $("b-click-front").textContent = p.frontmost;
    log(`Cue clicked: action=${p.action} count=${p.count} frontmost=${p.frontmost}`);
  });
  await listen("eye-event", (ev) => {
    const { kind, payload } = ev.payload;
    if (kind === "csp_violation") {
      log(`A3 CSP BLOCKED: ${payload.blockedURI} (${payload.effectiveDirective})`);
    } else if (kind === "eye_status") {
      const env = payload.env || {};
      $("a2-res").textContent =
        `origin=${env.origin} isSecureContext=${env.isSecureContext} mediaDevices=${env.hasMediaDevices} getUserMedia=${env.hasGetUserMedia} TrackProc=${env.hasMediaStreamTrackProcessor} vis=${env.visibilityState}`;
      setBadge("a-status", payload.state, payload.state === "running" ? "ok" : payload.state === "error" ? "err" : "");
      if (payload.capabilities) {
        const c = payload.capabilities;
        $("a4-caps").textContent =
          `exposureMode=${JSON.stringify(c.exposureMode)} exposureTime=${JSON.stringify(c.exposureTime)} keys=[${Object.keys(c).join(",")}]`;
      }
      if (payload.error) {
        $("a3-detail").textContent = payload.error;
        log(`A3 ERROR: ${payload.error}`);
      }
    } else if (kind === "eye_tick") {
      $("a3-fps").textContent = `${payload.fps} fps`;
      $("a3-detail").textContent =
        `faces=${payload.faces}/${payload.fps} elapsed=${payload.elapsed_s}s cspBlocked=${payload.csp_count} [${(payload.csp_uris || []).join(",")}] vis=${payload.visibility}`;
      if (payload.minute_avg_fps != null) {
        log(`A3 Minute ${payload.minute_index}: avg ${payload.minute_avg_fps} fps, cspBlocked=${payload.csp_count}`);
      }
    }
  });

  // Poll until bridge is ready, then auto-run A1 once
  const deadline = Date.now() + 8000;
  let info = await invoke("get_bridge_info");
  while (!info.ready && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 200));
    info = await invoke("get_bridge_info");
  }
  $("env-line").textContent = `origin=${window.location.origin} | bridge=${info.ready ? `127.0.0.1:${info.port}` : "not ready"} | python=${info.python_path || "?"}`;
  if (info.ready) await testA1();
}

boot();
