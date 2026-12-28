// Saison 1 : Lance-dragées et Canon à bulles, règles du serveur et modèles.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../shared/stats");
const MX = require("../shared/modes");
const wire = require("../shared/wire");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const { Horde } = require("../src/horde");
global.location = new URL("http://localhost");
global.window = { addEventListener() {} }; global.document = { addEventListener() {} };

const armes = ["s1_dragees", "s1_bulles"], client = { sessionId: "a" };
const player = (o = {}) => ({ x: 0, y: 0, z: 0, ry: 0, hp: 100, mhp: 100, ar: 0, sh: 0, team: -1, hits: 0, shots: 0, sl: -1, deaths: 0, dmgTaken: 0, dmgDealt: 0, kills: 0, streak: 0, bestStreak: 0,
  inv: Array.from({ length: 5 }, () => ({ k: "", a: 0, n: 0, r: 0 })), ...o });
function room(mode = "playground") {
  const r = Object.create(PlaygroundRoom.prototype);
  r.state = { mode, phase: "live", players: new Map([["a", player()]]), pickups: new Map(), projs: new Map(), deploys: new Map(), vehicles: new Map() };
  for (const k of ["props", "npcs", "prefs", "last", "rtt", "projs", "accs", "reloads", "history", "dropInfo", "furniture", "burns", "lastHurt", "healStart", "adren", "stuns", "charges", "bubbles", "bubbleSafe", "regens"]) r[k] = new Map();
  r.windUsed = new Set();
  const boxes = []; boxes.near = () => boxes;
  return Object.assign(r, { M: { inHole: () => false }, boxes, alive: () => true, gravK: 1, events: [], clock: { setTimeout() {} },
    broadcast(t, m) { this.events.push([t, m]); }, shotFx(m) { this.events.push(["shot", m]); }, umbrellaRay: () => null, umbrellaAt: () => null, clientOf: () => null, notifyNews() {} });
}
const tire = (r, kind, d = { x: 0, y: 0, z: 1 }) => { const p = r.state.players.get("a"); r.setSlot(p, 0, kind, 0, null, 1, "a"); p.sl = 0; r.last.clear(); r.onFire(client, { o: { x: p.x, y: p.y + 1.3, z: p.z }, d }); return [...r.projs.values()].at(-1); };
const vole = (r, n = 120) => { for (let i = 0; i < n && r.projs.size; i++) for (const pr of [...r.projs.values()]) r.stepProj(pr, 1 / 30); };
const evs = (r, k) => r.events.filter(([t]) => t === k).map(([, m]) => m);

test("Apparition au sol, valse des armes et tir par le protocole compact", () => {
  for (const k of armes) {
    assert.ok(S.def(k).spawn > 0 && MX.dance.includes(k), k);
    assert.ok(S.rollRarity(k) >= 2, "rare au minimum");
    const r = room(), p = r.state.players.get("a"); tire(r, k);
    assert.equal(p.inv[0].a, S.def(k).mag - 1); assert.equal(p.shots, 1);
    assert.equal(wire.readShot(wire.shot(evs(r, "shot")[0])).w, k);
  }
});

test("La dragée rebondit trois fois, puis éclate plus fort", () => {
  const r = room(), bursts = []; r.explodeAt = (...a) => bursts.push(a);
  const pr = tire(r, "s1_dragees", { x: 0, y: -0.5, z: 1 }); assert.equal(pr.kind, "dragee");
  vole(r);
  assert.deepEqual(evs(r, "projfx").map(m => m.k), ["candy", "candy", "candy"]);
  assert.equal(bursts.length, 1); assert.equal(bursts[0][6], "s1_dragees"); assert.equal(bursts[0][7], "dragee");
  assert.ok(bursts[0][4] > S.stats("s1_dragees").proj.explode.dmg * 1.3);
  assert.equal(r.state.projs.size, 0);
});

test("La dragée éclate au contact d'un adversaire et traverse les alliés", () => {
  const r = room("2v2"); r.state.players.get("a").team = 0;
  r.state.players.set("ami", player({ z: 3, team: 0 })); r.state.players.set("b", player({ z: 6, team: 1 }));
  tire(r, "s1_dragees"); vole(r);
  assert.equal(evs(r, "explode").length, 1);
  assert.equal(r.state.players.get("ami").hp, 100);
  assert.ok(r.state.players.get("b").hp < 85, String(r.state.players.get("b").hp));
});

test("La bulle enferme, un coup la crève à moitié de sa force, puis immunité", () => {
  const r = room(), b = player({ z: 4 }), kb = "b"; r.state.players.set(kb, b);
  tire(r, "s1_bulles"); vole(r);
  assert.ok(r.bubbles.has(kb)); assert.equal(evs(r, "bubble")[0].t, kb);
  const hp = b.hp; assert.ok(hp < 100);
  // enfermé : ni tir, ni coup, ni étourdissement en plus
  r.setSlot(b, 0, "pistol", 0, null, 1, kb); b.sl = 0; assert.equal(r.activeItem(kb), null);
  r.stun(kb, 900, false); assert.ok(!b.stunned);
  assert.equal(r.damage("a", kb, 40, "ar", null, false), true);
  assert.equal(b.hp, hp - 20); assert.ok(!r.bubbles.has(kb)); assert.equal(evs(r, "bubblepop").length, 1);
  r.stun(kb, 900, false); assert.ok(!b.stunned, "pas d'étourdissement enchaîné");
  const B = S.def("s1_bulles").proj.bubble;
  assert.equal(r.trapInBubble("a", kb, B), false, "immunisé");
  r.bubbleSafe.get(kb).until = 0; assert.equal(r.trapInBubble("a", kb, B), true);
});

