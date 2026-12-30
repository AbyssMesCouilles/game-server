// Coupures, retours et départs dans les modes à plusieurs contre la machine.
const {test,before,after}=require("node:test"),assert=require("node:assert/strict"),http=require("node:http");
delete process.env.DATABASE_URL;
process.env.ACCOUNTS_FILE=require("node:path").join(__dirname,"nonexistent","test-accounts.json");
const accounts=require("../src/accounts");accounts.save=()=>{};
const {MinuitRoom,sessions}=require("../src/rooms/MinuitRoom");
const wait=n=>new Promise(r=>setTimeout(r,n));
const until=async(ok,what)=>{for(let i=0;i<300;i++){if(ok())return;await wait(10)}assert.fail("attendu : "+what)};
const account=name=>{
  const a={id:name,token:"jeton-de-test-"+name,name,skin:"default",unlocked:{skins:["default"],emotes:[],mods:[]},friends:new Set(),incoming:new Set(),outgoing:new Set()};
  accounts.byToken.set(a.token,a);accounts.byId.set(a.id,a);return a;
};
let server,endpoint,Client;
before(async()=>{
  const {Server,matchMaker}=require("colyseus"),{WebSocketTransport}=require("@colyseus/ws-transport");
  const web=http.createServer();
  server=new Server({transport:new WebSocketTransport({server:web}),greet:false});
  server.define("minuit",MinuitRoom);server.define("playground",require("../src/rooms/PlaygroundRoom").PlaygroundRoom);
  await new Promise(r=>web.listen(0,"127.0.0.1",r));
  await matchMaker.accept?.();
  endpoint="ws://127.0.0.1:"+web.address().port;
  Client=require("colyseus.js").Client;
});
after(()=>{server?.gracefullyShutdown?.(false).catch(()=>{});setTimeout(()=>process.exit(process.exitCode||0),300)});
const listen=r=>{r.log={};for(const k of ["plan","crew","echo","frame","events","result","backup","mark","pong"])r.onMessage(k,m=>(r.log[k]||=[]).push(m));r.send("hello");return r};
const enter=async(acc,id)=>{const c=new Client(endpoint),o={token:acc.token,mode:"album",level:1};return listen(id?await c.joinById(id,o):await c.create("minuit",o))};
const cut=r=>{r.connection.transport.ws.close(3001,"coupure")};

test("Minuit Bis : une coupure en plein casse ne perd ni la place, ni le chef, ni le score",async()=>{
  const A=account("nuit-a"),B=account("nuit-b"),a=await enter(A),b=await enter(B,a.roomId),room=sessions.get(a.roomId);
  a.send("go","start");await until(()=>room.sim.phase==="play","départ");
  room.sim.players.get(a.sessionId).contributed=true;
  const token=a.reconnectionToken;cut(a);
  await until(()=>room.retours.has(a.sessionId),"place gardée");
  assert.equal(room.sim.players.size,2);assert.equal(room.owner,b.sessionId,"un présent mène en attendant");
  room.sim.finish(true,"test");room.finish();
  assert.equal(A.minuit?.cleared,1,"la réussite compte pour l'absent");
  const back=listen(await new Client(endpoint).reconnect(token));
  await until(()=>back.log.result,"bilan au retour");
  assert.equal(back.log.result[0].played,true);assert.equal(back.sessionId,a.sessionId);
  await until(()=>room.owner===a.sessionId,"chef retrouvé");
  back.send("go","retry");await until(()=>!room.sim.result,"relance");
  await back.leave();await b.leave();await until(()=>!sessions.has(a.roomId),"salle fermée");
});
test("Minuit Bis : seul, la pendule attend le retour",async()=>{
  const a=await enter(account("nuit-c")),room=sessions.get(a.roomId);
  a.send("go","start");await until(()=>room.sim.phase==="play","départ");
  const token=a.reconnectionToken;cut(a);await until(()=>!room.clients.length,"coupure");
  await wait(60);const t=room.sim.tick;await wait(300);assert.equal(room.sim.tick,t,"pendule arrêtée");
  const back=listen(await new Client(endpoint).reconnect(token));
  await until(()=>back.log.frame,"image");assert.equal(room.sim.phase,"count");
  await until(()=>room.sim.phase==="play"&&room.sim.tick>t,"reprise");
  await back.leave();await until(()=>!sessions.has(a.roomId),"salle fermée");
});
test("Minuit Bis : page rechargée ou départ, on revient par le code pendant le casse",async()=>{
  const A=account("nuit-d"),B=account("nuit-e"),C=account("nuit-f"),a=await enter(A),b=await enter(B,a.roomId),room=sessions.get(a.roomId);
  a.send("go","start");await until(()=>room.sim.phase==="play","départ");
  const L=room.sim.level,p=room.sim.players.get(b.sessionId);p.x=L.pads[0][0];p.z=L.pads[0][1];b.send("act","seal");
  await until(()=>room.sim.echoes.size===1,"écho");
  cut(b);await until(()=>room.retours.has(b.sessionId),"place gardée");
  const b2=await enter(B,a.roomId);
  assert.equal(room.sim.players.size,2);assert.equal(room.crew.size,2);
  assert.equal(room.sim.players.get(b2.sessionId).sealed,1,"son écho reste posé");
  assert.equal([...room.sim.echoes.values()][0].owner,b2.sessionId);
  await assert.rejects(enter(C,a.roomId),"un inconnu n'entre pas en plein casse");
  await b2.leave();await until(()=>room.crew.size===1,"départ choisi");
  const b3=await enter(B,a.roomId),q=room.sim.players.get(b3.sessionId);
  assert.equal(room.sim.players.size,2);assert.ok(q.trace.length/2>=Math.floor(room.sim.tick/3),"trace alignée sur la pendule");
  await a.leave();await b3.leave();await until(()=>!sessions.has(a.roomId),"salle fermée");
});

