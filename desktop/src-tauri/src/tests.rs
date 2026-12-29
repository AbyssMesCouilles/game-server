//! cargo test --features launcher-test : dossiers de test à côté du programme, serveur local, jamais ceux du joueur.
use crate::{dirs, engine, fault::Fault, feed, fetch::Fetch, library::*, newer, prefs, shell, sys};
use serde_json::json;
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{Read, Write},
    net::TcpListener,
    sync::atomic::{AtomicBool, Ordering},
    sync::{Arc, Mutex},
    time::Duration,
};

#[test]
fn versions() {
    assert!(newer("0.4.0", "0.3.0") && newer("0.10.0", "0.9.2"));
    assert!(!newer("0.3.0", "0.4.0") && !newer("0.4.0", "0.4.0"));
}
#[test]
fn folders_stay_in_the_test() {
    let base = std::env::current_exe().unwrap().parent().unwrap().to_path_buf();
    let d = dirs::get();
    for p in [&d.config, &d.local, &d.own, &d.programs, &d.desktop, &d.start_menu, &d.pins] {
        assert!(p.starts_with(&base), "{}", p.display());
    }
}
#[test]
fn prefs_ignore_nonsense() {
    fs::create_dir_all(&dirs::get().config).unwrap();
    let p = prefs::patch(&json!({"limit": 800, "onPlay": "keep", "closeToTray": "oui", "inconnu": 1, "width": 12.0}));
    assert_eq!((p.limit, p.on_play.as_str(), p.close_to_tray), (800, "keep", false));
    assert!(p.width >= 960.0);
    let p = prefs::patch(&json!({"limit": 0, "onPlay": "n’importe quoi"}));
    assert_eq!(p.limit, 0);
    assert!(["hide", "keep", "quit"].contains(&p.on_play.as_str()));
}
#[test]
fn engine_trial_falls_back_once() {
    fs::create_dir_all(&dirs::get().config).unwrap();
    engine::set_graphics("vulkan".into()).unwrap();
    assert_eq!(engine::start().api, "vulkan");
    // le jeu ne confirme rien : retour à l'automatique, une seule fois
    assert_eq!(engine::abandon().as_deref(), Some("vulkan"));
    assert_eq!(engine::abandon(), None);
    engine::set_graphics("d3d11".into()).unwrap();
    engine::start();
    engine::graphics_ok().unwrap();
    assert_eq!(engine::abandon(), None);
    assert_eq!(engine::read().api, "d3d11");
}
#[test]
fn library_lock_is_exclusive() {
    let (a, b) = (Library::new().unwrap(), Library::new().unwrap());
    a.acquire(Duration::ZERO).unwrap();
    assert_eq!(b.acquire(Duration::ZERO).unwrap_err().code, "open");
    a.release();
    b.acquire(Duration::ZERO).unwrap();
}
#[test]
fn season_images_keep_to_their_folder() {
    for bad in ["/../library.lock", "/flux.json", "/abc.webp", "/%2e%2e/x.png", ""] {
        assert!(feed::serve(bad).is_none(), "{bad}");
    }
}
#[test]
fn processes() {
    assert!(sys::alive(std::process::id()));
    let mut child = std::process::Command::new("cmd").args(["/c", "exit 76"]).spawn().unwrap();
    sys::wait_tree(child.id(), Duration::from_secs(5));
    assert_eq!(child.wait().unwrap().code(), Some(76));
}
#[test]
fn shortcuts_and_autostart_come_and_go() {
    for place in ["desktop", "menu", "startup"] {
        for on in [true, false] {
            let r = tauri::async_runtime::block_on(shell::set_link(place.into(), on)).unwrap();
            assert_eq!(r[place], on, "{place}");
        }
    }
}

/// Petit serveur de fichiers avec reprise. Il coupe la première réponse au milieu.
fn serve(body: Vec<u8>) -> Arc<Mutex<Vec<String>>> {
    let server = TcpListener::bind("127.0.0.1:0").unwrap();
    std::env::set_var("PROTOTYPE_TEST_PORT", server.local_addr().unwrap().port().to_string());
    let asked = Arc::new(Mutex::new(Vec::new()));
    let log = asked.clone();
    std::thread::spawn(move || {
        for stream in server.incoming() {
            let mut s = stream.unwrap();
            let (mut head, mut one) = (Vec::new(), [0u8; 1]);
            while !head.ends_with(b"\r\n\r\n") && s.read(&mut one).unwrap_or(0) == 1 {
                head.push(one[0]);
            }
            let head = String::from_utf8_lossy(&head).to_lowercase();
            let range = head.lines().find_map(|l| l.strip_prefix("range: bytes="));
            let from: usize = range
                .and_then(|r| r.split('-').next()?.parse().ok())
                .unwrap_or(0);
            let first = {
                let mut log = log.lock().unwrap();
                log.push(range.unwrap_or("").to_string());
                log.len() == 1
            };
            let n = body.len();
            let status = if range.is_some() { "206 Partial Content" } else { "200 OK" };
            let _ = write!(
                s,
                "HTTP/1.1 {status}\r\nContent-Length: {}\r\nContent-Range: bytes {from}-{}/{n}\r\nConnection: close\r\n\r\n",
                n - from,
                n - 1
            );
            let to = if first { from + (n - from) / 2 } else { n };
            let _ = s.write_all(&body[from..to]);
        }
    });
    asked
}
#[test]
fn a_cut_download_resumes() {
    let body: Vec<u8> = (0..3_000_000u32).map(|i| (i * 7 + i / 251) as u8).collect();
    let asked = serve(body.clone());
    let dir = dirs::get().own.join("essai-reprise");
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).unwrap();
    let to = dir.join("jeu.bin");
    let pack = Pack {
        size: body.len(),
        sha: hex(&Sha256::digest(&body)),
        ..Default::default()
    };
    let stop = AtomicBool::new(false);
    let mut get = Fetch::new(&stop, |_| {});
    let plan = get.plain("jeu", &pack, "/jeu.bin".into(), to.clone());
    get.run(&plan).unwrap();
    assert_eq!(fs::read(&to).unwrap(), body);
    let list = asked.lock().unwrap().clone();
    assert!(list.len() >= 2, "{list:?}");
    assert!(list[1..].iter().all(|r| !r.starts_with("0-") && !r.is_empty()), "{list:?}");

    // « Pause » : rien n'est perdu, et le fichier n'apparaît pas sous son vrai nom
    fs::remove_file(&to).unwrap();
    stop.store(true, Ordering::Relaxed);
    let plan = get.plain("jeu", &pack, "/jeu.bin".into(), to.clone());
    let e: Fault = get.run(&plan).unwrap_err();
    assert_eq!(e.code, "cancelled");
    assert!(!to.exists());

    // début de fichier abîmé : tout est repris, le résultat reste juste
    stop.store(false, Ordering::Relaxed);
    fs::write(to.with_extension("part"), vec![9u8; 1_000_000]).unwrap();
    let plan = get.plain("jeu", &pack, "/jeu.bin".into(), to.clone());
    get.run(&plan).unwrap();
    assert_eq!(fs::read(&to).unwrap(), body);
}
