// Expressions du visage (skins qui ont un visage) : de petits os portent les yeux (ouverture), les sourcils (hauteur,
// froncement), les pupilles (regard) et la bouche en trois morceaux (ouverture, sourire, largeur). Rien n'est calculé
// au repos : seulement pendant une emote, un soin, ou au salon (clignements).
//
// Paramètres d'une expression : eye [droit, gauche] (0 fermé, 1 normal, >1 écarquillé), up [droit, gauche] (sourcils
// levés, -1…1), knit (froncés >0, inquiets <0), open (bouche ouverte 0…1), smile (-1…1), wide (largeur de la bouche),
// gx / gy (regard), talk (bouche qui bouge, vitesse).

import { ATELIER_FACES } from "./sugarAtelierEmotes.js";
import { SPECTACLE_FACES } from "./sugarSpectacle.js";
import { V3_FACES } from "./vague3/emotes.js";
import { DEMANDE_FACES } from "./demandeEmotes.js";
const E = (o) => ({ eye: [1, 1], up: [0, 0], knit: 0, open: 0, smile: 0, wide: 1, gx: 0, gy: 0, talk: 0, ...o });
export const EXPR = {
  neutral: E({}),
  kawaii: E({ eye:[1.04,1.04], up:[.31,.39], smile:1, wide:1.28, open:.46 }),
  glut: E({ eye:[.95,.035], up:[-.55,-.72], knit:.97, open:.11, smile:-.18, wide:.69, gx:.14 }),
  happy: E({ eye: [0.9, 0.9], up: [0.2, 0.2], smile: 0.75, open: 0.12, wide: 1.1 }),
  joy: E({ eye: [1.1, 1.1], up: [0.6, 0.6], smile: 0.9, open: 0.6, wide: 1.15 }),
  laugh: E({ eye: [0.18, 0.18], up: [0.35, 0.35], smile: 1, open: 0.7, wide: 1.25, talk: 15 }),
  hype: E({ eye: [0.06, 0.06], up: [0.7, 0.7], knit: -0.2, smile: 0.45, open: 0.5, wide: 0.95 }),   // « ce son est incroyable »
  sing: E({ eye: [0.55, 0.55], up: [0.45, 0.45], smile: 0.3, open: 0.35, wide: 0.9, talk: 7 }),
  cool: E({ eye: [0.72, 0.72], up: [0.05, 0.25], knit: 0.1, smile: 0.45, wide: 1.05 }),
  proud: E({ eye: [0.85, 0.85], up: [-0.1, -0.1], knit: 0.25, smile: 0.35, wide: 1.05 }),
  fierce: E({ eye: [0.72, 0.72], up: [-0.35, -0.35], knit: 0.85, smile: -0.35, open: 0.3, wide: 1.15 }),
  sad: E({ eye: [0.55, 0.55], up: [0.15, 0.15], knit: -0.7, smile: -0.65, wide: 0.9, gy: -0.6 }),
  surprised: E({ eye: [1.3, 1.3], up: [0.95, 0.95], open: 0.65, wide: 0.62 }),
  awe: E({ eye: [1.2, 1.2], up: [0.8, 0.8], open: 0.45, wide: 0.7, gy: 1 }),
  cheeky: E({ eye: [0.05, 1], up: [-0.15, 0.55], smile: 0.85, open: 0.08, wide: 1.1 }),               // clin d'œil
  unsure: E({ eye: [0.95, 0.95], up: [0.55, 0.3], knit: -0.35, smile: -0.25, wide: 0.88, gx: 0.6 }),
  serein: E({ eye: [0.72, 0.72], up: [0.08, 0.08], smile: 0.35 }),
  calm: E({ eye: [0.04, 0.04], up: [0.12, 0.12], smile: 0.28 }),
  effort: E({ eye: [0.35, 0.35], up: [-0.1, -0.1], knit: 0.6, smile: -0.3, open: 0.3, wide: 1.25 }),
  dizzy: E({ eye: [0.75, 0.75], up: [0.5, 0.5], open: 0.5, wide: 0.7 }),
  scared: E({ eye: [1.3, 1.3], up: [0.85, 0.85], knit: -0.45, open: 0.4, wide: 0.82, smile: -0.4 }),
  sleepy: E({ eye: [0.03, 0.03], open: 0.12, wide: 0.8 }),
  cold: E({ eye: [0.7, 0.7], up: [0.2, 0.2], knit: -0.3, open: 0.12, wide: 1.1, talk: 26 }),
  talk: E({ smile: 0.15, open: 0.12, talk: 10 }),
  pout: E({ eye: [0.6, 0.6], up: [0.3, 0.3], open: 0.12, wide: 0.5, smile: 0.1 }),
  robot: E({ eye: [1.15, 1.15], smile: 0, open: 0, wide: 1.2 }),
  zombie: E({ eye: [0.6, 0.6], up: [-0.2, -0.2], knit: 0.3, open: 0.55, wide: 0.9, smile: -0.2, gy: -0.3 }),
  // réactions en partie
  pain: E({ eye: [0.18, 0.28], up: [-0.25, 0.1], knit: 0.95, open: 0.5, wide: 1.25, smile: -0.7 }),     // touché
  focus: E({ eye: [0.6, 0.66], up: [-0.18, -0.12], knit: 0.5, smile: -0.08, wide: 0.85 }),               // en visée
  smirk: E({ eye: [0.78, 0.86], up: [0.05, 0.4], smile: 0.65, wide: 1.05, gx: 0.25 }),                    // après un kill
  shout: E({ eye: [0.72, 0.72], up: [-0.3, -0.3], knit: 0.85, open: 0.8, wide: 1.1, smile: -0.35 }),
  dead: E({ eye: [0.02, 0.02], up: [0.1, 0.1], knit: -0.2, open: 0.32, wide: 0.9, smile: -0.25 }),
};

