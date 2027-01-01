// Sprites et particules groupés : UN appel de dessin par texture et par mélange, au lieu d'un par sprite.
// Mesuré en Décharge (56 zombies, 4 tireurs) : ~130 appels de dessin rien que pour les fumées, flammes, lueurs,
// bidons enflammés et le ciel, et un objet + un matériau par gerbe d'ichor ou d'étincelles. Chaque appel coûte du
// temps processeur à three.js (~4 µs) : c'était une bonne part de l'image.
import * as THREE from "three";
import { gpu } from "./platform.js";

// Une seule plage contiguë, en unités de sommets ou d'instances. Conserver
// l'objet de plage entre deux images : Three vide le tableau après l'envoi.
// En mise à jour partielle, le dessin précédent a pu être sauté (hors champ).
export function uploadSpan(attr, first, end, partial = false) {
  if (end <= first) return;
  // Moteur WebGPU (expérimental) : three.js y range toute plage au début du tampon, et une plage un peu longue lève une
  // erreur. Tout le tampon part donc. Le moteur WebGL n'a pas vu passer ces envois : s'il prend le relais, il reçoit
  // d'abord le tampon entier, sinon un objet immobile resterait dessiné à son ancienne place.
  if (gpu.launcher?.api === "webgpu") { attr._entier = true; attr.updateRanges.length = 0; attr.needsUpdate = true; return; }
  if (attr._entier) { attr._entier = false; first = 0; end = attr.count; }
  let start = first * attr.itemSize, stop = end * attr.itemSize;
  const ranges = attr.updateRanges;
  if (partial && ranges.length) {
    start = Math.min(start, ranges[0].start);
    stop = Math.max(stop, ranges[0].start + ranges[0].count);
  }
  const range = attr._span || (attr._span = {start: 0, count: 0});
  range.start = start; range.count = stop - start;
  ranges[0] = range;
  attr.needsUpdate = true;
}

/** Les mêmes nombres, lus en entiers : deux valeurs sont alors comparées au bit près (-0 et arrondis compris). */
export const enBits = a => new Int32Array(a.buffer, a.byteOffset, a.length);
/** Écrit une matrice dans une table, comme toArray, et dit si un seul bit a changé. bits : la même table, vue par enBits. */
export function rangeMatrice(table, bits, at, e) {
  let change = false;
  for (let k = 0; k < 16; k++) { const avant = bits[at + k]; table[at + k] = e[k]; if (bits[at + k] !== avant) change = true; }
  return change;
}

const VS = `
attribute vec3 iPos; attribute vec3 iSR; attribute vec4 iCol;
varying vec2 vUv; varying vec4 vCol;
#include <common>
#include <fog_pars_vertex>
void main() {
  vUv = uv; vCol = iCol;
  vec4 mvPosition = modelViewMatrix * vec4(iPos, 1.0);
  vec2 c = position.xy * iSR.xy; float s = sin(iSR.z), k = cos(iSR.z);
  mvPosition.xy += vec2(k * c.x - s * c.y, s * c.x + k * c.y);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FS = `
uniform sampler2D map;
varying vec2 vUv; varying vec4 vCol;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec4 diffuseColor = vCol * texture2D(map, vUv);
  gl_FragColor = diffuseColor;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// Une ancienne carte ne doit rester ni dans la boucle du salon, ni retenue
// par un registre global quand toutes les références à sa scène disparaissent.
const batches = new WeakMap();
export function syncBatches(scene) {
  const active = batches.get(scene);
  if (active) for (const b of active) if (b.mesh.parent && (b.live.length || b.mesh.visible)) b.sync();
}
/** Lot partagé d'une scène pour une texture, un mélange et le brouillard (décor, ciel). */
export function batchFor(scene, map, blending = THREE.NormalBlending, fog = true, renderOrder = 0) {
  // décor lointain (ciel, fumées à l'horizon) : renderOrder -1, dessiné avant les effets proches (le lot est trié comme
  // un seul objet placé à l'origine ; sans ça, un nuage lointain pourrait se dessiner par-dessus une fumée proche)
  const all = scene.userData.spriteBatches ||= new Map(), key = map.uuid + "/" + blending + "/" + fog + "/" + renderOrder;
  let b = all.get(key); if (!b || !b.mesh.parent) all.set(key, b = new SpriteBatch(scene, map, { blending, fog, renderOrder }));
  return b;
}

/** Sprite « virtuel » : mêmes propriétés qu'un THREE.Sprite pour le code des effets (position, scale, material.opacity,
 *  material.rotation, material.color, visible, removeFromParent), mais dessiné avec tous les autres de son lot. */
