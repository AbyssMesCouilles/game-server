const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../shared/apocalypse");
const D = require("../shared/decharge");
const stats = require("../shared/stats");
const {Horde, DchState} = require("../src/horde");
const {dchFinish, ensure} = require("../src/progression");

function roomOf(opts={}) {
  const events=[], loot=[], attacks=[];
  const room={
    state:{dch:new DchState(), players:new Map(), zombies:new Map(), pickups:new Map()},
    clients:[], accs:new Map(), notifyNews(){}, ready:()=>true, adren:new Map(), clock:{setTimeout(){}},
    broadcast:(k,m)=>events.push([k,m]), damage:(z,id,n)=>attacks.push(n), drop:(...a)=>loot.push(a),
    clientOf:id=>room.clients.find(c=>c.sessionId===id)
  };
  const h=new Horde(room,{dinf:true,city:true,...opts});
  function add(sid) {
    const c={sessionId:sid,send:(k,m)=>events.push([k,m])},p={name:sid,hp:100,mhp:100,sh:0,x:0,y:0,z:0,scrap:1500,zk:0,score:0};
    const acc={id:sid,name:sid};ensure(acc);room.accs.set(sid,acc);
    room.clients.push(c);room.state.players.set(sid,p);return [p,c];
  }
  return {room,h,d:h.district,events,loot,attacks,add};
}
const at=(p,{x,y,z})=>Object.assign(p,{x,y,z});
test("Apocalypse accessible dès le début, Ultimate en ville et en cercle séparés",()=>{
  const {h,add}=roomOf(),[p,c]=add("a"),now=Date.now();
  h.onJoin(c,{decharge:{}},p);
  assert.equal(h.key(),"city");assert.equal(h.inf,true);assert.ok(!p.spec);
  assert.equal(p.scrap,160);assert.ok(h.S.until>=now+75000);assert.equal(h.S.bench,2);
  const ultimate={walker:4,mime:18,saboteur:42,clever:-1};
  const circle=roomOf({city:false,ultimate}).h;
  assert.deepEqual(circle.ultimate,{walker:4});assert.equal(circle.key(),"ultimate");
  const city=roomOf({ultimate}).h;
  assert.equal(city.key(),"ultimateCity");assert.deepEqual(city.ultimate,{walker:4,mime:18,saboteur:20});
  city.startWave(1,0);
  assert.deepEqual(new Set(city.queue),new Set(Object.keys(city.ultimate)));
});
test("Les records des quatre parcours infinis restent indépendants",()=>{
  const acc={id:"a",name:"a"};ensure(acc);
  for(const [city,ultimate,score,waves] of [[false,false,80,5],[false,true,120,6],[true,true,130,7],[true,false,40,3],[true,false,12,1]]){
    dchFinish(acc,{city,ultimate,score,waves,won:false,lvl:0});
  }
  const d=acc.decharge;
  assert.equal(d.best.city,40);assert.equal(d.best.ultimateCity,130);assert.equal(d.best.ultimate,120);
  assert.deepEqual([d.infWave,d.ultimateWave,d.ultimateCityWave,d.cityWave],[5,6,7,3]);
});
test("Les convois réservent des places, les entrées ne dupliquent aucun ennemi",()=>{
  assert.equal(A.types.length,16);
  for(const wave of [1,3,6,9,20]){
    const {h,d,events,add}=roomOf();
    if(wave===6)for(const p of ["a","b","c","d"])add(p);
    h.startWave(wave,100);
    const total=h.S.total;
    assert.ok(h.queue.filter(k=>A.byId[k]).length>total*.66);
    if(wave%3===0)assert.equal(h.queue.filter(k=>A.byId[k]?.boss).length,1);
    for(let now=100;now<15500;now+=60){
      d.step(now);h.spawnTick(now);
      assert.equal(h.queue.length+d.reserved()+h.aliveCount(),total);
      assert.ok(h.aliveCount()+d.reserved()<=h.maxAlive());
    }
    for(const op of ["perch","crash","van","roof"])assert.ok(events.some(([,m])=>m.op===op),op);
  }
});
test("Réseau partagé, paiement atomique et réparations qui conservent le rang",()=>{
  const {d,h,add}=roomOf(),[a,c]=add("a"),[b,e]=add("b");
  h.perks.set("a",{architect:1});
  d.use(c,0);assert.equal(d.sites[0],0);
  at(a,A.sites[0]);d.use(c,0);d.use(c,0);
  assert.equal(a.scrap,1340);assert.equal(d.sites[0],390);
  d.upgrade(c,{i:0,tier:0});assert.equal(d.tiers[0],0);
  for(const p of [a,b])p.z=13.6,p.x=0;
  d.upgrade(c,{i:0,tier:0});d.upgrade(e,{i:0,tier:0});
  assert.equal(d.tiers[0],1);assert.equal(a.scrap,1160);assert.equal(b.scrap,1500);
  d.wreck(0,600);assert.equal(d.sites[0],0);
  at(b,A.sites[0]);d.use(e,0);b.hp=55;d.step(1000);
  assert.equal(d.sites[0],540);assert.equal(b.hp,65);
  d.wreck(0,30);d.use(e,0);assert.equal(b.scrap,1300);
  d.reset();assert.equal(d.sites[0],540);
});
test("Une seule surcharge par équipe, préparée dans la crypte et sur les toits",()=>{
  const {h,d,add,loot,events}=roomOf(),[a,c]=add("a"),[b,e]=add("b");
  for(const i of [11,13]){
    at(a,A.sites[i]);at(b,A.sites[i]);d.use(c,i);d.use(e,i);
  }
  assert.equal(loot.length,2);assert.ok(loot.every(row=>stats.def(row[0])));
  assert.equal(d.cells,3);d.overload(c);assert.equal(d.used,false);
  h.startWave(1,10);a.x=a.z=a.y=0;
  const q=h.spawn("butcher",10,{at:[3,3]});d.overload(c);d.overload(e);
  assert.equal(events.filter(([,m])=>m.op==="overload").length,1);
  assert.ok(q.stunUntil>Date.now()+3000);assert.ok(q.hp<q.mhp);
  d.reset();assert.equal(d.cells,0);assert.ok(!d.sites[11]&&!d.sites[13]);
});
test("Les barbelés sont locaux et disparaissent avec la rambarde",()=>{
  const {h,add}=roomOf({city:false}),[p,c]=add("a");
  p.z=13.6;h.S.bench=3;h.barricade(c,0);
  const b=h.S.bars.get("0"),cash=p.scrap;h.wire(c,0);h.wire(c,0);
  assert.ok(b.wire);assert.ok(!h.S.bars.get("1").wire);assert.equal(p.scrap,cash-180);
  const hits=[];h.damage=(...a)=>hits.push(a);
  const q=h.spawn("walker",0,{at:[0,-15]});h.hitBar(0,3,q);
  assert.ok(hits[0][2]>=q.hp);h.breakBar(0,0,q);assert.equal(b.wire,false);
});
test("Dernier rempart et Peau de porc respectent la vague et le type de dégâts",()=>{
  const {h,add,attacks}=roomOf();const [p]=add("a");
  p.hp=50;h.perks.set("a",{last:1,hide:1});
  for(const w of ["zcharge","bite","zboom","zboom"])h.hurt(null,"a",w==="zboom"?120:20,w);
  h.S.wave++;h.hurt(null,"a",120,"bite");
  assert.deepEqual(attacks,[15,20,49,90,49]);
  for(const name of ["Bourreau","Balles électriques","Carnage","Peau de porc","Adrénaline naturelle","Épines","Dernier rempart","Bon client","Architecte","Partage vital","Infatigable"])assert.ok(D.PERKS.some(p=>p.name===name),name);
});