// Arsenal « Ciel de sucre » (src/sweet.js) : règles du serveur, un essai par nouveauté. node --test test/s1-armes-sucre.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
delete process.env.DATABASE_URL; process.env.ACCOUNTS_FILE = require("node:path").join(__dirname, "nonexistent", "test-accounts.json");
const S = require("../shared/stats");
const D = require("../shared/decharge");
const MX = require("../shared/modes");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const { Horde } = require("../src/horde");

const player = (o = {}) => ({ x: 0, y: 0, z: 0, ry: 0, pitch: 0, hp: 100, mhp: 100, ar: 0, sh: 0, team: -1, hits: 0, shots: 0, sl: -1, deaths: 0, dmgTaken: 0, dmgDealt: 0, kills: 0, streak: 0, bestStreak: 0, headshots: 0, punchSeq: 0, healing: "", healsUsed: 0, name: "?",
  inv: Array.from({ length: 5 }, () => ({ k: "", a: 0, n: 0, r: 0 })), ...o });
function room(mode = "playground", o = {}) {
  const r = Object.create(PlaygroundRoom.prototype), boxes = []; boxes.near = () => boxes;
  r.state = { mode, phase: "live", round: 1, scoreA: 0, scoreB: 0, toWin: 3, bounds: 0, players: new Map([["a", player({ team: mode === "playground" ? -1 : 0 })]]), pickups: new Map(), projs: new Map(), deploys: new Map(), vehicles: new Map() };
  for (const k of ["props", "npcs", "prefs", "last", "rtt", "projs", "accs", "reloads", "history", "dropInfo", "furniture", "burns", "lastHurt", "healStart", "adren", "stuns", "charges", "bubbles", "bubbleSafe", "regens", "bursts", "cracks", "fxCache"]) r[k] = new Map();
  r.windUsed = new Set(); r.timers = []; const box = sid => ({ sessionId: sid, sent: [], send(t, m) { this.sent.push([t, m]); } });
  r.boite = { a: box("a"), b: box("b"), c: box("c") };
  return Object.assign(r, { M: { inHole: () => false, spawns: [[-20, 0, 0], [20, 0, 0]], spots: [], data: {} }, boxes, alive: () => true, gravK: 1, sent: [], doorList: [], clients: Object.values(r.boite), clock: { setTimeout: (f, ms) => r.timers.push([f, ms]) },
    broadcast(t, m) { this.sent.push([t, m]); }, shotFx(m) { this.sent.push(["shot", m]); }, umbrellaRay: () => null, umbrellaAt: () => null, notifyNews() {}, stepNpcs() {} }, o);
}
const sucre = (r, k) => r.sent.filter(([t, m]) => t === "sweet" && m.k === k).map(([, m]) => m), recu = (r, sid, k) => r.boite[sid].sent.filter(([t, m]) => t === "sweet" && m.k === k).map(([, m]) => m);
const arme = (r, sid, kind, n = 1, slot = 0) => { const p = r.state.players.get(sid); r.setSlot(p, slot, kind, 0, null, n, sid); p.sl = slot; return p; };
const ajoute = (r, sid, o) => { const p = player(o); r.state.players.set(sid, p); return p; };
const vise = (r, z = 1, y = 0, c) => { const p = r.state.players.get("a"); return { o: { x: p.x, y: p.y + 1.3, z: p.z }, d: { x: 0, y, z }, c }; };
const tire = (r, c) => { r.last.clear(); r.onFire(r.boite.a, vise(r, 1, 0, c)); };
const lance = (r, y = 0) => { r.last.clear(); r.onThrow(r.boite.a, vise(r, 1, y)); return [...r.projs.values()].at(-1); };
const vole = (r, n = 120) => { for (let i = 0; i < n && r.projs.size; i++) for (const pr of [...r.projs.values()]) if (r.projs.has(pr.id)) r.stepProj(pr, 1 / 30); };
const horloge = t => { const vrai = Date.now; let now = t ?? vrai(); Date.now = () => now; return { passe: ms => (now += ms), rends: () => { Date.now = vrai; } }; };

