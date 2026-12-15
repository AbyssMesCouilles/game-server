// PROTOTYPE - lanceur PC (Tauri). Le jeu tourne dans WebView2 avec accélération GPU.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")] // pas de console noire

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("impossible de lancer PROTOTYPE");
}
