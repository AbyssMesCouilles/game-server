// Vague 3, lot « tenues-b » : collection « Club Maille ». La rue passe aux aiguilles : tout est tricoté, tout est trop grand.
// Mêmes repères et mêmes outils que sugarParade.js. Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Contrôle du lot : LOT=tenues-b node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
import * as T from "three";
import { TAU, ss, mix, bell, shade, blendColor } from "../body.js";
import { line } from "../oldBodies.js";
import { d, both, legs, arms, body, ball, lat, H, hl, sheet, fiche, O } from "../sugarAtelierTenues.js";
import { even, cells } from "../sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, frac = x => x - Math.floor(x);
const ECRU = "#f3ead8", NOIR = "#1f1a2a", NUIT = "#1b2444", FRAISE = "#ff5f8f", CITRON = "#ffd84a", TURQ = "#2fb3b8", LILAS = "#b9a4f2", MENTHE = "#6fd9b8", MANDA = "#ff9a3d", GOLD = "#f5b93f", BLANC = "#fffaf4";
// Laines du manteau au crochet : les accents de la collection, un peu plus denses pour tenir sous le soleil des cartes.
const LAINE = ["#f2477c", "#f5c52e", "#4fcba4", "#1fa3a9", "#a48be9", "#f5842a"], M = { mat: "metal" }, S = { mat: "shiny" };

// ---------- Outils de la maille ----------
/** Dessus seul d'une étoffe à deux faces : moitié moins de sommets. ref(x, y, z) donne le dehors ; l'envers se double à part, en plus grossier. */
const dessus = (g, ref) => { const N = g.attributes.position.count / 2, I = g.index.array, J = [], h = new T.BufferGeometry(), p = g.attributes.position, n = g.attributes.normal, k = N >> 1;
  for (const a of ["position", "normal", "color"]) if (g.attributes[a]) h.setAttribute(a, new T.BufferAttribute(g.attributes[a].array.slice(0, N * 3), 3));
  const r = ref(p.getX(k), p.getY(k), p.getZ(k)), inv = r[0] * n.getX(k) + r[1] * n.getY(k) + r[2] * n.getZ(k) < 0;
  for (let i = 0; i < I.length; i += 3) if (I[i] < N && I[i + 1] < N && I[i + 2] < N) J.push(I[i], I[i + (inv ? 2 : 1)], I[i + (inv ? 1 : 2)]);
  if (inv) { const q = h.attributes.normal.array; for (let i = 0; i < q.length; i++) q[i] = -q[i]; }
  h.setIndex(J); g.dispose(); return h; };
/** Tricot à une face. f(u, v) → point ; U et V : rangées [position, clé] (position répétée = bord net) ; tint(cléU, cléV, u, v, maille, rang) ; ref(x, y, z) : le dehors.
 *  Chaque position n'est calculée qu'une fois, deux sommets de même place et de même teinte n'en font qu'un, et l'éclairage reste lisse d'une couleur à l'autre.
 *  boucle : la surface se referme en u (aucune couture visible). */
const tricote = (f, U, V, tint, ref, boucle = true) => { const nu = U.length, nv = V.length, iu = new Int32Array(nu), iv = new Int32Array(nv), pu = [], pv = [];
  for (let i = 0; i < nu; i++) { if (!i || U[i][0] - U[i - 1][0] > 1e-7) pu.push(U[i][0]); iu[i] = pu.length - 1; } for (let j = 0; j < nv; j++) { if (!j || V[j][0] - V[j - 1][0] > 1e-7) pv.push(V[j][0]); iv[j] = pv.length - 1; }
  const mu = pu.length, mv = pv.length, P = new Float32Array(mu * mv * 3), Q = new Float32Array(mu * mv * 3), meme = (a, b) => abs(P[a] - P[b]) + abs(P[a + 1] - P[b + 1]) + abs(P[a + 2] - P[b + 2]) < 1e-7;
  for (let j = 0, k = 0; j < mv; j++) for (let i = 0; i < mu; i++, k += 3) { const p = f(pu[i], pv[j]); P[k] = p[0]; P[k + 1] = p[1]; P[k + 2] = p[2]; }
  for (let j = 0; j < mv; j++) for (let i = 0; i < mu; i++) { const a = (j * mu + (i ? i - 1 : boucle ? mu - 2 : 0)) * 3, b = (j * mu + (i < mu - 1 ? i + 1 : boucle ? 1 : i)) * 3, k = (j * mu + i) * 3; let j0 = j ? j - 1 : 0, j1 = j < mv - 1 ? j + 1 : j, c = (j0 * mu + i) * 3, e = (j1 * mu + i) * 3; while (j0 > 0 && meme(c, k)) c = (--j0 * mu + i) * 3; while (j1 < mv - 1 && meme(e, k)) e = (++j1 * mu + i) * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[e] - P[c], vy = P[e + 1] - P[c + 1], vz = P[e + 2] - P[c + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; Q[k] = x / l; Q[k + 1] = y / l; Q[k + 2] = z / l; }
  let vote = 0; for (const x of [.15, .32, .5, .68, .85]) for (const y of [.12, .3, .5, .7]) { const k = ((y * (mv - 1) | 0) * mu + (x * (mu - 1) | 0)) * 3, r = ref(P[k], P[k + 1], P[k + 2]); vote += Math.sign(r[0] * Q[k] + r[1] * Q[k + 1] + r[2] * Q[k + 2]); } const sg = vote < 0 ? -1 : 1;
  const pos = [], nor = [], col = [], uniq = [], I = [], c = new T.Color(), deja = new Map(), rang = [new Int32Array(nu), new Int32Array(nu)];
  const som = (i, j) => { const m = iv[j] * mu + iu[i], o = m * 3; c.set(tint(U[i][1], V[j][1], U[i][0], V[j][0], iu[i], iv[j])); const cle = m * 1073741824 + (Math.round(c.r * 1023) << 20 | Math.round(c.g * 1023) << 10 | Math.round(c.b * 1023)); let q = deja.get(cle);
    if (q === undefined) { deja.set(cle, q = uniq.length); uniq.push(m); pos.push(P[o], P[o + 1], P[o + 2]); nor.push(Q[o] * sg, Q[o + 1] * sg, Q[o + 2] * sg); col.push(c.r, c.g, c.b); } return q; };
  for (let j = 0; j < nv - 1; j++) if (iv[j] !== iv[j + 1]) { for (let i = 0; i < nu; i++) { rang[0][i] = som(i, j); rang[1][i] = som(i, j + 1); }
    for (let i = 0; i < nu - 1; i++) if (iu[i] !== iu[i + 1]) { const a = rang[0][i], b = rang[0][i + 1], e = rang[1][i], g = rang[1][i + 1], A = uniq[a] * 3, B = uniq[b] * 3, E = uniq[e] * 3, F = uniq[g] * 3;
      if (!meme(A, B) && !meme(A, E) && !meme(B, E)) { if (sg > 0) I.push(a, b, e); else I.push(a, e, b); } if (!meme(B, F) && !meme(F, E) && !meme(B, E)) { if (sg > 0) I.push(b, g, e); else I.push(b, e, g); } } }
  const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); G.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); G.setAttribute("color", new T.Float32BufferAttribute(col, 3)); G.setIndex(I); G.userData.uniq = uniq; return G; };
/** Poids d'un tricot : calculés une fois par position, partagés par les sommets doublés (A.solid les demande dans l'ordre). */
const pese = (g, w) => { const m = g.userData.uniq, C = []; let k = 0; return p => { const q = m[k++]; return C[q] || (C[q] = w(p)); }; };
/** Coud un tricot sur le corps. */
const couds = (A, g, w) => A.solid(O, g, "#ffffff", 0, 0, 0, 0, 0, 0, { weight: pese(g, w) });
/** Poids d'une étoffe longue : la même règle que la peau du bassin et des cuisses, si bien que chaque pan suit SA cuisse et que rien ne perce.
 *  calf : part du mollet sous le genou, l0 : demi-largeur du partage entre les deux jambes. pend : part de l'étoffe qui, derrière et entre les cuisses, pend du bassin.
 *  cx et l0 : un nombre, ou quatre valeurs du genou à la hanche. Accroupi, la cuisse droite se lève en rentrant : décalé à gauche (cx), le panneau du milieu la couvre.
 *  qa, qb : où l'étoffe passe de la cuisse au mollet, au-dessus et au-dessous du genou.
 *  doux : mètres ajoutés de chaque côté du pli de la hanche (l'étoffe s'arrondit au lieu de faire une marche quand une cuisse avance).
 *  plastron : moins de 1 pour que le devant d'un gros pull reste tendu quand un bras passe devant. */
const jambes = (A, calf = .8, l0 = .045, plastron = 1, pend = .85, cx = 0, doux = 0, qa = .085, qb = .085) => { const hy = A.at("LeftUpLeg").y, ky = A.at("LeftLeg").y, H = [0, .28, .55, .9], pal = (T, y) => { if (typeof T === "number") return T; const t = (y - ky + .015) / .433; let i = 0; while (i < 2 && t > H[i + 1]) i++; return mix(T[i], T[i + 1], Math.min(1, Math.max(0, (t - H[i]) / (H[i + 1] - H[i])))); }; return p => { if (p[1] > hy + .06 + doux) return A.torso.weight(plastron < 1 && p[1] > 1.2 ? [p[0] * mix(1, plastron, ss(-.02, .05, p[2])), p[1], p[2]] : p, p[1]);
  const h = ss(-.03 - doux, .13 + doux, hy - p[1]) * (1 - pend * bell(p[0], .05) * ss(.02, -.06, p[2])), c = pal(cx, p[1]), e = pal(l0, p[1]), l = ss(c - e, c + e, p[0]), q = ss(ky + qa, ky - qb, p[1]) * calf;
  const t = doux ? ss(1.05, 1.19, p[1]) : 0;
  return [["Hips", (1 - h) * (1 - t)], ["Spine", (1 - h) * t], ["LeftUpLeg", h * l * (1 - q)], ["RightUpLeg", h * (1 - l) * (1 - q)], ["LeftLeg", h * l * q], ["RightLeg", h * (1 - l) * q]].filter(x => x[1] > .003); }; };
/** Manteau ou pull fermé : dessus à motif pesé comme une étoffe longue, doublure sombre et grossière vers l'ourlet. Renvoie { at, sew, w }.
 *  a0 : angle de la couture (0 = devant), bend(v, a) : ourlet relevé par endroits (fentes), flare(v, a) : ampleur et relief.
 *  sew(…, pente) : pièce rigide (bouton) d'un seul poids, penchée de pente au plus.
 *  droit : pente la plus forte permise (l'étoffe tombe droit au-dessus des hanches au lieu de creuser une marche).
 *  Le buste n'est mesuré que sur une grille large (72 × 28) : le reste est interpolé. */