test("Le feu ne crève pas la bulle ; elle finit seule en moins de deux secondes", () => {
  const r = room(), b = player(); r.state.players.set("b", b); const B = S.def("s1_bulles").proj.bubble;
  r.trapInBubble("a", "b", B); r.damage("a", "b", 3, "flamethrower", null, false, true); assert.ok(r.bubbles.has("b"));
  const q = r.bubbles.get("b"); assert.ok(q.until - Date.now() <= 2000 && q.free - Date.now() <= 800);
  // la cible la crève elle-même, mais pas avant le délai
  assert.ok(B.self < B.time && B.immune >= B.time * 3);
});

test("Jamais de bulle sur un allié, soi-même, un joueur en chargement ou au volant", () => {
  const r = room("2v2"), B = S.def("s1_bulles").proj.bubble; r.state.players.get("a").team = 0;
  r.state.players.set("ami", player({ z: 3, team: 0 })); r.state.players.set("b", player({ z: 6, team: 1 }));
  tire(r, "s1_bulles"); vole(r); assert.ok(!r.bubbles.has("ami") && r.bubbles.has("b"));
  assert.equal(r.trapInBubble("a", "a", B), false);
  r.state.players.set("c", player({ team: 1, loading: true })); assert.equal(r.trapInBubble("a", "c", B), false);
  r.state.players.set("d", player({ team: 1 })); r.state.vehicles.set("v", { driver: "d" }); assert.equal(r.trapInBubble("a", "d", B), false);
  const h = room("decharge"); h.state.players.get("a").team = 0; h.state.players.set("ami", player({ z: 3, team: 0 })); h.horde = { forTargets() {} };
  tire(h, "s1_bulles"); vole(h); assert.equal(h.bubbles.size, 0);
});

test("Zombies : flottent sans attaquer, retombent ralentis, protégés ensuite ; les chefs résistent", () => {
  const r = room("decharge"); r.state.dch = { bars: new Map(), arena: 0, phase: "wave", boss: "" }; r.clients = []; r.state.zombies = new Map();
  const h = Object.create(Horde.prototype), B = S.def("s1_bulles").proj.bubble; r.horde = h;
  Object.assign(h, { room: r, S: r.state.dch, zs: new Map(), perks: new Map(), traps: new Map(), burns: new Map(), lures: new Map(), c4: new Map(), meta: new Map(), rewind: new Map() });
  const zed = (id, T = {}) => { const Z = { id, k: "walker", T: { r: 0.4, h: 1.8, limbs: 0, ...T }, x: 3, y: 0, z: 0, ry: 0, hp: 200, mhp: 200, st: 1, s: { st: 1, hp: 200 }, lost: 0, wob: 0, hist: [], tgt: {}, atk: { at: 0 } }; h.zs.set(id, Z); return Z; };
  const Z = zed("1"), boss = zed("2", { boss: true });
  assert.equal(h.trapInBubble("2", B), false); assert.ok(boss.slowUntil > Date.now() && !boss.bub);
  assert.equal(h.trapInBubble("1", B), true); assert.equal(Z.atk, null);
  Z.bub.at -= 1000; h.separate = () => {}; h.zs.delete("2"); h.stepZombies(0.033, Date.now());
  assert.ok(Z.y > 0.9 && Z.y < 1.2, String(Z.y));
  h.damage("a", "1", 30, "ar", null, false); assert.equal(Z.bub, null); assert.ok(Z.hp < 200);
  assert.equal(h.trapInBubble("1", B), false);
  for (let i = 0; i < 12; i++) h.stepZombies(0.033, Date.now()); assert.equal(Z.y, 0); assert.equal(Z.drop, null);
  assert.ok(Z.slowUntil > Date.now() + 800);
  assert.equal(h.trapInBubble("1", B), false, "toujours protégé");
});

test("Modèles légers, projectiles à géométrie commune, icônes et fiches", async () => {
  const { makeItem, itemIcon } = await import("../public/js/items.js"), { weaponCard } = await import("../public/js/weaponui.js"), { Arsenal } = await import("../public/js/arsenal.js"), { Scene } = await import("three");
  for (const k of armes) {
    let n = 0; const it = makeItem(k); it.traverse(o => { if (o.isMesh) n++; }); assert.ok(n > 0 && n <= 4, k + " " + n);
    assert.ok(it.userData.mag && it.userData.fore); assert.match(itemIcon(k), /<svg/); assert.doesNotMatch(weaponCard(k, 2), /NaN|undefined/);
  }
  const projs = { onAdd(f) { this.add = f; }, onRemove(f) { this.remove = f; } }, scene = new Scene();
  const g = { ...Arsenal, room: { state: { projs } }, scene, projMeshes: new Map(), spatial: () => ({ vol: 1 }), fx: { sugar() {} } }; g.bindProjectiles();
  for (const kind of ["dragee", "bulle"]) {
    const d = { kind, x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 20, onChange() {} }; projs.add(d, "j1"); projs.add(d, "j2"); g.updateProjectiles(0.02);
    const [a, b] = scene.children; assert.equal(a.geometry, b.geometry); let freed = 0; a.geometry.addEventListener("dispose", () => freed++);
    projs.remove(null, "j1"); projs.remove(null, "j2"); assert.equal(scene.children.length, 0); assert.equal(freed, 0);
  }
});
