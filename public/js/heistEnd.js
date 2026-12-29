// Braquage, écran de fin : étoiles, prime détaillée, équipe, atout à choisir dans la tournée, puis « encore une ».
import H from "../../shared/heist.js";
import { audio } from "./audio.js";
import { CAUSES } from "./heist.js";

const esc = s => String(s ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const CONSEILS = {
  vu: ["Accroupi, on te remarque presque deux fois moins vite.", "Dans l'ombre, la jauge monte deux fois moins vite.", "Un garde repéré qui dégaine peut encore être arrêté : une balle dans la tête.", "Recule dès que le « ? » apparaît : la jauge redescend."],
  corps: ["Traîne les corps dans une armoire ou une pièce où personne ne passe.", "Avant de tirer, regarde quelle ronde passe par là."], temoin: ["Deux gardes qui discutent se font taire l'un après l'autre, très vite.", "Marque les gardes au clic molette pour voir qui regarde qui."],
  saisie: ["N'étrangle pas devant témoin.", "Attire-le d'abord ailleurs avec une bouteille."], touche: ["Une balle dans la tête ou trois dans le corps, sans hésiter.", "Un garde blessé tire plus vite."], degage: ["Martèle la touche dès la première seconde.", "Poigne de fer rend l'étranglement bien plus facile."],
  camera: ["Une balle suffit pour casser une caméra.", "La console de sécurité coupe toutes les caméras un moment."], laser: ["Un laser passe souvent à hauteur de buste : accroupis-toi ou rampe.", "Certains lasers clignotent : attends le bon moment."],
};
export class HeistEnd {
  constructor(V, m) {
    this.V = V; this.m = m; this.vote = false; this.pris = null; const g = V.g, W = m.win, run = m.run, D = this.dom = document.createElement("div"); D.className = "h-fin " + (W ? "gagne" : "perdu");
    if (m.spec) D.classList.add("spec"); const suite = run ? run.over ? "Nouvelle tournée" : W ? `Étage ${run.level + 1}` : "Réessayer l'étage" : W ? "Rejouer" : "Réessayer", lieu = H.BY_LIEU.get(m.suite)?.nom, l = CONSEILS[m.cause?.c] || CONSEILS.vu, L = H.BY_LIEU.get(m.lieu)?.nom || "";
    D.innerHTML = `<div class="hf-carte"><p class="hf-sur">${esc(L)} · ${run ? `Tournée, étage ${run.level}` : esc(H.DIFFS[m.diff - 1]?.nom || "")}</p><h1>${W ? "COUP RÉUSSI" : run?.over ? "TOURNÉE TERMINÉE" : "REPÉRÉS"}</h1>
      ${W ? `<div class="hf-et">${[0, 1, 2].map(i => `<i class="${i < m.st ? "on" : ""}" style="--i:${i}"><svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg><small>${["Butin vidé", "Aucun corps trouvé", `Moins de ${mmss(m.cible)}`][i]}</small></i>`).join("")}</div>`
        : `<p class="hf-cause">${esc(CAUSES[m.cause?.c] || "Vous avez été repérés")}${m.cause?.z ? " · " + esc(m.cause.z) : ""}${m.cause?.p ? " · " + esc(m.cause.p) : ""}</p><p class="hf-conseil">💡 ${esc(l[Math.floor(Math.random() * l.length)])}</p>`}
      <div class="hf-l"><div class="hf-det">${W ? `<div><span>Butin</span><b>${H.argent(m.valeur)}</b></div><div><span>Difficulté</span><b>×${m.prime.k.toFixed(1).replace(".", ",")}</b></div>${m.prime.bonus.map(([n, k]) => `<div class="plus"><span>${esc(n)}</span><b>+${Math.round(k * 100)} %</b></div>`).join("")}<div class="tot"><span>PRIME</span><b class="hf-prime">0 €</b></div>` : `<div><span>Butin ramassé</span><b>${H.argent(m.valeur)}</b></div>`}<div><span>Temps</span><b>${mmss(m.temps)}</b></div>${run ? `<div><span>Total de la tournée</span><b>${H.argent(run.score)}</b></div><div><span>Vies</span><b class="hf-vies">${run.vies > 0 ? "❤".repeat(run.vies) : "aucune"}</b></div>` : ""}${m.vie ? '<div class="plus"><span>Quatre étages réussis</span><b>+1 vie</b></div>' : ""}${m.pb ? '<div class="plus"><span>Nouveau record</span><b>★</b></div>' : ""}</div>
        <div class="hf-eq">${m.crew.map(c => `<div><b>${esc(c.n)}</b><span>${H.argent(c.b)}</span><small>${c.g} neutralisé${c.g > 1 ? "s" : ""}${c.ko ? `, ${c.ko} à la crosse` : ""}</small></div>`).join("")}</div></div>
      ${m.offers ? `<h2>Choisis un atout pour la suite</h2><div class="hf-of">${m.offers.map(id => { const a = H.BY_ATOUT.get(id); return `<button data-a="${id}"><i>${a.ico}</i><b>${esc(a.nom)}</b><small>${esc(a.desc)}</small></button>`; }).join("")}</div>` : ""}
      ${run && !run.over && lieu ? `<p class="hf-suite">Prochain lieu : <b>${esc(lieu)}</b></p>` : ""}<div class="hf-b"><button class="hf-non">Retour au salon</button><button class="hf-oui">${esc(suite)}</button></div></div>`;
    document.body.appendChild(D); this.oui = D.querySelector(".hf-oui"); D.querySelector(".hf-non").onclick = () => { audio.play("back"); g.onMatchEnd?.(); }; this.oui.onclick = () => { if (m.offers && !this.pris) { audio.play("error"); D.querySelector(".hf-of").classList.add("non"); setTimeout(() => D.querySelector(".hf-of")?.classList.remove("non"), 500); return; } this.vote = !this.vote; audio.play(this.vote ? "play" : "back"); V.room.send("h:next", { stop: !this.vote }); this.oui.classList.toggle("on", this.vote); };
    D.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { if (this.pris) return; audio.play("levelup"); V.room.send("h:perk", b.dataset.a); this.choisi(b.dataset.a); });
    g.invOpen = true; g.dropInput(); if (document.pointerLockElement) document.exitPointerLock(); g.onInventory?.(true); this.t = 0; this.som = W ? m.prime.total : 0; requestAnimationFrame(() => D.classList.add("on")); if (W) for (let i = 0; i < m.st; i++) setTimeout(() => !V.mort && V.son.etoile(i), 620 + i * 340);
  }
  choisi(id) { this.pris = id; this.dom.querySelectorAll("[data-a]").forEach(b => { b.classList.toggle("on", b.dataset.a === id); b.disabled = b.dataset.a !== id; }); }
  votes(m) { this.oui.dataset.n = m.t > 1 ? `${m.n}/${m.t}` : ""; if (m.err) { this.vote = false; this.oui.classList.remove("on"); } }
  update(dt) { if (this.t > 2.2 || !this.som) return; this.t += dt; const k = Math.min(1, Math.max(0, (this.t - 0.5) / 1.4)), e = this.dom.querySelector(".hf-prime"); if (e) e.textContent = H.argent(this.som * (1 - (1 - k) ** 3)); }
  dispose() { this.dom.remove(); this.V.g.invOpen = false; }
}
