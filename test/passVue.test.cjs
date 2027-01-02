const test = require("node:test"), assert = require("node:assert/strict");
const PASS = require("../shared/pass"), V = require("../shared/passVue");
PASS.follow(1);

test("chaque récompense se retrouve par un filtre précis", () => {
  const precis = V.FILTRES.filter(f => !["tout", "gros"].includes(f.id));
  for (const s of PASS.SEASONS) for (const r of s.rewards) if (r.type !== "coins") assert.equal(precis.filter(f => f.test(r)).length, 1, `${r.lvl} ${r.type}`);
  assert.equal(V.filtrer("tout").length, PASS.REWARDS.length);
  assert.ok(V.filtrer("skins").every(r => r.type === "skin"));
  assert.ok(V.filtres().every(f => f.n > 0));
});
test("niveau, prochaine récompense et XP manquante concordent avec le serveur", () => {
  for (const xp of [0, 1, 899, 900, 40000, 71000, 200000, 9e6]) {
    const p = PASS.levelOf(xp), n = V.prochaine(p.lvl);
    if (p.lvl < PASS.MAX) assert.equal(V.manque(p.lvl + 1, xp), p.need - p.into); else assert.equal(n, null);
    if (n) assert.ok(V.manque(n.lvl, xp) > 0 && n.lvl > p.lvl);
  }
  assert.equal(V.prochaine(100).lvl, 101); assert.equal(V.prochaine(100, PASS.lots("base")), null); assert.equal(V.prochaine(40, PASS.lots("bonus")).lvl, 101);
  assert.equal(V.prochainGros(0).lvl, 10);
});
test("états et nouveautés", () => {
  const r = l => PASS.REWARDS.find(x => x.lvl === l);
  assert.deepEqual([19, 22, 24, 25].map(l => V.etat(r(l), 23, 20)), ["acquis", "neuf", "suivant", "verrou"]);
  assert.deepEqual(V.nouvelles(23, 20).map(x => x.lvl), [21, 22, 23]);
  assert.equal(V.nouvelles(23, 23).length, 0);
});
test("groupes de dix et bonus", () => {
  assert.deepEqual(V.chapitre(30), { de: 21, a: 30, bonus: false });
  assert.deepEqual(V.chapitre(31), { de: 31, a: 40, bonus: false });
  assert.deepEqual(V.chapitre(120), { de: 111, a: 120, bonus: true }); assert.deepEqual(V.chapitre(200), { de: 191, a: 200, bonus: true }); assert.deepEqual(V.chapitre(40, 30, 50), { de: 31, a: 50, bonus: true });
});
test("temps restant", () => {
  assert.equal(V.reste(0), "terminée"); assert.equal(V.reste(30000), "1 min");
  assert.equal(V.reste(5 * 3600000 + 600000), "5 h 10 min"); assert.equal(V.reste(12 * 86400000 + 4 * 3600000), "12 j 4 h");
});
test("quêtes proposées : jamais une quête finie, variées, avec leur XP", () => {
  const me = { quests: ["a"], weekly: { quests: [{ id: "w", name: "W", n: 10, have: 9, xp: 800 }, { id: "wf", name: "F", n: 1, have: 1, xp: 800, done: true }] },
    daily: { quests: [{ id: "d", name: "D", n: 4, have: 0, xp: 200 }] }, contracts: [{ id: "c1", name: "C", n: 5, have: 4 }, { id: "c2", name: "C2", n: 5, have: 4 }],
    prog: { quests: ["a", "b", "c", "e"].map(id => ({ id, name: id, tier: "epic", stat: "kills", n: 100 })) } };
  const q = V.quetes(me, () => 50, 9), ids = q.map(x => x.id);
  assert.equal(ids[0], "w"); assert.ok(!ids.includes("a") && !ids.includes("wf"));
  assert.equal(q.filter(x => x.genre === "contract").length, 1); assert.equal(q.filter(x => x.genre === "quest").length, 2);
  assert.ok(q.every(x => x.xp > 0 && x.pct >= 0 && x.pct <= 1)); assert.deepEqual(V.quetes(null), []);
});
