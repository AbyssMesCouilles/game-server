// Vague 3, lot « sacs-a » : six sacs. Marche à suivre : RECETTE.md, § 3. Modèle : sugarAtelierSacs.js.
// Repère : origine au milieu du dos, +z vers le joueur, -z vers l'extérieur. Ce fichier n'importe JAMAIS skins.js ni vague3/sacs.js.
// Contrôle du lot : LOT=sacs-a node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

import * as T from "three";
import { TAU, PI, sin, cos, abs, min, max, hypot, atan2, floor, mix, clamp, smooth, rnd, V, fade, sway, ball, rbox, box, cyl, ring, lathe, loft, limb, tube, band, rail, sculpt, sheet, plate, starShape, heartShape, roundRect } from "../sugarAtelier.js";
import { harness, both, gloss, cloth, lit, GOLD, BRASS, STEEL, NAVY, CARAMEL, INK } from "../sugarAtelierSacs.js";

// ---------- Outils du lot ----------
// Chaque sac se dessine dans un repère retourné (demi-tour autour de y) : x vers la droite de l'image vue de dos, y vers le haut, z vers l'extérieur.

/** Coussin cousu : boîte aux coins ronds, maille serrée près des bords. fn retouche ensuite chaque point (gonfler, creuser). */
function mou(w, h, d, r, n = 14, fn = null) {
  const f = v => mix(v, sin(v * PI / 2), 0.6), a = w / 2, b = h / 2, c = d / 2;
  return sculpt(new T.BoxGeometry(2, 2, 2, n, n, max(4, n >> 1)), p => {
    const x = f(p.x) * a, y = f(p.y) * b, z = f(p.z) * c, i = clamp(x, r - a, a - r), j = clamp(y, r - b, b - r), l = clamp(z, r - c, c - r), q = r / (hypot(x - i, y - j, z - l) || 1);
    p.set(i + (x - i) * q, j + (y - j) * q, l + (z - l) * q); if (fn) fn(p);
  });
}
/** Couture piquée : petits tirets le long de f(t) → [x, y, z], t de 0 à 1. */
function pique(k, f, n, look, r = 0.0012, plein = 0.58) {
  for (let i = 0; i < n; i++) k.add(tube([f(i / n), f((i + plein) / n)], r, { seg: 1, rad: 4, cap: false }), look);
}
/** Contour d'un rectangle aux coins ronds, posé à la profondeur z : passepoils et joncs. */
function contour(w, h, r, z, n = 6) {
  const L = [], a = w / 2 - r, b = h / 2 - r;
  for (const [x, y, d] of [[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]]) for (let i = 0; i <= n; i++) { const t = (d + i / n) * PI / 2; L.push([x + r * cos(t), y + r * sin(t), z]); }
  return L;
}
/** Damier : surface f(u, v) → [x, y, z] dont chaque case a sa couleur franche, teinte(i, j). */
function damier(f, nu, nv, teinte) {
  const n = nu * nv * 4, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), idx = [], c = new T.Color(), a = V(), b = V(), o = V(), e = 1e-3;
  let q = 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    c.set(teinte(i, j)); idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const u = (i + x) / nu, v = (j + y) / nv; o.set(...f(u, v)); a.set(...f(u + e, v)).sub(V(...f(u - e, v))); b.set(...f(u, v + e)).sub(V(...f(u, v - e)));
      o.toArray(P, q * 3); a.cross(b).normalize().toArray(N, q * 3); c.toArray(C, q * 3); q++;
    }
  }
  const g = new T.BufferGeometry(); for (const [k, A] of [["position", P], ["normal", N], ["color", C]]) g.setAttribute(k, new T.BufferAttribute(A, 3)); g.setIndex(idx); return g;
}
/** Chaussette : tige, talon, pied ; teinte(i, j) colore chaque case, j de 0 (revers) à 17 (pointe). Tige vers le haut, pied vers +x, haute de 5,5 cm. */
function chaussette(teinte) {
  const c = new T.CatmullRomCurve3([[0, 0.036], [0, 0.017], [0.001, -0.001], [0.011, -0.013], [0.028, -0.0165], [0.045, -0.0165]].map(([x, y]) => V(x, y, 0)), false, "centripetal"), vu = new Map();
  return damier((u, v) => {
    const w = clamp(v), a = -u * TAU, e = 0.0118 * (w < 0.1 ? 1.13 : 1) * (1 + 0.16 * Math.exp(-(((w - 0.5) / 0.1) ** 2))) * Math.sqrt(max(0.0004, 1 - (max(0, w - 0.8) / 0.2) ** 2));
    if (!vu.has(w)) vu.set(w, [c.getPoint(w), c.getTangent(w)]);
    const [p, t] = vu.get(w); return [p.x - t.y * e * sin(a), p.y + t.x * e * sin(a), 0.72 * e * cos(a)];
  }, 8, 18, teinte);
}
/** Bercement : petite rotation autour de l'axe (ax, ay, az, en radians) qui passe par (bx, by, bz), dans le repère du sac. poids(p) dose l'effet. */
const berce = (bx, by, bz, ax, ay, az, phase = 0, vite = 3, poids = null) => (p, o) => {
  const x = p.x - bx, y = p.y - by, z = p.z - bz, k = poids ? poids(p) : 1;
  return sway(o, (ay * z - az * y) * k, (az * x - ax * z) * k, (ax * y - ay * x) * k, phase, vite);
};

