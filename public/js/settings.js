// Paramètres joueur (sauvegardés dans le navigateur)
import { isDesktop } from "./platform.js";
const KEY = "proto.settings.v1";

export const ACTIONS = [
  ["forward", "Avancer"], ["back", "Reculer"], ["left", "Gauche"], ["right", "Droite"],
  ["jump", "Sauter / Escalader"], ["sprint", "Sprint"], ["crouch", "S'accroupir"], ["aim", "Viser (zoom)"],
  ["attack", "Frapper / Tirer / Utiliser"], ["reload", "Recharger"],
  ["slot1", "Emplacement 1"], ["slot2", "Emplacement 2"], ["slot3", "Emplacement 3"], ["slot4", "Emplacement 4"], ["slot5", "Emplacement 5"],
  ["inventory", "Inventaire détaillé"], ["interact", "Ramasser / remplacer"], ["drop", "Lâcher l'objet en main"], ["throw", "Lancer (couteau, poêle, grenade)"],
  ["zoom", "Zoom ×1,5 du sniper (en visée)"], ["heal", "Se soigner (direct)"], ["scoreboard", "Tableau des scores (maintenir)"], ["emote", "Roue d'emotes"], ["hostage", "Saisir / relâcher un passant"],
  ["jetpack", "Jetpack (propulsion)"], ["skate", "Skate (monter / descendre)"], ["leanLeft", "Se pencher à gauche (peek)"], ["leanRight", "Se pencher à droite (peek)"], ["worldMap", "Carte"], ["prone", "Se coucher"], ["cover", "S'adosser à un mur"], ["detonate", "Faire exploser le C4 (Décharge)"], ["kick", "Coup de pied"], ["parry", "Parer (quand l'invite apparaît)"], ["inspect", "Inspecter l'arme"], ["freecam", "Caméra libre (spectateur)"], ["caster", "Mode commentateur (spectateur)"],
];

export const DEFAULT_BINDS = {
  forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD",
  jump: "Space", sprint: "ShiftLeft", crouch: "ControlLeft", aim: "Mouse2", attack: "Mouse0", emote: "KeyB", hostage: "KeyL",
  reload: "KeyR", slot1: "Digit1", slot2: "Digit2", slot3: "Digit3", slot4: "Digit4", slot5: "Digit5", heal: "KeyH", interact: "KeyE",
  inventory: "Tab", scoreboard: "KeyM", drop: "KeyG", throw: "KeyQ", zoom: "Mouse1", jetpack: "KeyX", leanLeft: "KeyZ", leanRight: "KeyC", worldMap: "KeyN", prone: "KeyV", cover: "KeyF", detonate: "KeyT", kick: "KeyY", parry: "KeyF", freecam: "KeyV", caster: "KeyH", inspect: "KeyI", skate: "KeyK",
};

// pixelRatio : 1 = résolution de l'écran (au-delà ça coûte très cher en FPS)
export const QUALITY = {
  low:    { label: "Basse",   shadows: 0,    pixelRatio: 0.75, aa: false },
  medium: { label: "Moyenne", shadows: 1024, pixelRatio: 1,    aa: false },
  high:   { label: "Haute",   shadows: 2048, pixelRatio: 1,    aa: true },
  ultra:  { label: "Ultra",   shadows: 2048, pixelRatio: 1.5,  aa: true },
};
// Réglages graphiques détaillés : chacun a son niveau, le préréglage les met tous au même niveau
export const LEVELS = [["low", "Basse"], ["medium", "Moyenne"], ["high", "Haute"], ["ultra", "Ultra"]];
export const GFX = {
  shadows:    { label: "Qualité des ombres", note: "taille de la carte d'ombres", off: true, v: { low: 512, medium: 1024, high: 2048, ultra: 4096 } },
  shadowDist: { label: "Distance des ombres", v: { low: 16, medium: 22, high: 28, ultra: 42 } },
  shadowRate: { label: "Fréquence des ombres en partie", note: "30 Hz, 60 Hz, adaptative ou chaque image", v: { low: 30, medium: 60, high: 0, ultra: -1 } },
  view:       { label: "Distance d'affichage", note: "brouillard et décor lointain", v: { low: 0.6, medium: 0.8, high: 1, ultra: 1.35 } },
  res:        { label: "Netteté (résolution max.)", note: "Ultra : au-delà de la résolution de l'écran", v: { low: 0.75, medium: 0.9, high: 1, ultra: 1.5 } },
  textures:   { label: "Textures des skins", note: "128 à 1 024 px, au prochain chargement", v: { low: 128, medium: 256, high: 512, ultra: 1024 } },
  sky:        { label: "Netteté du ciel", note: "prochaine partie", v: { low: 64, medium: 128, high: 256, ultra: 512 } },
  fxScale:    { label: "Définition des ombres de contact et reflets", note: "avec les effets avancés", v: { low: .25, medium: .375, high: .5, ultra: 1 } },
  effects:    { label: "Effets et particules", v: { low: 0, medium: 1, high: 1, ultra: 1 } },
  detail:     { label: "Détails du décor", note: "décor hors carte (prochaine partie)", v: { low: 0, medium: 1, high: 1, ultra: 1 } },
  anims:      { label: "Animations lointaines", note: "joueurs et ragdolls loin de toi", v: { low: 0, medium: 0, high: 1, ultra: 1 } },
};
export function levelFor(v, k) {
  if (!v.perfMode) return v.gfx?.[k] || v.quality || "high";
  if (k === "shadows") return "off";
  return k === "textures" && !v.ultraPerf ? "medium" : "low";
}
export const gfxLevel = k => levelFor(settings, k);
export function valueFor(v, k) {
  const level = levelFor(v, k);
  return level === "off" ? 0 : GFX[k].v[level] ?? GFX[k].v.high;
}
export const gfx = k => valueFor(settings, k);
export function renderRatio(v, width, height, dpr) {
  const res = v.perfMode ? .6 : valueFor(v, "res");
  const ratio = (res > 1 ? res : Math.min(dpr, res)) * (v.renderScale ?? 100) / 100;
  return v.perfMode && v.ultraPerf ? Math.min(ratio, 960 / width, 540 / height) : ratio;
}
export const advanced = v => !v.perfMode && !!v.fxOn;
export const postActive = v => advanced(v) && (v.fxFlare !== false || v.fxRays !== false ||
  [v.fxAo, v.fxShadows, v.fxBloom, v.fxRefl].some(x => x !== "off"));
export const FPS_CAPS = [60, 120, 144, 180, 240, 360, 0]; // 0 = illimité

const DEFAULTS = {
  fullscreen: isDesktop, quality: "high", renderScale: 100, fov: 75, sensitivity: 50, aimSensitivity: 60, scopeSensitivity: 45, sprintMode: "hold", crouchMode: "hold", showFps: false, fpsRefresh: 500, showLow: false, showPing: false, showFrameTime: false, cameraShake: 100, fpsCap: 0, vsync: true,
  gfx: null, // niveaux détaillés (null = suivent le préréglage)
  perfMode: false, ultraPerf: false, muteUnfocused: true, heartbeat: true, dynRes: true, soundViz: false, hrtf: false, acoustics: true, announcer: true, jingles: true, carAlarms: true, mapEvents: true, chat: true,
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
