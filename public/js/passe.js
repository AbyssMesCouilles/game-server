// Onglet « PASSE DE COMBAT » : à gauche où j'en suis, au centre mon perso, à droite la fiche,
// en bas les filtres, le ruban des récompenses et la barre de tous les paliers.
// Rien ne tourne en continu : tout part d'un geste du joueur ou d'une mise à jour du compte.
import PASS from "../../shared/pass.js";
import VUE from "../../shared/passVue.js";

const $ = id => document.getElementById(id);
const nb = n => Math.round(n || 0).toLocaleString("fr-FR");
const TYPE = { skin: "Skin", coat: "Revêtement", banner: "Bannière", tag: "Tag", emote: "Emote", bag: "Sac à dos", loading: "Écran de chargement", mod: "Mod d'arme exclusif", style: "Variante de skin", coins: "Pièces", emotepick: "Emote au choix", pose: "Pose de salon" };
/** Une tenue du passe bonus est un style d'une tenue déjà gagnée. */
const genreDe = r => r.type === "skin" && r.bonus ? "Style exclusif" : TYPE[r.type] || "";
const DESC = {
  skin: "Un look complet, visible par tout le monde en partie.",
  coat: "S'applique à toutes tes armes, ou à une catégorie depuis le casier.",
  banner: "Le fond de ta carte de profil, vu par tes amis.",
  tag: "Affiché à côté de ton pseudo dans les listes et le classement.",
  emote: "À placer dans ta roue d'emotes.",
  bag: "Porté dans le dos de ton personnage.",
  pose: "L'attitude de ton personnage dans le salon, visible par tes amis.",
  loading: "Affiché au lancement de chaque partie.",
  mod: "À monter depuis l'écran des mods d'armes.",
  style: "S'applique à tous les skins que tu possèdes (bouton « STYLES » du casier).",
  coins: "À dépenser dans la boutique.",
  emotepick: "Choisis UNE emote super légendaire, avec sa musique et sa mise en scène.",
};
const GENRE = { weekly: ["⭐", "Quête de la semaine"], daily: ["📆", "Quête du jour"], contract: ["🪙", "Contrat répétable"], quest: ["🏆", "Quête"] };
const HAUT = 96, BAS = 16, BARRE = 66, FILTRE = 36, ECART = 8;

/** Mesures communes à la feuille de style et à la caméra du salon. */
export function mesuresPasse(w, h) {
  const carte = h <= 800 ? 138 : h <= 1000 ? 172 : h <= 1250 ? 206 : 244;
  return { haut: HAUT, carte, large: Math.round(carte * .8), rail: BAS + BARRE + FILTRE + carte + ECART * 3 };
}

