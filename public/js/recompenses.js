// Écran des récompenses : tout ce qui a été débloqué depuis la dernière fois, montré au retour au salon ou à la connexion.
// La liste est gardée sur le compte (me.aVoir) : quitter le jeu d'un coup en pleine partie ne la fait pas perdre.
import { esc } from "./html.js";
const $ = id => document.getElementById(id);
const TYPE = { skin: "Skin", style: "Style de skin", coat: "Revêtement d'arme", banner: "Bannière", tag: "Tag", emote: "Emote", bag: "Sac à dos", loading: "Écran de chargement", mod: "Mod d'arme", pose: "Pose de salon", killfx: "Effet d'élimination", trail: "Traînée de jetpack", coins: "Pièces", emotepick: "Emote au choix" };
const DESC = {
  skin: "Un look complet, visible par tout le monde en partie.", style: "S'applique aux skins que tu possèdes, avec le bouton « STYLES » du casier.", coat: "Habille tes armes, ou une seule catégorie depuis le casier.",
  banner: "Le fond de ta carte de profil, vu par tes amis.", tag: "Affiché à côté de ton pseudo.", emote: "À placer dans ta roue d'emotes.", bag: "Porté dans le dos de ton personnage.", loading: "Affiché au lancement de chaque partie.",
  mod: "À monter depuis l'écran des mods d'armes.", pose: "L'attitude de ton personnage dans le salon.", killfx: "Joué là où tombent tes adversaires.", trail: "Laissée derrière toi par le jetpack.", coins: "À dépenser dans la boutique.", emotepick: "Choisis ton emote super légendaire dans le passe de combat.",
};
const PLAT = new Set(["banner", "tag", "coins", "loading", "emotepick"]); // montrés en grand à la place du perso
const PARPAGE = 9;
export const cleRecompense = r => r.t + ":" + r.i;

