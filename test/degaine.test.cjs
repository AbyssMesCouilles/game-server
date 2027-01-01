const test = require("node:test"), assert = require("node:assert/strict"), path = require("node:path"), { pathToFileURL } = require("node:url"), S = require("../shared/stats.js");
const charge = () => import(pathToFileURL(path.join(__dirname, "../public/js/degaine.js")));
test("Chaque arme a un son de dégaine, court, et différent selon la famille", async () => {
  const { joueDegaine, joueLacher, famille, voix } = await charge(), familles = new Set();
  for (const arme of ["fists", ...Object.keys(S.DATA.weapons)]) for (const h of [0, 0.4, 0.99]) {
    const sons = [], a = { noise: o => sons.push(o), tone: o => sons.push(o) }; joueDegaine(a, arme, {}, () => h); joueLacher(a, arme, {}, () => h); familles.add(famille(arme));
    assert.ok(sons.length, arme);
    for (const o of sons) { assert.ok(o.f0 > 20 && o.f0 < 12000 && o.vol > 0 && o.vol <= 0.3, arme + " " + JSON.stringify(o)); assert.ok((o.delay || 0) < 0.2, arme + " : commence avant le premier tir possible"); }
    assert.ok(voix(arme, () => h) > 0.7 && voix(arme, () => h) < 1.5);
  }
  assert.ok(familles.size >= 12);
});
test("Les armes qui partagent un tir n'ont pas la même voix", async () => {
  const { voix } = await charge(), par = {}; for (const k in S.DATA.weapons) { const D = S.def(k); if (D.arch === "hitscan" && !k.startsWith("s1_")) (par[D.snd] ??= []).push(voix(k, () => 0.5)); }
  for (const snd in par) assert.equal(new Set(par[snd].map(x => x.toFixed(2))).size, par[snd].length, snd);
});
