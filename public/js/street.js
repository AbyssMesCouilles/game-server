import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import rules from "../../shared/street.js";
import { audio } from "./audio.js";
import { settings, keyLabel } from "./settings.js";

const A=new T.Vector3(),B=new T.Vector3(),D=new T.Vector3(),P=new T.Vector3(),F=new T.Vector3(),R=new T.Vector3();
const Q=new T.Quaternion(),Q2=new T.Quaternion();
function point(bone,child,to) {
  bone.getWorldPosition(A);child.getWorldPosition(B).sub(A).normalize();
  Q.setFromUnitVectors(B,D.copy(to).sub(A).normalize());
  bone.getWorldQuaternion(Q2).premultiply(Q);
  bone.quaternion.copy(bone.parent.getWorldQuaternion(Q).invert().multiply(Q2));
  bone.updateMatrixWorld(true);
}
const S=new T.Vector3(),E=new T.Vector3(),W=new T.Vector3(),G=new T.Vector3(),G2=new T.Vector3(),B0=new T.Vector3();
/** Bras à deux os : le poignet va sur « to », le coude part vers « pole ». */
function reach(c,side,to,pole) {
  const b=c.bones,arm=b[side+"Arm"],fore=b[side+"ForeArm"],hand=b[side+"Hand"];
  const [l1,l2]=c.armLen;
  arm.getWorldPosition(S);W.copy(to).sub(S);
  const d=Math.min(W.length(),(l1+l2)*.999),a=(l1*l1-l2*l2+d*d)/(2*d);
  W.normalize();E.copy(pole).addScaledVector(W,-pole.dot(W)).normalize();
  E.multiplyScalar(Math.sqrt(Math.max(0,l1*l1-a*a))).addScaledVector(W,a).add(S);
  W.multiplyScalar(d).add(S);
  point(arm,fore,E);point(fore,hand,W);
}

