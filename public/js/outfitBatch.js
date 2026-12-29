import * as T from "three";
import { SoftSkeleton, fingerNodes } from "./rig.js";

// Un patron contient uniquement la géométrie, les paramètres des matières et
// les repères locaux. Il ne retient ni l'avatar, ni ses os, ni sa scène.
const accessories = new Map();
const surfaceKey = m => [
  m.type,m.side,m.transparent,m.opacity,m.depthWrite,m.roughness,m.metalness,
  m.emissive?.getHex(),m.emissiveIntensity,m.map?.uuid,m.emissiveMap?.uuid
].join("|");

// Les faces d'une boîte ont chacune leurs normales et leurs UV. En revanche,
// les deux triangles d'une case partagent les mêmes quatre sommets.
export class SoftBox extends T.BoxGeometry {
  constructor(w,h,d,segments=1,radius=.04) {
    const segmentsPerSide = 1+Math.min(2,segments)*2;
    super(w,h,d,segmentsPerSide,segmentsPerSide,segmentsPerSide);
    const {position:p,normal:n}=this.attributes;
    const r=Math.min(radius,w/2,h/2,d/2);
    const offset=(v,l)=>{
      const k=Math.round((Math.abs(v)/l+.5)*segmentsPerSide)-segmentsPerSide;
      return Math.sign(v)*(l/2+r*k/((segmentsPerSide-1)/2));
    };
    const nearest=(v,l)=>Math.max(r-l/2,Math.min(l/2-r,v));
    for(let i=0;i<p.count;i++){
      const x=offset(p.getX(i),w),y=offset(p.getY(i),h),z=offset(p.getZ(i),d);
      const u=nearest(x,w),v=nearest(y,h),a=nearest(z,d);
      const l=Math.hypot(x-u,y-v,z-a)||1;
      p.setXYZ(i,u+(x-u)*r/l,v+(y-v)*r/l,a+(z-a)*r/l);
      n.setXYZ(i,(x-u)/l,(y-v)/l,(z-a)/l);
    }
    this.clearGroups();
  }
}

// Les morceaux entrent déjà dans le repère de leur os. L'indexation est
// conservée même en présence d'une seule pièce triangulée sans index.
function combine(list,refs) {
  let count=0, indices=0, shadows=false;
  for(const m of list) {
    const g=m.geometry,n=g.attributes.position.count;
    count+=n;indices+=g.index?.count??n;shadows ||= m.castShadow;
  }
  const pos=new Float32Array(count*3), nrm=new Float32Array(count*3);
  const col=new Uint16Array(count*3), uv=refs ? new Float32Array(count*2) : null;
  const skin=refs ? new Uint8Array(count*4) : null, weight=refs ? new Uint8Array(count*4) : null;
  const tri=count<65535 ? new Uint16Array(indices) : new Uint32Array(indices);
  let first=0,t=0;
  for(const m of list) {
    m.updateMatrix();
    const g=m.geometry;
    const {position:p,normal:n,uv:u,color:c}=g.attributes;
    const b=refs?.get(m.parent)??0, color=m.material.color;
    const matrix=m.matrix.elements, normal=new T.Matrix3().getNormalMatrix(m.matrix).elements;
    for(let i=0;i<p.count;i++) {
      const j=first+i, t=j*3;
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      pos[t]=matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12];
      pos[t+1]=matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13];
      pos[t+2]=matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14];
      const a=n.getX(i),f=n.getY(i),h=n.getZ(i);
      const nx=normal[0]*a+normal[3]*f+normal[6]*h;
      const ny=normal[1]*a+normal[4]*f+normal[7]*h;
      const nz=normal[2]*a+normal[5]*f+normal[8]*h;
      const len=Math.hypot(nx,ny,nz)||1;
      nrm[t]=nx/len;nrm[t+1]=ny/len;nrm[t+2]=nz/len;
      col[t]=Math.min(65535,Math.round(color.r*(c?c.getX(i):1)*65535));
      col[t+1]=Math.min(65535,Math.round(color.g*(c?c.getY(i):1)*65535));
      col[t+2]=Math.min(65535,Math.round(color.b*(c?c.getZ(i):1)*65535));
      if(refs) {
        if(u){uv[2*j]=u.getX(i);uv[2*j+1]=u.getY(i)}
        skin[4*j]=b;weight[4*j]=255;
      }
    }
    if(g.index)for(const i of g.index.array)tri[t++]=first+i;
    else for(let i=0;i<p.count;i++)tri[t++]=first+i;
    first+=p.count;
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.BufferAttribute(pos,3));
  g.setAttribute("normal",new T.BufferAttribute(nrm,3));
  g.setAttribute("color",new T.BufferAttribute(col,3,true));
  if(refs){
    g.setAttribute("uv",new T.BufferAttribute(uv,2));
    g.setAttribute("skinIndex",new T.BufferAttribute(skin,4));
    g.setAttribute("skinWeight",new T.BufferAttribute(weight,4,true));
  }
  g.setIndex(new T.BufferAttribute(tri,1));
  g.userData.shared=true;
  const src=list[0].material;
  const material=src.isMeshBasicMaterial && refs ? new T.MeshStandardMaterial({roughness:1,side:src.side}) : src.clone();
  material.vertexColors=true;material.color.set(0xffffff);
  return {geometry:g,material,shadows};
}

