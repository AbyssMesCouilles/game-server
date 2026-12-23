const test=require("node:test");
const assert=require("node:assert/strict");
const street=require("../src/street");
const {held,REACH}=require("../shared/street");
const {PlaygroundRoom}=require("../src/rooms/PlaygroundRoom");

/** Salle réduite : un porteur « a », des passants, éventuellement des murs. */
function salle(npcs,boxes=[]) {
  const p={x:0,y:0,z:0,ry:0,anim:"idle",hostage:""},handlers={},replies=[];
  const r=Object.create(PlaygroundRoom.prototype);
  Object.assign(r,{state:{players:new Map([["a",p]]),vehicles:new Map()},M:{inHole:()=>false},boxes,lines:[],npcs:new Map(),last:new Map(),onMessage:(k,f)=>handlers[k]=f,flushMovement(){}});
  for (const [id,n] of Object.entries(npcs)) r.npcs.set(id,{panic:0,vx:0,vz:0,...n,s:{x:0,y:0,z:0,ry:0,anim:"walk",hp:100,...n.s}});
  street.bind(r);
  const send=m=>{r.last.clear();handlers.hostage({sessionId:"a",send:(_,m)=>replies.push(m)},m);};
  return {r,p,send,replies,n:id=>r.npcs.get(id)};
}
const pas=(r,n,dt=.05)=>{let t=Date.now();for(let i=0;i<n;i++)r.stepNpcs(dt,t+=dt*1000);};

test("Le passant désigné est saisi, pas le plus proche",()=>{
  const {p,send,n}=salle({pres:{route:[],s:{z:1}},vise:{route:[],s:{x:2,z:1}}});
  send({id:"vise"});assert.equal(p.hostage,"vise");assert.equal(n("vise").holder,"a");assert.equal(n("pres").holder,undefined);
});
test("Hors de portée, derrière un mur ou déjà tenu : refus annoncé au joueur",()=>{
  const mur={min:[-2,0,.9],max:[2,3,1.1],mat:"brick"};
  let t=salle({n:{route:[],s:{z:REACH+2}}});t.send({id:"n"});assert.equal(t.p.hostage,"");assert.deepEqual(t.replies,[{no:"n"}]);
  t=salle({n:{route:[],s:{z:2}}},[mur]);t.send({id:"n"});assert.equal(t.p.hostage,"");
  t=salle({n:{route:[],holder:"b",s:{z:1}}});t.send({id:"n"});assert.equal(t.p.hostage,"");
  t=salle({n:{route:[],s:{z:1,dead:true}}});t.send({id:"n"});assert.equal(t.p.hostage,"");
  t=salle({n:{route:[],s:{z:1}}});t.send({id:"inconnu"});assert.equal(t.p.hostage,"");
});
test("Tolérance : un fuyard vu à portée il y a un instant reste saisissable",()=>{
  const {p,send}=salle({n:{route:[],s:{z:REACH+1}}});send({id:"n"});assert.equal(p.hostage,"n");
});
test("Personnage à son poste : saisi, porté, relâché, il refait le chemin et reprend sa pose",()=>{
  const {r,p,send,n}=salle({n:{kind:"act",act:"desk",s:{z:1.5,ry:2,anim:"desk"}}});
  send({id:"n"});assert.equal(p.hostage,"n");
  for (let i=0;i<60;i++) {if(i<30)p.x+=.2;else p.z+=.2;pas(r,1);}
  const s=n("n").s,[x,,z]=held(p,p.ry);
  assert.ok(Math.hypot(s.x-x,s.z-z)<.01);assert.equal(s.anim,"idle");
  send({drop:1});assert.equal(p.hostage,"");
  // il revient par le coin et non en ligne droite
  let coin=9;for(let i=0;i<400;i++){pas(r,1);coin=Math.min(coin,Math.hypot(s.x-6,s.z));}
  assert.ok(coin<1);assert.ok(Math.hypot(s.x,s.z-1.5)<.01);assert.equal(s.ry,2);
  n("n").panic=0;pas(r,1);assert.equal(s.anim,"desk");
});
test("Mort, skate, échelle, couché, volant, réapparition au loin ou départ : le passant est libre",()=>{
  for (const fin of [t=>t.p.dead=true,t=>t.p.skate=true,t=>t.p.anim="ladder",t=>t.p.anim="prone",t=>t.p.spec=true,
    t=>t.r.state.vehicles.set("v",{driver:"a"}),t=>t.p.x=40,t=>t.r.state.players.delete("a"),t=>street.drop(t.r,"a")]) {
    const t=salle({n:{route:[[0,1,0],[0,9,0]],next:1,s:{z:1}}});
    t.send({id:"n"});pas(t.r,2);assert.equal(t.n("n").holder,"a");
    fin(t);pas(t.r,1);
    assert.equal(t.n("n").holder,null,String(fin));if(t.r.state.players.has("a"))assert.equal(t.p.hostage,"");
    assert.ok(Math.abs(t.n("n").s.x)<5);
  }
});
test("Le bouclier arrête une balle de face, pas une balle dans le dos",()=>{
  const C=require("../src/combat"),{r,p,send}=salle({n:{route:[],s:{z:1}}});
  send({id:"n"});pas(r,2);
  Object.assign(r,{rtt:new Map(),history:new Map(),view:new Map()});r.state.players.set("b",{x:0,y:0,z:9,anim:"idle"});
  const hit=dz=>C.trace([0,1.2,-dz*9],[0,0,dz],30,[],null,r.targetsFor("b"),()=>false).sid;
  assert.equal(hit(-1),"npc:n");assert.equal(hit(1),"a");
  assert.ok(!r.targetsFor("a").some(t=>t.sid==="npc:n")); // le porteur ne tire pas dans son bouclier
});
test("Relâché contre un mur : il ressort du bon côté",()=>{
  const {r,p,send,n}=salle({n:{route:[],s:{z:.8}}},[{min:[-9,0,.5],max:[9,3,.8],mat:"brick"}]);
  n("n").s.z=-1;send({id:"n"});pas(r,1);send({drop:1});
  assert.ok(n("n").s.z<.5);
});
