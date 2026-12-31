// Vague 3, lot « emotes-c » : quatre numéros en solo (parachute, nuage d'orage, étoiles, chien en ballon).
// Repère du personnage : +Z devant, +X à sa gauche, sol à 0. Tout est créé au lancement et rendu à la fin.
// Une animation = des pistes (clés datées, lissées) lues à l'instant t : rien ne s'accumule, rien ne se crée en route.
import * as THREE from "three";
import { ease, seg, hump, lerp, fract, pop, seed, std, add, lathe, free, inst, put, card, palm, burst, together } from "../sugarAtelierEmotes.js";
import { bone, span, done, headFit } from "../sugarSpectacle.js";
import { ajouteEffets } from "../sugarAtelierEffets.js";
import { relief } from "../solVisible.js";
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

// ---------- Formes gardées ----------
// Les refaire à chaque lancement figeait l'image 2 à 6 ms. Elles servent à tous les joueurs ; la carte graphique les rend en quittant la partie.
const GARDEES = new Map();
const garde = (nom, fait) => { let g = GARDEES.get(nom); if (!g) { g = fait(); g.userData.shared = true; GARDEES.set(nom, g); } return g; };
/** Fin d'une emote : tout est rendu, sauf les formes gardées. */
const rend = g => { g.removeFromParent(); g.traverse(m => { if (m.isInstancedMesh) m.dispose(); if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); m.material?.dispose(); }); };
/** En quittant la partie : la carte graphique ne garde rien. Une emote lancée plus tard renvoie ses formes toute seule. */
export const libere = () => { for (const g of GARDEES.values()) g.dispose(); };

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
/** Réunit des formes en une seule, chacune avec sa couleur (et son « éclat », facultatif) : un seul dessin. */
function fonte(L) {
  let nv = 0, ni = 0; for (const [g] of L) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), k = new Float32Array(nv * 3), x = new Uint32Array(ni); let v = 0, i = 0;
  for (const [g, c] of L) {
    const m = g.attributes.position.count; p.set(g.attributes.position.array, v * 3); n.set(g.attributes.normal.array, v * 3); COL.set(c);
    const e = g.attributes.eclat?.array; for (let j = 0; j < m; j++) { const f = e ? e[j] : 1; k[(v + j) * 3] = COL.r * f; k[(v + j) * 3 + 1] = COL.g * f; k[(v + j) * 3 + 2] = COL.b * f; }
    if (g.index) for (let j = 0; j < g.index.count; j++) x[i++] = g.index.getX(j) + v; else for (let j = 0; j < m; j++) x[i++] = j + v; v += m; g.dispose();
  }
  const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.BufferAttribute(p, 3)); o.setAttribute("normal", new THREE.BufferAttribute(n, 3)); o.setAttribute("color", new THREE.BufferAttribute(k, 3)); o.setIndex(new THREE.BufferAttribute(x, 1)); return o;
}

// ============================== 1. Atterrissage couture ==============================
const VOL = { saut: .4, flop: .74, bisou: 2.86, touche: 4.36, lache: 5.2, claque: 5.93 };
/** Hauteur (0 à 1) : détente, secousse quand la voile s'ouvre, longue descente. */
const volH = piste([0, 0], [.38, 0], [.7, .88], [.84, .8], [1.2, 1], [2.7, .6], [3.9, .13], [VOL.touche, 0], [9, 0]);
/** Au salon, en mètres : il reste bas sous une petite voile, les tibias repliés derrière lui, et n'étend les jambes que pour se poser. */
const volHs = piste([0, 0], [.38, 0], [.68, .1], [.86, .01], [1.2, -.02], [2.2, -.055], [3.1, -.055], [3.9, -.03], [VOL.touche, -.026], [4.7, 0], [9, 0]);
/** Balancement : il est mort bien avant que les pointes touchent le sol. */
const volBal = t => .25 * sin((t - 1) / 1.8 * TAU) * hump(t, .85, 1.5, 3.1, 3.98);
//                      t     fléchi  buste  tête   regard  cap   voûte
const volCorps = piste([0, 0, 0, 0, 0, 0], [.1, 0, 0, 0, 0, 0], [.32, .26, .34, .12, 0, 0], [.48, 0, -.1, .1, 0, 0], [.74, 0, -.04, .3, 0, 0], [1.2, 0, -.07, .1, .1, .12],
  [2.1, 0, -.07, .1, .38, .2], [2.62, 0, .03, -.04, .12, .1], [2.9, 0, -.15, .12, .24, .16], [3.5, 0, -.07, .02, -.3, -.14], [4.1, 0, -.02, -.16, 0, 0], [4.36, 0, -.02, -.12, 0, 0], [4.62, .09, .05, -.05, 0, 0], [4.98, .2, .2, -.28, .1, .1], [5.2, .1, .06, .1, .1, .05], [5.36, .03, -.1, .46, 0, 0],
  [5.6, .05, -.08, .42, 0, 0], [5.74, .2, .14, .12, 0, 0], [5.94, .74, .42, -.12, 0, 0], [6.55, .73, .4, -.12, 0, 0], [6.8, .53, .24, 0, 0, 0], [7.06, .52, .22, .05, 0, 0], [7.36, -.01, -.02, .1, -.1, -.1], [7.52, .05, -.12, .26, -.45, .42], [8.4, .04, -.1, .24, -.36, .4], [8.8, 0, 0, 0, 0, 0]);
// main droite : élan, suspentes, tête protégée, sortie par la cheminée, pose
const volD = piste([0, -.26, .95, .12], [.3, -.36, .95, -.24], [.62, -.17, 1.93, .1], [5.22, -.17, 1.93, .1], [5.52, -.2, 1.82, .24], [5.74, -.23, 1.72, .27], [6, -.235, 1.63, .27], [6.45, -.235, 1.63, .27], [6.78, -.03, 2.06, .06], [7.12, -.03, 2.06, .06], [7.3, -.1, 2.02, .1], [7.54, -.21, 1.99, .06], [9, -.19, 1.985, .07]);
const volDf = piste([0, 0, -.8, .5], [.3, -.2, -.8, -.4], [.62, .1, 1, .12], [5.3, .1, 1, .12], [5.8, .1, .8, .3], [6.45, .1, .8, .3], [6.74, 0, 1, .05], [7.2, 0, 1, .05], [7.54, .85, .2, .25], [9, .85, .12, .28]);
const volG = piste([0, .26, .95, .12], [.3, .36, .95, -.24], [.62, .4, 1.62, .14], [.95, .47, 1.56, .16], [2.3, .47, 1.56, .16], [2.56, .06, 1.5, .25], [2.74, .06, 1.5, .25], [2.92, .3, 1.46, .52], [3.12, .32, 1.46, .5], [3.42, .47, 1.56, .16], [4.3, .47, 1.56, .16], [4.96, .52, 1.06, .2], [5.2, .5, 1.12, .22], [5.5, .3, 1.5, .28], [5.74, .24, 1.66, .27], [6, .24, 1.6, .27], [6.9, .24, 1.5, .27], [7.3, .3, 1.02, .12], [7.54, .225, 1.02, .05], [9, .225, 1.02, .05]);
const volGf = piste([0, 0, -.8, .5], [.3, .2, -.8, -.4], [.62, .3, 1, .1], [2.3, .16, 1, .1], [2.56, -.45, .85, .1], [2.74, -.45, .85, .1], [2.92, .15, .3, .95], [3.12, .15, .25, .95], [3.42, .16, 1, .1], [4.3, .16, 1, .1], [4.96, .8, -.2, .5], [5.2, .7, .1, .5], [5.5, -.1, .9, .3], [5.8, -.1, .8, .3], [6.9, -.1, .8, .3], [7.3, .1, -.8, .3], [7.54, -.35, -.7, .45], [9, -.35, -.7, .45]);
// avant de chaque pied : x, z, et pointe tendue (radians). Les pas se font pied levé.
const volPr = piste([0, -.193, .147, 0], [.3, -.193, .147, 0], [.5, -.18, .1, 1], [.75, -.11, -.06, 1.05], [3.5, -.11, -.06, 1.05], [4.2, -.12, .14, 1], [4.36, -.12, .14, 1], [4.62, -.12, .14, 0], [5.6, -.12, .14, 0], [5.76, -.29, .14, 0], [7.08, -.29, .14, 0], [7.24, -.143, .127, 0], [9, -.143, .127, 0]);
const volPl = piste([0, .193, .147, 0], [.3, .193, .147, 0], [.5, .18, .1, 1], [.75, .11, 0, 1.05], [3.5, .11, 0, 1.05], [4.2, .12, .17, 1], [4.36, .12, .17, 1], [4.62, .12, .17, 0], [4.7, .12, .17, 0], [4.94, -.017, -.15, .75], [5.06, -.017, -.15, .75], [5.32, .29, .19, 0], [7.24, .29, .19, 0], [7.42, .303, .341, .25], [9, .303, .341, .25]);
const VOLP = pantin(), PIED = [0, 0, 0], TENDU = .085, HANCHE = 1.045, BIAIS = .38;
function volPose(t, V, w, c) {
  const o = VOLP, q = o.spine, salon = !!c?.isLobbyModel, haut = salon ? volHs(t) : volH(t) * .85, a = volBal(t), air = hump(t, .4, .56, 4.38, 4.52), appui = TENDU * hump(t, .34, .5, VOL.touche, 4.62), plie = salon ? hump(t, .56, 1, 3.4, 4.32) : 0, biais = salon ? BIAIS * hump(t, .7, 1.2, 3.3, 4.1) : 0;
  const coucou = hump(t, .8, 1.05, 2.25, 2.45) + hump(t, 3.3, 3.5, 4, 4.3), bisou = hump(t, 2.35, 2.55, 3.1, 3.35), rev = hump(t, 4.62, 4.92, 5.06, 5.3), chic = seg(t, 7.3, 7.54), bas = hump(t, 5.68, 5.93, 7.05, 7.36);
  bras(o, V); volCorps(t, S6); o.drop = (S6[0] - .035 * (1 - bas)) * w; o.bob = haut + appui; o.sway = (S6[4] + biais) * w; o.yaw = biais * w; q[0] = S6[1] * w; q[1] = 0; o.head[0] = S6[2] * w; o.head[1] = (S6[3] - .7 * biais) * w;
  o.roll = a + .1 * chic * w; o.pitch = -.05 * air; met(o.move, .8 * sin(a) + .08 * chic * w, .05 * hump(t, 3.9, 4.3, 4.4, 4.7) - .12 * bas * w);
  const { R, L } = o.hands, k = w * seg(t, .12, .4);
  volD(t, R.p); volDf(t, R.f); if (salon) { const e = hump(t, .45, .62, 5.2, 5.45); R.p[0] -= .09 * e; R.p[1] -= .31 * e; R.p[2] += .04 * e; } met(R.n, lerp(.6, .1, chic), lerp(.1, -1, chic), lerp(.6, .1, chic)); R.k = k; R.curl = t < .5 ? "loose" : t < 5.2 ? "fist" : t < 7.25 ? "flat" : "loose"; suitMain(o, R);
  const signe = .85 * sin((t - .8) * 5.4) * coucou, toc = .22 * sin(t * 21) * hump(t, 6.82, 6.9, 7.02, 7.1), don = seg(t, 2.76, 2.92);
  volG(t, L.p); volGf(t, L.f); L.p[0] += .018 * signe; if (biais) { const e = biais / BIAIS * bisou * (1 - don); L.p[0] -= .085 * e; L.p[1] -= .075 * e; L.p[2] += .025 * e; } met(L.n, lerp(-.4, -1, max(bas, chic)) * (1 - coucou) + sin(signe - .15), -.4 * rev, cos(signe) * coucou + .2 * bas); vers(L.n, lerp(-.2, -.1, don), lerp(0, 1, don), lerp(-1, -.2, don), bisou); L.k = k; L.curl = bisou > .5 ? "flat" : "loose"; suitMain(o, L); R.f[0] += toc; R.p[0] += toc * .12;
  // jambes serrées, pointes tendues, un peu en retard sur le balancement ; puis la pointe touche, le talon descend, et rien ne glisse
  const lag = volBal(t - .16) * 1.35, cl = cos(lag), sl = sin(lag), hx = .8 * sin(a), hy = HIP + haut + appui, rab = salon ? max(0, -haut) * (1 - seg(t, 4.36, 4.37)) : 0;
  for (let s = -1; s < 2; s += 2) {
    (s < 0 ? volPr : volPl)(t, PIED); const F = s < 0 ? o.feet.R : o.feet.L, leve = s < 0 ? .05 * hump(t, 5.6, 5.68, 5.68, 5.76) + .06 * hump(t, 7.08, 7.16, 7.16, 7.24) : .05 * hump(t, 4.7, 4.8, 4.82, 4.94) + .06 * hump(t, 5.06, 5.18, 5.2, 5.32) + .06 * hump(t, 7.24, 7.33, 7.33, 7.42);
    const x = PIED[0], y = (t < VOL.touche ? rab : 0) - HIP - (t < VOL.touche ? appui : 0), z = PIED[1];
    if (t < VOL.touche) pointe(F, s, x * cl - y * sl + hx, x * sl + y * cl + hy, z, PIED[2], .3); else pointe(F, s, x, leve, z, PIED[2], .3);
    // au salon : cuisses serrées presque droites (la jupe tombe), tibias repliés derrière, chevilles croisées qui battent doucement
    if (plie > 0) { const b = (s < 0 ? 1.12 : .92) + .1 * sin(t * 3.1 + s * 1.3), d = s < 0 ? .1 : .2, u = -.03 * s, v = -.434 * cos(d) - .446 * cos(b); const e = u * cl - v * sl, f = .434 * sin(d) - .446 * sin(b) + .06 * s, cb = cos(biais), sb = sin(biais); vers(F, e * cb + f * sb + hx, u * sl + v * cl + HANCHE + haut, f * cb - e * sb, plie); PIED[2] = lerp(PIED[2], 1.13 + b, plie); }
    o.toe[s < 0 ? "R" : "L"] = PIED[2];
  }
  o.feetW = 1; o.flat = .3; return o;
}
/** Cheville d'un pied dont l'avant est en (x, y, z), pointe tendue de a : la chaussure tourne autour de ce point, qui ne bouge pas. */
const pointe = (F, s, x, y, z, a, plat) => { const n = .1508 / hypot(plat, 1), b = y + .0085 + .02 * min(1, a * 8) + .015 * min(1, a); return met(F, x - n * s * plat, b + n * sin(a) + .1177 * cos(a), z - .03 - n * cos(a) + .1177 * sin(a)); };
const S6 = [0, 0, 0, 0, 0, 0];
/** Pied posé en (x, z), tourné de a0 autour du personnage, levé de up, décalé de (u, v). */
const pas = (F, x, z, a0, up, u = 0, v = 0) => met(F, x * cos(a0) + z * sin(a0) + u, .125 + up, -x * sin(a0) + z * cos(a0) + v);

