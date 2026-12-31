// Vague 3, lot « emotes-b », « Entre potes » : une photo de groupe, un jury, un « un, deux, trois… soleil » et la galette des rois.
// Repère du personnage : +Z devant, +X à sa gauche, sol à 0. Tout est créé au lancement de l'emote et rendu à la fin.
// Ce fichier n'importe JAMAIS character.js, audio.js, faces.js ni vague3/emotes.js.
// Contrôle du lot : LOT=emotes-b node --test --test-force-exit test/vague3.test.cjs
import * as THREE from "three";
import { ease, seg, hump, lerp, fract, pop, seed, mix3, std, inst, put, card, palm, burst, together } from "../sugarAtelierEmotes.js";
import { bump, turn, faceOf, bone, done, confetti, nimbo } from "../sugarSpectacle.js";
import { model, plate, starShape, heartShape, roundRect, rbox, ball, cyl, ring, lathe, limb, tube, loft, sheet, fade } from "../sugarAtelier.js";
import { ajouteEffets } from "../sugarAtelierEffets.js";
import { poseHand } from "../hands.js";
const { sin, cos, PI, min, max, abs, floor, exp, atan2, hypot, sign } = Math, TAU = PI * 2;

/** Liste : identifiant, nom et vente sont fixés par le plan de la vague. */
export const EMOTES = [
  { id: "s1_photobande", label: "Photo de bande", icon: "📸", dur: 9, music: true },
  { id: "s1_juges", label: "Les juges sont formels", icon: "🔟", dur: 7, music: true, shop: true },
  { id: "s1_soleil123", label: "Un, deux, trois… soleil !", icon: "☀️", dur: 9.6, music: true },
  { id: "s1_feve", label: "J’ai la fève !", icon: "👑", dur: 9, music: true, shop: true },
];

// ============================== À plusieurs ==============================
/** Dernier instant où l'on peut encore entrer dans le numéro d'un autre : après, on lance le sien. */
const ENTREE = { s1_photobande: 3.1, s1_juges: 1.9, s1_soleil123: 5.6, s1_feve: 4.4 };
/** Entre dans la bande la plus proche, ou en crée une. Le premier lancé est le chef (rang 0), les suivants prennent les rangs 1 à 4 ; tous partagent son horloge. */
function bande(id, c) {
  const me = { id, c, rang: 0, chef: null, lieu: new THREE.Vector3(), place: new THREE.Vector3() }; let chef = null, d = 6, pris = 0;
  for (const o of together) if (o.id === id && o.chef === o && o.c !== c && o.c.root.parent && o.c.root.parent === c.root.parent && o.c.overlay?.id === id && o.c.overlay.t < ENTREE[id]) { const q = o.c.root.position.distanceTo(c.root.position); if (q < d) { d = q; chef = o; } }
  me.chef = chef || me;
  if (chef) { for (const o of together) if (o.chef === chef) pris |= 1 << o.rang; me.rang = 1; while (me.rang < 4 && pris & 1 << me.rang) me.rang++; if (c.overlay) c.overlay.t = chef.c.overlay.t; }
  together.add(me); if (c.overlay) { c.overlay.rang = me.rang; if (me.rang) c.overlay.faceId = id + "_" + me.rang; } return me;
}
/** Le premier encore présent : c'est lui qui montre l'accessoire commun, même si le chef est parti. */
const tient = me => { for (const o of together) if (o.chef === me.chef) return o === me; return true; };
const combien = me => { let n = 0; for (const o of together) if (o.chef === me.chef) n++; return n; };
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), HP = new THREE.Vector3(), HQ = new THREE.Quaternion(), RQ = new THREE.Quaternion(), COL = new THREE.Color();
/** Angle, dans le repère du personnage, vers un point du monde. */
const cap = (c, p) => { X.copy(p); c.root.worldToLocal(X); return hypot(X.x, X.z) < .05 ? 0 : atan2(X.x, X.z); };
const pli = a => atan2(sin(a), cos(a));
/** Le voisin le plus proche : +1 à gauche, -1 à droite, une fois le corps tourné de a. */
function cote(me, a) { let best = 9, s = 1; for (const o of together) if (o !== me && o.chef === me.chef) { X.copy(o.c.root.position); me.c.root.worldToLocal(X); const d = hypot(X.x, X.z); if (d < best) { best = d; s = sin(atan2(X.x, X.z) - a) < 0 ? -1 : 1; } } return s; }
/** Rend tout ce que l'emote a créé ; les modèles sculptés, partagés entre tous les joueurs, restent en mémoire comme ceux des sacs. */
const rends = g => { g.removeFromParent(); g.traverse(m => { if (m.isInstancedMesh) m.dispose(); if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); if (m.material && !m.material.userData.shared) { m.material.map?.userData.mien && m.material.map.dispose(); m.material.dispose(); } }); };

