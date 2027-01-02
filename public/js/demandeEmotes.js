// Les quatre emotes demandées : Heartbreaker, Gambling!!!, MOSH et SS. Gestes calés sur les vrais morceaux, décors créés au lancement et libérés à la fin.
// Repère du personnage : +Z devant, +X à sa gauche, sol à 0. Chaque morceau a une intro (jouée une fois) puis une boucle [a, b].
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { atelierKit } from "./sugarAtelierEmotes.js";
import { anneau, socle, zone } from "./auSol.js";
import { suitSol } from "./solVisible.js";
const { add, lathe, free, inst, put, palm, ease, seg, hump, lerp, fract, pop, seed, mix3, rest } = atelierKit;
const { sin, cos, PI, min, max, abs, floor, exp, atan2, hypot } = Math, TAU = PI * 2;

// ---------- Morceaux ----------
const son = (id, a, b) => ({ url: "audio/emotes/" + id + ".ogg", sync: true, loop: true, a, b, dur: b });
export const DEMANDE_SONS = { heartbreaker: son("heartbreaker", .005, 19.8671), gambling: son("gambling", 5.7935, 23.039), mosh: son("mosh", 3.32, 15.32), ss: son("ss", 2.985, 50.985) };
/** Temps écoulé ramené dans le morceau : l'intro une fois, puis la boucle. */
const inLoop = (id, t) => { const s = DEMANDE_SONS[id]; return t < s.b ? t : s.a + (t - s.a) % (s.b - s.a); };
const BPM = { heartbreaker: [60 / 145, .015], gambling: [60 / 167, .055], mosh: [.375, .33], ss: [.375, -.01] };
const FIRST = { heartbreaker: 0, gambling: 16, mosh: 8, ss: 8 };
/** Position en temps musicaux (0 = premier temps fort) ; dans la boucle, jamais avant son premier temps. */
const beat = (id, t) => { const b = (inLoop(id, t) - BPM[id][1]) / BPM[id][0]; return t >= DEMANDE_SONS[id].a ? max(FIRST[id], b) : b; };

export const DEMANDE_EMOTES = [
  { id: "heartbreaker", label: "Heartbreaker", icon: "💔" }, { id: "gambling", label: "Gambling!!!", icon: "🎰" },
  { id: "mosh", label: "MOSH", icon: "🤘" }, { id: "ss", label: "SS", icon: "🏃" },
].map(e => ({ ...e, dur: 600, loop: true, music: true, season: 1, quest: true, shop: true, weekly: true, rar: "super" }));

// ---------- Outils de pose ----------
const H = (p, f, n, k, curl, at) => ({ p, f, n, k, curl, at });
/** La même main de l'autre côté. */
const mir = s => [[-s[0][0], s[0][1], s[0][2]], [-s[1][0], s[1][1], s[1][2]], [-s[2][0], s[2][1], s[2][2]], s[3]];
const turn = (v, c, s) => [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s];
/** Pose tout le geste ailleurs : corps en (x, z), tourné de yaw ; mains et pieds suivent, dy = saut. */
function stage(P, x, z, yaw, dy = 0) {
  const c = cos(yaw), s = sin(yaw);
  for (const k in P.hands) { const h = P.hands[k]; if (h.at) continue; h.p = turn(h.p, c, s); h.p[0] += x; h.p[1] += dy; h.p[2] += z; h.f = turn(h.f, c, s); h.n = turn(h.n, c, s); }
  if (P.feet) for (const k in P.feet) { const f = P.feet[k] = turn(P.feet[k], c, s); f[0] += x; f[1] += dy; f[2] += z; }
  P.spin = yaw; P.yaw = yaw; P.move = [x, z]; P.bob = (P.bob || 0) + dy; return P;
}
/** Courbe douce qui passe par toutes les clés [temps, valeurs…]. */
function path(u, K) {
  let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], k = min(1, max(0, (u - a[0]) / (b[0] - a[0]))), q = lerp(k, ease(k), .65), out = [];
  for (let j = 1; j < a.length; j++) out.push(lerp(a[j], b[j], q)); return out;
}
/** Foulée : phase 0 à 1, pied au sol pendant la première moitié. Renvoie avance, hauteur et angle de la pointe. */
function stride(ph, s, lift, w = 1) {
  ph = fract(ph);
  if (ph < .5) { const k = ph * 2, r = seg(k, .62, 1); return [s * (1 - 2 * k), .125 + .05 * r * w, (.45 * r - .22 * (1 - seg(k, 0, .22))) * w]; }
  const k = ph * 2 - 1; return [s * (2 * ease(k) - 1), .125 + (.05 * (1 - k) + lift * sin(PI * min(1, k * 1.08))) * w, lerp(.75, -.22, ease(k * 1.1)) * w];
}

// ---------- Heartbreaker ----------
// Signes : main droite [place, doigts, paume, forme] ; la gauche est le miroir.
const SG = {
  cornes: [[-.21, 1.29, .41], [.72, .55, .35], [.1, .1, -1], "horn"], ve: [[-.33, 1.39, .43], [1, .12, .22], [0, .1, -1], "vee"], bas: [[-.34, 1.04, .35], [.28, -1, .3], [.15, -.2, -1], "trio"],
  vers: [[-.28, 1.32, .5], [.12, .12, 1], [.35, -1, .1], "trio"], croix: [[.13, 1.3, .37], [.55, .8, .2], [-.1, .2, -1], "horn"], croix2: [[.14, 1.23, .29], [.55, .8, .2], [-.1, .2, -1], "horn"], coeurPoing: [[.03, 1.33, .215], [1, .22, .06], [0, .05, -1], "fist"],
  repos: [[-.31, .95, .14], [.08, -1, .22], [1, 0, 0], "fist"], ouvert: [[-.6, 1.2, .3], [-.65, -.05, .75], [.1, 1, .25], "loose"], genou: [[-.225, .6, .235], [.18, -.55, .8], [0, -.85, -.5], "flat"],
  haut: [[-.4, 1.6, .24], [.12, 1, .2], [.1, -.2, 1], "horn"], coeur: [[-.036, 1.2, .37], [.5, .8, .12], [.45, -.1, -.6], "heart"], casse: [[-.5, 1.28, .33], [-.35, .9, .25], [.3, -.1, 1], "loose"],
};
// [temps, droite, gauche, tourné du buste, tête, penché]
const HB = [[0, "cornes", "repos", .22, .1, -.05], [2, "ve", "bas", -.2, -.12, .07], [5, "croix", "croix2", 0, 0, 0], [7, "repos", "repos", 0, .1, 0], [8, "repos", "cornes", -.22, -.1, .05], [10, "bas", "ve", .2, .12, -.07],
  [13, "ouvert", "ouvert", 0, .1, 0], [15, "genou", "genou", 0, 0, 0], [24, "haut", "genou", .2, .16, -.06], [28, "genou", "haut", -.2, -.16, .06], [31.6, "coeurPoing", "repos", 0, 0, 0], [34, "coeurPoing", "ouvert", .18, .1, -.05],
  [37, "vers", "bas", .24, -.1, .06], [40, "bas", "vers", -.24, .1, -.06], [41.4, "coeur", "coeur", 0, 0, 0], [45, "casse", "casse", 0, 0, 0], [47, "cornes", "repos", .12, .05, -.03], [48, "cornes", "repos", .22, .1, -.05]];
/** Coup fort du morceau : temps 2 et 5 de chaque mesure de huit (montée brève, longue retombée). */
const hbHit = b => { const m = ((b % 8) + 8) % 8; let h = 0; for (const c of [-3, 2, 5, 10]) { const d = m - c; h = max(h, d < 0 ? max(0, 1 + d / .35) : exp(-d * 1.5)); } return h; };
function hbSign(b, side, out) {
  let i = 0; while (i < HB.length - 1 && b >= HB[i + 1][0]) i++;
  const c = HB[i], a = HB[max(0, i - 1)], x = max(0, (b - c[0]) / .66), k = pop(x * x / (x + .12)), q = min(1, max(0, k)), j = side < 0 ? 1 : 2;
  let A = SG[a[j]], B = SG[c[j]]; if (side > 0) { A = mir(A); B = mir(B); }
  out.lean = lerp(a[3], c[3], k); out.look = lerp(a[4], c[4], k); out.roll = lerp(a[5], c[5], k); out.name = c[j]; out.q = q;
  return [mix3(A[0], B[0], k), mix3(A[1], B[1], q), mix3(A[2], B[2], q), q > .35 ? B[3] : A[3]];
}
const hbR = {}, hbL = {};
// ---------- Gambling!!! ----------
const GX = .35, GZ = 1.02;
const GINTRO = [[-.2, -.4, 0, .1], [.8, -.68, 0, .45], [12.5, -.68, 0, .45], [13.6, -.6, .1, .7], [16, -.68, 0, .45]];
// À chaque bout, il se retourne côté caméra (yaw = PI) et reste là, face à nous, à se ronger les ongles.
const GLOOP = [[0, -.68, 0, .45], [1.2, -.4, -.14, PI / 2], [5.2, .8, -.16, PI / 2], [6, .8, -.2, PI * .96], [7.7, .8, -.2, PI * 1.04], [8.5, .8, -.16, PI * 1.5], [12, -.35, -.16, PI * 1.5], [12.8, -.35, -.2, PI * 1.04], [14.4, -.35, -.2, PI * .96], [15.2, -.35, -.16, PI / 2], [17.4, .7, -.06, PI / 2], [18.5, .8, .02, -.7], [23.2, .8, .02, -.7], [25.2, .5, -.26, -PI], [30.4, .5, -.26, -PI], [31.6, .55, -.18, -PI * 1.5],
  [34.2, .8, -.16, -PI * 1.5], [35, .8, -.2, -PI * 1.04], [36.6, .8, -.2, -PI * .96], [37.4, .8, -.16, -PI / 2], [40.4, -.42, -.12, -PI / 2], [41.5, -.68, 0, .45], [48, -.68, 0, .45]];
