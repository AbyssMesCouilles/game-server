// Gestes du mode Braquage (joueur et gardes). Chaque geste : { dur, held, fn(t, char, k) }.
//   play(char, "radio");                         lance un geste (départ et enchaînements souples)
//   play(char, "etrangle", { k: () => maitrise }); k : valeur suivie en direct (0 à 1)
// Les poses sont écrites dans une petite table de nombres réutilisée : rien n'est alloué pendant une partie.
import * as THREE from "three";

const { sin, cos, abs, min, max, PI, exp } = Math;
const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x, smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Avancée douce de a à b. */
const go = (t, a, b) => smooth((t - a) / (b - a));
const kick = (t, a, w) => t < a ? 0 : exp(-(t - a) / w) * min(1, (t - a) / (w * 0.25));

// ---------- Table de travail ----------
const N = 43, F = new Float32Array(N), STACK = Array.from({ length: 6 }, () => new Float32Array(N)); const ARMED = Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0, 0]); let depth = 0, fR = null, fL = null, gun = null;
const GUN = [0, 0, 0, 0, 0, 0, 0];
function reset() {
  F.fill(0); R(-0.2, -0.96, 0.06, -0.02, -0.93, 0.36); Lh(0.2, -0.96, 0.06, 0.02, -0.93, 0.36); legs(-0.05, -1, 0.02, -0.02, -1, -0.03, 0.05, -1, 0.02, 0.02, -1, -0.03); feet(-0.11, 0.125, 0, 0.11, 0.125, 0.02); F[30] = 1; F[36] = 0.065; fR = fL = null; gun = null;
}
function R(a, b, c, d, e, f) { F[0] = a; F[1] = b; F[2] = c; F[3] = d; F[4] = e; F[5] = f; }
function Lh(a, b, c, d, e, f) { F[6] = a; F[7] = b; F[8] = c; F[9] = d; F[10] = e; F[11] = f; }
function legs(a, b, c, d, e, f, g, h, i, j, k, l) { F[12] = a; F[13] = b; F[14] = c; F[15] = d; F[16] = e; F[17] = f; F[18] = g; F[19] = h; F[20] = i; F[21] = j; F[22] = k; F[23] = l; }
function feet(a, b, c, d, e, f) { F[24] = a; F[25] = b; F[26] = c; F[27] = d; F[28] = e; F[29] = f; }
/** tête (recul, côté), buste (penché, tourné), corps (baisse, penché, roulis, tour, avance). */
function head(a, b = 0) { F[31] = a; F[32] = b; }
function torso(a, b = 0) { F[33] = a; F[34] = b; }
function body(drop = 0, pitch = 0, roll = 0, spin = 0, shift = 0) { F[35] = drop; F[37] = pitch; F[38] = roll; F[39] = spin; F[41] = shift; }
function fingers(r, l) { if (r) fR = r; if (l) fL = l; }
/** Arme en main : place par rapport au buste (droite, haut, avant), puis orientation (tangage, lacet, roulis). */
function weapon(x, y, z, p = 0, w = 0, r = 0, l = 0) { GUN[6] = l; GUN[0] = x; GUN[1] = y; GUN[2] = z; GUN[3] = p; GUN[4] = w; GUN[5] = r; gun = GUN; }
/** Un membre qui part à l'opposé passe par l'avant, au lieu de se retourner d'un coup. */
function swing(S, k) { for (let i = 0; i < 12; i += 3) { const x = F[i], y = F[i + 1], z = F[i + 2], l = Math.hypot(S[i], S[i + 1], S[i + 2]), m = Math.hypot(x, y, z); if (l > 0.2 && m < 0.95 * l) F[i + 2] = z + (0.95 * l - m) * 1.3 * sin(PI * k); } }
/** Mélange vers une autre pose : k = 0 rien, 1 toute la pose. */
function to(k, fn) { if (k <= 0) return; if (k >= 1) return void fn(); const S = STACK[depth], A = ARMED[depth++], had = gun; S.set(F); if (had) for (let i = 0; i < 7; i++) A[i] = GUN[i]; fn(); for (let i = 0; i < N; i++) F[i] = S[i] + (F[i] - S[i]) * k; swing(S, k); if (had && gun) for (let i = 0; i < 7; i++) GUN[i] = A[i] + (GUN[i] - A[i]) * k; depth--; }
const breath = t => { F[33] += 0.012 * sin(t * 1.7); F[36] += 0.003 * sin(t * 1.7); };

