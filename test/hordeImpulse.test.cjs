const test=require("node:test");
const assert=require("node:assert/strict");
const ready=import("../public/js/hordeImpulse.js");
const actor={x:0,y:0,z:0};

test("Impulsions • portée 3D, sens de l'impact et réglage de secousse",async()=>{
  const {HordeImpulse}=await ready;
  function stomp(x,y=0,yaw=0,level=100,aim=false,scope=false){
    const effect=new HordeImpulse();
    effect.start("stomp",{x,y,z:0},actor,yaw,level,0);
    return effect.sample(level,aim,scope,36);
  }
  const peak=stomp(1);
  assert.ok(Math.abs(peak)>.01 && Math.abs(peak)<=.013);
  assert.equal(stomp(-1),-peak);
  assert.equal(stomp(1,0,Math.PI),-peak);
  assert.equal(stomp(1,0,0,50),peak*.5);
  assert.equal(stomp(1,0,0,0),0);
  assert.equal(stomp(1,15),0);
  assert.ok(Math.abs(stomp(9))<Math.abs(peak)*.5);
  assert.ok(Math.abs(stomp(1,0,0,100,true))<Math.abs(peak)*.3);
  assert.ok(Math.abs(stomp(1,0,0,100,true,true))<Math.abs(peak)*.1);
});

test("Impulsions • rafale de la horde, extinction nette, aucun effet mis en attente",async()=>{
  const {HordeImpulse}=await ready, effect=new HordeImpulse();
  const fire=(kind,t)=>effect.start(kind,{x:1,y:0,z:1},actor,0,100,t);
  assert.ok(fire("blast",0));
  assert.equal(effect.sample(100,false,false,0),0);
  assert.notEqual(effect.sample(100,false,false,38),0);
  assert.ok(!fire("fall",66));
  for(let t=100;t<=1800;t+=100){
    assert.ok(!fire("blast",t));
    if(t>=300)assert.equal(effect.sample(100,false,false,t),0);
  }
  assert.ok(!effect.active);
  assert.ok(fire("blast",2600));
  assert.equal(effect.sample(0,false,false,2630),0);
  assert.equal(effect.sample(100,false,false,2650),0);
});

test("Impulsions • chaque profil revient au repos et préserve le rayon central de la caméra",async()=>{
  const {HordeImpulse}=await ready;
  const {PerspectiveCamera,Vector3}=await import("three");
  const cam=new PerspectiveCamera(), aim=new Vector3(), dir=new Vector3();
  cam.rotation.set(.28,1.68,.05,"YXZ");
  cam.getWorldDirection(aim);
  for(const kind of ["stomp","fall","roar","scream","emerge","land","pounce","breach","blast","van","hook","order"]){
    const fx=new HordeImpulse();
    assert.ok(fx.start(kind,{x:1,y:.1,z:-1},actor,.8,100,0),kind);
    let maximum=0;
    for(let t=0;t<300;t+=5){
      const roll=fx.sample(100,false,false,t);
      maximum=Math.max(maximum,Math.abs(roll));
      cam.rotation.set(.28,1.68,.05+roll,"YXZ");
      assert.ok(cam.getWorldDirection(dir).distanceTo(aim)<1e-12,kind);
    }
    assert.ok(maximum>.001 && maximum<.014,kind);
    assert.equal(fx.active,false,kind);
  }
});
