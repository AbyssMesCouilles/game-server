// Onglet « PASSE COCHONS » : mini passe temporaire de dix niveaux, puis vingt autres (vague 2), en mystère jusqu'à leur arrivée. À gauche mon avancement, au centre mon perso (le cochon dans
// le dos), à droite la récompense choisie, en bas les dix niveaux. Rien ne tourne en continu.
import COCHONS from "../../shared/cochons.js";
import PASS from "../../shared/pass.js";
import VUE from "../../shared/passVue.js";
import { aEffet } from "./cochons.js";

const $ = id => document.getElementById(id), nb = n => Math.round(n || 0).toLocaleString("fr-FR");
const TYPE = { bag: "Sac à dos cochon", tag: "Tag", banner: "Bannière", loading: "Écran de chargement", coins: "Pièces" };
const DESC = {
  bag: "Porté dans le dos. Son groin ballotte quand tu bouges, et il fait « groink groink » à chaque élimination.",
  tag: "Affiché à côté de ton pseudo.", banner: "Le fond de ta carte de profil, vu par tes amis.", loading: "Affiché au lancement de chaque partie.", coins: "À dépenser dans la boutique.",
};
// Ce que fait chaque cochon à effet (bouton « Voir l'effet »).
const EFFET = {
  cochon_bierre: "Sa bière clapote et déborde.", cochon_citron: "Il se fait presser à chaque « groink » : le jus sort par les narines.",
  cochon_debile: "Il se lèche le groin après une élimination, et de temps en temps sans raison.", cochon_coquillage: "Sa coquille se referme : il ne lui reste que son flair, puis il la rouvre avec le groin.",
  cochon_chicha: "Il tire une bouffée toutes les 15 secondes.", cochon_statue: "Un reflet lui traverse le bronze. Il jure qu'il n'a pas bougé.",
};
/** Place prise en haut et en bas de l'écran : la caméra du salon garde le perso entre les deux. */
export function mesuresCochons(w, h) { const carte = h <= 800 ? 150 : h <= 1000 ? 186 : h <= 1250 ? 220 : 258; return { haut: 96, carte, rail: carte + 92 }; }

