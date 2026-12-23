// Activité du salon : stand de tir. 30 secondes, des cibles surgissent devant ton perso ; on vise à la souris (sans capture).
// 100 points la cible, 150 en plein centre, 300 la cible dorée (+2 s). Série de touches : ×1,5 dès 5, ×2 dès 10 ; un tir raté
// remet la série à zéro. Le meilleur score est gardé avec le compte (classement entre amis).
import * as THREE from "three";
import { audio } from "./audio.js";

export const RANGE_DUR = 30;
const R = 0.4; // rayon des cibles (m)
function ringTex(gold) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const cols = gold ? ["#fff3c4", "#e8a920", "#fff3c4", "#e8a920", "#fff7d8"] : ["#f4f1ea", "#d8302a", "#f4f1ea", "#d8302a", "#f4f1ea"];
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(64, 64, 62 - i * 12.4, 0, Math.PI * 2); g.fillStyle = cols[i]; g.fill(); }
  g.beginPath(); g.arc(64, 64, 6, 0, Math.PI * 2); g.fillStyle = gold ? "#8a5a00" : "#3a0a08"; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class LobbyRange {
  constructor({ scene, camera, char, canvas, hud, onEnd }) {
    Object.assign(this, { scene, camera, char, canvas, hud, onEnd }); this.state = "off";
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2(); this.v = new THREE.Vector3();
    this.onDown = e => { if (e.button === 0 && this.state === "play" && !e.target.closest?.("button, input, a, .range-end")) { e.preventDefault(); e.stopPropagation(); this.shoot(e.clientX, e.clientY); } };
  }
  get active() { return this.state !== "off"; }
  start() {
    if (!this.mats) {
      const rt = ringTex(false), gt = ringTex(true); // cibles éclairées de l'intérieur : bien visibles dans la pénombre du salon
      this.mats = { disc: new THREE.MeshStandardMaterial({ map: rt, roughness: 0.6, emissive: 0xffffff, emissiveMap: rt, emissiveIntensity: 0.55 }), gold: new THREE.MeshStandardMaterial({ map: gt, roughness: 0.35, metalness: 0.4, emissive: 0xffffff, emissiveMap: gt, emissiveIntensity: 0.8 }),
        back: new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.8 }), pole: new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.5, metalness: 0.6 }) };
      this.geo = { disc: new THREE.CylinderGeometry(R, R, 0.05, 40).rotateX(Math.PI / 2), pole: new THREE.CylinderGeometry(0.035, 0.035, 1, 8).translate(0, 0.5, 0), base: new THREE.CylinderGeometry(0.22, 0.26, 0.08, 16) };
    }
    this.group = new THREE.Group(); this.scene.add(this.group); this.targets = [];
    this.state = "play"; this.t = RANGE_DUR; this.score = 0; this.hits = 0; this.shots = 0; this.combo = 0; this.bestCombo = 0; this.spawnT = 0.6; this.elapsed = 0;
    this.fog = this.scene.fog ? [this.scene.fog.near, this.scene.fog.far] : null; if (this.scene.fog) { this.scene.fog.near = 18; this.scene.fog.far = 48; }
    this.charRot = this.char.root.rotation.y; this.char.root.rotation.y = Math.PI; this.char.setWeapon?.("pistol");
    document.body.classList.add("range"); this.hud.classList.remove("hidden"); this.paint(true);
    window.addEventListener("mousedown", this.onDown, true); audio.play("open");
  }
  spawn() {
    const gold = Math.random() < 0.08 && this.elapsed > 4, life = Math.max(0.8, 1.75 - this.score / 8000) * (gold ? 0.75 : 1);
    let x, z, ok = false; for (let i = 0; i < 8 && !ok; i++) { x = (Math.random() * 2 - 1) * 5.5; z = -5 - Math.random() * 10; ok = this.targets.every(t => Math.hypot(t.root.position.x - x, t.root.position.z - z) > 1.4); }
    const h = 0.9 + Math.random() * 1.7, root = new THREE.Group(); root.position.set(x, 0, z); root.rotation.y = Math.atan2(this.camera.position.x - x, this.camera.position.z - z);
    const base = new THREE.Mesh(this.geo.base, this.mats.pole); base.position.y = 0.04; root.add(base);
    const arm = new THREE.Group(); arm.scale.y = 0.001; root.add(arm);
    const pole = new THREE.Mesh(this.geo.pole, this.mats.pole); pole.scale.y = h - R; arm.add(pole);
    const disc = new THREE.Mesh(this.geo.disc, gold ? this.mats.gold : this.mats.disc); disc.position.y = h; arm.add(disc);
    this.group.add(root); this.targets.push({ root, arm, disc, h, gold, life, age: 0, hit: -1 });
    audio.play("clink", { vol: 0.35 });
  }
  shoot(cx, cy) {
    this.shots++; audio.play("gunshot", { w: "pistol", vol: 0.55 });
    const rect = this.canvas.getBoundingClientRect(); this.ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const live = this.targets.filter(t => t.hit < 0 && t.arm.scale.y > 0.6), hits = this.ray.intersectObjects(live.map(t => t.disc), false);
    if (!hits.length) { if (this.combo >= 5) this.pop(cx, cy, "SÉRIE PERDUE", "miss"); this.combo = 0; this.paint(); return; }
    const h = hits[0], t = live.find(x => x.disc === h.object), local = t.disc.worldToLocal(this.v.copy(h.point)), off = Math.hypot(local.x, local.y) / R;
    const bull = off < 0.28, base = t.gold ? 300 : bull ? 150 : 100; this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
    const mult = this.combo >= 10 ? 2 : this.combo >= 5 ? 1.5 : 1, pts = Math.round(base * mult); this.score += pts; this.hits++; t.hit = 0;
    if (t.gold) this.t += 2;
    this.pop(cx, cy, `+${pts}${t.gold ? " · +2 s" : bull ? " · MILLE !" : ""}`, t.gold ? "gold" : bull ? "bull" : "");
    audio.play(t.gold ? "unlock" : "hitmarker", { vol: t.gold ? 0.6 : 0.9 }); audio.play("clang", { vol: 0.3 }); this.paint();
  }
  /** Points qui s'envolent à l'endroit du tir. */
  pop(x, y, text, cls) { const el = document.createElement("div"); el.className = "rh-pop " + cls; el.textContent = text; el.style.left = x + "px"; el.style.top = y + "px"; document.body.appendChild(el); setTimeout(() => el.remove(), 900); }
  update(dt) {
    if (this.state === "off") return;
    const cam = this.camera, s = performance.now() / 1000;
    cam.position.set(0.55 + Math.sin(s * 0.5) * 0.02, 1.78, 2.7); cam.lookAt(0, 1.55, -8);
    if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
    if (this.state !== "play") return;
    this.t -= dt; this.elapsed += dt; this.spawnT -= dt;
    if (this.spawnT <= 0 && this.targets.filter(t => t.hit < 0).length < 4) { this.spawn(); this.spawnT = (0.42 + Math.random() * 0.45) * Math.max(0.65, 1 - this.elapsed / 60); }
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i]; t.age += dt;
      if (t.hit >= 0) { t.hit += dt; t.disc.rotation.x = -Math.min(1, t.hit / 0.18) * Math.PI / 2; if (t.hit > 0.45) t.arm.scale.y = Math.max(0.001, t.arm.scale.y - dt * 6); }
      else t.arm.scale.y = t.age < 0.15 ? Math.max(0.001, t.age / 0.15) : t.age > t.life ? Math.max(0.001, 1 - (t.age - t.life) / 0.15) : 1;
      if ((t.hit >= 0 && t.hit > 0.65) || (t.hit < 0 && t.age > t.life + 0.15)) { this.group.remove(t.root); this.targets.splice(i, 1); }
    }
    if (this.t <= 0) return this.finish();
    this.paint();
  }
  paint(force) {
    const txt = `${Math.ceil(Math.max(0, this.t))}|${this.score}|${this.combo}`; if (!force && txt === this._t) return; this._t = txt;
    const mult = this.combo >= 10 ? "×2" : this.combo >= 5 ? "×1,5" : "";
    this.hud.innerHTML = `<div class="rh-top"><div class="rh-time ${this.t < 5.5 ? "low" : ""}">${Math.ceil(Math.max(0, this.t))}<small>s</small></div><div class="rh-score">${this.score.toLocaleString("fr-FR")}<small>points</small></div><div class="rh-combo ${mult ? "on" : ""}">${this.combo ? `série ${this.combo}` : "série 0"}${mult ? ` <b>${mult}</b>` : ""}</div></div>
      <div class="rh-help">🎯 Clique sur les cibles · plein centre : 150 · cible dorée : 300 et +2 s · Échap : quitter</div>`;
  }
  finish() {
    this.state = "end"; for (const t of this.targets) this.group.remove(t.root); this.targets = [];
    audio.play("jingleWin"); this.onEnd?.({ score: this.score, hits: this.hits, shots: this.shots, combo: this.bestCombo });
  }
  stop() {
    if (this.state === "off") return; this.state = "off";
    window.removeEventListener("mousedown", this.onDown, true);
    if (this.group) { this.scene.remove(this.group); this.group = null; } this.targets = [];
    if (this.fog && this.scene.fog) { this.scene.fog.near = this.fog[0]; this.scene.fog.far = this.fog[1]; }
    this.char.root.rotation.y = this.charRot ?? this.char.root.rotation.y; this.char.setWeapon?.("fists");
    document.body.classList.remove("range"); this.hud.classList.add("hidden"); this.hud.innerHTML = ""; document.querySelector(".range-end")?.remove();
  }
}
