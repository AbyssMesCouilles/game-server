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
  // ---- zombies des niveaux Extra (ajoutés à la fin : l'indice t des types existants ne change pas) ----
  // quad : quadrupède · thrower : lance des zombies · fire : enflamme · spit : crache de l'acide · boom : explose · armor : blindé de face
  // scream : hurle (accélère la horde) · burrow : creuse sous le mur · brood : petits à sa mort · fly : vole (ignore murs et rambardes)
  { id: "dog", name: "Chien zombie", hp: 45, speed: 5.4, dmg: 7, cd: 640, wind: 190, reach: 1.05, score: 60, scrap: 16, xp: 12, r: 0.34, h: 0.8, quad: 1, barDps: 9 },
  { id: "giant", name: "Géant", hp: 1500, speed: 1.05, dmg: 38, cd: 2500, wind: 720, reach: 2.3, score: 650, scrap: 170, xp: 130, r: 0.95, h: 3.1, thrower: 1, barDps: 75, heavy: 1 },
  { id: "burner", name: "Zombie en feu", hp: 130, speed: 1.6, dmg: 11, cd: 1100, wind: 380, reach: 1.25, score: 110, scrap: 32, xp: 20, r: 0.42, h: 1.78, fire: 1, barDps: 34, limbs: 1 },
  { id: "spitter", name: "Cracheur", hp: 110, speed: 1.25, dmg: 9, cd: 4200, wind: 950, reach: 1.25, score: 120, scrap: 38, xp: 22, r: 0.46, h: 1.76, spit: 1, limbs: 1 },
  { id: "bloater", name: "Kamikaze", hp: 85, speed: 1.55, dmg: 34, cd: 900, wind: 650, reach: 1.45, score: 130, scrap: 30, xp: 22, r: 0.55, h: 1.72, boom: 1 },
  { id: "armored", name: "Blindé", hp: 240, speed: 1.12, dmg: 15, cd: 1200, wind: 420, reach: 1.3, score: 160, scrap: 50, xp: 28, r: 0.5, h: 1.86, armor: 0.25, limbs: 1, barDps: 22 },
  { id: "screamer", name: "Hurleur", hp: 95, speed: 1.45, dmg: 8, cd: 1100, wind: 380, reach: 1.2, score: 150, scrap: 40, xp: 26, r: 0.4, h: 1.82, scream: 1, limbs: 1 },
  { id: "burrower", name: "Fouisseur", hp: 140, speed: 1.9, dmg: 15, cd: 1000, wind: 330, reach: 1.25, score: 140, scrap: 42, xp: 24, r: 0.44, h: 1.62, burrow: 1, limbs: 1 },
  { id: "mother", name: "Mère", hp: 720, speed: 0.95, dmg: 24, cd: 1800, wind: 620, reach: 1.6, score: 420, scrap: 120, xp: 80, r: 0.85, h: 2.3, brood: 5, barDps: 32, heavy: 1 },
  { id: "brood", name: "Rejeton", hp: 22, speed: 4.4, dmg: 4, cd: 620, wind: 180, reach: 0.95, score: 20, scrap: 6, xp: 4, r: 0.26, h: 0.92 },
  { id: "crows", name: "Nuée de corbeaux", hp: 70, speed: 4.2, dmg: 4, cd: 720, wind: 160, reach: 1.35, score: 120, scrap: 30, xp: 20, r: 0.6, h: 1.8, fly: 1 },
  { id:"rider", name:"Chevaucheur de cochon", hp:265, speed:2.35, charge:12, dmg:21, cd:3000, wind:600, reach:1.55, score:190, scrap:65, xp:32, r:.58, h:1.72, barDps:34 },
];
const CITY=require("./apocalypse");
ZT.push(...CITY.types);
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
  { n: 6, name: "Cauchemar", desc: "Tout ce que la décharge a de pire, plus vite et plus fort. Deux Démonteurs à la dernière vague.", hp: 2.1, dmg: 1.45, xp: 15000, nightmare: true,
    waves: [{ walker: 15, starved: 5, sprinter: 5, archer: 3, pig: 2 }, { walker: 16, starved: 5, sprinter: 7, archer: 4, pig: 3, bullie: 2 }, { walker: 18, starved: 6, sprinter: 8, archer: 4, pig: 3, bullie: 3, boss: 1 }, { walker: 20, starved: 6, sprinter: 9, archer: 5, pig: 4, bullie: 4, boss: 1 }, { walker: 22, starved: 7, sprinter: 10, archer: 6, pig: 4, bullie: 5, boss: 2 }] },
];
const NLEVELS = LEVELS.length;
const INF_UNLOCK = 3; // niveau à terminer pour débloquer l'infini

