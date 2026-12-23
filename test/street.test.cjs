const test = require("node:test");
const assert = require("node:assert/strict");
const {PlaygroundRoom} = require("../src/rooms/PlaygroundRoom");
const {Horde,ST} = require("../src/horde");
const D = require("../shared/decharge");
const M = require("../shared/modes");
const P = require("../src/progression");
const street = require("../src/street");
const {track} = require("../shared/street");

test("Parapluie : protection de face, jamais de dos, fermé ou cassé",()=>{
  const r=Object.create(PlaygroundRoom.prototype);
  const p={weapon:"umbrella",anim:"aim",x:0,y:0,z:0,ry:0};
  r.state={players:new Map([["p",p]])};r.umb=new Map();
  const shot=()=>r.umbrellaRay([0,1.3,5],[0,0,-1],8,"a");
  assert.equal(shot().sid,"p");
  assert.equal(r.umbrellaRay([0,1.3,-5],[0,0,1],8,"a"),null);
  p.anim="idle";assert.equal(shot(),null);
  p.anim="aim";r.umb.set("p",{broke:Date.now()+3000});assert.equal(shot(),null);
});
test("Infini Extra exige Extra 3 et conserve les deux records indépendamment",()=>{
  const a={decharge:{done:5,xdone:[2]}};
  assert.equal(D.extraDone(a,3),false);a.decharge.xdone.push(3);assert.ok(D.extraDone(a,3));
  P.dchFinish(a,{lvl:0,extra:false,waves:6,score:200});
  P.dchFinish(a,{lvl:0,extra:true,waves:12,score:360});
  assert.deepEqual(a.decharge.best,{inf:200,xinf:360});
  assert.equal(a.decharge.infWave,6);assert.equal(a.decharge.xinfWave,12);
  for(let i=1;i<=50;i++)assert.ok(Object.values(D.waveOf(0,i,true)).every(Number.isFinite));
});
test("Piège : coût unique, étourdissement et attribution des dégâts",()=>{
  const h=Object.create(Horde.prototype),p={x:1,z:2,scrap:25};
  h.S={phase:"wave",arena:0};h.room={state:{players:new Map([["a",p]])},ready:()=>true,broadcast(){}};
  h.traps=new Map();h.trapId=0;h.setSt=(z,s)=>z.s=s;
  let dmg;h.damage=(...args)=>dmg=args;
  h.placeTrap({sessionId:"a"});assert.equal(p.scrap,0);
  const z={x:1,z:2,id:"z",T:{}};
  assert.ok(h.triggerTrap(z,200));assert.equal(z.s,ST.STUN);assert.equal(z.stunUntil,3300);
  assert.deepEqual(dmg.slice(0,4),["a","z",95,"trap"]);assert.equal(h.triggerTrap(z,300),false);
});
test("Les paliers inversés et la Valse utilisent des armes valides",()=>{
  assert.equal(M.reverse.length,M.GG.length);assert.equal(M.reverse.at(-1),"pan");
  for(const id of [...M.reverse,...M.dance])assert.ok(require("../shared/stats").def(id));
});
test("Passant : saisie, déplacement et libération à la mort",()=>{
  const p={x:0,y:0,z:0,ry:0},n={s:{x:1,y:0,z:0},route:[]},handlers={};
  const r={state:{players:new Map([["a",p]])},M:{inHole:()=>false},boxes:[],npcs:new Map([["n",n]]),onMessage:(k,f)=>handlers[k]=f};
  street.bind(r);handlers.hostage({sessionId:"a"});assert.equal(p.hostage,"n");
  assert.ok(street.carry(r,n,"n"));assert.ok(n.s.z>0);
  p.dead=true;assert.equal(street.carry(r,n,"n"),false);assert.equal(p.hostage,"");
});
test("Le fantôme suit les jalons et reste réservé aux amis, par équipement",()=>{
  const handlers={},messages=[],p={skate:true,jet:0,name:"Test"};
  const r={state:{mode:"playground",mutator:"",players:new Map([["a",p]])},accs:new Map([["a",{id:11}]]),M:{id:"city"},onMessage:(k,f)=>handlers[k]=f};
  const start=()=>handlers.course({sessionId:"a",send:(_,m)=>messages.push(m)});
  street.bind(r);
  const pass=i=>{[p.x,p.y,p.z]=track(true)[i%4];};
  pass(0);start();const t=r.runs.get("a").start;
  for(let i=1;i<=4;i++){pass(i);street.tick(r,t+i*2400);}
  assert.match(messages.at(-1).end,/Record/);
  r.accs.set("a",{id:12,friends:new Set([11])});start();assert.equal(messages.at(-1).best.ms,9600);
  start();p.skate=false;start();assert.equal(messages.at(-1).best,undefined);
  start();p.skate=true;r.accs.get("a").friends.clear();start();assert.equal(messages.at(-1).best,undefined);
});
