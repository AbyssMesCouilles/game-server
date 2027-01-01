// Saison 1 « Ciel de sucre » côté joueur : messages « sweet » du serveur, zones au sol (caramel, nuage rose), coques de chocolat,
// drone, geyser, ralentis, bonus en cours. Mélangé à Arsenal (this = la partie).
import * as THREE from "three";
import { audio } from "./audio.js";
import { sweetDeploy, sweetMat, blobGeo } from "./sweetArsenal.js";
import { lieu } from "./auSol.js";
import { pied } from "./solVisible.js";

const RAINBOW = [0xff5a7a, 0xff9f45, 0xffdd45, 0x5fd38a, 0x55c9ff, 0xa883f0], CANDY = [0xff86c2, 0x55d6d9, 0xa9efc4, 0xffd27a, 0xffffff];
const CHOCO = 0x5a2d16, tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
const SHOT_COLOR = { s1_sirop: 0xffa43c, s1_perles: 0xe0a87c, s1_berlingot: 0xff8ccb, s1_macaron: 0xffb3d9, s1_reglisse: 0xff5f9e, s1_filsucre: 0xffc4e6, s1_montgolfiere: 0xffc85d, s1_arcenciel: 0xc9b2ff };
export const sweetShotColor = w => SHOT_COLOR[w];
/** Bonus affichés au-dessus de la barre d'objets : icône, nom, couleur. */
const CHIP = { slow: ["🍯", "Ralenti", "#ffb54a"], zest: ["🍋", "Acidulé", "#ffe04a"], cool: ["🍨", "À l'abri du feu", "#9fe8ff"], luck: ["🍀", "Porte-bonheur", "#8df0a0"], combo: ["🧋", "Combo", "#ffc79a"] };
let shellGeo = null, dropGeo = null;