class VSprite {
  constructor(batch) { this.batch = batch; this.root = null; this.isSprite = true; this.isVSprite = true; this.position = new THREE.Vector3(); this.scale = new THREE.Vector3(1, 1, 1); this.material = { opacity: 1, rotation: 0, color: new THREE.Color(), depthTest: true }; this.visible = true; this.renderOrder = 0; this.userData = {}; this.slot = -1; }
  removeFromParent() { this.batch.remove(this); return this; }
}

export class SpriteBatch {
  /** map : texture ; options : blending, fog (le brouillard de la scène s'applique), cap (taille de départ). */
  constructor(scene, map, { blending = THREE.NormalBlending, fog = true, cap = 64, renderOrder = 0 } = {}) {
    this.live = []; this.free = []; this.cap = 0;
    const geo = this.geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.grow(cap); geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]), vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending, fog });
    this.mat.uniforms.map.value = map;
    this.mat.userData.spriteBatch = true;
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = renderOrder; this.mesh.matrixAutoUpdate = false;
    this.group = batches.get(scene);
    if (!this.group) batches.set(scene, this.group = new Set());
    scene.add(this.mesh); this.group.add(this);
  }
  grow(cap) {
    // Libérer les anciennes allocations WebGL avant de remplacer les attributs.
    // sync réécrit toutes les entrées visibles juste après le redimensionnement.
    if (this.cap) this.geo.dispose();
    this.cap = cap;
    const mk = n => new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage);
    this.pos = mk(3); this.sr = mk(3); this.col = mk(4);
    this.posBits = enBits(this.pos.array); this.srBits = enBits(this.sr.array); this.colBits = enBits(this.col.array);
    this.geo.setAttribute("iPos", this.pos); this.geo.setAttribute("iSR", this.sr); this.geo.setAttribute("iCol", this.col);
  }
  /** Nouveau sprite (couleur, opacité) : à manipuler comme un THREE.Sprite. */
  add(color = 0xffffff, opacity = 1, root = null) {
    const s = this.free.pop() || new VSprite(this);
    s.position.set(0, 0, 0); s.scale.set(1, 1, 1); s.material.opacity = opacity; s.material.rotation = 0; s.material.color.set(color); s.visible = true; s.root = root;
    if (s.slot < 0) { s.slot = this.live.length; this.live.push(s); }
    return s;
  }
  /** Remet un sprite retiré (même objet) dans le lot. */
  attach(s) { if (s.slot < 0) { const i = this.free.indexOf(s); if (i >= 0) this.free.splice(i, 1); s.slot = this.live.length; this.live.push(s); } s.visible = true; }
  /** keep : l'appelant garde l'objet pour le remettre plus tard (attach) — il ne doit pas être réattribué. */
  remove(s, keep = false) {
    if (s.slot < 0) return;
    const last = this.live.pop(); if (last !== s) { this.live[s.slot] = last; last.slot = s.slot; }
    s.slot = -1; if (!keep && this.free.length < 512) { s.root = null; this.free.push(s); }
  }
  /** Recopie les sprites visibles dans les tampons (une fois par image, avant le rendu). Chaque tampon ne part vers la carte
   *  graphique que s'il a changé au bit près, du premier au dernier sprite modifié : le décor bouge 45 fois par seconde. */
  sync() {
    const L = this.live; let n = 0;
    if (this.cap < 8192 && L.length > this.cap) this.grow(Math.min(8192, Math.max(L.length, this.cap * 2)));
    const P = this.pos.array, R = this.sr.array, C = this.col.array, cap = this.cap, PB = this.posBits, RB = this.srBits, CB = this.colBits;
    let p0 = cap, p1 = 0, r0 = cap, r1 = 0, c0 = cap, c1 = 0;
    for (let i = 0; i < L.length && n < cap; i++) {
      const s = L[i], m = s.material; if (!s.visible || m.opacity <= 0.002 || (s.root && (!s.root.visible || !s.root.parent))) continue;
      const a = n * 3, b = n * 4; let x = PB[a], y = PB[a + 1], z = PB[a + 2];
      P[a] = s.position.x; P[a + 1] = s.position.y; P[a + 2] = s.position.z;
      if (PB[a] !== x || PB[a + 1] !== y || PB[a + 2] !== z) { if (!p1) p0 = n; p1 = n + 1; }
      x = RB[a]; y = RB[a + 1]; z = RB[a + 2];
      R[a] = s.scale.x; R[a + 1] = s.scale.y; R[a + 2] = m.rotation;
      if (RB[a] !== x || RB[a + 1] !== y || RB[a + 2] !== z) { if (!r1) r0 = n; r1 = n + 1; }
      x = CB[b]; y = CB[b + 1]; z = CB[b + 2]; const w = CB[b + 3];
      C[b] = m.color.r; C[b + 1] = m.color.g; C[b + 2] = m.color.b; C[b + 3] = m.opacity;
      if (CB[b] !== x || CB[b + 1] !== y || CB[b + 2] !== z || CB[b + 3] !== w) { if (!c1) c0 = n; c1 = n + 1; }
      n++;
    }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; // lot vide : three.js ne le traite même pas
    // (rien de changé : fin = 0, uploadSpan ne fait rien ; un envoi resté en attente est gardé)
    uploadSpan(this.pos, p0, p1, true); uploadSpan(this.sr, r0, r1, true); uploadSpan(this.col, c0, c1, true);
  }
  clear() { for (const s of this.live) s.slot = -1; this.live.length = 0; this.geo.instanceCount = 0; }
  dispose() { this.clear(); this.group.delete(this); this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}

