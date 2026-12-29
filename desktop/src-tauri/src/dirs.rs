//! Dossiers du launcher. En mode test, tout est rangé à côté de l'exécutable de test, jamais dans le profil du joueur.
use std::{
    path::{Path, PathBuf},
    sync::OnceLock,
};
use windows::{
    core::GUID,
    Win32::{System::Com::CoTaskMemFree, UI::Shell::*},
};

const ID: &str = "ch.prototype.game";

pub struct Dirs {
    /// Réglages et index d'installation : mêmes fichiers depuis la 0.3.0.
    pub config: PathBuf,
    /// Profil du jeu (compte, réglages) et dossier d'installation proposé.
    pub local: PathBuf,
    /// Ce qui n'appartient qu'au launcher : saison en cache, icônes, journaux, son propre profil d'affichage.
    pub own: PathBuf,
    /// Copie stable du launcher : la cible des raccourcis.
    pub programs: PathBuf,
    pub desktop: PathBuf,
    pub start_menu: PathBuf,
    /// Raccourcis épinglés à la barre des tâches.
    pub pins: PathBuf,
}

fn known(id: &GUID) -> PathBuf {
    unsafe {
        SHGetKnownFolderPath(id, KF_FLAG_DEFAULT, None)
            .map(|p| {
                let path = PathBuf::from(p.to_string().unwrap_or_default());
                CoTaskMemFree(Some(p.0.cast()));
                path
            })
            .unwrap_or_default()
    }
}

pub fn get() -> &'static Dirs {
    static DIRS: OnceLock<Dirs> = OnceLock::new();
    DIRS.get_or_init(|| {
        if cfg!(feature = "launcher-test") {
            let base = std::env::current_exe()
                .ok()
                .and_then(|p| p.parent().map(Path::to_path_buf))
                .unwrap_or_default()
                .join("testconfig");
            return Dirs {
                local: base.join("library"),
                own: base.join("launcher"),
                programs: base.join("programs"),
                desktop: base.join("bureau"),
                start_menu: base.join("menu"),
                pins: base.join("epingles"),
                config: base,
            };
        }
        let roaming = known(&FOLDERID_RoamingAppData);
        let local = known(&FOLDERID_LocalAppData);
        Dirs {
            own: local.join(ID).join("launcher"),
            programs: local.join("Programs").join("PROTOTYPE"),
            desktop: known(&FOLDERID_Desktop),
            start_menu: known(&FOLDERID_Programs),
            pins: roaming
                .join("Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar"),
            config: roaming.join(ID),
            local: local.join(ID),
        }
    })
}

pub fn home() -> String {
    std::env::var("USERPROFILE").unwrap_or_default()
}
/// Chemin sans le nom du compte Windows, pour les journaux et le diagnostic partagés.
pub fn discreet(path: &Path) -> String {
    let text = path.to_string_lossy().to_string();
    let home = home();
    if home.len() > 3 && text.to_lowercase().starts_with(&home.to_lowercase()) {
        return format!("%USERPROFILE%{}", &text[home.len()..]);
    }
    text
}
