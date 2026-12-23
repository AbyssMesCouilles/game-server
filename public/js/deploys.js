// Objets posés au sol : la tourelle automatique de la Décharge (et les gadgets à poser des autres modes).
// Affichage de chaque objet (state.deploys), fantôme de placement devant le joueur, tirs de la tourelle.
import * as THREE from "three";
import { audio } from "./audio.js";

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
const SHARED = () => new Set([M.olive, M.dark, M.metal, M.rubber, M.flash, M.ghostOk, M.ghostNo]);

/** Tourelle : trépied, tête qui pivote (canon, caisse de munitions, capteur, voyant de munitions). ghost : matériau du fantôme. */
export function makeTurret(ghost) {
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
/** Fantôme de placement (vert : possible, rouge : impossible). */
export function makeGhost(kind) {
  const g = kind === "turret" ? makeTurret(mats().ghostOk) : new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), mats().ghostOk);
  g.userData.kind = kind; g.userData.ok = true;
  return g;
}
export function setGhostOk(g, ok) { if (g.userData.ok === ok) return; g.userData.ok = ok; const mt = ok ? mats().ghostOk : mats().ghostNo; g.traverse(o => { if (o.isMesh) o.material = mt; }); }
export function disposeObject(root) { const keep = SHARED(); root.removeFromParent(); root.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); if (!keep.has(o.material)) o.material.dispose?.(); }); }

export class DeployView {
  constructor(game) {
    this.g = game; this.room = game.room; this.items = new Map(); this.v = new THREE.Vector3();
    const deps = this.room.state.deploys; if (!deps) return;
    deps.onAdd((d, id) => this.add(d, id));
    deps.onRemove((_d, id) => this.remove(id));
  }
  add(d, id) {
    const mesh = d.kind === "turret" ? makeTurret() : new THREE.Group();
    mesh.position.set(d.x, d.y, d.z); if (mesh.userData.head) mesh.userData.head.rotation.y = d.ry;
    this.g.scene.add(mesh);
    this.items.set(id, { d, id, kind: d.kind, mesh, shotT: 0, scan: Math.random() * 6, lastK: -1 });
    if (d.kind === "turret") { audio.zsfx?.("tdeploy", this.g.spatial(mesh.position)); this.g.fx.dust(mesh.position.clone().setY(0.1), 6, 0x8a7a68, 0.8); }
  }
  remove(id) { const o = this.items.get(id); if (!o) return; this.items.delete(id); disposeObject(o.mesh); }
  update(dt) {
    for (const o of this.items.values()) {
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
  dispose() { for (const id of [...this.items.keys()]) this.remove(id); }
}
