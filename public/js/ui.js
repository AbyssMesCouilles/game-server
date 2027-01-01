// Éléments d'interface : toasts, paramètres, liste d'amis.
import { esc } from "./html.js";
import { DYN } from "./dynres.js";
import { settings, saveSettings, ACTIONS, defaultBinds, onSettingsChange, QUALITY, FPS_CAPS, keyLabel, GFX, LEVELS, levelFor as lvlOf, AA, aaOf, aaAdvice, compactOn, aaRatios, renderRatio, RESOLUTIONS } from "./settings.js";
import S from "../../shared/stats.js";
import { isDesktop, gpu, GPU_APIS } from "./platform.js";
import { audio } from "./audio.js";
import { gfxSideHtml, refreshGpuInfo, gpuClock } from "./gfxpanel.js";

const $ = id => document.getElementById(id);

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
export function openSettings(tab) {
  if (setQuery) { setQuery = ""; $("setSearch").value = ""; }
  $("settings").classList.remove("hidden"); renderSettings(); audio.play("open");
  if (!tab || tab === "graphics") { gpuClock.on = true; refreshGpuInfo().then(renderGfxSide); }
  if (tab) $("settings").querySelector(`[data-stab="${tab}"]`)?.click();
}
export function closeSettings() {
  stopListening(); $("settings").classList.add("hidden"); audio.play("close"); gpuClock.on = false;
  if (draft) { draft = null; toast("Modifications graphiques non appliquées : annulées.", "info", { timeout: 3000 }); }
}

// ---------- Graphismes : modifications en attente jusqu'au bouton Appliquer ----------
let draft = null;
const gfxView = () => draft ? { ...settings, ...draft } : settings;

const gfxVisible = () => settingsOpen() && !$("stab-graphics").classList.contains("hidden");
function stage(k, v) {
  draft ||= {}; draft[k] = v;
  if (JSON.stringify(settings[k] ?? null) === JSON.stringify(v ?? null)) delete draft[k];
  if (!Object.keys(draft).length) draft = null;
}
/** Fenêtre de droite (carte graphique, mémoire vidéo avant / après, temps GPU). */
function renderGfxSide() { const el = $("gfxSide"); if (el) el.innerHTML = gfxSideHtml(settings, gfxView()); }
function gfxClick(t) {
  const G = gfxView(), p = t.parentElement;
  if (t.id === "gfxApply") {
    if (!draft) return true;
    const keys = Object.keys(draft); Object.assign(settings, draft); draft = null;
    for (const k of keys) saveSettings(k); // tout est déjà en place : chaque notification applique l'état final
    setTimeout(renderGfxSide, 250); // les réglages prennent effet à l'image suivante
    renderSettings(); audio.play("click"); toast("Paramètres graphiques appliqués.", "info", { timeout: 2500 }); return true;
  }
  if (t.id === "gfxCancel") { draft = null; renderSettings(); audio.play("back"); return true; }
  if (p?.dataset.gfx) {
    const g = { ...(G.gfx || {}), [p.dataset.gfx]: t.dataset.v }; if (G.perfMode && t.dataset.v !== "off") delete g[p.dataset.gfx]; // mode performance : retour à son niveau normal
    stage("gfx", Object.keys(g).length ? g : null);
  }
  else if (p?.dataset.aa === "mode") stage(G.perfMode ? "aaPerf" : "aaMode", t.dataset.v);
  else if (p?.dataset.aa) stage("aaLevel", { ...(G.aaLevel || {}), [p.dataset.aa]: t.dataset.v });
  else if (p?.dataset.key === "quality") { stage("quality", t.dataset.v); stage("gfx", null); }
  else if (p?.classList.contains("seg")) { const k = p.dataset.key; stage(k, ["fpsCap", "lobbyFps", "resolution"].includes(k) ? Number(t.dataset.v) : t.dataset.v); }
  else if (t.classList.contains("toggle")) { const k = t.dataset.key;
    if (k === "ultraPerf" && !G.ultraPerf) stage("perfMode", true);
    if (k === "perfMode" && G.perfMode) stage("ultraPerf", false);
    stage(k, k === "fxCompact" ? !compactOn(G) : ["dynRes", "sunFlare", "fxFlare", "fxRays", "fxDetail"].includes(k) ? (k === "fxDetail" ? !G[k] : G[k] === false) : !G[k]); }
  else return false;
  renderSettings(); audio.play("click"); return true;
}
export const settingsOpen = () => !$("settings").classList.contains("hidden");

