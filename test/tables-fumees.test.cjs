// Fumées, flammes et lueurs : chaque tampon ne part que s'il a changé, et rien de dessiné ne manque.
const test = require("node:test"), assert = require("node:assert/strict"), { charge, Carte } = require("./outils-tables.cjs");
test("fumées : un tampon ne part que s'il a changé, du premier au dernier sprite modifié, aucun envoi n'est perdu", async () => {
  const L = await charge("public/js/spriteBatch.js"), T = L.THREE, scene = new T.Scene(), carte = new Carte();
  const b = new L.SpriteBatch(scene, new T.Texture(), { cap: 4 }), s = Array.from({ length: 9 }, (_, i) => { const q = b.add(0xff8800, .5); q.position.x = i; return q; });
  const pareil = () => { const k = b.geo.instanceCount; for (const [a, t] of [[b.pos, 3], [b.sr, 3], [b.col, 4]]) assert.deepEqual(carte.buf(a).slice(0, k * t), a.array.slice(0, k * t)); };
  b.sync(); pareil(); const avant = carte.n; b.sync(); pareil(); assert.equal(carte.n, avant);
  s[6].position.y = 2; b.sync(); s[1].position.y = 3; b.sync(); pareil(); assert.equal(carte.n, avant + 1); assert.equal(carte.buf(b.pos)[6 * 3 + 1], 2);
  s[0].removeFromParent(); b.sync(); pareil(); b.dispose();
});
