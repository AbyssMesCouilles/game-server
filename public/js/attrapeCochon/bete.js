// Attrape-cochon : le cochon en entier. Le corps et le groin sont ceux des sacs à dos ; ici on lui donne quatre vraies pattes et de la vie.
import * as THREE from "three";
import AC from "../../../shared/attrapeCochon.js";
import { chargeCochon, fabriqueCochon, balanceGroin, groink } from "../cochons.js";
import { audio } from "../audio.js";

const A = AC.ACTE, TAU = Math.PI * 2, ECHELLE = 1.42;
const lisse = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// place des hanches (repère de la bête : avant = +Z), par cochon ; x écart, ar / av arrière et avant, e épaisseur
const P0 = { x: .1, ar: -.11, av: .09, e: 1, y: .015 }, PATTES = { cochon_bierre: { x: .08, ar: -.07, av: .07 }, cochon_citron: { ar: -.07, av: .13 }, cochon_cube: { x: .13, ar: -.13, av: .15 }, cochon_debile: { x: .11, av: .13 }, cochon_ferrero: { ar: -.08, av: .12 }, cochon_coquillage: { ar: -.06, av: .15 }, cochon_cochanus: { x: .12, ar: -.1, av: .1, e: 1.15 }, cochon_jiangshi: { ar: -.08, av: .12 }, cochon_statue: { ar: -.1, av: .14 } };
const CUISSE = .088, TIBIA = .092; // dans l'unité du modèle
let pattesGeo = null; const teintes = new Map();

/** Couleur de la peau près des pattes, lue une fois sur le modèle. */
async function teinte(id, modele) {
  if (teintes.has(id)) return teintes.get(id); const c = new THREE.Color(0xe8a0a8); teintes.set(id, c);
  try {
    const m = modele.children.filter(q => q.name === "repos" || q.name === "detail" || q.isMesh && !q.morphTargetInfluences).sort((a, b) => b.geometry.index.count - a.geometry.index.count)[0] || modele.children[0], g = m.geometry, p = g.attributes.position, uv = g.attributes.uv, col = g.attributes.color, map = m.material.map?.image;
    let px = null, w = 0, h = 0; if (map && uv) { const cv = document.createElement("canvas"); w = cv.width = h = cv.height = 128; const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(map, 0, 0, w, h); px = x.getImageData(0, 0, w, h).data; }
    const L = []; for (let i = 0; i < p.count; i += 3) { const y = p.getY(i), x = Math.abs(p.getX(i)); if (y > -.19 && y < -.08 && x > .05 && x < .2) { let r = 1, v = 1, b = 1; if (px) { const u = ((uv.getX(i) % 1 + 1) % 1) * (w - 1) | 0, t = ((uv.getY(i) % 1 + 1) % 1) * (h - 1) | 0, k = (t * w + u) * 4; const q = new THREE.Color().setRGB(px[k] / 255, px[k + 1] / 255, px[k + 2] / 255, THREE.SRGBColorSpace); r = q.r; v = q.g; b = q.b; } if (col) { r *= col.getX(i); v *= col.getY(i); b *= col.getZ(i); } L.push([r, v, b, r + v + b]); } }
    if (L.length > 20) { L.sort((a, b) => a[3] - b[3]); const k = L.slice(L.length * .45 | 0, L.length * .8 | 0), s = [0, 0, 0]; for (const q of k) for (let i = 0; i < 3; i++) s[i] += q[i] / k.length; c.setRGB(...s).multiply(m.material.color || new THREE.Color(1, 1, 1)); }
  } catch { /* couleur de peau par défaut */ }
  return c;
}
/** Quatre pattes à deux articulations, une seule géométrie : peau, puis sabot fendu. */
function geoPattes() {
  if (pattesGeo) return pattesGeo; const pos = [], nor = [], col = [], si = [], sw = [], idx = [], N = 12, R = [[0, .052], [.03, .054], [.06, .046], [CUISSE, .038], [CUISSE + .03, .034], [CUISSE + .055, .031], [CUISSE + .062, .037], [CUISSE + TIBIA, .041], [CUISSE + TIBIA, .001]];
  for (let j = 0; j < 4; j++) { const b0 = pos.length / 3; R.forEach(([d, r], i) => { for (let k = 0; k <= N; k++) { const a = k / N * TAU, s = Math.sin(a), c = Math.cos(a), sabot = d >= CUISSE + .062, fente = sabot && c > .55 && Math.abs(s) < .3 ? .78 : 1;
    pos.push(s * r, -d, c * r * (sabot ? 1.12 : 1) * fente); nor.push(s, i === R.length - 1 ? -1 : .1, c); const v = sabot ? .16 : 1; col.push(v, v * .9, v * .9); const g = lisse((d - CUISSE + .025) / .05); si.push(1 + j * 2, 2 + j * 2, 0, 0); sw.push(1 - g, g, 0, 0); } });
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < N; k++) { const p = b0 + i * (N + 1) + k, q = p + N + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); } }
  const g = pattesGeo = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); g.userData.shared = true; return g;
}
/** Modèle chargé et prêt avant qu'on le voie. */
export async function prepareBete(id) { const m = await chargeCochon(id); if (m) await teinte(id, m); return !!m; }

