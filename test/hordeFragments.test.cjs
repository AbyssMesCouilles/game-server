const test = require("node:test");
const assert = require("node:assert/strict");

test("Décharge · mêmes éclats physiques après réactivation des effets, puis recyclage et fin de partie",async t=>{
  const T=await import("three");
  const {Gore}=await import("../public/js/zombies.js");
  const gradient={addColorStop(){}};
  const doc=global.document;
  global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>gradient,fillRect(){}})})};
  t.after(()=>{if(doc)global.document=doc;else delete global.document});
  const scene=new T.Scene(),fx={bare:true,drops:{emit(){}},sprite:()=>new T.Object3D(),add(){}};
  const gore=new Gore(scene,fx),p=new T.Vector3(4,2,-1);
  gore.burst(p,null,10);assert.equal(gore.gibs.length,0);
  fx.bare=false;
  gore.burst(p,null,70);
  const pool=new Set(gore.gibs);
  const check=()=>{
    const batches=gore.fragments;
    assert.equal(scene.children.length,3);
    assert.equal(batches.reduce((n,b)=>n+b.count,0),70);
    for (const g of gore.gibs){
      assert.ok(pool.has(g));
      assert.ok(g.batch.castShadow);
      const a=g.batch.instanceMatrix.array;
      for(let k=0;k<16;k++)assert.equal(a[g.slot*16+k],Math.fround(g.m.matrix.elements[k]));
    }
  };
  for(let i=0;i<155;i++)gore.update(1/60);
  check();
  gore.burst(p,null,23);gore.update(.01);
  check();
  gore.update(8);assert.equal(gore.gibs.length,0);
  assert.ok(gore.fragments.every(m=>!m.visible));
  gore.clear();assert.equal(scene.children.length,0);
});