const nouveautes = Object.keys(S.W).filter(k => k.startsWith("s1_") && k !== "s1_dragees" && k !== "s1_bulles");
test("Vingt-sept nouveautés complètes : nom, description, apparition au sol, établi, Valse", () => {
  const n = f => nouveautes.filter(f).length;
  assert.equal(n(k => S.W[k].cat === "melee"), 4); assert.equal(n(k => S.W[k].cat === "throw"), 6); assert.equal(n(k => S.W[k].cat === "heal"), 7); assert.equal(n(k => S.W[k].mag), 9);
  for (const k of nouveautes) {
    const w = S.W[k]; assert.ok(w.name && w.desc && w.spawn > 0, k); assert.ok(D.SHOP.some(o => o.kind === k), "établi " + k); assert.ok(S.stats(k, 2), k);
    if (w.mag || w.arch === "melee") assert.ok(MX.dance.includes(k), "Valse " + k);
    if (w.arch === "melee") assert.ok(D.MELEE[k], "horde " + k);
  }
});

test("Pistolet à sirop : chaque goutte ralentit un peu plus, jusqu'à moitié", () => {
  const r = room(), b = ajoute(r, "b", { z: 5 }); arme(r, "a", "s1_sirop"); for (let i = 0; i < 4; i++) { b.hp = 100; tire(r); vole(r); }
  assert.ok(b.hp < 100); const L = recu(r, "b", "slow"); assert.ok(L.length >= 2); assert.equal(L.at(-1).v, 0.5); assert.ok(L[0].v > 0.7);
});

test("Double boba : la même cible prend de plus en plus cher, et la série retombe", () => {
  const r = room(), T = horloge(), b = ajoute(r, "b", { z: 5, hp: 999, mhp: 999 }); arme(r, "a", "s1_perles");
  try { const coup = () => { const h = b.hp; tire(r); return h - b.hp; }; const x1 = coup(); for (let i = 0; i < 9; i++) coup(); assert.ok(coup() >= x1 * 1.4); T.passe(1500); assert.equal(coup(), x1); assert.ok(recu(r, "a", "combo").some(m => m.n === 8)); } finally { T.rends(); }
});

test("Fusil Berlingot : une balle sur six éclate, sans blesser le tireur", () => {
  const r = room(); r.boxes.push({ min: [-3, 0, 1], max: [3, 3, 1.2], mat: "concrete" }); const p = arme(r, "a", "s1_berlingot"), mag = p.inv[0].a; for (let i = 0; i < 12; i++) tire(r);
  assert.equal(p.inv[0].a, mag - 12); assert.equal(sucre(r, "bonbon").length, 2); assert.equal(p.hp, 100);
});

test("Pompe à macarons : une part des dégâts revient en vie, jamais au-delà du maximum", () => {
  const r = room(), p = arme(r, "a", "s1_macaron"); p.hp = 50; ajoute(r, "b", { z: 3 }); tire(r); const n = recu(r, "a", "yum")[0]?.n; assert.ok(n > 0 && n <= 14); assert.equal(p.hp, 50 + n);
  p.hp = 100; tire(r); assert.equal(p.hp, 100);
});

test("Rotative à réglisse : elle démarre lentement puis tient sa cadence ; un client pressé n'y gagne rien", () => {
  const r = room(), T = horloge(), st = S.stats("s1_reglisse", 2), p = arme(r, "a", "s1_reglisse");
  try { const compte = ms => { const a = p.shots; for (let t = 0; t < ms; t += 10) { T.passe(10); r.onFire(r.boite.a, vise(r)); } return p.shots - a; }; const debut = compte(600), fond = (compte(1600), compte(600));
    assert.ok(debut <= 6, "début " + debut); assert.ok(fond >= 8 && fond <= 600 / st.cd * 1.1 + 1, "à fond " + fond); } finally { T.rends(); }
});

test("Fil de sucre : traverse trois cibles, marque les survivants, s'arrête au mur", () => {
  const r = room("2v2"), L = [2, 4, 6, 8].map((z, i) => ajoute(r, "e" + i, { z, team: 1, hp: 200 })); ajoute(r, "b", { x: 9, team: 0 }); arme(r, "a", "s1_filsucre"); tire(r);
  assert.deepEqual(L.map(p => p.hp < 200), [true, true, true, false]); assert.ok(L[0].hp < L[2].hp); assert.equal(recu(r, "a", "mark").length, 3); assert.equal(recu(r, "b", "mark").length, 3); assert.equal(recu(r, "c", "mark").length, 0);
  for (const p of L) p.hp = 200; r.boxes.push({ min: [-3, 0, 3], max: [3, 3, 3.2], mat: "concrete" }); tire(r); assert.deepEqual(L.map(p => p.hp < 200), [true, false, false, false]);
});

