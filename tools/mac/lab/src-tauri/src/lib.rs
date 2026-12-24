use serde::Serialize;
use serde_json::{json, Value};
use std::fs::{self, OpenOptions};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{
    window::Color, Emitter, LogicalPosition, LogicalSize, Manager, PhysicalPosition, RunEvent,
    State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

#[cfg(target_os = "macos")]
use objc2_app_kit::{NSApplication, NSApplicationActivationPolicy, NSWorkspace};
#[cfg(target_os = "macos")]
use tauri_nspanel::{
    tauri_panel, CollectionBehavior, ManagerExt as PanelManagerExt, PanelBuilder, PanelLevel,
    StyleMask,
};

#[cfg(target_os = "macos")]
tauri_panel! {
    panel!(CuePanel {
        config: {
            can_become_key_window: false,
            is_floating_panel: true
        }
    })
}

#[derive(Clone, Serialize, Default)]
struct BridgeInfo {
    port: u16,
    token: String,
    ready: bool,
    python_path: String,
    repo_root: String,
    error: String,
}

struct AppState {
    bridge: Arc<Mutex<BridgeInfo>>,
    bridge_child: Arc<Mutex<Option<Child>>>,
    helper_child: Arc<Mutex<Option<Child>>>,
    helper_stdin: Arc<Mutex<Option<ChildStdin>>>,
    last_helper_tick: Arc<Mutex<Option<Value>>>,
    last_eye_event: Arc<Mutex<Option<Value>>>,
    last_a1_result: Arc<Mutex<Option<Value>>>,
    log_path: Option<PathBuf>,
}

fn append_log(path: &Option<PathBuf>, kind: &str, payload: &Value) {
    let Some(p) = path else { return };
    if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(p) {
        let line = json!({
            "kind": kind,
            "ts_ms": std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_millis())
                .unwrap_or(0),
            "payload": payload,
        });
        let _ = writeln!(f, "{}", line);
    }
}

#[cfg(target_os = "macos")]
fn frontmost_app_label() -> String {
    let ws = NSWorkspace::sharedWorkspace();
    let Some(app) = ws.frontmostApplication() else {
        return "none".to_string();
    };
    let name = app
        .localizedName()
        .map(|s| s.to_string())
        .unwrap_or_default();
    let bid = app
        .bundleIdentifier()
        .map(|s| s.to_string())
        .unwrap_or_default();
    if bid.is_empty() {
        name
    } else {
        format!("{name} ({bid})")
    }
}

#[cfg(not(target_os = "macos"))]
fn frontmost_app_label() -> String {
    "unsupported".to_string()
}

fn exe_dir() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(PathBuf::from))
        .unwrap_or_else(|| PathBuf::from("."))
}

