// Cochon renifleur : tant qu'on tient sa laisse, il montre la direction de l'ennemi le plus proche. Plus il est près, plus il renifle vite.
// De temps en temps il se trompe, et fait semblant de sentir une fleur. Le serveur donne la direction (« flair ») ; tout le reste est un dessin.
import * as THREE from "three";
import { audio } from "../audio.js";
import AC from "../../../shared/attrapeCochon.js";

const ID = "cochon_debile", A = AC.ACTE, N = 12, C = 6, P = new THREE.Vector3(), H = new THREE.Vector3(), COL = new THREE.Vector3(), tour = (a, b) => { const d = (a - b) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
let Bete = null, prete = null;
const charge = () => prete ||= import("../attrapeCochon/bete.js").then(async m => { if (await m.prepareBete(ID)) Bete = m.Bete; }).catch(e => { console.warn("renifleur", e); prete = null; });
/** Laisse : un tube de douze anneaux, recalculé sur place (aucun objet créé par image). */
function laisse() {
  const g = new THREE.BufferGeometry(), idx = []; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((N + 1) * C * 3), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array((N + 1) * C * 3), 3));
  for (let i = 0; i < N; i++) for (let j = 0; j < C; j++) { const a = i * C + j, b = i * C + (j + 1) % C; idx.push(a, a + C, b, b, a + C, b + C); } g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc8283a, roughness: .7 })); m.frustumCulled = false; m.castShadow = true; return m;
}
function tend(m, a, b, mou) {
  const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l;
  for (let i = 0; i <= N; i++) { const t = i / N, x = a.x + dx * t, y = a.y + (b.y - a.y) * t - mou * 4 * t * (1 - t), z = a.z + dz * t; for (let j = 0; j < C; j++) { const q = j / C * Math.PI * 2, u = Math.cos(q), v = Math.sin(q), k = i * C + j; n.setXYZ(k, sx * u, v, sz * u); p.setXYZ(k, x + sx * u * .011, y + v * .011, z + sz * u * .011); } }
  p.needsUpdate = n.needsUpdate = true;
}
function fleur() {
  const g = new THREE.Group(), M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 }), t = new THREE.Mesh(new THREE.CylinderGeometry(.008, .01, .3, 6), M(0x3f8f46)); t.position.y = .15; g.add(t); const pet = M(0xff7aa8), s = new THREE.SphereGeometry(.035, 10, 8);
  for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(s, pet); o.position.set(Math.cos(i * 1.047) * .05, .31, Math.sin(i * 1.047) * .05); o.scale.y = .45; g.add(o); } const c = new THREE.Mesh(s, M(0xffd23c)); c.position.y = .318; c.scale.setScalar(.8); g.add(c); return g;
}

export class Renifleurs {
  constructor(g) { this.g = g; this.L = new Map(); this.F = new Map(); g.room.onMessage("flair", m => this.F.set(m.s, { a: m.a, p: m.p, k: m.k })); }
  /** Clic : on l'encourage. */
  appelle() { const o = this.L.get(this.g.sid); if (o?.b) { o.b.cri("contact"); o.b.ecrV += 2; } else audio.play("click"); }
  retire(sid) { const o = this.L.get(sid); if (!o) return; this.L.delete(sid); if (o.b) { o.b.dispose(); for (const q of [o.l, o.f]) { q.removeFromParent(); q.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); } } }
  tient(sid, r) { const g = this.g; return sid === g.sid ? g.kind === "renifleur" && !g.dead : r?.state?.weapon === "renifleur" && !r.state.dead && !r.state.down && r.char.root.visible; }
  update(dt) {
    const g = this.g; if (this.L.size) for (const sid of this.L.keys()) if (!this.tient(sid, g.remotes.get(sid))) this.retire(sid);
    if (g.kind === "renifleur" && !g.dead) this.un(g.sid, g.me, dt); for (const [sid, r] of g.remotes) if (r.state?.weapon === "renifleur" && this.tient(sid, r)) this.un(sid, r.char, dt);
  }
  un(sid, char, dt) {
    if (!Bete) return void charge(); const g = this.g, R = char.root.position; let o = this.L.get(sid);
    if (!o) { const b = new Bete(g.scene, ID); b.son = at => g.spatial(at); o = { b, l: laisse(), f: fleur(), dit: 0, vx: 0, vz: 0, a: 0 }; o.f.visible = false; g.scene.add(o.l, o.f); const y = sid === g.sid ? g.facing ?? g.yaw : char.root.rotation.y; b.root.position.set(R.x + Math.sin(y) * .9, R.y, R.z + Math.cos(y) * .9); b.root.rotation.y = o.a = y; this.L.set(sid, o); b.cri("contact"); }
    const F = this.F.get(sid), b = o.b, B = b.root.position, k = F?.k ?? 2, loin = k === 2 ? .95 : 1.65, a = F && k !== 2 ? F.a : o.a; o.a += tour(a, o.a) * Math.min(1, dt * 4);
    const tx = R.x + Math.sin(o.a) * loin, tz = R.z + Math.cos(o.a) * loin; let dx = tx - B.x, dz = tz - B.z; const d = Math.hypot(dx, dz);
    if (d > 7) { B.set(tx, R.y, tz); dx = dz = 0; } const e = Math.min(1, dt * 9); o.vx += (dx * 5 - o.vx) * e; o.vz += (dz * 5 - o.vz) * e; let v = Math.hypot(o.vx, o.vz); if (v > 11) { o.vx *= 11 / v; o.vz *= 11 / v; v = 11; }
    P.set(B.x + o.vx * dt, 0, B.z + o.vz * dt); COL.set(P.x, R.y + .6, P.z); const s = g.groundAt(COL, R.y + .7).y; B.x = P.x; B.z = P.z; B.y += ((s > R.y - 1.6 ? s : R.y) - B.y) * Math.min(1, dt * 14);
    const vise = v > 1.2 ? Math.atan2(o.vx, o.vz) : o.a; b.root.rotation.y += tour(vise, b.root.rotation.y) * Math.min(1, dt * 8); b.acte(v > .7 ? v > 5.5 ? A.galope : A.trotte : k === 0 && F.p > .75 ? A.bluffe : A.calme); b.update(dt, v, 0, char.lod && !char.faceNear);
    // plus c'est près, plus il insiste ; devant une fleur, il soupire
    o.dit -= dt; if (o.dit <= 0) { o.dit = k === 0 ? 2.5 - 2 * F.p : 2.8; if (k === 0) b.cri("contact"); else if (k === 1) b.cri("soupir"); }
    o.f.visible = k === 1 && v < 2.5; if (o.f.visible) { const y = b.root.rotation.y; o.f.position.set(B.x + Math.sin(y) * .52, B.y, B.z + Math.cos(y) * .52); o.f.rotation.z = Math.sin(performance.now() / 260) * .09; }
    const main = char.bones?.RightHand || char.bones?.LeftHand; if (main) main.getWorldPosition(H); else H.set(R.x, R.y + 1, R.z); const y = b.root.rotation.y; P.set(B.x - Math.sin(y) * .05, B.y + .52, B.z - Math.cos(y) * .05); tend(o.l, H, P, Math.max(.03, .34 - .17 * H.distanceTo(P)));
  }
  dispose() { for (const sid of [...this.L.keys()]) this.retire(sid); }
}
