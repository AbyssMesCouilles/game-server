// Chasse aux bugs du 30 décembre : parties classiques (apparitions, zone 1v1, chutes, objets).
const test = require("node:test");
const assert = require("node:assert/strict");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const maps = require("../src/maps");

const joueur = (o = {}) => ({ x: 0, y: 0, z: 0, ry: 0, hp: 100, mhp: 100, ar: 0, sh: 0, team: -1, sl: -1, deaths: 0, dmgTaken: 0, dmgDealt: 0, inv: Array.from({ length: 5 }, () => ({ k: "", a: 0, n: 0, r: 0 })), ...o });
function salle(carte, mode, bounds = 0) {
  const r = Object.create(PlaygroundRoom.prototype), M = maps.get(carte);
  r.state = { mode, phase: "live", bounds, lava: 0, players: new Map([["a", joueur({ team: 0 })], ["b", joueur({ team: 1, x: 5 })]]), pickups: new Map(), deploys: new Map(), vehicles: new Map() };
  for (const k of ["accs", "reloads", "history", "dropInfo", "burns", "lastHurt", "healStart", "adren", "stuns", "charges", "bubbles", "regens", "fxCache"]) r[k] = new Map();
  r.windUsed = new Set(); r.dynBoxes = [];
  return Object.assign(r, { M, boxes: M.boxes, enabled: ["pistol"], alive: () => true, clock: { setTimeout() {} }, broadcast() {}, clientOf: () => null, notifyNews() {}, fxOf: () => null, sweetForget() {}, spendLuck: () => 0 });
}
const LISTE = maps.list().map(m => m.id);
const zone = r => { r.state.bounds = Math.max(22, Math.round(r.M.half * 0.55)); while (r.state.bounds < r.M.half && r.teamBases().list.length < 4) r.state.bounds++; return r.state.bounds; };

test("1v1 : chaque carte offre au moins quatre places de départ, loin l'une de l'autre", () => {
  for (const id of LISTE) {
    const r = salle(id, "1v1"); zone(r); const { bases: [a, b], list } = r.teamBases();
    assert.ok(list.length >= 4 && Math.hypot(a[0] - b[0], a[2] - b[2]) > 18, id);
  }
});
test("1v1 : apparitions et objets restent dans la zone", () => {
  for (const id of LISTE) {
    const r = salle(id, "1v1"), B = zone(r);
    for (let i = 0; i < 20; i++) { const s = r.chooseSpawn("a"); assert.ok(Math.max(Math.abs(s[0]), Math.abs(s[2])) < B, id + " apparition"); }
    for (let i = 0; i < 12; i++) r.spawnPickup();
    assert.ok(r.state.pickups.size, id + " objets"); for (const p of r.state.pickups.values()) assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) < B, id + " objet");
  }
});
test("Aucune apparition dans une caisse, un mur ou un baril, sur aucune carte", () => {
  for (const id of LISTE) for (const [x, y, z] of maps.get(id).spawns) {
    const b = maps.get(id).boxes.near(x - 0.3, z - 0.3, x + 0.3, z + 0.3).find(b => !b.pass && !b.door && b.min[0] < x + 0.3 && b.max[0] > x - 0.3 && b.min[2] < z + 0.3 && b.max[2] > z - 0.3 && b.min[1] < y + 1.7 && b.max[1] > y + 0.35);
    assert.ok(!b, `${id} ${x},${y},${z}`);
  }
});
test("Un conteneur posé sur une apparition : on réapparaît ailleurs", () => {
  const r = salle("conteneur", "playground"), pris = r.M.spawns[0];
  r.dynBoxes = r.M.spawns.slice(1).map(s => ({ min: [s[0] - 1, 0, s[2] - 1], max: [s[0] + 1, 2.6, s[2] + 1] }));
  for (let i = 0; i < 20; i++) assert.deepEqual(r.chooseSpawn("a"), pris);
});
test("Tomber hors de la carte tue toujours, même sous super adrénaline", () => {
  const r = salle("train", "playground"), p = r.state.players.get("a"); r.adren.set("a", { until: Date.now() + 9000, k: 2, take: 0.5, deal: 1.2, floor: true });
  r.damage("void", "a", 9999, "void", null, false, true); assert.ok(p.dead);
});
const { Habitants } = require("../src/shops");
function ville() {
  const minuteurs = [], r = salle("city", "playground"), def = r.M.data.habitants[0], p = r.state.players.get("a"); r.state.players.delete("b");
  Object.assign(p, { x: def.at[0] + 0.8, y: def.at[2], z: def.at[1] });
  Object.assign(r, { npcs: new Map(), npcSeq: 0, clock: { setTimeout: (f, ms) => minuteurs.push([ms, f]) } }); r.state.npcs = new Map();
  const vie = new Habitants(r, [def]); vie.step(1000); return { r, p, def, vie, minuteurs };
}
test("Un habitant éliminé ne revient pas en double", () => {
  const { r, vie, minuteurs } = ville(), [id] = [...r.npcs.keys()]; assert.ok(id);
  r.damageNpc("a", id, 999, "ak", null, false); for (const [, f] of minuteurs.sort((a, b) => a[0] - b[0])) f();
  vie.step(Date.now()); vie.step(Date.now() + 60000); assert.equal(r.npcs.size, 1);
});
test("Un habitant pris en otage ne disparaît pas loin de chez lui", () => {
  const { r, p, vie } = ville(), [id, n] = [...r.npcs][0]; n.holder = "a"; p.hostage = id;
  p.x = -p.x; p.z = -p.z; vie.step(3000); assert.ok(r.npcs.has(id));
  n.holder = null; vie.step(4000); assert.ok(!r.npcs.has(id), "libre et hors de vue : retiré");
});