/** Niveaux EXTRA : le même niveau, avec les nouveaux zombies mélangés à la horde (débloqué dès que le niveau est terminé).
 *  pool = types qui peuvent apparaître (cumulés d'un niveau à l'autre) ; une partie des zombies de base leur laisse la place. */
const EXTRA_POOL = [
  ["dog", "bloater", "spitter"],
  ["dog", "bloater", "spitter", "armored", "crows"],
  ["dog", "bloater", "spitter", "armored", "crows", "screamer", "burrower"],
  ["dog", "bloater", "spitter", "armored", "crows", "screamer", "burrower", "burner", "giant"],
  ["dog", "bloater", "spitter", "armored", "crows", "screamer", "burrower", "burner", "giant", "mother"],
  ["dog", "bloater", "spitter", "armored", "crows", "screamer", "burrower", "burner", "giant", "mother"],
];
const EXTRA_XP = 0.45; // XP de la 1re victoire en Extra = 45 % de celle du niveau (moins qu'un niveau terminé la 1re fois)
const BIG = new Set(["giant", "mother"]); // au plus un par vague (deux en Cauchemar)
/** Composition d'une vague Extra : la vague du niveau, dont ~22-34 % des zombies de base deviennent des zombies Extra. */
function extraWave(lvl, wave, seed = Math.random) {
  const base = lvl ? { ...LEVELS[lvl-1].waves[wave-1] } : infWave(wave);
  if (!lvl) { lvl = Math.min(6, 2 + Math.ceil(wave / 3)); wave = Math.min(wave, 5); }
  const pool = EXTRA_POOL[lvl - 1].filter(k => !BIG.has(k) || wave >= 3);
  const total = Object.entries(base).reduce((a, [k, n]) => a + (k === "boss" ? 0 : n), 0);
  let n = Math.max(2, Math.round(total * (0.2 + 0.025 * lvl + 0.02 * wave)));
  const take = Math.min(base.walker || 0, Math.round(n * 0.55)); base.walker -= take;
  let bigs = 0; const maxBig = lvl >= 6 ? 2 : 1;
  while (n > 0) {
    const k = pool[Math.floor(seed() * pool.length)];
    if (BIG.has(k)) { if (bigs >= maxBig) continue; bigs++; base[k] = (base[k] || 0) + 1; n -= 4; continue; }
    const c = k === "dog" ? Math.min(3, n) : 1; base[k] = (base[k] || 0) + c; n -= c;
  }
  return base;
}

/** Mutation de la semaine : une règle qui change chaque lundi (heure de Paris). Les vagues sont celles du niveau MUT_LEVEL.
 *  L'XP de victoire se gagne une fois par rotation (à nouveau dès la semaine suivante). */
const MUT_LEVEL = 3, MUT_UNLOCK = 2, MUT_XP = 3500;
const MUTATIONS = [
  { id: "rush", name: "Ruée", icon: "⚡", desc: "Les zombies vont 35 % plus vite et frappent plus souvent.", speed: 1.35, cd: 0.85 },
  { id: "archers", name: "Pluie de flèches", icon: "🏹", desc: "Un tiers de la horde arrive armée d'arcs.", swap: { walker: ["archer", 0.33] } },
  { id: "glass", name: "Têtes de verre", icon: "🎯", desc: "Tirs dans la tête ×2, partout ailleurs ×0,6.", head: 2, body: 0.6 },
  { id: "volatile", name: "Instables", icon: "💥", desc: "Chaque zombie explose à sa mort. Gardez vos distances… ou profitez des réactions en chaîne.", deathBlast: 1 },
  { id: "vampire", name: "Vampires", icon: "🩸", desc: "Chaque élimination rend 4 PV, mais les zombies ont 25 % de vie en plus.", lifesteal: 4, hp: 1.25 },
  { id: "giants", name: "Colosses", icon: "🗿", desc: "Deux fois moins de zombies, mais deux fois plus solides… et plus gros.", count: 0.5, hp: 2.1, scale: 1.22 },
  { id: "swarm", name: "Fourmilière", icon: "🐜", desc: "50 % de zombies en plus, mais 35 % moins solides.", count: 1.5, hp: 0.65 },
  { id: "scarce", name: "Disette", icon: "🔩", desc: "Ferraille −40 %… mais l'établi démarre au niveau 2.", scrap: 0.6, bench: 2 },
  { id: "fog", name: "Brume", icon: "🌫️", desc: "Un brouillard épais recouvre la décharge : on les entend avant de les voir.", fog: 1 },
  { id: "invasion", name: "Invasion", icon: "☣️", desc: "Les zombies Extra débarquent en nombre : chiens, kamikazes, corbeaux, géants…", extra: 1 },
];
const MUT_BY_ID = Object.fromEntries(MUTATIONS.map(m => [m.id, m]));
const mutationOf = wk => MUTATIONS[((wk % MUTATIONS.length) + MUTATIONS.length) % MUTATIONS.length];