let cpuInfo = null;
const cpuText = () => !cpuInfo ? "détection…" : cpuInfo.mode === "x3d" ? `Ryzen X3D : ${cpuInfo.chosen} cœurs du CCD avec le cache 3D (sur ${cpuInfo.logical})` : cpuInfo.mode === "hybrid" ? `Intel hybride : ${cpuInfo.chosen} cœurs performance (sur ${cpuInfo.logical})` : cpuInfo.choice ? `Tous les cœurs (${cpuInfo.logical}) : choix coupé dans le launcher` : cpuInfo.logical ? `Tous les cœurs (${cpuInfo.logical}) : déjà tous identiques` : "—";
function slider(key, label, min, max, unit = "", v = settings) {
  return `<div class="set-row"><label>${label}</label><div class="ctrl"><input type="range" min="${min}" max="${max}" value="${v[key]}" data-key="${key}"><span class="val">${v[key]}${unit}</span></div></div>`;
}
/** Anticrénelage : méthode, intensité de cette méthode, et celle conseillée (★) pour les réglages affichés. */
function aaRows(G) {
  if (gpu.api === "WebGPU" || gpu.launcher?.api === "webgpu") return `<div class="set-row"><label>Anticrénelage <span class="note">moteur WebGPU : MSAA ×4 seulement ; les autres méthodes demandent le moteur WebGL</span></label><div class="seg small" data-aa="mode">${["off", "msaa"].map(m => `<button data-v="${m}" class="${(aaOf(G).mode === "msaa") === (m === "msaa") ? "on" : ""}">${AA[m].label}</button>`).join("")}</div></div>`;
  const { mode, level } = aaOf(G), [best, why] = aaAdvice(G), A = AA[mode];
  return `<div class="set-row"><label>Anticrénelage (bords lisses) <span class="note">${A.label} : ${A.note}<br>★ Conseillé : ${AA[best].label}, ${why}</span></label><div class="seg small" data-aa="mode">${Object.entries(AA).map(([m, a]) => `<button data-v="${m}" class="${mode === m ? "on" : ""}">${a.label}${m === best ? " ★" : ""}</button>`).join("")}</div></div>` +
    (A.lv ? `<div class="set-row"><label>Intensité (${A.label})</label><div class="seg small" data-aa="${mode}">${Object.entries(A.lv).map(([l, n]) => `<button data-v="${l}" class="${level === l ? "on" : ""}">${n}</button>`).join("")}</div></div>` : "");
}
const COST = '<b class="cost-tag">coûteux</b> '; // réglages mesurés comme chers pour la carte graphique
function renderSettings() {
  const keepScroll = [...document.querySelectorAll("#settings .stab-view")].map(v => [v.id, v.scrollTop]);
  const G = gfxView();
  const tog = (key, label, note = "", on = !!G[key]) => `<div class="set-row"><label>${label}${note ? ` <span class="note">${note}</span>` : ""}</label><button class="toggle ${on ? "on" : ""}" data-key="${key}"></button></div>`;
  const sec = t => `<h4 class="set-title">${t}</h4>`;
  const fxSeg = (key, label, note, opts, def = "high") => `<div class="set-row"><label>${label} <span class="note">${note}</span></label><div class="seg small" data-key="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${(G[key] || def) === v ? "on" : ""}">${l}</button>`).join("")}</div></div>`;
  const custom = G.gfx && Object.keys(GFX).some(k => G.gfx[k] && G.gfx[k] !== G.quality);
  // résolution réellement calculée avec ces réglages (la fenêtre ne change jamais de taille)
  const RR = aaRatios(G, innerWidth, innerHeight, devicePixelRatio), k3 = RR.out * RR.scene, native = Math.round(innerHeight * devicePixelRatio), lines = Math.round(innerHeight * renderRatio({ ...G, renderScale: 100 }, innerWidth, innerHeight, devicePixelRatio));
  const wanted = G.resolution || lines, resNote = `image calculée en ${Math.floor(innerWidth * k3)} × ${Math.floor(innerHeight * k3)}${G.perfMode ? " (limitée par le mode performance)" : G.resolution > native ? ", plus que ton écran : très lourd" : ""}. La fenêtre garde sa taille`;
  const resList = RESOLUTIONS.some(r => r[0] === native) ? RESOLUTIONS : [...RESOLUTIONS, [native, "Écran"]];
  $("stab-graphics").innerHTML = `<div class="gfx-layout"><div id="gfxList" class="gfx-list">` + sec("Résolution") +
    `<div class="set-row"><label>Résolution du jeu <span class="note">${resNote}</span></label><div class="seg" data-key="resolution">${resList.map(([v, l]) => `<button data-v="${v}" class="${wanted === v ? "on" : ""}">${l}</button>`).join("")}</div></div>` +
    tog("dynRes", "Résolution dynamique", "baisse un peu la résolution quand les FPS chutent", G.dynRes !== false) +
    (G.dynRes !== false ? fxSeg("dynLevel", "Agressivité de la résolution dynamique", (d => `sous ${d.fps} FPS pendant ${String(d.wait / 1000).replace(".", ",")} s, jusqu'à ${Math.round(d.min * 100)} % de la résolution`)(DYN[G.dynLevel] || DYN.medium), Object.entries(DYN).map(([k, d]) => [k, d.label]), "medium") : "") +
    sec("Préréglage") +
    `<div class="set-row"><label>Qualité générale <span class="note">${G.perfMode ? "le mode performance passe tout au minimum" : custom ? "personnalisée : un réglage ci-dessous diffère" : "règle tout d'un coup"}</span></label><div class="seg" data-key="quality">${Object.entries(QUALITY).map(([k, q]) => `<button data-v="${k}" class="${G.quality === k && !custom ? "on" : ""}">${q.label}</button>`).join("")}${custom ? `<button class="on" disabled>Perso</button>` : ""}</div></div>` +
    tog("perfMode", "Mode performance", "petits PC : moins d'effets, même visibilité") +
    tog("ultraPerf", "Ultra performance", "3D limitée à 960 × 540, couleurs unies, explosions minimales, ni débris ni papiers, animations moins fluides", G.perfMode && G.ultraPerf) +
    sec("Affichage") +
    slider("renderScale", "Échelle de rendu (% de la résolution)", 50, 100, "%", G) +
    `<div class="set-row"><label>FPS dans le lobby <span class="note">menus : moins d'images = moins de chauffe</span></label><div class="seg" data-key="lobbyFps">${[[30, "30"], [60, "60"], [0, "Illimité"]].map(([v, l]) => `<button data-v="${v}" class="${(G.lobbyFps ?? 60) === v ? "on" : ""}">${l}</button>`).join("")}</div></div>` +
    `<div class="set-row"><label>Limite de FPS <span class="note">en partie</span></label><div class="seg" data-key="fpsCap">${FPS_CAPS.map(v => `<button data-v="${v}" class="${G.fpsCap === v ? "on" : ""}">${v || "∞"}</button>`).join("")}</div></div>` +
    `<div class="set-row"><label>Synchro verticale (VSync)${isDesktop ? "" : '<span class="note">version PC uniquement</span>'}</label>${isDesktop
      ? `<button class="toggle ${G.vsync ? "on" : ""}" data-key="vsync"></button>` : '<span class="muted">Imposée par le navigateur</span>'}</div>` +
    // moteur graphique : choix du lanceur PC (au prochain lancement) ; ailleurs, celui du navigateur est affiché
    `<div class="set-row"><label>Moteur graphique <span class="note">${gpu.launcher ? `au prochain lancement · actuel : ${gpu.api || "?"}${gpu.launcher.api === "webgpu" ? " · WebGL si un effet est incompatible" : ""}<br>DirectX 11 : le plus régulier. DirectX 12 : des à-coups restent avec tous les effets au maximum.` : isDesktop ? "nouveau lanceur requis" : "version PC uniquement"}</span></label>${gpu.launcher
      ? `<div class="seg small" data-key="gfxApi">${GPU_APIS.map(([v, l]) => `<button data-v="${v}" class="${(gpu.launcher.api || "auto") === v ? "on" : ""}">${l}</button>`).join("")}</div>`
      : `<span class="muted">${gpu.api || "WebGL 2"}</span>`}</div>` +
    aaRows(G) +
    `<div class="set-row"><label>Test de performance <span class="note">parcours automatique de 30 s qui note ton PC et propose le meilleur réglage</span></label><button class="btn small" id="benchStart">Lancer le test</button></div>` +
    tog("lowLat", "Faible latence", "quand la carte graphique est à fond : elle ne prend jamais d'avance, la souris répond plus vite (quelques FPS en moins)", !!G.lowLat) +
    tog("sunFlare", "Reflet du soleil", G.perfMode ? "coupé en mode performance" : "éclat et taches de bokeh quand tu regardes le soleil", G.sunFlare !== false && !G.perfMode) +
    `<h4 class="set-title">Qualité détaillée <span class="set-title-note">« coûteux » : pèse vraiment sur les FPS ; les autres réglages de cette liste comptent peu</span></h4>` +
    Object.entries(GFX).filter(([k]) => k !== "res" || !G.resolution).map(([k, g]) => `<div class="set-row"><label>${g.label}${g.note || g.cost ? ` <span class="note">${g.cost ? COST : ""}${g.note || ""}</span>` : ""}</label><div class="seg small" data-gfx="${k}">${(g.off ? [["off", g.off === true ? "Désactivé" : g.off], ...LEVELS] : LEVELS).map(([v, l]) => `<button data-v="${v}" class="${lvlOf(G, k) === v ? "on" : ""}" ${G.perfMode && !(k === "effects" && (v === "off" || v === "low")) ? "disabled" : ""}>${l}</button>`).join("")}</div></div>`).join("") +
    // effets avancés (PC puissant) : l'interrupteur débloque leurs réglages
    sec("Effets avancés") + (globalThis.prototypeContent?.absent("effects") ? '<div class="set-row"><label>Effets avancés <span class="note">À installer depuis le lanceur après le téléchargement.</span></label><button class="btn small" data-pc-download="effects">Télécharger</button></div>' : G.perfMode ? '<div class="set-row"><label>En pause en mode performance. Tes réglages sont conservés.</label></div>' : tog("fxOn", "Effets avancés", "PC puissant : relief et lumières plus réalistes, plus lourd")) +
    (!globalThis.prototypeContent?.absent("effects") && G.fxOn && !G.perfMode ? fxSeg("fxAo", "Occlusion ambiante", COST + "ombre de contact : coins, dessous des objets, entre les personnages", [["off", "Désactivée"], ["low", "Basse"], ["medium", "Moyenne"], ["high", "Haute"], ["ultra", "Ultra"]], "medium") +
      tog("fxCompact", "HDR compact", "deux fois moins de mémoire pour les couleurs, dégradés un peu moins précis (automatique sauf en qualité Ultra)", compactOn(G)) +
      fxSeg("fxShadows", "Ombres de contact", "rayons lancés vers le soleil : petits détails, pieds, objets posés", [["off", "Désactivées"], ["low", "Bas"], ["medium", "Moyen"], ["high", "Hautes"], ["ultra", "Ultra"]]) +
      fxSeg("fxRefl", "Sol mouillé et reflets", "cartes de pluie : flaques, ronds de pluie, reflets des lumières", [["off", "Désactivés"], ["low", "Bas"], ["medium", "Moyen"], ["high", "Hauts"], ["ultra", "Ultra"]]) +
      fxSeg("fxBloom", "Halo lumineux", "lumières, néons, explosions", [["off", "Désactivé"], ["low", "Bas"], ["medium", "Moyen"], ["high", "Haut"], ["ultra", "Ultra"]]) +
      tog("fxFlare", "Reflets d'objectif", "lens flare : lumières vives, explosions, soleil", G.fxFlare !== false) +
      tog("fxRays", "Rayons de soleil", "cartes au ciel dégagé, face au soleil", G.fxRays !== false) +
      tog("fxDetail", "Modèles détaillés", "vraies feuilles qui bougent au vent, jantes chromées, vitres réfléchissantes", !!G.fxDetail) : "") +
    `</div><aside id="gfxSide" class="gfx-side"></aside></div>` +
    `<div class="gfx-apply"><span>${draft ? `${Object.keys(draft || {}).length} modification${Object.keys(draft || {}).length > 1 ? "s" : ""} en attente` : "Aucune modification en attente"}</span><button class="btn" id="gfxCancel" ${draft ? "" : "disabled"}>Annuler</button><button class="btn primary" id="gfxApply" ${draft ? "" : "disabled"}>Appliquer</button></div>`;
  $("stab-game").innerHTML = sec("Interface") + tog("uiAnim", "Animations de l'interface", "transitions entre les menus", settings.uiAnim !== false) +
    tog("lobbyOffline", "Afficher les amis hors ligne dans le salon", "en transparent derrière toi ; coupé : plus de FPS dans l'onglet Jouer, ta liste d'amis ne change pas", !!settings.lobbyOffline) +
    tog("chat", "Tchat écrit", "Entrée pour écrire en partie (Maj+Entrée : à ton équipe), et tchat du groupe au salon", settings.chat !== false) +
    sec("Écran") +
    `<div class="set-row"><label>Plein écran <span class="muted">(F11)</span></label><button class="toggle ${settings.fullscreen ? "on" : ""}" data-key="fullscreen"></button></div>` +
    sec("Caméra") +
    slider("fov", "Champ de vision", 60, 100, "°") +
    slider("cameraShake", "Secousses de caméra", 0, 100, "%") +
    slider("sensitivity", "Sensibilité de la souris", 1, 100) +
    slider("aimSensitivity", "Sensibilité en visée (% de la normale)", 10, 150, "%") +
    slider("scopeSensitivity", "Sensibilité avec lunette (% de la normale)", 5, 150, "%") +
    sec("ATH (affichage tête haute)") +
    tog("showFps", "Afficher les FPS") +
    `<div class="set-row"><label>Actualisation du compteur FPS</label><div class="seg small" data-key="fpsRefresh">${[100, 250, 500, 1000, 2000].map(v => `<button data-v="${v}" class="${settings.fpsRefresh === v ? "on" : ""}">${v < 1000 ? v + " ms" : v / 1000 + " s"}</button>`).join("")}</div></div>` +
    tog("showLow", "Afficher le 1 % low", "FPS des 1 % d’images les plus lentes sur les 5 dernières secondes") +
    tog("showPing", "Afficher le ping") + tog("showFrameTime", "Afficher le frame time") +
    (isDesktop ? sec("Processeur") + `<div class="set-row"><label>Cœurs utilisés par le jeu <span class="note">priorité haute, pas de bridage d'économie d'énergie</span></label><span class="muted" id="cpuInfo">${cpuText()}</span></div>` : "");
  if (isDesktop && !cpuInfo) window.__TAURI__?.core?.invoke?.("cpu_info").then(t => { try { cpuInfo = JSON.parse(t); } catch { cpuInfo = {}; } const el = document.getElementById("cpuInfo"); if (el) el.textContent = cpuText(); }).catch(() => {});
  $("stab-audio").innerHTML = sec("Volumes") + slider("volMaster", "Volume général", 0, 100, "%") + slider("volSfx", "Effets sonores", 0, 100, "%") + slider("volMusic", "Musique", 0, 100, "%") +
    sec("Options") + `<div class="set-row"><label>Couper le son quand la fenêtre n'est pas active</label><button class="toggle ${settings.muteUnfocused ? "on" : ""}" data-key="muteUnfocused"></button></div>` +
    `<div class="set-row"><label>Battements de cœur quand la vie est basse</label><button class="toggle ${settings.heartbeat ? "on" : ""}" data-key="heartbeat"></button></div>` +
    `<div class="set-row"><label>Indicateurs de son <span class="note">flèches autour du viseur pour les pas, tirs et explosions proches (jouer sans son, malentendants)</span></label><button class="toggle ${settings.soundViz ? "on" : ""}" data-key="soundViz"></button></div>` +
    sec("Spatialisation") +
    `<div class="set-row"><label>Son 3D au casque <span class="note">les sons viennent aussi de devant, derrière, du dessus (HRTF) — pour un casque, pas des enceintes</span></label><button class="toggle ${settings.hrtf ? "on" : ""}" data-key="hrtf"></button></div>` +
    `<div class="set-row"><label>Acoustique des lieux <span class="note">écho dehors, résonance à l'intérieur (hangars, parkings, centre commercial)</span></label><button class="toggle ${settings.acoustics !== false ? "on" : ""}" data-key="acoustics"></button></div>` +
    sec("Ambiance") +
    `<div class="set-row"><label>Annonceur <span class="note">voix et grandes annonces : premier sang, éliminations multiples, séries, victoire</span></label><button class="toggle ${settings.announcer !== false ? "on" : ""}" data-key="announcer"></button></div>` +
    `<div class="set-row"><label>Jingles de victoire et de défaite</label><button class="toggle ${settings.jingles !== false ? "on" : ""}" data-key="jingles"></button></div>` +
    `<div class="set-row"><label>Alarmes de voitures <span class="note">une balle dans une voiture ou une explosion proche la fait hurler 7 s (2 à la fois au plus)</span></label><button class="toggle ${settings.carAlarms !== false ? "on" : ""}" data-key="carAlarms"></button></div>` +
    `<div class="set-row"><label>Événements de carte <span class="note">avion qui décolle, tunnel du train, météores, sirène, hélicoptère, oiseaux… (sans effet sur le jeu)</span></label><button class="toggle ${settings.mapEvents !== false ? "on" : ""}" data-key="mapEvents"></button></div>`;
  // emplacement réservé par type d'arme : les objets de ce type y vont en priorité, les autres ne le remplissent pas
  const prefs = settings.slotPrefs || {};
  const slotRows = Object.entries(S.DATA.categories).map(([cat, label]) => `<div class="set-row"><label>${label}</label><div class="seg small" data-slotpref="${cat}">` +
    [["-1", "Auto"], ["0", "1"], ["1", "2"], ["2", "3"], ["3", "4"], ["4", "5"]].map(([v, l]) => `<button data-v="${v}" class="${String(prefs[cat] ?? -1) === v ? "on" : ""}">${l}</button>`).join("") + `</div></div>`).join("");
  const mode = (key, label) => `<div class="set-row"><label>${label}</label><div class="seg" data-key="${key}">` +
    [["hold", "Maintenir"], ["toggle", "Appuyer"]].map(([v, l]) => `<button data-v="${v}" class="${settings[key] === v ? "on" : ""}">${l}</button>`).join("") + `</div></div>`;
  $("stab-controls").innerHTML = `<h4 class="set-title">Maintenir ou appuyer</h4>` + mode("sprintMode", "Sprint") + mode("crouchMode", "S'accroupir") +
    `<h4 class="set-title">Touches <span class="set-title-note">clique une touche puis appuie sur la nouvelle</span></h4><div class="keys-grid">` + ACTIONS.map(([a, label]) =>
    `<div class="set-row"><label>${label}</label><button class="keybind" data-bind="${a}">${esc(keyLabel(settings.binds[a]))}</button></div>`).join("") +
    `<div class="set-row"><label>Menu</label><span class="muted">Échap (fixe)</span></div></div>` +
    `<div class="set-foot"><button class="btn small" id="resetBinds">Réinitialiser les touches</button></div>` +
    `<h4 class="set-title">Ramassage</h4><div class="set-row"><label>Ramassage automatique <span class="note">prendre armes, soins et grenades en marchant dessus ; coupé : touche ${esc(keyLabel(settings.binds.interact))}. Se change aussi en partie avec ${esc(keyLabel(settings.binds.autoPick))}. La ferraille se ramasse toujours toute seule</span></label><button class="toggle ${settings.autoPick !== false ? "on" : ""}" data-key="autoPick"></button></div>` +
    `<h4 class="set-title">Emplacements réservés</h4><p class="muted small-note set-intro">Choisis l'emplacement de l'inventaire où va chaque type d'objet. Un emplacement réservé n'est pas rempli par les autres types (ramassage automatique).</p>` + slotRows;
  for (const v of ["graphics", "game", "controls", "audio", "account"]) cardify(v === "graphics" ? $("gfxList") : $("stab-" + v));
  renderGfxSide(); applySearch();
  if (keepScroll) for (const [id, y] of keepScroll) { const el = $(id); if (el) el.scrollTop = y; } // la page ne remonte plus en haut à chaque clic
}

