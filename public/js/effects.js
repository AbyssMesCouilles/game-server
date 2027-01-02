// Effets visuels : explosions, fumée, étincelles, débris, poussière, traces au sol, conteneurs qui tremblent.
import * as THREE from "three";
import { SpriteBatch, ParticleBuffer, uploadSpan } from "./spriteBatch.js";
import { sugarKill, sugarJet, solChute } from "./sugarAtelierEffets.js";
import { anneau, lieu, nappe, zone } from "./auSol.js";
import "./vague3/particules.js";
const BLOOD = new THREE.Color(0x8a0d0d), _c = new THREE.Color(), _d = new THREE.Vector3();
/** Traînées de jetpack (cosmétiques) : teinte de la flamme, durée, étincelles, fumée colorée. */
const JET_TRAILS = {
  rose: { hue: 0.92, light: 0.7, smoke: 0xff9ad0, life: 0.3 }, glace: { hue: 0.55, sat: 0.8, light: 0.75, sparks: 0xe8f6ff, tex: "glow" },
  toxique: { hue: 0.3, light: 0.55, smoke: 0x7ad04a }, neon: { hue: 0.5, light: 0.6, sparks: 0x5af0ff, tex: "glow", life: 0.3 },
  etincelles: { hue: 0.12, light: 0.6, sparks: 0xffd24a }, arcenciel: { hue: "rainbow", life: 0.35, tex: "glow" },
};

