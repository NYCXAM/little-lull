//! The picture of the week goes into the user's own Pictures folder, under a name nothing there has yet.
use crate::AppState;
use std::{
    fs::{create_dir_all, remove_file, OpenOptions},
    io::{ErrorKind, Write},
    path::{Path, PathBuf},
    process::Command,
};
use tauri::{
    ipc::{InvokeBody, Request},
    AppHandle, Manager, State,
};

/// The page sends the bytes of a PNG, and the name for it in a header.
#[tauri::command]
pub fn save_picture(app: AppHandle, state: State<AppState>, request: Request) -> Result<String, String> {
    let bytes = match request.body() {
        InvokeBody::Raw(bytes) => bytes.clone(),
        InvokeBody::Json(list) => serde_json::from_value(list.clone()).map_err(|e| e.to_string())?, // where the page cannot send bytes
    };
    let name = request.headers().get("name").and_then(|v| v.to_str().ok()).and_then(plain_name).ok_or("no name")?;
    if !bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("not a PNG".into());
    }
    let folder = app.path().picture_dir().map_err(|e| e.to_string())?;
    let path = write_new(&folder, name, &bytes).map_err(|e| e.to_string())?;
    let saved = path.file_name().unwrap_or_default().to_string_lossy().into_owned();
    *state.picture.lock().unwrap() = Some(path);
    Ok(saved)
}

/// Show the one saved last in Explorer or Finder.
#[tauri::command]
pub fn show_picture(state: State<AppState>) {
    let Some(path) = state.picture.lock().unwrap().clone() else { return };
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        let _ = Command::new("explorer").raw_arg(format!("/select,\"{}\"", path.display())).spawn();
    }
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg("-R").arg(&path).spawn();
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let _ = Command::new("xdg-open").arg(path.parent().unwrap_or(&path)).spawn();
}

/// `name` without its ending, if it is only that: no folders, nothing hidden.
fn plain_name(name: &str) -> Option<&str> {
    let stem = name.strip_suffix(".png")?;
    (!stem.is_empty() && stem.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')).then_some(stem)
}

/// Never over a file that is already there: the next one is called "name (2).png".
fn write_new(folder: &Path, stem: &str, bytes: &[u8]) -> std::io::Result<PathBuf> {
    create_dir_all(folder)?;
    for n in 1.. {
        let path = folder.join(if n == 1 { format!("{stem}.png") } else { format!("{stem} ({n}).png") });
        match OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(mut file) => {
                return match file.write_all(bytes) {
                    Ok(()) => Ok(path),
                    Err(e) => {
                        drop(file);
                        let _ = remove_file(&path); // half a picture is no use
                        Err(e)
                    }
                }
            }
            Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e),
        }
    }
    unreachable!()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_stay_in_the_folder() {
        assert_eq!(plain_name("little-lull-2026-12-28.png"), Some("little-lull-2026-12-28"));
        for bad in ["../x.png", "a/b.png", "a\\b.png", ".png", "x.exe", "a b.png", "C:x.png"] {
            assert_eq!(plain_name(bad), None, "{bad}");
        }
    }

    #[test]
    fn nothing_is_written_over() {
        let folder = std::env::temp_dir().join(format!("little-lull-picture-{}", std::process::id()));
        let first = write_new(&folder, "week", b"one").unwrap();
        let second = write_new(&folder, "week", b"two").unwrap();
        assert_eq!(second.file_name().unwrap(), "week (2).png");
        assert_eq!((std::fs::read(first).unwrap(), std::fs::read(second).unwrap()), (b"one".to_vec(), b"two".to_vec()));
        std::fs::remove_dir_all(folder).unwrap();
    }
}
