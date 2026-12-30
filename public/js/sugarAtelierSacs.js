// Sacs de la Saison 1, deuxième vague : vingt objets sculptés (repère : origine au milieu du dos, +z vers le joueur, -z vers l'extérieur).
import * as T from "three";
import { TAU, PI, sin, cos, abs, min, max, hypot, atan2, floor, mix, clamp, smooth, rnd, V, fade, sway, ball, rbox, box, cyl, ring, gem, lathe, panels, loft, limb, tube, band, rail, sculpt, sheet, plate, outline, starShape, heartShape, roundRect, clay, model } from "./sugarAtelier.js";

const ROSE = "#ff7fae", CREAM = "#fff1de", WHITE = "#fffaf4", MINT = "#8fe3cf", TEAL = "#2fb3b8", DEEP = "#14707e", SKY = "#7fd0ee", NAVY = "#2b3f70",
  LEMON = "#ffe08a", LILAC = "#b9a4f2", COCOA = "#6b3f35", CARAMEL = "#d98a3d", CHERRY = "#e0314f", INK = "#2b2140", LEAF = "#4f9a63";
const GOLD = { c: "#f3b94c", m: 0.55, r: 0.26 }, BRASS = { c: "#c98f3e", m: 0.6, r: 0.34 }, STEEL = { c: "#c9d2dd", m: 0.6, r: 0.28 };
const gloss = (c, r = 0.2) => ({ c, r }), cloth = c => ({ c, r: 0.88 }), lit = (c, k = 1) => ({ c, e: c, k, r: 0.4 });
const both = fn => { fn(1); fn(-1); };

let bare = false;
/** Coussin de dos, bretelles passées sur les épaules et boucles. */
function harness(k, c = NAVY, trim = GOLD, { w = 0.2, h = 0.28, y = -0.05 } = {}) {
  if (bare) return;
  const top = y + h / 2, soft = cloth(c), edge = [];
  k.add(rbox(w, h, 0.036, 0.016), { c: (p, o) => o.set(c).multiplyScalar(0.72 + 0.28 * smooth(y - h / 2, y + h / 2, p.y)), r: 0.88 }, 0, y, -0.008);
  both(s => k.add(sculpt(rbox(w * 0.4, h * 0.86, 0.02, 0.009), p => { p.z -= 0.006 * (1 - (p.x / (w * 0.2)) ** 2) * (0.6 + 0.4 * abs(cos(p.y * 34))); }), soft, s * w * 0.225, y, -0.024));
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, q = v => Math.sign(v) * abs(v) ** 0.32; edge.push([q(cos(a)) * (w / 2 - 0.002), y + q(sin(a)) * (h / 2 - 0.002), -0.025]); }
  k.add(tube(edge, 0.0036, { seg: 56, rad: 5, closed: true }), trim);
  both(s => {
    k.add(band([[s * w * 0.28, top - 0.03, -0.026], [s * w * 0.33, top + 0.045, -0.008], [s * w * 0.39, top + 0.07, 0.045], [s * w * 0.44, top + 0.045, 0.1], [s * w * 0.47, top - 0.015, 0.125]], 0.036, 0.012), soft);
    k.add(rbox(0.047, 0.026, 0.014, 0.004), trim, s * w * 0.335, top + 0.035, -0.016, -0.35);
  });
}
/** Nœud de ruban : deux boucles creuses, deux pans, un cœur. */
function bow(k, look, s, x, y, z, rx = 0, ry = 0, rz = 0) {
  k.at(x, y, z, rx, ry, rz, s, q => {
    both(i => {
      q.add(band([[0, 0, 0], [i * 0.5, 0.36, -0.1], [i * 1.02, 0.34, -0.18], [i * 1.12, -0.04, -0.2], [i * 0.72, -0.26, -0.12], [0, 0, 0.02]], t => 0.2 + 0.46 * sin(PI * t), 0.05, { seg: 18, side: [0, 0, 1] }), look);
      q.add(band([[i * 0.05, -0.05, -0.02], [i * 0.34, -0.62, -0.1], [i * 0.42, -1.12, -0.04], [i * 0.66, -1.62, -0.12]], t => 0.22 + 0.22 * t, 0.04, { seg: 12, side: [1, 0.3 * i, 0] }), look);
    });
    q.add(rbox(0.36, 0.36, 0.3, 0.13), look, 0, 0, -0.1);
  });
}
/** Bouffée de nuage : boules fondues, blanches au sommet et teintées dessous. */
const puff = (n, w, h, d, seed = 1, cell = 0.012, lo = "#ffc4dc", hi = WHITE) => clay(Array.from({ length: n }, (_, i) => {
  const a = i * 2.4 + seed, q = Math.sqrt((i + 0.5) / n), up = (1 - q) * 0.9 + 0.12 * sin(i * 3.1 + seed);
  return { p: [cos(a) * q * w * 0.5, up * h * 0.5, sin(a) * q * d * 0.5], r: h * mix(0.42, 0.24, q) * (0.9 + 0.2 * rnd(i + seed)), c: up > 0.3 ? hi : lo };
}), { cell, k: h * 0.16, soft: h * 0.14 });