// ============================== Aides de jeu d'acteur ==============================
// Une main suit une suite de clés : [instant d'arrivée, durée du geste, position, doigts, paume, forme, bosse du trajet, repère ("head"), dépassement].
const CASES = Array.from({ length: 40 }, () => ({ p: [0, 0, 0], f: [0, 0, 0], n: [0, 0, 0], k: 0, curl: "loose", at: undefined })); let cas = 0;
const file3 = (o, a, b, k) => { o[0] = a[0] + (b[0] - a[0]) * k; o[1] = a[1] + (b[1] - a[1]) * k; o[2] = a[2] + (b[2] - a[2]) * k; };
/** Main à l'instant t. s = -1 pour la droite (les clés sont écrites pour la gauche, on les retourne). Changer de repère passe par un relâchement du poignet. */
function main(L, t, w, s = 1, y = 0) {
  const h = CASES[cas = (cas + 1) % 40]; let i = 0; while (i < L.length - 1 && t >= L[i + 1][0] - L[i + 1][1]) i++;
  const b = L[i], a = L[max(0, i - 1)], q = min(1, max(0, (t - b[0] + b[1]) / b[1])), k = b[8] ? pop(q) : ease(q), arc = sin(PI * ease(q));
  h.at = b[7]; h.curl = q > .45 ? b[5] : a[5]; h.k = w;
  if (a[7] !== b[7] && q < 1) { const u = q < .5 ? a : b; h.at = u[7]; h.k = w * (q < .5 ? 1 - ease(q * 2) : ease(q * 2 - 1)); for (let j = 0; j < 3; j++) { h.p[j] = u[2][j]; h.f[j] = u[3][j]; h.n[j] = u[4][j]; } }
  else { file3(h.p, a[2], b[2], k); file3(h.f, a[3], b[3], min(1, k)); file3(h.n, a[4], b[4], min(1, k)); if (b[6]) { h.p[0] += b[6][0] * arc; h.p[1] += b[6][1] * arc; h.p[2] += b[6][2] * arc; } }
  if (s < 0) { h.p[0] *= -1; h.f[0] *= -1; h.n[0] *= -1; } if (!h.at) h.p[1] += y; return h;
}
/** Valeur qui passe en douceur par une suite de points : [t0, v0, t1, v1, …]. */
const suite = (L, t) => { let i = 0; while (i < L.length - 2 && t >= L[i + 2]) i += 2; return i >= L.length - 2 ? L[i + 1] : t <= L[0] ? L[1] : lerp(L[i + 1], L[i + 3], ease((t - L[i]) / (L[i + 2] - L[i]))); };
const saut = (t, a, d) => { const u = (t - a) / d; return u <= 0 || u >= 1 ? 0 : 4 * u * (1 - u); };
/** Petits pas pendant que le corps pivote : chaque pied se lève à son tour, rien ne glisse. q : avancée du pivot, de 0 à 1. */
const pas = (feet, q, a) => { const h = .085 * min(1, abs(a)) * sin(q * TAU); if (q > 0 && q < 1) { feet.R[1] += max(0, h); feet.L[1] += max(0, -h); } return feet; };
const appuis = (x = .16, z = .05, y = 0) => ({ R: [-x, .125 + y, -z], L: [x, .125 + y, z] });
const BRAS = V => ({ R: [V(-.45, -.8, .3), V(.05, .1, .9)], L: [V(.45, -.8, .3), V(-.05, .1, .9)] });
const REPOS = [[.235, .93, .1], [-.05, -1, .22], [-1, .05, -.1]], HANCHE = [[.205, 1.09, .07], [-.3, -.72, .5], [-1, .02, -.1]];
const CROISE_D = [[-.1, 1.19, .18], [-.85, .3, -.45], [-.3, .15, -1]], CROISE_G = [[-.125, 1.27, .185], [-.8, .12, -.72], [-.65, .1, -.75]];
const cle = (t, d, H, curl, arc, at, vif) => [t, d, H[0], H[1], H[2], curl, arc, at, vif];
const POUCE = { Index: [1.2, 1.5, .9], Middle: [1.2, 1.5, .9], Ring: [1.2, 1.5, .9], Pinky: [1.2, 1.5], Thumb: [-.25, -.1, 0] };
/** Pouce levé : la forme existe sur les mains sculptées, sinon on replie les quatre doigts. */
const pouce = (c, side, k) => { if (k < .05) return; if (c.model?.hands) { poseHand(c.model.hands, side, "thumb", k); c.bones[side + "Hand"].updateMatrixWorld(true); } else c.shapeHand?.(side, POUCE, k); };

// ============================== Dessins de particules ==============================
ajouteEffets({ dessins: {
  eb_eclat(g) { const d = g.createRadialGradient(0, 0, 0, 0, 0, 62); [[0, 1], [.12, .98], [.26, .62], [.45, .27], [.7, .08], [1, 0]].forEach(([u, a]) => d.addColorStop(u, "rgba(255,255,255," + a + ")")); g.fillStyle = d; g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.fill(); for (let i = 0; i < 8; i++) { const L = i % 2 ? 36 : 61, e = g.createLinearGradient(0, 0, 0, -L); e.addColorStop(0, "rgba(255,255,255,.95)"); e.addColorStop(.45, "rgba(255,255,255,.5)"); e.addColorStop(1, "rgba(255,255,255,0)"); g.save(); g.rotate(i * PI / 4); g.fillStyle = e; g.beginPath(); g.moveTo(-3.4, 0); g.lineTo(0, -L); g.lineTo(3.4, 0); g.fill(); g.restore(); } },
} });

// ============================== 1. Photo de bande ==============================
const FLASH = 3.8, BIPS = [1, 1.6, 2.1, 2.5, 2.8, 3.02, 3.2, 3.34, 3.46, 3.56, 3.65, 3.72];
/** Entre l'éclair et 5 s, plus rien ne bouge. */
const gel = t => t < FLASH ? t : t < 5 ? FLASH : t - 1.2;
const saute = t => saut(t, FLASH - .3, .6);
const PB = {
  R0: [cle(0, .1, REPOS, "loose"), [.72, .42, [.12, .17, .11], [-.5, .75, -.35], [-.4, -.55, -.7], "flat", null, "head"], [1.12, .34, [.15, .12, -.05], [-.15, .35, -.9], [-.85, -.3, 0], "flat", [.03, .03, 0], "head"], cle(1.72, .5, CROISE_D, "loose"), [3.4, .36, [.43, 1.44, .27], [-.35, .1, .9], [-.92, 0, -.35], "fist", [0, -.13, .06], undefined, 1], cle(5.5, .45, HANCHE, "loose"), [6.5, .42, [.02, -.125, .155], [-.55, .5, -.35], [-.1, .75, -.65], "hold", null, "head"], [7.45, .5, [.24, 1.07, .4], [-.1, .55, .8], [-.8, .1, -.3], "hold"], [7.95, .4, [-.06, 1.3, .2], [-.95, -.15, -.15], [0, 0, -1], "flat", [0, .02, .1]], [8.14, .12, [-.06, 1.3, .25], [-.95, -.15, -.15], [0, 0, -1], "flat"], [8.24, .1, [-.06, 1.3, .2], [-.95, -.15, -.15], [0, 0, -1], "flat"], cle(8.8, .42, REPOS, "loose")],
  L0: [cle(0, .1, REPOS, "loose"), cle(.7, .4, HANCHE, "loose"), cle(1.66, .44, CROISE_G, "flat"), cle(5.55, .45, HANCHE, "loose"), cle(8.75, .5, REPOS, "loose")],
  vee: s => [cle(0, .1, REPOS, "loose"), [s ? 1.35 : 1.2, .45, [.29, 1.42, .3], [.12, 1, .05], [-.15, 0, 1], "vee", [.05, 0, .08], undefined, 1], [2.1, .22, [s ? .3 : .16, s ? 1.4 : 1.5, .32], [s ? .3 : -.75, 1, .05], [-.1, 0, 1], "vee"], [2.8, .22, [s ? .16 : .3, s ? 1.5 : 1.4, .32], [s ? -.75 : .3, 1, .05], [-.1, 0, 1], "vee"], [3.4, .28, [.34, 1.4, .3], [.3, 1, .05], [-.2, 0, 1], "vee", [0, -.06, 0], undefined, 1]],
  montre: [cle(5.7, .45, [[.2, 1.42, .47], [-.05, .12, 1], [-1, -.3, 0]], "point", [0, .04, 0]), cle(6.6, .4, [[.11, 1.1, .2], [-.95, -.1, .2], [0, .1, -1]], "flat"), cle(8.7, .5, REPOS, "loose")],
  ventre: [cle(5.8, .5, [[.1, 1.12, .2], [-.95, .1, .2], [0, .1, -1]], "flat"), cle(8.75, .5, REPOS, "loose")],
  oreille: [cle(0, .1, REPOS, "loose"), [2.6, 1.1, [.5, 1.5, .06], [.25, 1, .05], [0, 0, 1], "vee", [.02, .02, .1]], [3.3, .45, [.52, 1.76, .02], [.16, 1, .08], [0, 0, 1], "vee", null, undefined, 1]],
  chut: [cle(0, .1, REPOS, "loose"), [1.7, .5, [-.015, -.055, .175], [-.35, 1, .05], [-.75, 0, -.6], "point", null, "head"], [3.3, .35, [.05, -.05, .165], [-.85, .55, -.05], [-.1, .05, -1], "flat", null, "head"]],
  elan: [cle(0, .1, REPOS, "loose"), [1.2, .5, [.06, 1.17, .34], [-.35, .45, .75], [-1, .2, 0], "flat"], [2.95, .4, [.36, 1.02, -.22], [.1, -.8, -.6], [-1, 0, 0], "loose"], [3.72, .22, [.5, 1.84, .1], [.45, 1, .1], [-.4, 0, 1], "flat"], [4.2, .3, [.52, 1.5, .16], [.6, .8, .1], [-.3, .2, 1], "flat"]],
  visiereR: [cle(0, .1, REPOS, "loose"), [1.05, .5, [.075, .125, .165], [-.92, .1, .15], [.05, -1, .15], "flat", null, "head"], [4.62, .42, [.42, 1.72, .24], [.15, 1, .15], [-.2, 0, 1], "flat"], [5.75, .4, [.015, .05, .18], [-.75, .75, -.05], [0, .1, -1], "flat", null, "head"], [6.9, .5, [.1, 1.12, .2], [-.95, .1, .2], [0, .1, -1], "flat"], cle(8.75, .5, REPOS, "loose")],
  visiereL: [cle(0, .1, REPOS, "loose"), cle(1.0, .45, HANCHE, "loose"), [4.66, .42, [.42, 1.72, .24], [.15, 1, .15], [-.2, 0, 1], "flat"], cle(5.9, .5, HANCHE, "loose"), cle(8.75, .5, REPOS, "loose")],
};
PB.R1 = [...PB.vee(0), ...PB.montre]; PB.L1 = [...PB.vee(1), ...PB.ventre]; PB.A2 = [...PB.oreille, ...PB.ventre]; PB.B2 = [...PB.chut, ...PB.montre]; PB.A3 = [...PB.elan, ...PB.montre]; PB.B3 = [...PB.elan, ...PB.ventre];

