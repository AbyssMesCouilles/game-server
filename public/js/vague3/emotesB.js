// Vague 3, lot « emotes-b », « Entre potes » : une photo de groupe, un jury, un « un, deux, trois… soleil » et la galette des rois.
// Repère du personnage : +Z devant, +X à sa gauche, sol à 0. Tout est créé au lancement de l'emote et rendu à la fin.
// Ce fichier n'importe JAMAIS character.js, audio.js, faces.js ni vague3/emotes.js.
// Contrôle du lot : LOT=emotes-b node --test --test-force-exit test/vague3.test.cjs
import * as THREE from "three";
import { ease, seg, hump, lerp, fract, pop, seed, std, inst, put, card, palm, burst, together } from "../sugarAtelierEmotes.js";
import { bump, turn, faceOf, bone, span, done, confetti, nimbo } from "../sugarSpectacle.js";
import { model, plate, starShape, heartShape, roundRect, rbox, box, ball, cyl, ring, lathe, limb, tube, loft, sheet, fade } from "../sugarAtelier.js";
import { ajouteEffets } from "../sugarAtelierEffets.js";
import { cale, relief, solSous, solVisible, suitSol } from "../solVisible.js";
import { poseHand } from "../hands.js";
const { sin, cos, PI, min, max, abs, floor, exp, atan2, hypot, sign } = Math, TAU = PI * 2;

/** Liste : identifiant, nom et vente sont fixés par le plan de la vague. */
export const EMOTES = [
  { id: "s1_photobande", label: "Photo de bande", icon: "📸", dur: 9, music: true },
  { id: "s1_juges", label: "Les juges sont formels", icon: "🔟", dur: 7, music: true, shop: true },
  { id: "s1_soleil123", label: "Un, deux, trois… soleil !", icon: "☀️", dur: 10, music: true },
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
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), A1 = new THREE.Vector3(), A2 = new THREE.Vector3(), HP = new THREE.Vector3(), HQ = new THREE.Quaternion(), RQ = new THREE.Quaternion(), COL = new THREE.Color(), TON = { h: 0, s: 0, l: 0 };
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
/** Un geste accroché à la tête suit la hauteur des yeux et le relief du visage de la tenue. */
const visage = (h, y, z) => { if (h.at) { h.p[1] += y; h.p[2] += z; } };
/** Valeur qui passe en douceur par une suite de points : [t0, v0, t1, v1, …]. */
const suite = (L, t) => { let i = 0; while (i < L.length - 2 && t >= L[i + 2]) i += 2; return i >= L.length - 2 ? L[i + 1] : t <= L[0] ? L[1] : lerp(L[i + 1], L[i + 3], ease((t - L[i]) / (L[i + 2] - L[i]))); };
const saut = (t, a, d) => { const u = (t - a) / d; return u <= 0 || u >= 1 ? 0 : 4 * u * (1 - u); };
/** Petits pas pendant que le corps pivote : chaque pied se lève à son tour, rien ne glisse. q : avancée du pivot, de 0 à 1. */
const pas = (feet, q, a) => { const h = .085 * min(1, abs(a)) * sin(q * TAU); if (q > 0 && q < 1) { feet.R[1] += max(0, h); feet.L[1] += max(0, -h); } return feet; };
/** Tourne sur place un point posé au sol : le pied d'appui reste planté pendant que l'autre fait son pas. */
const vrille = (p, a) => { const x = p[0], z = p[2]; p[0] = x * cos(a) + z * sin(a); p[2] = z * cos(a) - x * sin(a); };
const appuis = (x = .16, z = .05, y = 0) => ({ R: [-x, .125 + y, -z], L: [x, .125 + y, z] });
const BRAS = V => ({ R: [V(-.45, -.8, .3), V(.05, .1, .9)], L: [V(.45, -.8, .3), V(-.05, .1, .9)] });
const REPOS = [[.235, .93, .1], [-.05, -1, .22], [-1, .05, -.1]], HANCHE = [[.205, 1.09, .07], [-.3, -.72, .5], [-1, .02, -.1]];
const CROISE_D = [[-.1, 1.19, .18], [-.85, .3, -.45], [-.3, .15, -1]], CROISE_G = [[-.125, 1.27, .185], [-.8, .12, -.72], [-.65, .1, -.75]];
const cle = (t, d, H, curl, arc, at, vif) => [t, d, H[0], H[1], H[2], curl, arc, at, vif];
const POUCE = { Index: [1.2, 1.5, .9], Middle: [1.2, 1.5, .9], Ring: [1.2, 1.5, .9], Pinky: [1.2, 1.5], Thumb: [-.25, -.1, 0] };
/** Hauteur des yeux au-dessus de l'os de la tête : elle change d'une tenue à l'autre, les gestes de visage s'y accrochent. */
const oeil = c => { const e = c.model?.face?.eyes?.[0], h = c.bones?.Head; if (!e?.getWorldPosition || !h) return .1; h.updateWorldMatrix(true, false); e.getWorldPosition(X); h.worldToLocal(X); return min(.3, max(.04, X.y * (h.getWorldScale(Y).x || 1))); };
const CRANES = new WeakMap(), MAT = new THREE.Matrix4();
/** Mesure du crâne, une seule fois par modèle : hauteur des yeux et du sommet, puis l'endroit du front où une couronne tient vraiment (y, demi-largeur, avant, arrière), le tour de tête aux yeux, et ce qui avance le plus loin devant, chapeau compris (large). */
function crane(c) {
  const h = c.bones?.Head, r = { oeil: oeil(c), haut: .28, y: .2, x: .13, f: .14, b: .13, ex: .15, ef: .16, eb: .16, large: .16 }; if (!h || !c.model) return r; const old = CRANES.get(c.model); if (old) return old; const k = h.getWorldScale(Y).x || 1, n = 34, W = new Float32Array(n), F = new Float32Array(n), B = new Float32Array(n);
  c.root.traverse(m => { if (!m.isSkinnedMesh || !m.visible) return; const i = m.skeleton.bones.indexOf(h), G = m.geometry.attributes; if (i < 0 || !G.skinIndex) return; MAT.multiplyMatrices(m.skeleton.boneInverses[i], m.bindMatrix); for (let v = 0; v < G.position.count; v += 2) { if (G.skinIndex.getX(v) !== i || G.skinWeight.getX(v) < .6) continue; Z.fromBufferAttribute(G.position, v).applyMatrix4(MAT).multiplyScalar(k); const q = floor(Z.y / .02); if (q < 0 || q >= n) continue; if (Z.z > 0 && Z.y > r.oeil - .12 && Z.y < .52) r.large = max(r.large, hypot(Z.x, Z.z)); if (abs(Z.z) < .06) W[q] = max(W[q], abs(Z.x)); if (abs(Z.x) < .05) { F[q] = max(F[q], Z.z); B[q] = max(B[q], -Z.z); } } });
  for (let q = n - 1; q > 2; q--) if (F[q] + B[q] > .08) { r.haut = (q + 1) * .02; break; } const lis = (T, q) => max(T[q], T[max(0, q - 1)], T[min(n - 1, q + 1)]), e = min(n - 1, floor(r.oeil / .02)), fin = floor(r.haut / .02) - 3; let q = min(fin, e + 4); while (q < fin && (lis(F, q) + lis(B, q)) / 2 > .16) q++; q = max(q, 4);
  r.y = q * .02; r.f = min(.2, max(.085, lis(F, q))); r.b = min(.2, max(.08, lis(B, q))); r.x = min((r.f + r.b) * .55, max(.09, lis(W, q))); r.ef = max(r.f, min(.24, lis(F, e))); r.eb = max(r.b, min(.22, lis(B, e))); r.ex = max(r.x, min((r.ef + r.eb) * .55, lis(W, e))); CRANES.set(c.model, r); return r;
}
/** Place et rotation de la tête dans le repère du personnage (dans HP et HQ). */
const tete = c => { const h = c.bones?.Head; if (!h) return false; h.getWorldPosition(HP); c.root.worldToLocal(HP); h.getWorldQuaternion(HQ); c.root.getWorldQuaternion(RQ); HQ.premultiply(RQ.invert()); return true; };
/** Pouce levé : la forme existe sur les mains sculptées, sinon on replie les quatre doigts. */
const pouce = (c, side, k) => { if (k < .05) return; if (c.model?.hands) { poseHand(c.model.hands, side, "thumb", k); c.bones[side + "Hand"].updateMatrixWorld(true); } else c.shapeHand?.(side, POUCE, k); };

// ============================== Dessins de particules ==============================
ajouteEffets({ dessins: {
  eb_gloire(g) { for (let i = 0; i < 12; i++) { const d = g.createLinearGradient(0, 0, 0, -63); d.addColorStop(0, "rgba(255,226,130,.9)"); d.addColorStop(.4, "rgba(255,212,100,.5)"); d.addColorStop(i % 2 ? .68 : .92, "rgba(255,196,80,0)"); g.save(); g.rotate(i * PI / 6); g.fillStyle = d; g.beginPath(); g.moveTo(-1.5, 0); g.lineTo(i % 2 ? -5 : -7, -63); g.lineTo(i % 2 ? 5 : 7, -63); g.lineTo(1.5, 0); g.fill(); g.restore(); } const d = g.createRadialGradient(0, 0, 0, 0, 0, 40); d.addColorStop(0, "rgba(255,250,220,.95)"); d.addColorStop(.4, "rgba(255,232,150,.45)"); d.addColorStop(1, "rgba(255,220,120,0)"); g.fillStyle = d; g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.fill(); },
  eb_eclat(g) { const d = g.createRadialGradient(0, 0, 0, 0, 0, 62); [[0, 1], [.12, .98], [.26, .62], [.45, .27], [.7, .08], [1, 0]].forEach(([u, a]) => d.addColorStop(u, "rgba(255,255,255," + a + ")")); g.fillStyle = d; g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.fill(); for (let i = 0; i < 8; i++) { const L = i % 2 ? 36 : 61, e = g.createLinearGradient(0, 0, 0, -L); e.addColorStop(0, "rgba(255,255,255,.95)"); e.addColorStop(.45, "rgba(255,255,255,.5)"); e.addColorStop(1, "rgba(255,255,255,0)"); g.save(); g.rotate(i * PI / 4); g.fillStyle = e; g.beginPath(); g.moveTo(-3.4, 0); g.lineTo(0, -L); g.lineTo(3.4, 0); g.fill(); g.restore(); } },
} });

// ============================== 1. Photo de bande ==============================
const FLASH = 3.8, BIPS = [1, 1.6, 2.1, 2.5, 2.8, 3.02, 3.2, 3.34, 3.46, 3.56, 3.65, 3.72];
/** Place de l'appareil devant le chef. Au salon il est bas et tout près de la caméra, pour laisser voir les amis du fond ; la photo monte dans le ciel, du côté libre de la tête. Une grosse tête ou un grand chapeau la pousse un peu plus loin (BORD : demi-largeur du cadre). */
const LOIN = [-1.12, 0, 1.62], LOIN_S = [.9, 0, .95], VUE = [-.42, 1.76, .39], BORD = .17;
/** Au salon, un ami du fond peut lancer la photo : l'appareil reste au premier plan de la scène (LOIN_A) et la photo monte devant lui, un peu plus haut que sa tête (VUE_A), là où rien ne la cache. */
const LOIN_A = [.6, .12, 1.2], VUE_A = [.05, 2.06, .74];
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

