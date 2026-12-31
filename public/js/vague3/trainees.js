// Vague 3, lot « trainees » : six traînées de jetpack. Marche à suivre : RECETTE.md, § 7. Modèle : sugarAtelierEffets.js.
// Ce fichier n'importe JAMAIS effects.js ni vague3/particules.js.
// Une traînée = une table de réglages et UN dessin. Le vrai saut va à 18 m/s : un élément tous les 30 cm au mieux, d'où des
// dessins de 30 à 50 cm. La caméra du joueur passe au-dessus de son sillage : rien ne vient devant le viseur.
// pas (un élément tous les n envois, teintes dans l'ordre), balance (dandinement, en radians) et chute
// (vitesse vers le bas en plus, pour celui qui vole seulement : son sillage passe sous sa caméra) attendent leur branchement dans
// sugarJet ; d'ici là, rate sert de repli et la table marche telle quelle.
// moi : réglages vus par celui qui vole seulement (un fil plus fin et plus court, des tours ajoutés entre deux envois
// pour qu'il reste un vrai fil sous sa caméra) ; même branchement.
// Contrôle du lot : LOT=trainees node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
import { Color } from "three";
import { round, shine, starPath } from "../sugarAtelierEffets.js";
const { sin, cos, PI } = Math, TAU = PI * 2;

// ---------- Outils de dessin ----------
const trait = (g, col, l) => { g.lineJoin = g.lineCap = "round"; g.strokeStyle = col; g.lineWidth = l; g.stroke(); };
const plein = (g, col) => { g.fillStyle = col; g.fill(); };
const ligne = (g, ...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
const halo = (g, r, ...arrets) => { const d = g.createRadialGradient(0, 0, 0, 0, 0, r); arrets.forEach(([k, c]) => d.addColorStop(k, c)); round(g, 0, 0, r, d); };

/** Teintes poussées au-delà du blanc : le rendu du jeu assombrit les clairs et pâlit les jaunes. plus : part de blanc ajoutée. */
const vif = (force, plus, ...L) => L.map(h => new Color(h).multiplyScalar(force).addScalar(plus));

/** Dessins : nom(g) { … } sur une image de 128 points, repère centré, rayon utile 58. Noms en « tr_ » (l'autre lot écrit dans la même table). */
export const DESSINS = {
  tr_reverbere(g) { // une étoile allumée : halo chaud, bord vieil or pour le ciel clair, cœur blanc
    halo(g, 63, [0, "rgba(255,206,96,.75)"], [.45, "rgba(255,190,84,.42)"], [1, "rgba(255,176,70,0)"]);
    starPath(g, 40, .54); trait(g, "#8f4a0c", 16); trait(g, "#ffcf5c", 7.5);
    const d = g.createRadialGradient(0, 0, 3, 0, 0, 40); d.addColorStop(0, "#ffffff"); d.addColorStop(.2, "#fff6c8"); d.addColorStop(.55, "#ffd75a"); d.addColorStop(1, "#ffae1c"); plein(g, d);
  },
  tr_maille(g) { // un tour de fil, sans cerne et au bord très doux : bout à bout, les tours se fondent en un gros fil duveteux et torsadé
    const m = g.createRadialGradient(0, 0, 0, 0, 0, 63); m.addColorStop(0, "#e6e6e6"); m.addColorStop(.7, "#d2d0d2"); m.addColorStop(1, "rgba(210,208,210,0)"); round(g, 0, 0, 63, m);
    g.save(); g.globalCompositeOperation = "source-atop"; g.rotate(-1.15);
    for (let i = 0; i < 18; i++) { const y = -68 + i * 8, k = i % 4; g.beginPath(); g.moveTo(-66, y + 13); g.bezierCurveTo(-22, y - 13, 22, y + 13, 66, y - 13); trait(g, ["#8f7a8b", "#b8adb6", "#ffffff", "#ece6eb"][k], k ? 3.4 : 4.4); } g.restore();
    for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 38 + i % 7 * 3, b = a + (i % 2 ? .4 : -.4), q = 55 + i % 4 * 2.4; g.beginPath(); g.moveTo(cos(a) * r, sin(a) * r); g.quadraticCurveTo(cos(a) * q, sin(a) * q, cos(b) * q, sin(b) * q); trait(g, "rgba(255,255,255,.5)", 1.4); }
  },
  tr_enveloppe(g) { // une lettre par avion, vue de biais, sa cire au milieu
    g.rotate(-.16); g.transform(1, .06, -.14, 1, 0, 0);
    ligne(g, -51, -34, 51, -34, 51, 34, -51, 34); g.closePath(); trait(g, "#4a2b3c", 14); plein(g, "#fff6e4");
    g.save(); g.clip(); let k = 0; const bord = (x, y, u, v) => { g.fillStyle = k++ % 2 ? "#2458cc" : "#e02642"; g.fillRect(x, y, u, v); };
    for (let x = -49; x < 40; x += 13) bord(x, -34, 9.5, 11); for (let y = -20; y < 20; y += 13) bord(40, y, 11, 9.5); for (let x = 39.5; x > -50; x -= 13) bord(x, 23, 9.5, 11); for (let y = 10.5; y > -24; y -= 13) bord(-51, y, 11, 9.5); g.restore();
    ligne(g, -42, -25, 0, 9, 42, -25); g.closePath(); plein(g, "#ffe3b8"); ligne(g, -42, -25, 0, 9, 42, -25); trait(g, "#8a5a4a", 4.5);
    round(g, 0, 7, 15, "#7a0c20"); round(g, 0, 7, 12, "#e32742"); shine(g, -4, 2, 4.5, 2.6, -.6, .8);
  },
  tr_chaussette(g) { // blanche : elle prend la teinte ; rayures, talon et pointe plus sombres
    const sock = () => { g.beginPath(); g.moveTo(-22, -50); g.lineTo(18, -50); g.lineTo(18, 4); g.bezierCurveTo(20, 14, 34, 20, 44, 27); g.bezierCurveTo(56, 38, 44, 54, 28, 52); g.bezierCurveTo(8, 50, -26, 40, -24, 16); g.closePath(); };
    sock(); trait(g, "#33253f", 13); plein(g, "#ffffff"); g.save(); g.clip();
    g.fillStyle = "#7d6a86"; for (const y of [-31, -14, 3]) g.fillRect(-40, y, 80, 8.5); round(g, -24, 30, 19, "#7d6a86"); round(g, 47, 42, 20, "#7d6a86"); g.restore();
    g.beginPath(); g.roundRect(-28, -56, 52, 17, 6); trait(g, "#33253f", 8); plein(g, "#ffffff");
  },
  tr_note(g) { // deux croches qui sonnent faux : barre qui ondule, hampe pliée, une tête qui pend ; gris moyen, car les teintes sont poussées
    const barre = () => { g.beginPath(); g.moveTo(-26, -34); g.bezierCurveTo(-12, -58, 2, -46, 8, -34); g.bezierCurveTo(14, -22, 28, -24, 42, -46); };
    const corps = (c, plus) => { for (const [x, y, r] of [[-39, 19, -.35], [25, 40, .5]]) { g.beginPath(); g.ellipse(x, y, 17, 13, r, 0, TAU); plein(g, c); if (plus) trait(g, c, plus); }
      ligne(g, -26, 16, -26, -34); trait(g, c, 8 + plus); ligne(g, 42, -46, 49, -16, 29, 4, 36, 32); trait(g, c, 8 + plus); barre(); trait(g, c, 17 + plus); };
    corps("#2a1642", 11); corps("#878787", 0); barre(); g.save(); g.translate(0, -3); trait(g, "rgba(255,255,255,.55)", 4); g.restore(); shine(g, -44, 14, 6, 3.4, -.5, .75); shine(g, 20, 34, 6, 3.4, .4, .75);
  },
  tr_gommette(g) { // l'autocollant : étoile ronde, bord presque blanc (teintes poussées), cerne gris, un reflet
    starPath(g, 35, .56); trait(g, "#2b2533", 42); trait(g, "#ffffff", 32); trait(g, "#878787", 17); plein(g, "#878787"); shine(g, -12, -17, 9, 5, -.6, .7);
  },
};

