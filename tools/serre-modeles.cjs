// Cochons : desktop/art/cochons/*.glb (modèles d'origine) → public/models/cochons/*.gsm (serrés, voir public/js/serre.js).   node tools/serre-modeles.cjs
const fs = require("fs"), path = require("path"), zlib = require("zlib"), { pathToFileURL } = require("url"), R = path.join(__dirname, ".."), DE = path.join(R, "desktop/art/cochons"), VERS = path.join(R, "public/models/cochons");
// Tout est gardé au bit près : décimaux sur 32 bits, entiers sur 16. Le modèle déplié est identique à l'original, octet pour octet.
const choix = (j, i) => j.accessors[i].componentType === 5126 ? 32 : 16;
async function tout() {
  const code = fs.readFileSync(path.join(R, "public/js/serre.js"), "utf8"), { serre } = await import("data:text/javascript;base64," + Buffer.from(code).toString("base64")); let a = 0, b = 0; fs.mkdirSync(VERS, { recursive: true });
  for (const f of fs.readdirSync(DE).filter(f => f.endsWith(".glb"))) { const g = new Uint8Array(fs.readFileSync(path.join(DE, f))), z = zlib.gzipSync(serre(g, choix), { level: 9 }); z[9] = 255; fs.writeFileSync(path.join(VERS, f.replace(".glb", ".gsm")), z); a += g.length; b += z.length; }
  console.log(`cochons : ${(a / 1048576).toFixed(2)} → ${(b / 1048576).toFixed(2)} Mo`);
}
module.exports = { choix }; if (require.main === module) tout();
