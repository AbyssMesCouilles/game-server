// Armes au sol : rien ne part vers la carte graphique quand rien ne change, et rien de dessiné ne manque.
const test = require("node:test"), assert = require("node:assert/strict"), { charge, Carte, lot } = require("./outils-tables.cjs");
test("armes au sol : même liste que three.js, rien ne repart tant qu'elle est la même", async () => {
  const L = await charge("public/js/pickups.js"), T = L.THREE, f = new L.PickupField(new T.Scene()), cam = new T.PerspectiveCamera(70, 1.6, .1, 200), temoin = T.BatchedMesh.prototype.onBeforeRender; let carte = new Carte();
  for (let i = 0; i < 50; i++) f.add("o" + i, "ar", 0, Math.cos(i * 2.4) * (4 + i), 0, Math.sin(i * 2.4) * (4 + i));
  f.update(0); lot(T, f.bm, carte, cam); const n = carte.n; for (let i = 0; i < 10; i++) lot(T, f.bm, carte, cam); assert.equal(carte.n, n);
  for (let k = 0; k < 60; k++) {
    if (k === 20) f.remove("o3"); if (k === 30) f.add("neuf", "ar", 2, 1, 0, -6); if (k === 40) carte = new Carte();
    cam.rotation.y = k * .3; cam.updateMatrixWorld(); f.update(k / 60); const ids = lot(T, f.bm, carte, cam);
    temoin.call(f.bm, { coordinateSystem: T.WebGLCoordinateSystem }, null, cam, f.bm.geometry, f.bm.material); assert.deepEqual(ids, [...f.bm._indirectTexture.image.data.subarray(0, f.bm._multiDrawCount)]);
  }
  f.dispose();
});
