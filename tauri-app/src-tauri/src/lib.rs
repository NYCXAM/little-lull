use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    window::Color,
    Emitter, LogicalPosition, Manager, PhysicalPosition, PhysicalSize, RunEvent, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
#[cfg(not(target_os = "macos"))]
use tauri::tray::{MouseButton, MouseButtonState, TrayIconEvent};
#[cfg(target_os = "macos")]
use tauri::menu::{PredefinedMenuItem, Submenu};

#[cfg(target_os = "macos")]
use objc2::runtime::AnyClass;
#[cfg(target_os = "macos")]
use objc2_app_kit::{NSApplication, NSRunningApplication, NSWindowCollectionBehavior};
#[cfg(target_os = "macos")]
use objc2_foundation::{NSAppleEventManager, NSError, NSString};
#[cfg(target_os = "macos")]
use tauri_nspanel::{
    tauri_panel, CollectionBehavior, ManagerExt as PanelManagerExt, PanelLevel, StyleMask,
    WebviewWindowExt as PanelWindowExt,
};

#[cfg(target_os = "macos")]
#[link(name = "ServiceManagement", kind = "framework")]
extern "C" {}

#[cfg(target_os = "macos")]
tauri_panel! {
    panel!(CuePanel {
        config: {
            can_become_key_window: false,
            is_floating_panel: true
        }
    })
}

#[derive(Clone, Serialize)]
struct StartupStatus {
    status: String,
    raw: isize,
    error: String,
    launched_at_login: bool,
    method_ae: bool,
    method_login_window: bool,
}

#[cfg(target_os = "macos")]
fn sm_status_name(raw: isize) -> &'static str {
    match raw {
        0 => "notRegistered",
        1 => "enabled",
        2 => "requiresApproval",
        3 => "notFound",
        _ => "unknown",
    }
}

#[cfg(target_os = "macos")]
fn sm_main_app_status() -> (String, isize) {
    unsafe {
        let Some(cls) = AnyClass::get(c"SMAppService") else {
            return ("unavailable".to_string(), -1);
        };
        let svc: *mut AnyObject = msg_send![cls, mainAppService];
        if svc.is_null() {
            return ("unavailable".to_string(), -1);
        }
        let raw: isize = msg_send![svc, status];
        (sm_status_name(raw).to_string(), raw)
    }
}

#[cfg(target_os = "macos")]
fn sm_set_main_app(enabled: bool) -> (String, isize, String) {
    unsafe {
        let Some(cls) = AnyClass::get(c"SMAppService") else {
            return ("unavailable".to_string(), -1, "SMAppService unavailable".to_string());
        };
        let svc: *mut AnyObject = msg_send![cls, mainAppService];
        if svc.is_null() {
            return ("unavailable".to_string(), -1, "SMAppService mainAppService null".to_string());
        }
        let mut err: *mut NSError = std::ptr::null_mut();
        let ok: bool = if enabled {
            msg_send![svc, registerAndReturnError: &mut err]
        } else {
            msg_send![svc, unregisterAndReturnError: &mut err]
        };
        let raw: isize = msg_send![svc, status];
        let status = sm_status_name(raw).to_string();
        let err_msg = if !ok && !err.is_null() {
            let desc = (*err).localizedDescription();
            desc.to_string()
        } else {
            String::new()
        };
        (status, raw, err_msg)
    }
}

#[cfg(target_os = "macos")]
fn sm_open_login_items() {
    unsafe {
        if let Some(cls) = AnyClass::get(c"SMAppService") {
            let _: () = msg_send![cls, openSystemSettingsLoginItems];
        }
    }
}

/// Method 1: Apple Event kAEOpenApplication ('oapp') carrying keyAEPropData ('prdt') == keyAELaunchedAsLogInItem ('lgit').
#[cfg(target_os = "macos")]
fn detect_login_launch_ae() -> bool {
    const K_AE_OPEN_APPLICATION: u32 = 0x6f61_7070; // 'oapp'
    const KEY_AE_PROP_DATA: u32 = 0x7072_6474; // 'prdt'
    const KEY_AE_LAUNCHED_AS_LOGIN_ITEM: u32 = 0x6c67_6974; // 'lgit'
    unsafe {
        let mgr = NSAppleEventManager::sharedAppleEventManager();
        let Some(ev) = mgr.currentAppleEvent() else {
            return false;
        };
        let event_id: u32 = msg_send![&*ev, eventID];
        if event_id != K_AE_OPEN_APPLICATION {
            return false;
        }
        let prop: *mut AnyObject = msg_send![&*ev, paramDescriptorForKeyword: KEY_AE_PROP_DATA];
        if prop.is_null() {
            return false;
        }
        let code: u32 = msg_send![prop, enumCodeValue];
        code == KEY_AE_LAUNCHED_AS_LOGIN_ITEM
    }
}

