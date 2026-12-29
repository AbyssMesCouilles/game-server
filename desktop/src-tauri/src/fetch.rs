//! Téléchargement d'un paquet : reprise après une coupure, fichiers inchangés repris sur le disque, débit limité,
//! puis empreinte complète vérifiée avant la mise en place.
//! Le fichier « .part » contient toujours le début exact du paquet : reprendre, c'est continuer à sa fin.
use crate::{
    fault::{fault, Fault, Result},
    library::{hex, Pack},
    log, prefs,
    transport::Http,
};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    fs::{self, File, OpenOptions},
    io::{Read, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, Instant},
};

const BLOCK: usize = 256 * 1024;
/// Un petit fichier inchangé entre deux morceaux à télécharger coûte moins cher qu'une demande de plus au serveur.
const SMALL: u64 = 16 * 1024;
const WAITS: [u64; 6] = [1, 2, 4, 8, 12, 20];

/// Ce que voit le joueur pendant l'opération.
#[derive(Clone, Debug)]
pub struct Progress {
    pub id: String,
    pub bytes: u64,
    pub total: u64,
    /// Octets réellement passés par le réseau, et prévus.
    pub net: u64,
    pub net_total: u64,
    pub phase: &'static str,
}

/// Paquet déjà présent sur le disque : nom du fichier → (position, taille).
struct Source {
    file: File,
    names: HashMap<String, (u64, u64)>,
}
impl Source {
    fn open(path: &Path) -> Option<Self> {
        let mut file = File::open(path).ok()?;
        let mut head = [0u8; 4];
        file.read_exact(&mut head).ok()?;
        let n = u32::from_le_bytes(head) as usize;
        if n > 4 * 1024 * 1024 {
            return None;
        }
        let mut list = vec![0u8; n];
        file.read_exact(&mut list).ok()?;
        let entries: Vec<(String, u64)> = serde_json::from_slice(&list).ok()?;
        let mut at = 4 + n as u64;
        let mut names = HashMap::with_capacity(entries.len());
        for (name, size) in entries {
            names.insert(name, (at, size));
            at = at.checked_add(size)?;
        }
        Some(Self { file, names })
    }
    fn matches(&mut self, name: &str, size: u64, sum: &str) -> Option<u64> {
        let &(at, len) = self.names.get(name)?;
        if len != size {
            return None;
        }
        self.file.seek(SeekFrom::Start(at)).ok()?;
        let mut hash = Sha256::new();
        let mut left = len;
        let mut buf = vec![0u8; BLOCK.min(len as usize).max(1)];
        while left > 0 {
            let n = buf.len().min(left as usize);
            self.file.read_exact(&mut buf[..n]).ok()?;
            hash.update(&buf[..n]);
            left -= n as u64;
        }
        (hex(&hash.finalize()) == sum).then_some(at)
    }
}

/// Morceau du nouveau paquet : pris sur le disque (source, position) ou sur le serveur.
struct Piece {
    at: u64,
    len: u64,
    from: Option<(usize, u64)>,
}
pub struct Plan {
    id: String,
    sha: String,
    size: u64,
    url: String,
    to: PathBuf,
    part: PathBuf,
    pieces: Vec<Piece>,
    pub have: u64,
    /// Octets à demander au serveur.
    pub net: u64,
}

#[derive(serde::Deserialize)]
struct Table {
    format: u32,
    sha: String,
    size: u64,
    prefix: u64,
    files: Vec<(String, u64, String)>,
}

/// Limite de débit : lue à chaque morceau, donc modifiable pendant le téléchargement.
struct Brake {
    since: Instant,
    bytes: u64,
}
impl Brake {
    fn hold(&mut self, n: usize, stop: &AtomicBool) {
        let limit = prefs::get().limit as u64 * 1024;
        if limit == 0 || self.since.elapsed() > Duration::from_secs(3) {
            self.since = Instant::now();
            self.bytes = 0;
        }
        if limit == 0 {
            return;
        }
        self.bytes += n as u64;
        let due = Duration::from_secs_f64(self.bytes as f64 / limit as f64);
        while let Some(rest) = due.checked_sub(self.since.elapsed()) {
            if stop.load(Ordering::Relaxed) {
                return;
            }
            std::thread::sleep(rest.min(Duration::from_millis(80)));
        }
    }
}