function radialTexture(inner, outer) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner); grd.addColorStop(1, outer); g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const smokeTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  for (let i = 0; i < 18; i++) {
    const x = 34 + Math.random() * 60, y = 34 + Math.random() * 60, r = 18 + Math.random() * 28;
    const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, "rgba(255,255,255,0.35)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

function starTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 40); grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.25, "rgba(255,240,200,0.6)"); grd.addColorStop(1, "rgba(255,220,150,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  g.fillStyle = "rgba(255,250,230,0.9)"; g.fillRect(4, 62, 120, 4); g.fillRect(62, 4, 4, 120);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function fadeFlash(it, k) { it.obj.material.opacity = (1 - k) * 1.8; }

// Un lot de débris opaques par impact. Les objets transparents gardent leur
// propre tri en profondeur. Même trajectoire, rotation et disparition pour
// chaque fragment et une sphère englobante actualisée pour les ombres.
const shardMatrix = new THREE.Matrix4(), shardRotation = new THREE.Quaternion();
const shardScale = new THREE.Vector3();
function stepShards(it, k, dt) {
  const mesh = it.obj, sphere = mesh.boundingSphere;
  let n = 0, radiusSq = 0;
  for (let j = 0; j < it.shards.length; j++) {
    const q = it.shards[j], age = it.t / q.life;
    if (age >= 1) continue;
    const { pos, v, w, rot, size } = q;
    if (dt) {
      v.y -= 20 * dt; pos.addScaledVector(v, dt);
      if (pos.y < q.floor) {
        pos.y = q.floor; v.y *= -.3; v.x *= .6; v.z *= .6; w.multiplyScalar(.6);
      }
      rot.x += w.x * dt; rot.y += w.y * dt; rot.z += w.z * dt;
    }
    const scale = age > .85 ? shardScale.copy(size).multiplyScalar((1 - age) / .15) : size;
    shardMatrix.compose(pos, shardRotation.setFromEuler(rot), scale);
    mesh.setMatrixAt(n++, shardMatrix);
    radiusSq = Math.max(radiusSq, pos.distanceToSquared(sphere.center));
  }
  sphere.radius = Math.sqrt(radiusSq) + it.margin;
  mesh.count = n;
  uploadSpan(mesh.instanceMatrix, 0, n);
}

const SUGAR = [0xff9ad6, 0x7fe9ee, 0xbdf5d0, 0xffe09a];

export class Effects {
  constructor(scene, flashLight) {
    this.scene = scene; this.items = []; this.light = flashLight; this.lightT = 0; this.lightPeak = 0;
    this.tex = { glow: radialTexture("rgba(255,220,150,1)", "rgba(255,120,20,0)"), smoke: smokeTex(), dot: radialTexture("rgba(255,255,255,1)", "rgba(255,255,255,0)"),
      scorch: radialTexture("rgba(10,8,6,0.85)", "rgba(10,8,6,0)"), fire: radialTexture("rgba(255,236,170,1)", "rgba(255,90,10,0)"),
      star: starTexture() };
    this.lite = false; // mode performance : moins de particules (rien d'utile au jeu n'est retiré)
    this.tiny = false; // Ultra performance : presque aucune particule décorative
    this.off = false; // particules désactivées : il ne reste que ce qui sert à jouer (tirs, fumigènes, feu, soin, éclair d'explosion)
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.spritePools = new Map();
    this.realSprites = new Set();
    // Toutes les traînées de la scène partagent un seul tampon et un seul dessin.
    this.trails = []; this.trailCount = 0;
    const lines = new THREE.BufferGeometry();
    for (const name of ["position", "color"]) lines.setAttribute(name, new THREE.BufferAttribute(new Float32Array(128 * 6), 3).setUsage(THREE.DynamicDrawUsage));
    lines.setDrawRange(0, 0);
    this.streaks = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.streaks.frustumCulled = false; this.streaks.visible = false;
    scene.add(this.streaks);
    // Fumées, flammes, lueurs, gouttes : groupées par texture et par mélange → un appel de dessin par lot
    // (avant : un par sprite, souvent plus de 100 en plein combat). Créés dès maintenant : programme compilé au chargement.
    this.batches = new Map();
    for (const [t, b] of [["smoke", THREE.NormalBlending], ["fire", THREE.AdditiveBlending], ["glow", THREE.AdditiveBlending], ["dot", THREE.NormalBlending]]) this.batchFor(this.tex[t], b);
    this.drops = new ParticleBuffer(scene, { size: 0.07, cap: 2048 }); // sang, ichor
    this.sparkBuf = new ParticleBuffer(scene, { size: 0.12, map: this.tex.dot, blending: THREE.AdditiveBlending, cap: 2048 });
  }
  batchFor(tex, blending) {
    const key = tex.uuid + "/" + blending; let b = this.batches.get(key);
    if (!b) this.batches.set(key, b = new SpriteBatch(this.scene, tex, { blending }));
    return b;
  }
  /** Sprite d'effet (groupé avec les autres de même texture) : s'utilise comme un THREE.Sprite. */
  sprite(tex, color, blending = THREE.NormalBlending, opacity = 1) { return this.batchFor(tex, blending).add(color, opacity); }
  /** Vrai THREE.Sprite (ordre de rendu ou test de profondeur à part : lueur de lunette). */
  realSprite(tex, color, blending = THREE.NormalBlending, opacity = 1) {
    // Réutiliser le matériau et le programme GPU des fumées, flammes et lueurs.
    const key = tex.id + "/" + blending;
    let pool = this.spritePools.get(key);
    if (!pool) this.spritePools.set(key, pool = []);
    let s = pool.pop();
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending, opacity }));
      s.userData.pooledFx = key;
      this.realSprites.add(s);
    } else {
      s.visible = true; s.renderOrder = 0; s.scale.setScalar(1);
      s.material.rotation = 0; s.material.opacity = opacity; s.material.color.set(color);
    }
    this.scene.add(s); return s;
  }
  add(item) { this.items.push(item); }
  /** Niveau des effets, changeable en pleine partie. */
  setLevel({ lite, tiny, off }) { this.lite = lite; this.tiny = tiny; this.off = this.drops.off = this.sparkBuf.off = off; }
  get bare() { return this.tiny || this.off; }

  /** Fumigène : gros nuage opaque qui dure t secondes (peu de sprites, très larges : léger). */
  smoke(pos, t = 14) {
    const n = this.lite ? 9 : 16, center = pos.clone().setY(pos.y + 0.4);
    (this.smokes ||= []).push({ c: center.clone().setY(pos.y + 1.6), r: 5.2, until: performance.now() + t * 1000 });
    for (let i = 0; i < n; i++) {
      const s = this.sprite(this.tex.smoke, new THREE.Color().setScalar(0.78 + Math.random() * 0.12), THREE.NormalBlending, 0);
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * 3.6, target = new THREE.Vector3(Math.cos(a) * rr, 0.6 + Math.random() * 2.6, Math.sin(a) * rr);
      const rot = Math.random() * 6, spin = (Math.random() - 0.5) * 0.3, size = 4.5 + Math.random() * 2.5;
      s.position.copy(center);
      this.add({ t: -i * 0.05, life: t, obj: s, upd: (it, k, dt) => {
        const grow = Math.min(1, it.t / 1.6);
        s.position.set(center.x + target.x * grow, center.y + target.y * grow, center.z + target.z * grow);
        s.scale.setScalar(size * (0.35 + grow * 0.65)); s.material.rotation = rot + it.t * spin;
        s.material.opacity = Math.min(0.95, it.t * 2) * (k > 0.85 ? (1 - k) / 0.15 : 1);
      } });
    }
    this.dust(pos, 4, 0xdddddd, 1);
  }
  /** Le joueur est-il caché par un fumigène, vu depuis "from" ? */
  hiddenBySmoke(from, to) {
    if (!this.smokes?.length) return false;
    const now = performance.now(); this.smokes = this.smokes.filter(z => z.until > now);
    for (const z of this.smokes) {
      const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, L2 = dx * dx + dy * dy + dz * dz || 1;
      const k = Math.max(0, Math.min(1, ((z.c.x - from.x) * dx + (z.c.y - from.y) * dy + (z.c.z - from.z) * dz) / L2));
      if (Math.hypot(from.x + dx * k - z.c.x, from.y + dy * k - z.c.y, from.z + dz * k - z.c.z) < z.r) return true;
    }
    return false;
  }
  /** Flaque de feu (Molotov) : quelques flammes qui dansent pendant t secondes. */
  firePatch(pos, r = 3.5, t = 5) {
    const n = this.lite ? 7 : 14;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r * 0.85, x = pos.x + Math.cos(a) * d, z = pos.z + Math.sin(a) * d;
      const s = this.sprite(this.tex.fire, new THREE.Color().setHSL(0.06 + Math.random() * 0.05, 1, 0.55), THREE.AdditiveBlending);
      const ph = Math.random() * 6, sz = 0.9 + Math.random() * 0.8;
      this.add({ t: -Math.random() * 0.2, life: t, obj: s, upd: (it, k) => { const f = 0.75 + 0.25 * Math.sin(it.t * 9 + ph); s.position.set(x, pos.y + 0.4 * sz * f, z); s.scale.set(sz * 0.9, sz * 1.5 * f, 1); s.material.opacity = Math.min(1, it.t * 4) * (k > 0.85 ? (1 - k) / 0.15 : 1); } });
    }
    this.flash(pos.clone().setY(pos.y + 1), 0xff8030, 60, 0.4); this.dust(pos, 4, 0x3a3530, 1);
  }
  /** Filet de liquide du goulot jusqu'à la bouche (gouttes qui suivent une petite parabole ; la gnôle déborde partout). */
  pourStream(P) {
    const flow = Math.min(1, P.k ?? 1);
    if (flow <= 0 || P.from.y < P.to.y) return;
    const n = this.lite ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const s = this.sprite(this.tex.dot, P.color, THREE.NormalBlending, 0.9), from = P.from.clone(), to = P.to.clone();
      if (P.sloppy && Math.random() < 0.45) to.add(new THREE.Vector3((Math.random() - 0.5) * 0.25, -0.05 - Math.random() * 0.1, (Math.random() - 0.5) * 0.25));
      const sz = (0.022 + Math.random() * 0.014) * Math.sqrt(flow), spill = P.sloppy && Math.random() < 0.3;
      const v = spill ? new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.2, (Math.random() - 0.5) * 1.2) : null;
      // Temps de chute avec une vitesse initiale vers le bas, même pour une petite gorgée.
      const drop = Math.max(0, from.y - to.y), speed = 0.25 + 0.5 * flow;
      const flight = Math.max(0.04, 2 * drop / (speed + Math.sqrt(speed * speed + 19.62 * drop)));
      const gravity = Math.min(4.905, drop / (flight * flight));
      s.position.copy(from);
      s.scale.setScalar(sz);
      this.add({ t: 0, life: flight + (spill ? 0.64 : 0), obj: s, upd: it => {
        const t = it.t - flight;
        if (spill && t > 0) {
          // Repartir du point d'impact même si une image a sauté.
          s.position.copy(to).addScaledVector(v, t);
          s.position.y -= 4.905 * t * t;
          s.material.opacity = 0.9 * Math.max(0, 1 - t / 0.64);
        } else {
          const elapsed = Math.min(it.t, flight);
          s.position.lerpVectors(from, to, elapsed / flight);
          s.position.y += gravity * elapsed * (flight - elapsed);
        }
      } });
    }
  }
  /** Liquide renversé (alcool) : gouttes qui tombent. */
  spill(pos, color = 0xc8862a) {
    if (this.bare) return;
    const s = this.sprite(this.tex.dot, color, THREE.NormalBlending, 0.9);
    const v = new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.6);
    s.position.copy(pos); const sz = 0.05 + Math.random() * 0.05;
    this.add({ t: 0, life: 0.7, obj: s, upd: (it, k, dt) => { v.y -= 9.8 * dt; s.position.addScaledVector(v, dt); s.scale.setScalar(sz); s.material.opacity = 0.9 * (1 - k); } });
  }
  /** Flamme du jetpack (dans le dos) ; trail = traînée cosmétique (voir shared/cosmetics.js). */
  jetFlame(pos, trail = "none", envoi, moi) {
    if (sugarJet(this, trail, pos, envoi, moi)) return; // traînées Ciel de sucre
    const T = JET_TRAILS[trail], now = performance.now() / 1000;
    for (let i = 0; i < (this.bare ? 1 : 2); i++) {
      const col = !T ? _c.setHSL(0.07 + Math.random() * 0.05, 1, 0.6) : T.hue === "rainbow" ? _c.setHSL((now * 1.6 + i * 0.12 + Math.random() * 0.1) % 1, 1, 0.6) : _c.setHSL(T.hue + (Math.random() - 0.5) * 0.03, T.sat ?? 1, T.light ?? 0.6);
      const s = this.sprite(T?.tex === "glow" ? this.tex.glow : this.tex.fire, col.clone(), THREE.AdditiveBlending);
      const v = new THREE.Vector3((Math.random() - 0.5) * 0.8, -5 - Math.random() * 3, (Math.random() - 0.5) * 0.8), life = T?.life || 0.25;
      s.position.copy(pos);
      const glow = T?.tex === "glow", s0 = glow ? 0.32 : 0.5, s1 = glow ? 0.42 : 0.6, op = glow ? 0.6 : 1;
      this.add({ t: 0, life, obj: s, upd: (it, k, dt) => { s.position.addScaledVector(v, dt); s.scale.setScalar(s0 + k * s1); s.material.opacity = op * (1 - k); } });
    }
    if (T?.sparks && !this.lite) { _c.set(T.sparks); for (let i = 0; i < 2; i++) this.sparkBuf.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 2, -2 - Math.random() * 2, (Math.random() - 0.5) * 2, _c, 1, 0.6, 6, 0, 2); }
    if (this.bare) return;
    if (T?.smoke && Math.random() < 0.6) { // panache de fumée colorée (lot de fumées commun)
      const s = this.sprite(this.tex.smoke, new THREE.Color(T.smoke), THREE.NormalBlending, 0), ph = Math.random() * 6, p0 = pos.clone();
      this.add({ t: 0, life: 1.1, obj: s, upd: (it, k) => { s.position.set(p0.x + Math.sin(ph + k * 3) * 0.2, p0.y - 0.4 - k * 0.6, p0.z); s.scale.setScalar(0.5 + k * 1.2); s.material.opacity = 0.5 * (1 - k); } });
    } else if (!T && Math.random() < 0.4) this.dust(pos.clone().setY(pos.y - 0.6), 1, 0x9a9a9a, 0.7);
  }
  /** Effet d'élimination (cosmétique du tueur) là où l'adversaire tombe. */
  killEffect(kind, pos) {
    if (this.bare) return;
    const P = pos.clone(), n = m => this.lite ? Math.ceil(m / 2) : m;
    if (sugarKill(this, kind, P)) return; // effets Ciel de sucre
    if (kind === "confettis" || kind === "petales" || kind === "neige") {
      const cols = kind === "confettis" ? [0xff4a5a, 0xffd23a, 0x4ad0ff, 0x6aff7a, 0xc86aff, 0xff8a2a] : kind === "petales" ? [0xffb8d8, 0xff7aa8, 0xffe0ee, 0xe85a8a] : [0xffffff, 0xe8f4ff, 0xcfe6ff];
      for (let i = 0; i < n(kind === "neige" ? 46 : 40); i++) {
        const s = this.sprite(this.tex.dot, cols[i % cols.length], THREE.NormalBlending, 1);
        const v = new THREE.Vector3((Math.random() - 0.5) * 5, 3 + Math.random() * 4.5, (Math.random() - 0.5) * 5), ph = Math.random() * 6, spin = (Math.random() - 0.5) * 12;
        const w = kind === "confettis" ? 0.11 : kind === "petales" ? 0.13 : 0.07, h = kind === "confettis" ? 0.05 : kind === "petales" ? 0.08 : 0.07;
        s.position.copy(P);
        this.add({ t: -Math.random() * 0.08, life: 2.4 + Math.random() * 0.8, obj: s, upd: (it, k, dt) => {
          v.y -= (kind === "neige" ? 3 : 5) * dt; v.multiplyScalar(1 - dt * 2.2); s.position.addScaledVector(v, dt); s.position.x += Math.sin(it.t * 4 + ph) * dt * 0.7;
          s.scale.set(w, h * (kind === "confettis" ? Math.abs(Math.cos(it.t * 9 + ph)) + 0.2 : 1), 1); s.material.rotation = ph + it.t * spin; s.material.opacity = 1 - k * k;
        } });
      }
      if (kind === "confettis") this.flash(P, 0xffe0a0, 40, 0.2);
      return;
    }
    if (kind === "pieces") { // pièces d'or qui rebondissent
      _c.set(0xffc83a); for (let i = 0; i < n(26); i++) { const vx = (Math.random() - 0.5) * 6, vy = 3 + Math.random() * 4, vz = (Math.random() - 0.5) * 6; this.sparkBuf.emit(P.x, P.y, P.z, vx, vy, vz, _c, 1, 1.6, 14, solChute(this, P, vx, vy, vz, 14), 1); }
      for (let i = 0; i < 3; i++) { const s = this.sprite(this.tex.star, 0xfff0b0, THREE.AdditiveBlending, 1); s.position.copy(P).add(new THREE.Vector3((Math.random() - 0.5), 0.3 + Math.random() * 0.6, (Math.random() - 0.5)));
        this.add({ t: -i * 0.1, life: 0.6, obj: s, upd: (it, k) => { s.scale.setScalar(0.6 * Math.sin(k * Math.PI)); s.material.opacity = 1; } }); }
      this.flash(P, 0xffd060, 30, 0.25); return;
    }
    if (kind === "fantome") { // lueur blanche qui s'élève en ondulant
      const s = this.sprite(this.tex.glow, 0xdfeaff, THREE.AdditiveBlending, 0), s2 = this.sprite(this.tex.dot, 0xffffff, THREE.AdditiveBlending, 0), ph = Math.random() * 6;
      this.add({ t: 0, life: 2.2, obj: s, upd: (it, k) => { const x = Math.sin(it.t * 3 + ph) * 0.35; s.position.set(P.x + x, P.y + k * 4, P.z); s.scale.set(0.9 * (1 - k * 0.4), 1.4 * (1 - k * 0.3), 1); s.material.opacity = Math.min(1, it.t * 4) * (1 - k); } });
      this.add({ t: 0, life: 2.2, obj: s2, upd: (it, k) => { const x = Math.sin(it.t * 3 + ph) * 0.35; s2.position.set(P.x + x, P.y + 0.15 + k * 4, P.z); s2.scale.setScalar(0.45); s2.material.opacity = 0.8 * Math.min(1, it.t * 4) * (1 - k); } });
      _c.set(0xeaf2ff); for (let i = 0; i < n(14); i++) this.sparkBuf.emit(P.x, P.y, P.z, (Math.random() - 0.5) * 1.5, 1 + Math.random() * 2, (Math.random() - 0.5) * 1.5, _c, 1, 1.2, -1, 0, 2);
      return;
    }
    if (kind === "pixels") { // désintégration : pixels néon qui montent et s'éteignent
      for (let i = 0; i < n(42); i++) { _c.set(i % 3 === 0 ? 0xff3ad0 : i % 3 === 1 ? 0x3af0ff : 0x9a6aff); const a = Math.random() * Math.PI * 2, r = Math.random() * 0.45;
        this.sparkBuf.emit(P.x + Math.cos(a) * r, P.y - 0.6 + Math.random() * 1.6, P.z + Math.sin(a) * r, (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 0.6, _c, 1, 1.1 + Math.random() * 0.6, -0.5, 0, 2); }
      this.flash(P, 0x9a6aff, 40, 0.3); return;
    }
    if (kind === "flammes") { // brasier bleu qui jaillit
      for (let i = 0; i < n(16); i++) { const a = Math.random() * Math.PI * 2, d = Math.random() * 0.7, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d, sz = 0.6 + Math.random() * 0.7, ph = Math.random() * 6;
        const s = this.sprite(this.tex.fire, new THREE.Color().setHSL(0.58 + Math.random() * 0.06, 1, 0.6), THREE.AdditiveBlending);
        this.add({ t: -Math.random() * 0.2, life: 1.2, obj: s, upd: (it, k) => { const f = 0.8 + 0.2 * Math.sin(it.t * 12 + ph); s.position.set(x, P.y - 0.9 + k * 1.8 * sz, z); s.scale.set(sz * 0.8, sz * 1.6 * f, 1); s.material.opacity = Math.min(1, it.t * 6) * (1 - k); } }); }
      this.flash(P, 0x4a8aff, 70, 0.5); _c.set(0x8ac8ff); for (let i = 0; i < n(18); i++) this.sparkBuf.emit(P.x, P.y - 0.5, P.z, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, _c, 1, 0.9, 4, 0, 2);
      return;
    }
    if (kind === "foudre") { // éclair du ciel jusqu'à l'adversaire, flash et étincelles
      const pts = [], top = P.y + 16; let x = P.x + (Math.random() - 0.5) * 3, z = P.z + (Math.random() - 0.5) * 3;
      for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push(new THREE.Vector3(x + (P.x - x) * k + (i && i < 10 ? (Math.random() - 0.5) * 1.4 : 0), top + (P.y - top) * k, z + (P.z - z) * k + (i && i < 10 ? (Math.random() - 0.5) * 1.4 : 0))); }
      const bolt = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], m = new THREE.Mesh(this.boxGeo, mat), len = a.distanceTo(b); m.position.lerpVectors(a, b, 0.5); m.scale.set(0.14, 0.14, len + 0.1); m.lookAt(b); bolt.add(m); }
      this.scene.add(bolt); this.path(pts, 0x8ab8ff);
      this.add({ t: 0, life: 0.32, obj: bolt, done: () => mat.dispose(), upd: (it, k) => { mat.opacity = k < 0.15 ? 1 : (1 - k) * (0.7 + 0.3 * Math.sin(it.t * 60)); } });
      this.flash(P.clone().setY(P.y + 2), 0xcfe4ff, 160, 0.35); this.sparks(P.clone().setY(P.y - 0.5), n(30), 0xcfe4ff, 9); this.dust(P.clone().setY(P.y - 0.9), 4, 0x8a8a8a, 1);
      const g = this.sprite(this.tex.glow, 0xbfdcff, THREE.AdditiveBlending, 1); g.position.copy(P); this.add({ t: 0, life: 0.35, obj: g, upd: (it, k) => { g.scale.setScalar(3.5 * (1 - k * 0.5)); g.material.opacity = 1 - k; } });
    }
  }

  /** Explosion : bidon (défaut), roquette (plus grosse, petit champignon), grenade, poulet (plumes). */
  explosion(pos, kind = "barrel", groundY = 0) {
    if (kind === "shock") { // grenade à impulsion : onde bleue, pas de feu
      this.flash(pos.clone().setY(pos.y + 1), 0x60b0ff, 90, 0.35); this.sparks(pos, this.lite ? 20 : 40, 0x8fd0ff, 12); this.dust(pos, 8, 0xc8dcff, 1.2);
      const ring = new THREE.Mesh(this.shockGeo ||= new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.position.copy(pos).setY(groundY + 0.1); this.scene.add(ring);
      this.add({ t: 0, life: 0.5, obj: ring, upd: (it, k) => { ring.scale.setScalar(1 + k * 6.5); ring.material.opacity = 1 - k; } });
      return;
    }
    if (kind === "dragee") return this.candyBurst(pos);
    if (kind === "montgolfiere") { this.candyBurst(pos); this.sparks(pos, 26, 0xffc85d, 9); this.sparks(pos, 20, 0x55d6d9, 7); this.dust(pos, 7, 0xffd0e6, 1.3); this.flash(pos.clone().setY(pos.y + 0.8), 0xffb0d8, 90, 0.35); return; }
    if (this.bare) { // un éclair bref et deux lueurs (une sans particules) : on voit où ça explose, rien de plus
      const demon = kind === "zrocket" || kind === "gas", c = demon ? 0x7aff3a : 0xff9030, big = kind === "grenade" || kind === "gas" || kind === "chicken" ? 0.8 : 1;
      this.flash(pos.clone().setY(pos.y + 1), c, 70 * big, 0.25);
      for (let i = 0; i < (this.off ? 1 : 2); i++) {
        const s = this.sprite(this.tex.glow, i ? 0xffe0a0 : c, THREE.AdditiveBlending), size = (i ? 1.6 : 3.2) * big; s.position.copy(pos).setY(pos.y + 0.6);
        this.add({ t: 0, life: 0.26, obj: s, upd: (it, k) => { s.scale.setScalar(size * (0.6 + k * 0.5)); s.material.opacity = (1 - k) ** 1.5; } });
      }
      return;
    }
    if (kind === "chicken") { this.feathers(pos, 30); this.sparks(pos, 20, 0xffc070, 7); this.flash(pos.clone().setY(pos.y + 1), 0xffa040, 60, 0.3); this.dust(pos, 6, 0x8f8a80, 0.8); return; }
    if (kind === "rocket" || kind === "zrocket" || kind === "c4") this.mushroom(pos, groundY);
    const demon = kind === "zrocket" || kind === "gas", gas = kind === "gas", big = kind === "rocket" || kind === "c4" ? 1.35 : kind === "zrocket" ? 1.55 : kind === "grenade" || gas ? 0.85 : 1;
    this.flash(pos.clone().add(new THREE.Vector3(0, 1, 0)), demon ? 0x7aff3a : 0xffa040, 160 * big, 0.6);
    if (demon && !gas) for (let i = 0; i < 6; i++) { // âmes vertes qui s'échappent du Zombifier
      const s = this.sprite(this.tex.glow, new THREE.Color().setHSL(0.27 + Math.random() * 0.05, 1, 0.55), THREE.AdditiveBlending); const v = new THREE.Vector3((Math.random() - 0.5) * 3, 3 + Math.random() * 3, (Math.random() - 0.5) * 3); s.position.copy(pos);
      this.add({ t: 0, life: 1.6, obj: s, upd: (it, k, dt) => { s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 0.6); s.scale.setScalar(1.6 * (1 - k * 0.6)); s.material.opacity = 1 - k; } });
    }
    // boule de feu
    for (let i = 0; i < 9; i++) {
      const s = this.sprite(this.tex.glow, new THREE.Color().setHSL(demon ? 0.24 + Math.random() * 0.08 : 0.06 + Math.random() * 0.06, 1, 0.6), THREE.AdditiveBlending);
      const off = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.8, (Math.random() - 0.5) * 2);
      s.position.copy(pos).add(off);
      const size = (3 + Math.random() * 3) * big;
      this.add({ t: 0, life: 0.5 + Math.random() * 0.35, obj: s, upd: (it, k, dt) => { s.scale.setScalar(size * (0.3 + k * 0.9)); s.material.opacity = (1 - k) ** 1.5; s.position.y += 1.8 * dt; } });
    }
    // fumée
    for (let i = 0; i < (this.lite ? 7 : 16); i++) {
      const s = this.sprite(this.tex.smoke, gas ? new THREE.Color(0.2, 0.26, 0.1) : new THREE.Color(0.18, 0.17, 0.16), THREE.NormalBlending, 0);
      const v = new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3);
      s.position.copy(pos).add(new THREE.Vector3(0, 0.8, 0)); const rot = Math.random() * 6;
      s.material.rotation = rot;
      this.add({ t: -Math.random() * 0.25, life: 3 + Math.random() * 2, obj: s, upd: (it, k, dt) => {
        s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 0.8);
        s.scale.setScalar(2 + k * 6); s.material.opacity = Math.min(1, k * 8) * (1 - k) * 0.85; s.material.rotation = rot + k;
      } });
    }
    this.sparks(pos, this.lite ? 30 : 70, gas ? 0xc8ff6a : 0xffb060, 14);
    // onde de choc au sol
    const ring = new THREE.Mesh(this.blastGeo ||= new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, groundY + 0.05, pos.z); this.scene.add(ring);
    this.add({ t: 0, life: 0.45, obj: ring, upd: (it, k) => { ring.scale.setScalar(1 + k * 9); ring.material.opacity = 0.6 * (1 - k); } });
    // trace noire au sol
    const sc = new THREE.Mesh(this.scorchGeo ||= new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: this.tex.scorch, transparent: true, depthWrite: false, opacity: 0.9 }));
    sc.rotation.x = -Math.PI / 2; sc.rotation.z = Math.random() * 6; sc.position.set(pos.x, groundY + 0.02 + Math.random() * 0.01, pos.z); this.scene.add(sc);
    this.add({ t: 0, life: 30, obj: sc, upd: (it, k) => { sc.material.opacity = 0.9 * Math.min(1, (1 - k) * 5); } });
  }

  /** Dragée qui éclate : éclats de sucre pastel et bouffée rose, sans feu ni trace au sol. */
  candyBurst(pos) {
    const n = this.off ? 1 : this.lite ? 2 : 3;
    this.flash(pos.clone().setY(pos.y + 0.8), 0xff9ad6, 45, 0.18);
    for (let i = 0; i < n; i++) {
      const s = this.sprite(this.tex.glow, [0xffa6dc, 0x86eef0, 0xffe2a0][i], THREE.AdditiveBlending), size = 2.9 - i * 0.7; s.position.copy(pos).setY(pos.y + 0.5);
      this.add({ t: 0, life: 0.24 + i * 0.05, obj: s, upd: (it, k) => { s.scale.setScalar(size * (0.45 + k * 0.65)); s.material.opacity = 0.75 * (1 - k) ** 1.5; } });
    }
    for (const c of SUGAR) this.sparks(pos, this.lite ? 4 : 9, c, 6.5);
    this.dust(pos.clone().setY(pos.y + 0.4), this.lite ? 2 : 4, 0xffc4e4, 0.6);
  }
  /** Quelques grains de sucre (traînée et rebond d'une dragée). */
  sugar(pos, color, n = 1) { if (this.bare) return; _c.set(color); for (let i = 0; i < n; i++) this.sparkBuf.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 1.6, Math.random() * 1.4, (Math.random() - 0.5) * 1.6, _c, 0.8, 0.45, 5, 0.02, 1); }
  /** Bulle qui crève : couronne de gouttelettes, sur la sphère de rayon r. */
  bubblePop(pos, r = 1) {
    const s = this.sprite(this.tex.glow, 0xd8f8ff, THREE.AdditiveBlending), at = pos.clone(); s.position.copy(at);
    this.add({ t: 0, life: 0.16, obj: s, upd: (it, k) => { s.scale.setScalar(r * (1.8 + k)); s.material.opacity = 0.5 * (1 - k); } });
    if (this.off) return;
    const n = this.tiny ? 4 : this.lite ? 10 : 22;
    for (let i = 0; i < n; i++) {
      _d.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); _c.set(i % 3 ? i % 3 === 1 ? 0xffa6dc : 0x8ceef4 : 0xffffff);
      this.sparkBuf.emit(at.x + _d.x * r, at.y + _d.y * r, at.z + _d.z * r, _d.x * 2.2, _d.y * 2.2 + 0.6, _d.z * 2.2, _c, 0.9, 0.5, 7, 0.02, 1);
    }
  }

  sparks(pos, n, color, speed = 3) {
    if (this.off) return; if (this.tiny) n = Math.min(3, n);
    // particules du tampon commun (avant : un objet, une géométrie et un matériau neufs par gerbe)
    _c.set(color);
    for (let i = 0; i < n; i++) {
      _d.set(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random()));
      this.sparkBuf.emit(pos.x, pos.y + 0.5, pos.z, _d.x, _d.y, _d.z, _c, 1, 1.3, 15, 0.02, 1);
    }
  }

  /** Débris d'un objet détruit (caisse, barrière, bidon). */
  debris(center, size, material, from, power = 10, n = 10, floorY = 0) {
    if (this.bare) return;
    let group;
    if (n > 1 && Number.isInteger(n) && (material?.isMeshStandardMaterial || material?.isMeshBasicMaterial) &&
        !material.transparent && material.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) {
      const mesh = new THREE.InstancedMesh(this.boxGeo, material, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.boundingSphere = new THREE.Sphere(center.clone(), 0);
      group = { t: 0, life: 0, obj: mesh, shards: [], margin: 0, upd: stepShards };
    }
    for (let i = 0; i < n; i++) {
      const s = new THREE.Vector3(size.x * (0.15 + Math.random() * 0.3), size.y * (0.1 + Math.random() * 0.3), size.z * (0.15 + Math.random() * 0.3));
      const pos = new THREE.Vector3((Math.random() - 0.5) * size.x, (Math.random() - 0.5) * size.y, (Math.random() - 0.5) * size.z).add(center);
      const dir = pos.clone().sub(from); dir.y = Math.abs(dir.y) + 0.6; dir.normalize();
      const v = dir.multiplyScalar(power * (0.4 + Math.random() * 0.8));
      const w = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
      const life = 5 + Math.random() * 2;
      if (group) {
        group.shards.push({ pos, size:s, v, w, rot:new THREE.Euler(), floor:floorY + s.y / 2, life });
        group.life = Math.max(group.life, life);
        group.margin = Math.max(group.margin, .5 * s.length());
        continue;
      }
      const m = new THREE.Mesh(this.boxGeo, material);
      m.position.copy(pos); m.scale.copy(s); m.castShadow = true;
      this.scene.add(m);
      this.add({ t: 0, life, obj: m, upd: (it, k, dt) => {
        v.y -= 20 * dt; m.position.addScaledVector(v, dt);
        const floor = floorY + s.y / 2;
        if (m.position.y < floor) { m.position.y = floor; v.y *= -0.3; v.x *= 0.6; v.z *= 0.6; w.multiplyScalar(0.6); }
        m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; m.rotation.z += w.z * dt;
        if (k > 0.85) m.scale.copy(s).multiplyScalar((1 - k) / 0.15);
      } });
    }
    if (group) {
      stepShards(group, 0, 0);
      this.scene.add(group.obj);
      this.add(group);
    }
  }

  /** Nuage de poussière (impact violent). */
  dust(pos, n = 10, color = 0x9c8f7a, size = 1) {
    if (this.bare) return;
    for (let i = 0; i < n; i++) {
      const s = this.sprite(this.tex.smoke, color, THREE.NormalBlending, 0);
      const v = new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 1.5, (Math.random() - 0.5) * 4);
      s.position.copy(pos);
      this.add({ t: 0, life: 1.2 + Math.random(), obj: s, upd: (it, k, dt) => {
        s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 2.5);
        s.scale.setScalar((0.6 + k * 2.4) * size); s.material.opacity = Math.min(1, k * 10) * (1 - k) * 0.7;
      } });
    }
  }

  /** Flash lumineux (une seule lumière réutilisée : aucune recompilation de shader). */
  flash(pos, color, intensity, life) {
    if (!this.light) return;
    if (intensity < this.light.intensity) return;
    this.light.position.copy(pos); this.light.color.setHex(color); this.lightPeak = intensity; this.lightLife = life; this.lightT = 0;
    this.light.intensity = intensity;
  }

  // Un éclair par cartouche, puis un point incandescent par plomb. Les
  // lueurs utilisent le même lot que le canon, y compris sur les armes distantes.
  shot(from, to, { silent, pellet, follow, color, noTrail, width, weapon, shooter } = {}) {
    const canon = this.canon, local = canon && weapon === undefined && (width !== undefined || noTrail || !color);
    const kind = local ? canon.g.st?.kind : weapon;
    const fired = !follow && canon && kind && canon.shot(from, to, silent, kind, local ? canon.g.me : shooter);
    if (!follow && !fired && (!kind || color)) {
      if (!silent) this.flash(from, color || 0xff7119, pellet ? 19 : 13, 0.066);
      const size = silent ? 0.13 : pellet ? 0.95 : 0.64 + (width || 0) * 0.3;
      const n = silent || this.lite ? 1 : 3;
      for (let i = 0; i < n; i++) {
        const obj = this.sprite(this.tex.glow, color || (i ? 0xffc442 : 0xff6617), THREE.AdditiveBlending);
        obj.position.copy(from);
        obj.scale.set(size * (i ? 1.34 : 1), size * (i ? 0.17 : 1), 1);
        obj.material.rotation = i === 1 ? 0.5 : -0.8;
        this.add({ t: 0, life: i ? 0.044 : 0.072, obj, upd: fadeFlash });
      }
    }
    if (noTrail || !to || this.trailCount >= 128) return;
    const index = this.trailCount++;
    const trail = this.trails[index] ||= { from: new THREE.Vector3(), to: new THREE.Vector3(), color: new THREE.Color() };
    trail.from.copy(from); trail.to.copy(to); trail.color.setHex(color || 0xff751a);
    trail.t = 0; trail.life = width ? 0.16 : pellet ? 0.094 : 0.075;
    trail.gain = silent ? 0.28 : 1;
    const tip = trail.tip = this.sprite(this.tex.glow, color || 0xff8c19, THREE.AdditiveBlending);
    tip.scale.setScalar(silent ? 0.045 : pellet ? 0.18 : 0.12);
    tip.position.copy(from);
  }
  /** Onde du canon à impulsion : anneaux bleus qui filent le long du tir en s'élargissant. */
  pulse(from, dir, dist = 11) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir), geo = this.pulseGeo ||= new THREE.RingGeometry(0.82, 1, 44);
    this.flash(from, 0x60b0ff, 45, 0.16);
    for (let i = 0; i < (this.lite ? 2 : 4); i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i % 2 ? 0x5a9cff : 0xbfe4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(geo, mat); ring.quaternion.copy(q); ring.position.copy(from); ring.frustumCulled = false; this.scene.add(ring);
      this.add({ t: -i * 0.045, life: 0.34, obj: ring, upd: (it, k) => {
        if (it.t < 0) { mat.opacity = 0; return; }
        const e = 1 - (1 - k) * (1 - k), d = dist * e; ring.position.copy(from).addScaledVector(dir, d); ring.scale.setScalar(0.14 + d * 0.4); mat.opacity = (1 - k) * 0.75;
      } });
    }
    const g = this.sprite(this.tex.glow, 0x7fc0ff, THREE.AdditiveBlending, 1); g.position.copy(from); this.add({ t: 0, life: 0.18, obj: g, upd: (it, k) => { g.scale.setScalar(0.5 + k * 2.2); g.material.opacity = 1 - k; } });
    if (dist < 10.5) this.dust(from.clone().addScaledVector(dir, Math.max(0, dist - 0.3)), this.lite ? 3 : 7, 0xc8dcff, 1);
  }
  updateTrails(dt) {
    if (!this.trailCount) return;
    const geo = this.streaks.geometry, { position, color } = geo.attributes;
    for (let i = 0; i < this.trailCount;) {
      const p = this.trails[i];
      const k = (p.t += dt) / p.life;
      if (k >= 1) {
        p.tip.removeFromParent();
        this.trails[i] = this.trails[--this.trailCount]; this.trails[this.trailCount] = p;
        continue;
      }
      const t = Math.min(1, 0.035 + k * 1.65), gain = p.gain * (1 - k);
      p.tip.position.lerpVectors(p.from, p.to, t);
      p.tip.material.opacity = 1.7 * gain;
      _d.lerpVectors(p.from, p.to, Math.max(0, t - 0.58));
      _d.toArray(position.array, i * 6); p.tip.position.toArray(position.array, i * 6 + 3);
      _c.copy(p.color).multiplyScalar(gain * 0.08).toArray(color.array, i * 6);
      _c.multiplyScalar(16).toArray(color.array, i * 6 + 3);
      i++;
    }
    this.streaks.visible = this.trailCount > 0;
    geo.setDrawRange(0, this.trailCount * 2);
    uploadSpan(position, 0, this.trailCount * 2);
    uploadSpan(color, 0, this.trailCount * 2);
  }
  /** Ruée du katana : un ruban lumineux le long du trajet, qui s'efface, et quelques étincelles. */
  slash(from, dir, len) {
    const g = new THREE.PlaneGeometry(len, 0.7, 8, 1), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setXYZ(i, x, y * (0.35 + 0.65 * (x / len + 0.5)), 0); }
    const c = document.createElement("canvas"); c.width = 128; c.height = 16; const cx = c.getContext("2d"), gr = cx.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, "rgba(160,220,255,0)"); gr.addColorStop(0.7, "rgba(200,240,255,0.7)"); gr.addColorStop(1, "rgba(255,255,255,1)"); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 16);
    const vg = cx.createLinearGradient(0, 0, 0, 16); vg.addColorStop(0, "rgba(0,0,0,1)"); vg.addColorStop(0.5, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,1)"); cx.globalCompositeOperation = "destination-out"; cx.fillStyle = vg; cx.fillRect(0, 0, 128, 16);
    const tex = new THREE.CanvasTexture(c), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(from).addScaledVector(dir, len / 2); m.rotation.set(0, Math.atan2(dir.x, dir.z) - Math.PI / 2, 0.08); this.scene.add(m);
    this.add({ t: 0, life: 0.28, obj: m, upd: (it, k) => { m.material.opacity = 1 - k; m.scale.y = 1 + k * 0.6; }, done: () => tex.dispose() });
    if (!this.lite) this.sparks(from.clone().addScaledVector(dir, len), 8, 0xcfeeff, 3);
  }
  /** Coup d'adrénaline : éclat jaune autour du joueur. */
  inject(pos, superK) {
    this.sparks(pos, this.lite ? 8 : 18, superK ? 0xffc820 : 0xfff060, 3.5); this.flash(pos, 0xffe060, 10, 0.18);
  }
  /** Trajet d'une balle à ricochets (plusieurs segments). */
  path(points, color = 0x9ff0ff) {
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(line);
    this.add({ t: 0, life: 0.22, obj: line, upd: (it, k) => { line.material.opacity = 0.9 * (1 - k); } });
  }
  /** Souffle du lance-flammes : boules de feu qui avancent, grossissent et montent. */
  flame(from, dir, range) {
    const n = this.lite ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const s = this.sprite(this.tex.fire, new THREE.Color().setHSL(0.05 + Math.random() * 0.06, 1, 0.55), THREE.AdditiveBlending, 0.9);
      const v = dir.clone().multiplyScalar(range * (1.4 + Math.random() * 0.5)); v.x += (Math.random() - 0.5) * 2.4; v.y += (Math.random() - 0.3) * 2; v.z += (Math.random() - 0.5) * 2.4;
      s.position.copy(from); const life = 0.45 + Math.random() * 0.2;
      this.add({ t: 0, life, obj: s, upd: (it, k, dt) => {
        s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 2.2); v.y += dt * 3;
        s.scale.setScalar(0.25 + k * 1.8); s.material.opacity = 0.9 * (1 - k) ** 1.2; s.material.color.offsetHSL(-dt * 0.05, 0, -dt * 0.4);
      } });
    }
  }
  /** Joueur en feu : petites flammes sur le corps. */
  fireOn(pos, h = 1) {
    const s = this.sprite(this.tex.fire, new THREE.Color().setHSL(0.06 + Math.random() * 0.05, 1, 0.55), THREE.AdditiveBlending, 0.85);
    s.position.set(pos.x + (Math.random() - 0.5) * 0.5, pos.y + 0.2 + Math.random() * 1.3 * h, pos.z + (Math.random() - 0.5) * 0.5);
    this.add({ t: 0, life: 0.5, obj: s, upd: (it, k, dt) => { s.position.y += dt * 1.2; s.scale.setScalar(0.4 + k * 0.5); s.material.opacity = 0.85 * (1 - k); } });
  }
  /** Fumée derrière une roquette. */
  trail(pos) {
    const s = this.sprite(this.tex.smoke, new THREE.Color(0.75, 0.74, 0.72), THREE.NormalBlending, 0);
    s.position.copy(pos); const rot = Math.random() * 6; s.material.rotation = rot;
    if (this.bare) s.removeFromParent(); else this.add({ t: 0, life: this.lite ? 0.6 : 1.2, obj: s, upd: (it, k, dt) => { s.position.y += dt * 0.4; s.scale.setScalar(0.3 + k * 1.4); s.material.opacity = Math.min(1, k * 12) * (1 - k) * 0.55; } });
    const f = this.sprite(this.tex.fire, 0xffc060, THREE.AdditiveBlending, 1); f.position.copy(pos); f.scale.setScalar(0.45);
    this.add({ t: 0, life: 0.08, obj: f, upd: (it, k) => { f.material.opacity = 1 - k; } });
  }
  /** Petit champignon : colonne de fumée et chapeau qui monte (roquette). */
  mushroom(pos, groundY) {
    const n = this.lite ? 6 : 14;
    for (let i = 0; i < n; i++) { // colonne
      const s = this.sprite(this.tex.smoke, new THREE.Color(0.32, 0.29, 0.26), THREE.NormalBlending, 0);
      const h = (i / n) * 5.5, x = (Math.random() - 0.5) * 0.6, z = (Math.random() - 0.5) * 0.6;
      this.add({ t: -0.05 - i * 0.02, life: 4.5, obj: s, upd: (it, k) => {
        const rise = Math.min(1, k * 3);
        s.position.set(pos.x + x, groundY + 0.5 + h * rise, pos.z + z); s.scale.setScalar(1.4 + k * 1.6); s.material.opacity = Math.min(1, k * 10) * (1 - k) * 0.8;
      } });
    }
    for (let i = 0; i < n; i++) { // chapeau
      const a = (i / n) * Math.PI * 2, s = this.sprite(this.tex.smoke, new THREE.Color(0.38, 0.33, 0.28), THREE.NormalBlending, 0);
      const fire = this.sprite(this.tex.glow, new THREE.Color().setHSL(0.07, 1, 0.55), THREE.AdditiveBlending, 0);
      this.add({ t: -0.1, life: 4.8, obj: s, upd: (it, k) => {
        const rise = Math.min(1, k * 2.6), r = 0.8 + 2.2 * Math.min(1, k * 2);
        s.position.set(pos.x + Math.cos(a) * r, groundY + 1 + 5.5 * rise + Math.sin(k * 6 + a) * 0.2, pos.z + Math.sin(a) * r);
        s.scale.setScalar(2 + k * 2.6); s.material.opacity = Math.min(1, k * 8) * (1 - k) * 0.85;
      } });
      this.add({ t: -0.05, life: 0.9, obj: fire, upd: (it, k) => {
        const r = 0.5 + 1.8 * k; fire.position.set(pos.x + Math.cos(a) * r, groundY + 1 + 4 * k, pos.z + Math.sin(a) * r);
        fire.scale.setScalar(2.2 * (1 - k * 0.5)); fire.material.opacity = (1 - k) ** 1.5;
      } });
    }
  }
  /** Plumes (lance-poulets). */
  feathers(pos, n = 24, color = 0xf8f6ef) {
    if (this.bare) return;
    for (let i = 0; i < (this.lite ? n / 2 : n); i++) {
      const s = this.sprite(this.tex.dot, color, THREE.NormalBlending, 1);
      const v = new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6), ph = Math.random() * 6;
      s.position.copy(pos);
      this.add({ t: 0, life: 2.5 + Math.random(), obj: s, upd: (it, k, dt) => {
        v.y -= 4 * dt; v.multiplyScalar(1 - dt * 2.5); s.position.addScaledVector(v, dt); s.position.x += Math.sin(it.t * 5 + ph) * dt * 0.6;
        s.scale.set(0.16, 0.07, 1); s.material.rotation = Math.sin(it.t * 4 + ph); s.material.opacity = 1 - k * k;
      } });
    }
  }
  /** Grenade de soin : nuage vert qui reste en place, étincelles de soin qui montent. */
  healCloud(pos, r = 4.2, t = 10) {
    const c = pos.clone().setY(pos.y + 0.3);
    for (let i = 0, n = this.lite ? 8 : 14; i < n; i++) {
      const s = this.sprite(this.tex.smoke, new THREE.Color().setHSL(0.33 + Math.random() * 0.05, 0.55, 0.52 + Math.random() * 0.1), THREE.NormalBlending, 0);
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r * 0.8, target = new THREE.Vector3(Math.cos(a) * rr, 0.4 + Math.random() * 1.6, Math.sin(a) * rr), rot = Math.random() * 6, size = 3 + Math.random() * 2;
      s.position.copy(c);
      this.add({ t: -i * 0.04, life: t, obj: s, upd: (it, k) => { const grow = Math.min(1, it.t / 1.2); s.position.set(c.x + target.x * grow, c.y + target.y * grow + Math.sin(it.t * 0.8 + rot) * 0.15, c.z + target.z * grow); s.scale.setScalar(size * (0.4 + grow * 0.6)); s.material.rotation = rot + it.t * 0.15; s.material.opacity = Math.min(0.5, it.t * 1.5) * (k > 0.85 ? (1 - k) / 0.15 : 1); } });
    }
    for (let i = 0, n = this.lite ? 6 : 12; i < n; i++) {
      const sp = this.sprite(this.tex.glow, 0x7aff8a, THREE.AdditiveBlending, 0), a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r * 0.85, x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr, ph = Math.random();
      this.add({ t: -Math.random() * 0.5, life: t, obj: sp, upd: (it, k) => { const q = (it.t * 0.45 + ph) % 1; sp.position.set(x, c.y + q * 2.2, z); sp.scale.setScalar(0.18 * (1 - q) + 0.05); sp.material.opacity = (1 - q) * 0.9 * (k > 0.9 ? (1 - k) / 0.1 : 1); } });
    }
  }
  /** Flaque d'acide (cracheur, kamikaze) : tache verte qui bouillonne au sol puis s'efface. */
  acidPatch(pos, r = 1.7, t = 6) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x8aff2a, map: this.tex.glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), mat);
    disc.position.set(pos.x, pos.y + 0.02 + Math.random() * 0.01, pos.z); disc.scale.setScalar(r * 1.25); this.scene.add(disc);
    // posée sur le sol qu'on voit : sous une piste ou une dalle peinte, le danger serait invisible
    const Z = zone(lieu(this.scene, pos.clone()), -r * 1.25, r * 1.25, -r * 1.25, r * 1.25, 0.25), tache = nappe(disc, () => anneau(0, 1, 40, 8), { lieu: true }); tache.pose(Z); tache.suit(r * 1.25);
    this.add({ t: 0, life: t, obj: disc, done: () => tache.jette(), upd: (it, k) => { mat.opacity = Math.min(1, k * 14) * Math.min(1, (1 - k) * 4) * (0.7 + 0.08 * Math.sin(it.t * 6)); } });
    for (let i = 0; i < (this.lite ? 4 : 9); i++) { // bulles qui crèvent
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r * 0.85, x = pos.x + Math.cos(a) * d, z = pos.z + Math.sin(a) * d, ph = Math.random(), sz = 0.12 + Math.random() * 0.12, bas = pos.y + 0.05 + Z.y(x - pos.x, z - pos.z);
      const s = this.sprite(this.tex.glow, 0xb8ff4a, THREE.AdditiveBlending, 0);
      this.add({ t: -Math.random() * 0.4, life: t, obj: s, upd: (it, k) => { const c = (it.t * 1.3 + ph) % 1; s.position.set(x, bas + c * 0.25, z); s.scale.setScalar(sz * (0.4 + c)); s.material.opacity = (1 - c) * 0.8 * Math.min(1, (1 - k) * 4); } });
    }
  }
  /** Bouffée blanche (coussin). */
  poof(pos) { this.dust(pos, this.lite ? 5 : 10, 0xf4f6fa, 1.2); }
  /** Étincelles électriques (matraque). */
  zap(pos) { this.sparks(pos.clone().setY(pos.y - 0.5), 18, 0x9fdcff, 5); this.flash(pos, 0x8fd0ff, 25, 0.12); }
  /** Lueur de lunette de sniper (sprite toujours face à la caméra). */
  glintSprite() {
    const s = this.realSprite(this.tex.star, 0xfff4d0, THREE.AdditiveBlending, 1);
    s.material.depthTest = true; s.renderOrder = 5; return s;
  }

  /** Impact de balle sur le décor selon la matière. */
  impact(pos, mat) {
    if (mat === "cloth") return; // toile du parapluie : le son et le recul de la toile suffisent
    if (mat === "metal") this.sparks(pos.clone().setY(pos.y - 0.5), 10, 0xffd090, 4);
    else if (!this.canon?.high) this.dust(pos, 3, mat === "wood" ? 0x8a6a43 : 0xa09a90, 0.35);
  }
  /** Impact sur un joueur : gerbe rouge foncé. */
  blood(pos, n = 12) {
    // gouttes du tampon commun : un seul appel de dessin pour tout le sang et l'ichor
    for (let i = 0, m = Math.min(n, this.tiny ? 3 : 12); i < m; i++) this.drops.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 4, Math.random() * 3.2, (Math.random() - 0.5) * 4, BLOOD, 1, 0.5, 12, 0, 2);
  }

  /** Fait trembler un objet (ex. conteneur percuté). */
  wobble(mesh, strength = 0.12) {
    if (!mesh || mesh.userData.wobbling) return;
    const base = mesh.position.clone(); mesh.userData.wobbling = true;
    this.add({ t: 0, life: 0.6, obj: null, upd: (it, k) => {
      const a = strength * (1 - k) * Math.sin(k * 50);
      mesh.position.set(base.x + a, base.y + a * 0.3, base.z - a * 0.6);
    }, done: () => { mesh.position.copy(base); mesh.userData.wobbling = false; } });
  }

  update(dt) {
    this.updateTrails(dt);
    if (this.light && this.light.intensity > 0) { this.lightT += dt; this.light.intensity = this.lightPeak * Math.max(0, 1 - this.lightT / this.lightLife) ** 2; }
    let firstDead = -1;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.t += dt;
      if (it.t < 0) { if (it.obj) it.obj.visible = false; continue; }
      if (it.obj) it.obj.visible = true;
      const k = Math.min(1, it.t / it.life);
      it.upd(it, k, dt);
      if (k >= 1) { this.dispose(it); this.items[i] = null; firstDead = i; }
    }
    // Retrait groupé, sans réordonner les transparences ni avancer deux fois
    // les effets que les callbacks viennent d'ajouter.
    if (firstDead >= 0) {
      let write = firstDead;
      for (let i = firstDead + 1; i < this.items.length; i++) if (this.items[i]) this.items[write++] = this.items[i];
      this.items.length = write;
    }
    this.drops.update(dt); this.sparkBuf.update(dt);
  }
  dispose(it) {
    it.done?.();
    if (!it.obj) return;
    if (it.obj.isVSprite) { // sprite groupé : il quitte son lot (gardé avec l'objet réutilisable s'il en a un)
      if (it.pool && it.pool.length < 48) { it.obj.batch.remove(it.obj, true); it.pool.push(it); } else it.obj.removeFromParent();
      return;
    }
    it.obj.removeFromParent();
    if (it.pool && it.pool.length < 48) { it.pool.push(it); return; }
    if (it.obj.isSprite) {
      const pool = this.spritePools.get(it.obj.userData.pooledFx);
      if (pool && pool.length < 64) { pool.push(it.obj); return; }
      this.realSprites.delete(it.obj);
    }
    const geo = it.obj.geometry;
    if (geo === this.boxGeo) { if (it.obj.isInstancedMesh) it.obj.dispose(); return; } // matériau emprunté au décor
    if (it.obj.isPoints || it.obj.isLine || (it.obj.isMesh && geo !== this.pulseGeo && geo !== this.shockGeo &&
        geo !== this.blastGeo && geo !== this.scorchGeo)) geo.dispose();
    it.obj.material?.dispose?.();
  }
  clear(keepPools = false) {
    this.canon?.reset();
    for (const it of this.items) this.dispose(it);
    this.items.length = 0; if (this.smokes) this.smokes.length = 0;
    this.streaks.visible = false; this.trailCount = 0;
    for (const b of this.batches.values()) b.clear();
    this.drops.clear(); this.sparkBuf.clear();
    if (keepPools) return;
    for (const b of this.batches.values()) b.dispose(); this.batches.clear();
    this.drops.dispose(); this.sparkBuf.dispose();
    for (const s of this.realSprites) { s.removeFromParent(); s.material.dispose(); }
    this.realSprites.clear();
    this.spritePools.clear();
    for (const tex of Object.values(this.tex)) tex.dispose();
    for (const geo of [this.boxGeo, this.shockGeo, this.blastGeo, this.scorchGeo, this.pulseGeo]) geo?.dispose();
    this.streaks.removeFromParent(); this.streaks.geometry.dispose(); this.streaks.material.dispose();
    this.trails.length = 0;
  }
}