const manteau = (A, { top, len, out, flare, U, V, tint, lin = NOIR, from = .45, calf, a0 = 0, bend = null, l0, plastron, pend, cx, doux, qa, qb, droit = 9 }) => { const B = A.torso, w = jambes(A, calf, l0, plastron, pend, cx, doux, qa, qb), NA = 72, NY = 28, y1 = .955, W = NA + 1, G = new Float32Array(W * (NY + 1) * 2);
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NA; i++) { const p = B.at(mix(top, y1, j / NY), a0 + i / NA * TAU, out), k = (j * W + i) * 2; G[k] = p[0]; G[k + 1] = p[2]; }
  if (droit < 9) for (let i = 0; i <= NA; i++) for (let j = NY - 1; j >= 0; j--) { const k = (j * W + i) * 2, q = k + W * 2, r = Math.hypot(G[k], G[k + 1]) || 1, m = Math.max(1, (Math.hypot(G[q], G[q + 1]) - (top - y1) / NY * droit) / r); G[k] *= m; G[k + 1] *= m; }
  const at = (v, a, e = 0) => { const y = Math.max(.022, top - len * (bend ? bend(v, a) : v)), ua = (a - a0) / TAU, fi = (ua - Math.floor(ua)) * NA, fj = Math.min(1, Math.max(0, (top - y) / (top - y1))) * NY, i = Math.min(NA - 1, fi | 0), j = Math.min(NY - 1, fj | 0), s = fi - i, t = fj - j, k = (j * W + i) * 2, q = k + W * 2;
    const x = (G[k] * (1 - s) + G[k + 2] * s) * (1 - t) + (G[q] * (1 - s) + G[q + 2] * s) * t, z = (G[k + 1] * (1 - s) + G[k + 3] * s) * (1 - t) + (G[q + 1] * (1 - s) + G[q + 3] * s) * t, l = Math.hypot(x, z) || 1, r = flare(v, a) + e; return [x * (1 + r / l), y, z * (1 + r / l)]; };
  couds(A, tricote((u, v) => at(v, a0 + (u > .9999995 ? 0 : u) * TAU), U, V, tint, (x, y, z) => [x, 0, z]), w);
  A.solid(O, dessus(sheet((u, v) => at(mix(from, .985, v), a0 + u * TAU, -.012), 48, 6, { th: .001 }), (x, y, z) => [-x, 0, -z]), lin, 0, 0, 0, 0, 0, 0, { weight: w });
  return { at, w, sew(v, a, geo, c, k = .006, mat, pente = 0) { const p = at(v, a), q = at(v + .03, a), s = sin(a), z = cos(a), e0 = Math.atan2((q[0] - p[0]) * s + (q[2] - p[2]) * z, p[1] - q[1]), e = pente ? Math.max(-pente, Math.min(pente, e0)) : e0, W = pente ? w(p) : w; A.solid(O, geo.rotateX(-e).rotateY(a), c, p[0] + s * k, p[1], p[2] + z * k, 0, 0, 0, { weight: W, mat }); } }; };
/** Manche à motif, dessus seul, doublée près du poignet. out(v, a, x) : ampleur et relief, de l'épaule (0) au bout (1), x : mètres depuis l'épaule. Passé le poignet, le bord suit la main. Le bras est mesuré sur une grille large (20 × 26). */
const manche = (A, B, u0, u1, out, U, V, tint, lin = NOIR) => { const v0 = A.v(B, u0), v1 = A.v(B, u1), J = A.at(B.side + "Arm"), v2 = B.end, dir = A.at(B.side + "Hand").sub(A.at(B.side + "ForeArm")).normalize(), E = A.at(B.side + "Hand"), w = p => { const x = (p[0] - E.x) * dir.x + (p[1] - E.y) * dir.y + (p[2] - E.z) * dir.z, k = ss(-.02, .05, x) * .85, L = B.weight(p, Math.min(v2, Math.max(v0, Math.hypot(p[0] - J.x, p[1] - J.y, p[2] - J.z)))); return k > .003 ? [...L.map(([b, q]) => [b, q * (1 - k)]), [B.side + "Hand", k]] : L; }, NA = 20, NV = 26, W = NA + 1, G = new Float32Array(W * (NV + 1) * 6);
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NA; i++) { const v = mix(v0, v1, j / NV), a = i / NA * TAU, p = B.at(v, a), n = B.normal(v, a); G.set(p, (j * W + i) * 6); G.set(n, (j * W + i) * 6 + 3); }
  const f = (v, a, e = 0) => { const ua = a / TAU, fi = (ua - Math.floor(ua)) * NA, fj = Math.min(1, Math.max(0, v)) * NV, i = Math.min(NA - 1, fi | 0), j = Math.min(NV - 1, fj | 0), s = fi - i, t = fj - j, k = (j * W + i) * 6, q = k + W * 6, o = out(v, a, mix(v0, v1, v)) + e, R = [0, 0, 0];
    for (let c = 0; c < 3; c++) R[c] = (G[k + c] * (1 - s) + G[k + 6 + c] * s) * (1 - t) + (G[q + c] * (1 - s) + G[q + 6 + c] * s) * t + ((G[k + 3 + c] * (1 - s) + G[k + 9 + c] * s) * (1 - t) + (G[q + 3 + c] * (1 - s) + G[q + 9 + c] * s) * t) * o; return R; };
  const ref = s => (x, y, z) => { const c = B.axis(mix(v0, v1, .5)).p; return [(x - c.x) * s, (y - c.y) * s, (z - c.z) * s]; };
  couds(A, tricote((u, v) => f(v, (u > .9999995 ? 0 : u) * TAU), U, V, tint, ref(1)), w);
  A.solid(O, dessus(sheet((u, v) => f(.78 + .22 * v, u * TAU, -.007), 14, 2, { th: .001 }), ref(-1)), lin, 0, 0, 0, 0, 0, 0, { weight: w }); return f; };
/** Rangée de carrés au crochet : dans chaque carré, lisière (0), tour extérieur (1), cœur (2). Clé = carré × 4 + tour ; chaque bord est net. */
const granny = (n, b = .07, r = .29) => [[0, 0], ...Array.from({ length: n }, (_, i) => [[b, 0], [b, 1], [r, 1], [r, 2], [.5, 2], [1 - r, 2], [1 - r, 1], [1 - b, 1], [1 - b, 0]].map(([x, k]) => [(i + x) / n, i * 4 + k])).flat(), [1, n * 4 - 4]];
/** Tirage des carrés : trois couleurs par carré, jamais le même tour extérieur chez deux voisins (loop : la dernière colonne touche la première). */
const tirage = (nu, nv, seed, loop) => { let s = seed; const G = [], rnd = () => (s = s * 16807 % 2147483647) % 6;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { let a, b, c, n = 0;
    do { a = rnd(); n++; } while (n < 60 && ((i && G[j * nu + i - 1][0] === a) || (j && G[(j - 1) * nu + i][0] === a) || (loop && i === nu - 1 && G[j * nu][0] === a)));
    do b = rnd(); while (b === a); do c = rnd(); while (c === a || c === b); G.push([a, b, c]); }
  return G; };
/** Couleur d'un point du crochet : lisière noire, puis les deux tours du carré. */
const maille = (G, nu) => (i, j) => { const l = Math.min(i & 3, j & 3); return l ? LAINE[G[(j >> 2) * nu + (i >> 2)][l - 1]] : NOIR; };
/** Petit dôme au cœur d'un carré (axe +Z). */
const coeur = (r = .021) => lat([[r, -.002], [r * .72, r * .25], [0, r * .36]], 7).rotateX(PI / 2);
/** Bouton rond (axe +Z). */
const bouton = (r, n = 12) => lat([[r * .94, -.002], [r, r * .2], [r * .8, r * .5], [0, r * .5]], n).rotateX(PI / 2);
/** Fil posé sur une manche ou une jambe : chemin [[u, angle, dehors], …], pesé comme la surface. */
const fil = (A, Q, path, w, c, o = {}) => { const u0 = path[0][0], u1 = path[path.length - 1][0]; A.lock(path.map(([u, a, e]) => Q.at(A.v(Q, u), a, e)), w, c, { n: 5, k0: 1, weight: (p, t) => Q.weight(p, A.v(Q, mix(u0, u1, t))), ...o }); };
/** Aiguille à tricoter : pointe en bas, tête ronde en haut (axe +Y, longueur len). */
const aiguille = len => lat([[0, -len / 2], [.0064, -len / 2 + .035], [.0064, len / 2 - .014], [.017, len / 2 - .012], [.019, len / 2 - .003], [.014, len / 2 + .007], [0, len / 2 + .01]], 10);
/** Grosse bague : anneau d'or et cabochon sur la première phalange d'un doigt (f : Index, Middle, Ring, Pinky). */
const bague = (A, s, f, c, r = .0105) => { const n = s + "Hand" + f, a = A.at(n + "1"), b = A.at(n + "2"), dir = b.clone().sub(a).normalize(), p = b.clone().sub(a).multiplyScalar(.5), o = s === "Left" ? 1 : -1, up = new T.Vector3(o * .77, .64, 0);
  up.addScaledVector(dir, -up.dot(dir)).normalize(); const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), dir));
  A.solid(n + "1", new T.TorusGeometry(r, .003, 6, 12), GOLD, p.x, p.y, p.z, e.x, e.y, e.z, M); A.solid(n + "1", ball(r * .72, 8), c, p.x + up.x * r * 1.05, p.y + up.y * r * 1.05, p.z + up.z * r * 1.05, 0, 0, 0, S); };