// ---------- Attitudes ----------
const planted = () => { feet(-0.13, 0.125, -0.02, 0.13, 0.125, 0.05); };
const handsBack = () => { R(-0.34, -0.9, -0.3, 0.72, -0.5, -0.42); Lh(0.34, -0.9, -0.3, -0.72, -0.56, -0.36); };
const crossed = () => { R(-0.3, -0.86, 0.34, 0.8, 0.12, 0.55); Lh(0.3, -0.86, 0.36, -0.82, -0.02, 0.5); torso(-0.04); };
const aimed = () => { feet(-0.16, 0.125, -0.1, 0.13, 0.125, 0.16); body(0.04); R(-0.02, -0.12, 0.99, 0.16, 0.04, 0.98); Lh(-0.28, -0.34, 0.9, -0.22, 0.2, 0.95); torso(0.08); head(-0.06); fingers("grip", "hold"); weapon(0.03, -0.06, 0.42, 0, 0, 0, 1); };
const lying = (back, shift) => { F[30] = 0; body(0.855, back ? -1.52 : 1.52, 0, 0, shift); };
const onBack = (shift = 0) => { lying(true, shift); R(-0.75, -0.62, -0.12, -0.5, -0.86, 0.02); Lh(0.88, 0.2, -0.12, 0.5, 0.85, -0.1); legs(-0.16, -0.98, 0.06, -0.1, -0.99, -0.08, 0.2, -0.9, 0.36, 0.1, -0.94, -0.32); head(0.1, 0.45); torso(0); };
const onFront = (shift = 0) => { lying(false, shift); R(-0.8, 0.45, 0.1, -0.1, 0.98, 0.1); Lh(0.72, -0.66, 0.05, 0.3, -0.94, 0.12); legs(-0.12, -0.99, -0.04, -0.1, -0.99, -0.06, 0.34, -0.9, 0.2, 0.02, -0.96, -0.26); head(0.12, -0.75); torso(0); };
const kneel = (shift = 0) => { F[30] = 0; body(0.505, 0.1, 0, 0, shift); legs(-0.12, -0.95, 0.2, -0.05, -0.12, -0.99, 0.12, -0.95, 0.2, 0.05, -0.12, -0.99); R(-0.25, -0.95, 0.12, -0.1, -0.97, 0.2); Lh(0.25, -0.95, 0.12, 0.1, -0.97, 0.2); head(-0.45); torso(0.3); };
const crouch = (d = 0.42, lean = 0.35) => { body(d, lean * 0.4); torso(lean * 0.6); feet(-0.15, 0.125, -0.18, 0.15, 0.125, 0.16); };
const seated = () => { body(0.525); feet(-0.12, 0.125, 0.42, 0.12, 0.125, 0.44); R(-0.16, -0.86, 0.42, 0.1, -0.28, 0.95); Lh(0.16, -0.86, 0.42, -0.1, -0.28, 0.95); };

