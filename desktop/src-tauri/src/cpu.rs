//! Réglages du processeur pour le jeu (Windows) :
//! - priorité « au-dessus de la normale » pour le lanceur et tous les processus WebView2 du jeu (rendu, GPU…)
//! - pas de bridage « économie d'énergie » (EcoQoS) par Windows
//! - meilleurs cœurs selon la topologie RÉELLE : CCD avec le plus gros cache L3 (Ryzen X3D à 2 CCD),
//!   cœurs performance (Intel hybride) ; sinon aucune restriction (le planificateur de Windows fait déjà bien).
//! - sur un Ryzen à deux moitiés, le rangement passe par les « CPU Sets » de Windows et non par l'affinité : un logiciel
//!   comme Process Lasso remet l'affinité de msedgewebview2.exe à sa façon en moins d'une seconde, pas les CPU Sets.
//!   Seuls les fils qui font l'image sont rangés (voir HOT), dans les deux processus lourds (voir heavy). Tout le reste
//!   (ramasse-miettes, décodage, fils de fond du pilote, son, réseau) reste libre : mesuré, le jeu enfermé en entier gèle
//!   parfois 25 à 40 ms, même au calme ; avec les seuls fils de l'image, aucun gel et plus d'images.
//! - un processeur sans moitié meilleure que l'autre (celui de la plupart des joueurs) : aucun cœur n'est imposé (voir pick).
//! - réglage « bestCores » du launcher : coupé, aucun cœur n'est imposé ; priorité et refus du bridage restent.
//! Tout est « au mieux » : une erreur est ignorée, rien n'est modifié dans le système (seulement ces processus, jusqu'à leur fermeture).
#[cfg(windows)]
pub fn start() {
    std::thread::spawn(|| {
        let to = place();
        let mut told = Vec::new();
        loop {
            // les processus WebView2 démarrent après la fenêtre (et le processus GPU peut redémarrer) : on repasse quelques fois
            for i in 0..14 {
                let settled = unsafe { tune_tree(&to, i == 13) };
                if told != settled {
                    crate::log::line(format!("cœurs : {} processus du jeu sur la moitié à grand cache", settled.len()));
                    told = settled;
                }
                std::thread::sleep(std::time::Duration::from_secs(if i < 6 { 2 } else { 10 }));
            }
            // ensuite plus rien à faire, sauf si l'un d'eux s'arrête (moteur graphique relancé en pleine partie) : on recommence
            if !unsafe { one_ends(&told) } { return; }
        }
    });
}
#[cfg(not(windows))]
pub fn start() {}

/// Où ranger le jeu : masque des meilleurs cœurs (0 = partout) et, pour un processeur à deux moitiés, leurs CPU Sets.
/// Liste vide : rangement par affinité, comme avant.
#[cfg(windows)]
pub struct Place { pub mask: usize, pub sets: Vec<u32> }
#[cfg(windows)]
fn place() -> Place {
    let (mask, why) = chosen();
    place_for(mask, why, &cpu_set_table())
}
/// Rangement pour un choix donné (pick) et la table des processeurs de Windows.
#[cfg(windows)]
pub fn place_for(mask: usize, why: &str, table: &[u8]) -> Place {
    let mut sets = if why == "x3d" { cpu_set_ids(table, mask) } else { Vec::new() };
    if sets.len() != mask.count_ones() as usize { sets.clear(); }
    Place { mask, sets }
}
/// Meilleurs cœurs, sauf si le joueur a coupé le rangement.
#[cfg(windows)]
fn chosen() -> (usize, &'static str) {
    if crate::prefs::get().best_cores { best_cores() } else { (0, "all") }
}

/// Dort jusqu'à la fin de l'un de ces processus, sans rien coûter. Faux s'il n'y a rien à attendre.
#[cfg(windows)]
unsafe fn one_ends(pids: &[u32]) -> bool {
    use windows_sys::Win32::Foundation::{CloseHandle, WAIT_FAILED};
    use windows_sys::Win32::System::Threading::{OpenProcess, WaitForMultipleObjects, INFINITE, PROCESS_SYNCHRONIZE};
    // 64 : limite de Windows
    let all: Vec<_> = pids.iter().take(64).map(|&p| OpenProcess(PROCESS_SYNCHRONIZE, 0, p)).filter(|h| !h.is_null()).collect();
    // l'un d'eux s'est déjà arrêté : pas d'attente
    let ended = all.len() < pids.len().min(64)
        || (!all.is_empty() && WaitForMultipleObjects(all.len() as u32, all.as_ptr(), 0, INFINITE) != WAIT_FAILED);
    for h in all { CloseHandle(h); }
    ended
}

