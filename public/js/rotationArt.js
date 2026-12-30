import * as T from "three";
import S from "../../shared/stats.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import Rot from "../../shared/rotations.js";

// Les mêmes silhouettes et codes couleur apparaissent en main, dans le sac et au sol.
const paths = {
  grappin:"M3 18h14l3 4 14-15m-8 0h9v9M9 18l-3 8M20 14l4-6",
  liane:"M7 22C31 26 5 0 5 13c0 10 19 13 20 0S37 3 36 10c-2 8-9 5-9 5",
  mur:"M26 3v21m6-21v21M10 5v9l10 3v4H4v-9m5 13h8",
  aile:"M2 18L20 4l18 14-12-2-6 9-6-9ZM20 5v19",
  fusee:"M2 8h10M5 14h11M2 20h10M14 21l9-7-9-7h9l12 7-12 7z",
  ressort:"M11 25h18L9 20l22-5-22-5 20-5H11",
  pilon:"M11 4h18v9h-5v6l-4 4-4-4v-6h-5zM2 20l6 5h24l6-5",
  surf:"M2 19l24-9q11-4 12 2L12 22zM12 23l-4 3m18-7-3 4",
  mousse:"M4 17h23v-6H4zM10 17l-3 8M16 10V5h-6v6M31 12a3 3 0 1 0 1-5M33 16a3 3 0 1 0 2 5",
  tremplin:"M3 24l27-7 6 7ZM16 15l5-11 4 8M21 4l-7 4",
  courant:"M3 24h34M6 16h18c10 0 12-12 5-12q-6 0-5 6M4 10h11c6 0 5-7 0-7",
  rail:"M4 7v17m32-21v17M4 15L36 5M20 11v8l-5 4m5-4 5 4"
};
const shapes = {}, materials = new Map();
function mat(color,lit=true) {
  const id = color + Number(lit)*0x1000000;
  if (!materials.has(id)) materials.set(id, lit ? new T.MeshStandardMaterial({color, metalness:.22,roughness:.42}) : new T.MeshBasicMaterial({color}));
  return materials.get(id);
}
function parts(g,k) {
  const color = parseInt(S.W[k].rotation.color,16), ink = mat(0x192535), trim = mat(0xe3f6ff), paint = mat(color), led = mat(color,false);
  const add = (shape,m,x,y,z,w,h,d,rx=0,ry=0,rz=0) => {
    const geo = shapes[shape] ||= shape==="box" ? new T.BoxGeometry() : shape==="cyl" ? new T.CylinderGeometry(.5,.5,1,12) : shape==="ring" ? new T.TorusGeometry(.47,.03,5,24) : new T.IcosahedronGeometry(.5,1);
    const o = new T.Mesh(geo,m); o.position.set(x,y,z); o.scale.set(w,h,d); o.rotation.set(rx,ry,rz); g.add(o); return o;
  };
  return {add,ink,trim,paint,led};
}
function held(g,k) {
  const {add,ink,trim,paint,led} = parts(g,k), long = S.W[k].hold === "2h";
  const end = long ? .38 : .19;
  add("box",ink,0,0,0,.052,.135,.056,.26);
  add("box",paint,0,.065,end*.38,.094,.088,end+.046);
  add("box",ink,0,.115,end*.41,.066,.018,end*.76);
  for (let i=-1;i<=1;i+=2) {
    add("box",led,i*.049,.06,.024,.006,.027,.067);
    add("box",trim,i*.049,.06,.043,.008,.024,.008);
  }
  switch(k) {
    case "rot_mousse":
      add("cyl",trim,0,.19,.10,.104,.15,.104);
      add("cyl",ink,0,.264,.10,.108,.025,.108);
      add("cyl",led,0,.19,.10,.105,.068,.105);
      add("cyl",ink,0,.065,end-.055,.132,.12,.132,Math.PI/2);
      add("ring",led,0,.065,end+.006,.119,.119,.15);
      for (let i=0;i<5;i++) add("ball",trim,.022*Math.sin(i*2),.07+.021*Math.cos(i*2),end,.04,.04,.04);
      break;
    case "rot_liane": case "rot_grappin": case "rot_rail":
      add("cyl",ink,0,.071,end*.36,.152,.135,.152,0,0,Math.PI/2);
      for (let s of [-1,1]) {
        add("ring",led,.069*s,.071,end*.36,.127,.127,.15,0,Math.PI/2);
        add("cyl",trim,.07*s,.071,end*.36,.045,.023,.045,0,0,Math.PI/2);
        add("box",trim,.045*s,.064,end,.023,.028,.136,0,s*.87);
        add("box",ink,.086*s,.064,end+.024,.023,.03,.061,0,s*.12);
      }
      break;
    case "rot_ressort": case "rot_pilon":
      for (let i=0;i<5;i++) add("ring",i===4?trim:led,0,.063,end+i*.024,.105,.105,.16,.18);
      add("cyl",ink,0,.063,end+.12,k==="rot_pilon"?.17:.12,.05,.12,Math.PI/2); break;
    case "rot_courant": case "rot_fusee":
      add("cyl",ink,0,.063,end-.025,.155,.12,.155,Math.PI/2);
      add("ring",led,0,.063,end+.04,.143,.143,.24);
      for(let i=0;i<3;i++) add("box",trim,0,.063,end+.037,.017,.121,.012,0,0,i*Math.PI/3);
      break;
    default:
      for (const s of [-1,1]) {
        add("box",trim,s*.069,.071,end*.56,.024,.11,end*.96,.22,0,-.4*s);
        add("box",ink,s*.08,.096,end*.64,.021,.054,end*.81,.22,0,-.4*s);
        add("box",led,s*.09,.113,end*.73,.016,.021,end*.82,.22,0,-.4*s);
      }
  }
  return { muzzle:[0,.065,end+.02],fore:long?.22:null };
}
export const ROT_BUILDERS = {}, ROT_ICONS = {};
for (const [id,path] of Object.entries(paths)) {
  const k = "rot_"+id;
  ROT_BUILDERS[k] = g => held(g,k);
  ROT_ICONS[k] = '<svg viewBox="0 0 40 28" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#152436" stroke-width="4.8" d="'+path+'"/><path stroke="#'+S.W[k].rotation.color+'" stroke-width="2.6" d="'+path+'"/></svg>';
}

