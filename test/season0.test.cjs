const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { Vector3 } = require("three");
const aim = require("../shared/aim");
const { trace } = require("../src/combat");
const { benchPos, ZT, ZI } = require("../shared/decharge");
delete process.env.DATABASE_URL;
process.env.ACCOUNTS_FILE = require("node:path").join(__dirname, "nonexistent", "test-accounts.json");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const { Horde, DchState, ST } = require("../src/horde");

test("tir à bout portant, vertical, dans le volume et derrière une cloison", () => {
  const at = {x:0, y:0, z:0};
  const boxes = [aim.hitboxes(at), aim.hitboxes({...at, anim:"prone"}), aim.zombieBox(ZT[ZI.walker], at, 0, false)];
  for (const hb of boxes) {
    const targets = [{sid:"test", hb}];
    const shoot = (o,d,obstacles=[]) => trace(o,d,50,obstacles,()=>true,targets,()=>false);
    const mid = (hb.y0+hb.y1)/2;
    for (const dir of [[0,1,0], [0,0,1], [0,0,-1]]) {
      assert.equal(shoot([0,mid,0],dir).t,0);
      assert.equal(aim.rayBody([0,mid,0],dir,hb),0);
    }
    assert.equal(shoot(hb.head,[1,0,0]).head,true);
    assert.equal(shoot([0,3,0],[0,-1,0]).kind,"player");
    assert.equal(aim.rayCylinder([0,3,0],[0,-1,0],0,0,hb.r,hb.y0,hb.y1),3-hb.y1);
    assert.equal(aim.rayCylinder([1,3,0],[0,-1,0],0,0,hb.r,hb.y0,hb.y1),null);
    assert.equal(shoot([0,mid,-1],[0,0,1],[{min:[-1,0,-.8],max:[1,2,-.7]}]).kind,"world");
    for (let i=0;i<12;i++) {
      const theta=i*Math.PI/6;
      const d=new Vector3(.09*Math.cos(theta),.09*Math.sin(theta),1).normalize().toArray();
      const o=[0,mid,-.61];
      assert.equal(shoot(o,d).t,aim.rayBody(o,d,hb));
      assert.equal(shoot(o,d).kind,"player");
    }
  }
});

test("une escorte ignore le joueur à l'établi et cesse le combat à la fin de l'objectif", () => {
  const events=[], room={state:{dch:new DchState(),players:new Map(),zombies:new Map()},clients:[],
    broadcast:(k,m)=>events.push(k), damage:()=>assert.fail("dégât dans la zone protégée")};
  const h=new Horde(room), now=Date.now(), [x,z]=benchPos(h.R);
  h.S.phase="pause"; h.S.until=now+20000;
  const p={x,y:0,z}; room.state.players.set("shop",p);
  const a=h.spawn("walker",now,{obj:true});
  a.x=x; a.z=z+1; a.y=0; a.st=ST.WALK; a.tg={kind:"p",sid:"shop"};
  h.stepZombies(.033,now); assert.equal(a.tg,null);
  a.atk={sid:"shop",kind:"claw"}; h.resolveAttack(a,now);
  room.state.players.set("field",{x:0,y:0,z:0});
  h.pickTarget(a,now); assert.equal(a.tg.sid,"field");
  h.obj={t:"crate"}; h.endObjective(false,null,now);
  assert.equal(h.zs.size,0); assert.equal(room.state.zombies.size,0);
  assert.deepEqual(events,["dch:flee","dch:objend"]);
  h.S.phase="wave"; assert.equal(h.atSafeBench(p),false);
});

test("après un blocage serveur, rattraper un tir, sans rafale illimitée", () => {
  const room=Object.create(PlaygroundRoom.prototype);
  room.last=new Map([["pfire",Date.now()-230]]);
  room.catchupUntil=Date.now()+100;
  assert(room.ready("p","fire",100));
  assert(room.ready("p","fire",100));
  assert(!room.ready("p","fire",100));
});

test("horloge de horde à 15 FPS et avec des interruptions de simulation", async () => {
  const src=readFileSync(require.resolve("../public/js/hordeMotion.js"),"utf8");
  const {HordeClock,recordZombie,sampleZombie}=await import("data:text/javascript;base64,"+Buffer.from(src).toString("base64"));
  const clock=new HordeClock(), position=new Vector3();
  const o={samples:[],s:{x:0,y:0,z:0,ry:0},m:{root:{position,rotation:{y:0}}},target:new Vector3(),T:ZT[ZI.walker]};
  let t=0,prev=0,view=0;
  for(let i=0;i<300;i++){
    const dt=i<120?1/15:i===210?.15:.008;
    t+=dt*1000;
    if(i<120 || (i%4===0 && (i<160 || i>180))) {
      clock.receive(10000+Math.round(t),t);
      o.s.x=t*.0015; recordZombie(o,clock.tick);
    }
    const next=clock.sample(t,dt); assert(next>=view);view=next;
    sampleZombie(o,next,dt);
    assert(Math.abs(position.x-prev)<.3);prev=position.x;
  }
  assert(10000+t-view<180);
  assert(Math.abs(position.x-t*.0015)<.32);
});