export function creerPasseCochons(ctx) {
  const racine = $("tab-cochons"), vus = new Map(); let sel = null, essai = 0, page = 0;
  const visible = () => !racine.classList.contains("hidden");
  const moi = () => ctx.me?.cochons || { xp: 0, lvl: COCHONS.DEPART, into: 0, need: COCHONS.xpNeed(COCHONS.DEPART) };
  const ecrire = (el, html) => { if (vus.get(el) !== html) { vus.set(el, html); el.innerHTML = html; } };
  const vu = () => { try { return Number(localStorage.getItem("proto.cochonsVu") || 0); } catch { return 0; } };
  racine.innerHTML = `<section id="pcMoi" class="pc-boite" aria-label="Mon avancement"></section><section id="pcFiche" class="pc-boite" aria-live="polite"></section>
    <div id="pcPages" role="tablist" aria-label="Niveaux affichés"></div><div id="pcNiveaux" role="listbox" aria-label="Les niveaux du passe cochons"></div>`;
  const fin = () => COCHONS.max(ctx.maintenant()), mystere = n => n > fin() ? { lvl: n, mystere: true, type: "bag", name: "???", rar: "hard" } : null, niveau = n => n > COCHONS.TOTAL ? null : mystere(n) || COCHONS.REWARDS[n - 1] || null;
  const art = r => r.type === "bag" ? ctx.accessoryArt("bag", r.id) : r.type === "tag" ? `<span class="pc-tag">${ctx.tagHtml(r.id)}</span>`
    : r.type === "banner" ? `<span class="pc-ban" style="${ctx.bannerStyle(r.id)}"></span>` : r.type === "loading" ? `<img class="ld-thumb" data-ld="${r.id}" alt="">` : `<span class="pc-ico">🪙</span>`;
  const suivante = () => niveau(Math.min(moi().lvl + 1, fin()));

  function peindre() {
    const p = moi(), MAX = fin(), fini = p.lvl >= MAX, pct = fini ? 1 : p.into / p.need, reste = COCHONS.FIN - ctx.maintenant(), gain = k => "+" + nb(PASS.earnedXp(k, PASS.XP[k]));
    ecrire($("pcMoi"), `<div class="pc-titre"><small>MINI PASSE TEMPORAIRE</small><b>Passe cochons</b><em>⏳ ${reste > 0 ? `Encore ${VUE.reste(reste)} (jusqu'au 31 janvier inclus)` : "Terminé"}</em></div>
      <div class="pc-niveau"><strong>${p.lvl}</strong><div><b>${fini ? MAX < COCHONS.TOTAL ? "Vague 1 terminée !" : "Passe terminé, bravo !" : `${nb(p.need - p.into)} XP avant le niveau ${p.lvl + 1}`}</b><div class="pc-jauge"><i style="transform:scaleX(${pct.toFixed(3)})"></i></div><small>${fini ? MAX < COCHONS.TOTAL ? "Ton XP est gardée pour la vague 2" : "Tous les cochons sont à toi" : `${nb(p.into)} / ${nb(p.need)} XP`}</small></div></div>
      <p>Joue normalement : la même XP fait avancer ce passe <b>et</b> le passe de combat. Les niveaux sont plus longs, et ce que tu gagnes reste à toi.</p>
      <div class="pc-gains"><span>🎯 Élimination <b>${gain("kill")}</b></span><span>💥 Tête <b>${gain("headKill")}</b></span><span>🏁 Manche <b>${gain("round")}</b></span><span>📜 Quêtes <b>+${nb(PASS.XP.quest.easy)} à ${nb(PASS.XP.quest.epic)}</b></span></div>`);
    const r = sel || suivante(), ok = p.lvl >= r.lvl, porte = ok && ctx.porte(r), equip = ok && !porte && r.type !== "coins" && ctx.possede(r);
    if (r.mystere) ecrire($("pcFiche"), `<div class="pc-rang" style="--rc:#ff8fab"><span>Vague 2</span><b>NIVEAU ${r.lvl}</b></div><div class="pc-grand pc-mystere" style="--rc:#ff8fab"><span>?</span></div><h3>Récompense mystère</h3><small>Niveaux 11 à 30</small><p>De nouveaux cochons sont en préparation. L'XP que tu gagnes d'ici là compte déjà.</p><div class="pc-etat">⏳ <b>${COCHONS.arrivee(ctx.maintenant())}</b></div>`);
    else ecrire($("pcFiche"), `<div class="pc-rang" style="--rc:${ctx.couleur[r.rar]}"><span>${ctx.rarete[r.rar] || ""}</span><b>NIVEAU ${r.lvl}</b></div>
      <div class="pc-grand pc-${r.type}" style="--rc:${ctx.couleur[r.rar]}">${art(r)}</div><h3>${r.name}</h3><small>${TYPE[r.type]}</small><p>${DESC[r.type]}${r.type === "bag" && EFFET[r.id] ? ` <b class="pc-fx">${EFFET[r.id]}</b>` : ""}</p>
      <div class="pc-etat ${ok ? "ok" : ""}">${ok ? (porte ? "✓ Équipé" : "✓ Débloqué") : `🔒 Encore <b>${nb(COCHONS.xpTotal(r.lvl) - p.xp)} XP</b>`}</div>
      <div class="pc-actes">${equip ? `<button class="btn primary" data-acte="equiper">ÉQUIPER</button>` : ""}${r.type === "bag" ? `<button class="btn" data-acte="groink">🐽 GROINK GROINK</button><button class="btn pc-effet" data-acte="effet" ${aEffet(r.id) ? "" : `disabled title="Ce cochon n'a pas d'effet spécial"`}>${aEffet(r.id) ? "✨ VOIR L'EFFET" : "PAS D'EFFET"}</button>` : ""}</div>`);
    const dejaVu = vu();
    ecrire($("pcPages"), [0, 1, 2].map(k => `<button role="tab" aria-selected="${k === page}" data-page="${k}" class="${k === page ? "sel" : ""}">${k * 10 >= MAX ? "❔ " : ""}Niveaux ${k * 10 + 1} à ${k * 10 + 10}</button>`).join(""));
    if (page * 10 >= MAX) ecrire($("pcNiveaux"), `<div class="pc-fil"></div>` + Array.from({ length: 10 }, (_, k) => mystere(page * 10 + k + 1)).map(x => `<button class="pc-carte verrou mystere ${x.lvl === r.lvl ? "sel" : ""}" data-n="${x.lvl}" role="option" aria-selected="${x.lvl === r.lvl}" style="--rc:#a5647a"><i class="pc-num">${x.lvl}</i><span class="pc-art"><span class="pc-q">?</span></span><b>${COCHONS.arrivee(ctx.maintenant())}</b><small>🔒 Vague 2</small></button>`).join(""));
    else ecrire($("pcNiveaux"), `<div class="pc-fil"><i style="transform:scaleX(${Math.max(0, Math.min(1, (p.lvl - page * 10 - .5 + pct) / 9.5)).toFixed(3)})"></i></div>` + COCHONS.REWARDS.slice(page * 10, page * 10 + 10).map(x => {
      const e = p.lvl >= x.lvl ? (x.lvl > dejaVu ? "neuf" : "acquis") : x === suivante() ? "suivant" : "verrou";
      return `<button class="pc-carte ${e} ${x === r ? "sel" : ""}" data-n="${x.lvl}" role="option" aria-selected="${x === r}" style="--rc:${ctx.couleur[x.rar]}"><i class="pc-num">${x.lvl}</i><span class="pc-art">${art(x)}</span><b>${x.name}</b><small>${e === "neuf" ? "NOUVEAU" : e === "acquis" ? "✓ À toi" : e === "suivant" ? "Prochain" : "🔒"}</small></button>`; }).join(""));
    ctx.fillLoadThumbs(racine);
  }
  function essayer(r) {
    const c = ctx.perso, n = ++essai; if (!c) return; ctx.reposer(r.type === "bag"); c.setWeapon("fists"); c.setBag(r.type === "bag" ? r.id : ctx.me?.bag); ctx.tryPose();
    if (r.type === "tag" || r.type === "banner") { c.playEmote("victory"); ctx.vitrine(r.type, r.id); }
    if (r.type === "bag") ctx.cochonPret(r.id).then(() => { if (n === essai && visible()) ctx.groink(); });
  }
  function choisir(r) { if (!r) return; sel = r; page = Math.floor((r.lvl - 1) / 10); ctx.son("click"); peindre(); if (r.mystere) { essai++; ctx.perso?.setBag(ctx.me?.bag); } else essayer(r); }
  racine.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const r = sel || suivante();
    if (b.dataset.n) return choisir(niveau(+b.dataset.n)); if (b.dataset.page) { const k = +b.dataset.page, s = suivante(); return choisir(Math.floor((s.lvl - 1) / 10) === k ? s : niveau(k * 10 + 1)); }
    if (b.dataset.acte === "groink") { if (ctx.perso?.bagId !== r.id) essayer(r); else ctx.groink(); }
    if (b.dataset.acte === "effet") { if (ctx.perso?.bagId !== r.id) { essayer(r); ctx.cochonPret(r.id).then(() => setTimeout(() => visible() && ctx.effet(), 900)); } else ctx.effet(); }
    if (b.dataset.acte === "equiper") { ctx.equiper(r); ctx.groink(); }
  });
  document.addEventListener("keydown", e => {
    if (!visible() || !ctx.actif() || e.ctrlKey || e.altKey || e.metaKey || !/^Arrow(Left|Right)$/.test(e.key) || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    e.preventDefault(); choisir(niveau((sel || suivante()).lvl + (e.key === "ArrowRight" ? 1 : -1)));
  });
  const mesurer = () => racine.style.setProperty("--carte", mesuresCochons(innerWidth, innerHeight).carte + "px");
  addEventListener("resize", mesurer); mesurer();
  return {
    rafraichir() { if (visible()) peindre(); },
    ouvrir() { sel = null; const r = suivante(); page = Math.floor((r.lvl - 1) / 10); mesurer(); peindre(); essayer(r.type === "bag" ? r : COCHONS.REWARDS.find(x => x.lvl > r.lvl && x.lvl <= fin() && x.type === "bag") || r); },
    fermer() { essai++; sel = null; try { localStorage.setItem("proto.cochonsVu", String(moi().lvl)); } catch {} ctx.finEssai(); },
    get essai() { return visible(); },
    nouveaux: () => visible() ? 0 : Math.max(0, moi().lvl - vu()),
  };
}
