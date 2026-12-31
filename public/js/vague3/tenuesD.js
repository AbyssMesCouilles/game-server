// Vague 3, lot « tenues-d » : quatre tenues de la deuxième collection créative. Marche à suivre : RECETTE.md, § 1.
// Mêmes repères et mêmes outils que sugarParade.js. Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Contrôle du lot : LOT=tenues-d node --test --test-force-exit test/vague3.test.cjs.
// « Les Petits Métiers du ciel » : l'allumeur d'étoiles, le marchand de barbe à papa, la dompteuse d'orages, la peintre du couchant.
import * as T from "three";
import { TAU, MATS, ss, mix, bell, starGeo, shade, blendColor } from "../body.js";
import { line } from "../oldBodies.js";
import { d, both, legs, arms, ball, ring, lat, H, hl, star, belt, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
import { fade, trail, even, cells, bands, grid, cloth, cover, skull, cord, drop } from "../sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, GOLD = "#f5b93f", CREAM = "#fff1de", S = { mat: "satin" }, M = { mat: "metal" }, L = { mat: "astre" };
// Étoiles allumées : lueur douce et dorée, un appel de dessin de plus pour Lumignon seulement.
Object.assign(MATS, { astre: { roughness: .45, metalness: 0, emissive: "#ffb02e", emissiveIntensity: .55 } });

// ---------- Outils ----------
const COURT = line([[0, .25], [.2, .27], [.36, .39], [.45, .54], [.5, .56], [.57, .47], [.72, .61], [1, .69]]);
/** Forme tournée sur la tête (ou un autre os) : rangs [hauteur, rayon, couleur], même hauteur deux fois = bord net. warp(p, a, k) déforme le point. */
const tour = (A, B, { bone = "Head", x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, n = 36, warp = null, mat, cap0 = false, cap1 = false } = {}) => {
  const o = typeof bone === "string" ? A.at(bone) : O, e = new T.Euler(rx, ry, rz), q = new T.Vector3(), rows = []; let c = B[0][2];
  B.forEach(([h, r, k, cut], i) => { const from = c; if (k) c = k; rows.push({ p: Array.from({ length: n }, (_, j) => { const a = j / n * TAU; q.set(sin(a) * r, h, cos(a) * r); if (warp) warp(q, a, i / (B.length - 1)); q.applyEuler(e); return [o.x + x + q.x, o.y + y + q.y, o.z + z + q.z]; }), c, ...(cut ? { cut: true, from } : {}) }); });
  A.loft(rows, { mat, cap0, cap1, flip: "auto", weight: typeof bone === "string" ? [[bone, 1]] : bone });
};
/** Morceau d'étoffe cousu sur une étoffe longue Q : de v0 à v1, entre les angles a0(v) et a1(v), décollé de k(u, v). */
const piece = (A, Q, v0, v1, a0, a1, k, U, V, tint, { th = .006, mat = "main" } = {}) => A.solid(O, grid((u, v) => { const w = mix(v0, v1, v), a = mix(a0(w), a1(w), u), p = Q.at(w, a), e = k(u, v); return [p[0] + sin(a) * e, p[1], p[2] + cos(a) * e]; }, U, V, tint, th), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: trail(A), mat });
/** Étoile cousue qui épouse sa surface. at(x, y, dehors) → point, w : poids. */
const cousue = (A, at, w, r, c, { n = 5, q = .47, rot = 0, h = .3, k = .005, mat = "main", fin = false } = {}) => {
  const P = [], m = n * 2, e = (i, f) => { const a = i / m * TAU + rot, l = (i % 2 ? r * q : r) * f; return at(sin(a) * l, cos(a) * l, k + r * h * (1 - f)); }, C = at(0, 0, k + r * h), D = at(0, 0, k), N = new T.Vector3(C[0] - D[0], C[1] - D[1], C[2] - D[2]), u = new T.Vector3(), v = new T.Vector3();
  const tri = (a, b, c) => { u.set(a[0] - c[0], a[1] - c[1], a[2] - c[2]); v.set(b[0] - c[0], b[1] - c[1], b[2] - c[2]); if (u.cross(v).dot(N) > 0) P.push(...a, ...b, ...c); else P.push(...b, ...a, ...c); };
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, a = e(i, 1), b = e(j, 1); if (!fin) { tri(a, b, C); continue; } const x = e(i, .5), y = e(j, .5); tri(a, b, x); tri(b, y, x); tri(x, y, C); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); A.solid(O, g, c, 0, 0, 0, 0, 0, 0, { weight: w, mat });
};
/** Repères de couture : sur une étoffe longue Q de longueur len, ou sur une surface du corps. */
const surQ = (Q, v, a, len) => { const p = Q.at(v, a), R = Math.hypot(p[0], p[2]); return (x, y, k) => { const t = a + x / R, z = Q.at(v - y / len, t); return [z[0] + sin(t) * k, z[1], z[2] + cos(t) * k]; }; };
const surS = (A, Z, u, a, out = 0) => { const v = A.v(Z, u), p = Z.point(v, a), q = Z.point(v, a + .05), R = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / .05, up = Z.name === "torso" ? 1 : -1; return (x, y, k) => Z.at(v + y * up, a + x / R, out + k); };
/** Fil posé sur une étoffe longue : suite de points [v, angle]. */
const fil = (A, Q, P, r, c, k = .008, o = {}) => A.lock(P.map(([v, a]) => { const p = Q.at(v, a); return [p[0] + sin(a) * k, p[1], p[2] + cos(a) * k]; }), [r, r, r], c, { n: 5, m: o.m || P.length * 3, k0: 1, weight: trail(A), ...M, ...o });
/** Boudin de tricot autour du cou : n rayures nettes. */
const tricot = (A, { y, rx, rz, z = -.04, r = .03, tilt = .2, cols, n = 14, rot = 0, flat = 1, wob = .006, bone = [["Spine2", .75], ["Neck", .25]] }) => {
  const rows = [], m = 4; for (let i = 0; i < n; i++) for (let j = 0; j <= m; j++) { if (i && !j) continue; const a = rot + (i + j / m) / n * TAU, R = r * (1 + .09 * cos(j / m * TAU)) + wob * sin(a * 3 + 1), h = y + wob * 1.4 * sin(a * 2 + rot); rows.push({ p: Array.from({ length: 10 }, (_, q) => { const t = q / 10 * TAU, w = R * (1 + .05 * cos(t * 5)); return [sin(a) * (rx + cos(t) * w), h + sin(t) * w * flat - cos(a) * tilt * rz, z + cos(a) * (rz + cos(t) * w)]; }), c: cols[i % cols.length] }); if (j === m && i < n - 1) { rows.push({ ...rows[rows.length - 1], c: cols[(i + 1) % cols.length], cut: true, from: cols[i % cols.length] }); } }
  A.loft(rows, { flip: "auto", weight: bone });
};
/** Nuage : boules fondues en une seule peau. C centre, base demi-axes du noyau, B boules [x, y, z, r], h demi-longueur de l'axe vertical,
 *  noyau(a, t) : rayon du noyau à la place de base, mords : bouchées rondes dans le contour vu de face [x, y, rayon], av : points serrés vers l'avant.
 *  tint(p, mordu, a) couleur. Renvoie at(a, t) → [point, direction] pour poser des détails. */
