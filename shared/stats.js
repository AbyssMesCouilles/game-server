// Statistiques réelles d'une arme : base × rareté × mods personnels du joueur.
// Fichier partagé : le serveur l'utilise (require) et le jeu aussi (compilé avec esbuild).
const DATA = require("./weapons.json");
const W = DATA.weapons, R = DATA.rarities, MODS = DATA.mods;

const def = kind => W[kind] || null;
const rarityIdx = id => Math.max(0, R.findIndex(r => r.id === id));

/** Un mod peut-il aller sur cette arme ? (classe, exclusions, accessoire intégré, zoom réservé à certains snipers) */
function compatible(modId, kind) {
  const m = MODS[modId], w = W[kind];
  if (!m || !w || !w.modClass) return false;
  if (!m.classes.includes(w.modClass)) return false;
  if (m.exclude && m.exclude.includes(kind)) return false;
  if (w.builtin && w.builtin[m.slot]) return false;
  if (m.unlockBy && !m.unlockBy[kind]) return false;
  return true;
}
/** Emplacements de mods disponibles pour une arme (avec la liste des mods compatibles par emplacement). */
function slotsFor(kind) {
  const out = {};
  for (const id in MODS) if (compatible(id, kind)) (out[MODS[id].slot] ||= []).push(id);
  return out;
}
const getStat = (stats, path) => path.split(".").reduce((o, k) => (o == null ? 0 : o[k]), stats || {}) || 0;
const unlockCond = (modId, kind) => { const m = MODS[modId]; return (m && m.unlockBy && m.unlockBy[kind]) || (m && m.unlock) || null; };
const unlockKey = (modId, kind) => (MODS[modId] && MODS[modId].unlockBy ? `${modId}@${kind}` : modId);
const isUnlocked = (unlocked, modId, kind) => (unlocked || []).includes(unlockKey(modId, kind));

/** Mods réellement actifs sur une arme : équipés par le joueur, débloqués et compatibles (un seul par emplacement). */
function activeMods(kind, equipped, unlocked) {
  const eq = (equipped && equipped[kind]) || {}, out = [];
  for (const slot in eq) {
    const id = eq[slot];
    if (id && MODS[id] && MODS[id].slot === slot && compatible(id, kind) && isUnlocked(unlocked, id, kind)) out.push(id);
  }
  return out;
}

function scaleDamage(s, k) {
  if (s.dmg) s.dmg *= k;
  if (s.dmgMax) s.dmgMax *= k;
  if (s.melee) s.melee.dmg *= k;
  if (s.throwable) s.throwable.dmg *= k;
  if (s.proj && s.proj.explode) s.proj.explode.dmg *= k;
  for (const o of blasts(s)) o.dmg *= k;
}
/** Petites explosions annexes (berlingot, bonbons de la montgolfière, pétards, geyser, onde de la sucette) : mêmes multiplicateurs que l'arme. */
const blasts = s => [s.pop, s.proj?.bombs, s.proj?.pops, s.proj?.geyser, s.melee?.quake].filter(Boolean);
/** Rotative : délai entre deux tirs selon l'élan du rouleau (0 : il démarre, 1 : lancé à fond). Un tir ajoute spinGain à l'élan. */
const spinCd = (s, k) => (s.spin ? s.cd + (s.spin.from - s.cd) * (1 - Math.max(0, Math.min(1, k))) ** 1.6 : s.cd);
const spinGain = (s, cd) => cd / (s.spin.time * 1000);

