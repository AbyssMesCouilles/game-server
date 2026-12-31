// Vague 3, lot « tenues-c » : « Grand Orchestre ». Quatre instruments devenus des personnes.
// Mêmes repères et mêmes outils que sugarParade.js. Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Contrôle du lot : LOT=tenues-c node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
import * as T from "three";
import { TAU, MATS, curve, ss, mix, bell, shade, blendColor } from "../body.js";
import { line } from "../oldBodies.js";
import { d, both, legs, arms, body, ball, ring, lat, H, hl, belt, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
import { fade, trail, even, cells, bands, grid, cloth, cover, skull, cord, drop } from "../sugarDefile.js";

// ===== GABARIT (posé par le socle) ===================================================================================
import * as PROVISOIRE from "../sugarAtelierTenues.js";
const provisoireFiche = (coat, pants) => PROVISOIRE.fiche({ skin: "#f2c39f", coat, pants, shoe: "#3a2c34", trim: "#ffffff", face: { eyes: "#3f5f80", brow: "#5a3a2a", hair: "#5a3a2a", mouth: "#9a4a40" } });
const provisoireCoupe = morph => ({ morph, make(A, c) {
  PROVISOIRE.legs(A, [[-.1, .012, c.pants], [2.02, .014]]); PROVISOIRE.body(A, { pants: c.pants, top: c.coat, skin: c.skin });
  PROVISOIRE.arms(A, [[-.2, .02, c.coat], [1.62, .024], [1.62, 0, c.skin], [2, 0]]); A.shoes({ c: c.shoe, sole: "#ffffff" });
} });
// ===== fin du gabarit ================================================================================================

const PI = Math.PI, sin = Math.sin, cos = Math.cos, V = { mat: "vinyle" }, M = { mat: "metal" };
const AMBRE = "#f0a23c", ACAJOU = "#8a3a1c", BRUN = "#3a1710", EBENE = "#1a1217", IVOIRE = "#fff1d8", ERABLE = "#ffefcc", LAITON = "#f0b840", ACIER = "#e6ebf4", ROSE = "#ff7fae";

// ---------- Lutherie ----------
/** Reteint, point par point, tout ce que fait() vient d'ajouter à une matière : f([x, y, z], couleur). */
const teindre = (A, mat, fait, f) => { const L = A.lot(mat), n = L.pos.length / 3, c = new T.Color(); fait(); for (let i = n; i < L.pos.length / 3; i++) { c.setRGB(L.col[i * 3], L.col[i * 3 + 1], L.col[i * 3 + 2]); f([L.pos[i * 3], L.pos[i * 3 + 1], L.pos[i * 3 + 2]], c); L.col[i * 3] = c.r; L.col[i * 3 + 1] = c.g; L.col[i * 3 + 2] = c.b; } };
/** Angle où une surface at(y, a) passe à la distance x du milieu. */
const angle = (at, y, x) => { let lo = 0, hi = PI / 2; const X = Math.abs(x); for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (Math.abs(at(y, m, 0)[0]) < X) lo = m; else hi = m; } return Math.sign(x) * (lo + hi) / 2; };
/** Surface du buste gardée en mémoire pendant la couture : même point, même normale, sans refaire le calcul. */
const memoire = S => { const K = new Map(); return (y, a, out) => { const k = Math.round(y * 1e5) * 1e6 + Math.round(a * 1e5); let r = K.get(k); if (!r) K.set(k, r = { p: S.point(y, a), n: null }); if (!out) return [...r.p]; r.n ||= S.normal(y, a); return [r.p[0] + r.n[0] * out, r.p[1] + r.n[1] * out, r.p[2] + r.n[2] * out]; }; };
/** Contour fermé et symétrique, à pas réguliers, à partir de sa moitié [[y, angle], …] : n points par côté. */
const tour = (demi, at, n) => { const P = demi.map(([y, a]) => new T.Vector3(...at(y, a, 0))), L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1])); let k = 0; const D = Array.from({ length: n + 1 }, (_, j) => { const l = L[L.length - 1] * j / n; while (k < L.length - 2 && L[k + 1] < l) k++; const t = (l - L[k]) / (L[k + 1] - L[k] || 1); return [mix(demi[k][0], demi[k + 1][0], t), mix(demi[k][1], demi[k + 1][1], t)]; }); return [...D, ...D.slice(0, -1).reverse().map(([y, a]) => [y, -a])]; };
/** Chemin [[y, angle], …] déplacé de k mètres vers le milieu de la surface (filet parallèle à un bord). */
const rentre = (at, path, k) => path.map(([y, a], i) => {
  const D = (Y, X) => new T.Vector3(...at(Y, X, 0)), p = D(y, a), [y0, a0] = path[Math.max(0, i - 1)], [y1, a1] = path[Math.min(path.length - 1, i + 1)], t = D(y1, a1).sub(D(y0, a0)).normalize(), u = D(y + .002, a).sub(p).divideScalar(.002), v = D(y, a + .02).sub(p).divideScalar(.02);
  const b = t.clone().cross(new T.Vector3().crossVectors(u, v)).normalize().multiplyScalar(k), uu = u.dot(u), uv = u.dot(v), vv = v.dot(v), bu = b.dot(u), bv = b.dot(v), q = uu * vv - uv * uv || 1; return [y + (bu * vv - bv * uv) / q, a + (bv * uu - bu * uv) / q];
});
/** Filet ou découpe posé sur une surface at(y, a, dehors), le long de [[y, angle], …]. w : largeur (nombre ou fonction de 0 à 1). */
const filet = (A, at, path, w, c, out, { th = .002, n = path.length - 1, mat = "vinyle", weight } = {}) => {
  const P = path.map(([y, a]) => new T.Vector3(...at(y, a, out))), N = path.map(([y, a]) => { const p = new T.Vector3(...at(y, a, 0)), q = new T.Vector3(...at(y, a, .01)); return q.sub(p).normalize(); }), B = P.map((p, i) => new T.Vector3().subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize().cross(N[i]).normalize());
  A.solid(O, sheet((u, v) => { const x = u * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), k = x - i, W = (typeof w === "function" ? w(u) : w) * (v - .5); const g = j => { const p = P[j], b = B[j]; return [p.x + b.x * W, p.y + b.y * W, p.z + b.z * W]; }, r = g(i), s = g(i + 1); return [mix(r[0], s[0], k), mix(r[1], s[1], k), mix(r[2], s[2], k)]; }, n, 1, { th }), c, 0, 0, 0, 0, 0, 0, { weight, mat });
};

