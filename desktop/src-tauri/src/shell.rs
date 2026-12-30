//! Windows autour du launcher : icônes de saison, raccourcis, ouverture au démarrage, zone de notification, dossiers.
//! Rien n'est créé sans que le joueur l'ait demandé ; seuls les raccourcis qui visent le launcher sont modifiés.
use crate::{
    dirs::{self, discreet},
    fault::{fault, Result},
    feed, library, log, prefs,
    transport::wide,
};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    ptr::null_mut,
};
use tauri::Manager;
use windows::{
    core::{Interface, HSTRING},
    Win32::{
        System::Com::*,
        UI::Shell::{IShellLinkW, ShellLink, SLGP_RAWPATH},
        UI::WindowsAndMessaging::SW_SHOWNORMAL,
    },
};
use windows_sys::Win32::{
    Foundation::HWND,
    Graphics::Gdi::*,
    System::{LibraryLoader::GetModuleHandleW, Registry::*},
    UI::{HiDpi::*, Shell::*, WindowsAndMessaging::*},
};

pub const EXE: &str = "PrototypeLauncher.exe";
#[cfg(not(feature = "launcher-test"))]
const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
#[cfg(feature = "launcher-test")]
const RUN: &str = r"Software\PROTOTYPE-Test\Run";
#[cfg(not(feature = "launcher-test"))]
const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
#[cfg(feature = "launcher-test")]
const APPROVED: &str = r"Software\PROTOTYPE-Test\Approved";
const RUN_NAME: &str = "PROTOTYPE Launcher";

// ---------- Icônes ----------
/// Icône à une taille exacte : fichier de saison, sinon celle du .exe.
fn load_icon(path: Option<&Path>, size: i32) -> HICON {
    unsafe {
        if let Some(p) = path {
            let h = LoadImageW(
                null_mut(),
                wide(&p.to_string_lossy()).as_ptr(),
                IMAGE_ICON,
                size,
                size,
                LR_LOADFROMFILE,
            );
            if !h.is_null() {
                return h;
            }
        }
        // 32512 : numéro donné par Tauri à l'icône du programme
        LoadImageW(
            GetModuleHandleW(std::ptr::null()),
            32512 as *const u16,
            IMAGE_ICON,
            size,
            size,
            LR_DEFAULTCOLOR,
        )
    }
}
/// Fenêtre, Alt+Tab et barre des tâches.
pub fn dress_window(window: &tauri::WebviewWindow) {
    let Ok(hwnd) = window.hwnd() else { return };
    let hwnd = hwnd.0 as HWND;
    let path = feed::icon(prefs::night());
    unsafe {
        let dpi = GetDpiForWindow(hwnd).max(96);
        for (kind, metric) in [(ICON_SMALL, SM_CXSMICON), (ICON_BIG, SM_CXICON)] {
            let icon = load_icon(path.as_deref(), GetSystemMetricsForDpi(metric, dpi));
            if !icon.is_null() {
                SendMessageW(hwnd, WM_SETICON, kind as usize, icon as isize);
            }
        }
    }
}

/// Pixels RVBA d'une icône (zone de notification).
fn pixels(path: Option<&Path>, size: i32) -> Option<Vec<u8>> {
    unsafe {
        let icon = load_icon(path, size);
        if icon.is_null() {
            return None;
        }
        let dc = CreateCompatibleDC(null_mut());
        let mut info: BITMAPINFO = std::mem::zeroed();
        info.bmiHeader = BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: size,
            biHeight: -size,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB,
            ..std::mem::zeroed()
        };
        let mut bits = null_mut();
        let bmp = CreateDIBSection(dc, &info, DIB_RGB_COLORS, &mut bits, null_mut(), 0);
        let mut out = None;
        if !bmp.is_null() && !bits.is_null() {
            let old = SelectObject(dc, bmp);
            if DrawIconEx(dc, 0, 0, icon, size, size, 0, null_mut(), DI_NORMAL) != 0 {
                GdiFlush();
                let n = (size * size * 4) as usize;
                let mut rgba = std::slice::from_raw_parts(bits as *const u8, n).to_vec();
                // Windows range les couleurs en BVRA, déjà multipliées par la transparence
                for p in rgba.chunks_exact_mut(4) {
                    p.swap(0, 2);
                    if p[3] > 0 && p[3] < 255 {
                        for c in 0..3 {
                            p[c] = (p[c] as u32 * 255 / p[3] as u32).min(255) as u8;
                        }
                    }
                }
                out = Some(rgba);
            }
            SelectObject(dc, old);
            DeleteObject(bmp);
        }
        DeleteDC(dc);
        DestroyIcon(icon);
        out
    }
}