/** Rangées d'un tricot, de haut en bas : [[hauteur en points, clé, coupes], …]. Bord net entre deux rangées ; coupes > 1 pour une zone unie qui doit plier. */
const rangs = L => { const tot = L.reduce((s, x) => s + x[0], 0), R = []; let y = 0; for (const [h, k, cut = 1] of L) { for (let q = 0; q <= cut; q++) R.push([(y + h * q / cut) / tot, k]); y += h; } return R; };
/** Motif en points : lignes de texte (X = point de couleur), répété tous les per points, décalé de shift. fg peut dépendre de la colonne. */
const pix = (rows, per, bg, fg, shift = 0) => rows.map(r => i => r[((i - shift) % per + per) % per] === "X" ? (typeof fg === "function" ? fg(i) : fg) : bg);
/** Grain du tricot : une colonne sur deux est plus sombre, ce qui dessine des côtes. F : une fonction de couleur par rangée. */
const tricot = (F, grain = .86) => { const C = new Map(), t = (c, k) => { let x = C.get(c + k); if (!x) C.set(c + k, x = shade(c, k)); return x; }; return (i, j, u, v, q) => t(F[j](i), q & 1 ? grain : 1); };
/** Bonnet côtelé posé sur le crâne (repère : centre du crâne). r : rayon du crâne, bas : hauteur du bord, haut : sommet, n côtes. */
const bonnet = (r, bas, haut, c, n = 16, gonfle = .012) => dessus(sheet((u, v) => { const a = u * TAU, t = v * PI / 2, R = (r + gonfle) * cos(t) ** .7 * (1 + .012 * sin(a * n) * (1 - v)); return [sin(a) * R, mix(bas, haut, sin(t) ** .95), cos(a) * R]; }, n * 4, 9, { th: .002, tint: (u, v) => shade(c, .9 + .1 * sin(u * TAU * n) * (1 - v * .6)) }), (x, y, z) => [x, y, z]);
/** Revers roulé d'un bonnet : boudin côtelé autour du crâne (R : rayon du tour, r : grosseur, h : demi-hauteur). */
const revers = (R, r, h, c, n = 16) => dessus(sheet((u, v) => { const a = u * TAU, q = v * TAU, k = R + r * cos(q) * (1 + .05 * sin(a * n)); return [sin(a) * k, h * sin(q), cos(a) * k]; }, n * 4, 8, { th: .002, tint: u => shade(c, .84 + .16 * sin(u * TAU * n)) }), (x, y, z) => { const l = Math.hypot(x, z) || 1; return [x - x / l * R, y, z - z / l * R]; });
/** Torsade : deux brins qui tournent comme une corde. x de −1 à 1 en travers, ph : phase le long. Renvoie le relief, de 0 à 1. */
const corde = (x, ph) => { let h = 0; for (let k = 0; k < 2; k++) { const f = ph + k * PI, z = cos(f); if (z > 0) h = Math.max(h, Math.exp(-(((x - .46 * sin(f)) / .36) ** 2)) * z ** .45); } return h * (1 - ss(.82, 1, abs(x))); };
const tour = x => x - TAU * Math.round(x / TAU);
/** Colonnes d'un tricot à torsades : serrées sur chaque torsade (centres C, demi-largeur hw), plus lâches entre elles. Angles de a0 à a0 + un tour. */
const colonnes = (C, hw, a0, pas, n = 9) => { const L = [a0, a0 + TAU]; for (const c of C) { const m = a0 + ((c - a0) % TAU + TAU) % TAU; for (let k = 0; k < n; k++) L.push(m + hw * (k / (n - 1) * 2 - 1)); L.push(m - hw * 1.22, m + hw * 1.22); }
  L.sort((x, y) => x - y); const R = []; for (let i = 0; i < L.length; i++) { if (i && L[i] - L[i - 1] < 1e-4) continue; if (i) { const g = L[i] - R[R.length - 1], q = Math.ceil(g / pas - .2); for (let k = 1; k < q; k++) R.push(L[i - 1] + (L[i] - L[i - 1]) * k / q); } R.push(L[i]); }
  return R.filter(x => x >= a0 - 1e-6 && x <= a0 + TAU + 1e-6).map((x, i) => [(x - a0) / TAU, i]); };
/** Moufle : un seul fourreau qui suit le majeur, et un pouce. Elle se replie avec les doigts. */
const moufle = (A, s, c) => { const P = n => A.at(s + n), h = P("Hand"), m1 = P("HandMiddle1"), m2 = P("HandMiddle2"), m3 = P("HandMiddle3"), ax = m1.clone().sub(h).normalize(), dir = m3.clone().sub(m2).normalize();
  const cote = P("HandIndex1").sub(P("HandPinky1")).normalize(), nrm = new T.Vector3().crossVectors(ax, cote).normalize(), V = (...L) => L.map(v => [v.x, v.y, v.z]), B = n => s + "Hand" + n;
  const w = (x, t) => { const k1 = ss(.42, .58, t), k2 = ss(.6, .73, t), k3 = ss(.77, .9, t); return [[s + "Hand", 1 - k1], [B("Middle1"), k1 * (1 - k2)], [B("Middle2"), k2 * (1 - k3)], [B("Middle3"), k3]].filter(q => q[1] > .003); };
  A.lock(V(h.clone().addScaledVector(ax, -.035), h, h.clone().lerp(m1, .5), m1, m2, m3, m3.clone().addScaledVector(dir, .036)), [.035, .04, .046, .049, .046, .04, .015], c, { n: 12, m: 22, flat: .62, face: [nrm.x, nrm.y, nrm.z], k0: 1, weight: w });
  const t1 = P("HandThumb1"), t2 = P("HandThumb2"), t3 = P("HandThumb3"), td = t3.clone().sub(t2).normalize(), wt = (x, t) => { const k1 = ss(.15, .35, t), k2 = ss(.42, .58, t), k3 = ss(.66, .82, t); return [[s + "Hand", 1 - k1], [B("Thumb1"), k1 * (1 - k2)], [B("Thumb2"), k2 * (1 - k3)], [B("Thumb3"), k3]].filter(q => q[1] > .003); };
  A.lock(V(h.clone().lerp(t1, .4), t1, t2, t3, t3.clone().addScaledVector(td, .024)), [.019, .021, .02, .018, .008], c, { n: 8, m: 14, k0: 1, weight: wt }); };
/** Pompon : boule de brins, un peu ébouriffée. */
const pompon = (r, c, n = 7) => dessus(sheet((u, v) => { const a = u * TAU, t = .03 + v * (PI - .06), k = r * (1 + .07 * sin(a * n + t * 5) * sin(t * n)); return [sin(a) * sin(t) * k, cos(t) * k, cos(a) * sin(t) * k]; }, n * 4, n * 2, { th: .002, tint: (u, v) => shade(c, .88 + .12 * sin(u * TAU * n + v * PI * 5) * sin(v * PI * n)) }), (x, y, z) => [x, y, z]);
/** Teinte ombrée, gardée d'un sommet à l'autre : une même laine n'est calculée qu'une fois. */
const TEINTES = new Map(), teinte = (c, k) => { const q = Math.round(k * 48); let L = TEINTES.get(c); if (!L) TEINTES.set(c, L = []); return L[q] || (L[q] = shade(c, q / 48)); };
/** Étoffe pliée le long d'un chemin (écharpe, bord d'un bonnet). P(s) : point, s de 0 à 1 ; dehors(s) : direction de l'extérieur ; coupe(a, s) → [vers le dehors, en travers] ;
 *  V : rangées [s, clé], tint(clé, s, a) ; biais : les rayures partent de travers. nu : points autour. */
const etoffe = (P, dehors, coupe, V, tint, { nu = 24, biais = 0 } = {}) => { const e = 1 / 480, t = new T.Vector3(), n = new T.Vector3(), c = new T.Vector3(), L = Array.from({ length: 481 }, (_, k) => P(k * e)), au = s => { const k = Math.min(479, s * 480 | 0), f = s * 480 - k, a = L[k], b = L[k + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  return tricote((u, s0) => { const a = (u > .9999995 ? 0 : u) * TAU, s = Math.min(1, Math.max(0, s0 + biais * sin(a) * ss(0, .04, s0) * ss(1, .96, s0))), p = au(s), q = au(Math.min(1, s + e)), o = au(Math.max(0, s - e)), [x, y] = coupe(a, s), d = dehors(s);
    t.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); n.set(d[0], d[1], d[2]).addScaledVector(t, -(d[0] * t.x + d[1] * t.y + d[2] * t.z)).normalize(); c.crossVectors(n, t);
    if (c.y < 0) c.negate(); return [p[0] + n.x * x + c.x * y, p[1] + n.y * x + c.y * y, p[2] + n.z * x + c.z * y]; }, even(nu), V, (i, j, u, s) => tint(j, s, u * TAU), (x, y, z) => { const p = P(.5); return [x - p[0], y - p[1], z - p[2]]; }); };
/** Pan d'étoffe qui tombe droit devant (s = 1) ou derrière (s = -1), avec sa pleine largeur dès le départ. cx : milieu, l : largeur, de la hauteur top à bas.
 *  creux : le bas revient vers la jambe. suit : part du mouvement des épaules (0 : il ignore les bras). Il passe par-dessus la jupe. Renvoie { at(u, y), w }. */
const pan = (A, { cx, l, top, bas, s = 1, out = .03, V, tint, th = .014, jupe = 1.08, evase = .15, creux = 0, suit = 0, mollet = [.35, .7, .7], retient = [.03, .03, .03], milieu = [0, 0, 0], bord = .06 }) => { const B = A.torso, hy = A.at("LeftUpLeg").y, NY = 24, NX = 6, Z = []; let L;
  for (let j = 0; j <= NY; j++) { const y = mix(top, bas, j / NY); if (y > .955 || !L) L = Array.from({ length: 17 }, (_, k) => { const p = B.at(Math.max(.955, y), (s > 0 ? 0 : PI) + mix(-.5, 1.35, k / 16) * s * Math.sign(cx), out); return [p[0], p[2] * s]; }).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i <= NX; i++) { const x = cx + (i / NX - .5) * l; let k = 0; while (k < 15 && L[k + 1][0] < x) k++; const q = Math.min(1, Math.max(0, (x - L[k][0]) / (L[k + 1][0] - L[k][0] || 1))), z = mix(L[k][1], L[k + 1][1], q), pas = (top - bas) / NY; Z.push(j ? Math.max(z, Z[(j - 1) * (NX + 1) + i] - pas * .28) : z); } }
  const surf = (u, y) => { const f = Math.min(1, Math.max(0, (top - y) / (top - bas))) * NY, j = Math.min(NY - 1, f | 0), g = u * NX, i = Math.min(NX - 1, g | 0), a = f - j, b = g - i, k = j * (NX + 1) + i, t = Math.max(0, jupe - y) / .32; return mix(mix(Z[k], Z[k + 1], b), mix(Z[k + NX + 1], Z[k + NX + 2], b), a) + evase * Math.min(1, t) ** 1.1 + .012 * ss(0, .1, t) - creux * ss(.78, .58, y); };
  const at = (u, y, e = 0) => [cx + (u - .5) * l, y, (surf(u, y) + e) * s], U = Array.from({ length: 27 }, (_, i) => [i / 26, i]);
  // milieu, bord : partage entre les deux cuisses en haut, à 0,80 m et en bas.
  // sous l'ourlet de la jupe : part du mollet (mollet) et part du bassin (retient) à 0,70, 0,62 et 0,52 m ; le bout se pose sur la cuisse levée puis retombe devant le genou
  const pal = (T, y) => { const t = Math.min(2.999, Math.max(0, (.78 - y) / .086)), i = t | 0; return mix(i ? T[i - 1] : 0, T[i], t - i); }, w = p => { if (p[1] > hy + .055) return B.weight([p[0] * suit, p[1], p[2]], p[1]); const h = ss(-.055, .1, hy - p[1]) * .97 * (1 - pal(retient, p[1])), m = mix(milieu[1], p[1] > .8 ? milieu[0] : milieu[2], Math.min(1, p[1] > .8 ? (p[1] - .8) / .15 : (.8 - p[1]) / .2)), q = ss(m - bord, m + bord, p[0]), g = pal(mollet, p[1]); return [["Hips", 1 - h], ["LeftUpLeg", h * q * (1 - g)], ["RightUpLeg", h * (1 - q) * (1 - g)], ["LeftLeg", h * q * g], ["RightLeg", h * (1 - q) * g]].filter(x => x[1] > .003); };
  couds(A, tricote((u, v) => { const q = (u > .9999995 ? 0 : u) * 2, y = mix(top, bas, v); return q < 1 ? at(q, y, .0022 * cos(q * 13 * PI) * (v < 1 ? 1 : 0)) : at(2 - q, y, -th); }, U, V, tint, (x, y, z) => [0, 0, s]), w); return { at, w }; };
