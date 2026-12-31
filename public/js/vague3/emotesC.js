// Vague 3, lot « emotes-c » : quatre numéros en solo (parachute, nuage d'orage, étoiles, chien en ballon).
// Repère du personnage : +Z devant, +X à sa gauche, sol à 0. Tout est créé au lancement et rendu à la fin.
// Une animation = des pistes (clés datées, lissées) lues à l'instant t : rien ne s'accumule, rien ne se crée en route.
import * as THREE from "three";
import { ease, seg, hump, lerp, fract, pop, seed, std, add, lathe, free, inst, put, card, palm, burst, together } from "../sugarAtelierEmotes.js";
import { bone, span, done, headFit } from "../sugarSpectacle.js";
import { ajouteEffets } from "../sugarAtelierEffets.js";
import { poseHand } from "../hands.js";
const { sin, cos, PI, min, max, abs, floor, exp, sqrt, atan2, hypot } = Math, TAU = PI * 2, HIP = .95;

// ---------- Pistes ----------
/** Clés [instant, valeurs…] reliées par une courbe sans dépassement : deux clés égales tiennent la pose.
 *  Lecture : piste(t) donne la première valeur, piste(t, sortie) remplit le tableau. */
function piste(...K) {
  const n = K.length, d = K[0].length - 1, T = K.map(k => k[0]), P = new Float64Array(n * d), M = new Float64Array(n * d);
  K.forEach((k, i) => { for (let j = 0; j < d; j++) P[i * d + j] = k[j + 1]; });
  for (let i = 1; i < n - 1; i++) for (let j = 0; j < d; j++) {
    const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], a = (P[i * d + j] - P[(i - 1) * d + j]) / h0, b = (P[(i + 1) * d + j] - P[i * d + j]) / h1;
    M[i * d + j] = a * b <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  }
  const at = (i, j, h, u) => { const p = i * d + j, q = p + d, v = u * u, w = v * u; return P[p] * (2 * w - 3 * v + 1) + M[p] * h * (w - 2 * v + u) + P[q] * (3 * v - 2 * w) + M[q] * h * (w - v); };
  return (t, out) => {
    let i = 0; while (i < n - 2 && t >= T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = min(1, max(0, (t - T[i]) / h)); if (!out) return at(i, 0, h, u);
    for (let j = 0; j < d; j++) out[j] = at(i, j, h, u); return out;
  };
}
const met = (o, x, y, z) => { o[0] = x; o[1] = y; o[2] = z; return o; };
const vers = (o, x, y, z, k) => { o[0] += (x - o[0]) * k; o[1] += (y - o[1]) * k; o[2] += (z - o[2]) * k; return o; };

// ---------- Corps ----------
const main = () => ({ p: [0, 1, .3], f: [0, 0, 1], n: [1, 0, 0], k: 0, curl: "loose" });
/** Une pose par emote, réécrite à chaque lecture. */
const pantin = () => ({
  arms: { R: [null, null], L: [null, null] }, hands: { R: main(), L: main() }, fingers: { R: "loose", L: "loose" }, fingersK: 0,
  feet: { R: [-.14, .125, 0], L: [.14, .125, 0] }, toe: { R: 0, L: 0 }, feetW: 0, flat: .4, legs: undefined,
  spine: [0, 0], head: [0, 0], drop: 0, bob: 0, sway: 0, roll: 0, pitch: 0, yaw: 0, move: [0, 0],
});
/** Bras au repos le long du corps : point de départ et d'arrivée de chaque geste. */
const bras = (o, V) => { o.arms.R[0] = V(-.24, -.95, .12); o.arms.R[1] = V(-.05, -.85, .5); o.arms.L[0] = V(.24, -.95, .12); o.arms.L[1] = V(.05, -.85, .5); };
const E1 = new THREE.Euler(0, 0, 0, "YXZ"), V1 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
/** Point donné debout, dans le corps : il suit la hauteur, le balancement et l'inclinaison de la pose. */
const suit = (o, a) => {
  V1.set(a[0], a[1] - HIP, a[2]).applyEuler(E1.set(o.pitch, o.sway, o.roll, "YXZ"));
  return met(a, V1.x + o.move[0], V1.y + HIP + o.bob - o.drop, V1.z + o.move[1]);
};
const tourne = (o, a) => { V1.set(a[0], a[1], a[2]).applyEuler(E1.set(o.pitch, o.sway, o.roll, "YXZ")); return met(a, V1.x, V1.y, V1.z); };
const suitMain = (o, h) => { suit(o, h.p); tourne(o, h.f); tourne(o, h.n); };
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();
/** Réunit des formes en une seule, chacune avec sa couleur : un seul dessin. */
function fonte(L) {
  let nv = 0, ni = 0; for (const [g] of L) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), k = new Float32Array(nv * 3), x = new Uint32Array(ni); let v = 0, i = 0;
  for (const [g, c] of L) {
    const m = g.attributes.position.count; p.set(g.attributes.position.array, v * 3); n.set(g.attributes.normal.array, v * 3); COL.set(c);
    for (let j = 0; j < m; j++) { k[(v + j) * 3] = COL.r; k[(v + j) * 3 + 1] = COL.g; k[(v + j) * 3 + 2] = COL.b; }
    if (g.index) for (let j = 0; j < g.index.count; j++) x[i++] = g.index.getX(j) + v; else for (let j = 0; j < m; j++) x[i++] = j + v; v += m; g.dispose();
  }
  const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.BufferAttribute(p, 3)); o.setAttribute("normal", new THREE.BufferAttribute(n, 3)); o.setAttribute("color", new THREE.BufferAttribute(k, 3)); o.setIndex(new THREE.BufferAttribute(x, 1)); return o;
}