function rod(a,b,r) {
  const v=new T.Vector3(...b).sub(new T.Vector3(...a));
  const geo=new T.CylinderGeometry(r,r,v.length(),8);
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
  return geo.translate(...a.map((x,i)=>(x+b[i])/2));
}
function mesh(root,parts,color,opacity=1) {
  const geo=mergeGeometries(parts);
  for(const p of parts)p.dispose();
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1}));
  root.add(m);return m;
}
export class Street {
  constructor(g) {
    this.g=g;
    this.root=new T.Group();g.scene.add(this.root);
    this.hint=document.createElement("div");
    this.hint.style.cssText="position:absolute;bottom:23%;left:50%;transform:translateX(-50%);pointer-events:none;color:#fff2b6;font:bold 16px system-ui;text-shadow:0 2px 4px black;white-space:nowrap";
    g.dom.prompt.parentNode.appendChild(this.hint);
    this.held=new Map();this.pending=null;
    // Repère au-dessus du passant que la touche saisirait (un seul dessin, caché le reste du temps)
    this.mark=mesh(this.root,[new T.ConeGeometry(.09,.17,4).rotateX(Math.PI)],0xfff2b6);
    this.mark.visible=false;
    g.room.onMessage("hostage",m=>{
      if(this.pending?.id!==m.no)return;
      // il marchait : un second essai tout seul, s'il est encore à portée
      if(!this.pending.again && !g.dead && this.pick()===m.no){
        this.pending={id:m.no,until:performance.now()+1400,again:true};
        setTimeout(()=>{if(g.street!==this || g.dead || this.pending?.id!==m.no)return;g.sendState(true);g.room.send("hostage",{id:m.no});},220);
        return;
      }
      this.pending=null;g.notice("Il s'est dégagé","#ffb36b");
    });
    if(g.room.state.map!=="city")return;
    this.cables=rules.cables;
    const parts=[];
    for(const pair of this.cables){
      const ends=pair.map(([x,y,z])=>[x,y+2.6,z]);
      parts.push(rod(...ends,.035));
      ends.forEach((a,i)=>parts.push(rod(pair[i],a,.085)));
    }
    mesh(this.root,parts,0xffad36);
    if(g.room.state.mode!=="playground")return;
    this.gate=mesh(this.root,[new T.TorusGeometry(1.6,.09,7,36)],0x44ffdb);
    this.gate.position.set(...rules.track(true)[0]);this.gate.position.y+=1.45;
    this.ghost=mesh(this.root,[new T.SphereGeometry(.2,10,7).translate(0,1.59,0),new T.BoxGeometry(.52,.67,.32).translate(0,1.01,0),
      ...[-1,1].flatMap(i=>[rod([i*.13,.72,0],[i*.2,.08,i*.2],.096),rod([i*.29,1.26,0],[i*.48,.78,.2],.08)])],0x77ffff,.48);
    this.ghost.visible=false;
    g.room.onMessage("course",m=>{
      if(m.end){this.run=null;this.ghost.visible=false;g.notice(m.end,"#66ffe1");}
      if(m.start)this.run={...m,index:0,gates:rules.track(m.skate),startTime:performance.now()};
      if(this.run)this.run.next=m.next||1;
      this.refreshGate();
    });
    this.refreshGate();
  }
  refreshGate(){
    const i=(this.run?.next||0)%4, gates=this.run?.gates||rules.track(true);
    this.gate.position.set(...gates[i]);this.gate.position.y+=1.45;
    this.gate.rotation.y=i%2 ? Math.PI/2 : 0;
  }
  key(c){
    const g=this.g;
    if(c===this.bind && !g.horde){
      if(this.mine()){this.letGo();return true;}
      // l'invite vient de s'afficher : elle compte encore même s'il a fait un pas entre-temps (le serveur a la même tolérance)
      const id=this.pick() || (!this.busy() && performance.now()-(this.seen?.at||0)<350 && g.npcs.has(this.seen.id) ? this.seen.id : "");
      if(id){this.seize(id);return true;}
      if(!this.busy() && g.npcs.size)g.notice("Aucun passant à portée : approche-toi et regarde-le","#ffb36b");
    }
    if(c==="KeyJ" && this.gate && !this.zip)g.room.send("course");
    if(c==="KeyY" && this.near && !this.zip && !g.me.hostage && !this.run){
      this.zip=this.near;this.t=0;return true;
    }
  }
  get bind(){return settings.binds.hostage||"KeyL";}
  /** Passant que je tiens : effet immédiat à l'écran, le serveur confirme ou refuse juste après. */
  mine(){
    const g=this.g,id=g.room.state.players.get(g.sid)?.hostage||"",q=this.pending;
    if(g.dead || g.driving)return "";
    if(!q)return id;
    if(id===q.id || performance.now()>q.until){this.pending=null;return id;}
    return q.id;
  }
  busy(){const g=this.g;return g.dead||g.driving||g.prone||g.onLadder||g.climb||g.mantle||g.slide||g.stunT>0||g.downT>0||!!this.zip;}
  /** Le passant exact que la touche saisirait : à portée, devant soi, vue dégagée, libre. Mêmes règles que le serveur. */
  pick(){
    const g=this.g;
    if(this.busy())return "";
    const taken=new Set();
    g.room.state.players.forEach(p=>{if(p.hostage)taken.add(p.hostage);});
    let best=Infinity,found="";
    for(const [id,o] of g.npcs){
      if(o.state.dead || taken.has(id))continue;
      const p=o.char.root.position,d=g.pos.distanceTo(p);
      if(d>rules.REACH || Math.abs(p.y-g.pos.y)>1.6)continue;
      const front=((p.x-g.pos.x)*Math.sin(g.yaw)+(p.z-g.pos.z)*Math.cos(g.yaw))/Math.max(d,.01);
      if(d>1.3 && front<.2)continue; // dans le dos : seulement au contact
      const score=d-front;
      if(score>=best)continue;
      A.copy(g.pos).y+=1.35;B.copy(p).sub(g.pos).normalize();
      if(d>.3 && g.world.raycast(A,B,d-.3)!=null)continue;
      best=score;found=id;
    }
    return found;
  }
  seize(id){
    const g=this.g;
    if(g.skating)g.setSkating(false);
    if(g.me.emoting){g.me.cancelEmote();g.anim="idle";}
    g.sendState(true); // le serveur juge depuis ma position d'aujourd'hui, pas celle d'il y a 50 ms
    g.room.send("hostage",{id});
    this.pending={id,until:performance.now()+1200};
    audio.play("cloth",{vol:2});audio.play("equip",{vol:.6});g.addTrauma(.06);
  }
  letGo(){
    this.g.room.send("hostage",{drop:1});
    this.pending={id:"",until:performance.now()+1200};
    audio.play("cloth",{vol:1.6});
  }
  /** Qui tient qui, une fois par image. */
  holders(){
    const g=this.g,H=this.held;H.clear();
    for(const [sid,r] of g.remotes)if(r.state.hostage && !r.state.dead)H.set(r.state.hostage,r.char);
    const id=this.mine();if(id)H.set(id,g.me);
  }
  /** Colle le passant à son porteur (affiché) ; false s'il est libre. */
  hold(id,o,dt){
    const h=this.held.get(id),c=o.char,root=c.root;
    if(!h){
      if(o.holder){ // relâché : il reprend son arme et sa vie
        o.holder=null;if(o.state.w)c.setWeapon(o.state.w);
        o.pose();
      }
      return false;
    }
    if(o.holder!==h){
      if(!o.holder && o.state.w)c.setWeapon("fists");
      o.holder=h;o.holdT=0;c.cancelEmote();
    }
    o.holdT=Math.min(1,o.holdT+dt*6);
    const y=h.root.rotation.y,[px,py,pz]=rules.held(h.root.position,y);
    P.set(px,py,pz);
    const x0=root.position.x,z0=root.position.z,k=o.holdT>=1?1:1-Math.pow(1-o.holdT,2);
    root.position.lerp(P,k);
    const t=y-root.rotation.y;root.rotation.y+=Math.atan2(Math.sin(t),Math.cos(t))*k;
    const v=Math.hypot(root.position.x-x0,root.position.z-z0)/Math.max(dt,.001);
    const s=Math.min(o.speed||0,6);o.speed=s+(Math.min(v,6)-s)*Math.min(1,dt*10); // sans à-coup du pas chassé
    const low=h.state==="crouch"||h.state==="crouchwalk",go=o.speed>.35;
    c.setMoveDir(h.moveDir||0);
    c.setState(low?go?"crouchwalk":"crouch":go?"walk":"idle");
    return true;
  }
  /** Le bras gauche du porteur lui barre la poitrine ; le passant s'y agrippe des deux mains. */
  grip(o){
    const h=o.holder,c=o.char;
    if(!h?.bones?.LeftHand || !c.bones?.Neck || o.holdT<.5)return;
    h.posee=c.posee=true; // leurs bras bougent ici, entre deux poses : tout le corps est à recalculer (corpsRigide.js)
    F.set(0,0,1).applyQuaternion(h.root.quaternion);R.set(-F.z,0,F.x);
    c.bones.Neck.getWorldPosition(P).addScaledVector(F,.24).addScaledVector(R,.15);P.y-=.05;
    if(!h.reloadState && !h.remoteReload && !h.healing)reach(h,"Left",P,B0.copy(R).multiplyScalar(-1).setY(-.35));
    h.bones.LeftHand.getWorldPosition(P);h.bones.LeftForeArm.getWorldPosition(G);
    const wrist=G2.copy(P).addScaledVector(F,.07);wrist.y-=.05;
    reach(c,"Right",wrist,B0.copy(R).setY(-1));
    wrist.copy(P).lerp(G,.55).addScaledVector(F,.07);wrist.y-=.05;
    reach(c,"Left",wrist,B0.copy(R).multiplyScalar(-1).setY(-1));
  }
  ride(dt){
    const g=this.g;
    if(!this.zip)return false;
    if(g.isDown("jump") || g.me.hostage || g.dead){this.zip=null;g.vel.y=4;return false;}
    const [a,b]=this.zip,t=this.t=Math.min(1,this.t+dt*.49);
    this.end ||= new T.Vector3();g.pos.set(...a);
    g.pos.lerp(this.end.set(...b),t);g.pos.y+=.08;
    g.vel.set(0,0,0);g.onGround=false;g.anim="jump";g.me.setState("jump");
    if(t>=1)this.zip=null;
    return true;
  }
  update(){
    const g=this.g,p=g.pos;
    let hint="";
    this.near=null;
    this.holders();g.me.hostage=!!this.mine();
    const now=performance.now();
    if(g.dead || g.driving || g.invOpen || g.isSpectating?.()){this.zip=null;}
    else {
      if(this.cables && !g.me.hostage && !this.run)for(const pair of this.cables)for(let i=0;i<2;i++)
        if(rules.distance(p,pair[i])<2.5)this.near=i?[pair[1],pair[0]]:pair;
      if(this.run){
        const r=this.run,ms=performance.now()-r.startTime,b=r.best,s=b?.samples;
        hint=(r.skate?"Skate":"Jetpack")+" · "+(ms/1000).toFixed(1)+" s · "+r.next+"/4 · "+Math.round(rules.distance(p,r.gates[r.next%4]))+" m · J annuler";
        if(b){
          hint+="   /   "+b.name+" "+(b.ms/1000).toFixed(2)+" s";
          while(r.index+1<s.length && s[r.index+1][0]<ms)r.index++;
          const a=s[r.index],z=s[r.index+1]||a,k=T.MathUtils.clamp((ms-a[0])/(z[0]-a[0]||1),0,1);
          this.ghost.visible=true;
          this.ghost.position.set(...[1,2,3].map(i=>T.MathUtils.lerp(a[i],z[i],k)/100));
          this.ghost.rotation.y=a[4]/100;
        }
      } else if(g.me.hostage)hint=keyLabel(this.bind)+" · Relâcher le passant";
      else if(this.zip)hint="Saut · Lâcher la tyrolienne";
      else if(this.near)hint="Y · Tyrolienne";
      else if(this.gate && p.distanceToSquared(this.gate.position)<8.8)hint="J · Défi "+(g.skating?"skate":"jetpack")+" des amis";
    }
    // Un passant est désigné : l'invite n'apparaît que si la touche va marcher
    if(now>(this.check||0)){this.check=now+90;this.target=g.npcs.size && !g.horde && !g.invOpen && !g.isSpectating?.() && !this.mine() ? this.pick() : "";}
    if(this.target)this.seen={id:this.target,at:now};
    const aim=!g.me.hostage && this.target && g.npcs.get(this.target);
    this.mark.visible=!!aim;
    if(aim){
      this.mark.position.copy(aim.char.root.position).y+=2.12+Math.sin(now*.006)*.04;this.mark.rotation.y=now*.002;
      hint=keyLabel(this.bind)+" · Saisir le passant"+(hint?"   /   "+hint:"");
    }
    if(this.last!==hint){this.last=hint;this.hint.textContent=hint;}
  }
  dispose(){this.hint.remove();this.root.removeFromParent();this.root.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});}
}