// ---------- Braquage ----------
const {salle}=require("./heist-salle.cjs");
/** Pose un joueur juste derrière un garde. */
const derriere=(j,g)=>{const d=.8;j.p.x=g.x-Math.sin(g.ry)*d;j.p.z=g.z-Math.cos(g.ry)*d;j.p.y=g.y;j.p.ry=g.ry};
const ouvre=(joueurs,o={})=>{const S=salle("banque",{joueurs,...o});S.go();S.h.frozen=S.h.blind=true;assert.equal(S.h.phase,"live");return S};
test("Braquage : un équipier abat le garde que tu étrangles, tu retrouves tes mains",()=>{
  const S=ouvre(2),[a]=S.J,g=S.h.guards[0];g.casque=false;derriere(a,g);a.dit("h:grab",{ry:g.ry});
  assert.ok(S.h.grabs.has(a.sid));S.msgs.length=0;
  S.h.damage("j1","0",100,"pistol_sil",null,true);
  assert.equal(S.h.grabs.size,0);assert.deepEqual(S.recu("h:fin").map(m=>m[1].s),[a.sid]);S.fin();
});
test("Braquage : un corps ne se porte pas à deux, et un départ le laisse où il est",()=>{
  const S=ouvre(2),[a,b]=S.J,g=S.h.guards[0];derriere(a,g);S.h.down(g,"crosse",a.sid,Date.now());derriere(b,g);
  a.dit("h:hold",{k:"corps",i:0});b.dit("h:hold",{k:"corps",i:0});assert.equal(S.h.holds.size,1);
  S.avance(3);assert.ok(S.h.crew.get(a.sid).porte);assert.equal(S.h.crew.get(b.sid).porte,null);
  a.p.x+=3;S.avance(.2);S.room.state.players.delete(a.sid);S.h.onLeave(a.sid);
  assert.equal(g.x,g.body.x);assert.equal(g.body.holder,"");S.fin();
});
test("Braquage : page rechargée, le joueur retrouve butin, objets, atout, balles et bilan",()=>{
  const S=ouvre(2),[a]=S.J,h=S.h,c=h.crew.get(a.sid);Object.assign(c,{butin:900,n:2,at:["poches"],objs:["bouteille"]});h.reserve.set(a.sid,3);
  h.onJoin({sessionId:"neuf"},a.acc,a.p);h.kit(a.p,"neuf");h.onLeave(a.sid);
  const n=h.crew.get("neuf");assert.deepEqual([n.butin,n.n,n.at,n.objs,h.reserve.get("neuf")],[900,2,["poches"],["bouteille"],3]);assert.equal(h.crew.size,2);
  h.onLeave("neuf");h.onJoin({sessionId:"encore"},a.acc,a.p);assert.equal(h.crew.get("encore").butin,900,"coupure trop longue");
  S.room.state.players.set("encore",a.p);h.end(true);h.onJoin({sessionId:"fin"},a.acc,a.p);assert.equal(h.fini.get("fin").crew.find(q=>q.n===a.p.name).b,900);S.fin();
});
test("Braquage : revenu après le vote, il suit l'équipe au lieu suivant",()=>{
  const registry=require("../src/registry"),S=ouvre(1),h=S.h;h.end(true);h.moving=true;h.suite="suivante";registry.rooms.set("suivante",{});
  const lus=[];h.sync({sessionId:"j0",send:(k,m)=>lus.push([k,m])});assert.deepEqual(lus.find(m=>m[0]==="h:suite")?.[1],{id:"suivante"});
  registry.rooms.delete("suivante");S.fin();
});

