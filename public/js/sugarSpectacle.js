// Ciel de sucre, troisième vague : huit emotes de spectacle (trois danses, deux duos, deux gags, une victoire).
// Repère du personnage : +Z devant, +X à sa gauche, sol à 0. Tout est créé au lancement de l'emote et libéré à la fin.
import * as THREE from "three";
import { ease, seg, hump, lerp, fract, pop, seed, mix3, std, add, lathe, free, inst, put, card, palm, cloud, cloudMat, burst, together, mate, join } from "./sugarAtelierEmotes.js";
import { plate, starShape } from "./sugarAtelier.js";
import { anneau, nappe, socle, zone } from "./auSol.js";
import { solSous, suitSol } from "./solVisible.js";
const { sin, cos, PI, min, max, abs, floor, exp, atan2, hypot } = Math, TAU = PI * 2;

export const SPECTACLE_EMOTES = [
  { id: "s1_coulis", label: "Coule le sirop", icon: "🍓", dur: 9.6, music: true },
  { id: "s1_piste", label: "Piste dégagée", icon: "🛬", dur: 7.5, music: true },
  { id: "s1_patin", label: "Sucre glace", icon: "⛸️", dur: 8, music: true },
  { id: "s1_tapemain", label: "Jeu de mains", icon: "🙏", dur: 8.4, music: true },
  { id: "s1_corde", label: "Tir au réglisse", icon: "🪢", dur: 10, music: true },
  { id: "s1_pinata", label: "Coup de piñata", icon: "🌟", dur: 9, music: true },
  { id: "s1_fuseesoda", label: "Fusée à soda", icon: "🍾", dur: 8, music: true },
  { id: "s1_gateau", label: "Pièce montée", icon: "🎂", dur: 8, music: true },
].map(e => ({ ...e, quest: true, season: 1, wave: 2, shop: ["s1_piste", "s1_tapemain", "s1_fuseesoda", "s1_gateau"].includes(e.id) }));
const B_COUL = .6, B_PISTE = 60 / 128, B_PATIN = 1 / 3, B_TAPE = .4;

