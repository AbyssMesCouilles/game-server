// Animaux des cartes (poules, pigeons, corbeaux, mouettes, chevaux) : un seul envoi par sorte de matière, au lieu d'un par
// patte, aile ou bec. Leurs mouvements ne changent pas : chaque pièce garde son objet, hors de la scène.
// Image identique : la table du lot ne reçoit pas la place de la pièce dans le monde, mais sa place vue de la caméra,
// calculée comme three.js le fait pour un objet seul (mêmes arrondis) ; et les pièces partent dans le même ordre qu'avant
// (là où deux pièces se croisent, à égalité de profondeur, c'est la dernière qui se voit).
import * as THREE from "three";

const M = new THREE.Matrix4(), champ = new THREE.Frustum(), boule = new THREE.Sphere();
// Quatre produits scalaires : la carte graphique arrondit alors exactement comme pour la matrice d'un objet seul (vérifié au
// bit près sur 20 000 points ; l'écriture habituelle des lots tombe à côté une fois sur quatre).
const PLACE = `
#ifdef USE_BATCHING
	mat4 bT = transpose( batchingMatrix ); vec4 bP = vec4( transformed, 1.0 );
	vec4 mvPosition = vec4( dot( bT[ 0 ], bP ), dot( bT[ 1 ], bP ), dot( bT[ 2 ], bP ), 1.0 );
	mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;
#else
	#include <project_vertex>
#endif
`;
/** Matière prête pour un lot. Juste avant l'envoi : la place du lot vue de la caméra est déjà comptée dans la table. */
export function matiereAnimale(m) {
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <project_vertex>", PLACE); };
  m.customProgramCacheKey = () => "animaux";
  m.arrondis = true; // webgpu.js : cette retouche ne concerne que WebGL, le moteur WebGPU peut dessiner la matière sans elle
  m.onBeforeRender = (_r, _s, camera, _g, o) => { if (o.troupe) { o.modelViewMatrix.identity(); o.normalMatrix.identity(); o.matrixWorld.copy(camera.matrixWorld); } };
  return m;
}
const clef = o => { const g = o.geometry; return (g.parameters ? g.type + Object.values(g.parameters) : g.uuid) + "|" + o.material.color.getHex() + o.material.vertexColors; };
/** La forme d'une pièce, sans la déplacer : sa couleur passe dans les sommets. */
function forme(o) {
  const g = o.geometry.clone(), n = g.attributes.position.count, c = new Float32Array(n * 3), K = o.material.vertexColors ? g.attributes.color : null, k = o.material.color;
  for (let i = 0; i < n; i++) { c[i * 3] = k.r * (K ? K.getX(i) : 1); c[i * 3 + 1] = k.g * (K ? K.getY(i) : 1); c[i * 3 + 2] = k.b * (K ? K.getZ(i) : 1); }
  if (!g.index) { const I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; g.setIndex(new THREE.BufferAttribute(I, 1)); }
  for (const a of Object.keys(g.attributes)) if (a !== "position" && a !== "normal") g.deleteAttribute(a);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g;
}