// La voile : douze fuseaux, trois formes (ouverte, tombée, collerette), un frisson et deux bosses. Une seule forme déformée par la carte graphique.
const NF = 12, NC = [0, .035, .2, .4, .6, .8, .965, 1], NR = 20, RING = NR + 1, COLS = NC.length;
/** Les trois formes : u du trou central (0) à l'ourlet (1), f = fuseau + position dans le fuseau. */
const FORMES = [
  (u, f, o) => { const v = fract(f), b = sin(PI * v), g = .1 + 1.62 * u, r = sin(min(g, 1.5)) * (1 - .1 * max(0, g - 1.35)) * (1 + .055 * b * sin(min(PI, g * 1.7)) - .035 * (1 - b)); return o.set(r, .42 + .56 * cos(g * .93) + .1 * b * u ** 6, 0); },
  (u, f, o) => { const pli = cos(f * TAU) * .5 + .5 * cos(f * TAU * .5 + 1), k = ease((u - .15) / .5), r = u < .3 ? lerp(.12, .46, (u / .3) ** .8) : u < .72 ? lerp(.46, .7, ease((u - .3) / .42)) : lerp(.7, 1.12, (u - .72) / .28), y = u < .72 ? lerp(1.3, .05, ease(u / .72 * .8 + .02) ** 1.35) : .05; return o.set(r * (1 + .1 * pli * k), max(.012, y + .03 * pli * (u > .7 ? 1 : 0) * (1 - (u - .7)) + (u > .72 ? -.035 * (u - .72) / .28 : 0)), 0); },
  (u, f, o) => { const pli = cos(f * TAU * 2), T = COLLET, x = u * (T.length - 1), i = min(T.length - 2, floor(x)), k = x - i, e = k * k * (3 - 2 * k), r = lerp(T[i][0], T[i + 1][0], lerp(k, e, .5)), y = lerp(T[i][1], T[i + 1][1], lerp(k, e, .5)), g = ease((r - .13) / .3); return o.set(r * (1 + .05 * pli * g), y + .075 * pli * g, 0); },
];
const COLLET = [[.1, .02], [.26, .02], [.54, -.03], [.47, -.15], [.36, -.17], [.54, -.25], [.68, -.42]];
/** Taillée une seule fois puis gardée : la refaire à chaque emote figeait l'image 4 ms. */
const voile = () => garde("voile", tailleVoile);
function tailleVoile() {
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
/** La même voile pour un relief R (à cheval sur le bord d'une piste) : tombée, elle épouse la marche au lieu de flotter à côté. Seule sa forme au sol change. */
function drapVoile(v, R) {
  const g = new THREE.BufferGeometry(), M = v.morphAttributes, p = v.attributes.position, a = M.position[0].clone(), cs = cos(.5), sn = sin(.5); for (const k in v.attributes) g.setAttribute(k, v.attributes[k].clone()); g.setIndex(v.index.clone()); g.morphTargetsRelative = true;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + a.getX(i), z = p.getZ(i) + a.getZ(i); a.setY(i, a.getY(i) + R.dessus(x * cs + z * sn, z * cs - x * sn)); }
  g.morphAttributes.position = [a, ...M.position.slice(1)]; g.morphAttributes.normal = M.normal; return g;
}
/** Point de l'ourlet au bout du fuseau i, formes mélangées, dans le repère de la voile. */
const ourlet = (m, i, o) => {
  const g = m.geometry, x = i * COLS * RING + NR, M = g.morphAttributes.position; o.fromBufferAttribute(g.attributes.position, x);
  for (let j = 0; j < M.length; j++) { const w = m.morphTargetInfluences[j]; o.x += M[j].getX(x) * w; o.y += M[j].getY(x) * w; o.z += M[j].getZ(x) * w; } return o;
};
function volDecor(c) {
  const g = new THREE.Group(); c.root.add(g); const toile = add(g, voile(), std(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: .6, emissive: 0xff8a5a, emissiveIntensity: .1 })), W = toile.morphTargetInfluences;
  toile.receiveShadow = true; toile.frustumCulled = false; const fils = inst(g, garde("fil", () => new THREE.CylinderGeometry(1, 1, 1, 5)), std(0xf2dcb0, { roughness: .8 }), NF), anneau = add(g, garde("anneau", () => fonte([[new THREE.TorusGeometry(.034, .0085, 8, 24), 0xe2a94a], [new THREE.CylinderGeometry(.012, .012, .03, 10).translate(0, .034, 0), 0xfff0c8]])), std(0xffffff, { vertexColors: true, metalness: .7, roughness: .28 }));
  const bouffe = burst(g, "nuage", 14, .3), eclats = burst(g, "etoile", 9, .11), coeurs = burst(g, "coeur", 7, .13), main = new THREE.Vector3(), cou = new THREE.Vector3(), salon = !!c.isLobbyModel, taille = salon ? .5 : 1, libre = salon ? new THREE.Vector3(-.2, 1.84, .12) : new THREE.Vector3(-.17, 1.95, .1), souffle = new THREE.Vector3((salon ? .5 : .3) + .8 * sin(volBal(VOL.bisou)), 1.5 + (salon ? volHs(VOL.bisou) : .85 * volH(VOL.bisou)), salon ? .43 : .55);
  // le sac reste sous la toile tant qu'elle est là (un sac haut la percerait) et ressort dans la bouffée de la fin ; rendu aussi si l'emote est coupée
  // le sol est relevé une seule fois, juste avant que la toile tombe
  let R = null, sac = null, grand = 1; const rends = () => { if (sac) { sac.visible = true; sac.scale.setScalar(grand); sac = null; } };
  return { update() {}, rig(t) {
    if (t > VOL.claque - .02 && t < 8.72) { if (sac !== (c.bag || null)) { rends(); sac = c.bag || null; if (sac) grand = sac.scale.x; } if (sac) { sac.visible = t > 8.46; sac.scale.setScalar(grand * max(.01, pop((t - 8.46) / .26))); } } else rends();
    if (!palm(c, "Right", main) || !bone(c, "Neck", cou)) return;
    // la toile perd l'air (le milieu s'affaisse, l'ourlet flotte), plane, puis s'abat
    const x = min(1, max(0, (t - 5.16) / (VOL.claque - 5.16))), tombe = x * x * (.55 + .45 * x), mou = hump(t, 5.18, 5.42, 5.5, 5.85), col = seg(t, 7.04, 7.4), ouvre = t < VOL.flop - .06 ? .1 : lerp(.1, 1, pop((t - VOL.flop + .06) / .3)), sort = 1 - seg(t, 8.4, 8.74), a = volBal(t), file = seg(t, .46, .62), ondes = lerp(.35, 1.5, max(hump(t, .7, .78, .9, 1.7), 1.25 * hump(t, 5.14, 5.34, 5.85, 6.3))) * (1 - .55 * col), k = lerp(taille, 1, seg(t, 5.18, 5.62));
    if (!R && t > 5.12) { R = relief(c, -1.25, 1.25, -1.25, 1.25, 18, 18); if (R.bosse) toile.geometry = drapVoile(toile.geometry, R); }
    W[0] = tombe * (1 - col); W[1] = col; W[2] = ondes * cos(t * 7.5); W[3] = ondes * sin(t * 7.5);
    W[4] = (hump(t, 6.04, 6.11, 6.14, 6.25) + hump(t, 6.42, 6.48, 6.5, 6.58)) * (1 - col); W[5] = hump(t, 6.22, 6.3, 6.33, 6.44) * (1 - col);
    // ouverte : pendue à la main ; tombée : posée au sol ; collerette : autour du cou
    main.lerp(libre, seg(t, 5.16, 5.36)); main.y += .05; toile.position.copy(main).multiplyScalar(1 - tombe); A.set(cou.x, cou.y - .005, cou.z + .005); toile.position.lerp(A, col);
    const tasse = 1 + .16 * exp(-max(0, t - VOL.claque) * 9) * sin((t - VOL.claque) * 24) * (t > VOL.claque ? 1 : 0), gigote = hump(t, 5.98, 6.08, 6.42, 6.58), tour = seg(t, 7.05, 7.6);
    // le frisson et les secousses ne font jamais passer l'ourlet sous le sol
    toile.position.y += ((R && !R.bosse ? R.h : 0) + .044 * ondes + .036 * gigote) * tombe * (1 - col);
    toile.rotation.set(.17 * col + .02 * sin(t * 13) * gigote, .5 * tombe + (TAU / NF) * 5 * tour + max(0, t - 8.35) * 5, lerp(a * 1.05, .03 * sin(t * 17) * gigote - .05 * col, tombe));
    const s = k * file * lerp(1, sort, col); toile.scale.set(max(.001, ouvre * s), max(.001, s * (1 + .55 * (1 - min(1, ouvre)) * (1 - tombe)) * tasse * (1 - .3 * mou) * (salon ? lerp(.85, 1, seg(t, 5.18, 5.62)) : 1) * (1 - .08 * hump(t, 6.5, 6.75, 7, 7.2))), max(.001, ouvre * s)); toile.visible = file > 0 && sort > 0; toile.updateMatrix();
    const gros = .0048 * file * max(1 - seg(t, 5.2, 5.5), col * sort); fils.visible = gros > 1e-4;
    if (fils.visible) { for (let i = 0; i < NF; i++) { ourlet(toile, i, B).applyMatrix4(toile.matrix); if (col > 0) { C.copy(B); C.y -= .2 * col * sort; C.x += .03 * sin(t * 5 + i); C.z += .03 * cos(t * 4.3 + i * 2); } else C.copy(main); span(fils, i, C, B, gros); } done(fils); }
    const an = file * (1 - seg(t, 5.24, 5.5)); anneau.visible = an > .01; anneau.position.copy(main); anneau.rotation.set(0, .3, a); anneau.scale.setScalar(max(.001, an));
    if (t < 2) bouffe(t - VOL.saut - .02, 0, .07, 0, .35, .7); else if (t < 7.2) bouffe(t - VOL.claque + .02, 0, .06, 0, .4, 1.45); else bouffe(t - 8.42, cou.x, cou.y - .05, cou.z, .5, .6);
    eclats(t - 7.52, cou.x, cou.y + .15, cou.z + .1, .9, .7); coeurs(t - VOL.bisou, souffle.x, souffle.y, souffle.z, .8, .34);
  }, dispose() { rends(); rend(g); } };
}
function volMusique(K) { // valse de cour à l'orgue de poche, flûte à coulisse, puis la toile, le silence et la harpe
  const b = .29; K.bass(.05, 43, .2, "triangle", 420, .6); K.glide(.1, 55, 50, .24, .3); K.kick(.4, .7); K.souffle(.38, .36, 500, 2600, .9); K.glide(.4, 55, 79, .3, .45);
  K.snare(.72, .9); K.clap(.74, .7); K.kick(.74, 1); K.souffle(.74, .3, 1000, 260, 1.1);
  const ch = [[43, 59, 62, 67], [48, 60, 64, 67], [50, 60, 66, 69], [43, 59, 62, 67]], fl = [[0, 91, 90, 2], [2, 86, 86, 1], [3, 88, 84, 2], [5, 83, 83, 1], [6, 86, 81, 2], [8, 78, 78, 1], [9, 81, 74, 2], [11, 71, 69, 1]];
  for (let i = 0; i < 12; i++) { const t = 1.02 + i * b, c = ch[floor(i / 3)]; if (i % 3 === 0) K.bass(t, c[0] - 0, b * .9, "triangle", 460, .8); else K.keys(t, c.slice(1), b * .5, 1); K.hat(t, false, i % 3 ? .7 : .3); }
  for (const [q, m, n, l] of fl) { K.glide(1.02 + q * b, m, n, b * l * .95, .85); K.pluck(1.02 + q * b, m - 12, .12, .35, "triangle"); }
  K.pluck(VOL.touche, 79, .2, .8, "sine"); K.keys(4.62, [54, 60, 62, 69], .5, 1.1); K.glide(5.16, 74, 47, .74, .7); K.souffle(5.18, .74, 2600, 300, 1.1); K.kick(VOL.claque, 1.2); K.souffle(VOL.claque, .4, 700, 180, 1);
  K.pluck(2.6, 74, .06, .7, "sine"); K.glide(2.8, 76, 91, .11, .8); K.pluck(2.92, 91, .3, .9, "sine"); K.pluck(3, 95, .3, .6, "sine");
  for (const [t, m] of [[6.08, 38], [6.26, 41], [6.45, 36]]) { K.bass(t, m, .1, "triangle", 300, .8); K.souffle(t, .13, 1500, 700, .5); }
  K.pluck(6.68, 79, .08, .9, "sine"); K.pluck(6.88, 83, .06, .7, "sine"); K.pluck(6.98, 86, .06, .7, "sine"); K.souffle(7.08, .32, 600, 3000, .7); K.glide(7.08, 62, 86, .34, .4);
  [43, 50, 55, 59, 62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => K.pluck(7.42 + i * .035, m, .7, .85, "triangle")); K.chord(7.52, [55, 62, 66, 69, 74], .75, .9, 2600); K.bass(7.52, 31, .7, "triangle", 420, .7); K.hat(7.52, true, .8); K.glide(8.36, 90, 66, .3, .22);
}