// ---------- Zone de notification ----------
/// Crée, met à jour ou retire l'icône près de l'horloge selon les réglages. À appeler depuis n'importe où.
pub fn sync_tray(app: &tauri::AppHandle, wanted: bool) {
    let a = app.clone();
    let _ = app.run_on_main_thread(move || {
        let icon = pixels(feed::icon(prefs::night()).as_deref(), 32)
            .map(|rgba| tauri::image::Image::new_owned(rgba, 32, 32));
        if let Some(tray) = a.tray_by_id("launcher") {
            if !wanted {
                a.remove_tray_by_id("launcher");
            } else if icon.is_some() {
                let _ = tray.set_icon(icon);
            }
            return;
        }
        if !wanted {
            return;
        }
        use tauri::{
            menu::{Menu, MenuItem, PredefinedMenuItem},
            tray::{MouseButton, TrayIconBuilder, TrayIconEvent},
        };
        let build = || -> tauri::Result<()> {
            let open = MenuItem::with_id(&a, "open", "Ouvrir le launcher", true, None::<&str>)?;
            let play = MenuItem::with_id(&a, "play", "Jouer", true, None::<&str>)?;
            let line = PredefinedMenuItem::separator(&a)?;
            let quit = MenuItem::with_id(&a, "quit", "Quitter", true, None::<&str>)?;
            let menu = Menu::with_items(&a, &[&open, &play, &line, &quit])?;
            let mut tray = TrayIconBuilder::with_id("launcher")
                .tooltip("PROTOTYPE Launcher")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| match e.id().as_ref() {
                    "open" => crate::open_window(app, false),
                    "play" => crate::open_window(app, true),
                    _ => app.exit(0),
                })
                .on_tray_icon_event(|tray, e| {
                    let left = MouseButton::Left;
                    if matches!(e, TrayIconEvent::Click { button, button_state: tauri::tray::MouseButtonState::Up, .. } if button == left)
                    {
                        crate::open_window(tray.app_handle(), false);
                    }
                });
            if let Some(icon) = icon {
                tray = tray.icon(icon);
            }
            tray.build(&a)?;
            Ok(())
        };
        if let Err(e) = build() {
            log::line(format!("zone de notification : {e}"));
        }
    });
}

/// La saison a changé : fenêtre, zone de notification et raccourcis prennent la nouvelle icône.
pub fn dress(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("launcher") {
        dress_window(&w);
    }
    if app.tray_by_id("launcher").is_some() {
        sync_tray(app, true);
    }
    let Some(icon) = feed::icon(false) else { return };
    let mut touched = 0;
    for lnk in ours() {
        if with_com(|| set_link_icon(&lnk, &icon)).is_ok() {
            touched += 1;
            tell_shell(&lnk);
        }
    }
    if touched > 0 {
        log::line(format!("{touched} raccourci(s) à l’icône de la saison"));
    }
    // les icônes des saisons passées ne servent plus à aucun raccourci
    for old in fs::read_dir(icon.parent().unwrap_or(&icon))
        .into_iter()
        .flatten()
        .flatten()
    {
        if old.path() != icon {
            let _ = fs::remove_file(old.path());
        }
    }
}

