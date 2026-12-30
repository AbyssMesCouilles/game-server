//! PROTOTYPE - launcher PC (Tauri 2). Un seul .exe, deux processus : le launcher, et le jeu lancé avec --game.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{json, Value};
use std::{
    fs,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder, Wry};

mod cpu;
mod dirs;
mod engine;
mod fault;
mod feed;
mod fetch;
mod game;
mod library;
mod log;
mod mount;
mod prefs;
mod shell;
mod status;
mod storage;
mod sys;
#[cfg(all(test, feature = "launcher-test"))]
mod tests;
mod transport;
use library::Library;

pub const VERSION: &str = env!("CARGO_PKG_VERSION");

fn has_arg(name: &str) -> bool {
    std::env::args().skip(1).any(|a| a == name)
}
/// Ouvert par Windows au démarrage : pas de fenêtre, seulement l'icône près de l'horloge.
pub fn discreet_start() -> bool {
    has_arg("--background")
}
pub fn tray_wanted() -> bool {
    prefs::get().close_to_tray || discreet_start()
}
/// Réglages du moteur d'affichage ajoutés pendant les essais (muet, port de contrôle). Vide dans la version publiée.
pub fn test_args(who: &str) -> String {
    if !cfg!(feature = "launcher-test") {
        return String::new();
    }
    let more = std::env::var(format!("PROTOTYPE_TEST_{who}")).unwrap_or_default();
    format!(" --mute-audio {more}")
}
/// Essais : fenêtre hors de l'écran, sans prendre la main, et jamais le profil du joueur.
pub fn offstage<'a, M: Manager<Wry>>(
    win: WebviewWindowBuilder<'a, Wry, M>,
    who: &str,
) -> WebviewWindowBuilder<'a, Wry, M> {
    let win = win
        .fullscreen(false)
        .maximized(false)
        .focused(false)
        .skip_taskbar(true)
        .visible(false);
    if who == "jeu" {
        win.data_directory(dirs::get().local.clone())
    } else {
        win
    }
}
/// Windows ramène à l'écran une fenêtre créée dehors : elle naît cachée, puis elle est déplacée et montrée sans être activée.
pub fn send_offstage(win: &tauri::WebviewWindow) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER, SWP_SHOWWINDOW,
    };
    let Ok(hwnd) = win.hwnd() else { return };
    let flags = SWP_NOACTIVATE | SWP_NOSIZE | SWP_NOZORDER;
    unsafe {
        SetWindowPos(hwnd.0 as _, std::ptr::null_mut(), -9000, -9000, 0, 0, flags);
        SetWindowPos(hwnd.0 as _, std::ptr::null_mut(), -9000, -9000, 0, 0, flags | SWP_SHOWWINDOW);
    }
}

// ---------- Commandes communes ----------
/// Relance du jeu (nouveau moteur graphique, VSync).
#[tauri::command]
fn restart_app(app: tauri::AppHandle) -> Result<(), String> {
    game::leave(&app, game::AGAIN)
}
#[tauri::command]
fn return_launcher(app: tauri::AppHandle) -> Result<(), String> {
    game::leave(&app, game::BACK)
}
/// Fermeture immédiate (bouton Quitter) : ne dépend pas du réseau ni de la page.
#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}
/// Cartes graphiques et mémoire vidéo utilisée par le jeu / en tout (paramètres graphiques).
#[tauri::command]
async fn gpu_info() -> String {
    let used = sys::vram_used();
    json!({
        "adapters": sys::adapters().into_iter().map(|(name, vram)| json!({ "name": name, "vram": vram })).collect::<Vec<_>>(),
        "game": used.map(|u| u.0), "used": used.map(|u| u.1),
    })
    .to_string()
}
/// Processeur détecté et cœurs choisis (affiché dans les paramètres).
#[tauri::command]
fn cpu_info() -> String {
    cpu::info()
}