/** Particules ponctuelles groupées (gouttes d'ichor, de sang, étincelles) : un seul objet, un seul appel de dessin. */
export class ParticleBuffer {
  constructor(scene, { size = 0.07, map = null, blending = THREE.NormalBlending, cap = 1024 } = {}) {
    this.cap = cap; this.n = 0; this.head = 0;
    const geo = this.geo = new THREE.BufferGeometry();
    this.p = new Float32Array(cap * 3); this.c = new Float32Array(cap * 4); this.v = new Float32Array(cap * 3);
    this.age = new Float32Array(cap); this.life = new Float32Array(cap); this.a0 = new Float32Array(cap); this.g = new Float32Array(cap); this.floor = new Float32Array(cap); this.mode = new Uint8Array(cap);
    this.posAttr = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage); this.colAttr = new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", this.posAttr); geo.setAttribute("color", this.colAttr); geo.setDrawRange(0, 0);
    this.mat = new THREE.PointsMaterial({ size, map, vertexColors: true, transparent: true, depthWrite: false, blending });
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; scene.add(this.pts);
    this.first = this.top = 0; this.pts.visible = false;
  }
  /** Ajoute une particule (couleur THREE.Color). mode 0 : retombe et reste au sol ; 1 : rebondit ; 2 : traverse le sol. */
  emit(x, y, z, vx, vy, vz, color, alpha = 1, life = 0.6, gravity = 14, floor = 0.02, mode = 0) {
    if (this.off) return; // réglage « Effets et particules : Désactivés »
    const i = this.head; this.head = (this.head + 1) % this.cap; if (i >= this.top) this.top = i + 1;
    if (i < this.first) this.first = i;
    const a = i * 3, b = i * 4;
    this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz;
    this.c[b] = color.r; this.c[b + 1] = color.g; this.c[b + 2] = color.b; this.c[b + 3] = alpha;
    this.age[i] = 0; this.life[i] = life; this.a0[i] = alpha; this.g[i] = gravity; this.floor[i] = floor; this.mode[i] = mode;
  }
  update(dt) {
    if (!this.top) return;
    // Le tampon est circulaire. Ne pas retraverser ni retransmettre toutes
    // les places mortes avant la rafale courante à chaque image.
    let first = this.cap, last = -1;
    for (let i = this.first; i < this.top; i++) {
      if (this.age[i] >= this.life[i]) continue;
      const age = this.age[i] += dt, a = i * 3, b = i * 4;
      if (age >= this.life[i]) { this.c[b + 3] = 0; continue; }
      first = Math.min(first,i); last = i;
      this.v[a + 1] -= this.g[i] * dt;
      this.p[a] += this.v[a] * dt; this.p[a + 1] += this.v[a + 1] * dt; this.p[a + 2] += this.v[a + 2] * dt;
      const m = this.mode[i];
      if (m !== 2 && this.p[a + 1] < this.floor[i]) {
        this.p[a + 1] = this.floor[i];
        if (m === 1) { this.v[a + 1] *= -0.3; this.v[a] *= 0.6; this.v[a + 2] *= 0.6; } else { this.v[a] = this.v[a + 1] = this.v[a + 2] = 0; }
      }
      this.c[b + 3] = this.a0[i] * (1 - age / this.life[i]);
    }
    this.top = last + 1;
    this.first = this.top ? first : 0;
    const count = this.top - this.first;
    this.geo.setDrawRange(this.first,count);
    this.pts.visible = count > 0;
    if (!count) { this.head = 0; return; }
    uploadSpan(this.posAttr, first, this.top);
    uploadSpan(this.colAttr, first, this.top);
  }
  clear() {
    this.age.fill(0); this.life.fill(0);
    this.first = this.top = this.head = 0; this.geo.setDrawRange(0,0); this.pts.visible=false;
  }
  dispose() { this.pts.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