function batches(meshes,refs) {
  const groups=new Map(), oldMaterials=new Set();
  for(const m of meshes){
    const key=surfaceKey(m.material);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(m);
    oldMaterials.add(m.material);
  }
  const out=Array.from(groups.values(),list=>combine(list,refs));
  for(const m of meshes){m.removeFromParent();m.geometry.dispose()}
  for(const material of oldMaterials)if(!material.userData.shared)material.dispose();
  return out;
}

export function cachedAccessory(key) {
  return accessories.get(key)?.clone();
}
export function cacheAccessory(key,group) {
  // Les groupes d'accessoires sont rigides et n'ont qu'un repère (tête,
  // torse ou dos). Une copie garde son propre angle et partage les tampons.
  const out=new T.Group();out.userData.at=group.userData.at;
  for(const {geometry,material,shadows} of batches([...group.children])){
    material.userData.shared=true;
    const mesh=new T.Mesh(geometry,material);
    mesh.castShadow=shadows;out.add(mesh);
  }
  accessories.set(key,out);
  return out.clone();
}

// La face vit entièrement sur le squelette. La nouvelle instance aura ses
// propres pupilles, coins de bouche, variables d'expression et clignements.
export function compileOutfit(meshes,nodes,face,bones) {
  const refs=new Map(), lookup=new Map();
  for(const key in bones)lookup.set(bones[key],key);
  const parts=nodes.map((b,i)=>{
    const part={parent:lookup.get(b.parent),position:b.position.clone(),y0:b.userData.y0,base:b.userData.base?.clone()};
    lookup.set(b,i);
    return part;
  });
  const links=[];
  for(const m of meshes)if(!refs.has(m.parent)){
    refs.set(m.parent,links.length);links.push(lookup.get(m.parent));
  }
  const ids=arr=>arr.map(n=>lookup.get(n));
  const mouth=face?.mouth;
  const features=face && {
    s:face.s,eyes:ids(face.eyes),pupils:ids(face.pupils),brows:ids(face.brows),
    mouth:mouth && {
      p:lookup.get(mouth.p),mid:lookup.get(mouth.mid),teeth:lookup.get(mouth.teeth),
      corners:ids(mouth.corners),y0:mouth.y0,h:mouth.h
    }
  };
  const groups=batches(meshes,refs);
  for(const node of nodes)node.removeFromParent();
  return {parts,links,features,groups};
}

export function makeOutfit(pattern,bones){
  const root=bones.Hips.parent;
  const nodes=[],resolve=i=>typeof i==="number" ? nodes[i] : bones[i];
  for(const record of pattern.parts) {
    const b=new T.Bone();
    b.name="visage";b.position.copy(record.position);
    b.userData.y0=record.y0;
    if(record.base)b.userData.base=record.base;
    resolve(record.parent).add(b);nodes.push(b);
  }
  const f=pattern.features,m=f?.mouth;
  const face=f && {
    s:f.s,eyes:f.eyes.map(resolve),pupils:f.pupils.map(resolve),brows:f.brows.map(resolve),
    mouth:m && {p:resolve(m.p),mid:resolve(m.mid),teeth:resolve(m.teeth),corners:m.corners.map(resolve),y0:m.y0,h:m.h}
  };
  if(m)face.mouth.teeth.scale.setScalar(.0001);
  const soft=pattern.soft; // corps continu : articulations souples, matrices de repos du repère de coupe
  const skeleton=soft ? new SoftSkeleton([...soft.plain.map(n=>fingerNodes(bones)[n]),...nodes],soft.inverses,soft.joints)
    : new T.Skeleton(pattern.links.map(resolve),pattern.links.map(()=>new T.Matrix4()));
  const radius=1.74/(root.getWorldScale(new T.Vector3()).x||1);
  const sphere=new T.Sphere(bones.Hips.position.clone(),radius);
  const materials=[],meshes=[];
  for(const {geometry,material,shadows} of pattern.groups) {
    const local=material.clone();
    const mesh=new T.SkinnedMesh(geometry,local);
    mesh.castShadow=shadows;mesh.boundingSphere=sphere;
    mesh.bind(skeleton,new T.Matrix4());
    root.add(mesh);meshes.push(mesh);materials.push(local);
  }
  return {meshes,materials,nodes,face,skeleton,tailoredFeet:pattern.tailoredFeet,hands:soft ? fingerNodes(bones) : null};
}