/** Au salon : décalage de la scène vers la droite (le menu cache la gauche) et durée du demi-tour de départ. */
const GSHIFT = .16, GTURN = .35;
/** Mélange de gestes [poids, main droite, main gauche] : les gestes d'un même repère se fondent, sinon la main repasse par le bras au repos. */
function blendHands(list, w) {
  const out = {};
  for (const [s, j] of [["R", 1], ["L", 2]]) {
    const sum = [0, 0], acc = [null, null], best = [0, 0];
    for (const g of list) {
      if (g[0] < .001) continue; const h = g[j], q = h.at ? 1 : 0, k = g[0] / (sum[q] += g[0]), o = acc[q];
      if (!o) acc[q] = H(h.p, h.f, h.n, 1, h.curl, h.at); else { o.p = mix3(o.p, h.p, k); o.f = mix3(o.f, h.f, k); o.n = mix3(o.n, h.n, k); if (g[0] > best[q]) o.curl = h.curl; }
      best[q] = max(best[q], g[0]);
    }
    const q = sum[1] > sum[0] ? 1 : 0, all = sum[0] + sum[1]; if (all < .001) continue; const d = (sum[q] - sum[1 - q]) / all;
    acc[q].k = min(1, all) * ease(d) * w; out[s] = acc[q];
  }
  return out;
}
/** Levier : 0 en haut, 1 en bas. */
const lever = b => (b < 16 ? seg(b, 1, 2.1) * (1 - pop((b - 3.2) / .9)) : (b -= 16, max(...[42, 44, 46].map(c => .8 * seg(b, c, c + .55) * (1 - seg(b, c + .8, c + 1.35))))));
const knob = (k, leve = 0) => { const a = lerp(-.12, 1.25, k); return [GX - .56, 1 + leve + .4 * cos(a), GZ - .06 - .4 * sin(a)]; };
/** Tours du troisième rouleau : il file, ralentit jusqu'à frôler le bon symbole, puis repart. */
function reel3(b) {
  const herm = (k, a, c, va, vc) => { const k2 = k * k, k3 = k2 * k; return a * (2 * k3 - 3 * k2 + 1) + va * (k3 - 2 * k2 + k) + c * (3 * k2 - 2 * k3) + vc * (k3 - k2); }, v = 3, u = b - 16;
  if (u < 0) return b < 2 ? -40 : b < 4 ? herm((b - 2) / 2, -40, -36, 0, v * 2) : lerp(-36, 0, (b - 4) / 12);
  if (u < 18) return v * u; if (u < 22.5) return herm((u - 18) / 4.5, 54, 60.95, v * 4.5, 0); if (u < 23.2) return 60.95 + .012 * sin((u - 22.5) * 18);
  const v2 = (132 - 63.96) / 22.8; return u < 25.2 ? herm((u - 23.2) / 2, 60.95, 63.96, 0, v2 * 2) : 63.96 + v2 * (u - 25.2);
}
// ---------- MOSH ----------
const MR = 1.08, MZ = .6, MA = atan2(MR, 2 * MZ);
/** Au salon, le trajet et les sauts sont plus petits : il reste entre les deux panneaux. */
const LR = .55, LZ = .5, LA = atan2(LR, 2 * LZ);
/** Trajet de la course : un huit d'un côté, sauts sur place avec un tour complet, un huit de l'autre côté, sauts encore. */
function moshPath(u, lobby) {
  const MR0 = lobby ? LR : MR, MZ0 = lobby ? LZ : MZ, MA0 = lobby ? LA : MA;
  if (u < 0) return { x: 0, z: 0, yaw: 0, run: 0, d: 0 };
  const m = u % 16, side = u < 16 ? 1 : -1, k0 = min(1, m / 10), k = lerp(k0, ease(k0), .45), a = k * TAU, run = min(1, m / .6) * (1 - seg(m, 9.5, 10));
  if (m < 10) { const vx = cos(a) * MR0, vz = 2 * cos(2 * a) * MZ0, e = .01, kn = lerp((m + e) / 10, ease((m + e) / 10), .45), d = (kn - k) / e * TAU * hypot(vx, vz); return { x: side * MR0 * sin(a), z: MZ0 * sin(2 * a), yaw: atan2(side * vx, vz), run, d }; }
  const j = seg(m, 10, 13.2), e = seg(m, 14.6, 16); return { x: 0, z: 0, yaw: side * (MA0 * (1 - j) + TAU * j) - side * MA0 * e, run: 0, d: 0 };
}
/** Saut sur place : un bond tous les deux temps. Renvoie hauteur et appui. */
const pogo = v => { v = fract(v / 2); const q = (v - .16) / .68; return q > 0 && q < 1 ? [.34 * 4 * q * (1 - q), 0] : [0, v < .5 ? 1 - v / .16 : (v - .84) / .16]; };
const spinHand = (b, dx = 0) => { const a = b * TAU; return [-.36 + dx + .13 * cos(a), 1.93, .08 + .13 * sin(a)]; };
// ---------- SS ----------
const RUN = [[0, -.38, .19, .75], [.24, -.4, .5, 1.25], [.52, .1, .56, .55], [.78, .45, .37, -.05], [1, .36, .125, -.2]];
/** Foulée de sprint : le pied au sol file vers l'arrière en glissant, l'autre remonte haut devant. */
function sprint(ph, k) {
  ph = fract(ph); if (ph < .46) { const q = ph / .46, r = seg(q, .74, 1); return [lerp(.36, -.38, q) * k, .125 + .065 * r, .75 * r - .2 * (1 - seg(q, 0, .15))]; }
  const [z, y, a] = path((ph - .46) / .54, RUN); return [z * k, .125 + (y - .125) * k, a * k];
}

