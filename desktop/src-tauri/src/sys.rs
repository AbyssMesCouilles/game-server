// Outils Windows du lanceur : arbre des processus du jeu, relance propre, cartes graphiques et mémoire vidéo utilisée.

/// Processus du jeu : le lanceur et ses descendants (WebView2 : navigateur → GPU, rendus, utilitaires).
#[cfg(windows)]
pub fn game_tree(root: u32) -> Vec<u32> {
    use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::*;
    let mut pairs: Vec<(u32, u32)> = Vec::new();
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snap == INVALID_HANDLE_VALUE { return vec![root]; }
        let mut e: PROCESSENTRY32W = std::mem::zeroed();
        e.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        if Process32FirstW(snap, &mut e) != 0 {
            loop { pairs.push((e.th32ProcessID, e.th32ParentProcessID)); if Process32NextW(snap, &mut e) == 0 { break; } }
        }
        CloseHandle(snap);
    }
    let mut tree = vec![root];
    let mut k = 0;
    while k < tree.len() { let p = tree[k]; for &(c, pp) in &pairs { if pp == p && c != p && !tree.contains(&c) { tree.push(c); } } k += 1; }
    tree
}

/// Relance : le nouveau lanceur attend la fin de celui-ci ET de son moteur WebView2. Sans cette attente, il se rattache au
/// moteur encore ouvert et ignore les nouveaux réglages de démarrage (moteur graphique, VSync).
pub fn relaunch(app: &tauri::AppHandle, more: &[&str]) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    std::process::Command::new(exe).arg("--after").arg(std::process::id().to_string()).args(more).spawn().map_err(|e| e.to_string())?;
    app.exit(0);
    Ok(())
}

/// Le processus tourne-t-il encore ?
pub fn alive(pid: u32) -> bool {
    use windows_sys::Win32::Foundation::{CloseHandle, WAIT_TIMEOUT};
    use windows_sys::Win32::System::Threading::{OpenProcess, WaitForSingleObject, PROCESS_SYNCHRONIZE};
    unsafe {
        let h = OpenProcess(PROCESS_SYNCHRONIZE, 0, pid);
        if h.is_null() { return false; }
        let running = WaitForSingleObject(h, 0) == WAIT_TIMEOUT;
        CloseHandle(h);
        running
    }
}
/// Attend la fin d'un processus et de tous ses descendants, sauf celui-ci.
pub fn wait_tree(root: u32, patience: std::time::Duration) {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::{OpenProcess, WaitForSingleObject, PROCESS_SYNCHRONIZE};
    let end = std::time::Instant::now() + patience;
    let me = std::process::id();
    for p in game_tree(root).into_iter().filter(|&p| p != me) {
        unsafe {
            let h = OpenProcess(PROCESS_SYNCHRONIZE, 0, p);
            if h.is_null() { continue; }
            WaitForSingleObject(h, end.saturating_duration_since(std::time::Instant::now()).as_millis() as u32);
            CloseHandle(h);
        }
    }
}

/// Au démarrage après une relance (--after <pid>) : attend que l'ancien lanceur et tout son WebView2 soient fermés (10 s max).
#[cfg(windows)]
pub fn wait_previous() {
    let args: Vec<String> = std::env::args().collect();
    let Some(pid) = args.iter().position(|a| a == "--after").and_then(|i| args.get(i + 1)).and_then(|p| p.parse::<u32>().ok()) else { return };
    // l'ancien lanceur et son WebView2 (5 s au plus) ; PAS ce lanceur-ci : il a été lancé par l'ancien, donc il fait
    // partie de son arbre (avant : il attendait sa propre fin, soit 10 s de relance)
    wait_tree(pid, std::time::Duration::from_secs(5));
    std::thread::sleep(std::time::Duration::from_millis(150)); // fichiers du profil WebView2 libérés
}
#[cfg(not(windows))]
pub fn wait_previous() {}

#[cfg(windows)]
fn wide(s: &str) -> Vec<u16> { s.encode_utf16().chain(std::iter::once(0)).collect() }

/// Cartes graphiques installées (pilote d'affichage) : nom et mémoire vidéo dédiée en octets.
#[cfg(windows)]
pub fn adapters() -> Vec<(String, u64)> {
    use windows_sys::Win32::System::Registry::*;
    let mut out = Vec::new();
    for i in 0..16 {
        let key = wide(&format!("SYSTEM\\CurrentControlSet\\Control\\Class\\{{4d36e968-e325-11ce-bfc1-08002be10318}}\\{:04}", i));
        let mut name = [0u16; 256];
        let mut len = (name.len() * 2) as u32;
        let r = unsafe { RegGetValueW(HKEY_LOCAL_MACHINE, key.as_ptr(), wide("DriverDesc").as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), name.as_mut_ptr() as *mut _, &mut len) };
        if r != 0 { continue; }
        let n = String::from_utf16_lossy(&name[..(len as usize / 2).saturating_sub(1)]);
        let mut mem: u64 = 0;
        let mut ml = 8u32;
        let q = unsafe { RegGetValueW(HKEY_LOCAL_MACHINE, key.as_ptr(), wide("HardwareInformation.qwMemorySize").as_ptr(), RRF_RT_REG_QWORD, std::ptr::null_mut(), &mut mem as *mut u64 as *mut _, &mut ml) };
        if q != 0 {
            let mut m32: u32 = 0;
            let mut l = 4u32;
            if unsafe { RegGetValueW(HKEY_LOCAL_MACHINE, key.as_ptr(), wide("HardwareInformation.MemorySize").as_ptr(), RRF_RT_REG_DWORD | RRF_RT_REG_BINARY, std::ptr::null_mut(), &mut m32 as *mut u32 as *mut _, &mut l) } == 0 { mem = m32 as u64; }
        }
        out.push((n, mem));
    }
    out
}
#[cfg(not(windows))]
pub fn adapters() -> Vec<(String, u64)> { Vec::new() }

