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
/** Manteau ou pull fermé : dessus à motif pesé comme une étoffe longue, doublure sombre et grossière vers l'ourlet. Renvoie { at, sew }. */
const manteau = (A, { top, len, out, flare, U, V, tint, lin = NOIR, from = .45, calf }) => { const B = A.torso, w = trail(A, calf), rad = (x, y, z) => [x, 0, z];
  const at = (v, a, e = 0) => { const y = Math.max(.022, top - len * v), p = B.at(Math.max(.955, y), a, out), l = Math.hypot(p[0], p[2]) || 1, r = flare(v, a) + e; return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; };
  A.solid(O, dessus(grid((u, v) => at(v, u * TAU), U, V, tint, .01), rad), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: w });
  A.solid(O, dessus(sheet((u, v) => at(mix(from, 1, v), u * TAU, -.012), 36, 6, { th: .001 }), (x, y, z) => [-x, 0, -z]), lin, 0, 0, 0, 0, 0, 0, { weight: w });
  return { at, w, sew(v, a, geo, c, k = .006, mat) { const p = at(v, a), q = at(v + .03, a), s = sin(a), z = cos(a), e = Math.atan2((q[0] - p[0]) * s + (q[2] - p[2]) * z, p[1] - q[1]); A.solid(O, geo.rotateX(-e).rotateY(a), c, p[0] + s * k, p[1], p[2] + z * k, 0, 0, 0, { weight: w, mat }); } }; };
/** Manche à motif, dessus seul, doublée près du poignet. out(v) : ampleur de l'épaule (0) au bout (1). */
const manche = (A, B, u0, u1, out, U, V, tint, lin = NOIR) => { const v0 = A.v(B, u0), v1 = A.v(B, u1), J = A.at(B.side + "Arm"), w = p => B.weight(p, Math.min(v1, Math.max(v0, Math.hypot(p[0] - J.x, p[1] - J.y, p[2] - J.z))));
  const f = (v, a, e = 0) => B.at(mix(v0, v1, v), a, out(v) + e), ref = s => (x, y, z) => { const c = B.axis(mix(v0, v1, .5)).p; return [(x - c.x) * s, (y - c.y) * s, (z - c.z) * s]; };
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
  s1_come: provisoireFiche("#d8437c", "#a26bff"),
  s1_ninon: provisoireFiche("#d8437c", "#46b6ff"),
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
  s1_come: provisoireCoupe("fin"),
  s1_ninon: provisoireCoupe("femme"),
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
  s1_come: ["magazine", { lk: .307 }],
  s1_ninon: ["poches", { lk: .308 }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_pelote: "longue",
};
