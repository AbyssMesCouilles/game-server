// Prépare le dossier desktop/dist (le lanceur) et compile le .exe.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "desktop", "dist");
fs.rmSync(OUT, { recursive: true, force: true });
// Le .exe ne contient que le LANCEUR : le jeu est chargé depuis le serveur, donc toujours à jour sans réinstaller
fs.mkdirSync(OUT, { recursive: true });
// page du lanceur : sa version (comparée à celle du serveur pour la mise à jour automatique) et l'artwork de la saison
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "desktop", "src-tauri", "tauri.conf.json"), "utf8")).version;
fs.writeFileSync(path.join(OUT, "index.html"), fs.readFileSync(path.join(ROOT, "desktop", "launcher", "index.html"), "utf8").replaceAll("__VERSION__", VERSION));
fs.copyFileSync(path.join(ROOT, "public", "img", "season0.jpg"), path.join(OUT, "art.jpg"));
console.log("desktop/dist prêt");

// --build : compile le .exe (Tauri/Rust, profil release optimisé) puis copie le résultat dans release/
if (process.argv.includes("--build")) {
  const { spawnSync } = require("child_process");
  const tmp = path.join(ROOT, ".tmp"); fs.mkdirSync(tmp, { recursive: true });
  // TEMP local : évite l'erreur "déplacer vers un lecteur différent" lors de la création de l'installeur
  const r = spawnSync("npx", ["--yes", "@tauri-apps/cli@2", "build"], { cwd: path.join(ROOT, "desktop"), stdio: "inherit", shell: true, env: { ...process.env, TEMP: tmp, TMP: tmp } });
  if (r.status !== 0) process.exit(r.status || 1);
  const rel = path.join(ROOT, "release"), tgt = path.join(ROOT, "desktop", "src-tauri", "target", "release");
  fs.mkdirSync(rel, { recursive: true });
  fs.copyFileSync(path.join(tgt, "prototype.exe"), path.join(rel, "PROTOTYPE.exe"));
  // mise à jour automatique : le serveur propose ce lanceur aux anciens (public/download, voir /version)
  const dl = path.join(ROOT, "public", "download"); fs.mkdirSync(dl, { recursive: true });
  fs.copyFileSync(path.join(tgt, "prototype.exe"), path.join(dl, "PROTOTYPE.exe"));
  fs.writeFileSync(path.join(dl, "launcher.json"), JSON.stringify({ version: VERSION, url: "/download/PROTOTYPE.exe", size: fs.statSync(path.join(dl, "PROTOTYPE.exe")).size }) + "\n");
  const nsis = path.join(tgt, "bundle", "nsis");
  const desk = path.join(require("os").homedir(), "Desktop", "PROTOTYPE");
  // anciens installeurs retirés (seul le dernier reste, pas de confusion)
  for (const d of [rel, desk]) { try { for (const f of fs.readdirSync(d)) if (/^PROTOTYPE_[\d.]+_x64-setup\.exe$/.test(f) && !f.includes("_" + VERSION + "_")) fs.rmSync(path.join(d, f)); } catch {} }
  // seulement l'installeur de CETTE version (Tauri garde tous les anciens dans son dossier de compilation)
  for (const f of fs.readdirSync(nsis).filter(f => f.endsWith(".exe") && f.includes("_" + VERSION + "_"))) fs.copyFileSync(path.join(nsis, f), path.join(rel, f));
  // Copie aussi sur le Bureau (dossier PROTOTYPE)
  try {
    fs.mkdirSync(desk, { recursive: true });
    for (const f of fs.readdirSync(rel)) fs.copyFileSync(path.join(rel, f), path.join(desk, f));
    console.log("Copié sur le Bureau : " + desk);
  } catch (e) { console.warn("Copie sur le Bureau impossible :", e.message); }
  console.log("\n.exe prêts dans le dossier release/");
}
