// Tchat écrit en partie : Entrée pour écrire (Maj+Entrée : à ton équipe), Tab pour changer de canal, Échap pour annuler.
// Les messages restent 10 s à l'écran, tous visibles pendant la saisie. Désactivable dans les paramètres (Jeu › Interface).
import { settings } from "./settings.js";
import { audio } from "./audio.js";

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const TEAM_COL = ["#4fb6ff", "#ff6a5a"];

export class GameChat {
  constructor(game, { onOpen, onClose } = {}) {
    this.g = game; this.isOpen = false; this.team = false; this.onOpen = onOpen; this.onClose = onClose;
    const el = this.el = document.createElement("div"); el.className = "game-chat";
    el.innerHTML = `<div class="gc-log"></div><div class="gc-input hidden"><span class="gc-mode"></span><input maxlength="140" spellcheck="false" autocomplete="off" placeholder="Ton message… (Entrée : envoyer · Échap : annuler)"></div>`;
    document.body.appendChild(el);
    this.log = el.querySelector(".gc-log"); this.box = el.querySelector(".gc-input"); this.input = el.querySelector("input"); this.mode = el.querySelector(".gc-mode");
    this.input.addEventListener("keydown", e => {
      e.stopPropagation(); // le jeu et le menu Échap ne réagissent pas pendant la saisie
      if (e.code === "Enter" || e.code === "NumpadEnter") { e.preventDefault(); this.send(); }
      else if (e.code === "Escape") { e.preventDefault(); this.close(); }
      else if (e.code === "Tab") { e.preventDefault(); if (this.teamMode()) { this.team = !this.team; this.paintMode(); } }
    });
    this.input.addEventListener("keyup", e => e.stopPropagation());
    this.input.addEventListener("blur", () => { if (this.isOpen) setTimeout(() => { if (this.isOpen && document.activeElement !== this.input) this.close(); }, 0); });
  }
  /** Modes à équipes (manches) : on peut écrire à son équipe seulement. */
  teamMode() { const st = this.g.room.state, me = st.players.get(this.g.sid); return ["1v1", "2v2", "1v2"].includes(st.mode) && me?.team >= 0; }
  paintMode() { this.mode.textContent = this.team ? "ÉQUIPE" : "TOUS"; this.box.classList.toggle("team", this.team); }
  open(team = false) {
    if (this.isOpen || settings.chat === false) return;
    this.isOpen = true; this.team = team && this.teamMode(); this.paintMode();
    this.el.classList.add("open"); this.box.classList.remove("hidden"); this.input.value = "";
    this.onOpen?.(); setTimeout(() => this.input.focus(), 0);
  }
  close(sent = false) {
    if (!this.isOpen) return; this.isOpen = false;
    this.el.classList.remove("open"); this.box.classList.add("hidden"); this.input.blur();
    this.onClose?.(sent);
  }
  send() {
    const text = this.input.value.replace(/\s+/g, " ").trim();
    if (text) this.g.room.send("chat", { text, team: this.team });
    this.close(!!text);
  }
  /** Message reçu : { sid, name, text, team, t } (t = équipe de l'auteur). */
  add(m) {
    if (settings.chat === false) return;
    const st = this.g.room.state, col = st.mode !== "playground" && m.t >= 0 && TEAM_COL[m.t] ? TEAM_COL[m.t] : m.sid === this.g.sid ? "#ffd27a" : "#cfe3ff";
    const line = document.createElement("div"); line.className = "gc-line" + (m.team ? " team" : "");
    line.innerHTML = `${m.team ? '<i>[ÉQUIPE]</i> ' : ""}<b style="color:${col}">${esc(m.name)}</b> <span>${esc(m.text)}</span>`;
    this.log.appendChild(line); while (this.log.children.length > 40) this.log.firstChild.remove();
    setTimeout(() => line.classList.add("old"), 10000);
    if (m.sid !== this.g.sid) audio.play("hover", { vol: 0.5 });
  }
  dispose() { this.close(); this.el.remove(); }
}
