const { test } = require("node:test");
const assert = require("node:assert/strict");
delete process.env.DATABASE_URL;
process.env.ACCOUNTS_FILE = require("node:path").join(__dirname, "nonexistent", "test-accounts.json");
const { aim, Tracker } = require("../shared/fling");
const S = require("../shared/stats");
const D = require("../shared/decharge");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const { Horde } = require("../src/horde");

// cinq cases de 106 px espacées de 10 px, dans un panneau qui déborde à droite (fiche de l'objet)
const cells = Array.from({ length: 5 }, (_, i) => ({ x: i * 116, y: 0, w: 106, h: 216 })), panel = { l: -24, t: -70, r: 930, b: 350 };
const cx = i => i * 116 + 53, go = (from, x, y, vx, vy, drop) => aim({ x, y, vx, vy }, from, cells, panel, drop);

test("inventaire : la vitesse et la direction du geste choisissent la case", () => {
  assert.deepEqual(go(0, cx(0) + 40, 100, 900, 40), { slot: 1 });
  assert.deepEqual(go(0, cx(0) + 60, 100, 3400, 100), { slot: 4 });
  const near = go(0, cx(0) + 50, 100, 1200, 0).slot, far = go(0, cx(0) + 50, 100, 2400, 0).slot; assert(far > near, "plus vite = plus loin");
  assert.deepEqual(go(4, cx(4) - 60, 100, -3600, 0), { slot: 0 });
  assert.deepEqual(go(1, cx(1) + 8, 100, 1100, 0), { slot: 2 }, "un coup sec sort toujours de la case de départ");
});
test("inventaire : une case atteinte prime sur la projection dans les deux sens", () => {
  for (const v of [900, 1600, 2300, 3600, 6500]) {
    for (const from of [0, 1, 2, 3, 4]) for (const dir of [-1, 1]) {
      const to = from + dir;
      if (to < 0 || to > 4) continue;
      for (const offset of [-52, 0, 52]) assert.deepEqual(go(from, cx(to) + offset, 100, v * dir, 50), { slot: to });
    }
  }
  assert.deepEqual(go(0, cx(1) + 54, 90, 4000, 0), { slot: 1 });
  assert.deepEqual(go(4, cx(3) - 54, 90, -4000, 0), { slot: 3 });
  assert.deepEqual(go(4, cx(2), 90, -4000, 0), { slot: 2 });
  assert.deepEqual(go(-1, cx(2), 90, 4000, 0, false), { slot: 2 });
  assert.deepEqual(go(2, cx(2) - 12, 110, -1480, 0), { slot: 1 });
});
test("inventaire : posé lentement, l'objet va sous la souris ou revient", () => {
  assert.deepEqual(go(0, cx(3), 100, 60, 0), { slot: 3 });
  assert.deepEqual(go(2, cx(2) + 20, 120, 0, 0), { home: true });
  assert.deepEqual(go(2, 800, 330, 0, 0), { home: true });
});
test("inventaire : jeter est volontaire, trier ne jette jamais", () => {
  assert.equal(go(1, cx(1), 40, 100, -2500).drop, true);
  assert.equal(go(1, cx(1), -200, 0, 0).drop, true);
  for (let from = 0; from < 5; from++) for (const v of [-6000, -2500, -900, 900, 2500, 6000]) assert(!go(from, cx(from) + Math.sign(v) * 90, 110, v, v * 0.2).drop, `case ${from}, ${v} px/s`);
  assert(!go(-1, cx(1), -400, 0, 2500, false).drop); assert.equal(go(-1, cx(1), -120, 0, 1500, false).slot, 1, "un achat lancé vers le bas tombe sur la case du dessous");
  assert.equal(go(-1, cx(2), 40, 2200, 1800, false).slot, 2, "achat lâché au-dessus d'une case : c'est elle, même en mouvement");
  assert(go(1, cx(1), 40, 0, -3200).power > go(1, cx(1), 40, 0, -2000).power);
});
test("inventaire : la main qui s'arrête avant de lâcher n'est pas un lancer", () => {
  const t = new Tracker(); for (let i = 0; i <= 8; i++) t.push(i * 8, i * 16, 0);
  assert(Math.abs(t.velocity(66).x - 2000) < 1); assert.deepEqual(t.velocity(200), { x: 0, y: 0 });
});

