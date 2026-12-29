// Fichiers du jeu déjà compressés par tools/precompresse.js (dossier .br, rien dans git).
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const DOSSIER = path.join(__dirname, "..", ".br"), nom = raw => crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24) + ".br";
module.exports = { DOSSIER, nom, pret: raw => fs.promises.readFile(path.join(DOSSIER, nom(raw))).catch(() => null) };
