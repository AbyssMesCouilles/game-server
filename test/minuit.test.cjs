const {test}=require("node:test"),assert=require("node:assert/strict"),http=require("node:http");
delete process.env.DATABASE_URL;
process.env.ACCOUNTS_FILE=require("node:path").join(__dirname,"nonexistent","test-accounts.json");
const accounts=require("../src/accounts");accounts.save=()=>{};
const M=require("../shared/minuit"),{Casse}=require("../src/minuit"),{MinuitRoom,sessions,record}=require("../src/rooms/MinuitRoom");
const {play,PRUDENT}=require("./minuitSolver.cjs");
const wait=n=>new Promise(r=>setTimeout(r,n));
const until=async(ok,what)=>{for(let i=0;i<300;i++){if(ok())return;await wait(10)}assert.fail("attendu : "+what)};
const run=(sim,n)=>{for(let i=0;i<n;i++)sim.step()};
const launch=sim=>{sim.start();while(sim.phase!=="play")sim.step()};
const account=name=>{
  const a={id:name,token:"jeton-de-test-"+name,name,skin:"default",unlocked:{skins:["default"],emotes:[],mods:[]},friends:new Set(),incoming:new Set(),outgoing:new Set()};
  accounts.byToken.set(a.token,a);accounts.byId.set(a.id,a);return a;
};
const end=(room,win)=>{room.sim.finish(win,"test");room.finish()};
const put=(p,[x,z])=>{p.x=x;p.z=z};