// ============================== 1. Atterrissage couture ==============================
const VOL = { saut: .4, flop: .74, sol: 4.5, chute: 5.2, sort: 6.62, pose: 7.5, fin: 8.35 };
/** Hauteur (0 à 1) : détente, secousse quand la voile s'ouvre, longue descente. */
const volH = piste([0, 0], [.38, 0], [.7, .88], [.84, .8], [1.2, 1], [2.7, .62], [4.5, 0], [9, 0]);
const volBal = t => .25 * sin((t - 1) / 1.8 * TAU) * hump(t, .85, 1.5, 3.7, 4.45);
//                      t     fléchi  buste  tête   regard  cap   voûte
const volCorps = piste([0, 0, 0, 0, 0, 0], [.1, 0, 0, 0, 0, 0], [.32, .26, .34, .12, 0, 0], [.48, 0, -.1, .1, 0, 0], [.74, 0, -.04, .3, 0, 0], [1.2, 0, -.07, .1, .1, .12],
  [2.1, 0, -.07, .1, .38, .2], [3.1, 0, -.07, .1, -.32, -.16], [4.1, 0, -.05, .04, .2, .05], [4.5, 0, -.02, 0, 0, 0], [4.68, .07, .04, -.05, 0, 0], [4.98, .2, .2, -.28, .1, .1], [5.2, .1, .06, .1, .1, .05], [5.32, .06, -.06, .42, 0, 0],
  [5.5, .16, .1, .2, 0, 0], [5.7, .74, .42, -.12, 0, 0], [6.55, .73, .4, -.12, 0, 0], [6.8, .53, .24, 0, 0, 0], [7.06, .52, .22, .05, 0, 0], [7.36, -.01, -.02, .1, -.1, -.1], [7.52, .05, -.12, .26, -.45, .42], [8.4, .04, -.1, .24, -.36, .4], [8.8, 0, 0, 0, 0, 0]);
