// Compile tout le jeu (code + three.js + colyseus) en UN fichier minifié et allégé (tree-shaking).
const esbuild = require("esbuild");
const { threePatches, gpuPatches } = require("./three-patches");
const path = require("path");
const ROOT = path.join(__dirname, "..");
// Une mise à jour réseau ne change pas les clés des ressources artistiques.
// Normaliser les fins de ligne pour les builds Windows et Linux.
const fs = require("fs"), crypto = require("crypto");
const digest = files => {
  const h = crypto.createHash("sha256");
  for (const file of files) {
    const b = fs.readFileSync(path.join(ROOT, file));
    h.update(file).update("\0").update(/\.(js|json)$/.test(file) ? b.toString("utf8").replace(/\r\n/g, "\n") : b);
  }
  return h.digest("hex").slice(0, 20);
};
const versions = {};
function scan(dir) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const file = dir + "/" + e.name;
    if (e.isDirectory()) scan(file);
    else if (/\.(jpg|png|webp|ogg|mp3|webm|json|glb|woff2?)$/i.test(file)) versions[file.slice(6)] = digest([file]);
  }
}
for (const dir of ["public/audio", "public/img", "public/data/maps", "public/models"]) scan(dir);
fs.mkdirSync(path.join(ROOT, "public/build"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "public/build/assets.js"), "// Généré par tools/build-client.js\nself.ASSETS = " + JSON.stringify(versions, null, 2) + ";\n");
const portrait = ["public/js/character.js", "public/js/skins.js", "public/js/candySky.js", "public/js/sugarStudio.js", "public/js/sugarAtelier.js", "public/js/sugarAtelierSacs.js", "public/js/sugarAtelierMotifs.js", "public/js/sugarAtelierTenues.js", "public/js/sugarCouture.js", "public/js/sugarDefile.js", "public/js/sugarParade.js", ...fs.readdirSync(path.join(ROOT, "public/js/vague3")).sort().map(f => "public/js/vague3/" + f), ...fs.readdirSync(path.join(ROOT, "public/js/idees")).sort().map(f => "public/js/idees/" + f), "public/js/sugarBodies.js", "public/js/oldBodies.js", "public/js/body.js", "public/js/hands.js", "public/js/guard.js", "public/js/faces.js", "public/js/tailor.js", "public/js/outfitBatch.js", "public/js/lobbyPose.js", "public/js/items.js", "shared/weapons.json", "shared/backpacks.json"];
const art = [...portrait, "public/js/loadscreens.js", "public/js/zombies.js", "shared/loadings.json", "shared/decharge.js"];
// Le moteur expérimental reste indépendant. Seuls les joueurs qui l'activent
// téléchargent le second moteur et ses nœuds de rendu.
const gpuBundle = "public/build/webgpu.js";
esbuild.build({
  plugins: [gpuPatches],
  entryPoints: [path.join(ROOT, "public/js/webgpu.js")], outfile: path.join(ROOT, gpuBundle),
  bundle: true, minify: true, format: "esm", platform: "browser", target: "es2020", legalComments: "none",
}).then(async () => {
  const define = {
    __WEBGPU_URL__: JSON.stringify("/build/webgpu.js?v=" + digest([gpuBundle])),
    __PREVIEWS__: JSON.stringify(Object.fromEntries(Object.entries(versions).filter(([key]) => key.startsWith("/img/preview/")))),
    __PORTRAITS__: JSON.stringify(digest(portrait)),
    __LOADING_ART__: JSON.stringify(digest(art)),
    __WORLD_ART__: JSON.stringify(digest(["world","detail","skyDistrict","streetscape","planche"].map(k=>"public/js/"+k+".js").filter(k=>fs.existsSync(path.join(ROOT,k))))),
  };
  await require("./build-pc")(define);
  return esbuild.build({define,
  entryPoints: [path.join(ROOT, "public/js/main.js")],
  outfile: path.join(ROOT, "public/build/app.js"),
  bundle: true, minify: true, format: "esm", platform: "browser", target: "es2020",
  legalComments: "none", logLevel: "warning", plugins: [threePatches],
}); }).then(() => {
  // liste des fichiers du jeu (empreinte, taille) : la version PC télécharge les fichiers modifiés au démarrage (progression)
  const app = fs.readFileSync(path.join(ROOT, "public/build/app.js")), assets = {};
  for (const [p, h] of Object.entries(versions)) assets[p] = [h, fs.statSync(path.join(ROOT, "public", p)).size];
  fs.writeFileSync(path.join(ROOT, "public/build/manifest.json"), JSON.stringify({ app: [crypto.createHash("sha256").update(app).digest("hex").slice(0, 20), app.length], assets }) + "\n");
  const kb = app.length / 1024;
  console.log(`public/build/app.js : ${kb.toFixed(0)} Ko`);
}).catch(e => { console.error(e.message || e); process.exit(1); });