/** ctx : ce que l'écran emprunte au salon (compte, perso, vignettes, sons), voir main.js. */
export function creerPasse(ctx) {
  const racine = $("tab-pass");
  let sel = null, filtre = "tout", liste = [], xs = [], total = 0, pret = "", M = mesuresPasse(1600, 900), trameId = 0, calmeId = 0, essaiId = 0, avant = "", tour = 0, vise = 0, viseFin = 0;
  const cartes = new Map(), vus = new Map();
  // Deux rubans, un seul moteur : le passe (1 à 100) et le passe bonus (101 à 200). Rien n'est dédoublé, le contenu est remplacé.
  let volet = "base";
  const lots = () => PASS.lots(volet), tous = () => PASS.REWARDS, deux = () => PASS.lots("bonus").length > 0, fin = () => volet === "base" && deux() ? PASS.LEVELS : PASS.MAX;
  const passe = () => ctx.me?.pass || { lvl: 0, into: 0, need: PASS.xpNeed(0), xp: 0 };
  const visible = () => !racine.classList.contains("hidden");
  const vuNiveau = () => { try { return Math.min(passe().lvl, Number(localStorage.getItem(ctx.cleVu()) || 0)); } catch { return passe().lvl; } };
  const montre = () => sel || VUE.prochaine(passe().lvl, lots()) || lots()[lots().length - 1];
  /** Ne réécrit une zone que si son contenu a changé. */
  const ecrire = (el, html) => { if (vus.get(el) === html) return false; vus.set(el, html); el.innerHTML = html; return true; };

  racine.innerHTML = `<section id="psMoi" class="ps-boite" aria-label="Ma progression"></section>
    <section id="psFiche" class="ps-boite" aria-live="polite"></section>
    <div id="psOutils"><div id="psFiltres" role="group" aria-label="Filtrer les récompenses"></div><span id="psChapitre"></span><button id="psIci" class="ps-puce">◎ Mon palier</button></div>
    <div id="psRuban" tabindex="0" role="listbox" aria-label="Récompenses du passe, flèches gauche et droite pour parcourir"><div id="psPiste"></div></div>
    <div id="psBarre" title=""><div id="psTraits"></div><div id="psFenetre"></div><div id="psBulle" class="hidden"></div></div>
    <div id="psOuvre" class="hidden"></div>`;
  const moi = $("psMoi"), fiche = $("psFiche"), ruban = $("psRuban"), piste = $("psPiste"), barre = $("psBarre"), traits = $("psTraits"), fenetre = $("psFenetre"), bulle = $("psBulle"), ouvre = $("psOuvre");

  function art(r) {
    switch (r.type) {
      case "skin": { const u = ctx.portraits.get(r.id); return `<img class="sc-portrait ${u ? "ready" : ""}" data-portrait="${r.id}" alt="" draggable="false" ${u ? `src="${u}"` : ""}>`; }
      case "coat": return `<span class="ps-peint" style="background:${ctx.coatSw(r.id)}"></span>`;
      case "emote": return ctx.accessoryArt("emote", r.id);
      case "banner": return `<span class="ps-ban" style="${ctx.bannerStyle(r.id)}"></span>`;
      case "tag": return `<span class="ps-tag">${ctx.tagHtml(r.id)}</span>`;
      case "bag": case "pose": return ctx.accessoryArt(r.type, r.id);
      case "loading": return `<img class="ld-thumb" data-ld="${r.id}" alt="" draggable="false">`;
      case "emotepick": return `<span class="ps-ico ps-choix">🔊<i>?</i></span>`;
      case "mod": return `<span class="ps-ico">🔧</span>`;
      case "style": return `<span class="ps-ico">✨</span>`;
      case "coins": return `<span class="ps-ico">🪙</span>`;
    }
    return `<span class="ps-ico">🎁</span>`;
  }

  // ---------- Gauche : où j'en suis ----------
  function peindreMoi() {
    const p = passe(), S0 = PASS.SEASON, fini = p.lvl >= fin(), pct = fini ? 100 : Math.round(p.into / p.need * 100);
    const neuves = VUE.nouvelles(p.lvl, vuNiveau(), tous()), next = VUE.prochaine(p.lvl, lots()), gros = VUE.prochainGros(p.lvl, lots()), got = lots().filter(r => r.lvl <= p.lvl).length;
    const jalon = (r, titre) => `<button class="ps-jalon" data-voir="${r.lvl}" style="--rc:${ctx.couleur[r.rar] || "#888"}"><span class="ps-vig">${art(r)}</span><span><small>${titre}<i> · ${r.lvl}</i></small><b>${r.name}</b><em>${nb(VUE.manque(r.lvl, p.xp))} XP</em></span></button>`;
    const Q = ctx.me ? VUE.quetes(ctx.me, ctx.statValue, deux() ? 3 : 4) : [];
    const gain = (k, n = PASS.XP[k]) => "+" + nb(PASS.earnedXp(k, n));
    const hist = (p.hist || []).map(h => `${h.name} · ${h.title} : palier ${h.lvl}, récompenses gardées`).join("\n");
    ecrire(moi, `<div class="ps-saison" ${hist ? `title="${hist}"` : ""}><span>${S0.name.toUpperCase()}</span><b>${S0.title}</b><em>⏳ ${S0.end > ctx.maintenant() ? `Encore ${VUE.reste(S0.end - ctx.maintenant())}` : "Saison terminée"}</em></div>
      ${deux() ? `<button class="ps-volet" data-volet="${volet === "base" ? "bonus" : "base"}"><img src="${ctx.apercu(volet === "base" ? "s1_glutmother_couture" : "s1_glutmother")}" alt="" draggable="false"><span><small>${volet === "base" ? "PALIERS 101 À 200" : "PALIERS 1 À 100"}</small><b>${volet === "base" ? "Ouvrir le passe bonus" : "Revenir au passe"}</b><em>${volet === "base" ? "20 styles exclusifs" : "Les récompenses de la saison"}</em></span><i>›</i></button>` : ""}
      <div class="ps-niveau"><strong>${p.lvl}</strong><div><div class="ps-ligne"><b>${fini ? (volet === "base" && deux() ? "Passe terminé : la suite est dans le bonus !" : "Passe terminé, bravo !") : volet === "bonus" && p.lvl < PASS.LEVELS ? `Le bonus démarre après le palier ${PASS.LEVELS}` : `${nb(p.need - p.into)} XP avant le palier ${p.lvl + 1}`}</b></div>
        <div class="ps-jauge"><i style="transform:scaleX(${pct / 100})"></i></div><div class="ps-ligne ps-doux"><span>${fini ? "" : `${nb(p.into)} / ${nb(p.need)} XP`}</span><span>🎁 ${got} / ${lots().length}</span></div></div></div>
      ${neuves.length ? `<button id="psTout" class="btn primary">TOUT RÉCUPÉRER · ${neuves.length}</button>` : ""}
      ${next ? `<div class="ps-jalons">${jalon(next, "PROCHAINE")}${gros && gros !== next ? jalon(gros, "GROS LOT") : ""}</div>` : ""}
      <div class="ps-titre">${fini ? "TES QUÊTES" : "GAGNER DE L'XP"}</div>
      <div class="ps-quetes">${!ctx.me ? `<p class="ps-vide">Connexion au serveur…</p>` : Q.length ? Q.map(q => `<button class="ps-quete" data-genre="${q.genre}" data-q="${q.id}" title="${GENRE[q.genre][1]} — ${q.desc.replace(/"/g, "&quot;")}"><span>${GENRE[q.genre][0]}</span><span><b>${q.nom}</b><small>${GENRE[q.genre][1]} · ${nb(q.have)} / ${nb(q.n)}</small><i><u style="transform:scaleX(${q.pct.toFixed(3)})"></u></i></span><em>+${nb(q.xp)}</em></button>`).join("") : `<p class="ps-vide">Toutes tes quêtes sont faites. Chaque partie rapporte encore de l'XP.</p>`}</div>
      <div class="ps-gains"><span>🎯 Élimination <b>${gain("kill")}</b></span><span>💥 Tête <b>${gain("headKill")}</b></span><span>🏁 Manche <b>${gain("round")}</b></span><span>⏱️ Minute <b>${gain("minute")}</b></span></div>`) && remplir(moi);
  }

  // ---------- Droite : la récompense choisie ----------
  function peindreFiche() {
    const p = passe(), r = montre(), ok = p.lvl >= r.lvl, tot = VUE.xpTotal(r.lvl), besoin = VUE.manque(r.lvl, p.xp), mod = r.type === "mod" ? ctx.mod(r.id) : null;
    const porte = ok && ctx.porte(r), choix = r.type === "emotepick" && (ctx.me?.emotePicks || 0) > 0;
    const equipable = ok && !porte && ctx.possede(r) && ctx.equipable(r.type), essai = r.type !== "coins";
    ecrire(fiche, `<div class="ps-rang" style="--rc:${ctx.couleur[r.rar] || "#ccc"}"><span>${ctx.rarete[r.rar] || ""}</span><b>PALIER ${r.lvl}${r.bonus ? " · BONUS" : ""}</b></div>
      <div class="ps-grand ps-${r.type}" style="--rc:${ctx.couleur[r.rar] || "#ccc"}">${r.type === "coat" ? `<span class="ps-arme"><i style="background:${ctx.coatSw(r.id)}"></i></span>` : art(r)}</div>
      <h3>${r.name}</h3><div class="ps-sorte">${genreDe(r)}${ctx.originLabel(r.type, r.id)}</div>
      <p>${mod ? `${mod.desc}. ` : ""}${r.type === "skin" && r.bonus ? "Un style réservé au passe bonus. Une fois débloqué, tu le retrouves aussi dans le casier, bouton « STYLES » de sa tenue." : DESC[r.type] || ""}</p>
      ${r.pts ? `<div class="ps-point">⭐ +${r.pts} point${r.pts > 1 ? "s" : ""} de compétence</div>` : ""}
      <div class="ps-etat ${ok ? "ok" : ""}">${ok ? (porte ? "✓ Équipé" : "✓ Débloqué") : `🔒 Encore <b>${nb(besoin)} XP</b>`}</div>
      ${ok ? "" : `<div class="ps-jauge"><i style="transform:scaleX(${tot ? Math.min(1, p.xp / tot).toFixed(3) : 0})"></i></div>`}
      <div class="ps-actes">${choix ? `<button class="btn primary" data-acte="choisir">CHOISIR MON EMOTE</button>` : equipable ? `<button class="btn primary" data-acte="equiper">${r.type === "emote" ? "METTRE DANS MA ROUE" : "ÉQUIPER"}</button>` : ""}
        ${sel ? `<button class="btn" data-acte="retour">↩ MON PERSO</button>` : essai ? `<button class="btn" data-acte="essayer">👁 ESSAYER SUR MON PERSO</button>` : ""}</div>`) && remplir(fiche);
  }

  // ---------- Bas : ruban (seules les cartes à l'écran existent) ----------
  const large = r => VUE.gros(r) ? Math.round(M.large * 1.3) : M.large;
  function disposer() {
    liste = VUE.filtrer(filtre, lots()); xs = []; let x = 4;
    for (const r of liste) { xs.push(x); x += large(r) + 10; }
    total = x; piste.style.width = total + "px";
    for (const c of cartes.values()) c.remove();
    cartes.clear();
    let f = ""; for (const q of VUE.filtres(lots())) f += `<button class="ps-puce ${q.id === filtre ? "on" : ""}" data-f="${q.id}" aria-pressed="${q.id === filtre}">${q.nom} <i>${q.n}</i></button>`;
    ecrire($("psFiltres"), f);
    const dedans = new Set(liste.map(r => r.lvl)), p = passe(), vu = vuNiveau();
    // Deux médaillons à moins de trois paliers se gêneraient : ils s'écartent chacun de leur côté.
    const ronds = lots().filter(r => r.type === "skin" || r.type === "emotepick").map(r => r.lvl), pres = (a, b) => b - a > 0 && b - a < 3;
    const ecart = r => ronds.includes(r.lvl) ? (ronds.some(l => pres(l, r.lvl)) ? "serre-d" : ronds.some(l => pres(r.lvl, l)) ? "serre-g" : "") : "";
    traits.innerHTML = lots().map(r => { const g = VUE.gros(r), u = r.type === "skin" && ctx.portraits.get(r.id);
      return `<span class="ps-trait ${VUE.etat(r, p.lvl, vu, lots())} ${g ? "gros" : ""} ${dedans.has(r.lvl) ? "" : "hors"} ${r.lvl % 10 === 1 ? "debut" : ""} ${ecart(r)}" style="--rc:${ctx.couleur[r.rar] || "#888"}">${r.lvl === 1 || r.lvl % 10 === 0 ? `<s>${r.lvl}</s>` : ""}${r.type === "skin" || r.type === "emotepick" ? `<i>${r.type === "skin" ? `<img ${u ? `src="${u}"` : ""} data-mini="${r.id}" alt="" draggable="false">` : "🔊"}</i>` : ""}</span>`; }).join("");
  }
  function creerCarte(i) {
    const r = liste[i], p = passe(), e = VUE.etat(r, p.lvl, vuNiveau(), lots()), b = document.createElement("button");
    b.className = `ps-carte ${e} ${r.bonus ? "bonus" : ""} ${sel === r ? "sel" : ""}`; b.dataset.i = i; b.tabIndex = -1;
    b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(sel === r));
    b.style.cssText = `--rc:${ctx.couleur[r.rar] || "#888"};width:${large(r)}px;transform:translateX(${xs[i]}px)`;
    b.innerHTML = `<span class="ps-num">${r.lvl}${r.pts ? `<i title="Point de compétence">⭐${r.pts}</i>` : ""}</span><span class="ps-art">${art(r)}</span><b>${r.name}</b><small>${e === "neuf" ? "NOUVEAU" : e === "suivant" ? `encore ${nb(VUE.manque(r.lvl, p.xp))} XP` : genreDe(r)}</small><em>${e === "neuf" ? "!" : e === "acquis" ? "✓" : "🔒"}</em>`;
    piste.appendChild(b); cartes.set(i, b);
  }
  /** Premier indice dont le bord droit dépasse x. */
  function indiceA(x) { let a = 0, b = liste.length - 1; while (a < b) { const m = (a + b) >> 1; if (xs[m] + large(liste[m]) < x) a = m + 1; else b = m; } return a; }
  function trame() {
    trameId = 0; if (!visible() || !liste.length) return;
    const g = ruban.scrollLeft, l = ruban.clientWidth, a = Math.max(0, indiceA(g) - 2), z = Math.min(liste.length - 1, indiceA(g + l) + 2);
    for (const [i, c] of cartes) if (i < a || i > z) { c.remove(); cartes.delete(i); }
    for (let i = a; i <= z; i++) if (!cartes.has(i)) creerCarte(i);
    const p0 = lots().indexOf(liste[indiceA(g + 20)]), p1 = lots().indexOf(liste[indiceA(g + l - 20)]), n = lots().length;
    fenetre.style.left = p0 / n * 100 + "%"; fenetre.style.width = (p1 - p0 + 1) / n * 100 + "%";
    const milieu = liste[indiceA(g + l / 2)], c = VUE.chapitre(milieu.lvl), premier = lots().find(r => r.lvl >= c.de);
    ecrire($("psChapitre"), `<b>${c.bonus && !deux() ? "Bonus" : ctx.originOf(premier.type, premier.id)?.name || ""}</b> Paliers ${c.de} à ${c.a}`);
    clearTimeout(calmeId); calmeId = setTimeout(() => { if (visible()) remplir(piste); }, 110);
  }
  const demander = () => { trameId ||= requestAnimationFrame(trame); };
  /** Vignettes manquantes : seulement une fois le défilement calmé. */
  function remplir(el) { ctx.fillPortraits(el); ctx.fillLoadThumbs(el); }
  /** Petites têtes de la barre, une par une, les plus proches de mon palier d'abord. */
  async function miniatures() {
    const t = ++tour, lvl = passe().lvl, skins = lots().filter(r => r.type === "skin").sort((a, b) => Math.abs(a.lvl - lvl) - Math.abs(b.lvl - lvl));
    for (const r of skins) {
      if (!ctx.portraits.has(r.id)) await new Promise(ok => setTimeout(ok, 160));
      if (t !== tour || !visible()) return;
      const u = await ctx.skinPortrait(r.id), im = traits.querySelector(`[data-mini="${r.id}"]`);
      if (u && im && im.getAttribute("src") !== u) im.src = u;
    }
  }
  function centrer(r, doux) {
    let i = liste.indexOf(r); if (i < 0) i = Math.max(0, liste.findIndex(x => x.lvl >= r.lvl));
    const l = ruban.clientWidth, g = Math.max(0, Math.min(total + 64 - l, xs[i] + large(liste[i]) / 2 - l / 2));
    // un long trajet se fait d'un coup : inutile de fabriquer cent cartes au passage
    doux &&= Math.abs(g - ruban.scrollLeft) < l * 1.5; vise = g; viseFin = doux ? performance.now() + 500 : 0;
    ruban.scrollTo({ left: g, behavior: doux ? "smooth" : "instant" }); demander();
  }

  // ---------- Essai sur le perso ----------
  function essayer(r) {
    ctx.reposer(r.type === "bag"); const base = ctx.me?.skin || "default", c = ctx.perso; if (!c) return;
    const but = r.type === "skin" ? r.id : r.type === "style" ? ctx.baseSkinId(base) + "~" + r.id : base;
    if (c.skin !== but) c.setSkin(but);
    c.setBag(r.type === "bag" ? r.id : ctx.me?.bag); c.setWeapon("fists");
    ctx.tryPose(r.type === "pose" ? r.id : r.type === "skin" ? "none" : null);
    if (r.type === "coat") c.setWeapon("ar", [], `all:${r.id}`);
    if (r.type === "mod") c.setWeapon("ar", [r.id], ctx.me?.coat);
    if (r.type === "banner" || r.type === "tag") { c.playEmote("victory"); ctx.vitrine(r.type, r.id); }
    if (r.type === "emote") ctx.danser(r.id);
    if (r.type === "emotepick") ctx.danser(PASS.PICK_EMOTES[0]);
  }
  /** Change de ruban : les cartes et la barre sont refaites à la place des anciennes. */
  function versVolet(v) { if (v === volet) return; lacher(); volet = v; racine.dataset.volet = v; filtre = "tout"; pret = ""; glisse = null; rafraichir(); centrer(montre(), false); }
  function choisir(r, { doux = true, attente = 0, son = true } = {}) {
    if (!r) return; if (!lots().includes(r)) versVolet(r.bonus && deux() ? "bonus" : "base");
    if (!liste.includes(r)) { filtre = "tout"; disposer(); }
    sel = r;
    for (const [i, c] of cartes) { const on = liste[i] === r; c.classList.toggle("sel", on); c.setAttribute("aria-selected", String(on)); }
    const i = liste.indexOf(r), g = performance.now() < viseFin ? vise : ruban.scrollLeft;
    if (xs[i] < g + 60 || xs[i] + large(r) > g + ruban.clientWidth - 60) centrer(r, doux);
    demander(); peindreFiche(); if (son) ctx.son("click");
    clearTimeout(essaiId);
    if (attente) essaiId = setTimeout(() => { if (sel === r && visible()) essayer(r); }, attente); else essayer(r);
  }
  function lacher() {
    clearTimeout(essaiId); if (!sel) return; sel = null;
    for (const c of cartes.values()) { c.classList.remove("sel"); c.setAttribute("aria-selected", "false"); }
    ctx.finEssai();
  }

  // ---------- Tout récupérer ----------
  /** Bouton d'un lot récupéré : équiper sur place, sans quitter la fenêtre. */
  function boutonLot(r) {
    if (r.type === "emotepick") return `<button class="ps-mettre" data-voir="${r.lvl}">CHOISIR</button>`;
    if (!ctx.equipable(r.type)) return `<span class="ps-mis">Ajouté</span>`;
    if (ctx.porte(r)) return `<span class="ps-mis">✓ Équipé</span>`;
    return ctx.possede(r) ? `<button class="ps-mettre" data-mettre="${r.lvl}">ÉQUIPER</button>` : `<button class="ps-mettre" data-voir="${r.lvl}">VOIR</button>`;
  }
  function toutPrendre() {
    const p = passe(), N = VUE.nouvelles(p.lvl, vuNiveau(), tous()); if (!N.length) return;
    try { localStorage.setItem(ctx.cleVu(), String(p.lvl)); } catch {}
    ctx.pastilles(); ctx.son("levelup");
    const pts = N.reduce((s, r) => s + (r.pts || 0), 0);
    ouvre.innerHTML = `<div class="ps-boite"><small>DANS TON CASIER</small><h3>${N.length} récompense${N.length > 1 ? "s" : ""} récupérée${N.length > 1 ? "s" : ""}</h3>${pts ? `<p>⭐ +${pts} point${pts > 1 ? "s" : ""} de compétence</p>` : ""}
      <div class="ps-lots">${N.slice().reverse().map(r => `<div class="ps-lot" style="--rc:${ctx.couleur[r.rar] || "#888"}"><button data-voir="${r.lvl}" title="Voir sur mon perso"><span class="ps-art">${art(r)}</span><b>${r.name}</b></button>${boutonLot(r)}</div>`).join("")}</div>
      <button class="btn primary" data-ferme>SUPER !</button></div>`;
    ouvre.classList.remove("hidden"); remplir(ouvre); pret = ""; rafraichir(); ouvre.querySelector("[data-ferme]").focus({ preventScroll: true });
  }
  const fermerLots = () => { if (ouvre.classList.contains("hidden")) return false; ouvre.classList.add("hidden"); ouvre.innerHTML = ""; return true; };

  // ---------- Emote super légendaire au choix ----------
  function fermerChoix() { const el = $("emotePick"); if (!el || el.classList.contains("hidden")) return false; el.classList.add("hidden"); sel ? essayer(sel) : ctx.finEssai(); return true; }
  function ouvrirChoix() {
    const owned = new Set(ctx.me?.unlocked?.emotes || []); let el = $("emotePick");
    if (!el) {
      el = document.createElement("div"); el.id = "emotePick"; el.className = "screen ep-screen"; document.body.appendChild(el);
      el.addEventListener("click", e => {
        if (e.target === el || e.target.closest("[data-close]")) { fermerChoix(); ctx.son("back"); return; }
        const b = e.target.closest("[data-pick]"); if (!b || b.disabled) return;
        if (b.classList.contains("armed")) { ctx.envoyer("pass:pick", b.dataset.pick); fermerChoix(); ctx.son("equip"); return; }
        el.querySelectorAll(".armed").forEach(x => { x.classList.remove("armed"); x.querySelector("em").textContent = "Aperçu"; });
        b.classList.add("armed"); b.querySelector("em").textContent = "Clique encore pour la prendre"; ctx.son("click"); essayer({ type: "emote", id: b.dataset.pick });
      });
      el.addEventListener("mouseover", e => { const b = e.target.closest("[data-pick]"); if (!b || b.disabled || b === el._hov) return; el._hov = b; essayer({ type: "emote", id: b.dataset.pick }); });
    }
    el.innerHTML = `<div class="ep-card"><div class="ep-kick">PASSE DE COMBAT · EMOTE AU CHOIX</div><h3>Choisis ton emote super légendaire</h3><p>Survole une emote pour la voir sur ton perso, clique deux fois pour la prendre. Un seul choix !</p>
      <div class="ep-grid">${PASS.PICK_EMOTES.map(id => { const e = ctx.emotes.find(x => x.id === id), have = owned.has(id); return `<button class="ep-it ${have ? "have" : ""}" data-pick="${id}" ${have ? "disabled" : ""}><span>${ctx.accessoryArt("emote", id)}</span><b>${e?.label || id}</b>${ctx.originLabel("emote", id, true)}<em>${have ? "Déjà à toi" : "Aperçu"}</em></button>`; }).join("")}</div>
      <button class="btn" data-close>Plus tard</button></div>`;
    el.classList.remove("hidden"); ctx.son("open");
  }

  function mesurer() {
    const m = mesuresPasse(innerWidth, innerHeight), change = m.carte !== M.carte; M = m;
    racine.style.setProperty("--carte", m.carte + "px"); racine.style.setProperty("--rail", m.rail + "px"); return change;
  }
  /** Compte mis à jour : ne redessine que ce qui a bougé. */
  function rafraichir() {
    if (!visible()) return;
    if (volet === "bonus" && !deux()) { volet = "base"; racine.dataset.volet = volet; }
    const p = passe(), cle = [PASS.SEASON.id, volet, p.lvl, vuNiveau(), filtre, M.carte].join("|");
    if (cle !== pret) { if (sel && !lots().includes(sel)) sel = null; pret = cle; const g = ruban.scrollLeft; disposer(); ruban.scrollLeft = g; miniatures(); }
    else for (const c of cartes.values()) if (c.classList.contains("suivant")) c.querySelector("small").textContent = `encore ${nb(VUE.manque(liste[c.dataset.i].lvl, p.xp))} XP`;
    peindreMoi(); peindreFiche(); demander();
  }
  function ouvrir() { // rien n'a changé depuis la dernière fois : les cartes et les têtes déjà dessinées restent en place
    mesurer(); sel = null; if (filtre !== "tout") { filtre = "tout"; pret = ""; } fermerLots(); const avant = pret; rafraichir(); if (avant === pret) miniatures(); centrer(montre(), false);
  }
  function fermer() { tour++; clearTimeout(calmeId); fermerLots(); fermerChoix(); glisse = null; lacher(); }

  // ---------- Gestes ----------
  let glisse = null;
  racine.addEventListener("click", e => {
    const t = e.target.closest("button"); if (e.target === ouvre) { fermerLots(); return; } if (!t) return;
    if (t.id === "psTout") return toutPrendre();
    if (t.id === "psIci") { ctx.son("click"); return centrer(VUE.prochaine(passe().lvl, lots()) || montre(), true); }
    if ("ferme" in t.dataset) { fermerLots(); ctx.son("click"); return; }
    if (t.dataset.mettre) {
      ctx.equiper(tous().find(r => r.lvl === Number(t.dataset.mettre)));
      const fait = document.createElement("span"); fait.className = "ps-mis"; fait.textContent = "✓ Équipé"; t.replaceWith(fait);
      ouvre.querySelector("[data-ferme]")?.focus({ preventScroll: true }); return;
    }
    if (t.dataset.voir) { fermerLots(); return choisir(tous().find(r => r.lvl === Number(t.dataset.voir))); }
    if (t.dataset.volet) { ctx.son("open"); return versVolet(t.dataset.volet); }
    if (t.dataset.f) { filtre = t.dataset.f; pret = ""; ctx.son("click"); rafraichir(); return centrer(montre(), false); }
    if (t.dataset.genre) { ctx.son("click"); return ctx.versQuete(t.dataset.genre, t.dataset.q, t.querySelector("b").textContent); }
    if (t.dataset.i) return choisir(liste[t.dataset.i]);
    const a = t.dataset.acte;
    if (a === "essayer") choisir(montre()); else if (a === "retour") { ctx.son("back"); lacher(); peindreFiche(); }
    else if (a === "equiper") ctx.equiper(montre()); else if (a === "choisir") ouvrirChoix();
  });
  ruban.addEventListener("scroll", demander, { passive: true });
  const molette = e => { const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : 0; if (d) { viseFin = 0; ruban.scrollLeft += e.deltaMode === 1 ? d * 40 : d; e.preventDefault(); } };
  ruban.addEventListener("wheel", molette, { passive: false }); barre.addEventListener("wheel", molette, { passive: false });
  // glisser le ruban à la souris (au doigt, le navigateur le fait déjà) ; lâcher en mouvement prolonge le geste
  ruban.addEventListener("pointerdown", e => { if (e.button || e.pointerType === "touch") return; avant = ""; glisse = { x: e.clientX, g: ruban.scrollLeft, v: 0, dx: e.clientX, t: e.timeStamp }; });
  addEventListener("pointermove", e => {
    if (!glisse) return; if (!e.buttons) { glisse = null; ruban.classList.remove("tire"); return; }
    const d = e.clientX - glisse.x; if (!avant && Math.abs(d) < 6) return;
    avant = "oui"; ruban.classList.add("tire"); ruban.scrollLeft = glisse.g - d;
    glisse.v = (e.clientX - glisse.dx) / Math.max(1, e.timeStamp - glisse.t); glisse.dx = e.clientX; glisse.t = e.timeStamp;
  });
  addEventListener("pointerup", e => {
    if (!glisse) return; const G = glisse; glisse = null; ruban.classList.remove("tire");
    if (avant && Math.abs(G.v) > .25 && e.timeStamp - G.t < 60) ruban.scrollTo({ left: ruban.scrollLeft - G.v * 320, behavior: "smooth" });
  });
  ruban.addEventListener("click", e => { if (avant) { avant = ""; e.stopPropagation(); } }, true);
  // barre des paliers : cliquer va droit au palier, glisser parcourt tout le passe
  let balaye = false;
  const surBarre = e => { const R = traits.getBoundingClientRect(), i = Math.floor((e.clientX - R.left) / R.width * lots().length); return lots()[Math.max(0, Math.min(lots().length - 1, i))]; };
  barre.addEventListener("pointerdown", e => { if (e.button) return; balaye = true; barre.setPointerCapture(e.pointerId); centrer(surBarre(e), false); });
  barre.addEventListener("pointermove", e => {
    const r = surBarre(e), i = lots().indexOf(r); if (balaye) centrer(r, false);
    ecrire(bulle, `<b>${r.lvl}</b> ${r.name} <small>${genreDe(r)}</small>`); bulle.classList.remove("hidden");
    bulle.style.left = Math.max(8, Math.min(92, (i + .5) / lots().length * 100)) + "%";
  });
  barre.addEventListener("pointerup", e => { if (!balaye) return; balaye = false; const r = surBarre(e); if (liste.includes(r)) choisir(r, { doux: false }); });
  barre.addEventListener("pointercancel", () => { balaye = false; });
  barre.addEventListener("pointerleave", () => bulle.classList.add("hidden"));
  document.addEventListener("keydown", e => {
    if (!visible() || !ctx.actif() || e.ctrlKey || e.altKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !ouvre.classList.contains("hidden") || ($("emotePick") && !$("emotePick").classList.contains("hidden"))) return;
    let i = liste.indexOf(montre()); if (i < 0) i = Math.max(0, liste.findIndex(r => r.lvl >= montre().lvl)); const n = liste.length - 1;
    const but = { ArrowLeft: i - 1, ArrowRight: i + (sel ? 1 : 0), PageUp: i - 10, PageDown: i + 10, Home: 0, End: n }[e.key];
    if (but !== undefined) { e.preventDefault(); const r = liste[Math.max(0, Math.min(n, but))]; if (r !== sel) choisir(r, { doux: !e.repeat, attente: 120, son: !e.repeat }); return; }
    if (e.key === "Enter" && (e.target === ruban || e.target === document.body || e.target.classList?.contains("ps-carte"))) { e.preventDefault(); const b = fiche.querySelector(".ps-actes .btn.primary") || fiche.querySelector('[data-acte="essayer"]'); b?.click(); }
  });
  addEventListener("resize", () => { if (!visible()) return; if (mesurer()) { pret = ""; rafraichir(); centrer(montre(), false); } else demander(); });

  return {
    ouvrir, fermer, rafraichir,
    get essai() { return sel; },
    /** Échap : ferme ce qui est ouvert par-dessus, puis l'essai. Faux s'il n'y avait rien. */
    echap() { if (fermerChoix() || fermerLots()) return true; if (!sel) return false; lacher(); peindreFiche(); return true; },
  };
}
