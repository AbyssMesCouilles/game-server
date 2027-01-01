// Retours de combat : direction des dégâts subis, indicateurs de sons (accessibilité), invite de parade (réflexe),
// largages (annonce, marqueur, caisse qui tombe en parachute), coup de pied.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import S from "../../shared/stats.js";
import { audio } from "./audio.js";
import { settings, keyLabel } from "./settings.js";
import { page, style, texte } from "./ecrits.js";

const $ = id => document.getElementById(id);
const v3 = new THREE.Vector3();

export class CombatFx {
  constructor(game) {
    this.g = game; this.hud = $("hud") || document.body;
    this.arcs = []; this.snds = []; this.cue = null; this.drop = null; this.crates = [];
    this.root = this.el("div", "cfx-root"); this.hud.appendChild(this.root);
    this.ring = this.el("div", "parry-ring hidden"); this.ring.innerHTML = `<i class="pr-target"></i><i class="pr-close"></i><b></b>`; this.root.appendChild(this.ring);
    this.threat = this.el("div", "parry-threat hidden"); this.root.appendChild(this.threat);
    this.mark = this.el("div", "drop-mark hidden"); this.mark.innerHTML = `<i>📦</i><b></b><span></span>`; this.root.appendChild(this.mark); this.markB = this.mark.querySelector("b"); this.markD = this.mark.querySelector("span");
  }
  el(tag, cls) { const e = document.createElement(tag); e.className = cls; return e; }
  /** Angle (écran) d'un point du monde par rapport à la direction regardée : 0 = devant, π/2 = à droite. */
  angleTo(pos) { const g = this.g, dx = pos.x - g.pos.x, dz = pos.z - g.pos.z; return Math.atan2(Math.sin(g.yaw - Math.atan2(dx, dz)), Math.cos(g.yaw - Math.atan2(dx, dz))); }
  /** D'où vient le tir qui vient de me toucher : arc rouge au bord du viseur. */
  hurt(m) {
    const src = this.sourcePos(m.attacker); if (!src) return;
    const a = this.angleTo(src), k = Math.min(1, 0.45 + (m.amount || 10) / 40);
    let A = this.arcs.find(x => x.t > 0.75); // réutilise un arc presque éteint
    if (!A) { if (this.arcs.length >= 5) A = this.arcs.shift(); else A = { e: this.el("div", "dmg-dir") }; this.root.appendChild(A.e); this.arcs.push(A); }
    A.a = a; A.t = 0; A.k = k; A.src = src.clone(); style(A.e, "opacity", k.toFixed(2)); style(A.e, "transform", `rotate(${a.toFixed(3)}rad)`);
  }
  sourcePos(attacker) {
    if (!attacker || attacker === this.g.sid) return null;
    const r = this.g.remotes.get(attacker); if (r) return r.char.root.position;
    if (typeof attacker === "string" && attacker.startsWith("z:")) { const z = this.g.horde?.zs.get(attacker.slice(2)); if (z) return z.m.root.position; }
    if (typeof attacker === "string" && attacker.startsWith("npc:")) { const n = this.g.npcs?.get(attacker.slice(4)); if (n) return n.char.root.position; }
    return null;
  }
  /** Indicateur de son (réglage « Indicateurs de son ») : tirs et pas proches, autour du viseur. */
  sound(pos, kind) {
    if (!settings.soundViz || !pos) return;
    const d = Math.hypot(pos.x - this.g.pos.x, pos.z - this.g.pos.z); if (d < 1.5 || d > (kind === "step" ? 14 : 45)) return;
    const a = this.angleTo(pos); let S0 = this.snds.find(x => x.kind === kind && Math.abs(x.a - a) < 0.35 && x.t < 0.5);
    if (!S0) { if (this.snds.length >= 8) S0 = this.snds.shift(); else S0 = { e: this.el("div", "snd-dir") }; this.root.appendChild(S0.e); this.snds.push(S0); S0.e.dataset.k = kind; S0.e.textContent = kind === "step" ? "👣" : kind === "boom" ? "💥" : "🔫"; }
    S0.kind = kind; S0.a = a; S0.t = 0; S0.src = pos.clone(); S0.near = 1 - d / 45;
  }
  /** Invite réflexe : un zombie va frapper dans ms. Appuie sur Parer quand le cercle touche la cible. */
  parryCue(m) {
    const now = performance.now(); if (this.cue && this.cue.hit > now && this.cue.hit < now + m.ms) return; // garde le coup le plus proche
    this.cue = { id: m.id, start: now, hit: now + m.ms, done: false };
    this.ring.classList.remove("hidden", "ok", "fail", "win"); this.ring.querySelector("b").innerHTML = `<kbd>${keyLabel(settings.binds.parry || "KeyF")}</kbd> PARER`;
  }
  /** Le joueur appuie sur Parer : envoyé au serveur (fenêtre de 360 ms). Renvoie vrai si une invite était en cours. */
  tryParry() {
    const now = performance.now(), c = this.cue, threat = !this.threat.classList.contains("hidden");
    if (!(c && !c.done && now < c.hit + 120) && !threat) return false;
    if (c) { c.done = true; this.ring.classList.add(now > c.hit - 380 ? "ok" : "fail"); }
    this.g.room.send("parry"); this.g.me.parryPose?.(); audio.play("swing", { w: "baton", vol: 0.7 });
    return true;
  }
  parried(m) {
    const me = m.sid === this.g.sid, r = me ? null : this.g.remotes.get(m.sid), pos = me ? this.g.pos : r?.char.root.position; if (!pos) return;
    const at = v3.set(pos.x + Math.sin(me ? this.g.yaw : r.char.root.rotation.y) * 0.8, pos.y + 1.3, pos.z + Math.cos(me ? this.g.yaw : r.char.root.rotation.y) * 0.8).clone();
    this.g.fx.sparks(at, 22, 0xfff0a0, 6); audio.play("clang", me ? {} : this.g.spatial(at));
    if (me) { this.ring.classList.add("win"); this.g.addTrauma(0.2); const el = this.el("div", "parry-win"); el.textContent = "PARADE !"; this.root.appendChild(el); setTimeout(() => el.remove(), 900); this.cue = null; setTimeout(() => this.ring.classList.add("hidden"), 380); }
    if (m.by === this.g.sid) this.g.notice?.("🛡️ Ton coup a été paré !", "#ffd84a");
  }
  /** Largage : annonce, marqueur au sol (colonne de fumée), caisse qui tombe en parachute. */
  airdrop(m) {
    const g = this.g, at = new THREE.Vector3(m.x, 0, m.z);
    if (m.phase === "soon") {
      this.drop = { x: m.x, z: m.z, land: performance.now() + m.ms };
      if (m.by) { g.banner?.("🚁 PRIME À L'HÉLICO", `Caisse dorée dans ${Math.round(m.ms / 1000)} s : une belle arme et des soins. ${m.by === g.room.state.players.get(g.sid)?.name ? "Tu l'as méritée, va la chercher !" : "Prends-la avant tout le monde !"}`, 4200); audio.announce("Prime à l'hélicoptère !"); }
      else g.banner?.("📦 LARGAGE EN APPROCHE", `Une caisse d'armes rares tombe dans ${Math.round(m.ms / 1000)} s — suis le marqueur`, 3600);
      audio.play("notify"); g.soundAt("jetpack", at.clone().setY(45), { vol: 0.5, ref: 90, len: 3 }); // l'avion, au-dessus du point de chute
      if (this.beam) releaseDrop(this.beam);
      this.beam = makeBeam(!!m.by); this.beam.position.copy(at); g.scene.add(this.beam);
    } else if (m.phase === "fall") {
      const c = makeCrate(!!m.by); c.position.set(m.x, 55, m.z); g.scene.add(c); this.crates.push({ o: c, t: 0, fall: m.ms / 1000, x: m.x, z: m.z, landed: false });
      g.soundAt("whoosh", c.position, { ref: 50, len: 3 });
    } else if (m.phase === "land") {
      this.drop = null; if (this.beam) { releaseDrop(this.beam); this.beam = null; }
      g.fx.dust(at.clone().setY(0.2), 16, 0x9c8f7a, 2); g.soundAt("bigImpact", at, { ref: 40, len: 3 }); g.addTrauma(Math.max(0, 0.4 - at.distanceTo(g.pos) / 60));
      g.notice?.(m.by ? "🚁 La caisse dorée est au sol : premier arrivé, premier servi !" : "📦 Le largage a touché le sol !", "#ffd27a");
    }
  }
  update(dt) {
    const g = this.g, now = performance.now();
    for (const A of this.arcs) { // l'arc suit la source (on se retourne : il tourne avec)
      if (A.t > 1.3) continue; A.t += dt; if (!page.ouverte && A.t <= 1.3) continue; // la dernière écriture, qui l'efface, n'attend pas
      const a = A.src ? this.angleTo(A.src) : A.a;
      style(A.e, "transform", `rotate(${a.toFixed(3)}rad)`); style(A.e, "opacity", (A.k * Math.max(0, 1 - A.t / 1.3)).toFixed(2));
    }
    for (const s of this.snds) {
      if (s.t > 0.9) continue; const neuf = s.t === 0; s.t += dt; if (!page.ouverte && !neuf && s.t <= 0.9) continue;
      const a = s.src ? this.angleTo(s.src) : s.a; style(s.e, "transform", `rotate(${a.toFixed(3)}rad) translateY(-118px) rotate(${(-a).toFixed(3)}rad)`); style(s.e, "opacity", (Math.max(0, 1 - s.t / 0.9) * (0.5 + 0.5 * s.near)).toFixed(2));
    }
    // invite de parade
    const c = this.cue;
    if (c) {
      const left = c.hit - now, k = Math.max(0, Math.min(1, left / Math.max(1, c.hit - c.start)));
      if (page.ouverte || !c.vu) { c.vu = true; style(this.ring, "--k", k.toFixed(3)); }
      this.ring.classList.toggle("now", left < 380 && left > -60);
      if (left < -250) { this.cue = null; this.ring.classList.add("hidden"); }
      else if (!this.g.horde?.zs.has(c.id)) { this.cue = null; this.ring.classList.add("hidden"); }
    }
    // menace au corps à corps (joueurs) : un ennemi armé d'une arme de mêlée tout près, tourné vers toi
    let th = false;
    if (!g.horde && !g.dead) for (const r of g.remotes.values()) {
      const p = r.state; if (!p || p.dead || p.loading || r.isSpec || (p.team >= 0 && p.team === g.room.state.players.get(g.sid)?.team && g.room.state.mode !== "playground")) continue;
      const D = S.def(p.weapon); if (!D || D.arch !== "melee") continue;
      const dx = g.pos.x - p.x, dz = g.pos.z - p.z, d = Math.hypot(dx, dz); if (d > 2.7) continue;
      if ((dx * Math.sin(p.ry) + dz * Math.cos(p.ry)) / (d || 1) > 0.6) { th = true; break; }
    }
    if (th !== !this.threat.classList.contains("hidden")) { this.threat.classList.toggle("hidden", !th); if (th) this.threat.innerHTML = `<kbd>${keyLabel(settings.binds.parry || "KeyF")}</kbd> Parer`; }
    // largage : marqueur au bord de l'écran / au-dessus de la zone, compte à rebours
    if (this.drop) {
      const cachee = this.mark.classList.contains("hidden");
      if (page.ouverte || cachee) {
        const D0 = this.drop, secs = Math.max(0, Math.ceil((D0.land - now) / 1000)), p = v3.set(D0.x, 3, D0.z).project(g.camera), dist = Math.round(Math.hypot(D0.x - g.pos.x, D0.z - g.pos.z));
        texte(this.markB, `${secs} s`); texte(this.markD, `${dist} m`);
        let x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight; const behind = p.z > 1;
        if (behind) { x = innerWidth - x; y = innerHeight - 60; }
        x = Math.max(60, Math.min(innerWidth - 60, x)); y = Math.max(70, Math.min(innerHeight - 70, y));
        style(this.mark, "transform", `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%)`);
        if (cachee) this.mark.classList.remove("hidden");
      }
      if (this.beam) this.beam.children[0].material.opacity = 0.22 + 0.1 * Math.sin(now / 160);
    } else if (!this.mark.classList.contains("hidden")) this.mark.classList.add("hidden");
    // caisses : chute en parachute, puis au sol quelques secondes
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const C = this.crates[i]; C.t += dt; const o = C.o;
      if (!C.landed) { const k = Math.min(1, C.t / C.fall); o.position.y = 55 * (1 - k) + 0.45; o.rotation.y += dt * 0.4; o.userData.chute.rotation.z = Math.sin(C.t * 1.7) * 0.08; if (k >= 1) { C.landed = true; C.t = 0; o.userData.chute.visible = false; } }
      else if (C.t > 30) { releaseDrop(o); this.crates.splice(i, 1); }
    }
  }
  dispose() {
    this.root.remove(); if (this.beam) { releaseDrop(this.beam); this.beam = null; }
    for (const C of this.crates) releaseDrop(C.o);
    this.crates.length = 0;
  }
}

