// Comptes joueurs : pseudo unique, skins, amis, demandes d'ami.
// Sauvegarde : base Postgres si la variable DATABASE_URL est définie (les comptes survivent aux mises à jour),
// sinon fichier data/accounts.json (effacé à chaque redéploiement sur Render gratuit).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FILE = process.env.ACCOUNTS_FILE ? path.resolve(process.env.ACCOUNTS_FILE) : path.join(__dirname, "..", "data", "accounts.json");
const byToken = new Map();   // token -> account
const byId = new Map();      // id -> account

// Sauvegarde de secours signée : le joueur garde une copie de son compte (progression, mods, skins, amis).
// Si le serveur a perdu ses comptes (redéploiement sans base de données), le jeu la renvoie et le compte est recréé.
// La signature empêche de la modifier pour se débloquer des choses. Clé stable d'un déploiement à l'autre.
// Plusieurs serveurs : ils doivent partager SAVE_SECRET pour accepter les copies des uns et des autres. SAVE_SECRETS (séparées
// par des virgules) = anciennes clés encore acceptées (ex. l'ancien RENDER_SERVICE_ID). La clé de développement n'est jamais
// acceptée quand une vraie clé existe (sinon n'importe qui pourrait fabriquer une sauvegarde).
// Serveurs maison invités (tools/host.js --invite) : pas de SAVE_SECRET mais HOST_KEY = « identifiant.clé », une clé dérivée
// de SAVE_SECRET propre à chaque hébergeur. Les serveurs principaux la recalculent pour vérifier ses annonces et ses sauvegardes,
// et peuvent la révoquer (shared/servers.json « revoked » ou variable REVOKED_HOSTS) sans toucher aux autres.
const HOST = (() => { const m = /^([a-z0-9]{4,24})\.([A-Za-z0-9_-]{30,100})$/.exec((process.env.HOST_KEY || "").trim()); return m ? { id: m[1], key: m[2] } : null; })();
const SECRETS = [process.env.SAVE_SECRET, process.env.RENDER_SERVICE_ID, ...(process.env.SAVE_SECRETS || "").split(",")].map(s => (s || "").trim()).filter(Boolean);
if (!SECRETS.length && !HOST) SECRETS.push("proto-dev-secret");
const SECRET = SECRETS[0];
const sign = (data, key = SECRET) => crypto.createHmac("sha256", key).update(data).digest("base64url");
const hostKeyOf = (id, master = SECRET) => sign("host:" + id, master);
const REVOKED = new Set([...(require("../shared/servers.json").revoked || []), ...(process.env.REVOKED_HOSTS || "").split(",")].map(s => String(s).trim()).filter(Boolean));
/** Signature valide ? h = identifiant de l'hébergeur invité qui a signé (absent : signé par un serveur principal). */
function signedFrom(data, s, h) {
  if (typeof data !== "string" || typeof s !== "string") return false;
  if (h) {
    if (typeof h !== "string" || REVOKED.has(h)) return false;
    if (HOST && h === HOST.id) return sign(data, HOST.key) === s;
    return SECRETS.some(m => sign(data, hostKeyOf(h, m)) === s);
  }
  return SECRETS.some(k => sign(data, k) === s);
}
const signedBy = (data, s) => signedFrom(data, s, null);
// Un serveur maison ne peut pas vérifier seul une sauvegarde signée ailleurs : il la fait vérifier par un serveur principal.
const HUBS = (process.env.PROTO_HUBS ? process.env.PROTO_HUBS.split(",") : require("../shared/servers.json").list.map(x => x.url)).map(u => u.trim().replace(/^ws/, "http").replace(/[/]+$/, "")).filter(Boolean);

let db = null;
function addRaw(list) {
  for (const a of list) {
      const acc = { ...a, friends: new Set(a.friends), incoming: new Set(a.incoming), outgoing: new Set(a.outgoing) };
      acc.mtime ||= Date.now(); // date de la dernière modification (une copie plus récente venue d'un autre serveur la remplace)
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
/** Copie signée du compte, gardée par le joueur. */
function backupOf(acc) {
  const data = JSON.stringify({ ...plain(acc), savedAt: Date.now() });
  return HOST ? { d: Buffer.from(data).toString("base64"), s: sign(data, HOST.key), h: HOST.id } : { d: Buffer.from(data).toString("base64"), s: sign(data) };
}
/** Décode une copie (sans la vérifier) : { a, data } ou null. */
function decodeBackup(backup) {
  try {
    if (!backup || typeof backup.d !== "string" || typeof backup.s !== "string" || backup.d.length > 400000) return null;
    const data = Buffer.from(backup.d, "base64").toString("utf8"), a = JSON.parse(data);
    return a && a.id && a.token ? { a, data } : null;
  } catch { return null; }
}
/** Vérifie la signature d'une copie décodée. Serveur principal : sur place. Serveur maison : par un serveur principal
 *  (lève une erreur si aucun ne répond, pour ne jamais remplacer le compte du joueur par un compte vide). */
async function verifyBackup(backup, data) {
  if (signedFrom(data, backup.s, backup.h)) return true;
  if (!HOST) return false;
  for (const hub of HUBS) {
    try {
      const r = await fetch(`${hub}/backup/check`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ d: backup.d, s: backup.s, h: backup.h }), signal: AbortSignal.timeout(10000) });
      const j = await r.json(); if (typeof j.ok === "boolean") return j.ok;
    } catch {}
  }
  throw new Error("Ce serveur ne peut pas vérifier ton compte pour l'instant (serveur principal injoignable).");
}
/** Le joueur revient d'un autre serveur avec une copie plus récente de son compte : on reprend sa progression
 *  (on garde ici ses amis et son pseudo, sauf s'il en a changé et que le nouveau est libre). */