// main droite : élan, suspentes, tête protégée, sortie par la cheminée, pose
const volD = piste([0, -.26, .95, .12], [.3, -.36, .95, -.24], [.62, -.17, 1.93, .1], [5.22, -.17, 1.93, .1], [5.46, -.2, 1.72, .22], [5.74, -.13, 1.62, .32], [6.5, -.13, 1.62, .32], [6.78, -.03, 2.06, .06], [7.12, -.03, 2.06, .06], [7.3, -.1, 2.02, .1], [7.54, -.21, 1.99, .06], [9, -.19, 1.985, .07]);
const volDf = piste([0, 0, -.8, .5], [.3, -.2, -.8, -.4], [.62, .1, 1, .12], [5.3, .1, 1, .12], [5.74, .1, .8, .3], [6.5, .1, .8, .3], [6.74, 0, 1, .05], [7.2, 0, 1, .05], [7.54, .85, .2, .25], [9, .85, .12, .28]);
const volG = piste([0, .26, .95, .12], [.3, .36, .95, -.24], [.62, .4, 1.62, .14], [.95, .47, 1.56, .16], [4.5, .47, 1.56, .16], [4.96, .52, 1.06, .2], [5.2, .5, 1.12, .22], [5.44, .22, 1.7, .24], [5.74, .13, 1.6, .32], [6.9, .13, 1.5, .32], [7.3, .3, 1.02, .12], [7.54, .225, 1.02, .05], [9, .225, 1.02, .05]);
const volGf = piste([0, 0, -.8, .5], [.3, .2, -.8, -.4], [.62, .3, 1, .1], [4.5, .16, 1, .1], [4.96, .8, -.2, .5], [5.2, .7, .1, .5], [5.46, -.2, .9, .2], [5.74, -.1, .8, .3], [6.9, -.1, .8, .3], [7.3, .1, -.8, .3], [7.54, -.35, -.7, .45], [9, -.35, -.7, .45]);
const VOLP = pantin();
function volPose(t, V, w, c) {
  const o = VOLP, q = o.spine, salon = !!c?.isLobbyModel, H = salon ? .13 : .85, h = volH(t) * H, a = volBal(t), air = hump(t, .4, .56, 4.38, 4.52), coucou = hump(t, .8, 1.05, 4.2, 4.6), rev = hump(t, 4.62, 4.92, 5.06, 5.3), chic = seg(t, 7.3, 7.54), bas = hump(t, 5.45, 5.74, 7.05, 7.36);
  bras(o, V); volCorps(t, S6); o.drop = S6[0] * w; o.bob = h; o.sway = S6[4] * w; q[0] = S6[1] * w; q[1] = 0; o.head[0] = S6[2] * w; o.head[1] = S6[3] * w;
  o.roll = a + .1 * chic * w; o.pitch = -.05 * air; met(o.move, .8 * sin(a) + .08 * chic * w, 0, 0); o.move[1] = -.12 * bas * w;
  const { R, L } = o.hands, k = w * seg(t, .12, .4);
  volD(t, R.p); volDf(t, R.f); if (salon) R.p[1] -= .14 * hump(t, .45, .62, 5.2, 5.4); met(R.n, lerp(.6, .1, chic), lerp(.1, -1, chic), lerp(.6, .1, chic)); R.k = k; R.curl = t < .5 ? "loose" : t < 5.2 ? "fist" : t < 7.25 ? "flat" : "loose"; suitMain(o, R);
  const signe = .85 * sin((t - .8) * 5.4) * coucou, toc = .22 * sin(t * 21) * hump(t, 6.82, 6.9, 7.02, 7.1);
  volG(t, L.p); volGf(t, L.f); L.p[0] += .018 * signe; met(L.n, lerp(-.4, -1, max(bas, chic)) * (1 - coucou) + sin(signe - .15), -.4 * rev, cos(signe) * coucou + .2 * bas); L.k = k; L.curl = "loose"; suitMain(o, L); R.f[0] += toc; R.p[0] += toc * .12;
  // jambes serrées, pointes tendues, un peu en retard sur le balancement
  const lag = volBal(t - .16) * 1.35; for (const s of [-1, 1]) {
    const F = s < 0 ? o.feet.R : o.feet.L, y = .125 + h; met(F, s * lerp(.14, .042, air) + s * .1 * bas, y, s * .03);
    if (air > 0) { met(F, F[0], .1, s * .035 - .05); suitAir(o, F, lag, air, y, s); }
    if (s > 0) { vers(F, -.07, .17, -.2, rev); vers(F, .25, .135, .2, chic); } else vers(F, -.09, .125, -.05, chic);
    const pied = lerp(0, 1.05, air) + .5 * hump(t, 4.44, 4.52, 4.56, 4.78); o.toe[s < 0 ? "R" : "L"] = min(1.1, pied) + (s > 0 ? .75 * rev + .25 * chic : 0); F[1] += .07 * hump(t, 4.44, 4.52, 4.56, 4.78);
  }
  o.bob += .06 * hump(t, 4.42, 4.52, 4.56, 4.8); o.feetW = 1; o.flat = .3; return o;
}
const S6 = [0, 0, 0, 0, 0, 0];
function suitAir(o, F, lag, air, y, s) { V1.set(F[0], F[1] - HIP, F[2]).applyEuler(E1.set(o.pitch, o.sway, lag, "YXZ")); F[0] = lerp(s * .14, V1.x + o.move[0], air); F[1] = lerp(y, V1.y + HIP + o.bob, air); F[2] = lerp(s * .03, V1.z, air); }