/** Fiches : couleurs et tête. */
export const FICHES = {
  s1_violoncelle: fiche({ skin: "#f3d2c0", coat: AMBRE, pants: BRUN, shoe: EBENE, trim: IVOIRE, face: { eyes: "#b8631a", brow: "#17131c", hair: "#1b151f", mouth: "#a8323a", angry: .12, calotte: false } }),
  s1_helicon: provisoireFiche("#c9762c", "#ffa040"),
  s1_musette: provisoireFiche("#c9762c", "#a26bff"),
  s1_potard: provisoireFiche("#c9762c", "#ffa040"),
};

/** Coupes. */
export const COUPES = {
  // Femme-violoncelle : table d'épicéa devant, fond d'érable ondé derrière, éclisses sur les flancs, quatre cordes, chignon en volute.
  s1_violoncelle: { morph: "femme", nails: "#a8323a", spec: { bust: .022, waist: 1, hips: 1.04, shoulder: 16.8 }, make(A, c, m) {
    const { skin, shoe } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, W = trail(A, .85), peau = memoire(B);
    // la caisse : épaules rondes, taille en échancrure, hanches rondes, puis la jupe file droit jusqu'au sol
    const galbe = (y, a) => { const s = sin(a) ** 2; return (.026 + .032 * s) * bell(y - .87, y > .87 ? .085 : .13) + .014 * (1 - s) * bell(y - .68, .08) - (.004 + .02 * s) * bell(y - .4, .14) + .085 * ss(.36, .03, y) ** 1.5; };
    const at = (y, a, out) => { const p = peau(Math.max(.955, y), a, out), l = Math.hypot(p[0], p[2]) || 1, r = y > 1.13 ? 0 : galbe(y, a); return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; };
    legs(A, [[-.1, -.004, BRUN], [.15, -.012], [1.5, -.012], [1.75, 0], [2.02, .003]], { fold: 0, n: 14, step: .05 });
    teindre(A, "vinyle", () => arms(A, [[-.2, .006, BRUN], [0, .015], [.3, .014], [.62, .007], [1, .006], [1.84, .008], [1.84, .011, IVOIRE], [1.862, .011], [1.862, .012, EBENE], [1.9, .012], [1.9, 0, skin], [2, 0]], { ...V, fold: .001 }), (p, k) => { if (k.r < .2 && k.r > .02) k.lerp(new T.Color(ACAJOU), .85 * ss(1.38, 1.0, p[1])); });
    A.wrap(B, [[.868, -.008, BRUN], [.99, -.008], [1.06, .004], [1.44, .008], [1.474, .007], [1.474, .0095, IVOIRE], [1.482, .009], [1.482, 0, skin], [1.62, 0]], { ...V, cap0: true, fold: 0 });
    // éclisses et jupe : érable ondé très sombre, qui rougit vers le bas
    const JUPE = [[.0, "#2a100b"], [.4, "#2a100b"], [.66, "#5a2112"], [.88, "#7a3218"], [.955, "#3f180d"], [.955, EBENE], [.968, EBENE], [.968, IVOIRE], [.98, IVOIRE], [.98, EBENE], [1, EBENE]];
    A.solid(O, grid((u, v) => at(mix(1.09, .03 + .02 * (1 + cos(u * TAU)) / 2, v), u * TAU, .007), even(42), bands(JUPE, 27), (i, k, u, v) => { const q = new T.Color(k); if (v > .954) return q; const c = cos(u * TAU); return q.lerp(new T.Color("#b45a22"), .55 * c * c * bell(v - .8, .16)).multiplyScalar(1 + .24 * sin(v * 88 + 2.4 * Math.abs(sin(u * TAU)))); }, .003), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: W, ...V });
    // table et fond : même contour, avec les coins et les échancrures
    const BORD = curve([[.6, .02], [.606, .34], [.625, .62], [.66, .9], [.71, 1.14], [.78, 1.32], [.87, 1.42], [.96, 1.42], [1.02, 1.4], [1.045, 1.5], [1.062, 1.34], [1.09, 1.12], [1.14, .98], [1.19, .98], [1.225, 1.1], [1.245, 1.34], [1.262, 1.46], [1.285, 1.33], [1.33, 1.26], [1.375, 1.12], [1.405, .94], [1.425, .72], [1.438, .42], [1.442, .02]]);
    const coin = y => .013 * (bell(y - 1.045, .012) + bell(y - 1.262, .012)), YS = [...Array.from({ length: 7 }, (_, i) => .6 + .08 * (i / 7) ** 1.7), ...Array.from({ length: 34 }, (_, i) => .68 + i * .0207), ...[1.034, 1.045, 1.062, 1.07, 1.078, 1.086, 1.1, 1.215, 1.235, 1.262, 1.27, 1.278, 1.296], ...Array.from({ length: 9 }, (_, i) => 1.442 - .058 * ((8 - i) / 8) ** 1.7)].sort((a, b) => a - b);
    for (const dos of [0, 1]) {
      const pan = (y, a, out) => { const e = Math.abs(a) / Math.max(.05, BORD(y)[0]); return at(y, dos ? PI - a : a, out + coin(y) * ss(.7, 1, e)); }, rows = dos ? [...YS, ...Array.from({ length: 34 }, (_, i) => .69 + i * .0207)].sort((a, b) => a - b) : YS;
      A.solid(O, sheet((u, v) => { const y = rows[Math.round(v * (rows.length - 1))], a = (u * 2 - 1) * BORD(y)[0]; return pan(y, dos ? -a : a, .0185); }, dos ? 16 : 22, rows.length - 1, { th: .007, tint: (u, v) => {
        const y = rows[Math.round(v * (rows.length - 1))], x = Math.abs(u * 2 - 1), e = Math.max(x ** 1.5, 1 - ss(0, .16, y - .6), ss(1.34, 1.442, y) * .9);
        const k = new T.Color(fade(["#ffc267", "#fbb14a", AMBRE, "#c9681f", ACAJOU, BRUN], e)); return dos ? k.multiplyScalar(.86 + .2 * sin(y * 172 + x * 5 + .8 * sin(y * 41))) : k.multiplyScalar(.965 + .05 * cos((u - .5) * 13 * TAU));
      } }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: W, ...V });
      const tourC = tour([...Array(161).keys()].map(i => { const y = .6 + .842 * (1 - cos(i / 160 * PI)) / 2; return [y, BORD(y)[0]]; }), pan, 48);
      A.lock(tourC.map(([y, a]) => pan(y, a, .016)), [.0064, .0064], "#2a100b", { n: 5, m: 108, k0: 1, wind: 0, weight: W, ...V });
      filet(A, pan, rentre(pan, tourC, .0175), .0045, EBENE, .021, { weight: W }); filet(A, pan, rentre(pan, tourC, .0225), .0045, IVOIRE, .0213, { weight: W });
    }
    // ouïes : deux « f » bien noirs, œil en haut côté cordes, œil en bas côté hanche
    const F = new T.CatmullRomCurve3([[.021, .064], [.022, .078], [.012, .087], [.003, .074], [.0005, .04], [0, 0], [-.0005, -.04], [-.003, -.074], [-.012, -.087], [-.022, -.078], [-.021, -.064]].map(([x, y]) => new T.Vector3(x + y * .1, y, 0)), false, "centripetal").getPoints(40);
    both((s, i) => { const pose = (x, y) => [1.058 + y, angle(at, 1.058 + y, i * (.083 - x))];
      filet(A, at, F.map(p => pose(p.x, p.y)), t => .0035 + .0105 * bell(t - .5, .2), "#0c0709", .0212, { weight: W });
      for (const [x, y, r] of [[.0235, .058, .0072], [-.0235, -.058, .0088]]) { const [Y, a] = pose(x, y), p = at(Y, a, .0203); A.solid(O, new T.CylinderGeometry(r, r, .002, 18).rotateX(PI / 2).rotateY(a), "#0c0709", ...p, 0, 0, 0, { weight: W, ...V }); }
      filet(A, at, [pose(-.0105, .001), pose(.0105, -.001)], .0032, "#0c0709", .0212, { weight: W, n: 2 }); });
    // touche, chevalet, cordier : tout suit la même ligne de cordes
    const nu = (y, x) => at(y, angle(at, y, x), 0)[2], face = (y, x) => at(y, angle(at, y, x), .0185)[2], noeuds = [1.13, 1.23, 1.33, 1.45].map(y => [y, B.weight([0, y, .1], y)]), tige = p => { const y = p[1]; if (y <= 1.13 || y >= 1.45) return B.weight([0, y, p[2]], y); const i = noeuds.findIndex(x => x[0] > y) - 1, k = (y - noeuds[i][0]) / (noeuds[i + 1][0] - noeuds[i][0]), w = new Map(noeuds[i][1].map(([b, x]) => [b, x * (1 - k)])); for (const [b, x] of noeuds[i + 1][1]) w.set(b, (w.get(b) || 0) + x * k); return [...w].filter(x => x[1] > .004); }, TZ = curve([[1.19, face(1.2, .02) + .02], [1.26, face(1.27, .028) + .015], [1.33, face(1.33, .028) + .012], [1.4, face(1.4, .026) + .011], [1.455, nu(1.455, .02) + .02], [1.492, nu(1.492, .012) + .017]]), LT = y => mix(.031, .0215, ss(1.19, 1.49, y));
    A.solid(O, sheet((u, v) => { const y = mix(1.19, 1.492, v), x = (u * 2 - 1); return [x * LT(y), y - .006 * x * x * (1 - v), TZ(y)[0] - .0075 * x * x]; }, 10, 16, { th: .011 }), EBENE, 0, 0, 0, 0, 0, 0, { weight: tige, ...V });
    A.band(B, 1.505, IVOIRE, { w: .024, h: .006, out: .002, ...V }); A.band(B, 1.488, EBENE, { w: .008, h: .005, out: .002, ...V });
    const yP = 1.094, zP = face(yP - .012, .04) + .002, haut = zP + .026, S0 = new T.Shape(); S0.moveTo(-.047, 0); S0.lineTo(-.047, .006); S0.bezierCurveTo(-.03, .008, -.034, .016, -.043, .024); S0.bezierCurveTo(-.05, .032, -.04, .044, -.031, .046); S0.quadraticCurveTo(0, .062, .031, .046); S0.bezierCurveTo(.04, .044, .05, .032, .043, .024); S0.bezierCurveTo(.034, .016, .03, .008, .047, .006); S0.lineTo(.047, 0); S0.lineTo(.024, 0); S0.bezierCurveTo(.02, .013, -.02, .013, -.024, 0); S0.closePath();
    const ombre = S0.clone(); A.solid(O, new T.ExtrudeGeometry(ombre, { depth: .003, bevelEnabled: true, bevelThickness: .001, bevelSize: .0045, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -.007).rotateX(.5), BRUN, 0, yP - .026, zP, 0, 0, 0, { weight: () => tige([0, yP, 0]), ...V });
    const coeur = new T.Path(); coeur.moveTo(0, .021); coeur.bezierCurveTo(-.014, .03, -.01, .043, 0, .036); coeur.bezierCurveTo(.01, .043, .014, .03, 0, .021); S0.holes.push(coeur); both((s, i) => { const o = new T.Path(); o.absellipse(i * .026, .031, .0065, .0075, 0, TAU); S0.holes.push(o); });
    A.solid(O, new T.ExtrudeGeometry(S0, { depth: .006, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelSegments: 1, curveSegments: 9 }).translate(0, 0, -.003).rotateX(.5), ERABLE, 0, yP - .026, zP, 0, 0, 0, { weight: () => tige([0, yP, 0]), ...V });
    const yT = 1.012, yB = .665, CZ = y => face(y, .018) + .013 + .006 * ss(yB, yT, y);
    A.solid(O, sheet((u, v) => { const y = mix(yB, yT, v), x = u * 2 - 1, w = mix(.0125, .031, v ** .8) * (1 - .25 * ss(.95, 1, v)); return [x * w, y + .004 * (1 - x * x) * v, CZ(y) - .009 * x * x]; }, 12, 22, { th: .01 }), EBENE, 0, 0, 0, 0, 0, 0, { weight: p => W([0, p[1], p[2]]), ...V });
    A.solid(O, ball(.011, 14), IVOIRE, 0, yB - .022, face(yB - .022, .0) + .006, 0, 0, 0, { scale: [1, 1, .7], weight: W, ...V }); A.lock([[-.006, yB + .012, CZ(yB) - .002], [0, yB - .03, face(yB - .03, 0) + .006], [.006, yB + .012, CZ(yB) - .002]], [.0022, .0022], EBENE, { n: 6, m: 14, weight: W, k0: 1, wind: 0 });
    for (let k = 0; k < 4; k++) {
      const t = k / 3 * 2 - 1, X = y => t * (y > yP ? mix(.0275, .013, ss(yP, 1.49, y)) : mix(.0205, .0275, ss(yT, yP, y))), r = .0021 - .0003 * k, L = [[1.503, TZ(1.492)[0] - .003 * t * t], [1.47, TZ(1.47)[0] + .003], [1.38, TZ(1.38)[0] + .0035], [1.28, TZ(1.28)[0] + .004], [1.2, TZ(1.2)[0] + .0045], [yP + .028, haut - .0028 * t * t + .001], [yP + .014, haut - .002 - .0028 * t * t], [yT - .01, CZ(yT) + .003 - .004 * t * t]];
      A.lock(L.map(([y, z]) => [X(y), y, z]), [r, r], k < 2 ? "#f4f6fb" : "#ffe9b0", { n: 5, m: 27, k0: 1, wind: 0, weight: p => (p[1] > 1.03 ? tige(p) : W([0, p[1], p[2]])), ...M });
      A.solid(O, ball(.0052, 10), LAITON, X(yT), yT - .014, CZ(yT) + .004 - .004 * t * t, 0, 0, 0, { weight: W([0, yT, .1]), ...M });
    }
    // coiffure : bandeaux tirés, cheviller et volute à deux tours, quatre chevilles d'ébène
    skull(A, m, hair, { lim1: line([[0, .235], [.3, .43], [.47, .61], [.6, .63], [1, .71]]), lift: a => .05 + .012 * bell(Math.abs(a) - .5, .35), ripple: 0, nu: 48, taper: .045, ...V });
    const ZC = -.035, YC = oy + .283, tours = 2.15 * TAU, spire = []; for (let i = 0; i <= 14; i++) { const t = i / 14; spire.push({ y: mix(oy + .1, YC - .01, t), z: mix(-.085, ZC - .072, ss(0, 1, t)) - .012 * sin(t * PI), r: mix(.05, .026, ss(0, .75, t)), x: mix(.062, .034, ss(0, .8, t)) }); }
    for (let i = 1; i <= 62; i++) { const t = i / 62, g = -PI / 2 + t * tours, R = .072 * (1 - t) ** .82 + .0165 * t; spire.push({ y: YC + cos(g) * R, z: ZC + sin(g) * R, r: mix(.026, .0115, t ** .7), x: mix(.034, .06, t ** .8) }); }
    const Q = spire.map((p, i) => { const a = spire[Math.max(0, i - 1)], b = spire[Math.min(spire.length - 1, i + 1)], l = Math.hypot(b.y - a.y, b.z - a.z) || 1, ny = (b.z - a.z) / l, nz = -(b.y - a.y) / l, h = A.at("Head"); return { c: fade([hair, hair, "#3a1710", "#6b2915", ACAJOU, "#b4551d", "#d97e28", AMBRE], ss(.02, .8, i / (spire.length - 1))), k: .8 + .2 * ss(0, 10, i), p: Array.from({ length: 22 }, (_, j) => { const q = j / 22 * TAU, X = Math.sign(cos(q)) * Math.abs(cos(q)) ** .62 * p.x, N = Math.sign(sin(q)) * Math.abs(sin(q)) ** .7 * p.r * (1 - .13 * bell(X / p.x, .16) - .09 * bell(Math.abs(X / p.x) - .6, .1)); return [h.x + X, h.y + p.y + ny * N, h.z + p.z + nz * N]; }) }; });
    A.loft(Q, { mat: "vinyle", flip: "auto", cap0: true, cap1: true, weight: [["Head", 1]] });
    both((s, i) => { hl(A, spire.map(p => { return [i * p.x * .97, p.y, p.z]; }).map((p, j) => { const q = Q[j].p[i > 0 ? 2 : 9], h = A.at("Head"); return [q[0] - h.x, q[1] - h.y, q[2] - h.z]; }), [.0022, .0032, .003, .0022], LAITON, { n: 5, m: 72, k0: 1, wind: 0, ...M }); H(A, ball(.0125, 14), LAITON, i * .06, YC, ZC, { ...M, scale: [.55, 1, 1] }); [[.172, -.002], [.216, -.004]].forEach(([h, z], k) => { const y = oy + h + (i > 0 ? .014 : 0), zz = -.108 + z - k * .003; H(A, lat([[0, 0], [.0078, 0], [.0066, .045], [.006, .05], [.0105, .053], [.0105, .058], [.007, .061], [.012, .066], [.0185, .075], [.0185, .088], [.011, .096], [0, .097]], 12).scale(1, 1, .55), EBENE, i * .03, y, zz, { rz: -i * PI / 2, ...V }); H(A, ball(.0045, 8), IVOIRE, i * .127, y, zz, V); }); });
    H(A, ring(.047, .005, 34), LAITON, 0, oy + .152, -.1, { rx: PI / 2 - .12, scale: [1.12, 1, .92], ...M });
    both((s, i) => drop(A, i * .15, oy - .05, .012, .0115, "#f7ab3e", .022, "vinyle"));
    A.shoes({ c: shoe, sole: EBENE, trim: LAITON, size: .9, high: .03, heel: .02, ...V }); both(s => { const f = A.at(s + "Foot"); A.solid(s + "Foot", lat([[0, 0], [.004, 0], [.0055, .03], [.013, .06], [0, .062]], 12), ACIER, 0, .008 - f.y, -.05, 0, 0, 0, M); });
  } },
  s1_helicon: provisoireCoupe("fort"),
  s1_musette: provisoireCoupe("femme"),
  s1_potard: provisoireCoupe("homme"),
};

/** Casier : identifiant, nom, rareté, vendue en boutique (true) ou gagnée par quête (false). Lignes DÉFINITIVES, posées par le socle : n'y touche pas. */
export const CASIER = [
  ["s1_violoncelle", "Dame Violoncelle", "super", true],
  ["s1_helicon", "Major Hélicon", "epic", false],
  ["s1_musette", "Mademoiselle Musette", "hard", true],
  ["s1_potard", "Potard", "epic", true],
];

/** Attitude du salon : s1_x: ["mannequin", { m: 1, ex: "cool" }] (nom d'une attitude de lobbyAttitudes.js, puis ses touches).
 *  Deux tenues ne peuvent pas avoir la même attitude avec les mêmes touches (test/corps.test.cjs). */
export const ATTITUDES = {
  s1_violoncelle: ["mannequin", { ex: "serein", lk: .08, sw: .07, h: [.05, -.3], roll: .06 }],
  s1_helicon: ["lunettes", { lk: .310 }],
  s1_musette: ["mannequin", { lk: .311 }],
  s1_potard: ["magazine", { lk: .312 }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_violoncelle: "longue",
};
