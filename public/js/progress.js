// Onglet Quêtes : quêtes du jour, succès et défis de carte (rendu seulement ; les clics sont gérés par main.js).
// + notifications de succès (une à la fois, résumé quand il y en a beaucoup d'un coup).
import ACH from "../../shared/achievements.js";
import MAPCH from "../../shared/mapch.js";
import { audio } from "./audio.js";

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = n => Math.floor(n).toLocaleString("fr-FR");
const left = ms => { const h = Math.max(0, Math.floor(ms / 3600000)), m = Math.max(0, Math.floor(ms / 60000) % 60); return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`; };
const TN = { easy: "FACILE", medium: "MOYENNE", hard: "DIFFICILE" };

/** Quêtes du jour : 3 cartes, changement possible une fois par jour, bonus de pièces quand tout est fait. */
export function renderDaily(el, me) {
  const D = me?.daily; if (!D) { el.innerHTML = `<div class="muted q-empty">Connexion au serveur…</div>`; return; }
  const n = D.quests.filter(q => q.done).length;
  el.innerHTML = `<div class="dq-head"><div><small>Les mêmes pour tout le monde · nouvelles quêtes dans <b>${left(D.ends - Date.now())}</b></small></div>
      <div class="dq-rr ${D.rr ? "used" : ""}">${D.rr ? "🔄 Changement du jour utilisé" : "🔄 Tu peux changer une quête aujourd'hui"}</div></div>
    <div class="dq-list">${D.quests.map((q, i) => { const pct = q.done ? 100 : Math.round(Math.min(1, q.have / q.n) * 100);
      return `<div class="dq t-${q.tier} ${q.done ? "done" : ""}"><div class="dq-l"><span class="dq-tier">${TN[q.tier] || ""}</span><b class="dq-name">${q.done ? "✓ " : ""}${esc(q.name)}</b><div class="dq-desc">${esc(q.desc)}</div>
        <div class="q-bar"><div style="width:${pct}%"></div></div><div class="q-prog">${q.done ? "Terminée" : `${fmt(q.have)} / ${fmt(q.n)}`}</div></div>
        <div class="dq-r"><div class="dq-xp">+${q.xp}<small>XP</small></div>${!q.done && !D.rr ? `<button class="mini dq-reroll" data-rr="${i}" title="Remplacer par une autre quête de même difficulté (une fois par jour)">🔄 Changer</button>` : ""}</div></div>`; }).join("")}</div>
    <div class="dq-bonus ${D.bonus ? "done" : ""}"><div class="dq-pips">${D.quests.map(q => `<i class="${q.done ? "on" : ""}"></i>`).join("")}</div>
      <div><b>${D.bonus ? "Bonus du jour obtenu !" : `Bonus : termine les 3 quêtes (${n} / 3)`}</b><small>🪙 +${D.bonusN} pièces</small></div></div>
    <div class="dq-hint muted">Les quêtes de la semaine (points de compétence) sont dans l'onglet Compétences. Les contrats, à droite, rapportent des pièces.</div>`;
}

