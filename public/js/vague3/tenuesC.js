// Vague 3, lot « tenues-c » : « Grand Orchestre ». Quatre instruments devenus des personnes.
// Mêmes repères et mêmes outils que sugarParade.js. Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Contrôle du lot : LOT=tenues-c node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
import * as T from "three";
import { TAU, MATS, curve, ss, mix, bell, shade, blendColor } from "../body.js";
import { line } from "../oldBodies.js";
import { d, both, legs, arms, body, ball, ring, lat, H, hl, belt, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
import { fade, trail, even, cells, bands, grid, cloth, cover, skull, cord, drop } from "../sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, V = { mat: "vinyle" }, M = { mat: "metal" };
// « vernis » : la laque de la Violoncelle, assez douce pour qu'une étoffe tendue par la marche ne renvoie pas le ciel en blanc.
Object.assign(MATS, { vernis: { roughness: .34, metalness: .04 }, led: { roughness: .35, metalness: 0, emissive: "#ffffff", emissiveIntensity: .1 } });
const AMBRE = "#f0a23c", ACAJOU = "#8a3a1c", BRUN = "#3a1710", EBENE = "#1a1217", IVOIRE = "#fff1d8", ERABLE = "#ffefcc", LAITON = "#f0b840", ACIER = "#e6ebf4", ROSE = "#ff7fae", CREME = "#fff1de", NACRE = "#fbf3ff";

// ---------- Lutherie ----------
/** Reteint, point par point, tout ce que fait() vient d'ajouter à une matière : f([x, y, z], couleur). */
const teindre = (A, mat, fait, f) => { const L = A.lot(mat), n = L.pos.length / 3, c = new T.Color(); fait(); for (let i = n; i < L.pos.length / 3; i++) { c.setRGB(L.col[i * 3], L.col[i * 3 + 1], L.col[i * 3 + 2]); f([L.pos[i * 3], L.pos[i * 3 + 1], L.pos[i * 3 + 2]], c); L.col[i * 3] = c.r; L.col[i * 3 + 1] = c.g; L.col[i * 3 + 2] = c.b; } };
/** Angle où une surface at(y, a) passe à la distance x du milieu. */
const angle = (at, y, x) => { const X = Math.abs(x), F = a => Math.abs(at(y, a, 0)[0]) - X, W = F(PI / 2) + X; if (X < 1e-6) return 0; if (X >= W) return Math.sign(x) * PI / 2; let b = Math.asin(X / W), a = b * .9, fa = F(a), fb = F(b); for (let i = 0; i < 4 && Math.abs(fb) > 2e-5 && Math.abs(fb - fa) > 1e-9; i++) { const c = Math.min(PI / 2, Math.max(0, b - fb * (b - a) / (fb - fa))); a = b; fa = fb; b = c; fb = F(b); } return Math.sign(x) * b; };
/** Surface du buste gardée en mémoire pendant la couture : le côté droit est le miroir du gauche, chaque point ne se calcule qu'une fois. */
const memoire = S => { const K = new Map(); return (y, a, out) => { let b = a - TAU * Math.round(a / TAU); const i = b < 0 ? -1 : 1; b *= i; const k = Math.round(y * 1e5) * 1e6 + Math.round(b * 1e5); let r = K.get(k); if (!r) K.set(k, r = { p: S.point(y, b), n: null }); if (!out) return [r.p[0] * i, r.p[1], r.p[2]]; r.n ||= S.normal(y, b); return [(r.p[0] + r.n[0] * out) * i, r.p[1] + r.n[1] * out, r.p[2] + r.n[2] * out]; }; };
/** Poids d'une pièce rigide posée sur le buste : elle suit la colonne, jamais les bras. */
const sansBras = B => p => { const W = new Map(); for (const [b, x] of B.weight(p, Math.min(1.47, p[1]))) { const n = /Arm|Shoulder/.test(b) ? "Spine2" : b; W.set(n, (W.get(n) || 0) + x); } return [...W]; };
/** Poids d'une jupe à cadre rigide : en haut chaque côté suit sa cuisse ; en bas les deux jambes se partagent tout le tour (raide : part propre à chaque côté),
 *  si bien que le cadre monte et descend d'une seule pièce au lieu de se casser en pointe entre les genoux. */
const cloche = (A, { haut = .62, bas = .39, large = .15, raide = .34, mollet = .6, fin = .045 } = {}) => { const hy = A.at("LeftUpLeg").y, ky = A.at("LeftLeg").y; return p => {
  if (p[1] > 1.03) return A.torso.weight(p, p[1]);
  const t = ss(haut, bas, p[1]), w = mix(fin, large, t), l = .5 + (ss(-w, w, p[0]) - .5) * mix(1, raide, t), h = ss(-.055, .1, hy - p[1]) * .97, q = ss(ky - .04, ky - .2, p[1]) * mollet;
  const L = [["Hips", 1 - h], ["LeftUpLeg", h * l * (1 - q)], ["RightUpLeg", h * (1 - l) * (1 - q)], ["LeftLeg", h * l * q], ["RightLeg", h * (1 - l) * q]].filter(x => x[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4), S = L.reduce((a, x) => a + x[1], 0);
  return L.map(([b, x]) => [b, x / S]); }; };
/** Décale vers la gauche, sur le devant, le partage d'une jupe entre les deux jambes : accroupie, c'est toujours la cuisse droite qui se lève, et le devant la suit. */
const devant = (W, k, bas = -1) => p => W([p[0] - k * ss(-.02, .1, p[2]) * ss(1.0, .86, p[1]) * ss(bas, bas + .15, p[1]), p[1], p[2]]);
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

/** Boule de barbe à papa : une sphère irrégulière, tout en petites bosses. */
const barbe = (r, g = 0) => { const G = new T.SphereGeometry(1, 17, 12), p = G.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = r * (1 + .075 * sin(v.x * 5 + g) * cos(v.y * 4.4 + g * 2) + .05 * sin(v.z * 5.6 + v.y * 3 + g * 3)); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } G.computeVertexNormals(); return G; };

/** Boîtier plat posé contre le buste, face tournée vers l'angle a, demi-largeur L, de la hauteur Y0 à Y1 : il épouse la courbure en l'adoucissant.
 *  Renvoie pos(u, y, z) et pose(u, y, z, forme, couleur) pour y visser touches, boutons et pads. ep : épaisseur du tissu dessous ; bombe : cintrage ; bloc : de 0 (elle suit le buste) à 1 (d'un seul tenant, elle ne se tord plus). */
const platine = (A, peau, a, L, Y0, Y1, { ep = () => .016, E = [-.3, -.15, 0, .15, .3], bombe = 0, plat = .55, bloc = 0, bord = "#1b161f", fond = bord } = {}) => {
  const os = sansBras(A.torso), W0 = os([0, (Y0 + Y1) / 2, .1]), dur = bloc ? p => { const W = new Map(W0.map(([b, k]) => [b, k * bloc])); for (const [b, k] of os(p)) W.set(b, (W.get(b) || 0) + k * (1 - bloc)); return [...W]; } : os, n = [sin(a), cos(a)], x = [cos(a), -sin(a)], ys = [0, .25, .5, .75, 1].map(t => mix(Y0, Y1, t)), D = ys.map(y => Math.max(...E.map(e => { const p = peau(y, a + e, ep(y)); return p[0] * n[0] + p[2] * n[1] + bombe * (p[0] * x[0] + p[2] * x[1]) ** 2; }))), Q = ys.map(y => { const p = peau(y, a, 0); return p[0] * x[0] + p[2] * x[1]; }), K = curve(ys.map((y, k) => [y, mix(D[k], mix(D[0], D[4], k / 4), plat) + .004 + .006 * bloc, mix(Q[k], (Q[0] + Q[4]) / 2, .5)]));
  const pos = (u, y, z) => { const [e, q] = K(y), h = e + z - bombe * u * u; return [n[0] * h + x[0] * (q + u), y, n[1] * h + x[1] * (q + u)]; }, pente = y => Math.atan2(K(y + .01)[0] - K(y - .01)[0], .02);
  const coupe = [[-1, -.05], [-1, .002], [-1, .002], [-.93, .006], [-.86, .006], [-.86, .003], [0, .003], [.86, .003], [.86, .006], [.93, .006], [1, .002], [1, .002], [1, -.05]];
  A.solid(O, voile((u, v) => { const [k, z] = coupe[Math.round(u * 12)]; return pos(-k * L, mix(Y1 + .006, Y0 - .006, v), z); }, 12, even(12), (k, u) => (u > .4 && u < .6 ? fond : bord)), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: dur, ...V });
  return { pos, pente, dur, pose: (u, y, z, geo, col, o = V) => A.solid(O, geo.rotateX(-pente(y)).rotateY(a + Math.atan(2 * bombe * u)), col, ...pos(u, y, z), 0, 0, 0, { weight: dur, ...o }) };
};
/** Voile à une seule face : rangées V = [[v, clé], …] ; une rangée répétée donne une arête vive et un changement net de couleur. */
const voile = (f, nu, V, tint) => { const P = [], C = [], I = [], w = nu + 1, c = new T.Color(); V.forEach(([v, k], j) => { for (let i = 0; i < w; i++) { P.push(...f(i / nu, v, k)); c.set(tint(k, i / nu, v)); C.push(c.r, c.g, c.b); if (j && i && V[j - 1][0] !== v) { const a = (j - 1) * w + i - 1, b = j * w + i - 1; I.push(a, a + 1, b, a + 1, b + 1, b); } } }); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };

/** Referme une étoffe cousue en rond : même normale des deux côtés de la couture, plus de trait dans la lumière. */
const soude = g => { const p = g.attributes.position, n = g.attributes.normal, K = new Map(), q = new T.Vector3(), v = new T.Vector3(); for (let i = 0; i < p.count; i++) { const e = x => Math.round(x * 2e4) + 5e4, k = (e(p.getX(i)) * 1e5 + e(p.getY(i))) * 1e5 + e(p.getZ(i)); (K.get(k) || K.set(k, []).get(k)).push(i); } for (const L of K.values()) { if (L.length < 2) continue; q.fromBufferAttribute(n, L[0]); const M0 = L.filter(i => v.fromBufferAttribute(n, i).dot(q) > .5); q.set(0, 0, 0); for (const i of M0) q.add(v.fromBufferAttribute(n, i)); q.normalize(); for (const i of M0) n.setXYZ(i, q.x, q.y, q.z); } return g; };
/** Chevelure au bord net : la coque reste épaisse jusqu'à la limite, puis plonge d'un coup dans le crâne. lim(a) : [colatitude du bord] en parts de demi-tour. */
const coiffe = (A, m, c, lim, { lift = () => .02, rows = 12, nu = 96, tint = null, o = {} } = {}) => { const r = m.head.a, sy = m.head.sy || 1, T0 = [...Array.from({ length: rows }, (_, i) => [.94 * (i / (rows - 1)) ** .8, 1]), [.972, .9], [.99, .62], [1, .18], [1.004, -1]], P = [], C = [], I = [], w = new T.Color(), N = nu, BORD = Array.from({ length: N }, (_, j) => lim(Math.abs(j / nu * 2 - 1))[0] * PI); T0.forEach(([t, e], i) => { for (let j = 0; j < N; j++) { const a = (j / nu * 2 - 1) * PI, th = BORD[j] * t, k = r * (e < 0 ? .97 : 1 + lift(a, t) * e); P.push(sin(a) * sin(th) * k, cos(th) * k * sy, cos(a) * sin(th) * k); w.set(tint ? tint(a, t) : "#ffffff"); C.push(w.r, w.g, w.b); if (i) { const q = (j + 1) % N, x = (i - 1) * N + j, y = (i - 1) * N + q; I.push(x, x + N, y, y, x + N, y + N); } } }); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); H(A, g, c, 0, m.head.oy || .1, 0, o); };

/** Pad en gomme : galet carré aux coins ronds, face bombée tournée vers +z. */
const gomme = (w, h, t, e = .42, n = 20) => { const P = [], I = [], R = [[1, 0], [1, .6], [.93, .92], [.8, 1]], c = Math.max; for (const [k, z] of R) for (let j = 0; j < n; j++) { const a = (j + .5) / n * TAU, x = sin(a), y = cos(a), q = c(Math.abs(x), Math.abs(y)); P.push(Math.sign(x) * mix(Math.abs(x) / q, Math.abs(x), e) * w / 2 * (1 - (1 - k) * h / c(w, h)), Math.sign(y) * mix(Math.abs(y) / q, Math.abs(y), e) * h / 2 * (1 - (1 - k) * w / c(w, h)), z * t); } P.push(0, 0, t * 1.12); for (let r = 0; r < 3; r++) for (let j = 0; j < n; j++) { const u = (j + 1) % n, A0 = r * n + j, B0 = r * n + u; I.push(A0, A0 + n, B0, B0, A0 + n, B0 + n); } for (let j = 0; j < n; j++) I.push(3 * n + j, 4 * n, 3 * n + (j + 1) % n); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };

/** Fiches : couleurs et tête. */
export const FICHES = {
  s1_violoncelle: fiche({ skin: "#f3d2c0", coat: AMBRE, pants: BRUN, shoe: EBENE, trim: IVOIRE, face: { eyes: "#b8631a", brow: "#17131c", hair: "#1b151f", mouth: "#a8323a", angry: .12, calotte: false } }),
  s1_helicon: fiche({ skin: "#7d4d35", coat: "#17807e", pants: CREME, glove: "#ffffff", shoe: "#1b161f", trim: LAITON, face: { eyes: "#6b3d1e", brow: "#17110f", hair: "#17110f", mouth: "#5b2a24", ears: true, angry: .2, calotte: false } }),
  s1_musette: fiche({ skin: "#eebc98", coat: "#c8102e", pants: "#1b161f", glove: "#1b161f", shoe: "#c8102e", trim: ROSE, face: { eyes: "#3f8f86", brow: "#4f2519", hair: "#7a3b2c", mouth: "#d9707a", ears: true, calotte: false } }),
  s1_potard: fiche({ skin: "#b87850", coat: "#2b2736", pants: CREME, shoe: "#2b2736", trim: "#3fd8d0", face: { eyes: "#6b3f22", brow: "#221820", hair: "#221820", mouth: "#7a3b34", angry: .06, calotte: false } }),
};

