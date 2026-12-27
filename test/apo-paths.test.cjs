const assert = require("node:assert/strict");
const test = require("node:test");
const {Horde,ST,DchState} = require("../src/horde");
const A = require("../shared/apocalypse");
function game(x=0,y=0,z=0){
  const p={x,y,z,hp:100,scrap:0,ry:0},hits=[],events=[],later=[];
  const room={state:{dch:new DchState(),players:new Map([["a",p]]),zombies:new Map(),deploys:new Map(),pickups:new Map()},
    M:{inHole(){return false}},history:new Map(),clients:[],clientOf(){},broadcast(...a){events.push(a)},
    spawnProj(){},damage(...a){hits.push(a)},stun(){},clock:{setTimeout(f){later.push(f)}}};
  const h=new Horde(room,{city:true});
  for(const b of h.S.bars.values())b.hp=0;
  const spawn=(x,z,id="walker")=>{const q=h.spawn(id,10000,{at:[x,z]});q.spd=4;return q};
  let now=10000;
  const step=()=>h.stepZombies(.05,now+=50);
  return {p,h,hits,events,later,spawn,step};
}

function advance(g,until,max=900) {
  for(let i=0;i<max;i++){g.step();if(until())return}
  assert.fail("Aucun progrès après "+max+" ticks");
}
test("Apocalypse • les quatre escaliers se prennent dans les deux sens, sans attaque à travers la voûte",()=>{
  for(const j of A.mouths){
    const g=game(0,A.vault.floor,0), q=g.spawn(...j.at(32));
    let lowest=0;
    advance(g,()=>{
      if(q.y<-.16)assert.equal(q.tunnel,j);
      assert.ok(Math.abs(q.y-lowest)<.28);
      lowest=q.y;
      return g.hits.length>0;
    });
    assert.equal(q.y,A.vault.floor);
    // Changement d'étage à la même verticale.
    g.hits.length=0;g.p.y=0;
    let exited=false;
    advance(g,()=>{
      if(j.along(q.x,q.z)>A.vault.end-.3)exited=true;
      if(!exited)assert.equal(g.hits.length,0);
      return g.hits.length>0;
    });
    assert.ok(exited);assert.equal(q.y,0);assert.equal(q.tunnel,null);
  }
});
test("Apocalypse • les toits restent accessibles en aller-retour et les rues contournent les trémies",()=>{
  for(const b of A.blocks){
    const g=game(b.x,b.h,b.z), q=g.spawn(0,0);
    advance(g,()=>g.hits.length>0);
    assert.equal(q.roof,b);assert.equal(q.y,b.h);
    g.hits.length=0;Object.assign(g.p,{x:0,y:0,z:0});
    advance(g,()=>g.hits.length>0);
    assert.equal(q.y,0);assert.equal(q.roof,null);
  }
  const g=game(12,0,6),q=g.spawn(33,6);
  advance(g,()=>{
    const a=A.mouths[0],v=A.vault;
    const open=a.along(q.x,q.z)>v.start && a.along(q.x,q.z)<v.end &&
      Math.abs(a.cross(q.x,q.z)-v.side)<v.half;
    assert.ok(!open);
    return g.hits.length>0;
  });
});
test("Apocalypse • changer de galerie puis de cible en pleine descente ne bloque pas le dernier zombie",()=>{
  const j=A.mouths[2], [x,z]=j.at(23);
  const g=game(x,-2.25,z), q=g.spawn(...A.mouths[0].at(19));
  q.tunnel=A.mouths[0];g.h.district.constrain(q);
  advance(g,()=>q.tunnel===j && q.y>-4);
  Object.assign(g.p,{x:0,y:0,z:0});
  advance(g,()=>g.hits.length>0);
  assert.equal(q.y,0);assert.equal(q.tunnel,null);
});
test("Apocalypse • les dégâts différés, l'acide et les attaques de zone restent au bon étage",()=>{
  const g=game(0,A.vault.floor,0),{h,p,hits,spawn}=g;
  const q=spawn(0,1,"crusher");
  q.atk={kind:"stomp",sid:"a"};h.resolveAttack(q,10000);
  h.acidPool(0,0,"z:1",0);h.stepAcids(.5,Date.now());
  assert.equal(hits.length,0);
  h.acidPool(0,0,"z:1",p.y);h.stepAcids(.5,Date.now());
  assert.equal(hits.length,1);
  assert.equal(g.events.findLast(([name])=>name==="dch:acid")[1].y,p.y);
  hits.length=0;
  // Un véhicule lancé sur la rue ne touche pas le joueur passé en dessous.
  p.z=8;p.y=0;g.step();
  assert.ok(g.later.length);
  p.y=A.vault.floor;g.later.shift()();
  assert.equal(hits.length,0);
  // Inversement le Compacteur frappe bien le sol du toit où il se trouve.
  const b=A.blocks[0];Object.assign(q,{x:b.x,y:b.h,z:b.z,roof:b,skillAt:0});
  Object.assign(p,{x:b.x,y:b.h,z:b.z+6});g.step();g.later.shift()();
  assert.equal(hits.length,1);assert.equal(hits[0][3],"car");
});
test("Apocalypse • le Lanceur saisit et lance sur son propre étage",()=>{
  const b=A.blocks[1],g=game(b.x,b.h,b.z+6), {h,p,spawn}=g;
  const q=spawn(b.x,b.z,"pitcher"),small=spawn(b.x+1,b.z);
  q.roof=b;q.y=b.h;
  assert.equal(h.tryThrow(q,p,"a",10000),false);
  small.roof=b;small.y=b.h;
  assert.ok(h.tryThrow(q,p,"a",12000));
  h.releaseThrow(q,12700);
  assert.equal(small.fly.y1,b.h);
  assert.ok(small.fly.x1 < -43);
  h.stepFly(small,15000);
  assert.equal(small.roof,b);assert.equal(small.y,b.h);assert.equal(small.side,"in");
});
test("Apocalypse • leurre de toit, lancer du Stratège, fuite et décrément du compteur",()=>{
  const b=A.blocks[2],g=game(0,0,0), {h,spawn}=g;
  const q=spawn(b.x,b.z,"clever");q.roof=b;q.y=b.h;h.S.left=1;
  h.addLure(q.x,.08,q.z);
  h.pickTarget(q,10000);assert.equal(q.tg.kind,"p");
  h.addLure(q.x,b.h+.08,q.z);
  h.pickTarget(q,10000);const meat=q.tg.L;
  assert.equal(meat.y,b.h+.08);
  g.step();assert.ok(q.escape);
  assert.equal(meat.y,meat.s.y);assert.equal(meat.y,.08);
  advance(g,()=>q.dead,140);
  assert.equal(h.S.left,0);
});