fn find_eyecare_root() -> PathBuf {
    let dir = exe_dir();
    // 1. Inside .app/Contents/MacOS (matches formal app's lib.rs)
    if dir.join("eyecare").join("bridge.py").exists() {
        return dir;
    }
    // 2. Inside .app/Contents/Resources (alternate bundle layout if G3 requires Resources)
    if let Some(res) = dir.parent().map(|p| p.join("Resources")) {
        if res.join("eyecare").join("bridge.py").exists() {
            return res;
        }
    }
    if let Ok(env_root) = std::env::var("EYECARE_ROOT") {
        let p = PathBuf::from(env_root);
        if p.join("eyecare").join("bridge.py").exists() {
            return p;
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        let mut cur = Some(cwd);
        for _ in 0..8 {
            if let Some(d) = cur {
                if d.join("eyecare").join("bridge.py").exists() {
                    return d;
                }
                cur = d.parent().map(PathBuf::from);
            }
        }
    }
    let mut cur = Some(dir);
    for _ in 0..10 {
        if let Some(d) = cur {
            if d.join("eyecare").join("bridge.py").exists() {
                return d;
            }
            cur = d.parent().map(PathBuf::from);
        }
    }
    PathBuf::from(".")
}

fn find_python(root: &Path) -> PathBuf {
    let dir = exe_dir();
    // Match formal app's OWN_PYTHON = "runtime/bin/python3" in Contents/MacOS first, then Resources
    for candidate in [
        dir.join("runtime/bin/python3"),
        root.join("runtime/bin/python3"),
        dir.parent()
            .map(|p| p.join("Resources/runtime/bin/python3"))
            .unwrap_or_default(),
    ] {
        if candidate.exists() {
            return candidate;
        }
    }
    if let Ok(p) = std::env::var("EYECARE_PYTHON") {
        let pb = PathBuf::from(p);
        if pb.exists() {
            return pb;
        }
    }
    for sys_py in [
        "/Library/Frameworks/Python.framework/Versions/3.13/bin/python3.13",
        "/opt/homebrew/bin/python3.13",
        "python3.13",
        "python3",
    ] {
        let p = PathBuf::from(sys_py);
        if sys_py.starts_with('/') {
            if p.exists() {
                return p;
            }
        } else {
            return p;
        }
    }
    PathBuf::from("python3")
}

fn find_runner(root: &Path) -> PathBuf {
    let dir = exe_dir();
    for c in [
        dir.join("runner.py"),
        dir.parent()
            .map(|p| p.join("Resources/runner.py"))
            .unwrap_or_default(),
        root.join("tools/mac/runner.py"),
    ] {
        if c.exists() {
            return c;
        }
    }
    root.join("tools/mac/runner.py")
}

fn find_helper(root: &Path) -> PathBuf {
    let dir = exe_dir();
    for c in [
        dir.join("EyeCareHelper"),
        dir.parent()
            .map(|p| p.join("Helpers/EyeCareHelper"))
            .unwrap_or_default(),
        root.join("tools/mac/helper/.build/release/EyeCareHelper"),
    ] {
        if c.exists() {
            return c;
        }
    }
    dir.join("EyeCareHelper")
}

fn spawn_bridge(bridge_arc: Arc<Mutex<BridgeInfo>>, child_arc: Arc<Mutex<Option<Child>>>) {
    let root = find_eyecare_root();
    let py = find_python(&root);
    {
        let mut b = bridge_arc.lock().unwrap();
        b.python_path = py.to_string_lossy().to_string();
        b.repo_root = root.to_string_lossy().to_string();
    }

    let mut cmd = Command::new(&py);
    cmd.arg("-m")
        .arg("eyecare.bridge")
        .arg("--port")
        .arg("0")
        .arg("--demo")
        .arg("--attached")
        .env("PYTHONDONTWRITEBYTECODE", "1")
        .current_dir(&root)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    match cmd.spawn() {
        Ok(mut child) => {
            let stdout = child.stdout.take();
            let stderr = child.stderr.take();
            *child_arc.lock().unwrap() = Some(child);
            if let Some(err) = stderr {
                let b_err = bridge_arc.clone();
                std::thread::spawn(move || {
                    let mut buf = String::new();
                    let mut r = BufReader::new(err);
                    let _ = r.read_to_string(&mut buf);
                    if !buf.trim().is_empty() {
                        let mut b = b_err.lock().unwrap();
                        if !b.ready {
                            b.error = buf.trim().chars().take(300).collect();
                        }
                    }
                });
            }
            if let Some(out) = stdout {
                std::thread::spawn(move || {
                    let reader = BufReader::new(out);
                    for line in reader.lines().flatten() {
                        if let Some(rest) = line.strip_prefix("READY ") {
                            let mut parts = rest.split_whitespace();
                            if let (Some(port_s), Some(tok)) = (parts.next(), parts.next()) {
                                if let Ok(port) = port_s.parse::<u16>() {
                                    let mut b = bridge_arc.lock().unwrap();
                                    b.port = port;
                                    b.token = tok.to_string();
                                    b.ready = true;
                                    break;
                                }
                            }
                        }
                    }
                });
            }
        }
        Err(e) => {
            let mut b = bridge_arc.lock().unwrap();
            b.error = format!("spawn bridge failed ({}): {e}", py.display());
        }
    }
}

fn spawn_helper_chain(
    app_handle: tauri::AppHandle,
    helper_child: Arc<Mutex<Option<Child>>>,
    helper_stdin: Arc<Mutex<Option<ChildStdin>>>,
    last_tick: Arc<Mutex<Option<Value>>>,
    log_path: Option<PathBuf>,
) {
    let root = find_eyecare_root();
    let py = find_python(&root);
    let runner = find_runner(&root);
    let helper = find_helper(&root);

    let mut cmd = Command::new(&py);
    cmd.arg("-u")
        .arg(&runner)
        .arg("--helper")
        .arg(&helper)
        .env("PYTHONDONTWRITEBYTECODE", "1")
        .env("EYECARE_HELPER", &helper)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());

    if let Ok(mut child) = cmd.spawn() {
        let stdin = child.stdin.take();
        let stdout = child.stdout.take();
        *helper_stdin.lock().unwrap() = stdin;
        *helper_child.lock().unwrap() = Some(child);

        if let Some(out) = stdout {
            std::thread::spawn(move || {
                let reader = BufReader::new(out);
                for line in reader.lines().flatten() {
                    if let Ok(val) = serde_json::from_str::<Value>(&line) {
                        *last_tick.lock().unwrap() = Some(val.clone());
                        append_log(&log_path, "helper_tick", &val);
                        let _ = app_handle.emit("helper-tick", val);
                    }
                }
            });
        }
    }
}

