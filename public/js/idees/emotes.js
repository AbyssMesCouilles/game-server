// « Tes idées » : C'était « tirez ». Il pousse, il frappe, il charge… puis il lit l'écriteau. Mêmes règles que vague3/emotes*.js :
// tout est fonction de t, rien ne s'accumule. La porte se pose à sa gauche : on le voit de profil, puis il se retourne vers nous.
import * as THREE from "three";
import { hump, lerp, seg } from "../sugarAtelierEmotes.js";
import { model, rbox, box, cyl, ball, fade } from "../sugarAtelier.js";
const { sin, cos, PI, max, abs, exp } = Math;

export const EMOTES = [{ id: "i_tirez", label: "C’était « tirez »", icon: "🚪", dur: 8.6, music: true, shop: true }];
const Y0 = 1.95, PORTE = .76, POUSSES = [.75, 1.15, 1.55], TOCS = [2.05, 2.3, 2.55], PAF = 3.72, LIT = 4.75, OUVRE = 5.85, TOUR = 6.75;
/** Secousse de la porte : petite à chaque poussée, franche au choc. */
const choc = t => { let k = 0; for (const p of POUSSES) if (t > p) k += .3 * exp(-(t - p) * 13) * sin((t - p) * 60); for (const p of TOCS) if (t > p) k += .1 * exp(-(t - p) * 22) * sin((t - p) * 80); if (t > PAF) k += exp(-(t - PAF) * 7) * sin((t - PAF) * 46); return k; };
const tourne = t => Y0 * seg(t, .05, .5) * (1 - .94 * seg(t, TOUR, TOUR + .55));
const P = { arms: { R: [null, null], L: [null, null] }, fingers: { R: "loose", L: "loose" }, legs: undefined, spine: [0, 0], head: [0, 0], drop: 0, bob: 0, sway: 0, yaw: 0, roll: 0, pitch: 0, move: [0, 0], feet: { R: [-.13, .125, 0], L: [.13, .125, 0] }, feetW: 1, flat: .4 };
/** Recul le long de l'axe de la porte : il s'éloigne pour prendre son élan, rebondit, puis laisse la porte s'ouvrir vers lui. */
const recul = t => -.04 * seg(t, .1, .5) + .06 * POUSSES.reduce((s, p) => s + hump(t, p - .12, p, p + .05, p + .22), 0) - .46 * hump(t, 2.8, 3.25, 3.4, PAF) + .1 * hump(t, 3.5, PAF, PAF + .02, PAF + .2) - .22 * hump(t, PAF + .05, PAF + .4, 4.3, LIT) - .3 * hump(t, OUVRE, OUVRE + .6, TOUR, TOUR + .7);
export const POSES = {
  i_tirez(t, V, w) {
    const o = P, a = tourne(t) * w, d = recul(t) * w, pousse = hump(t, .35, .62, 1.72, 1.9), toc = hump(t, 1.82, 1.98, 2.62, 2.8), elan = hump(t, 2.85, 3.2, 3.4, 3.62), rue = hump(t, 3.42, 3.64, PAF + .04, PAF + .3), sonne = hump(t, PAF + .1, PAF + .35, 4.35, LIT), lit = hump(t, LIT - .2, LIT + .1, 5.45, 5.7), tire = hump(t, 5.5, 5.78, TOUR - .1, TOUR + .25), fin = seg(t, TOUR + .1, TOUR + .6) * (1 - seg(t, 8.25, 8.6));
    const f = POUSSES.reduce((s, p) => s + hump(t, p - .14, p, p + .05, p + .24), 0), k = TOCS.reduce((s, p) => s + hump(t, p - .1, p, p + .02, p + .11), 0), u = (x, y, z, X, Y, Z, e) => V(lerp(x, X, e), lerp(y, Y, e), lerp(z, Z, e));
    // bras droit : pousse, toque, épaule en avant, main sur la poignée, puis l'air de rien
    let r1 = [-.24, -.95, .12], r2 = [-.05, -.85, .5], l1 = [.24, -.95, .12], l2 = [.05, -.85, .5]; const va = (A, x, y, z, e) => { A[0] += (x - A[0]) * e; A[1] += (y - A[1]) * e; A[2] += (z - A[2]) * e; };
    va(r1, -.16, -.16 + .1 * f, .96, pousse); va(r2, .04, .22, .97, pousse); va(l1, .16, -.16 + .1 * f, .96, pousse); va(l2, -.04, .22, .97, pousse);
    va(r1, -.2, -.3, .85, toc); va(r2, .05, .86 - .62 * k, .45 + .5 * k, toc); va(r1, -.5, -.6, -.45, elan); va(r2, -.2, .1, .8, elan); va(l1, .45, -.55, .5, elan); va(l2, -.3, .5, .7, elan);
    va(r1, -.25, -.85, -.3, rue); va(r2, .1, -.4, .8, rue); va(l1, .25, -.05, .95, rue); va(l2, -.85, .15, .4, rue); // le bras replié devant, comme un bélier
    va(l1, .3, .35, .75, sonne); va(l2, -.45, .85, -.1, sonne); va(r1, -.55, -.75, .2, sonne); va(r2, -.3, -.6, .7, sonne); // une main sur le front
    va(r1, -.15, -.45, .85, lit); va(r2, .12, .55, .8, lit); va(l1, .3, -.85, .2, lit); va(l2, -.1, -.7, .6, lit); // il suit les lettres du doigt
    va(r1, -.18, -.55, .82, tire); va(r2, .02, -.05, 1, tire);
    va(l1, .5, -.72, .1, fin); va(l2, -.72, -.45, .35, fin); va(r1, -.35, -.75, .35, fin); va(r2, .1 - .45 * sin(t * 9) * hump(t, 7.3, 7.45, 7.9, 8.1), .5, .75, fin); // main sur la hanche, l'autre balaie l'affaire
    o.arms.R[0] = u(-.24, -.95, .12, ...r1, w); o.arms.R[1] = u(-.05, -.85, .5, ...r2, w); o.arms.L[0] = u(.24, -.95, .12, ...l1, w); o.arms.L[1] = u(.05, -.85, .5, ...l2, w);
    o.fingers.R = pousse > .5 || fin > .5 ? "flat" : toc > .3 || tire > .5 ? "fist" : lit > .5 ? "point" : "loose"; o.fingers.L = pousse > .5 || sonne > .5 ? "flat" : rue > .5 ? "fist" : "loose";
    o.spine[0] = (.2 * pousse + .16 * f - .06 * toc - .2 * elan + .42 * rue - .16 * sonne + .22 * lit - .14 * tire - .07 * fin) * w; o.spine[1] = (-.25 * elan + .5 * rue) * w;
    o.head[0] = (-.05 * pousse - .15 * rue - .1 * sonne - .05 * lit + .16 * fin) * w; o.head[1] = (.25 * toc * (1 - k) + .2 * sin(t * 5) * sonne + .1 * sin((t - LIT) * 4.5) * lit - .1 * fin) * w; o.roll = (.16 * lit * sin(PI * seg(t, LIT, 5.5)) + .05 * sin(t * 8) * sonne) * w;
    o.sway = a; o.yaw = a; o.drop = (.05 * pousse + .07 * elan + .05 * rue + .03 * lit) * w; const s = sin(a), c = cos(a); o.move[0] = s * d; o.move[1] = c * d;
    // pieds : en fente pour pousser et charger, petits pas pour reculer
    const fente = .17 * max(pousse, rue, .7 * tire), pas = (ph, n) => .055 * abs(sin(n * 7 + ph)) * max(hump(t, 2.85, 3, 3.2, 3.3), hump(t, PAF + .05, PAF + .15, PAF + .4, PAF + .55), hump(t, OUVRE, OUVRE + .1, OUVRE + .5, OUVRE + .65), hump(t, TOUR, TOUR + .1, TOUR + .45, TOUR + .6), hump(t, .05, .12, .4, .5)) * w;
    for (const [F, x, z, ph] of [[o.feet.R, -.13, -fente, 0], [o.feet.L, .13, fente, PI / 2]]) { const Z = (z + recul(t - .05)) * w; F[0] = x * c + Z * s; F[1] = .125 + pas(ph, t); F[2] = -x * s + Z * c; }
    return o;
  },
};
export const FACES = { i_tirez: t => t < .6 ? "neutral" : t < 1.8 ? "effort" : t < 2.8 ? "unsure" : t < PAF ? "fierce" : t < 4.4 ? "dizzy" : t < 5.1 ? "focus" : t < 5.8 ? "surprised" : t < TOUR + .2 ? "calm" : t < 7.9 ? "proud" : "smirk" };

