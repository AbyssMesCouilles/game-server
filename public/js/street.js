import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import rules from "../../shared/street.js";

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
    if(c==="KeyL" && !g.horde)g.room.send("hostage");
    if(c==="KeyJ" && this.gate && !this.zip)g.room.send("course");
    if(c==="KeyY" && this.near && !this.zip && !g.me.hostage && !this.run){
      this.zip=this.near;this.t=0;return true;
    }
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
      } else if(g.me.hostage)hint="L · Relâcher le passant";
      else if(this.zip)hint="Saut · Lâcher la tyrolienne";
      else if(this.near)hint="Y · Tyrolienne";
      else if(this.gate && p.distanceToSquared(this.gate.position)<8.8)hint="J · Défi "+(g.skating?"skate":"jetpack")+" des amis";
      else if(!g.skating && performance.now()>(this.check||0)){
        this.check=performance.now()+160;this.person=false;
        for(const o of g.npcs.values())if(!o.state.dead && o.state.anim==="walk" && p.distanceToSquared(o.target)<5.6){this.person=true;break;}
      }
      if(!hint && this.person && !g.skating)hint="L · Saisir le passant";
    }
    if(this.last!==hint){this.last=hint;this.hint.textContent=hint;}
  }
  dispose(){this.hint.remove();this.root.removeFromParent();this.root.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});}
}
