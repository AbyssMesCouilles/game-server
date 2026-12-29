fn main() {
    // commandes du lanceur appelables depuis la page du jeu (chargée en ligne) : déclarées ici, autorisées dans capabilities/default.json
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&["set_vsync", "set_graphics", "graphics_ok", "graphics_info", "restart_app", "quit_app", "cpu_info", "gpu_info", "stage_content", "return_launcher", "boot", "library", "library_stop", "play_installed", "season_refresh", "server_status", "diagnostic", "set_link", "open_place", "cache_size", "clear_cache", "set_prefs", "drive_list", "choose_folder"])),
    )
    .expect("échec de la préparation du lanceur");
}
