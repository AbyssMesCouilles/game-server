// Arbre de compétences : 10 branches, 7 paliers. Un point par rang, trois pour les ultimes.
// Fichier partagé : le serveur l'utilise (dégâts, PV max, soins…) et le jeu aussi (déplacements, affichage).
// Règles : un palier se débloque quand assez de points sont investis dans la branche (TIER_PTS),
// et certains nœuds demandent un rang minimum dans un autre nœud (req).

const BRANCHES = [
  { id: "gun", name: "Armes à feu", icon: "🎯", color: "#ff8a3c", desc: "Dégâts, précision et rechargement des armes à feu." },
  { id: "mel", name: "Corps-à-corps", icon: "🗡️", color: "#ff4a6a", desc: "Coups plus forts et plus rapides, ruée du katana, armes lancées." },
  { id: "sur", name: "Survie", icon: "❤️", color: "#4fd18b", desc: "Plus de vie, soins plus efficaces, résistance aux dégâts." },
  { id: "mob", name: "Mobilité", icon: "👟", color: "#46b6ff", desc: "Vitesse, endurance, glissades, escalade et jetpack." },
  { id: "tac", name: "Tactique", icon: "🧪", color: "#a26bff", desc: "Explosifs, adrénaline, bonus d'élimination et astuces de survie." },
];
// points à investir dans la branche pour débloquer chaque palier (1 à 7)
const TIER_PTS = [0, 0, 3, 7, 11, 15, 19, 23];

