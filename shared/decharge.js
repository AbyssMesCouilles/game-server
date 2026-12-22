// Mode DÉCHARGE : survie aux vagues de zombies dans un cercle de ferraille (5 niveaux de difficulté + mode infini).
// Fichier partagé : le serveur simule la horde, le jeu affiche les mêmes chiffres (prix, vagues, récompenses).

/** Types de zombies. hp/speed/dmg = valeurs de base (multipliées selon le niveau et la vague).
 *  speed : marche (m/s) · cd : délai entre deux attaques (ms) · wind : temps d'armement du coup (ms) · reach : allonge (m)
 *  score / scrap (ferraille) / xp : gains à l'élimination · r : rayon du corps · h : taille · eat : viande mangée par seconde
 *  meat : attiré par la viande (seulement les zombies de base) · limbs : peut perdre ses membres */
const ZT = [
  { id: "walker", name: "Zombie", hp: 100, speed: 1.35, dmg: 12, cd: 1100, wind: 380, reach: 1.25, score: 60, scrap: 24, xp: 14, r: 0.42, h: 1.75, meat: 1, eat: 7, limbs: 1 },
  { id: "bullie", name: "Bullie", hp: 360, speed: 1.0, dmg: 30, cd: 1750, wind: 560, reach: 1.8, score: 170, scrap: 60, xp: 32, r: 0.72, h: 2.15, limbs: 2, push: 7, barDps: 40 },
  { id: "sprinter", name: "Sprinter", hp: 55, speed: 5.3, dmg: 6, cd: 560, wind: 170, reach: 1.15, score: 80, scrap: 30, xp: 16, r: 0.38, h: 1.7, limbs: 1 },
  { id: "pig", name: "Porc zombifié", hp: 150, speed: 2.4, charge: 11, dmg: 24, cd: 2600, wind: 600, reach: 1.25, score: 100, scrap: 0, xp: 20, r: 0.55, h: 1.0, barDps: 30 },
  { id: "starved", name: "L'Affamé", hp: 80, speed: 1.5, dmg: 11, cd: 1000, wind: 340, reach: 1.25, score: 70, scrap: 24, xp: 14, r: 0.4, h: 1.7, meat: 1, eat: 14, limbs: 1 },
  { id: "boss", name: "Démonteur", hp: 3200, speed: 2.5, dmg: 55, cd: 2300, wind: 700, reach: 2.8, score: 1500, scrap: 400, xp: 400, r: 1.15, h: 3.6, boss: 1 },
  { id: "archer", name: "Archer pourri", hp: 70, speed: 1.35, dmg: 11, cd: 4000, wind: 1000, reach: 1.2, score: 110, scrap: 40, xp: 20, r: 0.4, h: 1.75, ranged: 1, limbs: 1 },
];
const ZI = Object.fromEntries(ZT.map((t, i) => [t.id, i]));

/** Arène : cercle de ferraille centré en (0, 0). 3 brèches (portes) par où arrivent les zombies, l'établi contre le mur au sud. */
const ARENA = {
  radii: [15, 19, 23],                                   // rayon selon les agrandissements (mode infini)
  gates: [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6],  // angles des brèches (x = cos·R, z = sin·R)
  gateNames: ["Nord", "Sud-Est", "Sud-Ouest"],
  gateW: 3.2,                                            // largeur d'une brèche (m)
  bench: Math.PI / 2,                                    // angle de l'établi
  wallH: 1.35,                                           // hauteur du mur (on tire par-dessus, les zombies ne l'escaladent pas)
};
const gatePos = (g, R, off = 0) => [Math.cos(ARENA.gates[g]) * (R + off), Math.sin(ARENA.gates[g]) * (R + off)];
const benchPos = R => [Math.cos(ARENA.bench) * (R - 1.4), Math.sin(ARENA.bench) * (R - 1.4)];