/** Atouts entre les vagues : à chaque pause, 3 cartes au hasard, on en garde une (cumulables jusqu'à la fin de la partie). */
const PERKS = [
  {"id": "execution", "name": "Bourreau", "icon": "🪓", "desc": "+40 % de dégâts sous 30 % de vie de la cible.", "max": 2, "rar": 1},
  {"id": "arc", "name": "Balles électriques", "icon": "⚡", "desc": "Un tir propage une décharge de 30 dégâts par niveau toutes les 0,6 s.", "max": 3, "rar": 2},
  {"id": "carnage", "name": "Carnage", "icon": "🩸", "desc": "Chaque élimination donne +4 % de dégâts pendant 4 s, jusqu’à cinq cumuls.", "max": 2, "rar": 2},
  {"id": "hide", "name": "Peau de porc", "icon": "🐗", "desc": "−25 % de dégâts des charges et des explosions de zombies.", "max": 2, "rar": 1},
  {"id": "adrenal", "name": "Adrénaline naturelle", "icon": "💓", "desc": "+15 % de vitesse sous 40 % de vie.", "max": 2, "rar": 1},
  {"id": "thorns", "name": "Épines", "icon": "🌵", "desc": "Renvoie 24 dégâts au contact.", "max": 3, "rar": 0},
  {"id": "last", "name": "Dernier rempart", "icon": "🛡️", "desc": "Une fois par vague, un coup fatal de zombie te laisse à 1 PV.", "max": 1, "rar": 2},
  {"id": "shop", "name": "Bon client", "icon": "🏷️", "desc": "−10 % sur les objets, armes et surprises de l’établi.", "max": 3, "rar": 0},
  {"id": "architect", "name": "Architecte", "icon": "🧱", "desc": "+40 % de solidité pour tes nouvelles rambardes.", "max": 3, "rar": 0},
  {"id": "share", "name": "Partage vital", "icon": "💞", "desc": "Les alliés dans un rayon de 9 m gagnent 35 % de tes soins.", "max": 2, "rar": 1},
  {"id": "endure", "name": "Infatigable", "icon": "👟", "desc": "−20 % d’endurance dépensée.", "max": 3, "rar": 0},
  {id:"breakTime",name:"Temps mort",icon:"⏳",desc:"+3 s entre les vagues pour toute l’équipe. Cumulable.",max:3,rar:1},
  {id:"ration",name:"Rations",icon:"🥫",desc:"+12 PV au début de chaque vague.",max:3,rar:0},
  {id:"reserve",name:"Fonds de secours",icon:"🧰",desc:"+40 boulons au début de chaque vague.",max:3,rar:1},
  { id: "vamp", name: "Vol de vie", icon: "🩸", desc: "+3 PV à chaque élimination.", max: 3, rar: 1 },
  { id: "crit", name: "Coup critique", icon: "🎲", desc: "15 % de chances de doubler les dégâts d'un coup.", max: 3, rar: 2 },
  { id: "head", name: "Tête chercheuse", icon: "🎯", desc: "+25 % de dégâts dans la tête.", max: 3, rar: 1 },
  { id: "brute", name: "Brute", icon: "🥊", desc: "+35 % de dégâts au corps à corps.", max: 3, rar: 1 },
  { id: "boom", name: "Démolisseur", icon: "💣", desc: "+30 % de dégâts des explosifs.", max: 3, rar: 1 },
  { id: "tough", name: "Peau dure", icon: "🪨", desc: "−12 % de dégâts subis des zombies.", max: 3, rar: 2 },
  { id: "scrap", name: "Ferrailleur", icon: "🔩", desc: "+25 % de ferraille.", max: 3, rar: 0 },
  { id: "regen", name: "Régénération", icon: "💚", desc: "Récupère 1 PV toutes les 2 s.", max: 2, rar: 2 },
  { id: "shield", name: "Bouclier de vague", icon: "🛡️", desc: "+30 de bouclier au début de chaque vague.", max: 2, rar: 1 },
  { id: "vigor", name: "Vigueur", icon: "❤️", desc: "+15 PV max.", max: 3, rar: 1 },
  { id: "speed", name: "Jambes de feu", icon: "👟", desc: "+8 % de vitesse de déplacement.", max: 2, rar: 1 },
  { id: "loot", name: "Pilleur", icon: "🎁", desc: "Les zombies lâchent parfois un bandage ou une grenade.", max: 2, rar: 0 },
  { id: "bars", name: "Charpentier", icon: "🪵", desc: "Rambardes −30 % et 25 % plus solides.", max: 1, rar: 0 },
  { id: "pierce", name: "Perforant", icon: "🔪", desc: "+12 % de dégâts sur tout.", max: 3, rar: 2 },
];
const PERK_BY_ID = Object.fromEntries(PERKS.map(p => [p.id, p]));