/** Écusson ovale cousu sur une manche déjà habillée : il reprend l'épaisseur, les plis (fold) et le poids de la manche point par point, 3 mm au-dessus :
 *  il plie avec elle et ne peut pas s'en décoller. u et a : centre, w et h : taille en mètres, C : couleurs des rayures. */
const ecusson = (A, B, u, a, w, h, C, { bord = NOIR, fold = 0 } = {}) => { const v0 = A.v(B, u), R = .075, n = 16, k = C.length, U = Array.from({ length: n + 1 }, (_, i) => [i / n, 0]), V = Array.from({ length: k * 5 }, (_, q) => [((q / 5 | 0) + (q % 5) / 4) / k, q / 5 | 0]), vu = [];
  const pli = (v, t) => fold * (bell(v - B.L1, .05) + bell(v - B.end + .05, .05) * .5 + .15) * (sin(v * 190 + sin(t) * 2.2) * (.55 + .45 * cos(t)) + .5 * sin(v * 83 + t * 2)), sur = (v, t, e) => B.at(v, t, B.thick(v) + pli(v, t) + e);
  const f = (x, y) => { const Y = y * 2 - 1, X = (x * 2 - 1) * Math.sqrt(Math.max(0, 1 - Y * Y)), v = v0 + Y * h / 2; vu.push(v); return sur(v, a + X * w / 2 / R, .003 + .0025 * Math.max(0, 1 - X * X - Y * Y) ** .5); }, P = B.axis(v0).p;
  const g = tricote(f, U, V, (i, j, x, y, m) => shade(C[j], m & 1 ? .82 : 1), (x, y, z) => [x - P.x, y - P.y, z - P.z], false), m = g.userData.uniq; let q = 0; A.solid(O, g, "#ffffff", 0, 0, 0, 0, 0, 0, { weight: p => B.weight(p, vu[m[q++]]) });
  A.lock(Array.from({ length: 33 }, (_, i) => { const t = i / 32 * TAU; return sur(v0 + cos(t) * h / 2, a + sin(t) * w / 2 / R, .0022); }), [.004, .004, .004], bord, { n: 5, m: 40, k0: 1, weight: (p, t) => B.weight(p, v0 + cos(t * TAU) * h / 2) }); };
/** Chevelure, barbe ou cagoule sculptée : a de a0 à a1 (0 = devant), du bord haut lim0(a) au bord bas lim1(a) (angles depuis le sommet du crâne).
 *  lift(a, t) : épaisseur en part du rayon, tint(a, t) : couleur. Le bord tombe droit sur la peau : son contour est net, sans dents. */
const coiffe = (A, m, { a0 = -PI, a1 = PI, lim0 = null, lim1, lift, tint, nu = 72, nv = 12, mat, y = 0, z = 0 }) => { const R = m.head.a, sy = m.head.sy || 1, boucle = a1 - a0 > TAU - .01, e = .012, bords = L => boucle ? L : [[0, 0], ...L.slice(1, -1).map(([x]) => [e + (1 - 2 * e) * x, 0]), [1, 0]];
  const U = boucle ? even(nu) : bords([[0, 0], [0, 0], ...even(nu).slice(1, -1), [1, 0], [1, 0]]), V = [...(lim0 ? [[0, 0]] : []), ...even(nv).map(([x]) => [e + (1 - 2 * e) * x, 0]), [1, 0]], t1 = v => Math.min(1, Math.max(0, (v - e) / (1 - 2 * e)));
  const f = (u, v) => { const a = boucle ? a0 + (u > .9999995 ? 0 : u) * TAU : mix(a0, a1, t1(u)), t = t1(v), h = Math.max(.02, mix(lim0 ? lim0(a) : 0, lim1(a), t)), r = R * (v > 1 - e / 2 || (lim0 && v < e / 2) || (!boucle && (u < e / 2 || u > 1 - e / 2)) ? .985 : 1 + lift(a, t)); return [sin(a) * sin(h) * r, cos(h) * r * sy, cos(a) * sin(h) * r]; };
  const g = tricote(f, U, V, (i, j, u, v) => tint(boucle ? a0 + u * TAU : mix(a0, a1, t1(u)), t1(v)), (x, y, z) => [x, y, z], boucle); H(A, g, "#ffffff", 0, m.head.oy + y, z, { mat }); };
/** Épaisseur d'une manche : la laine se pose à plat sur le dessus de l'épaule et garde son ampleur dessous (aucune corne quand le bras pend). */
const epaule = (e, a, x, k = .016) => e - k * Math.max(0, sin(a)) * (1 - ss(.03, .2, x));

/** Fiches : couleurs et tête. s1_x: fiche({ skin, coat, pants, shoe, trim, face: { eyes, brow, hair, mouth, calotte: false } }) (calotte: false si tu sculptes la chevelure).
 *  Garde la forme « s1_x: fiche( ». */
export const FICHES = {
  s1_pelote: fiche({ skin: "#e8c3a4", coat: FRAISE, pants: NOIR, shoe: BLANC, trim: TURQ, face: { eyes: "#8fa3b8", brow: "#b9bdca", hair: "#dfe3ea", mouth: "#c4506a", ears: true, angry: .05, calotte: false } }),
  s1_gus: fiche({ skin: "#a9713f", coat: "#f7ead2", pants: "#b9783f", shoe: "#efe2c4", trim: "#e3263a", face: { eyes: "#5a3a22", brow: "#17131c", hair: "#17131c", mouth: "#7a3b34", ears: true, calotte: false } }),
  s1_come: fiche({ skin: "#ffd9c8", coat: ECRU, pants: "#2a2a33", glove: "#ff4b2e", shoe: ECRU, trim: "#ff4b2e", face: { eyes: "#6fae1f", brow: "#b5531f", hair: "#d2622a", mouth: "#b5524a", ears: false, calotte: false } }),
  s1_ninon: fiche({ skin: "#7d4d35", coat: "#fff1de", pants: LILAS, shoe: "#fff1de", trim: FRAISE, face: { eyes: "#8a5a2e", brow: "#17131c", hair: "#17131c", mouth: "#c2403a", ears: false, calotte: false } }),
};

