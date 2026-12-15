// Prépare le dossier desktop/dist : le jeu (public/) + les fichiers three.js utilisés.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "desktop", "dist");
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, "public"), OUT, { recursive: true });
const three = path.join(ROOT, "node_modules", "three");
for (const f of ["build/three.module.js", "examples/jsm/loaders/GLTFLoader.js", "examples/jsm/utils/BufferGeometryUtils.js",
                 "examples/jsm/utils/SkeletonUtils.js", "examples/jsm/objects/Sky.js"]) {
  const dst = path.join(OUT, "vendor", "three", f);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(path.join(three, f), dst);
}
console.log("desktop/dist prêt");

// --build : compile le .exe (Tauri/Rust, profil release optimisé) puis copie le résultat dans release/
if (process.argv.includes("--build")) {
  const { spawnSync } = require("child_process");
  const tmp = path.join(ROOT, ".tmp"); fs.mkdirSync(tmp, { recursive: true });
  // TEMP local : évite l'erreur "déplacer vers un lecteur différent" lors de la création de l'installeur
  const r = spawnSync("npx", ["tauri", "build"], { cwd: path.join(ROOT, "desktop"), stdio: "inherit", shell: true, env: { ...process.env, TEMP: tmp, TMP: tmp } });
  if (r.status !== 0) process.exit(r.status || 1);
  const rel = path.join(ROOT, "release"), tgt = path.join(ROOT, "desktop", "src-tauri", "target", "release");
  fs.mkdirSync(rel, { recursive: true });
  fs.copyFileSync(path.join(tgt, "prototype.exe"), path.join(rel, "PROTOTYPE.exe"));
  const nsis = path.join(tgt, "bundle", "nsis");
  for (const f of fs.readdirSync(nsis).filter(f => f.endsWith(".exe"))) fs.copyFileSync(path.join(nsis, f), path.join(rel, f));
  // Copie aussi sur le Bureau (dossier PROTOTYPE)
  const desk = path.join(require("os").homedir(), "Desktop", "PROTOTYPE");
  try {
    fs.mkdirSync(desk, { recursive: true });
    for (const f of fs.readdirSync(rel)) fs.copyFileSync(path.join(rel, f), path.join(desk, f));
    console.log("Copié sur le Bureau : " + desk);
  } catch (e) { console.warn("Copie sur le Bureau impossible :", e.message); }
  console.log("\n.exe prêts dans le dossier release/");
}