const BOIS = { c: fade("y", 0, 2, "#7a4a2c", "#96603a"), r: .6 }, VERT = { c: "#2f8272", r: .45 }, VERT2 = { c: "#256a5d", r: .5 }, LAITON = { c: "#f0bb45", r: .28, m: .65 };
const cadre = () => model("i_porte_cadre", k => { for (const s of [-1, 1]) k.add(rbox(.09, 2.1, .12, .012), BOIS, s * .49, 1.05, 0).add(rbox(.13, .06, .16, .01), BOIS, s * .49, .03, 0); k.add(rbox(1.12, .1, .14, .014), BOIS, 0, 2.1, 0).add(rbox(.9, .018, .13, .004), { c: "#4a2c1a", r: .8 }, 0, .01, 0); });
const battant = () => model("i_porte_battant", k => { // pivot : le gond, à x = 0 ; la porte part vers -x
  k.at(-.44, 0, 0, 0, 0, 0, 1, q => {
    q.add(rbox(.87, 2.0, .045, .01), VERT, 0, 1.035, 0); for (const z of [-1, 1]) { q.add(rbox(.66, .62, .012, .005), VERT2, 0, .46, z * .024).add(rbox(.58, .54, .012, .005), VERT, 0, .46, z * .028).add(rbox(.66, .5, .012, .005), VERT2, 0, 1.66, z * .024).add(rbox(.58, .42, .012, .005), VERT, 0, 1.66, z * .028);
      q.add(rbox(.045, .2, .01, .004), LAITON, -.36, 1.02, z * .026).add(cyl(.01, .01, .05, 12), LAITON, -.36, 1.05, z * .05, PI / 2).add(rbox(.13, .02, .02, .009), LAITON, -.31, 1.05, z * .072); }
    q.print(new THREE.PlaneGeometry(.44, .15), { w: 352, h: 120, r: .4, draw(g, w, h) { g.fillStyle = "#f4f1e6"; g.fillRect(0, 0, w, h); g.strokeStyle = "#c8281e"; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = "#c8281e"; g.font = "900 78px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("TIREZ", w / 2, h / 2 + 4); } }, .04, 1.3, -.0245, 0, PI);
    q.add(rbox(.46, .17, .008, .003), { c: "#8f2018", r: .5 }, .04, 1.3, -.02);
  });
  for (const y of [.35, 1.05, 1.75]) k.add(cyl(.014, .014, .09, 12), LAITON, 0, y, -.018); k.add(ball(.001, 4, 3), VERT, 0, 0, 0);
});
export const EFFETS = {
  i_tirez(c) {
    const g = new THREE.Group(), C = cadre(), B = battant(); g.add(C, B); B.position.x = .44; g.position.set(sin(Y0) * PORTE, 0, cos(Y0) * PORTE); g.rotation.y = Y0; g.scale.setScalar(.001); c.root.add(g);
    return { update() {}, rig(t) {
      const e = Math.max(.001, seg(t, 0, .22) * (1 - seg(t, 8.25, 8.6))); g.scale.set(e, e, e); const k = choc(t); B.rotation.y = .035 * k - 1.5 * seg(t, OUVRE, OUVRE + .75) + 1.5 * seg(t, 7.85, 8.2); C.rotation.x = .012 * k; C.rotation.z = .008 * k; // elle s'ouvre vers lui, et se referme toute seule
    }, dispose() { g.removeFromParent(); } }; // formes et matières partagées par l'atelier : rien à rendre
  },
};
export const MUSIQUES = {
  i_tirez(K) {
    POUSSES.forEach((t, i) => { K.glide(t - .06, 44 + i * 2, 41 + i * 2, .26, .8, "sawtooth"); K.souffle(t, .2, 500, 260, .5); K.kick(t, .45); }); TOCS.forEach(t => { K.kick(t, .7); K.snare(t, .22); });
    for (let i = 0; i < 9; i++) K.hat(2.9 + i * .075, false, .4 + i * .09); K.glide(3.05, 57, 74, .6, .7); K.kick(PAF, 1.5); K.snare(PAF, 1); K.kick(PAF + .03, 1.1); K.souffle(PAF, .35, 900, 200, .9); for (let i = 0; i < 5; i++) K.pluck(PAF + .25 + i * .09, 88 - (i % 2) * 5, .07, .5 - i * .08, "sine");
    [[LIT, 60], [LIT + .22, 59], [LIT + .44, 58]].forEach(([t, m]) => K.keys(t, [m, m + 4], .2, 1.1)); K.glide(LIT + .68, 57, 50, .5, .8, "triangle"); // « … ah. »
    K.pluck(5.78, 76, .05, .8); K.glide(OUVRE, 62, 70, .7, .35, "sawtooth"); K.souffle(OUVRE, .5, 300, 700, .4); [[TOUR + .25, 67], [TOUR + .4, 71], [TOUR + .55, 74], [TOUR + .85, 79]].forEach(([t, m], i) => { K.pluck(t, m, .16, 1); K.bass(t, m - 36, .14, "triangle", 700, .6); if (i === 3) { K.chord(t, [67, 71, 74], .6, 1); K.clap(t, .8); } });
  },
};