// ============================== 2. Au pied, l’orage ! ==============================
const ZAP = 4.95, CHOC = 6.24;
// nuage : lieu, orientation, penché
const nimP = piste([0, .7, 2.5, .3], [.55, .74, 1.12, .3], [.78, .74, 1.22, .3], [1, .74, 1.18, .3], [1.34, .74, 1.18, .3], [1.6, .78, 1.27, .28], [2, .78, 1.2, .28], [2.9, .78, 1.2, .28], [3.08, .74, 1.36, .3], [3.24, .72, 1.18, .32], [3.4, .66, .82, .36], [3.6, .62, .19, .4], [4.12, .62, .19, .4], [4.4, .66, .55, .02], [4.62, .34, .92, -.52], [4.84, .37, .95, -.62], [4.95, .33, .93, -.5], [5.3, .85, 1.2, -.3], [5.6, .98, 1.28, -.05], [6.1, .95, 1.35, -.02], [6.5, .3, 1.12, -.2], [7.3, .3, 1.08, -.2], [7.78, .2, .47, -.2], [9.6, .2, .47, -.2]);
const nimR = piste([0, -.7, 0], [1.34, -.7, 0], [1.42, -.85, .05], [1.72, 2.1, -.2], [2.2, 2.1, -.12], [2.34, 1.8, -.1], [2.5, 2.2, -.2], [2.92, 2.2, -.12], [3.14, -.75, -.1], [3.6, -.65, -.3], [4.12, -.5, -.22], [4.3, -.6, 0], [4.62, -.8, .1], [4.95, -.75, .22], [5.4, -.9, 0], [6.1, -.6, .2], [6.5, .1, .4], [7.3, .1, .4], [7.78, .35, .08], [9.6, .35, .08]);
// orientation du corps, puis de chaque pied (ils se posent l'un après l'autre)
const nimYaw = piste([0, 0], [.12, 0], [.5, .95], [3.86, .95], [4.24, -.12], [4.95, -.12], [5.2, -.95], [8.86, -.95], [9.14, 0], [9.6, 0]);
const nimYr = piste([0, 0], [.3, 0], [.52, .95], [3.98, .95], [4.2, -.12], [4.95, -.12], [5.2, -.95], [8.86, -.95], [9.12, 0], [9.6, 0]), nimYl = piste([0, 0], [.1, 0], [.34, .95], [3.8, .95], [4.02, -.12], [4.95, -.12], [5.2, -.95], [8.86, -.95], [9.12, 0], [9.6, 0]);
//                    t    fléchi  buste   tête  regard
const nimC = piste([0, 0, 0, 0, 0], [.35, .02, -.04, .3, .1], [.7, .03, 0, .05, .25], [.98, 0, -.12, .12, .2], [1.18, .07, .2, -.1, .2], [1.9, .06, .16, -.04, .2], [2.06, 0, -.14, .06, .25], [2.2, -.02, -.1, .05, .2], [2.32, .1, .16, -.02, .2], [2.45, .03, .1, 0, .2], [2.62, .11, .2, -.02, .2], [2.8, .03, .02, .04, .1], [3.06, 0, -.06, .06, .25],
  [3.3, .04, .1, 0, .25], [3.6, .24, .5, -.02, .1], [3.76, .22, .46, 0, .1], [4, .02, 0, 0, .1], [4.28, -.01, -.16, .16, 0], [4.86, 0, -.14, .14, 0], [4.95, 0, -.14, .14, 0], [5.02, -.04, -.42, .42, 0], [5.7, -.02, -.24, .2, 0], [6.24, 0, -.06, 0, 0], [8.46, 0, -.02, .06, 0], [8.62, 0, .3, -.2, 0], [8.78, .06, .16, .1, 0], [8.875, .19, .3, .1, 0], [8.96, -.02, -.04, .1, 0], [9.12, .02, .1, 0, 0], [9.21, .15, .28, -.16, 0], [9.42, 0, 0, 0, 0], [9.6, 0, 0, 0, 0]);
// main droite (dans le corps) : ordre, biscuit, triomphe ; main gauche : hanche, triomphe
const nimD = piste([0, -.26, .95, .12], [.7, -.28, .98, .14], [.98, -.2, 1.74, .3], [1.18, .04, .98, .5], [1.42, .04, .98, .5], [1.52, .03, 1.08, .48], [1.62, .05, .96, .5], [1.96, .04, 1, .48], [2.14, -.14, 1.55, .36], [2.32, .06, .96, .5], [2.46, 0, 1.14, .46], [2.62, .07, .93, .5], [2.74, -.1, 1, .3], [2.88, -.27, 1, -.12], [3.06, .02, 1.42, .48], [3.24, .06, 1.4, .5], [3.6, .16, .96, .62], [3.74, .16, 1, .62], [4, -.3, 1.05, .3], [4.28, -.56, 1.66, .14], [4.95, -.57, 1.63, .14]);
const nimDf = piste([0, 0, -.8, .5], [.7, 0, -.7, .5], [.98, -.1, 1, .1], [1.18, .1, -.85, .6], [1.96, .1, -.85, .6], [2.14, 0, .9, .4], [2.32, .1, -.85, .6], [2.62, .1, -.9, .55], [2.88, .3, -.7, -.4], [3.06, .1, .7, .6], [3.24, .1, .6, .7], [3.6, .1, -.4, .9], [3.74, .1, -.3, .9], [4, -.4, .1, .8], [4.28, -.6, .8, .15], [4.95, -.62, .78, .15]);
const nimG = piste([0, .26, .95, .12], [.5, .23, 1.02, .06], [3.76, .23, 1.02, .06], [4, .32, 1.05, .3], [4.28, .56, 1.66, .14], [4.95, .57, 1.63, .14]);
const nimGf = piste([0, 0, -.8, .5], [.5, -.35, -.7, .45], [3.76, -.35, -.7, .45], [4, .4, .1, .8], [4.28, .6, .8, .15], [4.95, .62, .78, .15]);
/** Chute à la renverse, d'une pièce, autour des talons (0 debout, 1 couché) ; il se relève par le même chemin, puis rentre d'un bond. */
const nimChute = t => { const q = min(1, max(0, (t - 5.62) / (CHOC - 5.62))); return (q ** 3 * (1.25 - .25 * q) - .05 * hump(t, CHOC, 6.31, 6.31, 6.42)) * (1 - seg(t, 8.5, 8.83)); };
const BOND = 8.88, POSE = 9.13, nimSaut = t => ease((t - ZAP) / .27) * (1 - seg(t, BOND, POSE)), nimHaut = t => .17 * sin(PI * min(1, max(0, (t - BOND) / (POSE - BOND))));
const NIMP = pantin(), RAIDE = { R: [null, null], L: [null, null] }, POUCE = [0, 0, 0];
function nimPose(t, V, w) {
  const o = NIMP, { R, L } = o.hands, q = nimChute(t), osc = .055 * sin((t - 5.2) * 9) * hump(t, 5.2, 5.35, 5.5, 5.75), th = q * PI / 2 - osc, raide = hump(t, ZAP, ZAP + .06, 8.47, 8.55), pose = -.055 * hump(t, 7, 7.2, BOND, POSE), rb = hump(t, ZAP, ZAP + .06, 8.5, 8.68), bond = nimHaut(t), saut = nimSaut(t), y = nimYaw(t), buzz = hump(t, ZAP, ZAP + .03, 5.25, 5.6) * sin(t * 95);
  nimC(t, S6); bras(o, V); o.drop = (S6[0] - .04 * (1 - raide)) * w; o.spine[0] = S6[1] * w; o.spine[1] = 0; o.head[0] = S6[2] * w; o.head[1] = S6[3] * w; o.sway = y * w; o.yaw = y * w;
  // d'une pièce : le bassin tourne (et tremble) autour des talons, posés en (tx, tz)
  const tx = -.5 * saut, tz = .3 * saut, ax = -sin(y) * sin(th), az = -cos(y) * sin(th);
  o.pitch = -th; o.roll = .018 * buzz; o.bob = (cos(th) - 1) * HIP + .15 * max(0, sin(th)) + .055 * raide * cos(th) + .16 * sin(PI * min(1, max(0, (t - ZAP) / .27))) + bond; const tr = HIP * o.roll; o.move[0] = tx + ax * HIP - tr * cos(y); o.move[1] = tz + az * HIP + tr * sin(y);
  // main droite : doigt autoritaire, biscuit, triomphe
  const libre = 1 - seg(t, ZAP, ZAP + .07); nimD(t, R.p); nimDf(t, R.f); const fier = seg(t, 4, 4.28); met(R.n, lerp(.9, -.2, fier), lerp(.1, .3, fier), lerp(.1, 1, fier)); R.k = w * libre * seg(t, .1, .4); R.curl = t < .9 ? "loose" : t < 2.72 ? "point" : t < 3.62 ? "hold" : "flat"; suitMain(o, R);
  const pouce = hump(t, 7.8, 8.12, 8.42, 8.55); nimG(t, L.p); nimGf(t, L.f); met(L.n, lerp(-1, .2, fier), .2 * fier, fier); L.k = w * libre * seg(t, .1, .4); L.curl = t < 3.9 ? "loose" : "flat"; suitMain(o, L);
  if (pouce > 0) { met(POUCE, .36, 1.16 + .012 * sin(t * 31), .5 + .014 * sin(t * 37)); suit(o, POUCE); met(L.p, POUCE[0], POUCE[1], POUCE[2]); met(L.f, 1, .05, .12); met(L.n, -.12, 0, 1); L.k = pouce; L.curl = "fist"; }
  // raide comme une planche
  const e = .06 * buzz, a = o.arms; if (rb > 0) { a.R[0].lerp(V(-.72 + e, -.8, -.1), rb); a.R[1].lerp(V(-.6 - e, -.85, .05), rb); a.L[0].lerp(V(.72 + e, -.8, -.1), rb); a.L[1].lerp(V(.6 - e, -.85, .05), rb); }
  // élan des bras pour se relever, puis pour le bond du retour
  const elan = hump(t, 8.52, 8.66, 8.76, 8.86) + .8 * hump(t, 8.88, 8.96, 9.04, 9.2); if (elan > 0) { a.R[0].lerp(V(-.4, -.25, .9), elan); a.R[1].lerp(V(-.15, .2, .95), elan); a.L[0].lerp(V(.4, -.25, .9), elan); a.L[1].lerp(V(.15, .2, .95), elan); }
  o.fingers.R = "flat"; o.fingers.L = pouce > .3 ? "fist" : "flat"; o.fingersK = rb * (pouce > 0 && pouce < .3 ? .5 : 1);
  RAIDE.R[0] = V(-.1, -1, .02 + .1 * q); RAIDE.R[1] = V(-.07, -1, .1 * q); RAIDE.L[0] = V(.1, -1, .02 - .1 * q); RAIDE.L[1] = V(.07, -1, -.1 * q); o.legs = raide > 0 ? RAIDE : undefined;
  // pieds : un pas à la fois ; deux coups de talon pour insister
  const tap = hump(t, 2.18, 2.28, 2.28, 2.33) + hump(t, 2.48, 2.57, 2.57, 2.62), yr = nimYr(t), yl = nimYl(t);
  const mr = hump(t, .3, .41, .41, .52) + hump(t, 3.98, 4.09, 4.09, 4.2), ml = hump(t, .1, .22, .22, .34) + hump(t, 3.8, 3.91, 3.91, 4.02), up = max(max(0, o.bob) * (t < 8 ? raide : 0), bond);
  pas(o.feet.R, -.15, .1 * hump(t, .8, 1.1, 3.6, 4) + pose, yr, .06 * mr + .13 * tap + up, tx, tz); pas(o.feet.L, .15, -.06 * hump(t, .8, 1.1, 3.6, 4) + pose, yl, .06 * ml + up, tx, tz); o.toe.R = -.35 * tap + 3.2 * bond - .8 * th; o.toe.L = 3.2 * bond - .8 * th; o.feetW = (1 - raide) * w; o.flat = .35; return o;
}