// La voile : douze fuseaux, trois formes (ouverte, tombée, collerette), un frisson et deux bosses. Une seule forme déformée par la carte graphique.
const NF = 12, NC = [0, .035, .2, .4, .6, .8, .965, 1], NR = 20, RING = NR + 1, COLS = NC.length;
/** Les trois formes : u du trou central (0) à l'ourlet (1), f = fuseau + position dans le fuseau. */
const FORMES = [
  (u, f, o) => { const v = fract(f), b = sin(PI * v), g = .1 + 1.62 * u, r = sin(min(g, 1.5)) * (1 - .1 * max(0, g - 1.35)) * (1 + .055 * b * sin(min(PI, g * 1.7)) - .035 * (1 - b)); return o.set(r, .42 + .56 * cos(g * .93) + .1 * b * u ** 6, 0); },
  (u, f, o) => { const pli = cos(f * TAU) * .5 + .5 * cos(f * TAU * .5 + 1), k = ease((u - .15) / .5), r = u < .3 ? lerp(.12, .46, (u / .3) ** .8) : u < .72 ? lerp(.46, .7, ease((u - .3) / .42)) : lerp(.7, 1.12, (u - .72) / .28), y = u < .72 ? lerp(1.3, .05, ease(u / .72 * .8 + .02) ** 1.35) : .05; return o.set(r * (1 + .1 * pli * k), max(.012, y + .03 * pli * (u > .7 ? 1 : 0) * (1 - (u - .7)) + (u > .72 ? -.035 * (u - .72) / .28 : 0)), 0); },
  (u, f, o) => { const pli = cos(f * TAU * 2), T = COLLET, x = u * (T.length - 1), i = min(T.length - 2, floor(x)), k = x - i, e = k * k * (3 - 2 * k), r = lerp(T[i][0], T[i + 1][0], lerp(k, e, .5)), y = lerp(T[i][1], T[i + 1][1], lerp(k, e, .5)), g = ease((r - .13) / .3); return o.set(r * (1 + .05 * pli * g), y + .075 * pli * g, 0); },
];
const COLLET = [[.1, .02], [.26, .02], [.54, -.03], [.47, -.15], [.36, -.17], [.54, -.25], [.68, -.42]];
function voile() {
  const nv = NF * COLS * RING, pos = FORMES.map(() => new Float32Array(nv * 3)), nor = FORMES.map(() => new Float32Array(nv * 3)), k = new Float32Array(nv * 3), idx = [], extra = [0, 1, 2, 3].map(() => new Float32Array(nv * 3));
  const P = new THREE.Vector3(), Pu = new THREE.Vector3(), Pa = new THREE.Vector3(), orange = new THREE.Color(0xff5a2c), ivoire = new THREE.Color(0xfff6ea), sable = new THREE.Color(0xe7c48e);
  const at = (F, u, f, o) => { F(u, f, o); const a = f / NF * TAU; return o.set(o.x * sin(a), o.y, o.x * cos(a)); };
  for (let s = 0, i = 0; s < NF; s++) for (let c = 0; c < COLS; c++) for (let j = 0; j < RING; j++, i++) {
    const u = j / NR, f = s + NC[c], a = f / NF * TAU, e = 1e-3;
    FORMES.forEach((F, m) => { at(F, u, f, P); at(F, u > .5 ? u - e : u + e, f, Pu).sub(P).multiplyScalar(u > .5 ? -1 : 1); at(F, u, f + (c > 3 ? -e : e), Pa).sub(P).multiplyScalar(c > 3 ? -1 : 1); Pu.cross(Pa).normalize(); P.toArray(pos[m], i * 3); Pu.toArray(nor[m], i * 3); });
    // frisson en deux temps (il court le long du tissu) et deux coudes qui poussent sous la voile
    const x = i * 3; for (const [q, v] of [[0, .6 * sin(a)], [1, .8], [2, .6 * cos(a)]]) { extra[0][x + q] = v * .055 * u * cos(3 * a + 8 * u); extra[1][x + q] = v * .055 * u * sin(3 * a + 8 * u); }
    [[.6, .72], [-.85, .84]].forEach(([b, h], m) => { const d = atan2(sin(a - b), cos(a - b)) * .5, y = pos[1][x + 1] - h, g = .27 * exp(-((d / .27) ** 2) - (y / .25) ** 2); extra[2 + m][x] = sin(b) * g; extra[2 + m][x + 1] = .25 * g; extra[2 + m][x + 2] = cos(b) * g; });
    COL.copy(s % 2 ? ivoire : orange); if (u > .955) COL.copy(sable); else if (c === 0 || c === COLS - 1) COL.multiplyScalar(.72); if (j === 0) COL.copy(sable); COL.toArray(k, x);
    if (c < COLS - 1 && j < NR) idx.push(i, i + 1, i + RING, i + 1, i + RING + 1, i + RING);
  }
  const g = new THREE.BufferGeometry(), at3 = a => new THREE.BufferAttribute(a, 3), moins = (a, b) => at3(a.map((v, i) => v - b[i])), zero = () => at3(new Float32Array(nv * 3));
  g.setAttribute("position", at3(pos[0])); g.setAttribute("normal", at3(nor[0])); g.setAttribute("color", at3(k)); g.setIndex(idx); g.morphTargetsRelative = true;
  g.morphAttributes.position = [moins(pos[1], pos[0]), moins(pos[2], pos[0]), ...extra.map(at3)]; g.morphAttributes.normal = [moins(nor[1], nor[0]), moins(nor[2], nor[0]), zero(), zero(), zero(), zero()]; return g;
}
/** Point de l'ourlet au bout du fuseau i, formes mélangées, dans le repère de la voile. */
const ourlet = (m, i, o) => {
  const g = m.geometry, x = i * COLS * RING + NR, M = g.morphAttributes.position; o.fromBufferAttribute(g.attributes.position, x);
  for (let j = 0; j < M.length; j++) { const w = m.morphTargetInfluences[j]; o.x += M[j].getX(x) * w; o.y += M[j].getY(x) * w; o.z += M[j].getZ(x) * w; } return o;
};
function volDecor(c) {
  const g = new THREE.Group(); c.root.add(g); const toile = add(g, voile(), std(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: .6, emissive: 0xff8a5a, emissiveIntensity: .1 })), W = toile.morphTargetInfluences;
  toile.receiveShadow = true; toile.frustumCulled = false; const fils = inst(g, new THREE.CylinderGeometry(1, 1, 1, 5), std(0xf2dcb0, { roughness: .8 }), NF), anneau = add(g, fonte([[new THREE.TorusGeometry(.034, .0085, 8, 24), 0xe2a94a], [new THREE.CylinderGeometry(.012, .012, .03, 10).translate(0, .034, 0), 0xfff0c8]]), std(0xffffff, { vertexColors: true, metalness: .7, roughness: .28 }));
  const bouffe = burst(g, "nuage", 14, .3), eclats = burst(g, "etoile", 9, .11), main = new THREE.Vector3(), cou = new THREE.Vector3(), taille = c.isLobbyModel ? .62 : 1;
  return { update() {}, rig(t) {
    if (!palm(c, "Right", main) || !bone(c, "Neck", cou)) return;
    const x = min(1, max(0, (t - 5.16) / .46)), tombe = x * x * (1.6 - .6 * x), col = seg(t, 7.04, 7.4), ouvre = t < VOL.flop - .06 ? .1 : lerp(.1, 1, pop((t - VOL.flop + .06) / .3)), sort = 1 - seg(t, 8.4, 8.74), a = volBal(t), file = seg(t, .46, .62), ondes = lerp(.35, 1.5, max(hump(t, .7, .78, .9, 1.7), hump(t, 5.1, 5.25, 5.7, 6.2))) * (1 - .55 * col), k = lerp(taille, 1, tombe);
    W[0] = tombe * (1 - col); W[1] = col; W[2] = ondes * cos(t * 7.5); W[3] = ondes * sin(t * 7.5);
    W[4] = (hump(t, 5.84, 5.92, 5.96, 6.08) + hump(t, 6.3, 6.36, 6.4, 6.5)) * (1 - col); W[5] = hump(t, 6.06, 6.14, 6.18, 6.32) * (1 - col);
    // ouverte : pendue à la main ; tombée : posée au sol ; collerette : autour du cou
    main.y += .05; toile.position.copy(main).multiplyScalar(1 - tombe); A.set(cou.x, cou.y - .005, cou.z + .005); toile.position.lerp(A, col);
    const tasse = 1 + .16 * exp(-max(0, t - 5.62) * 9) * sin((t - 5.62) * 24) * (t > 5.62 ? 1 : 0), gigote = hump(t, 5.8, 5.95, 6.4, 6.55), tour = seg(t, 7.05, 7.6);
    toile.rotation.set(.17 * col + .035 * sin(t * 13) * gigote, .5 * tombe + (TAU / NF) * 5 * tour + max(0, t - 8.35) * 5, lerp(a * 1.05, .05 * sin(t * 17) * gigote - .05 * col, tombe));
    const s = k * file * lerp(1, sort, col); toile.scale.set(max(.001, ouvre * s), max(.001, s * (1 + .55 * (1 - min(1, ouvre)) * (1 - tombe)) * tasse * (1 - .08 * hump(t, 6.5, 6.75, 7, 7.2))), max(.001, ouvre * s)); toile.visible = file > 0 && sort > 0; toile.updateMatrix();
    const gros = .0048 * file * max(1 - seg(t, 5.2, 5.5), col * sort); fils.visible = gros > 1e-4;
    if (fils.visible) { for (let i = 0; i < NF; i++) { ourlet(toile, i, B).applyMatrix4(toile.matrix); if (col > 0) { C.copy(B); C.y -= .2 * col * sort; C.x += .03 * sin(t * 5 + i); C.z += .03 * cos(t * 4.3 + i * 2); } else C.copy(main); span(fils, i, C, B, gros); } done(fils); }
    const an = file * (1 - seg(t, 5.24, 5.5)); anneau.visible = an > .01; anneau.position.copy(main); anneau.rotation.set(0, .3, a); anneau.scale.setScalar(max(.001, an));
    if (t < 2) bouffe(t - VOL.saut - .02, 0, .07, 0, .35, .7); else if (t < 7) bouffe(t - 5.6, 0, .06, 0, .4, 1.45); else bouffe(t - 8.42, cou.x, cou.y - .05, cou.z, .5, .6);
    eclats(t - 7.52, cou.x, cou.y + .15, cou.z + .1, .9, .7);
  }, dispose() { free(g); } };
}
function volMusique(K) { // valse de cour à l'orgue de poche, flûte à coulisse, puis la toile, le silence et la harpe
  const b = .29; K.bass(.05, 43, .2, "triangle", 420, .6); K.glide(.1, 55, 50, .24, .3); K.kick(.4, .7); K.souffle(.38, .36, 500, 2600, .9); K.glide(.4, 55, 79, .3, .45);
  K.snare(.72, .9); K.clap(.74, .7); K.kick(.74, 1); K.souffle(.74, .3, 1000, 260, 1.1);
  const ch = [[43, 59, 62, 67], [48, 60, 64, 67], [50, 60, 66, 69], [43, 59, 62, 67]], fl = [[0, 91, 90, 2], [2, 86, 86, 1], [3, 88, 84, 2], [5, 83, 83, 1], [6, 86, 81, 2], [8, 78, 78, 1], [9, 81, 74, 2], [11, 71, 69, 1]];
  for (let i = 0; i < 12; i++) { const t = 1.02 + i * b, c = ch[floor(i / 3)]; if (i % 3 === 0) K.bass(t, c[0] - 0, b * .9, "triangle", 460, .8); else K.keys(t, c.slice(1), b * .5, 1); K.hat(t, false, i % 3 ? .7 : .3); }
  for (const [q, m, n, l] of fl) { K.glide(1.02 + q * b, m, n, b * l * .95, .85); K.pluck(1.02 + q * b, m - 12, .12, .35, "triangle"); }
  K.pluck(4.5, 79, .2, .8, "sine"); K.keys(4.62, [54, 60, 62, 69], .5, 1.1); K.glide(5.12, 74, 47, .5, .7); K.souffle(5.16, .5, 2600, 300, 1.1); K.kick(5.62, 1.2); K.souffle(5.62, .45, 700, 180, 1);
  for (const [t, m] of [[5.88, 38], [6.12, 41], [6.35, 36]]) { K.bass(t, m, .1, "triangle", 300, .8); K.souffle(t, .13, 1500, 700, .5); }
  K.pluck(6.68, 79, .08, .9, "sine"); K.pluck(6.88, 83, .06, .7, "sine"); K.pluck(6.98, 86, .06, .7, "sine"); K.souffle(7.08, .32, 600, 3000, .7); K.glide(7.08, 62, 86, .34, .4);
  [43, 50, 55, 59, 62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => K.pluck(7.42 + i * .035, m, .7, .85, "triangle")); K.chord(7.52, [55, 62, 66, 69, 74], .75, .9, 2600); K.bass(7.52, 31, .7, "triangle", 420, .7); K.hat(7.52, true, .8); K.glide(8.36, 90, 66, .3, .22);
}

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : les deux bras levés qui se balancent, aucun accessoire, seize coups de grosse caisse.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
const provisoire = {
  pose: (t, V, w) => { const k = Math.sin(t * 6) * w; return { arms: { R: [V(-.22 - .4 * w, -.95 + 1.2 * w, .15), V(-.05 + .3 * k, -.85 + 1.8 * w, .5 - .25 * w)], L: [V(.22 + .4 * w, -.95 + 1.2 * w, .15), V(.05 + .3 * k, -.85 + 1.8 * w, .5 - .25 * w)] }, head: [.06 * w, .12 * k], sway: .05 * k }; },
  decor: () => ({ update() {}, dispose() {} }),
  musique: K => { for (let i = 0; i < 16; i++) K.kick(i * .4, 1); },
};
// ===== fin du gabarit ================================================================================================