const PACKS = {
  s1_zeppelin(k) { // dirigeable à fuseaux, nacelle éclairée, deux moteurs, fanion au vent
    harness(k, NAVY);
    k.add(lathe([[0, 0], [0.034, 0], [0.036, 0.012], [0.022, 0.018], [0.02, 0.05], [0.036, 0.056], [0.036, 0.068], [0, 0.068]], 20), GOLD, 0, 0.075, -0.05, PI / 2 + 0.5);
    k.at(0, 0.15, -0.205, 0.06, 0.42, 0.05, 1, q => {
      const hull = [[0, -0.285], [0.028, -0.272], [0.06, -0.215], [0.098, -0.11], [0.12, 0.0], [0.119, 0.085], [0.1, 0.165], [0.064, 0.228], [0.03, 0.256], [0, 0.266]];
      const r = y => { for (let i = 1; i < hull.length; i++) if (y <= hull[i][1]) return mix(hull[i - 1][0], hull[i][0], smooth(hull[i - 1][1], hull[i][1], y)); return 0; };
      panels(q, hull, 12, [CREAM, ROSE], { fine: 20, r: 0.42 }, 0, 0, 0, 0, 0, -PI / 2);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, L = []; for (let j = 0; j <= 10; j++) { const y = mix(-0.27, 0.252, j / 10); L.push([y, -(r(y) + 0.0012) * sin(a), (r(y) + 0.0012) * cos(a)]); } q.add(tube(L, 0.0022, { seg: 12, rad: 4, cap: false }), GOLD); }
      for (const [y, t] of [[-0.15, 0.004], [0.02, 0.005], [0.17, 0.004]]) q.add(ring(r(y) + 0.002, t, 40, 6), GOLD, y, 0, 0, 0, PI / 2);
      q.add(lathe([[0, 0.29], [0.012, 0.282], [0.034, 0.262], [0.046, 0.242], [0.044, 0.238], [0, 0.238]].reverse(), 20), GOLD, 0, 0, 0, 0, 0, -PI / 2);
      const fin = outline([[-0.31, 0.02], [-0.3, 0.115], [-0.255, 0.128], [-0.205, 0.085], [-0.15, 0.03], [-0.2, 0.015]], 36);
      for (const a of [0, PI, -PI / 2]) { q.at(0, 0, 0, a, 0, 0, 1, f => { f.add(plate(fin, 0.013, 0.005), { c: TEAL, r: 0.35 }); both(s => f.add(plate(starShape(0.019), 0.003, 0.001), CREAM, -0.25, 0.082, s * 0.0068)); }); }
      // nacelle
      q.add(loft(Array.from({ length: 13 }, (_, i) => { const u = i / 12, x = mix(-0.1, 0.115, u), e = Math.sqrt(max(0.02, 1 - abs(u * 2 - 1) ** 3.2)); return Array.from({ length: 16 }, (_, j) => { const a = j / 16 * TAU, c = cos(a), s = sin(a); return [x, -0.152 + 0.032 * e * Math.sign(s) * abs(s) ** 0.8, 0.036 * e * Math.sign(c) * abs(c) ** 0.8]; }); })), { c: fade("y", -0.03, 0.03, DEEP, TEAL), r: 0.3 });
      q.add(band([[-0.098, -0.146, 0], [0, -0.146, 0.0375], [0.112, -0.146, 0]], 0.004, 0.004, { side: [0, 1, 0] }), GOLD); q.add(band([[-0.098, -0.146, 0], [0, -0.146, -0.0375], [0.112, -0.146, 0]], 0.004, 0.004, { side: [0, 1, 0] }), GOLD);
      for (let i = 0; i < 4; i++) both(s => { const x = -0.05 + i * 0.036; q.add(cyl(0.0105, 0.0105, 0.006, 16), lit("#ffd27a", 0.9), x, -0.148, s * 0.0345, PI / 2); q.add(ring(0.0115, 0.0024, 16, 6), GOLD, x, -0.148, s * 0.0375); });
      for (const x of [-0.075, 0.085]) both(s => q.add(limb([x, -0.13, s * 0.022], [x * 1.25, -0.095, s * 0.05], 0.0028), GOLD));
      both(s => { // moteurs
        q.add(limb([0.0, -0.15, s * 0.03], [0.0, -0.13, s * 0.088], 0.0045), GOLD);
        q.add(lathe([[0, -0.034], [0.012, -0.03], [0.019, -0.008], [0.02, 0.012], [0.013, 0.024], [0, 0.026]], 16, 14), gloss(ROSE, 0.25), 0.0, -0.13, s * 0.095, 0, 0, -PI / 2);
        q.part(0.03, -0.13, s * 0.095, (t, m) => m.makeRotationX(t * 15 * s), p => { for (let i = 0; i < 3; i++) p.at(0, 0, 0, i * TAU / 3, 0, 0, 1, b => b.add(sculpt(ball(1, 10, 6), v => { v.x *= 0.0025; v.z *= 0.009; v.y *= 0.026; }), { c: CARAMEL, r: 0.4 }, 0.002, 0.026, 0)); p.add(ball(0.008, 12, 8), GOLD); });
      });
      // fanion rayé qui flotte derrière
      q.add(sheet((u, v) => [-0.29 - u * 0.17, 0.004 + (v - 0.5) * 0.05 * (1 - u * 0.72) - u * 0.03, 0.012 * sin(u * 7)], 20, 3, 0.002), { c: (p, o) => o.set(floor01(p.x * 34) ? CHERRY : CREAM), r: 0.9, w: (p, o) => { const u = clamp((-0.2 - p.x) / 0.2); sway(o, 0, 0.012 * u, 0.028 * u, p.x * 26, 9); } });
    });
    both(s => k.add(tube([[s * 0.02, 0.08, -0.06], [s * 0.05, 0.05, -0.12], [s * 0.075, 0.03, -0.18]], 0.0035, { seg: 8, rad: 5 }), cloth("#e8d3b0")));
  },
  s1_macarons(k) { // quatre macarons à collerette, ruban de satin, framboise
    harness(k, "#8b4a6b");
    k.add(sculpt(lathe([[0, -0.342], [0.1, -0.342], [0.165, -0.329], [0.178, -0.319], [0.174, -0.315], [0.1, -0.328], [0, -0.33]], 84), p => { const a = atan2(p.x, p.z), r = hypot(p.x, p.z), f = abs(sin(a * 7)) ** 0.7; if (r > 0.12) { const q = 1 - 0.05 * (1 - f) * smooth(0.12, 0.17, r); p.x *= q; p.z *= q; p.y += 0.004 * f; } }), GOLD, 0, 0, -0.18);
    const stack = [[0.156, "#ff8fb4", "#ffe1ea"], [0.146, "#a7e6c4", "#f2ffe9"], [0.134, "#c6b0f7", "#fff3fb"], [0.118, "#ffdd86", "#fff8df"]]; let y = -0.329;
    stack.forEach(([R, c, cream], i) => {
      const h = 0.044, foot = 0.013, fill = 0.02, tall = 2 * (h + foot) + fill, tilt = [0, 0.045, -0.055, 0.06][i], dx = [0, 0.006, -0.008, 0.005][i];
      k.at(dx, y + tall / 2, -0.18, tilt * 0.6, i, tilt, 1, q => {
        both(s => q.at(0, s * fill / 2, 0, 0, 0, 0, [1, s, 1], m => {
          m.add(lathe([[R * 0.6, foot * 0.4], [R * 0.985, foot * 0.7], [R * 0.992, foot + h * 0.24], [R * 0.95, foot + h * 0.56], [R * 0.82, foot + h * 0.84], [R * 0.5, foot + h * 0.99], [0, foot + h * 1.02]], 36, 11), { c, r: 0.46 });
          m.add(sculpt(lathe([[R * 0.86, -0.001], [R * 1.01, 0.001], [R * 1.035, foot * 0.45], [R * 1.015, foot * 0.95], [R * 0.93, foot]], 80), p => { const a = atan2(p.x, p.z), r = hypot(p.x, p.z); if (r > R * 0.95) { const n = 0.5 * sin(a * 31 + i) + 0.35 * sin(a * 47 + 2 * i) + 0.25 * sin(a * 19); const q = 1 + 0.02 * n; p.x *= q; p.z *= q; p.y += 0.0016 * sin(a * 41 + i); } }), { c: (p, o) => o.set(c).lerp(new T.Color(WHITE), 0.32), r: 0.9 });
        }));
        q.add(lathe([[R * 0.9, -fill * 0.55], [R * 0.955, -fill * 0.2], [R * 0.955, fill * 0.2], [R * 0.9, fill * 0.55]], 36), gloss(cream, 0.35));
      });
      y += tall - 0.0015;
    });
    const top = y, satin = gloss(CHERRY, 0.3);
    // ruban en croix et nœud
    k.add(band([[0, -0.325, -0.325], [0, -0.262, -0.3445], [0.002, -0.14, -0.3345], [-0.004, -0.02, -0.323], [0.002, 0.085, -0.3065], [0, top - 0.012, -0.262], [0, top + 0.004, -0.18], [0, top - 0.01, -0.09], [0, 0.0, -0.045]], 0.034, 0.005, { seg: 40 }), satin);
    bow(k, satin, 0.062, 0, 0.0, -0.33, 0.05);
    k.at(0.075, -0.105, -0.338, 0.1, -0.2, -0.3, 1, q => { q.add(plate(roundRect(0.05, 0.072, 0.01), 0.004, 0.0015), { c: CREAM, r: 0.8 }, 0, -0.036, 0); q.add(plate(heartShape(0.013), 0.003, 0.001), CHERRY, 0, -0.04, -0.003, 0, PI); q.add(ring(0.006, 0.0018, 14, 5), GOLD, 0, -0.008, 0); });
    k.add(tube([[0.012, -0.005, -0.345], [0.05, -0.05, -0.345], [0.077, -0.108, -0.34]], 0.0016, { seg: 10, rad: 5 }), GOLD);
    raspberry(k, 0.03, 0, top + 0.022, -0.18);
  },
  s1_theiere(k) { // théière de porcelaine peinte, vapeur en nuages
    harness(k, "#3f63a8", GOLD, { y: -0.04 });
    k.at(0, -0.06, -0.185, 0, 0, 0.05, 1, q => {
      const body = [[0.0, -0.128], [0.078, -0.128], [0.086, -0.118], [0.08, -0.106], [0.118, -0.082], [0.15, -0.03], [0.153, 0.012], [0.132, 0.058], [0.094, 0.088], [0.07, 0.097]];
      q.print(new T.LatheGeometry(new T.SplineCurve(body.map(([a, b]) => new T.Vector2(max(1e-4, a), b))).getPoints(34), 44), { w: 512, h: 256, r: 0.16, draw: porcelain }, 0, 0, 0, 0, PI);
      for (const [r, y] of [[0.087, -0.117], [0.071, 0.098]]) q.add(ring(r, 0.0042, 44, 8), GOLD, 0, y, 0, PI / 2);
      q.add(lathe([[0, 0.094], [0.068, 0.096], [0.069, 0.104], [0.056, 0.12], [0.03, 0.133], [0.012, 0.137], [0.0, 0.138]], 40, 20), { c: fade("y", 0, 0.1, "#fffaf2", "#e8f2ff"), r: 0.16 });
      q.add(ring(0.05, 0.002, 40, 6), { c: "#3f63a8", r: 0.2 }, 0, 0.1245, 0, PI / 2);
      q.add(puff(5, 0.05, 0.036, 0.04, 2, 0.006, "#ffe39a", "#fff0b8"), GOLD, 0, 0.143, 0);
      const wall = { c: "#fffaf2", r: 0.16 };
      q.add(tube([[-0.128, 0.052, 0], [-0.19, 0.083, 0], [-0.244, 0.062, 0], [-0.252, -0.004, 0], [-0.212, -0.058, 0], [-0.137, -0.062, 0]], t => 0.0125 + 0.004 * sin(PI * t), { seg: 30, rad: 10 }), wall);
      for (const p of [[-0.247, 0.045, 0, 0.35], [-0.2375, -0.034, 0, -0.55]]) q.add(ring(0.0175, 0.0035, 18, 6), GOLD, p[0], p[1], p[2], PI / 2, p[3]);
      q.add(tube([[0.118, -0.062, 0], [0.178, -0.046, 0], [0.205, 0.022, 0], [0.232, 0.082, 0], [0.262, 0.104, 0]], t => mix(0.037, 0.0165, smooth(0, 0.8, t)) + 0.004 * smooth(0.85, 1, t), { seg: 28, rad: 14, cap: false }), wall);
      q.add(ring(0.0205, 0.0036, 20, 6), GOLD, 0.262, 0.104, 0, 0, PI / 2, 0.62);
      // bouffées de vapeur : un chapelet de petits nuages
      for (const [x, y, z, s, ph] of [[0.29, 0.135, 0, 0.5, 0], [0.322, 0.19, -0.012, 0.8, 1.2], [0.3, 0.262, 0.006, 1.15, 2.3], [0.335, 0.345, -0.006, 0.72, 3.4]]) q.add(puff(7, 0.075, 0.056, 0.055, ph + 1, 0.009, "#ffd3e4"), { r: 1, w: (p, o) => sway(o, 0.012, 0.004, 0.005, ph, 3) }, x, y, z, 0, ph, 0, s);
    });
    // panier de cuir qui porte la théière
    const strap = { c: "#8a5638", r: 0.7 };
    k.add(ring(0.108, 0.0065, 44, 6), strap, 0, -0.158, -0.185, PI / 2);
    both(s => k.add(band([[s * 0.09, -0.04, -0.035], [s * 0.115, -0.13, -0.085], [s * 0.08, -0.188, -0.14], [0, -0.197, -0.185], [-s * 0.055, -0.189, -0.22], [-s * 0.078, -0.158, -0.262]], 0.02, 0.006, { side: [0, 0, 1], seg: 24 }), strap));
  },
  s1_biplan(k) { // biplan grimpeur : deux paires d'ailes, haubans, étoiles, hélice qui tourne
    harness(k, "#8a4a3a");
    k.at(0, 0, -0.155, 0, 0, 0, 1, q => {
      const wood = { c: CARAMEL, r: 0.5 }, paint = { c: fade("y", -0.3, 0.12, "#1f8f97", "#3cc4c4"), r: 0.28 };
      q.add(lathe([[0, -0.305], [0.012, -0.3], [0.022, -0.26], [0.044, -0.12], [0.06, 0.02], [0.067, 0.1], [0.066, 0.12]], 26, 24), paint);
      q.add(lathe([[0.05, 0.112], [0.074, 0.112], [0.079, 0.125], [0.079, 0.175], [0.07, 0.196], [0.052, 0.2], [0.05, 0.19]], 28), gloss(CREAM, 0.25)); q.add(ring(0.079, 0.0035, 32, 6), GOLD, 0, 0.13, 0, PI / 2);
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; q.add(cyl(0.011, 0.011, 0.03, 10), STEEL, sin(a) * 0.036, 0.186, cos(a) * 0.036); }
      for (const [z, y, half] of [[0.052, 0.012, 0.36], [-0.088, 0.052, 0.45]]) {
        const st = []; const R = 0.075, chord = 0.135;
        for (let i = 0; i <= 44; i++) st.push(mix(-half, half, i / 44)); for (const b of [half * 0.8, half * 0.72]) both(s => st.push(s * b - 0.0004, s * b + 0.0004)); st.sort((a, b) => a - b);
        q.add(loft(st.map(x => { const e = max(0, abs(x) - half + R) / R, c = chord * Math.sqrt(max(0.004, 1 - e * e)) / 2; return Array.from({ length: 14 }, (_, j) => { const a = j / 14 * TAU; return [x, y + c * cos(a), z + 0.0085 * sin(a) * (0.75 + 0.35 * cos(a)) * (1 - 0.55 * e)]; }); })), { c: (p, o) => o.set(abs(p.x) > half * 0.8 ? ROSE : abs(p.x) > half * 0.72 ? WHITE : CREAM), r: 0.5 });
        for (let i = -4; i <= 4; i++) if (i) q.add(box(0.002, chord * 0.9, 0.0025), { c: "#e6cfa9", r: 0.7 }, i * half * 0.17, y, z - 0.0085);
        if (z < 0) both(s => { const x = s * half * 0.52; q.add(cyl(0.041, 0.041, 0.005, 28), gloss(TEAL, 0.4), x, y, z - 0.0095, PI / 2); q.add(cyl(0.034, 0.034, 0.006, 28), WHITE, x, y, z - 0.0102, PI / 2); q.add(plate(starShape(0.031), 0.006, 0.002), gloss(CHERRY, 0.35), x, y, z - 0.013); });
      }
      for (const x of [0.12, 0.3]) both(s => { for (const d of [-0.035, 0.035]) q.add(limb([s * x, 0.012 + d, 0.046], [s * x, 0.052 + d, -0.082], 0.0045), wood); q.add(tube([[s * x, -0.023, 0.046], [s * x, 0.087, -0.082]], 0.0012, { seg: 2, rad: 4 }), STEEL); });
      both(s => { q.add(tube([[s * 0.12, 0.012, 0.046], [s * 0.3, 0.052, -0.082]], 0.0012, { seg: 2, rad: 4 }), STEEL); q.add(tube([[s * 0.3, 0.012, 0.046], [s * 0.12, 0.052, -0.082]], 0.0012, { seg: 2, rad: 4 }), STEEL); q.add(limb([s * 0.03, 0.05, -0.05], [s * 0.055, 0.06, -0.083], 0.004), wood); });
      // empennage
      const tail = outline([[-0.13, -0.265], [-0.128, -0.295], [-0.05, -0.318], [0.05, -0.318], [0.128, -0.295], [0.13, -0.265], [0.05, -0.24], [-0.05, -0.24]], 40);
      q.add(plate(tail, 0.012, 0.004), gloss(CREAM, 0.45)); q.at(0, 0, 0, 0, PI / 2, 0, 1, f => f.add(plate(outline([[0.01, -0.315], [0.075, -0.312], [0.102, -0.28], [0.085, -0.245], [0.02, -0.2]], 30), 0.012, 0.004), gloss(ROSE, 0.4)));
      // poste de pilotage : bourrelet de cuir, pare-brise, écharpe
      q.add(ring(0.03, 0.0085, 26, 8), { c: "#8a4a3a", r: 0.6 }, 0, -0.045, -0.047, 0.12, 0, 0, [1, 1.35, 1]); q.add(ball(0.03, 16, 10), "#3a2430", 0, -0.045, -0.034, 0, 0, 0, [0.95, 1.3, 0.5]);
      q.glass(sheet((u, v) => { const a = (u - 0.5) * 2.2; return [sin(a) * 0.032, 0.004 + v * 0.012, -0.048 - cos(a) * 0.004 - v * 0.034]; }, 10, 3, 0.002), { c: "#bfeaff", o: 0.45, side: T.DoubleSide });
      q.add(sheet((u, v) => [0.02 + 0.05 * u + 0.01 * sin(u * 8), -0.05 - u * 0.2, -0.062 - 0.02 * sin(u * 3) + (v - 0.5) * 0.036], 18, 3, 0.003), { c: (p, o) => o.set(floor01(p.y * 26) ? CHERRY : "#ff8f9c"), r: 0.9, w: (p, o) => { const u = clamp((-0.05 - p.y) / 0.2); sway(o, 0.03 * u, 0, 0.016 * u, p.y * 24, 10); } });
      q.part(0, 0.222, 0, (t, m) => m.makeRotationY(t * 19), p => {
        p.add(lathe([[0, -0.022], [0.034, -0.022], [0.032, 0], [0.018, 0.026], [0, 0.036]], 22, 14), GOLD);
        both(s => p.add(loft(Array.from({ length: 11 }, (_, i) => { const u = i / 10, w = 0.017 * (0.5 + 0.9 * sin(PI * min(1, u * 0.9 + 0.12))), tw = 0.9 - 0.65 * u; return Array.from({ length: 10 }, (_, j) => { const a = j / 10 * TAU, y = cos(a) * w, h = sin(a) * 0.004; return [s * (0.016 + u * 0.142), y * sin(tw) + h * cos(tw), (y * cos(tw) - h * sin(tw)) * s]; }); })), { c: (p2, o) => o.set(abs(p2.x) > 0.13 ? ROSE : CARAMEL), r: 0.35 }));
        p.glass(new T.CircleGeometry(0.158, 40).rotateX(-PI / 2), { c: "#fff6e6", o: 0.1, side: T.DoubleSide });
      });
    });
  },
  s1_billes(k) { // distributeur de boules de gomme : globe plein, manivelle, trappe
    harness(k, "#7a2745");
    k.at(0, 0, -0.17, 0, 0, 0, 1, q => {
      const red = gloss("#f0476f", 0.18);
      q.add(lathe([[0, -0.345], [0.128, -0.345], [0.134, -0.338], [0.134, -0.326], [0.118, -0.312], [0.104, -0.29], [0.1, -0.24], [0.103, -0.19], [0.12, -0.165], [0.126, -0.15], [0.126, -0.14], [0.1, -0.136], [0, -0.136]], 44, 0), red);
      for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * TAU; if (cos(a) < -0.72) continue; q.add(tube([[sin(a) * 0.112, -0.302, cos(a) * 0.112], [sin(a) * 0.101, -0.24, cos(a) * 0.101], [sin(a) * 0.11, -0.176, cos(a) * 0.11]], 0.006, { seg: 8, rad: 6 }), gloss("#ff86a5", 0.2)); }
      for (const [r, y] of [[0.135, -0.332], [0.127, -0.145]]) q.add(ring(r, 0.0045, 48, 8), GOLD, 0, y, 0, PI / 2);
      // façade : plaque, fente, manivelle, trappe et boule gagnée
      q.at(0, -0.232, -0.098, 0, PI, 0, 1, f => {
        f.add(plate(roundRect(0.092, 0.112, 0.016), 0.02, 0.006), { c: "#fff3e4", r: 0.3 }); f.add(plate(roundRect(0.078, 0.098, 0.012), 0.008, 0.002), STEEL, 0, 0, 0.008);
        f.add(box(0.026, 0.0045, 0.003), INK, 0, 0.037, 0.0125);
        f.add(cyl(0.024, 0.026, 0.01, 26), GOLD, 0, 0.009, 0.014, PI / 2);
        f.add(plate(roundRect(0.05, 0.03, 0.01), 0.016, 0.004), { c: "#5c1f37", r: 0.6 }, 0, -0.033, 0.008); f.add(ball(0.0115, 14, 10), gloss(SKY, 0.14), 0.004, -0.034, 0.02);
      });
      q.part(0, -0.223, -0.118, (t, m) => m.makeRotationZ(-PI * 0.5 * (Math.floor(t / 5) + smooth(0, 0.7, t % 5))), p => { p.add(rbox(0.012, 0.05, 0.01, 0.004), GOLD, 0, 0, 0); p.add(rbox(0.05, 0.012, 0.01, 0.004), GOLD, 0, 0, 0); p.add(ball(0.008, 12, 8), GOLD, 0, 0, -0.006); });
      // boules rangées en couches serrées, seule la peau visible est gardée
      const R = 0.142, b = 0.0238, cy = -0.012, hues = [ROSE, "#54cfd0", LEMON, "#f4576d", LILAC, "#ff9d4d", WHITE, "#7fd97f"], drop = ball(1, 9, 6);
      let n = 0; for (let l = -5; l <= 3; l++) for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
        const x = (i + ((l + 20) % 2) * 0.5 + (abs(j) % 2) * 0.5) * b * 1.98 + (rnd(i * 7 + j * 13 + l * 29) - 0.5) * 0.006, z = (j * 0.87 + ((l + 20) % 2) * 0.29) * b * 1.98, y = l * b * 1.64 + (rnd(i + j * 5 + l * 11) - 0.5) * 0.005, d = hypot(x, y, z);
        if (d > R - b * 0.9 || (d < R - b * 3 && y < 0.03)) continue; q.add(drop, gloss(hues[(n++ * 5 + abs(l) * 3) % hues.length], 0.16), x, cy + y, z, 0, 0, 0, b);
      }
      q.glass(ball(R, 40, 28), { c: "#eafaff", o: 0.17, r: 0.03 }, 0, cy, 0);
      for (const [a0, a1, e0, e1, w] of [[-2.62, -2.2, 0.05, 0.75, 0.016], [-2.06, -1.98, 0.86, 0.95, 0.012]]) q.glass(tube(Array.from({ length: 7 }, (_, i) => { const a = mix(a0, a1, i / 6), e = mix(e0, e1, i / 6); return [sin(a) * cos(e) * R, cy + sin(e) * R, cos(a) * cos(e) * R]; }), t => 0.001 + w * 0.5 * sin(PI * t) ** 0.6, { seg: 14, rad: 8, sec: x => 1 }), { c: "#ffffff", o: 0.55, r: 0.1, e: "#ffffff", k: 0.4, order: 2 });
      q.add(lathe([[0, 0.112], [0.076, 0.112], [0.082, 0.118], [0.08, 0.128], [0.064, 0.146], [0.034, 0.158], [0, 0.16]], 36), red); q.add(ring(0.081, 0.004, 40, 8), GOLD, 0, 0.118, 0, PI / 2);
      q.add(lathe([[0, 0.156], [0.012, 0.158], [0.01, 0.166], [0.02, 0.18], [0.014, 0.196], [0, 0.2]], 20, 16), GOLD);
    });
  },
  s1_borne(k) { // borne d'arcade miniature : écran animé, manche, boutons, monnayeur
    harness(k, "#3a2a6b", { c: "#ff7ac0", r: 0.4 });
    const side = [[0.045, -0.335], [0.045, 0.2], [0.075, 0.222], [0.215, 0.214], [0.226, 0.15], [0.185, 0.132], [0.205, 0.0], [0.272, -0.048], [0.272, -0.078], [0.232, -0.1], [0.232, -0.335]];
    k.at(0, 0, 0, 0, PI / 2, 0, 1, q => { // le profil est dessiné dos au joueur, puis tourné
      q.add(plate(side.map(([a, b]) => [a + 0.004 * (a < 0.1 ? 1 : -1), b - 0.004]), 0.212, 0.004), { c: fade("y", -0.33, 0.2, "#3b2a78", "#6b4fc4"), r: 0.45 });
      both(s => {
        q.add(plate(side, 0.014, 0.005), { c: fade("y", -0.33, 0.2, "#ff5c9f", "#ff9ec6"), r: 0.35 }, 0, 0, s * 0.112);
        q.add(tube(rail(side.map(([a, b]) => [a, b, 0]), 0.007), 0.0048, { seg: 130, rad: 5, closed: true }), { c: "#7ff0ff", e: "#5fe6ff", k: 0.7, r: 0.4 }, 0, 0, s * 0.1125);
        for (const [x, y, r, c] of [[0.13, -0.12, 0.05, LEMON], [0.1, -0.22, 0.026, "#7ff0ff"], [0.17, 0.07, 0.03, WHITE]]) q.add(plate(starShape(r, r * 0.5, 5, 0.3), 0.004, 0.0015), { c, r: 0.4 }, x, y, s * 0.12);
      });
    });
    const face = { w: 256, h: 64, glow: 1.15, r: 0.3, draw: marquee };
    k.print(new T.PlaneGeometry(0.2, 0.05), face, 0, 0.183, -0.2225, 0.17, PI, 0);
    k.at(0, 0.066, -0.1985, -0.151, PI, 0, 1, q => {
      q.add(plate(roundRect(0.206, 0.136, 0.01), 0.008, 0.003), { c: "#17122e", r: 0.35 });
      q.print(new T.PlaneGeometry(0.176, 0.112), { w: 512, h: 96, glow: 1.25, r: 0.15, draw: arcadeScreen, tick: (t, m) => { m.repeat.x = 0.25; m.offset.x = floor(t * 5) % 4 * 0.25; } }, 0, 0, 0.0055);
    });
    k.at(0, -0.02, -0.236, 0.95, PI, 0, 1, q => { // pupitre
      q.add(rbox(0.21, 0.07, 0.012, 0.005), { c: "#2a2152", r: 0.4 });
      q.add(cyl(0.015, 0.018, 0.006, 20), "#120e26", -0.058, 0, 0.007, PI / 2); q.add(limb([-0.058, 0, 0.006], [-0.052, 0.007, 0.036], 0.0036), STEEL); q.add(ball(0.0125, 18, 12), gloss("#ff3d6e", 0.15), -0.051, 0.0085, 0.043);
      [[0.012, 0.004, "#ffe36a"], [0.043, 0.012, "#6af0c8"], [0.074, 0.004, "#ff7ac0"]].forEach(([x, y, c]) => { q.add(cyl(0.0125, 0.0125, 0.005, 20), "#120e26", x, y, 0.007, PI / 2); q.add(lathe([[0, 0], [0.01, 0], [0.0095, 0.006], [0.006, 0.0085], [0, 0.009]], 18), lit(c, 0.55), x, y, 0.007, PI / 2); });
    });
    k.at(0, -0.205, -0.233, 0, PI, 0, 1, q => { // monnayeur
      q.add(plate(roundRect(0.12, 0.15, 0.01), 0.008, 0.003), { c: "#221a45", r: 0.5 }); q.add(plate(roundRect(0.1, 0.128, 0.007), 0.007, 0.002), { c: "#3d3170", r: 0.45 }, 0, 0, 0.003);
      both(s => { q.add(rbox(0.032, 0.044, 0.008, 0.003), STEEL, s * 0.024, 0.026, 0.008); q.add(rbox(0.019, 0.026, 0.006, 0.002), lit("#ff4a6a", 0.8), s * 0.024, 0.028, 0.0105); q.add(box(0.0025, 0.015, 0.003), INK, s * 0.024, 0.028, 0.014); q.add(rbox(0.026, 0.02, 0.006, 0.003), INK, s * 0.024, -0.034, 0.006); });
    });
    both(s => k.add(rbox(0.03, 0.02, 0.16, 0.006), { c: INK, r: 0.7 }, s * 0.09, -0.343, -0.14));
  },
  s1_nuagetto(k) { // nuage endormi, arc-en-ciel dans le dos, gouttes et étoiles suspendues
    harness(k, "#7d8fd6", { c: WHITE, r: 0.5 });
    ["#ff8fb6", "#ffc98a", "#ffe89a", "#9be8cf", "#a9b6f7"].forEach((c, i) => k.add(sculpt(ring(0.216 - i * 0.0185, 0.0098, 44, 7, PI), p => { p.y *= 1.05; }), { c, r: 0.5 }, 0, -0.075, -0.095));
    const L = [[0, -0.075, -0.17, 0.112], [-0.105, -0.1, -0.165, 0.083], [0.11, -0.095, -0.165, 0.088], [-0.175, -0.135, -0.155, 0.052], [0.18, -0.13, -0.155, 0.055], [-0.055, 0.0, -0.16, 0.074], [0.058, 0.012, -0.158, 0.08], [0.0, -0.15, -0.16, 0.075], [0.095, -0.158, -0.16, 0.056], [-0.095, -0.158, -0.16, 0.056], [-0.135, -0.045, -0.155, 0.055], [0.142, -0.035, -0.155, 0.057], [0.004, 0.052, -0.156, 0.052], [-0.205, -0.115, -0.15, 0.034]];
    k.add(clay(L.map(([x, y, z, r]) => ({ p: [x, y, z], r, s: [1, 0.96, 0.82], c: y < -0.12 ? "#ffc6dd" : y < -0.05 ? "#ffeaf2" : WHITE })), { cell: 0.0135, k: 0.014, soft: 0.03, ao: 0.5 }), { r: 0.95 });
    k.at(0, -0.075, -0.258, 0.02, PI, 0, 1, f => {
      both(s => { f.add(tube([[s * 0.031, 0.004, 0.004], [s * 0.043, -0.009, 0.0065], [s * 0.057, -0.009, 0.003], [s * 0.067, 0.005, -0.004]], 0.0034, { seg: 12, rad: 6 }), { c: "#6a4a78", r: 0.5 }); for (const [x, y, a] of [[0.052, -0.013, 0.1], [0.064, -0.006, 0.7]]) f.add(limb([s * x, y, 0.003], [s * (x + 0.007 * sin(a + 0.3)), y - 0.008, 0.0035], 0.0014), "#6a4a78"); f.add(ball(1, 14, 10), "#ff9dbd", s * 0.073, -0.026, -0.0085, 0, s * 0.5, 0, [0.0165, 0.0105, 0.004]); });
      f.add(tube([[-0.0125, -0.02, 0.0072], [-0.006, -0.0268, 0.008], [0, -0.0215, 0.0082], [0.006, -0.0268, 0.008], [0.0125, -0.02, 0.0072]], 0.0028, { seg: 16, rad: 6 }), { c: "#6a4a78", r: 0.5 });
    });
    // bonnet de nuit
    k.at(0.05, 0.075, -0.165, -0.12, 0, -0.42, 1, q => {
      q.add(ring(0.052, 0.0135, 30, 10), cloth(WHITE), 0, 0, 0, PI / 2);
      q.add(tube([[0, 0, 0], [0.002, 0.05, 0], [0.028, 0.098, -0.004], [0.075, 0.108, -0.012], [0.11, 0.075, -0.02]], t => mix(0.05, 0.008, t ** 0.8), { seg: 26, rad: 18, cap: false }), { c: (p, o) => o.set(floor01((p.x * 0.5 + p.y) * 42) ? "#8f7fe6" : "#c9bcff"), r: 0.85 });
      q.add(puff(6, 0.03, 0.03, 0.03, 3, 0.0065, "#ffe6ef"), { r: 1 }, 0.114, 0.066, -0.021);
    });
    [[-0.15, 0.1, 0, SKY], [-0.078, 0.155, 1, LEMON], [0.0, 0.112, 0, "#a9b6f7"], [0.08, 0.165, 1, "#ffb0cb"], [0.152, 0.105, 0, "#8fe3cf"]].forEach(([x, d, star, c], i) => {
      const y0 = -0.19, w = (p, o) => { const u = clamp((y0 - p.y) / 0.16); sway(o, 0.02 * u, 0, 0.012 * u, i * 1.4, 2); };
      k.add(tube([[x, y0, -0.16], [x, y0 - d + 0.02, -0.16]], 0.0013, { seg: 5, rad: 4 }), { c: "#fff6fb", r: 0.8, w });
      if (star) k.add(plate(starShape(0.024, 0.0125, 5), 0.013, 0.005), { c, r: 0.25, w }, x, y0 - d, -0.16); else k.add(lathe([[0, -0.021], [0.011, -0.017], [0.0145, -0.006], [0.0105, 0.007], [0.003, 0.02], [0, 0.023]], 18, 16), { c, r: 0.12, w }, x, y0 - d, -0.16);
    });
  },
  s1_carrousel(k) { // manège qui tourne : chapiteau rayé, chevaux sur leurs barres, ampoules
    harness(k, "#b8416f");
    k.at(0, 0, -0.178, 0, 0, 0, 1, q => {
      q.add(lathe([[0, -0.335], [0.142, -0.335], [0.15, -0.325], [0.15, -0.312], [0.138, -0.302], [0.138, -0.284], [0.146, -0.276], [0.146, -0.266], [0, -0.266]], 48), { c: (p, o) => o.set(p.y > -0.305 && p.y < -0.28 ? CREAM : ROSE), r: 0.35 });
      for (const [r, y] of [[0.151, -0.318], [0.147, -0.271]]) q.add(ring(r, 0.0035, 48, 6), GOLD, 0, y, 0, PI / 2);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; q.add(ball(0.0062, 10, 7), lit(i % 2 ? "#fff0b8" : "#ffd27a", 1.1), sin(a) * 0.141, -0.293, cos(a) * 0.141); }
      q.add(cyl(0.012, 0.012, 0.36, 16), GOLD, 0, -0.09, 0);
      // chapiteau : toile à fuseaux, lambrequin festonné, boule et fanion
      panels(q, [[0.152, 0.062], [0.146, 0.074], [0.1, 0.1], [0.052, 0.14], [0.018, 0.176], [0.006, 0.19]], 16, [CREAM, "#ff6d9c"], { seg: 3, fine: 12, r: 0.55 });
      q.add(cyl(0.15, 0.15, 0.006, 40), { c: "#f7cf9a", r: 0.8 }, 0, 0.0615, 0);
      for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU; q.at(sin(a) * 0.1505, 0.064, cos(a) * 0.1505, 0, a, 0, 1, f => { f.add(plate(outline([[-0.0295, 0.004], [-0.0295, -0.018], [-0.016, -0.036], [0, -0.041], [0.016, -0.036], [0.0295, -0.018], [0.0295, 0.004]], 16), 0.006, 0.0018, { steps: 1 }), { c: i % 2 ? "#ff6d9c" : CREAM, r: 0.55 }); f.add(ball(0.0045, 8, 6), GOLD, 0, -0.042, 0); }); }
      q.add(ring(0.153, 0.0045, 48, 8), GOLD, 0, 0.066, 0, PI / 2); q.add(ball(0.0125, 16, 12), GOLD, 0, 0.196, 0); q.add(cyl(0.0022, 0.0022, 0.06, 6), GOLD, 0, 0.232, 0);
      q.add(sheet((u, v) => [u * 0.062, 0.24 + (v - 0.5) * 0.034 * (1 - u), 0.006 * sin(u * 6)], 10, 3, 0.002), { c: TEAL, r: 0.8, w: (p, o) => sway(o, 0, 0, 0.01 * clamp(p.x / 0.06), p.x * 40, 9) });
      const horse = clay([
        { a: [-0.026, 0, 0], b: [0.022, 0.003, 0], r: 0.0165, r2: 0.0155, c: WHITE }, { a: [0.026, 0.008, 0], b: [0.042, 0.034, 0], r: 0.0115, r2: 0.0085, c: WHITE }, { a: [0.043, 0.037, 0], b: [0.062, 0.027, 0], r: 0.0088, r2: 0.0062, c: WHITE },
        { a: [0.041, 0.043, 0.004], b: [0.04, 0.052, 0.005], r: 0.0032, r2: 0.0015, c: WHITE }, { a: [0.041, 0.043, -0.004], b: [0.04, 0.052, -0.005], r: 0.0032, r2: 0.0015, c: WHITE },
        ...[[0.022, 0.044, -0.014, 0.05, -0.034, 0.008], [0.02, 0.036, -0.022, 0.028, -0.04, -0.008], [-0.028, -0.04, -0.02, -0.056, -0.034, 0.009], [-0.026, -0.034, -0.024, -0.046, -0.042, -0.009]].flatMap(([x0, x1, y1, x2, y2, z]) => [{ a: [x0, -0.006, z], b: [x1, y1, z], r: 0.0072, r2: 0.0048, c: WHITE }, { a: [x1, y1, z], b: [x2, y2, z], r: 0.0046, r2: 0.0042, c: "#ffd9e6" }]),
      ], { cell: 0.0074, k: 0.007, soft: 0.003, ao: 0.35 });
      q.part(0, 0, 0, (t, m) => m.makeRotationY(-t * 0.7), p => {
        p.add(lathe([[0.012, -0.262], [0.05, -0.262], [0.044, -0.24], [0.036, -0.2], [0.036, 0.03], [0.05, 0.056]], 8), { c: "#ffe9c9", r: 0.3 });
        for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; p.add(plate(roundRect(0.019, 0.09, 0.008), 0.004, 0.001), i % 2 ? { c: "#bfeef0", m: 0.5, r: 0.12 } : gloss(ROSE, 0.3), sin(a) * 0.0355, -0.09, cos(a) * 0.0355, 0, a, 0); }
        const L = ["#8f7fe6", CHERRY, TEAL, "#f0a23c", "#ff7fae"];
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, y = i % 2 ? -0.13 : -0.165; p.at(sin(a) * 0.098, 0, cos(a) * 0.098, 0, a, 0, 1, f => {
          f.add(tube(Array.from({ length: 2 }, (_, j) => [0, mix(-0.264, 0.062, j), 0]), 0.0038, { seg: 34, rad: 5, sec: (b, t) => 1 + 0.18 * sin(b * 2 + t * 60) }), GOLD);
          f.at(0, y, 0, 0, 0, 0.06, 1, h => { h.add(horse, { c: "#ffffff", r: 0.35 }); h.add(sculpt(ball(1, 12, 8), v => { v.x *= 0.0155; v.y *= 0.011; v.z *= 0.0178; }), gloss(L[i], 0.35), 0, 0.0085, 0);
            h.add(tube([[0.046, 0.05, 0], [0.034, 0.042, 0], [0.026, 0.024, 0], [0.016, 0.018, 0]], t => 0.0048 * (0.7 + 0.5 * sin(PI * t)), { seg: 9, rad: 6 }), gloss(L[i], 0.5)); h.add(tube([[-0.04, 0.008, 0], [-0.056, 0.008, 0], [-0.062, -0.01, 0], [-0.058, -0.03, 0]], t => 0.0055 * sin(PI * (0.25 + 0.72 * t)), { seg: 9, rad: 6 }), gloss(L[i], 0.5));
            both(s => h.add(ball(0.0016, 6, 5), INK, 0.05, 0.039, s * 0.0075)); });
        }); }
      });
    });
  },
  s1_cupcake(k) { // caissette plissée, crème pochée en spirale, vermicelles, cerise
    harness(k, "#6b3f35", { c: "#ffb9d2", r: 0.5 });
    k.at(0, 0, -0.185, 0, 0, 0, 1, q => {
      const wave = (p, amp) => { const a = atan2(p.x, p.z), f = cos(a * 26) * amp; p.x *= 1 + f; p.z *= 1 + f; };
      q.add(sculpt(lathe([[0, -0.345], [0.099, -0.345], [0.104, -0.336], [0.124, -0.24], [0.146, -0.155], [0.149, -0.15], [0.143, -0.15], [0.12, -0.2]], 156), p => { if (hypot(p.x, p.z) > 0.05) wave(p, 0.036); }), { c: (p, o, n, l) => { const f = cos(atan2(l.x, l.z) * 13); o.set("#ff7fab").lerp(new T.Color("#fff3f7"), smooth(-0.25, 0.25, f)).multiplyScalar(0.84 + 0.16 * smooth(-0.34, -0.2, p.y)); }, r: 0.75 });
      q.add(lathe([[0.1, -0.19], [0.126, -0.17], [0.134, -0.15], [0.126, -0.13], [0, -0.115]], 40, 12), { c: "#d9964f", r: 0.85 });
      const turns = 3.15, path = Array.from({ length: 60 }, (_, i) => { const u = i / 59, a = u * turns * TAU + 0.6, r = 0.094 * (1 - u) ** 0.85 + 0.002; return [sin(a) * r, -0.123 + 0.225 * u ** 0.92, cos(a) * r]; });
      const cream = tube(path, t => 0.0515 * (1 - 0.66 * t) * (t > 0.94 ? 1 - ((t - 0.94) / 0.06) * 0.85 : 1), { seg: 120, rad: 24, sec: (a, t) => 1 + 0.19 * abs(cos(3 * a + t * 6)) - 0.08 });
      q.add(cream, { c: (p, o) => o.set("#ff9cc0").lerp(new T.Color("#fff1f6"), smooth(-0.15, 0.1, p.y) * 0.75), r: 0.42 }); q.add(lathe([[0.1, -0.14], [0.085, -0.06], [0.05, 0.02], [0.01, 0.08]], 20), "#f58bb3");
      const hues = ["#54cfd0", LEMON, "#f4576d", LILAC, WHITE], C = cream.attributes.position, N = cream.attributes.normal, pill = limb([0, -0.0052, 0], [0, 0.0052, 0], 0.0031, 0.0031, 1, 6), qq = new T.Quaternion(), e = new T.Euler();
      for (let i = 0, n = 0; i < 400 && n < 64; i++) { const j = floor(rnd(i) * C.count), ny = N.getY(j); if (ny < -0.05) continue; const p = V().fromBufferAttribute(C, j), m = V().fromBufferAttribute(N, j), side = V(rnd(i + 7) - 0.5, rnd(i + 9) - 0.5, rnd(i + 11) - 0.5).cross(m).normalize(); if (hypot(p.x, p.z) < 0.02) continue; e.setFromQuaternion(qq.setFromUnitVectors(V(0, 1, 0), side)); q.add(pill, gloss(hues[n++ % 5], 0.3), p.x + m.x * 0.0018, p.y + m.y * 0.0018, p.z + m.z * 0.0018, e.x, e.y, e.z); }
      q.add(sculpt(ball(0.0315, 26, 18), p => { const r = hypot(p.x, p.z); if (p.y > 0) p.y -= 0.009 * Math.exp(-((r / 0.011) ** 2)); }), gloss("#e3203f", 0.1), 0.002, 0.121, 0.002);
      q.add(tube([[0.002, 0.143, 0.002], [0.008, 0.172, 0.004], [0.028, 0.2, 0.002]], t => 0.0022 + 0.0016 * t * t, { seg: 10, rad: 6 }), LEAF);
      q.at(-0.062, 0.05, -0.03, 0.35, 0.3, 0.42, 1, f => { f.add(tube([[0, -0.07, 0], [0, 0.085, 0]], 0.0125, { seg: 30, rad: 14, cap: false, sec: (a, t) => 1 + 0.05 * sin(a * 2 + t * 44) }), { c: (p, o) => o.set("#e0a05a"), r: 0.7 }); f.add(cyl(0.0085, 0.0085, 0.002, 14), COCOA, 0, 0.085, 0); });
      q.at(0.07, 0.05, -0.05, -0.25, 0.1, -0.3, 1, f => { f.add(cyl(0.0022, 0.0022, 0.13, 6), "#f6e3bf", 0, 0.01, 0); f.add(plate(heartShape(0.026), 0.007, 0.003), gloss(CHERRY, 0.4), 0, 0.09, 0); f.add(plate(heartShape(0.017), 0.009, 0.002), gloss("#ff8ba0", 0.4), 0, 0.09, 0); });
    });
  },
  s1_musique(k) { // boîte à musique ouverte : miroir, danseuse qui tourne, clef remontoir, notes
    harness(k, "#6a3b6e");
    const lacquer = { c: fade("y", -0.32, -0.18, "#c8407a", "#f277a6"), r: 0.18 };
    k.at(0, 0, -0.165, 0, 0, 0, 1, q => {
      q.add(rbox(0.32, 0.135, 0.19, 0.014), lacquer, 0, -0.255, -0.01); q.add(rbox(0.3, 0.012, 0.17, 0.005), { c: "#6d1f45", r: 0.95 }, 0, -0.186, -0.01);
      for (const y of [-0.315, -0.193]) q.add(tube([[-0.156, y, -0.1], [0.156, y, -0.1], [0.156, y, 0.08], [-0.156, y, 0.08]].flatMap((p, i, a) => { const n = a[(i + 1) % 4], b = a[(i + 3) % 4], c = 0.012, d = (o) => { const l = hypot(o[0] - p[0], o[2] - p[2]); return [p[0] + (o[0] - p[0]) / l * c, y, p[2] + (o[2] - p[2]) / l * c]; }; return [d(b), d(n)]; }), 0.0046, { seg: 60, rad: 6, closed: true }), GOLD);
      both(s => { for (const z of [-0.09, 0.07]) q.add(lathe([[0, -0.345], [0.012, -0.343], [0.014, -0.334], [0.008, -0.325], [0.012, -0.318]], 14, 10), GOLD, s * 0.138, 0, z); });
      // médaillon et rinceaux dorés sur la façade
      q.at(0, -0.254, -0.106, 0, PI, 0, 1, f => { f.add(cyl(0.034, 0.034, 0.004, 30), GOLD, 0, 0, 0, PI / 2); f.add(cyl(0.029, 0.029, 0.006, 30), { c: CREAM, r: 0.3 }, 0, 0, 0, PI / 2); f.add(plate(heartShape(0.0165), 0.006, 0.002), gloss(CHERRY, 0.25), 0, 0, 0.004);
        both(s => { f.add(tube([[s * 0.04, 0, 0.001], [s * 0.066, 0.022, 0.001], [s * 0.092, 0.012, 0.001], [s * 0.09, -0.01, 0.001], [s * 0.074, -0.008, 0.001], [s * 0.078, 0.002, 0.001]], t => 0.0034 - 0.0014 * t, { seg: 26, rad: 6 }), GOLD); f.add(tube([[s * 0.06, 0.006, 0.001], [s * 0.084, -0.028, 0.001], [s * 0.116, -0.026, 0.001], [s * 0.124, -0.004, 0.001], [s * 0.11, 0.004, 0.001]], t => 0.0032 - 0.0014 * t, { seg: 22, rad: 6 }), GOLD); f.add(ball(0.005, 10, 8), GOLD, s * 0.118, 0.026, 0.001); }); });
      // couvercle ouvert et miroir
      q.at(0, -0.186, 0.082, 0.12, 0, 0, 1, f => {
        const arch = new T.Shape(); arch.moveTo(-0.158, 0); arch.lineTo(0.158, 0); arch.lineTo(0.158, 0.13); arch.bezierCurveTo(0.14, 0.2, 0.07, 0.205, 0, 0.235); arch.bezierCurveTo(-0.07, 0.205, -0.14, 0.2, -0.158, 0.13); arch.lineTo(-0.158, 0);
        f.add(plate(arch, 0.022, 0.007, { curve: 14 }), lacquer.r ? { c: fade("y", -0.18, 0.05, "#e0568e", "#ff9cc0"), r: 0.18 } : lacquer); f.at(0, 0.014, -0.008, 0, 0, 0, [0.86, 0.86, 1], g => { g.add(plate(arch, 0.012, 0.003, { curve: 14 }), GOLD); g.at(0, 0.008, -0.004, 0, 0, 0, [0.93, 0.93, 1], m => m.add(plate(arch, 0.007, 0.0015, { curve: 14 }), { c: fade("y", -0.18, 0.05, "#a9d8ee", "#f2fbff"), m: 0.35, r: 0.08 })); });
      });
      q.add(lathe([[0.034, -0.18], [0.036, -0.176], [0.03, -0.168], [0, -0.167]], 28), GOLD, 0, 0, -0.03);
      q.part(0, -0.167, -0.03, (t, m) => m.makeRotationY(t * 1.5), p => {
        const skin = "#ffe0d0", tulle = "#ffd0e2";
        p.add(clay([{ a: [0.004, 0.002, 0], b: [0.001, 0.052, 0], r: 0.0042, r2: 0.0066, c: skin }, { a: [0, 0.054, 0], b: [-0.03, 0.043, 0.004], r: 0.0066, r2: 0.005, c: skin }, { a: [-0.03, 0.043, 0.004], b: [-0.004, 0.027, 0.006], r: 0.005, r2: 0.0032, c: skin },
          { a: [0, 0.06, 0], b: [0, 0.088, 0], r: 0.0092, r2: 0.0102, c: "#ff6d9c" }, { a: [0, 0.095, 0], b: [0, 0.106, 0], r: 0.0045, c: skin }, { p: [0, 0.117, 0], r: 0.0128, s: [0.94, 1.06, 0.96], c: skin }, { p: [0, 0.121, 0.0035], r: 0.0132, c: "#8a4a35" }, { p: [0, 0.136, 0.003], r: 0.0072, c: "#8a4a35" },
          ...[1, -1].flatMap(s => [{ a: [s * 0.0105, 0.092, 0], b: [s * 0.03, 0.112, -0.002], r: 0.0038, r2: 0.0032, c: skin }, { a: [s * 0.03, 0.112, -0.002], b: [s * 0.009, 0.148, -0.002], r: 0.0032, r2: 0.0024, c: skin }])], { cell: 0.0048, k: 0.004, soft: 0.0016, ao: 0.3 }), { r: 0.5 });
        for (let j = 0; j < 3; j++) p.add(sculpt(lathe([[0.007, 0.062 - j * 0.003], [0.03, 0.064 - j * 0.004], [0.049 - j * 0.004, 0.058 - j * 0.005], [0.03, 0.0625 - j * 0.004], [0.007, 0.06 - j * 0.003]], 60), v => { const r = hypot(v.x, v.z), a = atan2(v.x, v.z); v.y += 0.0055 * sin(a * 11 + j * 2) * smooth(0.012, 0.05, r); }), { c: j ? "#ffb4d0" : tulle, r: 0.8 });
        p.add(ring(0.0055, 0.0016, 14, 5), GOLD, 0, 0.132, 0.003, PI / 2);
      });
      q.add(cyl(0.011, 0.011, 0.012, 18), GOLD, -0.165, -0.25, -0.01, 0, 0, PI / 2);
      q.part(-0.176, -0.25, -0.01, (t, m) => m.makeRotationX(-t * 1.1), p => { p.add(cyl(0.0045, 0.0045, 0.03, 12), GOLD, -0.008, 0, 0, 0, 0, PI / 2); both(s => p.add(sculpt(ring(0.0165, 0.0056, 24, 8), v => { v.y *= 1.15; }), GOLD, -0.028, s * 0.0185, 0, 0, PI / 2)); p.add(ball(0.0085, 12, 8), GOLD, -0.026, 0, 0); });
      // notes qui s'envolent
      [[-0.115, 0.06, -0.07, ROSE, 0.9, 0], [0.105, 0.125, -0.06, "#8f7fe6", 1.05, 1.7], [-0.02, 0.205, -0.075, TEAL, 0.8, 3.1]].forEach(([x, y, z, c, s, ph]) => { const w = (p, o) => sway(o, 0.008, 0.016, 0, ph, 3); q.at(x, y, z, 0, 0.25 * (x < 0 ? 1 : -1), 0.12, s, f => { const L = { c, r: 0.25, w }; f.add(sculpt(ball(1, 14, 10), v => { v.x *= 0.0145; v.y *= 0.0105; v.z *= 0.008; }), L, -0.018, -0.02, 0, 0, 0, 0.4); f.add(sculpt(ball(1, 14, 10), v => { v.x *= 0.0145; v.y *= 0.0105; v.z *= 0.008; }), L, 0.022, -0.012, 0, 0, 0, 0.4); f.add(rbox(0.0048, 0.052, 0.0055, 0.0016), L, -0.0065, 0.006, 0); f.add(rbox(0.0048, 0.052, 0.0055, 0.0016), L, 0.0335, 0.014, 0); f.add(rbox(0.045, 0.011, 0.0055, 0.0018), L, 0.0135, 0.035, 0, 0, 0, 0.2); }); });
    });
  },
  s1_raie(k) { // raie manta : ailes qui battent, constellation lumineuse sur le dos
    harness(k, "#1d3f73", { c: "#8fe6ff", r: 0.4 });
    const X = 0.45, beat = (p, o) => { const s = clamp(abs(p.x) / X); sway(o, 0, 0, 0.075 * s * s, -s * 1.5, 3); }, zc = s => -0.13 - 0.055 * s * s;
    const rings = [], N = 44, M = 24;
    for (let i = 0; i <= N; i++) {
      const s = sin((i / N * 2 - 1) * PI / 2), a = abs(s), yl = 0.15 - 0.25 * a ** 1.75, y1 = -0.17 + 0.135 * sin(PI * a ** 0.85 * 0.86), yt = mix(y1, yl - 0.006, smooth(0.72, 1, a)), h = 0.046 * (1 - a ** 1.15) ** 1.25 + 0.0035;
      rings.push(Array.from({ length: M }, (_, j) => { const t = j / M * TAU, u = (1 - cos(t)) / 2; return [s * X, mix(yl, yt, u ** 0.85), zc(a) - h * sin(t) * (sin(t) > 0 ? 1 : 0.62)]; }));
    }
    k.add(loft(rings), { c: (p, o, n) => { const s = abs(p.x) / X; if (n.z > 0.25) return o.set("#fff1f4").lerp(new T.Color("#bfe6f2"), s); o.set("#1b4d8f").lerp(new T.Color("#2fa6c4"), smooth(0.25, 1, s + (0.1 - p.y) * 0.6)).lerp(new T.Color("#ff9ccb"), smooth(0.8, 1.05, s) * 0.85); const e = hypot((abs(p.x) - 0.075) / 0.05, (p.y - 0.062 + abs(p.x) * 0.35) / 0.02); return o.lerp(new T.Color("#e9f8ff"), 0.9 * smooth(1.15, 0.75, e)); }, r: 0.42, w: beat });
    both(s => {
      k.add(tube([[s * 0.058, 0.118, -0.135], [s * 0.074, 0.165, -0.138], [s * 0.066, 0.208, -0.15], [s * 0.042, 0.218, -0.168]], t => mix(0.0175, 0.0065, t), { seg: 16, rad: 10, sec: a => 1 - 0.45 * abs(sin(a)) }), { c: (p, o) => o.set("#1b4d8f").lerp(new T.Color("#ff9ccb"), smooth(0.17, 0.215, p.y)), r: 0.42 });
      k.add(ball(0.0135, 18, 14), gloss("#17203f", 0.08), s * 0.098, 0.103, -0.15); k.add(ball(0.0045, 10, 8), WHITE, s * 0.103, 0.109, -0.1605);
      k.add(ring(0.0145, 0.003, 20, 6), "#8fe6ff", s * 0.098, 0.103, -0.1505, 0.2, s * 0.5);
    });
    k.add(sculpt(ball(1, 14, 10), p => { p.x *= 0.006; p.y = p.y * 0.03 - 0.02 * max(0, p.z); p.z *= 0.022; }), { c: "#2fa6c4", r: 0.4 }, 0, -0.115, -0.16);
    const tail = (p, o) => { const u = clamp((-0.16 - p.y) / 0.27); sway(o, 0.045 * u * u, 0, 0.02 * u, -u * 2.4, 4); };
    k.add(tube([[0, -0.15, -0.135], [0, -0.24, -0.142], [0.006, -0.34, -0.15], [0, -0.43, -0.16]], t => mix(0.0085, 0.0022, t), { seg: 24, rad: 7 }), { c: (p, o) => o.set("#2577a8").lerp(new T.Color("#ff9ccb"), smooth(-0.3, -0.42, p.y)), r: 0.45, w: tail });
    k.add(plate(heartShape(0.017), 0.008, 0.003), { c: "#ff7fb4", r: 0.3, w: tail }, 0, -0.443, -0.161);
    // constellation : étoiles posées sur la peau, reliées d'un fil de lumière
    const skin = (x, y) => { const s = abs(x) / X, yl = 0.15 - 0.25 * s ** 1.75, y1 = -0.17 + 0.135 * sin(PI * s ** 0.85 * 0.86), yt = mix(y1, yl - 0.006, smooth(0.72, 1, s)), h = 0.046 * (1 - s ** 1.15) ** 1.25 + 0.0035, u = clamp((yl - y) / (yl - yt)) ** (1 / 0.85); return [x, y, zc(s) - h * 2 * sqrt01(u * (1 - u)) - 0.0035]; };
    const S = [[0, 0.02, 0.011], [-0.07, -0.02, 0.008], [-0.15, 0.03, 0.0095], [-0.235, 0.0, 0.0075], [-0.31, -0.03, 0.0065], [0.065, -0.045, 0.0085], [0.14, 0.012, 0.0075], [0.215, 0.022, 0.0095], [0.3, -0.018, 0.0075], [0.0, -0.09, 0.0075]], G = { c: "#fff6cf", e: "#ffe9a0", k: 1.3, r: 0.4, w: beat };
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [0, 9]]) k.add(tube(Array.from({ length: 6 }, (_, i) => skin(mix(S[a][0], S[b][0], i / 5), mix(S[a][1], S[b][1], i / 5))), 0.0013, { seg: 10, rad: 4 }), { ...G, k: 0.8 });
    for (const [x, y, r] of S) { const q = skin(x, y); k.add(plate(starShape(r * 1.7, r * 0.72, 4), 0.005, 0.0015, { steps: 1 }), G, q[0], q[1], q[2] - 0.001); }
    for (let i = 0; i < 34; i++) { const x = (rnd(i) - 0.5) * 0.72, y = (rnd(i + 50) - 0.5) * 0.2; if (abs(x) / X > 0.75) continue; const q = skin(x, y - abs(x) * 0.12); k.add(gem(0.0022 + 0.002 * rnd(i + 9)), { c: "#dff6ff", e: "#bdf0ff", k: 0.9, w: beat }, ...q); }
  },
  s1_lanterne(k) { // méduse lanterne : cloche translucide, cœur lumineux, voiles et filaments
    harness(k, "#4a3a86", { c: "#ffb3e0", r: 0.4 });
    k.at(0, 0.045, -0.19, 0.1, 0, 0, 1, q => {
      const bell = [[0.118, -0.05], [0.134, -0.03], [0.14, 0.005], [0.128, 0.055], [0.098, 0.098], [0.052, 0.124], [0, 0.133]], frill = (amp, lo) => p => { const a = atan2(p.x, p.z), f = smooth(lo, -0.052, p.y); const r = 1 + amp * f * cos(a * 12); p.x *= r; p.z *= r; p.y -= 0.007 * f * abs(cos(a * 6)); };
      q.glass(sculpt(lathe(bell, 72, 14), frill(0.05, 0.0)), { c: "#f6a9e6", o: 0.5, r: 0.12, e: "#c86ae0", k: 0.35, order: 2 });
      q.add(lathe([[0, -0.03], [0.05, -0.034], [0.09, -0.026], [0.103, 0.01], [0.086, 0.06], [0.05, 0.088], [0, 0.098]], 36, 16), { c: fade("y", 0.0, 0.14, "#ff9ad0", "#ffe3f2"), e: "#ff7fc8", k: 0.42, r: 0.5 });
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.78; q.add(sculpt(ring(0.0215, 0.0068, 22, 7), p => { p.y *= 1.25; }), { c: "#fff3c4", e: "#ffe08a", k: 0.95 }, sin(a) * 0.048, 0.082, cos(a) * 0.048, -0.85, a, 0); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, L = [0.02, 0.055, 0.09, 0.115].map((y, j) => { const r = [0.1375, 0.129, 0.104, 0.069][j]; return [sin(a) * r, y, cos(a) * r]; }); q.add(tube(L, 0.0018, { seg: 8, rad: 4 }), { c: "#fff0fb", e: "#ffc4f0", k: 0.4 }); q.add(ball(0.0062, 10, 8), { c: "#fff6cf", e: "#ffe08a", k: 1.1 }, sin(a) * 0.1405, -0.012, cos(a) * 0.1405); }
      const flow = (ph, amp) => (p, o) => { const u = clamp((0.0 - p.y) / 0.42); sway(o, amp * u * cos(ph), 0, amp * 0.7 * u * sin(ph) - 0.01 * u, -u * 3.2 + ph, 3); };
      // quatre voiles plissés
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; q.at(sin(a) * 0.034, -0.03, cos(a) * 0.034, 0, a, 0, 1, f => f.add(sheet((u, v) => { const w = 0.046 * (0.55 + 0.6 * sin(PI * v ** 0.7)) * (1 - v * 0.55); return [(u - 0.5) * 2 * w + 0.006 * sin(v * 15), -v * 0.27, 0.017 * sin(u * 9 + v * 13) * (0.35 + v) + 0.012 * v]; }, 10, 22, 0.0025), { c: (p, o, n, l) => o.set("#ffe6f6").lerp(new T.Color(i % 2 ? "#b79bff" : "#ff9ad0"), smooth(0, -0.27, l.y)), r: 0.55, w: flow(a, 0.04) })); }
      for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, L = 0.27 + 0.12 * rnd(i), r = 0.118, w = flow(a * 2, 0.05), x = sin(a) * r, z = cos(a) * r; q.add(tube(Array.from({ length: 6 }, (_, j) => { const u = j / 5; return [x * (1 - 0.3 * u) + 0.012 * sin(u * 7 + i), -0.045 - u * L, z * (1 - 0.3 * u) + 0.012 * cos(u * 6 + i)]; }), t => mix(0.0036, 0.0012, t), { seg: 22, rad: 5 }), { c: i % 3 ? "#d9b8ff" : "#8fe6f2", r: 0.4, w }); for (const u of [0.35, 0.68, 1]) q.add(ball(0.0052 - u * 0.0014, 8, 6), { c: "#fff6cf", e: i % 2 ? "#ffd98a" : "#9ff0ff", k: 1.2, w }, x * (1 - 0.3 * u) + 0.012 * sin(u * 7 + i), -0.045 - u * L, z * (1 - 0.3 * u) + 0.012 * cos(u * 6 + i)); }
      for (let i = 0; i < 5; i++) q.glass(ball(1, 16, 12), { c: "#e8fbff", o: 0.32, r: 0.03, order: 3 }, 0.1 * (rnd(i) - 0.5) + (i % 2 ? 0.14 : -0.14), 0.02 + 0.13 * rnd(i + 4), -0.03 + 0.06 * rnd(i + 8), 0, 0, 0, 0.007 + 0.009 * rnd(i + 2));
    });
  },
  s1_astrolabe(k) { // astrolabe d'éclipse : lune noire, couronne de lumière, cercles gravés en rotation
    harness(k, "#241a45", GOLD, { y: -0.04 });
    const cy = -0.02, cz = -0.215;
    k.add(limb([0, cy, -0.03], [0, cy, -0.075], 0.014, 0.01), GOLD); k.add(cyl(0.03, 0.036, 0.016, 28), GOLD, 0, cy, -0.036, PI / 2);
    k.add(tube(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + i / 12 * PI; return [0, cy + sin(a) * 0.182, cz + cos(a) * 0.146 * 1.0]; }), 0.0068, { seg: 40, rad: 8 }), GOLD);
    both(s => { k.add(lathe([[0, -0.012], [0.011, -0.01], [0.013, 0], [0.007, 0.012], [0.01, 0.02], [0, 0.03]], 18, 14), GOLD, 0, cy + s * 0.183, cz, s < 0 ? PI : 0); });
    // l'éclipse : disque noir, couronne et rayons
    k.at(0, cy, cz, 0, PI, 0, 1, q => {
      q.add(ball(0.07, 36, 26), { c: "#120d2a", r: 0.35 });
      q.add(ring(0.0745, 0.0062, 56, 10), { c: "#fff3c8", e: "#ffd27a", k: 2 }, 0, 0, 0);
      const rays = Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU, r = i % 2 ? 0.079 : 0.093 + 0.017 * (i % 4 === 0) + 0.009 * (i % 8 === 0); return [sin(a) * r, cos(a) * r]; });
      q.add(plate(rays, 0.006, 0.002, { steps: 1 }), { c: "#ffd98a", e: "#ffa83a", k: 0.85, r: 0.4 }, 0, 0, -0.006);
      q.add(ball(0.0115, 14, 10), { c: "#ffffff", e: "#fff6da", k: 2.4 }, 0.052, 0.052, 0.012);
    });
    // cercle gravé : bande plate, graduations, astres
    const hoop = (p, r, w, marks, dark) => { p.add(lathe([[r - 0.004, -w], [r + 0.003, -w], [r + 0.004, -w + 0.001], [r + 0.004, w - 0.001], [r + 0.003, w], [r - 0.004, w], [r - 0.004, -w]], 72), GOLD); for (const e of [-1, 1]) p.add(ring(r + 0.003, 0.0018, 72, 5), GOLD, 0, e * w, 0, PI / 2); for (let i = 0; i < marks; i++) { const a = i / marks * TAU, big = i % 5 === 0; p.add(box(0.0016, w * (big ? 1.5 : 0.8), 0.0016), dark, sin(a) * (r + 0.0044), 0, cos(a) * (r + 0.0044), 0, a, 0); } };
    k.part(0, cy, cz, (t, m) => m.makeRotationY(t * 0.45), p => { hoop(p, 0.158, 0.0095, 40, { c: "#5a3514", r: 0.6 }); p.add(ball(0.0165, 20, 14), { c: (q, o) => o.set("#ff7fae").lerp(new T.Color("#ffe3ee"), smooth(-0.4, 0.6, sin(q.y * 420))), r: 0.3 }, 0.158, 0, 0); p.add(sculpt(ring(0.026, 0.0045, 32, 6), q => { q.z *= 0.35; }), { c: "#ffe9b0", r: 0.35 }, 0.158, 0, 0, 1.25, 0.3); p.add(ball(0.0115, 18, 12), gloss("#54cfd0", 0.2), -0.112, 0, 0.112); });
    k.part(0, cy, cz, (t, m) => m.makeRotationX(0.5).multiply(RZ.makeRotationZ(PI / 2 + 0.35)).multiply(RY.makeRotationY(-t * 0.6)), p => { hoop(p, 0.133, 0.0075, 32, { c: "#5a3514", r: 0.6 }); p.add(ball(0.0105, 16, 12), gloss(LILAC, 0.25), 0, 0, 0.133); p.add(gem(0.013), { c: "#ff9ccb", r: 0.12 }, 0, 0, -0.133); });
    k.part(0, cy, cz, (t, m) => m.makeRotationZ(0.7).multiply(RY.makeRotationX(t * 0.8)), p => { hoop(p, 0.111, 0.0055, 24, { c: "#5a3514", r: 0.6 }); p.add(plate(starShape(0.015, 0.0065, 5), 0.007, 0.002), { c: "#fff3c8", e: "#ffd27a", k: 1.2 }, 0.111, 0, 0, 0, PI / 2); });
  },
  s1_soda(k) { // propulseur à soda : deux bouteilles sous pression, tuyaux, cadran, mousse
    harness(k, "#a2365f", STEEL, { h: 0.3 });
    const shape = [[0.0, -0.21], [0.04, -0.21], [0.052, -0.2], [0.056, -0.17], [0.054, -0.1], [0.049, -0.07], [0.053, -0.035], [0.055, 0.015], [0.048, 0.065], [0.03, 0.108], [0.021, 0.135], [0.0205, 0.168], [0.0225, 0.172], [0.0225, 0.18]];
    both(s => k.at(s * 0.084, -0.02, -0.118, 0, 0, s * 0.03, 1, q => {
      const hue = s > 0 ? ["#ff4d8d", "#ff9fc4"] : ["#1fb7c4", "#9cf0ee"];
      q.add(lathe(shape.slice(0, 11).map(([r, y]) => [r * 0.9, y + 0.004]), 30, 18), { c: fade("y", -0.23, 0.1, hue[0], hue[0], hue[1]), r: 0.12, e: hue[0], k: 0.16 });
      q.glass(lathe(shape, 36, 26), { c: "#f2fdff", o: 0.26, r: 0.03, order: 2 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; q.add(tube([[sin(a) * 0.0565, -0.165, cos(a) * 0.0565], [sin(a) * 0.0525, -0.085, cos(a) * 0.0525]], 0.0017, { seg: 4, rad: 4 }), { c: "#ffffff", r: 0.15 }); }
      // étiquette
      q.add(lathe([[0.0555, -0.04], [0.0575, -0.034], [0.0585, 0.01], [0.0565, 0.032], [0.0545, 0.034]], 36), { c: CREAM, r: 0.55 }); for (const y of [-0.033, 0.026]) q.add(ring(0.0585, 0.0018, 36, 5), gloss(hue[0], 0.4), 0, y, 0, PI / 2);
      q.at(0, -0.003, 0, 0, PI + s * 0.25, 0, 1, f => { f.add(plate(starShape(0.021, 0.0095, 5), 0.005, 0.0015), gloss(hue[0], 0.35), 0, 0, 0.0595); });
      for (let i = 0; i < 16; i++) { const a = rnd(i + s) * TAU, y = -0.17 + 0.2 * rnd(i + 20); if (y > -0.05 && y < 0.04) continue; q.add(ball(0.0024 + 0.0028 * rnd(i + 3), 8, 6), { c: "#ffffff", r: 0.1 }, sin(a) * 0.0505, y, cos(a) * 0.0505); }
      // capsule crantée, raccord, tuyère et mousse
      q.add(sculpt(lathe([[0, 0.196], [0.02, 0.195], [0.0245, 0.189], [0.0275, 0.172], [0.026, 0.171], [0, 0.18]].reverse(), 84), p => { const r = hypot(p.x, p.z), a = atan2(p.x, p.z); if (r > 0.021) { const f = 1 + 0.05 * cos(a * 21) * smooth(0.192, 0.172, p.y); p.x *= f; p.z *= f; } }), STEEL);
      q.add(lathe([[0.012, 0.194], [0.013, 0.206], [0.008, 0.21], [0.008, 0.222]], 16), GOLD);
      q.add(lathe([[0.047, -0.262], [0.05, -0.262], [0.036, -0.222], [0.043, -0.206], [0.043, -0.2], [0.034, -0.2]], 32), STEEL); q.add(cyl(0.041, 0.041, 0.004, 26), { c: "#fff4fa", e: hue[1], k: 0.6 }, 0, -0.252, 0);
      for (const [x, y, z, r, ph] of [[0, -0.268, 0, 0.026, 0], [0.024, -0.272, 0.012, 0.018, 1], [-0.022, -0.274, -0.012, 0.0195, 2], [0.004, -0.296, 0.012, 0.0175, 3], [-0.012, -0.318, 0.0, 0.0125, 4], [0.014, -0.334, -0.006, 0.009, 5]]) q.add(ball(r, 14, 10), { c: "#ffffff", r: 0.35, w: (p, o) => sway(o, 0.004, 0.006, 0.004, ph, 6) }, x, y, z);
      q.add(ring(0.0555, 0.0052, 40, 7), STEEL, 0, 0.052, 0, PI / 2, 0, 0, [0.96, 0.96, 1.4]); q.add(ring(0.0562, 0.0052, 40, 7), STEEL, 0, -0.105, 0, PI / 2, 0, 0, [0.98, 0.98, 1.4]);
    }));
    // tuyaux annelés vers le régulateur
    both(s => { const L = [[s * 0.09, 0.202, -0.118], [s * 0.088, 0.238, -0.126], [s * 0.05, 0.235, -0.15], [s * 0.022, 0.18, -0.165], [s * 0.015, 0.1, -0.165]]; k.add(tube(L, 0.0078, { seg: 60, rad: 9, sec: (a, t) => 1 + 0.12 * sin(t * 130) }), { c: "#3a2a4a", r: 0.55 }); k.add(cyl(0.0115, 0.0115, 0.016, 14), GOLD, s * 0.0155, 0.098, -0.165); });
    k.at(0, 0.045, -0.165, 0, PI, 0, 1, q => {
      q.add(rbox(0.074, 0.1, 0.034, 0.012), gloss("#ff6fa3", 0.3)); q.add(cyl(0.031, 0.031, 0.012, 32), GOLD, 0, 0.014, 0.018, PI / 2); q.add(cyl(0.0265, 0.0265, 0.013, 32), { c: "#fffaf0", r: 0.35 }, 0, 0.014, 0.0185, PI / 2);
      for (let i = 0; i <= 8; i++) { const a = -2.2 + i * 0.55; q.add(box(0.0018, 0.005, 0.0012), i > 5 ? CHERRY : INK, sin(a) * 0.0215, 0.014 + cos(a) * 0.0215, 0.0254, 0, 0, -a); }
      q.part(0, 0.014, 0.0265, (t, m) => m.makeRotationZ(-1.1 + 0.28 * sin(t * 7) * sin(t * 1.3)), p => { p.add(rbox(0.003, 0.0195, 0.0016, 0.0006), CHERRY, 0, 0.0085, 0); p.add(ball(0.0034, 10, 8), GOLD); });
      both(s => q.add(ball(0.0062, 12, 8), lit(s > 0 ? "#7ff0b8" : "#ffe08a", 0.9), s * 0.016, -0.031, 0.017)); q.add(tube([[-0.02, -0.052, 0.004], [-0.022, -0.09, 0.004], [0, -0.108, 0.006], [0.022, -0.09, 0.004], [0.02, -0.052, 0.004]], 0.0042, { seg: 24, rad: 7 }), GOLD);
    });
  },
  s1_facteur(k) { // sacoche de l'Aéropostale : cuir cousu, rabat, boucles, lettres et petites ailes
    const hide = { c: (p, o) => o.set("#a8622f").lerp(new T.Color("#d08a48"), smooth(-0.3, 0.05, p.y) * 0.8), r: 0.62 }, dark = { c: "#7a4020", r: 0.65 }, thread = { c: "#ffe2ae", r: 0.8 };
    harness(k, "#8a4f28", BRASS);
    k.at(0, -0.075, -0.13, 0, 0, 0, 1, q => {
      q.add(sculpt(rbox(0.32, 0.23, 0.115, 0.028), p => { p.z += -0.012 * (1 - (p.x / 0.16) ** 2) * (1 - (p.y / 0.115) ** 2) * (p.z < 0 ? 1 : 0); p.x *= 1 + 0.03 * smooth(0.05, -0.11, p.y); }), hide);
      both(s => { q.add(tube(rail([[s * 0.163, 0.098, 0.05], [s * 0.163, 0.098, -0.05], [s * 0.168, -0.098, -0.05], [s * 0.168, -0.098, 0.05]], 0.02), 0.0038, { seg: 60, rad: 6, closed: true }), dark); q.add(rbox(0.012, 0.075, 0.06, 0.005), dark, s * 0.168, -0.03, 0); });
      // lettres qui dépassent, liseré rouge et bleu, cachets de cire
      [[-0.095, 0.16, 0.012, 0.16, "#fff6e6"], [-0.025, 0.178, -0.012, -0.07, "#ffdbe6"], [0.05, 0.166, 0.008, 0.12, "#e4f4ff"], [0.108, 0.15, -0.014, -0.2, "#fff0c9"]].forEach(([x, y, z, r, c], i) => q.at(x, y, z, 0.05 * (i - 1.5), PI, r, 1, f => {
        f.add(plate(roundRect(0.088, 0.105, 0.005), 0.006, 0.0018, { steps: 1 }), { c, r: 0.85 }); f.add(band([[-0.041, 0.048, 0.0034], [0, 0.012, 0.0038], [0.041, 0.048, 0.0034]], 0.0022, 0.0012, { side: [0, 1, 0] }), { c: "#cdb79a", r: 0.8 });
        for (let j = 0; j < 9; j++) f.add(box(0.0062, 0.0034, 0.0012), j % 2 ? "#3f63a8" : CHERRY, -0.037 + j * 0.0093, 0.0495, 0.0033, 0, 0, 0.5);
        f.add(sculpt(ball(1, 18, 8), p => { const a = atan2(p.x, p.y), r2 = 0.0098 * (1 + 0.07 * sin(a * 5 + i)); p.x *= r2; p.y *= r2; p.z *= 0.0035; }), gloss(["#c81e3a", "#8f5fd0", "#c81e3a", "#1f8f97"][i], 0.3), 0, 0.014, 0.0035);
      }));
      // rabat bombé avec sa couture
      const flap = (u, v) => { const x = (u - 0.5) * 0.334, w = v * 1.0; const a = clamp(w / 0.42) * PI / 2, y0 = 0.117 + 0.006, down = max(0, w - 0.42) / 0.58; const edge = 0.02 * (1 - (2 * u - 1) ** 2) ** 0.5; return [x * (1 - 0.05 * down * down), y0 - (1 - cos(a)) * 0.03 - down * (0.105 + edge * 1.6), 0.052 - sin(a) * 0.118 - 0.012 * sin(PI * down) * (1 - (2 * u - 1) ** 2)]; };
      q.add(sheet((u, v) => flap(1 - u, v), 20, 18, 0.007), { c: (p, o) => o.set("#b46a33").lerp(new T.Color("#dd9a55"), smooth(-0.1, 0.05, p.y)), r: 0.58 });
      for (let i = 0; i < 27; i++) { const u = 0.035 + i / 26 * 0.93, a = flap(u, 0.945), b = flap(u + 0.018, 0.945); q.add(limb([a[0], a[1], a[2] - 0.0085], [b[0], b[1], b[2] - 0.0085], 0.0013, 0.0013, 1, 4), thread); }
      for (const e of [0.035, 0.965]) for (let i = 0; i < 10; i++) { const a = flap(e, 0.42 + i * 0.052), b = flap(e, 0.42 + i * 0.052 + 0.03); q.add(limb([a[0], a[1], a[2] - 0.0085], [b[0], b[1], b[2] - 0.0085], 0.0013, 0.0013, 1, 4), thread); }
      both(s => { const u = 0.5 + s * 0.28; q.add(band([0.3, 0.45, 0.62, 0.8, 0.98].map(v => { const p = flap(u, v); return [p[0], p[1], p[2] - 0.0105]; }).concat([[s * 0.0935, -0.052, -0.0755], [s * 0.0935, -0.078, -0.072]]), 0.026, 0.006, { seg: 22 }), dark); q.add(tube(rail([[-0.018, -0.014, 0], [0.018, -0.014, 0], [0.018, 0.014, 0], [-0.018, 0.014, 0]], 0.006), 0.0034, { seg: 40, rad: 6, closed: true }), GOLD, s * 0.0935, -0.022, -0.0815); q.add(limb([s * 0.0935, -0.034, -0.0835], [s * 0.0935, -0.008, -0.0835], 0.0023), GOLD); });
      // insigne : cocarde ailée
      q.at(0, 0.02, -0.0845, 0.08, PI, 0, 1, f => { f.add(cyl(0.0265, 0.0265, 0.006, 30), GOLD, 0, 0, 0, PI / 2); f.add(cyl(0.0215, 0.0215, 0.008, 30), gloss(TEAL, 0.3), 0, 0, 0, PI / 2); f.add(plate(starShape(0.0175, 0.0078, 5), 0.006, 0.002), GOLD, 0, 0, 0.005);
        both(s => { for (let j = 0; j < 3; j++) f.add(sculpt(ball(1, 12, 6), p => { p.x *= 0.0215 - j * 0.003; p.y *= 0.0046; p.z *= 0.0025; }), GOLD, s * (0.04 - j * 0.004), 0.008 - j * 0.009, 0, 0, 0, s * (0.28 - j * 0.12)); }); });
      // ailes de plumes
      both(s => q.at(s * 0.165, 0.03, 0.0, 0, s * 0.35, 0, [s, 1, 1], f => { for (const [n, len, y, z, c] of [[7, 0.16, 0, 0, "#ffffff"], [6, 0.105, 0.012, -0.011, "#ffeef4"], [4, 0.062, 0.018, -0.02, "#ffd6e4"]]) for (let i = 0; i < n; i++) { const a = 1.12 - i * (1.5 / n), l = len * (1 - 0.09 * i); f.add(sheet((u, v) => { const w = 0.0165 * (0.35 + sin(PI * min(1, u * 0.8 + 0.2)) ** 0.7) * (u > 0.97 ? 0.4 : 1), r = 0.012 + u * l; return [cos(a) * r - sin(a) * (v - 0.5) * 2 * w, y + sin(a) * r + cos(a) * (v - 0.5) * 2 * w, z - 0.02 * sin(u * 2.2) - 0.0016 * i + 0.003 * cos((v - 0.5) * 3)]; }, 9, 3, 0.0022), { c: (p, o, nn, L) => o.set(c), r: 0.85 }); } }));
    });
  },
  s1_dragonnet(k) { // bébé dragon en guimauve, assis dans son porte-bébé
    harness(k, "#5a9e8e", { c: "#ffb3cf", r: 0.5 });
    const M0 = "#9be8cf", M1 = "#7ad6be", BEL = "#fff2dd";
    k.at(0, -0.045, -0.15, 0, 0, 0, 1, q => {
      q.add(clay([
        { p: [0, -0.13, 0], r: 0.094, s: [1, 1.04, 0.86], c: M0 }, { p: [0, -0.128, -0.03], r: 0.07, s: [0.92, 1.05, 0.86], c: BEL, k: 0.01 },
        { p: [0, 0.062, -0.012], r: 0.104, s: [1.1, 0.96, 0.92], c: M0, k: 0.03 }, { p: [0, 0.03, -0.088], r: 0.054, s: [1.16, 0.74, 0.8], c: "#b9f2de", k: 0.024 }, { a: [0, -0.06, -0.005], b: [0, -0.02, -0.01], r: 0.055, c: M0 },
        ...[1, -1].flatMap(s => [{ a: [s * 0.075, -0.095, -0.03], b: [s * 0.045, -0.125, -0.088], r: 0.0265, r2: 0.021, c: M1, k: 0.012 }, { p: [s * 0.066, -0.2, -0.05], r: 0.039, s: [0.95, 0.9, 1.35], c: M1, k: 0.014 }, { a: [s * 0.096, 0.108, 0.0], b: [s * 0.142, 0.122, 0.012], r: 0.021, r2: 0.008, c: M1, k: 0.016 }]),
        { a: [0.075, -0.19, 0.0], b: [0.135, -0.2, -0.045], r: 0.031, r2: 0.0225, c: M1 }, { a: [0.135, -0.2, -0.045], b: [0.095, -0.195, -0.115], r: 0.0225, r2: 0.016, c: M1 }, { a: [0.095, -0.195, -0.115], b: [0.03, -0.18, -0.128], r: 0.016, r2: 0.0095, c: M1 },
      ], { cell: 0.0125, k: 0.02, soft: 0.006, ao: 0.5 }), { r: 0.6 });
      q.add(plate(heartShape(0.026), 0.016, 0.006), gloss("#ff7fae", 0.35), 0.008, -0.165, -0.132, 0, 0, 0.6);
      for (let i = 0; i < 4; i++) q.add(tube([[-0.045 + i * 0.004, -0.09 - i * 0.026, -0.0885 - 0.006 * sin(i)], [0, -0.095 - i * 0.026, -0.0955 - 0.004 * i * (3 - i) * 0.4], [0.045 - i * 0.004, -0.09 - i * 0.026, -0.0885 - 0.006 * sin(i)]], 0.0023, { seg: 10, rad: 5 }), "#f1cfa4");
      // visage : grands yeux brillants, joues, narines, sourire et petite dent
      q.at(0, 0.062, -0.1, 0, PI, 0, 1, f => {
        both(s => { f.add(ball(1, 24, 18), gloss("#2b1f45", 0.06), s * 0.05, 0.012, -0.0035, 0, s * 0.42, 0, [0.0215, 0.0275, 0.0125]); f.add(ball(1, 18, 12), { c: "#7a4fc4", r: 0.1 }, s * 0.0505, 0.0025, 0.0045, 0, s * 0.42, 0, [0.0135, 0.0125, 0.0058]); f.add(ball(0.0066, 12, 10), "#ffffff", s * 0.045, 0.0225, 0.0085); f.add(ball(0.0033, 10, 8), "#ffffff", s * 0.0585, 0.004, 0.0075);
          f.add(ball(1, 16, 10), "#ff9dbd", s * 0.082, -0.021, -0.0175, 0, s * 0.8, 0, [0.0165, 0.0105, 0.005]); f.add(ball(1, 10, 8), M1, s * 0.013, -0.014, 0.0335, 0, 0, 0, [0.0045, 0.0032, 0.002]); f.add(tube([[s * 0.034, 0.055, 0.0], [s * 0.05, 0.058, -0.004], [s * 0.066, 0.05, -0.012]], 0.0028, { seg: 8, rad: 5 }), "#4fae98"); });
        f.add(tube([[-0.029, -0.029, 0.021], [-0.013, -0.0435, 0.0275], [0, -0.0375, 0.03], [0.013, -0.0435, 0.0275], [0.029, -0.029, 0.021]], 0.0025, { seg: 18, rad: 6 }), "#3a6f66"); f.add(new T.ConeGeometry(0.0042, 0.0095, 8), WHITE, 0.0165, -0.046, 0.0258, PI);
      });
      // cornes en sucre d'orge, crête et ailes
      both(s => q.add(tube([[s * 0.052, 0.143, 0.0], [s * 0.068, 0.186, 0.012], [s * 0.061, 0.228, 0.03]], t => mix(0.0165, 0.0045, t), { seg: 26, rad: 12 }), { c: (p, o) => o.set(floor01((p.y * 60 + p.x * s * 26)) ? "#ff5c86" : "#fff6f0"), r: 0.22 }));
      for (let i = 0; i < 6; i++) { const a = -0.15 + i * 0.36; q.add(plate(outline([[-0.018, 0], [0, 0.031 - i * 0.002], [0.018, 0]], 12), 0.011, 0.004), { c: "#ff9cc0", r: 0.5 }, 0, 0.062 + 0.095 * cos(a), -0.012 + 0.09 * sin(a) + 0.0, 0, PI / 2, -a); }
      both(s => q.at(s * 0.075, -0.065, 0.058, 0, 0, 0, [s, 1, 1], f => {
        const tips = [[0.06, 0.125], [0.165, 0.095], [0.2, 0.01], [0.15, -0.055]], flap = (p, o) => { const u = clamp(abs(p.x) / 0.27 - 0.25); sway(o, 0, 0.004 * u, 0.03 * u, 0, 5); };
        f.add(sheet((u, v) => { const j = min(2, floor(u * 3)), t = u * 3 - j, a = tips[j], b = tips[j + 1], sag = 1 - 0.2 * sin(PI * t); return [mix(0.008, mix(a[0], b[0], t) * sag, v), mix(0, mix(a[1], b[1], t) * sag, v), 0.012 * sin(PI * v) - 0.016 * v]; }, 24, 7, 0.004), { c: (p, o, n, l) => o.set("#ffd0e2").lerp(new T.Color("#ff86b2"), smooth(0.03, 0.2, hypot(l.x, l.y))), r: 0.55, w: flap });
        for (const [x, y] of tips) f.add(tube([[0, 0, 0], [x * 0.5, y * 0.5 + 0.006, 0.004], [x, y, -0.017]], t => mix(0.0095, 0.0045, t), { seg: 12, rad: 7 }), { c: M1, r: 0.55, w: flap });
      }));
    });
    // sangle du porte-bébé
    k.add(band([[-0.1, -0.1, -0.03], [-0.108, -0.16, -0.09], [-0.09, -0.225, -0.165], [0, -0.245, -0.215], [0.09, -0.225, -0.165], [0.108, -0.16, -0.09], [0.1, -0.1, -0.03]], 0.045, 0.007, { seg: 34, side: [0, 0.75, -0.65] }), cloth("#5a9e8e"));
  },
  s1_carpes(k) { // manches à air en forme de carpes, moulin à vent au sommet du mât
    harness(k, "#c23a55");
    k.add(lathe([[0, -0.3], [0.012, -0.3], [0.012, -0.27], [0.0065, -0.26], [0.0065, 0.3], [0.009, 0.305], [0, 0.31]], 14), GOLD, 0.088, 0, -0.085); both(s => k.add(rbox(0.03, 0.02, 0.05, 0.005), "#7a2338", 0.088, -0.05 + s * 0.085, -0.055));
    k.add(ball(0.016, 18, 14), GOLD, 0.088, 0.312, -0.085);
    const fish = (y, len, R, hues, ph) => {
      const flow = (p, o) => { const u = clamp((0.075 - p.x) / len); sway(o, 0.01 * u, 0.034 * u * u, 0.05 * u * u, u * 3.4 + ph, 5); }, path = Array.from({ length: 7 }, (_, i) => { const u = i / 6; return [0.062 - u * len, y - 0.022 * sin(u * 2.6 + ph) - 0.03 * u, -0.105 - 0.085 * u + 0.012 * sin(u * 5 + ph)]; });
      const rad = t => R * (0.78 + 0.32 * sin(PI * min(1, t * 1.15 + 0.12))) * (1 - 0.52 * t ** 1.6), body = tube(path, rad, { seg: 38, rad: 20, cap: false }), n = body.attributes.position.count, uv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) uv.set([floor(i / 20) / 38, (i % 20) / 20], i * 2); const g = seam(body, uv, 20);
      k.print(g, { w: 256, h: 128, r: 0.8, side: T.DoubleSide, draw: (c, w, h) => scales(c, w, h, hues), wave: flow });
      const a = path[0], z = path[6]; k.add(ring(R * 0.9, 0.0036, 28, 6), { ...GOLD, w: flow }, a[0], a[1], a[2], 0, PI / 2 - 0.2);
      for (const s of [-1, 1]) k.add(tube([[0.088, y + s * 0.012, -0.085], [0.074, y + s * R * 0.7, -0.098], [a[0], a[1] + s * R * 0.88, a[2]]], 0.0012, { seg: 5, rad: 4 }), "#fff3e0");
      k.add(sheet((u, v) => { const e = (v - 0.5) * 2, w = rad(1) * (1 + 1.5 * u); return [z[0] - u * 0.075 * (0.72 + 0.28 * abs(e)) + 0.004, z[1] + e * w - 0.006 * u, z[2] - u * 0.016 + 0.006 * sin(e * 6)]; }, 7, 12, 0.0022), { c: (p, o, nn, l) => o.set(hues[0]).lerp(new T.Color(hues[2]), smooth(0.1, 0.9, (z[0] - l.x) / 0.075)), r: 0.8, w: flow });
      for (const s of [-1, 1]) k.add(sheet((u, v) => { const q = path[3], w = 0.03 * (1 - u * 0.55); return [q[0] + 0.02 - u * 0.042 - v * w, q[1] + s * (rad(0.5) * 0.9 + u * 0.026), q[2] - 0.004]; }, 5, 4, 0.002), { c: hues[1], r: 0.8, w: flow });
    };
    fish(0.215, 0.36, 0.052, ["#2f3f8f", "#5a7fd8", "#cfe3ff", "#1b2550"], 0); fish(0.085, 0.31, 0.045, ["#e0314f", "#ff7f8f", "#ffe0d6", "#7a1530"], 1.6); fish(-0.03, 0.25, 0.037, ["#ff8fb8", "#ffc4da", "#fff3e6", "#a03a68"], 3.1);
    k.part(0.088, 0.262, -0.102, (t, m) => m.makeRotationZ(t * 3.2), p => { const H = ["#ff7fae", "#7fe0d0", "#ffe08a", "#b9a4f2", "#ff9d6a", "#8fd0ff"]; for (let i = 0; i < 6; i++) p.at(0, 0, 0, 0, 0, i * TAU / 6, 1, f => f.add(sheet((u, v) => { const w = 0.03 * sin(PI * min(1, u * 0.75 + 0.2)) * (1 - 0.35 * u); return [v * w, 0.006 + u * 0.058, -0.016 * v * sin(PI * u)]; }, 7, 4, 0.0018), { c: H[i], r: 0.45 })); p.add(ball(0.009, 14, 10), GOLD, 0, 0, -0.005); });
  },
  s1_ilot(k) { // île flottante : maisonnette, arbre en barbe à papa, cascade, cristaux
    harness(k, "#6f5aa8", { c: MINT, r: 0.5 });
    k.at(0, -0.05, -0.185, 0, 0, 0, 1, q => {
      const wob = a => 1 + 0.09 * sin(a * 3 + 1) + 0.06 * sin(a * 5 + 0.4) + 0.03 * sin(a * 9);
      q.add(sculpt(lathe([[0, -0.235], [0.02, -0.215], [0.05, -0.15], [0.092, -0.09], [0.128, -0.045], [0.152, -0.018], [0.156, 0]], 40, 14), p => { const a = atan2(p.x, p.z), r = wob(a) + 0.11 * sin(a * 7 + p.y * 34) * smooth(0, -0.08, p.y); p.x *= r; p.z *= r; p.y += 0.012 * sin(a * 6) * smooth(-0.02, -0.12, p.y); }), { c: (p, o, n, l) => o.set("#6d4f8f").lerp(new T.Color("#c99ad0"), smooth(-0.22, -0.01, l.y)).multiplyScalar(0.88 + 0.2 * (sin(l.y * 190 + atan2(l.x, l.z) * 2) > 0.2)), r: 0.85 });
      q.add(sculpt(lathe([[0.15, -0.012], [0.163, -0.006], [0.166, 0.004], [0.155, 0.016], [0.1, 0.024], [0, 0.028]], 48, 12), p => { const a = atan2(p.x, p.z), r = wob(a), h = hypot(p.x, p.z); p.x *= r; p.z *= r; p.y += 0.006 * sin(p.x * 40) * cos(p.z * 36) * smooth(0.02, 0.1, h) - (h > 0.15 ? 0.008 * (0.5 + 0.5 * sin(a * 16)) : 0); }), { c: (p, o, n) => o.set("#5fcfa8").lerp(new T.Color("#b9f2cf"), smooth(0.3, 1, n.y)), r: 0.85 });
      for (const [x, y, z, h, c, rz] of [[-0.052, -0.19, -0.045, 0.036, "#8fe6ff", 0.35], [-0.026, -0.225, -0.018, 0.048, "#ffa8dc", 0.1], [0.044, -0.2, -0.035, 0.04, "#c9b0ff", -0.3], [0.085, -0.125, -0.06, 0.03, "#8fe6ff", -0.6], [-0.095, -0.115, -0.05, 0.028, "#ffa8dc", 0.7]]) q.add(sculpt(new T.CylinderGeometry(0.0006, 0.0115, h, 6, 1), () => {}), { c, e: c, k: 0.35, r: 0.1 }, x, y - h * 0.3, z, PI, 0, rz);
      // maison
      q.at(-0.062, 0.024, -0.045, 0, 0.35, 0, 1, h => {
        h.add(rbox(0.078, 0.066, 0.064, 0.005), { c: "#fff3e2", r: 0.7 }, 0, 0.032, 0); h.add(plate([[-0.047, 0], [0.047, 0], [0, 0.047]], 0.062, 0.003), { c: "#fff3e2", r: 0.7 }, 0, 0.062, 0);
        both(s => { h.at(s * 0.0265, 0.0865, 0, 0, 0, -s * 0.785, 1, f => { f.add(rbox(0.072, 0.007, 0.085, 0.003), gloss("#ff6f9f", 0.5)); for (let i = -2; i <= 2; i++) f.add(rbox(0.072, 0.0045, 0.012, 0.002), "#ff93b6", 0, 0.004, i * 0.0166); }); });
        h.at(0, 0, -0.032, 0, PI, 0, 1, f => { f.add(plate(outline([[-0.0105, 0.002], [-0.0105, 0.025], [0, 0.036], [0.0105, 0.025], [0.0105, 0.002]], 18), 0.005, 0.0015), "#a8562f", 0, 0, 0.0005); f.add(ball(0.0017, 8, 6), GOLD, 0.0055, 0.018, 0.0042); for (const x of [-0.0255, 0.0255]) { f.add(rbox(0.0165, 0.0175, 0.004, 0.0015), "#7a4a3a", x, 0.034, 0); f.add(rbox(0.0125, 0.0135, 0.005, 0.001), lit("#ffd98a", 0.9), x, 0.034, 0.0002); f.add(box(0.0013, 0.0135, 0.006), "#7a4a3a", x, 0.034, 0); f.add(box(0.0125, 0.0013, 0.006), "#7a4a3a", x, 0.034, 0); f.add(rbox(0.019, 0.005, 0.007, 0.002), "#ff93b6", x, 0.0235, 0.003); } f.add(cyl(0.0075, 0.0075, 0.004, 18), "#7a4a3a", 0, 0.079, 0, PI / 2); f.add(cyl(0.0055, 0.0055, 0.0055, 18), lit("#ffd98a", 0.9), 0, 0.079, 0, PI / 2); });
        h.add(rbox(0.0145, 0.036, 0.0145, 0.002), "#c9785a", 0.022, 0.11, 0.012); for (const [y, s, ph] of [[0.142, 0.32, 0], [0.166, 0.45, 1.1], [0.196, 0.36, 2.2]]) h.add(puff(5, 0.075, 0.056, 0.055, ph + 2, 0.011), { r: 1, w: (p, o) => sway(o, 0.006, 0.003, 0, ph, 3) }, 0.024 + ph * 0.006, y, 0.012, 0, 0, 0, s);
      });
      // arbre, clôture, chemin, lampadaire
      q.add(tube([[0.066, 0.018, 0.004], [0.072, 0.07, 0.0], [0.064, 0.118, -0.004], [0.07, 0.155, 0]], t => mix(0.0125, 0.0062, t), { seg: 14, rad: 8 }), "#9a5f43"); q.add(tube([[0.069, 0.09, 0], [0.095, 0.115, -0.012], [0.108, 0.14, -0.014]], t => mix(0.006, 0.0035, t), { seg: 8, rad: 6 }), "#9a5f43");
      q.add(puff(13, 0.135, 0.092, 0.11, 1, 0.0115, "#ff86b8", "#ffd3e6"), { r: 1 }, 0.066, 0.17, -0.002); q.add(puff(7, 0.06, 0.044, 0.05, 4, 0.0095, "#ff86b8", "#ffd3e6"), { r: 1 }, 0.112, 0.145, -0.016);
      for (let i = 0; i < 6; i++) { const x = -0.012 + i * 0.0185, z = -0.128 + 0.0045 * abs(i - 2) ** 1.3; q.add(plate([[-0.0036, 0], [0.0036, 0], [0.0036, 0.021], [0, 0.026], [-0.0036, 0.021]], 0.004, 0.001, { steps: 1 }), WHITE, x, 0.014, z); if (i < 5) q.add(box(0.0185, 0.0028, 0.002), WHITE, x + 0.0092, 0.027, z + 0.001); }
      for (let i = 0; i < 6; i++) q.add(sculpt(ball(1, 10, 6), p => { p.x *= 0.0115; p.y *= 0.0035; p.z *= 0.008; }), "#ffe6c4", -0.052 + 0.016 * sin(i * 0.8) + i * 0.004, 0.0265 - i * 0.0012, -0.088 - i * 0.0115, 0, i, 0);
      q.add(limb([0.03, 0.02, -0.075], [0.03, 0.078, -0.075], 0.0022), INK); q.add(ball(0.0085, 14, 10), lit("#ffe9a8", 1.5), 0.03, 0.084, -0.075); q.add(new T.ConeGeometry(0.0095, 0.007, 12), INK, 0.03, 0.094, -0.075);
      for (let i = 0; i < 16; i++) { const a = rnd(i) * TAU, r = 0.05 + 0.095 * rnd(i + 30), x = sin(a) * r, z = cos(a) * r; if (hypot(x + 0.062, z + 0.045) < 0.055) continue; q.add(limb([x, 0.018, z], [x, 0.031, z], 0.001, 0.001, 1, 4), LEAF); q.add(ball(0.0038, 8, 6), [ROSE, LEMON, "#ffffff", LILAC][i % 4], x, 0.0325, z); }
      // ruisseau et cascade
      q.add(sheet((u, v) => { const t = v, w = 0.0165 * (1 + 0.35 * t), y = t < 0.32 ? 0.027 - t * 0.02 : 0.0206 - 0.24 * ((t - 0.32) / 0.68) ** 1.25, z = -0.07 - (t < 0.32 ? t * 0.285 : 0.0912 + 0.03 * sin(min(1, (t - 0.32) * 4) * PI / 2)); return [-0.108 * 0 + 0.098 - (u - 0.5) * 2 * w + 0.004 * sin(t * 9), y + 0.0025 * sin(u * 9 + t * 20), z]; }, 8, 26, 0.004), { c: (p, o, n, l) => o.set("#5fd3e6").lerp(new T.Color("#f2feff"), smooth(0.35, 0.95, 0.5 + 0.5 * sin(l.x * 900 + sin(l.y * 60) * 2)) * 0.75), r: 0.2, w: (p, o) => sway(o, 0.0014, 0, 0.0016, p.y * 90, 14) });
      for (const [x, y, z, s, ph] of [[0.1, -0.205, -0.2, 0.55, 0], [-0.15, -0.055, -0.06, 0.85, 1], [0.165, -0.08, 0.0, 0.75, 2]]) q.add(puff(8, 0.085, 0.052, 0.055, ph + 5, 0.0105), { r: 1, w: (p, o) => sway(o, 0.004, 0.005, 0, ph * 2, 2) }, x, y, z, 0, 0, 0, s);
    });
  },
  s1_sablier(k) { // sablier de sucre : colonnes torsadées, ampoules de verre, sucre qui coule
    harness(k, "#7a3f8f");
    k.at(0, -0.055, -0.165, 0, 0, 0, 1, q => {
      both(s => q.at(0, s * 0.2, 0, 0, 0, 0, [1, s, 1], f => {
        f.add(lathe([[0, -0.012], [0.112, -0.012], [0.122, -0.004], [0.122, 0.006], [0.112, 0.013], [0.106, 0.015], [0.1, 0.026], [0.074, 0.034], [0, 0.036]], 44), gloss("#ff7fae", 0.22)); f.add(ring(0.122, 0.0045, 48, 8), GOLD, 0, 0.001, 0, PI / 2); f.add(ring(0.076, 0.0036, 40, 6), GOLD, 0, 0.034, 0, PI / 2);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; f.add(plate(heartShape(0.0105), 0.005, 0.0018, { steps: 1 }), gloss(WHITE, 0.3), sin(a) * 0.121, 0.001, cos(a) * 0.121, 0, a, 0, [1, s, 1]); }
        f.add(lathe([[0, 0.034], [0.02, 0.036], [0.024, 0.046], [0.012, 0.054], [0.017, 0.064], [0.008, 0.078], [0, 0.082]], 22, 18), GOLD);
      }));
      for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU, x = sin(a) * 0.102, z = cos(a) * 0.102; q.add(tube([[x, -0.19, z], [x, 0.19, z]], 0.0088, { seg: 46, rad: 12, cap: false, sec: (b, t) => 1 + 0.12 * cos(b * 3 + t * 34) }), { c: (p, o, n, l) => o.set(cos(atan2(l.x - x, l.z - z) * 1 + l.y * 90) > 0 ? "#fff8f2" : "#ff5c86"), r: 0.2 }); for (const y of [-0.182, 0.182, 0]) q.add(ring(0.0105, 0.0036, 18, 6), GOLD, x, y, z, PI / 2); }
      const bulb = [[0.0105, 0], [0.013, 0.012], [0.034, 0.04], [0.066, 0.078], [0.08, 0.122], [0.07, 0.16], [0.052, 0.184]], full = [...bulb.slice().reverse().map(([r, y]) => [r, -y]), ...bulb.slice(1)];
      q.glass(lathe(full, 44, 44), { c: "#f2fbff", o: 0.22, r: 0.03, order: 2 }); q.add(ring(0.013, 0.0042, 26, 8), GOLD, 0, 0, 0, PI / 2);
      const sugar = { c: (p, o, n, l) => o.set(["#ff8fbd", "#ffb3d2", "#ffd6e6", "#ff9cc6"][floor(rnd(floor(l.x * 900) + floor(l.y * 700) * 7 + floor(l.z * 800) * 13) * 4)]), r: 0.7 };
      q.add(lathe([[0, -0.183], [0.05, -0.183], [0.067, -0.16], [0.0765, -0.125], [0.07, -0.098], [0.036, -0.074], [0, -0.05]], 38, 24), sugar); q.add(lathe([[0.008, 0.008], [0.03, 0.041], [0.06, 0.078], [0.07, 0.1], [0.04, 0.092], [0, 0.084]], 38, 20), sugar); q.add(limb([0, 0.012, 0], [0, -0.055, 0], 0.0032, 0.0026, 6, 7), { c: "#ffb3d2", e: "#ff8fbd", k: 0.3 });
      for (let i = 0; i < 9; i++) q.add(gem(0.0028 + 0.002 * rnd(i)), { c: "#ffffff", e: "#ffe6f2", k: 1.2, w: (p, o) => sway(o, 0.004, 0.012, 0.004, i * 1.3, 7) }, (rnd(i + 3) - 0.5) * 0.05, -0.05 + 0.03 * rnd(i + 8), (rnd(i + 5) - 0.5) * 0.05);
      q.at(0, 0, -0.112, 0, PI, 0, 1, f => { f.add(plate(starShape(0.026, 0.0115, 5), 0.009, 0.003), GOLD); f.add(plate(starShape(0.016, 0.007, 5), 0.011, 0.002), gloss("#fff3d6", 0.3)); }); for (const s of [-1, 1]) q.add(tube([[s * 0.072, 0, -0.072], [s * 0.04, 0, -0.1], [s * 0.012, 0, -0.112]], 0.0032, { seg: 8, rad: 6 }), GOLD);
    });
  },
  s1_butin(k) { // gros sac de velours qui déborde de pièces, perles et bijoux
    harness(k, "#3a2458");
    k.at(0, -0.085, -0.17, 0, 0, 0, 1, q => {
      q.add(sculpt(lathe([[0, -0.225], [0.07, -0.222], [0.13, -0.195], [0.163, -0.13], [0.166, -0.06], [0.14, 0.01], [0.092, 0.062], [0.064, 0.082], [0.062, 0.092], [0.084, 0.118], [0.108, 0.138], [0.1, 0.139], [0.076, 0.122], [0.05, 0.1]], 84, 34), p => { const a = atan2(p.x, p.z), h = hypot(p.x, p.z), up = smooth(-0.08, 0.075, p.y), dn = smooth(-0.1, -0.2, p.y); const r = 1 + (0.055 * up + 0.02) * sin(a * 13 + 0.8 * sin(a * 3)) * smooth(0.02, 0.08, h) + 0.02 * dn * sin(a * 7); p.x *= r * 1.02; p.z *= r * 0.88; p.y += 0.007 * up * sin(a * 9) + 0.012 * smooth(0.11, 0.14, p.y) * sin(a * 5 + 1); }), { c: (p, o, n, l) => { const a = atan2(l.x, l.z); o.set("#6a2f92").lerp(new T.Color("#a764d6"), smooth(-0.6, 0.9, n.y * 0.4 + 0.5 * sin(a * 13 + 0.8 * sin(a * 3)))); }, r: 0.8 });
      q.add(tube(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return [sin(a) * 0.068, 0.087 + 0.003 * sin(a * 3), cos(a) * 0.06]; }), 0.0088, { seg: 72, rad: 8, closed: true, sec: (a, t) => 1 + 0.17 * sin(a * 3 + t * 150) }), GOLD);
      q.add(tube([[0.01, 0.084, -0.066], [-0.012, 0.045, -0.112], [-0.03, 0.0, -0.142], [-0.026, -0.035, -0.155]], 0.0062, { seg: 32, rad: 7, sec: (a, t) => 1 + 0.17 * sin(a * 3 + t * 70) }), GOLD); q.add(tube([[-0.006, 0.084, -0.066], [0.022, 0.04, -0.116], [0.032, 0.008, -0.139]], 0.0062, { seg: 26, rad: 7, sec: (a, t) => 1 + 0.17 * sin(a * 3 + t * 60) }), GOLD);
      for (const [x, y, z] of [[-0.026, -0.05, -0.157], [0.034, -0.006, -0.145]]) { q.add(lathe([[0.004, -0.026], [0.0125, -0.022], [0.0085, 0.002], [0.0095, 0.008], [0, 0.013]], 14), GOLD, x, y, z); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; q.add(limb([x + sin(a) * 0.006, y - 0.018, z + cos(a) * 0.006], [x + sin(a) * 0.0085, y - 0.045, z + cos(a) * 0.0085], 0.0025, 0.002, 2, 5), "#f6cf73"); } }
      // écusson : étoile brodée
      q.at(0.0, -0.115, -0.1515, 0.13, PI, 0, 1, f => { f.add(cyl(0.05, 0.05, 0.005, 40), { c: "#ffe9b8", r: 0.8 }, 0, 0, 0, PI / 2); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; f.add(box(0.0062, 0.0018, 0.0016), "#b98236", sin(a) * 0.0455, cos(a) * 0.0455, 0.0028, 0, 0, -a); } f.add(plate(starShape(0.036, 0.0165, 5), 0.008, 0.003), gloss("#ff7fae", 0.4), 0, 0, 0.003); });
      // trésor
      const coin = lathe([[0, -0.0032], [0.0235, -0.0032], [0.0255, -0.002], [0.0255, 0.002], [0.0235, 0.0032], [0.02, 0.0032], [0.0195, 0.0022], [0, 0.0022]], 22);
      for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.078 * Math.sqrt((i + 0.5) / 26), y = 0.142 + 0.042 * (1 - r / 0.08) + 0.006 * rnd(i); q.add(coin, i % 5 === 2 ? { c: "#ffd9e6", m: 0.45, r: 0.25 } : GOLD, sin(a) * r, y, cos(a) * r * 0.86, (rnd(i + 2) - 0.5) * 1.5 + cos(a) * 0.4, a, (rnd(i + 7) - 0.5) * 1.5 - sin(a) * 0.4); }
      for (const [x, y, z, rx, rz] of [[-0.135, -0.205, -0.118, 1.35, 0.3], [0.15, -0.22, -0.07, 0.1, 0.1]]) q.add(coin, GOLD, x, y, z, rx, 0, rz);
      for (const [x, y, z, s, c] of [[0.036, 0.188, -0.03, 0.0215, "#ff4d86"], [-0.046, 0.18, -0.022, 0.0175, "#3fd0e0"], [0.0, 0.196, 0.034, 0.0165, "#a77bff"], [0.07, 0.162, 0.02, 0.0145, "#6fe0a0"]]) q.add(jewel(), { c, r: 0.06, e: c, k: 0.14 }, x, y, z, 0.3, x * 9, 0.25, s);
      const drape = [[-0.03, 0.17, -0.052], [-0.062, 0.146, -0.078], [-0.098, 0.1, -0.09], [-0.118, 0.045, -0.105], [-0.098, 0.014, -0.122], [-0.075, 0.042, -0.122], [-0.062, 0.095, -0.1], [-0.022, 0.142, -0.09], [0.02, 0.15, -0.084]], C = new T.CatmullRomCurve3(drape.map(p => V(...p))); C.getSpacedPoints(34).forEach(p => q.add(ball(0.0066, 12, 9), { c: "#fff6f4", r: 0.16 }, p.x, p.y, p.z));
      // couronne de travers
      q.at(0.022, 0.2, 0.0, 0.2, 0.4, -0.32, 1, f => { f.add(sculpt(lathe([[0.036, 0], [0.04, 0], [0.0405, 0.0145], [0.0375, 0.0145], [0.036, 0]], 40), () => {}), GOLD); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; f.at(sin(a) * 0.0385, 0.012, cos(a) * 0.0385, 0, a, 0, 1, g => { g.add(plate([[-0.0155, 0], [0.0155, 0], [0, 0.034]], 0.0036, 0.001, { steps: 1 }), GOLD); g.add(ball(0.0052, 12, 8), i % 2 ? { c: "#fff6f4", r: 0.15 } : gloss("#ff4d86", 0.1), 0, 0.037, 0); g.add(ball(0.0034, 10, 7), i % 2 ? gloss("#3fd0e0", 0.1) : gloss("#ff4d86", 0.1), 0, -0.004, 0.0025); }); } f.add(ball(0.034, 18, 10), "#a32a4a", 0, 0.004, 0, 0, 0, 0, [1, 0.55, 1]); });
    });
  },
};
const RY = new T.Matrix4(), RZ = new T.Matrix4(), sqrt01 = x => Math.sqrt(clamp(x));
/** Pierre taillée : couronne, table et pavillon à facettes nettes. */
const jewel = () => { const g = lathe([[0, -1.05], [0.98, 0], [0.98, 0], [1, 0.06], [1, 0.06], [0.62, 0.42], [0.62, 0.42], [0, 0.42]], 8).toNonIndexed(); g.computeVertexNormals(); return g; };
/** Referme un tube texturé : la dernière colonne reprend la première avec v = 1 (sinon l'image se replie sur une bande). */
function seam(g, uv, rad) {
  const A = g.attributes, rows = A.position.count / rad, pos = new Float32Array(rows * (rad + 1) * 3), nor = new Float32Array(pos.length), t = new Float32Array(rows * (rad + 1) * 2), idx = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j <= rad; j++) { const a = i * rad + j % rad, b = i * (rad + 1) + j; for (let q = 0; q < 3; q++) { pos[b * 3 + q] = A.position.array[a * 3 + q]; nor[b * 3 + q] = A.normal.array[a * 3 + q]; } t[b * 2] = uv[a * 2]; t[b * 2 + 1] = j / rad; }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + 1, c = a + rad + 1; idx.push(a, b, c, b, c + 1, c); }
  const o = new T.BufferGeometry(); o.setAttribute("position", new T.BufferAttribute(pos, 3)); o.setAttribute("normal", new T.BufferAttribute(nor, 3)); o.setAttribute("uv", new T.BufferAttribute(t, 2)); o.setIndex(idx); return o;
}
/** Peau de carpe : écailles en tuiles, ventre clair, œil et ouïe. */
function scales(g, w, h, [a, b, c, ink]) {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, c); bg.addColorStop(0.18, a); bg.addColorStop(0.5, a); bg.addColorStop(0.82, a); bg.addColorStop(1, c); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const s = h / 8; for (let i = 17; i >= 5; i--) for (let j = -1; j < 9; j++) { const x = i * s * 0.86, y = (j + (i % 2) * 0.5) * s; g.fillStyle = b; g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s * 0.52, PI / 2, PI * 1.5); g.closePath(); g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; g.stroke(); }
  g.fillStyle = c; g.fillRect(0, 0, w * 0.045, h); g.strokeStyle = c; g.lineWidth = 5; for (const y of [0.25, 0.75]) { g.beginPath(); g.arc(w * 0.16, h * y, h * 0.2, -0.9, 0.9); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(w * 0.13, h * y, h * 0.105, 0, TAU); g.fill(); g.fillStyle = ink; g.beginPath(); g.arc(w * 0.128, h * y, h * 0.062, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(w * 0.137, h * y - 4, 3, 0, TAU); g.fill(); }
}
const floor01 = x => ((Math.floor(x) % 2) + 2) % 2 === 1;
/** Framboise : grains serrés autour d'un cœur, collerette de feuilles. */
function raspberry(k, r, x, y, z) {
  k.at(x, y, z, 0.1, 0.5, 0.12, r, q => {
    q.add(sculpt(ball(1, 16, 12), p => { p.y *= 1.15; }), "#b81f48"); const n = 44, g = ball(1, 7, 5);
    for (let i = 0; i < n; i++) { const u = 1 - 1.72 * (i + 0.5) / n, a = i * 2.39996, s = Math.sqrt(1 - u * u); q.add(g, { c: i % 5 ? "#e63a68" : "#f05a84", r: 0.22 }, cos(a) * s * 0.93, u * 1.1, sin(a) * s * 0.93, 0, 0, 0, 0.275); }
    for (let i = 0; i < 5; i++) q.at(0, 1.06, 0, 0, i * TAU / 5, 0, 1, f => f.add(sheet((u, v) => { const w = 0.34 * sin(PI * min(1, u * 0.85 + 0.15)); return [(v - 0.5) * w, 0.22 * sin(u * 2.6) - 0.1 * u, u * 0.86]; }, 7, 3, 0.05), { c: LEAF, r: 0.7 }));
    q.add(tube([[0, 1.1, 0], [0.1, 1.5, 0.05]], 0.07, { seg: 4, rad: 6 }), LEAF);
  });
}
/** Décor de porcelaine : nuages en volutes, fleurs, petits filets dorés. */
function porcelain(g, w, h) {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#fffaf0"); bg.addColorStop(1, "#eaf3ff"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const blue = "#3f63a8", pink = "#f089ab"; g.lineCap = g.lineJoin = "round";
  // hauteur utile du ventre : de 0,42 à 0,9 de l'image (l'image monte le long du profil)
  const cloud = (x, y, s, c = blue, fill = "#cfe2fb") => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = fill; g.strokeStyle = c; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-40, 14); g.bezierCurveTo(-52, 6, -40, -10, -28, -6); g.bezierCurveTo(-26, -24, 0, -28, 6, -14); g.bezierCurveTo(20, -26, 38, -10, 30, 0); g.bezierCurveTo(46, 0, 46, 14, 34, 14); g.closePath(); g.fill(); g.stroke();
    for (const [a, b, r, q] of [[-24, 3, 7, 0], [2, -6, 9, 1], [22, 4, 6, 2]]) { g.beginPath(); for (let i = 0; i < 20; i++) { const t = i / 19 * 4.6 + q, d = r * (1 - i / 24); g.lineTo(a + cos(t) * d, b + sin(t) * d); } g.stroke(); } g.restore(); };
  const flower = (x, y, s) => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - PI / 2; g.fillStyle = pink; g.beginPath(); g.ellipse(x + cos(a) * s * 0.62, y + sin(a) * s * 0.62, s * 0.55, s * 0.4, a, 0, TAU); g.fill(); g.strokeStyle = "#fff6f8"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * s * 0.75, y + sin(a) * s * 0.75); g.stroke(); } g.fillStyle = "#f3c14f"; g.beginPath(); g.arc(x, y, s * 0.24, 0, TAU); g.fill(); };
  const branch = (x, y, d) => { g.strokeStyle = blue; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 22 * d, y - 6, x + 38 * d, y - 26, x + 64 * d, y - 24); g.stroke(); g.fillStyle = "#7fa5dc"; for (const [a, b, r] of [[20, -10, 0.6], [36, -26, -0.5], [54, -18, 0.9]]) { g.beginPath(); g.ellipse(x + a * d, y + b, 8, 3.6, r * d, 0, TAU); g.fill(); } };
  for (let i = 0; i < 4; i++) { const x = (i + 0.5) * w / 4; cloud(x, h * (i % 2 ? 0.36 : 0.42), 1.12); branch(x + 26, h * 0.6, 1); flower(x + 98, h * 0.47, 13); flower(x + 60, h * 0.6, 8.5); flower(x - 30, h * 0.58, 7); }
  g.fillStyle = "#c98f3e"; for (const y of [0.2, 0.215, 0.74, 0.755]) g.fillRect(0, h * y, w, 1.6);
  g.fillStyle = blue; for (let i = 0; i < 32; i++) { g.beginPath(); g.arc((i + 0.5) * w / 32, h * 0.79, 3.4, 0, TAU); g.fill(); g.beginPath(); g.arc((i + 0.5) * w / 32, h * 0.165, 2.6, 0, TAU); g.fill(); }
}

