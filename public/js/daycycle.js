// Cycle jour / nuit (variante « Jour et nuit ») : le soleil traverse le ciel d'est en ouest, se couche dans des teintes
// orangées, la nuit tombe (lune, étoiles), puis l'aube revient. Phase partagée par le serveur (0 : lever, 0,25 : midi,
// 0,5 : coucher, 0,75 : minuit). Le ciel physique est recalculé de temps en temps (6 petites images, quasi gratuit),
// les lumières à chaque image (quelques mélanges de couleurs). Les ombres suivent le soleil.
import * as THREE from "three";

export const CYCLE_S = 480; // durée d'un jour complet (s) : 4 min de jour, 4 min de nuit
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildDayCycle({ renderer, scene, sun, sunOffset, sky, skyScene, cubeCam, TH }) {
  const hemi = scene.children.find(o => o.isHemisphereLight), u = sky.material.uniforms;
  const day = { sun: sun.intensity, col: sun.color.clone(), hemi: hemi.intensity, sky: hemi.color.clone(), ground: hemi.groundColor.clone(), fog: scene.fog.color.clone(), env: scene.environmentIntensity, elev: Math.max(TH.sunElev ?? 55, 40), az: TH.sunAz ?? 135 };
  const night = { sun: 0.85, col: new THREE.Color(0x9fb4ff), hemi: 0.8, sky: new THREE.Color(0x5a6a98), ground: new THREE.Color(0x2a2a30), fog: new THREE.Color(0x0e1420), env: 0.22 };
  const dusk = { col: new THREE.Color(0xff9454), sky: new THREE.Color(0xd8967a), fog: new THREE.Color(0xc98d72) };
  // étoiles (invisibles le jour)
  const n = 1400, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = Math.random() * 0.98, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - v * v), r = 440; pos[i * 3] = Math.cos(a) * s * r; pos[i * 3 + 1] = v * r - 15; pos[i * 3 + 2] = Math.sin(a) * s * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false, fog: false, transparent: true, opacity: 0, depthWrite: false }));
  stars.frustumCulled = false; stars.renderOrder = -2; stars.visible = false; scene.add(stars);
  const dir = new THREE.Vector3(), skyDir = new THREE.Vector3(), c = new THREE.Color();
  let phi = 0.1, srv = null, skyT = 0, lastDir = new THREE.Vector3(9, 9, 9);
  const sky0 = { ray: u.rayleigh.value, turb: u.turbidity.value, mie: u.mieCoefficient.value }; // ciel du jour (rougit au crépuscule)
  /** Direction d'un astre : arc de 180° centré sur l'azimut de midi, hauteur max e (degrés). k : 0 → 1 sur sa course. */
  const arc = (k, e, out) => out.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - e * Math.sin(Math.PI * k)), THREE.MathUtils.degToRad(day.az - 90 + 180 * k));
  function apply(force, dt = 0) {
    const h = Math.sin(phi * Math.PI * 2), D = smooth(-0.1, 0.16, h), twi = Math.max(0, 1 - Math.abs(h) / 0.26);
    if (h > 0) { // le soleil
      arc(phi / 0.5, day.elev, dir); sun.intensity = day.sun * smooth(0, 0.22, h);
      sun.color.copy(dusk.col).lerp(day.col, smooth(0.02, 0.4, h));
    } else { // la lune (même course, la nuit)
      arc((phi - 0.5) / 0.5, 42, dir); sun.intensity = night.sun * smooth(0, 0.25, -h); sun.color.copy(night.col);
    }
    hemi.intensity = night.hemi + (day.hemi - night.hemi) * D;
    hemi.color.copy(night.sky).lerp(day.sky, D).lerp(dusk.sky, twi * 0.45); hemi.groundColor.copy(night.ground).lerp(day.ground, D);
    scene.fog.color.copy(night.fog).lerp(day.fog, D).lerp(dusk.fog, twi * 0.4);
    scene.environmentIntensity = night.env + (day.env - night.env) * D;
    scene.backgroundIntensity = 0.06 + 0.94 * smooth(-0.18, 0.12, h);
    stars.material.opacity = 0.9 * (1 - smooth(-0.22, 0.02, h)); stars.visible = stars.material.opacity > 0.01;
    // ombres et ciel : à pas espacés (le soleil bouge de moins d'un degré par seconde et demie)
    if (force || dir.distanceToSquared(lastDir) > 2e-4) {
      lastDir.copy(dir); sunOffset.copy(dir).multiplyScalar(50); sun.shadow.staticDirty = true;
      if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
    }
    skyT -= dt;
    if (force || skyT <= 0) { skyT = 1.5; /* ciel recalculé toutes les 1,5 s */ arc(h > 0 ? phi / 0.5 : 1, day.elev, skyDir); if (h <= 0) skyDir.y = Math.min(skyDir.y, -0.08 - 0.3 * -h); u.sunPosition.value.copy(skyDir); u.rayleigh.value = sky0.ray + (3.2 - sky0.ray) * twi; u.turbidity.value = sky0.turb + (11 - sky0.turb) * twi; u.mieCoefficient.value = sky0.mie + 0.006 * twi; if (cubeCam) cubeCam.update(renderer, skyScene); else scene.background.copy(scene.fog.color); }
  }
  apply(true);
  return {
    /** Phase envoyée par le serveur (0 → 1) : on s'y recale en douceur. */
    setPhase(p) { if (!Number.isFinite(p)) return; if (srv === null) { phi = p; apply(true); } srv = p; },
    update(dt, cam) {
      phi = (phi + dt / CYCLE_S) % 1;
      if (srv !== null) { let d = srv - phi; if (d > 0.5) d -= 1; if (d < -0.5) d += 1; if (Math.abs(d) > 0.02) phi = srv; else phi = (phi + d * Math.min(1, dt * 0.5) + 1) % 1; }
      if (cam) stars.position.copy(cam);
      apply(false, dt);
    },
    get phase() { return phi; },
    dispose() { sg.dispose(); stars.material.dispose(); sky.geometry.dispose(); sky.material.dispose(); },
  };
}
