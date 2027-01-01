const test = require("node:test"), assert = require("node:assert/strict");

async function outils() { return { T: await import("three"), ...await import("../public/js/plain.js"), ...await import("../public/js/breeze.js") }; }
const fige = o => { o.matrixAutoUpdate = false; return o; };

test("Ultra performance : les feuillages sont réunis en un seul objet qui balance toujours au vent", async () => {
  const { T, plainWorld, foliageWind } = await outils(), scene = new T.Scene(), vert = c => { const m = new T.MeshLambertMaterial({ color: c }); foliageWind(m); return m; };
  const arbres = [0x3f6b2a, 0x2c4f22].map((c, i) => fige(new T.Mesh(new T.BoxGeometry(1, 1, 1).translate(i * 3, 2, 0), vert(c)))), mur = fige(new T.Mesh(new T.BoxGeometry(), new T.MeshLambertMaterial({ color: 0xff0000 }))); scene.add(...arbres, mur);
  const P = plainWorld(scene, () => [...arbres, mur], new Set()), unis = () => scene.children.filter(o => o.name === "décor uni");
  P.set(true, true); assert.equal(arbres[0].visible, true, "couleurs unies sans Ultra : rien ne change"); assert.equal(unis().length, 1); P.set(false);
  P.set(true, false); assert.equal(unis().length, 2); assert.ok(arbres.every(o => !o.visible) && !mur.visible);
  const u = unis().find(o => o.material.breezeFields); assert.equal(u.geometry.attributes.position.count, 48); assert.equal(u.material.breezeFields.briseT, arbres[0].material.breezeFields.briseT, "la même horloge du vent");
  assert.equal(u.material.customProgramCacheKey(), arbres[0].material.customProgramCacheKey(), "le même shader");
  for (const [i, c] of [[0, 0x3f6b2a], [30, 0x2c4f22]]) { const t = new T.Color(c), C = u.geometry.attributes.color; for (const [k, v] of [["getX", t.r], ["getY", t.g], ["getZ", t.b]]) assert.ok(Math.abs(C[k](i) - v) < 1 / 65535); }
  P.set(false); assert.equal(unis().length, 0); assert.ok(arbres.every(o => o.visible) && mur.visible);
});