// ---------- Aides de pose ----------
const bump = (x, w) => exp(-((x / w) ** 2)), kick = t => max(0, 1 - t / .22) ** 2;
/** Fait pivoter un point ou une direction autour de la verticale. */
const rot = (p, a) => [p[0] * cos(a) + p[2] * sin(a), p[1], -p[0] * sin(a) + p[2] * cos(a)];
/** Tourne toute une pose (pieds, mains, genoux) d'un angle autour de la verticale. */
const turn = (o, a) => {
  if (o.feet) { o.feet = { R: rot(o.feet.R, a), L: rot(o.feet.L, a) }; o.toe = { R: 0, L: 0 }; o.flat = .25; }
  for (const s in o.hands) { const h = o.hands[s]; if (!h.at) { h.p = rot(h.p, a); h.f = rot(h.f, a); h.n = rot(h.n, a); } }
  o.sway = (o.sway || 0) + a; o.yaw = a; return o;
};
const dir = (V, a, b, k) => V(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
const both = (p, f, n, k, curl) => ({ R: { p: [-p[0], p[1], p[2]], f: [-f[0], f[1], f[2]], n: [-n[0], n[1], n[2]], k, curl }, L: { p, f, n, k, curl } });
const faceOf = (c, d) => c?.overlay?.face ?? d;

// ---------- Trajets partagés entre la pose et le décor ----------
/** Position de l'onde de sirop le long des bras : 0 main droite, 1 main gauche. */
const coulU = t => { const q = t / (B_COUL * 4), n = floor(q), k = fract(q), u = ease(k * 1.08 - .04); return n % 2 ? 1 - u : u; };
// Signaux du placeur : main droite, main gauche, bâton droit, bâton gauche.
const PISTE = [
  [[-.2, 1.72, .3], [.2, 1.72, .3], [.55, .8, .1], [-.55, .8, .1]], [[-.66, 1.42, .14], [.66, 1.42, .14], [-1, 0, .1], [1, 0, .1]],
  [[-.45, 1.42, .3], [.45, 1.42, .3], [0, 1, .1], [0, 1, .1]], [[-.45, 1.42, .3], [.45, 1.1, .3], [0, 1, .1], [0, -1, .1]],
  [[-.45, 1.1, .3], [.45, 1.42, .3], [0, -1, .1], [0, 1, .1]], [[-.18, 1.04, .42], [.18, 1.24, .42], [1, 0, .1], [-1, 0, .1]],
  [[-.18, 1.24, .42], [.18, 1.04, .42], [1, 0, .1], [-1, 0, .1]], [[-.3, 1.78, .16], [.3, 1.78, .16], [-.35, 1, 0], [.35, 1, 0]],
  [[-.62, 1.62, .15], [.12, 1.28, .4], [-1, .55, 0], [-1, .3, .2]], [[-.12, 1.28, .4], [.62, 1.62, .15], [1, .3, .2], [1, .55, 0]],
  [[-.3, 1.05, .4], [.3, 1.05, .4], [-.2, 0, 1], [.2, 0, 1]], [[-.32, 1.5, .3], [.32, 1.5, .3], [-.1, 1, -.25], [.1, 1, -.25]],
  [[-.3, 1.05, .4], [.3, 1.05, .4], [-.2, 0, 1], [.2, 0, 1]], [[-.2, 1.72, .3], [.2, 1.72, .3], [.55, .8, .1], [-.55, .8, .1]],
  [[.1, 1.3, .42], [.66, 1.5, .12], [1, .25, .1], [1, .25, .1]], [[.1, 1.3, .42], [.66, 1.5, .12], [1, .25, .1], [1, .25, .1]],
];
const pisteAt = t => { const q = max(0, t / B_PISTE), n = floor(q), a = PISTE[max(0, min(15, n - 1))], b = PISTE[min(15, n)], k = ease(fract(q) / .72); return [0, 1, 2, 3].map(i => mix3(a[i], b[i], n ? k : 1)); };
// Jeu de mains : C ses mains, X droite, Y gauche, B les deux, T cuisses.
const TAPE = "CXCYCBBT", TP = {
  C: [[-.025, 1.27, .33], [.025, 1.27, .33], [.1, .8, .5], [-.1, .8, .5], [1, 0, 0], [-1, 0, 0]], X: [[.05, 1.4, .56], [.2, 1.2, .2], [.05, 1, .12], [-.2, .6, .7], [0, -.1, 1], [-1, 0, .1]],
  Y: [[-.2, 1.2, .2], [-.05, 1.4, .56], [.2, .6, .7], [-.05, 1, .12], [1, 0, .1], [0, -.1, 1]], B: [[-.17, 1.42, .55], [.17, 1.42, .55], [0, 1, .12], [0, 1, .12], [0, -.1, 1], [0, -.1, 1]],
  T: [[-.17, .93, .2], [.17, .93, .2], [.1, -.75, .5], [-.1, -.75, .5], [.1, -.4, -1], [-.1, -.4, -1]], H: [[-.17, 1.78, .5], [.17, 1.78, .5], [0, 1, .1], [0, 1, .1], [0, -.1, 1], [0, -.1, 1]],
};
const tapeAt = t => {
  const q = t / B_TAPE, n = floor(q), k = ease(fract(q) * 1.25), key = i => TP[TAPE[((i % 8) + 8) % 8]], a = key(n - 1), b = key(n);
  if (t < 6.4) return a.map((p, i) => mix3(p, b[i], k)); const load = seg(t, 6.4, 6.75), hit = seg(t, 6.8, 7); return TP.T.map((p, i) => mix3(p, TP.H[i], hit * load));
};
const HEAVE = t => (t > .6 && t < 6.6 ? sin(fract((t - .6) / .75) * PI) ** 2 : 0);
/** Avantage à la corde : positif quand il gagne. */
const cordeK = t => t < 6.4 ? sin(t * TAU / 4 - .7) * seg(t, .4, 1.4) : lerp(sin(6.4 * TAU / 4 - .7), 1.15, seg(t, 6.4, 7.2));
const T_LACHE = 7.7, SWINGS = [[1.75, 2.35], [3.05, 3.6], [5.75, 6.12]], T_PINATA = 6;
const batAt = t => { // angle de la canne autour de la verticale : armé à droite, frappé vers la gauche
  let a = -1.9; for (const [s, e] of SWINGS) if (t >= s - .5) { const back = seg(t, e + .15, e + .6) * (e < 6 ? 1 : 0); a += -.5 * hump(t, s - .5, s - .12, s, s + .1) + 3.9 * seg(t, s, e) * (1 - back); }
  const up = lerp(.45, .12, hump(t, 1.7, 1.9, 2.3, 2.6)) + (t > 5.7 ? .35 * seg(t, 5.7, 6) : 0); return [a, up];
};
const pinataAt = t => { // elle monte, elle esquive, elle nargue, puis elle encaisse
  const up = .5 * hump(t, 1.75, 2, 2.35, 2.8), side = hump(t, 3.02, 3.2, 3.6, 4), bonk = hump(t, 4.15, 4.42, 4.46, 5);
  return [lerp(.44, .06, bonk) + .32 * side + .05 * sin(t * 2.3), 1.72 + up + .05 * sin(t * 3) - .06 * bonk, lerp(.52, .22, bonk) - .3 * side, .25 * sin(t * 2.3) + .7 * side - .5 * bonk];
};
/** Hauteur du vol (h : plus bas au salon, pour garder la tête dans le cadre) ; la chute dure toujours autant. */
const sodaLift = (t, h = .8) => t < 3.3 ? 0 : t < 6.25 ? h * (seg(t, 3.3, 4.1) + .075 * sin(t * 7) * seg(t, 4, 4.4)) : t < 6.6 ? h : max(0, h - 11.25 * h * (t - 6.6) ** 2);
const CAKE_LOB = .58, T_TIER = [.45, .85, 1.25], H_TIER = [.2, .17, .15], R_TIER = [.62, .47, .33];
const tierUp = (t, i) => pop((t - T_TIER[i]) / .32) * (1 - seg(t, 7.3 + .12 * (2 - i), 7.55 + .12 * (2 - i))) * (t > T_TIER[i] ? 1 : 0);
const cakeTop = t => { let y = 0; for (let i = 0; i < 3; i++) y += H_TIER[i] * tierUp(t, i); return y; };

// ---------- Poses ----------
export const spectaclePose = {
  s1_coulis(t, V, w) { // l'onde passe d'une main à l'autre, descend dans tout le corps, puis le sirop finit en toupie au bout du doigt
    const g = sin(t / B_COUL * PI), arm = w * (1 - seg(t, 4.7, 5.1)), u = coulU(t), body = hump(t, 4.8, 5.2, 7, 7.4), fin = seg(t, 7.2, 7.6), ph = (t - 4.8) / 1.2 * TAU, B = d => bump(u - d, .13) * arm;
    const bend = sin(ph) * body, late = sin(ph - .9) * body, low = (.5 - .5 * cos(ph)) * body;
    const up = (s, a, b, y) => V(s * (.35 + .65 * arm), lerp(-.9, .02, arm) + y * a, .18 + .05 * b), R1 = .8 * B(.33) - .36 * B(.12), R2 = .95 * B(.12) - .9 * B(.33), L1 = .8 * B(.67) - .36 * B(.88), L2 = .95 * B(.88) - .9 * B(.67);
    const loose = .5 * body * late;
    return { arms: { R: [up(-1, R1, 0, 1), V(-(.15 + .85 * arm), lerp(-.35 + loose, 0, arm) + R2, .25 + .6 * (1 - arm))], L: [up(1, L1, 0, 1), V(.15 + .85 * arm, lerp(-.35 + loose, 0, arm) + L2, .25 + .6 * (1 - arm))] },
      hands: { R: { p: [-.3, 1.62 + .012 * sin(t * 9), .36], f: [.05, 1, .12], n: [.25, 0, 1], k: fin * w, curl: "point" }, L: { p: [.21, 1.02, .07], f: [-.35, -.7, .45], n: [-1, 0, 0], k: fin * w, curl: "loose" } },
      fingers: { R: fin > .5 ? "point" : "flat", L: fin > .5 ? "loose" : "flat" }, fingersK: w,
      feet: { R: [-.2, .125 + .03 * max(0, g) * arm, -.02], L: [.2, .125 + .03 * max(0, -g) * arm, .04] }, feetW: w, flat: .5, drop: (.03 + .13 * low + .02 * abs(g)) * w,
      bob: (.022 * abs(g) * arm + .018 * abs(sin(t * TAU / 1.2)) * fin) * w, sway: .42 * (u - .5) * arm + (.3 + .13 * sin(t * TAU / 1.2)) * fin * w, roll: .3 * (u - .5) * arm + .07 * sin(t * TAU / 1.2) * fin * w, spine: [(.3 * bend - .02 + .17 * bump(u - .5, .2) * arm) * w - .12 * fin * w, -.34 * (u - .5) * arm], head: [-.34 * late + (.06 + .09 * abs(sin(t * TAU / 1.2))) * fin, (u - .5) * -.9 * arm - (.3 + .14 * sin(t * TAU / 1.2)) * fin * w] };
  },
  s1_piste(t, V, w) { // placeur d'avions : signaux secs, tenus, calés sur chaque temps
    const [r, l, , ] = pisteAt(t), q = t / B_PISTE, n = floor(q), h = kick(fract(q) * B_PISTE), s = n % 2 ? 1 : -1, end = seg(t, 6.45, 6.75), sq = i => (i >= 10 && i < 13 ? (i % 2 ? .02 : .13) : 0), squat = lerp(sq(n - 1), sq(n), ease(fract(q) / .3)), k = 1 - end, st = sin(fract(q) * PI) * k;
    return { arms: { R: [V(-.8, -.2, .5), V(-.2, .6, .7)], L: [V(.8, -.2, .5), V(.2, .6, .7)] }, hands: { R: { p: r, f: [-.1, .35, .8], n: [.7, 0, .5], k: w, curl: "handle" }, L: { p: l, f: [.1, .35, .8], n: [-.7, 0, .5], k: w, curl: "handle" } },
      feet: { R: [-.17 - .13 * end, .125 + .09 * st * (s > 0 ? 1 : 0), -.02 - .12 * end], L: [.17 + .24 * end, .125 + .09 * st * (s < 0 ? 1 : 0), .03 + .1 * end] }, feetW: w, flat: .45, drop: (.03 + .035 * h + squat + .16 * end) * w,
      sway: (.12 * s * k * ease(fract(q) * 3) + .3 * end) * w, roll: (.05 * s * k - .1 * end) * w, spine: [(.05 * h - .05) * w, 0], head: [.06 * h * w, (-.16 * s * k + .45 * end) * w] };
  },
  s1_patin(t, V, w) { // glisse, saut tourné, réception, pirouette, salut
    const gl = 1 - seg(t, 2.6, 2.95), a = t / .72 * PI, g = sin(a) * gl, r = max(0, g), l = max(0, -g), crouch = hump(t, 2.7, 3, 3.02, 3.2), jump = hump(t, 3.05, 3.2, 3.72, 3.9), air = min(1, max(0, (t - 3.05) / .85)), land = hump(t, 3.85, 4, 4.7, 5.05), pir = hump(t, 4.8, 5.15, 6.75, 7), tight = hump(t, 5.3, 5.9, 6.6, 6.85), bow = seg(t, 6.85, 7.15);
    const spin = TAU * 2 * ease((t - 3.08) / .82) + TAU * 5 * (seg(t, 4.75, 6.95) * .55 + ease((t - 5) / 1.8) * .45), open = max(land, pir * (1 - tight)), hug = jump;
    const A = s => [V(s * (.55 + .45 * max(gl, open) - .35 * hug - .3 * tight), -.55 + .5 * max(gl, open) + 1.5 * tight + .1 * hug + .15 * s * g, .3 + .3 * hug - .2 * gl * s * g), V(s * (.4 + .6 * max(gl, open) - 1.2 * hug - .6 * tight), -.35 + .5 * max(gl, open) + 1.4 * tight + .5 * hug + .2 * s * g, .3 + .5 * hug)];
    const back = max(land, 0), leg = (s, push) => [V(s * (.1 + .5 * push), -1, .12 - .75 * push + .35 * crouch), V(s * (.04 + .45 * push), -1, -.12 - .5 * push - .5 * crouch)], R = leg(-1, r), L = leg(1, max(l, .0));
    if (back > .01) L[0].lerp(V(.12, -.42, -1), back), L[1].lerp(V(.08, -.2, -1), back);
    if (pir > .01) L[0].lerp(V(.35, -.55, .95), pir), L[1].lerp(V(-.75, -.75, -.15), pir);
    if (jump > .01) L[0].lerp(V(-.06, -1, .16), jump), L[1].lerp(V(-.12, -1, -.05), jump);
    if (bow > .01) L[0].lerp(V(-.02, -.95, -.3), bow), L[1].lerp(V(-.12, -1, -.42), bow);
    const fin = seg(t, 7.6, 7.98); if (fin > .01) for (const [o, s] of [[R, -1], [L, 1]]) { o[0].lerp(V(s * .12, -1, .45), fin); o[1].lerp(V(s * .06, -1, -.42), fin); } // genoux souples avant de rendre la main : le pied ne passe plus sous la glace
    return { arms: { R: A(-1), L: A(1) }, hands: { R: { p: [-.42, 1.86, .1], f: [-.45, 1, .1], n: [.6, .3, .5], k: bow * w, curl: "flat" }, L: { p: [.6, 1.12, .2], f: [1, -.25, .3], n: [0, 1, .2], k: bow * w, curl: "flat" } }, fingers: { R: "flat", L: "flat" }, fingersK: w, legs: { R, L },
      bob: (.045 + .42 * 4 * air * (1 - air) * (air > 0 && air < 1 ? 1 : 0) - .07 * crouch - .03 * bow) * w, pitch: (.13 * gl + .3 * land + .16 * crouch) * w, spin: spin % TAU, sway: .26 * g * w, roll: (.13 * g + .04 * sin(t * 40) * 0) * w, spine: [.06 * gl - .12 * pir - .12 * bow, 0], head: [.1 * gl + .22 * land + .12 * bow, -.3 * g] };
  },
  s1_tapemain(t, V, w, bass, hit, c) {
    const [r, l, rf, lf, rn, ln] = tapeAt(t), q = t / B_TAPE, h = kick(fract(q) * B_TAPE) * (t < 6.4 ? 1 : 0), load = hump(t, 6.4, 6.7, 6.75, 6.95), jump = max(0, sin(min(1, max(0, (t - 6.8) / .42)) * PI)), joy = seg(t, 7.2, 7.5), s = floor(q) % 2 ? 1 : -1, wv = .1 * sin(t * 13) * joy, y = .16 * jump;
    const gap = c?.overlay?.gap, near = gap ? min(.2, max(-.16, gap / 2 - .585)) : 0; // à deux, les paumes se rejoignent à mi-chemin
    const H = (p, f, n, x) => ({ p: [lerp(p[0], x * .42 + wv, joy), lerp(p[1], 1.82, joy) + y, lerp(p[2] + near * seg(p[2], .34, .5), .12, joy)], f: mix3(f, [x * .3 + wv * 3, 1, .1], joy), n, k: w, curl: "flat" });
    return turn({ arms: { R: [V(-.6, -.6, .5), V(.1, .5, .9)], L: [V(.6, -.6, .5), V(-.1, .5, .9)] }, hands: { R: H(r, rf, rn, -1), L: H(l, lf, ln, 1) }, feet: { R: [-.16, .125 + y * .9, -.04], L: [.16, .125 + y * .9, .05] }, feetW: w,
      bob: y * w, drop: (-.045 + .035 * h + .16 * load) * w, pitch: .05 * w * (1 - joy), roll: .06 * s * sin(fract(q) * PI) * (t < 6.4 ? 1 : 0) * w, spine: [.11 + max(0, near) * 1.3 * (1 - joy) + .22 * load - .12 * joy, .07 * s * h], head: [.05 * h - max(0, near) * (1 - joy) + .2 * joy + .08 * jump, .06 * s] }, faceOf(c, .8) * w);
  },
  s1_corde(t, V, w, bass, hit, c) {
    // à deux : le gagnant (role 1) se fait traîner, lâche tout, recule d'un pas et rit ; l'autre tombe
    const role = c?.overlay?.role || 0, k = cordeK(t) * (c?.overlay?.ck ?? 1), hv = HEAVE(t), sh = t > 6.4 && t < T_LACHE ? .02 * sin(t * 55) : 0, win = role > 0 ? seg(t, T_LACHE + .05, T_LACHE + .5) * (1 - seg(t, 9.4, 9.85)) : 0, rire = win * abs(sin(t * 10)), fall = role > 0 ? 0 : seg(t, T_LACHE, T_LACHE + .28) * (1 - seg(t, 9.35, 9.8)), hold = w * (1 - seg(t, T_LACHE - .02, T_LACHE + .08)), bounce = role > 0 ? .05 * rire : .1 * max(0, sin(min(1, max(0, (t - 7.98) / .26)) * PI)), W = max(0, k), L = max(0, -k), st = max(0, sin(t * 8.4)) * .05 * (t < 6.4 ? 1 : 0), daze = role > 0 ? 0 : hump(t, 8.1, 8.4, 9.1, 9.4);
    const lib = 1 - seg(t, T_LACHE, T_LACHE + .35), z = (.3 * W - .34 * L) * (role > 0 ? lib : 1) - .2 * win, reach = .1 * L - .06 * hv;
    return turn({ arms: { R: [V(-.45 - .3 * fall, -.7, .5 - .9 * fall), V(.1 - .2 * fall, -.1 - .8 * fall, 1 - 1.2 * fall)], L: [V(.45 + .3 * fall, -.7, .3 - .7 * fall), V(-.15 + .3 * fall, -.1 - .8 * fall, .9 - 1.1 * fall)] },
      hands: { R: { p: mix3([-.03 + sh, 1.1 - .04 * W, .5 + reach], [-.4, 1.74 + .1 * rire, .14], win), f: mix3([.6, -.3, .7], [-.15, 1, .1], win), n: mix3([.5, .75, -.2], [.5, 0, 1], win), k: role > 0 ? w : hold, curl: "fist" }, L: { p: mix3([.05 + sh, 1.06 - .05 * W, .26 + reach], [.4, 1.74 + .1 * rire, .14], win), f: mix3([-.6, -.3, .7], [.15, 1, .1], win), n: mix3([-.5, .75, -.2], [-.5, 0, 1], win), k: role > 0 ? w : hold, curl: "fist" } }, fingers: { R: "flat", L: "flat" }, fingersK: fall,
      legs: { R: [dir(V, [-.12, -1, .12], [-.24, -.2 + .5 * bounce, 1], fall), dir(V, [-.08, -1, -.1], [-.06, -.32, 1], fall)], L: [dir(V, [.12, -1, .12], [.24, -.05 + .9 * bounce, 1], fall), dir(V, [.08, -1, -.1], [.1, -.45, 1], fall)] }, feet: { R: [-.15, .125 + st, z + .2], L: [.15, .125 + .05 * (t < 6.4 ? max(0, -sin(t * 8.4)) : 0), z - .16] }, feetW: w * (1 - fall),
      drop: ((.1 + .08 * hv + .07 * W) * (1 - fall) * (1 - .75 * win) + .77 * fall) * w, bob: bounce, pitch: ((-.3 * W - .13 * hv + .34 * L) * (1 - fall) * (role > 0 ? lib : 1) - .2 * fall + .28 * daze * 0) * w, roll: .07 * sin(t * 5) * daze + sh * 2, spine: [(.12 - .16 * W) * (1 - fall) + .22 * fall - .2 * win + .1 * rire, 0], head: [-.12 * L - .1 * hv - .1 * fall - .12 * win, .3 * sin(t * 5) * daze] }, faceOf(c, 1.12) * w);
  },
  s1_pinata(t, V, w) {
    const sp = ease(t / 1.35) * TAU, [a, up] = batAt(t), sw = SWINGS.reduce((m, [s, e]) => max(m, hump(t, s, s + .12, e, e + .3)), 0), bonk = hump(t, 4.4, 4.48, 4.62, 5.1), joy = seg(t, 6.35, 6.75), wob = (1 - seg(t, 6, 6.2)) * w, st = hump(t, 2.3, 2.5, 2.7, 3) + hump(t, 3.55, 3.75, 3.95, 4.2), j = joy * abs(sin(t * 7)), y = .09 * j;
    const p = [.3 * sin(a * .72), 1.2 + .1 * up + .06 * sw, .16 + .24 * cos(a * .55)], d = rot([0, 0, 1], a), n = [-d[2], 0, d[0]];
    const o = { arms: { R: [V(-.6, -.55, .5), V(.2, .1, .9)], L: [V(.6, -.55, .5), V(-.3, .1, .9)] }, hands: {
      R: { p: [lerp(p[0], -.45, joy), lerp(p[1], 1.84 + y, joy), lerp(p[2], .12, joy)], f: mix3([d[0] * .5 + .45, .1, d[2] * .5 + .5], [-.2, 1, .1], joy), n: mix3(n, [.7, 0, .5], joy), k: w, curl: "fist" },
      L: { p: [lerp(p[0] + d[0] * .09, .45, joy), lerp(p[1] + up * .09, 1.84 + y, joy), lerp(p[2] + d[2] * .09, .12, joy)], f: mix3([d[0] * .5 - .45, .1, d[2] * .5 + .5], [.2, 1, .1], joy), n: mix3([-n[0], 0, -n[2]], [-.7, 0, .5], joy), k: w, curl: "fist" } },
      feet: { R: [-.2 - .05 * sw, .125 + y + .07 * st, -.1 * (1 - joy) - .06 * bonk], L: [.2 + .1 * st, .125 + y, .1 * (1 - joy) + .05 * sw] }, feetW: w, bob: y,
      drop: (.07 + .05 * sw) * w * (1 - joy), pitch: -.22 * bonk * w, roll: (.07 * sin(t * 3.1) * wob * (1 - sw) + .16 * st * sin(t * 6)) * w, spine: [.08 - .2 * bonk - .1 * joy, .55 * sin(a * .6) * (1 - joy)], head: [-.05 + .32 * bonk + .2 * joy, .12 * sin(t * 3.1) * wob] };
    return turn(o, t < 1.36 ? sp % TAU : 0);
  },
  s1_fuseesoda(t, V, w, bass, hit, c) {
    const lob = !!c?.isLobbyModel, shake = 1 - seg(t, 2.3, 2.5), b = sin(t * 26) * shake, look = hump(t, 2.4, 2.6, 2.95, 3.1), alarm = hump(t, 2.95, 3.05, 3.25, 3.35), fly = hump(t, 3.25, 3.4, 6.78, 6.9), lift = sodaLift(t, lob ? .24 : .8), hang = hump(t, 6.2, 6.28, 6.55, 6.65), land = hump(t, 6.86, 7, 7.1, 7.42), ok = seg(t, 7.2, 7.5), k1 = sin(t * 15) * fly * (1 - hang), tw = fly * (1 - hang);
    const P = s => [lerp(s * .07, s * .018, fly), lerp(1.25 + .13 * b * (.4 + .6 * seg(t, 0, .8)) + .1 * look + .02 * alarm * sin(t * 80), (lob ? 1.76 : 1.93) + lift, fly), lerp(.36, lob ? .2 : .1, fly)], hold = w * (1 - seg(t, 6.9, 7.1)), roll = .17 * sin(t * 4.3) * tw;
    const sx = -roll * (1.03), r = P(-1), l = P(1); r[0] += sx * fly; l[0] += sx * fly;
    return { arms: { R: [V(-.5, -.7 + 1.5 * fly, .5), V(.15, .3 + fly, .8)], L: [V(.5, -.7 + 1.5 * fly, .5), V(-.15, .3 + fly, .8)] }, hands: {
      R: { p: mix3(r, [-.3, 1.36, .42], ok), f: mix3(mix3([.35, .15, .9], [.3, .75, .5], fly), [.55, .1, .8], ok), n: mix3([1, 0, -.1], [.85, 0, -.35], ok), k: max(hold, ok * w), curl: ok > .3 ? "thumb" : "hold" }, L: { p: l, f: mix3([-.35, .15, .9], [-.3, .75, .5], fly), n: [-1, 0, -.1], k: hold, curl: "hold" } },
      legs: { R: [V(-.2 - .1 * abs(k1), -1, .25 + .75 * k1 - .1 * hang), V(-.08, -1, -.45 + .3 * k1)], L: [V(.2 + .1 * abs(k1), -1, .25 - .75 * k1 - .1 * hang), V(.08, -1, -.45 - .3 * k1)] }, feet: { R: [-.17 - .06 * land, .125, -.03], L: [.17 + .06 * land, .125, .05] }, feetW: w * (1 - fly), flat: (1 - fly) * .5,
      bob: lift + .02 * b * w * 0, drop: (.05 * shake + .3 * land + .05 * alarm) * w, sway: (.35 * sin(t * 2.9) * tw + .16 * look) * w, roll: roll + .06 * sin(t * 6) * ok * (1 - seg(t, 7.6, 8)), spine: [(.05 * b + .06 * shake + .1 * look + .25 * land - .1 * alarm) * w, 0], head: [.06 * b - .12 * look + .22 * alarm + .3 * tw - .4 * hang - .1 * land, .1 * sin(t * 8) * tw] };
  },
  s1_gateau(t, V, w, bass, hit, c) { // les étages poussent sous ses pieds, il salue du sommet
    const lob = !!c?.isLobbyModel, y = cakeTop(t) * (lob ? CAKE_LOB : 1), hop = T_TIER.reduce((m, a) => m + .1 * max(0, sin(min(1, max(0, (t - a) / .34)) * PI)), 0), on = min(1, y / .3), pre = hump(t, .1, .35, .4, .5), arms = 1 - seg(t, 1.6, 1.85), r = seg(t, 1.9, 2.08), l = seg(t, 2.42, 2.6), cross = hump(t, 4.3, 4.6, 5.45, 5.7), go = seg(t, 5.6, 5.85), beat = t > 2.6 && t < 4.3 ? abs(sin((t - 2.6) * PI / .5)) : 0, fin = .06 * go * abs(sin(t * 6.2)), Y = y + hop + fin + (c?.emoteFx?.leve || 0) * min(1, tierUp(t, 0)), out = seg(t, 7.25, 7.5);
    const H = (s, k) => { const hip = [s * .21, 1.02 + Y, .07], sky = [s * (.3 + .1 * go), (lob ? 1.62 : 1.86) + Y + .07 * beat, .12], x = [s * -.13, 1.27 + Y + (s > 0 ? .035 : 0), .26 + (s > 0 ? .03 : 0)]; return { p: mix3(mix3(hip, sky, max(k * (1 - cross), go)), x, cross), f: mix3(mix3([-s * .35, -.7, .45], [s * .1, 1, .05], max(k, go)), [-s, .35, .1], cross), n: mix3(mix3([-s, 0, 0], [-s * .4, 0, 1], max(k, go)), [0, .1, -1], cross), k: w * (1 - arms) * (1 - out), curl: cross > .5 ? "flat" : k > .5 || go > .5 ? "fist" : "loose" }; };
    return { arms: { R: [V(-1, .1 + .25 * sin(t * 20) * on, .15), V(-.8, .45, .3)], L: [V(1, .1 - .25 * sin(t * 20) * on, .15), V(.8, .45, .3)] }, hands: { R: H(-1, r), L: H(1, l) }, fingers: { R: "flat", L: "flat" }, fingersK: w * arms, feet: { R: [-.13, .125 + Y, -.02], L: [.13, .125 + Y, .04] }, feetW: 1, flat: .45,
      bob: Y, drop: (.02 + .14 * pre + .05 * hop * 5 * 0) * w, roll: .1 * sin(t * 12) * hump(t, .5, .7, 1.4, 1.75), sway: (.22 * sin((t - 2.6) * 1.8) * hump(t, 2.6, 2.9, 4, 4.3) + .3 * cross) * w, spine: [-.05 - .1 * max(r * (1 - cross), go) * w, 0], head: [.05 + .16 * max(l * (1 - cross), go) - .06 * cross, -.2 * cross] };
  },
};
export const SPECTACLE_FACES = {
  s1_coulis: t => (t < 4.8 ? "cool" : t < 7.3 ? "calm" : "smirk"), s1_piste: t => (t < 6.4 ? "focus" : "shout"), s1_patin: t => (t < 2.7 ? "calm" : t < 4 ? "focus" : t < 6.8 ? "calm" : "joy"), s1_tapemain: t => (t < 6.4 ? "happy" : "joy"),
  s1_corde_gagne: t => (t < .5 ? "smirk" : t < 7.7 ? (cordeK(t) > .4 ? "scared" : "effort") : "joy"),
  s1_corde: t => (t < .5 ? "smirk" : t < 7.7 ? (cordeK(t) < -.4 ? "scared" : "effort") : t < 8.05 ? "surprised" : t < 9.3 ? "dizzy" : "pout"), s1_pinata: t => (t < 1.5 ? "happy" : t < 4.4 ? "focus" : t < 5.3 ? "pain" : t < 6 ? "fierce" : "joy"),
  s1_fuseesoda: t => (t < 2.35 ? "joy" : t < 2.95 ? "unsure" : t < 3.4 ? "scared" : t < 6.2 ? "shout" : t < 6.65 ? "surprised" : t < 7.2 ? "pain" : "dizzy"), s1_gateau: t => (t < 1.7 ? "surprised" : t < 4.4 ? "joy" : t < 5.6 ? "proud" : "hype"),
};

// ---------- Décors ----------
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), NOW = new THREE.Vector3(), O = new THREE.Object3D(), COL = new THREE.Color();
const SWEET = [0xff6fae, 0x57d8d2, 0xffd25e, 0xa98bff, 0xff9d6b, 0x8fe0a8], tint = (m, n, list = SWEET) => { for (let i = 0; i < n; i++) m.setColorAt(i, COL.set(list[i % list.length])); return m; };
const bone = (c, name, out) => { const b = c.bones?.[name]; if (!b) return false; b.getWorldPosition(out); c.root.worldToLocal(out); return true; };
/** Pose une instance allongée entre deux points. */
const span = (m, i, a, b, r) => { O.position.copy(a).add(b).multiplyScalar(.5); D.subVectors(b, a); const L = D.length() || 1e-4; O.quaternion.setFromUnitVectors(UP, D.divideScalar(L)); O.scale.set(r, L, r); O.updateMatrix(); m.setMatrixAt(i, O.matrix); };
const done = m => { m.instanceMatrix.needsUpdate = true; };
/** Tissu rayé sucre d'orge. */
function stripes(a, b, rx, ry = 1) { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d"); x.fillStyle = a; x.fillRect(0, 0, 64, 64); x.fillStyle = b; for (const o of [-64, 0, 64]) { x.beginPath(); x.moveTo(o, 64); x.lineTo(o + 30, 64); x.lineTo(o + 94, 0); x.lineTo(o + 64, 0); x.fill(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; }
/** Confettis : tirés d'un point, ils retombent en voletant. */
function confetti(g, n, sol) { const m = tint(inst(g, new THREE.PlaneGeometry(.045, .028), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n), n); return (t, from, wide, high, life = 2.4) => { m.visible = t > 0 && t < life; if (!m.visible) return; for (let i = 0; i < n; i++) { const a = seed(i) * TAU, q = 1 - exp(-t * 2.6), r = wide * (.25 + .75 * seed(i + 40)) * q, F = from[i % from.length], y = F[1] + high * (.5 + .5 * seed(i + 80)) * q * 1.3 - .42 * t * t * (.7 + .5 * seed(i + 9)) - (sol ? sol[i] : 0); put(m, i, F[0] + cos(a) * r + .05 * sin(t * 6 + i), max(.015, y) + (sol ? sol[i] : 0), F[2] + sin(a) * r, 1 - ease((t - life + .5) / .5), y > .02 ? t * 7 + i : PI / 2, i, y > .02 ? t * 5 : 0); } done(m); }; }
/** Hauteurs où retombent les confettis : lues une fois, au tir. base : hauteur de ce qui les porte. */
const retombe = (c, H, from, wide, base = 0) => { for (let i = 0; i < H.length; i++) { const a = seed(i) * TAU, r = wide * (.25 + .75 * seed(i + 40)), F = from[i % from.length]; H[i] = solSous(c, F[0] + cos(a) * r, F[2] + sin(a) * r, .03) - base; } };
/** Nimbo, petit nuage de compagnie : il a un visage, des joues et deux mains. */
function nimbo(parent, color) {
  const g = new THREE.Group(); parent.add(g); cloud([[0, 0, 0, .2, .95], [-.17, -.04, -.02, .14], [.17, -.04, -.02, .14], [-.09, .12, -.03, .13], [.09, .13, -.03, .14], [0, -.08, .03, .15]], cloudMat({ color, emissive: color, emissiveIntensity: .12 })).children.slice().forEach(m => g.add(m));
  const ink = inst(g, new THREE.SphereGeometry(1, 12, 8), std(0x4a2444, { roughness: .35 }), 5), cheek = inst(g, new THREE.SphereGeometry(1, 10, 6), std(0xff8fb8, { roughness: 1 }), 2), hands = inst(parent, new THREE.SphereGeometry(1, 14, 10), cloudMat({ color, emissive: color, emissiveIntensity: .28 }), 2); hands.castShadow = true;
  return { g, hands, hand(i, p, s = 1) { put(hands, i, p.x, p.y, p.z, .062 * s, 0, 0, 0, .062 * s, .062 * s); done(hands); },
    /** Humeur : effort 0 à 1, bouche ouverte 0 à 1, œil fermé 0 à 1. */
    mood(eff, open, shut) { for (const s of [-1, 1]) { put(ink, s < 0 ? 0 : 1, s * .068, .03, .2, .019, 0, 0, s * .35 * eff, .026 * (1 - .82 * max(shut, eff * .6)), .01); put(ink, s < 0 ? 2 : 3, s * .07, .082 - .014 * eff, .194, .026, 0, 0, s * (.12 - .75 * eff) * -1, .0055, .006); put(cheek, s < 0 ? 0 : 1, s * .118, -.016, .176, .024, 0, s * .5, 0, .017, .008); } put(ink, 4, 0, -.032, .207, .022 + .012 * open + .012 * eff, 0, 0, 0, .006 + .026 * open, .012); done(ink); done(cheek); } };
}
/** Partenaire bien placé : renvoie sa distance et oriente l'emote vers lui. */
function partner(c, me, base, near, far) { const o = mate(me, far); let d = 0, a = base; if (o) { A.copy(o.c.root.position); c.root.worldToLocal(A); d = hypot(A.x, A.z); if (d >= near) a = atan2(A.x, A.z); else d = 0; } if (c.overlay) { c.overlay.gap = d; const f = c.overlay.face ?? base; c.overlay.face = f + atan2(sin(a - f), cos(a - f)) * .16; } return d ? o : null; }

/** Tour de tête à hauteur des yeux (demi-largeur, avant, arrière), mesuré une seule fois sur le modèle, au moment du bandeau. */
function headFit(c) {
  const head = c.bones?.Head, r = { x: .1, f: .13, b: .12, y: .1, h: .056 }; if (!head) return r; const k = head.getWorldScale(D).x || 1, eye = c.model?.face?.eyes?.[0]; if (eye?.getWorldPosition) { r.y = min(.2, max(.04, head.worldToLocal(eye.getWorldPosition(NOW)).y * k)); r.f = max(r.f, NOW.z * k + .02); r.h = .078; } let x = 0, f = 0, b = 0;
  c.root.traverse(m => { if (!m.isSkinnedMesh || !m.visible) return; const i = m.skeleton.bones.indexOf(head), p = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; if (i < 0 || !si) return; O.matrix.multiplyMatrices(m.skeleton.boneInverses[i], m.bindMatrix);
    for (let v = 0; v < p.count; v++) { if (si.getX(v) !== i || sw.getX(v) < .6) continue; NOW.fromBufferAttribute(p, v).applyMatrix4(O.matrix).multiplyScalar(k); if (abs(NOW.y - r.y) > .035) continue; if (abs(NOW.z) < .06) x = max(x, abs(NOW.x) < .15 ? abs(NOW.x) : 0); if (abs(NOW.x) < .05) { f = max(f, NOW.z); b = max(b, -NOW.z); } } });
  if (x > .05) r.x = x; if (f > .05) r.f = min(.22, max(f, c.model?.face?.eyes?.length ? r.f : 0)); if (b > .05) r.b = min(.2, b); return r;
}

export const spectacleEffects = {
  s1_coulis(c) {
    const g = new THREE.Group(); c.root.add(g); const N = 72, goo = std(0xffffff, { roughness: .05, metalness: .05, emissive: 0xff1f6a, emissiveIntensity: .16 }), m = inst(g, new THREE.SphereGeometry(1, 12, 9), goo, N), drip = inst(g, new THREE.SphereGeometry(1, 8, 6), goo, 12), path = Array.from({ length: 7 }, () => new THREE.Vector3()), trail = Array.from({ length: N }, () => new THREE.Vector3()), glints = burst(g, "etoile", 10, .09), names = ["RightHand", "RightForeArm", "RightArm", "Neck", "LeftArm", "LeftForeArm", "LeftHand"], amber = new THREE.Color(0xffa52e);
    for (let i = 0; i < N; i++) m.setColorAt(i, COL.set(0xff2f78).lerp(amber, (i / N) ** 1.3)); tint(drip, 12, [0xff2f78, 0xff7a4a]); m.castShadow = true;
    const at = (u, out) => { const q = min(5.999, max(0, u * 6)), i = floor(q); return out.lerpVectors(path[i], path[i + 1], q - i); };
    return { update() {}, rig(t) {
      for (let i = 0; i < 7; i++) if (!bone(c, names[i], path[i])) return; palm(c, "Right", path[0]); palm(c, "Left", path[6]); for (let i = 0; i < 7; i++) path[i].y += i === 3 ? .02 : .075; path[3].z += .13; path[3].y -= .05;
      // chaque goutte de la traînée relit la trajectoire un peu plus tôt : le filet reste lisse à toute fréquence d'image
      const on = pop(t / .35) * (1 - seg(t, 9.2, 9.55)), fin = seg(t, 7.25, 7.6); bone(c, "Hips", C); palm(c, "Right", B); B.y += .2; B.z += .02;
      for (let i = 0; i < N; i++) { const T = max(0, t - i * .0125), v = trail[i], down = hump(T, 4.7, 5.1, 7, 7.35), f = seg(T, 7.1, 7.45); at(coulU(min(T, 4.8)), v);
        if (down > 0) { const a = T * 8.2, y = lerp(1.38, .42, .5 - .5 * cos((T - 4.8) / 1.2 * TAU)); D.set(C.x + .4 * cos(a), y, C.z + .4 * sin(a)); v.lerp(D, down); } if (f > 0) v.lerp(B, f); } A.copy(B);
      for (let i = 0; i < N; i++) { const k = i / (N - 1), v = trail[i], r = (.042 * (1 - k) ** 1.1 + .022 * exp(-k * 30) + .005) * on, a = i * .3 + t * 3, w = .022 + .1 * k, y = t * 4.5; O.position.set(lerp(v.x, A.x + cos(a) * w * cos(y), fin), lerp(v.y, A.y + sin(a) * w, fin), lerp(v.z, A.z - cos(a) * w * sin(y), fin)); D.subVectors(trail[min(N - 1, i + 1)], trail[max(0, i - 1)]); const gap = D.length() * (1 - fin), q = lerp(r, .021 * on, fin) + 1e-4; if (gap > 1e-4) O.quaternion.setFromUnitVectors(UP, D.normalize()); O.scale.set(q, max(q, gap * 1.15 * min(1, on)), q); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } done(m);
      for (let i = 0; i < 12; i++) { const q = fract(t * 1.3 + i / 12), v = trail[8 + i * 4]; put(drip, i, v.x + .03 * sin(i * 5), v.y - .55 * q * q, v.z, .013 * (1 - q) * on * (1 - fin), 0, 0, 0, .02 * (1 - q) * on * (1 - fin)); } done(drip); glints(t - 7.45, A.x, A.y, A.z, .7, .35);
    }, dispose() { free(g); } };
  },
  s1_piste(c) {
    const g = new THREE.Group(); c.root.add(g); const wands = [0, 1].map(i => { const w = new THREE.Group(); add(w, new THREE.CylinderGeometry(.017, .015, .15, 12), std(0x3a3350, { roughness: .4 })); add(w, lathe([[.018, .07], [.03, .085], [.033, .11], [.022, .4], [.012, .425], [0, .43]], 18), std(i ? 0x57e4dc : 0xff6fae, { emissive: i ? 0x2fd8d0 : 0xff3f92, emissiveIntensity: 1.5, roughness: .3 })); add(w, new THREE.TorusGeometry(.028, .005, 6, 20).rotateX(PI / 2), std(0xffcf6a, { metalness: .7, roughness: .3 }), 0, .08, 0); g.add(w); return w; });
    const N = 20, lamp = inst(g, new THREE.CylinderGeometry(.045, .055, .03, 12), std(0xfff2fa, { roughness: .4 }), N), glow = inst(g, new THREE.SphereGeometry(1, 10, 6), new THREE.MeshBasicMaterial(), N), planes = inst(g, new THREE.PlaneGeometry(1, 1), card("avion"), 3), puffs = burst(g, "nuage", 9, .2), T = 16, HL = new Float32Array(N), sol = suitSol(c, () => { const Z = zone(c, -.9, .9, -1.02, 1.28); for (let i = 0; i < N; i++) HL[i] = Z.sous(i % 2 ? .82 : -.82, -.95 + floor(i / 2) * .24, .05); }), ghost = inst(g, new THREE.CapsuleGeometry(1, 2, 3, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: .1, depthWrite: false, blending: THREE.AdditiveBlending }), T * 2);
    for (let i = 0; i < T * 2; i++) ghost.setColorAt(i, COL.set(i < T ? 0xff5fa4 : 0x3fe0d8)); const p = new THREE.Vector3();
    return { update(t) {
      sol(t); const on = pop(t / .35) * (1 - seg(t, 7.15, 7.45)), q = t / B_PISTE, end = seg(t, 6.45, 6.75); for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, k = floor(i / 2), x = s * .82, z = -.95 + k * .24, hot = max(0, 1 - abs(fract(q / 2 - k / 10) - .1) * 5), h = max(hot, end * (.5 + .5 * sin(t * 30))); put(lamp, i, x, .015 + HL[i], z, on); put(glow, i, x, .035 + HL[i], z, (.026 + .02 * h) * on, 0, 0, 0, (.018 + .02 * h) * on); glow.setColorAt(i, COL.set(s < 0 ? 0xff5fa4 : 0x3fe0d8).multiplyScalar(.45 + 1.1 * h)); } done(lamp); done(glow); glow.instanceColor.needsUpdate = true;
      const f = t - 6.5; planes.visible = f > 0; if (planes.visible) { for (let i = 0; i < 3; i++) { const k = f - i * .13; put(planes, i, -.9 + 2.7 * k, .3 + .3 * i + 1.7 * k * k + .5 * k, -.3 - .25 * i, k > 0 ? .42 * pop(k / .2) * (1 - seg(k, .7, .95)) : 0, 0, 0, .5); } done(planes); } puffs(t - 6.52, -.75, .2, .2, .5, .4);
    }, rig(t) {
      const K = pisteAt(t), on = pop(t / .25) * (1 - seg(t, 7.2, 7.45)); for (let s = 0; s < 2; s++) { if (!palm(c, s ? "Left" : "Right", p)) return; const w = wands[s]; w.position.copy(p); C.set(...K[2 + s]).normalize(); if (C.y < -.98) C.set(.02, -.98, .1).normalize(); w.quaternion.setFromUnitVectors(UP, C); w.scale.setScalar(max(.001, on));
        for (let i = 0; i < T; i++) { const h = pisteAt(max(0, t - i * .008)); C.set(...h[2 + s]).normalize(); O.quaternion.setFromUnitVectors(UP, C); O.position.copy(p).addScaledVector(C, .25); for (const j of [0, 1, 2]) O.position.setComponent(j, O.position.getComponent(j) + h[s][j] - K[s][j]); const r = .036 * (1 - i / T) * on * (i ? min(1, C.distanceTo(D) * 9) : 0); D.copy(C); O.scale.set(max(r, 1e-4), max(.075 * on, 1e-4), max(r, 1e-4)); O.updateMatrix(); ghost.setMatrixAt(s * T + i, O.matrix); } } done(ghost);
    }, dispose() { free(g); } };
  },
  s1_patin(c) {
    const g = new THREE.Group(); c.root.add(g); const cv = document.createElement("canvas"); cv.width = cv.height = 256; const x = cv.getContext("2d"), gr = x.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, "#ffffff"); gr.addColorStop(.55, "#d9f6ff"); gr.addColorStop(.85, "#ffd3ea"); gr.addColorStop(1, "#fff4fb"); x.fillStyle = gr; x.fillRect(0, 0, 256, 256); x.strokeStyle = "rgba(255,255,255,.95)"; for (let i = 0; i < 26; i++) { x.lineWidth = .8 + seed(i) * 1.6; x.beginPath(); const a = seed(i + 5) * TAU, r = 25 + 85 * seed(i + 9); x.arc(128 + 14 * cos(a), 128 + 14 * sin(a), r, a, a + .8 + 1.8 * seed(i + 3)); x.stroke(); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const ice = add(g, new THREE.CircleGeometry(.98, 56).rotateX(-PI / 2), std(0xffffff, { map: tx, roughness: .08, metalness: .15 }), 0, .012, 0); ice.castShadow = false; ice.receiveShadow = true;
    const rim = inst(g, new THREE.SphereGeometry(1, 12, 8), cloudMat({ emissiveIntensity: .2 }), 34), blade = inst(g, new THREE.BoxGeometry(1, 1, 1), std(0xffcf6a, { metalness: .85, roughness: .2 }), 2), M2 = 46, snow = inst(g, new THREE.PlaneGeometry(1, 1), card("nuage"), M2), Z = new THREE.Vector3(), S = new THREE.Vector3(); tint(snow, M2, [0xffffff, 0xbfefff, 0xffd0ea]); rim.receiveShadow = true;
    let ZS = null; const HR = new Float32Array(34), glace = nappe(ice, () => anneau(0, .98, 72, 16), { lisse: true, lampe: [c, -.98, .98, -.98, .98, .013] }), sol = suitSol(c, () => { ZS = zone(c, -1.1, 1.1, -1.1, 1.1, .12); glace.pose(ZS); for (let i = 0; i < 34; i++) HR[i] = ZS.y(cos(i / 34 * TAU) * .99, sin(i / 34 * TAU) * .99); });
    return { update(t) {
      sol(t); const on = pop(t / .45) * (1 - seg(t, 7.6, 7.95)); ice.scale.setScalar(max(.001, on)); glace.suit(max(.001, on)); for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, r = (.075 + .035 * seed(i)) * on; put(rim, i, cos(a) * .99 * on, .012 + HR[i], sin(a) * .99 * on, r, 0, 0, 0, r * .75); } done(rim);
      const sp = hump(t, 4.95, 5.3, 6.8, 7.3), jet = t - 3.88; for (let i = 0; i < M2; i++) { if (jet > 0 && jet < .75) { const a = seed(i) * TAU, r = .15 + .95 * seed(i + 7) * ease(jet * 2); put(snow, i, cos(a) * r, max(.02, 1.7 * seed(i + 3) * jet - 2.3 * jet * jet) + ZS.y(cos(a) * r, sin(a) * r), sin(a) * r, .085 * (1 - jet / .75), 0, 0, a + t * 4); } else if (sp > 0) { const u = fract(i / M2 + t * .55), a = i * 2.39 + t * 7, r = (.62 - .3 * sin(u * PI)) * sp; put(snow, i, cos(a) * r, .05 + 2 * u + ZS.y(cos(a) * r, sin(a) * r), sin(a) * r, .1 * sin(u * PI) * sp, 0, 0, a); } else { const s = i % 2 ? 1 : -1, u = fract(t * 1.39 / 2 + (s > 0 ? .5 : 0)) * 2, k = i / M2, g1 = t < 2.7 && u < .8 ? 1 : 0, sx = s * (-.15 - .5 * u * seed(i)), sz = -.15 - .75 * u * seed(i + 8) - .1 * k; put(snow, i, sx, .03 + .5 * u * seed(i + 4) - .45 * u * u + ZS.y(sx, sz), sz, g1 * .065 * (1 - u / .8) * min(1, t), 0, 0, i + t * 3); } } done(snow);
    }, rig(t) { // une lame dorée sous chaque semelle, dans l'axe du pied
      const on = pop(t / .3) * (1 - seg(t, 7.7, 8)); for (const s of [0, 1]) { const n = s ? "Left" : "Right"; if (!bone(c, n + "Leg", A) || !bone(c, n + "Foot", B) || !bone(c, n + "ToeBase", C)) return; S.subVectors(B, A).normalize(); Z.subVectors(C, B).normalize().addScaledVector(S, -.53).normalize(); O.position.copy(B).addScaledVector(S, .118).addScaledVector(Z, .075); S.crossVectors(Z, S).normalize(); D.crossVectors(Z, S); O.matrix.makeBasis(S.multiplyScalar(.009 * on + 1e-4), D.multiplyScalar(.045 * on + 1e-4), Z.multiplyScalar(.27 * on + 1e-4)); O.matrix.setPosition(O.position); blade.setMatrixAt(s, O.matrix); } done(blade);
    }, dispose() { tx.dispose(); glace.jette(); free(g); } };
  },
  s1_tapemain(c) {
    const me = { id: "s1_tapemain", c }, g = new THREE.Group(); join(me, 3.2, B_TAPE * 8); together.add(me); c.root.add(g); const N = nimbo(g, 0xffb9d9), hearts = burst(g, "coeur", 14, .13), pops = burst(g, "etoile", 7, .1), R = new THREE.Vector3(), L = new THREE.Vector3(), P = new THREE.Vector3(); let show = 1;
    return { update() {}, rig(t) {
      const o = partner(c, me, .8, .5, 3.2), a = faceOf(c, .8); if (!palm(c, "Right", R) || !palm(c, "Left", L)) return; show += ((o ? 0 : 1) - show) * .15;
      const q = t / B_TAPE, k = fract(q), key = TAPE[floor(q) % 8], near = q % 1 > .5 ? TAPE[(floor(q) + 1) % 8] : key, s = pop((t - .05) / .35) * (1 - seg(t, 8, 8.35)) * show, bobY = .04 * sin(t * 5) + .16 * max(0, sin(min(1, max(0, (t - 6.8) / .42)) * PI)), F = (x, y, z, out) => out.set(...rot([x, y, z], a));
      F(0, 1.34 + bobY, .98, N.g.position); N.g.rotation.set(0, a + PI + .75, .08 * sin(t * 7.85)); N.g.scale.setScalar(max(.001, s)); N.g.visible = N.hands.visible = s > .01; N.mood(0, t > 6.7 ? 1 : .25 + .3 * kick(k * B_TAPE), t > 7.2 ? 1 : fract(t * .37) > .95 ? 1 : 0);
      for (const h of [0, 1]) { const x = h ? .16 : -.16, give = t >= 6.75 && t < 7.2 ? 1 : t > 7.2 ? 0 : near === "B" || near === (h ? "Y" : "X") ? 1 - ease(abs(k > .5 ? 1 - k : k) * 2.6) : 0; F(near === "C" && t < 6.7 ? x * .3 : x * 1.3, 1.24 + bobY + (t > 7.2 ? .3 + .05 * sin(t * 13 + h) : 0), .84, P); if (give > 0) { C.copy(h ? L : R); C.x += .07 * sin(a); C.z += .07 * cos(a); P.lerp(C, give); } N.hand(h, P, s); }
      const beat = floor(q), hitT = (q - beat) * B_TAPE; if (t < 6.4 && "XYB".includes(key)) { P.copy(key === "Y" ? L : R); if (key === "B") P.add(L).multiplyScalar(.5); pops(hitT + .02, P.x + .05 * sin(a), P.y, P.z + .05 * cos(a), .35, .22); } else pops(-1);
      F(0, 1.85, o ? .9 : .6, P); hearts(t - 6.98, P.x, P.y, P.z, 1.1, .75);
    }, dispose() { together.delete(me); free(g); } };
  },
  s1_corde(c) {
    const me = { id: "s1_corde", c }, g = new THREE.Group(), other = mate(me, 5.5); together.add(me); c.root.add(g);
    // même horloge pour les deux ; le côté décide du gagnant, pour que chaque écran montre la même fin
    if (other && !other.duo && c.overlay && other.c.overlay && other.c.overlay.t < 5.6) { const a = c.root.position, b = other.c.root.position, r = a.x - b.x + (a.z - b.z) * .37 > 0 ? 1 : -1; c.overlay.t = other.c.overlay.t; me.duo = other; other.duo = me; c.overlay.role = r; other.c.overlay.role = -r; c.overlay.ck = -r; }
    const N = nimbo(g, 0xa2ebe6), n = 48, rope = inst(g, new THREE.SphereGeometry(1, 9, 7), std(0xffffff, { roughness: .28 }), n * 2), stars = inst(g, new THREE.PlaneGeometry(1, 1), card("etoile"), 5), dust = burst(g, "nuage", 9, .24), sweat = burst(g, "goutte", 6, .07), R = new THREE.Vector3(), L = new THREE.Vector3(), E = new THREE.Vector3(), P = new THREE.Vector3(), H = new THREE.Vector3(), E2 = new THREE.Vector3(), E3 = new THREE.Vector3(); rope.castShadow = true; for (let i = 0; i < n * 2; i++) rope.setColorAt(i, COL.set(i < n ? 0xe8306a : 0x3b2036)); tint(stars, 5, [0xffd25e, 0xfff2b0]); let show = 1, HC = null;
    return { update() {}, rig(t) {
      const o = t < T_LACHE && partner(c, me, 1.12, 1.2, 5.5) === me.duo ? me.duo : null, a = faceOf(c, 1.12), ov = c.overlay; if (!ov) return;
      if (me.duo && !o && t < T_LACHE) { me.duo.duo = null; me.duo = null; ov.role = 0; } ov.ck = lerp(ov.ck ?? 1, ov.role > 0 ? -1 : 1, .12); ov.faceId = ov.role > 0 ? "s1_corde_gagne" : null; const gagne = ov.role > 0; rope.visible = !gagne; if (!palm(c, "Right", R) || !palm(c, "Left", L)) return; if (t < T_LACHE) show += ((o ? 0 : 1) - show) * .15; const k = cordeK(t) * ov.ck, hv = HEAVE(t), s = pop(t / .35) * (1 - seg(t, 9.6, 9.95)) * show, F = (x, y, z, out) => out.set(...rot([x, y, z], a)), free1 = max(0, t - T_LACHE), laugh = t > T_LACHE + .3 ? abs(sin(t * 11)) : 0;
      F(0, 1.02 + .03 * sin(t * 4) + .05 * laugh, 1.46 - .16 * k - .05 * hv, N.g.position); N.g.rotation.set(-.25 * max(0, -k) * (free1 ? 0 : 1), a + PI + .7, (free1 ? .1 * sin(t * 11) : .05 * sin(t * 40) * (t > 6.4 ? 1 : 0))); N.g.scale.setScalar(max(.001, s * 1.05)); N.g.visible = N.hands.visible = s > .01; N.mood(free1 ? 0 : .5 + .5 * max(hv, max(0, k)), free1 ? 1 : .2 + .5 * hv, free1 > .3 ? 1 : 0);
      for (const h of [0, 1]) { F(h ? .05 : -.05, .98, 1.24 - .16 * k + (h ? .08 : 0), P); if (free1) F(h ? .24 : -.24, 1.02 + .12 * laugh, 1.36, P); N.hand(h, P, s); if (!h) E.copy(P); }
      const duo = o && palm(o.c, "Right", E) && palm(o.c, "Left", E2); if (duo) for (const v of [E, E2]) { o.c.root.localToWorld(v); c.root.worldToLocal(v); } const m1 = duo ? .8 : 1;
      // lâchée, elle se couche sur le sol qu'on voit : sa hauteur est relevée une fois, maillon par maillon
      if (free1 && !HC) { HC = new Float32Array(n); for (let i = 0; i < n; i++) { const v = i / (n - 1); F(.16 * sin(v * 9 + .6), 0, 1.05 * v, E3); HC[i] = solSous(c, E3.x, E3.z, .03); } }
      // la corde : un bout qui pend derrière lui, ses deux mains, puis le partenaire ; lâchée, elle revient et tombe
      const ropeOn = pop(t / .35) * (1 - seg(t, 9.5, 9.9)), at = (u, out) => { if (u < .14) { const v = 1 - u / .14; out.copy(L); F(.03 * sin(t * 5), 0, -.12 * v, E3); out.add(E3); out.y -= .42 * v; } else if (u < (duo ? .22 : .3)) out.lerpVectors(L, R, (u - .14) / (duo ? .08 : .16)); else if (u > m1) { const v = (u - m1) / (1 - m1), q = min(1, v / .45), d = max(0, v - .45) / .55; out.lerpVectors(E, E2, q); E3.subVectors(E2, R).setY(0).normalize(); out.addScaledVector(E3, .12 * d); out.y -= .42 * d; } else { const v = duo ? (u - .22) / (m1 - .22) : (u - .3) / .7; out.lerpVectors(R, E, v); out.y -= (.03 + .05 * (1 - hv)) * sin(v * PI) - .012 * sin(v * 20 - t * 50) * (t > 6.4 ? 1 : 0); }
        if (free1) { const f = min(1, free1 / .55), v = u; F(.16 * sin(v * 9 + .6), .03 + HC[Math.round(v * (n - 1))], .25 + 1.05 * v - .25 * f, E3); E3.y += .75 * sin(f * PI) * v * v; out.lerp(E3, ease(f * 1.6)); if (f >= 1) out.copy(E3); } return out; };
      for (let i = 0; i < n; i++) { at(i / (n - 1), P); at(min(1, (i + 1) / (n - 1)), H); if (i === n - 1) at((i - 1) / (n - 1), H); D.subVectors(H, P).normalize(); A.crossVectors(D, UP).normalize(); B.crossVectors(A, D); const w = i * 1.05; for (const j of [0, 1]) { const q = w + j * PI; NOW.set(P.x + (A.x * cos(q) + B.x * sin(q)) * .013, P.y + (A.y * cos(q) + B.y * sin(q)) * .013, P.z + (A.z * cos(q) + B.z * sin(q)) * .013); O.position.copy(NOW); O.quaternion.setFromUnitVectors(UP, NOW.copy(D).addScaledVector(A, -.45 * sin(q)).addScaledVector(B, .45 * cos(q)).normalize()); O.scale.set(.0185 * ropeOn + 1e-4, (duo ? .056 : .037) * ropeOn + 1e-4, .0185 * ropeOn + 1e-4); O.updateMatrix(); rope.setMatrixAt(j * n + i, O.matrix); } } done(rope);
      const daze = gagne ? 0 : hump(t, 8, 8.2, 9.2, 9.45); stars.visible = daze > 0; if (daze && bone(c, "Head", H)) { for (let i = 0; i < 5; i++) { const q = t * 4 + i / 5 * TAU; put(stars, i, H.x + cos(q) * .24, H.y + .27 + .03 * sin(q * 2), H.z + sin(q) * .24, .095 * daze, 0, 0, q); } done(stars); } F(0, .1, -.05, P); dust(gagne ? -1 : t - 7.96, P.x, P.y, P.z, .45, .6); if (t > 1 && t < 7.6 && bone(c, "Head", H)) sweat((t % 1.5) * .8, H.x, H.y + .1, H.z, .5, .35); else sweat(-1);
    }, dispose() { together.delete(me); if (me.duo) me.duo.duo = null; free(g); } };
  },
  s1_pinata(c) {
    const lob = !!c.isLobbyModel, ciel = lob ? 2.08 : 2.72, haut = y => lob ? 1.53 + (y - 1.72) * .36 : y; // au salon, nuage et ficelle descendent sous la barre du menu
    const g = new THREE.Group(), fit = headFit(c), mid = (fit.f - fit.b) / 2; c.root.add(g); const tx = stripes("#fff7fb", "#ff4f94", 1, 5), bat = add(g, new THREE.CapsuleGeometry(.021, .72, 4, 14), std(0xffffff, { map: tx, roughness: .25 })), pin = new THREE.Group(); g.add(pin); const layers = [[.27, 0xff6fae, .1], [.215, 0xffd25e, .13], [.155, 0x57d8d2, .16], [.095, 0xfff4fa, .19]].map(([r, col, d]) => add(pin, plate(starShape(r, r * .52), d, .012), std(col, { roughness: .85 })));
    const fr = inst(pin, new THREE.ConeGeometry(.03, .13, 7, 1, true), std(0xffffff, { roughness: .9, side: THREE.DoubleSide }), 15); tint(fr, 15); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const a = i * TAU / 5; put(fr, i * 3 + j, sin(a) * .285 + (j - 1) * .025, cos(a) * .285 - .045, (j - 1) * .02, 1, .15 * (j - 1), 0, (j - 1) * .35); }
    const wire = inst(g, new THREE.CylinderGeometry(1, 1, 1, 6), std(0xffcf6a, { metalness: .6, roughness: .35 }), 1), sky = cloud([[0, 0, 0, .2], [-.2, -.03, 0, .15], [.2, -.03, 0, .15], [.05, .09, -.04, .15]], cloudMat()), band = add(g, new THREE.CylinderGeometry(1, 1, 1, 28, 1, true), std(0x8f6bff, { side: THREE.DoubleSide, roughness: .8 })), knot = inst(g, new THREE.SphereGeometry(1, 8, 6), std(0x7a56ee, { roughness: .8 }), 3); g.add(sky);
    const n = 34, sweets = tint(inst(g, new THREE.SphereGeometry(.034, 10, 8), std(0xffffff, { roughness: .2 }), n), n), wraps = tint(inst(g, new THREE.ConeGeometry(.026, .04, 7), std(0xffffff, { roughness: .4 }), n * 2), n * 2, SWEET.flatMap(q => [q, q])), HP = new Float32Array(60), shards = confetti(g, 60, HP), boom = burst(g, "etoile", 14, .2), ouch = burst(g, "etoile", 6, .13), whiff = burst(g, "nuage", 5, .13), HB = new THREE.Vector3(), HQ = new THREE.Quaternion(), RQ = new THREE.Quaternion(), P = new THREE.Vector3(); sweets.castShadow = true;
    // où chaque bonbon retombe : sa hauteur est lue une fois, quand la piñata éclate
    const HS = new Float32Array(n); let lu = false; const chute = (i, X, sol) => { const vy = 1.2 + 1.9 * seed(i + 11); return (vy + Math.sqrt(vy * vy + 19.6 * (X[1] - .035 - sol))) / 9.8; };
    return { update(t) {
      const [x, y0, z, r] = pinataAt(t), y = haut(y0), on = pop((t - .15) / .45), alive = t < T_PINATA, gone = 1 - seg(t, 6.6, 7); pin.visible = alive; pin.position.set(x, y, z); pin.rotation.set(0, .35 + .5 * sin(t * 1.6), r); pin.scale.setScalar(max(.001, on)); sky.position.set(.42, ciel + .02 * sin(t * 2), .42); sky.scale.setScalar(max(.001, on * gone)); A.set(x, y + .27 * (alive ? 1 : .27 + 2.4 * seg(t, 6, 6.3)), z); B.set(.42, ciel - .04, .42); wire.visible = gone > .01 && on > .5; span(wire, 0, A, B, .005 * gone); done(wire);
      const f = t - T_PINATA, X = pinataAt(T_PINATA); X[1] = haut(X[1]); sweets.visible = wraps.visible = f > 0; if (f > 0) { if (!lu) { lu = true; for (let i = 0; i < n; i++) { const a = seed(i) * TAU, d = (.3 + 1 * seed(i + 5)) * (chute(i, X, 0) + .075); HS[i] = solSous(c, X[0] + cos(a) * d, X[2] + sin(a) * d, .06); } retombe(c, HP, [X], 1); } for (let i = 0; i < n; i++) { const a = seed(i) * TAU, v = .3 + 1 * seed(i + 5), vy = 1.2 + 1.9 * seed(i + 11), land = chute(i, X, HS[i]), q = min(f, land), hop = f > land ? abs(sin(min(1, (f - land) / .3) * PI)) * .09 : 0, d = v * (q + .25 * min(.3, max(0, f - land))), px = X[0] + cos(a) * d, py = f > land ? .035 + HS[i] + hop : X[1] + vy * q - 4.9 * q * q, pz = X[2] + sin(a) * d, s = 1 - ease((t - 8.5 - .25 * seed(i)) / .25), yaw = i * 1.7; put(sweets, i, px, py, pz, s, 0, yaw, q * 9); for (const e of [0, 1]) { const m = e ? 1 : -1; put(wraps, i * 2 + e, px + cos(yaw) * .043 * m, py, pz - sin(yaw) * .043 * m, s, 0, yaw, m * PI / 2); } } done(sweets); done(wraps); }
      shards(f, [[X[0], X[1], X[2]]], 1, .5, 2.6); boom(f * 1.4, X[0], X[1], X[2], .5, .8);
    }, rig(t) {
      if (!palm(c, "Right", A) || !palm(c, "Left", B)) return; const [a, up] = batAt(t), joy = seg(t, 6.35, 6.75), on = pop(t / .3) * (1 - seg(t, 8.6, 8.95)); C.set(...rot([0, 0, 1], a)); C.y = up; C.lerp(D.set(-.3, 1, .1), joy).normalize(); if (t < 1.36) C.set(...rot([C.x, C.y, C.z], ease(t / 1.35) * TAU)); bat.position.copy(A).addScaledVector(C, .27); bat.quaternion.setFromUnitVectors(UP, C); bat.scale.setScalar(max(.001, on));
      const h = c.bones?.Head; if (h && c.bones.HeadTop_End !== null) { h.getWorldPosition(HB); c.root.worldToLocal(HB); h.getWorldQuaternion(HQ); c.root.getWorldQuaternion(RQ); HQ.premultiply(RQ.invert()); const lift = seg(t, 6.15, 6.45), s = pop(t / .25) * (1 - seg(t, 8.6, 8.95)); O.position.set(0, fit.y + .085 * lift, mid).applyQuaternion(HQ).add(HB); band.position.copy(O.position); band.quaternion.copy(HQ); band.scale.set((fit.x + .012) * s + 1e-4, fit.h * s + 1e-4, ((fit.f + fit.b) / 2 + .012) * s + 1e-4); for (let i = 0; i < 3; i++) { P.set(i ? (i - 1.5) * .06 : 0, fit.y + .085 * lift - (i ? .05 : 0), -fit.b - .02).applyQuaternion(HQ).add(HB); put(knot, i, P.x, P.y, P.z, i ? .014 * s : .02 * s, 0, 0, i ? (i - 1.5) * .7 : 0, i ? .045 * s : .02 * s); } done(knot); ouch(t - 4.44, HB.x, HB.y + .2, HB.z + .1, .5, .4); }
      const e = t < 3 ? 1.95 : 3.25; whiff(t < 5 ? (t - e) * 1.6 : -1, .35, 1.4, .55, .2, .3);
    }, dispose() { tx.dispose(); free(g); } };
  },
  s1_fuseesoda(c) {
    const g = new THREE.Group(); c.root.add(g); const b = new THREE.Group(); g.add(b); const glass = std(0xff9cc6, { roughness: .08, metalness: .1, transparent: true, opacity: .8, side: THREE.DoubleSide }); add(b, lathe([[0, -.17], [.05, -.17], [.06, -.155], [.062, -.02], [.056, .03], [.028, .09], [.021, .13], [.022, .165]], 28), glass); const juice = add(b, lathe([[0, -.16], [.052, -.155], [.055, -.03], [.05, .02], [.025, .07], [0, .072]], 24), std(0xff3f86, { emissive: 0xff2f7a, emissiveIntensity: .3, roughness: .3 })); add(b, new THREE.CylinderGeometry(.0635, .0635, .075, 28, 1, true), std(0xfff6fb, { roughness: .6 }), 0, -.075, 0); add(b, new THREE.TorusGeometry(.0637, .0045, 6, 28).rotateX(PI / 2), std(0x57d8d2), 0, -.036, 0); const cap = add(g, new THREE.CylinderGeometry(.027, .029, .028, 16), std(0xffcf6a, { metalness: .7, roughness: .3 }));
    const star = inst(b, new THREE.PlaneGeometry(1, 1), card("etoile"), 1); put(star, 0, 0, -.074, .069, .06, 0, 0, .01); const n = 96, foam = inst(g, new THREE.SphereGeometry(1, 9, 7), std(0xffffff, { roughness: .7, emissive: 0xffa9cf, emissiveIntensity: .35 }), n), pud = inst(g, new THREE.SphereGeometry(1, 12, 8), std(0xffe3f0, { roughness: .5, emissive: 0xff9cc6, emissiveIntensity: .2 }), 16), rings = inst(g, new THREE.PlaneGeometry(1, 1), card("etoile"), 5), hic = burst(g, "bulle", 7, .1), dust = burst(g, "nuage", 10, .26), P = new THREE.Vector3(), Nk = new THREE.Vector3(); let Z = null, hb = 0; const HF = new Float32Array(16); foam.castShadow = true; tint(foam, n, [0xffffff, 0xffd6e8, 0xffb4d6]); tint(rings, 5, [0xffd25e, 0xfff2b0]); const past = Array.from({ length: n }, () => new THREE.Vector3());
    return { update() {}, rig(t) {
      if (!palm(c, "Right", A) || !palm(c, "Left", B)) return; const fly = seg(t, 3.22, 3.42), press = seg(t, .3, 2.3), jet = hump(t, 3.24, 3.3, 6, 6.25), gone = seg(t, 6.95, 7.1); if (fly && !Z) { Z = zone(c, -.65, .65, -.65, .8); for (let i = 0; i < 16; i++) HF[i] = Z.y(cos(i * 2.4) * .1275 * Math.sqrt(i), sin(i * 2.4) * .1275 * Math.sqrt(i)); hb = Z.sous(.52, .45, .12); } const sp = t > 6 && t < 6.3 ? (sin(t * 60) > 0 ? 1 : 0) : 1; P.copy(A).add(B).multiplyScalar(.5);
      if (gone < 1) b.position.copy(P); else { const f = min(1, (t - 7.1) / .5); b.position.set(.1 + .42 * f, .065 + hb + .25 * sin(f * PI), .25 + .2 * f); } const s = pop(t / .3) * (1 - seg(t, 7.65, 7.95)); b.rotation.set(gone < 1 ? .12 * (1 - fly) * sin(t * 26 + 1) : 0, gone < 1 ? 0 : .6, gone < 1 ? .1 * sin(t * 13) * (1 - fly) + PI * fly : PI / 2 + 5 * min(1, (t - 7.1) / .5)); b.scale.setScalar(max(.001, s * (1 + .1 * press * (1 - fly) * (.5 + .5 * sin(t * 50))))); juice.scale.y = max(.05, 1 - .9 * seg(t, 3.3, 6.1)); juice.position.y = gone < 1 && fly ? -.085 * (1 - juice.scale.y) + .06 * (1 - juice.scale.y) * 0 : -.16 * (1 - juice.scale.y);
      Nk.set(0, .18, 0).applyEuler(b.rotation).multiplyScalar(s).add(b.position); const cf = t - 3.25; if (cf < 0) { cap.position.copy(Nk); cap.rotation.copy(b.rotation); cap.scale.setScalar(max(.001, s)); } else { cap.visible = cf < 1.6; const ch = 1.4 + 1.6 * cf - 4.4 * cf * cf; cap.position.set(.3 + 1.1 * cf, ch > .15 || !cap.visible ? max(.02, ch) : max(.02 + solSous(c, .3 + 1.1 * cf, .6 + .4 * cf, .03), ch), .6 + .4 * cf); cap.rotation.set(cf * 14, 0, cf * 9); }
      foam.visible = t > 3.2 && t < 7.2; if (foam.visible) { const born = t * 60; for (let i = 0; i < n; i++) { const u = fract((t * 1.9) + i / n), a = i * 2.4, w = .012 + .26 * u * u, bt = t - u / 1.9; if (u < .06 || past[i].y === 0) past[i].copy(Nk); const v = past[i], live = bt > 3.24 && bt < 6.25 ? sp : 0, sf = Z ? Z.y(v.x + cos(a) * w, v.z + sin(a) * w) : 0, y = max(.03 + sf, v.y - 2.4 * u); put(foam, i, v.x + cos(a) * w * (y <= .031 + sf ? 1.5 : 1), y, v.z + sin(a) * w * (y <= .031 + sf ? 1.5 : 1), live * jet * (.022 + .075 * sin(min(1, u * 1.15) * PI) ** .8 * (.65 + .6 * seed(i))) + 1e-4); } done(foam); }
      const wet = seg(t, 3.5, 4.6) * (1 - seg(t, 7.3, 7.9)); pud.visible = wet > 0; if (wet) { for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .17 * Math.sqrt(i) * wet * .75; put(pud, i, cos(a) * r, .008 + HF[i], sin(a) * r, (.15 + .05 * sin(t * 5 + i)) * wet, 0, 0, 0, .045 * wet); } done(pud); } dust(t - 6.9, 0, .1, 0, .45, .75);
      const daze = hump(t, 6.98, 7.15, 7.7, 7.95); rings.visible = daze > 0; if (daze && bone(c, "Head", C)) { for (let i = 0; i < 5; i++) { const q = t * 4.5 + i / 5 * TAU; put(rings, i, C.x + cos(q) * .23, C.y + .27, C.z + sin(q) * .23, .09 * daze, 0, 0, q); } done(rings); hic(t - 7.35, C.x, C.y + .04, C.z + .16, .55, .16); } else hic(-1);
    }, dispose() { free(g); } };
  },
  s1_gateau(c) {
    const g = new THREE.Group(); c.root.add(g); if (c.isLobbyModel) g.scale.y = CAKE_LOB; const cols = [0xff9cc6, 0xfff1df, 0x9fe6df], T = R_TIER.map((r, i) => { const q = new THREE.Group(), h = H_TIER[i]; g.add(q); const m = add(q, lathe([[0, 0], [r, 0], [r + .008, .012], [r, h - .03], [r - .012, h - .008], [r - .035, h], [0, h]], 48), std(cols[i], { roughness: .55 })); m.receiveShadow = true;
      const k = 10 - i * 2, pt = [], N1 = 96; for (let j = 0; j <= N1; j++) { const a = j / N1 * TAU; pt.push(.035 + .055 * (.5 + .5 * cos(a * k)) ** 2 * (.7 + .3 * cos(a * 3 + i))); } const pos = [], idx = []; for (let j = 0; j <= N1; j++) { const a = j / N1 * TAU, x = cos(a), z = sin(a); pos.push(x * (r - .04), h + .006, z * (r - .04), x * (r + .004), h + .001, z * (r + .004), x * (r + .017), h - .02, z * (r + .017), x * (r + .016), h - pt[j] * .75, z * (r + .016), x * (r + .003), h - pt[j], z * (r + .003)); if (j < N1) for (let e = 0; e < 4; e++) { const p = j * 5 + e; idx.push(p, p + 1, p + 5, p + 1, p + 6, p + 5); } } const ge = new THREE.BufferGeometry(); ge.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); ge.setIndex(idx); ge.computeVertexNormals(); add(q, ge, std(i === 1 ? 0xff6fae : 0xffffff, { roughness: .22, side: THREE.DoubleSide })); return q; });
    const nc = 42, cream = inst(g, new THREE.SphereGeometry(1, 12, 9), std(0xffffff, { roughness: .6, emissive: 0xffd0e6, emissiveIntensity: .18 }), nc), ca = 14, wax = tint(inst(g, new THREE.CylinderGeometry(.011, .011, .1, 10), std(0xffffff, { roughness: .35 }), ca), ca, [0xff6fae, 0x57d8d2, 0xffd25e]), fire = tint(inst(g, new THREE.PlaneGeometry(1, 1), card("etoile"), ca), ca, [0xffe08a, 0xfff6cf]), sparks = tint(inst(g, new THREE.PlaneGeometry(1, 1), card("etoile"), 48), 48, [0xfff2b0, 0xffb4d6, 0xffffff]), HP = new Float32Array(90), conf = confetti(g, 90, HP), pops = burst(g, "nuage", 12, .22), guns = [[-.75, .1, .15], [.75, .1, .15]];
    const slots = [[0, 9], [1, 5]].flatMap(([i, n1]) => Array.from({ length: n1 }, (_, j) => [i, (j + .5) / n1 * TAU + i * .3]));
    // le gâteau se pose sur le sol qu'on voit, celui qui est dessus monte avec lui (leve) ; les confettis retombent chacun à leur place
    const fx = { leve: 0 }, sol = suitSol(c, () => { g.position.y = fx.leve = socle(c, 0, 0, .55, .55); }); let lu = false;
    return Object.assign(fx, { update(t) {
      sol(t); let y = 0; const base = [], K = []; for (let i = 0; i < 3; i++) { const u = tierUp(t, i), q = T[i], sq = t > T_TIER[i] ? .16 * exp(-(t - T_TIER[i]) * 5) * cos((t - T_TIER[i]) * 26) : 0; q.visible = u > .01; q.position.y = y; q.scale.set(max(.001, min(1.06, u) * (1 + sq)), max(.001, u), max(.001, min(1.06, u) * (1 + sq))); base.push(y); K.push(min(1.05, u)); y += H_TIER[i] * u; }
      for (let j = 0; j < nc; j++) { const i = j < 20 ? 0 : j < 34 ? 1 : 2, n1 = [20, 14, 8][i], a = (j - [0, 20, 34][i]) / n1 * TAU, r = R_TIER[i] + .012, k = K[i]; put(cream, j, cos(a) * r * k, base[i] + .022 * k, sin(a) * r * k, (i ? .036 : .046) * k, 0, 0, 0, (i ? .032 : .04) * k); } done(cream);
      for (let j = 0; j < ca; j++) { const [i, a] = slots[j], lit = seg(t, 2.6 + j * .09, 2.75 + j * .09) * (1 - seg(t, 7.1, 7.25)), r = (R_TIER[i] - .055) * K[i], k = K[i] * seg(t, 1.6, 1.85), h = base[i] + H_TIER[i] * K[i]; put(wax, j, cos(a) * r, h + .05 * k, sin(a) * r, k); put(fire, j, cos(a) * r, h + .125 * k, sin(a) * r, (.085 + .03 * sin(t * 40 + j * 2)) * lit, 0, 0, t * 5 + j); } done(wax); done(fire);
      const show = hump(t, 2.8, 3.2, 6.6, 7.1) * (1 + .6 * hump(t, 5.6, 5.75, 6.3, 6.8)); sparks.visible = show > 0; if (show) { for (let j = 0; j < 48; j++) { const [i, a] = slots[j % ca], u = fract(t * 1.5 + seed(j)), q = seed(j + 7) * TAU, r = (R_TIER[i] - .055), h = base[i] + H_TIER[i] + .13; put(sparks, j, cos(a) * r + cos(q) * .16 * u, h + (.3 * u - .28 * u * u) * show, sin(a) * r + sin(q) * .16 * u, .05 * (1 - u) * show, 0, 0, q + t * 6); } done(sparks); }
      const f = t - 5.62; if (f > 0 && !lu) { lu = true; retombe(c, HP, guns, .75, fx.leve); } conf(f, guns, .75, 1.7, 2.3); const e = T_TIER.findLastIndex(q => t > q); pops(t > 7.35 ? (t - 7.35) * 1.8 : e >= 0 && t < 2 ? (t - T_TIER[e]) * 2.2 : -1, 0, t > 7.35 ? .2 : base[max(0, e)] + .05, 0, .35, t > 7.35 ? .7 : R_TIER[max(0, e)] * 1.5);
    }, dispose() { free(g); } });
  },
};

