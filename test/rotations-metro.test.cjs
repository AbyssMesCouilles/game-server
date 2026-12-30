const {test} = require("node:test");
const assert = require("node:assert/strict");
const maps = require("../src/maps");
const S = require("../shared/skills");
const {weapons} = require("../shared/weapons.json");
const Rot = require("../shared/rotations");
const Rail = require("../shared/metro");
const Rotations = require("../src/rotations");
const LooseProps = require("../src/looseProps");
const C = require("../src/combat");

test("Talents • chaque branche peut atteindre ses 7 paliers sans bonus de survie forcée",()=>{
  const levels={};
  assert.equal(S.BRANCHES.length,10);
  assert.equal(new Set(S.NODES.map(n=>n.id)).size,S.NODES.length);
  assert.ok(S.NODES.length>=130);
  for(let t=1;t<=7;t++) {
    const tier=S.NODES.filter(n=>n.tier===t);
    assert.equal(new Set(tier.map(n=>n.branch)).size,10);
    for(const n of tier) for(let k=1;k<=n.max;k++) {
      assert.equal(S.canRaise(levels,n.id,n.cost),null,n.id);
      levels[n.id]=k;
    }
  }
  assert.equal(S.spent(levels),S.TOTAL_POINTS);
  const fx=S.skillFx({...levels,sur_cap:1,tac_cap:1});
  assert.ok(!fx.secondWind && !fx.martyr);
  assert.ok(fx.gunDmg<=1.06 && fx.moveSpeed<=1.04);
  for (const [k,v] of Object.entries(fx)) assert.ok(typeof v==="boolean" || Number.isFinite(v),k);
});

test("Talents • les anciens ultimes sont remboursés une seule fois, même après reconnexion",()=>{
  const {ensure}=require("../src/progression");
  const acc={skills:{pts:4,earned:11,levels:{sur_cap:1,tac_cap:1,sur_hp:1}}};
  const expected={pts:10,earned:11,levels:{sur_hp:1}};
  ensure(acc); assert.deepEqual(acc.skills,expected);
  const next=JSON.parse(JSON.stringify(acc)); ensure(next); assert.deepEqual(next.skills,expected);
});

test("Rotations • douze objets avec des charges et des paramètres bornés à tous les rangs",()=>{
  const items=Object.keys(weapons).filter(k=>weapons[k].arch==="rotation");
  assert.equal(items.length,12);
  const full=S.skillFx(Object.fromEntries(S.NODES.map(n=>[n.id,n.max])));
  for(const k of items){
    const item=weapons[k], base=Rot.spec(k), top=Rot.spec(k,full);
    assert.equal(item.cat,"rotation");
    assert.ok(item.stack>=2 && top.cd>300 && top.cd<=base.cd,k);
    assert.ok(base.ttl>=0 && top.ttl>=base.ttl && top.ttl<=45,k);
    assert.equal(base.range>0,Rot.anchors.has(k)||Rot.pads.has(k));
    assert.ok(top.range>=base.range && top.range<=48,k);
  }
});
function session(k="rot_mousse") {
  const sid="joueur",player={x:0,y:0,z:0,ry:0,sl:0,inv:[{k,n:3}]};
  const sent=[],broadcast=[],players=new Map([[sid,player]]);
  const room={state:{players,bounds:30},M:{data:{},half:30,inHole:()=>false},boxes:[],alive:()=>true,
    ready:()=>true,fxOf:()=>S.skillFx({}),refreshWeapon(){},onMessage(){},clearSlot(p,slot){p.inv[slot]={};},
    vec:a=>[a.x,a.y,a.z], norm:d=>d.map(v=>v/(Math.hypot(...d)||1)), validOrigin:()=>true,
    broadcast:(name,m)=>broadcast.push(m), groundBelow:()=>0};
  const client={sessionId:sid,send:(name,m)=>sent.push(m)};
  const rots=new Rotations(room);
  const use=(d={x:0,y:-1,z:3})=>rots.use(client,{k,o:{x:0,y:1.24,z:0},d});
  return {player,room,sent,broadcast,client,rots,use};
}
test("Lance-mousse • aucun débit sur une cible refusée, synchronisation et expiration",()=>{
  const {player,room,sent,broadcast,client,rots,use}=session();
  use({x:0,y:1,z:0}); assert.ok(sent.pop().text);
  room.horde={R:15}; use({x:0,y:-1,z:11}); assert.ok(sent.pop().text);
  use({x:0,y:-1,z:16});assert.ok(sent.pop().text);
  assert.equal(player.inv[0].n,3);
  use();assert.equal(player.inv[0].n,2);
  const obj=broadcast.at(-1);
  assert.equal(obj.op,"put"); assert.ok(Math.abs(obj.b[1]-Rot.foam.height)<1e-5);
  rots.sync(client); assert.equal(sent.at(-1).id,obj.id);assert.ok(sent.at(-1).ttl<=obj.ttl);
  rots.objects.get(obj.id).end=Date.now()-10;rots.sync(client);assert.equal(rots.objects.size,0);
  assert.equal(sent.length,1);
});

