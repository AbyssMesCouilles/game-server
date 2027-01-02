// Objets au sol, dessinés en "instances" : toutes les pièces identiques (même forme, même matière) partagent
// un seul appel de dessin, quel que soit le nombre d'objets. Anneau et colonne de lumière : un appel chacun.
import * as THREE from "three";
import { makeItem } from "./items.js";
import { allege } from "./armesModeles.js";
import { solSculpte } from "./armes3d.js";
import { lotMat } from "./surface.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import S from "../../shared/stats.js";

const RARCOL = S.R.map(r => new THREE.Color(r.color));
const m4 = new THREE.Matrix4(), m4b = new THREE.Matrix4();
const protoCache = new Map(); // kind -> géométrie unique (couleurs par sommet), tournée et mise à l'échelle
function proto(kind) {
  if (protoCache.has(kind)) return protoCache.get(kind);
  const g = allege(() => makeItem(kind)), D = S.def(kind) || {}, s = D.hold === "2h" ? 1.5 : D.hold === "bat" ? 1.3 : 2.0;
  g.scale.setScalar(s); g.rotation.z = D.hold === "2h" ? 0.25 : 0; g.updateMatrixWorld(true);
  const geos = [], sol = solSculpte(kind); if (sol) geos.push(sol.clone().applyMatrix4(g.matrixWorld)); // arme sculptée : sa version légère, mêmes repères
  else g.traverse(o => {
    if (!o.isMesh) return;
    let geo = o.geometry.clone().applyMatrix4(o.matrixWorld); if (geo.index) geo = geo.toNonIndexed();
    // les pièces fusionnées portent déjà leurs couleurs dans les sommets, sur une matière blanche : on les garde
    // (elles étaient jetées ici : toutes les armes au sol étaient blanches)
    const own = o.material.vertexColors ? geo.attributes.color : null;
    for (const n of Object.keys(geo.attributes)) if (n !== "position" && n !== "normal") geo.deleteAttribute(n);
    const c = o.material.color, glow = o.material.emissive ? o.material.emissive.clone().multiplyScalar(o.material.emissiveIntensity || 1) : new THREE.Color(0);
    const n = geo.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r * (own ? own.getX(i) : 1) + glow.r; col[i * 3 + 1] = c.g * (own ? own.getY(i) : 1) + glow.g; col[i * 3 + 2] = c.b * (own ? own.getZ(i) : 1) + glow.b; }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geos.push(geo);
  });
  const geo = mergeGeometries(geos, false); protoCache.set(kind, geo); return geo;
}

// Un lot vide ne dessine rien, mais coûtait quand même son réglage complet et l'envoi de sa table à chaque image : il est caché.
// Seulement quand la partie commence (ready) : pendant le chargement, il passe dans l'image pour que son programme soit prêt.
class Batch { // un InstancedMesh qui grandit si besoin ; suppression par échange avec le dernier
  constructor(scene, geo, mat, cap = 16, color = false) { Object.assign(this, { scene, geo, mat, n: 0, owners: [], color }); this.make(cap); }
  make(cap) {
    const old = this.mesh, m = new THREE.InstancedMesh(this.geo, lotMat(this.mat), cap);
    m.count = this.n; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
    if (this.color) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array.subarray(0, this.n * 16)); if (this.color) m.instanceColor.array.set(old.instanceColor.array.subarray(0, this.n * 3)); old.removeFromParent(); old.dispose(); }
    this.mesh = m; m.visible = !this.hide || this.n > 0; if (this.bare) m.layers.set(31); this.scene.add(m);
  }
  add(owner, color) {
    if (this.n >= this.mesh.instanceMatrix.count) this.make(this.mesh.instanceMatrix.count * 2);
    const i = this.n++; this.owners[i] = owner; this.mesh.count = this.n; this.mesh.visible = true;
    if (color) { this.mesh.setColorAt(i, color); this.mesh.instanceColor.needsUpdate = true; }
    return i;
  }
  remove(i) {
    const last = --this.n, m = this.mesh;
    if (i !== last) {
      m.getMatrixAt(last, m4); m.setMatrixAt(i, m4);
      if (this.color) { const c = new THREE.Color(); m.getColorAt(last, c); m.setColorAt(i, c); m.instanceColor.needsUpdate = true; }
      const o = this.owners[last]; this.owners[i] = o; o.ref.idx = i;
    }
    this.owners.length = this.n; m.count = this.n; m.instanceMatrix.needsUpdate = true;
    if (this.hide && !this.n) m.visible = false;
  }
}