const nuage = (A, C, base, B, tint, { h = 0, mords = [], nu = 40, nv = 26, k = 110, weight, mat = "main", plat = null, noyau = null, av = 0 } = {}) => {
  const o = [0, 0, 0], q = [0, 0, 0];
  const hit = ([x, y, z, r]) => { const X = x - o[0], Y = y - o[1], Z = z - o[2], b = X * q[0] + Y * q[1] + Z * q[2], e = r * r - (X * X + Y * Y + Z * Z - b * b); return e < 0 ? null : [b - Math.sqrt(e), b + Math.sqrt(e)]; };
  const cast = (a, t) => { const s = sin(t), c = cos(t); o[0] = C[0]; o[1] = C[1] + h * c; o[2] = C[2]; q[0] = sin(a) * s; q[1] = c; q[2] = cos(a) * s; let m = noyau ? noyau(a, t) : 1 / Math.hypot(q[0] / base[0], q[1] / base[1], q[2] / base[2]), S = Math.exp(k * m), bite = 0; for (const b of B) { const x = hit(b); if (x && x[1] > 0) S += Math.exp(k * x[1]); } m = Math.log(S) / k;
    for (const [x, y, r] of mords) { const X = x - o[0], Y = y - o[1], l = Math.hypot(q[0], q[1]) || 1e-6, b = (X * q[0] + Y * q[1]) / l, e = r * r - (X * X + Y * Y - b * b), i = (b - Math.sqrt(Math.max(0, e))) / l; if (e > 0 && i > .02 && i < m) { m = i; bite = 1; } } const p = [o[0] + q[0] * m, o[1] + q[1] * m, o[2] + q[2] * m]; if (plat) plat(p); return [p, bite]; };
  const P = [], K = [], I = [], c = new T.Color(); for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const s = i / nu * TAU, a = PI + s + av * sin(s), [p, m] = cast(a, Math.max(.002, Math.min(PI - .002, j / nv * PI))); P.push(...p); c.set(tint(p, m, a)); K.push(c.r, c.g, c.b); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const n = (i + 1) % nu, a = j * nu + i, b = j * nu + n; if (j) I.push(a, a + nu, b); if (j < nv - 1) I.push(b, a + nu, b + nu); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < nu; i++) { n.setXYZ(i, 0, 1, 0); n.setXYZ(nv * nu + i, 0, -1, 0); }
  A.solid(O, g, "#ffffff", 0, 0, 0, 0, 0, 0, { weight, mat }); return (a, t) => [cast(a, t)[0], [...q]];
};
/** Repèse les points cousus depuis le rang i0 : chaque moitié d'un tablier suit sa propre cuisse, le genou levé reste dessous. */
const deuxPans = (A, i0, mat = "main") => { const Z = A.lot(mat), hy = A.at("LeftUpLeg").y, ky = A.at("LeftLeg").y; for (let i = i0; i < Z.w.length; i++) { const p = [Z.pos[i * 3], Z.pos[i * 3 + 1], Z.pos[i * 3 + 2]]; if (p[1] > 1.045 || p[2] < -.05) continue; const h = ss(-.075, .06, hy - p[1]), e = .04 + .06 * ss(hy - .1, ky - .1, p[1]), l = ss(.012 - e, .012 + e, p[0]), q = ss(ky + .1, ky - .14, p[1]) * .8; Z.w[i] = [["Hips", 1 - h], ["LeftUpLeg", h * l * (1 - q)], ["RightUpLeg", h * (1 - l) * (1 - q)], ["LeftLeg", h * l * q], ["RightLeg", h * (1 - l) * q]].filter(x => x[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4); } };
/** Petite pièce collée au point p, face tournée vers n. */
const colle = (A, p, n, geo, c, w, { rot = 0, out = .003, mat } = {}) => { const z = new T.Vector3(...n).normalize(), x = new T.Vector3(0, 1, 0).cross(z).normalize(), e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z).multiply(new T.Matrix4().makeRotationZ(rot))); A.solid(O, geo, c, p[0] + z.x * out, p[1] + z.y * out, p[2] + z.z * out, e.x, e.y, e.z, { weight: w, mat }); };
/** Cornet de papier à spirale, pointe en bas : centre du bord, axe penché. */
const cornet = (A, p, r, len, c1, c2, w, { rx = 0, rz = 0, n = 4, tour: tr = 1.1 } = {}) => A.solid(O, grid((u, v) => { const a = (u + v * tr) * TAU, R = r * (1 - v) + .0015; return [sin(a) * R, -len * v, cos(a) * R]; }, Array.from({ length: n * 8 }, (_, k) => { const i = k >> 2; return [(i + (k & 3) / 3) / (n * 2), i]; }), even(7), i => i % 2 ? c2 : c1, .003), "#ffffff", ...p, rx, 0, rz, { weight: w });
/** Mitaine : manchon rigide autour de la paume, doigts libres. */
const mitaine = (A, s, c, o = {}) => { const W = A.at(s + "Hand"), m = A.at(s + "HandMiddle1"), x = A.at(s + "HandIndex1").sub(A.at(s + "HandPinky1")), e = m.clone().sub(W), f = x.clone().cross(e).normalize(), P = k => { const p = W.clone().addScaledVector(e, k); return p.toArray(); }, w = x.length() * .5; A.lock([P(-.12), P(.25), P(.6), P(.93)], [w * 1.12, w * 1.26, w * 1.4, w * 1.36], c, { bone: s + "Hand", face: f.toArray(), flat: .67, n: 16, m: 8, k0: .95, ...o }); };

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
  s1_lumignon: fiche({ skin: "#f1d2bd", coat: "#141a44", pants: "#4b4569", shoe: "#17151f", trim: "#ffd98a", face: { eyes: "#6a8fe0", brow: "#f4f1ff", hair: "#f4f1ff", mouth: "#8f4a4c", ears: true, calotte: false } }),
  s1_barberose: fiche({ skin: "#f0b08a", coat: "#ff5f93", pants: "#1f2a55", shoe: "#fff1de", trim: "#f5b93f", face: { eyes: "#3f7fc0", brow: "#9fe0f2", hair: "#9fe0f2", mouth: "#a03c4c", ears: true, calotte: false } }),
  s1_tess: provisoireFiche("#3a3f9a", "#a26bff"),
  s1_vermillon: provisoireFiche("#3a3f9a", "#46b6ff"),
};

