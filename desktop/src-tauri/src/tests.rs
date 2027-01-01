//! cargo test --features launcher-test : dossiers de test à côté du programme, serveur local, jamais ceux du joueur.
use crate::{cpu, dirs, engine, fault::Fault, feed, fetch::Fetch, library::*, newer, prefs, shell, sys};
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
fn only_heavy_processes_are_settled() {
    assert!(cpu::heavy(r#""C:\x y\msedgewebview2.exe" --type=renderer --lang=fr"#));
    assert!(cpu::heavy("msedgewebview2.exe --type=gpu-process --no-sandbox"));
    for other in ["PrototypeLauncher.exe --game", "msedgewebview2.exe --embedded-browser-webview=1", "msedgewebview2.exe --type=utility --utility-sub-type=audio.mojom.AudioService", "msedgewebview2.exe --type=crashpad-handler"] {
        assert!(!cpu::heavy(other), "{other}");
    }
}
#[test]
fn cpu_sets_follow_the_mask() {
    // fiches de 32 octets, comme celles de Windows : identifiant 256 + n pour le processeur n, puis une fiche d'un autre groupe
    let card = |cpu: u8, group: u8| {
        let mut e = vec![0u8; 32];
        e[0] = 32;
        e[8..12].copy_from_slice(&(256 + cpu as u32 + 1000 * group as u32).to_le_bytes());
        e[12] = group;
        e[14] = cpu;
        e
    };
    let mut table: Vec<u8> = (0..32).rev().flat_map(|n| card(n, 0)).collect();
    table.extend(card(3, 1));
    assert_eq!(cpu::cpu_set_ids(&table, 0xffff), (256..272).collect::<Vec<u32>>());
    assert_eq!(cpu::cpu_set_ids(&table, 0xffff_0000), (272..288).collect::<Vec<u32>>());
    assert!(cpu::cpu_set_ids(&table, 0).is_empty() && cpu::cpu_set_ids(&[], 1).is_empty());
    assert!(cpu::cpu_set_ids(&[0; 40], 1).is_empty());
}
/// Les deux essais suivants changent les cœurs du programme de test : jamais en même temps.
static CORES: Mutex<()> = Mutex::new(());
/// Passage complet sur un faux jeu (un petit programme dont la ligne de commande annonce le rôle de rendu) : rangement normal,
/// repli sur l'affinité quand Windows refuse les CPU Sets, rien quand le réglage est coupé, priorité haute laissée en place.
#[test]
fn a_whole_pass_settles_falls_back_and_stays_out() {
    use windows_sys::Win32::System::Threading::*;
    let _lock = CORES.lock().unwrap_or_else(|e| e.into_inner());
    let mut child = std::process::Command::new("cmd").args(["/c", "ping -n 30 127.0.0.1 >nul & rem", "--type=renderer"]).spawn().unwrap();
    let pid = child.id();
    unsafe {
        let me = GetCurrentProcess();
        let game = OpenProcess(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        let mask = |h| { let (mut now, mut all) = (0usize, 0usize); assert!(GetProcessAffinityMask(h, &mut now, &mut all) != 0); (now, all) };
        let count = |h| { let mut n = 0u32; GetProcessDefaultCpuSets(h, std::ptr::null_mut(), 0, &mut n); n };
        let (start, all) = mask(me);
        // les deux premiers processeurs permis à ce programme de test
        let first = start & start.wrapping_neg();
        let rest = start & !first;
        let two = first | (rest & rest.wrapping_neg());
        // 1) réglage coupé : ni affinité, ni CPU Sets
        assert!(cpu::tune_tree(&cpu::Place { mask: 0, sets: Vec::new() }, true).is_empty());
        assert_eq!((mask(game).0, count(game), count(me)), (start, 0, 0));
        // 2) aucun fil au nom connu : rien n'est touché tant que ce n'est pas le dernier passage, et la priorité haute reste
        assert!(SetPriorityClass(game, HIGH_PRIORITY_CLASS) != 0);
        let sets = cpu::cpu_set_ids(&cpu::cpu_set_table(), two);
        let to = cpu::Place { mask: two, sets };
        assert!(cpu::tune_tree(&to, false).is_empty());
        assert_eq!((mask(game).0, count(game), count(me), GetPriorityClass(game)), (start, 0, 0, HIGH_PRIORITY_CLASS));
        // 3) dernier passage : affinité, comme avant
        assert!(cpu::tune_tree(&to, true).is_empty());
        assert_eq!((mask(game).0, count(game)), (two, 0));
        SetProcessAffinityMask(me, start & all);
        SetPriorityClass(me, NORMAL_PRIORITY_CLASS);
        windows_sys::Win32::Foundation::CloseHandle(game);
    }
    // le petit programme et son « ping » s'arrêtent seuls au bout de 30 s ; on ferme quand même le nôtre
    child.kill().unwrap();
    child.wait().unwrap();
}
/// PC sans moitié meilleure que l'autre (celui de la plupart des joueurs) : aucun cœur n'est choisi, et un passage complet,
/// même le dernier (celui du repli), ne pose ni affinité ni CPU Sets, ni sur le processus ni sur ses fils.
#[test]
fn ordinary_processors_are_left_alone() {
    use windows_sys::Win32::System::Threading::*;
    let _lock = CORES.lock().unwrap_or_else(|e| e.into_inner());
    let same = |n: u8| (0..n).map(|i| (0u8, i)).collect::<Vec<_>>();
    let ordinary: [(&str, Vec<(u32, usize)>, Vec<(u8, u8)>); 5] = [
        ("Ryzen 5 5600 : un seul cache", vec![(32 << 20, 0xfff)], same(12)),
        ("Ryzen 9 5950X : deux caches égaux", vec![(32 << 20, 0xffff), (32 << 20, 0xffff_0000)], same(32)),
        ("Intel sans petits cœurs", vec![(16 << 20, 0xff)], (0..8).map(|i| (1u8, i)).collect()),
        ("Ryzen 7 7800X3D : un seul grand cache", vec![(96 << 20, 0xffff)], same(16)),
        ("rien de lisible", vec![], vec![]),
    ];
    let mut child = std::process::Command::new("cmd").args(["/c", "ping -n 30 127.0.0.1 >nul & rem", "--type=renderer"]).spawn().unwrap();
    // un fil au nom de ceux qui font l'image, dans le programme de test
    let wait = std::sync::Arc::new(std::sync::Barrier::new(2));
    let other = wait.clone();
    let hot = std::thread::Builder::new().name("CrRendererMain".into()).spawn(move || { other.wait(); other.wait(); }).unwrap();
    wait.wait();
    unsafe {
        use std::os::windows::io::AsRawHandle;
        let game = OpenProcess(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, 0, child.id());
        let mask = |h| { let (mut now, mut all) = (0usize, 0usize); assert!(GetProcessAffinityMask(h, &mut now, &mut all) != 0); now };
        let count = |h| { let mut n = 0u32; GetProcessDefaultCpuSets(h, std::ptr::null_mut(), 0, &mut n); n };
        let thread = || { let mut n = 0u32; GetThreadSelectedCpuSets(hot.as_raw_handle() as _, std::ptr::null_mut(), 0, &mut n); n };
        let (start, mine) = (mask(game), mask(GetCurrentProcess()));
        for (name, l3, cores) in &ordinary {
            let (m, why) = cpu::pick(l3, cores);
            assert_eq!((m, why), (0, "all"), "{name}");
            let to = cpu::place_for(m, why, &cpu::cpu_set_table());
            assert!(to.mask == 0 && to.sets.is_empty(), "{name}");
            for last in [false, true] {
                assert!(cpu::tune_tree(&to, last).is_empty(), "{name}");
                assert_eq!((mask(game), count(game), mask(GetCurrentProcess()), count(GetCurrentProcess()), thread()), (start, 0, mine, 0, 0), "{name}");
            }
        }
        // les deux sortes de processeurs reconnues, pour être sûr que l'essai ci-dessus ne passe pas par hasard
        assert_eq!(cpu::pick(&[(96 << 20, 0xffff), (32 << 20, 0xffff_0000)], &same(32)), (0xffff, "x3d"));
        let hybrid: Vec<(u8, u8)> = (0..24).map(|i| (if i < 16 { 1u8 } else { 0 }, i)).collect();
        assert_eq!(cpu::pick(&[(36 << 20, 0xff_ffff)], &hybrid), (0xffff, "hybrid"));
        // Intel à deux sortes de cœurs : affinité, comme avant, jamais de CPU Sets
        assert!(cpu::place_for(0xffff, "hybrid", &cpu::cpu_set_table()).sets.is_empty());
        SetPriorityClass(GetCurrentProcess(), NORMAL_PRIORITY_CLASS);
        windows_sys::Win32::Foundation::CloseHandle(game);
    }
    wait.wait();
    hot.join().unwrap();
    child.kill().unwrap();
    child.wait().unwrap();
}
/// Les vrais appels de Windows, sur le programme de test seulement.
#[test]
fn cpu_sets_hold_on_this_process() {
    let _lock = CORES.lock().unwrap_or_else(|e| e.into_inner());
    use windows_sys::Win32::System::Threading::GetCurrentProcess;
    let sets = cpu::cpu_set_ids(&cpu::cpu_set_table(), 1);
    assert_eq!(sets.len(), 1);
    let to = cpu::Place { mask: 1, sets };
    unsafe {
        let me = GetCurrentProcess();
        assert!(cpu::command(me).unwrap().contains(".exe"));
        // un fil du programme de test porte un nom connu : il est trouvé et rangé ; un refus de Windows se voit
        let wait = std::sync::Arc::new(std::sync::Barrier::new(2));
        let other = wait.clone();
        let hot = std::thread::Builder::new().name("CrGpuMain".into()).spawn(move || { other.wait(); other.wait(); }).unwrap();
        wait.wait();
        let refused = cpu::settle(me, std::process::id(), &cpu::Place { mask: 1, sets: vec![9_999_999, 9_999_998] });
        let found = cpu::settle(me, std::process::id(), &to) && cpu::settle(me, std::process::id(), &to);
        wait.wait();
        hot.join().unwrap();
        assert!(found && !refused);
    }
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
