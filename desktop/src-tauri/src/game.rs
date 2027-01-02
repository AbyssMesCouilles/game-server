//! Le jeu tourne dans son propre processus (le même .exe avec --game) : son moteur d'affichage reçoit ses réglages (VSync,
//! DirectX, Vulkan…) sans toucher à celui du launcher, et le launcher sait quand il se ferme et pourquoi.
//! Codes de sortie du jeu : 0 = quitté, 75 = à relancer, 76 = retour au launcher, 80 = il n'a pas pu s'ouvrir.
use crate::{
    engine,
    fault::{fault, Fault, Result},
    library::{self, Library},
    log,
    mount::{self, PREFIX},
    prefs, sys,
};
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Write},
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder};

pub const AGAIN: i32 = 75;
pub const BACK: i32 = 76;
const FAILED: i32 = 80;

// ---------- Côté launcher ----------
#[derive(Default)]
pub struct Session {
    run: Mutex<Option<Run>>,
    /// Bilan de la dernière partie, pour une page ouverte après coup.
    last: Mutex<Value>,
}
struct Run {
    since: Instant,
    ready: bool,
}
impl Session {
    pub fn view(&self) -> Value {
        let run = self.run.lock().unwrap_or_else(|e| e.into_inner());
        let last = self.last.lock().unwrap_or_else(|e| e.into_inner());
        json!({
            "phase": match &*run { None => "idle", Some(r) if r.ready => "running", _ => "loading" },
            "seconds": run.as_ref().map_or(0, |r| r.since.elapsed().as_secs()),
            "last": *last,
        })
    }
    pub fn active(&self) -> bool {
        self.run.lock().unwrap_or_else(|e| e.into_inner()).is_some()
    }
}
fn tell(app: &tauri::AppHandle) {
    let _ = app.emit("game", app.state::<Session>().view());
}
#[tauri::command]
pub async fn play_installed(app: tauri::AppHandle) -> Result<()> {
    tauri::async_runtime::spawn_blocking(move || {
        let lib = library::state(&app);
        let _guard = lib
            .busy
            .try_lock()
            .map_err(|_| fault("busy", "Une opération est déjà en cours."))?;
        lib.ready_to_play()?;
        lib.playing.store(true, Ordering::Relaxed);
        lib.release();
        match spawn() {
            Ok(child) => {
                let (a, l) = (app.clone(), lib.clone());
                *app.state::<Session>()
                    .run
                    .lock()
                    .unwrap_or_else(|e| e.into_inner()) = Some(Run {
                    since: Instant::now(),
                    ready: false,
                });
                tell(&app);
                std::thread::spawn(move || watch(a, l, child));
                Ok(())
            }
            Err(e) => {
                lib.playing.store(false, Ordering::Relaxed);
                let _ = lib.acquire(Duration::from_secs(3));
                Err(e)
            }
        }
    })
    .await
    .map_err(|e| fault("unknown", e.to_string()))?
}
fn spawn() -> Result<Child> {
    let exe = std::env::current_exe()?;
    log::line("lancement du jeu");
    Ok(Command::new(exe)
        .arg("--game")
        .arg(std::process::id().to_string())
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()?)
}
/// Suit le jeu jusqu'à sa fermeture, puis rouvre ou ferme le launcher selon le réglage.
fn watch(app: tauri::AppHandle, lib: Arc<Library>, mut child: Child) {
    let session = app.state::<Session>();
    let start = Instant::now();
    let mut shown = false;
    let mut error: Option<(String, String)> = None;
    let code = loop {
        if let Some(out) = child.stdout.take() {
            for line in BufReader::new(out).lines().map_while(|l| l.ok()) {
                if line == "ready" {
                    shown = true;
                    if let Some(r) = session
                        .run
                        .lock()
                        .unwrap_or_else(|e| e.into_inner())
                        .as_mut()
                    {
                        r.ready = true;
                    }
                    log::line("le jeu est à l’écran");
                    if prefs::get().on_play != "keep" {
                        if let Some(w) = app.get_webview_window("launcher") {
                            let _ = w.destroy();
                        }
                    }
                    tell(&app);
                } else if let Some((code, text)) = line
                    .strip_prefix("error ")
                    .and_then(|l| l.split_once('|'))
                {
                    error = Some((code.into(), text.into()));
                }
            }
        }
        let code = child.wait().ok().and_then(|s| s.code()).unwrap_or(-1);
        log::line(format!("jeu fermé (code {code})"));
        // le moteur d'affichage du jeu doit être entièrement fermé avant de pouvoir repartir avec d'autres réglages
        sys::wait_tree(child.id(), Duration::from_secs(8));
        if code != AGAIN {
            break code;
        }
        match spawn() {
            Ok(c) => child = c,
            Err(e) => {
                error = Some((e.code.into(), e.text));
                break FAILED;
            }
        }
    };
    let seconds = if shown { start.elapsed().as_secs() } else { 0 };
    let fell = engine::abandon();
    let normal = code == 0 || code == BACK;
    if !normal && error.is_none() {
        error = Some((
            "crash".into(),
            format!("Le jeu s’est arrêté tout seul (code {code})."),
        ));
    }
    *session.last.lock().unwrap_or_else(|e| e.into_inner()) = json!({
        "seconds": seconds,
        "fellBack": fell,
        "error": error.map(|(code, text)| json!({"code": code, "text": text})),
    });
    if seconds > 0 {
        prefs::patch(&json!({ "played": prefs::get().played + seconds }));
    }
    *session.run.lock().unwrap_or_else(|e| e.into_inner()) = None;
    lib.playing.store(false, Ordering::Relaxed);
    if let Err(e) = lib.acquire(Duration::from_secs(10)) {
        log::line(format!("bibliothèque : {e}"));
    }
    if code == 0 && shown && prefs::get().on_play == "quit" && !crate::tray_wanted() {
        app.exit(0);
        return;
    }
    crate::open_window(&app, false);
    tell(&app);
}

