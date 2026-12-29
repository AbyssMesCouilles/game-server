// Prépare les fichiers compressés du jeu (lancé tout seul après « npm ci »). Sans eux, le petit serveur compresse app.js
// au moment où le premier joueur arrive : près de cent fois plus lent que de lire un fichier déjà prêt.
// Le nom de chaque fichier est l'empreinte du contenu : un fichier modifié depuis n'utilise jamais une vieille version.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), { promisify } = require("util");
const brotli = promisify(zlib.brotliCompress), Q = zlib.constants;
const PUB = path.join(__dirname, "..", "public"), { DOSSIER, nom } = require("../src/compresse");
const liste = d => { try { return fs.readdirSync(path.join(PUB, d)).filter(f => /\.(js|css|json)$/.test(f)).map(f => d + "/" + f); } catch { return []; } };
(async () => {
  const files = ["index.html", "sw.js", ...liste("build"), ...liste("css"), ...liste("data/maps")].filter(f => fs.existsSync(path.join(PUB, f)));
  fs.mkdirSync(DOSSIER, { recursive: true });
  const garde = new Set(), t0 = Date.now(); let avant = 0, apres = 0;
  const un = async f => {
    const raw = fs.readFileSync(path.join(PUB, f)), n = nom(raw), out = path.join(DOSSIER, n); garde.add(n); avant += raw.length;
    if (!fs.existsSync(out)) {
      const b = await brotli(raw, { params: { [Q.BROTLI_PARAM_QUALITY]: f.startsWith("data/") ? 9 : 11, [Q.BROTLI_PARAM_SIZE_HINT]: raw.length } });
      fs.writeFileSync(out + ".tmp", b); fs.renameSync(out + ".tmp", out);
    }
    apres += fs.statSync(out).size;
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (files.length) await un(files.shift()); }));
  for (const f of fs.readdirSync(DOSSIER)) if (!garde.has(f)) fs.unlinkSync(path.join(DOSSIER, f));
  console.log(`${garde.size} fichiers prêts, ${(avant / 1e6).toFixed(1)} -> ${(apres / 1e6).toFixed(1)} Mo, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
})().catch(e => console.error("Fichiers compressés non préparés (le serveur s'en occupera) :", e.message));