/** Pose du chef : il se recoiffe, croise les bras, et lève le pouce pile pour l'éclair. Il suit ensuite la photo des yeux : leve = angle de l'œil à la photo, bas = 1 si elle passe d'abord à hauteur de taille. */
function chefPhoto(t, V, w, leve = 0, bas = 0) {
  const q = gel(t), g = t < 1.5 ? 0 : 1, beat = sin((q - 1.6) * 3.1) * hump(t, 1.7, 2, 3, 3.3), coup = hump(t, 3.05, 3.2, 3.24, 3.4), fier = hump(t, 3.25, 3.42, 5, 5.45), voit = seg(t, 5.3, 6), sourcil = hump(t, 6.75, 6.95, 7.15, 7.4), oui = hump(t, 7.05, 7.2, 7.75, 7.95) * sin((t - 7.05) * 13), range = hump(t, 7.7, 8, 8.4, 8.7), vise = seg(t, 5.5, 6.02) * (1 - seg(t, 7.32, 7.7)), suit = bas * hump(t, 5.12, 5.36, 5.42, 5.78);
  return { arms: BRAS(V), hands: { R: main(PB.R0, t, w, -1), L: main(PB.L0, t, w) }, feet: appuis(.17, .06), flat: .4, bob: .012 * abs(beat) * w,
    drop: (.03 + .05 * coup) * w, sway: (.34 * hump(t, 1.35, 1.8, 5, 5.5) + .05 * beat) * w, roll: (.035 * beat - .05 * fier) * w,
    spine: [-.09 * g * (1 - voit) - .05 * fier - .06 * voit - .025 * sourcil + .08 * suit + .05 * range, -.1 * fier],
    head: [.05 * g + .07 * fier + .16 * hump(t, .55, .75, 1.05, 1.3) - .02 * voit + (leve + .02) * vise - .24 * suit + .06 * sourcil + .09 * oui - .28 * range, -.26 * hump(t, 1.35, 1.8, 5, 5.5) + .24 * hump(t, .5, .75, 1.05, 1.35)] };
}
const VEE = [1.8, 1, 2.1, -1, 2.55, -1, 2.8, 1, 3.15, 1, 3.4, -1];
/** Double V, un peu accroupi, qui change de pose à chaque bip. */
function veePhoto(t, V, w) {
  const q = gel(t), r = suite(VEE, q) * hump(t, 1, 1.3, 5, 5.4), bas = hump(t, 1, 1.3, 5, 5.4), hop = saut(q, 1.88, .22) + saut(q, 2.58, .22) + saut(q, 3.14, .24);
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
function perduPhoto(t, V, w, yy = 0) {
  const q = gel(t), sc = sin((t < 4 ? t : 4) * 2.3) * hump(t, 1.1, 1.5, 3.9, 4.2), oh = hump(t, 4.02, 4.14, 4.4, 4.7), non = hump(t, 5.6, 5.85, 6.6, 6.95), rat = saut(t, 4.02, .3), R = main(PB.visiereR, t, w, -1); if (R.at) R.p[1] += yy;
  return { arms: BRAS(V), hands: { R, L: main(PB.visiereL, t, w) }, feet: appuis(.16, .04), flat: .45, bob: .06 * rat * w, drop: (.02 + .03 * hump(t, 1, 1.4, 3.9, 4.1)) * w, sway: .22 * sc * w, roll: .03 * sc * w, spine: [.1 * hump(t, 1, 1.4, 3.9, 4.1) - .1 * oh + .1 * non, .1 * sc], head: [.12 * oh - .2 * non, .3 * sc + .16 * sin(t * 6) * non], rit: seg(t, 6.8, 7.1), dos: 1 - seg(t, 4.2, 4.62), q };
}

// ============================== 2. Les juges sont formels ==============================
const VERDICT = 2.4;
/** Horloge du juge : l'attente s'allonge d'un quart de seconde par rang, puis tout le monde range en même temps. */
const tJuge = (t, r) => { const T = VERDICT + .25 * r; return !r || t < 1.4 || t > 5.5 ? t : t < T ? 1.4 + (t - 1.4) / (T - 1.4) : VERDICT + (t - T) * (5.5 - VERDICT) / (5.5 - T); };
const JU = {
  R: lob => [cle(0, .1, REPOS, "loose"), [.42, .36, [.13, 1.06, -.2], [-.75, .15, -.5], [-.2, 0, -1], "handle", [.13, 0, .02]], [.98, .46, [.09, .94, .32], [-.6, .12, .8], [-1, 0, -.35], "handle", [.3, .02, .1]], [2.16, .26, [.2, .84, .27], [-.55, .1, .9], [-1, 0, -.35], "handle"], [2.62, .4, [.37, lob ? 1.5 : 1.62, .19], [-.4, .25, .9], [-1, 0, -.35], "handle", [.06, 0, .12], undefined, 1], [3.68, .4, [.375, 1.1, .33], [-.55, .15, .85], [-1, 0, -.35], "handle", [.02, 0, .05]], [4.86, .36, [.37, lob ? 1.5 : 1.62, .19], [-.4, .25, .9], [-1, 0, -.35], "handle", null, undefined, 1], [5.72, .3, [.33, 1.06, .3], [-.55, .1, .85], [-1, 0, -.35], "handle"], [6.06, .32, [.13, 1.06, -.2], [-.75, .15, -.5], [-.2, 0, -1], "handle", [.2, 0, .02]], [6.42, .32, [.045, 1.17, .33], [-.75, .55, .3], [-1, -.1, 0], "flat", [.2, 0, 0]], cle(6.95, .3, REPOS, "loose")],
  menton: [cle(0, .1, REPOS, "loose"), [.98, .48, [.005, -.112, .165], [-.7, .5, -.2], [-.05, .75, -.65], "hold", null, "head"]],
  tape: [cle(2.6, .4, HANCHE, "loose"), [3.7, .4, [-.12, 1.31, .46], [-.85, .35, .2], [-.2, -.3, -1], "point", [0, .05, .06]], [3.86, .12, [-.175, 1.34, .42], [-.9, .3, .0], [-.2, -.3, -1], "point"], [4.0, .12, [-.12, 1.31, .46], [-.85, .35, .2], [-.2, -.3, -1], "point"], [4.12, .12, [-.175, 1.34, .42], [-.9, .3, .0], [-.2, -.3, -1], "point"], [4.26, .13, [-.12, 1.31, .46], [-.85, .35, .2], [-.2, -.3, -1], "point"], [4.88, .4, [.38, 1.32, .34], [.35, .15, .95], [-.05, 1, .1], "flat", [0, .03, .05]]],
  lunettes: [cle(2.6, .4, HANCHE, "loose"), [3.25, .42, [.035, .0, .19], [-.45, .85, -.3], [-.5, -.1, -.85], "point", null, "head"], [3.62, .2, [.03, .055, .185], [-.45, .88, -.25], [-.5, -.1, -.85], "point", null, "head"], cle(4.3, .4, HANCHE, "loose")],
  poing: [cle(2.6, .4, HANCHE, "loose"), [2.95, .3, [.34, 1.62, .24], [-.1, 1, .05], [-.7, 0, -.7], "fist", null, undefined, 1], [3.15, .16, [.31, 1.3, .3], [-.15, 1, .1], [-.7, 0, -.7], "fist"], [3.35, .18, [.34, 1.66, .24], [-.1, 1, .05], [-.7, 0, -.7], "fist"], [3.55, .16, [.31, 1.3, .3], [-.15, 1, .1], [-.7, 0, -.7], "fist"], [3.8, .22, [.34, 1.7, .24], [-.1, 1, .05], [-.7, 0, -.7], "fist"], cle(4.7, .45, HANCHE, "loose")],
  bisou: [cle(2.6, .4, HANCHE, "loose"), [3.2, .42, [.035, -.03, .17], [-.55, .8, -.1], [0, .1, -1], "flat", null, "head"], [3.85, .46, [.26, 1.42, .46], [-.1, .25, .95], [-.1, 1, .05], "flat"], cle(4.8, .5, HANCHE, "loose")],
  fin: [[6.42, .36, [.045, 1.15, .33], [-.75, .55, .3], [-1, .1, 0], "flat"], cle(6.95, .3, REPOS, "loose")],
};
JU.D = JU.R(false); JU.DS = JU.R(true); JU.G = [JU.tape, JU.tape, JU.lunettes, JU.poing, JU.bisou].map(L => [...JU.menton, ...L, ...JU.fin]);
/** Pancarte : hauteur du geste, angle autour du manche, face montrée (0 cachée, 1 note), bascule. Partagé par la pose et l'accessoire. */
const toupie = u => TAU * seg(u, 2.36, 2.86) + TAU * seg(u, 5.62, 6.0), revele = u => u > 2.5 && u < 5.8;

// ============================== 3. Un, deux, trois… soleil ! ==============================
const UDT = [.62, 1.12, 1.62, 4.86, 5.3, 5.74], STOP1 = 2.2, STOP2 = 6.2, DOS = 2.75;
/** Orientation du meneur : dos aux joueurs pour compter, volte-face au « soleil ». b : direction des joueurs. */
const meneur = (t, b, seul) => { const s = b < 0 ? -1 : 1, d = b - s * DOS; return d * seg(t, .02, .5) + s * DOS * (seg(t, STOP1 - .04, STOP1 + .2) - seg(t, 4, 4.5) + seg(t, STOP2 - .04, STOP2 + .2)) - (b - (seul ? s * 1.8 : 0)) * seg(t, 9.0, 9.5) - (seul ? s * 1.8 : 0) * seg(t, 8.13, 8.45); };
/** Le regard balaie la cour, puis il fouille du doigt. */
const FOU1 = [2.75, 0, 3.0, 1, 3.3, 1, 3.6, -1, 3.85, -1, 4.0, 0], FOU2 = [6.55, 0, 6.8, -1, 7.0, -1, 7.25, 1, 7.42, 1, 7.6, 0], fouille = t => .55 * suite(FOU1, t) + .5 * suite(FOU2, t);
/** Horloge du meneur : la fin s'étire un peu, le temps que les autres se relèvent pour de vrai. */
const tMeneur = t => t < 8.6 ? t : 8.6 + (t - 8.6) / 1.4;
const SO = {
  yeux: (t, d) => [t, d, [.047, .082, .175], [-.32, 1, -.12], [-.05, -.1, -1], "flat", null, "head"],
  large: (t, d) => [t, d, [.54, 1.4, .28], [.55, .3, .75], [-.1, -1, .15], "flat", [0, .05, .1], undefined, 1],
};
SO.debut = [cle(0, .1, REPOS, "loose"), SO.yeux(.5, .42), SO.large(2.34, .24)];
SO.D = [...SO.debut, [2.95, .34, [.075, .15, .172], [-.92, .1, .15], [.05, -1, .15], "flat", null, "head"], SO.yeux(4.5, .5), [5.52, .16, [.085, -.01, .175], [-.3, 1, -.12], [-.05, -.1, -1], "flat", null, "head"], SO.yeux(5.76, .16), SO.large(6.34, .24), [6.88, .34, [.16, 1.4, .52], [-.08, .02, 1], [-1, -.25, 0], "point"], [7.3, .12, [.16, 1.37, .5], [-.08, .1, 1], [-1, -.25, 0], "point"], [7.42, .12, [.16, 1.4, .56], [-.08, .02, 1], [-1, -.25, 0], "point"]];
SO.G = [...SO.debut, cle(2.95, .36, HANCHE, "loose"), SO.yeux(4.5, .5), SO.large(6.34, .24), cle(6.9, .36, HANCHE, "loose")];
SO.seulD = [...SO.D, [7.82, .3, [.125, .17, -.02], [-.35, .75, -.45], [-.6, -.7, -.2], "hold", null, "head"], [8.28, .2, [.42, 1.84, .12], [.35, 1, .1], [-.2, .1, 1], "flat"], [8.82, .34, [.1, 1.13, .2], [-.95, .1, .2], [0, .1, -1], "flat"], cle(9.5, .4, REPOS, "loose")];
SO.seulG = [...SO.G, [8.28, .2, [.42, 1.84, .12], [.35, 1, .1], [-.2, .1, 1], "flat"], [8.86, .36, [.24, 1.27, .5], [-.08, -.12, 1], [-1, -.1, 0], "point"], cle(9.5, .4, REPOS, "loose")];
SO.epaules = [[8.3, .34, [.45, 1.24, .28], [.55, .15, .8], [-.05, 1, .1], "flat"], [8.95, .34, [.11, 1.13, .2], [-.95, .1, .2], [0, .1, -1], "flat"], cle(9.5, .4, REPOS, "loose")];
SO.bandeD = [...SO.D, ...SO.epaules]; SO.bandeG = [...SO.G, ...SO.epaules];
function menePose(t0, V, w, c) {
  const t = tMeneur(t0);
  const ov = c?.overlay, seul = ov?.seul ?? 1, lob = !!c?.isLobbyModel, b = faceOf(c, lob ? 1.15 : -1), th = meneur(t, b, seul), sc = fouille(t); let coup = 0, leve = 0; for (const u of UDT) { coup = max(coup, kickE(t - u)); leve = max(leve, saut(t, u - .26, .26)); }
  const compte = hump(t, .35, .55, 2.05, 2.2) + hump(t, 4.3, 4.6, 6.05, 6.2), s1 = saut(t, STOP1 - .1, .34), s2 = saut(t, STOP2 - .1, .34), peur = seul ? saut(t, 8.12, .36) : 0, y = .13 * max(s1, s2) + .2 * peur, pre = hump(t, 1.92, 2.06, 2.08, 2.18) + hump(t, 5.92, 6.06, 6.08, 6.18), rec = hump(t, 2.36, 2.46, 2.5, 2.8) + hump(t, 6.36, 6.46, 6.6, 7), guet = hump(t, 2.6, 2.9, 3.8, 4.05), triche = hump(t, 5.36, 5.5, 5.6, 5.76), non = seul ? hump(t, 7.55, 7.75, 8.02, 8.12) : 0, rire = seg(t, 8.62, 8.85) * (1 - seg(t, 9.3, 9.55)), ha = rire * abs(sin(t * 10)), ep = seul ? 0 : hump(t, 8.05, 8.3, 8.55, 8.8), fi = hump(t, 6.75, 6.95, 7.5, 7.7);
  const R = main(seul ? SO.seulD : SO.bandeD, t, w, -1, y), L = main(seul ? SO.seulG : SO.bandeG, t, w, 1, y), F = appuis(.17 + .06 * rec, .03 + .05 * fi, y); visage(R, (ov?.oeil ?? .085) - .085, (ov?.nez || 0) * compte); visage(L, (ov?.oeil ?? .085) - .085, (ov?.nez || 0) * compte);
  if (!ov || !ov.rang) F.L[1] += .1 * leve; pas(F, t < 1 ? min(1, max(0, (t - .02) / .5)) : t < 5 ? min(1, max(0, (t - 4) / .5)) : min(1, max(0, (t - 9) / .5)), 1.4);
  const o = turn({ arms: BRAS(V), hands: { R, L }, feet: F, feetW: w, bob: (y + .02 * ha) * w, drop: (.03 + .1 * pre + .12 * rec + .045 * coup * compte) * w, pitch: .05 * guet * w, sway: sc * .9 * w, roll: (.05 * leve * compte) * w,
    spine: [(.12 * compte + .14 * pre - .06 * rec + .12 * guet + .1 * fi - .12 * peur - .08 * non + .12 * rire - .07 * ha) * w, (.3 * sc) * w], head: [(-.12 * compte - .06 * coup * compte - .04 * guet + .1 * non + .1 * peur + .1 * ha - .05 * rire) * w, (.45 * sc + (b < 0 ? -.55 : .55) * triche) * w] }, th);
  o.flat = .42; if (ep) { R.p[1] += .04 * ep; L.p[1] += .04 * ep; } return o;
}
const kickE = u => u < 0 || u > .3 ? 0 : (1 - u / .3) ** 2;
/** Marche mimée sur la pointe des pieds : seules les secondes « dos tourné » font avancer les pas. */
const marcheT = t => t < STOP1 ? max(0, t - .45) : t < 4.3 ? STOP1 - .45 : t < STOP2 ? STOP1 - .45 + t - 4.3 : STOP2 - 4.3 + STOP1 - .45;
const FIGES = [null,
  { R: [.5, 1.74, .04], RF: [.35, -.75, .3], L: [.5, 1.74, .04], LF: [.35, -.75, .3], pR: [-.05, .125, 0], pL: [.1, .6, .24], pitch: .02, roll: -.04, tx: .05, curl: "hold" },
  { R: [.58, 1.66, -.14], RF: [.7, .7, -.1], L: [.5, 1.08, .42], LF: [.55, -.3, .75], pR: [-.1, .42, .46], pL: [.06, .125, -.02], pitch: -.26, roll: .05, tx: -.04, curl: "flat" },
  { R: [.66, 1.2, .34], RF: [.95, .05, .2], L: [.66, 1.26, .34], LF: [.95, .15, .2], pR: [-.05, .125, .06], pL: [.1, .62, -.5], pitch: .5, roll: -.02, tx: .04, curl: "flat" },
  { R: [.3, 1.02, -.24], RF: [.05, -.5, -.6], L: [.16, 1.36, .4], LF: [-.2, .7, .6], pR: [-.07, .125, .2], pL: [.1, .46, -.4], pitch: .16, roll: -.05, tx: .05, curl: "fist" }];
const PATTE = [[.15, 1.27, .33], [-.1, -.55, .8], [-.15, -.8, -.5]];
/** Relevé : les talons reviennent sous lui (ram), puis il pousse sur ses jambes, mains sur les genoux (pousse). */
const REL = 8.68, relache = r => REL + .025 * r;
// Réglages de l'image en cours, partagés par les deux mains et les deux pieds d'un joueur : rien n'est créé à chaque image.
const JO = { P: null, w: 0, k: 0, va: 0, bas: 0, tr: 0, moul: 0, tour: 0, y: 0, pose: 0, talon: 0 };
function mainJoueur(s, Pp, F, up) {
  const { P, w, k, va, bas, tr, moul, tour, y } = JO, h = CASES[cas = (cas + 1) % 40], a = tour * (s > 0 ? 1 : -1); h.at = undefined; h.curl = k > .5 ? P.curl : "loose"; h.k = w * (1 - bas) * max(va, k);
  for (let j = 0; j < 3; j++) { h.p[j] = lerp(PATTE[0][j], Pp[j], k); h.f[j] = lerp(PATTE[1][j], F[j], k); h.n[j] = lerp(PATTE[2][j], j === 0 ? -.25 : j === 1 ? -.9 : .2, k); }
  h.p[1] += (.05 * up + y) * va + .012 * tr + .3 * moul * sin(a); h.p[2] += .06 * up * va + .26 * moul * cos(a); h.p[0] += .01 * tr;
  if (s < 0) { h.p[0] *= -1; h.f[0] *= -1; h.n[0] *= -1; } return h;
}
/** Mains du relevé : appui au sol derrière lui, poussée sur les genoux, puis les bras retombent. */
const LEVE = [[8.6, .1, [.41, .17, -.05], [.31, -.94, .18], [-.95, -.3, .1], "flat"], [8.96, .3, [.47, .2, -.08], [.3, -.85, .4], [-.95, -.35, .1], "flat"], [9.24, .27, [.27, .72, .3], [-.2, -.4, .9], [-.15, -.88, -.4], "flat", [.14, .02, 0]], [9.42, .18, [.25, .8, .28], [-.15, -.5, .85], [-.2, -.85, -.45], "flat"], cle(9.7, .28, REPOS, "loose")];
const PIEDS = Array.from({ length: 24 }, () => [0, 0, 0]); let pied = 0;
/** Pied d'un joueur : q, sa place de statue ; lift, sa levée pendant la marche ; rm, son retour sous le corps au relevé. */
function piedJoueur(q, s, lift, rm) {
  const { k, va, tr, pose, talon } = JO, o = PIEDS[pied = (pied + 1) % 24]; o[0] = lerp(lerp(s * (.11 - .02 * lift), q[0], k), s * .15, pose);
  o[1] = lerp(lerp(.17 + .34 * lift, q[1] + (q[1] > .2 ? .014 * tr : 0), k) - (1 - max(va, k)) * .045, lerp(.15, .125, rm) + .075 * sin(rm * PI) + talon, pose); o[2] = lerp(lerp(.02 + .16 * lift, q[2], k), lerp(.42, .1, rm), pose); return o;
}
/** Les joueurs : genoux très hauts, puis statues qui tremblent, puis par terre ; ils ramènent leurs pieds, poussent sur leurs jambes et se relèvent. */
function joueurPose(t, V, w, c) {
  const r = c?.overlay?.rang || 1, P = FIGES[r], m = marcheT(t), ph = m / .37 * PI + r * 1.7, sR = max(0, sin(ph)), sL = max(0, -sin(ph)), fige = hump(t, STOP1, STOP1 + .13, 4.02, 4.3) + seg(t, STOP2, STOP2 + .13) * (1 - seg(t, 7.72 + .04 * r, 7.95 + .04 * r)), va = hump(t, .3, .5, STOP1, STOP1 + .13) + hump(t, 4.05, 4.3, STOP2, STOP2 + .13), T1 = hump(t, 2.3, 4, 4, 4.1) * .55 + hump(t, 6.3, 7.4, 7.7, 7.85), tr = T1 * (.6 * sin(t * 47 + r) + .4 * sin(t * 61));
  const T0 = relache(r), assis = seg(t, 7.72 + .04 * r, 8.0 + .04 * r), ram = seg(t, T0, T0 + .4), pousse = seg(t, T0 + .36, T0 + .9), bas = assis * (1 - ram), acc = ram * (1 - pousse), moul = hump(t, 7.2, 7.5, 7.8, 8), reb = .1 * saut(t, 8 + .04 * r, .26), rire = hump(t, 8.35, 8.6, 9.0, 9.4), ha = rire * abs(sin(t * 10 + r)), bal = (.14 * sin((t - 7) * 6) * moul), k = max(0, fige), y = .035 * (sR + sL) * va, elan = hump(t, T0 + .1, T0 + .36, T0 + .46, T0 + .85), fier = saut(t, T0 + .74, .34), chute = .77 * bas + .47 * acc;
  JO.P = P; JO.w = w; JO.k = k; JO.va = va; JO.bas = bas; JO.tr = tr; JO.moul = moul; JO.tour = t * 17; JO.y = y; const tm = t - .025 * r, prise = seg(tm, 8.57, 8.68); JO.talon = .16 * hump(t, T0, T0 + .12, T0 + .16, T0 + .32); JO.pose = t > 8.5 ? 1 - seg(t, T0 + .85, T0 + 1.1) : ease(bas * 2);
  const FR = piedJoueur(P.pR, -1, sR, seg(t, T0 + .06, T0 + .26)), FL = piedJoueur(P.pL, 1, sL, seg(t, T0 + .2, T0 + .4));
  const o = { arms: { R: [V(-.45 - .3 * bas, -.75, .3 - .7 * bas), V(-.1 - .1 * bas, .2 - 1.1 * bas, .9 - 1.1 * bas)], L: [V(.45 + .3 * bas, -.75, .3 - .7 * bas), V(.1 + .1 * bas, .2 - 1.1 * bas, .9 - 1.1 * bas)] }, hands: { R: prise > 0 ? main(LEVE, tm, w * prise, -1) : mainJoueur(-1, P.R, P.RF, sR), L: prise > 0 ? main(LEVE, tm, w * prise) : mainJoueur(1, P.L, P.LF, sL) }, fingers: { R: "flat", L: "flat" }, fingersK: bas,
    legs: { R: [V(-.24 * bas - .1 * (1 - bas), lerp(-1, -.2 + .5 * reb * 6 * .1, bas), lerp(.1, 1, bas)), V(-.07, lerp(-1, -.32, bas), lerp(-.1, 1, bas))], L: [V(.24 * bas + .1 * (1 - bas), lerp(-1, -.06 + .3 * ha, bas), lerp(.1, 1, bas)), V(.09, lerp(-1, -.45, bas), lerp(-.1, 1, bas))] }, feet: { R: FR, L: FL }, feetW: w * (1 - ease(bas * 2 - 1)) * seg(t, .02, .3),
    bob: (.045 * va + y + reb + .02 * ha + .03 * fier) * w, drop: (chute + .03 * k * (1 - bas)) * w, pitch: ((.12 * va + (P.pitch + (P.pitch < 0 ? -.12 : .1) * moul) * k) * (1 - bas) - .2 * bas + .34 * elan) * w, roll: (.05 * (sR - sL) * va + (P.roll + .03 * tr + bal) * k * (1 - bas) + .05 * sin(t * 5) * rire * (1 - ram) + .05 * hump(t, T0, T0 + .16, T0 + .24, T0 + .45)) * w, sway: .06 * (sL - sR) * va * w,
    spine: [(.1 * va + .22 * bas - .08 * ha + .05 * rire + .26 * elan - .08 * fier) * w, 0], head: [(.06 * va - .5 * min(0, -P.pitch) * k * (1 - bas) + .1 * ha - .05 * bas + .22 * elan + .06 * fier) * w, (.18 * sin(t * 3.4) * va + .03 * tr) * w], move: [P.tx * -1 * k * (1 - bas), -.1 * acc] };
  const tq = seg(t, T0 + .84, T0 + 1.2), face = faceOf(c, 0); if (tq > 0 && tq < 1) { pas(o.feet, tq, face); vrille(o.feet.R, face * .8 * (tq - ease(tq * 2))); vrille(o.feet.L, face * .8 * (tq - ease(tq * 2 - 1))); } const a = face * seg(t, .05, .55) * (1 - tq); turn(o, a); const mx = o.move[0], mz = o.move[1]; o.move[0] = mx * cos(a) + mz * sin(a); o.move[1] = -mx * sin(a) + mz * cos(a); o.toe = { R: .75 * max(va * (1 - .4 * sR), 0) + (P.pR[1] < .2 ? 0 : .5) * k + .3 * fier, L: .75 * va * (1 - .4 * sL) + (P.pL[1] < .2 ? 0 : .5) * k + .3 * fier }; return o;
}

// ============================== 4. J'ai la fève ! ==============================
const HACHE = 1.2, CRAC = 2.05, SORT = 3.2, ENVOL = 3.95, POSE = 4.35, BF = .36, BAL = 4.6, JETE = 4.84, GLISSE = 8.04;
const HANG = (q, n, u) => q > 3 ? TAU / 4 * (min(4, n - 3) + (n - 3 < 4 ? ease(u / .55) : 0)) : 0, tempsF = t => (t - BAL) / BF, COUPE = [[-.055, 1.13, .42], [-.25, -.25, .95], [-1, -.1, 0]], PRISE = [[-.06, 1.15, .43], [-.2, -.35, .9], [-.75, -.6, 0]], PLAT = [[.265, 1.08, .37], [-.1, .1, 1], [0, 1, 0]];
const FE = {
  R: lob => [cle(0, .1, REPOS, "loose"), [.5, .4, [.06, 1.06, -.17], [-.95, .1, .05], [0, .1, -1], "flat", [.14, 0, 0]], [1.04, .4, [.17, 1.6, .36], [-.2, .55, .8], [-1, 0, .1], "flat", [.22, 0, .1]], cle(HACHE, .13, COUPE, "flat"), [1.55, .28, [.2, 1.43, .4], [-.4, .3, .85], [-.4, .85, .1], "hold", [.05, 0, .04]], [1.95, .32, [0, .052, .238], [-.8, .35, -.45], [0, .6, -.8], "hold", null, "head"], [2.6, .36, PRISE[0], PRISE[1], PRISE[2], "hold"], [2.9, .28, [.118, .035, .082], [-.12, 1, -.1], [-1, 0, -.35], "flat", null, "head"], [3.18, .24, [.02, -.05, .185], [-.6, .65, -.45], [-.05, .15, -1], "hold", null, "head"], [3.56, .36, [.21, lob ? 1.76 : 1.9, .22], [-.12, 1, .15], [-.3, -.1, 1], "hold", null, undefined, 1], [3.98, .12, [.21, lob ? 1.68 : 1.8, .24], [-.12, 1, .15], [-.3, -.1, 1], "hold"], [4.1, .1, [.21, lob ? 1.79 : 1.94, .2], [-.12, 1, .05], [-.3, -.1, 1], "flat"], cle(4.52, .34, PRISE, "hold"), [4.98, .36, [.33, 1.4, .3], [-.3, .22, .9], [-1, 0, -.3], "handle"], [7.68, .34, [.52, 1.02, .08], [.25, -.1, .9], [-1, 0, .2], "handle"], [8.42, .3, [.13, .02, .1], [-.12, 1, .05], [-1, 0, -.25], "flat", null, "head"], cle(8.93, .32, REPOS, "loose")],
  L: [cle(0, .1, REPOS, "loose"), [.42, .36, [.36, 1.6, .14], [.35, .2, .9], [0, 1, 0], "flat", [.14, .02, .1]], cle(.84, .36, PLAT, "flat", [.08, 0, .06]), [4.68, .15, [.25, .99, .36], [-.1, .1, 1], [0, 1, 0], "flat"], [JETE, .15, [.28, 1.4, .36], [-.05, .3, .95], [0, 1, -.2], "flat"], [5.3, .38, [.4, 1.6, .2], [.1, 1, .05], [-.2, 0, 1], "flat"], [7.62, .32, [-.03, 1.29, .2], [-.95, .25, -.15], [0, .1, -1], "flat"], [8.42, .3, [.13, .02, .1], [-.12, 1, .05], [-1, 0, -.25], "flat", null, "head"], cle(8.93, .32, REPOS, "loose")],
  sujet: [cle(0, .1, REPOS, "loose"), [.85, .45, [.05, 1.2, .3], [-.55, .5, .65], [-1, 0, 0], "flat"], [2.12, .16, [.3, 1.42, .3], [.25, 1, .15], [-.2, 0, 1], "flat"], [2.7, .4, [.095, -.015, .115], [-.15, 1, -.05], [-1, 0, -.35], "flat", null, "head"], [3.6, .36, [.33, 1.6, .24], [.2, 1, .15], [-.3, 0, 1], "flat"], [4.55, .3, [.12, 1.3, .36], [-.12, .75, .65], [-1, 0, 0], "flat"], [7.7, .34, [.03, 1.27, .2], [-.95, .25, -.15], [0, .1, -1], "flat"], [8.5, .3, [.08, 1.12, .2], [-.95, .1, .2], [0, .1, -1], "flat"], cle(8.93, .32, REPOS, "loose")],
};
FE.J = FE.R(false); FE.S = FE.R(true);
/** En partie, la caméra est derrière son épaule droite : il se tourne de ce côté et se voit de profil couper, croquer et sortir la fève, puis se redresse d'un petit saut au deuxième temps de la danse. */
const BIAIS = -1.1, biais = (t, lob) => lob ? 0 : BIAIS * seg(t, .05, .6) * (1 - ease((tempsF(t) - 2) / .55));
function roiPose(t, V, w, c) {
  const lob = !!c?.isLobbyModel, yy = (c?.overlay?.oeil ?? .137) - .137, zz = c?.overlay?.nez || 0, q = tempsF(t), n = floor(q), u = q - n, danse = hump(t, 4.7, 4.95, 7.4, 7.6), pre = hump(t, .95, 1.08, 1.12, 1.2), coup = hump(t, 1.17, 1.21, 1.26, 1.5), mord = hump(t, 1.72, 1.95, 2.02, 2.3), crac = t > CRAC ? exp(-(t - CRAC) * 7) * sin((t - CRAC) * 55) : 0, raide = hump(t, CRAC, CRAC + .05, 2.35, 2.65), mal = hump(t, 2.65, 2.9, 3, 3.2), haut = hump(t, SORT + .05, 3.5, 4.3, 4.55), choc = hump(t, POSE - .02, POSE + .05, POSE + .08, POSE + .3), salut = hump(t, 7.55, 7.92, 8.02, 8.3), perdu = hump(t, 8.12, 8.3, 8.72, 8.9), hop = danse * saut(u, .0, .55), s = n % 2 ? 1 : -1, y = .045 * hop, quart = HANG(q, n, u), lance = hump(t, 4.6, 4.68, 4.72, 4.84);
  const R = main(lob ? FE.S : FE.J, t, w, -1, y), L = main(FE.L, t, w, 1, y), vag = sin(t * 7.2) * hump(t, 5.2, 5.4, 7.2, 7.4); { const v = yy + .012 * sin(t * 22) * perdu; visage(R, v, zz); visage(L, v, zz); } if (!R.at) { R.p[1] += .075 * danse * (.5 - ease(u * 2) + ease(u * 2 - 1)) * 2 * .5; R.p[0] += .02 * crac; } if (!L.at) { L.n[0] += .9 * vag; L.p[0] += .035 * vag; L.f[0] += .22 * vag; L.p[1] += .02 * crac + .02 * bump(t - HACHE - .03, .05) * -1; }
  const F = appuis(.165, .04, y); F.L[2] += .17 * salut; F.L[1] += .2 * salut * (1 - salut); if (s > 0) F.R[1] += .1 * hop; else F.L[1] += .1 * hop;
  const o = { arms: BRAS(V), hands: { R, L }, feet: F, feetW: w, toe: 0, bob: (y + .05 * haut + .012 * crac) * w, drop: (.02 + .05 * pre + .07 * coup + .06 * lance + .1 * choc + .07 * salut + .05 * mal) * w, pitch: (.42 * salut + .05 * mord) * w, sway: (.1 * hump(t, .1, .4, .55, .9) - .22 * pre + .2 * coup + .12 * s * danse * (1 - u) * .8 + .1 * sin(t * 9) * mal) * w, roll: (.05 * s * danse * sin(u * PI) + .02 * crac + .05 * mal) * w,
    spine: [(-.05 - .07 * pre + .1 * coup + .13 * mord - .12 * raide + .16 * mal - .17 * haut - .13 * danse + .12 * choc + .4 * salut - .04 * perdu) * w, (-.18 * pre + .15 * coup) * w], head: [(-.08 * pre - .06 * coup - .1 * mord + .14 * raide - .12 * mal + .3 * haut * (1 - choc) + .06 * danse - .1 * choc - .16 * salut + .02 * crac) * w, (.24 * hump(t, .5, .7, 1.1, 1.3) - .16 * mal + .1 * s * danse * sin(u * PI) - .1 * haut + .3 * sin(t * 7) * perdu) * w] };
  if (!lob && t < .7) pas(F, min(1, max(0, (t - .05) / .55)), BIAIS); turn(o, quart + biais(t, lob)); o.toe = 0; return o;
}
/** Les amis du roi : gourmands, inquiets, émerveillés, puis ils frappent dans leurs mains et s'inclinent. */
function sujetPose(t, V, w, c) {
  const r = c.overlay.rang, yy = (c.overlay.oeil ?? .137) - .137, q = tempsF(t), n = floor(q), u = q - n, s = (n + r) % 2 ? 1 : -1, tape = hump(t, 4.45, 4.62, 7.4, 7.65), sur = saut(t, CRAC + .04, .26), faim = hump(t, .6, .95, 1.9, 2.05), souci = hump(t, 2.5, 2.75, 3.2, 3.5), oh = hump(t, 3.45, 3.7, 4.2, 4.45), salut = hump(t, 7.6 + .04 * r, 7.98, 8.3, 8.6), rit = hump(t, 8.45, 8.6, 8.8, 8.95), ha = rit * abs(sin(t * 13)), clap = abs(sin(q * PI)), y = (.05 * sur + .03 * tape * saut(u, 0, .6)), a = faceOf(c, 0) * seg(t, .05, .6) * (1 - seg(t, 8.5, 8.95));
  const R = main(FE.sujet, t, w, -1, y), L = main(FE.sujet, t, w, 1, y), m = .035 * sin(t * 14) * faim; visage(R, yy, 0); visage(L, yy, 0); if (!R.at) { R.p[1] += m; L.p[1] -= m; const e = tape * (.13 * clap - .085); R.p[0] -= e; L.p[0] += e; }
  const F = appuis(.16, .04, y); F.L[2] += .12 * salut; F.L[1] += .18 * salut * (1 - salut); if (s > 0) F.L[1] += .035 * tape * saut(u, 0, .6); else F.R[1] += .035 * tape * saut(u, 0, .6); pas(F, t < 2 ? min(1, max(0, (t - .05) / .55)) : min(1, max(0, (t - 8.5) / .45)), a);
  return turn({ arms: BRAS(V), hands: { R, L }, feet: F, feetW: w, bob: y * w, drop: (.03 + .05 * tape * (1 - clap) + .04 * salut) * w, pitch: (.07 * faim + .3 * salut) * w, sway: .1 * s * tape * (1 - u) * w, roll: .045 * s * tape * w, spine: [(.08 * faim + .1 * souci - .1 * oh - .04 * tape + .35 * salut + .08 * rit - .06 * ha - .1 * sur) * w, 0], head: [(.02 * faim - .06 * souci + .16 * oh - .2 * salut + .08 * ha + .1 * sur) * w, (.16 * sin(t * 4 + r) * faim) * w] }, a);
}

// ============================== Poses ==============================
export const POSES = {
  s1_photobande(t, V, w, bass, hit, c) {
    const ov = c?.overlay, r = ov?.rang || 0, lob = !!c?.isLobbyModel, a = faceOf(c, lob ? 1 : -.6), o = r === 1 ? veePhoto(t, V, w) : r === 2 ? lapinPhoto(t, V, w, ov.cote || 1) : r === 3 ? sautPhoto(t, V, w, lob ? .2 : .42) : r === 4 ? perduPhoto(t, V, w, (ov.oeil ?? .085) - .06) : chefPhoto(t, V, w, ov?.ciel, lob && !ov?.fond ? 1 : 0);
    const rire = (o.rit || 0) * hump(t, 5.7, 6.1, 8, 8.5), ha = rire * abs(sin(t * 9.5)), vers = seg(t, .05, .65) * (1 - seg(t, 8.35, 8.95)), vire = ov?.tour ? seg(t, 5.12, 5.8) : 0, a1 = a * .82 + (o.dos ? 1.95 * o.dos : 0) + (ov?.tour || 0) * vire;
    o.bob = (o.bob || 0) + .02 * ha * w; o.spine[0] += (.1 * rire - .07 * ha); o.head[0] += .1 * ha - .04 * rire; o.head[1] = (o.head[1] + (ov?.vue || 0) * seg(t, 5.2, 5.8) * (1 - seg(t, 7.9, 8.4)) + a * .18 * (1 - vire)) * w; o.head[0] *= w; o.spine[0] *= w; o.spine[1] *= w;
    pas(o.feet, t < 4 ? min(1, max(0, (t - .05) / .6)) : r === 4 && t < 4.7 ? min(1, max(0, (t - 4.2) / .42)) : t > 8 ? min(1, max(0, (t - 8.35) / .6)) : ov?.tour ? min(1, max(0, (t - 5.12) / .68)) : 0, r === 4 ? 1.9 : a);
    o.feetW = w * (o.feetK ?? 1); return turn(o, a1 * vers);
  },
  s1_juges(t, V, w, bass, hit, c) {
    const r = c?.overlay?.rang || 0, u = tJuge(t, r), lob = !!c?.isLobbyModel, R = main(lob ? JU.DS : JU.D, u, w, -1), L = main(JU.G[r], u, w), pense = hump(u, .9, 1.15, 2, 2.2), pre = hump(u, 1.95, 2.2, 2.3, 2.46), haut = hump(u, 2.36, 2.6, 5.45, 5.75), tac = bump(u - 3.86, .07) + bump(u - 4.12, .07), oui = sin((u - 2.75) * 9) * hump(u, 2.72, 2.9, 3.35, 3.5) + sin((u - 4.9) * 9) * hump(u, 4.85, 5, 5.35, 5.5), pointe = hump(u, 2.38, 2.52, 2.72, 3) + .7 * hump(u, 4.55, 4.75, 4.9, 5.2), hum = sin((u - .9) * 2.6), mains = hump(u, 6.25, 6.4, 6.75, 6.95) * sin((u - 6.3) * 24), montre = hump(u, 3.4, 3.7, 4.35, 4.7) * (r < 2 ? 1 : 0), tapeP = pense * max(0, sin((u - 1) * TAU / .42));
    if (L.at && r < 9 && pense > 0) L.p[1] += .012 * sin((u - 1) * 9) * pense; if (!R.at) { R.p[1] += .03 * oui * haut + .025 * mains; R.p[0] += .012 * tac; } if (!L.at) L.p[1] -= .025 * mains;
    return { arms: BRAS(V), hands: { R, L }, feet: { R: [-.165, .125 + .045 * pointe, -.05], L: [.17, .125 + .045 * pointe, .07] }, feetW: w, toe: { R: .6 * pointe, L: -.3 * tapeP + .6 * pointe }, flat: .42,
      bob: .055 * pointe * w, drop: (.03 + .1 * pre + .015 * abs(hum) * pense) * w, sway: (-.1 * pense + .2 * hum * pense * .4 + .14 * haut - .3 * montre) * w, roll: (.045 * hum * pense - .05 * haut + .03 * montre) * w,
      spine: [(.05 * pense + .16 * pre - .13 * haut + .06 * montre + .02 * oui) * w, (-.05 * haut + .1 * hum * pense) * w],
      head: [(-.05 * pense + .1 * pre * -1 + .1 * haut - .13 * oui * -1 * haut - .08 * tac) * w, (.16 * hum * pense - .34 * montre * (1 - seg(u, 4.0, 4.3)) - .12 * hump(u, 2.4, 2.6, 2.7, 3) + (r === 3 ? .15 * sin(u * 11) * hump(u, 2.9, 3, 3.8, 4) : 0)) * w] };
  },
  s1_soleil123(t, V, w, bass, hit, c) { return c?.overlay?.rang ? joueurPose(t, V, w, c) : menePose(t, V, w, c); },
  s1_feve(t, V, w, bass, hit, c) { return c?.overlay?.rang ? sujetPose(t, V, w, c) : roiPose(t, V, w, c); },
};

/** Visages des autres rangs (identifiant_rang), choisis par « bande » au lancement. */
const ROLES = {
    s1_photobande_1: t => (t < 5.1 ? (t < 1.9 || t > 3.1 ? "cheeky" : "joy") : t < 5.8 ? "happy" : "laugh"),
    s1_photobande_2: t => (t < 3 ? "cheeky" : t < 5.1 ? "joy" : t < 5.8 ? "happy" : "laugh"),
    s1_photobande_3: t => (t < 2.6 ? "happy" : t < 3.5 ? "effort" : t < 5.1 ? "joy" : t < 5.8 ? "happy" : "laugh"),
    s1_photobande_4: t => (t < 4 ? "unsure" : t < 5.6 ? "surprised" : t < 6.8 ? "pout" : "laugh"),
    s1_juges_1: t => (t < 1 ? "happy" : t < 1.8 ? "focus" : t < 2.6 ? "unsure" : t < 3.3 ? "joy" : t < 5.6 ? "cheeky" : "happy"),
    s1_juges_2: t => (t < 1.2 ? "calm" : t < 2.85 ? "focus" : t < 5.7 ? "smirk" : "calm"),
    s1_juges_3: t => (t < 1 ? "happy" : t < 3.1 ? "unsure" : t < 4.4 ? "shout" : "joy"),
    s1_juges_4: t => (t < 1.2 ? "happy" : t < 3.35 ? "serein" : t < 4 ? "pout" : "joy"),
    s1_soleil123_0: t => (t < STOP1 ? "happy" : t < 4.1 ? "focus" : t < 5.4 ? "calm" : t < 5.7 ? "cheeky" : t < STOP2 ? "calm" : t < 7.9 ? "fierce" : t < 8.5 ? "smirk" : "laugh"),
    ...Object.fromEntries([1, 2, 3, 4].map(r => ["s1_soleil123_" + r, t => (t < STOP1 ? "cheeky" : t < 4.1 ? "scared" : t < STOP2 ? "smirk" : t < 7.4 ? "scared" : t < 8.1 ? "surprised" : t < 8.5 ? "dizzy" : t < 9.45 ? "laugh" : "happy")])),
    ...Object.fromEntries([1, 2, 3, 4].map(r => ["s1_feve_" + r, t => (t < 1.9 ? "happy" : t < 2.5 ? "surprised" : t < 3.4 ? "unsure" : t < 4.4 ? "awe" : t < 7.6 ? "joy" : t < 8.4 ? "calm" : "laugh")])),
};
/** Visages : le rang 0 porte le nom de l'emote. */
export const FACES = {
  s1_photobande: t => (t < 1.3 ? "smirk" : t < 5.1 ? "cool" : t < 5.8 ? "happy" : t < 6.7 ? "unsure" : t < 7.4 ? "smirk" : "proud"),
  s1_juges: t => (t < .9 ? "smirk" : t < 1.7 ? "unsure" : t < 2.36 ? "focus" : t < 3 ? "joy" : t < 5.6 ? "proud" : "happy"),
  s1_soleil123: t => (t < STOP1 ? "happy" : t < 4.1 ? "focus" : t < 5.4 ? "calm" : t < 5.7 ? "cheeky" : t < STOP2 ? "calm" : t < 7.5 ? "focus" : t < 8.12 ? "unsure" : t < 8.6 ? "scared" : "laugh"),
  s1_feve: t => (t < 1.6 ? "happy" : t < CRAC ? "joy" : t < 2.7 ? "surprised" : t < SORT ? "pain" : t < 4.3 ? "awe" : t < BAL ? "surprised" : t < 7.5 ? "proud" : t < 8.06 ? "calm" : t < 8.3 ? "surprised" : "laugh"),
  ...ROLES,
};

// ============================== Accessoires ==============================
const BOIS = "#c98a4e", BOIS2 = "#9a5f33", LAITON = { c: "#ffcb57", r: .3, m: .62 }, CREME = "#fff0da";
/** Hauteur du trépied sur un sol peint : le tour que font ses trois pointes, sans qu'aucune ne pende. */
const pattes = (scene, p) => { const M = solVisible(scene, p.x, p.y, p.z, .35); let m = M; if (M) for (let i = 0; i < 6; i++) m = min(m, solVisible(scene, p.x + .33 * cos(i * TAU / 6), p.y, p.z + .33 * sin(i * TAU / 6))); return cale(M, m); };
/** Chambre à soufflet sur son trépied de bois : l'objectif regarde vers +Z, le pied est à l'origine. */
const appareil = () => model("eb_appareil", k => {
  for (let i = 0; i < 3; i++) { const a = PI / 2 + i * TAU / 3, x = cos(a), z = sin(a); k.add(limb([x * .06, .97, z * .06], [x * .2, .5, z * .2], .021, .019, 1, 10), { c: fade("y", .5, .97, BOIS2, BOIS), r: .5 }).add(limb([x * .195, .52, z * .195], [x * .335, .03, z * .335], .0135, .012, 1, 10), { c: BOIS, r: .5 }).add(limb([x * .189, .54, z * .189], [x * .205, .485, z * .205], .025, .025, 1, 12), LAITON).add(ball(.02, 12, 8), { c: "#5a2d4a", r: .7 }, x * .337, .02, z * .337).add(limb([0, .66, 0], [x * .155, .655, z * .155], .006, .006, 1, 6), LAITON); }
  k.add(lathe([[0, .955], [.075, .955], [.085, .965], [.085, .985], [.06, 1.0], [.035, 1.02], [.035, 1.045]], 22), LAITON).add(ball(.016, 10, 7), LAITON, 0, .66, 0);
  k.add(rbox(.24, .026, .42, .01), { c: BOIS, r: .42 }, 0, 1.055, .015); for (const s of [-1, 1]) k.add(rbox(.012, .02, .36, .004), LAITON, s * .1, 1.073, .04).add(cyl(.022, .022, .02, 18), LAITON, s * .132, 1.055, .12, 0, 0, PI / 2).add(cyl(.009, .009, .03, 10), LAITON, s * .128, 1.055, .12, 0, 0, PI / 2);
  k.add(rbox(.31, .3, .13, .022), { c: fade("y", 1.07, 1.37, "#f3dcc0", CREME), r: .42 }, 0, 1.222, -.12);
  for (const z of [-.188, -.052]) for (const s of [-1, 1]) k.add(rbox(.324, .024, .02, .008), { c: BOIS, r: .4 }, 0, 1.222 + s * .144, z).add(rbox(.024, .3, .02, .008), { c: BOIS, r: .4 }, s * .15, 1.222, z); for (const s of [-1, 1]) for (const u of [-1, 1]) k.add(ball(.011, 10, 8), LAITON, s * .15, 1.222 + u * .144, -.04);
  const R = [], n = 8; for (let i = 0; i <= n * 2; i++) { const u = i / (n * 2), h = lerp(.128, .088, u) - (i % 2 ? .02 : 0), z = lerp(-.05, .152, u), q = []; for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) q.push([x * h * (x && y ? .95 : 1), 1.222 + y * h * (x && y ? .95 : 1), z]); R.push(q); }
  k.add(loft(R, false), { c: (p, o) => { const h = max(abs(p.x), abs(p.y - 1.222)), u = (p.z + .05) / .202; return o.set("#d23a7d").lerp(COL.set("#ff93bf"), min(1, max(0, (h - lerp(.108, .068, u)) / .02))); }, r: .62 });
  k.add(rbox(.215, .235, .026, .012), { c: BOIS, r: .4 }, 0, 1.215, .165).add(plate(roundRect(.15, .17, .03), .008, .003, { curve: 4, steps: 1 }), { c: "#ff8fbd", r: .4 }, 0, 1.215, .181);
  k.at(0, 1.222, .183, PI / 2, 0, 0, 1, q => { q.add(lathe([[.064, 0], [.066, .008], [.058, .014], [.056, .05], [.063, .056], [.064, .074], [.056, .08], [.05, .078], [.048, .05]], 28), LAITON).add(lathe([[.05, .042], [.044, .05], [.03, .056], [0, .06]], 24), { c: (p, o) => o.set("#1c1240").lerp(COL.set("#4a3fa0"), min(1, hypot(p.x, p.y - 1.222) / .048)), r: .06, m: .2 }); for (let i = 0; i < 18; i++) q.add(box(.0045, .014, .005), LAITON, cos(i / 18 * TAU) * .064, .065, sin(i / 18 * TAU) * .064, 0, -i / 18 * TAU, 0); });
  k.add(ball(.0095, 10, 8), { c: "#ffffff", e: "#ffffff", k: .7, r: .3 }, -.018, 1.244, .236).add(ball(.0045, 8, 6), { c: "#ffffff", e: "#ffffff", k: .6, r: .3 }, .014, 1.208, .238);
  k.add(limb([.17, 1.3, -.1], [.205, 1.34, -.1], .009, .009, 1, 8), LAITON).add(limb([.205, 1.335, -.1], [.205, 1.56, -.1], .0085, .0085, 1, 8), LAITON).add(lathe([[0, 0], [.075, .004], [.092, .022], [.09, .03], [.074, .014], [0, .011]], 22), LAITON, .205, 1.56, -.1, 0, 0, 0, [1, 1, .62]).add(limb([.205, 1.42, -.1], [.205, 1.48, -.1], .015, .015, 1, 10), { c: "#ff6fae", r: .4 });
  const D = (u, v) => { const x = (u - .5) * 2, c = sign(x) * min(1, abs(x) * 1.5), bas = max(0, abs(x) * 1.5 - 1) / .5, z0 = -.19 - .035 * sin(v * PI * .5), y0 = 1.397, tombe = v > .3 ? (v - .3) / .7 : 0, dos = min(1, v / .3); return [c * (.168 + .02 * bas + .03 * tombe) + .012 * sin(tombe * 5 + x * 9) * tombe, y0 - bas * (.2 - .1 * tombe) - tombe * (.34 + .02 * cos(x * 9)) + .004 * cos(x * 14) * (1 - tombe), lerp(-.03, z0 - .02, ease(dos)) - .045 * tombe - .024 * tombe * sin(x * 11 + 1)]; };
  k.add(sheet(D, 30, 15, -.007), { c: (p, o, nn, l) => o.set("#4b2a72").lerp(COL.set("#8a5cc0"), min(1, max(0, .5 + .7 * nn.y + .4 * nn.x))), r: .95 });
  for (const [u0, v0, u1, v1] of [[0, 1, 1, 1], [0, 0, 0, 1], [1, 0, 1, 1]]) { const L = []; for (let i = 0; i <= 26; i++) L.push(D(lerp(u0, u1, i / 26), lerp(v0, v1, i / 26))); k.add(tube(L, .0065, { seg: 40, rad: 5 }), { c: "#ffcf6a", r: .45, m: .4 }); }
  k.add(cyl(.016, .02, .016, 16), LAITON, 0, 1.34, .165);
});
/** Le petit oiseau du photographe, sur son ressort. */
const oiseau = () => model("eb_oiseau", k => {
  const H = []; for (let i = 0; i <= 70; i++) { const a = i / 70 * TAU * 5; H.push([cos(a) * .026, i / 70 * .12, sin(a) * .026]); } k.add(tube(H, .0045, { seg: 70, rad: 4 }), { c: "#dfe7f2", r: .22, m: .9 });
  k.add(ball(.056, 18, 12), { c: fade("y", .12, .22, "#ffa51e", "#ffd640"), r: .6 }, 0, .168, 0, 0, 0, 0, [1, .95, 1.05]).add(ball(.043, 16, 11), { c: "#ffd640", r: .6 }, 0, .222, .014).add(ball(.036, 12, 9), { c: "#fff6d8", r: .7 }, 0, .158, .034, 0, 0, 0, [.92, .95, .8]);
  k.add(new THREE.ConeGeometry(.013, .032, 10), { c: "#ff7a3c", r: .4 }, 0, .218, .068, PI / 2, 0, 0).add(ball(.02, 14, 10), { c: "#ffc83c", r: .6 }, 0, .165, -.062, .5, 0, 0, [.8, .5, 1.6]);
  for (const s of [-1, 1]) k.add(ball(.0075, 10, 8), { c: "#2b1430", r: .15 }, s * .019, .233, .049).add(ball(.03, 14, 10), { c: "#ffa92e", r: .6 }, s * .055, .172, -.002, .2, 0, s * .55, [.4, .95, 1.1]).add(ball(.009, 8, 6), { c: "#ff8fb0", r: .8 }, s * .032, .215, .04); for (const s of [-1, 0, 1]) k.add(limb([0, .258, .008], [s * .014, .288, -.004], .005, .0025), { c: "#ffa92e", r: .6 });
});
/** Contour dentelé d'un tirage carré : n festons par côté, un feston rond à chaque coin. demi : demi-côté, du centre aux creux. */
const dentelle = (demi, n) => { const P = [], r = demi / n; for (let q = 0; q < 4; q++) for (let i = 0; i < n; i++) { const a0 = i ? 0 : -PI / 2, na = i ? 7 : 11; for (let j = 0; j < na; j++) { const a = lerp(a0, PI, j / na), x = -demi + 2 * r * i - r * cos(a), y = demi + r * sin(a), c = cos(q * PI / 2), s = sin(q * PI / 2); P.push([x * c + y * s, y * c - x * s]); } } return P; };
/** La photo : papier jaune festonné, même marge des quatre côtés, un filet blanc autour de l'image (assortie à la bannière « Souvenirs de la bande »). */
const COTE_PHOTO = .262, CADRE = () => model("eb_cadre", k => { k.add(plate(dentelle(.151, 9), .01, .002, { curve: 1, steps: 1 }), { c: "#ffe08e", r: .6, e: "#ffc95a", k: .14 }); for (const s of [-1, 1]) k.add(plate(roundRect(.276, .276, .003), .002, 0, { curve: 1 }), { c: "#fffdf8", r: .5 }, 0, 0, s * .0046).add(plate(roundRect(COTE_PHOTO, COTE_PHOTO, .002), .002, 0, { curve: 1 }), { c: "#a79bb0", r: .35 }, 0, 0, s * .0058); });
/** Couleur dominante d'une partie du corps, lue une seule fois dans les sommets : le petit bonhomme de la photo ressemble au joueur. */
function couleurs(c, i) {
  const base = [["#ff6fae", "#ffe0cf", "#ffffff", "#5b6cff"], ["#57d8d2", "#ffe0cf", "#fff2b0", "#8f6bff"], ["#ffd25e", "#ffe0cf", "#ff8fbd", "#3b8f8a"], ["#a98bff", "#ffe0cf", "#ffffff", "#ff6fae"], ["#ff9d6b", "#ffe0cf", "#8fe0a8", "#5a4a8a"]][i % 5].slice(), b = c.bones; if (!b?.Head || !c.root) return base;
  const tas = [new Map(), new Map(), new Map(), new Map()]; let yeux = 0; const e = c.model?.face?.eyes?.[0]; if (e?.getWorldPosition) { e.getWorldPosition(X); b.Head.worldToLocal(X); yeux = X.y * (b.Head.getWorldScale(Y).x || 1); } else yeux = .06; const k = b.Head.getWorldScale(Y).x || 1;
  c.root.traverse(m => { if (!m.isSkinnedMesh || !m.visible || !m.geometry.attributes.color) return; const L = m.skeleton.bones, G = m.geometry.attributes, P = G.position, S = G.skinIndex, C = G.color, no = L.map(q => q === b.Head ? 0 : /Spine/.test(q.name) ? 2 : /UpLeg/.test(q.name) ? 3 : -1), h = L.indexOf(b.Head); if (h < 0) return; const M = X.set(0, 0, 0) && new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[h], m.bindMatrix);
    for (let v = 0; v < P.count; v += 3) { let z = no[S.getX(v)]; if (z === undefined || z < 0) continue; if (!z) { Z.fromBufferAttribute(P, v).applyMatrix4(M).multiplyScalar(k); if (Z.y < yeux + .045) continue; } COL.setRGB(C.getX(v), C.getY(v), C.getZ(v)); const s = COL.getHex(), q = s & 0xe0e0e0, t = tas[z].get(q); if (t) t[0]++; else tas[z].set(q, [1, s]); }
    // la peau se lit sur les joues, à la surface couverte : une monture de lunettes ou une moustache a beaucoup de points, mais peu de surface
    const I = m.geometry.index, n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const v = I ? I.getX(i) : i; if (S.getX(v) !== h) continue; Z.fromBufferAttribute(P, v).applyMatrix4(M).multiplyScalar(k); if (Z.z < .03 || abs(Z.x) < .03 || abs(Z.x) > .12 || Z.y > yeux - .008 || Z.y < yeux - .09) continue;
      A1.fromBufferAttribute(P, I ? I.getX(i + 1) : i + 1).applyMatrix4(M).multiplyScalar(k).sub(Z); A2.fromBufferAttribute(P, I ? I.getX(i + 2) : i + 2).applyMatrix4(M).multiplyScalar(k).sub(Z); COL.setRGB(C.getX(v), C.getY(v), C.getZ(v)); const s = COL.getHex(), q = s & 0xe0e0e0, a = A1.cross(A2).length(), t = tas[1].get(q); if (t) t[0] += a; else tas[1].set(q, [a, s]); } });
  tas.forEach((T, z) => { let best = null; for (const q of T.values()) if (!best || q[0] > best[0]) best = q;
    // des mèches sur les joues : on prend la couleur suivante, sinon le visage se confond avec les cheveux
    if (z === 1 && best) { const cheveux = parseInt(base[0].slice(1), 16), loin = q => abs((q >> 16) - (cheveux >> 16)) + abs((q >> 8 & 255) - (cheveux >> 8 & 255)) + abs((q & 255) - (cheveux & 255)); if (loin(best[1]) < 60) { let autre = null; for (const q of T.values()) if (q[0] > best[0] * .12 && loin(q[1]) >= 60 && (!autre || q[0] > autre[0])) autre = q; best = autre || best; } }
    if (best) base[z] = "#" + best[1].toString(16).padStart(6, "0"); }); return base;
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
    const by = r === 1 ? -36 : -46, sombre = COL.set(pe).getHSL(TON, THREE.SRGBColorSpace).l < .36, encre = sombre ? "#fff4e2" : "#3a2038";
    if (r === 3) { trait(ba, 15, -8, -46, -30, -22, -24, -4); trait(ba, 15, 8, -46, 30, -22, 24, -4); } else if (r === 1) { trait(ba, 15, -9, by, -24, -20, -17, 0); trait(ba, 15, 9, by, 24, -20, 17, 0); } else { trait(ba, 16, -10, by, -12, 0); trait(ba, 16, 10, by, 12, 0); }
    g.fillStyle = ha; g.beginPath(); g.moveTo(-15, by - 38); g.quadraticCurveTo(0, by - 46, 15, by - 38); g.lineTo(20, by + 3); g.quadraticCurveTo(0, by + 9, -20, by + 3); g.closePath(); g.fill(); const y = by - 62, T = 27;
    if (r === 0) { trait(ha, 11, 14, by - 32, 22, by - 16, -8, by - 13); trait(ha, 11, -14, by - 32, -32, by - 18, -36, by - 36); rond(-36, by - 42, 7, pe); trait(pe, 6, -36, by - 44, -36, by - 55); }
    if (r === 1) for (const s of [-1, 1]) { trait(ha, 10, 14 * s, by - 32, 33 * s, by - 26, 36 * s, by - 44); rond(36 * s, by - 48, 6.5, pe); trait(pe, 4.5, 36 * s, by - 50, 31 * s, by - 64); trait(pe, 4.5, 36 * s, by - 50, 42 * s, by - 64); }
    if (r === 2) { const s = i < n / 2 ? 1 : -1; trait(ha, 10, 14 * s, by - 32, 38 * s, by - 50, 48 * s, by - 84); trait(pe, 4.5, 48 * s, by - 88, 43 * s, by - 106); trait(pe, 4.5, 48 * s, by - 88, 55 * s, by - 106); rond(48 * s, by - 86, 6.5, pe); trait(ha, 10, -14 * s, by - 32, -22 * s, by - 14, -5 * s, by - 34); }
    if (r === 3) for (const s of [-1, 1]) { trait(ha, 10, 14 * s, by - 32, 36 * s, by - 56, 42 * s, by - 74); rond(43 * s, by - 80, 7, pe); }
    if (r === 4) { trait(ha, 10, -14, by - 32, -26, by - 14, -15, by - 4); trait(ha, 10, 14, by - 32, 34, by - 46, 22, y + 4); }
    rond(0, y, T, ch); if (r === 4) { rond(0, y, T, ch); rond(23, y + 3, 6.5, pe); } else { g.fillStyle = pe; g.beginPath(); g.ellipse(0, y + 5, T * .84, T * .74, 0, 0, TAU); g.fill(); g.fillStyle = ch; g.beginPath(); g.ellipse(0, y - 13, T * .93, T * .46, 0, PI, TAU); g.quadraticCurveTo(8, y - 5, -2, y - 12); g.quadraticCurveTo(-14, y - 3, -25, y - 13); g.fill(); if (r === 2 || r === 3) { trait(encre, 3.4, -14, y + 5, -10, y + 1, -6, y + 5); trait(encre, 3.4, 6, y + 5, 10, y + 1, 14, y + 5); } else { rond(-10, y + 4, 3.8, encre); if (r === 1) trait(encre, 3.4, 6, y + 4, 14, y + 4); else rond(10, y + 4, 3.8, encre); }
      g.fillStyle = r ? sombre ? "#ff9db4" : "#c23a5c" : encre; g.beginPath(); if (r) g.arc(0, y + 11, 7, 0, PI); else { g.lineWidth = 3; g.strokeStyle = encre; g.arc(2, y + 9, 6, .1, PI * .7); g.stroke(); g.beginPath(); } g.fill(); for (const s of [-1, 1]) rond(17 * s, y + 12, 4.2, "rgba(255,110,150,.5)"); }
    if (r === 3) for (const s of [-1, 1]) trait("rgba(255,255,255,.95)", 4, 22 * s, 16, 24 * s, 32); g.restore();
  });
  d = g.createRadialGradient(S / 2, S / 2, S * .35, S / 2, S / 2, S * .72); d.addColorStop(0, "rgba(120,60,80,0)"); d.addColorStop(1, "rgba(120,60,80,.3)"); g.fillStyle = d; g.fillRect(0, 0, S, S); g.fillStyle = "rgba(255,255,255,.16)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(150, 0); g.lineTo(0, 210); g.fill();
}