// fx : effet PAR RANG (additionné). Les clés « mul » sont des pourcentages (+0.02 = +2 %).
const N = (id, branch, tier, name, icon, max, fx, desc, o = {}) => ({ id, branch, tier, name, icon, max, fx, desc, cost: o.cost || 1, req: o.req || null, ultimate: !!o.ultimate });
const NODES = [
  N("gun_dmg", "gun", 1, "Calibre", "💥", 5, { gunDmg: 0.004 }, "Dégâts des armes à feu +0,4 % par rang."),
  N("gun_reload", "gun", 1, "Mains rapides", "🔄", 5, { reload: -0.015 }, "Temps de recharge −1,5 % par rang."),
  N("gun_head", "gun", 2, "Œil de faucon", "🎯", 3, { headMul: 0.006 }, "Multiplicateur de tir à la tête +0,6 % par rang.", { req: ["gun_dmg",2] }),
  N("gun_spread", "gun", 2, "Poigne ferme", "✋", 3, { spread: -0.012 }, "Dispersion −1,2 % par rang.", { req: ["gun_reload",1] }),
  N("gun_kick", "gun", 2, "Maîtrise du recul", "🧲", 3, { kick: -0.02 }, "Recul −2 % par rang.", { req: ["gun_reload",1] }),
  N("gun_far", "gun", 3, "Longue portée", "🔭", 3, { far: 0.015 }, "Dégâts conservés à longue distance +1,5 point par rang.", { req: ["gun_head",1] }),
  N("gun_mag", "gun", 3, "Chargeur garni", "📦", 3, { mag: 0.015 }, "Capacité des chargeurs +1,5 % par rang.", { req: ["gun_spread",1] }),
  N("gun_aim", "gun", 4, "Tir posé", "🧘", 3, { aimDmg: 0.004 }, "Dégâts en visant +0,4 % par rang.", { req: ["gun_far",1] }),
  N("gun_sniper", "gun", 4, "Tireur d'élite", "🎖️", 2, { sniperDmg: 0.005 }, "Dégâts des snipers +0,5 % par rang.", { req: ["gun_head",3] }),
  N("gun_cap", "gun", 7, "Gâchette d'or", "👑", 1, { headRefill: 0.08 }, "Une élimination à la tête rend 8 % du chargeur.", { cost: 3, ultimate: true }),
  N("mel_dmg", "mel", 1, "Poigne de fer", "👊", 5, { meleeDmg: 0.009 }, "Dégâts de contact +0,9 % par rang."),
  N("mel_speed", "mel", 1, "Enchaînement", "⚡", 5, { meleeSpeed: -0.01 }, "Délai entre les coups −1 % par rang."),
  N("mel_range", "mel", 2, "Allonge", "📏", 3, { meleeRange: 0.013 }, "Portée de contact +1,3 % par rang.", { req: ["mel_dmg",2] }),
  N("mel_dash", "mel", 2, "Ruée", "💨", 3, { dash: 0.025 }, "Distance de la ruée du katana +2,5 % par rang.", { req: ["mel_speed",1] }),
  N("mel_life", "mel", 3, "Vampire", "🩸", 3, { meleeLifesteal: 1 }, "Récupère 1 PV par élimination au corps-à-corps et par rang.", { req: ["mel_range",1] }),
  N("mel_res", "mel", 3, "Garde", "🛡️", 3, { meleeRes: -0.015 }, "Dégâts de contact subis −1,5 % par rang.", { req: ["mel_dash",1] }),
  N("mel_throw", "mel", 4, "Lanceur", "🪃", 3, { throwDmg: 0.015 }, "Dégâts des armes lancées +1,5 % par rang.", { req: ["mel_life",1] }),
  N("mel_break", "mel", 4, "Brise-garde", "🔨", 2, { meleeShield: 0.025 }, "Dégâts de contact contre un bouclier +2,5 % par rang.", { req: ["mel_res",1] }),
  N("mel_cap", "mel", 7, "Berserker", "😤", 1, { berserk: 1 }, "À 35 PV ou moins, gagne 4 % de dégâts de contact et 2 % de vitesse.", { cost: 3, ultimate: true }),
  N("sur_hp", "sur", 1, "Constitution", "❤️", 5, { maxHp: 1 }, "Santé maximale +1 PV par rang."),
  N("sur_heal", "sur", 1, "Infirmier", "🩹", 4, { healPower: 0.015 }, "PV rendus par les soins +1,5 % par rang."),
  N("sur_shield", "sur", 2, "Recharge bouclier", "🧪", 3, { shieldPower: 0.02 }, "Bouclier reçu +2 % par rang.", { req: ["sur_heal",1] }),
  N("sur_speedheal", "sur", 2, "Gestes sûrs", "⏱️", 3, { healSpeed: -0.017 }, "Temps de soin −1,7 % par rang.", { req: ["sur_heal",2] }),
  N("sur_armor", "sur", 3, "Gilet renforcé", "🦺", 3, { armorCut: 0.01 }, "Absorption du gilet +1 point par rang.", { req: ["sur_shield",1] }),
  N("sur_regen", "sur", 3, "Récupération", "💚", 3, { regen: 0.35 }, "Après 6 s sans dégâts, récupère jusqu’à la moitié de tes PV à raison de 0,35 PV/s par rang.", { req: ["sur_hp",3] }),
  N("sur_res", "sur", 4, "Peau dure", "🪨", 3, { dmgRes: -0.004 }, "Dégâts subis −0,4 % par rang.", { req: ["sur_regen",1] }),
  N("sur_boom", "sur", 4, "Démineur", "🧯", 3, { boomRes: -0.025 }, "Dégâts d’explosion subis −2,5 % par rang.", { req: ["sur_armor",1] }),
  N("mob_speed", "mob", 1, "Foulée", "👟", 4, { moveSpeed: 0.005 }, "Vitesse de déplacement +0,5 % par rang."),
  N("mob_stamina", "mob", 1, "Endurance", "🫁", 4, { stamina: 0.025 }, "Efficacité et récupération d’endurance +2,5 % par rang."),
  N("mob_slide", "mob", 2, "Glissade", "🛹", 3, { slide: 0.02 }, "Vitesse de glissade +2 % par rang.", { req: ["mob_speed",1] }),
  N("mob_climb", "mob", 2, "Grimpeur", "🧗", 3, { climb: 0.025 }, "Vitesse d’escalade +2,5 % par rang.", { req: ["mob_stamina",1] }),
  N("mob_jet", "mob", 3, "Mécano jetpack", "🚀", 3, { jetCd: -0.025 }, "Recharge du jetpack −2,5 % par rang.", { req: ["mob_climb",1] }),
  N("mob_aim", "mob", 3, "Pas de loup", "🐾", 3, { aimSpeed: 0.015 }, "Vitesse de déplacement en visée +1,5 % par rang.", { req: ["mob_slide",1] }),
  N("mob_heal", "mob", 4, "Soins en marche", "🚶", 2, { healMove: 0.035 }, "Vitesse pendant un soin mobile +3,5 % par rang.", { req: ["mob_aim",1] }),
  N("mob_jump", "mob", 4, "Ressort", "🦘", 2, { jump: 0.012 }, "Impulsion de saut +1,2 % par rang.", { req: ["mob_jet",1] }),
  N("mob_cap", "mob", 7, "Fantôme", "👻", 1, { killSpeed: 1 }, "Une élimination donne 5 % de vitesse pendant 1,5 s.", { cost: 3, ultimate: true }),
  N("tac_boom", "tac", 1, "Artificier", "💣", 4, { boomDmg: 0.008 }, "Dégâts des explosifs +0,8 % par rang."),
  N("tac_adren", "tac", 1, "Shooté", "💉", 3, { adrenTime: 0.02 }, "Durée de l’adrénaline +2 % par rang."),
  N("tac_kill", "tac", 2, "Charognard", "🦴", 3, { killShield: 1 }, "Bouclier reçu à chaque élimination +1 par rang.", { req: ["tac_boom",1] }),
  N("tac_pick", "tac", 2, "Fouineur", "🧲", 2, { pickup: 0.05 }, "Rayon de ramassage +5 % par rang.", { req: ["tac_adren",1] }),
  N("tac_fire", "tac", 3, "Ignifugé", "🔥", 2, { burnRes: -0.045 }, "Brûlures subies −4,5 % par rang.", { req: ["tac_kill",1] }),
  N("tac_stun", "tac", 3, "Tête dure", "🪖", 2, { stunRes: -0.04 }, "Durée des étourdissements −4 % par rang.", { req: ["tac_pick",1] }),
  N("tac_streak", "tac", 4, "Élan", "📈", 2, { streakDmg: 0.002 }, "Dégâts +0,2 % par élimination de la série (3 max) et par rang.", { req: ["tac_fire",1] }),
  N("tac_kit", "tac", 4, "Trousse de départ", "🎒", 2, { startKit: 1 }, "En mode libre, reçois un bandage à la réapparition. Le rang 2 ajoute une petite boisson bouclier.", { req: ["tac_stun",1] }),
];
const catalog = require("./skillCatalog");
catalog.extend(BRANCHES, NODES, N);
const DETAILS = catalog.details;
const extraKeys = Object.keys(DETAILS);

