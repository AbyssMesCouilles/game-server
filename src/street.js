const { distance, track, REACH, held, DROP } = require("../shared/street");
const C = require("./combat");
const records = new Map();
// Vue dégagée entre le buste du joueur et celui du passant
function clear(room,p,s) {
  const x=s.x-p.x,y=s.y-p.y,z=s.z-p.z,d=Math.hypot(x,y,z);
  return d<.3 || C.trace([p.x,p.y+1.35,p.z],[x/d,y/d,z/d],d,room.boxes,room.alive,[],room.M.inHole).t>=d-.3;
}
function floor(room,p) {
  const hit=C.trace([p.x,p.y+.5,p.z],[0,-1,0],20,room.boxes,room.alive,[],room.M.inHole);
  return hit.kind==="none" ? p.y : +(p.y+.5-hit.t).toFixed(2);
}
function release(room,n) {
  const p=room.state.players.get(n.holder);
  if (p) {
    p.hostage="";
    if (n.trail && !clear(room,p,n.s)) {n.s.x=p.x;n.s.z=p.z;} // le bras dépassait dans un mur
  }
  if (n.trail) n.s.y=floor(room,n.s);
  n.holder=null;
  n.panic=Date.now()+5000;
}
/** Joueur parti : son passant est libre tout de suite. */
function drop(room,sid) { for (const n of room.npcs?.values() || []) if (n.holder===sid) release(room,n); }
function carry(room,n,id) {
  const p=room.state.players.get(n.holder),s=n.s;
  let ok=p && p.hostage===id && !p.dead && !p.down && !p.spec && !p.skate && !DROP.has(p.anim);
  if (ok && room.state.vehicles?.size) for (const V of room.state.vehicles.values()) if (V.driver===n.holder) ok=false;
  // réapparition, téléportation de manche : il ne traverse pas la carte avec le porteur
  if (ok && n.trail && Math.hypot(n.at[0]-p.x,n.at[1]-p.z)>8) ok=false;
  if (!ok) {release(room,n);return false;}
  // Chemin parcouru : il rentrera chez lui par là, sans traverser les murs.
  if (!n.trail) {n.trail=[[s.x,s.y,s.z]];n.post={y:s.y,ry:s.ry,anim:s.anim};}
  n.at=[p.x,p.z];
  const T=n.trail,last=T[T.length-1];
  if (p.anim!=="jump" && p.anim!=="fall" && Math.hypot(p.x-last[0],p.y-last[1],p.z-last[2])>1.3) {
    const i=T.findIndex(q=>Math.hypot(p.x-q[0],p.y-q[1],p.z-q[2])<1);
    if (i>=0) T.length=i+1; else T.push([p.x,p.y,p.z]);
  }
  const [x,y,z]=held(p,p.ry);
  Object.assign(s,{x,y,z,ry:p.ry,anim:p.anim==="crouch"||p.anim==="crouchwalk" ? "crouch" : "idle"});
  n.vx=n.vz=0;
  return true;
}
/** Relâché : il refait le chemin à l'envers puis reprend sa place. true tant qu'il n'y est pas. */
function back(n,dt,now) {
  const T=n.trail,s=n.s;
  if (!T || n.holder) return !!T;
  const run=now<n.panic,q=T[T.length-1],x=q[0]-s.x,z=q[2]-s.z,d=Math.hypot(x,z),k=Math.min(1,(run?4.4:1.5)*dt/(d||1));
  if (d<.3) {
    s.y=q[1];
    if (T.length>1) {T.pop();return true;}
    n.trail=null;
    if (n.mode || n.kind==="act") Object.assign(s,{x:q[0],z:q[2]},n.post);
    n.vx=n.vz=n.waitUntil=0;
    return false;
  }
  n.vx=x*k/dt;n.vz=z*k/dt;
  Object.assign(s,{x:+(s.x+x*k).toFixed(2),y:+(s.y+(q[1]-s.y)*k).toFixed(2),z:+(s.z+z*k).toFixed(2),ry:+Math.atan2(x,z).toFixed(2)});
  const a=run?"run":"walk";if(s.anim!==a)s.anim=a;
  return true;
}
function take(room,sid,p,want) {
  if (p.skate || DROP.has(p.anim) || room.horde) return;
  // Le joueur vise ce qu'il voyait : portée élargie du ping et des pas d'un fuyard.
  let best=want==null ? REACH : REACH+1.5,found;
  const at=Date.now()-Math.min(280,(room.rtt?.get(sid) ?? 80)+100);
  for (const [id,n] of want==null ? room.npcs : [[want,room.npcs.get(want)]]) {
    if (!n || n.holder || n.s.dead) continue;
    const old=room.npcAt?.(n,at) || n.s,d=Math.min(distance(p,[n.s.x,n.s.y,n.s.z]),distance(p,[old.x,old.y,old.z]));
    if (d>=best || !(clear(room,p,n.s) || clear(room,p,old))) continue;
    best=d;found=id;
  }
  if (found==null) return;
  p.hostage=found;Object.assign(room.npcs.get(found),{holder:sid,at:[p.x,p.z]});
  return found;
}
function bind(room) {
  // { id } : saisir ce passant ; sans id : relâcher (ou, à défaut, saisir le plus proche)
  room.onMessage("hostage",(client,m)=>{
    const sid=client.sessionId,p=room.state.players.get(sid),id=typeof m?.id==="string" ? m.id : null;
    room.flushMovement?.(client);
    if (p?.hostage) {
      if (id==null) {const n=room.npcs.get(p.hostage);if (n?.holder===sid) release(room,n);else p.hostage="";}
      return;
    }
    if (m?.drop) return;
    const ok=p && !p.dead && !p.down && !p.spec && !p.loading && !p.stunned && (!room.ready || room.ready(sid,"hostage",200)) && take(room,sid,p,id);
    if (!ok && id!=null) client.send?.("hostage",{no:id});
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
module.exports={bind,carry,back,drop,release,tick};
