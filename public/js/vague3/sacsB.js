// Vague 3, lot « sacs-b » : six sacs. Marche à suivre : RECETTE.md, § 3. Modèle : sugarAtelierSacs.js.
// Repère : origine au milieu du dos, +z vers le joueur, -z vers l'extérieur. Ce fichier n'importe JAMAIS skins.js ni vague3/sacs.js.
// Contrôle du lot : LOT=sacs-b node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

import * as T from "three";
import { TAU, PI, sin, cos, abs, min, max, hypot, atan2, floor, mix, clamp, smooth, rnd, V, fade, sway, ball, box, cyl, ring, lathe, panels, loft, limb, tube, band, rail, sculpt, sheet, plate, starShape, heartShape } from "../sugarAtelier.js";
import { harness, both, gloss, NAVY } from "../sugarAtelierSacs.js";

// ---------- Outils du lot ----------
const or = { c: "#ffa71e", m: 0.5, r: 0.25 };
// Chaque sac se dessine dans un repère retourné (demi-tour autour de y) : x vers la droite de l'image vue de dos, y vers le haut, z vers l'extérieur.
const envers = (k, y, z, fn) => k.at(0, y, -z, 0, PI, 0, 1, fn);

/** Bloc aux arêtes rondes, maille régulière (pour y peindre du bois). fn retouche ensuite chaque point. */
function bloc(w, h, d, r, nx = 6, ny = 4, nz = 6, fn = null) {
  const a = w / 2, b = h / 2, c = d / 2, f = v => mix(v, sin(v * PI / 2), 0.55);
  return sculpt(new T.BoxGeometry(2, 2, 2, nx, ny, nz), p => {
    const x = f(p.x) * a, y = f(p.y) * b, z = f(p.z) * c, i = clamp(x, r - a, a - r), j = clamp(y, r - b, b - r), l = clamp(z, r - c, c - r), q = r / (hypot(x - i, y - j, z - l) || 1);
    p.set(i + (x - i) * q, j + (y - j) * q, l + (z - l) * q); if (fn) fn(p);
  });
}
/** Bois verni : veines le long de l'axe ax, entre deux teintes. */
const bois = (clair, sombre, ax = "x", graine = 0, serre = 150) => {
  const a = new T.Color(clair), b = new T.Color(sombre), [i, j] = ax === "x" ? ["y", "z"] : ax === "y" ? ["x", "z"] : ["x", "y"];
  return (p, o, n, l) => { const u = l[ax], w = l[i] + 0.8 * l[j] + 0.006 * sin(u * 17 + graine) + 0.003 * sin(u * 41 + graine * 2); return o.copy(a).lerp(b, 0.5 + 0.32 * sin(w * serre + graine) + 0.18 * sin(w * serre * 0.37 + u * 6)); };
};
/** Angles qui tournent l'axe y d'une pièce vers la direction (x, y, z). */
const vers = (x, y, z) => { const l = hypot(x, y, z); return [atan2(z, y), 0, -Math.asin(x / l)]; };
/** Bercement : petite rotation autour de l'axe (ax, ay, az, en radians) qui passe par (bx, by, bz), dans le repère du sac. poids(p) dose l'effet. */
const berce = (bx, by, bz, ax, ay, az, phase = 0, vite = 3, poids = null) => (p, o) => {
  const x = p.x - bx, y = p.y - by, z = p.z - bz, k = poids ? poids(p) : 1;
  return sway(o, (ay * z - az * y) * k, (az * x - ax * z) * k, (ax * y - ay * x) * k, phase, vite);
};
/** Roue dentée à plat : n dents, rayon R, trou au milieu. */
function engrenage(R, n, e = 0.005, trou = 0.35) {
  const s = new T.Shape(); for (let i = 0; i < n * 4; i++) { const a = (i + 0.5) / (n * 4) * TAU, r = i % 4 < 2 ? R : R * 0.82; s[i ? "lineTo" : "moveTo"](sin(a) * r, cos(a) * r); } s.closePath();
  if (trou) { const h = new T.Path(); h.absarc(0, 0, R * trou, 0, TAU, true); s.holes.push(h); }
  return plate(s, e, 0.0008, { steps: 1, curve: 5 });
}
/** Étoile dodue à cinq branches, de rayon 1, épaisse de 2 × gras. creux : rayon entre deux branches. demi : face avant seule (étoile posée sur un fond). */
function etoile(gras = 0.34, creux = 0.52, seg = 40, tours = 3, demi = false) {
  const s = sin(PI / 5), c = cos(PI / 5), bord = a => { const f = abs(((a / TAU * 5 + 0.5) % 1 + 1) % 1 - 0.5) / 5 * TAU, g = min(PI / 5, hypot(f, 0.1) * 0.98), d = f > PI / 5 - 0.12 ? PI / 5 - hypot(PI / 5 - f, 0.07) * 0.9 : g; return creux * s / (creux * s * cos(d) + (1 - creux * c) * sin(d)); };
  const pos = [0, 0, gras, 0, 0, -gras], idx = [], q = [0.4, 0.7, 0.9, 0.98].slice(4 - tours), at = (i, j, z) => 2 + (i * 2 + z) * seg + (j + seg) % seg, fin = 2 + tours * 2 * seg;
  for (const e of q) for (const z of [1, -1]) for (let j = 0; j < seg; j++) { const a = j / seg * TAU, r = bord(a) * e; pos.push(sin(a) * r, cos(a) * r, z * gras * Math.sqrt(1 - e * e) * mix(1, 0.8 + 0.2 * bord(a), e)); }
  for (let j = 0; j < seg; j++) { const a = j / seg * TAU, r = bord(a); pos.push(sin(a) * r, cos(a) * r, 0); }
  for (let j = 0; j < seg; j++) {
    idx.push(0, at(0, j + 1, 0), at(0, j, 0), 1, at(0, j, 1), at(0, j + 1, 1));
    for (let i = 0; i < tours; i++) { const A = i < tours - 1 ? [at(i + 1, j, 0), at(i + 1, j + 1, 0), at(i + 1, j, 1), at(i + 1, j + 1, 1)] : [fin + j, fin + (j + 1) % seg, fin + j, fin + (j + 1) % seg], [a, b, d, e] = [at(i, j, 0), at(i, j + 1, 0), at(i, j, 1), at(i, j + 1, 1)]; idx.push(a, b, A[0], b, A[1], A[0], d, A[2], e, e, A[2], A[3]); }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return demi ? moitie(g) : g;
}
/** Ne garde que les triangles tournés vers +z, et leurs points. */
function moitie(g) {
  const A = g.attributes.position, N = g.attributes.normal, I = g.index.array, place = new Map(), P = [], M = [], idx = [];
  for (let i = 0; i < I.length; i += 3) { if (min(A.getZ(I[i]), A.getZ(I[i + 1]), A.getZ(I[i + 2])) < 0) continue; for (let j = 0; j < 3; j++) { const v = I[i + j]; if (!place.has(v)) { place.set(v, P.length / 3); P.push(A.getX(v), A.getY(v), A.getZ(v)); M.push(N.getX(v), N.getY(v), N.getZ(v)); } idx.push(place.get(v)); } }
  const h = new T.BufferGeometry(); h.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); h.setAttribute("normal", new T.BufferAttribute(new Float32Array(M), 3)); h.setIndex(idx); return h;
}
/** Peau de la barbe à papa : (a, f, d) → point au tour a, à l'angle f depuis le sommet, décollé de d. */
const peau = (fils, graine = 0, grain = 1) => (a, f, d = 0) => {
  const b = a + f * 0.8 + graine, s = sin(f), h = smooth(0.62, 0, f), bas = 1 - 0.2 * smooth(1.9, PI, f);
  const r = d + 1 + (0.06 * sin(b * 3) + 0.06 * sin(b * 2 - f * 3 + 1) + 0.06 * grain * sin(b * 4 + f * 6)) * s + 0.045 * sin(f * 6 + a) * s + 0.036 * sin(f * fils + a) ** 2 * s ** 0.5 + 0.022 * grain * sin(a * 11 + f * 37) * sin(f * 19 - a * 6) * s;
  return [sin(a) * s * r * bas + 0.2 * h * h, cos(f) * r * 0.94 + 0.2 * h ** 2, cos(a) * s * r * bas + 0.06 * h * h];
};
/** Barbe à papa enroulée, de rayon 1 : bosses qui vrillent, fils serrés en spirale, houppe au sommet. fils : nombre de tours visibles. grain : finesse des bosses (0 = tout doux, pour un petit modèle). */
function sucre(fils, nu, nv, clair, moyen, fonce, graine = 0, grain = 1) {
  const A = new T.Color(clair), B = new T.Color(moyen), D = new T.Color(fonce), sillon = (a, f) => sin(f * fils + a) ** 2, point = peau(fils, graine, grain);
  const L = Array.from({ length: nv + 1 }, (_, i) => Array.from({ length: nu }, (_, j) => point(j / nu * TAU, mix(0.02, PI - 0.02, i / nv)))).reverse();
  const g = loft(L), n = nu * (nv + 1), C = new Float32Array(n * 3), c = new T.Color();
  for (let i = 0; i <= nv; i++) for (let j = 0; j < nu; j++) { const f = mix(0.02, PI - 0.02, (nv - i) / nv), a = j / nu * TAU, q = sillon(a, f), b = a + f * 0.8 + graine; c.copy(D).lerp(B, clamp(0.45 + 0.55 * q)).lerp(A, clamp(0.4 * q ** 3 + 0.35 * sin(b * 3) + 0.2 * sin(a * 11 + f * 37) - 0.12 + 0.35 * smooth(1.3, 0, f))).toArray(C, (i * nu + j) * 3); }
  g.setAttribute("color", new T.BufferAttribute(C, 3)); return g;
}
/** Ballon d'aluminium : contour lisse [[x, y]…] vu depuis le centre, gonflé de ± gras, froissé près de la couture, bord plat. n : nombre de plis. */
function alu(contour, gras, n = 22, tours = 6) {
  const N = contour.length, pos = [0, 0, gras, 0, 0, -gras], idx = [], at = (i, j, z) => 2 + (i * 2 + z) * N + (j + N) % N;
  for (let i = 0; i < tours; i++) for (const z of [1, -1]) for (let j = 0; j < N; j++) {
    const e = sin((i + 1) / tours * PI / 2), [x, y] = contour[j], pli = smooth(0.62, 0.95, e), f = cos(j / N * TAU * n + (z > 0 ? 0 : 1.5)) * (0.75 + 0.25 * sin(j * 1.7)), q = e * (1 + 0.012 * f * pli);
    pos.push(x * q, y * q, z * gras * (Math.sqrt(max(0, 1 - e * e)) ** 0.9 + 0.11 * f * pli * (1 - e ** 14) + 0.03));
  }
  const fin = 2 + tours * 2 * N; for (let j = 0; j < N; j++) { const [x, y] = contour[j], l = hypot(x, y), q = 1 + 0.05 / l * (0.85 + 0.15 * cos(j / N * TAU * n)); pos.push(x * q, y * q, 0); }
  for (let j = 0; j < N; j++) {
    idx.push(0, at(0, j + 1, 0), at(0, j, 0), 1, at(0, j, 1), at(0, j + 1, 1));
    for (let i = 0; i < tours; i++) { const der = i === tours - 1, s = [at(i, j, 0), at(i, j + 1, 0), at(i, j, 1), at(i, j + 1, 1)], t = der ? [fin + j, fin + (j + 1) % N, fin + j, fin + (j + 1) % N] : [at(i + 1, j, 0), at(i + 1, j + 1, 0), at(i + 1, j, 1), at(i + 1, j + 1, 1)]; idx.push(s[0], s[1], t[0], s[1], t[1], t[0], s[2], t[2], s[3], s[3], t[2], t[3]); }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Contour régulier d'une forme, dans le sens des aiguilles d'une montre, en n points. */
const contourDe = (forme, n) => { const P = forme.getSpacedPoints(n).slice(0, n).map(p => [p.x, p.y]); let a = 0; P.forEach(([x, y], i) => { const [u, v] = P[(i + 1) % n]; a += x * v - u * y; }); return a > 0 ? P.reverse() : P; };

/** Sacs : s1_x(k) { harness(k, NAVY); k.add(forme, aspect, x, y, z, rx, ry, rz); … } Garde la forme « deux espaces, s1_x(k) { ». */
export const SACS = {
  // Gramophone : coffret d'acajou en pupitre, disque rose qui tourne, pavillon en fleur de liseron, sa tige grimpe autour du col.
  s1_gramophone(k) {
    const acajou = "#8f3b1d", brun = "#5d2110", laque = { c: bois(acajou, brun), r: 0.2 }, fonce = { c: bois("#6b2913", "#451509", "x", 2), r: 0.22 }, chrome = { c: "#dfe6ee", m: 0.75, r: 0.14 };
    harness(k, "#7a3018", or);
    envers(k, 0, 0, q => {
      const pente = 0.364, haut = z => mix(-0.092, -0.172, (z - 0.035) / 0.21);
      // coffret : socle, corps en pupitre, colonnettes, pieds
      q.add(bloc(0.292, 0.02, 0.236, 0.007, 10, 2, 5), fonce, 0, -0.262, 0.14);
      q.add(bloc(0.26, 0.1, 0.21, 0.006, 12, 5, 8, p => { const z = p.z + 0.14; if (p.y > -0.04) p.y = mix(-0.05, haut(z) + 0.206, (p.y + 0.05) / 0.1); }), laque, 0, -0.206, 0.14);
      both(s => { for (const z of [0.052, 0.228]) q.add(sculpt(ball(0.015, 12, 8), p => { p.y *= 0.75; }), or, s * 0.122, -0.281, z); });
      both(s => q.add(lathe([[0.012, 0], [0.012, 0.005], [0.0075, 0.009], [0.0092, 0.03], [0.0075, 0.062], [0.012, 0.066], [0.012, 0.072], [0, 0.072]], 14), or, s * 0.124, -0.252, 0.24));
      // façade : demi-rosace marquetée dans un cadre de laiton
      q.add(tube(rail([[-0.104, -0.244, 0.2465], [0.104, -0.244, 0.2465], [0.104, -0.186, 0.2465], [-0.104, -0.186, 0.2465]], 0.008), 0.0022, { seg: 36, rad: 4, closed: true }), or);
      for (let i = 0; i < 9; i++) { const a = (i - 4) / 9 * PI, d = PI / 18 - 0.012; q.add(plate([[sin(a - d) * 0.016, cos(a - d) * 0.016], [sin(a - d) * 0.05, cos(a - d) * 0.043], [sin(a) * 0.056, cos(a) * 0.05], [sin(a + d) * 0.05, cos(a + d) * 0.043], [sin(a + d) * 0.016, cos(a + d) * 0.016]].reverse(), 0.004, 0.001, { steps: 1 }), gloss(i % 2 ? "#ff7fae" : "#ffe9cf", 0.25), 0, -0.241, 0.2455); }
      q.add(sculpt(ball(0.013, 14, 8), p => { p.z *= 0.45; p.y = max(p.y, -0.001); }), or, 0, -0.241, 0.246);
      // manivelle, à gauche
      q.at(-0.13, -0.196, 0.15, 0, 0, 0, 1, m => {
        m.add(lathe([[0, 0], [0.02, 0], [0.02, 0.004], [0.012, 0.008], [0.008, 0.02], [0, 0.02]], 18), or, 0, 0, 0, 0, 0, PI / 2);
        m.add(limb([-0.014, 0, 0], [-0.034, 0, 0], 0.0052, 0.0052, 2, 8), or);
        m.add(tube([[-0.034, 0.004, -0.002], [-0.036, -0.018, 0.014], [-0.038, -0.034, 0.034], [-0.038, -0.036, 0.052]], 0.0058, { seg: 10, rad: 8 }), or);
        m.add(lathe([[0, 0], [0.008, 0], [0.007, 0.006], [0.0115, 0.02], [0.0125, 0.034], [0.008, 0.043], [0, 0.045]], 14), { c: "#ff7fae", r: 0.2 }, -0.038, -0.036, 0.05, 0, 0, PI / 2);
      });
      // dessus : plateau de bois, filet, platine, disque, bras
      q.at(0, -0.132, 0.14, pente, 0, 0, 1, d => {
        d.add(bloc(0.284, 0.014, 0.246, 0.006, 10, 2, 8), fonce, 0, 0.005, 0);
        d.add(tube(rail([[-0.128, 0.0125, -0.109], [0.128, 0.0125, -0.109], [0.128, 0.0125, 0.109], [-0.128, 0.0125, 0.109]], 0.012), 0.0018, { seg: 40, rad: 4, closed: true }), or);
        d.add(lathe([[0, 0.012], [0.088, 0.012], [0.096, 0.014], [0.096, 0.02], [0.09, 0.022], [0, 0.022]], 36), or, -0.026, 0, 0.006);
        const rose = new T.Color("#ff4a8d"), vif = new T.Color("#ffb0cd"), nuit = new T.Color("#c42565");
        d.part(-0.026, 0.0235, 0.006, (t, m) => m.makeRotationY(-t * 3.4), v => {
          const L = [[0, 0.003], [0.03, 0.003]]; for (let i = 0; i < 7; i++) { const r = 0.034 + i * 0.0072; L.push([r, 0.0038], [r + 0.0052, 0.0024]); } L.push([0.087, 0.0036], [0.088, 0.0022], [0.087, 0], [0, 0]);
          v.add(lathe(L.reverse(), 40), { c: (p, o, n, l) => { const r = hypot(l.x, l.z), a = atan2(l.x, l.z); o.copy(rose).lerp(nuit, 0.55 * (0.5 + 0.5 * sin((r - 0.034) / 0.0072 * TAU))); return o.lerp(vif, 0.75 * max(0, cos(a * 2)) ** 9 * smooth(0.03, 0.05, r)); }, r: 0.16 });
          v.add(cyl(0.028, 0.028, 0.0016, 32), or, 0, 0.0038, 0); v.add(plate(heartShape(0.0115), 0.0022, 0.0006, { steps: 1 }), gloss("#fff1de"), 0, 0.005, -0.013, -PI / 2);
          both(s => v.add(ball(0.003, 8, 6), gloss("#fff1de"), s * 0.018, 0.0045, 0.006)); v.add(lathe([[0.0042, 0], [0.0042, 0.006], [0, 0.01]], 10), chrome, 0, 0.004, 0);
        });
        d.add(lathe([[0.026, 0.01], [0.026, 0.016], [0.018, 0.02], [0.0165, 0.034], [0.02, 0.037], [0.02, 0.043], [0.013, 0.047], [0, 0.047]], 24), or, 0.104, 0, -0.082);
        d.add(tube([[0.104, 0.04, -0.082], [0.098, 0.052, -0.052], [0.078, 0.056, -0.012], [0.054, 0.05, 0.018], [0.038, 0.041, 0.034]], t => mix(0.0088, 0.0056, t), { seg: 20, rad: 10 }), chrome);
        d.at(0.031, 0.043, 0.04, -0.35, 0.86, 0.2, 1.25, b => { b.add(lathe([[0, -0.007], [0.017, -0.007], [0.019, -0.004], [0.019, 0.004], [0.017, 0.007], [0.013, 0.0055], [0, 0.0055]], 24), chrome, 0, 0, 0, PI / 2); b.add(cyl(0.011, 0.011, 0.002, 18), gloss("#ff7fae"), 0, 0, 0.006, PI / 2); b.add(limb([0, -0.014, 0], [0.002, -0.026, 0], 0.0022, 0.0012, 2, 6), chrome); });
      });
      // col de laiton, puis la fleur : huit pétales cannelés, rayons crème, bord doré
      const G = [0.12, 0.044, 0.084], D = [0.1, 0.5, 0.86], [rx, , rz] = vers(...D), N = hypot(...D), col = new T.CatmullRomCurve3([[0.104, -0.075, 0.075], [0.104, -0.042, 0.066], [0.108, 0.002, 0.062], G].map(a => V(...a)));
      q.add(tube(col.getPoints(8), t => mix(0.012, 0.0165, t), { seg: 16, rad: 14 }), or);
      const fleur = (u, s) => {
        const a = abs(sin(u * 8 * PI)), lobe = a ** 0.62, w = u * TAU + 0.24 * s * s, r = 0.016 + (0.129 + 0.02 * lobe * s * s) * s ** 2.3, y = 0.205 * (1 - (1 - s) ** 1.65) + 0.009 * s * (1 - a) ** 3 - 0.006 * s * s * lobe - 0.02 * smooth(0.86, 1, s) * lobe;
        return [cos(w) * r, y, sin(w) * r];
      };
      const fremit = (p, o) => { const x = -p.x - G[0], y = p.y - G[1], z = -p.z - G[2], h = (x * D[0] + y * D[1] + z * D[2]) / N, r = hypot(x - h * D[0] / N, y - h * D[1] / N, z - h * D[2] / N), f = 0.0034 * smooth(0.07, 0.15, r); return sway(o, -D[0] / N * f, D[1] / N * f, -D[2] / N * f, atan2(x, y * 0.86 - z * 0.5) * 2, 7); };
      q.at(...G, rx, 0, rz, 1, f => {
        const coeur = new T.Color("#cf1258"), rose = new T.Color("#ff3d86"), creme = new T.Color("#ffc9a0"), dos = new T.Color("#f0518c"), dedans = (n) => (-n.x * D[0] + n.y * D[1] - n.z * D[2]) > 0;
        f.add(sheet((u, v) => fleur(u, mix(0.02, 1, v)), 72, 12, 0.0035), { c: (p, o, n, l) => {
          const r = hypot(l.x, l.z) / 0.15, w = atan2(l.z, l.x) - 0.24 * min(1, r) ** 0.87, m = abs(sin(w * 4)); if (!dedans(n)) return o.copy(dos).lerp(creme, 0.25 * smooth(0.75, 1, r));
          o.copy(coeur).lerp(rose, smooth(0.05, 0.42, r)).lerp(creme, smooth(0.62, 1.06, r) * 0.9); return o.lerp(creme, 0.7 * m ** 16 * smooth(0.1, 0.3, r));
        }, r: 0.2, w: fremit });
        f.add(tube(Array.from({ length: 72 }, (_, i) => fleur(i / 72, 1)), 0.0044, { seg: 96, rad: 5, closed: true }), { ...or, w: fremit });
        for (let i = 0; i < 8; i++) f.add(tube([0.12, 0.35, 0.55, 0.75, 0.9, 1].map(s => fleur(i / 8, s)), t => mix(0.0014, 0.0026, t), { seg: 9, rad: 4, cap: false }), { ...or, w: fremit });
        f.add(lathe([[0.014, -0.004], [0.022, -0.002], [0.022, 0.006], [0.018, 0.01], [0.016, 0.01]], 20), or); f.add(ball(0.012, 14, 8), { c: "#ffd98a", e: "#ffb24a", k: 0.5, r: 0.4 }, 0, 0.03, 0);
      });
      // liseron : la tige grimpe, trois feuilles en cœur, un bouton vrillé
      const vert = { c: "#4f9a56", r: 0.5 }, tige = [];
      for (let i = 0; i <= 40; i++) { const t = i / 40, c = col.getPoint(t * 0.98), a = t * TAU * 2.6 + 0.4, r = mix(0.019, 0.024, t); tige.push([c.x + cos(a) * r, c.y, c.z + sin(a) * r]); }
      q.add(tube([[-0.02, -0.074, 0.07], [0.03, -0.076, 0.055], [0.07, -0.082, 0.085], ...tige], t => mix(0.0042, 0.003, t), { seg: 64, rad: 5 }), vert);
      const clair = new T.Color("#8fcf74"), sapin = new T.Color("#2f7a47"), feuille = (x, y, z, a, b, c, s) => q.add(sheet((u, v) => { const w = (u * 2 - 1), l = v, e = 0.92 * Math.sqrt(sin(PI * clamp(l * 0.93 + 0.07) ** 0.62)) * (1 - 0.35 * l); return [w * e * 0.55, l * 1.05 - 0.3 * abs(w) * (1 - l) ** 2 * 1.2, 0.16 * abs(w) * e - 0.35 * l * l]; }, 8, 8, 0.03), { c: (p, o, n, l) => o.copy(sapin).lerp(clair, clamp(0.75 - 5 * abs(l.x) * (0.4 + abs(sin(l.y * 14))) * 0.3 + 0.2 * l.y)), r: 0.42 }, x, y, z, a, b, c, s);
      feuille(0.07, -0.05, 0.085, 0.5, -0.4, 1.0, 0.062); feuille(-0.022, -0.072, 0.075, 0.35, 0.2, 0.75, 0.066); feuille(0.135, -0.02, 0.07, 0.6, 0.5, -1.15, 0.058);
      q.add(tube([[0.02, -0.076, 0.058], [0.0, -0.03, 0.05], [-0.03, 0.0, 0.07], [-0.038, 0.028, 0.095]], 0.003, { seg: 14, rad: 6 }), vert);
      q.at(-0.039, 0.028, 0.096, 0.35, 0, 0.18, 1, b => {
        b.add(sculpt(lathe([[0, 0], [0.012, 0.004], [0.0165, 0.018], [0.014, 0.036], [0.007, 0.054], [0, 0.064]], 30, 14), p => { const a = atan2(p.x, p.z) + p.y * 60, r = 1 + 0.16 * cos(a * 5); p.x *= r; p.z *= r; }), { c: (p, o, n, l) => o.set("#fff0da").lerp(new T.Color("#ff5f98"), smooth(-0.3, 0.4, cos((atan2(l.x, l.z) + l.y * 60) * 5))), r: 0.3 });
        for (let i = 0; i < 5; i++) b.at(0, 0, 0, 0, i / 5 * TAU, 0, 1, c => c.add(sculpt(ball(1, 8, 6), p => { p.set(p.x * 0.006, p.y * 0.013, p.z * 0.0025); }), vert, 0, 0.01, 0.0135, 0.25));
      });
    });
  },
  // Métronome : pyramide de noyer ouverte vers l'arrière, balancier à curseur d'or, quatre pastilles qui s'allument une par temps.
  s1_metronome(k) {
    const noyer = "#7d4a28", brun = "#472413", acier = { c: "#dfe6ee", m: 0.75, r: 0.16 }, encre = { c: "#2b2140", r: 0.5 }, verni = (ax, g = 0) => ({ c: bois(noyer, brun, ax, g, 170), r: 0.2 }), sombre = (ax, g = 0) => ({ c: bois("#4d2816", "#2e150b", ax, g), r: 0.22 });
    const H = 0.3, phi = Math.atan(0.0825 / H), L = H / cos(phi), large = y => mix(0.212, 0.096, clamp(y / L));
    harness(k, "#3b3f4c", { c: "#c9d2dd", m: 0.6, r: 0.28 });
    k.at(0, -0.252, 0.002, 0, PI, 0, 1.13, q => {
      // caisse : le fond est droit contre le dos, la face penche
      q.add(bloc(1, 1, 1, 0.03, 8, 8, 8, p => { const t = p.y + 0.5; p.set(p.x * mix(0.208, 0.092, t), t * H, mix(0.036, mix(0.18, 0.0975, t), p.z + 0.5)); }), verni("y"), 0, 0, 0);
      q.add(bloc(0.244, 0.022, 0.196, 0.008, 10, 2, 8), sombre("x"), 0, -0.01, 0.12); q.add(bloc(0.226, 0.01, 0.18, 0.004, 8, 1, 6), or, 0, 0.004, 0.12);
      both(s => { for (const z of [0.045, 0.195]) q.add(sculpt(ball(0.014, 12, 8), p => { p.y *= 0.8; }), or, s * 0.1, -0.03, z); });
      q.add(bloc(0.114, 0.014, 0.096, 0.006, 6, 2, 6), sombre("x", 2), 0, H + 0.004, 0.079);
      q.add(lathe([[0, 0], [0.02, 0], [0.02, 0.004], [0.009, 0.009], [0.0065, 0.014], [0.0125, 0.023], [0.0125, 0.029], [0.006, 0.037], [0, 0.039]], 20), or, 0, H + 0.01, 0.079);
      q.at(0, 0, 0.205, -phi, 0, 0, 1, f => {
        // cadre de la face, fond clair gradué
        both(s => {
          f.add(bloc(0.024, 1, 0.032, 0.005, 2, 10, 2, p => { const y = mix(0.0, L, p.y + 0.5); p.x = p.x * mix(1, 0.7, y / L) + s * (large(y) / 2 - mix(0.012, 0.0085, y / L)); p.y = y; }), verni("y", s), 0, 0, -0.016);
          f.add(tube([[s * large(0) / 2, 0.004, 0.0005], [s * large(L) / 2, L - 0.004, 0.0005]], 0.0028, { seg: 2, rad: 6 }), or);
        });
        f.add(bloc(1, 0.088, 0.034, 0.005, 10, 4, 2, p => { p.x *= large(p.y + 0.044) - 0.012; }), verni("x", 3), 0, 0.044, -0.015);
        f.add(bloc(1, 0.036, 0.032, 0.005, 6, 3, 2, p => { p.x *= large(p.y + L - 0.018) - 0.01; }), verni("x", 4), 0, L - 0.018, -0.016);
        const fond = (y, m) => large(y) / 2 - m; f.add(plate([[-fond(0.08, 0.014), 0.08], [fond(0.08, 0.014), 0.08], [fond(0.285, 0.01), 0.285], [-fond(0.285, 0.01), 0.285]], 0.006, 0.001), { c: fade("y", -0.15, 0.05, "#ffc873", "#ffe0ae"), r: 0.6 }, 0, 0, -0.022);
        f.add(tube(rail([[-fond(0.09, 0.027), 0.089, -0.006], [fond(0.09, 0.027), 0.089, -0.006], [fond(0.274, 0.018), 0.274, -0.006], [-fond(0.274, 0.018), 0.274, -0.006]], 0.006), 0.0022, { seg: 40, rad: 5, closed: true }), or);
        f.add(bloc(0.012, 0.178, 0.004, 0.0015, 1, 1, 1), or, 0, 0.183, -0.018);
        for (let i = 0; i < 15; i++) { const y = 0.106 + i * 0.0112, w = i % 3 ? 0.008 : 0.015; both(s => f.add(box(w, 0.0024, 0.002), i % 3 ? encre : gloss("#ff3f86"), s * (0.0115 + w / 2), y, -0.0183)); f.add(box(0.012, 0.0016, 0.001), encre, 0, y, -0.0155); }
        f.add(engrenage(0.03, 14, 0.005, 0), { c: "#d59a3c", m: 0.6, r: 0.3 }, 0, 0.106, -0.013); f.add(engrenage(0.014, 9, 0.005, 0), acier, 0.031, 0.128, -0.0125);
        // pastilles
        f.add(bloc(0.168, 0.05, 0.01, 0.005, 4, 2, 1), encre, 0, 0.042, 0.002);
        ["#ff2f7d", "#ff7410", "#ffc414", "#08b8b0"].forEach((c, i) => { const x = (i - 1.5) * 0.0395; f.add(bloc(0.034, 0.036, 0.014, 0.006, 4, 4, 2, p => { if (p.z > 0) p.z -= 0.0025 * (1 - min(1, hypot(p.x, p.y) / 0.015) ** 2); }), { c, e: c, k: 0.12, r: 0.35 }, x, 0.042, 0.007); });
        f.part(0, 0.042, 0.0085, (t, m) => { const b = t + 0.5, n = floor(b), u = b - n, s = 1 + 0.16 * Math.exp(-7 * u); m.makeScale(s, s, 1).setPosition((n % 4 - 1.5) * 0.0395, 0, 0.004 * Math.exp(-7 * u)); }, a => {
          a.add(tube(rail([[-0.0178, -0.0188, 0], [0.0178, -0.0188, 0], [0.0178, 0.0188, 0], [-0.0178, 0.0188, 0]], 0.006), 0.0028, { seg: 28, rad: 6, closed: true }), { c: "#fff6d8", e: "#ffe9a8", k: 1.5, r: 0.4 });
          a.add(plate(starShape(0.0085, 0.0042), 0.003, 0.001, { steps: 1 }), { c: "#fffbe8", e: "#fff0c0", k: 1.3, r: 0.4 }, 0, 0, 0.0045);
        });
        // balancier : un temps par seconde, avec un vrai arrêt à chaque bout
        f.part(0, 0.106, 0.013, (t, m) => { m.makeRotationZ(-0.489 * sin(PI / 2 * sin(PI * t))); }, b => {
          b.add(tube([[0, -0.016, 0], [0, 0.214, 0]], 0.0036, { seg: 3, rad: 8 }), acier); b.add(ball(0.0105, 14, 10), gloss("#ff3f86"), 0, 0.217, 0);
          b.add(lathe([[0, 0.009], [0.006, 0.0085], [0.013, 0.005], [0.0145, 0], [0.0145, -0.007], [0, -0.007]].reverse(), 24), or, 0, 0, 0, PI / 2);
          b.at(0, 0.128, 0.002, 0, 0, 0, 1.22, c => {
            c.add(plate([[-0.028, -0.024], [0.028, -0.024], [0.019, 0.024], [-0.019, 0.024]], 0.016, 0.0045), { c: "#ffa21c", m: 0.4, r: 0.26 });
            both(s => { c.add(plate(starShape(0.0145, 0.0068), 0.003, 0.001, { steps: 1 }), gloss("#e8206a"), 0, -0.002, s * 0.009); }); c.add(cyl(0.0045, 0.0045, 0.012, 12), acier, 0.0275, 0, 0, 0, 0, PI / 2);
          });
          b.add(sculpt(ball(0.0125, 14, 8), p => { p.z *= 0.6; }), or, 0, -0.024, 0);
        });
      });
      // clé de remontage à droite, filets sur les flancs
      both(s => { const x = (y, z) => s * (mix(0.104, 0.046, y / H) + 0.0008), c = y => mix(0.108, 0.067, y / H), w = y => mix(0.05, 0.02, y / H); q.add(tube(rail([[x(0.03), 0.03, c(0.03) - w(0.03)], [x(0.03), 0.03, c(0.03) + w(0.03)], [x(0.26), 0.26, c(0.26) + w(0.26)], [x(0.26), 0.26, c(0.26) - w(0.26)]], 0.006), 0.0018, { seg: 40, rad: 4, closed: true }), or); });
      q.at(0.0955, 0.075, 0.1, 0, 0, -0.19, 1, c => {
        c.add(lathe([[0, 0], [0.02, 0], [0.02, 0.003], [0.01, 0.008], [0.007, 0.026], [0, 0.026]], 18), or, 0, 0, 0, 0, 0, -PI / 2);
        both(s => c.add(tube(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [0.036 + 0.0155 * cos(a), s * 0.0175 + 0.0155 * sin(a), 0]; }), 0.0044, { seg: 16, rad: 6, closed: true }), or)); c.add(ball(0.0085, 10, 8), or, 0.027, 0, 0);
      });
    });
  },
  // Hotte d'étoiles : osier tressé doublé de nuit, étoiles à ras bord, échelle pliée, perche d'allumeur, une étoile au bout d'un fil.
  s1_hotte(k) {
    const nuit = "#1c2566", bois2 = { c: bois("#b4683a", "#7a3f1e", "y", 1, 190), r: 0.38 }, B = -0.242, H = 0.302, RANGS = 13, BRINS = 22;
    const miel = new T.Color("#cf8a2c"), brule = new T.Color("#743f12"), paille = new T.Color("#f7b956"), carre = v => Math.sign(v) * abs(v) ** 0.84;
    const bord = (a, v, d = 0) => { const X = mix(0.098, 0.168, v ** 0.8) + d, Z = mix(0.07, 0.112, v ** 0.8) + d; return [sin(a) * X, B + v * H, 0.04 + Z - d + carre(cos(a)) * Z]; };
    harness(k, "#1c2566", or);
    envers(k, 0, 0, q => {
      // osier : brins qui passent dessus, dessous, montants, cercles de laiton
      // (côté dos du joueur, que personne ne voit de près : quatre fois moins de points)
      const tresse = [], L = []; for (let j = 0; j < BRINS * 4; j++) if (cos(j / (BRINS * 2) * PI) > -0.62 || j % 4 === 0) tresse.push(j);
      for (let i = 0; i <= RANGS * 3; i++) { const v = i / (RANGS * 3), rang = floor(i / 3), f = i % 3; L.push(tresse.map(j => bord(j / (BRINS * 4) * TAU, v, i % 3 === 0 ? -0.0045 : 0.0052 * cos(j / 4 * PI + rang * PI)))); }
      q.add(loft(L, false), { c: (p, o, n, l) => { const v = (l.y - B) / H, r = v * RANGS, a = atan2(l.x, l.z - 0.04 - mix(0.07, 0.112, v ** 0.8)), d = cos(a * BRINS / 2 + floor(r + 1e-3) * PI); o.copy(brule).lerp(miel, smooth(-1.1, 0.4, d) * (abs(r - Math.round(r)) < 0.05 ? 0.1 : 1)); return o.lerp(paille, 0.5 * smooth(0.6, 1, d)); }, r: 0.62 });
      for (let j = 0; j < BRINS; j++) q.add(tube([0.01, 0.35, 0.7, 1].map(v => bord(j / BRINS * TAU, v, 0)), 0.0044, { seg: 4, rad: 4, cap: false }), { c: "#a9661d", r: 0.6 });
      q.add(sculpt(ball(1, 16, 5), p => { p.set(p.x * 0.095, B + 0.004 + min(0, p.y) * 0.006, 0.11 + p.z * 0.066); }), { c: "#8f5520", r: 0.7 });
      for (const [v, e] of [[0.02, 0.006], [0.5, 0.0045]]) q.add(tube(Array.from({ length: 32 }, (_, i) => bord(i / 32 * TAU, v, 0.0055)), 0.0062, { seg: 40, rad: 5, closed: true, side: [0, 1, 0], sec: a => 1 / Math.sqrt(cos(a) ** 2 + (sin(a) / (e / 0.0125)) ** 2) }), or);
      // doublure de nuit rabattue sur le bord, liseré d'or, petites étoiles brodées
      const feston = a => 0.05 + 0.018 * abs(cos(a * 5)) ** 0.7, pli = (a, t, d = 0) => { const u = t * feston(a), p = bord(a, 1 - max(0, u - 0.01) / H, 0.0085 + d + 0.003 * sin(PI * min(1, t)) + 0.0025 * cos(a * 20) * t); p[1] += 0.012 * Math.sqrt(max(0, 1 - (u / 0.014 - 0.6) ** 2)); return p; };
      q.add(loft(Array.from({ length: 7 }, (_, i) => Array.from({ length: 70 }, (_, j) => i ? pli(j / 70 * TAU, (i - 1) / 5) : bord(j / 70 * TAU, 0.86, -0.012))).reverse(), false), { c: (p, o, n, l) => o.set("#151c52").lerp(new T.Color("#2a38a0"), smooth(-0.02, 0.07, l.y) * 0.8), r: 0.7 });
      q.add(tube(Array.from({ length: 80 }, (_, i) => pli(i / 80 * TAU, 1, 0.0005)), 0.0028, { seg: 70, rad: 4, closed: true }), or);
      for (const a of [-1.26, -0.63, 0, 0.63, 1.26]) { const p = pli(a, 0.62, 0.002); q.add(plate(starShape(0.0085, 0.0038), 0.0024, 0.0006, { steps: 1 }), { c: "#ffe08a", r: 0.4 }, p[0], p[1], p[2], -0.18, a, 0); }
      // sous les grosses : un lit d'étoiles posées comme des tuiles, sur un fond d'ambre sombre (plus aucun trou)
      const DOME = [0.143, 0.064, 0.088], lit = p => [p[0] * DOME[0], 0.024 + p[1] * DOME[1], 0.15 + p[2] * DOME[2]];
      q.add(sculpt(ball(1, 18, 5), p => { const b = p.y < 0.1 ? 1.11 : 1; p.set(...lit([p.x * b, max(-0.15, p.y), p.z * b])); }), { c: "#a35406", e: "#ff7a00", k: 0.06, r: 0.8 });
      // étoiles : or lumineux au cœur clair, deux éteintes
      const clair = new T.Color("#ffbf26"), ambre = new T.Color("#ee7000"), grosse = etoile(0.36, 0.55, 40, 2), petite = etoile(0.38, 0.55, 20, 2);
      const vive = { c: (p, o, n, l) => o.copy(clair).lerp(ambre, smooth(0.1, 0.95, hypot(l.x, l.y))), e: "#ff8a08", k: 0.23, r: 0.28 }, morte = { c: (p, o, n, l) => o.set("#5a68a8").lerp(new T.Color("#2b335f"), smooth(0.1, 0.9, hypot(l.x, l.y))), r: 0.32 };
      const pose = (x, y, z, R, rx, ry, rz, look = vive) => q.add(R > 0.036 ? grosse : petite, look, x, y, z, rx, ry, rz, R);
      for (const e of [
        [-0.102, 0.098, 0.226, 0.054, -0.35, -0.45, 0.3], [0.108, 0.104, 0.22, 0.057, -0.3, 0.5, -0.25], [-0.043, 0.085, 0.254, 0.04, -0.2, -0.1, 0.7], [0.044, 0.092, 0.258, 0.036, -0.3, 0.2, 0.1],
        [-0.143, 0.094, 0.15, 0.05, -0.2, -1.1, 0.5], [0.148, 0.094, 0.14, 0.05, -0.25, 1.1, 0.2], [-0.112, 0.112, 0.08, 0.054, -0.5, -0.9, 0.1], [0.108, 0.118, 0.08, 0.055, -0.4, 0.7, 0.6],
        [-0.06, 0.142, 0.17, 0.054, -0.5, -0.35, -0.2], [0.076, 0.152, 0.155, 0.05, -0.4, 0.35, 0.4], [0.026, 0.13, 0.078, 0.055, -0.7, 0.1, 0.3], [-0.05, 0.166, 0.1, 0.045, -0.5, -0.3, 0.2],
        [0.05, 0.186, 0.108, 0.038, -0.4, 0.2, -0.3], [-0.019, 0.113, 0.232, 0.034, -0.5, 0, 0.2], [0.163, 0.14, 0.1, 0.03, 0, 0.6, 0.5], [-0.055, 0.118, 0.215, 0.034, -0.7, -0.2, 0.5], [0.062, 0.122, 0.2, 0.034, -0.8, 0.2, 0.2],
      ]) pose(...e);
      pose(0.016, 0.131, 0.196, 0.05, -0.4, 0.15, 0.15, morte); pose(-0.155, 0.142, 0.115, 0.036, -0.2, -0.7, -0.3, morte);
      const tuile = etoile(0.3, 0.6, 20, 1, true), ombre = { c: (p, o, n, l) => o.set("#ffa818").lerp(new T.Color("#ad4200"), smooth(0.3, 1, hypot(l.x, l.y))), e: "#ff8a08", k: 0.1, r: 0.4 };
      for (let i = 0; i < 32; i++) {
        const h = 1 - (i + 0.5) / 32 * 0.88, r = Math.sqrt(1 - h * h), a = i * 2.39996, p = lit([sin(a) * r, h, cos(a) * r]), m = V(sin(a) * r / DOME[0], h / DOME[1], cos(a) * r / DOME[2]).normalize();
        q.add(tuile, ombre, p[0] + m.x * 0.002, p[1] + m.y * 0.002, p[2] + m.z * 0.002, atan2(-m.y, m.z), Math.asin(m.x), i * 1.7, 0.042 + 0.006 * rnd(i) - 0.008 * smooth(0.35, 0, h));
      }
      pose(0.052, -0.1, 0.223, 0.03, 0.16, 0.35, 0.35); pose(-0.063, -0.175, 0.198, 0.021, 0.2, -0.4, 0.1);
      // une étoile cherche à s'échapper ; un éclat saute d'étoile en étoile
      q.part(-0.012, 0.222, 0.14, (t, m) => { const s = 1 + 0.05 * sin(t * 2.6); m.makeRotationZ(0.16 * sin(t * 1.3)).scale(P.set(s, s, s)).setPosition(0, 0.006 * sin(t * 2.6), 0); }, s => s.add(etoile(0.36, 0.55, 50, 3), vive, 0, 0, 0, -0.15, 0, 0.1, 0.064));
      const P = V(1, 1, 1), lieux = [[-0.1, 0.11, 0.26], [0.13, 0.13, 0.245], [0.02, 0.24, 0.18], [-0.06, 0.16, 0.215], [0.06, -0.1, 0.24], [0.165, 0.12, 0.18]];
      q.part(0, 0, 0, (t, m) => { const b = t * 1.25, n = floor(b), l = lieux[(n * 5) % 6], s = max(0.001, sin(PI * (b - n)) ** 2); m.makeScale(s, s, s).setPosition(l[0], l[1], l[2]); }, s => { const g = plate(starShape(0.034, 0.0055, 4), 0.004, 0.0012, { steps: 1 }); s.add(g, { c: "#fffbe6", e: "#ffeeb0", k: 1.6, r: 0.4 }); s.add(g, { c: "#fffbe6", e: "#ffeeb0", k: 1.6, r: 0.4 }, 0, 0, 0, 0, 0, PI / 4, 0.5); });
      // l'étoile au bout de son fil
      const fil = berce(-0.07, -0.23, -0.175, 0, 0, 0.3, 0, 4); q.add(tube([[0.07, -0.23, 0.175], [0.07, -0.258, 0.178]], 0.0014, { seg: 3, rad: 4 }), { c: "#fff0c0", r: 0.6, w: fil }); q.add(ring(0.0045, 0.0014, 12, 5), { ...or, w: fil }, 0.07, -0.26, 0.178); q.add(grosse, { ...vive, w: fil }, 0.07, -0.286, 0.178, 0, 0, 0, 0.028);
      // échelle pliée, appuyée contre l'osier et le bord, sanglée à gauche : la sangle ceinture la hotte et finit sur un passant de laiton
      q.at(-0.176, -0.075, 0.135, 0, -0.35, 0.271, 1, e => {
        for (const z of [0, 0.02]) { both(s => e.add(bloc(0.011, 0.31, 0.013, 0.004, 1, 8, 1), bois2, s * 0.03, z ? -0.012 : 0, z)); for (let i = 0; i < 6; i++) e.add(cyl(0.0046, 0.0046, 0.056, 8), { c: "#d08a50", r: 0.4 }, 0, -0.125 + i * 0.05 - (z ? 0.012 : 0), z, 0, 0, PI / 2); }
        both(s => { e.add(cyl(0.0075, 0.0075, 0.038, 12), or, s * 0.03, 0.138, 0.01, PI / 2); }); e.add(bloc(0.104, 0.02, 0.05, 0.006, 4, 1, 2), { c: nuit, r: 0.8 }, 0.009, 0.022, 0.01); e.add(bloc(0.02, 0.026, 0.006, 0.002, 1, 1, 1), or, 0, 0.022, 0.036);
      });
      const cuir = (a, d = 0.0075) => bord(a, 0.625, d); q.add(band([-2.35, -2, -1.65, -1.3, -1, -0.72].map(a => cuir(a)), 0.02, 0.0055, { seg: 14, side: [0, 1, 0] }), { c: nuit, r: 0.8 });
      for (const a of [-0.72, -2.35]) { const p = cuir(a, 0.009); q.add(bloc(0.02, 0.028, 0.009, 0.003, 1, 1, 1), or, ...p, -0.2, a, 0); q.add(ball(0.0045, 8, 5), { c: nuit, r: 0.5 }, p[0] + sin(a) * 0.004, p[1], p[2] + cos(a) * 0.004); }
      // perche d'allumeur : laiton, poignée de bois, crochet, flamme en étoile
      const bas = V(0.136, -0.262, 0.12), cap = V(0.226, 0.205, 0.105), le = t => bas.clone().lerp(cap, t).toArray(), [ax, , az] = vers(0.09, 0.467, -0.015);
      q.add(tube([le(0), le(1)], 0.0062, { seg: 4, rad: 10 }), or); q.at(...le(0.14), ax, 0, az, 1, e => { e.add(lathe([[0.0065, -0.06], [0.0105, -0.052], [0.0095, 0], [0.0115, 0.052], [0.0065, 0.06]], 12), bois2); });
      for (const [t, creux] of [[0.33, 0], [0.62, 0.012]]) { const p = le(t), x0 = bord(PI / 2, (p[1] - B) / H, creux)[0], w = p[0] + 0.011 - x0 + 0.007; q.add(bloc(w, 0.016, 0.018, 0.005, 3, 1, 1), { c: nuit, r: 0.8 }, p[0] + 0.011 - w / 2, p[1], p[2]); q.add(cyl(0.0088, 0.0088, 0.02, 12), or, ...p, ax, 0, az); q.add(cyl(0.0155, 0.0155, 0.006, 14), or, x0 + 0.003, p[1], p[2], 0, 0, PI / 2 + 0.2); }
      q.add(tube([le(0.86), [0.243, 0.15, 0.106], [0.259, 0.166, 0.105], [0.255, 0.184, 0.105], [0.243, 0.18, 0.105]], t => mix(0.0046, 0.003, t), { seg: 12, rad: 7 }), or);
      q.at(...cap.toArray(), 0, 0, 0, 1, e => {
        e.add(lathe([[0, -0.012], [0.009, -0.01], [0.012, 0], [0.02, 0.008], [0.021, 0.013], [0.012, 0.012], [0, 0.01]], 18), or); const vif = berce(-0.226, 0.215, -0.105, 0, 0, 0.07, 1, 13);
        e.add(etoile(0.34, 0.5, 40, 3), { c: (p, o, n, l) => o.set("#ffd24a").lerp(new T.Color("#ff4a00"), smooth(0.3, 1, hypot(l.x, l.y))), e: "#ff6a00", k: 0.6, r: 0.4, w: vif }, 0, 0.045, 0, 0, 0, 0, 0.044);
      });
    });
  },
  // Turbine à sucre filé : socle rayé, ampoules qui se poursuivent, cuve de métal, gros nuage rose qui tourne sur son cornet.
  s1_turbine(k) {
    const Z = 0.188, metal = { c: "#e6ebf2", m: 0.45, r: 0.3 }, creme = "#fff0d8", rouge = "#f0357a", bordeaux = "#8c1f3f";
    const papier = (tours, a = "#fff4e4", b = "#ff6fa6") => { const A = new T.Color(a), B = new T.Color(b); return { c: (p, o, n, l) => o.copy(A).lerp(B, smooth(-0.15, 0.15, sin(atan2(l.x, l.z) * 1 + l.y * tours))), r: 0.7 }; };
    harness(k, bordeaux, or);
    envers(k, 0, 0, q => {
      // socle rayé, jonc d'or, pieds, médaillon
      panels(q, [[0.112, -0.316], [0.112, -0.306], [0.103, -0.29], [0.098, -0.24], [0.1, -0.195], [0.106, -0.178]], 18, ["#ff3d7f", creme], { seg: 2, fine: 9, r: 0.3 }, 0, 0, Z);
      q.add(lathe([[0, -0.322], [0.118, -0.322], [0.121, -0.316], [0.118, -0.308], [0.11, -0.306]], 36), or, 0, 0, Z); q.add(ring(0.106, 0.005, 40, 6), or, 0, -0.18, Z, PI / 2);
      for (let i = 0; i < 4; i++) { const a = (i + 0.5) * PI / 2; q.add(sculpt(ball(0.015, 10, 7), p => { p.y *= 0.75; }), or, sin(a) * 0.095, -0.327, Z + cos(a) * 0.095); }
      q.at(0, -0.257, Z + 0.097, -0.085, 0, 0, 0.88, m => {
        m.add(lathe([[0.038, -0.009], [0.0415, 0], [0.0425, 0.004], [0.04, 0.009], [0.036, 0.009]], 32), or, 0, 0, 0, PI / 2); m.add(cyl(0.0365, 0.0365, 0.009, 28), gloss(creme), 0, 0, 0.0035, PI / 2);
        for (const [x, y, r] of [[-0.0125, 0.004, 0.0098], [0.0125, 0.004, 0.0098], [-0.006, 0.0135, 0.0105], [0.0075, 0.0145, 0.0095], [0, 0.003, 0.011]]) m.add(sculpt(ball(r, 14, 8), p => { p.z *= 0.45; }), gloss("#ff5f9c", 0.4), x, y, 0.0085); m.add(plate([[-0.0095, 0], [0, -0.026], [0.0095, 0]], 0.004, 0.0012), gloss("#ffb52b", 0.4), 0, -0.001, 0.009);
      });
      // portage : dosseret cousu sous le coussin, sangle qui ceinture le socle, deux équerres de laiton
      q.add(bloc(0.15, 0.17, 0.016, 0.007, 4, 6, 1), { c: bordeaux, r: 0.85 }, 0, -0.235, 0.032);
      q.add(tube(rail([[-0.068, -0.313, 0.0395], [0.068, -0.313, 0.0395], [0.068, -0.16, 0.0395], [-0.068, -0.16, 0.0395]], 0.01), 0.0026, { seg: 32, rad: 4, closed: true }), or);
      const tour = [[-0.07, -0.205, 0.036], ...Array.from({ length: 13 }, (_, i) => { const a = mix(-2.15, 2.15, i / 12); return [sin(a) * 0.1015, -0.205, Z + cos(a) * 0.1015]; }), [0.07, -0.205, 0.036]];
      q.add(tube(tour, 0.0085, { seg: 34, rad: 6, side: [0, 1, 0], sec: a => 1 / hypot(cos(a), sin(a) / 0.36) }), { c: bordeaux, r: 0.8 });
      both(s => {
        q.add(tube([[s * 0.056, -0.232, 0.042], [s * 0.056, -0.262, 0.05], [s * 0.056, -0.286, 0.074], [s * 0.056, -0.293, 0.118]], 0.0085, { seg: 10, rad: 8, side: [1, 0, 0], sec: a => 1 / hypot(cos(a), sin(a) / 0.6) }), or);
        q.add(limb([s * 0.056, -0.291, 0.04], [s * 0.056, -0.262, 0.068], 0.005, 0.005, 2, 7), or); q.add(bloc(0.02, 0.024, 0.008, 0.003, 1, 1, 1), or, s * 0.083, -0.205, 0.092, 0, s * 2.5, 0);
      });
      // cuve brossée, bandeau rouge, ampoules éteintes ; quatre ampoules allumées sautent d'un cran deux fois par seconde
      q.add(lathe([[0, -0.108], [0.128, -0.108], [0.139, -0.096], [0.141, -0.072], [0.147, -0.066], [0.152, -0.071], [0.15, -0.079], [0.147, -0.084], [0.147, -0.142], [0.142, -0.156], [0.12, -0.172], [0.1, -0.18]].reverse(), 40), { ...metal, c: (p, o, n, l) => o.set("#e2e8f0").multiplyScalar(0.92 + 0.1 * sin(l.y * 900) + 0.06 * sin(atan2(l.x, l.z) * 8)) }, 0, 0, Z);
      q.add(lathe([[0.146, -0.136], [0.1515, -0.133], [0.1515, -0.096], [0.146, -0.093]], 48), gloss(rouge, 0.25), 0, 0, Z); for (const y of [-0.135, -0.094]) q.add(ring(0.1508, 0.003, 44, 4), or, 0, y, Z, PI / 2);
      const lampe = i => [sin((i + 0.5) / 8 * TAU) * 0.1515, cos((i + 0.5) / 8 * TAU) * 0.1515];
      for (let i = 0; i < 8; i++) { const [x, z] = lampe(i); q.add(ball(0.0125, 10, 7), { c: "#e8a52e", r: 0.2 }, x, -0.1145, Z + z); q.add(ring(0.013, 0.0028, 14, 4), or, x, -0.1145, Z + z, 0, (i + 0.5) / 8 * TAU); }
      q.part(0, -0.1145, Z, (t, m) => m.makeRotationY(floor(t * 2) % 8 * TAU / 8), a => { for (let i = 0; i < 8; i += 2) { const [x, z] = lampe(i); a.add(ball(0.0145, 12, 8), { c: "#fff0b8", e: "#ffc24d", k: 1.1, r: 0.35 }, x, 0, z); } });
      // tête qui chauffe et couronne de sucre dans la cuve
      q.add(lathe([[0, -0.07], [0.03, -0.07], [0.034, -0.076], [0.034, -0.1], [0.04, -0.108]].reverse(), 20), or, 0, 0, Z); q.add(sculpt(ring(0.098, 0.024, 32, 7), (p, i) => { const a = atan2(p.y, p.x); p.multiplyScalar(1 + 0.05 * sin(a * 9 + p.z * 90)); p.z *= 0.9; }), { c: (p, o, n, l) => o.set("#ff8fc0").lerp(new T.Color("#ffd6e8"), 0.5 + 0.5 * sin(atan2(l.y, l.x) * 14 + l.z * 120)), r: 0.9 }, 0, -0.086, Z, PI / 2);
      // gros nuage sur son cornet
      q.part(0, -0.095, Z, (t, m) => m.makeRotationY(t * 0.75), n => {
        n.add(lathe([[0, 0], [0.006, 0.002], [0.035, 0.11], [0.037, 0.113], [0.033, 0.113], [0, 0.09]], 24, 0), papier(130));
        n.add(sucre(16, 44, 61, "#ffaed3", "#ff559f", "#d92d7e"), { r: 0.92 }, 0, 0.177, 0, 0, 0, 0, 0.112);
        // mèches : elles suivent un sillon du nuage, puis s'en décollent par deux ; racine et pointe finissent en rien
        const point = peau(16), meche = (a0, f0, tours, d, e) => both(s => n.add(tube(Array.from({ length: 13 }, (_, i) => { const u = i / 12, a = a0 + u * tours * TAU * (s > 0 ? 1 : 0.8); return point(a, f0 - u * tours * TAU / 16 - s * 0.07 * u ** 2, -0.025 + d * (s > 0 ? 1 : 0.62) * u ** 2.2).map((v, k) => v * 0.112 + (k === 1 ? 0.177 : 0)); }), t => e * sin(PI * clamp(t, 0.01, 0.99)) ** 0.8 * (1 - 0.55 * t), { seg: 14, rad: 4, cap: false }), { c: "#ff86c0", r: 0.92 }));
        meche(0.2, 1.9, 0.3, 0.26, 0.0034); meche(2.4, 1.45, 0.34, 0.24, 0.0036); meche(4.5, 1.1, 0.36, 0.3, 0.0034); meche(3.6, 2.05, 0.28, 0.26, 0.003); meche(5.7, 1.6, 0.3, 0.22, 0.0032);
      });
      // cinq fils montent de la couronne au nuage, tous dans le même sens : leurs deux bouts sont cachés
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.5, y0 = -0.09, L = []; for (let j = 0; j <= 8; j++) { const u = j / 8, r = mix(0.1, 0.036, u ** 1.5) + 0.012 * sin(PI * u), b = a + u * 0.75; L.push([sin(b) * r, y0 + u * 0.108, Z + cos(b) * r]); } q.add(tube(L, t => 0.0028 * sin(PI * clamp(t, 0.03, 0.97)) ** 0.6, { seg: 14, rad: 5, side: [0, 1, 0], sec: s => 1 / hypot(cos(s) / 0.7, sin(s)) }), { c: i % 2 ? "#ff7cb8" : "#ff94c8", r: 0.9, w: (p, o) => { const u = clamp((p.y - y0) / 0.108), v = sin(PI * u) * 0.009; sway(o, v * cos(a), 0, v * sin(a), i * 1.7, 5); } }); }
      // petit cornet bleu dans son anneau, à droite
      q.at(0.158, -0.125, Z + 0.035, 0.14, 0, -0.3, 1, c => {
        c.add(tube([[-0.018, -0.004, 0], [0.004, -0.012, 0], [0.016, 0, 0]], 0.0045, { seg: 6, rad: 7 }), or); c.at(0.034, 0, 0, 0, 0, 0, 1, d => {
          d.add(ring(0.0205, 0.0036, 22, 6), or, 0, 0, 0, PI / 2); d.add(lathe([[0, -0.072], [0.004, -0.07], [0.0268, 0.03], [0.0285, 0.033], [0, 0.028]], 20), papier(150, "#fff4e4", "#3fb8dc"));
          d.add(sucre(7, 32, 38, "#b8ecff", "#45bdec", "#1783c2", 2, 0.12), { r: 0.92 }, 0, 0.08, 0, 0, 0.6, 0, 0.061);
        });
      });
      // réserve de cornets, à gauche
      q.at(-0.158, -0.13, Z + 0.02, 0.05, 0, 0.12, 1, c => { c.add(ring(0.0245, 0.0036, 22, 6), or, 0, 0.012, 0, PI / 2); c.add(tube([[0.004, 0.012, 0.024], [0.016, 0.01, 0.01], [0.03, 0.004, 0]].map(([x, y, z]) => [x + 0.004, y, z * 0]), 0.0045, { seg: 4, rad: 7 }), or); for (let i = 0; i < 4; i++) c.add(lathe([[0, -0.075], [0.003, -0.074], [0.0285, 0.028], [0.03, 0.031], [0.026, 0.029], [0, -0.05]], 18), papier(140, "#fff4e4", ["#ff6fa6", "#3fb8dc", "#ffb52b", "#ff6fa6"][i]), 0, i * 0.0145, 0, 0, i, 0); });
    });
  },
  // Hélium de poche : bonbonne rose, robinet de laiton, manomètre dans le rouge, trois ballons d'aluminium qui tirent sur leurs rubans.
  s1_bonbonne(k) {
    const rose = "#ff4c92", fonce = "#c92f6c", X = 0.032, Z = 0.112, alum = (a, b, y0, y1) => ({ c: fade("y", y0, y1, b, a), m: 0.55, r: 0.15 });
    harness(k, "#d9437f", or, { w: 0.18, h: 0.25, y: -0.078 });
    envers(k, 0, 0, q => {
      // bonbonne : pied, corps, calotte ronde, bandes, médaillon
      q.add(lathe([[0, -0.332], [0.069, -0.332], [0.073, -0.327], [0.073, -0.308], [0.069, -0.303], [0, -0.303]], 32), { c: "#7a1f49", r: 0.35 }, X, 0, Z);
      q.add(lathe([[0, -0.313], [0.05, -0.313], [0.068, -0.3], [0.0715, -0.282], [0.0715, -0.24], [0.0715, -0.2], [0.0715, -0.158], [0.066, -0.126], [0.05, -0.104], [0.03, -0.093], [0, -0.09]], 32, 24), { c: fade("y", -0.33, -0.1, "#d62a6b", rose, "#ff74ac"), r: 0.18 }, X, 0, Z);
      for (const [y, h] of [[-0.166, 0.007], [-0.262, 0.007]]) q.add(lathe([[0.0715, -h], [0.0745, -h + 0.002], [0.0745, h - 0.002], [0.0715, h]], 40), gloss("#fff0da"), X, y, Z);
      for (const y of [-0.156, -0.176, -0.252, -0.272]) q.add(ring(0.0725, 0.0024, 32, 5), or, X, y, Z, PI / 2);
      q.at(X, -0.214, Z + 0.0708, 0, 0, 0, 0.8, m => { // étiquette : un ballon et sa ficelle
        const pose = g => sculpt(g, p => { p.z -= p.x * p.x / 0.172; }); m.add(pose(lathe([[0, 0.002], [0.014, 0.002], [0.028, 0.002], [0.042, 0.002]].reverse(), 28).rotateX(PI / 2)), gloss("#fff0da"));
        m.add(tube(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, x = 0.042 * sin(a); return [x, 0.042 * cos(a), 0.001 - x * x / 0.172]; }), 0.0024, { seg: 40, rad: 5, closed: true }), or);
        m.add(sculpt(ball(0.02, 18, 10), p => { p.z = p.z * 0.35; p.y *= 1.12; if (p.y < 0) p.x *= 1 + p.y * 9; }), gloss(fonce), 0, 0.009, 0.001); m.add(plate([[-0.005, -0.0045], [0.005, -0.0045], [0, 0.004]], 0.004, 0.0008), gloss(fonce), 0, -0.0165, 0.003); m.add(tube([[0, -0.019, 0.003], [0.004, -0.025, 0.003], [-0.003, -0.031, 0.003], [0.001, -0.037, 0.003]], 0.0012, { seg: 10, rad: 5 }), gloss(fonce));
      });
      // robinet : col, corps, volant à cinq lobes
      q.add(lathe([[0.034, -0.1], [0.034, -0.09], [0.024, -0.084], [0.018, -0.08], [0.018, -0.068], [0.022, -0.064], [0.022, -0.044], [0.016, -0.039], [0.009, -0.037], [0.009, -0.026], [0, -0.026]], 24), or, X, 0, Z);
      q.add(plate(new T.Shape(Array.from({ length: 50 }, (_, i) => { const a = i / 50 * TAU, r = 0.0285 + 0.0042 * cos(a * 5); return new T.Vector2(sin(a) * r, cos(a) * r); })), 0.013, 0.004), gloss("#e3263a", 0.22), X, -0.024, Z, PI / 2); q.add(sculpt(ball(0.0105, 14, 8), p => { p.y *= 0.55; }), or, X, -0.0165, Z);
      // détendeur : un tuyau de laiton descend vers le distributeur à trois becs, bas et à gauche, pour que les rubans aient de quoi monter
      const S = [-0.104, -0.112, Z + 0.012];
      q.add(tube([[X, -0.054, Z], [-0.03, -0.054, Z], [-0.074, -0.057, Z + 0.002], [-0.099, -0.078, Z + 0.009], S], 0.0085, { seg: 18, rad: 10 }), or); q.add(cyl(0.0155, 0.0155, 0.014, 6), or, 0.004, -0.054, Z, 0, 0, PI / 2); q.add(cyl(0.0145, 0.0145, 0.012, 6), or, -0.052, -0.0545, Z + 0.001, 0, 0, PI / 2);
      q.add(sculpt(ball(0.021, 18, 12), p => { p.y *= 0.85; }), or, ...S); q.add(limb([S[0], S[1], S[2]], [S[0], S[1] - 0.026, S[2]], 0.009, 0.005, 2, 10), or); q.add(limb(S, [-0.02, -0.118, Z], 0.006, 0.006, 2, 8), or);
      const becs = [[-0.5, 0.75], [-0.05, 1], [0.35, 0.8]].map(([x, y]) => { const n = hypot(x, y); q.add(lathe([[0.0075, 0.012], [0.0065, 0.024], [0.008, 0.026], [0.006, 0.03], [0, 0.03]], 10), or, ...S, ...vers(x, y, 0.12)); return [S[0] + x / n * 0.028, S[1] + y / n * 0.028, S[2] + 0.003]; });
      // manomètre : cadran clair, zones de couleur, aiguille affolée
      q.add(limb([-0.022, -0.054, Z], [-0.024, -0.048, Z + 0.05], 0.0085, 0.0085, 3, 10), or);
      q.at(-0.024, -0.046, Z + 0.057, -0.22, 0, 0, 1.1, m => {
        m.add(lathe([[0, -0.012], [0.03, -0.012], [0.0365, -0.006], [0.0385, 0.004], [0.0365, 0.009], [0.0325, 0.0095], [0.0315, 0.004]], 36), or, 0, 0, 0, PI / 2); m.add(cyl(0.032, 0.032, 0.006, 32), gloss("#fff6e4", 0.35), 0, 0, 0.0015, PI / 2);
        const arc = (a, b, c) => m.add(tube(Array.from({ length: 7 }, (_, i) => { const t = mix(a, b, i / 6); return [sin(t) * 0.0235, cos(t) * 0.0235, 0.005]; }), 0.0042, { seg: 10, rad: 6, side: [0, 0, 1], sec: u => 1 / hypot(sin(u), cos(u) / 0.25), cap: false }), { c, r: 0.4 });
        arc(-2.3, -0.75, "#2fc49a"); arc(-0.7, 0.85, "#ffc414"); arc(0.9, 2.3, "#ef2440"); for (let i = 0; i < 9; i++) { const a = mix(-2.2, 2.2, i / 8); m.add(box(0.0018, 0.005, 0.0014), { c: "#2b2140", r: 0.5 }, sin(a) * 0.0165, cos(a) * 0.0165, 0.005, 0, 0, -a); }
        m.part(0, 0, 0.0075, (t, w) => w.makeRotationZ(-(1.72 + 0.1 * sin(t * 31) * (0.6 + 0.4 * sin(t * 2.3)) + 0.16 * sin(t * 1.9))), n => { n.add(plate([[-0.0032, -0.009], [0.0032, -0.009], [0.0008, 0.025], [-0.0008, 0.025]], 0.0028, 0.0007), { c: "#c3122e", r: 0.35 }); n.add(ball(0.0052, 12, 8), or); });
      });
      // portage : dosseret cousu sous le coussin ; la sangle haute y entre par ses deux bouts, le collier du bas en fait le tour, deux pattes de laiton le tiennent
      const prune = "#8c1f4d", plat = a => 1 / hypot(cos(a), sin(a) / 0.35);
      q.add(bloc(0.124, 0.214, 0.02, 0.008, 4, 4, 1), { c: prune, r: 0.85 }, X, -0.217, 0.034);
      q.add(tube(rail([[X - 0.056, -0.318, 0.0435], [X + 0.056, -0.318, 0.0435], [X + 0.056, -0.116, 0.0435], [X - 0.056, -0.116, 0.0435]], 0.01), 0.0024, { seg: 28, rad: 4, closed: true }), or);
      q.add(sculpt(tube([[X - 0.05, -0.132, 0.03], ...Array.from({ length: 13 }, (_, i) => { const a = mix(-1.92, 1.92, i / 12); return [X + sin(a) * 0.0695, -0.132, Z + cos(a) * 0.0695]; }), [X + 0.05, -0.132, 0.03]], 0.0075, { seg: 32, rad: 6, side: [0, 1, 0], sec: plat }), p => { const e = 1 - (p.y + 0.132) * 4; p.x = X + (p.x - X) * e; p.z = Z + (p.z - Z) * e; }), { c: prune, r: 0.6 });
      q.add(tube(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return [X + sin(a) * 0.0725, -0.29, Z + cos(a) * 0.0725]; }), 0.0075, { seg: 32, rad: 6, closed: true, side: [0, 1, 0], sec: plat }), { c: prune, r: 0.6 });
      both(s => { q.add(tube([[X + s * 0.05, -0.29, 0.041], ...[2.05, 1.85, 1.65].map(a => [X + s * sin(a) * 0.0735, -0.29, Z + cos(a) * 0.0735])], 0.0098, { seg: 6, rad: 6, side: [0, 1, 0], sec: a => 1 / hypot(cos(a), sin(a) / 0.38) }), or); q.add(ball(0.0042, 8, 5), { c: prune, r: 0.5 }, X + s * 0.0755, -0.29, Z - 0.017); q.add(bloc(0.007, 0.022, 0.014, 0.003, 1, 1, 1), or, X + s * 0.056, -0.132, 0.052); });
      q.add(bloc(0.022, 0.024, 0.006, 0.002, 1, 1, 1), or, X, -0.29, Z + 0.075);
      // ballons : un bouquet serré au-dessus de l'épaule gauche, sur trois plans ; chacun tire sur son bec, ruban compris
      const etoileC = Array.from({ length: 100 }, (_, i) => { const a = i / 100 * TAU, f = abs(((i / 20 + 0.5) % 1) - 0.5) / 5 * TAU, r = 0.6 * sin(PI / 5) / (0.6 * sin(PI / 5) * cos(f) + (1 - 0.6 * cos(PI / 5)) * sin(f)) - 0.09 * Math.exp(-((f / 0.13) ** 2)); return [sin(a) * r, cos(a) * r]; });
      const cloche = (bec, p, x, y, z, R, rx, ry, rz, phase, vite, teinte, forme) => {
        const w = berce(-S[0], S[1], -S[2], 0.03, 0, 0.062, phase, vite), bas = V(...p), a = V(...becs[bec]), dir = a.clone().sub(V(...S)).normalize(), L = [a.clone().addScaledVector(dir, -0.004), a.clone().addScaledVector(dir, 0.025), a.clone().lerp(bas, 0.55).add(V(-0.008, 0.004, 0.004)), bas];
        q.add(band(L, 0.0075, 0.0018, { seg: 18, side: [1, 0.4, 0.3] }), { c: teinte[2], r: 0.35, w });
        for (const s of [1, -1]) { const H = []; for (let i = 0; i <= 26; i++) { const u = i / 26, b = u * TAU * 3.4 + s, r = 0.011 * (0.55 + 0.45 * u); H.push([bas.x + s * (0.012 + 0.012 * u) + cos(b) * r, bas.y - 0.004 - u * 0.075, bas.z + 0.006 + sin(b) * r]); } q.add(tube(H, 0.0027, { seg: 36, rad: 5, cap: false, side: [0, 1, 0], sec: a => 1 / hypot(cos(a), sin(a) / 0.4) }), { c: teinte[2], r: 0.3, w }); }
        q.add(lathe([[0, 0.014], [0.0035, 0.009], [0.0045, 0.002], [0.0095, -0.007], [0, -0.004]].reverse(), 12), { ...alum(teinte[0], teinte[1], -1, 1), w }, bas.x, bas.y, bas.z, 0, 0, rz * 0.6);
        q.add(forme, { ...alum(teinte[0], teinte[1], y - R, y + R * 0.7), w }, x, y, z, rx, ry, rz, R);
      };
      cloche(1, [-0.196, 0.137, 0.118], -0.208, 0.188, 0.113, 0.081, -0.08, 0.1, 0.14, 0.4, 3, ["#ffc832", "#f08a00", "#ffb52b"], alu(etoileC, 0.36, 25, 6));
      cloche(2, [-0.12, 0.066, 0.238], -0.13, 0.137, 0.238, 0.071, -0.05, -0.08, 0.12, 0.9, 3, ["#ff3f7c", "#c00f4a", "#ff5d8f"], alu(contourDe(heartShape(1), 96), 0.5, 24, 6));
      const lune = sculpt(tube(Array.from({ length: 13 }, (_, i) => { const a = mix(-2.35, 2.35, i / 12); return [-cos(a) * 0.62 + 0.12, sin(a) * 0.72, 0]; }), t => 0.03 + 0.4 * sin(PI * t) ** 0.85, { seg: 44, rad: 26, side: [0, 0, 1], sec: a => 0.72 + 0.28 * abs(sin(a)) ** 1.5 }), p => { const a = atan2(p.y, p.x - 0.12), f = cos(a * 22), e = Math.exp(-((p.z / 0.13) ** 2)); p.x *= 1 + 0.022 * f * e; p.y *= 1 + 0.022 * f * e; });
      cloche(0, [-0.27, 0.09, 0.182], -0.284, 0.162, 0.182, 0.07, -0.05, 0.08, 0.2, 1.4, 3, ["#eef2fb", "#93a0c8", "#c9d6f5"], lune);
    });
  },
  // Clé de remontoir : platine de laiton vissée au dos, cadran émaillé, roue à rochet, clé à deux cœurs qui avance de trois crans puis souffle.
  s1_remontoir(k) {
    const laiton = { c: "#a8641f", m: 0.55, r: 0.34 }, creux = { c: "#0b4653", r: 0.3 }, dore = { c: "#ffb222", m: 0.6, r: 0.2 }, acier = { c: "#e3e9f0", m: 0.6, r: 0.2 }, email = gloss("#0f5f70", 0.22), craie = gloss("#fff0d8", 0.4), rouge = gloss("#e8245f", 0.22), encre = { c: "#2b2140", r: 0.5 };
    const cran = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3 * cos(x * 5.5), tour = t => { const u = t / 3.2, n = floor(u), v = (u - n) * 3.2; return (n * 3 + cran(v / 0.36) + cran((v - 0.5) / 0.36) + cran((v - 1) / 0.36)) * PI / 6; };
    harness(k, "#8a5520", or, { w: 0.16, h: 0.2, y: -0.06 });
    k.at(0, -0.068, -0.01, 0, PI, 0, 0.9, q => {
      const plat = (pts, look, seg = 48) => q.add(lathe(pts, seg), look, 0, 0, 0, PI / 2);
      // platine : bord moleté, gorge, jonc
      q.add(sculpt(lathe([[0, 0.02], [0.112, 0.02], [0.117, 0.024], [0.117, 0.034], [0.112, 0.039], [0.104, 0.039]], 144), (p, i) => { const r = hypot(p.x, p.z); if (r > 0.114) { const s = 1 - 0.022 * (floor(atan2(p.x, p.z) / TAU * 72 + 0.25 + 72) % 2); p.x *= s; p.z *= s; } }), laiton, 0, 0, 0, PI / 2);
      plat([[0.106, 0.037], [0.1055, 0.043], [0.1, 0.045], [0.0965, 0.042], [0.0965, 0.036]], or); plat([[0.098, 0.0365], [0.05, 0.0365]], creux);
      // cadran émaillé, graduations, zone rouge et flèche
      const anneau = (r0, r1, z, a, b, look, n) => q.add(sheet((u, v) => { const t = mix(a, b, u), r = mix(r0, r1, v); return [sin(t) * r, cos(t) * r, z + 0.0016 * sin(PI * v)]; }, n, 4, 0.002), look);
      anneau(0.066, 0.094, 0.0385, 0, TAU, email, 60); anneau(0.069, 0.0915, 0.0398, 0.62, 1.52, rouge, 14);
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, g = i % 2 === 0, r = g ? 0.0835 : 0.0865; if (a > 0.55 && a < 1.58) continue; q.add(box(g ? 0.0032 : 0.0018, g ? 0.013 : 0.007, 0.0016), craie, sin(a) * r, cos(a) * r, 0.0402, 0, 0, -a); }
      anneau(0.0715, 0.0755, 0.0396, -2.5, 0.2, rouge, 26); q.add(plate([[0, 0.009], [-0.0085, -0.006], [0.0085, -0.006]].reverse(), 0.0034, 0.001, { steps: 1 }), rouge, sin(0.29) * 0.0735, cos(0.29) * 0.0735, 0.0404, 0, 0, -0.29 - PI / 2);
      // quatre vis fendues sur leurs pattes
      for (let i = 0; i < 4; i++) q.at(0, 0, 0, 0, 0, (i + 0.5) * PI / 2, 1, v => {
        v.add(bloc(0.04, 0.05, 0.012, 0.0055, 3, 3, 1), laiton, 0, 0.123, 0.03); v.add(lathe([[0, 0], [0.0145, 0], [0.0145, 0.004], [0.011, 0.0085], [0, 0.0105]].reverse().reverse(), 20), acier, 0, 0.129, 0.0355, PI / 2); v.add(box(0.021, 0.0038, 0.003), encre, 0, 0.129, 0.0452, 0, 0, 0.5 + i * 1.3);
      });
      // hublot : un pignon tourne derrière
      q.at(0, -0.08, 0.038, 0, 0, 0, 1, h => {
        h.add(cyl(0.028, 0.028, 0.003, 28), { c: "#3a1d3f", r: 0.6 }, 0, 0, 0.0015, PI / 2); h.add(lathe([[0.0265, 0], [0.0265, 0.009], [0.029, 0.0125], [0.0325, 0.0105], [0.034, 0]].reverse(), 32), or, 0, 0, 0, PI / 2);
        h.part(0, 0, 0.0065, (t, m) => m.makeRotationZ(tour(t) * 2), g => { g.add(engrenage(0.0225, 11, 0.006, 0.3), acier, 0, 0, 0); g.add(cyl(0.0075, 0.0075, 0.009, 14), rouge, 0, 0, 0, PI / 2); });
      });
      // cage du ressort, cliquet
      plat([[0.052, 0.036], [0.052, 0.044], [0.048, 0.048], [0, 0.048]], laiton); plat([[0.0525, 0.042], [0.055, 0.044], [0.0525, 0.046]], or);
      q.add(tube([[0.05, 0.034, 0.056], [0.041, 0.041, 0.056], [0.027, 0.039, 0.056], [0.0155, 0.0372, 0.056]], t => mix(0.0068, 0.0034, t), { seg: 10, rad: 8 }), acier); q.add(lathe([[0.0105, 0.046], [0.0105, 0.062], [0.007, 0.065], [0, 0.065]], 16), or, 0.05, 0.034, 0, PI / 2);
      // la clé : roue à rochet, tige à bagues, deux cœurs incrustés d'émail ; elle s'arrête toujours en diagonale, pour rester une clé et non un « 8 »
      q.part(0, 0, 0.056, (t, m) => m.makeRotationZ(PI / 4 - tour(t)), c => {
        c.add(plate(Array.from({ length: 24 }, (_, i) => { const a = (i >> 1) / 12 * TAU + (i % 2 ? 0.05 : 0), r = i % 2 ? 0.0385 : 0.0305; return [sin(a) * r, cos(a) * r]; }), 0.009, 0.0015, { steps: 1 }), acier);
        c.add(lathe([[0.022, 0], [0.022, 0.009], [0.0155, 0.014], [0.0135, 0.02], [0.0135, 0.034], [0.019, 0.037], [0.019, 0.045], [0.0135, 0.048], [0.0135, 0.054], [0.024, 0.057], [0.0305, 0.066], [0.0305, 0.094], [0.025, 0.103], [0.014, 0.107], [0, 0.108]], 28), dore, 0, 0, 0, PI / 2);
        for (const z of [0.041, 0.08]) c.add(lathe([[0.0188, -0.0022], [0.0208 + (z > 0.05 ? 0.0108 : 0), 0], [0.0188, 0.0022]], 28), rouge, 0, 0, z, PI / 2);
        c.add(plate(heartShape(0.0135), 0.005, 0.0015), rouge, 0, 0.0005, 0.1075);
        const boucle = contourDe(heartShape(0.0755), 88).map(([x, y]) => [x, y + 0.0755 * 0.95, 0]);
        // le creux du cœur est arrondi : le tube y tourne sans se croiser
        for (let k = 0; k < 10; k++) { const A = boucle.map(p => p.slice()); A.forEach(([x, y], i) => { if (y < 0.06) return; const a = A[(i + 87) % 88], b = A[(i + 1) % 88], w = 0.5 * smooth(0.032, 0.012, abs(x)); boucle[i][0] = mix(x, (a[0] + b[0]) / 2, w); boucle[i][1] = mix(y, (a[1] + b[1]) / 2, w); }); }
        both(s => c.at(0, 0, 0.08, 0, s * 0.17, -s * PI / 2, 1.42, a => {
          const sec = u => 1 / (abs(cos(u)) ** 3.2 + abs(sin(u) / 1.36) ** 3.2) ** (1 / 3.2), P = boucle.map(([x, y]) => [x, y + 0.0165, 0]);
          a.add(tube(P, 0.0135, { seg: 96, rad: 12, closed: true, side: [0, 0, 1], sec }), dore);
          for (const z of [0.0127, -0.0127]) a.add(tube(P, 0.0084, { seg: 80, rad: 6, closed: true, side: [0, 0, 1], sec: u => 1 / hypot(cos(u) / 0.42, sin(u)) }).translate(0, 0, z), rouge);
        }));
      });
    });
  },
};

/** Émoji montré quand la vignette manque : s1_x: "🎒" (posés par le socle d'après le plan). */
export const ICONES = {
  s1_gramophone: "📯",
  s1_metronome: "⏱️",
  s1_hotte: "🌟",
  s1_turbine: "🍭",
  s1_bonbonne: "🎈",
  s1_remontoir: "🗝️",
};