// ---------- Joueur ----------
const grab = k => { // bras droit autour du cou, main gauche qui verrouille le poignet
  feet(-0.2, 0.125, -0.2, 0.22, 0.125, 0.02); body(0.02, 0.02, 0, 0); torso(0.18, 0.42); head(0.02, -0.3);
  R(0.2, 0.2 + 0.05 * k, 0.94, 0.96, 0.1, -0.16); Lh(0.02, -0.3, 0.95, -0.72, 0.62, 0.22); fingers("fist", "hold");
};
const P = {};
const def = (n, dur, held, fn) => { P[n] = { dur, held, fn }; };
def("crosse", 0.55, true, t => { // armé au-dessus de l'épaule, abattu sur la tête, retour
  const a = go(t, 0, 0.2), b = go(t, 0.2, 0.29), c = go(t, 0.36, 0.55); planted(); weapon(0.1, -0.14, 0.3, 0, 0.1);
  to(a, () => { torso(-0.16, -0.5); body(-0.02); F[29] = 0.14; weapon(0.2, 0.3, 0.1, 1.15, 0.1, -0.2); R(-0.62, 0.42, 0.3, 0.1, 0.9, -0.3); Lh(0.4, -0.35, 0.8, -0.2, 0.3, 0.9); head(0.05, 0.3); });
  to(b, () => { torso(0.42, 0.42); body(0.08, 0.06); feet(-0.12, 0.125, -0.14, 0.12, 0.125, 0.28); weapon(0.02, 0.12, 0.56, 0.35, 0.25, 0.1); R(-0.05, 0.1, 0.99, 0.12, 0.05, 0.98); Lh(0.35, -0.7, 0.4, -0.2, -0.1, 0.95); head(0.1, -0.2); });
  to(c, () => { planted(); torso(0.05); body(0); weapon(0.1, -0.14, 0.3, 0, 0.1); R(-0.15, -0.8, 0.5, 0.05, 0.1, 0.99); });
});
def("poing", 0.6, false, t => {
  const a = go(t, 0, 0.2), b = go(t, 0.2, 0.3), c = go(t, 0.38, 0.6), G = () => { planted(); R(-0.3, -0.85, 0.35, 0.2, 0.75, 0.6); Lh(0.3, -0.8, 0.5, -0.2, 0.75, 0.6); fingers("fist", "fist"); }; G();
  to(a, () => { torso(-0.1, -0.62); R(-0.6, 0.35, -0.35, -0.1, 0.85, 0.4); F[24] = -0.16; F[26] = -0.16; });
  to(b, () => { torso(0.38, 0.62); body(0.07); feet(-0.12, 0.125, -0.12, 0.12, 0.125, 0.3); R(0.06, 0.22, 0.97, 0.2, -0.1, 0.97); }); to(c, G);
});
def("saisie", 0.55, false, t => { planted(); body(0.03); to(go(t, 0, 0.26), () => { torso(0.12, 0.2); R(-0.5, 0.1, 0.85, 0.1, 0.45, 0.88); Lh(0.5, -0.1, 0.85, 0, 0.4, 0.9); feet(-0.16, 0.125, -0.12, 0.16, 0.125, 0.12); fingers("hold", "hold"); }); to(go(t, 0.22, 0.52), () => grab(0.4)); });
def("etrangle", Infinity, false, (t, c, k) => { grab(k); const s = 1 - k, a = sin(t * 7.5), b = sin(t * 4.6 + 1); F[34] += 0.16 * s * b; F[38] += (0.05 + 0.05 * s) * b * (0.3 + s); F[37] -= 0.05 + 0.08 * k; F[33] += 0.04 * a * s; F[35] += 0.05 * k + 0.02 * abs(a) * s; F[4] -= 0.35 * max(0, s - 0.6); F[10] += 0.08 * a; head(0.04 + 0.08 * k, -0.3 + 0.12 * b * s); F[26] -= 0.08 * k; });
def("relache", 1.3, false, t => { grab(1); to(go(t, 0, 0.75), () => { crouch(0.36, 0.95); feet(-0.24, 0.125, -0.2, 0.24, 0.125, 0.14); torso(0.6); R(-0.05, -0.62, 0.78, 0.2, -0.55, 0.8); Lh(0.05, -0.62, 0.78, -0.2, -0.55, 0.8); head(0.25); fingers("hold", "hold"); }); to(go(t, 0.85, 1.3), () => { reset(); planted(); }); });
def("perdu", 0.9, false, t => { grab(0); to(go(t, 0.02, 0.2), () => { torso(-0.35, -0.2); body(0.08, -0.2, 0, 0, -0.3); feet(-0.16, 0.125, -0.52, 0.16, 0.16, -0.22); R(-0.75, 0.2, 0.6, -0.35, 0.75, 0.5); Lh(0.8, 0.1, 0.55, 0.4, 0.7, 0.55); head(0.2); fingers("flat", "flat"); }); to(go(t, 0.35, 0.9), () => { planted(); feet(-0.15, 0.125, -0.4, 0.15, 0.125, -0.24); body(0.05, 0, 0, 0, -0.3); torso(0.12); head(0); R(-0.35, -0.75, 0.5, 0, 0.1, 0.98); Lh(0.35, -0.75, 0.5, 0, 0.1, 0.98); }); });
def("sac", Infinity, false, t => { const a = 0.5 + 0.5 * sin(t * 5), b = 0.5 + 0.5 * sin(t * 5 + PI); crouch(0.36, 0.7); torso(0.42, 0.18 * sin(t * 5)); head(0.1, 0.1 * sin(t * 2.5)); R(-0.2 - 0.2 * a, -0.68 + 0.35 * a, 0.62, 0.22 - 0.3 * a, -0.62 + 0.55 * a, 0.7); Lh(0.2 + 0.2 * b, -0.68 + 0.35 * b, 0.62, -0.22 + 0.3 * b, -0.62 + 0.55 * b, 0.7); fingers("hold", "hold"); });
def("lancer", 0.8, false, t => { const a = go(t, 0, 0.32), b = go(t, 0.34, 0.46), c = go(t, 0.56, 0.8); planted(); to(a, () => { torso(-0.18, -0.6); R(-0.72, 0.2, -0.45, -0.1, 0.92, -0.2); Lh(0.25, 0.1, 0.95, 0.05, 0.25, 0.96); feet(-0.14, 0.125, -0.24, 0.12, 0.125, 0.16); head(0.12, 0.45); fingers("hold", "flat"); }); to(b, () => { torso(0.35, 0.5); R(0.05, 0.12, 0.98, 0.12, -0.25, 0.95); Lh(0.4, -0.7, 0.1, 0.2, -0.4, 0.8); feet(-0.14, 0.14, -0.2, 0.12, 0.125, 0.26); head(0.05, -0.2); fingers("flat", "hold"); }); to(c, () => { reset(); planted(); }); });
P.lancer.lache = 0.42;
def("crochet", Infinity, false, t => { crouch(0.44, 0.35); const a = sin(t * 9) * (sin(t * 1.3) > 0 ? 1 : 0.2); R(-0.16, -0.62, 0.72, 0.16, 0.3 + 0.03 * a, 0.92); Lh(0.16, -0.62, 0.72, -0.16, 0.26 - 0.03 * a, 0.92); head(-0.05 + 0.03 * sin(t * 0.9), 0.16 * sin(t * 0.7)); fingers("hold", "hold"); });
let step = 0, stepT = 0;
def("porter", Infinity, false, (t, c) => { // corps ou gros sac sur l'épaule droite ; les pas suivent la vitesse du personnage
  const S = c?.gesture, v = min(4, abs(c?.moveSpeed ?? c?.prevSpeed ?? 0)), w = clamp(v / 1.2); if (S) { S.step = (S.step || 0) + clamp(t - (S.stepT || 0)) * (2.6 + v * 2.1) * w; S.stepT = t; step = S.step; } else { step += (t - stepT) * 6; stepT = t; }
  const s = sin(step), k = cos(step), len = 0.12 + 0.09 * v; planted(); body(0.05 + 0.02 * w * abs(k), 0.06, -0.05 + 0.03 * s * w); torso(0.16, 0.08 * s * w); head(0.12, 0.1);
  feet(-0.12, 0.125 + 0.1 * w * max(0, k), len * s * w - 0.02, 0.12, 0.125 + 0.1 * w * max(0, -k), -len * s * w + 0.02); R(-0.34, 0.02, 0.92, 0.12, 0.92, 0.1); Lh(0.36, -0.86, 0.3 - 0.25 * s * w, 0.1, -0.55, 0.85); fingers("hold", "hold");
});
P.porter.walk = true;

