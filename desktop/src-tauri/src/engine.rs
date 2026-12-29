//! VSync et moteur graphique du jeu : lus au lancement du jeu, car WebView2 ne les accepte qu'à son démarrage.
//! Fichier launcher.json partagé avec les anciennes versions du launcher.
use std::{fs, path::PathBuf, sync::Mutex};

fn path() -> PathBuf {
    crate::dirs::get().config.join("launcher.json")
}
/// Moteurs graphiques proposés (WebGL traduit par ANGLE vers l'API du système). « auto » = choix de WebView2 (Direct3D 11).
const APIS: [&str; 4] = ["d3d11", "d3d11on12", "vulkan", "gl"];

/// Réglages : VSync, moteur graphique et son essai (« new » choisi, « testing » lancé, vide = confirmé par le jeu).
pub struct Config {
    pub vsync: bool,
    pub api: String,
    pub trial: String,
}
pub fn read() -> Config {
    let v: serde_json::Value = fs::read_to_string(path())
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or(serde_json::Value::Null);
    let text = |key: &str| v.get(key).and_then(|x| x.as_str()).map(str::to_string);
    Config {
        vsync: v.get("vsync").and_then(|x| x.as_bool()).unwrap_or(true),
        api: text("api")
            .filter(|a| APIS.contains(&a.as_str()))
            .unwrap_or_else(|| "auto".into()),
        trial: text("trial").unwrap_or_default(),
    }
}
fn write(c: &Config) -> Result<(), String> {
    let p = path();
    if let Some(d) = p.parent() {
        fs::create_dir_all(d).map_err(|e| e.to_string())?;
    }
    fs::write(
        &p,
        serde_json::json!({ "vsync": c.vsync, "api": c.api, "trial": c.trial }).to_string(),
    )
    .map_err(|e| e.to_string())
}

/// Moteur abandonné : son dernier essai n'a jamais affiché le jeu.
static FELL: Mutex<Option<String>> = Mutex::new(None);
/// Au lancement du jeu : un moteur choisi est essayé une fois ; s'il n'a jamais confirmé l'affichage, retour à l'automatique.
pub fn start() -> Config {
    if let Some(api) = abandon() {
        *FELL.lock().unwrap_or_else(|e| e.into_inner()) = Some(api);
    }
    let mut c = read();
    if c.trial == "new" {
        c.trial = "testing".into();
        let _ = write(&c);
    }
    c
}
/// Abandonne un essai resté sans confirmation. Renvoie le moteur abandonné.
pub fn abandon() -> Option<String> {
    let mut c = read();
    if c.trial != "testing" {
        return None;
    }
    let api = std::mem::replace(&mut c.api, "auto".into());
    c.trial = String::new();
    let _ = write(&c);
    crate::log::line(format!("moteur {api} abandonné : aucune image"));
    Some(api)
}

#[tauri::command]
pub fn set_vsync(on: bool) -> Result<(), String> {
    let mut c = read();
    c.vsync = on;
    write(&c)
}
/// Moteur graphique choisi dans les paramètres, appliqué au prochain lancement du jeu. Il reste « à l'essai » tant que le
/// jeu n'a pas confirmé qu'il s'affiche (graphics_ok).
#[tauri::command]
pub fn set_graphics(api: String) -> Result<(), String> {
    let mut c = read();
    let new = if APIS.contains(&api.as_str()) {
        api
    } else {
        "auto".into()
    };
    if new == c.api && c.trial.is_empty() {
        return Ok(());
    }
    c.trial = if new == "auto" {
        String::new()
    } else {
        "new".into()
    };
    c.api = new;
    write(&c)
}
/// Le jeu s'affiche avec ce moteur : il est gardé.
#[tauri::command]
pub fn graphics_ok() -> Result<(), String> {
    let mut c = read();
    if c.trial.is_empty() {
        return Ok(());
    }
    c.trial = String::new();
    write(&c)
}
/// Moteur choisi, et s'il vient d'être abandonné (texte JSON lu par le jeu).
#[tauri::command]
pub fn graphics_info() -> String {
    let c = read();
    let fell = FELL.lock().unwrap_or_else(|e| e.into_inner()).clone();
    serde_json::json!({ "api": c.api, "vsync": c.vsync, "fellBack": fell }).to_string()
}
