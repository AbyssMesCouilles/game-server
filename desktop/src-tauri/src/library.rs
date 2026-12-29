//! Bibliothèque : ce qui est installé, où, et comment le mettre à jour, le déplacer, le réparer ou le retirer.
//! L'index installed-v1.json garde le format de la 0.3.0 : on peut passer d'une version à l'autre sans rien perdre.
use crate::{
    dirs,
    fault::{fault, Fault, Result},
    fetch::{Fetch, Progress},
    log,
    mount::Files,
    storage,
    transport::Http,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeMap,
    fs::{self, File, OpenOptions},
    io::{Read, Write},
    os::windows::fs::OpenOptionsExt,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex, OnceLock,
    },
    time::{Duration, Instant},
};
use tauri::{Emitter, Manager};

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Pack {
    pub size: usize,
    pub sha: String,
    #[serde(default)]
    pub version: String,
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Catalog {
    format: u32,
    pub version: String,
    build: String,
    pub packs: BTreeMap<String, Pack>,
    pub launcher: Option<Pack>,
}
#[derive(Default, Serialize, Deserialize)]
pub struct Installed {
    pub parent: PathBuf,
    pub version: String,
    build: String,
    pub packs: BTreeMap<String, Pack>,
    pub pending: BTreeMap<String, Pack>,
}
pub struct Library {
    config: PathBuf,
    catalog: PathBuf,
    default: PathBuf,
    pub files: OnceLock<Files>,
    pub busy: Mutex<()>,
    /// « Pause » : l'opération s'arrête proprement, ce qui est téléchargé reste sur le disque.
    pub stop: AtomicBool,
    /// Le jeu lancé par ce launcher est ouvert.
    pub playing: AtomicBool,
    /// Fichiers en train de changer : la fenêtre demande avant de se fermer.
    pub writing: AtomicBool,
    /// Un seul launcher (ou le jeu qu'il a lancé) peut toucher à la bibliothèque.
    lock: Mutex<Option<File>>,
}

pub fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|n| format!("{n:02x}")).collect()
}
fn id_valid(id: &str) -> bool {
    id.len() <= 24
        && id.starts_with(|c: char| c.is_ascii_lowercase())
        && id
            .bytes()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'_' || c == b'-')
}
fn pack_valid(id: &str, p: &Pack) -> bool {
    id_valid(id)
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
/// Contrôle rapide : le fichier est là, avec la bonne taille.
fn present(path: &Path, p: &Pack) -> bool {
    fs::symlink_metadata(path).is_ok_and(|m| m.is_file() && m.len() == p.size as u64)
}
/// Contrôle complet : chaque octet est relu.
fn verify(path: &Path, p: &Pack, mut read: impl FnMut(usize) -> Result<()>) -> Result<bool> {
    if !present(path, p) {
        return Ok(false);
    }
    let Ok(mut file) = File::open(path) else {
        return Ok(false);
    };
    let mut hash = Sha256::new();
    let mut buf = vec![0u8; 512 * 1024];
    loop {
        match file.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => {
                hash.update(&buf[..n]);
                read(n)?;
            }
            Err(_) => return Ok(false),
        }
    }
    Ok(hex(&hash.finalize()) == p.sha)
}
fn intact(path: &Path, p: &Pack) -> bool {
    verify(path, p, |_| Ok(())).unwrap_or(false)
}
pub fn save(path: &Path, buf: &[u8]) -> Result<()> {
    let temp = path.with_extension(format!("tmp-{}", std::process::id()));
    let mut f = OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .open(&temp)?;
    let result = f.write_all(buf).and_then(|_| f.sync_all());
    drop(f);
    result.and_then(|_| fs::rename(&temp, path)).map_err(|e| {
        let _ = fs::remove_file(&temp);
        e.into()
    })
}
fn remote() -> Result<Catalog> {
    // un serveur gratuit endormi met près d'une minute à se réveiller
    let data = Http::open(75000)?.read("/pc/manifest.json", 256 * 1024)?;
    let c: Catalog = serde_json::from_slice(&data)
        .map_err(|_| fault("server", "Catalogue de mise à jour illisible"))?;
    if c.format != 1
        || !c.packs.contains_key("base")
        || c.packs.iter().any(|(id, p)| !pack_valid(id, p))
    {
        return Err(fault(
            "launcher",
            "Le serveur demande une version plus récente du launcher.",
        ));
    }
    Ok(c)
}
fn no_base() -> Fault {
    fault("base", "Le jeu de base est obligatoire.")
}
/// Fichiers de paquets rangés par le launcher : <module>-<empreinte>.ptp, .pending ou .part (et les restes de la 0.3.0).
fn ours(file: &str) -> bool {
    let Some((stem, ext)) = file.split_once('.') else {
        return false;
    };
    let Some((id, sha)) = stem.rsplit_once('-') else {
        return false;
    };
    id_valid(id)
        && sha.len() == 64
        && sha.bytes().all(|c| c.is_ascii_hexdigit())
        && (["ptp", "pending", "part"].contains(&ext) || ext.starts_with("part-"))
}
/// Retire du dossier tout paquet qui ne sert plus. Un fichier inconnu n'est jamais touché.
fn sweep(dir: &Path, keep: &Installed) -> Result<()> {
    let Ok(list) = fs::read_dir(dir) else {
        return Ok(());
    };
    let wanted: Vec<PathBuf> = keep
        .packs
        .iter()
        .map(|(id, p)| name(dir, id, p))
        .chain(keep.pending.iter().map(|(id, p)| staged(dir, id, p)))
        .collect();
    let mut failed = None;
    for entry in list.flatten() {
        let path = entry.path();
        if !ours(&entry.file_name().to_string_lossy())
            || wanted.contains(&path)
            || !entry.file_type().is_ok_and(|t| t.is_file())
        {
            continue;
        }
        if let Err(e) = fs::remove_file(&path) {
            if e.kind() != std::io::ErrorKind::NotFound {
                failed = Some(e);
            }
        }
    }
    failed.map_or(Ok(()), |e| Err(e.into()))
}
fn same_folder(a: &Path, b: &Path) -> bool {
    // Une différence de casse ou une jonction peut désigner le même dossier.
    a == b
        || fs::canonicalize(a)
            .ok()
            .is_some_and(|a| fs::canonicalize(b).is_ok_and(|b| a == b))
}
fn cleanup(old: &Installed, new: &Installed) -> Result<()> {
    if !new.parent.as_os_str().is_empty() {
        sweep(&storage::install_dir(&new.parent)?, new)?;
    }
    if old.parent.as_os_str().is_empty() {
        return Ok(());
    }
    let dir = storage::install_dir(&old.parent)?;
    if !new.parent.as_os_str().is_empty() && same_folder(&dir, &storage::install_dir(&new.parent)?)
    {
        return Ok(());
    }
    sweep(&dir, &Installed::default())?;
    // Les dossiers ne partent que s'ils sont vides.
    let _ = fs::remove_dir(&dir);
    if let Some(up) = dir.parent() {
        let _ = fs::remove_dir(up);
    }
    Ok(())
}
/// Barre de progression de la page et de la barre des tâches.
pub fn teller(app: &tauri::AppHandle) -> impl FnMut(&Progress) + 'static {
    let app = app.clone();
    move |p| {
        let _ = app.emit("pc-progress", json!({"id":p.id,"bytes":p.bytes,"total":p.total,"net":p.net,"netTotal":p.net_total,"phase":p.phase}));
        if let Some(w) = app.get_webview_window("launcher") {
            use tauri::window::{ProgressBarState, ProgressBarStatus};
            let _ = w.set_progress_bar(ProgressBarState {
                status: Some(match p.phase {
                    "prepare" => ProgressBarStatus::Indeterminate,
                    "retry" => ProgressBarStatus::Paused,
                    _ => ProgressBarStatus::Normal,
                }),
                progress: Some((p.bytes * 100 / p.total.max(1)).min(100)),
            });
        }
    }
}
fn untell(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("launcher") {
        use tauri::window::{ProgressBarState, ProgressBarStatus};
        let _ = w.set_progress_bar(ProgressBarState {
            status: Some(ProgressBarStatus::None),
            progress: None,
        });
    }
}

