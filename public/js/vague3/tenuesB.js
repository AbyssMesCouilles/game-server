// Vague 3, lot « tenues-b » : collection « Club Maille ». La rue passe aux aiguilles : tout est tricoté, tout est trop grand.
// Mêmes repères et mêmes outils que sugarParade.js. Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Contrôle du lot : LOT=tenues-b node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
import * as T from "three";
import { TAU, ss, mix, bell, shade, blendColor } from "../body.js";
import { line } from "../oldBodies.js";
import { d, both, legs, arms, body, ball, ring, lat, H, hl, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
import { trail, even, cells, bands, grid, cloth, cover, skull } from "../sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, frac = x => x - Math.floor(x);
const ECRU = "#f3ead8", NOIR = "#1f1a2a", NUIT = "#1b2444", FRAISE = "#ff5f8f", CITRON = "#ffd84a", TURQ = "#2fb3b8", LILAS = "#b9a4f2", MENTHE = "#6fd9b8", MANDA = "#ff9a3d", GOLD = "#f5b93f", BLANC = "#fffaf4";
const POP = [FRAISE, CITRON, MENTHE, TURQ, LILAS, MANDA], L = { mat: "main" }, M = { mat: "metal" }, S = { mat: "shiny" };

// ---------- Outils de la maille ----------
/** Dessus seul d'une étoffe à deux faces : moitié moins de sommets. ref(x, y, z) donne le dehors ; l'envers se double à part, en plus grossier. */
const dessus = (g, ref) => { const N = g.attributes.position.count / 2, I = g.index.array, J = [], h = new T.BufferGeometry(), p = g.attributes.position, n = g.attributes.normal, k = N >> 1;
  for (const a of ["position", "normal", "color"]) if (g.attributes[a]) h.setAttribute(a, new T.BufferAttribute(g.attributes[a].array.slice(0, N * 3), 3));
  const r = ref(p.getX(k), p.getY(k), p.getZ(k)), inv = r[0] * n.getX(k) + r[1] * n.getY(k) + r[2] * n.getZ(k) < 0;
  for (let i = 0; i < I.length; i += 3) if (I[i] < N && I[i + 1] < N && I[i + 2] < N) J.push(I[i], I[i + (inv ? 2 : 1)], I[i + (inv ? 1 : 2)]);
  if (inv) { const q = h.attributes.normal.array; for (let i = 0; i < q.length; i++) q[i] = -q[i]; }
  h.setIndex(J); g.dispose(); return h; };
/** Manteau ou pull fermé : dessus à motif pesé comme une étoffe longue, doublure sombre et grossière vers l'ourlet. Renvoie { at, sew, w }.
 *  a0 : angle de la couture (0 = devant), bend(v, a) : ourlet relevé par endroits (fentes), flare(v, a) : ampleur et relief. */
const manteau = (A, { top, len, out, flare, U, V, tint, lin = NOIR, from = .45, calf, a0 = 0, bend = null }) => { const B = A.torso, w = trail(A, calf), rad = (x, y, z) => [x, 0, z];
  const at = (v, a, e = 0) => { const y = Math.max(.022, top - len * (bend ? bend(v, a) : v)), p = B.at(Math.max(.955, y), a, out), l = Math.hypot(p[0], p[2]) || 1, r = flare(v, a) + e; return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; };
  A.solid(O, dessus(grid((u, v) => at(v, a0 + u * TAU), U, V, tint, .01), rad), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: w });
  A.solid(O, dessus(sheet((u, v) => at(mix(from, 1, v), a0 + u * TAU, -.012), 36, 6, { th: .001 }), (x, y, z) => [-x, 0, -z]), lin, 0, 0, 0, 0, 0, 0, { weight: w });
  return { at, w, sew(v, a, geo, c, k = .006, mat) { const p = at(v, a), q = at(v + .03, a), s = sin(a), z = cos(a), e = Math.atan2((q[0] - p[0]) * s + (q[2] - p[2]) * z, p[1] - q[1]); A.solid(O, geo.rotateX(-e).rotateY(a), c, p[0] + s * k, p[1], p[2] + z * k, 0, 0, 0, { weight: w, mat }); } }; };