/** Niveaux : 5 vagues chacun, de plus en plus dures. hp / dmg : multiplicateurs. xp : bonus de la première victoire. */
const LEVELS = [
  { n: 1, name: "Le dépôt", desc: "Des zombies lents et quelques affamés. Pour apprendre à tenir le cercle.", hp: 1, dmg: 0.8, xp: 1500,
    waves: [{ walker: 6 }, { walker: 8, starved: 1 }, { walker: 10, starved: 2 }, { walker: 11, starved: 3, pig: 1 }, { walker: 13, starved: 4, pig: 2 }] },
  { n: 2, name: "Les carcasses", desc: "Les sprinters arrivent, et un premier Bullie à la dernière vague.", hp: 1.15, dmg: 0.9, xp: 2500,
    waves: [{ walker: 8, starved: 1 }, { walker: 9, starved: 2, sprinter: 2 }, { walker: 11, starved: 3, sprinter: 3, pig: 1 }, { walker: 12, starved: 3, sprinter: 4, pig: 2 }, { walker: 14, starved: 4, sprinter: 5, pig: 2, bullie: 1 }] },
  { n: 3, name: "Le broyeur", desc: "Archers pourris, Bullies… et le Démonteur à la fin.", hp: 1.3, dmg: 1, xp: 4000,
    waves: [{ walker: 9, starved: 2, sprinter: 1 }, { walker: 10, starved: 2, sprinter: 3, archer: 2 }, { walker: 12, starved: 3, sprinter: 4, archer: 2, pig: 2, bullie: 1 }, { walker: 14, starved: 3, sprinter: 5, archer: 3, pig: 2, bullie: 2 }, { walker: 14, starved: 4, sprinter: 5, archer: 3, pig: 2, bullie: 2, boss: 1 }] },
  { n: 4, name: "La fosse", desc: "Des vagues serrées, des zombies plus solides et plus rapides.", hp: 1.5, dmg: 1.15, xp: 6000,
    waves: [{ walker: 11, starved: 3, sprinter: 2 }, { walker: 12, starved: 3, sprinter: 4, archer: 2, pig: 1 }, { walker: 14, starved: 4, sprinter: 5, archer: 3, pig: 2, bullie: 2 }, { walker: 16, starved: 4, sprinter: 6, archer: 4, pig: 3, bullie: 3 }, { walker: 16, starved: 5, sprinter: 7, archer: 4, pig: 3, bullie: 3, boss: 1 }] },
  { n: 5, name: "Le roi de la ferraille", desc: "La horde complète. Survis aux 5 vagues pour débloquer les récompenses zombies.", hp: 1.75, dmg: 1.3, xp: 10000,
    waves: [{ walker: 13, starved: 3, sprinter: 3, archer: 1 }, { walker: 14, starved: 4, sprinter: 5, archer: 3, pig: 2, bullie: 1 }, { walker: 16, starved: 4, sprinter: 6, archer: 3, pig: 2, bullie: 3 }, { walker: 18, starved: 5, sprinter: 7, archer: 4, pig: 3, bullie: 3, boss: 1 }, { walker: 20, starved: 6, sprinter: 8, archer: 5, pig: 3, bullie: 4, boss: 1 }] },
];
const INF_UNLOCK = 3; // niveau à terminer pour débloquer l'infini

/** Composition d'une vague du mode infini (n = 1, 2, 3…) : plus de zombies, nouveaux types, Démonteur toutes les 5 vagues. */
function infWave(n) {
  const w = { walker: 6 + Math.round(n * 2.2), starved: Math.floor(n / 2) };
  if (n >= 2) w.pig = Math.min(5, Math.floor(n / 3));
  if (n >= 3) w.sprinter = Math.min(14, Math.floor(n * 0.8));
  if (n >= 4) w.bullie = Math.min(8, Math.floor((n - 2) / 2));
  if (n >= 5) w.archer = Math.min(8, Math.floor((n - 3) / 2));
  if (n % 5 === 0) w.boss = 1 + Math.floor(n / 15);
  return w;
}
/** Multiplicateurs d'une vague : vie, dégâts, vitesse (« leur vitesse augmente à chaque vague »). */
function waveMul(lvl, wave) {
  if (!lvl) return { hp: 1 + 0.13 * (wave - 1), dmg: Math.min(2.2, 0.85 + 0.06 * (wave - 1)), speed: Math.min(1.75, 1 + 0.045 * (wave - 1)) };
  const L = LEVELS[lvl - 1];
  return { hp: L.hp * (1 + 0.1 * (wave - 1)), dmg: L.dmg * (1 + 0.05 * (wave - 1)), speed: 1 + 0.07 * (wave - 1) + 0.03 * (lvl - 1) };
}
const waveOf = (lvl, wave) => (lvl ? LEVELS[lvl - 1].waves[wave - 1] : infWave(wave));
const WAVES = 5;
const TIMING = { prep: 12000, pause: 20000, pauseInf: 17000, end: 30000 };
const MAX_ALIVE = { levels: 24, inf: 30 };

