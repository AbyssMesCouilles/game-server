// Vague 3 : les objets préparés d'avance (public/js/warmup.js) existent vraiment. Un nom changé dans un lot arrêterait la préparation.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const lis = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), W = lis("public/js/warmup.js");
const noms = re => { const m = W.match(re); assert(m, "liste introuvable : " + re); return [...m[1].matchAll(/"(\w+)"/g)].map(x => x[1]); };
const vague = nom => ["A", "B", "C"].map(l => `public/js/vague3/${nom}${l}.js`).filter(f => fs.existsSync(path.join(__dirname, "..", f))).map(lis).join("\n");

test("les emotes jouées d'avance ont une pose et des accessoires", () => {
  const E = vague("emotes"), L = noms(/const REPETITIONS = \[([^\]]+)\]/); assert(L.length > 0);
  for (const id of L) assert((E.match(new RegExp(`^  ${id}\\(`, "gm")) || []).length >= 2, id);
});
test("les images peintes d'avance existent", () => {
  const M = vague("motifs"), D = lis("public/js/vague3/effets.js");
  for (const id of noms(/for \(const id of \[([^\]]+)\]\) lourdes\.push\(coatMaterial/)) { assert(M.includes(`\n  ${id}(g`), id); assert(M.includes(`  ${id}: ["atelier"`), id); }
  for (const id of noms(/for \(const id of \[([^\]]+)\]\) lourdes\.push\(sugarTexture/)) assert(D.includes(`\n  ${id}(g`), id);
});
test("Ultra performance : la première partie n'attend que les shaders, le reste se fait au salon ou au retour", () => {
  const M = lis("public/js/main.js");
  assert.match(W, /const fin = globalThis\.PLAIN3D \? coeur : steps\.length; while \(next < fin\)/);
  assert.match(W, /if \(arret \|\| next >= steps\.length\) return;/, "la préparation du salon s'arrête quand une partie s'ouvre");
  assert(M.indexOf("prepareAhead();") > M.indexOf('show("splashBtn")'), "après le lancement, pour ne pas le retarder");
  assert.match(M.slice(M.indexOf("async function prepareReturn")), /prepareRest\(\)/);
});