test("Lance-montgolfières : elle éclate et lâche cinq bonbons, qui éclatent à leur tour", () => {
  const r = room(), bursts = []; r.explodeAt = (...a) => bursts.push(a); ajoute(r, "b", { z: 6 }); arme(r, "a", "s1_montgolfiere"); tire(r); let max = 0;
  for (let i = 0; i < 150 && r.projs.size; i++) { for (const pr of [...r.projs.values()]) r.stepProj(pr, 1 / 30); max = Math.max(max, r.projs.size); }
  assert.equal(bursts.length, 1); assert.equal(bursts[0][6], "s1_montgolfiere"); assert.equal(max, 5); assert.equal(sucre(r, "bonbon").length, 5); assert.equal(r.projs.size, 0);
});

test("Arc arc-en-ciel : la force suit le temps de charge vérifié ici, la couleur saute sur deux voisins", () => {
  const r = room(), T = horloge(), b = ajoute(r, "b", { z: 6, hp: 200, mhp: 200 }), c = ajoute(r, "c", { x: 3, z: 6 }), d = ajoute(r, "d", { x: -4, z: 6 }), e = ajoute(r, "e", { x: -5, z: 6 }), p = arme(r, "a", "s1_arcenciel");
  try {
    r.charges.set("a", Date.now()); T.passe(900); tire(r, 1); vole(r); const fort = 200 - b.hp; assert.ok(fort >= 70, String(fort)); assert.ok(c.hp < 100 && d.hp < 100); assert.equal(e.hp, 100); assert.equal(sucre(r, "iris")[0].p.length, 9);
    b.hp = 200; p.inv[0].a = 1; tire(r, 1); vole(r); assert.ok(200 - b.hp < fort * 0.6, "flèche non bandée"); assert.equal(p.inv[0].a, 0);
  } finally { T.rends(); }
});

test("Fontaine à chocolat : la cible fige, le coup suivant casse la coque, puis elle est tranquille un moment", () => {
  const r = room(), T = horloge(), b = ajoute(r, "b", { z: 3, hp: 500, mhp: 500 }), p = arme(r, "a", "s1_chocolat");
  try {
    let n = 0; while (!b.stunned && n++ < 60) { T.passe(80); r.onFlame(r.boite.a, vise(r)); } assert.ok(b.stunned && n < 20, String(n)); assert.ok(!r.burns.size); assert.equal(sucre(r, "shell").length, 1);
    const h = b.hp; r.damage("a", "b", 20, "ar", null, false); assert.equal(h - b.hp, 30); assert.equal(b.stunned, false); assert.equal(sucre(r, "crack").length, 1); p.inv[0].a = 90;
    for (let i = 0; i < 30; i++) { T.passe(80); r.onFlame(r.boite.a, vise(r)); } assert.equal(b.stunned, false, "immunisé");
  } finally { T.rends(); }
});

test("Drone barbe à papa : il décolle, suit, tire sur l'ennemi (pas sur l'ami) et se range avec son maître", () => {
  const r = room("2v2"), T = horloge(), b = ajoute(r, "b", { z: 6, team: 1 }), ami = ajoute(r, "c", { z: 3, team: 0 }), p = arme(r, "a", "s1_drone");
  try {
    r.onDeploy(r.boite.a, { x: 0, z: 1, ry: 0 }); assert.equal(r.state.deploys.size, 1); assert.equal(p.inv[0].k, ""); for (let i = 0; i < 60; i++) { T.passe(33); r.sweetTick(Date.now(), 0.033); } assert.ok(b.hp < 100 && ami.hp === 100); assert.ok(sucre(r, "dzap").length >= 3);
    const [id] = r.state.deploys.keys(); assert.equal(r.deployRay([0, 1, -3], [0, 0.18, 0.98], 50, "a"), null); r.hitDeploy(id, 500, "b"); assert.equal(r.state.deploys.size, 0);
    arme(r, "a", "s1_drone"); r.last.clear(); r.onDeploy(r.boite.a, { x: 0, z: 1 }); p.dead = true; r.sweetTick(Date.now(), 0.033); assert.equal(r.state.deploys.size, 0);
  } finally { T.rends(); }
});

test("Sucre d'orge : il ramène la cible ; rouleau : farine dans les yeux", () => {
  const r = room(), b = ajoute(r, "b", { z: 2.4 }); arme(r, "a", "s1_sucredorge"); r.onMelee(r.boite.a); const h = r.sent.find(([t]) => t === "hit")[1]; assert.ok(h.impulse.z < -5); assert.ok(b.hp < 100);
  arme(r, "a", "s1_rouleau"); b.z = 1.5; r.last.clear(); r.onMelee(r.boite.a); assert.equal(sucre(r, "flour")[0].t, "b");
});