/** Établi : niveaux (3 en mode niveaux, 5 en infini). Améliorer l'établi permet seulement de payer de meilleurs objets. */
const BENCH = { cost: [0, 0, 350, 800, 1600, 2800], max: 3, maxInf: 5 };
/** Rambardes (bordures de jardin en bois) : dès l'établi niveau 2, sur 2 brèches au plus (il en faut toujours une ouverte). */
const BAR = { lvl: 2, cost: 200, repair: 80, hp: 700, max: 2 };
/** Agrandissements du cercle (mode infini seulement). */
const EXPAND = [{ lvl: 4, cost: 1000 }, { lvl: 5, cost: 1800 }];

/** Catalogue de l'établi. lvl = niveau d'établi requis ; plus c'est « cheaté », plus c'est cher. */
const SHOP = [
  // niveau 1
  { id: "bandage3", kind: "bandage", n: 3, price: 60, lvl: 1 },
  { id: "meat1", kind: "meat", n: 1, price: 80, lvl: 1 },
  { id: "bat", kind: "bat", rar: 0, price: 80, lvl: 1 },
  { id: "guitar", kind: "guitar", rar: 1, price: 170, lvl: 1 },
  { id: "machete", kind: "machete", rar: 0, price: 110, lvl: 1 },
  { id: "revolver", kind: "revolver", rar: 1, price: 190, lvl: 1 },
  { id: "smg", kind: "smg", rar: 0, price: 220, lvl: 1 },
  { id: "shotgun", kind: "shotgun", rar: 0, price: 260, lvl: 1 },
  { id: "grenade2", kind: "grenade", n: 2, price: 160, lvl: 1 },
  // niveau 2
  { id: "kit", kind: "kit", n: 1, price: 140, lvl: 2 },
  { id: "shield2", kind: "shield_small", n: 2, price: 120, lvl: 2 },
  { id: "meat2", kind: "meat", n: 2, price: 150, lvl: 2 },
  { id: "molotov2", kind: "molotov", n: 2, price: 220, lvl: 2 },
  { id: "c4x2", kind: "c4", n: 2, price: 320, lvl: 2 },
  { id: "steroids", kind: "steroids", n: 1, price: 280, lvl: 2 },
  { id: "sledge", kind: "sledge", rar: 1, price: 300, lvl: 2 },
  { id: "katana", kind: "katana", rar: 2, price: 420, lvl: 2 },
  { id: "ar", kind: "ar", rar: 2, price: 480, lvl: 2 },
  { id: "ak", kind: "ak", rar: 2, price: 520, lvl: 2 },
  { id: "tacshotgun", kind: "tacshotgun", rar: 2, price: 560, lvl: 2 },
  { id: "sniper_tac", kind: "sniper_tac", rar: 2, price: 540, lvl: 2 },
  // niveau 3
  { id: "shield_big", kind: "shield_big", n: 1, price: 260, lvl: 3 },
  { id: "vest", kind: "vest", n: 1, price: 320, lvl: 3 },
  { id: "adrenaline", kind: "adrenaline", n: 1, price: 550, lvl: 3 },
  { id: "c4x3", kind: "c4", n: 3, price: 450, lvl: 3 },
  { id: "lmg", kind: "lmg", rar: 3, price: 850, lvl: 3 },
  { id: "autoshotgun", kind: "autoshotgun", rar: 3, price: 900, lvl: 3 },
  { id: "flamethrower", kind: "flamethrower", rar: 3, price: 950, lvl: 3 },
  { id: "sniper_heavy", kind: "sniper_heavy", rar: 3, price: 1000, lvl: 3 },
  { id: "zombifier", kind: "zombifier", rar: 4, price: 1400, lvl: 3 },
  // niveau 4 (infini)
  { id: "steroids2", kind: "steroids", n: 2, price: 500, lvl: 4 },
  { id: "ar_leg", kind: "ar", rar: 4, price: 1500, lvl: 4 },
  { id: "minigun", kind: "minigun", rar: 4, price: 2200, lvl: 4 },
  { id: "railgun", kind: "railgun", rar: 4, price: 2400, lvl: 4 },
  { id: "superadrenaline", kind: "superadrenaline", n: 1, price: 1500, rar: 5, lvl: 4 },
  // niveau 5 (infini)
  { id: "zombifier_x", kind: "zombifier", rar: 5, price: 3200, lvl: 5 },
  { id: "nanmidas", kind: "nanmidas", rar: 5, price: 5000, lvl: 5 },
];

