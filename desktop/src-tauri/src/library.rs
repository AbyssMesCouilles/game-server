use crate::{
    mount::{Files, PREFIX},
    storage,
    transport::download,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeMap,
    fs::{self, File, OpenOptions},
    io::Write,
    os::windows::fs::OpenOptionsExt,
    path::{Path, PathBuf},
    sync::{Arc, Mutex, OnceLock},
    time::Instant,
};
use tauri::{Emitter, Manager};
const IDS: [&str; 6] = [
    "base",
    "escalade",
    "dance",
    "temporary",
    "decharge",
    "effects",
];
type Result<T> = std::result::Result<T, String>;
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Pack {
    size: usize,
    sha: String,
    #[serde(default)]
    version: String,
}
#[derive(Default, Serialize, Deserialize)]
struct Catalog {
    format: u32,
    version: String,
    build: String,
    packs: BTreeMap<String, Pack>,
    launcher: Option<Pack>,
}
#[derive(Default, Serialize, Deserialize)]
struct Installed {
    parent: PathBuf,
    version: String,
    build: String,
    packs: BTreeMap<String, Pack>,
    pending: BTreeMap<String, Pack>,
}
pub struct Library {
    config: PathBuf,
    default: PathBuf,
    pub files: OnceLock<Files>,
    busy: Mutex<()>,
    _lock: File,
}
fn err(e: std::io::Error) -> String {
    format!("Accès au disque impossible · {e}")
}
fn digest(data: &[u8]) -> String {
    Sha256::digest(data)
        .iter()
        .map(|n| format!("{n:02x}"))
        .collect()
}
fn pack_valid(id: &str, p: &Pack) -> bool {
    IDS.contains(&id)
        && p.size > 0
        && p.size <= 512 * 1024 * 1024
        && p.sha.len() == 64
        && p.sha.bytes().all(|n| n.is_ascii_hexdigit())
}
fn name(dir: &Path, id: &str, p: &Pack) -> PathBuf {
    dir.join(format!("{id}-{}.ptp", p.sha))
}
fn staged(dir: &Path, id: &str, p: &Pack) -> PathBuf {
    name(dir, id, p).with_extension("pending")
}
fn verify(path: &Path, p: &Pack) -> Option<Vec<u8>> {
    let m = fs::symlink_metadata(path).ok()?;
    if !m.is_file() || m.len() != p.size as u64 {
        return None;
    }
    let data = fs::read(path).ok()?;
    (digest(&data) == p.sha).then_some(data)
}
fn save(path: &Path, buf: &[u8]) -> Result<()> {
    let temp = path.with_extension(format!("part-{}", std::process::id()));
    let mut f = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&temp)
        .map_err(err)?;
    let result = f.write_all(buf).and_then(|_| f.sync_all());
    drop(f);
    result.and_then(|_| fs::rename(&temp, path)).map_err(|e| {
        let _ = fs::remove_file(&temp);
        err(e)
    })
}
fn remote() -> Result<Catalog> {
    let data = download("/pc/manifest.json", 128 * 1024, |_| {})?;
    let c: Catalog =
        serde_json::from_slice(&data).map_err(|_| "Catalogue de mise à jour illisible")?;
    if c.format != 1
        || c.packs.len() != IDS.len()
        || c.packs.iter().any(|(id, p)| !pack_valid(id, p))
    {
        return Err("Catalogue incompatible, vérifie la version du lanceur.".into());
    }
    Ok(c)
}
fn get_pack(
    app: &tauri::AppHandle,
    id: &str,
    p: &Pack,
    done: usize,
    total: usize,
) -> Result<Vec<u8>> {
    let mut last = Instant::now();
    let path = if id == "launcher" {
        format!("/download/PrototypeLauncher.exe?v={}", p.sha)
    } else {
        format!("/pc/{id}.ptp?v={}", p.sha)
    };
    let data = download(&path, p.size, |n| {
        if last.elapsed().as_millis() >= 70 || n == p.size {
            let _ = app.emit("pc-progress", json!({"id":id,"bytes":done+n,"total":total}));
            last = Instant::now();
        }
    })?;
    if data.len() != p.size || digest(&data) != p.sha {
        return Err("Téléchargement incomplet ou modifié. Relance la vérification.".into());
    }
    Ok(data)
}
fn cleanup(old: &Installed, new: &Installed) -> Result<()> {
    if old.parent.as_os_str().is_empty() {
        return Ok(());
    }
    let dir = storage::install_dir(&old.parent)?;
    // Une différence de casse ou une jonction peut désigner le même dossier.
    let same = old.parent == new.parent
        || storage::install_dir(&new.parent).ok().is_some_and(|d| {
            fs::canonicalize(&dir)
                .ok()
                .is_some_and(|a| fs::canonicalize(d).is_ok_and(|b| a == b))
        });
    for (id, p, pending) in old
        .packs
        .iter()
        .map(|(i, p)| (i, p, false))
        .chain(old.pending.iter().map(|(i, p)| (i, p, true)))
    {
        if same
            && (if pending {
                new.pending.get(id)
            } else {
                new.packs.get(id)
            }) == Some(p)
        {
            continue;
        }
        let file = if pending {
            staged(&dir, id, p)
        } else {
            name(&dir, id, p)
        };
        if let Err(e) = fs::remove_file(&file) {
            if e.kind() != std::io::ErrorKind::NotFound {
                return Err(err(e));
            }
        }
    }
    Ok(())
}
// Un seul lanceur peut toucher à la bibliothèque pour un profil Windows.
impl Library {
    pub fn new(app: &tauri::AppHandle) -> Result<Self> {
        let mut home = app.path().app_config_dir().map_err(|e| e.to_string())?;
        let mut default = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
        if cfg!(feature = "launcher-test") {
            home = std::env::current_exe()
                .map_err(err)?
                .parent()
                .ok_or("Dossier de test absent")?
                .join("testconfig");
            default = home.join("library");
        }
        fs::create_dir_all(&home).map_err(err)?;
        let lock = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(false)
            .share_mode(0)
            .open(home.join("library.lock"))
            .map_err(|e| {
                if e.raw_os_error() == Some(32) {
                    "PROTOTYPE est déjà ouvert. Ferme le jeu avant de modifier les contenus.".into()
                } else {
                    err(e)
                }
            })?;
        Ok(Self {
            config: home.join("installed-v1.json"),
            default,
            files: OnceLock::new(),
            busy: Mutex::new(()),
            _lock: lock,
        })
    }
    fn load(&self) -> Result<Installed> {
        let data = match fs::read(&self.config) {
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Installed::default()),
            Err(e) => return Err(err(e)),
            Ok(b) => b,
        };
        let cfg: Installed = serde_json::from_slice(&data)
            .map_err(|_| "Index local illisible. Aucun fichier supprimé.")?;
        if cfg
            .packs
            .iter()
            .chain(&cfg.pending)
            .any(|(id, p)| !pack_valid(id, p))
        {
            return Err("Index de contenu invalide".into());
        }
        Ok(cfg)
    }
    fn store(&self, cfg: &Installed) -> Result<()> {
        save(
            &self.config,
            &serde_json::to_vec(cfg).map_err(|e| e.to_string())?,
        )
    }
    pub fn is_busy(&self) -> bool {
        self.busy.try_lock().is_err()
    }
    fn closed(&self) -> Result<()> {
        if self.files.get().is_some() || crate::sys::other_game() {
            return Err("Ferme d’abord PROTOTYPE avant de modifier l’installation.".into());
        }
        Ok(())
    }
    fn report(&self, cfg: &Installed, catalog: Option<&Catalog>) -> Result<Value> {
        let mut damaged = Vec::new();
        let mut used = 0u64;
        let mut pending = 0u64;
        if !cfg.parent.as_os_str().is_empty() {
            let dir = storage::install_dir(&cfg.parent)?;
            for (id, p) in &cfg.packs {
                let path = name(&dir, id, p);
                used += fs::metadata(&path).map(|s| s.len()).unwrap_or(0);
                if verify(&path, p).is_none() {
                    damaged.push(id)
                }
            }
            for (id, p) in &cfg.pending {
                pending += fs::metadata(staged(&dir, id, p))
                    .map(|s| s.len())
                    .unwrap_or(0)
            }
        }
        Ok(
            json!({"installed":cfg,"catalog":catalog,"default":self.default,"damaged":damaged,"used":used,"pendingSize":pending,"running":self.closed().is_err()}),
        )
    }
    fn install(
        &self,
        app: &tauri::AppHandle,
        old: &Installed,
        ids: Vec<String>,
        parent: PathBuf,
        cat: &Catalog,
    ) -> Result<Installed> {
        self.closed()?;
        if !ids.iter().any(|i| i == "base") || ids.iter().any(|i| !cat.packs.contains_key(i)) {
            return Err("La base est obligatoire.".into());
        }
        let dir = storage::install_dir(&parent)?;
        fs::create_dir_all(&dir).map_err(err)?;
        let prev = if old.parent.as_os_str().is_empty() {
            None
        } else {
            Some(storage::install_dir(&old.parent)?)
        };
        let mut new = Installed {
            parent,
            version: cat.version.clone(),
            build: cat.build.clone(),
            ..Default::default()
        };
        let mut missing = Vec::new();
        for (id, p) in &cat.packs {
            if !ids.contains(id) {
                continue;
            }
            new.packs.insert(id.clone(), p.clone());
            if verify(&name(&dir, id, p), p).is_none() {
                missing.push((id, p))
            }
        }
        let total = missing.iter().map(|(_, p)| p.size).sum::<usize>();
        if storage::space(&dir)?.0 < total as u64 {
            return Err("Espace libre insuffisant pour cette installation.".into());
        }
        let mut created = Vec::new();
        let mut done = 0;
        let result = (|| {
            for (id, p) in missing {
                let to = name(&dir, id, p);
                let local = prev.as_ref().and_then(|d| {
                    if old.pending.get(id) == Some(p) {
                        verify(&staged(d, id, p), p)
                    } else if *d != dir {
                        verify(&name(d, id, p), p)
                    } else {
                        None
                    }
                });
                let content = if let Some(bytes) = local {
                    bytes
                } else {
                    get_pack(app, id, p, done, total)?
                };
                let fresh = !to.exists();
                save(&to, &content)?;
                if fresh {
                    created.push(to)
                }
                done += p.size;
            }
            self.closed()?;
            self.store(&new)
        })();
        if let Err(e) = result {
            for file in created {
                let _ = fs::remove_file(file);
            }
            return Err(e);
        }
        cleanup(old, &new)?;
        Ok(new)
    }
}

