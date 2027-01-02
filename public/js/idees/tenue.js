// « Tes idées » : Adulte tout à fait normal. Trois cochons empilés dans un imper ; celui du dessus est un vrai cochon du jeu, posé sur les épaules (voir teteDe).
import * as T from "three";
import { TAU, ss, mix, bell, shade, blendColor } from "../body.js";
import { d, both, legs, arms, ball, ring, H, pt, fiche, O } from "../sugarAtelierTenues.js";
import { cloth, trail } from "../sugarDefile.js";
import { ajouteAttitudes } from "../lobbyAttitudes.js";
import { fabriqueCochon } from "../cochons.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, ROSE = "#eba4b2", S = { mat: "satin" }, M = { mat: "metal" };
const F = fiche({ skin: ROSE, coat: "#b88f5c", pants: ROSE, glove: ROSE, shoe: "#4a3038", trim: "#6d4526", a: .03, oy: -.06, sy: 1, face: {} }); delete F.face;
export const IDEES_MODELS = { i_adulte: { ...F, sugar: "i_adulte" } };
/** Groin qui dépasse : un palet rose et ses deux trous, posés en (x, y, z), tournés vers a. */
const groin = (A, x, y, z, a, e, w, rx = 0) => { const pose = (g, c, dz, dx = 0, o = {}) => A.solid(O, g.translate(dx, 0, dz).rotateX(rx).rotateY(a), c, x, y, z, 0, 0, 0, { weight: w, ...o });
  pose(new T.SphereGeometry(.05 * e, 22, 14).scale(1, .92, .62), ROSE, -.016 * e); pose(new T.CylinderGeometry(.034 * e, .04 * e, .03 * e, 26).rotateX(PI / 2), "#e58fa2", .022 * e); pose(new T.SphereGeometry(.034 * e, 20, 10).scale(1, .94, .16), "#f0aebb", .037 * e);
  for (const s of [-1, 1]) pose(new T.SphereGeometry(.0085 * e, 10, 8).scale(1, 1.5, .5), "#7a2b3c", .0412 * e, s * .0125 * e); };

