// La piaule : la pièce et ses objets. Une seule géométrie par modèle et par teinte, un seul dessin par matière, ombres figées.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import P from "../../../shared/piaule.js";
import { Kit } from "./kit.js";
import { Planche } from "./images.js";
import { Surfaces } from "./surfaces.js";
import * as F1 from "./formes1.js";
import * as F2 from "./formes2.js";
import * as F3 from "./formes3.js";
import * as F4 from "./formes4.js";
import { fabriqueCochon, chargeCochon } from "../cochons.js";

const FORMES = { ...F1, ...F2, ...F3, ...F4 }, M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), V = new THREE.Vector3(), W = new THREE.Vector3(), S3 = new THREE.Vector3(), Q = new THREE.Quaternion(), AY = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), rayon = new THREE.Ray(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3();
const AMB = { jour: { ciel: 0xf4f8ff, sol: 0xb8aa98, h: 1.12, s: 1.8, c: 0xfff3e4, e: .34, l: .25 }, doux: { ciel: 0xffe8d0, sol: 0xb89a80, h: .62, s: 1.15, c: 0xffca94, e: .2, l: .75 }, soir: { ciel: 0xd8b8d8, sol: 0x6a5060, h: .34, s: .3, c: 0xff9a6a, e: .14, l: 1.35 }, nuit: { ciel: 0x6a80c8, sol: 0x20243a, h: .15, s: .1, c: 0x8aa4ff, e: .04, l: 1.6 } };
/** Formes creuses : on passe au travers de leur milieu. [x, z, largeur, profondeur, bas, haut] */
const TROUS = { arche: [[-.85, 0, .3, .16, 0, 2.4], [.85, 0, .3, .16, 0, 2.4]], tipi: [], arc: [[0, -.35, .34, .3, 0, .4]], toboggan: [[0, -.2, .5, 1.1, 0, .9]], corde: [[0, 0, 1.3, .1, 0, .9]], suspendu: [[0, -.25, .9, .7, 0, 1]], boue: [], paillasson: [], balancoire: [[-.85, 0, .2, .9, 0, 1.9], [.85, 0, .2, .9, 0, 1.9], [0, 0, .56, .24, .4, .52]], cabane: [[0, 0, 1, 2, 0, .45]], baldaquin: [[0, 0, 1.7, 2.1, 0, .5]], mezzanine: [[0, 0, 1.5, 2, 1.45, 2], [-.74, -1, .1, .1, 0, 1.5], [.74, -1, .1, .1, 0, 1.5], [.74, 1, .1, .1, 0, 1.5]] };

export class Piece {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x14161c); this.scene.userData.fx = { interieur: true }; /* pas de reflets d'objectif ni de halo de nuit dans une chambre */ this.planche = new Planche(); this.surf = new Surfaces(); this.modeles = new Map(); this.lots = new Map(); this.objets = new Map(); this.cochons = new Map(); this.mur = []; this.corps = [];
    const pm = new THREE.PMREMGenerator(renderer), re = new RoomEnvironment(); this.env = pm.fromScene(re, .04); pm.dispose(); re.dispose?.(); this.scene.environment = this.env.texture;
    const T = THREE, st = o => new T.MeshStandardMaterial({ vertexColors: true, ...o }); this.M = { mat: st({ roughness: .78 }), metal: st({ roughness: .3, metalness: .85 }), verre: st({ roughness: .08, transparent: true, opacity: .34, depthWrite: false }), lum: new T.MeshBasicMaterial({ vertexColors: true }), image: new T.MeshStandardMaterial({ map: this.planche.tex, roughness: .72, emissive: 0xffffff, emissiveMap: this.planche.tex, emissiveIntensity: .1 }) }; this.plinthe = new T.MeshStandardMaterial({ color: 0xf6f3ec, roughness: .6 });
    this.hemi = new T.HemisphereLight(0xffffff, 0xd8cfc4, 1.5); this.sol = new T.DirectionalLight(0xffffff, 2); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -.0006; this.sol.shadow.normalBias = .025; this.sol.shadow.autoUpdate = false; this.scene.add(this.hemi, this.sol, this.sol.target);
    this.pts = Array.from({ length: P.LIMITES.lampes }, () => { const l = new T.PointLight(0xffd9a0, 0, 9, 1.7); this.scene.add(l); return l; }); this.murs = new T.Group(); this.scene.add(this.murs); this.ambiance = 0;
  }
  // ---------- Modèles ----------
  /** Modèle d'un article dans une teinte : géométries, boîte, lampes, places assises. */
  modele(id, teinte) {
    const o = P.OBJETS.get(id); if (!o) return null; const k = id + "|" + teinte; let m = this.modeles.get(k); if (m) return m;
    if (this.modeles.size > 160 || this.planche.L.size > 58) this.menage();
    const kit = new Kit(); try { FORMES[o.forme](kit, ...o.p.map((v, i) => o.forme === "tableau" && i === 3 && v === "T" ? "T" : v)); } catch (e) { console.error("meuble", id, e); kit.p.length = 0; kit.b(0, 0, 0, .4, .4, .4, "T"); }
    const avant = this.planche.lots; m = kit.fini("#" + P.TEINTES[teinte], (n, r) => { const c = this.planche.case(n, r); (m ||= {}); return this.planche.uv(c); }); m.o = o; m.k = k; m.cases = !!m.geos.image; if (o.pose === "M") { m.boite.min.z = Math.min(m.boite.min.z, 0); } this.modeles.set(k, m);
    if (this.planche.lots !== avant) this.replanche(k); return m;
  }
  /** Rend les modèles que plus rien ne montre ; la planche d'images ne garde que ce qui sert. */
  menage() {
    for (const [k, m] of [...this.modeles]) if (!this.lots.has(k)) { for (const g of Object.values(m.geos)) g.dispose(); this.modeles.delete(k); } if (this.planche.L.size <= 58) return;
    this.planche.dispose(); this.planche = new Planche(); this.M.image.map = this.M.image.emissiveMap = this.planche.tex; this.M.image.needsUpdate = true; this.replanche(); this.planche.envoie();
  }
  /** La planche d'images a grandi : les modèles qui s'en servent sont refaits. */
  replanche(sauf) { for (const [k, m] of [...this.modeles]) if (m.cases) { for (const g of Object.values(m.geos)) g.dispose(); this.modeles.delete(k); } for (const L of this.lots.values()) { const [id, t] = L.k.split("|"), m = this.modele(id, +t); if (m.cases) for (const q of L.mailles) q.geometry = m.geos[q.userData.m]; } }
  // ---------- Objets posés ----------
  /** Vu de dehors, ce qui tient au mur ou au plafond le plus proche ne doit pas boucher la vue. */
  masque(cam) {
    const { w, d, h } = this.taille, c = cam ? (cam.z < -d / 2 ? 1 : 0) | (cam.x > w / 2 ? 2 : 0) | (cam.z > d / 2 ? 4 : 0) | (cam.x < -w / 2 ? 8 : 0) | (cam.y > h ? 16 : 0) : 0; if (c === this.caches && !this.masqueSale) return; this.caches = c; this.masqueSale = false; const L = new Set();
    for (const q of this.objets.values()) { const p = q.m?.o.pose; let v = false; if (p === "H") v = !!(c & 16); else if (p === "M") { const a = ((q.o[4] + 45) / 90 | 0) % 4, x = q.o[1] / 100, z = q.o[3] / 100; v = a === 0 ? !!(c & 1) && z < -d / 2 + .1 : a === 3 ? !!(c & 2) && x > w / 2 - .1 : a === 2 ? !!(c & 4) && z > d / 2 - .1 : !!(c & 8) && x < -w / 2 + .1; } if (v !== !!q.cache) { q.cache = v; L.add(q.lot); for (const t of q.lot.mailles) t.setMatrixAt(q.i, this.mx(q)); } }
    for (const l of L) for (const t of l.mailles) { t.instanceMatrix.needsUpdate = true; t.computeBoundingSphere(); }
  }
  mx(q) { return q.cache ? ZERO : q.mat; }
  renomme(a, b) { const q = this.objets.get(a); if (!q) return; this.objets.delete(a); q.k = b; this.objets.set(b, q); }
  matrice(o, out = M4) { const e = o[6] / 100; return out.compose(V.set(o[1] / 100, o[2] / 100, o[3] / 100), Q.setFromAxisAngle(AY, o[4] * Math.PI / 180), S3.set(e, e, e)); }
  pose(k, o) {
    const v = this.objets.get(k); if (v) this.ote(k, true); const q = { k, o: [...o], lot: null, m: null, mat: this.matrice(o).clone(), inv: null }; q.inv = q.mat.clone().invert(); this.objets.set(k, q);
    if (o[0].startsWith("cs:")) { const id = o[0].slice(3), g = new THREE.Group(), s = fabriqueCochon(id); s.position.y = .215; s.rotation.y = Math.PI; g.add(s); g.matrixAutoUpdate = false; g.matrix.copy(q.mat); this.scene.add(g); q.groupe = g; q.char = { bag: s }; q.boite = new THREE.Box3(new THREE.Vector3(-.2, 0, -.05), new THREE.Vector3(.2, .46, .5)); chargeCochon(id).then(() => this.ombres()); this.ombres(); return q; }
    const m = q.m = this.modele(o[0], o[5]); q.boite = m.boite; let L = this.lots.get(m.k); if (!L) this.lots.set(m.k, L = { k: m.k, n: 0, cap: 0, L: [], mailles: [] }); if (L.n >= L.cap) this.agrandit(L, m); q.lot = L; q.i = L.n; L.L[L.n++] = q; for (const t of L.mailles) { t.count = L.n; t.setMatrixAt(q.i, q.mat); t.instanceMatrix.needsUpdate = true; t.computeBoundingSphere(); } this.planche.envoie(); this.ombres(); this.lampesSales = this.masqueSale = true; return q;
  }
  agrandit(L, m) { L.cap = L.cap ? L.cap * 2 : 2; for (const t of L.mailles) { t.removeFromParent(); t.dispose(); } L.mailles = Object.entries(m.geos).map(([k, g]) => { const t = new THREE.InstancedMesh(g, this.M[k], L.cap); t.userData.m = k; t.count = L.n; t.castShadow = (k === "mat" || k === "metal") && m.o.pose !== "T" && m.o.pose !== "H"; t.receiveShadow = k !== "lum" && k !== "verre"; if (k === "verre") t.renderOrder = 2; for (let i = 0; i < L.n; i++) t.setMatrixAt(i, this.mx(L.L[i])); this.scene.add(t); return t; }); }
  /** Déplace sans rien reconstruire (pendant qu'on le tient). */
  bouge(k, o) { const q = this.objets.get(k); if (!q) return; if (q.o[0] !== o[0] || q.o[5] !== o[5]) return this.pose(k, o); q.o = [...o]; this.matrice(o, q.mat); q.inv.copy(q.mat).invert(); if (q.groupe) { q.groupe.matrix.copy(q.mat); q.groupe.matrixWorldNeedsUpdate = true; } else for (const t of q.lot.mailles) { t.setMatrixAt(q.i, this.mx(q)); t.instanceMatrix.needsUpdate = true; t.computeBoundingSphere(); } this.masqueSale = true; this.ombres(); if (q.m?.lampes.length) this.lampesSales = true; }
  ote(k, garde = false) {
    const q = this.objets.get(k); if (!q) return; this.objets.delete(k); if (q.groupe) { q.groupe.removeFromParent(); for (const m of q.char.bag.children) if (m.material && !m.material.userData.shared) m.material.dispose(); } else { const L = q.lot, d = L.L[--L.n]; L.L.length = L.n; if (d !== q) { L.L[q.i] = d; d.i = q.i; } if (!L.n && !garde) { for (const t of L.mailles) { t.removeFromParent(); t.dispose(); } this.lots.delete(L.k); } else for (const t of L.mailles) { t.count = L.n; if (d !== q) t.setMatrixAt(d.i, this.mx(d)); t.instanceMatrix.needsUpdate = true; t.visible = true; t.computeBoundingSphere(); } } this.ombres(); this.lampesSales = true;
  }
  ombres() { this.ombre = true; this.corpsSales = true; }
  // ---------- Murs ----------
  batit(t, m, s, p, a) {
    this.taille = P.TAILLES[t]; this.habits = { m, s, p }; for (const x of [...this.murs.children]) { x.removeFromParent(); x.geometry.dispose(); } const { w, d, h } = this.taille, g = this.murs;
    const plan = (W0, H0, x, y, z, ry, rx, r) => { const q = new THREE.PlaneGeometry(W0, H0), mt = this.surf.matiere(r), k = mt.userData.metres, u = q.attributes.uv; if (k) for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * W0 / k, u.getY(i) * H0 / k); else for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(1, Math.round(W0 / H0)), u.getY(i)); const e = new THREE.Mesh(q, mt); e.position.set(x, y, z); e.rotation.set(rx, ry, 0); e.receiveShadow = true; e.updateMatrix(); e.matrixAutoUpdate = false; g.add(e); return e; };
    this.mur = [plan(w, h, 0, h / 2, -d / 2, 0, 0, m[0]), plan(d, h, w / 2, h / 2, 0, -Math.PI / 2, 0, m[1]), plan(w, h, 0, h / 2, d / 2, Math.PI, 0, m[2]), plan(d, h, -w / 2, h / 2, 0, Math.PI / 2, 0, m[3])]; this.plancher = plan(w, d, 0, 0, 0, 0, -Math.PI / 2, s); this.plafond = plan(w, d, 0, h, 0, 0, Math.PI / 2, p);
    for (const [W0, x, z, ry] of [[w, 0, -d / 2 + .008, 0], [w, 0, d / 2 - .008, 0], [d, -w / 2 + .008, 0, 1], [d, w / 2 - .008, 0, 1]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(ry ? .016 : W0, .09, ry ? W0 : .016), this.plinthe); b.position.set(x, .045, z); b.receiveShadow = true; g.add(b); }
    this.surf.garde(new Set([...m, s, p].map(r => r.join(":")))); const R = Math.hypot(w, d) / 2 + .6, c = this.sol.shadow.camera; this.sol.position.set(w * .18 + 1.5, h + 7, d * .25 + 2.5); this.sol.target.position.set(0, 0, 0); c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 18; c.updateProjectionMatrix(); this.regleAmb(a ?? this.ambiance); this.ombres();
  }
  regleAmb(a) { this.ambiance = a; const q = AMB[P.AMBIANCES[a]]; this.hemi.color.set(q.ciel); this.hemi.groundColor.set(q.sol); this.hemi.intensity = q.h; this.sol.intensity = q.s; this.sol.color.set(q.c); this.scene.environmentIntensity = q.e; this.lampesSales = true; }
  // ---------- Lampes : six vraies lumières au plus, pour les plus proches du regard ----------
  allume(cam) {
    const L = []; for (const q of this.objets.values()) if (q.m) for (const l of q.m.lampes) { V.set(l[0], l[1], l[2]).applyMatrix4(q.mat); L.push({ x: V.x, y: V.y, z: V.z, c: l[3] === "T" ? P.TEINTES[q.o[5]] : l[3], i: l[4], d: V.distanceToSquared(cam), q }); } L.sort((a, b) => a.d - b.d); const k = AMB[P.AMBIANCES[this.ambiance]].l;
    this.pts.forEach((p, i) => { const l = L[i]; p.userData.l = l || null; if (!l) { p.intensity = 0; return; } p.position.set(l.x, Math.min(l.y, this.taille.h - .15), l.z); p.color.set("#" + l.c); p.intensity = p.userData.i = l.i * k * 2.3; });
  }
  /** Chaque image : feu qui vacille, boule à facettes, enceintes qui battent. */
  anime(t, dt, basse) { for (const p of this.pts) { const l = p.userData.l, n = l?.q.m.anim; if (n === "feu") p.intensity = p.userData.i * (.85 + .15 * Math.sin(t * 11) * Math.sin(t * 7.3)); else if (n === "rampe") p.intensity = p.userData.i * (Math.sin(t * 37) * Math.sin(t * 2.3 + p.position.x) > .86 ? .35 : 1); else if (n === "phares") { const k = t * .16 % 1, e = Math.exp(-(((k - .5) / .09) ** 2)); p.intensity = p.userData.i * (.18 + 1.5 * e); } else if (n === "disco") p.color.setHSL(t * .16 % 1, .9, .6); } if (basse > .02 || this.bat) { this.bat = basse > .02; for (const L of this.lots.values()) if (L.n && L.L[0].m.anim === "basse") { const e = 1 + basse * .035; for (const m of L.mailles) { for (let i = 0; i < L.n; i++) m.setMatrixAt(i, M4.copy(L.L[i].mat).scale(S3.set(e, e, e))); m.instanceMatrix.needsUpdate = true; } } } }
  // ---------- Viser ----------
  /** Premier objet touché par le rayon : { k, point, normale, d } ; sauf : identifiant ignoré. */
  pique(ray, sauf = null, seul = null) {
    let m = null; const cand = []; for (const q of this.objets.values()) { if (q.cache || q.k === sauf || seul && !seul(q)) continue; rayon.copy(ray).applyMatrix4(q.inv); if (rayon.intersectBox(q.boite, W)) cand.push([W.applyMatrix4(q.mat).distanceTo(ray.origin), q]); } cand.sort((a, b) => a[0] - b[0]);
    for (const [d0, q] of cand) { if (m && d0 > m.d) break; if (q.groupe) { if (!m || d0 < m.d) m = { q, k: q.k, d: d0, point: ray.at(d0, new THREE.Vector3()), normale: new THREE.Vector3(0, 1, 0) }; continue; } rayon.copy(ray).applyMatrix4(q.inv); for (const g of Object.values(q.m.geos)) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) { A.fromArray(p, i); B.fromArray(p, i + 3); D.fromArray(p, i + 6); const h = rayon.intersectTriangle(A, B, D, false, W); if (!h) continue; W.applyMatrix4(q.mat); const e = W.distanceTo(ray.origin); if (m && e >= m.d) continue; N.subVectors(B, A).cross(D.clone().sub(A)).normalize().transformDirection(q.mat); if (N.dot(ray.direction) > 0) N.negate(); m = { q, k: q.k, d: e, point: W.clone(), normale: N.clone() }; } } }
    return m;
  }
  /** Mur, sol ou plafond touché depuis l'intérieur ou l'extérieur. */
  piquePiece(ray, dessus = true) { const { w, d, h } = this.taille; let m = null; for (const [i, n, e] of [["s", [0, 1, 0], 0], ["p", [0, -1, 0], h], [0, [0, 0, 1], -d / 2], [1, [-1, 0, 0], w / 2], [2, [0, 0, -1], d / 2], [3, [1, 0, 0], -w / 2]]) { const v = ray.direction.x * n[0] + ray.direction.y * n[1] + ray.direction.z * n[2]; if (v > -1e-4) continue; const a = n[0] ? 0 : n[1] ? 1 : 2, t = (e - ray.origin.getComponent(a)) / ray.direction.getComponent(a); if (t < 0 || m && t >= m.d) continue; const p = ray.at(t, new THREE.Vector3()); if (Math.abs(p.x) > w / 2 + .01 || Math.abs(p.z) > d / 2 + .01 || p.y < -.01 || p.y > h + .01) continue; m = { i, d: t, point: p, normale: new THREE.Vector3(...n) }; } return m; }
  // ---------- Marcher : boîtes tournées des meubles ----------
  refaitCorps() {
    this.corps = []; for (const q of this.objets.values()) { const o = P.OBJETS.get(q.o[0]), pose = o?.pose || "S"; if (pose === "T" || pose === "H") continue; const e = q.o[6] / 100, trous = o && TROUS[o.p[0]], b = q.boite, L = trous ? trous.map(t => [t[0], t[1], t[2] / 2, t[3] / 2, t[4], t[5]]) : [[(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, (b.max.x - b.min.x) / 2, (b.max.z - b.min.z) / 2, b.min.y, b.max.y]]; const a = q.o[4] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      for (const [x, z, hx, hz, y0, y1] of L) { const bas = q.o[2] / 100 + y0 * e, haut = q.o[2] / 100 + y1 * e; if (bas > 1.75 || pose === "M" && hz * 2 * e < .18 || haut - bas < .03) continue; this.corps.push({ x: q.o[1] / 100 + (x * c + z * s) * e, z: q.o[3] / 100 + (-x * s + z * c) * e, hx: hx * e, hz: hz * e, c, s, bas, haut, q }); } } this.corpsSales = false;
  }
  /** Repousse un corps rond ; rend la hauteur du sol sous ses pieds. */
  cogne(p, r = .24) {
    if (this.corpsSales) this.refaitCorps(); const { w, d } = this.taille; let sol = 0; for (let n = 0; n < 2; n++) for (const b of this.corps) { const dx = p.x - b.x, dz = p.z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, qx = Math.max(-b.hx, Math.min(b.hx, lx)), qz = Math.max(-b.hz, Math.min(b.hz, lz)), ex = lx - qx, ez = lz - qz, l = Math.hypot(ex, ez); if (l >= r || b.bas > p.y + 1.7) continue; if (b.haut <= p.y + .42) { if (l < r * .7 && b.haut > sol) sol = b.haut; continue; } let ux, uz, e; if (l > 1e-5) { ux = ex / l; uz = ez / l; e = r - l; } else { const a = b.hx - Math.abs(lx), c = b.hz - Math.abs(lz); if (a < c) { ux = Math.sign(lx) || 1; uz = 0; e = a + r; } else { ux = 0; uz = Math.sign(lz) || 1; e = c + r; } } p.x += (ux * b.c + uz * b.s) * e; p.z += (-ux * b.s + uz * b.c) * e; }
    p.x = Math.max(-w / 2 + r, Math.min(w / 2 - r, p.x)); p.z = Math.max(-d / 2 + r, Math.min(d / 2 - r, p.z)); return sol;
  }
  dispose() {
    for (const k of [...this.objets.keys()]) this.ote(k); for (const L of this.lots.values()) for (const t of L.mailles) { t.removeFromParent(); t.dispose(); } this.lots.clear(); for (const m of this.modeles.values()) for (const g of Object.values(m.geos)) g.dispose(); this.modeles.clear(); for (const x of this.murs.children) x.geometry.dispose(); this.murs.clear(); this.surf.dispose(); this.planche.dispose(); for (const m of Object.values(this.M)) m.dispose(); this.plinthe.dispose(); this.env.dispose(); this.sol.shadow.map?.dispose(); this.sol.dispose(); for (const p of this.pts) p.dispose(); this.scene.environment = null; this.scene.clear();
  }
}
