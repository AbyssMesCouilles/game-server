// Objets qui volent : papiers, canettes et feuilles autour du joueur, poussés par le vent et ses rafales, soufflés par
// les explosions, bousculés quand on passe, chahutés par les balles. Sur le train, des feuilles filent le long du convoi.
// Purement visuel (rien ne touche les joueurs), 3 appels de dessin au plus, aucune ombre. Grille des hauteurs (1 m)
// calculée une fois : ils n'apparaissent qu'à ciel ouvert et se posent sur ce qui est dessous.
import * as THREE from "three";
import { enBits, rangeMatrice, uploadSpan } from "./spriteBatch.js";

const R = 30; // rayon autour du joueur (au-delà, l'objet réapparaît plus près)
const rnd = (a, b) => a + Math.random() * (b - a);

function heightGrid(colliders, half) {
  const HF = Math.ceil(half) + 4, W = HF * 2, top = new Float32Array(W * W);
  for (const c of colliders) { if (c.max.y < 0.12 && c.max.y - c.min.y < 0.2) continue; // marquages au sol : ignorés
    const x0 = Math.max(0, Math.floor(c.min.x + HF)), x1 = Math.min(W - 1, Math.floor(c.max.x + HF - 1e-3)), z0 = Math.max(0, Math.floor(c.min.z + HF)), z1 = Math.min(W - 1, Math.floor(c.max.z + HF - 1e-3));
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * W + z; if (c.max.y > top[k]) top[k] = c.max.y; } }
  return (x, z) => { const ix = Math.floor(x + HF), iz = Math.floor(z + HF); return ix < 0 || iz < 0 || ix >= W || iz >= W ? 99 : top[ix * W + iz]; };
}

