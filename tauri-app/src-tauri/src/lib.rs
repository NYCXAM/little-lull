mod update;

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    window::Color,
    Emitter, LogicalPosition, Manager, PhysicalPosition, PhysicalSize, RunEvent, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};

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
    widget_through: AtomicBool, // clicks go to the game below, wherever they land
    widget_solid: Mutex<Option<Solid>>,
    widget_hides: AtomicBool,            // the choice to hide it over full-screen programs
    widget_tucked: Mutex<Option<isize>>, // hidden for this full-screen window, not by the user
    widget_size: Mutex<Option<PhysicalSize<u32>>>, // what its page asked for last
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
    let base = std::env::var_os("LOCALAPPDATA")?;
    Some(PathBuf::from(base).join("AdaptiveEyeCare").join("widget-place.json"))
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
        for _ in 0..6 {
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

fn find_python(root: &PathBuf) -> PathBuf {
    let own = root.join(OWN_PYTHON);
    if own.exists() {
        return own;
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
    #[cfg(not(target_os = "windows"))]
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
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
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

/// Put the widget into the upper right corner of the main screen.
fn to_corner(win: &WebviewWindow) {
    if let Ok(Some(mon)) = win.primary_monitor() {
        let scale = mon.scale_factor();
        let area = mon.work_area();
        let sz = win.outer_size().unwrap_or(PhysicalSize::new(320, 276));
        let x = (area.position.x + area.size.width as i32 - sz.width as i32 - (28.0 * scale) as i32) as f64 / scale;
        let y = (area.position.y + (36.0 * scale) as i32) as f64 / scale;
        let _ = win.set_position(LogicalPosition::new(x, y));
    }
}

/// For a widget that cannot be found, be it off the screens, below the taskbar, hidden or minimized: show all of it
/// in its first place.
#[tauri::command]
fn reset_widget(app: tauri::AppHandle) {
    let (Some(win), state) = (app.get_webview_window("widget"), app.state::<AppState>()) else { return };
    state.widget_tucked.lock().unwrap().take();
    if win.is_minimized().unwrap_or(false) {
        show_quietly(&win, true);
    }
    // One that was minimized may have come back as a small strip, which its page does not notice.
    if let Some(size) = *state.widget_size.lock().unwrap() {
        let _ = win.set_size(size);
    }
    *state.widget_home.lock().unwrap() = None;
    to_corner(&win);
    show_quietly(&win, true);
    let _ = app.emit("widget-visible", true);
}

#[tauri::command]
fn toggle_widget(app: tauri::AppHandle, open: Option<bool>) -> bool {
    if let Some(win) = app.get_webview_window("widget") {
        let tucked = app.state::<AppState>().widget_tucked.lock().unwrap().take().is_some();
        let cur = tucked || win.is_visible().unwrap_or(false);
        let want = open.unwrap_or(!cur);
        if want {
            if !cur && !restore_place(&win) {
                to_corner(&win);
            }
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
    *state.widget_size.lock().unwrap() = Some(PhysicalSize::new(w, h));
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

/// Does the widget lie over the window in use? On another screen it is out of a game's way.
#[cfg(target_os = "windows")]
fn over_front_window(win: &WebviewWindow) -> bool {
    #[link(name = "user32")]
    extern "system" {
        fn GetForegroundWindow() -> *mut std::ffi::c_void;
        fn GetWindowRect(hwnd: *mut std::ffi::c_void, rect: *mut [i32; 4]) -> i32;
    }
    let (Ok(own), Ok(pos), Ok(size)) = (win.hwnd(), win.outer_position(), win.outer_size()) else { return false };
    let mut r = [0; 4]; // left, top, right, bottom
    let front = unsafe { GetForegroundWindow() };
    if front.is_null() || front == own.0 || unsafe { GetWindowRect(front, &mut r) } == 0 {
        return false;
    }
    pos.x < r[2] && r[0] < pos.x + size.width as i32 && pos.y < r[3] && r[1] < pos.y + size.height as i32
}

#[cfg(not(target_os = "windows"))]
fn over_front_window(_win: &WebviewWindow) -> bool {
    true
}

/// While a game is in front (`on`) and the widget lies over it, clicks go through to the game: one that
/// landed on the widget would take the mouse and keyboard away from it. Returns whether they do now.
#[tauri::command]
fn widget_click_through(app: tauri::AppHandle, state: State<AppState>, on: bool) -> bool {
    let Some(win) = app.get_webview_window("widget") else { return false };
    let want = on && over_front_window(&win);
    let _before = state.widget_through.swap(want, Ordering::Relaxed);
    #[cfg(not(target_os = "windows"))] // there `watch_pointer` sees to it
    if _before != want {
        let _ = win.set_ignore_cursor_events(want);
    }
    want
}

/// Where the widget's window shows the widget and where only air, in square cells from its top left corner:
/// '2' the widget, '0' air, '1' its buttons that appear on touching it, which count only coming from the widget.
struct Solid {
    cell: f64, // window pixels
    cols: usize,
    map: Vec<u8>,
}

impl Solid {
    /// Is the pointer at `x`, `y` on the widget? `before`: it was a moment ago.
    fn holds(&self, x: i32, y: i32, before: bool) -> bool {
        if x < 0 || y < 0 {
            return false;
        }
        let (col, row) = ((x as f64 / self.cell) as usize, (y as f64 / self.cell) as usize);
        col < self.cols && matches!((self.map.get(row * self.cols + col), before), (Some(b'2'), _) | (Some(b'1'), true))
    }
}

/// The page's map of the widget. Until the first one comes the whole window counts.
#[tauri::command]
fn widget_solid(state: State<AppState>, cell: f64, cols: usize, map: String) {
    if cell.is_finite() && cell >= 1.0 && cols > 0 {
        *state.widget_solid.lock().unwrap() = Some(Solid { cell, cols, map: map.into_bytes() });
    }
}

/// Windows gives a click to the uppermost window, however transparent it is at that spot, unless the whole window is
/// marked as not to be clicked. So mark it while the pointer is over the air of the widget, or a game lies below it.
/// Nothing changes while a button is held: a drag that began on the widget stays with it, any other passes over it.
#[cfg(target_os = "windows")]
fn watch_pointer(app: tauri::AppHandle, hwnd: isize) {
    use std::{ffi::c_void, thread::sleep, time::Duration};
    #[link(name = "user32")]
    extern "system" {
        fn GetCursorPos(point: *mut [i32; 2]) -> i32;
        fn GetWindowRect(hwnd: *mut c_void, rect: *mut [i32; 4]) -> i32;
        fn IsWindowVisible(hwnd: *mut c_void) -> i32;
        fn GetAsyncKeyState(key: i32) -> i16;
        fn GetWindowLongPtrW(hwnd: *mut c_void, index: i32) -> isize;
        fn SetWindowLongPtrW(hwnd: *mut c_void, index: i32, value: isize) -> isize;
    }
    const EXSTYLE: i32 = -20;
    const TRANSPARENT: isize = 0x20;
    const LAYERED: isize = 0x80000; // without it the mark holds only for windows of our own
    const NEAR: i32 = 80; // so close to the window a click may land on it before the next look
    let hwnd = hwnd as *mut c_void;
    let state = app.state::<AppState>();
    let (mut on, mut told, mut last, mut still) = (false, true, [i32::MIN; 2], 0);
    loop {
        let (mut p, mut r) = ([0; 2], [0; 4]);
        if unsafe { IsWindowVisible(hwnd) == 0 || GetCursorPos(&mut p) == 0 || GetWindowRect(hwnd, &mut r) == 0 } {
            sleep(Duration::from_millis(200));
            continue;
        }
        let away = (r[0] - p[0]).max(p[0] - r[2]).max(r[1] - p[1]).max(p[1] - r[3]);
        let held = [1, 2, 4].iter().any(|&b| unsafe { GetAsyncKeyState(b) } < 0);
        if !held {
            let through = state.widget_through.load(Ordering::Relaxed);
            let air = match &*state.widget_solid.lock().unwrap() {
                Some(solid) => {
                    on = solid.holds(p[0] - r[0], p[1] - r[1], on);
                    !on && away < NEAR // farther away it is as ever, for a finger that comes without a pointer
                }
                None => false,
            };
            let style = unsafe { GetWindowLongPtrW(hwnd, EXSTYLE) };
            let want = if through || air { style | TRANSPARENT | LAYERED } else { style & !TRANSPARENT };
            if want != style {
                unsafe { SetWindowLongPtrW(hwnd, EXSTYLE, want) };
            }
        }
        if on != told {
            told = on;
            let _ = app.emit_to("widget", "widget-touched", on); // the page may not hear that the pointer has left
        }
        still = if p == last { still + 1 } else { 0 };
        last = p;
        sleep(Duration::from_millis(if away > 400 { 60 } else if still > 100 { 30 } else { 10 }));
    }
}

/// Does a window cover its screen? The same rule as `State.full` in eyecare/platforms/windows/window.py: some
/// games overshoot the screen by their hidden frame, and so does any maximised window, which is not full screen.
#[cfg(target_os = "windows")]
fn covers(window: [i32; 4], screen: [i32; 4], maximised: bool) -> bool {
    window == screen
        || !maximised && window[0] <= screen[0] && window[1] <= screen[1] && window[2] >= screen[2] && window[3] >= screen[3]
}

/// The window that has the widget's screen to itself. `before` is the one found last time: it still counts
/// while the user works on another screen.
#[cfg(target_os = "windows")]
fn full_screen_window(win: &WebviewWindow, before: Option<isize>) -> Option<isize> {
    use std::ffi::c_void;
    #[repr(C)]
    struct Info {
        size: u32,
        screen: [i32; 4],
        work: [i32; 4],
        flags: u32,
    }
    #[link(name = "user32")]
    extern "system" {
        fn GetForegroundWindow() -> *mut c_void;
        fn GetWindowRect(hwnd: *mut c_void, rect: *mut [i32; 4]) -> i32;
        fn GetWindowThreadProcessId(hwnd: *mut c_void, process: *mut u32) -> u32;
        fn GetClassNameW(hwnd: *mut c_void, name: *mut u16, room: i32) -> i32;
        fn MonitorFromWindow(hwnd: *mut c_void, otherwise: u32) -> *mut c_void;
        fn GetMonitorInfoW(monitor: *mut c_void, info: *mut Info) -> i32;
        fn IsWindowVisible(hwnd: *mut c_void) -> i32;
        fn IsIconic(hwnd: *mut c_void) -> i32;
        fn IsZoomed(hwnd: *mut c_void) -> i32;
    }
    const NEAREST: u32 = 2;
    let monitor = unsafe { MonitorFromWindow(win.hwnd().ok()?.0, NEAREST) };
    let here = |hwnd: *mut c_void| unsafe { MonitorFromWindow(hwnd, 0) } == monitor;
    let full = |hwnd: *mut c_void| unsafe {
        let mut info = Info { size: std::mem::size_of::<Info>() as u32, screen: [0; 4], work: [0; 4], flags: 0 };
        let (mut rect, mut process, mut name) = ([0; 4], 0, [0u16; 16]);
        if !here(hwnd) || IsWindowVisible(hwnd) == 0 || IsIconic(hwnd) != 0 || GetWindowRect(hwnd, &mut rect) == 0
            || GetMonitorInfoW(monitor, &mut info) == 0
        {
            return false;
        }
        GetWindowThreadProcessId(hwnd, &mut process);
        let n = GetClassNameW(hwnd, name.as_mut_ptr(), name.len() as i32).max(0) as usize;
        let desktop = matches!(String::from_utf16_lossy(&name[..n]).as_str(), "Progman" | "WorkerW");
        !desktop && process != std::process::id() && covers(rect, info.screen, IsZoomed(hwnd) != 0)
    };
    let front = unsafe { GetForegroundWindow() };
    if !front.is_null() && full(front) {
        return Some(front as isize);
    }
    before.filter(|&b| (front.is_null() || !here(front)) && full(b as *mut c_void))
}

/// Hide or show the widget as the choice for full screen and the window in front ask for. Main thread only.
#[cfg(target_os = "windows")]
fn tuck_widget(app: &tauri::AppHandle) {
    let (Some(win), state) = (app.get_webview_window("widget"), app.state::<AppState>()) else { return };
    let before = *state.widget_tucked.lock().unwrap();
    if before.is_none() && !win.is_visible().unwrap_or(false) {
        return; // the user has put it away
    }
    let now = if state.widget_hides.load(Ordering::Relaxed) { full_screen_window(&win, before) } else { None };
    *state.widget_tucked.lock().unwrap() = now;
    if now.is_some() != before.is_some() {
        show_quietly(&win, now.is_none());
    }
}

/// Apply the setting `widget_fullscreen`: `hide` keeps the widget out of sight while a program has its screen to
/// itself, otherwise it shows there as anywhere else. Called by the widget's page at the start and at each change.
#[tauri::command]
fn widget_full_screen(app: tauri::AppHandle, state: State<AppState>, hide: bool) {
    state.widget_hides.store(hide, Ordering::Relaxed);
    #[cfg(target_os = "windows")]
    tuck_widget(&app);
    #[cfg(not(target_os = "windows"))]
    let _ = app;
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
    }
}

#[tauri::command]
fn fit_cue(app: tauri::AppHandle, width: f64, height: f64, ratio: f64) {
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

/// Show or hide the reminder or the widget without activating it. The toolkit's own show() makes the window
/// active, which would take the keyboard away from whatever the user is doing.
#[cfg(target_os = "windows")]
fn show_quietly(win: &WebviewWindow, show: bool) {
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

#[cfg(not(target_os = "windows"))]
fn show_quietly(win: &WebviewWindow, show: bool) {
    let _ = if show { win.show() } else { win.hide() };
}

#[tauri::command]
fn show_cue(app: tauri::AppHandle, show: bool, width: Option<f64>, height: Option<f64>, ratio: Option<f64>) {
    if let Some(win) = app.get_webview_window("cue") {
        if show {
            if let (Some(w), Some(h)) = (width, height) {
                let r = ratio.unwrap_or_else(|| win.scale_factor().unwrap_or(1.0));
                place_cue(&win, w, h, r);
            }
        }
        show_quietly(&win, show);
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

/// The bridge has Windows draw the mouse pointer into the picture while the screen is dimmed (`Pointer` in
/// eyecare/platforms/windows/dimmer.py). It is killed on quitting, so its pointer is given back here.
#[cfg(target_os = "windows")]
fn release_pointer() {
    use std::ffi::c_void;
    #[link(name = "user32")]
    extern "system" {
        fn SystemParametersInfoW(action: u32, n: u32, out: *mut c_void, save: u32) -> i32;
    }
    #[link(name = "advapi32")]
    extern "system" {
        fn RegGetValueW(root: isize, key: *const u16, name: *const u16, kind: u32, was: *mut u32, out: *mut c_void, size: *mut u32) -> i32;
    }
    const GET: u32 = 0x5E; // SPI_GETMOUSETRAILS
    const SET: u32 = 0x5D;
    const OURS: i32 = -1;
    const USER: isize = 0x8000_0001_u32 as i32 as isize;
    let wide = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let mut now = 0i32;
    unsafe {
        if SystemParametersInfoW(GET, 0, (&mut now as *mut i32).cast(), 0) == 0 || now != OURS {
            return;
        }
        let (mut text, mut size) = ([0u16; 16], 32u32);
        let found = RegGetValueW(USER, wide("Control Panel\\Mouse").as_ptr(), wide("MouseTrails").as_ptr(), 2, std::ptr::null_mut(), text.as_mut_ptr().cast(), &mut size) == 0;
        let chosen = String::from_utf16_lossy(&text).trim_end_matches('\0').parse::<i32>().ok().filter(|_| found).unwrap_or(0);
        if chosen != OURS {
            SystemParametersInfoW(SET, chosen as u32, std::ptr::null_mut(), 0);
        }
    }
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
        let _ = c.kill();
        #[cfg(target_os = "windows")]
        release_pointer();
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

    // The check in tools/installer: this copy keeps its data apart, also when the installer starts it.
    if option_env!("EYECARE_CHECK").is_some() {
        std::env::set_var("LOCALAPPDATA", std::env::temp_dir().join("eyecare-installer-test"));
    }
    // Started by Windows at sign-in: stay in the tray until asked for.
    let told = |word: &str| std::env::args().any(|a| a == word);
    let quiet = told("--tray") && !told(update::AFTER);
    let mut builder = tauri::Builder::default();
    if std::env::var_os("EYECARE_TEST").is_none() {
        // A second start only brings the running app to the front.
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _| {
            if !args.iter().any(|a| a == "--tray") {
                open_main(app.clone());
            }
        }));
    }
    #[cfg(target_os = "windows")]
    {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    }
    let app = builder
        .manage(update::Found::default())
        .manage(AppState { bridge, child, widget_home: Mutex::new(None), widget_through: AtomicBool::new(false), widget_solid: Mutex::new(None), widget_hides: AtomicBool::new(false), widget_tucked: Mutex::new(None), widget_size: Mutex::new(None) })
        .invoke_handler(tauri::generate_handler![
            get_bridge,
            set_words,
            open_main,
            toggle_widget,
            reset_widget,
            resize_widget,
            widget_start_drag,
            widget_click_through,
            widget_solid,
            widget_full_screen,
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
            update::update_info,
            update::check_update,
            update::install_update,
        ])
        .setup(move |app| {
            spawn_bridge(bridge_for_setup.clone(), child_for_setup.clone());

            let open_i = MenuItem::with_id(app, "open", "打开主界面", true, None::<&str>)?;
            let widget_i = MenuItem::with_id(app, "widget", "显示 / 隐藏桌面摆件", true, None::<&str>)?;
            let reset_i = MenuItem::with_id(app, "reset", "重置摆件位置", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "退出歇一会", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_i, &widget_i, &reset_i, &quit_i])?;

            app.manage(TrayMenu(vec![open_i, widget_i, reset_i, quit_i]));

            let mut tray_builder = TrayIconBuilder::with_id("main")
                .menu(&menu)
                .tooltip("歇一会")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => open_main(app.clone()),
                    "widget" => {
                        let _ = toggle_widget(app.clone(), None);
                    }
                    "reset" => reset_widget(app.clone()),
                    "quit" => {
                        save_place(app, &mut load_place());
                        if let Some(st) = app.try_state::<AppState>() {
                            kill_bridge_child(&st.child);
                        }
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        open_main(tray.app_handle().clone());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _ = tray_builder.build(app)?;

            if let Some(w) = app.get_webview_window("widget") {
                let _ = w.set_background_color(Some(Color(0, 0, 0, 0)));
                #[cfg(target_os = "windows")]
                if let Ok(hwnd) = w.hwnd() {
                    let (app, hwnd) = (app.handle().clone(), hwnd.0 as isize);
                    std::thread::spawn(move || watch_pointer(app, hwnd));
                }
            }
            if let Some(c) = app.get_webview_window("cue") {
                let _ = c.set_background_color(Some(Color(0, 0, 0, 0)));
            }

            if let Some(main_win) = app.get_webview_window("main") {
                let win_clone = main_win.clone();
                main_win.on_window_event(move |ev| {
                    if let WindowEvent::CloseRequested { api, .. } = ev {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });
                if !quiet {
                    let _ = main_win.show();
                    let _ = main_win.set_focus();
                }
            }
            #[cfg(target_os = "windows")]
            {
                let handle = app.handle().clone();
                std::thread::spawn(move || loop {
                    std::thread::sleep(std::time::Duration::from_millis(500));
                    if handle.state::<AppState>().widget_hides.load(Ordering::Relaxed) {
                        let app = handle.clone();
                        let _ = handle.run_on_main_thread(move || tuck_widget(&app));
                    }
                });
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

    app.run(move |_handle, event| {
        if let RunEvent::Exit = event {
            kill_bridge_child(&child_for_exit);
        }
    });
}