// ---------- Gardes ----------
def("garde", Infinity, false, (t, c) => { const v = (c?.gestureSeed ?? 0) % 3; feet(-0.15, 0.125, 0, 0.15, 0.125, 0.03); if (v === 1) crossed(); else if (v === 2) { R(-0.25, -0.92, 0.26, 0.62, -0.62, 0.5); Lh(0.25, -0.92, 0.26, -0.62, -0.66, 0.46); } else handsBack(); head(0.02 * sin(t * 0.6), 0.55 * sin(t * 0.37) * smooth(abs(sin(t * 0.21)) * 1.6)); F[38] += 0.015 * sin(t * 0.45); breath(t); });
def("etrangleV", Infinity, false, (t, c, k) => { const s = 1 - k, a = sin(t * 9), b = sin(t * 6.3 + 1), e = sin(t * 4.6 + 1); body(0.05 + 0.13 * k + 0.02 * abs(a) * s, -0.1 - 0.05 * k, 0.07 * e * (0.25 + s)); torso(-0.14 + 0.08 * a * s, 0.2 * b * s); head(0.28 - 0.1 * k, 0.28 * b * s);
  R(-0.42, -0.45 - 0.35 * k, 0.7, 0.45, 0.82 - 0.2 * k, 0.12 + 0.12 * a * s); Lh(0.42 + 0.35 * s * max(0, b), -0.45 - 0.35 * k + 0.5 * s * max(0, b), 0.7, -0.45, 0.82 - 0.2 * k, 0.12 - 0.12 * a * s); fingers("hold", "hold"); feet(-0.13, 0.125 + 0.13 * s * max(0, a), 0.08 + 0.12 * s * max(0, a), 0.13, 0.125 + 0.13 * s * max(0, -a), 0.1 + 0.12 * s * max(0, -a));
  to(go(k, 0.82, 1), () => { body(0.2, -0.08, 0.05); torso(0.02); head(-0.5, 0.25); R(-0.18, -0.97, 0.12, -0.04, -0.97, 0.2); Lh(0.18, -0.97, 0.12, 0.04, -0.97, 0.2); }); });
