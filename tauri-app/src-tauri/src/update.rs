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
        Some(Info { version: app.package_info().version.to_string(), installed, zip, found: found.version() })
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

#[cfg(not(target_os = "windows"))]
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