// ---------- Décharge, Apocalypse ----------
const registre=require("../src/registry");
const ouvreSalle=async(acc,o)=>{const c=new Client(endpoint),r=await c.create("playground",{token:acc.token,privacy:"public",...o});return branche(r)};
const branche=r=>{r.log={};r.onMessage("*",(k,m)=>(r.log[k]||=[]).push(m));r.send("loaded",{wire:1});return r};
const suivre=async(acc,id)=>branche(await new Client(endpoint).joinById(id,{token:acc.token}));
const reveil=async(r,salle)=>until(()=>salle.state.players.get(r.sessionId)?.loading===false,"chargé");
test("Décharge : seul et coupé, la horde attend ; revenu, la pause n'a pas filé",async()=>{
  const r=await ouvreSalle(account("horde-a"),{mode:"decharge",map:"decharge",dlvl:1}),salle=registre.rooms.get(r.roomId),h=salle.horde;await reveil(r,salle);
  const reste=h.S.until-Date.now(),jeton=r.reconnectionToken;cut(r);await until(()=>!salle.clients.length,"coupure");
  await wait(500);assert.ok(Math.abs(h.S.until-Date.now()-reste)<220,"le compte à rebours attend");
  const r2=branche(await new Client(endpoint).reconnect(jeton));await until(()=>h.vide===0,"reprise");await r2.leave();
});
test("Décharge : page rechargée, l'atout à choisir et la tourelle suivent ; pas de défaite pendant le chargement",async()=>{
  const A=account("horde-b"),B=account("horde-c"),a=await ouvreSalle(A,{mode:"decharge",map:"decharge",dlvl:1}),salle=registre.rooms.get(a.roomId),h=salle.horde,b=await suivre(B,a.roomId);
  await reveil(a,salle);await reveil(b,salle);h.S.phase="pause";h.S.until=Date.now()+60000;h.offerFor(b.sessionId);const ids=h.offers.get(b.sessionId).ids;
  assert.ok(!h.placeTurret(b.sessionId,1,1,0));assert.ok([...salle.state.deploys.values()].some(d=>d.owner===b.sessionId));
  const c=new Client(endpoint),b2=await c.joinById(a.roomId,{token:B.token});b2.log={};b2.onMessage("*",(k,m)=>(b2.log[k]||=[]).push(m));
  await until(()=>!salle.accs.has(b.sessionId),"ancienne place rendue");
  assert.deepEqual(h.offers.get(b2.sessionId)?.ids,ids);assert.ok([...salle.state.deploys.values()].some(d=>d.kind==="turret"&&d.owner===b2.sessionId));
  salle.state.players.get(a.sessionId).dead=true;h.checkDefeat();assert.equal(h.ended,false,"l'équipier recharge sa page");
  b2.send("loaded",{wire:1});await reveil(b2,salle);salle.state.players.get(b2.sessionId).dead=true;h.checkDefeat();assert.equal(h.ended,true);
  await a.leave();await b2.leave();
});
test("Décharge : coupé pendant l'écran de fin, on revoit son bilan et on suit l'équipe",async()=>{
  const A=account("horde-d"),B=account("horde-e"),a=await ouvreSalle(A,{mode:"decharge",map:"decharge",dlvl:1}),salle=registre.rooms.get(a.roomId),b=await suivre(B,a.roomId);
  await reveil(a,salle);await reveil(b,salle);const jeton=b.reconnectionToken;cut(b);await until(()=>salle.clients.length===1,"coupure");
  salle.horde.finish(false);await until(()=>a.log["dch:end"],"fin");
  a.send("rematch");await until(()=>a.log.encore,"revanche");
  const b2=branche(await new Client(endpoint).reconnect(jeton));await until(()=>b2.log["dch:end"]&&b2.log.encore,"bilan et suite");
  assert.equal(b2.log.encore[0].id,a.log.encore[0].id);assert.ok(b2.log["dch:end"][0].players.some(p=>p.sid===b2.sessionId));
  const a2=await suivre(A,a.log.encore[0].id),b3=await suivre(B,a.log.encore[0].id);await reveil(b3,registre.rooms.get(a2.roomId));
  for(const r of [a,b2,a2,b3])await r.leave();
});
test("Braquage et Décharge à quatre : page rechargée, la place ne manque pas ; un cinquième reste dehors",async()=>{
  for(const [k,o] of [["b",{mode:"heist",lieu:"banque"}],["d",{mode:"decharge",map:"decharge",dlvl:1}]]){
    const L=["1","2","3","4","5"].map(i=>account("plein-"+k+i)),rs=[await ouvreSalle(L[0],o)],id=rs[0].roomId,salle=registre.rooms.get(id);
    for(const x of L.slice(1,4))rs.push(await suivre(x,id));
    await assert.rejects(suivre(L[4],id),"équipe complète");
    cut(rs[3]);await until(()=>salle.clients.length===3,"coupure");
    await assert.rejects(suivre(L[4],id),"la place du joueur coupé reste la sienne");
    rs[3]=await suivre(L[3],id);await until(()=>salle.state.players.size===4,"quatre");
    for(const r of rs)await r.leave();
  }
});
