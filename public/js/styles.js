import { esc } from "./html.js";
import Collections from "../../shared/collections.js";
import PASS from "../../shared/pass.js";
// Casier des styles : un second casier qui s'ouvre par-dessus le premier, avec la tête du skin dans chaque tenue et
// chaque style, son nom (« Louis - Père Noël ») et la façon de le débloquer. Un clic essaie, un double-clic équipe.
import { SKINS, SKIN_STYLES, baseSkinId, skinStyleOf, skinFullName } from "./skins.js";

/** Tenues de la même famille que ce skin (Louis, Louis - Chantier, …). */
function outfitsOf(id) {
  const base = SKINS.find(s => s.id === baseSkinId(id)) || SKINS[0], fam = base.variantOf || base.id;
  return SKINS.filter(s => s.id === fam || s.variantOf === fam);
}
/** Tenues à montrer : une tenue retirée du passe ne reste visible que pour ceux qui l'ont. */
const visibles = (me, L) => L.filter(o => !PASS.retire("skin", o.id) || (me?.unlocked?.skins || []).includes(o.id));
export const allStyles = (id, me) => visibles(me, outfitsOf(id)).flatMap(o => [o.id, ...SKIN_STYLES.map(s => o.id + "~" + s.id)]);
/** Ce style est-il à nous ? (les styles du passe valent pour tous les skins possédés) */
export function ownsStyle(me, id) {
  const u = me?.unlocked || {}, skins = u.skins || me?.skins || ["default"], st = SKIN_STYLES.find(s => s.id === skinStyleOf(id));
  return skins.includes(id) || (!!st?.pass && (u.styles || []).includes(st.id) && skins.includes(baseSkinId(id)));
}

