// Bugs relevés en relecture : un test par correctif vérifiable sans navigateur.
const test = require("node:test");
const assert = require("node:assert/strict");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const { Horde } = require("../src/horde");
global.location = new URL("http://localhost");
global.window = { addEventListener() {} }; global.document = { addEventListener() {}, getElementById: () => null };

const player = (o = {}) => ({ x: 0, y: 0, z: 0, ry: 0, hp: 100, mhp: 100, ar: 0, sh: 0, team: -1, hits: 0, shots: 0, sl: 0, dmgTaken: 0, dmgDealt: 0, inv: Array.from({ length: 5 }, () => ({ k: "", a: 0, n: 0, r: 0 })), ...o });
function room(mode) {
  const r = Object.create(PlaygroundRoom.prototype);
  r.state = { mode, phase: "live", players: new Map([["a", player({ team: 0 })], ["b", player({ team: 0, z: 1.2 })]]), pickups: new Map(), projs: new Map(), deploys: new Map(), vehicles: new Map() };
  for (const k of ["props", "npcs", "prefs", "last", "rtt", "projs", "accs", "reloads", "history", "dropInfo", "furniture", "burns", "lastHurt", "healStart", "adren", "stuns", "charges", "bubbles", "bubbleSafe"]) r[k] = new Map();
  const boxes = []; boxes.near = () => boxes;
  return Object.assign(r, { M: { inHole: () => false }, boxes, alive: () => true, gravK: 1, sent: [], broadcast(t, m) { this.sent.push([t, m]); }, clientOf: () => null, notifyNews() {}, doorList: [], umbrellaAt: () => null });
}
const main = (r, kind) => { const p = r.state.players.get("a"); r.setSlot(p, 0, kind, 0, null, 1, "a"); p.sl = 0; return p; };

test("Coup de pied, matraque et poêle n'étourdissent pas un allié, mais bien un adversaire", () => {
  for (const team of [0, 1]) {
    const r = room("2v2"), b = r.state.players.get("b"); b.team = team;
    r.onKick({ sessionId: "a" }); assert.equal(!!b.stunned, team === 1, "pied");
    b.stunned = b.down = false; main(r, "baton"); r.onMelee({ sessionId: "a" }); assert.equal(!!b.stunned, team === 1, "matraque");
    b.stunned = b.down = false; r.last.clear(); main(r, "pan"); r.onMelee({ sessionId: "a" }); assert.equal(!!b.down, team === 1, "poêle");
  }
});
test("Saucisse et coussin sur un allié : aucun effet", () => {
  const r = room("2v2"), b = r.state.players.get("b");
  for (const kind of ["sausage", "pillow"]) r.projEnd({ id: "x", kind, owner: "a", x: 0, y: 1, z: 1, vx: 0, vy: 0, vz: 9, st: {} }, { sid: "b", t: b });
  assert.ok(!b.stunned && !b.down && b.hp === 100);
});
test("Coup paré : l'attaquant est sonné, pas celui qui a paré", () => {
  const r = room("1v1"), a = r.state.players.get("a"), b = r.state.players.get("b"); b.team = 1; b.ry = Math.PI;
  r.parries = new Map([["b", Date.now() + 300]]); main(r, "baton"); r.onMelee({ sessionId: "a" });
  assert.ok(a.stunned && !b.stunned && b.hp === 100);
});
test("Boomerang lâché en vol : il reste utilisable", () => {
  const r = room("playground"), id = r.drop("boomerang", 0, 0, 0, "a", 1, 0, 1); assert.equal(r.state.pickups.get(id).ammo, 1);
});
test("Escalade : la dernière arme ne se lance pas", () => {
  const r = room("escalade"); r.noPickups = true; const p = main(r, "pan");
  r.onThrow({ sessionId: "a" }, { o: { x: 0, y: 1.3, z: 0 }, d: { x: 0, y: 0, z: 1 } }); assert.equal(p.inv[0].k, "pan"); assert.equal(r.projs.size, 0);
});
test("Stéroïdes : ramasser un objet garde les poings en main", () => {
  const r = room("decharge"), p = r.state.players.get("a"); p.sl = -1; r.horde = { isRoid: () => true };
  const id = r.drop("bandage", 0, 0, 0, null, 0, 0, 1); r.takePickup("a", id, r.state.pickups.get(id), 1, false);
  assert.equal(p.sl, -1); assert.equal(p.inv[1].k, "bandage");
});
test("Reconnexion en Décharge : atouts, prix et offre renvoyés", () => {
  const sent = [], h = Object.assign(Object.create(Horde.prototype), { bests: new Map([["a", 42]]), perks: new Map([["a", { speed: 2 }]]), offers: new Map([["a", { ids: ["crit"] }]]), meta: new Map([["a", { bar: 1 }]]), lvl: 3 });
  h.syncPlayer({ sessionId: "a", send: (t, m) => sent.push([t, m]) }, {});
  assert.deepEqual(sent.map(x => x[0]), ["dch:me", "dch:perks"]); assert.equal(sent[0][1].best, 42); assert.deepEqual(sent[0][1].perks, { speed: 2 }); assert.equal(sent[0][1].barK, 0.85);
});
test("Rambarde grignotée jusqu'à zéro : le modèle disparaît", async () => {
  const { Arena } = await import("../public/js/arena.js"); let off = 0;
  const a = Object.assign(Object.create(Arena.prototype), { barHp: { 0: 0.03 }, bars: { 0: { userData: { wire: false }, removeFromParent() { off++; }, traverse() {} } } });
  a.setBar(0, 0); assert.equal(off, 1);
});
test("Chariot quitté en roulant : il ne garde pas son élan", async () => {
  const { Forklifts } = await import("../public/js/forklift.js"), V = { speed: 7 };
  const f = Object.assign(Object.create(Forklifts.prototype), { ctx: { sid: "a" }, v: new Map([["v", V]]), c: new Map() });
  f.sync({ vehicles: new Map([["v", { driver: "a", x: 0, z: 0, ry: 0, fork: 0 }]]) }); assert.equal(V.speed, 7);
  f.sync({ vehicles: new Map([["v", { driver: "", x: 0, z: 0, ry: 0, fork: 0 }]]) }); assert.equal(V.speed, 0);
});
test("Formes des armes : le modèle ne dépend pas de l'ordre de construction", async () => {
  const T = await import("three"), a = await import("../public/js/items.js?ordre1"), b = await import("../public/js/items.js?ordre2"), S = require("../shared/stats");
  const box = o => { const q = new T.Box3().setFromObject(o); return [...q.min.toArray(), ...q.max.toArray()].map(v => v.toFixed(3)).join(); };
  const kinds = Object.keys(S.W), first = new Map(kinds.map(k => [k, box(a.makeItem(k))]));
  for (const k of kinds.reverse()) assert.equal(box(b.makeItem(k)), first.get(k), k);
});