def("effondre", 1.25, false, t => { body(0.2, -0.05); head(-0.45, 0.2); R(-0.18, -0.97, 0.12, -0.04, -0.97, 0.2); Lh(0.18, -0.97, 0.12, 0.04, -0.97, 0.2); to(go(t, 0, 0.55), () => kneel(0.16)); to(go(t, 0.5, 1.12), () => onFront(0.72)); const j = kick(t, 1.08, 0.08); F[35] -= 0.02 * j; });
def("ko", Infinity, false, t => { onFront(0.72); F[33] = 0.012 * sin(t * 1.4); });
def("mort_tete", 1.05, false, t => { head(0.75 * go(t, 0, 0.07), 0.2); torso(-0.12 * go(t, 0, 0.08)); to(go(t, 0.06, 0.46), () => { kneel(-0.05); head(0.35, 0.3); torso(-0.1); body(0.485, -0.35, 0.06); }); to(go(t, 0.34, 0.82), () => onBack(-0.1)); F[35] -= 0.03 * kick(t, 0.8, 0.07); });
def("mort_corps", 1.2, false, t => { to(go(t, 0, 0.16), () => { torso(0.45, 0.25); body(0.08, 0.1); R(-0.2, -0.75, 0.5, 0.85, 0.15, 0.4); Lh(0.35, -0.8, 0.4, -0.8, 0.1, 0.5); head(-0.3); fingers("hold", "hold"); feet(-0.14, 0.125, -0.14, 0.13, 0.125, 0.04); }); to(go(t, 0.18, 0.62), () => { kneel(0.05); R(-0.2, -0.75, 0.5, 0.85, 0.15, 0.4); }); to(go(t, 0.55, 1.05), () => onFront(0.7)); });
def("touche", 0.45, false, t => { const k = go(t, 0, 0.07) * (1 - go(t, 0.14, 0.45)); to(k, () => { torso(-0.24, -0.4); head(0.22, 0.25); body(0.05, -0.08); R(-0.55, -0.6, 0.35, 0.2, 0.5, 0.8); Lh(0.4, -0.75, 0.45, -0.7, 0.35, 0.6); }); });
def("surpris", 0.8, false, t => { const k = go(t, 0, 0.11) * (1 - go(t, 0.42, 0.8)); planted(); to(k, () => { torso(-0.2); head(0.14); body(-0.02, -0.05, 0, 0, -0.06); R(-0.62, -0.55, 0.5, -0.15, 0.75, 0.62); Lh(0.62, -0.55, 0.5, 0.15, 0.75, 0.62); fingers("flat", "flat"); feet(-0.17, 0.125, -0.14, 0.17, 0.15, 0.02); }); });
def("suspect", 2.6, false, t => { const k = go(t, 0, 0.45) * (1 - go(t, 2.2, 2.6)); planted(); to(k, () => { torso(0.26, 0.25 * sin(t * 1.5)); body(0.04, 0.05); head(0.12, 0.3 * sin(t * 1.5)); R(-0.68, 0.02, 0.72, 0.62, 0.76, 0.12); Lh(0.3, -0.9, 0.1, 0.05, -0.6, 0.75); fingers("flat", "hold"); feet(-0.13, 0.125, -0.14, 0.13, 0.125, 0.16); }); });
def("cherche", Infinity, false, t => { const a = sin(t * 1.3), k = smooth(abs(a) * 1.5) * Math.sign(a); body(0.08); torso(0.14, 0.42 * k); head(-0.08 + 0.1 * sin(t * 0.8), 0.75 * k); feet(-0.16, 0.125, -0.08, 0.15, 0.125, 0.12); R(-0.32, -0.78, 0.46, 0.08, -0.05, 0.99); Lh(0.42, -0.72, 0.42, -0.1, 0.1, 0.98); fingers("hold", "flat"); });
def("degaine", 0.8, true, t => { planted(); weapon(0.2, -0.52, 0.02, -1.35, 0, 0); to(go(t, 0, 0.24), () => { R(-0.42, -0.8, -0.35, -0.05, -0.98, 0.1); Lh(0.4, -0.6, 0.6, -0.25, 0.1, 0.95); torso(0.1, -0.2); body(0.03); fingers("grip", "flat"); }); to(go(t, 0.28, 0.66), aimed); });
def("tire", 0.34, true, t => { aimed(); const k = kick(t, 0, 0.07); F[33] -= 0.12 * k; F[31] += 0.05 * k; GUN[2] -= 0.05 * k; GUN[3] += 0.22 * k; F[1] += 0.1 * k; F[4] += 0.12 * k; });
def("gardeArme", Infinity, true, (t, c) => { feet(-0.15, 0.125, -0.03, 0.15, 0.125, 0.05); R(-0.4, -0.8, 0.3, 0.5, 0.05, 0.86); Lh(0.3, -0.75, 0.55, -0.45, 0.25, 0.85); fingers("grip", "hold"); weapon(0.1, -0.3, 0.17, -0.5, 0.95); head(0.02 * sin(t * 0.6), 0.5 * sin(t * 0.37) * smooth(abs(sin(t * 0.21)) * 1.6)); F[38] += 0.012 * sin(t * 0.45); breath(t); });
def("vise", Infinity, true, t => { aimed(); breath(t); });
def("radio", 3.4, false, t => { const k = go(t, 0, 0.35) * (1 - go(t, 3, 3.4)), s = sin(t * 5) * 0.03; planted(); to(k, () => { R(-0.4, -0.72, 0.52, 0.42, 0.88, 0.14); Lh(0.3, -0.9, -0.1, -0.1, -0.7, 0.6); head(-0.12 + s, -0.22); torso(0.03, 0.06 * sin(t * 1.1)); fingers("hold", "hold"); }); });
def("discute", Infinity, false, (t, c) => { const role = c?.gestureRole ?? 0, p = t + role * 2.6, talk = smooth(sin(p * 1.21) * 2.2 + 0.5), a = sin(p * 3.1), b = sin(p * 2.3 + 1); feet(-0.13, 0.125, -0.02, 0.14, 0.125, 0.06 - 0.1 * role); if (role) crossed(); else { R(-0.3, -0.9, 0.2, 0.1, -0.7, 0.7); }
  to(talk, () => { R(-0.35, -0.82, 0.4, 0.12 - 0.3 * a, 0.15 + 0.35 * a, 0.9); Lh(0.35, -0.85, 0.36, 0.05 + 0.25 * b, -0.05 + 0.3 * b, 0.95); head(0.03 * a, 0.12 * b); torso(0.05, 0.08 * b); }); to((1 - talk) * 0.7, () => head(-0.07 + 0.06 * sin(p * 5) * smooth(sin(p * 0.9)), 0.05)); F[38] += 0.02 * b; breath(t); fingers("hold", "hold"); });
