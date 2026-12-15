// Effets visuels : explosions, fumée, étincelles, débris, poussière, traces au sol, conteneurs qui tremblent.
import * as THREE from "three";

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

export class Effects {
  constructor(scene, flashLight) {
    this.scene = scene; this.items = []; this.light = flashLight; this.lightT = 0; this.lightPeak = 0;
    this.tex = { glow: radialTexture("rgba(255,220,150,1)", "rgba(255,120,20,0)"), smoke: smokeTex(), dot: radialTexture("rgba(255,255,255,1)", "rgba(255,255,255,0)"),
      scorch: radialTexture("rgba(10,8,6,0.85)", "rgba(10,8,6,0)") };
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
  }

  sprite(tex, color, blending = THREE.NormalBlending, opacity = 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending, opacity }));
    this.scene.add(s); return s;
  }
  add(item) { this.items.push(item); }

  /** Grosse explosion de bidon. */
  explosion(pos) {
    this.flash(pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffa040, 160, 0.6);
    // boule de feu
    for (let i = 0; i < 9; i++) {
      const s = this.sprite(this.tex.glow, new THREE.Color().setHSL(0.06 + Math.random() * 0.06, 1, 0.6), THREE.AdditiveBlending);
      const off = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.8, (Math.random() - 0.5) * 2);
      s.position.copy(pos).add(off);
      const size = 3 + Math.random() * 3;
      this.add({ t: 0, life: 0.5 + Math.random() * 0.35, obj: s, upd: (it, k) => { s.scale.setScalar(size * (0.3 + k * 0.9)); s.material.opacity = (1 - k) ** 1.5; s.position.y += 0.03; } });
    }
    // fumée
    for (let i = 0; i < 16; i++) {
      const s = this.sprite(this.tex.smoke, new THREE.Color(0.18, 0.17, 0.16), THREE.NormalBlending, 0);
      const v = new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3);
      s.position.copy(pos).add(new THREE.Vector3(0, 0.8, 0)); const rot = Math.random() * 6;
      s.material.rotation = rot;
      this.add({ t: -Math.random() * 0.25, life: 3 + Math.random() * 2, obj: s, upd: (it, k, dt) => {
        s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 0.8);
        s.scale.setScalar(2 + k * 6); s.material.opacity = Math.min(1, k * 8) * (1 - k) * 0.85; s.material.rotation = rot + k;
      } });
    }
    this.sparks(pos, 70, 0xffb060, 14);
    // onde de choc au sol
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, 0.05, pos.z); this.scene.add(ring);
    this.add({ t: 0, life: 0.45, obj: ring, upd: (it, k) => { ring.scale.setScalar(1 + k * 9); ring.material.opacity = 0.6 * (1 - k); } });
    // trace noire au sol
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: this.tex.scorch, transparent: true, depthWrite: false, opacity: 0.9 }));
    sc.rotation.x = -Math.PI / 2; sc.rotation.z = Math.random() * 6; sc.position.set(pos.x, 0.02 + Math.random() * 0.01, pos.z); this.scene.add(sc);
    this.add({ t: 0, life: 30, obj: sc, upd: (it, k) => { sc.material.opacity = 0.9 * Math.min(1, (1 - k) * 5); } });
  }

  sparks(pos, n, color, speed) {
    const geo = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) {
      p.set([pos.x, pos.y + 0.5, pos.z], i * 3);
      const d = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random()));
      v.push(d);
    }
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.12, map: this.tex.dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(pts);
    this.add({ t: 0, life: 1.3, obj: pts, upd: (it, k, dt) => {
      for (let i = 0; i < n; i++) {
        v[i].y -= 15 * dt;
        p[i * 3] += v[i].x * dt; p[i * 3 + 1] = Math.max(0.02, p[i * 3 + 1] + v[i].y * dt); p[i * 3 + 2] += v[i].z * dt;
        if (p[i * 3 + 1] <= 0.02) { v[i].y *= -0.3; v[i].x *= 0.6; v[i].z *= 0.6; }
      }
      geo.attributes.position.needsUpdate = true; pts.material.opacity = 1 - k;
    } });
  }

  /** Débris d'un objet détruit (caisse, barrière, bidon). */
  debris(center, size, material, from, power = 10) {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.boxGeo, material);
      const s = new THREE.Vector3(size.x * (0.15 + Math.random() * 0.3), size.y * (0.1 + Math.random() * 0.3), size.z * (0.15 + Math.random() * 0.3));
      m.scale.copy(s); m.castShadow = true;
      m.position.copy(center).add(new THREE.Vector3((Math.random() - 0.5) * size.x, (Math.random() - 0.5) * size.y, (Math.random() - 0.5) * size.z));
      const dir = m.position.clone().sub(from); dir.y = Math.abs(dir.y) + 0.6; dir.normalize();
      const v = dir.multiplyScalar(power * (0.4 + Math.random() * 0.8));
      const w = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
      this.scene.add(m);
      this.add({ t: 0, life: 5 + Math.random() * 2, obj: m, upd: (it, k, dt) => {
        v.y -= 20 * dt; m.position.addScaledVector(v, dt);
        const floor = s.y / 2;
        if (m.position.y < floor) { m.position.y = floor; v.y *= -0.3; v.x *= 0.6; v.z *= 0.6; w.multiplyScalar(0.6); }
        m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; m.rotation.z += w.z * dt;
        if (k > 0.85) m.scale.copy(s).multiplyScalar((1 - k) / 0.15);
      } });
    }
  }

  /** Nuage de poussière (impact violent). */
  dust(pos, n = 10, color = 0x9c8f7a, size = 1) {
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

  /** Tir : flash du canon + traînée de la balle. */
  shot(from, to) {
    this.flash(from, 0xffc070, 12, 0.06);
    const s = this.sprite(this.tex.glow, 0xffd090, THREE.AdditiveBlending); s.position.copy(from); s.scale.setScalar(0.35);
    this.add({ t: 0, life: 0.05, obj: s, upd: (it, k) => { s.material.opacity = 1 - k; } });
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(line);
    this.add({ t: 0, life: 0.07, obj: line, upd: (it, k) => { line.material.opacity = 0.8 * (1 - k); } });
  }

  /** Impact de balle sur le décor selon la matière. */
  impact(pos, mat) {
    if (mat === "metal") this.sparks(pos.clone().setY(pos.y - 0.5), 10, 0xffd090, 4);
    else this.dust(pos, 3, mat === "wood" ? 0x8a6a43 : 0xa09a90, 0.35);
  }
  /** Impact sur un joueur : gerbe rouge foncé. */
  blood(pos, n = 12) {
    const geo = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) { p.set([pos.x, pos.y, pos.z], i * 3); v.push(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(4)); }
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x8a0d0d, size: 0.07, transparent: true, depthWrite: false }));
    this.scene.add(pts);
    this.add({ t: 0, life: 0.5, obj: pts, upd: (it, k, dt) => {
      for (let i = 0; i < n; i++) { v[i].y -= 12 * dt; p[i * 3] += v[i].x * dt; p[i * 3 + 1] += v[i].y * dt; p[i * 3 + 2] += v[i].z * dt; }
      geo.attributes.position.needsUpdate = true; pts.material.opacity = 1 - k;
    } });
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
    if (this.light && this.light.intensity > 0) { this.lightT += dt; this.light.intensity = this.lightPeak * Math.max(0, 1 - this.lightT / this.lightLife) ** 2; }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.t += dt;
      if (it.t < 0) { if (it.obj) it.obj.visible = false; continue; }
      if (it.obj) it.obj.visible = true;
      const k = Math.min(1, it.t / it.life);
      it.upd(it, k, dt);
      if (k >= 1) { this.dispose(it); this.items.splice(i, 1); }
    }
  }
  dispose(it) {
    it.done?.();
    if (!it.obj) return;
    it.obj.removeFromParent();
    if (it.obj.isPoints || it.obj.isLine || (it.obj.isMesh && it.obj.geometry !== this.boxGeo)) it.obj.geometry.dispose();
    if (it.obj.material && !(it.obj.isMesh && it.obj.geometry === this.boxGeo)) it.obj.material.dispose?.();
  }
  clear() { for (const it of this.items) this.dispose(it); this.items = []; }
}
