//! Réglages du processeur pour le jeu (Windows) :
//! - priorité « au-dessus de la normale » pour le lanceur et tous les processus WebView2 du jeu (rendu, GPU…)
//! - pas de bridage « économie d'énergie » (EcoQoS) par Windows
//! - meilleurs cœurs selon la topologie RÉELLE : CCD avec le plus gros cache L3 (Ryzen X3D à 2 CCD),
//!   cœurs performance (Intel hybride) ; sinon aucune restriction (le planificateur de Windows fait déjà bien).
//! Tout est « au mieux » : une erreur est ignorée, rien n'est modifié dans le système (seulement ces processus, jusqu'à leur fermeture).
#[cfg(windows)]
pub fn start() {
    std::thread::spawn(|| {
        let (mask, _) = best_cores();
        // les processus WebView2 démarrent après la fenêtre (et le processus GPU peut redémarrer) : on repasse quelques fois
        for i in 0..14 {
            unsafe { tune_tree(mask) };
            std::thread::sleep(std::time::Duration::from_secs(if i < 6 { 2 } else { 10 }));
        }
    });
}
#[cfg(not(windows))]
pub fn start() {}

#[cfg(windows)]
unsafe fn tune_tree(mask: usize) {
    use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::*;
    use windows_sys::Win32::System::Threading::*;
    let me = GetCurrentProcessId();
    let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if snap == INVALID_HANDLE_VALUE { return; }
    let mut pairs: Vec<(u32, u32)> = Vec::new();
    let mut e: PROCESSENTRY32W = std::mem::zeroed();
    e.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
    if Process32FirstW(snap, &mut e) != 0 {
        loop { pairs.push((e.th32ProcessID, e.th32ParentProcessID)); if Process32NextW(snap, &mut e) == 0 { break; } }
    }
    CloseHandle(snap);
    // descendants du lanceur (WebView2 : navigateur → rendu, GPU, utilitaires)
    let mut tree = vec![me];
    let mut k = 0;
    while k < tree.len() { let p = tree[k]; for &(c, pp) in &pairs { if pp == p && c != p && !tree.contains(&c) { tree.push(c); } } k += 1; }
    for pid in tree {
        let h = OpenProcess(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if h.is_null() { continue; }
        SetPriorityClass(h, ABOVE_NORMAL_PRIORITY_CLASS);
        let st = PROCESS_POWER_THROTTLING_STATE { Version: PROCESS_POWER_THROTTLING_CURRENT_VERSION, ControlMask: PROCESS_POWER_THROTTLING_EXECUTION_SPEED, StateMask: 0 };
        SetProcessInformation(h, ProcessPowerThrottling, &st as *const _ as *const _, std::mem::size_of::<PROCESS_POWER_THROTTLING_STATE>() as u32);
        if mask != 0 { SetProcessAffinityMask(h, mask); }
        CloseHandle(h);
    }
}

/// Ce qui a été détecté, pour l'afficher dans les paramètres du jeu.
pub fn info() -> String {
    #[cfg(windows)] { let (m, why) = best_cores(); let n = std::thread::available_parallelism().map(|x| x.get()).unwrap_or(0);
        return format!("{{\"logical\":{},\"chosen\":{},\"mode\":\"{}\"}}", n, if m == 0 { n as u32 } else { m.count_ones() }, why); }
    #[allow(unreachable_code)] String::from("{}")
}
/// Masque des meilleurs cœurs logiques (groupe 0), ou 0 = pas de restriction ; + la raison.
#[cfg(windows)]
fn best_cores() -> (usize, &'static str) {
    use windows_sys::Win32::System::SystemInformation::*;
    unsafe {
        let mut all: usize = 0;
        // 1) cache L3 : s'il y en a plusieurs de tailles différentes (Ryzen X3D 7900X3D/7950X3D/9900X3D/9950X3D), on garde le plus gros
        let mut len = 0u32;
        GetLogicalProcessorInformationEx(RelationCache, std::ptr::null_mut(), &mut len);
        if len > 0 {
            let mut buf = vec![0u8; len as usize];
            if GetLogicalProcessorInformationEx(RelationCache, buf.as_mut_ptr() as *mut _, &mut len) != 0 {
                let mut l3: Vec<(u32, usize)> = Vec::new(); // (taille, masque)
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
                        if level == 3 && group == 0 { l3.push((csize, m)); all |= m; }
                    }
                    off += size;
                }
                if l3.len() > 1 {
                    let max = l3.iter().map(|x| x.0).max().unwrap_or(0);
                    let min = l3.iter().map(|x| x.0).min().unwrap_or(0);
                    if max > min + min / 4 { // nettement plus gros (96 Mo contre 32 Mo) : c'est le cache 3D
                        let m: usize = l3.iter().filter(|x| x.0 == max).map(|x| x.1).fold(0, |a, b| a | b);
                        if m != 0 && m != all { return (m, "x3d"); }
                    }
                }
            }
        }
        // 2) Intel hybride : cœurs de la classe d'efficacité la plus haute (P-cores)
        let mut len2 = 0u32;
        GetSystemCpuSetInformation(std::ptr::null_mut(), 0, &mut len2, std::ptr::null_mut(), 0);
        if len2 > 0 {
            let mut buf = vec![0u8; len2 as usize];
            if GetSystemCpuSetInformation(buf.as_mut_ptr() as *mut _, len2, &mut len2, std::ptr::null_mut(), 0) != 0 {
                let mut off = 0usize; let mut cores: Vec<(u8, u8)> = Vec::new(); // (classe, index logique)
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
                let maxc = cores.iter().map(|c| c.0).max().unwrap_or(0);
                let minc = cores.iter().map(|c| c.0).min().unwrap_or(0);
                if maxc > minc {
                    let m = cores.iter().filter(|c| c.0 == maxc && (c.1 as u32) < usize::BITS).fold(0usize, |a, c| a | (1usize << c.1));
                    if m != 0 { return (m, "hybrid"); }
                }
            }
        }
        (0, "all")
    }
}
