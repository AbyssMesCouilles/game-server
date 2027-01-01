// Comparaison au bit près des tables de la carte graphique.
const test = require("node:test"), assert = require("node:assert/strict");
test("rangeMatrice : écrit les seize nombres et voit un seul bit changé, zéro négatif compris", async () => {
  const { enBits, rangeMatrice } = await require("./outils-tables.cjs").charge("public/js/spriteBatch.js");
  const t = new Float32Array(32), b = enBits(t), e = Array.from({ length: 16 }, (_, i) => i + .1);
  assert.equal(rangeMatrice(t, b, 16, e), true); assert.deepEqual([...t.subarray(16)], e.map(Math.fround)); assert.equal(t[15], 0);
  assert.equal(rangeMatrice(t, b, 16, e), false); e[15] += 1e-12; assert.equal(rangeMatrice(t, b, 16, e), false);
  e[15] += 1e-5; assert.equal(rangeMatrice(t, b, 16, e), true); e[0] = 0; rangeMatrice(t, b, 16, e); e[0] = -0; assert.equal(rangeMatrice(t, b, 16, e), true); assert.ok(Object.is(t[16], -0));
});