/** Coupes. */
export const COUPES = {
  // Femme-violoncelle : table d'épicéa devant, fond d'érable ondé derrière, éclisses sur les flancs, quatre cordes, chignon en volute.
  s1_violoncelle: { morph: "femme", hands: false, spec: { bust: .022, waist: 1, hips: 1.04, shoulder: 16.8, hand: "normal", handSize: .9 }, make(A, c, m) {
    A.hands({ color: c.glove, nails: "#a8323a", fore: false });
    const V = { mat: "vernis" }, { skin, shoe } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, W = devant(trail(A, .85), .045), peau = memoire(B);
    // la caisse : épaules rondes, taille en échancrure, hanches rondes, puis la jupe file droit jusqu'au sol
    const galbe = (y, a) => { const s = sin(a) ** 2; return (.026 + .032 * s) * bell(y - .87, y > .87 ? .085 : .13) + .014 * (1 - s) * bell(y - .68, .08) - (.004 + .02 * s) * bell(y - .4, .14) + .085 * ss(.36, .03, y) ** 1.5; };
    const at = (y, a, out) => { const p = peau(Math.max(.955, y), a, out), l = Math.hypot(p[0], p[2]) || 1, r = y > 1.13 ? 0 : galbe(y, a); return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; };
    legs(A, [[-.1, -.036, BRUN], [.1, -.04], [.8, -.034], [.98, -.022], [1.15, -.024], [1.5, -.02], [1.65, -.008], [1.75, 0], [2.02, .003]], { fold: 0, n: 14, step: .05 });
    teindre(A, "vernis", () => arms(A, [[-.2, .006, BRUN], [0, .015], [.3, .014], [.62, .007], [1, .006], [1.84, .008], [1.84, .011, IVOIRE], [1.862, .011], [1.862, .012, EBENE], [1.9, .012], [1.9, 0, skin], [2, 0]], { ...V, fold: .001 }), (p, k) => { if (k.r < .2 && k.r > .02) k.lerp(new T.Color(ACAJOU), .85 * ss(1.38, 1.0, p[1])); });
    A.wrap(B, [[.868, -.04, BRUN], [.97, -.04], [1.045, .002], [1.06, .004], [1.44, .008], [1.474, .007], [1.474, .0095, IVOIRE], [1.482, .009], [1.482, 0, skin], [1.62, 0]], { ...V, cap0: true, fold: 0 });
    // table et fond : même contour, avec les coins et les échancrures
    const BORD = curve([[.6, .02], [.606, .34], [.625, .62], [.66, .9], [.71, 1.14], [.78, 1.32], [.87, 1.42], [.96, 1.42], [1.02, 1.4], [1.045, 1.5], [1.062, 1.34], [1.09, 1.12], [1.14, .98], [1.19, .98], [1.225, 1.1], [1.245, 1.34], [1.262, 1.46], [1.285, 1.33], [1.33, 1.26], [1.375, 1.12], [1.405, .94], [1.425, .72], [1.438, .42], [1.442, .02]]);
    // éclisses et jupe : érable ondé très sombre, qui rougit vers le bas
    // un filet noir cache le passage de la laque à l'étoffe, à la taille
    const cache = (y, a) => ss(.92, .72, Math.min(Math.abs(a), PI - Math.abs(a)) / Math.max(.05, BORD(y)[0])) * ss(.63, .7, y) * ss(1.09, 1.0, y);
    const JUPE = [[0, EBENE], [.016, EBENE], [.016, "#2a100b"], [.4, "#2a100b"], [.66, "#4e1c0f"], [.88, "#6c2a14"], [.955, "#3f180d"], [.955, EBENE], [.968, EBENE], [.968, IVOIRE], [.98, IVOIRE], [.98, EBENE], [1, EBENE]];
    A.solid(O, soude(grid((u, v) => at(mix(1.09, .03 + .02 * (1 - cos(u * TAU)) / 2, v), (u - .5) * TAU, .007 - .014 * cache(mix(1.09, .03, v), (u - .5) * TAU)), even(40), bands(JUPE, 27), (i, k, u, v) => { const q = new T.Color(k), y = mix(1.09, .03, v), a = (u - .5) * TAU; if (v > .954) return q; const m = ss(.35, .75, cache(y, a)); if (m > .99) return q.set(AMBRE).multiplyScalar(cos(a) < 0 ? .9 : 1); const c = cos(u * TAU); return q.lerp(new T.Color("#b45a22"), .45 * c * c * bell(v - .8, .16)).multiplyScalar(1 + .24 * sin(v * 88 + 2.4 * Math.abs(sin(u * TAU)))); }, .003)), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: W });
    const coin = y => .013 * (bell(y - 1.045, .012) + bell(y - 1.262, .012)), YS = [...Array.from({ length: 7 }, (_, i) => .6 + .08 * (i / 7) ** 1.7), ...Array.from({ length: 34 }, (_, i) => .68 + i * .0207), ...[1.034, 1.045, 1.062, 1.07, 1.078, 1.086, 1.1, 1.215, 1.235, 1.262, 1.27, 1.278, 1.296], ...Array.from({ length: 9 }, (_, i) => 1.442 - .058 * ((8 - i) / 8) ** 1.7)].sort((a, b) => a - b);
    for (const dos of [0, 1]) {
      const pan = (y, a, out) => { const e = Math.abs(a) / Math.max(.05, BORD(y)[0]); return at(y, dos ? PI - a : a, out + coin(y) * ss(.7, 1, e)); }, rows = dos ? [...YS, ...Array.from({ length: 34 }, (_, i) => .69 + i * .0207)].sort((a, b) => a - b) : YS;
      A.solid(O, sheet((u, v) => { const y = rows[Math.round(v * (rows.length - 1))], a = (u * 2 - 1) * BORD(y)[0]; return pan(y, dos ? -a : a, .0185); }, dos ? 16 : 22, rows.length - 1, { th: .007, tint: (u, v) => {
        const y = rows[Math.round(v * (rows.length - 1))], x = Math.abs(u * 2 - 1), e = Math.max(x ** 1.5, 1 - ss(0, .16, y - .6), ss(1.34, 1.442, y) * .9);
        const k = new T.Color(fade(["#ffc267", "#fbb14a", AMBRE, "#c9681f", ACAJOU, BRUN], e)); return dos ? k.multiplyScalar(.86 + .2 * sin(y * 172 + x * 5 + .8 * sin(y * 41))) : k.multiplyScalar(.965 + .05 * cos((u - .5) * 13 * TAU));
      } }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: W, ...V });
      const tourC = tour([...Array(161).keys()].map(i => { const y = .6 + .842 * (1 - cos(i / 160 * PI)) / 2; return [y, BORD(y)[0]]; }), pan, 48); tourC.push(tourC[0]);
      A.lock(tourC.map(([y, a]) => pan(y, a, .016)), [.0064, .0064], "#2a100b", { n: 5, m: 108, k0: 1, wind: 0, weight: W, ...V });
      filet(A, pan, rentre(pan, tourC, .0175), .0045, EBENE, .021, { weight: W, ...V }); filet(A, pan, rentre(pan, tourC, .0225), .0045, IVOIRE, .0213, { weight: W, ...V });
    }
    // ouïes : deux « f » bien noirs, œil en haut côté cordes, œil en bas côté hanche
    const F = new T.CatmullRomCurve3([[.021, .064], [.022, .078], [.012, .087], [.003, .074], [.0005, .04], [0, 0], [-.0005, -.04], [-.003, -.074], [-.012, -.087], [-.022, -.078], [-.021, -.064]].map(([x, y]) => new T.Vector3(x + y * .1, y, 0)), false, "centripetal").getPoints(40);
    both((s, i) => { const pose = (x, y) => [1.058 + y, angle(at, 1.058 + y, i * (.083 - x))];
      filet(A, at, F.map(p => pose(p.x, p.y)), t => .0035 + .0105 * bell(t - .5, .2), "#0c0709", .0212, { weight: W, ...V });
      for (const [x, y, r] of [[.0235, .058, .0072], [-.0235, -.058, .0088]]) { const [Y, a] = pose(x, y), p = at(Y, a, .0203); A.solid(O, new T.CylinderGeometry(r, r, .002, 18).rotateX(PI / 2).rotateY(a), "#0c0709", ...p, 0, 0, 0, { weight: W, ...V }); }
      filet(A, at, [pose(-.0105, .001), pose(.0105, -.001)], .0032, "#0c0709", .0212, { weight: W, n: 2, ...V }); });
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
    coiffe(A, m, hair, curve([[0, .235], [.05, .25], [.16, .33], [.3, .43], [.47, .59], [.6, .635], [.8, .67], [1, .69]]), { nu: 84, rows: 8, lift: (a, t) => { const x = Math.abs(a), k = ss(.12, .45, t); return .05 + .014 * bell(x - .5, .35) + k * (.0075 * cos(x * 16 + t * 1.6) - .034 * bell(x, .055)); }, o: V });
    const ZC = -.035, YC = oy + .283, tours = 2.15 * TAU, spire = []; for (let i = 0; i <= 14; i++) { const t = i / 14; spire.push({ y: mix(oy + .1, YC - .01, t), z: mix(-.085, ZC - .072, ss(0, 1, t)) - .012 * sin(t * PI), r: mix(.05, .026, ss(0, .75, t)), x: mix(.062, .034, ss(0, .8, t)) }); }
    for (let i = 1; i <= 62; i++) { const t = i / 62, g = -PI / 2 + t * tours, R = .072 * (1 - t) ** .82 + .0165 * t; spire.push({ y: YC + cos(g) * R, z: ZC + sin(g) * R, r: mix(.026, .0115, t ** .7), x: mix(.034, .06, t ** .8) }); }
    const Q = spire.map((p, i) => { const a = spire[Math.max(0, i - 1)], b = spire[Math.min(spire.length - 1, i + 1)], l = Math.hypot(b.y - a.y, b.z - a.z) || 1, ny = (b.z - a.z) / l, nz = -(b.y - a.y) / l, h = A.at("Head"); return { c: fade([hair, hair, "#3a1710", "#6b2915", ACAJOU, "#b4551d", "#d97e28", AMBRE], ss(.02, .8, i / (spire.length - 1))), k: .8 + .2 * ss(0, 10, i), p: Array.from({ length: 22 }, (_, j) => { const q = j / 22 * TAU, X = Math.sign(cos(q)) * Math.abs(cos(q)) ** .62 * p.x, N = Math.sign(sin(q)) * Math.abs(sin(q)) ** .7 * p.r * (1 - .13 * bell(X / p.x, .16) - .09 * bell(Math.abs(X / p.x) - .6, .1)); return [h.x + X, h.y + p.y + ny * N, h.z + p.z + nz * N]; }) }; });
    A.loft(Q, { mat: "vernis", flip: "auto", cap0: true, cap1: true, weight: [["Head", 1]] });
    both((s, i) => { hl(A, spire.map(p => { return [i * p.x * .97, p.y, p.z]; }).map((p, j) => { const q = Q[j].p[i > 0 ? 2 : 9], h = A.at("Head"); return [q[0] - h.x, q[1] - h.y, q[2] - h.z]; }), [.0022, .0032, .003, .0022], LAITON, { n: 5, m: 72, k0: 1, wind: 0, ...M }); H(A, ball(.0125, 14), LAITON, i * .06, YC, ZC, { ...M, scale: [.55, 1, 1] }); [[.172, -.002], [.216, -.004]].forEach(([h, z], k) => { const y = oy + h + (i > 0 ? .014 : 0), zz = -.108 + z - k * .003; H(A, lat([[0, 0], [.0078, 0], [.0066, .045], [.006, .05], [.0105, .053], [.0105, .058], [.007, .061], [.012, .066], [.0185, .075], [.0185, .088], [.011, .096], [0, .097]], 12).scale(1, 1, .55), EBENE, i * .03, y, zz, { rz: -i * PI / 2, ...V }); H(A, ball(.0045, 8), IVOIRE, i * .127, y, zz, V); }); });
    H(A, ring(.047, .005, 34), LAITON, 0, oy + .152, -.1, { rx: PI / 2 - .12, scale: [1.12, 1, .92], ...M });
    both((s, i) => drop(A, i * .15, oy - .05, .012, .0115, "#f7ab3e", .022, "vernis"));
    A.shoes({ c: shoe, sole: EBENE, trim: LAITON, size: .9, high: .03, heel: .02, ...V }); both(s => { const f = A.at(s + "Foot"); A.solid(s + "Foot", lat([[0, 0], [.004, 0], [.0055, .03], [.013, .06], [0, .062]], 12), ACIER, 0, .008 - f.y, -.05, 0, 0, 0, M); });
  } },

  // Tambour-major enroulé dans son hélicon : deux tours de laiton autour du buste, pavillon laqué rose derrière la tête.
  s1_helicon: { morph: "fort", nails: false, glove: true, spec: { shoulder: 21.2, waist: 1 }, make(A, c, m) {
    const { skin, coat, pants, shoe } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, peau = memoire(B), fonce = "#0f5a5c", OR = "#e2a22e";
    // pantalon à bande, guêtres blanches boutonnées, souliers vernis
    // ce que les basques cachent toujours prend la couleur de la tunique : accroupi, un pli trop serré ne montre plus de blanc
    const dessous = (p, k) => { if (p[1] > .965 - .05 * ss(.5, PI, Math.abs(Math.atan2(p[0], p[2] + .02)))) k.set(coat).multiplyScalar(.9); };
    teindre(A, "main", () => legs(A, [[-.1, -.012, pants], [.1, -.01], [.4, .012], [.6, .014], [1.42, .016], [1.42, .022, "#ffffff"], [1.46, .021], [1.62, .016], [1.9, .016], [2.0, .03], [2.05, .034]], { fold: .003 }), dessous);
    both((s, i) => { A.strap(A.leg[s], [[.03, d(88)], [.7, d(88)], [1.38, d(88)]], .036, coat, { th: .003 }); for (const x of [-1, 1]) A.strap(A.leg[s], [[.03, d(88 + 16 * x)], [.7, d(88 + 17 * x)], [1.38, d(88 + 20 * x)]], .006, LAITON, { th: .004, ...M }); for (let k = 0; k < 6; k++) A.place(A.leg[s], 1.5 + k * .078, d(96), .022 + .01 * ss(3.5, 5, k), ball(.0085, 9), "#1b161f", { ...V, scale: [1, 1, .6] }); });
    // tunique sarcelle, basques courtes, ceinturon
    teindre(A, "main", () => A.wrap(B, [[.868, -.028, pants], [1.0, -.022], [1.0, -.022, coat], [1.03, .017], [1.2, .017], [1.4, .015], [1.47, .012], [1.488, .017], [1.52, .016], [1.52, .02, LAITON], [1.53, .019], [1.53, 0, skin], [1.62, 0]], { cap0: true, fold: .002 }), (p, k) => { if (p[1] < 1.0) dessous(p, k); });
    cloth(A, { top: 1.075, len: a => .13 + .05 * ss(.5, PI, Math.abs(Math.atan2(sin(a), cos(a)))), flare: v => .034 * v, out: .021, folds: 0, depth: 0, U: 40, hue: [[0, coat], [.8, coat], [.8, LAITON], [.86, LAITON], [.86, CREME], [1, CREME]], V: 7, th: .007, mat: "main" });
    belt(A, 1.078, CREME, { w: .046, out: .026, buckle: LAITON, bw: .066, bh: .056 }); A.place(B, 1.078, 0, .047, ball(.012, 12), ROSE, { ...V, scale: [1, 1, .5] });
    // manches, parements en pointe, trois galons
    arms(A, [[-.2, .014, coat], [.02, .022], [.6, .018], [1.4, .018], [1.4, .026, LAITON], [1.42, .027], [1.42, .025, CREME], [1.78, .028], [1.78, .012, "#ffffff"], [1.9, .013]], { fold: .004 });
    both((s, i) => { for (let k = 0; k < 3; k++) A.strap(A.arm[s], [[1.36 - k * .055, d(20)], [1.22 - k * .055, d(90)], [1.36 - k * .055, d(160)]], .011, LAITON, { th: .005, ...M }); for (let k = 0; k < 3; k++) A.place(A.arm[s], 1.5 + k * .09, d(150), .03, ball(.0075, 8), LAITON, M); });
    // plastron crème à cinq rangs de brandebourgs
    const PL = curve([[1.105, .045], [1.115, .074], [1.2, .09], [1.32, .108], [1.4, .106], [1.442, .09], [1.452, .06]]), surP = (y, a, o) => peau(y, a, o), large = y => angle(surP, y, PL(y)[0]), YP = [1.105, 1.109, 1.115, 1.13, 1.16, 1.19, 1.22, 1.25, 1.28, 1.31, 1.34, 1.37, 1.4, 1.42, 1.436, 1.446, 1.452];
    A.solid(O, sheet((u, v) => { const y = YP[Math.round(v * (YP.length - 1))]; return surP(y, (u * 2 - 1) * large(y), .024); }, 16, YP.length - 1, { th: .008 }), CREME, 0, 0, 0, 0, 0, 0, { weight: p => B.weight(p, p[1]) });
    const bord = tour(Array.from({ length: 60 }, (_, i) => { const y = 1.105 + .347 * (1 - cos(i / 59 * PI)) / 2; return [y, large(y)]; }), surP, 26); A.lock(bord.map(([y, a]) => surP(y, a, .023)), [.0048, .0048], LAITON, { n: 6, m: 66, k0: 1, wind: 0, weight: p => B.weight(p, p[1]), ...M });
    for (let k = 0; k < 5; k++) { const y = 1.415 - k * .064, w = large(y) * .9; for (const e of [-1, 1]) cord(A, B, [[y - .014, d(-3)], [y - .012 + .01 * (e > 0), -w * .5], [y + .008 * e, -w]].concat([]), .0062, LAITON, .0245, { m: 6 }), cord(A, B, [[y - .014, d(3)], [y - .012 + .01 * (e > 0), w * .5], [y + .008 * e, w]], .0062, LAITON, .0245, { m: 6 }); both((s, i) => { A.place(B, y, i * w, .027, ring(.0115, .0036, 11), LAITON, M); A.place(B, y, i * w, .027, ball(.0065, 8), ROSE, V); }); A.place(B, y - .012, 0, .029, ball(.0105, 12), LAITON, { ...M, scale: [1, 1, .65] }); }
    // hélicon : deux tours de tube autour du buste, qui grossissent jusqu'au pavillon
    const tourne = [[1.27, -30], [1.232, -42], [1.21, -66], [1.215, -95], [1.245, -125], [1.31, -165], [1.385, -205], [1.448, -240], [1.474, -266], [1.468, -292], [1.42, -318], [1.335, -345], [1.235, -375], [1.155, -405], [1.115, -435], [1.12, -462], [1.155, -492], [1.215, -525], [1.29, -555], [1.37, -580], [1.43, -598]], nT = tourne.length - 1;
    const rT = t => .0125 + .0125 * t, P = tourne.map(([y, a], i) => peau(y, d(a), .012 + rT(i / nT) * .42)), libre = [[.118, 1.5, -.128], [.135, 1.585, -.18], [.122, 1.69, -.3], [.062, 1.79, -.392], [.004, 1.826, -.408], [0, 1.828, -.39]];
    const raide = p => { const k = ss(1.36, 1.45, p[1]), W = new Map([["Spine2", k]]); for (const [b, x] of B.weight(p, Math.min(1.47, p[1]))) { const n = /Arm|Shoulder/.test(b) ? "Spine2" : b; W.set(n, (W.get(n) || 0) + x * (1 - k)); } return [...W].filter(x => x[1] > .004); };
    A.lock(P.slice(0, 13).concat([P[13]]), Array.from({ length: 6 }, (_, i) => rT(i / 5 * 13 / nT)), LAITON, { n: 10, m: 70, k0: 1, wind: 0, weight: raide, ...M });
    A.lock(P.slice(13).concat(libre), [rT(13 / nT), rT(.8), .025, .027, .03, .035, .04], LAITON, { n: 12, m: 52, k0: 1, wind: 0, weight: p => p[1] > 1.47 ? [["Spine2", 1]] : raide(p), ...M });
    for (const [i, e] of [[13, 1.28], [17, 1.24], [6, 1.25], [10, 1.25]]) { const p = P[i], q = P[i + 1], r = P[i - 1], D = new T.Vector3(q[0] - r[0], q[1] - r[1], q[2] - r[2]).normalize(), E = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), D)), R = rT(i / nT); A.solid(O, lat([[R, -.016], [R * e, -.014], [R * e * 1.06, 0], [R * e, .014], [R, .016]], 16).rotateX(PI / 2), OR, ...p, E.x, E.y, E.z, { weight: () => raide(p), ...M }); }
    // pavillon : cloche dorée dehors, laque rose dedans, rayons doux, bord roulé
    const CP = [0, 1.83, -.378], PX = -.13, prof = [[.036, -.03], [.042, .0], [.054, .03], [.076, .058], [.112, .084], [.16, .104], [.208, .117], [.244, .125], [.258, .128]], cloche = (geo, col, o = {}) => A.solid("Spine2", geo.rotateX(PI / 2).rotateX(PX), col, CP[0] - A.at("Spine2").x, CP[1] - A.at("Spine2").y, CP[2] - A.at("Spine2").z, 0, 0, 0, o), PR = curve(prof.map(([r, z], i) => [i / 8, r, z]));
    cloche(lat(Array.from({ length: 15 }, (_, i) => PR(i / 14)), 44), LAITON, M);
    const rose = (u, v) => new T.Color(fade(["#8d1f55", "#d3427f", "#ff6ba2", ROSE, "#ff9cc4"], v)).lerp(new T.Color("#ffd0e2"), .5 * ss(.3, .75, v) * ss(-.12, .12, cos(u * TAU * 16)) * (1 - ss(.86, .93, v)));
    { const g = lat(Array.from({ length: 13 }, (_, i) => { const [r, z] = PR(1 - i / 12); return [r - .003, z + .003]; }), 96), C = []; for (let i = 0; i <= 96; i++) for (let j = 0; j < 13; j++) { const k = rose(i / 96, 1 - j / 12); C.push(k.r, k.g, k.b); } g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); cloche(g, "#ffffff", V); }
    cloche(new T.TorusGeometry(.258, .0085, 8, 48).rotateX(PI / 2).translate(0, .128, 0), LAITON, M); cloche(new T.TorusGeometry(.228, .0028, 5, 44).rotateX(PI / 2).translate(0, .127, 0), LAITON, M); for (const [r, z] of [[.05, .012], [.1, .072], [.185, .106]]) cloche(new T.TorusGeometry(r, .0042, 5, 30).rotateX(PI / 2).translate(0, z, 0), OR, M);
    // bloc de pistons sur le côté droit de la poitrine
    for (let k = 0; k < 3; k++) { const a = d(-15 - k * 11), y = 1.338 + k * .004; A.place(B, y, a, .026, lat([[0, -.052], [.009, -.052], [.0125, -.046], [.0125, -.04], [.0112, -.038], [.0112, .03], [.0125, .032], [.0125, .04], [.009, .044], [.0045, .045], [.0045, .06], [.0115, .061], [.0125, .066], [.011, .071], [0, .072]], 16), LAITON, M); A.place(B, y, a, .026, new T.CylinderGeometry(.0098, .0098, .004, 16).translate(0, .072, 0), NACRE, V); A.place(B, y - .018, a, .026, ring(.0118, .0022, 14).rotateX(PI / 2), OR, M); }
    A.lock([[1.296, -9], [1.294, -22], [1.296, -38], [1.286, -52]].map(([y, a]) => peau(y, d(a), .02)), [.008, .009, .009, .008], LAITON, { n: 8, m: 14, k0: 1, wind: 0, weight: raide, ...M });
    // épaulettes à franges
    both((s, i) => { const S = A.arm[s]; A.patch(S, .04, d(84), .132, .112, coat, { out: .036, th: .016, e: .9, n: 34, rim: LAITON }); for (let k = 0; k < 15; k++) { const a = d(2 + k * 11.5), p = S.at(.066, a, .042), q = S.at(.128, a, .058); A.lock([p, [mix(p[0], q[0], .5) + .007 * i, mix(p[1], q[1], .5), mix(p[2], q[2], .5)], q], [.0068, .0074, .0082], k % 2 ? LAITON : OR, { bone: s + "Arm", n: 6, m: 4, k0: 1, wind: 0, ...M }); } A.place(S, .04, d(84), .05, ball(.019, 12), LAITON, { ...M, scale: [1, 1, .5] }); });
    // tête : cheveux courts, favoris, moustache en guidon
    skull(A, m, hair, { lim1: line([[0, .3], [.2, .33], [.34, .44], [.44, .6], [.5, .62], [.58, .5], [.72, .63], [1, .7]]), lift: .035, ripple: .006, waves: 30, twist: 0, taper: .1, nu: 56, nv: 14, mat: "main" });
    both((s, i) => { [[0, 0, 0], [.006, .012, -.018], [-.008, .008, .02]].forEach(([y, l, z], k) => hl(A, [[i * .139, oy + .045 + y, .05 + z], [i * .144, oy - .012 + y, .056 + z], [i * .13, oy - .058 + y, .07 + z * .9], [i * .106, oy - .088 - l, .09 + z * .6]], [.008, .015, .017, .003], k ? hair : "#2a1f1c", { flat: .55, face: [i, 0, .4], n: 8, m: 14, wind: 0 }));
      hl(A, [[i * .001, oy - .05, .156], [i * .03, oy - .054, .16], [i * .066, oy - .062, .147], [i * .098, oy - .05, .134], [i * .111, oy - .022, .131], [i * .1, oy - .008, .137], [i * .091, oy - .016, .14]], [.007, .0165, .0145, .0095, .006, .004, .002], hair, { flat: .75, n: 9, m: 26, wind: 0, k0: 1 }); });
    // shako : fût évasé, galons d'or, visière vernie, plaque à la croche, chaînette, plumet en trois boules
    const yS = oy + .082, sx = 1, coif = (geo, col, o = {}) => H(A, geo.rotateX(-.05), col, 0, yS, -.006, o);
    coif(lat([[.139, 0], [.146, .004], [.147, .03], [.151, .11], [.158, .172], [.158, .178], [.13, .186], [0, .19]], 38), coat); coif(lat([[.1475, .0], [.1505, .004], [.1512, .026], [.1492, .03]], 38), "#1b161f", V); coif(new T.TorusGeometry(.1595, .0065, 8, 44).rotateX(PI / 2).translate(0, .174, 0), LAITON, M); for (const y of [.036, .148]) coif(new T.TorusGeometry(mix(.149, .1565, y / .17), .0038, 6, 44).rotateX(PI / 2).translate(0, y, 0), LAITON, M);
    H(A, sheet((u, v) => { const t = (u * 2 - 1) * 1.25, k = Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)), q = .148 + .075 * k * v; return [sin(t) * q, -.045 * k * v ** 1.4, cos(t) * q]; }, 28, 6, { th: .008, tint: (u, v) => (v > .87 ? LAITON : "#1b161f") }), "#ffffff", 0, yS + .012, -.006, V);
    { const X = t => { const a = mix(-1.15, 1.15, t); return [sin(a) * .158, yS + .1 - .052 * (1 - (t * 2 - 1) ** 2), cos(a) * .158 - .008]; }; for (const e of [0, PI]) hl(A, Array.from({ length: 34 }, (_, k) => { const p = X(k / 33), g = k * 1.15 + e, a = mix(-1.15, 1.15, k / 33); return [p[0] + sin(a) * .0045 * cos(g), p[1] + .0045 * sin(g), p[2] + cos(a) * .0045 * cos(g)]; }), [.0048, .0048], e ? OR : LAITON, { n: 5, m: 60, k0: 1, wind: 0, ...M }); both((s, i) => H(A, ball(.0145, 12), LAITON, i * .145, yS + .1, .06, { ...M, scale: [.6, 1, 1] })); }
    H(A, new T.CylinderGeometry(.043, .043, .008, 26).rotateX(PI / 2), LAITON, 0, yS + .092, .158, M); H(A, new T.CylinderGeometry(.036, .036, .004, 24).rotateX(PI / 2), fonce, 0, yS + .092, .1635, V);
    H(A, ball(.0115, 12), LAITON, -.008, yS + .076, .169, { ...M, scale: [1.2, .85, .55], rz: .35 }); H(A, new T.BoxGeometry(.0048, .044, .005), LAITON, .003, yS + .098, .169, M); hl(A, [[.004, yS + .119, .169], [.016, yS + .11, .169], [.02, yS + .096, .169], [.015, yS + .087, .169]], [.0045, .004, .0032, .001], LAITON, { n: 6, m: 12, wind: 0, k0: 1, ...M });
    H(A, lat([[0, 0], [.014, 0], [.02, .02], [.012, .034], [0, .035]], 14), LAITON, 0, yS + .172, .115, { rx: -.12, ...M }); [["#ff6ba2", .052, .222, 0], [ROSE, .046, .29, 1.7], ["#ffb0cf", .036, .347, 3.1]].forEach(([k, r, y, g]) => H(A, barbe(r, g), k, 0, yS + y, .112 - y * .09));
    A.shoes({ c: shoe, sole: "#3b2a26", trim: "#1b161f", size: 1.05, high: .026, heel: .006, ...V }); both((s, i) => A.band(A.leg[s], 1.985, "#ffffff", { w: .03, h: .006, out: .03 }));
  } },

  // L'accordéon : buste de nacre rouge, clavier sur un flanc, boutons sur l'autre, jupe-soufflet à section carrée et coins chromés.
  s1_musette: { morph: "femme", nails: false, glove: true, spec: { bust: .022, waist: 1.02, hand: "normal", handSize: .92 }, make(A, c, m) {
    const { skin, coat, pants, shoe } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, peau = memoire(B), W = devant(cloche(A, { fin: .08 }), .062, .42), NOIR = "#1b161f", CHROME = "#dfe6f0", poids = p => B.weight(p, p[1]);
    // cuisses affinées sous la jupe, et panty du rouge des creux, serré sous le genou : accroupie, ce qui se devine entre deux plis se fond dans le soufflet
    legs(A, [[-.1, -.008, "#a30f28"], [.06, -.024], [.45, -.037], [.65, -.036], [.88, -.023], [1.0, -.012], [1.13, -.004], [1.15, .003], [1.17, .003], [1.17, 0, pants], [1.3, .001], [2.02, .003]], { fold: 0 });
    A.wrap(B, [[.868, -.006, "#a30f28"], [1.0, -.004], [1.04, .006], [1.04, .008, coat], [1.37, .009], [1.37, .013, NOIR], [1.396, .013], [1.396, 0, skin], [1.62, 0]], { cap0: true, fold: 0 });
    // manches ballon en crêpe crème, poignets de laque, gants courts
    arms(A, [[-.2, .008, CREME], [-.02, .03], [.2, .052], [.5, .062], [.72, .05], [.84, .018], [.84, .02, NOIR], [.93, .02], [.93, 0, skin], [1.74, 0], [1.74, .007, NOIR], [1.8, .005], [1.93, .0035], [1.965, .001]], { fold: .007, n: 24 });
    both((s, i) => { A.band(A.arm[s], .885, CHROME, { w: .009, h: .004, out: .019, ...M }); A.band(A.arm[s], 1.75, ROSE, { w: .012, h: .004, out: .006, ...V }); });
    // caisse de nacre marbrée, cadres noirs filetés de chrome
    const nacre = (y, a) => { const n = sin(y * 41 + 2.3 * sin(a * 3 + y * 17)) * cos(a * 5 + 1.7 * sin(y * 29)); return new T.Color("#b90d29").lerp(new T.Color("#ff7486"), .9 * Math.max(0, n) ** 1.6).lerp(new T.Color("#7d0820"), .5 * Math.max(0, -n) ** 2); };
    A.solid(O, voile((u, v) => peau(mix(1.04, 1.382, v), -PI + u * TAU, .0135), 64, even(20), (k, u, v) => nacre(mix(1.04, 1.382, v), -PI + u * TAU)), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: poids, ...V });
    A.band(B, 1.386, NOIR, { w: .028, h: .007, out: .012, ...V }); A.band(B, 1.369, CHROME, { w: .006, h: .004, out: .0135, n: 40, ...M });
    // grille : un éventail de chrome sur fond noir, devant ; le même, plus petit, dans le dos
    for (const [cy, R0, n, dos] of [[1.135, .215, 7, 0], [1.2, .15, 5, 1]]) {
      const pos = (t, r, o) => { const y = cy + cos(t) * r, x = sin(t) * r, p = peau(y, angle(peau, y, x), o); return dos ? (() => { const a = PI - angle((Y, a2, o2) => peau(Y, PI - a2, o2), y, x); return peau(y, a, o); })() : p; }, T0 = dos ? .5 : .42;
      A.solid(O, voile((u, v) => pos((u * 2 - 1) * T0 * (dos ? 1 : -1) * -1, mix(.02, R0, v), .0185), 14, even(7), () => NOIR), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: poids, ...V });
      for (let k = 0; k < n; k++) { const t = mix(-T0, T0, k / (n - 1)); A.lock([.02, .35, .7, 1].map(q => pos(t, mix(.012, R0, q), .02)), [.0024, .0034, .0042], CHROME, { n: 6, m: 9, k0: 1, wind: 0, weight: poids, ...M }); }
      for (const q of [.45, .72, 1]) A.lock(Array.from({ length: 9 }, (_, j) => pos(mix(-T0, T0, j / 8), R0 * q, .0205)), [.0036, .0036], CHROME, { n: 6, m: 16, k0: 1, wind: 0, weight: poids, ...M });
      const e = pos(0, .012, .025); A.solid(O, ball(.013, 12), CHROME, ...e, 0, 0, 0, { scale: [1.2, 1, .6], weight: poids, ...M });
    }
    // clavier sur le flanc droit, basses sur le flanc gauche : deux blocs laqués, plats comme sur l'instrument, qui suivent le buste
    const bloc = (i, dedans) => {
      const L = .034, Y0 = 1.066, Y1 = 1.358, P = platine(A, peau, i * d(51), L, Y0, Y1, { fond: dedans }); for (const y of [Y0 - .006, Y1 + .006]) P.pose(0, y, .004, new T.BoxGeometry(L * 2.06, .011, .05).translate(0, 0, -.019), CHROME, M); return P.pose;
    };
    const clavier = bloc(-1, NOIR); for (let k = 0; k < 10; k++) clavier(0, 1.0795 + k * .0294, .006, new T.BoxGeometry(.056, .0262, .009), "#fffaf0"); for (const k of [1, 2, 4, 5, 6, 8, 9]) clavier(-.0125, 1.0648 + k * .0294, .012, new T.BoxGeometry(.032, .0145, .011), EBENE);
    const basses = bloc(1, "#a30c26"); for (let j = 0; j < 5; j++) for (let k = 0; k < 8; k++) basses((j - 2) * .0112, 1.083 + k * .0345 + (j % 2) * .0165, .0045, ball(.0052, 7), j === 2 ? "#2a2230" : NACRE);
    // jupe-soufflet : neuf plis en accordéon, arêtes crème, creux rouges, coins de métal
    const NP = 9, HAUT = 1.035, BAS = .415, carre = (a, k) => { const s = sin(a), z = cos(a), e = .5; return [Math.sign(s) * Math.abs(s) ** e * k, Math.sign(z) * Math.abs(z) ** e * k]; }, dim = y => { const t = ss(HAUT + .02, BAS - .04, y); return mix(.182, .32, t ** .9); };
    const pan = (a, y, o) => { const r = dim(y) + o, q = ss(1.06, .95, y), [x, z] = carre(a, 1), l = Math.hypot(x, z), R = r * mix(1, l, .55 + .3 * q) ; return [sin(Math.atan2(x, z)) * R * 1.02, y, Math.cos(Math.atan2(x, z)) * R * mix(.94, .9, q) - .008]; }, LP = [];
    for (let k = 0; k < NP; k++) for (const [t, q] of [[0, 0], [.27, 0], [.27, 1], [.5, 1], [.5, 1], [.73, 1], [.73, 0], [1, 0]]) LP.push([(k + t) / NP, q]);
    const relief = v => { const t = (v * NP) % 1; return mix(.034, .05, v) * (1 - Math.abs(t * 2 - 1)) - .014; };
    A.solid(O, voile((u, v) => { const n = v >= .9999 ? 0 : relief(v); return pan(PI - u * TAU, mix(HAUT, BAS, v), v >= .9999 ? -.012 : n); }, 44, LP.map(([v, q]) => [v, q]), (q, u, v) => { const t = (v * NP) % 1, h = Math.abs(t * 2 - 1); return q ? blendColor("#ffffff", CREME, h * 2) : blendColor("#d5152f", "#6b0718", ss(.4, 1, h)); }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: W });
    // doublure, tournée vers l'intérieur : on ne la voit que par-dessous
    A.solid(O, voile((u, v) => pan(PI - u * TAU, mix(BAS - .03, HAUT, v), -.024), 30, even(11), () => "#5a0a18"), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: W });
    for (const [y0, y1, o] of [[HAUT - .004, 1.082, .0], [BAS - .05, BAS + .006, .008]]) { A.solid(O, voile((u, v, k) => pan(PI - u * TAU, mix(y1, y0, Math.min(1, Math.max(0, (v - .2) / .6))), (y0 > 1 ? o : v ? o : .05) + (k ? .012 : v ? -.02 : -.075)), 44, [[0, 0], [.2, 1], [.2, 1], [.36, 1], [.36, 2], [.42, 2], [.42, 1], [.8, 1], [.8, 1], [1, 0]].map(([v, k], i) => [v, k]), k => (k === 2 ? CHROME : NOIR)), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: W, ...V }); }
    for (let q = 0; q < 4; q++) { const a = PI / 4 + q * PI / 2; for (let k = 0; k < NP; k++) { const y = mix(HAUT, BAS, (k + .5) / NP), p = pan(a, y, relief((k + .5) / NP) + .0005), t = Math.atan2(p[0], p[2]); A.solid(O, new T.CylinderGeometry(.0125, .0125, .046, 4, 1).rotateZ(PI / 2).scale(1, 1, .8).rotateY(t), "#ffffff", ...p, 0, 0, 0, { weight: W, ...M }); }
      const p = pan(a, BAS - .022, .021), t = Math.atan2(p[0], p[2]); A.solid(O, new T.BoxGeometry(.05, .06, .012).rotateY(t), CHROME, ...p, 0, 0, 0, { weight: W, ...M }); }
    for (let k = 0; k < 9; k++) for (const z of [0, PI]) { const a = z + (k - 4) * .13, p = pan(a, BAS - .026, .0215); A.solid(O, ball(.0072, 7), k === 4 ? ROSE : NACRE, ...p, 0, 0, 0, { weight: W, ...V }); }
    // bretelles de cuir de l'instrument, boucles chromées
    both((s, i) => { A.strap(B, [[1.372, d(27 * i)], [1.41, d(30 * i)], [1.456, d(47 * i)], [1.468, d(100 * i)], [1.43, d(136 * i)], [1.34, d(152 * i)], [1.22, d(158 * i)], [1.1, d(160 * i)]], .028, "#2a2230", { out: .021, th: .007, m: 30, ...V }); pt(A, 1.4, d(29 * i), .036, .026, CHROME, { out: .028, th: .005, e: .4, n: 18, ...M }); pt(A, 1.4, d(29 * i), .02, .012, "#2a2230", { out: .0325, th: .002, e: .4, n: 12, ...V }); });
    // foulard de soie mate : un seul tour plat et plissé, resserré vers le nœud, et deux pans à liseré crème
    const N0 = d(13), cou = [["Spine2", .7], ["Neck", .3]], soie = (k, x) => new T.Color(k ? CREME : ROSE).multiplyScalar(k ? 1 : .86 + .16 * x), TOUR = [[0, 1], [.09, 1], [.09, 0], [.2, 0], [.3, 0], [.4, 0], [.5, 0], [.6, 0], [.7, 0], [.8, 0], [.91, 0], [.91, 1], [1, 1]];
    A.solid(O, soude(grid((u, v) => { const a = N0 + u * TAU, g = ss(0, .3, Math.min(u, 1 - u)), h = mix(.012, .021, g), pli = .0026 * cos(v * 4 * TAU + 1.6 * sin(a * 2 + v * 3)) * mix(1.3, 1, g), R = mix(.013 + .01 * (1 - cos(a - .2)) / 2, 0, v) + .007 * sin(v * PI) + pli, x = 1.479 + (v - .5) * 2 * h - .013 * cos(a) - .006 * ss(.4, 0, v) * (1 + cos(a)); return [sin(a) * (.066 + R), x, -.043 + cos(a) * (.066 + R)]; }, even(48).map(([u]) => [u - .1 * sin(u * TAU), 0]), TOUR, (i, k, u, v) => soie(k, cos(v * 4 * TAU)), .004)), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: cou });
    for (const [a1, y1, o, w, e] of [[d(25), 1.386, .013, .025, 1], [d(3), 1.372, .017, .027, -1]]) A.solid(O, grid((u, v) => { const x = u * 2 - 1, y = mix(1.462, y1, v) - .011 * e * x * v ** 3 - .006 * (1 - x * x) * v ** 3, k = mix(.007, w, v ** .75), a = mix(N0, a1, v ** .9); return peau(y, a + x * k / .125, o + .009 * sin(v * PI * .9) + .0042 * v * cos(x * 4.2 + e)); }, [0, .09, .09, .2, .35, .5, .65, .8, .91, .91, 1].map((u, i) => [u, i < 2 || i > 8 ? 1 : 0]), [[0, 0], [.15, 0], [.3, 0], [.45, 0], [.6, 0], [.75, 0], [.9, 0], [.9, 1], [1, 1]], (i, k, u, v) => soie(v > .1 && (i || k), cos((u * 2 - 1) * 4.2 + e)), .0035), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: [["Spine2", 1]] });
    { const g = new T.SphereGeometry(1, 20, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .07 * cos(x * 9); p.setXYZ(i, x * .0165 * (1 - .16 * bell(y, .3)), y * .0185, z * .0125 * k); } g.computeVertexNormals(); const q = [sin(N0) * .083, 1.459, -.043 + cos(N0) * .083 + .006]; A.solid(O, g.rotateZ(-.18).rotateY(N0), "#f76d9f", ...q, 0, 0, 0, { weight: cou }); }
    // cheveux châtains : une raie de côté, une mèche lisse balayée sur le front, tout le reste tiré derrière les oreilles vers deux couettes basses
    const TONS = [hair, shade(hair, .86), shade(hair, 1.2)], lisiere = line([[0, .25], [.2, .28], [.36, .4], [.45, .52], [.5, .55], [.58, .53], [.72, .64], [1, .7]]), dir = (a, th) => new T.Vector3(sin(a) * sin(th), cos(th), cos(a) * sin(th));
    const sur = (v, k) => { const l = m.head.a * k / v.length(); return [v.x * l, oy + v.y * l * (m.head.sy || 1), v.z * l]; }, entre = (p, q, k) => { const w = Math.acos(Math.max(-1, Math.min(1, p.dot(q)))), n = sin(w) || 1; return p.clone().multiplyScalar(sin((1 - k) * w) / n).addScaledVector(q, sin(k * w) / n); };
    const meche = (L, w, k, o) => { const P = L.map(([a, th, h]) => sur(dir(d(a), d(th)), h)); hl(A, P, w, TONS[k % 3], { n: 8, m: 24, flat: .42, face: P[0].map((x, j) => x - (j === 1 ? oy : 0)), wind: 0, k0: 1, ...o }); };
    skull(A, m, shade(hair, .74), { lim1: lisiere, lift: a => .034 + .02 * ss(1.4, 2.4, Math.abs(a)), taper: .06, ripple: 0, nu: 56, nv: 18 });
    const RAIE = 26; for (const [i, G] of [[-1, [[RAIE, 34, 1.05], [-8, 45, 1.085], [-44, 63, 1.08], [-78, 82, 1.055], [-112, 98, 1.03]]], [1, [[RAIE, 34, 1.05], [46, 47, 1.075], [68, 64, 1.075], [88, 80, 1.055], [112, 98, 1.03]]]]) {
      // de l'avant vers la couette : trois larges mèches se recouvrent, la première borde le front
      for (let k = 0; k < 3; k++) meche(G.map(([a, th, h], j) => [a, th - k * [6, 13, 15, 13, 5][j], h + .012 * k]), [.012, .023, .025, .021, .01], k);
      // de la nuque vers la couette
      for (let k = 0; k < 5; k++) { const th = 48 + k * 17; meche([[i * 180, th, 1.05], [i * 158, mix(th, 98, .2) + 3, 1.085], [i * 134, mix(th, 98, .62) + 1, 1.075], [i * 114, 98, 1.03]], [.014, .021, .02, .009], k + 1, { m: 10 }); }
    }
    // les couettes sont deux petits soufflets : six plis carrés, crêtes claires et creux sombres, deux platines de laque à filet de chrome, et une houppe au bout
    const HD = A.at("Head"), TETE = { weight: () => [["Head", 1]] };
    both((s, i) => {
      const P0 = new T.Vector3(i * .137, oy - .024, -.058), P1 = new T.Vector3(i * .238, oy - .147, -.092), ax = P1.clone().sub(P0).normalize(), L = P0.distanceTo(P1), ey = new T.Vector3(0, 0, 1).addScaledVector(ax, -ax.z).normalize(), ex = ey.clone().cross(ax).normalize(), N = 16, rows = [];
      const rang = (t, r, c, o = {}) => rows.push({ p: Array.from({ length: N }, (_, j) => { const a = j / N * TAU, x = Math.sign(cos(a)) * Math.abs(cos(a)) ** .62 * r, y = Math.sign(sin(a)) * Math.abs(sin(a)) ** .62 * r, k = L * t - .018 * t * t; return [0, 1, 2].map(q => HD.getComponent(q) + P0.getComponent(q) + ax.getComponent(q) * k + ex.getComponent(q) * x + ey.getComponent(q) * y); }), c, ...o });
      const NP = 6, T0 = .13, T1 = .84, ouvre = t => mix(.034, .05, ss(0, 1, t));
      for (let k = 0; k < NP; k++) for (const [q, h, c] of [[0, 0, 2], [.36, .8, 0], [.5, 1, 1], [.64, .8, 0], ...(k === NP - 1 ? [[1, 0, 2]] : [])]) { const t = (k + q) / NP; rang(mix(T0, T1, t), ouvre(t) - .013 + .02 * h, c === 2 ? shade(hair, .4) : c ? blendColor(hair, "#e8a26a", .62) : hair); }
      A.loft(rows, { cap0: true, cap1: true, flip: "auto", ...TETE }); rows.length = 0;
      for (const [t, r, e] of [[.05, .034, .1], [.83, .052, .1]]) { rang(t, r * .9, NOIR); rang(t + .012, r, NOIR); rang(t + e - .012, r, NOIR); rang(t + e, r * .9, NOIR); A.loft(rows, { cap0: true, cap1: true, flip: "auto", hard: true, ...TETE, ...V }); rows.length = 0; rang(t + e * .36, r + .003, CHROME); rang(t + e * .64, r + .003, CHROME); A.loft(rows, { cap0: true, cap1: true, flip: "auto", hard: true, ...TETE, ...M }); rows.length = 0; }
      const B0 = P1.clone().addScaledVector(ax, -.02).toArray(), bout = (k, x, z) => P1.clone().addScaledVector(ax, k).add(new T.Vector3(x * i, 0, z)).toArray(); for (const [k, x, y, z] of [[0, .012, 0, .012], [1, -.004, -.012, .022], [2, 0, -.006, -.012]]) { const e = bout(.052, x, z); e[1] += y; hl(A, [B0, bout(.022, x * .7, z * .8), e], [.022, .02, .002], TONS[k], { n: 8, m: 12, flat: .7, wind: 0, k0: 1 }); }
      // boucles d'oreilles : un bouton de basse, rouge cerclé de chrome
      H(A, new T.CylinderGeometry(.0125, .0125, .007, 16).rotateZ(PI / 2), coat, i * .159, oy - .05, .012, V); H(A, ring(.0125, .0026, 14).rotateY(PI / 2), CHROME, i * .161, oy - .05, .012, M);
    });
    const beret = (geo, k, o = {}) => H(A, geo, k, .03, oy + .112, -.022, { rx: -.2, rz: -.3, ...o }); beret(lat([[.118, -.022], [.126, -.02], [.131, -.004], [.17, .008], [.19, .03], [.182, .054], [.14, .072], [.08, .08], [0, .083]], 40), "#262029"); beret(lat([[.119, -.026], [.127, -.027], [.133, -.012], [.13, .002]], 40), coat, V); beret(lat([[0, .11], [.004, .108], [.006, .09], [.011, .08]], 8), "#262029");
    beret(new T.CylinderGeometry(.021, .021, .006, 18).rotateX(PI / 2).translate(0, .01, .137).rotateY(.75), CHROME, M); beret(new T.CylinderGeometry(.0145, .0145, .007, 16).rotateX(PI / 2).translate(0, .01, .1385).rotateY(.75), ROSE, V);
    A.shoes({ c: shoe, sole: NOIR, trim: CHROME, size: .9, high: .03, heel: .012, ...V }); both(s => { A.band(A.leg[s], 1.955, shoe, { w: .016, h: .006, out: .003, ...V }); });
  } },

  // Le beatmaker : seize pads sur la poitrine, potards sur la poche, forme d'onde et vu-mètres sur les manches, câbles de patch en guise de cheveux.
  s1_potard: { morph: "homme", hands: false, spec: { shoulder: 19.8, waist: 1.04 }, make(A, c, m) {
    const { skin, coat, pants, shoe } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, peau = memoire(B), COTE = "#3a3549", TURQ = "#3fd8d0", CITRON = "#ffe27a", MAND = "#ff9a3d", LILAS = "#b9a4f2", VIF = "#ff5f9a", L4 = { mat: "led" };
    A.hands({ color: c.glove, nails: false, fore: false });
    // cargo large, poches à rabat, bas resserré
    legs(A, [[-.1, .008, pants], [.13, .012], [.34, .032], [.8, .04], [1.2, .046], [1.62, .05], [1.8, .04], [1.8, .03, "#e4d3b8"], [1.92, .028]], { fold: .011, step: .024 });
    both((s, i) => { A.patch(A.leg[s], .78, d(88), .15, .165, "#f3e2c6", { out: .046, th: .016, e: .3, n: 26 }); A.patch(A.leg[s], .64, d(88), .16, .06, "#fff6e6", { out: .06, th: .01, e: .3, n: 24 }); A.place(A.leg[s], .655, d(88), .071, ball(.0085, 9), i > 0 ? VIF : TURQ, { ...V, scale: [1, 1, .5] }); });
    // sweat trop grand : bord-côte, manches amples, capuche tombée
    A.wrap(B, [[.868, -.02, pants], [.925, -.02], [.925, -.021, COTE], [.94, -.02], [.94, .042], [.992, .042], [.992, .05, coat], [1.1, .049], [1.26, .036], [1.4, .026], [1.45, .02], [1.482, .016], [1.482, 0, skin], [1.62, 0]], { cap0: true, fold: .007 });
    arms(A, [[-.2, .02, coat], [.02, .034], [.5, .04], [1, .038], [1.5, .05], [1.68, .046], [1.72, .026], [1.72, .024, COTE], [1.86, .022], [1.86, 0, skin], [2, 0]], { fold: .009, n: 22 });
    A.collar(coat, { y: 1.468, rx: .108, rz: .098, z: -.05, r: .036, tilt: .34, open: .6, flat: .85 }); A.collar(COTE, { y: 1.492, rx: .085, rz: .078, z: -.045, r: .018, tilt: .28, open: .5 }); A.collar(CREME, { y: 1.487, rx: .071, rz: .066, r: .0115, tilt: .2 });
    A.lock([[-.075, 1.475, -.1], [-.045, 1.425, -.165], [0, 1.4, -.178], [.045, 1.425, -.165], [.075, 1.475, -.1]], [.03, .05, .058, .05, .03], coat, { bone: "Spine2", n: 14, m: 20, flat: .62, face: [0, 0, 1], k0: 1, wind: 0 });
    both((s, i) => { const y0 = 1.448, p = peau(y0, d(24 * i), .046), q = peau(1.41, d(17 * i), .036); A.lock([p, q, peau(1.4, d(16 * i), .041)], [.0042, .0042], VIF, { bone: "Spine2", n: 6, m: 8, k0: 1, wind: 0, ...V }); A.solid("Spine2", ball(.0068, 9), ACIER, ...peau(1.398, d(16 * i), .041).map((x, j) => x - A.at("Spine2").getComponent(j)), 0, 0, 0, { scale: [1, 1.5, 1], ...M }); });
    // la boîte à rythmes : seize pads de gomme, quatre allumés en diagonale
    const X = [-.0705, -.0235, .0235, .0705], P = platine(A, peau, 0, .108, 1.183, 1.379, { ep: y => B.thick(y), E: [-.62, -.4, 0, .4, .62], bombe: 1.5, plat: .8, bloc: .55, bord: "#15121b", fond: "#211d2a" }), RANG = [[VIF, "#ff1f6b"], [MAND, "#ff7a00"], [CITRON, "#ffc800"], [TURQ, "#00c9bf"]];
    for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) { const on = j === k; P.pose(X[k], 1.212 + j * .0458, .003, gomme(.0408, .0398, on ? .012 : .0095), on ? new T.Color(RANG[j][1]).multiplyScalar(1.75) : blendColor(RANG[j][0], "#2a2233", .3), on ? L4 : {}); }
    for (const u of [-1, 1]) for (const y of [1.189, 1.373]) P.pose(u * .1005, y, .0055, ball(.0038, 7), ACIER, M);
    // poche ventrale : trois potards et un curseur
    pt(A, 1.082, 0, .235, .13, "#35303f", { out: .049, th: .009, e: .34, n: 30 }); const sol = .0585;
    for (const [k, a] of [[0, -21], [1, 0], [2, 21]]) { const t = [-.9, .35, 1.5][k]; A.place(B, 1.107, d(a), sol, new T.CylinderGeometry(.0225, .0225, .003, 20).rotateX(PI / 2), "#15121b", V); A.place(B, 1.107, d(a), sol, lat([[.0185, 0], [.0185, .006], [.0165, .0085], [.0155, .019], [.0135, .021], [0, .021]], 18).rotateX(PI / 2), CREME, V); A.place(B, 1.107, d(a), sol + .0215, new T.BoxGeometry(.0042, .014, .002).translate(0, .007, 0).rotateZ(t), VIF, V); }
    A.strap(B, [[1.05, d(-27)], [1.05, d(-13)], [1.05, 0], [1.05, d(13)], [1.05, d(27)]], .0075, "#15121b", { out: sol, th: .003, m: 14, ...V }); A.place(B, 1.05, d(11), sol + .003, gomme(.014, .026, .012), CREME, V); A.place(B, 1.05, d(11), sol + .0155, new T.BoxGeometry(.0024, .024, .001), VIF, V);
    // seize pas autour de l'ourlet : temps forts en rouge, le septième s'allume
    for (let k = 0; k < 16; k++) { const a = d(mix(-56, 56, k / 15)), on = k === 6, fort = k % 4 === 0; A.place(B, .967, a, .0445, ball(on ? .0078 : .0062, 8), on ? "#ffffff" : fort ? "#ff3b46" : "#75708a", { ...(on ? L4 : V), scale: [1, 1, .7] }); }
    // manche gauche : forme d'onde ; manche droite : quatre vu-mètres
    for (let k = 0; k < 30; k++) { const u = mix(.16, 1.6, k / 29), h = .012 + .062 * Math.abs(sin(k * .62) * cos(k * .23 + .6)) * (.55 + .45 * Math.abs(sin(k * 2.4))); A.place(A.arm.Left, u, d(90), A.arm.Left.thick(A.v(A.arm.Left, u)) + .001, gomme(h, .0072, .005, .5, 12), "#ffffff"); }
    for (let j = 0; j < 4; j++) { const n = [6, 4, 7, 5][j]; for (let k = 0; k < 7; k++) { const u = 1.57 - k * .062; A.place(A.arm.Right, u, d(90 + (j - 1.5) * 17), A.arm.Right.thick(A.v(A.arm.Right, u)) + .001, new T.BoxGeometry(.0165, .0098, .006), k >= n ? "#4a4560" : k > 5 ? "#ff3b46" : k > 3 ? CITRON : "#4fd66e", V); } }
    // dans le dos : un son en onze barres, du rose au turquoise
    for (let k = 0; k < 11; k++) { const h = [.022, .05, .036, .078, .058, .1, .066, .084, .04, .054, .02][k], a = PI + d((k - 5) * 7.2); A.strap(B, [[1.235 - h, a], [1.235 - h * .3, a], [1.235 + h * .3, a], [1.235 + h, a]], t => .0145 * Math.min(1, 6 * Math.min(t, 1 - t) + .45), fade([VIF, LILAS, TURQ], k / 10), { th: .005, m: 8, ...V }); }
    both(s => A.strap(A.leg[s], [[.06, d(90)], [.46, d(90)]], .007, VIF, { th: .003, m: 6, ...V }));
    // câble spiralé, de la ceinture à la poche droite
    { const F = new T.CatmullRomCurve3([[-.115, .985, .118], [-.165, .9, .15], [-.2, .82, .14], [-.222, .775, .09], [-.205, .82, .06]].map(q => new T.Vector3(...q))), N0 = 150, pts = []; for (let k = 0; k <= N0; k++) { const t = k / N0, p = F.getPoint(t), g = t * TAU * 19, r = .0095 * ss(0, .06, t) * (1 - ss(.94, 1, t)); pts.push([p.x + cos(g) * r, p.y + sin(g) * r * .35, p.z + sin(g) * r]); } A.lock(pts, [.0042, .0042], VIF, { n: 5, m: 230, k0: 1, wind: 0, weight: p => { const k = ss(1.0, .87, p[1]); return [["Hips", 1 - k], ["RightUpLeg", k]].filter(x => x[1] > .003); }, ...V }); }
    // crâne presque ras, huit câbles de patch tirés en queue haute
    coiffe(A, m, hair, curve([[0, .27], [.12, .278], [.24, .31], [.34, .375], [.42, .47], [.5, .55], [.6, .605], [.75, .645], [1, .66]]), { lift: () => .018 });
    const TETE = m.head.a, NOEUD = [0, oy + .128, -.118], CAB = [VIF, TURQ, CITRON, LILAS, VIF, TURQ, CITRON, LILAS];
    for (let k = 0; k < 8; k++) { const q = k - 3.5, az = q * .235, col = CAB[(k * 3) % 8], S = (a, th, r) => [sin(a) * sin(th) * r, oy + cos(th) * r * 1.045, cos(a) * sin(th) * r], R0 = TETE + .0095, dep = [S(az * 1.55, .3 * PI + .05 * Math.abs(az), R0 - .004), S(az * 1.6, .22 * PI, R0 + .003)], haut = [[q * .0185, oy + .148 - .0012 * q * q, .02], [q * .0125, oy + .152 - .0008 * q * q, -.06]];
      const g = k * 2.399, fin = [q * .036 + .01 * sin(g), oy - .175 - .028 * Math.abs(sin(g * 1.7)), -.215 - .025 * cos(g)];
      hl(A, [...dep, ...haut, [NOEUD[0] + q * .0052, NOEUD[1] + .004 * cos(g), NOEUD[2]], [q * .013, oy + .15 + .018 * cos(g), -.19 - .012 * sin(g)], [q * .025, oy + .06, -.245 - .02 * cos(g)], [q * .032, oy - .06, -.235 - .025 * cos(g)], fin], [.0105, .0105], col, { n: 7, m: 58, k0: 1, wind: 0, ...V });
      const v = new T.Vector3(fin[0] - q * .032, fin[1] - (oy - .06), fin[2] + .235 + .025 * cos(g)).normalize(), E = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v)); H(A, lat([[.0105, -.004], [.0145, 0], [.0145, .03], [.011, .036], [.0062, .038], [.0062, .058], [.0046, .06], [.0062, .063], [.0058, .069], [0, .075]], 10), k % 2 ? "#ffffff" : ACIER, ...fin, { rx: E.x, ry: E.y, rz: E.z, ...M }); }
    H(A, ring(.034, .0135, 22), "#15121b", ...NOEUD, { rx: .35, ry: 0, scale: [1.05, .8, 1], ...V }); H(A, ring(.036, .005, 22), TURQ, NOEUD[0], NOEUD[1] + .002, NOEUD[2] - .012, { rx: .35, scale: [1.05, .8, 1], ...V });
    // casque audio : arceau crème, coques cerclées de turquoise
    { const arc = (r, z) => Array.from({ length: 15 }, (_, k) => { const t = mix(-1.42, 1.42, k / 14); return [sin(t) * r, oy + cos(t) * (r + .022) - .004, z]; }); hl(A, arc(.17, .012), [.011, .012, .0125, .012, .011], CREME, { flat: 2, face: [0, 0, 1], n: 12, m: 34, wind: 0, k0: 1, ...V }); hl(A, arc(.1615, .012).slice(3, 12), [.007, .009, .007], "#15121b", { flat: 2.2, face: [0, 0, 1], n: 8, m: 20, wind: 0, k0: 1 }); }
    both((s, i) => { const y = oy - .012, z = .014; H(A, new T.TorusGeometry(.036, .0165, 9, 26).rotateY(PI / 2), "#15121b", i * .15, y, z, { scale: [1, 1.12, 1] }); H(A, lat([[.046, -.004], [.053, 0], [.052, .014], [.044, .027], [.03, .034], [0, .034]], 28).rotateZ(-i * PI / 2), "#2b2736", i * .16, y, z, { scale: [1, 1.12, 1], ...V }); H(A, new T.TorusGeometry(.0385, .0042, 8, 30).rotateY(PI / 2), new T.Color("#12cfc5").multiplyScalar(1.5), i * .19, y, z, { scale: [1, 1.12, 1], ...L4 }); H(A, new T.CylinderGeometry(.012, .012, .004, 14).rotateZ(PI / 2), CREME, i * .195, y, z, V); H(A, new T.CylinderGeometry(.008, .008, .05, 10), ACIER, i * .167, y + .062, z, { rz: -i * .1, ...M }); });
    // petits cernes de celui qui n'a pas dormi
    both((s, i) => hl(A, [[i * .03, oy - .01, .152], [i * .04, oy - .0155, .1505], [i * .052, oy - .0175, .147], [i * .064, oy - .0155, .142], [i * .074, oy - .01, .1375]], [.001, .003, .0034, .003, .001], "#a0623f", { flat: .5, n: 6, m: 10, wind: 0, k0: 1 }));
    A.shoes({ c: shoe, sole: TURQ, trim: "#1fb0a8", toe: CREME, laces: CREME, size: 1.06, high: .042, wide: 1.08, top: .15 }); both((s, i) => A.place(A.leg[s], 1.99, d(90), .02, ball(.017, 12), i > 0 ? VIF : CITRON, { ...V, scale: [1, 1, .35] }));
  } },
};

