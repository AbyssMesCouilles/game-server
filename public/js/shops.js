// Commerces côté joueur : porte-monnaie de la partie, panneau d'achat au comptoir, petits jeux, repère à suivre.
// La souris reste au jeu : on choisit avec les touches 1 à 5, on ferme avec la touche d'interaction ou en s'éloignant.
import SH from "../../shared/shops.js";
import { settings, keyLabel } from "./settings.js";
import { audio } from "./audio.js";
const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

export class ShopsUi {
  constructor(game) {
    this.g = game; this.l = game.world.map.shops || []; this.n = SH.DEPART; this.pres = null; this.ouvert = null; this.jeu = null; this.quiz = null; this.att = null; this.guide = null; this.acc = 0;
    if (!document.getElementById("shopsCss")) { const k = document.createElement("link"); k.id = "shopsCss"; k.rel = "stylesheet"; k.href = "css/shops.css"; document.head.append(k); }
    this.root = h("div", "shops"); this.bourse = h("div", "sh-bourse"); this.montant = h("b", "", this.n + " $"); this.delta = h("span"); this.bourse.append(this.montant, this.delta);
    this.repere = h("div", "sh-guide hidden"); this.fleche = h("i", "", "➤"); this.repTxt = h("span"); this.repere.append(this.fleche, this.repTxt);
    this.jauge = h("div", "sh-jauge hidden"); this.jaugeTxt = h("span"); this.jaugeB = h("i"); this.jauge.append(this.jaugeTxt, this.jaugeB);
    this.pan = h("div", "sh-pan hidden"); this.info = h("div", "sh-info hidden"); this.root.append(this.bourse, this.repere, this.jauge, this.info, this.pan); document.body.append(this.root);
    const on = (t, f) => game.room.onMessage(t, m => { if (this.root) f(m); });
    on("wallet", m => { this.n = m.n; this.montant.textContent = m.n + " $"; if (m.d) { this.delta.textContent = (m.d > 0 ? "+" : "−") + Math.abs(m.d) + " $ · " + (m.why || ""); this.delta.className = m.d > 0 ? "plus" : "moins"; this.delta.getAnimations?.().forEach(a => { a.cancel(); a.play(); }); if (m.d > 0) audio.play("equip"); } this.peint(); });
    on("shopWait", m => { this.att = { t: performance.now(), ms: m.ms }; this.jaugeTxt.textContent = m.nom + " · ne bouge pas"; this.jauge.classList.remove("hidden"); this.ferme(); });
    on("shopEnd", m => { if (!m.k) { this.att = this.jeu = this.quiz = null; this.jauge.classList.add("hidden"); } this.dit(m.txt, m.ok); audio.play(m.ok ? "equip" : "click"); this.peint(); });
    on("shopGame", m => { this.jeu = { t: performance.now(), v: m.v }; this.peint(); });
    on("shopQuiz", m => { this.quiz = m; this.peint(); });
    on("shopGuide", m => { this.guide = m && { ...m, fin: performance.now() + m.ms }; this.repere.classList.toggle("hidden", !m); });
    on("shopAlarm", m => game.notice("🚨 Braquage en cours : " + m.nom + (m.qui ? " (" + m.qui + ")" : ""), "#ff8a7a"));
    game.room.send("shop", "ouvre");
  }
  dit(txt, ok) { this.info.textContent = txt; this.info.className = "sh-info " + (ok ? "ok" : "non"); clearTimeout(this.infoT); this.infoT = setTimeout(() => this.info.classList.add("hidden"), 2600); }
  /** Texte de l'invite au-dessus du viseur, ou vide. */
  invite() { return this.pres && !this.ouvert ? "<kbd>" + keyLabel(settings.binds.interact) + "</kbd> " + this.pres.nom : ""; }
  interact() { if (!this.pres) return false; if (this.ouvert) this.ferme(); else { this.ouvert = this.pres; audio.play("click"); this.peint(); } return true; }
  ferme() { if (this.jeu) { this.g.room.send("shop", { stop: -1 }); this.jeu = null; } if (this.quiz) this.g.room.send("shop", { rep: -1 }); this.ouvert = null; this.quiz = null; this.pan.classList.add("hidden"); }
  /** Touche pendant que le panneau est ouvert : vrai si elle est consommée. */
  key(code) {
    if (!this.ouvert) return false;
    if (this.jeu && code === "Space") { this.g.room.send("shop", { stop: (performance.now() - this.jeu.t) / 1000 }); this.jeu = null; return true; }
    const m = /^(?:Digit|Numpad)([1-5])$/.exec(code); if (!m) return false; const i = m[1] - 1;
    if (this.quiz) { if (i < 3) { this.g.room.send("shop", { rep: i }); this.quiz = null; } return true; }
    const A = SH.TYPES[this.ouvert.type].articles[i]; if (A && !this.jeu) this.g.room.send("shop", { id: this.ouvert.id, art: A.id }); return true;
  }
  peint() {
    const s = this.ouvert; if (!s) return; const T = SH.TYPES[s.type], P = this.pan; P.replaceChildren(); P.classList.remove("hidden"); P.style.setProperty("--c", "#" + T.couleur);
    const t = h("div", "sh-tete"); t.append(h("i", "", T.icone), h("b", "", s.nom), h("span", "", T.nom)); P.append(t); this.curseur = null;
    if (this.jeu) { const b = h("div", "sh-barre"), z = h("i", "zone"), c = h("i", "centre"); z.style.width = SH.ZONE * 200 + "%"; c.style.width = SH.PARFAIT * 200 + "%"; this.curseur = h("i", "cur"); b.append(z, c, this.curseur); P.append(b, h("p", "", "Espace pour arrêter la barre au centre")); return; }
    const ligne = (i, nom, desc, prix, cls) => { const l = h("div", "sh-art " + (cls || "")); l.append(h("kbd", "", i + 1)); const c = h("div"); c.append(h("b", "", nom)); if (desc) c.append(h("small", "", desc)); l.append(c); if (prix != null) l.append(h("em", "", prix ? prix + " $" : "Gratuit")); P.append(l); };
    if (this.quiz) { P.append(h("p", "q", this.quiz.q)); this.quiz.r.forEach((r, i) => ligne(i, r)); return; }
    T.articles.forEach((A, i) => ligne(i, A.nom, A.desc, A.mal ? null : A.prix, A.mal ? "mal" : A.prix > this.n ? "cher" : ""));
    P.append(h("p", "", "Touches 1 à " + T.articles.length + " pour choisir"));
  }
  /** Une fois par image : comptoir le plus proche, jauge, curseur et repère. */
  update(dt) {
    const g = this.g, p = g.pos, now = performance.now();
    if (this.att) { const k = Math.min(1, (now - this.att.t) / this.att.ms); this.jaugeB.style.transform = "scaleX(" + k.toFixed(3) + ")"; }
    if (this.jeu && this.curseur) this.curseur.style.left = SH.barre((now - this.jeu.t) / 1000, this.jeu.v) * 100 + "%";
    this.acc += dt; if (this.acc < 0.1) return; this.acc = 0;
    let b = null, d = SH.PORTEE; if (!g.dead && !g.driving) for (const s of this.l) if (Math.abs(s.y - p.y) < 1.4) { const q = Math.hypot(s.x - p.x, s.z - p.z); if (q < d) { d = q; b = s; } }
    this.pres = b; if (this.ouvert && this.ouvert !== b) this.ferme();
    this.root.classList.toggle("loin", !b && !this.guide); const G = this.guide;
    if (G) { if (now > G.fin) { this.guide = null; this.repere.classList.add("hidden"); } else { const dx = G.x - p.x, dz = G.z - p.z, a = g.yaw - Math.atan2(dx, dz); this.fleche.style.transform = "rotate(" + (a * 180 / Math.PI - 90).toFixed(0) + "deg)"; const e = G.y - p.y; this.repTxt.textContent = G.txt + " · " + Math.round(Math.hypot(dx, dz)) + " m" + (Math.abs(e) > 2 ? (e > 0 ? " · plus haut" : " · plus bas") : "") + " · " + Math.ceil((G.fin - now) / 1000) + " s"; } }
  }
  dispose() { clearTimeout(this.infoT); this.root?.remove(); this.root = null; }
}