/** Pose du chef : il se recoiffe, croise les bras, et lève le pouce pile pour l'éclair. */
function chefPhoto(t, V, w) {
  const q = gel(t), g = t < 1.5 ? 0 : 1, beat = sin((q - 1.6) * 3.1) * hump(t, 1.7, 2, 3, 3.3), coup = hump(t, 3.05, 3.2, 3.24, 3.4), fier = hump(t, 3.25, 3.42, 5, 5.45), voit = seg(t, 5.3, 6), sourcil = hump(t, 6.75, 6.95, 7.15, 7.4), oui = hump(t, 7.05, 7.2, 7.75, 7.95) * sin((t - 7.05) * 13), range = hump(t, 7.7, 8, 8.4, 8.7);
  return { arms: BRAS(V), hands: { R: main(PB.R0, t, w, -1), L: main(PB.L0, t, w) }, feet: appuis(.17, .06), flat: .4, bob: .012 * abs(beat) * w,
    drop: (.03 + .05 * coup) * w, sway: (.34 * hump(t, 1.35, 1.8, 5, 5.5) + .05 * beat) * w, roll: (.035 * beat - .05 * fier) * w,
    spine: [-.09 * g * (1 - voit) - .05 * fier + .13 * voit * (1 - sourcil) - .06 * sourcil + .05 * range, -.1 * fier],
    head: [.05 * g + .07 * fier + .16 * hump(t, .55, .75, 1.05, 1.3) - .02 * voit + .1 * sourcil + .12 * oui - .28 * range, -.26 * hump(t, 1.35, 1.8, 5, 5.5) + .24 * hump(t, .5, .75, 1.05, 1.35)] };
}
/** Double V, un peu accroupi, qui change de pose à chaque bip. */
function veePhoto(t, V, w) {
  const q = gel(t), r = suite([1.8, 1, 2.1, -1, 2.55, -1, 2.8, 1, 3.15, 1, 3.4, -1], q) * hump(t, 1, 1.3, 5, 5.4), bas = hump(t, 1, 1.3, 5, 5.4), hop = saut(q, 1.88, .22) + saut(q, 2.58, .22) + saut(q, 3.14, .24);
  return { arms: BRAS(V), hands: { R: main(PB.R1, t, w, -1), L: main(PB.L1, t, w) }, feet: appuis(.2, .02), flat: .55, bob: .035 * hop * w, drop: (.03 + .13 * bas) * w, sway: .16 * r * w, roll: .085 * r * w, spine: [.04 + .06 * bas, .05 * r], head: [.03, .1 * r], rit: 1 };
}
/** Oreilles de lapin posées en douce derrière la tête du voisin. */
function lapinPhoto(t, V, w, s) {
  const q = gel(t), va = hump(t, 1.6, 2.5, 5, 5.5), ria = sin(q * 17) * hump(t, 3, 3.3, 3.75, 3.8), A = main(PB.A2, t, w, s), B = main(PB.B2, t, w, -s); if (!A.at) A.f[0] += s * .09 * sin(q * 15) * hump(t, 3.2, 3.4, 3.7, 3.8);
  return { arms: { R: [V(s < 0 ? -.8 : -.4, s < 0 ? .1 : -.75, .3), V(.05, .6, .7)], L: [V(s > 0 ? .8 : .4, s > 0 ? .1 : -.75, .3), V(-.05, .6, .7)] }, hands: s > 0 ? { L: A, R: B } : { R: A, L: B }, feet: appuis(.17, s * .03), flat: .45, bob: .012 * abs(ria) * w, drop: .03 * w, sway: -s * .12 * va * w, roll: -s * .1 * va * w, spine: [.03 * ria, 0], head: [.08 * va + .03 * ria, s * .22 * hump(t, 1.7, 2.1, 3, 3.3)], rit: 1 };
}
/** Il prend son élan pendant tout le compte à rebours, et il est en l'air au bon moment. */
function sautPhoto(t, V, w, h) {
  const u = saute(t), y = h * u, air = u > 0 ? ease(min(1, u * 2.6)) : 0, frotte = hump(t, 1.1, 1.3, 2.4, 2.65), pre = hump(t, 2.7, 3.2, 3.44, 3.56), rec = hump(t, 4.06, 4.16, 4.24, 4.6), ta = hump(t, 4.05, 4.3, 5, 5.5), bal = sin(t * 9) * hump(t, 2.5, 2.75, 3.1, 3.3), R = main(PB.A3, t, w, -1, y), L = main(PB.B3, t, w, 1, y), m = .05 * sin(t * 15) * frotte;
  if (!R.at) { R.p[1] += m; L.p[1] -= m; }
  return { arms: { R: [V(-.7, -.35 + 1.1 * air, .2), V(-.3, .5, .5)], L: [V(.7, -.35 + 1.1 * air, .2), V(.3, .5, .5)] }, hands: { R, L }, legs: { R: [V(-.62, -.72, .18), V(-.42, -.75, -.5)], L: [V(.62, -.72, .18), V(.42, -.75, -.5)] }, feet: appuis(.17 + .07 * ta, .04), feetK: 1 - air, flat: .45,
    bob: y * w, drop: (.03 + .22 * pre + .17 * rec + .02 * bal) * w, pitch: .1 * pre * w, spine: [.2 * pre - .16 * air + .08 * rec - .05 * ta, 0], head: [.14 * pre + .16 * air, .12 * sin(t * 3) * frotte], rit: 1 };
}
/** Il cherche l'appareil… de l'autre côté. Il se retourne une seconde trop tard. */
function perduPhoto(t, V, w) {
  const q = gel(t), sc = sin((t < 4 ? t : 4) * 2.3) * hump(t, 1.1, 1.5, 3.9, 4.2), oh = hump(t, 4.02, 4.14, 4.4, 4.7), non = hump(t, 5.6, 5.85, 6.6, 6.95), rat = saut(t, 4.02, .3);
  return { arms: BRAS(V), hands: { R: main(PB.visiereR, t, w, -1), L: main(PB.visiereL, t, w) }, feet: appuis(.16, .04), flat: .45, bob: .06 * rat * w, drop: (.02 + .03 * hump(t, 1, 1.4, 3.9, 4.1)) * w, sway: .22 * sc * w, roll: .03 * sc * w, spine: [.1 * hump(t, 1, 1.4, 3.9, 4.1) - .1 * oh + .1 * non, .1 * sc], head: [.12 * oh - .2 * non, .3 * sc + .16 * sin(t * 6) * non], rit: seg(t, 6.8, 7.1), dos: 1 - seg(t, 4.2, 4.62), q };
}

