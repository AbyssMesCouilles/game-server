// Vague 3, lot « emotes-a » : la scène et la musique. Une fanfare, une boîte à rythmes, un contre-ut, un tapis rose.
// Repère du personnage : +Z devant, +X à sa gauche, sol à 0. Toute position dépend du seul temps t : rien ne s'accumule.
// Les objets sculptés sont fabriqués une fois puis partagés (sugarAtelier.js) ; tout le reste est rendu à la fin de l'emote.
import * as THREE from "three";
import { ease, seg, hump, lerp, fract, pop, seed, mix3, std, inst, put, card, palm, burst, together } from "../sugarAtelierEmotes.js";
import { bump, rot, done } from "../sugarSpectacle.js";
import { ajouteEffets } from "../sugarAtelierEffets.js";
import { cale, flaque, pied, relief, solSous, suitSol } from "../solVisible.js";
import { model, plate, starShape, lathe, tube, limb, sheet, sculpt, ball, cyl, ring, rbox, fade } from "../sugarAtelier.js";
const { sin, cos, PI, min, max, abs, floor, exp, sqrt, hypot } = Math, TAU = PI * 2;

/** Liste : { id: "s1_x", label: "Nom", icon: "🎂", dur: 8, music: true, shop: true } (shop: true = vendue ; sinon gagnée par quête).
 *  Lignes posées par le socle : identifiant, nom et vente sont DÉFINITIFS. */
export const EMOTES = [
  { id: "s1_fanfare", label: "La fanfare du quartier", icon: "🥁", dur: 9.6, music: true, shop: true },
  { id: "s1_pads", label: "Boîte à rythmes", icon: "🎛️", dur: 9.6, music: true, shop: true },
  { id: "s1_contreut", label: "Contre-ut", icon: "🥂", dur: 7.5, music: true },
  { id: "s1_tapisrose", label: "Tapis rose", icon: "👠", dur: 8, music: true, shop: true },
];

// ============================== Aides communes ==============================
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), O = new THREE.Object3D(), PENCHE = new THREE.Euler();
/** L'animation de repos laisse le corps en garde : bassin de biais, dos voûté. On le remet droit et de face. */
const BIAIS = .56, droit = (o, w) => {
  o.sway = (o.sway || 0) + BIAIS * w; const s = o.spine || [0, 0], h = o.head || [0, 0]; o.spine = [s[0] - .28 * w, s[1] - .15 * w]; o.head = [h[0] - .02 * w, h[1] - .4 * w]; return o;
};
/** Direction d'un bras donnée de face, malgré le biais rattrapé par droit(). */
const face = (V, w) => (x, y, z) => { const a = -BIAIS * w; return V(x * cos(a) + z * sin(a), y, -x * sin(a) + z * cos(a)); };
const COUDES = f => ({ R: [f(-.6, -.75, .25), f(-.05, .1, .95)], L: [f(.6, -.75, .25), f(.05, .1, .95)] });
/** Rend tout, sauf les formes et les matières partagées de l'atelier. */
const rend = g => { g.removeFromParent(); g.traverse(m => { if (m.isInstancedMesh) m.dispose(); if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); if (m.material && !m.material.userData.shared) m.material.dispose(); }); };
const objet = (g, nom, fait, ao = .4) => { const m = model("ea_" + nom, fait, ao); g.add(m); return m; };
const add2 = (g, geo, mat) => { const m = new THREE.Mesh(geo, mat); g.add(m); return m; };
/** Le même objet sculpté, répété n fois en un seul dessin. */
const lot = (g, nom, fait, n, ao = .4) => { const o = model("ea_" + nom, fait, ao).children[0], m = inst(g, o.geometry, o.material, n); m.castShadow = true; return m; };
/** Pose l'instance i en p, son axe vertical tourné vers d. */
const vise = (m, i, p, d, s) => { O.position.copy(p); O.quaternion.setFromUnitVectors(UP, N.copy(d).normalize()); O.scale.setScalar(max(s, 1e-4)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); };
const taille = (o, s) => { o.visible = s > .004; o.scale.setScalar(max(s, .001)); };
/** Accroche un objet à un os : même place et même orientation, dans le repère du personnage. */
const accroche = (c, os, o) => { const b = c.bones?.[os]; if (!b) return false; b.updateWorldMatrix(true, false); b.getWorldPosition(o.position); c.root.worldToLocal(o.position); b.getWorldQuaternion(o.quaternion); c.root.getWorldQuaternion(QA); o.quaternion.premultiply(QA.invert()); return true; };

/** Mesures d'une tenue, prises une seule fois sur le modèle au repos : ventre (avancée), largeur de la taille, tour de tête, sommet du crâne ou du couvre-chef. */
const MESURES = new Map(), REPOS = { ventre: .13, buste: .12, large: .2, taille: .17, tour: .17, haut: 1.8, recul: 0, bouche: .14 }, OS_TETE = [0, 1.59, -.037], OS_BUSTE = [0, 1.393, -.037];
function mesure(c) {
  const id = c.skin || ""; let r = MESURES.get(id); if (r) return r; r = { ventre: .13, buste: .12, large: .2, taille: .17, tour: .17, haut: 1.8, recul: 0, bouche: .14, cede: null, drap: -1, tete: 1 }; const H = 40, q = new Float32Array(H * 12), T = [0, 0, 0, 0, 0, 0]; let vu = false;
  c.root.traverse(m => {
    if (!m.isSkinnedMesh) return; for (let p = m; p && p !== c.root; p = p.parent) if (!p.visible) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const P = m.geometry.attributes.position, cm = m.geometry.boundingBox.max.z > 10, pas = max(1, floor(P.count / 18000)); vu = true;
    for (let i = 0; i < P.count; i += pas) {
      const x = cm ? P.getX(i) * .01 : P.getX(i), y = cm ? P.getZ(i) * .01 : P.getY(i), z = cm ? -P.getY(i) * .01 : P.getZ(i);
      if (y > .92 && y < 1.36 && abs(x) < .17) T[0] = max(T[0], z); if (y > .95 && y < 1.2 && abs(x) < .4) T[1] = max(T[1], abs(x)); if (y > 1.08 && y < 1.17 && abs(x) < .34) T[5] = max(T[5], abs(x));
      if (y > 1.24 && y < 1.38 && abs(x) < .1) T[3] = max(T[3], z); if (y > 1.61 && y < 1.68 && abs(x) < .035) T[4] = max(T[4], z + .037);
      if (y > 1.62 && y < 2.42) { const d = z + .037, R = hypot(x, d); if (abs(x) < .24 && abs(d) < .24) { const l = floor((y - 1.62) / .02) * 12 + 8 + (x > 0 ? 1 : 0) + (d > 0 ? 2 : 0); q[l] = max(q[l], min(abs(x), abs(d))); } if (y > 1.7 && y < 1.8 && abs(x) < .24) T[2] = max(T[2], abs(x)); if (R < .2) { const k = floor((y - 1.62) / .02) * 12, j = k + 4 + (abs(x) > abs(d) ? (x > 0 ? 0 : 1) : d > 0 ? 2 : 3); q[j] = max(q[j], R); if (abs(x) < .05) { q[k] = max(q[k], .5 + d); q[k + 1] = max(q[k + 1], .5 - d); } if (abs(d - .02) < .08) { q[k + 2] = max(q[k + 2], .5 + x); q[k + 3] = max(q[k + 3], .5 - x); } } }
    }
  });
  if (vu) { r.ventre = max(.08, min(.3, T[0])); r.buste = max(.07, min(.28, T[3])); r.bouche = max(.12, min(.24, T[4])); r.large = max(.16, min(.32, T[1])); r.taille = max(.12, min(.3, T[5])); r.tour = max(.13, min(.23, T[2])); sommet(r, q, H); }
  if (c.skin) MESURES.set(id, r); return r;
}
/** Sommet du crâne ou de la coiffure : la plus haute tranche assez large pour porter un chapeau (un dessus plat, comme une tête carrée, se reconnaît à ses quatre coins).
 *  Un crâne penché vers l'avant (corps militaires) n'est pas au-dessus du cou : on suit alors le milieu de chaque tranche. */
function sommet(r, q, H) {
  const large = k => min(q[k] + q[k + 1], q[k + 2] + q[k + 3]) / 2 - .5, milieu = k => (q[k] - q[k + 1]) / 2; let droit = 0, plat = 0, n = 0, s = 0, haut = 0;
  for (let k = H - 1; k >= 0 && !droit; k--) { const i = k * 12 + 4; if (!plat && min(q[i + 4], q[i + 5], q[i + 6], q[i + 7]) > .08) plat = 1.64 + k * .02; if (min(q[i], q[i + 1], q[i + 2], q[i + 3]) > .055) droit = 1.64 + k * .02; }
  for (let k = H - 1; k >= 0 && n < 3; k--) { const i = k * 12; if (!n && !(large(i) > .055 && abs(milieu(i)) < .075)) continue; if (!n) haut = 1.64 + k * .02; n++; s += milieu(i); }
  if (droit) r.haut = plat >= droit && plat < droit + .07 ? plat + .035 : droit; const c = n ? max(-.05, min(.06, s / n)) : 0; if (haut > r.haut + (c < -.018 ? .05 : .01)) { r.haut = haut + (c > .03 && haut > r.haut + .03 ? .02 : 0); r.recul = c; } else if (haut > r.haut - .01) r.recul = max(0, c);
}
/** Coiffes rigides des anciennes tenues : celles que le shako toucherait lui laissent la place. Le drap du fantôme reste : le shako se pose à son sommet. */
function coiffes(c, m) {
  if (m.cede) return m; m.cede = []; const L = c.accessories || [], y0 = m.haut - OS_TETE[1] - .05, e = m.tete = m.tour / .165;
  L.forEach((a, i) => {
    if (a.userData.at !== "head") return; let bas = 9, haut = -9, z = 0, gene = 0;
    for (const o of a.children) { const P = o.geometry?.attributes.position; if (!P) continue; o.updateMatrix(); for (let k = 0; k < P.count; k++) { N.fromBufferAttribute(P, k).applyMatrix4(o.matrix); bas = min(bas, N.y); if (N.y > haut) { haut = N.y; z = N.z; } const h = N.y - y0; if (h > .02 && (h > .18 * e || hypot(N.x, N.z - m.recul) > (.1 + .1 * h) * e)) gene++; } }
    if (gene && bas < -.1) { m.haut = OS_TETE[1] + haut - .02; m.recul = z; m.drap = i; m.tete = 1.12; } else if (gene) m.cede.push(i);
  }); return m;
}
const laisse = (c, m) => m.cede.map(i => c.accessories[i]).filter(a => a?.visible).map(a => [a, a.scale.clone()]);
const rends = L => { for (const [a, e] of L) { a.visible = true; a.scale.copy(e); } L.length = 0; };
let ENTREE = null;
/** Rang du joueur dont la musique démarre : elle est lancée juste après ses accessoires. Le premier joue tout le morceau, les suivants seulement leur part. */
const part = id => { const m = ENTREE; ENTREE = null; return m && m.id === id && together.has(m) ? m.rang : 0; };
/** Rejoint les amis qui font déjà ce numéro : la première place libre donne le rôle, l'horloge se cale sur le premier arrivé.
 *  Avant `fin`, on prend le morceau en marche et l'on finit ensemble ; après, on repart du début, sur le même temps. */
function rejoint(c, id, portee, fin, periode) {
  const me = { id, c, rang: 0, ne: 0, chef: null }; let pris = 0;
  for (const o of together) if (o.id === id && o.c.root.parent && o.c.root.parent === c.root.parent && o.c.root.position.distanceTo(c.root.position) < portee) { pris |= 1 << o.rang; me.chef ||= o; }
  while (pris >> me.rang & 1) me.rang++; const T = me.chef?.c.overlay?.t; if (c.overlay) { if (T !== undefined) c.overlay.t = T < fin ? T : T % periode; me.ne = c.overlay.t; c.overlay.rang = me.rang; } together.add(me); ENTREE = me; return me;
}
/** Une emote où les amis tiennent un second rôle : s'il est trop tard pour aider le premier, on prend soi-même la vedette. */
const seconde = (c, id, portee, fin) => { const me = rejoint(c, id, portee, fin, 99); if (me.chef && !(me.chef.c.overlay?.t < fin)) { me.rang = 0; me.chef = null; me.ne = 0; if (c.overlay) { c.overlay.t = 0; c.overlay.rang = 0; } } if (me.chef && me.chef.rang) me.chef = [...together].find(o => o.id === id && !o.rang && o.c.root.parent === c.root.parent) || null; return me; };
/** Point donné près de la tête, dans le repère du personnage : la main peut y aller et en revenir sans à-coup. */
const presTete = (c, x, y, z) => { const b = c?.bones?.Head; if (!b || !b.matrixWorld) return [x, 1.5 + y, .05 + z]; const k = 1 / (N.setFromMatrixScale(b.matrixWorld).x || 1); c.root.worldToLocal(N.set(x * k, y * k, z * k).applyMatrix4(b.matrixWorld)); return [N.x, N.y, N.z]; };
/** Hauteur de la cheville quand le pied se dresse sur la pointe d'un angle a. */
const pointe = a => max(.125, .021 + .198 * sin(.553 + max(0, a)));
/** Pied posé avec l'angle a pendant que le corps continue de tourner (angle b) : il pivote sur sa pointe, sans glisser. */
const pivot = (x, z, a, b) => { const p = rot([x, 0, z + .168], a), q = rot([0, 0, .168], b); return [p[0] - q[0], 0, p[2] - q[2]]; };
/** Baguette ou doigt : 0 au contact, 1 au plus haut. L : instants des frappes, dans l'ordre. */
const elan = (t, L, haut = .6, tombe = .16) => {
  let i = 0; while (i < L.length && L[i] <= t) i++; const a = L[i - 1], b = L[i], gap = i && i < L.length ? b - a : 9, h = min(1, gap / haut);
  const up = i ? ease((t - a) / max(.07, min(.34, gap * .55))) : 1, x = i < L.length ? min(1, (b - t) / min(tombe, gap * .42)) : 1; return h * up * (1 - (1 - x) ** 2);
};
/** Temps écoulé depuis la dernière frappe (grand s'il n'y en a pas eu). */
const depuis = (t, L) => { let r = 99; for (const a of L) if (a <= t) r = t - a; return r; };
const OR = { c: "#ffc552", r: .24, m: .62 }, CREME = { c: "#fff3df", r: .5 };
/** Bloc aux arêtes adoucies, en 108 triangles : pour les petites pièces répétées. */
function bloc(w, h, d, r) {
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), P = g.attributes.position, L = [w, h, d], q = [0, 0, 0], e = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    for (let a = 0; a < 3; a++) { const v = P.getComponent(i, a), k = abs(v) / L[a] > .4 ? 1 : 0, s = v < 0 ? -1 : 1; q[a] = s * (L[a] / 2 - r); e[a] = s * k; }
    const l = hypot(e[0], e[1], e[2]) || 1; P.setXYZ(i, q[0] + e[0] * r / l, q[1] + e[1] * r / l, q[2] + e[2] * r / l); g.attributes.normal.setXYZ(i, e[0] / l, e[1] / l, e[2] / l);
  }
  g.clearGroups(); return g;
}

