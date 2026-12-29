// Combat, objets et manches : un test par bug corrigé (S1.1). node --test test/bugs-armes.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
delete process.env.DATABASE_URL; process.env.ACCOUNTS_FILE = require("node:path").join(__dirname, "nonexistent", "test-accounts.json");
const S = require("../shared/stats");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const { Horde } = require("../src/horde");
global.location = new URL("http://localhost");
global.window = { addEventListener() {}, matchMedia: () => ({ matches: false }) }; global.document = { addEventListener() {}, getElementById: () => null };

const player = (o = {}) => ({ x: 0, y: 0, z: 0, ry: 0, pitch: 0, hp: 100, mhp: 100, ar: 0, sh: 0, team: -1, hits: 0, shots: 0, sl: -1, deaths: 0, dmgTaken: 0, dmgDealt: 0, kills: 0, streak: 0, bestStreak: 0, healing: "", healsUsed: 0,
  inv: Array.from({ length: 5 }, () => ({ k: "", a: 0, n: 0, r: 0 })), ...o });
function room(mode = "playground", o = {}) {
  const r = Object.create(PlaygroundRoom.prototype), boxes = []; boxes.near = () => boxes;
  r.state = { mode, phase: "live", round: 1, scoreA: 0, scoreB: 0, toWin: 3, bounds: 0, players: new Map([["a", player({ team: mode === "playground" ? -1 : 0 })]]), pickups: new Map(), projs: new Map(), deploys: new Map(), vehicles: new Map() };
  for (const k of ["props", "npcs", "prefs", "last", "rtt", "projs", "accs", "reloads", "history", "dropInfo", "furniture", "burns", "lastHurt", "healStart", "adren", "stuns", "charges", "bubbles", "bubbleSafe", "regens", "bursts"]) r[k] = new Map();
  r.windUsed = new Set(); r.timers = [];
  return Object.assign(r, { M: { inHole: () => false, spawns: [[-20, 0, 0], [20, 0, 0]], spots: [] }, boxes, alive: () => true, gravK: 1, sent: [], doorList: [], clients: [], clock: { setTimeout: (f, ms) => r.timers.push([f, ms]) },
    broadcast(t, m) { this.sent.push([t, m]); }, shotFx(m) { this.sent.push(["shot", m]); }, umbrellaRay: () => null, umbrellaAt: () => null, clientOf: () => null, notifyNews() {} }, o);
}
const A = { sessionId: "a", send() {} }, evs = (r, k) => r.sent.filter(([t]) => t === k).map(([, m]) => m);
const arme = (r, sid, slot, kind, n = 1) => { const p = r.state.players.get(sid); r.setSlot(p, slot, kind, 0, null, n, sid); p.sl = slot; return p; };
const mur = (z, h = 3) => ({ min: [-3, 0, z - 0.06], max: [3, h, z + 0.06], mat: "concrete" });

test("Coup, coup de pied et ruée ne traversent plus une cloison ; un muret se frappe par-dessus", () => {
  for (const [kind, act] of [["knife", r => r.onMelee(A)], ["katana", r => r.onMelee(A, { d: [0, 1] })], ["knife", r => r.onKick(A)]]) {
    for (const [h, touche] of [[3, false], [0.95, true], [0, true]]) {
      const r = room(), b = player({ z: 1.3 }); r.state.players.set("b", b); arme(r, "a", 0, kind); if (h) r.boxes.push(mur(0.65, h));
      act(r); assert.equal(b.hp < 100, touche, `${kind} mur ${h} m`);
    }
  }
});

test("Un coéquipier devant soi n'encaisse pas le coup à la place de l'adversaire", () => {
  const r = room("2v2"); r.state.players.set("ami", player({ z: 0.9, team: 0 })); r.state.players.set("b", player({ z: 1.5, team: 1 })); arme(r, "a", 0, "knife");
  r.onMelee(A); assert.ok(r.state.players.get("b").hp < 100); assert.equal(r.state.players.get("ami").hp, 100);
  r.state.players.get("b").hp = 100; r.onKick(A); assert.ok(r.state.players.get("b").hp < 100);
});