// ============================== Poses ==============================
export const POSES = {
  s1_photobande(t, V, w, bass, hit, c) {
    const ov = c?.overlay, r = ov?.rang || 0, lob = !!c?.isLobbyModel, a = faceOf(c, lob ? 1 : -.6), o = r === 1 ? veePhoto(t, V, w) : r === 2 ? lapinPhoto(t, V, w, ov.cote || 1) : r === 3 ? sautPhoto(t, V, w, lob ? .2 : .42) : r === 4 ? perduPhoto(t, V, w) : chefPhoto(t, V, w);
    const rire = (o.rit || 0) * hump(t, 5.7, 6.1, 8, 8.5), ha = rire * abs(sin(t * 9.5)), vers = seg(t, .05, .65) * (1 - seg(t, 8.35, 8.95)), a1 = a * .82 + (o.dos ? 1.95 * o.dos : 0);
    o.bob = (o.bob || 0) + .02 * ha * w; o.spine[0] += (.1 * rire - .07 * ha); o.head[0] += .1 * ha - .04 * rire; o.head[1] = (o.head[1] + (ov?.vue || 0) * seg(t, 5.2, 5.8) * (1 - seg(t, 7.9, 8.4)) + a * .18) * w; o.head[0] *= w; o.spine[0] *= w; o.spine[1] *= w;
    pas(o.feet, t < 4 ? min(1, max(0, (t - .05) / .6)) : r === 4 && t < 4.7 ? min(1, max(0, (t - 4.2) / .42)) : t > 8 ? min(1, max(0, (t - 8.35) / .6)) : 0, r === 4 ? 1.9 : a);
    o.feetW = w * (o.feetK ?? 1); return turn(o, a1 * vers);
  },
  s1_juges(t, V, w) { return { arms: BRAS(V), head: [0, 0] }; },
  s1_soleil123(t, V, w) { return { arms: BRAS(V), head: [0, 0] }; },
  s1_feve(t, V, w) { return { arms: BRAS(V), head: [0, 0] }; },
};

/** Visages : une ligne par rang (le rang 0 porte le nom de l'emote). */
export const FACES = {
  s1_photobande: t => (t < 1.3 ? "smirk" : t < 5.1 ? "cool" : t < 5.8 ? "happy" : t < 6.7 ? "unsure" : t < 7.4 ? "smirk" : "proud"),
  s1_photobande_1: t => (t < 5.1 ? (t < 1.9 || t > 3.1 ? "cheeky" : "joy") : t < 5.8 ? "happy" : "laugh"),
  s1_photobande_2: t => (t < 3 ? "cheeky" : t < 5.1 ? "joy" : t < 5.8 ? "happy" : "laugh"),
  s1_photobande_3: t => (t < 2.6 ? "happy" : t < 3.5 ? "effort" : t < 5.1 ? "joy" : t < 5.8 ? "happy" : "laugh"),
  s1_photobande_4: t => (t < 4 ? "unsure" : t < 5.6 ? "surprised" : t < 6.8 ? "pout" : "laugh"),
  s1_juges: "happy",
  s1_soleil123: "happy",
  s1_feve: "happy",
};