/// Mémoire vidéo dédiée réellement utilisée (compteurs « GPU Process Memory » de Windows, comme le Gestionnaire des tâches) :
/// (par le jeu, en tout sur la carte la plus chargée). None si ces compteurs n'existent pas sur ce Windows.
#[cfg(windows)]
pub fn vram_used() -> Option<(u64, u64)> {
    use std::sync::Mutex;
    use windows_sys::Win32::System::Performance::*;
    struct Pdh { q: isize, process: isize, adapter: isize }
    static PDH: Mutex<Option<Pdh>> = Mutex::new(None);
    unsafe fn values(c: isize) -> Vec<(String, i64)> {
        let (mut size, mut n) = (0u32, 0u32);
        if PdhGetFormattedCounterArrayW(c, PDH_FMT_LARGE, &mut size, &mut n, std::ptr::null_mut()) != PDH_MORE_DATA || size == 0 { return Vec::new(); }
        let mut buf = vec![0u64; (size as usize).div_ceil(8)];
        if PdhGetFormattedCounterArrayW(c, PDH_FMT_LARGE, &mut size, &mut n, buf.as_mut_ptr() as *mut PDH_FMT_COUNTERVALUE_ITEM_W) != 0 { return Vec::new(); }
        let items = std::slice::from_raw_parts(buf.as_ptr() as *const PDH_FMT_COUNTERVALUE_ITEM_W, n as usize);
        items.iter().map(|it| {
            let mut l = 0;
            while *it.szName.add(l) != 0 { l += 1; }
            (String::from_utf16_lossy(std::slice::from_raw_parts(it.szName, l)), it.FmtValue.Anonymous.largeValue)
        }).collect()
    }
    let mut g = PDH.lock().ok()?;
    unsafe {
        if g.is_none() {
            let mut q = 0isize;
            if PdhOpenQueryW(std::ptr::null(), 0, &mut q) != 0 { return None; }
            let (mut a, mut b) = (0isize, 0isize);
            if PdhAddEnglishCounterW(q, wide("\\GPU Process Memory(*)\\Dedicated Usage").as_ptr(), 0, &mut a) != 0
                || PdhAddEnglishCounterW(q, wide("\\GPU Adapter Memory(*)\\Dedicated Usage").as_ptr(), 0, &mut b) != 0 {
                PdhCloseQuery(q);
                return None;
            }
            *g = Some(Pdh { q, process: a, adapter: b });
        }
        let p = g.as_ref()?;
        if PdhCollectQueryData(p.q) != 0 { return None; }
        let tree = game_tree(std::process::id());
        // instances « pid_1234_luid_0x…_phys_0 » : seulement les processus du jeu
        let game: i64 = values(p.process).iter()
            .filter(|(n, _)| n.strip_prefix("pid_").and_then(|s| s.split('_').next()).and_then(|s| s.parse::<u32>().ok()).is_some_and(|pid| tree.contains(&pid)))
            .map(|x| x.1).sum();
        let total = values(p.adapter).iter().map(|x| x.1).max().unwrap_or(0);
        Some((game.max(0) as u64, total.max(0) as u64))
    }
}
#[cfg(not(windows))]
pub fn vram_used() -> Option<(u64, u64)> { None }

/// Le précédent exécutable ne prend pas le verrou de bibliothèque.
pub fn other_game()->bool{
    use windows_sys::Win32::{Foundation::{CloseHandle,INVALID_HANDLE_VALUE},System::Diagnostics::ToolHelp::*};
    unsafe{
        let snap=CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS,0);
        if snap==INVALID_HANDLE_VALUE{return true}
        let mut e:PROCESSENTRY32W=std::mem::zeroed();e.dwSize=std::mem::size_of_val(&e) as u32;
        let mut ok=Process32FirstW(snap,&mut e);
        while ok!=0{
            let name=String::from_utf16_lossy(&e.szExeFile[..e.szExeFile.iter().position(|n|*n==0).unwrap_or(e.szExeFile.len())]);
            if e.th32ProcessID!=std::process::id() && name.eq_ignore_ascii_case("PROTOTYPE.exe"){CloseHandle(snap);return true}
            ok=Process32NextW(snap,&mut e);
        }
        CloseHandle(snap);false
    }
}
