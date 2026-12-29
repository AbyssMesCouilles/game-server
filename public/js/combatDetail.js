import * as T from "three";
import {audio} from "./audio.js";
import {uploadSpan} from "./spriteBatch.js";

const tint=new T.Color();
const UP=new T.Vector3(0,1,0);
const v=new T.Vector3(), aim=new T.Vector3(), scale=new T.Vector3(), matrix=new T.Matrix4();
const rot=new T.Quaternion(), normal=new T.Quaternion(), euler=new T.Euler();
const palettes={wood:0x6b351b,glass:0xc2efff,metal:0xadb6bf,concrete:0x3d3b39,asphalt:0x373138};
const rebound={wood:.21,metal:.57,glass:.44,concrete:.39,asphalt:.28};

// Deux lots bornés, sans rigid bodies ni détection de contacts entre débris.
export class CombatDetail {
  constructor(g){this.g=g;this.time=0;this.next=0;this.marks=[];this.scraps=[];this.nextTalk=0;
    // Déclarer les couleurs dès le chargement. Le premier tir ne doit pas
    // déclencher deux compilations (lot sans couleur, puis avec couleurs).
    if(!g.fx.bare)this.debris=this.batch(36);
    this.ink=this.batch(420);
  }
  batch(n){
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),n);
    mesh.setColorAt(0,tint);mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    this.g.scene.add(mesh);return mesh;
  }
  place(b,i,position,w,h,d,c){
    matrix.compose(position, rot, scale.set(w,h,d));
    b.setMatrixAt(i,matrix);
    if(c!==undefined)b.setColorAt(i,tint.set(c));
  }
  finish(b,count,first,last,colorStart=first,colorEnd=last){
    b.count=count;b.visible=!!count;
    uploadSpan(b.instanceMatrix,first,last,true);
    uploadSpan(b.instanceColor,colorStart,colorEnd,true);
  }
  nearby(p){return p.distanceToSquared(this.g.pos)<(this.g.fx.lite?100:650)}
  ground(p){
    let y=p.y<0?-4.5:0,mat="asphalt";
    for(const b of this.g.colliders(p.x,p.z,2)){
      if(b.disabled || b.max.y>p.y || b.max.y<y || p.x<b.min.x || p.x>b.max.x || p.z<b.min.z || p.z>b.max.z)continue;
      y=b.max.y;mat=b.mat;
    }
    return {y,bounce:rebound[mat]||.32};
  }
  eject(p,mag=false){
    if(!p || this.g.fx.bare || !this.nearby(p) || (!mag&&this.g.fx.lite&&this.time<this.lastShell))return;
    if(!mag)this.lastShell=this.time+.106;
    const a=Math.random()*6.28,s=mag?.68:1.95,at=p.clone();at.y+=mag?-.08:.05;
    if(this.scraps.length>=(this.g.fx.lite?10:36))this.scraps.shift();
    this.scraps.push({at,mag,t:0,speed:new T.Vector3(Math.sin(a)*s,mag?-.3:1.55,Math.cos(a)*s),...this.ground(p)});
  }
  mark(p,mat,id){
    if(!id && (this.g.fx.bare || !this.nearby(p) || !palettes[mat]))return;
    const n=new T.Vector3(0,1,0);
    let best=.06;
    const pane=id&&this.g.world.props.get(id);
    for(const b of pane?[pane.collider]:this.g.colliders(p.x,p.z,2)){
      if(b.disabled || p.x<b.min.x-.06 || p.x>b.max.x+.06 || p.z<b.min.z-.06 || p.z>b.max.z+.06 || p.y<b.min.y-.06 || p.y>b.max.y+.06)continue;
      for(const k of ["x","y","z"])for(const sign of [-1,1]){
        const d=Math.abs(p[k]-(sign<0?b.min:b.max)[k]);
        if(d<best){best=d;n.set(0,0,0);n[k]=sign}
      }
    }
    if(id)this.clear(id);
    const cap=this.g.fx.lite?16:60;
    if(this.marks.length>=cap){const j=this.marks.findIndex(e=>!e.id);if(!id && j<0)return;this.marks.splice(Math.max(0,j),1)}
    this.marks.push({p:p.clone().addScaledVector(n,.008),n,id,mat,angle:Math.random()*6.28,end:id?Infinity:this.time+13,slot:-1,count:id?7:mat==="wood"?3:4});
    this.dirty=true;
  }
  clear(id){
    const i=this.marks.findIndex(m=>m.id===id);if(i!==-1){this.marks.splice(i,1);this.dirty=true}
  }
  paint(){
    // Les impacts sont fixes. Un ajout ne recalcule que ses propres éclats.
    // Après expiration, déplacer les copies existantes vers la gauche en
    // conservant l'ordre exact, même quand les fissures sont intercalées.
    const b=this.ink, matrices=b.instanceMatrix.array, colors=b.instanceColor.array;
    let i=0, first=Infinity;
    for(const mark of this.marks){
      const from=mark.slot, size=mark.count;
      if(from===i){i+=size;continue}
      first=Math.min(first,i);mark.slot=i;
      if(from>=0){
        matrices.copyWithin(i*16,from*16,(from+size)*16);
        colors.copyWithin(i*3,from*3,(from+size)*3);
        i+=size;continue;
      }
      const {p,n,mat,angle,id}=mark;
      normal.setFromUnitVectors(UP,n);
      rot.setFromAxisAngle(UP,angle).premultiply(normal);
      this.place(b,i++,p,.067,.006,.056,0x1c1816);
      const count=size-1;
      for(let j=0;j<count;j++){
        const a=angle+(j+.2*Math.sin(3*j))*6.28/count, l=id?.13+.086*(j%3):mat==="wood"?.079:.032;
        rot.setFromAxisAngle(UP,a).premultiply(normal);
        v.set(0,0,.031+l*.5).applyQuaternion(rot).add(p);
        this.place(b,i++,v,id?.013:.017,.005,l,palettes[mat]);
      }
    }
    this.finish(b,i,first,i);this.dirty=false;
  }
  pane(m){
    const p=this.g.world.props.get(m.id);if(!p)return;
    const at=new T.Vector3(m.x,m.y,m.z);
    if(m.broken){
      this.clear(m.id);this.g.world.setProp(m.id,false);
      this.g.fx.debris(this.g.center(p.collider),p.collider.max.clone().sub(p.collider.min),p.mat,at,9,7);
    }else this.mark(at,"glass",m.id);
    audio.play("pane",{...this.g.spatial(at),broken:m.broken});
  }
  blast(at){
    const shield=c=>{if(c.root.position.distanceToSquared(at)<68){c.coverEyes=performance.now()+650;c.setMood("scared",.61)}};
    shield(this.g.me);for(const r of this.g.remotes.values())shield(r.char);
  }
  tick(dt){
    this.time+=dt;
    if(this.time>=this.next){
      this.next=this.time+.052;
      const g=this.g;
      if(g.me.held && g.st?.mag){
        aim.set(0,0,1).applyQuaternion(g.me.root.quaternion);v.copy(g.pos);v.y+=g.prone?.48:g.crouching?1:1.34;
        const hit=g.world.raycast(v,aim,1.15);
        g.me.wallTarget=hit==null?0:Math.max(0,Math.min(1,(1.14-hit)*1.9));
      }else g.me.wallTarget=0;
      if(this.time>this.nextTalk){
        this.nextTalk=this.time+.42;
        for(const o of g.npcs?.values()||[])if(!o.state.dead && o.char.root.position.distanceToSquared(g.pos)<13){
          audio.play("mumble",g.spatial(o.char.root.position));o.char.setMood("talk",1);
          this.nextTalk=this.time+2.3+Math.random()*1.4;break;
        }
      }
      for(let j=this.marks.length-1;j>=0;j--)if(this.marks[j].end<this.time){this.marks.splice(j,1);this.dirty=true}
      if(this.dirty)this.paint();
    }
    if(!this.scraps.length || (this.acc=(this.acc||0)+dt)<1/90)return;
    const step=Math.min(.041,this.acc);this.acc=0;
    let i=0, first=Infinity, last=0, colorStart=Infinity, colorEnd=0;
    for(let j=this.scraps.length-1;j>=0;j--){
      const b=this.scraps[j],p=b.at,w=b.speed,mag=b.mag;b.t+=step;
      if(b.t>2.6){this.scraps.splice(j,1);continue}
      const floor=b.y+(mag?.024:.011);
      const moved=b.slot!==i;
      if(b.rest && !moved){i++;continue}
      if(!b.rest){
        w.y-=12*step;p.addScaledVector(w,step);
        if(p.y<floor){p.y=floor;w.y*=-b.bounce;w.x*=.55;w.z*=.55;if(w.y<.42)b.rest=true}
      }
      const t=b.rest?0:b.t*12;
      rot.setFromEuler(euler.set(t,t*.65,t*.26));
      first=Math.min(first,i);last=i+1;
      if(moved){colorStart=Math.min(colorStart,i);colorEnd=last;b.slot=i}
      this.place(this.debris,i++,p,mag?.064:.019,mag?.036:.021,mag?.17:.058,moved?(mag?0x383d48:0xdda53b):undefined);
    }
    this.finish(this.debris,i,first,last,colorStart,colorEnd);
  }
  dispose(){for(const b of [this.ink,this.debris])if(b){b.removeFromParent();b.geometry.dispose();b.material.dispose();b.dispose()}}
}