test("Filin • les deux extrémités sont utilisables, une prise distante est refusée",()=>{
  const {player,room,client,broadcast,rots,use}=session("rot_rail");
  room.boxes=[{min:[-4,0,12],max:[4,5,13]}]; use({x:0,y:0,z:1});
  const line=broadcast.at(-1); assert.equal(line.op,"put");
  rots.use(client,{ride:line.id}); assert.deepEqual(broadcast.at(-1).b,line.b);
  player.z=11; rots.use(client,{ride:line.id}); assert.deepEqual(broadcast.at(-1).b,line.a);
  player.z=5;rots.use(client,{ride:line.id});assert.equal(broadcast.length,3);
  rots.reset(); assert.equal(rots.objects.size+rots.active.size,0);
});
test("Métro • les passages des portes, l’aller et le retour suivent la même horloge",()=>{
  const map=maps.get("metro"); assert.equal(map.id,"metro");
  assert.ok(map.spawns.length>=16 && map.spots.length>=40);
  for(const side of [1,-1]) {
    const boxes=[],car=Rail.car(side,boxes);
    const shift=(side===1?0:Rail.CYCLE/2-4);
    const blocked=()=>C.blocked([car.x,2,car.z],[car.x,2,car.z+2.6*side],boxes,()=>true);
    Rail.update(car,shift);assert.equal(car.x,-Rail.STOP);assert.ok(blocked());
    Rail.update(car,shift+4);assert.equal(car.open,1); assert.ok(!blocked());
    Rail.update(car,shift+16);assert.ok(blocked() && car.velocity>0);
    Rail.update(car,shift+Rail.CYCLE/2+3); assert.equal(car.x,Rail.STOP);assert.ok(!blocked());
    Rail.update(car,shift+Rail.CYCLE);assert.equal(car.x,-Rail.STOP);assert.ok(blocked());
  }
});
test("Décor • serveur et client partent des mêmes objets, dans le même ordre",()=>{
  const {deplie}=require("../shared/vie"), panes=require("../shared/panes"), fixtures=require("../shared/fixtures");
  for(const {id} of maps.list()){
    const cl=fixtures(panes(deplie(require("../public/data/maps/"+id+".json"))));
    const key=o=>[o.kind,o.x,o.y,o.z,o.img,o.angle,o.color];
    assert.deepEqual((cl.loose||[]).map(key),(maps.get(id).data.loose||[]).map(key),id);
  }
});
test("Décor • les impacts respectent la profondeur, la distance et le champ de vision",()=>{
  const {room,player,broadcast,client,sent}=session();
  room.M=maps.get("metro"); const props=new LooseProps(room);
  const b=props.list.find(b=>b.kind==="frame");
  const dx=Math.sin(b.angle),dz=Math.cos(b.angle),o=[b.x+dx*2,b.y,b.z+dz*2];
  props.hit(o,[-dx,0,-dz],.35); assert.equal(props.tipped.size,0);
  props.hit(o,[-dx,0,-dz],3); assert.ok(props.tipped.has(b.index));
  props.sync(client);assert.equal(sent.at(-1).past[0].id,b.index);
  const later=Date.now()+40000;
  player.x=b.x;player.z=b.z-2;player.ry=Math.PI;
  props.step(later);assert.equal(props.tipped.size,1);
  player.z=b.z-24;player.ry=0;
  const vitre={min:[b.x-1,0,b.z-10],max:[b.x+1,6,b.z-9.98],clair:true};
  room.boxes.push(vitre);
  const eye=[player.x,1.52,player.z], end=[b.x,b.y,b.z];
  assert.ok(C.blocked(eye,end,room.boxes,room.alive));
  assert.ok(!C.blocked(eye,end,room.boxes,room.alive,true));
  props.step(later+2000);assert.equal(props.tipped.size,1);
  player.ry=Math.PI;props.step(later+4000);assert.equal(broadcast.at(-1).restore,b.index);
});
test("Distributeurs • un coup réel peut donner une boisson, sans répétition immédiate",t=>{
  const {room,player,broadcast}=session();room.M=maps.get("metro");
  const props=new LooseProps(room), b=props.list.find(o=>o.kind==="vend");
  const dx=Math.sin(b.angle),dz=Math.cos(b.angle);
  Object.assign(player,{x:b.x+dx*1.3,y:b.y-1,z:b.z+dz*1.3,ry:b.angle+Math.PI});
  const loot=[]; room.drop=(...args)=>loot.push(args);
  t.mock.method(Math,"random",()=>.01);
  props.melee(player,2);props.melee(player,2);
  assert.ok(broadcast.at(-1).gift);
  assert.equal(loot.length,1);assert.ok(weapons[loot[0][0]]);
});

test("Distributeurs • la façade de chaque machine est accessible malgré sa boîte de collision",()=>{
  const {room}=session();
  for(const {id} of maps.list()) {
    room.M=maps.get(id);room.boxes=room.M.boxes;
    const props=new LooseProps(room);
    let hit;
    props.fall=i=>{hit=i;};
    for(const b of props.list) if(b.kind==="vend") {
      const dx=Math.sin(b.angle),dz=Math.cos(b.angle);
      const o=[b.x+dx*1.6,b.y,b.z+dz*1.6],dir=[-dx,0,-dz];
      const t=C.trace(o,dir,2,room.boxes,room.alive,[],room.M.inHole);
      hit=null;props.hit(o,dir,t.t);assert.equal(hit,b.index,id+" tir");
      hit=null;props.melee({x:o[0],y:o[1]-1.23,z:o[2],ry:b.angle+Math.PI},1.88);
      assert.equal(hit,b.index,id+" contact");
    }
  }
});