const BY_ID = Object.assign(Object.create(null), Object.fromEntries(NODES.map(n => [n.id, n])));

/** Points dépensés (au total, ou dans une branche). */
function spent(levels, branch) { let s = 0; for (const id in levels || {}) { const n = BY_ID[id]; if (n && (!branch || n.branch === branch)) s += (levels[id] | 0) * n.cost; } return s; }
/** Peut-on ajouter un rang à ce nœud ? Retourne null si oui, sinon la raison. */
function canRaise(levels, id, points) {
  const n = BY_ID[id]; if (!n) return "Compétence inconnue.";
  const r = (levels && levels[id]) | 0; if (r >= n.max) return "Déjà au maximum.";
  if ((points | 0) < n.cost) return `Il faut ${n.cost} point${n.cost > 1 ? "s" : ""} de compétence.`;
  const need = TIER_PTS[n.tier] || 0, have = spent(levels, n.branch);
  if (have < need) return `Investis encore ${need - have} point${need - have > 1 ? "s" : ""} dans « ${BRANCHES.find(b => b.id === n.branch).name} » pour ce palier.`;
  if (n.req && ((levels && levels[n.req[0]]) | 0) < n.req[1]) return `Il faut « ${BY_ID[n.req[0]].name} » au rang ${n.req[1]}.`;
  return null;
}
/** Effets cumulés (bonus additionnés, puis convertis : multiplicateurs autour de 1, bonus plats). */
function skillFx(levels) {
  const a = {};
  for (const id in levels || {}) { const n = BY_ID[id], r = levels[id] | 0; if (!n || r <= 0) continue; for (const k in n.fx) a[k] = (a[k] || 0) + n.fx[k] * Math.min(r, n.max); }
  const m = k => 1 + (a[k] || 0);
  const result = {
    gunDmg: m("gunDmg"), headMul: m("headMul"), reload: m("reload"), spread: m("spread"), kick: m("kick"), far: a.far || 0, mag: a.mag || 0, aimDmg: m("aimDmg"), sniperDmg: m("sniperDmg"), headRefill: a.headRefill || 0,
    meleeDmg: m("meleeDmg"), meleeSpeed: m("meleeSpeed"), meleeRange: m("meleeRange"), dash: m("dash"), meleeLifesteal: a.meleeLifesteal || 0, meleeRes: m("meleeRes"), throwDmg: m("throwDmg"), meleeShield: m("meleeShield"), berserk: !!a.berserk,
    maxHp: a.maxHp || 0, healPower: m("healPower"), shieldPower: m("shieldPower"), healSpeed: m("healSpeed"), armorCut: a.armorCut || 0, regen: a.regen || 0, dmgRes: m("dmgRes"), boomRes: m("boomRes"),
    moveSpeed: m("moveSpeed"), stamina: m("stamina"), slide: m("slide"), climb: m("climb"), jetCd: m("jetCd"), aimSpeed: m("aimSpeed"), healMove: m("healMove"), jump: m("jump"), killSpeed: !!a.killSpeed,
    boomDmg: m("boomDmg"), adrenTime: m("adrenTime"), killShield: a.killShield || 0, pickup: m("pickup"), burnRes: m("burnRes"), stunRes: m("stunRes"), streakDmg: a.streakDmg || 0, startKit: a.startKit || 0,
  };
  for (const k of extraKeys) result[k] = m(k);
  return result;
}
/** Points max utiles (pour tout débloquer). */
const TOTAL_POINTS = NODES.reduce((s, n) => s + n.max * n.cost, 0);

module.exports = { DETAILS, BRANCHES, NODES, BY_ID, TIER_PTS, TOTAL_POINTS, spent, canRaise, skillFx };