/** Sacs : s1_x(k) { harness(k, NAVY); k.add(forme, aspect, x, y, z, rx, ry, rz); … } Garde la forme « deux espaces, s1_x(k) { ». */
export const SACS = {
  s1_secours(k) { // parachute de secours : rabats sanglés, suspentes rangées, poignée rouge, extracteur au bout d'un ressort
    const toile = "#f2dfc0", ombre = "#cbaa78", blanc = new T.Color(toile), brun = new T.Color(ombre), sable = cloth("#cdb283"), feu = "#fb5a2a", fil = { c: "#b98d52", r: 0.8 }, rouge = gloss("#e3263a", 0.22);
    harness(k, "#cdb283", BRASS);
    k.at(0, -0.105, -0.026, 0, PI, 0, 1, q => {
      // peau du sac : x en travers, t le long du profil (bas, face, puis retour sur le dessus), decolle = distance à la toile
      const pli = (x, y) => { const d = hypot(x, y - 0.034), a = atan2(x, y - 0.034); return y > 0.03 ? 0.0034 * sin(a * 9 + sin(a * 4)) * smooth(0.015, 0.06, d) * smooth(0.17, 0.06, d) : 0; };
      const serre = x => Math.exp(-(((abs(x) - 0.098) / 0.019) ** 2)), fronce = (x, y) => 0.0085 * serre(x) + 0.0022 * sin(y * 95 + abs(x) * 60) * Math.exp(-(((abs(x) - 0.098) / 0.045) ** 2)) * (1 - min(1, abs(y) / 0.17) ** 4) + pli(x, y);
      const peau = (x, t, decolle = 0) => {
        const dx = max(0, abs(x) - 0.105), creux = 0.045 - Math.sqrt(max(0, 0.002025 - dx * dx)), s = Math.sign(t) || 1, a = clamp((abs(t) - 0.145) / 0.045, 0, PI / 2), R = 0.045 + decolle, loin = max(0, abs(t) - 0.2157);
        const y = min(abs(t), 0.145) + R * sin(a);
        return [x, s * y, 0.0925 + R * cos(a) - loin - creux - fronce(x, s * y) * cos(a) + 0.016 * (1 - (x / 0.15) ** 2) * (1 - min(1, y / 0.19) ** 2)];
      };
      const pan = (bord, decolle, nu, nv, e = 0.004) => sheet((u, v) => peau(...bord(u, v), decolle), nu, nv, e);
      q.add(mou(0.3, 0.38, 0.125, 0.045, 20, p => { const f = smooth(0.0, 0.05, p.z); p.z += f * (0.016 * (1 - min(1, abs(p.x) / 0.15) ** 2) * (1 - min(1, abs(p.y) / 0.19) ** 2) - fronce(p.x, p.y)); if (abs(p.x) > 0.14) p.x += Math.sign(p.x) * 0.006 * (1 - (p.y / 0.19) ** 2) * (1 - 0.35 * abs(sin(p.y * 48))); }), { c: (p, o, n, l) => o.copy(brun).lerp(blanc, smooth(-0.26, -0.02, l.y) * (1 - 0.5 * serre(l.x) * smooth(0, 0.05, l.z))), r: 0.86 }, 0, 0, 0.075);
      for (const z of [0.05, 0.1]) q.add(tube(contour(0.302, 0.382, 0.046, z), 0.0036, { seg: 48, rad: 5, closed: true }), z > 0.06 ? cloth(feu) : sable);
      // rabats de côté, puis rabat du haut en langue, bordé d'orange
      both(s => { q.add(pan((u, v) => [s > 0 ? mix(0.004, 0.101, u) : mix(-0.101, -0.004, u), mix(-0.066, 0.17, v)], 0.0045, 6, 6), { c: (p, o, n, l) => o.copy(brun).lerp(blanc, 0.82 - 0.4 * serre(l.x)), r: 0.86 }); pique(q, t => peau(s * 0.011, mix(-0.06, 0.03, t), 0.0055), 9, fil); });
      const bas = x => 0.002 + 0.105 * smooth(0.012, 0.118, abs(x)), langue = (u, v) => { const x = mix(-0.103, 0.103, u); return [x, mix(bas(x), 0.25, v)]; };
      q.add(pan(langue, 0.0095, 22, 16, 0.005), { c: (p, o, n, l) => o.copy(brun).lerp(blanc, 1 - 0.45 * serre(l.x) - 110 * max(0, pli(l.x, l.y)) - 0.3 * smooth(0.05, 0, l.y - bas(l.x))), r: 0.84 });
      q.add(tube(Array.from({ length: 23 }, (_, i) => { const x = mix(-0.102, 0.102, i / 22); return peau(x, bas(x), 0.008); }), 0.0036, { seg: 44, rad: 6 }), cloth(feu));
      for (const d of [0.012, 0.019]) pique(q, t => { const x = mix(-0.088, 0.088, t); return peau(x, bas(x) + d, 0.0108); }, 24, fil, 0.0011);
      // suspentes rangées en zigzag dans leurs élastiques
      q.add(pan((u, v) => [mix(-0.07, 0.07, u), mix(-0.176, -0.064, v)], 0.004, 6, 8, 0.003), cloth(feu));
      const corde = { c: "#fff4e2", r: 0.6 }, brin = j => -0.165 + j * 0.0148;
      for (let j = 0; j < 7; j++) q.add(tube([-0.052, 0, 0.052].map(x => peau(x, brin(j), 0.0085)), 0.0043, { seg: 4, rad: 6, cap: false }), corde);
      for (let j = 0; j < 6; j++) { const s = j % 2 ? 1 : -1, [x, y, z] = peau(s * 0.052, (brin(j) + brin(j + 1)) / 2, 0.0085); q.add(ring(0.0074, 0.0043, 8, 6, PI), corde, x, y, z, 0, 0, -s * PI / 2); }
      both(s => q.add(band([-0.17, -0.14, -0.11, -0.08, -0.062].map(y => peau(s * 0.044, y, 0.0125)), 0.011, 0.0034, { seg: 5 }), sable));
      // sangles et boucles de laiton
      both(s => {
        const x = s * 0.098, L = []; for (let i = 0; i <= 22; i++) { const t = mix(-0.255, 0.258, i / 22); L.push(peau(x, t, mix(0.006, 0.015, smooth(-0.1, 0.02, t)))); } q.add(band(L, 0.027, 0.0042, { seg: 30 }), sable);
        for (const d of [-0.0095, 0.0095]) pique(q, t => { const y = mix(0, 0.185, t); return peau(x + d, y, 0.0172); }, 12, fil, 0.0009);
        const [bx, by, bz] = peau(x, -0.028, 0.0185);
        q.at(bx, by, bz, 0, 0, 0, 1, b => {
          b.add(tube(rail([[-0.0195, -0.015, 0], [0.0195, -0.015, 0], [0.0195, 0.015, 0], [-0.0195, 0.015, 0]], 0.006), 0.0037, { seg: 26, rad: 6, closed: true }), BRASS); b.add(limb([-0.019, 0.001, 0.001], [0.019, 0.001, 0.001], 0.0028, 0.0028, 1, 6), BRASS);
          b.add(band([[0, 0.014, 0.001], [0, 0, 0.0052], [0, -0.022, 0.0015], [0, -0.05, -0.0015], [s * 0.002, -0.062, 0.002]], 0.025, 0.0036, { seg: 12 }), sable);
        });
      });
      // sangles de côté, tendues d'un passepoil à l'autre
      both(s => { for (const y of s > 0 ? [0.095, -0.105] : [0.095, 0, -0.105]) { q.add(band([[s * 0.1545, y, 0.02], [s * 0.16, y, 0.06], [s * 0.1565, y, 0.1], [s * 0.14, y, 0.1315], [s * 0.122, y, 0.1405], [s * 0.1, y, 0.143]], 0.02, 0.004, { side: [0, 1, 0], seg: 7 }), sable); q.add(rbox(0.006, 0.027, 0.02, 0.0025), BRASS, s * 0.161, y, 0.066); } });
      // œillet, aiguille de fermeture, boucle de fil rouge
      const [, , cz] = peau(0, 0.034, 0.0108);
      q.add(ring(0.0112, 0.0036, 20, 6), BRASS, 0, 0.034, cz + 0.001); q.add(cyl(0.009, 0.009, 0.002, 16), { c: "#5b4632", r: 0.8 }, 0, 0.034, cz, PI / 2);
      q.add(tube([[-0.0045, 0.034, cz], [-0.006, 0.036, cz + 0.009], [0, 0.038, cz + 0.014], [0.006, 0.036, cz + 0.009], [0.0045, 0.034, cz]], 0.0019, { seg: 14, rad: 5 }), rouge);
      q.add(limb([-0.026, 0.0345, cz + 0.0085], [0.024, 0.0375, cz + 0.0085], 0.0021, 0.0021, 1, 6), STEEL);
      // étiquette de contrôle
      { const [x, y, z] = peau(-0.045, -0.03, 0.007); q.at(x, y, z, 0, 0.06, 0.07, 1, b => { b.add(plate(roundRect(0.043, 0.03, 0.004), 0.003, 0.001, { steps: 1 }), { c: "#2f7fe0", r: 0.45 }); for (const [w, h, d] of [[0.03, 0.0042, 0.0055], [0.02, 0.0042, -0.0045]]) b.add(box(w, h, 0.0012), "#ffffff", (w - 0.03) / 2, d, 0.002); }); }
      // poignée en « D », sa poche et son câble gainé
      q.add(mou(0.036, 0.1, 0.052, 0.014, 8), sable, 0.153, -0.005, 0.085); q.add(band([[0.17, -0.054, 0.085], [0.1745, -0.02, 0.085], [0.1745, 0.02, 0.085], [0.17, 0.044, 0.085]], 0.02, 0.004, { side: [0, 0, 1], seg: 8 }), BRASS);
      q.add(tube([[0.165, 0.05, 0.088], [0.165, -0.06, 0.088], [0.196, -0.064, 0.09], [0.22, -0.036, 0.092], [0.226, -0.005, 0.092], [0.22, 0.026, 0.092], [0.196, 0.054, 0.09]], 0.0094, { seg: 36, rad: 9, closed: true, side: [0, 0, 1] }), rouge);
      q.add(tube([[0.156, 0.044, 0.1], [0.15, 0.075, 0.118], peau(0.118, 0.1, 0.014), peau(0.07, 0.098, 0.0145), peau(0.036, 0.062, 0.0145), [0.022, 0.0372, cz + 0.0085]], 0.0032, { seg: 26, rad: 5 }), STEEL);
      // extracteur : ressort, suspentes et mini-voile à huit fuseaux
      q.at(0, 0.194, 0.084, 0.66, 0, 0, 1, m => {
        const H = 0.066, plie = (p, o) => { const h = p.y - 0.089, A = 0.21, x = p.x; return sway(o, h < H ? -A * max(0, h) ** 2 / (2 * H) : -A * (h - H / 2), A * x * smooth(0, H, h), 0, 0, 3); }, R = 0.112;
        m.add(ring(0.024, 0.005, 24, 6), BRASS, 0, 0, 0, PI / 2); m.add(cyl(0.022, 0.022, 0.004, 24), { c: "#8a6238", r: 0.8 });
        m.add(tube(Array.from({ length: 56 }, (_, i) => { const u = i / 55, a = u * 5 * TAU, r = mix(0.0175, 0.0135, u); return [cos(a) * r, mix(0.002, H, u), sin(a) * r]; }), 0.0032, { seg: 72, rad: 5 }), { ...BRASS, w: plie });
        m.add(lathe([[0, 0], [0.016, 0], [0.0175, 0.003], [0.0165, 0.008], [0.006, 0.012], [0, 0.013]], 20), { ...BRASS, w: plie }, 0, H, 0);
        const voile = (a, v) => { const f = a / TAU * 8, u = f - floor(f), g = sin(PI * u) ** 0.75, t = 0.1 + v * 1.42, r = R * sin(t) * (1 + 0.075 * g * v), y = 0.082 * cos(t) + 0.006 * g * v + 0.012 * g * v ** 6; return [cos(a) * r, H + 0.066 + y, sin(a) * r]; };
        for (let i = 0; i < 8; i++) { m.add(sheet((u, v) => voile((i + clamp(u, 0.001, 0.999)) / 8 * TAU, 1 - v), 6, 8, 0.0035), { c: i % 2 ? toile : feu, r: 0.6, w: plie }); }
        for (let i = 0; i < 8; i++) { const a = (i + 0.001) / 8 * TAU, L = []; for (let j = 0; j <= 7; j++) { const p = voile(a, j / 7); L.push([p[0] * 1.012, p[1] + 0.001, p[2] * 1.012]); } m.add(tube(L, 0.0019, { seg: 9, rad: 4, cap: false }), { c: "#d8c39a", r: 0.7, w: plie }); const b = voile(a, 1); m.add(tube([[cos(a) * 0.006, H + 0.009, sin(a) * 0.006], b], 0.0014, { seg: 1, rad: 4, cap: false }), { c: "#fff0d8", r: 0.7, w: plie }); }
        m.add(lathe([[0, 0], [0.013, -0.001], [0.0135, 0.002], [0.008, 0.005], [0.004, 0.007], [0.006, 0.012], [0, 0.015]], 16, 0), { ...BRASS, w: plie }, 0, H + 0.066 + 0.081, 0);
      });
    });
  },
  s1_boitelettres(k) { // boîte aux lettres en émail : porte ornée, lettre coincée dans la fente, deux ailes de plumes qui battent
    const ciel = "#7fd0ee", encre = "#1f2a52", or = GOLD, email = { c: fade("y", -0.29, 0.02, "#2f8cc2", "#55b3e0", "#6fc6ec"), r: 0.2 };
    harness(k, encre);
    k.at(0, -0.115, -0.026, 0, PI, 0, 1, q => {
      // caisse voûtée : contour droit puis en arc, tendu d'avant en arrière
      const arche = (l, h, haut, z, n = 18) => { const L = []; for (let i = 0; i <= n; i++) { const a = i / n * PI; L.push([l * cos(a), haut - l + l * sin(a) * 1.02, z]); } const r = 0.012; for (const [x, y] of [[-l, 0.02], [-l, -h * 0.4], [-l, -h + r], [-l + r * 0.35, -h + r * 0.35], [-l + r, -h], [0, -h], [l - r, -h], [l - r * 0.35, -h + r * 0.35], [l, -h + r], [l, -h * 0.4], [l, 0.02]]) L.push([x, y, z]); return L; };
      q.add(loft([[0.118, 0.01], [0.126, 0.012], [0.13, 0.02], [0.13, 0.08], [0.13, 0.15], [0.128, 0.159], [0.122, 0.164], [0.11, 0.165], [0.06, 0.1652]].map(([l, z]) => arche(l, 0.15 * l / 0.13, 0.17 * l / 0.13, z))), email);
      // toit : coque débordante, larmier et joncs dorés
      const toit = (u, v, d = 0) => { const a = mix(-0.09, PI + 0.09, u), R = 0.1375 + d; return [R * cos(a), 0.04 + R * sin(a) * 1.02, mix(0.002, 0.183, v)]; };
      q.add(sheet((u, v) => toit(u, v), 30, 4, 0.007), { c: fade("y", -0.08, 0.06, "#2379b2", "#3fa2d4"), r: 0.18 });
      for (const v of [0.02, 0.99]) q.add(tube(Array.from({ length: 21 }, (_, i) => toit(i / 20, v, 0.0005)), v > 0.5 ? 0.0056 : 0.004, { seg: 40, rad: 7 }), or);
      q.add(tube(arche(0.114, 0.135, 0.153, 0.1655, 14).filter((_, i) => i < 15 || i % 2), 0.0021, { seg: 64, rad: 5, closed: true }), or);
      // socle mouluré
      q.add(mou(0.282, 0.026, 0.178, 0.009, 6), { c: encre, r: 0.28 }, 0, -0.158, 0.088); q.add(tube(contour(0.27, 0.166, 0.016, 0, 3), 0.0042, { seg: 40, rad: 6, closed: true }), or, 0, -0.143, 0.088, PI / 2);
      q.add(plate(roundRect(0.226, 0.122, 0.014), 0.006, 0.002, { steps: 1, curve: 3 }), email, 0, -0.171, 0.088, PI / 2); q.add(tube(contour(0.206, 0.102, 0.012, 0, 3), 0.0018, { seg: 36, rad: 5, closed: true }), or, 0, -0.1745, 0.088, PI / 2); q.add(plate(starShape(0.026, 0.0115), 0.004, 0.0012, { steps: 1 }), or, 0, -0.1745, 0.088, PI / 2);
      both(s => { for (const z of [0.022, 0.154]) q.add(lathe([[0, -0.012], [0.0105, -0.011], [0.013, -0.005], [0.0115, 0], [0, 0]], 14), or, s * 0.125, -0.17, z); });
      // porte encre : cadre doré, gonds, serrure
      q.at(0, -0.052, 0.1665, 0, 0, 0, 1, d => {
        d.add(plate(roundRect(0.204, 0.158, 0.02), 0.012, 0.004, { steps: 2, curve: 5 }), { c: (p, o) => o.set("#16204a").lerp(new T.Color("#33447e"), smooth(-0.26, -0.08, p.y)), r: 0.22 });
        d.add(tube(contour(0.186, 0.14, 0.014, 0.0066), 0.0024, { seg: 56, rad: 5, closed: true }), or);
        for (const y of [-0.045, 0.045]) { d.add(cyl(0.0062, 0.0062, 0.032, 12), or, -0.105, y, 0.003); both(s => d.add(ball(0.0068, 10, 6), or, -0.105, y + s * 0.017, 0.003)); }
        d.add(lathe([[0, 0], [0.0165, 0], [0.0165, 0.003], [0.013, 0.0055], [0, 0.0058]], 22), or, 0.079, -0.002, 0.006, PI / 2); d.add(cyl(0.0042, 0.0042, 0.002, 12), INK, 0.079, 0.0015, 0.0122, PI / 2); d.add(box(0.0036, 0.011, 0.002), INK, 0.079, -0.0045, 0.0122);
        // insigne : enveloppe ailée au cachet de cire
        d.at(-0.012, 0, 0.0085, 0, 0, 0, 1, e => {
          e.add(plate(roundRect(0.068, 0.047, 0.005), 0.008, 0.0024, { steps: 1, curve: 3 }), { c: "#ffce63", m: 0.45, r: 0.24 });
          e.add(tube([[-0.031, 0.0205, 0.0045], [0, -0.003, 0.0052], [0.031, 0.0205, 0.0045]], 0.0017, { seg: 12, rad: 5 }), { c: "#a86a1c", m: 0.4, r: 0.35 }); both(s => e.add(tube([[s * 0.031, -0.0205, 0.0045], [s * 0.011, 0, 0.0045]], 0.0014, { seg: 2, rad: 5 }), { c: "#a86a1c", m: 0.4, r: 0.35 }));
          e.add(sculpt(ball(1, 15, 6), p => { const a = atan2(p.x, p.y), r = 0.0105 * (1 + 0.08 * sin(a * 5)); p.x *= r; p.y *= r; p.z *= 0.0045; }), gloss("#d6263f", 0.25), 0, -0.002, 0.006); e.add(plate(heartShape(0.0048), 0.0022, 0.0006, { steps: 1, curve: 4 }), "#ff8a9c", 0, -0.0015, 0.0105);
          both(s => { for (let i = 0; i < 4; i++) e.add(sculpt(ball(1, 12, 6), p => { p.x *= 0.017 - i * 0.0028; p.y *= 0.0046; p.z *= 0.0024; p.y += p.x * p.x * 9 * 0.9; }), or, s * (0.05 - i * 0.0035), 0.014 - i * 0.0088, 0, 0, 0, s * (0.42 - i * 0.16)); });
        });
      });
      // fente et lettre coincée, bord avion rouge et bleu
      q.add(plate(roundRect(0.17, 0.036, 0.01), 0.009, 0.003, { steps: 1, curve: 4 }), or, 0, 0.058, 0.1665); q.add(plate(roundRect(0.15, 0.018, 0.006), 0.004, 0.001, { steps: 1, curve: 3 }), "#141a33", 0, 0.058, 0.1705);
      const frisson = berce(0, -0.057, -0.196, 0.05, 0, 0.035, 0, 11, p => smooth(-0.057, 0.03, p.y));
      q.at(0.012, 0.057, 0.169, 0.42, 0, 0.4, 1, e => {
        const L = 0.12, H = 0.17, bout = 0.104, papier = { c: (p, o) => o.set("#fff4dc"), r: 0.85, e: "#fff0d0", k: 0.22, w: frisson };
        e.add(sheet((u, v) => [(u - 0.5) * L, mix(-0.05, bout, v), 0.004 * sin(PI * u) * v], 6, 6, 0.003), papier);
        const raie = i => ({ c: i % 2 ? "#2f6fd0" : "#e3263a", r: 0.8, flat: true, w: frisson }), bande = (x0, y0, x1, y1, w, i) => { const dx = x1 - x0, dy = y1 - y0, l = hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w, s = 0.55; e.add(sheet((u, v) => [x0 + dx * (u + v * s * 0.6) + nx * v, y0 + dy * (u + v * s * 0.6) + ny * v, 0.0046 * sin(PI * clamp((x0 + dx * u) / L + 0.5)) + 0.0012], 1, 1, 0.0018), raie(i)); };
        for (let i = 0; i < 8; i++) { const x = -L / 2 + 0.004 + i * 0.0143; bande(x, bout - 0.0095, x + 0.0075, bout - 0.0095, 0.0085, i); }
        for (let i = 0; i < 8; i++) { const y = bout - 0.018 - i * 0.0143; both(s => { if (s < 0 && i > 5) return; const x = s * (L / 2 - 0.0062); bande(x + 0.0042, y - 0.0075, x + 0.0042, y, 0.0085, i + (s > 0 ? 1 : 0)); }); }
        e.add(plate(roundRect(0.026, 0.031, 0.002), 0.002, 0.0006, { steps: 1, curve: 2 }), { c: "#ff8fb4", r: 0.7, w: frisson }, 0.034, bout - 0.032, 0.0045); e.add(plate(starShape(0.0085, 0.004), 0.002, 0), { c: "#ffffff", r: 0.7, w: frisson }, 0.034, bout - 0.032, 0.0062);
        for (let i = 0; i < 2; i++) e.add(box(0.034 - i * 0.012, 0.0032, 0.001), { c: "#7f8bb5", r: 0.8, w: frisson }, -0.022 - i * 0.006, bout - 0.046 - i * 0.013, 0.0054);
      });
      // filets de côté
      both(s => q.add(tube([[s * 0.1312, -0.125, 0.03], [s * 0.1312, 0.02, 0.03], [s * 0.1312, 0.02, 0.145], [s * 0.1312, -0.125, 0.145]].flatMap((p, i, L) => { const b = L[(i + 1) % 4]; return [0.12, 0.5, 0.88].map(t => p.map((v, j) => mix(v, b[j], t))); }), 0.0019, { seg: 40, rad: 5, closed: true }), or));
      // ailes : trois rangs de plumes sur un bras duveteux, le bout suit avec un léger retard
      const aile = (p, o) => { const X = max(0, abs(p.x) - 0.133), y = p.y + 0.075, g = Math.sign(p.x), A = 0.314 * smooth(0, 0.03, X); return sway(o, -g * A * y * 0.8, A * X, 0.35 * A * X, -X * 5, 5); };
      both(s => q.at(s * 0.133, 0.03, 0.088, 0, 0, 0, [s, 1, 1], f => {
        const bras = t => [2 * t * (1 - t) * 0.03 + t * t * 0.098, 2 * t * (1 - t) * 0.085 + t * t * 0.068];
        f.add(cyl(0.017, 0.02, 0.012, 16), or, 0.004, 0.012, 0, 0, 0, PI / 2);
        for (const [n, l0, l1, larg, z, pale, fonce] of [[9, 0.075, 0.118, 0.0175, 0, "#ffffff", "#bfe4f6"], [8, 0.05, 0.072, 0.0155, 0.0075, "#ffffff", "#d5eefb"], [7, 0.03, 0.04, 0.0135, 0.014, "#fffdf6", "#ffe9ef"]]) for (let i = 0; i < n; i++) {
          const t = (i + 0.35) / (n - 0.3), [bx, by] = bras(t), a = mix(-1.72, 0.3, t ** 1.25), L = mix(l0, l1, sin(PI * mix(0.18, 0.62, t))), ca = cos(a), sa = sin(a);
          f.add(sheet((u, v) => { const w = larg * Math.sqrt(max(0.02, 1 - (max(0, u - 0.62) / 0.39) ** 2)) * mix(0.55, 1, smooth(0, 0.4, u)), c = (v - 0.5) * 2, r = u * L, plie = -0.1 * L * u * u; return [bx + ca * r - sa * (c * w + plie), by + sa * r + ca * (c * w + plie), z + 0.0011 * i + 0.0045 * (1 - c * c) - 0.012 * u * u]; }, 8, 4, 0.0024),
            { c: (p, o, nn, l) => { const d = hypot(l.x - bx, l.y - by) / L; return o.set(fonce).lerp(new T.Color(pale), smooth(0.05, 0.75, d)); }, r: 0.8, w: aile });
        }
        f.add(tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(t => [...bras(t), 0.016]), t => mix(0.0145, 0.0085, t), { seg: 16, rad: 9 }), { c: "#fffdf8", r: 0.85, w: aile });
      }));
    });
  },
  s1_buste(k) { // buste de couturière : demi-robe de satin épinglée, l'autre moitié garde la toile, la craie et le fil de bâti
    const satin = "#fb5a2a", clair = new T.Color("#ff8250"), vif = new T.Color(satin), creux = new T.Color("#c43c18"), craie = { c: "#ffffff", r: 0.95, e: "#ffffff", k: 0.12 }, bati = { c: "#d8203c", r: 0.7 }, jaune = { c: "#ffcb2e", r: 0.5 };
    harness(k, "#cfae78");
    // silhouette : [hauteur, demi-largeur, demi-épaisseur devant, derrière]
    const P = [[-0.14, 0.076, 0.062, 0.058], [-0.125, 0.086, 0.07, 0.064], [-0.09, 0.09, 0.073, 0.066], [-0.05, 0.081, 0.066, 0.06], [-0.015, 0.064, 0.053, 0.047], [0.008, 0.0575, 0.048, 0.042], [0.035, 0.064, 0.054, 0.044], [0.07, 0.078, 0.066, 0.05], [0.1, 0.085, 0.067, 0.053], [0.128, 0.09, 0.056, 0.05], [0.148, 0.081, 0.046, 0.045], [0.161, 0.058, 0.038, 0.039], [0.172, 0.038, 0.032, 0.033], [0.186, 0.032, 0.029, 0.03], [0.206, 0.0305, 0.028, 0.029]];
    const prof = (y, j) => { let i = 1; while (i < P.length - 1 && y > P[i][0]) i++; const a = P[i - 1], b = P[i], c = P[max(0, i - 2)], d = P[min(P.length - 1, i + 1)], h = b[0] - a[0], t = clamp((y - a[0]) / h), m0 = (b[j] - c[j]) / (b[0] - c[0]) * h, m1 = (d[j] - a[j]) / (d[0] - a[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * m1; };
    /** Point du buste : hauteur, angle (0 devant, positif vers la droite de l'image), distance à la toile. */
    const corps = (y, a, d = 0) => { const c = cos(a), s = sin(a); return [(prof(y, 1) + d) * s, y, (prof(y, c > 0 ? 2 : 3) + d) * c]; };
    k.at(0, -0.1, -0.158, 0, PI, 0, [1.2, 1, 1.12], q => {
      q.add(loft(Array.from({ length: 34 }, (_, i) => { const y = mix(-0.14, 0.206, i / 33); return Array.from({ length: 36 }, (_, j) => corps(y, j / 36 * TAU)); })), { c: (p, o, n, l) => o.set("#c9a268").lerp(new T.Color("#ead0a0"), smooth(-0.17, 0.02, l.y)).multiplyScalar(0.985 + 0.03 * rnd(floor(l.y * 700) + floor(l.x * 700) * 7)), r: 0.92 });
      q.add(lathe([[0, -0.012], [0.05, -0.012], [0.079, -0.006], [0.083, 0], [0, 0.002]], 32), { c: CARAMEL, r: 0.4 }, 0, -0.138, 0.002, 0, 0, 0, [1, 1, 0.8]);
      // bouton de cou tourné, disques d'emmanchure
      q.add(lathe([[0, 0.202], [0.035, 0.202], [0.036, 0.206], [0.033, 0.211], [0.013, 0.215], [0.01, 0.222], [0.0165, 0.232], [0.015, 0.243], [0.006, 0.249], [0, 0.25]], 24), GOLD);
      both(s => q.at(s * 0.0885, 0.122, 0.001, 0, s * PI / 2, 0, 1, b => { b.add(cyl(0.029, 0.031, 0.008, 26), { c: CARAMEL, r: 0.42 }, 0, 0, 0, PI / 2); b.add(ring(0.0295, 0.0032, 28, 6), GOLD, 0, 0, 0.003); b.add(ball(0.006, 10, 6), GOLD, 0, 0, 0.005); }));
      // craie blanche : milieu, découpe princesse, taille, poitrine et hanches ; fil de bâti rouge
      const trace = (f, r = 0.0017) => q.add(tube(Array.from({ length: 12 }, (_, i) => f(i / 11)), r, { seg: 20, rad: 4 }), craie), prince = y => -0.62 - 0.35 * smooth(0.03, 0.16, y) - 0.12 * smooth(0, -0.13, y);
      trace(t => { const y = mix(-0.13, 0.15, t); return corps(y, prince(y), 0.0006); }); trace(t => { const y = mix(-0.13, 0.095, t); return corps(y, -PI / 2, 0.0006); });
      for (const [y, a] of [[0.008, 0.0], [-0.075, -0.1], [0.078, 0.15]]) trace(t => corps(y, mix(-2.4, a, t), 0.0006));
      for (const [y, a] of [[0.035, -1.05], [-0.105, -0.95]]) for (const d of [-0.06, 0.06]) trace(t => corps(y + (t - 0.5) * 0.014, a + (t - 0.5) * d * 4, 0.0007), 0.0014);
      pique(q, t => { const y = mix(-0.125, 0.145, t); return corps(y, prince(y) - 0.17, 0.001); }, 17, bati, 0.0018, 0.62);
      pique(q, t => corps(-0.118, mix(-2.2, -0.3, t), 0.001), 11, bati, 0.0018, 0.6);
      // demi-robe : bustier en biais puis jupe à godets
      const bord = y => y > 0.008 ? mix(-0.3, 0.62, smooth(0.0, 0.17, y)) : -0.3 + 0.12 * smooth(0, -0.2, y);
      const robe = (u, v, d = 0) => {
        const y = mix(-0.185, 0.166, v), a0 = bord(y), a = mix(a0, PI + 0.12, u), s = smooth(0.012, -0.185, y) ** 0.85, g = sin(a * 7.5 + 0.9) * 0.5 + sin(a * 12 - 1) * 0.18, c = cos(a);
        const plis = y > 0.008 ? 0.0016 * sin((a - a0) * 11 + y * 60) * smooth(0.166, 0.13, y) : 0, L = mix(prof(max(y, 0.0), 1), 0.145, s), E = mix(prof(max(y, 0.0), c > 0 ? 2 : 3), c > 0 ? 0.142 : 0.1, s), R = 0.0055 + d + plis + g * 0.021 * s;
        return [(L + R) * sin(a), y - 0.006 * g * s, (E + R) * c];
      };
      const mou2 = (p, o) => { const w = smooth(-0.1, -0.29, p.y) * smooth(-0.11, 0.05, p.x) * smooth(-0.13, -0.2, p.z); return sway(o, 0.014 * w, 0.004 * w, -0.02 * w, p.x * 14, 4); };
      const teinte = (p, o, n, l) => { const s = smooth(0.012, -0.185, l.y) ** 0.85, a = atan2(l.x / (0.0575 + 0.09 * s), l.z / (0.048 + 0.094 * s)), g = sin(a * 7.5 + 0.9) * s; return o.copy(vif).lerp(g > 0 ? clair : creux, abs(g) * (g > 0 ? 0.55 : 0.75)); };
      q.add(sheet(robe, 52, 22, 0.0035), { c: teinte, r: 0.36, w: mou2 });
      q.add(tube(Array.from({ length: 26 }, (_, i) => robe(0, i / 25 * 0.965, -0.0012)), 0.0032, { seg: 34, rad: 6 }), { c: "#ff8a5c", r: 0.32, w: mou2 }); q.add(tube(Array.from({ length: 48 }, (_, i) => robe(i / 47, 0, -0.0012)), 0.0028, { seg: 64, rad: 5 }), { c: "#ff8a5c", r: 0.32, w: mou2 });
      // ceinture drapée et chou de satin
      for (const [y, r, d] of [[0.0135, 0.0062, 0.004], [0.004, 0.0072, 0.006], [-0.006, 0.0062, 0.0045]]) q.add(tube(Array.from({ length: 12 }, (_, i) => { const a = mix(-0.36, PI, i / 11); return corps(y + 0.012 * (i / 11) - 0.004, a, d); }), t => r * (0.75 + 0.35 * sin(PI * t)), { seg: 20, rad: 6 }), { c: "#f2582c", r: 0.3 });
      { const [x, y, z] = corps(0.004, -0.36, 0.012); q.at(x, y, z, 0, -0.36, 0, 1, b => {
        for (const [R, h, n, c, f] of [[0.034, 0.004, 9, "#f2582c", 0.3], [0.026, 0.012, 7, satin, 1.4], [0.017, 0.018, 6, "#ff8a5c", 2.3]]) b.add(sheet((u, v) => { const a = u * TAU + f, r = R * (0.2 + 0.8 * v) * (1 + 0.075 * sin(a * n) * v); return [r * sin(a), r * cos(a), h + 0.008 * v * v + 0.0045 * sin(a * n + 1) * v]; }, 40, 4, 0.0022), { c: (p, o, n2, l) => o.copy(creux).lerp(new T.Color(c), smooth(R * 0.15, R * 0.85, hypot(l.x, l.y))), r: 0.32 });
        b.add(ball(0.0085, 14, 9), GOLD, 0, 0, 0.022);
      }); }
      // épingles à tête ronde, tout le long du bord
      [[0.15, "#2fb3b8"], [0.12, "#ffffff"], [0.09, "#ffd84a"], [0.06, "#e3263a"], [0.033, "#2fb3b8"], [-0.04, "#ffffff"], [-0.075, "#ffd84a"]].forEach(([y, c], i) => { const a = bord(y) + 0.13, p = i < 5 ? corps(y, a, 0.0105) : robe(0.045, (y + 0.185) / 0.351, 0.003), e = corps(y + 0.004, a - 0.22, 0.008); if (i < 5) q.add(limb(e, p, 0.0009, 0.0009, 1, 5), STEEL); else return; q.add(ball(0.0052, 10, 7), gloss(c, 0.2), ...p); });
      // mètre ruban en écharpe : deux pans qui se balancent
      const metre = [[-0.054, 0.035, 0.064], [-0.051, 0.055, 0.07], [-0.049, 0.08, 0.073], [-0.046, 0.11, 0.068], [-0.044, 0.145, 0.054], [-0.0415, 0.168, 0.03], [-0.035, 0.177, 0], [0, 0.179, -0.037], [0.035, 0.177, 0], [0.0415, 0.17, 0.032], [0.045, 0.145, 0.06], [0.048, 0.11, 0.079], [0.05, 0.07, 0.084], [0.052, 0.02, 0.08], [0.056, -0.03, 0.094], [0.06, -0.075, 0.118]];
      const pend = (p, o) => { const h = max(0, 0.04 - p.y), A = 0.13; return sway(o, A * h * smooth(0, 0.08, h) * (p.x < 0 ? 1 : -1), 0, -0.03 * h, p.x < 0 ? 0 : 1.1, 3); };
      const crv = new T.CatmullRomCurve3(metre.map(p => V(...p)), false, "centripetal"), side = t => [cos(mix(0, PI, smooth(0.3, 0.7, t))), 0, 0];
      q.add(sheet((u, v) => { const p = crv.getPointAt(v), a = smooth(0.32, 0.5, v) - smooth(0.5, 0.68, v), w = (u - 0.5) * 0.0165; return [p.x + w * (1 - a), p.y + w * a * 1.0, p.z]; }, 2, 46, 0.0016), { ...jaune, w: pend });
      const L = crv.getLength(); for (let i = 1; i < 80; i++) { const t = i * 0.01 / L; if (t > 0.985) break; if (t > 0.36 && t < 0.62) continue; const p = crv.getPointAt(t), g = i % 5 ? 0.0055 : 0.0105, sgn = p.x < 0 ? 1 : 1, D = crv.getTangentAt(t), e = atan2(D.z, abs(D.y)) * (D.y < 0 ? 1 : -1); q.add(box(g, 0.0016, 0.0012), { c: INK, r: 0.6, w: pend }, p.x - 0.0078 + g / 2, p.y, p.z + 0.0012, e, 0, 0); }
      for (const t of [0.004, 0.996]) { const p = crv.getPointAt(t); q.add(rbox(0.0185, 0.012, 0.005, 0.0015), { ...GOLD, w: pend }, p.x, p.y, p.z); }
      // pied court de laiton, bras de fixation et bobine de fil d'or
      q.add(lathe([[0, -0.222], [0.066, -0.222], [0.07, -0.218], [0.069, -0.212], [0.05, -0.206], [0.016, -0.2], [0.0105, -0.19], [0.0105, -0.172], [0.015, -0.168], [0.015, -0.162], [0.0105, -0.158], [0.0105, -0.145], [0, -0.145]], 32), BRASS); q.add(cyl(0.058, 0.058, 0.004, 28), cloth(satin), 0, -0.2225, 0);
      for (const y of [-0.06, 0.07]) { q.add(limb([0, y, -0.045], [0, y, -0.118], 0.0085), BRASS); q.add(cyl(0.022, 0.022, 0.008, 20), BRASS, 0, y, -0.112, PI / 2); }
      q.at(-0.088, -0.206, 0.03, 0, 0.3, 0.0, 1, b => {
        b.add(lathe([[0, -0.018], [0.021, -0.018], [0.0225, -0.015], [0.021, -0.012], [0.011, -0.011], [0.011, 0.025], [0.021, 0.026], [0.0225, 0.029], [0.021, 0.032], [0.005, 0.032], [0.005, 0.03], [0, 0.03]], 20), { c: CARAMEL, r: 0.45 });
        b.add(lathe(Array.from({ length: 25 }, (_, i) => [0.0172 + 0.0014 * abs(cos(i * PI / 2)), -0.011 + i * 0.0015]), 20), { c: "#ffc83a", m: 0.5, r: 0.3 });
      });
      q.add(tube([[-0.07, -0.19, 0.036], [-0.05, -0.198, 0.07], [-0.062, -0.17, 0.088], [-0.082, -0.13, 0.066], corps(-0.1, -0.95, 0.004)], 0.0012, { seg: 22, rad: 4 }), { c: "#ffc83a", m: 0.4, r: 0.35 }); { const a = corps(-0.1, -0.95, 0.003), b = corps(-0.082, -0.72, 0.004); q.add(limb(a, b, 0.0017, 0.0007, 1, 5), STEEL); }
    });
  },
  s1_tricot(k) { // panier d'osier plein de pelotes, deux aiguilles qui s'entrechoquent, tricot rayé qui pend sur le devant
    const FRAISE = "#ff4683", TURQ = "#1ea3a9", CITRON = "#ffc425", LILAS = "#a27eec", REGLISSE = "#1f1a2a", brun = new T.Color("#8a5424"), blond = new T.Color("#e3ab62"), ECRU = "#f4dcb2";
    harness(k, "#ecdcbc", REGLISSE);
    k.at(0, -0.12, -0.172, 0, PI, 0, 1, q => {
      q.at(0, 0, 0, 0, 0, 0, [1, 1, 0.86], b => {
        // osier : montants et brins croisés, un sur deux devant
        const rayon = y => 0.151 - 0.026 * smooth(0, -0.16, y) + 0.007 * sin(PI * clamp(-y / 0.16)), noeud = (a, y) => { const j = floor(-y / 0.02 + 1e-4), t = abs(sin(y * PI / 0.02)); return 2 * t * (0.62 + 0.38 * sin(a * 23 + (j % 2) * PI)) - 1; };
        const osier = sculpt(new T.CylinderGeometry(1, 1, 0.16, 92, 24, true), p => { const a = atan2(p.x, p.z), y = p.y - 0.08, r = rayon(y) + 0.0046 * noeud(a, y); p.x *= r; p.z *= r; });
        b.add(osier, { c: (p, o, n, l) => { const a = atan2(l.x, l.z), h = noeud(a, l.y - 0.08); return o.copy(brun).lerp(blond, 0.5 + 0.5 * h).multiplyScalar(0.93 + 0.14 * rnd(floor(-(l.y - 0.08) / 0.02) * 7 + floor(a * 23 / PI))); }, r: 0.72 }, 0, -0.08, 0);
        b.add(damier((u, v) => [0.125 * (0.02 + v) * sin(u * TAU), -0.158 - 0.003 * sin(PI * v), 0.125 * (0.02 + v) * cos(u * TAU)], 24, 5, (i, j) => (i + j) % 2 ? "#dca45f" : "#a56a30"), { c: "#ffffff", r: 0.75 });
        const tresse = (R, y, r, t, f, n, seg) => tube(Array.from({ length: n * 6 }, (_, i) => { const a = i / (n * 6) * TAU, e = a * n + f; return [(R + r * cos(e)) * sin(a), y + r * sin(e), (R + r * cos(e)) * cos(a)]; }), t, { seg, rad: 4, closed: true });
        for (const f of [0, PI]) b.add(tresse(0.127, -0.154, 0.0045, 0.0052, f, 12, 60), { c: f ? "#c98f4e" : "#dba461", r: 0.65 });
        for (const f of [0, PI]) b.add(tresse(0.149, -0.004, 0.0055, 0.0064, f, 14, 76), { c: f ? "#c98f4e" : "#e0aa66", r: 0.65 });
        // doublure vichy rabattue par-dessus le bord, ourlet en pointes
        const pli = (u, v) => { const a = u * TAU, w = 1 - v, bas = 0.05 + 0.007 * abs(sin(a * 11)); return ((r, y) => [r * sin(a), y, r * cos(a)])(w < 0.35 ? mix(0.134, 0.153, sin(w / 0.35 * PI / 2)) : 0.1555 + 0.0085 * smooth(0.35, 0.6, w) + 0.0018 * sin(a * 22) * w - 0.004 * smooth(0.6, 1, w), w < 0.35 ? mix(-0.03, 0.0125, sin(w / 0.35 * PI / 2)) : mix(0.0125, -bas, (w - 0.35) / 0.65)); };
        b.add(damier(pli, 60, 6, (i, j) => ["#ffffff", "#ffb3cb", "#ff7fa6"][i % 2 + j % 2]), { c: "#ffffff", r: 0.9 });
        b.add(cyl(0.135, 0.135, 0.004, 28), "#ff9dbb", 0, -0.02, 0);
      });
      both(s => q.add(tube([[s * 0.15, -0.028, -0.03], [s * 0.18, -0.02, -0.026], [s * 0.192, -0.012, 0], [s * 0.18, -0.02, 0.026], [s * 0.15, -0.028, 0.03]], 0.0072, { seg: 12, rad: 7 }), { c: "#7a4526", r: 0.5 }));
      // pelotes : tours de laine croisés autour d'un cœur sombre
      const pelote = (R, c, x, y, z, g, tours = 5) => { const fonce = new T.Color(c).multiplyScalar(0.62).getStyle(); q.at(x, y, z, g, g * 1.7, g * 0.6, R, b => {
        b.add(ball(0.93, 11, 7), { c: fonce, r: 0.95 });
        for (let i = 0; i < tours; i++) b.at(0, 0, 0, i * 1.13 + 0.3, i * 2.1, i * 0.77, 1, d => { for (let j = -1.5; j < 2; j++) { const h = j * 0.235 + 0.03 * sin(i * 3 + j); d.add(ring(Math.sqrt(1 - h * h) * (0.955 + 0.012 * i), 0.092, 18, 3), { c: j > 0 ? c : new T.Color(c).lerp(new T.Color("#ffffff"), 0.12).getStyle(), r: 0.92 }, 0, 0, h); } });
      }); };
      pelote(0.071, FRAISE, -0.083, 0.038, 0.048, 0.4); pelote(0.066, CITRON, 0.0, 0.082, -0.034, 1.9); pelote(0.062, TURQ, 0.092, 0.04, -0.002, 3.1); pelote(0.037, LILAS, -0.012, 0.045, 0.078, 4.2, 4);
      // aiguilles croisées : elles s'entrechoquent, chacune tournant à l'envers de l'autre
      const cx = 0.032, cy = 0.05, cz = 0.141, clic = (s, poids) => berce(-cx, cy - 0.12, 0, 0, 0, s * 0.05, 0, 11, poids);
      both(s => { const w = clic(s), d = [0.148, 0.142], o = s * 0.005;
        q.add(tube([[cx - s * 0.052, cy - d[1] * 0.35, cz + o], [cx, cy, cz + o], [cx + s * d[0], cy + d[1], cz + o - 0.05]], t => 0.0058 * smooth(-0.04, 0.1, t), { seg: 8, rad: 7 }), { c: "#eec489", r: 0.38, w });
        q.add(ball(0.0145, 12, 8), { c: s > 0 ? FRAISE : TURQ, r: 0.22, w }, cx + s * d[0], cy + d[1], cz + o - 0.05); q.add(cyl(0.0088, 0.0088, 0.005, 12), { ...GOLD, w }, cx + s * d[0] * 0.92, cy + d[1] * 0.92, cz + o - 0.046, 0, 0, -s * 0.806); });
      // tricot : jersey à mailles en « v », lisière réglisse, bord du bas qui roule
      const NC = 13, NR = 25, lw = 0.0102, haut = c => cy + 0.002 + abs(c - NC / 2) * lw * 0.96, bas = -0.187;
      const point = (c, r) => { const v = max(0, r / NR), y0 = haut(c), y = mix(y0, bas, v ** (1 - 0.12 * (y0 - cy) / 0.06)), roule = smooth(0.86, 1, v); return [cx + (c - NC / 2) * lw * (1 - 0.07 * sin(PI * v)), y + 0.012 * roule * roule, cz + 0.004 - 0.026 * abs(c - NC / 2) / NC * (1 - v) ** 2 + 0.012 * smooth(0, 0.25, v) - 0.016 * smooth(0.35, 1, v) + 0.014 * roule + 0.0025 * sin(c * 0.9 + v * 5)]; };
      const suite = [FRAISE, ECRU, TURQ, CITRON, LILAS], rang = (c, r) => c < 1 || c >= NC - 1 || r >= NR - 1 ? REGLISSE : suite[floor(r / 3) % 5];
      const pend = (p, o) => { const y = p.y + 0.12, h = clamp((0.02 - y) / 0.2), t = smooth(0.0, 0.05, y); if (t > 0) return clic(p.x < -cx ? 1 : -1, () => t * min(1, abs(p.x + cx) / 0.012))(p, o); return sway(o, 0.017 * h * h, 0, -0.008 * h, h * 0.9, 3); };
      const mailles = () => { // chaque jambe de « v » : une arête bombée de cinq points
        const P = [], C = [], N = [], I = [], col = new T.Color();
        for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) { col.set(rang(c, r)); if (r >= NR - 1 || c < 1 || c >= NC - 1) col.lerp(new T.Color("#6a5f7c"), 0.18);
          const A = V(...point(c + 0.5, r + 1.25)); for (const s of [-1, 1]) {
            const B = V(...point(c + 0.5 + s * 0.42, r - 0.05)), D = B.clone().sub(A).normalize(), S = V(D.y, -D.x, 0).normalize(), M = A.clone().lerp(B, 0.55), n = P.length / 3, w = 0.0027;
            for (const [p, nx, nz, k] of [[A, 0, 1, 0.72], [B, 0, 1, 0.8], [M.clone().addScaledVector(S, w).setZ(M.z + 0.0002), 0.8, 0.6, 0.86], [M.clone().addScaledVector(S, -w).setZ(M.z + 0.0002), -0.8, 0.6, 0.86], [M.clone().setZ(M.z + 0.0034), 0, 1, 1.06]]) { P.push(p.x, p.y, p.z + 0.0022); N.push(S.x * nx, S.y * nx, nz); C.push(min(1, col.r * k), min(1, col.g * k), min(1, col.b * k)); }
            I.push(n, n + 2, n + 4, n + 2, n + 1, n + 4, n + 1, n + 3, n + 4, n + 3, n, n + 4);
          } }
        const g = new T.BufferGeometry(); for (const [k2, L] of [["position", P], ["normal", N], ["color", C]]) g.setAttribute(k2, new T.BufferAttribute(new Float32Array(L), 3)); g.setIndex(I); return g;
      };
      q.add(mailles(), { c: "#ffffff", r: 0.9, w: pend });
      q.add(sheet((u, v) => { const p = point(u * NC, (1 - v) * NR); p[2] -= 0.0022; return p; }, 13, 17, 0.003), { c: (p, o, n, l) => { const c = clamp((l.x - cx) / lw + NC / 2, 0, NC - 0.01), h = haut(c), r = clamp((h - l.y) / (h - bas), 0, 0.999) * NR; return o.set(rang(floor(c), floor(r))).multiplyScalar(0.5); }, r: 0.95, w: pend });
      for (let c = 0; c < NC; c++) { const x = c + 0.5, s = x < NC / 2 ? -1 : 1; if (abs(x - NC / 2) < 0.4) continue; const [px, py, pz] = point(x, 0); q.add(ring(0.0072, 0.002, 8, 3), { c: rang(c, 0), r: 0.9, w: pend }, px, py + 0.0015, cz + s * 0.004 - 0.026 * abs(x - NC / 2) / NC, 0, PI / 2 - s * 0.35, 0); }
      // le fil part des aiguilles et rejoint la pelote fraise
      q.add(tube([[cx - 0.005, cy + 0.006, cz + 0.012], [cx - 0.03, cy - 0.03, cz + 0.02], [-0.03, -0.012, cz + 0.02], [-0.07, 0.004, cz + 0.008], [-0.1, 0.03, cz - 0.02], [-0.105, 0.062, cz - 0.045], [-0.09, 0.085, cz - 0.066]], 0.0029, { seg: 24, rad: 4 }), { c: FRAISE, r: 0.9 });
    });
  },
  s1_laverie(k) { // mini machine à laver : tambour qui tourne avec six chaussettes dépareillées, mousse, voyant, panier de linge plié
    const menthe = { c: (p, o) => o.copy(bas).lerp(haut, clamp((p.y + 0.31) / 0.32)), r: 0.18 }, bas = new T.Color("#43b488"), haut = new T.Color("#7bdcb2"), chrome = { c: "#dfe6ee", m: 0.75, r: 0.16 }, blanc = gloss("#fffaf2", 0.25), mousse = { c: "#ffffff", r: 0.35, e: "#dff3ff", k: 0.12 };
    const rayee = (a, b, bout) => (i, j) => j < 2 || j > 14 || j > 7 && j < 11 && i > 3 ? bout : j % 4 < 2 ? a : b;
    harness(k, "#5fc79c", STEEL);
    k.at(0, -0.155, -0.034, 0, PI, 0, 1, q => {
      // caisse, façade percée, plinthe et pieds
      q.add(mou(0.25, 0.3, 0.12, 0.022, 10), menthe, 0, 0, 0.06);
      const face = roundRect(0.254, 0.304, 0.026), trou = new T.Path(); trou.absarc(0, -0.032, 0.0855, 0, TAU, true); face.holes.push(trou);
      q.add(plate(face, 0.048, 0.006, { curve: 12, steps: 1 }), { ...menthe, flat: true }, 0, 0, 0.142);
      q.add(tube(contour(0.25, 0.3, 0.024, 0.117), 0.0022, { seg: 52, rad: 5, closed: true }), chrome);
      q.add(mou(0.232, 0.02, 0.142, 0.006, 4), { c: "#2a7a60", r: 0.5 }, 0, -0.155, 0.083); both(s => { for (const z of [0.03, 0.135]) q.add(cyl(0.013, 0.015, 0.014, 14), chrome, s * 0.095, -0.166, z); });
      // hublot : anneau de chrome, joint sombre, charnière et poignée
      const hy = -0.032, hz = 0.166;
      q.add(lathe([[0.079, -0.004], [0.079, 0.012], [0.083, 0.019], [0.091, 0.021], [0.1, 0.016], [0.105, 0.006], [0.105, -0.004]].reverse(), 44), chrome, 0, hy, hz, PI / 2);
      q.add(ring(0.0785, 0.0055, 40, 6), { c: "#47586a", r: 0.6 }, 0, hy, hz + 0.004); q.add(ring(0.101, 0.0022, 48, 5), { c: "#36976f", r: 0.4 }, 0, hy, hz + 0.003);
      for (const y of [-0.026, 0.026]) q.add(mou(0.026, 0.016, 0.016, 0.005, 4), chrome, -0.106, hy + y, hz + 0.008); q.add(cyl(0.0052, 0.0052, 0.078, 10), chrome, -0.114, hy, hz + 0.011);
      q.add(tube([[0.096, hy - 0.026, hz + 0.014], [0.106, hy - 0.022, hz + 0.024], [0.109, hy, hz + 0.027], [0.106, hy + 0.022, hz + 0.024], [0.096, hy + 0.026, hz + 0.014]], 0.0064, { seg: 16, rad: 8 }), blanc);
      // fond de cuve, puis tambour mobile : tôle percée, aubes et chaussettes
      q.add(lathe([[0.0865, 0.044], [0.0855, 0], [0, 0]], 32), { c: "#5f7486", r: 0.5 }, 0, hy, 0.1215, PI / 2);
      q.part(0, hy, 0.1235, (t, m) => m.makeRotationZ(5.2 * sin(t * 0.4)), d => {
        const tole = { c: "#cfdbe6", m: 0.35, r: 0.36, e: "#9fc4d8", k: 0.2 };
        d.add(lathe([[0.0795, 0.04], [0.0795, 0.004], [0.075, 0.0005], [0, 0]], 32), tole, 0, 0, 0, PI / 2);
        for (let r = 0; r < 4; r++) for (let i = 0; i < 6 * r + (r ? 0 : 1); i++) d.add(new T.CircleGeometry(0.0042, 7), { c: "#3e5263", r: 0.9 }, 0.0195 * r * cos(i / max(1, 6 * r) * TAU), 0.0195 * r * sin(i / max(1, 6 * r) * TAU), 0.0022);
        for (let i = 0; i < 3; i++) d.at(0, 0, 0, 0, 0, i * TAU / 3 + 0.35, 1, a => a.add(mou(0.02, 0.018, 0.036, 0.007, 4), { c: "#eef4fa", r: 0.3, e: "#b9d4e6", k: 0.15 }, 0, 0.0715, 0.02));
        [["#f93f86", "#ffa6c8", "#f93f86"], ["#ffc21f", "#ffe58a", "#ff8a24"], ["#12a3aa", "#8fe6e3", "#0b7780"], ["#9270ea", "#cdb9ff", "#6a49c9"], ["#e01f3e", "#ffb3bd", "#e01f3e"], ["#f7dcae", "#e0ac68", "#a86f35"]].forEach(([a, b, c], i) => {
          const g = i / 6 * TAU + 0.2, r = 0.041 + 0.004 * (i % 2), w = (p, o) => sway(o, -0.006 * cos(g), -0.006 * sin(g), 0.0015, i * 2.4, 7);
          d.at(r * cos(g), r * sin(g), 0.019 + 0.013 * (i % 3), 0.25 * (i % 2 ? 1 : -1), 0.2, g + [2.2, 0.7, 2.7, 1.1, 3.4, 0.3][i], 1.12, s => s.add(chaussette(rayee(a, b, c)), { c: "#ffffff", r: 0.85, e: a, k: 0.12, w }, -0.014, -0.006, 0));
        });
      });
      // verre bombé, deux reflets peints dessus
      const R = 0.112, vitre = (a, e, d = 0) => [(R + d) * sin(e) * cos(a), hy + (R + d) * sin(e) * sin(a), hz + 0.012 + 0.03 - R + (R + d) * cos(e)];
      q.glass(new T.SphereGeometry(R, 32, 7, 0, TAU, 0, 0.77), { c: "#dff6ff", o: 0.13, r: 0.05 }, 0, hy, hz + 0.042 - R, PI / 2);
      for (const [a0, a1, e, l] of [[1.85, 2.75, 0.6, 0.05], [2.86, 3.0, 0.6, 0.04]]) q.add(sheet((u, v) => vitre(mix(a1, a0, u), e + (v - 0.5) * 2 * l * Math.sqrt(max(0.01, 1 - (2 * u - 1) ** 2)), 0.0012), 12, 2, 0.0008), { c: "#ffffff", e: "#ffffff", k: 0.45, r: 0.3 });
      // bandeau : tiroir à lessive entrouvert, deux boutons, voyant
      q.add(plate(roundRect(0.226, 0.052, 0.012), 0.008, 0.003, { steps: 1, curve: 4 }), blanc, 0, 0.112, 0.169);
      q.add(mou(0.082, 0.036, 0.05, 0.006, 5), { c: "#e6f7ef", r: 0.3 }, -0.063, 0.111, 0.176); q.add(mou(0.09, 0.043, 0.009, 0.004, 5), blanc, -0.063, 0.111, 0.203); q.add(mou(0.036, 0.009, 0.01, 0.0035, 4), chrome, -0.063, 0.1, 0.209);
      for (let i = 0; i < 22; i++) { const u = rnd(i + 3), v = rnd(i + 51), coule = i > 15, r = mix(0.0085, 0.0165, rnd(i + 90)) * (coule ? 0.95 - (i - 16) * 0.09 : 1); q.add(ball(1, 8, 5), mousse, coule ? mix(-0.03, -0.018, u) : mix(-0.1, -0.024, u), coule ? 0.128 - (i - 16) * 0.0125 : 0.135 + 0.014 * v * sin(PI * u), coule ? 0.2 - (i - 16) * 0.0022 : mix(0.176, 0.204, v), 0, 0, 0, r); }
      for (const [x, y, z, r] of [[-0.012, 0.151, 0.2, 0.0055], [0.004, 0.163, 0.192, 0.0038], [-0.105, 0.158, 0.2, 0.0046]]) q.add(ball(r, 10, 7), { ...mousse, w: (p, o) => sway(o, 0.004, 0.007, 0, x * 60, 3) }, x, y, z);
      for (const [x, r, c] of [[0.018, 0.0165, "#ff6fa4"], [0.057, 0.0135, "#22a9b0"]]) { q.add(lathe([[0, 0.016], [r * 0.75, 0.016], [r * 0.86, 0.013], [r * 0.9, 0.003], [r * 1.12, 0.002], [r * 1.12, 0]].reverse(), 22), gloss(c, 0.22), x, 0.112, 0.172, PI / 2); q.add(box(0.0032, r * 0.95, 0.003), "#ffffff", x + r * 0.26, 0.112 + r * 0.38, 0.1885, 0, 0, -0.6); for (let i = 0; i < 5; i++) { const a = mix(-2.2, 2.2, i / 4); q.add(new T.CircleGeometry(0.0017, 6), INK, x + sin(a) * r * 1.38, 0.112 + cos(a) * r * 1.38, 0.1733); } }
      // voyant : deux gouttes de lumière qui passent l'une devant l'autre, le rose puis le turquoise
      q.add(ring(0.0118, 0.0032, 20, 6), chrome, 0.094, 0.112, 0.174); const lueur = s => (p, o) => sway(o, 0, 0, -0.0034 * s, 0, 1);
      q.add(ball(1, 14, 8), { ...lit("#ff4f97", 0.95), w: lueur(1) }, 0.094, 0.112, 0.174, 0, 0, 0, [0.0112, 0.0112, 0.0055]); q.add(ball(1, 14, 8), { ...lit("#1fd6d2", 0.85), w: lueur(-1) }, 0.094, 0.112, 0.174, 0, 0, 0, [0.0112, 0.0112, 0.0085]);
      // tuyau d'eau annelé et petit cœur d'émail
      q.add(tube([[-0.118, 0.1, 0.03], [-0.15, 0.09, 0.034], [-0.158, 0.03, 0.045], [-0.15, -0.05, 0.05], [-0.157, -0.11, 0.045], [-0.12, -0.13, 0.035]], t => 0.0084 + 0.0011 * sin(t * 190), { seg: 74, rad: 7 }), { c: "#eef3f6", r: 0.4 });
      q.add(plate(heartShape(0.0105), 0.005, 0.0015, { steps: 1, curve: 4 }), gloss("#ff7fae", 0.2), 0.102, -0.132, 0.1675);
      // panier de linge : serviettes pliées, chaussette rayée qui pend à sa pince
      const bac = (l, p, y) => contour(l, p, 0.028, y, 4).map(([x, z, h]) => [x, h, 0.085 + z]);
      q.add(loft([bac(0.186, 0.112, 0.151), bac(0.206, 0.13, 0.153), bac(0.214, 0.138, 0.175), bac(0.224, 0.146, 0.2), bac(0.216, 0.138, 0.2), bac(0.206, 0.128, 0.172)].map(L => L.reverse()), false), { c: "#ae93f0", r: 0.42 });
      q.add(tube(bac(0.22, 0.142, 0.2), 0.0055, { seg: 44, rad: 6, closed: true }), { c: "#8f6ee0", r: 0.38 });
      for (let i = 0; i < 9; i++) q.add(new T.CircleGeometry(1, 10), { c: "#7a5ec8", r: 0.7, flat: true }, -0.08 + i * 0.02, 0.1765, 0.1565, -0.16, 0, 0, [0.0036, 0.0125, 1]);
      [[-0.052, 0.2, "#f7d9ac"], [-0.05, 0.221, "#ff82ab"], [-0.054, 0.24, "#fbecd2"], [0.05, 0.2, "#5fcfd0"], [0.052, 0.221, "#ffcf47"]].forEach(([x, y, c], i) => q.add(mou(0.094, 0.0215, 0.108, 0.0104, 6, p => { p.y += 0.0035 * sin(p.x * 60 + i) * smooth(-0.05, 0.05, p.z); }), { c, r: 0.92 }, x, y - 0.004, 0.083, 0, 0.04 * sin(i * 3)));
      const pend = berce(-0.139, 0.042, -0.16, 0.13, 0, 0.09, 0.7, 4, p => smooth(0.045, 0.0, p.y));
      q.at(0.139, 0.17, 0.128, 0, 0.45, -0.06, 1.7, s => s.add(chaussette(rayee("#ff5f8f", "#fff4e0", "#2fb3b8")), { c: "#ffffff", r: 0.85, w: pend }, 0, -0.02, 0));
      both(s => q.add(rbox(0.0052, 0.036, 0.009, 0.002), { c: "#e6b877", r: 0.6 }, 0.128 + s * 0.0052, 0.203, 0.126, 0, 0, -0.1 + s * 0.1)); q.add(ring(0.0055, 0.0016, 10, 5), STEEL, 0.128, 0.201, 0.126);
    });
    },
  s1_sacasac(k) { // un cartable qui porte un cartable qui porte un cartable… quatre fois la même forme, chacun rebondit un peu après le précédent
    const ROSES = ["#ff619b", "#ffa0c3", "#ffc6db", "#ffe4ee"], VIFS = ["#f4457f", "#ff80ae", "#ffabc9", "#ffd0e1"], BLEUS = ["#2fb8bc", "#5bcfd2", "#8fe4e4", "#bdf2f1"], LAIT = "#fff6ea";
    harness(k, BLEUS[0]);
    // peau du cartable : x en travers, t le long du profil (bas, face, dessus), d = distance à la toile
    const etroit = y => 1 - 0.13 * smooth(-0.02, 0.16, y), peau = (x, t, d = 0) => {
      const s = Math.sign(t) || 1, a = clamp((abs(t) - 0.1) / 0.05, 0, PI / 2), y = min(abs(t), 0.1) + (0.05 + d) * sin(a), loin = max(0, abs(t) - 0.1785), dx = max(0, abs(x) / etroit(s * y) - 0.09), creux = 0.05 - Math.sqrt(max(0, 0.0025 - dx * dx));
      return [x, s * y, 0.07 + (0.05 + d) * cos(a) - loin - creux + 0.012 * max(0, 1 - (x / 0.14) ** 2) * (1 - min(1, y / 0.15) ** 2)];
    };
    // la forme, une seule fois : [géométrie, rôle, place…]
    const F = [], pose = (g, role, ...ou) => F.push([g, role, ou]);
    pose(mou(0.28, 0.3, 0.12, 0.05, 11, p => { const y = p.y; p.x *= etroit(y); if (p.z > 0.01) p.z += 0.012 * smooth(0.01, 0.05, p.z) * max(0, 1 - (p.x / 0.14) ** 2) * (1 - (y / 0.15) ** 2); if (abs(p.x) > 0.1) p.x += Math.sign(p.x) * 0.004 * (1 - (y / 0.15) ** 2); }), "corps", 0, 0, 0.06);
    pose(tube(contour(0.283, 0.302, 0.05, 0.075).map(([x, y, z]) => [x * etroit(y) * 1.012, y, z]), 0.0036, { seg: 40, rad: 4, closed: true }), "lait");
    const bas = x => -0.012 + 0.05 * (abs(x) / 0.112) ** 5, col = t => mix(1, 0.67, smooth(0.05, 0.165, t));
    pose(sheet((u, v) => { const x = mix(-0.112, 0.112, u), t = mix(bas(x), 0.202, v); return peau(x * col(t), t, 0.007 + 0.003 * sin(PI * min(1, v * 2.2)) * (1 - v)); }, 10, 13, 0.006), "rabat");
    pose(tube(Array.from({ length: 19 }, (_, i) => { const x = mix(-0.112, 0.112, i / 18); return peau(x, bas(x), 0.005); }), 0.0042, { seg: 22, rad: 5 }), "lait");
    for (let i = 0; i < 17; i++) { const f = t => { const x = mix(-0.098, 0.098, t); return peau(x, bas(x) + 0.0135, 0.0098); }; pose(tube([f(i / 17), f((i + 0.58) / 17)], 0.0014, { seg: 1, rad: 4, cap: false }), "couture"); }
    // poche avant : rabat, fermeture dorée, étoile
    pose(mou(0.186, 0.094, 0.05, 0.02, 7, p => { if (p.z > 0) p.z += 0.007 * (1 - (p.x / 0.093) ** 2) * (1 - (p.y / 0.047) ** 2); }), "vif", 0, -0.085, 0.133);
    pose(tube([[-0.085, -0.056, 0.152], [-0.05, -0.053, 0.162], [0, -0.052, 0.165], [0.05, -0.053, 0.162], [0.085, -0.056, 0.152]], 0.0036, { seg: 10, rad: 5 }), "or"); pose(box(0.009, 0.022, 0.005), "or", 0.052, -0.064, 0.1655, 0, 0, 0.12);
    pose(plate(starShape(0.021, 0.0105, 5), 0.006, 0.002, { steps: 1 }), "lait", -0.004, -0.092, 0.1665, 0.04);
    // sangles à boucles, poignée, poches de côté
    both(s => {
      pose(band([0.21, 0.19, 0.165, 0.13, 0.09, 0.04, -0.01, -0.04, -0.055].map((t, i) => peau(s * 0.078 * mix(1, 0.8, smooth(0.05, 0.165, t)), t, [0.0125, 0.0125, 0.0125, 0.0125, 0.0125, 0.0125, 0.0125, 0.01, 0.002][i])), 0.022, 0.0045, { seg: 15 }), "sangle");
      const [x, y, z] = peau(s * 0.078, -0.024, 0.017); pose(tube(rail([[-0.0165, -0.013, 0], [0.0165, -0.013, 0], [0.0165, 0.013, 0], [-0.0165, 0.013, 0]], 0.005), 0.0036, { seg: 20, rad: 4, closed: true }), "or", x, y, z + 0.003, 0.05); pose(limb([0, -0.013, 0.002], [0, 0.011, 0.004], 0.0026, 0.002, 1, 5), "or", x, y, z + 0.004, 0.05);
      pose(mou(0.036, 0.105, 0.078, 0.014, 4), "sangle", s * 0.137, -0.078, 0.062); pose(tube([[s * 0.137, -0.027, 0.024], [s * 0.153, -0.026, 0.038], [s * 0.153, -0.026, 0.086], [s * 0.137, -0.027, 0.1]], 0.0036, { seg: 8, rad: 5 }), "lait");
    });
    pose(band([[-0.034, 0.146, 0.05], [-0.03, 0.17, 0.05], [0, 0.182, 0.05], [0.03, 0.17, 0.05], [0.034, 0.146, 0.05]], 0.02, 0.007, { side: [0, 0, 1], seg: 8 }), "sangle");
    // bretelles du suivant, passées sur les épaules de celui-ci
    const porte = s => band([0.06, 0.09, 0.115, 0.14, 0.165, 0.19, 0.21].map((t, i) => peau(s * mix(0.03, 0.045, i / 6), t, 0.012)), 0.017, 0.0055, { seg: 9 });
    // rebond : chaque niveau ajoute le sien, en retard ; la somme de deux ondes reste une onde
    const onde = [[0, 0]], saut = [0, 0.0085, 0.0065, 0.005]; for (let n = 1; n < 4; n++) onde.push([onde[n - 1][0] + saut[n] * cos(-1.05 * n), onde[n - 1][1] + saut[n] * sin(-1.05 * n)]);
    const suit = (a, b, poids) => (p, o) => { const t = poids(p), x = mix(onde[a][0], onde[b][0], t), y = mix(onde[a][1], onde[b][1], t); return sway(o, 0, hypot(x, y), 0, atan2(y, x), 9); };
    const niveau = (q, n, ox, oy) => {
      const look = { corps: { c: fade("y", oy - 0.15 * 0.5 ** n, oy + 0.12 * 0.5 ** n, ROSES[n], ROSES[n]), r: 0.72 }, rabat: { c: VIFS[n], r: 0.66 }, vif: { c: VIFS[n], r: 0.68 }, sangle: { c: BLEUS[n], r: 0.7 }, lait: { c: LAIT, r: 0.75 }, couture: { c: LAIT, r: 0.8 }, or: GOLD }, w = n ? suit(n, n, () => 1) : null;
      for (const [g, role, ou] of F) { if (n > 1 && role === "couture") continue; q.add(g, { ...look[role], flat: n > 1, w }, ...ou); }
      if (n < 3) {
        const oy2 = oy + 0.05 * 0.5 ** n; both(s => q.add(porte(s), { c: BLEUS[n + 1], r: 0.7, flat: n > 0, w: suit(n, n + 1, p => smooth(oy + 0.15 * 0.5 ** n, oy2 + 0.04 * 0.5 ** n, p.y)) }));
        q.at(0, 0.05, 0.1405, 0.03, 0, [0.05, -0.07, 0.06][n], 0.5, r => niveau(r, n + 1, ox, oy2));
      }
    };
    k.at(0, -0.12, -0.03, 0, PI, 0, 1.06, q => niveau(q, 0, 0, -0.12));
  },
};

/** Émoji montré quand la vignette manque : s1_x: "🎒" (posés par le socle d'après le plan). */
export const ICONES = {
  s1_secours: "🪂",
  s1_boitelettres: "📮",
  s1_buste: "🧵",
  s1_tricot: "🧶",
  s1_laverie: "🧦",
  s1_sacasac: "🎒",
};