pub struct Fetch<'a> {
    http: Option<Http>,
    sources: Vec<Source>,
    stop: &'a AtomicBool,
    tell: Box<dyn FnMut(&Progress) + 'a>,
    pub now: Progress,
    brake: Brake,
    last: Instant,
}
impl<'a> Fetch<'a> {
    pub fn new(stop: &'a AtomicBool, tell: impl FnMut(&Progress) + 'a) -> Self {
        Self {
            http: None,
            sources: Vec::new(),
            stop,
            tell: Box::new(tell),
            now: Progress {
                id: String::new(),
                bytes: 0,
                total: 0,
                net: 0,
                net_total: 0,
                phase: "prepare",
            },
            brake: Brake {
                since: Instant::now(),
                bytes: 0,
            },
            last: Instant::now(),
        }
    }
    /// Paquet du disque dont les fichiers peuvent resservir (ancienne version, autre dossier, fichier abîmé).
    pub fn source(&mut self, path: &Path) {
        if let Some(s) = Source::open(path) {
            self.sources.push(s);
        }
    }
    fn halt(&self) -> Result<()> {
        if self.stop.load(Ordering::Relaxed) {
            return Err(fault("cancelled", "Téléchargement en pause."));
        }
        Ok(())
    }
    fn http(&mut self) -> Result<&Http> {
        if self.http.is_none() {
            self.http = Some(Http::open(20000)?);
        }
        Ok(self.http.as_ref().unwrap())
    }
    pub fn say(&mut self, phase: &'static str, force: bool) {
        let new = self.now.phase != phase;
        self.now.phase = phase;
        if new || force || self.last.elapsed() > Duration::from_millis(90) {
            self.last = Instant::now();
            (self.tell)(&self.now);
        }
    }

    /// Répertoire du paquet sur le serveur. None : serveur plus ancien, tout le paquet est téléchargé.
    fn table(&mut self, id: &str, p: &Pack) -> Result<Option<Table>> {
        let url = format!("/pc/{id}.json?v={}", p.sha);
        for wait in WAITS.iter().take(3) {
            self.halt()?;
            let r = self.http()?.read(&url, 4 * 1024 * 1024);
            match r {
                Ok(data) => {
                    let table = serde_json::from_slice::<Table>(&data).ok().filter(|t| {
                        t.format == 1
                            && t.sha == p.sha
                            && t.size == p.size as u64
                            && t.files
                                .iter()
                                .try_fold(t.prefix, |n, f| n.checked_add(f.1))
                                == Some(t.size)
                    });
                    return Ok(table);
                }
                Err(e) if e.code == "missing" => return Ok(None),
                Err(e) if !retry(&e) => return Err(e),
                Err(e) => self.pause(*wait, &e)?,
            }
        }
        Ok(None)
    }
    /// Attente avant un nouvel essai, interrompue par « Pause ».
    fn pause(&mut self, seconds: u64, e: &Fault) -> Result<()> {
        log::line(format!("nouvel essai dans {seconds} s : {e}"));
        self.http = None;
        self.say("retry", true);
        for _ in 0..seconds * 10 {
            self.halt()?;
            std::thread::sleep(Duration::from_millis(100));
        }
        Ok(())
    }

