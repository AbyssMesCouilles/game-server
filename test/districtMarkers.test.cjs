const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../shared/apocalypse");
const markers = import("../public/js/districtMarkers.js");

test("Apocalypse · la fiche précède l'interaction, reste stable à la limite et disparaît après fouille",async()=>{
  const {closestSite}=await markers;
  const hp=[];
  for (const [i,s] of A.sites.entries()) {
    const p={...s,z:s.z+4};
    assert.equal(closestSite(p,hp),-1);
    assert.equal(closestSite(p,hp,true),i);
    p.z=s.z+5;
    assert.equal(closestSite(p,hp,true),-1);
    assert.equal(closestSite(p,hp,true,i),i);
    p.z=s.z+2;
    assert.equal(closestSite(p,hp),i);
    hp[i]=1;
    assert.equal(closestSite(p,hp,true,i),i<3?i:-1);
  }
  // L'indicateur de la crypte ne traverse pas la chaussée.
  assert.equal(closestSite({...A.sites[11],y:0},[],true),-1);
});

test("Apocalypse · suivi subpixel et sélection des repères pendant un panoramique",async()=>{
  const {DistrictMarkers}=await markers, T=await import("three");
  const b=new DistrictMarkers(),cam=new T.PerspectiveCamera(75,16/9,.1,190);
  cam.position.set(.3,2,0);
  const p=new T.Vector3();
  let seen=0;
  for (let frame=0;frame<720;frame++){
    cam.rotation.set(-.06,Math.PI*frame/360,.006,"YXZ");
    cam.updateMatrixWorld();
    const prep=frame<630;
    const pins=b.project(cam,p,[],prep,false,-1,2560,1440);
    assert.ok(pins.length<=(prep?3:1));
    for (const [i,pin] of pins.entries()){
      const s=A.sites[pin.id];
      assert.ok(s.y>=0);
      const v=new T.Vector3(s.x,s.y+(pin.id>=3?1.75:2.1),s.z).project(cam);
      assert.ok(v.z>=-1 && v.z<=1);
      assert.ok(Math.abs(pin.x-(1+v.x)*1280)<1e-6);
      assert.ok(Math.abs(pin.y-(1-v.y)*720)<1e-6);
      for(let j=0;j<i;j++)assert.ok(Math.hypot(pin.x-pins[j].x,pin.y-pins[j].y)>pin.size);
      seen++;
    }
  }
  assert.ok(seen>1000);
  const hp=A.sites.map(()=>1);
  cam.position.set(0,-3,0);
  p.y=-4.5;
  assert.equal(b.project(cam,p,hp,true,false,-1,1920,1080).length,0);
  cam.lookAt(-7,-3,-6);
  const result=b.project(cam,p,[],true,false,-1,1920,1080);
  assert.deepEqual(result.map(p=>p.id),[11]);
});