export const SweetFx = {
  bindSweet() {
    this.sweetT = { slow: 0, zest: 0, cool: 0, luck: 0, combo: 0 }; this.slowV = 1; this.slowK = 1; this.zestV = 1; this.comboN = 0; this.spinK = 0; this.spinAt = 0; this.lifted = false;
    this.sweetZones = []; this.sweetShells = new Map(); this.sweetMarks = new Map();
    this.room.onMessage?.("sweet", m => { try { this.onSweet(m || {}); } catch (e) { console.warn("sweet", m?.k, e); } });
  },
  /** Position vivante d'une cible (« sid », « z:12 », « npc:3 »), ou null. */
  sweetTarget(t) {
    if (!t) return null; if (t === this.sid) return this.me.root.position;
    if (t.startsWith("z:")) return this.horde?.zs?.get(t.slice(2))?.m?.root?.position || null;
    if (t.startsWith("npc:")) return this.npcs?.get(t.slice(4))?.char?.root?.position || null;
    return this.remotes.get(t)?.char.root.position || null;
  },
  sweetPlay(name, at, o = {}) { const s = at ? this.spatial(at) : {}; if (o.vol && s.vol != null) o = { ...o, vol: o.vol * s.vol }; audio.play(name, { ...s, ...o }); },

  onSweet(m) {
    const at = m.x != null ? new THREE.Vector3(m.x, m.y, m.z) : null, fx = this.fx, now = performance.now(), T = this.sweetT;
    switch (m.k) {
      // ----- pour tout le monde -----
      case "tea": {
        const p = this.sweetTarget(m.t);
        if (p) this.sweetPlay("s1_slurp", m.t === this.sid ? null : tmp.set(p.x, p.y + 1.45, p.z));
        return;
      }
      case "splat": this.sweetPlay("s1_splat", at); fx.sparks(at, 9, 0xd9771f, 2.6); fx.sugar(at, 0xffb04a, 3); if (!m.t) this.sweetStain(at, 0xb9580f, 0.22, 3); return;
      case "bonbon": this.sweetPlay("s1_bonbon", at); this.sweetBurst(at, 14, 4.5, 0.55); return;
      case "coat": { const p = this.sweetTarget(m.t); if (p) { fx.sparks(tmp.copy(p).setY(p.y + 0.5 + Math.random() * 0.9), 2 + Math.round(m.v * 5), CHOCO, 1.2); if (m.t === this.sid) this.sweetScreen("choco", Math.min(0.75, m.v * 0.8), 900); } return; }
      case "shell": return this.sweetShell(m.t, m.ms || 1100);
      case "crack": return this.sweetUnshell(m.t, true);
      case "iris": return this.sweetIris(m.p || []);
      case "dzap": { const d = this.deploys?.items.get(m.i), from = d ? d.mesh.getWorldPosition(new THREE.Vector3()).add(tmp.set(0, -0.08, 0)) : at; fx.shot(from, at, { silent: true, color: 0xffa3d1 }); fx.sugar(at, 0xffb3da, 4); this.sweetPlay("s1_dzap", from); return; }
      case "quake": return this.sweetQuake(at, m.r || 3.3, m.sid);
      case "flour": { const p = this.sweetTarget(m.t); if (m.t === this.sid) { this.sweetScreen("flour", 0.96, m.ms || 1700); audio.play("s1_flour"); } else if (p) { this.sweetPlay("s1_flour", p); } if (p) fx.dust(tmp.copy(p).setY(p.y + 1.55), 9, 0xfffaf2, 0.75); return; }
      case "goo": this.sweetPlay("s1_goo", at); return this.sweetGoo(at, m.r || 3.2, m.t || 9);
      case "nuee": this.sweetPlay("s1_nuee", at); return this.sweetCloud(at, m.r || 6.4, m.t || 17);
      case "geyser": return this.sweetGeyser(at, m.r || 3);
      case "petard": this.sweetPlay("s1_petard", at); fx.flash(at, 0xffd070, 26, 0.09); this.sweetBurst(at, 10, 6, 0.4, true); return;
      case "pop": this.sweetPlay("s1_pop", at); this.sweetBurst(at, 26, 6, 0.9); for (let i = 0; i < 5; i++) fx.sugar(at, 0xff8fc4, 3); return;
      case "poof": this.sweetPlay("poof", at); fx.dust(at, 8, 0xffe1f0, 0.5 + (m.s || 1) * 0.4); this.sweetBurst(at, 12, 3, 0.6); return;
      case "share": { const a = this.sweetTarget(m.a), b = this.sweetTarget(m.b); if (!a || !b) return; this.sweetPlay("s1_share", b); const up = new THREE.Vector3(0, 1.3, 0), p = a.clone().add(up), q = b.clone().add(up), mid = p.clone().lerp(q, 0.5); mid.y += 0.8; fx.path(new THREE.QuadraticBezierCurve3(p, mid, q).getPoints(20), 0xffa3d1); fx.sugar(q, 0xffc79a, 14); if (m.b === this.sid) this.notice("🧋 Un coéquipier partage son thé avec toi !", "#ffc79a"); return; }
      case "lucky": { const p = this.sweetTarget(m.t); if (p) { const c = p.clone().setY(p.y + 1.1); this.sweetPlay("s1_lucky", c); fx.flash(c, 0x9dffb0, 60, 0.4); this.sweetBurst(c, 40, 5, 1.1, false, [0x6fe08a, 0xffe08a, 0xffffff]); this.sweetRing(p.clone().setY(p.y + 0.06), 3, 0x9dffb0, 0.6); } if (m.t === this.sid) { T.luck = 0; this.notice("🍀 La dragée porte-bonheur t'a sauvé !", "#8df0a0"); this.addTrauma(0.4); } return; }
      case "wipe": return this.sweetWipe();
      // ----- pour moi -----
      case "slow": this.slowV = Math.max(0.15, Math.min(1, m.v ?? 1)); if (T.slow < now) this.sweetPlay("s1_step"); T.slow = this.slowV < 1 ? now + (m.ms || 0) : 0; return;
      case "yum": audio.play("s1_yum"); this.healGlowT = 0.4; this.damageNumber?.(null, `+${m.n}`, false); return;
      case "combo": if (m.n > this.comboN) audio.play("s1_combo", { k: m.n / 10, vol: 0.8 }); this.comboN = m.n; T.combo = now + 1400; return;
      case "launch": this.vel.y = Math.max(this.vel.y, m.up || 0); this.vel.x += m.x || 0; this.vel.z += m.z || 0; this.onGround = false; this.airTime = 0.2; this.slide = this.climb = this.mantle = null; this.prone = false; audio.play("s1_launch"); this.addTrauma(0.3); return;
      case "mark": this.sweetMarks.set(m.t, now + (m.ms || 4500)); audio.play("s1_mark"); return;
      case "cool": T.cool = now + m.ms; audio.play("s1_cool"); this.sweetScreen("frost", 0.7, 900); return;
      case "zest": T.zest = now + m.ms; this.zestV = m.reload || 0.7; this.stamina = 100; this.exhausted = false; audio.play("s1_zest"); this.sweetScreen("zest", 0.55, 700); return;
      case "luck": T.luck = now + m.ms; audio.play("s1_luck"); return;
      case "clear": for (const k in T) T[k] = 0; this.slowV = this.zestV = 1; this.comboN = 0; return;
    }
  },
  /** « projfx » de la saison. Rend true si c'est réglé. */
  sweetProjFx(m, at, sp) {
    if (m.k === "quack") { audio.play("quack", { ...sp, v: m.end ? "end" : "bounce" }); this.fx.feathers(at, m.end ? 8 : 3, 0xffd94a); return true; }
    if (m.k === "cluck") { audio.play("cluck", sp); this.fx.dust(at, 3, 0xd8c8a8, 0.4); return true; }
    if (m.k === "peck") { audio.play("s1_peck", sp); this.fx.feathers(at, 2); for (const o of this.projMeshes.values()) if (o.kind === "chicken" && o.mesh.position.distanceToSquared(at) < 2.5) o.peck = 0.22; return true; }
    if (m.k === "deflect") { audio.play("s1_deflect", sp); this.sweetRing(at.clone(), 1.6, 0xffd27a, 0.25, true); this.fx.sparks(at, 14, 0xffd27a, 7); return true; }
    return false;
  },

  // ---------------- Dessins réutilisés ----------------
  /** Gerbe de vermicelles colorés, un éclair doux et un petit nuage. */
  sweetBurst(at, n, speed, size, hot = false, colors = CANDY) {
    const fx = this.fx; if (fx.lite) n = Math.ceil(n / 2); const per = Math.ceil(n / colors.length); for (const c of colors) fx.sparks(at, per, c, speed);
    if (fx.bare) return; const g = fx.sprite(fx.tex.glow, hot ? 0xffd070 : 0xffa9d6, THREE.AdditiveBlending, 1); g.position.copy(at); fx.add({ t: 0, life: 0.16, obj: g, upd: (_i, k) => { g.scale.setScalar((0.5 + k * 2) * size); g.material.opacity = 1 - k; } });
    fx.dust(at, hot ? 1 : 2, hot ? 0xfff0d8 : 0xffd6ea, size * 0.55);
  },
  /** Anneau qui s'ouvre au sol, ou face au joueur. */
  sweetRing(at, r, color, life, facing = false) {
    const fx = this.fx, ring = new THREE.Mesh(fx.shockGeo ||= new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.position.copy(at); if (facing) { ring.quaternion.copy(this.camera.quaternion); ring.rotateX(Math.PI / 2); } this.scene.add(ring);
    fx.add({ t: 0, life, obj: ring, upd: (_i, k) => { ring.scale.setScalar(0.3 + (1 - (1 - k) ** 2) * r); ring.material.opacity = 1 - k; } });
  },
  /** Tache qui sèche puis disparaît (géométrie partagée). */
  sweetStain(at, color, r, life) {
    if (this.fx.bare) return; const gy = this.groundAt({ x: at.x, y: at.y + 0.2, z: at.z }, at.y + 0.2).y; if (!(Math.abs(at.y - gy) < 0.35)) return;
    const m = new THREE.Mesh(blobGeo(Math.floor(Math.random() * 4)), new THREE.MeshStandardMaterial({ color, roughness: 0.1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(at.x, gy + 0.012 + pied(lieu(this.scene, { x: at.x, y: gy, z: at.z }), 0, 0, r * 0.6), at.z); m.rotation.y = Math.random() * 6; m.scale.setScalar(r); this.scene.add(m);
    this.fx.add({ t: 0, life, upd: (_i, k) => { m.material.opacity = 0.9 * Math.min(1, (1 - k) * 3); }, done: () => { m.removeFromParent(); m.material.dispose(); } });
  },
  /** Voile à l'écran : farine, chocolat, givre, acidulé. Un seul élément par sorte. */
  sweetScreen(kind, alpha, ms) {
    const V = this.sweetVeils ||= {}; let el = V[kind];
    if (!el) { el = V[kind] = document.createElement("div"); const bg = { flour: "radial-gradient(circle at 50% 45%,rgba(255,252,246,.9) 0 32%,#fffdf8 75%)", choco: "radial-gradient(ellipse at center,transparent 42%,rgba(92,46,22,.55) 72%,#4a2413 100%)", frost: "radial-gradient(ellipse at center,transparent 48%,rgba(170,232,255,.75) 100%)", zest: "radial-gradient(ellipse at center,transparent 50%,rgba(255,228,70,.7) 100%)" }[kind]; el.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:${bg}`; el.className = "sweet-veil"; this.dom.vignette.after(el); }
    el.getAnimations().forEach(a => a.cancel()); el.animate([{ opacity: alpha }, { opacity: alpha, offset: 0.45 }, { opacity: 0 }], { duration: ms, easing: "ease-out" });
  },

  // ---------------- Zones ----------------
  sweetZone(root, life, upd, kill) { const z = { root, over: false }; z.it = { t: 0, life, upd: (it, k, dt) => { upd(it, k, dt); if (k > 0.985) z.over = true; }, done: () => { z.over = true; root?.removeFromParent(); kill?.(); } }; this.scene.add(root); this.fx.add(z.it); this.sweetZones.push(z); return z; },
  sweetGoo(at, r, t) {
    const root = new THREE.Group(), gy = this.groundAt({ x: at.x, y: at.y + 0.4, z: at.z }, at.y + 0.4).y, mat = this.gooMat ||= new THREE.MeshStandardMaterial({ color: 0xc8701e, roughness: 0.07, metalness: 0.05, emissive: 0x5a2600, emissiveIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -2 });
    root.position.set(at.x, gy > -1e8 ? gy : at.y, at.z); root.position.y += 0.015 + pied(lieu(this.scene, root.position), 0, 0, r * 0.6); const a = new THREE.Mesh(blobGeo(1), mat), b = new THREE.Mesh(blobGeo(2), mat); a.scale.set(r, 1.6, r); b.scale.set(r * 0.62, 3.1, r * 0.62); b.rotation.y = 1.7; a.receiveShadow = b.receiveShadow = true; root.add(a, b);
    dropGeo ||= new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); const bub = new THREE.InstancedMesh(dropGeo, mat, 7), M = new THREE.Matrix4(), seeds = Array.from({ length: 7 }, (_, i) => [Math.cos(i * 2.4) * r * (0.2 + (i % 4) * 0.18), Math.sin(i * 2.4) * r * (0.2 + (i % 4) * 0.18), i * 0.37]); bub.frustumCulled = false; root.add(bub);
    this.sweetZone(root, t, it => { const g = Math.min(1, it.t * 3.2), e = 1 - (1 - g) ** 3, s = e * Math.min(1, (t - it.t) * 1.6 + 0.02); root.scale.set(s, 1, s); seeds.forEach(([x, z, p], i) => { const q = (it.t * 0.55 + p) % 1, d = Math.sin(q * Math.PI) * 0.13; bub.setMatrixAt(i, M.makeScale(d + 1e-4, d * 0.75 + 1e-4, d + 1e-4).setPosition(x, 0.03, z)); }); bub.instanceMatrix.needsUpdate = true; }, () => bub.dispose());
    this.fx.sparks(at, 16, 0xf0a02c, 3.5);
  },
  sweetCloud(at, r, t) {
    const fx = this.fx, n = fx.lite ? 13 : 26, C = at.clone().setY(at.y + 1.5), smoke = { c: C, r: r * 0.86, until: performance.now() + t * 1000 }; (fx.smokes ||= []).push(smoke);
    const zone = { over: false, end: () => { smoke.until = 0; } }, cols = [0xffa9d4, 0xffc7e4, 0xffd9ee, 0xc9ecff];
    for (let i = 0; i < n; i++) {
      const s = fx.sprite(fx.tex.smoke, cols[i % 4], THREE.NormalBlending, 0), a = i * 2.4, q = Math.sqrt((i + 0.5) / n) * r * 0.78, tx = Math.cos(a) * q, tz = Math.sin(a) * q, ty = 0.5 + ((i * 0.618) % 1) * 2.7, size = r * (0.72 + ((i * 0.37) % 1) * 0.4), spin = ((i % 5) - 2) * 0.05; s.position.copy(at);
      const it = { t: -i * 0.025, life: t, obj: s, upd: (o, k) => { const e = 1 - (1 - Math.min(1, o.t / 1.4)) ** 3; s.position.set(at.x + tx * e, at.y + ty * e + Math.sin(o.t * 0.7 + i) * 0.12, at.z + tz * e); s.scale.setScalar(size * (0.3 + 0.7 * e)); s.material.rotation = i + o.t * spin; s.material.opacity = Math.min(0.93, o.t * 2.2) * (k > 0.88 ? (1 - k) / 0.12 : 1); } };
      fx.add(it); (zone.its ||= []).push(it);
    }
    this.sweetZones.push(zone); this.sweetBurst(tmp.copy(at).setY(at.y + 0.6).clone(), 20, 5, 0.8);
  },
  sweetWipe() { for (const z of this.sweetZones) { z.end?.(); for (const it of z.its || (z.it ? [z.it] : [])) if (it.t < it.life) it.t = it.life; } this.sweetZones.length = 0; for (const t of [...this.sweetShells.keys()]) this.sweetUnshell(t, false); this.sweetMarks.clear(); },
  sweetGeyser(at, r) {
    const fx = this.fx; this.sweetPlay("s1_geyser", at); fx.flash(at.clone().setY(at.y + 1), 0xff9ccd, 40, 0.3); this.sweetRing(at.clone().setY(at.y + 0.08), r, 0xffc4e6, 0.5); const n = fx.lite ? 12 : 26;
    if (!fx.bare) for (let i = 0; i < n; i++) { const s = fx.sprite(fx.tex.smoke, i % 3 ? 0xffb3d6 : 0xffffff, THREE.NormalBlending, 0), a = i * 2.4, sp = 0.25 + (i % 5) * 0.16, v = 9 + (i % 7) * 1.1; fx.add({ t: -i * 0.017, life: 0.95, obj: s, upd: (o, k) => { const h = v * o.t - 8.5 * o.t * o.t; s.position.set(at.x + Math.cos(a) * sp * (0.4 + k * r * 1.1), at.y + Math.max(0.1, h), at.z + Math.sin(a) * sp * (0.4 + k * r * 1.1)); s.scale.setScalar(0.75 + k * 1.7); s.material.opacity = 0.9 * (1 - k) ** 0.8; } }); }
    fx.sparks(tmp.copy(at).setY(at.y + 0.4), 30, 0xff8fc4, 8); fx.sparks(tmp, 16, 0xffffff, 10); this.sweetStain(at, 0xff8fc4, r * 0.5, 4); const d = at.distanceTo(this.pos); if (d < 12) this.addTrauma(0.35 * (1 - d / 12));
  },
  sweetQuake(at, r, sid) {
    const fx = this.fx; this.sweetPlay("s1_quake", at); fx.dust(at, fx.lite ? 6 : 12, 0xffd9ec, 1); this.sweetBurst(at.clone().setY(at.y + 0.2), 26, 6, 1);
    [0xff8fc4, 0xffffff, 0x6fe0e6].forEach((c, i) => audio.later(() => { if (this.scene) this.sweetRing(at.clone().setY(at.y + 0.07 + i * 0.03), r * (1 - i * 0.18), c, 0.42); }, i * 55));
    const d = at.distanceTo(this.pos); this.addTrauma(sid === this.sid ? 0.45 : Math.max(0, 0.5 * (1 - d / 12)));
  },
  sweetIris(p) {
    if (p.length < 3) return; const pts = []; for (let i = 0; i + 2 < p.length; i += 3) pts.push(new THREE.Vector3(p[i], p[i + 1], p[i + 2]));
    this.sweetPlay("s1_iris", pts[0]); this.sweetBurst(pts[0], 18, 5, 0.8, false, RAINBOW);
    for (let j = 1; j < pts.length; j++) { const a = pts[0], b = pts[j], h = 0.5 + a.distanceTo(b) * 0.22; RAINBOW.forEach((c, i) => { const mid = a.clone().lerp(b, 0.5); mid.y += h * 2 - i * 0.16; this.sweetArc(new THREE.QuadraticBezierCurve3(a, mid, b), c); }); this.sweetBurst(b, 12, 4, 0.6, false, RAINBOW); }
  },
  sweetArc(curve, color) { const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.035, 5, false), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false })), n = m.geometry.index.count; this.scene.add(m); this.fx.add({ t: 0, life: 0.6, obj: m, upd: (_i, k) => { m.geometry.setDrawRange(0, Math.floor(n * Math.min(1, k * 3.5) / 3) * 3); m.material.opacity = k < 0.45 ? 1 : (1 - k) / 0.55; } }); },

  // ---------------- Coque de chocolat ----------------
  sweetShell(t, ms) {
    this.sweetUnshell(t, false); const p = this.sweetTarget(t); if (!p) return; this.sweetPlay("s1_shell", p);
    shellGeo ||= new THREE.LatheGeometry([[0, 0], [0.42, 0.01], [0.47, 0.06], [0.37, 0.2], [0.36, 0.5], [0.4, 0.95], [0.42, 1.25], [0.33, 1.5], [0.26, 1.66], [0.2, 1.84], [0, 1.93]].map(([a, b]) => new THREE.Vector2(Math.max(a, 1e-4), b)), 18);
    const m = new THREE.Mesh(shellGeo, this.shellMat ||= new THREE.MeshStandardMaterial({ color: 0x4a2413, roughness: 0.16, transparent: true, opacity: 0.86 })); m.castShadow = true; m.position.copy(p); this.scene.add(m);
    this.sweetShells.set(t, { m, until: performance.now() + ms + 250, t0: performance.now() }); if (t === this.sid) { this.sweetScreen("choco", 0.95, ms + 200); this.notice("🍫 Figé dans le chocolat !", "#e0a070"); }
  },
  sweetUnshell(t, loud) { const s = this.sweetShells.get(t); if (!s) return; this.sweetShells.delete(t); s.m.removeFromParent(); if (!loud) return; const c = s.m.position.clone().setY(s.m.position.y + 0.95); this.sweetPlay("s1_crack", c); this.fx.debris(c, tmp2.set(0.6, 1.5, 0.6), sweetMat("choco"), tmp.copy(c).setY(c.y - 0.6), 5, this.fx.lite ? 6 : 12, s.m.position.y); this.fx.sparks(c, 18, 0x8a4d2a, 5); },

  // ---------------- À chaque image ----------------
  updateSweet(dt) {
    const now = performance.now(), T = this.sweetT; if (!T) return;
    // vitesse : ralenti du serveur, et meringue traversée (le mur ne bloque pas les joueurs)
    let k = T.slow > now ? this.slowV : 1;
    if (this.deploys) for (const o of this.deploys.items.values()) if (o.kind === "meringue") { const d = o.d, c = Math.cos(d.ry), s = Math.sin(d.ry), x = this.pos.x - d.x, z = this.pos.z - d.z; if (Math.abs(x * c - z * s) < 1.5 && Math.abs(x * s + z * c) < 0.55 && this.pos.y > d.y - 1 && this.pos.y < d.y + 1.7) { k = Math.min(k, 0.45); o.squish = 1; if (now > (this.squishAt || 0) && Math.hypot(this.vel.x, this.vel.z) > 0.8) { this.squishAt = now + 380; this.sweetPlay("s1_step"); this.fx.sugar(tmp.copy(this.pos).setY(this.pos.y + 0.7), 0xffffff, 4); } } }
    this.slowK = this.dead ? 1 : k;
    if (k < 1 && this.onGround && now > (this.gooAt || 0) && Math.hypot(this.vel.x, this.vel.z) > 0.7) { this.gooAt = now + 460; audio.play("s1_step", { vol: 0.8 }); }
    if (T.zest > now) { this.stamina = Math.max(this.stamina, 60); this.exhausted = false; } else this.zestV = 1;
    if (this.onGround) this.lifted = false;
    // rotative : l'élan retombe dès qu'on lâche ; le rouleau tourne chez tout le monde
    if (this.spinK > 0 && now - this.spinAt > 260) this.spinK = Math.max(0, this.spinK - dt / 0.9);
    this.sweetSpin(this.me, this.kind === "s1_reglisse" ? this.spinK : 0, dt);
    if (this.me.healing) this.sweetBites(this.me, null, now);
    for (const r of this.remotes.values()) {
      const ch = r.char;
      if (ch.held?.userData.spin) this.sweetSpin(ch, ch.weapon === "s1_reglisse" && ch.recoilT >= 0 ? 1 : 0, dt);
      if (ch.healing && !r.state.dead) this.sweetBites(ch, ch.root.position, now);
    }
    for (const [t, s] of this.sweetShells) { const p = this.sweetTarget(t); if (!p || now > s.until) this.sweetUnshell(t, !!p); else { s.m.position.copy(p); const g = Math.min(1, (now - s.t0) / 140); s.m.scale.set(1, 0.2 + 0.8 * g, 1); } }
    for (let i = this.sweetZones.length - 1; i >= 0; i--) { const z = this.sweetZones[i]; if (z.over || (z.its && z.its[z.its.length - 1].t >= z.its[z.its.length - 1].life)) this.sweetZones.splice(i, 1); }
    this.updateMarks(now); if (now > (this.chipAt || 0)) { this.chipAt = now + 200; this.sweetChips(now); }
  },
  sweetSpin(ch, k, dt) { const sp = ch.held?.userData.spin; if (!sp) return; const u = sp.userData; u.v = (u.v || 0) + (k * 26 - (u.v || 0)) * Math.min(1, dt * (k ? 7 : 2.2)); if (ch.attackT >= 0 && ch.weapon === "s1_helice") u.v = 34; if (u.v > 0.05) { if (ch.weapon === "s1_drone") return; sp.rotation.z += u.v * dt; } },
  sweetBites(ch, at, now) {
    const H = ch.sweetHeal?.[ch.healing]; if (!H) return;
    // Le squelette d'un joueur hors champ n'avance que quatre fois par seconde.
    // Suivre le temps du soin et consommer chaque marque une seule fois, même après une pause.
    const k = ch.healK((now - ch.healStartedAt) * .001), cues = H.K.at;
    let n = ch.sweetBite || 0;
    if (n === cues.length || k < cues[n]) return;
    do n++; while (n < cues.length && k >= cues[n]);
    ch.sweetBite = n;
    if (k > cues[n - 1] + .24) return;
    const src = at ? tmp.set(at.x, at.y + 1.45, at.z) : null;
    this.sweetPlay(H.sound, src, { vol: at ? 1.05 : .7 });
    if (H.eaten && ch.root.visible && ch.bones?.Head) {
      ch.bones.Head.getWorldPosition(tmp); tmp.x += Math.sin(ch.root.rotation.y) * .16; tmp.z += Math.cos(ch.root.rotation.y) * .16;
      this.fx.sugar(tmp, H.crumbs, 4);
    }
  },
  /** Cibles marquées par le Fil de sucre : losange rose visible à travers les murs. */
  updateMarks(now) {
    if (!this.sweetMarks.size && !this.markOn) return; const pool = this.markPool ||= []; let i = 0;
    for (const [t, until] of this.sweetMarks) { const p = this.sweetTarget(t), dead = this.remotes.get(t)?.state.dead; if (now > until || !p || dead) { this.sweetMarks.delete(t); continue; } let s = pool[i]; if (!s) { s = pool[i] = new THREE.Sprite(this.markMat ||= new THREE.SpriteMaterial({ map: markTex(), color: 0xff6fb6, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false })); s.renderOrder = 20; this.scene.add(s); } s.visible = true; s.position.set(p.x, p.y + 1.15, p.z); s.scale.setScalar(0.045 + 0.006 * Math.sin(now / 110)); i++; }
    this.markOn = i > 0; for (; i < pool.length; i++) pool[i].visible = false;
  },
  sweetChips(now) {
    const T = this.sweetT; let html = ""; for (const k in CHIP) if (T[k] > now) { const [ic, name, col] = CHIP[k]; html += `<span style="--c:${col}">${ic} ${name}${k === "combo" ? ` ×${this.comboN}` : k === "slow" ? "" : ` ${Math.ceil((T[k] - now) / 1000)} s`}</span>`; }
    if (html === (this.chipHtml || "")) return; this.chipHtml = html;
    if (!this.chipEl) { this.chipEl = document.createElement("div"); this.chipEl.id = "sweetChips"; const css = document.createElement("style"); css.textContent = "#sweetChips{position:fixed;left:50%;bottom:138px;transform:translateX(-50%);display:flex;gap:6px;pointer-events:none;z-index:6}#sweetChips span{font:700 13px/1 inherit;font-family:inherit;color:#fff;background:rgba(24,16,34,.72);border:1px solid var(--c);border-radius:99px;padding:6px 11px;white-space:nowrap;text-shadow:0 1px 2px #0008}"; this.chipEl.append(css); this.chipBox = document.createElement("div"); this.chipBox.style.cssText = "display:flex;gap:6px"; this.chipEl.append(this.chipBox); this.dom.hotbar.parentElement.append(this.chipEl); }
    this.chipBox.innerHTML = html;
  },
  /** Fontaine à chocolat : giclée épaisse qui retombe en arc. */
  sweetPour(from, dir, range) {
    const fx = this.fx; if (fx.bare) { fx.sparks(from, 1, CHOCO, 4); return; }
    for (let i = 0; i < (fx.lite ? 1 : 3); i++) { const s = fx.sprite(fx.tex.smoke, [0x4a2413, 0x6b3a1c, 0x3a1b0d][i % 3], THREE.NormalBlending, 1), v = dir.clone().multiplyScalar(range * (1.55 + Math.random() * 0.3)); v.x += (Math.random() - 0.5) * 1.2; v.y += 1 + Math.random() * 0.8; v.z += (Math.random() - 0.5) * 1.2; s.position.copy(from); const life = 0.5 + Math.random() * 0.15; fx.add({ t: 0, life, obj: s, upd: (_o, k, dt) => { s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 0.9); v.y -= dt * 9; s.scale.setScalar(0.16 + k * 0.62); s.material.opacity = Math.min(1, (1 - k) * 2.4); } }); }
    fx.sparks(from, 1, CHOCO, 3);
  },
  /** Traînées et rotations des projectiles de la saison. Rend true si la rotation est réglée ici. */
  sweetProjTick(o, dt) {
    const m = o.mesh; o.trail -= dt;
    switch (o.kind) {
      case "sirop": if (o.v.lengthSq() > 0.01) m.lookAt(tmp.copy(m.position).add(o.v)); if (o.trail <= 0) { o.trail = 0.035; this.fx.sugar(m.position, 0xe58a2a); } return true;
      case "irisarrow": if (o.v.lengthSq() > 0.01) m.lookAt(tmp.copy(m.position).add(o.v)); if (o.trail <= 0) { o.trail = 0.012; o.hue = ((o.hue || 0) + 1) % 6; this.fx.sugar(m.position, RAINBOW[o.hue], 2); } return true;
      case "montgolfiere": m.rotation.y += dt * 1.6; m.rotation.x = Math.sin(o.t * 4) * 0.16; m.rotation.z = Math.cos(o.t * 3.3) * 0.12; if (o.trail <= 0) { o.trail = 0.05; this.fx.sugar(tmp.copy(m.position).setY(m.position.y - 0.5), 0xffc85d); } return true;
      case "bonbombe": case "caramel": case "meringue": case "nuee": m.rotation.x += dt * 9; m.rotation.z += dt * 5; if (o.trail <= 0) { o.trail = 0.07; this.fx.sugar(m.position, m.userData.tint || (o.kind === "caramel" ? 0xf0a02c : 0xffc4e6)); } return true;
      case "geyser": m.rotation.z += dt * 14; if (o.trail <= 0) { o.trail = 0.05; this.fx.sugar(m.position, 0xffffff, 2); } return true;
      case "petards": m.rotation.x += dt * 11; m.rotation.y += dt * 6; if (o.trail <= 0) { o.trail = 0.03; this.fx.sparks(m.position, 1, 0xffd070, 2); } return true;
      case "leurre": m.rotation.y += dt * 5; m.scale.setScalar(1.3 + Math.min(1.4, o.t * 1.6)); return true;
      case "chicken": if (Math.abs(o.v.y) < 0.3 && o.t > 0.3) { m.rotateZ(Math.sin(o.t * 22) * 0.16); if (o.peck > 0) { o.peck -= dt; m.rotateX(0.8 * Math.sin(Math.min(1, o.peck / 0.22) * Math.PI)); } if (o.trail <= 0) { o.trail = 0.24; this.fx.dust(tmp.copy(m.position).setY(m.position.y - 0.2), 1, 0xd8c8a8, 0.22); } } return false;
    }
    return false;
  },
  disposeSweet() {
    if (!this.sweetT) return; this.sweetWipe(); this.chipEl?.remove(); this.chipEl = null; for (const k in this.sweetVeils || {}) this.sweetVeils[k].remove(); this.sweetVeils = null;
    for (const s of this.markPool || []) s.removeFromParent(); this.markPool = null; this.markMat?.dispose(); this.gooMat?.dispose(); this.shellMat?.dispose(); this.markMat = this.gooMat = this.shellMat = null;
  },
};
let markCanvas = null;
function markTex() { if (markCanvas) return markCanvas; const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.strokeStyle = "#fff"; g.lineWidth = 7; g.lineJoin = "round"; g.beginPath(); g.moveTo(32, 7); g.lineTo(57, 32); g.lineTo(32, 57); g.lineTo(7, 32); g.closePath(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(32, 32, 6, 0, 7); g.fill(); markCanvas = new THREE.CanvasTexture(c); return markCanvas; }

// ---------------- Objets posés (deploys.js) ----------------
export const SWEET_DEPLOYS = new Set(["meringue", "decoy", "drone"]);
export function addSweetDeploy(view, o) {
  const at = o.mesh.position, G = view.g; o.grow = 0; o.vel = 0; o.flash = 0; o.squeak = 2 + Math.random() * 3;
  if (o.kind === "drone") { G.sweetPlay?.("s1_droneup", at); G.fx.sugar(at, 0xffb3da, 16); } else { G.sweetPlay?.(o.kind === "decoy" ? "s1_squeak" : "s1_inflate", at); if (o.kind === "decoy") G.sweetPlay?.("s1_inflate", at); G.fx.dust(at.clone().setY(at.y + 0.3), 6, 0xffe6f2, 0.8); }
}
export function updateSweetDeploy(view, o, dt) {
  const d = o.d, m = o.mesh, G = view.g; o.grow = Math.min(1, o.grow + dt * (o.kind === "meringue" ? 2.6 : 2)); o.flash = Math.max(0, o.flash - dt * 4); o.scan += dt; const e = 1 - (1 - o.grow) ** 3, over = 1 + Math.sin(o.grow * Math.PI) * 0.16;
  if (o.kind === "drone") {
    const lx = m.position.x, lz = m.position.z, a = Math.min(1, dt * 11); m.position.x += (d.x - lx) * a; m.position.z += (d.z - lz) * a; m.position.y += (d.y + 0.2 + Math.sin(o.scan * 2.6) * 0.06 - m.position.y) * a; m.rotation.order = "YXZ"; m.rotation.y += Math.atan2(Math.sin(d.ry - m.rotation.y), Math.cos(d.ry - m.rotation.y)) * Math.min(1, dt * 9);
    const v = Math.hypot(m.position.x - lx, m.position.z - lz) / Math.max(dt, 1e-3); o.vel += (Math.min(1, v / 7) - o.vel) * Math.min(1, dt * 6); m.rotation.x = o.vel * 0.34; m.rotation.z = Math.sin(o.scan * 40) * o.flash * 0.25; m.scale.setScalar(1.15 * e);
    // les hélices tournent chacune sur son axe : les quatre disques sont assez symétriques pour tourner en quart de tour rapide
    m.userData.rotors.rotation.y = (Math.floor(o.scan * 60) % 4) * Math.PI / 2 + 0.12 * Math.sin(o.scan * 90); o.squeak -= dt; if (o.squeak <= 0) { o.squeak = 0.58; G.sweetPlay?.("s1_drone", m.position); } return;
  }
  if (o.kind === "decoy") { const b = m.userData.body, w = 0.05 + o.flash * 0.22; b.scale.set(e * (2 - over), e * over, e * (2 - over)); b.rotation.z = Math.sin(o.scan * 3.1) * w; b.rotation.x = Math.cos(o.scan * 2.3) * w * 0.7; b.position.y = Math.abs(Math.sin(o.scan * 3.1)) * 0.05; o.squeak -= dt; if (o.squeak <= 0) { o.squeak = 2.6 + Math.random() * 2; G.sweetPlay?.("s1_squeak", m.position); } return; }
  // meringue : gonfle, puis s'affaisse en s'abîmant
  const hp = d.mhp ? d.hp / d.mhp : 1; o.squish = Math.max(0, (o.squish || 0) - dt * 3); m.scale.set(e * (1 + o.squish * 0.02 * Math.sin(o.scan * 20)), e * over * (0.8 + 0.2 * hp) * (1 - o.squish * 0.05), e * (1 + (1 - hp) * 0.12)); m.rotation.z = Math.sin(o.scan * 60) * o.flash * 0.012;
}
/** Tir encaissé ou objet détruit. */
export function hitSweetDeploy(view, o) { o.flash = 1; const at = tmp.copy(o.mesh.position); at.y += o.kind === "drone" ? 0 : 0.9; view.g.fx.sugar(at, o.kind === "meringue" ? 0xffffff : 0xff9ccd, 5); if (performance.now() > (o.hitAt || 0)) { o.hitAt = performance.now() + 90; view.g.sweetPlay?.(o.kind === "decoy" ? "s1_squeak" : "s1_crunch", at, { vol: 0.5 }); } }
export function breakSweetDeploy(view, m) { const at = new THREE.Vector3(m.x, m.y + (m.kind === "drone" ? 0 : 0.9), m.z), G = view.g; if (m.kind === "meringue") { G.sweetPlay?.("s1_crack", at); G.fx.debris(at, new THREE.Vector3(2.4, 1.5, 0.5), sweetMat("white"), at.clone().setY(m.y), 4, 14, m.y); G.fx.dust(at, 10, 0xffffff, 1.1); G.sweetBurst?.(at, 24, 4, 1); } else if (m.kind === "drone") { G.sweetPlay?.("s1_bonbon", at); G.sweetBurst?.(at, 22, 5, 0.8); } }
export { sweetDeploy };
/** Bonbon acidulé : durée de rechargement multipliée. */
export const zestReload = g => (g.sweetT?.zest > performance.now() ? g.zestV : 1);
