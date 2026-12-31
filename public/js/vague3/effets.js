// Vague 3, lot « effets » : six effets d'élimination. Marche à suivre : RECETTE.md, § 6. Modèle : sugarAtelierEffets.js.
// Ce fichier n'importe JAMAIS effects.js ni vague3/particules.js.
// Chaque numéro est une fonction du temps écoulé : il est le même à 30 ou à 350 images par seconde, et ne crée rien par image.
// Contrôle du lot : LOT=effets node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
import { rnd, pick, ease, pop, round, shine, starPath, V, sugarTexture, N, A } from "../sugarAtelierEffets.js";
import { solVisible } from "../solVisible.js";
const { sin, cos, exp, atan2, min, max, abs, random, PI } = Math, TAU = PI * 2;

// ---------- Mise en scène ----------
// Les pièces d'un même numéro se rangent côte à côte pour CELUI QUI REGARDE, d'où qu'il soit : le lot de dessins retient
// la droite de la caméra au moment où il est dessiné. RX, RZ : droite de la vue, à plat.
// SALON : aperçu du casier et de la boutique (effets créés sans lumière de carte). La caméra y est tout près et le haut de
// l'écran est pris par le menu : le même numéro se joue en miniature, ses hauteurs tassées pour rester dans le cadre.
let RX = 1, RZ = 0, SALON = false;
const SALON_DE = fx => fx.light === null;
const vise = (moteur, scene, camera) => { const e = camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]); if (l > .01) { RX = e[0] / l; RZ = e[2] / l; } };
/** Une pièce : joue(s, t, k, dt) la place à chaque image. t : secondes depuis son entrée, k : avancement de 0 à 1. */
const piece = (fx, nom, wait, life, joue, { col = 0xffffff, lum = 1.2, fond = N } = {}) => {
  const tex = fx.tex[nom] || sugarTexture(nom), s = fx.sprite(tex, col, fond, 0), lot = fond === N && nom.startsWith("fx_") && fx.batchFor?.(tex, fond);
  if (lot && lot.mesh.onBeforeRender !== vise) lot.mesh.onBeforeRender = vise;
  SALON = fx.light === null; s.material.color.multiplyScalar(lum); s.scale.setScalar(.0001);
  fx.add({ t: -wait, life, obj: s, upd: (it, k, dt) => joue(s, it.t, k, dt) }); return s;
};
/** Place une pièce : x vers la droite de la vue, y vers le haut, z vers le spectateur, tout en mètres depuis P. */
const pose = (s, P, x, y, z = 0) => { if (SALON) { x *= .62; z *= .62; if (y > 0) y = .85 * (1 - exp(-y / 1.1)); } s.position.set(P.x + RX * x - RZ * z, P.y + y, P.z + RZ * x + RX * z); };
const taille = (s, l, h = l, rot = 0, op = 1) => { const q = SALON ? .62 : 1; s.scale.set(l * q, h * q, 1); s.material.rotation = rot; s.material.opacity = op; };
const mix = (a, b, k) => a + (b - a) * k, part = (t, a, b) => min(1, max(0, (t - a) / (b - a)));
/** Éclair de lumière retardé : il part avec le coup, jamais au ménage de fin de manche. */
const eclair = (fx, P, y, wait, col, force, duree) => { const ici = V(P.x, P.y + y, P.z); fx.add({ t: -wait, life: .01, obj: null, upd: () => fx.flash(ici, col, force, duree) }); };
/** Hauteur du sol sous P (milieu du corps). */
const SOL = -1.1;
/** La même en (x, z) dans la vue, sur un sol peint au-dessus du vrai sol (pistes, dalles) : ce qui se pose par terre se pose dessus. À lire une fois la
 *  première image dessinée, quand la droite de la vue est connue. */
const solPeint = (fx, P, x, z, r) => SOL + solVisible(fx.scene, P.x + RX * x - RZ * z, P.y + SOL, P.z + RZ * x + RX * z, r);
/** Teinte des pièces dorées : le rendu du jeu pâlit les jaunes trop forts. */
const OR = { col: 0xffd58c, lum: 1.12 };

// ---------- Dessins ----------
/** Pièce maîtresse, vue de près : même repère de 128 points, peint sur une image de 256. */
const fin = g => { const c = g.canvas; if (c && c.width === 128) { c.width = c.height = 256; g.translate(128, 128); g.scale(2, 2); } g.lineJoin = g.lineCap = "round"; };
const trait = (g, col, l) => { g.strokeStyle = col; g.lineWidth = l; g.stroke(); };
const boite = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const degrade = (g, x0, y0, x1, y1, ...cols) => { const d = g.createLinearGradient(x0, y0, x1, y1); cols.forEach((c, i) => d.addColorStop(i / (cols.length - 1), c)); return d; };

