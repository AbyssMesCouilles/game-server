import * as T from "three";
import S from "../../shared/stats.js";
import {uploadSpan} from "./spriteBatch.js";

const axis=new T.Vector3(), point=new T.Vector3(), local=new T.Matrix4();
const red=new T.Color(0x3a0501), orange=new T.Color(0xb8330a), tint=new T.Color();
const dust={wood:0xc29b70,metal:0x939ba1,glass:0xb7d6df,concrete:0xbfb6a7,asphalt:0x898482};
const MAX=32;
// rayon de la bouche par rapport à un fusil d'assaut
const GROS={hmg:1.8,minigun:3.55,autoshotgun:1.72,drumshot:1.72,lmg:1.25,uzi:.75};
/** Gaine lumineuse : chaude au bout, éteinte vers l'arrière. */
function gaine(){
  const g=new T.CylinderGeometry(.0146,.0142,.13,12,4,true).rotateX(Math.PI/2),p=g.attributes.position,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const k=(p.getZ(i)+.065)/.13;c.fill(k*k,i*3,i*3+3)}
  return g.setAttribute("color",new T.BufferAttribute(c,3));
}

export class CanonChaud {
  constructor(g){
    this.g=g;this.active=[];this.free=[];this.hot=[];this.spare=[];
    const b=this.mesh=new T.InstancedMesh(gaine(),
      new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),MAX);
    b.setColorAt(0,red);b.count=0;b.frustumCulled=false;
    b.instanceMatrix.setUsage(T.DynamicDrawUsage);b.instanceColor.setUsage(T.DynamicDrawUsage);
    g.scene.add(b);
  }
  get high(){const f=this.g.fx;return !f.lite&&!f.bare&&!f.tiny&&!f.off}
  puff(p,color,size,life,opacity,smoke=false){
    const f=this.g.fx;
    if(this.active.length>=192 || !f.sprite)return;
    const a=this.free.pop()||{speed:new T.Vector3()};
    const s=a.s=smoke?f.sprite(f.tex.smoke,color):f.sprite(f.tex.fire,color,T.AdditiveBlending);
    s.position.copy(p);s.scale.setScalar(size);s.material.opacity=opacity;
    a.speed.set(0,0,0);a.size=size;a.life=life;a.t=0;a.opacity=opacity;a.smoke=smoke;
    this.active.push(a);return a;
  }
  impact(p,n,mat){
    if(!this.high)return;
    for(let i=0;i<3;i++){
      const a=this.puff(p,dust[mat],.085+.045*i,.34+.09*i,mat==="glass"||mat==="metal"?.18:.36,true);
      if(!a)break;
      a.speed.randomDirection().multiplyScalar(.24).addScaledVector(n,.42+Math.random()*.56);
      a.s.material.rotation=Math.random()*6.28;
    }
  }
  shot(from,to,silent,kind,ch){
    const d=S.def(kind);
    if(ch && d?.auto && ch.weapon===kind){
      // Le recul historique ajoute sa propre chaleur avant ou après ce tir.
      ch.heat=0;
      if(ch.tips)ch.coolBarrel();
    }
    if(!d || kind.startsWith("s1_") || !(d.arch==="hitscan" || kind==="ricochet" || kind==="grenadelauncher" || kind==="flaregun"))return false;
    const gun=ch?.weapon===kind && (ch.dualSide && ch.held2?.visible?ch.held2:ch.held);
    if(d.auto && gun?.userData.muzzle && this.high){
      let h=this.hot.find(x=>x.gun===gun);
      if(!h && this.hot.length<MAX){
        h=this.spare.pop()||{};h.gun=gun;h.ch=ch;h.heat=0;h.silent=silent;this.hot.push(h);
      }
      if(h){
        h.heat=Math.min(1,h.heat+.05);h.pause=0;h.next=.22;h.smoke=h.heat>.68;
      }
    }
    const size=(silent?.09:d.pellets>1?.5:d.cat==="smg"?.29:d.cat==="pistol"?.22:.35)*(.85+.3*Math.random());
    if(!silent)this.g.fx.flash(from,0xffac54,size*32,.055);
    this.puff(from,0xfff9ee,size*.58,.055,2.5);
    if(silent||!this.high)return true;
    if(to)axis.subVectors(to,from).normalize();
    else if(gun)gun.getWorldDirection(axis);
    else axis.set(0,0,0);
    const phase=Math.random()*Math.PI;
    for(let i=0;i<3;i++){
      point.copy(from).addScaledVector(axis,size*Math.random()*.14);
      const a=this.puff(point,0xffba65,size*(.55+Math.random()*.64),.034+Math.random()*.012,1.3);
      if(a){a.s.scale.y=size*(.065+Math.random()*.1);a.s.material.rotation=phase+i*1.04+.45*Math.random()}
    }
    for(let i=1;i<=5;i++){
      point.copy(from).addScaledVector(axis,size*.115*i);
      this.puff(point,i<3?0xffedbc:0xff842d,size*(.49-i*.067),.064-.005*i,1.35-i*.15);
    }
    return true;
  }
  tick(dt){
    const high=this.high,b=this.mesh;
    for(let i=this.active.length-1;i>=0;i--){
      const a=this.active[i],k=(a.t+=dt)/a.life,s=a.s;
      if(k>=1 || (a.smoke&&!high)){
        s.removeFromParent();a.s=null;this.free.push(a);
        this.active[i]=this.active[this.active.length-1];this.active.pop();continue;
      }
      s.material.opacity=a.opacity*(1-k)**2;
      if(a.smoke){
        s.position.addScaledVector(a.speed,dt);s.scale.setScalar(a.size*(1+3*k));
      }
    }
    let count=0;
    for(let i=this.hot.length-1;i>=0;i--){
      const h=this.hot[i],{gun,ch}=h;
      h.pause+=dt;h.heat=Math.max(0,h.heat-.19*dt);
      if(!high || !h.heat || !gun.parent || (gun!==ch.held && gun!==ch.held2)){
        this.release(i);continue;
      }
      if(!gun.visible || !ch.root.visible || h.heat<=.27)continue;
      gun.updateWorldMatrix(true,false);
      const p=gun.userData.muzzle;
      const r=(GROS[ch.weapon]||1)*(h.silent?1.4:1);
      local.makeScale(r,r,1).setPosition(p.x,p.y,p.z-.066).premultiply(gun.matrixWorld);
      b.setMatrixAt(count,local);
      const k=(h.heat-.27)/.73;
      b.setColorAt(count++,tint.copy(red).lerp(orange,k*k).multiplyScalar(Math.min(1,k*4)));
      if(h.smoke && h.pause>=h.next && h.pause<.86){
        h.next+=.09;
        const a=this.puff(point.copy(p).applyMatrix4(gun.matrixWorld),0xc8c6be,.043,.67,.23,true);
        if(a)a.speed.set(Math.random()*.12-.06,.39,Math.random()*.1-.05);
      }
    }
    b.count=count;b.visible=!!count;
    if(count){uploadSpan(b.instanceMatrix,0,count);uploadSpan(b.instanceColor,0,count)}
  }
  release(i){
    const h=this.hot[i];h.ch=h.gun=null;this.spare.push(h);
    this.hot[i]=this.hot[this.hot.length-1];this.hot.pop();
  }
  reset(){
    for(const a of this.active){a.s.removeFromParent();a.s=null;this.free.push(a)}
    while(this.hot.length)this.release(this.hot.length-1);
    this.active.length=this.mesh.count=0;
  }
  dispose(){
    this.reset();this.free.length=this.spare.length=0;
    const b=this.mesh;b.removeFromParent();b.geometry.dispose();b.material.dispose();b.dispose();
  }
}
