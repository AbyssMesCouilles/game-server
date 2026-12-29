//! Journal du launcher et du jeu : de courtes lignes datées, deux fichiers d'un demi-mégaoctet au plus.
use std::{
    fs::{self, File, OpenOptions},
    io::Write,
    path::PathBuf,
    sync::Mutex,
};
use windows_sys::Win32::{Foundation::SYSTEMTIME, System::SystemInformation::GetLocalTime};

static OUT: Mutex<Option<File>> = Mutex::new(None);

pub fn folder() -> PathBuf {
    crate::dirs::get().own.join("journaux")
}

/// who : « launcher » ou « jeu » (deux processus, deux fichiers).
pub fn open(who: &str) {
    let dir = folder();
    if fs::create_dir_all(&dir).is_err() {
        return;
    }
    let path = dir.join(format!("{who}.log"));
    if fs::metadata(&path).is_ok_and(|m| m.len() > 512 * 1024) {
        let _ = fs::rename(&path, dir.join(format!("{who}.ancien.log")));
    }
    if let Ok(mut out) = OUT.lock() {
        *out = OpenOptions::new().create(true).append(true).open(path).ok();
    }
}

pub fn line(text: impl AsRef<str>) {
    let mut t: SYSTEMTIME = unsafe { std::mem::zeroed() };
    unsafe { GetLocalTime(&mut t) };
    if let Ok(mut out) = OUT.lock() {
        if let Some(f) = out.as_mut() {
            let _ = writeln!(
                f,
                "{:04}-{:02}-{:02} {:02}:{:02}:{:02}  {}",
                t.wYear,
                t.wMonth,
                t.wDay,
                t.wHour,
                t.wMinute,
                t.wSecond,
                text.as_ref()
            );
        }
    }
}

/// Dernières lignes d'un journal (diagnostic).
pub fn tail(who: &str, count: usize) -> Vec<String> {
    let text = fs::read(folder().join(format!("{who}.log")))
        .map(|b| String::from_utf8_lossy(&b).into_owned())
        .unwrap_or_default();
    let all: Vec<&str> = text.lines().collect();
    all[all.len().saturating_sub(count)..]
        .iter()
        .map(|s| s.to_string())
        .collect()
}
