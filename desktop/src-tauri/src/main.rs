// PROTOTYPE - lanceur PC (Tauri). Le jeu tourne dans WebView2 avec accélération GPU.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")] // pas de console noire

use std::fs;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

mod cpu;

/// Fichier de réglages du lanceur (lu AVANT de créer la fenêtre : la VSync se règle au démarrage du moteur).
fn config_path(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("launcher.json"))
}

#[tauri::command]
fn set_vsync(app: tauri::AppHandle, on: bool) -> Result<(), String> {
    let p = config_path(&app).ok_or("dossier de configuration introuvable")?;
    if let Some(d) = p.parent() { fs::create_dir_all(d).map_err(|e| e.to_string())?; }
    fs::write(&p, format!("{{\"vsync\":{}}}", on)).map_err(|e| e.to_string())
}

#[tauri::command]
fn restart_app(app: tauri::AppHandle) {
    app.restart();
}

/// Processeur détecté et cœurs choisis (affiché dans les paramètres).
#[tauri::command]
fn cpu_info() -> String { cpu::info() }

/// Fermeture immédiate du jeu (bouton Quitter) : ne dépend pas du réseau ni de la page.
#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![set_vsync, restart_app, quit_app, cpu_info])
        .setup(|app| {
            let vsync = config_path(app.handle())
                .and_then(|p| fs::read_to_string(p).ok())
                .map(|s| !s.contains("false"))
                .unwrap_or(true);
            // fond par défaut de WebView2 sombre : plus de flash blanc pendant le passage lanceur → jeu
            std::env::set_var("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "FF07090C");
            let mut args = String::from(
                "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion \
                 --ignore-gpu-blocklist --enable-gpu-rasterization --enable-zero-copy \
                 --disable-background-timer-throttling --disable-renderer-backgrounding \
                 --disable-backgrounding-occluded-windows --force_high_performance_gpu",
            );
            if !vsync {
                // VSync coupée : images illimitées (la limite de FPS du jeu s'applique ensuite)
                args.push_str(" --disable-gpu-vsync --disable-frame-rate-limit");
            }
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("PROTOTYPE")
                .background_color(tauri::window::Color(7, 9, 12, 255)) // fenêtre noire dès l'ouverture (plus d'écran blanc)
                .inner_size(1600.0, 900.0)
                .min_inner_size(1024.0, 600.0)
                .center()
                .fullscreen(true)
                .resizable(true)
                .focused(true)
                .disable_drag_drop_handler()
                .background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled)
                .additional_browser_args(&args)
                .build()?;
            cpu::start(); // priorité, pas d'économie d'énergie, meilleurs cœurs (en arrière-plan)
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("impossible de lancer PROTOTYPE");
}