class Lot extends THREE.BatchedMesh {
  constructor(L, troupe) {
    const formes = new Map(), m0 = L.pieces[0].o.material, seule = m0.vertexColors && L.pieces.every(x => x.o.material === m0); let v = 0, n = 0;
    for (const x of L.pieces) { const k = clef(x.o); if (formes.has(k)) continue; const g = forme(x.o); formes.set(k, g); v += g.attributes.position.count; n += g.index.count; }
    // une seule matière pour toutes les pièces : c'est elle qui sert, le lot garde alors son rang parmi les autres dessins
    super(L.pieces.length, v, n, seule ? m0 : matiereAnimale(new THREE.MeshStandardMaterial({ roughness: L.roughness, metalness: L.metalness, vertexColors: true })));
    this.propre = !seule; this.name = "animaux"; this.castShadow = L.ombre; this.receiveShadow = L.recoit; this.boundingSphere = new THREE.Sphere();
    this.customDepthMaterial = matiereAnimale(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, colorWrite: false }));
    this.troupe = troupe; this.pieces = L.pieces; this.betes = [...new Set(L.pieces.map(x => x.a))]; const num = new Map();
    for (const [k, g] of formes) { num.set(k, this.addGeometry(g)); g.dispose(); }
    for (const x of L.pieces) { x.i = this.addInstance(num.get(clef(x.o))); const f = this._geometryInfo[num.get(clef(x.o))]; x.debut = f.start * this.geometry.index.array.BYTES_PER_ELEMENT; x.nombre = f.count; }
  }
  /** Table des places et liste des pièces, pour cette caméra. Moteur WebGPU : place dans le monde, il compte la caméra lui-même. */
  onBeforeRender(r, _scene, camera, _g, m) {
    this.troupe.bouge(); champ.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    for (const a of this.betes) a.la = a.vu && champ.intersectsSphere(boule.set(a.root.position, a.portee));
    const T = this._matricesTexture, I = this._indirectTexture, a = T.image.data, d = I.image.data, vue = r.isWebGLRenderer ? camera.matrixWorldInverse : null, P = this.pieces; let n = 0;
    for (const x of P) if (x.a.la) {
      M.multiplyMatrices(camera.matrixWorldInverse, x.o.matrixWorld); const e = M.elements, c = x.o.geometry.boundingSphere.center; x.z = -(e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14]);
      (vue ? M : x.o.matrixWorld).toArray(a, x.i * 16);
    }
    // l'ordre de three.js : par matière, puis du plus près au plus loin. Presque déjà rangé d'une image à l'autre.
    if (!m.isMeshDepthMaterial) for (let i = 1; i < P.length; i++) { const x = P[i]; let j = i - 1; while (j >= 0 && apres(P[j], x)) { P[j + 1] = P[j]; j--; } P[j + 1] = x; }
    for (const x of P) if (x.a.la) { this._multiDrawStarts[n] = x.debut; this._multiDrawCounts[n] = x.nombre; if (d[n] !== x.i) { d[n] = x.i; I.needsUpdate = true; } n++; }
    this._multiDrawCount = n; if (n) T.needsUpdate = true;
  }
  onAfterRender() { this.matrixWorld.identity(); }
  onBeforeShadow(r, _o, _camera, soleil, g, m) { this.onBeforeRender(r, null, soleil, g, m); this.modelViewMatrix.identity(); }
}
const apres = (x, y) => x.o.material.id !== y.o.material.id ? x.o.material.id > y.o.material.id : x.z !== y.z ? x.z > y.z : x.o.id > y.o.id;

export class AnimauxLot {
  static ok(renderer) { return !!renderer?.isWebGLRenderer && !!renderer.getContext().getExtension("WEBGL_multi_draw"); }
  /** animaux : [{ root, … }], posés à la racine de la scène, faits de formes opaques qui tournent sur leurs articulations. */
  constructor(scene, animaux) {
    const par = new Map(); this.animaux = animaux; this.neuf = true;
    for (const a of animaux) {
      let portee = 0; a.vu = true;
      a.root.traverse(o => {
        if (!o.isMesh) return; const m = o.material, k = [m.roughness, m.metalness, o.castShadow, o.receiveShadow].join("|");
        let L = par.get(k); if (!L) par.set(k, L = { roughness: m.roughness, metalness: m.metalness, ombre: o.castShadow, recoit: o.receiveShadow, pieces: [] });
        L.pieces.push({ o, a, i: 0, z: 0, debut: 0, nombre: 0 });
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const S = o.geometry.boundingSphere;
        let d = (S.center.length() + S.radius) * Math.max(o.scale.x, o.scale.y, o.scale.z); for (let p = o; p !== a.root; p = p.parent) d += p.position.length();
        portee = Math.max(portee, d);
      });
      a.portee = portee * 1.05 + 0.1; // rien ne dépasse, quelle que soit la pose
    }
    this.lots = [...par.values()].map(L => { const b = new Lot(L, this); scene.add(b); return b; });
    this.range();
  }
  /** Après chaque mouvement : où est la troupe ? La place de chaque pièce n'est calculée que si le lot est dessiné. */
  range() {
    this.neuf = true;
    for (const b of this.lots) {
      let n = 0; const S = b.boundingSphere; S.center.set(0, 0, 0); S.radius = 0;
      for (const a of b.betes) if (a.vu) { S.center.add(a.root.position); n++; }
      b.visible = n > 0; if (!n) continue; S.center.divideScalar(n);
      for (const a of b.betes) if (a.vu) S.radius = Math.max(S.radius, S.center.distanceTo(a.root.position) + a.portee);
    }
  }
  bouge() { if (!this.neuf) return; this.neuf = false; for (const a of this.animaux) if (a.vu) a.root.updateMatrixWorld(true); }
  dispose() { for (const b of this.lots) { b.removeFromParent(); b.dispose(); if (b.propre) b.material.dispose(); b.customDepthMaterial.dispose(); } this.lots.length = 0; }
}