/** Pancarte de jury : la paume tient le manche à l'origine, le disque est 30 cm plus haut. */
const pancarte = () => model("eb_pancarte", k => {
  k.add(cyl(.0125, .0145, .29, 16), { c: (p, o) => o.set(fract((p.y + atan2(p.x, p.z) / TAU * .07) / .07) < .5 ? "#ff6fae" : "#fff7fb"), r: .35 }, 0, .012, 0).add(ball(.02, 16, 12), LAITON, 0, -.135, 0).add(cyl(.0185, .0185, .016, 18), LAITON, 0, .1, 0).add(cyl(.0165, .0165, .01, 18), LAITON, 0, -.112, 0);
  k.add(lathe([[0, -.009], [.156, -.009], [.162, -.006], [.162, .006], [.156, .009], [0, .009]], 56), { c: "#f3dcb4", r: .6 }, 0, .3, 0, PI / 2, 0, 0).add(ring(.163, .0115, 64, 12), LAITON, 0, .3, 0).add(ring(.1545, .003, 56, 6), { c: "#ff8fbd", r: .4 }, 0, .3, .0095).add(ring(.1545, .003, 56, 6), { c: "#ff8fbd", r: .4 }, 0, .3, -.0095);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.add(ball(.0052, 8, 6), { c: "#fff6dc", r: .25, m: .3 }, cos(a) * .163, .3 + sin(a) * .163, .0115).add(ball(.0052, 8, 6), { c: "#fff6dc", r: .25, m: .3 }, cos(a) * .163, .3 + sin(a) * .163, -.0115); }
  for (const s of [-1, 1]) k.add(ball(.03, 16, 12), { c: fade("x", -.07, .07, "#ff5d9f", "#ff8fbd"), r: .5 }, s * .033, .122, .014, 0, 0, s * .35, [1.15, .72, .5]).add(limb([s * .008, .118, .014], [s * .036, .058, .02], .009, .014, 6, 10), { c: "#ff5d9f", r: .5 }); k.add(ball(.0125, 12, 10), { c: "#ff4a92", r: .45 }, 0, .121, .022);
});
const NOTES = ["10", "10", "9,9", "11", "♥"];
/** Deux faces dans une image : à gauche le dos décoré, à droite la note. */
function peinsNote(g, r) {
  const S = 256, etoile = (x, y, R, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, q = i % 2 ? R * .46 : R; g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.closePath(); g.fill(); };
  for (const x of [0, S]) { const d = g.createRadialGradient(x + S / 2, S / 2, 20, x + S / 2, S / 2, S / 2); d.addColorStop(0, "#fffdf6"); d.addColorStop(.8, "#fff3dc"); d.addColorStop(1, "#f7dfb8"); g.fillStyle = d; g.fillRect(x, 0, S, S); g.lineWidth = 4; g.strokeStyle = "#f0bd55"; g.beginPath(); g.arc(x + S / 2, S / 2, 108, 0, TAU); g.stroke(); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; etoile(S / 2 + cos(a) * 88, S / 2 + sin(a) * 88, i % 2 ? 7 : 11, i % 2 ? "#ffb3d2" : "#f6cf7a"); } etoile(S / 2, S / 2 + 3, 56, "#f0bd55"); etoile(S / 2, S / 2, 52, "#ffd873"); etoile(S / 2 - 3, S / 2 - 4, 26, "#ffe9ad");
  g.save(); g.translate(S * 1.5, S / 2); if (r === 4) { g.scale(1.42, 1.42); g.translate(0, 9); const H = c => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 42); g.bezierCurveTo(-16, 28, -50, 8, -50, -20); g.bezierCurveTo(-50, -46, -14, -52, 0, -26); g.bezierCurveTo(14, -52, 50, -46, 50, -20); g.bezierCurveTo(50, 8, 16, 28, 0, 42); g.fill(); }; g.save(); g.translate(3, 5); H("#c2276a"); g.restore(); H("#ff5a9c"); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(-24, -24, 11, 7, -.7, 0, TAU); g.fill(); }
  else { const T = NOTES[r]; g.font = '900 ' + (T.length > 2 ? 112 : 138) + 'px "Arial Black", "Segoe UI Black", Arial, sans-serif'; g.textAlign = "center"; g.textBaseline = "alphabetic"; const m = g.measureText(T), y = (m.actualBoundingBoxAscent - (T.length > 2 ? m.actualBoundingBoxDescent * .2 : 0)) / 2, z = min(1, 186 / m.width); g.scale(z, 1.06); g.lineJoin = "round"; g.fillStyle = g.strokeStyle = r === 3 ? "#ffb53a" : "#ff8fbd"; g.lineWidth = 6; g.strokeText(T, 5, y + 6); g.fillText(T, 5, y + 6); g.fillStyle = g.strokeStyle = "#1d1b4f"; g.lineWidth = 3; g.strokeText(T, 0, y); g.fillText(T, 0, y); } g.restore();
}