fn library_state(app: &tauri::AppHandle) -> Arc<Library> {
    app.state::<Arc<Library>>().inner().clone()
}
#[tauri::command]
pub async fn library(
    app: tauri::AppHandle,
    action: String,
    ids: Vec<String>,
    parent: String,
) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move || {
        let lib = library_state(&app);
        let _guard = lib
            .busy
            .try_lock()
            .map_err(|_| "Une opération est en cours.")?;
        let mut cfg = lib.load()?;
        if action == "local" {
            return lib.report(&cfg, None);
        }
        if action == "prune" {
            lib.closed()?;
            if !ids.iter().any(|id| id == "base")
                || ids
                    .iter()
                    .any(|id| !cfg.packs.contains_key(id) && !cfg.pending.contains_key(id))
            {
                return Err(
                    "La base est obligatoire. Reconnecte-toi pour ajouter des contenus.".into(),
                );
            }
            // Les retraits seuls restent disponibles sans connexion.
            let mut reduced = Installed {
                parent: cfg.parent.clone(),
                version: cfg.version.clone(),
                build: cfg.build.clone(),
                ..Default::default()
            };
            for id in ids {
                if let Some(p) = cfg.packs.get(&id) {
                    reduced.packs.insert(id, p.clone());
                } else if let Some(p) = cfg.pending.get(&id) {
                    reduced.pending.insert(id, p.clone());
                }
            }
            cleanup(&cfg, &reduced)?;
            lib.store(&reduced)?;
            return lib.report(&reduced, None);
        }
        if action == "remove" {
            lib.closed()?;
            let empty = Installed::default();
            cleanup(&cfg, &empty)?;
            lib.store(&empty)?;
            return lib.report(&empty, None);
        }
        let cat = remote()?;
        match action.as_str() {
            "check" => {}
            "install" => cfg = lib.install(&app, &cfg, ids, PathBuf::from(parent), &cat)?,
            "update_launcher" => {
                lib.closed()?;
                let p = cat
                    .launcher
                    .as_ref()
                    .filter(|p| pack_valid("base", p))
                    .ok_or("Mise à jour du lanceur indisponible")?;
                let body = get_pack(&app, "launcher", p, 0, p.size)?;
                lib.closed()?;
                crate::replace_launcher(&app, &body)?;
            }
            _ => return Err("Opération inconnue".into()),
        }
        lib.report(&cfg, Some(&cat))
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn stage_content(app: tauri::AppHandle, id: String) -> Result<()> {
    tauri::async_runtime::spawn_blocking(move || {
        let lib = library_state(&app);
        let _guard = lib
            .busy
            .try_lock()
            .map_err(|_| "Un téléchargement est en cours.")?;
        let mut cfg = lib.load()?;
        if lib.files.get().is_none()
            || !IDS.contains(&id.as_str())
            || id == "base"
            || cfg.packs.contains_key(&id)
        {
            return Err("Module indisponible".into());
        }
        let cat = remote()?;
        let p = &cat.packs[&id];
        let dir = storage::install_dir(&cfg.parent)?;
        if storage::space(&dir)?.0 < p.size as u64 {
            return Err("Espace insuffisant".into());
        }
        let path = staged(&dir, &id, p);
        let fresh = !path.exists();
        if verify(&path, p).is_none() {
            save(&path, &get_pack(&app, &id, p, 0, p.size)?)?
        }
        // Le paquet téléchargé n’est pas montable avant sa validation au prochain démarrage.
        cfg.pending.insert(id, p.clone());
        let result = lib.store(&cfg);
        if fresh && result.is_err() {
            let _ = fs::remove_file(path);
        }
        result
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn play_installed(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Result<()> {
    tauri::async_runtime::spawn_blocking(move||{
        let lib=library_state(&app);
        let _guard=lib.busy.try_lock().map_err(|_|"Une opération est en cours.")?;
        lib.closed()?;
        let cfg=lib.load()?;
        let cat=remote()?;
        if !cfg.packs.contains_key("base") || cfg.packs.iter().any(|(k,v)|cat.packs.get(k)!=Some(v)){return Err("Mets le jeu à jour avant de lancer.".into())}
        let mut data=Files::default();
        let dir=storage::install_dir(&cfg.parent)?;
        for (id,p) in &cfg.packs{
            let buf=verify(&name(&dir,id,p),p).ok_or("Un fichier est incomplet. Vérifie les mises à jour.")?;
            data.append(buf)?;
        }
        let sizes:BTreeMap<_,_>=cat.packs.iter().map(|(k,p)|(k,p.size)).collect();
        data.metadata(json!({"installed":cfg.packs.keys().collect::<Vec<_>>(),"pending":cfg.pending.keys().collect::<Vec<_>>(),"sizes":sizes}));
        lib.files.set(data).map_err(|_|"Le jeu tourne déjà")?;
        let _=window.set_title("PROTOTYPE");
        let _=window.set_fullscreen(true);
        crate::cpu::start();
        window.navigate(format!("{PREFIX}index.html?app=desktop&nosw").parse().map_err(|_|"Adresse incorrecte")?).map_err(|e|e.to_string())
    }).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub fn return_launcher(app: tauri::AppHandle) -> Result<()> {
    let lib = library_state(&app);
    let _guard = lib.busy.try_lock().map_err(|_| "Téléchargement en cours")?;
    crate::sys::relaunch(&app)
}
