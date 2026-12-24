// Foudre : vrais éclairs pendant l'orage. Un trait brisé (et quelques branches) tombe du ciel au loin, scintille en même
// temps que le flash de lumière, puis le tonnerre arrive avec le retard du son (340 m/s). Purement visuel : rien ne
// touche les joueurs. Les deux maillages sont réutilisés pour toute la partie.
import * as THREE from "three";

const BOLT_T = 0.34; // durée de vie (s)
const VIS = [[0.07, 1], [0.12, 0], [0.19, 1], [0.23, 0.25], [BOLT_T, 0.8]]; // scintillement (même rythme que le flash)

/** Trait brisé de a vers b (déplacement du point milieu, 6 fois). */
function jagged(a, b, rough) {
  let pts = [a.clone(), b.clone()];
  for (let it = 0; it < 6; it++) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], m = p.clone().add(q).multiplyScalar(0.5), len = p.distanceTo(q);
      m.x += (Math.random() - 0.5) * len * rough; m.z += (Math.random() - 0.5) * len * rough; m.y += (Math.random() - 0.5) * len * rough * 0.3;
      out.push(m, q);
    }
    pts = out;
  }
  return pts;
}

// Même tessellation que TubeGeometry(64, rayon, 4). Les deux couches partagent
// le chemin et ses repères. Un éclair comporte au maximum quatre tracés.
const SEG = 64, RING = 5, COUNT = (SEG+1)*RING, INDICES = SEG*24;
function layer(scene, color) {
  const geo = new THREE.BufferGeometry(), index = new Uint16Array(4*INDICES);
  let k = 0;
  for (let b=0;b<4;b++) for (let j=0;j<SEG;j++) for (let i=0;i<4;i++) {
    const a = b*COUNT+j*RING+i;
    index[k++]=a; index[k++]=a+5; index[k++]=a+1;
    index[k++]=a+5; index[k++]=a+6; index[k++]=a+1;
  }
  geo.setIndex(new THREE.BufferAttribute(index,1));
  for (const name of ["position","normal"]) geo.setAttribute(name,
    new THREE.BufferAttribute(new Float32Array(4*COUNT*3),3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshBasicMaterial({ color, transparent:true, opacity:0,
    depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
  return mesh;
}
function tube(pts, b, core, halo) {
  const path = new THREE.CurvePath();
  for (let i=1;i<pts.length;i++) path.add(new THREE.LineCurve3(pts[i-1],pts[i]));
  const frames = path.computeFrenetFrames(SEG,false);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  const r = b ? .18 : .35, h = b ? .9 : 1.6;
  for (let i=0,k=b*COUNT;i<=SEG;i++) {
    path.getPointAt(i/SEG,p);
    for (let j=0;j<RING;j++,k++) {
      const angle = j*Math.PI/2;
      n.copy(frames.normals[i]).multiplyScalar(-Math.cos(angle))
        .addScaledVector(frames.binormals[i],Math.sin(angle)).normalize();
      core.normal.setXYZ(k,n.x,n.y,n.z); halo.normal.setXYZ(k,n.x,n.y,n.z);
      core.position.setXYZ(k,p.x+r*n.x,p.y+r*n.y,p.z+r*n.z);
      halo.position.setXYZ(k,p.x+h*n.x,p.y+h*n.y,p.z+h*n.z);
    }
  }
}
function* prepare(core, halo) {
  const top = new THREE.Vector3((Math.random()-.5)*24,60+Math.random()*25,(Math.random()-.5)*24);
  const main = jagged(top,new THREE.Vector3(),.55);
  const count = 2+Math.floor(Math.random()*3);
  for (let b=0;b<count;b++) {
    let pts = main;
    if (b) {
      const s = main[8+Math.floor(Math.random()*main.length*.5)], len = 12+Math.random()*22;
      const e = s.clone().add(new THREE.Vector3((Math.random()-.5)*len,-len*(.5+Math.random()*.4),(Math.random()-.5)*len));
      pts = jagged(s,e,.6);
    }
    tube(pts,b,core.geometry.attributes,halo.geometry.attributes);
    yield;
  }
  for (const {geometry:g} of [core,halo]) {
    g.setDrawRange(0,count*INDICES);
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    g.boundingSphere = null;
  }
}

export function storm(scene, color) {
  const core = layer(scene,color), halo = layer(scene,color);
  // Une image transparente pendant le chargement initialise aussi le pilote.
  for (const _ of prepare(core,halo)) { /* premier éclair */ }
  let warm = true, pending = null, t = BOLT_T;
  return {
    strike(at) {
      while (pending && pending.next().done === false) { /* sécurité si orages rapprochés */ }
      pending = null; t = 0;
      core.position.copy(at); halo.position.copy(at);
    },
    update(dt) {
      if (warm) { warm = false; return; }
      if (t >= BOLT_T) {
        core.visible = halo.visible = false;
        if (pending && pending.next().done) pending = null;
        return;
      }
      t += dt;
      let v = 0;
      for (const [end,k] of VIS) if (t<end) { v=k; break; }
      core.material.opacity = v; halo.material.opacity = .22*v;
      core.visible = halo.visible = v > .02;
      if (t >= BOLT_T) pending = prepare(core,halo);
    }
  };
}