/** Silhouette d'éclair, haute de 1, centrée. */
function eclair(ep) {
  const s = new THREE.Shape(); [[.1, .5], [-.27, -.04], [-.04, -.04], [-.16, -.5], [.27, .1], [.04, .1], [.2, .5]].forEach(([x, y], i) => s[i ? "lineTo" : "moveTo"](x, y)); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: ep, bevelEnabled: true, bevelThickness: .035, bevelSize: .035, bevelSegments: 3 }); g.translate(0, 0, -ep / 2); return g;
}
ajouteEffets({ dessins: {
  ec_choc(g) { const f = (r0, r1, n, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * PI + .2, r = (i % 2 ? r0 : r1) * (.86 + .14 * cos(i * 2.7)); g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); g.fill(); }; g.lineJoin = "round"; f(30, 62, 11, "#ffb52e"); f(25, 52, 11, "#ffe46b"); f(17, 38, 11, "#ffffff"); },
  ec_dodo(g) { g.lineJoin = g.lineCap = "round"; const z = () => { g.beginPath(); g.moveTo(-30, -34); g.lineTo(30, -34); g.lineTo(-30, 34); g.lineTo(30, 34); g.stroke(); }; g.lineWidth = 34; g.strokeStyle = "#4a3a78"; z(); g.lineWidth = 17; g.strokeStyle = "#ffffff"; z(); },
} });
/** Petit nuage d'orage : corps en boules, regard, sourcils, museau, oreilles tombantes et queue en éclair. */
function grognon(p) {
  const g = new THREE.Group(); p.add(g); const N = [[0, 0, 0, .19, 0], [-.165, -.03, -.02, .135, 1], [.165, -.03, -.02, .135, 1], [-.08, .11, -.04, .125, 2], [.09, .12, -.04, .13, 2], [0, -.075, .02, .15, 1], [0, .02, -.13, .15, 0], [-.09, -.08, -.08, .12, 1], [.09, -.08, -.08, .12, 1]], teintes = [0x7b6aa9, 0x5f5089, 0xa899d2, 0x4a3b74];
  const corps = inst(g, new THREE.SphereGeometry(1, 18, 13), std(0xffffff, { roughness: .95, emissive: 0x6a5a92, emissiveIntensity: .16 }), 11); corps.castShadow = true; N.forEach((b, i) => { put(corps, i, b[0], b[1], b[2], b[3], 0, 0, 0, b[3] * .9); corps.setColorAt(i, COL.set(teintes[b[4]])); }); corps.setColorAt(9, COL.set(teintes[3])); corps.setColorAt(10, COL.set(teintes[3]));
  const blanc = inst(g, new THREE.SphereGeometry(1, 14, 10), std(0xffffff, { roughness: .25, emissive: 0xffffff, emissiveIntensity: .25 }), 2), encre = inst(g, new THREE.SphereGeometry(1, 12, 8), std(0x1d1433, { roughness: .3 }), 5), queue = add(g, eclair(.14), std(0xffd23c, { emissive: 0xffa51e, emissiveIntensity: .55, roughness: .35 }));
  return { g, queue, /** colère 0 à 1, bouche 0 à 1, œil ouvert 0 à 1, regard x y, oreilles dressées 0 à 1, frétillement */
    vit(t, col, open, oeil, lx, ly, or, fr) {
      for (let s = -1; s < 2; s += 2) {
        const e = max(.12, oeil), y = .035; const clos = 1 - min(1, oeil * 5); put(blanc, s < 0 ? 0 : 1, s * .072, y, .165, .044 * (1 - clos), 0, s * .3, 0, .05 * e, .026);
        put(encre, s < 0 ? 0 : 1, s * .07 + .014 * lx, y + .012 * ly * e - .012 * clos, .188 - .008 * clos, lerp(.02, .038, clos), 0, 0, 0, lerp(.026 * e, .0065, clos), .012);
        put(encre, s < 0 ? 2 : 3, s * .074, y + .062 - .022 * col, .176, .042, 0, s * .25, s * (.5 * col - .12), .0105, .014);
        put(corps, s < 0 ? 9 : 10, s * (.16 + .02 * or), .11 + .07 * or, .0, .052, 0, 0, s * lerp(-.5, -.25, or), lerp(.1, .095, or), .042);
      }
      put(encre, 4, 0, -.045, .185, lerp(.03, .036, open), 0, 0, 0, lerp(.007, .034, open), .014); done(blanc); done(encre); done(corps);
      queue.position.set(.05 * fr * sin(t * 26), .04, -.29); queue.rotation.set(-.75, 0, .5 * fr * sin(t * 26)); queue.scale.set(.2, .24, .2);
    } };
}
function nimDecor(c) {
  const g = new THREE.Group(); c.root.add(g); const N = grognon(g), or = std(0xffffff, { roughness: .55 }), bis = add(g, fonte([[eclair(.16), 0xe9a53f], ...[[-.02, .3], [.02, .08], [-.05, -.1], [.0, -.28]].map(([x, y]) => [new THREE.SphereGeometry(.035, 8, 6).translate(x, y, .12), 0x8a4a20])]), or);
  or.vertexColors = true; const foudre = add(g, eclair(.05), new THREE.MeshBasicMaterial({ color: 0xfff6b0 })), flash = inst(g, new THREE.PlaneGeometry(1, 1), card("ec_choc"), 1), dodo = inst(g, new THREE.PlaneGeometry(1, 1), card("ec_dodo"), 3), fumee = inst(g, new THREE.PlaneGeometry(1, 1), card("nuage"), 16), pluie = inst(g, new THREE.SphereGeometry(1, 7, 6), std(0x57d8d2, { roughness: .15, emissive: 0x2fb8bc, emissiveIntensity: .35 }), 34), bouffe = burst(g, "nuage", 12, .26), miettes = burst(g, "macaron", 7, .04);
  fumee.material.color.set(0x9a90ad); fumee.material.opacity = .8; foudre.castShadow = false; const P = [0, 0, 0], T = [0, 0], m = new THREE.Vector3(), fes = new THREE.Vector3(), gueule = new THREE.Vector3(); let R = null;
  return { update() {}, rig(t) {
    if (!palm(c, "Right", m) || !bone(c, "Hips", fes)) return; nimP(t, P); nimR(t, T); if (c.isLobbyModel) P[0] = min(P[0], .74);
    const n = N.g, fin = 1 - ease((t - 8.4) / .2), dort = seg(t, 7.6, 7.9), pose = hump(t, 3.55, 3.62, 4.1, 4.25), flot = .03 * sin(t * 3.4) * (1 - pose) * (1 - dort), rage = hump(t, 4.45, 4.6, ZAP, 5.3), mache = hump(t, 3.72, 3.78, 4.05, 4.15), dehors = hump(t, 1.4, 1.7, 2.9, 3.05), gourmand = hump(t, 2.95, 3.05, 4.1, 4.3);
    const sit = 1 - .16 * exp(-max(0, t - 3.6) * 8) * (t > 3.6 ? cos((t - 3.6) * 22) : 0) * (t < 4.3 ? 1 : 0) - .1 * dort * (1 + .35 * sin(t * 4.2)), s = pop(t / .4) * fin * (1 + .05 * rage * sin(t * 50));
    n.visible = s > .002; n.position.set(P[0] + .012 * rage * sin(t * 71), P[1] + flot, P[2]); if (dort > 0) { n.position.x = lerp(n.position.x, .24, dort); n.position.z = lerp(n.position.z, -.23, dort); n.position.y = lerp(n.position.y, min(fes.y, .2) + .29, dort); }
    n.rotation.set(T[1], T[0], .06 * sin(t * 2.3) * (1 - dort) + .12 * dort); n.scale.set(max(.001, s * (2 - sit)), max(.001, s * sit), max(.001, s * (2 - sit)));
    N.vit(t, max(1 - gourmand - dort, rage) - .9 * hump(t, 5.15, 5.4, 6.3, 6.6), max(.55 * hump(t, 3, 3.1, 3.5, 3.55), hump(t, 3.55, 3.62, 3.68, 3.74), mache * (.5 + .5 * sin(t * 38)), .8 * hump(t, 4.86, 4.95, 5.05, 5.2), .3 * dort), (1 + .25 * gourmand - .3 * rage) * (1 - dort) * (fract(t * .37) > .965 ? .1 : 1), 1.2 * hump(t, 2.24, 2.34, 2.5, 2.6) - .4 * dehors, .8 * hump(t, 3, 3.1, 3.5, 3.6) - .7 * hump(t, 5.2, 5.6, 7.2, 7.6), max(gourmand, rage * .6), max(gourmand, .45 * hump(t, 5.3, 5.6, 6.2, 6.5)));
    // biscuit : sorti du dos, tendu, croqué
    const va = seg(t, 3.58, 3.7); bis.visible = t > 2.9 && t < 3.72; if (bis.visible) { gueule.set(0, -.04, .2).applyEuler(n.rotation).add(n.position); bis.position.copy(m); bis.position.y += .05; bis.position.lerp(gueule, va); bis.rotation.set(.1, .5 + t, .25); bis.scale.setScalar(.2 * pop((t - 2.9) / .14) * (1 - .6 * va)); } miettes(t - 3.72, P[0] - .12, P[1] + .02, P[2] + .16, .35, .2);
    // éclair dans le derrière
    A.set(fes.x, fes.y - .02, fes.z).lerp(n.position, .22); const z = t - ZAP, eclat = z > 0 && z < .24 && (z < .1 || z > .14); foudre.visible = eclat; if (eclat) { D.subVectors(n.position, A); const l = D.length(); foudre.position.copy(A).lerp(n.position, .5); foudre.quaternion.setFromUnitVectors(UP, D.normalize()); foudre.rotateY(t * 40); foudre.scale.set(.6, l * 1.05, .4); }
    flash.visible = z > 0 && z < .22; if (flash.visible) { put(flash, 0, A.x, A.y, A.z, .52 * pop(z / .07) * (1 - ease((z - .12) / .1)), 0, 0, z * 5); done(flash); }
    fumee.visible = t > ZAP + .05 && t < 8.4; if (fumee.visible) { for (let i = 0; i < 16; i++) { const u = fract(t * .85 + i / 16), ne = t - u / .85, on = ne > ZAP + .04 && ne < 7 ? 1 - .55 * seg(ne, 5.6, 7) : 0, a = i * 2.4, e = i % 3; bone(c, e ? "Hips" : "Head", B); put(fumee, i, B.x + cos(a) * (.09 + .12 * u), B.y + .05 + .75 * u, B.z + sin(a) * (.09 + .12 * u), on * (.1 + .2 * u) * min(1, u * 8) * (1 - ease((u - .5) / .5)), 0, 0, a + u); } done(fumee); }
    // averse sur la victime
    pluie.visible = t > 6.45 && t < 7.95; if (pluie.visible) { R ||= relief(c, -.2, .7, -.7, .2, 9, 9); for (let i = 0; i < 34; i++) { const u = fract(t * 2.1 + seed(i)), ne = t - u / 2.1, on = ne > 6.5 && ne < 7.45 ? 1 : 0, a = i * 2.4, r = .2 * sqrt(seed(i + 30)), hx = n.position.x + cos(a) * r, hz = n.position.z + sin(a) * r * .8, bas = hypot(hx - fes.x, hz - fes.z) < .17 ? fes.y + .13 : .02 + R.pres(hx, hz), q = min(1, u / .7), e = max(0, (u - .7) / .3), y = lerp(n.position.y - .14, bas, q * q) + .5 * e * (.5 - e * .5); put(pluie, i, hx + cos(a) * .16 * e, y, hz + sin(a) * .16 * e, on * .0115 * (1 - .6 * e), 0, 0, 0, on * (e > 0 ? .009 : .03) * (1 - .6 * e)); } done(pluie); }
    dodo.visible = t > 7.8 && t < 8.45; if (dodo.visible) { for (let i = 0; i < 3; i++) { const u = (t - 7.82 - i * .17) / .62; put(dodo, i, n.position.x + .16 + .12 * u + .03 * sin(u * 9), n.position.y + .18 + .42 * u, n.position.z + .06, u > 0 && u < 1 ? .1 * (.7 + .5 * u) * pop(u * 5) * (1 - ease((u - .7) / .3)) : 0, 0, 0, .25 * sin(u * 7)); } done(dodo); }
    if (t < 8) bouffe(t - CHOC, fes.x, .06, fes.z, .4, 1); else bouffe(t - 8.44, .24, .48, -.23, .5, .5);
    const k = hump(t, 7.95, 8.1, 8.42, 8.52); if (k > 0 && c.model?.hands) { poseHand(c.model.hands, "Left", "thumb", k); c.bones.LeftHand.updateMatrixWorld(true); }
  }, dispose() { free(g); } };
}
function nimMusique(K) { // cirque de poche : ordre à la trompette, pizzicati du biscuit, fanfare… et la foudre
  K.souffle(0, .7, 260, 90, 1); for (let i = 0; i < 7; i++) K.snare(.06 + i * .085, .1 + .05 * (i % 3)); K.glide(.12, 67, 48, .5, .45); K.bass(.6, 36, .2, "triangle", 300, .8);
  const ordre = (t, m, v) => { K.lead(t, m, .1, v); K.lead(t + .16, m + 5, .26, v); K.lead(t + .16, m + 1, .26, v * .5); K.kick(t + .16, .6); K.snare(t + .16, .45); }; ordre(1.02, 67, 1); ordre(1.46, 67, .7);
  K.glide(1.66, 57, 63, .1, .6, "sawtooth"); K.glide(1.78, 62, 50, .22, .7, "sawtooth"); K.kick(2.33, 1.1); K.snare(2.33, .7); K.lead(2.33, 74, .12, .9); K.kick(2.62, 1.2); K.snare(2.62, .8); K.lead(2.62, 75, .2, 1);
  [55, 58, 62, 67].forEach((m, i) => { K.pluck(2.74 + i * .075, m, .07, 1, "triangle"); }); K.pluck(3.07, 91, .3, .8, "sine"); K.glide(3.1, 76, 88, .09, .6); K.glide(3.24, 78, 90, .09, .6); K.glide(3.38, 80, 62, .2, .5); K.kick(3.6, .5); K.glide(3.68, 70, 48, .1, .8); for (let i = 0; i < 4; i++) { K.snare(3.77 + i * .085, .28); K.hat(3.77 + i * .085, false, 1.3); }
  for (let i = 0; i < 5; i++) K.snare(3.98 + i * .055, .14 + .06 * i); K.kick(4.28, 1); K.clap(4.28, .8); K.chord(4.28, [60, 64, 67, 72], .36, 1.5, 3400); [72, 76, 79, 84].forEach((m, i) => K.lead(4.28 + i * .09, m, i === 3 ? .26 : .08, .9)); K.pluck(4.3, 96, .4, .8, "sine"); K.pluck(4.42, 96, .3, .6, "sine"); K.bass(4.28, 36, .34, "sawtooth", 700, .8);
  K.glide(4.6, 38, 43, .16, 1.3, "sawtooth"); K.glide(4.77, 42, 35, .16, 1.4, "sawtooth"); K.kick(ZAP, 1.5); K.snare(ZAP, 1.3); K.clap(ZAP, 1.4); K.glide(ZAP, 105, 58, .22, 1.2, "sawtooth"); K.souffle(ZAP, .3, 6000, 1200, 1.2); for (let i = 0; i < 9; i++) { K.pluck(ZAP + .03 + i * .034, 98 - (i % 2) * 6 - i, .025, .8); K.hat(5.25 + i * .06, false, 1.2 - .1 * i); }
  K.pluck(5.5, 60, .06, .6, "sine"); K.glide(5.7, 91, 48, .52, .8); K.kick(CHOC, 1.6); K.snare(CHOC, .9); K.souffle(CHOC, .35, 900, 180, 1); K.kick(6.42, .4);
  for (let i = 0; i < 22; i++) K.hat(6.52 + i * .05 + .012 * seed(i), false, .35 + .35 * seed(i + 5)); [[6.6, 79], [6.85, 76], [7.1, 72], [7.35, 74], [7.6, 71], [7.85, 67]].forEach(([t, m]) => { K.pluck(t, m, .3, .7, "sine"); K.keys(t, [m - 12, m - 8], .2, .6); }); K.souffle(7.8, .28, 300, 700, .4); K.souffle(8.12, .24, 700, 300, .35);
  K.pluck(8.12, 88, .3, .9, "sine"); K.pluck(8.2, 95, .3, .8, "sine"); K.souffle(8.42, .16, 2200, 700, .7); K.glide(8.56, 57, 77, .3, .6); K.kick(8.98, .7); K.pluck(9, 67, .1, .9, "triangle"); K.pluck(9.14, 72, .2, 1, "triangle");
}