// ============================== Accessoires ==============================
const BOIS = "#c98a4e", BOIS2 = "#9a5f33", LAITON = { c: "#f0bd55", r: .26, m: .85 }, CREME = "#fff0da";
/** Chambre à soufflet sur son trépied de bois : l'objectif regarde vers +Z, le pied est à l'origine. */
const appareil = () => model("eb_appareil", k => {
  for (let i = 0; i < 3; i++) { const a = PI / 2 + i * TAU / 3, x = cos(a), z = sin(a); k.add(limb([x * .06, .97, z * .06], [x * .2, .5, z * .2], .021, .019), { c: fade("y", .5, .97, BOIS2, BOIS), r: .5 }).add(limb([x * .195, .52, z * .195], [x * .335, .03, z * .335], .0135, .012), { c: BOIS, r: .5 }).add(limb([x * .189, .54, z * .189], [x * .205, .485, z * .205], .025, .025, 2), LAITON).add(ball(.02, 12, 8), { c: "#5a2d4a", r: .7 }, x * .337, .02, z * .337).add(limb([0, .66, 0], [x * .155, .655, z * .155], .006), LAITON); }
  k.add(lathe([[0, .955], [.075, .955], [.085, .965], [.085, .985], [.06, 1.0], [.035, 1.02], [.035, 1.045]], 28), LAITON).add(ball(.016), LAITON, 0, .66, 0);
  k.add(rbox(.24, .026, .42, .01), { c: BOIS, r: .42 }, 0, 1.055, .015); for (const s of [-1, 1]) k.add(rbox(.012, .02, .36, .004), LAITON, s * .1, 1.073, .04).add(cyl(.022, .022, .02, 18), LAITON, s * .132, 1.055, .12, 0, 0, PI / 2).add(cyl(.009, .009, .03, 10), LAITON, s * .128, 1.055, .12, 0, 0, PI / 2);
  k.add(rbox(.31, .3, .13, .022), { c: fade("y", 1.07, 1.37, "#f3dcc0", CREME), r: .42 }, 0, 1.222, -.12);
  for (const z of [-.188, -.052]) for (const s of [-1, 1]) k.add(rbox(.324, .024, .02, .008), { c: BOIS, r: .4 }, 0, 1.222 + s * .144, z).add(rbox(.024, .3, .02, .008), { c: BOIS, r: .4 }, s * .15, 1.222, z); for (const s of [-1, 1]) for (const u of [-1, 1]) k.add(ball(.011, 10, 8), LAITON, s * .15, 1.222 + u * .144, -.04);
  const R = [], n = 8; for (let i = 0; i <= n * 2; i++) { const u = i / (n * 2), h = lerp(.128, .088, u) - (i % 2 ? .02 : 0), z = lerp(-.05, .152, u), q = []; for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) q.push([x * h * (x && y ? .95 : 1), 1.222 + y * h * (x && y ? .95 : 1), z]); R.push(q); }
  k.add(loft(R, false), { c: (p, o) => { const h = max(abs(p.x), abs(p.y - 1.222)), u = (p.z + .05) / .202; return o.set("#d23a7d").lerp(COL.set("#ff93bf"), min(1, max(0, (h - lerp(.108, .068, u)) / .02))); }, r: .62 });
  k.add(rbox(.215, .235, .026, .012), { c: BOIS, r: .4 }, 0, 1.215, .165).add(plate(roundRect(.15, .17, .03), .008, .003), { c: "#ff8fbd", r: .4 }, 0, 1.215, .181);
  k.at(0, 1.222, .183, PI / 2, 0, 0, 1, q => { q.add(lathe([[.064, 0], [.066, .008], [.058, .014], [.056, .05], [.063, .056], [.064, .074], [.056, .08], [.05, .078], [.048, .05]], 36), LAITON).add(lathe([[.05, .042], [.044, .05], [.03, .056], [0, .06]], 30), { c: (p, o) => o.set("#1c1240").lerp(COL.set("#4a3fa0"), min(1, hypot(p.x, p.y - 1.222) / .048)), r: .06, m: .2 }); for (let i = 0; i < 18; i++) q.add(rbox(.0045, .014, .005, .001), LAITON, cos(i / 18 * TAU) * .064, .065, sin(i / 18 * TAU) * .064, 0, -i / 18 * TAU, 0); });
  k.add(ball(.0095, 10, 8), { c: "#ffffff", e: "#ffffff", k: .7, r: .3 }, -.018, 1.244, .236).add(ball(.0045, 8, 6), { c: "#ffffff", e: "#ffffff", k: .6, r: .3 }, .014, 1.208, .238);
  k.add(limb([.17, 1.3, -.1], [.205, 1.34, -.1], .009), LAITON).add(limb([.205, 1.335, -.1], [.205, 1.56, -.1], .0085), LAITON).add(lathe([[0, 0], [.075, .004], [.092, .022], [.09, .03], [.074, .014], [0, .011]], 26), LAITON, .205, 1.56, -.1, 0, 0, 0, [1, 1, .62]).add(limb([.205, 1.42, -.1], [.205, 1.48, -.1], .015), { c: "#ff6fae", r: .4 });
  const D = (u, v) => { const x = (u - .5) * 2, c = sign(x) * min(1, abs(x) * 1.5), bas = max(0, abs(x) * 1.5 - 1) / .5, z0 = -.19 - .035 * sin(v * PI * .5), y0 = 1.397, tombe = v > .3 ? (v - .3) / .7 : 0, dos = min(1, v / .3); return [c * (.168 + .02 * bas + .03 * tombe) + .012 * sin(tombe * 5 + x * 9) * tombe, y0 - bas * (.2 - .1 * tombe) - tombe * (.34 + .02 * cos(x * 9)) + .004 * cos(x * 14) * (1 - tombe), lerp(-.03, z0 - .02, ease(dos)) - .045 * tombe - .024 * tombe * sin(x * 11 + 1)]; };
  k.add(sheet(D, 40, 22, -.007), { c: (p, o, nn, l) => o.set("#4b2a72").lerp(COL.set("#8a5cc0"), min(1, max(0, .5 + .7 * nn.y + .4 * nn.x))), r: .95 });
  for (const [u0, v0, u1, v1] of [[0, 1, 1, 1], [0, 0, 0, 1], [1, 0, 1, 1]]) { const L = []; for (let i = 0; i <= 26; i++) L.push(D(lerp(u0, u1, i / 26), lerp(v0, v1, i / 26))); k.add(tube(L, .0065, { seg: 60, rad: 6 }), { c: "#ffcf6a", r: .45, m: .4 }); }
  k.add(cyl(.016, .02, .016, 16), LAITON, 0, 1.34, .165);
});
/** Le petit oiseau du photographe, sur son ressort. */
const oiseau = () => model("eb_oiseau", k => {
  const H = []; for (let i = 0; i <= 70; i++) { const a = i / 70 * TAU * 5; H.push([cos(a) * .026, i / 70 * .12, sin(a) * .026]); } k.add(tube(H, .0045, { seg: 130, rad: 6 }), { c: "#dfe7f2", r: .22, m: .9 });
  k.add(ball(.056, 22, 16), { c: fade("y", .12, .22, "#ffa51e", "#ffd640"), r: .6 }, 0, .168, 0, 0, 0, 0, [1, .95, 1.05]).add(ball(.043, 20, 14), { c: "#ffd640", r: .6 }, 0, .222, .014).add(ball(.036, 16, 12), { c: "#fff6d8", r: .7 }, 0, .158, .034, 0, 0, 0, [.92, .95, .8]);
  k.add(new THREE.ConeGeometry(.013, .032, 10), { c: "#ff7a3c", r: .4 }, 0, .218, .068, PI / 2, 0, 0).add(ball(.02, 14, 10), { c: "#ffc83c", r: .6 }, 0, .165, -.062, .5, 0, 0, [.8, .5, 1.6]);
  for (const s of [-1, 1]) k.add(ball(.0075, 10, 8), { c: "#2b1430", r: .15 }, s * .019, .233, .049).add(ball(.03, 14, 10), { c: "#ffa92e", r: .6 }, s * .055, .172, -.002, .2, 0, s * .55, [.4, .95, 1.1]).add(ball(.009, 8, 6), { c: "#ff8fb0", r: .8 }, s * .032, .215, .04); for (const s of [-1, 0, 1]) k.add(limb([0, .258, .008], [s * .014, .288, -.004], .005, .0025), { c: "#ffa92e", r: .6 });
});
const CADRE = () => model("eb_cadre", k => { k.add(plate(roundRect(.34, .41, .012), .01, .003), { c: "#fffdf8", r: .55 }); for (const s of [-1, 1]) k.add(plate(roundRect(.284, .284, .004), .002, .0005), { c: "#a79bb0", r: .35 }, 0, .035, s * .0048); });
/** Couleur dominante d'une partie du corps, lue une seule fois dans les sommets : le petit bonhomme de la photo ressemble au joueur. */
function couleurs(c, i) {
  const base = [["#ff6fae", "#ffe0cf", "#ffffff", "#5b6cff"], ["#57d8d2", "#ffe0cf", "#fff2b0", "#8f6bff"], ["#ffd25e", "#ffe0cf", "#ff8fbd", "#3b8f8a"], ["#a98bff", "#ffe0cf", "#ffffff", "#ff6fae"], ["#ff9d6b", "#ffe0cf", "#8fe0a8", "#5a4a8a"]][i % 5].slice(), b = c.bones; if (!b?.Head || !c.root) return base;
  const tas = [new Map(), new Map(), new Map(), new Map()]; let yeux = 0; const e = c.model?.face?.eyes?.[0]; if (e?.getWorldPosition) { e.getWorldPosition(X); b.Head.worldToLocal(X); yeux = X.y * (b.Head.getWorldScale(Y).x || 1); } else yeux = .06; const k = b.Head.getWorldScale(Y).x || 1;
  c.root.traverse(m => { if (!m.isSkinnedMesh || !m.visible || !m.geometry.attributes.color) return; const L = m.skeleton.bones, G = m.geometry.attributes, P = G.position, S = G.skinIndex, C = G.color, no = L.map(q => q === b.Head ? 0 : /Spine/.test(q.name) ? 2 : /UpLeg/.test(q.name) ? 3 : -1), h = L.indexOf(b.Head); if (h < 0) return; const M = X.set(0, 0, 0) && new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[h], m.bindMatrix);
    for (let v = 0; v < P.count; v += 3) { let z = no[S.getX(v)]; if (z === undefined || z < 0) continue; if (!z) { Z.fromBufferAttribute(P, v).applyMatrix4(M).multiplyScalar(k); z = Z.y > yeux + .045 ? 0 : Z.z > .05 && abs(Z.x) < .05 && Z.y < yeux - .02 ? 1 : -1; if (z < 0) continue; } COL.setRGB(C.getX(v), C.getY(v), C.getZ(v)); const s = COL.getHex(), q = s & 0xe0e0e0, t = tas[z].get(q); if (t) t[0]++; else tas[z].set(q, [1, s]); } });
  tas.forEach((T, z) => { let best = null; for (const q of T.values()) if (!best || q[0] > best[0]) best = q; if (best) base[z] = "#" + best[1].toString(16).padStart(6, "0"); }); return base;
}
/** Peint la photo : autant de petits bonshommes que de joueurs présents, chacun dans la pose de son rang. */
function peins(g, L) {
  const S = 384, rond = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }, trait = (c, l, ...p) => { g.strokeStyle = c; g.lineWidth = l; g.lineCap = g.lineJoin = "round"; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  let d = g.createLinearGradient(0, 0, 0, S); d.addColorStop(0, "#58c4ee"); d.addColorStop(.55, "#c9ecf6"); d.addColorStop(.75, "#ffd3e6"); g.fillStyle = d; g.fillRect(0, 0, S, S); rond(320, 62, 34, "#fff3b8"); rond(320, 62, 25, "#ffd84f");
  for (const [x, y, r] of [[60, 78, 26], [92, 66, 32], [126, 80, 24], [214, 116, 18], [238, 108, 23], [262, 118, 17]]) rond(x, y + 5, r, "#f7a9cd"); for (const [x, y, r] of [[60, 78, 26], [92, 66, 32], [126, 80, 24], [214, 116, 18], [238, 108, 23], [262, 118, 17]]) rond(x, y, r * .94, "#ffe9f4");
  g.fillStyle = "#ff9cc6"; g.beginPath(); g.ellipse(80, 330, 190, 70, 0, 0, TAU); g.fill(); g.fillStyle = "#8fe0c2"; g.beginPath(); g.ellipse(210, 392, 300, 82, 0, 0, TAU); g.fill();
  const n = L.length, e = n > 3 ? 70 : n > 1 ? 92 : 0, z = n > 3 ? .98 : n > 1 ? 1.16 : 1.5;
  L.forEach((o, i) => {
    const [ch, pe, ha, ba] = o.col, r = o.rang, x0 = S / 2 + (n > 1 ? (i - (n - 1) / 2) * e : 0); g.save(); g.translate(x0, 338 + (i % 2) * 8); g.scale(z, z); if (r === 3) g.translate(0, -52); else { g.fillStyle = "rgba(40,70,90,.25)"; g.beginPath(); g.ellipse(0, 4, 30, 7, 0, 0, TAU); g.fill(); }
    const by = r === 1 ? -36 : -46, encre = "#3a2038";
    if (r === 3) { trait(ba, 15, -8, -46, -30, -22, -24, -4); trait(ba, 15, 8, -46, 30, -22, 24, -4); } else if (r === 1) { trait(ba, 15, -9, by, -24, -20, -17, 0); trait(ba, 15, 9, by, 24, -20, 17, 0); } else { trait(ba, 16, -10, by, -12, 0); trait(ba, 16, 10, by, 12, 0); }
    g.fillStyle = ha; g.beginPath(); g.moveTo(-15, by - 38); g.quadraticCurveTo(0, by - 46, 15, by - 38); g.lineTo(20, by + 3); g.quadraticCurveTo(0, by + 9, -20, by + 3); g.closePath(); g.fill(); const y = by - 62, T = 27;
    if (r === 0) { trait(ha, 11, 14, by - 32, 22, by - 16, -8, by - 13); trait(ha, 11, -14, by - 32, -32, by - 18, -36, by - 36); rond(-36, by - 42, 7, pe); trait(pe, 6, -36, by - 44, -36, by - 55); }
    if (r === 1) for (const s of [-1, 1]) { trait(ha, 10, 14 * s, by - 32, 33 * s, by - 26, 36 * s, by - 44); rond(36 * s, by - 48, 6.5, pe); trait(pe, 4.5, 36 * s, by - 50, 31 * s, by - 64); trait(pe, 4.5, 36 * s, by - 50, 42 * s, by - 64); }
    if (r === 2) { const s = i < n / 2 ? 1 : -1; trait(ha, 10, 14 * s, by - 32, 38 * s, by - 50, 48 * s, by - 84); trait(pe, 4.5, 48 * s, by - 88, 43 * s, by - 106); trait(pe, 4.5, 48 * s, by - 88, 55 * s, by - 106); rond(48 * s, by - 86, 6.5, pe); trait(ha, 10, -14 * s, by - 32, -22 * s, by - 14, -5 * s, by - 34); }
    if (r === 3) for (const s of [-1, 1]) { trait(ha, 10, 14 * s, by - 32, 36 * s, by - 56, 42 * s, by - 74); rond(43 * s, by - 80, 7, pe); }
    if (r === 4) { trait(ha, 10, -14, by - 32, -26, by - 14, -15, by - 4); trait(ha, 10, 14, by - 32, 34, by - 46, 22, y + 4); }
    rond(0, y, T, ch); if (r === 4) { rond(0, y, T, ch); rond(23, y + 3, 6.5, pe); } else { g.fillStyle = pe; g.beginPath(); g.ellipse(0, y + 5, T * .84, T * .74, 0, 0, TAU); g.fill(); g.fillStyle = ch; g.beginPath(); g.ellipse(0, y - 13, T * .93, T * .46, 0, PI, TAU); g.quadraticCurveTo(8, y - 5, -2, y - 12); g.quadraticCurveTo(-14, y - 3, -25, y - 13); g.fill(); if (r === 2 || r === 3) { trait(encre, 3.4, -14, y + 5, -10, y + 1, -6, y + 5); trait(encre, 3.4, 6, y + 5, 10, y + 1, 14, y + 5); } else { rond(-10, y + 4, 3.8, encre); if (r === 1) trait(encre, 3.4, 6, y + 4, 14, y + 4); else rond(10, y + 4, 3.8, encre); }
      g.fillStyle = r ? "#c23a5c" : encre; g.beginPath(); if (r) g.arc(0, y + 11, 7, 0, PI); else { g.lineWidth = 3; g.strokeStyle = encre; g.arc(2, y + 9, 6, .1, PI * .7); g.stroke(); g.beginPath(); } g.fill(); for (const s of [-1, 1]) rond(17 * s, y + 12, 4.2, "rgba(255,110,150,.5)"); }
    if (r === 3) for (const s of [-1, 1]) trait("rgba(255,255,255,.95)", 4, 22 * s, 16, 24 * s, 32); g.restore();
  });
  d = g.createRadialGradient(S / 2, S / 2, S * .35, S / 2, S / 2, S * .72); d.addColorStop(0, "rgba(120,60,80,0)"); d.addColorStop(1, "rgba(120,60,80,.3)"); g.fillStyle = d; g.fillRect(0, 0, S, S); g.fillStyle = "rgba(255,255,255,.16)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(150, 0); g.lineTo(0, 210); g.fill();
}