/** Dessins : nom(g) { … } sur une image de 128 points, repère centré, rayon utile 58. Noms en « fx_ » (l'autre lot écrit dans la même table). */
export const DESSINS = {
  fx_cachet(g) { // tampon postal ajouré : double cercle, vagues d'oblitération, flèche de retour
    fin(g);
    const encre = (col, plus) => {
      g.beginPath(); g.arc(0, 0, 53, 0, TAU); trait(g, col, 5 + plus); g.beginPath(); g.arc(0, 0, 43.5, 0, TAU); trait(g, col, 2.4 + plus);
      for (const s of [-1, 1]) for (const y of [-11, 0, 11]) { g.beginPath(); for (let x = 27.5; x <= 38.5; x += .5) g.lineTo(s * x, y + sin((x - 27) * .57) * 2.8); trait(g, col, 2.8 + plus); }
      g.beginPath(); g.arc(0, 1, 18, -PI * .22, PI * 1.2); trait(g, col, 7.5 + plus);
      const a = PI * 1.2, x = cos(a) * 18, y = 1 + sin(a) * 18, u = -sin(a), v = cos(a); g.beginPath(); g.moveTo(x + u * 17, y + v * 17); g.lineTo(x - v * 12 - u, y + u * 12 - v); g.lineTo(x + v * 12 - u, y - u * 12 - v); g.closePath(); g.fillStyle = col; g.fill(); trait(g, col, 2 + plus);
      for (const a of [-PI / 2, PI / 2]) { g.save(); g.translate(cos(a) * 34, sin(a) * 34); starPath(g, 5); g.fillStyle = col; g.fill(); if (plus) trait(g, col, plus); g.restore(); }
    };
    g.globalAlpha = .9; encre("#fff3e4", 3.2); g.globalAlpha = 1; encre("#c4122f", 0);
    // encre usée : petits manques, toujours les mêmes
    g.globalCompositeOperation = "destination-out"; let q = 7; const h = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { const a = h() * TAU, r = 15 + h() * 42; round(g, cos(a) * r, sin(a) * r, .35 + h() * .85, "#000"); }
    g.globalCompositeOperation = "source-over";
  },
  fx_enveloppe(g) { // dos d'une lettre par avion, cire au centre, cachet déjà imprimé dans le coin
    fin(g); boite(g, -54, -37, 108, 74, 7); trait(g, "#5e2f2a", 7); g.fillStyle = degrade(g, 0, -37, 0, 37, "#fffaf0", "#f6e2c4"); g.fill();
    g.save(); g.clip();
    for (let i = -9; i < 10; i++) { g.fillStyle = i % 2 ? "#e0304a" : "#2f6fd0"; for (const [x, y] of [[i * 14, -37], [i * 14, 29]]) { g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x + 6, y); g.lineTo(x + 13, y); g.lineTo(x + 7, y + 8); g.fill(); } for (const x of [-54, 46]) { g.beginPath(); g.moveTo(x, i * 14 + 6); g.lineTo(x + 8, i * 14); g.lineTo(x + 8, i * 14 + 7); g.lineTo(x, i * 14 + 13); g.fill(); } }
    g.restore();
    g.beginPath(); g.moveTo(-45, 28); g.lineTo(-8, -2); g.moveTo(45, 28); g.lineTo(8, -2); trait(g, "#c9a883", 2.4);
    g.beginPath(); g.moveTo(-46, -29); g.lineTo(-5, 7); g.quadraticCurveTo(0, 11, 5, 7); g.lineTo(46, -29); g.closePath(); g.fillStyle = degrade(g, 0, -29, 0, 10, "#fffdf7", "#ffeccd"); g.fill(); trait(g, "#a97f5c", 2.6);
    g.globalAlpha = .75; g.beginPath(); g.arc(32, 14, 9, 0, TAU); trait(g, "#c4122f", 2); g.beginPath(); g.arc(32, 14, 5, 0, TAU); trait(g, "#c4122f", 1.4); g.globalAlpha = 1;
    g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = 13.5 + sin(a * 5 + 1) * 1.1 + sin(a * 3) * .8; g.lineTo(cos(a) * r, 7 + sin(a) * r); } g.closePath(); g.fillStyle = degrade(g, -10, -6, 10, 20, "#f0475c", "#a80d26"); g.fill(); trait(g, "#6e0a1a", 2.2);
    g.beginPath(); g.arc(0, 7, 8, 0, TAU); trait(g, "#7e0c1f", 1.8); g.save(); g.translate(0, 7.4); starPath(g, 5.6); g.fillStyle = "#ffb4b4"; g.fill(); g.restore(); shine(g, -6, 0, 4, 2, -.6, .7);
  },
  fx_ailes(g) { // la paire, racines au centre : retournée en hauteur, elle devient la paire baissée
    fin(g);
    for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1); g.beginPath(); g.moveTo(6, 9); g.bezierCurveTo(8, -22, 26, -50, 56, -55); g.bezierCurveTo(60, -44, 57, -36, 51, -32); g.bezierCurveTo(56, -25, 52, -17, 45, -15); g.bezierCurveTo(48, -7, 42, 0, 34, 0); g.bezierCurveTo(34, 8, 24, 13, 6, 9); g.closePath();
      trait(g, "#3f5f9c", 8.5); g.fillStyle = degrade(g, 14, -52, 26, 12, "#ffffff", "#f2f8ff", "#a8c8f2"); g.fill();
      for (const p of [[51, -32, 34, -30, 20, -14], [45, -15, 32, -13, 19, -5], [34, 0, 26, 1, 17, 1]]) { g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); trait(g, "#6f92cc", 3.2); }
      g.restore();
    }
  },
  fx_timbre(g) { // blanc dentelé, teinté ; un petit ballon dirigeable au milieu
    fin(g); g.fillStyle = "#4b3b46"; g.fillRect(-42, -52, 84, 104); g.fillStyle = "#ffffff"; g.fillRect(-39, -49, 78, 98);
    g.globalCompositeOperation = "destination-out"; for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) round(g, -42 + i * 14, 52 * s, 4.2, "#000"); for (let i = 0; i <= 7; i++) for (const s of [-1, 1]) round(g, 42 * s, -52 + i * 104 / 7, 4.2, "#000"); g.globalCompositeOperation = "source-over";
    g.fillStyle = degrade(g, 0, -38, 0, 38, "#6d6d7b", "#a9a9b6"); g.fillRect(-31, -40, 62, 80);
    g.fillStyle = "#ffffff"; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(12, -7 + s * 7); g.lineTo(21, -7 + s * 15); g.lineTo(28, -7 + s * 15); g.lineTo(25, -7 + s * 3); g.fill(); }
    g.beginPath(); g.ellipse(-1, -7, 27, 13.5, 0, 0, TAU); g.fill(); for (const x of [-13, 6]) g.fillRect(x, 4, 2.6, 12); boite(g, -16, 13, 26, 11, 4); g.fill();
    g.fillStyle = "#74747f"; for (const x of [-11.5, -4.8, 1.9]) g.fillRect(x, 16, 4.2, 4.2); for (const q of [.36, .8]) { g.beginPath(); g.ellipse(-1, -7, 27 * q, 13.5, 0, 0, TAU); trait(g, "#8b8b98", 1.7); }
  },
  fx_etoile(g) { // cœur blanc, corps or, bord or foncé : elle se lit sur un ciel clair comme sur un ciel de nuit
    fin(g); starPath(g, 47, .52); trait(g, "#9c5f1c", 17); trait(g, "#e09a2c", 11); const d = g.createRadialGradient(0, 0, 2, 0, 0, 48); d.addColorStop(0, "#ffffff"); d.addColorStop(.3, "#fffbe2"); d.addColorStop(.62, "#ffe27a"); d.addColorStop(1, "#ffbf38"); g.fillStyle = d; g.fill(); trait(g, "#ffe9a0", 3);
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - PI / 2; g.beginPath(); g.moveTo(cos(a) * 14, sin(a) * 14); g.lineTo(cos(a) * 38, sin(a) * 38); trait(g, "rgba(255,255,255,.55)", 2.4); }
  },
  fx_halo(g) { // auréole de l'étoile : lueur ambrée opaque au cœur et seize rayons, un long, un court ; l'ambre se lit sur un ciel clair
    fin(g); const d = g.createRadialGradient(0, 0, 6, 0, 0, 50); d.addColorStop(0, "rgba(255,244,190,.95)"); d.addColorStop(.36, "rgba(255,214,104,.72)"); d.addColorStop(.68, "rgba(255,186,66,.3)"); d.addColorStop(1, "rgba(255,170,50,0)");
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16 - PI / 2, l = i % 2 ? 44 : 61, e = i % 2 ? .075 : .1, r = g.createRadialGradient(0, 0, 8, 0, 0, l); r.addColorStop(0, "rgba(255,196,64,.95)"); r.addColorStop(.6, "rgba(255,178,48,.75)"); r.addColorStop(1, "rgba(255,160,40,0)"); g.beginPath(); g.moveTo(cos(a - e * 2.4) * 12, sin(a - e * 2.4) * 12); g.lineTo(cos(a) * l, sin(a) * l); g.lineTo(cos(a + e * 2.4) * 12, sin(a + e * 2.4) * 12); g.closePath(); g.fillStyle = r; g.fill(); }
    round(g, 0, 0, 50, d);
  },
  fx_trait(g) { // queue de comète, étirée en hauteur : tête ronde presque blanche en haut, pointe effilée et transparente en bas
    fin(g); const f = (l, haut, bas) => { g.beginPath(); g.moveTo(-l, haut + 8); g.bezierCurveTo(-l, haut - 3, l, haut - 3, l, haut + 8); g.bezierCurveTo(l * .62, haut + 36, l * .24, 10, 0, bas); g.bezierCurveTo(-l * .24, 10, -l * .62, haut + 36, -l, haut + 8); g.closePath(); }, v = (...c) => degrade(g, 0, -54, 0, 58, ...c);
    f(42, -50, 58); trait(g, v("rgba(190,108,26,1)", "rgba(200,116,28,.95)", "rgba(214,128,32,.6)", "rgba(226,140,40,0)"), 9); g.fillStyle = v("#fff3c4", "#ffd45c", "rgba(255,186,44,.9)", "rgba(255,170,30,0)"); g.fill();
    f(29, -48, 46); g.fillStyle = v("#ffffff", "#ffffff", "rgba(255,248,214,.85)", "rgba(255,240,190,.2)", "rgba(255,236,170,0)"); g.fill();
  },
  fx_eclat(g) { // éclat à quatre branches, cerné d'ambre
    fin(g);
    const branches = (r, c) => { g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * PI / 2 - PI / 2; if (!i) g.moveTo(cos(a) * r, sin(a) * r); g.quadraticCurveTo(cos(a + PI / 4) * c, sin(a + PI / 4) * c, cos(a + PI / 2) * r, sin(a + PI / 2) * r); } g.closePath(); };
    branches(55, 8); trait(g, "#b3621a", 6); g.fillStyle = "#ffb320"; g.fill(); branches(42, 5); g.fillStyle = "#ffe169"; g.fill(); branches(24, 4); g.fillStyle = "#ffffff"; g.fill();
  },
  fx_parachute(g) { // tout le colis dans une image : voile à cinq fuseaux, suspentes, paquet kraft ficelé
    fin(g); const F = [-1, -.62, -.21, .21, .62, 1], bas = u => -15 + 3 * (1 - u * u), cote = (u, sens) => sens ? g.bezierCurveTo(u * 32, -58, u * 54, -42, u * 54, bas(u)) : g.bezierCurveTo(u * 54, -42, u * 32, -58, 0, -58);
    for (const u of F) { g.beginPath(); g.moveTo(u * 54, bas(u)); g.lineTo(u * 9, 25); trait(g, "#6b3f2c", 1.9); }
    const voile = () => { g.beginPath(); g.moveTo(0, -58); cote(-1, 1); for (let i = 0; i < 5; i++) g.quadraticCurveTo((F[i] + F[i + 1]) * 27, bas((F[i] + F[i + 1]) / 2) - 9, F[i + 1] * 54, bas(F[i + 1])); cote(1, 0); g.closePath(); };
    voile(); trait(g, "#7a2c14", 6);
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, -58); cote(F[i], 1); g.quadraticCurveTo((F[i] + F[i + 1]) * 27, bas((F[i] + F[i + 1]) / 2) - 9, F[i + 1] * 54, bas(F[i + 1])); cote(F[i + 1], 0); g.closePath(); g.fillStyle = i % 2 ? degrade(g, 0, -58, 0, -12, "#ffffff", "#ffe9cc") : degrade(g, 0, -58, 0, -12, "#ff8a4a", "#ff5a26", "#e8431a"); g.fill(); }
    voile(); g.save(); g.clip(); const d = g.createRadialGradient(-18, -44, 4, 0, -30, 60); d.addColorStop(0, "rgba(255,255,255,.4)"); d.addColorStop(.4, "rgba(255,255,255,0)"); d.addColorStop(1, "rgba(110,20,30,.38)"); g.fillStyle = d; g.fillRect(-60, -60, 120, 60); g.restore();
    boite(g, -17, 25, 34, 29, 3); trait(g, "#5a2f1c", 5); g.fillStyle = degrade(g, -17, 25, 17, 54, "#eebb78", "#c88a48"); g.fill();
    g.fillStyle = "#e0263f"; g.fillRect(-2.5, 25, 5, 29); g.fillRect(-17, 37, 34, 5); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 25); g.bezierCurveTo(s * 5, 14, s * 14, 15, s * 11, 21); g.bezierCurveTo(s * 9, 25, s * 4, 25, 0, 25); trait(g, "#8f0f24", 4); g.fillStyle = "#ff4d62"; g.fill(); }
  },
  fx_colis(g) { // arrivé : le paquet kraft posé sur sa voile retombée à plat
    fin(g); const B = [[-57, 49], [-50, 33], [-30, 25], [-8, 19], [14, 22], [36, 27], [53, 36], [57, 49]], toile = () => { g.beginPath(); g.moveTo(B[0][0], B[0][1]); for (let i = 1; i < 8; i++) { const [x0, y0] = B[i - 1], [x1, y1] = B[i]; g.quadraticCurveTo((x0 + x1) / 2 + (i < 4 ? -4 : 4), (y0 + y1) / 2 - 5, x1, y1); } for (let i = 6; i >= 0; i--) { const x1 = -57 + i * 114 / 7; g.quadraticCurveTo(x1 + 8, 58, x1, 50); } g.closePath(); };
    toile(); trait(g, "#7a2c14", 6); g.fillStyle = degrade(g, 0, 18, 0, 54, "#ff8f50", "#ff5a26", "#d93a14"); g.fill(); g.save(); g.clip();
    for (const [a, b, c, d] of [[-34, -22, -42, -26], [-8, 0, -10, 8], [16, 25, 22, 38]]) { g.beginPath(); g.moveTo(a, 16); g.lineTo(b, 16); g.quadraticCurveTo(d + 2, 36, d, 58); g.lineTo(c, 58); g.quadraticCurveTo(a - 2, 36, a, 16); g.fillStyle = "#fff0da"; g.fill(); }
    for (const p of [[-46, 44, -38, 36, -24, 40], [24, 34, 38, 34, 48, 44], [-26, 30, -20, 34, -22, 46]]) { g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); trait(g, "rgba(122,44,20,.55)", 2.2); } g.restore();
    boite(g, -17, 23, 34, 29, 3); trait(g, "#5a2f1c", 5); g.fillStyle = degrade(g, -17, 23, 17, 52, "#f2c284", "#c88a48"); g.fill();
    g.fillStyle = "#e0263f"; g.fillRect(-2.5, 23, 5, 29); g.fillRect(-17, 35, 34, 5); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 23); g.bezierCurveTo(s * 5, 12, s * 14, 13, s * 11, 19); g.bezierCurveTo(s * 9, 23, s * 4, 23, 0, 23); trait(g, "#8f0f24", 4); g.fillStyle = "#ff4d62"; g.fill(); }
  },
  fx_caisse(g) { // caisse claire vue de trois quarts : peau crème, cercles et tirants de laiton, fût rouge
    fin(g); const X = 51, Y = 16, h = -22, b = 21, L = ["#a8691c", "#ffe08a", "#f4bb48", "#fff0b4", "#d88f26", "#a8691c"], ovale = (y, x = X, r = Y, a = 0, z = TAU) => { g.beginPath(); g.ellipse(0, y, x, r, 0, a, z); };
    const fut = () => { g.beginPath(); g.moveTo(-X, h); g.lineTo(-X, b); g.ellipse(0, b, X, Y, 0, PI, 0, true); g.lineTo(X, h); g.closePath(); };
    fut(); trait(g, "#4a1420", 9); g.fillStyle = degrade(g, -X, 0, X, 0, "#8f1130", "#e02c4e", "#ff7a8c", "#f0415f", "#d02344", "#7d0e29"); g.fill();
    for (const a of [.32, 1.02, 1.72, 2.42, 2.95]) { const x = cos(a) * (X - 1), y = sin(a) * Y; g.beginPath(); g.moveTo(x, h + y); g.lineTo(x, b + y); trait(g, "#5a3210", 6.4); trait(g, "#ffd874", 3); boite(g, x - 4, (h + b) / 2 + y - 7, 8, 14, 3); trait(g, "#5a3210", 3.4); g.fillStyle = "#ffe49a"; g.fill(); }
    ovale(b, X, Y, 0, PI); trait(g, "#5a3210", 11.5); trait(g, degrade(g, -X, 0, X, 0, ...L), 7);
    ovale(h); trait(g, "#5a3210", 12); g.fillStyle = "#5a3210"; g.fill(); trait(g, degrade(g, -X, 0, X, 0, ...L), 7.4);
    ovale(h, X - 5, Y - 3.6); const d = g.createRadialGradient(-10, h - 4, 3, 0, h, 48); d.addColorStop(0, "#fffdf6"); d.addColorStop(.6, "#fff1d6"); d.addColorStop(1, "#e2c295"); g.fillStyle = d; g.fill(); ovale(h, 15, 4); g.fillStyle = "rgba(190,150,104,.28)"; g.fill();
  },
  fx_cymbale(g) { // laiton vu presque par la tranche : sillons, reflets en éventail, cloche et lanière
    fin(g); const E = (rx, ry, x = 0) => { g.beginPath(); g.ellipse(x, 0, rx, ry, 0, 0, TAU); };
    E(24, 55, 2); trait(g, "#5a3210", 6); g.fillStyle = "#a8691c"; g.fill(); E(22, 54); trait(g, "#5a3210", 2); g.fillStyle = degrade(g, -20, -40, 20, 40, "#ffe9a0", "#f4bb48", "#d88f26", "#f7c75c", "#ffe08a"); g.fill();
    g.save(); g.clip(); for (const [a, l, c] of [[-1.2, .3, "rgba(255,252,225,.95)"], [-.75, .14, "rgba(255,250,215,.6)"], [1.94, .3, "rgba(255,252,225,.8)"], [.2, .34, "rgba(140,74,14,.35)"], [3.3, .3, "rgba(140,74,14,.35)"]]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a - l) * 40, sin(a - l) * 90); g.lineTo(cos(a + l) * 40, sin(a + l) * 90); g.fillStyle = c; g.fill(); }
    for (const r of [.9, .78, .66, .54]) { E(22 * r, 54 * r); trait(g, "rgba(122,66,12,.45)", 1.3); } g.restore();
    E(9.5, 21, -2); trait(g, "#7a4712", 2.6); g.fillStyle = degrade(g, -10, -18, 8, 18, "#fff6cf", "#f7c552", "#b97319"); g.fill();
    g.beginPath(); g.moveTo(-4, 0); g.bezierCurveTo(-22, -10, -24, 10, -5, 3); trait(g, "#4a1420", 7); trait(g, "#c22f49", 3.6); round(g, -3.5, 1, 3, "#4a1420");
  },
  fx_baguette(g) { // couchée, olive à droite
    fin(g); const f = () => { g.beginPath(); g.moveTo(-54, -5); g.quadraticCurveTo(-58, 0, -54, 5); g.lineTo(26, 4.2); g.lineTo(40, 2.4); g.bezierCurveTo(44, 7, 57, 6.5, 57, 0); g.bezierCurveTo(57, -6.5, 44, -7, 40, -2.4); g.lineTo(26, -4.2); g.closePath(); };
    f(); trait(g, "#5a2f14", 6.5); g.fillStyle = degrade(g, 0, -6, 0, 6, "#ffe6b8", "#f2bd78", "#c9823c"); g.fill(); g.fillStyle = "#ff5f8f"; g.fillRect(-46, -4.8, 9, 9.6); g.fillStyle = "#37cfc4"; g.fillRect(-34, -4.7, 4, 9.4); g.beginPath(); g.moveTo(-50, -2.4); g.lineTo(34, -1.6); trait(g, "rgba(255,255,255,.65)", 1.6);
  },
  fx_couronne(g) { // le choc : douze pointes de lumière droites, une longue pour une courte, blanches au départ, or au bout
    fin(g); g.lineJoin = "miter"; g.miterLimit = 3; const d = g.createRadialGradient(0, 0, 18, 0, 0, 60); d.addColorStop(0, "#ffffff"); d.addColorStop(.35, "#fff6cc"); d.addColorStop(.75, "#ffd23c"); d.addColorStop(1, "#ffb01e");
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .13, c = cos(a), s = sin(a), r = i % 2 ? 23 : 17, m = r + 7, e = i % 2 ? 1.6 : 2.2, l = i % 2 ? 44 : 61; g.beginPath(); g.moveTo(c * r, s * r); g.lineTo(c * m - s * e, s * m + c * e); g.lineTo(c * l, s * l); g.lineTo(c * m + s * e, s * m - c * e); g.closePath(); trait(g, "#c06a1c", 2); g.fillStyle = d; g.fill(); }
  },
  fx_note(g) { // croche blanche, teintée, cernée de sombre
    fin(g); const f = () => { g.beginPath(); g.ellipse(-12, 34, 20, 14.5, -.35, 0, TAU); g.moveTo(-2, 29); g.lineTo(-2, -50); g.lineTo(7, -50); g.bezierCurveTo(12, -30, 40, -28, 33, 6); g.bezierCurveTo(28, -12, 14, -14, 7, -15); g.lineTo(7, 29); g.closePath(); };
    f(); trait(g, "#3a2a44", 13); f(); g.fillStyle = degrade(g, -30, -50, 30, 50, "#ffffff", "#ffffff", "#d8d2e0"); g.fill(); shine(g, -20, 29, 6, 3, -.5, 1);
  },
  fx_baudruche(g) { // blanc : prend la teinte du ballon ; embouchure ouverte vers le bas
    fin(g); const f = () => { g.beginPath(); g.moveTo(-4, 38); g.bezierCurveTo(-14, 28, -42, 12, -42, -18); g.bezierCurveTo(-42, -44, -22, -57, 0, -57); g.bezierCurveTo(22, -57, 42, -44, 42, -18); g.bezierCurveTo(42, 12, 14, 28, 4, 38); g.lineTo(11, 54); g.quadraticCurveTo(0, 59, -11, 54); g.closePath(); };
    f(); trait(g, "#4a3c52", 6); const d = g.createRadialGradient(-13, -30, 3, 0, -14, 56); d.addColorStop(0, "#f4eef6"); d.addColorStop(.45, "#dfd6e3"); d.addColorStop(.8, "#b3a6ba"); d.addColorStop(1, "#83748c"); g.fillStyle = d; g.fill();
    g.beginPath(); g.moveTo(-5, 39); g.quadraticCurveTo(0, 42, 5, 39); trait(g, "#5d4e66", 2.6); g.beginPath(); g.ellipse(0, 54.5, 8, 2.4, 0, 0, TAU); g.fillStyle = "#392e40"; g.fill(); for (const x of [-3, 2]) { g.beginPath(); g.moveTo(x, 37); g.lineTo(x * 2.6, 24); trait(g, "rgba(80,66,90,.65)", 2); }
  },
  fx_reflet(g) { // les reflets du ballon, à part : ils restent blancs quelle que soit sa teinte
    fin(g); shine(g, -19, -34, 7.5, 14.5, .5, .95); round(g, -28, -12, 3.6, "rgba(255,255,255,.95)"); shine(g, 26, 0, 3, 13, .5, .45); shine(g, 0, 52, 5, 1.2, 0, .3);
  },
  fx_raplapla(g) { // le même, vidé : une petite peau molle et pliée
    fin(g); const f = () => { g.beginPath(); g.moveTo(-50, 2); g.bezierCurveTo(-44, -24, -18, -24, -2, -10); g.bezierCurveTo(10, 0, 22, -12, 36, -12); g.lineTo(52, -21); g.quadraticCurveTo(57, -12, 53, -3); g.lineTo(38, 0); g.bezierCurveTo(28, 8, 18, 22, -4, 14); g.bezierCurveTo(-20, 8, -26, 26, -42, 20); g.bezierCurveTo(-52, 16, -52, 8, -50, 2); g.closePath(); };
    f(); trait(g, "#4a3c52", 7); g.fillStyle = degrade(g, 0, -20, 0, 22, "#dcd4e0", "#c4b9ca", "#85778e"); g.fill(); for (const p of [[-38, 6, -20, -8, -4, 0], [-6, 6, 8, 12, 26, 0], [36, -11, 41, -6, 37, 0]]) { g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); trait(g, "#6b5b75", 2.6); } shine(g, -33, -8, 10, 3.4, -.4, 1); shine(g, 45, -13, 5, 2, -.5, .8);
  },
  fx_pouf(g) { // petit nuage cerné de gris
    const L = [[-26, 10, 20], [25, 12, 19], [0, 17, 21], [-10, -13, 23], [17, -9, 20]]; for (const [x, y, r] of L) round(g, x, y, r + 5.5, "#8390ac"); for (const [x, y, r] of L) round(g, x, y, r, "#e9eefa"); for (const [x, y, r] of L) round(g, x - 2, y - 4, r * .8, "#ffffff");
  },
  fx_pancarte(g) { // le jury : disque crème à bord d'or sur son manche, un « 10 » tracé à la main (aucune police)
    fin(g); boite(g, -4.5, 14, 9, 46, 3); trait(g, "#5a2f1c", 5); g.fillStyle = degrade(g, -4, 0, 5, 0, "#f7cf92", "#b9793a"); g.fill();
    round(g, 0, -20, 39, "#6b3d12"); round(g, 0, -20, 36.5, degrade(g, -26, -50, 26, 14, "#fff0a8", "#f4b93c", "#c47f1e", "#ffe08a")); round(g, 0, -20, 30.5, "#8f5a18"); round(g, 0, -20, 29, degrade(g, 0, -50, 0, 10, "#fffdf4", "#ffefd0"));
    g.fillStyle = "#1c2a5e"; g.beginPath(); g.moveTo(-8.5, -36); g.lineTo(-8.5, -5); g.lineTo(-15.5, -5); g.lineTo(-15.5, -26); g.lineTo(-21, -23.5); g.lineTo(-21, -30); g.lineTo(-13.5, -36); g.closePath(); g.fill(); trait(g, "#1c2a5e", 2);
    g.beginPath(); g.ellipse(9, -20.5, 9.4, 12.6, 0, 0, TAU); trait(g, "#1c2a5e", 7.4); g.beginPath(); g.arc(0, -20, 33.5, PI * 1.08, PI * 1.5); trait(g, "rgba(255,255,255,.85)", 2.4);
  },
  fx_etoile5(g) { starPath(g, 45); g.lineJoin = "round"; trait(g, "#94541a", 16); const d = g.createRadialGradient(-10, -14, 4, 0, 0, 50); d.addColorStop(0, "#fff8cf"); d.addColorStop(.5, "#ffd648"); d.addColorStop(1, "#ffae2a"); g.fillStyle = d; g.fill(); shine(g, -9, -17, 9, 5, -.5, .85); },
};

