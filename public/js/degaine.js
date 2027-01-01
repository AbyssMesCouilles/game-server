import S from "../../shared/stats.js";

// Sortir une arme : un son par famille, tiré au hasard parmi de petites variantes, et la hauteur propre à chaque arme.
// Toutes les durées tiennent dans les 0,2 s où l'arme ne peut pas encore tirer.

/** Hauteur de la voix de chaque arme : plusieurs partagent le même enregistrement de tir, aucune ne sonne plus pareil. */
export const VOIX = {
  autopistol: 1.12, pistol_sil: 1.04, deagle: 0.87, derringer: 1.2, uzi: 1.1, dualuzi: 1.06, pdw: 1.17, vector: 0.92, smg_sil: 1.14,
  burst: 1.07, bullpup: 0.92, dmr: 0.9, battlerifle: 0.83, minigun: 1.16, hmg: 0.8, doublebarrel: 0.87, autoshotgun: 1.1, sawedoff: 1.16,
  dragon: 0.94, drumshot: 1.05, carbine: 1.2, lever: 1.09, semisniper: 0.95, nanmidas: 1.12, antimat: 0.82, musket: 0.9, elephant: 0.86,
  flaregun: 1.25, grenadelauncher: 0.85, snowball: 1.2, crossbow: 1.28, slingshot: 1.4,
};
export const voix = (arme, hasard = Math.random) => (VOIX[arme] || 1) * (0.98 + hasard() * 0.04);

const LAMES = new Set(["knife", "machete", "katana", "axe"]), METAL = new Set(["pan", "shovel", "sledge", "chair", "crt", "extinguisher", "baton"]), BOIS = new Set(["crossbow", "slingshot", "zbow", "harpoon", "s1_arcenciel"]);
/** Famille du son de dégaine. */
export function famille(arme) {
  const D = S.def(arme); if (!D || arme === "fists" || arme === "kick") return "mains";
  if (LAMES.has(arme)) return "lame"; if (METAL.has(arme)) return "metal"; if (BOIS.has(arme)) return "corde";
  if (D.arch === "melee") return "manche"; if (D.cat === "throw") return "goupille"; if (D.cat === "heal") return "flacon";
  if (D.arch === "rotation" || D.arch === "deploy") return "gadget";
  if (D.cat === "pistol") return "poing"; if (D.cat === "shotgun") return "pompe"; if (D.cat === "sniper") return "culasse";
  if (D.cat === "lmg" || D.cat === "launcher" || D.arch === "flame") return "lourde"; return "fusil";
}