/** Coupes : s1_x: { morph: "femme", spec: { … }, make(A, c, m) { … } }. Garde la forme « s1_x: { morph ». Morphologie prévue par le plan : Mamie Pelote = femme, Gus Jacquard = fort, Côme Torsade = fin, Ninon Pompon = femme. */
export const COUPES = {
  // Mamie Pelote : maxi-manteau de carrés au crochet, chignon traversé de deux aiguilles, grosses baskets. La pelote dépasse de la poche : le manteau n'est pas fini.
  s1_pelote: { morph: "femme", nails: FRAISE, spec: { shoulder: 16.9, waist: 1.1, slope: 2.6 }, make(A, c, m) {
    const { skin, shoe } = c, oy = m.head.oy, LEN = 1.15, PERLE = "#fff4e4";
    // pantalon large à pinces, chaussettes rayées, col roulé noir à côtes (le manteau fermé cache le reste)
    legs(A, [[-.1, .004, NOIR], [.62, .004]], { fold: 0, n: 14, step: .07 }); A.wrap(A.torso, [[.868, .004, NOIR], [1, .008], [1.38, .008]], { cap0: true, fold: 0, n: 20, step: .09 });
    legs(A, [[.6, .004, NOIR], [1, .006], [1.3, .03], [1.6, .05], [1.72, .052], [1.72, .036, "#120f19"], [1.6, .03]], { fold: .006, n: 24, hang: true });
    legs(A, [[1.56, .004, FRAISE], [1.66, .004], [1.66, .004, ECRU], [1.74, .004], [1.74, .004, FRAISE], [1.82, .004], [1.82, .004, ECRU], [1.9, .004], [1.9, .004, FRAISE], [2.02, .005]], { fold: 0, n: 20 });
    A.wrap(A.torso, [[1.37, .006, NOIR], [1.46, .008], [1.558, .013], [1.558, 0, NOIR], [1.62, 0]], { fold: 0, n: 48, shade: (u, a) => .78 + .22 * (sin(a * 24) > 0) }); A.collar(NOIR, { y: 1.55, rx: .064, rz: .062, r: .017, tilt: .05, flat: 1.5, bumps: 20 });
    arms(A, [[1.4, .026, NOIR], [1.7, .026], [1.93, .008], [1.96, .005]], { fold: .004 });
    // manteau droit : 8 × 8 carrés, chacun bombé comme un coussin, un dôme au cœur
    const G = tirage(8, 8, 7, true), Q = manteau(A, { top: 1.462, len: LEN, out: .03, U: granny(8), V: granny(8), tint: maille(G, 8), from: .5, l0: .062, pend: 0, droit: .22, doux: .07,
      flare: (v, a) => .075 * ss(.08, 1, v) + .03 * bell(v - .31, .13) + .022 * bell(v - .56, .16) * bell(tour(a), .7) + .0045 * sin(PI * frac(a / TAU * 8)) * sin(PI * frac(v * 8)) }), w = Q.w;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) Q.sew((j + .5) / 8, (i + .5) / 8 * TAU, coeur(), LAINE[G[j * 8 + i][2]], .004, undefined, .7);
    // lisière du devant, boutons, ourlet festonné, encolure roulée
    A.lock(Array.from({ length: 9 }, (_, k) => Q.at(.03 + .965 * k / 8, 0, .006)), [.009, .01, .01, .009], NOIR, { n: 7, m: 32, k0: 1, weight: w });
    [[.21, CITRON], [.33, TURQ], [.45, MANDA], [.57, MENTHE]].forEach(([v, k]) => { Q.sew(v, d(5.5), bouton(.017), k, .007, undefined, .2); Q.sew(v, d(5.5), ball(.004, 6), NOIR, .0165, undefined, .2); });
    A.solid(O, sheet((u, t) => Q.at(1 + t * (.012 + .03 * abs(sin(u * 24 * PI)) ** .55) / LEN, u * TAU), 120, 2, { th: .012 }), NOIR, 0, 0, 0, 0, 0, 0, { weight: w });
    A.collar(NOIR, { y: 1.472, rx: .1, rz: .086, z: -.046, r: .013, tilt: .2, flat: 1.2 });
    // martingale au crochet dans le dos, plate sous un sac
    A.lock([-.5, -.25, 0, .25, .5].map(x => Q.at(.325, PI + x, .004)), [.022, .024, .024, .024, .022], NOIR, { n: 8, m: 14, k0: 1, flat: .22, weight: w }); Q.sew(.325, PI - .4, bouton(.021), FRAISE, .013); Q.sew(.325, PI + .4, bouton(.021), CITRON, .013);
    // poches plaquées ; la pelote dépasse de la poche droite et son fil remonte vers la manche
    both((s, i) => A.lock([-.33, -.17, 0, .17, .33].map(x => Q.at(.383 - .008 * cos(x * 4.6), d(22.5 * i) + x, .008 + .012 * cos(x * 4.6))), [.006, .0085, .009, .0085, .006], NOIR, { n: 7, m: 14, k0: 1, weight: w }));
    { const p = Q.at(.372, d(-22.5), .046), R = .054; A.solid(O, ball(R, 16), FRAISE, ...p, 0, 0, 0, { weight: w });
      [[.5, 0, .3], [1.2, .5, -.4], [-.4, 1.1, .9], [1.9, -.6, .2], [.9, 2, 1.4]].forEach(([rx, ry, rz], k) => A.solid(O, new T.TorusGeometry(R + .0006, .0042, 5, 20), shade(FRAISE, k % 2 ? .78 : 1.14), ...p, rx, ry, rz, { weight: w }));
      A.lock([[p[0] - .014, p[1] + .05, p[2] + .012], Q.at(.305, d(-20), .02), Q.at(.27, d(-38), .008), Q.at(.215, d(-36), .008), Q.at(.17, d(-56), .008), Q.at(.13, d(-60), .008), Q.at(.1, d(-80), .008)], [.0045, .0045, .0045, .0045], FRAISE, { n: 5, m: 34, k0: 1, weight: w }); }
    // manches au même point, trop longues d'une demi-main
    both((s, i) => { const B = A.arm[s], g = tirage(5, 4, i > 0 ? 3 : 5, true), e = v => .03 + .005 * v, U1 = 1.99;
      manche(A, B, -.2, U1, (v, a, x) => epaule(e(v), a, x), granny(5), granny(4), maille(g, 5));
      for (let j = 0; j < 4; j++) for (let q = 0; q < 5; q++) { const v = (j + .5) / 4; A.place(B, mix(-.2, U1, v), (q + .5) / 5 * TAU, epaule(e(v), (q + .5) / 5 * TAU, A.v(B, mix(-.2, U1, v))) + .002, coeur(.018), LAINE[g[j * 5 + q][2]]); }
      A.band(B, U1, NOIR, { w: .016, h: .006, out: e(1) - .003 }); });
    fil(A, A.arm.Right, [[.3, d(150), .031], [.62, d(60), .036], [.95, d(-30), .041], [1.3, d(-120), .044], [1.6, d(-210), .045], [1.86, d(-290), .045], [1.99, d(-350), .044]], [.0042, .0042, .0042, .0036], FRAISE, { m: 40 });
    // trois rangs de perles
    [[.04, 19, .0094], [.09, 23, .0098], [.15, 27, .0102]].forEach(([sag, n, r]) => { for (let k = 0; k < n; k++) { const a = mix(d(-78), d(78), k / (n - 1)); A.place(A.torso, 1.46 - sag * (.5 + .5 * cos(a * 1.154)) ** 1.25, a, .046 + r * .5, new T.SphereGeometry(r, 6, 4), PERLE, S); } });
    // chignon haut, deux aiguilles croisées
    // mèches peignées vers le chignon, en deux gris et une ombre : le modelé tient en plein soleil
    const G0 = "#b3bac8", G1 = "#d6dbe5", G2 = "#878fa3", nuque = line([[0, .24], [.2, .27], [.36, .42], [.45, .56], [.55, .6], [.72, .68], [1, .735]]), brin = a => .5 + .5 * sin(a * 21 + 1.6 * sin(a * 3 + .7) + .8 * sin(a * 8));
    coiffe(A, m, { lim1: nuque, nu: 132, nv: 11, lift: (a, t) => .05 - .022 * ss(.72, 1, t) + .011 * (brin(a) - .5) * ss(.12, .4, t), tint: (a, t) => { const b = brin(a), c = b < .3 ? blendColor(G2, G0, b / .3) : blendColor(G0, G1, (b - .3) / .7); return t > .9 ? blendColor(c, G2, (t - .9) * 4) : c; } });
    // chignon : une grosse mèche enroulée sur trois tours et demi, cœur plein, deux épingles à la base
    { const cz = -.026, by = oy + .148, TR = 3.45, sp = t => { const k = t * TR, q = Math.min(1, t * 1.02), R = .07 * Math.sqrt(Math.max(0, 1 - (q * .97) ** 1.9)) + .002, f = PI + k * TAU; return [sin(f) * R, by + .112 * q ** 1.12, cz + cos(f) * R]; }, L = Array.from({ length: 43 }, (_, k) => sp(k / 42));
      A.lock(L.map(([x, y, z]) => { const o = A.at("Head"); return [x + o.x, y + o.y, z + o.z]; }), [.006, .024, .0255, .025, .0235, .0215, .019, .015, .006], "#ffffff", { n: 9, m: 92, k0: 1, wind: 0 });
      const lot = A.lot(), n0 = lot.col.length / 3 - (93 * 9 + 2), c = new T.Color(); for (let i = 0; i < 93 * 9; i++) { c.set(blendColor(G2, G1, ss(-.75, .6, lot.nrm[(n0 + i) * 3 + 1]) * (.72 + .28 * sin((i % 9) / 9 * TAU * 3 + Math.floor(i / 9) * .11)))); lot.col[(n0 + i) * 3] = c.r; lot.col[(n0 + i) * 3 + 1] = c.g; lot.col[(n0 + i) * 3 + 2] = c.b; }
      H(A, lat([[.05, 0], [.052, .04], [.03, .08], [0, .088]], 12), G2, 0, by, cz);
      both((s, i) => { const c = i > 0 ? FRAISE : TURQ, x = .042 * i, y = by + .012, z = cz - .078; H(A, ball(.0145, 12), c, x, y, z, S); H(A, new T.TorusGeometry(.0145, .003, 6, 14), GOLD, x, y, z - .001, { ry: PI + .5 * i, ...M }); hl(A, [[x, y, z], [x * .4, y - .028, z - .012], [-x * .5, y - .05, z - .014]], [.0032, .0032, .0012], GOLD, { n: 6, m: 8, k0: 1, wind: 0, ...M }); }); }
    // mèches folles, couchées sur la nuque
    [[-.55, .3, .86], [-.2, -.2, .885], [.16, .26, .87], [.56, -.3, .86]].forEach(([x, k, b], q) => hl(A, [0, .3, .65, 1].map(t => { const a = PI + x + k * t * t, h = mix(.7, b, t) * PI, r = m.head.a * (1.024 + .03 * sin(PI * t)); return [sin(a) * sin(h) * r, oy + cos(h) * r * m.head.sy, cos(a) * sin(h) * r]; }), [.0075, .0085, .006, .0007], q % 2 ? G0 : G2, { n: 6, m: 9, k0: 1, wind: 0 }));
    H(A, aiguille(.32), "#ff7fae", .034, oy + .232, -.012, { rz: -.82, rx: -.12, ...M }); H(A, aiguille(.32), TURQ, -.034, oy + .232, -.04, { rz: .82, rx: -.12, ...M });
    // lunettes demi-lune au bout du nez, chaînette de perles
    both((s, i) => { H(A, new T.TorusGeometry(.026, .0032, 6, 16, PI).rotateZ(PI), GOLD, .044 * i, oy - .01, .161, { ry: .22 * i, ...M }); H(A, new T.CylinderGeometry(.003, .003, .054, 6).rotateZ(PI / 2), GOLD, .044 * i, oy - .01, .161, { ry: .22 * i, ...M });
      hl(A, [[.07 * i, oy - .009, .154], [.12 * i, oy - .004, .112], [.152 * i, oy + .004, .03]], [.0026, .0026, .0026], GOLD, { n: 6, m: 8, k0: 1, ...M });
      const ch = [[.153 * i, oy + .002, .03], [.157 * i, oy - .07, .004], [.134 * i, oy - .135, -.05], [.07 * i, oy - .172, -.09]]; hl(A, ch, [.0018, .0018, .0018], GOLD, { n: 5, m: 14, k0: 1, wind: 0, ...M });
      const C = new T.CatmullRomCurve3(ch.map(p => new T.Vector3(...p)), false, "centripetal"); for (const t of [.2, .38, .56, .74]) { const p = C.getPoint(t); H(A, ball(.0062, 7), PERLE, p.x, p.y, p.z, S); }
      H(A, ball(.0085, 8), PERLE, .153 * i, oy - .03, .008, S);
      // joues roses, pattes d'oie
      H(A, ball(.021, 10), blendColor(skin, FRAISE, .34), .079 * i, oy - .034, .118, { scale: [1, .62, .3], ry: .55 * i });
      for (const [y, e] of [[.016, .006], [.008, -.004]]) hl(A, [[.088 * i, oy + y, .127], [.101 * i, oy + y + e, .114]], [.0017, .0006], shade(skin, .7), { n: 5, m: 4, k0: 1 }); });
    hl(A, [[-.018, oy - .009, .168], [0, oy - .004, .171], [.018, oy - .009, .168]], [.0028, .0028, .0028], GOLD, { n: 6, m: 6, k0: 1, ...M });
    // grosses bagues
    bague(A, "Left", "Middle", TURQ); bague(A, "Left", "Index", FRAISE, .0098); bague(A, "Right", "Ring", CITRON); bague(A, "Right", "Middle", LILAS);
    A.shoes({ c: shoe, sole: BLANC, trim: FRAISE, toe: CITRON, laces: TURQ, size: 1.1, high: .058, wide: 1.1, ...S });
  } },
  // Gus Jacquard : énorme pull à empiècement rond, tricoté en vrais points. Douze nuages, trois avions en patrouille sur la poitrine, un seul rouge, en tête.
  s1_gus: { morph: "fort", nails: false, spec: { belly: .028, waist: 1.12, slope: 2 }, make(A, c, m) {
    const { skin, pants, shoe, trim: ROUGE } = c, CR = "#e8d3ab", hair = m.face.hair, oy = m.head.oy, ROSE = "#ff9fc4", CIEL = "#8fd0ff", MOUT = "#e0a52e", u1 = c => () => c;
    // velours à grosses côtes, revers ; bottines de daim à semelle crêpe
    legs(A, [[-.1, .002, pants], [.3, .004], [.62, .014], [1, .034], [1.72, .042], [1.72, .052, shade(pants, 1.1)], [1.9, .054], [1.9, .034, shade(pants, .6)], [1.8, .03]], { fold: .004, n: 32, step: .032, hang: true, shade: (u, a) => .8 + .2 * (sin(a * 16) > 0) });
    A.wrap(A.torso, [[.868, .002, pants], [1, .004], [1.06, .006], [1.06, .006, CR], [1.46, .004], [1.46, 0, skin], [1.62, 0]], { cap0: true, fold: 0, n: 24, step: .06 }); arms(A, [[1.55, 0, skin], [2, 0]], { fold: 0, n: 12, step: .06 });
    // les frises, comptées comme dans la boutique, sur 96 colonnes : trois avions vus de dessus, au-dessus de douze nuages. Les trois tiennent sur la poitrine, entre les deux bras :
    // le rouge en tête, les deux bleus derrière lui, un au-dessus, un en dessous. Son pointillé rouge passe entre eux, fait le tour du pull et un looping au milieu du dos.
    const ZIG = pix(["X...", ".X.X", "..X."], 4, CR, NUIT), NUAGE = pix(["...XX...", ".XXXXXX.", "XXXXXXX."], 8, CIEL, ROSE, 3), LOS = pix(["...X....", "..XXX...", ".XXXXX..", "..XXX...", "...X...."], 8, NUIT, ROSE, 1), PETIT = pix([".X..", "XXX.", ".X.."], 8, CR, ROSE, 4);
    const lu = (...L) => L, TETE = lu("......XXX....", "......XXX....", "X.....XXX....", "XX....XXXX..X", ".XXXXXXXXXX.X", "XXXXXXXXXX.XX", ".XXXXXXXXXX.X", "XX....XXXX..X", "X.....XXX....", "......XXX....", "......XXX...."),
      AILE = lu("....XX....", "....XX....", "X...XXX...", "XXXXXXXX.X", "XXXXXXXXXX", "XXXXXXXX.X", "X...XXX...", "....XX....", "....XX....");
    const VOL = [[-1, 4, TETE, ROUGE], [-13, 0, AILE, NUIT], [-13, 10, AILE, NUIT]], AVION = Array.from({ length: 19 }, (_, r) => i => { for (const [c, r0, D, t] of VOL) { const q = ((i - c) % 96 + 96) % 96, k = r - r0; if (k >= 0 && k < D.length && q < D[0].length) return D[k][q] === "X" ? t : CR; }
      const x = i - 48, l = Math.round(Math.hypot(x, r - 4.5) * 2) / 2; if (abs(x) < 6 && r < 10 && l >= 4 && l <= 4.5) return ((Math.atan2(r - 4.5, x) / TAU + 1.03) * 8) % 1 < .68 ? ROUGE : CR; if (r === 9 && (i < 83 ? i > 14 && i % 4 > 1 : i > 82 && i % 4 > 1)) return ROUGE; return CR; });
    const bord = [[1, u1(NUIT)], ...LOS.map(f => [1, f]), [1, u1(NUIT)]], points = [1, i => i % 8 === 1 ? NUIT : CR], uni = h => [h, u1(CR)], semis = n => Array.from({ length: n }, () => [points, uni(1), ...PETIT.map(f => [1, f]), uni(1)]).flat(), fine = [[1, u1(NUIT)], [1, i => i % 4 < 2 ? NUIT : ROSE], [1, u1(NUIT)]];
    const pull = L => [rangs(L.map(([h, , cut], k) => [h, k, cut])), tricot(L.map(x => x[1]))];
    const [V, tint] = pull([[1, u1(NUIT)], uni(1.6), ...AVION.map(f => [1, f]), uni(1), [1, u1(CIEL)], ...NUAGE.map(f => [1, f]), [1, u1(CIEL)], uni(1), ...ZIG.map(f => [1, f]), uni(1.4), ...semis(3), points, uni(1), ...fine, uni(1), ...bord]);
    const Q = manteau(A, { top: 1.5, len: .87, out: .028, U: cells(96, 1), V, tint, lin: NUIT, from: .55, calf: .3, l0: .05, plastron: .5, flare: (v, a) => .008 - .015 * ss(1.7, 2.5, abs(tour(a))) * ss(.48, .3, v) + .026 * bell(v - .5, .2) + .034 * ss(.45, .9, v) + .014 * bell(v - .68, .09) * ss(1.2, 2.4, abs(tour(a))) - .008 * ss(.9, 1, v) + .012 * bell(abs(tour(a)) - PI / 2, .5) * ss(.2, .07, v) });
    A.collar(NUIT, { y: 1.497, rx: .098, rz: .088, z: -.05, r: .024, tilt: .2, flat: 1.1 });
    // étiquette blanche cousue au bas du pull, côté gauche
    Q.sew(.955, d(62), new T.BoxGeometry(.03, .022, .004), "#ffffff", .004); Q.sew(.943, d(62), new T.BoxGeometry(.03, .004, .005), shade(CR, .7), .004);
    // manches : elles naissent SOUS le pull ; le ciel, le semis et la frise font le tour des bras (sans nuage ni avion : le compte est bon), poignets à losanges qui mangent un tiers de la main
    both(s => { const [Vm, tm] = pull([uni(9), [4, u1(CIEL)], uni(1), ...fine, uni(1), ...semis(2), points, uni(1), ...bord]);
      manche(A, A.arm[s], -.2, 2.24, (v, a, x) => epaule(.026, a, x, .02) + .016 * bell(v - .74, .13) - .002 * ss(.84, .9, v), cells(48, 1), Vm, tm, NUIT); });
    // bonnet docker moutarde roulé, cheveux courts, barbe courte et moustache
    { const ton = (a, t) => teinte(hair, .9 + .5 * (.5 + .5 * sin(a * 46 + t * 5))), PEAU = blendColor(skin, hair, .22);
      coiffe(A, m, { lim1: line([[0, .25], [.2, .27], [.36, .39], [.45, .54], [.5, .56], [.57, .52], [.72, .64], [1, .69]]), nu: 96, nv: 12, lift: (a, t) => .038 - .024 * ss(.62, 1, t), tint: (a, t) => blendColor(ton(a, t), PEAU, abs(a) > 1.5 ? .95 * ss(.8, 1, t) : 0) });
    H(A, bonnet(.148, .045, .172, MOUT), "#ffffff", 0, oy, -.006, { rx: -.16 }); H(A, revers(.156, .023, .03, MOUT), "#ffffff", 0, oy + .058, -.006, { rx: -.16 }); H(A, new T.BoxGeometry(.036, .022, .005), "#fff3dc", 0, oy + .082, .176, { rx: -.16 });
      coiffe(A, m, { a0: -1.5, a1: 1.5, lim0: line([[0, .7], [.09, .69], [.17, .61], [.3, .56], [.4, .5], [.48, .46]]), lim1: line([[0, .93], [.3, .88], [.4, .78], [.48, .6]]), nu: 72, nv: 11, lift: (a, t) => .045 * (.45 + .55 * sin(PI * mix(.08, .92, t)) ** .6) * (1 - .5 * ss(1, 1.5, abs(a))), tint: ton }); }
    both((s, i) => hl(A, [[.003 * i, oy - .036, .152], [.022 * i, oy - .038, .15], [.041 * i, oy - .047, .141], [.049 * i, oy - .064, .132]], [.005, .0068, .0052, .003], hair, { n: 7, m: 12, k0: 1 }));
    A.shoes({ c: shoe, sole: "#c9975a", trim: shade(shoe, .8), laces: pants, size: 1.1, high: .036, top: .17, wide: 1.08 });
  } },
  // Côme Torsade : une colonne écrue ton sur ton, de la cagoule à pompon jusqu'aux genoux. Vraies torsades en relief, deux moufles vermillon au bout d'un cordon.
  s1_come: { morph: "fin", nails: false, hands: false, spec: { shoulder: 18.2 }, make(A, c, m) {
    const { glove: VERM } = c, EC = "#ead8b4", hair = m.face.hair, oy = m.head.oy, R = m.head.a, LEN = .94, PER = .11, HW = d(11), A0 = d(90), CAB = [0, 32, -32, 64, -64, 180, 140, -140].map(d), GRAPH = "#454552";
    const C = new Map(), ton = k => { const q = Math.round(k * 40); let x = C.get(q); if (!x) C.set(q, x = shade(EC, q / 40)); return x; };
    // le relief se lit aussi dans la teinte : gorge sombre au bord des torsades, brins clairs, point de riz contrasté entre elles
    const creux = (r, k) => ton(r < 0 ? .34 : r ? .4 + .62 * ss(0, .8, r) : k & 1 ? .64 : .88);
    // pantalon large en maille lourde (la cuisse, cachée, est mince), chaussettes par-dessus, baskets montantes à semelle vermillon
    const L0 = A.lot().pos.length; legs(A, [[.55, -.034, GRAPH], [.76, -.022], [.9, -.01], [1.04, .012], [1.2, .038], [1.36, .052], [1.62, .066], [1.71, .06], [1.72, .04, shade(GRAPH, .6)], [1.66, .036]], { fold: .008, n: 32, step: .03, hang: true, shade: (u, a) => .74 + .26 * (sin(a * 16) > 0) });
    // le dedans du genou et du mollet s'efface : accroupi, il ne perce pas le pan de la robe tendu entre les jambes
    { const Q = A.lot().pos, hy = A.at("LeftUpLeg").y, ky = A.at("LeftLeg").y; for (let k = L0; k < Q.length; k += 3) { const u = (hy - Q[k + 1]) / (hy - ky); if (u > 1.62) continue; const B = A.leg[Q[k] > 0 ? "Left" : "Right"], c = B.axis(A.v(B, u)).p, x = Q[k] - c.x, z = Q[k + 2] - c.z, r = Math.hypot(x, z) || 1, e = 1 - Math.max(.78 * bell(u - .95, .16), .2 * ss(.96, 1.1, u) * ss(1.6, 1.05, u)) * ss(-.45, .55, -x * Math.sign(Q[k]) / r); Q[k] = c.x + x * e; Q[k + 2] = c.z + z * e; } }
    legs(A, [[1.6, .02, EC], [1.73, .03], [1.8, .04], [1.94, .036], [2.02, .03]], { fold: .008, n: 32, step: .03, shade: (u, a) => .7 + .3 * (sin(a * 16) > 0) });
    A.wrap(A.torso, [[.868, -.02, shade(EC, .46)], [.96, -.017], [.96, -.017, EC], [.98, -.016], [1.06, -.004], [1.14, .004], [1.5, .008]], { cap0: true, fold: 0, n: 20, step: .09 });
    // pull-robe : cinq torsades devant, trois dans le dos, point de riz entre elles, fentes sur les côtés, lisière noire
    const relief = (v, a) => { for (const k of CAB) { const x = tour(a - k) / HW; if (abs(x) < 1) return corde(x, v * LEN / PER * TAU + k * 2.3) * ss(.02, .14, v); if (abs(x) < 1.3) return -.16 * ss(.02, .14, v); } return 0; };
    const fente = a => bell(Math.min(abs(tour(a - PI / 2)), abs(tour(a + PI / 2))), .34);
    const U = colonnes(CAB, HW, A0, d(4.6)), V = [...even(80).map(([v]) => [v * .978, 0]), [.978, 1], [1, 1]];
    const Q = manteau(A, { top: 1.5, len: LEN, out: .03, U, V, lin: shade(EC, .42), from: .74, calf: .74, l0: [.074, .084, .09, .08], cx: [.012, .025, .051, .07], doux: .07, qa: .16, qb: .12, plastron: .74, pend: .45, a0: A0, bend: (v, a) => v - .055 * fente(a) * ss(.6, 1, v), flare: (v, a) => .004 + .036 * ss(.1, 1, v) + .02 * bell(v - .62, .1) * ss(1.2, 2.4, abs(tour(a))) + .022 * bell(v - .66, .16) * bell(tour(a), .8) + .021 * bell(tour(a), .9) * ss(.58, .85, v) + .013 * relief(v, a),
      tint: (i, j, u, v) => { if (j) return NOIR; return creux(relief(v, A0 + u * TAU), i + Math.round(v * 81.8)); } });
    // col cheminée, cagoule à côtes : seul l'ovale du visage est ouvert
    A.wrap(A.torso, [[1.5, .02, EC], [1.56, .028], [1.61, .032], [1.61, .018, shade(EC, .6)], [1.56, .014]], { fold: 0, n: 48, shade: (u, a) => .62 + .38 * (sin(a * 24) > 0) }); A.collar(EC, { y: 1.5, rx: .088, rz: .082, z: -.05, r: .03, tilt: .16, flat: 1.1 });
    const OV = 1, haut = a => abs(a) < OV ? (.56 - .2 * Math.sqrt(1 - (a / OV) ** 2)) * PI : .95 * PI, bas = a => abs(a) < OV ? (.56 + .2 * Math.sqrt(1 - (a / OV) ** 2)) * PI : .56 * PI, CAG = EC;
    const cote = a => .5 + .5 * sin(a * 24), laine = a => teinte(CAG, .56 + .46 * ss(.1, .8, cote(a)));
    coiffe(A, m, { lim1: haut, nu: 144, nv: 13, lift: (a, t) => .05 + .024 * cote(a) * ss(.02, .3, t), tint: laine });
    coiffe(A, m, { a0: -1.4, a1: 1.4, lim0: bas, lim1: () => .95 * PI, nu: 72, nv: 5, lift: a => .05 + .02 * cote(a), tint: laine });
    hl(A, Array.from({ length: 25 }, (_, k) => { const q = k / 24 * TAU, a = OV * sin(q), t = (.56 - .2 * cos(q)) * PI, r = R * 1.066; return [sin(a) * sin(t) * r, oy + cos(t) * r * m.head.sy, cos(a) * sin(t) * r]; }), [.0085, .0085, .0085], shade(EC, .7), { n: 7, m: 56, k0: 1 });
    H(A, pompon(.05, CAG), "#ffffff", 0, oy + R * m.head.sy * 1.06 + .04, -.012);
    // une mèche rousse dépasse sur le front
    hl(A, [[-.012, oy + .078, .146], [.014, oy + .064, .158], [.042, oy + .066, .156], [.062, oy + .084, .146], [.066, oy + .1, .138]], [.007, .0095, .009, .006, .002], hair, { n: 7, m: 14, k0: 1, tip: "#f08a4a" });
    hl(A, [[-.02, oy + .076, .146], [-.03, oy + .06, .157], [-.046, oy + .058, .154]], [.006, .007, .002], hair, { n: 6, m: 8, k0: 1, tip: "#f08a4a" });
    // manches trop longues, une torsade sur le dessus du bras ; moufles reliées par un cordon qui passe derrière la nuque
    both((s, i) => { const B = A.arm[s], L = 1.2 * B.L1 + 1.02 * B.L2, rel = (v, a) => { const x = tour(a - PI / 2) / d(25); return (abs(x) < 1 ? corde(x, v * L / PER * TAU + i) : abs(x) < 1.3 ? -.16 : 0) * ss(.2, .36, v); }, e = v => .027 + .012 * v;
      manche(A, B, -.2, 2.02, (v, a, x) => epaule(e(v), a, x, .027) + .011 * rel(v, a), colonnes([PI / 2], d(25), 0, d(26)), [...even(52).map(([v]) => [v * .965, 0]), [.965, 1], [1, 1]], (q, j, u, v) => { if (j) return NOIR; return creux(rel(v, u * TAU), q + Math.round(v * 52)); }, shade(EC, .5));
      moufle(A, s, VERM); A.band(B, 2.05, shade(VERM, .86), { w: .05, h: .007, out: .012, waves: 10 });
});
    // le cordon : un seul fil rond qui épouse la laine, d'une moufle à l'autre en passant derrière la nuque
    { const L = [], pose = (B, u, a, o) => { const v = A.v(B, u); L.push([B.at(v, a, o + .003), B.weight(B.point(v, a), v)]); }, bras = [[2.02, 142, .024], [1.9, 148, .036], [1.65, 152, .037], [1.35, 148, .035], [1, 146, .034], [.7, 150, .032], [.45, 150, .025], [.26, 144, .014], [.1, 134, .015]];
      const cote = i => { const B = A.arm[i > 0 ? "Left" : "Right"]; return () => bras.map(([u, a, o]) => [B, u, d(a), o]); }, cou = [[1.456, 128, .037], [1.464, 142, .034], [1.466, 160, .031], [1.464, 180, .031]].map(([y, a, o]) => [A.torso, y, a, o]);
      cote(1)().forEach(q => pose(...q)); [...cou, ...cou.slice(0, -1).reverse().map(([S, y, a, o]) => [S, y, 360 - a, o])].forEach(([S, y, a, o]) => pose(S, y, d(a), o)); cote(-1)().reverse().forEach(q => pose(...q));
      const n = L.length - 1, melange = (P, Q, k) => { const W = new Map(); for (const [b, x] of P) W.set(b, x * (1 - k)); for (const [b, x] of Q) W.set(b, (W.get(b) || 0) + x * k); return [...W].filter(q => q[1] > .01).sort((x, y) => y[1] - x[1]).slice(0, 4); };
      A.lock(L.map(q => q[0]), [.0052, .0052, .0052], VERM, { n: 6, m: n * 5, k0: 1, weight: (p, t) => { const x = Math.min(n - 1e-6, t * n), k = Math.floor(x); return melange(L[k][1], L[k + 1][1], x - k); } }); }
    A.shoes({ c: ECRU, sole: VERM, trim: BLANC, toe: BLANC, laces: shade(EC, .8), size: 1.06, high: .036, top: .165, wide: 1.04 });
  } },
  // Ninon Pompon : quatre mètres d'écharpe rayée en deux tours jusqu'au menton, pompon géant, bonnet à oreillettes, deux tresses. Tout le volume est en haut.
  s1_ninon: { morph: "femme", nails: FRAISE, spec: { bust: .02 }, make(A, c, m) {
    const { skin, pants: LIL, shoe } = c, CR = "#ecd6b2", MOHAIR = "#dfc196", SHORT = shade(LIL, .8), hair = m.face.hair, oy = m.head.oy, R = m.head.a, CIT = "#ffdf70", RAY = [FRAISE, CR, TURQ, CITRON, LILAS], cou = [["Spine2", .72], ["Neck", .28]], tete = A.at("Head");
    // collant crème à côtes, jambières rayées, baskets plates à semelle noire
    legs(A, [[-.1, .003, SHORT], [.36, .003], [.36, .003, CR], [2.02, .003]], { fold: 0, n: 20, step: .034, shade: (u, a) => .84 + .16 * (sin(a * 10) > 0) });
    legs(A, [[1.26, .012, FRAISE], [1.36, .02], [1.36, .02, CITRON], [1.5, .024], [1.5, .024, FRAISE], [1.64, .025], [1.64, .025, CITRON], [1.78, .024], [1.78, .024, FRAISE], [1.93, .02], [1.97, .012]], { fold: .009, n: 22, step: .03 });
    // cardigan court en grosse maille : colonnes de mailles visibles, bas et poignets en bord-côtes, lisière noire, boutons ronds en biais
    const maillot = (u, a, n) => .78 + .24 * sin(a * n + (frac(u * 20) < .5 ? .7 : -.7)), bc = (a, n) => .6 + .4 * ss(-.5, .4, sin(a * n));
    body(A, { pants: SHORT, top: MOHAIR, skin, waist: 1.085, neck: 1.46, loose: .02, belly: .024 }, { n: 72, step: .025, shade: (u, a) => u < 1.07 ? 1 : u < 1.145 ? bc(a, 18) : maillot(u, a, 18) });
    arms(A, [[-.2, .016, MOHAIR], [.04, .026], [.5, .032], [1, .028], [1.42, .038], [1.56, .036], [1.62, .02], [1.8, .02], [1.8, .014, NOIR], [1.87, .014], [1.87, 0, skin], [2, 0]], { fold: .0015, n: 32, step: .025, shade: (u, a) => u > 1.8 ? 1 : u > 1.6 ? bc(a, 8) : maillot(u * .27, a, 8) });
    A.band(A.torso, 1.082, NOIR, { w: .02, h: .006, out: .026 }); A.band(A.torso, 1.152, FRAISE, { w: .011, h: .003, out: .022, n: 60 }); A.band(A.torso, 1.17, TURQ, { w: .011, h: .003, out: .022, n: 60 });
    A.strap(A.torso, [[1.44, d(-2)], [1.33, d(-12)], [1.2, d(-24)], [1.09, d(-34)]], .013, NOIR, { out: .026, th: .004 });
    [[1.36, -9], [1.27, -17], [1.18, -26]].forEach(([y, a]) => A.place(A.torso, y, d(a - 7), .03, ball(.0135, 12), FRAISE, { ...S, scale: [1, 1, .55] }));
    // coudières rayées comme l'écharpe
    both(s => ecusson(A, A.arm[s], .98, d(180), .098, .108, [FRAISE, CR, TURQ, CITRON, LILAS], { fold: .0015 }));
    // jupe plissée lilas, ourlet noir
    A.skirt({ top: 1.08, len: .32, flare: .13, pleats: 16, depth: .016, c: LIL, alt: shade(LIL, .86), edge: NOIR, edgeW: .012, out: .02 });
    // l'écharpe : une étoffe pliée, pas un tube. Deux tours inclinés en sens contraire qui se croisent devant et sur la nuque, côtes dans la longueur, rayures de biais
    const T0 = d(24), TOURS = d(742), k2 = f => ss(d(330), d(410), f - T0 + d(24)), P = s => { const f = T0 + s * TOURS, k = k2(f), fin = ss(.93, 1, s), deb = ss(.05, 0, s), rx = mix(.124, .164, k) - .05 * (fin + deb), rz = mix(.114, .15, k) - .045 * (fin + deb);
      return [sin(f) * rx, 1.517 + .02 * (1 - k) * Math.max(0, cos(f)) + mix(.036, -.04, k) * sin(f + .25) - .02 * k * Math.max(0, cos(f)) + .012 * k * Math.max(0, -cos(f)) + .03 * fin + .004 * sin(f * 5.3), -.036 + cos(f) * rz]; };
    const versDehors = s => { const f = T0 + s * TOURS; return [sin(f), .34, cos(f)]; }, corps = s => (.35 + .65 * ss(0, .04, s) * ss(1, .96, s)), bosse = s => 1 + .13 * sin(s * 41) + .09 * sin(s * 67 + 1.3);
    const laine = (a, s) => .5 + .5 * cos(a * 8 + 1.1 * sin(s * 23)), RY = 17;
    A.solid(O, etoffe(P, versDehors, (a, s) => { const q = cos(a), r = corps(s), pl = .0042 * (laine(a, s) - .5) * r; return [(q >= 0 ? .036 : .02) * bosse(s) * r * q * abs(q) ** -.25 + pl * q, .058 * (2 - bosse(s)) * r * Math.sign(sin(a)) * abs(sin(a)) ** .8 + pl * sin(a)]; }, cells(RY, 6), (j, s, a) => teinte(RAY[(j * 2) % 5], .6 + .42 * laine(a, s)), { nu: 32, biais: .011 }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: cou });
    // le bout rentré : il ressort par-dessus le croisement, avec ses franges
    { const C = new T.CatmullRomCurve3([[.02, 1.53, .1], [-.012, 1.556, .142], [-.04, 1.53, .172], [-.06, 1.482, .181], [-.074, 1.43, .172]].map(p => new T.Vector3(...p)), false, "centripetal"), B = s => C.getPoint(s).toArray();
      A.solid(O, etoffe(B, () => [-.12, .25, 1], (a, s) => [.0085 * cos(a) + .0016 * cos(a * 10) * (s < 1 ? 1 : 0), .043 * mix(.3, 1, ss(0, .5, s)) * Math.sign(sin(a)) * abs(sin(a)) ** .75], cells(4, 4), (j, s, a) => teinte([FRAISE, TURQ, FRAISE, CITRON][j], .72 + .3 * (cos(a * 10) > 0)), { nu: 40 }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: cou });
      const [e, f] = [B(1), B(.96)], dx = e[0] - f[0], dy = e[1] - f[1], l = Math.hypot(dx, dy); for (let k = 0; k < 7; k++) { const q = (k - 3) * .0125, x = e[0] - dy / l * q, y = e[1] + dx / l * q, u = dx / l, v = dy / l; A.lock([[x - u * .004, y - v * .004, e[2]], [x + u * .024, y + v * .026, e[2] + .002], [x + u * .03, y + v * .052, e[2] - .003]], [.0062, .0054, .0026], CITRON, { n: 5, m: 4, k0: 1, weight: () => cou }); } }
    // un pan devant jusqu'aux genoux, un pan dans le dos à gauche : pleine largeur dès le départ, ils tombent droit ; franges
    const tombe = (cx, l, top, bas, s, k0, n, evase, out, suit, o = {}) => { const C = pan(A, { cx, l, top, bas, s, evase, out, suit, ...o, V: cells(n, 5), tint: (i, j, u, v, q) => teinte(RAY[(j + k0) % 5], q > 13 ? .7 : q & 1 ? .7 : 1.02) });
      for (let k = 0; k < 8; k++) { const u = (k + .5) / 8; A.lock([C.at(u, bas + .004, -.007), C.at(u, bas - .034, -.006), C.at(u + .02 * sin(k * 2.3), bas - .068, -.007)], [.0072, .0062, .003], RAY[(n - 1 + k0) % 5], { n: 5, m: 4, k0: 1, weight: C.w }); } };
    tombe(.062, .118, 1.475, .575, 1, 1, 8, .152, .046, .6, { creux: .046, mollet: [.12, .28, .46], retient: [.14, .05, .05], milieu: [.02, .012, 0], bord: .06 }); tombe(.098, .1, 1.475, .72, -1, 3, 6, .15, .042, 0);
    // frange noire en mèches rondes, bonnet à oreillettes rayé d'une seule pièce : il couvre les oreilles et la nuque
    const cotes = line([[0, .385], [.2, .4], [.33, .47], [.45, .6], [.55, .66], [.72, .7], [1, .72]]);
    coiffe(A, m, { lim1: a => cotes(a) + .05 * abs(sin(a * 5.5 + .9)) * (1 - ss(.8, 1.3, abs(a))), nu: 88, nv: 6, lift: (a, t) => .034 - .014 * ss(.8, 1, t), tint: (a, t) => teinte(hair, .9 + 1.1 * ss(.2, 1, abs(cos(a * 5.5 + .9))) * ss(.5, 1, t)) });
    const RB = R * 1.09, K = cos(-.1), Z = sin(-.1), B0 = (a, t, k = 1) => { const x = sin(a) * sin(t) * RB * k, y = cos(t) * RB * k * m.head.sy, z = cos(a) * sin(t) * RB * k; return [x, oy + y * K - z * Z, y * Z + z * K - .004]; };
    const bas = a0 => { const a = abs(tour(a0)); return (.355 + .33 * ss(.72, 2.1, a) + .175 * bell(a - 1.52, .27)) * PI; }, joue = (a0, t) => { const a = abs(tour(a0)); return 1 + .035 * bell(a - 1.52, .24) * ss(.5, .72, t / PI) + .02 * ss(1.9, 2.6, a) * ss(.5, .68, t / PI); }, hors = (x, y, z) => [x, y - oy, z];
    H(A, tricote((u, v) => { const a = PI + (u > .9999995 ? 0 : u) * TAU, t = Math.min(bas(a), Math.max(.02, v * .87 * PI)); return B0(a, t, joue(a, t) * (1 + .009 * cos(a * 24) * ss(.05, .3, v))); }, even(96), cells(8, 2), (i, j, u) => teinte(j % 2 ? LIL : CIT, .74 + .26 * ss(-.7, .5, cos((PI + u * TAU) * 24))), hors), "#ffffff", 0, 0, 0);
    // bord-côtes en relief tout autour, gansé de noir
    const bordP = (s, e = 0, k = 1) => { const a = PI + s * TAU, t = bas(a) + e; return B0(a, t, joue(a, t) * k); }, radial = s => { const p = bordP(s); return [p[0], (p[1] - oy) * .9, p[2]]; };
    H(A, etoffe(s => bordP(s, -.028, 1.012), radial, (a, s) => { const r = .8 + .2 * ss(-.4, .6, cos(s * TAU * 34)); return [.0105 * r * cos(a), .0165 * sin(a)]; }, even(136), (j, s) => teinte("#9a7fe6", .58 + .44 * ss(-.4, .6, cos(s * TAU * 34))), { nu: 8 }), "#ffffff", 0, 0, 0);
    hl(A, Array.from({ length: 65 }, (_, k) => bordP(k / 64, .055, 1.004)), [.006, .006, .006], NOIR, { n: 5, m: 84, k0: 1, wind: 0 });
    H(A, pompon(.08, FRAISE, 9), "#ffffff", 0, oy + (RB * m.head.sy + .064) * K, (RB * m.head.sy + .064) * Z - .004);
    both((s, i) => { // cordons : ils tombent devant, par-dessus l'écharpe, et leurs pompons reposent sur la poitrine
      const p = B0(i * 1.36, .8 * PI, 1.05), Lc = [[p[0] + tete.x, p[1] + tete.y, p[2]], [.126 * i, 1.612, .07], [.116 * i, 1.578, .132], [.1 * i, 1.52, .168], [.09 * i, 1.465, .174], [.086 * i, 1.42, .168]], suit = (x, t) => { const k = ss(.12, .55, t); return [["Head", 1 - k], ["Spine2", k]].filter(q => q[1] > .003); };
      A.lock(Lc, [.0048, .0048, .0048], shade(FRAISE, .86), { n: 6, m: 26, k0: 1, wind: 0, weight: suit }); A.solid(O, pompon(.036, FRAISE, 7), "#ffffff", .086 * i, 1.392, .174, .3, .5 * i, 0, { weight: [["Spine2", 1]] });
      // deux longues tresses noires, pointes fraise
      hl(A, [[.128 * i, oy - .085, .05], [.166 * i, oy - .16, .15], [.176 * i, oy - .26, .2], [.166 * i, oy - .36, .195], [.156 * i, oy - .46, .165], [.15 * i, oy - .52, .155]], [.02, .025, .019, .026, .019, .026, .019, .025, .018, .024, .017, .022, .008, .019, .012, .002], hair, { n: 9, m: 48, k0: 1, twist: 5 * i, tip: FRAISE }); });
    A.shoes({ c: shoe, sole: NOIR, trim: BLANC, toe: BLANC, laces: FRAISE, size: 1, high: .022, wide: 1.02 });
  } },
};