/// Method 2: Check whether macOS launched this app shortly after the console user logged in,
/// without activating it, while SMAppService.mainApp is enabled.
#[cfg(target_os = "macos")]
fn detect_login_launch_session_window() -> bool {
    let (status, _) = sm_main_app_status();
    if status != "enabled" {
        return false;
    }
    let active = NSRunningApplication::currentApplication().isActive();
    if active {
        return false;
    }
    // Check console login timestamp via `who -u` / `stat /dev/console`? Even cleaner: POSIX utmpx (`stat` on console or `utmp` via libc).
    // Checking /dev/console mtime/ctime isn't reliable across wake; use `stat` of Finder or loginwindow via ProcessInfo uptime vs boot.
    // Querying `getutxent` would require libc crate; instead read `stat` on the current user's LaunchServices login record or
    // check `NSProcessInfo.processInfo.systemUptime < 90.0` (recently booted) as Method 2 baseline.
    let uptime_s: f64 = unsafe {
        if let Some(cls) = AnyClass::get(c"NSProcessInfo") {
            let info: *mut AnyObject = msg_send![cls, processInfo];
            if !info.is_null() {
                msg_send![info, systemUptime]
            } else {
                9999.0
            }
        } else {
            9999.0
        }
    };
    uptime_s < 90.0
}

#[cfg(target_os = "macos")]
fn configure_mac_widget(win: &WebviewWindow) {
    if let Ok(ptr) = win.ns_window() {
        unsafe {
            let ns_win = &*(ptr as *const NSWindow);
            // Appear on all regular Desktop Spaces, intentionally WITHOUT FullScreenAuxiliary
            // so the desktop widget never covers fullscreen apps.
            ns_win.setCollectionBehavior(NSWindowCollectionBehavior::CanJoinAllSpaces);
            ns_win.setHidesOnDeactivate(false);
            ns_win.setHasShadow(false);
        }
    }
}

#[cfg(target_os = "macos")]
fn activate_mac_app() {
    if let Some(mtm) = MainThreadMarker::new() {
        let ns_app = NSApplication::sharedApplication(mtm);
        #[allow(deprecated)]
        ns_app.activateIgnoringOtherApps(true);
    }
}

/// Disable macOS App Nap so hidden-window reminders stay on schedule, while still allowing
/// idle system and display sleep (`NSActivityUserInitiatedAllowingIdleSystemSleep`).
#[cfg(target_os = "macos")]
fn begin_mac_activity() {
    const NS_ACTIVITY_USER_INITIATED_ALLOWING_IDLE_SYSTEM_SLEEP: u64 = 0x00EF_FFFF;
    unsafe {
        if let Some(cls) = AnyClass::get(c"NSProcessInfo") {
            let info: *mut AnyObject = msg_send![cls, processInfo];
            if !info.is_null() {
                let reason = NSString::from_str("Eye care timer and reminder delivery");
                let token: *mut AnyObject = msg_send![
                    info,
                    beginActivityWithOptions: NS_ACTIVITY_USER_INITIATED_ALLOWING_IDLE_SYSTEM_SLEEP,
                    reason: &*reason
                ];
                if !token.is_null() {
                    // Intentionally retain for the lifetime of the app process.
                    let _: *mut AnyObject = msg_send![token, retain];
                }
            }
        }
    }
}

#[derive(Clone, Serialize)]
struct BridgeInfo {
    port: u16,
    token: String,
    ready: bool,
}

struct AppState {
    bridge: Arc<Mutex<BridgeInfo>>,
    child: Arc<Mutex<Option<Child>>>,
    widget_home: Mutex<Option<WidgetHome>>,
    #[cfg(target_os = "macos")]
    login_detect: Arc<Mutex<(bool, bool)>>,
}

/// Where the user left the widget: its centre line and top edge, plus the corner we last set.
#[derive(Clone, Copy)]
struct WidgetHome {
    centre: i32,
    top: i32,
    placed: PhysicalPosition<i32>,
}

/// The part of the widget's place that survives a restart.
#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
struct SavedPlace {
    centre: i32,
    top: i32,
}

fn place_file() -> Option<PathBuf> {
    #[cfg(target_os = "macos")]
    {
        if let Some(custom) = std::env::var_os("EYECARE_DATA") {
            if !custom.is_empty() {
                return Some(PathBuf::from(custom).join("widget-place.json"));
            }
        }
        let home = std::env::var_os("HOME")?;
        return Some(
            PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("AdaptiveEyeCare")
                .join("widget-place.json"),
        );
    }
    #[cfg(not(target_os = "macos"))]
    {
        let base = std::env::var_os("LOCALAPPDATA")?;
        Some(PathBuf::from(base).join("AdaptiveEyeCare").join("widget-place.json"))
    }
}

fn load_place() -> Option<SavedPlace> {
    serde_json::from_str(&std::fs::read_to_string(place_file()?).ok()?).ok()
}

/// Write the widget's place when it has changed. Called every few seconds and before quitting.
fn save_place(app: &tauri::AppHandle, last: &mut Option<SavedPlace>) {
    let Some(win) = app.get_webview_window("widget") else { return };
    if !win.is_visible().unwrap_or(false) {
        return;
    }
    let (Ok(pos), Ok(size)) = (win.outer_position(), win.outer_size()) else { return };
    let home = *app.state::<AppState>().widget_home.lock().unwrap();
    let place = match home {
        Some(at) if at.placed == pos => SavedPlace { centre: at.centre, top: at.top },
        _ => SavedPlace { centre: pos.x + size.width as i32 / 2, top: pos.y },
    };
    if *last == Some(place) {
        return;
    }
    if let (Some(file), Ok(text)) = (place_file(), serde_json::to_string(&place)) {
        if let Some(dir) = file.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        if std::fs::write(file, text).is_ok() {
            *last = Some(place);
        }
    }
}