test("Sucette-massue : l'onde touche autour, plus fort en plein saut, sans blesser le frappeur ni son équipe", () => {
  const onde = anim => { const r = room("2v2"), b = ajoute(r, "b", { x: 1.6, z: 1, team: 1 }), ami = ajoute(r, "c", { x: -1.6, z: 1, team: 0 }), p = arme(r, "a", "s1_sucette"); p.anim = anim; r.onMelee(r.boite.a); r.timers.forEach(([f]) => f()); assert.equal(p.hp + ami.hp, 200); return 100 - b.hp; };
  assert.ok(onde("idle") > 0); assert.ok(onde("jump") > onde("idle"));
});

test("Hélice : elle touche tout autour et renvoie une grenade à son lanceur", () => {
  const r = room(), b = ajoute(r, "b", { z: 1.5 }), c = ajoute(r, "c", { z: -1.5 }); arme(r, "a", "s1_helice"); const g = r.spawnProj("grenade", [1.5, 1.1, 0], [-1, 0, 0], 12, "b", { st: S.stats("grenade") });
  r.onMelee(r.boite.a); assert.ok(b.hp < 100 && c.hp < 100); assert.equal(g.owner, "a"); assert.ok(g.vx > 0);
});

test("Meringue murale : un mur qui arrête les balles et finit par céder", () => {
  const r = room(), b = ajoute(r, "b", { z: 12 }); arme(r, "a", "s1_meringue"); lance(r); vole(r); assert.equal(r.state.deploys.size, 1); const [[id, m]] = r.state.deploys; assert.equal(m.kind, "meringue"); m.x = 0; m.z = 5; m.ry = 0;
  arme(r, "a", "ar"); tire(r); assert.equal(b.hp, 100); assert.ok(m.hp < 360); r.hitDeploy(id, 999, "a"); assert.equal(r.state.deploys.size, 0); tire(r); assert.ok(b.hp < 100);
});

test("Caramel et nuage rose : l'un colle les adversaires, l'autre fait courir son équipe ; tout s'efface à la manche suivante", () => {
  const r = room("2v2"), b = ajoute(r, "b", { z: 5, team: 1 }); arme(r, "a", "s1_caramel"); lance(r); vole(r); assert.equal(sucre(r, "goo").length, 1); const Q = r.zones[0]; b.x = Q.x; b.z = Q.z; const a = r.state.players.get("a"); a.x = Q.x; a.z = Q.z;
  r.stepZones(Date.now()); assert.equal(recu(r, "b", "slow").at(-1).v, 0.45); assert.equal(recu(r, "a", "slow").length, 0);
  arme(r, "a", "s1_nuee"); lance(r); vole(r); assert.equal(sucre(r, "nuee").length, 1); const N = r.zones[1]; a.x = b.x = N.x; a.z = b.z = N.z; r.stepZones(Date.now()); assert.ok(r.boite.a.sent.some(([t]) => t === "boost")); assert.ok(!r.boite.b.sent.some(([t]) => t === "boost"));
  r.boite.c.sent.length = 0; r.sweetSync(r.boite.c); assert.equal(recu(r, "c", "goo").length + recu(r, "c", "nuee").length, 2);
  r.clearField(); assert.equal(sucre(r, "wipe").length, 1); assert.ok(!r.zones);
});

test("Soda secoué : ascenseur sans dégâts pour soi, l'adversaire décolle et prend un petit coup", () => {
  const r = room(), p = arme(r, "a", "s1_soda"), b = ajoute(r, "b", { x: 1.5 }); const pr = lance(r); pr.x = 0.5; pr.y = 0.1; pr.z = 0; pr.vx = pr.vy = pr.vz = 0; vole(r);
  assert.ok(recu(r, "a", "launch")[0].up > 12); assert.equal(p.hp, 100); assert.ok(b.hp < 100 && b.hp > 75); assert.ok(r.sent.find(([t, m]) => t === "hit" && m.target === "b")[1].impulse.y > 10);
});

test("Pétards : neuf éclats, même s'ils passent entre des jambes", () => {
  const r = room(), T = horloge(); ajoute(r, "b", { z: 2 }); arme(r, "a", "s1_petards"); lance(r).vz = 3;
  try { for (let i = 0; i < 160 && r.projs.size; i++) { T.passe(33); for (const pr of [...r.projs.values()]) r.stepProj(pr, 0.033); } } finally { T.rends(); }
  assert.equal(sucre(r, "petard").length, 9); assert.equal(r.projs.size, 0); assert.ok(r.state.players.get("b").hp < 100);
});