const V = new THREE.Vector3(), Q = new THREE.Quaternion();
export class Bete {
  constructor(scene, id) {
    this.id = id; this.root = new THREE.Group(); this.root.rotation.order = "YXZ"; this.corps = new THREE.Group(); this.corps.rotation.order = "YXZ"; this.root.scale.setScalar(ECHELLE); this.root.add(this.corps);
    const T = this.T = { ...P0, ...PATTES[id] }; this.bas = CUISSE + TIBIA - .05; // hauteur du ventre, pattes un peu pliées
    this.sac = fabriqueCochon(id); this.sac.rotation.y = Math.PI; this.sac.position.set(0, .22, -.18); this.corps.add(this.sac); this.char = { bag: this.sac };
    const os = [new THREE.Bone()], M = this.peau = new THREE.MeshStandardMaterial({ color: teintes.get(id) || 0xe8a0a8, vertexColors: true, roughness: .62 });
    this.hanches = []; for (const [x, z] of [[1, T.av], [-1, T.av], [1, T.ar], [-1, T.ar]]) { const h = new THREE.Bone(), g = new THREE.Bone(); h.position.set(x * T.x, .05 + T.y, z); g.position.y = -CUISSE; h.add(g); os[0].add(h); os.push(h, g); this.hanches.push([h, g, x]); }
    const geo = geoPattes().clone(); { const p = geo.attributes.position, s = geo.attributes.skinIndex; for (let i = 0; i < p.count; i++) { const [h] = this.hanches[(s.getX(i) - 1) / 2]; p.setXYZ(i, p.getX(i) * T.e + h.position.x, p.getY(i) + h.position.y, p.getZ(i) * T.e + h.position.z); } } this.geo = geo;
    const m = this.pattes = new THREE.SkinnedMesh(geo, M); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.add(os[0]); this.corps.add(m); this.corps.updateMatrixWorld(true); m.bind(new THREE.Skeleton(os)); this.os = os[0];
    this.n = A.calme; this.t = 0; this.phase = 0; this.k = 0; this.dit = 0; this.cri1 = 0; this.ru = null; this.et = 0; this.etV = 0; this.pas = this.tang = this.roul = this.lacet = this.haut = 0; this.ecr = 0; this.ecrV = 0; this.vy = 0; scene.add(this.root);
  }
  acte(n) { if (n === this.n) return; const v = this.n; this.n = n; this.t = 0; if (n === A.double) this.cri("surprise"); else if (n === A.sonne) this.cri("couine"); else if (n === A.souffle) this.cri("soupir"); else if (n === A.derape) this.ecrV -= 2; else if (v === A.lance && n !== A.tenu) { this.ecrV -= 4; } else if (n === A.saute) this.ecrV += 3; }
  peur(k) { this.k = k; }
  ruade(dir, s) { this.ru = { dir, t: 0, dur: s, fin: 0 }; }
  ruadeFin(ok) { if (this.ru) { this.ru.fin = ok ? .55 : 1; this.ru.t = this.ru.dur; } this.cri(ok ? "contact" : "couine"); this.ecrV += 4; }
  etire(k) { this.etV = Math.max(0, Math.min(1, k)); }
  /** Un cri : la voix du cochon, et le couinement par-dessus quand il panique. */
  cri(sorte) {
    const t = performance.now(); if (t < this.cri1) return; const s = this.son?.(this.root.position) || { vol: 1 }; if (s.vol < .02) return; this.cri1 = t + (sorte === "panique" ? 650 : 350);
    if (sorte === "contact" || sorte === "fier" || sorte === "soupir") groink(this.char, { ...s, vol: s.vol * (sorte === "soupir" ? .6 : .9) }, .3, sorte !== "panique"); else { audio.play("cochonJeu", { ...s, s: "couine", cochon: this.id, k: sorte === "surprise" ? .7 : .45 + .55 * this.k, vol: s.vol * .9 }); if (Math.random() < .4) groink(this.char, { ...s, vol: s.vol * .6 }, .5, false); }
  }
  /** Où poser une main sur son flanc (monde) : P le contact, F le sens des doigts, N le creux de la main. */
  prises(cote, P, F, N) {
    const s = cote === "Left" ? 1 : -1; this.corps.updateMatrixWorld(); this.corps.getWorldQuaternion(Q); P.set(s * .185, .17, .0); this.corps.localToWorld(P); N.set(-s, .25, 0).normalize().applyQuaternion(Q); F.set(-s * .25, -.25, 1).normalize().applyQuaternion(Q);
  }
  /** v : vitesse en plan (m/s), vy : vitesse verticale. */
  update(dt, v = 0, vy = 0, loin = false) {
    const n = this.n, t = this.t += dt, k = this.k, tenu = n === A.tenu; let pas = this.pas, tang = 0, roul = 0, lacet = 0, haut = 0, amp = 0, mode = 0, plie = .35; this.tps = (this.tps || 0) + dt; const T = this.tps;
    const court = n === A.galope || n === A.feinte || n === A.trotte || n === A.derape && v > 3;
    if (court) { const f = v > 5.5 ? 1.25 : .7; this.phase += v * dt / f * TAU; amp = Math.min(1.05, .35 + v * .08); mode = v > 5.5 ? 2 : 1; if (mode === 2) { tang = Math.sin(this.phase + .6) * .17; haut = Math.max(0, Math.sin(this.phase)) * .07; } else { haut = Math.abs(Math.sin(this.phase)) * .018; roul = Math.sin(this.phase) * .05; } }
    switch (n) {
      case A.calme: { const u = (T % 4.2) / 4.2; tang = .2 * lisse(Math.sin(u * TAU) * 1.5 + .4) + Math.sin(T * 13) * .018 * (u < .5 ? 1 : 0); lacet = Math.sin(T * .9) * .16; plie = .32; break; } // il renifle le sol
      case A.regarde: tang = -.12 - Math.sin(Math.min(1, t * 7) * Math.PI) * .1; haut = .015; plie = .15; break;
      case A.double: { const u = Math.min(1, t / .2); tang = -.28 * lisse(u); haut = .01; plie = .08; lacet = Math.sin(T * 50) * .015; break; }
      case A.moulin: this.phase += dt * 11 * TAU; amp = 1.1; mode = 3; tang = -.16; haut = Math.sin(T * 90) * .006; roul = Math.sin(T * 61) * .03; plie = .5; break;
      case A.derape: lacet = .95 * lisse(t * 6) * this.sens(); roul = -.2 * this.sens(); tang = -.1; if (v <= 3) plie = .1; amp *= .25; break;
      case A.feinte: roul = this.sens() * (t < .18 ? .34 : -.28); break;
      case A.bluffe: { tang = .2; const u = Math.max(0, Math.sin(t * 15)); this.gratte = u; haut = -.01; plie = .45; break; }
      case A.saute: case A.lance: tang = Math.max(-.7, Math.min(.8, -vy * .07)); if (n === A.lance) { roul = Math.sin(t * 9) * .5; lacet = t * 5; this.phase += dt * 6 * TAU; amp = .8; mode = 3; } else plie = .9; break;
      case A.coince: { lacet = Math.sin(t * 11) * .5; tang = -.06; haut = Math.sin(T * 70) * .007; plie = .6; break; }
      case A.sonne: roul = 1.25 * lisse(t * 7) * (t < .8 ? 1 : lisse((.95 - t) * 7)); tang = Math.sin(T * 5) * .06; plie = .15; break;
      case A.souffle: haut = Math.sin(t * 17) * .013; tang = .12; plie = .55; break;
      case A.fete: tang = -.42; haut = -.03 + Math.abs(Math.sin(T * 5)) * .02; plie = 1; lacet = Math.sin(T * 2.4) * .2; break;
      case A.coquille: haut = -.09 * lisse(t * 9); plie = 1.35; break;
      case A.statue: plie = .1; break;
      case A.tenu: { const f = 2.2 + k * 6.5; this.phase += dt * f * TAU; amp = .35 + k * .75; mode = 3; lacet = Math.sin(T * (5 + k * 9)) * (.06 + k * .2); roul = Math.sin(T * (7 + k * 8) + 1) * (.05 + k * .17); tang = -.12 + Math.sin(T * (4 + k * 10)) * (.03 + k * .1); plie = .5; break; }
    }
    const R = this.ru; let coup = 0; if (R) { R.t += dt; if (!R.fin) { const u = lisse(R.t / R.dur); tang += .35 * u; lacet *= 1 - u; roul += R.dir * -.28 * u; haut -= .04 * u; amp *= 1 - .8 * u; if (R.t > R.dur + .6) this.ru = null; } else { const u = (R.t - R.dur) / .5; if (u >= 1) this.ru = null; else { coup = Math.sin(u * Math.PI * 3) * (1 - u) * R.fin; lacet += R.dir * coup * .95; roul += R.dir * coup * .7; tang -= coup * .5; } } }
    // écrasement à la réception : un petit ressort, 12 % au plus
    this.ecrV += (-this.ecr * 260 - this.ecrV * 15) * dt; this.ecr = Math.max(-.12, Math.min(.12, this.ecr + this.ecrV * dt)); this.et += (this.etV - this.et) * Math.min(1, dt * 10);
    const e = Math.min(1, dt * (n === A.double || n === A.tenu || coup ? 26 : 14)); this.tang += (tang - this.tang) * e; this.roul += (roul - this.roul) * e; if (n === A.lance) this.lacet = lacet; else { if (this.lacet > 4 || this.lacet < -4) this.lacet %= TAU; this.lacet += (lacet - this.lacet) * e; } this.haut += (haut - this.haut) * Math.min(1, dt * 30); this.plie = (this.plie ?? plie) + (plie - (this.plie ?? plie)) * Math.min(1, dt * 16);
    const C = this.corps, H = tenu ? 0 : this.bas + .03; C.rotation.set(this.tang, this.lacet, this.roul); C.position.y = H + this.haut + (n === A.sonne ? .06 : 0); C.scale.set(1 - this.ecr * .5 - this.et * .05, 1 + this.ecr, 1 - this.ecr * .5 + this.et * .12);
    for (let i = 0; i < 4; i++) { const [h, g, s] = this.hanches[i], av = i < 2, p = this.phase + (mode === 1 ? (i === 0 || i === 3 ? 0 : Math.PI) : mode === 2 ? (av ? 0 : 2.5) + (s > 0 ? .35 : 0) : [0, 2.4, 3.6, 1.2][i]); let a = amp * Math.sin(p), b = this.plie * .8 + amp * Math.max(0, Math.cos(p)) * 1.15;
      if (n === A.derape && v > 1) { a = -.75; b = .1; } if (n === A.bluffe && i === 0) { a = -.2 - this.gratte * .9; b = .3 + this.gratte * .6; } if (n === A.saute) a = av ? -.9 : .9; if (n === A.fete && av) { a = -1.1 + Math.sin(T * 6 + i) * .2; b = .9; }
      h.rotation.x = a - this.plie * .4; h.rotation.z = s * (n === A.sonne || n === A.coince ? .35 : .06); g.rotation.x = b; }
    this.root.updateMatrixWorld(true); balanceGroin(C, this.sac, loin);
    if (!loin && k > .55 && (court || tenu) && Math.random() < dt * (.35 + k * 1.3)) this.cri("panique");
  }
  sens() { return this.s ||= 1; }
  dispose() { this.root.removeFromParent(); this.geo.dispose(); this.peau.dispose(); this.pattes.skeleton.dispose(); for (const m of this.sac.children) if (m.material && !m.material.userData.shared) m.material.dispose(); }
}
