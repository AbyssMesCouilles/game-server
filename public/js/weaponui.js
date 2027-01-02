// Fiches d'armes (inventaire, objets au sol, écran des mods) : nom, rareté, statistiques réelles, mods.
import S from "../../shared/stats.js";
import { itemIcon } from "./items.js";

export const rarColor = r => (S.R[r] || S.R[0]).color;
export const rarName = r => (S.R[r] || S.R[0]).name;
const deg = v => (v * 180 / Math.PI).toFixed(1).replace(".", ",") + "°";
const num = (v, d = 1) => (+v).toFixed(d).replace(".", ",").replace(/,0$/, "");

/** Lignes de statistiques réelles (rareté et mods compris). */
export function statRows(kind, rar = 0, mods = [], s = S.stats(kind, rar, mods), fx) {
  const D = S.def(kind); if (!s) return [];
  const rows = [], sm = S.summary(s);
  if (D.rotation) {
    const {range,ttl,cd}=S.rotationStats(kind,fx);
    if (range) rows.push(["Portée", num(range,2)+" m",range-D.rotation.range]);
    if (ttl) rows.push(["Durée", num(ttl,2)+" s",ttl-D.rotation.time]);
    rows.push(["Recharge",num(cd/1000,2)+" s",D.cd-cd],["Charges max.", D.stack]);
    return rows;
  }
  if (D.heal) {
    const H = D.heal;
    if (H.mixed) rows.push(["Soin", `+${H.mixed} PV, le surplus en bouclier`]);
    if (H.amount) rows.push(["Soin", `+${H.amount} PV${H.cap && H.cap < 100 ? ` (jusqu'à ${H.cap})` : ""}`]);
    if (H.armor) rows.push(["Gilet", `Réduit les dégâts de 45 % jusqu'à avoir encaissé ${H.armor} dégâts, puis casse`], ["Bouclier", "Aucun (séparé)"]);
    if (H.shield) rows.push(["Bouclier", `+${H.shield}${H.shieldCap && H.shieldCap < 100 ? ` (jusqu'à ${H.shieldCap})` : ""}`]);
    if (H.regen) rows.push(["Récupération", `+${H.regen.amount} PV en ${H.regen.time} s`]);
    if (H.boost) rows.push(["Vitesse", `+${Math.round(H.boost.speed * 100 - 100)} % pendant ${H.boost.time} s`]);
    if (H.adren) rows.push(["Dégâts subis", `−${Math.round(100 - H.adren.take * 100)} % pendant ${H.adren.time} s`], ["Dégâts infligés", `+${Math.round(H.adren.deal * 100 - 100)} % pendant ${H.adren.time} s`]);
    if (H.adren?.floor) rows.push(["Effet", `Impossible de tomber sous ${H.adren.floor} PV`]);
    if (H.roid) rows.push(["Effet", `Poings dévastateurs pendant ${H.roid} s`], ["Vitesse", `+15 % pendant ${H.roid} s`], ["Contrepartie", "Aucune autre arme pendant ce temps"]);
    if (H.jump) rows.push(["Saut", `×${num(H.jump.k, 2)} en vitesse d’envol pendant ${H.jump.time} s`]);
    if (H.cool) rows.push(["Effet", `Éteint le feu et en protège ${H.cool} s`]);
    if (H.zest) rows.push(["Effet", `Recharge ${Math.round(100 - H.zest.reload * 100)} % plus vite pendant ${H.zest.time} s`]);
    if (H.share) rows.push(["Partage", `Un coéquipier à moins de ${H.share} m reçoit la même chose`]);
    if (H.lucky) rows.push(["Effet", `Survit à un coup mortel avec ${H.lucky.hp} PV (${H.lucky.time} s)`]);
    rows.push(["Durée", `${num(H.time)} s${H.mobile ? " (on peut bouger)" : " (immobile)"}`], ["Maximum", `${D.stack} par emplacement`]);
    return rows;
  }
  if (s.melee) {
    rows.push(["Dégâts", Math.round(s.melee.dmg)], ["Vitesse", `${num(1000 / s.melee.cd)} coups/s`], ["Portée", `${num(s.melee.range)} m`]);
    if (s.melee.stun) rows.push(["Effet", `Étourdit ${num(s.melee.stun / 1000)} s`]);
    if (s.melee.down) rows.push(["Effet", `Met à terre ${num(s.melee.down / 1000)} s`]);
    if (s.melee.push >= 4) rows.push(["Effet", "Repousse fort"]);
    if (s.throwable) rows.push(["Lancer", `${Math.round(s.throwable.dmg)} dégâts`]);
    if (kind === "crt") rows.push(["Effet","Se brise à l’impact"]);
    if (kind === "breadstick") rows.push(["Solidité",s.uses+" coups avant de casser"]);
    if (kind === "extinguisher") rows.push(["Réserve",s.uses+" impulsions"],["Astuce","Vise le sol et maintiens le tir pour décoller"]);
    return rows;
  }
  if (D.arch === "throw") { // (avant : seule l'explosion était prévue → fumigène, Molotov ou viande en main = inventaire cassé)
    const P = s.proj || {}, E = P.explode, F = P.fire;
    if (E) rows.push(["Dégâts", `${Math.round(E.dmg)} (rayon ${num(E.r)} m)`], ["Explose", P.fuse ? `après ${num(P.fuse)} s` : P.kind === "c4" ? "quand tu le déclenches" : "à l'impact"]);
    if (P.heal) rows.push(["Soin", `+${P.heal.hps} PV/s pendant ${num(P.heal.time)} s (rayon ${num(P.heal.r)} m)`]);
    if (F) rows.push(["Feu", `${F.dps} dégâts/s pendant ${num(F.time)} s (rayon ${num(F.r)} m)`]);
    if (P.wall) rows.push(["Mur", `${P.wall.hp} PV pendant ${P.wall.life} s`]);
    if (P.puddle) rows.push(["Ralentit", `à ${Math.round(P.puddle.slow * 100)} % de la vitesse`], ["Flaque", `${num(P.puddle.time)} s (rayon ${num(P.puddle.r)} m)`]);
    if (P.geyser) rows.push(["Dégâts", Math.round(P.geyser.dmg)], ["Geyser", `propulse dans un rayon de ${num(P.geyser.r)} m`]);
    if (P.cloud) rows.push(["Nuage", `${num(P.cloud.time)} s (rayon ${num(P.cloud.r)} m)`], ["Vitesse", `+${Math.round(P.cloud.speed * 100 - 100)} % pour ton équipe`]);
    if (P.pops) rows.push(["Dégâts", `${P.pops.n} × ${Math.round(P.pops.dmg)}`]);
    if (P.decoy) rows.push(["Leurre", `${P.decoy.hp} PV pendant ${P.decoy.life} s`]);
    if (P.smoke) rows.push(["Fumée", `${num(P.smoke)} s, cache la vue`]);
    if (P.kind === "meat") rows.push(["Effet",kind==="meatBomb"?"Explose après la première bouchée":kind==="meatDeluxe"?"Attire aussi les Bullies, les sprinters et les archers":"Attire les zombies ordinaires et les Affamés"]);
    rows.push(["Maximum", `${D.stack} par emplacement`]);
    return rows;
  }
  if (D.arch === "deploy") { // tourelle, bouclier, détecteur, drone : rien d'une arme à feu
    const O = D.deploy || {};
    if (O.kind === "renifleur") return [...rows, ["Flair", `${O.range} m`], ["Effet", "En main, il te tire vers l'ennemi le plus proche"], ["Défaut", "Il aime aussi les fleurs"]];
    if (O.dmg) rows.push(["Dégâts", `${O.dmg} par tir`]);
    if (O.hp) rows.push(["Solidité", `${O.hp} PV`]);
    if (O.life) rows.push(["Durée", `${O.life} s`]);
    if (O.range) rows.push(["Portée", `${O.range} m`]);
    if (O.kind === "turret") rows.push(["Effet", "Tire toute seule sur les zombies"]);
    rows.push(["Maximum", `${O.max || D.stack || 1} posé${(O.max || D.stack || 1) > 1 ? "s" : ""}`]);
    return rows;
  }
  const P = s.proj;
  if (P && P.explode) rows.push(["Dégâts", `${Math.round(P.explode.dmg)} (rayon ${num(P.explode.r)} m)`]);
  else if (D.arch === "flame") rows.push(["Dégâts", `${Math.round(s.dmg)} / souffle${s.flame.burnDps ? ` + brûlure ${s.flame.burnDps}/s` : ""}`]);
  else rows.push(["Dégâts", sm.damage + (s.head && s.head !== 1 ? ` · tête ×${num(s.head)}` : "")]);
  if (s.pulse) rows.push(["Portée", `${num(s.pulse.range)} m (cône)`], ["Effet", "Repousse et étourdit"], ["Effet", "Renvoie roquettes et grenades"], ["Astuce", "Tire au sol pour décoller"]);
  if (D.dual) rows.push(["Effet", "Une arme dans chaque main"]);
  if (s.pellets > 1 && !P) rows.push(["Dégâts max", `${Math.round(s.pellets * s.dmg)} (tous les plombs)${s.head > 1 ? ` · ${Math.round(s.pellets * s.dmg * s.head)} à la tête` : ""}`]);
  rows.push(["Cadence", `${sm.rpm} coups/min`]);
  rows.push(["Chargeur", `${s.mag}`]);
  if (s.reloadMode) rows.push(["Rechargement", s.reloadMode === "shell" ? `${num(s.shellTime, 2)} s par cartouche` : `${num(s.reload, 2)} s`]);
  if (s.spread && D.arch !== "flame" && D.arch !== "pulse") rows.push(["Dispersion", `${deg(s.spread.hip)} hanche · ${deg(s.spread.aim)} visée`]);
  if (s.range) rows.push(["Portée", `${Math.round(s.range)} m`]);
  if (s.kickUp) rows.push(["Recul", `${Math.round(s.kickUp * 1000)}${s.kickSide ? ` · latéral ${Math.round(s.kickSide * 1000)}` : ""}`]);
  if (s.sway) rows.push(["Stabilité", s.sway <= 0.004 ? "Très stable" : s.sway <= 0.007 ? "Stable" : "Difficile à tenir"]);
  if (s.zoom) rows.push(["Zoom", `×${num(1 / s.zoom)}${s.extraZoom ? ` (+ ×${num(s.extraZoom)})` : ""}`]);
  if(kind==="dragon")rows.push(["Effet","Plombs incendiaires"]);
  if(kind==="elephant")rows.push(["Effet","Repousse à l’impact"]);
  if(s.ap)rows.push(["Perforation",Math.round(s.ap*100)+" %"]);
  if(s.move!==D.move || D.move)rows.push(["Mobilité",Math.round((s.move||1)*100)+" %"]);
  if (s.silent) rows.push(["Son", "Silencieux"]);
  if (kind === "s1_dragees") rows.push(["Effet", `Rebondit ${P.bounces} fois, puis éclate`], ["Astuce", "Chaque rebond ajoute 12 % de dégâts"]);
  if (P && P.bubble) rows.push(["Effet", `Enferme la cible ${num(P.bubble.time)} s dans une bulle`], ["Contre", "Tirer ou sauter la crève"]);
  if (P && P.homing) rows.push(["Effet", "Poursuit les ennemis"]);
  if (P && P.stun) rows.push(["Effet", `Étourdit ${num(P.stun / 1000)} s`]);
  if (P && P.down) rows.push(["Effet", `Écrase au sol ${num(P.down / 1000)} s`]);
  if (s.bounces) rows.push(["Effet", `Rebondit ${s.bounces} fois, traverse les joueurs`]);
  if (s.arch === "charge") rows.push(["Effet", `Maintenir pour charger (${num(s.chargeTime)} s)`]);
  return rows;
}

/** Comparer les données avant arrondi. Les valeurs négatives rendent
 * favorables une baisse du temps de rechargement, du recul, etc. */
function metrics(s){
  return {
    "Dégâts":s.proj?.explode?.dmg ?? s.dmg, "Dégâts max":s.dmg*s.pellets,
    "Portée":s.range, "Chargeur":s.mag, "Rechargement":-(s.shellTime || s.reload),
    "Cadence":-s.cd, "Stabilité":-s.sway, "Recul":-Math.hypot(s.kickUp,s.kickSide),
    "Dispersion":-(s.spread.hip+s.spread.aim), "Zoom": (s.extraZoom||1)/(s.zoom||1),
    "Perforation":s.ap||0, "Mobilité":s.move||1, "Son":Number(s.silent)
  };
}
export function comparison(kind,rar,mods=[],fx){
  const s=S.stats(kind,rar,mods);
  if(!s)return "";
  const rows=statRows(kind,rar,mods,s,fx);
  const base=mods.length ? S.stats(kind,rar) : null;
  const before=base && metrics(base), after=base && metrics(s);
  return rows.map(([label,value,skill])=>{
    const gain=skill ?? (base && after[label]-before[label]);
    return `<tr><td>${label}</td><td class="${gain>0?"gain":gain<0?"loss":""}">${gain>0?"▲ ":gain<0?"▼ ":""}${value}</td></tr>`;
  }).join("");
}
/** Carte complète d'une arme. opts : { compact, skills } */
export function weaponCard(kind, rar = 0, mods = [], opts = {}) {
  const D = S.def(kind); if (!D) return "";
  const col = rarColor(rar), cat = S.DATA.categories[D.cat] || "";
  const modsHtml = !D.modClass ? ""
    : `<div class="wc-mods ${mods.length ? "on" : ""}">${mods.length ? "Votre mod est actif sur cette arme ! · " + mods.map(m => S.MODS[m]?.name).join(", ") : "Pas de mods"}</div>`;
  const rows = opts.compact ? "" : comparison(kind, rar, mods, opts.skills);
  return `<div class="wcard" style="--rar:${col}">
    <div class="wc-head"><div class="wc-ico">${itemIcon(kind)}</div><div><div class="wc-name">${D.name}</div><div class="wc-rar">${rarName(rar)} · <span class="muted">${cat}</span></div></div></div>
    ${D.desc ? `<div class="wc-desc" style="margin:6px 0 2px;font-size:12px;line-height:1.35;opacity:.85">${D.desc}</div>` : ""}
    ${modsHtml}
    ${rows ? `<table class="wc-stats">${rows}</table>` : ""}
  </div>`;
}

/** Nom court pour la barre d'inventaire. */
export function shortName(kind) {
  const D = S.def(kind); if (!D) return "";
  const map = { pistol_sil: "Pistolet sil.", smg: "PM", smg_sil: "PM silencieux", ar: "Fusil d'assaut", lmg: "Mitrailleuse", shotgun: "Pompe Chasseur", tacshotgun: "Pompe tactique",
    sniper_tac: "Sniper tactique", sniper_heavy: "Sniper lourd", rpg: "Lance-roquettes", flamethrower: "Lance-flammes", ricochet: "Ricochets", chicken: "Lance-poulets",
    sausage: "Saucisses", pillow: "Coussins", knife: "Couteau", bat: "Batte", baton: "Matraque", charge: "Pistolet à charge", pulse: "Impulsion", dualuzi: "Double Uzi",
    dmr: "Précision", burst: "Rafale", doublebarrel: "Double canon", grenadelauncher: "Lance-grenades",
    shield_small: "Petite boisson", shield_big: "Grande boisson", alcohol: "Gnôle", vest: "Gilet", smoke: "Fumigène", shock: "Gren. impulsion", autopistol: "Pistolet auto", carbine: "Carabine préc.", battlerifle: "Fusil combat", lever: "Levier", autoshotgun: "Pompe auto", semisniper: "Sniper semi", antimat: "Anti-matériel",
    hmg: "Mitr. lourde", flaregun: "Détresse", snowball: "Boules de neige", guitar: "Guitare", molotov: "Molotov" };
  return map[kind] || D.name;
}