test("Roquettes et haches passent à côté d'un coéquipier, et d'un joueur encore en chargement", () => {
  for (const o of [{ team: 0 }, { team: 1, loading: true }]) {
    const r = room("2v2"), bursts = []; r.explodeAt = (...a) => bursts.push(a); r.state.players.set("b", player({ z: 3, ...o })); arme(r, "a", 0, "rpg");
    r.onFire(A, { o: { x: 0, y: 1.3, z: 0 }, d: { x: 0, y: 0, z: 1 } }); const [pr] = r.projs.values();
    for (let i = 0; i < 10; i++) r.stepProj(pr, 1 / 30); assert.equal(bursts.length, 0); assert.ok(pr.z > 8);
  }
});

test("Passer près d'une arme qu'on a déjà ne dérange ni l'inventaire ni le rechargement", () => {
  const r = room(), p = arme(r, "a", 3, "knife"); r.setSlot(p, 2, "grenade", 0, null, 1, "a"); r.setSlot(p, 0, "ar", 0, 3, 1, "a"); p.sl = 0; r.prefs.set("a", { melee: 2 });
  r.startReload("a"); assert.ok(r.reloads.has("a")); r.drop("knife", 0, 0, 0.3, null, 1, 0, 1); r.autoPickup("a", p);
  assert.deepEqual([...p.inv].map(i => i.k), ["ar", "", "grenade", "knife", ""]); assert.ok(r.reloads.has("a"));
  // un objet utile, lui, prend sa place préférée sans couper le rechargement de l'arme en main
  r.clearSlot(p, 3); r.state.pickups.clear(); r.drop("knife", 0, 0, 0.3, null, 1, 0, 1); r.autoPickup("a", p);
  assert.equal(p.inv[2].k, "knife"); assert.ok([...p.inv].some(i => i.k === "grenade")); assert.ok(r.reloads.has("a"));
});

test("Déplacer ou lâcher le soin en cours l'arrête ; bouger une autre case ne touche à rien", () => {
  const r = room(), p = arme(r, "a", 1, "bandage", 3); p.healing = "bandage"; r.healStart.set("a", { t: Date.now(), slot: 1, kind: "bandage", x: 0, z: 0 });
  r.moveItem("a", 2, 3); assert.equal(p.healing, "bandage"); r.moveItem("a", 1, 3); assert.equal(p.healing, ""); assert.ok(!r.healStart.has("a"));
  p.healing = "bandage"; r.healStart.set("a", { t: Date.now(), slot: 3, kind: "bandage", x: 0, z: 0 }); r.dropSlot("a", 3); assert.equal(p.healing, "");
});

test("Pile complétée en partie : le ramassage est annoncé et le reste demeure au sol", () => {
  const r = room(), p = arme(r, "a", 0, "bandage", 4), id = r.drop("bandage", 0, 0, 0.2, null, 0, 0, 3); r.takePickup("a", id, r.state.pickups.get(id), 0, true);
  assert.equal(p.inv[0].n, 5); assert.equal(r.state.pickups.get(id).n, 2); assert.equal(evs(r, "pickup").length, 1);
});

test("Grenade collante : elle suit un passant, puis retombe s'il disparaît", () => {
  const r = room(), n = { s: player({ z: 3 }) }; r.npcs.set("n1", n); const pr = r.spawnProj("sticky", [0, 1.2, 2.5], [0, 0, 1], 5, "a", { st: S.stats("sticky") });
  for (let i = 0; i < 10 && !pr.stuck; i++) r.stepProj(pr, 1 / 30); assert.ok(pr.stuck); assert.equal(pr.stickSid, "npc:n1");
  n.s.x = 4; r.stepProj(pr, 1 / 30); assert.ok(Math.abs(pr.x - 4) < 0.6);
  r.npcs.delete("n1"); for (let i = 0; i < 25; i++) r.stepProj(pr, 1 / 30); assert.ok(pr.y < 0.2, String(pr.y)); assert.ok(pr.stuck);
});