// ============================== 1. La fanfare du quartier ==============================
const FT = .8, FB = .5, FAN_FIN = 6.8, temps = q => FT + q * FB;
/** Frappes de la grosse caisse : main droite sur les temps forts, main gauche entre deux, roulement, puis deux coups secs. */
const FAN_R = [0, 2, 4, 6, 8, 10].map(temps), FAN_L = [1, 3, 5, 7, 9, 11].map(temps), FAN_SECS = [8, 8.3];
for (let i = 0; i < 9; i++) (i % 2 ? FAN_L : FAN_R).push(FAN_FIN + i * .12); FAN_R.push(...FAN_SECS); FAN_L.push(...FAN_SECS);
const FAN_CYM = [1, 3, 5, 7, 9, 11, 12].map(temps).concat(FAN_SECS), FAN_GLOCK = Array.from({ length: 24 }, (_, i) => temps(i / 2)).concat(Array.from({ length: 12 }, (_, i) => FAN_FIN + i * .09), FAN_SECS), LAMES = 8;
/** Lame touchée par la i-ième note du glockenspiel : la main droite tient le bas du clavier, la gauche le haut. */
const lame = i => i >= 36 ? (i > 36 ? 7 : 3) : i >= 24 ? (i - 24) % LAMES : [0, 4, 2, 5, 1, 6, 3, 7, 2, 5, 0, 4][i % 12];
/** Le pas : hauteur et angle de chaque pied, et angle du corps. Quatre quarts de tour, un par pas : chaque pied se repose déjà tourné. */
const fanPas = (t, haut) => {
  const q = (t - FT) / FB, n = floor(q), u = q - n, j = n + 1, on = j >= 1 && j <= 12 ? 1 : 0, h = on * hump(u, .06, .46, .6, .99), pair = j % 2 ? "L" : "R", r = { q, u, on, R: [0, 0], L: [0, 0], corps: 0 };
  r[pair][0] = h * haut; for (let i = 5; i <= 8; i++) r.corps += PI / 2 * seg(q, i - .82, i - .05); for (const s of ["R", "L"]) { let a = 0; for (let i = s === "L" ? 5 : 6; i <= 9; i += 2) a = lerp(a, min(4, i - 4) * PI / 2, seg(q, i - .92, i - .06)); r[s][1] = a; } return r;
};
const FAN_HAUT = [.17, .26, .15, .25, .2];
/** Gestes de chaque instrument, dans le repère du buste (ou de la tête pour la trompette). */
const FAN_GESTES = [
  (t, m, tenue) => { // grosse caisse : deux mailloches, une par peau
    const z = m.ventre + .33, clic = 1 - seg(t, .56, .72), r = elan(t, FAN_R), l = elan(t, FAN_L) * (t < 6.8 ? .75 : 1), tap = .05 * abs(cos((t - .3) * PI / .25)) * clic;
    const M = (s, k) => ({ at: "chest", p: mix3(mix3([s * .405, -.24, z - .17], [s * .53, .02 + .1 * tenue, z - .24], k), [s * (.13 + tap), .12, .4], clic), f: mix3([-s * .25, .1, 1], [-s * .3, .55, .8], max(k, clic)), n: [-s, -.15, .1], k: 1, curl: "handle" });
    return { R: M(-1, r), L: M(1, l) };
  },
  (t, m) => { const z = m.bouche, b = .008 * sin((t - FT) * TAU / FB); return { R: { at: "head", p: [-.035, .015 + b, z + .235], f: [.35, .85, .35], n: [1, -.1, .1], k: 1, curl: "hold" }, L: { at: "head", p: [.045, -.035 + b, z + .2], f: [-.3, .5, .8], n: [-1, .1, .1], k: 1, curl: "hold" } }; },
  (t, m) => ({ R: { at: "chest", p: [-.165, -.2, .34 * max(1, (m.ventre + .06) / .2)], f: [.62, .1, .75], n: [.75, -.1, -.6], k: 1, curl: "hold" }, L: { at: "chest", p: [.2 * max(1, m.large / .22), .02, .25 * max(1, (m.ventre + .06) / .2)], f: [-.5, .15, .85], n: [.1, 1, 0], k: 1, curl: "hold" } }),
  (t, m, tenue) => { // cymbales : elles se frottent en claquant, puis s'ouvrent vers le public
    const k = elan(t, FAN_CYM, .7, .2), d = depuis(t, FAN_CYM), ouvre = seg(d, .02, .3) * k, y = -.06 + .16 * tenue;
    const M = s => ({ at: "chest", p: [s * (.055 + .36 * k), y + s * -.05 * (1 - k) + .17 * k + .05 * s * exp(-d * 9), .4 - .12 * k], f: mix3([0, .75, .65], [s * .25, .8, .3], ouvre), n: mix3([-s, 0, .06], [-s * .55, .1, .85], ouvre), k: 1, curl: "fist" });
    return { R: M(-1), L: M(1) };
  },
  (t, m) => { // glockenspiel : deux baguettes qui se répondent
    const z = m.ventre + .2, H = s => { let i = 0; while (i < FAN_GLOCK.length && FAN_GLOCK[i] <= t) i++; const R = s < 0 ? 0 : 1, suiv = [], j = i + ((i % 2) === R ? 0 : 1), a = max(0, j - 2), g0 = FAN_GLOCK[a], g1 = FAN_GLOCK[min(j, FAN_GLOCK.length - 1)] ?? g0, k = g1 > g0 ? ease((t - g0) / (g1 - g0)) : 1, y = lerp(lameY(lame(a)), lameY(lame(min(j, FAN_GLOCK.length - 1))), k), h = sin(k * PI); return { at: "chest", p: [s * (.27 + .05 * h), y - .03 + .07 * h, z - .02], f: [-s * .55, .15, .8], n: [-s * .5, -.8, 0], k: 1, curl: "hold" }; }; return { R: H(-1), L: H(1) };
  },
];
const lameY = i => -.34 + i * .052;
// Major Hélicon joue sur SON hélicon : la main droite aux pistons cousus sur sa poitrine, la gauche sur son tube.
FAN_GESTES.push((t, m) => ({ R: { at: "chest", p: [-.15, -.02, .245], f: [.8, .35, .1], n: [.05, -.25, -.95], k: 1, curl: "loose" }, L: { at: "chest", p: [.16, .02, .215], f: [-.6, .75, .15], n: [0, .1, -1], k: 1, curl: "bar" } }));
/** Tenues dont la grande coiffe fait partie du modèle : elles la gardent. À la place du shako, une cocarde à plumet s'y accroche (place et angles dans le
 *  repère de la tête, taille). Major Hélicon, déjà tambour-major, ne porte rien de plus que son képi. */
const COIFFES_A_SOI = { s1_helicon: null, s1_lumignon: [-.05, .3, .118, -.05, .1, 1], s1_carton: [.075, .335, .16, -.02, -.12, 1.05], s1_altesse: [0, .302, .132, 0, 0, .85], s1_ombelle: [-.082, .24, .078, -.55, .35, .95],
    s1_violoncelle: [-.088, .248, .062, -.65, .4, .9], s1_barberose: [-.055, .307, .115, -.05, .12, .9], s1_languette: [-.055, .307, .118, -.05, .12, .9], s1_musette: [.055, .322, .158, -.3, -.2, .95], s1_ninon: [-.084, .266, .098, -.52, .34, .9] };

function fanTambour(k) {
  const L = 10; k.at(0, 0, 0, 0, 0, PI / 2, 1, k => {
    k.add(cyl(.27, .27, .3, 48, true), { c: fade("x", -.27, .27, "#b81f42", "#e2355a", "#b81f42"), r: .34 });
    for (let i = 0; i < L; i++) { const a0 = i / L * TAU; k.add(sheet((u, v) => { const a = a0 + (u - v) * PI / L * .93, y = (u + v - 1) * .118; return [sin(a) * .2755, y, cos(a) * .2755]; }, 4, 4, .005), { c: "#ffcc52", r: .34, m: .3 }); k.add(ball(.011, 8, 6), { c: "#fff3df", r: .3 }, sin(a0) * .279, 0, cos(a0) * .279);
      const a1 = a0 + PI / L; k.add(cyl(.0048, .0048, .3, 8, true), OR, sin(a1) * .29, 0, cos(a1) * .29); for (const s of [-1, 1]) k.add(bloc(.03, .034, .022, .006), OR, sin(a1) * .291, s * .125, cos(a1) * .291, 0, a1, 0); }
    for (const s of [-1, 1]) { k.add(ring(.277, .0145, 48, 8), { c: "#fff0d6", r: .35 }, 0, s * .157, 0, PI / 2); k.add(ring(.277, .0055, 48, 6), OR, 0, s * .139, 0, PI / 2);
      k.add(lathe([[.27, .157], [.25, .163], [.15, .1655], [0, .166]], 48), { c: "#fff6e6", r: .62 }, 0, 0, 0, s < 0 ? PI : 0); k.add(plate(starShape(.135, .066), .006, .002), { c: "#ff6fa6", r: .5 }, 0, s * .167, 0, -PI / 2 * s, 0, 0); k.add(ring(.185, .0052, 48, 6), { c: "#ffc94f", r: .4, m: .5 }, 0, s * .165, 0, PI / 2); }
  });
  k.add(rbox(.16, .1, .05, .014), { c: "#7a2136", r: .6 }, 0, .05, -.285); for (const s of [-1, 1]) k.add(tube([[s * .06, .1, -.28], [s * .08, .25, -.25], [s * .1, .36, -.17]], .011, { seg: 10, rad: 8 }), OR);
}
function fanMailloche(k) {
  k.add(limb([0, -.075, 0], [0, .2, 0], .0085, .0065, 3, 10), { c: fade("y", -.08, .2, "#d8304f", "#d8304f", "#fff0d6", "#fff0d6"), r: .4 }); k.add(ball(.0125, 12, 8), OR, 0, -.08, 0); k.add(ring(.0105, .004, 16, 6), OR, 0, .19, 0, PI / 2);
  k.add(sculpt(new THREE.IcosahedronGeometry(.047, 3), p => { p.multiplyScalar(1 + .075 * sin(p.x * 260) * sin(p.y * 260 + 1) * sin(p.z * 260 + 2)); }), { c: "#ffd9e8", r: .95 }, 0, .232, 0);
}
function fanShako(k) {
  k.add(lathe([[0, .012], [.1, .01], [.106, 0], [.1075, .012], [.108, .04], [.118, .16], [.122, .172], [.119, .18], [.108, .184], [0, .186]], 40), { c: "#fff6e8", r: .55 });
  k.add(cyl(.1115, .1095, .03, 40, true), { c: "#d8304f", r: .5 }, 0, .025, 0); for (const y of [.0415, .0085]) k.add(ring(.1105, .0035, 40, 6), OR, 0, y, 0, PI / 2); k.add(ring(.1215, .0065, 40, 8), OR, 0, .172, 0, PI / 2); k.add(cyl(.106, .106, .004, 32), { c: "#ff8fb8", r: .6 }, 0, .187, 0);
  k.add(sheet((u, v) => { const a = (u - .5) * 2.5, r = .104 + .056 * v * cos(a * .62) ** .6; return [sin(a) * r, .012 - .03 * v - .012 * v * v, cos(a) * r]; }, 14, 3, .005), { c: "#4b1b3a", r: .16 });
  k.add(tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - .5) * 2.3; return [sin(a) * .1145, .052 - .02 * cos(a * 1.35), cos(a) * .1145]; }), .0042, { seg: 26, rad: 6 }), OR);
  k.add(plate(starShape(.043, .02), .012, .003), { c: "#ffc94f", r: .22, m: .85 }, 0, .108, .12, -.07); k.add(ball(.0105, 12, 8), { c: "#ff4f8f", r: .15 }, 0, .108, .129);
  k.add(ball(.014, 12, 8), OR, 0, .19, .088); k.add(sculpt(new THREE.SphereGeometry(1, 20, 14), p => { const a = Math.atan2(p.z, p.x), h = (p.y + 1) / 2, w = 1 + .13 * sin(a * 9 + p.y * 7) * (1 - p.y * p.y); p.set(p.x * .031 * w * (.75 + .5 * h), h * .165, p.z * .031 * w * (.75 + .5 * h) - .05 * h * h * h); }), { c: fade("y", .19, .36, "#ff5f9e", "#ff86b6", "#ffd0e2"), r: .85 }, 0, .195, .088);
}
function fanCocarde(k) { // rosette plissée, étoile d'or du shako et le même plumet : l'attache est à l'origine, le devant vers +Z
  k.add(sheet((u, v) => { const a = u * TAU, r = .012 + .046 * v; return [sin(a) * r, cos(a) * r, .004 + .0055 * cos(a * 14) * v]; }, 84, 3, .003), { c: (p, o) => o.set(hypot(p.x, p.y) > .043 ? "#d8304f" : "#fff6e8"), r: .7 });
  for (const s of [-1, 1]) k.add(sheet((u, v) => [s * (.012 + .03 * v) + (u - .5) * .026, -.03 - .066 * v + (v > .99 ? .014 * abs(u * 2 - 1) - .014 : 0), .002 + .005 * sin(v * 5 + s)], 4, 6, .0025), { c: s < 0 ? "#d8304f" : "#ff8fb8", r: .7 });
  k.add(plate(starShape(.037, .0175), .011, .003), { c: "#ffc94f", r: .22, m: .85 }, 0, 0, .013); k.add(ball(.009, 12, 8), { c: "#ff4f8f", r: .15 }, 0, 0, .021);
  k.add(limb([0, .03, -.004], [0, .072, -.008], .0065, .009, 3, 10), OR); k.add(sculpt(new THREE.SphereGeometry(1, 20, 14), p => { const a = Math.atan2(p.z, p.x), h = (p.y + 1) / 2, w = 1 + .13 * sin(a * 9 + p.y * 7) * (1 - p.y * p.y); p.set(p.x * .03 * w * (.75 + .5 * h), h * .15, p.z * .026 * w * (.75 + .5 * h) - .04 * h * h * h); }), { c: fade("y", .07, .22, "#ff5f9e", "#ff86b6", "#ffd0e2"), r: .85 }, 0, .07, -.008);
}
/** Branche d'embouchure de Major Hélicon : de sa bouche au premier tour de son propre tube. */
function fanEmbouchure(k) {
  const or = { c: "#ffc64c", r: .18, m: .66 };
  k.add(tube([[0, .235, .165], [-.006, .205, .213], [-.03, .11, .25], [-.066, -.01, .243], [-.086, -.09, .213], [-.09, -.13, .18]], .0105, { seg: 40, rad: 10 }), or); k.add(ring(.0125, .0035, 16, 6), { c: "#ffe9b8", r: .15, m: .95 }, -.066, -.01, .243, 1.3, .4, 0);
  k.add(lathe([[.007, -.006], [.02, -.002], [.021, .008], [.012, .03], [.011, .06]], 18), { c: "#ffe9b8", r: .15, m: .95 }, 0, .245, .148, 2.2, .1, 0);
}
function fanTrompette(k) { // embouchure à l'origine, pavillon vers l'avant
  const or = { c: "#ffc64c", r: .16, m: .66 };
  k.add(lathe([[.006, -.004], [.0155, 0], [.0165, .006], [.007, .022], [.0065, .05]], 18), { c: "#ffe9b8", r: .15, m: .95 }, 0, 0, 0, PI / 2);
  k.add(tube([[.016, 0, .03], [.016, 0, .32], [.016, -.004, .355], [.016, -.036, .375], [.016, -.068, .355], [.016, -.072, .32], [.016, -.072, .2]], .0072, { seg: 60, rad: 10 }), or);
  k.add(tube([[-.014, -.072, .27], [-.014, -.072, .11], [-.014, -.066, .078], [-.014, -.036, .06], [-.014, -.006, .078], [-.014, 0, .11], [-.014, 0, .3]], .0078, { seg: 60, rad: 10 }), or);
  k.add(lathe([[.0078, 0], [.0085, .06], [.012, .12], [.022, .17], [.045, .21], [.088, .235], [.0925, .2385], [.088, .241]], 40, 40), or, -.014, 0, .29, PI / 2); k.add(lathe([[.0865, .2405], [.043, .216], [.02, .176], [0, .13]], 36, 24), { c: "#ff7fae", r: .35 }, -.014, 0, .29, PI / 2);
  for (let i = 0; i < 3; i++) { const z = .2 + i * .034; k.add(cyl(.0138, .0138, .098, 18), or, 0, -.042, z); k.add(ring(.0142, .0026, 18, 6), { c: "#ffe9b8", r: .2, m: .9 }, 0, .004, z, PI / 2); k.add(cyl(.0045, .0045, .024, 8), or, 0, .018, z); k.add(cyl(.0115, .0115, .006, 16), { c: "#ffe3ee", r: .2 }, 0, .032, z); k.add(cyl(.009, .012, .012, 14), or, 0, -.096, z); }
  for (const z of [.13, .3]) k.add(limb([.016, 0, z], [-.014, -.004, z], .0035, .0035, 2, 6), or);
}
function fanSouba(k, cran) { // l'anneau passe sur l'épaule gauche et sous le bras droit, le pavillon s'ouvre derrière et au-dessus de la coiffure (un cran = 7 cm)
  const y0 = .67 + .07 * cran, z0 = -.63;
  const or = { c: "#ffc64c", r: .18, m: .66 }, P = []; for (let i = 0; i <= 24; i++) { const a = PI * (.4 - i / 24 * 2.88), s = sin(a), e = 1 + .07 * i / 24; P.push([-.31 * s * e, -.13 - .23 * s + .045 * i / 24, .325 * cos(a) * e + .02]); }
  k.add(tube([[0, .235, .165], [-.012, .205, .215], [-.08, .09, .3], [-.19, -.08, .28], [-.27, -.26, .2], ...P, [.33, .24, -.24], [.29, .42, -.49], [.21, y0 - .01, z0]], t => .012 + .027 * t * t, { seg: 120, rad: 10 }), or);
  k.add(lathe([[.007, -.006], [.02, -.002], [.021, .008], [.012, .03], [.011, .06]], 18), { c: "#ffe9b8", r: .15, m: .95 }, 0, .245, .148, 2.2, .1, 0);
  k.at(.21, y0, z0, 0, 0, 0, 1, k => { k.add(tube([[0, -.02, 0], [-.015, .07, .005], [-.03, .115, .05], [-.032, .12, .11]], t => .039 + .012 * t, { seg: 24, rad: 16 }), or); k.add(lathe([[.05, 0], [.056, .04], [.078, .1], [.13, .16], [.225, .205], [.292, .215], [.3, .221], [.292, .227]], 48, 26), or, -.032, .12, .09, PI / 2); k.add(lathe([[.29, .226], [.222, .212], [.125, .168], [.07, .108], [0, .05]], 48, 18), { c: "#ff7fae", r: .38 }, -.032, .12, .09, PI / 2); k.add(plate(starShape(.05, .024), .012, .003), { c: "#ffe27a", r: .3, m: .6 }, -.032, .12, .16); });
  for (let i = 0; i < 3; i++) { const x = -.145 + i * .036; k.add(cyl(.0165, .0165, .13, 18), or, x, -.21, .4, .25); k.add(cyl(.0135, .0135, .007, 16), { c: "#ffe3ee", r: .2 }, x, -.115, .424, .25); k.add(ring(.017, .003, 18, 6), { c: "#ffe9b8", r: .2, m: .9 }, x, -.15, .415, PI / 2 + .25); }
  k.add(tube([[-.17, -.25, .36], [-.12, -.29, .4], [-.06, -.28, .4], [-.03, -.2, .36]], .012, { seg: 24, rad: 10 }), or);
}
function fanCymbale(k) { // axe vertical : le dessus est tourné vers l'extérieur
  k.add(lathe([[0, .036], [.04, .022], [.055, .012], [.12, .005], [.198, -.004], [.2, -.0025], [.198, 0], [.12, .01], [.055, .017], [.042, .028], [.02, .041], [0, .043]], 56), { c: (p, o) => o.set("#ffd25e").multiplyScalar(.88 + .12 * cos(hypot(p.x, p.z) * 420)), r: .2, m: .45 });
  k.add(ring(.017, .0055, 20, 8), { c: "#ff5f9e", r: .7 }, 0, .05, 0, 0, 0, 0, [1.4, 1, 1]); for (const s of [-1, 1]) k.add(sculpt(new THREE.IcosahedronGeometry(.021, 2), p => p.multiplyScalar(1 + .12 * sin(p.x * 420) * sin(p.y * 420) * sin(p.z * 420 + 1))), { c: "#ff8fb8", r: .95 }, s * .03, .056, .012);
}
function fanLyre(k) {
  for (const s of [-1, 1]) { k.add(tube([[s * .03, -.45, 0], [s * .13, -.41, 0], [s * .195, -.3, 0], [s * .175, -.12, 0], [s * .125, .04, 0], [s * .13, .12, 0], [s * .175, .15, 0], [s * .2, .11, 0], [s * .175, .085, 0]], t => .0135 - .004 * t, { seg: 60, rad: 10 }), OR); k.add(ball(.017, 12, 8), OR, s * .174, .087, 0); k.add(limb([s * .15, -.385, -.006], [s * .09, .05, -.006], .006, .006, 3, 8), { c: "#fff3df", r: .4 }); }
  k.add(limb([-.13, .09, 0], [.13, .09, 0], .0085, .0085, 3, 10), OR); k.add(plate(starShape(.05, .024), .018, .004), { c: "#ff5f9e", r: .35 }, 0, .135, 0); k.add(limb([0, -.45, 0], [0, -.54, -.03], .015, .012, 3, 10), { c: "#7a2136", r: .5 }); k.add(rbox(.1, .05, .03, .01), { c: "#7a2136", r: .6 }, 0, -.44, -.02);
  const L = ["#ff7fae", "#ff9d7a", "#ffbf5a", "#ffe27a", "#a9e6a0", "#6fded6", "#8fb8ff", "#c39bff"]; for (let i = 0; i < LAMES; i++) { const w = .29 - i * .017; k.add(rbox(w, .036, .013, .005), { c: L[i], r: .18, m: .12 }, 0, lameY(i), .008); for (const s of [-1, 1]) k.add(ball(.0055, 8, 6), OR, s * w * .4, lameY(i), .017); }
}
function fanNote(k) { // 144 triangles : elle fait quinze centimètres et se répète huit fois
  const or = { c: "#ffd257", r: .22, m: .55, e: "#ffb020", k: .3 }; for (const x of [0, .5]) { k.add(ball(1, 7, 5), or, x - .25, -.32, 0, 0, 0, .4, [.21, .155, .12]); k.add(cyl(.034, .034, .74, 5, true), or, x - .075, .07, 0); }
  k.add(plate([[-.105, .34], [.455, .24], [.455, .42], [-.105, .5]], .08, 0), or, 0, .02, 0);
}
/** Ce que les amis apportent à la fanfare, plus l'appareil du photographe du Tapis rose : une pièce à sculpter par temps libre (warmup.js). */
export const D_AVANCE = [() => model("ea_trompette", fanTrompette, 0), () => model("ea_souba0", k => fanSouba(k, 0), 0), () => model("ea_cymbale", fanCymbale, 0), () => model("ea_lyre", fanLyre, 0), () => model("ea_appareil", defAppareil, 0)];
/** Hauteur du pavillon : assez de crans pour passer au-dessus de la coiffure. */
const cranSouba = m => max(0, min(9, Math.ceil((m.haut - 1.84) / .07)));
/** Saut du shako : lancé par le premier coup sec, il retombe droit sur la tête. */
const shakoVol = (t, lob) => { const u = (t - 8.02) / .62; return u > 0 && u < 1 ? (lob ? .85 : 2) * u * (1 - u) : 0; };

