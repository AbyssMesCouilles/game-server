// PROTOTYPE - lanceur PC (Tauri). Le jeu tourne dans WebView2 avec accélération GPU.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")] // pas de console noire

use std::fs;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

mod cpu;
mod library;
mod mount;
mod storage;
mod sys;
mod transport;
use library::{library, play_installed, return_launcher, stage_content};
use storage::{choose_folder, drive_list};

/// Fichier de réglages du lanceur (lu AVANT de créer la fenêtre : VSync et moteur graphique se règlent au démarrage du moteur).
fn config_path(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    if cfg!(feature = "launcher-test") {
        return Some(
            std::env::current_exe()
                .ok()?
                .parent()?
                .join("testconfig/launcher.json"),
        );
    }
    app.path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("launcher.json"))
}

/// Moteurs graphiques proposés (WebGL traduit par ANGLE vers l'API du système). « auto » = choix de WebView2 (Direct3D 11).
const APIS: [&str; 4] = ["d3d11", "d3d11on12", "vulkan", "gl"];

/// Réglages : VSync, moteur graphique et son essai (« new » choisi, « testing » lancé, vide = confirmé par le jeu).
struct Config {
    vsync: bool,
    api: String,
    trial: String,
}

fn read_config(app: &tauri::AppHandle) -> Config {
    let v: serde_json::Value = config_path(app)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or(serde_json::Value::Null);
    Config {
        vsync: v.get("vsync").and_then(|x| x.as_bool()).unwrap_or(true),
        api: v
            .get("api")
            .and_then(|x| x.as_str())
            .filter(|a| APIS.contains(a))
            .unwrap_or("auto")
            .to_string(),
        trial: v
            .get("trial")
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .to_string(),
    }
}

