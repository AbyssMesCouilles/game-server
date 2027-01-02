// « Tes idées » : les objets choisis par le joueur. Tous en vente, tous complets, et rien d'autre n'a bougé dans la boutique.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
delete process.env.DATABASE_URL; process.env.ACCOUNTS_FILE = path.join(__dirname, "nonexistent", "test-accounts.json");
const R = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(R, f), "utf8"), pub = f => path.join(R, "public", f), SHOP = require("../shared/shop.json"), PROFIL = require("../shared/profile.json"), PROG = require("../shared/progression.json");
const shop = require("../src/shop"), prog = require("../src/progression"), flair = require("../src/flair"), IDEES = SHOP.items.filter(i => i.idee), DAY = 86400000;

test("les idées sont toutes en vente, tous les jours, et ne changent pas les autres tirages", () => {
  assert.equal(IDEES.length, 23); for (const i of IDEES) assert.equal(SHOP.items.filter(x => x.id === i.id).length, 1, i.id);
  for (let now = Date.UTC(2027, 0, 2, 20); now < Date.UTC(2027, 3, 1); now += DAY) {
    const L = shop.rotation(now); assert.deepEqual(L.filter(i => i.idee).map(i => i.id), IDEES.map(i => i.id)); assert(L.filter(i => i.idee).every(i => i.ends > now));
    assert.equal(L.filter(i => i.season == null && !i.idee).length, 19);
  }
});
test("chaque idée s'achète et a son dessin, son image et sa collection", () => {
  const now = Date.UTC(2027, 0, 3), acc = { coins: 99999, unlocked: {} }; prog.ensure(acc);
  const idees = ["motifs", "sacs", "tenue", "emotes"].map(f => read(`public/js/idees/${f}.js`)).join("\n"), C = require("../shared/collections");
  for (const i of IDEES) {
    assert.equal(shop.buy(acc, i.id, now), null, i.id); assert.match(shop.buy(acc, i.id, now), /déjà/); assert.equal(C.collection(i.type, i.id).name, "Tes idées", i.id);
    const img = { banner: `img/banners/${i.id}.webp`, loading: `img/preview/${i.id}.jpg`, skin: `img/preview/${i.id}.png`, bag: `img/preview/bag-${i.id}.webp`, emote: `img/preview/emote-${i.id}.webp` }[i.type]; if (img) assert(fs.existsSync(pub(img)) && fs.statSync(pub(img)).size < 300 * 1024, img);
    if (i.type === "banner") assert.equal(PROFIL.banners.find(b => b.id === i.id).name, i.name); if (i.type === "tag") assert.equal(PROFIL.tags.find(b => b.id === i.id).name, i.name);
    if (["coat", "bag", "skin", "emote"].includes(i.type)) assert(idees.includes(i.id), i.id);
  }
  assert(PROG.emotes.find(e => e.id === "i_tirez").quest, "jamais offerte d'office"); assert(shop.achats(acc).length === 5 && shop.achats(acc).every(a => a[0] && a[1] > 0));
});
test("le cochon renifleur montre l'ennemi le plus proche, jamais un allié, et se trompe de loin seulement", () => {
  const P = o => ({ x: 0, z: 0, team: 0, weapon: "ar", ...o }), players = new Map([["moi", P({ weapon: "renifleur" })], ["ami", P({ x: 2 })], ["loin", P({ x: 30, team: 1 })], ["pres", P({ z: 12, team: 1 })], ["mort", P({ z: 3, team: 1, dead: true })]]), dit = [];
  const room = { state: { players }, allied: (s, t) => players.get(s).team === t.team, broadcast: (k, m) => dit.push([k, m]) }, H = () => .5;
  let m = flair.flaire(room, "moi", players.get("moi"), 0, H); assert.equal(m.k, 0); assert(Math.abs(m.a) < .02, "droit devant, en +z"); assert(m.p > .7);
  m = flair.flaire(room, "moi", players.get("moi"), 20000, H); assert.equal(m.k, 1); m = flair.flaire(room, "moi", players.get("moi"), 23000, H); assert.equal(m.k, 0);
  players.get("pres").z = 4; for (let t = 30000; t < 90000; t += 400) assert.equal(flair.flaire(room, "moi", players.get("moi"), t, H).k, 0, "tout près, il ne se trompe plus");
  players.delete("pres"); players.delete("loin"); assert.equal(flair.flaire(room, "moi", players.get("moi"), 95000, H).k, 2); flair.tour(room, 95000); assert.equal(dit.length, 1); assert.equal(dit[0][1].s, "moi");
});
