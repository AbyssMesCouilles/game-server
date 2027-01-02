// node tools/bench-boucle.cjs à la racine. Référence S1.12.0.
const assert = require('node:assert/strict');
const fs = require('node:fs'), { execFileSync } = require('node:child_process');
const THREE = fs.existsSync('node_modules/three') ? require('three') : require('./local-math.cjs');
const {Vector3: V, Matrix4: M, Quaternion: Q, Euler, Frustum, Sphere} = THREE;
function source(name, old) {
  const path = 'public/js/' + name + '.js';
  return (old ? execFileSync('git',['show','c47c793:'+path],{encoding:'utf8'}) : fs.readFileSync(path,'utf8')).replaceAll('\r','');
}
const cut = (s,a,b) => { const i=s.indexOf(a), j=s.indexOf(b,i+1); assert(i>=0 && j>i,a); return s.slice(i,j); };
function methods(old) {
  const p=source('pickups',old), g=source('game',old);
  const code = cut(p,'const m4 =','const protoCache') + cut(p,'const vue =','export class') +
    'class Field {' + cut(p,'  place(it,','  placeMarkers(') + cut(p,'  update(t)','  dispose()') + '}\n' +
    cut(g,'const geste =','\n') + '\nclass Game {' + cut(g,'  vueFraiche()','  /** Caméra libre') + '}\nreturn {Game, Field, ArmesAuSol}';
  let seed=1;
  const math=Object.create(Math);
  math.random=()=> (seed=seed*16807%2147483647)/2147483647;
  const result=Function('THREE','Math','performance',code)(THREE,math,{now:()=>now});
  result.reset=()=>{seed=1};
  return result;
}
let now=0;
const versions=[methods(true),methods(false)];
function camera() {
  return {position:new V(),projectionMatrix:new M().makePerspective(-.15,.15,.1,-.1,.1,150,2000),
    matrixWorldInverse:new M(),updateMatrixWorld() { this.matrixWorldInverse.makeRotationY(this.angle); },angle:0};
}
function field({Field,ArmesAuSol}) {
  const f=new Field(), n=300, b=f.bm=Object.create(ArmesAuSol.prototype);
  const tex=data=>({image:{data,width:64},version:0,set needsUpdate(v){if(v)this.version++}});
  Object.assign(b,{boules:[],matrixWorld:new M(),_geometryCount:8,_geometryInfo:Array.from({length:8},(_,i)=>({
    start:i*36,count:12+i,boundingSphere:new Sphere(new V(.3,.2,i/8),.5+i/10)})),
    _instanceInfo:[],_matricesTexture:tex(new Float32Array(n*16)),_indirectTexture:tex(new Uint32Array(n)),
    _multiDrawStarts:new Int32Array(n),_multiDrawCounts:new Int32Array(n)});
  f.items=new Map();
  for(let i=0;i<n;i++) {
    b._instanceInfo.push({visible:true,active:true,geometryIndex:i%8});
    f.items.set(i,{inst:i,userData:{phase:i*1.73%6,y:i%4},position:new V(i%25-12,0,i%41-22)});
  }
  f.items.set(n,{position:new V(),userData:{phase:1,y:3}});
  const cam=camera(), renderer={coordinateSystem:2000}, geo={getIndex:()=>null};
  f.draw=i=>{cam.angle=i*.001;cam.updateMatrixWorld();b.onBeforeRender(renderer,null,cam,geo)};
  return f;
}
function game({Game,reset},slowAnims=false) {
  reset();
  const g=new Game(), calls=[];
  Object.assign(g,{calls,world:{},camera:camera(),sphere:new Sphere(new V(),1.4),projM:new M(),frustum:new Frustum(),
    remotes:new Map(),npcs:new Map(),room:{state:{}},ragdolls:new Map(),pos:new V(),v1:new V(),slowAnims,
    street:{hold:(id,o)=>id===9 && g.frame%7===0,grip:()=>{}},
    vue:{oeil(){},voit:o=>o.id%5!==1,cacheSur:r=>r.id%3===0,couvert:()=>false}});
  for(let id=0;id<160;id++){
    const position=new V(id%23*5-56,0,id*17%105-55),rotation=new Euler(0,id*.17,0),q=new Q().setFromEuler(rotation);
    rotation._onChange(()=>q.setFromEuler(rotation,false));
    const root={position,rotation,quaternion:q,visible:true}, char={root,update(dt,speed){if(g.check)calls.push([id,dt,speed])},
      playEmote(a){if(g.check)calls.push([id,a])}};
    const o={id,char,target:position.clone(),state:{w:id%9===0},ry:rotation.y,pas:NaN,acc:NaN,act:id%11?'':'sit',murs:{vu:id%6!==0}};
    if(id%4===0){o.target.x+=10;o.ry+=1}
    if(id<8)g.remotes.set(id,o); else g.npcs.set(id,o);
  }
  g.vueFraiche();
  return g;
}
function state(g) {
  return [g.calls,g.foule,g.npcTenu,...[...g.npcs.values(),...g.remotes.values()].map(({char,rotationFixe,...o})=>{
    const {rotation,quaternion:q,...root}=char.root;
    return [o,root,rotation.toArray(),q.toArray(),char.faceNear,char.lod];
  })];
}
function check(){
  // Comparer aussi les doubles avant écriture dans la texture, zéros signés compris.
  const probes=versions.map(({Field})=>{
    const f=new Field();
    f.bm={setMatrixAt(_,matrix){f.matrix=matrix.elements.slice()}};
    return f;
  });
  for(let i=0;i<10000;i++){
    const [a,b]=probes.map(f=>{
      f.place({inst:0,userData:{phase:i%6,y:i%3},position:new V(-0,0,-2)},i*12.345);
      return f.matrix;
    });
    assert.deepEqual(a,b);
  }
  const fields=versions.map(field);
  for(let i=0;i<500;i++){
    const [a,b]=fields.map(f=>{
      const bm=f.bm;
      if(i===40)bm._instanceInfo[8].visible=false;
      if(i===43)bm._instanceInfo[7].active=false;
      if(i===47)bm._instanceInfo[8].visible=true;
      if(i===49){bm._instanceInfo[7].active=true;bm._instanceInfo[7].geometryIndex=2;f.place(f.items.get(7),0)}
      f.update(i/240);f.draw(i*16);
      return [f.lastUpdate,...[...f.items.values()].map(it=>it.position.y),new Uint32Array(bm._matricesTexture.image.data.buffer),bm._matricesTexture.version,
        bm._multiDrawCount,bm._multiDrawStarts,bm._multiDrawCounts,bm._indirectTexture.image.data,bm._indirectTexture.version,bm._indirectTexture.usedRows,bm._matricesTexture.usedRows];
    });
    assert.deepEqual(a,b);
  }
  for(const slow of [false,true]){
    const games=versions.map(v=>game(v,slow));
    for(let i=0;i<550;i++){
      now=i*5;
      const [a,b]=games.map(g=>{
        g.calls.length=0;g.check=true;g.frame=i;
        const o=g.npcs.get(12),root=o.char.root;
        if(i===10)o.ry=root.rotation.y=-0;
        if(i===20)root.rotation.x=-0;
        if(i===25)root.quaternion.set(.1,.2,.3,.4);
        if(i===30)root.rotation.set(.02,.5,.7,'YXZ');
        if(i===40)o.ry=.5;
        if(i===50)o.target.x+=1e-6;
        if(i===100){g.removed=g.npcs.get(17);g.npcs.delete(17);g.listeNpcs=null}
        if(i===110){g.npcs.set(17,g.removed);g.listeNpcs=null}
        if(i===200)g.ragdolls.set(g.npcs.get(42).char,true);
        if(i===300)g.ragdolls.clear();
        if(i%5 || !slow)g.updateNpcs([.0004,.002,.016,.03][i%4]);
        const avant=state(g);
        g.camera.angle=i*.043;g.vueFraiche();
        return [avant,state(g)];
      });
      assert.deepEqual(a,b);
    }
  }
  console.log('États identiques');
}
function bench(label,make,step,n=16000){
  function run(k,count){
    const x=make(versions[k]);now=0;
    const t=performance.now();
    for(let i=0;i<count;i++)step(x,i);
    return (performance.now()-t)*1000/count;
  }
  for(let k of [0,1,1,0])run(k,4000);
  const times=[[],[]];
  for(let p=0;p<5;p++)for(let k of p%2?[1,0]:[0,1])times[k].push(run(k,n));
  const [a,b]=times.map(t=>t.sort((x,y)=>x-y)[2]);
  console.log(label,a.toFixed(3),b.toFixed(3),Math.round((1-b/a)*100)+'%');
}
check();
const tick=(g,i)=>{g.frame=i;now=i*.4;g.updateNpcs(.0004)};
bench('pas objets',field,(f,i)=>f.update(i/59),5000);
bench('tri seul',v=>{const f=field(v);f.update(0);return f},(f,i)=>f.draw(i));
bench('tri avec pas à 60 Hz',field,(f,i)=>{f.update(i/2500);f.draw(i)});
for(const slow of [false,true]){
  const make=v=>game(v,slow);
  bench('PNJ '+slow,make,tick);
  bench('vue '+slow,v=>{const g=make(v);g.frame=1;g.updateNpcs(.001);return g},(g,i)=>{g.camera.angle=.1*Math.sin(i*.01);g.vueFraiche()});
}

