// Le hasard reproductible fixe l'ordre des quêtes et les dessins : ces suites ne doivent jamais changer.
const test = require("node:test"), assert = require("node:assert/strict");
const { graine } = require("../shared/hasard");
const ATTENDU = {"11":[2197249643,2276102492,2611849345],"101":[582603121,3284799363,2321895009]};
test("une graine donne toujours la même suite", () => {
  const suite = seed => { const r = graine(seed); return [r(), r(), r()].map(x => Math.round(x * 4294967296)); };
  assert.deepEqual(suite(101), ATTENDU[101]); assert.deepEqual(suite(11), ATTENDU[11]);
});