// ============================== 3. Allumage des étoiles ==============================
/** Les six étoiles (autour du centre du cornet) : bord, boule, sommet, boule, bord, puis la pointe, en retard. */
const ASTRES = [[-.33, 0], [-.27, .3], [0, .47], [.27, .3], [.33, 0], [0, -.37]], T_ASTRE = [1.32, 2.16, 3.24, 4.1, 4.86, 6.5], TRAITS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 5], [5, 4]];
const CIEL = [-.52, 2.14, .14], CIEL_SALON = [-.56, 1.75, .2], PERCHE = 1.52;
// bout de la perche (dx, dy, dz : écart au ciel quand elle allume, lieu exact sinon) et talon
const vise = (i, dy = 0) => [ASTRES[i][0], ASTRES[i][1] - .07 + dy, 0];
const astA = piste([1.05, ...vise(0, -.16)], [1.3, ...vise(0)], [1.44, ...vise(0)], [1.62, -.42, .06, .06], [1.92, ...vise(1, -.17)], [2.14, ...vise(1)], [2.28, ...vise(1)], [2.5, -.2, .1, .08], [2.76, ...vise(2, -.13)], [2.9, ...vise(2, -.09)], [2.98, ...vise(2, -.13)], [3.08, ...vise(2, -.1)], [3.22, ...vise(2)], [3.38, ...vise(2)], [3.6, .1, .1, .08], [3.88, ...vise(3, -.16)], [4.08, ...vise(3)], [4.22, ...vise(3)], [4.4, .42, .06, .08], [4.64, ...vise(4, -.16)], [4.84, ...vise(4)], [5, ...vise(4)], [5.2, .5, -.2, .1]);
const astB = piste([0, -.34, .34, .3], [.3, -.36, .32, .34], [.42, -.3, .33, .36], [.56, -.1, .34, .1], [.68, -.62, .3, .34], [.8, -1.02, .62, .5], [.9, -1.24, 1.14, .46], [1.12, -.88, 1.92, .16], [5, -.1, 2.1, .14], [5.42, .5, PERCHE + .03, .14], [7.5, .5, PERCHE + .03, .14], [7.86, .36, 1.56, .42], [8.08, .36, 1.56, .42], [8.4, .48, PERCHE + .03, .16], [9.6, .48, PERCHE + .03, .16]);
const astT = piste([0, -.5, 1.4, .24], [.42, -.5, 1.42, .24], [.68, -.46, 1.26, .42], [.8, -.38, 1.08, .52], [.9, -.24, 1.02, .5], [1.12, -.2, .95, .34], [5, .06, .95, .34], [5.42, .47, 0, .12], [7.5, .47, 0, .12], [7.86, .62, .22, .16], [8.08, .62, .22, .16], [8.4, .46, 0, .12], [9.6, .46, 0, .12]);
//                     t    fléchi  buste   tête  regard  cap
const astC = piste([0, 0, 0, 0, 0, 0], [.4, .05, .18, -.2, -.1, 0], [.56, .05, .16, -.2, -.1, 0], [.9, .02, 0, .1, -.3, -.15], [1.3, 0, -.06, .34, -.26, -.42], [2.14, 0, -.08, .42, -.24, -.36], [2.86, -.04, -.1, .46, -.26, -.2], [3.22, -.06, -.12, .48, -.26, -.2], [3.42, .03, -.05, .4, -.24, -.18], [4.08, 0, -.06, .38, -.2, -.14], [4.84, .01, -.05, .3, -.14, -.08], [5.4, 0, -.04, .24, -.24, -.2],
  [6.3, 0, -.02, .26, -.3, -.22], [6.48, 0, -.04, .3, -.2, -.2], [6.6, .03, -.12, .06, -.42, -.34], [7, -.01, -.1, .3, -.38, -.3], [7.55, 0, -.1, .3, -.36, -.3], [7.8, 0, -.14, .14, .2, .42], [7.95, .04, .16, .02, .22, .5], [8.1, 0, .02, .05, .1, .3], [8.3, 0, 0, .04, 0, 0], [8.42, .02, .1, -.22, 0, 0], [8.62, 0, -.02, .1, -.1, 0], [9, 0, -.06, .3, -.3, -.1], [9.6, 0, 0, 0, 0, 0]);