test("les 12 salles donnent trois étoiles en solo, en album et en silence absolu",()=>{
  for(const mode of ["album","silent"])for(let level=1;level<=12;level++)for(const how of [{},PRUDENT]){
    const r=play({mode,level},how),name=mode+" "+level+(how===PRUDENT?" prudent":"");
    assert.equal(r.stuck,"",name);assert.equal(r.win,true,name+" "+r.reason);assert.equal(r.stars,3,name);
    if(how===PRUDENT)assert.ok(Math.max(...r.loops)<r.seconds*.75,name+" : trop serré pour un humain "+r.loops+" / "+r.seconds);
  }
});
test("casses du jour et étages sans fin gagnables (échantillon)",()=>{
  for(let d=0;d<25;d++)assert.equal(play({mode:"daily",day:M.today()+d*16}).stars,3,"jour +"+d*16);
  for(const level of [1,5,11,17,25,40])for(const seed of [7,424242])assert.equal(play({mode:"endless",level,run:seed}).stars,3,"étage "+level);
});
test("les dalles ajoutées pour une équipe restent atteignables",()=>{
  for(const level of [1,4,8])for(let crew=2;crew<=4;crew++){
    const L=M.clock("album",level,0,0,crew),solo=M.clock("album",level);
    assert.equal(L.pads.length,Math.min(4,solo.pads.length+crew-1));
    assert.deepEqual([L.walls,L.beams,L.shards,L.loops,L.seconds],[solo.walls,solo.beams,solo.shards,solo.loops,solo.seconds]);
    const sim=new Casse({level,crew});sim.level.loops=9;assert.equal(play(sim).stars,3,level+" à "+crew);
  }
});
test("un porteur qui s'en va rend le diamant et l'équipe garde assez de boucles",()=>{
  const sim=new Casse({level:3,crew:2}),a=sim.add("a","default","dash"),b=sim.add("b","default","dash");
  launch(sim);const L=sim.level;assert.equal(L.pads.length,3);
  sim.round=L.loops;sim.open=true;put(a,L.vault);sim.step();
  assert.equal(sim.carrier,"a");
  sim.remove("a");
  assert.equal(sim.carrier,null);assert.ok(sim.events.some(e=>e[0]==="drop"));
  assert.ok(L.loops-sim.round>=L.pads.length);
  put(b,L.pads[0]);sim.action("b","seal");sim.step();assert.equal(sim.phase,"rewind");
  sim.remove("b");run(sim,60);assert.equal(sim.result,null);
});
test("il faut un écho par dalle : marcher dessus ne suffit pas, à plusieurs non plus",()=>{
  const sim=new Casse({level:1,crew:2}),a=sim.add("a","default","dash"),b=sim.add("b","default","dash");
  launch(sim);const L=sim.level;
  put(a,L.pads[0]);put(b,L.pads[1]);sim.step();assert.equal(sim.open,false);
  sim.action("a","seal");sim.step();assert.equal(sim.pressed,1);assert.equal(sim.phase,"play");
  sim.action("b","seal");sim.step();assert.equal(sim.phase,"rewind");
  run(sim,60);assert.equal(sim.round,2);assert.equal(sim.open,true);
  put(a,L.vault);sim.step();put(a,L.spawn);sim.step();
  assert.equal(sim.result.win,true);assert.equal(sim.result.round,2);
});
test("tous scellés, dernière boucle, alarme avec le diamant et outils",()=>{
  let sim=new Casse({level:2}),p=sim.add("a","default","dash");launch(sim);
  const L=sim.level;
  sim.action("a","rewind");sim.step();assert.equal(sim.phase,"rewind");run(sim,60);assert.equal(sim.round,2);
  sim.open=true;put(p,L.vault);sim.step();assert.equal(sim.carrier,"a");
  sim.action("a","rewind");assert.equal(p.sealed,0);
  p.safe=0;sim.hit(p);assert.equal(sim.carrier,null);assert.deepEqual([p.x,p.z],L.spawn);
  for(let i=sim.round;i<L.loops;i++){sim.action("a","rewind");run(sim,60)}
  sim.action("a","rewind");sim.step();assert.equal(sim.result.win,false);
  sim=new Casse({mode:"silent",level:2});p=sim.add("a","default","ward");launch(sim);
  sim.hit(p);assert.equal(sim.result,null);p.safe=0;sim.hit(p);assert.equal(sim.result.win,false);
  for(const bits of [-1,16,1.5,"1",null,{}])sim.input("a",bits);
  sim.action("inconnu","seal");
});
test("records : le casse d'hier ne remplace pas celui du jour",()=>{
  const acc=account("Horloger");
  const day=M.today(),L=d=>M.clock("daily",1,d),r={win:true,stars:3,score:900,seconds:20,loot:3,clean:true};
  assert.equal(record(acc,L(day),r,0).pb,true);
  assert.equal(record(acc,L(day-1),{...r,score:5000},0).pb,false);
  assert.deepEqual([acc.minuit.best.daily.day,acc.minuit.best.daily.score],[day,900]);
  assert.equal(record(acc,L(day+1),{...r,score:100},0).pb,true);
  assert.equal(acc.minuit.best.daily.score,100);
  assert.equal(M.openFloor(acc.minuit),1);
  record(acc,M.clock("album",3),r,0);assert.equal(M.openFloor(acc.minuit),1);
  record(acc,M.clock("album",1),r,0);assert.equal(M.openFloor(acc.minuit),2);
  assert.equal(M.stars(acc.minuit),6);
});
test("salle réelle : code, chef qui part, retour entre deux casses, ascenseur, inactivité",async t=>{
  const {Server}=require("colyseus"),{WebSocketTransport}=require("@colyseus/ws-transport");
  globalThis.WebSocket=require("ws");
  const {Client}=require("colyseus.js");
  const server=new Server({transport:new WebSocketTransport({server:http.createServer()}),greet:false});
  server.define("minuit",MinuitRoom);
  const port=4820+Math.floor(Math.random()*8);await server.listen(port,"127.0.0.1");
  t.after(()=>server.gracefullyShutdown(false));
  const people=[1,2,3,4].map(i=>account("Casseur"+i));
  const join=async(i,room,opt={})=>{
    const c=new Client("ws://127.0.0.1:"+port),o={token:people[i].token,tool:"freeze",...opt};
    const r=room?await c.joinById(room,o):await c.create("minuit",o),log=r.log={};
    r.onMessage("*",(k,m)=>{(log[k]||=[]).push(m)});r.send("hello");
    await until(()=>log.plan,"plan");return r;
  };
  await assert.rejects(join(0,null,{mode:"album",level:5}),"niveau verrouillé");
  const a=await join(0,null,{mode:"album",level:1}),room=sessions.get(a.roomId);
  assert.equal(a.log.plan[0].members[0].tool,"dash");
  const b=await join(1,a.roomId);
  await until(()=>a.log.plan.at(-1).level.pads.length===2,"plan à deux");
  await assert.rejects(join(1,a.roomId),"même compte deux fois");
  b.send("go","start");await wait(60);assert.equal(room.sim.phase,"ready");
  a.send("go","start");await until(()=>room.sim.phase==="play","départ");
  await assert.rejects(join(2,a.roomId),"casse en cours");
  a.send("ping",12);await until(()=>a.log.pong?.[0]===12,"pong");
  await a.leave();await until(()=>b.log.crew.at(-1).owner===b.sessionId,"nouveau chef");
  end(room,true);await until(()=>b.log.result,"résultat");
  assert.equal(b.log.result[0].played,false);assert.equal(people[1].minuit?.cleared,undefined);
  const c=await join(2,b.roomId);await until(()=>c.log.result,"résultat pour le nouveau venu");
  b.send("go","next");await wait(60);assert.ok(room.sim.result,"niveau suivant encore verrouillé");
  b.send("go","retry");await until(()=>room.sim.phase==="play","nouvel essai");
  assert.equal(room.sim.level.pads.length,2);
  for(const p of room.sim.players.values())p.contributed=true;
  end(room,true);await until(()=>b.log.result.at(-1).data?.cleared===1,"progression");
  assert.equal(b.log.result.at(-1).next,true);
  b.send("go","next");await until(()=>room.sim.level.idx===2,"casse suivant");
  await b.leave();await c.leave();await until(()=>!sessions.has(b.roomId),"salle fermée");

  const e=await join(3,null,{mode:"endless"}),lift=sessions.get(e.roomId);
  e.send("go","start");await until(()=>lift.sim.phase!=="ready","départ");
  end(lift,true);await until(()=>e.log.result,"étage franchi");
  const offers=e.log.result[0].offers;assert.ok(offers.length===3);
  e.send("go","triche");e.send("go","retry");await wait(60);assert.ok(lift.sim.result);
  e.send("go",offers[0]);await until(()=>lift.opts.level===2&&!lift.sim.result,"étage suivant");
  const lives=lift.lives;
  for(let i=lives;i>0;i--){end(lift,false);await until(()=>lift.lives===i-1&&lift.sim.result,"vie perdue");if(i>1){e.send("go","retry");await until(()=>!lift.sim.result,"reprise")}}
  e.send("go","retry");await until(()=>lift.opts.level===1&&lift.lives===3&&!lift.combo,"nouvelle ascension");
  end(lift,false);await until(()=>lift.sim.result,"fin");
  let closed=false;e.onLeave(()=>closed=true);
  await wait(60);lift.since=Date.now()-300001;await until(()=>closed&&!sessions.has(e.roomId),"fermeture pour inactivité");
});
