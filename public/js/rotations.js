import * as T from "three";
import Rot from "../../shared/rotations.js";
import S from "../../shared/stats.js";
import { audio } from "./audio.js";
import { keyLabel, settings } from "./settings.js";
import { makeRot } from "./rotationArt.js";

const vec = a => new T.Vector3().fromArray(a);
const clamp = (a,b,c) => Math.max(b,Math.min(a,c));
function cable(mesh, a, b) {
  mesh.position.copy(a); mesh.scale.z = Math.max(.01,a.distanceTo(b)); mesh.lookAt(b);
}
const jumpTips = {rot_liane:"Lâcher",rot_grappin:"Décrocher",rot_aile:"Replier",rot_rail:"Descendre",rot_surf:"Bondir",rot_mur:"Rebondir"};
const how = {
  rot_grappin:"Vise une paroi", rot_liane:"Accroche un point haut", rot_mur:"Vise le mur à longer",
  rot_aile:"En vol · plonge pour accélérer", rot_ressort:"Saut propulsé", rot_surf:"Virages avec les touches de déplacement",
  rot_pilon:"En vol · piqué puis rebond", rot_fusee:"Impulsion vers ta direction de course",
  rot_mousse:"Vise le sol ou un mur", rot_tremplin:"Vise le sol · départ vers l’avant",rot_courant:"Vise le sol pour poser la turbine",rot_rail:"Vise un point d’arrivée"
};
export class Rotations {
  constructor(g) {
    this.g = g; this.motion = null; this.objects = new Map(); this.actors = new Map();
    this.foams = []; this.pads = []; this.dir = new T.Vector3(); this.tmp = new T.Vector3();
    this.cool = 0; this.kick = 0;
    g.room.onMessage("rotation", m => this.handle(m));
  }
  can() {
    const g = this.g;
    return g.canAct() && !g.onLadder && !g.prone && !g.driving && !g.cover && !g.dash && g.downT <= 0 && !g.me.hostage && !g.skating;
  }
  use() {
    const g = this.g, k = g.kind;
    if (!this.can() || performance.now()<this.cool || !S.W[k]?.rotation) return;
    if (Rot.airOnly(k) && g.onGround) return g.notice("Utilisable en plein vol", "#adf6ff");
    if (k==="rot_surf" && !g.onGround) return g.notice("Pose la planche au sol", "#adf6ff");
    const {base,start} = g.aimBasis(), {cd} = Rot.spec(k,g.skx);
    this.cool = performance.now()+cd; g.nextShot = performance.now()+125;
    g.room.send("rotation",{k, o:start, d:base});
  }
  tryRide() {
    if (!this.near || !this.can() || this.motion || performance.now()<this.kick) return false;
    this.g.room.send("rotation",{ride:this.near});
    this.kick = performance.now()+500; return true;
  }
  colliders(x,z,r,out) {
    for (const box of this.foams) if (box.max.x>=x-r && box.min.x<=x+r && box.max.z>=z-r && box.min.z<=z+r) out.push(box);
  }
  remove(id) {
    const v = this.objects.get(id); if (!v) return;
    this.objects.delete(id); v.mesh.removeFromParent();
    if (v.box) this.foams.splice(this.foams.indexOf(v.box),1);
    if (Rot.pads.has(v.k)) this.pads.splice(this.pads.indexOf(v),1);
    if (this.near===id) this.near = 0;
    if (this.motion?.link===id) this.release(false);
  }
  stop(s) {
    const a = this.actors.get(s); if (!a) return;
    a.mesh?.removeFromParent(); this.actors.delete(s);
    if (this.g.sid===s) this.motion=null;
  }
  release(jumping) {
    const a = this.motion; if (!a || jumping && !jumpTips[a.k]) return false;
    const g = this.g, v = g.vel;
    if (jumping) {
      if (a.k==="rot_mur") v.set(v.x*.63+a.n[0]*9*g.skx.wallKick,8.5,v.z*.63+a.n[2]*9*g.skx.wallKick);
      else if (a.k!=="rot_aile") v.y=clamp(v.y+3.1,a.k==="rot_surf"?7.8:3.6,12.4);
      g.onGround=false; audio.play("jump");
    }
    this.stop(g.sid);
    if (!this.disposed) g.room.send("rotation",{stop:a.id});
    return true;
  }
  handle(m) {
    if (this.disposed) return;
    const g = this.g, {s,k,id,op} = m;
    if (op==="reset") return this.clear();
    if (op==="remove") return this.remove(id);
    if (op==="end") { if (this.actors.get(s)?.id===id) this.stop(s); return; }
    const self=s===g.sid, a=vec(m.a), b=m.b && vec(m.b);
    const now = performance.now();
    const obj = {...m,a,b,until:now+m.ttl*1000,t:0};
    if (op==="put") {
      if (this.objects.has(id)) return;
      const mesh = obj.mesh=makeRot(k);
      this.objects.set(id,obj); g.scene.add(mesh);
      mesh.position.copy(b);
      if (k==="rot_rail") cable(mesh,a,b);
      else if (k==="rot_mousse") {
        const r=Rot.foam.radius;
        obj.box = {min:b.clone().add(new T.Vector3(-r,-Rot.foam.height,-r)), max:b.clone().add(new T.Vector3(r,0,r)), mat:"plastic",climbable:true, foam:true};
        this.foams.push(obj.box);
      } else {
        this.pads.push(obj); mesh.rotation.y=m.yaw; obj.cool=0;
      }
      if (!m.sync) audio.play(k==="rot_mousse"?"fizz":"equip",{...g.spatial(b),vol:.8});
      return;
    }
    this.stop(s);
    if (self && (!this.can() || g.dead)) return;
    const p=self ? g.pos : g.remotes.get(s)?.char?.root.position;
    if (!p) return;
    audio.play(k==="rot_surf"?"skatePop":k==="rot_aile"?"cloth":"jump",{...g.spatial(p),vol:.8});
    if (m.ttl) {
      if(k!=="rot_rail") { obj.mesh=makeRot(k); g.scene.add(obj.mesh); }
      this.actors.set(s,obj);
    }
    if (!self) return;
    if (m.ttl) this.motion=obj;
    g.jetT=0; g.slide=null; const v=g.vel;
    const d = obj.direction = new T.Vector3(Math.sin(m.yaw),0,Math.cos(m.yaw));
    obj.startY=p.y;
    switch(k) {
      case "rot_ressort": v.y=12.7; g.onGround=false; break;
      case "rot_fusee": case "rot_surf":
        if (g.moveDirFlat?.lengthSq()>.1) d.copy(g.moveDirFlat).normalize();
        if (k==="rot_fusee") { v.y=clamp(v.y,1.8,5); g.onGround=false; } break;
      case "rot_aile": obj.speed=clamp(Math.hypot(v.x,v.z),8,18); break;
      case "rot_liane":
        obj.length=Math.max(1,b.distanceTo(p)-.8);
        v.y=Math.max(v.y,5.6); v.x+=d.x*6; v.z+=d.z*6; g.onGround=false; break;
      case "rot_mur": {
        const [nx,,nz]=m.n;
        d.set(-nz,0,nx);
        const facing = g.moveDirFlat || v;
        if (d.dot(facing)<0) d.negate();
        v.y=4.7; g.onGround=false; break;
      }
      case "rot_pilon": v.set(v.x*.4,-19,v.z*.4); break;
      case "rot_rail": case "rot_grappin": g.onGround=false; break;
    }
  }
  rebound(wish) {
    if (this.motion?.k!=="rot_pilon") return false;
    const g=this.g, height=clamp(this.motion.startY-g.pos.y,0,18), d=wish.lengthSq()>.2?wish:this.motion.direction;
    g.vel.set(d.x*9*g.skx.poundExit,9+height*.45,d.z*9*g.skx.poundExit); g.onGround=false;
    this.release(false); g.me.land(.38); audio.play("skatePop"); g.addTrauma(.16); return true;
  }
  step(dt,wish) {
    if (!this.motion && !this.pads.length) return;
    const g=this.g, v=g.vel, p=g.pos, now=performance.now();
    if (!this.can()) { this.release(false); return; }
    for(const pad of this.pads) {
      const h = p.y-pad.b.y;
      if(h<-.12 || h>(pad.k==="rot_courant"?pad.height:.38) || pad.cool>now || (pad.b.x-p.x)**2+(pad.b.z-p.z)**2>pad.radius*pad.radius) continue;
      if (pad.k==="rot_courant") {
        v.y=Math.min(13,v.y+dt*63); g.onGround=false;
      } else if (v.y<.1) {
        this.release(false); v.set(Math.sin(pad.yaw)*pad.speed,13,Math.cos(pad.yaw)*pad.speed);
        pad.cool=now+700; g.onGround=false; audio.play("skatePop"); return;
      }
    }
    const m = this.motion; if (!m) return;
    const {k,b,n,direction:d} = m;
    m.t+=dt;
    if (m.until<now || g.onGround && m.t>.14 && (k==="rot_aile" || k==="rot_liane")) { this.release(false); return; }
    const steer = (amount,speed) => {
      if (wish.lengthSq()>.01) d.lerp(wish,Math.min(.45,dt*amount)).normalize();
      v.x=d.x*speed; v.z=d.z*speed;
    };
    switch(k) {
      case "rot_pilon": v.y=Math.max(v.y,-31); break;
      case "rot_fusee": steer(3*g.skx.dashTurn,23-7*(m.t/m.ttl)**2); break;
      case "rot_surf": steer(6.3*g.skx.surfTurn,12+4*Math.min(1,m.t)); break;
      case "rot_mur": {
        const gap=(p.x-b.x)*n[0]+(p.z-b.z)*n[2];
        if (gap>2.3 || !g.blockedAt(p.x-n[0]*(gap+.06),p.y+.15,p.z-n[2]*(gap+.06),1)) { this.release(false); break; }
        const pull=clamp((gap-.39)*14,-2,9);
        v.set(d.x*12.2-n[0]*pull,Math.max(-.74,v.y+dt*8),d.z*12.2-n[2]*pull);
        break;
      }
      case "rot_aile": {
        const pitch=g.camera.getWorldDirection(this.tmp).y;
        m.speed=clamp(m.speed+(-pitch*13-1.4*g.skx.glideDrag)*dt,6,23);
        const lift=clamp(pitch*(m.speed-4)*.74,-13,5)-1.8;
        v.y+=(lift-v.y)*Math.min(1,6*dt);
        if(wish.lengthSq()<.01) d.lerp(this.tmp.set(Math.sin(g.yaw),0,Math.cos(g.yaw)),Math.min(.45,dt*3)).normalize();
        steer(3.4*g.skx.glideTurn,m.speed); break;
      }
      case "rot_grappin": case "rot_rail": {
        const diff=this.tmp.copy(b).sub(p); diff.y-=1.04;
        const len=diff.length();
        if(len<.86 || (m.t>.22 && v.lengthSq()<.1)) { this.release(false); break; }
        v.copy(diff).multiplyScalar(Math.min(len/dt,k==="rot_rail"?m.speed:Math.min(26,13+22*m.t*g.skx.winch))/len);
        break;
      }
      case "rot_liane": {
        const diff=this.tmp.copy(p).sub(b); diff.y+=1;
        const len=Math.max(.01,diff.length()); diff.multiplyScalar(1/len);
        v.x+=wish.x*dt*12*g.skx.swingSteer; v.z+=wish.z*dt*12*g.skx.swingSteer;
        if(len>=m.length-.05) {
          const outward=v.dot(diff);
          if(outward>0) v.addScaledVector(diff,-outward);
          if(len>m.length) v.addScaledVector(diff,-Math.min(6,(len-m.length)*18));
        }
        v.clampLength(0,26); break;
      }
    }
  }
  update(dt) {
    const g=this.g;
    if (!this.actors.size && !this.objects.size && !this.hint && !S.W[g.kind]?.rotation) return;
    const now = performance.now(), pos = g.pos;
    this.near=0;
    for (const [id,o] of this.objects) {
      const left=(o.until-now)*.001;
      if (left<=0) { this.remove(id); continue; }
      const {mesh,k,b}=o;
      if (k==="rot_rail") {
        const chest=this.tmp.copy(pos); chest.y+=1;
        if (chest.distanceToSquared(b)<5.5 || chest.distanceToSquared(o.a)<5.5) this.near=id;
        continue;
      }
      o.t+=dt;
      if (o.t<.36 || left<2) {
        const pulse=left<2?.86+.14*Math.sin(14*left):1;
        mesh.scale.setScalar(.25+.75*Math.min(1,o.t*6)*pulse);
      }
      if (pos.distanceToSquared(b)>1600) continue;
      if (k==="rot_courant") {
        let i=0;
        for(const c of mesh.children) if (c.name==="air") {
          const f=(o.t*.62+i++*.25)%1;
          c.position.y=.15+f*7.4; c.scale.setScalar(1.76-1.56*f);
        }
      } else if (k==="rot_mousse" && o.t<.65) {
        let i=0;
        for(const c of mesh.children) if(c.name==="bulle") c.scale.y=.37+Math.sin(i++*2+o.t*23)*(.65-o.t)*.26;
      }
    }
    for(const [s,a] of this.actors) {
      const self=s===g.sid, other=g.remotes.get(s), p=self?pos:other?.char?.root.position;
      if(!p || now>=a.until || (self ? g.dead || g.climb || g.mantle || g.onLadder || g.downT>0 || g.stunT>0 : other?.state.dead)) {
        if(self) this.release(false); else this.stop(s); continue;
      }
      const mesh=a.mesh; if(!mesh) continue;
      if(a.k==="rot_grappin" || a.k==="rot_liane") {
        this.tmp.copy(p); this.tmp.y+=1.28; cable(mesh,this.tmp,a.b);
      } else {
        mesh.position.copy(p); mesh.rotation.y=(self && a.direction ? Math.atan2(a.direction.x,a.direction.z) : other?.state.ry) || 0;
        if(a.k==="rot_aile") { mesh.position.y+=2.01; mesh.rotation.z=Math.sin(now*.004)*.07; mesh.rotation.x=self?-g.vel.y*.035:0; }
        else if (a.k!=="rot_surf") mesh.position.y+=a.k==="rot_mur"?.16:.85;
      }
    }
    const k=this.motion?.k, D=S.W[g.kind];
    let text="";
    if(!g.dead && !g.invOpen && !g.wheel.open) {
      if (jumpTips[k]) text="["+keyLabel(settings.binds.jump)+"]  "+jumpTips[k];
      else if(this.near) text="["+keyLabel(settings.binds.interact)+"]  Prendre le filin";
      else if(D?.rotation) text=how[g.kind]+(D.rotation.range?"  ·  "+Math.round(Rot.spec(g.kind,g.skx).range)+" m":"");
    }
    if (text!==this.hint) {
      this.hint=text;
      if (!this.el && text) {
        this.el=document.createElement("div"); this.el.className="rotation-tip";
        this.el.style.cssText="position:absolute;left:50%;top:61%;transform:translateX(-50%);background:#0a172acd;color:#e1fcff;font:600 14px system-ui;border-radius:12px;padding:6px 13px;pointer-events:none;white-space:nowrap;border:1px solid #85edff6b";
        (document.getElementById("hud") || document.body).appendChild(this.el);
      }
      if(this.el) {this.el.textContent=text; this.el.hidden=!text;}
    }
  }
  clear() {
    for(const id of this.objects.keys()) this.remove(id);
    for(const id of this.actors.keys()) this.stop(id);
    this.cool=0; this.kick=0; this.near=0; this.hint=""; if(this.el) this.el.hidden=true;
  }
  dispose() { this.disposed=true; this.clear(); this.el?.remove(); }
}