fn send_helper_cmd(stdin_arc: &Arc<Mutex<Option<ChildStdin>>>, cmd: &Value) -> Result<(), String> {
    let mut guard = stdin_arc.lock().unwrap();
    let Some(stdin) = guard.as_mut() else {
        return Err("helper_not_running".to_string());
    };
    let line = serde_json::to_string(cmd).map_err(|e| e.to_string())?;
    writeln!(stdin, "{line}").map_err(|e| e.to_string())?;
    stdin.flush().map_err(|e| e.to_string())?;
    Ok(())
}

fn kill_children(
    bridge_child: &Arc<Mutex<Option<Child>>>,
    helper_stdin: &Arc<Mutex<Option<ChildStdin>>>,
    helper_child: &Arc<Mutex<Option<Child>>>,
) {
    let _ = send_helper_cmd(helper_stdin, &json!({"cmd": "quit"}));
    *helper_stdin.lock().unwrap() = None;
    if let Some(mut c) = helper_child.lock().unwrap().take() {
        let _ = c.kill();
        let _ = c.wait();
    }
    if let Some(mut c) = bridge_child.lock().unwrap().take() {
        let _ = c.kill();
        let _ = c.wait();
    }
}

fn place_bottom_right(win: &WebviewWindow, width_logical: f64, height_logical: f64) {
    if let Ok(Some(mon)) = win.primary_monitor() {
        let scale = mon.scale_factor();
        let area = mon.work_area();
        let w_phys = (width_logical * scale) as i32;
        let h_phys = (height_logical * scale) as i32;
        let x = area.position.x + area.size.width as i32 - w_phys - (16.0 * scale) as i32;
        let y = area.position.y + area.size.height as i32 - h_phys - (16.0 * scale) as i32;
        let _ = win.set_position(PhysicalPosition::new(x, y));
    }
}

