//! New versions. The app asks GitHub for `latest.json` of the newest release, and only when the user presses the
//! button or has switched the daily question on. A package is run only if it carries the signature of our key and
//! was signed for the very version announced (`requireSignedVersion` in tauri.conf.json).
use serde::Serialize;

/// This copy: its version, whether the installer made it or it came as a zip (neither: built by hand), and a newer
/// version found earlier.
#[derive(Serialize)]
pub struct Info {
    version: String,
    installed: bool,
    zip: bool,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    mac: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    reason: Option<&'static str>,
    found: Option<String>,
}

#[derive(Serialize)]
pub struct Answer {
    ok: bool,
    found: Option<String>,
}

#[cfg(target_os = "windows")]
mod here {
    use super::{Answer, Info};
    use std::{sync::Mutex, time::Duration};
    use tauri::{AppHandle, Emitter, State};
    use tauri_plugin_updater::{Error, Update, UpdaterExt};

    /// The newer version found last.
    #[derive(Default)]
    pub struct Found(Mutex<Option<Update>>);

    impl Found {
        fn version(&self) -> Option<String> {
            self.0.lock().unwrap().as_ref().map(|u| u.version.clone())
        }
    }

    /// Passed to the new version, which then shows its window even if this one was started to the tray.
    pub const AFTER: &str = "--updated";

    #[tauri::command]
    pub fn update_info(app: AppHandle, found: State<Found>) -> Option<Info> {
        let beside = |name| std::env::current_exe().is_ok_and(|exe| exe.with_file_name(name).exists());
        // Only the installer writes its uninstaller. The copy from the zip must not run a new installer: that would
        // not replace it but install a second one somewhere else.
        let installed = beside("uninstall.exe");
        let zip = !installed && beside(crate::OWN_PYTHON);
        Some(Info {
            version: app.package_info().version.to_string(),
            installed,
            zip,
            mac: false,
            reason: None,
            found: found.version(),
        })
    }

    async fn ask(app: &AppHandle) -> Result<Option<Update>, Error> {
        let leaving = app.clone();
        app.updater_builder()
            .timeout(Duration::from_secs(20))
            .installer_arg(AFTER) // follows /ARGS, so it goes on to the app
            .on_before_exit(move || {
                // The background part sees this process end, saves and leaves by itself; the installer waits for it.
                crate::save_place(&leaving, &mut crate::load_place());
                show_tray(&leaving, false); // its icon would stay behind until touched
            })
            .build()?
            .check()
            .await
    }

    fn show_tray(app: &AppHandle, show: bool) {
        if let Some(tray) = app.tray_by_id("main") {
            let _ = tray.set_visible(show);
        }
    }

    #[tauri::command]
    pub async fn check_update(app: AppHandle, found: State<'_, Found>) -> Result<Option<Answer>, ()> {
        let ok = match ask(&app).await {
            Ok(update) => {
                *found.0.lock().unwrap() = update;
                true
            }
            Err(_) => false, // what was found before still holds
        };
        Ok(Some(Answer { ok, found: found.version() }))
    }

    /// Fetches the newest version, checks it and hands over to its installer, which starts the app again.
    /// Comes back only if that failed, with the step that did: `download`, `verify` or `install`.
    #[tauri::command]
    pub async fn install_update(app: AppHandle, found: State<'_, Found>) -> Result<&'static str, ()> {
        // Asked anew: what was found may be days old, and the release may have been replaced since.
        let Ok(Some(mut update)) = ask(&app).await else { return Ok("download") };
        *found.0.lock().unwrap() = Some(update.clone());
        update.timeout = Some(Duration::from_secs(30 * 60));
        let (mut got, mut told) = (0, 0);
        let package = update.download(
            |n, all| {
                got += n as u64;
                let percent = got * 100 / all.unwrap_or(0).max(got).max(1);
                if percent != told {
                    told = percent;
                    let _ = app.emit_to("main", "update-progress", percent);
                }
            },
            || (),
        );
        let package = match package.await {
            Ok(bytes) => bytes,
            Err(Error::Reqwest(_) | Error::Network(_)) => return Ok("download"),
            Err(_) => return Ok("verify"),
        };
        let _ = update.install(package); // ends this process when the installer has started
        show_tray(&app, true);
        Ok("install")
    }
}

#[cfg(target_os = "macos")]
mod here {
    use super::{Answer, Info};
    use std::{
        ffi::{c_char, CString},
        os::unix::{ffi::OsStrExt, process::CommandExt},
        path::{Path, PathBuf},
        process::{Command, Stdio},
        sync::Mutex,
        time::Duration,
    };
    use tauri::{AppHandle, Emitter, Manager, State};
    use tauri_plugin_updater::{Error, Update, UpdaterExt};

    #[derive(Default)]
    pub struct Found(Mutex<Option<Update>>);

    impl Found {
        fn version(&self) -> Option<String> {
            self.0.lock().unwrap().as_ref().map(|u| u.version.clone())
        }
    }

    /// Passed to the updated bundle so it opens the main window even if the previous copy started in the menu bar.
    pub const AFTER: &str = "--updated";