/** Compétences (arbre) appliquées aux statistiques de l'arme : mêmes calculs chez le serveur et chez le joueur. */
function applySkills(s, fx) {
  const shoots = ["hitscan", "ricochet", "charge", "projectile", "flame", "pulse", "bow"].includes(s.arch), boom = !!(s.proj && s.proj.explode);
  for (const o of blasts(s)) if (o !== s.melee?.quake) o.dmg *= fx.boomDmg;
  if (shoots && !boom) { s.dmg *= fx.gunDmg; if (s.dmgMax) s.dmgMax *= fx.gunDmg; }
  if (boom) { s.proj.explode.dmg *= fx.boomDmg; if (s.dmg) s.dmg *= fx.boomDmg; }
  if (s.cat === "sniper") { s.dmg *= fx.sniperDmg; if (s.dmgMax) s.dmgMax *= fx.sniperDmg; }
  if (s.melee) { s.melee.dmg *= fx.meleeDmg; s.melee.cd *= fx.meleeSpeed; s.melee.range *= fx.meleeRange; if (s.melee.dash) s.melee.dash *= fx.dash; if (s.melee.quake) s.melee.quake.dmg *= fx.meleeDmg; }
  if (s.melee) {
    if (s.melee.cone) s.melee.cone *= fx.meleeCone || 1;
    if (s.kind === "fists") { s.melee.range *= fx.fistRange || 1; s.melee.cd *= fx.fistTempo || 1; }
  }
  if (s.throwable) { s.throwable.dmg *= fx.throwDmg; s.throwable.speed *= fx.throwSpeed || 1; }
  if (s.arch === "throw" && s.proj?.speed) s.proj.speed *= fx.throwReach || 1;
  const family = s.cat;
  const reload = fx.reload * (family === "shotgun" ? fx.shotgunShell || 1 : fx[family+"Reload"] || 1);
  if (s.reload) s.reload *= reload;
  if (s.shellTime) s.shellTime *= reload * (fx.shellStart || 1);
  if (s.move && s.move < 1) s.move = 1-(1-s.move)*(fx.heavyCarry || 1);
  if (s.adsMove && s.adsMove < 1) s.adsMove = 1-(1-s.adsMove)*(fx.steadyAds || 1);
  if (s.spread) for (const k in s.spread) s.spread[k] *= fx.spread;
  if (shoots && s.spread) {
    const sp = s.spread;
    if (sp.aim) sp.aim *= (fx.aimSpread||1) * (fx[family+"Aim"]||1);
    if (sp.hip) sp.hip *= (fx.hipSpread||1) * (family==="pistol" ? fx.pistolHip||1 : 1);
    if (sp.move) sp.move *= (fx.moveSpread||1) * (family==="smg" ? fx.smgMove||1 : 1);
    if (sp.air) sp.air *= fx.airSpread||1;
    if (sp.sprint) sp.sprint *= fx.runSpread||1;
    s.bloom *= fx.bloomSkill||1;
    s.sway *= fx.swaySkill||1;
    s.kickUp *= (fx.vertKick||1) * (family==="ar" ? 1 : fx[family+"Kick"]||1) * (s.arch==="charge" ? fx.chargeKick||1 : 1);
    s.kickSide *= (fx.sideKick||1) * (family==="ar" ? fx.arKick||1 : 1);
  }
  s.kickUp *= fx.kick; s.kickSide *= fx.kick;
  if (fx.mag && s.mag > 1 && shoots) s.mag = Math.ceil(s.mag * (1 + fx.mag));
  if (fx.far && s.far) s.far = [s.far[0], Math.min(1, s.far[1] + fx.far)];
  if (s.head) s.head *= fx.headMul;
}

/** Statistiques finales. rar = indice de rareté (0 typique … 4 légendaire), mods = liste d'identifiants actifs, fx = effets des compétences. */
function stats(kind, rar = 0, mods = [], fx = null) {
  const w = W[kind]; if (!w) return null;
  const r = R[Math.max(0, Math.min(R.length - 1, rar | 0))];
  const s = JSON.parse(JSON.stringify(w));
  s.kind = kind; s.rar = rar | 0; s.rarity = r; s.mods = mods.slice();
  s.spread = s.spread || { hip: 0, aim: 0, move: 0, sprint: 0, air: 0 };
  scaleDamage(s, r.dmg * .94);
  if (s.reload) s.reload *= r.reload;
  if (s.shellTime) s.shellTime *= r.reload;
  s.silent = !!(w.builtin && w.builtin.muzzle === "silencer");
  s.kickUp = s.kick || 0; s.kickSide = s.kickSide || 0; s.bloom = s.bloom || 0; s.sway = s.sway || 0;
  let stability = 1;
  for (const id of mods) {
    const fx = (MODS[id] && MODS[id].fx) || {};
    if(fx.move)s.move=(s.move||1)*fx.move;
    if(fx.ap)s.ap=fx.ap;
    if (fx.silent) s.silent = true;
    if (fx.kickUp) s.kickUp *= 1 + (fx.kickUp-1)*.75;
    if (fx.kickSide) s.kickSide *= 1 + (fx.kickSide-1)*.75;
    if (fx.bloom) s.bloom *= 1 + (fx.bloom-1)*.75;
    if (fx.spread) for (const k in s.spread) s.spread[k] *= fx.spread;
    if (fx.reddot) { // rapproche la précision "à la hanche" de celle "en visée", sans jamais la dépasser
      const sp = s.spread;
      sp.hip = sp.aim + (sp.hip - sp.aim) * fx.reddot; sp.move *= fx.reddot; sp.sprint *= fx.reddot;
    }
    if (fx.dmg) scaleDamage(s, 1+(fx.dmg-1)*.65);
    if (fx.range && s.range) s.range *= fx.range;
    if (fx.magAdd) s.mag += fx.magAdd[w.cat] || 0;
    if (fx.reload) { s.reload *= fx.reload; if (s.shellTime) s.shellTime *= fx.reload; }
    if (fx.rate) s.cd *= fx.rate;
    if (fx.bipod) s.bipod = true;
    if (fx.laser) s.laser = true;
    if (fx.stability) stability *= fx.stability;
    if (fx.noGlint) s.noGlint = true;
    if (fx.zoom) s.zoom = fx.zoom;
    if (fx.extraZoom) s.extraZoom = fx.extraZoom;
    if (fx.adsMove) s.adsMove = fx.adsMove;
  }
  if (stability !== 1) { s.sway *= stability; s.kickUp *= stability; s.kickSide *= stability; }
  if (fx) applySkills(s, fx);
  return s;
}