impl Library {
    pub fn new() -> Result<Self> {
        let d = dirs::get();
        fs::create_dir_all(&d.config)?;
        fs::create_dir_all(&d.own)?;
        Ok(Self {
            config: d.config.join("installed-v1.json"),
            catalog: d.own.join("catalogue.json"),
            default: d.local.clone(),
            files: OnceLock::new(),
            busy: Mutex::new(()),
            stop: AtomicBool::new(false),
            playing: AtomicBool::new(false),
            writing: AtomicBool::new(false),
            lock: Mutex::new(None),
        })
    }
    /// Prend le verrou de la bibliothèque, en patientant si l'autre processus est en train de se fermer.
    pub fn acquire(&self, patience: Duration) -> Result<()> {
        let path = dirs::get().config.join("library.lock");
        let start = Instant::now();
        loop {
            match OpenOptions::new()
                .create(true)
                .write(true)
                .truncate(false)
                .share_mode(0)
                .open(&path)
            {
                Ok(f) => {
                    *self.lock.lock().unwrap_or_else(|e| e.into_inner()) = Some(f);
                    return Ok(());
                }
                Err(e) if e.raw_os_error() != Some(32) => return Err(e.into()),
                Err(_) if start.elapsed() >= patience => {
                    return Err(fault("open", "PROTOTYPE est déjà ouvert."))
                }
                Err(_) => std::thread::sleep(Duration::from_millis(80)),
            }
        }
    }
    pub fn release(&self) {
        *self.lock.lock().unwrap_or_else(|e| e.into_inner()) = None;
    }
    pub fn load(&self) -> Result<Installed> {
        let data = match fs::read(&self.config) {
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Installed::default()),
            Err(e) => return Err(e.into()),
            Ok(b) => b,
        };
        let cfg: Installed = serde_json::from_slice(&data).map_err(|_| {
            fault(
                "index",
                "La liste des contenus installés est illisible. Aucun fichier n’a été supprimé.",
            )
        })?;
        if cfg
            .packs
            .iter()
            .chain(&cfg.pending)
            .any(|(id, p)| !pack_valid(id, p))
        {
            return Err(fault("index", "Liste des contenus installés invalide"));
        }
        Ok(cfg)
    }
    fn store(&self, cfg: &Installed) -> Result<()> {
        save(&self.config, &serde_json::to_vec(cfg).unwrap_or_default())
    }
    /// Dernier catalogue reçu : tailles affichées sans connexion, et tailles des modules pour le jeu.
    pub fn remember(&self, cat: &Catalog) {
        let _ = save(&self.catalog, &serde_json::to_vec(cat).unwrap_or_default());
    }
    pub fn last_catalog(&self) -> Option<Catalog> {
        serde_json::from_slice(&fs::read(&self.catalog).ok()?).ok()
    }
    pub fn is_busy(&self) -> bool {
        self.busy.try_lock().is_err()
    }
    pub fn closed(&self) -> Result<()> {
        if self.files.get().is_some()
            || self.playing.load(Ordering::Relaxed)
            || crate::sys::other_game()
        {
            return Err(fault(
                "running",
                "Ferme d’abord PROTOTYPE avant de modifier l’installation.",
            ));
        }
        Ok(())
    }
    /// Dossier d'installation : l'actuel, sinon celui choisi avant une coupure, sinon celui proposé.
    fn parent_of(&self, cfg: &Installed) -> PathBuf {
        let chosen = crate::prefs::get().folder;
        if !cfg.parent.as_os_str().is_empty() {
            cfg.parent.clone()
        } else if !chosen.is_empty() {
            PathBuf::from(chosen)
        } else {
            self.default.clone()
        }
    }
    /// damaged : modules à réparer, trouvés par un contrôle rapide (taille) ou complet (empreinte).
    pub fn report(
        &self,
        cfg: &Installed,
        catalog: Option<&Catalog>,
        damaged: Option<Vec<String>>,
    ) -> Result<Value> {
        let (mut used, mut pending, mut partial) = (0u64, 0u64, 0u64);
        let mut broken = Vec::new();
        let known = catalog.cloned().or_else(|| self.last_catalog());
        if !cfg.parent.as_os_str().is_empty() {
            let dir = storage::install_dir(&cfg.parent)?;
            for (id, p) in &cfg.packs {
                let path = name(&dir, id, p);
                used += fs::metadata(&path).map(|s| s.len()).unwrap_or(0);
                if !present(&path, p) {
                    broken.push(id.clone());
                }
            }
            for (id, p) in &cfg.pending {
                pending += fs::metadata(staged(&dir, id, p)).map_or(0, |s| s.len());
            }
        }
        // téléchargement commencé puis coupé : « Reprendre »
        let dir = storage::install_dir(&self.parent_of(cfg));
        if let (Ok(dir), Some(cat)) = (dir, &known) {
            for (id, p) in &cat.packs {
                partial += fs::metadata(name(&dir, id, p).with_extension("part"))
                    .map_or(0, |s| s.len())
                    .min(p.size as u64);
            }
        }
        Ok(
            json!({"installed":cfg,"catalog":catalog,"known":known,"default":self.default,"parent":self.parent_of(cfg),"damaged":damaged.unwrap_or(broken),
            "used":used,"pendingSize":pending,"partial":partial,"running":self.closed().is_err()}),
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
            return Err(no_base());
        }
        let dir = storage::install_dir(&parent)?;
        fs::create_dir_all(&dir)?;
        crate::prefs::patch(&json!({"folder":parent,"picks":ids}));
        let mut new = Installed {
            parent,
            version: cat.version.clone(),
            build: cat.build.clone(),
            ..Default::default()
        };
        let mut get = Fetch::new(&self.stop, teller(app));
        get.say("prepare", true);
        // Tout ce qui est déjà sur le disque peut resservir : ancienne version, contenu téléchargé en jeu, ancien dossier.
        if !old.parent.as_os_str().is_empty() {
            let prev = storage::install_dir(&old.parent)?;
            for (id, p) in &old.packs {
                get.source(&name(&prev, id, p));
            }
            for (id, p) in &old.pending {
                get.source(&staged(&prev, id, p));
            }
        }
        let mut plans = Vec::new();
        let (mut total, mut missing) = (0u64, 0u64);
        for (id, p) in &cat.packs {
            if !ids.contains(id) {
                continue;
            }
            new.packs.insert(id.clone(), p.clone());
            let to = name(&dir, id, p);
            if !intact(&to, p) {
                let plan = get.plan(id, p, to)?;
                total += p.size as u64;
                missing += p.size as u64 - plan.have;
                plans.push(plan);
            }
        }
        let free = storage::space(&dir)?.0;
        if free < missing + 8 * 1024 * 1024 {
            return Err(fault(
                "space",
                format!(
                    "Il manque {} Mo sur ce disque.",
                    (missing + 8 * 1024 * 1024 - free).div_ceil(1024 * 1024)
                ),
            ));
        }
        get.now.total = total;
        get.now.net_total = plans.iter().map(|p| p.net).sum();
        log::line(format!(
            "installation {} : {} module(s), {} Ko à placer, {} Ko à télécharger",
            cat.version,
            plans.len(),
            total / 1024,
            get.now.net_total / 1024
        ));
        for plan in &plans {
            get.run(plan)?;
        }
        self.closed()?;
        self.store(&new)?;
        cleanup(old, &new)?;
        Ok(new)
    }
    /// Relit chaque octet installé et renvoie les modules à réparer.
    fn check_all(&self, app: &tauri::AppHandle, cfg: &Installed) -> Result<Vec<String>> {
        let dir = storage::install_dir(&cfg.parent)?;
        let mut tell = teller(app);
        let mut p = Progress {
            id: String::new(),
            bytes: 0,
            total: cfg.packs.values().map(|p| p.size as u64).sum(),
            net: 0,
            net_total: 0,
            phase: "verify",
        };
        let mut last = Instant::now();
        let mut bad = Vec::new();
        for (id, pack) in &cfg.packs {
            p.id = id.clone();
            let start = p.bytes;
            let good = verify(&name(&dir, id, pack), pack, |n| {
                p.bytes += n as u64;
                if last.elapsed() > Duration::from_millis(90) {
                    last = Instant::now();
                    tell(&p);
                }
                if self.stop.load(Ordering::Relaxed) {
                    return Err(fault("cancelled", "Vérification interrompue."));
                }
                Ok(())
            })?;
            p.bytes = start + pack.size as u64;
            if !good {
                log::line(format!("{id} : fichier abîmé"));
                bad.push(id.clone());
            }
        }
        Ok(bad)
    }
    /// Contenu du jeu chargé en mémoire et vérifié (processus du jeu).
    pub fn open_files(&self, mut tell: impl FnMut(u64, u64)) -> Result<Files> {
        let cfg = self.load()?;
        if !cfg.packs.contains_key("base") {
            return Err(fault("missing-game", "Le jeu n’est pas installé."));
        }
        let dir = storage::install_dir(&cfg.parent)?;
        let total: u64 = cfg.packs.values().map(|p| p.size as u64).sum();
        let mut done = 0;
        let mut out = Files::default();
        for (id, p) in &cfg.packs {
            let data = fs::read(name(&dir, id, p))
                .ok()
                .filter(|d| d.len() == p.size && hex(&Sha256::digest(d)) == p.sha)
                .ok_or_else(|| {
                    fault(
                        "damaged",
                        format!("Un fichier du jeu est abîmé ou absent ({id})."),
                    )
                })?;
            done += data.len() as u64;
            out.append(data)
                .map_err(|e| fault("damaged", format!("{e} ({id})")))?;
            tell(done, total);
        }
        let sizes: BTreeMap<_, _> = self
            .last_catalog()
            .map(|c| c.packs)
            .unwrap_or_else(|| cfg.packs.clone())
            .into_iter()
            .map(|(k, p)| (k, p.size))
            .collect();
        out.metadata(json!({"installed":cfg.packs.keys().collect::<Vec<_>>(),"pending":cfg.pending.keys().collect::<Vec<_>>(),"sizes":sizes}));
        Ok(out)
    }
    /// Avant de lancer : le jeu installé est-il exactement celui du serveur ?
    pub fn ready_to_play(&self) -> Result<()> {
        self.closed()?;
        let cfg = self.load()?;
        if !cfg.packs.contains_key("base") {
            return Err(fault("missing-game", "Le jeu n’est pas installé."));
        }
        let cat = remote()?;
        self.remember(&cat);
        if cfg.packs.iter().any(|(k, v)| cat.packs.get(k) != Some(v)) {
            return Err(fault("update", "Une mise à jour du jeu vient de sortir."));
        }
        let dir = storage::install_dir(&cfg.parent)?;
        if cfg.packs.iter().any(|(id, p)| !present(&name(&dir, id, p), p)) {
            return Err(fault(
                "damaged",
                "Un fichier du jeu est abîmé ou absent.",
            ));
        }
        Ok(())
    }
    pub fn folder(&self) -> Option<PathBuf> {
        let cfg = self.load().ok()?;
        if cfg.parent.as_os_str().is_empty() {
            return None;
        }
        storage::install_dir(&cfg.parent)
            .ok()?
            .parent()
            .map(Path::to_path_buf)
    }
}

