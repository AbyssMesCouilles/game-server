// Éléments d'interface : toasts, paramètres, liste d'amis.
import { settings, saveSettings, ACTIONS, DEFAULT_BINDS, QUALITY, keyLabel } from "./settings.js";
import { audio } from "./audio.js";

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------- Toasts ----------
export function toast(text, type = "info", { actions = [], timeout = 4000, sound } = {}) {
  const el = document.createElement("div"); el.className = `toast ${type}`;
  const span = document.createElement("span"); span.textContent = text; el.appendChild(span);
  for (const a of actions) {
    const b = document.createElement("button"); b.className = `mini ${a.cls || ""}`; b.textContent = a.label;
    b.onclick = () => { audio.play("click"); a.onClick(); el.remove(); }; el.appendChild(b);
  }
  $("toasts").appendChild(el);
  audio.play(sound || (type === "error" ? "error" : "notify"), { vol: type === "error" ? 1 : 0.6 });
  setTimeout(() => el.remove(), timeout);
  return el;
}

// ---------- Paramètres ----------
let listening = null;
export function openSettings() { $("settings").classList.remove("hidden"); renderSettings(); audio.play("open"); }
export function closeSettings() { stopListening(); $("settings").classList.add("hidden"); audio.play("close"); }
export const settingsOpen = () => !$("settings").classList.contains("hidden");

function slider(key, label, min, max, unit = "") {
  return `<div class="set-row"><label>${label}</label><div class="ctrl"><input type="range" min="${min}" max="${max}" value="${settings[key]}" data-key="${key}"><span class="val">${settings[key]}${unit}</span></div></div>`;
}
function renderSettings() {
  $("stab-graphics").innerHTML =
    `<div class="set-row"><label>Qualité graphique</label><div class="seg" data-key="quality">${Object.entries(QUALITY).map(([k, q]) => `<button data-v="${k}" class="${settings.quality === k ? "on" : ""}">${q.label}</button>`).join("")}</div></div>` +
    slider("renderScale", "Résolution de rendu", 50, 100, "%") +
    slider("fov", "Champ de vision", 60, 100, "°") +
    slider("sensitivity", "Sensibilité de la souris", 1, 100) +
    `<div class="set-row"><label>Plein écran <span class="muted">(F11)</span></label><button class="toggle ${settings.fullscreen ? "on" : ""}" data-key="fullscreen"></button></div>` +
    `<div class="set-row"><label>Afficher les FPS</label><button class="toggle ${settings.showFps ? "on" : ""}" data-key="showFps"></button></div>`;
  $("stab-audio").innerHTML = slider("volMaster", "Volume général", 0, 100, "%") + slider("volSfx", "Effets sonores", 0, 100, "%") + slider("volMusic", "Musique", 0, 100, "%");
  $("stab-controls").innerHTML = ACTIONS.map(([a, label]) =>
    `<div class="set-row"><label>${label}</label><button class="keybind" data-bind="${a}">${esc(keyLabel(settings.binds[a]))}</button></div>`).join("") +
    `<div class="set-row"><label>Menu</label><span class="muted">Échap (fixe)</span></div>` +
    `<div class="set-foot"><button class="btn small" id="resetBinds">Réinitialiser les touches</button></div>`;
}

function stopListening() {
  if (!listening) return;
  window.removeEventListener("keydown", listening.key, true); window.removeEventListener("mousedown", listening.mouse, true);
  listening.btn.classList.remove("listening"); listening = null; renderSettings();
}
function listen(btn) {
  stopListening();
  const action = btn.dataset.bind;
  btn.classList.add("listening"); btn.textContent = "Appuie sur une touche…";
  const set = code => {
    for (const [a, c] of Object.entries(settings.binds)) if (c === code && a !== action) settings.binds[a] = settings.binds[action]; // échange
    settings.binds[action] = code; saveSettings("binds"); audio.play("click"); stopListening();
  };
  listening = {
    btn,
    key: e => { e.preventDefault(); e.stopPropagation(); if (e.code === "Escape") return stopListening(); set(e.code); },
    mouse: e => { if (e.target === btn && e.button === 0) return; e.preventDefault(); e.stopPropagation(); set("Mouse" + e.button); },
  };
  setTimeout(() => { if (!listening) return; window.addEventListener("keydown", listening.key, true); window.addEventListener("mousedown", listening.mouse, true); }, 0);
}

