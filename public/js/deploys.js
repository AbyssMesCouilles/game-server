// Objets posés au sol : la tourelle automatique de la Décharge (et les gadgets à poser des autres modes).
// Affichage de chaque objet (state.deploys), fantôme de placement devant le joueur, tirs de la tourelle.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { audio } from "./audio.js";
import { SWEET_DEPLOYS, sweetDeploy, addSweetDeploy, updateSweetDeploy, hitSweetDeploy, breakSweetDeploy } from "./sweetFx.js";

const M = {};
function std(c, r, m, o = {}) { return new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }); }
function mats() {
  if (M.ok) return M;
  return Object.assign(M, {
    ok: true, olive: std(0x46522e, 0.8, 0.1), dark: std(0x2a2e30, 0.55, 0.55), metal: std(0x7a8088, 0.35, 0.85), rubber: std(0x1a1a1a, 0.9, 0),
    flash: new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    ghostOk: new THREE.MeshBasicMaterial({ color: 0x4fff8a, transparent: true, opacity: 0.32, depthWrite: false }),
    ghostNo: new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.32, depthWrite: false }),
  });
}
const SHARED = () => new Set([M.olive, M.dark, M.metal, M.rubber, M.flash, M.ghostOk, M.ghostNo, M.panel]);

// Ultra performance seulement. Les pièces de même matière d'un même bloc (pied, tête qui pivote) ne font qu'un dessin au lieu d'un
// chacune, dans l'image comme dans les ombres. Une seule forme cousue pour toutes les tourelles. Le voyant et l'éclair, qui changent,
// restent à part. La place des points est alors calculée à l'avance : l'arrondi change quelques points isolés de l'image. Dans les
// autres réglages, la tourelle garde donc ses pièces séparées, et une image exactement pareille.
const sewn = new Map();
function seams(block, name, keep = []) {
  const by = new Map(), out = [];
  for (const o of block.children) { if (!o.isMesh || keep.includes(o)) continue; if (by.has(o.material)) by.get(o.material).push(o); else by.set(o.material, [o]); }
  for (const [mt, list] of by) {
    if (list.length < 2) continue;
    const key = name + mt.id; let geo = sewn.get(key);
    if (!geo) {
      const parts = list.map(o => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); });
      geo = mergeGeometries(parts); geo.userData.shared = true; sewn.set(key, geo);
    }
    const whole = new THREE.Mesh(geo, mt); whole.castShadow = true; out.push({ block, parts: list, whole });
  }
  return out;
}
/** Passe une tourelle posée en pièces cousues (on) ou la remet en pièces séparées. */
function sew(turret, on) {
  const U = turret.userData; if (!!U.sewn === on) return; U.sewn = on;
  U.seams ||= [...seams(turret, "pied"), ...seams(U.head, "tête", [U.led, U.flash])];
  for (const s of U.seams) { const [off, now] = on ? [s.parts, [s.whole]] : [[s.whole], s.parts]; s.block.remove(...off); s.block.add(...now); }
}
/** Tourelle : trépied, tête qui pivote (canon, caisse de munitions, capteur, voyant de munitions). ghost : matériau du fantôme. */
function makeTurret(ghost) {
  const m = mats(), g = new THREE.Group(), head = new THREE.Group();
  const add = (parent, geo, mt, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, ghost || mt); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = !ghost; parent.add(o); return o; };
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; add(g, new THREE.CylinderGeometry(0.022, 0.03, 1.16, 6), m.dark, Math.cos(a) * 0.27, 0.52, Math.sin(a) * 0.27, Math.sin(a) * 0.46, -Math.cos(a) * 0.46); }
  add(g, new THREE.CylinderGeometry(0.09, 0.11, 0.16, 10), m.dark, 0, 1.05, 0);
  head.position.y = 1.2; g.add(head);
  add(head, new THREE.BoxGeometry(0.26, 0.2, 0.42), m.olive, 0, 0.04, 0.02);
  add(head, new THREE.CylinderGeometry(0.034, 0.034, 0.56, 10).rotateX(Math.PI / 2), m.metal, 0, 0.06, 0.46);
  add(head, new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10).rotateX(Math.PI / 2), m.dark, 0, 0.06, 0.74); // cache-flamme
  add(head, new THREE.BoxGeometry(0.16, 0.16, 0.2), m.olive, 0.21, -0.02, -0.02); // caisse de munitions
  add(head, new THREE.BoxGeometry(0.1, 0.06, 0.12), m.dark, 0, 0.17, -0.06); // capteur
  const led = add(head, new THREE.SphereGeometry(0.026, 8, 6), ghost || new THREE.MeshBasicMaterial({ color: 0x4fff8a }), -0.1, 0.16, 0.18);
  let flash = null; if (!ghost) { flash = add(head, new THREE.SphereGeometry(0.1, 8, 6), m.flash, 0, 0.06, 0.84); flash.visible = false; }
  g.userData = { head, led, flash };
  return g;
}
/** Bouclier déployable : deux montants, panneau d'énergie (traverse les corps, arrête les balles). */
function makeShield(ghost) {
  const m = mats(), g = new THREE.Group();
  const add = (geo, mt, x, y, z) => { const o = new THREE.Mesh(geo, ghost || mt); o.position.set(x, y, z); o.castShadow = !ghost && mt !== M.panel; g.add(o); return o; };
  M.panel ||= new THREE.MeshBasicMaterial({ color: 0x4fb8ff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  for (const x of [-0.98, 0.98]) { add(new THREE.BoxGeometry(0.08, 1.8, 0.1), m.dark, x, 0.9, 0); add(new THREE.BoxGeometry(0.22, 0.06, 0.3), m.dark, x, 0.03, 0); }
  add(new THREE.BoxGeometry(1.9, 0.06, 0.08), m.dark, 0, 1.76, 0);
  const panel = add(new THREE.PlaneGeometry(1.88, 1.66), ghost ? null : M.panel.clone(), 0, 0.92, 0);
  const edge = ghost ? null : add(new THREE.BoxGeometry(1.88, 0.025, 0.02), new THREE.MeshBasicMaterial({ color: 0x9fe0ff }), 0, 0.1, 0);
  g.userData = { panel, edge }; return g;
}
/** Détecteur de mouvement : petit trépied, boîtier, antenne parabolique qui tourne, voyant. */
function makeSensor(ghost) {
  const m = mats(), g = new THREE.Group(), head = new THREE.Group();
  const add = (p, geo, mt, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, ghost || mt); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = !ghost; p.add(o); return o; };
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.012, 0.015, 0.36, 5), m.dark, Math.cos(a) * 0.09, 0.16, Math.sin(a) * 0.09, Math.sin(a) * 0.4, -Math.cos(a) * 0.4); }
  add(g, new THREE.BoxGeometry(0.14, 0.12, 0.14), m.dark, 0, 0.36, 0);
  head.position.y = 0.44; g.add(head);
  add(head, new THREE.CylinderGeometry(0.11, 0.03, 0.04, 14), m.metal, 0, 0.06, 0, 1.1);
  add(head, new THREE.CylinderGeometry(0.008, 0.008, 0.12, 5), m.metal, 0, 0.05, 0.04, 1.1);
  const led = add(g, new THREE.SphereGeometry(0.02, 8, 6), ghost || new THREE.MeshBasicMaterial({ color: 0xff2a2a }), 0.06, 0.4, 0.07);
  g.userData = { head, led }; return g;
}
/** Fantôme de placement (vert : possible, rouge : impossible). */
export function makeGhost(kind) {
  const g = kind === "turret" ? makeTurret(mats().ghostOk) : kind === "shield" ? makeShield(mats().ghostOk) : kind === "sensor" ? makeSensor(mats().ghostOk) : new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), mats().ghostOk);
  g.userData.kind = kind; g.userData.ok = true;
  return g;
}
export function setGhostOk(g, ok) { if (g.userData.ok === ok) return; g.userData.ok = ok; const mt = ok ? mats().ghostOk : mats().ghostNo; g.traverse(o => { if (o.isMesh) o.material = mt; }); }
export function disposeObject(root) { if (root.userData.sweet) { root.removeFromParent(); return; } const keep = SHARED(); root.removeFromParent(); for (const s of root.userData.seams || []) for (const o of s.parts) o.geometry.dispose(); root.traverse(o => { if (!o.isMesh) return; if (!o.geometry.userData.shared) o.geometry.dispose(); if (!keep.has(o.material)) o.material.dispose?.(); }); }