test("Compte à rebours d'une manche : ni tir, ni grenade d'avance, ni coup", () => {
  const r = room("1v1"); r.state.phase = "countdown"; const p = arme(r, "a", 0, "grenade", 2);
  r.onThrow(A, { o: { x: 0, y: 1.3, z: 0 }, d: { x: 0, y: 0, z: 1 } }); assert.equal(r.projs.size, 0); assert.equal(p.inv[0].n, 2);
  arme(r, "a", 1, "ar"); r.onFire(A, { o: { x: 0, y: 1.5, z: 0 }, d: { x: 0, y: 0, z: 1 } }); assert.equal(p.shots, 0);
});

test("Nouvelle manche : grenades en vol, boucliers posés et armes tombées de la précédente disparaissent, le chariot est rendu", () => {
  const r = room("1v1"); r.state.players.set("b", player({ team: 1 })); r.spawnProj("grenade", [0, 1, 0], [0, 0, 1], 5, "a", { st: S.stats("grenade") }); r.state.deploys.set("y1", { kind: "shield", owner: "a" });
  r.drop("ar", 0, 0, 0, null, 2, 30, 1); r.state.pickups.set("pcarte", { kind: "ak" }); r.state.vehicles.set("v", { driver: "a" });
  r.startRound(); assert.equal(r.projs.size + r.state.projs.size + r.state.deploys.size, 0); assert.deepEqual([...r.state.pickups.keys()], ["pcarte"]); assert.equal(r.state.vehicles.get("v").driver, "");
});

test("Revenu en cours de match : on rejoue à la manche suivante, et le match n'est pas perdu par forfait", () => {
  const r = room("1v1"); r.state.players.set("b", player({ team: 1 })); const a = r.state.players.get("a"); Object.assign(a, { spec: true, dead: true, bench: true }); // comme à l'arrivée
  r.checkRoundEnd(); assert.equal(r.state.phase, "roundEnd"); assert.equal(r.state.scoreB, 1);
  r.startRound(); assert.ok(!a.spec && !a.dead && !a.bench); assert.equal(r.state.phase, "countdown");
});

test("Un soin qu'on prend en marchant n'est pas coupé par un coup ; un bandage, si", () => {
  for (const [kind, reste] of [["alcohol", "alcohol"], ["bandage", ""]]) { const r = room(), b = player({ healing: kind }); r.state.players.set("b", b); r.damage("a", "b", 5, "ar", null, false); assert.equal(b.healing, reste, kind); }
});

test("Le soda se boit aussi à pleine vie (c'est pour sauter), pas la pomme", () => {
  assert.equal(S.healUseful(S.def("soda").heal, 100, 0), true); assert.equal(S.healUseful(S.def("apple").heal, 100, 0), false);
});

test("Mourir brûlé par un Molotov : l'élimination compte pour le Molotov", () => {
  const r = room(), b = player({ x: 1 }); r.state.players.set("b", b); r.projEnd({ id: "j", kind: "molotov", owner: "a", x: 0, y: 0, z: 0, st: S.stats("molotov") }, null);
  assert.equal(r.burns.get("b").weapon, "molotov");
});

test("Pilleur en Apocalypse : le butin tombe sur le toit où le zombie est mort", () => {
  const drops = [], h = Object.assign(Object.create(Horde.prototype), { room: { state: { dch: {}, players: new Map([["a", player({ zk: 0, scrap: 0, score: 0 })]]), zombies: new Map(), pickups: new Map() }, broadcast() {}, clientOf: () => null, notifyNews() {}, accs: new Map(), clock: { setTimeout() {} }, groundBelow: () => 7, drop: (...a) => { drops.push(a); return "d1"; }, dropInfo: new Map() },
    S: { left: 5, boss: "" }, perks: new Map([["a", { loot: 2 }]]), meta: new Map(), combat: new Map(), burns: new Map(), c4: new Map(), zs: new Map(), rewind: new Map(), bests: new Map(), bested: new Set(), district: {}, lvl: 0 });
  const rnd = Math.random; Math.random = () => 0.01; try { h.kill({ id: "1", k: "walker", T: { id: "walker", scrap: 1, score: 1, xp: 1 }, s: {}, x: 3, y: 7, z: 3, ry: 0, lost: 0 }, "a", "ar", "tr", null); } finally { Math.random = rnd; }
  assert.equal(drops.length, 1); assert.equal(drops[0][2], 7);
});