export function initSettingsUI() {
  const root = $("settings");
  root.addEventListener("input", e => {
    const k = e.target.dataset.key; if (!k) return;
    settings[k] = Number(e.target.value); e.target.nextElementSibling.textContent = e.target.value + (k === "fov" ? "°" : k === "sensitivity" ? "" : "%");
    saveSettings(k);
  });
  root.addEventListener("click", e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.classList.contains("stab")) {
      root.querySelectorAll(".stab").forEach(b => b.classList.toggle("active", b === t));
      root.querySelectorAll(".stab-view").forEach(v => v.classList.toggle("hidden", v.id !== "stab-" + t.dataset.stab));
      stopListening(); audio.play("click"); return;
    }
    if (t.parentElement?.classList.contains("seg")) { settings[t.parentElement.dataset.key] = t.dataset.v; saveSettings(t.parentElement.dataset.key); renderSettings(); audio.play("click"); return; }
    if (t.classList.contains("toggle")) { settings[t.dataset.key] = !settings[t.dataset.key]; saveSettings(t.dataset.key); renderSettings(); audio.play("click"); return; }
    if (t.classList.contains("keybind")) { listen(t); audio.play("click"); return; }
    if (t.id === "resetBinds") { settings.binds = { ...DEFAULT_BINDS }; saveSettings("binds"); renderSettings(); audio.play("back"); return; }
    if (t.id === "settingsClose") closeSettings();
  });
  root.addEventListener("mousedown", e => { if (e.target === root) closeSettings(); });
}
export const isRebinding = () => !!listening;

// ---------- Liste d'amis ----------
export function renderFriends(data, { inGame, myRoomId, onAction }) {
  const list = $("friendList"); list.innerHTML = "";
  const section = (title, items, render) => {
    if (!items.length) return;
    const h = document.createElement("div"); h.className = "fl-title"; h.textContent = `${title} (${items.length})`; list.appendChild(h);
    for (const f of items) list.appendChild(render(f));
  };
  const row = (f, statusText, dotCls, buttons) => {
    const el = document.createElement("div"); el.className = "friend";
    el.innerHTML = `<span class="dot ${dotCls}"></span><div class="finfo"><span class="fname">${esc(f.name)}</span><span class="ftag">#${esc(f.tag)}</span><div class="fstatus">${statusText}</div></div><div class="factions"></div>`;
    const box = el.querySelector(".factions");
    for (const [label, cls, act] of buttons) {
      const b = document.createElement("button"); b.className = `mini ${cls}`; b.textContent = label;
      b.onclick = () => { audio.play("click"); onAction(act, f); }; box.appendChild(b);
    }
    return el;
  };
  section("DEMANDES REÇUES", data.incoming, f => row(f, "Veut devenir ton ami", "", [["Accepter", "ok", "accept"], ["Refuser", "danger", "decline"]]));
  const sorted = [...data.friends].sort((a, b) => b.online - a.online || a.name.localeCompare(b.name));
  section("AMIS", sorted, f => {
    const btns = [];
    if (f.online && inGame && f.roomId !== myRoomId) btns.push(["Inviter", "accent", "invite"]);
    if (f.status === "playground" && f.roomId && f.roomId !== myRoomId) btns.push(["Rejoindre", "ok", "join"]);
    btns.push(["✕", "", "remove"]);
    const st = !f.online ? "Hors ligne" : f.status === "playground" ? (f.roomId === myRoomId ? "Dans ta partie" : "En Playground") : "Dans le lobby";
    return row(f, st, !f.online ? "" : f.status === "playground" ? "playground" : "online", btns);
  });
  section("DEMANDES ENVOYÉES", data.outgoing, f => row(f, "En attente…", "", [["Annuler", "", "decline"]]));
  if (!data.incoming.length && !data.friends.length && !data.outgoing.length) {
    const e = document.createElement("div"); e.className = "empty";
    e.textContent = "Aucun ami pour l'instant. Ajoute quelqu'un avec son identifiant (Pseudo#1234)."; list.appendChild(e);
  }
}
