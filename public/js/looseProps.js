import * as T from "three";
import PL from "../../shared/planche.js";
import { audio } from "./audio.js";

// Les images mobiles ont toutes la même planche. Trois dessins au plus par
// salle, aucune écriture de sommet tant que les objets sont immobiles.
export class LooseDecor {
  constructor(g) {
    this.g=g; this.list=g.world.map.loose||[]; this.live=new Map(); this.pending=new Set(); this.fallen=[];
    this.meshes=[]; this.parts=[]; this.tmp=new T.Object3D(); this.v=new T.Vector3();
    this.sphere=new T.Sphere(new T.Vector3(),1.3);
    g.room.onMessage("loose",m=>this.receive(m));
    if(!this.list.length)return;
    const photos=this.list.filter(b=>b.kind==="frame"||b.kind==="pc").length;
    const cups=this.list.filter(b=>b.kind==="cup").length;
    this.mat=new T.MeshStandardMaterial({roughness:.55,metalness:.15});
    const add=o=>{ o.frustumCulled=false; g.scene.add(o); this.meshes.push(o);return o; };
    if(cups)this.cups=add(new T.InstancedMesh(new T.CylinderGeometry(.5,.38,1,9),this.mat,cups));
    if(photos) {
      this.frames=add(new T.InstancedMesh(new T.BoxGeometry(),this.mat,photos));
      const geo=new T.BufferGeometry(),ix=[];
      this.pos=new T.BufferAttribute(new Float32Array(photos*12),3).setUsage(T.DynamicDrawUsage);
      const uv=new T.BufferAttribute(new Float32Array(photos*8),2);
      let i=0;
      for(const b of this.list)if(b.kind==="frame"||b.kind==="pc"){
        const t=PL.TUILES[b.img]||PL.TUILES.uni;
        for(let j=0;j<4;j++)uv.setXY(i+j,(t.x+(j===1||j===2?t.w:0))/PL.L,1-(t.y+(j<2?t.h:0))/PL.H);
        ix.push(i,i+1,i+2,i,i+2,i+3);i+=4;
      }
      geo.setIndex(ix);geo.setAttribute("position",this.pos);geo.setAttribute("uv",uv);
      this.atlas=new T.MeshBasicMaterial({map:g.world.artSheet,side:T.DoubleSide,alphaTest:.35});
      add(new T.Mesh(geo,this.atlas));
    }
    const col=new T.Color(); let c=0,f=0;
    this.list.forEach((b,id)=>{
      if(b.kind==="vend")return;
      const cup=b.kind==="cup", group=cup?this.cups:this.frames,index=cup?c++:f++;
      group.setColorAt(index,col.set(cup?"#"+(b.color||"ebe8d3"):b.kind==="pc"?0x222637:0x744126));
      this.parts[id]={b,cup,group,index};
      this.place(id,null,0);
    });
    // Ultra performance : dessinés avec les autres petits objets de la carte (plain.js)
    this.sansLot=g.world.plain?.avec?.([this.cups,this.frames]);
  }
  place(id,m,t) {
    const {b,cup,group,index}=this.parts[id], o=this.tmp;
    const f=m?Math.min(1,t/.82):0, r=1-(1-f)**2;
    const y=m?m.y+(cup ? b.w*.52:b.d*.56):b.y;
    o.position.set(m?b.x+(m.x-b.x)*r:b.x,b.y+(y-b.y)*Math.min(1,f*f*1.9)+Math.sin(f*Math.PI)*.13,m?b.z+(m.z-b.z)*r:b.z);
    if(f>.73 && f<1)o.position.y+=Math.abs(Math.sin((f-.73)*18))*.088*(1-f)/.27;
    o.rotation.set(-r*Math.PI/2-Math.sin(f*6.28)*.15,b.angle+r*(id%2?-.26:.21),cup?f*6.283:0,"YXZ");
    o.scale.set(b.w*(cup?1:1.075),b.h*(cup?1:1.096),b.d);
    o.updateMatrix(); group.setMatrixAt(index,o.matrix);group.instanceMatrix.needsUpdate=true;
    if(!cup) {
      for(let j=0;j<4;j++){
        const v=this.v.set(j===1||j===2?.466:-.466,j<2?-.456:.456,.522).applyMatrix4(o.matrix);
        this.pos.setXYZ(index*4+j,v.x,v.y,v.z);
      }
      this.pos.needsUpdate=true;
    }
  }
  receive(m) {
    if(this.disposed)return;
    if(m.past) {for(const e of m.past) if(this.parts[e.id]){this.fallen[e.id]=e;this.place(e.id,e,1);} return;}
    if(m.reset) {
      this.live.clear(); this.pending.clear(); this.fallen.length=0;
      this.parts.forEach((_,id)=>this.place(id,null,0));return;
    }
    if(m.restore!=null) {this.pending.add(m.restore);return;}
    const b=this.list[m.vend??m.id]; if(!b)return;
    const p=this.v.set(b.x,b.y,b.z);
    if(m.vend!=null) {
      audio.play(m.gift?"fizz":"equip",{...this.g.spatial(p),vol:m.gift?1.25:.37});
      if(m.gift)this.g.fx.dust(p,5,0x77eefe,.32);return;
    }
    this.pending.delete(m.id);this.fallen[m.id]=m;this.live.set(m.id,{m,t:0});
    audio.play("land",{...this.g.spatial(p),mat:b.kind==="frame"?"wood":"metal",k:.3,vol:.55});
  }
  inView(b) {
    const s=this.sphere,p=this.g.camera.position;
    s.center.set(b.x,b.y,b.z);
    const d=p.distanceTo(s.center);
    return d<15 || (this.g.frustum.intersectsSphere(s) && this.g.world.raycast(p,this.v.subVectors(s.center,p).normalize(),d-.4,null,true)==null);
  }
  update(dt) {
    for(const [id,a] of this.live) {
      a.t+=dt;this.place(id,a.m,a.t); if(a.t>=.82)this.live.delete(id);
    }
    // Dernier garde-fou pour la caméra libre et le mode spectateur.
    if(this.pending.size && this.g.frame%15===0)for(const id of this.pending){
      const b=this.list[id], drop=this.fallen[id];
      if(!b || !this.parts[id]){this.pending.delete(id);continue;}
      if(this.inView(b) || (drop && this.inView(drop)))continue;
      this.fallen[id]=null;
      this.place(id,null,0);this.pending.delete(id);
    }
  }
  dispose() {
    this.disposed=true;this.sansLot?.();
    for(const o of this.meshes){o.removeFromParent();o.dispose?.();o.geometry.dispose();}
    this.mat?.dispose();this.atlas?.dispose();
  }
}