def("telephone", Infinity, false, t => { const g = sin(t * 1.7); planted(); R(-0.42, -0.62, 0.42, 0.24, 0.96, -0.08); Lh(0.3, -0.82, 0.35, -0.3 + 0.2 * g, -0.05 + 0.2 * g, 0.9); head(-0.02 + 0.03 * sin(t * 3), 0.1 * sin(t * 0.5)); torso(0.02, 0.08 * sin(t * 0.45)); F[38] += 0.015 * g; fingers("hold", "hold"); breath(t); });
def("fume", Infinity, false, t => { const c = t % 5.2, k = go(c, 0.4, 1.1) * (1 - go(c, 1.9, 2.6)); planted(); R(-0.3, -0.88, 0.3, 0.05, -0.55, 0.82); Lh(0.32, -0.92, 0.12, -0.75, -0.3, 0.5); to(k, () => { R(-0.4, -0.66, 0.56, 0.42, 0.86, 0.2); head(0.05); }); to(go(c, 2.5, 3) * (1 - go(c, 3.8, 4.4)), () => head(0.22, 0.15)); fingers("vee", "hold"); breath(t); });
def("cafe", Infinity, false, t => { const c = t % 4.6, k = go(c, 1, 1.6) * (1 - go(c, 2.3, 2.9)); planted(); R(-0.22, -0.88, 0.4, 0.18, 0.2, 0.96); Lh(0.3, -0.95, 0.05, -0.35, -0.6, 0.55); to(k, () => { R(-0.3, -0.55, 0.76, 0.35, 0.82, 0.02); head(0.16); }); fingers("cup", "hold"); breath(t); });
def("montre", 1.9, false, t => { const k = go(t, 0, 0.35) * (1 - go(t, 1.45, 1.9)); planted(); to(k, () => { Lh(0.36, -0.7, 0.55, -0.72, 0.42, 0.55); R(-0.25, -0.75, 0.6, 0.72, 0.1, 0.62); head(-0.34, 0.12); torso(0.05); fingers("hold", "fist"); }); });
def("lampe", Infinity, false, t => { const a = sin(t * 0.95), b = sin(t * 0.61); feet(-0.14, 0.125, -0.06, 0.14, 0.125, 0.08); body(0.03); R(-0.36 + 0.3 * a, -0.5, 0.72, 0.1 + 0.42 * a, 0.06 + 0.16 * b, 0.98); Lh(0.3, -0.92, 0.15, 0.05, -0.65, 0.75); torso(0.08, 0.3 * a); head(-0.04 + 0.1 * b, 0.36 * a); fingers("handle", "hold"); breath(t); });
def("verifie", 2, false, t => { const k = go(t, 0, 0.4) * (1 - go(t, 1.6, 2)), a = sin(t * 13) * go(t, 0.45, 0.6) * (1 - go(t, 1.3, 1.45)); planted(); to(k, () => { R(-0.16, -0.66, 0.72, 0.08, 0.02 + 0.06 * a, 0.99); torso(0.16 + 0.03 * a, 0.15); head(-0.14, 0.1); Lh(0.4, -0.6, 0.6, 0, 0.42, 0.9); fingers("handle", "flat"); feet(-0.13, 0.125, -0.08, 0.13, 0.125, 0.14); }); });
def("assis", Infinity, false, t => { seated(); head(0.02 * sin(t), 0.3 * sin(t * 0.33)); breath(t); });
def("clavier", Infinity, false, t => { seated(); const a = sin(t * 12), b = sin(t * 14.3 + 1); R(-0.12, -0.68, 0.62, 0.08, -0.02 + 0.035 * a, 0.99); Lh(0.12, -0.68, 0.62, -0.08, -0.02 + 0.035 * b, 0.99); torso(0.1); head(-0.06, 0.12 * sin(t * 0.6)); fingers("hold", "hold"); });
def("ecrans", Infinity, false, t => { seated(); const c = t % 7, k = go(c, 3, 3.6) * (1 - go(c, 5.4, 6)); torso(-0.1, 0.1 * sin(t * 0.4)); head(0.04, 0.42 * sin(t * 0.55)); Lh(0.3, -0.75, 0.5, -0.3, -0.2, 0.9); to(k, () => { torso(0.24); R(-0.1, -0.4, 0.9, 0.05, 0.12, 0.99); }); breath(t); });
def("dort", Infinity, false, t => { seated(); body(0.545, -0.1); torso(-0.02 + 0.03 * sin(t * 1.1)); head(-0.62 + 0.05 * sin(t * 1.1), 0.22); R(-0.25, -0.86, 0.36, 0.72, -0.1, 0.62); Lh(0.25, -0.86, 0.36, -0.72, -0.16, 0.62); feet(-0.16, 0.125, 0.52, 0.18, 0.125, 0.56); });
def("ennui", Infinity, false, t => { const c = t % 9, k = go(c, 2, 2.6) * (1 - go(c, 4.4, 5)); feet(-0.12, 0.125, -0.02, 0.16, 0.125, 0.09); R(-0.25, -0.96, -0.02, 0.05, -0.93, 0.32); Lh(0.42, -0.85, -0.2, -0.78, -0.45, 0.25); body(0.015, 0, 0.045 * sin(t * 0.35)); head(-0.1, 0.35 * sin(t * 0.5)); to(k, () => { R(-0.42, -0.35, 0.8, 0.5, 0.84, 0.02); head(0.22); torso(-0.1); fingers("flat"); }); breath(t); });
def("etire", 2.8, false, t => { const k = go(t, 0, 0.8) * (1 - go(t, 2, 2.8)); planted(); to(k, () => { R(-0.42, 0.88, -0.02, 0.3, 0.92, -0.1); Lh(0.42, 0.88, -0.02, -0.3, 0.92, -0.1); torso(-0.26, 0.12 * sin(t * 2)); head(0.26); body(-0.02); fingers("flat", "flat"); }); });
def("inspecte", Infinity, false, t => { const c = t % 8, k = go(c, 3, 3.8) * (1 - go(c, 6, 6.8)); planted(); handsBack(); torso(0.12); head(0.05 + 0.08 * sin(t * 0.7), 0.24 * sin(t * 0.5)); to(k, () => { torso(0.34); body(0.03, 0.08); head(0.14, 0.2 * sin(t)); R(-0.32, -0.55, 0.66, 0.5, 0.78, 0.36); Lh(0.36, -0.85, 0.2, -0.75, -0.05, 0.6); fingers("hold", "hold"); }); breath(t); });
def("balai", Infinity, false, t => { const a = sin(t * 2.6); feet(-0.14, 0.125, -0.12, 0.14, 0.125, 0.14); body(0.05); torso(0.24, 0.24 * a); head(-0.16, 0.12 * a); R(-0.3 + 0.18 * a, -0.55, 0.72, 0.42, 0.2, 0.86); Lh(0.3 + 0.18 * a, -0.86, 0.42, -0.12 + 0.16 * a, -0.8, 0.5); fingers("handle", "handle"); });
def("sert", Infinity, false, t => { const c = t % 5, k = go(c, 0.6, 1.2) * (1 - go(c, 2.6, 3.2)), a = sin(t * 9); planted(); torso(0.12); head(-0.22, 0.05); R(-0.24, -0.78, 0.56, 0.3 + 0.12 * a, 0.12 + 0.08 * sin(t * 9 + 1.5), 0.92); Lh(0.24, -0.78, 0.56, -0.32, 0.06, 0.92); to(k, () => { R(-0.52, -0.2, 0.8, 0.3, 0.25, 0.92); head(-0.26, -0.1); }); fingers("hold", "cup"); });
def("porte", Infinity, false, t => { F[30] = 0; body(-0.56, 2.55, 0, 0, 0); legs(-0.1, 0.55, 0.84, -0.05, 0.25, 0.97, 0.1, 0.55, 0.84, 0.05, 0.25, 0.97); const s = 0.05 * sin(t * 5); R(-0.2, 0.85, 0.5 + s, 0, 0.8, 0.6); Lh(0.2, 0.85, 0.5 - s, 0, 0.8, 0.6); head(-0.35, 0.1); torso(0.35); });
def("mains", Infinity, false, t => { planted(); const s = 0.03 * sin(t * 8); R(-0.72, 0.3, 0.35 + s, 0.05, 0.98, 0.1); Lh(0.72, 0.3, 0.35 - s, -0.05, 0.98, 0.1); torso(-0.08); head(0.04, 0.1 * sin(t * 2)); fingers("flat", "flat"); breath(t * 2); });
for (const n of ["effondre", "mort_tete", "mort_corps"]) P[n].reste = true;
/** Tous les gestes. reste : la dernière image est gardée (corps au sol) jusqu'au geste suivant. walk : le personnage peut marcher pendant le geste. */
export const POSES = P;

