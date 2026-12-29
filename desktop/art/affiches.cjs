// Fabrique les visuels de saison du launcher avec les vrais personnages du jeu, calque par calque.
// node desktop/art/affiches.cjs <dossier du banc (jeu.cjs)> [0|1 …]   →   public/img/launcher/s<n>/
// Le navigateur est invisible et muet. À relancer quand un personnage de l'affiche change.
const path = require("node:path"), fs = require("node:fs"), R = path.join(__dirname, "../../").replace(/\\/g, "/");
const [, , BANC, ...choix] = process.argv, esbuild = require("esbuild"), { threePatches } = require("../../tools/three-patches");
const jeu = require(path.join(BANC, "jeu.cjs")), v = JSON.stringify("affiche"), app = path.join(BANC, "nuit/agent-launcher/affiche-app.js");
const AJOUT = `
const VAR = {
  season1: { fov: 49, decale: -8.3, serre: 0.74, avant: () => clouds([[-3, -0.12, 0.9, 2.6, 0.62, 1], [-1.5, -0.2, 1.3, 1.9, 0.5, 0.8], [0.35, -0.22, 1.25, 1.7, 0.5, 0.8], [1.5, -0.12, 0.8, 2.2, 0.6, 1]]) },
  season0: { fov: 46, decale: -8, serre: 0.8 },
};
export async function launcherArt(id, renderer, W, H) {
  const def = SCENES[id], plus = VAR[id], out = {};
  const lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const enc = c => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.min(1, c) ** (1 / 2.4) - 0.055));
  const PARTS = id === "season1" ? ["fond", "decor", "nuages", "persos", "avant"] : ["fond", "persos"];
  const { sc, cam, chars } = build({ ...def, props: null, chars: def.chars.map(c => ({ ...c, x: c.x * plus.serre })) });
  cam.aspect = W / H; cam.fov = plus.fov; cam.filmOffset = plus.decale; cam.updateProjectionMatrix();
  const base = sc.children.filter(o => !o.isLight), persos = new Set(chars.map(c => c.root)), props = def.props(), sac = { fond: [], decor: [], nuages: [], persos: [], avant: [] };
  const sol = base.find(o => o.geometry?.type === "PlaneGeometry"), blobs = [];
  for (const o of base) if (persos.has(o)) sac.persos.push(o); else if (o === sol || o.isSprite) sac.fond.push(o); else { sac.persos.push(o); blobs.push(o); }
  if (id === "season1") { const [pres, loin, b1, bonbons, b2, avion] = props; sac.nuages.push(pres); sac.fond.push(loin); sac.decor.push(b1, bonbons, b2, avion); const a = plus.avant(); props.push(a); sac.avant.push(a); }
  else sac.fond.push(...props);
  const ombre = new THREE.Mesh(sol.geometry, new THREE.ShadowMaterial({ color: id === "season1" ? 0x7a2f6a : 0x05030a, opacity: 0.3 })); ombre.rotation.copy(sol.rotation); ombre.position.y = 0.002; ombre.receiveShadow = true; sc.add(ombre); sac.persos.push(ombre);
  for (const o of props) if (!o.parent) sc.add(o);
  const lights = id === "season0" ? props.filter(o => o.isLight) : [], ciel = sc.background, all = Object.values(sac).flat();
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const cvs = {}, old = renderer.getRenderTarget(), sm = renderer.shadowMap.enabled, tone = renderer.getClearAlpha();
  renderer.shadowMap.enabled = true;
  for (const part of PARTS) {
    for (const o of all) o.visible = sac[part].includes(o) || lights.includes(o);
    sc.background = part === "fond" ? ciel : null; renderer.setClearColor(0, 0); renderer.shadowMap.needsUpdate = true;
    const px = new Uint8Array(W * H * 4); let s = 0;
    for (let n = 0; n < 2; n++) { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(old); await new Promise(r => setTimeout(r, 400)); }
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"), im = g.createImageData(W, H), d = im.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = ((H - 1 - y) * W + x) * 4, j = (y * W + x) * 4, a = part === "fond" ? 255 : px[i + 3]; d[j + 3] = a;
      if (a === 255) { d[j] = px[i]; d[j + 1] = px[i + 1]; d[j + 2] = px[i + 2]; } else if (a) for (let k = 0; k < 3; k++) d[j + k] = enc(lin[px[i + k]] * 255 / a);
    }
    g.putImageData(im, 0, 0); cvs[part] = cv;
  }
  renderer.shadowMap.enabled = sm; renderer.setClearAlpha(tone); for (const c of chars) c.dispose(); rt.dispose();
  const url = async (cv, q) => { const b = await new Promise(r => cv.toBlob(r, "image/webp", q)); return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(",")[1]); f.readAsDataURL(b); }); };
  for (const p of PARTS) out[p] = await url(cvs[p], p === "persos" ? 0.9 : 0.86);
  const cv = document.createElement("canvas"); cv.width = 1920; cv.height = 1080; const g = cv.getContext("2d"); g.imageSmoothingQuality = "high"; for (const p of PARTS) g.drawImage(cvs[p], 0, 0, 1920, 1080);
  out.affiche = await url(cv, 0.86);
  return out;
}`;
(async () => {
  await esbuild.build({ entryPoints: [R + "public/js/main.js"], outfile: app, bundle: true, format: "esm", platform: "browser", target: "es2020", legalComments: "none", logLevel: "warning",
    plugins: [threePatches, { name: "affiches", setup(b) {
      b.onLoad({ filter: /js[\\/]loadscreens\.js$/ }, a => {
        const t = fs.readFileSync(a.path, "utf8");
        return { contents: (t.includes("\n  season1: {") ? t : t.replace(/(\r?\n)  season0: \{/, () => "\n" + fs.readFileSync(path.join(__dirname, "saison1.def"), "utf8") + "  season0: {")) + AJOUT, loader: "js", resolveDir: R + "public/js" };
      });
      b.onLoad({ filter: /js[\\/]main\.js$/ }, a => ({ contents: 'import { launcherArt } from "./loadscreens.js";\n' + fs.readFileSync(a.path, "utf8").replace("window.__dbg = {", "window.__dbg = { launcherArt: (i, w, h) => launcherArt(i, renderer, w, h),"), loader: "js", resolveDir: R + "public/js" }));
    } }],
    define: { __WEBGPU_URL__: '"/build/webgpu.js"', __PREVIEWS__: "{}", __PORTRAITS__: v, __LOADING_ART__: v, __WORLD_ART__: v } });
  const J = await jeu({ port: 5044, app, map: null, w: 900, h: 500, settings: { quality: "ultra", gfx: null } });
  try {
    for (const n of choix.length ? choix : ["1", "0"]) {
      const o = await J.page.evaluate(i => __dbg.launcherArt("season" + i, 2560, 1440), n), dir = R + `public/img/launcher/s${n}/`;
      fs.mkdirSync(dir, { recursive: true });
      for (const [k, b] of Object.entries(o)) { fs.writeFileSync(dir + k + ".webp", Buffer.from(b, "base64")); console.log(n, k, Math.round(b.length * 0.75 / 1024) + " Ko"); }
    }
  } catch (e) { console.log("ERR", e.message.slice(0, 600)); }
  console.log(J.errors.filter(e => !/Failed to load/.test(e)).slice(0, 3)); await J.stop(); process.exit(0);
})();