/** Petit soleil de récré : disque joufflu, visible des deux côtés ; ses rayons tournent à part. */
const soleil = () => model("eb_soleil", k => {
  k.add(lathe([[0, -.03], [.05, -.027], [.076, -.014], [.083, 0], [.076, .014], [.05, .027], [0, .03]], 40, 40), { c: (p, o) => o.set("#fff0a0").lerp(COL.set("#ffb52e"), min(1, hypot(p.x, p.y) / .085) ** 1.6), r: .5, e: "#ffb52e", k: .4 }, 0, 0, 0, PI / 2, 0, 0);
  for (const s of [-1, 1]) k.at(0, 0, 0, 0, s < 0 ? PI : 0, 0, 1, q => { for (const e of [-1, 1]) q.add(tube([[e * .044, .004, .0275], [e * .03, .02, .0315], [e * .016, .004, .0325]], .0042, { seg: 12, rad: 7 }), { c: "#6b2a3a", r: .4, flat: true }).add(ball(.0115, 12, 8), { c: "#ff8f8a", r: .8, flat: true }, e * .05, -.014, .0235, 0, 0, 0, [1, .75, .35]); q.add(tube([[-.017, -.014, .0315], [0, -.028, .0305], [.017, -.014, .0315]], .0042, { seg: 12, rad: 7 }), { c: "#6b2a3a", r: .4, flat: true }); });
});
const rayons = () => model("eb_rayons", k => { for (let i = 0; i < 16; i++) { const L = i % 2 ? .034 : .062, r = i % 2 ? .011 : .0195, sh = new THREE.Shape(); sh.moveTo(-r, 0); sh.quadraticCurveTo(-r * .7, L * .6, 0, L); sh.quadraticCurveTo(r * .7, L * .6, r, 0); sh.quadraticCurveTo(0, -.006, -r, 0); const a = i / 16 * TAU; k.add(plate(sh, .02, .005, { curve: 3, steps: 1 }), { c: i % 2 ? "#ffcf4a" : "#ff9f2e", r: .45, e: "#ff9f1e", k: .45, flat: true }, -sin(a) * .09, cos(a) * .09, 0, 0, 0, a); } });

