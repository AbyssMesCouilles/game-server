import * as T from "three";
import Rot from "../../shared/rotations.js";

// Une seule empreinte translucide pour la taille réelle et l'orientation.
// La partie centrale reste vide pour laisser lire le terrain et les joueurs.
const cache = new Map(), up = new T.Vector3(0,1,0);
const glass = new T.MeshBasicMaterial({color:0x7fffee, transparent:true, opacity:.81, depthWrite:false, side:T.DoubleSide, forceSinglePass:true});
function footprint(kind) {
  const shape=Rot.pads.has(kind)?kind:kind==="rot_mousse"?kind:"point";
  if (cache.has(shape)) return cache.get(shape);
  const xyz=[];
  const quad=(a,b,c,d)=>xyz.push(...a,...b,...c,...a,...c,...d);
  if (shape==="rot_mousse") {
    const r=Rot.foam.radius;
    for(const i of [-1,1]) {
      quad([-r,0,r*i],[r,0,r*i],[r,0,(r-.055)*i],[-r,0,(r-.055)*i]);
      quad([r*i,0,r],[r*i,0,-r],[(r-.055)*i,0,-r],[(r-.055)*i,0,r]);
      for(const j of [-1,1]) {
        quad([r*i,0,r*j],[(r-.09)*i,0,r*j],[(r-.09)*i,-Rot.foam.height,r*j],[r*i,-Rot.foam.height,r*j]);
      }
    }
  } else {
    const point=shape==="point";
    const cut=(i,r)=>[Math.sin(i*Math.PI/20)*r,0,Math.cos(i*Math.PI/20)*r];
    for(let i=0;i<40;i++) {
      if(point && i%10===0) continue;
      const r=point?.77:.936;
      quad(cut(i,1),cut(i+1,1),cut(i+1,r),cut(i,r));
    }
    if(shape==="rot_tremplin") {
      for (const j of [-.3,.1]) for(const i of [-1,1]) {
        quad([0,0,j+.37],[i*.43,0,j+.04],[i*.43,0,j-.09],[0,0,j+.24]);
      }
    } else {
      for(const i of [-1,1]) quad([-.055,0,i*.65],[.055,0,i*.65],[.055,0,i*.36],[-.055,0,i*.36]);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  cache.set(shape,geo);
  return geo;
}
export class RotationPreview {
  constructor(g) {
    this.g=g;
    const start=new T.Vector3(),dir=new T.Vector3(),out={};
    this.trace=(a,d,range)=>{
      const t=g.world.raycast(start.fromArray(a),dir.fromArray(d),range,out);
      if (d[1]<0 && a[1]>0) {
        const ground=-a[1]/d[1];
        if (ground<(t??range) && !g.world.inHole(a[0]+d[0]*ground,a[2]+d[2]*ground)) return {kind:"world",normal:[0,1,0],t:ground};
      }
      if(t==null) return {kind:"none"};
      const n=out.n;
      return {kind:out.c?.id?.[0]==="g"?"barrel":"world",normal:[n.x,n.y,n.z],t};
    };
    this.blocked=(a,b)=>{
      start.fromArray(a); dir.fromArray(b).sub(start);
      const l=dir.length();
      if(l<.1) return false;
      const hit=g.world.raycast(start,dir.multiplyScalar(1/l),l-.05);
      return hit!=null && hit>.05;
    };
    this.normal=new T.Vector3();
  }
  hide() {
    this.k=null;
    if (this.mesh) this.mesh.visible=false;
    this.error="";
  }
  aim(k,range,now) {
    if (this.k===k && now<this.next) return;
    this.k=k; this.next=now+32;
    const g=this.g, p=g.pos, h=g.horde, {start,base}=g.aimBasis();
    const area={limit:g.room.state.bounds||g.world.map.half||Infinity,metro:!!g.metro,circle:h&&!h.city?h.R():0,bench:h?.rotationBench()};
    const plan=Rot.plan(k,start.toArray(),base.toArray(),[p.x,p.y+1.24,p.z],range,this.trace,this.blocked,area);
    this.error=plan.error;
    if(this.error) { if(this.mesh)this.mesh.visible=false; return; }
    const geo=footprint(k);
    if(!this.mesh) {
      this.mesh=new T.Mesh(geo,glass);
      g.scene.add(this.mesh);
    }
    const m=this.mesh;
    m.geometry=geo; m.visible=true;
    m.position.fromArray(plan.b);
    if(k==="rot_mousse"||Rot.pads.has(k)) {
      m.rotation.set(0,k==="rot_mousse"?0:Math.atan2(base.x,base.z),0);
      m.scale.setScalar(1); m.position.y+=.036;
    } else {
      const n=this.normal.fromArray(plan.n);
      m.position.addScaledVector(n,.025);
      m.quaternion.setFromUnitVectors(up,n);
      m.scale.setScalar(Math.min(.35,.085+.009*m.position.distanceTo(start)));
    }
  }
  dispose() {this.mesh?.removeFromParent();}
}
