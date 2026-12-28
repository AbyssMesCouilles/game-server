// Chariot élévateur (Port, Conteneur) : modèles, conduite (pour le conducteur), suivi des autres (interpolation),
// conteneur de 20 pieds à soulever (abri mobile), collisions mobiles, caméra derrière le chariot, sons.
// Le serveur décide qui conduit, valide chaque position et accroche / décroche le conteneur (voir shared/forklift.js).
import * as THREE from "three";
import F from "../../shared/forklift.js";
import { fuse } from "./surface.js";

const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const MAT = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.3, ...o });
function part(g, geo, m, x, y, z) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; }
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/** Chariot : avant vers +z (comme les joueurs). Le chariot porte-fourches (carriage) monte et descend. */
function forkliftModel() {
  const yel = MAT(0xe0b23a), dark = MAT(0x2a2c2e, { metalness: 0.5 }), black = MAT(0x161616, { roughness: 0.9, metalness: 0 }), steel = MAT(0x9aa0a6, { metalness: 0.8, roughness: 0.35 }), seatM = MAT(0x1e1e20, { roughness: 0.8 });
  const g = new THREE.Group();
  part(g, B(1.5, 0.85, 2.6), yel, 0, 0.72, -0.2); part(g, B(1.52, 0.9, 0.62), dark, 0, 0.75, -1.21); // châssis, contrepoids (1 cm plus large : au même endroit, les deux faces se disputaient les pixels en hachures)
  part(g, B(0.5, 0.12, 0.5), seatM, 0, 1.21, -0.35); part(g, B(0.5, 0.55, 0.1), seatM, 0, 1.48, -0.6); // siège
  part(g, new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), dark, 0, 1.35, 0.25).rotation.x = -0.6; part(g, new THREE.TorusGeometry(0.17, 0.025, 6, 16), dark, 0, 1.58, 0.12).rotation.x = Math.PI / 2 - 0.6; // volant
  for (const x of [-0.68, 0.68]) for (const z of [-0.9, 0.55]) part(g, B(0.06, 1.12, 0.06), dark, x, 1.71, z); // montants du toit de protection
  for (let i = 0; i < 5; i++) part(g, B(1.42, 0.05, 0.05), dark, 0, 2.27, -0.9 + i * 0.36); // toit en grille
  for (const x of [-0.72, 0.72]) for (const z of [0.85, -0.95]) part(g, new THREE.CylinderGeometry(0.32, 0.32, 0.25, 16), black, x, 0.32, z).rotation.z = Math.PI / 2; // roues
  for (const x of [-0.4, 0.4]) part(g, B(0.12, 2.6, 0.14), steel, x, 1.3, 1.45); part(g, B(0.92, 0.1, 0.14), steel, 0, 2.55, 1.45); // mât
  const beacon = part(g, new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10), new THREE.MeshBasicMaterial({ color: 0xff9a1a }), 0, 2.36, -0.6);
  const carriage = new THREE.Group(); g.add(carriage);
  part(carriage, B(1.1, 0.5, 0.08), dark, 0, 0.3, 1.55);
  for (const x of [-0.45, 0.45]) { part(carriage, B(0.12, 0.06, 1.6), steel, x, 0.03, 2.3); part(carriage, B(0.12, 0.5, 0.06), steel, x, 0.28, 1.52); }
  fuse(carriage); fuse(g, [beacon]); // 28 pièces -> 3 dessins
  return { g, carriage, beacon };
}
/** Conteneur de 20 pieds (grand côté vers +z), tôle nervurée, portes au bout, passages de fourches en bas. */
function cargoModel(hex) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128; const x = c.getContext("2d");
  x.fillStyle = "#" + new THREE.Color(hex).getHexString(); x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 256; i += 8) { x.fillStyle = "rgba(0,0,0,0.18)"; x.fillRect(i, 0, 2, 128); x.fillStyle = "rgba(255,255,255,0.08)"; x.fillRect(i + 3, 0, 1, 128); }
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(90,40,20,${Math.random() * 0.12})`; x.fillRect(Math.random() * 256, Math.random() * 128, 3, 6); } // rouille
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1);
  const side = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0.35 }), dark = MAT(0x1a1a1a), frame = MAT(new THREE.Color(hex).multiplyScalar(0.7).getHex());
  const g = new THREE.Group(), { len, wid, h } = F.CARGO;
  part(g, B(wid, h, len), side, 0, h / 2, 0);
  for (const s of [-1, 1]) { part(g, B(wid + 0.04, 0.12, 0.12), frame, 0, h - 0.06, s * (len / 2 - 0.06)); part(g, B(wid + 0.04, 0.12, 0.12), frame, 0, 0.06, s * (len / 2 - 0.06)); }
  for (const s of [-1, 1]) for (const z of [-0.7, 0.7]) part(g, B(0.02, 0.12, 0.36), dark, s * (wid / 2 + 0.005), 0.15, z); // passages de fourches
  for (const xx of [-0.3, 0.3]) part(g, B(0.04, h - 0.4, 0.04), dark, xx, h / 2, len / 2 + 0.02); // barres des portes
  return fuse(g);
}

export class Forklifts {
  /** ctx : { scene, world, map, room, sid, sound(name, at, opts) } */
  constructor(ctx) {
    this.ctx = ctx; this.v = new Map(); this.c = new Map(); this.sendT = 0; this.engineT = 0; this.beepT = 0; this.hydT = 0;
    const dyn = ctx.world.dynamic;
    const mkCols = n => Array.from({ length: n }, () => { const c = { min: new THREE.Vector3(), max: new THREE.Vector3(), mat: "metal", climbable: true, disabled: false }; dyn.push(c); return c; });
    for (const d of ctx.map.vehicles || []) { const m = forkliftModel(); ctx.scene.add(m.g); this.v.set(d.id, { d, ...m, pose: { x: d.x, z: d.z, ry: d.ry, fork: 0 }, target: null, cols: mkCols(2), speed: 0, driver: "" }); }
    for (const d of ctx.map.cargos || []) { const g = cargoModel(parseInt(d.color || "c0502a", 16)); ctx.scene.add(g); this.c.set(d.id, { d, g, pose: { x: d.x, z: d.z, ry: d.ry, y: 0 }, target: null, held: "", cols: mkCols(4) }); }
    this.place();
  }
  /** Je conduis ce chariot ? */
  mine() { for (const [id, V] of this.v) if (V.driver === this.ctx.sid) return id; return null; }
  /** État du serveur (chaque image) : conducteur, position des autres, conteneur porté ou posé. */
  sync(state) {
    state.vehicles?.forEach((s, id) => { const V = this.v.get(id); if (!V) return; V.driver = s.driver; V.carry = s.carry;
      if (s.driver !== this.ctx.sid) V.speed = 0; // descendu en roulant : il ne repart pas tout seul au retour
      if (s.driver !== this.ctx.sid) V.target = { x: s.x, z: s.z, ry: s.ry, fork: s.fork }; });
    state.cargos?.forEach((s, id) => { const C = this.c.get(id); if (!C) return; C.held = s.held; if (!s.held) C.target = { x: s.x, z: s.z, ry: s.ry, y: s.y }; });
  }
  /** Chariot libre à portée de la place du conducteur. */
  near(p) { for (const [id, V] of this.v) { if (V.driver) continue; const s = F.seat(V.pose); if (Math.hypot(p.x - s.x, p.z - s.z) < 2.3 && Math.abs(p.y - 0) < 1.6) return id; } return null; }
  /** Conduite (le conducteur seulement). input : { throttle, steer, fork }. Rend la place du conducteur. */
  drive(dt, input) {
    const id = this.mine(); if (!id) return null; const V = this.v.get(id), P = V.pose, D = F.DRIVE;
    const want = input.throttle > 0 ? D.fwd : input.throttle < 0 ? -D.back : 0, acc = Math.sign(want - V.speed) === Math.sign(V.speed) || want === 0 ? 7 : D.acc;
    V.speed += Math.max(-acc * dt, Math.min(acc * dt, want - V.speed));
    const next = { x: P.x, z: P.z, ry: P.ry + V.speed * Math.tan(input.steer * D.steer) / D.wheelbase * dt, fork: Math.max(0, Math.min(F.FORK.max, P.fork + input.fork * F.FORK.speed * dt)) };
    next.x += Math.sin(next.ry) * V.speed * dt; next.z += Math.cos(next.ry) * V.speed * dt;
    if (this.blocked(V, next)) { if (Math.abs(V.speed) > 2.5) this.ctx.sound("fkBump", new THREE.Vector3(P.x, 1, P.z), { vol: 0.5 }); V.speed = 0; next.x = P.x; next.z = P.z; next.ry = P.ry; if (this.blocked(V, next)) next.fork = P.fork; }
    const moved = input.fork && next.fork !== P.fork; Object.assign(P, next); this.place();
    this.sendT -= dt; if (this.sendT <= 0) { this.sendT = 1 / 15; this.ctx.room.send("fk", { id, x: +P.x.toFixed(3), z: +P.z.toFixed(3), ry: +P.ry.toFixed(4), f: +P.fork.toFixed(3) }); }
    // sons : moteur, bip de recul, vérin des fourches
    const at = new THREE.Vector3(P.x, 1, P.z);
    this.engineT -= dt; if (this.engineT <= 0) { this.engineT = 0.28; this.ctx.sound("fkEngine", at, { vol: 0.25 + Math.min(0.35, Math.abs(V.speed) / 14) }); }
    this.beepT -= dt; if (V.speed < -0.3 && this.beepT <= 0) { this.beepT = 0.8; this.ctx.sound("fkBeep", at, { vol: 0.35 }); }
    this.hydT -= dt; if (moved && this.hydT <= 0) { this.hydT = 0.3; this.ctx.sound("fkHydraulic", at, { vol: 0.3 }); }
    return F.seat(P);
  }
  /** Une collision bloque-t-elle cette pose ? (châssis, et le conteneur s'il est porté ; pas ses propres collisions) */
  blocked(V, pose) {
    const own = new Set(V.cols), half = (this.ctx.map.half || 60) - 0.5, carried = [...this.c.values()].find(C => C.held && this.v.get(C.held) === V);
    if (carried) for (const c of carried.cols) own.add(c);
    const pts = [], f = [Math.sin(pose.ry), Math.cos(pose.ry)], s = [Math.cos(pose.ry), -Math.sin(pose.ry)];
    const rect = (cx, cz, a, la, sa, ha, hy) => { for (const u of [-1, 0, 1]) for (const v of [-1, 1]) for (const y of hy) pts.push([cx + a[0] * u * la + sa[0] * v * ha, y, cz + a[1] * u * la + sa[1] * v * ha]); for (const y of hy) for (const u of [-1, 1]) pts.push([cx + a[0] * u * la, y, cz + a[1] * u * la]); };
    rect(pose.x, pose.z, f, F.BODY.len / 2, s, F.BODY.wid / 2, [0.35, 1.0]);
    if (carried) { const cp = F.carryPose(pose), ca = [Math.sin(cp.ry), Math.cos(cp.ry)], cs = [Math.cos(cp.ry), -Math.sin(cp.ry)]; rect(cp.x, cp.z, ca, F.CARGO.len / 2, cs, F.CARGO.wid / 2, [cp.y + 0.35, cp.y + 1.4]); }
    for (const [x, y, z] of pts) {
      if (Math.abs(x) > half || Math.abs(z) > half) return true;
      for (const c of this.ctx.world.query(x - 0.05, z - 0.05, x + 0.05, z + 0.05)) if (!c.disabled && !c.pass && !own.has(c) && x > c.min.x && x < c.max.x && z > c.min.z && z < c.max.z && y > c.min.y && y < c.max.y) return true;
    }
    return false;
  }
  /** Caméra derrière le chariot que je conduis (la souris tourne autour). */
  camera(cam, yaw, pitch) {
    const id = this.mine(); if (!id) return false; const P = this.v.get(id).pose, d = 7.5, p = Math.max(-0.2, Math.min(0.9, -pitch + 0.25));
    cam.position.set(P.x - Math.sin(yaw) * d * Math.cos(p), 1.6 + Math.sin(p) * d, P.z - Math.cos(yaw) * d * Math.cos(p)); cam.lookAt(P.x, 1.6, P.z); return true;
  }
  /** Chaque image : les autres chariots glissent vers leur position, le conteneur porté suit les fourches. */
  update(dt) {
    const k = Math.min(1, dt * 12);
    for (const V of this.v.values()) { if (!V.target || V.driver === this.ctx.sid) continue; const P = V.pose, T = V.target; P.x += (T.x - P.x) * k; P.z += (T.z - P.z) * k; P.ry = lerpA(P.ry, T.ry, k); P.fork += (T.fork - P.fork) * k; }
    for (const C of this.c.values()) { if (C.held || !C.target) continue; const P = C.pose, T = C.target; P.x += (T.x - P.x) * k; P.z += (T.z - P.z) * k; P.ry = lerpA(P.ry, T.ry, k); P.y += (T.y - P.y) * k; }
    for (const V of this.v.values()) V.beacon.visible = !!V.driver && performance.now() % 900 < 450; // gyrophare quand il roule
    this.place();
  }
  /** Modèles et collisions à leur pose. */
  place() {
    const setCols = (cols, boxes) => cols.forEach((c, i) => { const b = boxes[i]; c.min.set(b.min[0], b.min[1], b.min[2]); c.max.set(b.max[0], b.max[1], b.max[2]); });
    for (const V of this.v.values()) { const P = V.pose; V.g.position.set(P.x, 0, P.z); V.g.rotation.y = P.ry; V.carriage.position.y = P.fork; setCols(V.cols, F.bodyBoxes(P)); }
    for (const C of this.c.values()) {
      if (C.held) { const V = this.v.get(C.held); if (V) Object.assign(C.pose, F.carryPose(V.pose)); }
      const P = C.pose; C.g.position.set(P.x, P.y, P.z); C.g.rotation.y = P.ry; setCols(C.cols, F.cargoBoxes(P));
    }
  }
  dispose() {
    const dyn = this.ctx.world.dynamic;
    for (const X of [...this.v.values(), ...this.c.values()]) { X.g.removeFromParent(); X.g.traverse(o => { o.geometry?.dispose(); if (o.material && !o.material.userData.shared) { o.material.map?.dispose(); o.material.dispose(); } }); for (const c of X.cols) { const i = dyn.indexOf(c); if (i >= 0) dyn.splice(i, 1); } }
  }
}