/** Dispersion (radians) selon la situation. moving : 0..1. */
function spreadFor(s, o) {
  if (!s || !s.spread) return 0;
  const sp = s.spread;
  let v = o.aiming ? sp.aim : sp.hip;
  v += sp.move * (o.moving || 0);
  if (o.sprint) v += sp.sprint;
  if (o.air) v += sp.air;
  if (o.crouch) v *= 0.75;
  if (o.prone && s.cat === "sniper") return s.spread.aim * 0.3 + (o.bloom || 0) * 0.3; // couché au sniper : viseur minuscule, même en bougeant
  if (s.bipod) v *= s.cat === "shotgun" ? 0.7 : o.crouch ? 0.48 : 0.6;
  return v + (o.bloom || 0);
}

/** Tirage de la rareté d'un objet au sol (les niveaux élevés sont plus rares ; certaines armes sont limitées). */
function rollRarity(kind, rnd = Math.random) {
  const w = W[kind]; const allowed = (w && w.rarities) || R.filter(r => !r.exclusive).map(r => r.id); // raretés exclusives (Super légendaire) : seulement si l'arme les liste
  const pool = R.map((r, i) => ({ i, w: allowed.includes(r.id) ? r.weight : 0 })).filter(p => p.w > 0);
  let t = rnd() * pool.reduce((a, p) => a + p.w, 0);
  for (const p of pool) { if ((t -= p.w) < 0) return p.i; }
  return pool[pool.length - 1].i;
}

/** Soins : H = { amount (PV), shield (bouclier), mixed (PV d'abord, le reste en bouclier), cap (plafond PV), shieldCap }.
 *  Retourne ce qui sera réellement gagné. */
function healGain(H, hp, sh, ar = 0, mhp = 100, fx = null) {
  if (H.armor) return { hp: 0, sh: 0, ar: Math.max(0, H.armor - ar) }; // gilet : remet la durabilité à neuf
  const capH = H.cap || mhp, capS = H.shieldCap || 100, kh = (fx?.healPower || 1) * (H === W.bandage.heal ? fx?.bandageHeal || 1 : H.mixed ? fx?.mixedHeal || 1 : 1), ks = (fx && fx.shieldPower) || 1;
  if (H.mixed) { const a = Math.max(0, Math.min(Math.round(H.mixed * kh), mhp - hp)); return { hp: a, sh: Math.max(0, Math.min(Math.round(H.mixed * kh) - a, 100 - sh)) }; }
  return { hp: H.amount ? Math.max(0, Math.min(Math.round(H.amount * kh), capH - hp)) : 0, sh: H.shield ? Math.max(0, Math.min(Math.round(H.shield * ks), capS - sh)) : 0 };
}
/** Soin utile maintenant ? (adrénaline, café, soda et porte-bonheur : toujours ; patch : seulement s'il manque de la vie) */
const healUseful = (H, hp, sh, ar = 0, mhp = 100) => { if (H.boost || H.adren || H.roid || H.jump || H.lucky || H.zest || H.cool) return true; if (H.regen) return hp < mhp; const g = healGain(H, hp, sh, ar, mhp); return g.hp > 0 || g.sh > 0 || g.ar > 0; };
/** Gilet pare-balles : il encaisse ARMOR_CUT des dégâts (après le bouclier) et s'use d'autant de points que les dégâts reçus. */
const ARMOR_CUT = 0.45;

/** Dégâts affichés (par tir, plombs compris) et cadence, pour les fiches d'arme. */
function summary(s) {
  if (!s) return null;
  const per = s.melee ? s.melee.dmg : s.arch === "bow" ? `${Math.round(s.dmg * s.weak)}–${Math.round(s.dmg)}` : s.arch === "charge" ? `${Math.round(s.dmg)}–${Math.round(s.dmgMax)}`
    : s.proj && s.proj.explode ? Math.round(s.proj.explode.dmg) : s.pellets > 1 ? `${s.pellets} × ${Math.round(s.dmg)} = ${Math.round(s.pellets * s.dmg)} max` : Math.round(s.dmg);
  const cd = s.melee ? s.melee.cd : s.cd;
  return {
    damage: typeof per === "number" ? Math.round(per) : per,
    rpm: cd ? Math.round(60000 / cd) : 0,
    mag: s.mag || 0,
    reload: s.reload ? +s.reload.toFixed(2) : 0,
    reloadMode: s.reloadMode || "",
    shellTime: s.shellTime ? +s.shellTime.toFixed(2) : 0,
    head: s.head || 0,
  };
}

const { spec: rotationStats } = require("./rotations");
module.exports = { DATA, W, R, rotationStats, MODS, def, rarityIdx, compatible, slotsFor, getStat, unlockCond, unlockKey, isUnlocked, activeMods, stats, spreadFor, rollRarity, summary, healGain, healUseful, ARMOR_CUT, spinCd, spinGain };