// ============================== 2. Boîte à rythmes ==============================
const PT = .55, PB = .53, PAS = .088, PENTE = .34, HAUT_P = 1.03, tp = q => PT + q * PB, RANGS = [0xff5f9a, 0xff9a3d, 0xffd94f, 0x2fd8d0];
/** La partition : [temps, rangée, colonne, main]. Une frappe sans main est une boucle : le pad se rejoue tout seul, une fois le rythme posé. */
const PADS = [[0, 0, 0, "R"], [2, 0, 0, "R"], [3.5, 0, 0, "R"], [4, 0, 0, "R"], [5, 0, 3, "L"], [6, 0, 0, "R"], [7, 0, 3, "L"], [7.5, 0, 0, "R"],
  [8, 0, 0], [8, 2, 1, "R"], [8.5, 2, 2, "L"], [9, 0, 3], [9, 2, 0, "R"], [9.5, 2, 3, "L"], [10, 0, 0], [10, 2, 1, "R"], [10.5, 2, 2, "L"], [11, 0, 3], [11, 2, 0, "R"], [11.25, 2, 3, "L"], [11.5, 0, 0], [11.5, 2, 1, "R"], [11.75, 2, 2, "L"],
  [12, 0, 0], [12, 3, 0, "R"], [12, 2, 1], [12.5, 1, 2, "L"], [12.5, 2, 2], [12.75, 3, 1, "R"], [13, 0, 3], [13, 2, 0], [13.25, 1, 3, "L"], [13.5, 3, 2, "R"], [13.5, 2, 3], [14, 0, 0], [14, 3, 0, "R"], [14, 1, 2, "L"], [14.5, 3, 1, "R"], [14.5, 1, 3, "L"], [14.5, 2, 2]];
const VAGUE_P = 15, FIN_P = tp(16);
/** Une grille par rang : le deuxième joueur frappe une rangée plus haut, et ainsi de suite. */
const GRILLES = [0, 1, 2, 3].map(r => { const L = PADS.map(([q, l, k, m]) => ({ t: tp(q), l: (l + r) % 4, k, m })), n = Array.from({ length: 16 }, (_, i) => L.filter(h => h.l * 4 + h.k === i).map(h => h.t)); return { L, n, R: L.filter(h => h.m === "R"), G: L.filter(h => h.m === "L"), tR: L.filter(h => h.m === "R").map(h => h.t), tG: L.filter(h => h.m === "L").map(h => h.t), vif: L.filter(h => h.m) }; });
const padX = k => (k - 1.5) * PAS, padZ = l => (l - 1.5) * PAS - .045, boiteZ = m => max(.47, m.ventre + .35);
/** Point du dessus de la boîte, dans le repère du personnage. */
const surBoite = (x, z, h, z0) => [x, HAUT_P + (.034 + h) * cos(PENTE) + z * sin(PENTE), z0 + z * cos(PENTE) - (.034 + h) * sin(PENTE)];
/** Bout de l'index posé en q : place de la main (mesurée sur les vraies mains du jeu). */
const DOIGT = [0, -.64, .77], main = (q, s, haut) => [q[0] + s * .017, q[1] + .0605 + haut, q[2] - .102 - haut * .25];
const doigt = (t, L, T, s, z0) => { let i = 0; while (i < L.length && L[i].t <= t) i++; const a = L[max(0, i - 1)], b = L[min(L.length - 1, i)], k = b.t > a.t ? ease((t - a.t) / (b.t - a.t)) : 1; return main(surBoite(lerp(padX(a.k), padX(b.k), k), lerp(padZ(a.l), padZ(b.l), k), .008, z0), s, .125 * elan(t, T, .52, .13)); };

function padBoite(k) {
  k.add(rbox(.43, .052, .49, .022), CREME, 0, 0, 0); k.add(rbox(.436, .012, .496, .006), { c: "#ff7fae", r: .4 }, 0, -.004, 0); k.add(bloc(.372, .006, .366, .003), { c: "#5a2a55", r: .6 }, 0, .0245, -.045);
  for (const s of [-1, 1]) { k.add(tube([[s * .219, .01, -.12], [s * .25, .02, -.09], [s * .25, .02, .09], [s * .219, .01, .12]], .009, { seg: 14, rad: 7 }), OR); for (const z of [-.21, .21]) k.add(ball(.0095, 8, 6), OR, s * .19, .026, z); }
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .07 - .03; k.add(cyl(.019, .0215, .02, 20), { c: ["#ff5f9a", "#ff9a3d", "#ffd94f", "#2fd8d0"][i], r: .3 }, x, .036, .185); k.add(new THREE.BoxGeometry(.004, .003, .015), { c: "#fff6ea" }, x + .003, .047, .191, 0, .5 * i - .6); k.add(ring(.0215, .003, 18, 5), OR, x, .028, .185, PI / 2); }
  k.add(bloc(.075, .006, .03, .003), { c: "#5a2a55", r: .5 }, .14, .0265, .185); k.add(bloc(.014, .016, .026, .004), { c: "#fff6ea", r: .3 }, .155, .035, .185);
  // petit nuage qui porte la boîte
  for (const [x, y, z, r] of [[0, -.075, 0, .1], [-.11, -.06, .03, .08], [.11, -.06, .03, .08], [-.05, -.06, -.11, .078], [.06, -.06, -.11, .076], [.03, -.06, .13, .08], [-.06, -.062, .13, .074], [-.17, -.045, -.05, .052], [.17, -.045, -.05, .052]]) k.add(ball(r, 14, 9), { c: fade("y", -.17, 0, "#ff9cc8", "#ffe3f0", "#ffffff"), r: 1 }, x, y, z);
  // écran tourné vers le public : la forme d'onde défile
  k.add(rbox(.33, .105, .022, .01), { c: "#5a2a55", r: .35 }, 0, .035, .25, -PENTE); k.print(new THREE.PlaneGeometry(.305, .082), { w: 256, h: 64, glow: 1.15, r: .3, draw: (g, w, h) => { g.fillStyle = "#2a1038"; g.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { const a = h * .42 * (.25 + .75 * abs(sin(i * TAU / 32) * cos(i * TAU / 16 + .6))); g.fillStyle = ["#ff7fb2", "#ffb066", "#ffe98a", "#6ff0e6"][i >> 3]; g.fillRect(i * 8 + 1.5, h / 2 - a, 5, a * 2); } }, tick: (t, x) => { x.offset.x = t * .35 % 1; } }, 0, .035, .2625, -PENTE);
}

/** Colonne de lumière : six pastilles empilées, comme un indicateur de niveau. */
function padVu(k) { for (let i = 0; i < 6; i++) k.add(new THREE.BoxGeometry(.066, .115, .066), "#ffffff", 0, (i + .5) / 6, 0); }

// ============================== 3. Contre-ut ==============================
const BRIS = 4.6, TABLE = [-.7, 0, .5], H_TABLE = .8, NOTES = [[1.05, 60], [1.55, 64], [2, 67], [2.45, 72], [2.88, 76], [3.28, 79], [3.68, 84]], ROSE = [5.7, 6.2];
const monte = t => { let k = 0; NOTES.forEach(([a], i) => k += seg(t, a - .06, a + .24) / NOTES.length); return k; };