/// « Jouer » demandé depuis l'horloge ou par une relance, avant que la page soit prête.
static PLAY: AtomicBool = AtomicBool::new(false);
/// Tout ce qu'il faut à la page pour son premier affichage, sans réseau.
#[tauri::command]
async fn boot(app: tauri::AppHandle) -> Value {
    let a = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let e = engine::read();
        json!({
            "version": VERSION,
            "test": cfg!(feature = "launcher-test"),
            "feed": feed::cached(),
            "prefs": prefs::get(),
            "links": shell::links(),
            "game": a.state::<game::Session>().view(),
            "engine": { "api": e.api, "vsync": e.vsync, "trial": e.trial },
            "busy": library::state(&a).is_busy(),
            "play": PLAY.swap(false, Ordering::Relaxed),
        })
    })
    .await
    .unwrap_or(Value::Null)
}

/// Ce que partagent le launcher et le jeu. Les autorisations de chaque fenêtre sont dans capabilities/.
pub fn builder(lib: Arc<Library>) -> tauri::Builder<Wry> {
    tauri::Builder::default()
        .manage(lib)
        .manage(game::Session::default())
        .register_uri_scheme_protocol("saison", |_, req| {
            let found = feed::serve(req.uri().path());
            let (status, (body, mime)) = match found {
                Some(f) => (200, f),
                None => (404, (Vec::new(), "text/plain")),
            };
            // l'adresse contient l'empreinte de l'image : elle ne change jamais
            tauri::http::Response::builder()
                .status(status)
                .header("Content-Type", mime)
                .header("Access-Control-Allow-Origin", "*")
                .header("Cache-Control", "max-age=31536000, immutable")
                .body(body)
                .unwrap_or_default()
        })
        .invoke_handler(tauri::generate_handler![
            boot,
            engine::set_vsync,
            engine::set_graphics,
            engine::graphics_ok,
            engine::graphics_info,
            restart_app,
            return_launcher,
            quit_app,
            cpu_info,
            gpu_info,
            library::library,
            library::library_stop,
            library::stage_content,
            game::play_installed,
            feed::season_refresh,
            status::server_status,
            status::diagnostic,
            shell::set_link,
            shell::open_place,
            shell::cache_size,
            shell::clear_cache,
            shell::set_prefs,
            storage::drive_list,
            storage::choose_folder
        ])
}

// ---------- Fenêtre du launcher ----------
/// Montre la fenêtre du launcher, ou la crée. play : lance aussi le jeu. À appeler depuis n'importe où.
pub fn open_window(app: &tauri::AppHandle, play: bool) {
    let app = app.clone();
    // créer une fenêtre depuis un événement bloquerait WebView2 : toujours dans un fil à part
    std::thread::spawn(move || {
        static ONE: Mutex<()> = Mutex::new(());
        let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(w) = app.get_webview_window("launcher") {
            if !cfg!(feature = "launcher-test") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
            if play {
                let _ = app.emit("play", ());
            }
            return;
        }
        if play {
            PLAY.store(true, Ordering::Relaxed);
        }
        if let Err(e) = build_window(&app) {
            log::line(format!("fenêtre : {e}"));
            alert("La fenêtre n’a pas pu s’ouvrir. Vérifie que Microsoft Edge WebView2 est installé, puis réessaie.");
            app.exit(1);
        }
    });
}
fn build_window(app: &tauri::AppHandle) -> tauri::Result<()> {
    let p = prefs::get();
    let (r, g, b) = feed::sky(prefs::night());
    let args = format!(
        "--disable-features=msWebOOUI,msPdfOOUI --autoplay-policy=no-user-gesture-required{}",
        test_args("LAUNCHER")
    );
    let mut win = WebviewWindowBuilder::new(app, "launcher", WebviewUrl::App("index.html".into()))
        .title("PROTOTYPE Launcher")
        .background_color(tauri::window::Color(r, g, b, 255))
        .decorations(false)
        .shadow(true)
        .inner_size(p.width, p.height)
        .min_inner_size(960.0, 600.0)
        .maximized(p.maximized)
        .disable_drag_drop_handler()
        // profil séparé : le launcher et le jeu gardent chacun leur moteur et ses réglages
        .data_directory(dirs::get().own.join("vue"))
        .additional_browser_args(&args);
    if cfg!(feature = "launcher-test") {
        win = offstage(win, "launcher");
    } else {
        win = win.center().prevent_overflow();
    }
    let win = win.build()?;
    if cfg!(feature = "launcher-test") {
        send_offstage(&win);
    }
    shell::dress_window(&win);
    let (w, size) = (win.clone(), Mutex::new(None));
    win.on_window_event(move |event| match event {
        tauri::WindowEvent::Resized(s) if s.width > 0 && !w.is_minimized().unwrap_or(false) => {
            let max = w.is_maximized().unwrap_or(false);
            let s = s.to_logical::<f64>(w.scale_factor().unwrap_or(1.0));
            let mut last = size.lock().unwrap_or_else(|e| e.into_inner());
            // agrandie : on garde la taille d'avant pour le jour où elle sera réduite
            let normal = last.map_or((p.width, p.height), |(a, b, _)| (a, b));
            let (a, b) = if max { normal } else { (s.width, s.height) };
            *last = Some((a, b, max));
        }
        tauri::WindowEvent::CloseRequested { api, .. } => {
            let lib = library::state(w.app_handle());
            if lib.writing.load(Ordering::Relaxed) && !tray_wanted() {
                api.prevent_close();
                let _ = w.emit("close-blocked", ());
            }
        }
        tauri::WindowEvent::Destroyed => {
            if let Some((a, b, max)) = *size.lock().unwrap_or_else(|e| e.into_inner()) {
                prefs::patch(&json!({ "width": a, "height": b, "maximized": max }));
            }
        }
        _ => {}
    });
    Ok(())
}
fn alert(text: &str) {
    use transport::wide;
    use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONINFORMATION};
    log::line(text);
    if cfg!(feature = "launcher-test") {
        return;
    }
    unsafe {
        MessageBoxW(
            std::ptr::null_mut(),
            wide(text).as_ptr(),
            wide("PROTOTYPE Launcher").as_ptr(),
            MB_ICONINFORMATION,
        );
    }
}