// ---------- Recherche dans les paramètres : filtre les réglages de tous les onglets (accents et majuscules ignorés) ----------
let setQuery = "";
const fold = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function applySearch() {
  const root = $("settings"), q = fold(setQuery.trim()), views = [...root.querySelectorAll(".stab-view")];
  root.classList.toggle("searching", !!q);
  if (!q) {
    for (const r of root.querySelectorAll(".s-hide")) r.classList.remove("s-hide");
    const act = root.querySelector(".stab.active")?.dataset.stab || "graphics"; views.forEach(v => v.classList.toggle("hidden", v.id !== "stab-" + act));
    $("setNoMatch").classList.add("hidden"); return;
  }
  const words = q.split(/\s+/).filter(Boolean); let total = 0;
  for (const v of views) {
    let n = 0;
    for (const r of v.querySelectorAll(".set-row")) { const t = fold(r.textContent + " " + (r.querySelector("[data-bind]")?.dataset.bind || "")), hit = words.every(w => t.includes(w)); r.classList.toggle("s-hide", !hit); if (hit) n++; }
    for (const c of v.querySelectorAll(".set-card")) c.classList.toggle("s-hide", !c.querySelector(".set-row:not(.s-hide)"));
    v.classList.toggle("hidden", !n); total += n;
  }
  $("setNoMatch").classList.toggle("hidden", total > 0);
}
/** Regroupe chaque section (titre + réglages qui suivent) dans une carte : plus lisible. */
function cardify(view) {
  if (!view) return; const kids = [...view.children]; if (!kids.some(k => k.classList.contains("set-title"))) return;
  const frag = document.createDocumentFragment(); let card = null;
  for (const k of kids) { if (k.classList.contains("set-title")) { card = document.createElement("section"); card.className = "set-card"; frag.appendChild(card); } (card || frag).appendChild(k); }
  view.replaceChildren(frag);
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
    key: e => { e.preventDefault(); e.stopPropagation(); if (e.code === "Escape") return stopListening(); if (e.code && e.code !== "F11") set(e.code); }, // F11 : plein écran, réservée
    // clic gauche sur la touche elle-même : on la choisit ; ailleurs : on annule (sinon fermer la fenêtre volait le clic de tir)
    mouse: e => { if (e.button === 0 && e.target !== btn) return stopListening(); e.preventDefault(); e.stopPropagation(); set("Mouse" + e.button); },
  };
  setTimeout(() => { if (!listening) return; window.addEventListener("keydown", listening.key, true); window.addEventListener("mousedown", listening.mouse, true); }, 0);
}