// ---------- Musiques ----------
const scores = {
  s1_coulis(K) { // funk sirupeux : basse élastique, claquements de doigts, clavier chaud
    const b = B_COUL, ln = [[0, 38, .4], [.75, 38, .2], [1.5, 41, .4], [2, 43, .3], [2.75, 45, .2], [3.25, 43, .4]], ch = [[62, 65, 69, 72], [60, 64, 67, 71], [58, 62, 65, 69], [57, 61, 64, 67]], mel = [[0, 81], [.5, 79], [.75, 77], [1.5, 74], [2.5, 77], [3, 79], [3.75, 74]];
    for (let r = 0; r < 4; r++) { const t = r * 4 * b, s = [0, -2, -4, -5][r]; for (const [q, m, l] of ln) K.bass(t + q * b, m + s, l * b, "sawtooth", r === 2 ? 1500 : 750, 1); K.keys(t + b * .5, ch[r], b * .8, 1.2); K.keys(t + b * 2.25, ch[r], b * .4, 1); K.glide(t, r % 2 ? 86 : 62, r % 2 ? 62 : 86, b * 3.6, .35); for (let i = 0; i < 4; i++) { K.kick(t + i * b, i % 2 ? .45 : .95); if (i % 2) K.clap(t + i * b, .7); for (const q of [0, .5, .75]) K.hat(t + (i + q) * b, q === .5, .8); } if (r > 1) for (const [q, m] of mel) K.pluck(t + q * b, m + s, b * .3, .8, "triangle"); }
    [74, 77, 81, 86].forEach((m, i) => K.pluck(15 * b + i * .07, m, .3, 1, "triangle")); K.glide(15.3 * b, 74, 98, .5, .4);
  },
  s1_piste(K) { // électro de tarmac : grosse caisse à tous les temps, sirène pastel, coupure avant le décollage
    const b = B_PISTE, rf = [57, 57, 60, 57, 64, 62, 60, 55]; for (let i = 0; i < 14; i++) { const t = i * b, r = [33, 33, 29, 31][floor(i / 4) % 4]; K.kick(t, 1); K.hat(t + b / 2, true, 1); if (i % 2) K.clap(t, .8); for (const q of [.25, .5, .75]) K.bass(t + q * b, r + (q === .75 ? 12 : 0), b * .2, "sawtooth", 1100, .85); for (let q = 0; q < 2; q++) K.pluck(t + q * b / 2, rf[(i * 2 + q) % 8] + 12 + (i > 7 ? 12 : 0), b * .22, 1.1, "square"); if (i % 4 === 0) K.chord(t, [r + 24, r + 28 - (r === 33 ? 1 : 0), r + 31], b * 1.4, 1, 2200); }
    for (let i = 0; i < 8; i++) K.snare(12 * b + i * b / 4, .2 + .08 * i); K.souffle(12 * b, b * 2, 500, 6000, .5); K.kick(14 * b, 1.2); K.chord(14 * b, [57, 60, 64, 69], b * 1.6, 1.6, 4000); K.glide(14 * b, 57, 93, b * 1.8, .7, "sawtooth"); K.souffle(14 * b, b * 2, 5000, 700, .9);
  },
  s1_patin(k0) { // valse de boîte à musique, puis tourbillon de clochettes (instruments doux : joués plus fort)
    const K = { ...k0, pluck: (d, m, l, v, w) => k0.pluck(d, m, l, v * 1.9, w), chord: (d, n, l, v, h) => k0.chord(d, n, l, v * 1.7, h) };
    const b = B_PATIN, ch = [[53, 69, 72, 77], [50, 65, 69, 74], [55, 67, 70, 74], [48, 64, 67, 70]], mel = [[0, 84], [2, 81], [3, 86], [5, 82], [6, 81], [7, 82], [8, 84], [9.2, 77], [12, 84], [13, 86], [14, 88]]; for (let i = 0; i < 21; i++) { const c = ch[floor(i / 3) % 4], t = i * b; if (i % 3 === 0) { K.bass(t, c[0] - 12, b * 1.7, "triangle", 420, .7); K.chord(t, c.slice(1), b * 2.6, .5, 1300); } else for (const m of c.slice(1)) K.pluck(t, m, b * .2, .4, "triangle"); }
    for (const [q, m] of mel) { K.pluck(q * b, m, .5, 1, "sine"); K.pluck(q * b, m + 12, .3, .45, "sine"); } for (const q of [0, .72, 1.44, 2.16]) K.souffle(q, .5, 3500, 5200, .22); K.glide(3.02, 65, 89, .5, .3); K.souffle(3.88, .5, 6500, 2500, .5); for (let i = 0; i < 26; i++) K.pluck(5 + i * .068, 77 + [0, 4, 7, 12, 16, 12, 7, 4][i % 8] + (i > 15 ? 5 : 0), .2, .6, "sine"); [77, 81, 84, 89].forEach((m, i) => K.pluck(6.95 + i * .05, m, .8, 1, "sine")); K.chord(6.95, [53, 65, 69, 72, 77], .8, 1.1, 2600);
  },
  s1_tapemain(K) { // comptine de cour de récré : tout est frappé dans les mains
    const b = B_TAPE, mel = [79, 79, 76, 81, 79, 76, 76, 0, 79, 79, 76, 81, 79, 74, 72, 0], ro = [48, 48, 45, 45, 53, 53, 55, 55]; for (let i = 0; i < 16; i++) { const t = i * b, k = TAPE[i % 8]; if (k === "T") { K.kick(t, .8); K.snare(t, .35); } else K.clap(t, k === "C" ? .55 : 1.1); K.kick(t, i % 2 ? .3 : .7); K.bass(t, ro[i % 8] - 12, b * .6, "triangle", 500, .9); K.hat(t + b / 2, false, 1.1); K.pluck(t + b / 2, ro[i % 8] + 16, b * .3, .5, "triangle"); if (mel[i]) { K.lead(t, mel[i], b * .55, .7); K.pluck(t, mel[i] + 12, .15, .5, "sine"); } if (i % 4 === 3) K.pluck(t + b / 2, (mel[i] || 74) + 3, .12, .7, "triangle"); }
    K.glide(6.4, 60, 84, .42, .5); K.clap(6.98, 1.6); K.clap(7, 1.2); K.kick(6.98, 1); [72, 76, 79, 84].forEach((m, i) => { K.pluck(6.98 + i * .07, m, .4, 1, "triangle"); }); K.chord(6.98, [60, 64, 67, 72], .9, 1.2);
  },
  s1_corde(K) { // marche de kermesse : tambour, ho hisse graves, tension, puis la chute
    const s = .75, ro = [43, 43, 48, 43, 46, 41, 43, 50], mel = [67, 70, 74, 70, 72, 69, 67, 74]; for (let i = 0; i < 8; i++) { const t = .6 + i * s; K.kick(t, 1); K.bass(t, ro[i] - 12, s * .4, "sawtooth", 600, 1); K.chord(t + s * .3, [ro[i], ro[i] + 7, ro[i] + 12], s * .3, 1.2, 1100); K.snare(t + s / 2, .5); K.snare(t + s * .75, .25); K.lead(t, mel[i], s * .22, .7); K.lead(t + s / 2, mel[i] + (i % 2 ? -2 : 3), s * .18, .6); }
    for (let i = 0; i < 16; i++) K.snare(6.5 + i * .075, .12 + .03 * i); K.glide(6.5, 50, 74, 1.18, .5, "sawtooth"); K.pluck(7.7, 96, .08, 1.3, "square"); K.glide(7.72, 86, 50, .26, .8); K.kick(7.98, 1.4); K.snare(7.98, .9); K.souffle(7.98, .35, 900, 200, .8); [79, 78, 77, 76].forEach((m, i) => K.lead(8.45 + i * .24, m - 12, i === 3 ? .5 : .16, .7)); for (let i = 0; i < 5; i++) K.pluck(8.3 + i * .17, 88 + (i % 2) * 3, .08, .35, "sine");
  },
  s1_pinata(K) { // pas de loup en pizzicati, deux coups dans le vide, puis la fête
    const b = .3, wk = [45, 52, 48, 52, 44, 52, 47, 52]; K.glide(.05, 64, 84, 1.2, .35); for (let i = 0; i < 19; i++) { const t = .2 + i * b; if (t > 4.3 && t < 5) continue; K.pluck(t, wk[i % 8] + 12, .1, 1, "triangle"); K.bass(t, wk[i % 8] - 12, .14, "triangle", 400, .7); if (i % 2) K.hat(t, false, 1); } for (const t of [1.78, 3.08]) { K.souffle(t, .45, 700, 3800, 1); K.pluck(t + .55, 60, .1, .8); K.pluck(t + .68, 56, .16, .8); } K.glide(4.15, 62, 76, .26, .35); K.kick(4.43, 1.1); K.glide(4.44, 84, 60, .3, .7); K.glide(4.76, 78, 64, .22, .4);
    for (let i = 0; i < 9; i++) K.snare(5.05 + i * .08, .15 + .06 * i); K.souffle(5.76, .24, 700, 5000, 1.1); K.kick(6, 1.5); K.snare(6, 1.2); K.clap(6.02, 1.2); K.souffle(6, .6, 6000, 900, .9); const e = 6.05, q = .19, m = [81, 81, 85, 88, 86, 85, 83, 86, 85, 83, 81, 88, 93]; m.forEach((x, i) => { K.lead(e + i * q, x - 12, q * .7, .8); K.lead(e + i * q, x - 8 - (i % 3 ? 1 : 0), q * .7, .4); if (i % 2 === 0) { K.kick(e + i * q, .8); K.bass(e + i * q, [45, 45, 50, 52, 50, 52, 45][i / 2] - 12, q, "triangle", 600, 1); } else { K.clap(e + i * q, .5); K.chord(e + i * q, [57, 61, 64, 69], q * .5, 1, 2600); } }); K.chord(e + 13 * q, [57, 61, 64, 69, 73], .3, 1.4, 3500); for (let i = 0; i < 10; i++) K.pluck(6.55 + i * .1 + .03 * seed(i), 92 + floor(8 * seed(i + 2)), .04, .35, "sine");
  },
  s1_fuseesoda(K) { // shaker, silence louche, jet continu avec sirène, panne, chute en sifflet
    for (let i = 0; i < 20; i++) { K.hat(i * .1208, i % 4 === 0, 2 + .05 * i); if (i % 4 === 0) { K.bass(i * .1208, 40 + floor(i / 4), .15, "triangle", 500, .9); K.pluck(i * .1208, 64 + floor(i / 4) * 2, .1, .8); } } for (const t of [2.55, 2.75]) K.pluck(t, 91, .04, .6, "sine"); for (let i = 0; i < 8; i++) K.pluck(2.95 + i * .035, 70 + i * 2, .03, .7); K.kick(3.25, 1.3); K.clap(3.25, 1.4); K.souffle(3.25, 2.85, 1600, 4200, 1.1); K.glide(3.25, 55, 84, .9, .5);
    const b = .19; for (let i = 0; i < 14; i++) { const t = 3.45 + i * b; K.kick(t, i % 2 ? 0.35 : .9); K.hat(t + b / 2, false, 1); K.lead(t, [76, 79, 83, 79, 76, 81, 84, 81, 78, 81, 86, 81, 83, 88][i], b * .7, .7); K.bass(t, [40, 40, 45, 45, 42, 47, 47][floor(i / 2)] - 12, b * .8, "sawtooth", 900, .9); } for (let i = 0; i < 4; i++) K.souffle(6.12 + i * .06, .03, 2000, 1200, .8); K.pluck(6.4, 88, .08, .8, "sine"); K.glide(6.55, 93, 52, .36, .9); K.kick(6.91, 1.6); K.snare(6.91, 1); K.souffle(6.91, .4, 1200, 250, 1); K.glide(7.35, 58, 70, .12, .7); [72, 76, 79].forEach((m, i) => K.pluck(7.6 + i * .06, m, .25, .8, "triangle"));
  },
  s1_gateau(K) { // roulement, trois paliers, fanfare de victoire
    for (let i = 0; i < 10; i++) K.snare(i * .042, .08 + .03 * i); [[.45, 60], [.85, 65], [1.25, 69]].forEach(([t, m]) => { K.kick(t, 1.1); K.glide(t, m, m + 12, .22, .5); K.chord(t, [m, m + 4, m + 7], .25, 1.3, 2600); }); const b = .25, m = [[1.9, 77, .2], [2.15, 77, .1], [2.27, 77, .1], [2.4, 81, .4], [2.9, 79, .2], [3.15, 81, .2], [3.4, 84, .4], [3.9, 82, .2], [4.15, 79, .2], [4.4, 77, .3], [4.7, 79, .2], [4.95, 81, .2], [5.2, 82, .2], [5.42, 84, .16], [5.62, 89, 1.3]]; for (const [t, n, l] of m) { K.lead(t, n, l, 1); K.lead(t, n - (n === 89 ? 5 : 4), l, .5); K.keys(t, [n - 12, n], l, .8); }
    [[1.9, 41], [2.4, 45], [2.9, 48], [3.4, 45], [3.9, 46], [4.4, 41], [4.9, 48], [5.62, 41]].forEach(([t, r]) => { K.kick(t, .9); K.bass(t, r - (r > 43 ? 12 : 0), .4, "sawtooth", 700, 1); K.chord(t, [r + 12, r + 16, r + 19, r + 24], .4, 1, 2400); }); for (let t = 2.15; t < 5.4; t += .5) { K.snare(t, .55); K.hat(t + b, true, .8); } for (let i = 0; i < 14; i++) K.pluck(2.6 + i * .09, 84 + [0, 5, 9, 12][i % 4], .06, .3, "sine"); K.clap(5.62, 1.6); K.souffle(5.62, .8, 5000, 900, .9); K.chord(5.62, [53, 60, 65, 69, 72, 77], 1.4, 1.5, 3600); [89, 93, 96, 101].forEach((n, i) => K.pluck(5.7 + i * .09, n, .5, .7, "sine")); K.glide(7.35, 77, 53, .4, .4);
  },
};
export const spectacleMusic = Object.fromEntries(Object.keys(scores).map(id => [id, (K, from = 0) => { // `from` : instant rejoint quand on entre dans un duo déjà lancé
  if (!(from > .05)) return scores[id](K); const L = {}; for (const f in K) L[f] = (d, ...a) => { if (d >= from) K[f](d - from, ...a); }; scores[id](L);
}]));

// Aides partagées avec les emotes de la vague 3 (vague3/emotes*.js).
export { bump, kick, rot, turn, dir, both, faceOf, bone, span, done, tint, stripes, confetti, nimbo, partner, headFit, SWEET };
