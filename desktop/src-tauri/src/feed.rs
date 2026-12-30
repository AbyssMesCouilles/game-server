//! Saison : le dernier flux reçu et ses images restent sur le disque. Sans connexion, le launcher garde l'habillage de la
//! dernière saison connue ; à la première ouverture, celui qui est rangé dans le .exe.
use crate::{
    dirs,
    fault::{fault, Result},
    library::{hex, save},
    log, shell,
    transport::Http,
};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};

const IMAGE_MAX: u64 = 12 * 1024 * 1024;
const TOTAL_MAX: u64 = 96 * 1024 * 1024;

fn folder() -> PathBuf {
    dirs::get().own.join("saison")
}
fn file() -> PathBuf {
    folder().join("flux.json")
}
/// Nom du fichier en cache d'une image du flux : son empreinte, jamais son adresse.
fn image_name(url: &str, sha: &str, size: u64) -> Option<String> {
    let ext = url.rsplit('.').next()?;
    (url.starts_with("/img/")
        && !url.contains("..")
        && !url.contains(['?', '#', '%', '\\'])
        && ["webp", "jpg", "png", "ico"].contains(&ext)
        && sha.len() == 64
        && sha
            .bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
        && size > 0
        && size <= IMAGE_MAX)
        .then(|| format!("{sha}.{ext}"))
}
struct Image {
    url: String,
    sha: String,
    size: u64,
    name: String,
}
/// Toutes les images citées dans le flux : tout objet { url, sha, size }.
fn images(v: &Value, out: &mut Vec<Image>) {
    match v {
        Value::Object(o) => {
            if let (Some(url), Some(sha), Some(size)) = (
                o.get("url").and_then(Value::as_str),
                o.get("sha").and_then(Value::as_str),
                o.get("size").and_then(Value::as_u64),
            ) {
                if let Some(name) = image_name(url, sha, size) {
                    if !out.iter().any(|i| i.name == name) {
                        out.push(Image {
                            url: url.into(),
                            sha: sha.into(),
                            size,
                            name,
                        });
                    }
                }
                return;
            }
            o.values().for_each(|v| images(v, out));
        }
        Value::Array(a) => a.iter().for_each(|v| images(v, out)),
        _ => {}
    }
}
fn has(dir: &Path, i: &Image) -> bool {
    fs::metadata(dir.join(&i.name)).is_ok_and(|m| m.is_file() && m.len() == i.size)
}
fn parse(data: &[u8]) -> Option<Value> {
    serde_json::from_slice::<Value>(data)
        .ok()
        .filter(|v| v["format"] == 1 && v["season"]["id"].is_u64() && v["notes"].is_array())
}
/// Flux en cache, seulement si toutes ses images sont là.
pub fn cached() -> Option<Value> {
    let feed = parse(&fs::read(file()).ok()?)?;
    let mut list = Vec::new();
    images(&feed, &mut list);
    let dir = folder();
    list.iter().all(|i| has(&dir, i)).then_some(feed)
}
/// Icône de la saison en cache (copie au nom unique : Windows relit une icône quand son chemin change).
/// Les raccourcis gardent celle de jour ; la fenêtre et l'horloge suivent l'ambiance.
pub fn icon(night: bool) -> Option<PathBuf> {
    let feed = cached()?;
    let lamp = &feed["season"]["night"]["icon"];
    let i = if night && lamp.is_object() {
        lamp
    } else {
        &feed["season"]["icon"]
    };
    let name = image_name(i["url"].as_str()?, i["sha"].as_str()?, i["size"].as_u64()?)?;
    let dir = dirs::get().own.join("icones");
    let to = dir.join(format!("saison-{}-{}.ico", feed["season"]["id"], &name[..8]));
    if !to.exists() {
        fs::create_dir_all(&dir).ok()?;
        fs::copy(folder().join(&name), &to).ok()?;
    }
    Some(to)
}

/// Couleur peinte avant la première image : le ciel de la saison, pour ne jamais ouvrir sur un éclair noir.
pub fn sky(night: bool) -> (u8, u8, u8) {
    let feed = fs::read(file()).ok().and_then(|b| parse(&b));
    let season = feed.as_ref().map(|f| &f["season"]);
    let color = season.and_then(|s| {
        s["night"]["theme"]["sky"]
            .as_str()
            .filter(|_| night)
            .or(s["theme"]["sky"].as_str())
    });
    color
        .and_then(|c| u32::from_str_radix(c.strip_prefix('#')?, 16).ok())
        .map_or(if night { (26, 17, 72) } else { (116, 203, 232) }, |c| {
            ((c >> 16) as u8, (c >> 8) as u8, c as u8)
        })
}

static REFRESH: Mutex<()> = Mutex::new(());
/// Demande la saison au serveur. Les images sont téléchargées et vérifiées avant d'être montrées.
fn refresh(app: &tauri::AppHandle) -> Result<Value> {
    let _one = REFRESH.lock().unwrap_or_else(|e| e.into_inner());
    let http = Http::open(75000)?;
    let data = http.read("/launcher/feed.json", 4 * 1024 * 1024)?;
    let feed = parse(&data).ok_or_else(|| fault("server", "Flux de saison illisible"))?;
    let dir = folder();
    fs::create_dir_all(&dir)?;
    let mut list = Vec::new();
    images(&feed, &mut list);
    if list.len() > 80 || list.iter().map(|i| i.size).sum::<u64>() > TOTAL_MAX {
        return Err(fault("server", "Flux de saison trop lourd"));
    }
    for i in list.iter().filter(|i| !has(&dir, i)) {
        let body = http.read(&i.url, i.size as usize)?;
        if body.len() as u64 != i.size || hex(&Sha256::digest(&body)) != i.sha {
            return Err(fault("corrupt", format!("Image de saison abîmée ({})", i.url)));
        }
        save(&dir.join(&i.name), &body)?;
    }
    if fs::read(file()).ok().as_deref() != Some(&data[..]) {
        save(&file(), &data)?;
        log::line(format!(
            "saison {} · notes {}",
            feed["season"]["id"], feed["game"]["version"]
        ));
        let keep: HashSet<_> = list.into_iter().map(|i| i.name).collect();
        for entry in fs::read_dir(&dir).into_iter().flatten().flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name != "flux.json" && !keep.contains(&name) {
                let _ = fs::remove_file(entry.path());
            }
        }
        shell::dress(app);
    }
    Ok(feed)
}
#[tauri::command]
pub async fn season_refresh(app: tauri::AppHandle) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move || refresh(&app))
        .await
        .map_err(|e| fault("unknown", e.to_string()))?
}
/// Image de saison demandée par la page (http://saison.localhost/<empreinte>.webp).
pub fn serve(path: &str) -> Option<(Vec<u8>, &'static str)> {
    let name = path.trim_start_matches('/');
    let (sha, ext) = name.split_once('.')?;
    let mime = match ext {
        "webp" => "image/webp",
        "jpg" => "image/jpeg",
        "png" => "image/png",
        "ico" => "image/x-icon",
        _ => return None,
    };
    if sha.len() != 64 || !sha.bytes().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    Some((fs::read(folder().join(name)).ok()?, mime))
}
pub fn clear() -> u64 {
    let dir = folder();
    let size = crate::shell::weigh(&dir);
    let _ = fs::remove_dir_all(&dir);
    size
}
