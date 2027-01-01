// Papiers, feuilles et canettes : seule la partie changée part vers la carte graphique, et rien de dessiné ne manque.
const test = require("node:test"), assert = require("node:assert/strict"), { charge, Carte } = require("./outils-tables.cjs");
test("papiers : seule la partie changée part, aucune n'est perdue, même si des images sont sautées", async () => {
  const L = await charge("public/js/flying.js"), T = L.THREE;
  const scene = new T.Scene(), vole = L.buildFlying(scene, { colliders: [] }, { id: "essai", half: 50, theme: {} }), moi = new T.Vector3(), carte = new Carte();
  const vu = () => { for (const m of scene.children) assert.deepEqual(carte.buf(m.instanceMatrix), m.instanceMatrix.array); };
  for (let i = 0; i < 400; i++) { if (i === 50) vole.blast(moi); vole.update(.02, moi, []); if (i % 3) vu(); }
  vole.update(0, moi, []); vu(); const n = carte.n; vole.update(0, moi, []); vu(); assert.equal(carte.n, n); vole.dispose();
});