fn ensure_cue_b1(app: &tauri::AppHandle) -> Result<WebviewWindow, String> {
    if let Some(w) = app.get_webview_window("cue-b1") {
        return Ok(w);
    }
    let w = WebviewWindowBuilder::new(app, "cue-b1", WebviewUrl::App("cue.html".into()))
        .title("EyeCareLab Cue B1")
        .inner_size(390.0, 160.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .visible_on_all_workspaces(true)
        .skip_taskbar(true)
        .focusable(false)
        .focused(false)
        .visible(false)
        .build()
        .map_err(|e| e.to_string())?;
    let _ = w.set_background_color(Some(Color(0, 0, 0, 0)));
    place_bottom_right(&w, 390.0, 160.0);
    Ok(w)
}

#[cfg(target_os = "macos")]
fn ensure_cue_b2(app: &tauri::AppHandle, level: PanelLevel) -> Result<(), String> {
    if app.get_webview_panel("cue-b2").is_ok() {
        return Ok(());
    }
    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    let app_clone = app.clone();
    app.run_on_main_thread(move || {
        let res = (|| -> Result<(), String> {
            let panel = PanelBuilder::<_, CuePanel>::new(&app_clone, "cue-b2")
                .url(WebviewUrl::App("cue.html".into()))
                .title("EyeCareLab Cue B2")
                .size(tauri::Size::Logical(LogicalSize::new(390.0, 160.0)))
                .resizable(false)
                .level(level)
                .floating(true)
                .hides_on_deactivate(false)
                .has_shadow(false)
                .transparent(true)
                .no_activate(true)
                .collection_behavior(
                    CollectionBehavior::new()
                        .can_join_all_spaces()
                        .full_screen_auxiliary()
                        .ignores_cycle(),
                )
                .with_window(|w| {
                    w.decorations(false)
                        .transparent(true)
                        .shadow(false)
                        .skip_taskbar(true)
                        .visible(false)
                        .focused(false)
                })
                .add_style_mask(StyleMask::empty().nonactivating_panel())
                .build()
                .map_err(|e| e.to_string())?;

            if let Some(w) = app_clone.get_webview_window("cue-b2") {
                let _ = w.set_background_color(Some(Color(0, 0, 0, 0)));
                place_bottom_right(&w, 390.0, 160.0);
            }
            panel.hide();
            Ok(())
        })();
        let _ = tx.send(res);
    })
    .map_err(|e| e.to_string())?;
    rx.recv().map_err(|e| e.to_string())?
}

fn show_cue_inner(app: &tauri::AppHandle, mode: &str, delay_ms: u64) -> Result<Value, String> {
    if delay_ms > 0 {
        std::thread::sleep(Duration::from_millis(delay_ms));
    }
    let front_before = frontmost_app_label();
    if mode == "b1" {
        let w = ensure_cue_b1(app)?;
        place_bottom_right(&w, 390.0, 160.0);
        let _ = w.show();
    } else {
        #[cfg(target_os = "macos")]
        {
            let lvl = match mode {
                "b2-floating" => PanelLevel::Floating,
                "b2-statusBar" => PanelLevel::Status,
                _ => PanelLevel::ScreenSaver,
            };
            ensure_cue_b2(app, lvl)?;
            let app_clone = app.clone();
            let (tx, rx) = std::sync::mpsc::channel::<()>();
            app.run_on_main_thread(move || {
                if let Ok(panel) = app_clone.get_webview_panel("cue-b2") {
                    panel.set_level(lvl.value());
                    if let Some(w) = app_clone.get_webview_window("cue-b2") {
                        place_bottom_right(&w, 390.0, 160.0);
                    }
                    panel.order_front_regardless();
                }
                let _ = tx.send(());
            })
            .map_err(|e| e.to_string())?;
            let _ = rx.recv();
        }
    }
    std::thread::sleep(Duration::from_millis(120));
    let front_after = frontmost_app_label();
    let res = json!({
        "mode": mode,
        "delay_ms": delay_ms,
        "front_before": front_before,
        "front_after": front_after,
        "focus_preserved": front_before == front_after,
    });
    if let Some(st) = app.try_state::<AppState>() {
        append_log(&st.log_path, "cue_shown", &res);
    }
    Ok(res)
}

fn hide_cue_inner(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("cue-b1") {
        let _ = w.hide();
    }
    #[cfg(target_os = "macos")]
    {
        let app_clone = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Ok(panel) = app_clone.get_webview_panel("cue-b2") {
                panel.hide();
            }
        });
    }
}

