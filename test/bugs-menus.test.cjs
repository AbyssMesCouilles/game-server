// Bugs des menus du salon (casier, amis, touches) : un test par bug corrigé. node --test test/bugs-menus.test.cjs
process.env.ACCOUNTS_FILE = require("path").join(require("os").tmpdir(), `menus-${process.pid}.json`); delete process.env.DATABASE_URL;
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { SocialRoom } = require("../src/rooms/SocialRoom"), accounts = require("../src/accounts"), progression = require("../src/progression");
const lit = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8").replace(/\r\n/g, "\n");
/** Salon sans réseau : les vrais messages de SocialRoom.onCreate, appelés à la main. */
function salon() {
  const r = Object.create(SocialRoom.prototype), msgs = {}, amis = [], notes = [];
  r.onMessage = (k, f) => { msgs[k] = f; }; r.setMetadata = r.setPrivate = r.setState = r.setSeatReservationTime = () => {}; r.clock = { setInterval() {}, setTimeout() {} };
  try { r.onCreate({}); } catch (e) { if (!msgs["skin:select"] || !msgs["locker:favorite"]) throw e; }
  r.online = new Map(); r.parties = new Map(); r.sendMe = r.pushParty = r.pushFriends = () => {};
  r.pushToFriendsOf = a => amis.push(a.id); r.notify = (id, m) => notes.push([id, m.text]);
  return { msgs, amis, notes };
}
let n = 0;
function joueur(id) {
  const acc = { id, token: "jeton" + id, name: "Menu" + id + (n++), friends: new Set(), incoming: new Set(), outgoing: new Set() };
  progression.ensure(acc); accounts.byId.set(id, acc); accounts.byToken.set(acc.token, acc);
  const recu = []; return { acc, recu, client: { userData: { acc }, send: (k, m) => recu.push([k, m]) } };
}
test("casier : l'étoile marche dans toutes les catégories", () => {
  const { msgs } = salon(), { acc, client } = joueur("fav");
  const cats = [...lit("public/js/main.js").match(/const LOCK_CATS = (\[\[.*?\]\]);/)[1].matchAll(/\["(\w+)", "[^"]*", "\w+"\]/g)].map(m => m[1]); assert.ok(cats.length >= 9);
  for (const c of cats) { const cle = c === "profile" ? "profile:b:nuit" : c + ":essai"; msgs["locker:favorite"](client, cle); assert.ok(acc.favorites?.includes(cle), c); }
});
test("amis : ils voient tout de suite le nouveau skin, sac ou pose", () => {
  const { msgs, amis } = salon(), { acc, client } = joueur("look");
  acc.unlocked.skins = [...new Set([...(acc.unlocked.skins || []), "default"])]; acc.unlocked.bags.push("none");
  msgs["skin:select"](client, "default"); assert.equal(amis.length, 1, "skin");
  msgs["bag:select"](client, "none"); assert.equal(amis.length, 2, "sac");
  msgs["pose:select"](client, "none"); assert.equal(amis.length, 3, "pose");
});
test("amis : redemander ne prévient pas l'autre une deuxième fois", () => {
  const { msgs, notes } = salon(), a = joueur("dem1"), b = joueur("dem2");
  const vrai = accounts.findByName; accounts.findByName = () => b.acc;
  try { for (let i = 0; i < 3; i++) msgs["friend:request"](a.client, b.acc.name); } finally { accounts.findByName = vrai; }
  assert.equal(notes.length, 1); assert.match(a.recu.at(-1)[1].text, /déjà envoyée/);
});
test("réglages : réinitialiser garde le tableau des scores sur la touche M en AZERTY", () => {
  const src = lit("public/js/settings.js"), binds = /DEFAULT_BINDS = (\{[\s\S]*?\n\});/.exec(src)[1], f = /export (function defaultBinds[\s\S]*?\n\})/.exec(src)[1];
  const defaultBinds = new Function(`let layoutMap = null; const DEFAULT_BINDS = ${binds}; ${f}; return defaultBinds;`)();
  assert.equal(defaultBinds(new Map([["KeyM", ","], ["Semicolon", "m"]])).scoreboard, "Semicolon");
  assert.equal(defaultBinds(new Map([["KeyM", "m"]])).scoreboard, "KeyM"); assert.equal(defaultBinds(null).scoreboard, "KeyM");
});
