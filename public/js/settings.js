// Paramètres joueur (sauvegardés dans le navigateur)
import { isDesktop } from "./platform.js";
const KEY = "proto.settings.v1";

/** Préférences d'inventaire envoyées au serveur : emplacements réservés et ramassage automatique. */
export const invPrefs = () => ({ ...(settings.slotPrefs || {}), auto: settings.autoPick !== false });

export const ACTIONS = [
  ["forward", "Avancer"], ["back", "Reculer"], ["left", "Gauche"], ["right", "Droite"],
  ["jump", "Sauter / Escalader"], ["sprint", "Sprint"], ["crouch", "S'accroupir"], ["aim", "Viser (zoom)"],
  ["attack", "Frapper / Tirer / Utiliser"], ["reload", "Recharger"],
  ["slot1", "Emplacement 1"], ["slot2", "Emplacement 2"], ["slot3", "Emplacement 3"], ["slot4", "Emplacement 4"], ["slot5", "Emplacement 5"],
  ["inventory", "Inventaire détaillé"], ["interact", "Ramasser / remplacer"], ["autoPick", "Ramassage automatique : activer / couper"], ["drop", "Lâcher l'objet en main"], ["throw", "Lancer (couteau, poêle, grenade)"],
  ["zoom", "Zoom ×1,5 du sniper (en visée)"], ["heal", "Se soigner (direct)"], ["scoreboard", "Tableau des scores (maintenir)"], ["emote", "Roue d'emotes"], ["hostage", "Saisir / relâcher un passant"],
  ["jetpack", "Jetpack (propulsion)"], ["skate", "Skate (monter / descendre)"], ["leanLeft", "Se pencher à gauche (peek)"], ["leanRight", "Se pencher à droite (peek)"], ["worldMap", "Carte"], ["prone", "Se coucher"], ["cover", "S'adosser à un mur"], ["detonate", "Faire exploser le C4 (Décharge)"], ["kick", "Coup de pied"], ["parry", "Parer (quand l'invite apparaît)"], ["inspect", "Inspecter l'arme"], ["freecam", "Caméra libre (spectateur)"], ["caster", "Mode commentateur (spectateur)"],
];