const LETTERS = { S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"], U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"], C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"], R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"], E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"], I: ["111", "010", "010", "010", "010", "010", "111"], L: ["1000", "1000", "1000", "1000", "1000", "1000", "1111"] };
/** Texte en gros pixels. */
function pixels(g, text, x, y, p, color) { g.fillStyle = color; for (const ch of text) { const L = LETTERS[ch]; if (!L) { x += 3 * p; continue; } L.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === "1") g.fillRect(x + i * p, y + j * p, p, p); }); x += (L[0].length + 1) * p; } return x; }
function marquee(g, w, h) {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#ff5fa2"); bg.addColorStop(1, "#6b3fd0"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.22)"; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w / 2, h / 2); const a = i / 12 * TAU; g.lineTo(w / 2 + cos(a) * w, h / 2 + sin(a) * w); g.lineTo(w / 2 + cos(a + 0.24) * w, h / 2 + sin(a + 0.24) * w); g.fill(); }
  pixels(g, "SUCRE", 58, 15, 5, "#3b1a5e"); pixels(g, "SUCRE", 55, 12, 5, "#fff6c9");
  for (let i = 0; i < 2; i++) { g.fillStyle = "#fff"; const x = i ? 226 : 28; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * PI / 5 - PI / 2, r = k % 2 ? 6 : 14; g.lineTo(x + cos(a) * r, 32 + sin(a) * r); } g.fill(); }
}
/** Quatre images d'un petit jeu : un nuage gobe des bonbons au-dessus des collines. */
function arcadeScreen(g, w, h) {
  const F = w / 4, p = 2, S = ["0011110000", "0111111100", "1111111110", "1121112111", "1111111111", "0111111110"], K = ["010010", "111111", "111111", "011110", "001100"];
  const sprite = (rows, x, y, cols, q = p) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== "0") { g.fillStyle = cols[r[i] - 1]; g.fillRect(x + i * q, y + j * q, q, q); } });
  for (let f = 0; f < 4; f++) {
    g.save(); g.beginPath(); g.rect(f * F, 0, F, h); g.clip(); g.translate(f * F, 0); g.fillStyle = "#1b1440"; g.fillRect(0, 0, F, h);
    for (let i = 0; i < 26; i++) { g.fillStyle = ["#fff", "#8fe6ff", "#ff9cd0"][i % 3]; g.fillRect((rnd(i) * F - f * 4 + F) % F, rnd(i + 40) * 54, 2, 2); }
    g.fillStyle = "#ff7ac0"; for (let x = 0; x < F; x += 4) { const y = 66 + 8 * sin((x + f * 8) / 32 * TAU); g.fillRect(x, y, 4, h); } g.fillStyle = "#7a3fd8"; for (let x = 0; x < F; x += 4) { const y = 78 + 5 * sin((x + f * 16) / 64 * TAU + 1); g.fillRect(x, y, 4, h); }
    sprite(S, 22, 30 + [0, 2, 0, -2][f], ["#ffffff", "#2b2140"], 3);
    for (let i = 0; i < 3; i++) sprite(K, 66 + i * 24 - f * 6, 38 + (i % 2) * 6, [["#ffe36a", "#6af0c8", "#ff5c8a"][i]], 2);
    g.fillStyle = "#fff6c9"; for (let i = 0; i < 4; i++) g.fillRect(8 + i * 7, 7, 5, 5); pixels(g, "SCL", 88, 6, 1.6, "#8fe6ff"); g.fillStyle = "rgba(0,0,0,.18)"; for (let y = 0; y < h; y += 3) g.fillRect(0, y, F, 1);
    g.restore();
  }
}