/// The Python that the installer puts next to the program, seen from the folder that holds `eyecare`.
#[cfg(target_os = "windows")]
const OWN_PYTHON: &str = "runtime/python.exe";
#[cfg(not(target_os = "windows"))]
const OWN_PYTHON: &str = "runtime/bin/python3";

fn find_repo_root() -> PathBuf {
    #[cfg(target_os = "macos")]
    {
        // Inside .app bundle: Python runtime and eyecare/ live in Contents/Resources/
        // so codesign --verify --deep --strict passes with hardened runtime.
        if let Some(resources) = std::env::current_exe()
            .ok()
            .and_then(|exe| exe.parent().and_then(|p| p.parent()).map(|c| c.join("Resources")))
        {
            if resources.join(OWN_PYTHON).exists() || resources.join("eyecare").join("bridge.py").exists() {
                return resources;
            }
        }
    }
    // Installed: everything lies next to the program, whatever folder it was started from.
    if let Some(dir) = std::env::current_exe().ok().and_then(|exe| exe.parent().map(PathBuf::from)) {
        if dir.join(OWN_PYTHON).exists() {
            return dir;
        }
    }
    if let Ok(env_root) = std::env::var("EYECARE_ROOT") {
        let p = PathBuf::from(env_root);
        if p.join("eyecare").join("bridge.py").exists() {
            return p;
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        for candidate in [
            cwd.clone(),
            cwd.parent().map(PathBuf::from).unwrap_or_default(),
            cwd.parent()
                .and_then(|p| p.parent())
                .map(PathBuf::from)
                .unwrap_or_default(),
        ] {
            if candidate.join("eyecare").join("bridge.py").exists() {
                return candidate;
            }
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        let mut cur = exe.parent().map(PathBuf::from);
        #[cfg(target_os = "macos")]
        let depth = 10;
        #[cfg(not(target_os = "macos"))]
        let depth = 6;
        for _ in 0..depth {
            if let Some(dir) = cur {
                if dir.join("eyecare").join("bridge.py").exists() {
                    return dir;
                }
                cur = dir.parent().map(PathBuf::from);
            }
        }
    }
    PathBuf::from(".")
}

#[cfg(target_os = "macos")]
fn find_mac_helper(root: &PathBuf) -> Option<PathBuf> {
    if let Some(dir) = std::env::current_exe().ok().and_then(|exe| exe.parent().map(PathBuf::from)) {
        let bundled = dir.join("EyeCareHelper");
        if bundled.exists() {
            return Some(bundled);
        }
    }
    for mode in ["release", "debug"] {
        let dev = root.join("native").join("mac").join(".build").join(mode).join("EyeCareHelper");
        if dev.exists() {
            return Some(dev);
        }
    }
    None
}

fn find_python(root: &PathBuf) -> PathBuf {
    let own = root.join(OWN_PYTHON);
    if own.exists() {
        return own;
    }
    #[cfg(target_os = "macos")]
    {
        if let Some(res_py) = std::env::current_exe()
            .ok()
            .and_then(|exe| exe.parent().and_then(|p| p.parent()).map(|c| c.join("Resources").join(OWN_PYTHON)))
        {
            if res_py.exists() {
                return res_py;
            }
        }
    }
    #[cfg(target_os = "windows")]
    let venv = root.join(".venv").join("Scripts").join("python.exe");
    #[cfg(not(target_os = "windows"))]
    let venv = root.join(".venv").join("bin").join("python");
    if venv.exists() {
        return venv;
    }
    #[cfg(target_os = "windows")]
    return PathBuf::from("python");
    #[cfg(target_os = "macos")]
    {
        for candidate in [
            "/Library/Frameworks/Python.framework/Versions/3.13/bin/python3.13",
            "/opt/homebrew/bin/python3.13",
        ] {
            let p = PathBuf::from(candidate);
            if p.exists() {
                return p;
            }
        }
        return PathBuf::from("python3");
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    return PathBuf::from("python3");
}

fn spawn_bridge(bridge_arc: Arc<Mutex<BridgeInfo>>, child_arc: Arc<Mutex<Option<Child>>>) {
    let root = find_repo_root();
    let py = find_python(&root);
    let mut cmd = Command::new(&py);
    cmd.arg("-m")
        .arg("eyecare.bridge")
        .arg("--port")
        .arg("0")
        .arg("--attached")
        .env("EYECARE_EXE", std::env::current_exe().unwrap_or_default())
        .current_dir(&root)
        .stdin(Stdio::piped()) // stays open as long as this process lives; the bridge ends with it
        .stdout(Stdio::piped())
        .stderr(Stdio::null());

    #[cfg(target_os = "macos")]
    {
        cmd.env("PYTHONDONTWRITEBYTECODE", "1");
        let (startup_status, _) = sm_main_app_status();
        cmd.env("EYECARE_STARTUP_STATUS", startup_status);
        if let Some(helper) = find_mac_helper(&root) {
            cmd.env("EYECARE_HELPER", helper);
        }
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }

    if let Ok(mut child) = cmd.spawn() {
        let stdout = child.stdout.take();
        *child_arc.lock().unwrap() = Some(child);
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
}

/// The tray's entries, kept so that their text can follow the chosen language.
struct TrayMenu(Vec<MenuItem<tauri::Wry>>);

/// Window titles by label, and the tray's entries from top to bottom, in the interface's language.
#[tauri::command]
fn set_words(app: tauri::AppHandle, items: State<TrayMenu>, titles: HashMap<String, String>, menu: Vec<String>) {
    for (label, title) in &titles {
        if let Some(w) = app.get_webview_window(label) {
            let _ = w.set_title(title);
        }
    }
    for (item, text) in items.0.iter().zip(&menu) {
        let _ = item.set_text(text);
    }
    if let (Some(tray), Some(name)) = (app.tray_by_id("main"), titles.get("main")) {
        let _ = tray.set_tooltip(Some(name));
    }
}

#[tauri::command]
fn get_bridge(state: State<AppState>) -> BridgeInfo {
    state.bridge.lock().unwrap().clone()
}

#[tauri::command]
fn open_main(app: tauri::AppHandle) {
    #[cfg(target_os = "macos")]
    {
        let app_clone = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(win) = app_clone.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
                activate_mac_app();
            }
        });
        return;
    }
    #[cfg(not(target_os = "macos"))]
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[tauri::command]
fn get_startup_status(state: State<AppState>) -> StartupStatus {
    #[cfg(target_os = "macos")]
    {
        let (status, raw) = sm_main_app_status();
        let (method_ae, method_login_window) = *state.login_detect.lock().unwrap();
        return StartupStatus {
            status,
            raw,
            error: String::new(),
            launched_at_login: method_ae || method_login_window,
            method_ae,
            method_login_window,
        };
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = state;
        StartupStatus {
            status: String::new(),
            raw: 0,
            error: String::new(),
            launched_at_login: false,
            method_ae: false,
            method_login_window: false,
        }
    }
}

#[tauri::command]
fn set_startup_enabled(state: State<AppState>, enabled: bool) -> StartupStatus {
    #[cfg(target_os = "macos")]
    {
        let (status, raw, error) = sm_set_main_app(enabled);
        let (method_ae, method_login_window) = *state.login_detect.lock().unwrap();
        return StartupStatus {
            status,
            raw,
            error,
            launched_at_login: method_ae || method_login_window,
            method_ae,
            method_login_window,
        };
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (state, enabled);
        StartupStatus {
            status: String::new(),
            raw: 0,
            error: String::new(),
            launched_at_login: false,
            method_ae: false,
            method_login_window: false,
        }
    }
}

#[tauri::command]
fn open_login_items_settings() {
    #[cfg(target_os = "macos")]
    sm_open_login_items();
}

/// Put the widget back where it was, if that spot is still on a connected screen.
fn restore_place(win: &WebviewWindow) -> bool {
    let (Some(place), Ok(size), Ok(monitors)) = (load_place(), win.outer_size(), win.available_monitors()) else {
        return false;
    };
    let seen = monitors.iter().any(|m| {
        let a = m.work_area();
        place.centre > a.position.x + 40
            && place.centre < a.position.x + a.size.width as i32 - 40
            && place.top >= a.position.y
            && place.top < a.position.y + a.size.height as i32 - 80
    });
    if seen {
        let _ = win.set_position(PhysicalPosition::new(place.centre - size.width as i32 / 2, place.top));
    }
    seen
}

#[tauri::command]
fn toggle_widget(app: tauri::AppHandle, open: Option<bool>) -> bool {
    if let Some(win) = app.get_webview_window("widget") {
        let cur = win.is_visible().unwrap_or(false);
        let want = open.unwrap_or(!cur);
        if want {
            if !cur && !restore_place(&win) {
                if let Ok(Some(mon)) = win.primary_monitor() {
                    let scale = mon.scale_factor();
                    let area = mon.work_area();
                    let sz = win.outer_size().unwrap_or(PhysicalSize::new(320, 276));
                    let x = (area.position.x + area.size.width as i32 - sz.width as i32 - (28.0 * scale) as i32) as f64 / scale;
                    let y = (area.position.y + (36.0 * scale) as i32) as f64 / scale;
                    let _ = win.set_position(LogicalPosition::new(x, y));
                }
            }
            #[cfg(target_os = "macos")]
            {
                let app_clone = app.clone();
                let _ = app.run_on_main_thread(move || {
                    if let Some(w) = app_clone.get_webview_window("widget") {
                        configure_mac_widget(&w);
                        if let Ok(ptr) = w.ns_window() {
                            unsafe {
                                (&*(ptr as *const NSWindow)).orderFrontRegardless();
                            }
                        } else {
                            let _ = w.show();
                        }
                    }
                });
            }
            #[cfg(not(target_os = "macos"))]
            let _ = win.show();
        } else {
            let _ = win.hide();
        }
        let _ = app.emit("widget-visible", want); // the main page remembers it for the next start
        return want;
    }
    false
}

/// Page size to window pixels. `ratio` is the page's devicePixelRatio, which includes the Windows
/// "text size" setting; the window's own scale factor does not, so logical sizes come out too small.
fn page_size(width: f64, height: f64, ratio: f64) -> (u32, u32) {
    let r = if ratio.is_finite() { ratio.clamp(0.5, 5.0) } else { 1.0 };
    ((width * r).ceil() as u32, (height * r).ceil() as u32)
}

/// Resize around the widget's centre line, keep it on screen, and return the height available
/// there in window pixels. The remembered home lets it return after a taller card pushed it up.
#[tauri::command]
fn resize_widget(app: tauri::AppHandle, state: State<AppState>, width: f64, height: f64, ratio: f64) -> Option<u32> {
    let win = app.get_webview_window("widget")?;
    let (w, h) = page_size(width.clamp(120.0, 560.0), height.clamp(80.0, 4000.0), ratio);
    let mon = win.current_monitor().ok()??;
    let pos = win.outer_position().ok()?;
    let old = win.outer_size().ok()?;
    let area = mon.work_area();
    let h = h.min(area.size.height);
    let mut home = state.widget_home.lock().unwrap();
    let at = match *home {
        Some(at) if at.placed == pos => at,
        _ => WidgetHome { centre: pos.x + old.width as i32 / 2, top: pos.y, placed: pos }, // the user moved it
    };
    let right = area.position.x + area.size.width as i32 - w as i32;
    let bottom = area.position.y + area.size.height as i32 - h as i32;
    let placed = PhysicalPosition::new(
        (at.centre - w as i32 / 2).min(right).max(area.position.x),
        at.top.min(bottom).max(area.position.y),
    );
    let _ = win.set_size(PhysicalSize::new(w, h));
    if placed != pos {
        let _ = win.set_position(placed);
    }
    *home = Some(WidgetHome { placed, ..at });
    Some(area.size.height)
}

/// Enlarge the default main window by the same text-size factor, within the current screen.
#[tauri::command]
fn fit_main(app: tauri::AppHandle, ratio: f64) {
    if let Some(win) = app.get_webview_window("main") {
        let scale = win.scale_factor().unwrap_or(1.0);
        if win.is_maximized().unwrap_or(false) || ratio / scale < 1.02 {
            return;
        }
        if let Ok(Some(mon)) = win.current_monitor() {
            let area = mon.work_area().size;
            let (w, h) = page_size(1240.0, 760.0, ratio);
            let w = w.min((area.width as f64 * 0.94) as u32);
            let h = h.min((area.height as f64 * 0.94) as u32);
            let _ = win.set_size(PhysicalSize::new(w, h));
            let _ = win.center();
        }
    }
}

#[tauri::command]
fn widget_start_drag(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("widget") {
        let _ = win.start_dragging();
    }
}

#[tauri::command]
fn win_start_drag(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.start_dragging();
    }
}

#[tauri::command]
fn win_minimize(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.minimize();
    }
}

