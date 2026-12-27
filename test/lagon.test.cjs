const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../shared/decharge");
const modes = require("../shared/modes");
const stats = require("../shared/stats");
const maps = require("../src/maps");
const { Horde, DchState } = require("../src/horde");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const { migrateGold } = require("../src/economy");

test("Or conservé au quart, journal persistant et reconnexion après dépenses",()=>{
  for (const coins of [0,1,3,4,15003,500000]) {
    const a={coins};
    assert.equal(migrateGold(a,100),true);
    assert.equal(a.coins,Math.floor(coins/4));
    assert.equal(a.coins+a.goldRebalance.removed,coins);
    a.coins+=72;
    const b=JSON.parse(JSON.stringify(a));
    assert.equal(migrateGold(b,200),false);
    assert.deepEqual(b,a);
  }
});
test("Escalade, inverse et Valse utilisent des armes jouables",()=>{
  assert.equal(modes.GG.length,45);
  assert.equal(modes.reverse.length,45);
  assert.ok(modes.dance.length>50);
  for(const k of [...modes.GG,...modes.dance]) assert.ok(stats.def(k), k);
  assert.equal(modes.reverse.at(-1),"pan");
});
function run(ultimate) {
  const room={state:{dch:new DchState(),players:new Map(),zombies:new Map()},clients:[],broadcast(){}};
  return new Horde(room,{dinf:true,ultimate});
}
test("Ultimate exige les deux victoires et ne tire que les types activés",()=>{
  for (const done of [5,6]) for(const xdone of [[],[5]]) {
    assert.equal(D.ultimateUnlocked({decharge:{done,xdone}}),done===6 && xdone.length===1);
  }
  const h=run({rider:90,archer:0,dog:-3,walker:2,bad:10});
  assert.deepEqual(h.ultimate,{rider:20,walker:2});
  assert.equal(h.key(),"ultimate");
  h.startWave(1,100);
  assert.deepEqual(new Set(h.queue),new Set(["rider","walker"]));
  assert.ok(h.spawn("rider",110).hp>run({rider:1}).spawn("rider",110).hp);
});
test("Temps mort additionne au plus neuf secondes par joueur actif",()=>{
  const h=run();
  for (const sid of ["a","b","c"]) {
    h.room.state.players.set(sid,{spec:sid==="c"});
    h.perks.set(sid,{breakTime:3});
  }
  assert.equal(h.extraBreakMs(),18000);
});
test("Le coup du cavalier est différé et esquivable",()=>{
  for(const dodge of [false,true]){
    const h=run(),p={x:0,y:0,z:1};
    h.room.state.players.set("a",p);
    const z=h.spawn("rider",0,{at:[0,0],side:"in"});
    z.charge={phase:"run",dx:0,dz:1,until:1100};
    let hits=0; h.hurt=()=>hits++;
    h.stepCharge(z,.01,10);
    h.stepCharge(z,.01,200);
    assert.equal(hits,1);
    if(dodge)p.x+=4;
    h.stepCharge(z,.01,410);
    assert.equal(hits,dodge?1:2);
  }
});
test("Les cinq types attirés choisissent le steak Deluxe",()=>{
  const h=run();
  h.lures.set("a",{hp:20,x:1,z:1,kind:"meatDeluxe"});
  for(const k of ["walker","starved","archer","sprinter","bullie"]){
    const z=h.spawn(k,0,{at:[0,0],side:"in"});
    h.pickTarget(z,1);
    assert.equal(z.tg.kind,"meat",k);
  }
});
test("La lave déplace les points de butin au-dessus de la surface",()=>{
  for(const id of modes.LAVA.maps){
    const M=maps.get(id),r={M,state:{lava:(modes.LAVA.base[id]||0)+.3}};
    const points=PlaygroundRoom.prototype.lavaSpots.call(r);
    assert.ok(points.length>0,id);
    assert.ok(points.every(s=>s[1]>r.state.lava));
  }
});
test("Les vitres planes sont bloquantes côté serveur",()=>{
  for(const id of ["mall","airport","farm"]){
    const m=maps.get(id);
    for(const b of [...m.data.boxes,...m.data.decor].filter(x=>x.look==="glass" && x.min)){
      assert.ok(m.boxes.some(x=>x.min===b.min && !x.pass));
    }
  }
});