async function syncNewer(acc, backup) {
  const b = decodeBackup(backup), a = b?.a; if (!a || a.token !== acc.token || a.id !== acc.id || !(a.savedAt > (acc.mtime || 0) + 2000)) return null;
  try { if (!(await verifyBackup(backup, b.data))) return null; } catch { return null; } // invérifiable pour l'instant : on garde le compte d'ici
  const keep = { name: acc.name, token: acc.token, id: acc.id, friends: acc.friends, incoming: acc.incoming, outgoing: acc.outgoing };
  for (const k of Object.keys(acc)) if (!(k in keep)) delete acc[k];
  Object.assign(acc, a, keep); delete acc.savedAt;
  const want = cleanName(a.name); if (want && want !== acc.name && !findByName(want)) acc.name = want;
  save(acc); console.log(`Compte mis à jour depuis un autre serveur : ${acc.name}`);
  return acc;
}
/** Recrée un compte perdu à partir de la copie du joueur (si la signature est valide et le jeton identique). */
async function restore(token, backup) {
  const b = decodeBackup(backup), a = b?.a;
  if (!a || a.token !== token || !(await verifyBackup(backup, b.data))) return null;
  try {
    if (byId.has(a.id)) return byId.get(a.id);
    let name = cleanName(a.name) || "Joueur";
    const taken = findByName(name);
    if (taken) name = (name.slice(0, 12) + Math.floor(1000 + Math.random() * 9000)).slice(0, 16);
    delete a.savedAt;
    const acc = { ...a, name, friends: new Set(a.friends || []), incoming: new Set(a.incoming || []), outgoing: new Set(a.outgoing || []) };
    byToken.set(acc.token, acc); byId.set(acc.id, acc); save(acc);
    console.log(`Compte restauré depuis la sauvegarde du joueur : ${acc.name}`);
    return acc;
  } catch { return null; }
}
/** Sauvegarde différée (regroupe les écritures). save(acc) ne réécrit que ce compte en base. */
function save(acc) {
  if (acc) { dirty.add(acc.id); acc.mtime = Date.now(); } else for (const id of byId.keys()) dirty.add(id);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const ids = [...dirty]; dirty.clear();
    if (db) {
      for (const id of ids) {
        const a = byId.get(id); if (!a) continue;
        try { await db.query("INSERT INTO accounts (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data", [id, plain(a)]); }
        catch (e) { console.error("Sauvegarde échouée :", e.message); dirty.add(id); }
      }
    } else writeAll(false);
  }, 500);
}
// Fichier : écriture dans un fichier temporaire puis renommage (un arrêt pendant l'écriture ne peut pas abîmer les comptes),
// et dernière écriture à l'arrêt du serveur (mise à jour, redémarrage) pour ne pas perdre les toutes dernières modifications.
let touched = false;
function writeAll(sync) {
  touched = true;
  const data = JSON.stringify([...byId.values()].map(plain)), tmp = FILE + ".tmp";
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  if (sync) { fs.writeFileSync(tmp, data); fs.renameSync(tmp, FILE); }
  else fs.writeFile(tmp, data, e => { if (!e) fs.rename(tmp, FILE, () => {}); });
}
process.on("exit", () => { if (!db && (touched || dirty.size)) try { writeAll(true); } catch {} });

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
async function login(token, rawName, backup) {
  let acc = typeof token === "string" && token.length >= 16 ? byToken.get(token) : null;
  if (acc) return (backup && await syncNewer(acc, backup)) || acc;
  if (typeof token === "string" && token.length >= 16 && backup) {
    acc = await restore(token, backup); if (acc) return acc;
    // serveur maison : un joueur qui a déjà un compte ailleurs n'en reçoit jamais un nouveau ici (il perdrait l'ancien)
    if (HOST) throw new Error("Ce serveur maison ne reconnaît pas ton compte : retour sur le serveur principal.");
  }
  const name = cleanName(rawName);
  if (!name) throw new Error("Pseudo invalide (3 à 16 caractères, lettres/chiffres/_/-).");
  if (findByName(name)) throw new Error("Pseudo déjà pris, choisis-en un autre.");
  acc = { id: crypto.randomUUID(), token: crypto.randomBytes(24).toString("hex"), name, skin: "default",
          unlocked: { skins: ["default"], emotes: [], mods: [] }, friends: new Set(), incoming: new Set(), outgoing: new Set() };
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
  if (typeof skin !== "string") return false;
  const [base, style] = skin.split("~"), owned = acc.unlocked?.skins || [];
  // styles exclusifs (passe de combat) : valables sur tous les skins possédés
  const ok = owned.includes(skin) || (style && owned.includes(base) && (acc.unlocked?.styles || []).includes(style));
  if (!ok) return false;
  acc.skin = skin; save(acc); return true;
}

const ready = load();
module.exports = { ready, login, rename, selectSkin, byId, byToken, findByName, save, cleanName, backupOf, signedFrom, hostKeyOf, HOST, isMaster: SECRETS.length > 0, REVOKED };