function shop(over = {}) {
  const sent = [], it = k => ({ k, r: 0, a: 5, n: 1 });
  const p = { x: 0, y: 0, z: 0, ry: 0, hp: 100, sl: 0, scrap: 1000, name: "A", inv: ["pistol", "ak", "bandage", "katana", "uzi"].map(it), ...over }, q = { x: 1, y: 0, z: 1, ry: 0, scrap: 0, name: "B", inv: [], hp: 100 };
  const R = Object.assign(Object.create(PlaygroundRoom.prototype), { state: { players: new Map([["a", p], ["b", q]]), pickups: new Map(), dch: { bench: 3, lvl: 1 } }, dropInfo: new Map(), reloads: new Map(), healStart: new Map(), prefs: new Map(), accs: new Map(), boxes: [], alive: () => true, M: { inHole: () => false },
    groundBelow: () => 0, broadcast() {}, statsFor: (_s, k, r) => S.stats(k, r), fxOf: () => null, clock: { setTimeout() {} } });
  R.clientOf = sid => ({ sessionId: sid, send: (t, m) => sent.push([sid, t, m]) });
  const h = Object.assign(Object.create(Horde.prototype), { room: R, roids: new Map(), perks: new Map(), nearBench: () => true, benchMax: () => 3 }); Object.defineProperty(h, "S", { value: R.state.dch }); R.horde = h;
  return { p, q, R, h, sent, c: R.clientOf("a"), total: () => p.scrap + q.scrap + [...R.state.pickups.values()].reduce((n, k) => n + (k.kind === "scrap" ? k.ammo : 0), 0) };
}
test("ferraille lâchée : jamais créée ni perdue, et refusée si le montant est faux", () => {
  const { p, q, R, h, c, total } = shop();
  for (const n of [0, -5, 1.5, NaN, "x", null, 1e9, 1001]) h.dropScrap(c, n); assert.equal(p.scrap, 1000); assert.equal(R.state.pickups.size, 0);
  h.dropScrap(c, 150); assert.equal(p.scrap, 850); assert.equal(total(), 1000); h.dropScrap(c, 10); assert.equal(p.scrap, 850, "cadence limitée");
  R.autoPickup("a", p); assert.equal(R.state.pickups.size, 1, "on ne reprend pas son propre tas en marchant dessus");
  q.x = 0; q.z = 0.9; R.autoPickup("b", q); assert.equal(q.scrap, 150); assert.equal(R.state.pickups.size, 0); assert.equal(total(), 1000);
  h.giveAt.clear(); h.dropScrap(c, 50); const [id] = R.state.pickups.keys(); h.refundScrap(id, "a"); assert.equal(p.scrap, 850);
});
test("établi, inventaire plein : on choisit l'objet remplacé, il tombe au sol, et on paie une seule fois", () => {
  const { p, R, h, sent, c } = shop(), it = D.SHOP.find(x => x.id === "ar");
  h.buy(c, "ar"); assert.equal(sent.at(-1)[1], "dch:full"); assert.equal(p.scrap, 1000); assert.equal(R.state.pickups.size, 0);
  h.buy(c, "ar", 9); assert.equal(p.scrap, 1000);
  h.buy(c, "ar", 3); assert.equal(p.scrap, 1000 - it.price); assert.equal(p.inv[3].k, "ar"); assert.equal(p.inv[3].r, it.rar); assert.deepEqual([...R.state.pickups.values()].map(k => k.kind), ["katana"]);
  p.scrap = 10; h.buy(c, "ar"); assert.equal(sent.at(-1)[1], "dch:no", "trop cher : l'inventaire ne s'ouvre pas pour rien");
});
test("canon à impulsion : repousse devant, pas derrière ni à travers un mur, et renvoie une roquette", () => {
  const hits = [], pr = { id: "r", kind: "rocket", owner: "b", x: 0, y: 1.4, z: 5, vx: 0, vy: 0, vz: -20, age: 2 }, st = S.stats("pulse", 0), P = (x, z) => ({ x, y: 0, z, hits: 0 });
  const R = Object.assign(Object.create(PlaygroundRoom.prototype), { state: { players: new Map([["a", P(0, 0)]]), projs: new Map([["r", {}]]) }, projs: new Map([["r", pr]]), props: new Map(), boxes: [], alive: () => true, M: { inHole: () => false },
    forTargets(f) { f(P(0, 4), "devant"); f(P(0, -4), "derriere"); f(P(0, 30), "loin"); f(P(0.5, 8), "mur"); }, deployRay: () => null, umbrellaRay: () => null, damage: (by, sid, d, w, imp) => hits.push([sid, d, imp]), shotFx() {}, broadcast() {}, endOf: () => ({}) });
  R.boxes = [{ min: [-3, 0, 6], max: [3, 3, 6.2] }]; R.pulseShot("a", [0, 1.4, 0], [0, 0, 1], { k: "pulse" }, st);
  assert.deepEqual(hits.map(h => h[0]), ["devant"]); assert(hits[0][1] > 0 && hits[0][2].z > 8 && hits[0][2].y > 3); assert.equal(pr.owner, "a"); assert(pr.vz >= 20);
});
test("styles : chaque palier se débloque avec le même skin, et l'ancien reste disponible", () => {
  const { STYLES } = require("../shared/styles"), evo = STYLES.filter(s => s.evo).sort((a, b) => a.evo - b.evo);
  assert.deepEqual(evo.map(s => s.evo), [1, 2, 3]); assert(evo[0].kills < evo[1].kills && evo[1].kills < evo[2].kills); assert.equal(new Set(STYLES.map(s => s.id)).size, STYLES.length);
});
test("canon à impulsion : un zombie étourdi recule vraiment", () => {
  const { DchState } = require("../src/horde"), room = { state: { dch: new DchState(), players: new Map(), zombies: new Map() }, clients: [], accs: new Map(), broadcast() {}, notifyNews() {}, clientOf: () => null, damage() {} };
  const h = new Horde(room), now = Date.now(); h.perks ||= new Map(); Object.assign(room, { fxOf: () => null, adren: new Map(), blast: null }); room.state.players.set("a", { x: 0, y: 0, z: 0, hp: 100, score: 0 });
  const z = h.spawn("walker", now, { at: [0, 4], side: "in" }); z.x = 0; z.z = 4; z.y = 0; z.riseUntil = 0;
  h.damage("a", z.id, 20, "pulse", { x: 0, y: 6, z: 16 }, false, null); assert(z.hp > 0);
  for (let i = 1; i <= 12; i++) h.stepZombies(0.033, now + i * 33);
  assert(z.z > 5.5, `reculé jusqu'à ${z.z.toFixed(2)} m`);
});
test("styles évolutifs : débloqués par les éliminations avec ce skin, sans perdre les précédents", () => {
  const pr = require("../src/progression"), acc = pr.ensure({ name: "T" }); if (!acc.unlocked.skins.includes("viking")) acc.unlocked.skins.push("viking");
  const other = acc.unlocked.skins.find(x => !x.includes("~") && x !== "viking"), kill = n => { for (let i = 0; i < n; i++) pr.record(acc, "kill", { weapon: "ar", head: false, streak: 0, rar: 0, skin: "viking", map: "city" }); }, has = id => acc.unlocked.skins.includes(id);
  kill(14); assert(!has("viking~evo1")); kill(1); assert(has("viking~evo1") && !has("viking~evo2")); kill(25); assert(has("viking~evo2")); kill(40);
  assert(["evo1", "evo2", "evo3"].every(e => has("viking~" + e))); if (other) assert(!has(other + "~evo1"));
});
test("ramassage automatique coupé : rien en marchant dessus, la touche marche toujours, la ferraille reste automatique", () => {
  const { q, R } = shop(), pris = []; Object.assign(q, { x: 0, z: 0 }); R.placeFor = () => ({ i: 0, stack: false }); R.takePickup = (sid, id) => { pris.push(id); R.state.pickups.delete(id); };
  R.state.pickups.set("k", { kind: "ak", rar: 0, x: 0, y: 0, z: 0, ammo: 5 });
  R.prefs.set("b", { auto: false }); R.autoPickup("b", q); assert.deepEqual(pris, []);
  R.manualPickup(R.clientOf("b"), "k"); assert.deepEqual(pris, ["k"]);
  R.state.pickups.set("s", { kind: "scrap", ammo: 20, x: 0, y: 0, z: 0 }); let n = 0; const H = R.horde; R.horde = { takeScrap: () => n++ }; R.autoPickup("b", q); R.horde = H; assert.equal(n, 1); R.state.pickups.delete("s");
  for (const prefs of [{ auto: true }, {}]) { R.state.pickups.set("k", { kind: "ak", rar: 0, x: 0, y: 0, z: 0, ammo: 5 }); R.prefs.set("b", prefs); R.autoPickup("b", q); }
  assert.deepEqual(pris, ["k", "k", "k"]);
});
