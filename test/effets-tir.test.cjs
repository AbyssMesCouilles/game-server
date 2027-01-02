const test=require("node:test"),assert=require("node:assert/strict");
global.location=new URL("http://localhost");
global.window={addEventListener(){}};
global.localStorage={getItem(){}};
global.document={addEventListener(){},createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})};
let T,Effects,CombatDetail;
test.before(async()=>{
  T=await import("three");
  ({Effects}=await import("../public/js/effects.js"));
  ({CombatDetail}=await import("../public/js/combatDetail.js"));
});
function player(){
  const root=new T.Group(),held=new T.Group();
  root.add(held);held.userData.muzzle=new T.Vector3(0,.1,.6);
  return {root,held,weapon:"ar"};
}
function setup(t){
  const scene=new T.Scene(),pos=new T.Vector3(),fx=new Effects(scene,null),me=player();
  const wall=new T.Box3(new T.Vector3(0,-2,-2),new T.Vector3(1,2,2));
  const g={scene,pos,fx,me,world:{props:new Map()},colliders:()=>[wall],st:{kind:"ar"}};
  const detail=new CombatDetail(g);
  t.after(()=>{detail.dispose();fx.clear();assert.equal(scene.children.length,0)});
  return {detail,fx,canon:detail.canon,pos,me,wall};
}
test("Plans sur la face du mur, poussière sortante, fondu sans renvoi des matrices",t=>{
  const {detail:d,canon:c,pos}=setup(t);
  d.mark(pos,"concrete");d.tick(.01);
  assert.ok(d.ink.geometry instanceof T.PlaneGeometry && d.ink.material.map.isCanvasTexture);
  const m=new T.Matrix4();d.ink.getMatrixAt(0,m);
  assert.ok(m.elements[8]<-.99 && m.elements[12]<0);
  assert.ok(c.active.length && c.active.every(a=>a.speed.x<0));
  const version=d.ink.instanceMatrix.version;
  d.tick(11.99);assert.equal(d.alpha.getW(0),1);
  d.tick(1);assert.equal(d.alpha.getW(0),.5);
  assert.equal(d.ink.instanceMatrix.version,version);
  d.tick(1);assert.equal(d.ink.count,0);assert.equal(c.active.length,0);
});
test("Bornes des lots sous saturation et remise à zéro des sprites en fin de manche",t=>{
  const {detail:d,canon:c,pos,fx}=setup(t);
  for(let i=0;i<180;i++){
    d.mark(pos,"glass","pane"+i);
    const shooter=player();
    for(let j=0;j<8;j++)fx.shot(pos,null,{weapon:"ar",shooter,noTrail:true});
  }
  d.tick(.01);
  assert.equal(d.ink.count,420);assert.equal(c.mesh.count,32);assert.equal(c.active.length,192);
  fx.clear(true);assert.equal(c.active.length+c.hot.length+c.mesh.count,0);
  d.tick(15);assert.equal(d.ink.count,0);
});
test("Même chauffe et refroidissement à 30, 144 et 1000 Hz, fumée après la rafale",t=>{
  const samples=[];
  for(const fps of [30,144,1000]){
    const {canon:c,fx,pos}=setup(t),advance=seconds=>{
      const frames=Math.floor(seconds*fps);
      for(let i=0;i<frames;i++)c.tick(1/fps);
      if(seconds>frames/fps)c.tick(seconds-frames/fps);
    };
    for(let j=0;j<24;j++){
      fx.shot(pos,null,{noTrail:true});
      advance(.08);
      if(j===0)assert.equal(c.mesh.count,0);
    }
    assert.equal(c.hot.length,1);
    advance(.3);
    const peak=c.hot[0].heat;
    assert.ok(peak>.75 && c.mesh.count===1 && c.active.some(a=>a.smoke));
    advance(1);samples.push([peak,c.hot[0].heat]);
    assert.ok(c.hot[0].heat<peak);advance(5);assert.equal(c.hot.length,0);
  }
  for(const s of samples)for(let i=0;i<2;i++)assert.ok(Math.abs(s[i]-samples[0][i])<1e-10);
});
test("Tireur distant, silencieux, armes sans poudre et niveaux réduits",t=>{
  const {canon:c,fx,pos,detail:d}=setup(t),remote=player();
  for(const weapon of ["railgun","crossbow","s1_perles","s1_arcenciel","pulse"])
    fx.shot(pos,null,{weapon,shooter:remote,noTrail:true});
  assert.equal(c.active.length+c.hot.length,0);
  fx.shot(pos,null,{weapon:"ar",shooter:remote,silent:true,noTrail:true});
  assert.equal(c.active.length,1);assert.equal(c.hot[0].gun,remote.held);
  fx.clear(true);
  for(const level of [{lite:true},{tiny:true},{off:true}]){
    fx.setLevel(level);d.mark(pos,"wood");
    for(let j=0;j<20;j++)fx.shot(pos,null,{noTrail:true});
    d.tick(.1);
    assert.equal(c.hot.length+c.active.length+d.ink.count,0);
  }
});
test("Une flamme par cartouche, puis le métal suit le canon visible",t=>{
  const {canon:c,fx,pos,me}=setup(t),to=new T.Vector3(10,0,0);
  fx.shot(pos,to,{width:0});
  const n=c.active.length;
  assert.ok(n>3 && c.active.at(-1).s.position.x>.15);
  fx.shot(pos,to,{follow:true});
  assert.equal(c.active.length,n);
  c.tick(.08);assert.equal(c.active.length,0);
  for(let i=0;i<8;i++)fx.shot(pos,to,{width:0});
  me.root.position.x=4;c.tick(.01);
  const m=new T.Matrix4();c.mesh.getMatrixAt(0,m);
  assert.equal(m.elements[12],4);assert.ok(Math.abs(m.elements[14]-.534)<1e-6);
  me.root.visible=false;c.tick(.01);assert.equal(c.mesh.count,0);
  me.held.removeFromParent();c.tick(.01);assert.equal(c.hot.length,0);
});
