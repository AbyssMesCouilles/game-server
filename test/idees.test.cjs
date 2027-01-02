// Objets hors-série choisis par le joueur : tirés au sort avec les autres, tous complets.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
delete process.env.DATABASE_URL; process.env.ACCOUNTS_FILE = path.join(__dirname, "nonexistent", "test-accounts.json");
const R = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(R, f), "utf8"), pub = f => path.join(R, "public", f), SHOP = require("../shared/shop.json"), PROFIL = require("../shared/profile.json"), PROG = require("../shared/progression.json");
const shop = require("../src/shop"), prog = require("../src/progression"), flair = require("../src/flair"), IDEES = SHOP.items.filter(i => i.idee), DAY = 86400000;

test("les objets hors-série sortent au hasard avec les autres, sans place à eux, et la boutique du 2 janvier ne bouge pas", () => {
  assert.equal(IDEES.length, 23); for (const i of IDEES) assert.equal(SHOP.items.filter(x => x.id === i.id).length, 1, i.id);
  const t0 = Date.UTC(2027, 0, 3, 12), vus = new Set(), parJour = new Set(); assert(!shop.rotation(t0 - DAY).some(i => i.idee)); let meme = 0, avant = "";
  for (let d = 0; d < 365; d++) { const L = shop.rotation(t0 + d * DAY), m = L.filter(i => i.idee); assert.equal(L.filter(i => i.season == null).length, 19); assert.equal(new Set(L.map(i => i.type + i.id)).size, L.length); assert(m.every(i => i.ends > t0 + d * DAY && i.ends <= t0 + (d + 3) * DAY && !i.debut)); m.forEach(i => vus.add(i.id)); parJour.add(m.length); const k = m.map(i => i.id).join(); meme = k && k === avant ? meme + 1 : 0; avant = k; assert(meme < 3); }
  assert.equal(vus.size, 23, "tous sortent dans l'année"); assert(Math.max(...parJour) < 9);
});
test("chaque idée s'achète et a son dessin, son image et sa collection", () => {
  const now = Date.UTC(2027, 0, 3), acc = { coins: 99999, unlocked: {} }; prog.ensure(acc);
  const idees = ["motifs", "sacs", "tenue", "emotes"].map(f => read(`public/js/idees/${f}.js`)).join("\n"), C = require("../shared/collections");
  for (const i of IDEES) {
    let t = now; while (!shop.rotation(t).some(x => x.id === i.id)) t += DAY;
    assert.equal(shop.buy(acc, i.id, t), null, i.id); assert.match(shop.buy(acc, i.id, t), /déjà/); assert.equal(C.collection(i.type, i.id).name, "Hors-série", i.id);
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
test("la péniche penche du côté le plus chargé et se redresse", () => {
  const N = require("../src/peniche"), P = z => ({ x: -9, y: N.PONT, z }), va = (L, s, E = N.neuf()) => { const m = new Map(L.map((p, i) => ["j" + i, p])); let c = []; for (let i = 0; i < s * 30; i++) c.push(...N.pas(E, m, 1 / 30, 1e6 + i * 33)); return [E, c]; };
  const [un] = va([P(5.8)], 8), [deux] = va([P(5.8), P(-5.8)], 8), [tous, chocs] = va([P(-5.8), P(-5.8), P(-5.8)], 12); assert(un.a > .07 && un.a < .13, "un seul joueur : " + un.a); assert(Math.abs(deux.a) < .02, "équilibre : " + deux.a); assert(tous.a < -.1 && tous.a > -.15); assert(tous.z < -4, "le gâteau est au bord"); assert(chocs.some(c => c.bord));
  const [fin] = va([P(5.8), P(-5.8)], 15, tous); assert(Math.abs(fin.a) < .02); assert(Math.abs(fin.x) <= N.LX && Math.abs(fin.z) <= N.LZ);
  const E = N.neuf(); E.vz = 4; const t = N.pas(E, new Map([["a", { x: 0, y: N.PONT, z: .8 }], ["cale", { x: 0, y: 1.1, z: .8 }]]), 1 / 30, 1e6); assert.deepEqual(t.map(c => c.sid), ["a"], "il renverse celui du pont, pas celui de la cale");
  const dit = [], room = { state: { players: new Map([["a", { x: N.DJ[0] - 1.5, y: N.PONT, z: 0 }], ["b", P(0)]]) }, ready: () => true, broadcast: (k, m) => dit.push(m) }; for (let i = 0; i < 5; i++) assert(N.demande(room, "a", 1e6)); assert(!N.demande(room, "b", 1e6)); assert.equal(dit.at(-1).fort, 3); assert.deepEqual(dit.map(m => m.n), [0, 1, 2, 3, 4]);
});
test("la carte de la péniche est à jour, chacun y tient debout, et elle est dans la liste", () => {
  const maps = require("../src/maps"), M = JSON.parse(read("public/data/maps/peniche.json")), neuve = JSON.parse(JSON.stringify(require("../tools/carte-peniche.cjs"), (k, v) => typeof v === "number" ? +v.toFixed(3) : v)); assert.deepEqual(M, neuve); assert(maps.list().some(m => m.id === "peniche")); assert(fs.existsSync(pub("img/maps/peniche.jpg")));
  const B = maps.get("peniche").boxes; for (const p of M.spawns) { assert(B.some(b => p[0] > b.min[0] && p[0] < b.max[0] && p[2] > b.min[2] && p[2] < b.max[2] && Math.abs(b.max[1] - p[1]) < .05), "sol " + p); assert(p[1] > M.killY); }
});
test("l'aire d'autoroute se pose dans toutes les tailles de pièce, et la pièce d'avant est relue", () => {
  const P = require("../shared/piaule"); assert.equal(P.decorPour({ unlocked: {} }, "__proto__", 0), null);
  P.TAILLES.forEach((T, t) => { const d = P.decorPour({ unlocked: { deco: [] } }, "autoroute", t), n = P.relit({ t, m: Array(4).fill(d.D.m), s: d.D.s, p: d.D.p, a: d.D.a, o: d.o }); assert.equal(n.o.length, d.o.length, T.nom); assert.deepEqual(n.m[0], d.D.m); assert.deepEqual(n.s, d.D.s); assert(d.prix > 0); assert.equal(P.decorPour({ unlocked: { deco: d.manque } }, "autoroute", t).prix, 0); });
});