const vue = new THREE.Matrix4(), champ = new THREE.Frustum();
/** Toutes les armes au sol. Le tri est celui de three.js : mêmes objets écartés hors du champ, même ordre. Mais three.js renvoyait
 *  la liste des visibles à la carte graphique à chaque image, même identique : elle ne repart que si un numéro a changé, et
 *  les deux tables n'envoient que leurs lignes déjà occupées (usedRows : tools/three-patches.js). Ce nombre de lignes ne
 *  redescend jamais : au-delà il n'y a que des zéros, comme dans une texture neuve, même après une perte du contexte. */
class ArmesAuSol extends THREE.BatchedMesh {
  constructor(...a) { super(...a); this._indirectTexture.needsUpdate = true; this.boules = []; }
  onBeforeRender(renderer, _scene, camera, geometry) {
    const places = this._matricesTexture, liste = this._indirectTexture, ids = liste.image.data, infos = this._instanceInfo, formes = this._geometryInfo;
    const index = geometry.getIndex(), octets = index === null ? 1 : index.array.BYTES_PER_ELEMENT; let n = 0, change = false;
    champ.setFromProjectionMatrix(vue.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld), renderer.coordinateSystem);
    // Les matrices changent à 60 Hz ou à l'ajout, la caméra à chaque image.
    // Relire les Float32 du lot pour conserver les arrondis aux limites du champ.
    const recalcule = this.versionBoules !== places.version;
    for (let i = 0; i < infos.length; i++) {
      const o = infos[i]; if (!o.active) continue;
      const boule = this.boules[i] ??= new THREE.Sphere();
      if (recalcule) { this.getMatrixAt(i, vue); this.getBoundingSphereAt(o.geometryIndex, boule).applyMatrix4(vue); }
      if (!o.visible || !champ.intersectsSphere(boule)) continue;
      const f = formes[o.geometryIndex]; this._multiDrawStarts[n] = f.start * octets; this._multiDrawCounts[n] = f.count;
      if (ids[n] !== i) { ids[n] = i; change = true; }
      n++;
    }
    this.versionBoules = places.version;
    this._multiDrawCount = n; this._visibilityChanged = false;
    places.usedRows = Math.ceil(infos.length * 4 / places.image.width); liste.usedRows = Math.max(liste.usedRows || 1, Math.ceil(n / liste.image.width));
    if (change) liste.needsUpdate = true;
  }
}