/** h : { box, me(), shown(), head(id) → Promise<url>, headNow(id), quest(id), preview(id), equip(id), sound(nom) } */
export class StyleLocker {
  constructor(h) {
    this.h = h; this.open = false; this.el = h.box;
    this.el.addEventListener("click", e => {
      if (e.target.closest("[data-close]")) return this.close();
      if (e.target.closest("[data-equip]")) return this.equip();
      const b = e.target.closest("[data-v]"); if (!b) return;
      h.sound("click"); h.preview(b.dataset.v); this.render();
    });
    this.el.addEventListener("dblclick", e => { if (e.target.closest("[data-v]")) this.equip(); });
  }
  equip() { const id = this.h.shown(); if (ownsStyle(this.h.me(), id) && id !== this.h.me()?.skin) { this.h.equip(id); this.h.sound("equip"); } }
  show() { this.open = true; this.key = ""; this.el.classList.remove("hidden"); this.h.sound("open"); this.render(); this.el.querySelector(".sty-card.sel")?.scrollIntoView({ block: "nearest" }); }
  close(quiet) { if (!this.open) return; this.open = false; this.el.classList.add("hidden"); if (!quiet) this.h.sound("close"); }
  /** Condition de déblocage : { text, k } (k = avancement 0..1). */
  need(id) {
    const base = baseSkinId(id), st = SKIN_STYLES.find(s => s.id === skinStyleOf(id)), me = this.h.me(), name = skinFullName(base);
    if (!st) { const r=PASS.sourceOf("skin",base); if(r)return {text:"Passe · Niveau "+r.reward.lvl,k:0}; const q = this.h.quest(base); return q ? { text: `Quête « ${q.name} » : ${q.desc}`, k: q.k } : { text: "Boutique, passe de combat ou quête", k: 0 }; }
    if (!(me?.unlocked?.skins || []).includes(base)) return { text: `Débloque d'abord ${name}`, k: 0 };
    if (st.pass) return { text: `Passe de la Saison 0 (terminée), niveau ${st.pass}`, k: 0 };
    const have = Math.min(st.kills, me?.stats?.skinKills?.[base] || 0);
    return { text: `${have} / ${st.kills} éliminations avec ${name}`, short: `${have} / ${st.kills} éliminations`, k: have / st.kills };
  }
  card(id, label, sub = "") {
    const me = this.h.me(), ok = ownsStyle(me, id), n = ok ? null : this.need(id), src = this.h.headNow(id), st = skinStyleOf(id);
    return `<button class="sty-card ${st ? "st-" + st : ""} ${ok ? "" : "locked"}" data-v="${id}" title="${esc(ok ? skinFullName(id) : n.text)}"><span class="sty-head"><img data-head="${id}" alt="" ${src ? `src="${src}" class="ready"` : ""}></span><b>${esc(label)}</b><em>${Collections.collection("skin",id).label}</em>${sub ? `<em>${esc(sub)}</em>` : ""}<small>${esc(ok ? "Débloqué" : n.short || n.text)}</small>${ok ? "" : `<i class="sty-bar"><i style="width:${Math.round(n.k * 100)}%"></i></i>`}</button>`;
  }
  render() {
    if (!this.open) return;
    const me = this.h.me(), id = this.h.shown(), base = baseSkinId(id), outs = visibles(me, outfitsOf(id)), all = allStyles(id, me), own = all.filter(x => ownsStyle(me, x)).length;
    const key = [base, own, JSON.stringify(outs.map(o => me?.stats?.skinKills?.[o.id] || 0))].join("|");
    if (key !== this.key) { // les cartes ne sont refaites que si leur contenu change (sinon : simple changement de sélection)
      this.key = key;
      const evo = SKIN_STYLES.filter(s => s.evo), flat = SKIN_STYLES.filter(s => !s.evo), fam = skinFullName(outs[0].id);
      this.el.innerHTML = `<div class="sty-top"><button class="back-btn" data-close>‹ Retour</button><b>STYLES · ${esc(fam)}</b><span class="muted">${own} / ${all.length} débloqués</span></div>
        <div class="sty-list">
          ${outs.length > 1 ? `<div class="sty-sec">TENUES</div><div class="sty-grid">${outs.map(o => this.card(o.id, o.name)).join("")}</div>` : ""}
          <div class="sty-sec">STYLES <span>${esc(skinFullName(base))}</span></div><div class="sty-grid">${this.card(base, "De base")}${flat.map(s => this.card(base + "~" + s.id, s.name)).join("")}</div>
          <div class="sty-sec">ARMURE ÉVOLUTIVE <span>chaque palier garde le précédent et ajoute des pièces · tu peux revenir en arrière quand tu veux</span></div>
          <div class="sty-grid sty-evo">${evo.map(s => this.card(base + "~" + s.id, s.name, s.adds)).join("")}</div>
        </div>
        <div class="sty-foot"><div><b class="sty-name"></b><small class="sty-state"></small></div><button class="btn primary small" data-equip></button></div>`;
      for (const im of this.el.querySelectorAll("img[data-head]:not(.ready)")) this.h.head(im.dataset.head).then(u => { if (u && im.isConnected) { im.src = u; im.classList.add("ready"); } });
    }
    for (const b of this.el.querySelectorAll(".sty-card")) { b.classList.toggle("sel", b.dataset.v === id || (b.dataset.v === base && b.closest(".sty-grid") === this.el.querySelector(".sty-grid") && outs.length > 1)); b.classList.toggle("eq", b.dataset.v === me?.skin); }
    const ok = ownsStyle(me, id), eq = id === me?.skin, btn = this.el.querySelector("[data-equip]");
    this.el.querySelector(".sty-name").textContent = skinFullName(id);
    this.el.querySelector(".sty-state").textContent = eq ? "Équipé" : ok ? "Débloqué" : this.need(id).text;
    btn.disabled = eq || !ok; btn.textContent = eq ? "ÉQUIPÉ" : ok ? "ÉQUIPER" : "🔒 VERROUILLÉ";
  }
}