/** Casier : identifiant, nom, rareté, vendue en boutique (true) ou gagnée par quête (false). Lignes DÉFINITIVES, posées par le socle : n'y touche pas. */
export const CASIER = [
  ["s1_pelote", "Mamie Pelote", "super", true],
  ["s1_gus", "Gus Jacquard", "hard", true],
  ["s1_come", "Côme Torsade", "hard", false],
  ["s1_ninon", "Ninon Pompon", "medium", true],
];

/** Attitude du salon : s1_x: ["mannequin", { m: 1, ex: "cool" }] (nom d'une attitude de lobbyAttitudes.js, puis ses touches).
 *  Deux tenues ne peuvent pas avoir la même attitude avec les mêmes touches (test/corps.test.cjs). */
export const ATTITUDES = {
  s1_pelote: ["croise", { ex: "smirk", yaw: .2, h: [-.06, -.16] }],
  s1_gus: ["tasse", { ex: "happy", yaw: .16, sw: .1, H: { R: { at: "chest", p: [-.19, -.215, .3], f: [.75, .1, .6], n: [.65, 0, -.55], curl: "hold" }, L: { p: [.2, 1, .07], f: [-.1, -1, .2], n: [-1, 0, -.05], curl: "loose" } }, r: [-.4, -.85, .3, .4, .2, .9] }],
  s1_come: ["coucou", { ex: "kawaii", roll: -.09, yaw: .22, g: [[6, .6, 1.6, .75, { r: [-.7, .05, .35, -.1, 1, .2], h: [.14, -.05], roll: .05 }]] }],
  s1_ninon: ["rire", { ex: "joy", yaw: -.18, sw: .12 }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_pelote: "longue",
  s1_come: "longue",
  s1_ninon: "courte",
};
