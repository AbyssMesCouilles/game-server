const { distance, track } = require("../shared/street");
const C = require("./combat");
const records = new Map();
function release(room,n) {
  const p = room.state.players.get(n.holder);
  if (p) p.hostage = "";
  n.holder = null;
  n.panic = Date.now()+5000;
}
function carry(room,n,id) {
  const p = room.state.players.get(n.holder);
  if (!p || p.hostage !== id || p.dead || p.down || p.spec || p.skate || p.anim==="ladder") {
    release(room,n); return false;
  }
  const x = Math.sin(p.ry), z = Math.cos(p.ry);
  Object.assign(n.s,{x:p.x+x*.69+z*.09,y:p.y,z:p.z+z*.69-x*.09,ry:p.ry,anim:"idle"});
  n.vx=n.vz=0;
  return true;
}
function bind(room) {
  room.onMessage("hostage",client=>{
    const sid=client.sessionId,p=room.state.players.get(sid);
    if (room.ready && !room.ready(sid,"hostage",250)) return;
    if (!p || p.dead || p.down || p.spec || p.loading) return;
    if (p.hostage) {
      const n=room.npcs.get(p.hostage);
      if (n?.holder===sid) release(room,n);
      return;
    }
    if (p.skate || room.horde) return;
    let best=2.4, found;
    for (const [id,n] of room.npcs) {
      if (!n.route || n.mode || n.holder || n.s.dead || n.kind==="act") continue;
      const x=n.s.x-p.x,y=n.s.y-p.y,z=n.s.z-p.z,d=Math.hypot(x,y,z);
      if (d>=best || (d>.01 && C.trace([p.x,p.y+1,p.z],[x/d,y/d,z/d],d,room.boxes,room.alive,[],room.M.inHole).t<d-.01)) continue;
      best=d; found=id;
    }
    if (found!=null) {p.hostage=found; room.npcs.get(found).holder=sid;}
  });
  room.runs=new Map();
  room.onMessage("course",client=>{
    const sid=client.sessionId,p=room.state.players.get(sid),acc=room.accs.get(sid);
    if (room.ready && !room.ready(sid,"race",750)) return;
    if (room.runs.delete(sid)) return client.send("course",{end:"Course annulée"});
    if (!p || p.dead || p.loading || p.spec || p.hostage || room.M.id!=="city" || room.state.mode!=="playground") return;
    const gates=track(p.skate);
    if (distance(p,gates[0])>2.6) return;
    const key=[room.state.mutator,p.skate].join("/")+"/";
    let best;
    for (const id of acc?.friends || []) {
      const rec=records.get(key+id);
      if (rec && (!best || rec.ms<best.ms)) best=rec;
    }
    const start=Date.now();
    room.runs.set(sid,{start,next:1,jet:p.jet,skate:p.skate,key,gates,client,samples:[],last:0,origin:[p.x,p.y,p.z]});
    client.send("course",{start:true,skate:p.skate,best});
  });
}
function tick(room,now) {
  for (const [sid,r] of room.runs) {
    const p=room.state.players.get(sid),ms=now-r.start;
    if (!p) {room.runs.delete(sid);continue;}
    const finish=end=>{room.runs.delete(sid);r.client.send("course",{end});};
    if (p.dead || p.spec || p.hostage || p.skate!==r.skate || ms>90000 || (r.skate && p.jet!==r.jet)) {finish("Course interrompue");continue;}
    if (r.samples.length && ms-r.last<95) continue;
    if (distance(p,r.origin)>3+(ms-r.last)*.04) {finish("Hors parcours");continue;}
    r.last=ms; r.origin=[p.x,p.y,p.z];
    r.samples.push([ms,...r.origin.map(v=>Math.round(v*100)),Math.round((p.ry%(2*Math.PI))*100)]);
    if (distance(p,r.gates[r.next%4])>2.6 || (!r.skate && r.jet===p.jet)) continue;
    if (++r.next<=4) {r.client.send("course",{next:r.next});continue;}
    const acc=room.accs.get(sid),k=r.key+acc?.id;
    let record=false;
    if (acc && ms<(records.get(k)?.ms??Infinity)) {
      records.set(k,{name:p.name,ms,samples:r.samples});record=true;
      if(records.size>512) records.delete(records.keys().next().value);
    }
    finish((record?"Record personnel":"Arrivée")+" · "+(ms/1000).toFixed(2)+" s");
  }
}
module.exports={bind,carry,release,tick};