// ---------- Une seule ouverture à la fois ----------
const WAKE: &str = if cfg!(feature = "launcher-test") {
    "Local\\PROTOTYPE-Launcher-Test"
} else {
    "Local\\PROTOTYPE-Launcher"
};
/// Un launcher est déjà ouvert (peut-être rangé près de l'horloge) : il se montre, et celui-ci s'arrête.
fn wake_other() -> bool {
    use windows_sys::Win32::{
        Foundation::CloseHandle,
        System::Threading::{OpenEventW, SetEvent, EVENT_MODIFY_STATE},
        UI::WindowsAndMessaging::{AllowSetForegroundWindow, ASFW_ANY},
    };
    unsafe {
        let event = OpenEventW(EVENT_MODIFY_STATE, 0, transport::wide(WAKE).as_ptr());
        if event.is_null() {
            return false;
        }
        AllowSetForegroundWindow(ASFW_ANY);
        let ok = SetEvent(event) != 0;
        CloseHandle(event);
        ok
    }
}
fn listen_others(app: &tauri::AppHandle) {
    use windows_sys::Win32::System::Threading::{CreateEventW, WaitForSingleObject, INFINITE};
    let app = app.clone();
    std::thread::spawn(move || unsafe {
        let event = CreateEventW(std::ptr::null(), 0, 0, transport::wide(WAKE).as_ptr());
        if event.is_null() {
            return;
        }
        while WaitForSingleObject(event, INFINITE) == 0 {
            open_window(&app, false);
        }
    });
}