/** Le guéridon a trois pattes : sa hauteur sur un sol peint. */
const patte = (c, x, z) => { const H = [0, 1, 2].map(i => solSous(c, x + .21 * sin(i * TAU / 3 + .5), z + .21 * cos(i * TAU / 3 + .5), .02)); return cale(max(...H), min(...H)); };
function utGueridon(k) {
  const veine = (p, o) => { const v = sin(p.x * 21 + 3 * sin(p.z * 13) + 1.6 * sin(p.x * 47 + p.z * 31)); return o.set("#ff9dbf").lerp(CLAIR, .1 + .75 * max(0, v) ** 2).lerp(FONCE, .5 * max(0, 1 - abs(v + .35) * 5)); };
  k.add(lathe([[0, .752], [.2, .752], [.232, .757], [.24, .768], [.236, .78], [.222, .7865], [.18, .7875], [.12, .788], [.06, .788], [0, .788]], 44, 16), { c: veine, r: .16 }); k.add(ring(.238, .0085, 44, 8), OR, 0, .767, 0, PI / 2); k.add(lathe([[0, .72], [.05, .722], [.17, .744], [.2, .753]], 28), OR);
  k.add(lathe([[.03, .16], [.052, .19], [.03, .225], [.018, .27], [.022, .36], [.036, .43], [.022, .49], [.017, .58], [.024, .64], [.05, .672], [.03, .7], [.055, .725]], 20, 34), OR); k.add(ball(.04, 16, 10), { c: "#ff8fb8", r: .2 }, 0, .43, 0, 0, 0, 0, [1.05, .8, 1.05]);
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .5, P = (r, y) => [sin(a) * r, y, cos(a) * r]; k.add(tube([P(.02, .2), P(.07, .215), P(.13, .15), P(.17, .06), P(.215, .026), P(.235, .045), P(.222, .062)], t => .0165 - .007 * t, { seg: 22, rad: 8 }), OR); k.add(ball(.018, 10, 7), OR, ...P(.21, .018)); }
}
const CLAIR = new THREE.Color("#fff1f5"), FONCE = new THREE.Color("#c95f8d");
/** Verre taillé : dix facettes franches, un fond de sirop rose. */
const facettes = (pts, n = 10) => { const g = lathe(pts, n).toNonIndexed(); g.computeVertexNormals(); return g; };
const GLACE = { r: .06, m: .22, e: "#5fb8ff", k: .06 };
function utPied(k, casse = true) { k.add(facettes([[.07, 0], [.071, .004], [.05, .012], [.018, .02], [.0095, .035], [.0085, .085], [.016, .1], [.0085, .115], [.011, .142]], 10), { c: fade("y", 0, .14, "#cfefff", "#7cc4ee", "#d8f2ff"), ...GLACE }); if (casse) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, h = .02 + .035 * seed(i + 2); k.add(new THREE.ConeGeometry(.0135, h, 3), { c: "#d6f1ff", ...GLACE }, sin(a) * .012, .142 + h * .35, cos(a) * .012, .25 * cos(a), a, -.25 * sin(a)); } }
function utVerre(k) {
  utPied(k, false); k.add(facettes([[.011, .14], [.034, .152], [.062, .185], [.077, .23], [.0775, .27], [.071, .312]], 10), { c: fade("y", .14, .32, "#f0367c", "#ff4f90", "#ff7fb0", "#bfe6fb", "#e6f8ff"), ...GLACE });
  k.add(facettes([[.071, .312], [.0675, .312], [.073, .268]], 10), { c: "#f7fdff", ...GLACE }); k.add(new THREE.CircleGeometry(.0735, 20).rotateX(-PI / 2), { c: "#ff5f9e", r: .12 }, 0, .262, 0); k.add(ring(.0695, .0022, 40, 6), { c: "#ffffff", ...GLACE }, 0, .312, 0, PI / 2);
}
function utEclat(k) { const g = new THREE.TetrahedronGeometry(1); g.scale(.55, 1, .16); k.add(g, { c: "#ffffff", r: .05, m: .3, e: "#9fdcff", k: .25 }); }
function utRose(k) { // tige vers le bas, la main la tient à l'origine
  k.add(tube([[0, .16, 0], [.006, .06, .004], [-.004, -.05, 0], [.004, -.13, .003]], .0062, { seg: 14, rad: 7 }), { c: "#3f9a5c", r: .6 }); for (const [y, a] of [[.06, .4], [-.01, 2.9]]) k.add(sheet((u, v) => { const w = sin(v * PI) ** .8 * .024 * (1 - .25 * v); return [(u - .5) * 2 * w, .012 * sin(v * PI) - .004 * abs(u - .5), .012 + v * .085]; }, 4, 7, .002), { c: "#4fb56e", r: .55 }, 0, y, 0, -.55, a, 0);
  k.add(lathe([[.006, .15], [.018, .158], [.02, .17], [.01, .18]], 14), { c: "#4fb56e", r: .6 });
  const P = (n, r, h, ouvre, a0, c) => { for (let i = 0; i < n; i++) k.add(sheet((u, v) => { const a = (u - .5) * (TAU / n) * 1.45, q = r * (.35 + .65 * sin(min(1, v * 1.25) * PI / 2)) + ouvre * v * v * v, y = h * v - ouvre * .55 * v ** 6 * (1 - .4 * abs(u - .5)); return [sin(a) * q, y - .01 * abs(u - .5) ** 2 * 4 * v, cos(a) * q]; }, 6, 6, .0022), { c, r: .62 }, 0, .165, 0, 0, a0 + i * TAU / n, 0); };
  P(5, .042, .062, .022, 0, fade("y", .165, .235, "#a80f3a", "#e8295c", "#ff5c86")); P(4, .032, .07, .011, .5, fade("y", .165, .24, "#a80f3a", "#dd2052", "#fb4a78")); P(3, .02, .076, .004, .2, fade("y", .165, .245, "#8f0c30", "#cf1a49", "#f03e6c")); k.add(ball(.013, 12, 10), { c: "#a80f3a", r: .7 }, 0, .226, 0);
}
function utPetale(k) { k.add(sheet((u, v) => { const w = sin(PI * min(1, v * .9 + .08)) ** .7 * .5; return [(u - .5) * 2 * w, .22 * (4 * (u - .5) ** 2 + v * v), v - .5]; }, 4, 4, .02), { c: "#f0436f", r: .7 }); }

// ============================== 4. Tapis rose ==============================
const VT = .9, Z0 = -1.25, Z1 = 1.45, T_DEB = .72, T_ARR = 3.92, FLASHS = [[4.2, -1.02, 1.5, .5], [4.42, 1, 1.25, .6], [4.7, 1.08, 1.72, .4], [4.93, -1.05, 1.22, .55], [5.17, .98, 1.4, .3], [5.42, -1.04, 1.62, -.2], [5.65, 1.05, 1.3, -.4], [5.88, -1, 1.35, -.5], [6.11, 1, 1.7, -.4]], ECLAIR = .32;
/** Chemin parcouru sur le tapis : le tapis et les pieds lisent la même valeur, rien ne glisse. */
const chemin = t => { const r = .16, u = t - T_DEB, f = t - T_ARR; if (u <= 0) return 0; if (u < r) return VT * u * u / (2 * r); if (f <= 0) return VT * (u - r / 2); const g = min(f, r); return VT * (T_ARR - T_DEB - r / 2 + g - g * g / (2 * r)); };
/** Un pied de défilé. d : chemin parcouru, s : côté. Attaque du talon, appui qui recule avec le tapis, poussée de la pointe, retour en contournant l'autre jambe. */
const piedDefile = (d, s) => {
  const u = fract(d / (VT * .8) + (s > 0 ? .5 : 0)), pose = u < .6, k = (u - .6) / .4, a = pose ? .62 * seg(u, .36, .6) - .2 * (1 - seg(u, 0, .09)) : lerp(.62, -.2, seg(k, .15, .95)), h = pose ? 0 : .06 * sin(k * PI), z = pose ? .205 - VT * .8 * u : lerp(.205 - VT * .48, .205, ease(k));
  const q = max(0, a); return { a, p: [s * .012 + s * .075 * (pose ? 0 : sin(k * PI)), (a > 0 ? pointe(a) : .126) + h, z + .168 - .198 * cos(.553 + q) + .02] };
};
/** Tour complet en deux temps : de trois quarts dos à 5,68 s, de face à 6,75 s. */
const DOS = .91 * PI, tourne = t => DOS * seg(t, 5.16, 5.68) + (TAU - DOS) * seg(t, 6.2, 6.72);
/** Les deux petits sauts quand le rouleau passe sous les pieds. */
const saut = (t, a, b) => { const u = (t - a) / (b - a); return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; };
/** Après la marche, chaque pied change de place en se levant : [début, fin, x, z, angle]. Pose 1 : poids à droite. Pose 2 : poids à gauche. */
const PAS_D = [[4, 4.16, -.075, -.03, 0], [4.6, 4.76, -.16, .13, 0], [5.18, 5.42, -.1, .08, DOS], [6.22, 6.46, -.1, 0, TAU], [6.74, 6.92, -.1, .13, TAU]], PAS_G = [[4.06, 4.22, .17, .13, 0], [4.5, 4.66, .085, -.03, 0], [5.38, 5.64, .1, -.02, DOS], [6.44, 6.72, .1, 0, TAU]];
/** Doigt du photographe : 1 à l'instant d'un flash, 0 entre deux. */
const declic = t => { let k = 0; for (const F of FLASHS) k = max(k, bump(t - F[0] - .02, .05)); return k; };
const T_ROULE = 7.22, roule = t => Z0 + .12 + (Z1 - Z0 - .12) * (seg(t, .06, .74) - seg(t, T_ROULE, 7.86));

/** Flash d'appareil photo : cœur blanc, liseré d'or puis de rose. Le contour se lit sur un ciel clair, le blanc sur un fond sombre. */
ajouteEffets({ dessins: { ea_flash(g) {
  const etoile = (L, creux, col, tourne) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + tourne, b = a + PI / 8, r = i % 2 ? L * .47 : L; g.quadraticCurveTo(cos(a - PI / 8) * creux, sin(a - PI / 8) * creux, cos(a) * r, sin(a) * r); if (i === 7) g.quadraticCurveTo(cos(b) * creux, sin(b) * creux, cos(tourne) * L, sin(tourne) * L); } g.fill(); };
  etoile(63, 14.5, "#ff4a94", 0); etoile(54, 11, "#ffcf4a", 0); etoile(45, 8, "#ffffff", 0); g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill();
} } });
/** Motif du tapis, un carré de 86 cm : velours rose, étoiles ton sur ton, liseré d'or rayé qui donne la vitesse. */
function tapisTexture() {
  const n = 256, cv = document.createElement("canvas"); cv.width = cv.height = n; const x = cv.getContext("2d"); x.fillStyle = "#ff6fa6"; x.fillRect(0, 0, n, n); x.fillStyle = "#ff93bd";
  const etoile = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, q = i % 2 ? r * .48 : r; x.lineTo(cx + cos(a) * q, cy + sin(a) * q); } x.fill(); }; for (const [a, b, r] of [[90, 64, 17], [166, 64, 17], [128, 128, 23], [90, 192, 17], [166, 192, 17], [128, 0, 23], [128, 256, 23]]) etoile(a, b, r);
  for (const s of [0, 1]) { const e = s ? n - 34 : 0; x.fillStyle = "#ffcb57"; x.fillRect(e, 0, 34, n); x.fillStyle = "#e08f1f"; for (let y = -64; y < n; y += 64) { x.beginPath(); if (s) { x.moveTo(e, y + 34); x.lineTo(e + 34, y); x.lineTo(e + 34, y + 32); x.lineTo(e, y + 66); } else { x.moveTo(0, y); x.lineTo(34, y + 34); x.lineTo(34, y + 66); x.lineTo(0, y + 32); } x.fill(); } x.fillStyle = "#c98a1e"; x.fillRect(s ? e - 3 : 34, 0, 3, n); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const DX = 8, DZ = 20, DW = DX + 5;
/** Triangles du tapis drapé : le dessus, puis la tranche droite et la tranche gauche. */
const DRAP = (() => { const L = []; for (let j = 0; j < DZ; j++) for (let i = 0; i < DW; i++) { const k = j * DW + i; if (i < DX || i === DX + 3) L.push(k, k + DW, k + 1, k + 1, k + DW, k + DW + 1); else if (i === DX + 1) L.push(k, k + 1, k + DW, k + 1, k + DW + 1, k + DW); } return new Uint16Array(L); })();
/** La toile posée sur un relief R : une grille qui passe toujours au-dessus de ce qui dépasse, et deux tranches dorées. jusqua(L) la déroule sur L mètres. */
function drapTapis(R) {
  const n = DW * (DZ + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), g = new THREE.BufferGeometry(), H = R.coins, dx = .86 / DX, dz = (Z1 - Z0) / DZ; let fait = 0;
  for (let j = 0, k = 0; j <= DZ; j++) for (let i = 0; i < DW; i++, k++) {
    const s = i > DX, m = j * (DX + 1) + i; pos[k * 3] = s ? i < DX + 3 ? -.43 : .43 : i * dx - .43; uv[k * 2] = s ? i < DX + 3 ? .01 : .99 : i / DX; if (s) { nor[k * 3] = i < DX + 3 ? -1 : 1; continue; }
    const a = (H[i ? m - 1 : m] - H[i < DX ? m + 1 : m]) / (2 * dx), b = (H[j ? m - DX - 1 : m] - H[j < DZ ? m + DX + 1 : m]) / (2 * dz), l = sqrt(a * a + b * b + 1); nor[k * 3] = a / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = b / l;
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(DRAP.slice(), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .05, (Z0 + Z1) / 2), 1.6);
  g.userData.jusqua = L => {
    if (L === fait) return; fait = L;
    for (let j = 0, k = 0; j <= DZ; j++) {
      const z = min(Z0 + j * dz, Z0 + L), v = (Z0 - z) / .86, q = min(DZ - 1, floor((z - Z0) / dz + 1e-6)), f = (z - Z0) / dz - q, m = q * (DX + 1);
      for (let i = 0; i < DW; i++, k++) { const x = i > DX ? i < DX + 3 ? 0 : DX : i; pos[k * 3 + 1] = H[m + x] * (1 - f) + H[m + x + DX + 1] * f + (i === DX + 2 || i === DX + 4 ? .001 : .015); pos[k * 3 + 2] = z; uv[k * 2 + 1] = v; }
    }
    g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true;
  };
  return g;
}
/** Une flaque de lumière s'ajoute à tout ce qui est dessous : une toile à cheval, dessous d'un côté et dessus de l'autre, serait coupée en deux tons. Une fois la toile
 *  dessinée, on la repasse sans couleur, juste assez près de l'œil pour passer devant une flaque haute de h, à la même place à l'écran : la flaque ne la touche plus. */
function abrite(toile, h) {
  const m = new THREE.Mesh(toile.geometry, toile.material.clone()); m.material.colorWrite = false; m.receiveShadow = true; m.renderOrder = 9; toile.add(m);
  m.onBeforeRender = (r, s, cam) => {
    const e = m.matrixWorld.copy(toile.matrixWorld).elements, o = cam.matrixWorld.elements, x = o[12] - e[12], y = o[13] - e[13], z = o[14] - e[14], d = h - .007 + .004 * sqrt(x * x + y * y + z * z), k = 1 - d / max(y, 3 * d);
    for (let i = 0; i < 12; i++) if (i % 4 < 3) e[i] *= k; for (let i = 0; i < 3; i++) e[12 + i] = o[12 + i] + (e[12 + i] - o[12 + i]) * k;
  }; return m;
}
function defRouleau(k) { // rayon 1, axe en travers du tapis : la spirale se voit aux deux bouts
  k.at(0, 0, 0, 0, 0, PI / 2, 1, k => { k.add(cyl(1, 1, .63, 40, true), { c: "#ff6fa6", r: .9 }); for (const s of [-1, 1]) k.add(cyl(1, 1, .115, 40, true), { c: "#ffcb57", r: .75 }, 0, s * .3725, 0);
    for (const s of [-1, 1]) { k.add(new THREE.CircleGeometry(1, 40).rotateX(-s * PI / 2), { c: "#ffb3cf", r: .9 }, 0, s * .43, 0); const P = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU * 2.6, r = .2 + .72 * i / 60; P.push([cos(a) * r, s * .43, sin(a) * r]); } k.add(tube(P, .045, { seg: 90, rad: 6 }), { c: "#e8447f", r: .8 }); k.add(ball(.16, 14, 10), OR, 0, s * .43, 0, 0, 0, 0, [1, .12, 1]); } });
}
function defPoteau(k) {
  k.add(lathe([[0, 0], [.108, 0], [.112, .008], [.106, .018], [.07, .03], [.03, .042], [.016, .06], [.0145, .3], [.0145, .74], [.022, .752], [.03, .775], [.022, .8], [.016, .815], [.022, .83]], 30), OR); k.add(ball(.034, 20, 14), OR, 0, .862, 0); k.add(ring(.029, .006, 24, 8), { c: "#ff6fa6", r: .4 }, 0, .775, 0, PI / 2);
}
function defCordon(k) { // du poteau arrière (z = 0) au poteau avant (z = 1)
  const P = Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [0, .775 - .26 * 4 * u * (1 - u), .03 + u * 1.24]; }); k.add(tube(P, .017, { seg: 40, rad: 10 }), { c: "#d62b63", r: .85 }); for (const i of [0, 10]) k.add(lathe([[0, -.03], [.02, -.028], [.024, 0], [.019, .03], [0, .034]], 16), OR, P[i][0], P[i][1] - .012, P[i][2] + (i ? -.02 : .02), i ? -.9 : .9);
}
function defAppareil(k) { // l'objectif regarde vers +Z
  k.add(rbox(.17, .105, .065, .018), { c: "#ff7fb0", r: .35 }); k.add(rbox(.172, .042, .067, .008), { c: "#5a2350", r: .55 }, 0, -.012, 0); k.add(rbox(.062, .034, .05, .01), { c: "#fff3df", r: .4 }, 0, .062, 0); k.add(rbox(.048, .022, .006, .003), { c: "#ffffff", r: .1, e: "#fff3fa", k: .6 }, 0, .063, .026); k.add(cyl(.011, .011, .012, 14), OR, -.058, .056, 0);
  k.at(0, -.004, .03, PI / 2, 0, 0, 1, k => { k.add(lathe([[0, 0], [.044, 0], [.045, .012], [.04, .016], [.04, .042], [.043, .046], [.042, .054], [.034, .054], [.03, .036], [0, .034]], 32), { c: "#3b1836", r: .3 }); k.add(ring(.0425, .0035, 32, 8), OR, 0, .012, 0, PI / 2); k.add(new THREE.SphereGeometry(.034, 20, 8, 0, TAU, 0, PI * .42), { c: "#7fe3ff", r: .04, m: .5 }, 0, .02, 0); });
}