#[tauri::command]
fn win_toggle_maximize(app: tauri::AppHandle) -> bool {
    if let Some(win) = app.get_webview_window("main") {
        let is_max = win.is_maximized().unwrap_or(false);
        if is_max {
            let _ = win.unmaximize();
            return false;
        } else {
            let _ = win.maximize();
            return true;
        }
    }
    false
}

#[tauri::command]
fn win_close(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.hide();
        #[cfg(target_os = "macos")]
        {
            let _ = app.run_on_main_thread(|| {
                if let Some(mtm) = MainThreadMarker::new() {
                    NSApplication::sharedApplication(mtm).deactivate();
                }
            });
        }
    }
}

#[tauri::command]
fn fit_cue(app: tauri::AppHandle, width: f64, height: f64, ratio: f64) {
    #[cfg(target_os = "macos")]
    {
        let app_clone = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(win) = app_clone.get_webview_window("cue") {
                place_cue(&win, width, height, ratio);
            }
        });
        return;
    }
    #[cfg(not(target_os = "macos"))]
    if let Some(win) = app.get_webview_window("cue") {
        place_cue(&win, width, height, ratio);
    }
}

/// Size the reminder to its card and keep it in the bottom-right corner of the primary screen.
fn place_cue(win: &WebviewWindow, width: f64, height: f64, ratio: f64) {
    let (w, h) = page_size(width.clamp(320.0, 520.0), height.clamp(120.0, 520.0), ratio);
    let _ = win.set_size(PhysicalSize::new(w, h));
    if let Ok(Some(mon)) = win.primary_monitor() {
        let area = mon.work_area();
        let x = area.position.x + area.size.width as i32 - w as i32 - 8;
        let y = area.position.y + area.size.height as i32 - h as i32 - 8;
        let _ = win.set_position(PhysicalPosition::new(x, y));
    }
}