// main droite libre : elle compte, s'étonne, se pose sur le cœur, salue
const astD = piste([5.1, -.32, 1.2, .3], [5.42, -.5, 1.5, .24], [5.95, -.4, 1.56, .3], [6.12, -.34, 1.5, .34], [6.32, -.44, 1.16, .3], [6.5, -.44, 1.15, .3], [6.62, -.32, 1.38, .3], [6.98, -.05, 1.27, .16], [7.6, -.05, 1.27, .16], [7.95, -.2, 1.1, .24], [8.24, -.14, 1.66, .16], [8.44, -.14, 1.65, .17], [8.62, -.34, 1.7, .3], [8.9, -.28, 1, .16], [9.6, -.26, .95, .12]);
const astDf = piste([5.1, -.3, .6, .7], [5.42, -.45, .8, .1], [6.12, -.1, .85, .2], [6.32, -.6, .1, .7], [6.5, -.6, .1, .7], [6.62, -.3, .9, .3], [6.98, .9, .25, .1], [7.6, .9, .25, .1], [7.95, .2, 0, .9], [8.24, .75, .5, .1], [8.44, .75, .5, .1], [8.62, -.3, .9, .3], [8.9, 0, -.8, .5], [9.6, 0, -.8, .5]);
const astDn = piste([5.1, .8, 0, .3], [5.42, .5, 0, 1], [6.12, .5, 0, 1], [6.32, .1, 1, .1], [6.5, .1, 1, .1], [6.62, .3, .1, 1], [6.98, .1, 0, -1], [7.6, .1, 0, -1], [7.95, .8, .4, 0], [8.24, .5, -.6, -.6], [8.44, .5, -.6, -.6], [8.62, .3, .1, 1], [8.9, 1, 0, 0], [9.6, 1, 0, 0]);
const DIR = [0, 1, 0], BOUT = [0, 0, 0], TAL = [0, 0, 0], ASTP = pantin(), PRISE = [1, 1.34];
const cielDe = c => (c?.isLobbyModel ? CIEL_SALON : CIEL);
/** Perche à l'instant t : bout (BOUT), direction (DIR), prises des deux mains (PRISE, distances au bout). */
function perche(t, ciel) {
  astB(t, BOUT); astT(t, TAL); const k = hump(t, 1, 1.14, 4.98, 5.16);
  if (k > 0) { astA(t, S6); const x = S6[0] + ciel[0], y = S6[1] + ciel[1], z = S6[2] + ciel[2]; vers(BOUT, x, y, z, k); vers(TAL, x * .26, y - 1.44, .42, k); }
  const x = BOUT[0] - TAL[0], y = BOUT[1] - TAL[1], z = BOUT[2] - TAL[2], l = hypot(x, y, z) || 1; met(DIR, x / l, y / l, z / l); PRISE[0] = lerp(1.05, .92, seg(t, .6, 1.1)); PRISE[1] = lerp(1.28, .5, seg(t, 5.05, 5.42)) + .2 * hump(t, 7.55, 7.86, 8.08, 8.4);
  const court = (ciel === CIEL_SALON ? .3 : 0) + .2 * (hump(t, 1, 1.15, 1.6, 2) + hump(t, 4.3, 4.7, 5.05, 5.3)); PRISE[0] -= court * k; PRISE[1] -= court * k;
}
/** Main refermée sur la perche : pouce vers le bout, doigts en travers. */
function empoigne(h, s, fx, k, droite) {
  met(h.p, BOUT[0] - DIR[0] * s, BOUT[1] - DIR[1] * s, BOUT[2] - DIR[2] * s); const e = fx * DIR[0] + .1 * DIR[1] + DIR[2], a = fx - DIR[0] * e, b = .1 - DIR[1] * e, d = 1 - DIR[2] * e, q = droite ? 1 : -1;
  met(h.f, a, b, d); met(h.n, q * (DIR[1] * d - DIR[2] * b), q * (DIR[2] * a - DIR[0] * d), q * (DIR[0] * b - DIR[1] * a)); h.k = k; h.curl = "handle";
}
function astPose(t, V, w, c) {
  const o = ASTP, { R, L } = o.hands, haut = hump(t, 2.72, 2.9, 3.28, 3.46), pas1 = hump(t, 5.16, 5.28, 5.28, 5.42), pas2 = hump(t, 5.34, 5.46, 5.46, 5.6), rec = -.16 * seg(t, 5.2, 5.56) * (1 - seg(t, 9.1, 9.5)), rs = hump(t, .06, .3, .56, .78);
  bras(o, V); astC(t, S6); o.drop = (S6[0] - .035) * w; o.spine[0] = S6[1] * w; o.spine[1] = -.12 * hump(t, 1, 1.3, 4.6, 5) * w; o.head[0] = S6[2] * w; o.head[1] = S6[3] * w; o.sway = S6[4] * w; o.bob = .075 * haut + .02 * hump(t, 6.5, 6.56, 6.58, 6.7);
  o.move[0] = lerp(-.03, .02, seg(t, 3.4, 4.2)) * hump(t, .9, 1.3, 4.9, 5.3) + .03 * rs; o.move[1] = rec; o.roll = (.05 * hump(t, 1, 1.4, 2.6, 3) - .03 * hump(t, 3.7, 4.1, 4.9, 5.2) - .05 * rs) * w;
  perche(t, cielDe(c)); const lache = seg(t, 5.06, 5.24); empoigne(R, PRISE[0], .35, w, true); empoigne(L, PRISE[1], -.35, w * seg(t, .82, 1.08), false);
  if (lache > 0) {
    astD(t, POUCE); vers(R.p, POUCE[0], POUCE[1], POUCE[2] + rec, lache); astDf(t, POUCE); vers(R.f, POUCE[0], POUCE[1], POUCE[2], lache); astDn(t, POUCE); vers(R.n, POUCE[0], POUCE[1], POUCE[2], lache);
    const n = min(4, max(0, floor((t - 5.46) / .135))), compte = hump(t, 5.42, 5.46, 6.1, 6.2); if (compte > 0) { const q = ease(fract((t - 5.46) / .135) * 1.6), i = max(0, n - 1), x = lerp(ASTRES[i][0], ASTRES[n][0], q), y = lerp(ASTRES[i][1], ASTRES[n][1], q); R.p[0] += .2 * x * compte; R.p[1] += (.14 * y + .02 * sin(q * PI)) * compte; R.f[0] += .5 * x * compte; }
    R.curl = t < 6.14 ? "point" : "flat";
  }
  met(o.feet.R, lerp(-.17, -.24, rs), .125 + .34 * rs + .05 * pas2 + .06 * haut, lerp(.02, .24, rs) + -.16 * seg(t, 5.36, 5.56) * (1 - seg(t, 9.1, 9.5))); met(o.feet.L, .16, .125 + .05 * pas1 + .06 * haut, -.05 - .16 * seg(t, 5.18, 5.38) * (1 - seg(t, 9.1, 9.5)));
  o.toe.R = .75 * haut - .3 * rs + .3 * pas2; o.toe.L = .75 * haut + .3 * pas1; o.feetW = w; o.flat = .35; return o;
}
ajouteEffets({ dessins: {
  ec_astre(g) { // cœur blanc, bord doré foncé : lisible sur ciel clair comme sur ciel de nuit
    const h = g.createRadialGradient(0, 0, 8, 0, 0, 63); h.addColorStop(0, "rgba(255,226,130,.9)"); h.addColorStop(.55, "rgba(255,214,110,.32)"); h.addColorStop(1, "rgba(255,196,80,0)"); g.fillStyle = h; g.beginPath(); g.arc(0, 0, 63, 0, TAU); g.fill();
    const s = r => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, q = i % 2 ? r * .48 : r; g.lineTo(cos(a) * q, sin(a) * q); } g.closePath(); }; g.lineJoin = "round"; s(41); g.lineWidth = 23; g.strokeStyle = "#a35a10"; g.stroke(); g.lineWidth = 7; g.strokeStyle = "#ffb41f"; g.stroke(); g.fillStyle = "#ffd94f"; g.fill(); s(24); g.fillStyle = "#ffffff"; g.fill();
  },
  ec_flamme(g) { const f = (k, c, y) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, y - 58 * k); g.bezierCurveTo(12 * k, y - 26 * k, 36 * k, y - 8 * k, 30 * k, y + 20 * k); g.arc(0, y + 20 * k, 30 * k, 0, PI); g.bezierCurveTo(-34 * k, y - 4 * k, -10 * k, y - 22 * k, 0, y - 58 * k); g.fill(); }; f(1, "#ff8a2a", 0); f(.72, "#ffc93f", 11); f(.42, "#fffbe0", 23); },
  ec_cornet(g) { // la glace que dessinent les étoiles, à peine peinte
    g.lineJoin = "round"; g.beginPath(); g.moveTo(-38, 1); g.bezierCurveTo(-42, -30, -30, -54, 0, -55); g.bezierCurveTo(30, -54, 42, -30, 38, 1); g.quadraticCurveTo(30, 12, 22, 3); g.quadraticCurveTo(12, 15, 2, 4); g.quadraticCurveTo(-8, 14, -18, 3); g.quadraticCurveTo(-30, 11, -38, 1); const a = g.createLinearGradient(0, -55, 0, 12); a.addColorStop(0, "#ffd9ea"); a.addColorStop(1, "#ff86b8");
    g.save(); g.beginPath(); g.moveTo(-37, 0); g.lineTo(37, 0); g.lineTo(0, 43); g.closePath(); g.fillStyle = "#f2b765"; g.fill(); g.clip(); g.strokeStyle = "#c98f3e"; g.lineWidth = 2.4; for (let i = -6; i < 7; i++) { g.beginPath(); g.moveTo(i * 13 - 40, -4); g.lineTo(i * 13 + 14, 60); g.moveTo(i * 13 + 40, -4); g.lineTo(i * 13 - 14, 60); g.stroke(); } g.restore();
    g.beginPath(); g.moveTo(-38, 1); g.bezierCurveTo(-42, -30, -30, -54, 0, -55); g.bezierCurveTo(30, -54, 42, -30, 38, 1); g.quadraticCurveTo(30, 12, 22, 3); g.quadraticCurveTo(12, 15, 2, 4); g.quadraticCurveTo(-8, 14, -18, 3); g.quadraticCurveTo(-30, 11, -38, 1); g.fillStyle = a; g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(-16, -33, 11, 6, -.7, 0, TAU); g.fill();
  },
} });
/** Recale une main sur la perche, une fois la perche posée : elle ne tient jamais le vide. */
function serre(c, cote, bout, d, s, h, k) {
  if (!c.handTo) return; c.root.getWorldQuaternion(Q1); c.root.localToWorld(PM.copy(bout).addScaledVector(d, -s)); FM.set(h.f[0], h.f[1], h.f[2]); FM.addScaledVector(d, -FM.dot(d)).normalize();
  if (cote === "Left") NM.crossVectors(FM, d); else NM.crossVectors(d, FM); c.handTo(cote, PM, FM.applyQuaternion(Q1), NM.applyQuaternion(Q1), null, k);
}
const PM = new THREE.Vector3(), FM = new THREE.Vector3(), NM = new THREE.Vector3();
function astDecor(c) {
  const g = new THREE.Group(); c.root.add(g); const ciel = cielDe(c), Y = (y, r, h, k, r2 = r) => [new THREE.CylinderGeometry(r2, r, h, 12).translate(0, -y - h / 2, 0), k], laiton = 0xe0a548, clair = 0xffe0a0;
  const canne = add(g, fonte([Y(.05, .0105, PERCHE - .05, laiton), Y(0, .012, .055, 0x5a3a2a, .017), Y(.05, .02, .02, clair), Y(.82, .0155, .24, 0x7a3f58), Y(.8, .018, .02, clair), Y(1.06, .018, .02, clair), Y(1.16, .0155, .22, 0x7a3f58), Y(PERCHE - .06, .019, .05, clair), [new THREE.TorusGeometry(.045, .0085, 8, 20, PI * 1.25).rotateZ(-PI / 2).translate(.012, -.13, 0), laiton], [new THREE.SphereGeometry(.014, 10, 8).translate(-.02, -.098, 0), clair]]), std(0xffffff, { vertexColors: true, metalness: .65, roughness: .28 }));
  const plan = new THREE.PlaneGeometry(1, 1), feu = inst(g, plan, card("ec_flamme"), 1), voute = new THREE.Group(), astres = inst(voute, new THREE.PlaneGeometry(1, 1), card("ec_astre"), 6), traits = inst(voute, new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffcf62 }), 7), glace = add(voute, new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: card("ec_cornet").map, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }), 0, 0, -.02); g.add(voute); voute.position.set(ciel[0], ciel[1], ciel[2]); glace.frustumCulled = false;
  const eclats = burst(g, "etoile", 10, .075), fumee = burst(g, "nuage", 7, .1), p = new THREE.Vector3(), q = new THREE.Vector3(); glace.castShadow = false;
  // une fois les six allumées, la constellation pivote vers celui qui la regarde : jamais vue par la tranche
  const oeil = new THREE.Vector3(), MR = new THREE.Matrix4(); let tour = 0;
  const pivote = function (r, s, cam) { c.root.worldToLocal(oeil.setFromMatrixPosition(cam.matrixWorld)); const a = atan2(oeil.x - ciel[0], oeil.z - ciel[2]), b = a > PI / 2 ? a - PI : a < -PI / 2 ? a + PI : a; MR.makeRotationY(b * tour).setPosition(ciel[0], ciel[1], ciel[2]); this.matrixWorld.multiplyMatrices(c.root.matrixWorld, MR).multiply(this.matrix); };
  astres.onBeforeRender = traits.onBeforeRender = glace.onBeforeRender = pivote;
  const ou = (i, t, o) => { const u = max(0, t - 8.55 - i * .1); return o.set(ASTRES[i][0], ASTRES[i][1] + .5 * u * u, 0); };
  return { update() {}, rig(t) {
    if (!palm(c, "Right", p) || !palm(c, "Left", q)) return; perche(t, ciel); tour = seg(t, 6.56, 6.9); const D3 = B.set(DIR[0], DIR[1], DIR[2]), m = seg(t, 5.06, 5.22);
    
    // la perche passe par la main droite et vise l'étoile au millimètre, quel que soit le gabarit ; puis la main gauche la garde
    A.set(BOUT[0], BOUT[1], BOUT[2]); const jus = hump(t, .9, 1.15, 4.95, 5.12); C.subVectors(A, p).normalize(); q.addScaledVector(D3, PRISE[1]); p.addScaledVector(D3, PRISE[0]).lerp(A, jus).lerp(q, m); D3.lerp(C, jus).normalize(); if (jus > 0) serre(c, "Left", p, D3, PRISE[1], ASTP.hands.L, jus); const s = pop(t / .24) * (1 - seg(t, 9.05, 9.3)); canne.visible = s > .002; canne.position.copy(p).addScaledVector(D3, (s - 1) * PRISE[1] * m); canne.quaternion.setFromUnitVectors(UP, D3); canne.scale.set(max(.001, s), max(.001, s), max(.001, s));
    const vif = pop((t - .5) / .16) * (1 - seg(t, 7.92, 8)) * (t > .5 ? 1 : 0), vent = hump(t, 7.84, 7.92, 7.96, 8); feu.visible = vif > .01; if (feu.visible) { const f = .15 * vif * (1 + .1 * sin(t * 31) + .06 * sin(t * 47)); put(feu, 0, p.x + D3.x * .02 - .05 * vent, p.y + .055 * vif, p.z + .04 * vent, f, 0, 0, .12 * sin(t * 13) + .9 * vent); done(feu); }
    // chaque étoile naît d'un point, gonfle, scintille ; la sixième hésite
    for (let i = 0; i < 6; i++) { const u = t - T_ASTRE[i], tard = i === 5 ? .5 + .5 * ease((u - .3) / .12) - (u > .12 && u < .2 ? .35 : 0) : 1, e = u > 0 ? pop(u / .26) * tard * (1 - seg(t, 8.75 + i * .1, 8.95 + i * .1)) : 0; ou(i, t, A); put(astres, i, A.x, A.y, A.z, .3 * e * (1 + .08 * sin(t * 5 + i * 2.1) + .5 * hump(u, 0, .08, .1, .3)), 0, 0, .14 * sin(t * 2 + i * 1.7)); } done(astres);
    const tr = (1 - seg(t, 8.45, 8.7)), go = t > 6.76; traits.visible = go && tr > 0; if (traits.visible) { for (let i = 0; i < 7; i++) { const u = seg(t, 6.78 + i * .075, 6.94 + i * .075); ou(TRAITS[i][0], 0, A); ou(TRAITS[i][1], 0, C); C.lerp(A, 1 - u); span(traits, i, A, C, u > 0 ? .0062 * tr : 1e-4); } done(traits); }
    glace.material.opacity = .88 * seg(t, 7.18, 7.45) * tr; glace.visible = glace.material.opacity > .01; glace.scale.setScalar(1 + .06 * sin(min(1, max(0, (t - 7.18) / .4)) * PI));
    let k = 0; while (k < 5 && t >= T_ASTRE[k + 1]) k++; if (t < 1.2) eclats(t - .44, -.22, .36, .3, .35, .22); else { ou(k, 0, A); eclats(t - T_ASTRE[k], A.x + ciel[0], A.y + ciel[1], ciel[2], .35, .3); } fumee(t - 7.95, .36, 1.62, .42 + (t < 9.1 ? -.16 : 0), .8, .12);
  }, dispose() { plan.dispose(); free(g); } };
}
/** Le même orchestre, un peu plus fort : garde les partitions légères au niveau des autres emotes de la saison. */
const monte = (K, g) => ({
  kick: (d, v = 1) => K.kick(d, v * min(g, 1.2)), snare: (d, v = 1) => K.snare(d, v * g), clap: (d, v = 1) => K.clap(d, v * min(g, 1.2)), hat: (d, o, v = 1) => K.hat(d, o, v * g), bass: (d, m, l, y, c, v = 1) => K.bass(d, m, l, y, c, v * g), chord: (d, n, l, v = 1, b) => K.chord(d, n, l, v * g, b),
  pluck: (d, m, l, v = 1, y) => K.pluck(d, m, l, v * g, y), lead: (d, m, l, v = 1) => K.lead(d, m, l, v * g), keys: (d, n, l, v = 1) => K.keys(d, n, l, v * g), glide: (d, a, b, l, v = 1, y) => K.glide(d, a, b, l, v * g, y), souffle: (d, l, a, b, v = 1) => K.souffle(d, l, a, b, v * g),
});
function astMusique(K) { // célesta de minuit : cinq notes qui montent, la sixième se trompe, puis l'accord s'ouvre
  const cel = (t, m, v = 1) => { K.pluck(t, m, .5, v, "sine"); K.pluck(t + .004, m + 12, .22, v * .5, "triangle"); K.keys(t, [m - 12], .5, v * .7); };
  K.souffle(.05, .3, 700, 1800, .35); K.souffle(.42, .12, 3000, 5200, .9); K.snare(.45, .25); K.souffle(.5, .3, 900, 2600, .6); K.glide(.62, 62, 79, .4, .28);
  const nappe = [[1.1, [50, 57, 61, 64]], [2, [55, 59, 62, 66]], [2.9, [52, 59, 62, 67]], [3.95, [57, 61, 64, 67]], [4.75, [50, 57, 61, 66]]]; nappe.forEach(([t, n]) => { K.chord(t, n, .85, .55, 1100); K.bass(t, n[0] - 12, .7, "triangle", 320, .45); });
  [[1.32, 74], [2.16, 76], [3.24, 81], [4.1, 78], [4.86, 83]].forEach(([t, m]) => { cel(t, m, 1.2); K.pluck(t + .16, m + 7, .2, .3, "sine"); }); [0, 1, 2, 3].forEach(i => K.pluck(1.7 + i * .85, [69, 71, 73, 74][i], .16, .4, "triangle")); K.glide(2.8, 70, 74, .14, .3); K.glide(3, 71, 75, .14, .35);
  for (let i = 0; i < 5; i++) K.pluck(5.47 + i * .135, [74, 76, 81, 78, 83][i], .06, .55, "triangle"); K.pluck(6.2, 71, .1, .5, "triangle"); K.pluck(6.3, 68, .16, .5, "triangle");
  cel(6.5, 85, 1); K.glide(6.62, 84.4, 86, .2, .45); cel(6.8, 86, 1.1); [74, 78, 81, 83, 86, 90, 93].forEach((m, i) => K.pluck(6.8 + i * .075, m, .4, .6, "sine")); K.chord(7.18, [50, 57, 62, 66, 69, 73], .95, 1, 1900); K.bass(7.18, 38, .9, "triangle", 360, .7); K.hat(7.2, true, .5); K.keys(7.2, [74, 78, 81, 85], .9, 1);
  K.souffle(7.84, .22, 2400, 700, 1); K.pluck(8.26, 81, .12, .6, "triangle"); K.pluck(8.42, 86, .3, .8, "sine"); [83, 78, 81, 76, 74, 86].forEach((m, i) => K.pluck(8.72 + i * .1, m, .25, .7 - .07 * i, "sine")); K.chord(8.5, [50, 57, 62, 66], .6, .5, 1000);
}

