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
  try { addRaw(JSON.parse(fs.readFileSync(FILE, "utf8"))); console.log(`${byId.size} comptes chargés (fichier)`); } catch (e) {
    if (e.code === "ENOENT") return; // premier démarrage
    // fichier illisible : jamais écrasé par une liste vide, on le met de côté et on reprend la dernière bonne copie
    console.error("Fichier des comptes illisible, mis de côté :", e.message);
    try { fs.copyFileSync(FILE, FILE + ".abime-" + Date.now()); } catch {}
    try { addRaw(JSON.parse(fs.readFileSync(FILE + ".bak", "utf8"))); console.log(`${byId.size} comptes repris de la copie de secours`); } catch {}
    return;
  }
  if (byId.size) try { fs.copyFileSync(FILE, FILE + ".bak"); } catch {}
}

let saveTimer = null;
const dirty = new Set();
const plain = a => ({ ...a, friends: [...a.friends], incoming: [...a.incoming], outgoing: [...a.outgoing] });
/** Copie signée du compte, gardée par le joueur. */
function backupOf(acc) {
  const data = JSON.stringify({ ...plain(acc), savedAt: Date.now() });
  return HOST ? { d: Buffer.from(data).toString("base64"), s: sign(data, HOST.key), h: HOST.id } : { d: Buffer.from(data).toString("base64"), s: sign(data) };
}
/** Copie régulière pendant une partie : rien si le compte n'a pas changé depuis `suivi.sig`, et sans la photo si `leger`. */
function backupSuite(acc, suivi, leger) {
  const sig = JSON.stringify({ ...plain(acc), savedAt: 0 }); if (suivi.sig === sig) return null; suivi.sig = sig;
  const data = JSON.stringify({ ...plain(acc), savedAt: Date.now() }), c = leger && require("../shared/copie").coupe(data, acc.pfp);
  return c ? { ...c, s: HOST ? sign(data, HOST.key) : sign(data), ...(HOST ? { h: HOST.id } : {}) } : backupOf(acc);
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
/** Cadeaux reçus ici pendant l'absence du joueur : ses objets d'ici s'ajoutent à ceux de sa copie, rien ne se perd. */
function keepGifts(acc, ici) {
  acc.unlocked ||= {};
  for (const [k, l] of Object.entries(ici.unlocked || {})) if (Array.isArray(l)) acc.unlocked[k] = [...new Set([...(acc.unlocked[k] || []), ...l])];
  if (ici.unlockedAt) acc.unlockedAt = { ...ici.unlockedAt, ...acc.unlockedAt };
  if (ici.giftsGot > (acc.stats?.giftsGot || 0)) (acc.stats ||= {}).giftsGot = ici.giftsGot;
  if (!ici.giftsIn) return;
  const cadeaux = new Map(), cle = g => g.at + "|" + g.from + "|" + g.what;
  for (const g of [...(acc.giftsIn || []), ...ici.giftsIn]) cadeaux.set(cle(g), { ...g, seen: !!(g.seen || cadeaux.get(cle(g))?.seen) });
  acc.giftsIn = [...cadeaux.values()].sort((x, y) => x.at - y.at).slice(-20);
}
/** Le joueur revient d'un autre serveur avec une copie plus récente de son compte : on reprend sa progression
 *  (on garde ici ses amis et son pseudo, sauf s'il en a changé et que le nouveau est libre). */
async function syncNewer(acc, backup) {
  const b = decodeBackup(backup), a = b?.a; if (!a || a.token !== acc.token || a.id !== acc.id || !(a.savedAt > (acc.mtime || 0) + 2000)) return null;
  try { if (!(await verifyBackup(backup, b.data))) return null; } catch { return null; } // invérifiable pour l'instant : on garde le compte d'ici
  // Une sauvegarde antérieure au rééquilibrage ne doit pas écraser le solde migré.
  if (acc.goldRebalance && !a.goldRebalance) return null;
  const keep = { name: acc.name, token: acc.token, id: acc.id, friends: acc.friends, incoming: acc.incoming, outgoing: acc.outgoing, cards: { ...(a.cards || {}), ...(acc.cards || {}) }, unfriended: { ...(a.unfriended || {}), ...(acc.unfriended || {}) } };
  const ici = { unlocked: acc.unlocked, unlockedAt: acc.unlockedAt, giftsIn: acc.giftsIn, giftsGot: acc.stats?.giftsGot };
  for (const k of Object.keys(acc)) if (!(k in keep)) delete acc[k];
  Object.assign(acc, a, keep); delete acc.savedAt;
  keepGifts(acc, ici);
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
// ---- Amis après une mise à jour ----
// Le serveur gratuit perd ses comptes à chaque mise à jour ; chacun revient avec sa propre copie signée, à son rythme.
// Chaque compte garde donc une petite fiche de ses amis (pseudo, apparence, records) : un ami pas encore revenu reste
// affiché, hors ligne. « unfriended » retient les amis retirés (ou refusés) pendant leur absence.
const links = a => [...a.friends, ...a.incoming, ...a.outgoing];
function cardOf(a) {
  const dc = a.decharge || {};
  return { name: a.name, skin: a.skin || "default", bag: a.bag || "none", tag: a.tag || "", banner: a.banner || "nuit", range: a.stats?.rangeBest | 0,
    dch: { done: dc.done | 0, best: dc.best || {}, infWave: dc.infWave | 0, xinfWave: dc.xinfWave | 0, cityWave: dc.cityWave | 0, ultimateWave: dc.ultimateWave | 0, ultimateCityWave: dc.ultimateCityWave | 0 }, heist: { stars: a.heist?.stars | 0, inf: a.heist?.inf || { level: 0, score: 0 } }, seen: a.seen || 0 };
}
/** Met à jour les fiches des amis présents sur ce serveur. true si quelque chose a changé. */
function refreshCards(acc) {
  const old = acc.cards || {}, next = {}; let changed = false;
  for (const id of links(acc)) {
    const a = byId.get(id), card = a ? cardOf(a) : old[id]; if (!card) continue;
    next[id] = card; if (a && JSON.stringify(card) !== JSON.stringify(old[id])) changed = true;
  }
  if (!changed && Object.keys(old).length === Object.keys(next).length) return false;
  acc.cards = next; return true;
}
const MAX_UNFRIENDED = 200;
/** Retient un ami retiré ou une demande refusée (valable même s'il n'est pas encore revenu sur ce serveur). */
function unfriend(acc, id) {
  acc.friends.delete(id); acc.incoming.delete(id); acc.outgoing.delete(id);
  const u = acc.unfriended = { ...(acc.unfriended || {}), [id]: Date.now() }, keys = Object.keys(u);
  if (keys.length > MAX_UNFRIENDED) for (const k of keys.sort((a, b) => u[a] - u[b]).slice(0, keys.length - MAX_UNFRIENDED)) delete u[k];
}
/** Deux comptes redeviennent (ou deviennent) amis. */
function befriend(a, b) {
  for (const [x, y] of [[a, b], [b, a]]) { x.friends.add(y.id); x.incoming.delete(y.id); x.outgoing.delete(y.id); if (x.unfriended) delete x.unfriended[y.id]; }
}
/** Retour d'un compte sur ce serveur : remet d'accord ses amitiés avec celles des comptes déjà là. Liste des comptes modifiés. */
function relink(acc) {
  const touched = new Set();
  for (const id of links(acc)) {
    const o = byId.get(id); if (!o || o === acc) continue;
    if (o.unfriended?.[acc.id]) { acc.friends.delete(id); acc.incoming.delete(id); acc.outgoing.delete(id); touched.add(acc); }
    else if (acc.friends.has(id)) { if (!o.friends.has(acc.id)) { befriend(acc, o); touched.add(acc).add(o); } }
    else if (o.friends.has(acc.id)) { befriend(acc, o); touched.add(acc).add(o); } // demande acceptée pendant l'absence
    else if (acc.outgoing.has(id) && !o.incoming.has(acc.id)) { o.incoming.add(acc.id); touched.add(o); } // demande jamais arrivée
  }
  for (const id of Object.keys(acc.unfriended || {})) { // retirés pendant leur absence (ou copie plus ancienne de leur côté)
    const o = byId.get(id); if (!o || !links(o).includes(acc.id)) continue;
    o.friends.delete(acc.id); o.incoming.delete(acc.id); o.outgoing.delete(acc.id); touched.add(o);
  }
  // ajoutés par un compte déjà là pendant notre absence
  for (const o of byId.values()) if (o !== acc && o.friends.has(acc.id) && !acc.friends.has(o.id) && !acc.unfriended?.[o.id]) { befriend(acc, o); touched.add(acc).add(o); }
  for (const a of touched) save(a, true);
  return [...touched];
}
/** Sauvegarde différée (regroupe les écritures). save(acc) ne réécrit que ce compte en base. sameDate : amitiés et fiches
 *  seulement ; la date du compte ne bouge pas, sinon sa progression faite ensuite sur un autre serveur serait ignorée. */
function save(acc, sameDate = false) {
  if (acc) { dirty.add(acc.id); if (!sameDate) acc.mtime = Date.now(); } else for (const id of byId.keys()) dirty.add(id);
  planifie(500);
}
function planifie(ms) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const ids = [...dirty]; dirty.clear();
    if (db) {
      for (const id of ids) {
        const a = byId.get(id); if (!a) continue;
        try { await db.query("INSERT INTO accounts (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data", [id, plain(a)]); }
        catch (e) { console.error("Sauvegarde échouée :", e.message); dirty.add(id); }
      }
      if (dirty.size) planifie(5000); // base injoignable un instant : on réessaie, sans attendre une autre sauvegarde
    } else writeAll(false);
  }, ms);
}
// Fichier : écriture dans un fichier temporaire puis renommage (un arrêt pendant l'écriture ne peut pas abîmer les comptes),
// et dernière écriture à l'arrêt du serveur (mise à jour, redémarrage) pour ne pas perdre les toutes dernières modifications.
let touched = false, writing = false;
function writeAll(sync) {
  touched = true;
  if (!sync && writing) return planifie(500); // deux écritures en même temps mélangeraient le fichier temporaire
  const data = JSON.stringify([...byId.values()].map(plain)), tmp = FILE + (sync ? ".fin.tmp" : ".tmp");
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  if (sync) { fs.writeFileSync(tmp, data); fs.renameSync(tmp, FILE); }
  else {
    writing = true;
    const fini = e => { writing = false; if (e) { console.error("Sauvegarde échouée :", e.message); planifie(5000); } };
    fs.writeFile(tmp, data, e => e ? fini(e) : fs.rename(tmp, FILE, fini));
  }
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
  const account = await loadAccount(token, rawName, backup);
  if (require("./economy").migrateGold(account)) save(account);
  return account;
}
async function loadAccount(token, rawName, backup) {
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
module.exports = { ready, login, cardOf, refreshCards, unfriend, befriend, relink, rename, selectSkin, byId, byToken, findByName, save, cleanName, backupOf, backupSuite, signedFrom, hostKeyOf, HOST, isMaster: SECRETS.length > 0, REVOKED };
