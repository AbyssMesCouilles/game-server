// Fabrique la nuit du launcher (mode sombre) avec le vrai moteur et les vrais personnages, calque par calque.
// node desktop/art/nuit.cjs <dossier du banc (jeu.cjs)> essai <planche.jpg> C B dance   compare des compositions
// node desktop/art/nuit.cjs <dossier du banc> livre [cover] [modes] [jour] [lava…]          → public/img/launcher/s1/nuit/
// Le navigateur est invisible et muet. À relancer quand un personnage de la couverture change.
const path = require("node:path"), fs = require("node:fs"), os = require("node:os"), R = path.join(__dirname, "../../").replace(/\\/g, "/");
const [, , BANC, faire, ...reste] = process.argv, esbuild = require("esbuild"), { threePatches } = require("../../tools/three-patches");
const jeu = require(path.join(BANC, "jeu.cjs")), v = JSON.stringify("affiche"), app = path.join(os.tmpdir(), "nuit-app.js"), OUT = R + "public/img/launcher/s1/nuit/";
const COUVERTURE = "C", VIGNETTES = ["dance", "heist", "minuit", "decharge", "escalade", "reverse", "cartes", "lava", "playground", "1v1", "2v2", "1v2"];
(async () => {
  await esbuild.build({ entryPoints: [R + "public/js/main.js"], outfile: app, bundle: true, format: "esm", platform: "browser", target: "es2020", legalComments: "none", logLevel: "warning",
    plugins: [threePatches, { name: "nuit", setup(b) {
      // Un module du jeu encore absent (travail en cours) devient une coquille vide : l'atelier n'en a pas besoin.
      b.onResolve({ filter: /^\.\/[\w-]+\.js$/ }, a => { const f = path.join(a.resolveDir, a.path); return fs.existsSync(f) ? null : { path: f, namespace: "vide" }; });
      b.onLoad({ filter: /.*/, namespace: "vide" }, a => { const noms = new Set(); for (const f of fs.readdirSync(R + "public/js")) if (f.endsWith(".js")) for (const m of fs.readFileSync(R + "public/js/" + f, "utf8").matchAll(/import \{([^}]*)\} from "\.\/([\w-]+\.js)"/g)) if (m[2] === path.basename(a.path)) m[1].split(",").forEach(n => noms.add(n.trim().split(" as ")[0])); return { contents: [...noms].filter(Boolean).map(n => "export const " + n + " = " + (/^[A-Z_\d]+$/.test(n) ? "{}" : "() => null") + ";").join("\n") }; });
      b.onLoad({ filter: /js[\\/]loadscreens\.js$/ }, a => ({ contents: fs.readFileSync(a.path, "utf8") + fs.readFileSync(path.join(__dirname, "nuit-scene.js"), "utf8"), loader: "js", resolveDir: R + "public/js" }));
      b.onLoad({ filter: /js[\\/]main\.js$/ }, a => ({ contents: 'import { nuitImages } from "./loadscreens.js";\n' + fs.readFileSync(a.path, "utf8").replace("window.__dbg = {", "window.__dbg = { nuit: (i, w, h, s, p) => nuitImages(i, renderer, w, h, s, p),"), loader: "js", resolveDir: R + "public/js" }));
    } }],
    define: { __WEBGPU_URL__: '"/build/webgpu.js"', __PREVIEWS__: "{}", __PORTRAITS__: v, __LOADING_ART__: v, __WORLD_ART__: v } });
  const J = await jeu({ port: +process.env.PORT || 5471, app, map: null, w: 900, h: 500, settings: { quality: "ultra", gfx: null } }), ecrit = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(b, "base64")); console.log(path.basename(f), Math.round(b.length * 0.75 / 1024) + " Ko"); };
  try {
    if (faire === "essai") {
      const [planche, ...ids] = reste, vues = []; for (const i of ids) vues.push((await J.page.evaluate(i => __dbg.nuit(i.replace("jour:", ""), 1280, 720, "vue", { ...(i.startsWith("jour:") && { jour: 1 }) }), i)).vue);
      const p = await J.page.context().newPage(), c = ids.length > 1 ? 2 : 1; await p.setViewportSize({ width: c * (c > 1 ? 780 : 1280), height: Math.ceil(ids.length / c) * (c > 1 ? 439 : 720) });
      await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${c},1fr);background:#000}img{width:100%;display:block}</style>` + vues.map(b => `<img src="data:image/webp;base64,${b}">`).join("")); await J.wait(400); fs.writeFileSync(planche, await p.screenshot({ type: "jpeg", quality: 88 }));
    } else {
      // Vignettes de jour des modes : mêmes scènes sous un ciel pastel → public/img/launcher/modes/
      if (reste.includes("jour")) { for (const id of VIGNETTES) if (id !== "cartes") ecrit(R + "public/img/launcher/modes/" + id + ".webp", (await J.page.evaluate(i => __dbg.nuit(i, 960, 540, "vue", { jour: 1 }), id)).vue); }
      if (!reste.length || reste.includes("cover")) for (const [k, b] of Object.entries(await J.page.evaluate(i => __dbg.nuit(i, 2560, 1440, "calques"), COUVERTURE))) ecrit(OUT + k + ".webp", b);
      for (const id of VIGNETTES) if (!reste.length || reste.includes("modes") || reste.includes(id)) ecrit(OUT + id + ".webp", (await J.page.evaluate(i => __dbg.nuit(i, 960, 540, "vue"), id)).vue);
    }
  } catch (e) { console.log("ERR", e.message.slice(0, 900)); }
  console.log(J.errors.filter(e => !/Failed to load/.test(e)).slice(0, 3)); await J.stop(); fs.rmSync(app, { force: true }); process.exit(0);
})();
