//! Réglages propres au launcher. VSync et moteur graphique restent dans launcher.json, partagé avec les anciennes versions.
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{fs, path::PathBuf, sync::Mutex};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Prefs {
    /// Pendant la partie : « hide » (le launcher se range puis revient), « keep » (il reste ouvert), « quit » (tout se ferme avec le jeu).
    pub on_play: String,
    /// La croix range le launcher près de l'horloge.
    pub close_to_tray: bool,
    /// Mises à jour du jeu et du launcher sans rien demander.
    pub auto_update: bool,
    /// Limite de débit en Ko/s, 0 = aucune.
    pub limit: u32,
    /// Le jeu reste sur les meilleurs cœurs du processeur, lu au lancement du jeu (cpu.rs).
    pub best_cores: bool,
    /// Animations : « auto » (réglage de Windows), « full », « reduced ».
    pub motion: String,
    /// Ambiance : « auto » (mode sombre de Windows), « jour », « nuit ».
    pub theme: String,
    /// Dernière version dont les notes ont été ouvertes.
    pub seen: String,
    /// Empreinte de la dernière mise à jour du launcher essayée toute seule (jamais deux fois la même).
    pub tried: String,
    pub width: f64,
    pub height: f64,
    pub maximized: bool,
    /// Temps passé en jeu sur ce PC, en secondes.
    pub played: u64,
    /// Dossier et modules choisis pour une première installation pas encore terminée.
    pub folder: String,
    pub picks: Vec<String>,
}
impl Default for Prefs {
    fn default() -> Self {
        Self {
            on_play: "hide".into(),
            close_to_tray: false,
            auto_update: true,
            limit: 0,
            best_cores: true,
            motion: "auto".into(),
            theme: "auto".into(),
            seen: String::new(),
            tried: String::new(),
            width: 1280.0,
            height: 800.0,
            maximized: false,
            played: 0,
            folder: String::new(),
            picks: Vec::new(),
        }
    }
}
impl Prefs {
    /// Une valeur modifiée à la main ou venue d'une autre version ne doit jamais empêcher le launcher de s'ouvrir.
    fn tidy(mut self) -> Self {
        let d = Self::default();
        if !["hide", "keep", "quit"].contains(&self.on_play.as_str()) {
            self.on_play = d.on_play;
        }
        if !["auto", "full", "reduced"].contains(&self.motion.as_str()) {
            self.motion = d.motion;
        }
        if !["auto", "jour", "nuit"].contains(&self.theme.as_str()) {
            self.theme = d.theme;
        }
        self.limit = self.limit.min(1_000_000);
        if !(960.0..=8000.0).contains(&self.width) {
            self.width = d.width;
        }
        if !(600.0..=5000.0).contains(&self.height) {
            self.height = d.height;
        }
        self
    }
}

static NOW: Mutex<Option<Prefs>> = Mutex::new(None);
fn path() -> PathBuf {
    crate::dirs::get().config.join("preferences-v1.json")
}
pub fn get() -> Prefs {
    let mut now = NOW.lock().unwrap_or_else(|e| e.into_inner());
    now.get_or_insert_with(|| {
        fs::read(path())
            .ok()
            .and_then(|b| serde_json::from_slice::<Prefs>(&b).ok())
            .unwrap_or_default()
            .tidy()
    })
    .clone()
}
/// Ambiance à montrer maintenant : le choix du joueur, sinon le mode des applications de Windows.
pub fn night() -> bool {
    match get().theme.as_str() {
        "nuit" => true,
        "jour" => false,
        _ => crate::shell::windows_dark(),
    }
}
/// Change quelques réglages : les clés inconnues ou du mauvais type sont ignorées.
pub fn patch(change: &Value) -> Prefs {
    let old = get();
    let mut all = serde_json::to_value(&old).unwrap_or(Value::Null);
    if let (Some(all), Some(change)) = (all.as_object_mut(), change.as_object()) {
        for (key, value) in change {
            if all
                .get(key)
                .is_some_and(|v| std::mem::discriminant(v) == std::mem::discriminant(value))
            {
                all.insert(key.clone(), value.clone());
            }
        }
    }
    let new = serde_json::from_value::<Prefs>(all)
        .unwrap_or_else(|_| old.clone())
        .tidy();
    if new != old {
        let file = path();
        let temp = file.with_extension("tmp");
        let text = serde_json::to_string_pretty(&new).unwrap_or_default();
        if let Err(e) = fs::write(&temp, text).and_then(|_| fs::rename(&temp, &file)) {
            crate::log::line(format!("réglages non enregistrés : {e}"));
        }
        *NOW.lock().unwrap_or_else(|e| e.into_inner()) = Some(new.clone());
    }
    new
}
