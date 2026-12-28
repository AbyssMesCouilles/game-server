const {test}=require("node:test");
const assert=require("node:assert/strict");
const map=require("../public/data/maps/apocalypse.json");

test("Apocalypse • seuls les triangles hors champ sont coupés, y compris après relecture du cache", async()=>{
  const T=await import("three");
  const {bakeDistrict,trimDistrict}=await import("../public/js/ashfall.js");
  const box=new T.BoxGeometry(),attr=box.toNonIndexed().attributes;
  const faces=box.groups.map(({start,count})=>({
    p:attr.position.array.subarray(start*3,(start+count)*3),
    n:attr.normal.array.subarray(start*3,(start+count)*3),
    u:attr.uv.array.subarray(start*2,(start+count)*2),
    ax:[[0,1],[1,1]]
  }));
  const mat=new T.MeshLambertMaterial(),look={base:mat,tint:new T.Color()},batches=[];
  bakeDistrict(map.decor,faces,()=>look,g=>batches.push(g));
  assert.equal(batches.length,2);
  const camera=new T.PerspectiveCamera(70,16/9,.06,350),clip=new T.Matrix4(),frustum=new T.Frustum();
  for(const geometry of batches){
    const obj=new T.Mesh(geometry,mat),ix=geometry.index.array,pos=geometry.attributes.position;
    const old=ix.slice(),cells=trimDistrict(obj),copy=new T.Mesh(geometry.clone(),mat);
    trimDistrict(copy,structuredClone(cells));
    // Chaque face est formée des triplets (i,i+1,i+2) et (i+1,i+3,i+2).
    // Vérifier que la permutation conserve même les triangles au dos des immeubles.
    const seen=new Uint8Array(old.length/3);
    for(let i=0;i<ix.length;i+=3){
      const t=(ix[i]>>2)*2+(ix[i]&1);
      if(seen[t]++ || ix[i]!==old[t*3] || ix[i+1]!==old[t*3+1] || ix[i+2]!==old[t*3+2])assert.fail("Triangle modifié ou répété");
    }
    let omitted=0;
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(const [x,y,z] of [[2,2,5],[26,19,-23],[-7,-2,6]])for(let k=0;k<8;k++){
      camera.position.set(x,y,z);
      camera.rotation.set(y>10?-.57:.02,k*Math.PI/4,0,"YXZ");
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      obj.onBeforeRender(null,null,camera);
      copy.onBeforeRender(null,null,camera);
      assert.deepEqual(geometry.drawRange,copy.geometry.drawRange);
      const {start,count}=geometry.drawRange;
      assert.ok(start>=0&&count>=0&&start+count<=ix.length&&!(start%3||count%3));
      for(let i=0;i<ix.length;i+=3){
        if(i>=start&&i<start+count)continue;
        omitted++;
        a.fromBufferAttribute(pos,ix[i]);b.fromBufferAttribute(pos,ix[i+1]);c.fromBufferAttribute(pos,ix[i+2]);
        if(!frustum.planes.some(p=>p.distanceToPoint(a)<0&&p.distanceToPoint(b)<0&&p.distanceToPoint(c)<0))assert.fail("Triangle omis dans le champ");
      }
      obj.onAfterRender();copy.onAfterRender();
      assert.deepEqual(geometry.drawRange,{start:0,count:Infinity});
    }
    assert.ok(omitted>0);
    copy.geometry.dispose();geometry.dispose();
  }
  box.dispose();mat.dispose();
});
