const { test } = require("node:test");
const assert = require("node:assert/strict");
const { types } = require("../shared/apocalypse.js");

const animation = import("../public/js/zombies.js");

function frame(pose, m, st, age, dt = 1/60, snap = false) {
  pose(m, {
    st, stateTime: age, t: age + .58, k: Math.min(1, age), phase: age * 6,
    speed: 3.7, seed: .27, atkT: -1, atkDur: .75, flinch: 0, snap
  }, dt);
  m.skeleton.update();
}

test("Apocalypse • préchauffage et matrices des seize rôles, y compris après mutilation", async () => {
  const { ZombieModel, prewarmKits, ST, poseHuman, LB } = await animation;
  const kits = prewarmKits(false, true);
  assert.equal(kits.length, types.length);
  let batchable = 0;
  for (const { id } of types) {
    const m = new ZombieModel(id);
    assert.ok(kits.includes(m.kit), id);
    const {geo, eyes, gibs} = m.kit;
    for (const g of [geo, eyes, ...Object.values(gibs).map(part => part.geo)]) {
      assert.ok(Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius > 0, id);
    }
    const skin = eyes.attributes.skinIndex;
    if (skin.array.every((v,i) => i%4 || v === skin.getX(0))) batchable++;
    for (const st of [ST.IDLE, ST.WALK, ST.RUN, ST.ROAR, ST.THROW, ST.STUN, ST.KNOCK, ST.POUNCE, ST.LAND]) {
      frame(poseHuman,m,st,.23);
      assert.ok(m.skeleton.boneMatrices.every(Number.isFinite), id + " état " + st);
    }
    m.setLost(LB.al | LB.lr);
    frame(poseHuman,m,ST.PERCH,2);
    assert.ok(m.skeleton.boneMatrices.every(Number.isFinite), id);
    m.dispose();
  }
  // Le chronomètre du Suicideur et les guetteurs du Colosse ont des lueurs
  // sur d'autres os. Les autres personnages doivent rester groupables.
  assert.ok(batchable >= types.length - 2);
});

test("Apocalypse • deux prises puis regard plongeant, griffe libre, bond et amorti", async () => {
  const { ZombieModel, ST, poseHuman } = await animation;
  const { Vector3 } = await import("three");
  for (const id of ["mime","thief","saboteur","twin","clever","faker","suicide"]) {
    const m = new ZombieModel(id), b = m.bones;
    const poleDistance = bone => {
      const p = new Vector3().setFromMatrixPosition(bone.matrixWorld);
      return Math.hypot(p.x,p.z+.29);
    };
    m.root.position.y = 2.4;
    frame(poseHuman,m,ST.PERCH,.63,1/30,true);
    for (const bone of [b.handL,b.handR,b.footL,b.footR]) {
      assert.ok(poleDistance(bone) < .26, id + " " + bone.name);
    }
    m.root.position.y = 5.8;
    for (let j=0;j<24;j++) frame(poseHuman,m,ST.PERCH,1.4+j/30,1/30);
    const look = b.head.getWorldDirection(new Vector3());
    assert.ok(look.z > .63 && look.y < -.4 && Math.abs(look.x) < .23, id);
    assert.ok(poleDistance(b.handL) < .21 && poleDistance(b.handR) > .58, id);
    frame(poseHuman,m,ST.POUNCE,.36,1/30,true);
    assert.ok(poleDistance(b.handL) > .51, id);
    const airborne = b.hips.position.y;
    m.root.position.y = 0;
    frame(poseHuman,m,ST.LAND,.1,1/30,true);
    assert.ok(b.hips.position.y < airborne*.63, id);
    m.dispose();
  }
});
