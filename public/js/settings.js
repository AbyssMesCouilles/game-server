// Paramètres joueur (sauvegardés dans le navigateur)
import { isDesktop } from "./platform.js";
const KEY = "proto.settings.v1";

export const ACTIONS = [
  ["forward", "Avancer"], ["back", "Reculer"], ["left", "Gauche"], ["right", "Droite"],
  ["jump", "Sauter / Escalader"], ["sprint", "Sprint"], ["crouch", "S'accroupir"], ["aim", "Viser (zoom)"],
  ["attack", "Frapper / Tirer / Utiliser"], ["reload", "Recharger"], ["slot1", "Inventaire 1 : Poings"], ["slot2", "Inventaire 2 : Pistolet"],
  ["slot3", "Inventaire 3 : Arme principale"], ["slot4", "Inventaire 4 : Bandage"], ["slot5", "Inventaire 5 : Kit de soin"],
  ["heal", "Se soigner (direct)"], ["interact", "Interagir (remplacer l'arme au sol)"], ["scoreboard", "Tableau des scores (maintenir)"], ["emote", "Roue d'emotes"],
];

export const DEFAULT_BINDS = {
  forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD",
  jump: "Space", sprint: "ShiftLeft", crouch: "ControlLeft", aim: "Mouse2", attack: "Mouse0", emote: "KeyB",
  reload: "KeyR", slot1: "Digit1", slot2: "Digit2", slot3: "Digit3", slot4: "Digit4", slot5: "Digit5", heal: "KeyH", interact: "KeyE", scoreboard: "Tab",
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
  fullscreen: isDesktop, quality: "high", renderScale: 100, fov: 75, sensitivity: 50, aimSensitivity: 60, sprintMode: "hold", crouchMode: "hold", showFps: false, showPing: false, showFrameTime: false, cameraShake: 100, fpsCap: 0, vsync: true,
  volMaster: 80, volSfx: 80, volMusic: 50,
  binds: { ...DEFAULT_BINDS },
};

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { ...DEFAULTS, ...s, binds: { ...DEFAULT_BINDS, ...(s.binds || {}) } };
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
navigator.keyboard?.getLayoutMap?.().then(m => { layoutMap = m; }).catch(() => {});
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