/** Améliorations permanentes (Atelier) : achetées avec les éclats 💠 gagnés à chaque partie de Décharge, gardées pour toujours. */
const META = [
  { id: "scrap", name: "Poches pleines", icon: "🔩", desc: r => `+${60 * r} ferraille au début de chaque partie`, cost: [15, 30, 50, 80, 120] },
  { id: "hp", name: "Peau épaisse", icon: "❤️", desc: r => `+${5 * r} PV max en Décharge`, cost: [25, 50, 90, 140] },
  { id: "kit", name: "Trousse de départ", icon: "🩹", desc: r => `+${r} bandage${r > 1 ? "s" : ""} au départ`, cost: [20, 45] },
  { id: "bar", name: "Charpentier", icon: "🪵", desc: r => `Rambardes −${15 * r} % (construction et réparation)`, cost: [20, 40, 70] },
  { id: "loot", name: "Fouilleur", icon: "🧲", desc: r => `+${6 * r} % de ferraille gagnée`, cost: [20, 40, 60, 90, 130] },
  { id: "perk", name: "Œil du stratège", icon: "🃏", desc: () => "4 atouts proposés au lieu de 3", cost: [120] },
  { id: "reroll", name: "Second choix", icon: "🔄", desc: () => "Relancer les atouts proposés, une fois par pause", cost: [90] },
  { id: "turret", name: "Mécanicien", icon: "🔧", desc: r => `Tourelles : +${25 * r} % de munitions`, cost: [30, 60, 100] },
];
const META_BY_ID = Object.fromEntries(META.map(m => [m.id, m]));
const metaRank = (acc, id) => Math.max(0, Math.min((META_BY_ID[id]?.cost.length) || 0, (acc && acc.decharge && acc.decharge.meta && acc.decharge.meta[id]) | 0));
/** Éclats gagnés en fin de partie : vagues terminées et victoire, selon la difficulté. */
function shardsOf({ lvl, won, waves, extra, mut }) {
  const diff = mut ? MUT_LEVEL : lvl || 0;
  if (!diff) return Math.round(waves * 1.1); // infini
  return Math.round((waves * (1 + 0.25 * diff) + (won ? 3 * diff : 0)) * (extra ? 1.5 : 1));
}

