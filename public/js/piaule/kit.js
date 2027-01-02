// La piaule : de quoi fabriquer un meuble en quelques mots. Chaque forme pose ses pièces ; tout finit en une géométrie par matière.
// Couleurs : "T" la teinte choisie par le joueur, "D" plus sombre, "L" plus claire, ou un code couleur.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const MATIERES = ["mat", "metal", "verre", "lum", "image"];
const C = new THREE.Color(), H = { h: 0, s: 0, l: 0 };
export class Kit {
  constructor() { this.p = []; this.lampes = []; this.assises = []; this.anim = null; }
  /** Ajoute une géométrie ; o : { m matière, rx, ry, rz rotations autour de son centre (x, y, z) } */
  g(g, x, y, z, col, o = {}) {
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry); g.translate(x, y, z); if (g.index) { const q = g.toNonIndexed(); g.dispose(); g = q; }
    if (this.pile) g.applyMatrix4(this.pile); this.p.push({ g, col, m: o.m || "mat" }); return this;
  }
  /** Bloc : (x, z) au centre, y au pied ; r : arrondi. */
  b(x, y, z, w, h, d, col = "T", o = {}) { const r = Math.min(o.r ?? .012, w / 2.01, h / 2.01, d / 2.01); return this.g(r > .004 ? new RoundedBoxGeometry(w, h, d, r > .05 ? 3 : 1, r) : new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, col, o); }
  /** Cylindre debout ; r2 : rayon du haut ; ax "x" ou "z" : couché, (x, y, z) au centre. */
  c(x, y, z, r, h, col = "T", o = {}) { const g = new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || (r > .25 ? 28 : r > .06 ? 18 : 10), 1, !!o.ouvert); if (o.ax === "x") g.rotateZ(Math.PI / 2); if (o.ax === "z") g.rotateX(Math.PI / 2); return this.g(g, x, o.ax || o.c ? y : y + h / 2, z, col, o); }
  s(x, y, z, r, col = "T", o = {}) { const g = new THREE.SphereGeometry(r, o.seg || (r > .2 ? 24 : 14), o.seg ? o.seg * .7 | 0 : r > .2 ? 16 : 10, 0, Math.PI * 2, 0, o.demi ? Math.PI / 2 : Math.PI); if (o.sx || o.sy || o.sz) g.scale(o.sx || 1, o.sy || 1, o.sz || 1); return this.g(g, x, y, z, col, o); }
  /** Anneau ; couché par défaut. */
  t(x, y, z, R, r, col = "T", o = {}) { const g = new THREE.TorusGeometry(R, r, r < .02 ? 6 : 10, o.seg || (R < .06 ? 12 : 30), o.arc || Math.PI * 2); if (!o.debout) g.rotateX(Math.PI / 2); return this.g(g, x, y, z, col, o); }
  /** Forme tournée : profil [[rayon, hauteur], …] depuis le bas. */
  l(x, y, z, prof, col = "T", o = {}) { return this.g(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), o.seg || 24), x, y, z, col, { ...o }); }
  /** Tige entre deux points. */
  tige(a, b, r, col = "T", o = {}) { const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(o.r2 ?? r, r, v.length(), o.seg || 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())); return this.g(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, col, o); }
  /** Tube courbe passant par des points. */
  tube(pts, r, col = "T", o = {}) { return this.g(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!o.ferme), o.pas || pts.length * 6, r, o.seg || 7, !!o.ferme), 0, 0, 0, col, o); }
  /** Dessin plat découpé, épais de e, debout face à +Z. */
  plat(pts, e, x, y, z, col = "T", o = {}) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: e, bevelEnabled: false }); return this.g(g, x, y, z, col, o); }
  /** Image de la planche : case n, posée face à +Z (ou couchée au sol). */
  img(x, y, z, w, h, n, o = {}) { const g = new THREE.PlaneGeometry(w, h); g.userData.n = n; if (o.sol) g.rotateX(-Math.PI / 2); if (o.rond) { const q = new THREE.CircleGeometry(w / 2, 40); q.userData.n = n; if (o.sol) q.rotateX(-Math.PI / 2); g.dispose(); this.imgs = (this.imgs || 0) + 1; return this.ajImg(q, x, y, z, o); } return this.ajImg(g, x, y, z, o); }
  ajImg(g, x, y, z, o) { const n = g.userData.n; this.g(g, x, y, z, "ffffff", { ...o, m: "image" }); const q = g.parameters || {}; Object.assign(this.p[this.p.length - 1], { n, r: o.rond ? 1 : (q.width || 1) / (q.height || 1) }); return this; }
  /** Quatre pieds aux coins. */
  pieds(w, d, h, col = "7a5232", r = .025, o = {}) { for (const a of [-1, 1]) for (const b of [-1, 1]) o.carre ? this.b(a * (w / 2 - r), 0, b * (d / 2 - r), r * 2, h, r * 2, col, o) : this.c(a * (w / 2 - r * 1.4), 0, b * (d / 2 - r * 1.4), r * .7, h, col, { r2: r, ...o }); return this; }
  /** Décale et tourne tout ce que fait f. */
  en(x, y, z, ry, f, k = 1) { const a = this.pile, m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); if (k !== 1) m.scale(new THREE.Vector3(k, k, k)); this.pile = a ? a.clone().multiply(m) : m; f(this); this.pile = a; return this; }
  lampe(x, y, z, c = "ffd9a0", i = 1) { this.lampes.push([x, y, z, c, i]); return this; }
  assise(x, y, z, ry = 0, couche = 0) { this.assises.push([x, y, z, ry, couche]); return this; }
  /** Une géométrie par matière, couleurs posées dans les sommets. uvImage(n) → [u0, v0, u1, v1] */
  fini(teinte, uvImage) {
    const par = {}, B = new THREE.Box3();
    for (const q of this.p) {
      const { g, m } = q, n = g.attributes.position.count; if (!g.attributes.normal) g.computeVertexNormals(); for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); g.morphAttributes = {};
      if ("TDL".includes(q.col)) { C.set(teinte); if (q.col !== "T") { C.getHSL(H); C.setHSL(H.h, H.s, q.col === "D" ? H.l * .68 : Math.min(.96, H.l + (1 - H.l) * .38)); } } else C.set("#" + q.col); const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } g.setAttribute("color", new THREE.BufferAttribute(a, 3));
      if (m === "image") { const u = g.attributes.uv, [x0, y0, x1, y1] = uvImage(q.n, q.r || 1); for (let i = 0; i < n; i++) u.setXY(i, x0 + (x1 - x0) * u.getX(i), y0 + (y1 - y0) * u.getY(i)); } else if (m !== "image") g.deleteAttribute("uv");
      g.computeBoundingBox(); B.union(g.boundingBox); (par[m] ||= []).push(g);
    }
    const r = {}; for (const m in par) { r[m] = mergeGeometries(par[m]); for (const g of par[m]) g.dispose(); } this.p.length = 0; return { geos: r, boite: B, lampes: this.lampes, assises: this.assises, anim: this.anim };
  }
}