const RG = .205, PART = PI - .55, DEMI = TAU / 112 * 6;
/** Pâte feuilletée : dôme doré, croisillons creusés, bord chiqueté, tranches à la frangipane. De l'angle a0 à a1 ; creux(a) : rayon où la pâte commence (croquée).
 *  Les points de la grille sont posés SUR les croisillons (112 pas par tour) et chaque case est coupée le long du sillon : le trait reste net avec trois fois moins de triangles. Le bord, lui, est deux fois plus fin. */
function pate(a0, a1, na, creux = null) {
  const RG0 = PI / 6.2 / 7, U = Array.from({ length: 14 }, (_, i) => i * RG0).concat(.968), nr = U.length - 1, S = [], pos = [], idx = [], col = [], mie = new THREE.Color("#ffe7a6"), croute = new THREE.Color("#c47a2c"), or = new THREE.Color("#e8973a"), clair = new THREE.Color("#fbbd5c"), brun = new THREE.Color("#8a4313"), q = new THREE.Color();
  const bord = a => RG * (1 + .022 * cos((a - PART) * 28)), H = (r, a) => { const u = min(1, r / RG), z = 8 * (a - PART), k = min(abs(sin(z / 2 + 3.1 * u)), abs(sin(z / 2 - 3.1 * u))), sillon = u > .12 && u < .9 ? ease(1.18 - k / (.235 - .05 * u)) : 0; return [.012 + .034 * (1 - u ** 3.2) - .0045 * sillon + (u > .9 ? .004 * sin((u - .9) / .1 * PI) : 0), sillon, u]; };
  const pt = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  for (let j = 0; j <= na; j++) for (let i = 0; i <= nr; i++) { const a = lerp(a0, a1, j / na), r0 = creux ? creux(a) : 0, r = lerp(r0, bord(a), U[i]), [y, s, u] = H(r, a); S.push(s); q.copy(clair).lerp(or, min(1, u * 1.1)).lerp(croute, u > .88 ? min(1, (u - .88) / .09) * .75 : 0).lerp(brun, .85 * s); pt(cos(a) * r, y, sin(a) * r, q); }
  const w = nr + 1; for (let j = 0; j < na; j++) for (let i = 0; i < nr; i++) { const p = j * w + i, q = p + 1, m = p + w, n = m + 1; if (min(S[p], S[n]) > .5 || min(S[q], S[m]) <= .5 && S[p] + S[n] <= S[q] + S[m]) idx.push(p, m, n, p, n, q); else idx.push(p, m, q, q, m, n); }
  const L = [], nb = na * 2; for (let j = 0; j <= nb; j++) { const a = lerp(a0, a1, j / nb), r = bord(a), [y] = H(r, a); L.push([pt(cos(a) * r, y, sin(a) * r, q.copy(croute)), pt(cos(a) * r * 1.012, y * .5, sin(a) * r * 1.012, q.copy(or)), pt(cos(a) * r * .97, 0, sin(a) * r * .97, q.copy(croute))]); } for (let j = 0; j < na; j++) { const p = j * w + nr, m = p + w, [A] = L[j * 2], [B] = L[j * 2 + 1], [C] = L[j * 2 + 2]; idx.push(p, B, A, p, m, B, m, C, B); } for (let j = 0; j < nb; j++) for (const e of [0, 1]) { const [A, B] = [L[j], L[j + 1]]; idx.push(A[e], B[e], A[e + 1], A[e + 1], B[e], B[e + 1]); }
  // une tranche, du dessus vers le dessous : croûte, frangipane, croûte. Au bord (ext), elle suit le galbe du chiqueté : aucun jour entre les deux.
  const tranche = (P, flip) => { const T = P.map(([x, z, y, ext]) => { const h = min(.006, y * .35), b = ext ? y * .5 : min(.008, y * .45), galbe = v => ext ? v > y / 2 ? lerp(1.012, 1, v * 2 / y - 1) : lerp(.97, 1.012, v * 2 / y) : 1; return [[y, croute], [y - h, or], [y - h - .001, mie], [b, mie], [b - .001, or], [0, brun]].map(([v, c]) => pt(x * galbe(v), v, z * galbe(v), q.copy(c))); }); for (let i = 0; i < T.length - 1; i++) for (let e = 0; e < 5; e++) { const f = [T[i][e], T[i][e + 1], T[i + 1][e], T[i + 1][e], T[i][e + 1], T[i + 1][e + 1]]; idx.push(...(flip ? f : f.reverse())); } };
  for (const [a, f] of [[a0, false], [a1, true]]) { const P = [], r0 = creux ? creux(a) : 0; for (let i = 0; i <= nr + 1; i++) { const r = lerp(r0, bord(a), i > nr ? 1 : U[i]); P.push([cos(a) * r, sin(a) * r, H(r, a)[0], i > nr]); } tranche(P, f); } if (creux) { const P = []; for (let j = 0; j <= na; j++) { const a = lerp(a0, a1, j / na), r = creux(a); P.push([cos(a) * r, sin(a) * r, H(r, a)[0]]); } tranche(P, true); }
  // le dessous s'arrête à la morsure quand la pointe est croquée
  const fond = L.map(l => l[2]); if (creux) { const I = Array.from({ length: na + 1 }, (_, j) => { const a = lerp(a0, a1, j / na), r = creux(a); return pt(cos(a) * r, 0, sin(a) * r, q.copy(or)); }); for (let j = 0; j < na; j++) idx.push(I[j], fond[j * 2], fond[j * 2 + 1], I[j], fond[j * 2 + 1], I[j + 1], I[j + 1], fond[j * 2 + 1], fond[j * 2 + 2]); } else { const m = pt(0, 0, 0, q.copy(or)); for (let j = 0; j < fond.length - 1; j++) idx.push(m, fond[j], fond[j + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** La galette sur son plat ; la place de la part est vide, la part vit sa vie. */
const galette = () => model("eb_galette", k => {
  k.add(pate(PART + DEMI, PART - DEMI + TAU, 100), { c: "#ffffff", r: .42 }, 0, .012, 0).add(lathe([[0, -.012], [.13, -.012], [.14, -.004], [.236, .012], [.24, .017], [.234, .019], [.15, .008], [0, .008]], 48), { c: "#fff6ec", r: .22 }).add(ring(.238, .0036, 48, 6), LAITON, 0, .0165, 0, PI / 2).add(ring(.196, .0024, 48, 4), { c: "#ff8fbd", r: .3 }, 0, .0135, 0, PI / 2);
  for (let i = 0; i < 20; i++) k.add(ball(.0055, 7, 4), { c: i % 2 ? "#57d8d2" : "#ff6fae", r: .3 }, cos(i / 20 * TAU) * .217, .0155, sin(i / 20 * TAU) * .217, 0, 0, 0, [1, .4, 1]);
});
/** La part, posée à plat : la croûte vers +Z, la pointe vers -Z. */
const part = croquee => model("eb_part" + croquee, k => k.add(pate(PART - DEMI, PART + DEMI, croquee ? 24 : 12, croquee ? a => .083 + .012 * abs(cos((a - PART) * 9)) : null), { c: "#ffffff", r: .45 }, 0, 0, 0, 0, 0, 0).list.forEach(q => q.m.premultiply(new THREE.Matrix4().makeTranslation(0, -.02, -.125)).multiply(new THREE.Matrix4().makeRotationY(PART - PI / 2))));
/** Couronne de carton doré, tour de tête de 12 cm, base à l'origine. */
const couronne = () => model("eb_couronne", k => {
  const H = u => { const x = fract(u * 8), p = 1 - abs(x * 2 - 1); return .05 + .064 * p ** 1.25; }, f = (u, v) => { const a = u * TAU, h = H(u) * v, r = .12 + .02 * (h / .11) ** 1.4; return [sin(a) * r, h, cos(a) * r]; };
  k.add(sheet(f, 96, 6, .0035), { c: (p, o) => o.set("#ffb92e").lerp(COL.set("#ffe27a"), min(1, max(0, p.y / .11))), r: .36, m: .18, e: "#ffa400", k: .1 }).add(ring(.1215, .0052, 48, 6), LAITON, 0, .006, 0, PI / 2).add(ring(.1235, .0032, 48, 5), { c: "#ff6fae", r: .35 }, 0, .018, 0, PI / 2).add(ring(.1262, .0026, 48, 5), LAITON, 0, .042, 0, PI / 2);
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, [x, y, z] = f((i + .5) / 8, 1); k.add(ball(.0095, 10, 7), LAITON, x, y + .006, z); if (i !== 7) { const b = (i + 1) / 8 * TAU; k.add(ball(.0095, 10, 7), { c: ["#ff4f94", "#38c9c2", "#a98bff"][i % 3], r: .12, m: .1 }, sin(b) * .1262, .031, cos(b) * .1262, 0, b, 0, [1, 1, .55]); } k.add(plate(starShape(.012, .0055), .004, .001, { steps: 1 }), { c: "#fff6dc", r: .3 }, sin(a) * .131, .064, cos(a) * .131, .12, a, 0); }
});
/** La fève : une étoile de porcelaine blanche, un liseré d'or, un petit visage endormi. */
const laFeve = () => model("eb_feve", k => {
  k.add(plate(starShape(.047, .028), .022, .008, { steps: 4 }), { c: "#fffdfa", r: .07 }).add(ball(.022, 20, 14), { c: "#ffffff", r: .07 }, 0, 0, 0, 0, 0, 0, [1.1, 1.05, .72]);
  for (const s of [-1, 1]) { for (const e of [-1, 1]) k.add(tube([[e * .012, .006, s * .0147], [e * .008, .0025, s * .0162], [e * .004, .006, s * .0162]], .0011, { seg: 8, rad: 5 }), { c: "#3a3a7a", r: .3 }).add(ball(.0028, 8, 6), { c: "#ff9dbd", r: .5 }, e * .0135, -.0015, s * .0135, 0, 0, 0, [1, .7, .5]); k.add(tube([[-.003, -.002, s * .0165], [0, -.0042, s * .0163], [.003, -.002, s * .0165]], .001, { seg: 6, rad: 5 }), { c: "#3a3a7a", r: .3 }); }
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5; k.add(ball(.0045, 10, 8), LAITON, sin(a) * .042, cos(a) * .042, 0); }
});

export const EFFETS = {
  s1_photobande(c) {
    const me = bande("s1_photobande", c), lob = !!c.isLobbyModel, g = new THREE.Group(); c.root.add(g); let P = null; const O = new THREE.Vector3(), Q = new THREE.Vector3(), S = new THREE.Vector3();
    if (c.overlay) c.overlay.oeil = oeil(c);
    const V = new THREE.Vector3(), loin = lob ? LOIN_S : LOIN, k0 = lob ? .74 : 1; me.photo = new THREE.Vector3();
    const situe = () => { const h = me.chef; if (h === me || together.has(h)) { const p = h.c.root.position; h.fond = lob && hypot(p.x, p.z) > .3; h.c.root.updateWorldMatrix(true, false); if (h.fond) h.c.root.parent.localToWorld(h.lieu.fromArray(LOIN_A)); else h.c.root.localToWorld(h.lieu.fromArray(loin)); h.place.copy(h.c.root.position); h.c.root.localToWorld(h.place.set(0, 0, 0)); if (lob) { h.photo.fromArray(h.fond ? VUE_A : VUE); if (!h.fond) { h.ecart ??= min(.24, max(0, crane(h.c).large + BORD + .01 + VUE[0])); h.photo.x -= h.ecart; h.photo.y += h.ecart * .4; } h.c.root.localToWorld(h.photo); } } O.copy(h.lieu); c.root.worldToLocal(O); Q.copy(h.place); c.root.worldToLocal(Q); if (lob) { V.copy(h.photo); c.root.worldToLocal(V); } if (c.overlay) { c.overlay.face = pli(atan2(O.x, O.z)); c.overlay.cote = cote(me, c.overlay.face); c.overlay.fond = me.fond; c.overlay.ciel = atan2((lob ? V.y : 1.52) - 1.43 - (c.overlay.oeil ?? .1), (lob ? hypot(V.x, V.z) : .8) - .1) + .6 * max(0, (c.overlay.oeil ?? .1) - .14); } };
    const fabrique = () => {
      const app = appareil(), bird = oiseau(), cadre = CADRE(), cv = document.createElement("canvas"); cv.width = cv.height = 384; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.userData.mien = true;
      const geo = new THREE.PlaneGeometry(COTE_PHOTO, COTE_PHOTO).toNonIndexed(), p = geo.attributes.position, u = geo.attributes.uv, dos = new THREE.BufferGeometry(), pos = new Float32Array(36), uv = new Float32Array(24); for (let i = 0; i < 6; i++) for (const s of [0, 1]) { const j = i + s * 6; pos.set([p.getX(i) * (s ? -1 : 1), p.getY(i), s ? -.0076 : .0076], j * 3); uv.set([u.getX(i), u.getY(i)], j * 2); } geo.dispose(); dos.setAttribute("position", new THREE.BufferAttribute(pos, 3)); dos.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); dos.computeVertexNormals();
      const vue = new THREE.Mesh(dos, new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0, color: 0xffffff })), voyant = new THREE.Mesh(new THREE.SphereGeometry(.021, 12, 9), std(0xff2a4a, { roughness: .2, emissive: 0xff1838, emissiveIntensity: .2 })), lueur = inst(g, new THREE.PlaneGeometry(1, 1), card("eb_eclat"), 3), fumee = burst(g, "nuage", 11, .2), etoiles = burst(g, "etoile", 6, .07); cadre.add(vue); app.add(voyant, bird); voyant.position.set(0, 1.362, .165); bird.position.set(.02, 1.385, -.1); g.add(app, cadre); lueur.renderOrder = 3;
      lueur.setColorAt(0, COL.setRGB(2.4, .12, .22)); lueur.setColorAt(1, COL.setRGB(5, 4.7, 4.2)); lueur.setColorAt(2, COL.setRGB(6, 6, 6)); return { app, bird, cadre, cv, tx, vue, voyant, lueur, fumee, etoiles, peinte: false, sol: 0 };
    };
    // le trépied suit le meneur : sa hauteur se relit quand il a fini de glisser
    const sol = suitSol(me.chef.c, () => { P.sol = pattes(c.root.parent, me.chef.lieu); }); situe();
    return { update() {}, rig(t) {
      situe(); const on = tient(me); g.visible = on; if (lob && c.overlay) { const d = pli(atan2(V.x, V.z) - c.overlay.face * .82); c.overlay.tour = me.rang ? 0 : d * .85; c.overlay.vue = max(-.8, min(.8, d - c.overlay.tour)) * .8; } if (!on) { if (c.overlay && !lob) c.overlay.vue = pli(atan2(lerp(O.x, Q.x, .3), lerp(O.z, Q.z, .3)) - c.overlay.face) * .8; return; }
      P ||= fabrique(); sol(t); O.y += P.sol; const dx = Q.x - O.x, dz = Q.z - O.z, cz = atan2(dx, dz), out = seg(t, 8.35, 8.75), s = k0 * pop(min(1, max(0, (t - .02) / .5))) * (1 - out);
      let bip = 0; for (let i = 0; i < BIPS.length; i++) if (t >= BIPS[i]) bip = exp(-(t - BIPS[i]) * 11); if (t > FLASH) bip = 0; const gonfle = hump(t, 3.45, 3.72, 3.76, 3.82), choc = t > FLASH ? exp(-(t - FLASH) * 5.5) * sin((t - FLASH) * 24) : 0, hoquet = t > 4.98 ? exp(-(t - 4.98) * 6) * sin((t - 4.98) * 22) : 0, sy = 1 + .02 * bip - .09 * gonfle + .1 * choc + .06 * hoquet + .12 * bump(t - .3, .13);
      P.app.visible = s > .002; P.app.position.set(O.x, O.y + .07 * k0 * max(0, choc), O.z); P.app.rotation.set(.05 * gonfle - .07 * choc, cz, .035 * sin(t * 5.2) * hump(t, .8, 1, 3.3, 3.5) + .03 * hoquet); P.app.scale.set(s * (2 - sy), s * sy, s * (2 - sy));
      P.voyant.material.emissiveIntensity = .25 + 2.6 * bip; P.voyant.scale.setScalar(1 + .35 * bip);
      const b = pop((t - 3.3) / .26) * (1 - seg(t, 4.55, 4.75)), cui = t > 3.3 ? exp(-(t - 3.3) * 3.2) * sin((t - 3.3) * 19) : 0; P.bird.visible = b > .01; P.bird.scale.set(min(1, b * 1.6), max(.001, b * (1 + .22 * cui)), min(1, b * 1.6)); P.bird.rotation.set(.1 * cui, .3 * sin(t * 4) * (t < FLASH ? 1 : 0), .22 * cui);
      const cy = cos(cz), sn = sin(cz), f = t - FLASH, fl = f < 0 ? 0 : f < .05 ? f / .05 : exp(-(f - .05) * 9); Y.set(O.x + .19 * sn * s, O.y + 1.362 * s, O.z + .19 * cy * s); put(P.lueur, 0, Y.x, Y.y, Y.z, .42 * bip * (s / k0), 0, 0, .3); Z.set(O.x + (.205 * cy - .1 * sn) * s, O.y + 1.66 * s, O.z + (-.205 * sn - .1 * cy) * s); put(P.lueur, 1, Z.x, Z.y, Z.z, 1.75 * k0 * fl, 0, 0, .2 + f); put(P.lueur, 2, Z.x, Z.y, Z.z, .8 * k0 * fl, 0, 0, .9 - f); P.lueur.visible = bip > .02 || fl > .01; done(P.lueur); P.fumee(f, Z.x, Z.y, Z.z, .55, .34);
      // la photo sort par la fente, monte en tournant, se révèle, puis finit dans la veste du chef ; au salon elle contourne les têtes (elle passe d'abord à hauteur de taille ; si le chef est au fond, elle monte d'abord, puis redescend du côté de sa main)
      const q = t - 5; P.cadre.visible = q > 0 && t < 8.3; let vx = O.x, vz = O.z;
      if (P.cadre.visible) {
        if (!P.peinte) { P.peinte = true; const L = []; for (const o of together) if (o.chef === me.chef) L.push({ rang: o.rang, col: couleurs(o.c, o.rang) }); L.sort((a, b) => [2, 1, 0, 3, 4].indexOf(a.rang) - [2, 1, 0, 3, 4].indexOf(b.rang)); peins(P.cv.getContext("2d"), L); P.tx.needsUpdate = true; }
        const vol = seg(t, 5.1, 5.95), fond = me.chef.fond, tot = seg(t, 5.12, fond ? 5.85 : 5.62), tard = seg(t, 5.42, 5.98), plan = lob ? fond ? tard : tot : vol, sort = ease(q / .3), D = .8, dl = hypot(dx, dz) || 1, ux = -dx / dl, uz = -dz / dl, fx = lerp(O.x + dx / dl * (.12 + .2 * sort) * k0, lob ? V.x : Q.x + ux * D, plan), fz = lerp(O.z + dz / dl * (.12 + .2 * sort) * k0, lob ? V.z : Q.z + uz * D, plan), fy = lerp(1.1 * k0, lob ? V.y : 1.52, lob ? fond ? tot : tard : vol) + (lob ? 0 : .16 * sin(vol * PI)) + .012 * sin(t * 2.6) * vol; X.set(fx, fy, fz);
        const face = me.chef.fond ? .12 - c.root.rotation.y : lob ? atan2(Q.x - V.x, Q.z - V.z) - 1.55 : atan2(-ux, -uz) + .3, prise = seg(t, 7.3, 7.6), poche = seg(t, 7.62, 7.98); if (t > 7.24 && palm(c, "Right", S)) { S.y += .1 * (1 - poche); if (fond) { X.x = lerp(X.x, S.x - .16 * (1 - seg(t, 7.52, 7.7)), seg(t, 7.24, 7.46)); X.y = lerp(X.y, S.y, seg(t, 7.36, 7.64)); X.z = lerp(X.z, S.z, prise); } else { X.lerp(S, prise); if (lob) X.x -= .06 * sin(prise * PI); } }
        P.cadre.position.copy(X); P.cadre.rotation.set(-.12 * (1 - vol) + .05 * sin(t * 1.9) * vol, face + (1 - vol) * -TAU * 1 + .1 * sin(t * 1.35) * vol, .05 * sin(t * 2.2) * vol * (1 - prise)); P.cadre.scale.setScalar(max(.001, sort * (1 - .55 * poche) * (1 - seg(t, 7.9, 8.1)) * lerp(.72, 1, vol))); P.vue.material.opacity = seg(t, 5.55, 6.35); P.etoiles(t - 5.95, X.x, X.y + .1, X.z, .35, .32); vx = X.x; vz = X.z;
      } else P.etoiles(-1);
      if (c.overlay && !lob) c.overlay.vue = t > 5 ? max(-.8, min(.8, pli(atan2(vx, vz) - c.overlay.face * .82))) * .8 : 0; if (!me.rang) pouce(c, "Right", hump(t, 3.2, 3.32, 5.05, 5.3));
    }, dispose() { together.delete(me); if (P) { P.tx.dispose(); } rends(g); } };
  },
  s1_juges(c) {
    const me = bande("s1_juges", c), r = me.rang, g = new THREE.Group(), B = pancarte(), cv = document.createElement("canvas"); cv.width = 512; cv.height = 256; const x2 = cv.getContext("2d"); peinsNote(x2, r); c.root.add(g); g.add(B);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.repeat.set(.5, 1); tx.anisotropy = 4; const face = new THREE.InstancedMesh(new THREE.CircleGeometry(.153, 48), std(0xffffff, { map: tx, roughness: .55, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .16 }), 2); face.frustumCulled = false; put(face, 0, 0, .3, .0098, 1); put(face, 1, 0, .3, -.0098, 1, 0, PI, 0); done(face); B.add(face);
    const ns = r === 3 ? 6 : 5, S = inst(g, r === 4 ? plate(heartShape(.036), .018, .006) : plate(starShape(.043, .021), .018, .006), std(r === 4 ? 0xff5a9c : 0xffcb45, { roughness: .28, metalness: r === 4 ? .1 : .55, emissive: r === 4 ? 0xff3f8c : 0xffa51e, emissiveIntensity: .28 }), ns), eclats = burst(g, r === 4 ? "coeur" : "eb_eclat", 9, r === 4 ? .07 : .11), P = new THREE.Vector3(), K = new THREE.Vector3(); S.castShadow = true; if (r === 2) for (let i = 0; i < 5; i++) S.setColorAt(i, COL.set(i === 4 ? 0xb9b3c6 : 0xffffff));
    return { update() {}, rig(t) {
      if (!palm(c, "Right", P)) return; const u = tJuge(t, r), a = toupie(u), T0 = VERDICT + .16, q = u - T0, s = pop((u - .5) / .32) * (1 - seg(u, 6.0, 6.16)), choc = q > 0 ? exp(-q * 4.2) * sin(q * 21) : 0, tac = exp(-max(0, u - 3.86) * 8) * sin(max(0, u - 3.86) * 34) * (u > 3.86 && u < 4.12 ? 1 : 0) + exp(-max(0, u - 4.12) * 6) * sin(max(0, u - 4.12) * 34) * (u > 4.12 ? 1 : 0), der = 1 - seg(u, .5, .95) + seg(u, 5.75, 6.05), montre = hump(u, 3.3, 3.68, 4.5, 4.86);
      B.visible = s > .002; B.position.copy(P); B.rotation.set(-.1 * hump(u, .9, 1.1, 2, 2.3) + .1 * hump(u, 2.4, 2.6, 5.5, 5.7) - .5 * der, a + (r < 2 ? .12 * tac + .28 * montre : 0), .3 * hump(u, .9, 1.1, 2.1, 2.36) + (r < 2 ? .1 : .03) * montre * -1 + .16 * hump(u, 2.4, 2.6, 5.4, 5.7) + .13 * choc + (r === 3 ? .16 * sin(u * 13) * hump(u, 2.9, 3.05, 3.8, 4) : r === 4 ? .1 * sin(u * 4) * hump(u, 2.8, 3.2, 5.2, 5.5) : 0) + 1.9 * der); B.scale.setScalar(max(.001, s)); tx.offset.x = revele(u) ? .5 : 0;
      K.set(0, .3, 0).applyEuler(B.rotation).add(P); const va = u > T0 && u < 5.85; S.visible = va;
      if (va) { for (let i = 0; i < ns; i++) { const b = q - .05 - i * .055, z = pop(b / .24) * (1 - seg(u, 5.42 + i * .03, 5.62 + i * .03)), an = (i - (ns - 1) / 2) * (ns > 5 ? .5 : .58), R = .255 + .04 * bump(b - .16, .12) + .012 * sin(u * 4 + i * 1.7); let x = K.x + sin(an + B.rotation.z * -1) * R, y = K.y + cos(an - B.rotation.z) * R, zz = K.z, rz = -an + .25 * sin(u * 3 + i); if (r === 2 && i === 4) { const f = max(0, u - 3.72), pend = hump(u, 3.1, 3.3, 3.7, 3.8); y -= 3.2 * f * f; x += .16 * f; rz += -1.1 * pend + f * 9; if (y < .03) y = -1; } put(S, i, x, y, zz, z, 0, .5 * sin(u * 2.4 + i * .9), rz); } done(S); }
      eclats(q, K.x, K.y, K.z, .7, .42);
    }, dispose() { together.delete(me); tx.dispose(); rends(g); } };
  },
  s1_soleil123(c) {
    const me = bande("s1_soleil123", c), lob = !!c.isLobbyModel, g = new THREE.Group(); c.root.add(g); const P = new THREE.Vector3(), H = new THREE.Vector3(), F = (a, r, y, o) => o.set(sin(a) * r, y, cos(a) * r);
    if (me.rang) { // un joueur : il regarde le meneur, transpire en statue et soulève la poussière en tombant
      const gouttes = burst(g, "goutte", 6, .075), dust = burst(g, "nuage", 9, .24); const vise = () => { if (together.has(me.chef)) { me.chef.c.root.updateWorldMatrix(true, false); me.chef.c.root.localToWorld(me.lieu.set(0, 0, 0)); } if (c.overlay) c.overlay.face = cap(c, me.lieu); }; vise();
      return { update() {}, rig(t) { vise(); const q = t > 6.5 && t < 7.8 ? (t - 6.5) % .75 : t > 3 && t < 4 ? t - 3 : -1; if (q >= 0 && bone(c, "Head", H)) gouttes(q * 1.4, H.x, H.y + .12, H.z, .45, .34); else gouttes(-1); if (bone(c, "Hips", H)) dust(t - 8.0 - .04 * me.rang, H.x, .08, H.z, .4, .62); }, dispose() { together.delete(me); rends(g); } };
    }
    const cote0 = lob ? 1.15 : -1, D = lob ? [1.0, .86, .7] : [1.4, 1.14, .74], S = new THREE.Group(), disque = soleil(), rais = rayons(); S.add(disque, rais); g.add(S); const eclats = burst(g, "eb_eclat", 9, .13); let N = null, J = null, pouf = null, vu = -1, seul = 1, sous = null; if (c.overlay) { c.overlay.nez = max(0, crane(c).ef - .16); c.overlay.oeil = crane(c).oeil; c.overlay.seul = 1; } const haut = crane(c).haut;
    const vise = t => {
      let n = 0; Y.set(0, 0, 0); for (const o of together) if (o !== me && o.chef === me) { X.copy(o.c.root.position); c.root.worldToLocal(X); Y.add(X); n++; } if (n && vu < 0) vu = t; if (t < 6.4) seul = n ? 0 : vu < 0 ? 1 : seul;
      if (!c.overlay) return; const b = n && hypot(Y.x, Y.z) > .2 ? atan2(Y.x, Y.z) : c.overlay.face ?? cote0; c.overlay.face = b; c.overlay.seul = seul; c.overlay.faceId = seul ? null : "s1_soleil123_0";
    }; vise(0);
    const releve = suitSol(c, () => { sous = relief(c, -1.6, 1.6, -1.6, 1.6, 24, 24); }), nuage = () => { N = nimbo(g, 0xffc4dd); J = inst(g, new THREE.SphereGeometry(1, 14, 10).scale(1, .56, 1), std(0xffffff, { roughness: .8 }), 4); J.castShadow = true; for (let i = 0; i < 4; i++) J.setColorAt(i, COL.set(i < 2 ? 0xffb0d2 : 0x57d8d2)); pouf = burst(g, "nuage", 8, .17); };
    return { update() {}, rig(t1) {
      const t = tMeneur(t1); vise(t); const b = c.overlay?.face ?? cote0, s = b < 0 ? -1 : 1, sol = pop((t - STOP1 - .02) / .3) * (1 - seg(t, 3.92, 4.08)) + pop((t - STOP2 - .02) / .3) * (1 - seg(t, 7.72, 7.9)) * (t > 5 ? 1 : 0), dt = t > 5 ? t - STOP2 : t - STOP1;
      S.visible = sol > .01; if (bone(c, "Head", H)) { const sy = H.y + haut + (lob ? .115 : .15), y1 = lob ? min(1.93, sy) : sy; S.position.set(H.x * .6, y1 + .015 * sin(t * 3.4) - .3 * (1 - min(1, sol)), H.z * .6 + min(.24, (sy - y1) * 1.6)); S.rotation.set(0, (lob ? 0 : PI) + .35 * sin(t * 2.1) + (1 - ease(dt / .34)) * PI, .1 * sin(t * 2.7)); S.scale.setScalar(max(.001, sol * (lob ? .84 : 1.1))); rais.rotation.z = t * .9 + 2.5 * exp(-dt * 4) * -1; rais.scale.setScalar(1 + .09 * sin(t * 8)); eclats(dt, S.position.x, S.position.y, S.position.z, .3, .5); }
      // en solo, un petit nuage joue contre lui : il triche, fait l'innocent, puis lui tape sur l'épaule
      const la = (vu < 0 ? 1 : 1 - seg(t, vu, vu + .35)) * pop((t - .12) / .4) * (1 - seg(t, 9.22, 9.46)); if (la <= .002) { if (N) N.g.visible = N.hands.visible = J.visible = pouf.visible = false; if (N) pouf(t - 9.24, H.x, H.y, H.z, .4, .4); return; } if (!N) nuage(); releve(t1);
      const n = 5, p1 = min(n, max(0, (t - .4) / 1.7 * n)), p2 = min(n, max(0, (t - 4.35) / 1.75 * n)), k = p2 > 0 ? p2 : p1, i = floor(k), u = ease(k - i), marche = hump(t, .38, .42, 2.08, 2.14) + hump(t, 4.32, 4.38, 6.08, 6.14), inno = hump(t, STOP1 - .04, STOP1 + .16, 4.05, 4.28), file = seg(t, STOP2 - .08, STOP2 + .32), monte = seg(t, 7.68, 7.94), rit = seg(t, 8.3, 8.5), ha = rit * abs(sin(t * 11)), toc = bump(t - 8.0, .06) + bump(t - 8.14, .06), cache = file * (1 - monte);
      const ro = lerp(lerp(D[0], D[1], p1 / n), lerp(D[1], D[2], p2 / n), p2 > 0 ? 1 : 0) - .1 * file - .15 * hump(t, 7.7, 7.92, 8.16, 8.3) + .16 * rit, al = b + s * PI * file + (fouille(t) * 1.15 + s * .2 * sin(t * 2)) * cache, hy = .5 + .05 * (marche * sin((k - i) * PI)) + .42 * inno + .05 * inno * sin(t * 2.4) - .08 * cache + .62 * monte - .12 * rit + .05 * ha, zip = saut(t, STOP2 - .08, .4), ya = al + PI + inno * (lob ? 1.45 : 1); F(al, ro, hy, P);
      N.g.visible = N.hands.visible = J.visible = true; N.g.position.copy(P); N.g.rotation.set(.16 * marche - .1 * zip - .12 * rit, ya, .07 * sin(k * PI) * marche + .07 * sin(t * 11) * rit + .1 * inno * sin(t * 1.7)); N.g.scale.set(la * (1 + .25 * zip), la * (1 - .16 * zip + .04 * ha), la * (1 + .25 * zip)); N.mood(.35 * marche, inno > .5 ? .12 + .2 * max(0, sin(t * 7)) : t > 8.25 ? .9 : .1 + .5 * zip, inno > .5 ? 1 : rit > .5 ? 1 : 0);
      const cy = cos(ya), sy = sin(ya), jam = la * (1 - inno) * (1 - .35 * monte) * (1 - .6 * zip);
      for (let h = 0; h < 2; h++) {
        const e = h ? 1 : -1, tour = i % 2 === h, d = (tour ? (u - .5) * .3 : (.5 - u) * .3) * marche + .02 * e, lv = tour ? .13 * sin((k - i) * PI) * marche : 0, bx = e * .075, pend = monte * (.06 * sin(t * 13 + h * 2)); let fx = bx * 1.2, fz = d + pend, fy = lerp(.045 + sous.pres(P.x + (fx * cy + fz * sy) * la, P.z + (-fx * sy + fz * cy) * la) + lv, hy - .42, monte);
        A1.set(P.x + (bx * cy + 0 * sy) * la, hy - .13 * la, P.z + (-bx * sy) * la); A2.set(P.x + (fx * cy + fz * sy) * la, lerp(hy - .12, fy, jam > .01 ? min(1, jam / la) : 0), P.z + (-fx * sy + fz * cy) * la); span(J, h, A1, A2, .024 * jam + 1e-4); A2.x += .025 * sy * jam; A2.z += .025 * cy * jam; put(J, 2 + h, A2.x, A2.y - .008, A2.z, .045 * jam, marche * (tour ? .5 : .7) * .6, ya, 0, .036 * jam / .56, .072 * jam);
        let hx = e * .17, hyy = -.02 + .05 * sin(k * PI + h * PI) * marche - .05 * inno, hz = .2 - .06 * inno; if (rit) { hx = lerp(hx, e * .12, rit); hyy = lerp(hyy, -.09 + .02 * ha, rit); hz = lerp(hz, .2, rit); } A1.set(P.x + (hx * cy + hz * sy) * la, hy + hyy * la, P.z + (-hx * sy + hz * cy) * la);
        if (!h && monte > 0 && bone(c, s > 0 ? "RightArm" : "LeftArm", H)) { const m2 = monte * (1 - rit); H.y += .1 + .09 * (1 - toc); A1.lerp(H, m2); } N.hand(h, A1, la * (1 - .5 * inno));
      }
      done(J); F(al, ro, hy, H); pouf(t > 9 ? -1 : t - STOP2 + .02, sin(b) * D[2], .35, cos(b) * D[2], .35, .4);
    }, dispose() { together.delete(me); rends(g); } };
  },
  s1_feve(c) {
    const me = bande("s1_feve", c), lob = !!c.isLobbyModel, T = crane(c), zz = max(0, T.ef - .16); if (c.overlay) { c.overlay.oeil = T.oeil; c.overlay.nez = zz; }
    if (me.rang) { const vise = () => { if (together.has(me.chef)) { me.chef.c.root.updateWorldMatrix(true, false); me.chef.c.root.localToWorld(me.lieu.set(0, 0, 0)); } if (c.overlay) c.overlay.face = cap(c, me.lieu); }; vise(); return { update() {}, rig: vise, dispose() { together.delete(me); } }; }
    const g = new THREE.Group(), G = galette(), P0 = part(0), P1 = part(1), K = couronne(), F = laFeve(); c.root.add(g); g.add(G, P0, P1, K, F); P0.rotation.order = P1.rotation.order = "YXZ";
    const gloire = inst(g, new THREE.PlaneGeometry(1, 1), card("eb_gloire"), 2), mie = inst(g, new THREE.IcosahedronGeometry(1, 0), std(0xf0b456, { roughness: .8 }), 12), eclats = burst(g, "eb_eclat", 8, .1), R = new THREE.Vector3(), L = new THREE.Vector3(), PL = new THREE.Vector3(), V1 = new THREE.Vector3(), CP = new THREE.Vector3(), tb = lob ? 0 : BIAIS, jx = .28 * cos(tb) + .37 * sin(tb), jz = .37 * cos(tb) - .28 * sin(tb), jet = [[jx, lob ? 1.72 : 1.95, jz]], tapis = new Float32Array(70), fete = confetti(g, 70, tapis), E0 = new THREE.Euler(), PHI = atan2(cos(PART), sin(PART)); gloire.setColorAt(0, COL.setRGB(1.5, 1.35, 1)); gloire.setColorAt(1, COL.setRGB(1.2, 1.1, .8)); mie.castShadow = true;
    // sous chaque confetti, la hauteur du sol peint, lue une fois quand ils partent
    let peint = 0, solPart = 0, lu = false; const sol = suitSol(c, () => { peint = solSous(c, .1, .3, 0, 1.3, 1.3); solPart = peint && solSous(c, -.5, .15, .08); }), terre = () => { lu = true; if (peint) for (let i = 0; i < 70; i++) { const a = seed(i) * TAU, r = .85 * (.25 + .75 * seed(i + 40)); tapis[i] = solSous(c, jx + cos(a) * r, jz + sin(a) * r, .03); } };
    const miettes = (q, x, y, z, v) => { mie.visible = q > 0 && q < .9; if (!mie.visible) return; for (let i = 0; i < 12; i++) { const a = i * 2.4, r = q * (.2 + .5 * seed(i)) * v; put(mie, i, x + cos(a) * r, max(.008 + (peint ? solSous(c, x + cos(a) * r, z + sin(a) * r, .01) : 0), y + (.5 + .9 * seed(i + 20)) * v * q - 4.9 * q * q), z + sin(a) * r, .0085 * (.6 + .8 * seed(i + 40)) * (1 - seg(q, .6, .9)), i + q * 9, i * 2, q * 7); } done(mie); };
    return { update() {}, rig(t) {
      sol(t); if (!palm(c, "Right", R) || !palm(c, "Left", L) || !tete(c)) return; const q = tempsF(t), n = floor(q), u = q - n, bi = biais(t, lob), quart = pli(HANG(q, n, u) + bi);
      // le plat : porté sur la paume gauche, puis lancé en l'air où il disparaît dans les confettis
      const ap = pop((t - .1) / .32), vol = t - JETE, d = t > CRAC ? exp(-(t - CRAC) * 6) * sin((t - CRAC) * 40) : 0, coup = t > HACHE ? exp(-(t - HACHE) * 9) * sin((t - HACHE) * 36) : 0; G.visible = t > .1 && vol < .5; PL.copy(L); PL.y += .03; if (vol > 0) PL.set(jx, 1.43 + (lob ? 1.5 : 2.2) * vol - (lob ? 2.3 : 2.9) * vol * vol, jz); G.position.copy(PL); G.rotation.set(vol > 0 ? -vol * 13 : .05 * d, bi + .5 * (1 - seg(t, .3, .9)), .5 * hump(t, .1, .3, .5, .8) * -.25 + .06 * coup + .04 * d); G.scale.setScalar(max(.001, ap * (1 - seg(vol, .4, .5))));
      // la part : elle saute sous le tranchant, il l'attrape au vol, la croque, la repose, puis en fait un sceptre
      const pris = t > 1.52 && t < 2.6 || t > 4.5, S = t > 1.97 ? P1 : P0, chute = t - GLISSE - .1; P0.visible = S === P0 && t > .1; P1.visible = S === P1 && chute < .7; V1.set(sin(PHI) * .125, .032, cos(PHI) * .125).applyEuler(E0.copy(G.rotation)).multiplyScalar(ap).add(PL);
      if (t < HACHE || t >= 2.6 && t <= 4.5) { S.position.copy(V1); S.rotation.set(G.rotation.x, PHI + G.rotation.y, 0); S.scale.setScalar(max(.001, ap)); if (t > HACHE) S.position.y += .004; }
      else if (!pris) { const f = (t - HACHE) / .32; S.position.lerpVectors(V1, R, ease(f)); S.position.y += .34 * sin(f * PI) * (1 - .3 * f); S.rotation.set(-TAU * f, lerp(PHI + bi, bi, f), 0); S.scale.setScalar(1); }
      else if (chute > 0) { const f = min(.42, chute); S.position.set(-.5, max(.03 + solPart, .98 - 5.2 * f * f), .15); S.rotation.set(PI / 2 - 3.7 * f / .42 * .43, .6, 0); S.scale.setScalar(max(.001, 1 - seg(chute, .52, .7))); }
      else { const sc = seg(t, 4.6, 4.95), bout = hump(t, 1.62, 1.9, 2.25, 2.5); S.position.copy(R); X.set(0, .022, -.055 * (1 - sc)).applyAxisAngle(Y.set(0, 1, 0), quart); X.y += .075 * sc; S.position.add(X); S.rotation.set(lerp(-.12 - .2 * bout, PI / 2, sc), quart + lerp(.35 * (1 - bout), 0, sc), -.18 * sc * sin(t * 8.7) * .6); S.scale.setScalar(1); }
      const mt = t > GLISSE + .5 ? t - GLISSE - .52 : t > CRAC - .06 ? t - CRAC + .06 : t - HACHE; if (t > GLISSE + .5) miettes(mt, -.5, .05 + solPart, .15, .5); else if (t > CRAC - .06) miettes(mt, R.x + .05 * cos(bi) - .06 * sin(bi), R.y + .02, R.z - .05 * sin(bi) - .06 * cos(bi), .7); else miettes(mt, V1.x, V1.y, V1.z, .8);
      // la couronne : posée sur la galette, elle saute, rebondit une fois, puis glisse sur les yeux
      const tremble = hump(t, 3.62, 3.86, 3.9, ENVOL), f = min(1, max(0, (t - ENVOL) / (POSE - ENVOL))), gl = pop((t - GLISSE) / .13), fin = 1 - seg(t, 8.74, 8.92), rb = saut(t, POSE + .01, .23), ecr = t > POSE ? exp(-(t - POSE) * 9) * cos((t - POSE) * 30) : 0, gg = t > GLISSE ? min(1.08, gl) : 0, ky = lerp(T.y, T.oeil - .028, gg), kx = lerp(T.x, T.ex, gg) + .011, kf = lerp(T.f, T.ef, gg), kb = lerp(T.b, T.eb, gg), kz = (kf + kb) / 2 + .011;
      CP.set(0, ky + .075 * rb, (kf - kb) / 2).applyQuaternion(HQ).add(HP); K.visible = ap > .01 && fin > .002;
      if (t < ENVOL) { K.position.set(PL.x, PL.y + .05 + .014 * tremble * abs(sin(t * 38)), PL.z); K.rotation.set(G.rotation.x, G.rotation.y + .3, G.rotation.z + .07 * tremble * sin(t * 46)); K.scale.setScalar(max(.001, ap)); }
      else if (f < 1) { X.set(PL.x, PL.y + .05, PL.z); K.position.lerpVectors(X, CP, ease(f)); K.position.y += (lob ? .2 : .34) * sin(f * PI) + .02 * f; K.rotation.set(-TAU * ease(f), .3 * (1 - f), .4 * sin(f * PI)); K.scale.set(lerp(1, kx / .12, f), 1, lerp(1, kz / .12, f)); }
      else { K.position.copy(CP); K.quaternion.copy(HQ).multiply(RQ.setFromEuler(E0.set(.1 * gg - .16 * rb, 0, .06 + .1 * gg + .12 * rb))); const h = ((kx + kz) / .24) ** .6; K.scale.set(kx / .12 * (1 + .1 * ecr) * fin, h * (1 - .28 * ecr) * fin, kz / .12 * (1 + .1 * ecr) * fin); }
      // la fève : sortie de la bouche, brandie, puis elle va se sertir au front de la couronne
      const vf = min(1, max(0, (t - 4.06) / .5)), brille = hump(t, 3.42, 3.62, 4.0, 4.12), pf = pop((t - SORT + .04) / .16); F.visible = t > SORT - .04 && fin > .002; V1.set(0, .036, .131).multiply(K.scale).applyQuaternion(K.quaternion).add(K.position);
      if (vf <= 0) { F.position.copy(R); F.position.y += .055 * seg(t, SORT, 3.5); F.rotation.set(0, sin(t * 2.4) * .5 * brille, .12 * sin(t * 5)); F.scale.setScalar(max(.001, pf * lerp(.8, 1.25, seg(t, SORT, 3.5)))); } else if (vf < 1) { F.position.lerpVectors(R, V1, ease(vf)); F.position.y += .055 * (1 - vf) + .3 * sin(vf * PI); F.rotation.set(0, TAU * 1.5 * vf, TAU * vf); F.scale.setScalar(lerp(1.25, .82, vf)); } else { F.position.copy(V1); F.quaternion.copy(K.quaternion); F.scale.setScalar(max(.001, .82 * fin * (1 + .5 * bump(t - 4.6, .07)))); }
      gloire.visible = brille > .01; if (gloire.visible) { put(gloire, 0, F.position.x, F.position.y, F.position.z, .62 * brille * (1 + .06 * sin(t * 9)), 0, 0, t * .7); put(gloire, 1, F.position.x, F.position.y, F.position.z, .44 * brille, 0, 0, -t * .9); done(gloire); }
      const ec = t > 4.55 ? t - 4.56 : t > 3.4 ? t - 3.46 : t - CRAC; if (t > 4.55) eclats(ec, V1.x, V1.y, V1.z, .4, .26); else if (t > 3.4) eclats(ec, F.position.x, F.position.y, F.position.z, .4, .34); else eclats(ec * 1.5, HP.x + .16 * sin(bi), HP.y + .03, HP.z + .16 * cos(bi), .3, .3); if (!lu && vol > .44) terre(); fete(vol - .44, jet, .85, .7, 2.3);
    }, dispose() { together.delete(me); rends(g); } };
  },
};

