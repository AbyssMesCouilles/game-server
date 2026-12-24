// Fiches d'armes (inventaire, objets au sol, écran des mods) : nom, rareté, statistiques réelles, mods.
import S from "../../shared/stats.js";
import { itemIcon } from "./items.js";

export const rarColor = r => (S.R[r] || S.R[0]).color;
export const rarName = r => (S.R[r] || S.R[0]).name;
const deg = v => (v * 180 / Math.PI).toFixed(1).replace(".", ",") + "°";
const num = (v, d = 1) => (+v).toFixed(d).replace(".", ",").replace(/,0$/, "");

/** Lignes de statistiques réelles (rareté et mods compris). */
export function statRows(kind, rar = 0, mods = []) {
  const s = S.stats(kind, rar, mods), D = S.def(kind); if (!s) return [];
  const rows = [], sm = S.summary(s);
  if (D.heal) {
    const H = D.heal;
    if (H.mixed) rows.push(["Soin", `+${H.mixed} PV, le surplus en bouclier`]);
    if (H.amount) rows.push(["Soin", `+${H.amount} PV${H.cap && H.cap < 100 ? ` (jusqu'à ${H.cap})` : ""}`]);
    if (H.armor) rows.push(["Gilet", `Réduit les dégâts de 45 % jusqu'à avoir encaissé ${H.armor} dégâts, puis casse`], ["Bouclier", "Aucun (séparé)"]);
    if (H.shield) rows.push(["Bouclier", `+${H.shield}${H.shieldCap && H.shieldCap < 100 ? ` (jusqu'à ${H.shieldCap})` : ""}`]);
    rows.push(["Durée", `${num(H.time)} s${H.mobile ? " (on peut bouger)" : " (immobile)"}`], ["Maximum", `${D.stack} par emplacement`]);
    return rows;
  }
  if (s.melee) {
    rows.push(["Dégâts", Math.round(s.melee.dmg)], ["Vitesse", `${num(1000 / s.melee.cd)} coups/s`], ["Portée", `${num(s.melee.range)} m`]);
    if (s.melee.stun) rows.push(["Effet", `Étourdit ${num(s.melee.stun / 1000)} s`]);
    if (s.melee.down) rows.push(["Effet", `Met à terre ${num(s.melee.down / 1000)} s`]);
    if (s.melee.push >= 4) rows.push(["Effet", "Repousse fort"]);
    if (s.throwable) rows.push(["Lancer", `${Math.round(s.throwable.dmg)} dégâts`]);
    return rows;
  }
  if (D.arch === "throw") { // (avant : seule l'explosion était prévue → fumigène, Molotov ou viande en main = inventaire cassé)
    const P = s.proj || {}, E = P.explode, F = P.fire;
    if (E) rows.push(["Dégâts", `${Math.round(E.dmg)} (rayon ${num(E.r)} m)`], ["Explose", `après ${num(P.fuse)} s`]);
    if (F) rows.push(["Feu", `${F.dps} dégâts/s pendant ${num(F.time)} s (rayon ${num(F.r)} m)`]);
    if (P.smoke) rows.push(["Fumée", `${num(P.smoke)} s, cache la vue`]);
    if (P.kind === "meat") rows.push(["Effet", "Attire les zombies"]);
    rows.push(["Maximum", `${D.stack} par emplacement`]);
    return rows;
  }
  const P = s.proj;
  if (P && P.explode) rows.push(["Dégâts", `${Math.round(P.explode.dmg)} (rayon ${num(P.explode.r)} m)`]);
  else if (D.arch === "flame") rows.push(["Dégâts", `${Math.round(s.dmg)} / souffle + brûlure ${s.flame.burnDps}/s`]);
  else rows.push(["Dégâts", sm.damage + (s.head && s.head !== 1 ? ` · tête ×${num(s.head)}` : "")]);
  if (s.pulse) rows.push(["Portée", `${num(s.pulse.range)} m (cône)`], ["Effet", "Repousse et étourdit"], ["Effet", "Renvoie roquettes et grenades"], ["Astuce", "Tire au sol pour décoller"]);
  if (D.dual) rows.push(["Effet", "Une arme dans chaque main"]);
  if (s.pellets > 1 && !P) rows.push(["Dégâts max", `${Math.round(s.pellets * s.dmg)} (tous les plombs)${s.head > 1 ? ` · ${Math.round(s.pellets * s.dmg * s.head)} à la tête` : ""}`]);
  rows.push(["Cadence", `${sm.rpm} coups/min`]);
  rows.push(["Chargeur", `${s.mag}`]);
  rows.push(["Rechargement", s.reloadMode === "shell" ? `${num(s.shellTime, 2)} s par cartouche` : `${num(s.reload, 2)} s`]);
  if (s.spread && D.arch !== "flame" && D.arch !== "pulse") rows.push(["Dispersion", `${deg(s.spread.hip)} hanche · ${deg(s.spread.aim)} visée`]);
  if (s.range) rows.push(["Portée", `${Math.round(s.range)} m`]);
  if (s.kickUp) rows.push(["Recul", `${Math.round(s.kickUp * 1000)}${s.kickSide ? ` · latéral ${Math.round(s.kickSide * 1000)}` : ""}`]);
  if (s.sway) rows.push(["Stabilité", s.sway <= 0.004 ? "Très stable" : s.sway <= 0.007 ? "Stable" : "Difficile à tenir"]);
  if (s.zoom) rows.push(["Zoom", `×${num(1 / s.zoom)}${s.extraZoom ? ` (+ ×${num(s.extraZoom)})` : ""}`]);
  if (s.silent) rows.push(["Son", "Silencieux"]);
  if (P && P.homing) rows.push(["Effet", "Poursuit les ennemis"]);
  if (P && P.stun) rows.push(["Effet", `Étourdit ${num(P.stun / 1000)} s`]);
  if (P && P.down) rows.push(["Effet", `Écrase au sol ${num(P.down / 1000)} s`]);
  if (s.bounces) rows.push(["Effet", `Rebondit ${s.bounces} fois, traverse les joueurs`]);
  if (s.arch === "charge") rows.push(["Effet", `Maintenir pour charger (${num(s.chargeTime)} s)`]);
  return rows;
}

/** Carte complète d'une arme. opts : { ammo, n, compact } */
export function weaponCard(kind, rar = 0, mods = [], opts = {}) {
  const D = S.def(kind); if (!D) return "";
  const col = rarColor(rar), cat = S.DATA.categories[D.cat] || "";
  const modsHtml = D.heal || D.arch === "throw" || kind === "fists" ? ""
    : `<div class="wc-mods ${mods.length ? "on" : ""}">${mods.length ? "Votre mod est actif sur cette arme ! · " + mods.map(m => S.MODS[m]?.name).join(", ") : "Pas de mods"}</div>`;
  const rows = opts.compact ? [] : statRows(kind, rar, mods);
  return `<div class="wcard" style="--rar:${col}">
    <div class="wc-head"><div class="wc-ico">${itemIcon(kind)}</div><div><div class="wc-name">${D.name}</div><div class="wc-rar">${rarName(rar)} · <span class="muted">${cat}</span></div></div></div>
    ${modsHtml}
    ${rows.length ? `<table class="wc-stats">${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>` : ""}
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
