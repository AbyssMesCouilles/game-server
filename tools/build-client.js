// Compile tout le jeu (code + three.js + colyseus) en UN fichier minifié et allégé (tree-shaking).
const esbuild = require("esbuild");
const path = require("path");
const ROOT = path.join(__dirname, "..");
esbuild.buildSync({
  entryPoints: [path.join(ROOT, "public/js/main.js")],
  outfile: path.join(ROOT, "public/build/app.js"),
  bundle: true, minify: true, format: "esm", platform: "browser", target: "es2020",
  legalComments: "none", logLevel: "warning",
});
const kb = require("fs").statSync(path.join(ROOT, "public/build/app.js")).size / 1024;
console.log(`public/build/app.js : ${kb.toFixed(0)} Ko`);