fn set_policy_inner(app: &tauri::AppHandle, policy: &str) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let target = if policy == "accessory" {
            NSApplicationActivationPolicy::Accessory
        } else {
            NSApplicationActivationPolicy::Regular
        };
        let (tx, rx) = std::sync::mpsc::channel::<()>();
        app.run_on_main_thread(move || {
            if let Some(mtm) = MainThreadMarker::new() {
                let ns_app = NSApplication::sharedApplication(mtm);
                let _ = ns_app.setActivationPolicy(target);
            }
            let _ = tx.send(());
        })
        .map_err(|e| e.to_string())?;
        let _ = rx.recv();
    }
    Ok(())
}

fn open_eye_window_inner(app: &tauri::AppHandle, mode: &str, url_override: Option<&str>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    if mode == "panel-tiny" {
        if app.get_webview_panel("eye-panel").is_ok() {
            let app_c = app.clone();
            let (tx, rx) = std::sync::mpsc::channel::<()>();
            let _ = app.run_on_main_thread(move || {
                if let Ok(p) = app_c.get_webview_panel("eye-panel") {
                    p.order_front_regardless();
                }
                let _ = tx.send(());
            });
            let _ = rx.recv();
            return Ok(());
        }
        let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
        let app_clone = app.clone();
        app.run_on_main_thread(move || {
            let res = (|| -> Result<(), String> {
                let panel = PanelBuilder::<_, CuePanel>::new(&app_clone, "eye-panel")
                    .url(WebviewUrl::App("eye.html".into()))
                    .title("EyeCareLab Eye Panel")
                    .size(tauri::Size::Logical(LogicalSize::new(32.0, 24.0)))
                    .position(tauri::Position::Logical(LogicalPosition::new(8.0, 44.0)))
                    .resizable(false)
                    .level(PanelLevel::ScreenSaver)
                    .floating(true)
                    .hides_on_deactivate(false)
                    .has_shadow(false)
                    .transparent(false)
                    .alpha_value(0.2)
                    .ignores_mouse_events(true)
                    .no_activate(true)
                    .collection_behavior(
                        CollectionBehavior::new()
                            .can_join_all_spaces()
                            .full_screen_auxiliary()
                            .stationary()
                            .ignores_cycle(),
                    )
                    .with_window(|w| {
                        w.decorations(false)
                            .shadow(false)
                            .skip_taskbar(true)
                            .visible(true)
                            .focused(false)
                            .background_throttling(
                                tauri::utils::config::BackgroundThrottlingPolicy::Disabled,
                            )
                    })
                    .add_style_mask(StyleMask::empty().nonactivating_panel())
                    .build()
                    .map_err(|e| e.to_string())?;
                panel.order_front_regardless();
                Ok(())
            })();
            let _ = tx.send(res);
        })
        .map_err(|e| e.to_string())?;
        return rx.recv().map_err(|e| e.to_string())?;
    }

    if let Some(w) = app.get_webview_window("eye") {
        let _ = w.destroy();
        std::thread::sleep(Duration::from_millis(120));
    }
    let visible = mode == "tiny" || mode == "visible";
    let (w, h) = match mode {
        "tiny" => (64.0, 48.0),
        "visible" => (320.0, 240.0),
        _ => (320.0, 240.0),
    };
    let web_url = if let Some(u) = url_override {
        WebviewUrl::External(u.parse().map_err(|e| format!("bad url: {e}"))?)
    } else {
        WebviewUrl::App("eye.html".into())
    };
    let mut b = WebviewWindowBuilder::new(app, "eye", web_url)
        .title("EyeCareLab Eye")
        .inner_size(w, h)
        .decorations(mode == "visible")
        .skip_taskbar(true)
        .focused(mode == "visible")
        .visible(visible)
        .always_on_top(mode == "tiny")
        .visible_on_all_workspaces(mode == "tiny")
        .background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled);
    if mode == "tiny" {
        b = b.position(12.0, 40.0);
    }
    let win = b.build().map_err(|e| e.to_string())?;
    if mode == "tiny" {
        let _ = win.set_position(LogicalPosition::new(12.0, 40.0));
    }
    if mode == "visible" {
        let _ = win.show();
        let _ = win.set_focus();
    }
    Ok(())
}