/** ctx : celui du passe (perso, vignettes, sons, équiper), plus fiche(r), libre(), essaiEffet(type, id), casier(r) et passe(). */
export function creerRecompenses(ctx) {
  const el = document.createElement("div"); el.id = "recomp"; el.className = "hidden"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Tes récompenses"); document.body.appendChild(el);
  let L = [], n = 0, calme = 0, vues = new Set(), equipes = new Set(), rejoue = 0, essai = 0;
  const ouvert = () => !el.classList.contains("hidden");
  function art(r) {
    switch (r.t) {
      case "skin": case "style": { const id = r.t === "style" ? ctx.baseSkinId(ctx.me?.skin || "default") + "~" + r.i : r.i, u = ctx.portraits.get(id); return `<img class="sc-portrait ${u ? "ready" : ""}" data-portrait="${id}" alt="" ${u ? `src="${u}"` : ""}>`; }
      case "coat": return `<span class="rc-peint" style="background:${ctx.coatSw(r.i)}"></span>`;
      case "banner": return `<span class="rc-ban" style="${ctx.bannerStyle(r.i)}"></span>`;
      case "tag": return `<span class="rc-tag">${ctx.tagHtml(r.i)}</span>`;
      case "emote": case "bag": case "pose": return ctx.accessoryArt(r.t, r.i);
      case "loading": return `<img class="ld-thumb" data-ld="${r.i}" alt="">`;
      case "killfx": case "trail": return ctx.fiche(r).art || `<span class="rc-ico">✨</span>`;
      case "coins": return `<span class="rc-ico">🪙${r.n ? `<b>${r.n.toLocaleString("fr-FR")}</b>` : ""}</span>`;
      case "mod": return `<span class="rc-ico">🔧</span>`;
    }
    return `<span class="rc-ico">🎁</span>`;
  }
  const equipable = r => r.t !== "coins" && r.t !== "mod" && r.t !== "emotepick", recu = r => ({ type: r.t, id: r.i, name: ctx.fiche(r).name });
  const porte = r => equipes.has(cleRecompense(r)) || ctx.porte(recu(r));
  function peindre() {
    const r = L[n], F = ctx.fiche(r), mis = equipable(r) && porte(r), page = Math.floor(n / PARPAGE);
    el.style.setProperty("--rc", F.couleur); el.classList.toggle("plat", PLAT.has(r.t));
    el.innerHTML = `<div class="rc-rayons"></div>
      <div class="rc-gauche"><i>🎖️</i><div><h2>${L.length > 1 ? `${L.length} RÉCOMPENSES` : "RÉCOMPENSE"}</h2><b>${esc(r.s || F.how || "Débloqué en jouant")}</b><p>Bien joué, ${esc(ctx.me?.name || "")} ! C'est déjà dans ton casier.</p></div></div>
      <div class="rc-droite"><small>${r.t === "skin" && r.i.includes("~") ? TYPE.style : TYPE[r.t] || "Cosmétique"}</small><h2>${esc(F.name)}</h2><span class="rc-rar">${F.rarete}</span><p>${DESC[r.t] || ""}</p></div>
      ${PLAT.has(r.t) ? `<div class="rc-centre rc-${r.t}">${art(r)}</div>` : ""}
      <div class="rc-bas"><button class="rc-fl" data-a="avant" ${n ? "" : "disabled"} aria-label="Récompense précédente">‹<small>PRÉCÉDENT</small></button>
        <div class="rc-liste">${L.slice(page * PARPAGE, (page + 1) * PARPAGE).map((x, k) => { const i = page * PARPAGE + k; return `<button class="rc-vig ${i === n ? "sel" : ""} ${vues.has(i) ? "vu" : ""}" data-i="${i}" style="--vc:${ctx.fiche(x).couleur}" title="${esc(ctx.fiche(x).name)}">${art(x)}${porte(x) && equipable(x) ? "<em>✓</em>" : ""}</button>`; }).join("")}</div>
        <button class="rc-fl" data-a="apres" ${n < L.length - 1 ? "" : "disabled"} aria-label="Récompense suivante">›<small>SUIVANT</small></button></div>
      <div class="rc-actes"><span class="rc-n">${n + 1} / ${L.length}</span>
        ${r.t === "emotepick" ? `<button class="btn" data-a="passe">CHOISIR MON EMOTE</button>` : `<button class="btn" data-a="equiper" ${equipable(r) && !mis ? "" : "disabled"}>${mis ? "✓ ÉQUIPÉ" : equipable(r) ? "ÉQUIPER" : "AJOUTÉ"}</button>`}
        <button class="btn primary" data-a="tout">${L.length > 1 ? "TOUT RÉCUPÉRER" : "RÉCUPÉRER"}</button>
        ${L.filter(equipable).length > 1 ? `<button class="btn" data-a="toutequiper" title="La plus rare de chaque type">TOUT RÉCUPÉRER ET ÉQUIPER</button>` : ""}
        <button class="btn rc-casier" data-a="casier">ALLER AU CASIER</button></div>`;
    ctx.fillPortraits(el); ctx.fillLoadThumbs(el);
  }
  /** Montre la récompense sur le perso actuel. */
  function montrer() {
    const r = L[n], c = ctx.perso, moi = ++essai; clearInterval(rejoue); vues.add(n); if (!c) return;
    ctx.reposer(r.t === "bag" || r.t === "trail"); const base = ctx.me?.skin || "default";
    const but = r.t === "skin" ? r.i : r.t === "style" ? ctx.baseSkinId(base) + "~" + r.i : base; if (c.skin !== but) c.setSkin(but);
    c.setBag(r.t === "bag" ? r.i : ctx.me?.bag); c.setWeapon("fists"); ctx.tryPose(r.t === "pose" ? r.i : r.t === "skin" ? "none" : null);
    if (r.t === "coat") c.setWeapon("ar", [], `all:${r.i}`);
    if (r.t === "mod") c.setWeapon("ar", [r.i.split("@")[0]], ctx.me?.coat);
    if (r.t === "emote") ctx.danser(r.i);
    if (r.t === "bag") ctx.cochonPret(r.i)?.then(() => { if (moi === essai && ouvert()) ctx.groink(); });
    if (r.t === "killfx" || r.t === "trail") { const joue = () => { if (ouvert() && !document.hidden) ctx.essaiEffet(r.t, r.i); }; joue(); rejoue = setInterval(joue, 3200); }
  }
  function aller(i) { if (i < 0 || i >= L.length || i === n) return; n = i; ctx.son("click"); montrer(); peindre(); }
  function equiper(r) { if (!equipable(r)) return; ctx.equiper(recu(r)); equipes.add(cleRecompense(r)); }
  function fermer(apres) {
    clearInterval(rejoue); essai++; const cles = L.map(cleRecompense); ctx.envoyer("recomp:vues", cles);
    if (ctx.me) ctx.me.aVoir = (ctx.me.aVoir || []).filter(r => !cles.includes(cleRecompense(r)));
    el.classList.add("hidden"); el.innerHTML = ""; document.body.classList.remove("recomp-on"); calme = 0; ctx.finEssai(); apres?.();
  }
  /** La plus rare de chaque type. Une emote n'entre dans la roue que s'il reste une case. */
  function toutEquiper() {
    const P = new Map(); for (const r of L) if (equipable(r) && (!P.has(r.t) || ctx.fiche(r).rank > ctx.fiche(P.get(r.t)).rank)) P.set(r.t, r);
    if (P.has("skin")) P.delete("style"); if (P.has("emote") && !ctx.roueLibre()) P.delete("emote");
    for (const r of P.values()) if (!porte(r)) equiper(r);
  }
  el.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || b.disabled) return; if (b.dataset.i) return aller(+b.dataset.i); const r = L[n];
    switch (b.dataset.a) {
      case "avant": return aller(n - 1); case "apres": return aller(n + 1);
      case "equiper": if (r.t === "emote" && !ctx.roueLibre()) return fermer(() => ctx.equiper(recu(r))); equiper(r); return peindre();
      case "tout": ctx.son("levelup"); return fermer();
      case "toutequiper": toutEquiper(); ctx.son("levelup"); return fermer();
      case "casier": return fermer(() => ctx.casier(r)); case "passe": return fermer(() => ctx.passe());
    }
  });
  addEventListener("keydown", e => {
    if (!ouvert()) return; const k = { ArrowLeft: () => aller(n - 1), ArrowRight: () => aller(n + 1), Escape: () => { ctx.son("back"); fermer(); }, Enter: () => { if (e.target.closest?.("#recomp button")) return false; ctx.son("levelup"); fermer(); } }[e.key];
    if (k && k() !== false) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  /** Deux passages calmes de suite (salon affiché, aucun chargement ni fenêtre) : l'écran s'ouvre. */
  function verifier() {
    if (ouvert()) { if (!ctx.auSalon()) { clearInterval(rejoue); el.classList.add("hidden"); document.body.classList.remove("recomp-on"); } return; } // une partie démarre : on y reviendra
    const A = ctx.me?.aVoir; if (!A?.length || !ctx.libre()) { calme = 0; return; } if (++calme < 2) return;
    L = A.slice().reverse(); n = 0; vues = new Set(); equipes = new Set(); el.classList.remove("hidden"); document.body.classList.add("recomp-on"); ctx.son("levelup"); montrer(); peindre(); el.querySelector('[data-a="tout"]').focus({ preventScroll: true });
  }
  setInterval(verifier, 600);
  return { get ouvert() { return ouvert(); } };
}