/** Effets : P est le milieu du corps qui tombe, n(m) le nombre de particules selon le réglage du joueur. */
export const EFFETS = {
  s1_retour(fx, P, n) {
    // l'ordre de création des lots donne l'ordre des couches : timbres, ailes, lettre, cachet
    const TEINTES = [0xff6fae, 0x2fd0c4, 0x7fe0a0, 0xffc93c, 0xb493ff], m = n(7);
    for (let i = 0; i < m; i++) { // les timbres sautent sous le choc, puis retombent en feuilles mortes
      const x1 = mix(-1.25, 1.25, (i + .5) / m) + rnd(-.12, .12), z1 = rnd(-.5, .5), haut = rnd(.75, 1.35), tour = rnd(5, 7.5), ph = rnd(0, TAU), z = rnd(.36, .46), chute = rnd(1.35, 1.6), balance = rnd(.1, .18); let bas = 0;
      piece(fx, "fx_timbre", .1 + i * .012, 2.2, (s, t, k) => {
        const u = .4 + ease(t / .42) * .4 + .2 * part(t, 0, 1.6), c = part(t, .32, .32 + chute); if (c && !bas) bas = solPeint(fx, P, x1, z1, .15); const y = mix(.55, haut, sin(min(1, t / .42) * PI / 2)) - (haut - bas - .1) * c * (.35 + .65 * c), pose_ = c >= 1;
        pose(s, P, x1 * u + balance * sin(t * 3.4 + ph) * (1 - c * c), y, z1 * u);
        const f = pose_ ? 1 : cos(t * tour + ph); taille(s, z * pop(t / .16) * (.22 + .78 * abs(f)), z * pop(t / .16) * (pose_ ? .55 : 1), sin(t * 3.4 + ph) * .5 * (1 - c), 1 - part(k, .86, 1));
      }, { col: TEINTES[i % 5], lum: 1.3 });
    }
    // la lettre : elle sort sous le cachet, déplie ses ailes, puis monte en zigzag, un coup d'aile après l'autre
    const vol = t => { const u = max(0, t - .22); return .95 * sin(u * 4.1) * min(1, u * 1.5); }, haut = t => { const u = max(0, t - .2); return .12 + 1.2 * u + .38 * u * u + .07 * sin(u * 22); };
    const lettre = t => mix(.78, .3, ease(part(t, .5, 1.75)));
    piece(fx, "fx_ailes", .46, 1.74, (s, t0, k) => {
      const t = t0 + .12, z = lettre(t), b = sin(t0 * 22 + .6), o = pop(t0 / .2), h = .22 + .78 * b, sg = h < 0 ? -1 : 1;
      pose(s, P, vol(t), haut(t) + z * .02, .55 * (1 - ease(t * 1.4))); taille(s, z * 1.75 * o * (1.06 - .1 * abs(h)) * sg, z * 1.75 * o * (abs(h) < .12 ? .12 * sg : h * (h < 0 ? .75 : 1)), -.34 * cos(max(0, t - .22) * 4.1), 1 - part(k, .84, 1));
    }, { lum: 1.35 });
    piece(fx, "fx_enveloppe", .3, 1.9, (s, t0, k) => {
      const t = max(0, t0 - .04), z = lettre(t), o = pop(t0 / .2); pose(s, P, vol(t), haut(t), .55 * (1 - ease(t * 1.4))); taille(s, z * o, z * o, -.34 * cos(max(0, t - .22) * 4.1) * ease(part(t, .1, .4)), 1 - part(k, .85, 1));
    }, { lum: 1.3 });
    // le cachet : il claque, tremble, puis se range à sa place sur la lettre
    piece(fx, "fx_cachet", 0, .5, (s, t) => {
      const chute = part(t, 0, .085), r = ease(part(t, .32, .47)), rebond = t < .085 ? 0 : exp(-(t - .085) * 17) * cos((t - .085) * 48);
      pose(s, P, .19 * r, mix(.12, .05, r), .6); const z = mix(mix(2.6, 1.22, chute * chute) * (1 - .13 * rebond), .13, r);
      taille(s, z, z, -.24 + .1 * rebond - .3 * (1 - chute), min(1, .25 + chute) * (1 - part(t, .45, .5)));
    }, { lum: 1.15 });
    fx.flash(P, 0xff8c8c, 16, .16);
  },
  s1_etoiledeplus(fx, P, n) {
    const CIEL = SALON_DE(fx) ? 2.1 : 2.55, HALO = SALON_DE(fx) ? 2.2 : 2.9;
    // l'auréole d'abord, puis l'étoile : leurs lots passent sous les éclats. Elle s'ouvre avec l'allumage, bat deux fois avec l'étoile et tourne à peine
    const bat = t => .16 * exp(-(((t - .5) / .09) ** 2)) + .13 * exp(-(((t - .98) / .09) ** 2));
    piece(fx, "fx_halo", .84, 1.66, (s, t, k) => { const z = HALO * pop(t / .24) * (1 + .9 * bat(t)) * (1 - .35 * part(k, .78, 1)); pose(s, P, 0, CIEL, -.06); taille(s, z, z, .16 * t, min(1, t / .06) * (1 - ease(part(k, .72, 1)))); }, { lum: 1.12 });
    piece(fx, "fx_etoile", .86, 1.64, (s, t, k) => {
      const o = pop(t / .2), fin_ = 1 - ease(part(k, .8, 1));
      pose(s, P, 0, CIEL + .06 * sin(t * 2.6)); const z = 1.36 * o * (1 + bat(t)) * mix(.3, 1, fin_); taille(s, z, z, .7 * (1 - ease(t / .34)) + .08 * sin(t * 2.2), min(1, fin_ * 1.6));
    }, { col: 0xffdf9c, lum: 1.55 });
    // la comète file droit vers le haut, tête de feu et longue queue ; la queue rattrape la tête juste avant l'allumage
    const monte = t => { const q = 1 - part(t, 0, .58); return CIEL * (1 - q * q * q); };
    piece(fx, "fx_trait", .26, .58, (s, t, k) => { const y1 = monte(t), l = 1.2 * (y1 - monte(max(0, t - .34 * (1 - .8 * ease(part(t, .3, .56)))))) + .3; pose(s, P, .02 * sin(t * 40), y1 - l * .4, .01); taille(s, .86 * pop(t / .1) * (1 - .5 * k), l, 0, min(1, t * 30) * (1 - part(k, .86, 1))); }, { col: 0xffe9bc, lum: 1.45 });
    piece(fx, "fx_eclat", .24, .64, (s, t, k) => { const z = .98 * pop(t / .12) * (1 + .14 * sin(t * 60)); pose(s, P, 0, monte(max(0, t - .04)), .02); taille(s, z, z, t * 9, 1 - part(k, .92, 1)); }, OR);
    // elle sème des éclats des deux côtés : ils s'écartent, puis retombent en pluie
    const sem = n(16); for (let i = 0; i < sem; i++) { const w = .02 + (i + rnd(.05, .95)) / sem * .34, y0 = monte(w), c = i % 2 ? 1 : -1, x0 = c * rnd(.1, .2), v = c * rnd(.35, .7), z = rnd(.17, .42), tour = rnd(2, 4); piece(fx, "fx_eclat", .27 + w, .95, (s, t, k) => { pose(s, P, x0 + v * (1 - exp(-t * 3)), y0 + .12 * sin(PI * min(1, t / .3)) - .95 * t * t, .03 * c); const q = z * pop(t / .08) * (1 - ease(part(k, .45, 1))); taille(s, q, q, c * t * tour); }, OR); }
    // l'allumage : un grand éclat s'ouvre puis s'affine jusqu'à un fil, il découvre l'étoile ; dix étincelles partent en couronne
    piece(fx, "fx_eclat", .82, .3, (s, t, k) => { const z = 2.6 * ease(k / .28) * (1 - .3 * part(k, .45, 1)); pose(s, P, 0, CIEL, .03); taille(s, z * (1 - part(k, .34, 1)) ** 1.4, z, .12 * (1 - k)); }, { col: 0xffe2ae, lum: 1.35 });
    const cour = n(10); for (let i = 0; i < cour; i++) { const a = (i + .5) / cour * TAU, z = i % 2 ? .3 : .42; piece(fx, "fx_eclat", .86, .7, (s, t, k) => { const r = mix(.55, 1.75, 1 - (1 - k) ** 3); pose(s, P, cos(a) * r, CIEL + sin(a) * r - .25 * k * k, .02); const q = z * pop(t / .06) * (1 - ease(part(k, .35, 1))); taille(s, q, q, a + t * 5); }, OR); }
    // deux scintillements, à la pointe d'une branche
    for (const [w, x, y] of [[1.24, .5, .18], [1.72, -.02, .56]]) piece(fx, "fx_eclat", w, .36, (s, t, k) => { const z = .72 * sin(PI * k); pose(s, P, x, CIEL + y, .04); taille(s, z, z, k * .7); }, { lum: 1.5 });
    // une douzaine de points dorés convergent vers le cœur de la cible
    const m = n(12); for (let i = 0; i < m; i++) { const a0 = i / m * TAU, r0 = i % 2 ? 1.45 : 1.1, z = i % 2 ? .3 : .42; piece(fx, "fx_eclat", (i * 5 % 12) * .007, .28, (s, t, k) => { const r = r0 * (1 - k * k), a = a0 + k * 1.5; pose(s, P, cos(a) * r, sin(a) * r, .35); taille(s, z * pop(t / .07) * (1 - k * .35), z * pop(t / .07) * (1 - k * .35), a * 2); }, OR); }
    // cinq poussières tournent autour d'elle : derrière, elles rapetissent et l'étoile les cache ; devant, elles passent sous ses branches
    const p = n(5); for (let i = 0; i < p; i++) { const a0 = i / p * TAU; piece(fx, "fx_eclat", .95 + i * .03, 1.4, (s, t, k) => { const a = a0 + t * 2.5, r = 1.08 * mix(.65, 1, pop(t / .3)) * (1 - .3 * part(k, .78, 1)), d = sin(a), cache = d > 0 ? part(abs(cos(a) * r), .62, .78) : 1; pose(s, P, cos(a) * r, CIEL - .12 + d * r * (d < 0 ? .72 : .4), -d * r * (d < 0 ? .3 : 1)); const z = .27 * cache * pop(t / .2) * (1 - .25 * d) * (1 + .3 * sin(t * 11 + i * 2)); taille(s, z, z, t * 2, 1 - part(k, .8, 1)); }, OR); }
    eclair(fx, P, CIEL, .84, 0xffdf90, 12, .4);
  },
  s1_largage(fx, P, n) {
    for (let i = 0, m = n(5); i < m; i++) { const a = i / m * TAU + .4, v = rnd(.7, 1.05), z = rnd(.75, 1.05); piece(fx, "smoke", 0, rnd(.75, .95), (s, t, k) => { const r = v * (1 - (1 - k) ** 3); pose(s, P, cos(a) * r, sin(a) * r * .5 - .1, .2); taille(s, z * (.45 + .9 * k), z * (.45 + .9 * k), a + k, 1 - ease(k)); }, { col: 0xffd9ae, lum: 1.3 }); }
    // chaque colis : la voile est en torche pendant la gerbe, s'ouvre d'un coup, puis descend en se balançant.
    // Celui de devant arrive : il touche le sol à TOUCHE, s'écrase un peu, et sa voile retombe à plat.
    const TOUCHE = 2.02, POSE = .09; let terre = 0;
    // Places, tailles et balancements presque à l'unisson : aucune voile n'en couvre une autre. Au casier, hauteurs tassées : celui de devant part plus bas.
    const PLACES = [.02, -.74, .9, -1.44, 1.58, SALON ? .2 : .42], HAUTS = [SALON ? .62 : 1.72, 1.3, 1.36, .98, 1.08, SALON ? 2.7 : 2.42], m = n(6);
    for (let i = m - 1; i >= 0; i--) {
      const x1 = PLACES[i] + rnd(-.04, .04), h = HAUTS[i] + rnd(-.08, .08), z1 = [.45, .1, -.2, .2, -.1, -.15][i], z = [.8, .68, .68, .62, .62, .6][i], ph = [0, .6, .3, 1.2, .9, .5][i], w = 3.1 + i * .17, wait = i * .03, ouvre = .4 + i * .025;
      if (!i) {
        const sol = (q, bas) => terre + .03 + q * bas * (SALON ? .62 : 1);
        piece(fx, "fx_colis", TOUCHE + POSE, .69, (s, t, k) => { const e = exp(-t * 11) * cos(t * 30), q = z * .9; pose(s, P, x1, sol(q * (1 - .22 * e), .48), z1); taille(s, q * (1 + .12 * e), q * (1 - .22 * e), 0, 1 - part(k, .74, 1)); }, { lum: 1.35 });
        piece(fx, "fx_parachute", 0, TOUCHE + POSE, (s, t) => {
          const u = 1 - (1 - min(1, t / .5)) ** 2.6, o = part(t, ouvre, ouvre + .2), c = max(0, t - .5), D = TOUCHE - .5, calme = 1 - ease(part(c, D - .5, D)), bal = sin(c * w + ph) * ease(c * 2) * calme; if (c && !terre) terre = solPeint(fx, P, x1, z1, .25); const ec = part(t, TOUCHE, TOUCHE + POSE), q = z * (1 - .1 * part(c, .3, D)), haut = q * (1.25 - .25 * o) * (1 - .55 * ec * ec);
          pose(s, P, x1 * u + bal * .12, mix(h * u, sol(haut, .45), min(1, c / D) ** 1.12) + .05 * abs(bal), z1 * u);
          taille(s, q * (.3 + .7 * pop(o)) * min(1, t / .08) * (1 + .12 * ec), haut * min(1, t / .08) * (1 - .07 * sin(PI * part(t, ouvre + .1, ouvre + .4))), mix(-x1 * .55 * (1 - u * .4), bal * .26, o));
        }, { lum: 1.35 });
        continue;
      }
      piece(fx, "fx_parachute", wait, 2.62 - wait, (s, t, k) => {
        const u = 1 - (1 - min(1, t / .5)) ** 2.6, o = part(t, ouvre, ouvre + .2), c = max(0, t - .5), bal = sin(c * w + ph) * ease(c * 2), fin_ = h - (SOL + (i === 5 ? 1.75 : .4) + z * .45), y = h * u - fin_ * min(1, c / 2.02) ** 1.15;
        pose(s, P, x1 * u + bal * .12, y + .05 * abs(bal), z1 * u); const loin = 1 - .28 * part(c, .3, 1.9), ouv = loin * (.3 + .7 * pop(o));
        taille(s, z * ouv * min(1, t / .08), z * loin * (1.25 - .25 * o) * min(1, t / .08) * (1 - .07 * sin(PI * part(t, ouvre + .1, ouvre + .4))), mix(-x1 * .55 * (1 - u * .4), bal * .26, o), 1 - part(k, .87, 1));
      }, { lum: 1.35 });
    }
    fx.flash(P, 0xffb080, 16, .18);
  },
  s1_badamtss(fx, P, n) { // ba (0,07 s), dam (0,22 s), tss (0,4 s)
    const BA = .07, DAM = .22, TSS = .4;
    // la caisse claire s'écrase sous chaque coup, son pied ne bouge pas, puis elle saute entre les cymbales,
    // qui la pincent : sa largeur suit l'espace qui reste entre elles, elle ne finit jamais en petit point
    const ecart = t => mix(1.5, .13, part(t, .1, TSS) ** 3), coup_ = a => a > 0 ? exp(-a * 15) * cos(a * 42) : 0;
    piece(fx, "fx_caisse", 0, TSS, (s, t) => {
      const b = coup_(t - BA), d = coup_(t - DAM), e = b + d, z = .87 * (.45 + .55 * pop(t / .06)), q = ease(part(t, TSS - .11, TSS - .03)), r = 1 - .42 * q, l = min(r, max(.04, 2 * ecart(t) - .3) / z), hy = 1 - .15 * e;
      pose(s, P, 0, mix(SALON ? -.565 + .177 * hy : -.785 + .285 * hy, .24, q), mix(.5, .38, q)); taille(s, z * (1 + .07 * e) * l, z * hy * r, .07 * (b - d));
    }, { lum: 1.3 });
    // le choc : un éclat sec quand les cymbales se referment
    piece(fx, "fx_couronne", TSS, .22, (s, t, k) => { const z = mix(.8, 1.9, 1 - (1 - k) ** 3); pose(s, P, 0, .22, .45); taille(s, z, z, .08 * k, 1 - part(k, .7, 1)); }, { col: 0xfff0d2, lum: 1.9 });
    // les cymbales arrivent de chaque côté, se referment, puis repartent vers le haut en vibrant
    for (const c of [-1, 1]) piece(fx, "fx_cymbale", .1, 1.72, (s, t, k) => {
      const u = part(t, 0, TSS - .1), a = max(0, t - TSS + .1), r = 1 - exp(-a * 5.5), tr = exp(-a * 3.2) * sin(a * 74) * (a > 0 ? 1 : 0);
      pose(s, P, c * (ecart(t + .1) + .78 * r + .012 * tr), .22 + .75 * r + .14 * sin(PI * u) - .5 * max(0, a - .75) ** 2, .4);
      const z = .92 * pop(t / .14); taille(s, z * (1 + .16 * tr) * (a > 0 && a < .06 ? .75 : 1), z, (c > 0 ? PI : 0) - c * (.42 * r + .1 * tr - .2 * (1 - u)), 1 - part(k, .86, 1));
    }, OR);
    // les baguettes frappent chacune leur coup, se lèvent au-dessus des cymbales qui arrivent, puis s'écartent en tournoyant
    const angle = (t, coup) => t < coup ? mix(1.15, -.5, part(t, coup - .07, coup) ** 2) : mix(-.5, 1.35, ease((t - coup) / .1));
    for (const c of [-1, 1]) { const coup = c < 0 ? BA : DAM, L = .74, v = rnd(3.5, 3.9), tour = rnd(11, 14); piece(fx, "fx_baguette", 0, 1.9, (s, t, k) => {
      const a = max(0, t - TSS), q = angle(min(t, TSS), coup), leve = ease((t - (c < 0 ? .16 : .235)) / .09), bx = .8 - cos(q) * L * .5 + .1 * leve, by = sin(q) * L * .5 + .9 * leve;
      pose(s, P, c * (bx + a * .4 + .55 * (1 - exp(-a * 14))), by + v * a - 4.4 * a * a, .55); taille(s, L * min(1, t / .04 + .4), L, (c < 0 ? q : PI - q) - c * a * tour, 1 - part(k, .84, 1)); }, { lum: 1.35 }); }
    // six notes sortent l'une après l'autre, de gauche à droite, sur deux rangées qui se dandinent ensemble : aucune n'en cache une autre.
    // Elles montent serrées entre les cymbales, puis s'ouvrent en éventail au-dessus, celles du milieu un peu plus haut. Au casier, les hauteurs sont tassées : pas d'éventail.
    const m = n(6); for (let i = 0; i < m; i++) {
      const haut = i % 2, x0 = mix(-.95, .95, (i + .5) / m), bas = haut ? .55 : .1, cime = SALON ? (haut ? 1.6 : .62) : (haut ? 2.1 : 1.6) + .16 * cos(x0 * 1.6), z = rnd(.35, .39), w = TSS + .23 + i * .07, large = SALON ? .56 : .95;
      piece(fx, "fx_note", w, 2.15 - w, (s, t, k) => {
        const b = sin(t * 7.5 + i * .5), y = mix(bas, cime, 1 - (1 - k) ** 1.8), o = z * pop(t / .18);
        pose(s, P, x0 * mix(.56, large, ease(part(y, 1.15, 2.1))) + .06 * b, y, .25); taille(s, o, o * (1 + .08 * abs(b)), .3 * b, 1 - part(k, .74, 1));
      }, { col: [0xff5f9e, 0x22cfc4, 0xffd42e][i % 3], lum: 1.45 });
    }
    eclair(fx, P, .2, TSS, 0xffd070, 14, .16);
  },
  s1_pfuit(fx, P, n) {
    const col = pick([0xff5fa2, 0x1fd0c0, 0xffc814, 0xa98bf5]), sens = random() < .5 ? -1 : 1, D = .26, FIN = 1.55;
    // la trajectoire est une fonction du temps : deux boucles qui se resserrent, un zigzag nerveux par-dessus
    const X = t => { const u = max(0, t - D); return sens * (.82 * sin(u * 6.9) * (1 - .35 * part(u, .4, 1.3)) + .2 * sin(u * 19)); }, Y = t => { const u = max(0, t - D); return .25 + 1.52 * ease(u / 1.4) + .38 * sin(u * 11.5) * min(1, u * 4) * (1 - part(u, 1, 1.3)); };
    const m = n(14); for (let i = 0; i < m; i++) { const w = D + (i + .35) / m * (FIN - D - .06), x = X(w), y = Y(w), x2 = x - (X(w + .02) - x) * 5, y2 = y - (Y(w + .02) - y) * 5, z = mix(.54, .32, i / m) * rnd(.9, 1.1), rot = rnd(-.5, .5); piece(fx, "fx_pouf", w, .62, (s, t, k) => { pose(s, P, mix(x, x2, 1 - (1 - k) ** 2), mix(y, y2, 1 - (1 - k) ** 2) + .06 * k, -.05); const q = z * pop(t / .1) * (1 + .35 * k) * (1 - part(k, .55, 1) * .75); taille(s, q, q * .92, rot + k * .4, 1 - part(k, .7, 1)); }, { lum: 1.6 }); }
    // le ballon : il jaillit, prend son élan en se penchant et en se tassant, puis file. L'angle passe de l'élan à la trajectoire sans saut
    // (direction prise sur un dixième de seconde autour de l'instant : les demi-tours restent souples)
    const ELAN = -.62 * sens;
    const gonfle = (s, t) => {
      const g0 = pop(t / D), u = part(t, D, FIN), z = .9 * mix(1, .48, u) * g0, depart = ease((t - D) / .08), elan = ease(part(t, .15, D)) * (1 - depart), trem = t < D ? .02 * sin(t * 95) * part(t, .08, .16) * (1 - part(t, .22, D)) : 0, vx = X(t + .045) - X(t - .045), vy = Y(t + .045) - Y(t - .045);
      let ecart = 0; if (t >= D) { ecart = atan2(vy, vx) - PI / 2 - ELAN; ecart -= TAU * Math.round(ecart / TAU); }
      const rot = t < D ? trem * 1.6 + ELAN * elan : ELAN + ecart * depart, mou = .1 * sin(t * 88) * part(t, D, D + .06), e = part(t, D, D + .06) * (1 - part(t, D + .06, D + .2));
      pose(s, P, X(t) + trem - sens * .1 * elan, Y(t) - .16 * (1 - g0) - .05 * elan, .85); taille(s, z * (1 + mou - .22 * e - .16 * u + .13 * elan), z * (1 - mou * .6 + .3 * e - .15 * elan), rot);
    };
    piece(fx, "fx_baudruche", 0, FIN, gonfle, { col, lum: 1.6 }); piece(fx, "fx_reflet", 0, FIN, gonfle, { lum: 2 });
    // vidé, il retombe en feuille morte
    let bas = 0; piece(fx, "fx_raplapla", FIN, 1.15, (s, t, k) => { bas ||= solPeint(fx, P, X(FIN), .85, .2); const y0 = Y(FIN), c = min(1, t / .98), b = sin(t * 7.2) * min(1, t * 5) * (1 - part(c, .9, 1)); pose(s, P, X(FIN) + .34 * b, mix(y0 + .14 * sin(PI * min(1, t / .22)), bas + .09, c * c * .35 + c * .65) + .09 * abs(b), .85); const z = .6 * pop(t / .14); taille(s, z, z * mix(1, .6, part(c, .9, 1)) * (.75 + .25 * abs(b)), -.6 * cos(t * 7.2) * (1 - c * c), 1 - part(k, .85, 1)); }, { col, lum: 1.8 });
  },
  s1_dixsurdix(fx, P, n) {
    // huit étoiles jaillissent des disques quand ils s'arrêtent
    const m = n(8); for (let i = 0; i < m; i++) { const a = (i + .5) / m * TAU, j = cos(a) < -.3 ? 0 : cos(a) > .3 ? 1 : 2, z = rnd(.24, .34), w = .22 + j * .15; piece(fx, "fx_etoile5", w, 1.25, (s, t, k) => { const r = mix(.45, 1, 1 - (1 - min(1, t / .5)) ** 3) + .06 * t; pose(s, P, cos(a) * 1.32 * r, 1.14 + sin(a) * .86 * r - .5 * max(0, t - .6) ** 2, -.12); const q = z * pop(t / .16) * (1 - .75 * part(k, .7, 1)); taille(s, q, q, sin(a) * 2 + t * 2.4 * (cos(a) > 0 ? -1 : 1), 1 - part(k, .85, 1)); }, OR); }
    // les trois notes du jury : gauche, droite, puis celle du milieu, devant et un peu plus haut
    for (const [j, x, y, a, q] of [[0, -.68, .92, .13, 1.16], [1, .68, .92, -.13, 1.16], [2, 0, 1.16, 0, 1.28]]) piece(fx, "fx_pancarte", j * .15, 2.1 - j * .06, (s, t) => {
      const o = part(t, 0, .34), r = 1 + 2.4 * (o - 1) ** 3 + 1.4 * (o - 1) ** 2, f = part(t, 1.6 - j * .06, 2.04 - j * .06), sort = -.12 * sin(PI * min(1, f / .35)) * (f < .35 ? 1 : 0), d = max(0, f - .35) / .65, amorti = exp(-max(0, t - .2) * 5) * sin(max(0, t - .2) * 26);
      pose(s, P, x * mix(.55, 1, min(1, r)), mix(SOL - q * .55, y, r) - sort - (y - SOL + q * .6) * d * d * d, .25 + (j === 2 ? .12 : 0)); taille(s, q * (1 - .1 * amorti - .16 * d), q * (1 + .1 * amorti + .14 * d), a * r + .11 * amorti + .035 * sin(t * 6 + j * 2) * o, min(1, t / .05));
    }, { lum: 1.3 });
    fx.flash(P, 0xffe0a0, 14, .2);
  },
};