/** Manche à motif, dessus seul, doublée près du poignet. out(v, a) : ampleur et relief, de l'épaule (0) au bout (1). */
const manche = (A, B, u0, u1, out, U, V, tint, lin = NOIR) => { const v0 = A.v(B, u0), v1 = A.v(B, u1), J = A.at(B.side + "Arm"), w = p => B.weight(p, Math.min(v1, Math.max(v0, Math.hypot(p[0] - J.x, p[1] - J.y, p[2] - J.z))));
  const f = (v, a, e = 0) => B.at(mix(v0, v1, v), a, out(v, a) + e), ref = s => (x, y, z) => { const c = B.axis(mix(v0, v1, .5)).p; return [(x - c.x) * s, (y - c.y) * s, (z - c.z) * s]; };
  A.solid(O, dessus(grid((u, v) => f(v, u * TAU), U, V, tint, .006), ref(1)), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: w });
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
const maille = (G, nu) => (i, j) => { const l = Math.min(i & 3, j & 3); return l ? POP[G[(j >> 2) * nu + (i >> 2)][l - 1]] : NOIR; };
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
/** Grain du tricot : une colonne de mailles sur deux est un peu plus sombre. F : une fonction de couleur par rangée. */
const tricot = (F, grain = .945) => { const C = new Map(), t = (c, k) => { let x = C.get(c + k); if (!x) C.set(c + k, x = shade(c, k)); return x; }; return (i, j) => t(F[j](i), i & 1 ? grain : 1); };
/** Bonnet côtelé posé sur le crâne (repère : centre du crâne). r : rayon du crâne, bas : hauteur du bord, haut : sommet, n côtes. */
const bonnet = (r, bas, haut, c, n = 16, gonfle = .012) => dessus(sheet((u, v) => { const a = u * TAU, t = v * PI / 2, R = (r + gonfle) * cos(t) ** .7 * (1 + .012 * sin(a * n) * (1 - v)); return [sin(a) * R, mix(bas, haut, sin(t) ** .95), cos(a) * R]; }, n * 4, 9, { th: .002, tint: (u, v) => shade(c, .9 + .1 * sin(u * TAU * n) * (1 - v * .6)) }), (x, y, z) => [x, y, z]);
/** Revers roulé d'un bonnet : boudin côtelé autour du crâne (R : rayon du tour, r : grosseur, h : demi-hauteur). */
const revers = (R, r, h, c, n = 16) => dessus(sheet((u, v) => { const a = u * TAU, q = v * TAU, k = R + r * cos(q) * (1 + .05 * sin(a * n)); return [sin(a) * k, h * sin(q), cos(a) * k]; }, n * 4, 8, { th: .002, tint: u => shade(c, .84 + .16 * sin(u * TAU * n)) }), (x, y, z) => { const l = Math.hypot(x, z) || 1; return [x - x / l * R, y, z - z / l * R]; });
/** Torsade : deux brins qui tournent comme une corde. x de −1 à 1 en travers, ph : phase le long. Renvoie le relief, de 0 à 1. */
const corde = (x, ph) => { let h = 0; for (let k = 0; k < 2; k++) { const f = ph + k * PI, z = cos(f); if (z > 0) h = Math.max(h, Math.exp(-(((x - .46 * sin(f)) / .36) ** 2)) * z ** .45); } return h * (1 - ss(.82, 1, abs(x))); };
const tour = x => Math.atan2(sin(x), cos(x));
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
/** Boudin rayé le long d'un chemin : P(s) point (s de 0 à 1), r(s) rayon, V rangées [s, clé], tint(clé, s, u). Dessus seul. */
const boudin = (P, r, V, tint, nu = 10, plat = 1) => { const e = 2e-3, t = new T.Vector3(), b = new T.Vector3(), f = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  return dessus(grid((u, s) => { const p = P(s), q = P(Math.min(1, s + e)), o = P(Math.max(0, s - e)), a = u * TAU, R = r(s); t.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); b.crossVectors(t, up).normalize(); f.crossVectors(b, t);
    const x = cos(a) * R, y = sin(a) * R * plat; return [p[0] + b.x * x + f.x * y, p[1] + b.y * x + f.y * y, p[2] + b.z * x + f.z * y]; }, even(nu), V, (i, j, u, s) => tint(j, s, u), .002), (x, y, z) => { const p = P(.5); return [x - p[0], y - p[1], z - p[2]]; }); };

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : une combinaison unie aux couleurs de la collection, pour que le jeu se lance et que la tenue s'équipe.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
import * as PROVISOIRE from "../sugarAtelierTenues.js";
const provisoireFiche = (coat, pants) => PROVISOIRE.fiche({ skin: "#f2c39f", coat, pants, shoe: "#3a2c34", trim: "#ffffff", face: { eyes: "#3f5f80", brow: "#5a3a2a", hair: "#5a3a2a", mouth: "#9a4a40" } });
const provisoireCoupe = morph => ({ morph, make(A, c) {
  PROVISOIRE.legs(A, [[-.1, .012, c.pants], [2.02, .014]]); PROVISOIRE.body(A, { pants: c.pants, top: c.coat, skin: c.skin });
  PROVISOIRE.arms(A, [[-.2, .02, c.coat], [1.62, .024], [1.62, 0, c.skin], [2, 0]]); A.shoes({ c: c.shoe, sole: "#ffffff" });
} });
// ===== fin du gabarit ================================================================================================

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
    const { skin, shoe } = c, hair = m.face.hair, oy = m.head.oy, LEN = 1.15, PERLE = "#fff4e4";
    // pantalon large à pinces, chaussettes rayées, col roulé noir à côtes (le manteau fermé cache le reste)
    legs(A, [[-.1, .014, NOIR], [.3, .03], [.62, .032]], { fold: 0, n: 14, step: .07 }); A.wrap(A.torso, [[.868, .004, NOIR], [1, .008], [1.38, .008]], { cap0: true, fold: 0, n: 20, step: .09 });
    legs(A, [[.6, .03, NOIR], [1, .04], [1.6, .05], [1.72, .052], [1.72, .036, "#120f19"], [1.6, .03]], { fold: .006, n: 24, hang: true });
    legs(A, [[1.56, .004, FRAISE], [1.66, .004], [1.66, .004, ECRU], [1.74, .004], [1.74, .004, FRAISE], [1.82, .004], [1.82, .004, ECRU], [1.9, .004], [1.9, .004, FRAISE], [2.02, .005]], { fold: 0, n: 20 });
    A.wrap(A.torso, [[1.37, .006, NOIR], [1.46, .008], [1.558, .013], [1.558, 0, NOIR], [1.62, 0]], { fold: 0, n: 48, shade: (u, a) => .78 + .22 * (sin(a * 24) > 0) }); A.collar(NOIR, { y: 1.55, rx: .064, rz: .062, r: .017, tilt: .05, flat: 1.5, bumps: 20 });
    arms(A, [[1.4, .03, NOIR], [1.7, .032], [1.97, .008], [1.995, .006]], { fold: .004 });
    // manteau droit : 8 × 8 carrés, chacun bombé comme un coussin, un dôme au cœur
    const G = tirage(8, 8, 7, true), Q = manteau(A, { top: 1.462, len: LEN, out: .03, U: granny(8), V: granny(8), tint: maille(G, 8), from: .5,
      flare: (v, a) => .075 * ss(.08, 1, v) + .03 * bell(v - .31, .13) + .0045 * sin(PI * frac(a / TAU * 8)) * sin(PI * frac(v * 8)) }), w = Q.w;
    const off = (v, a, e) => Q.at(v, a, e);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) Q.sew((j + .5) / 8, (i + .5) / 8 * TAU, coeur(), POP[G[j * 8 + i][2]], .004);
    // lisière du devant, boutons, ourlet festonné, encolure roulée
    A.lock(Array.from({ length: 9 }, (_, k) => off(.03 + .965 * k / 8, 0, .006)), [.009, .01, .01, .009], NOIR, { n: 7, m: 32, k0: 1, weight: w });
    [[.21, CITRON], [.33, TURQ], [.45, MANDA], [.57, MENTHE]].forEach(([v, k]) => { Q.sew(v, d(5.5), bouton(.017), k, .008); Q.sew(v, d(5.5), ball(.004, 6), NOIR, .017); });
    A.solid(O, sheet((u, t) => Q.at(1 + t * (.012 + .03 * abs(sin(u * 24 * PI)) ** .55) / LEN, u * TAU), 120, 2, { th: .012 }), NOIR, 0, 0, 0, 0, 0, 0, { weight: w });
    A.collar(NOIR, { y: 1.472, rx: .1, rz: .086, z: -.046, r: .013, tilt: .2, flat: 1.2 });
    // martingale au crochet dans le dos, plate sous un sac
    A.lock([-.5, -.25, 0, .25, .5].map(x => off(.325, PI + x, .004)), [.022, .024, .024, .024, .022], NOIR, { n: 8, m: 14, k0: 1, flat: .22, weight: w }); Q.sew(.325, PI - .4, bouton(.021), FRAISE, .013); Q.sew(.325, PI + .4, bouton(.021), CITRON, .013);
    // poches plaquées ; la pelote dépasse de la poche droite et son fil remonte vers la manche
    both((s, i) => A.lock([-.33, -.17, 0, .17, .33].map(x => off(.383 - .008 * cos(x * 4.6), d(22.5 * i) + x, .008 + .012 * cos(x * 4.6))), [.006, .0085, .009, .0085, .006], NOIR, { n: 7, m: 14, k0: 1, weight: w }));
    { const p = off(.372, d(-22.5), .046), R = .054; A.solid(O, ball(R, 16), FRAISE, ...p, 0, 0, 0, { weight: w });
      [[.5, 0, .3], [1.2, .5, -.4], [-.4, 1.1, .9], [1.9, -.6, .2], [.9, 2, 1.4]].forEach(([rx, ry, rz], k) => A.solid(O, new T.TorusGeometry(R + .0006, .0042, 5, 20), shade(FRAISE, k % 2 ? .78 : 1.14), ...p, rx, ry, rz, { weight: w }));
      A.lock([[p[0] - .014, p[1] + .05, p[2] + .012], off(.305, d(-20), .02), off(.27, d(-38), .008), off(.215, d(-36), .008), off(.17, d(-56), .008), off(.13, d(-60), .008), off(.1, d(-80), .008)], [.0045, .0045, .0045, .0045], FRAISE, { n: 5, m: 34, k0: 1, weight: w }); }
    // manches au même point, trop longues d'une demi-main
    both((s, i) => { const B = A.arm[s], g = tirage(5, 4, i > 0 ? 3 : 5, true), e = v => .03 + .014 * v;
      manche(A, B, -.2, 2.16, e, granny(5), granny(4), maille(g, 5));
      for (let j = 0; j < 4; j++) for (let q = 0; q < 5; q++) { const v = (j + .5) / 4; A.place(B, mix(-.2, 2.16, v), (q + .5) / 5 * TAU, e(v) + .002, coeur(.018), POP[g[j * 5 + q][2]]); }
      A.band(B, 2.16, NOIR, { w: .016, h: .006, out: e(1) - .003 }); });
    fil(A, A.arm.Right, [[.3, d(150), .038], [.62, d(60), .039], [.95, d(-30), .041], [1.3, d(-120), .044], [1.65, d(-210), .046], [1.95, d(-290), .047], [2.1, d(-350), .046]], [.0042, .0042, .0042, .0036], FRAISE, { m: 40 });
    // trois rangs de perles
    [[.04, 19, .0094], [.09, 23, .0098], [.15, 27, .0102]].forEach(([sag, n, r]) => { for (let k = 0; k < n; k++) { const a = mix(d(-78), d(78), k / (n - 1)); A.place(A.torso, 1.46 - sag * (.5 + .5 * cos(a * 1.154)) ** 1.25, a, .046 + r * .5, new T.SphereGeometry(r, 6, 4), PERLE, S); } });
    // chignon haut, deux aiguilles croisées
    skull(A, m, hair, { lim1: line([[0, .24], [.2, .27], [.36, .42], [.45, .56], [.55, .6], [.72, .66], [1, .74]]), lift: .045, taper: .1, ripple: .007, waves: 26, twist: 0, nu: 52, nv: 14 });
    H(A, dessus(sheet((u, v) => { const a = u * TAU, t = .02 + v * (PI - .04), r = .078 * (1 + .04 * sin(a * 3 + t * 8)); return [sin(a) * sin(t) * r, cos(t) * r * .84, cos(a) * sin(t) * r]; }, 30, 14, { th: .002, tint: (u, v) => shade(hair, .84 + .16 * sin(u * TAU * 3 + v * PI * 8)) }), (x, y, z) => [x, y, z]), "#ffffff", 0, oy + .192, -.026);
    H(A, aiguille(.32), "#ff7fae", .034, oy + .23, -.012, { rz: -.82, rx: -.12, ...M }); H(A, aiguille(.32), TURQ, -.034, oy + .23, -.04, { rz: .82, rx: -.12, ...M });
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
  // Gus Jacquard : énorme pull à empiècement rond, trois frises en vrais points. Douze nuages, des avions bleu nuit, et un seul avion rouge côté cœur.
  s1_gus: { morph: "fort", nails: false, spec: { belly: .028, waist: 1.12, slope: 2 }, make(A, c, m) {
    const { skin, coat: CR, pants, shoe, trim: ROUGE } = c, hair = m.face.hair, oy = m.head.oy, ROSE = "#ff9fc4", CIEL = "#8fd0ff", MOUT = "#e0a52e", u1 = c => () => c;
    // velours à grosses côtes, revers ; bottines de daim à semelle crêpe
    legs(A, [[-.1, .008, pants], [.3, .014], [.62, .03], [1, .036], [1.72, .042], [1.72, .052, shade(pants, 1.1)], [1.9, .054], [1.9, .034, shade(pants, .6)], [1.8, .03]], { fold: .004, n: 32, step: .032, hang: true, shade: (u, a) => .8 + .2 * (sin(a * 16) > 0) });
    A.wrap(A.torso, [[.868, .004, pants], [1, .008], [1.46, .008], [1.46, 0, skin], [1.62, 0]], { cap0: true, fold: 0, n: 24, step: .06 }); arms(A, [[.03, .012, CR], [.3, .02]], { fold: 0, n: 14, step: .06 }); arms(A, [[1.55, 0, skin], [2, 0]], { fold: 0, n: 12, step: .06 });
    // les frises : zigzag, nuages sur fond de ciel, avions (un seul rouge, colonnes 1 à 9 : côté cœur), filet et picots
    const ZIG = pix(["X...", ".X.X", "..X."], 4, CR, NUIT), NUAGE = pix(["..XX......", ".XXXX.XX..", "XXXXXXXXX."], 10, CIEL, ROSE, 6), LOS = pix(["..X.....", ".XXX....", "XXXXX...", ".XXX....", "..X....."], 8, NUIT, ROSE);
    const avion = fg => pix(["....X.....", "....XX....", "X...XXX...", "XXXXXXXXX.", "X...XXX...", "....XX....", "....X....."], 10, CR, fg, 1), PICOT = i => i % 4 === 1 ? NUIT : CR;
    const frise = AV => [[1, u1(CIEL)], ...NUAGE.map(f => [1, f]), [1, u1(CIEL)], [2, u1(CR)], ...AV.map(f => [1, f]), [1, u1(CR)], [1, u1(NUIT)], [1, PICOT]], bord = [[1, u1(NUIT)], ...LOS.map(f => [1, f]), [1, u1(NUIT)]];
    const pull = (L, n) => { const F = L.map(x => x[1]); return [rangs(L.map(([h, , cut], k) => [h, k, cut])), tricot(F)]; };
    const [V, tint] = pull([[1, u1(NUIT)], ...ZIG.map(f => [1, f]), [1, u1(CR)], ...frise(avion(i => i >= 1 && i <= 9 ? ROUGE : NUIT)), [18.5, u1(CR), 4], ...bord]);
    const Q = manteau(A, { top: 1.5, len: .72, out: .03, U: cells(80, 1), V, tint, lin: NUIT, from: .6, flare: v => .012 + .034 * bell(v - .56, .26) - .01 * ss(.84, 1, v) + .004 * ss(.46, .43, v) });
    A.collar(NUIT, { y: 1.497, rx: .098, rz: .088, z: -.05, r: .024, tilt: .2, flat: 1.1 });
    // étiquette blanche cousue au bas du pull, côté gauche
    Q.sew(.955, d(62), new T.BoxGeometry(.03, .022, .004), "#ffffff", .004); Q.sew(.94, d(62), new T.BoxGeometry(.03, .004, .005), shade(CR, .7), .004);
    // manches : les frises font le tour des bras à la hauteur du buste, poignets à losanges sur la moitié de la main
    both(s => { const [Vm, tm] = pull([[6, u1(CR), 2], ...frise(avion(NUIT)), [9, u1(CR), 3], ...bord]); manche(A, A.arm[s], .02, 2.2, v => .006 + .024 * ss(0, .1, v) + .012 * bell(v - .62, .22) - .008 * ss(.84, 1, v), cells(40, 1), Vm, tm, NUIT); });
    // bonnet docker moutarde roulé, cheveux courts, barbe courte et moustache
    skull(A, m, hair, { lim1: line([[0, .25], [.2, .27], [.36, .39], [.45, .54], [.5, .56], [.57, .47], [.72, .61], [1, .69]]), lift: .04, ripple: .004, waves: 19, twist: .4, nu: 44, nv: 10 });
    H(A, bonnet(.148, .045, .172, MOUT), "#ffffff", 0, oy, -.006, { rx: -.16 }); H(A, revers(.156, .023, .03, MOUT), "#ffffff", 0, oy + .058, -.006, { rx: -.16 }); H(A, new T.BoxGeometry(.036, .022, .005), "#fff3dc", 0, oy + .082, .176, { rx: -.16 });
    skull(A, m, hair, { a0: -1.8, a1: 1.8, lim0: line([[0, .7], [.09, .69], [.17, .61], [.3, .55], [.57, .5]]), lim1: line([[0, .93], [.3, .88], [.57, .72]]), lift: .045, taper: .22, side: .1, ripple: .004, waves: 30, twist: 0, nu: 40, nv: 8 });
    both((s, i) => hl(A, [[.003 * i, oy - .036, .152], [.022 * i, oy - .038, .15], [.041 * i, oy - .047, .141], [.049 * i, oy - .064, .132]], [.005, .0068, .0052, .003], hair, { n: 7, m: 12, k0: 1 }));
    A.shoes({ c: shoe, sole: "#c9975a", trim: shade(shoe, .8), laces: pants, size: 1.1, high: .036, top: .17, wide: 1.08 });
  } },
  // Côme Torsade : une colonne écrue ton sur ton, de la cagoule à pompon jusqu'aux genoux. Vraies torsades en relief, deux moufles vermillon au bout d'un cordon.
  s1_come: { morph: "fin", nails: false, hands: false, spec: { shoulder: 18.2 }, make(A, c, m) {
    const { skin, pants, glove: VERM } = c, EC = "#ecdfc4", hair = m.face.hair, oy = m.head.oy, R = m.head.a, LEN = 1.0, PER = .11, HW = d(11), A0 = d(90), CAB = [0, 32, -32, 64, -64, 180, 140, -140].map(d);
    const C = new Map(), ton = k => { const q = Math.round(k * 40); let x = C.get(q); if (!x) C.set(q, x = shade(EC, q / 40)); return x; };
    // pantalon large en maille lourde, chaussettes par-dessus, baskets montantes à semelle vermillon
    legs(A, [[-.1, .008, pants], [.3, .016], [.7, .03], [1, .036], [1.7, .036]], { fold: .005, n: 24, step: .032, hang: true, shade: (u, a) => .86 + .14 * (sin(a * 12) > 0) });
    legs(A, [[1.66, .04, EC], [1.73, .044], [1.94, .036], [2.02, .03]], { fold: .008, n: 24, step: .03, shade: (u, a) => .84 + .16 * (sin(a * 12) > 0) });
    A.wrap(A.torso, [[.868, .004, pants], [1, .008], [1.46, .008]], { cap0: true, fold: 0, n: 20, step: .09 }); arms(A, [[-.12, .018, shade(EC, .9)], [.3, .022]], { fold: 0, n: 14, step: .06 }); A.wrap(A.torso, [[1.2, .014, shade(EC, .9)], [1.5, .016]], { fold: 0, n: 24, step: .06 });
    // pull-robe : cinq torsades devant, trois dans le dos, point de riz entre elles, fentes sur les côtés, lisière noire
    const relief = (v, a) => { for (const k of CAB) { const x = tour(a - k) / HW; if (abs(x) < 1) return corde(x, v * LEN / PER * TAU + k * 2.3) * ss(.02, .14, v); if (abs(x) < 1.3) return -.16 * ss(.02, .14, v); } return 0; };
    const fente = a => Math.max(0, 1 - Math.min(abs(tour(a - PI / 2)), abs(tour(a + PI / 2))) / d(8));
    const U = colonnes(CAB, HW, A0, d(4.2)), V = [...even(88).map(([v]) => [v * .978, 0]), [.978, 1], [1, 1]];
    const Q = manteau(A, { top: 1.5, len: LEN, out: .03, U, V, lin: shade(EC, .5), from: .55, calf: 0, a0: A0, bend: (v, a) => v - .27 * fente(a) * ss(.5, 1, v), flare: (v, a) => .004 + .03 * ss(.1, 1, v) + .012 * relief(v, a),
      tint: (i, j, u, v) => { if (j) return NOIR; const r = relief(v, A0 + u * TAU); return ton(r ? .72 + .28 * r : (i + Math.round(v * 90)) & 1 ? .86 : 1); } });
    // col cheminée, cagoule à côtes : seul l'ovale du visage est ouvert
    A.wrap(A.torso, [[1.5, .02, EC], [1.56, .028], [1.61, .032], [1.61, .018, shade(EC, .65)], [1.56, .014]], { fold: 0, n: 48, shade: (u, a) => .84 + .16 * (sin(a * 24) > 0) }); A.collar(EC, { y: 1.5, rx: .088, rz: .082, z: -.05, r: .03, tilt: .16, flat: 1.1 });
    const OV = 1, haut = a => abs(a) < OV ? (.56 - .2 * Math.sqrt(1 - (a / OV) ** 2)) * PI : .95 * PI, bas = a => abs(a) < OV ? (.56 + .2 * Math.sqrt(1 - (a / OV) ** 2)) * PI : .56 * PI, CAG = EC;
    skull(A, m, CAG, { lim1: haut, lift: .058, taper: .05, ripple: .013, waves: 20, twist: 0, nu: 80, nv: 15, mat: "main" });
    skull(A, m, CAG, { a0: -1.4, a1: 1.4, lim0: bas, lim1: () => .97 * PI, lift: .052, taper: .08, side: .05, nu: 28, nv: 5, mat: "main" });
    hl(A, Array.from({ length: 25 }, (_, k) => { const q = k / 24 * TAU, a = OV * sin(q), t = (.56 - .2 * cos(q)) * PI, r = R * 1.066; return [sin(a) * sin(t) * r, oy + cos(t) * r * m.head.sy, cos(a) * sin(t) * r]; }), [.0075, .0075, .0075], shade(EC, .84), { n: 7, m: 56, k0: 1 });
    H(A, pompon(.05, CAG), "#ffffff", 0, oy + R * m.head.sy * 1.06 + .04, -.012);
    // une mèche rousse dépasse sur le front
    hl(A, [[-.012, oy + .078, .146], [.014, oy + .064, .158], [.042, oy + .066, .156], [.062, oy + .084, .146], [.066, oy + .1, .138]], [.007, .0095, .009, .006, .002], hair, { n: 7, m: 14, k0: 1, tip: "#f08a4a" });
    hl(A, [[-.02, oy + .076, .146], [-.03, oy + .06, .157], [-.046, oy + .058, .154]], [.006, .007, .002], hair, { n: 6, m: 8, k0: 1, tip: "#f08a4a" });
    // manches trop longues, une torsade sur le dessus du bras ; moufles reliées par un cordon qui passe derrière la nuque
    both((s, i) => { const B = A.arm[s], L = B.L1 + 1.08 * B.L2, rel = (v, a) => { const x = tour(a - PI / 2) / d(25); return (abs(x) < 1 ? corde(x, v * L / PER * TAU + i) : abs(x) < 1.3 ? -.16 : 0) * ss(.05, .17, v); }, e = v => .006 + .022 * ss(0, .1, v) + .012 * v;
      manche(A, B, .02, 2.08, (v, a) => e(v) + .011 * rel(v, a), colonnes([PI / 2], d(25), 0, d(26)), [...even(52).map(([v]) => [v * .965, 0]), [.965, 1], [1, 1]], (q, j, u, v) => { if (j) return NOIR; const r = rel(v, u * TAU); return ton(r ? .72 + .28 * r : (q + Math.round(v * 52)) & 1 ? .86 : 1); }, shade(EC, .5));
      moufle(A, s, VERM); A.band(B, 2.03, shade(VERM, .86), { w: .05, h: .007, out: .012, waves: 10 });
      fil(A, B, [[.14, d(150), e(.06) + .004], [.5, d(158), e(.25) + .004], [1, d(146), e(.48) + .004], [1.5, d(156), e(.72) + .004], [1.92, d(150), e(.92) + .004], [2.06, d(140), .024]], [.0048, .0048, .0048, .0048], VERM, { m: 40 });
      A.place(A.torso, 1.405, d(103 * i), .054, ball(.011, 9), VERM); });
    A.strap(A.torso, [[1.405, d(103)], [1.44, d(120)], [1.452, d(150)], [1.456, d(180)], [1.452, d(210)], [1.44, d(240)], [1.405, d(257)]], .0095, VERM, { th: .006, out: .052 });
    A.shoes({ c: ECRU, sole: VERM, trim: BLANC, toe: BLANC, laces: shade(EC, .8), size: 1.06, high: .036, top: .165, wide: 1.04 });
  } },
  // Ninon Pompon : quatre mètres d'écharpe rayée en deux tours jusqu'au menton, pompon géant, bonnet à oreillettes, deux tresses. Tout le volume est en haut.
  s1_ninon: { morph: "femme", nails: FRAISE, spec: { bust: .02 }, make(A, c, m) {
    const { skin, pants: LIL, shoe } = c, CR = "#f6e6cf", hair = m.face.hair, oy = m.head.oy, R = m.head.a, CIT = "#ffe27a", RAY = [FRAISE, CR, TURQ, CITRON, LILAS], w = trail(A), cou = [["Spine2", .72], ["Neck", .28]];
    // collant crème à côtes, jambières rayées, baskets plates à semelle noire
    legs(A, [[-.1, .003, CR], [2.02, .003]], { fold: 0, n: 20, step: .034, shade: (u, a) => .9 + .1 * (sin(a * 10) > 0) });
    legs(A, [[1.26, .012, FRAISE], [1.36, .02], [1.36, .02, CITRON], [1.5, .024], [1.5, .024, FRAISE], [1.64, .025], [1.64, .025, CITRON], [1.78, .024], [1.78, .024, FRAISE], [1.93, .02], [1.97, .012]], { fold: .009, n: 22, step: .03 });
    // cardigan court en mohair, lisière noire, boutons ronds en biais
    body(A, { pants: CR, top: CR, skin, waist: 1.085, neck: 1.46, loose: .02, belly: .024 }, { shade: (u, a) => u > 1.08 ? .94 + .06 * sin(a * 31 + u * 260) * sin(u * 173 + a * 7) : 1 });
    arms(A, [[-.2, .016, CR], [.04, .026], [.5, .032], [1, .028], [1.5, .036], [1.8, .032], [1.8, .016, NOIR], [1.87, .016], [1.87, 0, skin], [2, 0]], { fold: .006, shade: (u, a) => u < 1.8 ? .94 + .06 * sin(a * 9 + u * 31) * sin(u * 47) : 1 });
    A.band(A.torso, 1.082, NOIR, { w: .02, h: .006, out: .026 }); A.strap(A.torso, [[1.44, d(-2)], [1.33, d(-12)], [1.2, d(-24)], [1.09, d(-34)]], .013, NOIR, { out: .026, th: .004 });
    [[1.36, -9], [1.27, -17], [1.18, -26]].forEach(([y, a]) => A.place(A.torso, y, d(a - 7), .03, ball(.0135, 12), FRAISE, { ...S, scale: [1, 1, .55] }));
    // jupe plissée lilas, ourlet noir
    A.skirt({ top: 1.08, len: .32, flare: .13, pleats: 16, depth: .016, c: LIL, alt: shade(LIL, .86), edge: NOIR, edgeW: .012 });
    // l'écharpe : deux tours bouffants jusqu'au menton, rayures de 12 cm
    const TOURS = d(832), P = s => { const f = d(18) + s * TOURS, k = Math.min(1, s * TOURS / d(700)), rx = mix(.172, .136, k), rz = mix(.15, .126, k); return [sin(f) * rx, 1.45 + .1 * k - .03 * ss(.9, 1, s), -.036 + cos(f) * rz]; };
    A.solid(O, boudin(P, s => .068 * (.25 + .75 * ss(0, .05, s) * ss(1, .95, s)), cells(18, 5), (j, s, u) => shade(RAY[j % 5], .9 + .1 * sin(u * TAU * 4 + s * 90)), 10, .92), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: cou });
    // un pan devant jusqu'aux genoux, plaqué au buste ; un pan dans le dos, sur le côté gauche ; franges
    const pan = (a0, a1, top, len, k0, n) => { const v0 = (top - 1.08) / len, v1 = (top - .76) / len, Q = cloth(A, { top, a0: d(a0), a1: d(a1), len: () => len, flare: v => .018 + .165 * ss(v0, v1, v) ** 1.1, out: .034, folds: 0, depth: 0, U: even(6), V: cells(n, 3), th: .016, mat: "main", narrow: .45, tint: (i, j) => RAY[(j + k0) % 5] });
      for (let k = 0; k < 7; k++) { const a = d(mix(a0 + 1.5, a1 - 1.5, k / 6)); A.lock([Q.at(1, a), Q.at(1 + .035 / len, a), Q.at(1 + .07 / len, a)], [.0065, .0055, .003], RAY[(n - 1 + k0) % 5], { n: 5, m: 4, k0: 1, weight: w }); } };
    pan(9, 36, 1.44, .9, 1, 8); pan(114, 142, 1.45, .73, 3, 6);
    // frange noire, bonnet à oreillettes rayé (penché en arrière), pompon géant
    skull(A, m, hair, { lim1: line([[0, .385], [.2, .4], [.36, .46], [.45, .58], [.55, .61], [.72, .65], [1, .7]]), lift: .035, ripple: .006, waves: 22, twist: .6, nu: 48, nv: 12 });
    const RB = R * 1.09, K = cos(-.1), Z = sin(-.1), B0 = (a, t, k = 1) => { const x = sin(a) * sin(t) * RB * k, y = cos(t) * RB * k * m.head.sy, z = cos(a) * sin(t) * RB * k; return [x, oy + y * K - z * Z, y * Z + z * K - .004]; };
    const bord = a => (.355 + .1 * ss(.6, 2.6, abs(tour(a)))) * PI, hors = (x, y, z) => [x, y - oy, z];
    H(A, dessus(grid((u, v) => B0(PI + u * TAU, Math.max(.02, v) * bord(PI + u * TAU)), even(48), cells(6, 3), (i, j) => j % 2 ? LIL : CIT, .003), hors), "#ffffff", 0, 0, 0);
    hl(A, Array.from({ length: 33 }, (_, k) => { const a = k / 32 * TAU; return B0(a, bord(a), 1.006); }), [.0055, .0055, .0055], NOIR, { n: 6, m: 64, k0: 1 });
    H(A, pompon(.08, FRAISE, 9), "#ffffff", 0, oy + (RB * m.head.sy + .064) * K, (RB * m.head.sy + .064) * Z - .004);
    both((s, i) => { H(A, sheet((u, v) => B0(i * (d(98) + (u - .5) * d(68) * Math.sqrt(1 - v ** 2.4)), mix(.42, .83, v) * PI, 1.012), 8, 8, { th: .007, tint: (u, v) => u < .15 || u > .85 || v > .86 ? CIT : LIL }), "#ffffff", 0, 0, 0);
      // cordon et petit pompon au bout de chaque oreillette
      const p = B0(i * d(98), .8 * PI, 1.02); hl(A, [p, [.205 * i, oy - .098, .0], [.226 * i, oy - .118, .004], [.236 * i, oy - .142, .008], [.24 * i, oy - .168, .01], [.238 * i, oy - .19, .012]], [.0042, .0042, .0042, .0042, .012, .027, .029, .02, .004], FRAISE, { n: 8, m: 22, k0: 1, wind: 0 });
      // deux longues tresses noires, pointes fraise
      hl(A, [[.128 * i, oy - .085, .05], [.152 * i, oy - .16, .17], [.158 * i, oy - .26, .222], [.142 * i, oy - .36, .21], [.13 * i, oy - .46, .17], [.126 * i, oy - .52, .158]], [.02, .025, .019, .026, .019, .026, .019, .025, .018, .024, .017, .022, .008, .019, .012, .002], hair, { n: 9, m: 48, k0: 1, twist: 5 * i, tip: FRAISE }); });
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

/** Attitude du salon : s1_x: ["mannequin", { m: 1, ex: "cool" }] (nom d'une attitude de lobbyAttitudes.js, puis ses touches). Lignes d'attente : choisis la tienne.
 *  Deux tenues ne peuvent pas avoir la même attitude avec les mêmes touches (test/corps.test.cjs). */
export const ATTITUDES = {
  s1_pelote: ["croise", { ex: "smirk", yaw: .2, h: [-.06, -.16] }],
  s1_gus: ["tasse", { ex: "happy", yaw: .16, sw: .1 }],
  s1_come: ["coucou", { ex: "kawaii", roll: -.09, yaw: .22 }],
  s1_ninon: ["rire", { ex: "joy", yaw: -.18, sw: .12 }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_pelote: "longue",
  s1_come: "longue",
  s1_ninon: "courte",
};