export const EFFETS = {
  s1_photobande(c) {
    const me = bande("s1_photobande", c), lob = !!c.isLobbyModel, g = new THREE.Group(); c.root.add(g); let P = null; const O = new THREE.Vector3(), Q = new THREE.Vector3(), S = new THREE.Vector3();
    const loin = lob ? [.88, 0, .44] : [-1.12, 0, 1.62], k0 = lob ? .82 : 1;
    const situe = () => { const h = me.chef; if (h === me || together.has(h)) { h.lieu.set(loin[0], 0, loin[2]); h.c.root.updateWorldMatrix(true, false); h.c.root.localToWorld(h.lieu); h.place.copy(h.c.root.position); h.c.root.localToWorld(h.place.set(0, 0, 0)); } O.copy(h.lieu); c.root.worldToLocal(O); Q.copy(h.place); c.root.worldToLocal(Q); if (c.overlay) { c.overlay.face = pli(atan2(O.x, O.z)); c.overlay.cote = cote(me, c.overlay.face); } };
    const fabrique = () => {
      const app = appareil(), bird = oiseau(), cadre = CADRE(), cv = document.createElement("canvas"); cv.width = cv.height = 384; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.userData.mien = true;
      const geo = new THREE.PlaneGeometry(.28, .28).toNonIndexed(), p = geo.attributes.position, u = geo.attributes.uv, dos = new THREE.BufferGeometry(), pos = new Float32Array(36), uv = new Float32Array(24); for (let i = 0; i < 6; i++) for (const s of [0, 1]) { const j = i + s * 6; pos.set([p.getX(i) * (s ? -1 : 1), p.getY(i) + .035, s ? -.0072 : .0072], j * 3); uv.set([u.getX(i), u.getY(i)], j * 2); } geo.dispose(); dos.setAttribute("position", new THREE.BufferAttribute(pos, 3)); dos.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); dos.computeVertexNormals();
      const vue = new THREE.Mesh(dos, new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0, color: 0xffffff })), voyant = new THREE.Mesh(new THREE.SphereGeometry(.021, 16, 12), std(0xff2a4a, { roughness: .2, emissive: 0xff1838, emissiveIntensity: .2 })), lueur = inst(g, new THREE.PlaneGeometry(1, 1), card("eb_eclat"), 3), fumee = burst(g, "nuage", 11, .2), etoiles = burst(g, "etoile", 6, .07); cadre.add(vue); app.add(voyant, bird); voyant.position.set(0, 1.362, .165); bird.position.set(.02, 1.385, -.1); g.add(app, cadre); lueur.renderOrder = 3;
      lueur.setColorAt(0, COL.setRGB(2.4, .12, .22)); lueur.setColorAt(1, COL.setRGB(5, 4.7, 4.2)); lueur.setColorAt(2, COL.setRGB(6, 6, 6)); return { app, bird, cadre, cv, tx, vue, voyant, lueur, fumee, etoiles, peinte: false };
    };
    situe();
    return { update() {}, rig(t) {
      situe(); const on = tient(me); g.visible = on; if (!on) { if (c.overlay) c.overlay.vue = pli(atan2(lerp(O.x, Q.x, .3), lerp(O.z, Q.z, .3)) - c.overlay.face) * .8; return; }
      P ||= fabrique(); const dx = Q.x - O.x, dz = Q.z - O.z, cz = atan2(dx, dz), out = seg(t, 8.35, 8.75), s = k0 * pop(min(1, max(0, (t - .02) / .5))) * (1 - out);
      let bip = 0; for (let i = 0; i < BIPS.length; i++) if (t >= BIPS[i]) bip = exp(-(t - BIPS[i]) * 11); if (t > FLASH) bip = 0; const gonfle = hump(t, 3.45, 3.72, 3.76, 3.82), choc = t > FLASH ? exp(-(t - FLASH) * 5.5) * sin((t - FLASH) * 24) : 0, hoquet = t > 4.98 ? exp(-(t - 4.98) * 6) * sin((t - 4.98) * 22) : 0, sy = 1 + .02 * bip - .09 * gonfle + .1 * choc + .06 * hoquet + .12 * bump(t - .3, .13);
      P.app.visible = s > .002; P.app.position.set(O.x, .07 * k0 * max(0, choc), O.z); P.app.rotation.set(.05 * gonfle - .07 * choc, cz, .035 * sin(t * 5.2) * hump(t, .8, 1, 3.3, 3.5) + .03 * hoquet); P.app.scale.set(s * (2 - sy), s * sy, s * (2 - sy));
      P.voyant.material.emissiveIntensity = .25 + 2.6 * bip; P.voyant.scale.setScalar(1 + .35 * bip);
      const b = pop((t - 3.3) / .26) * (1 - seg(t, 4.55, 4.75)), cui = t > 3.3 ? exp(-(t - 3.3) * 3.2) * sin((t - 3.3) * 19) : 0; P.bird.visible = b > .01; P.bird.scale.set(min(1, b * 1.6), max(.001, b * (1 + .22 * cui)), min(1, b * 1.6)); P.bird.rotation.set(.1 * cui, .3 * sin(t * 4) * (t < FLASH ? 1 : 0), .22 * cui);
      const cy = cos(cz), sn = sin(cz), f = t - FLASH, fl = f < 0 ? 0 : f < .05 ? f / .05 : exp(-(f - .05) * 9); Y.set(O.x + .19 * sn * s, 1.362 * s, O.z + .19 * cy * s); put(P.lueur, 0, Y.x, Y.y, Y.z, .42 * bip * (s / k0), 0, 0, .3); Z.set(O.x + (.205 * cy - .1 * sn) * s, 1.66 * s, O.z + (-.205 * sn - .1 * cy) * s); put(P.lueur, 1, Z.x, Z.y, Z.z, 1.75 * k0 * fl, 0, 0, .2 + f); put(P.lueur, 2, Z.x, Z.y, Z.z, .8 * k0 * fl, 0, 0, .9 - f); P.lueur.visible = bip > .02 || fl > .01; done(P.lueur); P.fumee(f, Z.x, Z.y, Z.z, .55, .34);
      // la photo sort par la fente, monte en tournant, se révèle, puis finit dans la veste du chef
      const q = t - 5; P.cadre.visible = q > 0 && t < 8.3; let vx = O.x, vz = O.z;
      if (P.cadre.visible) {
        if (!P.peinte) { P.peinte = true; const L = []; for (const o of together) if (o.chef === me.chef) L.push({ rang: o.rang, col: couleurs(o.c, o.rang) }); L.sort((a, b) => [2, 1, 0, 3, 4].indexOf(a.rang) - [2, 1, 0, 3, 4].indexOf(b.rang)); peins(P.cv.getContext("2d"), L); P.tx.needsUpdate = true; }
        const vol = seg(t, 5.1, 5.95), sort = ease(q / .3), D = lob ? .7 : .8, dl = hypot(dx, dz) || 1, ux = -dx / dl, uz = -dz / dl, fx = lerp(O.x + dx / dl * (.12 + .2 * sort) * k0, Q.x + ux * D, vol), fz = lerp(O.z + dz / dl * (.12 + .2 * sort) * k0, Q.z + uz * D, vol), fy = lerp(1.1 * k0, 1.52, vol) + .16 * sin(vol * PI) + .012 * sin(t * 2.6) * vol; X.set(fx, fy, fz);
        const face = atan2(-ux, -uz) + (lob ? -.6 : .3), prise = seg(t, 7.3, 7.6), poche = seg(t, 7.62, 7.98); if (prise > 0 && palm(c, "Right", S)) { S.y += .1 * (1 - poche); X.lerp(S, prise); }
        P.cadre.position.copy(X); P.cadre.rotation.set(-.12 * (1 - vol) + .05 * sin(t * 1.9) * vol, face + (1 - vol) * -TAU * 1 + .1 * sin(t * 1.35) * vol, .05 * sin(t * 2.2) * vol * (1 - prise)); P.cadre.scale.setScalar(max(.001, sort * (1 - .55 * poche) * (1 - seg(t, 7.9, 8.1)) * lerp(.72, 1, vol))); P.vue.material.opacity = seg(t, 5.55, 6.35); P.etoiles(t - 5.95, X.x, X.y + .1, X.z, .35, .32); vx = X.x; vz = X.z;
      } else P.etoiles(-1);
      if (c.overlay) c.overlay.vue = t > 5 ? max(-.8, min(.8, pli(atan2(vx, vz) - c.overlay.face * .82))) * .8 : 0; if (!me.rang) pouce(c, "Right", hump(t, 3.2, 3.32, 5.05, 5.3));
    }, dispose() { together.delete(me); if (P) { P.tx.dispose(); } rends(g); } };
  },
  s1_juges(c) { return { update() {}, dispose() {} }; },
  s1_soleil123(c) { return { update() {}, dispose() {} }; },
  s1_feve(c) { return { update() {}, dispose() {} }; },
};