// ============================== 4. Sculpteur de ballons ==============================
const T_TOR = [2.5, 3.05, 3.6, 4.15, 4.75], T_CHIEN = 5.42, T_ENVOL = 7.1, T_PFUIT = 8.34, LONG = 1.06;
const sculG = piste([0, .02], [.16, .1], [.36, .1], [.64, .42], [.86, .39], [1.12, .74], [1.32, .71], [1.62, 1], [9.4, 1]);
const sculYaw = piste([0, 0], [.24, 1.05], [1.64, 1.05], [2.02, 0], [9.4, 0]);
//                     t    fléchi  buste   tête  regard  cap
const sculC = piste([0, 0, 0, 0, 0, 0], [.2, .02, -.05, .05, 0, 0], [.33, -.02, -.24, .16, 0, 0], [.46, .05, .16, -.02, 0, 0], [.64, .06, .2, -.04, 0, 0], [.86, -.02, -.24, .16, 0, 0], [.98, .05, .16, -.02, 0, 0], [1.12, .06, .2, -.04, 0, 0], [1.33, -.03, -.3, .2, 0, 0], [1.47, .07, .2, -.02, 0, 0], [1.62, .09, .28, -.06, 0, 0], [1.9, .01, .1, -.24, 0, 0], [2.06, .04, .14, -.28, 0, 0], [2.2, 0, .08, -.2, 0, 0],
  [2.44, 0, .1, -.24, .06, 0], [4.7, .01, .12, -.26, -.04, 0], [4.86, .05, .14, -.24, 0, 0], [5.2, .02, 0, 0, -.2, -.1], [5.44, -.02, -.1, .08, -.32, -.18], [5.98, -.01, -.09, .06, -.34, -.18], [6.2, .02, -.04, -.08, .34, -.06], [6.34, -.01, -.1, .06, .36, -.06], [6.5, .01, -.05, -.04, .34, -.06], [6.76, -.01, -.08, .06, -.34, -.18], [7.02, .02, .02, -.02, -.36, -.18], [7.16, -.02, -.18, .24, -.3, -.14], [7.7, -.01, -.14, .42, -.16, -.1], [8.3, -.01, -.12, .5, .02, 0], [8.44, .03, 0, .1, .14, .06], [8.6, -.05, -.06, .1, .2, .08], [8.86, -.04, -.06, .1, .2, .08], [9.1, .01, 0, 0, 0, 0], [9.4, 0, 0, 0, 0, 0]);
const sculD = piste([0, -.26, .95, .12], [.2, -.07, 1.5, .24], [1.64, -.07, 1.5, .24], [1.84, -.12, 1.22, .36], [2.02, -.14, 1.2, .4], [2.12, -.18, 1.24, .4], [2.4, -.115, 1.15, .42], [4.84, -.115, 1.15, .42], [5.1, -.26, 1.12, .4], [5.4, -.52, 1.3, .24], [6.94, -.52, 1.29, .24], [7.05, -.52, 1.24, .24], [7.16, -.53, 1.35, .22], [7.4, -.53, 1.3, .24], [8.2, -.52, 1.26, .24], [8.4, -.3, 1.08, .3], [8.6, -.5, 1.2, .26], [8.86, -.5, 1.19, .26], [9.1, -.34, 1, .2], [9.4, -.26, .95, .12]);
const sculE = piste([0, .26, .95, .12], [.2, .06, 1.44, .32], [1.64, .06, 1.44, .32], [1.84, .04, 1.18, .36], [2.02, .01, 1.2, .4], [2.12, .12, 1.24, .38], [2.4, .125, 1.15, .42], [4.84, .125, 1.15, .42], [5.1, .24, 1.1, .4], [5.4, .5, 1.42, .28], [6.6, .5, 1.4, .28], [6.94, .4, 1.3, .3], [7.18, .42, 1.5, .28], [7.7, .3, 1.2, .3], [8.2, .28, 1.12, .28], [8.4, .3, 1.08, .3], [8.6, .5, 1.2, .26], [8.86, .5, 1.19, .26], [9.1, .34, 1, .2], [9.4, .26, .95, .12]);
/** Taille du chien pendant sa fuite : encore reconnaissable à 8 s, puis « pfuit ». */
const sculFuite = piste([0, 1], [.3, .86], [.6, .66], [.92, .47], [1.12, .36], [1.24, .03]);
const SCULP = pantin(), presente = t => hump(t, 4.95, 5.2, 8.25, 8.4), hausse = t => hump(t, 8.36, 8.56, 8.88, 9.15), vrille = t => { let v = 0; for (let i = 0; i < 5; i++) v += hump(t, T_TOR[i] - .2, T_TOR[i] - .02, T_TOR[i] + .03, T_TOR[i] + .24); return v; };
function sculPose(t, V, w) {
  const o = SCULP, { R, L } = o.hands, y = sculYaw(t), v = vrille(t), gonfle = hump(t, .06, .22, 1.62, 1.78), noeud = hump(t, 1.8, 1.92, 2.02, 2.12), pr = presente(t), ha = hausse(t), k = w * seg(t, .04, .2);
  sculC(t, S6); bras(o, V); o.drop = (S6[0] - .035) * w; o.spine[0] = S6[1] * w; o.spine[1] = 0; o.head[0] = S6[2] * w; o.head[1] = S6[3] * w; o.sway = S6[4] * w + y * w; o.yaw = y * w * .8; o.roll = .06 * ha * w + .03 * v * (floor((t - 2.3) / .55) % 2 ? 1 : -1); o.bob = .015 * v;
  sculD(t, R.p); sculE(t, L.p);
  // souffle : les mains au bec ; nœud : elles tournent l'une autour de l'autre ; torsions : elles vrillent en sens inverse
  const a = t * 24, tw = .95 * v; R.p[0] += .03 * cos(a) * noeud - .02 * v; R.p[1] += .03 * sin(a) * noeud; L.p[0] -= .03 * cos(a) * noeud - .02 * v; L.p[1] -= .03 * sin(a) * noeud;
  met(R.f, .25, -sin(tw), cos(tw)); met(R.n, .1, cos(tw), sin(tw)); met(L.f, -.25, sin(tw), cos(tw)); met(L.n, -.1, cos(tw), -sin(tw));
  if (gonfle > 0) { vers(R.f, .55, .7, .1, gonfle); vers(R.n, .3, .1, -1, gonfle); vers(L.f, -.5, .3, .8, gonfle); vers(L.n, -.6, .7, 0, gonfle); }
  if (pr > 0) { vers(R.f, -.75, .1, .65, pr); vers(R.n, 0, 1, -.05, pr); const m = hump(t, 5.05, 5.35, 6.6, 6.95), e = hump(t, 7.05, 7.18, 7.5, 7.8); vers(L.f, .75, .5, .4, m); vers(L.n, -.3, .75, .6, m); vers(L.f, .2, 1, .15, e); vers(L.n, -.2, -.1, 1, e); }
  if (ha > 0) { for (let s = -1; s < 2; s += 2) { const H = s < 0 ? R : L; vers(H.f, s * .8, .1, .6, ha); vers(H.n, 0, 1, .15, ha); } }
  R.k = L.k = k; R.curl = pr > .4 || ha > .3 ? "flat" : "hold"; L.curl = t > 5.05 ? (t > 7.6 && ha < .3 ? "loose" : "flat") : "hold"; suitMain(o, R); suitMain(o, L);
  const mr = hump(t, .02, .12, .12, .24) + hump(t, 1.7, 1.8, 1.8, 1.92), ml = hump(t, 1.84, 1.95, 1.95, 2.06), sursaut = hump(t, T_ENVOL, 7.16, 7.18, 7.3);
  pas(o.feet.R, -.16, -.02, sculYaw(t + .02) * .8, .05 * mr + .03 * sursaut); pas(o.feet.L, .16, .04, sculYaw(t - .06) * .8, .05 * ml + .03 * sursaut); o.bob += .03 * sursaut; o.toe.R = o.toe.L = .35 * sursaut; o.feetW = w; o.flat = .4; return o;
}