/** Liste : { id: "s1_x", label: "Nom", icon: "🎂", dur: 8, music: true, shop: true } (shop: true = vendue ; sinon gagnée par quête).
 *  Lignes posées par le socle : identifiant, nom et vente sont DÉFINITIFS. Tu peux ajuster dur (7,5 à 10 s) et icon. */
export const EMOTES = [
  { id: "s1_atterrissage", label: "Atterrissage couture", icon: "🪂", dur: 8.8, music: true, shop: true },
  { id: "s1_aupied", label: "Au pied, l’orage !", icon: "🌩️", dur: 9, music: true },
  { id: "s1_allumage", label: "Allumage des étoiles", icon: "🌟", dur: 9, music: true, shop: true },
  { id: "s1_sculpteur", label: "Sculpteur de ballons", icon: "🐩", dur: 9, music: true, shop: true },
];

/** Poses : s1_x(t, V, w, bass, hit, c) { return { arms, hands, feet, … }; } Garde la forme « deux espaces, s1_x(t, V, w ». */
export const POSES = {
  s1_atterrissage(t, V, w, bass, hit, c) { return volPose(t, V, w, c); },
  s1_aupied: provisoire.pose,
  s1_allumage: provisoire.pose,
  s1_sculpteur: provisoire.pose,
};

/** Visages : s1_x: t => (t < 2 ? "joy" : "proud") */
export const FACES = {
  s1_atterrissage: t => (t < .74 ? "effort" : t < 5.18 ? "proud" : t < 6.6 ? "surprised" : t < 7.34 ? "unsure" : "smirk"),
  s1_aupied: "happy",
  s1_allumage: "happy",
  s1_sculpteur: "happy",
};

/** Accessoires : s1_x(c) { … return { update() {}, rig(t) { … }, dispose() { … } }; } Garde la forme « deux espaces, s1_x(c) { ». */
export const EFFETS = {
  s1_atterrissage(c) { return volDecor(c); },
  s1_aupied: provisoire.decor,
  s1_allumage: provisoire.decor,
  s1_sculpteur: provisoire.decor,
};

/** Musiques : s1_x(K) { K.kick(0, 1); … } Garde la forme « deux espaces, s1_x(K) { ». Entre 15 et 420 sons, tous avant la fin de l'emote. */
export const MUSIQUES = {
  s1_atterrissage(K) { volMusique(K); },
  s1_aupied: provisoire.musique,
  s1_allumage: provisoire.musique,
  s1_sculpteur: provisoire.musique,
};