/** Casier : identifiant, nom, rareté, vendue en boutique (true) ou gagnée par quête (false). Lignes DÉFINITIVES, posées par le socle : n'y touche pas. */
export const CASIER = [
  ["s1_violoncelle", "Dame Violoncelle", "super", true],
  ["s1_helicon", "Major Hélicon", "epic", false],
  ["s1_musette", "Mademoiselle Musette", "hard", true],
  ["s1_potard", "Potard", "epic", true],
];

/** Mains de Potard au-dessus de sa grille : écart et distance de chaque main (droite, puis gauche). */
const PADS = (xr, zr, xl, zl) => ({ R: { at: "chest", p: [-xr, -.045, zr], f: [.8, .28, -.42], n: [-.3, -.35, -.88], curl: "loose" }, L: { at: "chest", p: [xl, -.09, zl], f: [-.8, .28, -.42], n: [.3, -.35, -.88], curl: "loose" } });

/** Attitude du salon : s1_x: ["mannequin", { m: 1, ex: "cool" }] (nom d'une attitude de lobbyAttitudes.js, puis ses touches).
 *  Deux tenues ne peuvent pas avoir la même attitude avec les mêmes touches (test/corps.test.cjs). */
export const ATTITUDES = {
  s1_violoncelle: ["mannequin", { ex: "serein", lk: .08, sw: .07, h: [.05, -.3], roll: .06 }],
  s1_helicon: ["muscles", { ex: "proud", s: [-.2, .06], h: [.05, -.14], lk: .22, sw: .05 }],
  s1_musette: ["rythme", { ex: "happy", beat: [.02, 4.6], lk: .24, yaw: .5, H: { R: { at: "chest", p: [-.21, -.21, .1], f: [.5, .1, .55], n: [.8, 0, -.6], curl: "rest" }, L: { at: "chest", p: [.21, -.21, .1], f: [-.5, .1, .55], n: [-.8, 0, -.6], curl: "rest" } } }],
  s1_potard: ["rythme", { ex: "cool", lk: .16, yaw: -.1, h: [-.03, -.08], l: [.62, -.72, .1, -.35, .1, .9], r: [-.62, -.72, .1, .35, .1, .9], H: PADS(.155, .29, .155, .29), g: [[2.244, .02, .05, .14, { H: PADS(.085, .245, .16, .295) }], [2.244, 1.14, .05, .14, { H: PADS(.16, .295, .085, .245) }], [2.244, 1.7, .03, .11, { H: PADS(.11, .25, .16, .295) }]] }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_violoncelle: "longue",
  s1_musette: "longue",
};
