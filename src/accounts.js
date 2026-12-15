// Comptes joueurs : pseudo#tag, amis, demandes d'ami.
// Stockés dans data/accounts.json. Sur Render gratuit, le disque est effacé à chaque
// redéploiement : à remplacer par une vraie base de données plus tard.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FILE = path.join(__dirname, "..", "data", "accounts.json");
const byToken = new Map();   // token -> account
const byId = new Map();      // id -> account

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
    for (const a of raw) {
      const acc = { ...a, friends: new Set(a.friends), incoming: new Set(a.incoming), outgoing: new Set(a.outgoing) };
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

function freeTag(name, exceptId) {
  for (let i = 0; i < 200; i++) {
    const tag = String(Math.floor(1000 + Math.random() * 9000));
    const taken = [...byId.values()].some(a => a.id !== exceptId && a.name.toLowerCase() === name.toLowerCase() && a.tag === tag);
    if (!taken) return tag;
  }
  return String(Date.now() % 10000).padStart(4, "0");
}

/** Retrouve ou crée le compte lié au token du navigateur. */
function login(token, rawName) {
  const name = cleanName(rawName);
  let acc = typeof token === "string" && token.length >= 16 ? byToken.get(token) : null;
  if (!acc) {
    if (!name) return null;
    const newToken = crypto.randomBytes(24).toString("hex");
    acc = { id: crypto.randomUUID(), token: newToken, name, tag: freeTag(name), skin: "default",
            friends: new Set(), incoming: new Set(), outgoing: new Set() };
    byToken.set(acc.token, acc); byId.set(acc.id, acc); save();
  } else if (name && name !== acc.name) {
    acc.name = name; acc.tag = freeTag(name, acc.id); save();
  }
  return acc;
}

function findByHandle(handle) {
  const m = String(handle || "").trim().match(/^(.+)#(\d{4})$/);
  if (!m) return null;
  const n = m[1].toLowerCase();
  return [...byId.values()].find(a => a.name.toLowerCase() === n && a.tag === m[2]) || null;
}

load();
module.exports = { login, byId, byToken, findByHandle, save, cleanName };
