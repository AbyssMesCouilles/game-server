import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const {sin,cos,PI,exp,min,max,abs,pow} = Math, TAU = 2*PI;
export const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
export const clamp = x => Math.min(1,Math.max(0,x));
export const mix = (a,b,k) => a + (b-a)*k;
export const smooth = (a,b,t) => { const x=clamp((t-a)/(b-a)); return x*x*(3-2*x); };
export const bell = (t,center,width) => exp(-(((t-center)/width)**2));
export function dice(n=722) { return () => ((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296; }
export function put(parent,obj,x=0,y=0,z=0) { parent.add(obj); obj.position.set(x,y,z); return obj; }
export const group=(p,...pos)=>put(p,new T.Group(),...pos);
export const mat=(color,opts)=>new T.MeshStandardMaterial({color,roughness:.76,...opts});
export const ink=(color,opts)=>new T.MeshBasicMaterial({color,...opts});
export const mesh=(p,g,m,...pos)=>put(p,new T.Mesh(g,m),...pos);
export const box=(p,m,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
export function oval(p,m,x,y,z,w,h=w,d=w,detail=24) {
  const q=mesh(p,new T.SphereGeometry(1,detail,Math.ceil(detail*.7)),m,x,y,z); q.scale.set(w,h,d); return q;
}
export function beam(p,m,a,b,r,s=r,n=7){
  const q=mesh(p,new T.CylinderGeometry(s,r,a.distanceTo(b),n),m);
  q.quaternion.setFromUnitVectors(v(0,1),b.clone().sub(a).normalize());
  q.position.lerpVectors(a,b,.5); return q;
}
export function curve(p,m,points,r,steps=20){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(x=>v(...x))),steps,r,7,false),m);
}
export const hoop=(p,m,x,y,z,r,t)=>mesh(p,new T.TorusGeometry(r,t,6,48),m,x,y,z);
export function tex(w,h,draw){
  const canvas=document.createElement("canvas"); canvas.width=w; canvas.height=h;
  draw(canvas.getContext("2d"),w,h);
  const t=new T.CanvasTexture(canvas); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; return t;
}
export function halo() {
  return tex(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for (const [t,a] of [[0,1],[.12,.72],[.29,.36],[.55,.11],[1,0]]) g.addColorStop(t,"rgba(255,255,255,"+a+")");
    c.fillStyle=g; c.fillRect(0,0,128,128);
  });
}
export function glow(p,map,color,x,y,z,w,alpha=.6,h=w){
  const a=put(p,new T.Sprite(new T.SpriteMaterial({map,color,opacity:alpha,blending:T.AdditiveBlending,transparent:true,depthWrite:false})),x,y,z);
  a.scale.set(w,h,1); return a;
}
// Tous les éléments immobiles d'un décor partagent un dessin par matériau.
export function bake(g) {
  g.updateWorldMatrix(true,true);
  const inv=g.matrixWorld.clone().invert(), byMat=new Map();
  g.traverse(o=>{
    if(!o.isMesh) return;
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    if(!byMat.has(o.material)) byMat.set(o.material,[]);
    byMat.get(o.material).push(geo);
    o.geometry.dispose();
  });
  g.clear();
  for(const [m,ls] of byMat){
    const q=mesh(g,mergeGeometries(ls),m);
    q.receiveShadow=true;
    for(const geo of ls) geo.dispose();
  }
}
export function release(stage){
  const refs=new Set();
  stage.traverse(o=>{
    if(o.isInstancedMesh) o.dispose();
    if(o.geometry && !o.isSprite) refs.add(o.geometry);
    if(o.material) {
      refs.add(o.material);
      for(const t of Object.values(o.material)) if(t?.isTexture)refs.add(t);
    }
  });
  for(const r of refs) r.dispose();
}