// ============================== Poses ==============================
/** Coude levé vers le dehors, dans le repère du corps (main derrière la tête). */
const COUDE_HAUT = new THREE.Vector3(7, 9, -1);
/** Poses : s1_x(t, V, w, bass, hit, c) { return { arms, hands, feet, … }; } */
export const POSES = {
  s1_fanfare(t, V, w, bass, hit, c) {
    const r = (c?.overlay?.rang || 0) % 5, m = c ? mesure(c) : REPOS, f = face(V, w), P = fanPas(t, FAN_HAUT[r]), marche = hump(t, .7, .95, 6.72, 6.9), tenue = hump(t, 6.75, 7.1, 7.72, 7.94), secs = max(exp(-depuis(t, FAN_SECS) * 9), 0), arme = hump(t, 7.74, 7.94, 7.98, 8.03) + .6 * hump(t, 8.12, 8.24, 8.27, 8.32), salut = hump(t, 8.68, 8.92, 9.18, 9.42), leve = hump(t, 8.55, 8.8, 9.2, 9.5), lache = 1 - seg(t, 8.52, 8.74), bas = seg(t, 8.5, 8.84);
    const cote = P.on * (floor(P.q) % 2 ? 1 : -1), pas = sin(P.u * PI) * P.on, bal = cos(P.q * PI / 2) * marche, regard = hump(t, 8.05, 8.16, 8.5, 8.64), recu = bump(t - 8.68, .06), tete = r === 1 ? .35 : r === 2 ? 0 : 1;
    const H = FAN_GESTES[r === 2 && c?.skin === "s1_helicon" ? 5 : r](t, m, tenue), k = w * lache; for (const s in H) H[s].k = k; if (salut > .001) { H.R = { at: "head", p: mix3([-.3, -.3, .25], [-.135, .135, .12], salut), f: [.62, .5, -.05], n: [.2, -.75, -.6], k: max(salut * w, 1e-3), curl: "flat" }; H.L.k = 0; }
    const pied = (s, x) => { const [h, a] = P[s], p = pivot(x, .015 + .5 * h, a, P.corps); return [p[0], .125 + h * w, p[2]]; }, o = droit({ arms: t > 8.5 ? { R: [f(lerp(-.6, lerp(-.24, -.75, leve), bas), lerp(-.75, lerp(-.95, -.2, leve), bas), lerp(.25, .3 * leve + .05, bas)), f(lerp(-.05, lerp(-.06, .3, leve), bas), lerp(.1, lerp(-.97, .8, leve), bas), lerp(.95, .2, bas))], L: [f(lerp(.6, .24, bas), lerp(-.75, -.95, bas), lerp(.25, .05, bas)), f(.06, lerp(.1, -.97, bas), lerp(.95, .16, bas))] } : COUDES(f), hands: H, fingers: { L: "loose", R: "flat" }, fingersK: w * (1 - lache),
      feet: { R: pied("R", -.105), L: pied("L", .105) }, feetW: w, flat: .16, toe: { R: P.R[0] * 1.7, L: P.L[0] * 1.7 }, spin: P.corps % TAU, yaw: P.corps % TAU,
      move: [0, .055 * w], bob: (.04 + .026 * pas * marche) * w, drop: (.004 + .035 * arme + .05 * secs + .04 * recu) * w, roll: (.045 * cote * pas * marche + (r === 2 ? .1 * bal : 0)) * w,
      spine: [(-.03 * marche - .3 * tenue + .12 * arme + .17 * secs + .1 * salut) * w, (.1 * cote * pas * marche + (r === 2 ? .12 * bal : 0)) * w], head: [(.05 * tete * pas * marche + (.16 * tenue - .1 * arme - .16 * secs) * tete + (r === 2 ? .12 : .42) * regard - .12 * recu) * w, (.1 * bal * tete) * w] }, w); return o;
  },
  s1_pads(t, V, w, bass, hit, c) {
    const m = c ? mesure(c) : REPOS, z0 = boiteZ(m), S = GRILLES[(c?.overlay?.rang || 0) % 4], f = face(V, w), q = (t - PT) / PB, u = fract(q), sur = seg(q, 3.6, 4.6) * (1 - seg(q, 14.6, 15)), fort = seg(q, 7.6, 8.6) * (1 - seg(q, 14.6, 15)), fou = seg(q, 11.6, 12.4) * (1 - seg(q, 14.6, 15));
    const hoche = (.5 + .5 * cos(u * TAU)) ** 1.6, bal = sin(q * PI / 2) , kick0 = exp(-depuis(t, S.n[((c?.overlay?.rang || 0) % 4) * 4]) * 8) * (1 - seg(q, 14.8, 15)), haut = hump(q, 14.55, 15.1, 15.55, 15.93), tape = seg(q, 15.6, 15.99), creux = seg(q, 15.7, 16) * (1 - seg(t, FIN_P + .05, FIN_P + .3)), fin = seg(t, FIN_P + .1, FIN_P + .34), entre = seg(t, .12, .4);
    const M = s => { // l'index frappe ; au dernier temps les deux mains montent, puis tombent à plat ; à la fin elles s'ouvrent
      const d = s < 0, L = d ? S.R : S.G, T = d ? S.tR : S.tG, tient = d ? 1 - seg(t, .3, .5) : 1 - seg(q, 4.2, 4.75), bord = [s * .25, HAUT_P + .05, z0 - .03], plat = main(surBoite(s * .085, -.05, .03, z0), s, 0), a = mix3(doigt(t, L, T, s, z0), bord, tient); plat[1] -= .03;
      const p = mix3(mix3(mix3(a, [s * .4, 1.83, .16], haut), plat, tape * (1 - haut)), [s * .43, 1.18, .3], fin), F = mix3(mix3(mix3(DOIGT, [-s * .35, .1, .9], tient), [s * .2, 1, .05], haut), [s * .7, .2, .7], fin), N0 = mix3(mix3(mix3([0, -.8, -.6], [-s, -.2, 0], tient), [0, 0, 1], haut), [0, .9, .3], fin);
      return { p, f: F, n: N0, k: w * entre, curl: q > 14.6 ? "flat" : tient > .5 ? "hold" : "point" }; };
    const tapeP = .028 * hoche * sur * (1 - fou), pas = s => .05 * fou * max(0, s * sin(q * PI)), bas = .035 * hoche * sur;
    return droit({ arms: COUDES(f), hands: { R: M(-1), L: M(1) }, feet: { R: [-.15, .125 + tapeP + pas(-1), -.02 + .02 * pas(-1)], L: [.15, .125 + pas(1), .05] }, feetW: w, flat: .3, toe: { R: tapeP * 7 + pas(-1) * 3, L: pas(1) * 3 },
      move: [(.03 * bal * fort) * w, .02 * w], bob: (.03 + .05 * haut) * w, drop: (.03 + .03 * kick0 + bas + .02 * fort + .15 * creux) * w, roll: (.055 * bal * fort) * w,
      spine: [(.05 + .06 * hoche * fort + .3 * creux - .12 * haut - .1 * fin) * w, (.09 * sin(q * PI) * fort) * w], head: [(-.16 * (1 - haut) * (1 - fin) - (.05 + .13 * sur) * hoche + .12 * haut - .05 * creux + .06 * fin) * w, (.1 * bal * fort + .04 * sin(t * 2) * (1 - fort)) * w] }, w);
  },
  s1_contreut(t, V, w, bass, hit, c) {
    const m = c ? mesure(c) : REPOS, f = face(V, w), K = monte(t), chante = hump(t, .98, 1.25, BRIS, BRIS + .08), toux = hump(t, .16, .4, .74, .98), kof = bump(t - .45, .045) + bump(t - .66, .045), coeur = hump(t, .72, 1.05, BRIS, BRIS + .13), choc = t > BRIS ? exp(-(t - BRIS) * 7) * seg(t, BRIS, BRIS + .05) : 0, gene = hump(t, BRIS + .02, BRIS + .2, 5.32, 5.62), table = hump(t, BRIS + .12, BRIS + .3, 4.98, 5.1) + hump(t, 5.2, 5.28, 5.36, 5.46), diva = seg(t, 5.5, 5.8), leve = hump(t, 5.6, 5.95, 6.24, 6.52), rev = hump(t, 6.45, 6.82, 7, 7.34), sommet = seg(t, 3.7, 4) * chante, vib = sin(t * 34) * (.004 + .006 * K) * chante, fin = 1 - seg(t, 7.16, 7.45), haut = .56 * K * chante;
    const bouche = presTete(c, -.005, -.022 - .012 * kof, m.bouche + .04), repos = [-.25, .98, .16], ouvert = [lerp(.2, .6, K), lerp(1.14, 1.6, K) + vib, lerp(.36, .14, K)], cueille = [-.36, 1.74, .3], poitrine = [-.07, 1.27 - .12 * rev, m.buste + .1 + .16 * rev];
    const surCoeur = [.02, 1.3 + .03 * K, m.buste + .085];
    let p = mix3(repos, bouche, toux), F = mix3([-.1, -.95, .3], [.55, .62, -.1], toux), n = mix3([1, 0, 0], [.35, -.1, -1], toux); p = mix3(p, surCoeur, coeur); F = mix3(F, [.85, .35, .05], coeur); n = mix3(n, [0, 0, -1], coeur);
    p = mix3(p, bouche, gene); F = mix3(F, [.8, .5, -.05], gene); n = mix3(n, [.1, 0, -1], gene); p = mix3(p, cueille, leve); F = mix3(F, [-.1, .75, .6], leve); n = mix3(n, [.75, -.2, .5], leve); const ap = seg(t, 6.24, 6.52); p = mix3(p, poitrine, ap); F = mix3(F, [.72, .5, .25], ap); n = mix3(n, [.35, 0, -1], ap);
    const large = [.62, 1.2, .1], L = mix3(mix3(mix3([.25, .98, .14], ouvert, chante), [.38, 1.3, .24], gene), large, rev);
    const pi = max(0, haut), y = pointe(pi), pas = seg(t, 6.42, 6.7) * (1 - seg(t, 7.1, 7.36)), arc = sin(PI * seg(t, 6.42, 6.7)) + sin(PI * seg(t, 7.1, 7.36));
    return droit({ arms: { R: [f(-.6, -.7, .3), f(-.1, .2, .9)], L: [f(.6, -.72, .3), f(.05, .1, .95)] }, hands: { R: { p, f: F, n, k: w * fin * seg(t, .1, .35), curl: ap > .3 || leve > .8 ? "hold" : t > .85 && t < 5.5 ? "flat" : t < 1 ? "fist" : "loose" }, L: { p: L, f: mix3(mix3(mix3([.1, -.95, .3], [.55, .3 + .15 * K, .7], chante), [.1, .9, .3], gene), [.85, -.05, .3], rev), n: mix3(mix3(mix3([-1, 0, 0], [-.15, 1, .15], chante), [-.3, 0, 1], gene), [0, .8, .4], rev), k: w * fin * max(chante, gene, rev, .001), curl: "flat" } },
      feet: { R: [lerp(-.115, .06, pas), y + .05 * arc, lerp(-.02, -.24, pas)], L: [.105, y, .04 + .03 * pas] }, feetW: w, flat: .32, toe: { R: pi + .5 * pas, L: pi }, move: [0, (.04 - .05 * choc - .05 * gene) * w],
      bob: (.03 + (y - .125) * .92 + .03 * choc) * w, drop: (.19 * rev + .03 * kof * toux) * w, roll: (.02 * sin(t * 2.6) * chante - .05 * rev) * w,
      spine: [(.02 + .14 * kof * toux - .3 * K * chante - .2 * choc - .06 * gene - .1 * diva * (1 - rev) + .66 * rev) * w, (.1 * K * chante - .12 * table + .12 * rev) * w], head: [(-.14 * kof * toux + (.1 + .3 * K) * chante + .12 * choc + .16 * diva * (1 - rev) + .22 * leve - .12 * rev) * w, (-.2 * chante * (1 - sommet) - .8 * table - .1 * leve + .1 * rev) * w] }, w);
  },
  s1_tapisrose(t, V, w, bass, hit, c) {
    const m = c ? mesure(c) : REPOS, f = face(V, w), rang = c?.overlay?.rang || 0;
    if (rang) { // photographe : un genou à terre, l'œil dans le viseur, puis le pouce levé
      const a = c.overlay.cible || 0, bas = hump(t, .1, .55, 6.5, 6.95), clic = declic(t), vis = hump(t, .2, .6, 6.2, 6.5), bravo = hump(t, 6.35, 6.65, 7.3, 7.7), H = s => ({ at: "head", p: [s * .088, .05, m.bouche + .075], f: [-s * .25, .72, .62], n: [-s, -.05, .1], k: w * vis, curl: "hold" });
      const pr = s => rot([s * (.13 + .04 * bas), .125 + (s < 0 ? .055 * bas : 0), s < 0 ? -.3 * bas : .2 * bas], a), h = { R: H(-1), L: H(1) }; if (bravo > .001) h.R = { at: "chest", p: [-.3, .1, .28], f: [.5, .12, .85], n: [.85, 0, -.35], k: w * bravo, curl: "thumb" };
      return droit({ arms: COUDES(f), hands: h, feet: { R: pr(-1), L: pr(1) }, feetW: w, flat: .2, toe: { R: .9 * bas, L: 0 }, yaw: a, spin: a, bob: .02 * w, drop: (.4 * bas + .012 * clic) * w, spine: [(.12 * bas - .02 * clic) * w, .1 * bas * w], head: [(.05 * bas - .03 * clic + .05 * bravo) * w, (.09 * bas + .08 * sin(t * 6) * bravo) * w] }, w);
    }
    const d = chemin(t), mar = seg(t, .6, .82) * (1 - seg(t, 3.95, 4.12)), ph = d / (VT * .8) * TAU, a = tourne(t), hop = .13 * saut(t, .34, .6) + .13 * saut(t, 7.4, 7.66), A1 = hump(t, 4, 4.17, 4.48, 4.68), A2 = hump(t, 4.48, 4.7, 5.12, 5.42), dos = hump(t, 5.18, 5.56, 6.2, 6.5), baiser = hump(t, 6.5, 6.78, 6.92, 7.02), souffle = hump(t, 6.9, 7.06, 7.24, 7.42), pose = max(A1, A2, dos), G = piedDefile(d, 1), D0 = piedDefile(d, -1);
    const pas = (p0, L) => { let x = p0[0], z = p0[2], r = 0, h = 0; for (const [q, e, X, Z, R] of L) { const k = seg(t, q, e); x = lerp(x, X, k); z = lerp(z, Z, k); r = lerp(r, R, k); h += .065 * sin(PI * min(1, max(0, (t - q) / (e - q)))); } const y = pivot(x, z, r, a); return [y[0], h, y[2]]; };
    const lib = seg(t, 4, 4.02), qd = pas(D0.p, PAS_D), qg = pas(G.p, PAS_G);
    const entree = seg(t, .34, .6), mel = (P, q, s) => { const z = [lerp(s * .1, P.p[0], entree), lerp(.125, P.p[1], entree), lerp(.02, P.p[2], entree)]; return lib ? [q[0], .125 + q[1] + hop, q[2]] : [z[0], z[1] + hop, z[2]]; };
    const bal = sin(ph + .35) * mar, sw = cos(ph) * mar, B = s => [f(s * (.2 + .05 * pose), -.96, .02 + .42 * s * sw), f(s * .06, -.93, .16 + .42 * s * sw + .16 * abs(sw))], taper = .012 * abs(sin(ph));
    if (A2 > .001 && c?.poles?.Left) c.poles.Left.lerp(COUDE_HAUT, A2);
    const hanche = { at: "chest", p: [-(m.taille + .012), -.265, .03], f: [.42, -.3, .85], n: [1, .1, -.3], k: w * max(A1, A2, dos * .999), curl: "flat" }, bouche = { at: "chest", p: mix3([-.03, .2, m.bouche + .03], [-.2, .17, .52], souffle), f: mix3([.35, .85, .1], [-.1, .35, .95], souffle), n: mix3([.1, .1, -1], [.1, .95, -.1], souffle), k: w * max(baiser, souffle), curl: "flat" };
    return droit({ arms: { R: B(-1), L: [f(lerp(.2, .75, max(A2, .6 * dos)), lerp(-.96, .1, A2), .02 + .42 * sw), f(lerp(.06, -.3, A2), lerp(-.93, .7, A2), .16 + .42 * sw + .16 * abs(sw))] }, hands: { R: max(baiser, souffle) > .001 ? bouche : hanche, L: { at: "head", p: [m.tour * .42, .1, -m.tour * .92 - .02], f: [-.9, .3, -.12], n: [.1, 0, 1], k: w * A2, curl: "loose" } }, fingers: { L: "flat", R: "flat" }, fingersK: w * .8,
      feet: { R: mel(D0, qd, -1), L: mel(G, qg, 1) }, feetW: w, flat: .1, toe: { R: (lib ? 0 : D0.a * entree) + hop * 3, L: (lib ? 0 : G.a * entree) + hop * 3 }, spin: a % TAU, yaw: a % TAU, move: [(.045 * bal - .2 * A1 + .2 * A2) * w, .03 * w],
      bob: (.047 + .02 * abs(sin(ph)) * mar + hop) * w, drop: (.05 * hump(t, .2, .32, .33, .4) + .04 * hump(t, .58, .64, .66, .76) + .05 * hump(t, 7.28, 7.38, 7.39, 7.46) + .04 * hump(t, 7.64, 7.7, 7.72, 7.84)) * w, roll: (-.075 * bal - .13 * A1 + .13 * A2 + .04 * dos) * w, sway: (.13 * sw + .1 * A1 - .14 * A2) * w,
      spine: [(-.05 - .04 * pose + .14 * souffle) * w, (-.13 * sw - .1 * A1 + .14 * A2 - .5 * dos) * w], head: [(.05 + taper + .07 * pose - .1 * souffle) * w, (.32 * A1 - .3 * A2 - 1.2 * dos) * w] }, w);
  },
};

