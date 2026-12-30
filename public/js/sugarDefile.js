// « Défilé des nuages » : deuxième collection de mode de la Saison 1. Huit tenues cousues avec l'Atelier (body.js).
// Mêmes repères et mêmes outils que sugarAtelierTenues.js : fiche de couleurs, coupe, coiffure, fiche du casier.
import * as T from "three";
import { TAU, MATS, ss, mix, bell, starGeo, shade, blendColor } from "./body.js";
import { shell, line } from "./oldBodies.js";
import { d, both, legs, arms, body, ball, ring, lat, H, hl, star, belt, sheet, pt, fiche, O } from "./sugarAtelierTenues.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, GOLD = "#f5b93f", BLACK = "#17131c", WHITE = "#fffaf4", S = { mat: "satin" }, M = { mat: "metal" };
Object.assign(MATS, { satin: { roughness: .36, metalness: .08 }, vinyle: { roughness: .14, metalness: .06 } });

// ---------- Étoffes ----------
/** Couleur d'un dégradé à plusieurs étapes. */
const fade = (L, t) => { const x = Math.max(0, Math.min(.9999, t)) * (L.length - 1), i = Math.floor(x); return blendColor(L[i], L[i + 1], x - i); };
/** Poids d'une étoffe longue : buste, bassin, cuisses, puis mollets. */
const trail = (A, calf = .8) => { const hy = A.at("LeftUpLeg").y, ky = A.at("LeftLeg").y; return p => {
  if (p[1] > 1.03) return A.torso.weight(p, p[1]);
  const h = ss(-.055, .1, hy - p[1]) * .97, w = .06 + .08 * ss(hy, ky, p[1]), l = ss(-w, w, p[0]), q = ss(ky + .1, ky - .14, p[1]) * calf;
  const L = [["Hips", 1 - h], ["LeftUpLeg", h * l * (1 - q)], ["RightUpLeg", h * (1 - l) * (1 - q)], ["LeftLeg", h * l * q], ["RightLeg", h * (1 - l) * q]].filter(x => x[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4), s = L.reduce((a, x) => a + x[1], 0);
  return L.map(([b, x]) => [b, x / s]); }; };
// Une grille : lignes et colonnes [position, clé]. Une position répétée donne un bord net entre deux couleurs.
const even = n => Array.from({ length: n + 1 }, (_, i) => [i / n, 0]);
const cells = (n, s = 1) => Array.from({ length: n * (s + 1) }, (_, k) => { const i = Math.floor(k / (s + 1)); return [(i + (k % (s + 1)) / s) / n, i]; });
/** Teintes par bandes [[v, couleur], …], même v deux fois = bord net ; nv : nombre de rangées visé. */
const bands = (B, nv) => { const R = [B[0]]; for (let k = 1; k < B.length; k++) { const [a, ca] = B[k - 1], [b, cb] = B[k], n = b > a ? Math.max(1, Math.round((b - a) * nv)) : 1; for (let q = 1; q < n; q++) R.push([mix(a, b, q / n), blendColor(ca, cb, q / n)]); R.push(B[k]); } return R; };
/** Étoffe à deux faces f(u, v), motif tint(clé de colonne, clé de rangée, u, v). L'éclairage reste lisse d'un carreau à l'autre. */
const grid = (f, U, V, tint, th) => {
  const nu = U.length - 1, nv = V.length - 1, W = nu + 1, iu = x => U[Math.round(x * nu)], iv = y => V[Math.round(y * nv)];
  const g = sheet((u, v) => f(iu(u)[0], iv(v)[0]), nu, nv, { th, tint: (u, v) => { const a = iu(u), b = iv(v); return tint(a[1], b[1], a[0], b[0]); } }), n = g.attributes.normal, p = g.attributes.position, N = W * (nv + 1), G = new Map(), q = new T.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = U[i][0].toFixed(5) + "|" + V[j][0].toFixed(5), e = j * W + i, m = G.get(k); if (m) m.push(e); else G.set(k, [e]); }
  for (const L of G.values()) if (L.length > 1) { q.set(0, 0, 0); for (const e of L) q.add(new T.Vector3(n.getX(e), n.getY(e), n.getZ(e))); if (q.lengthSq() < 1e-9) continue; q.normalize(); for (const e of L) { n.setXYZ(e, q.x, q.y, q.z); n.setXYZ(e + N, -q.x, -q.y, -q.z); p.setXYZ(e + N, p.getX(e) - q.x * th, p.getY(e) - q.y * th, p.getZ(e) - q.z * th); } }
  return g;
};
/** Étoffe coupée autour du buste : manteau, jupe, traîne. a0 → a1 : angles (0 devant, 180° derrière), len(a) longueur, flare(v, a) évasement,
 *  U et V : grille (nombres = teinte unie par bandes), skew : colonnes en spirale, wave(v, a) : bords ondulés. */
const cloth = (A, { top = 1.09, a0 = 0, a1 = TAU, len, flare = v => .1 * v, out = .016, folds = 9, depth = .012, U = 72, V = 16, th = .006, tint = null, hue = null, skew = 0, wave = null, calf, narrow = 0, mat = "satin" }) => {
  const B = A.torso, m = (a0 + a1) / 2, w = trail(A, calf), Us = typeof U === "number" ? even(U) : U, Vs = Array.isArray(V) ? V : hue ? bands(hue, V) : even(V);
  const at = (v, a) => { const y = Math.max(.022, top - len(a) * v), p = B.at(Math.max(.955, y), a, out), l = Math.hypot(p[0], p[2]) || 1, r = flare(v, a) + depth * ss(.04, .6, v) * sin(a * folds); return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; };
  const ang = (u, v) => m + (mix(a0, a1, u) - m) * (1 - narrow * (1 - ss(0, .5, v))) + skew * v, bend = (v, a) => wave ? v + wave(v, a) * Math.min(1, v / .2) * Math.min(1, (1 - v) / .06) : v;
  const col = tint || ((i, c) => c); A.solid(O, grid((u, v) => { const a = ang(u, v); return at(bend(v, a), a); }, Us, Vs, (i, j, u, v) => { const a = ang(u, v), c = col(i, j, v, a); return depth ? new T.Color(c).multiplyScalar(.9 + .1 * sin(a * folds)) : c; }, th), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: w, mat });
  return { at,
    /** Pièce posée sur l'étoffe. */
    sew(v, a, geo, c, k = .006, o = {}) { const p = at(v, a), q = at(v + .03, a), s = sin(a), z = cos(a), e = Math.atan2((q[0] - p[0]) * s + (q[2] - p[2]) * z, p[1] - q[1]); A.solid(O, geo.rotateZ(o.rot || 0).rotateX(-e).rotateY(a), c, p[0] + s * k, p[1], p[2] + z * k, 0, 0, 0, { weight: w, mat: o.mat || mat }); },
    /** Volant cousu sur l'étoffe : v0(a) départ, h hauteur, w saillie, n vagues, amp ampleur. */
    frill(v0, h, wd, n, amp, B2, o = {}) { const f0 = o.a0 ?? a0, f1 = o.a1 ?? a1; A.solid(O, grid((u, t) => { const a = mix(f0, f1, u), p = at(Math.min(1, v0(a) + h * t / len(a)), a), e = .004 + wd * ss(0, 1, t) + amp * t * sin(a * n), l = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 + e / l), Math.max(.016, p[1] + amp * .35 * t * cos(a * n)), p[2] * (1 + e / l)]; }, even(o.nu || Math.round(n * 5 * (f1 - f0) / TAU)), bands(B2, o.nv || 4), (i, c, u) => new T.Color(c).multiplyScalar(.88 + .12 * sin(mix(f0, f1, u) * n)), .004), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: w, mat }); } };
};
/** Volant posé sur le buste ou un bras, le long d'un chemin [[u, angle], …]. wd : saillie, rise : montée, n : vagues, B : bandes de couleur. */
const ruffle = (A, Q, path, wd, rise, n, amp, B, { nu = Math.round(n * 5), nv = 4, out = .006, mat = "satin" } = {}) => {
  const C = new T.CatmullRomCurve3(path.map(([u, a]) => new T.Vector3(A.v(Q, u), a, 0)), false, "catmullrom", .5), up = Q.name === "torso" ? 1 : -1, R = Q.name === "torso" ? .13 : .05, g0 = new T.Vector3(), W = typeof wd === "function" ? wd : () => wd, q = new T.Vector3();
  const f = (u, t) => { C.getPoint(u, q); C.getTangent(u, g0); const s = sin(u * n * TAU), k = W(u, q.y), x = g0.y * R, y = g0.x * up, l = Math.hypot(x, y) || 1, e = rise * t * k; return Q.at(q.x + up * (e * x / l + amp * .5 * t * cos(u * n * TAU)), q.y - e * y / l / R, out + k * ss(0, 1.1, t) + amp * t * s); };
  const g = grid(f, even(nu), bands(B, nv), (i, c, u) => new T.Color(c).multiplyScalar(.88 + .12 * sin(u * n * TAU)), .004), v0 = path.reduce((s, x) => s + A.v(Q, x[0]), 0) / path.length;
  A.solid(O, g, "#ffffff", 0, 0, 0, 0, 0, 0, { mat, weight: p => Q.weight(p, Q.name === "torso" ? Math.max(.95, Math.min(1.47, p[1])) : v0) });
};
/** Manche ou buste couvert d'un motif : grille posée sur la surface. */
const cover = (A, Q, u0, u1, a0, a1, out, U, V, tint, { th = .005, mat = "satin" } = {}) => { const v0 = A.v(Q, u0), v1 = A.v(Q, u1), k = typeof out === "function" ? out : () => out, J = A.at((Q.side || "Left") + (Q.name === "leg" ? "UpLeg" : "Arm"));
  A.solid(O, grid((u, v) => Q.at(mix(v0, v1, v), mix(a0, a1, u), k(v)), U, V, tint, th), "#ffffff", 0, 0, 0, 0, 0, 0, { mat, weight: p => Q.weight(p, Q.name === "torso" ? p[1] : Math.min(v1, Math.max(v0, Math.hypot(p[0] - J.x, p[1] - J.y, p[2] - J.z)))) }); };
