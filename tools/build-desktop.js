// Prépare le dossier desktop/dist (le lanceur) et compile le .exe.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "desktop", "dist");
fs.rmSync(OUT, { recursive: true, force: true });
// Les contenus du jeu sont téléchargés séparément à partir du catalogue /pc.
fs.mkdirSync(OUT, { recursive: true });
// page du lanceur : sa version (comparée à celle du serveur pour la mise à jour automatique) et l'artwork de la saison
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "desktop", "src-tauri", "tauri.conf.json"), "utf8")).version;
fs.writeFileSync(path.join(OUT, "index.html"), fs.readFileSync(path.join(ROOT, "desktop", "launcher", "index.html"), "utf8").replaceAll("__VERSION__", VERSION));
// Habillage embarqué : celui de la saison en cours à la compilation, pour une première ouverture sans connexion.
const feed = require("../src/launcher-feed").build(), ART = path.join(OUT, "saison");
fs.mkdirSync(ART, { recursive: true });
const keep = a => { if (!a) return null; const name = a.sha.slice(0, 16) + path.extname(a.url); fs.copyFileSync(path.join(ROOT, "public", a.url), path.join(ART, name)); return { local: "saison/" + name }; };
// Seulement les affiches et une petite icône : les calques et les vignettes arrivent avec la première connexion, puis restent en cache.
const petite = a => { if (!a) return null; const b = fs.readFileSync(path.join(ROOT, "public", a.url));
  const t = Array.from({ length: b.readUInt16LE(4) }, (_, i) => ({ w: b[6 + i * 16] || 256, n: b.readUInt32LE(14 + i * 16), o: b.readUInt32LE(18 + i * 16) })).filter(e => b.readUInt32BE(e.o) === 0x89504e47 && e.w >= 48).sort((x, y) => x.w - y.w)[0];
  if (!t) return keep(a); const name = a.sha.slice(0, 16) + ".png"; fs.writeFileSync(path.join(ART, name), b.subarray(t.o, t.o + t.n)); return { local: "saison/" + name }; };
const habit = s => s && { ...s, icon: petite(s.icon), art: { ...s.art, poster: keep(s.art.poster), layers: [] } };
fs.writeFileSync(path.join(ART, "flux.json"), JSON.stringify({ ...feed, notice: "", slides: [], notes: feed.notes.slice(0, 1), modes: feed.modes.map(m => ({ ...m, image: null, night: null })),
  season: { ...habit(feed.season), night: habit(feed.season.night) } }));
for(const file of ["launcher.js","launcher.css","nuit.js","nuit.css","game.html"])fs.copyFileSync(path.join(ROOT,"desktop","launcher",file),path.join(OUT,file));
fs.copyFileSync(path.join(ROOT,"desktop","src-tauri","icons","128x128.png"),path.join(OUT,"icon.png"));
console.log("desktop/dist prêt");

// Le lanceur modulaire garde son propre canal de mise à jour. L’exécutable
// historique et son manifeste ne changent pas lors d’une publication PC.
if (process.argv.includes("--build")) {
  const { spawnSync } = require("node:child_process");
  const dir = path.join(ROOT, "desktop", "src-tauri");
  // Le Rust annonce la version de Cargo.toml, la page et le serveur celle de tauri.conf.json : elles doivent être égales.
  if (/^version = "(.+)"/m.exec(fs.readFileSync(path.join(dir, "Cargo.toml"), "utf8"))?.[1] !== VERSION) { console.error("Cargo.toml et tauri.conf.json n'ont pas la même version."); process.exit(1); }
  const r = spawnSync("cargo", ["build","--locked","--release","--features","tauri/custom-protocol"], { cwd: dir, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status || 1);
  const exe = path.join(process.env.CARGO_TARGET_DIR || path.join(dir, "target"), "release", "prototype.exe");
  const dl = path.join(ROOT, "public", "download");
  for (const d of [path.join(ROOT, "release"), dl]) {
    fs.mkdirSync(d, { recursive: true });
    fs.copyFileSync(exe, path.join(d, "PrototypeLauncher.exe"));
  }
  fs.writeFileSync(path.join(dl,"pc-launcher.json"), JSON.stringify({version:VERSION})+"\n");
  console.log("PrototypeLauncher.exe prêt dans release/");
}