// ---------- Côté jeu ----------
/// Ligne lue par le launcher. S'il n'est plus là, le jeu continue sans lui.
fn say(line: &str) {
    let mut out = std::io::stdout().lock();
    let _ = writeln!(out, "{line}").and_then(|_| out.flush());
}
fn refuse(e: &Fault) -> ! {
    log::line(format!("{} · {}", e.code, e.text));
    say(&format!("error {}|{}", e.code, e.text));
    std::process::exit(FAILED)
}
/// Le launcher qui a ouvert ce jeu l'attend-il encore ?
fn parent() -> Option<u32> {
    std::env::args()
        .nth(2)
        .and_then(|p| p.parse().ok())
        .filter(|&p| sys::alive(p))
}
/// Rouvre le launcher, ou relance le jeu avec ses nouveaux réglages.
pub fn leave(app: &tauri::AppHandle, code: i32) -> std::result::Result<(), String> {
    if parent().is_some() {
        app.exit(code);
        return Ok(());
    }
    sys::relaunch(app, if code == AGAIN { &["--play"] } else { &[] })
}

pub fn run(context: tauri::Context) {
    log::open("jeu");
    let lib = match Library::new().and_then(|l| l.acquire(Duration::from_secs(10)).map(|_| l)) {
        Ok(l) => Arc::new(l),
        Err(e) => refuse(&e),
    };
    let conf = engine::start();
    log::line(format!("moteur {} · VSync {}", conf.api, conf.vsync));
    // fond par défaut de WebView2 sombre : pas de flash blanc à l'ouverture
    std::env::set_var("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "FF07090C");
    let mut args = String::from(
        "--disable-features=msWebOOUI,msPdfOOUI,CalculateNativeWinOcclusion \
         --ignore-gpu-blocklist --enable-gpu-rasterization --enable-zero-copy \
         --disable-background-timer-throttling --disable-renderer-backgrounding \
         --disable-backgrounding-occluded-windows --force_high_performance_gpu \
         --autoplay-policy=no-user-gesture-required",
    );
    if !conf.vsync {
        // VSync coupée : images illimitées (la limite de FPS du jeu s'applique ensuite)
        args.push_str(" --disable-gpu-vsync --disable-frame-rate-limit");
    }
    if conf.api != "auto" {
        // DirectX 12, Vulkan ou OpenGL
        args.push_str(&format!(" --use-angle={}", conf.api));
    }
    // Jeune mémoire du moteur JavaScript agrandie : ses nettoyages passent de 10 ms au pire à 1 ms environ. Coûte jusqu'à 200 Mo :
    // seulement sur un PC qui a 12 Go ou plus.
    if crate::status::memory() >= 11_500 {
        args.push_str(" --js-flags=\"--max-semi-space-size=64 --min-semi-space-size=64\"");
    }
    args.push_str(&crate::test_args("GAME"));
    let app = crate::builder(lib.clone())
        .setup(move |app| {
            let ready = AtomicBool::new(false);
            let mut win =
                WebviewWindowBuilder::new(app, "game", WebviewUrl::App("game.html".into()))
                    .title("PROTOTYPE")
                    .background_color(tauri::window::Color(7, 9, 12, 255))
                    .inner_size(1280.0, 760.0)
                    .min_inner_size(920.0, 600.0)
                    .resizable(true)
                    .focused(true)
                    .fullscreen(true)
                    .disable_drag_drop_handler()
                    .background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled)
                    .additional_browser_args(&args)
                    .on_page_load(move |_, page| {
                        if page.event() == tauri::webview::PageLoadEvent::Finished
                            && page.url().as_str().starts_with(PREFIX)
                            && !ready.swap(true, Ordering::Relaxed)
                        {
                            say("ready");
                        }
                    });
            if cfg!(feature = "launcher-test") {
                win = crate::offstage(win, "jeu");
            } else {
                win = win.center();
            }
            let win = win.build().inspect_err(|e| {
                say(&format!("error webview|{e}"));
            })?;
            if cfg!(feature = "launcher-test") {
                crate::send_offstage(&win);
            }
            crate::shell::dress_window(&win);
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                if let Err(e) = open(&handle, &win, lib) {
                    log::line(format!("{} · {}", e.code, e.text));
                    say(&format!("error {}|{}", e.code, e.text));
                    handle.exit(FAILED);
                }
            });
            Ok(())
        })
        .build(context);
    match app {
        Ok(app) => app.run(|_, _| {}),
        Err(e) => refuse(&fault("webview", e.to_string())),
    }
}
/// Charge les paquets, branche les fichiers installés sur la fenêtre, puis ouvre le jeu.
fn open(app: &tauri::AppHandle, win: &tauri::WebviewWindow, lib: Arc<Library>) -> Result<()> {
    let files = lib.open_files(|done, total| {
        let _ = app.emit("boot-progress", json!({"done":done,"total":total}));
    })?;
    let _ = lib.files.set(files);
    let (sent, attached) = std::sync::mpsc::channel();
    win.with_webview(move |view| {
        let _ = sent.send(mount::attach(view, lib).map_err(|e| e.message()));
    })
    .map_err(|e| fault("webview", e.to_string()))?;
    attached
        .recv_timeout(Duration::from_secs(20))
        .map_err(|_| fault("webview", "Le moteur d’affichage ne répond pas."))?
        .map_err(|e| fault("webview", e))?;
    crate::cpu::start();
    let url = format!("{PREFIX}index.html?app=desktop&nosw")
        .parse()
        .map_err(|_| fault("unknown", "Adresse incorrecte"))?;
    win.navigate(url)
        .map_err(|e| fault("webview", e.to_string()))
}