#[tauri::command]
fn get_bridge_info(state: State<AppState>) -> BridgeInfo {
    state.bridge.lock().unwrap().clone()
}

#[tauri::command]
fn helper_command(state: State<AppState>, cmd: Value) -> Result<(), String> {
    append_log(&state.log_path, "helper_cmd", &cmd);
    send_helper_cmd(&state.helper_stdin, &cmd)
}

#[tauri::command]
async fn show_cue(app: tauri::AppHandle, mode: String, delay_ms: u64) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || show_cue_inner(&app, &mode, delay_ms))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn hide_cue(app: tauri::AppHandle) {
    hide_cue_inner(&app);
}

#[tauri::command]
fn cue_button_clicked(app: tauri::AppHandle, state: State<AppState>, action: String, count: u64) -> Value {
    let front = frontmost_app_label();
    let payload = json!({
        "action": action,
        "count": count,
        "frontmost": front,
    });
    append_log(&state.log_path, "cue_clicked", &payload);
    let _ = app.emit("cue-clicked", payload.clone());
    payload
}

#[tauri::command]
fn set_activation_policy(app: tauri::AppHandle, policy: String) -> Result<(), String> {
    set_policy_inner(&app, &policy)
}

#[tauri::command]
async fn open_eye_window(app: tauri::AppHandle, mode: String) -> Result<(), String> {
    open_eye_window_inner(&app, &mode, None)
}

#[tauri::command]
async fn close_eye_window(app: tauri::AppHandle) -> Result<(), String> {
    close_eye_window_inner(&app);
    Ok(())
}

fn close_eye_window_inner(app: &tauri::AppHandle) {
    #[cfg(target_os = "macos")]
    {
        if app.get_webview_panel("eye-panel").is_ok() {
            let app_c = app.clone();
            let _ = app.run_on_main_thread(move || {
                if let Ok(p) = app_c.get_webview_panel("eye-panel") {
                    p.hide();
                }
            });
        }
    }
    if let Some(w) = app.get_webview_window("eye") {
        let _ = w.destroy();
    }
}

#[tauri::command]
fn send_eye_cmd(app: tauri::AppHandle, cmd: String) -> Result<(), String> {
    let _ = app.emit_to("eye", "eye-cmd", json!({ "cmd": cmd }));
    let _ = app.emit_to("eye-panel", "eye-cmd", json!({ "cmd": cmd }));
    Ok(())
}

#[tauri::command]
fn report_eye_event(app: tauri::AppHandle, state: State<AppState>, kind: String, payload: Value) {
    let wrapped = json!({ "kind": kind, "payload": payload });
    *state.last_eye_event.lock().unwrap() = Some(wrapped.clone());
    append_log(&state.log_path, &format!("eye_{kind}"), &payload);
    let _ = app.emit("eye-event", wrapped);
}

#[tauri::command]
fn log_probe_result(state: State<AppState>, tag: String, payload: Value) {
    if tag == "A1" {
        *state.last_a1_result.lock().unwrap() = Some(payload.clone());
    }
    append_log(&state.log_path, &format!("probe_{tag}"), &payload);
}

