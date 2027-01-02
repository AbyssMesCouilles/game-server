//! État du serveur (en ligne, délai, joueurs) et diagnostic à copier.
use crate::{
    dirs::{self, discreet},
    engine, feed, library, log, prefs, sys,
    transport::{wide, Http},
};
use serde_json::{json, Value};
use std::{fmt::Write, time::Instant};
use windows_sys::Win32::System::{
    Registry::{RegGetValueW, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ},
    SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX},
};

const PAGE: &str = "/launcher/status.json";

/// Le délai est mesuré sur une connexion déjà ouverte. Un serveur sans cette page est en ligne, joueurs inconnus.
fn ask() -> Value {
    let read = |http: &Http| match http.read(PAGE, 64 * 1024) {
        Ok(b) => Ok(serde_json::from_slice::<Value>(&b).unwrap_or(Value::Null)),
        Err(e) if e.code == "missing" => Ok(Value::Null),
        Err(e) => Err(e),
    };
    let measure = || {
        let http = Http::open(12000)?;
        read(&http)?;
        let start = Instant::now();
        read(&http).map(|v| (v, start.elapsed().as_millis() as u64))
    };
    match measure() {
        Ok((v, ping)) => json!({
            "ok": true, "ping": ping, "version": v["version"], "online": v["online"], "playing": v["playing"],
        }),
        Err(e) => json!({ "ok": false, "code": e.code, "text": e.text }),
    }
}
#[tauri::command]
pub async fn server_status() -> Value {
    tauri::async_runtime::spawn_blocking(ask)
        .await
        .unwrap_or_else(|_| json!({ "ok": false, "code": "unknown", "text": "" }))
}

fn windows_name(value: &str) -> String {
    let mut buf = [0u16; 128];
    let mut size = std::mem::size_of_val(&buf) as u32;
    let r = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            wide(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion").as_ptr(),
            wide(value).as_ptr(),
            RRF_RT_REG_SZ,
            std::ptr::null_mut(),
            buf.as_mut_ptr().cast(),
            &mut size,
        )
    };
    if r != 0 {
        return "?".into();
    }
    String::from_utf16_lossy(&buf[..buf.iter().position(|&c| c == 0).unwrap_or(0)])
}
pub fn memory() -> u64 {
    unsafe {
        let mut m: MEMORYSTATUSEX = std::mem::zeroed();
        m.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
        GlobalMemoryStatusEx(&mut m);
        m.ullTotalPhys >> 20
    }
}
/// Texte à coller dans un message : ni compte, ni nom d'utilisateur Windows.
fn describe(app: &tauri::AppHandle) -> String {
    let mut t = String::new();
    let (e, p) = (engine::read(), prefs::get());
    let _ = writeln!(t, "PROTOTYPE Launcher {}", crate::VERSION);
    let _ = writeln!(
        t,
        "Windows {} (version {})",
        windows_name("CurrentBuild"),
        windows_name("DisplayVersion")
    );
    let _ = writeln!(t, "WebView2 {}", tauri::webview_version().unwrap_or_else(|_| "absent".into()));
    let _ = writeln!(t, "Mémoire {} Mo · Processeur {}", memory(), crate::cpu::info());
    for (name, vram) in sys::adapters() {
        let _ = writeln!(t, "Carte graphique {name} · {} Mo", vram >> 20);
    }
    let _ = writeln!(t, "Moteur {} · VSync {} · essai « {} »", e.api, e.vsync, e.trial);
    let _ = writeln!(t, "En jeu : {} · horloge {} · limite {} Ko/s", p.on_play, p.close_to_tray, p.limit);
    let season = feed::cached().map(|f| f["season"]["id"].to_string());
    let _ = writeln!(t, "Saison en cache : {}", season.unwrap_or_else(|| "aucune".into()));
    match library::state(app).load() {
        Ok(cfg) => {
            let _ = writeln!(t, "Jeu {} dans {}", cfg.version, discreet(&cfg.parent));
            for (id, pack) in &cfg.packs {
                let _ = writeln!(t, "  {id} · {} Mo · {}", pack.size >> 20, &pack.sha[..8]);
            }
        }
        Err(e) => {
            let _ = writeln!(t, "Installation : {}", e.text);
        }
    }
    let s = ask();
    let _ = match s["ok"].as_bool() {
        Some(true) => writeln!(t, "Serveur en ligne · {} ms", s["ping"]),
        _ => writeln!(t, "Serveur : {}", s["text"].as_str().unwrap_or("?")),
    };
    let _ = writeln!(t, "Journaux : {}", discreet(&log::folder()));
    for who in ["launcher", "jeu"] {
        let _ = writeln!(t, "--- {who}");
        for line in log::tail(who, 25) {
            let _ = writeln!(t, "{line}");
        }
    }
    let home = dirs::home();
    if home.len() > 3 {
        t = t.replace(&home, "%USERPROFILE%");
    }
    t
}
#[tauri::command]
pub async fn diagnostic(app: tauri::AppHandle) -> String {
    tauri::async_runtime::spawn_blocking(move || describe(&app))
        .await
        .unwrap_or_default()
}