/** Visage au calme, vivant : regard qui bouge par petites saccades, sourcils qui se lèvent parfois, léger sourire qui
 *  va et vient, bouche qui suit la respiration (tout est tiré au hasard, propre à chaque visage). */
export function idleFace(F, t) {
  const I = F.idle ||= { next: 0, gx: 0, gy: 0, upT: -1, smile: 0.06, f: E({}) };
  if (t > I.next) {
    I.next = t + 0.6 + Math.random() * 2.4; I.gx = (Math.random() - 0.5) * 0.9; I.gy = (Math.random() - 0.5) * 0.5;
    if (Math.random() < 0.22) I.upT = t + 0.5 + Math.random() * 0.6; I.smile = Math.random() < 0.3 ? 0.28 : 0.05;
  }
  const f = I.f; f.gx = I.gx; f.gy = I.gy; f.up[0] = f.up[1] = t < I.upT ? 0.4 : 0; f.smile = I.smile; f.open = 0.025 + 0.025 * Math.sin(t * 1.6);
  return f;
}

// Emote → expression (une fonction quand le visage change pendant l'emote)
const at = (t, a, b) => t >= a && t < b;
const EMOTE_FACE = {
  wave: "happy", dance: "joy", mdr: "laugh", takel: "cheeky", pullups: "effort", sit: "calm", moonwalk: "cool",
  dj: "cool", chicken: "joy", zombie: "zombie", boxe: "fierce", selfie: t => (Math.floor(t * 0.8) % 2 ? "cheeky" : "joy"),
  // Watcha Watcha : regard sûr de lui avant le drop, puis les yeux fermés et la bouche ouverte (le drop est incroyable)
  watchawatcha: (t, hit, drop) => (t < drop - 0.15 ? "cool" : "hype"),
  ohreally: t => (t < 1.2 ? "surprised" : "cheeky"), pinkdiamond: "proud", coconus: "happy", "92i": "cool",
  shootingstars: "awe", fukjerk: "cheeky", ifyouknow: "pout", x2x4x8: "awe", longwayhome: "calm", check: "cool",
  twist: "joy", lasso: "happy", mime: "surprised", sprintplace: "effort", hula: "happy", salto: "surprised",
  dab: "cheeky", fingerguns: "cheeky", airpiano: "sing", karate: "fierce", slowclap: "unsure", yoga: "calm",
  s0_parade: "proud", s0_trophee: "joy", dch_rise: "zombie",
  s1_filsucre: t => (t < 3.3 ? "happy" : t < 4.1 ? "awe" : t < 5.3 ? (Math.floor(t * 5) % 2 ? "calm" : "happy") : "joy"), s1_avion: "joy", ...ATELIER_FACES, ...SPECTACLE_FACES, ...V3_FACES, ...DEMANDE_FACES, salute: "proud", clap: "happy", shrug: "unsure",
  victory: "joy", disco: "joy", robot: "robot", flex: "proud", spin: "dizzy", bow: t => (at(t, 0.3, 1.6) ? "calm" : "happy"),
  facepalm: "sad", guitar: "sing", pushups: "effort", meditate: "calm", windmill: "joy",
  // personnages des cartes
  talk: "talk", phone: "talk", marshal: "talk", mourn: "sad", cower: "scared", sleep: "sleepy", shiver: "cold",
  guard: "proud", queue: "unsure", wait: "unsure",
};