/** Éventail de tissu plissé, rayonnant depuis un point c. t0 → t1 : angles dans le plan (0 = vers le haut, positif = gauche du personnage). */
const pleats = (A, c, r0, r1, t0, t1, n, depth, tint, { tilt = 0, yaw = 0, bone = "Spine2", nv = 6, mat = "satin" } = {}) => A.solid(O, sheet((u, v) => { const t = mix(t0, t1, u), z = Math.abs(((u * n) % 1) * 2 - 1) * 2 - 1, r = mix(r0, typeof r1 === "function" ? r1(u) : r1, v); const x = sin(t) * r, w = cos(t) * r * sin(tilt) + z * depth * (.3 + v); return [c[0] + x * cos(yaw) - w * sin(yaw), c[1] + cos(t) * r * cos(tilt), c[2] + x * sin(yaw) + w * cos(yaw)]; }, n * 4, nv, { th: .004, tint: (u, v) => new T.Color(tint(v, u)).multiplyScalar(.84 + .16 * Math.abs(((u * n) % 1) * 2 - 1)) }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: [[bone, 1]], mat });
const drop = (A, x, y, z, r, c, long = .03, mat = "satin") => { H(A, ball(.0075, 8), GOLD, x, y, z, M); H(A, new T.CylinderGeometry(.0018, .0018, long, 6), GOLD, x, y - long / 2, z, M); H(A, ball(r, 12), c, x, y - long - r * .8, z, { mat }); };
const skull = (A, m, c, o) => shell(A, m, c, { taper: .2, nu: 64, nv: 22, side: .1, ...o });
const cord = (A, Q, path, w, c, out = .018, o = {}) => A.strap(Q, path, w, c, { th: .005, out, mat: "metal", ...o });

// ---------- Fiches : couleurs et tête ----------
const M8 = {
  s1_comtesse: fiche({ skin: "#f6d8ca", coat: BLACK, pants: BLACK, glove: WHITE, shoe: BLACK, trim: "#ff4f8b", face: { eyes: "#7a4fd0", brow: "#c9b8c4", hair: "#fff6fa", mouth: "#d3124f", angry: .2 } }),
  s1_vesper: fiche({ skin: "#c58a66", coat: "#4a2466", pants: "#21162f", glove: "#ffffff", shoe: "#17101f", trim: "#dfe3f4", face: { eyes: "#7f6bd8", brow: "#8f93ab", hair: "#e6e8f4", mouth: "#7c3b38", ears: true, angry: .24 } }),
  s1_paloma: fiche({ skin: "#7c4830", coat: "#ff7a2e", pants: "#7c4830", shoe: GOLD, trim: "#16b8a6", face: { eyes: "#2a9d8a", brow: "#1d120f", hair: "#1f1412", mouth: "#b5382a" } }),
  s1_isidore: fiche({ skin: "#eab991", coat: "#f7ead2", pants: "#4a2b20", glove: "#4a2b20", shoe: "#2f55f0", trim: "#2f55f0", face: { eyes: "#5a3a22", brow: "#3a2018", hair: "#4b2a1c", mouth: "#8f463c", ears: true } }),
  s1_cassis: fiche({ skin: "#ffd9c8", coat: "#43235f", pants: "#1f1a2a", shoe: "#1f1a2a", trim: "#c9f23a", face: { eyes: "#6fae1f", brow: "#3b1c55", hair: "#4a2168", mouth: "#a3305e", angry: .34 } }),
  s1_albatre: fiche({ skin: "#4b2d23", coat: "#fff6e6", pants: "#f3e4c9", shoe: GOLD, trim: GOLD, face: { eyes: "#d99a2b", brow: "#1a0f0c", hair: "#1a0f0c", mouth: "#5e2c25", ears: true, angry: .16 } }),
  s1_dolores: fiche({ skin: "#cf8f68", coat: "#d0143f", pants: "#d0143f", shoe: BLACK, trim: BLACK, face: { eyes: "#3d6b3a", brow: "#1b1116", hair: "#1b1116", mouth: "#d00f33", angry: .28 } }),
  s1_jules: fiche({ skin: "#f2c39f", coat: "#c9762c", pants: "#1d2546", shoe: "#5a2f1a", trim: "#86cdf6", face: { eyes: "#3f7fc0", brow: "#7a4418", hair: "#b56a28", mouth: "#9a4a40", ears: true, angry: .14 } }),
};
export const DEFILE_MODELS = Object.fromEntries(Object.entries(M8).map(([id, m]) => [id, { ...m, face: { ...m.face, calotte: false }, sugar: id }]));