/** Tourelle (établi niveau 2) : objet à poser où l'on veut dans le cercle, tire seule sur les zombies. */
const TURRET = { lvl: 2, price: 450, refill: 140, ammo: 150, range: 16, cd: 190, dmg: 15, max: 3, perPlayer: 1, h: 1.55 };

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
const waveOf = (lvl, wave, extra) => (lvl ? (extra ? extraWave(lvl, wave) : LEVELS[lvl - 1].waves[wave - 1]) : extra ? extraWave(0, wave) : infWave(wave));
/** Niveau d'établi maximal : 3 dans les niveaux, 4 en Cauchemar, 5 en Infini. */
const benchMax = lvl => (!lvl ? 5 : lvl >= 6 ? 4 : 3);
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
function shopPrice(price, rank=0) { return Math.round(price * (1 - .1 * rank)); }
const SHOP = [
  // Packs de mobilité. Les outils d’ancrage nécessitent les façades de la ville.
  {id:"rot_ressort",kind:"rot_ressort",rar:1,n:3,price:130,lvl:1},
  {id:"rot_fusee",kind:"rot_fusee",rar:1,n:3,price:155,lvl:1},
  {id:"rot_mousse",kind:"rot_mousse",rar:2,n:5,price:185,lvl:1},
  {id:"rot_tremplin",kind:"rot_tremplin",rar:1,n:2,price:165,lvl:1},
  {id:"rot_pilon",kind:"rot_pilon",rar:2,n:2,price:170,lvl:2},
  {id:"rot_surf",kind:"rot_surf",rar:3,n:2,price:240,lvl:2},
  {id:"rot_courant",kind:"rot_courant",rar:2,n:2,price:245,lvl:2},
  {id:"rot_aile",kind:"rot_aile",rar:2,n:2,price:170,lvl:2},
  {id:"rot_grappin",kind:"rot_grappin",rar:2,n:3,price:220,lvl:1,city:true},
  {id:"rot_mur",kind:"rot_mur",rar:2,n:3,price:155,lvl:1,city:true},
  {id:"rot_liane",kind:"rot_liane",rar:3,n:3,price:235,lvl:2,city:true},
  {id:"rot_rail",kind:"rot_rail",rar:3,n:2,price:280,lvl:2,city:true},
  {id:"deluxe",kind:"meatDeluxe",n:1,price:145,lvl:1},
  {id:"steakbomb",kind:"meatBomb",n:1,price:210,lvl:2},
  {id:"dragon",kind:"dragon",rar:2,price:740,lvl:2},
  {id:"drumshot",kind:"drumshot",rar:2,price:900,lvl:3},
  {id:"elephant",kind:"elephant",rar:3,price:1100,lvl:3},
  {id:"ducks",kind:"ducks",rar:3,price:700,lvl:3},
  {id:"s1_bulles",kind:"s1_bulles",rar:2,price:620,lvl:2},
  {id:"s1_dragees",kind:"s1_dragees",rar:3,price:1050,lvl:3},
  // Saison 1 « Ciel de sucre » : onglet à part dans l'établi
  { id: "s1_petards", kind: "s1_petards", n: 2, price: 150, lvl: 1 }, { id: "s1_gaufre", kind: "s1_gaufre", n: 2, price: 100, lvl: 1 }, { id: "s1_sorbet", kind: "s1_sorbet", n: 2, price: 70, lvl: 1 }, { id: "s1_guimauve", kind: "s1_guimauve", n: 2, price: 90, lvl: 1 },
  { id: "s1_leurre", kind: "s1_leurre", n: 2, price: 150, lvl: 1 }, { id: "s1_nuee", kind: "s1_nuee", n: 2, price: 110, lvl: 1 }, { id: "s1_rouleau", kind: "s1_rouleau", rar: 1, price: 150, lvl: 1 }, { id: "s1_sucredorge", kind: "s1_sucredorge", rar: 1, price: 210, lvl: 1 }, { id: "s1_sirop", kind: "s1_sirop", rar: 1, price: 220, lvl: 1 },
  { id: "s1_caramel", kind: "s1_caramel", n: 2, price: 170, lvl: 2 }, { id: "s1_meringue", kind: "s1_meringue", n: 2, price: 190, lvl: 2 }, { id: "s1_soda", kind: "s1_soda", n: 2, price: 140, lvl: 2 }, { id: "s1_granite", kind: "s1_granite", n: 2, price: 150, lvl: 2 },
  { id: "s1_acidule", kind: "s1_acidule", n: 2, price: 160, lvl: 2 }, { id: "s1_bubbletea", kind: "s1_bubbletea", n: 1, price: 140, lvl: 2 }, { id: "s1_helice", kind: "s1_helice", rar: 2, price: 380, lvl: 2 }, { id: "s1_perles", kind: "s1_perles", rar: 2, price: 540, lvl: 2 },
  { id: "s1_berlingot", kind: "s1_berlingot", rar: 2, price: 560, lvl: 2 }, { id: "s1_macaron", kind: "s1_macaron", rar: 2, price: 620, lvl: 2 }, { id: "s1_arcenciel", kind: "s1_arcenciel", rar: 2, price: 600, lvl: 2 }, { id: "s1_chocolat", kind: "s1_chocolat", rar: 2, price: 640, lvl: 2 },
  { id: "s1_drone", kind: "s1_drone", n: 1, price: 380, lvl: 2 }, { id: "s1_sucette", kind: "s1_sucette", rar: 3, price: 520, lvl: 3 }, { id: "s1_filsucre", kind: "s1_filsucre", rar: 3, price: 900, lvl: 3 }, { id: "s1_reglisse", kind: "s1_reglisse", rar: 3, price: 960, lvl: 3 },
  { id: "s1_montgolfiere", kind: "s1_montgolfiere", rar: 3, price: 1300, lvl: 3 }, { id: "s1_chance", kind: "s1_chance", n: 1, price: 750, lvl: 3 },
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
  { id: "sticky2", kind: "sticky", n: 2, price: 190, lvl: 1 },
  { id: "soda", kind: "soda", n: 2, price: 70, lvl: 1 },
  { id: "umbrella", kind: "umbrella", rar: 0, price: 120, lvl: 1 },
  { id: "boomerang", kind: "boomerang", rar: 1, price: 160, lvl: 1 },
  { id: "harpoon", kind: "harpoon", rar: 1, price: 240, lvl: 1 },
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
  { id: "dualuzi", kind: "dualuzi", rar: 2, price: 600, lvl: 2 },
  { id: "pulse", kind: "pulse", rar: 2, price: 580, lvl: 2 },
  { id: "turret", kind: "turret", n: 1, price: 450, lvl: 2 },
  { id: "healnade2", kind: "healnade", n: 2, price: 240, lvl: 2 },
  { id: "dshield", kind: "deploy_shield", n: 1, price: 280, lvl: 2 },
  { id: "chainsaw", kind: "chainsaw", rar: 2, price: 520, lvl: 2 },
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
  chainsaw: { k: 2.6, arc: 0.75, n: 3, side: 0.8, push: 0 }, umbrella: { k: 1.7, arc: 0.9, n: 3, side: 0.7, push: 1.5 },
  s1_sucredorge: { k: 2.1, arc: 1.1, n: 6, side: 0.8, push: 0 }, s1_rouleau: { k: 1.8, arc: 0.9, n: 4, side: 0.75, push: 1 }, s1_sucette: { k: 2.3, arc: 0.9, n: 4, side: 0.75, push: 2 }, s1_helice: { k: 1.9, arc: Math.PI, n: 9, side: 0.9, push: 2 }, // l'hélice fauche tout autour
};
/** Objectifs bonus entre les vagues (risqués : des zombies arrivent par la brèche la plus proche). */
const OBJ = {
  hold: { name: "Tenir la zone", icon: "🚩", r: 2.6, need: 7000, desc: "Reste dans la zone (à plusieurs, ça va plus vite)" },
  crate: { name: "Caisse de ravitaillement", icon: "📦", r: 1.5, need: 4500, desc: "Reste près de la caisse pour la forcer" },
  gold: { name: "Zombie doré", icon: "✨", r: 0, need: 0, desc: "Abats-le avant qu'il s'enfuie (il court autour du cercle)" },
};
const objScrap = (t, wave) => t === "hold" ? 150 + 25 * wave : t === "crate" ? 60 + 10 * wave : 300 + 30 * wave;
const CRATE_LOOT = [["grenade", 0, 2], ["c4", 0, 2], ["shield_big", 0, 1], ["adrenaline", 0, 1], ["kit", 0, 1], ["ar", 2, 1], ["tacshotgun", 2, 1], ["steroids", 0, 1], ["molotov", 0, 2], ["lmg", 3, 1], ["sledge", 2, 1], ["meat", 0, 2], ["s1_macaron", 2, 1], ["s1_berlingot", 2, 1], ["s1_petards", 0, 2], ["s1_caramel", 0, 2], ["s1_gaufre", 0, 2]];