fn write_config(app: &tauri::AppHandle, c: &Config) -> Result<(), String> {
    let p = config_path(app).ok_or("dossier de configuration introuvable")?;
    if let Some(d) = p.parent() {
        fs::create_dir_all(d).map_err(|e| e.to_string())?;
    }
    fs::write(
        &p,
        serde_json::json!({ "vsync": c.vsync, "api": c.api, "trial": c.trial }).to_string(),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn set_vsync(app: tauri::AppHandle, on: bool) -> Result<(), String> {
    let mut c = read_config(&app);
    c.vsync = on;
    write_config(&app, &c)
}

/// Moteur graphique choisi dans les paramètres, appliqué au prochain lancement. Il reste « à l'essai » tant que le jeu
/// n'a pas confirmé qu'il s'affiche (graphics_ok) : sinon le lancement d'après revient au choix automatique.
#[tauri::command]
fn set_graphics(app: tauri::AppHandle, api: String) -> Result<(), String> {
    let mut c = read_config(&app);
    c.api = if APIS.contains(&api.as_str()) {
        api
    } else {
        "auto".into()
    };
    c.trial = if c.api == "auto" {
        String::new()
    } else {
        "new".into()
    };
    write_config(&app, &c)
}

/// Le jeu s'affiche avec ce moteur : il est gardé.
#[tauri::command]
fn graphics_ok(app: tauri::AppHandle) -> Result<(), String> {
    let mut c = read_config(&app);
    if c.trial.is_empty() {
        return Ok(());
    }
    c.trial = String::new();
    write_config(&app, &c)
}

/// Moteur choisi, et s'il vient d'être abandonné (le dernier essai n'a jamais affiché le jeu).
struct FellBack(Option<String>);
#[tauri::command]
fn graphics_info(app: tauri::AppHandle, fell: tauri::State<FellBack>) -> String {
    let c = read_config(&app);
    serde_json::json!({ "api": c.api, "fellBack": fell.0 }).to_string()
}

/// Relance du jeu (nouveau moteur graphique, VSync) : le nouveau lanceur attend que celui-ci soit complètement fermé.
#[tauri::command]
fn restart_app(app: tauri::AppHandle) -> Result<(), String> {
    sys::relaunch(&app)
}

/// Le remplacement est réservé aux octets vérifiés via le catalogue du lanceur.
/// (Windows permet de renommer un exécutable en cours d'utilisation ; l'ancien est effacé au démarrage suivant.)
fn replace_launcher(app: &tauri::AppHandle, data: &[u8]) -> Result<(), String> {
    if data.len() < 500_000 || !data.starts_with(b"MZ") {
        return Err("fichier de mise à jour invalide".into());
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    use std::io::Write;
    let pid = std::process::id();
    let new = exe.with_extension(format!("exe.prototype-{pid}.new"));
    let old = exe.with_extension(format!("exe.prototype-{pid}.previous"));
    if old.exists() {
        return Err("Mise à jour précédente toujours en cours.".into());
    }
    let mut f = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&new)
        .map_err(|e| e.to_string())?;
    let result = f.write_all(data).and_then(|_| f.sync_all());
    drop(f);
    if let Err(e) = result {
        let _ = fs::remove_file(&new);
        return Err(format!("Écriture impossible · {e}"));
    }
    fs::rename(&exe, &old).map_err(|e| {
        let _ = fs::remove_file(&new);
        format!("remplacement impossible : {e}")
    })?;
    if let Err(e) = fs::rename(&new, &exe) {
        let _ = fs::rename(&old, &exe);
        return Err(format!("remplacement impossible : {e}"));
    }
    if let Err(e) = sys::relaunch(&app) {
        let _ = fs::rename(&old, &exe);
        return Err(e);
    }
    Ok(())
}

/// Cartes graphiques (nom, mémoire vidéo) et mémoire vidéo utilisée par le jeu / en tout (paramètres graphiques).
#[tauri::command]
async fn gpu_info() -> String {
    let used = sys::vram_used();
    serde_json::json!({
        "adapters": sys::adapters().into_iter().map(|(name, vram)| serde_json::json!({ "name": name, "vram": vram })).collect::<Vec<_>>(),
        "game": used.map(|u| u.0), "used": used.map(|u| u.1),
    }).to_string()
}

/// Processeur détecté et cœurs choisis (affiché dans les paramètres).
#[tauri::command]
fn cpu_info() -> String {
    cpu::info()
}

/// Fermeture immédiate du jeu (bouton Quitter) : ne dépend pas du réseau ni de la page.
#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

fn main() {
    sys::wait_previous(); // relance : l'ancien lanceur et son WebView2 doivent être fermés avant de démarrer le nouveau
    let args: Vec<_> = std::env::args().collect();
    if args.get(1).map(String::as_str) == Some("--after") {
        if let (Ok(exe), Some(pid)) = (
            std::env::current_exe(),
            args.get(2).and_then(|p| p.parse::<u32>().ok()),
        ) {
            let _ = fs::remove_file(exe.with_extension(format!("exe.prototype-{pid}.previous")));
        }
    }
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            set_vsync,
            set_graphics,
            graphics_ok,
            graphics_info,
            restart_app,
            quit_app,
            cpu_info,
            gpu_info,
            library,
            stage_content,
            return_launcher,
            play_installed,
            drive_list,
            choose_folder
        ])
        .setup(|app| {
            let lib = match library::Library::new(app.handle()) {
                Ok(lib) => std::sync::Arc::new(lib),
                Err(message) => {
                    use transport::wide;
                    use windows_sys::Win32::UI::WindowsAndMessaging::{
                        MessageBoxW, MB_ICONINFORMATION,
                    };
                    unsafe {
                        MessageBoxW(
                            std::ptr::null_mut(),
                            wide(&message).as_ptr(),
                            wide("PROTOTYPE Launcher").as_ptr(),
                            MB_ICONINFORMATION,
                        );
                    }
                    app.handle().exit(0);
                    return Ok(());
                }
            };
            let mut conf = read_config(app.handle());
            // moteur graphique à l'essai : lancé une fois ; s'il n'a jamais confirmé l'affichage, retour à l'automatique
            let mut fell = None;
            if conf.trial == "testing" {
                fell = Some(conf.api.clone());
                conf.api = "auto".into();
                conf.trial = String::new();
                let _ = write_config(app.handle(), &conf);
            } else if conf.trial == "new" {
                conf.trial = "testing".into();
                let _ = write_config(app.handle(), &conf);
            }
            app.manage(FellBack(fell));
            let vsync = conf.vsync;
            // fond par défaut de WebView2 sombre : plus de flash blanc pendant le passage lanceur → jeu
            std::env::set_var("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "FF07090C");
            let mut args = String::from(
                "--disable-features=msWebOOUI,msPdfOOUI,CalculateNativeWinOcclusion \
                 --ignore-gpu-blocklist --enable-gpu-rasterization --enable-zero-copy \
                 --disable-background-timer-throttling --disable-renderer-backgrounding \
                 --disable-backgrounding-occluded-windows --force_high_performance_gpu \
                 --autoplay-policy=no-user-gesture-required",
            );
            if !vsync {
                // VSync coupée : images illimitées (la limite de FPS du jeu s'applique ensuite)
                args.push_str(" --disable-gpu-vsync --disable-frame-rate-limit");
            }
            if conf.api != "auto" {
                args.push_str(&format!(" --use-angle={}", conf.api));
            } // DirectX 12, Vulkan ou OpenGL
            app.manage(lib.clone());
            let win = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("PROTOTYPE Launcher")
                .background_color(tauri::window::Color(7, 9, 12, 255)) // fenêtre noire dès l'ouverture (plus d'écran blanc)
                .inner_size(1160.0, 760.0)
                .min_inner_size(920.0, 600.0)
                .center()
                .fullscreen(false)
                .resizable(true)
                .focused(true)
                .disable_drag_drop_handler()
                .background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled)
                .additional_browser_args(&args)
                .build()?;
            let guard = lib.clone();
            win.on_window_event(move |event| {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    if guard.files.get().is_none() && guard.is_busy() {
                        api.prevent_close();
                    }
                }
            });
            win.with_webview(move |webview| {
                if let Err(e) = mount::attach(webview, lib) {
                    eprintln!("Montage impossible : {e}")
                }
            })?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("impossible de lancer PROTOTYPE");
}