/** Corps-à-corps contre la horde : les armes longues balaient tous les zombies dans leur arc et frappent très fort (le prix du contact).
 *  k = dégâts ×, arc = demi-angle balayé (rad), n = zombies touchés au maximum, side = dégâts sur les autres (×), push = recul en plus. */
const MELEE = {
  bat: { k: 2.2, arc: 1.2, n: 6, side: 0.8, push: 1 }, guitar: { k: 2.0, arc: 1.35, n: 7, side: 0.8, push: 1 },
  sledge: { k: 2.4, arc: 1.05, n: 6, side: 0.8, push: 2 }, shovel: { k: 2.1, arc: 1.05, n: 5, side: 0.75, push: 3.5 },
  axe: { k: 2.1, arc: 0.95, n: 4, side: 0.75, push: 2.5 }, machete: { k: 1.9, arc: 0.95, n: 4, side: 0.7, push: 0 },
  pan: { k: 1.8, arc: 0.85, n: 3, side: 0.7, push: 1 }, baton: { k: 1.6, arc: 0.8, n: 3, side: 0.7, push: 0 },
  knife: { k: 1.6, arc: 0.5, n: 1, side: 1, push: 0 }, fists: { k: 1.5, arc: 0.5, n: 1, side: 1, push: 0 },
  katana: { k: 2.0 }, // ruée : dégâts × sur tout le trajet
};
/** Objectifs bonus entre les vagues (risqués : des zombies arrivent par la brèche la plus proche). */
const OBJ = {
  hold: { name: "Tenir la zone", icon: "🚩", r: 2.6, need: 7000, desc: "Reste dans la zone (à plusieurs, ça va plus vite)" },
  crate: { name: "Caisse de ravitaillement", icon: "📦", r: 1.5, need: 4500, desc: "Reste près de la caisse pour la forcer" },
  gold: { name: "Zombie doré", icon: "✨", r: 0, need: 0, desc: "Abats-le avant qu'il s'enfuie (il court autour du cercle)" },
};
const objScrap = (t, wave) => t === "hold" ? 150 + 25 * wave : t === "crate" ? 60 + 10 * wave : 300 + 30 * wave;
const CRATE_LOOT = [["grenade", 0, 2], ["c4", 0, 2], ["shield_big", 0, 1], ["adrenaline", 0, 1], ["kit", 0, 1], ["ar", 2, 1], ["tacshotgun", 2, 1], ["steroids", 0, 1], ["molotov", 0, 2], ["lmg", 3, 1], ["sledge", 2, 1], ["meat", 0, 2]];

/** Récompenses du niveau 5 (toutes sur le thème des zombies). */
const REWARDS = [
  { type: "skin", id: "revenant", name: "Revenant", rar: "epic" },
  { type: "banner", id: "dch_charnier", name: "Charnier", rar: "epic" },
  { type: "tag", id: "dch_survivant", name: "Survivant", rar: "epic" },
  { type: "emote", id: "dch_rise", name: "Réveil des morts", rar: "epic" },
  { type: "loading", id: "dch_ecran", name: "Décharge : la horde", rar: "epic" },
];

/** XP de passe de combat : vague terminée (selon le niveau ou la vague atteinte en infini). */
const waveXp = (lvl, wave) => (lvl ? Math.round((50 + 20 * wave) * (1 + 0.25 * (lvl - 1))) : 60 + 15 * wave);
const killXpMul = lvl => (lvl ? 1 + 0.15 * (lvl - 1) : 1.2);
const waveScore = (lvl, wave) => (lvl ? 120 * wave * lvl : 150 * wave);
const waveScrap = (lvl, wave) => 80 + 20 * wave;
const levelScore = lvl => 1000 * lvl;

/** Progression d'un compte : niveau atteint (le suivant à faire), infini débloqué ? */
const doneOf = acc => Math.max(0, Math.min(5, (acc && acc.decharge && acc.decharge.done) | 0));
const levelOfAcc = acc => Math.min(5, doneOf(acc) + 1);
const infUnlocked = acc => doneOf(acc) >= INF_UNLOCK;

module.exports = { ZT, ZI, ARENA, gatePos, benchPos, LEVELS, INF_UNLOCK, infWave, waveMul, waveOf, WAVES, TIMING, MAX_ALIVE, BENCH, BAR, EXPAND, SHOP, REWARDS, MELEE, OBJ, objScrap, CRATE_LOOT,
  waveXp, killXpMul, waveScore, waveScrap, levelScore, doneOf, levelOfAcc, infUnlocked };