export const ATELIER_BAG_ICONS = { s1_zeppelin: "🛩️", s1_macarons: "🍪", s1_theiere: "🫖", s1_biplan: "✈️", s1_billes: "🍬", s1_borne: "🕹️", s1_nuagetto: "☁️", s1_carrousel: "🎠", s1_cupcake: "🧁", s1_musique: "🎶", s1_raie: "🌌", s1_lanterne: "🪼", s1_astrolabe: "🌘", s1_soda: "🥤", s1_facteur: "📮", s1_dragonnet: "🐲", s1_carpes: "🎏", s1_ilot: "🏝️", s1_sablier: "⏳", s1_butin: "💰" };
/** Sac de l'atelier : un groupe neuf dont les formes et les matières sont partagées. */
export function atelierPack(id) {
  const g = model("sac|" + id, PACKS[id]); g.userData.at = "back"; return g;
}
/** Le même objet sans coussin ni bretelles : élément de décor des écrans et des bannières. */
export function atelierProp(id) {
  bare = true; try { return model("prop|" + id, PACKS[id]); } finally { bare = false; }
}
export const isAtelierPack = id => Object.hasOwn(PACKS, id);

// Vague 3 : les sacs des lots vivent dans vague3/sacs*.js. Ils se servent des mêmes bretelles, nœuds, nuages et couleurs.
export { harness, bow, puff, both, gloss, cloth, lit, GOLD, BRASS, STEEL, ROSE, CREAM, WHITE, MINT, TEAL, DEEP, SKY, NAVY, LEMON, LILAC, COCOA, CARAMEL, CHERRY, INK, LEAF };
/** Ajoute des sacs à l'atelier : sacs { id(k) { … } }, icones { id: "🎒" }. */
export function ajouteSacs(sacs, icones) { Object.assign(PACKS, sacs); Object.assign(ATELIER_BAG_ICONS, icones); }