/** Traînées : s1_x: { flame: […], tex: "tr_…", cols: […], … }, tout sur UNE ligne ; tex = un dessin de la table DESSINS. */
export const TRAINEES = {
  s1_reverberes: { flame: [0xfff3b0, 0xffe08a], tex: "tr_reverbere", cols: vif(1.4, 0, 0xffffff, 0xffeebc, 0xffdc94), size: [.46, .6], rate: .4, pas: 3, down: .05, wide: .04, swell: .25, life: 1.6, late: .6, op: .9 },
  s1_laine: { flame: [0xff5f8f, 0xffd84a], tex: "tr_maille", cols: vif(1.35, 0, 0xff3f7c, 0x14b4ba), helix: .25, size: [.5, .5], moi: { helix: .2, size: [.4, .4], life: .33 }, rate: 1, pas: 1, down: .7, g: 2.5, chute: 2.2, wide: .001, swell: 0, life: .64, late: .8, op: .9 },
  s1_enretard: { flame: [0xffffff, 0xbfe6ff], tex: "tr_enveloppe", cols: vif(1.5, 0, 0xffffff, 0xfff1de), size: [.46, .62], rate: .4, pas: 3, down: .9, g: 1.5, sway: .9, spin: 1.2, wide: .6, life: 1.5, late: .6, op: .9 },
  s1_chaussettes: { flame: [0x2fb8bc, 0xffffff], tex: "tr_chaussette", cols: vif(1.4, 0, 0xff6fa6, 0x2fb8bc, 0xffc928, 0x3f63e0, 0xff8424, 0xa98bf0, 0x3fb75f, 0xf0305a, 0xfff1de, 0x9a2f96), size: [.46, .6], rate: .4, pas: 3, down: 1.2, g: 5, spin: 3, wide: 1.3, life: 1.4, late: .6, op: .9 },
  s1_fausses: { flame: [0xffd36a, 0xff7fae], tex: "tr_note", cols: vif(3, .04, 0xff3f8f, 0x0fb4ba, 0xffc21c, 0x8a5cf0), size: [.44, .56], rate: .42, pas: 3, balance: .32, down: .9, g: 3, sway: .9, wide: .8, life: 1.3, late: .6, op: .9 },
  s1_gommettes: { flame: [0xffd84a, 0x7fdcae], tex: "tr_gommette", cols: vif(3, .06, 0xf5305f, 0xff7a1a, 0xffc518, 0x2cc472, 0x12a4de, 0x8258ea), size: [.28, .4], rate: .65, down: 1.4, g: 6, spin: 6, wide: .9, life: 1.2, late: .6, op: .9 },
};