test("Apocalypse • le dernier assaillant contourne la trémie pour casser la rambarde agrandie",()=>{
  const g=game(),{h,spawn,hits}=g;
  h.S.arena=2;
  h.S.bars.get("1").hp=25;
  h.district.sites.fill(34,0,3);
  const q=spawn(46,0,"saboteur");
  advance(g,()=>hits.length>0);
  assert.ok(!h.barAlive(1));
  assert.equal(q.y,0);
  assert.deepEqual(h.district.sites.slice(0,3),[0,0,0]);
});
test("Apocalypse • le piège, la tourelle et la viande explosive ignorent la crypte sous leurs pieds",()=>{
  const g=game(),{h,spawn}=g;
  const top=spawn(.5,.5),below=spawn(0,0);
  below.tunnel=A.mouths[0];below.y=A.vault.floor;
  h.traps.set(55,{x:0,z:0,y:0,id:55,sid:"a"});
  assert.equal(h.triggerTrap(below,1),false);
  const shots=[];
  h.damage=(_,id)=>shots.push(id);
  h.room.state.deploys.set("t",{x:0,y:0,z:0,ammo:2,owner:"a",kind:"turret"});
  h.stepTurrets(10500);
  h.addLure(0,.08,0,100,"","meatBomb");
  h.lures.get("m1").fuse=10000;
  h.stepLures(.05,10500);
  assert.deepEqual(shots,[top.id,top.id]);
});