test("Direction illisible (coupure réseau) : ni munition perdue, ni projectile fantôme, ni feu tout autour", () => {
  const r = room(), b = player({ z: -3 }), nul = { o: { x: 0, y: 1.3, z: 0 }, d: { x: NaN, y: 0, z: 1 } }; r.state.players.set("b", b);
  const p = arme(r, "a", 0, "rpg"); r.onFire(A, nul); assert.equal(r.projs.size, 0); assert.equal(p.inv[0].a, S.stats("rpg", 0).mag);
  arme(r, "a", 1, "flamethrower"); r.onFlame(A, nul); assert.equal(b.hp, 100); assert.ok(!r.burns.size);
  arme(r, "a", 2, "grenade", 2); r.onThrow(A, nul); assert.equal(r.projs.size, 0); assert.equal(p.inv[2].n, 2);
});

test("Lance-flammes et Molotov : un coéquipier, un spectateur ou un joueur en chargement ne prend pas feu", () => {
  for (const [o, brule] of [[{ team: 0 }, false], [{ team: 1, loading: true }, false], [{ team: 1 }, true]]) {
    const r = room("2v2"); r.state.players.set("b", player({ z: 3, ...o })); arme(r, "a", 0, "flamethrower"); r.onFlame(A, { o: { x: 0, y: 1.3, z: 0 }, d: { x: 0, y: 0, z: 1 } }); assert.equal(r.burns.has("b"), brule);
    r.burns.clear(); r.projEnd({ id: "j", kind: "molotov", owner: "a", x: 0, y: 0, z: 3, st: S.stats("molotov") }, null); assert.equal(r.burns.has("b"), brule);
  }
});

test("Boomerang lâché pendant qu'il vole : celui qu'on ramasse sert encore", () => {
  const r = room(), p = arme(r, "a", 0, "boomerang"); p.inv[0].a = 0; r.dropSlot("a", 0); const [[id, pk]] = r.state.pickups; assert.equal(pk.ammo, 1); r.takePickup("a", id, pk, 0); assert.equal(p.inv[0].a, 1);
});

test("Fusil à charge : mourir ou être étourdi annule la charge commencée", () => {
  for (const f of [r => r.damage("b", "a", 999, "ar", null, false), r => r.stun("a", 500, false)]) { const r = room(); r.state.players.set("b", player()); arme(r, "a", 0, "charge"); r.charges.set("a", 1); f(r); assert.ok(!r.charges.has("a")); }
});

test("Inventaire plein : échanger le soin qu'on est en train de prendre l'arrête", () => {
  const r = room(), p = arme(r, "a", 0, "bandage", 2); for (const [i, k] of [[1, "ar"], [2, "ak"], [3, "smg"], [4, "knife"]]) r.setSlot(p, i, k, 0, null, 1, "a");
  p.healing = "bandage"; r.healStart.set("a", { t: Date.now(), slot: 0, kind: "bandage", x: 0, z: 0 }); const id = r.drop("rpg", 0, 0, 0.3, null, 0, 1, 1); r.manualPickup(A, id); assert.equal(p.inv[0].k, "rpg"); assert.equal(p.healing, "");
});

test("Bouclier posé : un coup de couteau le tape au lieu de le traverser, une grenade l'abîme ; le sien ne gêne pas", () => {
  const pose = owner => { const r = room(), b = player({ z: 1.6 }); r.state.players.set("b", b); arme(r, "a", 0, "knife"); r.addDeploy("shield", owner, 0, 0, 0.8, 0, { hp: 200 }); return { r, b, d: [...r.state.deploys.values()][0] }; };
  let { r, b, d } = pose("b"); r.onMelee(A); assert.equal(b.hp, 100); assert.ok(d.hp < 200);
  ({ r, b, d } = pose("a")); r.onMelee(A); assert.ok(b.hp < 100); assert.equal(d.hp, 200);
  r.explodeAt(0, 0.8, 1.5, 5, 90, "b", "grenade", "grenade"); assert.ok(d.hp < 150);
});