// ---------- Coupes ----------
export const DEFILE = {
  // Réglisse tourbillon : fourreau sirène en spirale noire et blanche, grand volant en écharpe, coiffure en tour.
  s1_comtesse: { morph: "femme", nails: false, glove: true, spec: { bust: .026 }, make(A, c, m) {
    const { skin, trim, shoe } = c, hair = m.face.hair, oy = m.head.oy;
    legs(A, [[-.1, .004, BLACK], [2.02, .004]], { fold: 0 }); arms(A, [[-.2, 0, skin], [.42, 0], [.42, .007, WHITE], [.5, .005], [2, .005]], { ...S, fold: .003 });
    A.wrap(A.torso, [[.868, .004, BLACK], [1.06, .008], [1.25, .009], [1.392, .012], [1.392, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    // fourreau : seize rayures qui tournent et s'ouvrent en corolle au sol
    const Q = cloth(A, { top: 1.12, len: () => 1.075, flare: (v, a) => -.012 * bell(v - .5, .16) + .255 * ss(.46, 1.02, v) ** 1.35 * (1 - .12 * cos(a)) + .035 * ss(.45, .9, v) * Math.max(0, cos(a)), out: .012, folds: 8, depth: .02, calf: .85, U: cells(16, 5), V: 32, skew: 2.2, tint: (i, j, v) => v < .02 ? BLACK : i % 2 ? WHITE : BLACK });
    Q.frill(() => .9, .1, .035, 22, .014, [[0, trim], [.8, trim], [.8, WHITE], [1, WHITE]], { nv: 3, nu: 110 });
    // grand volant blanc : de l'épaule droite à la hanche gauche, puis dans le dos
    ruffle(A, A.torso, [[1.4, d(-165)], [1.462, d(-125)], [1.468, d(-82)], [1.4, d(-46)], [1.3, d(-14)], [1.2, d(22)], [1.12, d(66)], [1.085, d(120)], [1.075, d(185)]], (u, a) => .062 + .062 * bell(u - .24, .14) + .05 * bell(u - .72, .16), 1.05, 12, .012, [[0, "#c2245f"], [.45, trim], [.88, "#ffb3cf"], [.88, WHITE], [1, WHITE]], { nu: 100, nv: 7, out: .012 });
    A.place(A.torso, 1.13, d(76), .07, lat([[.0, .012], [.03, .01], [.034, 0], [.03, -.01]], 24).rotateX(PI / 2), trim, S); for (let k = 0; k < 7; k++) A.place(A.torso, 1.13, d(76), .082, ball(.0052, 7).translate(sin(k * 1.35) * .0038 * k, cos(k * 1.35) * .0038 * k, 0), WHITE, S);
    // ras de cou noir à pampille, bracelets sur le gant
    A.band(A.torso, 1.502, BLACK, { w: .022, h: .004, out: .001, ...S }); A.place(A.torso, 1.482, 0, .012, ball(.0125, 14), trim, { ...S, scale: [1, 1.35, .7] }); A.pearls(A.arm.Left, 1.78, 13, .0075, BLACK, { out: .006, ...S }); A.band(A.arm.Right, 1.72, trim, { w: .02, h: .006, out: .005, ...S });
    // tour de cheveux blanc nacré, ruban de réglisse en spirale
    skull(A, m, hair, { lim1: line([[0, .27], [.2, .31], [.36, .44], [.45, .58], [.55, .6], [.72, .64], [1, .72]]), lift: a => .07 + .02 * bell(a, .8), ripple: .008, waves: 20, twist: 2, ...S });
    const R = t => (.128 - .062 * t) * (1 + .06 * sin(t * 21)) * (1 - ss(.86, 1.02, t) * .75), lean = t => [-.05 * t * t, -.03 - .05 * t], h0 = oy + .075, tall = .3;
    H(A, sheet((u, v) => { const a = u * TAU, r = R(v), [x, z] = lean(v); return [x + sin(a) * r, v * tall, z + cos(a) * r]; }, 34, 26, { th: .004, tint: (u, v) => fade(["#efdce8", hair, hair, "#ffe3ef"], v) }), "#ffffff", 0, h0, 0, S); H(A, ball(.028, 12), hair, -.05, h0 + tall - .004, -.08, S);
    hl(A, Array.from({ length: 26 }, (_, j) => { const t = .04 + .9 * j / 25, a = .4 + j * .56, r = R(t) + .004, [x, z] = lean(t); return [x + sin(a) * r, h0 + t * tall, z + cos(a) * r]; }), [.008, .0125, .0125, .011, .003], BLACK, { n: 7, m: 84, flat: .5, k0: 1, ...S });
    H(A, ball(.019, 14), trim, -.056, h0 + tall + .028, -.082, S); both((s, i) => { hl(A, [[.128 * i, oy + .06, .075], [.146 * i, oy - .0, .07], [.139 * i, oy - .055, .084], [.128 * i, oy - .075, .094], [.13 * i, oy - .055, .1]], [.013, .012, .009, .006, .002], hair, { flat: .6, m: 22, ...S }); drop(A, .15 * i, oy - .05, .012, .013, i > 0 ? BLACK : WHITE, .04); });
    H(A, ball(.0032, 6), "#3a1c24", .05, oy - .042, .139); A.shoes({ c: shoe, sole: trim, trim: WHITE, size: .9, high: .036, ...S });
  } },

  // Chef d'orchestre du crépuscule : queue-de-pie aux couleurs du couchant, jabot, brandebourgs d'argent.
  s1_vesper: { morph: "homme", glove: true, spec: { shoulder: 19.6, waist: .93 }, make(A, c, m) {
    const { coat, pants, trim, shoe } = c, hair = m.face.hair, oy = m.head.oy, PEACH = "#ffb48c", DUSK = [[0, coat], [.35, "#5b2a78"], [.62, "#b0487f"], [.84, "#ff8d74"], [.965, PEACH], [.965, trim], [1, trim]];
    legs(A, [[-.1, .012, pants], [.6, .013], [1.5, .012], [2.02, .016]], { fold: .003 }); both((s, i) => { A.strap(A.leg[s], [[.02, d(86)], [.7, d(86)], [1.4, d(86)], [1.96, d(86)]], .02, trim, { th: .003, ...S }); });
    arms(A, [[-.2, .014, coat], [.02, .024], [.9, .018], [1.55, .018], [1.55, .026, PEACH], [1.7, .028], [1.7, .01, WHITE], [1.9, .012]], { ...S, fold: .004 });
    A.wrap(A.torso, [[.868, .012, pants], [1.06, .013], [1.06, .018, PEACH], [1.19, .017], [1.19, .012, WHITE], [1.49, .01], [1.49, 0, c.skin], [1.62, 0]], { ...S, cap0: true, fold: .002 });
    for (const y of [1.09, 1.125, 1.16]) A.band(A.torso, y, "#ffc9a8", { w: .026, h: .005, out: .017, ...S });
    // veste courte ouverte, revers d'argent, deux longues queues
    cover(A, A.torso, 1.47, 1.165, d(24), d(336), v => .02 + .008 * v, even(44), even(9), () => coat, { th: .008 });
    both((s, i) => { A.strap(A.torso, [[1.468, d(26 * i)], [1.39, d(23 * i)], [1.3, d(29 * i)], [1.21, d(40 * i)], [1.17, d(58 * i)]], t => .05 - .026 * t, trim, { out: .03, th: .006, ...S });
      const q = cloth(A, { top: 1.2, a0: d(180 + (i > 0 ? -88 : 2)), a1: d(180 + (i > 0 ? -2 : 88)), len: a => .2 + .8 * ss(d(86), d(6), Math.abs(a - PI)) ** .8, flare: v => .055 * v, out: .03, folds: 0, depth: 0, U: 20, V: 16, hue: DUSK, th: .008 });
      [[.34, 40, .02], [.45, 22, .028], [.56, 33, .016], [.66, 14, .022], [.24, 24, .015]].forEach(([v, a, r], k) => q.sew(v, PI + d(a * (i > 0 ? -1 : 1)), starGeo(r, k % 2 ? 4 : 5, .42, .25), trim, .004, M)); A.place(A.torso, 1.2, PI + d(16 * i), .046, ball(.012, 10), trim, { ...M, scale: [1, 1, .6] });
      // double boutonnage et galons sur la poitrine
      for (let k = 0; k < 3; k++) { const y = 1.39 - k * .066; A.place(A.torso, y, d((40 + 3 * k) * i), .036, ball(.0105, 10), trim, { ...M, scale: [1, 1, .6] }); } A.band(A.arm[s], 1.555, trim, { w: .009, h: .005, out: .026, ...M }); star(A, A.arm[s], 1.63, d(90), .02, trim, .03, { n: 5, q: .45, ...M }); });
    // jabot en cascade, épinglé d'une étoile
    [[1.462, 13, .05], [1.415, 15, .056], [1.365, 13, .05], [1.318, 9, .04]].forEach(([y, a, w]) => ruffle(A, A.torso, [[y, d(-a)], [y + .004, 0], [y, d(a)]], w, -.85, 4, .008, [[0, "#e9e4f4"], [.8, WHITE], [1, WHITE]], { nu: 26, nv: 4, out: .014 })); A.collar(WHITE, { y: 1.508, rx: .068, rz: .066, r: .02, tilt: .08, flat: 1.4, ...S }); star(A, A.torso, 1.468, 0, .024, trim, .042, { n: 8, q: .5, ...M }); A.place(A.torso, 1.468, 0, .05, ball(.008, 9), "#9b6bff", S);
    // brandebourgs et épaulette frangée à gauche
    for (const [lo, w] of [[1.345, .007], [1.31, .006], [1.275, .005]]) cord(A, A.torso, [[1.462, d(58)], [mix(1.462, lo, .7), d(48)], [lo, d(34)], [mix(1.462, lo, .6), d(20)], [1.452, d(8)]], w, trim, .038);
    A.patch(A.arm.Left, .035, d(82), .112, .092, coat, { out: .034, th: .012, e: .85, n: 32, rim: trim, ...S }); star(A, A.arm.Left, .035, d(82), .026, trim, .048, { n: 8, q: .5, ...M }); for (let k = 0; k < 9; k++) { const a = d(22 + k * 15), p = A.arm.Left.at(.055, a, .044), q = A.arm.Left.at(.1, a, .05); A.lock([p, [mix(p[0], q[0], .5) + .004, mix(p[1], q[1], .5), mix(p[2], q[2], .5)], q], [.0055, .0062, .0068], k % 2 ? trim : PEACH, { bone: "LeftArm", n: 6, m: 5, k0: 1, ...S }); }
    // cheveux argent coiffés en arrière, catogan, fine moustache
    skull(A, m, hair, { lim1: line([[0, .25], [.2, .27], [.36, .39], [.45, .54], [.5, .56], [.57, .47], [.72, .63], [1, .72]]), lift: .05, ripple: .004, waves: 19, twist: .4, nu: 56, nv: 16 });
    hl(A, [[0, oy - .03, -.15], [.004, oy - .06, -.19], [-.012, oy - .16, -.2], [.016, oy - .27, -.175]], [.034, .036, .032, .004], hair, { n: 12, m: 22, tip: "#b9a5e0" }); A.solid("Head", ring(.032, .011, 22), "#4a2466", 0, oy - .045, -.176, .9, 0, 0, S); for (let k = -4; k <= 4; k++) { const x = k * .03, e = Math.abs(k), h = .142 - e * .0095 + .016 * sin(k * 2.63 + .8), g = 1 + .22 * sin(k * 1.9 + 1); hl(A, [[x * .9, oy + .098 - e * .008, .124 - e * .009], [x * 1.05 + .017 + .006 * sin(k * 3.3), oy + h + .012, .078 - e * .004], [x * 1.1 + .024 + .01 * sin(k * 4.1), oy + h + .010, -.01], [x * .95 + .009 * sin(k * 2.2), oy + .105 - e * .006, -.108], [x * .5, oy + .0, -.155]], [.014, .029 * g, .033 * g, .029, .008], blendColor("#d3d6e8", hair, .5 + .5 * sin(k * 2.3)), { n: 10, m: 18, flat: .56, face: [0, 1, .3] }); } both((s, i) => { hl(A, [[.12 * i, oy + .07, .085], [.152 * i, oy + .055, .03], [.142 * i, oy + .0, -.06], [.07 * i, oy - .02, -.135]], [.006, .017, .018, .005], hair, { flat: .5, m: 18 }); hl(A, [[.003 * i, oy - .0315, .1495], [.024 * i, oy - .0325, .1465], [.046 * i, oy - .026, .1375], [.056 * i, oy - .017, .1335]], [.0045, .0055, .0035, .001], "#a9adc4", { n: 7, m: 10, k0: 1 }); }); H(A, ring(.012, .0032, 16), trim, .157, oy - .036, .01, { ry: PI / 2 - .3, ...M });
    A.shoes({ c: shoe, sole: "#4a2466", trim, size: 1, high: .022, heel: .008, ...S });
  } },

  // Lever de soleil : mini-robe plissée soleil, manches d'organza en trois corolles, longue tresse cerclée d'or.
  s1_paloma: { morph: "femme", nails: "#ffb347", spec: { bust: .024 }, make(A, c, m) {
    const { skin, coat, trim } = c, hair = m.face.hair, oy = m.head.oy, SUN = ["#e2443a", "#ff7a2e", "#ffab3d", "#ffdc7a"];
    legs(A, [[-.1, .003, "#d8492f"], [.24, .003], [.24, 0, skin], [2.02, 0]], { fold: 0 }); arms(A, [[-.2, 0, skin], [2, 0]], { fold: 0 });
    A.wrap(A.torso, [[.868, .005, "#d8492f"], [1.05, .009, coat], [1.2, .009], [1.375, .012], [1.375, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    // corsage drapé en biais
    for (let k = 0; k < 6; k++) A.strap(A.torso, [[1.14 + k * .038, d(-86)], [1.165 + k * .04, d(-30)], [1.185 + k * .036, d(24)], [1.2 + k * .03, d(84)]], .034, fade(SUN, .2 + k * .12), { out: .008 + k * .0008, th: .008, ...S });
    // pan d'organza long à gauche, jupe soleil
    cloth(A, { top: 1.1, a0: d(38), a1: d(216), len: a => .3 + .68 * bell(a - d(118), .72), flare: v => .13 * v ** 1.1, out: .012, folds: 12, depth: .016, U: 56, V: 12, hue: [[0, SUN[1]], [.4, SUN[2]], [.94, SUN[3]], [.94, "#fff3d0"], [1, "#fff3d0"]] });
    cloth(A, { top: 1.1, len: a => .33 + .03 * sin(a - .6), flare: v => .165 * v ** .85, out: .018, folds: 21, depth: .014, U: 106, V: 5, hue: [[0, SUN[0]], [.5, SUN[1]], [.9, SUN[2]], [.9, GOLD], [1, GOLD]] });
    A.band(A.torso, 1.105, GOLD, { w: .036, h: .008, out: .018, ...M }); A.place(A.torso, 1.105, d(12), .03, ball(.02, 16), trim, { ...S, scale: [1.25, 1, .55] }); for (const a of [-14, 34]) A.place(A.torso, 1.105, d(a), .028, ball(.009, 10), trim, S);
    // manches : trois corolles par bras, plus larges vers l'extérieur
    both((s, i) => { const Q = A.arm[s]; [[.06, .1, 9], [.34, .082, 8], [.62, .062, 7]].forEach(([u, w, n], k) => ruffle(A, Q, [[u, -PI / 2], [u, 0], [u, PI / 2], [u, PI], [u, PI * 1.5]], (t, a) => w * (.3 + .7 * ((1 + sin(a)) / 2) ** .8), -.42, n, .012, [[0, SUN[k]], [.86, SUN[k + 1]], [.86, "#fff0c4"], [1, "#fff0c4"]], { nu: n * 4, nv: 4, out: .004 }));
      for (const [u, w] of [[1.62, .012], [1.7, .02], [1.8, .012]]) A.band(Q, u, u === 1.7 ? trim : GOLD, { w, h: .006, ...(u === 1.7 ? S : M) });
      for (const u of [1.7, 1.8, 1.9]) A.band(A.leg[s], u, GOLD, { w: .009, h: .005, ...M }); A.strap(A.leg[s], [[1.7, 0], [1.85, 0], [1.99, 0]], .009, GOLD, { th: .004, ...M }); });
    // plastron de perles turquoise et or
    for (const [y, n, r, k] of [[1.482, 17, .0082, GOLD], [1.46, 19, .009, trim], [1.436, 21, .009, GOLD]]) A.pearls(A.torso, y, n, r, k, { out: .001, ...(k === GOLD ? M : S) }); for (const a of [-22, -11, 0, 11, 22]) A.place(A.torso, 1.408 - .012 * cos(d(a * 4)), d(a), .004, ball(.01, 9), a % 2 ? trim : GOLD, { ...S, scale: [.7, 1.7, .5] });
    // cheveux tirés, tresse haute, peigne-soleil
    skull(A, m, hair, { lim1: line([[0, .26], [.2, .29], [.36, .42], [.45, .57], [.55, .6], [.72, .63], [1, .7]]), lift: .055, ripple: .012, waves: 22, twist: 0 }); H(A, ball(.058, 16), hair, 0, oy + .15, -.085); H(A, ring(.05, .013, 26), GOLD, 0, oy + .143, -.105, { rx: -.85, ...M });
    for (let j = 0; j < 15; j++) { const t = j / 14, y = oy + .13 - t * .62, z = -.15 - .075 * sin(Math.min(1, t * 2.4) * PI / 2) + .035 * t, r = .036 * (1 - .42 * t); H(A, ball(r, 9), j % 2 ? "#33211c" : hair, (j % 2 ? 1 : -1) * r * .5 + .02 * sin(t * 3), y, z, { scale: [1.05, .95, .85], rz: (j % 2 ? -1 : 1) * .55 }); if (j % 4 === 3) H(A, ring(r * 1.28, .0065, 18), GOLD, .02 * sin(t * 3), y - .016, z, { rx: PI / 2, ...M }); } hl(A, [[.004, oy - .48, -.186], [0, oy - .53, -.18], [.01, oy - .6, -.17]], [.012, .022, .002], hair);
    for (let j = 0; j < 7; j++) { const t = mix(-1.05, 1.05, j / 6); H(A, ball(.0125, 10), j % 2 ? trim : GOLD, sin(t) * .152, oy + .118 - Math.abs(t) * .045, cos(t) * .108 + .004, { rx: -.75 * cos(t), rz: -t * .7, scale: [.85, 1.75, .6], ...(j % 2 ? S : M) }); }
    both((s, i) => { H(A, ring(.03, .0055, 26), GOLD, .156 * i, oy - .075, .012, { ry: PI / 2 - .35 * i, ...M }); H(A, ball(.0085, 9), trim, .154 * i, oy - .04, .012, S); hl(A, [[.128 * i, oy + .05, .085], [.143 * i, oy - .0, .075], [.137 * i, oy - .05, .084]], [.007, .006, .001], hair, { n: 7, m: 12 }); });
    A.shoes({ c: "#e39a35", sole: "#d8492f", trim: GOLD, size: .9, high: .042, heel: .008, ...S });
  } },

  // Dandy d'atelier : grand manteau trapèze à damier, col roulé cobalt, béret penché.
  s1_isidore: { morph: "fin", glove: true, spec: { shoulder: 19 }, make(A, c, m) {
    const { coat, pants, trim, shoe } = c, hair = m.face.hair, oy = m.head.oy, CH = i => i ? pants : coat, dark = "#3a2018", sky = "#7fa0ff";
    legs(A, [[-.1, .014, pants], [.3, .03], [1, .04], [1.7, .05], [1.92, .054], [1.94, .054], [1.94, .04, dark], [1.76, .03]], { fold: .006, n: 28, hang: true }); legs(A, [[1.7, .003, trim], [2.02, .004]], { fold: 0 }); both(s => A.strap(A.leg[s], [[.1, 0], [.9, 0], [1.5, 0], [1.92, 0]], .004, "#6a4330", { th: .003 }));
    body(A, { pants, top: trim, skin: trim, waist: 1.07, neck: 1.5, loose: .013 }); A.wrap(A.torso, [[1.47, .008, trim], [1.55, .012]], { fold: 0 }); A.collar(trim, { y: 1.524, rx: .07, rz: .067, r: .026, tilt: .06, flat: 1.25 }); for (const a of [-12, 0, 12]) A.strap(A.torso, [[1.45, d(a)], [1.28, d(a)], [1.09, d(a)]], .005, sky, { out: .014, th: .002 });
    arms(A, [[-.2, .02, pants], [.04, .03], [1, .03], [1.6, .034], [1.62, .046, dark], [1.8, .046], [1.8, .012, trim], [1.9, .01]], { fold: .005 });
    both(s => cover(A, A.arm[s], .0, 1.6, 0, TAU, v => .034 + .006 * v, cells(12, 1), cells(13, 1), (i, j) => CH((i + j) % 2), { mat: "main" }));
    // manteau trapèze : 24 × 17 carreaux
    const Q = cloth(A, { top: 1.462, a0: d(17), a1: d(343), len: a => .93 + .03 * cos(a), flare: v => .175 * ss(.12, 1.05, v), out: .026, folds: 5, depth: .014, U: cells(24, 2), V: cells(17, 1), th: .012, mat: "main", tint: (i, j) => CH((i + j) % 2) });
    both((s, i) => { A.lock(Array.from({ length: 7 }, (_, k) => { const p = Q.at(.03 + .96 * k / 6, d(17 * i)); return [p[0], p[1], p[2] + .004]; }), [.011, .012, .012, .011], dark, { n: 7, m: 26, k0: 1, weight: trail(A) }); });
    A.lock(Array.from({ length: 19 }, (_, k) => Q.at(.995, d(mix(17, 343, k / 18)))), [.01, .011, .011, .01], dark, { n: 7, m: 60, k0: 1, weight: trail(A) });
    // boutons cobalt, poches passepoilées, col châle épais
    for (const v of [.2, .34, .48]) { Q.sew(v, d(26), lat([[0, .012], [.021, .012], [.026, .004], [.024, -.002]], 22).rotateX(PI / 2), trim, .012, S); for (const x of [-1, 1]) Q.sew(v, d(26), ball(.0034, 6).translate(x * .006, 0, 0), coat, .025, S); }
    both((s, i) => { const v = .56, L = [-.062, 0, .062].map(x => { const a = d(58 * i) + x * 4.2, p = Q.at(v - x * i * .12, a); return [p[0] + sin(a) * .014, p[1], p[2] + cos(a) * .014]; }); A.lock(L, [.012, .0135, .012], dark, { n: 8, m: 10, k0: 1, weight: trail(A), flat: .7 }); });
    A.collar(dark, { y: 1.472, rx: .124, rz: .1, z: -.05, r: .042, tilt: .32, open: 1.0, flat: .85, bumps: 13 }); both((s, i) => A.strap(A.torso, [[1.468, d(34 * i)], [1.4, d(23 * i)], [1.31, d(19 * i)], [1.22, d(19 * i)]], t => .062 - .04 * t, dark, { out: .042, th: .012 }));
    // béret, boucles brunes, lunettes rondes teintées, moustache fine
    skull(A, m, hair, { lim1: line([[0, .3], [.2, .33], [.36, .44], [.45, .55], [.5, .56], [.57, .47], [.72, .62], [1, .72]]), lift: .06, ripple: .02, waves: 13, twist: 1 }); for (let j = 0; j < 15; j++) { const t = mix(.72, TAU - .72, j / 14), back = t > 1.4 && t < TAU - 1.4; hl(A, [[sin(t) * .135, oy + .07, cos(t) * .125], [sin(t + .1) * .16, oy + .035, cos(t + .1) * .148], [sin(t + .24) * .163, oy + (back ? -.03 : .03), cos(t + .24) * .152], [sin(t + .3) * .15, oy + (back ? -.05 : .055), cos(t + .3) * .142]], [.014, .02, .016, .003], j % 2 ? hair : "#633a26", { n: 8, m: 12 }); }
    { const hat = { rx: -.2, rz: -.24 }; H(A, sheet((u, v) => { const a = u * TAU, r = v < .22 ? mix(.14, .176, sin(v / .22 * PI / 2)) : .176 * cos((v - .22) / .78 * PI / 2) ** .62 + .001, y = v < .22 ? .034 * (v / .22) ** 1.6 : .034 + .062 * sin((v - .22) / .78 * PI / 2), k = 1 + .022 * sin(a * 3 + 1) * sin(v * PI); return [sin(a) * r * k + .03 * v, y - .016 * sin(a) * v, cos(a) * r * k - .02 * v]; }, 40, 12, { th: .004, tint: (u, v) => shade(trim, .72 + .36 * ss(.1, .7, v)) }), "#ffffff", .004, oy + .088, -.012, hat); H(A, ring(.143, .01, 40), dark, .004, oy + .088, -.012, { rx: PI / 2 - .2, ry: .24 }); H(A, new T.CylinderGeometry(.004, .007, .028, 8), trim, .07, oy + .176, -.046, { rz: -.4 }); }
    both((s, i) => { H(A, ring(.034, .0042, 28), GOLD, .047 * i, oy + .014, .161, { ry: .27 * i, ...M }); hl(A, [[.081 * i, oy + .02, .151], [.122 * i, oy + .022, .112], [.153 * i, oy + .018, .03]], [.0028, .0028, .0028], GOLD, { n: 6, m: 8, k0: 1, ...M }); hl(A, [[.003 * i, oy - .038, .15], [.026 * i, oy - .042, .147], [.05 * i, oy - .034, .137], [.06 * i, oy - .018, .132]], [.004, .0055, .0035, .001], dark, { n: 7, m: 12, k0: 1 }); }); hl(A, [[-.013, oy + .02, .168], [0, oy + .026, .171], [.013, oy + .02, .168]], [.003, .003, .003], GOLD, { n: 6, m: 6, k0: 1, ...M });
    A.shoes({ c: shoe, sole: coat, trim: dark, size: 1, high: .034, wide: 1.03, ...S });
  } },

  // Couture de rue : blouson coupé en deux, pantalon parachute dépareillé, sangles et citron vert.
  s1_cassis: { morph: "femme", nails: "#c9f23a", spec: { shoulder: 17.8 }, make(A, c, m) {
    const { skin, coat, pants, trim, shoe } = c, hair = m.face.hair, oy = m.head.oy, LILAC = "#c3b0f5", V = { mat: "vinyle" }, S = V, L = A.leg.Left, R = A.leg.Right, pli = (Q, col, dk) => A.wrap(Q, [[-.1, .016, col], [.25, .045], [.7, .062], [.9, .05], [1.05, .058], [1.4, .078], [1.62, .066], [1.74, .03], [1.76, .03, dk], [1.84, .024], [2.02, .018]], { fold: .012, n: 30 });
    pli(L, LILAC, coat); pli(R, pants, trim); A.wrap(A.torso, [[.868, .014, pants], [1.09, .012], [1.09, .006, pants], [1.5, .006], [1.5, 0, skin], [1.62, 0]], { cap0: true, fold: 0 }); cover(A, A.torso, 1.085, .9, 0, PI, .017, even(16), even(6), () => LILAC, { th: .003, mat: "main" });
    // sangles et boucles du pantalon
    for (const [Q, k] of [[L, coat], [R, trim]]) { for (const u of [.42, 1.22]) { A.band(Q, u, k, { w: .02, h: .006, out: u < 1 ? .054 : .071 }); A.patch(Q, u, d(48), .036, .032, "#e8eaf4", { out: u < 1 ? .062 : .079, th: .006, n: 18, ...M }); } const f = (u, a, o) => Q.at(A.v(Q, u), d(a), o); A.lock([f(.44, 62, .066), f(.62, 60, .1), f(.8, 70, .1), f(.92, 86, .066)], [.009, .009, .009], k, { bone: Q === L ? "LeftUpLeg" : "RightUpLeg", n: 6, m: 14, flat: .4, k0: 1 }); A.patch(Q, .72, d(94), .11, .13, Q === L ? "#ae98e8" : "#2d2640", { out: .062, th: .018, n: 26, rim: k, e: .4 }); }
    // blouson : moitié cassis brillante, moitié lilas matelassée, zip en biais
    const G = v => .036 + .022 * sin(v * PI) ** .6; cover(A, A.torso, 1.482, 1.16, d(-4), d(180), G, even(24), even(12), () => coat, { ...V, th: .008 }); cover(A, A.torso, 1.482, 1.2, d(180), d(352), v => .03 + .016 * Math.abs(sin(v * PI * 4)) + .012 * sin(v * PI), even(24), even(24), () => LILAC, { ...V, th: .008 });
    A.band(A.torso, 1.165, trim, { w: .034, h: .008, out: .036, waves: 26 }); cord(A, A.torso, [[1.49, d(-14)], [1.4, d(-7)], [1.28, d(-3)], [1.16, d(4)]], .024, trim, .058, S); cord(A, A.torso, [[1.49, d(-14)], [1.4, d(-7)], [1.28, d(-3)], [1.16, d(4)]], .007, "#e8eaf4", .065); cord(A, A.torso, [[1.47, d(180)], [1.32, d(180)], [1.17, d(180)]], .016, trim, .054, S);
    A.wrap(A.arm.Left, [[-.2, .02, coat], [.02, .042], [.4, .058], [1, .05], [1.45, .066], [1.68, .05], [1.7, .024, trim], [1.8, .024], [1.8, 0, skin], [2, 0]], { ...V, fold: .009, n: 24 }); const P = []; for (let k = 0; k <= 14; k++) P.push([mix(-.02, 1.66, k / 14), k % 2 ? .058 : .032]); A.wrap(A.arm.Right, [[-.2, .02, LILAC], ...P, [1.69, .024, coat], [1.8, .024], [1.8, 0, skin], [2, 0]], { ...S, fold: 0, step: .016 });
    for (const u of [.3, .42]) A.band(A.arm.Left, u, trim, { w: .022, h: .004, out: u < .4 ? .052 : .056 }); star(A, A.torso, 1.38, d(38), .03, trim, .056, { n: 4, q: .38, ...S }); A.patch(A.torso, 1.33, d(-46), .07, .045, coat, { out: .05, th: .006, rim: trim, n: 22, ...S });
    // éclair dans le dos, col haut ouvert, bandoulière
    { const z = [[.035, .09], [-.035, .0], [.0, .0], [-.03, -.09], [.045, .015], [.008, .015]], g = new T.ExtrudeGeometry(new T.Shape(z.map(p => new T.Vector2(...p))), { depth: .006, bevelEnabled: true, bevelSize: .004, bevelThickness: .003, bevelSegments: 1 }); A.place(A.torso, 1.325, PI, .062, g, trim, S); }
    A.collar(coat, { y: 1.5, rx: .1, rz: .092, r: .03, tilt: .2, flat: 1.5, open: .62, ...V }); A.collar(trim, { y: 1.532, rx: .104, rz: .096, r: .009, tilt: .2, open: .6, ...S }); belt(A, 1.09, coat, { w: .034, out: .018, buckle: trim, bw: .06, bh: .036 });
    cord(A, A.torso, [[1.07, d(-14)], [1.02, d(-34)], [1.0, d(-52)], [1.05, d(-80)]], .008, "#e8eaf4", .028);
    // deux macarons hérissés aux pointes citron, frange coupée au rasoir, lunettes-écran
    skull(A, m, hair, { lim1: line([[0, .3], [.14, .36], [.15, .31], [.34, .45], [.44, .58], [.55, .6], [.72, .64], [1, .72]]), lift: .07, ripple: .007, waves: 26, twist: 0 }); hl(A, [[-.1, oy + .11, .07], [-.04, oy + .115, .12], [.05, oy + .08, .142], [.1, oy + .035, .124]], [.02, .035, .032, .004], hair, { flat: .4, tip: trim });
    both((s, i) => { const x = .088 * i, y = oy + .138, z = -.04; H(A, ball(.05, 16), hair, x, y, z); H(A, ring(.036, .01, 22), trim, x * .94, y - .022, z, { rx: PI / 2, ry: -.5 * i, ...S }); for (let j = 0; j < 9; j++) { const a = j * 2.4, e = .35 + .11 * j, q = [sin(e) * cos(a) + .45 * i, cos(e * .9), sin(e) * sin(a) - .2], l = Math.hypot(...q), n = q.map(v => v / l); hl(A, [[x + n[0] * .035, y + n[1] * .035, z + n[2] * .035], [x + n[0] * .075, y + n[1] * .075, z + n[2] * .075], [x + n[0] * .11 + .012 * i, y + n[1] * .11, z + n[2] * .11]], [.017, .013, .001], hair, { n: 7, m: 8, tip: trim }); }
      hl(A, [[.126 * i, oy + .075, .088], [.147 * i, oy, .082], [.142 * i, oy - .075, .086], [.13 * i, oy - .15, .098]], [.012, .015, .012, .001], hair, { flat: .55, tip: trim }); H(A, ring(.016, .004, 18), "#e8eaf4", .156 * i, oy - .055, .012, { ry: PI / 2, ...M }); });
    H(A, sheet((u, v) => { const t = (u * 2 - 1) * 1.12, y = .06 + (.5 - v) * .036 * (1 - .35 * Math.abs(u * 2 - 1) ** 3), r = Math.sqrt(.1565 ** 2 - y * y) + .02; return [sin(t) * r, y, cos(t) * r]; }, 32, 4, { th: .006, tint: (u, v) => v < .1 || v > .9 ? "#f4ffd0" : trim }), "#ffffff", 0, oy + .034, 0, V);
    A.shoes({ c: shoe, sole: trim, trim: LILAC, toe: "#2d2640", laces: trim, size: 1, high: .06, wide: 1.1 });
  } },

  // Statue vivante : tunique d'ivoire drapée d'un seul côté, éventail plissé à l'épaule, feuille d'or sur la peau.
  s1_albatre: { morph: "fort", nails: GOLD, spec: { shoulder: 19.8, waist: .95 }, make(A, c, m) {
    const { skin, coat, pants, trim } = c, oy = m.head.oy, sand = "#e7d2ab", deep = "#cfae76";
    legs(A, [[-.1, .012, pants], [.4, .013], [1, .018], [1.55, .044], [1.72, .03], [1.8, .012], [1.84, .012, GOLD], [1.88, .012], [1.88, 0, skin], [2.02, 0]], { ...S, fold: .008, n: 28 });
    A.wrap(A.torso, [[.868, .012, pants], [1.04, .013], [1.04, .007, coat], [1.262, .007], [1.262, 0, skin], [1.62, 0]], { cap0: true, fold: 0 }); A.wrap(A.arm.Right, [[-.2, 0, skin], [2, 0]], { fold: 0 }); A.wrap(A.arm.Left, [[-.2, .012, coat], [.05, .026], [.8, .034], [1.3, .052], [1.55, .062], [1.55, .05, sand], [1.4, .036]], { ...S, fold: .009, n: 26, hang: true }); A.wrap(A.arm.Left, [[1.1, 0, skin], [2, 0]], { fold: 0 });
    // drapé : tout part de l'épaule gauche et descend vers la hanche droite
    cover(A, A.torso, 1.482, 1.08, d(20), d(200), v => .02 + .004 * sin(v * 30), even(30), even(20), () => coat);
    for (let k = 0; k < 9; k++) { const t = k / 8, col = fade([coat, "#fff0d6", sand], (k % 3) / 2.4); A.strap(A.torso, [[1.472 - .004 * k, d(46 - k * 1.5)], [mix(1.44, 1.36, t), d(mix(6, 26, t))], [mix(1.35, 1.2, t), d(mix(-36, -4, t))], [mix(1.24, 1.1, t), d(mix(-76, -40, t))]], .04, col, { out: .021 + .0016 * k, th: .012, ...S }); A.strap(A.torso, [[1.472 - .004 * k, d(130 + k * 1.5)], [mix(1.43, 1.36, t), d(mix(172, 150, t))], [mix(1.34, 1.2, t), d(mix(216, 184, t))], [mix(1.24, 1.1, t), d(mix(262, 222, t))]], .04, col, { out: .021 + .0016 * k, th: .012, ...S }); }
    // tunique plissée, longue à gauche, fendue à droite
    const Q = cloth(A, { top: 1.13, a0: d(-52), a1: d(286), len: a => .36 + .5 * bell(((a - d(100) + PI * 3) % TAU) - PI, 1.05), flare: v => .125 * v ** .75, out: .022, folds: 24, depth: .0095, U: 128, V: 12, hue: [[0, coat], [.6, "#fff1da"], [.93, sand], [.93, GOLD], [1, GOLD]] });
    // ceinture d'or martelé
    A.band(A.torso, 1.13, GOLD, { w: .078, h: .012, out: .022, n: 44, ...M }); for (const y of [1.166, 1.094]) A.band(A.torso, y, "#ffd980", { w: .012, h: .01, out: .028, ...M }); for (let k = 0; k < 7; k++) A.place(A.torso, 1.13, d(-54 + k * 18), .034, starGeo(k === 3 ? .034 : .02, 8, .55, .3), "#ffe09a", M);
    // éventail plissé, agrafe et chaîne
    pleats(A, [.15, 1.435, -.07], .03, u => .258 + .03 * sin(u * PI), -.62, 1.62, 15, .013, v => v > .93 ? GOLD : fade([sand, coat, "#ffffff"], v), { tilt: -.4, yaw: -.62 }); pleats(A, [.15, 1.43, .012], .02, u => .19 + .02 * sin(u * PI), -.3, 1.75, 11, .01, v => v > .9 ? GOLD : fade([deep, "#fff1da"], v), { tilt: -.2, yaw: -.4, nv: 4 }); A.solid("Spine2", ball(.034, 18), GOLD, .15 - A.at("Spine2").x, 1.44 - A.at("Spine2").y, .035 - A.at("Spine2").z, 0, 0, 0, { ...M, scale: [1, 1, .55] }); A.solid("Spine2", ball(.016, 12), "#fff6e6", .15 - A.at("Spine2").x, 1.44 - A.at("Spine2").y, .055 - A.at("Spine2").z, 0, 0, 0, S);
    // feuille d'or : bras droit, cou, crâne
    const F = (Q2, L) => { for (const [u, a, w, h, r] of L) A.patch(Q2, u, d(a), w, h, GOLD, { out: .0012, th: .0022, e: .75, n: 16, rot: r, ...M }); }; F(A.arm.Right, [[.16, 60, .07, .05, .4], [.3, 88, .05, .075, -.5], [.44, 62, .035, .05, .8], [.55, 96, .028, .035, 0], [1.3, 60, .03, .045, .5], [1.42, 90, .045, .05, -.3], [1.55, 70, .05, .06, .2]]); A.wrap(A.arm.Right, [[1.64, .0005, GOLD], [1.68, .003], [1.9, .003], [1.92, .0005]], { fold: 0, ...M }); F(A.torso, [[1.37, -40, .06, .04, .5], [1.33, -56, .035, .035, 0], [1.405, -58, .04, .03, -.4]]);
    // tête rasée, tresses plaquées dorées, créole et trait d'or
    skull(A, m, "#2a1712", { lim1: line([[0, .25], [.2, .28], [.36, .4], [.45, .52], [.5, .53], [.57, .46], [.72, .6], [1, .68]]), lift: .022, taper: .06, ripple: 0, nu: 56, nv: 16 }); for (const x of [-2, -1, 0, 1, 2]) hl(A, Array.from({ length: 7 }, (_, k) => { const t = mix(.82, -.62 - .1 * Math.abs(x), k / 6), r = .162, q = x * .036 * (1 + .3 * sin(k / 6 * PI)); return [q, oy + cos(t) * r * Math.sqrt(1 - (q / .17) ** 2) * 1.03, sin(t) * r * Math.sqrt(1 - (q / .17) ** 2) - .004]; }), [.0055, .0095, .0095, .0085, .004], x % 2 ? GOLD : "#1a0f0c", { n: 7, m: 28, k0: 1, ...(x % 2 ? M : {}) });
    H(A, ring(.026, .0062, 24), GOLD, .158, oy - .062, .008, { ry: PI / 2 - .3, ...M }); H(A, ball(.0085, 10), GOLD, -.156, oy - .036, .01, M); hl(A, [[.0, oy + .13, .1], [.0, oy + .09, .129], [0, oy + .058, .143]], [.004, .006, .002], GOLD, { n: 7, m: 10, k0: 1, flat: .5, ...M }); both((s, i) => { for (const k of [0, 1, 2]) H(A, ball(.0052 - .0009 * k, 8), GOLD, (.056 + .017 * k) * i, oy - .028 + .003 * k, .1385 - .0095 * k, { ...M, scale: [1, 1, .5] }); });
    A.shoes({ c: "#d9a640", sole: "#fff1da", trim: GOLD, size: 1, high: .026, ...S }); both(s => { A.strap(A.leg[s], [[1.88, 0], [1.95, 0], [2, 0]], .014, GOLD, { th: .004, ...M }); });
  } },

  // Grenadine et dentelle : robe de danse à volants étagés, traîne en éventail, peigne et fleur.
  s1_dolores: { morph: "femme", nails: "#d00f33", spec: { bust: .026, hips: 1.04 }, make(A, c, m) {
    const { skin, coat, shoe } = c, hair = m.face.hair, oy = m.head.oy, hot = "#ff4b63", deep = "#8d0c34", EDGE = (a, b) => [[0, a], [.84, b], [.84, BLACK], [1, BLACK]];
    legs(A, [[-.1, .004, coat], [.3, .004], [.3, 0, skin], [2.02, 0]], { fold: 0 }); arms(A, [[-.2, 0, skin], [1.42, 0], [1.42, .005, BLACK], [2, .004]], { fold: .002 });
    A.wrap(A.torso, [[.868, .005, coat], [1.05, .009], [1.2, .009], [1.372, .012], [1.372, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    // fourreau puis cinq volants en biais, traîne dans le dos
    const B = a => (1 - cos(a)) / 2, Q = cloth(A, { top: 1.13, len: a => mix(.93, 1.105, B(a) ** 1.4), flare: (v, a) => .01 * bell(v - .25, .15) + (.13 + .2 * B(a) ** 1.5) * ss(.38, 1, v) ** 1.25, out: .013, folds: 7, depth: .014, U: 66, V: 15, hue: [[0, coat], [.45, "#b3103c"], [1, deep]] });
    [.4, .53, .66, .79].forEach((v, k) => Q.frill(a => v + .07 * sin(a + .5) * (1 - k * .22), .17 + .02 * k, .045 + .014 * k, 17 + k * 3, .013, EDGE(fade([deep, coat], k / 3), fade([coat, hot], .25 + k * .22)), { nu: 88 + k * 14, nv: 4 }));
    // corsage baleiné, volant d'épaules, laçage noir
    both((s, i) => { cord(A, A.torso, [[1.36, d(16 * i)], [1.24, d(19 * i)], [1.12, d(10 * i)]], .006, BLACK, .011, S); cord(A, A.torso, [[1.35, d(54 * i)], [1.22, d(54 * i)], [1.11, d(40 * i)]], .006, BLACK, .011, S); }); for (let k = 0; k < 5; k++) for (const i of [-1, 1]) cord(A, A.torso, [[1.315 - k * .038, d(-9 * i)], [1.3 - k * .038, 0], [1.285 - k * .038, d(9 * i)]], .0042, BLACK, .012, { m: 5, ...S });
    ruffle(A, A.torso, Array.from({ length: 13 }, (_, k) => [1.372 + .012 * cos(k / 6 * PI), k / 6 * PI]), .058, -.8, 17, .01, EDGE(coat, hot), { nu: 90, nv: 4, out: .012 }); both((s, i) => { ruffle(A, A.arm[s], [[.16, -PI / 2], [.16, 0], [.16, PI / 2], [.16, PI], [.16, PI * 1.5]], (t, a) => .024 + .05 * (1 + sin(a)) / 2, -.9, 8, .01, EDGE(coat, hot), { nu: 44, nv: 4, out: .004 }); A.band(A.arm[s], .15, BLACK, { w: .014, h: .005, out: .003, ...S }); ruffle(A, A.arm[s], [[1.44, -PI / 2], [1.44, 0], [1.44, PI / 2], [1.44, PI], [1.44, PI * 1.5]], .026, .7, 8, .007, [[0, BLACK], [1, "#3a2432"]], { nu: 40, nv: 2, out: .004 }); });
    // ras de cou et camée
    A.band(A.torso, 1.5, BLACK, { w: .024, h: .004, out: .001, ...S }); A.place(A.torso, 1.5, 0, .008, ball(.0145, 14), GOLD, { ...M, scale: [1, 1.2, .45] }); A.place(A.torso, 1.5, 0, .0125, ball(.0095, 12), hot, { ...S, scale: [1, 1.2, .5] });
    // chignon bas, raie au milieu, haut peigne ajouré, fleur de grenadier
    skull(A, m, hair, { lim1: line([[0, .22], [.1, .27], [.22, .38], [.36, .52], [.45, .62], [.55, .63], [.72, .66], [1, .72]]), lift: a => .06 + .012 * bell(Math.abs(a) - .5, .3), ripple: .005, waves: 20, twist: 0, ...S }); H(A, ball(.078, 20), hair, 0, oy - .03, -.158, { scale: [1.2, .95, .72], ...S }); for (const q of [0, 1]) H(A, ring(.05 - q * .024, .015, 26), q ? "#3a2432" : hair, 0, oy - .03, -.202 - q * .006, S);
    { const z = -.115, y = oy + .1, n = 9; for (let j = 0; j < n; j++) { const t = mix(-1.12, 1.12, j / (n - 1)), r = .135 + .04 * cos(t); H(A, new T.CylinderGeometry(.0048, .0036, r, 6).translate(0, r / 2, 0), "#2a1a22", 0, y, z, { rx: -.32, rz: -t, ...S }); H(A, ball(.0125, 10), j % 2 ? GOLD : hot, sin(t) * r, y + cos(t) * r * .95, z - cos(t) * r * .32, j % 2 ? M : S); } hl(A, Array.from({ length: 13 }, (_, j) => { const t = mix(-1.18, 1.18, j / 12), r = .1; return [sin(t) * r, y + cos(t) * r * .95, z - cos(t) * r * .32]; }), [.0055, .0062, .0055], "#2a1a22", { n: 6, m: 28, k0: 1, ...S }); }
    for (let k = 0; k < 2; k++) for (let j = 0; j < 6; j++) { const t = j / 6 * TAU + k * .5, r = .03 - k * .012; H(A, ball(.03 - k * .008, 9), k ? hot : coat, -.137 + cos(t) * r * .45, oy + .075 + sin(t) * r, .075 + cos(t) * r * .8 + k * .008, { ...S, scale: [.6, .95, .8], ry: -1 }); } H(A, ball(.012, 9), GOLD, -.152, oy + .075, .092, M);
    both((s, i) => { hl(A, [[.137 * i, oy - .0, .066], [.144 * i, oy - .035, .074], [.13 * i, oy - .058, .094], [.118 * i, oy - .044, .104], [.122 * i, oy - .032, .1]], [.011, .011, .008, .005, .001], hair, { flat: .55, m: 22, ...S }); H(A, ring(.019, .005, 20), GOLD, .153 * i, oy - .07, .014, { ry: PI / 2 - .4 * i, ...M }); H(A, ball(.0115, 10), hot, .153 * i, oy - .102, .014, { ...S, scale: [.8, 1.5, .8] }); });
    A.shoes({ c: shoe, sole: "#d0143f", trim: GOLD, size: .9, high: .036, heel: .006, ...S });
  } },

  // Pilote de salon : blouson court en satin caramel, col mouton, jupe plissée sur pantalon, foulard ciel.
  s1_jules: { morph: "homme", nails: false, spec: { shoulder: 19.4 }, make(A, c, m) {
    const { skin, coat, pants, trim, shoe } = c, hair = m.face.hair, oy = m.head.oy, CREAM = "#fff0d8", dark = "#8a4a18", ink = "#2b3768";
    legs(A, [[-.1, .012, pants], [.8, .018], [1.4, .02], [1.7, .024], [1.76, .034, CREAM], [1.8, .034], [1.8, .012, "#ffffff"], [2.02, .014]], { fold: .006 }); both(s => { A.band(A.leg[s], 1.78, coat, { w: .01, h: .004, out: .034 }); });
    A.wrap(A.torso, [[.868, .012, pants], [1.05, .014], [1.05, .01, "#ffffff"], [1.49, .01], [1.49, 0, skin], [1.62, 0]], { cap0: true, fold: .003 });
    // jupe plissée : pli creux clair, longue à droite
    cloth(A, { top: 1.09, a0: d(-24), a1: d(336), len: a => .5 + .1 * bell(((a + d(70) + PI * 3) % TAU) - PI, .9), flare: v => .075 * v, out: .016, folds: 0, depth: 0, U: cells(36, 1), V: bands([[0, 0], [.9, 0], [.9, 1], [.95, 1], [.95, 0], [1, 0]].map(([v, k]) => [v, k ? "#86cdf6" : "#ffffff"]), 8), th: .007, mat: "main", tint: (i, k, v) => k === "#86cdf6" && v > .85 && v < .96 ? trim : i % 3 === 2 ? "#6f86c8" : i % 3 ? ink : pants });
    belt(A, 1.085, "#5a2f1a", { w: .038, out: .024, buckle: GOLD, bw: .052, bh: .046 }); A.lock([[-.03, 1.085, .165], [-.05, 1.0, .19], [-.055, .9, .2]], [.012, .013, .012], "#5a2f1a", { bone: "Hips", n: 8, m: 12, flat: .3 }); cord(A, A.torso, [[1.075, d(28)], [1.02, d(46)], [1.0, d(62)], [1.06, d(88)]], .008, GOLD, .034);
    // blouson court : bouffant à la taille, bord-côte, poches, tirettes
    cover(A, A.torso, 1.482, 1.16, d(14), d(346), v => .024 + .03 * ss(.2, .8, v) - .012 * ss(.9, 1, v), even(50), even(12), () => coat, { th: .01 }); cover(A, A.torso, 1.165, 1.12, d(13), d(347), .03, cells(40, 1), even(1), i => i % 2 ? dark : "#a55c20", { th: .008, mat: "main" });
    arms(A, [[-.2, .02, coat], [.02, .034], [.5, .038], [1, .032], [1.4, .042], [1.62, .034], [1.62, .024, dark], [1.76, .024], [1.76, 0, skin], [2, 0]], { ...S, fold: .008, n: 24 }); both((s, i) => { A.lock(Array.from({ length: 9 }, (_, k) => A.torso.at(1.44 - k * .0395, d(14.5 * i), .03 + .02 * bell(k - 5.5, 2.6))), [.012, .0125, .0125, .012], dark, { bone: "Spine2", n: 8, m: 26, k0: 1, weight: (x, t) => A.torso.weight(x, mix(1.44, 1.124, t)), ...S }); pt(A, 1.27, d(44 * i), .085, .016, dark, { out: .056, th: .008, e: .3, rot: -.5 * i, ...S }); A.band(A.arm[s], .56, i > 0 ? trim : CREAM, { w: .026, h: .004, out: .037, ...S }); A.band(A.arm[s], .63, i > 0 ? CREAM : trim, { w: .012, h: .004, out: .036, ...S }); });
    // nuage brodé dans le dos, étoiles et ailes sur la poitrine
    for (const [x, y, r] of [[-26, 1.275, .038], [-13, 1.298, .052], [3, 1.31, .06], [18, 1.292, .046], [28, 1.272, .032]]) { A.place(A.torso, y, PI - d(x), .052, ball(r, 14), "#ffffff", { ...S, scale: [1, .82, .3] }); } for (const [x, y, r] of [[-20, 1.395, .017], [2, 1.415, .024], [22, 1.39, .015]]) star(A, A.torso, y, PI - d(x), r, trim, .052, { n: 4, q: .4, ...S });
    both((s, i) => { for (let k = 0; k < 3; k++) A.place(A.torso, 1.38 - k * .011, d(50) + d((6 + k * -1) * i), .056, ball(.02 - k * .003, 9), GOLD, { ...M, scale: [1.25, .22, .2], rot: .3 * i }); }); A.place(A.torso, 1.378, d(50), .058, ball(.0105, 10), trim, S);
    // col mouton, foulard de soie noué
    A.collar(CREAM, { y: 1.47, rx: .128, rz: .108, z: -.04, r: .044, tilt: .32, open: .72, flat: .9, bumps: 12 }); both((s, i) => A.lock(Array.from({ length: 7 }, (_, k) => A.torso.at(1.472 - k * .027, d((42 - k * 3.6) * i), .052)), [.03, .038, .038, .034, .027, .008], CREAM, { bone: "Spine2", n: 12, m: 30, flat: .62, k0: 1 }));
    A.collar(trim, { y: 1.508, rx: .074, rz: .07, r: .019, tilt: .14, ...S }); A.collar("#b9e4ff", { y: 1.487, rx: .084, rz: .078, r: .015, tilt: .2, ...S }); A.place(A.torso, 1.462, d(6), .034, ball(.021, 12), trim, { ...S, scale: [1.1, .9, .8] }); for (const [x, y, k] of [[.045, 1.33, trim], [-.012, 1.355, "#b9e4ff"]]) A.lock([[.012, 1.46, .128], [mix(.012, x, .6), 1.41, .152], [x, y, .15]], [.01, .021, .026], k, { bone: "Spine2", n: 9, m: 12, flat: .28, ...S });
    // banane caramel, côtés courts, lunettes d'aviateur remontées
    skull(A, m, dark, { lim1: line([[0, .25], [.2, .27], [.36, .4], [.45, .56], [.5, .57], [.57, .47], [.72, .6], [1, .68]]), lift: .03, taper: .08, ripple: 0, nu: 56, nv: 16 }); [-3, -2, -1, 0, 1, 2, 3].forEach((x, k) => hl(A, [[x * .022, oy + .098, .124 - Math.abs(x) * .006], [x * .026, oy + .15, .15 - Math.abs(x) * .008], [x * .028 + .008, oy + .205 - Math.abs(x) * .012, .1], [x * .03 + .006, oy + .178 - Math.abs(x) * .012, .01], [x * .028, oy + .12, -.085], [x * .02, oy + .03, -.146]], [.014, .024, .03, .028, .021, .004], k % 2 ? "#cd8238" : hair, { n: 9, m: 24, flat: .8 }));
    freckle(A, oy, "#c98658"); H(A, ring(.011, .0032, 16), GOLD, .156, oy - .038, .012, { ry: PI / 2, ...M }); H(A, ring(.011, .0032, 16), GOLD, .157, oy - .02, .008, { ry: PI / 2, ...M });
    A.shoes({ c: shoe, sole: CREAM, trim: dark, toe: "#7a4526", laces: trim, size: 1.03, high: .042, wide: 1.06 });
  } },
};
function freckle(A, oy, c) { both((s, i) => { for (const [x, y, z] of [[.062, -.02, .137], [.077, -.026, .129], [.07, -.036, .131], [.05, -.03, .141]]) H(A, ball(.0045, 6), c, x * i, oy + y, z, { scale: [1, 1, .5] }); }); }

// ---------- Fiches du casier ----------
const C = { medium: "#46b6ff", hard: "#a26bff", epic: "#ffa040", super: "#ffe600" };
export const DEFILE_SKINS = [
  ["s1_comtesse", "Comtesse Réglisse", "super", true], ["s1_albatre", "Albâtre", "super", false],
  ["s1_vesper", "Maestro Vesper", "epic", true], ["s1_dolores", "Dolorès Grenadine", "epic", true], ["s1_paloma", "Paloma Soleil", "epic", false],
  ["s1_isidore", "Isidore Damier", "hard", true], ["s1_cassis", "Cassis", "hard", true], ["s1_jules", "Jules Caramel", "hard", false],
].map(([id, name, rar, sold]) => ({ id, name, rar: C[rar], ...(sold ? { shop: true } : { quest: true }), model: id, season: 1, wave: 1, cols: [M8[id].chest.col, M8[id].trim, M8[id].pelvis.col] }));

// Outils partagés avec la collection « Grande parade » (sugarParade.js).
export { fade, trail, even, cells, bands, grid, cloth, ruffle, cover, pleats, drop, skull, cord, freckle };