/** Récompenses du niveau 5 (toutes sur le thème des zombies). */
const REWARDS = [
  { type: "skin", id: "revenant", name: "Revenant", rar: "epic" },
  { type: "banner", id: "dch_charnier", name: "Charnier", rar: "epic" },
  { type: "tag", id: "dch_survivant", name: "Survivant", rar: "epic" },
  { type: "emote", id: "dch_rise", name: "Réveil des morts", rar: "epic" },
  { type: "loading", id: "dch_ecran", name: "Décharge : la horde", rar: "epic" },
];
/** Récompenses du Cauchemar (niveau 6). */
const NIGHTMARE_REWARDS = [
  { type: "banner", id: "dch_cauchemar", name: "Cauchemar", rar: "super" },
  { type: "tag", id: "dch_cauchemar", name: "Cauchemardesque", rar: "super" },
];

/** XP de passe de combat : vague terminée (selon le niveau ou la vague atteinte en infini). */
const waveXp = (lvl, wave) => (lvl ? Math.round((50 + 20 * wave) * (1 + 0.25 * (lvl - 1))) : 60 + 15 * wave);
const killXpMul = lvl => (lvl ? 1 + 0.15 * (lvl - 1) : 1.2);
const waveScore = (lvl, wave) => (lvl ? 120 * wave * lvl : 150 * wave);
const waveScrap = (lvl, wave) => 80 + 20 * wave;
const levelScore = lvl => 1000 * lvl;

