import * as T from "three";
import {audio} from "./audio.js";
import {uploadSpan} from "./spriteBatch.js";
import {CanonChaud} from "./canonChaud.js";

const tint=new T.Color();
const Z=new T.Vector3(0,0,1);
const v=new T.Vector3(), aim=new T.Vector3(), scale=new T.Vector3(), matrix=new T.Matrix4();
const rot=new T.Quaternion(), normal=new T.Quaternion(), euler=new T.Euler();
const palettes={wood:0xa9794c,glass:0xc2efff,metal:0x9aa1a5,concrete:0x8a857b,asphalt:0x66615c};
const rebound={wood:.21,metal:.57,glass:.44,concrete:.39,asphalt:.28};

function decal(){
  const canvas=document.createElement("canvas");canvas.width=canvas.height=128;
  const ctx=canvas.getContext("2d"),g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,"#fff");g.addColorStop(.48,"#fff");g.addColorStop(.61,"#ffffffbb");
  g.addColorStop(.72,"#ffffff33");g.addColorStop(1,"#ffffff00");
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  for(let i=0;i<105;i++){
    const a=Math.random()*6.28,r=29+Math.random()*28;
    ctx.fillStyle=i%3?"#ffffff88":"#45403c55";
    ctx.fillRect(62+r*Math.cos(a),62+r*Math.sin(a),2+Math.random()*6,2+Math.random()*5);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
}

export class CombatDetail {
  constructor(g){this.g=g;this.time=0;this.next=0;this.marks=[];this.scraps=[];this.nextTalk=0;
    // Déclarer les couleurs dès le chargement. Le premier tir ne doit pas
    // déclencher deux compilations (lot sans couleur, puis avec couleurs).
    if(!g.fx.bare)this.debris=this.batch(36);
    this.canon=g.fx.canon=new CanonChaud(g);
    this.ink=this.batch(420,new T.PlaneGeometry(),decal());
    this.alpha=new T.InstancedBufferAttribute(new Float32Array(420*4).fill(1),4).setUsage(T.DynamicDrawUsage);
    this.ink.geometry.setAttribute("color",this.alpha);
  }
  batch(n,geo=new T.BoxGeometry(),mat=new T.MeshBasicMaterial()){
    const mesh=new T.InstancedMesh(geo,mat,n);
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
    if(!id && (!this.canon.high || !this.nearby(p) || !palettes[mat]))return;
    const n=new T.Vector3(0,1,0);
    let best=.06,face=null,axis;
    const pane=id&&this.g.world.props.get(id);
    for(const b of pane?[pane.collider]:this.g.colliders(p.x,p.z,2)){
      if(b.disabled || p.x<b.min.x-.06 || p.x>b.max.x+.06 || p.z<b.min.z-.06 || p.z>b.max.z+.06 || p.y<b.min.y-.06 || p.y>b.max.y+.06)continue;
      for(const k of ["x","y","z"])for(const sign of [-1,1]){
        const d=Math.abs(p[k]-(sign<0?b.min:b.max)[k]);
        if(d<best){best=d;n.set(0,0,0);n[k]=sign;face=b;axis=k}
      }
    }
    if(id)this.clear(id);
    const at=p.clone().addScaledVector(n,.003);
    if(face)at[axis]=(n[axis]>0?face.max:face.min)[axis]+.003*n[axis];
    this.canon.impact(at,n,mat);
    const cap=this.g.fx.lite?16:60;
    if(this.marks.length>=cap){const j=this.marks.findIndex(e=>!e.id);if(!id && j<0)return;this.marks.splice(Math.max(0,j),1)}
    this.marks.push({p:at,n,id,face,mat,angle:Math.random()*6.28,end:id&&!this.canon.high?Infinity:this.time+14,slot:-1,count:id?7:mat==="wood"?3:4});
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
        this.alpha.array.copyWithin(i*4,from*4,(from+size)*4);
        i+=size;continue;
      }
      const {p,n,mat,angle,id}=mark;
      this.alpha.array.fill(1,i*4,(i+size)*4);
      normal.setFromUnitVectors(Z,n);
      rot.setFromAxisAngle(Z,angle).premultiply(normal);
      this.place(b,i++,p,id?.094:.056,id?.084:.05,1,0x171412);
      const count=size-1;
      for(let j=0;j<count;j++){
        const a=angle+(j+.2*Math.sin(3*j))*6.28/count,l=id?.17+.09*(j%3):mat==="wood"?.062:.024;
        rot.setFromAxisAngle(Z,a).premultiply(normal);
        v.set(0,(id?.028:.016)+l*.32,0).applyQuaternion(rot).add(p);
        this.place(b,i++,v,id?.009:mat==="wood"?.012:.028,l,1,palettes[mat]);
      }
    }
    uploadSpan(this.alpha,first,i,true);
    this.finish(b,i,first,i);this.dirty=false;
  }
  fade(){
    let first=Infinity,last=0;
    for(let i=0;i<this.marks.length;i++){
      const m=this.marks[i],left=m.end-this.time;
      if(left>=2)continue;
      const k=Math.max(0,left*.5),end=m.slot+m.count;
      for(let j=m.slot;j<end;j++)this.alpha.setW(j,k*k*(3-2*k));
      first=Math.min(first,m.slot);last=end;
    }
    uploadSpan(this.alpha,first,last,true);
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
    this.canon.tick(dt);
    if(this.time>=this.next){
      this.next=this.time+.052;
      const g=this.g;
      if(g.me.held && g.st?.mag){
        aim.set(0,0,1).applyQuaternion(g.me.root.quaternion);v.copy(g.pos);v.y+=g.prone?.48:g.crouching?1:1.34;
        const hit=g.world.raycast(v,aim,1.15);
        g.me.wallTarget=hit==null?0:Math.max(0,Math.min(1,(1.14-hit)*1.9));
      }else g.me.wallTarget=0;
      if(this.time>this.nextTalk && g.npcs?.size){
        this.nextTalk=this.time+.42;
        for(const o of g.npcs.values())if(!o.state.dead && o.char.root.position.distanceToSquared(g.pos)<13){
          audio.play("mumble",g.spatial(o.char.root.position));o.char.setMood("talk",1);
          this.nextTalk=this.time+2.3+Math.random()*1.4;break;
        }
      }
      for(let j=this.marks.length-1;j>=0;j--){
        const m=this.marks[j];
        if(m.end<=this.time || m.face?.disabled || (!m.id&&!this.canon.high)){this.marks.splice(j,1);this.dirty=true}
      }
      if(this.dirty)this.paint();
    }
    if(this.marks.length && !this.dirty)this.fade();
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
  dispose(){
    this.canon.dispose();this.g.fx.canon=null;this.marks.length=this.scraps.length=0;
    this.ink.material.map.dispose();
    for(const b of [this.ink,this.debris])if(b){b.removeFromParent();b.geometry.dispose();b.material.dispose();b.dispose()}
  }
}