export class DeployView {
  constructor(game, tiny = false) {
    this.tiny = tiny; this.g = game; this.room = game.room; this.items = new Map(); this.v = new THREE.Vector3();
    const deps = this.room.state.deploys; if (!deps) return;
    deps.onAdd((d, id) => this.add(d, id));
    deps.onRemove((_d, id) => this.remove(id));
  }
  add(d, id) {
    const mesh = d.kind === "turret" ? makeTurret() : d.kind === "shield" ? makeShield() : d.kind === "sensor" ? makeSensor() : SWEET_DEPLOYS.has(d.kind) ? sweetDeploy(d.kind) : new THREE.Group();
    mesh.position.set(d.x, d.y, d.z); if (d.kind === "turret") { mesh.userData.head.rotation.y = d.ry; sew(mesh, this.tiny); } else mesh.rotation.y = d.ry;
    this.g.scene.add(mesh);
    this.items.set(id, { d, id, kind: d.kind, mesh, shotT: 0, scan: Math.random() * 6, lastK: -1 });
    if (d.kind === "turret") { audio.zsfx?.("tdeploy", this.g.spatial(mesh.position)); this.g.fx.dust(mesh.position.clone().setY(0.1), 6, 0x8a7a68, 0.8); }
    if (d.kind === "shield") { audio.play("shieldUp", this.g.spatial(mesh.position)); mesh.userData.grow = 0; }
    if (d.kind === "sensor") audio.play("sensorPing", this.g.spatial(mesh.position));
    if (SWEET_DEPLOYS.has(d.kind)) addSweetDeploy(this, this.items.get(id));
  }
  /** Ultra performance, au début et à chaque changement de réglage. */
  setTiny(on) { this.tiny = on; for (const o of this.items.values()) if (o.kind === "turret") sew(o.mesh, on); }
  remove(id) { const o = this.items.get(id); if (!o) return; this.items.delete(id); disposeObject(o.mesh); }
  update(dt) {
    const t = performance.now() / 1000;
    for (const o of this.items.values()) {
      if (o.kind === "shield") { // le panneau se déploie, palpite, vire au rouge en s'abîmant
        const U = o.mesh.userData, k = o.d.mhp ? o.d.hp / o.d.mhp : 1; U.grow = Math.min(1, (U.grow ?? 1) + dt * 3); U.panel.scale.y = U.grow; U.panel.position.y = 0.09 + 0.83 * U.grow;
        o.flash = Math.max(0, (o.flash || 0) - dt * 4);
        U.panel.material.color.setRGB(0.31 + 0.69 * (1 - k), 0.72 * k + 0.2 * (1 - k), 1 * k + 0.2 * (1 - k)); U.panel.material.opacity = 0.22 + 0.06 * Math.sin(t * 5 + o.scan) + o.flash * 0.4;
        continue;
      }
      if (o.kind === "sensor") { const U = o.mesh.userData; U.head.rotation.y += dt * 2.4; o.pingT = Math.max(0, (o.pingT || 0) - dt); U.led.visible = o.pingT > 0 ? Math.sin(t * 30) > 0 : Math.sin(t * 4) > 0.6; continue; }
      if (SWEET_DEPLOYS.has(o.kind)) { updateSweetDeploy(this, o, dt); continue; }
      if (o.kind !== "turret") continue;
      const d = o.d, U = o.mesh.userData; o.shotT -= dt;
      // vise sa cible ; sans cible, la tête balaye lentement le terrain
      const want = o.shotT > -0.6 ? d.ry : d.ry + Math.sin(performance.now() / 1100 + o.scan) * 0.7;
      U.head.rotation.y += Math.atan2(Math.sin(want - U.head.rotation.y), Math.cos(want - U.head.rotation.y)) * Math.min(1, dt * 12);
      const k = d.mammo ? d.ammo / d.mammo : 0, band = k > 0.5 ? 3 : k > 0.15 ? 2 : k > 0 ? 1 : 0;
      if (band !== o.lastK) { o.lastK = band; U.led.material.color.setHex([0x2a1010, 0xff3a2a, 0xffb84a, 0x4fff8a][band]); }
      if (U.flash) U.flash.visible = o.shotT > 0.11;
    }
  }
  /** Tir d'une tourelle sur un zombie : flash, traînée, son. */
  turretShot(id, target) {
    const o = this.items.get(id); if (!o) return; o.shotT = 0.17;
    const head = o.mesh.userData.head; head.updateWorldMatrix(true, false);
    const muzzle = this.v.set(0, 0.06, 0.84).applyMatrix4(head.matrixWorld).clone();
    if (target) this.g.fx.shot(muzzle, target, { color: 0xffd08a });
    audio.zsfx?.("tshot", this.g.spatial(muzzle));
  }
  /** Rayon contre les boucliers et détecteurs (le tir local s'arrête dessus, comme sur le serveur). */
  ray(o, d, maxT) {
    let best = null;
    for (const it of this.items.values()) {
      const B = it.kind === "shield" ? [0.95, 1.75, 0.07] : it.kind === "sensor" ? [0.18, 0.5, 0.18] : it.kind === "meringue" ? [1.35, 1.9, 0.3] : it.kind === "decoy" ? [0.38, 1.65, 0.34] : null; if (!B) continue;
      const dp = it.d, c = Math.cos(-dp.ry), s = Math.sin(-dp.ry), ox = o[0] - dp.x, oz = o[2] - dp.z, lx = ox * c + oz * s, lz = -ox * s + oz * c, dx = d[0] * c + d[2] * s, dz = -d[0] * s + d[2] * c, ly = o[1] - dp.y;
      let t0 = 0, t1 = maxT, ok = true;
      for (const [p, v, lo, hi] of [[lx, dx, -B[0], B[0]], [ly, d[1], 0, B[1]], [lz, dz, -B[2], B[2]]]) {
        if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) { ok = false; break; } continue; }
        let a = (lo - p) / v, b = (hi - p) / v; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < maxT && (best == null || t0 < best)) best = t0;
    }
    return best;
  }
  /** Un bouclier ou un détecteur encaisse un tir. */
  hit(id) { const o = this.items.get(id); if (!o) return; if (SWEET_DEPLOYS.has(o.kind)) return hitSweetDeploy(this, o); o.flash = 1; if (o.kind === "shield") audio.play("shieldHit", { ...this.g.spatial(o.mesh.position), vol: 0.5 }); }
  broken(m) { if (SWEET_DEPLOYS.has(m.kind)) return breakSweetDeploy(this, m); const at = new THREE.Vector3(m.x, m.y + (m.kind === "shield" ? 0.9 : 0.3), m.z); this.g.fx.sparks(at, m.kind === "shield" ? 40 : 14, m.kind === "shield" ? 0x9fe0ff : 0xff6a3a, 6); audio.play(m.kind === "shield" ? "shieldBreak" : "hitMetal", this.g.spatial(at)); }
  /** Le détecteur a repéré quelqu'un : onde au sol, voyant qui clignote. */
  ping(id) {
    const o = this.items.get(id); if (!o) return; o.pingT = 1;
    if (performance.now() - (o.lastPing || 0) < 900) return; o.lastPing = performance.now(); audio.play("sensorPing", this.g.spatial(o.mesh.position));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    ring.position.copy(o.mesh.position).setY(o.mesh.position.y + 0.05); this.g.scene.add(ring);
    this.g.fx.add({ t: 0, life: 0.9, obj: ring, upd: (it, k) => { ring.scale.setScalar(1 + k * 13); ring.material.opacity = 0.7 * (1 - k); } });
  }
  dispose() { for (const id of [...this.items.keys()]) this.remove(id); for (const g of sewn.values()) g.dispose(); }
}