/// Show or hide the reminder without activating it. The toolkit's own show() makes the window
/// active, which would take the keyboard away from whatever the user is doing.
#[cfg(target_os = "windows")]
fn set_cue_visible(win: &WebviewWindow, show: bool) {
    #[link(name = "user32")]
    extern "system" {
        fn ShowWindow(hwnd: *mut std::ffi::c_void, cmd: i32) -> i32;
        fn SetWindowPos(hwnd: *mut std::ffi::c_void, after: isize, x: i32, y: i32, w: i32, h: i32, flags: u32) -> i32;
    }
    const SW_HIDE: i32 = 0;
    const SW_SHOWNOACTIVATE: i32 = 4;
    const HWND_TOPMOST: isize = -1;
    const NOSIZE_NOMOVE_NOACTIVATE: u32 = 0x1 | 0x2 | 0x10;
    if let Ok(hwnd) = win.hwnd() {
        unsafe { ShowWindow(hwnd.0, if show { SW_SHOWNOACTIVATE } else { SW_HIDE }) };
        if show {
            // A full-screen game may be a topmost window itself: go above it, still without the keyboard.
            unsafe { SetWindowPos(hwnd.0, HWND_TOPMOST, 0, 0, 0, 0, NOSIZE_NOMOVE_NOACTIVATE) };
        }
    }
}