// Les nuances sont précalculées aux sommets. Une passe opaque et une
// passe lumineuse suffisent pour une plateforme ou un planeur entier.
const finish = new T.MeshStandardMaterial({vertexColors:true, metalness:.22, roughness:.42});
const light = new T.MeshBasicMaterial({vertexColors:true});
function bake(group) {
  for (const material of [finish,light]) {
    const batch=[];
    for(const o of [...group.children]) {
      if(o.name==="air" || !!o.material.isMeshBasicMaterial!==(material===light)) continue;
      o.updateMatrix();
      const geo=o.geometry.clone().applyMatrix4(o.matrix), c=o.material.color;
      const count=geo.getAttribute("position").count;
      // L’icosaèdre des bulles est livré sans index, contrairement aux boîtes.
      if(!geo.index) geo.setIndex(Array.from({length:count},(_,i)=>i));
      const rgb=new Float32Array(count*3);
      for(let i=0;i<rgb.length;i+=3) c.toArray(rgb,i);
      geo.setAttribute("color",new T.BufferAttribute(rgb,3));
      geo.deleteAttribute("uv"); batch.push(geo); group.remove(o);
    }
    if (batch.length) group.add(new T.Mesh(batch.length===1 ? batch[0] : mergeGeometries(batch,false),material));
  }
}
// Chaque modèle est construit une fois. Les copies mobiles partagent la géométrie.
const templates = new Map();
export function makeRot(k) {
  if (templates.has(k)) return templates.get(k).clone();
  const g = new T.Group(), {add,ink,trim,paint,led} = parts(g,k);
  if (k==="rot_mousse") {
    const size = Rot.foam.radius*2;
    add("box",paint,0,-.17,0,size-.13,.29,size-.13);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      add("ball",(i+j)%2 ? trim : led,i*.87,-.17,j*.87,1.15,.37,1.15);
    }
  } else if (Rot.pads.has(k)) {
    add("cyl",ink,0,.035,0,2,.065,2);
    add("ring",led,0,.078,0,1.94,1.94,1.94,-Math.PI/2);
    if(k==="rot_tremplin") {
      for (const s of [-1,1]) for(let i=0;i<2;i++) add("box",i ? led : trim,s*.215,.085,i*.46-.24,.12,.03,.67,0,-s*.89);
    } else {
      for(let i=0;i<3;i++) add("box",paint,0,.078,0,1.45,.045,.15,0,i*Math.PI/3);
      for(let i=0;i<4;i++) add("ring",i%2 ? trim : led,0,i,0,1.4,1.4,.65,Math.PI/2).name = "air";
    }
  } else if (k==="rot_aile") {
    add("box",ink,0,0,0,2.9,.052,.06);
    for(const s of [-1,1]){
      add("box",paint,.79*s,0,-.24,1.78,.055,.75,.15,s*.36,s*.24);
      add("box",trim,.85*s,.015,-.25,1.71,.064,.18,.15,s*.36,s*.24);
      add("box",ink,.29*s,-.38,0,.038,.94,.037,0,0,-.67*s);
    }
  } else if (k==="rot_surf") {
    add("ball",ink,0,.045,0,.59,.144,1.85);
    add("ball",paint,0,.076,0,.56,.104,1.82);
    for(const s of [-1,1]) add("box",led,s*.18,.074,-.62,.059,.045,.68);
  } else if (k==="rot_rail" || k==="rot_liane" || k==="rot_grappin") {
    add("box",led,0,0,.5,.024,.024,1);
    add("box",ink,0,-.018,.5,.029,.016,1);
    if(k==="rot_rail") for(const z of [0,1]) add("cyl",paint,0,-.35,z,.15,.83,.006);
  } else {
    for(const s of [-1,1]) add("box",led,.18*s,0,-.27,.05,.046,.62);
  }
  bake(g); templates.set(k,g); return g.clone();
}