export function initSettingsUI() {
  const root = $("settings");
  // F11 pendant que la fenêtre est ouverte : l'interrupteur « Plein écran » suit
  onSettingsChange(k => { if (k?.startsWith("fullscreen")) root.querySelector('[data-key="fullscreen"]')?.classList.toggle("on", !!settings.fullscreen); });
  root.addEventListener("input", e => {
    const k = e.target.dataset.key; if (!k) return;
    if (e.target.closest("#stab-graphics")) { stage(k, Number(e.target.value)); e.target.nextElementSibling.textContent = e.target.value + "%"; renderGfxSide(); const bar = root.querySelector(".gfx-apply"); if (bar) { bar.querySelector("span").textContent = draft ? "Modifications en attente" : "Aucune modification en attente"; for (const b of bar.querySelectorAll("button")) b.disabled = !draft; } return; }
    settings[k] = Number(e.target.value); e.target.nextElementSibling.textContent = e.target.value + (k === "fov" ? "°" : k === "sensitivity" ? "" : "%");
    saveSettings(k);
  });
  $("setSearch").addEventListener("input", e => { setQuery = e.target.value; applySearch(); });
  $("setSearch").addEventListener("keydown", e => { if (e.key === "Escape" && setQuery) { e.stopPropagation(); e.preventDefault(); setQuery = ""; e.target.value = ""; applySearch(); } });
  root.addEventListener("click", e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.classList.contains("stab")) {
      if (setQuery) { setQuery = ""; $("setSearch").value = ""; applySearch(); }
      root.querySelectorAll(".stab").forEach(b => b.classList.toggle("active", b === t));
      root.querySelectorAll(".stab-view").forEach(v => v.classList.toggle("hidden", v.id !== "stab-" + t.dataset.stab));
      stopListening(); audio.play("click"); gpuClock.on = t.dataset.stab === "graphics"; if (gpuClock.on) refreshGpuInfo().then(renderGfxSide); return;
    }
    if (t.closest("#stab-graphics") && gfxClick(t)) return;
    if (t.parentElement?.dataset.slotpref) {
      const cat = t.parentElement.dataset.slotpref, v = Number(t.dataset.v);
      settings.slotPrefs ||= {};
      if (v < 0) delete settings.slotPrefs[cat];
      else { for (const c in settings.slotPrefs) if (settings.slotPrefs[c] === v) delete settings.slotPrefs[c]; settings.slotPrefs[cat] = v; } // un emplacement = un seul type
      saveSettings("slotPrefs"); renderSettings(); audio.play("click"); return;
    }
    if (t.parentElement?.dataset.gfx) { const k = t.parentElement.dataset.gfx; settings.gfx = { ...(settings.gfx || {}), [k]: t.dataset.v }; saveSettings("gfx"); renderSettings(); audio.play("click"); return; }
    if (t.parentElement?.dataset.key === "quality") { settings.quality = t.dataset.v; settings.gfx = null; saveSettings("quality"); renderSettings(); audio.play("click"); return; } // préréglage : tous les réglages suivent
    if (t.parentElement?.classList.contains("seg")) { const k = t.parentElement.dataset.key; settings[k] = k === "fpsCap" || k === "fpsRefresh" || k === "lobbyFps" ? Number(t.dataset.v) : t.dataset.v; saveSettings(t.parentElement.dataset.key); renderSettings(); audio.play("click"); return; }
    if (t.classList.contains("toggle")) { settings[t.dataset.key] = t.dataset.key === "uiAnim" ? settings.uiAnim === false : t.dataset.key === "aa" ? !(settings.aa ?? !!(QUALITY[settings.quality] || QUALITY.high).aa) : ["dynRes", "fxFlare", "fxRays"].includes(t.dataset.key) ? settings[t.dataset.key] === false : !settings[t.dataset.key]; saveSettings(t.dataset.key); renderSettings(); audio.play("click"); return; }
    if (t.classList.contains("keybind")) { listen(t); audio.play("click"); return; }
    if (t.id === "resetBinds") { settings.binds = defaultBinds(); saveSettings("binds"); renderSettings(); audio.play("back"); return; }
    if (t.id === "benchStart") { closeSettings(); dispatchEvent(new CustomEvent("proto:bench")); return; } // test de performance
    if (t.id === "settingsClose") closeSettings();
  });
  root.addEventListener("mousedown", e => { if (e.target === root) closeSettings(); });
  // fenêtre de droite en direct : mémoire vidéo (lanceur) et temps GPU, seulement quand les graphismes sont affichés
  setInterval(() => { if (!gfxVisible()) return; gpuClock.on = true; refreshGpuInfo().then(renderGfxSide); }, 1500);
}
export const isRebinding = () => !!listening;