/** Boudin de ballon : rond, pincé aux deux bouts. */
function boudin(a, b, r, col = 0xffffff, bouts = .3) {
  const L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e = min(r * 1.1, L * .48), pts = [[.0008, 0]]; for (let i = 0; i <= 5; i++) { const k = i / 5; pts.push([r * lerp(bouts, 1, sin(k * PI / 2)), e * (1 - cos(k * PI / 2)) + .001]); } for (let i = 5; i >= 0; i--) { const k = i / 5; pts.push([r * lerp(bouts, 1, sin(k * PI / 2)), L - e * (1 - cos(k * PI / 2)) - .001]); } pts.push([.0008, L]);
  const g = lathe(pts, 18); D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); g.applyQuaternion(Q2.setFromUnitVectors(UP, D)); g.translate(a[0], a[1], a[2]);
  // reflet peint sur le dessus et pincements plus sombres : le latex brille même à l'ombre
  const n = g.attributes.normal, lu = new Float32Array(n.count), N = pts.length; for (let i = 0; i < n.count; i++) { const d = max(0, n.getX(i) * -.25 + n.getY(i) * .72 + n.getZ(i) * .64), q = pts[i % N][0] / r; lu[i] = (.62 + .38 * ease(q * 1.1)) * (1 + .95 * d ** 9 * ease((q - .6) / .3)); } g.setAttribute("eclat", new THREE.BufferAttribute(lu, 1)); return [g, col];
}
const perle = (x, y, z, r, col) => [new THREE.SphereGeometry(r, 10, 8).translate(x, y, z), col];
/** Tête : museau, oreilles, truffe et deux yeux au feutre ; H = nuque. */
function tete(x, y, oreilles, incl = 0) {
  const L = [boudin([x, y, 0], [x - .13, y - .02 - incl, 0], .045), perle(x - .137, y - .008 - incl, 0, .0155, 0x33182c)];
  if (oreilles) for (const s of [-1, 1]) L.push(boudin([x, y, 0], [x + .035, y + .125, s * .058], .036), perle(x - .058, y + .031 - incl * .45, s * .021, .0098, 0x2a1426)); return L;
}
/** Les sept formes du ballon, de la plus longue au chien fini, puis sa queue. */
const bout = x => boudin([x - .004, 0, 0], [x + .045, -.004, 0], .009, 0xffffff, .7);
const BALLONS = [
  () => [boudin([0, 0, 0], [LONG, 0, 0], .05, 0xffffff, .22), boudin([LONG - .006, 0, 0], [LONG + .05, 0, 0], .009, 0xffffff, .7), perle(-.006, 0, 0, .011, 0xffffff)],
  () => [boudin([0, 0, 0], [.92, 0, 0], .05), bout(.92), ...tete(0, 0, false)],
  () => [boudin([0, 0, 0], [.76, 0, 0], .05), bout(.76), ...tete(0, 0, true)],
  () => [boudin([0, 0, 0], [.64, 0, 0], .05), bout(.64), boudin([0, 0, 0], [-.06, .1, 0], .043), ...tete(-.06, .1, true)],
  () => [boudin([0, 0, 0], [.42, 0, 0], .05), bout(.42), boudin([0, 0, 0], [-.055, .12, 0], .043), ...tete(-.055, .12, true), ...[-1, 1].map(s => boudin([0, 0, 0], [-.012, -.18, s * .045], .043))],
  () => [boudin([-.1, .2, 0], [.1, .2, 0], .052), boudin([-.1, .2, 0], [-.145, .32, 0], .042), ...tete(-.145, .32, true), ...[-1, 1].flatMap(s => [boudin([-.1, .2, 0], [-.112, .004, s * .056], .045), boudin([.1, .2, 0], [.115, .004, s * .056], .045)])],
  () => [boudin([0, 0, 0], [.045, .13, 0], .03), perle(.047, .145, 0, .017, 0xffffff)],
];
const ballon = i => garde("ballon" + i, () => fonte(BALLONS[i]()));
/** Formes longues à tailler, une par temps libre avant la première partie (warmup.js). */
export const D_AVANCE = [voile, ...BALLONS.map((_, i) => () => ballon(i))];
function sculDecor(c) {
  const me = { id: "s1_sculpteur", c }; together.add(me); const g = new THREE.Group(); c.root.add(g); const teinte = [0xff3f8e, 0x12b9bb, 0xffbe1a, 0x8c66ff, 0x35c97f][(together.size + tirage++) % 5];
  const gomme = new THREE.MeshPhysicalMaterial({ color: teinte, vertexColors: true, roughness: .16, clearcoat: 1, clearcoatRoughness: .05, emissive: teinte, emissiveIntensity: .06 }), forme = i => { const m = add(g, ballon(i), gomme); m.visible = false; return m; };
  // en travail : l'origine est au creux des mains, la tête du côté droit ; fini : les pattes au sol
  const long = add(g, ballon(0), gomme), formes = [1, 2, 3, 4, 5].map(forme), chien = formes[4], queue = add(chien, ballon(6), gomme, .1, .2, 0);
  const eclats = burst(g, "etoile", 10, .1), prouts = inst(g, new THREE.PlaneGeometry(1, 1), card("nuage"), 14), p = new THREE.Vector3(), q = new THREE.Vector3(), X = new THREE.Vector3(), W = new THREE.Vector3(), bec = new THREE.Vector3(), tir = new THREE.Vector3(), tete3 = headFit(c), haut = c.isLobbyModel ? .5 : 1.05, k3 = 1 / (c.bones?.Head?.getWorldScale(W).x || 1), O3 = new THREE.Vector3(-.53, 1.36, .24);
  /** Fuite du chien : un zigzag vers le haut, fonction du temps. */
  const fuite = (z, o) => { const e = min(1, z / .3); return o.set(O3.x - .17 - .2 * sin(z * 9.4) * e + .15 * z, O3.y + .16 * sin(min(1, z / .22) * PI) + haut * (.35 * z + .45 * z * z), O3.z + .1 + .2 * sin(z * 6.3) * e); };
  return { update() {}, rig(t) {
    if (!palm(c, "Right", p) || !palm(c, "Left", q) || !c.bones?.Head) return; const G = sculG(t), v = vrille(t), n = t < T_TOR[0] ? -1 : t < T_TOR[1] ? 0 : t < T_TOR[2] ? 1 : t < T_TOR[3] ? 2 : t < T_TOR[4] ? 3 : 4;
    // le ballon part de la bouche, puis il est couché entre les mains, le bec vers la gauche
    bec.set(0, (tete3.y - .045) * k3, (tete3.f + .012) * k3); c.bones.Head.localToWorld(bec); c.root.worldToLocal(bec); const y = sculYaw(t), pose = seg(t, 1.62, 1.9), gl = seg(t, 2.14, 2.42); tir.set(sin(y) * .94 - .1, .2, cos(y) * .94).normalize();
    X.subVectors(q, p); X.y *= .6; X.z *= .6; X.normalize().lerp(D.set(1, 0, 0), 1 - gl).normalize(); W.addVectors(p, q).multiplyScalar(.5); W.y += .044;
    if (n < 0) {
      const tr = 1 + .02 * sin(t * 60) * hump(t, .36, .42, 1.55, 1.7), souple = lerp(.32, 1, G); A.copy(W).addScaledVector(X, lerp(-.02, -.12, gl)); long.position.copy(bec).lerp(A, pose); B.copy(tir).lerp(X, pose).normalize(); long.quaternion.setFromUnitVectors(D.set(1, 0, 0), B); long.scale.set(max(.05, G) * tr, souple * tr, souple * tr); long.visible = t > .05;
      // les deux mains tiennent vraiment le bec et le corps du ballon
      const h = hump(t, .08, .24, 2.1, 2.3), an = t * 24, nd = hump(t, 1.82, 1.94, 2.02, 2.12), ca = .032 * cos(an) * nd, sa = .032 * sin(an) * nd, bas = lerp(.018, .034, pose); if (h > 0 && c.handTo) { c.root.getWorldQuaternion(Q1); c.root.localToWorld(PM.copy(long.position).addScaledVector(B, .03 + ca).addScaledVector(UP, sa - bas)); c.handTo("Right", PM, FM.set(.45, lerp(.78, .1, pose), lerp(.1, .9, pose)).applyQuaternion(Q1), NM.set(.4 * (1 - pose), lerp(.1, 1, pose), -.9 * (1 - pose)).applyQuaternion(Q1), null, h); c.root.localToWorld(PM.copy(long.position).addScaledVector(B, lerp(.06 + .16 * G, .1, nd) - ca).addScaledVector(UP, -.044 * souple - sa)); c.handTo("Left", PM, FM.set(-.75, .1, .65).applyQuaternion(Q1), NM.set(0, 1, 0).applyQuaternion(Q1), null, h); }
    } else long.visible = false;
    // cinq torsions : un tour sur lui-même, la forme change au milieu du flou, puis ça rebondit
    for (let i = 0; i < 5; i++) formes[i].visible = i === n && t < T_PFUIT;
    if (n >= 0) {
      const m = formes[n], z = t - T_TOR[n], choc = exp(-z * 9) * cos(z * 30), suiv = n < 4 ? T_TOR[n + 1] - t : 9, tour = -PI * (1 - ease(z / .16)) + PI * ease(1 - suiv / .14) * (suiv < .14 ? 1 : 0);
      m.position.copy(W); m.quaternion.setFromUnitVectors(D.set(1, 0, 0), X); m.rotateX(n === 4 ? -PI * (1 - ease(z / .16)) : tour); let s = 1 + .16 * choc, sy = 1 - .16 * choc;
      if (n === 4) {
        const w2 = seg(t, 4.95, 5.3), z2 = t - T_ENVOL, fre = hump(t, 5.55, 5.65, 6, 6.1) + hump(t, 6.3, 6.4, 6.75, 6.85), sq = hump(t, 6.9, 7.04, 7.06, 7.12), s0 = lerp(1, 1.22, w2) * (1 + .1 * hump(t, 5.3, 5.42, 5.44, 5.7));
        // ses pattes sont l'origine de la forme : on recule le long de son dos, et le ventre reste entre les mains pendant tout le demi-tour
        m.position.addScaledVector(D.set(0, 1, 0).applyQuaternion(m.quaternion), -.19 * sy * (1 - w2)); A.copy(p); A.y += .004; m.position.lerp(A, w2); m.quaternion.slerp(Q2.setFromAxisAngle(UP, -.45 + .3 * sin((t - 5.4) * 2.2) * w2), w2); s *= s0 * (1 + .14 * sq); sy *= s0 * (1 - .3 * sq); queue.rotation.set(.75 * sin(t * 34) * fre, 0, -.25 * fre);
        m.position.y += .03 * abs(sin((t - 5.55) * 14)) * fre;
        if (z2 > 0) { fuite(z2, A); fuite(z2 + .05, B); m.position.lerp(A, ease(z2 / .1)); const d = sculFuite(z2), tr = 1 + .1 * sin(t * 70); s = 1.22 * d * tr; sy = 1.22 * d * (2 - tr); m.rotation.set(sin(z2 * 15) * .45, -.45 + 1.1 * sin(z2 * 6.5), sin(z2 * 11) * .75 - .35); queue.rotation.set(0, 0, 0); }
      }
      m.scale.set(max(.001, s), max(.001, sy), max(.001, s));
    }
    prouts.visible = t > T_ENVOL && t < T_PFUIT + .7; if (prouts.visible) { for (let i = 0; i < 14; i++) { const ne = (i + .5) * .088, u = (t - T_ENVOL - ne) / .62, on = u > 0 && u < 1; if (on) fuite(ne, A); put(prouts, i, A.x, A.y - .05 - .12 * u, A.z, on ? (.12 + .16 * u) * (1.1 - ne * .45) * min(1, u * 9) * (1 - ease((u - .45) / .55)) : 0, 0, 0, i * 1.3 + u); } done(prouts); }
    if (t < 4.7) { const i = max(0, n); eclats(n < 0 ? t - 2.06 : t - T_TOR[i], W.x, W.y + .07, W.z + .06, .7, .42); } else if (t < 7) eclats(t - T_CHIEN, p.x, p.y + .3, p.z, .8, .5); else { fuite(T_PFUIT - T_ENVOL, A); eclats(t - T_PFUIT, A.x, A.y, A.z, .3, .28); }
  }, dispose() { together.delete(me); rend(g); } };
}
let tirage = 0;
function sculMusique(K) { // trois souffles, cinq couinements sur une petite marche de foire, un « ouaf » en caoutchouc
  for (const [a, b, m] of [[.36, .3, 50], [.88, .26, 54], [1.35, .3, 58]]) { K.souffle(a - .22, .18, 900, 2400, 1.1); K.souffle(a, b, 700, 1700, 2.6); K.glide(a, m, m + 9, b, 1.5, "triangle"); for (let i = 0; i < 4; i++) K.glide(a + .03 + i * .065, m + 24 + i * 2, m + 29 + i * 2, .045, .5, "triangle"); }
  K.glide(1.84, 74, 82, .09, .5); K.glide(1.94, 79, 88, .09, .55); K.clap(2.07, .9); K.pluck(2.07, 84, .08, .9);
  const b = .275, basse = [48, 55, 52, 55, 53, 60, 50, 55, 48, 55]; for (let i = 0; i < 10; i++) { const t = 2.23 + i * b; K.pluck(t, basse[i], .1, .9, "triangle"); K.bass(t, basse[i] - 12, .13, "triangle", 420, .7); K.hat(t + b / 2, false, .8); if (i % 2) K.keys(t, [64, 67, 72], .1, .8); }
  T_TOR.forEach((t, i) => { const m = 84 + [0, 2, 4, 7, 9][i]; K.glide(t - .13, m - 5, m + 3, .1, .7, "triangle"); K.glide(t, m + 7, m - 2, .13, .85, "triangle"); K.pluck(t + .02, m - 12, .06, .8); K.snare(t, .3); });
  for (let i = 0; i < 9; i++) K.snare(4.9 + i * .056, .1 + .035 * i); K.kick(T_CHIEN, .9); K.chord(T_CHIEN, [60, 64, 67, 72, 76], .4, 1.4, 3200); K.pluck(T_CHIEN, 96, .5, 1, "sine"); K.pluck(T_CHIEN + .1, 100, .5, .8, "sine"); K.hat(T_CHIEN, true, .8);
  for (const t of [5.66, 5.84, 6.4, 6.58]) { K.glide(t, 78, 88, .05, .8, "triangle"); K.glide(t + .05, 88, 72, .07, .8, "triangle"); } [[5.98, 79], [6.12, 76], [6.26, 79], [6.72, 84]].forEach(([t, m]) => { K.lead(t, m, .1, .6); K.pluck(t, m - 12, .1, .6, "triangle"); }); K.bass(5.98, 36, .2, "triangle", 420, .7); K.bass(6.72, 43, .2, "triangle", 420, .7);
  K.glide(7.02, 55, 79, .12, .8); for (let i = 0; i < 12; i++) { const t = 7.14 + i * .1, m = 62 + i * 2.6; K.glide(t, m, m + 5, .09, 1 - .04 * i, "sawtooth"); K.glide(t + .045, m + 6, m + 1, .05, .5, "triangle"); } K.souffle(7.12, 1.2, 900, 5200, .8); K.pluck(T_PFUIT, 98, .05, 1, "square"); K.clap(T_PFUIT, .5);
  K.lead(8.5, 67, .13, .7); K.lead(8.68, 66, .13, .6); K.keys(8.5, [55, 59], .14, .8); K.keys(8.68, [54, 58], .14, .8); K.pluck(8.94, 72, .2, 1, "triangle"); K.keys(8.94, [60, 64, 67], .2, 1); K.kick(8.94, .6);
}

/** Liste : { id: "s1_x", label: "Nom", icon: "🎂", dur: 8, music: true, shop: true } (shop: true = vendue ; sinon gagnée par quête).
 *  Lignes posées par le socle : identifiant, nom et vente sont DÉFINITIFS. Tu peux ajuster dur (7,5 à 10 s) et icon. */
export const EMOTES = [
  { id: "s1_atterrissage", label: "Atterrissage couture", icon: "🪂", dur: 8.8, music: true, shop: true },
  { id: "s1_aupied", label: "Au pied, l’orage !", icon: "🌩️", dur: 9.6, music: true },
  { id: "s1_allumage", label: "Allumage des étoiles", icon: "🕯️", dur: 9.6, music: true, shop: true },
  { id: "s1_sculpteur", label: "Sculpteur de ballons", icon: "🐩", dur: 9.4, music: true, shop: true },
];

/** Poses : s1_x(t, V, w, bass, hit, c) { return { arms, hands, feet, … }; } Garde la forme « deux espaces, s1_x(t, V, w ». */
export const POSES = {
  s1_atterrissage(t, V, w, bass, hit, c) { return volPose(t, V, w, c); },
  s1_aupied(t, V, w) { return nimPose(t, V, w); },
  s1_allumage(t, V, w, bass, hit, c) { return astPose(t, V, w, c); },
  s1_sculpteur(t, V, w) { return sculPose(t, V, w); },
};

/** Visages : s1_x: t => (t < 2 ? "joy" : "proud") */
export const FACES = {
  s1_atterrissage: t => (t < .74 ? "effort" : t < 2.45 ? "proud" : t < 3.3 ? "cheeky" : t < 5.24 ? "proud" : t < 6.6 ? "surprised" : t < 7.34 ? "unsure" : "smirk"),
  s1_aupied: t => (t < .9 ? "unsure" : t < 1.96 ? "fierce" : t < 2.16 ? "surprised" : t < 2.74 ? "shout" : t < 3.76 ? "smirk" : t < ZAP ? "proud" : t < 5.7 ? "pain" : t < 8.5 ? "dizzy" : "pout"),
  s1_allumage: t => (t < 2.72 ? "focus" : t < 3.3 ? "effort" : t < 5.3 ? "focus" : t < 6.5 ? "unsure" : t < 6.72 ? "surprised" : t < 7.7 ? "awe" : t < 8.06 ? "pout" : "serein"),
  s1_sculpteur: t => (t < .34 ? "surprised" : t < .66 ? "effort" : t < .88 ? "surprised" : t < 1.14 ? "effort" : t < 1.34 ? "surprised" : t < 1.7 ? "effort" : t < 4.95 ? "focus" : t < 6.12 ? "proud" : t < 6.62 ? "cheeky" : t < 7.08 ? "proud" : t < 8.4 ? "surprised" : "cheeky"),
};

/** Accessoires : s1_x(c) { … return { update() {}, rig(t) { … }, dispose() { … } }; } Garde la forme « deux espaces, s1_x(c) { ». */
export const EFFETS = {
  s1_atterrissage(c) { return volDecor(c); },
  s1_aupied(c) { return nimDecor(c); },
  s1_allumage(c) { return astDecor(c); },
  s1_sculpteur(c) { return sculDecor(c); },
};

/** Musiques : s1_x(K) { K.kick(0, 1); … } Garde la forme « deux espaces, s1_x(K) { ». Entre 15 et 420 sons, tous avant la fin de l'emote. */
export const MUSIQUES = {
  s1_atterrissage(K) { volMusique(K); },
  s1_aupied(K) { nimMusique(K); },
  s1_allumage(K) { astMusique(monte(K, 1.7)); },
  s1_sculpteur(K) { sculMusique(monte(K, 1.7)); },
};