    fn home_dir() -> Option<PathBuf> {
        std::env::var_os("HOME").map(PathBuf::from)
    }

    /// Returns the enclosing `.app` bundle when running a packaged copy (with bundled Python runtime).
    fn current_app_bundle() -> Option<PathBuf> {
        let exe = std::env::current_exe().ok()?;
        let macos = exe.parent()?;
        if macos.file_name().and_then(|n| n.to_str()) != Some("MacOS") {
            return None;
        }
        let contents = macos.parent()?;
        if contents.file_name().and_then(|n| n.to_str()) != Some("Contents") {
            return None;
        }
        let bundle = contents.parent()?;
        if bundle.extension().and_then(|e| e.to_str()) != Some("app") {
            return None;
        }
        if !contents.join("Resources").join(crate::OWN_PYTHON).exists() {
            return None;
        }
        Some(bundle.to_path_buf())
    }

    fn path_writable(path: &Path) -> bool {
        extern "C" {
            fn access(path: *const c_char, amode: i32) -> i32;
        }
        const W_OK: i32 = 2;
        let Ok(cpath) = CString::new(path.as_os_str().as_bytes()) else {
            return false;
        };
        unsafe { access(cpath.as_ptr(), W_OK) == 0 }
    }

    fn is_bundle_writable(bundle: &Path) -> bool {
        let Some(parent) = bundle.parent() else {
            return false;
        };
        path_writable(parent) && path_writable(bundle) && path_writable(&bundle.join("Contents"))
    }

    fn is_in_applications(bundle: &Path, home: Option<&Path>) -> bool {
        let Some(parent) = bundle.parent() else {
            return false;
        };
        let system_apps = Path::new("/Applications");
        if parent == system_apps {
            return true;
        }
        if let Ok(canon) = std::fs::canonicalize(parent) {
            if canon == system_apps || std::fs::canonicalize(system_apps).is_ok_and(|a| canon == a) {
                return true;
            }
            if let Some(h) = home {
                let user_apps = h.join("Applications");
                if parent == user_apps || std::fs::canonicalize(&user_apps).is_ok_and(|a| canon == a) {
                    return true;
                }
            }
        } else if let Some(h) = home {
            if parent == h.join("Applications") {
                return true;
            }
        }
        false
    }

    /// Classify where the macOS app sits: `(can_install_in_place, reason_when_not)`.
    pub(crate) fn classify_mac_bundle(
        bundle: Option<&Path>,
        home: Option<&Path>,
        writable: bool,
    ) -> (bool, Option<&'static str>) {
        let Some(b) = bundle else {
            return (false, None);
        };
        let s = b.to_string_lossy();
        if s.contains("AppTranslocation") || s.starts_with("/Volumes/") {
            return (false, Some("move"));
        }
        if !is_in_applications(b, home) {
            return (false, Some("move"));
        }
        if !writable {
            return (false, Some("readonly"));
        }
        (true, None)
    }

    #[tauri::command]
    pub fn update_info(app: AppHandle, found: State<Found>) -> Option<Info> {
        let bundle = current_app_bundle();
        let writable = bundle.as_deref().is_some_and(is_bundle_writable);
        let (installed, reason) = classify_mac_bundle(bundle.as_deref(), home_dir().as_deref(), writable);
        Some(Info {
            version: app.package_info().version.to_string(),
            installed,
            zip: false,
            mac: true,
            reason,
            found: found.version(),
        })
    }

    async fn ask(app: &AppHandle) -> Result<Option<Update>, Error> {
        app.updater_builder()
            .timeout(Duration::from_secs(20))
            .build()?
            .check()
            .await
    }

    fn show_tray(app: &AppHandle, show: bool) {
        if let Some(tray) = app.tray_by_id("main") {
            let _ = tray.set_visible(show);
        }
    }

    #[tauri::command]
    pub async fn check_update(app: AppHandle, found: State<'_, Found>) -> Result<Option<Answer>, ()> {
        let ok = match ask(&app).await {
            Ok(update) => {
                *found.0.lock().unwrap() = update;
                true
            }
            Err(_) => false,
        };
        Ok(Some(Answer { ok, found: found.version() }))
    }

    /// Fetches the newest signed `.app.tar.gz`, verifies its minisign signature and version, atomically
    /// replaces the installed `.app` bundle, shuts down background processes cleanly, and relaunches via `open`.
    /// Returns only on failure with `download`, `verify`, or `install`, leaving the existing app intact.
    #[tauri::command]
    pub async fn install_update(
        app: AppHandle,
        found: State<'_, Found>,
        state: State<'_, crate::AppState>,
    ) -> Result<&'static str, ()> {
        let Some(bundle) = current_app_bundle() else {
            return Ok("install");
        };
        let (installed, _) = classify_mac_bundle(Some(&bundle), home_dir().as_deref(), is_bundle_writable(&bundle));
        if !installed {
            return Ok("install");
        }

        let Ok(Some(mut update)) = ask(&app).await else {
            return Ok("download");
        };
        *found.0.lock().unwrap() = Some(update.clone());
        update.timeout = Some(Duration::from_secs(30 * 60));