export const demandePose = {
  heartbreaker(t, V, w) {
    const b = beat("heartbreaker", t), hit = hbHit(b), R = hbSign(b, -1, hbR), L = hbSign(b, 1, hbL), low = hump(b, 14.6, 15.8, 31.2, 32.4), two = .5 - .5 * cos(b * PI), g = sin(b * PI / 2), up = 1 - low;
    const deep = low * (.5 + .5 * hit), pump = h => { h[0][1] += .025 * (two - .5) * up; return H(h[0], h[1], h[2], w, h[3]); };
    // main levée pendant les genoux : elle bat la mesure
    for (const [o, h] of [[hbR, R], [hbL, L]]) { if (o.name === "haut") h[0][1] += .09 * hit; if (o.name === "coeurPoing") { h[0][2] += .05 * (1 - hit) * up; } }
    const tap = (s, k) => .13 * max(0, s * g) * (1 - low) * k, step = s => [s * lerp(.17 + .07 * max(0, s * g), .27, low), .125 + tap(s, .35), lerp(s < 0 ? -.03 : .05, .02, low)];
    return { arms: { R: [V(-.75, -.6, .3), V(.4, .35, .85)], L: [V(.75, -.6, .3), V(-.4, .35, .85)] }, hands: { R: pump(R), L: pump(L) }, feet: { R: step(-1), L: step(1) }, feetW: w, flat: lerp(.35, .55, low),
      drop: (.045 + .035 * (1 - two) * up + .04 * hit * up + .25 * low + .035 * deep) * w, pitch: (.05 * hit * up + .4 * low) * w, sway: (.1 * g * up + hbR.lean * .3) * w, roll: (hbR.roll + .05 * g * up) * w,
      spine: [(.08 + .1 * hit) * up + (.32 + .1 * hit) * low, hbR.lean + .1 * g * low], head: [(.04 - .3 * hit) * up + (.72 - .66 * hit) * low, hbR.look + .18 * g * up + .2 * sin(b * PI / 4) * low], };
  },
  gambling(t, V, w, _bass, _hit, ch) {
    const b = beat("gambling", t), u = b - 16, intro = u < 0, K = intro ? GINTRO : GLOOP, q = intro ? b : u, [x, z, yaw] = path(q, K), [x1, z1, yaw1] = path(q - .4, K), [x2, z2, yaw2] = path(q + .4, K), d = hypot(x2 - x1, z2 - z1) / .8, m = min(1, d * 4 + abs(yaw2 - yaw1) * .5);
    const bite = intro ? 0 : hump(u, .2, 1.7, 16.1, 17.7), pray = intro ? hump(b, 9, 10.4, 14.8, 16) : hump(u, 16.7, 18.3, 22.5, 24), panic = intro ? 0 : hump(u, 22.9, 24.5, 29.8, 31.6), both = intro ? 0 : hump(u, 30, 31.6, 39.8, 41.4), pull = intro ? 1 - seg(b, 3.9, 5.3) : max(seg(u, 40.2, 41.8), t > DEMANDE_SONS.gambling.b ? 1 - seg(u, 0, 1.5) : 0), joy = intro ? hump(b, 4.2, 5.6, 9, 10.4) : 0;
    const lobby = !!ch?.isLobbyModel, tour = lobby ? seg(t, 0, GTURN) : 1, wh = lobby ? w * seg(t, GTURN * .7, GTURN * 1.7) : w;
    // regard : la machine, ou nous (la caméra est à yaw = PI) avec de brefs coups d'œil vers le rouleau fou
    const aim = (a, top) => { const r = ((a - yaw + PI * 9) % TAU) - PI; return max(-top, min(top, r)) * (1 - seg(abs(r), 1.9, 2.8)); }, nous = intro ? 0 : max(hump(u, .8, 1.8, 16.4, 17.4), hump(u, 30.6, 31.6, 39.6, 41)) * (1 - seg(sin(u * 1.05 + .6), .72, .9));
    const lv = lever(b), kn = knob(lv, ch?.emoteFx?.leve), nib = sin(t * 46) * .006, no = sin(b * PI) * panic, gaze = lerp(aim(atan2(GX - .2 - x, GZ - z), 1.15), aim(PI, .85), nous) * (1 - panic);
    const A = rest(V), geste = max(bite, both), tot = geste + pray + panic + joy + pull; // bras : moyenne des gestes en cours, sans jamais repasser par le repos entre deux
    if (tot > .001) {
      const q = seg(min(1, tot), 0, .7), to = (o, B, N, J, U, T) => { const m = i => (geste * B[i] + pray * B[i] + panic * N[i] + joy * J[i] + pull * U[i]) / tot, v = V(m(0), m(1), m(2)); if (T) v.x *= -1; o.lerp(v, q).normalize(); };
      for (const [o, T] of [[A.R, 0], [A.L, 1]]) { to(o[0], [-.55, -.8, .3], [-1, .15, .25], [-.7, .2, .5], T ? [-.5, -.2, .6] : [-.4, -.8, .3], T); to(o[1], [.35, .75, .5], [.45, .85, -.2], [.1, 1, .1], T ? [.1, .1, 1] : [.2, .5, .85], T); }
    }
    const S = s => { const [fz, fy, fa] = stride(u / 2 + (s > 0 ? .5 : 0), min(.24, d / 2), .06 + .05 * min(1, d * 3), m); return { p: [s * lerp(.15, .085, m), lerp(.125, fy, m), lerp(s < 0 ? -.03 : .05, fz, m)], a: fa * m }; }, fr = S(-1), fl = S(1);
    // la main serre la boule du levier (repère de la scène, ramené au personnage)
    const c = cos(yaw), s = sin(yaw), lx = kn[0] - x, lz = kn[2] - z, grab = [lx * c - lz * s, kn[1] + .015, lx * s + lz * c], G = [];
    if (pull > .001) G.push([pull, H([-.27, 1.12 + .06 * abs(sin(b * PI / 2)), .3], [.2, .5, .85], [.8, 0, -.5], 1, "fist"), H(grab, [-.12, .25 - .5 * lv, 1], [-.25, -1, -.1], 1, "bar")]);
    if (joy > .001) { const y = 1.52 + .07 * abs(sin(b * PI)); G.push([joy, H([-.3, y, .26], [.1, 1, .12], [.6, 0, -1], 1, "fist"), H([.3, y, .26], [-.1, 1, .12], [-.6, 0, -1], 1, "fist")]); }
    if (pray > .001) { const y = 1.27 + .02 * sin(t * 26) * pray; G.push([pray, H([-.021, y, .37], [.06, .93, .34], [1, 0, 0], 1, "flat"), H([.021, y, .37], [-.06, .93, .34], [-1, 0, 0], 1, "flat")]); }
    if (panic > .001) G.push([panic, H([-.135, .16, .03], [.5, .62, -.5], [.95, -.35, .1], 1, "claw", "head"), H([.135, .16, .03], [-.5, .62, -.5], [-.95, -.35, .1], 1, "claw", "head")]);
    if (both > .001) G.push([both, H([-.055, -.075 + nib, .165], [.38, .85, -.12], [.35, .1, -1], 1, "loose", "head"), H([.055, -.075 - nib, .165], [-.38, .85, -.12], [-.35, .1, -1], 1, "loose", "head")]);
    if (bite > .001) G.push([bite, H([-.04, -.075 + nib, .165], [.3, .88, -.12], [.3, .1, -1], 1, "loose", "head"), H([-.1, 1.09, .25], [-1, .12, .15], [0, .75, -.5], 1, "loose")]);
    const crouch = intro ? 0 : hump(u, 17.6, 18.6, 22.6, 23.6), hop = joy * .07 * abs(sin(b * PI));
    return stage({ arms: A, hands: blendHands(G, wh), feet: { R: fr.p, L: fl.p }, toe: { R: fr.a, L: fl.a }, feetW: w, flat: .3 * (1 - m), drop: (.03 + .06 * crouch + .05 * lv + .02 * m) * w, pitch: (.05 * m + .1 * crouch + .1 * lv) * w, bob: .018 * cos(u * TAU) * m * w,
      roll: .03 * sin(u * PI) * m, spine: [.12 * bite + .16 * both + .2 * crouch - .14 * panic + .12 * lv, .25 * gaze + .16 * lv + .12 * no], head: [-.1 * (bite + both) + .05 * crouch + .2 * panic - .06 * joy, .7 * gaze + .5 * no] }, lobby ? tour * (GSHIFT - x) : x, lobby ? -tour * z : z, yaw + (lobby ? PI * tour : 0), hop); // au salon, la caméra est devant : toute la scène se retourne
  },
  mosh(t, V, w, _bass, _hit, ch) {
    const lobby = !!ch?.isLobbyModel, b = beat("mosh", t), u = b - 8, go = u >= 0, p = moshPath(u, lobby), m = go ? u % 16 : 0, j = go ? seg(m, 9.6, 10.2) * (1 - seg(m, 15.4, 16)) : 0, [jh, land] = go ? pogo(m) : [0, 0], h = jh * j * (lobby ? .6 : 1), f = abs(sin(u * PI)), hop = go ? p.run * (.03 + .1 * f) + h : 0, kq = fract(b + .14), kick = kq < .14 ? kq / .14 : exp(-(kq - .14) * 3.2), hold = !go ? 0 : hump(m, 10.4, 11.2, 13.35, 14);
    const S = s => { const [fz, fy, fa] = stride(u / 2 + (s > 0 ? .5 : 0), min(.33, p.d / 2), .24, 1), tuck = s * sin(floor(m / 2) * PI + .5 * PI) > 0 ? .2 : .06; return { p: [s * lerp(.2, .1, p.run), lerp(.125 + tuck * h * 3, fy, p.run), lerp(s * .05 - .35 * tuck * h * 3, fz, p.run)], a: lerp(.6 * min(1, h * 6), fa, p.run) }; }, fr = S(-1), fl = S(1);
    if (!go) { // le tee-shirt passe par-dessus la tête, il l'arrache, puis il charge le premier saut
      const lift = seg(b, .6, 3.2), whip = seg(b, 3.4, 4.4), load = hump(b, 5.8, 7, 7.3, 8), y = lerp(1.0, 1.86, lift), z = .2 + .17 * sin(lift * PI), a = b * PI, R = mix3([.09 * (1 - lift) - .1 * lift, y, z], [-.42 + .1 * sin(a), 1.32 - .3 * load, .3], whip), L = mix3([-.09 * (1 - lift) + .1 * lift, y - .02, z + .03 * (1 - lift)], [.36, 1.55 + .12 * kick - .5 * load, .26], whip);
      return stage({ arms: { R: [V(-.7, .2 * lift - .2, .5), V(.3, .8 * lift, .6)], L: [V(.7, .2 * lift - .2, .5), V(-.3, .8 * lift, .6)] }, hands: { R: H(R, mix3([.35, -.4 + 1.3 * lift, .5], [0, .5, 1], whip), [.5, -.1, -.8], w, "fist"), L: H(L, mix3([-.35, -.4 + 1.3 * lift, .5], [-.1, 1, .2], whip), mix3([-.5, -.1, -.8], [-.2, 0, 1], whip), w, whip > .5 ? "horn" : "fist") }, feet: { R: [-.2, .125, -.03], L: [.2, .125, .05] }, feetW: w, flat: .45,
        drop: (.04 + .05 * kick * whip + .2 * load) * w, pitch: .16 * load * w, sway: .1 * sin(a / 2) * whip * w, spine: [-.14 * hump(b, 1.5, 2.6, 3.4, 4) + .1 * whip * kick + .16 * load, .15 * sin(a / 2) * whip], head: [.16 * lift * (1 - whip) - .3 * kick * whip, 0] }, 0, 0, (lobby ? LA : MA) * seg(b, 6.6, 8));
    }
    const wind = hold * seg(m, 12.4, 13), thr = hump(m, 13, 13.25, 13.5, 14.1), Lp = mix3(mix3([.34, 1.62 + .14 * kick, .2], [.42, 1.66, -.16], wind), [.14, 1.46, .56], thr), beer = m > 10.7 && m < 13.22, first = t < DEMANDE_SONS.mosh.b ? 1 - seg(u, 0, 1.1) : 0;
    return stage({ arms: { R: [V(-.55, .75, .2), V(.1, 1, .05)], L: [V(.65, .6, .25), V(-.1, 1, .1)] }, hands: { R: H(mix3(spinHand(b), [-.42, 1.32, .3], first), [.1, 1, .05], [cos(b * TAU), 0, sin(b * TAU)], w, "fist"), L: H(Lp, mix3([-.05, 1, .15], [-.1, .35, 1], thr), mix3([-.3, 0, 1], [0, -1, .3], thr), w, beer ? "hold" : "horn") }, feet: { R: fr.p, L: fl.p }, toe: { R: fr.a, L: fl.a }, feetW: w, flat: .3 * (1 - p.run),
      drop: (.05 * p.run + .15 * land * j + (.04 + .05 * kick) * first) * w, pitch: (.13 * p.run + .08 * land * j - .06 * j * min(1, h * 5)) * w, roll: .08 * sin(u * PI) * p.run, sway: 0, spine: [.06 + .1 * kick, .2 * sin(u * PI) * p.run - .35 * wind + .3 * thr], head: [.16 - .4 * kick * (1 - thr), .16 * sin(b * PI / 2)] }, p.x, p.z, p.yaw, hop);
  },
  ss(t, V, w) {
    const b = beat("ss", t), u = b - 8, go = u >= 0, m = go ? u % 32 : 0, boost = go ? hump(m, 11.5, 12.4, 15.6, 16.5) : 0, glide = go ? hump(m, 28.9, 29.5, 31.1, 31.8) : 0, weave = go ? hump(m, 16.5, 17.5, 23.5, 24.5) * sin((m - 17) * PI / 3.5) : 0, fist = go ? hump(m, 25, 25.4, 27.7, 28.2) : 0, r = 1 - glide;
    if (!go) { // il se prépare : épaules, regard, départ, puis les pieds patinent
      const set = seg(b, 2.4, 3.6), rev = seg(b, 4.6, 7.6), n = sin(b * PI) * (1 - set), ph = b / 2, k = lerp(.45, 1, seg(b, 6.6, 8)) * rev, R = sprint(ph, k), L = sprint(ph + .5, k), sw = sin(ph * TAU) * rev;
      return { arms: { R: [V(-.5, -.7, -.5), V(.1, -.1, 1)], L: [V(.5, -.7, -.4), V(-.1, 0, 1)] }, hands: { R: H(mix3([-.29, .98 + .03 * n, .16], [-.25, 1.1 + .05 * sw, .02 - .2 * sw], set), [.1, -.35 + .3 * set, 1], [1, 0, 0], w, "fist"), L: H(mix3([.29, .98 - .03 * n, .16], [.21, 1.27 - .06 * sw, .3 + .14 * sw], set), [-.15, -.35 + .8 * set, 1], [-1, 0, 0], w, "fist") },
        feet: { R: [-.12, lerp(.125, R[1], rev), lerp(-.03 - .3 * set, R[0], rev)], L: [.12, lerp(.125, L[1], rev), lerp(.05 + .14 * set, L[0], rev)] }, toe: { R: lerp(.45 * set, R[2], rev) * set, L: L[2] * rev }, feetW: w, flat: .15, drop: (.03 + .12 * set) * w, pitch: .24 * set * w, spine: [.05 + .1 * set, .16 * n], head: [.24 * set - .14 * (1 - seg(b, 1.4, 2.4)), .2 * n], roll: .05 * n };
    }
    const first = t < DEMANDE_SONS.ss.b ? 1 - seg(u, 0, 1.6) : 0, ph = u / 2 + seg(m, 11.5, 16.5), a = ph * TAU, k = 1 + .08 * boost, F = s => { const [z, y, q] = sprint(ph + (s > 0 ? .5 : 0), k), far = s < 0 ? .3 : -.26; return { p: [s * (.085 + .07 * glide) + .05 * weave * r, lerp(y, .125, glide), lerp(z, far, glide)], a: q * r }; }, fr = F(-1), fl = F(1);
    const arm = s => { const q = .5 - .5 * s * cos(a) * -1, e = ease(q); let p = mix3([s * .3, 1.04, -.25], [s * .17, 1.33, .44], e), f = mix3([-s * .05, -.35, 1], [-s * .3, .85, .55], e), low = sin(e * PI); p[1] -= .2 * low; p[0] += s * .06 * low; if (glide) { p = mix3(p, s < 0 ? [-.5, 1.18, .28] : [.5, 1.22, -.2], glide); f = mix3(f, [s * .6, -.1, .8], glide); } if (fist && s < 0) { const y = max(0, sin((m - 25) * PI)); p = mix3(p, [-.25, 1.6 + .3 * y, .22], fist); f = mix3(f, [.05, 1, .05], fist); } if (first) p = mix3(p, s < 0 ? [-.25, 1.1, .02] : [.21, 1.27, .3], first); return H(p, f, [-s, 0, fist && s < 0 ? -.4 * fist : 0], w, glide > .5 ? "flat" : "fist"); };
    const P = { arms: { R: [V(-.4, -.6, -.6 * cos(a)), V(.12, .4, .8)], L: [V(.4, -.6, .6 * cos(a)), V(-.12, .4, .8)] }, hands: { R: arm(-1), L: arm(1) }, feet: { R: fr.p, L: fl.p }, toe: { R: fr.a, L: fl.a }, feetW: w, flat: .1 + .15 * glide, pitch: (.2 * r + .07 * boost - .16 * glide) * w, drop: (.05 + .1 * first + .05 * boost + .17 * glide) * w, bob: .045 * cos(a * 2 + .6) * r * w * (1 - first),
      roll: (.03 * sin(a) * r + .13 * weave) * w, sway: .05 * cos(a) * r * w, spine: [.06 * r + .08 * boost - .05 * glide, -.24 * cos(a) * r], head: [.2 * r + .08 * boost - .02, .16 * cos(a) * r - .2 * weave] };
    const x = .3 * weave; P.move = [x, 0]; for (const o of [P.hands, P.feet]) for (const s in o) (o[s].p || o[s])[0] += x; return P;
  },
};
export const DEMANDE_FACES = {
  heartbreaker: t => { const b = beat("heartbreaker", t); return b > 15 && b < 31 ? "hype" : b > 41 && b < 45 ? "happy" : b >= 45 ? "fierce" : "cool"; },
  gambling: t => { const b = beat("gambling", t), u = b - 16; return u < 0 ? (b < 4 ? "happy" : b < 9.5 ? "joy" : b < 13 ? "awe" : "unsure") : u < 17 ? "scared" : u < 23.3 ? "awe" : u < 31 ? "sad" : u < 41 ? "scared" : "fierce"; },
  mosh: t => (beat("mosh", t) < 3 ? "effort" : beat("mosh", t) % 8 < 4 ? "hype" : "joy"), ss: t => { const u = beat("ss", t) - 8; return u > 0 && u % 32 > 25.1 && u % 32 < 26.1 ? "hype" : "fierce"; },
};