/** Visages : s1_x: t => (t < 2 ? "joy" : "proud") */
export const FACES = {
  s1_fanfare: t => (t < .8 ? "happy" : t < 6.75 ? "sing" : t < 7.95 ? "effort" : t < 8.65 ? "awe" : "proud"),
  s1_pads: t => (t < tp(7.6) ? "focus" : t < tp(11.8) ? "cool" : t < FIN_P - .1 ? "hype" : "proud"),
  s1_contreut: t => (t < 1 ? "proud" : t < 3.66 ? "sing" : t < BRIS + .03 ? "shout" : t < 5.5 ? "surprised" : t < 6.25 ? "happy" : "proud"),
  s1_tapisrose: t => (t < .7 ? "surprised" : t < 4 ? "cool" : t < 6.3 ? "smirk" : t < 7.4 ? "cheeky" : "happy"),
};

// Les photographes gardent l'œil fermé derrière l'appareil.
Object.assign(FACES, { tapis_photo: t => (t < 6.3 ? "focus" : "joy") });
// La fanfare a trois mines : le tambour siffle son air, les cuivres soufflent, les autres s'amusent.
Object.assign(FACES, { fanfare_vent: t => (t < .8 ? "happy" : t < 7.95 ? (t < 6.75 ? "pout" : "effort") : t < 8.65 ? "awe" : "proud"), fanfare_joie: t => (t < 6.75 ? "hype" : t < 7.95 ? "effort" : t < 8.65 ? "awe" : "proud") });

