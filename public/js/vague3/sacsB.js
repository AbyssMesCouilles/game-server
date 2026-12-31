// Vague 3, lot « sacs-b » : six sacs. Marche à suivre : RECETTE.md, § 3. Modèle : sugarAtelierSacs.js.
// Repère : origine au milieu du dos, +z vers le joueur, -z vers l'extérieur. Ce fichier n'importe JAMAIS skins.js ni vague3/sacs.js.
// Contrôle du lot : LOT=sacs-b node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

import * as T from "three";
import { TAU, PI, sin, cos, abs, min, max, hypot, atan2, floor, mix, clamp, smooth, rnd, V, fade, sway, ball, rbox, box, cyl, ring, gem, lathe, panels, loft, limb, tube, band, rail, sculpt, sheet, plate, outline, starShape, heartShape, roundRect, clay } from "../sugarAtelier.js";
import { harness, bow, puff, both, gloss, cloth, lit, GOLD, BRASS, STEEL, ROSE, CREAM, WHITE, MINT, TEAL, DEEP, SKY, NAVY, LEMON, LILAC, COCOA, CARAMEL, CHERRY, INK, LEAF } from "../sugarAtelierSacs.js";

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : les bretelles, une grosse boule à la couleur de la rareté et une petite boule blanche.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
import * as PROVISOIRE_FORMES from "../sugarAtelier.js";
import * as PROVISOIRE_SACS from "../sugarAtelierSacs.js";
const provisoire = teinte => k => { PROVISOIRE_SACS.harness(k, PROVISOIRE_SACS.NAVY); k.add(PROVISOIRE_FORMES.ball(.13), teinte, 0, .02, -.17); k.add(PROVISOIRE_FORMES.ball(.06), "#ffffff", 0, .2, -.17); };
// ===== fin du gabarit ================================================================================================

// ---------- Outils du lot ----------
const or = { c: "#ffb52b", m: 0.5, r: 0.25 };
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
        const rose = new T.Color("#ff6fa5"), vif = new T.Color("#ffc3d8"), nuit = new T.Color("#d43a78");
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
      const G = [0.114, 0.05, 0.062], D = [0.1, 0.5, 0.86], [rx, , rz] = vers(...D), N = hypot(...D), col = new T.CatmullRomCurve3([[0.104, -0.075, 0.075], [0.104, -0.04, 0.062], [0.106, 0.005, 0.046], G].map(a => V(...a)));
      q.add(tube(col.getPoints(8), t => mix(0.012, 0.0165, t), { seg: 16, rad: 14 }), or);
      const fleur = (u, s) => {
        const a = abs(sin(u * 8 * PI)), lobe = a ** 0.62, w = u * TAU + 0.24 * s * s, r = 0.016 + (0.129 + 0.02 * lobe * s * s) * s ** 2.3, y = 0.205 * (1 - (1 - s) ** 1.65) + 0.009 * s * (1 - a) ** 3 - 0.006 * s * s * lobe - 0.02 * smooth(0.86, 1, s) * lobe;
        return [cos(w) * r, y, sin(w) * r];
      };
      const fremit = (p, o) => { const x = -p.x - G[0], y = p.y - G[1], z = -p.z - G[2], h = (x * D[0] + y * D[1] + z * D[2]) / N, r = hypot(x - h * D[0] / N, y - h * D[1] / N, z - h * D[2] / N), f = 0.0034 * smooth(0.07, 0.15, r); return sway(o, -D[0] / N * f, D[1] / N * f, -D[2] / N * f, atan2(x, y * 0.86 - z * 0.5) * 2, 7); };
      q.at(...G, rx, 0, rz, 1, f => {
        const coeur = new T.Color("#e5246f"), rose = new T.Color("#ff5f9c"), creme = new T.Color("#ffd6b2"), dos = new T.Color("#f0518c"), dedans = (n) => (-n.x * D[0] + n.y * D[1] - n.z * D[2]) > 0;
        f.add(sheet((u, v) => fleur(u, mix(0.02, 1, v)), 72, 12, 0.0035), { c: (p, o, n, l) => {
          const r = hypot(l.x, l.z) / 0.15, w = atan2(l.z, l.x) - 0.24 * min(1, r) ** 0.87, m = abs(sin(w * 4)); if (!dedans(n)) return o.copy(dos).lerp(creme, 0.25 * smooth(0.75, 1, r));
          o.copy(coeur).lerp(rose, smooth(0.05, 0.42, r)).lerp(creme, smooth(0.62, 1.02, r) * 0.9); return o.lerp(creme, 0.7 * m ** 16 * smooth(0.1, 0.3, r));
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
    k.at(0, -0.24, 0.006, 0, PI, 0, 1.13, q => {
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
        const fond = (y, m) => large(y) / 2 - m; f.add(plate([[-fond(0.08, 0.014), 0.08], [fond(0.08, 0.014), 0.08], [fond(0.285, 0.01), 0.285], [-fond(0.285, 0.01), 0.285]], 0.006, 0.001), { c: fade("y", -0.15, 0.05, "#ffdf9e", "#fff0d2"), r: 0.6 }, 0, 0, -0.022);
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
        f.part(0, 0.106, 0.013, (t, m) => { const s = sin(PI * t); m.makeRotationZ(-0.489 * Math.sign(s) * abs(s) ** 0.62); }, b => {
          b.add(tube([[0, -0.016, 0], [0, 0.214, 0]], 0.0036, { seg: 3, rad: 8 }), acier); b.add(ball(0.0105, 14, 10), gloss("#ff3f86"), 0, 0.217, 0);
          b.add(lathe([[0, 0.009], [0.006, 0.0085], [0.013, 0.005], [0.0145, 0], [0.0145, -0.007], [0, -0.007]].reverse(), 24), or, 0, 0, 0, PI / 2);
          b.at(0, 0.128, 0.002, 0, 0, 0, 1.22, c => {
            c.add(plate([[-0.028, -0.024], [0.028, -0.024], [0.019, 0.024], [-0.019, 0.024]], 0.016, 0.0045), { c: "#ffc53d", m: 0.55, r: 0.2 });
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
  s1_hotte: provisoire("#ffe600"),
  s1_turbine: provisoire("#ffa040"),
  s1_bonbonne: provisoire("#a26bff"),
  s1_remontoir: provisoire("#46b6ff"),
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