/** Coupes : s1_x: { morph: "femme", spec: { … }, make(A, c, m) { … } }. Garde la forme « s1_x: { morph ». Morphologie prévue par le plan : Lumignon = fin, Barbe-Rose = fort, Tess Tonnerre = femme, Madame Vermillon = femme. */
export const COUPES = {
  // Allumeur d'étoiles : redingote de nuit qui descend jusqu'à l'aube, étoiles allumées en bas, encore éteintes en haut.
  s1_lumignon: { morph: "fin", nails: false, spec: { shoulder: 18.4, waist: .84 }, make(A, c, m) {
    const { skin, coat, pants, shoe, trim } = c, hair = m.face.hair, oy = m.head.oy, NIGHT = coat, AUBE = "#ff9fb8", LIT = "#ffcb45", OFF = "#4d588c", TEAL = "#1f6f82", LAINE = ["#fff1de", "#ff9fb8"];
    legs(A, [[-.1, .008, pants], [.6, .011], [1.66, .01], [1.66, .02, CREAM], [1.8, .017], [2.02, .02]], { fold: .002, n: 32, step: .034, shade: (u, a) => u < 1.66 && Math.round(a / TAU * 32) % 4 === 0 ? 1.75 : 1 });
    A.wrap(A.torso, [[.868, .008, pants], [1.03, .01], [1.03, .016, TEAL], [1.12, .013], [1.352, .013], [1.352, .012, NIGHT], [1.5, .004], [1.5, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: .002 });
    arms(A, [[-.2, .014, NIGHT], [.02, .026], [.4, .02], [1.42, .02], [1.42, .034, "#5a3f8f"], [1.64, .036], [1.64, .03, AUBE], [1.68, .024], [1.68, .012, CREAM], [1.8, .013], [2, .011]], { fold: .005 });
    // gilet : boutons, chaîne de montre et sa petite clé
    for (let k = 0; k < 5; k++) A.place(A.torso, 1.07 + k * .062, 0, .016, ball(.0075, 8), GOLD, { ...M, scale: [1, 1, .6] });
    A.lock([-2, 6, 14, 22, 30].map((a, k) => A.torso.at(1.194 - [0, .03, .042, .032, .004][k], d(-a), .02)), [.0024, .0024, .0024], GOLD, { n: 5, m: 14, k0: 1, weight: p => A.torso.weight(p, p[1]), ...M }); cousue(A, surS(A, A.torso, 1.128, d(-14), .017), p => A.torso.weight(p, p[1]), .015, GOLD, M);
    // redingote : ouverte devant, évasée en bas, dégradé de la nuit à l'aube
    const A0 = d(25), LEN = 1.37, Q = cloth(A, { top: 1.475, a0: A0, a1: TAU - A0, len: () => LEN, flare: (v, a) => .01 * v + .2 * ss(.34, 1, v) * (1 - .22 * abs(cos(a))), out: .026, folds: 9, depth: .02, U: 66, V: 27, th: .008, mat: "main",
      hue: [[0, NIGHT], [.3, "#1a2258"], [.5, "#2a2f78"], [.7, "#5a3f8f"], [.86, "#c06aa6"], [.965, AUBE], [.965, trim], [1, trim]] });
    both((s, i) => { const e = i > 0 ? A0 : TAU - A0; fil(A, Q, Array.from({ length: 16 }, (_, k) => [.05 + .945 * k / 15, e]), .0042, trim, .001, { m: 32 });
      for (let k = 0; k < 4; k++) Q.sew(.1 + k * .075, e + d(9) * i, ball(.0115, 11).scale(1, 1, .55), "#dfe3f4", .008, M);
      A.band(A.arm[s], 1.425, trim, { w: .01, h: .005, out: .03, ...M }); A.place(A.arm[s], 1.55, d(85), .037, ball(.009, 9), trim, { ...M, scale: [1, 1, .6] });
      // guêtres et mitaines
      for (let k = 0; k < 4; k++) A.place(A.leg[s], 1.71 + k * .075, d(80), .02, ball(.0065, 7), "#2b2540", { ...S, scale: [1, 1, .6] }); mitaine(A, s, LAINE[1]); A.band(A.arm[s], 1.76, LAINE[1], { w: .018, h: .004, out: .012 }); A.band(A.arm[s], 1.88, LAINE[1], { w: .018, h: .004, out: .012 });
      // poches plaquées qui débordent de lumière
      const p0 = e + d(30) * i, w = .052, ang = k => v => { const q = Q.at(v, p0); return p0 + k * w / Math.hypot(q[0], q[2]); };
      [[-.6, .024, .3], [.05, .03, -.12], [.62, .022, -.35]].forEach(([x, r, t], k) => Q.sew(.405 - (k === 1 ? .008 : 0), ang(x)(.41), starGeo(r, 5, .48, .3), LIT, .008, { ...L, rot: t }));
      piece(A, Q, .415, .515, ang(-1), ang(1), (u, v) => .008 + .005 * sin(u * PI), even(8), [[0, 1], [.22, 1], [.22, 0], [.5, 0], [.85, 0], [1, 0]], (q, j) => j ? "#3a3f86" : "#232a66"); fil(A, Q, [-1, -.5, 0, .5, 1].map(x => [.437, ang(x)(.437)]), .0022, trim, .021); });
    // martingale
    piece(A, Q, .268, .3, () => PI - .62, () => PI + .62, () => .011, even(14), even(2), () => "#5a3f8f"); for (const q of [-1, 1]) Q.sew(.284, PI + .5 * q, ball(.012, 11).scale(1, 1, .55), trim, .02, M);
    // étoiles du haut, éteintes, et celle qui est en train de prendre
    const W = trail(A), lum = (v, a, r, t = 0, k = .008) => cousue(A, surQ(Q, v, a, LEN), W(Q.at(v, a)), r, LIT, { ...L, rot: t, fin: true, k }), out = (v, a, r, t = 0) => cousue(A, surQ(Q, v, a, LEN), W(Q.at(v, a)), r, OFF, { rot: t, h: .22, k: .009, fin: true });
    [[.12, 74, .026, .2], [.205, 62, .019, -.3], [.24, 96, .023, .4], [.215, -52, .02, 0], [.2, -80, .026, .5], [.1, 150, .022, .2], [.14, 205, .026, -.3], [.22, 168, .02, .1]].forEach(([v, a, r, t]) => out(v, (d(a) + TAU) % TAU, r, t));
    for (const [s, u, a, r] of [["Left", .2, 60, .024], ["Left", .6, 95, .02], ["Left", 1.16, 70, .022], ["Right", .28, 85, .021], ["Right", .7, 55, .025], ["Right", 1.2, 90, .019]]) { const Z = A.arm[s], v = A.v(Z, u); cousue(A, surS(A, Z, u, d(a), .022), p => Z.weight(p, v), r, OFF, { h: .22, k: .003, rot: u * 3 }); }
    { const a0 = TAU - d(44), at = surQ(Q, .13, a0, LEN); cousue(A, at, W, .034, "#dcb650", { ...S, rot: .15 }); for (let k = 0; k < 5; k++) { const t = .15 + (k + .5) / 5 * TAU; cousue(A, (x, y, z) => at(sin(t) * .034 + x, cos(t) * .034 + y, z), W, .0075, "#ffe9b0", { ...S, n: 4, q: .34, rot: t }); } }
    // étoiles du bas, allumées : semis serré à l'ourlet, rare vers la taille
    [[.915, 36, .036], [.89, 63, .043], [.92, 92, .035], [.885, 121, .042], [.92, 238, .04], [.885, 266, .036], [.915, 294, .043], [.885, 323, .036], [.775, 47, .032], [.755, 80, .037], [.785, 110, .03], [.785, 251, .032], [.755, 281, .037], [.775, 312, .03], [.645, 70, .028], [.625, 105, .032], [.655, 262, .032], [.635, 303, .026], [.52, 126, .023], [.53, 240, .025]].forEach(([v, a, r], k) => lum(v, d(a), r, sin(k * 2.4) * .5));
    // au dos, la constellation du réverbère
    const X = [[.895, PI, .034], [.79, PI, .022], [.69, PI, .022], [.6, PI, .026], [.555, PI - .3, .028], [.555, PI + .3, .028], [.455, PI - .42, .024], [.455, PI + .42, .024], [.39, PI, .034], [.915, PI - .24, .022], [.915, PI + .24, .022]];
    X.forEach(([v, a, r], k) => lum(v, a, r, k % 2 ? .3 : 0, k === 8 ? .017 : .008)); for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [4, 6], [5, 7], [6, 8], [7, 8], [0, 9], [0, 10]]) fil(A, Q, [0, .25, .5, .75, 1].map(t => [mix(X[a][0], X[b][0], t), mix(X[a][1], X[b][1], t)]), .0028, trim, .007, { m: 12 });
    // grand col relevé, doublé d'aube
    for (const [q, k, th] of [[NIGHT, 0, .005], [AUBE, -.0065, .003]]) A.solid(O, sheet((u, v) => { const a = mix(d(34), d(326), u), e = ss(0, .16, u) * ss(0, .16, 1 - u), r = .114 + .05 * v ** 1.3 + k, y = 1.432 + (.09 + .09 * e) * v + .012 * (1 - cos(a)) * .5; return [sin(a) * r * 1.08, y, -.042 + cos(a) * r * .98]; }, 34, 6, { th }), q, 0, 0, 0, 0, 0, 0, { weight: [["Spine2", .8], ["Neck", .2]] });
    // écharpe : deux tours, un long pan jusqu'au genou, un bout court
    tricot(A, { y: 1.482, rx: .084, rz: .072, r: .031, tilt: .3, cols: LAINE, n: 12, z: -.03 }); tricot(A, { y: 1.522, rx: .076, rz: .068, r: .026, tilt: .16, cols: [LAINE[1], LAINE[0]], n: 12, rot: .4, z: -.03 });
    for (const [v1, a, w, n, x0] of [[.655, d(31), .036, 15, .03], [.24, -d(29), .033, 6, -.034]]) { const h = k => v => { const p = Q.at(v, a); return a + (k * w + .006 * sin(v * 22)) / Math.hypot(p[0], p[2]); }, V = []; for (let k = 0; k < n; k++) V.push([k / n, k], [(k + 1) / n, k]);
      const P = (u, v) => { const x = mix(.012, v1, v), t = mix(h(-1)(x), h(1)(x), u), p = Q.at(x, t), e = .02 + .0035 * cos(u * PI * 6) + .004 * sin(v * 19), g = ss(.1, .006, x); return [mix(p[0] + sin(t) * e, x0 + (u * 2 - 1) * w * .85, g), p[1] - .004 * g, mix(p[2] + cos(t) * e, .05 + .0035 * cos(u * PI * 6), g) + .017 * sin(PI * g)]; }; A.solid(O, grid(P, even(12), V, (i, k) => k === n - 1 || k % 5 === 2 ? LAINE[1] : LAINE[0], .009), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: W });
      for (let k = 0; k < 7; k++) { const t = (k + .5) / 7, q = mix(h(-1)(v1), h(1)(v1), t), p = Q.at(v1, q), z = Q.at(v1 + .035, q); A.lock([[p[0] + sin(q) * .017, p[1] + .004, p[2] + cos(q) * .017], [z[0] + sin(q) * .018, z[1], z[2] + cos(q) * .018]], [.0062, .0048], k % 2 ? LAINE[0] : LAINE[1], { n: 6, m: 4, k0: .9, weight: trail(A) }); } }
    // lanterne de laiton à la hanche gauche
    { const p = Q.at(.36, d(112)), X0 = p[0] + sin(d(112)) * .058, Y0 = p[1] - .035, Z0 = p[2] + cos(d(112)) * .058, w = { weight: [["Hips", 1]] }, G = (g, q, y, o = {}) => A.solid(O, g, q, X0, Y0 + y, Z0, o.rx || 0, o.ry || 0, o.rz || 0, { ...M, ...w, ...o });
      G(new T.CylinderGeometry(.026, .022, .062, 6), LIT, 0, L); G(new T.CylinderGeometry(.037, .033, .01, 6), GOLD, .036); G(new T.CylinderGeometry(.03, .034, .012, 6), GOLD, -.037); G(new T.CylinderGeometry(.008, .037, .028, 6), "#c98a2c", .055); G(ball(.009, 9), GOLD, .073); G(ring(.017, .0032, 18), GOLD, .092, { ry: d(112) + PI / 2 }); G(new T.CylinderGeometry(.014, .02, .008, 6), "#c98a2c", -.047);
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, x = sin(a) * .0295, z = cos(a) * .0295; A.solid(O, new T.CylinderGeometry(.0028, .0028, .066, 5), GOLD, X0 + x, Y0, Z0 + z, 0, 0, 0, { ...M, ...w }); } }
    // perche repliée le long de la cuisse droite : crochet et mèche
    { const p = Q.at(.42, d(-100)), q = Q.at(.66, d(-100)), o = [p[0] - .016, p[1], p[2]], e = [q[0] - .014, q[1], q[2]], at = t => [mix(o[0], e[0], t), mix(o[1], e[1], t), mix(o[2], e[2], t)], w = { bone: "RightUpLeg", k0: 1, ...M };
      A.lock([at(1.05), at(.5), at(0), at(-.1)], [.0065, .0065, .0065, .0055], GOLD, { ...w, n: 8, m: 10 }); for (const t of [.02, .5, .97]) A.lock([at(t - .02), at(t), at(t + .02)], [.0095, .011, .0095], "#c98a2c", { ...w, n: 9, m: 4 });
      const h = at(-.1); A.lock([h, [h[0], h[1] + .025, h[2] + .004], [h[0], h[1] + .042, h[2] + .024], [h[0], h[1] + .03, h[2] + .044], [h[0], h[1] + .012, h[2] + .038]], [.0055, .005, .005, .0045, .003], GOLD, { ...w, n: 7, m: 16 }); A.lock([h, [h[0], h[1] + .028, h[2] - .013], [h[0] - .002, h[1] + .05, h[2] - .014]], [.005, .0065, .001], CREAM, { ...w, n: 7, m: 6, mat: "main", tip: "#e2703a" }); }
    // haut-de-forme cabossé, bougie coulée sur le bord
    const hat = { y: oy + .078, z: -.006, rx: -.09, rz: -.13 }, bosse = (q, a) => { const r = Math.hypot(q.x, q.z), u = Math.max(0, q.y - .01) / .2, out = Math.max(0, r - .137) / .075; if (u > .02 && r > .06) { const k = 1 - .15 * bell(Math.atan2(sin(a - .75), cos(a - .75)), .5) * bell(u - .62, .17) - .1 * bell(Math.atan2(sin(a + 2), cos(a + 2)), .6) * bell(u - .4, .16) + .022 * sin(u * 26 + a) * ss(.15, .4, u); q.x *= k; q.z *= k; } if (q.y < .03 && out > 0) { q.y += .036 * out ** 1.6 * sin(a) ** 2 - .01 * out * cos(a) ** 2 + .004 * sin(a * 5) * out; q.z *= 1.05; } q.x += .034 * u * u; q.y -= .016 * u * sin(a + .6) * ss(.6, 1, u); };
    tour(A, [[-.004, .12, "#1c2458"], [-.003, .16], [-.001, .204], [.004, .211, "#0f1436"], [.009, .204, NIGHT], [.01, .165], [.013, .138], [.02, .1355], [.02, .139, AUBE, 1], [.035, .1395], [.052, .138], [.052, .1335, NIGHT, 1], [.075, .131], [.1, .13], [.125, .131], [.15, .134], [.175, .139], [.192, .1435], [.2, .1425], [.204, .134], [.203, .1], [.199, .05]], { ...hat, n: 36, cap1: true, warp: bosse, mat: "main" });
    const at = (x, y, z) => new T.Vector3(x, y, z).applyEuler(new T.Euler(hat.rx, 0, hat.rz)).add(new T.Vector3(0, hat.y, hat.z)), bx = .112, bz = .142, b = (y, x = 0, z = 0) => at(bx + x, y, bz + z);
    { const p = b(.014), q = b(.034), r = b(.066), f = b(.088); H(A, lat([[0, -.004], [.026, -.003], [.024, .004], [.015, .007], [.0142, .04], [.0125, .045], [.006, .043], [0, .043]], 18), CREAM, p.x, p.y, p.z, { rx: hat.rx, rz: hat.rz, ...S }); for (const [x, z, y, l] of [[.0135, .003, .034, .026], [-.004, .0138, .038, .03], [-.012, -.004, .03, .016]]) hl(A, [b(y, x, z).toArray(), b(y - l * .5, x * 1.12, z * 1.12).toArray(), b(y - l, x * 1.2, z * 1.2).toArray()], [.003, .0042, .0052], "#fff8ea", { n: 7, m: 6, k0: 1, ...S }); hl(A, [b(.05).toArray(), b(.06, .001).toArray(), r.toArray()], [.0016, .0016, .0016], "#2b2540", { n: 5, m: 4 }); H(A, starGeo(.027, 5, .5, .34), "#fff3b0", f.x, f.y, f.z, { rz: -.1, ry: .35, ...L }); void q; }
    { const p = at(-.085, .037, .112); H(A, starGeo(.027, 5, .47, .3), OFF, p.x, p.y + .008, p.z, { ry: -.65, rz: .35 }); }
    // cheveux, favoris en éventail, sourcils en broussaille, bésicles, nez rougi
    skull(A, m, hair, { lim1: COURT, lift: .05, ripple: .012, waves: 17, twist: .6, nu: 46, nv: 13 }); for (let k = -4; k <= 4; k++) { const g = sin(k * 2.7 + 1), z = -.143 + abs(k) * .009; hl(A, [[k * .029, oy + .012, z + .006], [k * .032 + .004 * g, oy - .035, z + .002], [k * .034 + .012 * g, oy - .066 - .014 * abs(g), z + .024]], [.016, .024 + .004 * g, .003], k % 2 ? "#dfdff4" : hair, { flat: .5, m: 11, n: 8, tip: "#cfd2f0" }); }
    both((s, i) => { [[.05, .006, .118], [.02, -.018, .122], [-.012, -.044, .116], [-.045, -.068, .104], [-.07, -.094, .086]].forEach(([y0, y1, l], k) => { const t = -.05 - k * .33, x0 = .128 - k * .004, z0 = .062 + k * .007; hl(A, [[x0 * i, oy + y0, z0], [(x0 + cos(t) * l * .5) * i, oy + y0 + sin(t) * l * .42 - .004, z0 + .014], [(x0 + cos(t) * l) * i, oy + y0 + sin(t) * l + .02, z0 - .012]], [.014, .024, .002], k % 2 ? "#e3e2f6" : hair, { flat: .55, m: 13, n: 8, tip: "#cfd2f0" }); });
      for (let k = 0; k < 3; k++) hl(A, [[(.022 + k * .021) * i, oy + .058 + .004 * k, .146 - k * .011], [(.036 + k * .024) * i, oy + .074 - .004 * k, .152 - k * .014], [(.052 + k * .027) * i, oy + .072 - .01 * k, .144 - k * .018]], [.006, .0085, .0015], hair, { n: 7, m: 9, flat: .7 });
      H(A, ring(.0305, .0026, 26), GOLD, .041 * i, oy - .012, .1545, { ry: .28 * i, rx: -.12, ...M }); hl(A, [[.071 * i, oy - .006, .147], [.115 * i, oy + .008, .11], [.147 * i, oy + .018, .03]], [.0022, .0022, .0022], GOLD, { n: 5, m: 10, k0: 1, ...M }); });
    hl(A, [[-.012, oy - .008, .1625], [0, oy - .003, .169], [.012, oy - .008, .1625]], [.0024, .0024, .0024], GOLD, { n: 5, m: 6, k0: 1, ...M }); H(A, ball(.0195, 12), "#f08a94", 0, oy - .017, .152, { scale: [1, .92, .9] });
    A.shoes({ c: shoe, sole: "#2b2540", trim: "#3a3550", size: 1.02, high: .02, heel: .008, ...S });
  } },
  // Marchand forain : sa barbe EST une barbe à papa, enroulée au bout sur son cornet. Quelqu'un en a déjà mangé un morceau.
  s1_barberose: { morph: "fort", nails: false, spec: { shoulder: 20.4, belly: .022 }, make(A, c, m) {
    const { skin, coat, pants, shoe } = c, oy = m.head.oy, BLEU = "#9fe0f2", CARAMEL = "#b06a35", ROSE = coat, h0 = A.at("Head"), HY = h0.y + oy, HZ = h0.z, F = y => A.torso.at(Math.min(y, 1.43), 0, 0)[2];
    legs(A, [[-.1, .012, pants], [.3, .022], [1.5, .02], [1.9, .024], [1.9, .026, "#1c2750"], [2.02, .024]], { fold: .004, n: 36, step: .038, shade: (u, a) => Math.round(a / TAU * 36) % 4 === 0 ? 2.3 : 1 });
    A.wrap(A.torso, [[.868, .01, pants], [1.062, .016], [1.062, .012, "#f8f2ec"], [1.49, .01], [1.49, 0, skin], [1.62, 0]], { cap0: true, fold: .002 });
    // chemise à manches bouffantes, élastiques dorés, poignets boutonnés
    arms(A, [[-.2, .014, "#f8f2ec"], [.04, .026], [.24, .036], [.43, .02], [.53, .02], [.64, .03], [.95, .038], [1.3, .046], [1.58, .042], [1.7, .02], [1.7, .024, ROSE], [1.86, .022], [1.86, 0, skin], [2, 0]], { fold: .008, n: 24 });
    both((s, i) => { A.band(A.arm[s], .48, GOLD, { w: .024, h: .007, out: .022, waves: 14, ...M }); A.place(A.arm[s], 1.78, d(80), .025, ball(.0085, 8), GOLD, { ...M, scale: [1, 1, .6] }); });
    // gilet à rayures : bords nets, encolure en pointe, liseré et boutons dorés
    const Y = a => 1.478 - .15 * bell(Math.atan2(sin(a), cos(a)), .3); A.solid(O, grid((u, v) => { const a = u * TAU - PI; return A.torso.at(mix(1.058, Y(a), v), a, .021 + .004 * sin(v * PI)); }, cells(30), even(11), i => i % 2 ? CREAM : ROSE, .007), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: p => A.torso.weight(p, p[1]), ...S });
    for (let k = 0; k < 4; k++) A.place(A.torso, 1.1 + k * .052, 0, .029, ball(.0095, 9), GOLD, { ...M, scale: [1, 1, .55] }); A.collar("#ffffff", { y: 1.485, rx: .088, rz: .078, z: -.035, r: .022, tilt: .22, flat: 1.15 });
    // au dos : l'enseigne du marchand, brodée à plat
    pt(A, 1.3, PI, .15, .15, CREAM, { out: .029, th: .004, e: 1, n: 34, rim: GOLD }); for (const [x, y, w, q] of [[-.026, .012, .056, "#ff9fcb"], [.027, .01, .056, "#ff9fcb"], [0, .035, .056, "#ffc4de"], [0, .004, .06, "#ff9fcb"]]) pt(A, 1.3 + y, PI + x * 6, w, w * .86, q, { out: .034, th: .004, e: 1, n: 20 }); A.patch(A.torso, 1.264, PI, .03, .05, "#ffffff", { out: .034, th: .003, n: 9, stiff: true, form: t => [sin(t) * .017 * (cos(t) > 0 ? 1 : .35 + .65 * (1 + cos(t))), cos(t) * .03], rim: "#e0306f", k: 1 }); for (const q of [-1, 1]) A.strap(A.torso, [[1.285, PI + .06 * q], [1.24, PI + .004 * q]], .004, "#e0306f", { out: .038, th: .003, m: 4 });
    // tablier long, ourlet festonné, poche à cornets
    const T0 = 1.075, LEN = .74, i0 = A.lot("main").w.length, Q = cloth(A, { top: T0, a0: d(-84), a1: d(84), len: () => LEN, flare: (v, a) => .05 * v + (.03 * ss(0, .22, v) + .02 * bell(v - .55, .2)) * bell(Math.atan2(sin(a), cos(a)), .8), out: .032, folds: 10, depth: .01, U: 48, V: 13, th: .007, mat: "main", hue: [[0, CREAM], [.83, "#fbe6cc"], [.83, ROSE], [.845, ROSE], [.845, "#fbe6cc"], [.87, "#fbe6cc"], [.87, ROSE], [.9, ROSE], [.9, "#fbe6cc"], [1, "#fbe6cc"]] }), w = trail(A);
    Q.frill(() => .955, .055, .012, 34, .012, [[0, ROSE], [.62, "#ff86ae"], [1, "#ffd3e2"]], { nv: 3, nu: 90 });
    both((s, i) => fil(A, Q, Array.from({ length: 9 }, (_, k) => [.02 + .94 * k / 8, d(83.4) * i]), .005, ROSE, .001, { m: 20, mat: "main" })); A.band(A.torso, T0 - .006, ROSE, { w: .036, h: .007, out: .036 }); A.bow(A.torso, T0 - .008, PI, .05, ROSE, { out: .046, tails: 2.4, open: .3 });
    const ph = v => { const p = Q.at(v, 0); return .098 / Math.hypot(p[0], p[2]); }; piece(A, Q, .17, .43, v => -ph(v), v => ph(v), (u, v) => .012 + .012 * sin(u * PI) * (1 - v * .6), even(18), [[0, 1], [.16, 1], [.16, 0], [.6, 0], [1, 0]], (i, j) => j ? ROSE : "#ffe3c2");
    deuxPans(A, i0); { const z = Q.at(.17, 0), y0 = z[1], z0 = z[2] + .014, wp = [["Hips", .75], ["LeftUpLeg", .125], ["RightUpLeg", .125]]; [[-.058, .022, .16, "#ffffff", "#ff9fcb"], [0, .028, -.05, "#fff4c8", "#7fd6ea"], [.06, .02, -.2, "#ffffff", "#ff5f93"]].forEach(([x, y, r, a, b]) => { cornet(A, [x, y0 + y + .03, z0], .023, .09, a, b, wp, { rx: .12, rz: r, n: 3 }); const q = ["#ffa9d2", "#a8e6f5", "#ffe08f"][x < 0 ? 0 : x ? 2 : 1]; for (const [X, Y, R] of [[-.012, .036, .02], [.013, .038, .019], [0, .056, .02]]) A.solid(O, ball(R, 9), q, x - sin(r) * Y + X, y0 + y + .008 + Y, z0 + .002, 0, 0, 0, { weight: wp }); });
      for (const [x, r, l] of [[-.03, .14, .075], [.033, -.1, .09]]) A.solid(O, new T.CylinderGeometry(.0036, .0036, l, 6), "#e2b77c", x, y0 + l * .55, z0 + .012, .1, 0, -r, { weight: wp }); }
    // la barbe : joues et menton suivent la tête, la masse suit le haut du buste
    const SUCRE = ["#ffd9ea", "#ffb2d6", "#ff9fcb", "#ff8fc1", "#ff7fb5"], teinte = (p, bite, a) => bite ? "#dd4488" : new T.Color(fade(SUCRE, ss(1.33, 1.68, p[1]))).multiplyScalar(.93 + .07 * sin(p[1] * 130 + p[0] * 85)), wb = p => { const h = ss(1.45, 1.57, p[1]); return [["Head", h], ["Spine2", 1 - h]].filter(x => x[1] > .003); };
    const J = []; both((s, i) => [[.139, .022, .036, .026], [.141, -.022, .052, .034], [.128, -.066, .07, .042], [.098, -.104, .092, .046], [.053, -.127, .112, .046]].forEach(([x, y, z, r]) => J.push([x * i, HY + y, HZ + z, r]))); J.push([0, HY - .131, HZ + .12, .046]);
    nuage(A, [0, HY, HZ], [.135, .14, .135], J, teinte, { nu: 60, nv: 31, k: 170, av: .3, weight: [["Head", 1]] });
    const MB = [[-.085, 1.575, .058], [0, 1.58, .06], [.085, 1.575, .058], [-.098, 1.515, .058], [-.032, 1.525, .066], [.04, 1.516, .054], [.104, 1.51, .055], [-.09, 1.455, .054], [-.022, 1.458, .056], [.052, 1.462, .064], [.105, 1.446, .046], [-.055, 1.405, .05], [.012, 1.4, .054], [.066, 1.405, .046], [-.012, 1.36, .045], [.03, 1.355, .04]].map(([x, y, r]) => [x, y, mix(F(y) + .046, HZ + .088, ss(1.47, 1.6, y)) - abs(x) * .28, r]);
    const zc = F(1.46) + .03, at = nuage(A, [0, 1.475, zc], [.06, .05, .035], MB, teinte, { h: .07, nu: 76, nv: 50, k: 190, av: .5, weight: wb, mords: [[-.134, 1.542, .035], [-.121, 1.488, .037], [-.12, 1.434, .034]] });
    // bout enroulé sur le cornet
    const cz = F(1.33) + .052, spire = Array.from({ length: 22 }, (_, k) => { const t = k / 21, a = t * TAU * 2.6 + .6, r = mix(.044, .026, t); return [.006 + sin(a) * r, mix(1.365, 1.292, t), cz + cos(a) * r * .8]; }); A.lock(spire, [.02, .024, .022, .019, .015, .004], "#ffb2d6", { n: 8, m: 46, k0: 1, tip: "#ffd9ea", bone: "Spine2" }); cornet(A, [.006, 1.34, cz + .004], .043, .138, "#ffffff", "#e0306f", [["Spine2", 1]], { rx: .04, n: 3, tour: .8 });
    // cristaux de sucre et ticket de tombola resté collé
    for (let k = 0; k < 10; k++) { const [p, n] = at(-.5 + (k * .618 % 1) * 1.6, .85 + k * .145); colle(A, p, n, starGeo(.0105, 4, .4, .5), "#ffffff", wb(p), { rot: k, ...S }); }
    { const [p, n] = at(.48, 1.42), g = new T.Shape(); g.moveTo(-.027, -.015); g.lineTo(.027, -.015); g.lineTo(.027, -.005); g.absarc(.027, 0, .005, -PI / 2, PI / 2, true); g.lineTo(.027, .015); g.lineTo(-.027, .015); g.lineTo(-.027, .005); g.absarc(-.027, 0, .005, PI / 2, -PI / 2, true); g.lineTo(-.027, -.015);
      const w0 = wb(p), N0 = [n[0] * .8, .22, n[2]]; colle(A, p, N0, new T.ExtrudeGeometry(g, { depth: .0024, bevelEnabled: false, curveSegments: 5 }), "#ffc93f", w0, { rot: .3, out: .009, ...S }); colle(A, p, N0, starGeo(.0095, 5, .48, .2), "#e0306f", w0, { rot: .3, out: .0116 }); }
    // moustache en deux rouleaux, joues, sourcils
    both((s, i) => { hl(A, [[.002 * i, oy - .031, .154], [.034 * i, oy - .037, .163], [.076 * i, oy - .04, .155], [.112 * i, oy - .022, .133], [.12 * i, oy + .008, .13], [.1 * i, oy + .017, .142], [.088 * i, oy + .002, .15]], [.013, .02, .023, .02, .015, .011, .003], "#ff8cc0", { n: 10, m: 28, tip: "#ffcfe5", k0: 1 }); hl(A, [[.012 * i, oy - .025, .1705], [.05 * i, oy - .027, .1765], [.09 * i, oy - .02, .164]], [.0015, .004, .001], "#ffcfe5", { n: 5, m: 9, k0: 1 });
      H(A, ball(.026, 12), "#ee7f6c", .087 * i, oy - .004, .114, { scale: [1, .72, .42], ry: .66 * i }); for (let k = 0; k < 3; k++) H(A, ball(.0125 - k * .0012, 9), k % 2 ? "#c4eef8" : BLEU, (.026 + k * .019) * i, oy + .063 + .005 * sin(k * 1.6), .143 - k * .008, { scale: [1.15, .8, .7] }); });
    // cheveux de sucre bleu, houppe et canotier de travers
    const HB = [[0, .1, .108, .044], [-.052, .094, .096, .041], [.054, .096, .094, .04], [-.1, .08, .06, .038], [.1, .08, .06, .038]]; both((s, i) => HB.push([.128 * i, .045, .006, .036], [.122 * i, .0, -.05, .04], [.082 * i, -.034, -.092, .046], [.1 * i, .062, -.07, .05], [.034 * i, .02, -.12, .052], [.03 * i, -.06, -.11, .042])); HB.push([0, .1, -.08, .06], [0, .13, .02, .06]);
    nuage(A, [0, HY, HZ], [.128, .134, .128], HB.map(([x, y, z, r]) => [x, y + HY, z + HZ, r]), p => new T.Color(fade(["#62bfe2", "#84d2ef", BLEU, "#c4eef8"], ss(HY - .1, HY + .18, p[1]))).multiplyScalar(.94 + .06 * sin(p[1] * 120 + p[0] * 70)), { nu: 54, nv: 33, k: 170, weight: [["Head", 1]], noyau: (a, t) => { const l = COURT(Math.atan2(sin(a), cos(a))); return .128 + .03 * ss(l, l - .16, t); } });
    const hat = { y: oy + .128, z: -.018, rx: -.12, rz: .2 }, PAILLE = "#f3d48a", P2 = "#e6bf6c", hp = (x, y, z) => new T.Vector3(x, y, z).applyEuler(new T.Euler(hat.rx, 0, hat.rz)).add(new T.Vector3(0, hat.y, hat.z));
    tour(A, [[0, .1, P2], [-.001, .135], [.0, .165, PAILLE], [-.001, .195], [.004, .202, P2], [.01, .197, PAILLE], [.0105, .18, P2], [.012, .163, PAILLE], [.0125, .146, P2], [.014, .127, PAILLE], [.03, .1255], [.045, .1245, P2], [.058, .1238, PAILLE], [.07, .1232, P2], [.079, .121, PAILLE], [.082, .114], [.083, .085, P2], [.084, .055, PAILLE], [.084, .025, P2]], { ...hat, n: 36, cap1: true, warp: q => { q.z *= 1.06; } });
    { const p = hp(0, .034, 0); H(A, grid((u, v) => { const a = u * TAU + (v - .5) * .16; return [sin(a) * .1295, (v - .5) * .037, cos(a) * .1295 * 1.06]; }, cells(24), even(1), i => i % 2 ? CREAM : ROSE, .003), "#ffffff", p.x, p.y, p.z, { rx: hat.rx, rz: hat.rz, ...S }); const q = hp(.127, .034, .035); for (const [a, l] of [[.5, .05], [2.5, .05], [3.6, .06], [-.75, .058]]) hl(A, [[q.x, q.y, q.z], [q.x + .012, q.y + cos(a) * l * .55 + .004, q.z + sin(a) * l * .6], [q.x + .008, q.y + cos(a) * l, q.z + sin(a) * l]], [.007, .016, a > 3 || a < 0 ? .013 : .006], a > 3 || a < 0 ? CREAM : ROSE, { flat: .3, face: [1, 0, 0], n: 8, m: 8, ...S }); H(A, ball(.0115, 9), GOLD, q.x + .01, q.y, q.z, M); }
    A.shoes({ c: shoe, sole: "#5a3320", trim: CARAMEL, laces: CARAMEL, size: 1.05, high: .026 }); both((s, i) => { const P = A.at(s + "Foot"), B = A.at(s + "ToeBase"), e = Math.atan2(B.x - P.x, B.z - P.z), z = .122, x = -.004 * i; A.solid(O, ball(1, 18), CARAMEL, P.x + sin(e) * z + cos(e) * x, .052, P.z + cos(e) * z - sin(e) * x, .12, e, 0, { scale: [.0515, .038, .073], weight: [[s + "ToeBase", 1]], ...S }); });
  } },
  s1_tess: provisoireCoupe("femme"),
  s1_vermillon: provisoireCoupe("femme"),
};

/** Casier : identifiant, nom, rareté, vendue en boutique (true) ou gagnée par quête (false). Lignes DÉFINITIVES, posées par le socle : n'y touche pas. */
export const CASIER = [
  ["s1_lumignon", "Lumignon", "super", true],
  ["s1_barberose", "Barbe-Rose", "epic", true],
  ["s1_tess", "Tess Tonnerre", "hard", false],
  ["s1_vermillon", "Madame Vermillon", "medium", false],
];

/** Attitude du salon : s1_x: ["mannequin", { m: 1, ex: "cool" }] (nom d'une attitude de lobbyAttitudes.js, puis ses touches). Lignes d'attente : choisis la tienne.
 *  Deux tenues ne peuvent pas avoir la même attitude avec les mêmes touches (test/corps.test.cjs). */
export const ATTITUDES = {
  s1_lumignon: ["pense", { ex: "serein", yaw: .12, lk: .3 }],
  s1_barberose: ["ceinture", { ex: "joy", yaw: -.1, sw: .1 }],
  s1_tess: ["lunettes", { lk: .315 }],
  s1_vermillon: ["mannequin", { lk: .316 }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_lumignon: "courte", s1_barberose: "courte",
};