// ---------- Décors ----------
const C = new THREE.Color(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), M1 = new THREE.Matrix4(), S1 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: .4, ...o });
const texture = (w, h, draw) => { let tex = null; return () => { if (!tex) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; } return tex; }; };
/** Fusionne des volumes [géométrie, couleur, x, y, z] en un seul maillage coloré. */
function weld(list, mat) {
  const gs = list.map(([g, col, x = 0, y = 0, z = 0]) => { const q = g.index ? g.toNonIndexed() : g; q.translate(x, y, z); C.set(col); const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.toArray(a, i * 3); q.setAttribute("color", new THREE.BufferAttribute(a, 3)); return q; });
  mat.vertexColors = true; const m = new THREE.Mesh(mergeGeometries(gs, false), mat); m.castShadow = true; return m;
}
const box = (w, h, d, r = .03) => new RoundedBoxGeometry(w, h, d, 3, r);
const headAt = (c, x, y, z, out) => { const h = c.bones?.Head; if (!h) return false; const k = 1 / (h.getWorldScale(S1).x || 1); out.set(x * k, y * k, z * k); h.localToWorld(out); c.root.worldToLocal(out); return true; };

const SYMB = 8;
/** Bande des symboles : nette à gauche, étirée par la vitesse à droite. */
const reelTex = texture(512, 2048, (x, W, Hh) => {
  const c = Hh / SYMB, half = W / 2, draw = [
    () => { x.font = "900 215px Arial Black, Impact, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 26; x.strokeStyle = "#7a0a22"; x.strokeText("7", 0, 12); x.fillStyle = "#ff2745"; x.fillText("7", 0, 12); x.lineWidth = 7; x.strokeStyle = "#ffd76a"; x.strokeText("7", 0, 12); },
    () => { for (const [a, b] of [[-40, 38], [44, 50]]) { x.strokeStyle = "#2f8f3c"; x.lineWidth = 10; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(0, -40, 24, -84); x.stroke(); x.fillStyle = "#e4163d"; x.beginPath(); x.arc(a, b, 42, 0, TAU); x.fill(); x.fillStyle = "#ff9db0"; x.beginPath(); x.arc(a - 14, b - 14, 11, 0, TAU); x.fill(); } },
    () => { x.fillStyle = "#ffb21c"; x.strokeStyle = "#a35600"; x.lineWidth = 10; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, r = i % 2 ? 42 : 96; x.lineTo(cos(a) * r, sin(a) * r); } x.closePath(); x.stroke(); x.fill(); },
    () => { x.fillStyle = "#35c8ff"; x.strokeStyle = "#0a4f86"; x.lineWidth = 9; x.beginPath(); x.moveTo(-84, -24); x.lineTo(-46, -70); x.lineTo(46, -70); x.lineTo(84, -24); x.lineTo(0, 84); x.closePath(); x.stroke(); x.fill(); x.fillStyle = "#d8f7ff"; x.beginPath(); x.moveTo(-46, -70); x.lineTo(0, -24); x.lineTo(46, -70); x.fill(); },
    () => { x.fillStyle = "#ffc629"; x.strokeStyle = "#8f4a00"; x.lineWidth = 9; x.beginPath(); x.moveTo(-78, 54); x.quadraticCurveTo(-50, 30, -48, -14); x.quadraticCurveTo(-42, -76, 0, -78); x.quadraticCurveTo(42, -76, 48, -14); x.quadraticCurveTo(50, 30, 78, 54); x.closePath(); x.stroke(); x.fill(); x.beginPath(); x.arc(0, 68, 16, 0, TAU); x.fillStyle = "#8f4a00"; x.fill(); },
    () => { x.fillStyle = "#ff5fae"; x.strokeStyle = "#8a1054"; x.lineWidth = 10; x.beginPath(); x.moveTo(0, 74); x.bezierCurveTo(-120, -10, -74, -96, 0, -40); x.bezierCurveTo(74, -96, 120, -10, 0, 74); x.stroke(); x.fill(); },
    () => { x.fillStyle = "#37b85a"; x.strokeStyle = "#0e5a26"; x.lineWidth = 8; for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * PI / 2); x.beginPath(); x.ellipse(0, -46, 36, 44, 0, 0, TAU); x.stroke(); x.fill(); x.restore(); } },
    () => { for (let i = 0; i < 3; i++) { x.fillStyle = "#1b1b24"; x.fillRect(-92, -70 + i * 50, 184, 40); x.fillStyle = "#ffd76a"; x.font = "900 34px Arial Black, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("BAR", 0, -49 + i * 50); } }];
  const g = x.createLinearGradient(0, 0, half, 0); g.addColorStop(0, "#d9cfc2"); g.addColorStop(.12, "#fffaf0"); g.addColorStop(.88, "#fffaf0"); g.addColorStop(1, "#d9cfc2"); x.fillStyle = g; x.fillRect(0, 0, half, Hh); x.save(); x.translate(half, 0); x.fillRect(0, 0, half, Hh); x.restore();
  x.fillStyle = "#e6dccb"; for (let i = 0; i < SYMB; i++) x.fillRect(0, i * c - 2, half, 4);
  const at = (i, y, X, a, sy = 1) => { x.save(); x.globalAlpha = a; x.translate(X, y); x.scale(.92, .92 * sy); draw[i](); x.restore(); };
  for (let i = 0; i < SYMB; i++) at(i, (i + .5) * c, half / 2, 1);
  x.save(); x.beginPath(); x.rect(half, 0, half, Hh); x.clip(); for (let i = -1; i <= SYMB; i++) for (let k = -7; k <= 7; k++) at((i + SYMB) % SYMB, (i + .5 + k * .075) * c, half * 1.5, .085); x.restore();
});
const signTex = texture(1024, 384, (x, W, Hh) => { const g = x.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, "#5c0a4a"); g.addColorStop(1, "#c3134f"); x.fillStyle = g; x.fillRect(0, 0, W, Hh); x.globalAlpha = .22; x.fillStyle = "#ffcf6a"; for (let i = 0; i < 24; i += 2) { x.beginPath(); x.moveTo(W / 2, Hh * .55); x.arc(W / 2, Hh * .55, W, i / 24 * TAU, (i + 1) / 24 * TAU); x.fill(); } x.globalAlpha = 1;
  x.font = "900 176px Arial Black, Impact, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 40; x.strokeStyle = "#3a0426"; x.strokeText("JACKPOT", W / 2, Hh * .54, W * .84); const f = x.createLinearGradient(0, 100, 0, 290); f.addColorStop(0, "#fff6cf"); f.addColorStop(.5, "#ffd046"); f.addColorStop(1, "#ff8a1f"); x.fillStyle = f; x.fillText("JACKPOT", W / 2, Hh * .54, W * .84); });
/** Le t-shirt : corail, col et bords de manches crème, éclair au milieu. */
const teeTex = texture(384, 384, x => {
  const S0 = 1.5, line = (P, c) => { x.beginPath(); for (const p of P) x.lineTo(p[0] * S0, p[1] * S0); if (c) x.closePath(); }, body = [[92, 12], [64, 20], [4, 82], [40, 122], [62, 104], [60, 250], [196, 250], [194, 104], [216, 122], [252, 82], [192, 20], [164, 12]];
  x.lineJoin = x.lineCap = "round"; x.fillStyle = "#ff4a5f"; line(body); x.quadraticCurveTo(128 * S0, 62 * S0, 92 * S0, 12 * S0); x.closePath(); x.fill(); x.save(); x.clip();
  x.strokeStyle = "rgba(150,16,48,.35)"; x.lineWidth = 5; for (const s of [[[62, 26], [62, 110]], [[194, 26], [194, 110]], [[84, 190], [78, 250]], [[172, 180], [180, 250]], [[60, 120], [86, 146]], [[196, 120], [172, 142]]]) { line(s); x.stroke(); }
  x.strokeStyle = "#fff3dc"; x.lineWidth = 17; line([[4, 82], [40, 122]]); x.stroke(); line([[252, 82], [216, 122]]); x.stroke(); x.lineWidth = 9; line([[60, 246], [196, 246]]); x.stroke(); x.lineWidth = 20; x.beginPath(); x.moveTo(92 * S0, 12 * S0); x.quadraticCurveTo(128 * S0, 62 * S0, 164 * S0, 12 * S0); x.stroke(); x.restore();
  x.fillStyle = "#fff3dc"; line([[142, 96], [100, 160], [126, 160], [114, 214], [160, 144], [134, 144]], 1); x.fill();
});
const BULBS = 34, NEON = [0xff2f7d, 0x22d3ff, 0xffd12e, 0x7d4dff, 0x3dff8f, 0xff7a1f];

/** Formes de la machine à sous, soudées une seule fois puis gardées : les refaire à chaque emote figeait l'image 15 à 35 ms. */
const W = .94; let machine = null;
export function machineForms() {
  if (machine) return machine;
  const red = 0xb3123f, dark = 0x3a0a30, gold = 0xffc24a, geo = list => weld(list, new THREE.MeshBasicMaterial()).geometry;
  const caisse = geo([[box(W, .66, .56), red, 0, .33, 0], [box(W + .06, .05, .62, .02), dark, 0, .025, 0], [box(W + .04, .1, .7, .035), dark, 0, .72, .07], [box(W, .78, .46), red, 0, 1.15, 0], [box(.98, .36, .3, .05), dark, 0, 1.7, 0], [box(.7, .3, .02, .008), 0x1a0614, 0, .4, .275], [box(.74, .56, .03, .012), dark, 0, 1.15, -.23], [box(.74, .44, .03, .012), dark, 0, .37, -.28]]);
  const T = (w, h, x, y, z, d = .035) => [box(w, h, d, .01), gold, x, y, z];
  const trims = [T(.84, .05, 0, 1.4, .26, .16), T(.84, .05, 0, .95, .26, .16), T(.05, .5, -.4, 1.175, .26, .16), T(.05, .5, .4, 1.175, .26, .16), T(.028, .42, -.128, 1.175, .27, .13), T(.028, .42, .128, 1.175, .27, .13), T(.74, .022, 0, .555, .285), T(.74, .022, 0, .245, .285), T(.022, .33, -.36, .4, .285), T(.022, .33, .36, .4, .285), T(W + .02, .02, 0, .772, .42), T(W + .02, .025, 0, 1.53, .23)];
  trims.push([box(.52, .09, .2, .03), 0xe8ecf4, 0, .11, .33], [box(.52, .06, .02, .008), gold, 0, .175, .425], [new THREE.CylinderGeometry(.05, .05, .1, 16).rotateZ(PI / 2), 0xe8ecf4, W / 2 + .04, 1, .06]);
  for (let i = 0; i < 22; i++) trims.push([new THREE.CylinderGeometry(.026, .026, .008, 12).rotateX((seed(i) - .5) * 1.4).rotateZ((seed(i + 9) - .5)), gold, (seed(i + 20) - .5) * .4, .16 + .035 * seed(i + 40), .345 + (seed(i + 60) - .5) * .13]);
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + PI / 2, r = i % 2 ? .055 : .125; star[i ? "lineTo" : "moveTo"](cos(a) * r, sin(a) * r); } trims.push([new THREE.ExtrudeGeometry(star, { depth: .03, bevelEnabled: true, bevelThickness: .014, bevelSize: .012, bevelSegments: 2 }), gold, 0, 0, -.015]);
  const top = trims.pop();
  // dos de la machine : ce que voient les joueurs d'en face
  const dos = new THREE.ExtrudeGeometry(star, { depth: .03, bevelEnabled: true, bevelThickness: .014, bevelSize: .012, bevelSegments: 2 }).scale(1.75, 1.75, 1).rotateY(PI); trims.push([dos, gold, 0, 1.15, -.245]);
  for (const s of [-1, 1]) trims.push(T(.78, .025, 0, 1.15 + s * .285, -.24), T(.025, .59, s * .38, 1.15, -.24), T(.78, .025, 0, .37 + s * .225, -.29), T(.025, .47, s * .38, .37, -.29));
  for (let i = 0; i < 5; i++) trims.push(T(.5, .028, 0, .25 + i * .06, -.29));
  return machine = { caisse, trims: geo(trims), star: geo([top]) };
}
/** Les deux images de la machine (7 Mo) : 15 ms d'image figée à la première emote. Une fois envoyées, elles restaient déjà pour toujours. */
export const machineImages = () => [reelTex(), signTex()];
/** Machine à sous, façade vers +Z. */
function slotMachine() {
  const g = new THREE.Group(), S = machineForms(), piece = (geo, o) => { const m = new THREE.Mesh(geo, std({ vertexColors: true, ...o })); m.castShadow = true; return m; };
  g.add(piece(S.caisse, { roughness: .26, metalness: .15 }), piece(S.trims, { roughness: .22, metalness: .85 })); g.star = piece(S.star, { roughness: .22, metalness: .7, emissive: 0x6a3c00 }); g.star.position.set(0, 1.985, -.005); g.add(g.star);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(.9, .29), new THREE.MeshBasicMaterial({ map: signTex(), toneMapped: false })); sign.position.set(0, 1.7, .152); g.add(sign); g.sign = sign.material; const verso = new THREE.Mesh(sign.geometry, sign.material); verso.position.set(0, 1.7, -.152); verso.rotation.y = PI; g.add(verso);
  const belly = new THREE.Mesh(new THREE.PlaneGeometry(.69, .29), new THREE.MeshBasicMaterial({ map: signTex() })); belly.position.set(0, .4, .287); g.add(belly);
  // rouleaux : le cylindre dépasse de la façade, le cadre doré le découpe
  const reelMat = std({ map: reelTex(), roughness: .35, emissive: 0xffffff, emissiveMap: reelTex(), emissiveIntensity: .32 }), reelGeo = blur => { const q = new THREE.CylinderGeometry(.205, .205, .228, 40, 1, true).rotateZ(PI / 2), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (1 - uv.getY(i)) * .5 + blur * .5, uv.getX(i)); return q; };
  const sharp = reelGeo(0), blurred = reelGeo(1); g.reels = [-.256, 0, .256].map(x => { const m = new THREE.Mesh(sharp, reelMat); m.position.set(x, 1.175, .125); g.add(m); return m; });
  g.spin = (i, turns, fast) => { const m = g.reels[i]; m.rotation.x = g.zero + turns * TAU; m.geometry = fast ? blurred : sharp; };
  g.zero = -PI / SYMB; g.pay = new THREE.Mesh(new THREE.BoxGeometry(.8, .007, .004), new THREE.MeshBasicMaterial({ color: 0xff2745 })); g.pay.position.set(0, 1.175, .345); g.add(g.pay);
  g.keys = inst(g, new THREE.CylinderGeometry(.05, .055, .03, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }), 3); for (let i = 0; i < 3; i++) put(g.keys, i, (i - 1) * .2, .785, .27, 1);
  g.bulbs = inst(g, new THREE.SphereGeometry(.017, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), BULBS); for (let i = 0; i < BULBS; i++) { const q = i / BULBS * 2.5, x = q < .97 ? -.465 + q * .96 : q < 1.25 ? .465 : q < 2.22 ? .465 - (q - 1.25) * .96 : -.465, y = q < .97 ? 1.855 : q < 1.25 ? 1.855 - (q - .97) * 1.107 : q < 2.22 ? 1.545 : 1.545 + (q - 2.22) * 1.107; put(g.bulbs, i, x, y, .155, 1); g.bulbs.setColorAt(i, C.set(0xffffff)); }
  const arm = g.arm = new THREE.Group(); arm.position.set(W / 2 + .09, 1, .06); g.add(arm); add(arm, new THREE.CylinderGeometry(.014, .018, .36, 12), std({ color: 0xe8ecf4, metalness: .9, roughness: .2 }), 0, .19, 0); add(arm, new THREE.SphereGeometry(.05, 20, 14), std({ color: 0xff2745, roughness: .18 }), 0, .4, 0);
  g.extra = [sharp, blurred]; return g;
}