export const IDEES_COUPES = {
  i_adulte: { morph: "rond", glove: ROSE, nails: false, spec: { shoulder: 18.6, belly: .05, hand: "paw", handSize: .94 }, make(A, c, m) {
    const IMPER = c.coat, FONCE = "#9a7443", CLAIR = "#cba673", CUIR = c.trim, B = A.torso;
    legs(A, [[-.1, .004, ROSE], [.9, .006], [1.5, .01], [1.72, .014], [1.72, .02, "#d98c9c"], [1.8, .018], [2.02, .01]], { fold: .003 });
    A.wrap(B, [[.868, .004, ROSE], [1.0, .01, FONCE], [1.25, .012], [1.46, .012], [1.5, .01, ROSE], [1.62, 0]], { cap0: true, fold: 0 });
    // manches trop longues : elles avalent presque les pattes
    arms(A, [[-.22, .03, IMPER], [0, .046], [.3, .04], [1, .038], [1.45, .05], [1.66, .05], [1.66, .058, FONCE], [1.78, .06], [1.78, .05, IMPER], [1.86, .05], [1.86, .016, "#3a2618"], [1.88, 0]], { fold: .012, n: 24 });
    // l'imper : trapèze croisé, plis lourds, deux bosses là où sont les autres
    const LEN = 1.24, bosse = (v, a) => .05 * bell(v - .22, .1) * bell(Math.atan2(sin(a), cos(a)), .55) + .035 * bell(v - .62, .13) * bell(Math.atan2(sin(a - .5), cos(a - .5)), .6);
    const Q = cloth(A, { top: 1.475, a0: 0, a1: TAU, len: () => LEN, out: .034, folds: 7, depth: .016, U: 84, V: 26, th: .008, calf: .55, mat: "main", flare: (v, a) => .03 * ss(0, .1, v) + .085 * ss(.25, 1, v) + bosse(v, a), tint: (i, j, v, a) => v > .975 ? FONCE : blendColor(IMPER, CLAIR, .35 * ss(.1, .9, v)) }), W = trail(A, .55);
    // croisure : un bord cousu qui descend, décalé sur le côté
    const bord = [], BX = d(15); for (let i = 0; i <= 24; i++) { const p = Q.at(.02 + .97 * i / 24, BX); bord.push([p[0] * 1.015, p[1], p[2] + .006]); } A.lock(bord, [.007, .008, .007], FONCE, { n: 6, m: 48, k0: 1, weight: W });
    for (const [v, e] of [[.09, 1], [.29, .9], [.47, 1], [.6, 1]]) for (const a of [d(24), d(-22)]) { Q.sew(v, a, new T.CylinderGeometry(.0135 * e, .0135 * e, .006, 18).rotateX(PI / 2), CUIR, .009); Q.sew(v, a, new T.TorusGeometry(.0115 * e, .0022, 6, 18), shade(CUIR, 1.5), .0125); }
    // ceinture serrée, boucle, pan qui pend
    { const n = 60, rangs = [[-.026, 0], [-.026, .012], [0, .016], [.026, .012], [.026, 0]].map(([y, k]) => ({ c: CUIR, p: Array.from({ length: n }, (_, j) => { const a = j / n * TAU, p = Q.at((1.475 - (1.055 + y)) / LEN, a); return [p[0] + sin(a) * k, 1.055 + y, p[2] + cos(a) * k]; }) })); A.loft(rangs, { flip: "auto", weight: W }); Q.sew((1.475 - 1.055) / LEN, 0, new T.TorusGeometry(.03, .0055, 8, 4).rotateZ(PI / 4).scale(1.15, .9, 1), "#e0b040", .022, M); }
    // col relevé, large : il cache la jointure avec celui du dessus
    for (const [k, r, y, t] of [[IMPER, .15, 1.49, .36], [FONCE, .135, 1.515, .32]]) A.collar(k, { y, rx: r, rz: r * .86, z: -.03, r: .05, tilt: t, open: .5, flat: 1.25, mat: "main" });
    both((s, i) => { A.place(A.arm[s], .02, d(20), .05, new T.BoxGeometry(.05, .1, .008), FONCE, { mat: "main", rot: .1 }); A.band(A.arm[s], 1.5, CUIR, { w: .022, h: .006, out: .048 }); });
    // le deuxième : deux yeux inquiets entre les boutons
    for (const s of [-1, 1]) { const a = d(1) + s * .27; Q.sew(.205, a, new T.SphereGeometry(.043, 20, 12).scale(1.15, .78, .45), "#2c1a14", .002); Q.sew(.205, a, new T.SphereGeometry(.0335, 18, 12).scale(1.1, .85, .55), "#ffffff", .008, S); Q.sew(.209, a + .03, new T.SphereGeometry(.016, 12, 8).scale(1, 1, .5), "#17121a", .024, S); Q.sew(.183, a, new T.BoxGeometry(.08, .012, .016), ROSE, .018, { rot: -s * .18 }); }
    // le troisième : un groin par la fente de la poche, et l'autre poche fermée
    { const a = d(62), v = .6, p = Q.at(v, a); Q.sew(v, a, new T.BoxGeometry(.15, .022, .012), FONCE, .01, { rot: -.16 }); groin(A, p[0] + sin(a) * .018, p[1] - .06, p[2] + cos(a) * .018, a, 1.65, W, .12); Q.sew(v, -a, new T.BoxGeometry(.15, .05, .012), FONCE, .008, { rot: .16 }); Q.sew(v + .012, -a, new T.SphereGeometry(.009, 10, 8).scale(1, 1, .6), CUIR, .017); }
    // queue en tire-bouchon qui passe par la fente du dos
    { const p = Q.at(.56, PI), L = []; for (let i = 0; i <= 22; i++) { const t = i / 22, q = t * TAU * 2.1; L.push([p[0] + cos(q) * .04 * (1 - t * .3), p[1] + sin(q) * .04 * (1 - t * .3), p[2] - .005 - t * .1]); } A.lock(L, [.015, .013, .006], ROSE, { n: 8, m: 60, k0: .95, weight: W }); }
    A.shoes({ c: "#d98c9c", sole: c.shoe, trim: ROSE, toe: c.shoe, size: .78, high: .03, wide: 1.12 });
  } },
};
export const IDEES_SKINS = [{ id: "i_adulte", name: "Adulte tout à fait normal", rar: "#ffa040", shop: true, model: "i_adulte", cols: ["#b88f5c", ROSE, "#6d4526"] }];
ajouteAttitudes({ i_adulte: ["mannequin", { sw: .4, yaw: .05 }] }, { i_adulte: "longue" });

/** Le cochon du dessus : un vrai cochon du jeu, son groin ballotte comme les autres. Rien pour les autres tenues. */
export function teteDe(id) {
  if (id !== "i_adulte") return null;
  const g = new T.Group(), c = fabriqueCochon("cochon_monocle"), E = c.userData.cochon; c.rotation.y = PI; c.scale.setScalar(.98); c.position.set(0, .1, -.215); E.retourne = true; g.add(c); g.userData.at = "head"; g.userData.cochon = E; g.userData.tete = true; return g;
}
