// Alarmes de voitures, « tant que c'est maîtrisé » : une balle dans la carrosserie ou une explosion toute proche
// déclenche l'alarme (sirène + feux de détresse) pendant 7 s. Au plus 2 alarmes à la fois, 30 s de répit par voiture,
// réglage pour les couper. Tout se décide sur les impacts et explosions reçus du serveur : chaque joueur entend la même.
import * as THREE from "three";

const DUR = 7, COOL = 30, MAX_ON = 2;

/** Voitures de la carte : carrosseries (boîtes « carPaint » posées sur les roues) et habitacles au-dessus. */
function findCars(MAP) {
  const paint = (MAP.boxes || []).filter(b => b.look === "carPaint");
  const cars = paint.filter(b => b.min[1] > 0.2 && b.min[1] < 0.4).map(b => ({ min: b.min.slice(), max: b.max.slice(), until: 0, next: 0, lights: null }));
  for (const b of paint) { // habitacle : rattaché à la carrosserie qui est dessous
    if (b.min[1] < 0.4) continue;
    const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, c = cars.find(k => cx > k.min[0] && cx < k.max[0] && cz > k.min[2] && cz < k.max[2] && b.min[1] - k.max[1] < 0.6);
    if (c) for (let i = 0; i < 3; i++) { c.min[i] = Math.min(c.min[i], b.min[i]); c.max[i] = Math.max(c.max[i], b.max[i]); }
  }
  return cars;
}

export function buildCarAlarms(scene, MAP, play) {
  const T = MAP.theme || {}; if (MAP.mode || T.apoc || T.gravity) return null; // épaves (Décharge, fin du monde) et Lune (pas d'air) : silence
  const cars = findCars(MAP);
  if (!cars.length) return null;
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffa21a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const lampGeo = new THREE.SphereGeometry(0.09, 10, 8);
  let t = 0;
  const start = c => {
    if (t < c.next || cars.filter(k => k.until > t).length >= MAX_ON) return;
    c.until = t + DUR; c.next = t + COOL;
    if (!c.lights) { // feux de détresse aux 4 coins (créés la première fois seulement)
      c.lights = new THREE.Group(); const y = c.min[1] + 0.25;
      for (const x of [c.min[0] + 0.05, c.max[0] - 0.05]) for (const z of [c.min[2] + 0.05, c.max[2] - 0.05]) { const m = new THREE.Mesh(lampGeo, lampMat); m.position.set(x, y, z); c.lights.add(m); }
      scene.add(c.lights);
    }
    c.lights.visible = true;
    play(new THREE.Vector3((c.min[0] + c.max[0]) / 2, 1, (c.min[2] + c.max[2]) / 2));
  };
  const inside = (c, p, e) => p.x > c.min[0] - e && p.x < c.max[0] + e && p.y > c.min[1] - e && p.y < c.max[1] + e && p.z > c.min[2] - e && p.z < c.max[2] + e;
  return {
    /** Impact de balle (point du décor touché). */
    hit(p) { const c = cars.find(k => inside(k, p, 0.08)); if (c) start(c); },
    /** Explosion : les voitures à moins de r mètres. */
    blast(p, r = 7) { for (const c of cars) { const dx = Math.max(c.min[0] - p.x, 0, p.x - c.max[0]), dz = Math.max(c.min[2] - p.z, 0, p.z - c.max[2]); if (Math.hypot(dx, dz) < r) start(c); } },
    update(dt) {
      t += dt;
      for (const c of cars) if (c.lights?.visible) { if (t >= c.until) c.lights.visible = false; else c.lights.children.forEach(m => { m.visible = Math.floor((c.until - t) * 2.2) % 2 === 0; }); }
    },
    dispose() { lampGeo.dispose(); lampMat.dispose(); for (const c of cars) c.lights?.removeFromParent(); },
  };
}