#[cfg(target_os = "macos")]
fn set_cue_visible(app: &tauri::AppHandle, show: bool) {
    let app_clone = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Ok(panel) = app_clone.get_webview_panel("cue") {
            if show {
                panel.set_level(PanelLevel::Status.value());
                panel.order_front_regardless();
            } else {
                panel.hide();
            }
        } else if let Some(win) = app_clone.get_webview_window("cue") {
            let _ = if show { win.show() } else { win.hide() };
        }
    });
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn set_cue_visible(win: &WebviewWindow, show: bool) {
    let _ = if show { win.show() } else { win.hide() };
}

#[tauri::command]
fn show_cue(app: tauri::AppHandle, show: bool, width: Option<f64>, height: Option<f64>, ratio: Option<f64>) {
    #[cfg(target_os = "macos")]
    {
        if show {
            if let (Some(w), Some(h)) = (width, height) {
                let app_clone = app.clone();
                let _ = app.run_on_main_thread(move || {
                    if let Some(win) = app_clone.get_webview_window("cue") {
                        let r = ratio.unwrap_or_else(|| win.scale_factor().unwrap_or(1.0));
                        place_cue(&win, w, h, r);
                    }
                    if let Ok(panel) = app_clone.get_webview_panel("cue") {
                        panel.set_level(PanelLevel::Status.value());
                        panel.order_front_regardless();
                    }
                });
                return;
            }
        }
        set_cue_visible(&app, show);
        return;
    }
    #[cfg(not(target_os = "macos"))]
    if let Some(win) = app.get_webview_window("cue") {
        if show {
            if let (Some(w), Some(h)) = (width, height) {
                let r = ratio.unwrap_or_else(|| win.scale_factor().unwrap_or(1.0));
                place_cue(&win, w, h, r);
            }
        }
        set_cue_visible(&win, show);
    }
}

/// Open a web page in the user's own browser.
#[tauri::command]
fn open_link(url: String) {
    let settings = url == "ms-settings:privacy-webcam"; // where Windows itself allows or blocks the camera
    if !(settings || url.starts_with("https://")) || url.contains(char::is_whitespace) || url.contains('"') {
        return;
    }
    #[cfg(target_os = "windows")]
    let _ = Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(&url).spawn();
}

/// Take back an earlier "no" to the camera, so that the next request asks the user again.
/// The browser part remembers a refusal for good and has no page of its own to change it on.
#[tauri::command]
async fn forget_camera_answer(app: tauri::AppHandle, origin: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use webview2_com::{Microsoft::Web::WebView2::Win32::*, SetPermissionStateCompletedHandler};
        use windows_core::{Interface, HSTRING};
        let main = app.get_webview_window("main").ok_or("no window")?;
        let (tell, told) = std::sync::mpsc::channel::<Result<(), String>>();
        main.with_webview(move |view| {
            let later = tell.clone();
            let ask = || unsafe {
                let profile: ICoreWebView2Profile4 =
                    view.controller().CoreWebView2()?.cast::<ICoreWebView2_13>()?.Profile()?.cast()?;
                let done = SetPermissionStateCompletedHandler::create(Box::new(move |result| {
                    let _ = later.send(result.map_err(|e| e.to_string()));
                    Ok(())
                }));
                profile.SetPermissionState(
                    COREWEBVIEW2_PERMISSION_KIND_CAMERA,
                    &HSTRING::from(origin.as_str()),
                    COREWEBVIEW2_PERMISSION_STATE_DEFAULT,
                    &done,
                )
            };
            if let Err(e) = ask() {
                let _ = tell.send(Err(e.to_string()));
            }
        })
        .map_err(|e| e.to_string())?;
        return told.recv_timeout(std::time::Duration::from_secs(5)).map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, origin);
        Ok(())
    }
}

/// A further window of the app. All of them share one browser, which insists on the same arguments for each.
fn extra_window<'a>(app: &'a tauri::AppHandle, label: &str, page: &str) -> WebviewWindowBuilder<'a, tauri::Wry, tauri::AppHandle> {
    let args = app.config().app.windows.first().and_then(|w| w.additional_browser_args.clone());
    WebviewWindowBuilder::new(app, label, WebviewUrl::App(page.into()))
        .additional_browser_args(&args.unwrap_or_default())
        .decorations(false)
        .skip_taskbar(true)
        .visible(false)
}