export function buildFlying(scene, world, map) {
  const T = map.theme || {}; if (T.gravity || map.mode === "lava" || map.id === "peniche") return null; // Lune : pas d'air
  const stream = !!T.scroll, nature = ["trees", "hills"].includes(T.outside) || T.ground === "grass", snow = !!T.snow;
  // composition : feuilles à la campagne (et sur le train), papiers et canettes en ville ; sous la neige, quelques papiers
  const plan = stream ? { leaf: 40 } : snow ? { paper: 10 } : nature ? { leaf: 30, paper: 4 } : { paper: 18, can: 8, leaf: 8 };
  const top = heightGrid(world.colliders, map.half || 60), inHole = world.inHole || (() => false), half = (map.half || 60) - 1;
  const geos = {
    paper: new THREE.PlaneGeometry(0.3, 0.21).rotateX(-Math.PI / 2),
    leaf: (() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0.08, 0, 0, 0, 0.004, 0.05, -0.07, 0, 0, 0.08, 0, 0, -0.07, 0, 0, 0, 0.004, -0.05]), 3)); g.computeVertexNormals(); return g; })(),
    can: new THREE.CylinderGeometry(0.033, 0.033, 0.12, 10).rotateZ(Math.PI / 2),
  };
  const mats = { paper: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), leaf: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), can: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.7, roughness: 0.35 }) };
  const palette = { paper: [0xeeeae0, 0xf4f1e6, 0xd8d2c4, 0xe8e0c8], leaf: snow ? [0x8a6a3a] : [0x5f8a2e, 0x8aa63a, 0xc9a23a, 0xb8622a, 0x7a4a22], can: [0xb8282a, 0x2a5ab8, 0xc8ccd0, 0x2a8a4a] };
  const sets = [], items = [], color = new THREE.Color();
  for (const [k, n] of Object.entries(plan)) {
    const im = new THREE.InstancedMesh(geos[k], mats[k], n); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; scene.add(im);
    // places des objets : seule la partie qui a changé part vers la carte graphique (du premier au dernier objet déplacé)
    const s = { im, table: im.instanceMatrix.array, bits: enBits(im.instanceMatrix.array), de: n, a: 0 };
    for (let i = 0; i < n; i++) { im.setColorAt(i, color.setHex(palette[k][Math.floor(Math.random() * palette[k].length)])); items.push({ k, s, i, bouge: true, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)), w: new THREE.Vector3(), ground: false, rest: 0, ph: rnd(0, 6), seen: false }); }
    im.instanceColor.needsUpdate = true; sets.push(s);
  }
  const light = k => k !== "can"; // papier et feuilles : portés par le vent
  // vent : direction propre à la carte, rafales de temps en temps (plus fortes sous l'orage)
  const seed = [...(map.id || "x")].reduce((a, c) => a * 31 + c.charCodeAt(0), 7), wa = (seed % 628) / 100, wind = new THREE.Vector3(Math.cos(wa), 0, Math.sin(wa));
  const base = T.rain === "heavy" ? 3.5 : 1.2; let gust = 0, gustT = rnd(3, 8), gustK = 0;
  // « bouge » : sa place ou son angle vient d'être écrit. Un objet posé garde sa matrice, elle n'est pas recalculée.
  const place = (it, c, initial) => { // sur un sol à ciel ouvert, autour du joueur
    it.bouge = true;
    if (stream) { it.p.set(c.x + rnd(initial ? -40 : 30, 60), rnd(0.6, 7), (Math.random() < 0.5 ? -1 : 1) * rnd(1.8, 9)); it.v.set(-rnd(26, 33), rnd(-1, 1), rnd(-1.5, 1.5)); it.ground = false; return true; }
    for (let tries = 0; tries < 12; tries++) {
      const a = rnd(0, Math.PI * 2), d = initial ? rnd(2, R - 4) : rnd(10, R - 4), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      if (Math.abs(x) > half || Math.abs(z) > half || top(x, z) > 0.12 || inHole(x, z) || Math.abs(c.y) > 3) continue;
      it.p.set(x, 0.02, z); it.v.set(0, 0, 0); it.ground = true; it.rest = 0.02; it.r.x = it.k === "can" ? 0 : rnd(-0.08, 0.08); it.r.z = it.k === "can" ? 0 : rnd(-0.08, 0.08); return true;
    }
    it.encore = performance.now() + 150 + Math.random() * 200; it.p.set(0, -50, 0); it.ground = true; it.rest = -50; return false; // pas de place (à l'intérieur) : rangé sous la carte
  };
  const kick = (it, x, y, z) => { it.v.x += x; it.v.y += y; it.v.z += z; it.ground = false; it.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  let started = false;
  return {
    /** Explosion : tout ce qui est à moins de 10 m est soufflé. */
    blast(at) { for (const it of items) { const dx = it.p.x - at.x, dz = it.p.z - at.z, d = Math.hypot(dx, dz, it.p.y - at.y); if (d > 10) continue; const k = 1 - d / 10, h = Math.hypot(dx, dz) || 1, s = (light(it.k) ? 14 : 9) * k; kick(it, dx / h * s, (light(it.k) ? 7 : 5) * k + 1, dz / h * s); } },
    /** Impact de balle : petit sursaut. */
    hit(at) { for (const it of items) { const dx = it.p.x - at.x, dz = it.p.z - at.z; if (Math.abs(it.p.y - at.y) < 0.8 && dx * dx + dz * dz < 1) { const h = Math.hypot(dx, dz) || 1; kick(it, dx / h * 3, 2.2, dz / h * 3); } } },
    /** movers : [{ p, v }] (joueurs) — on bouscule ce qu'on frôle en marchant. */
    update(dt, cam, movers) {
      if (!started) { started = true; for (const it of items) place(it, cam, true); }
      gustT -= dt; if (gustT <= 0) { gust = gust ? 0 : 1; gustT = gust ? rnd(1.8, 3.2) : rnd(5, 11); }
      gustK += ((gust ? 1 : 0) - gustK) * Math.min(1, dt * 1.5);
      const ws = base + gustK * (T.rain === "heavy" ? 11 : 6.5), t = performance.now() / 1000;
      for (const it of items) {
        const p = it.p, v = it.v, L = light(it.k);
        if (stream) { // train : la feuille file le long du convoi
          it.bouge = true;
          v.y += (Math.sin(t * 3 + it.ph) * 2 - v.y * 0.5) * dt; v.z += Math.cos(t * 2.3 + it.ph) * 1.5 * dt; p.addScaledVector(v, dt);
          it.r.x += dt * 9; it.r.y += dt * 6; if (p.x < cam.x - 45) place(it, cam, false);
        } else {
          if (it.rest === -50 && p.y < -40) { if ((t * 1000 < it.encore || !place(it, cam, false)) && !it.bouge) continue; } // rangé faute de place : nouvel essai de temps en temps, pas à chaque image
          else if (p.distanceToSquared(cam) > R * R) place(it, cam, false);
          for (const m of movers) { const dx = p.x - m.p.x, dz = p.z - m.p.z, sp = Math.hypot(m.v.x, m.v.z); if (sp > 1.5 && dx * dx + dz * dz < 0.5 && Math.abs(p.y - m.p.y) < 1) kick(it, m.v.x * 0.5, L ? 2.2 : 1.2, m.v.z * 0.5); }
          if (it.ground) {
            if (L && gustK > 0.6 && Math.random() < dt * (it.k === "leaf" ? 1.2 : 0.7)) kick(it, wind.x * ws * 0.4, rnd(1.5, 3.5), wind.z * ws * 0.4); // une rafale soulève
            else if (!L && gustK > 0.4) { it.bouge = true; v.x += wind.x * ws * 0.08 * dt; v.z += wind.z * ws * 0.08 * dt; v.multiplyScalar(Math.max(0, 1 - dt * 1.5)); p.x += v.x * dt; p.z += v.z * dt; it.r.x += (v.x * wind.z - v.z * wind.x) * dt * 8; } // la canette roule
          } else {
            const drag = L ? 2.2 : 0.25; it.bouge = true;
            v.x += (wind.x * ws + (L ? Math.sin(t * 7 + it.ph) * 0.8 : 0) - v.x) * drag * dt; v.z += (wind.z * ws + (L ? Math.cos(t * 6 + it.ph) * 0.8 : 0) - v.z) * drag * dt;
            v.y -= (L ? 4 : 9.8) * dt; if (L) v.y = Math.max(v.y, -1.3); // papier et feuille planent
            const ox = p.x, oz = p.z, oy = p.y; p.addScaledVector(v, dt);
            it.r.x += it.w.x * dt; it.r.y += it.w.y * dt; it.r.z += it.w.z * dt; it.w.multiplyScalar(Math.max(0, 1 - dt * (L ? 0.6 : 0.3)));
            const h = Math.max(0.02, top(p.x, p.z) + 0.02);
            if (p.y < h) {
              if (oy >= h - 0.05) { p.y = h; v.set(v.x * 0.15, 0, v.z * 0.15); it.ground = true; it.rest = h; if (L) { it.r.x = rnd(-0.1, 0.1); it.r.z = rnd(-0.1, 0.1); } else { it.r.z = 0; it.r.x = 0; } } // posé
              else { p.x = ox; p.z = oz; v.x *= -0.4; v.z *= -0.4; } // un mur : il rebondit
            }
          }
        }
        if (!it.bouge) continue;
        it.bouge = false; m4.compose(p, q.setFromEuler(it.r), one);
        const s = it.s, i = it.i; if (rangeMatrice(s.table, s.bits, i * 16, m4.elements)) { if (i < s.de) s.de = i; if (i >= s.a) s.a = i + 1; }
      }
      for (const s of sets) if (s.a) { uploadSpan(s.im.instanceMatrix, s.de, s.a, true); s.de = s.table.length / 16; s.a = 0; }
    },
    /** Diagnostic (tests) : combien au sol, en l’air, trop loin du point c. */
    count(c) { const o = { n: 0, ground: 0, air: 0, far: 0, stored: 0 }; for (const it of items) { if (it.p.y < -10) { o.stored++; continue; } o.n++; if (it.ground) o.ground++; else o.air++; if (!stream && it.p.distanceTo(c) > R + 1) o.far++; } return o; },
    dispose() { for (const { im } of sets) { im.removeFromParent(); im.dispose(); } for (const g of Object.values(geos)) g.dispose(); for (const m of Object.values(mats)) m.dispose(); },
  };
}
