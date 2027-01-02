// « Mariage sur la péniche », côté joueur. Le bateau ne bouge jamais : c'est l'eau, les berges et le ciel qui basculent autour.
// À l'écran c'est la même chose, et les murs, les balles et les corps restent exacts. N'existe que sur cette carte.
import * as THREE from "three";
import N from "../../src/peniche.js";
import { audio } from "./audio.js";

const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), W = new THREE.Vector3(), PENTE = N.PENTE;
const REFUS = ["Non.", "Encore une. C'est ma préférée.", "La mariée l'a demandée. Il y a trois heures.", "J'entends pas, y a de la musique.", "Je suis payé jusqu'à 5 h.", "D'accord. Non.", "Tu préfères la chenille ? Moi aussi.", "Le bateau penche, moi je danse.", "Ma grand-mère adore ce passage.", "Techniquement, c'est le silence qui dérange.", "J'ai perdu le bouton.", "Attends le refrain. Il dure 40 minutes."];
export class Peniche {
  constructor(g) {
    this.g = g; this.E = N.neuf(); this.vu = { a: 0, x: 0, z: 0, r: 0 }; this.fort = 0; this.t = 0; this.scan = 0; this.dehors = []; this.glisse = 0; this.roulis = 0; this.res = []; this.root = new THREE.Group(); g.scene.add(this.root); this.gateau(); this.dj(); this.pancartes();
    g.room.onMessage("noce", m => { if (!this.fini) this.recoit(m); });
  }
  garde(o) { this.res.push(o); return o; }
  recoit(m) {
    const E = this.E; if (m.k === "etat") { const [a, v, x, z, vx, vz, fort] = m.m; Object.assign(E, { a, v, x, z, vx, vz }); this.fort = fort; this.frais = true; return; }
    if (m.k === "dj") { this.fort = m.fort; this.refuse = 1.2; this.g.notice(`🎧 DJ Gégé : « ${REFUS[m.n] || "Non."} »${m.fort > 1 ? " (il monte le son)" : ""}`, "#ff9ac8"); return; }
    V.set(m.x, N.PONT + .5, m.z); const s = this.g.spatial(V); if (m.bord) { if (s.vol > .02) audio.play("land", { ...s, vol: s.vol * Math.min(1, m.fort / 4) }); this.secoue = Math.min(1, m.fort / 4); return; }
    if (s.vol > .02) audio.play("land", s); this.secoue = 1; this.g.fx.dust(V, 6, 0xfff1f4, .8); // crème
    if (m.sid === this.g.sid && !this.g.dead) { const k = Math.min(9, 3.5 + m.fort * 1.5); this.g.vel.x += m.dx * k; this.g.vel.z += m.dz * k; this.g.vel.y = Math.max(this.g.vel.y, 3.2); this.g.onGround = false; this.g.slide = null; this.g.addTrauma(.45); this.g.notice("🎂 Renversé par la pièce montée", "#ffd0dc"); }
  }
  /** Pièce montée à roulettes, avec deux cochons en mariés au sommet : deux dessins. */
  gateau() {
    const G = this.cake = new THREE.Group(), L = [], col = new THREE.Color(), pose = (g, c, x, y, z) => { g.translate(x, y, z); const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3); col.set(c); for (let i = 0; i < n; i++) col.toArray(a, i * 3); q.setAttribute("color", new THREE.BufferAttribute(a, 3)); q.deleteAttribute("uv"); L.push(q); if (q !== g) g.dispose(); };
    const cyl = (r, h, s = 28) => new THREE.CylinderGeometry(r, r, h, s), bo = (r, d = 12) => new THREE.SphereGeometry(r, d, d * .7 | 0), OR = 0xd9b25a, CR = 0xfff6ec, RO = 0xf3a9b8;
    pose(new THREE.BoxGeometry(1.25, .07, 1.25), 0xc9ced4, 0, .34, 0); pose(new THREE.BoxGeometry(1.1, .05, 1.1), 0xaab0b8, 0, .17, 0); for (const x of [-.52, .52]) for (const z of [-.52, .52]) { pose(new THREE.CylinderGeometry(.02, .02, .3, 8), 0xaab0b8, x, .22, z); pose(new THREE.CylinderGeometry(.075, .075, .05, 14).rotateX(Math.PI / 2), 0x22252b, x, .075, z); }
    [[.54, .38, .375], [.4, .34, .755], [.27, .3, 1.095]].forEach(([r, h, y], k) => { pose(cyl(r, h, 32), CR, 0, y + h / 2, 0); pose(new THREE.TorusGeometry(r, .03, 8, 36).rotateX(Math.PI / 2), RO, 0, y + .03, 0); const n = 12 - k * 2; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pose(bo(.045, 8), i % 2 ? RO : 0xffffff, Math.cos(a) * r * .95, y + h + .01, Math.sin(a) * r * .95); pose(bo(.03, 6), OR, Math.cos(a) * (r + .005), y + h * .55, Math.sin(a) * (r + .005)); } });
    for (const s of [-1, 1]) { const x = s * .11, y = 1.4; pose(bo(.085).scale(1, 1.1, .9), s < 0 ? 0x23252e : 0xffffff, x, y + .07, 0); pose(bo(.07), 0xf0a0b0, x, y + .21, 0); pose(new THREE.CylinderGeometry(.03, .034, .04, 12).rotateX(Math.PI / 2), 0xd97f92, x, y + .2, .075); for (const e of [-1, 1]) { pose(new THREE.ConeGeometry(.026, .05, 6), 0xd97f92, x + e * .045, y + .285, 0); pose(bo(.009, 6), 0x20161a, x + e * .027, y + .235, .062); } if (s < 0) { pose(cyl(.045, .07, 14), 0x15161c, x, y + .32, 0); pose(cyl(.07, .01, 14), 0x15161c, x, y + .285, 0); } else pose(new THREE.ConeGeometry(.085, .2, 14, 1, true).rotateX(.5), 0xffffff, x, y + .22, -.06); }
    let n = 0; for (const g of L) n += g.attributes.position.count; const P = new Float32Array(n * 3), No = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0; for (const g of L) { P.set(g.attributes.position.array, o); No.set(g.attributes.normal.array, o); C.set(g.attributes.color.array, o); o += g.attributes.position.array.length; g.dispose(); }
    const g = this.garde(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(No, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); const m = new THREE.Mesh(g, this.garde(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }))); m.castShadow = m.receiveShadow = true; G.add(m); this.root.add(G);
  }
  /** Le DJ : un vrai personnage, jamais touché par les balles, qui danse derrière ses platines. */
  dj() { const c = this.djC = this.g.faitPerso("gentleman"); c.root.position.set(N.DJ[0] + .95, N.PONT, N.DJ[1]); c.root.rotation.y = -Math.PI / 2; c.blinks = true; this.g.scene.add(c.root); c.playEmote("dance", true); this.djP = new THREE.Vector3(N.DJ[0], N.PONT + 1.4, N.DJ[1]); }
  pancartes() {
    const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 384; const x = cv.getContext("2d"), L = [["VIVE LES MARIÉS", "#d9708c", 4.6, .78, 9.86, N.PONT + 2.5, 0, -Math.PI / 2], ["LA PATIENCE", "#f4ecd8", 7, 1.15, 0, 1.45, 6.66, 0], ["LA PATIENCE", "#f4ecd8", 7, 1.15, 0, 1.45, -6.66, Math.PI]], p = [], u = [], id = []; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "700 italic 84px Georgia, serif";
    L.slice(0, 2).forEach(([t, c], i) => { x.fillStyle = c; x.fillText(t, 512, 64 + i * 128); }); L.forEach(([, , w, h, X, Y, Z, ry], i) => { const k = Math.min(i, 1), b = p.length / 3, c = Math.cos(ry), s = Math.sin(ry); for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(X + a * w / 2 * c, Y + e * h / 2, Z - a * w / 2 * s); u.push((a + 1) / 2, 1 - (k * 128 + (e < 0 ? 128 : 0)) / 384); } id.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = this.garde(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); const t = this.garde(new THREE.CanvasTexture(cv)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.root.add(new THREE.Mesh(g, this.garde(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }))));
  }
  /** Le morceau du salon, joué par les enceintes : plus fort près du DJ, et à chaque fois qu'on lui demande d'arrêter. */
  musique(dt) {
    if ((this.mt = (this.mt || 0) - dt) > 0) return; this.mt = .12; const s = this.g.spatial(this.djP), k = Math.min(1, s.vol * (.32 + this.fort * .2)) * (this.refuse > 0 ? .25 : 1);
    if (!this.el) { if (!audio.ctx || audio.ctx.state !== "running") return; const el = this.el = new Audio("audio/candy-crash.ogg"); el.loop = true; this.place = audio.placer(audio.sfx, { k, pan: s.pan, rel: s.rel }); this.src = audio.ctx.createMediaElementSource(el); this.src.connect(this.place.input); el.play().catch(() => {}); }
    this.place.set({ k, pan: s.pan, rel: s.rel });
  }
  pres() { const p = this.g.pos; return !this.g.dead && Math.hypot(p.x - N.DJ[0], p.z - N.DJ[1]) < 2.7 && Math.abs(p.y - N.PONT) < 1.1; }
  update(dt) {
    const E = this.E, o = this.vu, g = this.g; dt = Math.min(dt, .1); this.t += dt; E.a += E.v * dt; E.x = Math.max(-N.LX, Math.min(N.LX, E.x + E.vx * dt)); E.z = Math.max(-N.LZ, Math.min(N.LZ, E.z + E.vz * dt));
    const k = 1 - Math.exp(-dt * 12), z0 = o.z; o.a += (E.a - o.a) * k; o.x += (E.x - o.x) * k; o.z += (E.z - o.z) * k; this.secoue = Math.max(0, (this.secoue || 0) - dt * 1.4);
    const c = this.cake; c.position.set(o.x, N.PONT, o.z); c.rotation.set(-o.a * .9 + Math.sin(this.t * 21) * .05 * this.secoue, Math.sin(o.x * .4) * .5, Math.sin(this.t * 17) * .04 * this.secoue);
    const pente = Math.sin(o.a) / Math.sin(PENTE), v = Math.abs(pente) < .16 ? 0 : pente * 1.55; this.glisse = g.pos.y > .9 && !g.ladder && !g.climb ? v : 0; this.roulis = o.a * .45 * Math.sin(g.yaw);
    this.bascule(dt); if (this.refuse > 0) this.refuse -= dt; if ((this.djT = (this.djT || 0) + dt) >= 1 / 240) { this.djC.update(this.djT, 0); this.djT = 0; } if (!this.djC.overlay) this.djC.playEmote("dance", true); this.musique(dt);
    if (Math.abs(E.v) > .035 && this.t > (this.grince || 0)) { this.grince = this.t + 3 + Math.random() * 3; audio.tone?.({ type: "sawtooth", f0: 74, f1: 52, dur: .9, a: .2, vol: .02 }); } // la coque grince
  }
  /** Incline tout ce qui est hors du bateau. Rien n'est recalculé tant que l'angle ne change pas. */
  bascule(dt) {
    const s = this.g.scene; if ((this.scan -= dt) <= 0) { this.scan = 1; for (const o of s.children) if (o.dehors && !this.dehors.some(q => q.o === o)) { o.updateMatrix(); this.dehors.push({ o, m: o.matrix.clone() }); this.ang = null; } }
    const a = this.vu.a; if (this.ang !== null && Math.abs(a - this.ang) < 2e-5) return; this.ang = a; M4.makeRotationX(-a); for (const { o, m } of this.dehors) { o.matrix.multiplyMatrices(M4, m); o.matrixWorldNeedsUpdate = true; } s.backgroundRotation.x = -a;
  }
  dispose() { this.fini = true; this.g.scene.backgroundRotation.x = 0; try { this.el?.pause(); this.src?.disconnect(); this.place?.input.disconnect(); } catch {} if (this.el) this.el.removeAttribute("src"); this.djC.root.removeFromParent(); this.djC.dispose(); this.root.removeFromParent(); for (const r of this.res) r.dispose(); }
}
