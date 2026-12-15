// Comptes joueurs : pseudo unique, skins, amis, demandes d'ami.
// Sauvegarde : base Postgres si la variable DATABASE_URL est définie (les comptes survivent aux mises à jour),
// sinon fichier data/accounts.json (effacé à chaque redéploiement sur Render gratuit).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FILE = path.join(__dirname, "..", "data", "accounts.json");
const byToken = new Map();   // token -> account
const byId = new Map();      // id -> account

// Skins existants (seul "default" est débloqué pour l'instant)
const SKINS = ["default", "urban", "desert", "arctic", "neon", "gold"];

let db = null;
function addRaw(list) {
  for (const a of list) {
      const acc = { skins: ["default"], ...a, friends: new Set(a.friends), incoming: new Set(a.incoming), outgoing: new Set(a.outgoing) };
      byToken.set(acc.token, acc); byId.set(acc.id, acc);
  }
}
async function load() {
  if (process.env.DATABASE_URL) {
    try {
      const { Pool } = require("pg");
      db = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 3 });
      await db.query("CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, data JSONB NOT NULL)");
      const { rows } = await db.query("SELECT data FROM accounts");
      addRaw(rows.map(r => r.data));
      console.log(`${byId.size} comptes chargés depuis la base de données`);
      return;
    } catch (e) { console.error("Base de données injoignable, repli sur le fichier :", e.message); db = null; }
  }
  try { addRaw(JSON.parse(fs.readFileSync(FILE, "utf8"))); console.log(`${byId.size} comptes chargés (fichier)`); } catch { /* premier démarrage */ }
}

let saveTimer = null;
const dirty = new Set();
const plain = a => ({ ...a, friends: [...a.friends], incoming: [...a.incoming], outgoing: [...a.outgoing] });
/** Sauvegarde différée (regroupe les écritures). save(acc) ne réécrit que ce compte en base. */
function save(acc) {
  if (acc) dirty.add(acc.id); else for (const id of byId.keys()) dirty.add(id);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const ids = [...dirty]; dirty.clear();
    if (db) {
      for (const id of ids) {
        const a = byId.get(id); if (!a) continue;
        try { await db.query("INSERT INTO accounts (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data", [id, plain(a)]); }
        catch (e) { console.error("Sauvegarde échouée :", e.message); dirty.add(id); }
      }
    } else {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.writeFile(FILE, JSON.stringify([...byId.values()].map(plain)), () => {});
    }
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
  byToken.set(acc.token, acc); byId.set(acc.id, acc); save(acc);
  return acc;
}

/** Change le pseudo (unique). Retourne un message d'erreur ou null. */
function rename(acc, rawName) {
  const name = cleanName(rawName);
  if (!name) return "Pseudo invalide (3 à 16 caractères, lettres/chiffres/_/-).";
  const other = findByName(name);
  if (other && other.id !== acc.id) return "Pseudo déjà pris.";
  acc.name = name; save(acc);
  return null;
}

function selectSkin(acc, skin) {
  if (!SKINS.includes(skin) || !acc.skins.includes(skin)) return false;
  acc.skin = skin; save(acc); return true;
}

const ready = load();
module.exports = { ready, login, rename, selectSkin, byId, byToken, findByName, save, cleanName, SKINS };