pub fn state(app: &tauri::AppHandle) -> Arc<Library> {
    app.state::<Arc<Library>>().inner().clone()
}
/// Une opération de la page (ou du démarrage discret avec Windows).
pub fn act(app: &tauri::AppHandle, action: &str, ids: Vec<String>, parent: String) -> Result<Value> {
    let lib = state(app);
    let _guard = lib
        .busy
        .try_lock()
        .map_err(|_| fault("busy", "Une opération est déjà en cours."))?;
    lib.stop.store(false, Ordering::Relaxed);
    let changes = ["install", "prune", "remove", "update_launcher"].contains(&action);
    lib.writing.store(changes, Ordering::Relaxed);
    let result = run(app, &lib, action, ids, parent);
    lib.writing.store(false, Ordering::Relaxed);
    untell(app);
    if let Err(e) = &result {
        log::line(format!("{action} : {} · {}", e.code, e.text));
    }
    result
}
fn run(
    app: &tauri::AppHandle,
    lib: &Library,
    action: &str,
    ids: Vec<String>,
    parent: String,
) -> Result<Value> {
    let mut cfg = lib.load()?;
    match action {
        "local" => return lib.report(&cfg, None, None),
        "verify" => {
            lib.closed()?;
            let bad = lib.check_all(app, &cfg)?;
            return lib.report(&cfg, None, Some(bad));
        }
        // Les retraits seuls restent disponibles sans connexion.
        "prune" => {
            lib.closed()?;
            if !ids.iter().any(|id| id == "base")
                || ids
                    .iter()
                    .any(|id| !cfg.packs.contains_key(id) && !cfg.pending.contains_key(id))
            {
                return Err(no_base());
            }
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
            log::line("contenus retirés");
            return lib.report(&reduced, None, None);
        }
        "remove" => {
            lib.closed()?;
            let empty = Installed::default();
            cleanup(&cfg, &empty)?;
            lib.store(&empty)?;
            log::line("jeu désinstallé");
            return lib.report(&empty, None, None);
        }
        _ => {}
    }
    let cat = remote()?;
    lib.remember(&cat);
    match action {
        "check" => {}
        "install" => cfg = lib.install(app, &cfg, ids, PathBuf::from(parent), &cat)?,
        "update_launcher" => {
            lib.closed()?;
            let p = cat
                .launcher
                .as_ref()
                .filter(|p| pack_valid("launcher", p))
                .ok_or_else(|| fault("missing", "Mise à jour du launcher indisponible"))?;
            let to = dirs::get().own.join("PrototypeLauncher.new");
            let mut get = Fetch::new(&lib.stop, teller(app));
            let plan = get.plain(
                "launcher",
                p,
                format!("/download/PrototypeLauncher.exe?v={}", p.sha),
                to.clone(),
            );
            get.now.total = p.size as u64;
            get.now.net_total = plan.net;
            get.run(&plan)?;
            let data = fs::read(&to)?;
            let _ = fs::remove_file(&to);
            log::line(format!("launcher {} prêt, remplacement", p.version));
            crate::replace_launcher(app, &data).map_err(|e| fault("replace", e))?;
        }
        _ => return Err(fault("unknown", "Opération inconnue")),
    }
    lib.report(&cfg, Some(&cat), None)
}
#[tauri::command]
pub async fn library(
    app: tauri::AppHandle,
    action: String,
    ids: Vec<String>,
    parent: String,
) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move || act(&app, &action, ids, parent))
        .await
        .map_err(|e| fault("unknown", e.to_string()))?
}
/// « Pause » : arrête l'opération en cours sans rien perdre.
#[tauri::command]
pub fn library_stop(app: tauri::AppHandle) {
    state(&app).stop.store(true, Ordering::Relaxed);
}
/// Menu du jeu : télécharge un module pendant la partie. Il est mis en place au retour dans le launcher.
#[tauri::command]
pub async fn stage_content(app: tauri::AppHandle, id: String) -> std::result::Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || stage(&app, id).map_err(String::from))
        .await
        .map_err(|e| e.to_string())?
}
fn stage(app: &tauri::AppHandle, id: String) -> Result<()> {
    let lib = state(app);
    let _guard = lib
        .busy
        .try_lock()
        .map_err(|_| fault("busy", "Un téléchargement est en cours."))?;
    let mut cfg = lib.load()?;
    if lib.files.get().is_none() || !id_valid(&id) || id == "base" || cfg.packs.contains_key(&id) {
        return Err(fault("missing", "Module indisponible"));
    }
    let cat = remote()?;
    lib.remember(&cat);
    let p = cat
        .packs
        .get(&id)
        .ok_or_else(|| fault("missing", "Module indisponible"))?;
    let dir = storage::install_dir(&cfg.parent)?;
    if storage::space(&dir)?.0 < p.size as u64 {
        return Err(fault("space", "Espace insuffisant"));
    }
    let to = staged(&dir, &id, p);
    if !intact(&to, p) {
        lib.stop.store(false, Ordering::Relaxed);
        let mut get = Fetch::new(&lib.stop, teller(app));
        let plan = get.plan(&id, p, to)?;
        get.now.total = p.size as u64;
        get.now.net_total = plan.net;
        get.run(&plan)?;
    }
    // Le paquet téléchargé n’est pas montable avant sa validation au prochain passage par le launcher.
    cfg.pending.insert(id, p.clone());
    lib.store(&cfg)
}