// ---------- Raccourcis ----------
fn with_com<T>(f: impl FnOnce() -> windows::core::Result<T>) -> windows::core::Result<T> {
    unsafe {
        let init = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let r = f();
        if init.is_ok() {
            CoUninitialize();
        }
        r
    }
}
fn open_link(lnk: &Path) -> windows::core::Result<(IShellLinkW, IPersistFile)> {
    unsafe {
        let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        let file: IPersistFile = link.cast()?;
        if lnk.exists() {
            file.Load(&HSTRING::from(lnk), STGM_READWRITE)?;
        }
        Ok((link, file))
    }
}
fn target(lnk: &Path) -> Option<PathBuf> {
    with_com(|| unsafe {
        let (link, _) = open_link(lnk)?;
        let mut buf = [0u16; 1024];
        link.GetPath(&mut buf, null_mut(), SLGP_RAWPATH.0 as u32)?;
        let n = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        Ok(PathBuf::from(String::from_utf16_lossy(&buf[..n])))
    })
    .ok()
    .filter(|p| !p.as_os_str().is_empty())
}
fn set_link_icon(lnk: &Path, icon: &Path) -> windows::core::Result<()> {
    unsafe {
        let (link, file) = open_link(lnk)?;
        link.SetIconLocation(&HSTRING::from(icon), 0)?;
        file.Save(&HSTRING::from(lnk), true)
    }
}
fn tell_shell(path: &Path) {
    unsafe {
        SHChangeNotify(
            SHCNE_UPDATEITEM as i32,
            SHCNF_PATHW,
            wide(&path.to_string_lossy()).as_ptr().cast(),
            std::ptr::null(),
        );
    }
}
fn is_launcher(path: &Path) -> bool {
    path.file_name()
        .is_some_and(|n| n.to_string_lossy().eq_ignore_ascii_case(EXE))
        || std::env::current_exe().is_ok_and(|e| e == path)
}
/// Raccourcis (bureau, menu Démarrer, barre des tâches) qui visent ce launcher.
fn ours() -> Vec<PathBuf> {
    let d = dirs::get();
    let mut out = Vec::new();
    for dir in [&d.desktop, &d.start_menu, &d.pins] {
        for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_lowercase();
            // les noms seuls suffisent à écarter presque tout : ne pas ouvrir chaque raccourci du bureau
            if name.ends_with(".lnk")
                && name.contains("prototype")
                && target(&path).is_some_and(|t| is_launcher(&t))
            {
                out.push(path);
            }
        }
    }
    out
}
fn link_path(place: &str) -> Result<PathBuf> {
    let d = dirs::get();
    let dir = match place {
        "desktop" => &d.desktop,
        "menu" => &d.start_menu,
        _ => return Err(fault("unknown", "Emplacement de raccourci inconnu")),
    };
    // « PROTOTYPE » appartient peut-être à autre chose : on ne remplace que nos propres raccourcis et ceux de l'ancien jeu
    let first = dir.join("PROTOTYPE.lnk");
    let free = !first.exists()
        || target(&first).is_none_or(|t| {
            is_launcher(&t)
                || !t.exists()
                || t.file_name()
                    .is_some_and(|n| n.to_string_lossy().eq_ignore_ascii_case("PROTOTYPE.exe"))
        });
    Ok(if free {
        first
    } else {
        dir.join("PROTOTYPE Launcher.lnk")
    })
}
/// Copie stable du launcher : un raccourci vers le dossier Téléchargements casse dès qu'on y fait du ménage.
fn settle() -> Result<PathBuf> {
    let now = std::env::current_exe()?;
    let to = dirs::get().programs.join(EXE);
    if now == to {
        return Ok(to);
    }
    let fresh = |a: &Path, b: &Path| {
        fs::metadata(a)
            .and_then(|a| Ok(a.len() == fs::metadata(b)?.len()))
            .unwrap_or(false)
    };
    if !fresh(&now, &to) {
        fs::create_dir_all(&dirs::get().programs)?;
        let temp = to.with_extension("new");
        fs::copy(&now, &temp)?;
        fs::rename(&temp, &to)?;
        log::line(format!("launcher rangé dans {}", discreet(&to)));
    }
    Ok(to)
}
fn make_link(place: &str) -> Result<()> {
    let lnk = link_path(place)?;
    let exe = settle()?;
    let icon = feed::icon(false).unwrap_or_else(|| exe.clone());
    if let Some(dir) = lnk.parent() {
        fs::create_dir_all(dir)?;
    }
    if lnk.exists() {
        let _ = fs::remove_file(&lnk);
    }
    with_com(|| unsafe {
        let (link, file) = open_link(&lnk)?;
        link.SetPath(&HSTRING::from(exe.as_path()))?;
        link.SetWorkingDirectory(&HSTRING::from(exe.parent().unwrap_or(&exe)))?;
        link.SetDescription(&HSTRING::from("PROTOTYPE"))?;
        link.SetShowCmd(SW_SHOWNORMAL)?;
        link.SetIconLocation(&HSTRING::from(icon.as_path()), 0)?;
        file.Save(&HSTRING::from(lnk.as_path()), true)
    })
    .map_err(|e| fault("shortcut", format!("Raccourci impossible · {}", e.message())))?;
    tell_shell(&lnk);
    Ok(())
}
fn linked(place: &str) -> Option<PathBuf> {
    let d = dirs::get();
    let dir = if place == "desktop" {
        &d.desktop
    } else {
        &d.start_menu
    };
    ours().into_iter().find(|p| p.parent() == Some(dir))
}