export const DEFAULT_BINDS = {
  forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD",
  jump: "Space", sprint: "ShiftLeft", crouch: "ControlLeft", aim: "Mouse2", attack: "Mouse0", emote: "KeyB", hostage: "KeyL",
  reload: "KeyR", slot1: "Digit1", slot2: "Digit2", slot3: "Digit3", slot4: "Digit4", slot5: "Digit5", heal: "KeyH", interact: "KeyE",
  inventory: "Tab", scoreboard: "KeyM", drop: "KeyG", throw: "KeyQ", zoom: "Mouse1", jetpack: "KeyX", leanLeft: "KeyZ", leanRight: "KeyC", worldMap: "KeyN", prone: "KeyV", cover: "KeyF", detonate: "KeyT", kick: "KeyY", parry: "KeyF", freecam: "KeyV", caster: "KeyH", inspect: "KeyI", skate: "KeyK", autoPick: "KeyU",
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
// cost : réglage qui pèse vraiment sur la carte graphique (mesuré, tout au maximum) : l'écran des réglages l'étiquette « coûteux »
export const GFX = {
  shadows:    { label: "Qualité des ombres", note: "taille de la carte d'ombres", off: true, v: { low: 512, medium: 1024, high: 2048, ultra: 4096 } },
  shadowDist: { label: "Distance des ombres", v: { low: 16, medium: 22, high: 28, ultra: 42 } },
  shadowRate: { label: "Fréquence des ombres en partie", note: "30 Hz, 60 Hz, adaptative ou chaque image", v: { low: 30, medium: 60, high: 0, ultra: -1 } },
  view:       { label: "Distance d'affichage", note: "brouillard et décor lointain", v: { low: 0.6, medium: 0.8, high: 1, ultra: 1.35 } },
  res:        { label: "Netteté (résolution max.)", note: "Ultra : au-delà de la résolution de l'écran", cost: true, v: { low: 0.75, medium: 0.9, high: 1, ultra: 1.5 } },
  textures:   { label: "Textures", note: "décor et personnages ; couleurs unies : aucun motif, moins de travail", off: "Couleurs unies", v: { low: 128, medium: 256, high: 512, ultra: 1024 } },
  sky:        { label: "Netteté du ciel", v: { low: 64, medium: 128, high: 256, ultra: 512 } },
  fxScale:    { label: "Définition des ombres de contact et reflets", note: "avec les effets avancés", cost: true, v: { low: .25, medium: .375, high: .5, ultra: 1 } },
  effects:    { label: "Effets et particules", note: "désactivés : plus de fumée, étincelles, sang ni débris (les fumigènes, le feu et les tirs restent visibles)", off: "Désactivés", v: { low: 0, medium: 1, high: 1, ultra: 1 } },
  detail:     { label: "Détails du décor", note: "décor hors carte, papiers et feuilles", v: { low: 0, medium: 1, high: 1, ultra: 1 } },
  anims:      { label: "Animations lointaines", note: "joueurs et ragdolls loin de toi", v: { low: 0, medium: 0, high: 1, ultra: 1 } },
};
export function levelFor(v, k) {
  if (!v.perfMode) return v.gfx?.[k] || v.quality || "high";
  if (k === "shadows") return "off";
  if (k === "effects" && v.gfx?.effects === "off") return "off"; // seul niveau encore plus léger que le mode performance
  if (k === "textures") return v.ultraPerf ? "off" : "medium";
  return "low";
}
export const ultraOn = v => !!(v.perfMode && v.ultraPerf);
// ---------- Anticrénelage : une méthode, une intensité par méthode ----------
export const AA = {
  off:  { label: "Désactivé", note: "bords en escalier, aucun coût" },
  fxaa: { label: "FXAA", note: "adoucit l'image finie : presque gratuit, un peu flou", def: "medium", lv: { low: "Léger", medium: "Normal", high: "Fort" } },
  smaa: { label: "SMAA", note: "repère les bords et les lisse : plus net que le FXAA, léger", def: "medium", lv: { low: "Léger", medium: "Normal", high: "Fort" } },
  msaa: { label: "MSAA", note: "plusieurs mesures par pixel sur les contours : le plus propre en mouvement", def: "x4", lv: { x2: "×2", x4: "×4", x8: "×8" } },
  fsr:  { label: "FSR 1", note: "calcule une image plus petite, l'agrandit et l'affine : plus de FPS", def: "quality", lv: { performance: "Performance", balanced: "Équilibré", quality: "Qualité", ultra: "Ultra qualité" } },
  ssaa: { label: "SSAA", note: "calcule une image plus grande que l'écran : le plus beau, très lourd", def: "x15", lv: { x125: "×1,25", x15: "×1,5", x175: "×1,75" } },
};
const FSR_SCALE = { performance: 1 / 2, balanced: 1 / 1.7, quality: 1 / 1.5, ultra: 1 / 1.3 }, SSAA_SCALE = { x125: 1.25, x15: 1.5, x175: 1.75 };
const oldAa = v => (v.aa ?? !!(QUALITY[v.quality] || QUALITY.high).aa) ? "msaa" : "off"; // ancien interrupteur
/** Méthode et intensité en vigueur. Les modes performance ont leur propre choix (désactivé au départ, comme avant). */
export function aaOf(v) {
  let mode = v.perfMode ? v.aaPerf || "off" : v.aaMode || oldAa(v); if (!AA[mode]) mode = "off";
  const level = AA[mode].lv ? (AA[mode].lv[v.aaLevel?.[mode]] ? v.aaLevel[mode] : AA[mode].def) : "";
  return { mode, level, samples: mode === "msaa" ? Number(level.slice(1)) : 0 };
}
/** Méthode conseillée pour ces réglages, avec la raison. */
export function aaAdvice(v) {
  if (v.perfMode) return ["fsr", "en mode performance : bords et détails bien plus nets pour un coût faible"];
  if (advanced(v)) return ["smaa", "avec les effets avancés : le MSAA y coûte beaucoup de mémoire"];
  if (v.quality === "low" || v.quality === "medium") return ["fxaa", "en qualité " + QUALITY[v.quality].label.toLowerCase() + " : presque gratuit"];
  return ["msaa", "en qualité " + (QUALITY[v.quality] || QUALITY.high).label.toLowerCase() + " : bords propres sans flou (×4)"];
}
export const gfxLevel = k => levelFor(settings, k);
export function valueFor(v, k) {
  const level = levelFor(v, k);
  return level === "off" ? 0 : GFX[k].v[level] ?? GFX[k].v.high;
}
export const gfx = k => valueFor(settings, k);
/** Résolutions du jeu (lignes) : la fenêtre ne change pas, l'image calculée est étirée dessus en gardant ses proportions. */
export const RESOLUTIONS = [[720, "720p"], [900, "900p"], [1080, "1080p"], [1260, "1260p"], [1440, "2K"]];
export function renderRatio(v, width, height, dpr) {
  // Résolution choisie : exactement celle-là, quelle que soit la qualité. Les modes performance ne la dépassent pas non plus.
  if (v.resolution) {
    const ratio = v.resolution / height * (v.renderScale ?? 100) / 100 * (1 + 1e-9);
    if (!v.perfMode) return ratio;
    const perf = Math.min(ratio, Math.min(dpr, .6) * (v.renderScale ?? 100) / 100);
    return v.ultraPerf ? Math.min(perf, 960 / width, 540 / height) : perf;
  }
  const res = v.perfMode ? .6 : valueFor(v, "res");
  const ratio = (res > 1 ? res : Math.min(dpr, res)) * (v.renderScale ?? 100) / 100;
  return v.perfMode && v.ultraPerf ? Math.min(ratio, 960 / width, 540 / height) : ratio;
}
/** Tailles liées à l'anticrénelage : out = canevas, scene = part de cette taille réellement calculée en 3D (FSR). */
export function aaRatios(v, width, height, dpr) {
  const base = renderRatio(v, width, height, dpr), { mode, level } = aaOf(v);
  if (mode === "ssaa") return { out: base * SSAA_SCALE[level], scene: 1 };
  if (mode !== "fsr") return { out: base, scene: 1 };
  if (!v.perfMode) return { out: base, scene: FSR_SCALE[level] };
  const out = Math.min(dpr, 1); return { out, scene: Math.min(base, out * FSR_SCALE[level]) / out }; // jamais plus lourd que sans FSR côté 3D
}
export const advanced = v => !v.perfMode && !!v.fxOn && !globalThis.prototypeContent?.absent("effects");
/** HDR compact (deux fois moins de mémoire) : choix du joueur, sinon automatique sauf en qualité Ultra. */
export const compactOn = v => v.fxCompact ?? v.quality !== "ultra";
export const postActive = v => advanced(v) && (v.fxFlare !== false || v.fxRays !== false ||
  [v.fxAo, v.fxShadows, v.fxBloom, v.fxRefl].some(x => x !== "off"));
export const FPS_CAPS = [60, 120, 144, 180, 240, 360, 0]; // 0 = illimité

const DEFAULTS = {
  fullscreen: isDesktop, quality: "high", renderScale: 100, fov: 75, sensitivity: 50, aimSensitivity: 60, scopeSensitivity: 45, sprintMode: "hold", crouchMode: "hold", showFps: false, fpsRefresh: 500, showLow: false, showPing: false, showFrameTime: false, cameraShake: 100, fpsCap: 0, vsync: true,
  gfx: null, // niveaux détaillés (null = suivent le préréglage)
  aaMode: null, aaPerf: "off", aaLevel: {}, // anticrénelage : voir AA
  perfMode: false, ultraPerf: false, muteUnfocused: true, heartbeat: true, resolution: null, dynRes: true, dynLevel: "medium", soundViz: false, hrtf: false, acoustics: true, announcer: true, jingles: true, carAlarms: true, mapEvents: true, chat: true,
  volMaster: 80, volSfx: 80, volMusic: 50, lobbyMusic: true, lobbyTrack: "candy",
  binds: { ...DEFAULT_BINDS },
  autoPick: true, // prendre armes, soins et grenades en marchant dessus
  slotPrefs: {}, // catégorie d'arme -> emplacement réservé (0..4)
  pg: { map: "conteneur", nearNames: true, startPistol: true, loseInv: true, weapons: null }, // options du Playground (weapons null = toutes)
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
/** Touches de départ pour ce clavier : en AZERTY, la touche « M » n'est pas au même endroit qu'en QWERTY. */
export function defaultBinds(map = layoutMap) {
  const binds = { ...DEFAULT_BINDS };
  if (map && map.get("KeyM") !== "m") for (const [code, ch] of map) if (ch === "m") { binds.scoreboard = code; break; }
  return binds;
}
navigator.keyboard?.getLayoutMap?.().then(m => {
  layoutMap = m;
  if ((settings.layoutFix || !localStorage.getItem(KEY)) && settings.binds.scoreboard === "KeyM" && m.get("KeyM") !== "m") {
    settings.binds.scoreboard = defaultBinds(m).scoreboard;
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