// ============================== Musiques ==============================
export const MUSIQUES = {
  s1_photobande(K) { // tic-tac de studio, bips qui s'affolent, « pouf », puis un petit air de carte postale
    const b = .4; for (let i = 0; i < 9; i++) { const t = .2 + i * b; K.pluck(t, i % 2 ? 79 : 84, .03, .8); K.hat(t, false, .9); if (i < 8) { K.pluck(t, [48, 55, 52, 55, 50, 57, 53, 59][i], .16, 1, "triangle"); K.bass(t, [36, 43, 40, 43, 38, 45, 41, 43][i], .2, "triangle", 420, .55); } }
    BIPS.forEach((t, i) => K.pluck(t, 88 + floor(i / 4) * 2, i > 7 ? .04 : .08, .75, "sine")); [96, 100, 98, 103].forEach((m, i) => K.glide(3.3 + i * .075, m, m + 4, .06, .5)); K.souffle(3.35, .43, 600, 4200, .45);
    K.kick(FLASH, 1.5); K.snare(FLASH, 1); K.souffle(FLASH, .55, 2600, 260, 1.3); K.pluck(FLASH + .02, 100, .5, .5, "sine"); K.pluck(4.5, 91, .3, .3, "sine");
    K.souffle(5, .42, 500, 1100, .5); for (let i = 0; i < 6; i++) K.pluck(5.02 + i * .06, 52, .03, .4); [72, 76, 79].forEach((m, i) => { K.lead(5.45 + i * .16, m, .13, .8); K.pluck(5.45 + i * .16, m + 12, .3, .8, "triangle"); });
    const q = .2, ro = [36, 43, 41, 43, 38, 43, 36], ac = [[60, 64, 67], [60, 64, 67], [60, 65, 69], [59, 62, 67], [57, 62, 65], [59, 62, 67], [60, 64, 67]], me = [[0, 84], [1, 83], [2, 84], [3, 79], [4, 81], [5, 79], [6, 76], [8, 77], [9, 79], [10, 81], [11, 77], [12, 79], [14, 76], [16, 74], [17, 76], [18, 77], [19, 74], [20, 79], [21, 81], [22, 83], [24, 84]];
    for (let i = 0; i < 6; i++) { const t = 6 + i * 2 * q; K.kick(t, 1); K.bass(t, ro[i], q * .9, "triangle", 520, 1.2); K.keys(t + q, ac[i], q * .7, 1.7); K.clap(t + q, .55); K.hat(t + q / 2, false, .8); K.hat(t + q * 1.5, false, .8); } for (const [i, m] of me) { if (6 + i * q * .5 > 8.45) continue; K.pluck(6 + i * q * .5, m, .14, 1.25, "triangle"); K.pluck(6 + i * q * .5, m + 12, .08, .4, "sine"); }
    K.chord(8.5, [60, 64, 67, 72], .22, 1.5, 2600); K.kick(8.5, 1.1); K.pluck(8.5, 96, .25, .7, "sine");
  },
  s1_juges(K) { // générique de jeu télé : roulement qui monte, « ding », trompettes satisfaites, trois notes de fin
    K.souffle(.32, .22, 700, 2400, .5); K.pluck(.95, 67, .12, .8, "triangle"); [[1.12, 55], [1.42, 58], [1.72, 57], [2.02, 60]].forEach(([t, m]) => { K.pluck(t, m, .14, 1, "triangle"); K.bass(t, m - 12, .16, "triangle", 380, .6); });
    for (let i = 0; i < 26; i++) K.snare(.98 + i * .054, .05 + .017 * i * (1 + .3 * (i % 2))); K.glide(1.9, 60, 79, .42, .3); K.souffle(2.05, .32, 900, 5200, .45);
    K.pluck(VERDICT, 96, .9, 1.9, "sine"); K.pluck(VERDICT, 103, .7, 1.1, "sine"); K.pluck(VERDICT + .1, 100, .7, .9, "sine"); K.kick(VERDICT, 1); K.clap(VERDICT, .9); K.hat(VERDICT, true, 1.6); K.chord(VERDICT, [60, 64, 67, 72], .5, 1.1, 2800);
    const b = .28, e = 2.96, mel = [[0, 76, 72], [.5, 74, 71], [.75, 76, 72], [1, 79, 76], [2, 84, 76], [2.5, 81, 72], [3, 83, 79], [3.5, 79, 76], [4, 77, 74], [4.5, 81, 77], [5, 79, 71], [5.5, 74, 71], [6, 76, 72], [6.5, 79, 76], [7, 83, 79], [7.5, 86, 83], [8, 84, 79]], ac = [[60, 64, 67], [59, 64, 67], [59, 62, 67], [59, 62, 67]], ro = [48, 55, 45, 52, 50, 55, 48, 55]; for (const [q, m, v] of mel) { const l = b * (q % 1 ? .3 : .5); K.lead(e + q * b, m, l, .7); K.lead(e + q * b, v, l, .4); }
    for (let i = 0; i < 8; i++) { const t = e + i * b; K.bass(t, ro[i] - 12, b * .8, "triangle", 520, .95); if (i % 2) { K.keys(t, ac[i >> 1], b * .5, 1.1); K.snare(t, .3); } else K.kick(t, .7); K.hat(t + b * .5, false, .9); } K.chord(e + 8 * b, [60, 64, 67, 72], .3, 1.2, 2600); K.kick(e + 8 * b, .8); for (const t of [3.86, 4.12]) K.pluck(t, 91, .04, .8);
    K.souffle(5.62, .36, 3200, 700, .6); [[6.22, 76], [6.42, 79], [6.62, 84]].forEach(([t, m]) => { K.pluck(t, m, .22, 1.1, "triangle"); K.pluck(t, m + 12, .16, .4, "sine"); }); K.clap(6.42, .35); K.clap(6.62, .5); K.kick(6.62, .7); K.bass(6.62, 36, .22, "triangle", 480, .9);
  },
  s1_soleil123(K) { // cour de récré : trois coups de bois, cymbale, tic-tac de suspense, sifflet à coulisse et fou rire
    const bois = (t, m, v = 1) => { K.pluck(t, m, .1, 1.7 * v, "triangle"); K.pluck(t, m + 12, .05, .7 * v, "sine"); K.snare(t, .13 * v); K.kick(t, .45 * v); }, loup = (a, L, p) => L.forEach((m, i) => { K.pluck(a + i * p, m, .08, .95, "triangle"); if (i % 2) K.hat(a + i * p, false, .8); else K.bass(a + i * p, m - 12, .12, "triangle", 380, .7); });
    const stop = (t, v) => { K.kick(t, 1.2 * v); K.snare(t, .7 * v); K.hat(t, true, 2.2); K.hat(t + .03, true, 1.6); K.souffle(t, .8, 7000, 3200, .55 * v); K.chord(t, [60, 64, 67, 72], .35, 1.5 * v, 3400); K.lead(t, 79, .3, .8 * v); };
    bois(UDT[0], 67); bois(UDT[1], 69); bois(UDT[2], 71); loup(.5, [48, 51, 50, 53, 51, 54, 53], .24); K.souffle(1.95, .24, 600, 4500, .6); stop(STOP1, 1);
    for (let i = 0; i < 8; i++) { K.pluck(2.65 + i * .18, i % 2 ? 84 : 88, .025, .75); if (i % 4 === 0) K.bass(2.65 + i * .18, 36 + i / 4, .5, "triangle", 300, .8); } K.pluck(3.05, 74, .1, .6, "sine"); K.pluck(3.65, 71, .1, .6, "sine");
    bois(UDT[3], 67, .9); bois(UDT[4], 69, .95); bois(UDT[5], 71, 1.05); loup(4.4, [50, 53, 52, 55, 53, 56, 55, 57], .215); K.pluck(5.5, 86, .06, .7, "sine"); K.pluck(5.58, 90, .06, .7, "sine"); K.souffle(5.95, .24, 600, 5200, .7); stop(STOP2, 1.15);
    for (let i = 0; i < 6; i++) { K.pluck(6.62 + i * .16, i % 2 ? 85 : 89, .025, .75); if (i % 3 === 0) K.bass(6.62 + i * .16, 37 + i / 3, .42, "triangle", 300, .8); } K.glide(7.4, 70, 94, .3, .5); K.glide(7.72, 94, 54, .28, .75); K.kick(8.02, 1.2); K.snare(8.02, .6); K.souffle(8.02, .3, 900, 220, .7); K.pluck(8.16, 91, .08, .9, "square");
    for (let i = 0; i < 8; i++) K.pluck(8.45 + i * .085, [79, 83, 77, 81, 76, 79, 74, 77][i], .05, .8, "triangle"); [[8.5, 48], [8.72, 55], [8.94, 50]].forEach(([t, m]) => { K.bass(t, m - 12, .16, "triangle", 480, .9); K.keys(t + .11, [m + 12, m + 16, m + 19], .1, 1); }); K.glide(9.06, 55, 79, .42, .55); K.souffle(9.08, .4, 500, 2600, .45); for (let i = 0; i < 4; i++) K.snare(9.3 + i * .055, .1 + .06 * i); K.chord(9.55, [60, 64, 67, 72], .24, 1.4, 2800); K.kick(9.55, .9); K.clap(9.55, .7); K.pluck(9.55, 84, .25, 1, "triangle");
  },
  s1_feve(K) { // fanfare de carton : clavecin d'entrée, « crac », deux trompettes à la quinte, marche du roi, kazoo quand la couronne tombe
    K.souffle(.12, .5, 500, 2200, .45); [60, 64, 67, 72, 76, 79].forEach((m, i) => K.pluck(.18 + i * .085, m, .14, .9, "triangle")); K.pluck(.84, 84, .3, .7, "sine"); K.kick(.84, .4);
    K.souffle(1.0, .18, 900, 3800, .5); K.snare(HACHE, .8); K.kick(HACHE, .9); K.glide(1.24, 67, 84, .26, .45); K.pluck(1.53, 79, .08, .8); K.pluck(1.8, 74, .06, .5, "triangle");
    K.snare(CRAC, 1.3); K.clap(CRAC, .9); K.pluck(CRAC, 100, .03, 1.4, "square"); K.pluck(CRAC + .03, 55, .1, 1.1, "square"); for (let i = 0; i < 5; i++) K.pluck(2.3 + i * .15, 58 - i, .07, .7, "triangle"); K.pluck(SORT, 72, .05, 1.2, "sine"); K.glide(SORT, 60, 84, .1, .7);
    const duo = (t, m, l, v = .8) => { K.lead(t, m, l, v); K.lead(t, m - 5, l, v * .55); }; duo(3.5, 67, .14); duo(3.68, 72, .14); duo(3.86, 79, .5, .95); for (let i = 0; i < 6; i++) K.pluck(3.5 + i * .07, 88 + [0, 4, 7, 12, 7, 4][i], .12, .5, "sine"); K.glide(ENVOL, 72, 91, .36, .4); K.pluck(POSE, 60, .14, 1.3, "triangle"); K.pluck(POSE + .22, 67, .1, .9, "triangle");
    for (let i = 0; i < 5; i++) K.snare(4.38 + i * .044, .2 + .09 * i); const b = BF, ro = [48, 55, 53, 55, 45, 52, 50, 55], ac = [[60, 64, 67], [62, 65, 67], [60, 65, 69], [62, 67, 71], [60, 64, 69], [59, 64, 67], [60, 65, 69], [62, 67, 71]], me = [[0, 72], [.75, 72], [1, 76], [1.5, 79], [2, 77], [2.75, 76], [3, 74], [4, 72], [4.75, 74], [5, 76], [5.5, 79], [6, 81], [6.5, 79], [7, 83], [7.5, 79]];
    for (let i = 0; i < 8; i++) { const t = BAL + i * b; K.kick(t, i % 2 ? .6 : 1); K.bass(t, ro[i] - 12, b * .7, "sawtooth", 560, .85); K.chord(t + b / 2, ac[i], b * .3, 1.1, 2200); K.snare(t + b / 2, .42); K.snare(t + b * .75, .2); K.hat(t, i % 4 === 0, 1); } for (const [q, m] of me) duo(BAL + q * b, m, b * (q % 1 ? .2 : .6), .75); K.clap(BAL, .9); K.souffle(5.28, .5, 5000, 900, .5); K.pluck(5.28, 91, .12, .8, "square");
    K.chord(7.5, [60, 64, 67, 72], .42, 1.4, 2600); K.kick(7.5, 1); duo(7.5, 84, .4, .9); K.snare(7.5, .6); K.glide(GLISSE - .1, 79, 62, .12, .5); [[8.12, 63], [8.32, 61], [8.52, 56]].forEach(([t, m], i) => { K.glide(t, m + 2, m, i === 2 ? .34 : .16, 1.5, "sawtooth"); K.lead(t, m, i === 2 ? .3 : .13, .9); K.lead(t + .01, m + .3, i === 2 ? .3 : .13, .6); }); K.pluck(8.8, 84, .1, .9, "triangle"); K.kick(8.52, .7);
  },
};