    /// Prépare un paquet : ce qui est déjà là, ce qui se copie depuis le disque, ce qui vient du serveur.
    pub fn plan(&mut self, id: &str, p: &Pack, to: PathBuf) -> Result<Plan> {
        self.now.id = id.into();
        self.say("prepare", false);
        let size = p.size as u64;
        let mut pieces: Vec<Piece> = Vec::new();
        if let Some(table) = self.table(id, p)? {
            let mut list = vec![(table.prefix, None)];
            for (name, len, sum) in &table.files {
                self.halt()?;
                let from = self
                    .sources
                    .iter_mut()
                    .enumerate()
                    .find_map(|(i, s)| s.matches(name, *len, sum).map(|at| (i, at)));
                list.push((*len, from));
                self.say("prepare", false);
            }
            for i in 1..list.len().saturating_sub(1) {
                if list[i].0 < SMALL && list[i - 1].1.is_none() && list[i + 1].1.is_none() {
                    list[i].1 = None;
                }
            }
            let mut at = 0;
            for (len, from) in list {
                match pieces.last_mut() {
                    Some(last) if from.is_none() && last.from.is_none() => last.len += len,
                    _ => pieces.push(Piece { at, len, from }),
                }
                at += len;
            }
        } else {
            pieces.push(Piece {
                at: 0,
                len: size,
                from: None,
            });
        }
        Ok(self.ready(id, p, format!("/pc/{id}.ptp?v={}", p.sha), to, pieces))
    }
    /// Un seul fichier pris tel quel sur le serveur (le launcher lui-même).
    pub fn plain(&mut self, id: &str, p: &Pack, url: String, to: PathBuf) -> Plan {
        self.now.id = id.into();
        let len = p.size as u64;
        self.ready(
            id,
            p,
            url,
            to,
            vec![Piece {
                at: 0,
                len,
                from: None,
            }],
        )
    }
    fn ready(&self, id: &str, p: &Pack, url: String, to: PathBuf, pieces: Vec<Piece>) -> Plan {
        let part = to.with_extension("part");
        let size = p.size as u64;
        let have = fs::metadata(&part)
            .map(|m| m.len())
            .ok()
            .filter(|&n| n <= size)
            .unwrap_or(0);
        let net = pieces
            .iter()
            .filter(|x| x.from.is_none())
            .map(|x| (x.at + x.len).saturating_sub(x.at.max(have)))
            .sum();
        Plan {
            id: id.into(),
            sha: p.sha.clone(),
            size,
            url,
            to,
            part,
            pieces,
            have,
            net,
        }
    }

    /// Exécute un plan. Le paquet n'apparaît sous son vrai nom qu'après la vérification de son empreinte.
    pub fn run(&mut self, plan: &Plan) -> Result<()> {
        self.now.id = plan.id.clone();
        let start = self.now.bytes;
        let mut file = OpenOptions::new()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .open(&plan.part)?;
        for whole in [false, true] {
            let mut hash = Sha256::new();
            let mut pos = if whole { 0 } else { plan.have };
            file.set_len(pos)?;
            file.seek(SeekFrom::Start(0))?;
            let mut left = pos;
            let mut buf = vec![0u8; BLOCK];
            while left > 0 {
                self.halt()?;
                let n = buf.len().min(left as usize);
                file.read_exact(&mut buf[..n])?;
                hash.update(&buf[..n]);
                left -= n as u64;
            }
            self.now.bytes = start + pos;
            self.fill(plan, whole, &mut file, &mut hash, &mut pos)?;
            self.say("verify", true);
            file.sync_all()?;
            if hex(&hash.finalize()) == plan.sha {
                drop(file);
                fs::rename(&plan.part, &plan.to)?;
                self.now.bytes = start + plan.size;
                self.say("download", true);
                return Ok(());
            }
            log::line(format!(
                "{} : empreinte incorrecte{}",
                plan.id,
                if whole { "" } else { ", tout est repris" }
            ));
        }
        drop(file);
        let _ = fs::remove_file(&plan.part);
        Err(fault(
            "corrupt",
            "Le fichier reçu est abîmé. Relance le téléchargement.",
        ))
    }