/// Optional local-only control server active ONLY when EYECARE_LAB_CTL_FILE is set by test harnesses.
fn maybe_start_control_server(app: tauri::AppHandle) {
    let Ok(ctl_file) = std::env::var("EYECARE_LAB_CTL_FILE") else {
        return;
    };
    if ctl_file.is_empty() {
        return;
    }
    let Ok(listener) = TcpListener::bind("127.0.0.1:0") else {
        return;
    };
    let port = listener.local_addr().map(|a| a.port()).unwrap_or(0);
    let token = format!(
        "{:x}{:x}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0)
    );
    let info = json!({ "port": port, "token": token, "pid": std::process::id() });
    let _ = fs::write(&ctl_file, info.to_string());
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&ctl_file, fs::Permissions::from_mode(0o600));
    }

    std::thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let mut stream = stream;
            let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
            let mut raw_buf = Vec::new();
            let mut chunk = [0u8; 4096];
            let mut header_end: Option<usize> = None;
            let mut content_len: usize = 0;
            loop {
                match stream.read(&mut chunk) {
                    Ok(0) => break,
                    Ok(n) => {
                        raw_buf.extend_from_slice(&chunk[..n]);
                        if header_end.is_none() {
                            if let Some(pos) = raw_buf.windows(4).position(|w| w == b"\r\n\r\n") {
                                header_end = Some(pos + 4);
                                let hdrs = String::from_utf8_lossy(&raw_buf[..pos]);
                                for l in hdrs.lines() {
                                    if let Some(v) = l.to_ascii_lowercase().strip_prefix("content-length:") {
                                        content_len = v.trim().parse().unwrap_or(0);
                                    }
                                }
                            }
                        }
                        if let Some(end) = header_end {
                            if raw_buf.len() >= end + content_len {
                                break;
                            }
                        }
                        if raw_buf.len() > 65536 {
                            break;
                        }
                    }
                    Err(_) => break,
                }
            }
            if raw_buf.is_empty() {
                continue;
            }
            let req = String::from_utf8_lossy(&raw_buf);
            let authorized = req
                .lines()
                .any(|l| l.to_ascii_lowercase().starts_with("x-lab-token:") && l.contains(&token));
            if !authorized {
                let _ = stream.write_all(b"HTTP/1.1 401 Unauthorized\r\nContent-Length: 2\r\n\r\n{}");
                continue;
            }
            let body_str = header_end
                .and_then(|end| std::str::from_utf8(&raw_buf[end..]).ok())
                .unwrap_or("{}");
            let body: Value = serde_json::from_str(body_str).unwrap_or_else(|_| json!({}));
            let op = body.get("op").and_then(|v| v.as_str()).unwrap_or("status");

            let st = app.state::<AppState>();
            let resp: Value = match op {
                "status" => json!({
                    "pid": std::process::id(),
                    "frontmost": frontmost_app_label(),
                    "bridge": st.bridge.lock().unwrap().clone(),
                    "a1": st.last_a1_result.lock().unwrap().clone(),
                    "eye": st.last_eye_event.lock().unwrap().clone(),
                    "helper": st.last_helper_tick.lock().unwrap().clone(),
                }),
                "helper" => {
                    let cmd = body.get("cmd").cloned().unwrap_or_else(|| json!({}));
                    match send_helper_cmd(&st.helper_stdin, &cmd) {
                        Ok(()) => json!({"ok": true}),
                        Err(e) => json!({"ok": false, "error": e}),
                    }
                }
                "show_cue" => {
                    let mode = body.get("mode").and_then(|v| v.as_str()).unwrap_or("b2-screenSaver");
                    let delay = body.get("delay_ms").and_then(|v| v.as_u64()).unwrap_or(0);
                    match show_cue_inner(&app, mode, delay) {
                        Ok(v) => v,
                        Err(e) => json!({"ok": false, "error": e}),
                    }
                }
                "hide_cue" => {
                    hide_cue_inner(&app);
                    json!({"ok": true})
                }
                "set_policy" => {
                    let policy = body.get("policy").and_then(|v| v.as_str()).unwrap_or("regular");
                    match set_policy_inner(&app, policy) {
                        Ok(()) => json!({"ok": true}),
                        Err(e) => json!({"ok": false, "error": e}),
                    }
                }
                "open_eye" => {
                    let mode = body.get("mode").and_then(|v| v.as_str()).unwrap_or("hidden");
                    let url_ov = body.get("url").and_then(|v| v.as_str());
                    match open_eye_window_inner(&app, mode, url_ov) {
                        Ok(()) => json!({"ok": true}),
                        Err(e) => json!({"ok": false, "error": e}),
                    }
                }
                "eye_cmd" => {
                    let cmd = body.get("cmd").and_then(|v| v.as_str()).unwrap_or("probe_env");
                    let _ = app.emit_to("eye", "eye-cmd", json!({ "cmd": cmd }));
                    let _ = app.emit_to("eye-panel", "eye-cmd", json!({ "cmd": cmd }));
                    json!({"ok": true})
                }
                "close_eye" => {
                    close_eye_window_inner(&app);
                    json!({"ok": true})
                }
                "quit" => {
                    let app_q = app.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_millis(80));
                        let st_q = app_q.state::<AppState>();
                        kill_children(&st_q.bridge_child, &st_q.helper_stdin, &st_q.helper_child);
                        let app_m = app_q.clone();
                        let _ = app_q.run_on_main_thread(move || {
                            app_m.exit(0);
                        });
                    });
                    json!({"ok": true})
                }
                _ => json!({"ok": false, "error": "unknown_op"}),
            };

            let raw = resp.to_string();
            let http = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                raw.len(),
                raw
            );
            let _ = stream.write_all(http.as_bytes());
        }
    });
}