/** Expression voulue (paramètres) pour l'emote `id` au temps t ; `hit` : coup de basse (musique), `drop` : drop du morceau. */
export function faceTarget(id, t, hit, drop) {
  let k = EMOTE_FACE[id]; if (typeof k === "function") k = k(t, hit, drop);
  return EXPR[k] || EXPR.neutral;
}

/** Rapproche `cur` de `tgt` (rapide, sans saut) ; renvoie l'écart restant (0 = posé). */
export function easeFace(cur, tgt, k) {
  let d = 0;
  const lerp = (a, b) => { const v = a + (b - a) * k; d = Math.max(d, Math.abs(b - v)); return v; };
  cur.eye[0] = lerp(cur.eye[0], tgt.eye[0]); cur.eye[1] = lerp(cur.eye[1], tgt.eye[1]);
  cur.up[0] = lerp(cur.up[0], tgt.up[0]); cur.up[1] = lerp(cur.up[1], tgt.up[1]);
  cur.knit = lerp(cur.knit, tgt.knit); cur.open = lerp(cur.open, tgt.open); cur.smile = lerp(cur.smile, tgt.smile);
  cur.wide = lerp(cur.wide, tgt.wide); cur.gx = lerp(cur.gx, tgt.gx); cur.gy = lerp(cur.gy, tgt.gy); cur.talk = tgt.talk;
  return d;
}
export const newFace = () => E({});

/** Pose les os du visage. `t` : temps (bouche qui parle / chante), `blink` : 0…1, `extra` : ouverture en plus (soin, coup de basse). */
export function applyFace(rig, p, t, blink, extra) {
  const s = rig.s, talk = p.talk ? 0.5 + 0.5 * Math.sin(t * p.talk) : 0;
  for (let i = 0; i < rig.eyes.length; i++) rig.eyes[i].scale.y = Math.max(0.05, p.eye[i & 1] * (1 - blink));
  for (let i = 0; i < rig.pupils.length; i++) { const u = rig.pupils[i], b = u.userData.base; u.position.set(b.x + p.gx * 0.0055 / s, b.y + p.gy * 0.004 / s, b.z); }
  for (let i = 0; i < rig.brows.length; i++) { const b = rig.brows[i]; b.position.y = b.userData.y0 + p.up[i & 1] * 0.011 / s; b.rotation.z = (i & 1 ? 1 : -1) * p.knit * 0.32; }
  const M = rig.mouth; if (!M) return;
  const open = Math.min(1, Math.max(0, p.open * (p.talk ? 0.45 + 0.55 * talk : 1) + extra));
  M.mid.scale.y = 1 + open * 2.6; for (const c of M.corners) c.scale.y = 1 + open * 1.4;
  M.p.position.y = M.y0 - open * M.h * 1.1 / s; M.p.scale.x = p.wide;
  M.corners[0].rotation.z = -p.smile * 0.55; M.corners[1].rotation.z = p.smile * 0.55; // coin droit (côté -X) puis gauche
  const teeth = open > .28 && p.smile > -.2; M.teeth.scale.setScalar(teeth?1:.0001); if (teeth) M.teeth.position.y = (M.h * (1 + open * 2.6) / 2 - M.h * 0.45) / s;
}