// ---------- Duos ----------
/** Placement des deux personnages : la victime est posée à dist mètres DEVANT le joueur, même orientation (yaw en plus), dy en hauteur, dx vers sa gauche.
 *  add : à ajouter pour un skin de joueur très large (épaisseur du torse en mètres, facultatif, voir gripDist). */
export const GRIP = { saisie: { dist: 0.31, dx: 0.02, dy: 0, yaw: 0 }, etrangle: { dist: 0.31, dx: 0.02, dy: 0, yaw: 0 }, relache: { dist: 0.34, dx: 0, dy: 0, yaw: 0 }, crosse: { dist: 0.78, dx: 0, dy: 0, yaw: 0 }, poing: { dist: 0.72, dx: 0, dy: 0, yaw: 0 }, porte: { dist: 0.02, dx: -0.2, dy: 0, yaw: PI } };
/** Distance conseillée selon la carrure du joueur (corpulent : +4 cm au plus, les bras restent autour du cou). */
export const gripDist = (nom, char) => GRIP[nom].dist + min(0.04, max(0, ((char?.model?.depth || 0.24) - 0.24) * 0.5));
const gv = new THREE.Vector3();
/** Place la victime par rapport au joueur (racines des deux personnages). */
export function placeDuo(nom, joueur, victime) { const g = GRIP[nom], y = joueur.root.rotation.y; gv.set(g.dx, g.dy, gripDist(nom, joueur)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, y).add(joueur.root.position); victime.root.position.copy(gv); victime.root.rotation.y = y + g.yaw; }
/** Objet tenu pendant un geste : [nom dans PROPS, main]. */
export const POSE_PROPS = { telephone: ["telephone", "Right"], radio: ["talkie", "Right"], cafe: ["tasse", "Right"], lampe: ["lampe", "Right"], fume: ["cigarette", "Right"], balai: ["balai", "Left"], sert: ["verre", "Left"] };

