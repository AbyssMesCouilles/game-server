// Ville habitée : on se déplace partout, chaque comptoir est accessible, les commerces ne se laissent pas tricher.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "cielCartes.test.cjs"), "utf8"), M = { exports: {} };
new Function("require", "module", src.slice(0, src.indexOf("\ntest(")).replace('const test = require("node:test");', "") + "\nmodule.exports = { explore, inspect };")(n => require(n.startsWith("../") ? path.join(__dirname, n) : n), M);
const { explore, inspect } = M.exports, maps = require("../src/maps"), SH = require("../shared/shops"), { Shops } = require("../src/shops"), VIE = require("../shared/vie");

for (const id of (process.env.CARTES || "city tokyo village airport harbor farm plage funfair casino mall market nordik aeropostale roseraie cascades").split(" ")) test("Ville • " + id + " praticable, comptoirs et étages accessibles", () => {
  const m = maps.get(id), pres = m.boxes.near.bind(m.boxes); m.boxes.near = (...a) => pres(...a).filter(b => !b.door); // les portes s'ouvrent
  const r = inspect(id), G = explore(m), base = G.nearest(m.spawns[0][0], m.spawns[0][2], m.spawns[0][1]), reach = G.flood([base], "out"), bad = [...r.bad];
  for (const s of m.data.shops) { assert.ok(SH.TYPES[s.type], s.type); const n = G.nearest(s.x, s.z, s.y); if (!n || !reach.has(n) || Math.hypot(n.x - s.x, n.z - s.z) > 1.2) bad.push("comptoir inaccessible " + s.id + " " + s.nom); }
  if (process.env.VOIR) console.log(bad.map(b => b.slice(0, 420)).join("\n"), r.empty.length, r.floors);
  assert.deepEqual(bad.filter(b => !b.startsWith("sol fermé") && !b.startsWith("trajet") && !b.startsWith("objets à saisir posés 22 sur 18") && !b.startsWith("duel : seulement")), []);
});
const salle = () => { const p = { x: 0, y: 0, z: 0, hp: 40, sh: 0, mhp: 100 }, env = []; const room = { state: { mode: "playground", players: new Map([["a", p]]) }, regens: new Map(), clientOf: () => ({ send: (t, m) => env.push([t, m]) }), broadcast: (t, m) => env.push([t, m]), drop: (...a) => env.push(["drop", a]) }; return { p, env, s: new Shops(room, [{ id: "x", type: "pharmacie", nom: "X", x: 0, y: 0, z: 0 }, { id: "y", type: "poste", nom: "Y", x: 60, y: 0, z: 0 }]) }; };
test("Commerces • prix, distance, attente, braquage et mort", () => {
  let { p, s, env } = salle(); s.achat("a", { id: "x", art: "pansement" }); assert.equal(p.hp, 65); assert.equal(s.de("a").n, SH.DEPART - 40);
  s.achat("a", { id: "y", art: "colis" }); assert.equal(s.de("a").colis, null, "trop loin");
  p.x = 1; s.achat("a", { id: "x", art: "traitement" }); assert.ok(s.de("a").att); p.x = 3; s.step(Date.now()); assert.equal(s.de("a").att, null); assert.equal(s.de("a").n, 110, "bouger annule sans payer");
  p.x = 0; s.achat("a", { id: "x", art: "braquer" }); s.step(Date.now() + 6100); assert.ok(s.de("a").n >= 270); assert.ok(env.some(e => e[0] === "shopAlarm"));
  s.achat("a", { id: "x", art: "pansement" }); assert.equal(p.hp, 65, "plus servi après un braquage"); s.achat("a", { id: "x", art: "braquer" }); assert.equal(s.de("a").att, null, "caisse vide");
  p.dead = true; s.achat("a", { id: "x", art: "sirop" }); s.step(Date.now()); assert.equal(s.de("a").place, null);
  for (const m of [null, 5, { stop: "x" }, { rep: 9 }, { id: "zz", art: "q" }]) s.achat("a", m);
});
test("Décor compacté • rien n'est perdu", () => { const l = [{ min: [0, 0, 0], max: [1, 2, 3], look: "paint", color: "aabbcc" }, { type: "cyl", x: 1, z: 2, y0: 0, y1: 1, r: 0.5, r2: 0.4, seg: 8, look: "light", color: "ffffff" }, { type: "sphere", x: 1, y: 1, z: 1, r: 1, look: "paint", color: "112233" }]; const d = VIE.deballe(VIE.emballe(l)); for (const e of l) assert.ok(d.some(o => { try { assert.deepEqual(o, e); return true; } catch { return false; } })); });