// ---------- Ouverture avec Windows ----------
fn run_value(key: &str, name: &str) -> Option<Vec<u8>> {
    unsafe {
        let mut size = 0u32;
        let (k, n) = (wide(key), wide(name));
        let all = RRF_RT_ANY;
        if RegGetValueW(
            HKEY_CURRENT_USER,
            k.as_ptr(),
            n.as_ptr(),
            all,
            null_mut(),
            null_mut(),
            &mut size,
        ) != 0
        {
            return None;
        }
        let mut data = vec![0u8; size as usize];
        (RegGetValueW(
            HKEY_CURRENT_USER,
            k.as_ptr(),
            n.as_ptr(),
            all,
            null_mut(),
            data.as_mut_ptr().cast(),
            &mut size,
        ) == 0)
            .then_some(data)
    }
}
/// Vrai si Windows est réglé en sombre pour les applications.
pub fn windows_dark() -> bool {
    run_value(
        "Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize",
        "AppsUseLightTheme",
    )
    .is_some_and(|v| v.first() == Some(&0))
}
fn autostart() -> bool {
    // le Gestionnaire des tâches peut avoir désactivé l'ouverture : premier octet impair
    run_value(RUN, RUN_NAME).is_some()
        && run_value(APPROVED, RUN_NAME)
            .is_none_or(|v| v.first().is_none_or(|b| b & 1 == 0))
}
fn set_autostart(on: bool) -> Result<()> {
    unsafe {
        let mut key: HKEY = null_mut();
        if RegCreateKeyExW(
            HKEY_CURRENT_USER,
            wide(RUN).as_ptr(),
            0,
            std::ptr::null(),
            0,
            KEY_SET_VALUE,
            std::ptr::null(),
            &mut key,
            null_mut(),
        ) != 0
        {
            return Err(fault("denied", "Windows a refusé ce réglage."));
        }
        let r = if on {
            let text = wide(&format!("\"{}\" --background", settle()?.display()));
            RegSetValueExW(
                key,
                wide(RUN_NAME).as_ptr(),
                0,
                REG_SZ,
                text.as_ptr().cast(),
                (text.len() * 2) as u32,
            )
        } else {
            RegDeleteValueW(key, wide(RUN_NAME).as_ptr())
        };
        RegCloseKey(key);
        if on {
            RegDeleteKeyValueW(
                HKEY_CURRENT_USER,
                wide(APPROVED).as_ptr(),
                wide(RUN_NAME).as_ptr(),
            );
        }
        if on && r != 0 {
            return Err(fault("denied", "Windows a refusé ce réglage."));
        }
    }
    Ok(())
}