/** Succès : score, palier suivant, filtres par catégorie et par état, cartes avec médaille. */
export function renderAch(el, me, view) {
  const got = me?.ach || {}, D = ACH.derived({ stats: me?.stats, unlocked: me?.unlocked, quests: me?.quests, passLvl: Math.max(me?.pass?.lvl || 0, me?.pass?.best || 0), mapch: me?.mapch });
  const pts = ACH.pointsOf(got), nGot = ACH.LIST.filter(a => got[a.id]).length, next = ACH.MILESTONES.find(m => pts < m.pts), prev = [...ACH.MILESTONES].reverse().find(m => pts >= m.pts);
  const pct = next ? Math.round(((pts - (prev?.pts || 0)) / (next.pts - (prev?.pts || 0))) * 100) : 100;
  const list = ACH.LIST.filter(a => (view.cat === "all" || a.cat === view.cat) && (view.st === "all" || (view.st === "done") === !!got[a.id]));
  const card = a => {
    const T = ACH.TIERS[a.tier], ok = !!got[a.id], hide = a.secret && !ok, v = Math.min(a.n, ACH.valueOf({ stats: me?.stats }, a, D));
    return `<div class="ach ${ok ? "got" : ""} ${hide ? "secret" : ""}" style="--tc:${T.col}"><div class="ach-medal"><span>${hide ? "❔" : a.icon}</span></div>
      <div class="ach-body"><div class="ach-name">${hide ? "Succès secret" : esc(a.name)}</div><div class="ach-desc">${hide ? "Continue de jouer pour le découvrir…" : esc(a.desc)}</div>
      ${ok ? `<div class="ach-date">Obtenu le ${new Date(got[a.id]).toLocaleDateString("fr-FR")}</div>` : hide ? "" : `<div class="q-bar"><div style="width:${Math.round(v / a.n * 100)}%"></div></div><div class="q-prog">${fmt(v)} / ${fmt(a.n)}</div>`}</div>
      <div class="ach-tier"><b>${T.name}</b><small>${T.pts} pts</small></div></div>`;
  };
  const groups = view.cat === "all" ? Object.entries(ACH.CATS).map(([c, [name, icon]]) => [c, `${icon} ${name}`]) : [[view.cat, ""]];
  el.innerHTML = `<div class="ach-top"><div class="ach-score"><b>${fmt(pts)}</b><small>points de succès</small></div><div class="ach-score"><b>${nGot} / ${ACH.LIST.length}</b><small>succès obtenus</small></div>
      <div class="ach-next"><div>${next ? `Prochain palier : <b>${fmt(next.pts)} points</b> — ${esc(next.reward.name)}` : "Toutes les récompenses de succès sont obtenues !"}</div><div class="q-bar"><div style="width:${pct}%"></div></div></div></div>
    <div class="ach-filters"><div class="seg small" id="achCat">${[["all", "Tous"], ...Object.entries(ACH.CATS).map(([c, [n, i]]) => [c, `${i} ${n}`])].map(([c, n]) => `<button data-ac="${c}" class="${view.cat === c ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="seg small" id="achSt">${[["all", "Tous"], ["todo", "À faire"], ["done", "Obtenus"]].map(([s, n]) => `<button data-as="${s}" class="${view.st === s ? "on" : ""}">${n}</button>`).join("")}</div></div>
    <div class="ach-list">${list.length ? groups.map(([c, title]) => { const l = list.filter(a => a.cat === c); return l.length ? (title ? `<div class="q-tier">${title}</div>` : "") + `<div class="ach-grid">${l.map(card).join("")}</div>` : ""; }).join("") : `<div class="muted q-empty">Rien ici pour l'instant.</div>`}</div>`;
}

/** Défis de carte : une carte par carte du jeu, trois médailles, la bannière en récompense de l'or. */
export function renderMapCh(el, me, { statValue, bannerStyle }) {
  const have = me?.mapch || {}, total = MAPCH.MAPS.length, done = MAPCH.MAPS.reduce((s, m) => s + Math.min(3, have[m.id] | 0), 0), gold = MAPCH.MAPS.filter(m => (have[m.id] | 0) >= 3).length;
  el.innerHTML = `<div class="quest-summary"><div class="qs-chip">Défis terminés : <b>${done} / ${total * 3}</b></div><div class="qs-chip">Bannières de carte : <b>${gold} / ${total}</b></div><span class="mc-hint muted">Bronze, argent puis or : chaque médaille débloque la suivante.</span></div>
    <div class="mc-grid">${MAPCH.MAPS.map(m => { const t = have[m.id] | 0;
      return `<div class="mc ${t >= 3 ? "gold" : ""}"><div class="mc-img" style="background-image:linear-gradient(180deg,rgba(6,8,12,.1),rgba(6,8,12,.85)),url(img/maps/${m.id}.jpg)"><b>${esc(m.name)}</b><span class="mc-medals">${MAPCH.TIERS.map((T, k) => `<i class="${k < t ? "on" : ""}" title="${T.name}">${T.medal}</i>`).join("")}</span></div>
        <div class="mc-rows">${m.tiers.map((d, k) => { const ok = k < t, v = Math.min(d.n, Math.floor(statValue(d.stat))), T = MAPCH.TIERS[k];
          return `<div class="mc-row ${ok ? "ok" : k === t ? "cur" : "lock"}" style="--tc:${T.col}"><span class="mc-m">${ok ? "✓" : k > t ? "🔒" : T.medal}</span><div class="mc-d"><div>${esc(d.desc)}</div>${ok ? "" : `<div class="q-bar"><div style="width:${Math.round(v / d.n * 100)}%"></div></div>`}</div><span class="mc-n">${ok ? `+${T.xp} XP` : `${fmt(v)} / ${fmt(d.n)}`}</span></div>`; }).join("")}</div>
        <div class="mc-rew"><span class="sa-ban mini" style="${bannerStyle(m.banner)}"></span><span>Bannière « ${esc(m.name)} »${t >= 3 ? " — obtenue ✓" : " — récompense de l'or"}</span></div></div>`; }).join("")}</div>`;
}

// ---------- notifications de succès ----------
const queue = []; let showing = false;
function nextToast() {
  const n = queue.shift(); if (!n) { showing = false; return; } showing = true;
  const T = ACH.TIERS[n.tier] || ACH.TIERS.bronze, el = document.createElement("div"); el.className = "ach-toast"; el.style.setProperty("--tc", T.col);
  el.innerHTML = n.summary ? `<div class="at-medal">🏅</div><div><small>SUCCÈS DÉBLOQUÉS</small><b>${n.count} succès d'un coup !</b><span>+${fmt(n.pts)} pts · +${fmt(n.xp)} XP · onglet Quêtes › Succès</span></div>`
    : `<div class="at-medal">${n.icon || "🏅"}</div><div><small>SUCCÈS DÉBLOQUÉ · ${T.name.toUpperCase()}</small><b>${esc(n.name)}</b><span>+${n.pts} pts · +${fmt(n.reward?.n || 0)} XP</span></div>`;
  document.body.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in"))); audio.play("unlock", { vol: 0.8 });
  setTimeout(() => { el.classList.remove("in"); setTimeout(() => { el.remove(); nextToast(); }, 380); }, n.summary ? 5200 : 3600);
}
/** Affiche les succès d'une liste de nouveautés ; au-delà de 3 d'un coup (mise à jour, rattrapage), un seul résumé. */
export function achToasts(list) {
  if (!list.length) return;
  if (list.length > 3) queue.push({ summary: true, count: list.length, pts: list.reduce((s, n) => s + (n.pts || 0), 0), xp: list.reduce((s, n) => s + (n.reward?.n || 0), 0), tier: "or" });
  else queue.push(...list);
  if (!showing) nextToast();
}
export { ACH, MAPCH };