/// The window that holds the camera: there while the camera is switched on, never shown.
/// Async, because a window made inside an ordinary command would wait for itself.
#[tauri::command]
async fn camera_window(app: tauri::AppHandle, open: bool) -> Result<(), String> {
    match (open, app.get_webview_window("eye")) {
        (true, None) => extra_window(&app, "eye", "eye.html").focused(false).build().map(|_| ()),
        (false, Some(w)) => w.destroy(),
        _ => Ok(()),
    }
    .map_err(|e| e.to_string())
}

/// A black sheet over every screen for the light calibration, or none.
#[tauri::command]
async fn cover_screens(app: tauri::AppHandle, open: bool) -> Result<usize, String> {
    for (label, w) in app.webview_windows() {
        if label.starts_with("cover-") {
            let _ = w.destroy();
        }
    }
    if !open {
        return Ok(0);
    }
    let screens = app.available_monitors().map_err(|e| e.to_string())?;
    for (i, m) in screens.iter().enumerate() {
        let w = extra_window(&app, &format!("cover-{i}"), "cover.html")
            .background_color(Color(0, 0, 0, 255))
            .always_on_top(true)
            .resizable(false)
            .shadow(false)
            .build()
            .map_err(|e| e.to_string())?;
        let _ = w.set_position(*m.position());
        let _ = w.set_size(*m.size());
        if std::env::var_os("EYECARE_TEST").is_none() { // a test must not black out the screens of whoever is working
            let _ = w.show();
            let _ = w.set_focus();
        }
    }
    Ok(screens.len())
}

fn kill_bridge_child(child_arc: &Arc<Mutex<Option<Child>>>) {
    if let Some(mut c) = child_arc.lock().unwrap().take() {
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            let _ = Command::new("taskkill")
                .args(["/F", "/T", "/PID", &c.id().to_string()])
                .creation_flags(0x08000000)
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
        }
        let _ = c.stdin.take();
        let _ = c.kill();
        let _ = c.wait();
    }
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle, state: State<AppState>) {
    save_place(&app, &mut load_place());
    kill_bridge_child(&state.child);
    app.exit(0);
}