// ---------- Mises à jour ----------
/// Vrai si la version a est plus récente que b (« 0.10.0 » après « 0.9.2 »).
fn newer(a: &str, b: &str) -> bool {
    let parts = |v: &str| v.split('.').map(|n| n.parse().unwrap_or(0)).collect::<Vec<u32>>();
    parts(a) > parts(b)
}
/// Le remplacement est réservé aux octets vérifiés via le catalogue du launcher.
/// (Windows permet de renommer un .exe en cours d'utilisation ; l'ancien est effacé au démarrage suivant.)
pub fn replace_launcher(app: &tauri::AppHandle, data: &[u8]) -> Result<(), String> {
    if data.len() < 500_000 || !data.starts_with(b"MZ") {
        return Err("fichier de mise à jour invalide".into());
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let pid = std::process::id();
    let new = exe.with_extension(format!("exe.prototype-{pid}.new"));
    let old = exe.with_extension(format!("exe.prototype-{pid}.previous"));
    if old.exists() {
        return Err("Mise à jour précédente toujours en cours.".into());
    }
    library::save(&new, data).map_err(String::from)?;
    fs::rename(&exe, &old).map_err(|e| {
        let _ = fs::remove_file(&new);
        format!("remplacement impossible : {e}")
    })?;
    if let Err(e) = fs::rename(&new, &exe) {
        let _ = fs::rename(&old, &exe);
        return Err(format!("remplacement impossible : {e}"));
    }
    // mis à jour sans fenêtre : il revient sans fenêtre
    let quiet = app.get_webview_window("launcher").is_none();
    if let Err(e) = sys::relaunch(app, if quiet { &["--background"] } else { &[] }) {
        let _ = fs::rename(&old, &exe);
        return Err(e);
    }
    Ok(())
}
/// Launcher rangé près de l'horloge : garde la saison et le jeu à jour. Fenêtre ouverte : c'est la page qui s'en occupe.
fn upkeep(app: tauri::AppHandle) {
    std::thread::sleep(Duration::from_secs(20));
    loop {
        let idle = app.get_webview_window("launcher").is_none()
            && !app.state::<game::Session>().active();
        if idle {
            let _ = tauri::async_runtime::block_on(feed::season_refresh(app.clone()));
            if prefs::get().auto_update {
                if let Err(e) = update_all(&app) {
                    log::line(format!("mise à jour discrète : {}", e.text));
                }
            }
        }
        std::thread::sleep(Duration::from_secs(3 * 3600));
    }
}
fn update_all(app: &tauri::AppHandle) -> fault::Result<()> {
    library::act(app, "check", Vec::new(), String::new())?;
    let lib = library::state(app);
    let (cfg, Some(cat)) = (lib.load()?, lib.last_catalog()) else {
        return Ok(());
    };
    if cfg.packs.iter().any(|(id, p)| cat.packs.get(id) != Some(p)) {
        // un module retiré du catalogue ne doit pas bloquer la mise à jour des autres
        let ids = cfg.packs.keys().chain(cfg.pending.keys());
        let ids = ids.filter(|id| cat.packs.contains_key(*id)).cloned().collect();
        library::act(app, "install", ids, cfg.parent.to_string_lossy().into_owned())?;
    }
    if let Some(p) = cat.launcher.filter(|p| newer(&p.version, VERSION)) {
        if p.sha != prefs::get().tried {
            prefs::patch(&json!({ "tried": p.sha }));
            library::act(app, "update_launcher", Vec::new(), String::new())?;
        }
    }
    Ok(())
}

fn main() {
    // relance : l'ancien launcher et son WebView2 doivent être fermés avant de démarrer le nouveau
    sys::wait_previous();
    let context = tauri::generate_context!();
    let args: Vec<String> = std::env::args().collect();
    if args.get(1).is_some_and(|a| a == "--game") {
        return game::run(context);
    }
    let after = args.iter().position(|a| a == "--after");
    let after = after.and_then(|i| args.get(i + 1)?.parse::<u32>().ok());
    if let (Ok(exe), Some(pid)) = (std::env::current_exe(), after) {
        let _ = fs::remove_file(exe.with_extension(format!("exe.prototype-{pid}.previous")));
    }
    if after.is_none() && wake_other() {
        return;
    }
    log::open("launcher");
    log::line(format!("launcher {VERSION}"));
    let patience = Duration::from_secs(if after.is_some() { 10 } else { 1 });
    let lib = match Library::new().and_then(|l| l.acquire(patience).map(|_| l)) {
        Ok(l) => Arc::new(l),
        Err(e) => return alert(&e.text),
    };
    let app = builder(lib)
        .setup(|app| {
            let app = app.handle();
            listen_others(app);
            shell::sync_tray(app, tray_wanted());
            if !discreet_start() {
                open_window(app, has_arg("--play"));
            }
            let a = app.clone();
            std::thread::spawn(move || upkeep(a));
            Ok(())
        })
        .build(context);
    match app {
        Ok(app) => app.run(|app, event| {
            // sans code : la dernière fenêtre vient de se fermer. Le launcher reste pour la partie en cours ou l'horloge.
            if let tauri::RunEvent::ExitRequested { api, code: None, .. } = event {
                if app.state::<game::Session>().active() || tray_wanted() {
                    api.prevent_exit();
                }
            }
        }),
        Err(e) => alert(&format!("PROTOTYPE n’a pas pu s’ouvrir · {e}")),
    }
}
