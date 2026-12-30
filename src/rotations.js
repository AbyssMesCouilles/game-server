const C = require("./combat");
const Rot = require("../shared/rotations");
const dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);

// Un seul paquet par action. Les plateformes et le câble ont une durée de vie
// serveur, y compris pour un joueur qui rejoint après leur construction.
class Rotations {
  constructor(room) {
    this.room = room; this.nextId = 0; this.objects = new Map(); this.active = new Map();
    room.onMessage("rotation", (c, m) => {
      if (!m || typeof m !== "object") return;
      room.flushMovement(c);
      this.use(c, m);
    });
  }
  reset() {
    if (this.objects.size || this.active.size) this.room.broadcast("rotation", { op: "reset" });
    this.objects.clear(); this.active.clear();
  }
  sync(client) {
    const now = Date.now();
    for (const [id, obj] of this.objects) {
      if (obj.end <= now) this.objects.delete(id);
      else client.send("rotation", { ...obj.data, sync:true, ttl: (obj.end - now)/1000 });
    }
  }
  clearPlayer(sid) {
    const id = this.active.get(sid);
    if (!id) return;
    this.active.delete(sid);
    this.room.broadcast("rotation", { op: "end", s:sid, id });
  }
  use(cl, m) {
    const R = this.room, s = cl.sessionId, now = Date.now(), p = R.state.players.get(s);
    if (m.stop) { if (this.active.get(s) === m.stop) this.clearPlayer(s); return; }
    if (!p || p.dead || p.loading || p.spec || p.stunned || p.down || p.healing || R.heist || R.knives || R.bubbles?.has(s) || R.state.phase === "countdown" || R.noPickups && !R.horde) return;
    if (m.ride) {
      const obj = this.objects.get(m.ride);
      if (!obj || obj.end < now || obj.data.k !== "rot_rail") return;
      const {a,b} = obj.data, here = [p.x,p.y+1,p.z], rev = dist(here,b) < dist(here,a);
      if (dist(here,rev ? b : a) > 2.9 || C.blocked(here, rev ? b : a, R.boxes, R.alive) || !R.ready(s,"rail",550)) return;
      this.move({ s, k:"rot_rail", a:rev ? b : a, b:rev ? a : b, ttl:Math.min(3.5,(obj.end-now)/1000), speed:obj.data.speed, link:m.ride });
      return;
    }
    const it = p.inv[p.sl], k = it?.k;
    if (!k || k !== m.k || it.n <= 0 || !k.startsWith("rot_") || !R.ready(s, "intentRot", 95)) return;
    const d = R.norm(R.vec(m.d)), o = R.vec(m.o), chest = [p.x,p.y+1.24,p.z];
    if (!R.validOrigin(p,o) || !d.every(Number.isFinite) || Math.hypot(...d)<.99 || C.blocked(chest,o,R.boxes,R.alive)) return;
    const fx = R.fxOf(s) || {}, { ttl, range, cd } = Rot.spec(k, fx);
    const trace = (a,v,l) => C.trace(a,v,l,R.boxes,R.alive,[],R.M.inHole);
    const warn = text => cl.send("notice", {text, color:"#ffd796"});
    const yaw = Math.atan2(d[0],d[2]), data = { s,k,a:chest,yaw,ttl };
    if (R.metro && Rot.builds.has(k) && R.metro.some(v=>Math.abs(p.x-v.x)<11.9 && Math.abs(p.z-v.z)<1.8 && p.y<4)) return warn("Sors de la rame pour construire");
    if (Rot.anchors.has(k)) {
      const hit = trace(o,d,range), b = Rot.destination(k,o,d,hit);
      if (!b) return warn(k === "rot_liane" ? "Accroche la liane plus haut" : "Vise une surface solide à portée");
      if (Math.max(Math.abs(b[0]),Math.abs(b[2])) > (R.state.bounds || R.M.half) || C.blocked(chest,b,R.boxes,R.alive)) return warn("Passage bloqué");
      data.b = b; data.n = hit.normal;
      if (k === "rot_rail") for (let i=0;i<3;i++) b[i] += hit.normal[i]*.46;
      if (k === "rot_mousse" && trace(b,[0,1,0],1.85).kind !== "none") return warn("Il faut de la place au-dessus de la mousse");
    } else if (Rot.pads.has(k)) {
      const hit = trace(o,d,range);
      if (hit.kind === "world" && hit.normal[1] > .9) data.b = o.map((v,i)=>v+d[i]*hit.t);
      else {
        const a = [p.x+Math.sin(yaw)*2.3,p.y+1.1,p.z+Math.cos(yaw)*2.3], h = trace(a,[0,-1,0],3);
        if (h.kind !== "world" || h.normal[1] < .9 || C.blocked(chest,a,R.boxes,R.alive)) return warn("Vise un sol dégagé");
        data.b = [a[0],a[1]-h.t,a[2]];
      }
      if (trace(data.b,[0,1,0],2.3).kind !== "none") return warn("Plafond trop bas");
    }
    if (R.metro && data.b && Math.abs(data.b[2])<4.95 && data.b[1]<4) return warn("Garde la voie dégagée");
    if (!R.ready(s,"rotation",cd)) return;
    if (--it.n === 0) R.clearSlot(p,p.sl);
    R.refreshWeapon(s);
    if (Rot.builds.has(k)) {
      for (const [id, obj] of this.objects) if (obj.end <= now) this.objects.delete(id);
      // L'auteur le plus prolifique recycle ses propres constructions en premier.
      const own = [...this.objects.values()].filter(o=>o.data.s===s);
      const old = own.length >= 12 ? own[0] : this.objects.size >= 48 ? this.objects.values().next().value : null;
      if (old) { this.objects.delete(old.data.id); R.broadcast("rotation",{op:"remove",id:old.data.id}); }
      if (k==="rot_rail") data.speed = 19*(fx.railSpeed||1);
      if (k==="rot_courant") { data.radius=1.08*(fx.airWidth||1); data.height=8*(fx.airHeight||1); }
      if (k==="rot_tremplin") { data.radius=1.08*(fx.padWidth||1); data.speed=13.6*(fx.padReach||1); }
      data.op = "put"; data.id = ++this.nextId;
      this.objects.set(data.id, { data, end: now + ttl * 1000 });
      R.broadcast("rotation",data);
    } else this.move(data);
  }
  move(data) {
    data.op = "move"; data.id = ++this.nextId;
    if (data.ttl) this.active.set(data.s, data.id); else this.active.delete(data.s);
    this.room.broadcast("rotation", data);
  }
}
module.exports = Rotations;