test("Ballon-leurre : posé, percé, il éclate ; les canards et les zombies lui foncent dessus", () => {
  const r = room(); arme(r, "a", "s1_leurre"); lance(r); vole(r); const [[id, d]] = r.state.deploys; assert.equal(d.kind, "decoy"); const duck = r.spawnProj("duck", [d.x + 6, 1, d.z - 6], [0, 0, 1], 20, "b", { st: S.stats("ducks", 3) }); r.stepProj(duck, 1 / 30); assert.ok(duck.vx < 0);
  r.hitDeploy(id, 200, "b"); assert.equal(sucre(r, "pop").length, 1);
  const h = Object.assign(Object.create(Horde.prototype), { room: { broadcast() {}, state: { players: new Map() } }, S: { meats: new Map() }, zs: new Map(), lures: new Map(), lureSeq: 0, district: { sameFloor: () => true } });
  h.addLure(3, 0, 0, 100, "", "balloon", "a"); assert.equal(h.S.meats.size, 0); const Z = { T: {}, k: "walker", side: "in", x: 0, z: 0 }; h.pickTarget(Z, 0); assert.equal(Z.tg?.L?.kind, "balloon");
  h.lures.values().next().value.hp = 0; h.stepLures(0.03); assert.equal(h.lures.size, 0); assert.equal(h.balloon, 0);
});

test("Soins : bouclier, feu éteint, rechargement éclair, deuxième paille et porte-bonheur", () => {
  const boit = (r, k, p = r.state.players.get("a")) => r.sweetHeal("a", p, S.def(k).heal, r.boite.a);
  let r = room("2v2"), p = arme(r, "a", "ar"), ami = ajoute(r, "b", { x: 3, team: 0, hp: 40 }); assert.equal(S.healGain(S.def("s1_granite").heal, 100, 0).sh, 40);
  p.burning = true; r.burns.set("a", {}); boit(r, "s1_sorbet"); assert.ok(!r.burns.size && !p.burning && r.fireproof("a"));
  p.inv[0].a = 1; r.startReload("a"); const lent = r.reloads.get("a"); r.reloads.clear(); boit(r, "s1_acidule"); r.startReload("a"); const vite = r.reloads.get("a"); assert.ok(vite.end - vite.start < (lent.end - lent.start) * 0.75);
  boit(r, "s1_bubbletea"); assert.equal(ami.hp, 70); assert.equal(ami.sh, 20); assert.equal(sucre(r, "share")[0].b, "b");
  r = room(); p = arme(r, "a", "ar"); ajoute(r, "b", {}); boit(r, "s1_chance"); p.hp = 12; r.damage("b", "a", 90, "ar", null, false); assert.equal(p.hp, 30); assert.ok(!p.dead); assert.equal(sucre(r, "lucky").length, 1); r.damage("b", "a", 90, "ar", null, false); assert.ok(p.dead);
});

test("Lance-poulets : l'oiseau se pose, court, picore, et ne fait presque plus mal", () => {
  const r = room(), T = horloge(), b = ajoute(r, "b", { z: 4 }), p = arme(r, "a", "chicken"); try { tire(r); for (let i = 0; i < 250 && r.projs.size; i++) { T.passe(33); for (const pr of [...r.projs.values()]) r.stepProj(pr, 0.033); } } finally { T.rends(); }
  assert.equal(r.projs.size, 0); assert.ok(b.hp >= 55 && b.hp < 100, String(b.hp)); assert.equal(p.hp, 100); assert.ok(r.sent.some(([t, m]) => t === "projfx" && m.k === "cluck"));
});

test("Lance-canards : un rebond qui cancane, puis l'explosion ; bien moins fort qu'avant", () => {
  const r = room(), bursts = []; r.explodeAt = (...a) => bursts.push(a); r.boxes.push({ min: [-5, 0, 6], max: [5, 5, 6.3], mat: "concrete" }); arme(r, "a", "ducks"); tire(r); vole(r);
  const Q = r.sent.filter(([t, m]) => t === "projfx" && m.k === "quack").map(([, m]) => m); assert.equal(Q.length, 2); assert.ok(!Q[0].end && Q[1].end); assert.equal(bursts.length, 1);
  assert.ok(S.stats("ducks", 3).proj.explode.dmg < 50 && S.stats("chicken", 3).proj.explode.dmg < 12);
});