pub fn run() {
    let bridge = Arc::new(Mutex::new(BridgeInfo::default()));
    let bridge_child: Arc<Mutex<Option<Child>>> = Arc::new(Mutex::new(None));
    let helper_child: Arc<Mutex<Option<Child>>> = Arc::new(Mutex::new(None));
    let helper_stdin: Arc<Mutex<Option<ChildStdin>>> = Arc::new(Mutex::new(None));
    let last_helper_tick: Arc<Mutex<Option<Value>>> = Arc::new(Mutex::new(None));
    let last_eye_event: Arc<Mutex<Option<Value>>> = Arc::new(Mutex::new(None));
    let last_a1_result: Arc<Mutex<Option<Value>>> = Arc::new(Mutex::new(None));
    let log_path = std::env::var("EYECARE_LAB_LOG")
        .ok()
        .filter(|s| !s.is_empty())
        .map(PathBuf::from);

    let b_setup = bridge.clone();
    let bc_setup = bridge_child.clone();
    let hc_setup = helper_child.clone();
    let hs_setup = helper_stdin.clone();
    let lt_setup = last_helper_tick.clone();
    let lp_setup = log_path.clone();

    let bc_exit = bridge_child.clone();
    let hc_exit = helper_child.clone();
    let hs_exit = helper_stdin.clone();

    let mut builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    {
        builder = builder.plugin(tauri_nspanel::init());
    }

    let app = builder
        .manage(AppState {
            bridge,
            bridge_child,
            helper_child,
            helper_stdin,
            last_helper_tick,
            last_eye_event,
            last_a1_result,
            log_path,
        })
        .invoke_handler(tauri::generate_handler![
            get_bridge_info,
            helper_command,
            show_cue,
            hide_cue,
            cue_button_clicked,
            set_activation_policy,
            open_eye_window,
            close_eye_window,
            send_eye_cmd,
            report_eye_event,
            log_probe_result,
        ])
        .setup(move |app| {
            spawn_bridge(b_setup, bc_setup);
            spawn_helper_chain(
                app.handle().clone(),
                hc_setup,
                hs_setup,
                lt_setup,
                lp_setup,
            );
            maybe_start_control_server(app.handle().clone());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building EyeCareLab");

    app.run(move |_handle, event| {
        if let RunEvent::Exit = event {
            kill_children(&bc_exit, &hs_exit, &hc_exit);
        }
    });
}