// ============================== Musiques ==============================
export const MUSIQUES = {
  s1_photobande(K) { // tic-tac de studio, bips qui s'affolent, « pouf », puis un petit air de carte postale
    const b = .4; for (let i = 0; i < 9; i++) { const t = .2 + i * b; K.pluck(t, i % 2 ? 79 : 84, .03, .8); K.hat(t, false, .9); if (i < 8) { K.pluck(t, [48, 55, 52, 55, 50, 57, 53, 59][i], .16, 1, "triangle"); K.bass(t, [36, 43, 40, 43, 38, 45, 41, 43][i], .2, "triangle", 420, .55); } }
    BIPS.forEach((t, i) => K.pluck(t, 88 + floor(i / 4) * 2, i > 7 ? .04 : .08, .75, "sine")); [96, 100, 98, 103].forEach((m, i) => K.glide(3.3 + i * .075, m, m + 4, .06, .5)); K.souffle(3.35, .43, 600, 4200, .45);
    K.kick(FLASH, 1.1); K.snare(FLASH, .7); K.souffle(FLASH, .55, 2600, 260, 1.1); K.pluck(FLASH + .02, 100, .5, .5, "sine"); K.pluck(4.5, 91, .3, .3, "sine");
    K.souffle(5, .42, 500, 1100, .5); for (let i = 0; i < 6; i++) K.pluck(5.02 + i * .06, 52, .03, .4); [72, 76, 79].forEach((m, i) => { K.lead(5.45 + i * .16, m, .13, .8); K.pluck(5.45 + i * .16, m + 12, .3, .8, "triangle"); });
    const q = .2, ro = [36, 43, 41, 43, 38, 43, 36], ac = [[60, 64, 67], [60, 64, 67], [60, 65, 69], [59, 62, 67], [57, 62, 65], [59, 62, 67], [60, 64, 67]], me = [[0, 84], [1, 83], [2, 84], [3, 79], [4, 81], [5, 79], [6, 76], [8, 77], [9, 79], [10, 81], [11, 77], [12, 79], [14, 76], [16, 74], [17, 76], [18, 77], [19, 74], [20, 79], [21, 81], [22, 83], [24, 84]];
    for (let i = 0; i < 6; i++) { const t = 6 + i * 2 * q; K.kick(t, .6); K.bass(t, ro[i], q * .9, "triangle", 520, .9); K.keys(t + q, ac[i], q * .7, 1.3); K.clap(t + q, .4); K.hat(t + q / 2, false, .8); K.hat(t + q * 1.5, false, .8); } for (const [i, m] of me) { if (6 + i * q * .5 > 8.45) continue; K.pluck(6 + i * q * .5, m, .14, .9, "triangle"); K.pluck(6 + i * q * .5, m + 12, .08, .3, "sine"); }
    K.chord(8.5, [60, 64, 67, 72], .22, 1.2, 2600); K.kick(8.5, .8); K.pluck(8.5, 96, .25, .7, "sine");
  },
  s1_juges(K) { for (let i = 0; i < 16; i++) K.kick(i * .4, .1); },
  s1_soleil123(K) { for (let i = 0; i < 16; i++) K.kick(i * .4, .1); },
  s1_feve(K) { for (let i = 0; i < 16; i++) K.kick(i * .4, .1); },
};