// ============================== Accessoires ==============================
/** Accessoires : s1_x(c) { … return { update() {}, rig(t) { … }, dispose() { … } }; } */
export const EFFETS = {
  s1_fanfare(c) {
    const me = rejoint(c, "s1_fanfare", 6, 6.4, FB * 4), r = me.rang % 5, lob = !!c.isLobbyModel, sien = r === 2 && c.skin === "s1_helicon", soi = COIFFES_A_SOI[c.skin], g = new THREE.Group(); let m = coiffes(c, mesure(c)), porte = c.accessories, cede = laisse(c, m); c.root.add(g); if (c.overlay && r) c.overlay.faceId = r < 3 ? "fanfare_vent" : "fanfare_joie";
    const buste = new THREE.Group(), shako = new THREE.Group(), corps = r === 0 ? objet(buste, "tambour", fanTambour, 0) : r === 1 ? objet(buste, "trompette", fanTrompette, 0) : r === 2 ? sien ? objet(buste, "embouchure", fanEmbouchure, 0) : objet(buste, "souba" + cranSouba(m), k => fanSouba(k, cranSouba(m)), 0) : r === 4 ? objet(buste, "lyre", fanLyre, 0) : null; g.add(shako, buste); let paire = null, notes = null, image = 0;
    const eclats = burst(g, "etoile", r === 3 ? 12 : 7, r === 3 ? .13 : .1), P = new THREE.Vector3(), F = new THREE.Vector3(), S = new THREE.Vector3(), src = new THREE.Vector3(), SRC = new THREE.Vector3(...(r === 0 ? [0, -.02, m.ventre + .33] : r === 1 ? [0, .06, m.bouche + .5] : sien ? [0, .5, -.12] : r === 2 ? [.18, .78 + .07 * cranSouba(m), -.1] : r === 3 ? [0, .05, .42] : [0, .1, m.ventre + .25]));
    // point d'où partent les notes, dans le repère de l'instrument
    if (corps) { if (r === 0) corps.position.set(0, -.3, m.ventre + .33); if (r === 4) { corps.position.set(0, -.02, m.ventre + .22); corps.rotation.x = -.08; } if (r === 2 && !sien) corps.scale.set(max(1, m.large / .22), 1, max(1, (m.ventre + .06) / .2)); }
    return { update() {}, rig(t) {
      // ce qu'on voit un peu plus tard est fabriqué aux trois images suivantes, une chose à la fois : le lancement reste léger
      if (image < 4) { if (image === 1) paire = r === 3 ? lot(g, "cymbale", fanCymbale, 2, 0) : r === 0 || r === 4 ? lot(g, "mailloche", fanMailloche, 2, 0) : null; if (image === 2 && soi !== null) soi ? objet(shako, "cocarde", fanCocarde, 0) : objet(shako, "shako", fanShako, 0); if (image === 3) notes = lot(g, "note", fanNote, 8, 0); image++; }
      const on = pop((t - me.ne - .05) / .32) * (1 - seg(t, 8.56, 8.7)), H = FAN_GESTES[r]; accroche(c, r === 1 ? "Head" : "Spine2", buste);
      if (r === 1) { corps.position.set(0, .045, m.bouche); corps.rotation.x = -.1 - .05 * sin((t - FT) * TAU / FB); } buste.visible = on > .004; if (corps) { if (r === 2 && !sien) corps.scale.set(max(1, m.large / .22) * max(on, .001), max(on, .001), max(1, (m.ventre + .06) / .2) * max(on, .001)); else taille(corps, on); if (r === 0) { const k = exp(-min(depuis(t, FAN_R), depuis(t, FAN_L)) * 16); corps.scale.x = max(.001, on * (1 + .07 * k)); corps.rotation.z = .02 * k; } }
      // chaque instrument trouve sa place dans les mains
      if (paire && palm(c, "Right", A) && palm(c, "Left", B)) { for (const s of [0, 1]) { const p = s ? B : A, x = s ? 1 : -1;
        if (r === 3) { c.handFrame(s ? "Left" : "Right", D, QB); C.set(0, 0, 1).applyQuaternion(QB); P.copy(p).addScaledVector(C, -.035); O.position.copy(P); O.quaternion.setFromUnitVectors(UP, C); O.scale.setScalar(max(on, 1e-4)); O.updateMatrix(); paire.setMatrixAt(s, O.matrix); }
        else if (r === 0) { const k = elan(t, s ? FAN_L : FAN_R), clic = 1 - seg(t, .56, .72); F.set(x * .165, -.28, m.ventre + .33).applyQuaternion(buste.quaternion).add(buste.position).sub(p); S.set(x * .15, .85, .45).applyQuaternion(buste.quaternion); C.set(-x * .75, .8, .12).applyQuaternion(buste.quaternion); F.normalize().lerp(S, ease(k * 1.15)).lerp(C, clic); vise(paire, s, p, F, on); }
        else { let i = 0; while (i < FAN_GLOCK.length && FAN_GLOCK[i] <= t) i++; const j = min(FAN_GLOCK.length - 1, i + ((i % 2) === s ? 0 : 1)), a = max(0, j - 2), k = FAN_GLOCK[j] > FAN_GLOCK[a] ? min(1, (t - FAN_GLOCK[a]) / (FAN_GLOCK[j] - FAN_GLOCK[a])) : 1, near = max(1 - k * 5, 1 - (1 - k) * 5, 0), L = k < .5 ? lame(a) : lame(j); F.set(x * .1, lameY(L) - .02, m.ventre + .235).applyQuaternion(buste.quaternion).add(buste.position).sub(p); S.set(-x * .5, .8, .35).applyQuaternion(buste.quaternion); F.normalize().lerp(S, .75 * (1 - near)); vise(paire, s, p, F, on * .68); }
      } done(paire); }
      // la coiffe du personnage se retire sous le shako, puis revient à sa place quand il s'en va
      if (c.accessories !== porte) { rends(cede); porte = c.accessories; m = coiffes(c, mesure(c)); cede = laisse(c, m); }
      if (cede.length) { const s = max(1 - seg(t - me.ne, .12, .26), pop((t - 9.39) / .19)); for (const [a, e] of cede) { a.visible = s > .02; a.scale.copy(e).multiplyScalar(max(s, .02)); } }
      // le shako : ajusté au sommet de la tête, il saute au premier coup sec
      accroche(c, "Head", shako); if (m.drap >= 0) shako.quaternion.copy(c.accessories[m.drap].quaternion); const v = shakoVol(t, lob), vol = min(1, max(0, (t - 8.02) / .62)), k = pop((t - me.ne - .18) / .34) * (1 - seg(t, 9.24, 9.42)); if (soi) C.set(soi[0], soi[1] + .12 * (1 - min(1, k)), soi[2]); else C.set(0, m.haut - OS_TETE[1] - .05 + .12 * (1 - min(1, k)), m.recul); C.applyQuaternion(shako.quaternion); shako.position.add(C); if (soi) shako.quaternion.multiply(QA.setFromEuler(PENCHE.set(soi[3], 0, soi[4]))); if (r === 2) { shako.position.y += .7 * v; shako.position.z += .3 * 4 * vol * (1 - vol); } else shako.position.y += v; if (v > 0) { QB.setFromAxisAngle(UP, TAU * ease((t - 8.02) / .62)); shako.quaternion.multiply(QB); } taille(shako, k * (soi ? soi[5] : m.tete)); shako.scale.y *= 1 - .22 * bump(t - 8.69, .05);
      // notes : une par temps fort, puis six notes d'or quand l'instrument s'envole
      src.copy(SRC).applyQuaternion(buste.quaternion).add(buste.position);
      if (!notes) return; if (t < 8.55) { for (let i = 0; i < 8; i++) { const q = (t - FT) / (FB * 2) - i / 8, n = floor(q), u = q - n, ne = FT + n * FB * 2 + i / 8 * FB * 2, vie = ne >= FT - .01 && ne < 7.9 && u < 1 ? 1 : 0, a = seed(i + n * 8) * TAU; put(notes, i, src.x + (i % 4 < 2 ? 1 : -1) * (.2 + .34 * sqrt(u)) + .05 * sin(u * 8 + i), src.y + .06 + .6 * u, src.z + .1 * u + .06 * sin(a), i % 2 === n % 2 && vie ? .15 * pop(u * 5) * (1 - ease((u - .6) / .4)) : 0, 0, .5 * sin(a), .35 * sin(u * 7 + i)); } }
      else { const f = t - 8.56; for (let i = 0; i < 8; i++) { const a = i / 6 * TAU + .3, y = src.y - .1 + 2.1 * f - 4.3 * f * f; put(notes, i, src.x + cos(a) * (.12 + .75 * f), max(.07, y), src.z + sin(a) * (.12 + .6 * f), i < 6 ? .19 * pop(f / .16) * (1 - seg(f, .72, .95)) : 0, 0, a + f * 5, .5 * sin(f * 9 + i)); } } done(notes);
      const L = r === 3 ? FAN_CYM : FAN_SECS, d = depuis(t, L); if (d < 1) { if (r === 3) { palm(c, "Right", A); palm(c, "Left", B); C.set(0, -.02, .42).applyQuaternion(buste.quaternion).add(buste.position); } else { accroche(c, "Head", O); C.set(0, m.haut - OS_TETE[1], m.recul).add(O.position); } eclats(d * 1.7 + .001, C.x, C.y, C.z, r === 3 ? .55 : .3, r === 3 ? .55 : .42); } else eclats(-1);
    }, dispose() { together.delete(me); rends(cede); rend(g); } };
  },
  s1_pads(c) {
    const me = rejoint(c, "s1_pads", 8, -1, PB * 4), S = GRILLES[me.rang % 4], z0 = boiteZ(mesure(c)), g = new THREE.Group(), b = new THREE.Group(); c.root.add(g); g.add(b); b.position.set(0, HAUT_P, z0); objet(b, "boite", padBoite, .3);
    const pads = inst(b, bloc(.075, .024, .075, .009), std(0xffffff, { roughness: .32 }), 16), lum = inst(b, model("ea_vu", padVu, 0).children[0].geometry, std(0xffffff, { roughness: .3 }), 16);
    const ondes = inst(g, new THREE.RingGeometry(.9, 1, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .75, depthWrite: false, side: THREE.DoubleSide }), 5), cubes = inst(g, bloc(1, 1, 1, .2), std(0xffffff, { roughness: .28 }), 12), etoiles = burst(g, "etoile", 16, .2), col = new THREE.Color(), base = RANGS.map(h => new THREE.Color(h)), BL = new THREE.Color(0xffffff), V0 = S.vif, jet = c.isLobbyModel ? .78 : 1; cubes.castShadow = true;
    // à cheval sur le bord d'une piste, les ondes épousent la marche : cinq cercles à part, faits à leur première onde, dont la hauteur est lue point par point
    // dans le relief. Le sol est relevé à la première onde ; un ami qui rejoint la fête en glissant encore le relit une fois arrêté.
    let R = null; const sol = suitSol(c, () => { R = relief(c, -1.35, 1.35, -1.25, 1.45, 18, 18); ondes.visible = !R.bosse; }), plis = [], pli = i => { const m = inst(g, new THREE.RingGeometry(.9, 1, 96).rotateX(-PI / 2), ondes.material, 1); m.setColorAt(0, BL); return m; };
    const epouse = (m, r, bas) => { const P = m.geometry.attributes.position, n = P.count / 2; for (let k = 0; k < n; k++) { const y = bas + R.dessus(P.getX(k + n) * r, .1 + P.getZ(k + n) * r); P.setY(k, y); P.setY(k + n, y); } P.needsUpdate = true; };
    for (let i = 0; i < 16; i++) { pads.setColorAt(i, base[i >> 2]); lum.setColorAt(i, base[i >> 2]); } for (let i = 0; i < 12; i++) cubes.setColorAt(i, BL); for (let i = 0; i < 5; i++) ondes.setColorAt(i, BL);
    return { update(t) {
      const a = t - me.ne, on = pop((a - .04) / .36) * (1 - seg(t, FIN_P + .16, FIN_P + .42)), plie = seg(t, FIN_P + .12, FIN_P + .42), choc = exp(-max(0, t - FIN_P) * 9) * (t >= FIN_P ? 1 : 0), q = (t - PT) / PB, dernier = depuis(t, S.tR);
      b.scale.set(max(.001, on), max(.001, on * (.35 + .65 * seg(a, .16, .42))), max(.001, on)); b.rotation.set(-PENTE, TAU * (1 - ease(a / .46)) * -.5 + plie * PI * 1.5, 0); b.position.y = HAUT_P - .012 * exp(-dernier * 14) - .05 * choc + .3 * plie; b.visible = on > .004;
      for (let i = 0; i < 16; i++) { const l = i >> 2, k = i & 3, d = depuis(t, S.n[i]), v = (q - VAGUE_P) * 1.15 - k * .2 - l * .03, vag = v > 0 && q < 16 ? exp(-v * 2.2) * min(1, v * 9) : 0, coup = d < 2 ? exp(-d * 5.5) : 0, e = max(coup, vag, choc), n = pop((a - .22 - i * .012) / .2), en = d < .07 || q >= 16 && t < FIN_P + .09 ? .009 : 0;
        put(pads, i, padX(k), .034 - en, padZ(l), max(.001, n)); col.copy(base[l]).lerp(BL, .55 * e).multiplyScalar(.82 + 1.1 * e); pads.setColorAt(i, col); const f = max((d < 2 ? min(1, d / .1) * exp(-max(0, d - .1) * 5.5) : 0) * .36, vag * .52, choc * .2); put(lum, i, padX(k), .04, padZ(l), f > .02 ? 1 : 0, 0, 0, 0, f + .001); col.copy(base[l]).multiplyScalar(1 + .25 * e); lum.setColorAt(i, col); }
      done(pads); done(lum); pads.instanceColor.needsUpdate = lum.instanceColor.needsUpdate = true;
      // une onde au sol et un cube de lumière par pad frappé : on les voit aussi de dos
      let n = 0; for (let i = 0; i < 5; i++) if (plis[i]) plis[i].visible = false; while (n < V0.length && V0[n].t <= t) n++; if (n) sol(t - me.ne); const bas = .014 + (R ? R.h : 0);
      for (let i = 0; i < 5; i++) { const j = n - 1 - ((n - 1 - i) % 5 + 5) % 5, h = V0[j], d = h ? t - h.t : 9, fin = i === n % 5 && t >= FIN_P ? t - FIN_P : 9, e = min(d, fin); if (e < .75 && j >= 0) { const r = .25 + (fin < d ? 1.1 : .75) * (1 - (1 - e / .75) ** 2); col.copy(fin < d ? BL : base[h.l]); ondes.setColorAt(i, col); put(ondes, i, 0, bas + i * .001, .1, r, 0, 0, 0, 1); if (R.bosse) { const m = plis[i] ||= pli(i); m.visible = true; m.setColorAt(0, col); m.instanceColor.needsUpdate = true; put(m, 0, 0, 0, .1, r, 0, 0, 0, 1); done(m); epouse(m, r, .014 + i * .001); } } else put(ondes, i, 0, -9, 0, .001); } done(ondes); ondes.instanceColor.needsUpdate = true; ondes.material.opacity = .7;
      for (let i = 0; i < 12; i++) { const j = n - 1 - ((n - 1 - i) % 12 + 12) % 12, h = V0[j], d = h ? t - h.t : 9; if (j >= 0 && d < 1.15) { const s = j % 2 ? 1 : -1, x = h.k * PAS - .13, e = d / 1.15; cubes.setColorAt(i, base[h.l]); put(cubes, i, x + s * (.8 + .16 * seed(j)) * (1 - (1 - e) ** 2), HAUT_P + .1 + (2.35 * d - 1.35 * d * d) * jet, z0 + .14, .12 * pop(d / .12) * (1 - ease((e - .72) / .28)), d * 4 + j, d * 5, j); }
        else if (t > FIN_P && d - (t - FIN_P) >= 1.15) { const f = t - FIN_P, e = f / .55, s = i % 2 ? 1 : -1; cubes.setColorAt(i, base[(i >> 1) & 3]); put(cubes, i, s * (.3 + (.35 + .5 * seed(i + 2)) * (1 - (1 - min(1, e)) ** 2)), HAUT_P + .05 + ((3 + 1.1 * seed(i)) * f - 3.2 * f * f) * jet, z0 - (.15 + .5 * seed(i + 5)) * e, .13 * pop(f / .1) * (1 - ease((e - .66) / .34)), f * 7 + i, f * 6, i); } else put(cubes, i, 0, -9, 0, .001); } done(cubes); cubes.instanceColor.needsUpdate = true;
      etoiles((t - FIN_P - .04) * 1.9, 0, HAUT_P + .8, z0 - .3, .9 * jet, 1.05);
    }, dispose() { together.delete(me); rend(g); } };
  },
  s1_contreut(c) {
    const g = new THREE.Group(), t0 = new THREE.Group(); c.root.add(g); g.add(t0); const tx = c.isLobbyModel ? -.58 : TABLE[0]; t0.position.set(tx, 0, TABLE[2]); objet(t0, "gueridon", utGueridon, .4); const verre = objet(t0, "verre", utVerre, 0), pied = objet(t0, "pied", k => utPied(k), 0), rose = objet(g, "rose", utRose, .3);
    const eclats = lot(g, "eclat", utEclat, 26, 0), petales = lot(g, "petale", utPetale, 14, 0), ondes = inst(g, new THREE.TorusGeometry(1, .045, 5, 30), new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false }), 10), etoiles = burst(g, "etoile", 9, .13), col = new THREE.Color(), PINK = new THREE.Color(0xff5fa2), GOLD = new THREE.Color(0xffd45e), H = new THREE.Vector3(), X = new THREE.Vector3(tx, H_TABLE + .29, TABLE[2]), Z = new THREE.Vector3(0, 0, 1);
    // là où chaque éclat et chaque pétale touche terre : un sol peint a sa propre hauteur, lue une fois quand le verre se brise
    const chute = (i, bas) => { const vy = 1.1 + 2 * seed(i + 7), y0 = X.y + .1 * (seed(i + 3) - .5); return (vy + sqrt(vy * vy + 19.6 * (y0 - bas))) / 9.8; }, basE = new Float64Array(26).fill(.03), basP = new Float64Array(14).fill(.03);
    let peint = 0, lu = false; const sol = suitSol(c, () => { peint = solSous(c, tx, TABLE[2], 0, 1.6, 1.6); const h = peint && patte(c, tx, TABLE[2]); t0.position.y = h; X.y = H_TABLE + .29 + h; });
    const terre = () => { lu = true; if (!peint) return; for (let i = 0; i < 26; i++) { const a = i * 2.4, v = (.45 + 1.05 * seed(i)) * (chute(i, .03) + .06); basE[i] += solSous(c, tx + v * cos(a), TABLE[2] + v * sin(a), .02); } for (let i = 0; i < 14; i++) basP[i] += solSous(c, -.75 + 1.5 * (i + seed(i + 2)) / 14, .3 + .5 * (seed(i + 4) - .3), .03); };
    for (let i = 0; i < 26; i++) eclats.setColorAt(i, col.set([0xffffff, 0xc9ecff, 0xff8fbc][i % 3])); for (let i = 0; i < 10; i++) ondes.setColorAt(i, PINK);
    return { update(t) {
      sol(t); const on = pop((t - .04) / .4) * (1 - seg(t, 6.98, 7.26)), K = monte(t), peur = t < BRIS ? K ** 1.7 * seg(t, 1, 1.4) : 0, v = pop((t - .2) / .3); taille(t0, on); t0.rotation.y = .8 * (1 - ease(t / .45));
      // le verre tremble de plus en plus, glisse un peu, puis il ne reste que le pied, tout surpris
      verre.visible = t < BRIS && v > 0; verre.position.set(.014 * sin(t * 47) * peur, H_TABLE - .012 + .02 * abs(sin(t * 38)) * peur * peur, .012 * cos(t * 53) * peur); verre.rotation.set(.12 * sin(t * 61) * peur, 0, .17 * sin(t * 55) * peur); verre.scale.setScalar(max(.001, v * 1.3)); verre.scale.x *= 1 + .06 * sin(t * 88) * peur * peur;
      const d = t - BRIS; pied.visible = d >= 0; if (d >= 0) { pied.position.set(0, H_TABLE - .012, 0); pied.scale.setScalar(1.3); pied.rotation.set(.3 * exp(-d * 3) * sin(d * 17), 0, .34 * exp(-d * 3) * cos(d * 17) * min(1, d * 12)); }
      if (!lu && d >= 0) terre(); eclats.visible = d >= 0 && d < 1.9; if (eclats.visible) { for (let i = 0; i < 26; i++) { const a = i * 2.4, vx = (.45 + 1.05 * seed(i)) * cos(a), vz = (.45 + 1.05 * seed(i)) * sin(a), vy = 1.1 + 2 * seed(i + 7), y0 = X.y + .1 * (seed(i + 3) - .5), bas = basE[i], sol = chute(i, bas), q = min(d, sol), r = min(.32, max(0, d - sol)), y = d < sol ? y0 + vy * d - 4.9 * d * d : bas + max(0, .9 * r - 2.9 * r * r); put(eclats, i, X.x + vx * (q + .4 * r), y, X.z + vz * (q + .4 * r), .062 * (.6 + .8 * seed(i + 11)) * (1 - ease((d - 1.15 - .4 * seed(i + 5)) / .3)), i + d * 11, i * 2 + d * 8, d * 6); } done(eclats); }
      etoiles(d > 0 ? d * 1.35 : -1, X.x, X.y - .1, X.z, .6, .75);
      const p = t - 6.3; petales.visible = p > 0 && p < 1.2; if (petales.visible) { for (let i = 0; i < 14; i++) { const u = p - .22 * seed(i), y = 2.35 - 1.5 * u; put(petales, i, -.75 + 1.5 * (i + seed(i + 2)) / 14 + .1 * sin(u * 5 + i), max(basP[i], y), .3 + .5 * (seed(i + 4) - .3) + .08 * cos(u * 4 + i), u > 0 ? .055 * pop(u / .15) * (1 - ease((p - .78) / .32)) : 0, u * 3 + i, i * 2 + u * 2, .8 * sin(u * 5 + i)); } done(petales); }
    }, rig(t) {
      // la voix : des anneaux partent de la bouche et vont serrer le verre
      const h = c.bones?.Head, K = monte(t), ch = hump(t, 1.05, 1.3, BRIS - .1, BRIS + .05); ondes.visible = ch > .01 && !!h; if (ondes.visible) { h.updateWorldMatrix(true, false); const k = 1 / (N.setFromMatrixScale(h.matrixWorld).x || 1); c.root.worldToLocal(H.set(0, .03 * k, .17 * k).applyMatrix4(h.matrixWorld)); C.subVectors(X, H); QA.setFromUnitVectors(Z, N.copy(C).normalize());
        for (let i = 0; i < 10; i++) { const u = fract(t * 1.25 + i / 10), ne = t - u / 1.25, r = (.035 + (.1 + .1 * K) * sin(min(1, u * 1.02) * PI) ** .8) * (1 + .1 * sin(t * 40 + i)), e = min(1, u * 8) * (1 - ease((u - .93) / .07)); O.position.copy(H).addScaledVector(C, u); O.position.y += .16 * sin(u * PI); O.quaternion.copy(QA); O.scale.set(max(1e-4, r * e), max(1e-4, r * e), max(1e-4, r * e * (.5 + .7 * K))); if (ne < 1.05) O.scale.setScalar(1e-4); O.updateMatrix(); ondes.setMatrixAt(i, O.matrix); ondes.setColorAt(i, col.copy(PINK).lerp(GOLD, min(1, K * .4 + u * .75))); } done(ondes); ondes.instanceColor.needsUpdate = true; ondes.material.opacity = .85 * ch; }
      // la rose tombe du ciel, tourne sur elle-même et finit dans la main
      const u = (t - ROSE[0]) / (ROSE[1] - ROSE[0]); rose.visible = u > 0 && t < 7.46; if (rose.visible && palm(c, "Right", A)) { const e = min(1, u), ap = seg(t, 6.24, 6.52); rose.position.copy(A); rose.position.y += (c.isLobbyModel ? .75 : 1.5) * (1 - e * e); rose.rotation.set(lerp(.25, .1, ap) + (1 - e) * 5, 0, lerp(-.15, .55, ap) + (1 - e) * 2.4); taille(rose, 1.35 * pop(u * 5) * (1 - seg(t, 7.2, 7.44))); }
    }, dispose() { rend(g); } };
  },
  s1_tapisrose(c) {
    const me = seconde(c, "s1_tapisrose", 5, 6), g = new THREE.Group(), flash = inst(g, new THREE.PlaneGeometry(1, 1), card("ea_flash"), FLASHS.length), pres = c.isLobbyModel ? .7 : 1; c.root.add(g); flash.renderOrder = 6; flash.material.toneMapped = false;
    const eclair = (i, t, q, x, y, z, s) => { const d = t - q; put(flash, i, x * pres, y, z, d > 0 && d < ECLAIR ? s * min(1, d / .03) * (1 - (d / ECLAIR) ** 3) : 0, 0, 0, .35 * (i % 3 - 1) + d * 1.2); };
    if (me.rang) { const app = objet(g, "appareil", defAppareil, 0), chef = me.chef; if (c.overlay) c.overlay.faceId = "tapis_photo";
      return { update(t) { if (chef && c.overlay) { A.copy(chef.c.root.position); c.root.worldToLocal(A); c.overlay.cible = Math.atan2(A.x, A.z) * ease((t - me.ne) / .35) * (1 - seg(t, 7.3, 7.8)); } },
        rig(t) { accroche(c, "Head", app); const k = seg(t, 6.2, 6.5); C.set(0, .065 - .3 * k, mesure(c).bouche + .1 + .1 * k).applyQuaternion(app.quaternion); app.position.add(C); taille(app, pop((t - me.ne - .12) / .3) * (1 - seg(t, 6.45, 6.7))); C.set(0, .07, .07).applyQuaternion(app.quaternion).add(app.position); for (let i = 0; i < FLASHS.length; i++) eclair(i, t, FLASHS[i][0] + .04 * me.rang, C.x / pres, C.y, C.z, (i + me.rang) % 2 ? 0 : .58); done(flash); }, dispose() { together.delete(me); rend(g); } }; }
    const tex = tapisTexture(), lay = add2(g, new THREE.BoxGeometry(.86, .014, 1), std(0xffffff, { map: tex, roughness: .92 })), roul = lot(g, "rouleau", defRouleau, 2, 0), pot = lot(g, "poteau", defPoteau, 4, 0), cor = lot(g, "cordon", defCordon, 2, 0), coeurs = burst(g, "coeur", 9, .17); lay.castShadow = false; lay.receiveShadow = true;
    // chaque objet a sa hauteur, lue sous lui seul ; à cheval sur un bord, la toile suit la marche comme un tissu, et les rouleaux s'appuient dessus
    const P = new THREE.Vector3(), dalle = lay.geometry, HP = [0, 0, 0, 0]; let R = null, drap = null, abri = null, ry = 0, rp = 0;
    const sol = suitSol(c, () => { R = relief(c, -.43, .43, Z0, Z1, DX, DZ); for (let i = 0; i < 4; i++) HP[i] = pied(c, i % 2 ? .6 : -.6, i > 1 ? .78 : -.52, .1); drap?.dispose(); drap = R.bosse ? drapTapis(R) : null; lay.geometry = drap || dalle;
      if (abri) { abri.removeFromParent(); abri.material.dispose(); abri = null; } const f = drap && flaque(c, -.43, .43, Z0, Z1, R.h + .018); if (f) abri = abrite(lay, f); });
    const appui = z => { ry = R.h; rp = 0; if (!R.bosse) return; let a = R.dessus(-.4, z), b = R.dessus(.4, z); const m = max(a, b); a = max(a, cale(m, a)); b = max(b, cale(m, b)); let k = 0; for (const u of [.25, .5, .75]) k = max(k, R.dessus(-.4 + .8 * u, z) - lerp(a, b, u) - .02); ry = (a + b) / 2 + k; rp = (b - a) / .8; };
    return { update(t) {
      const zf = roule(t), L = max(.02, zf - Z0), d = chemin(t), on = pop(t / .2) * (1 - seg(t, 7.84, 7.98)), reste = 1 - (zf - Z0) / (Z1 - Z0), rf = .042 + .085 * sqrt(max(0, reste)); sol(t);
      if (drap) { drap.userData.jusqua(L); lay.position.set(0, 0, 0); lay.scale.set(max(.001, on), 1, 1); tex.repeat.set(1, 1); tex.offset.y = (L - d - zf) / .86 % 1; }
      else { lay.position.set(0, .008 + R.h, Z0 + L / 2); lay.scale.set(max(.001, on), 1, L); tex.repeat.set(1, L / .86); tex.offset.y = -(d + zf) / .86 % 1; }
      for (const i of [0, 1]) { const r = (i ? .042 : rf) * on, z = i ? Z0 : zf; appui(z); put(roul, i, 0, r + ry, z, on, (i ? d : d + (zf - Z0)) / .06, 0, 0, max(1e-4, r), max(1e-4, r)); if (rp) roul.instanceMatrix.array[i * 16 + 1] += rp * on; } done(roul);
      for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, av = i > 1, k = pop((t - .22 - i * .09) / .26) * (1 - seg(t, 7.45 + i * .04, 7.62 + i * .04)), ch = (t - .22 - i * .09) / .2; put(pot, i, s * .6, HP[i] + .28 * (1 - min(1, max(0, ch)) ** 2), av ? .78 : -.52, k); } done(pot);
      for (const i of [0, 1]) { const k = pop((t - .6 - i * .06) / .3) * (1 - seg(t, 7.34, 7.5)); put(cor, i, i ? .6 : -.6, HP[i] + .775 * (1 - k) * .3, -.52, max(k, 1e-4), 0, 0, 0, max(k, 1e-4), max(min(1, k * 1.5), 1e-4)); if (HP[i] !== HP[i + 2]) cor.instanceMatrix.array[i * 16 + 9] += (HP[i + 2] - HP[i]) / 1.3 * min(1, k * 1.5); } done(cor);
      let amis = 0; for (const o of together) if (o.id === me.id && o.rang && o.chef === me) amis |= 1 << o.rang % 2; for (let i = 0; i < FLASHS.length; i++) { const F = FLASHS[i]; eclair(i, t, F[0], F[1], F[2], F[3], amis >> i % 2 & 1 ? 0 : .62); } done(flash);
    }, rig(t) { if (t > 6.9 && t < 8 && palm(c, "Right", P)) { const u = (t - 6.96) * 1.25; coeurs(u, P.x * .6, 1.42, .55 + .7 * max(0, u), .55, .4); } else coeurs(-1); }, dispose() { together.delete(me); tex.dispose(); if (drap) dalle.dispose(); rend(g); } };
  },
};