pub fn run() {
    let bridge = Arc::new(Mutex::new(BridgeInfo {
        port: 0,
        token: String::new(),
        ready: false,
    }));
    let child: Arc<Mutex<Option<Child>>> = Arc::new(Mutex::new(None));
    let bridge_for_setup = bridge.clone();
    let child_for_setup = child.clone();
    let child_for_exit = child.clone();

    // Started at sign-in: stay in the tray / menu bar until asked for.
    let quiet = std::env::args().any(|a| a == "--tray");
    #[cfg(target_os = "macos")]
    let login_detect: Arc<Mutex<(bool, bool)>> = Arc::new(Mutex::new((false, false)));
    #[cfg(target_os = "macos")]
    let login_detect_for_setup = login_detect.clone();
    #[cfg(target_os = "macos")]
    let login_detect_for_run = login_detect.clone();

    let mut builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    {
        builder = builder
            .activate_ignoring_other_apps(false)
            .plugin(tauri_nspanel::init());
    }
    if std::env::var_os("EYECARE_TEST").is_none() {
        // A second start only brings the running app to the front.
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _| {
            if !args.iter().any(|a| a == "--tray") {
                open_main(app.clone());
            }
        }));
    }
    #[allow(unused_mut)]
    let mut app = builder
        .manage(AppState {
            bridge,
            child,
            widget_home: Mutex::new(None),
            #[cfg(target_os = "macos")]
            login_detect,
        })
        .invoke_handler(tauri::generate_handler![
            get_bridge,
            set_words,
            open_main,
            get_startup_status,
            set_startup_enabled,
            open_login_items_settings,
            toggle_widget,
            resize_widget,
            widget_start_drag,
            win_start_drag,
            win_minimize,
            win_toggle_maximize,
            win_close,
            show_cue,
            fit_cue,
            fit_main,
            camera_window,
            forget_camera_answer,
            open_link,
            cover_screens,
            quit_app,
        ])
        .setup(move |app| {
            #[cfg(target_os = "macos")]
            {
                begin_mac_activity();
                let ae = detect_login_launch_ae();
                let win_flag = detect_login_launch_session_window();
                *login_detect_for_setup.lock().unwrap() = (ae, win_flag);

                // Standard macOS app menu so Cmd+C, Cmd+V, Cmd+X, Cmd+A, Cmd+W, Cmd+Q work natively.
                let app_quit = MenuItem::with_id(app, "app_quit", "退出歇一会", true, Some("CmdOrCtrl+Q"))?;
                let app_sub = Submenu::with_items(app, "歇一会", true, &[&app_quit])?;
                let win_close_i = MenuItem::with_id(app, "win_close", "关闭窗口", true, Some("CmdOrCtrl+W"))?;
                let file_sub = Submenu::with_items(app, "窗口", true, &[&win_close_i])?;
                let edit_sub = Submenu::with_items(
                    app,
                    "编辑",
                    true,
                    &[
                        &PredefinedMenuItem::undo(app, None)?,
                        &PredefinedMenuItem::redo(app, None)?,
                        &PredefinedMenuItem::separator(app)?,
                        &PredefinedMenuItem::cut(app, None)?,
                        &PredefinedMenuItem::copy(app, None)?,
                        &PredefinedMenuItem::paste(app, None)?,
                        &PredefinedMenuItem::select_all(app, None)?,
                    ],
                )?;
                let app_menu = Menu::with_items(app, &[&app_sub, &file_sub, &edit_sub])?;
                app.set_menu(app_menu)?;
                app.on_menu_event(|app, event| match event.id.as_ref() {
                    "win_close" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.hide();
                        }
                        if let Some(mtm) = MainThreadMarker::new() {
                            NSApplication::sharedApplication(mtm).deactivate();
                        }
                    }
                    "app_quit" => {
                        save_place(app, &mut load_place());
                        if let Some(st) = app.try_state::<AppState>() {
                            kill_bridge_child(&st.child);
                        }
                        app.exit(0);
                    }
                    _ => {}
                });
            }

            spawn_bridge(bridge_for_setup.clone(), child_for_setup.clone());

            let open_i = MenuItem::with_id(app, "open", "打开主界面", true, None::<&str>)?;
            let widget_i = MenuItem::with_id(app, "widget", "显示 / 隐藏桌面摆件", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "退出歇一会", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_i, &widget_i, &quit_i])?;

            app.manage(TrayMenu(vec![open_i, widget_i, quit_i]));

            let mut tray_builder = TrayIconBuilder::with_id("main")
                .menu(&menu)
                .tooltip("歇一会")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => open_main(app.clone()),
                    "widget" => {
                        let _ = toggle_widget(app.clone(), None);
                    }
                    "quit" => {
                        save_place(app, &mut load_place());
                        if let Some(st) = app.try_state::<AppState>() {
                            kill_bridge_child(&st.child);
                        }
                        app.exit(0);
                    }
                    _ => {}
                });

            #[cfg(target_os = "macos")]
            {
                tray_builder = tray_builder.show_menu_on_left_click(true);
            }
            #[cfg(not(target_os = "macos"))]
            {
                tray_builder = tray_builder.on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        open_main(tray.app_handle().clone());
                    }
                });
            }

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _ = tray_builder.build(app)?;

            if let Some(w) = app.get_webview_window("widget") {
                let _ = w.set_background_color(Some(Color(0, 0, 0, 0)));
                #[cfg(target_os = "macos")]
                configure_mac_widget(&w);
            }
            if let Some(c) = app.get_webview_window("cue") {
                let _ = c.set_background_color(Some(Color(0, 0, 0, 0)));
                #[cfg(target_os = "macos")]
                if let Ok(panel) = c.to_panel::<CuePanel>() {
                    panel.set_level(PanelLevel::Status.value());
                    panel.set_floating_panel(true);
                    panel.set_hides_on_deactivate(false);
                    panel.set_has_shadow(false);
                    panel.set_opaque(false);
                    let _ = panel.add_style_mask(StyleMask::empty().nonactivating_panel().into());
                    panel.set_collection_behavior(
                        CollectionBehavior::new()
                            .can_join_all_spaces()
                            .full_screen_auxiliary()
                            .ignores_cycle()
                            .into(),
                    );
                    panel.hide();
                }
            }

            if let Some(main_win) = app.get_webview_window("main") {
                let win_clone = main_win.clone();
                main_win.on_window_event(move |ev| {
                    if let WindowEvent::CloseRequested { api, .. } = ev {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });
                #[cfg(not(target_os = "macos"))]
                if !quiet {
                    let _ = main_win.show();
                    let _ = main_win.set_focus();
                }
            }
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let mut last = load_place();
                loop {
                    std::thread::sleep(std::time::Duration::from_secs(3));
                    save_place(&handle, &mut last);
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    #[cfg(target_os = "macos")]
    {
        // Set Prohibited BEFORE app.run() so neither tao's launched() nor wry's
        // initial hidden-webview creation can queue an activation on macOS.
        // We switch to Accessory in RunEvent::Ready immediately afterward.
        app.set_activation_policy(tauri::ActivationPolicy::Prohibited);
    }

    #[cfg(target_os = "macos")]
    let mut shown_at_ready = false;

    app.run(move |handle, event| match event {
        #[cfg(target_os = "macos")]
        RunEvent::Ready => {
            if !shown_at_ready {
                shown_at_ready = true;
                let _ = handle.set_activation_policy(tauri::ActivationPolicy::Accessory);
                let ae_now = detect_login_launch_ae();
                let mut guard = login_detect_for_run.lock().unwrap();
                guard.0 = guard.0 || ae_now;
                let launched_at_login = guard.0 || guard.1;
                drop(guard);
                if !quiet && !launched_at_login {
                    open_main(handle.clone());
                } else if let Some(mtm) = MainThreadMarker::new() {
                    NSApplication::sharedApplication(mtm).deactivate();
                }
            }
        }
        #[cfg(target_os = "macos")]
        RunEvent::Reopen { .. } => {
            open_main(handle.clone());
        }
        RunEvent::Exit => {
            save_place(handle, &mut load_place());
            kill_bridge_child(&child_for_exit);
        }
        _ => {}
    });
}