export class PickupField {
  constructor(scene) {
    this.scene = scene; this.items = new Map(); this.geoIds = new Map();
    // toutes les armes au sol en UN seul appel de dessin (BatchedMesh : plusieurs formes, une matière)
    this.bm = new ArmesAuSol(384, 72000, 0, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }));
    // pas de tri des objets à chaque image (matière opaque : aucun intérêt, et ce tri allouait à chaque image)
    // (le tri hors champ est fait par ArmesAuSol)
    this.bm.frustumCulled = false; this.bm.perObjectFrustumCulled = true; this.bm.sortObjects = false; scene.add(this.bm);
    this.ringGeo = new THREE.RingGeometry(0.38, 0.5, 32).rotateX(-Math.PI / 2);
    this.beamGeo = new THREE.CylinderGeometry(0.06, 0.18, 2.4, 10, 1, true);
    this.ring = new Batch(scene, this.ringGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }), 32, true);
    this.beam = new Batch(scene, this.beamGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 16, true);
  }
  /** Ultra performance : l'anneau de couleur suffit à montrer la rareté, le faisceau disparaît (un dessin de moins). */
  setBare(on) {
    this.beam.mesh.layers.set(on ? 31 : 0); this.beam.bare = on;
    // Appelé à chaque changement de réglage, et quand la carte graphique rend la main : les lots vides repassent deux images, pour que
    // leur programme se refasse maintenant, avec les autres, et pas en plein jeu à l'arrivée du premier objet.
    if (this.hide) { for (const m of [this.ring.mesh, this.beam.mesh, this.bm]) m.visible = true; this.again = 3; }
  }
  /** Chargement fini (game.js) : à partir d'ici, un lot sans objet n'est plus dans l'image. */
  ready() {
    this.hide = this.ring.hide = this.beam.hide = true;
    for (const b of [this.ring, this.beam]) b.mesh.visible = b.n > 0;
    this.bm.visible = this.items.size > 0;
  }
  geoId(kind) {
    if (!this.geoIds.has(kind)) {
      // la place grandit avec les objets réellement vus (avant : 120 000 sommets réservés à chaque partie, 4 Mo)
      const geo = proto(kind), need = geo.attributes.position.count, bm = this.bm;
      if (bm.unusedVertexCount < need) bm.setGeometrySize(Math.ceil((bm._maxVertexCount + need) * 1.5), 0);
      this.geoIds.set(kind, bm.addGeometry(geo));
    }
    return this.geoIds.get(kind);
  }
  /** Ajoute un objet ; renvoie un objet léger { position, userData } utilisé par le jeu (étiquettes, poussière). */
  add(id, kind, rar, x, y, z) {
    const it = { id, position: new THREE.Vector3(x, y + 0.45, z), userData: { y, phase: Math.random() * 6 }, refs: [] };
    try { it.inst = this.bm.addInstance(this.geoId(kind)); } catch (e) { console.warn("objet au sol non affiché", kind, e); }
    const col = RARCOL[rar] || RARCOL[0];
    const rr = { b: this.ring, idx: 0, ring: true }; rr.idx = this.ring.add({ ref: rr }, col); it.refs.push(rr);
    if (rar >= 2) { const br = { b: this.beam, idx: 0, beam: true }; br.idx = this.beam.add({ ref: br }, col); it.refs.push(br); }
    this.items.set(id, it); this.bm.visible = true; this.place(it, 0); this.placeMarkers(it);
    return it;
  }
  remove(id) {
    const it = this.items.get(id); if (!it) return;
    if (it.inst != null) this.bm.deleteInstance(it.inst);
    for (const r of it.refs.sort((a, b) => b.idx - a.idx)) r.b.remove(r.idx);
    this.items.delete(id); if (this.hide && !this.items.size) this.bm.visible = false;
  }
  place(it, t) {
    const ph = it.userData.phase, y = it.userData.y + 0.45 + Math.sin(t * 2.5 + ph) * 0.08;
    it.position.y = y;
    if (it.inst != null) {
      // Euler XYZ (0, angle, 0) de three.js, y compris le signe des zéros.
      const a = (t * 1.5 + ph) / 2, s = Math.sin(a), c = Math.cos(a), zero = 0 * c + s * 0;
      // Matrix4.compose avec échelle unité. Le demi-angle garde le même arrondi.
      const m = m4b.elements, diag = 1 - s * (s + s), sin = c * (s + s);
      m[0] = m[10] = diag; m[2] = 0 - sin; m[8] = 0 + sin;
      m[1] = m[6] = zero * s + zero * c; m[4] = m[9] = zero * s - zero * c;
      m[12] = it.position.x; m[13] = y; m[14] = it.position.z;
      this.bm.setMatrixAt(it.inst, m4b);
    }
  }
  placeMarkers(it) {
    for (const r of it.refs) {
      if (r.ring) m4.makeTranslation(it.position.x, it.userData.y + 0.03, it.position.z);
      else m4.makeTranslation(it.position.x, it.userData.y + 1.2, it.position.z);
      r.b.mesh.setMatrixAt(r.idx, m4);
      r.b.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  update(t) {
    if (this.again && !--this.again) this.ready();
    if (t - this.lastUpdate < 1 / 60) return;
    this.lastUpdate = t;
    for (const it of this.items.values()) this.place(it, t);
  }
  dispose() {
    for (const b of [this.ring, this.beam]) { b.mesh.removeFromParent(); b.mesh.dispose(); b.geo.dispose(); b.mat.dispose(); }
    this.bm.removeFromParent(); this.bm.dispose(); this.bm.material.dispose(); this.items.clear();
  }
}
