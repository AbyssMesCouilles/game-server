const test = require("node:test"), assert = require("node:assert");

test("Moto de Long Way Home : budget tenu, appuis du pilote sur les pièces, libérée au dernier pilote", async () => {
  const THREE = await import("three"), { acquireBike, bikeTriangles, RIDE } = await import("../public/js/motorbike.js");
  const a = acquireBike(), b = acquireBike(), geos = [];
  a.bike.traverse(o => { if (o.isMesh) geos.push(o.geometry); });
  assert.equal(geos.length, 5, "cinq dessins par moto");
  assert.ok(bikeTriangles() >= 8000 && bikeTriangles() <= 15000, `${bikeTriangles()} triangles`);
  for (const g of geos) for (const n of ["position", "normal"]) assert.ok(g.attributes[n].array.every(Number.isFinite), n);
  // un appui doit se trouver tout près d'une pièce (sinon le pilote tient du vide)
  a.bike.updateMatrixWorld(true);
  const near = p => { let d = 9; const q = new THREE.Vector3(); a.bike.traverse(o => { if (!o.isMesh) return; const at = o.geometry.attributes.position; for (let i = 0; i < at.count; i++) d = Math.min(d, q.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).distanceTo(p)); }); return d; };
  for (const turn of [0, 0.12]) for (const s of [-1, 1]) {
    a.turn(turn); a.bike.updateMatrixWorld(true);
    const grip = new THREE.Vector3(), axis = new THREE.Vector3(); a.grip(s, grip, axis);
    assert.ok(near(grip) < 0.03, "poignée"); assert.ok(Math.abs(axis.length() - 1) < 1e-6 && Math.sign(grip.x) === s);
    assert.ok(near(new THREE.Vector3(s * -RIDE.peg.x, RIDE.peg.y, RIDE.peg.z)) < 0.03, "repose-pied");
  }
  const top = new THREE.Raycaster(new THREE.Vector3(0, 1.4, RIDE.seat.z), new THREE.Vector3(0, -1, 0)).intersectObject(a.bike)[0];
  assert.ok(Math.abs(top.point.y - RIDE.seat.y) < 0.03, `selle à ${top.point.y}`);
  let freed = 0; for (const g of geos) g.addEventListener("dispose", () => freed++);
  a.release(); a.release(); assert.equal(freed, 0, "l'autre pilote roule encore"); b.release(); assert.equal(freed, 5); assert.equal(bikeTriangles(), 0);
});