// ---------- Liste d'amis ----------
import { pfpHtml, tagHtml, bannerStyle } from "./profile.js";
const SPOTIFY_LOGO = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1ed760"/><path d="M5.6 8.9c4.4-1.3 9.4-.9 13 1.2M6.3 12.3c3.7-1 7.7-.6 10.7 1.2M7 15.5c2.9-.8 6-.4 8.5 1" fill="none" stroke="#0b0d12" stroke-width="1.7" stroke-linecap="round"/></svg>';
/** « il y a 3 h » (dernière connexion d'un ami). */
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };
export function renderFriends(data, { party, onAction, onProfile }) {
  const list = $("friendList"); list.innerHTML = "";
  const inParty = new Set((party?.members || []).map(m => m.id));
  const section = (title, items, render) => {
    if (!items.length) return;
    const h = document.createElement("div"); h.className = "fl-title"; h.textContent = `${title} (${items.length})`; list.appendChild(h);
    for (const f of items) list.appendChild(render(f));
  };
  const row = (f, statusText, dotCls, buttons) => {
    const el = document.createElement("div"); el.className = "friend big";
    el.innerHTML = `<div class="fban" style="${bannerStyle(f.banner)}"></div><button class="fpfp" title="Voir le profil">${pfpHtml(f, 52)}<span class="dot ${dotCls}"></span></button><div class="finfo"><button class="fname" title="Voir le profil">${esc(f.name)}</button> ${tagHtml(f.tag, true)}<div class="fstatus">${statusText}</div>${f.online && f.np ? `<div class="fmusic" title="${esc(f.np.t)}${f.np.a ? " — " + esc(f.np.a) : ""}">${SPOTIFY_LOGO}<b>Spotify</b><span>${esc(f.np.t)}</span></div>` : ""}</div><div class="factions"></div>`;
    for (const b of el.querySelectorAll(".fpfp, .fname")) b.onclick = () => onProfile?.(f);
    const box = el.querySelector(".factions");
    for (const [label, cls, act, title] of buttons) {
      const b = document.createElement("button"); b.className = `mini ${cls}`; b.textContent = label; if (title) b.title = title;
      b.onclick = () => { audio.play("click"); onAction(act, f); }; box.appendChild(b);
    }
    return el;
  };
  section("DEMANDES REÇUES", data.incoming, f => row(f, "Veut devenir ton ami", "", [["Accepter", "ok", "accept"], ["Refuser", "danger", "decline"]]));
  const sorted = [...data.friends].sort((a, b) => b.online - a.online || a.name.localeCompare(b.name));
  section("AMIS", sorted, f => {
    const btns = [], mine = inParty.has(f.id);
    if (f.online && !mine) btns.push(["Inviter", "accent", "invite", "L'inviter dans ton salon"]);
    if (f.online && !mine && f.partyPublic) btns.push(["Rejoindre", "ok", "join", "Son salon est public"]);
    else if (f.online && !mine) btns.push(["Demander", "", "request", "Demander à rejoindre son groupe"]);
    btns.push(["✕", "", "remove", "Retirer de mes amis"]);
    let st = !f.online ? (f.noName ? "Hors ligne · son pseudo reviendra à sa prochaine connexion" : "Hors ligne" + (f.seen ? " · vu " + ago(f.seen) : "")) : f.status === "playground" ? "En Playground" : "Dans le lobby";
    if (mine) st += " · dans ton salon";
    else if (f.online && f.partySize > 1) st += ` · salon ${f.partyPublic ? "public" : "privé"} (${f.partySize})`;
    return row(f, st, !f.online ? "" : f.status === "playground" ? "playground" : "online", btns);
  });
  section("DEMANDES ENVOYÉES", data.outgoing, f => row(f, "En attente…", "", [["Annuler", "", "decline"]]));
  if (!data.incoming.length && !data.friends.length && !data.outgoing.length) {
    const e = document.createElement("div"); e.className = "empty";
    e.textContent = "Aucun ami pour l'instant. Ajoute quelqu'un avec son pseudo."; list.appendChild(e);
  }
}

