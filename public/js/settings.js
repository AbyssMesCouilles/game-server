// Paramètres joueur (sauvegardés dans le navigateur)
import { isDesktop } from "./platform.js";
const KEY = "proto.settings.v1";

export const ACTIONS = [
  ["forward", "Avancer"], ["back", "Reculer"], ["left", "Gauche"], ["right", "Droite"],
  ["jump", "Sauter / Escalader"], ["sprint", "Sprint"], ["crouch", "S'accroupir"], ["aim", "Viser (zoom)"],
  ["attack", "Frapper / Tirer / Utiliser"], ["reload", "Recharger"],
  ["slot1", "Emplacement 1"], ["slot2", "Emplacement 2"], ["slot3", "Emplacement 3"], ["slot4", "Emplacement 4"], ["slot5", "Emplacement 5"],
  ["inventory", "Inventaire détaillé"], ["interact", "Ramasser / remplacer"], ["drop", "Lâcher l'objet en main"], ["throw", "Lancer (couteau, poêle, grenade)"],
  ["zoom", "Zoom ×1,5 du sniper (en visée)"], ["heal", "Se soigner (direct)"], ["scoreboard", "Tableau des scores (maintenir)"], ["emote", "Roue d'emotes"],
  ["jetpack", "Jetpack (propulsion)"], ["leanLeft", "Se pencher à gauche (peek)"], ["leanRight", "Se pencher à droite (peek)"], ["worldMap", "Carte"], ["prone", "Se coucher"], ["cover", "S'adosser à un mur"],
];

export const DEFAULT_BINDS = {
  forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD",
  jump: "Space", sprint: "ShiftLeft", crouch: "ControlLeft", aim: "Mouse2", attack: "Mouse0", emote: "KeyB",
  reload: "KeyR", slot1: "Digit1", slot2: "Digit2", slot3: "Digit3", slot4: "Digit4", slot5: "Digit5", heal: "KeyH", interact: "KeyE",
  inventory: "Tab", scoreboard: "KeyM", drop: "KeyG", throw: "KeyQ", zoom: "Mouse1", jetpack: "KeyX", leanLeft: "KeyZ", leanRight: "KeyC", worldMap: "KeyN", prone: "KeyV", cover: "KeyF",
};

// pixelRatio : 1 = résolution de l'écran (au-delà ça coûte très cher en FPS)
export const QUALITY = {
  low:    { label: "Basse",   shadows: 0,    pixelRatio: 0.75, aa: false },
  medium: { label: "Moyenne", shadows: 1024, pixelRatio: 1,    aa: false },
  high:   { label: "Haute",   shadows: 2048, pixelRatio: 1,    aa: true },
  ultra:  { label: "Ultra",   shadows: 2048, pixelRatio: 1.5,  aa: true },
};
export const FPS_CAPS = [60, 120, 144, 180, 240, 360, 0]; // 0 = illimité

const DEFAULTS = {
  fullscreen: isDesktop, quality: "high", renderScale: 100, fov: 75, sensitivity: 50, aimSensitivity: 60, scopeSensitivity: 45, sprintMode: "hold", crouchMode: "hold", showFps: false, showPing: false, showFrameTime: false, cameraShake: 100, fpsCap: 0, vsync: true,
  perfMode: false, muteUnfocused: true, heartbeat: true, dynRes: true,
  volMaster: 80, volSfx: 80, volMusic: 50,
  binds: { ...DEFAULT_BINDS },
  slotPrefs: {}, // catégorie d'arme -> emplacement réservé (0..4)
  pg: { map: "conteneur", startPistol: true, loseInv: true, weapons: null }, // options du Playground (weapons null = toutes)
  v: 2,
};

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "{}");
    const out = { ...DEFAULTS, ...s, binds: { ...DEFAULT_BINDS, ...(s.binds || {}) }, slotPrefs: { ...(s.slotPrefs || {}) }, pg: { ...DEFAULTS.pg, ...(s.pg || {}) } };
    if (!s.v || s.v < 2) { // mise à jour : Tab ouvre l'inventaire, le tableau des scores passe sur M
      if (out.binds.scoreboard === "Tab") out.binds.scoreboard = DEFAULT_BINDS.scoreboard;
      out.v = 2; out.layoutFix = true;
    }
    return out;
  } catch { return structuredClone(DEFAULTS); }
}

export const settings = load();
const listeners = new Set();

export function saveSettings(changedKey) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
  listeners.forEach(fn => fn(changedKey));
}
export function onSettingsChange(fn) { listeners.add(fn); }

// ---- Libellé lisible d'une touche (respecte la disposition du clavier si possible) ----
let layoutMap = null;
navigator.keyboard?.getLayoutMap?.().then(m => {
  layoutMap = m;
  // clavier AZERTY : la touche "M" n'est pas au même endroit qu'en QWERTY
  if ((settings.layoutFix || !localStorage.getItem(KEY)) && settings.binds.scoreboard === "KeyM" && m.get("KeyM") !== "m") {
    for (const [code, ch] of m) if (ch === "m") { settings.binds.scoreboard = code; break; }
    settings.layoutFix = false; saveSettings("binds");
  }
}).catch(() => {});
const NAMES = {
  Space: "Espace", ShiftLeft: "Maj G", ShiftRight: "Maj D", ControlLeft: "Ctrl G", ControlRight: "Ctrl D",
  AltLeft: "Alt", AltRight: "Alt Gr", Tab: "Tab", CapsLock: "Verr Maj", Enter: "Entrée", Backspace: "Retour",
  Mouse0: "Clic gauche", Mouse1: "Clic molette", Mouse2: "Clic droit", Mouse3: "Souris 4", Mouse4: "Souris 5",
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
};
export function keyLabel(code) {
  if (!code) return "—";
  if (NAMES[code]) return NAMES[code];
  const fromLayout = layoutMap?.get(code);
  if (fromLayout) return fromLayout.toUpperCase();
  return code.replace(/^Key|^Digit/, "");
}