/** a : le moteur de sons (audio.js). Joue la sortie de l'arme vers « dest ». */
export function joueDegaine(a, arme, dest, hasard = Math.random) {
  const r = (x, y) => x + hasard() * (y - x), f = famille(arme), h = (VOIX[arme] || 1) * r(0.94, 1.06), i = Math.floor(hasard() * 3);
  const tissu = (v, d, delay = 0) => a.noise({ dur: d, vol: v, type: "bandpass", f0: r(1100, 1700), f1: r(500, 800), q: 0.7, a: d * 0.35, dest, delay });
  const clic = (hz, v, delay) => { a.noise({ dur: 0.022, vol: v, type: "bandpass", f0: hz * h, q: 5, a: 0.001, dest, delay }); a.tone({ type: "triangle", f0: hz * 0.5 * h, f1: hz * 0.38 * h, dur: 0.03, vol: v * 0.22, a: 0.001, dest, delay }); };
  const glisse = (f0, f1, v, d, delay) => a.noise({ dur: d, vol: v, type: "bandpass", f0: f0 * h, f1: f1 * h, q: 2.6, a: d * 0.3, dest, delay });
  const poids = (hz, v, delay) => { a.tone({ f0: hz * h, f1: hz * 0.55 * h, dur: 0.07, vol: v, a: 0.002, dest, delay }); a.noise({ dur: 0.045, vol: v * 0.7, type: "lowpass", f0: 1100, dest, delay }); };
  switch (f) {
    case "mains": tissu(0.07, 0.13); if (i) tissu(0.04, 0.08, 0.07); break;
    case "poing": // étui de cuir, puis la glissière reprend sa place
      tissu(0.12, 0.08); poids(210, 0.1, 0.045); glisse(1500, 2300, 0.14, 0.04, 0.085 + r(0, 0.012)); clic(i === 1 ? 2500 : 2100, 0.2, 0.135 + r(0, 0.012)); break;
    case "fusil": // sangle, main sur le garde-main, sélecteur de tir
      tissu(0.13, 0.1); poids(150, 0.16, 0.06); clic(1500, 0.14, 0.075); if (i) clic(2500, 0.16, 0.15); else glisse(1300, 2100, 0.13, 0.05, 0.12); break;
    case "pompe": tissu(0.12, 0.09); poids(125, 0.2, 0.05); glisse(1150, 800, 0.17, 0.05, 0.09); glisse(850, 1350, 0.17, 0.05, 0.145); break;
    case "culasse": tissu(0.14, 0.11); poids(120, 0.17, 0.06); clic(1400, 0.15, 0.1); glisse(1000, 1700, 0.13, 0.05, 0.11); clic(2300, 0.19, 0.165); break;
    case "lourde": tissu(0.15, 0.14); poids(82, 0.27, 0.06); clic(900, 0.17, 0.09); for (let k = 0; k < 3; k++) clic(r(2400, 3300), 0.05, 0.11 + k * 0.028); break; // bande de cartouches, crochets
    case "lame": { // la lame quitte son fourreau et chante
      const n = { katana: 2900, machete: 2100, axe: 1500 }[arme] || 3500; glisse(n * 0.6, n * 1.25, 0.15, 0.12, 0);
      a.tone({ type: "triangle", f0: n * r(0.97, 1.03), dur: 0.26, vol: 0.035, a: 0.01, dest, delay: 0.1 }); a.tone({ f0: n * 1.51, dur: 0.18, vol: 0.016, a: 0.01, dest, delay: 0.105 }); break; }
    case "metal": tissu(0.09, 0.07); poids(170, 0.12, 0.05); a.tone({ type: "triangle", f0: r(820, 980) * h, dur: 0.16, vol: 0.045, a: 0.002, dest, delay: 0.06 }); break;
    case "manche": tissu(0.1, 0.08); poids(i ? 190 : 230, 0.15, 0.06); glisse(700, 1100, 0.07, 0.07, 0.08); break;
    case "corde": tissu(0.1, 0.09); poids(240, 0.11, 0.05); a.tone({ type: "triangle", f0: r(150, 180) * h, f1: 130 * h, dur: 0.14, vol: 0.09, a: 0.004, dest, delay: 0.1 }); break;
    case "goupille": tissu(0.13, 0.09); clic(2700, 0.12, 0.07); if (i) clic(3300, 0.07, 0.11); break;
    case "flacon": tissu(0.11, 0.1); a.tone({ f0: r(1250, 1700), dur: 0.05, vol: 0.05, a: 0.002, dest, delay: 0.08 }); clic(1900, 0.07, 0.1); break;
    default: tissu(0.1, 0.08); clic(1700, 0.14, 0.06); a.tone({ type: "triangle", f0: 620 * h, f1: 930 * h, dur: 0.07, vol: 0.06, dest, delay: 0.1 });
  }
}

/** Lâcher une arme ou un objet : il tombe avec le poids et la matière de sa famille. */
export function joueLacher(a, arme, dest, hasard = Math.random) {
  const r = (x, y) => x + hasard() * (y - x), f = famille(arme), h = r(0.9, 1.1);
  const lourd = { lourde: 1.5, pompe: 1.25, culasse: 1.3, fusil: 1.15, metal: 1.2, manche: 1, poing: 0.8, lame: 0.7, corde: 0.8, gadget: 0.9, goupille: 0.6, flacon: 0.5, mains: 0.4 }[f] || 1;
  a.noise({ dur: 0.07 + 0.03 * lourd, vol: 0.2 + 0.06 * lourd, type: "lowpass", f0: 1000 * h / lourd, dest });
  a.tone({ f0: 150 * h / lourd, f1: 80 * h / lourd, dur: 0.07 + 0.03 * lourd, vol: 0.17 + 0.05 * lourd, dest });
  if (f === "lame" || f === "metal") a.tone({ type: "triangle", f0: r(1700, 2600), dur: 0.14, vol: 0.04, a: 0.002, dest, delay: 0.02 }); // le métal tinte
  else if (f === "flacon" || f === "goupille") a.noise({ dur: 0.03, vol: 0.1, type: "bandpass", f0: r(2200, 3000), q: 4, dest, delay: 0.03 });
  else if (lourd > 1) a.noise({ dur: 0.03, vol: 0.12, type: "bandpass", f0: r(1300, 1800) * h, q: 4, dest, delay: r(0.05, 0.08) }); // petit rebond de la mécanique
}