/** Membres du salon (lobby et menu Échap). */
export function renderParty(container, party, myId, onKick) {
  container.innerHTML = "";
  if (!party) return;
  const iAmLeader = party.leader === myId;
  for (const m of party.members) {
    const el = document.createElement("div"); el.className = "pm";
    const st = m.status === "playground" ? "En jeu" : "Lobby";
    el.innerHTML = `<span class="dot ${m.status === "playground" ? "playground" : "online"}"></span><span class="pm-name">${esc(m.name)}${m.id === myId ? " <span class='muted'>(toi)</span>" : ""}</span>${m.leader ? '<span class="crown" title="Chef du salon">♛</span>' : ""}<span class="pm-status">${st}</span>`;
    if (m.spec) el.querySelector(".pm-name").insertAdjacentHTML("beforeend", ` <span class="muted">👁 spectateur</span>`);
    if (party.members.length > 1) el.insertAdjacentHTML("afterbegin", `<span class="pm-ready ${m.ready ? "on" : ""}" title="${m.ready ? "Prêt" : "Pas encore prêt"}">${m.ready ? "✓" : "…"}</span>`);
    if (m.id === myId && party.members.length > 1) { // ne pas participer : on reste dans le salon et on regarde la partie
      const sb = document.createElement("button"); sb.className = "mini spec-btn"; sb.textContent = m.spec ? "Participer" : "Spectateur";
      sb.title = "Rester dans le salon sans jouer : tu regarderas la partie"; sb.onclick = () => { audio.play("click"); window.__specToggle?.(!m.spec); }; el.appendChild(sb);
    }
    if (iAmLeader && m.id !== myId) {
      const b = document.createElement("button"); b.className = "mini danger"; b.textContent = "Exclure";
      b.onclick = () => { audio.play("click"); onKick(m); }; el.appendChild(b);
    }
    container.appendChild(el);
  }
}

export function renderPublicParties(list, onJoin) {
  const box = $("publicList"); box.innerHTML = "";
  if (!list.length) { box.innerHTML = `<div class="empty">Aucun salon public pour l'instant.</div>`; return; }
  for (const p of list) {
    const el = document.createElement("div"); el.className = "pub";
    el.innerHTML = `<span class="dot ${p.inGame ? "playground" : "online"}"></span><span class="pub-name">Salon de <b>${esc(p.leader)}</b> · ${p.size} joueur${p.size > 1 ? "s" : ""}${p.inGame ? " · en jeu" : ""}</span>`;
    const b = document.createElement("button"); b.className = "mini ok"; b.textContent = "Rejoindre";
    b.onclick = () => { audio.play("click"); onJoin(p); }; el.appendChild(b);
    box.appendChild(el);
  }
}
