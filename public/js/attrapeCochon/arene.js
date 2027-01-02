// Attrape-cochon : ce qui bouge dans l'arène. Tremplins et colonnes d'air (pour tous), boosts (pour le porteur seulement).
import * as THREE from "three";
import P from "../../../shared/cochonPhysique.js";

const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q0 = new THREE.Quaternion(), S = new THREE.Vector3(), TRAITS = 26;
export class Arene {
  constructor(g, D, horloge) {
    this.g = g; this.D = D; this.t = horloge; this.pret = []; this.root = new THREE.Group(); this.res = []; this.airs = D.courants.map(() => 0); this.sautes = D.tremplins.map(() => 9);
    const garde = o => (this.res.push(o), o), anneau = garde(new THREE.RingGeometry(.98, 1.16, 40).rotateX(-Math.PI / 2)), fleche = new THREE.Shape([[0, .62], [.62, 0], [.62, -.42], [0, .2], [-.62, -.42], [-.62, 0]].map(p => new THREE.Vector2(...p))), chevron = garde(new THREE.ShapeGeometry(fleche).rotateX(-Math.PI / 2)); chevron.rotateY(Math.PI);
    const base = o => garde(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, ...o }));
    this.sauts = D.tremplins.map(t => { const m = new THREE.Mesh(anneau, base({ color: 0xffffff, opacity: .6 })); m.position.set(t.x, t.y + .03, t.z); this.root.add(m); return m; });
    this.vif = base({ color: 0xffc21a, opacity: .95 }); this.gris = base({ color: 0x8a93a0, opacity: .32 });
    this.fl = D.boosts.map(b => { const G = new THREE.Group(); G.position.set(b.x, b.y + .05, b.z); G.rotation.y = b.yaw; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(chevron, this.gris); m.position.z = (i - 1) * .62; G.add(m); } this.root.add(G); return G; });
    const trait = garde(new THREE.BoxGeometry(.035, .8, .035)); this.air = new THREE.InstancedMesh(trait, base({ color: 0xffffff, opacity: .34 }), Math.max(1, D.courants.length * TRAITS)); this.air.frustumCulled = false; this.air.count = D.courants.length * TRAITS; this.air.visible = this.air.count > 0;
    this.g0 = Array.from({ length: TRAITS }, (_, i) => [i * 2.4, .3 + (i * 7 % TRAITS) / TRAITS * .85, i * 3.7 % 1]); for (let i = 0; i < this.air.count; i++) this.air.setMatrixAt(i, M4.makeScale(0, 0, 0)); this.root.add(this.air); this.textes(D.textes || [], garde); g.scene.add(this.root); this.jePorte = null; this.masque = -1;
  }
  /** Toutes les inscriptions de l'arène : une seule image, un seul dessin. */
  textes(L, garde) {
    if (!L.length) return; const n = L.length, H = 64, cv = document.createElement("canvas"); cv.width = 1024; const col = 2, lig = Math.ceil(n / col); cv.height = lig * H; const x = cv.getContext("2d"), pos = [], uv = [], idx = [];
    L.forEach((q, i) => { const cx = (i % col) * 512, cy = Math.floor(i / col) * H; x.fillStyle = "#" + q.c; x.textAlign = "center"; x.textBaseline = "middle"; let px = 54; x.font = `800 ${px}px system-ui`; const l = x.measureText(q.t).width, w = Math.min(500, H * q.w / q.h); if (l > w * .96) x.font = `800 ${px = px * w * .96 / l}px system-ui`; x.fillText(q.t, cx + 256, cy + H / 2 + 2);
      const ry = q.ry || 0, c = Math.cos(ry), s = Math.sin(ry), b = pos.length / 3, u0 = (cx + 256 - w / 2) / 1024, u1 = (cx + 256 + w / 2) / 1024, v1 = 1 - cy / cv.height, v0 = 1 - (cy + H) / cv.height; for (const [a, h, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { const X = a * q.w / 2, Y = h * q.h / 2; if (q.plat) pos.push(q.x + X, q.y, q.z - Y); else pos.push(q.x + X * c, q.y + Y, q.z - X * s); uv.push(u, v); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = garde(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const t = garde(new THREE.CanvasTexture(cv)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    this.root.add(new THREE.Mesh(g, garde(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))));
  }
  /** Joueur local : rend l'indice du tremplin pris, ou -1. */
  pas(dt) {
    const g = this.g, p = g.pos, t = this.t(); if (g.mantle || g.climb) return -1;
    const c = P.dansCourant(this.D.courants, p.x, p.y, p.z, t); if (c >= 0) { const o = this.D.courants[c]; if (g.onGround) g.onGround = false; g.vel.y = Math.min(o.v, g.vel.y + 63 * dt); g.slide = null; g.airTime = Math.max(g.airTime || 0, .2); if (this.dans !== c) { this.dans = c; this.son("courant", o); } } else this.dans = -1;
    const i = P.surTremplin(this.D.tremplins, p.x, p.y, p.z, g.vel.y, performance.now(), this.pret, t); if (i < 0) return -1;
    P.elan(this.D.tremplins[i], g.vel); g.onGround = false; g.airTime = .2; g.slide = null; g.dash = null; this.saute(i); return i;
  }
  son(s, o) { V.set(o.x, o.y, o.z); this.joue?.(s, V); }
  saute(i) { const o = this.D.tremplins[i]; if (!o) return; this.sautes[i] = 0; this.son("tremplin", o); this.g.fx.dust(V.set(o.x, o.y + .1, o.z), 5, 0xf4f0e6, .6); }
  prend(i) { const b = this.D.boosts[i]; if (b) { this.son("boost", b); this.g.fx.sparks(V.set(b.x, b.y + .4, b.z), 16, 0xffd23c, 5); } }
  boosts(masque, jePorte) { if (masque === this.masque && jePorte === this.jePorte) return; this.masque = masque; this.jePorte = jePorte; this.fl.forEach((G, i) => { const on = masque >> i & 1; for (const m of G.children) m.material = on && jePorte ? this.vif : this.gris; G.visible = !!on || !jePorte; }); }
  update(dt) {
    const t = this.t(), s = performance.now() / 1000;
    for (let i = 0; i < this.sauts.length; i++) { const o = this.D.tremplins[i], m = this.sauts[i], a = this.sautes[i] += dt, on = P.actif(o, t), k = a < .5 ? 1 + (1 - a / .5) * .5 : 1 + Math.sin(s * 3 + i) * .035; m.scale.set(k, 1, k); m.material.opacity = on ? (a < .5 ? .9 : .5) : .12; }
    if (this.jePorte) for (const G of this.fl) if (G.visible) for (let i = 0; i < 3; i++) G.children[i].position.y = .03 + .05 * Math.max(0, Math.sin(s * 7 - i * 1.1));
    let change = false; this.D.courants.forEach((o, c) => { // l'air se lève un peu avant de porter : on le voit venir
      const on = P.actif(o, t), av = !on && o.cycle && P.actif(o, t + 1200), but = on ? 1 : av ? .28 : 0; if (!this.airs[c] && !but) return; this.airs[c] += (but - this.airs[c]) * Math.min(1, dt * 7); if (this.airs[c] < .01) this.airs[c] = 0; change = true;
      for (let i = 0; i < TRAITS; i++) { const [a, r, f] = this.g0[i], u = (f + s * o.v / o.h * .45) % 1, k = this.airs[c] * Math.sin(u * Math.PI); this.air.setMatrixAt(c * TRAITS + i, M4.compose(V.set(o.x + Math.cos(a + u) * r * o.r, o.y + u * o.h * (this.airs[c] < .5 ? .4 : 1), o.z + Math.sin(a + u) * r * o.r), Q0, S.set(k, k, k))); }
    }); if (change) this.air.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.root.removeFromParent(); this.air.dispose(); for (const r of this.res) r.dispose(); }
}