// ---------- Commandes de la page ----------
pub fn links() -> Value {
    json!({
        "desktop": linked("desktop").is_some(),
        "menu": linked("menu").is_some(),
        "startup": autostart(),
    })
}
/// Active ou retire un raccourci (« desktop », « menu ») ou l'ouverture avec Windows (« startup »).
#[tauri::command]
pub async fn set_link(place: String, on: bool) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move || {
        match (place.as_str(), on) {
            ("startup", on) => set_autostart(on)?,
            (place, true) => make_link(place)?,
            (place, false) => {
                if let Some(lnk) = linked(place) {
                    fs::remove_file(&lnk)?;
                    tell_shell(&lnk);
                }
            }
        }
        log::line(format!("{place} : {}", if on { "oui" } else { "non" }));
        Ok(links())
    })
    .await
    .map_err(|e| fault("unknown", e.to_string()))?
}
/// Ouvre un dossier du launcher ou le site du jeu. Seules ces destinations existent.
#[tauri::command]
pub fn open_place(app: tauri::AppHandle, place: String) -> Result<()> {
    let to = match place.as_str() {
        "game" => library::state(&app)
            .folder()
            .ok_or_else(|| fault("missing-game", "Le jeu n’est pas installé."))?
            .to_string_lossy()
            .into_owned(),
        "logs" => {
            let dir = log::folder();
            fs::create_dir_all(&dir)?;
            dir.to_string_lossy().into_owned()
        }
        "site" => "https://game-server-jxzl.onrender.com/".into(),
        _ => return Err(fault("unknown", "Destination inconnue")),
    };
    if cfg!(feature = "launcher-test") {
        log::line(format!("ouverture : {place}"));
        return Ok(());
    }
    let r = unsafe {
        ShellExecuteW(
            null_mut(),
            wide("open").as_ptr(),
            wide(&to).as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL.0,
        )
    };
    if r as usize <= 32 {
        return Err(fault("missing", "Windows n’a pas pu ouvrir cet emplacement."));
    }
    Ok(())
}
/// Poids d'un dossier, sans suivre les liens.
pub fn weigh(dir: &Path) -> u64 {
    fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .map(|e| match e.metadata() {
            Ok(m) if m.is_dir() && !m.file_type().is_symlink() => weigh(&e.path()),
            Ok(m) => m.len(),
            Err(_) => 0,
        })
        .sum()
}
/// Dossiers que le moteur d'affichage refait tout seul. Le compte et les réglages sont ailleurs (Local Storage, IndexedDB).
const CACHES: [&str; 12] = [
    "Default/Cache",
    "Default/Code Cache",
    "Default/GPUCache",
    "Default/DawnCache",
    "Default/DawnGraphiteCache",
    "Default/DawnWebGPUCache",
    "GrShaderCache",
    "ShaderCache",
    "GraphiteDawnCache",
    "GPUPersistentCache",
    "component_crx_cache",
    "extensions_crx_cache",
];
fn caches() -> Vec<PathBuf> {
    let d = dirs::get();
    [d.local.join("EBWebView"), d.own.join("vue").join("EBWebView")]
        .iter()
        .flat_map(|p| CACHES.map(|c| p.join(c)))
        .filter(|p| fs::symlink_metadata(p).is_ok_and(|m| m.is_dir()))
        .collect()
}
#[tauri::command]
pub async fn cache_size() -> u64 {
    tauri::async_runtime::spawn_blocking(|| caches().iter().map(|p| weigh(p)).sum())
        .await
        .unwrap_or(0)
}
/// Vide les fichiers temporaires du jeu et du launcher. Renvoie les octets libérés.
#[tauri::command]
pub async fn clear_cache(app: tauri::AppHandle) -> Result<u64> {
    tauri::async_runtime::spawn_blocking(move || {
        let lib = library::state(&app);
        let _guard = lib
            .busy
            .try_lock()
            .map_err(|_| fault("busy", "Une opération est déjà en cours."))?;
        lib.closed()?;
        let mut freed = feed::clear();
        for dir in caches() {
            let size = weigh(&dir);
            // la page du launcher garde quelques fichiers ouverts : ce qui résiste reste pour plus tard
            let _ = fs::remove_dir_all(&dir);
            freed += size.saturating_sub(weigh(&dir));
        }
        log::line(format!("cache vidé : {} Ko", freed / 1024));
        Ok(freed)
    })
    .await
    .map_err(|e| fault("unknown", e.to_string()))?
}
/// Réglages du launcher : renvoie les réglages réellement enregistrés.
#[tauri::command]
pub fn set_prefs(app: tauri::AppHandle, change: Value) -> prefs::Prefs {
    let old = prefs::get().theme;
    let new = prefs::patch(&change);
    if new.theme != old {
        if let Some(w) = app.get_webview_window("launcher") {
            dress_window(&w);
        }
    }
    sync_tray(&app, new.close_to_tray || crate::discreet_start());
    new
}