function releaseDrop(o) {
  o.removeFromParent();
  o.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); });
}

/** Colonne de fumée rouge qui marque la zone du largage. */
function makeBeam(gold) {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: gold ? 0xffc83a : 0xff3a2a, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.y = 30; g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: gold ? 0xffd45a : 0xff5a3a, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  ring.position.y = 0.04; g.add(ring);
  return g;
}
/** Caisse militaire avec son parachute. */
function makeCrate(gold) {
  const g = new THREE.Group(), olive = new THREE.MeshStandardMaterial(gold ? { color: 0xe0a52a, roughness: 0.35, metalness: 0.6 } : { color: 0x46522e, roughness: 0.8 }), metal = new THREE.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.75, roughness: 0.35 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.2), olive); box.castShadow = true; g.add(box);
  const bands = [-.3, .3].map(y => new THREE.BoxGeometry(1.24, .08, 1.24).translate(0, y, 0));
  g.add(new THREE.Mesh(mergeGeometries(bands), metal));
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); light.position.set(0.45, 0.5, 0.45); g.add(light);
  const chute = new THREE.Group(); chute.position.y = 3.4; g.add(chute);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: gold ? 0xffcf4a : 0xe8e2d0, roughness: 0.9, side: THREE.DoubleSide }));
  canopy.scale.y = 0.55; chute.add(canopy);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x5a5448 }), up = new THREE.Vector3(0, 1, 0);
  const ropes = [], q = new THREE.Quaternion();
  for (let i = 0; i < 8; i++) { // suspentes : du bord de la voile au dessus de la caisse
    const a = i / 8 * Math.PI * 2, top = new THREE.Vector3(Math.cos(a) * 2.2, 0.3, Math.sin(a) * 2.2), bot = new THREE.Vector3(Math.cos(a) * 0.5, -2.95, Math.sin(a) * 0.5), dir = bot.clone().sub(top), len = dir.length();
    const pos = top.addScaledVector(dir, .5);
    ropes.push(new THREE.CylinderGeometry(.012, .012, len, 3)
      .applyQuaternion(q.setFromUnitVectors(up, dir.normalize())).translate(pos.x, pos.y, pos.z));
  }
  chute.add(new THREE.Mesh(mergeGeometries(ropes), lineMat));
  g.userData.chute = chute;
  return g;
}