/** Progression d'un compte : niveau atteint (le suivant à faire), infini débloqué ? */
const doneOf = acc => Math.max(0, Math.min(NLEVELS, (acc && acc.decharge && acc.decharge.done) | 0));
const levelOfAcc = acc => Math.min(NLEVELS, doneOf(acc) + 1);
const infUnlocked = acc => doneOf(acc) >= INF_UNLOCK;
/** Niveau Extra jouable : le niveau doit être terminé. Mutation : niveau MUT_UNLOCK terminé. */
const extraUnlocked = (acc, lvl) => lvl >= 1 && lvl <= doneOf(acc);
const mutUnlocked = acc => doneOf(acc) >= MUT_UNLOCK;
const extraDone = (acc, lvl) => !!(acc && acc.decharge && Array.isArray(acc.decharge.xdone) && acc.decharge.xdone.includes(lvl));
/** Clé des records : niveau (1-6), Extra (x1-x6), mutation de la semaine (m + semaine), infini. */
const keyOf = ({ lvl, extra, mut, wk }) => (mut ? "m" + wk : !lvl ? (extra ? "xinf" : "inf") : (extra ? "x" : "") + lvl);

const ultimateUnlocked = acc => doneOf(acc)>=6 && extraDone(acc,5);
function roster(input,city=false) {
  if (!input || typeof input!=="object") return null;
  const out={};
  for(const {id,city:urban} of ZT) if((city||!urban) && Number.isInteger(input[id]) && input[id]>0) out[id]=Math.min(20,input[id]);
  return Object.keys(out).length ? out : null;
}
function customWave(roster,n) {
  const ids=Object.keys(roster), counts={};
  for(let i=0;i<Math.max(ids.length,Math.min(48,6+n*2));i++){
    const id=ids[(i+n-1)%ids.length];
    counts[id]=(counts[id]||0)+1;
  }
  return counts;
}
module.exports = { shopPrice, roster, ultimateUnlocked, customWave, SURPRISE: 300, ZT, ZI, ARENA, gatePos, benchPos, LEVELS, NLEVELS, INF_UNLOCK, infWave, waveMul, waveOf, benchMax, WAVES, TIMING, MAX_ALIVE, BENCH, BAR, EXPAND, SHOP, REWARDS, NIGHTMARE_REWARDS, MELEE, OBJ, objScrap, CRATE_LOOT,
  waveXp, killXpMul, waveScore, waveScrap, levelScore, doneOf, levelOfAcc, infUnlocked, extraUnlocked, mutUnlocked, extraDone, keyOf,
  EXTRA_POOL, EXTRA_XP, extraWave, MUT_LEVEL, MUT_UNLOCK, MUT_XP, MUTATIONS, MUT_BY_ID, mutationOf, PERKS, PERK_BY_ID, META, META_BY_ID, metaRank, shardsOf, TURRET };