/** Cœur coupé en deux par une fêlure : une moitié (s = -1 ou 1). */
function halfHeart(s) {
  const p = new THREE.Shape(), cr = [[0, .55], [.13, .3], [-.12, .08], [.12, -.2], [-.05, -.48], [0, -.86]]; p.moveTo(cr[0][0], cr[0][1]); p.bezierCurveTo(s * .25, .98, s * 1.05, .92, s * .98, .3); p.bezierCurveTo(s * .92, -.18, s * .4, -.5, 0, -.86); for (let i = 4; i >= 0; i--) p.lineTo(...cr[i]);
  return new THREE.ExtrudeGeometry(p, { depth: .26, bevelEnabled: true, bevelThickness: .1, bevelSize: .08, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -.13);
}
const fadeCone = () => { const g = new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -.5, 0), p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) a.set([1, 1, 1, p.getY(i) > -.5 ? .42 : 0], i * 4); g.setAttribute("color", new THREE.BufferAttribute(a, 4)); return g; };
/** Faisceau : opaque au cœur, fondu sur les bords selon l'angle de vue. */
export const beamMat = () => { const m = glowMat(); m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBn; varying vec3 vBv;").replace("#include <project_vertex>", "#include <project_vertex>\nmat3 bim = mat3(instanceMatrix); vBn = mat3(modelViewMatrix) * (bim * (normal / vec3(dot(bim[0], bim[0]), dot(bim[1], bim[1]), dot(bim[2], bim[2])))); vBv = -mvPosition.xyz;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vBn; varying vec3 vBv;").replace("#include <color_fragment>", "#include <color_fragment>\nfloat bk = abs(dot(normalize(vBn), normalize(vBv))); diffuseColor.a *= bk * bk;"); }; return m; };
const fadeDisc = () => { const g = new THREE.CircleGeometry(1, 28).rotateX(-PI / 2), p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) a.set([1, 1, 1, hypot(p.getX(i), p.getZ(i)) < .5 ? .8 : 0], i * 4); g.setAttribute("color", new THREE.BufferAttribute(a, 4)); return g; };
export const glowMat = o => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...o });
/** Le même rond, assez fin pour épouser une marche. */
const fadeFin = () => { const g = anneau(0, 1, 32, 6), p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) a.set([1, 1, 1, .8 * max(0, 1 - hypot(p.getX(i), p.getZ(i)))], i * 4); g.setAttribute("color", new THREE.BufferAttribute(a, 4)); return g; };
/** Bouteille sans marque : verre teinté, col et capsule. */
const bottleGeo = () => lathe([[0, 0], [.036, 0], [.04, .01], [.04, .135], [.035, .158], [.0165, .196], [.0145, .27], [.018, .274], [.018, .286], [0, .286]], 16);
/** Étiquette crème, bande de couleur et capsule dorée, posées sur la bouteille. */
const labelGeo = () => { const L = [[new THREE.CylinderGeometry(.0412, .0412, .074, 18, 1, true), 0xfff3dc, .078], [new THREE.CylinderGeometry(.0417, .0417, .016, 18, 1, true), 0xd8404f, .078], [new THREE.CylinderGeometry(.0175, .019, .03, 12), 0xe9b64a, .278], [new THREE.CylinderGeometry(.0172, .0195, .03, 12, 1, true), 0xfff3dc, .215]]; const g = weld(L.map(([q, col, y]) => [q, col, 0, y, 0]), std()); g.material.dispose(); return g.geometry; };
// [départ (s dans la boucle), d'où, vers où, durée, sommet] ; les deux premières partent de sa main gauche
const FLY = [[4.96, null, [1.2, 1.9], .85, 1.5], [10.96, null, [-1.3, 1.8], .85, 1.5], [.5, [-2.6, 1.2, -.6], [1.7, 1.1], 1.15, 1.7], [2, [2.6, 1, .9], [-1.6, -1.0], 1.1, 1.5], [3.4, [-.8, 1.1, -2.6], [-1.9, 1.0], 1, 1.6], [6.4, [2.5, 1.1, -1], [-1.0, 1.7], 1.15, 1.8], [7.9, [-2.6, 1, .7], [1.8, -.7], 1.1, 1.5], [9.4, [.9, 1.1, -2.6], [1.6, 1.3], 1.05, 1.7]];
const SHARD = 9, CONF = 64;

