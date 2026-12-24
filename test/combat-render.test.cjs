const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("Éclairs : deux lots réutilisés, même scintillement et géométrie finie", async () => {
  const T = await import("three");
  const { storm } = await import("../public/js/storm.js");
  const scene = new T.Scene(), bolts = storm(scene, 0xff9a6a);
  const [core, halo] = scene.children;
  const buffers = scene.children.map(m => m.geometry);
  bolts.update(.01); bolts.update(.01);
  assert.equal(core.visible, false);
  const at = new T.Vector3(31,0,-44);
  for (let i=0; i<8; i++) {
    bolts.strike(at);
    bolts.update(.03);
    assert.equal(scene.children.length, 2);
    assert.equal(core.material.opacity, 1);
    assert.equal(halo.material.opacity, .22);
    for (const [j,m] of scene.children.entries()) {
      assert.equal(m.geometry, buffers[j]);
      assert.ok(m.position.equals(at));
      const g=m.geometry, n=g.drawRange.count/(64*4*6);
      assert.ok([2,3,4].includes(n));
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      assert.ok(g.attributes.normal.array.every(Number.isFinite));
    }
    bolts.update(.06); assert.equal(core.visible,false);
    bolts.update(.05); assert.equal(core.visible,true);
    bolts.update(.21); assert.equal(halo.visible,false);
    for (let k=0;k<6;k++) bolts.update(.016);
  }
});

test("Matrices des os : mêmes valeurs GPU que le produit complet, y compris hors transformations affines", async () => {
  const { patch } = require("../tools/three-patches.js");
  const src = fs.readFileSync(path.join(path.dirname(require.resolve("three")), "three.module.js"),"utf8");
  const T = await import("data:text/javascript;base64,"+Buffer.from(patch(src)).toString("base64"));
  const bones=[], inverses=[];
  for (let i=0; i<64; i++) {
    const b = new T.Bone();
    b.rotation.set(i*.03,i*.1,-i*.02);
    b.scale.set(1,.9+i*.001,i%2 ? -1 : 1);
    b.position.set(i*.5,-i,5); b.updateMatrixWorld();
    bones.push(b);
    const inv = new T.Matrix4().makeRotationY(i*.21).setPosition(1,2,-.7);
    if (i%5===0) inv.elements[3] = .25;
    inverses.push(inv);
  }
  const skeleton = new T.Skeleton(bones,inverses);
  skeleton.update();
  const expected = new Float32Array(16*bones.length);
  bones.forEach((b,i) => new T.Matrix4().multiplyMatrices(b.matrixWorld,inverses[i]).toArray(expected,16*i));
  assert.deepEqual(skeleton.boneMatrices,expected);
});

test("Décharge : le corps et les yeux suivent la racine sans réinverser le squelette détaché", async () => {
  const T = await import("three");
  const { ZombieModel } = await import("../public/js/zombies.js");
  const zombie = new ZombieModel("walker");
  const scene = new T.Scene();
  scene.add(zombie.root);
  scene.position.set(2,0,4);
  for (const visible of [true,false,true]) {
    zombie.root.position.x += 3;
    zombie.root.rotation.y += .45;
    zombie.root.scale.setScalar(1.2);
    zombie.root.visible = visible;
    scene.updateMatrixWorld();
    if (!visible) continue;
    for (const part of [zombie.mesh,zombie.eyes]) {
      assert.equal(part.bindMode,T.DetachedBindMode);
      assert.ok(part.matrixWorld.equals(zombie.root.matrixWorld));
      assert.ok(part.bindMatrixInverse.equals(part.bindMatrix.clone().invert()));
    }
  }
  zombie.dispose();
});
