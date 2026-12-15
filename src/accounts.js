// Comptes joueurs : pseudo unique, skins, amis, demandes d'ami.
// Stockés dans data/accounts.json. Sur Render gratuit, le disque est effacé à chaque
// redéploiement : à remplacer par une vraie base de données plus tard.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FILE = path.join(__dirname, "..", "data", "accounts.json");
const byToken = new Map();   // token -> account
const byId = new Map();      // id -> account

// Skins existants (seul "default" est débloqué pour l'instant)
const SKINS = ["default", "urban", "desert", "arctic", "neon", "gold"];

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
    for (const a of raw) {
      const acc = { skins: ["default"], ...a, friends: new Set(a.friends), incoming: new Set(a.incoming), outgoing: new Set(a.outgoing) };
      byToken.set(acc.token, acc); byId.set(acc.id, acc);
    }
    console.log(`${byId.size} comptes chargés`);
  } catch { /* premier démarrage */ }
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const out = [...byId.values()].map(a => ({ ...a, friends: [...a.friends], incoming: [...a.incoming], outgoing: [...a.outgoing] }));
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFile(FILE, JSON.stringify(out), () => {});
  }, 500);
}

function cleanName(raw) {
  const name = String(raw || "").replace(/[^\p{L}\p{N}_\-]/gu, "").slice(0, 16);
  return name.length >= 3 ? name : null;
}

function findByName(name) {
  const n = String(name || "").trim().replace(/#\d{4}$/, "").toLowerCase();
  if (!n) return null;
  return [...byId.values()].find(a => a.name.toLowerCase() === n) || null;
}

/** Retrouve ou crée le compte lié au token du navigateur. Lève une erreur si le pseudo est pris. */
function login(token, rawName) {
  let acc = typeof token === "string" && token.length >= 16 ? byToken.get(token) : null;
  if (acc) return acc;
  const name = cleanName(rawName);
  if (!name) throw new Error("Pseudo invalide (3 à 16 caractères, lettres/chiffres/_/-).");
  if (findByName(name)) throw new Error("Pseudo déjà pris, choisis-en un autre.");
  acc = { id: crypto.randomUUID(), token: crypto.randomBytes(24).toString("hex"), name, skin: "default", skins: ["default"],
          friends: new Set(), incoming: new Set(), outgoing: new Set() };
  byToken.set(acc.token, acc); byId.set(acc.id, acc); save();
  return acc;
}

/** Change le pseudo (unique). Retourne un message d'erreur ou null. */
function rename(acc, rawName) {
  const name = cleanName(rawName);
  if (!name) return "Pseudo invalide (3 à 16 caractères, lettres/chiffres/_/-).";
  const other = findByName(name);
  if (other && other.id !== acc.id) return "Pseudo déjà pris.";
  acc.name = name; save();
  return null;
}

function selectSkin(acc, skin) {
  if (!SKINS.includes(skin) || !acc.skins.includes(skin)) return false;
  acc.skin = skin; save(); return true;
}

load();
module.exports = { login, rename, selectSkin, byId, byToken, findByName, save, cleanName, SKINS };