export const demandeEffects = {
  heartbreaker(c) {
    const g = new THREE.Group(); c.root.add(g); const mat = std({ color: 0xff2f63, roughness: .16, metalness: .05, emissive: 0xc0002f, emissiveIntensity: .35 }), A = add(g, halfHeart(-1), mat), B = add(g, halfHeart(1), mat), bits = inst(g, new THREE.OctahedronGeometry(1), std({ color: 0xff6f95, emissive: 0xff2f63, emissiveIntensity: .5 }), 16); g.visible = false;
    return { update() {}, rig(t) { // le cœur gonfle entre ses mains, puis se casse net sur le coup fort
      const b = beat("heartbreaker", t); g.visible = b > 41.5 && b < 47.6; if (!g.visible) return; const e = max(0, b - 45), s = .062 * pop((b - 41.6) / .8) * (1 + .1 * exp(-fract(b - 1) * 3) * (e ? 0 : 1)) * (1 - seg(b, 46.7, 47.5)), y = 1.17;
      for (const [m, d] of [[A, -1], [B, 1]]) { m.position.set(d * (.02 * min(1, e * 8) + .38 * e), y + .05 * e - .1 * e * e, .46 + .08 * min(1, e * 3)); m.rotation.set(.3 * e, -.15 * d * e, -d * .75 * e); m.scale.setScalar(max(.001, s)); }
      bits.visible = e > 0 && e < 1.9; if (bits.visible) { for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .06 + e * (.22 + .2 * seed(i)); put(bits, i, cos(a) * r, y + sin(a) * r * .8 - .12 * e * e, .46 + .1 * seed(i + 5) * e, .013 * (1 - e / 1.9), e * 5 + i, i, 0); } bits.instanceMatrix.needsUpdate = true; } }, dispose() { free(g); } };
  },
  gambling(c) {
    const g = new THREE.Group(), m = slotMachine(), lobby = !!c.isLobbyModel; c.root.add(g); if (lobby) { g.rotation.y = PI; g.position.x = GSHIFT; } g.add(m); m.position.set(GX, 0, GZ); m.rotation.y = PI;
    const drops = inst(g, lathe([[0, -.5], [.3, -.42], [.42, -.15], [.3, .2], [.1, .6], [0, .95]], 12), std({ color: 0x35b4ff, roughness: .08, emissive: 0x0f7fe0, emissiveIntensity: .5 }), 17); const p = new THREE.Vector3(); let last = -1;
    // le troisième rouleau chauffe : étincelles et fumée tous les huit temps
    const sparks = inst(m, new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: 0xffd23c, toneMapped: false }), 16), smoke = inst(m, new THREE.IcosahedronGeometry(1, 2), std({ color: 0xf3e9f2, roughness: 1, transparent: true, opacity: .75, depthWrite: false }), 7); sparks.castShadow = smoke.castShadow = false;
    // posée sur le sol qu'on voit : le levier monte avec elle, la main le suit (leve)
    const moi = { leve: 0 }, sol = suitSol(c, () => { moi.leve = socle(c, GX, GZ, .5, .31); });
    return Object.assign(moi, { update() {}, rig(t) {
      sol(t); const b = beat("gambling", t), u = b - 16, s = pop((lobby ? t - GTURN * .7 : t) / .45), stop = (T, i) => { if (b < 2) return [0, 0]; const r = T - b; return r > 0 ? [-r * 2.75, r > .45 && b > 2.35] : [.035 * exp(r * 3) * sin(-r * 9), 0]; };
      m.scale.set(s, s, s); m.arm.rotation.x = lerp(-.12, 1.25, lever(b)); const a = stop(5), q = stop(9), r3 = reel3(b), v3 = abs(reel3(b + .05) - r3) / .05; m.spin(0, a[0], a[1]); m.spin(1, q[0], q[1]); m.spin(2, b < 2 ? .375 : r3, v3 > .9);
      const tease = hump(u, 18.5, 19.5, 23, 23.3), lose = hump(u, 23.2, 23.4, 25, 26), win = u < 0 ? max(exp(-abs(b - 5.2) * 1.5) * (b > 5 ? 1 : 0), exp(-abs(b - 9.2) * 1.5) * (b > 9 ? 1 : 0)) : 0, tick = floor(b * (tease > .5 ? 4 : 2));
      if (tick !== last) { last = tick; for (let i = 0; i < BULBS; i++) { const on = win > .3 || tease > .5 ? (tick + i) % 2 : (i + tick) % 4 < 2; C.set(lose > .5 ? 0xff1f3a : i % 2 ? 0xffe28a : 0xff5fae).multiplyScalar(on ? 1.25 : .28); m.bulbs.setColorAt(i, C); } m.bulbs.instanceColor.needsUpdate = true; for (let i = 0; i < 3; i++) m.keys.setColorAt(i, C.set([0xffd12e, 0x3dff8f, 0x22d3ff][i]).multiplyScalar((tick + i) % 3 ? .55 : 1.2)); m.keys.instanceColor.needsUpdate = true; }
      m.pay.material.color.setHex(tease > .5 || win > .2 ? 0xffd12e : 0xff2745); // il s'emballe : tremblement, sursaut tous les huit temps, étoile qui tourne, enseigne qui clignote
      const fou = b < 2 ? 0 : u < 0 ? .45 : u > 41 ? .35 : 1, e8 = (u < 0 ? b - 2 : u) % 8, jolt = fou * exp(-e8 * 1.3) * (b > 2 ? 1 : 0); m.position.x = GX + (u > 41 ? .008 * lever(b) * sin(t * 70) : .0045 * fou * sin(t * 71)); m.position.y = moi.leve + (u > 41 ? 0 : .05 * jolt * abs(sin(e8 * PI * 2))); m.rotation.z = u > 41 ? 0 : fou * .004 * sin(t * 57) + .05 * jolt * sin(e8 * 19); m.star.rotation.y = t * (1.2 + 2.2 * fou + 5 * tease); m.star.scale.setScalar(1 + .3 * jolt); m.sign.color.setScalar(tick % 2 || lose > .5 ? .5 : 1.12);
      const fx = fou > .9 ? e8 : 9; sparks.visible = fx < 2.6; smoke.visible = fx < 5; if (sparks.visible) { for (let i = 0; i < 16; i++) { const q = fx * .36, an = seed(i) * 2.6 - .5, v = .55 + .8 * seed(i + 9); put(sparks, i, .44 + cos(an) * v * q * .7, 1.36 + (sin(an) * v + .7) * q - 2.2 * q * q, .3 + .5 * seed(i + 20) * q, .026 * max(0, 1 - fx / 2.6) + 1e-4, q * 9 + i, i, 0); } sparks.instanceMatrix.needsUpdate = true; }
      if (smoke.visible) { for (let i = 0; i < 7; i++) { const q = max(0, fx - i * .16) / 4, up = min(1, q); put(smoke, i, .36 + .13 * sin(i * 2.1 + up * 3) + .12 * up, 1.42 + .75 * up, .24 + .05 * cos(i * 3), (.05 + .1 * up) * sin(PI * up) + 1e-4, i, up, 0); } smoke.instanceMatrix.needsUpdate = true; }
      // sueur : des gouttes giclent de la tête, de plus en plus quand il panique
      const stress = u < 0 ? hump(b, 11, 13, 40, 41) * .5 : max(.65, hump(u, 23.2, 23.8, 31, 32), tease * .85); drops.visible = stress > .01 && headAt(c, 0, .16, .02, p); if (!drops.visible) return; if (lobby) { p.x = GSHIFT - p.x; p.z *= -1; }
      for (let i = 0; i < 14; i++) { const k = b * .62 + seed(i), n = floor(k), f = fract(k), an = (seed(i + n * 7) - .5) * 2.6 + (i % 2 ? 0 : PI), d = .13 + .5 * f, vy = .62 - 1.7 * f, x = cos(an), z = sin(an) * .8, on = seed(i * 3 + n) < stress; V1.set(p.x + x * d, p.y + .06 + .62 * f - .85 * f * f, p.z + z * d); V2.set(x * .5, vy, z * .5).normalize().negate(); Q1.setFromUnitVectors(UP, V2); S1.setScalar(on ? .1 * sin(PI * min(1, f * 1.15 + .08)) + 1e-4 : 1e-4); drops.setMatrixAt(i, M1.compose(V1, Q1, S1)); }
      // trois grosses gouttes qui coulent sur le front et les tempes
      for (let i = 0; i < 3; i++) { const f = fract(b * .4 + i * .37), x = [.088, -.088, .03][i]; if (headAt(c, x * (1 + .1 * f), .2 - .17 * f, i < 2 ? .085 : .115, V1) && lobby) { V1.x = GSHIFT - V1.x; V1.z *= -1; } drops.setMatrixAt(14 + i, M1.compose(V1, Q1.identity(), S1.setScalar(.055 * min(1, f * 6, (1 - f) * 6) * min(1, stress * 1.6) + 1e-4))); } drops.instanceMatrix.needsUpdate = true;
    }, dispose() { m.extra.forEach(x => x.dispose()); free(g); } });
  },
  mosh(c) {
    const g = new THREE.Group(), fond = c.isLobbyModel ? -1 : 1; c.root.add(g); const N = 6, CO = 6, geo = new THREE.PlaneGeometry(1, 1, CO, N), tee = new THREE.Mesh(geo, std({ map: teeTex(), alphaTest: .5, side: THREE.DoubleSide, roughness: .85 })); tee.frustumCulled = false; tee.castShadow = true; g.add(tee);
    const beams = inst(g, fadeCone(), beamMat(), 6), spots = inst(g, fadeDisc(), glowMat({ polygonOffset: true, polygonOffsetFactor: -2 }), 6), bottles = inst(g, bottleGeo(), std({ transparent: true, opacity: .88, roughness: .08, metalness: .1 }), FLY.length), glass = inst(g, new THREE.TetrahedronGeometry(1), std({ roughness: .08, metalness: .2 }), FLY.length * SHARD), conf = inst(g, new THREE.PlaneGeometry(1, .55), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONF);
    const TINT = [0x2f8f4e, 0x8a4a1c, 0x5fa3c4]; for (let i = 0; i < 6; i++) { beams.setColorAt(i, C.set(NEON[i])); spots.setColorAt(i, C); } FLY.forEach((_, i) => { bottles.setColorAt(i, C.set(TINT[i % 3])); for (let k = 0; k < SHARD; k++) glass.setColorAt(i * SHARD + k, C); }); const labels = inst(g, labelGeo(), std({ vertexColors: true, roughness: .55 }), FLY.length); labels.instanceMatrix = bottles.instanceMatrix; for (let i = 0; i < CONF; i++) conf.setColorAt(i, C.set(NEON[i % 6]));
    // le tissu : une chaîne de points qui traîne derrière la main
    const P = Array.from({ length: N + 1 }, () => new THREE.Vector3()), O = P.map(p => p.clone()), h = new THREE.Vector3(), side = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3(), L = .8 / N; const lp = new THREE.Vector3(), rp = new THREE.Vector3(), lp0 = [.2, 1.5, .5]; let last = -1;
    // le sol peint : chaque rond de lumière, chaque bouteille et chaque éclat se pose dessus ; un rond à cheval sur un bord prend sa propre forme, qui suit la marche
    let Z = null; const sol = suitSol(c, () => { Z = zone(c, -3.5, 3.5, -3.5, 3.5, .25); for (const m of ronds) if (m) m.userData.r = -9; }), ronds = [], rond = i => { const m = inst(g, fadeFin(), spots.material, 1); m.renderOrder = spots.renderOrder; return ronds[i] = m; };
    const rase = (i, x, z, r) => { const h = Z.y(x, z); if (ronds[i]) ronds[i].visible = false; if (!Z.bosse) return h; let plat = true; for (let k = 0; k < 16 && plat; k++) plat = abs(Z.y(x + r * (k < 8 ? 1 : .5) * cos(k * PI / 4), z + r * (k < 8 ? 1 : .5) * sin(k * PI / 4)) - h) < 1e-5; if (plat) return h;
      const m = ronds[i] || rond(i), p = m.geometry.attributes.position, u = m.userData; if (!(abs(u.x - x) + abs(u.z - z) + abs(u.r - r) < .01)) { u.x = x; u.z = z; u.r = r; for (let k = 0; k < p.count; k++) p.setY(k, .022 + i * .002 + Z.y(x + p.getX(k) * r, z + p.getZ(k) * r)); p.needsUpdate = true; } m.visible = true; put(m, 0, x, 0, z, r, 0, 0, 0, 1); m.instanceMatrix.needsUpdate = true; return -9; };
    return { update() {}, rig(t) {
      const b = beat("mosh", t), u = b - 8, tl = max(0, inLoop("mosh", t) - 3.32), go = u >= 0; if (!palm(c, "Right", rp) || !palm(c, "Left", lp)) return; h.copy(rp);
      const show = pop((b - 1) / .8), dt = last < 0 || t < last || t - last > .2 ? -1 : t - last; last = t; if (dt < 0) P.forEach((p, i) => { p.copy(h); p.y -= i * L; O[i].copy(p); });
      else { const n = min(4, max(1, Math.ceil(dt / .009))), hs = dt / n; for (let s = 0; s < n; s++) { for (let i = 1; i <= N; i++) { const p = P[i], o = O[i]; V1.copy(p).sub(o).multiplyScalar(.972); o.copy(p); p.add(V1); p.y -= 7 * hs * hs; } P[0].lerp(h, (s + 1) / n); for (let k = 0; k < 4; k++) for (let i = 1; i <= N; i++) { V1.subVectors(P[i], P[i - 1]); const l = V1.length() || 1e-5; if (i === 1 || k === 3) P[i].addScaledVector(V1, L / l - 1); else { V1.multiplyScalar((L / l - 1) * .5); P[i].add(V1); P[i - 1].sub(i === 1 ? V1.set(0, 0, 0) : V1); } P[0].copy(h); } } }
      tee.visible = b > .9; if (tee.visible) { const at = geo.attributes.position; for (let i = 0; i <= N; i++) { dir.subVectors(P[min(N, i + 1)], P[max(0, i - 1)]).normalize(); V2.crossVectors(dir, UP); if (V2.lengthSq() < .02) V2.copy(side); side.lerp(V2.normalize(), .5).normalize(); V3.crossVectors(side, dir); const q = i / N, wide = (.12 + .76 * ease(q * 3)) * show; for (let j = 0; j <= CO; j++) { const x = j / CO - .5, f = .023 * sin(x * 11 + q * 5 - t * 16) * q + .035 * (1 - q) * cos(x * 19); at.setXYZ(i * (CO + 1) + j, P[i].x + side.x * x * wide + V3.x * f, P[i].y + side.y * x * wide + V3.y * f, P[i].z + side.z * x * wide + V3.z * f); } } at.needsUpdate = true; geo.computeVertexNormals(); }
      const on = go ? 1 : seg(b, 7.6, 8), beatK = exp(-fract(b) * 2.6); beams.visible = spots.visible = conf.visible = on > 0; bottles.visible = labels.visible = go; glass.visible = go;
      if (on > 0) { sol(t); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5, sw = b * PI / 4 * (i % 2 ? 1 : -1) + i * 2, tx = cos(a) * 1.75 + .75 * cos(sw), tz = sin(a) * 1.75 + .75 * sin(sw), al = (i + .5) / 6 * PI, r = .42 + .1 * beatK; V1.set(cos(al) * 2.9, 3.9, fond * (.9 + sin(al) * 2)); V2.set(cos(al) * 1.7 + .7 * cos(sw), .02, fond * (.85 + .75 * sin(al) + .3 * sin(sw))).sub(V1); const len = V2.length(); Q1.setFromUnitVectors(UP, V2.normalize().negate()); beams.setMatrixAt(i, M1.compose(V1, Q1, S1.set(r, len, r).multiplyScalar(on))); put(spots, i, tx, .022 + i * .002 + rase(i, tx, tz, r * 1.75 * on), tz, r * 1.75 * on, 0, 0, 0, 1); C.set(NEON[(i + floor(b / 4)) % 6]).multiplyScalar(.8 + .45 * beatK); beams.setColorAt(i, C); spots.setColorAt(i, C); if (ronds[i]?.visible) { ronds[i].setColorAt(0, C); ronds[i].instanceColor.needsUpdate = true; } } beams.instanceColor.needsUpdate = spots.instanceColor.needsUpdate = beams.instanceMatrix.needsUpdate = spots.instanceMatrix.needsUpdate = true;
        for (let i = 0; i < CONF; i++) { const f = fract(b / 16 * (i % 3 ? 1 : 2) + seed(i)), a = i * 2.4 + f * 2, r = .4 + 1.75 * Math.sqrt(seed(i + 90)); put(conf, i, cos(a) * r, 3 - 2.95 * f, sin(a) * r, .066 * on * min(1, f * 12, (1 - f) * 12), f * 26 + i, f * 17, i); } conf.instanceMatrix.needsUpdate = true; }
      if (!go) return; const m = u % 16, hand = m > 10.7 && m < 13.2 ? (u < 16 ? 0 : 1) : -1;
      FLY.forEach((F, i) => { const e = tl - F[0], k = e / F[3]; let s = 1, x = 0, y = 0, z = 0, rx = 0, rz = 0; if (hand === i) { x = lp.x; y = lp.y - .14; z = lp.z; } else if (k > 0 && k < 1) { const [ax, ay, az] = F[1] || lp0; x = lerp(ax, F[2][0], k); z = lerp(az, F[2][1], k); y = lerp(ay, .06 + Z.y(F[2][0], F[2][1]), k) + F[4] * 4 * k * (1 - k) * .55; rx = e * 11; rz = e * 5; } else s = 0; put(bottles, i, x, y, z, s * 1.5, rx, 0, rz);
        const q = e - F[3], live = q > 0 && q < .95; for (let j = 0; j < SHARD; j++) { const a = j * 2.4 + i, v = .5 + 1.1 * seed(i * 9 + j), gx = F[2][0] + cos(a) * v * q, gz = F[2][1] + sin(a) * v * q, h = live ? Z.y(gx, gz) : 0, yy = .05 + h + (1.5 + 1.3 * seed(j + i * 5)) * q - 4.6 * q * q; put(glass, i * SHARD + j, gx, max(.015 + h, yy), gz, live ? .048 * (1 - q / .95) + .008 : 0, q * 13 + j, q * 9, j); } });
      bottles.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = true; if (hand >= 0) lp.toArray(lp0);
    }, dispose() { free(g); } };
  },
  ss(c) {
    const g = new THREE.Group(); c.root.add(g); const Ns = 18, Nd = 16, Nt = 11, lines = inst(g, new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false }), Ns + 2 + 2 * Nt), dust = inst(g, new THREE.IcosahedronGeometry(1, 1), std({ color: 0xffd9a0, roughness: 1, transparent: true, opacity: .75, depthWrite: false }), Nd); for (let i = 0; i < Ns + 2; i++) lines.setColorAt(i, C.set([0xffa61a, 0x12b8c9][i % 2])); for (let i = 0; i < 2 * Nt; i++) lines.setColorAt(Ns + 2 + i, C.set([0xffa61a, 0x12b8c9][i % 2])); lines.count = Ns + 2;
    // le sol peint : chaque trait passe au-dessus de ce qui dépasse sous lui ; à cheval sur un bord, la longue traînée se coupe en morceaux qui suivent la marche
    let Z = null; const sol = suitSol(c, () => { Z = zone(c, -.85, .85, -1.95, 1.65); }), long = (x, z, l) => Z.bosse ? max(Z.y(x, z - l / 2), Z.y(x, z - l / 4), Z.y(x, z), Z.y(x, z + l / 4), Z.y(x, z + l / 2)) : Z.h;
    return { update() {}, rig(t) { // traits de vitesse au ras du sol, poussière sous le pied qui glisse
      const b = beat("ss", t), u = b - 8, k = u < 0 ? seg(b, 5, 8) * .6 : 1, m = max(0, u) % 32, fast = u < 0 ? 0 : hump(m, 11.5, 12.4, 15.6, 16.5) + hump(m, 28.9, 29.5, 31.1, 31.8); lines.visible = dust.visible = k > 0; if (!k) return; sol(t);
      for (let i = 0; i < Ns; i++) { const f = fract(b * .5 + seed(i)), n = floor(b * .5 + seed(i)), x = (seed(i + n * 3) - .5) * 1.5, l = (.3 + .35 * seed(i + 7) + .3 * fast) * k; put(lines, i, x, .02 + .001 * i + long(x, 1.15 - 2.6 * f, l), 1.15 - 2.6 * f, .042 * k * min(1, f * 8, (1 - f) * 5), 0, 0, 0, 1, l); }
      // la glissade : une longue traînée sous chaque pied
      const gl = u < 0 ? 0 : hump(m, 28.9, 29.6, 31, 31.7); for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, z0 = i ? -.2 : .36, l = 1.7 * gl + .001; const coupe = Z.bosse && gl > 0; put(lines, Ns + i, s * .155, .024 + i * .002 + Z.h, z0 - l / 2, coupe ? 0 : (.075 + .012 * sin(t * 40 + i)) * gl + 1e-4, 0, 0, 0, 1, l); if (Z.bosse) { lines.count = Ns + 2 + (gl > 0 ? 2 * Nt : 0); if (coupe) for (let j = 0; j < Nt; j++) { const z = z0 - l * (j + .5) / Nt; put(lines, Ns + 2 + j * 2 + i, s * .155, .024 + i * .002 + long(s * .155, z, l / Nt), z, (.075 + .012 * sin(t * 40 + i)) * gl + 1e-4, 0, 0, 0, 1, l / Nt); } } }
      for (let i = 0; i < Nd; i++) { const f = fract(b / 2 + i / Nd), s = floor(i / 2) % 2 ? 1 : -1, r = seed(i + floor(b / 2 + i / Nd) * 5); put(dust, i, s * .1 + (r - .5) * .16, .05 + .2 * f + Z.y(s * .1 + (r - .5) * .16, -.36 - .85 * f), -.36 - .85 * f, (.02 + .075 * f) * (1 - f) * 1.2 * k * (1 + .4 * fast), i, f * 3, 0); } lines.instanceMatrix.needsUpdate = dust.instanceMatrix.needsUpdate = true;
    }, dispose() { free(g); } };
  },
};