// ============================== Musiques originales ==============================
/** Renfort de fanfare : à partir du deuxième, chacun ne joue que la ligne de son instrument, par-dessus la marche du premier. */
function fanRenfort(K, r, ch, mel) {
  const b = FB, T = temps;
  if (r === 1) { for (const [q, m, l] of mel) K.lead(T(q), m - (m % 12 === 0 || m % 12 === 5 ? 8 : 5), l * b, .7); K.lead(FAN_FIN + .03, 77, 1, .5); FAN_SECS.forEach((t, i) => K.lead(t + .02, i ? 72 : 76, i ? .3 : .1, .4)); }
  else if (r === 2) { for (let i = 0; i < 12; i++) { K.bass(T(i), ch[i][0] - (i % 2 ? 17 : 12) + 12, b * .3, "triangle", 420, .3); K.bass(T(i) + b / 2, ch[i][0], b * .3, "triangle", 420, .5); } K.bass(FAN_FIN + .06, 41, .85, "triangle", 420, .4); K.bass(8.42, 41, .14, "triangle", 420, .4); }
  else if (r === 3) for (const t of FAN_CYM) { K.hat(t + .03, true, 1.3); K.pluck(t + .03, 98, .06, .22, "triangle"); }
  else for (const [i, t] of FAN_GLOCK.entries()) K.pluck(t + .02, (i < 24 ? ch[i >> 1][1 + i % 3] : 65 + [0, 4, 7, 12][i % 4]) + 24, .12, .65, "sine");
}
/** Musiques : s1_x(K) { K.kick(0, 1); … } Entre 16 et 419 sons, tous avant la fin de l'emote. */
export const MUSIQUES = {
  s1_fanfare(K) { // marche de quartier en fa : tambour, tuba en oum-pa, cuivres, glockenspiel
    const b = FB, T = temps, ch = [[41, 65, 69, 72], [48, 64, 67, 70], [41, 65, 69, 72], [41, 65, 69, 72], [46, 65, 70, 74], [48, 64, 67, 70], [41, 65, 69, 72], [43, 65, 67, 71], [46, 65, 70, 74], [41, 65, 69, 72], [48, 64, 67, 70], [48, 64, 67, 70]];
    const mel = [[0, 72, .45], [.5, 72, .2], [.75, 74, .2], [1, 76, .45], [1.5, 72, .45], [2, 77, .9], [3, 81, .45], [3.5, 79, .45], [4, 77, .45], [4.5, 74, .45], [5, 76, .45], [5.5, 79, .45], [6, 77, .7], [6.75, 76, .2], [7, 74, .45], [7.5, 71, .45], [8, 82, .45], [8.5, 81, .2], [8.75, 79, .2], [9, 81, .45], [9.5, 77, .45], [10, 79, .45], [10.5, 76, .45], [11, 72, .2], [11.25, 74, .2], [11.5, 76, .2], [11.75, 79, .2]];
    const p = part("s1_fanfare"); if (p) return fanRenfort(K, p % 5 || 1, ch, mel);
    for (const t of [.3, .55]) { K.pluck(t, 91, .03, 1.1, "square"); K.hat(t, false, 1.6); }
    for (let i = 0; i < 12; i++) { const [r, ...c] = ch[i], t = T(i); K.kick(t, i % 2 ? .55 : 1.1); K.bass(t, i % 2 ? r - 5 : r, b * .42, "sawtooth", 520, 1.05); K.chord(t + b / 2, c, b * .22, 1.5, 1900); K.snare(t + b / 2, .45); K.snare(t + b * .75, .28); if (i % 2) { K.hat(t, true, 1.5); K.snare(t, .5); } if (i % 4 === 3) for (const q of [.125, .25, .375]) K.snare(t + b * q, .22 + q * .5); }
    for (const [q, m, l] of mel) { K.lead(T(q), m, l * b, .85); K.lead(T(q), m - (m % 12 === 0 || m % 12 === 5 ? 8 : 5), l * b, .34); } for (let i = 0; i < 24; i++) if (i % 3 !== 1) K.pluck(T(i / 2), ch[floor(i / 2)][1 + i % 3] + 24, .16, .5, "sine");
    for (let i = 0; i < 15; i++) K.snare(FAN_FIN + i * .075, .14 + .032 * i); K.kick(FAN_FIN, 1.1); K.lead(FAN_FIN, 84, 1.02, .9); K.lead(FAN_FIN, 77, 1.02, .6); K.lead(FAN_FIN, 81, 1.02, .6); K.bass(FAN_FIN, 41, .95, "sawtooth", 700, 1.1); K.chord(FAN_FIN, [65, 69, 72], 1, 1.2, 2600); for (let i = 0; i < 8; i++) K.hat(FAN_FIN + i * .13, true, .7 + .16 * i); for (let i = 0; i < 12; i++) K.pluck(FAN_FIN + i * .09, 77 + [0, 4, 7, 12][i % 4] + 12 * (i > 7 ? 1 : 0), .14, .5, "sine");
    for (const [i, t] of FAN_SECS.entries()) { K.kick(t, 1.1); K.snare(t, .8); K.hat(t, true, 1.6); K.chord(t, i ? [65, 69, 72, 77] : [64, 67, 70, 72], i ? .34 : .1, 1.4, 3600); K.lead(t, i ? 77 : 79, i ? .36 : .1, 1); K.bass(t, i ? 41 : 48, i ? .34 : .1, "sawtooth", 800, 1.2); }
    [89, 93, 96, 101].forEach((m, i) => K.pluck(8.66 + i * .07, m, .3, .7, "sine"));
  },
  s1_pads(K) { // quatre mesures : la grosse caisse, le clap, le charleston, puis la basse et deux accords
    const basse = [33, 36, 31], accord = [[60, 64, 67, 71], [57, 60, 64, 69]], p = part("s1_pads");
    if (p) { // renfort : chaque ami n'ajoute que le son des pads qu'il frappe lui-même, sur sa rangée
      for (const [q, l, k, m] of PADS) { if (!m) continue; const t = tp(q), r = (l + p) % 4; if (r === 0) k % 3 ? K.clap(t + .01, .16) : K.kick(t, .1); else if (r === 1) K.keys(t, accord[k & 1], PB * .4, 1); else if (r === 2) K.hat(t + .01, false, 1); else K.bass(t, basse[k % 3] + 24, PB * .3, "triangle", 620, .16); }
      return K.keys(FIN_P + .1, [69, 72, 76], .3, .9);
    }
    [69, 74, 76, 81].forEach((m, i) => K.pluck(.1 + i * .075, m, .06, .8, "triangle")); K.glide(.08, 57, 81, .34, .3);
    for (const [q, l, k, m] of PADS) { const t = tp(q); if (l === 0) k ? K.clap(t, m ? .85 : .66) : K.kick(t, m ? .84 : .76); else if (l === 2) K.hat(t, k === 3 && q % 1 === .5, m ? 2.5 : 1.8); else if (l === 3) K.bass(t, basse[k] + 12, PB * .62, "triangle", 620, .95); else K.keys(t, accord[k - 2], PB * .5, 2.1); }
    for (let i = 0; i < 16; i++) K.pluck(tp(VAGUE_P) + .02 + i * .024 * 1.1, 45 + [0, 3, 7, 10][i % 4] + 12 * (i >> 2), .12, .5, "triangle"); K.souffle(tp(15), PB * .95, 500, 6500, .8); for (let i = 0; i < 6; i++) K.snare(tp(15) + i * PB / 6, .16 + .07 * i);
    K.kick(FIN_P, .95); K.clap(FIN_P, .85); K.bass(FIN_P, 45, .42, "triangle", 700, 1.2); K.keys(FIN_P, [57, 60, 64, 67, 72], .4, 2.6); K.chord(FIN_P, [57, 64, 67, 72], .3, 1.1, 2800); K.hat(FIN_P, true, 1.6); [81, 84, 88].forEach((m, i) => K.pluck(FIN_P + .18 + i * .06, m, .18, .7, "sine"));
  },
  s1_contreut(K) { // une voix grimpe deux octaves jusqu'au contre-ut, le cristal chante avec elle, puis tout casse
    [[.06, 76], [.13, 83], [.27, 100]].forEach(([t, m]) => K.pluck(t, m, .12, .8, "sine")); for (const t of [.45, .66]) { K.lead(t, 50, .05, .7); K.souffle(t, .1, 700, 350, .7); }
    [[1.05, [48, 60, 64, 67]], [2, [45, 60, 64, 69]], [2.88, [53, 60, 65, 69]], [3.68, [55, 62, 67, 71]]].forEach(([t, n], i) => { K.chord(t, n, i === 3 ? .85 : .82, .9 + .35 * i, 1500 + 500 * i); K.bass(t, n[0] - 12, .7, "triangle", 420, .7 + .15 * i); });
    NOTES.forEach(([t, m], i) => { const l = (NOTES[i + 1]?.[0] ?? BRIS - .02) - t; if (i) K.glide(t - .07, NOTES[i - 1][1], m, .1, .5); K.lead(t, m, l * .94, .95 + .08 * i); K.glide(t, m, m, l * .96, .55 + .06 * i); if (i > 3) K.glide(t, m - 12, m - 12, l * .9, .25); });
    for (let i = 0; i < 16; i++) K.pluck(2.9 + i * .1, [72, 76, 79, 84][i % 4], .07, .25 + .04 * i, "triangle"); for (let i = 0; i < 12; i++) K.snare(3.68 + i * .075, .06 + .035 * i); [[2.4, .08], [2.95, .13], [3.45, .2], [3.9, .3], [4.25, .4]].forEach(([t, v]) => K.glide(t, 103, 103.3, .5, v));
    K.souffle(BRIS, .4, 7500, 3200, 1.3); K.snare(BRIS, .9); K.hat(BRIS, true, 2.4); K.hat(BRIS + .05, true, 1.6); K.kick(BRIS, .7); for (let i = 0; i < 20; i++) K.pluck(BRIS + .02 + .62 * (i / 20) ** 1.4, 108 - floor(18 * seed(i + 1)) - (i >> 1), .09, .95 - .035 * i, "sine");
    K.pluck(5.06, 43, .12, 1.3, "triangle"); K.pluck(5.3, 42, .2, 1.3, "triangle"); for (let i = 0; i < 9; i++) K.pluck(5.52 + i * .034, 60 + [0, 4, 7, 12, 16, 19, 24, 28, 31][i], .2, .6, "triangle"); K.glide(ROSE[0], 100, 76, .5, .3); K.pluck(ROSE[1], 88, .25, 1, "sine");
    K.chord(6.5, [48, 60, 64, 67, 72], .75, 1.6, 2600); K.keys(6.5, [72, 76, 79, 84], .7, 1.4); K.bass(6.5, 36, .7, "triangle", 420, 1); for (let i = 0; i < 46; i++) K.clap(6.4 + .95 * i / 46 + .015 * seed(i), (.1 + .14 * seed(i + 9)) * min(1, (46 - i) / 12));
  },
  s1_tapisrose(K) { // pulsation de défilé : grosse caisse à chaque pas, basse ronde sur deux notes ; tout se suspend pour les flashs
    const b = .4, p = part("s1_tapisrose"); if (p) { for (let i = p % 2; i < FLASHS.length; i += 2) { const t = FLASHS[i][0] + .04 * p; K.pluck(t, 98 + p, .015, .8, "square"); K.hat(t + .012, false, 1.4); } return; }
    K.souffle(.05, .6, 300, 1800, .5); [.3, .39, .48, .57].forEach((t, i) => K.pluck(t, 76 + i * 3, .06, .7, "sine")); K.kick(.62, .6);
    for (let i = 0; i < 8; i++) { const t = .8 + i * b, r = i % 4 < 2 ? 33 : 29; K.kick(t, .96); K.hat(t + b / 2, true, 1.4); K.hat(t + b * .25, false, 1); K.hat(t + b * .75, false, 1); if (i % 2) K.clap(t, .75); K.bass(t + b / 2, r + 12, b * .42, "triangle", 700, 1.05); K.bass(t + b * .75, r + 12, b * .2, "triangle", 700, .9); if (i % 4 === 1 || i % 4 === 2) K.chord(t + b / 2, [r + 36, r + 39 + (r === 29 ? 1 : 0), r + 43, r + 46], b * .3, 1.2, 2600); if (i > 3) K.pluck(t, [81, 84, 88, 86][i % 4], .1, .7, "square"); }
    K.kick(4, 1.1); K.clap(4, .85); K.hat(4, true, 1.8); K.chord(4, [57, 60, 64, 67], .5, 1.4, 3000); K.bass(4, 45, .5, "triangle", 600, 1.1);
    K.kick(4.66, .9); K.clap(4.66, .6); K.chord(4.66, [60, 64, 69, 72], .36, 1.1, 3000); K.bass(4.66, 41, .36, "triangle", 600, 1);
    for (const [q] of FLASHS) { K.pluck(q, 103, .015, 1.3, "square"); K.hat(q + .012, false, 2.4); K.pluck(q + .07, 96, .015, .7, "square"); K.glide(q + .1, 90, 104, .2, .06); }
    for (const [m, v] of [[57, .5], [64, .4], [69, .4], [72, .3]]) { K.glide(5.14, m - 2, m + 1, .3, v); K.glide(5.42, m + 1, m - 1, .42, v * .8); } for (const t of [5.2, 5.6, 6, 6.4]) { K.kick(t, .7); K.bass(t + .2, 41, .16, "triangle", 600, .9); K.hat(t + .2, false, 1.4); }
    K.chord(5.6, [53, 57, 60, 64], .7, .9, 1800); K.glide(6.86, 72, 98, .07, .9); K.pluck(6.93, 100, .03, 1, "sine"); [76, 79, 84, 88, 91].forEach((m, i) => K.pluck(6.98 + i * .06, m, .22, .8, "sine")); K.keys(7, [57, 60, 64, 67], .5, 1.8);
    K.souffle(T_ROULE, .6, 1800, 300, .5); [88, 84, 81, 76].forEach((m, i) => K.pluck(7.36 + i * .09, m, .07, .7, "sine")); K.kick(7.78, .9); K.pluck(7.8, 69, .14, 1.1, "triangle"); K.pluck(7.8, 57, .14, 1.1, "triangle");
  },
};