/// Règle tous les processus du jeu. Renvoie les processus lourds rangés par CPU Sets.
#[cfg(windows)]
pub unsafe fn tune_tree(to: &Place, last: bool) -> Vec<u32> {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::*;
    let tree = crate::sys::game_tree(GetCurrentProcessId());
    let mut settled = Vec::new();
    for pid in tree {
        let h = OpenProcess(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if h.is_null() { continue; }
        // une priorité « haute » est laissée en place : le joueur a pu la choisir lui-même (« temps réel », trop forte, est ramenée)
        if GetPriorityClass(h) != HIGH_PRIORITY_CLASS { SetPriorityClass(h, ABOVE_NORMAL_PRIORITY_CLASS); }
        let st = PROCESS_POWER_THROTTLING_STATE { Version: PROCESS_POWER_THROTTLING_CURRENT_VERSION, ControlMask: PROCESS_POWER_THROTTLING_EXECUTION_SPEED, StateMask: 0 };
        SetProcessInformation(h, ProcessPowerThrottling, &st as *const _ as *const _, std::mem::size_of::<PROCESS_POWER_THROTTLING_STATE>() as u32);
        // rôle illisible : affinité, comme avant. Fils introuvables : ils viennent peut-être de naître, l'affinité n'est posée qu'au dernier passage
        let done = !to.sets.is_empty() && match command(h) {
            Some(c) if heavy(&c) => { let ok = settle(h, pid, to); if ok { settled.push(pid); } ok || !last }
            Some(_) => true,
            None => false,
        };
        if to.mask != 0 && !done { SetProcessAffinityMask(h, to.mask); }
        CloseHandle(h);
    }
    settled
}

/// Les deux processus qui font l'image : le rendu (calcul du jeu) et le processus graphique (qui parle à la carte).
/// Ils s'échangent chaque image : ils restent donc sur le même cache. Réseau, son, fichiers et fenêtre restent libres.
pub fn heavy(command: &str) -> bool {
    command.split_whitespace().any(|a| a == "--type=renderer" || a == "--type=gpu-process")
}
/// Ligne de commande d'un processus, None si Windows refuse de la donner.
#[cfg(windows)]
pub unsafe fn command(h: windows_sys::Win32::Foundation::HANDLE) -> Option<String> {
    use windows_sys::Wdk::System::Threading::{NtQueryInformationProcess, ProcessCommandLineInformation};
    let mut len = 0u32;
    NtQueryInformationProcess(h, ProcessCommandLineInformation, std::ptr::null_mut(), 0, &mut len);
    let mut buf = vec![0u8; len as usize];
    if len == 0 || NtQueryInformationProcess(h, ProcessCommandLineInformation, buf.as_mut_ptr() as *mut _, len, &mut len) < 0 { return None; }
    // UNICODE_STRING : taille du texte en octets, puis son adresse ; le texte suit
    let bytes = u16::from_le_bytes(buf.get(..2)?.try_into().ok()?) as usize;
    let head = 2 * std::mem::size_of::<usize>();
    let text: Vec<u16> = buf.get(head..head + bytes)?.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
    Some(String::from_utf16_lossy(&text))
}
/// Les fils qui font l'image. Les autres (ramasse-miettes, décodage, fils de fond du pilote) restent libres : si la moitié
/// est pleine, ils finissent leur travail ailleurs au lieu de faire attendre le jeu.
const HOT: [&str; 5] = ["CrRendererMain", "Compositor", "CrGpuMain", "VizCompositorThread", "Chrome_ChildIOThread"];
/// Range les fils qui font l'image d'un processus, une seule fois chacun. Faux si aucun n'est rangé.
#[cfg(windows)]
pub unsafe fn settle(h: windows_sys::Win32::Foundation::HANDLE, pid: u32, to: &Place) -> bool {
    use windows_sys::Win32::Foundation::{CloseHandle, LocalFree, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::*;
    use windows_sys::Win32::System::Threading::*;
    // l'affinité passe avant les CPU Sets, et un processus naît avec celle de son parent (l'Explorateur peut être limité
    // à l'autre moitié) : on y ajoute les cœurs voulus
    let (mut now, mut all) = (0usize, 0usize);
    if GetProcessAffinityMask(h, &mut now, &mut all) != 0 && now & to.mask != to.mask { SetProcessAffinityMask(h, now | to.mask); }
    let snap = CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0);
    if snap == INVALID_HANDLE_VALUE { return false; }
    let mut done = false;
    let mut e: THREADENTRY32 = std::mem::zeroed();
    e.dwSize = std::mem::size_of::<THREADENTRY32>() as u32;
    let mut more = Thread32First(snap, &mut e) != 0;
    while more {
        if e.th32OwnerProcessID == pid {
            let t = OpenThread(THREAD_QUERY_LIMITED_INFORMATION | THREAD_SET_LIMITED_INFORMATION, 0, e.th32ThreadID);
            if !t.is_null() {
                let mut name: *mut u16 = std::ptr::null_mut();
                if GetThreadDescription(t, &mut name) >= 0 && !name.is_null() {
                    let len = (0..64).take_while(|&i| *name.add(i) != 0).count();
                    let text = String::from_utf16_lossy(std::slice::from_raw_parts(name, len));
                    LocalFree(name as _);
                    if HOT.contains(&text.as_str()) {
                        // déjà rangé : on n'y retouche pas (reposer le rangement déplace le fil)
                        let mut n = 0u32;
                        GetThreadSelectedCpuSets(t, std::ptr::null_mut(), 0, &mut n);
                        done |= n as usize == to.sets.len() || SetThreadSelectedCpuSets(t, to.sets.as_ptr(), to.sets.len() as u32) != 0;
                    }
                }
                CloseHandle(t);
            }
        }
        more = Thread32Next(snap, &mut e) != 0;
    }
    CloseHandle(snap);
    done
}
/// Table des processeurs logiques de Windows (suite de SYSTEM_CPU_SET_INFORMATION), vide en cas d'échec.
#[cfg(windows)]
pub fn cpu_set_table() -> Vec<u8> {
    use windows_sys::Win32::System::SystemInformation::GetSystemCpuSetInformation;
    unsafe {
        let mut len = 0u32;
        GetSystemCpuSetInformation(std::ptr::null_mut(), 0, &mut len, std::ptr::null_mut(), 0);
        let mut buf = vec![0u8; len as usize];
        if len == 0 || GetSystemCpuSetInformation(buf.as_mut_ptr() as *mut _, len, &mut len, std::ptr::null_mut(), 0) == 0 { return Vec::new(); }
        buf
    }
}
/// Identifiants des CPU Sets d'un masque du groupe 0, dans l'ordre. Chaque fiche : taille (4), type (4), identifiant (4), groupe (2), processeur (1).
pub fn cpu_set_ids(table: &[u8], mask: usize) -> Vec<u32> {
    let mut ids = Vec::new();
    let mut off = 0usize;
    while let Some(e) = table.get(off..off + 15) {
        let word = |at: usize| u32::from_le_bytes([e[at], e[at + 1], e[at + 2], e[at + 3]]);
        let size = word(0) as usize;
        if size < 15 { break; }
        let cpu = e[14] as u32;
        if e[12] == 0 && e[13] == 0 && cpu < usize::BITS && mask >> cpu & 1 == 1 { ids.push(word(8)); }
        off += size;
    }
    ids.sort_unstable();
    ids
}

/// Ce qui a été détecté, pour l'afficher dans les paramètres du jeu. « choice » : ce processeur a de meilleurs cœurs que les autres.
pub fn info() -> String {
    #[cfg(windows)] { let (m, why) = chosen(); let n = std::thread::available_parallelism().map(|x| x.get()).unwrap_or(0);
        return format!("{{\"logical\":{},\"chosen\":{},\"mode\":\"{}\",\"choice\":{}}}", n, if m == 0 { n as u32 } else { m.count_ones() }, why, best_cores().0 != 0); }
    #[allow(unreachable_code)] String::from("{}")
}
/// Le choix, à partir de ce que Windows dit du processeur : caches L3 (taille, masque) et cœurs (classe d'efficacité, numéro).
/// Masque des meilleurs cœurs logiques (groupe 0), ou 0 = pas de restriction ; + la raison.
pub fn pick(l3: &[(u32, usize)], cores: &[(u8, u8)]) -> (usize, &'static str) {
    // 1) cache L3 : s'il y en a plusieurs de tailles différentes (Ryzen X3D 7900X3D/7950X3D/9900X3D/9950X3D), on garde le plus gros
    if l3.len() > 1 {
        let all = l3.iter().fold(0, |a, x| a | x.1);
        let max = l3.iter().map(|x| x.0).max().unwrap_or(0);
        let min = l3.iter().map(|x| x.0).min().unwrap_or(0);
        if max > min + min / 4 { // nettement plus gros (96 Mo contre 32 Mo) : c'est le cache 3D
            let m: usize = l3.iter().filter(|x| x.0 == max).map(|x| x.1).fold(0, |a, b| a | b);
            if m != 0 && m != all { return (m, "x3d"); }
        }
    }
    // 2) Intel hybride : cœurs de la classe d'efficacité la plus haute (P-cores)
    let maxc = cores.iter().map(|c| c.0).max().unwrap_or(0);
    let minc = cores.iter().map(|c| c.0).min().unwrap_or(0);
    if maxc > minc {
        let m = cores.iter().filter(|c| c.0 == maxc && (c.1 as u32) < usize::BITS).fold(0usize, |a, c| a | (1usize << c.1));
        if m != 0 { return (m, "hybrid"); }
    }
    (0, "all")
}
/// Ce que Windows dit de ce processeur, puis le choix (pick).
#[cfg(windows)]
fn best_cores() -> (usize, &'static str) {
    use windows_sys::Win32::System::SystemInformation::*;
    let mut l3: Vec<(u32, usize)> = Vec::new(); // (taille, masque)
    let mut cores: Vec<(u8, u8)> = Vec::new(); // (classe, index logique)
    unsafe {
        let mut len = 0u32;
        GetLogicalProcessorInformationEx(RelationCache, std::ptr::null_mut(), &mut len);
        if len > 0 {
            let mut buf = vec![0u8; len as usize];
            if GetLogicalProcessorInformationEx(RelationCache, buf.as_mut_ptr() as *mut _, &mut len) != 0 {
                let mut off = 0usize;
                while off + 8 <= len as usize {
                    let rel = u32::from_le_bytes(buf[off..off + 4].try_into().unwrap());
                    let size = u32::from_le_bytes(buf[off + 4..off + 8].try_into().unwrap()) as usize;
                    if size == 0 { break; }
                    if rel == RelationCache as u32 && off + 50 <= buf.len() {
                        let level = buf[off + 8];
                        let csize = u32::from_le_bytes(buf[off + 12..off + 16].try_into().unwrap());
                        let group = u16::from_le_bytes(buf[off + 48..off + 50].try_into().unwrap());
                        let m = u64::from_le_bytes(buf[off + 40..off + 48].try_into().unwrap()) as usize;
                        if level == 3 && group == 0 { l3.push((csize, m)); }
                    }
                    off += size;
                }
            }
        }
        let mut len2 = 0u32;
        GetSystemCpuSetInformation(std::ptr::null_mut(), 0, &mut len2, std::ptr::null_mut(), 0);
        if len2 > 0 {
            let mut buf = vec![0u8; len2 as usize];
            if GetSystemCpuSetInformation(buf.as_mut_ptr() as *mut _, len2, &mut len2, std::ptr::null_mut(), 0) != 0 {
                let mut off = 0usize;
                while off + 8 <= len2 as usize {
                    let size = u32::from_le_bytes(buf[off..off + 4].try_into().unwrap()) as usize;
                    if size == 0 { break; }
                    // SYSTEM_CPU_SET_INFORMATION : Size, Type, puis Id(4) Group(2) LogicalProcessorIndex(1) CoreIndex(1) LLC(1) Numa(1) EfficiencyClass(1)
                    if off + 19 <= buf.len() {
                        let group = u16::from_le_bytes(buf[off + 12..off + 14].try_into().unwrap());
                        if group == 0 { cores.push((buf[off + 18], buf[off + 14])); }
                    }
                    off += size;
                }
            }
        }
    }
    pick(&l3, &cores)
}