const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pq = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
/** Colle un objet (enfant de char.root) dans la main, à appeler chaque image après char.update. Le balai suit les deux mains. */
export function holdProp(char, nom, mesh) {
  const h = POSE_PROPS[nom]; if (!h) return; char.handFrame(h[1], pa, pq);
  if (h[0] === "balai") { char.handFrame("Right", pb, pq); mesh.quaternion.setFromUnitVectors(DOWN, pa.sub(pb).normalize()); mesh.position.copy(pb).addScaledVector(pa, 0.62); mesh.updateMatrixWorld(); return; }
  mesh.quaternion.copy(pq); mesh.position.copy(pa).add(pb.set(0, 0.02, 0).applyQuaternion(pq)); mesh.updateMatrixWorld();
}

// ---------- Lecture ----------
const newOut = () => { const v = () => new THREE.Vector3(); return { v: { arms: { R: [v(), v()], L: [v(), v()] }, legs: { R: [v(), v()], L: [v(), v()] }, feet: { R: [0, 0, 0], L: [0, 0, 0] }, feetW: 1, flat: 0.3, head: [0, 0], spine: [0, 0], drop: 0, bob: 0, pitch: 0, roll: 0, spin: 0, sway: 0, shift: 0, fingers: null, gun: null }, f: { R: "hold", L: "hold" }, cur: new Float32Array(N), from: new Float32Array(N), gun: [0, 0, 0, 0, 0, 0, 0], name: null, last: -1, at: -10, mixIn: 0 }; };
const PARTS = [["arms", "R", 0], ["arms", "L", 6], ["legs", "R", 12], ["legs", "L", 18]];
/** Pose du geste nom à l'instant t (objet réutilisé, propre à chaque personnage). k : maîtrise, pour les duos. */
export function poseAt(nom, t, char, k = 1) {
  const S = char ? (char.gesture ||= newOut()) : (poseAt.solo ||= newOut()), o = S.v, now = performance.now() / 1000, L = S.cur;
  if (S.name !== nom || t < S.last) { const linked = S.name && now - S.at < 0.25; if (linked) S.from.set(L); S.mixIn = linked ? 0.2 : 0; S.name = nom; S.step = 0; S.stepT = 0; } S.last = t; S.at = now;
  reset(); depth = 0; P[nom].fn(t, char, clamp(k)); const m = S.mixIn ? smooth(t / S.mixIn) : 1; if (m < 1) for (let i = 0; i < N; i++) L[i] = S.from[i] + (F[i] - S.from[i]) * m; else L.set(F);
  for (const [a, b, i] of PARTS) { o[a][b][0].set(L[i], L[i + 1], L[i + 2]).normalize(); o[a][b][1].set(L[i + 3], L[i + 4], L[i + 5]).normalize(); }
  for (let i = 0; i < 3; i++) { o.feet.R[i] = L[24 + i]; o.feet.L[i] = L[27 + i]; } o.feetW = L[30]; o.flat = L[30] > 0.6 ? 0.3 : 0;
  o.head[0] = L[31]; o.head[1] = L[32]; o.spine[0] = L[33]; o.spine[1] = L[34]; o.drop = L[35]; o.bob = L[36]; o.pitch = L[37]; o.roll = L[38]; o.spin = L[39]; o.sway = L[40]; o.shift = L[41];
  S.f.R = fR || "hold"; S.f.L = fL || "hold"; o.fingers = S.f; if (gun) { for (let i = 0; i < 7; i++) S.gun[i] = gun[i]; o.gun = S.gun; } else o.gun = null; return o;
}
/** Lance un geste. opts : { k (nombre ou fonction), role (0 ou 1, « discute »), dur, end } */
export function play(char, nom, { k = 1, role = 0, dur, end = null } = {}) {
  if (nom === "garde" && char.held?.userData?.fore != null) nom = "gardeArme"; // fusil en main : garde l'arme devant soi
  const p = P[nom]; if (!p) return false; char.gestureRole = role; char.gestureSeed ??= Math.floor(Math.random() * 99);
  char.playPose(nom, (t, c) => poseAt(nom, t, c, typeof k === "function" ? k() : k), { dur: dur ?? (p.reste ? Infinity : p.dur), held: p.held, end }); if (char.overlay && p.walk) char.overlay.walk = true; return true;
}
