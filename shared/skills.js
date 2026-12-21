// Arbre de compétences : 5 branches, chaque nœud a des rangs (1 point par rang, 2 ou 3 pour les ultimes).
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
// points à investir dans la branche pour débloquer chaque palier (1 à 5)
const TIER_PTS = [0, 0, 3, 7, 12, 18];

// fx : effet PAR RANG (additionné). Les clés « mul » sont des pourcentages (+0.02 = +2 %).
const N = (id, branch, tier, name, icon, max, fx, desc, o = {}) => ({ id, branch, tier, name, icon, max, fx, desc, cost: o.cost || 1, req: o.req || null, ultimate: !!o.ultimate });
const NODES = [
  // ---- Armes à feu ----
  N("gun_dmg", "gun", 1, "Calibre", "💥", 5, { gunDmg: 0.02 }, "Dégâts des armes à feu +2 % par rang."),
  N("gun_reload", "gun", 1, "Mains rapides", "🔄", 5, { reload: -0.04 }, "Rechargement 4 % plus rapide par rang."),
  N("gun_head", "gun", 2, "Œil de faucon", "🎯", 3, { headMul: 0.04 }, "Dégâts des tirs à la tête +4 % par rang.", { req: ["gun_dmg", 2] }),
  N("gun_spread", "gun", 2, "Poigne ferme", "✋", 3, { spread: -0.04 }, "Dispersion −4 % par rang.", { req: ["gun_reload", 1] }),
  N("gun_kick", "gun", 2, "Maîtrise du recul", "🧲", 3, { kick: -0.06 }, "Recul −6 % par rang.", { req: ["gun_reload", 1] }),
  N("gun_far", "gun", 3, "Longue portée", "🔭", 3, { far: 0.05 }, "Les tirs lointains perdent 5 % de dégâts en moins par rang.", { req: ["gun_head", 1] }),
  N("gun_mag", "gun", 3, "Chargeur garni", "📦", 3, { mag: 0.05 }, "Chargeurs +5 % de munitions par rang (arrondi au-dessus).", { req: ["gun_spread", 1] }),
  N("gun_aim", "gun", 4, "Tir posé", "🧘", 3, { aimDmg: 0.03 }, "Dégâts +3 % par rang quand tu tires en visant.", { req: ["gun_far", 1] }),
  N("gun_sniper", "gun", 4, "Tireur d'élite", "🎖️", 2, { sniperDmg: 0.04 }, "Snipers et fusils de précision : dégâts +4 % par rang.", { req: ["gun_head", 3] }),
  N("gun_cap", "gun", 5, "Gâchette d'or", "👑", 1, { headRefill: 0.3 }, "ULTIME — chaque élimination à la tête remet 30 % du chargeur dans ton arme.", { cost: 3, ultimate: true, req: ["gun_aim", 1] }),
  // ---- Corps-à-corps ----
  N("mel_dmg", "mel", 1, "Poigne de fer", "👊", 5, { meleeDmg: 0.04 }, "Dégâts au corps-à-corps +4 % par rang."),
  N("mel_speed", "mel", 1, "Enchaînement", "⚡", 5, { meleeSpeed: -0.03 }, "Coups 3 % plus rapides par rang."),
  N("mel_range", "mel", 2, "Allonge", "📏", 3, { meleeRange: 0.05 }, "Portée des coups +5 % par rang.", { req: ["mel_dmg", 2] }),
  N("mel_dash", "mel", 2, "Ruée", "💨", 3, { dash: 0.08 }, "Distance de la ruée du katana +8 % par rang.", { req: ["mel_speed", 1] }),
  N("mel_life", "mel", 3, "Vampire", "🩸", 3, { meleeLifesteal: 5 }, "+5 PV par élimination au corps-à-corps, par rang.", { req: ["mel_range", 1] }),
  N("mel_res", "mel", 3, "Garde", "🛡️", 3, { meleeRes: -0.05 }, "Dégâts de corps-à-corps subis −5 % par rang.", { req: ["mel_dash", 1] }),
  N("mel_throw", "mel", 4, "Lanceur", "🪃", 3, { throwDmg: 0.06 }, "Armes lancées (couteau, hache, poêle…) : dégâts +6 % par rang.", { req: ["mel_life", 1] }),
  N("mel_break", "mel", 4, "Brise-garde", "🔨", 2, { meleeShield: 0.12 }, "Coups +12 % par rang contre un ennemi qui a du bouclier.", { req: ["mel_res", 1] }),
  N("mel_cap", "mel", 5, "Berserker", "😤", 1, { berserk: 1 }, "ULTIME — sous 35 PV : dégâts au corps-à-corps +15 % et déplacement +8 %.", { cost: 3, ultimate: true, req: ["mel_throw", 1] }),
  // ---- Survie ----
  N("sur_hp", "sur", 1, "Constitution", "❤️", 5, { maxHp: 4 }, "PV maximum +4 par rang."),
  N("sur_heal", "sur", 1, "Infirmier", "🩹", 4, { healPower: 0.05 }, "Soins de vie +5 % par rang."),
  N("sur_shield", "sur", 2, "Recharge bouclier", "🧪", 3, { shieldPower: 0.06 }, "Boissons bouclier +6 % par rang.", { req: ["sur_heal", 1] }),
  N("sur_speedheal", "sur", 2, "Gestes sûrs", "⏱️", 3, { healSpeed: -0.06 }, "Soins 6 % plus rapides par rang.", { req: ["sur_heal", 2] }),
  N("sur_armor", "sur", 3, "Gilet renforcé", "🦺", 3, { armorCut: 0.05 }, "Le gilet pare-balles arrête 5 % de dégâts en plus par rang.", { req: ["sur_shield", 1] }),
  N("sur_regen", "sur", 3, "Récupération", "💚", 3, { regen: 1 }, "Après 6 s sans dégâts : +1 PV/s par rang (jusqu'à la moitié de ta vie).", { req: ["sur_hp", 3] }),
  N("sur_res", "sur", 4, "Peau dure", "🪨", 3, { dmgRes: -0.02 }, "Tous les dégâts subis −2 % par rang.", { req: ["sur_regen", 1] }),
  N("sur_boom", "sur", 4, "Démineur", "🧯", 3, { boomRes: -0.08 }, "Dégâts d'explosion subis −8 % par rang.", { req: ["sur_armor", 1] }),
  N("sur_cap", "sur", 5, "Second souffle", "🌬️", 1, { secondWind: 1 }, "ULTIME — une fois par vie, un coup mortel te laisse à 1 PV.", { cost: 3, ultimate: true, req: ["sur_res", 1] }),
  // ---- Mobilité ----
  N("mob_speed", "mob", 1, "Foulée", "👟", 4, { moveSpeed: 0.015 }, "Vitesse de déplacement +1,5 % par rang."),
  N("mob_stamina", "mob", 1, "Endurance", "🫁", 4, { stamina: 0.08 }, "Endurance +8 % par rang (sprint plus long, récupère plus vite)."),
  N("mob_slide", "mob", 2, "Glissade", "🛹", 3, { slide: 0.06 }, "Glissades 6 % plus rapides par rang.", { req: ["mob_speed", 1] }),
  N("mob_climb", "mob", 2, "Grimpeur", "🧗", 3, { climb: 0.08 }, "Escalade et échelles 8 % plus rapides par rang.", { req: ["mob_stamina", 1] }),
  N("mob_jet", "mob", 3, "Mécano jetpack", "🚀", 3, { jetCd: -0.08 }, "Recharge du jetpack −8 % par rang.", { req: ["mob_climb", 1] }),
  N("mob_aim", "mob", 3, "Pas de loup", "🐾", 3, { aimSpeed: 0.05 }, "Déplacement en visée +5 % par rang.", { req: ["mob_slide", 1] }),
  N("mob_heal", "mob", 4, "Soins en marche", "🚶", 2, { healMove: 0.12 }, "En te soignant en marchant (gnôle, pomme…) : vitesse +12 % par rang.", { req: ["mob_aim", 1] }),
  N("mob_jump", "mob", 4, "Ressort", "🦘", 2, { jump: 0.04 }, "Sauts 4 % plus hauts par rang.", { req: ["mob_jet", 1] }),
  N("mob_cap", "mob", 5, "Fantôme", "👻", 1, { killSpeed: 1 }, "ULTIME — chaque élimination donne +20 % de vitesse pendant 3 s.", { cost: 3, ultimate: true, req: ["mob_heal", 1] }),
  // ---- Tactique ----
  N("tac_boom", "tac", 1, "Artificier", "💣", 4, { boomDmg: 0.04 }, "Dégâts de tes explosions +4 % par rang."),
  N("tac_adren", "tac", 1, "Shooté", "💉", 3, { adrenTime: 0.08 }, "Adrénaline : effet 8 % plus long par rang."),
  N("tac_kill", "tac", 2, "Charognard", "🦴", 3, { killShield: 5 }, "+5 de bouclier par élimination, par rang.", { req: ["tac_boom", 1] }),
  N("tac_pick", "tac", 2, "Fouineur", "🧲", 2, { pickup: 0.15 }, "Rayon de ramassage +15 % par rang.", { req: ["tac_adren", 1] }),
  N("tac_fire", "tac", 3, "Ignifugé", "🔥", 2, { burnRes: -0.15 }, "Brûlures subies −15 % par rang.", { req: ["tac_kill", 1] }),
  N("tac_stun", "tac", 3, "Tête dure", "🪖", 2, { stunRes: -0.15 }, "Étourdissements et mises à terre 15 % plus courts par rang.", { req: ["tac_pick", 1] }),
  N("tac_streak", "tac", 4, "Élan", "📈", 2, { streakDmg: 0.01 }, "+1 % de dégâts par élimination de ta série (3 max), par rang.", { req: ["tac_fire", 1] }),
  N("tac_kit", "tac", 4, "Trousse de départ", "🎒", 2, { startKit: 1 }, "Tu réapparais avec des bandages (rang 2 : et des petites boissons bouclier).", { req: ["tac_stun", 1] }),
  N("tac_cap", "tac", 5, "Dernier recours", "🧨", 1, { martyr: 1 }, "ULTIME — à ta mort, tu lâches une grenade dégoupillée.", { cost: 3, ultimate: true, req: ["tac_streak", 1] }),
];
const BY_ID = Object.fromEntries(NODES.map(n => [n.id, n]));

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
  return {
    gunDmg: m("gunDmg"), headMul: m("headMul"), reload: m("reload"), spread: m("spread"), kick: m("kick"), far: a.far || 0, mag: a.mag || 0, aimDmg: m("aimDmg"), sniperDmg: m("sniperDmg"), headRefill: a.headRefill || 0,
    meleeDmg: m("meleeDmg"), meleeSpeed: m("meleeSpeed"), meleeRange: m("meleeRange"), dash: m("dash"), meleeLifesteal: a.meleeLifesteal || 0, meleeRes: m("meleeRes"), throwDmg: m("throwDmg"), meleeShield: m("meleeShield"), berserk: !!a.berserk,
    maxHp: a.maxHp || 0, healPower: m("healPower"), shieldPower: m("shieldPower"), healSpeed: m("healSpeed"), armorCut: a.armorCut || 0, regen: a.regen || 0, dmgRes: m("dmgRes"), boomRes: m("boomRes"), secondWind: !!a.secondWind,
    moveSpeed: m("moveSpeed"), stamina: m("stamina"), slide: m("slide"), climb: m("climb"), jetCd: m("jetCd"), aimSpeed: m("aimSpeed"), healMove: m("healMove"), jump: m("jump"), killSpeed: !!a.killSpeed,
    boomDmg: m("boomDmg"), adrenTime: m("adrenTime"), killShield: a.killShield || 0, pickup: m("pickup"), burnRes: m("burnRes"), stunRes: m("stunRes"), streakDmg: a.streakDmg || 0, startKit: a.startKit || 0, martyr: !!a.martyr,
  };
}
/** Points max utiles (pour tout débloquer). */
const TOTAL_POINTS = NODES.reduce((s, n) => s + n.max * n.cost, 0);

module.exports = { BRANCHES, NODES, BY_ID, TIER_PTS, TOTAL_POINTS, spent, canRaise, skillFx };