    fn fill(
        &mut self,
        plan: &Plan,
        whole: bool,
        file: &mut File,
        hash: &mut Sha256,
        pos: &mut u64,
    ) -> Result<()> {
        let mut tries = 0;
        // passe à vrai si le disque ou le serveur ne permet pas de travailler par morceaux
        let mut whole = whole;
        while *pos < plan.size {
            self.halt()?;
            let i = plan
                .pieces
                .iter()
                .position(|x| *pos < x.at + x.len)
                .ok_or_else(|| fault("corrupt", "Répertoire de paquet invalide"))?;
            let piece = &plan.pieces[i];
            if let (Some((s, at)), false) = (piece.from, whole) {
                match self.copy(s, at + (*pos - piece.at), piece.at + piece.len, file, hash, pos) {
                    Ok(()) => {}
                    Err(e) if e.code == "source" => whole = true,
                    Err(e) => return Err(e),
                }
                continue;
            }
            let end = if whole {
                plan.size
            } else {
                piece.at + piece.len
            };
            let before = *pos;
            let r = self.pull(plan, before, end, file, hash, pos);
            match r {
                Ok(()) if *pos >= end => tries = 0,
                Err(e) if e.code == "range" => {
                    // le serveur ne sait pas reprendre : on repart du début, une seule fois
                    if tries > 0 && before == 0 {
                        return Err(e);
                    }
                    file.set_len(0)?;
                    file.seek(SeekFrom::Start(0))?;
                    *hash = Sha256::new();
                    self.now.bytes -= *pos;
                    *pos = 0;
                    whole = true;
                    tries += 1;
                }
                r => {
                    let e = r
                        .err()
                        .unwrap_or_else(|| fault("cut", "Connexion interrompue"));
                    if !retry(&e) {
                        return Err(e);
                    }
                    if *pos > before {
                        tries = 0;
                    }
                    if tries >= WAITS.len() {
                        return Err(e);
                    }
                    self.pause(WAITS[tries], &e)?;
                    tries += 1;
                }
            }
        }
        Ok(())
    }
    fn copy(
        &mut self,
        source: usize,
        from: u64,
        end: u64,
        file: &mut File,
        hash: &mut Sha256,
        pos: &mut u64,
    ) -> Result<()> {
        let lost = |_| fault("source", "Ancien fichier illisible");
        self.sources[source]
            .file
            .seek(SeekFrom::Start(from))
            .map_err(lost)?;
        let mut buf = vec![0u8; BLOCK];
        while *pos < end {
            self.halt()?;
            let n = buf.len().min((end - *pos) as usize);
            self.sources[source]
                .file
                .read_exact(&mut buf[..n])
                .map_err(lost)?;
            file.write_all(&buf[..n])?;
            hash.update(&buf[..n]);
            *pos += n as u64;
            self.now.bytes += n as u64;
            self.say("download", false);
        }
        Ok(())
    }
    fn pull(
        &mut self,
        plan: &Plan,
        from: u64,
        end: u64,
        file: &mut File,
        hash: &mut Sha256,
        pos: &mut u64,
    ) -> Result<()> {
        let range = (from > 0 || end < plan.size).then_some((from, end));
        if self.http.is_none() {
            self.http = Some(Http::open(20000)?);
        }
        let http = self.http.take().unwrap();
        let r = http.get(&plan.url, range, |status, part| {
            if status == 200 && from > 0 {
                return Err(fault("range", "Reprise impossible"));
            }
            let part = &part[..part.len().min((end - *pos) as usize)];
            file.write_all(part)?;
            hash.update(part);
            *pos += part.len() as u64;
            self.now.bytes += part.len() as u64;
            self.now.net += part.len() as u64;
            self.say("download", false);
            self.brake.hold(part.len(), self.stop);
            self.halt()
        });
        if r.is_ok() {
            self.http = Some(http);
        }
        r
    }
}

fn retry(e: &Fault) -> bool {
    ["offline", "timeout", "cut", "server"].contains(&e.code)
}