        let (mut got, mut told) = (0u64, 0u64);
        let package = update.download(
            |n, all| {
                got += n as u64;
                let percent = got * 100 / all.unwrap_or(0).max(got).max(1);
                if percent != told {
                    told = percent;
                    let _ = app.emit_to("main", "update-progress", percent);
                }
            },
            || (),
        );
        let package = match package.await {
            Ok(bytes) => bytes,
            Err(Error::Reqwest(_) | Error::Network(_)) => return Ok("download"),
            Err(_) => return Ok("verify"),
        };

        // Re-check writability immediately before touching disk so tauri-plugin-updater never triggers
        // an AppleScript privilege prompt on a read-only bundle.
        if !is_bundle_writable(&bundle) {
            return Ok("install");
        }

        let install_res = tauri::async_runtime::spawn_blocking(move || update.install(package)).await;
        if !matches!(install_res, Ok(Ok(()))) {
            return Ok("install");
        }

        // New bundle is atomically in place. Save state, hide windows/tray, and stop bridge + helpers cleanly.
        crate::save_place(&app, &mut crate::load_place());
        for win in app.webview_windows().values() {
            let _ = win.hide();
        }
        show_tray(&app, false);
        crate::kill_bridge_child(&state.child);

        // Detach into a new process group, wait for this process to exit and for LaunchServices to finish
        // tearing down the old instance (releasing the single-instance lock), then launch the new copy via
        // `open -n` (with one retry if LaunchServices was still settling) so TCC attribution stays on the bundle.
        let pid = std::process::id().to_string();
        let relaunch = concat!(
            r#"trap '' HUP; pid="$1"; app="$2"; "#,
            r#"i=0; while kill -0 "$pid" 2>/dev/null && [ "$i" -lt 100 ]; do sleep 0.05; i=$((i+1)); done; "#,
            r#"sleep 0.6; "#,
            r#"/usr/bin/open -n "$app" --args --updated; "#,
            r#"sleep 1.5; "#,
            r#"if ! pgrep -f "$app/Contents/MacOS/" >/dev/null 2>&1; then /usr/bin/open -n "$app" --args --updated; fi"#
        );
        let _ = Command::new("/bin/sh")
            .args(["-c", relaunch, "relaunch", &pid])
            .arg(&bundle)
            .process_group(0)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn();

        std::process::exit(0);
    }

    #[cfg(test)]
    mod tests {
        use super::classify_mac_bundle;
        use std::path::Path;

        #[test]
        fn classifies_mac_install_locations() {
            let home = Path::new("/Users/example");
            assert_eq!(
                classify_mac_bundle(Some(Path::new("/Applications/歇一会.app")), Some(home), true),
                (true, None)
            );
            assert_eq!(
                classify_mac_bundle(Some(Path::new("/Applications/歇一会.app")), Some(home), false),
                (false, Some("readonly"))
            );
            assert_eq!(
                classify_mac_bundle(Some(Path::new("/Users/example/Applications/歇一会.app")), Some(home), true),
                (true, None)
            );
            assert_eq!(
                classify_mac_bundle(Some(Path::new("/Volumes/Little Lull/歇一会.app")), Some(home), true),
                (false, Some("move"))
            );
            assert_eq!(
                classify_mac_bundle(Some(Path::new("/Users/example/Downloads/歇一会.app")), Some(home), true),
                (false, Some("move"))
            );
            assert_eq!(
                classify_mac_bundle(
                    Some(Path::new("/private/var/folders/aa/bb/T/AppTranslocation/1234/d/歇一会.app")),
                    Some(home),
                    true
                ),
                (false, Some("move"))
            );
            assert_eq!(classify_mac_bundle(None, Some(home), true), (false, None));
        }

        #[test]
        fn detects_readonly_bundle_on_disk() {
            use std::os::unix::fs::PermissionsExt;
            let base = std::env::temp_dir().join(format!("eyecare-ro-test-{}", std::process::id()));
            let bundle = base.join("Test.app");
            let contents = bundle.join("Contents");
            let _ = std::fs::remove_dir_all(&base);
            std::fs::create_dir_all(&contents).unwrap();
            assert!(super::is_bundle_writable(&bundle));
            std::fs::set_permissions(&bundle, std::fs::Permissions::from_mode(0o555)).unwrap();
            assert!(!super::is_bundle_writable(&bundle));
            std::fs::set_permissions(&bundle, std::fs::Permissions::from_mode(0o755)).unwrap();
            assert!(super::is_bundle_writable(&bundle));
            let _ = std::fs::remove_dir_all(&base);
        }
    }
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
mod here {
    use super::{Answer, Info};

    #[derive(Default)]
    pub struct Found;
    pub const AFTER: &str = "--updated";

    #[tauri::command]
    pub fn update_info() -> Option<Info> {
        None
    }
    #[tauri::command]
    pub fn check_update() -> Option<Answer> {
        None
    }
    #[tauri::command]
    pub fn install_update() -> &'static str {
        "install"
    }
}

pub use here::*;
