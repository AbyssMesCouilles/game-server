// node --test test/combat.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { Vector3 } = require("three");
const wire = require("../shared/wire");
const aim = require("../shared/aim");
const { ZT, ZI } = require("../shared/decharge");
// Ne jamais connecter les tests à la base de comptes configurée du serveur.
delete process.env.DATABASE_URL;
process.env.ACCOUNTS_FILE = require("node:path").join(__dirname, "nonexistent", "test-accounts.json");
const { Horde, Zombie, ST } = require("../src/horde");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
// Ce fichier autonome est un module ES côté navigateur, le serveur reste en CommonJS.
const browser = readFileSync(require.resolve("../public/js/hordeMotion.js"), "utf8");
const motion = import("data:text/javascript;base64," + Buffer.from(browser).toString("base64"));

test("mouvement, rafale, ricochet et anciens paquets", () => {
  const state = {ts:4294967295, x:-40.123, y:2.48, z:52.002, ry:-1.247, pitch:0.51, anim:"run", lean:0.3};
  assert.deepEqual(wire.readState(wire.state(state)), state);
  assert.deepEqual(wire.readState(Object.values(state)), state);
  const o = { x:-1.235, y:0.031, z:60.12 }, d = [{x:1,y:0,z:0},{x:-0.2334,y:0,z:0.9}], vt = [["p",42]];
  const shot = {o,d,vt,c:0.875,zt:123456};
  assert.deepEqual(wire.readFire(wire.fire(o,d,shot.c,vt,shot.zt)), shot);
  assert.equal(wire.readFire(shot), shot);
  assert.equal(wire.readFire([1,2,3]), null);
  const fx = {sid:"p",w:"bounce",s:0,o:{x:1,y:1.13,z:-1},ends:[{x:-3.56,y:0,z:4,h:"w",m:"steel",mid:1}]};
  assert.deepEqual(wire.readShot(wire.shot(fx)), fx);
  assert.equal(wire.readShot(fx), fx);
});

test("première vague après 2^31 ms, duplications, trou réseau, retour à zéro", async () => {
  const {HordeClock,recordZombie,sampleZombie} = await motion;
  const clock = new HordeClock(), pos = new Vector3();
  const z = {samples:[],s:{x:0,y:0,z:0,ry:0},m:{root:{position:pos,rotation:{y:0}}},target:new Vector3()};
  assert.equal(clock.receive(0,0),false);
  let last = 0, prev = 0;
  for (let t=0; t<2500; t+=5) {
    if (t%40 === 0 && (t<960 || t>1200)) {
      const stamp = (0xffffffff - 719 + t) >>> 0;
      assert(clock.receive(stamp,t));
      assert(!clock.receive(stamp,t));
      z.s.x = t*0.005;
      recordZombie(z,clock.tick);
    }
    const view = clock.sample(t,0.005);
    assert(view >= last); last = view;
    sampleZombie(z,view,0.005);
    assert(Math.abs(pos.x-prev) <= 0.081); prev = pos.x;
  }
  assert(pos.x>11 && pos.x<13);
  assert(z.samples.length<=10);
});

test("positions au centimètre dans les deux formats et historique de posture", async () => {
  const {readZombie} = await motion;
  const h = Object.create(Horde.prototype);
  const z = {s:new Zombie(),k:"sprinter",T:ZT[ZI.sprinter],tgt:{},x:-44,y:0,z:43.97,ry:-3.12,hist:[],st:ST.RUN};
  h.sync(z,100,true);
  const point = readZombie(z.s,{});
  assert.equal(point.x,-44);assert.equal(point.z,43.97);
  assert(Math.abs(point.ry-z.ry)<0.013);
  z.x=-43.8;z.ry=3.12;z.st=ST.KNOCK;h.sync(z,140,false);
  assert.equal(readZombie(z.s,{}).x,-43.8);
  const past = h.posAt(z,120);
  assert.equal(past.x,-43.9);
  assert(Math.abs(Math.abs(past.ry)-Math.PI)<1e-4);
  assert(h.hitbox(z,past).y1>1);
  assert(h.hitbox(z,z).y1<0.5);
});

test("rafale décalée par le réseau sans augmenter le débit soutenu", () => {
  const r = Object.create(PlaygroundRoom.prototype);
  r.last = new Map();
  const now = Date.now;
  try {
    let t = 10000;
    Date.now = () => t;
    for (const dt of [0,130,70,125,75,100]) {
      t += dt;
      assert(r.ready("player","fire",100));
      assert(!r.ready("player","fire",100));
    }
    let accepted = 0;
    for (let i=0; i<1000; i++) { t++; if (r.ready("player","fire",100)) accepted++; }
    assert.equal(accepted,10);
  } finally { Date.now = now; }
});

test("progression mise en cache par connexion, changement et reconnexion", () => {
  const room = Object.create(PlaygroundRoom.prototype), c = {};
  const data = {stats:{zh:1},coins:16,skills:{levels:{hp:2}}};
  assert.deepEqual(room.progressDelta(c,data),data);
  assert.deepEqual(room.progressDelta(c,data),{});
  data.stats.zh++;
  assert.deepEqual(room.progressDelta(c,data),{stats:{zh:2}});
  assert.deepEqual(room.progressDelta({},data),data);
});

test("le tir de face touche la tête avancée du sprinter", () => {
  const hb = aim.zombieBox(ZT[ZI.sprinter],{x:0,y:0,z:5},Math.PI,false);
  const start=[0,hb.head[1],0],dir=[0,0,1];
  assert(aim.raySphere(start,dir,hb.head,hb.hr)<5);
  assert.equal(aim.rayCylinder(start,dir,hb.cx,hb.cz,hb.r,hb.y0,hb.y1),null);
});
