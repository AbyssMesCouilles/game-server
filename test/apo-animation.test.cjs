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

test("Apocalypse • palette de la ville identique à celle du squelette Three.js",async()=>{
  const T=await import("three");
  const {ZombieModel,poseHuman,ST,LB}=await animation;
  for(const {id} of types){
    const m=new ZombieModel(id),s=m.skeleton;
    const reference=new T.Skeleton(s.bones,s.boneInverses);
    s.computeBoneTexture();
    const n=reference.boneMatrices.length;
    const check=()=>{
      const version=s.boneTexture.version;
      s.update();
      assert.equal(s.boneTexture.version,version,"pose inchangée");
      s.rig.updateMatrixWorld(true);
      reference.update();
      assert.deepEqual(s.boneMatrices.subarray(0,n),reference.boneMatrices,id);
    };
    for(const st of Object.values(ST)){
      frame(poseHuman,m,st,.42);check();
    }
    m.setLost(LB.al|LB.lr);m.hideHead();
    frame(poseHuman,m,ST.WALK,.54);check();
    m.hideUpper();
    frame(poseHuman,m,ST.KNOCK,.88);check();
    reference.dispose();m.dispose();
  }
});

test("Apocalypse • lot des regards, couleurs et positions exactes, retour au rendu par famille",async()=>{
  const T=await import("three");
  const {HordeBatch}=await import("../public/js/hordeBatch.js");
  const {ZombieModel,poseHuman,ST}=await animation;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(), preview=new ZombieModel("walker");
  const game={scene,camera,world:{map:{id:"apocalypse"}},renderer:{isWebGLRenderer:true,
    capabilities:{isWebGL2:true,vertexTextures:true,maxAttributes:16}}};
  const zs=new Map();
  for(const {id} of types){
    const m=new ZombieModel(id);
    m.root.position.set(0,0,-16);
    frame(poseHuman,m,ST.RUN,.17);
    zs.set(id,{m});
  }
  const batch=new HordeBatch(game,preview);
  batch.update(zs,camera.position);
  const group=batch.city;
  assert.equal(group.rows.size,14);
  assert.equal(group.eyes.geometry.instanceCount,14);
  assert.equal(group.texture.image.data.byteLength,24832);
  const shader={vertexShader:T.ShaderLib.basic.vertexShader,uniforms:{}};
  group.eyes.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.zEyeRows.value,group.texture);
  assert.match(shader.vertexShader,/texelFetch\(zEyeRows/);
  assert.match(shader.vertexShader,/zBone \* vec4/);
  const {data,width}=group.texture.image;
  for(const [i,m] of group.list.entries()){
    const geo=m.kit.eyes, row=group.eyes.geometry.attributes.zRow.getX(i);
    assert.equal(row,group.rows.get(m.kit));
    assert.deepEqual(geo.index.array,group.eyes.geometry.index.array);
    const end=(row+1)*width-1;
    const {position,color}=geo.attributes;
    for(let j=0;j<position.array.length;j++){
      assert.equal(position.array[j],data[4*(row*width+Math.floor(j/3))+j%3]);
      assert.equal(color.array[j],data[end*4+j%3]);
    }
    assert.equal(m.eyes.visible,false);
  }
  assert.ok(zs.get("colossus").m.eyes.visible && zs.get("suicide").m.eyes.visible);
  camera.position.z=-14;
  batch.update(zs,camera.position);
  assert.ok([...zs.values()].every(({m})=>m.eyes.visible));
  batch.dispose();
  assert.equal(scene.children.length,0);
  game.renderer.capabilities.vertexTextures=false;
  const fallback=new HordeBatch(game,preview);
  camera.position.z=0;
  fallback.update(zs,camera.position);
  assert.ok(!fallback.city);
  assert.ok([...zs.values()].every(({m})=>m.eyes.visible));
  fallback.dispose();preview.dispose();
  for(const {m} of zs.values())m.dispose();
});
