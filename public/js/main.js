import Collections from "../../shared/collections.js";
// Point d'entrée : rendu, enchaînement des écrans (splash → pseudo → lobby → partie), salons, menu Échap, stats.
import * as THREE from "three";
import { settings, onSettingsChange, saveSettings, invPrefs, QUALITY, gfx, gfxLevel, ultraOn, aaOf, aaRatios, advanced, postActive, keyLabel } from "./settings.js";
import { FrameWindow } from "./frameTiming.js";
import { audio } from "./audio.js";
import { net, direct } from "./net.js";
import { Character, loadCharacterAssets, EMOTES, SKINS, skinArt, setSkinSize } from "./character.js";
import { Minuit } from "./minuit.js";
import HEIST from "../../shared/heist.js";
import { openHeistMenu, imageDe as heistImage } from "./heistMenu.js";
import { buildLobbySky } from "./lobbySky.js";
import { icon, paintIcons } from "./icons.js";
import { LOBBY_IDLES } from "./lobbyPose.js";
import { BAGS, bagIcon, SKIN_STYLES, baseSkinId, skinStyleOf, skinFullName } from "./skins.js";
import { StyleLocker, ownsStyle, allStyles } from "./styles.js";
import COATS from "../../shared/coats.json";
import { Bench } from "./bench.js";
import { preview as bakedImage, previewSource } from "./previews.js";
import { buildLobbyStage, loadMapData, prefetchMap, setLiteWorld, rebakeWorld, VARIANTS, getWorld, releaseWorld, trimMaps, releaseShadows, loadTextureCache, loadWorldCache, setWorldDetail } from "./world.js"; // getWorld : aussi pour précharger la carte
// cache des images, sons, modèle et polices (service worker) : les menus se chargent depuis le disque
if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !/[?&]nosw\b/.test(location.search)) navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
// textures déjà enregistrées sur le disque : chargées dès le démarrage (en parallèle du reste)
const texCacheReady = loadTextureCache().catch(() => 0);
const waitTex = () => Promise.race([texCacheReady, new Promise(r => setTimeout(r, 400))]);
import { PlaygroundGame } from "./game.js";
import { isDesktop, setFullscreen, quitApp, serverEndpoint, gpu, gpuApiOf, loadGpuChoice, confirmGpu, chooseGpu, GPU_APIS } from "./platform.js";
import SERVERS from "../../shared/servers.json";
import { toast, initSettingsUI, openSettings, closeSettings, settingsOpen, isRebinding, renderFriends, renderParty, renderPublicParties } from "./ui.js";
import { initModsUI, openMods, closeMods, modsOpen } from "./modsui.js";
import S from "../../shared/stats.js";
import SK from "../../shared/skills.js";
import PASS from "../../shared/pass.js";
import { creerPasse, mesuresPasse } from "./passe.js";
import { creerRecompenses } from "./recompenses.js";
import { creerPasseCochons, mesuresCochons } from "./passeCochons.js";
import { brancheArmes, chargeSols } from "./armes3d.js";
import { brancheCochons, chargeCochon, estCochon, groink, voirEffet } from "./cochons.js";
import COCHONS from "../../shared/cochons.js";
import AC from "../../shared/attrapeCochon.js";
import PATCH from "../../shared/patchnotes.json";
import DCH from "../../shared/decharge.js";
import MX from "../../shared/modes.js";
import { renderDaily, renderAch, renderMapCh, achToasts, ACH, MAPCH } from "./progress.js";
import { LobbyRange } from "./lobbyrange.js";
import CO from "../../shared/cosmetics.js";
import { Effects } from "./effects.js";
import { syncBatches } from "./spriteBatch.js";
import { itemIcon, coatSwatchCss, loadCoatSwatches, makeItem, majIdees } from "./items.js";
import { LOADINGS, loadingArt, hasScene, scenesOnDisk } from "./loadscreens.js";
import { compileOffscreen, prepareAhead, prepareRest, keeperBuilt, sendHeavy, warmVariants } from "./warmup.js";
import { postfx } from "./postfx.js";
import { menuPiaule } from "./piauleMenu.js";
import { aa } from "./aa.js";
import { DynRes } from "./dynres.js";
import { startWebGPU, hideWebGPU, setWebGPUSmooth } from "./renderPath.js";
import { setPlainShading, setTextureLevel } from "./plain.js";
import { setGfxProvider, gpuClock } from "./gfxpanel.js";
import { gpuPace } from "./gpuPace.js";
import { animPace } from "./animPace.js";
import { openJournal } from "./journal.js";
import { cacheGet, cachePut } from "./diskcache.js";
import { BANNERS, TAGS, PRAR_COL, PRAR_NAME, bannerStyle, tagHtml, pfpHtml, shrinkImage, initSpotify, spotifyAvailable, spotifyLinked, spotifyStatus, setLocalCover, linkSpotify, unlinkSpotify, esc as pesc } from "./profile.js";

const $ = id => document.getElementById(id);
const show = (id, on = true) => $(id).classList.toggle("hidden", !on);
const tabShown = k => !$("tab-" + k).classList.contains("hidden"); // onglet du salon affiché

// ---------- Rendu ----------
const canvas = $("scene");
// Jamais d'anticrénelage dans le canevas : il est fixé à sa création, et ses ~118 Mo en 1440p restaient pris même après
// avoir baissé les réglages. aa.js fait le même MSAA dans une cible à part, rendue dès qu'on le coupe (même cadence mesurée).
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
// Relire le compte rendu de chaque shader bloque l'image (environ 0,3 s de chargement en tout) : seulement avec ?shaders.
renderer.debug.checkShaderErrors = /[?&]shaders\b/.test(location.search);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// lu maintenant, carte graphique au repos (et gardé par three.js) : plus tard, la première texture le lisait pendant
// une compilation de shaders et attendait qu'elle finisse (mesuré : 340 ms d'image figée au salon)
renderer.capabilities.getMaxAnisotropy();
gpu.api = gpuApiOf(renderer.getContext()); // moteur réellement utilisé (DirectX 11, Vulkan, OpenGL…)
gpuPace.attach(renderer.getContext());
const camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.05, 500);

// setPixelRatio redimensionne déjà le canevas. Ne pas le réallouer à chaque réglage.
const viewport = new THREE.Vector2();
setGfxProvider({ renderer, scene: () => piaule ? piaule.piece.scene : state === "game" ? game?.scene : lobby?.scene }); // paramètres : mémoire vidéo, temps GPU
let skinsAt = ""; // définition et rendu des tenues en place
const dynRes = new DynRes(); // résolution dynamique : baisse un peu quand les images ralentissent, remonte ensuite
function applyUiAnim() { document.body.classList.toggle("no-anim", settings.uiAnim === false); }
applyUiAnim(); onSettingsChange(k => { if (k === "uiAnim") applyUiAnim(); if (k === "lobbyOffline") syncLobbyMembers(); });
// Changer la taille du canevas l'efface. Fait hors d'une image, l'écran restait noir jusqu'au dessin suivant : les
// réglages sont donc appliqués au début d'une image, juste avant qu'elle soit dessinée.
let gfxDirty = false;
function requestGraphics() { gfxDirty = true; }
let warmKey = ""; // effets avancés en cours de compilation : l'ancien rendu continue en attendant
function applyGraphics() {
  gfxDirty = false;
  const shadows = gfx("shadows"), tiny = ultraOn(settings), plain = gfxLevel("textures") === "off", skins = gfx("textures") || 128;
  document.body.classList.toggle("tiny-gpu", tiny);
  // textures, décor, ciel : appliqués tout de suite à la carte affichée
  setPlainShading(plain); setTextureLevel(gfxLevel("textures")); setLiteWorld(!gfx("detail"), tiny ? 0 : gfx("sky"), tiny, plain);
  const look = skins + "/" + plain;
  if (look !== skinsAt) {
    setSkinSize(skins); if (skinsAt) { game?.refreshSkins(); for (const c of [lobbyChar, ...[...lobbyMembers.values()].map(l => l.char)]) if (c?.skin) c.setSkin(c.skin); }
    skinsAt = look;
  }
  const detailOn = advanced(settings) && !!settings.fxDetail;
  setWorldDetail(detailOn); game?.world.setDetail?.(detailOn);
  game?.setGraphics();
  // FSR : l'écran garde sa définition, seule la 3D est réduite (la résolution dynamique aussi)
  const mode = aaOf(settings), R = aaRatios(settings, innerWidth, innerHeight, devicePixelRatio), dyn = settings.dynRes === false ? 1 : dynRes.scale, fsr = mode.mode === "fsr";
  const ratio = R.out * (fsr ? 1 : dyn);
  renderer.getSize(viewport);
  if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
  if (viewport.x !== innerWidth || viewport.y !== innerHeight) renderer.setSize(innerWidth, innerHeight, false);
  viewport.set(innerWidth, innerHeight);
  if (game) { game.viewWidth = viewport.x; game.viewHeight = viewport.y; }
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  const setShadow = light => {
    if (!light) return;
    light.castShadow = shadows > 0;
    if (!shadows || light.shadow.mapSize.x !== shadows) {
      releaseShadows(light);
      if (shadows) light.shadow.mapSize.set(shadows, shadows);
    }
  };
  const benchW = bench?.active ? bench.world : null; // test de performance : ses réglages s'appliquent au monde du test
  const sun = game?.world.sun || benchW?.sun;
  setShadow(sun); setShadow(lobby?.key);
  if (game || benchW) releaseShadows(lobby?.key);
  if (sun) {
    const c = sun.shadow.camera, e = gfx("shadowDist");
    if (c.right !== e) {
      sun.shadow.staticDirty = true;
      c.left = c.bottom = -e; c.right = c.top = e; c.updateProjectionMatrix();
    }
  }
  // distance d'affichage : brouillard et plan lointain de la caméra
  const fog = game?.scene?.fog || benchW?.scene?.fog; if (fog) { fog.userData ??= {}; fog.userData.far0 ??= fog.far; fog.userData.near0 ??= fog.near; const k = gfx("view"); fog.far = fog.userData.far0 * k; fog.near = Math.min(fog.userData.near0 * k, fog.far * 0.6); camera.far = Math.max(120, fog.far + 30); camera.updateProjectionMatrix(); }
  show("perf", settings.showFps || settings.showLow || settings.showPing || settings.showFrameTime);
  // effets avancés (occlusion ambiante, halo) : chaîne créée seulement s'ils sont activés, à la taille de l'écran
  const fxs = { ...settings, fxScale: gfx("fxScale") }, live = game && !game.compiling ? game.scene : state === "lobby" ? lobby?.scene : null, want = postfx.keyOf(fxs, mode);
  if (live && want && want !== postfx.key && !postfx.isReady(want)) {
    // shaders compilés en parallèle (avant : jusqu'à 0,8 s d'image figée), puis bascule d'un coup
    if (warmKey !== want) { warmKey = want; postfx.warm(renderer, fxs, mode, live, camera).finally(() => { if (warmKey === want) { warmKey = ""; requestGraphics(); } }); }
    if (!postfx.active) aa.configure(renderer, mode, fsr ? R.scene * dyn : 1, false); else postfx.follow(fsr ? R.scene * dyn : 1);
  } else { warmKey = ""; postfx.configure(renderer, fxs, mode, fsr ? R.scene * dyn : 1); }
  setWebGPUSmooth(mode.mode === "msaa", renderer);
  gpuPace.low = !!settings.lowLat;
  gpuPace.fx = !!postfx.active; gpuPace.direct = !benchW && gpu.launcher?.api !== "webgpu";
}
addEventListener("resize", requestGraphics);
renderer.domElement.addEventListener("webglcontextrestored", () => { rebakeWorld(); requestGraphics(); });
onSettingsChange(k => {
  if (["dynRes", "dynLevel", "resolution", "quality", "fpsCap", "lobbyFps"].includes(k)) dynRes.reset(); // nouveau plafond : on repart de la pleine résolution, sans oscillation
  if (k === "fullscreenSync") return;
  if (["showFps", "showLow", "fpsRefresh", "showPing", "showFrameTime"].includes(k)) {
    show("perf", settings.showFps || settings.showLow || settings.showPing || settings.showFrameTime);
    statScene = undefined;
    return;
  }
  if (k === "vsync" && isDesktop) {
    const inv = window.__TAURI__?.core?.invoke;
    inv?.("set_vsync", { on: settings.vsync }).then(() => toast("VSync modifiée : redémarre le jeu pour l'appliquer.", "info", {
      timeout: 10000, actions: [{ label: "Redémarrer", cls: "accent", onClick: () => inv("restart_app") }] })).catch(e => toast("VSync : " + e, "error"));
  }
  if (k === "gfxApi" && isDesktop && gpu.launcher) { // moteur graphique : au prochain lancement (le lanceur revient à l'auto si l'essai n'affiche rien)
    const label = GPU_APIS.find(a => a[0] === settings.gfxApi)?.[1] || settings.gfxApi; gpu.launcher.api = settings.gfxApi;
    chooseGpu(settings.gfxApi).then(() => toast(`Moteur graphique : ${label} au prochain lancement.`, "info", { timeout: 10000, actions: [{ label: "Redémarrer", cls: "accent", onClick: () => window.__TAURI__?.core?.invoke?.("restart_app") }] })).catch(e => toast("Moteur graphique : " + e, "error"));
  }
  if (k === "fullscreen") setFullscreen(settings.fullscreen);
  if (!k || ["gfx","quality","dynRes","dynLevel","resolution","renderScale","perfMode","ultraPerf","aa","aaMode","aaPerf","aaLevel","sunFlare","lowLat","fpsCap","lobbyFps"].includes(k) || k.startsWith("fx")) requestGraphics();
  if (k === "binds") game?.renderHints();
  if (k === "slotPrefs" || k === "autoPick") try { game?.room.send("inv:prefs", invPrefs()); } catch {} // emplacements préférés pris en compte tout de suite
});
// Plein écran : F11 bascule, et on garde le réglage synchronisé si le navigateur quitte le plein écran
addEventListener("keydown", e => {
  if (e.code === "F11") { e.preventDefault(); if (e.repeat) return; settings.fullscreen = !settings.fullscreen; saveSettings("fullscreen"); }
}, true);
document.addEventListener("fullscreenchange", () => {
  if (isDesktop) return;
  const on = !!document.fullscreenElement;
  if (on) navigator.keyboard?.lock?.(["Escape", "ControlLeft", "KeyW"]).catch(() => {}); // évite que Ctrl+W ferme l'onglet en plein écran
  if (on !== settings.fullscreen) { settings.fullscreen = on; saveSettings("fullscreenSync"); }
});
// Version PC : pas de menu clic droit ni de raccourcis de navigateur (recharger, rechercher, imprimer…)
if (isDesktop) {
  addEventListener("contextmenu", e => e.preventDefault());
  addEventListener("keydown", e => {
    if (e.code === "F5" || ((e.ctrlKey || e.metaKey) && ["KeyR", "KeyF", "KeyP", "KeyG", "KeyU", "KeyJ", "KeyW"].includes(e.code))) e.preventDefault();
  }, true);
}

// ---------- État ----------
/** Saison du serveur (l'horloge du PC peut être fausse) : passe, boutique et habillage des menus. */
function followSeason(id) { if (id != null) PASS.follow(id); document.body.classList.toggle("s1", PASS.SEASON.id === 1); $("splashSeason").textContent = PASS.SEASON.name.toUpperCase(); }
followSeason(); paintIcons();
const CAM_FAR = camera.far;
let state = "splash", game = null, lobby = null, lobbyChar = null, bench = null;
chargeSols(); brancheArmes(renderer, () => game ? { scene: game.scene, camera: game.camera } : lobby && { scene: lobby.scene, camera });
brancheCochons(renderer, () => game ? { scene: game.scene, camera: game.camera } : lobby && { scene: lobby.scene, camera });
let friendsData = { friends: [], incoming: [], outgoing: [] }, party = null, publicParties = [];
/** Photos des amis gardées ici : un ami pas encore revenu depuis une mise à jour n'a plus la sienne sur le serveur. */
function keepPhotos(data) {
  try {
    const old = JSON.parse(localStorage.getItem("proto.friendPhotos") || "{}"), next = {};
    for (const f of data.friends) { if (f.away) f.pfp = old[f.id] || ""; if (f.pfp) next[f.id] = f.pfp; }
    const s = JSON.stringify(next); if (s !== JSON.stringify(old) && s.length < 2e6) localStorage.setItem("proto.friendPhotos", s);
  } catch {}
  return data;
}
let leavingGame = false, selectedMode = "playground";
// Minuit Bis : un mode à part, avec ses propres menus et sa propre scène. Le salon reste derrière tant qu'aucun casse n'est ouvert.
let bis = null, abortBench = null;
function openBis(code) {
  if (globalThis.prototypeContent?.missing("minuit")) return;
  if (bis || state !== "lobby" || !net.social || bench) return;
  range?.stop(); stopLobbyPreview(); closePanel(true); show("modesModal", false); closePicks();
  state = "minuit"; show("lobby", false); show("musicBtn", false); show("lobbyNames", false); audio.stopMusic();
  show("patchModal", false);
  try { bis = new Minuit(closeBis, code); bis.onUnlock = showNews; } catch (e) { console.error(e); bis = null; enterLobby(); toast("Minuit Bis n'a pas pu s'ouvrir.", "error"); }
}
/** Retour au salon (ou départ vers une partie lancée par le chef : lobby = false). */
function closeBis(lobby = true) {
  const b = bis; if (!b) return; bis = null; show("lobbyNames");
  try { b.dispose(); } catch (e) { console.error(e); }
  if (lobby !== false) enterLobby();
}

// ---------- La piaule : une pièce à soi. Son code et sa scène n'existent qu'à l'intérieur ; le salon quitte la carte graphique entre-temps. ----------
let piaule = null, piauleT = 0;
async function ouvrePiaule(id, nom) {
  if (piaule || piauleT || state !== "lobby" || !net.social || bench || globalThis.prototypeContent?.missing("piaule")) return;
  const moi = piauleT = performance.now(), la = () => piauleT === moi && state === "piaule"; range?.stop(); stopLobbyPreview(); closePanel(true); show("modesModal", false); closePicks(); show("patchModal", false); menuP.fermer();
  state = "piaule"; showGameLoading("piaule", ""); $("glMap").textContent = id ? "Chez " + (nom || "un pote") : "Ta piaule"; show("lobby", false); show("musicBtn", false); show("lobbyNames", false); closeLobbyWheel(); audio.stopMusic(); audio.stopAmbience(); clearTimeout(worldTimer);
  let v = null; try {
    const { ouvre } = await import("./piaule/piaule.js"); glProgress(.25); releaseLobbyGpu(); await new Promise(r => setTimeout(r, 30));
    camera.clearViewOffset(); camera.fov = 62; camera.far = CAM_FAR; camera.updateProjectionMatrix();
    v = await ouvre({ client: net.client, jeton: net.token, id, renderer, camera, touches: settings.binds, nomTouche: keyLabel, bascule: () => settings.sprintMode === "toggle", sensi: () => .0006 + settings.sensitivity / 100 * .004, sacs: net.me?.unlocked?.bags || [], invite: () => net.social?.send("piaule:invite"), roue: f => openLobbyWheel(f), paye: n => { if (net.me) net.me.coins = n; }, nouveautes: m => showNews(m.news || []), copie: b => { net.backup = b; }, fin: r => { if (piaule === v) fermePiaule(true, r); } });
    if (!la()) { v.dispose(); return; } piaule = v; piauleT = 0; net.setStatus("piaule"); glProgress(.7); applyGraphics();
    v.avance(.016); await Promise.race([postfx.compileAsync(renderer, v.piece.scene, camera).catch(() => {}), new Promise(r => setTimeout(r, 6000))]); if (piaule === v) { hideGameLoading(); v.prendSouris(); gpuPace.resetSampling?.(performance.now()); }
  } catch (e) { console.error("piaule", e); if (v) v.dispose(); if (piauleT !== moi && !piaule) return; piaule = null; piauleT = 0; if (state === "piaule") { show("lobbyNames"); showReturnLoading(); enterLobby(); prepareReturn().catch(() => {}); toast(/invit|pleine|introuvable|not found/i.test(e?.message || "") ? "Cette piaule n'est plus ouverte." : "La piaule n'a pas pu s'ouvrir.", "error"); } }
}
/** Retour au salon, ou départ vers une partie lancée par le chef (salon = false). */
function fermePiaule(salon = true, raison = "") {
  const v = piaule; if (!v && !piauleT) return; piaule = null; piauleT = 0; closeLobbyWheel(); if (salon) showReturnLoading(); show("lobbyNames");
  try { v?.dispose(); } catch (e) { console.error(e); } renderer.renderLists.dispose(); applyGraphics();
  if (salon) { enterLobby(); prepareReturn().catch(e => console.warn("retour au salon", e)); if (raison) toast(raison, "info"); if (tabShown("piaule")) menuP.ouvrir(); }
}
const menuP = menuPiaule({ boite: $("tab-piaule"), social: () => net.social, ouvre: id => ouvrePiaule(id), moi: () => net.me });

// ---------- Splash ----------
function launchStep(label, percent) {
  const status = $("splashStatus");
  if (status.textContent !== label) {
    status.textContent = label;
    if (settings.uiAnim !== false && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      status.getAnimations().forEach(a => a.cancel());
      status.animate({ opacity: [0, 1], transform: ["translateY(4px)", "translateY(0)"] }, 190);
    }
  }
  $("splashBar").style.width = percent + "%";
}
(async () => {
  loadCoatSwatches();
  initSettingsUI(); initModsUI();
  try { audio.init(); audio.startLaunch(); } catch {} // musique de lancement (navigateur : elle démarre au premier clic)
  if (audio.ctx?.state === "suspended") addEventListener("pointerdown", () => audio.ctx.resume(), { once: true, capture: true });
  $("splashVersion").textContent = "Version " + PATCH.version;
  launchStep("Chargement des personnages", 8);
  await Promise.all([loadMapData(), loadCharacterAssets(p => launchStep("Chargement des personnages", 8 + Math.round(p * 42)))]);
  launchStep("Préparation du salon", 55);
  lobby = PASS.SEASON.id === 1 ? buildLobbySky() : buildLobbyStage();
  applyGraphics();
  lobbyChar = new Character(); lobbyChar.cacheLobbyPose(); lobbyChar.blinks = true; lobbyChar.root.position.y = .12; lobbyChar.root.rotation.y = -0.35; lobby.scene.add(lobbyChar.root);
  // shaders du salon compilés en parallèle pendant la connexion (avant : ~135 ms d'image figée au premier affichage)
  const lobbyShaders = postfx.compileAsync(renderer, lobby.scene, camera).catch(() => {});
  // Construire les variantes pendant la connexion, avant le premier clic.
  const variants = settings.perfMode && settings.ultraPerf ? null : warmVariants(renderer, lobby.scene, camera, true);
  // connexion au serveur PENDANT le chargement : sauvegarde et cosmétiques déjà appliqués quand on arrive au salon
  launchStep("Recherche du serveur", 72);
  await serverPick; renderServerChip();
  if (net.savedName) { launchStep("Accès au serveur", 85); earlyConnect = connect(net.savedName, true); await Promise.race([meReady, new Promise(r => setTimeout(r, 8000))]); }
  launchStep("Préparation de l’affichage", 94);
  // Les menus se répètent PENDANT que la carte graphique prépare les shaders (au plus 3 s, même si un shader rate), mais après les modèles
  // d'essai : c'est un travail du processeur, un PC lent ferait les deux moins vite.
  const t0 = performance.now(), allReady = Promise.all([lobbyShaders, variants]).catch(() => {}), atMost = (job, ms) => Promise.race([job, new Promise(r => setTimeout(r, ms))]), shaders = atMost(allReady, 3000);
  if (net.me && state === "splash") {
    try { await prepareMenu(); await Promise.race([shaders, keeperBuilt]); const waited = performance.now() - t0; await rehearseMenus(() => state === "splash", (i, n) => launchStep("Préparation des menus", 94 + Math.round(i / n * 5)), 0, shaders); await shaders;
      // PC lent : les shaders en retard finissent derrière l'écran d'accueil. Attente d'avant et attente d'après : 3 s en tout, jamais plus que
      // quand la répétition venait ensuite, et le bouton ne sort jamais plus tard qu'alors.
      if (state === "splash" && !(settings.perfMode && settings.ultraPerf)) { await atMost(allReady, Math.min(3000 - waited, t0 + 3000 + rehearsalTime() - performance.now())); sendHeavy(renderer); await Promise.all([layoutPanels(), lobbyDrawn()]); } } catch (e) { console.warn("Préparation du salon",e); }
  }
  await shaders;
  launchStep(net.me ? "Connexion établie" : "Jeu prêt", 100);
  show("splashProgress", false);
  show("splashBtn");
  if (!framesOn) { framesOn = true; driveFrames(); }
  if (!variants) prepareAhead(); // Ultra performance : après le lancement, pour ne pas le retarder

  // PC : moteur graphique choisi dans le lanceur. Un essai qui n'avait rien affiché a été abandonné (retour à l'auto) ;
  // sinon le moteur est confirmé une fois qu'une vraie image de test est lue correctement (le pilote dessine bien).
  loadGpuChoice().then(L => {
    if (!L) return;
    if (typeof L.vsync === "boolean") settings.vsync = L.vsync; // réglable aussi dans le launcher : c'est lui qui dit ce qui est vraiment appliqué
    if (L.api === "webgpu") lobbyChar?.setSkin(lobbyChar.skin); // maillages séparés, exigés par WebGPU
    if (L.api === "webgpu") startWebGPU(renderer, text => toast(text, "info", { timeout: 8000 }));
    if (L.fellBack) toast(`${GPU_APIS.find(a => a[0] === L.fellBack)?.[1] || L.fellBack} n'a pas pu afficher le jeu sur ce PC : retour à DirectX 11.`, "error", { timeout: 12000 });
    // moteur demandé mais pas démarré (pas pris en charge par ce PC ou ce pilote) : retour à l'automatique, dit clairement
    const want = { d3d11on12: "DirectX 12", vulkan: "Vulkan", gl: "OpenGL" }[L.api];
    if (want && gpu.api !== want && /DirectX|Vulkan|OpenGL/.test(gpu.api)) {
      L.api = "auto"; chooseGpu("auto").catch(() => {});
      return toast(`${want} n'a pas démarré sur ce PC (${gpu.api} utilisé) : retour à DirectX 11.`, "error", { timeout: 12000 });
    }
    setTimeout(() => { if (gpuDraws()) confirmGpu(); }, 2500);
  });
})();
/** Vérifie que le pilote dessine vraiment : une petite image verte rendue puis relue. */
function gpuDraws() {
  try {
    const rt = new THREE.WebGLRenderTarget(2, 2), sc = new THREE.Scene(), px = new Uint8Array(16), old = renderer.getRenderTarget();
    sc.background = new THREE.Color(0x00ff00); renderer.setRenderTarget(rt); renderer.render(sc, camera); renderer.readRenderTargetPixels(rt, 0, 0, 2, 2, px); renderer.setRenderTarget(old); rt.dispose();
    return px[1] > 200 && px[0] < 60 && px[2] < 60;
  } catch { return false; }
}

$("splashBtn").onclick = () => {
  if (settings.fullscreen) setFullscreen(true);
  audio.init(); audio.play("play"); audio.startMusic();
  show("splash", false);
  if (net.me) enterLobby(); // déjà connecté pendant le chargement
  else if (net.savedName) { if (earlyConnect) { pendingLobby = true; loading("Connexion au serveur…"); } else connect(net.savedName); }
  else showLogin();
};

// ---------- Serveurs : liste, ping, mode automatique, changement à chaud (en groupe, le serveur du chef compte) ----------
const AUTO_KEY = "proto.autoServer";
let remoteServers = [], serverPings = new Map(), pingJob = null, pendingMove = null, followResolve = null, serverNote = "";
const sameUrl = (a, b) => String(a || "").replace(/[/]+$/, "") === String(b || "").replace(/[/]+$/, "");
const httpOf = u => String(u).replace(/^ws/, "http").replace(/[/]+$/, "");
function knownServers() {
  const list = [], add = s => { if (s && /^wss?:[/][/]/.test(s.url || "") && !list.some(x => sameUrl(x.url, s.url))) list.push({ flag: "🌐", city: "", name: "Serveur", ...s }); };
  SERVERS.list.forEach(add); remoteServers.forEach(add);
  try { JSON.parse(localStorage.getItem("proto.extraServers") || "[]").forEach(add); } catch {}
  const here = serverEndpoint(); if (!list.some(x => sameUrl(x.url, here))) add({ id: "here", name: "Ce serveur", city: httpOf(here).replace(/^https?:[/][/]/, ""), flag: "🖥️", url: here });
  return list;
}
const serverOf = url => knownServers().find(s => sameUrl(s.url, url)) || { name: "Serveur", city: "", flag: "🌐", url };
// Drapeaux dessinés en CSS (les drapeaux emoji ne s'affichent pas sous Windows) ; sinon l'emoji du serveur
const FLAGS = new Set(["CH", "FR", "IT", "DE", "AT", "LI", "BE", "LU", "NL", "ES", "PT", "PL", "IE", "HU", "RO", "UA", "DK", "SE", "NO", "FI"]);
const flagHtml = s => FLAGS.has(s?.country) ? `<span class="sv-flag"><i class="cflag c-${s.country}"></i></span>` : `<span class="sv-flag">${pesc(s?.flag || "🌐")}</span>`;
const HOST_DL = () => `${httpOf(SERVERS.list[0]?.url || serverEndpoint())}/heberger-prototype.cmd`;
const pingQ = ms => ms < 70 ? "good" : ms < 140 ? "mid" : "bad";
/** Ping d'un serveur : écho WebSocket (/__ping), le vrai chemin des messages du jeu. À travers un tunnel (serveur maison),
 *  une requête HTTP coûte bien plus cher qu'un message : la mesure HTTP sert seulement de repli (anciens serveurs). */
function wsPing(url, Ws = WebSocket) {
  return new Promise(res => {
    let ws = null, t0 = 0, n = 0, best = Infinity, fin = false, timer = 0;
    const done = v => { if (fin) return; fin = true; clearTimeout(timer); try { ws?.close(); } catch {} res(v); };
    timer = setTimeout(() => done(best < Infinity ? Math.round(best) : null), 4500);
    try { ws = new Ws(`${String(url).replace(/[/]+$/, "")}/__ping`); } catch { return done(null); }
    const send = () => { t0 = performance.now(); ws.send("p" + n); };
    ws.onopen = send;
    ws.onmessage = e => { if (e.data !== "p" + n) return done(null); best = Math.min(best, performance.now() - t0); if (++n < 4) send(); else done(Math.round(best)); };
    ws.onerror = () => done(null);
    ws.onclose = () => done(best < Infinity ? Math.round(best) : null);
  });
}
async function pingOne(u) { const url = net.route(u), direct = url !== u; if (direct) { const d = await wsPing(url); if (d != null) return d; net.locaux.delete(String(u).replace(/[/]+$/, "")); return pingOne(u); } const ms = await viaMaison(u, url); return ms != null ? ms : httpPing(url); }
/** Serveur maison d'un pote : on essaie la liaison directe, et on ne la garde que si elle bat le tunnel. */
async function viaMaison(u, url) {
  if (!serverOf(u).live) return wsPing(url);
  const [pret, tunnel] = await Promise.all([direct.tente(url, net.token), wsPing(url, direct.Tunnel).then(ms => { if (ms != null && !direct.relie(url)) serverPings.set(u, ms); return ms; })]); if (!pret) return tunnel;
  const d = await wsPing(url); if (d != null && (tunnel == null || d <= tunnel + 2)) return d;
  if (!net.social && !net.game) direct.coupe(url, 10); return d ?? tunnel;
}
/** Repli : meilleur de 3 allers-retours HTTP (null = injoignable ou en veille). */
async function httpPing(url) {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now();
    try { await fetch(`${httpOf(url)}/health?p=${Date.now()}${i}`, { cache: "no-store", mode: "no-cors", signal: AbortSignal.timeout(i ? 1500 : 3500) }); best = Math.min(best, performance.now() - t0); }
    catch { if (i === 0) return null; }
  }
  return best === Infinity ? null : Math.round(best);
}
function pingAll() {
  return pingJob ||= Promise.all(knownServers().map(async s => { const ms = await pingOne(s.url); serverPings.set(s.url, ms); renderServerTab(); renderServerChip(); })).finally(() => { pingJob = null; });
}
/** Liste des serveurs : demandée au serveur actuel ET aux serveurs du jeu (ils connaissent les serveurs « maison » annoncés à chaud). */
async function fetchServerList() {
  const bases = [net.endpoint, serverEndpoint(), ...SERVERS.list.map(s => s.url)].filter((u, i, a) => a.findIndex(x => sameUrl(x, u)) === i);
  const lists = await Promise.all(bases.map(b => fetch(`${httpOf(b)}/servers`, { cache: "no-store", signal: AbortSignal.timeout(2500) }).then(r => r.json()).then(j => Array.isArray(j.list) ? j.list : null).catch(() => null)));
  await chezMoi(); if (lists.every(l => !l)) return;
  const merged = []; for (const l of lists) for (const s of l || []) if (s?.url && !merged.some(x => sameUrl(x.url, s.url) || (s.id && x.id === s.id))) merged.push(s);
  await gardeMaison(merged); remoteServers = merged;
}
/** Un serveur maison vu il y a peu et absent de la liste (le serveur principal vient de redémarrer) : on le garde s'il répond lui-même. */
async function gardeMaison(liste) {
  let vus = []; try { vus = JSON.parse(localStorage.getItem("proto.maisons") || "[]").filter(x => x?.s?.url && Date.now() - x.t < 12 * 3600e3); } catch {}
  await Promise.all(vus.map(async x => { if (liste.some(s => sameUrl(s.url, x.s.url) || s.id === x.s.id)) return; try { const r = await fetch(`${httpOf(x.s.url)}/health`, { cache: "no-store", signal: AbortSignal.timeout(2500) }); if (r.ok && (await r.text()).trim() === "ok" && !liste.some(s => s.id === x.s.id)) liste.push(x.s); } catch {} }));
  const t = Date.now(), L = liste.filter(s => s.live && /^wss:/.test(s.url)).map(s => ({ s, t })); try { localStorage.setItem("proto.maisons", JSON.stringify(L.slice(0, 8))); } catch {}
}
/** Ce PC héberge-t-il un serveur ? (jeu PC seulement : un navigateur demanderait une permission) */
async function chezMoi() {
  if (!isDesktop) return; net.locaux.clear();
  try { const j = await (await fetch("http://127.0.0.1:2580/servers", { cache: "no-store", signal: AbortSignal.timeout(700) })).json(), s = j.self && j.list?.find(x => x.id === j.self && x.live); if (s?.url && await wsPing("ws://127.0.0.1:2580") != null) net.locaux.set(String(s.url).replace(/[/]+$/, ""), "ws://127.0.0.1:2580"); } catch { /* pas de serveur ici */ }
  if (!net.social && !net.game) net.setEndpoint(net.endpoint);
}
const refreshServers = () => fetchServerList().then(() => { renderServerTab(); return pingAll(); });
function fastest() { let b = null; for (const s of knownServers()) { const ms = serverPings.get(s.url); if (ms != null && (!b || ms < b.ms)) b = { s, ms }; } return b; }
/** Le serveur choisi dans les paramètres. Un serveur « maison » change d'adresse à chaque lancement : on le retrouve par son identifiant. */
function pickedServer() {
  const v = settings.server || "auto"; if (v === "auto") return null;
  const list = knownServers();
  return list.find(s => sameUrl(s.url, v)) || (settings.serverId && list.find(s => s.id === settings.serverId)) || null;
}
/** Au démarrage : le serveur choisi dans les paramètres, ou le plus rapide en automatique (mesuré pendant le chargement). */
async function chooseServer() {
  await fetchServerList();
  await Promise.race([pingAll(), new Promise(r => setTimeout(r, 2200)).then(() => direct.enCours() && new Promise(r => setTimeout(r, 1800)))]); // une liaison directe en train de s'ouvrir mérite un instant de plus
  if ((settings.server || "auto") !== "auto") {
    const s = pickedServer();
    if (s && (serverPings.get(s.url) !== null || !fastest())) { if (!sameUrl(s.url, net.endpoint)) net.setEndpoint(s.url); return; }
    serverNote = `${s?.name || settings.serverName || "Le serveur choisi"} n'est pas en ligne : connexion au plus rapide.`;
  }
  const saved = localStorage.getItem(AUTO_KEY), b = fastest();
  const url = b?.s.url || (saved && knownServers().some(s => sameUrl(s.url, saved)) ? saved : null) || net.endpoint;
  try { if (b) localStorage.setItem(AUTO_KEY, url); } catch {}
  if (!sameUrl(url, net.endpoint)) net.setEndpoint(url);
}
const serverPick = chooseServer().catch(() => {});
/** Change de serveur sans redémarrer : copie fraîche du compte, le chef emmène son groupe, reconnexion au salon. */
async function switchServer(url, follow = null) {
  if (state === "game") { pendingMove = follow || { server: url }; toast("Tu changeras de serveur à la fin de la partie.", "info"); return; }
  if (sameUrl(url, net.endpoint) && net.social) { if (follow) followParty(follow); return; }
  const s = serverOf(url); loading(`Connexion au serveur ${s.name}…`);
  const ms = await pingOne(url); serverPings.set(url, ms);
  if (ms == null) { loading(false); toast(`${s.flag} ${s.name} ne répond pas (serveur en veille ?). Il se réveille : réessaie dans 30 s.`, "error", { timeout: 5000 }); renderServerTab(); return; }
  await new Promise(res => { net.onBackup = res; try { net.social?.send("backup:req"); } catch { res(); } setTimeout(res, 1200); }); net.onBackup = null;
  const lead = !follow && party && party.leader === net.me?.id && party.members.length > 1, key = Math.random().toString(36).slice(2, 12);
  if (lead) net.social?.send("party:move", { server: url, key });
  const old = net.social; if (old) old.switched = true; net.social = null;
  try { await old?.leave(true); } catch {}
  net.setEndpoint(url); await connect(net.me?.name || net.savedName);
  if (lead) net.social?.send("party:host", key);
  if (follow) followParty(follow);
  toast(`Connecté à ${s.flag} ${s.name} · ${ms} ms`, "ok", { timeout: 2200 });
  renderServerTab(); renderServerChip();
}
/** Suivre le chef sur son nouveau serveur : on demande à rejoindre son salon (il peut arriver un peu après nous). */
async function followParty(m) {
  for (let i = 0; i < 12 && net.social; i++) {
    const ok = await new Promise(res => { followResolve = r => res(!!r?.ok); setTimeout(() => res(false), 1500); try { net.social.send("party:follow", { leader: m.leader, key: m.key }); } catch { res(false); } });
    followResolve = null; if (ok) { toast(`Tu as rejoint ${m.by || "le chef"} sur ${serverOf(net.endpoint).name}.`, "ok"); return; }
    await new Promise(r => setTimeout(r, 1000));
  }
  toast("Le groupe n'a pas pu être reformé sur le nouveau serveur.", "error");
}
function renderServerChip() {
  const el = $("serverChip"); if (!el) return; const s = serverOf(net.endpoint), ms = ping != null && net.social ? Math.round(ping) : serverPings.get(s.url);
  const html = `${flagHtml(s)}<span>${pesc(s.name)}</span>${ms != null ? `<b class="${pingQ(ms)}">${ms} ms</b>` : ""}`;
  if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
}
function renderServerTab() {
  const el = $("stab-server"); if (!el) return;
  const list = knownServers(), auto = (settings.server || "auto") === "auto", b = fastest(), picked = pickedServer();
  const inParty = !!party && party.members.length > 1, leader = !inParty || party.leader === net.me?.id, leaderName = inParty ? party.members.find(m => m.leader)?.name || "" : "";
  const pingHtml = url => { if (!serverPings.has(url)) return `<span class="sv-ping wait">mesure…</span>`; const ms = serverPings.get(url); if (ms == null) return `<span class="sv-ping off">en veille / hors ligne</span>`; return `<span class="sv-ping ${pingQ(ms)}"><i class="sv-bars"><b></b><b></b><b></b></i>${ms} ms</span>`; };
  el.innerHTML = `<h4 class="set-title">Serveur de jeu</h4>
    <p class="muted small-note">Choisis où tu joues. Le changement est immédiat : ton compte et ta progression te suivent d'un serveur à l'autre.${inParty ? " En groupe, <b>c'est le serveur du chef qui compte</b> : quand il change, tout le groupe le suit." : ""}</p>
    ${serverNote ? `<div class="sv-lock">⚠ ${pesc(serverNote)}</div>` : ""}
    ${!leader ? `<div class="sv-lock">🔒 Tu es dans le groupe de <b>${pesc(leaderName)}</b> : c'est son serveur qui s'applique. Quitte le groupe pour choisir le tien.</div>` : ""}
    <div class="sv-list ${leader ? "" : "locked"}">
      <button class="sv-card ${auto ? "on" : ""}" data-sv="auto"><span class="sv-flag">⚡</span><span class="sv-txt"><b>Automatique</b><small>${b ? `Le plus rapide : ${b.s.flag} ${pesc(b.s.name)}` : "Mesure en cours…"}</small></span>${b ? pingHtml(b.s.url) : `<span class="sv-ping wait">mesure…</span>`}</button>
      ${list.map(s => `<button class="sv-card ${!auto && sameUrl(picked?.url, s.url) ? "on" : ""}" data-sv="${pesc(s.url)}">${flagHtml(s)}<span class="sv-txt"><b>${pesc(s.name)}${s.live ? ` <em class="sv-live" title="Le PC d'un joueur : disponible tant qu'il est allumé">MAISON</em>` : ""}${direct.relie(s.url) ? ` <em class="sv-live" title="Ton PC et ce serveur se parlent sans détour">DIRECT</em>` : ""}${sameUrl(s.url, net.endpoint) ? ` <em class="sv-here">CONNECTÉ</em>` : ""}</b><small>${pesc(s.city || httpOf(s.url).replace(/^https?:[/][/]/, ""))}</small></span>${pingHtml(s.url)}</button>`).join("")}
    </div>
    <div class="sv-host">
      <span class="sv-host-ico">🏠</span>
      <div class="sv-host-txt"><b>Héberger un serveur</b><small>Ton PC devient un serveur du jeu, <b>ouvert à tous</b> : télécharge « Héberger PROTOTYPE », choisis un nom et un pays, c'est tout. Il tourne en arrière-plan, redémarre avec Windows et apparaît ici tant que ton PC est allumé. Gratuit, sans compte, sans rien ouvrir sur ta box.</small></div>
      <div class="sv-host-btns"><a class="btn small" href="${pesc(HOST_DL())}" target="_blank" rel="noopener" download>Télécharger</a><button class="btn small ghost" id="svHostCopy">Copier le lien</button></div>
    </div>
    <div class="sv-foot"><button class="btn small ghost" id="svRefresh">↻ Mesurer à nouveau</button><span class="muted">Ping mesuré depuis ton PC. Un serveur gratuit en veille se réveille en ~30 s.</span></div>`;
}
$("stab-server")?.addEventListener("click", e => {
  if (e.target.closest("#svRefresh")) { serverPings.clear(); renderServerTab(); refreshServers(); audio.play("click"); return; }
  if (e.target.closest("#svHostCopy")) { navigator.clipboard?.writeText(HOST_DL()).then(() => toast("Lien copié : ouvre-le dans ton navigateur pour télécharger « Héberger PROTOTYPE ».", "ok", { timeout: 3500 }), () => toast(HOST_DL(), "info", { timeout: 8000 })); audio.play("click"); return; }
  if (e.target.closest(".sv-host")) return;
  const c = e.target.closest("[data-sv]"); if (!c) return;
  if (party && party.members.length > 1 && party.leader !== net.me?.id) { audio.play("error"); toast("En groupe, c'est le chef qui choisit le serveur.", "error"); return; }
  const v = c.dataset.sv, sv = v === "auto" ? null : serverOf(v);
  settings.server = v; settings.serverId = sv?.id || ""; settings.serverName = sv?.name || ""; saveSettings("server"); serverNote = ""; audio.play("click"); renderServerTab();
  const url = v === "auto" ? (fastest()?.s.url || net.endpoint) : v;
  if (!sameUrl(url, net.endpoint)) switchServer(url);
});
document.querySelector('[data-stab="server"]')?.addEventListener("click", () => { renderServerTab(); refreshServers(); });
$("serverChip")?.addEventListener("click", () => { audio.play("click"); openSettings("server"); });

// ---------- Pseudo & connexion ----------
function showLogin(err = "") {
  state = "login"; show("login"); $("loginError").textContent = err;
  $("loginName").value = net.savedName || ""; setTimeout(() => $("loginName").focus(), 50);
}
$("loginForm").onsubmit = e => {
  e.preventDefault();
  const name = $("loginName").value.trim();
  if (!/^[\p{L}\p{N}_-]{3,16}$/u.test(name)) { $("loginError").textContent = "3 à 16 caractères : lettres, chiffres, _ et -"; audio.play("error"); return; }
  audio.play("click"); show("login", false); connect(name);
};

let connectTries = 0, earlyConnect = null, pendingLobby = false, meResolve; const meReady = new Promise(r => { meResolve = r; });
async function connect(name, silent = false) {
  if (!connectTries && !silent) loading("Connexion au serveur…");
  try {
    const room = await net.connectSocial(name);
    if (vote) { vote = null; renderVote(); } // vote annulé par la coupure : la boîte ne reste pas bloquée à l'écran
    room.onMessage("locker:favorites", favorites => {
      if (room !== net.social || !net.me) return;
      net.me.favorites = favorites;
      if (lockCat && !$("tab-skins").classList.contains("hidden")) renderLocker();
    });
    room.onMessage("me", me => {
      if (me.pass) followSeason(me.pass.season);
      meResolve();
      if (state === "splash" && !shop && !shopRequested) {
        shopRequested = true;
        room.send("shop:get");
      }
      if (state === "game" && game) { refreshSkx(); game.buildWheel(); renderPin(); if (panelOpen()) renderEscPass(); return; }
      $("meName").textContent = me.name; $("myHandle").textContent = me.name; $("renameInput").value = me.name;
      // quêtes et boutique : dessinées seulement si leur onglet est affiché (sinon à son ouverture) — avant, à chaque
      // mise à jour du compte, ~90 ms au démarrage (images des récompenses) pour des listes cachées
      if (!recompenses.ouvert && !passe.essai && !passeCochons.essai && !shopSel && !(tabShown("skins") && lockCat)) {
        if (lobbyChar?.skin !== (previewSkin || me.skin)) lobbyChar?.setSkin(previewSkin || me.skin);
        if (lobbyChar?.bagId !== (me.bag || "none")) lobbyChar?.setBag(me.bag);
        if (!posePreview) lobbyChar?.setLobbyIdle(me.pose || "none");
      }
      renderSkinDetail(); if (tabShown("quests")) renderQuests(); if (tabShown("shop")) renderShop(); renderPin(); if (myNp && !npSent) setNp(myNp); if (profileView?.mine && !profileView.edit) renderProfile(); if (!$("tab-skins").classList.contains("hidden")) renderLocker(); game?.buildWheel();
      if (me.loading && hasScene(me.loading)) loadingArt(me.loading, renderer); // prêt avant la prochaine partie
      refreshSkx(); renderEscPass(); paintBadges(); if (tabShown("pass")) passe.rafraichir(); passeCochons.rafraichir(); if (!$("tab-skills").classList.contains("hidden")) renderSkillsTab();
      const seen = Number(localStorage.getItem("proto.questsSeen") || 0), nq = (me.quests || []).length;
      $("questsBadge").textContent = nq - seen > 0 ? `+${nq - seen}` : ""; show("questsBadge", nq - seen > 0);
    });
    room.onMessage("pong", onPong);
    room.onMessage("unlock", ({ news = [] } = {}) => showNews(news));
    room.onMessage("gift", g => { toast(`🎁 ${g.from} t'a offert : ${g.what} !${g.names?.length > 1 ? ` (${g.names.join(", ")})` : ""} Retrouve-le dans ton casier.`, "ok", { timeout: 10000, sound: "unlock" }); });
    room.onMessage("shop:giftinfo", d => { giftInfo = d; renderGiftBox(); });
    room.onMessage("shop:gifted", () => { giftInfo = null; giftArm = null; if (tabShown("shop")) renderShop(); });
    room.onMessage("daily:ok", () => audio.play("equip"));
    room.onMessage("profile", d => { if (profileView && profileView.id === d.id) { profileView.data = d; renderProfile(); } });
    room.onMessage("friends", data => { friendsData = keepPhotos(data); sesIdees(); refreshFriends(); syncLobbyMembers(); });
    room.onMessage("friend:np", ({ id, np }) => { const f = friendsData.friends.find(x => x.id === id); if (f) { f.np = np; refreshFriends(); } });
    room.onMessage("lobby:emote", m => {
      const lm=lobbyMembers.get(m.id), em=EMOTES.find(e=>e.id===m.emote);
      if (lm && !m.emote) { lm.stopDance?.(); lm.stopDance = null; lm.char.cancelEmote(); return; } // il a arrêté son emote en boucle
      if(!lm||!em||state!=="lobby"||!tabShown("play"))return;
      lm.stopDance?.(); lm.char.playEmote(em.id);
      lm.stopDance=em.music?audio.dance(em.id,{overlay:lm.char.overlay,vol:.55,dur:em.dur}):null;
    });
    room.onMessage("lobby:stop", m => { if (state !== "lobby") return; if (stopAllEmotes()) toast(`⏹ ${m.name} a arrêté les emotes`, "info", { timeout: 1800 }); });
    room.onMessage("chat:party", m => addPartyChat(m));
    room.onMessage("party", p => { party = p; if (p.leader === net.me?.id && p.dsel && selectedMode !== "decharge") net.social?.send("party:dsel", { off: true }); if (p.leader !== net.me?.id) { if (p.dsel) { selectedMode = "decharge"; dchSel = p.dsel; } else if (selectedMode === "decharge") selectedMode = "playground"; if (p.hsel) { selectedMode = "heist"; heistSel = p.hsel; } else if (selectedMode === "heist") selectedMode = "playground"; } else if (p.hsel && selectedMode !== "heist") net.social?.send("party:hsel", { off: true }); refreshParty(); refreshFriends(); syncLobbyMembers(); renderMode(); setLobbyHologram(); });
    room.onMessage("shop", d => { shop = d; sesIdees(); shopArrived(); shopReceived = performance.now(); if (net.me) net.me.coins = d.coins; if (tabShown("shop")) renderShop(); });
    room.onMessage("shop:bought", () => { giftInfo = null; if (tabShown("shop")) renderShop(); renderSkinDetail(); });
    room.onMessage("vote", v => { vote = v; renderVote(); if (v) audio.play("notify"); });
    room.onMessage("vote:done", async r => { // le chef crée la partie avec le résultat ; les autres sont envoyés dedans (party:goto)
      vote = null; renderVote();
      toast(`Carte : ${mapList.find(m => m.id === r.map)?.name || r.map}`, "ok");
      if (party?.leader !== net.me?.id) return;
      loading("Création de la partie…");
      try { const room2 = await net.createPlayground({ privacy: "private", map: r.map, variant: r.variant, ...matchRules(), mode: r.mode, rounds: r.rounds, teams: r.teams, spectators: r.spectators, startPistol: false, loseInv: true });
        enterGame(room2); net.social?.send("party:start", { roomId: room2.roomId });
      } catch (e) { loading(false); toast("Impossible de créer la partie : " + (e?.message || e), "error"); }
    });
    room.onMessage("dch:go", async r => { // le serveur a validé le niveau : le chef crée la partie, les autres suivent (party:goto)
      if (party?.leader !== net.me?.id) return;
      showGameLoading("decharge", "");
      try { const room2 = await net.createPlayground({ privacy: party.privacy, map: r.city?"apocalypse":"decharge", city:!!r.city, mode: "decharge", dlvl: r.inf ? 0 : r.lvl || 1, dinf: !!r.inf, ultimate:r.ultimate, dextra: !!r.extra, dmut: !!r.mut, spectators: r.spectators });
        enterGame(room2); net.social?.send("party:start", { roomId: room2.roomId });
      } catch (e) { loading(false); $("gameLoading").classList.add("hidden"); toast("Impossible de créer la partie : " + (e?.message || e), "error"); }
    });
    room.onMessage("heist:go", async r => {
      if (party?.leader !== net.me?.id) return; showGameLoading("heist-" + r.lieu, "");
      try { const room2 = await net.createPlayground({ privacy: party.privacy, map: "heist-" + r.lieu, mode: "heist", lieu: r.lieu, diff: r.diff, infini: !!r.inf, spectators: r.spectators }); enterGame(room2); net.social?.send("party:start", { roomId: room2.roomId });
      } catch (e) { loading(false); $("gameLoading").classList.add("hidden"); toast("Impossible d'ouvrir le lieu : " + (e?.message || e), "error"); }
    });
    room.onMessage("dch:metaok", () => { audio.play("levelup"); toast("🔧 Amélioration de l'Atelier achetée !", "ok"); if (!$("dchModal").classList.contains("hidden")) renderDch(); });
    room.onMessage("parties", list => { publicParties = list; renderPublicParties(list, p => net.social?.send("party:join", p.id)); });
    room.onMessage("toast", t => toast(t.text, t.type));
    room.onMessage("partyInvite", inv => toast(`${inv.from} t'invite dans son salon${inv.inGame ? " (en jeu)" : ""}`, "invite", {
      timeout: 20000, actions: [{ label: "Rejoindre", cls: "ok", onClick: () => net.social?.send("party:accept", inv.partyId) }],
    }));
    room.onMessage("partyRequest", r => toast(`${r.name} demande à rejoindre ton salon`, "invite", { timeout: 30000, actions: [
      { label: "Accepter", cls: "ok", onClick: () => net.social?.send("party:approve", { id: r.id, ok: true }) },
      { label: "Refuser", cls: "danger", onClick: () => net.social?.send("party:approve", { id: r.id, ok: false }) }] }));
    room.onMessage("partyApproved", a => toast(`${a.by} a approuvé votre demande, rejoindre ?${a.inGame ? " (en jeu)" : ""}`, "invite", { timeout: 30000, actions: [
      { label: "Rejoindre", cls: "ok", onClick: () => net.social?.send("party:accept", a.partyId) }] }));
    room.onMessage("piaule:liste", l => menuP.recoit(l)); room.onMessage("piaule:ok", ({ roomId, nom }) => { if (piaule) fermePiaule(true); ouvrePiaule(roomId, nom); });
    room.onMessage("piaule:invite", ({ hote, by } = {}) => {
      if (state !== "lobby" && state !== "piaule") return;
      toast(`🏠 ${String(by || "Un ami").replace(/[<>&]/g, "")} t'invite dans sa piaule.`, "info", { timeout: 20000, sound: "notify", actions: [{ label: "Y aller", cls: "accent", onClick: () => net.social?.send("piaule:entre", hote) }, { label: "Plus tard", onClick: () => {} }] });
    });
    room.onMessage("bis:invite", ({ roomId, by } = {}) => {
      if (state !== "lobby" || typeof roomId !== "string") return;
      toast(`🕛 ${by || "Un ami"} prépare un casse dans Minuit Bis.`, "info", { timeout: 20000, sound: "notify", actions: [{ label: "Rejoindre", cls: "accent", onClick: () => openBis(roomId) }, { label: "Plus tard", onClick: () => {} }] });
    });
    room.onMessage("party:launch", () => launchParty()); // tout le salon est prêt
    room.onMessage("party:goto", ({ roomId, by }) => {
      if (net.game?.roomId === roomId) return;
      toast(`${by || "Le chef"} lance la partie…`, "info", { timeout: 2500 });
      joinGame(roomId);
    });
    room.onMessage("party:move", m => { const s = serverOf(m.server); toast(`${m.by || "Le chef"} emmène le groupe sur ${s.flag} ${s.name}…`, "info", { timeout: 3000 }); switchServer(m.server, m); });
    room.onMessage("party:followed", r => followResolve?.(r));
    room.onLeave(code => {
      if (room.switched) return; // on vient de changer de serveur
      if (code === 4001) { toast("Ton compte s'est connecté ailleurs.", "error"); return; }
      if (code !== 1000 && state !== "quit") { toast("Connexion perdue, reconnexion…", "error"); setTimeout(() => reconnect(), 3000); }
    });
    connectTries = 0;
    if (silent && state === "splash" && !pendingLobby) { await Promise.race([meReady, new Promise(r => setTimeout(r, 5000))]); return; } // connecté pendant le chargement : le salon s'ouvrira au clic
    if (pendingLobby) await Promise.race([meReady, new Promise(r => setTimeout(r, 5000))]);
    pendingLobby = false; loading(false);
    // un casse de Minuit Bis continue pendant que le salon revient
    if (state === "game") net.setStatus("playground", net.game?.roomId); else if (state === "minuit") net.setStatus("minuit"); else if (state === "piaule") net.setStatus("piaule"); else enterLobby();
  } catch (err) {
    if (!silent || pendingLobby) loading(false);
    const msg = String(err?.message || err);
    if (/pseudo/i.test(msg)) { earlyConnect = null; if (state !== "splash" || pendingLobby) { pendingLobby = false; showLogin(msg); } }
    else {
      console.error("Connexion échouée :", err);
      connectTries++;
      // Un serveur « maison » (PC d'un joueur) peut s'arrêter : après 2 échecs, retour sur le serveur principal du jeu
      const main = serverEndpoint();
      if (connectTries >= 2 && state !== "game" && ![serverEndpoint(), ...SERVERS.list.map(s => s.url)].some(u => sameUrl(u, net.endpoint))) {
        toast(`${serverOf(net.endpoint).name} ne répond plus : retour sur ${serverOf(main).flag} ${serverOf(main).name}.`, "error", { timeout: 4000 });
        net.setEndpoint(main); connectTries = 0;
      }
      // Render gratuit : le serveur peut mettre ~1 min à se réveiller. On reste sur l'écran de chargement.
      if (!silent || pendingLobby) loading(connectTries < 3 ? "Réveil du serveur… (jusqu'à 1 minute)" : `Le serveur ne répond pas encore… essai ${connectTries}\n(${msg.slice(0, 80)})`);
      setTimeout(() => connect(name, silent && !pendingLobby), 4000);
    }
  }
}
/** Salon coupé : en pleine partie, on retente sans écran de chargement par-dessus le jeu. */
async function reconnect() { try { await connect(net.me?.name || net.savedName, state === "game" || state === "minuit" || state === "piaule"); } catch {} }

let busy = false; // écran d'attente affiché : le navigateur anime lui-même (le jeu peut calculer longtemps)
function loading(text) { busy = !!text; show("loading", busy); if (text) $("loadingText").textContent = text; }

// ---------- Lobby ----------
function paintMusicBtn() {
  const on = settings.lobbyMusic !== false, audible = on && settings.volMusic > 0;
  const track = settings.lobbyTrack === "original" ? "original" : "candy";
  const playing = audible && audio.musicOn && audio.lobbyEl && !audio.lobbyEl.paused && audio.lobbyEl.readyState >= 3;
  $("musicBtn").classList.toggle("off", !audible);
  $("musicBtn").classList.toggle("playing", !!playing);
  $("musicTrack").value = playing ? audio.lobbyTrack : track;
  $("musicState").textContent = !audible ? "SON COUPÉ" : playing ? "EN ÉCOUTE" : "SUR LA PLATINE";
  const toggle = $("musicToggle");
  toggle.title = audible ? "Couper la musique du salon" : "Remettre la musique du salon";
  toggle.setAttribute("aria-label", toggle.title);
  toggle.setAttribute("aria-pressed", String(audible));
  $("musicVol").value = settings.volMusic;
}
audio.onLobbyPlayback = paintMusicBtn;
function enableLobbyMusic(on) {
  settings.lobbyMusic = on;
  if (on && !settings.volMusic) { settings.volMusic = 50; saveSettings("volMusic"); }
  saveSettings("lobbyMusic");
  audio.setLobbyMusic(on);
  paintMusicBtn();
}
$("musicVol").addEventListener("input", e => {
  settings.volMusic = Number(e.target.value); saveSettings("volMusic");
  if (settings.volMusic && settings.lobbyMusic === false) enableLobbyMusic(true);
});
onSettingsChange(k => { if (k === "volMusic") paintMusicBtn(); });
$("musicToggle").onclick = () => enableLobbyMusic(settings.lobbyMusic === false || !settings.volMusic);
$("musicTrack").onchange = e => {
  settings.lobbyTrack = e.target.value; saveSettings("lobbyTrack");
  enableLobbyMusic(true);
};
let film = null, sequence = "", lastLetter = 0;
function leaveFilm() { film?.abort(); }
window.addEventListener("keydown", e => {
  if (film || state !== "lobby" || previewing || settingsOpen() || e.target?.isContentEditable ||
      e.target?.closest?.("input,textarea,select,[role=textbox]") || e.ctrlKey || e.altKey || e.metaKey) {
    sequence = ""; return;
  }
  if (e.repeat || e.isComposing) return;
  const now = performance.now();
  if (now - lastLetter > 1800) sequence = "";
  lastLetter = now;
  const k = e.key.toLowerCase();
  sequence = "debug".startsWith(sequence + k) ? sequence + k : k === "d" ? k : "";
  if (sequence !== "debug" || globalThis.prototypeContent) return;
  sequence = ""; e.preventDefault(); e.stopImmediatePropagation();
  const controller = film = new AbortController();
  stopLobbyPreview(); audio.init(); audio.stopMusic();
  const finish = () => {
    if (film !== controller) return;
    film = null; controller.abort();
    if (state === "lobby") audio.startMusic();
  };
  import("./morne/story.js").then(({play}) => play({
    skin: net.me?.skin || "default", player: net.me?.id || net.me?.name, audio, signal: controller.signal, finish,
  })).catch(err => { console.error(err); finish(); });
}, true);

function stopLobbyPreview() {
  lobbyChar?.cancelEmote();
  lobbyDance?.(); lobbyDance = null;
  for(const lm of lobbyMembers.values()){lm.stopDance?.();lm.stopDance=null;}
  closeLobbyWheel();
}
function enterLobby() {
  stopLobbyPreview();
  if (gpuPace.sampling) { gpuPace.resetSampling(performance.now()); gpuPace.kick = 60; }
  idleElapsed = 1 / 480;
  state = "lobby"; show("lobby"); document.body.classList.remove("rehearse"); $("lobby").inert = false; show("hud", false); document.body.classList.remove("menu-open", "ingame"); show("musicBtn"); paintMusicBtn();
  camera.far = CAM_FAR; camera.updateProjectionMatrix(); // la carte raccourcit la portée de la caméra (120 m après la Décharge)
  audio.stopAmbience(); audio.startMusic(); refreshFriends(); if (tabShown("shop")) renderShop();
  net.setStatus("lobby"); try { net.social?.send("me:get"); } catch {}
  renderSkinDetail(); refreshParty(); requestPublic(); syncLobbyMembers(); preloadSelectedMap();
  if (settings.seenPatch !== PATCH.version) setTimeout(() => { if (state === "lobby" && $("patchModal").classList.contains("hidden")) openPatch(); }, 1500); // notes de la mise à jour, une fois
  if (pendingMove) { const m = pendingMove; pendingMove = null; setTimeout(() => switchServer(m.server, m.leader ? m : null), 400); }
  renderServerChip();
}

// Les écouteurs, les images déjà décodées et le défilement restent en place
// lorsque les données envoyées par le serveur ne changent pas.
const markup = new WeakMap();
function refreshMarkup(id, html) {
  const root = $(id);
  if (markup.get(root) === html && root.hasChildNodes()) return false;
  root.innerHTML = html;
  markup.set(root,html);
  return true;
}
/** Fin d'un essai (casier, boutique) : le perso du salon reprend ce qui est vraiment équipé. */
function endPreview() {
  previewSkin = null; orientPreview(false); clearShowcase();
  lobbyChar?.cancelEmote(); lobbyDance?.(); lobbyDance = null;
  lobbyChar?.setSkin(net.me?.skin || "default"); lobbyChar?.setBag(net.me?.bag); lobbyChar?.setWeapon("fists");
  tryPose();
}
/** Ferme la fiche de la boutique. */
function closeShopItem() { shopSel = null; giftInfo = null; giftArm = null; show("shopDetail", false); endPreview(); if (tabShown("shop")) renderShop(); }
document.querySelectorAll(".tab").forEach(t => t.onclick = () => {
  if (document.body.dataset.tab === "skins" && lockCat) { endPreview(); renderSkinDetail(); } // sinon le sac, le revêtement ou l'emote essayés restaient dans la boutique et le passe
  if (document.body.dataset.tab === "pass") passe.fermer();
  if (document.body.dataset.tab === "cochons" && t.dataset.tab !== "cochons") passeCochons.fermer();
  if (document.body.dataset.tab !== t.dataset.tab) orientPreview(false);
  document.body.dataset.tab = t.dataset.tab;
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b === t));
  for (const k of ["play", "skins", "quests", "shop", "pass", "cochons", "piaule", "skills"]) show("tab-" + k, t.dataset.tab === k); show("partyPanel", t.dataset.tab === "play"); audio.play("click");
  if (t.dataset.tab === "skins") { lockCat = null; renderLocker(); }
  if (t.dataset.tab === "piaule") menuP.ouvrir(); else menuP.fermer();
  if (t.dataset.tab === "pass") passe.ouvrir();
  if (t.dataset.tab === "skills") { skillSel = null; renderSkillsTab(); }
  if (t.dataset.tab !== "pass" && t.dataset.tab !== "skins" && t.dataset.tab !== "shop") { lobbyChar?.setWeapon("fists"); lobbyChar?.setBag(net.me?.bag); }
  clearShowcase(); tryPose();
  if (t.dataset.tab !== "shop" && t.dataset.tab !== "skins" && t.dataset.tab !== "pass") { lobbyChar?.cancelEmote(); lobbyDance?.(); lobbyDance = null; } // l'emote d'essai s'arrête quand on quitte la boutique / le casier / le passe
  if (t.dataset.tab === "shop") { renderShop(); if (!shop || shop.next <= Date.now() || performance.now()-shopReceived>15000) net.social?.send("shop:get"); } else if (shopSel) { shopSel = null; show("shopDetail", false); lobbyChar?.cancelEmote(); lobbyDance?.(); lobbyDance = null; lobbyChar?.setSkin(net.me?.skin || "default"); lobbyChar?.setBag(net.me?.bag); lobbyChar?.setWeapon("fists"); }
  checkNewDay(); if (t.dataset.tab === "cochons") passeCochons.ouvrir(); if (t.dataset.tab === "pass" || t.dataset.tab === "cochons") paintBadges();
  if (t.dataset.tab === "quests") { renderQuests(); try { localStorage.setItem("proto.questsSeen", String((net.me?.quests || []).length)); } catch {} show("questsBadge", false); }
  if (t.dataset.tab !== "skins") styleLocker.close(true);
  if (t.dataset.tab !== "skins" && previewSkin) { previewSkin = null; lobbyChar?.setSkin(net.me?.skin || "default"); renderSkinDetail(); }
});
/** Minuit est passé au salon : les quêtes du jour et de la semaine affichées sont périmées, on redemande le compte. */
function checkNewDay() { const me = net.me; if (state === "lobby" && me && (Date.now() > me.daily?.ends || Date.now() > me.weekly?.ends)) try { net.social?.send("me:get"); } catch {} }
setInterval(checkNewDay, 30000);
$("playerChip").onclick = () => { audio.play("click"); openMyProfile(); };
// ---------- Vitrine 3D : bannière ou tag qui flotte à côté du perso (casier, boutique) ----------
let showcase = null;
/** Pose de salon à l'essai (boutique, casier, passe) ; null : celle qui est équipée. */
let posePreview = null;
function tryPose(id) { posePreview = id || null; lobbyChar?.setLobbyIdle(posePreview || net.me?.pose || "none"); }
/** Dessine du HTML/CSS dans une image (SVG foreignObject) : les dégradés CSS des bannières et les tags tels qu'à l'écran. */
function htmlToCanvas(html, w, h) {
  return new Promise(res => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif">${html}</div></foreignObject></svg>`;
    const img = new Image(); img.onload = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(img, 0, 0); res(c); }; img.onerror = () => res(null);
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
}
function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
async function bannerCanvas(id) {
  const b = BANNERS.find(x => x.id === id); if (!b) return null; const W = 768, H = 256;
  if (!b.img) return htmlToCanvas(`<div style="width:${W}px;height:${H}px;background:${b.css}"></div>`, W, H);
  const im = await loadImg(b.img); if (!im) return null; const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const k = Math.max(W / im.width, H / im.height), sw = W / k, sh = H / k, [px, py] = (b.pos || "center").split(" ").map(v => v === "center" ? 0.5 : parseFloat(v) / 100 || 0.5);
  g.drawImage(im, (im.width - sw) * px, (im.height - sh) * (py ?? 0.5), sw, sh, 0, 0, W, H); return c;
}
function clearShowcase() { if (!showcase) return; showcase.group.removeFromParent(); showcase.group.traverse(o => { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m?.map?.dispose(); m?.dispose?.(); }); }); showcase = null; }
async function showShowcase(kind, id) {
  const key = kind + ":" + id; if (showcase?.key === key) return; clearShowcase(); if (!lobby) return;
  const token = showcase = { key, group: new THREE.Group(), t: 0 };
  const rar = kind === "banner" ? BANNERS.find(b => b.id === id)?.rar : TAGS.find(t => t.id === id)?.rar, rc = new THREE.Color(PRAR_COL[rar] || "#888");
  // tag : pastille dessinée avec des styles en ligne (la feuille de style du jeu ne s'applique pas dans l'image)
  let tagW = 0; const T = TAGS.find(t => t.id === id);
  if (kind === "tag" && T) { const g = document.createElement("canvas").getContext("2d"); g.font = "800 74px Arial, sans-serif"; tagW = Math.ceil(g.measureText(T.name).width + 74 * 1.25 + 22 + 110); }
  const cv = kind === "banner" ? await bannerCanvas(id) : T ? await htmlToCanvas(`<div style="box-sizing:border-box;width:${tagW}px;height:150px;display:flex;align-items:center;justify-content:center;gap:22px;border-radius:75px;background:${T.bg};color:${T.fg || "#fff"};font:800 74px Arial,sans-serif;letter-spacing:2px;text-shadow:0 4px 8px rgba(0,0,0,.35);white-space:nowrap"><span>${T.icon}</span><span>${pesc(T.name)}</span></div>`, tagW, 150) : null;
  if (showcase !== token || !cv) return;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const W = kind === "banner" ? 1.5 : 1.3, H = kind === "banner" ? 0.5 : 0.32, D = kind === "banner" ? 0.05 : 0.08;
  const side = new THREE.MeshStandardMaterial({ color: kind === "tag" && /^#/.test(TAGS.find(t => t.id === id)?.bg || "") ? new THREE.Color(TAGS.find(t => t.id === id).bg).multiplyScalar(0.6) : rc, metalness: 0.7, roughness: 0.3, emissive: rc, emissiveIntensity: rar === "super" ? 0.6 : 0.25 });
  const front = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.1, transparent: kind === "tag", alphaTest: kind === "tag" ? 0.05 : 0 });
  if (kind === "banner") {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.06, H + 0.06, D), [side, side, side, side, front, side]); slab.castShadow = true; token.group.add(slab);
  } else { // tag : pastille en relief (bloc arrondi épais + face imprimée devant et derrière)
    const h = 0.3, w = h * tagW / 150, r = h / 2, sh = new THREE.Shape();
    sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2); sh.lineTo(-w / 2 + r, h / 2); sh.absarc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5);
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 3, curveSegments: 24 }), side); body.position.z = -0.035; body.castShadow = true; token.group.add(body);
    for (const [z, ry] of [[0.051, 0], [-0.051, Math.PI]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), front); f.position.z = z; f.rotation.y = ry; token.group.add(f); }
  }
  if (rar === "super") { const glow = new THREE.PointLight(rc, 1.2, 2.5); glow.position.set(0, 0.1, -0.45); token.group.add(glow); }
  token.group.position.set(1.2, 1.55, 0.35); token.group.scale.setScalar(0.01); lobby.scene.add(token.group);
}
function updateShowcase(dt) {
  const S = showcase; if (!S) return; S.t += dt;
  const k = Math.min(1, S.t * 3), e = 1 - Math.pow(1 - k, 3); S.group.scale.setScalar(Math.max(0.01, e * 0.85)); // apparition qui grossit
  S.group.rotation.y = -0.45 + Math.sin(S.t * 0.9) * 0.35; S.group.rotation.x = Math.sin(S.t * 0.6) * 0.06; S.group.position.y = 1.55 + Math.sin(S.t * 1.3) * 0.04;
}
// ---------- Profil : bannière, tag, description, photo, musique ----------
// Mon profil s'affiche comme les autres le voient ; le stylo passe en édition (brouillon), « Confirmer » enregistre.
let profileView = null, myNp = null, npClock = null;
const fmtMs = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function tickNp() { const c = npClock, cur = $("npCur"); if (!c || !cur) return; const pos = Math.min(c.dur, c.pos + (c.playing ? performance.now() - c.t : 0)); cur.textContent = fmtMs(pos); $("npFill").style.width = (pos / c.dur * 100).toFixed(1) + "%"; }
setInterval(tickNp, 250);
function openMyProfile(opts = {}) {
  const me = net.me || {};
  profileView = { mine: true, edit: !!opts.edit, draft: null };
  if (opts.edit) startEdit(opts.set);
  renderProfile(); show("profileModal");
}
function startEdit(set = {}) { const me = net.me || {}; profileView.edit = true; profileView.draft = { name: me.name, banner: me.banner, tag: me.tag ?? "", bio: me.bio || "", pfp: me.pfp || "", ...set }; }
let profilePoll = null;
function openProfileOf(id) { if (id === net.me?.id) return openMyProfile(); profileView = { id, loading: true }; renderProfile(); show("profileModal"); net.social?.send("profile:get", id);
  clearInterval(profilePoll); profilePoll = setInterval(() => { if (profileView?.id === id) net.social?.send("profile:get", id); else clearInterval(profilePoll); }, 1500); } // musique en cours à jour
function closeProfile() { show("profileModal", false); profileView = null; clearInterval(profilePoll); audio.play("close"); }
$("pcClose").onclick = closeProfile;
$("pcNpCover").addEventListener("change", async e => { const f = e.target.files?.[0]; if (!f || !myNp) return; try { const d = await setLocalCover(myNp, f); setNp({ ...myNp, art: d }); toast("Pochette enregistrée pour ce morceau.", "ok"); } catch { toast("Image illisible.", "error"); } });
$("pcPen").onclick = () => { if (!profileView?.mine) return; audio.play("click"); startEdit(); renderProfile(); };
$("profileModal").addEventListener("mousedown", e => { if (e.target.id === "profileModal") closeProfile(); });
function renderProfile() {
  if (!profileView) return;
  const V = profileView, me = net.me || {}, d = V.edit ? V.draft : null;
  const p = V.mine ? { id: me.id, name: d ? d.name : me.name, banner: d ? d.banner : me.banner, tag: d ? d.tag : me.tag, bio: d ? d.bio : me.bio, pfp: d ? d.pfp : me.pfp, stats: me.stats || {}, quests: (me.quests || []).length, np: myNp, online: true, status: game ? "playground" : "lobby" } : V.data;
  show("pcPen", !!V.mine && !V.edit);
  $("pcBanner").setAttribute("style", bannerStyle(p?.banner));
  $("pcPfp").innerHTML = pfpHtml(p || { name: "…" }, 92) + (V.edit ? `<label class="pc-pfp-edit" title="Changer la photo">📷<input id="peFile" type="file" accept="image/*" hidden></label>` : "");
  $("pcName").innerHTML = V.edit ? `<input id="peName" class="pc-name-in" maxlength="16" spellcheck="false" value="${pesc(p.name)}">` : pesc(p?.name || "Chargement…");
  $("pcTag").innerHTML = p ? tagHtml(p.tag) : "";
  $("pcStatus").textContent = !p ? "" : !p.online ? "Hors ligne" : p.status === "playground" ? "En partie" : "Dans le lobby";
  if (V.edit) $("pcBio").innerHTML = `<textarea id="peBio" maxlength="280" rows="3" placeholder="Parle de toi…">${pesc(p.bio)}</textarea><div class="muted pe-count" id="peCount">${p.bio.length}/280</div>`;
  else { $("pcBio").textContent = p?.bio || (V.mine ? "Pas encore de description. Clique le stylo ✎ pour en écrire une." : ""); $("pcBio").classList.toggle("muted", !p?.bio); }
  const np = p?.np; show("pcNp", !!np && !V.edit); show("pcNpCover", !!(V.mine && np?.local && !V.edit));
  if (V.mine && np?.local) $("pcNpCover").innerHTML = `<label class="btn small ghost">🖼️ ${np.art ? "Changer" : "Ajouter"} la pochette de ce fichier local<input id="npCoverIn" type="file" accept="image/*" hidden></label>`;
  if (np) $("pcNp").innerHTML = `${np.art ? `<img src="${np.art}" alt="">` : "<span class='np-ico'>♫</span>"}<div><div class="muted">${np.playing === false ? "⏸ EN PAUSE SUR SPOTIFY" : "EN ÉCOUTE SUR SPOTIFY"}</div><b>${pesc(np.title)}</b><div class="muted">${pesc(np.artist)}</div>${np.album && np.album !== np.title ? `<div class="muted np-album">💿 ${pesc(np.album)}</div>` : ""}${np.ctx?.name && !(np.ctx.type === "album" && np.ctx.name === np.album) ? `<div class="muted np-ctx">${{ playlist: "📃 Playlist", album: "💿 Album", artist: "🎤 Artiste", collection: "💚" }[np.ctx.type]} ${np.ctx.url ? `<a href="${np.ctx.url}" target="_blank" rel="noopener">${pesc(np.ctx.name)}</a>` : pesc(np.ctx.name)}</div>` : ""}</div>${np.url ? `<a href="${np.url}" target="_blank" rel="noopener" class="mini">Écouter</a>` : ""}`;
  if (np && np.dur) { // barre de progression qui avance toute seule (position reçue + temps écoulé)
    npClock = { pos: Math.min(np.pos || 0, np.dur), dur: np.dur, playing: np.playing !== false, t: performance.now() };
    $("pcNp").insertAdjacentHTML("beforeend", `<div class="np-prog"><span id="npCur"></span><div class="np-bar"><div id="npFill"></div></div><span>${fmtMs(np.dur)}</span></div>`); tickNp();
  } else npClock = null;
  const st = p?.stats || {};
  $("pcStats").innerHTML = p && !V.edit ? [["Éliminations", st.kills || 0], ["Parties", st.games || 0], ["Tirs à la tête", st.headshots || 0], ["Meilleure série", st.bestStreak || 0], ["Quêtes", p.quests || 0], ["Points de succès", p.achPts || 0]].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join("") : "";
  show("pcEdit", !!V.edit); if (V.edit) renderProfileEdit();
  if (V.edit) {
    const ta = $("peBio"); ta.addEventListener("input", () => { V.draft.bio = ta.value; $("peCount").textContent = `${ta.value.length}/280`; });
    const ni = $("peName"); ni.addEventListener("input", () => { V.draft.name = ni.value; });
    for (const el of [ta, ni]) el.addEventListener("keydown", e => { e.stopPropagation(); if (e.code === "Escape") el.blur(); }); // Échap : on sort du champ, puis du profil
    $("peFile").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { V.draft.pfp = await shrinkImage(f); audio.play("equip"); renderProfile(); } catch { toast("Image illisible.", "error"); } };
  }
}
function renderProfileEdit() {
  const me = net.me || {}, d = profileView.draft, ub = me.unlocked?.banners || [], ut = me.unlocked?.tags || [];
  const sp = spotifyStatus();
  $("pcEdit").innerHTML = `${d.pfp ? `<div class="pe-row"><button class="btn small ghost" data-pe="nopfp">Retirer la photo</button></div>` : ""}
    <div class="pe-row col"><b>Bannière</b><div class="pe-banners">${BANNERS.filter(b => ub.includes(b.id)).map(b => `<button class="pe-ban ${d.banner === b.id ? "on" : ""}" data-ban="${b.id}" style="${bannerStyle(b.id)};--rc:${PRAR_COL[b.rar]}"><span>${b.name}</span><i>${PRAR_NAME[b.rar]} · ${originOf("banner",b.id).label}</i></button>`).join("")}</div></div>
    <div class="pe-row col"><b>Tag</b><div class="pe-tags"><button class="pe-tag ${!d.tag ? "on" : ""}" data-tag="">Aucun</button>${TAGS.filter(t => ut.includes(t.id)).map(t => `<button class="pe-tag ${d.tag === t.id ? "on" : ""}" data-tag="${t.id}">${tagHtml(t.id, true)}${originLabel("tag",t.id,true)}</button>`).join("")}</div>
      <div class="muted small-note">Débloque d'autres bannières et tags avec les quêtes et la boutique (casier → Profil).</div></div>
    ${spotifyAvailable() ? `<div class="pe-row"><b>Spotify</b>${spotifyLinked() ? `<span class="muted">${sp.state === "ok" ? "✅ connecté, ta musique est visible" : sp.state === "idle" ? "✅ connecté — aucune musique en cours de lecture" : sp.state === "error" ? "⚠️ " + pesc(sp.err) : "connexion…"}</span><button class="btn small ghost" data-pe="spoff">Déconnecter</button>${myNp?.local ? `<label class="btn small ghost">🖼️ ${myNp.art ? "Changer" : "Ajouter"} la pochette de « ${pesc(myNp.title)} »<input id="peCover" type="file" accept="image/*" hidden></label>` : ""}` : `<button class="btn small ghost" data-pe="spon">🎧 Connecter Spotify</button>`}</div>` : ""}
    <div class="pe-actions"><button class="btn ghost" data-pe="cancel">Annuler</button><button class="btn primary" data-pe="ok">✔ CONFIRMER</button></div>`;
}
// la pochette se choisit aussi après un changement de musique (le bouton est alors redessiné)
$("pcEdit").addEventListener("change", async e => { if (e.target.id !== "peCover") return; const f = e.target.files[0]; if (!f || !myNp) return; try { const d = await setLocalCover(myNp, f); setNp({ ...myNp, art: d }); toast("Pochette enregistrée pour ce morceau.", "ok"); } catch { toast("Image illisible.", "error"); } });
$("pcEdit").addEventListener("click", e => {
  const b = e.target.closest("[data-ban],[data-tag],[data-pe]"); if (!b || !profileView?.edit) return; const d = profileView.draft;
  if (b.dataset.ban) { d.banner = b.dataset.ban; audio.play("click"); renderProfile(); }
  else if (b.dataset.tag !== undefined) { d.tag = b.dataset.tag; audio.play("click"); renderProfile(); }
  else if (b.dataset.pe === "nopfp") { d.pfp = ""; renderProfile(); }
  else if (b.dataset.pe === "spon") linkSpotify();
  else if (b.dataset.pe === "spoff") { unlinkSpotify(setNp); renderProfile(); }
  else if (b.dataset.pe === "cancel") { profileView.edit = false; profileView.draft = null; audio.play("back"); renderProfile(); }
  else if (b.dataset.pe === "ok") {
    const me = net.me || {}, name = d.name.trim();
    if (name !== me.name) { if (!/^[\p{L}\p{N}_-]{3,16}$/u.test(name)) { toast("Pseudo : 3 à 16 caractères (lettres, chiffres, _ et -)", "error"); return; } net.social?.send("rename", name); }
    const ch = {}; for (const k of ["banner", "tag", "bio", "pfp"]) if ((d[k] ?? "") !== (me[k] ?? "")) ch[k] = d[k];
    if (Object.keys(ch).length) net.social?.send("profile:set", ch);
    Object.assign(me, ch); profileView.edit = false; profileView.draft = null; audio.play("equip"); if (Object.keys(ch).length) toast("Profil mis à jour.", "ok"); renderProfile(); // pseudo : c'est le serveur qui répond (il peut être déjà pris)
  }
});
let npSent = false;
function setNp(np) { myNp = np; try { net.social?.send("profile:np", np); npSent = !!net.social; } catch {} if (profileView?.mine && !profileView.edit) renderProfile(); else if (profileView?.edit) renderProfileEdit(); }
initSpotify(setNp);
$("myProfileBtn").onclick = () => { closeSettings(); openMyProfile(); };
$("renameForm").onsubmit = e => {
  e.preventDefault(); const v = $("renameInput").value.trim();
  if (!/^[\p{L}\p{N}_-]{3,16}$/u.test(v)) { toast("3 à 16 caractères : lettres, chiffres, _ et -", "error"); return; }
  if (v === net.me?.name) return;
  net.social?.send("rename", v); audio.play("click");
};
$("renameInput").addEventListener("keydown", e => { if (e.code !== "Escape") e.stopPropagation(); });
// ---------- Modes de jeu (menu à part) ----------
const MODE_INFO = { heist: ["Braquage", "Infiltration en équipe : du silence, du butin, aucune alarme"], playground: ["PLAYGROUND", "Map libre avec tes amis invités. Pas d'objectif."], "1v1": ["1 VS 1", "Duel en manches sur une version réduite de la carte."], decharge: ["DÉCHARGE", "Survie aux zombies, seul ou jusqu'à 4."],
  "2v2": ["2 VS 2", "Deux équipes, manches à élimination."], "1v2": ["1 VS 2", "Un contre deux : on vote qui joue seul."],
  reverse: ["ESCALADE INVERSÉE","Du lance-roquettes à la poêle."], dance: ["VALSE DES ARMES","Nouvelle arme toutes les 30 secondes."],
  escalade: ["ESCALADE D'ARMES", "Chacun pour soi : une élimination, une arme de plus. La dernière se joue à la Poêle à frire."], lava: ["LE SOL EST DE LA LAVE", "Événement des fêtes : la lave monte, grimpe toujours plus haut. Le dernier debout gagne."],
  cochon: ["ATTRAPE-COCHON", "Un seul cochon qui cavale. Attrape-le et garde-le 15 secondes dans les bras… s'il est d'accord."] };
let compRounds = 5, compVariant = "";
const rules = $("rulesSelect");
for (const [key, name] of Object.entries({ "": "Sans mutateur", ...MX.mutators })) rules.add(new Option(name, key));
const matchRules = () => ({ format: selectedMode, mutator: rules.value });
$("roulette").onclick = () => {
  const modal = document.createElement("dialog");
  modal.style.cssText = "margin:auto;padding:24px;border:1px solid #50647e;border-radius:20px;background:#101c32;color:white;text-align:center;box-shadow:0 0 0 100vmax #000b";
  modal.innerHTML = '<h2>LA ROUE DU SALON</h2><div style="color:#ffca38">▼</div><canvas width="340" height="340"></canvas><h3>Choisis le tirage</h3><button class="btn" data-spin="map">Carte</button> <button class="btn" data-spin="rule">Mutateur</button> <button class="btn" data-close>Fermer</button>';
  document.body.append(modal); modal.onclose = () => modal.remove(); modal.showModal();
  const wheel = modal.querySelector("canvas"), ctx = wheel.getContext("2d");
  const maps = mapList.filter(m => m.id !== "decharge");
  modal.querySelector('[data-spin="map"]').disabled = selectedMode !== "playground";
  const modes = () => Array.from(rules.options).filter(o => o.value && !o.disabled).map(o => ({ name:o.text, id:o.value }));
  function paint(items) {
    const arc = Math.PI * 2 / items.length;
    ctx.resetTransform(); ctx.translate(170,170); ctx.rotate(-Math.PI/2);
    items.forEach(({name},i) => {
      ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,164,-arc/2,arc/2);
      ctx.fillStyle = ["#3866aa","#663fad","#137879","#af4930","#914582"][i%5]; ctx.fill();
      ctx.strokeStyle="#101c32"; ctx.stroke(); ctx.fillStyle="white"; ctx.font="bold 14px system-ui";ctx.fillText(name,42,5,112); ctx.rotate(arc);
    });
    ctx.beginPath();ctx.arc(0,0,32,0,7);ctx.fillStyle="#ffca38";ctx.fill();
  }
  paint(modes());
  modal.onclick = async e => {
    if (e.target.hasAttribute("data-close")) return modal.close();
    const type = e.target.dataset.spin;
    if (!type || wheel.getAnimations().length) return;
    const items = type === "map" ? maps : modes(); if (!items.length) return;
    const i = Math.floor(Math.random()*items.length), pick = items[i];
    paint(items); audio.play("click");
    const transform = "rotate("+(1800-360*i/items.length)+"deg)";
    await wheel.animate([{transform:"rotate(0deg)"},{transform}],{duration:2200,easing:"cubic-bezier(.1,.75,.18,1)"}).finished;
    if (!modal.open) return;
    wheel.style.transform=transform;
    if (type === "map") { settings.pg.map=pick.id;saveSettings("pg");renderPgOptions(); }
    else { rules.value = pick.id; renderRules(); }
    modal.querySelector("h3").textContent=pick.name; audio.play("equip");
  };
};
/** Météo : une icône par variante de carte. */
const TEMPS = { "": "☀️", snow: "❄️", night: "🌙", storm: "⛈️", cycle: "🌗" };
const MUT_TXT = { "": ["🎯", "Les règles normales."], moon: ["🌙", "On saute très haut et on retombe doucement."], hit: ["💥", "La première touche est la bonne."], heads: ["🎈", "Tout le monde a une tête énorme."], knife: ["🔪", "Pas une seule balle."], rush: ["⚡", "Tout le monde court bien plus vite."], heavy: ["🪨", "On décolle à peine du sol."] };
/** Règles : les mutateurs en cartes, et le résumé affiché dans la colonne. */
function renderRules() {
  const pg = selectedMode === "playground", o = settings.pg;
  $("weaponsModal").classList.toggle("comp", !pg); $("rulesBtn").firstElementChild.textContent = pg ? "RÈGLES ET ARMES" : "MUTATEUR";
  $("rulesCards").innerHTML = [...rules.options].map(r => `<button data-mut="${r.value}" class="${r.value === rules.value ? "on" : ""}" ${r.disabled ? "disabled" : ""}><i>${MUT_TXT[r.value]?.[0] || "🎲"}</i><span><b>${r.text}</b><small>${MUT_TXT[r.value]?.[1] || ""}</small></span></button>`).join("");
  const n = pgCount ?? SPAWNABLE.length, L = [rules.value ? rules.selectedOptions[0].text : "Sans mutateur"]; if (pg) L.push(n === SPAWNABLE.length ? "tous les objets" : `${n} objets sur ${SPAWNABLE.length}`, o.startPistol !== false ? "pistolet au départ" : "mains vides au départ");
  $("rulesSum").textContent = L.join(" · ");
}
function renderMode() {
  const [t, d] = MODE_INFO[selectedMode] || MODE_INFO.playground; $("modeTitle").textContent = t; $("modeDesc").textContent = d;
  const comp = selectedMode !== "playground", dch = selectedMode === "decharge", casse = selectedMode === "heist", ffa = ["reverse","dance"].includes(selectedMode) || MX.FFA.has(selectedMode); show("pgOptions", !comp && (!party || party.leader === net.me?.id)); show("compOptions", comp && !dch && !casse && selectedMode !== "cochon"); show("dchOptions", dch || casse);
  show("mixRules", !dch && !casse && selectedMode !== "cochon" && (!party || party.leader === net.me?.id));
  const knife = rules.querySelector('[value="knife"]'); knife.disabled = selectedMode === "dance";
  if (knife.disabled && rules.value === "knife") rules.value = "";
  renderRules();
  $("roundsSeg").classList.toggle("hidden", ffa); $("roundsSeg").previousElementSibling?.classList.toggle("hidden", ffa); // pas de manches en chacun pour soi
  if (dch) { renderDchOptions(); preloadSelectedMap(); }
  if (casse) renderHeistOptions();
  $("roundsSeg").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.r === compRounds));
  drawMapPreview(settings.pg.map || "conteneur", compVariant);
  $("compVariant").innerHTML = [["", "Normale"], ...Object.entries(VARIANTS)].map(([k, n]) => `<button data-cv="${k}" class="${compVariant === k ? "on" : ""}"><i>${TEMPS[k]}</i>${n}</button>`).join("");
  if (party) refreshParty(); else $("playBtn").textContent = casse ? "INFILTRER" : comp ? "LANCER LE VOTE" : "JOUER";
}
function renderHeistOptions() {
  const L = HEIST.BY_LIEU.get(heistSel?.lieu), lead = !party || party.leader === net.me?.id, inf = heistSel?.inf;
  $("dchOptions").innerHTML = `<div class="hm-sel">${L ? `<img src="${heistImage(L.id)}" alt="" onerror="this.remove()">` : ""}<div><b>${inf ? "Tournée infinie" : pesc(L?.nom || "")}</b><span>${inf ? "Un lieu différent à chaque étage, trois vies" : pesc(HEIST.DIFFS[(heistSel?.diff || 1) - 1].nom) + " · " + (L?.gardes[(heistSel?.diff || 1) - 1] || 0) + " personnes à éviter"}</span></div>${lead ? `<button id="heistChange" class="btn">Changer</button>` : ""}</div>`;
  if (lead) $("heistChange").onclick = () => { audio.play("click"); openHeist(); };
}
$("modeBtn").onclick = () => { audio.play("open"); document.querySelector('.mode-big[data-mode="cochon"]').classList.toggle("hidden", !AC.ouvert()); document.querySelectorAll(".mode-big").forEach(b => b.classList.toggle("on", b.dataset.mode === selectedMode)); show("modesModal"); };
$("modesClose").onclick = () => { audio.play("close"); show("modesModal", false); };
document.querySelectorAll(".mode-big").forEach(b => b.onclick = () => {
  if (b.disabled) return;
  if (globalThis.prototypeContent?.missing(b.dataset.mode)) return;
  if (b.dataset.mode === "morne") { audio.play("error"); b.classList.remove("nope"); void b.offsetWidth; b.classList.add("nope"); toast("Morne Story arrive en 2027. Encore un peu de patience…", "info", { timeout: 2600 }); return; }
  audio.play("click"); show("modesModal", false);
  if (b.dataset.mode === "minuit") { openBis(); return; }
  if (b.dataset.mode === "heist") { openHeist(); return; } // contrats et tournée infinie
  if (b.dataset.mode === "decharge") { openDch(); return; } // le menu Décharge : niveaux, infini, classement
  if (b.dataset.mode === "lava" && !MX.lavaOpen()) { audio.play("error"); toast("L'événement « Le sol est de la lave » est terminé.", "info"); return; }
  if (b.dataset.mode === "cochon" && !AC.ouvert()) { audio.play("error"); toast("Attrape-cochon est terminé : le passe cochons est fini.", "info"); return; }
  if (selectedMode === "decharge" && party?.leader === net.me?.id) net.social?.send("party:dsel", { off: true });
  if (selectedMode === "heist" && party?.leader === net.me?.id) net.social?.send("party:hsel", { off: true });
  selectedMode = b.dataset.mode; renderMode();
});
$("roundsSeg").onclick = e => { const b = e.target.closest("[data-r]"); if (!b) return; compRounds = +b.dataset.r; audio.play("click"); renderMode(); };
$("compVariant").onclick = e => { const b = e.target.closest("[data-cv]"); if (!b) return; compVariant = b.dataset.cv; audio.play("click"); renderMode(); };
// ---------- Décharge : menu (niveaux, Extra, mutation de la semaine, infini, Atelier, classement des amis) ----------
let ultimateCity=false;
const ultimateDraft={walker:5};
let dchSel = null, dchKind = "lvl", dchPick = null, dchLbTab = "inf";
const dchMe = () => net.me?.decharge || { done: 0, best: {}, infWave: 0 };
const dchMut = () => net.me?.dchMut || null;
const fxn = n => (n || 0).toLocaleString("fr-FR");
const ZICON = { dog: "🐕", giant: "🗿", burner: "🔥", spitter: "🤮", bloater: "💣", armored: "🛡️", screamer: "📢", burrower: "⛏️", mother: "👹", crows: "🐦" };
const dchKey = () => dchKind==="city"?"city":dchKind==="ultimate" ? (ultimateCity?"ultimateCity":"ultimate") : dchKind === "xinf" ? "xinf" : dchKind === "inf" ? "inf" : dchKind === "mut" ? "m" + (dchMut()?.wk ?? 0) : dchKind === "extra" ? "x" + (dchPick || 1) : String(dchPick || 1);
let heistSel = null;
function openHeist() { if (globalThis.prototypeContent?.missing("heist")) return; openHeistMenu({ me: net.me, amis: friendsData.friends || [], sel: heistSel, chef: !party || party.leader === net.me?.id, choisir: s => { heistSel = s; if (selectedMode === "decharge") net.social?.send("party:dsel", { off: true }); selectedMode = "heist"; if (party?.leader === net.me?.id) net.social?.send("party:hsel", s); renderMode(); } }); }
function openDch() {
  if (globalThis.prototypeContent?.missing("decharge")) return;
  const me = dchMe(), done = me.done | 0, my = Math.min(DCH.NLEVELS, done + 1);
  dchKind = dchSel?.ultimate ? "ultimate" : dchSel?.city ? "city" : dchSel?.inf ? (dchSel.extra ? "xinf" : "inf") : dchSel?.mut ? "mut" : dchSel?.extra ? "extra" : "lvl";
  if(dchSel?.ultimate){
    ultimateCity=!!dchSel.city;
    for(const t of DCH.ZT)ultimateDraft[t.id]=dchSel.ultimate[t.id]||0;
  }
  dchPick = dchSel?.lvl || (dchKind === "extra" ? Math.max(1, done) : my);
  dchLbTab = dchKey(); renderDch(); show("dchModal"); audio.play("open");
}
function dchRewardChip(r) {
  const art = r.type === "skin" ? skinArt(r.id) : r.type === "banner" ? `<span class="sa-ban mini" style="${bannerStyle(r.id)}"></span>` : r.type === "tag" ? (TAGS.find(t => t.id === r.id)?.icon || "🏷️") : r.type === "emote" ? (EMOTES.find(e => e.id === r.id)?.icon || "💃") : "🖼️";
  const kind = { skin: "Skin", banner: "Bannière", tag: "Tag", emote: "Emote", loading: "Écran de chargement" }[r.type];
  const got = (net.me?.unlocked?.[{ skin: "skins", banner: "banners", tag: "tags", emote: "emotes", loading: "loadings" }[r.type]] || []).includes(r.id);
  return `<span class="dl-chip ${got ? "got" : ""}" title="${kind} ${pesc(r.name)}"><span class="dc-art">${art}</span><span>${kind} · ${originOf(r.type,r.id).label}<b>${pesc(r.name)}</b></span></span>`;
}
function renderDch() {
  const xi = dchKind === "xinf", me = dchMe(), done = me.done | 0, infOk = xi ? me.xdone?.includes(3) : done >= DCH.INF_UNLOCK, lead = !party || party.leader === net.me?.id, xdone = me.xdone || [], M = dchMut(), MU = M && DCH.MUT_BY_ID[M.id];
  const K = $("dchKind"), btn = k => K.querySelector(`[data-dk="${k}"]`);
  K.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.dk === dchKind));
  btn("inf").innerHTML = `♾️ INFINI${done >= DCH.INF_UNLOCK ? "" : " 🔒"}`;
  btn("extra").innerHTML = `☣️ EXTRA${done ? "" : " 🔒"}`;
  btn("mut").innerHTML = `🧬 MUTATION${done >= DCH.MUT_UNLOCK ? (M && !M.won ? ' <i class="dk-new">XP</i>' : "") : " 🔒"}`;
  btn("meta").innerHTML = `🔧 ATELIER <i class="dk-sh">💠 ${fxn(me.shards)}</i>`;
  const skulls = n => n >= 6 ? `<span class="dl-nm">😱 CAUCHEMAR</span>` : "☠".repeat(n) + `<i>${"☠".repeat(5 - n)}</i>`;
  const unlocked=done>=6 && xdone.includes(5);
  btn("ultimate").textContent=unlocked?"ULTIMATE":"🔒 ULTIMATE";
  if(dchKind==="city"){
    $("dchList").innerHTML='<section class="city-card"><h2>APOCALYPSE</h2><b>QUARTIER ZÉRO · SURVIE INFINIE</b><p>Tu as 75 s avant la première vague, puis 55 s entre les assauts. Fouille la crypte et les toits pour charger la surcharge collective. Active les défenses puis renforce-les à l’établi.</p><p>Un chef arrive toutes les trois vagues.</p><small>Double saut · J Ruée · U Grappin · O Frappe au sol · 6 Surcharge</small></section>';
  } else if (dchKind==="ultimate") {
    const list=$("dchList");
    list.innerHTML=unlocked ? '<b>ULTIMATE DÉCHARGE RUN</b><button class="ud-row" data-terrain="1">Terrain · '+(ultimateCity?'Ville — Apocalypse':'Cercle')+' ↔</button><small>Puissance de 1 à 20 · 0 désactive le zombie</small>'+DCH.ZT.filter(t=>ultimateCity||!t.city).map(t=>'<label class="ud-row">'+t.name+'<input type="range" min="0" max="20" data-z="'+t.id+'" value="'+(ultimateDraft[t.id]||0)+'"><output>'+(ultimateDraft[t.id]||0)+'</output></label>').join("") : "<b>🔒 Termine Cauchemar et le niveau 5 en Extra.</b>";
    list.oninput=e=>{if(!e.target.dataset.z)return;ultimateDraft[e.target.dataset.z]=+e.target.value;e.target.nextElementSibling.value=e.target.value;$("dchChoose").disabled=!lead||!DCH.roster(ultimateDraft,ultimateCity);};
  } else if (dchKind === "lvl") {
    $("dchList").innerHTML = DCH.LEVELS.map(L => {
      const ok = L.n <= done + 1, fin = L.n <= done, best = me.best?.[L.n] || 0, sel = dchPick === L.n, rews = L.n === 5 ? DCH.REWARDS : L.n === 6 ? DCH.NIGHTMARE_REWARDS : null;
      const rew = rews ? `<div class="dl-rew"><span class="muted">${fin ? "Débloqué :" : "À débloquer :"}</span>${rews.map(dchRewardChip).join("")}</div>` : "";
      return `<button class="dl-card ${sel ? "on" : ""} ${ok ? "" : "lock"} ${fin ? "done" : ""} ${L.n >= 6 ? "nightmare" : ""}" data-dl="${L.n}">
        <div class="dl-num">${L.n}</div>
        <div class="dl-main"><b>${L.name}</b><span>${L.desc}</span><div class="dl-meta"><em class="dl-skull">${skulls(L.n)}</em>${best ? `<em>🏆 Record : ${fxn(best)}</em>` : ""}${fin ? `<em class="dl-xu">☣️ Extra débloqué</em>` : ""}</div>${rew}</div>
        <div class="dl-side">${fin ? `<div class="dl-st ok">✓ TERMINÉ</div><div class="dl-xp got">XP de 1re victoire<br>obtenue</div>` : ok ? `<div class="dl-st">À FAIRE</div><div class="dl-xp">+${fxn(L.xp)} XP<br><small>à la 1re victoire</small></div>` : `<div class="dl-st lock">🔒</div><div class="dl-xp">Termine le niveau ${L.n - 1}<br><small>+${fxn(L.xp)} XP</small></div>`}</div></button>`;
    }).join("");
  } else if (dchKind === "extra") {
    $("dchList").innerHTML = `<div class="dl-intro">☣️ <b>NIVEAUX EXTRA</b> — le même niveau, avec les zombies Extra mélangés à la horde. Termine un niveau pour débloquer sa version Extra. À la 1re victoire : ${Math.round(DCH.EXTRA_XP * 100)} % de l'XP du niveau.</div>` + DCH.LEVELS.map(L => {
      const ok = L.n <= done, fin = xdone.includes(L.n), best = me.best?.["x" + L.n] || 0, sel = dchPick === L.n, xp = Math.round(L.xp * DCH.EXTRA_XP);
      const zs = DCH.EXTRA_POOL[L.n - 1].map(k => { const T = DCH.ZT[DCH.ZI[k]]; return `<span class="dl-z" title="${pesc(T.name)}">${ZICON[k] || "🧟"}<b>${pesc(T.name)}</b></span>`; }).join("");
      return `<button class="dl-card extra ${sel ? "on" : ""} ${ok ? "" : "lock"} ${fin ? "done" : ""} ${L.n >= 6 ? "nightmare" : ""}" data-dl="${L.n}">
        <div class="dl-num">${L.n}<small>X</small></div>
        <div class="dl-main"><b>${L.n >= 6 ? "Extra Cauchemar" : L.name + " · Extra"}</b><div class="dl-zs">${zs}</div>${best ? `<div class="dl-meta"><em>🏆 Record : ${fxn(best)}</em></div>` : ""}</div>
        <div class="dl-side">${fin ? `<div class="dl-st ok">✓ TERMINÉ</div><div class="dl-xp got">XP obtenue</div>` : ok ? `<div class="dl-st">À FAIRE</div><div class="dl-xp">+${fxn(xp)} XP<br><small>à la 1re victoire</small></div>` : `<div class="dl-st lock">🔒</div><div class="dl-xp">Termine le niveau ${L.n}</div>`}</div></button>`;
    }).join("");
  } else if (dchKind === "mut") {
    const ok = done >= DCH.MUT_UNLOCK, left = M ? Math.max(0, M.ends - Date.now()) : 0, dd = Math.floor(left / 86400000), hh = Math.floor(left / 3600000) % 24, best = M ? me.best?.["m" + M.wk] || 0 : 0, L3 = DCH.LEVELS[DCH.MUT_LEVEL - 1];
    $("dchList").innerHTML = MU ? `<div class="dl-mut ${ok ? "" : "lock"}"><div class="dm-ico">${MU.icon}</div><div class="dm-kick">MUTATION DE LA SEMAINE</div><div class="dm-name">${pesc(MU.name)}</div><p>${pesc(MU.desc)}</p>
      <div class="dm-info"><span>🗓️ Change dans <b>${dd ? dd + " j " : ""}${hh} h</b> (lundi minuit)</span><span>☠ Vagues du niveau ${DCH.MUT_LEVEL} — ${L3.name}</span>${best ? `<span>🏆 Ton record cette semaine : <b>${fxn(best)}</b></span>` : ""}</div>
      ${!ok ? `<div class="di-lock">🔒 Termine le niveau ${DCH.MUT_UNLOCK} pour jouer la mutation</div>` : M.won ? `<div class="dm-xp got">✓ Gagnée cette semaine : l'XP revient lundi avec la prochaine mutation</div>` : `<div class="dm-xp">⭐ +${fxn(DCH.MUT_XP)} XP à la première victoire de la semaine</div>`}</div>` : `<div class="muted">Mutation indisponible pour le moment.</div>`;
  } else if (dchKind === "meta") {
    const sh = me.shards || 0;
    $("dchList").innerHTML = `<div class="dl-intro">🔧 <b>ATELIER</b> — des améliorations permanentes pour toutes tes parties de Décharge, achetées avec les éclats 💠 gagnés à chaque partie (vagues terminées, victoires, plus en Extra). Tu as <b>💠 ${fxn(sh)}</b>.</div><div class="dm-grid">` + DCH.META.map(U => {
      const r = me.meta?.[U.id] | 0, max = U.cost.length, cost = U.cost[r];
      return `<div class="dm-up ${r >= max ? "max" : ""}"><i>${U.icon}</i><div class="dm-main"><b>${pesc(U.name)}</b><span>${pesc(U.desc(Math.max(1, r)))}${r && r < max ? " → " + pesc(U.desc(r + 1)) : ""}</span><div class="dm-pips">${Array.from({ length: max }, (_, i) => `<em class="${i < r ? "on" : ""}"></em>`).join("")}</div></div>
        ${r >= max ? `<div class="dm-max">MAX</div>` : `<button class="btn small ${sh >= cost ? "primary" : ""}" data-meta="${U.id}" ${sh >= cost ? "" : "disabled"}>💠 ${fxn(cost)}</button>`}</div>`;
    }).join("") + "</div>";
  } else {
    $("dchList").innerHTML = `<div class="dl-inf ${infOk ? "" : "lock"}"><div class="di-title">♾️ INFINI${xi ? ' EXTRA' : ''}</div>
      <p>Les vagues ne s'arrêtent jamais (avec une pause entre chacune) : survis le plus longtemps possible. L'établi monte jusqu'au niveau 5, tu peux agrandir le cercle deux fois, et le Démonteur revient toutes les 5 vagues — à plusieurs, plus tard.</p>
      ${infOk ? `<div class="di-best"><div><span>Ton record</span><b>${fxn(me.best?.[xi ? "xinf" : "inf"])}</b></div><div><span>Vagues terminées</span><b>${(xi ? me.xinfWave : me.infWave) || 0}</b></div></div>` : `<div class="di-lock">🔒 Termine le niveau ${DCH.INF_UNLOCK} ${xi ? "en Extra " : ""}pour débloquer le mode Infini</div>`}</div>`;
  }
  const tabs = dchKind==="city" ? [["city","Apocalypse"]] : dchKind==="ultimate" ? [[dchKey(),"Ultimate"]] : xi ? [["xinf","Infini Extra"]] : dchKind === "inf" ? [["inf", "Infini"]] : dchKind === "mut" ? [["m" + (M?.wk ?? 0), "Cette semaine"]] : dchKind === "extra" ? DCH.LEVELS.map(L => ["x" + L.n, L.n >= 6 ? "X-Cauch." : "Extra " + L.n]) : dchKind === "meta" ? [] : DCH.LEVELS.map(L => [String(L.n), L.n >= 6 ? "Cauch." : "Niv. " + L.n]);
  if (tabs.length && !tabs.some(([k]) => k === dchLbTab)) dchLbTab = tabs[0][0];
  $("dchLbTabs").innerHTML = tabs.map(([k, n]) => `<button data-lb="${k}" class="${dchLbTab === k ? "on" : ""}">${n}</button>`).join("");
  const rows = dchKind === "meta" ? [] : [{ ...net.me, dch: me, me: true }, ...(friendsData.friends || [])].map(p => ({ p, s: p.dch?.best?.[dchLbTab] || 0, w: p.dch?.[dchLbTab+"Wave"] || 0 })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 12);
  $("dchLb").innerHTML = dchKind === "meta" ? `<div class="muted lb-empty">Les améliorations de l'Atelier valent pour toutes tes parties de Décharge (niveaux, Extra, mutation, Infini).</div>` : rows.length ? rows.map((x, i) => `<div class="lb-row ${x.p.me ? "me" : ""}"><span class="lb-rank">${i + 1}</span>${pfpHtml(x.p, 34)}<div class="lb-name"><b>${pesc(x.p.name)}</b>${tagHtml(x.p.tag, true)}</div><div class="lb-score"><b>${fxn(x.s)}</b>${["inf","xinf","city","ultimate","ultimateCity"].includes(dchLbTab) ? `<small>vague ${x.w}</small>` : ""}</div></div>`).join("")
    : `<div class="muted lb-empty">Personne n'a encore de score ${dchLbTab === "inf" ? "en Infini" : dchKind === "mut" ? "sur la mutation de cette semaine" : "sur ce niveau"} parmi tes amis. Sois le premier !</div>`;
  const warn = [], lvl = dchPick;
  for (const m of party?.members || []) {
    if (m.id === net.me?.id || m.spec) continue;
    if (xi && !m.xinf) warn.push(pesc(m.name)+" doit terminer le niveau 3 en Extra.");
    if (dchKind === "inf" && !m.dinf) warn.push(`${pesc(m.name)} n'a pas terminé le niveau ${DCH.INF_UNLOCK} : le mode Infini est impossible.`);
    if (dchKind === "lvl" && m.dlvl < lvl) warn.push(`${pesc(m.name)} est niveau ${m.dlvl} et va lancer le niveau ${lvl} (une victoire ne lui débloquera que son niveau suivant).`);
  }
  const canPick = dchKind==="city" || (dchKind==="ultimate" ? unlocked && !!DCH.roster(ultimateDraft,ultimateCity) : xi || dchKind === "inf" ? infOk && !warn.length : dchKind === "mut" ? done >= DCH.MUT_UNLOCK && !!MU : dchKind === "extra" ? !!dchPick && dchPick <= done : dchKind === "lvl" ? !!dchPick && dchPick <= done + 1 : false);
  $("dchWarn").innerHTML = (lead ? "" : `<div>Seul le chef du salon peut choisir le niveau.</div>`) + warn.map(w => `<div>⚠️ ${w}</div>`).join("");
  $("dchChoose").disabled = !lead || !canPick; $("dchChoose").classList.toggle("hidden", dchKind === "meta");
}
function renderDchOptions() {
  const me = dchMe(), my = Math.min(DCH.NLEVELS, (me.done | 0) + 1), sel = dchSel || { lvl: my }, lead = !party || party.leader === net.me?.id, M = dchMut(), MU = M && DCH.MUT_BY_ID[M.id];
  const L = sel.inf || sel.mut ? null : DCH.LEVELS[Math.min(DCH.NLEVELS, sel.lvl || 1) - 1], key = sel.city ? (sel.ultimate?"ultimateCity":"city") : sel.ultimate ? "ultimate" : sel.inf ? (sel.extra ? "xinf" : "inf") : sel.mut ? "m" + (M?.wk ?? 0) : (sel.extra ? "x" : "") + L.n, best = me.best?.[key] || 0;
  const title = sel.city ? (sel.ultimate?"ULTIMATE · VILLE":"APOCALYPSE") : sel.ultimate ? "ULTIMATE DÉCHARGE RUN" : sel.inf ? (sel.extra ? "☣ INFINI EXTRA" : "♾️ INFINI") : sel.mut ? `🧬 MUTATION · ${(MU?.name || "").toUpperCase()}` : `${sel.extra ? "☣️ EXTRA · " : ""}${L.n >= 6 ? "😱 CAUCHEMAR" : `NIVEAU ${L.n} · ${L.name.toUpperCase()}`}`;
  const waves=me[key+"Wave"]||0;
  $("modeDesc").textContent = sel.city ? "Survie urbaine · Fouille, répare et défends le quartier." : sel.inf ? "Mode Infini — jusqu'à ce que la horde gagne." : sel.mut ? `Mutation de la semaine — ${MU?.name || ""} · 5 vagues` : `${sel.extra ? "Extra · " : ""}${L.n >= 6 ? "Cauchemar" : `Niveau ${L.n} — ${L.name}`} · 5 vagues`;
  const info = sel.inf ? `Record · ${fxn(me.best?.[key])} · ${waves} vague${waves>1?"s":""}`
    : sel.mut ? `${best ? `Record ${fxn(best)}` : "Pas encore de record cette semaine"} · ${M?.won ? "XP déjà gagnée cette semaine" : `+${fxn(DCH.MUT_XP)} XP à la 1re victoire`}`
    : sel.extra ? `${best ? `Record ${fxn(best)}` : "Pas encore de record"} · ${(me.xdone || []).includes(L.n) ? "terminé" : `+${fxn(Math.round(L.xp * DCH.EXTRA_XP))} XP à la 1re victoire`}`
    : `${best ? `Record ${fxn(best)}` : "Pas encore de record"}${L.n > (me.done | 0) ? ` · +${fxn(L.xp)} XP à la 1re victoire` : " · terminé"}`;
  const warn = !sel.inf && !sel.mut && !sel.extra && sel.lvl > my ? `<div class="dch-optwarn">⚠️ Tu es niveau ${my} et tu vas lancer le niveau ${sel.lvl}. Une victoire ne débloquera que ton niveau ${Math.min(DCH.NLEVELS, my + 1)}.</div>`
    : sel.inf && !sel.city && (me.done | 0) < DCH.INF_UNLOCK ? `<div class="dch-optwarn">⚠️ Tu n'as pas terminé le niveau ${DCH.INF_UNLOCK} : impossible de jouer en Infini.</div>`
    : sel.mut && (me.done | 0) < DCH.MUT_UNLOCK ? `<div class="dch-optwarn">⚠️ Termine le niveau ${DCH.MUT_UNLOCK} pour jouer la mutation.</div>`
    : sel.extra && L.n > (me.done | 0) ? `<div class="dch-optwarn">⚠️ Le niveau ${L.n} n'est pas terminé : sa version Extra est verrouillée.</div>` : "";
  $("dchOptions").innerHTML = `<div class="section-label">DÉCHARGE</div><div class="dch-opt"><b>${title}</b><span>${info}</span></div>${warn}${lead ? `<button class="btn small ghost dch-change" id="dchChange">CHANGER DE NIVEAU ▸</button>` : `<div class="muted pg-note">Le chef du salon choisit le niveau.</div>`}`;
  if (lead) $("dchChange").onclick = () => { audio.play("click"); openDch(); };
}
$("dchClose").onclick = () => { audio.play("close"); show("dchModal", false); };
$("dchModal").addEventListener("mousedown", e => { if (e.target.id === "dchModal") { audio.play("close"); show("dchModal", false); } });
$("dchKind").onclick = e => {
  const b = e.target.closest("[data-dk]"); if (!b) return; const done = dchMe().done | 0;
  if (b.dataset.dk === "extra" && !done) { audio.play("error"); toast("Termine le niveau 1 pour débloquer le premier niveau Extra.", "info"); return; }
  dchKind = b.dataset.dk;
  if (dchKind === "extra" && (!dchPick || dchPick > done)) dchPick = Math.max(1, done);
  if (dchKind === "lvl" && (!dchPick || dchPick > done + 1)) dchPick = Math.min(DCH.NLEVELS, done + 1);
  dchLbTab = dchKey(); audio.play("click"); renderDch();
};
$("dchList").onclick = e => {
  if(e.target.closest("[data-terrain]")){ultimateCity=!ultimateCity;dchLbTab=dchKey();renderDch();return;}
  const mt = e.target.closest("[data-meta]"); if (mt) { if (mt.disabled) { audio.play("error"); return; } audio.play("click"); net.social?.send("dch:meta", mt.dataset.meta); return; }
  const b = e.target.closest("[data-dl]"); if (!b) return; const n = +b.dataset.dl, done = dchMe().done | 0;
  if (dchKind === "extra" ? n > done : n > done + 1) { audio.play("error"); toast(dchKind === "extra" ? `Termine le niveau ${n} pour débloquer sa version Extra.` : `Termine le niveau ${n - 1} pour débloquer celui-ci.`, "info"); return; }
  dchPick = n; dchLbTab = dchKey(); audio.play("click"); renderDch();
};
$("dchLbTabs").onclick = e => { const b = e.target.closest("[data-lb]"); if (!b) return; dchLbTab = b.dataset.lb; audio.play("click"); renderDch(); };
$("dchChoose").onclick = () => {
  dchSel = dchKind==="city" ? {inf:true,city:true} : dchKind==="ultimate" ? {inf:true,city:ultimateCity,ultimate:DCH.roster(ultimateDraft,ultimateCity)} : dchKind === "xinf" ? { inf:true, extra:true } : dchKind === "inf" ? { inf: true } : dchKind === "mut" ? { mut: true } : dchKind === "extra" ? { lvl: dchPick, extra: true } : { lvl: dchPick };
  selectedMode = "decharge"; audio.play("equip"); show("dchModal", false);
  if (party && party.leader === net.me?.id) net.social?.send("party:dsel", dchSel);
  renderMode();
};
// ---------- Vote (carte + joueur seul en 1v2) ----------
let vote = null, voteTimer = 0;
function renderVote() {
  show("voteBox", !!vote); if (!vote) { clearInterval(voteTimer); return; }
  const meId = net.me?.id, mine = vote.maps[meId], canVote = vote.players.some(p => p.id === meId), counts = {};
  for (const m of Object.values(vote.maps)) counts[m] = (counts[m] || 0) + 1;
  $("voteTitle").textContent = `${MODE_INFO[vote.mode]?.[0] || vote.mode} — VOTE DE LA CARTE${canVote ? "" : " (spectateur)"}`;
  show("voteCancel", party?.leader === meId);
  const cards = [{ id: "random", name: "Aléatoire", desc: "La carte est tirée au sort" }, ...(vote.mode === "cochon" ? AC.CARTES.map(c => ({ id: c.id, name: c.nom, art: c.art })) : mapList.filter(m => vote.mode !== "lava" || MX.LAVA.maps.includes(m.id)))];
  $("voteMaps").innerHTML = cards.map(m => { const a = m.id === "random" ? ["🎲", "#4a3a8a", "#1a142a"] : m.art || MAP_ART[m.id] || ["🗺️", "#2a3340", "#151a20"];
    return `<button class="map-card ${mine === m.id ? "on" : ""}" data-vmap="${m.id}" ${canVote ? "" : "disabled"} style="--m1:${a[1]};--m2:${a[2]}"><i class="map-art">${a[0]}</i><b>${m.name}</b><span>${m.id === "random" ? m.desc : ""}</span>${counts[m.id] ? `<span class="vc">${counts[m.id]}</span>` : ""}</button>`; }).join("");
  show("voteSolo", vote.mode === "1v2");
  if (vote.mode === "1v2") { const sc = {}; for (const x of Object.values(vote.solo)) sc[x] = (sc[x] || 0) + 1;
    $("voteSolo").innerHTML = `<b>Qui joue seul ?</b>` + vote.players.map(p => `<button data-vsolo="${p.id}" class="${vote.solo[meId] === p.id ? "on" : ""}" ${canVote ? "" : "disabled"}>${String(p.name).replace(/[<>&]/g, "")}${sc[p.id] ? ` · ${sc[p.id]}` : ""}</button>`).join(""); }
  clearInterval(voteTimer); const tick = () => { $("voteTimer").textContent = `${Math.max(0, Math.ceil((vote?.ends - Date.now()) / 1000))} s`; }; tick(); voteTimer = setInterval(tick, 500);
}
$("voteBox").addEventListener("click", e => {
  const m = e.target.closest("[data-vmap]"), so = e.target.closest("[data-vsolo]");
  if (m) { audio.play("click"); net.social?.send("vote:cast", { map: m.dataset.vmap }); }
  if (so) { audio.play("click"); net.social?.send("vote:cast", { solo: so.dataset.vsolo }); }
});
window.__specToggle = on => net.social?.send("party:spectate", on);
$("voteCancel").onclick = () => { audio.play("back"); net.social?.send("vote:cancel"); };
// JOUER : on se déclare « prêt » ; quand tout le salon l'est, le serveur demande au chef de lancer (launchParty)
$("playBtn").onclick = () => {
  if (globalThis.prototypeContent?.missing(selectedMode)) return;
  if (!party) return;
  if (party.roomId) { audio.play("play"); joinGame(party.roomId); return; } // partie déjà en cours : on la rejoint
  const meReady = party.members.find(m => m.id === net.me?.id)?.ready;
  audio.play(meReady ? "back" : "play"); net.social?.send("party:ready", !meReady);
};
async function launchParty() {
  if (globalThis.prototypeContent?.missing(selectedMode)) return;
  if (!party) return;
  if (selectedMode === "decharge") { // Décharge : le serveur vérifie les niveaux débloqués, puis le chef crée la partie
    if (party.leader !== net.me?.id) { if (party.roomId) { audio.play("play"); joinGame(party.roomId); } else { audio.play("error"); toast("Le chef du salon lance la partie.", "info"); } return; }
    audio.play("play"); net.social?.send("dch:start", dchSel?.inf ? { inf: true, extra: !!dchSel.extra, city:!!dchSel.city, ultimate:dchSel.ultimate } : dchSel?.mut ? { mut: true } : { lvl: dchSel?.lvl || DCH.levelOfAcc(net.me), extra: !!dchSel?.extra }); return;
  }
  if (selectedMode === "heist") { // braquage : le serveur vérifie le contrat, puis le chef ouvre le lieu
    if (party.leader !== net.me?.id) { if (party.roomId) { audio.play("play"); joinGame(party.roomId); } else { audio.play("error"); toast("Le chef du salon lance la partie.", "info"); } return; }
    audio.play("play"); net.social?.send("heist:start", heistSel || { lieu: HEIST.LIEUX[0].id, diff: 1 }); return;
  }
  if (selectedMode !== "playground") { // modes : le chef lance le vote
    if (party.leader !== net.me?.id) { if (party.roomId) { audio.play("play"); joinGame(party.roomId); } else { audio.play("error"); toast("Le chef du salon lance la partie.", "info"); } return; }
    audio.play("play"); net.social?.send("vote:start", { mode: ["reverse","dance"].includes(selectedMode) ? "escalade" : selectedMode, rounds: compRounds, variant: compVariant }); return;
  }
  const leader = party.leader === net.me?.id; if (!leader) return;
  audio.play("play"); showGameLoading(settings.pg.map || "conteneur", settings.pg.variant || "");
  try {
    const room = await net.createPlayground({ privacy: party.privacy, ...playgroundOptions(), ...matchRules() });
    enterGame(room);
    net.social?.send("party:start", { roomId: room.roomId });
  } catch (e) { loading(false); $("gameLoading").classList.add("hidden"); toast("Impossible de créer la partie : " + (e?.message || e), "error"); }
}
$("friendsBtn").onclick = () => { audio.play("click"); openPanel("friends"); };
$("settingsBtn").onclick = () => { audio.play("click"); openSettings(); };
$("partyInviteBtn").onclick = () => { audio.play("click"); openPanel("friends"); };
$("partyLeaveBtn").onclick = () => { audio.play("back"); net.social?.send("party:leave"); };
$("pubRefresh").onclick = () => { audio.play("click"); requestPublic(); };
for (const id of ["privacySeg", "privacySeg2"]) $(id).addEventListener("click", e => {
  const v = e.target.closest("button")?.dataset.v; if (!v || !party || party.leader !== net.me?.id) return;
  audio.play("click"); net.social?.send("party:privacy", v);
});
document.addEventListener("mouseover", e => { const b = e.target.closest?.("button:not(:disabled)"); if (b && !b.contains(e.relatedTarget)) audio.play("hover"); });

function requestPublic() { if (state === "lobby") net.social?.send("parties:list"); }
setInterval(requestPublic, 6000);

// ---------- Aperçu des effets d'élimination et des traînées dans le salon ----------
let lobbyFx = null, cosPrev = null; const cosPos = new THREE.Vector3();
function previewCosmetic(cat, id, x = 1.35) {
  if (!lobby || !lobbyChar) return;
  lobbyFx ||= new Effects(lobby.scene, null);
  if (cat === "killfx") { if (id !== "none") { lobbyFx.killEffect(id, new THREE.Vector3(x, 1.1, 0.4)); audio.killfx(id, { vol: 0.8 }); } cosPrev = null; }
  else { cosPrev = { id, t: 2.4, n: 0 }; lobbyChar.playEmote?.("victory"); audio.play("jetpack", { vol: 0.5 }); }
}
function updateCosPreview(dt) {
  if (!lobbyFx) return;
  if (cosPrev) { cosPrev.t -= dt; for (; cosPrev.n < (2.4 - cosPrev.t) * 27 && cosPrev.n < 64; cosPrev.n++) { const k = cosPrev.n / 64, a = 2.2 - k * 11.5, r = lobbyChar.root.position; lobbyFx.jetFlame(cosPos.set(r.x + Math.sin(a) * 1.05, r.y + .55 + k * 1.75, r.z + Math.cos(a) * 1.05), cosPrev.id === "none" ? undefined : cosPrev.id, cosPrev.n); } if (cosPrev.t <= 0) cosPrev = null; }
  lobbyFx.update(dt); syncBatches(lobby.scene);
}
// ---------- Activité du salon : stand de tir ----------
let range = null;
$("rangeBtn").addEventListener("click", () => {
  if (!lobby || !lobbyChar || state !== "lobby") return;
  range ||= new LobbyRange({ scene: lobby.scene, camera, char: lobbyChar, canvas, hud: $("rangeHud"), onEnd: showRangeEnd });
  stopLobbyPreview?.(); range.start();
});
function showRangeEnd(r) {
  const prev = net.me?.stats?.rangeBest || 0, rec = r.score > prev, acc = r.shots ? Math.round(r.hits / r.shots * 100) : 0;
  net.social?.send("range:score", r); if (net.me) { net.me.stats ||= {}; net.me.stats.rangeBest = Math.max(prev, r.score); }
  const board = [{ name: net.me?.name || "Moi", s: Math.max(prev, r.score), me: true }, ...(friendsData.friends || []).filter(f => f.range > 0).map(f => ({ name: f.name, s: f.range }))].sort((a, b) => b.s - a.s).slice(0, 8);
  const el = document.createElement("div"); el.className = "range-end";
  el.innerHTML = `<div class="re-card"><div class="ffa-kick">STAND DE TIR</div><h2>${r.score.toLocaleString("fr-FR")} <small>points</small></h2>${rec ? `<div class="re-rec">🏆 NOUVEAU RECORD${prev ? ` (avant : ${prev.toLocaleString("fr-FR")})` : ""}</div>` : `<div class="muted">Record : ${prev.toLocaleString("fr-FR")}</div>`}
    <div class="re-stats"><div><b>${r.hits}</b><small>cibles</small></div><div><b>${acc} %</b><small>précision</small></div><div><b>${r.combo}</b><small>meilleure série</small></div></div>
    ${board.length > 1 ? `<div class="re-board"><div class="q-tier">CLASSEMENT DES AMIS</div>${board.map((b, i) => `<div class="${b.me ? "me" : ""}"><span>${i + 1}</span><b></b><em>${b.s.toLocaleString("fr-FR")}</em></div>`).join("")}</div>` : `<div class="muted re-solo">Tes amis apparaîtront ici avec leur meilleur score.</div>`}
    <div class="re-btns"><button class="btn primary" id="rangeAgain">REJOUER</button><button class="btn ghost" id="rangeQuit">QUITTER</button></div></div>`;
  el.querySelectorAll(".re-board b").forEach((b, i) => { b.textContent = board[i].name; });
  document.body.appendChild(el);
  el.querySelector("#rangeAgain").onclick = () => { audio.play("click"); el.remove(); range.stop(); range.start(); };
  el.querySelector("#rangeQuit").onclick = () => { audio.play("close"); el.remove(); range.stop(); };
}
/** Tchat du groupe (salon) : visible quand on est au moins deux. */
const partyLog = [];
let partyLogOf = null;
onSettingsChange(k => { if (k === "chat") refreshParty(); });
function addPartyChat(m) {
  if (settings.chat === false) return;
  partyLog.push(m); if (partyLog.length > 50) partyLog.shift();
  const el = $("partyChatLog"), line = document.createElement("div"); line.className = "pc-line" + (m.id === net.me?.id ? " me" : "");
  line.innerHTML = `<b></b> <span></span>`; line.querySelector("b").textContent = m.name; line.querySelector("span").textContent = m.text;
  el.appendChild(line); while (el.children.length > 50) el.firstChild.remove(); el.scrollTop = el.scrollHeight;
  if (m.id !== net.me?.id) audio.play("hover", { vol: 0.6 });
}
$("partyChatInput").addEventListener("keydown", e => {
  e.stopPropagation();
  if (e.code === "Enter" || e.code === "NumpadEnter") { e.preventDefault(); const t = e.target.value.replace(/\s+/g, " ").trim(); if (t) net.social?.send("chat:party", { text: t }); e.target.value = ""; }
  if (e.code === "Escape") e.target.blur();
});
function refreshParty() {
  if (!party) return;
  if (partyLogOf !== party.id) { if (partyLogOf) { partyLog.length = 0; $("partyChatLog").replaceChildren(); } partyLogOf = party.id; } // nouveau groupe : pas la conversation de l'ancien
  show("partyChat", party.members.length > 1 && settings.chat !== false);
  const me = net.me?.id, leader = party.leader === me;
  const kick = m => net.social?.send("party:kick", m.id);
  renderParty($("partyMembers"), party, me, kick); renderParty($("partyMembers2"), party, me, kick);
  for (const id of ["privacySeg", "privacySeg2"]) $(id).querySelectorAll("button").forEach(b => { b.classList.toggle("on", b.dataset.v === party.privacy); b.disabled = !leader; });
  show("partyLeaveBtn", party.members.length > 1); renderPgOptions();
  const btn = $("playBtn"), mine = party.members.find(m => m.id === me), nReady = party.members.filter(m => m.ready).length, many = party.members.length > 1;
  btn.classList.toggle("waiting", !!mine?.ready && !party.roomId); btn.classList.toggle("ready", !!mine?.ready);
  btn.textContent = party.roomId ? "REJOINDRE LA PARTIE" : mine?.ready ? (many ? `PRÊT ✓  ${nReady}/${party.members.length} — ANNULER` : "PRÊT ✓") : many ? `PRÊT (${nReady}/${party.members.length})` : (selectedMode === "heist" ? "INFILTRER" : selectedMode !== "playground" && selectedMode !== "decharge" ? "LANCER LE VOTE" : "JOUER");
}

// ---------- Skins : fiche du skin essayé (casier), "Sélectionner" seulement si débloqué ----------
let previewSkin = null;
/** Fiche du skin affiché (la liste des skins est celle du casier, celle des styles s'ouvre par-dessus : styles.js). */
// Le passe, les fiches et la recherche du casier partagent les mêmes ensembles.
const originOf = Collections.collection;
function originLabel(type,id,compact=false) {
  if(!id || type==="coins" || type==="pts" || type==="emotepick")return "";
  const item=originOf(type,id);
  return `<span class="origin-label season-${item.season}${compact?" tiny":""}" title="${item.label} · ${item.name}">${item.label}${compact?"":`<span>${item.name}</span>`}</span>`;
}
function searchCosmetic(cat,item,q) {
  if(fold(item.name).includes(q)||fold(item.how).includes(q))return true;
  const origin=originOf(cat,item.id);
  return fold(origin.label+" "+origin.name).includes(q);
}
function renderSkinDetail() {
  const equipped = net.me?.skin || "default", shown = previewSkin || equipped, locked = !ownsStyle(net.me, shown), all = allStyles(shown, net.me);
  $("skinDetailName").textContent = skinFullName(shown);
  $("skinOrigin").innerHTML = originLabel("skin",shown);
  $("skinVarBtn").textContent = `STYLES (${all.filter(id => ownsStyle(net.me, id)).length}/${all.length})`;
  const q = questForReward("skin", shown), need = locked && (skinStyleOf(shown) || PASS.sourceOf("skin",shown)) ? styleLocker.need(shown).text : "";
  $("skinDetailState").innerHTML = shown === equipped ? "Équipé" : locked ? `Verrouillé — aperçu seulement${q ? `<div class="skin-quest">🏆 Quête « ${q.name} » : ${q.desc} (${Math.min(q.n, Math.floor(statValue(q.stat)))} / ${q.n})</div>` : need ? `<div class="skin-quest">${need}</div>` : ""}` : "Débloqué";
  const btn = $("skinSelectBtn");
  btn.disabled = locked || shown === equipped;
  btn.textContent = shown === equipped ? "ÉQUIPÉ" : locked ? "🔒 VERROUILLÉ" : "SÉLECTIONNER";
  styleLocker.render();
}
const styleLocker = new StyleLocker({
  box: $("styleLocker"), me: () => net.me, shown: () => previewSkin || net.me?.skin || "default", sound: n => audio.play(n),
  head: id => skinFace(id), headNow: id => faces.get(id),
  quest: id => { const q = questForReward("skin", id); return q && { name: q.name, desc: q.desc, k: Math.min(1, statValue(q.stat) / q.n) }; },
  preview: id => { previewSkin = id; lobbyChar?.setSkin(id); tryPose("none"); renderSkinDetail(); }, equip: id => selectCharacter(id),
});
$("pinQuest").onclick = () => { if (state !== "lobby") return; document.querySelector('.tab[data-tab="quests"]')?.click(); }; // clic sur la quête épinglée : menu des quêtes
$("skinVarBtn").onclick = () => styleLocker.show();
let louisVoice;
function selectCharacter(id) {
  net.social?.send("skin:select",id);
  if (/^louis(?:_|~|$)/.test(id)) {
    louisVoice ||= new Audio("audio/louis-go.ogg");
    louisVoice.volume=Math.min(1,settings.volMaster*settings.volSfx/10000);
    louisVoice.currentTime=0;
    louisVoice.play().catch(()=>{});
  }
}
$("skinSelectBtn").onclick = () => { if (previewSkin) { selectCharacter(previewSkin); audio.play("click"); } };

// ---------- Quêtes : progression, récompenses (skins et emotes) ----------
const TIER_ORDER = ["easy", "medium", "hard", "epic"];
function questForReward(type, id) { return (net.me?.prog?.quests || []).find(q => q.reward?.type === type && q.reward.id === id) || null; }
let questFilter = "all", questView = "daily", giftInfo = null, giftArm = null; const achView = { cat: "all", st: "all" };
const QUEST_LABEL = { daily: "QUÊTES DU JOUR <span class=\"muted\">— 3 petites quêtes, renouvelées chaque jour à minuit</span>", quests: "QUÊTES <span class=\"muted\">— termine-les en jouant pour débloquer des skins et des emotes (sauvegardé)</span>",
  ach: "SUCCÈS <span class=\"muted\">— tes faits d'armes, pour toujours</span>", maps: "DÉFIS DE CARTE <span class=\"muted\">— trois médailles par carte, la bannière de la carte pour l'or</span>" };
$("questNav").addEventListener("click", e => { const b = e.target.closest("[data-qv]"); if (!b || b.dataset.qv === questView) return; questView = b.dataset.qv; audio.play("click"); renderQuests(); });
$("questView").addEventListener("click", e => {
  const rr = e.target.closest("[data-rr]"); if (rr) { audio.play("click"); net.social?.send("daily:reroll", Number(rr.dataset.rr)); return; }
  const c = e.target.closest("[data-ac]"); if (c) { achView.cat = c.dataset.ac; audio.play("click"); renderQuests(); return; }
  const s = e.target.closest("[data-as]"); if (s) { achView.st = s.dataset.as; audio.play("click"); renderQuests(); }
});
$("questFilter").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; questFilter = b.dataset.qf; $("questFilter").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); audio.play("click"); renderQuests(); });
let questState = "all";
$("questState").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; questState = b.dataset.qs; $("questState").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); audio.play("click"); renderQuests(); });
/** Mods à débloquer présentés comme des quêtes (même progression que l'écran des mods). */
function modQuests() {
  const out = [], unl = net.me?.unlocked?.mods || [];
  for (const id in S.MODS) {

    const m = S.MODS[id];
    for (const kind of m.unlockBy ? Object.keys(m.unlockBy) : [null]) {
      const c = kind ? m.unlockBy[kind] : m.unlock; if (!c) continue;
      const key = kind ? `${id}@${kind}` : id, n = c.n;
      out.push({ id: "mod_" + key, tier: n <= 5 ? "easy" : n <= 15 ? "medium" : n <= 1500 ? "hard" : "epic", name: `Mod « ${m.name} »${kind ? ` (${S.def(kind).name})` : ""}`, desc: m.desc, stat: c.stat, n, reward: { type: "mod", id: key }, done: unl.includes(key) });
    }
  }
  return out;
}
// ---------- Boutique ----------
let shop = null, shopSel = null;
let shopReceived = -Infinity;
let shopRequested = false, shopArrived;
const firstShop = new Promise(resolve => { shopArrived = resolve; });

// Faire la première mise en page sous le splash. Les onglets restent masqués
// et inertes, la classe hidden conserve sa signification pour les écouteurs.
async function prepareMenu() {
  renderLockerHome();
  renderQuests();
  if (shopRequested && !shop) await Promise.race([firstShop, new Promise(r=>setTimeout(r,180))]);
  if (state !== "splash") return;
  if (shop) renderShop();
  // Donner aux miniatures le temps de se décoder, sans attendre un réseau lent.
  const jobs = Array.from($("shopGrid").querySelectorAll("img[data-portrait],img[data-ld]"),
    img => bakedImage(img.dataset.portrait || img.dataset.ld,img.dataset.portrait ? "png" : "jpg"));
  await Promise.race([Promise.all(jobs), new Promise(resolve=>setTimeout(resolve,120))]);
}
/** Mise en page et dessin de tous les onglets à la fois, invisibles, juste avant de montrer le salon. */
async function layoutPanels() {
  const panels = [$("lobby"),document.querySelector(".contracts-col")];
  for (const el of panels) { el.inert = true; el.classList.add("prepare-layout"); }
  try {
    // Laisser le compositeur terminer le premier rendu avant de masquer les panneaux.
    await Promise.race([new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))),
      new Promise(resolve => setTimeout(resolve,160))]);
    // tout premier lancement : images et dessins jamais vus par ce navigateur, on leur laisse le temps d'arriver
    if (!localStorage.getItem("proto.menusPrets")) { await new Promise(resolve => setTimeout(resolve, 900)); try { localStorage.setItem("proto.menusPrets", "1"); } catch {} }
  } finally {
    for (const el of panels) { el.classList.remove("prepare-layout"); el.inert = false; }
  }
}
let framesOn = false;
const rehearsalTime = () => (navigator.deviceMemory || 4) >= 8 ? 4500 : 1800;
/** Avant le bouton « Jouer » : deux images du salon dessinées, puis finies par la carte graphique. Ses textures et ses formes sont alors
 *  parties derrière l'écran d'accueil, pas sous les yeux du joueur. Jamais plus de 0,4 s. */
async function lobbyDrawn() {
  if (!framesOn) return;
  const scene = lobby.scene, old = scene.onAfterRender, end = performance.now() + 400, pause = () => new Promise(r => setTimeout(r, 4)); let n = 0;
  scene.onAfterRender = () => { n++; };
  try { while (n < 2 && performance.now() < end) await pause(); } finally { scene.onAfterRender = old; }
  const gl = renderer.getContext(), fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!fence) return;
  while (performance.now() < end && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await pause();
  gl.deleteSync(fence);
}
/** Pendant l'écran de chargement : chaque menu du salon est ouvert une fois, invisible et muet. Mise en page, images décodées, textes et
 *  shaders sont prêts : la première vraie ouverture ne saccade plus. L'étendue dépend de la mémoire du PC ; jamais plus de 4,5 s. */
async function rehearseMenus(still, report, budget = 0, shaders = null) { // aussi au retour d'une partie, derrière l'écran de chargement
  const ram = navigator.deviceMemory || 4; if (!still() || !net.me || ram < 4 || (settings.perfMode && settings.ultraPerf)) return;
  const all = ram >= 8, keys = ["proto.questsSeen", passSeenKey() + ".onglet"], old = keys.map(k => localStorage.getItem(k)), tabs = ["skins", "quests", "shop", "pass", "skills"];
  // la limite court à partir des shaders prêts : un PC lent répète au moins autant de menus que s'il les avait attendus d'abord
  const limit = () => performance.now() + (budget || rehearsalTime()); let end = shaders ? Infinity : limit(); shaders?.then(() => { end = limit(); });
  const frame = () => Promise.race([new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))), new Promise(r => setTimeout(r, 250))]);
  // Images paresseuses pas encore là : le navigateur ne charge que celles de la partie visible. Lui seul sait lesquelles (listes qui défilent).
  const shown = list => new Promise(r => { if (!list.length) return r([]);
    const eye = new IntersectionObserver(E => { eye.disconnect(); r(E.filter(e => e.isIntersecting || e.target.complete).map(e => e.target)); }); for (const i of list) eye.observe(i); });
  const seen = async root => { // images de ce menu décodées et gardées, puis dessinées une fois
    const list = [...root.querySelectorAll("img")].filter(i => i.src && i.offsetParent).slice(0, 80), late = list.filter(i => i.loading === "lazy" && !i.complete), jobs = new Map(list.map(i => [i, Promise.resolve(i.decode?.()).catch(() => {})]));
    // toutes sont demandées, mais on n'attend pas celles qui n'arriveront qu'en descendant la page (avant : 220 ms perdues par menu)
    const ready = shown(late).then(on => Promise.all(list.filter(i => !late.includes(i) || on.includes(i)).map(i => jobs.get(i))));
    await Promise.race([ready, new Promise(r => setTimeout(r, 220))]); await frame();
  };
  const steps = tabs.map(t => ["#tab-" + t, () => document.querySelector(`.tab[data-tab="${t}"]`).click(), t === "skins" || t === "skills"]); // cartes qui arrivent en animation : dessinées une fois à leur place
  if (all) {
    renderLockerHome(); const drawn = await scenesOnDisk(); // écrans de chargement jamais dessinés sur ce PC : une dizaine de scènes 3D, trop long ici, elles se feront à leur première visite
    const cats = [...$("lockerHome").querySelectorAll("[data-lc]")].map(b => b.dataset.lc).filter(c => c !== "loadings" || drawn);
    steps.push(["#tab-skins", () => document.querySelector('.tab[data-tab="skins"]').click()], ...cats.map(c => ["#tab-skins", () => { lockCat = c; lockSel = null; renderLocker(); }]),
      ["#tab-skins", () => $("lcBack").click()], ["#modesModal", () => $("modeBtn").click()], ["#settings", () => { show("modesModal", false); openSettings(); }]);
  }
  $("lobby").inert = true; document.body.classList.add("rehearse"); audio.quiet = true; show("lobby");
  // au lancement, le salon 3D ne se dessine qu'une fois ses shaders prêts : avant, il les compilerait l'un après l'autre, écran figé
  const draw = () => { if (!framesOn) { framesOn = true; driveFrames(); } }; if (shaders) shaders.then(draw); else draw();
  try {
    for (let i = 0; i < steps.length && performance.now() < end && still(); i++) {
      report(i, steps.length);
      try { steps[i][1](); await seen(document.querySelector(steps[i][0]));
        if (all && steps[i][0] === "#tab-skills" && still() && performance.now() + 360 < end) {
          const { sk, L } = skState();
          for (const b of SK.BRANCHES) {
            if (performance.now() + 350 >= end) break;
            skillTreePage(b.id, sk, L);
          }
        }
        // l'arrivée est menée à sa fin d'un coup : l'attendre prenait une demi-seconde à chaque chargement (une animation sans fin refuse, elle est laissée)
        if (steps[i][2]) { for (const a of document.querySelector(steps[i][0]).getAnimations({ subtree: true })) try { a.finish(); } catch {} await frame(); } } catch (e) { console.warn("menu non préparé", steps[i][0], e); }
    }
  } finally {
    if (!$("settings").classList.contains("hidden")) closeSettings(); show("modesModal", false); closePicks(); lockCat = null;
    document.querySelector('.tab[data-tab="play"]').click(); await frame();
    keys.forEach((k, i) => { try { old[i] == null ? localStorage.removeItem(k) : localStorage.setItem(k, old[i]); } catch {} });
    paintBadges(); const nq = (net.me.quests || []).length - Number(old[0] || 0); $("questsBadge").textContent = nq > 0 ? `+${nq}` : ""; show("questsBadge", nq > 0);
    if (state !== "lobby") show("lobby", false); document.body.classList.remove("rehearse"); $("lobby").inert = false; audio.quiet = false;
  }
}
const RAR_COL = { easy: "#4fd18b", medium: "#46b6ff", hard: "#a26bff", epic: "#ffa040", super: "#ffe600" }, TYPE_NAME = { skin: "Skin", bag: "Sac à dos", emote: "Emote", coat: "Revêtement", banner: "Bannière", tag: "Tag", loading: "Écran de chargement", killfx: "Effet d'élimination", trail: "Traînée de jetpack", pose: "Pose de salon" };
const left = ms => { const h = Math.max(0, Math.floor(ms / 3600000)), m = Math.max(0, Math.floor(ms / 60000) % 60), d = Math.floor(h / 24); return d >= 1 ? `${d} j ${h % 24} h` : `${h} h ${String(m).padStart(2, "0")} min`; };
const owns = it => ((net.me?.unlocked || {})[{ pose: "poses", skin: "skins", bag: "bags", emote: "emotes", coat: "coats", banner: "banners", tag: "tags", loading: "loadings", killfx: "killfx", trail: "trails" }[it.type]] || []).includes(it.id);
// ---------- Portraits 3D des skins (boutique) : le skin dans une pose stylée, rendu une fois puis gardé (mémoire + disque) ----------
const portraits = new Map(), portraitWait = new Map(); let portraitQ = Promise.resolve();
const POSES = [["flex", 1.1], ["victory", 0.9], ["salute", 0.8], ["guitar", 1.3], ["dj", 1.0], ["disco", 1.4], ["selfie", 1.0], ["boxe", 0.9]];
function skinPortrait(id) {
  if (portraits.has(id)) return Promise.resolve(portraits.get(id));
  if (portraitWait.has(id)) return portraitWait.get(id);
  const baked = bakedImage(id,"png");
  if (baked) {
    const task = baked.then(url => {
      if (!url) return drawPortrait(id);
      portraits.set(id,url);
      return url;
    });
    portraitWait.set(id,task);
    return task;
  }
  return drawPortrait(id);
}
/** « Adulte tout à fait normal » a un vrai cochon pour tête : le portrait attend qu'il soit chargé. */
const tetePrete = id => id === "i_adulte" ? chargeCochon("cochon_monocle").catch(() => null) : null;
/** Tête du skin en gros plan, mine déconfite, fond transparent (photo du journal). */
async function skinHead(id) {
  await tetePrete(id);
  const Z = 768, rt = new THREE.WebGLRenderTarget(Z, Z, { samples: 4 }), sc = new THREE.Scene(), c = new Character(id);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.5)); const k = new THREE.DirectionalLight(0xffffff, 2.1); k.position.set(1.6, 0.9, 4); sc.add(k);
  c.root.rotation.y = 0.22; c.root.rotation.z = 0.06; sc.add(c.root); c.update(0.016); c.setMood?.("scared", 9); for (let i = 0; i < 12; i++) c.update(0.05); c.root.updateMatrixWorld(true);
  if (c.bones?.Head) { const h = c.bones.Head, q = h.parent.getWorldQuaternion(new THREE.Quaternion()), up = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.38); h.quaternion.premultiply(q.clone().invert().multiply(up).multiply(q)); c.root.updateMatrixWorld(true); } // menton relevé : le visage face à l'objectif
  const at = c.bones?.Head ? c.bones.Head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.6, 0), cam = new THREE.PerspectiveCamera(22, 1, 0.1, 30); cam.position.set(at.x, at.y - 0.12, at.z + 1.75); cam.lookAt(at.x, at.y + 0.1, at.z);
  try {
    await compileOffscreen(renderer, sc, cam, rt);
    const old = renderer.getRenderTarget(), oc = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(), px = new Uint8Array(Z * Z * 4);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(old); renderer.setClearColor(oc, oa);
    if (renderer.readRenderTargetPixelsAsync) await renderer.readRenderTargetPixelsAsync(rt, 0, 0, Z, Z, px); else renderer.readRenderTargetPixels(rt, 0, 0, Z, Z, px);
    const cv = document.createElement("canvas"); cv.width = cv.height = Z; const g = cv.getContext("2d"), im = g.createImageData(Z, Z);
    const lut = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.pow(i / 255, 1 / 2.2))); // la cible est en lumière linéaire
    for (let y = 0; y < Z; y++) for (let x = 0, a = (Z - 1 - y) * Z * 4, b = y * Z * 4; x < Z; x++, a += 4, b += 4) { im.data[b] = lut[px[a]]; im.data[b + 1] = lut[px[a + 1]]; im.data[b + 2] = lut[px[a + 2]]; im.data[b + 3] = px[a + 3]; }
    g.putImageData(im, 0, 0); return cv;
  } finally { c.dispose(); rt.dispose(); }
}
/** Têtes du casier des styles : visage et épaules, un seul personnage qui change de tenue, gardées en mémoire et sur le disque. */
const faces = new Map(), faceWait = new Map(); let faceStage = null, faceIdle = 0;
function skinFace(id) {
  if (faces.has(id)) return Promise.resolve(faces.get(id));
  if (faceWait.has(id)) return faceWait.get(id);
  const job = portraitQ = portraitQ.then(async () => {
    const key = "face2:" + __PORTRAITS__ + ":" + id, disk = await cacheGet("img", key);
    if (disk instanceof Blob) { const url = URL.createObjectURL(disk); faces.set(id, url); return url; }
    await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 200 })); await tetePrete(id);
    const Z = 192, F = faceStage ||= (() => {
      const sc = new THREE.Scene(), c = new Character(id), rt = new THREE.WebGLRenderTarget(Z, Z, { samples: 4 });
      sc.add(new THREE.HemisphereLight(0xffffff, 0x6a7080, 1.5)); const k = new THREE.DirectionalLight(0xffffff, 2.2); k.position.set(1.8, 1.6, 4); sc.add(k); const rim = new THREE.DirectionalLight(0x9fc4ff, 1.6); rim.position.set(-3, 2, -3); sc.add(rim);
      c.root.rotation.y = 0.3; sc.add(c.root); return { sc, c, rt, cam: new THREE.PerspectiveCamera(22, 1, 0.1, 30) };
    })();
    F.c.setSkin(id); for (let i = 0; i < 6; i++) F.c.update(0.05); F.c.root.updateMatrixWorld(true);
    const at = F.c.bones?.Head ? F.c.bones.Head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.6, 0); F.cam.position.set(at.x, at.y + 0.06, at.z + 1.95); F.cam.lookAt(at.x, at.y + 0.05, at.z);
    await compileOffscreen(renderer, F.sc, F.cam, F.rt);
    const old = renderer.getRenderTarget(), oc = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(), px = new Uint8Array(Z * Z * 4);
    renderer.setRenderTarget(F.rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(F.sc, F.cam); renderer.setRenderTarget(old); renderer.setClearColor(oc, oa);
    if (renderer.readRenderTargetPixelsAsync) await renderer.readRenderTargetPixelsAsync(F.rt, 0, 0, Z, Z, px); else renderer.readRenderTargetPixels(F.rt, 0, 0, Z, Z, px);
    const cv = document.createElement("canvas"); cv.width = cv.height = Z; const g = cv.getContext("2d"), im = g.createImageData(Z, Z);
    const lut = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.pow(i / 255, 1 / 2.2))); // la cible est en lumière linéaire
    for (let y = 0; y < Z; y++) for (let x = 0, a = (Z - 1 - y) * Z * 4, b = y * Z * 4; x < Z; x++, a += 4, b += 4) { im.data[b] = lut[px[a]]; im.data[b + 1] = lut[px[a + 1]]; im.data[b + 2] = lut[px[a + 2]]; im.data[b + 3] = px[a + 3]; }
    g.putImageData(im, 0, 0); clearTimeout(faceIdle); faceIdle = setTimeout(() => { portraitQ = portraitQ.then(() => { faceStage?.c.dispose(); faceStage?.rt.dispose(); faceStage = null; }); }, 8000);
    const blob = await new Promise(r => cv.toBlob(r, "image/png")); if (blob) cachePut("img", key, blob);
    const url = blob ? URL.createObjectURL(blob) : cv.toDataURL(); faces.set(id, url); return url;
  }).catch(e => { console.warn("tête non dessinée", id, e); return null; }).finally(() => faceWait.delete(id));
  faceWait.set(id, job); return job;
}
function drawPortrait(id) {
  const job = portraitQ = portraitQ.then(() => new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 600 }))).then(async () => { // après la transition, quand le jeu est libre
    const key = "pose2:" + __PORTRAITS__ + ":" + id, disk = await cacheGet("img", key);
    if (disk instanceof Blob) { const url = URL.createObjectURL(disk); portraits.set(id, url); return url; }
    await tetePrete(id); const W = 240, H = 320, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x3a4050, 2.0)); const key2 = new THREE.DirectionalLight(0xffffff, 2.2); key2.position.set(2, 3, 4); sc.add(key2); const rim = new THREE.DirectionalLight(0x9fc4ff, 1.4); rim.position.set(-3, 2, -3); sc.add(rim);
    const c = new Character(id), [emote, at] = POSES[[...String(id)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % POSES.length];
    c.root.rotation.y = 0.45; sc.add(c.root); c.update(0.016); c.playEmote(emote); for (let t = 0; t < at; t += 0.05) c.update(0.05);
    const cam = new THREE.PerspectiveCamera(27, W / H, 0.1, 30); cam.position.set(0.15, 1.1, 3.95); cam.lookAt(0, 0.96, 0);
    await compileOffscreen(renderer, sc, cam, rt);
    const old = renderer.getRenderTarget(), oc = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
    const px = new Uint8Array(W * H * 4); renderer.setRenderTarget(old); renderer.setClearColor(oc, oa);
    if (renderer.readRenderTargetPixelsAsync) await renderer.readRenderTargetPixelsAsync(rt, 0, 0, W, H, px); else renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); // lecture sans bloquer l'image
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d", { willReadFrequently: true }), im = g.createImageData(W, H); // image relue aussitôt : gardée hors de la carte graphique (jusqu'à 34 ms d'attente sinon, en pleine partie)
    for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    g.putImageData(im, 0, 0); c.dispose(); rt.dispose();
    const blob = await new Promise(r => cv.toBlob(r, "image/png")); if (blob) cachePut("img", key, blob);
    const url = blob ? URL.createObjectURL(blob) : cv.toDataURL(); portraits.set(id, url); return url;
  }).catch(() => null);
  portraitWait.set(id, job); return job;
}
/** Remplit les <img data-portrait> d'un conteneur dès que leur portrait est prêt. */
function fillPortraits(root) { for (const im of root.querySelectorAll("img[data-portrait]")) { const id = im.dataset.portrait; if (portraits.has(id)) { im.src = portraits.get(id); im.classList.add("ready"); continue; } skinPortrait(id).then(u => { if (u && im.isConnected) { im.src = u; im.classList.add("ready"); } }); } }
/** Vignette d'un effet d'élimination ou d'une traînée : grosse icône sur un fond coloré. */
const cosArt = (type, id) => { const C = (type === "killfx" ? CO.BY_KFX : CO.BY_TRAIL).get(id); return `<span class="sa-cos ${type}">${C?.icon || "✨"}</span>`; };
function shopArt(it) {
  if (it.type === "killfx" || it.type === "trail") return cosArt(it.type, it.id); if (it.type === "pose" || it.type === "bag" || it.type === "emote") return accessoryArt(it.type,it.id);
  if (it.type === "skin") return `<img class="sc-portrait" data-portrait="${it.id}" alt="">`; if (it.type === "banner") return `<span class="sa-ban" style="${bannerStyle(it.id)}"></span>`; if (it.type === "tag") return `<span class="sa-tag">${tagHtml(it.id)}</span>`; if (it.type === "loading") return `<img class="ld-thumb" data-ld="${it.id}" alt="">`; return `<span class="coat-sw big" style="background:${coatSw(it.id)}"></span>`; }
// la fiche d'achat vit directement dans la page (pas dans l'onglet animé) : toujours collée au bord droit de l'écran
document.body.appendChild(document.getElementById("shopDetail"));
// pareil pour le menu des pièces (contrats) : affiché seulement sur l'onglet Quêtes, directement au bord droit
document.body.appendChild(document.querySelector(".contracts-col")); document.body.dataset.tab = "play";
let shopLayoutKey;
/** Pull de mamie et ticket de caisse : le prénom d'un pote, mes vrais achats. */
function sesIdees() { majIdees((friendsData.friends || []).map(f => f.name), (shop?.achats || []).map(([n, p]) => [n, String(p)])); }
function renderShop() {
  if (!shop) return; $("shopCoins").textContent = `🪙 ${net.me?.coins ?? shop.coins}`; $("shopTimer").textContent = `Nouvelle boutique dans ${left(shop.next - Date.now())}`;
  const wk = shop.items.filter(x => x.weekly), day = shop.items.filter(x => !x.weekly), B = shop.bundles || [];
  // Les SVG des lots reçoivent un identifiant différent à chaque création.
  // Comparer les données et les achats avant de générer le moindre SVG.
  const gridKey = JSON.stringify([shop.items,B,shop.items.map(owns),
    B.map(b=>[left(b.ends-Date.now()),b.items.map(owns)]),wk.length && left(wk[0].ends-Date.now())]);
  const root = $("shopGrid");
  if (gridKey !== shopLayoutKey || !root.hasChildNodes()) {
    const card = it => `<button class="shop-card ${owns(it) ? "owned" : ""}" data-shop="${it.id}" style="--rc:${RAR_COL[it.rar] || "#888"}">${it.debut ? `<span class="sc-debut ${originOf(it.type,it.id).season === 1 ? "s1" : ""}">NOUVEAU</span>` : ""}<div class="sc-art">${shopArt(it)}</div><div class="sc-name">${it.name}</div><div class="sc-type">${TYPE_NAME[it.type]} · ${originOf(it.type,it.id).label}</div><div class="sc-price">${owns(it) ? "✔ POSSÉDÉ" : `🪙 ${it.price}`}</div></button>`;
    const bundleCard = b => { const P = bundleCost(b), nOwn = b.items.length - P.missing.length;
      return `<button class="bundle-card ${P.missing.length ? "" : "owned"}" data-bundle="${b.id}">${b.limited ? '<span class="sc-debut">ÉDITION LIMITÉE</span>' : ""}<div class="bc-icon">${b.icon}</div>
        <div class="bc-main"><b>${pesc(b.name)}</b><small>${b.items.length} objets${nOwn ? ` · ${nOwn} déjà possédé${nOwn > 1 ? "s" : ""}` : ""} · encore ${left(b.ends - Date.now())}</small><div class="bc-items">${b.items.map(it => `<span class="bc-it ${owns(it) ? "own" : ""}" title="${pesc(it.name)}">${miniArt(it)}</span>`).join("")}</div></div>
        <div class="bc-price">${P.missing.length ? `<s>🪙 ${P.full}</s><b>🪙 ${P.price}</b>` : "<b>✔ COMPLET</b>"}<span class="bc-off">−${Math.round(b.off * 100)} %</span></div></button>`; };
    // Les nouveautés d'abord : deux rangées en tête, le reste au début de la boutique du jour.
    day.sort((a, b) => !!b.debut - !!a.debut);
    const neufs = day.filter(x => x.debut).slice(0, 8), reste = day.slice(neufs.length);
    const grid = (neufs.length ? `<div class="shop-sec neufs">✨ NOUVEAUTÉS</div>` + neufs.map(card).join("") : "") + (B.length ? `<div class="shop-sec bundles">🎁 LOTS <span class="muted">— tu ne paies que ce qui te manque</span></div>` + B.map((b, i) => i === B.length - 1 && i % 2 === 0 ? bundleCard(b).replace('class="bundle-card', 'class="bundle-card seul') : bundleCard(b)).join("") : "") + (wk.length ? `<div class="shop-sec weekly">⭐ SPÉCIAL DE LA SEMAINE <span class="muted">— encore ${left(wk[0].ends - Date.now())}</span></div>` + wk.map(it => card(it).replace('class="shop-card', 'class="shop-card weekly')).join("") : "")
      + `<div class="shop-sec">BOUTIQUE DU JOUR</div>` + reste.map(card).join("");
    root.innerHTML = grid;
    fillPortraits(root); fillLoadThumbs(root);
    shopLayoutKey = gridKey;
  }
  for (const el of root.querySelectorAll("[data-shop],[data-bundle]")) {
    const key = shopSel?.bundle ? el.dataset.bundle : el.dataset.shop;
    el.classList.toggle("on", !!shopSel && key === shopSel.id);
  }
  if (shopSel?.bundle) { const b = B.find(x => x.id === shopSel.id);
    if (!b) return closeShopItem();
    const P = bundleCost(b);
    $("shopDetail").innerHTML = `<div class="sd-type" style="color:#ffc94a">LOT · −${Math.round(b.off * 100)} %${b.limited ? " · ÉDITION LIMITÉE" : ""}</div><div class="sd-name">${b.icon} ${pesc(b.name)}</div><div class="muted">${b.desc ? pesc(b.desc) + " " : ""}Encore en boutique : ${left(b.ends - Date.now())}</div>
      <div class="sd-bundle">${b.items.map(it => `<div class="sdb-row ${owns(it) ? "own" : ""}"><span class="sdb-art">${miniArt(it)}</span><div><b>${pesc(it.name)}</b><small>${TYPE_NAME[it.type]} · ${originOf(it.type,it.id).label}</small></div><span>${owns(it) ? "✔ possédé" : `🪙 ${it.price}`}</span></div>`).join("")}</div>
      ${P.missing.length ? `<div class="sd-sum"><span>Prix normal</span><s>🪙 ${P.full}</s></div><div class="sd-sum big"><span>Prix du lot</span><b>🪙 ${P.price}</b></div>` : ""}
      <button class="btn primary" id="shopBuyBundle" ${!P.missing.length || (net.me?.coins || 0) < P.price ? "disabled" : ""}>${P.missing.length ? `ACHETER · 🪙 ${P.price}` : "DÉJÀ COMPLET"}</button>${giftHtml()}`;
    fillPortraits($("shopDetail")); return; }
  if (shopSel) { const it = shop.items.find(x => x.id === shopSel.id && x.type === shopSel.type);
    if (!it) return closeShopItem(); // la boutique a changé : l'objet n'est plus en vente
    $("shopDetail").innerHTML = `<div class="sd-type" style="color:${RAR_COL[it.rar]}">${TYPE_NAME[it.type]}</div><div class="sd-name">${it.name}</div>${originLabel(it.type,it.id)}${it.desc ? `<div class="sd-desc">${pesc(it.desc)}</div>` : ""}<div class="muted">Encore en boutique : ${left(it.ends - Date.now())}</div>
      ${it.type === "banner" ? `<div class="sd-banner" style="${bannerStyle(it.id)}"><div class="sd-bp">${pfpHtml(net.me, 46)}<b>${pesc(net.me?.name)}</b>${tagHtml(net.me?.tag, true)}</div></div>` : it.type === "tag" ? `<div class="sd-tagprev">${pfpHtml(net.me, 40)}<b>${pesc(net.me?.name)}</b>${tagHtml(it.id)}</div>` : it.type === "loading" ? `<img class="pd-loading" data-ld="${it.id}" alt="">` : ""}${it.rar === "super" ? `<div class="sd-super">✦ SUPER LÉGENDAIRE</div>` : ""}
      ${it.type === "killfx" || it.type === "trail" ? `<div class="muted sd-hint">${pesc((it.type === "killfx" ? CO.BY_KFX : CO.BY_TRAIL).get(it.id)?.desc || "")} ${it.type === "killfx" ? "Visible par tous quand tu élimines quelqu'un." : "Visible par tous quand tu utilises le jetpack."}</div><button class="btn small ghost" id="shopTry">▶ REVOIR L'APERÇU</button>`
        : it.type === "loading" ? '<button id="shopPreview" class="btn ghost"><kbd>F</kbd> Voir en grand</button>' : '<div class="muted sd-hint">Fais glisser ton perso pour le tourner.</div>'}
      ${it.type === "emote" ? `<button class="btn small ghost" id="shopTry">▶ REJOUER L'EMOTE</button>` : ""}
      <button class="btn primary" id="shopBuy" ${owns(it) || (net.me?.coins || 0) < it.price ? "disabled" : ""}>${owns(it) ? "DÉJÀ POSSÉDÉ" : `ACHETER · 🪙 ${it.price}`}</button>${giftHtml()}`; fillLoadThumbs($("shopDetail")); }
}
/** Prix d'un lot pour moi : la réduction s'applique aux objets qui me manquent (même calcul que le serveur). */
function bundleCost(b) { const missing = b.items.filter(it => !owns(it)), full = missing.reduce((s, it) => s + it.price, 0); return { missing, full, price: Math.round(full * (1 - b.off) / 10) * 10 }; }
/** Petite image d'un objet (lots, cadeaux). */
function miniArt(it) {
  return it.type === "skin" ? skinArt(it.id) : (it.type === "bag" || it.type === "pose" || it.type === "emote") ? accessoryArt(it.type,it.id) : it.type === "coat" ? `<span class="coat-sw" style="background:${coatSw(it.id)}"></span>`
    : it.type === "banner" ? `<span class="sa-ban mini" style="${bannerStyle(it.id)}"></span>` : it.type === "tag" ? (TAGS.find(t => t.id === it.id)?.icon || "🏷️") : it.type === "killfx" ? (CO.BY_KFX.get(it.id)?.icon || "💥") : it.type === "trail" ? (CO.BY_TRAIL.get(it.id)?.icon || "🚀") : it.type === "pose" ? icon("pose") : "🖼️";
}
/** « Offrir à un ami » : bouton, puis la liste des amis (qui possède déjà, prix pour chacun, confirmation en deux clics). */
function giftHtml() { return `<button class="btn ghost sd-gift" id="shopGift">🎁 ${giftInfo && giftInfo.id === shopSel?.id ? "FERMER" : "OFFRIR À UN AMI"}</button><div id="giftBox" class="gift-box ${giftInfo && giftInfo.id === shopSel?.id ? "" : "hidden"}">${giftBoxHtml()}</div>`; }
function giftBoxHtml() {
  const g = giftInfo; if (!g || g.id !== shopSel?.id) return "";
  if (!g.friends.length) return `<div class="gb-empty">Ajoute des amis (bouton 👥 en haut à droite) pour leur offrir des objets.</div>`;
  return `<div class="gb-head">Offrir à… <span class="muted">${g.left > 0 ? `encore ${g.left} cadeau${g.left > 1 ? "x" : ""} aujourd'hui` : "plus de cadeau possible aujourd'hui"}</span></div>` + g.friends.map(f => `<div class="gb-row ${f.owns ? "owns" : ""}"><span class="dot ${f.online ? "online" : ""}"></span><b>${pesc(f.name)}</b>${f.owns ? '<span class="muted">possède déjà</span>' : `<button class="mini ${giftArm === f.id ? "arm" : ""}" data-gift="${f.id}" ${g.left <= 0 || (net.me?.coins || 0) < f.price ? "disabled" : ""}>${giftArm === f.id ? `Confirmer · 🪙 ${f.price}` : `Offrir · 🪙 ${f.price}`}</button>`}</div>`).join("");
}
function renderGiftBox() { const el = $("giftBox"); if (!el) return; el.innerHTML = giftBoxHtml(); el.classList.toggle("hidden", !(giftInfo && giftInfo.id === shopSel?.id)); const b = $("shopGift"); if (b) b.textContent = `🎁 ${giftInfo && giftInfo.id === shopSel?.id ? "FERMER" : "OFFRIR À UN AMI"}`; }
function previewBundle(b) {
  orientPreview(false); tryPose();
  lobbyChar?.setSkin(net.me?.skin || "default"); lobbyChar?.setBag(net.me?.bag); lobbyChar?.setWeapon("fists"); lobbyChar?.cancelEmote(); clearShowcase(); lobbyDance?.(); lobbyDance = null;
  const sk = b.items.find(it => it.type === "skin"), bag = b.items.find(it => it.type === "bag"), coat = b.items.find(it => it.type === "coat");
  if (sk) lobbyChar?.setSkin(sk.id); if (bag) lobbyChar?.setBag(bag.id); if (coat) lobbyChar?.setWeapon("ar", [], coat.id);
}
function orientPreview(back) {
  if (lobbyDrag.on) document.body.classList.remove("grabbing");
  lobbyDrag.on = false;
  lobbyDrag.v = 0;
  lobbyDrag.rot = back ? Math.PI - .3 : -.35;
}
function previewShop(it) {
  orientPreview(it.type === "bag");
  lobbyChar?.setSkin(net.me?.skin || "default"); lobbyChar?.setBag(net.me?.bag); lobbyChar?.setWeapon("fists"); lobbyChar?.cancelEmote(); lobbyDance?.(); lobbyDance = null; tryPose(it.type === "pose" ? it.id : null);
  if (it.type === "skin") lobbyChar?.setSkin(it.id); if (it.type === "bag") lobbyChar?.setBag(it.id);
  if (it.type === "coat") lobbyChar?.setWeapon("ar", [], it.id);
  if (it.type === "banner" || it.type === "tag") { lobbyChar?.playEmote("victory"); showShowcase(it.type, it.id); } else clearShowcase();
  if (it.type === "emote") { lobbyChar?.playEmote(it.id); lobbyDance?.(); const em = EMOTES.find(e => e.id === it.id); lobbyDance = em?.music ? audio.dance(it.id, { overlay: lobbyChar?.overlay }) : null; }
  if (it.type === "loading") stopLobbyPreview();
  if (it.type === "killfx" || it.type === "trail") previewCosmetic(it.type === "trail" ? "trails" : "killfx", it.id);
}
$("shopGrid").addEventListener("click", e => {
  const bb = e.target.closest("[data-bundle]"); if (bb) { const b = (shop.bundles || []).find(x => x.id === bb.dataset.bundle); if (!b) return; shopSel = { ...b, bundle: true }; giftInfo = null; giftArm = null; audio.play("click"); show("shopDetail"); previewBundle(b); renderShop(); return; }
  const b = e.target.closest("[data-shop]"); if (!b) return; shopSel = shop.items.find(x => x.id === b.dataset.shop); giftInfo = null; giftArm = null; audio.play("click"); show("shopDetail"); previewShop(shopSel); renderShop(); });
$("shopDetail").addEventListener("click", e => {
  if (e.target.closest("#shopPreview")) return openLoadPreview();
  if (e.target.id === "shopBuy" && shopSel) { audio.play("click"); net.social?.send("shop:buy", shopSel.id); }
  if (e.target.id === "shopBuyBundle" && shopSel?.bundle) { audio.play("click"); net.social?.send("shop:bundle", shopSel.id); }
  if (e.target.id === "shopTry" && shopSel) previewShop(shopSel);
  if (e.target.id === "shopGift" && shopSel) { audio.play("click"); giftArm = null; if (giftInfo && giftInfo.id === shopSel.id) { giftInfo = null; renderGiftBox(); } else net.social?.send("shop:giftinfo", shopSel.id); }
  const g = e.target.closest("[data-gift]"); if (g && shopSel && !g.disabled) {
    if (giftArm === g.dataset.gift) { giftArm = null; audio.play("click"); net.social?.send("shop:gift", { id: shopSel.id, to: g.dataset.gift }); }
    else { giftArm = g.dataset.gift; audio.play("click"); const arm = giftArm; setTimeout(() => { if (giftArm === arm) { giftArm = null; renderGiftBox(); } }, 3500); }
    renderGiftBox();
  }
});
setInterval(() => { if (state === "lobby" && !$("tab-shop").classList.contains("hidden")) { if (shop && Date.now() > shop.next) net.social?.send("shop:get"); else renderShop(); } }, 30000);
// ---------- Quête épinglée (en haut à droite, discrète) ----------
function renderPin() {
  const id = settings.pinnedQuest, el = $("pinQuest"); if (!id) { el.classList.add("hidden"); return; }
  const c = (net.me?.contracts || []).find(x => x.id === id), q = c || (net.me?.prog?.quests || []).find(x => x.id === id);
  if (!q || (!c && (net.me?.quests || []).includes(id))) { el.classList.add("hidden"); return; }
  const have = c ? c.have : Math.min(q.n, Math.floor(statValue(q.stat)));
  el.innerHTML = `<div class="pq-name">📌 ${q.name}</div><div class="pq-bar"><div style="width:${Math.round(have / q.n * 100)}%"></div></div><div class="pq-n">${have} / ${q.n}${c ? ` · 🪙 ${c.coins}` : ""}</div>`; el.classList.remove("hidden");
}
window.__pin = id => { settings.pinnedQuest = settings.pinnedQuest === id ? null : id; saveSettings("pinnedQuest"); audio.play("click"); renderPin(); renderQuests(); };
function renderContracts() {
  const list = net.me?.contracts || [];
  refreshMarkup("contractList", `<div class="q-tier">CONTRATS RÉPÉTABLES <span class="muted">— rapportent des pièces 🪙 ${net.me?.coins || 0}</span></div>` + list.map(c => `<div class="quest contract"><div><div class="q-name">${c.name}</div><div class="q-bar"><div style="width:${Math.round(c.have / c.n * 100)}%"></div></div><div class="q-prog">${c.have} / ${c.n}</div></div>
    <div class="q-reward"><div class="q-art">🪙</div><div>${c.coins} pièces<span class="muted">Répétable</span></div><button class="mini pin ${settings.pinnedQuest === c.id ? "on" : ""}" onclick="__pin('${c.id}')" title="Épingler">📌</button></div></div>`).join(""));
}
const questIcons = new Map();
function questSkinArt(quest,id) {
  const old = questIcons.get(quest);
  if (old?.id === id) return old.html;
  const html = skinArt(id);
  questIcons.set(quest,{id,html});
  return html;
}
function renderQuests() {
  renderContracts(); renderPin();
  document.querySelectorAll("#questNav [data-qv]").forEach(b => b.classList.toggle("on", b.dataset.qv === questView));
  for (const id of ["questSummary", "questFilter", "questState", "questList"]) show(id, questView === "quests");
  show("questView", questView !== "quests"); if ($("questLabel")._v !== questView) { $("questLabel")._v = questView; $("questLabel").innerHTML = QUEST_LABEL[questView]; }
  if (questView === "daily") return renderDaily($("questView"), net.me);
  if (questView === "ach") return renderAch($("questView"), net.me, achView);
  if (questView === "maps") return renderMapCh($("questView"), net.me, { statValue, bannerStyle });
  const P = net.me?.prog || { quests: [], tiers: {} }, done = new Set(net.me?.quests || []);
  const total = P.quests.length, n = P.quests.filter(q => done.has(q.id)).length;
  const skinsN = (net.me?.unlocked?.skins || []).length, emotesN = EMOTES.filter(e => !e.quest || (net.me?.unlocked?.emotes || []).includes(e.id)).length;
  refreshMarkup("questSummary", `<div class="qs-chip">Quêtes : <b>${n} / ${total}</b></div><div class="qs-chip">Skins : <b>${skinsN} / ${SKINS.length}</b></div><div class="qs-chip">Emotes : <b>${emotesN} / ${EMOTES.length}</b></div>` +
    `<div class="qs-chip">Éliminations : <b>${statValue("kills")}</b></div><div class="qs-chip">Parties : <b>${statValue("games")}</b></div>`);
  const all = [...P.quests, ...modQuests()].filter(q => (questFilter === "all" || q.reward?.type === questFilter)
    && (questState === "all" || (questState === "done") === !!(q.done ?? done.has(q.id))));
  if (!all.length) { refreshMarkup("questList", `<div class="muted q-empty">${questState === "done" ? "Rien d'obtenu dans cette catégorie pour l'instant." : "Tout est obtenu dans cette catégorie !"}</div>`); return; }
  refreshMarkup("questList", TIER_ORDER.map(t => {
    const list = all.filter(q => q.tier === t); if (!list.length) return "";
    return `<div class="q-tier">${(P.tiers || {})[t] || t}</div>` + list.map(q => {
      const have = Math.min(q.n, Math.floor(statValue(q.stat))), ok = q.done ?? done.has(q.id), pct = ok ? 100 : Math.round(have / q.n * 100);
      const r = q.reward || {}, em = r.type === "emote" ? EMOTES.find(e => e.id === r.id) : null;
      const art = r.type === "skin" ? questSkinArt(q.id,r.id) : em ? em.icon : r.type === "mod" ? "🔧" : r.type === "bag" ? accessoryArt(r.type,r.id) : r.type === "coat" ? `<span class="coat-sw" style="background:${coatSw(r.id)}"></span>` : r.type === "banner" ? `<span class="sa-ban mini" style="${bannerStyle(r.id)}"></span>` : r.type === "tag" ? (TAGS.find(t => t.id === r.id)?.icon || "🏷️") : r.type === "loading" ? "🖼️" : r.type === "coins" ? "🪙" : r.type === "pts" ? "⭐" : r.type === "pose" ? accessoryArt(r.type,r.id) : r.type === "killfx" || r.type === "trail" ? cosArt(r.type,r.id) : "🎁";
      return `<div class="quest ${ok ? "done" : ""}"><div><div class="q-name">${ok ? "✔ " : ""}${q.name}</div><div class="q-desc">${q.desc}</div><div class="q-bar"><div style="width:${pct}%"></div></div><div class="q-prog">${ok ? "Terminée" : `${have} / ${q.n}`}</div></div>
        <div class="q-reward">${ok ? "" : `<button class="mini pin ${settings.pinnedQuest === q.id ? "on" : ""}" onclick="__pin('${q.id}')" title="Épingler en haut à droite">📌</button>`}<div class="q-art">${art}</div><div>${r.type === "skin" ? (SKINS.find(s => s.id === r.id)?.name || r.id) : em ? em.label : r.type === "mod" ? "Mod d'arme" : r.type === "bag" ? (BAGS.find(b => b.id === r.id)?.name || r.id) : r.type === "coat" ? (COATS.find(c => c.id === r.id)?.name || r.id) : r.type === "banner" ? (BANNERS.find(b => b.id === r.id)?.name || r.id) : r.type === "tag" ? (TAGS.find(t => t.id === r.id)?.name || r.id) : r.type === "loading" ? (LOADINGS.find(l => l.id === r.id)?.name || r.id) : r.type === "coins" ? `${r.n} pièces` : r.type === "pts" ? `${r.n} point${r.n > 1 ? "s" : ""}` : r.type === "pose" ? (IDLES.find(p => p.id === r.id)?.name || r.name) : r.type === "killfx" || r.type === "trail" ? ((r.type === "killfx" ? CO.BY_KFX : CO.BY_TRAIL).get(r.id)?.name || r.name) : ""}<span class="muted">${r.type === "skin" ? "Skin" : r.type === "mod" ? "Mod" : r.type === "bag" ? "Sac à dos" : r.type === "coat" ? "Revêtement" : r.type === "banner" ? "Bannière" : r.type === "tag" ? "Tag" : r.type === "loading" ? "Écran de chargement" : r.type === "coins" ? "Pièces" : r.type === "pts" ? "Compétence" : r.type === "pose" ? "Pose de salon" : r.type === "killfx" ? "Effet d'élimination" : r.type === "trail" ? "Traînée de jetpack" : "Emote"}${r.id ? " · "+originOf(r.type,r.id).label : ""}${ok ? " · débloqué" : ""}</span></div>${r.desc ? `<div class="q-phrase">${r.desc}</div>` : ""}</div></div>`;
    }).join("");
  }).join(""));
}
const statValue = path => path.split(".").reduce((o, k) => (o == null ? 0 : o[k]), net.me?.stats || {}) || 0;
/** Emotes disponibles pour ce joueur (les 8 de base + celles débloquées par les quêtes). */
function availableEmotes() {
  const u = net.me?.unlocked?.emotes || [], set = net.me?.emoteSet;
  if (set?.some(Boolean)) return set.map(id => EMOTES.find(e => e.id === id)).filter(Boolean); // emotes choisies dans le casier
  return EMOTES.filter(e => !e.quest || u.includes(e.id));
}
/** Les 8 cases de la roue, dans l'ordre (case vide = ""). */
function wheelSet() {
  const s = net.me?.emoteSet; if (s?.some(Boolean)) return Array.from({ length: 8 }, (_, i) => s[i] || "");
  const u = net.me?.unlocked?.emotes || [], d = EMOTES.filter(e => !e.quest || u.includes(e.id)).slice(0, 8).map(e => e.id); return Array.from({ length: 8 }, (_, i) => d[i] || "");
}
function saveWheel(next) { if (!next.some(Boolean)) { toast("Garde au moins une emote.", "error"); return false; } net.me.emoteSet = next; net.social?.send("emotes:set", next); audio.play("equip"); return true; }
// ---------- Notifications de progression : quêtes, mods, passe de combat, XP ----------
/** Nouveautés reçues d'un coup : succès en file (résumé au-delà de 3), défis de carte regroupés, le reste un par un. */
function showNews(news) {
  achToasts(news.filter(n => n.type === "ach"));
  const maps = news.filter(n => n.type === "mapch");
  if (maps.length > 2) { const gold = maps.filter(n => n.tier === "or").length; toast(`🗺️ ${maps.length} défis de carte réussis d'un coup${gold ? ` dont ${gold} en or (bannière${gold > 1 ? "s" : ""} de carte)` : ""} — onglet Quêtes › Défis de carte`, "ok", { timeout: 8000, sound: "unlock" }); }
  for (const n of news) if (n.type !== "ach" && (n.type !== "mapch" || maps.length <= 2)) newsToast(n);
}
function newsToast(n) {
  if (n.type === "daily") return toast(n.id === "d_bonus" ? `🪙 Bonus du jour : les 3 quêtes sont terminées — +${n.reward?.n || 0} pièces` : `📆 Quête du jour terminée : ${n.name} — +${n.reward?.n || 0} XP`, "ok", { timeout: 6000, sound: "unlock" });
  if (n.type === "mapch") return toast(`${{ or: "🥇", argent: "🥈" }[n.tier] || "🥉"} Défi de carte — ${n.name} : ${n.reward?.name || ""}`, "ok", { timeout: 7000, sound: "unlock" });
  if (n.type === "dch") { audio.play("levelup"); return toast(`🧟 Décharge — ${n.name} : ${n.reward?.name || ""} débloqué !`, "ok", { timeout: 9000 }); }
  if (n.type === "mod") return toast(`🔓 Mod débloqué : ${n.name}`, "ok", { timeout: 6000, sound: "unlock" });
  if (n.type === "cochon") { audio.play("levelup"); return toast(`🐽 ${n.name} — ${n.reward?.name || ""}`, "ok", { timeout: 8000 }); }
  if (n.type === "pass") { audio.play("levelup"); return toast(`🎖️ ${n.name}${n.reward?.name ? ` — ${n.reward.name}` : ""}`, "ok", { timeout: 8000 }); }
  toast(`🏆 Quête terminée : ${n.name}${n.reward?.name ? ` — récompense : ${n.reward.name}` : ""}`, "ok", { timeout: 7000, sound: "unlock" });
}
const passSeenKey = () => "proto.passSeen" + (PASS.SEASON.id ? "." + PASS.SEASON.id : "");
const XP_ICON = { minuit: "🕛", heist: "💼", secret: "🗿", daily: "📆", ach: "🏅", mapch: "🗺️", ffaWin: "🏆", zextra: "➕", zmut: "🧬", zkill: "🧟", zwave: "🌊", zclear: "🏆", kill: "🎯", headKill: "💥", streak5: "🔥", damage: "⚔️", game: "🎮", minute: "⏱️", heal: "🩹", barrel: "🛢️", quest: "🏆", contract: "🪙", weekly: "⭐", round: "🏁" };
/** Petits gains d'XP en partie (« +100 XP Élimination »), qui montent et disparaissent. */
function showXpPops(pops) {
  const box = $("xpPops"); if (state !== "game") return;
  for (const p of pops) {
    const el = document.createElement("div"); el.className = "xp-pop"; el.innerHTML = `<b>+${p.n} XP</b> ${XP_ICON[p.why] || ""} ${PASS.XP_LABEL[p.why] || ""}`;
    box.appendChild(el); setTimeout(() => el.classList.add("out"), 1900); setTimeout(() => el.remove(), 2400);
    while (box.children.length > 5) box.firstChild.remove();
  }
  if (pops.length) audio.play("xp", { vol: 0.6 });
}
/** Effets de l'arbre de compétences utilisés par la partie (déplacements, armes). */
function refreshSkx() { if (!game) return; game.skx = SK.skillFx(net.me?.skills?.levels); game.heldKey = ""; game.refreshWeapon?.(); }
/** Bas du menu Échap : niveau du passe, XP et ce qu'il manque pour le niveau suivant. */
function renderEscPass() {
  const p = net.me?.pass, el = $("escPass"); if (!el) return; if (!p) { el.innerHTML = ""; return; }
  const max = p.lvl >= PASS.MAX, next = PASS.REWARDS.find(r => r.lvl > p.lvl);
  const html = `<div class="ep-top"><span class="ep-lvl">${max ? "★" : p.lvl}</span><div><b>PASSE DE COMBAT · ${PASS.SEASON.name.toUpperCase()}</b><div class="muted">${max ? "Niveau maximum atteint, bravo !" : `Niveau ${p.lvl} → ${p.lvl + 1}`}</div></div></div>
    ${max ? "" : `<div class="ep-bar"><div style="width:${Math.round(p.into / p.need * 100)}%"></div></div><div class="ep-row"><span>${p.into.toLocaleString("fr-FR")} / ${p.need.toLocaleString("fr-FR")} XP</span><b>encore ${(p.need - p.into).toLocaleString("fr-FR")} XP</b></div>
    ${next ? `<div class="ep-next muted">Prochaine récompense : <span style="color:${RAR_COL[next.rar] || "#ccc"}">${next.name}</span></div>` : ""}`}`;
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}
/** Onglet du passe cochons : il disparaît tout seul à la fin (heure du serveur), même si le jeu reste ouvert ; les cochons gagnés restent au casier. */
let cochonsVus = null, cochonsFin = 0;
function paintCochons() {
  const c = net.me?.cochons; if (c && c !== cochonsVus) { cochonsVus = c; cochonsFin = c.ouvert ? performance.now() + c.reste * 60000 : 0; }
  const on = !!c && performance.now() < cochonsFin, t = document.querySelector('.tab[data-tab="cochons"]'); if (on !== t.classList.contains("hidden")) return;
  t.classList.toggle("hidden", !on); if (on) return; c.ouvert = false;
  if (tabShown("cochons")) document.querySelector('.tab[data-tab="play"]').click();
  toast("🐽 Le passe cochons est terminé. Les cochons que tu as gagnés sont à toi pour toujours, et plus personne ne peut les avoir.", "info", { timeout: 9000 });
}
setInterval(() => { if (state === "lobby") paintCochons(); }, 15000);
/** Pastilles sur les onglets : points de compétence à dépenser, récompenses du passe nouvelles. */
function paintBadges() {
  const pts = net.me?.skills?.pts || 0; $("skillsBadge").textContent = pts ? String(pts) : ""; show("skillsBadge", pts > 0);
  const nc = passeCochons.nouveaux(); $("cochonsBadge").textContent = nc ? `+${nc}` : ""; show("cochonsBadge", nc > 0);
  paintCochons();
  // la pastille s'éteint dès qu'on regarde le passe ; « Tout récupérer » garde sa propre mémoire (certains paliers n'ont aucune récompense à récupérer)
  const lvl = net.me?.pass?.lvl || 0, vu = passSeenKey() + ".onglet"; if (net.me && tabShown("pass")) try { localStorage.setItem(vu, String(lvl)); } catch {}
  const seen = tabShown("pass") ? lvl : Math.max(Number(localStorage.getItem(passSeenKey()) || 0), Number(localStorage.getItem(vu) || 0)); $("passBadge").textContent = lvl > seen ? `+${lvl - seen}` : ""; show("passBadge", lvl > seen);
}

// ---------- Passe de combat (écran : passe.js) ----------
/** Miniatures des écrans de chargement (rendues à la demande, puis gardées). */
const smallArt = new Map();
/** Écran de chargement en vignette de 480 px : l'image d'origine (1920 × 1080) se redécodait en 13 ms à chaque ouverture du passe. */
function loadThumb(id) {
  if (!smallArt.has(id)) smallArt.set(id, loadingArt(id, renderer).then(async u => {
    if (!u) return u;
    try {
      const bm = await createImageBitmap(await (await fetch(u)).blob(), { resizeWidth: 480, resizeHeight: 270, resizeQuality: "high" }), c = new OffscreenCanvas(480, 270);
      c.getContext("2d").drawImage(bm, 0, 0); bm.close(); return URL.createObjectURL(await c.convertToBlob({ type: "image/webp", quality: .9 }));
    } catch { return u; }
  }));
  return smallArt.get(id);
}
function fillLoadThumbs(root) { for (const im of root.querySelectorAll("img[data-ld]")) { const id = im.dataset.ld; if (!hasScene(id)) { im.src = `img/maps/${settings.pg.map || "conteneur"}.jpg`; im.classList.add("ready"); continue; } loadThumb(id).then(u => { if (u && im.isConnected) { im.src = u; im.classList.add("ready"); } }); } }
const PASS_LISTES = { skin: "skins", emote: "emotes", mod: "mods", bag: "bags", coat: "coats", banner: "banners", tag: "tags", loading: "loadings", style: "styles", pose: "poses" };
const PASS_EQUIP = { skin: id => selectCharacter(id), pose: id => { net.social?.send("pose:select", id); net.me.pose = id; tryPose(); }, bag: id => net.social?.send("bag:select", id), coat: id => net.social?.send("coat:select", { cat: "all", coat: id }),
  banner: id => net.social?.send("profile:set", { banner: id }), tag: id => net.social?.send("profile:set", { tag: id }), loading: id => net.social?.send("loading:select", id),
  style: id => selectCharacter(baseSkinId(net.me?.skin || "default") + "~" + id) };
/** Emote du passe : première case vide de la roue, sinon le casier pour choisir laquelle remplacer. */
function passEmote(r) {
  const roue = wheelSet(), i = roue.indexOf("");
  if (roue.includes(r.id)) return toast(`${r.name} est déjà dans ta roue`, "ok", { timeout: 1800 });
  if (i >= 0) { roue[i] = r.id; if (saveWheel(roue)) { toast(`${r.name} ajoutée à ta roue`, "ok", { timeout: 1800 }); passe.rafraichir(); } return; }
  document.querySelector('.tab[data-tab="skins"]').click(); lockCat = "emotes"; lockSel = r.id; renderLocker();
  toast("Ta roue est pleine : clique la case de l'emote à remplacer.", "ok", { timeout: 3500 });
}
/** Au salon : arrête mon emote et celles des amis affichés, musique comprise. Vrai si quelque chose tournait. */
function stopAllEmotes() {
  let n = lobbyDance || lobbyChar?.emoting ? 1 : 0; stopLobbyDance();
  for (const lm of lobbyMembers.values()) if (lm.stopDance || lm.char.emoting) { n++; lm.stopDance?.(); lm.stopDance = null; lm.char.cancelEmote(); }
  return n > 0;
}
/** Bouton « arrêter les emotes », à côté du disque : seulement pendant une emote. */
let emoteStopShown = false;
function paintEmoteStop() {
  let on = !!lobbyDance || !!lobbyChar?.emoting; if (!on) for (const lm of lobbyMembers.values()) if (lm.stopDance || lm.char.emoting) { on = true; break; }
  if (on !== emoteStopShown) show("emoteStop", emoteStopShown = on);
}
$("emoteStop").onclick = () => { audio.play("click"); stopAllEmotes(); try { net.social?.send("lobby:stop"); } catch {} };
function stopLobbyDance() { lobbyChar?.cancelEmote(); lobbyDance?.(); lobbyDance = null; }
const passeCtx = {
  get me() { return net.me; }, get perso() { return lobbyChar; }, portraits, emotes: EMOTES, couleur: RAR_COL, rarete: PRAR_NAME,
  coatSw: id => coatSw(id), bannerStyle, tagHtml, accessoryArt, apercu: id => previewSource(id, "png"), fillPortraits, fillLoadThumbs, skinPortrait, originOf, originLabel, baseSkinId, tryPose, statValue,
  mod: id => S.MODS[id], cleVu: passSeenKey, pastilles: paintBadges, maintenant: () => Date.now(), son: n => audio.play(n), envoyer: (t, v) => net.social?.send(t, v), vitrine: showShowcase,
  actif: () => state === "lobby" && !panelOpen() && !settingsOpen() && !modsOpen() && !range?.active && !document.querySelector("#patchModal:not(.hidden), #dchModal:not(.hidden), #trailerModal:not(.hidden)"),
  possede: r => (net.me?.unlocked?.[PASS_LISTES[r.type]] || []).includes(r.id), equipable: type => type === "emote" || !!PASS_EQUIP[type],
  porte: r => { const me = net.me; if (!me) return false; return r.type === "skin" ? baseSkinId(me.skin || "default") === r.id : r.type === "pose" ? me.pose === r.id : r.type === "bag" ? me.bag === r.id : r.type === "loading" ? me.loading === r.id : r.type === "emote" ? wheelSet().includes(r.id)
    : r.type === "banner" ? me.banner === r.id : r.type === "tag" ? me.tag === r.id : r.type === "coat" ? coatMap().all === r.id : r.type === "style" ? skinStyleOf(me.skin || "default") === r.id : false; },
  equiper(r) { if (r.type === "emote") return passEmote(r); if (!PASS_EQUIP[r.type]) return; audio.play("equip"); PASS_EQUIP[r.type](r.id); toast(`${r.name} équipé`, "ok", { timeout: 1800 }); },
  /** Avant chaque essai : perso de face (ou de dos pour un sac), emote et vitrine arrêtées. */
  reposer(dos) { orientPreview(dos); stopLobbyDance(); clearShowcase(); },
  danser(id) { lobbyChar?.playEmote(id); lobbyDance = EMOTES.find(e => e.id === id)?.music ? audio.dance(id, { overlay: lobbyChar?.overlay }) : null; },
  finEssai() { orientPreview(false); clearShowcase(); stopLobbyDance(); lobbyChar?.setSkin(net.me?.skin || "default"); lobbyChar?.setWeapon("fists"); lobbyChar?.setBag(net.me?.bag); tryPose(); },
  /** Ouvre la quête choisie là où elle se trouve et la montre. */
  versQuete(genre, id, nom) {
    const onglet = genre === "weekly" ? "skills" : "quests"; if (genre === "weekly") skillBranch = "weekly"; else questView = genre === "quest" ? "quests" : "daily";
    if (genre === "quest") { questFilter = "all"; questState = "all"; for (const [box, k] of [["questFilter", "qf"], ["questState", "qs"]]) $(box).querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset[k] === "all")); }
    document.querySelector(`.tab[data-tab="${onglet}"]`).click();
    const el = [...document.querySelectorAll(genre === "weekly" ? "#skillTree .wq" : genre === "contract" ? "#contractList .quest" : genre === "daily" ? "#questView .dq" : "#questList .quest")].find(x => x.textContent.includes(nom));
    el?.scrollIntoView({ block: "center" }); el?.animate?.([{ outline: "3px solid #ffe08f", outlineOffset: "2px" }, { outline: "3px solid transparent", outlineOffset: "6px" }], { duration: 1600 });
  },
  cochonPret: chargeCochon, groink: () => groink(lobbyChar, {}, .7, false), effet: () => voirEffet(lobbyChar),
};
const passe = creerPasse(passeCtx), passeCochons = creerPasseCochons(passeCtx);
// ---------- Récompenses à montrer (retour au salon, connexion) ----------
const FICHE_CAT = { skin: "skins", bag: "bags", emote: "emotes", loading: "loadings", banner: "profile", tag: "profile", pose: "poses", coat: "coats", killfx: "killfx", trail: "trails" };
/** Nom, rareté et provenance d'une récompense { t: type, i: identifiant }, quel que soit le type. */
function ficheRecompense(r) {
  const cat = FICHE_CAT[r.t], id = (r.t === "banner" ? "b:" : r.t === "tag" ? "t:" : "") + r.i, it = cat && lockerItems(cat).find(x => x.id === id), style = r.t === "skin" && r.i.includes("~");
  const sk = r.t === "skin" && SKINS.find(s => s.id === r.i); // variantes : absentes de la liste du casier
  const mod = r.t === "mod" && S.MODS[r.i.split("@")[0]], rang = (it && passHow(r.t, r.i)?.rank) ?? it?.rank ?? (sk ? RANK[sk.rar] : null) ?? (r.t === "emotepick" ? 5 : style || r.t === "style" ? 4 : mod || r.t === "coins" ? 2 : 1);
  const name = style ? skinFullName(r.i) : it ? it.name.replace(/^(Bannière|Tag) /, "") : sk ? sk.name : mod ? mod.name : r.t === "coins" ? `${(r.n || 0).toLocaleString("fr-FR")} pièces` : r.t === "emotepick" ? "Emote super légendaire" : r.t === "style" ? "Variante " + (SKIN_STYLES.find(s => s.id === r.i)?.name || r.i) : r.i;
  return { name, rank: rang, couleur: RCOL[rang], rarete: ["De base", ...Object.values(PRAR_NAME)][rang], how: it?.how || "", art: r.t === "killfx" || r.t === "trail" ? it?.art?.() : "" };
}
const recompenses = creerRecompenses(Object.defineProperties(Object.defineProperties({}, Object.getOwnPropertyDescriptors(passeCtx)), Object.getOwnPropertyDescriptors({
  fiche: ficheRecompense, auSalon: () => state === "lobby", roueLibre: () => wheelSet().includes(""),
  libre: () => state === "lobby" && settings.seenPatch === PATCH.version && document.body.dataset.tab === "play" && passeCtx.actif() && !windowOpen() && $("gameLoading").classList.contains("hidden") && !$("lobby").classList.contains("hidden") && !$("lobby").classList.contains("prepare-layout") && (!$("splash") || $("splash").classList.contains("hidden")) && !!lobbyChar,
  essaiEffet: (t, id) => previewCosmetic(t === "killfx" ? "killfx" : "trails", id, .72), cochonPret: id => estCochon(id) ? chargeCochon(id) : null,
  porte: r => r.type === "killfx" ? net.me?.killfx === r.id : r.type === "trail" ? net.me?.trail === r.id : r.type === "skin" && r.id.includes("~") ? net.me?.skin === r.id : passeCtx.porte(r),
  equiper(r) { if (r.type !== "killfx" && r.type !== "trail") return passeCtx.equiper(r); net.social?.send("cosmetic:select", { type: r.type, id: r.id }); net.me[r.type] = r.id; audio.play("equip"); toast(`${r.name} équipé`, "ok", { timeout: 1800 }); },
  casier(r) { document.querySelector('.tab[data-tab="skins"]').click(); const c = FICHE_CAT[r.t]; if (c) { lockCat = c; lockSel = (r.t === "banner" ? "b:" : r.t === "tag" ? "t:" : "") + r.i.split("~")[0]; renderLocker(); } },
  passe() { document.querySelector('.tab[data-tab="pass"]').click(); },
})));


// ---------- Arbre de compétences (refonte) ----------
// À gauche : points et branches. Au centre : l'arbre de la branche choisie (ou les quêtes de la semaine).
// À droite : la fiche de la compétence choisie, avec les vraies valeurs « avant → après » (ou le résumé de tes bonus).
let skillSel = null, skillBranch = "gun", skillJust = null, skillResetArm = 0;
const frN = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toLocaleString("fr-FR");
const W0 = id => S.def(id) || {};
const SPD0 = { jog: 5.9, sprint: 9.4, aim: 3.6 };
/** Lignes de statistiques de chaque effet : [icône, libellé, valeur(v cumulé), décimales, unité, plus petit = mieux, préfixe]. */
const skRows = k => SK.DETAILS[k] ? [[SK.DETAILS[k].icon, SK.DETAILS[k].label, v => v * 100, 2, " %", SK.DETAILS[k].lower]] : ({
  gunDmg: [["🔫", "Fusil d'assaut · dégâts par balle", v => W0("ar").dmg * (1 + v), 2], ["🎯", "Sniper tactique · dégâts", v => W0("sniper_tac").dmg * (1 + v), 1]],
  reload: [["🔄", "Rechargement · fusil d'assaut", v => W0("ar").reload * (1 + v), 2, " s", 1], ["🔄", "Rechargement · pistolet", v => W0("pistol").reload * (1 + v), 2, " s", 1]],
  headMul: [["💀", "Tir à la tête · fusil d'assaut", v => W0("ar").dmg * W0("ar").head * (1 + v), 1], ["💀", "Tir à la tête · pistolet", v => W0("pistol").dmg * W0("pistol").head * (1 + v), 1]],
  spread: [["✋", "Écart au jugé à 10 m · fusil d'assaut", v => W0("ar").spread.hip * 1000 * (1 + v), 1, " cm", 1]],
  kick: [["🧲", "Recul par balle · fusil d'assaut", v => W0("ar").kick * 57.3 * (1 + v), 2, "°", 1]],
  far: [["🔭", `Dégâts au-delà de ${W0("ar").far?.[0] || 50} m · fusil d'assaut`, v => Math.min(100, ((W0("ar").far?.[1] || 0.75) + v) * 100), 0, " %"]],
  mag: [["📦", "Chargeur · fusil d'assaut", v => v ? Math.ceil(W0("ar").mag * (1 + v)) : W0("ar").mag, 0, " balles"], ["📦", "Chargeur · pistolet", v => v ? Math.ceil(W0("pistol").mag * (1 + v)) : W0("pistol").mag, 0, " balles"]],
  aimDmg: [["🧘", "En visant · fusil d'assaut, par balle", v => W0("ar").dmg * (1 + v), 2]],
  sniperDmg: [["🎖️", "Sniper tactique · dégâts", v => W0("sniper_tac").dmg * (1 + v), 1], ["💀", "Sniper tactique · tir à la tête", v => W0("sniper_tac").dmg * W0("sniper_tac").head * (1 + v), 1]],
  headRefill: [["👑", "Balles rendues par élimination à la tête", v => Math.ceil(W0("ar").mag * v), 0, " / 30"]],
  meleeDmg: [["🏏", "Batte renforcée · dégâts", v => W0("bat").melee.dmg * (1 + v), 1], ["👊", "Poings · dégâts", v => W0("fists").melee.dmg * (1 + v), 1]],
  meleeSpeed: [["⚡", "Batte · temps entre deux coups", v => W0("bat").melee.cd / 1000 * (1 + v), 2, " s", 1], ["⚡", "Poings · temps entre deux coups", v => W0("fists").melee.cd / 1000 * (1 + v), 2, " s", 1]],
  meleeRange: [["📏", "Batte · portée du coup", v => W0("bat").melee.range * (1 + v), 2, " m"]],
  dash: [["💨", "Katana · distance de la ruée", v => W0("katana").melee.dash * (1 + v), 2, " m"]],
  meleeLifesteal: [["🩸", "PV rendus par élimination au corps-à-corps", v => v, 0, " PV"]],
  meleeRes: [["🛡️", "Coup de batte reçu", v => W0("bat").melee.dmg * (1 + v), 1, " dégâts", 1]],
  throwDmg: [["🪓", "Hache lancée · dégâts", v => W0("axe").throwable.dmg * (1 + v), 1], ["🔪", "Couteau lancé · dégâts", v => W0("knife").throwable.dmg * (1 + v), 1]],
  meleeShield: [["🔨", "Batte contre un ennemi à bouclier", v => W0("bat").melee.dmg * (1 + v), 1]],
  berserk: [["😤", "Sous 35 PV · dégâts au corps-à-corps", v => v ? 4 : 0, 0, " %", 0, "+"], ["🏃", "Sous 35 PV · vitesse de déplacement", v => v ? 2 : 0, 0, " %", 0, "+"]],
  maxHp: [["❤️", "PV maximum", v => 100 + v, 0, " PV"]],
  healPower: [["🩹", "Bandage · PV rendus", v => Math.round(W0("bandage").heal.amount * (1 + v)), 0, " PV"], ["🍎", "Pomme · PV rendus", v => Math.round(W0("apple").heal.amount * (1 + v)), 0, " PV"]],
  shieldPower: [["🧪", "Petite boisson · bouclier", v => Math.round(W0("shield_small").heal.shield * (1 + v)), 0], ["🧪", "Grande boisson · bouclier", v => Math.round(W0("shield_big").heal.shield * (1 + v)), 0]],
  healSpeed: [["⏱️", "Bandage · durée du soin", v => W0("bandage").heal.time * (1 + v), 2, " s", 1], ["⏱️", "Grande boisson · durée", v => W0("shield_big").heal.time * (1 + v), 2, " s", 1]],
  armorCut: [["🦺", "Dégâts arrêtés par le gilet", v => (S.ARMOR_CUT + v) * 100, 0, " %"]],
  regen: [["💚", "Régénération hors combat", v => v, 2, " PV/s"]],
  dmgRes: [["🪨", "Balle de fusil d'assaut reçue", v => W0("ar").dmg * (1 + v), 2, " dégâts", 1], ["💥", "Grenade reçue (au centre)", v => W0("grenade").proj.explode.dmg * (1 + v), 1, " dégâts", 1]],
  boomRes: [["🧯", "Grenade reçue (au centre)", v => W0("grenade").proj.explode.dmg * (1 + v), 1, " dégâts", 1]],
  moveSpeed: [["🏃", "Vitesse de course", v => SPD0.jog * (1 + v), 2, " m/s"], ["💨", "Vitesse de sprint", v => SPD0.sprint * (1 + v), 2, " m/s"]],
  stamina: [["🫁", "Sprint d'une traite", v => 100 / 17 * (1 + v), 1, " s"], ["🔋", "Récupération d'endurance", v => 24 * (1 + v), 1, " /s"]],
  slide: [["🛹", "Vitesse de glissade", v => 13.5 * (1 + v), 1, " m/s"]],
  climb: [["🧗", "Vitesse d'escalade", v => 4.4 * (1 + v), 2, " m/s"]],
  jetCd: [["🚀", "Recharge du jetpack", v => 12 * (1 + v), 1, " s", 1]],
  aimSpeed: [["🐾", "Déplacement en visant", v => SPD0.aim * (1 + v), 2, " m/s"]],
  healMove: [["🚶", "Vitesse en te soignant (pomme, gnôle…)", v => Math.min(SPD0.jog, SPD0.jog * 0.55 * (1 + v)), 2, " m/s"]],
  jump: [["🦘", "Hauteur de saut", v => (7.4 * (1 + v)) ** 2 / 44, 2, " m"]],
  killSpeed: [["👻", "Vitesse pendant 1,5 s après élimination", v => v ? 5 : 0, 0, " %", 0, "+"]],
  boomDmg: [["💣", "Grenade · dégâts au centre", v => W0("grenade").proj.explode.dmg * (1 + v), 1]],
  adrenTime: [["💉", "Durée de l'adrénaline", v => W0("adrenaline").heal.adren.time * (1 + v), 1, " s"]],
  killShield: [["🦴", "Bouclier gagné par élimination", v => v, 0]],
  pickup: [["🧲", "Rayon de ramassage", v => 1.3 * (1 + v), 2, " m"]],
  burnRes: [["🔥", "Brûlures subies", v => 100 * (1 + v), 0, " %", 1]],
  stunRes: [["🪖", "Mise à terre (coup de poêle)", v => (W0("pan").melee.down || 1000) / 1000 * (1 + v), 2, " s", 1]],
  streakDmg: [["📈", "Dégâts en série de 3 éliminations", v => v * 300, 0, " %", 0, "+"]],
  startKit: [["🎒", "À la réapparition (mode libre)", v => v >= 2 ? "1 🩹 + 1 🧪" : v ? "1 🩹" : "RIEN"]],
}[k] || []);
const skFmt = (row, v) => { const x = row[2](v); return typeof x === "string" ? x : `${row[6] || ""}${frN(x, row[3] ?? 1)}${row[4] || ""}`; };
/** Une ligne « avant → après » en gros. */
function skRowHtml(row, va, vb, big = true) {
  const a = row[2](va), b = row[2](vb), txt = typeof a === "string", diff = txt ? 0 : b - a, good = txt ? a !== b : (row[5] ? diff < 0 : diff > 0);
  const d = txt || Math.abs(diff) < 1e-9 ? "" : `<span class="skr-d ${good ? "up" : "down"}">${diff > 0 ? "+" : "−"}${frN(Math.abs(diff), row[3] ?? 1)}</span>`;
  return `<div class="skr ${big ? "big" : ""}"><span class="skr-ic">${row[0]}</span><div class="skr-body"><div class="skr-lab">${row[1]}</div>
    <div class="skr-val"><span class="skr-a">${skFmt(row, va)}</span><span class="skr-arr">➜</span><span class="skr-b ${good ? "good" : ""}">${skFmt(row, vb)}</span>${d}</div></div></div>`;
}
const SK_X = { 1: [50], 2: [28, 72], 3: [16, 50, 84] };
const skState = () => { const sk = net.me?.skills || { pts: 0, levels: {}, earned: 0 }; return { sk, L: sk.levels || {} }; };
// L’implantation des 131 talents est fixe. Une sélection ne modifie que le
// contour et la fiche, sans reconstruire les boutons ni déplacer le défilement.
const skillTiers = SK.TIER_PTS.slice(1).map((_,i) => i + 1);
const skillPlans = new Map(SK.BRANCHES.map(b => {
  const nodes = SK.NODES.filter(n => n.branch === b.id), pos = {};
  for (const t of skillTiers) {
    const row = nodes.filter(n => n.tier === t);
    row.forEach((n,i) => pos[n.id] = { x: SK_X[row.length][i], y: (t - .5) * 100 / skillTiers.length });
  }
  return [b.id, { B: b, nodes, pos, max: nodes.reduce((total,n) => total + n.max * n.cost, 0) }];
}));
const skillPages = new Map();
let skillRanks, skillSidebar, skillDetailKey, skillPage, weeklyKey;
function renderSkillsTab() {
  if (state === "game" || !tabShown("skills")) return;
  const { sk, L } = skState(), W = net.me?.weekly;
  const ranks = sk.pts + "|" + JSON.stringify(L), armed = skillResetArm > Date.now();
  if (ranks !== skillRanks) {
    skillRanks = ranks; skillPages.clear(); skillSidebar = skillDetailKey = undefined;
  }
  const wDone = W ? W.quests.filter(q => q.done).length : 0;
  const wPts = W ? W.quests.reduce((s,q) => s + (q.done ? 0 : q.pts), 0) : 0;
  const key = [armed, wDone, wPts, W?.quests.length].join("|");
  if (key !== skillSidebar) {
    skillSidebar = key;
    const spent = SK.spent(L);
    $("skillsHead").innerHTML = `<div class="skp-num ${sk.pts ? "has" : ""}">${sk.pts}</div><div class="skp-t"><b>POINT${sk.pts > 1 ? "S" : ""} À DÉPENSER</b><small>${spent} investi${spent > 1 ? "s" : ""} sur ${SK.TOTAL_POINTS}</small></div>
      <div class="skp-bar"><div style="width:${Math.round(spent / SK.TOTAL_POINTS * 100)}%"></div></div>`;
    $("skillBranches").innerHTML = SK.BRANCHES.map(b => {
      const inB = SK.spent(L, b.id), mx = skillPlans.get(b.id).max, tier = SK.TIER_PTS.reduce((t, need, i) => i && inB >= need ? i : t, 1), can = skillPlans.get(b.id).nodes.some(n => !SK.canRaise(L, n.id, sk.pts));
      return `<button class="skb ${skillBranch === b.id ? "on" : ""}" data-br="${b.id}" title="${b.name}" aria-label="${b.name} · palier ${tier}" style="--bc:${b.color}"><span class="skb-ic">${b.icon}</span><span class="skb-t"><b>${b.name}</b><small>${inB} / ${mx} pts · palier ${tier}</small></span>${can ? `<span class="skb-can" title="Amélioration possible">+</span>` : ""}<span class="skb-bar"><i style="width:${Math.round(inB / mx * 100)}%"></i></span></button>`;
    }).join("") + `<button class="skb wk ${skillBranch === "weekly" ? "on" : ""}" data-br="weekly" title="Quêtes de la semaine" aria-label="Quêtes de la semaine" style="--bc:#ffd27a"><span class="skb-ic">📅</span><span class="skb-t"><b>Quêtes de la semaine</b><small>${wDone} / ${W?.quests.length || 0} terminées${wPts ? ` · encore ${wPts} pts` : ""}</small></span></button>
      <button class="skb-reset ${armed ? "arm" : ""}" id="skillReset" ${spent ? "" : "disabled"}>${armed ? "⚠ CONFIRMER : tout rendre" : "♻ Réinitialiser (gratuit)"}</button>`;
  } else {
    const list = $("skillBranches"), active = list.querySelector(".skb.on");
    if (active?.dataset.br !== skillBranch) {
      active?.classList.remove("on");
      list.querySelector('[data-br="' + skillBranch + '"]')?.classList.add("on");
    }
  }
  const pane = $("skillTree");
  if (skillPage && skillPage.id !== skillBranch) skillPage.top = skillPage.scroll.scrollTop;
  if (skillBranch === "weekly") {
    const wk = Math.floor(Date.now()/3600000) + "|" + JSON.stringify(W);
    if (skillPage || weeklyKey !== wk) renderWeekly();
    weeklyKey = wk; skillPage = null;
  } else {
    const page = skillTreePage(skillBranch, sk, L);
    if (skillPage !== page) {
      const top = skillPage?.id === page.id ? skillPage.scroll.scrollTop : page.top;
      pane.replaceChildren(page.head, page.scroll);
      page.scroll.scrollTop = top;
      skillPage = page;
    }
    selectSkill(skillSel);
    return;
  }
  if (skillDetailKey !== skillSel) { skillDetailKey = skillSel; renderSkillDetail(); }
}
function selectSkill(id) {
  skillSel = id;
  const root = $("skillTree"), active = root.querySelector(".skn.sel");
  if (active?.dataset.sk !== id) {
    active?.classList.remove("sel");
    if (id) root.querySelector('[data-sk="' + id + '"]')?.classList.add("sel");
  }
  if (skillDetailKey !== id) { skillDetailKey = id; renderSkillDetail(); }
}
function skillTreePage(id, sk, L) {
  const cached = skillPages.get(id);
  if (cached) return cached;
  const { B, nodes, pos } = skillPlans.get(id), inB = SK.spent(L, id);
  const lines = nodes.filter(n => n.req && pos[n.req[0]]).map(n => { const a = pos[n.req[0]], b = pos[n.id], ok = (L[n.req[0]] | 0) >= n.req[1];
    return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${ok ? "on" : ""}" vector-effect="non-scaling-stroke"/>`; }).join("");
  const page = document.createElement("template");
  page.innerHTML = `<div class="skt-head" style="--bc:${B.color}"><span class="skt-ic">${B.icon}</span><div><b>${B.name}</b><small>${B.desc}</small></div><span class="skt-pts"><b>${inB}</b> pts investis</span></div>
    <div class="skt-scroll"><div class="skt-body" style="--bc:${B.color}">
      ${skillTiers.map(t => { const need = SK.TIER_PTS[t], open = inB >= need; return `<div class="skt-tier ${open ? "open" : ""}"><span class="skt-tl">PALIER ${t}</span><small>${open ? (need ? `✓ ${need} pts` : "ouvert") : `🔒 ${inB} / ${need} pts`}</small></div>`; }).join("")}
      <div class="skt-graph"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
      ${nodes.map(n => { const r = L[n.id] | 0, err = SK.canRaise(L, n.id, sk.pts), open = inB >= SK.TIER_PTS[n.tier] && (!n.req || (L[n.req[0]] | 0) >= n.req[1]), p = pos[n.id];
        return `<button class="skn ${r ? "has" : ""} ${r >= n.max ? "max" : ""} ${!err ? "can" : ""} ${open || r ? "" : "lock"} ${n.ultimate ? "ult" : ""}" data-sk="${n.id}" style="left:${p.x}%;top:${p.y}%">
          <span class="skn-c"><span class="skn-ico">${n.icon}</span></span>${!err ? `<span class="skn-plus">+</span>` : !open && !r ? `<span class="skn-lock">🔒</span>` : ""}
          <span class="skn-name">${n.name}</span><span class="skn-pips">${Array.from({ length: n.max }, (_, i) => `<i class="${i < r ? "on" : ""}"></i>`).join("")}</span></button>`; }).join("")}
      </div>
    </div></div>`;
  const [head,scroll] = page.content.children;
  const view = { id, head, scroll, top: 0 };
  if (skillJust) scroll.querySelector('[data-sk="' + skillJust + '"]')?.classList.add("just");
  const limit = settings.perfMode && settings.ultraPerf ? 1 : (navigator.deviceMemory || 4) >= 8 ? SK.BRANCHES.length : 2;
  while (skillPages.size >= limit) skillPages.delete(skillPages.keys().next().value);
  skillPages.set(id, view);
  return view;
}
function renderSkillDetail() {
  const el = $("skillDetail"), n = skillSel && SK.BY_ID[skillSel], { sk, L } = skState();
  if (!n) { // rien de choisi : résumé de tous les bonus actifs + mode d'emploi
    const tot = {}; for (const id in L) { const m = SK.BY_ID[id], r = L[id] | 0; if (m && r) for (const k in m.fx) tot[k] = (tot[k] || 0) + m.fx[k] * Math.min(r, m.max); }
    const keys = SK.NODES.flatMap(m => Object.keys(m.fx)).filter((k, i, a) => a.indexOf(k) === i && tot[k]);
    el.innerHTML = `<div class="skd-top"><span class="skd-chip">RÉSUMÉ</span><span class="skd-tier">${SK.spent(L)} pts investis</span></div>
      <div class="skd-name">Tes bonus actifs</div>
      ${keys.length ? `<div class="skd-sum">${keys.map(k => skRows(k).slice(0, 1).map(row => skRowHtml(row, 0, tot[k], false)).join("")).join("")}</div>` : `<div class="skd-empty">Aucun bonus pour l'instant. Choisis une compétence dans l'arbre pour voir exactement ce qu'elle change.</div>`}
      <div class="skd-sec">COMMENT ÇA MARCHE</div>
      <div class="skd-how"><div><span>📅</span><p><b>Gagne des points</b> avec les quêtes de la semaine et les ⭐ du passe de combat.</p></div>
        <div><span>🌳</span><p><b>Améliore une compétence</b> : 1 point par rang (3 pour une ultime).</p></div>
        <div><span>🔓</span><p><b>Paliers</b> : investis ${SK.TIER_PTS.slice(2).join(" · ")} points dans une branche pour ouvrir les paliers 2 à ${SK.TIER_PTS.length - 1}.</p></div>
        <div><span>♻️</span><p><b>Réinitialisation gratuite</b>, quand tu veux. Les bonus marchent dans toutes les parties.</p></div></div>`;
    return;
  }
  const B = SK.BRANCHES.find(b => b.id === n.branch), r = L[n.id] | 0, err = SK.canRaise(L, n.id, sk.pts), k = Object.keys(n.fx)[0], per = n.fx[k], rows = skRows(k);
  const inB = SK.spent(L, n.branch), need = SK.TIER_PTS[n.tier], max = r >= n.max, va = per * r, vb = per * (max ? r : r + 1);
  const req = [[inB >= need, need ? `Palier ${n.tier} : ${need} pts dans « ${B.name} » <em>(${inB} / ${need})</em>` : `Palier ${n.tier} : ouvert`]];
  if (n.req) req.push([(L[n.req[0]] | 0) >= n.req[1], `« ${SK.BY_ID[n.req[0]].name} » rang ${n.req[1]} <em>(actuel : ${L[n.req[0]] | 0})</em>`]);
  if (!max) req.push([sk.pts >= n.cost, `${n.cost} point${n.cost > 1 ? "s" : ""} de compétence <em>(tu en as ${sk.pts})</em>`]);
  el.innerHTML = `<div class="skd-top" style="--bc:${B.color}"><span class="skd-chip">${B.icon} ${B.name}</span><span class="skd-tier">PALIER ${n.tier}</span>${n.ultimate ? `<span class="skd-ult">ULTIME</span>` : ""}</div>
    <div class="skd-hero" style="--bc:${B.color}"><div class="skd-icon ${n.ultimate ? "ult" : ""} ${r ? "has" : ""}"><span>${n.icon}</span></div>
      <div><div class="skd-name">${n.name}</div><div class="skd-rank">Rang <b>${r}</b> / ${n.max}</div><div class="skd-pips">${Array.from({ length: n.max }, (_, i) => `<i class="${i < r ? "on" : i === r && !max ? "next" : ""}"></i>`).join("")}</div></div></div>
    <div class="skd-desc">${n.desc}</div>
    <div class="skd-sec">${max ? "EFFET ACTUEL · RANG MAXIMUM" : r ? `RANG ${r} ➜ RANG ${r + 1}` : "SI TU L'APPRENDS"}</div>
    <div class="skd-rows">${rows.map(row => max ? skRowHtml(row, 0, va) : skRowHtml(row, va, vb)).join("")}</div>
    ${!max && n.max > 1 && rows[0] ? `<div class="skd-full">Au rang ${n.max} : <b>${skFmt(rows[0], 0)} ➜ ${skFmt(rows[0], per * n.max)}</b> <span>(${rows[0][1].split(" · ").pop()})</span></div>` : ""}
    <div class="skd-req">${req.map(([ok, t]) => `<div class="${ok ? "ok" : "no"}"><span>${ok ? "✓" : "✗"}</span>${t}</div>`).join("")}</div>
    <button class="btn primary skd-up" id="skillUp" ${err ? "disabled" : ""}>${max ? "✓ AU MAXIMUM" : req.slice(0, -1).some(x => !x[0]) ? "🔒 CONDITIONS NON REMPLIES" : sk.pts < n.cost ? `IL TE MANQUE ${n.cost - sk.pts} POINT${n.cost - sk.pts > 1 ? "S" : ""}` : `AMÉLIORER · ${n.cost} POINT${n.cost > 1 ? "S" : ""}`}</button>`;
}
/** Quêtes de compétence de la semaine (les mêmes pour tout le monde, renouvelées chaque lundi). */
function renderWeekly() {
  const W = net.me?.weekly, el = $("skillTree"); if (!W) { el.innerHTML = `<div class="skd-empty">Connexion au serveur…</div>`; return; }
  const ms = W.ends - Date.now(), d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, done = W.quests.filter(q => q.done);
  const TN = { easy: "FACILE", medium: "MOYENNE", hard: "DIFFICILE" };
  el.innerHTML = `<div class="skt-head" style="--bc:#ffd27a"><span class="skt-ic">📅</span><div><b>Quêtes de la semaine</b><small>Les mêmes pour tout le monde. Nouvelles dans ${d ? d + " j " : ""}${h} h.</small></div><span class="skt-pts"><b>${done.reduce((s, q) => s + q.pts, 0)}</b> pts gagnés</span></div>
    <div class="wk-grid">${W.quests.map(q => `<div class="wq ${q.done ? "done" : ""} t-${q.tier}"><div class="wq-top"><span class="wq-tier">${TN[q.tier] || ""}</span><span class="wq-rew">⭐ +${q.pts} pt${q.pts > 1 ? "s" : ""} · ${q.xp} XP</span></div>
      <b class="wq-name">${q.done ? "✓ " : ""}${q.name}</b><div class="wq-desc">${q.desc}</div>
      <div class="q-bar"><div style="width:${Math.round(Math.min(1, q.have / q.n) * 100)}%"></div></div><div class="q-prog">${q.done ? "Terminée" : `${q.have.toLocaleString("fr-FR")} / ${q.n.toLocaleString("fr-FR")}`}</div></div>`).join("")}</div>`;
}
$("skillBranches").addEventListener("click", e => {
  if (e.target.closest("#skillReset")) { // deux clics : on demande confirmation dans le bouton lui-même
    if (skillResetArm > Date.now()) { skillResetArm = 0; audio.play("back"); net.social?.send("skill:reset"); skillSel = null; }
    else { skillResetArm = Date.now() + 3000; audio.play("click"); setTimeout(() => { if ($("tab-skills") && !$("tab-skills").classList.contains("hidden")) renderSkillsTab(); }, 3100); }
    renderSkillsTab(); return;
  }
  const b = e.target.closest("[data-br]"); if (!b) return;
  skillBranch = b.dataset.br; if (skillSel && SK.BY_ID[skillSel]?.branch !== skillBranch) skillSel = null; audio.play("click"); renderSkillsTab();
});
$("skillTree").addEventListener("click", e => { const b = e.target.closest("[data-sk]"); if (!b) { if (e.target.closest(".skt-graph") && skillSel) selectSkill(null); return; } audio.play("click"); selectSkill(b.dataset.sk); });
$("skillDetail").addEventListener("click", e => {
  if (e.target.id !== "skillUp" || !skillSel) return;
  audio.play("equip"); net.social?.send("skill:up", skillSel); skillJust = skillSel;
  const id = skillJust;
  setTimeout(() => {
    if (skillJust === id) skillJust = null;
    skillPages.get(SK.BY_ID[id].branch)?.scroll.querySelector('[data-sk="' + id + '"]')?.classList.remove("just");
  }, 700);
});

// ---------- Notes de mise à jour ----------
let patchTab = 0;
const PATCH_VERS = [PATCH, ...(PATCH.history || [])];
// un onglet par version, la dernière d'abord (les sections de toutes les versions faisaient une soixantaine de boutons), puis tout l'historique
const PATCH_TABS = [...PATCH_VERS.map(V => V.version), "Tout l'historique"];
const patchSection = s => (s.intro ? `<p class="pn-intro">${s.intro}</p>` : "") + (s.items || []).map(it => typeof it === "string" ? `<div class="pn-line">• ${it}</div>`
  : `<div class="pn-item ${it.tag || ""}"><div class="pn-name"><b>${it.name}</b>${it.tag ? `<span class="pn-tag ${it.tag}">${{ nerf: "NERF", buff: "BUFF", ajust: "AJUSTÉ", new: "NOUVEAU" }[it.tag] || ""}</span>` : ""}</div>${(it.changes || []).map(c => `<div class="pn-ch">${c}</div>`).join("")}</div>`).join("");
function openPatch() { patchTab = 0; renderPatch(); show("patchModal"); show("patchDot", false); settings.seenPatch = PATCH.version; saveSettings("seenPatch"); audio.play("open"); }
function closePatch() { show("patchModal", false); audio.play("close"); }
function renderPatch() {
  const all = patchTab >= PATCH_VERS.length, cur = all ? PATCH : PATCH_VERS[patchTab];
  $("patchTitle").textContent = cur.title; $("patchDate").textContent = `${cur.date} · version ${cur.version}`;
  $("patchNav").innerHTML = PATCH_TABS.map((t, i) => `<button data-pt="${i}" class="${i === patchTab ? "on" : ""}">${t}</button>`).join("");
  // tout l'historique : chaque version précédente sous un trait avec son numéro
  $("patchBody").innerHTML = (all ? PATCH_VERS : [cur]).map((V, vi) => (vi > 0 ? `<div class="pn-sep"><span>Version ${V.version} · ${V.date} — ${V.title}</span></div>` : "") + V.sections.map(s => `<h3 class="pn-h">${s.icon || ""} ${s.title}</h3>` + patchSection(s)).join("")).join("");
}
$("patchNav").addEventListener("click", e => { const b = e.target.closest("[data-pt]"); if (!b) return; patchTab = +b.dataset.pt; audio.play("click"); renderPatch(); $("patchBody").scrollTop = 0; });
$("patchClose").onclick = closePatch; $("patchBtn").onclick = () => openPatch();
$("patchModal").addEventListener("mousedown", e => { if (e.target.id === "patchModal") closePatch(); });
// Bande-annonce : chargée seulement quand on la lance (jeu installé : lue sur le serveur, son image aussi ; index.html ne la nomme pas, le jeu installé ne l'a pas). La musique du salon se tait pendant ce temps.
const SITE = isDesktop ? String(serverEndpoint()).replace(/^ws/, "http").replace(/\/+$/, "") + "/" : "";
{ const i = $("trailerBtn").querySelector("img"), v = $("trailerVideo"); i.onerror = () => { i.style.display = "none"; }; v.poster = i.src = SITE + "video/saison1.jpg";
  v.onerror = () => { if (v.src) { closeTrailer(); toast("La bande-annonce n'a pas pu se charger. Réessaie dans un instant.", "error"); } }; }
function openTrailer() { const v = $("trailerVideo"); if (!v.src) v.src = SITE + "video/saison1.mp4"; show("trailerModal"); audio.stopMusic(); v.volume = Math.min(1, (settings.volMaster ?? 80) / 100) ** 1.6; focusMute(); v.currentTime = 0; v.play().catch(() => {}); }
function closeTrailer() { const v = $("trailerVideo"); if ($("trailerModal").classList.contains("hidden")) return; v.pause(); show("trailerModal", false); if (state === "lobby") audio.startMusic(); }
$("trailerBtn").onclick = openTrailer; $("trailerClose").onclick = () => { audio.play("close"); closeTrailer(); }; $("trailerVideo").onended = closeTrailer;
$("trailerModal").addEventListener("mousedown", e => { if (e.target.id === "trailerModal") closeTrailer(); });
show("patchDot", settings.seenPatch !== PATCH.version);
// ---------- Casier (refonte) : catégories → liste triée (possédé d'abord, ligne de séparation, filtres) ----------
const RANK = { [SKINS[0]?.rar]: 0, "#8b95a3": 0, "#4fd18b": 1, "#46b6ff": 2, "#a26bff": 3, "#ffa040": 4, "#ffe600": 5, base: 0, easy: 1, medium: 2, hard: 3, epic: 4, super: 5 };
const RCOL = ["#8b95a3", "#4fd18b", "#46b6ff", "#a26bff", "#ffa040", "#ffe600"];
/** Objet à ne pas montrer : cochon encore mystère, ou récompense retirée du passe que ce compte n'a pas. */
const horsListe = (type, id) => COCHONS.secret(type, id) || (PASS.retire(type, id) && !(net.me?.unlocked?.[type + "s"] || []).includes(id));
/** Où obtenir un objet du passe de combat. */
const passHow = (type, id) => { const pc = COCHONS.sourceOf(type, id); if (pc) return { how: net.me?.cochons?.ouvert ? `Passe cochons — niveau ${pc.lvl}` : "Exclusif du passe cochons de janvier 2027 (terminé)", rank: RANK[pc.rar] ?? 3 }; const r = PASS.sourceOf(type, id); if (r) return { how: r.past ? `Passe de la ${r.season.name} (terminée)` : `Passe de combat — niveau ${r.reward.lvl}`, rank: RANK[r.reward.rar] ?? 3 }; const z = DCH.REWARDS.find(x => x.type === type && x.id === id); if (z) return { how: "Décharge — termine le niveau 5", rank: RANK[z.rar] ?? 4 };
  const nz = (DCH.NIGHTMARE_REWARDS || []).find(x => x.type === type && x.id === id); if (nz) return { how: "Décharge — termine le niveau Cauchemar", rank: 5 };
  const ms = ACH.MILESTONES.find(m => m.reward.type === type && m.reward.id === id); if (ms) return { how: `Succès — atteins ${ms.pts} points de succès`, rank: 4 };
  const mc = type === "banner" && MAPCH.MAPS.find(m => m.banner === id); return mc ? { how: `Défi de carte (or) — ${mc.name}`, rank: 3 } : null; };
const shopRank = (type, id) => { const it = [...(shop?.items || [])].find(x => x.type === type && x.id === id); return it ? RANK[it.rar] : null; };
const coatSw = id => COAT_SW[id] || coatSwatchCss(id) || "#333";
/** Recherche dans le casier : sans accents ni majuscules. */
const fold = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
let lockQuery = {};
const WCATS = [["all", "Toutes"], ["pistol", "Pistolets"], ["smg", "PM"], ["ar", "Fusils d'assaut"], ["shotgun", "Pompes"], ["sniper", "Snipers"], ["lmg", "Mitrailleuses"], ["launcher", "Lanceurs"], ["special", "Spéciales"], ["melee", "Corps-à-corps"]];
const WPREVIEW = { all: "ar", pistol: "deagle", smg: "vector", ar: "ar", shotgun: "shotgun", sniper: "sniper_tac", lmg: "lmg", launcher: "rpg", special: "crossbow", melee: "katana" };
let lockCat = null, lockSel = null, lockWcat = "all", sortOwned = "recent", sortLocked = "near";
function coatMap() { return Object.fromEntries(String(net.me?.coat || "").split(";").filter(Boolean).map(x => x.includes(":") ? x.split(":") : ["all", x])); }
function lockerItems(cat) {
  const u = net.me?.unlocked || {}, at = net.me?.unlockedAt || {}, list = [];
  const prog = (type, id) => { const q = questForReward(type, id); return q ? { p: Math.min(1, statValue(q.stat) / q.n), how: `${q.name} : ${q.desc} (${Math.min(q.n, Math.floor(statValue(q.stat)))} / ${q.n})`, rank: RANK[q.tier] ?? 2 } : null; };
  if (cat === "skins") for (const sk of SKINS) { if (sk.variantOf) continue; const q = prog("skin", sk.id), ps = passHow("skin", sk.id); list.push({ id: sk.id, name: sk.name, owned: (u.skins || []).includes(sk.id), rank: RANK[sk.rar] ?? 1, p: q?.p ?? 0, how: ps?.how || (sk.shop ? "Disponible en boutique" : q?.how || ""), at: at["skins:" + sk.id] || 0, art: () => lockerPortrait(sk.id) }); }
  if (cat === "bags") for (const b of BAGS) { if (horsListe("bag", b.id)) continue; const q = prog("bag", b.id), ps = passHow("bag", b.id); list.push({ id: b.id, name: b.name, owned: (u.bags || []).includes(b.id), rank: ps?.rank ?? q?.rank ?? shopRank("bag", b.id) ?? (b.shop ? 3 : b.free ? 0 : 1), p: q?.p ?? 0, how: ps?.how || (b.shop ? "Disponible en boutique" : q?.how || ""), at: at["bags:" + b.id] || 0, art: () => accessoryArt("bag",b.id) }); }
  if (cat === "emotes") for (const e of EMOTES) { const q = prog("emote", e.id), ps = passHow("emote", e.id); list.push({ id: e.id, name: e.label, owned: !e.quest || (u.emotes || []).includes(e.id), rank: e.rar === "super" ? 5 : ps?.rank ?? q?.rank ?? (e.shop ? 3 : 0), p: q?.p ?? 0, how: ps?.how || (e.weekly ? "Spéciale de la semaine (boutique)" : e.shop ? "Disponible en boutique" : q?.how || ""), at: at["emotes:" + e.id] || 0, art: () => accessoryArt("emote", e.id) }); }
  if (cat === "loadings") for (const l of LOADINGS) { if (horsListe("loading", l.id)) continue; const q = prog("loading", l.id), ps = passHow("loading", l.id); list.push({ id: l.id, name: l.name, owned: (u.loadings || []).includes(l.id), rank: RANK[l.rar] ?? 1, p: q?.p ?? 0, how: ps?.how || (l.shop ? "Disponible en boutique" : q?.how || ""), at: at["loadings:" + l.id] || 0, art: () => `<img class="ld-thumb" data-ld="${l.id}" alt="">` }); }
  if (cat === "profile") { // bannières puis tags
    for (const b of BANNERS) { if (horsListe("banner", b.id)) continue; const q = prog("banner", b.id), ps = passHow("banner", b.id); list.push({ id: "b:" + b.id, name: "Bannière " + b.name, owned: (u.banners || []).includes(b.id), rank: RANK[b.rar] ?? (b.rar === "super" ? 5 : 1), p: q?.p ?? 0, how: ps?.how || q?.how || (b.free ? "" : "Disponible en boutique"), at: at["banners:" + b.id] || 0, art: () => `<span class="sa-ban" style="${bannerStyle(b.id)}"></span>` }); }
    for (const t of TAGS) { if (horsListe("tag", t.id)) continue; const q = prog("tag", t.id), ps = passHow("tag", t.id); list.push({ id: "t:" + t.id, name: "Tag " + t.name, owned: (u.tags || []).includes(t.id), rank: RANK[t.rar] ?? (t.rar === "super" ? 5 : 1), p: q?.p ?? 0, how: ps?.how || q?.how || (t.free ? "" : "Disponible en boutique"), at: at["tags:" + t.id] || 0, art: () => `<span class="sa-tag">${tagHtml(t.id)}</span>` }); }
  }
  if (cat === "killfx" || cat === "trails") for (const c of cat === "killfx" ? CO.KILLFX : CO.TRAILS) {
    const owned = !!c.free || (u[cat] || []).includes(c.id), q = prog(cat === "killfx" ? "killfx" : "trail", c.id); list.push({ id: c.id, name: c.name, owned, rank: RANK[c.rar] ?? 1, p: q?.p ?? 0, how: c.free ? "De base" : q?.how || "Disponible en boutique", at: at[cat + ":" + c.id] || 0, art: () => cosArt(cat === "killfx" ? "killfx" : "trail", c.id) });
  }
  if (cat === "poses") for (const c of IDLES) { const ps = passHow("pose", c.id), q = prog("pose", c.id); list.push({ id: c.id, name: c.name, owned: !!c.free || (u.poses || []).includes(c.id), rank: c.free ? 0 : ps?.rank ?? q?.rank ?? shopRank("pose", c.id) ?? 2, p: q?.p ?? 0, how: c.free ? "De base" : ps?.how || q?.how || "Disponible en boutique", at: at["poses:" + c.id] || 0, art: () => accessoryArt("pose",c.id) }); }
  if (cat === "coats") for (const c of COATS) { const q = prog("coat", c.id), ps = passHow("coat", c.id); list.push({ id: c.id, name: c.name, owned: (u.coats || []).includes(c.id), rank: ps?.rank ?? q?.rank ?? shopRank("coat", c.id) ?? RANK[c.rar] ?? (c.shop ? 3 : 0), p: q?.p ?? 0, how: ps?.how || (c.shop ? "Disponible en boutique" : q?.how || ""), at: at["coats:" + c.id] || 0, art: () => `<span class="coat-sw big" style="background:${coatSw(c.id)}"></span>` }); }
  return list;
}
function accessoryArt(type,id) {
  const src=previewSource(type+"-"+id, "webp");
  if (!src) return `<span class="sa-ico">${type==="pose" ? icon("pose") : type==="emote" ? EMOTES.find(e=>e.id===id)?.icon || "💃" : bagIcon(id)}</span>`;
  return `<img loading="lazy" decoding="async" class="accessory-art ${type}" src="${src}" alt="">`;
}
function equippedId(cat) { if (cat === "profile") return lockSel?.startsWith("t:") ? "t:" + (net.me?.tag || "") : "b:" + (net.me?.banner || ""); if (cat === "poses") return net.me?.pose || "none"; if (cat === "killfx") return net.me?.killfx || "none"; if (cat === "trails") return net.me?.trail || "none"; if (cat === "skins") return baseSkinId(net.me?.skin); if (cat === "bags") return net.me?.bag || "none"; if (cat === "loadings") return net.me?.loading || "default"; if (cat === "coats") return coatMap()[lockWcat] || (lockWcat === "all" ? "none" : null); return null; }
const LOCK_CATS = [["skins", "SKINS", "shirt"], ["bags", "SACS À DOS", "bag"], ["emotes", "EMOTES", "dance"], ["coats", "REVÊTEMENTS", "brush"], ["profile", "PROFIL", "card"], ["loadings", "ÉCRANS DE CHARGEMENT", "image"], ["killfx", "EFFETS D'ÉLIMINATION", "burst"], ["trails", "TRAÎNÉES DE JETPACK", "rocket"], ["poses", "POSES DE SALON", "pose"]];
const IDLES = [{ id: "none", name: "Naturelle", free: true }, ...LOBBY_IDLES];
function renderLockerHome() {
  // L'accueil ne demande ni portraits, ni quêtes, ni rang de rareté.
  const cats = LOCK_CATS, u = net.me?.unlocked || {};
  const catalogs = { skins: SKINS, bags: BAGS, emotes: EMOTES, loadings: LOADINGS,
    coats: COATS, banners: BANNERS, tags: TAGS, killfx: CO.KILLFX, trails: CO.TRAILS, poses: IDLES };
  refreshMarkup("lockerHome", cats.map(([k, n, ic]) => {
    let o = 0, total = 0;
    for (const key of k === "profile" ? ["banners", "tags"] : [k]) {
      const owned = u[key];
      for (const item of catalogs[key]) {
        if (key === "skins" && item.variantOf || horsListe(key.slice(0, -1), item.id)) continue;
        total++;
        if (owned?.includes(item.id) || (key === "emotes" && !item.quest) ||
            ((key === "killfx" || key === "trails" || key === "poses") && item.free)) o++;
      }
    }
    return `<button class="lh-card" data-lc="${k}"><span class="lh-ico">${icon(ic)}</span><b>${n}</b><span class="muted">${o} / ${total} débloqués</span><div class="lh-bar"><div style="width:${Math.round(o / total * 100)}%"></div></div></button>`; }).join(""));
}
// Les vignettes 3D du casier partagent le cache du passe. Une image
// hors champ ne lance ni requête ni rendu du mannequin.
const lockerImages = new IntersectionObserver(entries => {
  for (const {target: img,isIntersecting} of entries) {
    if (!isIntersecting || !img.isConnected) continue;
    lockerImages.unobserve(img);
    fillPortraits(img.parentElement);
  }
}, {root:$("lcList"),rootMargin:"160px 0px"});
function lockerPortrait(id) {
  return `<img class="sc-portrait" data-portrait="${id}" alt="">`;
}
function renderLocker() {
  lockerImages.disconnect();
  if (!lockCat) { show("lockerHome"); show("lockerCat", false); renderLockerHome(); return; }
  show("lockerHome", false); show("lockerCat");
  const all = lockerItems(lockCat), eq = equippedId(lockCat), set = wheelSet(), q = fold(lockQuery[lockCat]);
  // recherche : on ne garde que ce qui correspond (nom, ou moyen de l'obtenir) ; vide = tout
  const items = q ? all.filter(x => searchCosmetic(lockCat,x,q)) : all;
  if ($("lcSearch").value !== (lockQuery[lockCat] || "")) $("lcSearch").value = lockQuery[lockCat] || "";
  show("lcSearchClear", !!q);
  const favorites = new Set(net.me?.favorites || []);
  const isFavorite = x => favorites.has(lockCat + ":" + x.id);
  const own = items.filter(x => x.owned), lock = items.filter(x => !x.owned);
  const sortGroup = (list, order, priority) => {
    if (order === "season" || order === "seasonAsc") {
      const direction = order === "season" ? -1 : 1;
      for (const item of list) item.season = originOf(lockCat, item.id).season;
      list.sort((a,b) => direction * (a.season - b.season) || priority(a,b));
    } else if (order === "fav") list.sort((a,b) => Number(isFavorite(b)) - Number(isFavorite(a)) || priority(a,b));
    else if (order === "rar") list.sort((a,b) => b.rank - a.rank);
    else if (order === "old" || order === "far") list.sort((a,b) => priority(b,a));
    else list.sort(priority);
  };
  sortGroup(own, sortOwned, (a,b) => b.at - a.at);
  sortGroup(lock, sortLocked, (a,b) => b.p - a.p);
  $("lcTitle").textContent = Object.fromEntries(LOCK_CATS.map(c => [c[0], c[1]]))[lockCat]; $("lcCount").textContent = q ? `${items.length} résultat${items.length > 1 ? "s" : ""} sur ${all.length}` : `${own.length} / ${all.length} débloqués`;
  show("lcWeapons", lockCat === "coats"); if (lockCat === "coats") $("lcWeapons").innerHTML = WCATS.map(([k, n]) => `<button data-wc="${k}" class="${lockWcat === k ? "on" : ""}">${n}${coatMap()[k] && coatMap()[k] !== "none" ? " •" : ""}</button>`).join("");
  const card = x => {
    const active = isFavorite(x);
    const label = pesc((active ? "Retirer des favoris — " : "Ajouter aux favoris — ") + x.name);
    return `<div class="lc-tile">
      <button class="lc-card ${x.id === lockSel ? "sel" : ""} ${x.owned ? "" : "locked"} ${(lockCat === "emotes" ? set.includes(x.id) : lockCat === "profile" ? x.id === "b:" + net.me?.banner || x.id === "t:" + net.me?.tag : x.id === eq) ? "eq" : ""}" data-li="${x.id}" style="--rc:${RCOL[x.rank] || RCOL[1]}"><div class="lc-art">${x.art()}</div><div class="lc-name">${x.name}</div>${originLabel(lockCat,x.id,true)}${x.owned ? "" : `<div class="lc-prog"><div style="width:${Math.round(x.p * 100)}%"></div></div>`}</button>
      <button class="lc-star" data-favorite="${x.id}" aria-pressed="${active}" title="${label}" aria-label="${label}">${active ? "★" : "☆"}</button>
    </div>`;
  };
  const seg = (name, cur, opts) => {
    const asc = cur === "seasonAsc", season = asc || cur === "season";
    const hint = season ? (asc ? "Saisons anciennes en premier" : "Saisons récentes en premier") + " · Cliquer pour inverser" : "Trier par saison d’origine";
    return `<div class="seg small lc-sort" data-sort="${name}">${opts.map(([k,n]) => `<button data-v="${k}" class="${cur === k ? "on" : ""}">${n}</button>`).join("")}
      <button data-v="season" class="${season ? "on" : ""}" aria-pressed="${season}" title="${hint}" aria-label="${hint}">Saison${season ? (asc ? " ↑" : " ↓") : ""}</button></div>`;
  };
  const focused = $("lcList").querySelector("[data-favorite]:focus")?.dataset.favorite;
  $("lcList").innerHTML = !items.length ? `<div class="lc-empty"><div>🔎</div>Aucun résultat pour « ${pesc(lockQuery[lockCat])} »<button class="btn small ghost" data-clear="1">Effacer la recherche</button></div>`
    : `<div class="lc-sec">OBTENUS · ${own.length} ${seg("owned", sortOwned, [["recent", "Récent"], ["old", "Ancien"], ["rar", "Rareté"], ["fav", "★ Favoris"]])}</div><div class="lc-grid">${own.length ? own.map(card).join("") : `<div class="muted lc-none">${q ? "Rien d'obtenu qui corresponde." : "Rien pour l'instant."}</div>`}</div>
    ${lock.length ? `<div class="lc-sep"><span>À DÉBLOQUER · ${lock.length}</span>${seg("locked", sortLocked, [["near", "Proche d'obtenir"], ["far", "Loin d'obtenir"], ["rar", "Rareté"], ["fav", "★ Favoris"]])}</div><div class="lc-grid">${lock.map(card).join("")}</div>` : ""}`;
  if (focused) $("lcList").querySelector(`[data-favorite="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  for(const img of $("lcList").querySelectorAll("img[data-portrait]")) {
    const url=portraits.get(img.dataset.portrait);
    if(url) { img.src=url; img.classList.add("ready"); }
    else lockerImages.observe(img);
  }
  fillLoadThumbs($("lcList"));
  if (lockCat === "profile") fitTags($("lcList"));
  renderLockerDetail(all,set,eq);
}
/** Casier : mesure chaque tag (largeur en em) pour que la feuille de style le réduise à la largeur de sa carte. */
function fitTags(root) {
  const L = [...root.querySelectorAll(".lc-art .ptag")], E = L.map(p => p.getBoundingClientRect().width / parseFloat(getComputedStyle(p).fontSize));
  L.forEach((p, i) => { if (E[i] > 0) p.style.setProperty("--em", (E[i] + .05).toFixed(2)); });
}
function renderLockerDetail(all,set,eq) {
  const sel = all.find(x => x.id === lockSel); // la sélection reste affichée même si la recherche la masque
  if ($("skinDetail").parentElement === $("lcDetail")) $("skinHold").append($("skinDetail")); // on récupère la fiche du skin avant de réécrire le détail
  let det = sel ? `<div><b>${sel.name}</b>${lockCat==="skins"?"":originLabel(lockCat,sel.id)}<div class="muted">${sel.owned ? "Débloqué" : sel.how || "Verrouillé"}</div></div>` : `<div class="muted">Clique un objet pour l'essayer sur ton perso.</div>`;
  if (sel && lockCat === "loadings") det += `<img class="lc-ldbig" data-ld="${sel.id}" alt="">`;
  if (sel && lockCat === "emotes") det += `<div class="lc-btns"><button class="btn small ghost" data-act="try">▶ ESSAYER</button>${sel.owned && set.includes(sel.id) ? `<button class="btn small ghost" data-act="unwheel">RETIRER DE LA ROUE</button>` : ""}</div>`;
  if (lockCat === "emotes") { // mini roue : clique une case pour y placer l'emote sélectionnée (remplace / échange)
    det += `<div class="lc-wheel-t">TA ROUE <span class="muted">${sel?.owned ? "— clique une case pour y mettre « " + sel.name + " »" : "— choisis une emote débloquée puis une case"}</span></div><div class="lc-wheel">${set.map((id, i) => { const e = EMOTES.find(x => x.id === id), a = i / 8 * Math.PI * 2 - Math.PI / 2;
      return `<button class="lw-slot ${id && id === sel?.id ? "cur" : ""} ${e ? "" : "empty"}" data-ws="${i}" style="left:${50 + Math.cos(a) * 38}%;top:${50 + Math.sin(a) * 38}%" title="${e ? e.label : "Case vide"}">${e ? e.icon : "+"}</button>`; }).join("")}<div class="lw-mid">${sel?.owned ? EMOTES.find(x => x.id === sel.id)?.icon || "" : "💃"}</div></div>`; }
  else if (sel && sel.owned && lockCat === "profile") det += `<div class="lc-btns"><button class="btn small primary" data-act="equip" ${sel.id === eq ? "disabled" : ""}>${sel.id === eq ? "ÉQUIPÉ" : "ÉQUIPER SUR MON PROFIL"}</button></div>`;
  else if (sel && sel.owned && lockCat !== "skins") det += `<div class="lc-btns"><button class="btn small primary" data-act="equip" ${sel.id === eq ? "disabled" : ""}>${sel.id === eq ? "ÉQUIPÉ" : lockCat === "coats" ? `ÉQUIPER · ${WCATS.find(w => w[0] === lockWcat)[1]}` : "ÉQUIPER"}</button></div>`;
  $("lcDetail").innerHTML = det; fillLoadThumbs($("lcDetail"));
  if (lockCat === "skins") $("lcDetail").appendChild($("skinDetail"));
}
// recherche du casier : filtre en direct, ✕ / Échap pour effacer (la liste complète revient, la sélection est gardée)
$("lcSearch").addEventListener("input", () => { if (!lockCat) return; lockQuery[lockCat] = $("lcSearch").value; renderLocker(); });
$("lcSearch").addEventListener("keydown", e => {
  if (e.code !== "Escape") { e.stopPropagation(); return; } // les touches du jeu ne réagissent pas pendant la saisie
  if ($("lcSearch").value) { e.preventDefault(); e.stopPropagation(); lockQuery[lockCat] = ""; $("lcSearch").value = ""; renderLocker(); } else $("lcSearch").blur();
});
$("lcSearchClear").onclick = () => { if (!lockCat) return; lockQuery[lockCat] = ""; $("lcSearch").value = ""; audio.play("click"); renderLocker(); $("lcSearch").focus(); };
function lockerPreview(x) {
  orientPreview(lockCat === "bags");
  if (lockCat === "killfx" || lockCat === "trails") { previewCosmetic(lockCat, x); return; }
  if (lockCat === "poses") { lobbyChar?.cancelEmote(); lobbyChar?.setWeapon("fists"); tryPose(x); return; }
  lobbyChar?.cancelEmote(); lobbyChar?.setWeapon("fists"); if (lockCat === "profile") { const [k, id] = x.split(":"); showShowcase(k === "b" ? "banner" : "tag", id); return; } clearShowcase();
  if (lockCat === "skins") { previewSkin = x; lobbyChar?.setSkin(x); tryPose("none"); renderSkinDetail(); }
  if (lockCat === "bags") { lobbyChar?.setBag(x); if (estCochon(x)) chargeCochon(x).then(() => { if (lobbyChar?.bagId === x && tabShown("skins")) groink(lobbyChar); }); }
  if (lockCat === "coats") lobbyChar?.setWeapon(WPREVIEW[lockWcat] || "ar", [], `all:${x}`);
  if (lockCat === "emotes") { lobbyChar?.playEmote(x); lobbyDance?.(); lobbyDance = EMOTES.find(e => e.id === x)?.music ? audio.dance(x, { overlay: lobbyChar?.overlay }) : null; } // essai privé : rien n'est envoyé aux amis
  if (lockCat === "loadings") lobbyChar?.playEmote("victory");
}
$("lockerHome").addEventListener("click", e => { const b = e.target.closest("[data-lc]"); if (!b) return; lockCat = b.dataset.lc; lockSel = null; audio.play("open"); renderLocker(); });
$("lcList").addEventListener("click", e => { if (e.target.closest("[data-clear]")) { lockQuery[lockCat] = ""; $("lcSearch").value = ""; audio.play("click"); renderLocker(); } });
$("lcBack").onclick = () => { previewSkin=null; orientPreview(false);tryPose(); lobbyChar?.cancelEmote(); lobbyDance?.(); lobbyDance=null; if (lockCat) lockQuery[lockCat] = ""; lockCat = null; clearShowcase(); audio.play("back"); lobbyChar?.setWeapon("fists"); lobbyChar?.setBag(net.me?.bag); lobbyChar?.setSkin(net.me?.skin || "default"); $("skinHold").append($("skinDetail")); renderLocker(); };
$("lcWeapons").addEventListener("click", e => { const b = e.target.closest("[data-wc]"); if (!b) return; lockWcat = b.dataset.wc; audio.play("click"); if (lockSel) lockerPreview(lockSel); else lobbyChar?.setWeapon(WPREVIEW[lockWcat], [], net.me?.coat); renderLocker(); });
$("lcList").addEventListener("click", e => {
  const star = e.target.closest("[data-favorite]");
  if (star) {
    if (!net.me || !net.social?.connection.isOpen) return toast("Reconnecte-toi pour modifier tes favoris.", "error");
    net.social.send("locker:favorite", lockCat + ":" + star.dataset.favorite);
    audio.play("click");
    return;
  }
  const so = e.target.closest("[data-sort] [data-v]");
  if (so) {
    const group = so.parentElement.dataset.sort, key = so.dataset.v;
    const current = group === "owned" ? sortOwned : sortLocked;
    const next = key === "season" && current === "season" ? "seasonAsc" : key;
    if (group === "owned") sortOwned = next; else sortLocked = next;
    audio.play("click"); renderLocker();
    $("lcList").querySelector(`[data-sort="${group}"] [data-v="${key}"]`)?.focus({ preventScroll: true });
    return;
  }
  const b = e.target.closest("[data-li]"); if (!b) return; lockSel = b.dataset.li; audio.play("click"); lockerPreview(lockSel);
  $("lcList").querySelector(".lc-card.sel")?.classList.remove("sel");
  b.classList.add("sel");
  renderLockerDetail(lockerItems(lockCat),wheelSet(),equippedId(lockCat));
});
$("lcDetail").addEventListener("click", e => {
  const ws = e.target.closest("[data-ws]");
  if (ws && lockCat === "emotes") {
    const it = lockerItems("emotes").find(x => x.id === lockSel); if (!it?.owned) { audio.play("error"); toast("Choisis d'abord une emote débloquée.", "info"); return; }
    const n = wheelSet(), i = +ws.dataset.ws, from = n.indexOf(lockSel); if (from >= 0) n[from] = n[i]; n[i] = lockSel; // déjà dans la roue : on échange les deux cases
    if (saveWheel(n)) renderLocker(); return;
  }
  const a = e.target.closest("[data-act]")?.dataset.act; if (!a || !lockSel) return;
  if (a === "try") return lockerPreview(lockSel);
  if (lockCat === "emotes") { if (a === "unwheel") { const n = wheelSet().map(x => x === lockSel ? "" : x); if (saveWheel(n)) renderLocker(); } return; }
  if (lockCat === "profile") { const [k, id] = lockSel.split(":"); audio.play("click"); openMyProfile({ edit: true, set: k === "b" ? { banner: id } : { tag: id } }); return; } // profil en édition avec l'élément choisi : plus qu'à confirmer
  if (lockCat === "bags") { net.social?.send("bag:select", lockSel); net.me.bag = lockSel; }
  if (lockCat === "poses") { net.social?.send("pose:select", lockSel); net.me.pose = lockSel; tryPose(); }
  if (lockCat === "killfx" || lockCat === "trails") { net.social?.send("cosmetic:select", { type: lockCat === "killfx" ? "killfx" : "trail", id: lockSel }); net.me[lockCat === "killfx" ? "killfx" : "trail"] = lockSel; previewCosmetic(lockCat, lockSel); }
  if (lockCat === "loadings") { net.social?.send("loading:select", lockSel); net.me.loading = lockSel; if (hasScene(lockSel)) loadingArt(lockSel, renderer); }
  if (lockCat === "coats") { net.social?.send("coat:select", { cat: lockWcat, coat: lockSel }); const m = coatMap(); m[lockWcat] = lockSel; net.me.coat = Object.entries(m).map(([k, v]) => `${k}:${v}`).join(";"); }
  audio.play("equip"); renderLocker();
});
// pastilles des revêtements dessinés en CSS (les autres : image du motif, voir coatSw)
const COAT_SW = { none: "#2a2d31", camo_foret: "repeating-radial-gradient(circle at 30% 40%, #4a5a32 0 6px, #2e3a1e 6px 11px, #6a6a3a 11px 15px)", camo_urbain: "repeating-linear-gradient(90deg, #8a8e94 0 8px, #4a4e54 8px 14px, #c8ccd0 14px 19px)", carbone: "repeating-linear-gradient(45deg, #1a1c1e 0 4px, #2c2f33 4px 8px)", or: "linear-gradient(135deg, #ffe48a, #c8901a)", diamant: "linear-gradient(135deg, #e8f8ff, #7fc8ff, #e8f8ff)", neon: "linear-gradient(135deg, #15161a 40%, #3ad8ff 50%, #15161a 60%)", lave: "linear-gradient(135deg, #1c1410 35%, #ff5a10 50%, #1c1410 65%)", damas: "repeating-linear-gradient(170deg, #8a8a92 0 3px, #c8c8d0 3px 6px)", cerise: "radial-gradient(circle, #f08ab0 30%, #f8d8e4 31%)", arcenciel: "linear-gradient(135deg, #ff3a3a, #ffe02a, #3ad85a, #2a8aff, #8a3aff)", zebre: "repeating-linear-gradient(60deg, #141414 0 5px, #f4f4f0 5px 10px)", galaxie: "radial-gradient(circle at 40% 50%, #8a3aff, #2a1a6a 50%, #05051a)" };

// ---------- Roue d'emotes dans le lobby (clic sur une emote) ----------
let lobbyDance = null, shownEmote = null; // emote en boucle montrée aux amis : on les prévient quand elle s'arrête
/** Une fenêtre du salon est ouverte par-dessus : les raccourcis du salon attendent. */
const windowOpen = () => previewing || !!document.querySelector("dialog[open]") || ["profileModal", "patchModal", "modesModal", "mapsModal", "weaponsModal", "dchModal", "trailerModal", "emotePick"].some(id => $(id) && !$(id).classList.contains("hidden"));
let suiteRoue = null; // roue ouverte dans la piaule : ce qu'elle fait de l'emote choisie
function openLobbyWheel(suite = null) {
  if (state !== "lobby" && !suite) return; suiteRoue = suite;
  const wrap = $("emoteWheel"), wheel = wrap.querySelector(".wheel");
  wheel.querySelectorAll(".wheel-slot").forEach(e => e.remove());
  const list = net.me?.emoteSet?.some(Boolean) ? wheelSet().map(id => EMOTES.find(e => e.id === id) || null) : availableEmotes(), two = list.length > 8; wheel.classList.toggle("big", two);
  list.forEach((em, i) => {
    const ring = two && i >= 8 ? 1 : 0, n = ring ? list.length - 8 : Math.min(8, list.length), k = ring ? i - 8 : i;
    const a = (k / n) * Math.PI * 2 - Math.PI / 2 + (ring ? Math.PI / n : 0), rad = two ? (ring ? 41 : 23) : 34, el = document.createElement("button");
    el.className = "wheel-slot"; el.style.left = `${50 + Math.cos(a) * rad}%`; el.style.top = `${50 + Math.sin(a) * rad}%`;
    if (!em) { el.classList.add("empty"); el.disabled = true; wheel.appendChild(el); return; }
    el.innerHTML = `<div class="ico">${em.icon}</div><div class="lbl">${em.label}</div>`;
    el.onmouseenter = () => { $("wheelCenter").textContent = em.label.toUpperCase(); audio.play("wheel"); };
    el.onclick = e => { e.stopPropagation(); if (suite) { suiteRoue = null; closeLobbyWheel(); audio.play("emote"); return suite(em.id); } closeLobbyWheel(); lobbyChar?.playEmote(em.id); audio.play("emote"); lobbyDance?.(); lobbyDance = em.music ? audio.dance(em.id, { overlay: lobbyChar?.overlay }) : null; shownEmote = em.loop ? lobbyChar?.overlay : null; try { net.social?.send("lobby:emote", em.id); } catch {} };
    wheel.appendChild(el);
  });
  $("wheelCenter").textContent = "EMOTES"; wrap.classList.remove("hidden"); wrap.classList.add("clickable"); audio.play("open", { vol: 0.5 });
}
function closeLobbyWheel() { const s = suiteRoue; suiteRoue = null; s?.(null); const w = $("emoteWheel"); w.classList.add("hidden"); w.classList.remove("clickable"); }
$("lobbyEmoteBtn").onclick = e => { e.stopPropagation(); openLobbyWheel(); };
$("emoteWheel").addEventListener("click", () => { if ($("emoteWheel").classList.contains("clickable")) closeLobbyWheel(); });
addEventListener("keydown", e => {
  if (state === "lobby" && e.code === settings.binds.emote && !e.repeat && !settingsOpen() && !panelOpen() && !windowOpen() && document.activeElement?.tagName !== "INPUT") {
    $("emoteWheel").classList.contains("hidden") ? openLobbyWheel() : closeLobbyWheel();
  }
});

// ---------- Lobby : membres du salon devant, puis tes amis (en ligne ou hors ligne) derrière ----------
const lobbyMembers = new Map(); // id -> { char, label, offline }
const SPOTS = [[1.15, -2.2, -0.2], [-1.5, -2.2, 0.25], [2.45, -3.3, -0.35], [-0.95, -3.7, 0.15], [-4.6, -2.6, 0.6], [4.6, -2.6, -0.6], [-2.4, -3.2, 0.3], [2.4, -3.2, -0.3]];
/** Matières partagées par tous les personnages (chapeaux, armures, corps fusionnés) : ce personnage reçoit ses copies avant qu'on y touche. */
function ownMaterials(char) {
  char.root.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && o.material.userData.shared && !o.material.isShaderMaterial) { const c = o.material.clone(); c.userData = { ...o.material.userData, shared: false }; o.material = c; } });
}
/** Personnage "fantôme" pour un ami hors ligne : semi-transparent et plus sombre. */
function setDim(char, on) {
  if (on) ownMaterials(char);
  char.root.traverse(o => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
    m.userData.dimBase ??= { t: m.transparent, o: m.opacity }; m.transparent = on || m.userData.dimBase.t; m.opacity = on ? 0.35 : m.userData.dimBase.o; m.depthWrite = !on; m.needsUpdate = true; } });
}
/** Spectateur dans le salon : personnage en hologramme blanc. */
function holo(char, on) {
  if (on) ownMaterials(char);
  char.root.traverse(o => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
    m.userData.holoBase ??= { t: m.transparent, o: m.opacity, e: m.emissive?.clone(), ei: m.emissiveIntensity };
    const b = m.userData.holoBase; m.transparent = on || b.t; m.opacity = on ? 0.4 : b.o; if (m.emissive) { m.emissive.set(on ? 0xdde8ff : b.e); m.emissiveIntensity = on ? 0.9 : b.ei; } m.depthWrite = !on; m.needsUpdate = true; } });
}
function setLobbyHologram() { const me = party?.members?.find(m => m.id === net.me?.id); if (lobbyChar) holo(lobbyChar, !!me?.spec); }
function syncLobbyMembers() {
  if (!lobby || state === "game") return; // en partie : fabriquer le personnage d'un ami coûtait jusqu'à 70 ms ; refait au retour (enterLobby)
  const partyIds = new Set((party?.members || []).map(m => m.id));
  const inParty = (party?.members || []).filter(m => m.id !== net.me?.id).map(m => ({ ...m, online: true, party: true }));
  const friends = (friendsData.friends || []).filter(f => !partyIds.has(f.id) && (f.online || settings.lobbyOffline)).sort((a, b) => b.online - a.online || a.name.localeCompare(b.name));
  const shown = [...inParty, ...friends].slice(0, SPOTS.length);
  for (const [id, lm] of lobbyMembers) if (!shown.some(m => m.id === id)) { lm.stopDance?.();lm.char.dispose(); lm.label.remove(); lobbyMembers.delete(id); }
  shown.forEach((m, i) => {
    let lm = lobbyMembers.get(m.id);
    if (!lm) {
      lm = { char: new Character(m.skin || "default"), label: document.createElement("div"), offline: null }; lm.char.blinks = true; lm.char.isLobbyModel=true;
      lm.label.className = "lobby-name"; $("lobbyNames").appendChild(lm.label); lobby.scene.add(lm.char.root); lobbyMembers.set(m.id, lm);
      if (m.online) lm.char.playEmote("wave");
    }
    if (m.skin && lm.char.skin !== m.skin) { lm.char.setSkin(m.skin); lm.offline = null; }
    if ((m.bag || "none") !== lm.char.bagId) { lm.char.setBag(m.bag); lm.offline = null; }
    lm.char.setLobbyIdle(m.pose || "none");
    if (lm.offline !== !m.online) { lm.offline = !m.online; setDim(lm.char, lm.offline); }
    if (lm.spec !== !!m.spec) { lm.spec = !!m.spec; holo(lm.char, lm.spec); }
    lm.posed = false; lm.char.root.reusePose = false; const [x, z, ry] = SPOTS[i]; lm.char.root.position.set(x, 0, z); lm.char.root.rotation.y = ry;
    const st = m.spec ? `<span class="ln-st spec">spectateur</span>` : m.party ? readyBadge(m) : !m.online ? `<span class="ln-st off">hors ligne</span>` : m.status === "playground" ? `<span class="ln-st">en partie</span>` : m.status === "minuit" ? `<span class="ln-st">en casse</span>` : m.status === "piaule" ? `<span class="ln-st">dans sa piaule</span>` : `<span class="ln-st on">en ligne</span>`;
    lm.label.classList.toggle("offline", !m.online);
    const html = `${m.leader ? '<span class="crown">♛</span> ' : ""}${String(m.name).replace(/[<>&]/g, "")}${st}`; if (lm.label._h !== html) { lm.label._h = html; lm.label.innerHTML = html; }
  });
  syncMyLabel();
}
/** Badge PRÊT / PAS PRÊT au-dessus des membres du salon (comme dans les jeux de tir en ligne), tant que la partie n'est pas lancée. */
function readyBadge(m) {
  if (!party || party.members.length < 2 || party.roomId || m.spec) return "";
  return m.ready ? `<span class="ln-ready on">✓ PRÊT</span>` : `<span class="ln-ready off">PAS PRÊT</span>`;
}
/** Mon propre nom et mon statut au-dessus de mon personnage, quand je suis dans un salon à plusieurs. */
let myLabel = null; const myLm = { char: null, label: null, self: true };
function syncMyLabel() {
  const me = party?.members?.find(m => m.id === net.me?.id), on = !!me && party.members.length > 1;
  if (!myLabel) { myLabel = document.createElement("div"); myLabel.className = "lobby-name me"; $("lobbyNames").appendChild(myLabel); myLm.label = myLabel; }
  myLabel.dataset.on = on ? "1" : "";
  if (!on) { myLabel.style.display = "none"; return; }
  const html = `${party.leader === me.id ? '<span class="crown">♛</span> ' : ""}${String(me.name).replace(/[<>&]/g, "")}${readyBadge(me)}`;
  if (myLabel._h !== html) { myLabel._h = html; myLabel.innerHTML = html; }
}
const labelPosition=new THREE.Vector3();
const labelMembers = [];
function updateLobbyLabels() {
  const v=labelPosition, showLabels=state==="lobby" && !$("tab-play").classList.contains("hidden");
  const all = labelMembers; all.length = 0;
  for (const member of lobbyMembers.values()) all.push(member);
  if (myLabel && lobbyChar) { myLm.char = lobbyChar; all.push(myLm); }
  for (const lm of all) {
    if (lm.self && !myLabel.dataset.on) { if (lm.label.style.display !== "none") lm.label.style.display = "none"; lm.vis = false; continue; }
    if(showLabels){v.copy(lm.char.root.position); v.y += 2.05; v.project(camera);}
    const vis = showLabels && v.z < 1;
    if (lm.vis !== vis || (vis && lm.label.style.display === "none")) { lm.vis = vis; lm.label.style.display = vis ? "" : "none"; } if (!vis) continue;
    // déplacement par transform (sans recalcul de mise en page), écrit seulement si ça bouge d'au moins un demi-pixel
    const x = Math.round((v.x * 0.5 + 0.5) * viewport.x * 2) / 2, y = Math.round((-v.y * 0.5 + 0.5) * viewport.y * 2) / 2;
    if (x !== lm.lx || y !== lm.ly) { lm.lx = x; lm.ly = y; lm.label.style.left = "0"; lm.label.style.top = "0"; lm.label.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`; }
  }
}

// ---------- Écran de chargement : image de la carte + astuce ; disparaît dès que le décor est prêt et les premières images dessinées ----------
const TIPS = [
  () => `Appuie sur <kbd>${keyLabel(settings.binds.cover)}</kbd> près d'un mur ou d'une voiture pour t'y adosser, puis vise pour sortir de l'angle.`,
  () => `<kbd>${keyLabel(settings.binds.prone)}</kbd> pour te coucher : presque invisible, et le sniper devient très précis.`,
  () => `<kbd>${keyLabel(settings.binds.worldMap)}</kbd> ouvre la carte du monde.`,
  () => `Maintiens <kbd>${keyLabel(settings.binds.emote)}</kbd> pour la roue d'emotes. Tu choisis la place de chaque emote dans le casier.`,
  () => `Glisse en t'accroupissant pendant un sprint, et annule la glissade en t'accroupissant à nouveau.`,
  () => `Les contrats de l'onglet Quêtes rapportent des pièces pour la boutique, et se recommencent à l'infini.`,
  () => `Tire sur un bidon rouge pour le faire exploser près de tes ennemis.`,
  () => `<kbd>${keyLabel(settings.binds.leanLeft)}</kbd> / <kbd>${keyLabel(settings.binds.leanRight)}</kbd> pour te pencher derrière un angle.`,
  () => `La gnôle se boit en courant… et même en l'air.`,
  () => `Épingle une quête : elle s'affiche en haut à droite et avance en direct.`,
  () => `Le tir à la tête fait beaucoup plus mal : vise haut.`,
  () => `En groupe, tout le monde clique PRÊT et la partie démarre toute seule.`,
];
let loadT0 = 0, loadSeq = 0, previewing = false;
function openLoadPreview() {
  if (state !== "lobby" || !tabShown("shop") || shopSel?.type !== "loading" || previewing || !$("gameLoading").classList.contains("hidden")) return;
  showGameLoading(settings.pg.map || "conteneur", settings.pg.variant || "", shopSel.id);
  $("glClose").focus();
}
function closeLoadPreview() {
  if (!previewing) return;
  loadSeq++; previewing = false;
  show("gameLoading", false); show("glClose", false);
  $("lobby").inert = false;
  $("shopPreview")?.focus();
}
$("glClose").onclick = closeLoadPreview;
addEventListener("keydown", e => {
  if (previewing) {
    if (e.code === "Escape" || e.code === "KeyF") {
      if (!e.repeat) closeLoadPreview();
      e.preventDefault();
    }
    e.stopImmediatePropagation();
  } else if (e.code === "KeyF" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.closest?.("input,textarea,[contenteditable]") && !settingsOpen() && !modsOpen()) {
    openLoadPreview();
    if (previewing) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
}, true);
function showGameLoading(mapId, variant, previewId = null) {
  const seq = ++loadSeq, el = $("gameLoading"), img = $("glImg"), base = `img/maps/${mapId}.jpg`, ld = previewId ?? net.me?.loading;
  previewing = previewId != null;
  el.classList.toggle("preview", previewing); show("glClose", previewing); $("lobby").inert = previewing;
  img.onerror = () => { if (!img.src.endsWith(base)) img.src = base; }; const baseOnly = S1_MAPS.includes(mapId) || ["plage","casino","funfair","market","tokyo","nordik","decharge","apocalypse","peniche"].includes(mapId) || mapId.startsWith("heist-") || mapId.startsWith("cochon-") || mapId === "piaule";
  img.src = !baseOnly && variant && variant !== "cycle" && !(mapId === "lune" && variant !== "night") ? `img/maps/${mapId}@${variant}.jpg` : base; // jour et nuit : l'aperçu normal
  el.classList.toggle("custom", !!(ld && hasScene(ld)));
  if (ld && hasScene(ld)) loadingArt(ld, renderer).then(u => { if (u && seq === loadSeq && !el.classList.contains("hidden")) img.src = u; }); // écran de chargement choisi dans le casier
  $("glMap").textContent = (mapId === "decharge" ? "La Décharge" : mapId.startsWith("heist-") ? HEIST.BY_LIEU.get(mapId.slice(6))?.nom || "Braquage" : AC.nomCarte(mapId) || mapList.find(m => m.id === mapId)?.name || mapId) + (variant && VARIANTS[variant] ? " · " + VARIANTS[variant] : "");
  $("glTip").innerHTML = "💡 " + TIPS[Math.floor(Math.random() * TIPS.length)]();
  el.classList.remove("hidden", "out"); loadT0 = performance.now(); $("glBar").style.width = "15%";
}
function glProgress(k) { $("glBar").style.width = Math.round(15 + 85 * k) + "%"; }
/** Fin du chargement : le serveur rend le joueur visible/touchable, l'écran s'efface (au moins 1 s : le serveur et le décor ont le temps de se caler). */
function hideGameLoading() {
  glProgress(1);
  const seq = loadSeq, wait = Math.max(0, 1000 - (performance.now() - loadT0));
  setTimeout(() => {
    if (seq !== loadSeq || previewing) return;
    try { net.game?.send("loaded", { wire: 1, photo: 1 }); } catch {}
    $("gameLoading").classList.add("out");
    setTimeout(() => { if (seq === loadSeq) show("gameLoading", false); }, 220);
  }, wait);
}

// ---------- Partie ----------
async function enterGame(room) {
  if (bis) { closeBis(false); state = "lobby"; } if (piaule || piauleT) { fermePiaule(false); state = "lobby"; }
  abortBench?.();
  // la carte est connue dès le premier état reçu du serveur
  if (!room.state?.map) await new Promise(res => { let done = false; const ok = () => { if (!done) { done = true; res(); } }; room.onStateChange.once?.(ok); room.onStateChange(ok); setTimeout(ok, 4000); });
  if (globalThis.prototypeContent?.missing(room.state?.mode, room.state?.format)) {
    if (net.game === room) await net.leaveGame();
    loading(false); show("gameLoading", false);
    if (state !== "lobby") enterLobby();
    return;
  }
  showGameLoading(room.state?.map || "conteneur", room.state?.variant || ""); glProgress(0.25);
  { // sons de combat rendus pendant le chargement, en commençant par les armes portées et posées au sol
    const armes = new Set(), note = kind => { const w = S.def(kind)?.snd; if (w) armes.add(w); };
    room.state?.players?.forEach(p => p.inv?.forEach(it => note(it.kind))); room.state?.pickups?.forEach(p => note(p.kind)); audio.prepareCombat(armes);
  }
  clearTimeout(worldTimer); performance.mark("g:state"); try { await waitTex(); const M = await loadMapData(room.state?.map || "conteneur", room.state?.variant || null); await loadWorldCache(M); } catch (e) { console.error(e); } performance.mark("g:mapdata");
  let attrape = null; // Attrape-cochon : son code et son cochon ne se chargent qu'ici
  if (room.state?.mode === "cochon") try { attrape = await import("./attrapeCochon/vue.js"); await attrape.prepare(room); } catch (e) { console.error(e); attrape = null; }
  if (net.game !== room) return; // quitté entre-temps
  if (room.state?.mode === "cochon" && !attrape) { toast("Attrape-cochon n'a pas pu se charger.", "error"); net.leaveGame(); exitGameToLobby(); return; }
  loading(false);
  leavingGame = false;
  range?.stop(); state = "game"; show("lobby", false); show("hud"); show("musicBtn", false); closePanel(true); updateLobbyLabels(); stopLobbyPreview(); document.body.classList.add("ingame");
  audio.stopMusic(); audio.startAmbience(); audio.play("spawn");
  glProgress(0.6);
  releaseLobbyGpu(); // le salon quitte la carte graphique ; il y revient tout seul au retour, sous l'écran de chargement
  game = new PlaygroundGame({ renderer, camera, room, mySessionId: room.sessionId, cochon: attrape }); performance.mark("g:ready"); glProgress(0.9);
  // écran de chargement retiré quand la carte graphique a VRAIMENT fini : tour de préparation dessiné (8 directions,
  // voir game.warmSteps), puis barrière GPU franchie (shaders, textures et tampons envoyés au chargement tous traités).
  // Avant : retiré après 3 images, la carte graphique travaillait encore → images de 90 à 110 ms au début de la partie.
  { const g0 = game, f0 = game.frame || 0, t0 = performance.now(), gl = renderer.getContext(); let fence = null;
    const wait = () => {
      if (game !== g0) return;
      const drawn = (game.frame || 0) - f0 >= 3 && !(game.warmSteps > 0);
      if (drawn && !fence) { fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
      const sons = audio.rendus?.pret !== false || performance.now() - t0 > 2500; // au plus 2,5 s : un son pas prêt se fabrique en direct
      const done = sons && fence && gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED;
      if (done || performance.now() - t0 > 5000) { if (fence) gl.deleteSync(fence); game.prepared();
        // l'écran de chargement reste au moins une seconde : ce temps sert à préparer la suite (60 ms de plus au pire s'il n'en reste pas)
        const end = Math.max(loadT0 + 960, performance.now() + 60), amis = (friendsData.friends || []).filter(f => f.skin).sort((a, b) => !!b.online - !!a.online);
        const next = () => { if (game !== g0) return; if (performance.now() < end && game.prepareNext(amis)) return setTimeout(next, 0); hideGameLoading(); if (gpuPace.sampling) gpuPace.kick = 60; };
        next(); } else setTimeout(wait, 16);
    }; setTimeout(wait, 16); }
  $("hudMap").textContent = "· " + (room.state.map === "decharge" ? "La Décharge" : HEIST.BY_LIEU.get(String(room.state.map).replace(/^heist-/, ""))?.nom || AC.nomCarte(room.state.map) || mapList.find(m => m.id === room.state.map)?.name || room.state.map || "");
  document.querySelector(".hud-mode").firstChild.textContent = { heist: "BRAQUAGE ", decharge: "DÉCHARGE ", escalade: "ESCALADE D'ARMES ", lava: "SOL DE LAVE ", cochon: "ATTRAPE-COCHON ", "1v1": "1 VS 1 ", "2v2": "2 VS 2 ", "1v2": "1 VS 2 " }[room.state.mode] || "PLAYGROUND ";
  game.rtt = ping || 120; applyGraphics(); // niveaux détaillés (ombres, distance d'affichage…) appliqués à la carte
  { const mine = game; game.onMatchEnd = () => { if (game && game === mine) leaveGame(); }; } // fin de partie en mode : retour au salon (jamais la partie suivante)
  game.onEncore=id=>joinGame(id); game.heistStars = net.me?.heist?.stars || 0;
  game.onChat = (open) => { if (open) { if (locked()) document.exitPointerLock?.(); } else if (state === "game" && !panelOpen()) reclaim(); syncInput(); };
  game.portraitOf = skinPortrait; // portraits des coéquipiers (HUD)
  game.onInventory = open => { if (!open) reclaim(); else {reclaimUntil=0;syncInput();} };
  game.onProg = p => { if (!net.me) return; Object.assign(net.me, p); renderPin(); if (panelOpen()) renderEscPass(); }; // quêtes à jour pendant la partie
  game.onUnlock = ({ news = [], prog } = {}) => {
    if (prog && net.me) {
      const skillsChanged = prog.skills && JSON.stringify(net.me.skills?.levels) !== JSON.stringify(prog.skills.levels);
      const wheelChanged = JSON.stringify(prog.unlocked?.emotes ?? net.me.unlocked?.emotes) !== JSON.stringify(net.me.unlocked?.emotes);
      Object.assign(net.me, prog); net.me.skins = prog.unlocked?.skins || net.me.skins;
      if (skillsChanged) refreshSkx();
      else if (prog.mods) game.refreshWeapon();
      if (prog.mods || skillsChanged) game.renderHotbar();
      if (wheelChanged || prog.emoteSet) game.buildWheel();
      renderPin(); if (panelOpen()) renderEscPass();
    }
    showNews(news);
  };
  game.onXp = m => { if (net.me && m.pass) { net.me.pass = m.pass; followSeason(m.pass.season); } if (net.me && m.cochons) net.me.cochons = m.cochons; game.xpGained = (game.xpGained || 0) + (m.pops || []).reduce((s, p) => s + (p.n || 0), 0); showXpPops(m.pops || []); if (panelOpen()) renderEscPass(); };
  room.onMessage("pong", onPong);
  net.setStatus("playground", room.roomId);
  room.onLeave(code => {
    if (leavingGame || state !== "game") return;
    if (code === 4001) { toast("Tu as rejoint cette partie ailleurs.", "error"); exitGameToLobby(); return; }
    reconnectGame(room.reconnectionToken);
  });
  refreshFriends();
  lockPointer(); syncInput();
  net.flushEarly(room); // messages arrivés pendant le chargement (tous les gestionnaires existent maintenant)
}

/** Connexion coupée (serveur instable, Wi-Fi…) : on retente pendant 20 s sans perdre sa place. */
async function reconnectGame(token) {
  const box = document.createElement("div"); box.className = "reconnect"; box.textContent = "Connexion perdue… reconnexion"; document.body.appendChild(box);
  game?.setInput(false, false);
  const lost = game; // si une autre partie démarre entre-temps, on abandonne cette reconnexion
  for (let i = 0; i < 10 && state === "game" && game === lost; i++) {
    try {
      const room = await net.client.reconnect(token);
      box.remove(); net.game = net.bindGameRoom(room); teardownGame(); enterGame(room); toast("Reconnecté !", "ok", { timeout: 1500 }); return;
    } catch { box.textContent = `Connexion perdue… reconnexion (essai ${i + 2}/10)`; await new Promise(r => setTimeout(r, 2000)); }
  }
  box.remove();
  if (game === lost && state === "game") { toast("Impossible de se reconnecter à la partie.", "error"); exitGameToLobby(); }
}

async function joinGame(roomId) { leaveFilm(); closeJournalChip(); document.querySelector('#journalModal [data-j="close"]')?.click(); performance.clearMarks(); performance.mark("g:join");
  if (net.game?.roomId === roomId) return;
  loading("Connexion à la partie…");
  if (game) { leavingGame = true; await net.leaveGame(); teardownGame(); }
  try { enterGame(await net.joinPlayground(roomId)); }
  catch (e) {
    loading(false);
    const msg = String(e?.message || "");
    toast(/privée/i.test(msg) ? "Partie privée : il te faut une invitation." : "Partie introuvable ou pleine.", "error");
    if (state !== "lobby") enterLobby();
  }
}

/** Options du Playground choisies dans le lobby (carte, armes, règles). */
function playgroundOptions() { const o = settings.pg; return { map: o.map, variant: o.variant || "", nearNames: o.nearNames !== false, startPistol: o.startPistol !== false, loseInv: o.loseInv !== false, weapons: o.weapons || undefined }; }
// vignette de chaque carte : icône + dégradé aux couleurs de l'ambiance
const MAP_ART = { peniche: ["💒", "#d9708c", "#3a4a52"], conteneur: ["📦", "#2f5f8a", "#1a2a3a"], forest: ["🌲", "#2e6b45", "#152a1c"], mall: ["🛍️", "#a05a8a", "#2a1a26"], city: ["🏙️", "#5a6a80", "#1c222b"],
  village: ["🏡", "#8a6a3a", "#2a2016"], nuclear: ["☢️", "#8a8a3a", "#26261a"], airport: ["✈️", "#3d7ec9", "#16263a"], nightparking: ["🌙", "#2a3a6a", "#0a0f1c"],
  war: ["🪖", "#5a5a4a", "#1e1e18"], postapo: ["☣️", "#b0763a", "#2a1a10"], cemetery: ["🪦", "#6a4a8a", "#1a1424"],
  plage: ["🏖️", "#28b8c9", "#185477"], casino: ["🎰", "#952e64", "#371735"], funfair: ["🎡", "#a352cc", "#38225c"],
  market: ["🛒", "#47a497", "#164b48"], tokyo: ["🗼", "#d73772", "#26205a"], nordik: ["🛋️", "#356ec4", "#182b55"],
  farm: ["🐴", "#6a8a3a", "#1e2a14"], harbor: ["⚓", "#2a6a8a", "#0e1e2a"], construction: ["🏗️", "#c8a03a", "#2a2010"],
  lune: ["🌕", "#5a5f72", "#0e1018"], train: ["🚂", "#8a5a2a", "#22160c"], metro: ["🚇","#157f91","#232041"], plateforme: ["🛢️", "#9a4a1a", "#1c120c"],
  aeropostale: ["🎈", "#2c9db4", "#56304f"], roseraie: ["🌸", "#d45f93", "#244a4c"], cascades: ["⛲", "#3f9fd0", "#4a3868"] };
const S1_MAPS = ["aeropostale", "roseraie", "cascades", "metro"];
let mapList = [{ id: "conteneur", name: "Conteneur", desc: "" }];
fetch("/maps").then(r => r.json()).then(l => { if (Array.isArray(l) && l.length) { const order = ["peniche", "conteneur", "forest", "mall", "city", "village", "nuclear", "airport", "nightparking", "war", "postapo", "cemetery", "farm", "plage", "casino", "funfair", "market", "tokyo", "nordik", "harbor", "construction", "lune", "train", "plateforme"]; if (PASS.SEASON.id === 1) order.unshift(...S1_MAPS); else order.push(...S1_MAPS); mapList = l.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)); renderPgOptions(); } }).catch(() => {});
const SPAWNABLE = Object.keys(S.W).filter(k => S.W[k].spawn > 0);
// Aperçu de la carte choisie (dessin vu du dessus, teinté selon l'ambiance)
let previewKey = "";
/** Aperçu de la carte dans le menu Jouer : photo « vue drone » de la carte et de sa variante (JPEG). */
function drawMapPreview(id, variant) {
  const key = id + "@" + (variant || ""); if (key === previewKey) return; previewKey = key;
  const img = $("mapPreview"), base = `img/maps/${id}.jpg`;
  img.onerror = () => { if (img.src.indexOf(base) < 0) img.src = base; else img.onerror = null; };
  img.classList.add("loading"); img.onload = () => img.classList.remove("loading");
  const baseOnly = S1_MAPS.includes(id) || ["plage","casino","funfair","market","tokyo","nordik","decharge","apocalypse","peniche"].includes(id);
  img.src = !baseOnly && variant && variant !== "cycle" && !(id === "lune" && variant !== "night") ? `img/maps/${id}@${variant}.jpg` : base;
}
// Anticiper le transfert sans construire de scène ni compiler de shaders
// pendant une image interactive. Le chargement de partie prépare déjà le GPU.
let preloadTimer;
function preloadSelectedMap() {
  clearTimeout(preloadTimer);
  preloadTimer = setTimeout(() => {
    if (state !== "lobby" || game) return;
    const id = selectedMode === "decharge" ? "decharge" : settings.pg.map || "conteneur";
    prefetchMap(id).catch(e => console.warn("préchargement",e));
  }, 700);
}
// Garder les boutons en place : les mises à jour du groupe ne changent ni les icônes ni le focus.
let pgCats, pgMaps, pgMedals, pgVariants, pgButtons, pgFilter, pgCount, pgChoice, pgVariant;
function markPgChoice(root, attr, value) {
  for (const b of $(root).children) b.classList.toggle("on", b.dataset[attr] === value);
}
function renderPgOptions() {
  if (state === "game") return;
  const o = settings.pg, leader = !party || party.leader === net.me?.id;
  show("mixRules", leader && !["decharge", "heist", "cochon"].includes(selectedMode));
  show("pgOptions", leader && selectedMode === "playground"); show("pgNotLeader", !leader && selectedMode === "playground"); // Décharge : carte imposée
  const map = mapList.find(m => m.id === o.map);
  if (!map && mapList.length > 1) o.map = "conteneur";
  const noVar = map?.noVariants || [];
  if (noVar.includes(o.variant)) o.variant = "";
  drawMapPreview(o.map || "conteneur", o.variant || "");
  if (pgChoice !== o.map) preloadSelectedMap();
  const medals = JSON.stringify(net.me?.mapch || {});
  $("mapName").textContent = map?.name || "Conteneur"; $("mapDesc").textContent = map?.desc || "";
  if ($("mapsModal").classList.contains("hidden")) { /* la grille et ses photos ne sont fabriquées qu'à l'ouverture */ }
  else if (pgMaps !== mapList || pgMedals !== medals) {
    pgMaps = mapList; pgMedals = medals;
    $("mapGrid").innerHTML = mapList.map(m => { const a = MAP_ART[m.id] || ["🗺️", "#2a3340", "#151a20"];
      const mt = net.me?.mapch?.[m.id] | 0, medal = mt ? `<em class="map-medal" title="Défi de carte : ${MAPCH.TIERS[mt - 1].name}">${MAPCH.TIERS[mt - 1].medal}</em>` : "";
      return `<button class="map-card ${m.id === o.map ? "on" : ""}" data-map="${m.id}" style="--m1:${a[1]};--m2:${a[2]}">${PASS.SEASON.id === 1 && S1_MAPS.includes(m.id) ? '<em class="map-new">Saison 1</em>' : ""}<i class="map-art">${a[0]}</i><img class="map-photo" src="img/maps/${m.id}.jpg" alt="" loading="lazy" decoding="async" width="640" height="320" onerror="this.remove()">${medal}<b>${m.name}</b><span>${m.desc || ""}</span></button>`; }).join("");
  } else markPgChoice("mapGrid", "map", o.map);
  pgChoice = o.map;
  const variants = noVar.join("|");
  if (pgVariants !== variants) {
    pgVariants = variants;
    $("mapVariant").innerHTML = [["", "Normale"], ...Object.entries(VARIANTS).filter(([k]) => !noVar.includes(k))].map(([k, n]) => `<button data-variant="${k}" class="${(o.variant || "") === k ? "on" : ""}"><i>${TEMPS[k]}</i>${n}</button>`).join("");
  } else if (pgVariant !== o.variant) markPgChoice("mapVariant", "variant", o.variant || "");
  pgVariant = o.variant;
  document.querySelectorAll("#weaponsModal [data-pg]").forEach(b => b.classList.toggle("on", o[b.dataset.pg] !== false));
  const filter = o.weapons?.join("|") ?? "*";
  if (pgFilter !== filter) {
    const on = new Set(o.weapons || SPAWNABLE);
    if (!pgButtons) {
      const cats = {}; for (const k of SPAWNABLE) (cats[S.W[k].cat] ||= []).push(k); pgCats = cats;
      $("itemCats").innerHTML = `<button data-cat="" class="on">Tout</button>` + Object.keys(cats).map(c => `<button data-cat="${c}">${S.DATA.categories[c]} <em></em></button>`).join("");
      $("pgWeapons").innerHTML = Object.entries(cats).map(([c, list]) => `<section data-sec="${c}"><div class="pg-cat"><b>${S.DATA.categories[c]}</b><button data-call="${c}">Activer</button><button data-cnone="${c}">Couper</button><button data-conly="${c}">Seulement ça</button></div><div class="pg-wlist">${list.map(k => `<button class="pg-w ${on.has(k) ? "on" : ""}" data-w="${k}"><span class="ic">${itemIcon(k)}</span><span class="nm">${S.W[k].name}${S.W[k].rarities?.includes("superlegendary") ? "<small style='color:#ffe600'>super légendaire</small>" : S.W[k].rarities && S.W[k].rarities.length < 5 && S.W[k].mag ? "<small>épique et plus</small>" : ""}</span></button>`).join("")}</div></section>`).join("");
      pgButtons = $("pgWeapons").querySelectorAll("[data-w]");
    } else {
      for (const b of pgButtons) b.classList.toggle("on", on.has(b.dataset.w));
    }
    pgCount = SPAWNABLE.filter(k => on.has(k)).length;
    for (const b of $("itemCats").children) if (b.dataset.cat) { const l = pgCats[b.dataset.cat], n = l.filter(k => on.has(k)).length; b.lastElementChild.textContent = `${n}/${l.length}`; b.classList.toggle("vide", !n); }
    pgFilter = filter;
  }
  $("pgWeaponsCount").textContent = `${pgCount} sur ${SPAWNABLE.length}`; renderRules();
}
/** Grands écrans du Playground : choix de la carte, objets au sol. Rend vrai s'il y en avait un d'ouvert. */
function closePicks() { let n = false; for (const id of ["mapsModal", "weaponsModal"]) if (!$(id).classList.contains("hidden")) { show(id, false); n = true; } return n; }
function filterMaps() { const q = fold($("mapSearch").value.trim()); for (const b of $("mapGrid").children) b.classList.toggle("hidden", !!q && !fold(b.querySelector("b").textContent + " " + b.querySelector("span").textContent).includes(q)); }
function openMaps() { audio.play("open"); $("mapSearch").value = ""; show("mapsModal"); renderPgOptions(); filterMaps(); $("mapGrid").querySelector(".on")?.scrollIntoView({ block: "center" }); $("mapSearch").focus({ preventScroll: true }); }
/** Catégorie et recherche des objets au sol. */
function filterItems() { const q = fold($("itemSearch").value), c = q ? "" : $("itemCats").querySelector(".on")?.dataset.cat || ""; for (const s of $("pgWeapons").children) { let n = 0; for (const b of s.querySelectorAll("[data-w]")) { const ok = !q || fold(b.textContent).includes(q); b.classList.toggle("hidden", !ok); n += ok; } s.classList.toggle("hidden", !n || !!c && s.dataset.sec !== c); } }
$("itemSearch").oninput = filterItems;
$("itemCats").onclick = e => { const b = e.target.closest("button"); if (!b) return; audio.play("click"); $("itemSearch").value = ""; for (const x of $("itemCats").children) x.classList.toggle("on", x === b); filterItems(); $("pgWeapons").scrollTop = 0; };
$("rulesBtn").onclick = () => { audio.play("open"); renderPgOptions(); renderRules(); show("weaponsModal"); };
$("rulesCards").onclick = e => { const b = e.target.closest("[data-mut]"); if (!b || b.disabled) return; rules.value = b.dataset.mut; audio.play("click"); renderRules(); };
$("mapBtn").onclick = openMaps; $("mapSearch").oninput = filterMaps;
$("mapSearch").onkeydown = e => { if (e.key === "Enter") $("mapGrid").querySelector(".map-card:not(.hidden)")?.click(); };
$("mapRandom").onclick = () => { const L = mapList.filter(m => m.id !== settings.pg.map); if (L.length) $("mapGrid").querySelector(`[data-map="${L[Math.floor(Math.random() * L.length)].id}"]`)?.click(); };
for (const id of ["mapsModal", "weaponsModal"]) $(id).addEventListener("mousedown", e => { if (e.target === $(id)) { audio.play("close"); closePicks(); } }); // clic à côté : on ferme
for (const id of ["mapsClose", "weaponsClose"]) $(id).onclick = () => { audio.play("close"); closePicks(); };
for (const root of ["pgOptions", "mapGrid", "weaponsModal"]) $(root).addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const o = settings.pg;
  if (b.dataset.map) { o.map = b.dataset.map; closePicks(); }
  else if (b.dataset.variant !== undefined) o.variant = b.dataset.variant;
  else if (b.dataset.pg) o[b.dataset.pg] = o[b.dataset.pg] === false;
  else if (b.dataset.call || b.dataset.cnone || b.dataset.conly) { const l = pgCats[b.dataset.call || b.dataset.cnone || b.dataset.conly], set = b.dataset.conly ? new Set(l) : new Set(o.weapons || SPAWNABLE); for (const k of l) b.dataset.cnone ? set.delete(k) : set.add(k); if (!set.size) { audio.play("error"); toast("Il faut garder au moins un objet au sol.", "info", { timeout: 2200 }); return; } o.weapons = set.size === SPAWNABLE.length ? null : [...set]; }
  else if (b.dataset.wall) o.weapons = b.dataset.wall === "1" ? null : ["bandage"];
  else if (b.dataset.w) {
    const set = new Set(o.weapons || SPAWNABLE);
    if (set.has(b.dataset.w)) { if (set.size > 1) set.delete(b.dataset.w); } else set.add(b.dataset.w);
    o.weapons = set.size === SPAWNABLE.length ? null : [...set];
  } else return;
  audio.play("click"); saveSettings("pg"); renderPgOptions();
});

function teardownGame() { dynRes.reset(); requestGraphics(); releaseShadows(game?.world?.sun); game?.dispose(); game = null; $("killNotice").classList.remove("show"); if (document.pointerLockElement) document.exitPointerLock(); }
function releaseLobbyGpu() {
  // Les pages détachées seront préparées à nouveau pendant le retour au salon.
  skillPages.clear(); skillPage = null; weeklyKey = null; $("skillTree").replaceChildren();
  const seen = new Set(), free = t => { if (t?.isTexture && !t.isRenderTargetTexture && !seen.has(t)) { seen.add(t); t.dispose(); } };
  lobby?.scene.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isSprite) return; o.geometry?.dispose(); for (const m of [].concat(o.material || [])) for (const k in m) free(m[k]); });
  releaseShadows(lobby?.key);
}
function exitGameToLobby() {
  let paper = null; try { paper = game?.journal?.edition(); } catch (e) { console.warn("journal", e); }
  showReturnLoading();
  try { teardownGame(); } catch (e) { console.error(e); game = null; } closePanel(true); enterLobby(); if (paper) offerJournal(paper);
  prepareReturn().catch(e => console.warn("retour au salon", e));
}
/** De retour au salon : le journal de la partie vient de sortir (lecture au clic, rien ne se dessine avant). */
function offerJournal(ed) {
  closeJournalChip(); const el = document.createElement("div"); el.id = "journalChip"; el.className = "jr-chip";
  el.innerHTML = `<div><small>LE JOURNAL VIENT DE SORTIR</small><b></b></div><button class="btn small primary">Lire</button><button class="jr-x" title="Fermer">✕</button>`; el.querySelector("b").textContent = ed.stories[0].title;
  el.querySelector(".btn").onclick = () => { closeJournalChip(); audio.play("open"); openJournal(ed, skinHead); }; el.querySelector(".jr-x").onclick = closeJournalChip; $("lobby").appendChild(el);
}
function closeJournalChip() { document.getElementById("journalChip")?.remove(); }
// une minute au salon sans relancer : le décor de la dernière carte est libéré (mémoire vive et graphique) ; il revient du disque
let worldTimer = 0, returnSeq = 0;
/** Retour au salon : même écran que pour entrer en partie (celui choisi au casier, sinon l'image de la saison). Dessous, la carte est vraiment libérée et le salon entièrement redessiné. */
function showReturnLoading() {
  const el = $("gameLoading"), img = $("glImg"); returnSeq = ++loadSeq; previewing = false;
  const seq = loadSeq, ld = net.me?.loading, sien = !!(ld && hasScene(ld));
  el.classList.remove("preview", "out", "hidden"); el.classList.toggle("custom", sien); show("glClose", false); img.onerror = null;
  if (!sien) img.src = "img/season1.jpg";
  else loadingArt(ld, renderer).then(u => { if (seq === loadSeq && !el.classList.contains("hidden")) { if (u) img.src = u; else { el.classList.remove("custom"); img.src = "img/season1.jpg"; } } }); // déjà prêt : l'image vient de l'entrée en partie
  $("glMap").textContent = "Retour au salon"; $("glTip").innerHTML = "💡 " + TIPS[Math.floor(Math.random() * TIPS.length)](); $("glBar").style.width = "20%"; loadT0 = performance.now();
}
async function prepareReturn() {
  const seq = returnSeq, here = () => state === "lobby" && seq === loadSeq, frames = n => new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f(); setTimeout(r, 600); });
  clearTimeout(worldTimer); await frames(2); if (!here()) return;
  releaseWorld(); trimMaps(); glProgress(.35); // carte quittée : décor, textures et données rendus tout de suite
  const compiled = postfx.compileAsync(renderer, lobby.scene, camera).catch(() => {});
  while (here() && performance.now() - loadT0 < 500 && prepareRest()) await new Promise(r => setTimeout(r, 0)); // Ultra performance : ce que la première partie n'a pas attendu
  try { await rehearseMenus(here, (i, n) => glProgress(.35 + .55 * i / n), 3000); if (here()) await layoutPanels(); } catch (e) { console.warn("menus au retour", e); }
  await compiled; await frames(4); if (!here()) return;
  const gl = renderer.getContext(), fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  for (let i = 0; i < 60 && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await new Promise(r => setTimeout(r, 8)); gl.deleteSync(fence);
  if (!here()) return; glProgress(1); await new Promise(r => setTimeout(r, Math.max(0, 700 - (performance.now() - loadT0)))); if (!here()) return;
  if (gpuPace.sampling) { gpuPace.resetSampling(performance.now()); gpuPace.kick = 60; }
  $("gameLoading").classList.add("out"); setTimeout(() => { if (seq === loadSeq) show("gameLoading", false); }, 220);
}
async function leaveGame() {
  if (state !== "game") return;
  leavingGame = true; audio.play("back"); closePanel(true);
  net.leaveGame().catch(() => {}); // on n'attend pas le serveur : retour au salon immédiat
  try { exitGameToLobby(); } catch (e) { console.error(e); state = "lobby"; show("hud", false); show("lobby"); } // quoi qu'il arrive, retour au lobby
}

// ---------- Lobby : tourner son personnage en le faisant glisser ----------
const lobbyDrag = { on: false, rot: -0.35, v: 0, x: 0, t: 0 };
let idleElapsed = 0, friendTurn = 0;
let lastPoseTab, lastPoseSkin;
const lobbyGrabbable = el => el === canvas || (el && !el.closest("button, input, select, a, .panel, .card, .skin, .quest, .seg, #escPanel, #settings, #modsScreen, [data-tab], .tab-body > *"));
canvas.parentElement.addEventListener("mousedown", e => {
  if (state !== "lobby" || range?.active || panelOpen() || e.button !== 0 || !lobbyGrabbable(e.target)) return;
  lobbyDrag.on = true; lobbyDrag.x = e.clientX; lobbyDrag.t = performance.now(); lobbyDrag.v = 0; document.body.classList.add("grabbing");
}, true);
addEventListener("mousemove", e => {
  if (!lobbyDrag.on) return;
  const dx = e.clientX - lobbyDrag.x, now = performance.now(), d = dx * 0.012;
  lobbyDrag.rot += d; lobbyDrag.v = d / Math.max(0.008, (now - lobbyDrag.t) / 1000); lobbyDrag.x = e.clientX; lobbyDrag.t = now;
});
addEventListener("mouseup", () => { if (lobbyDrag.on) { lobbyDrag.on = false; document.body.classList.remove("grabbing"); if (performance.now() - lobbyDrag.t > 80) lobbyDrag.v = 0; } });

// ---------- Souris capturée / clavier ----------
// ?debug dans l'adresse : joue sans capture de la souris (tests) et expose window.__dbg
const DEBUG = new URLSearchParams(location.search).has("debug");
if (DEBUG) window.__dbg = { get bis() { return bis; }, get piaule() { return piaule; }, ouvrePiaule, TH: THREE, animPace, settings, saveSettings, get lobby() { return lobby; }, get camera() { return camera; }, applyGraphics, makeItem, renderer, audio, gpuPace, seasonCover: () => loadingArt("season0", renderer), get game() { return game; }, get range() { return range; }, get lobbyChar() { return lobbyChar; }, get postfx() { return postfx; }, offerJournal, net, get party() { return party; }, join: id => joinGame(id), skins: () => SKINS.map(s => s.id), styles: () => SKIN_STYLES.map(s => s.id),
  // photo « vue drone » d'une carte (outil de dev : envoyée au serveur local qui l'enregistre en JPEG)
  async drone(id, variant = null) {
    const M = await loadMapData(id, variant), w = getWorld(renderer, M), sc = w.scene, half = M.half || 40;
    const cam = new THREE.PerspectiveCamera(38, 2, 0.5, 2000); cam.position.set(half * 0.95, half * 0.85, half * 0.95); cam.lookAt(0, 0, 0);
    const fog = sc.fog; sc.fog = null;
    if(id==="apocalypse"){cam.position.set(12,19,40);cam.lookAt(-6,5,-4);sc.fog=new THREE.Fog(0xa5adb0,24,104)}
    if (w.sun) { w.sun.shadow.camera.left = w.sun.shadow.camera.bottom = -half; w.sun.shadow.camera.right = w.sun.shadow.camera.top = half; w.sun.shadow.camera.far = 400; w.sun.shadow.camera.updateProjectionMatrix(); w.sun.shadow.mapSize.set(4096, 4096); w.sun.shadow.map?.dispose(); w.sun.shadow.map = null; w.sun.position.set(half * 0.6, half * 1.6, half * 0.3); w.sun.target.position.set(0, 0, 0); w.sun.target.updateMatrixWorld(); }
    const rt = new THREE.WebGLRenderTarget(1280, 640, { samples: 4, colorSpace: THREE.SRGBColorSpace }); const old = renderer.getRenderTarget(), pr = renderer.getPixelRatio();
    renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.render(sc, cam);
    const px = new Uint8Array(1280 * 640 * 4); renderer.readRenderTargetPixels(rt, 0, 0, 1280, 640, px); renderer.setRenderTarget(old); rt.dispose(); sc.fog = fog;
    const cv = document.createElement("canvas"); cv.width = 1280; cv.height = 640; const g = cv.getContext("2d"), im = g.createImageData(1280, 640);
    for (let y = 0; y < 640; y++) im.data.set(px.subarray((639 - y) * 1280 * 4, (640 - y) * 1280 * 4), y * 1280 * 4);
    g.putImageData(im, 0, 0); const small = document.createElement("canvas"); small.width = 640; small.height = 320; small.getContext("2d").drawImage(cv, 0, 0, 640, 320);
    const blob = await new Promise(r => small.toBlob(r, "image/jpeg", 0.82));
    return (await fetch(`dev/shot/${id}${variant ? "@" + variant : ""}`, { method: "POST", body: blob })).json();
  },
  Character, T: { PerspectiveCamera: THREE.PerspectiveCamera, Vector3: THREE.Vector3 }, // (pas tout THREE : ça empêchait d'alléger le code du jeu)
  /** Banc d'essai d'animation : rend `frames` images d'une scène (perso + décor de test) depuis une caméra donnée. */
  async bench(setup, frames, opts = {}) {
    const W = opts.w || 220, H = opts.h || 300, cols = frames.length, cv = document.createElement("canvas"); cv.width = W * cols; cv.height = H;
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); r.setScissorTest(true);
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x9aa4ae); sc.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(3, 5, 2); sc.add(dl);
    const ctx = await setup(sc, { Mesh: THREE.Mesh, BoxGeometry: THREE.BoxGeometry, MeshStandardMaterial: THREE.MeshStandardMaterial }, Character);
    for (let i = 0; i < cols; i++) { const cam = await frames[i](ctx, W / H); r.setViewport(i * W, 0, W, H); r.setScissor(i * W, 0, W, H); r.render(sc, cam); }
    const url = cv.toDataURL("image/jpeg", 0.85); r.dispose(); ctx.dispose?.(); return url;
  },
  // planche de skins (tests visuels) : rend chaque skin face et dos dans une image
  async sheet(ids, cols = 6) {
    const W = 200, H = 300, rows = Math.ceil(ids.length / cols), cv = document.createElement("canvas"); cv.width = W * cols; cv.height = H * rows;
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); r.setScissorTest(true);
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x9aa4ae); sc.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2)); const dl = new THREE.DirectionalLight(0xffffff, 1.5); dl.position.set(2, 4, 3); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 50); if (ids.head) { cam.position.set(0, 1.7, 1.3); cam.lookAt(0, 1.62, 0); } else { cam.position.set(0, 1.1, 5.2); cam.lookAt(0, 0.95, 0); }
    for (let i = 0; i < ids.length; i++) {
      const c = new Character(ids[i]); c.root.rotation.y = ids.rot ?? 0.5; sc.add(c.root); c.update?.(0.016); c.update?.(0.3);
      const x = (i % cols) * W, y = (rows - 1 - Math.floor(i / cols)) * H; r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(sc, cam);
      sc.remove(c.root); c.dispose();
    }
    const url = cv.toDataURL("image/jpeg", 0.85); r.dispose(); return url;
  } };
const panelOpen = () => !$("escPanel").classList.contains("hidden");
const locked = () => document.pointerLockElement === canvas || (DEBUG && state === "game" && !panelOpen() && !game?.invOpen);
let reclaimUntil=0, reclaimTimer=0;
function reclaim(){
  reclaimUntil=performance.now()+1300;
  lockPointer(25);syncInput();
}
function lockPointer(retry = 0) {
  clearTimeout(reclaimTimer);
  if (state !== "game" || locked() || panelOpen() || settingsOpen() || modsOpen() || game?.invOpen || game?.chat?.isOpen || !document.hasFocus()) return;
  // le navigateur refuse la capture pendant ~1 s après Échap : on réessaie très souvent (dans la fenêtre d'activation du clic/touche)
  const fail = () => { if (retry > 0) reclaimTimer=setTimeout(() => lockPointer(retry - 1), 50); else {reclaimUntil=0;syncInput();} };
  try {
    const p = canvas.requestPointerLock({ unadjustedMovement: true });
    p?.catch?.(() => { try { const q = canvas.requestPointerLock(); q?.catch?.(fail); } catch { fail(); } });
  } catch { try { canvas.requestPointerLock(); } catch { fail(); } }
}
function syncInput() {
  const keys = state === "game" && !panelOpen() && !settingsOpen() && !modsOpen() && !game?.chat?.isOpen && (DEBUG || document.hasFocus());
  const pending=keys && !game?.invOpen && performance.now()<reclaimUntil && !locked();
  document.body.classList.toggle("reclaim",!!pending);
  game?.setInput(keys, keys && (locked() || pending) && !game?.invOpen);
  // Le clavier marche même sans capture : un simple clic n'importe où recapture la caméra
  show("lockHint", keys && !pending && !locked() && !game?.invOpen && !game?.chat?.isOpen);
  document.body.classList.toggle("menu-open", state === "game" && panelOpen());
}
let autoOpenedAt = 0;
document.addEventListener("pointerlockchange", () => {
  if(document.pointerLockElement===canvas) {
    reclaimUntil=0;
    if(game?.invOpen || game?.chat?.isOpen || panelOpen() || settingsOpen())document.exitPointerLock();
  }
  if (game?.invOpen || game?.chat?.isOpen) { syncInput(); return; }
  if(state==="game" && !locked() && (performance.now()- (game?.benchClosedAt??-5000)<350 || performance.now()<reclaimUntil)){
    if(!panelOpen())lockPointer(25);syncInput();return;
  } // l'inventaire et le tchat libèrent la souris volontairement
  if (state === "game" && !locked() && !leavingGame && !panelOpen() && !settingsOpen() && !modsOpen() && document.hasFocus()) {
    openPanel(); autoOpenedAt = performance.now(); // Échap : le menu s'ouvre tout de suite
  }
  syncInput();
});
addEventListener("focus", () => {
  syncInput(); focusMute();
  if (state === "game" && !panelOpen() && !game?.invOpen) lockPointer(6); // retour d'Alt+Tab : la caméra revient sans clic perdu
  if(state==="game" && game?.room && (game.world.lifts?.size || game.world.power?.zones.size || game.room.state.format==="dance")) game.room.send("syncMap");
});
// Son coupé quand la fenêtre n'est pas au premier plan (option, activée par défaut)
function focusMute() { if (state === "quit") return; const off = !!settings.muteUnfocused && (!document.hasFocus() || document.hidden); audio.mute(off); $("trailerVideo").muted = off; }
document.addEventListener("visibilitychange", focusMute);
onSettingsChange(k => { if (k === "muteUnfocused") focusMute(); });
addEventListener("blur", () => {
  // Alt+Tab : la souris est libérée juste avant la perte de focus → on referme le menu ouvert par erreur
  if (state === "game" && panelOpen() && performance.now() - autoOpenedAt < 300) closePanel(true);
  syncInput(); focusMute();
});
document.addEventListener("mousedown", e => {
  if (state === "game" && game?.invUI?.replace) { if (!$("inventory").contains(e.target)) { e.preventDefault(); game.invUI.endReplace(); } return; }
  if (state === "game" && game?.invOpen && !game.heist?.ecran) { if (!$("inventory").contains(e.target) && !$("dchBench").contains(e.target) && !$("dchEnd").contains(e.target)) { e.preventDefault(); game.closeInventory(); } return; }
  if (state !== "game" || settingsOpen() || modsOpen() || document.querySelector("dialog[open]")) return;
  // clic n'importe où à côté du menu = reprendre
  if (panelOpen()) { if (!$("escPanel").contains(e.target) && !$("toasts").contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); resume(); } return; }
  if (!locked() && (e.target === canvas || $("hud").contains(e.target))) lockPointer(20);
},true);

// ---------- Menu Échap (panneau de droite) ----------
function openPanel(view = "main") {
  const inGame = state === "game";
  if (state !== "game" && state !== "lobby") return;
  if (document.pointerLockElement) document.exitPointerLock();
  const wasOpen = panelOpen();
  show("lobbyDismiss", !inGame);
  show("escPanel");
  document.querySelectorAll("#escPanel [data-only=game]").forEach(b => b.classList.toggle("hidden", !inGame));
  $("escContext").textContent = inGame ? "En partie · " + (game?.world?.map?.name || "Playground") : "Lobby"; renderEscPass();
  show("escMain", view === "main"); show("escFriends", view === "friends");
  if (view === "friends") { refreshFriends(); refreshParty(); }
  if (!wasOpen) audio.play("open");
  syncInput();
}
function closePanel(silent) {
  if (!panelOpen()) return;
  show("lobbyDismiss", false); show("escPanel", false); if (!silent) audio.play("close");
  syncInput();
}
$("lobbyDismiss").onclick = () => closePanel();
function resume() { closePanel(); if (state === "game") reclaim(); }

$("escPanel").addEventListener("click", e => {
  const act = e.target.closest("[data-act]")?.dataset.act; if (!act) return;
  audio.play("click");
  switch (act) {
    case "resume": resume(); break;
    case "friends": openPanel("friends"); break;
    case "back": openPanel("main"); break;
    case "settings": openSettings(); syncInput(); break;
    case "leave": leaveGame(); break;
    case "respawn": if (game && !game.dead) { game.room.send("respawn:me"); resume(); } break;
    case "quit": quit(); break;
    case "mods": openMods(game?.kind && game.kind !== "fists" && game.st?.modClass ? game.kind : undefined); syncInput(); break;
    case "patch": openPatch(); break;
  }
});

let relockOnKeyup = false;
// L’inventaire et l’établi libèrent tous deux la souris. Consommer la
// pression entière avant le menu global, y compris si un champ a le focus.
let closingKey = "";
function closeItemPanel(e) {
  if (closingKey && e.code === closingKey) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === "keyup") {
      closingKey = "";
      if (state === "game" && !game?.invOpen && !locked()) reclaim();
    }
    return;
  }
  if (e.type !== "keydown" || e.repeat || e.altKey || e.ctrlKey || e.metaKey || state !== "game" ||
      !game?.invOpen || game.chat?.isOpen || game.heist?.ecran || game.horde?.ended || isRebinding()) return;
  const esc = e.code === "Escape" || e.key === "Escape";
  if (!esc && e.code !== "Tab" && e.code !== settings.binds.inventory) return;
  const inventory = !game.dom.inventory.classList.contains("hidden");
  if (!(inventory || (esc && game.horde?.benchOpen)) || settingsOpen() || modsOpen() || windowOpen()) return;
  e.preventDefault(); e.stopImmediatePropagation();
  closingKey = e.code;
  if (panelOpen()) closePanel(true);
  game.closeInventory();
}
window.addEventListener("keydown", closeItemPanel, true);
window.addEventListener("keyup", closeItemPanel, true);
window.addEventListener("blur", () => { closingKey = ""; relockOnKeyup = false; reclaimUntil = 0; });
document.addEventListener("keydown", e => {
  if (e.code !== "Escape" || isRebinding() || e.repeat) return;
  e.preventDefault();
  const dialog=document.querySelector("dialog[open]");
  if(dialog){dialog.close();return;}
  if(!$("profileModal").classList.contains("hidden")){closeProfile();return;}
  if($("emotePick")&&!$("emotePick").classList.contains("hidden")){passe.echap();audio.play("back");return;}
  if (closePicks()) { audio.play("close"); return; }
  if(!$("modesModal").classList.contains("hidden")){$("modesClose").click();return;}
  if(state==="lobby"&&$("emoteWheel").classList.contains("clickable")){closeLobbyWheel();return;}
  if (range?.active) { range.stop(); audio.play("close"); return; } // stand de tir : Échap = quitter
  if (!$("trailerModal").classList.contains("hidden")) { closeTrailer(); return; }
  if (!$("patchModal").classList.contains("hidden")) { closePatch(); return; }
  if (!$("dchModal").classList.contains("hidden")) { show("dchModal", false); audio.play("close"); return; }
  if (settingsOpen()) { closeSettings(); syncInput(); return; }
  if (styleLocker.open && !panelOpen()) { styleLocker.close(); return; }
  if (modsOpen()) { closeMods(); syncInput(); if (!panelOpen()) relockOnKeyup = state === "game"; return; }
  if (game?.invOpen && !game.heist?.ecran) { game.closeInventory(); relockOnKeyup = !game.invOpen; return; } // achat annulé : l'établi reste ouvert, souris libre
  if (state !== "game" && state !== "lobby") return;
  if(state==="lobby"&&!panelOpen()){
    const tab=document.body.dataset.tab;
    if(tab==="skins"&&lockCat){$("lcBack").click();return;}
    if(tab==="shop"&&shopSel){closeShopItem();return;}
    if(tab==="skills"&&skillSel){selectSkill(null);return;}
    if(tab==="pass"&&passe.echap())return;
    if(tab&&tab!=="play"){document.querySelector('.tab[data-tab="play"]').click();return;}
  }
  if (panelOpen()) {
    if (!$("escFriends").classList.contains("hidden")) { openPanel("main"); return; }
    closePanel();
    relockOnKeyup = state === "game"; // on recapture la souris au relâchement d'Échap, sinon le navigateur l'annule
  } else if(performance.now()-autoOpenedAt>120) openPanel();
});
document.addEventListener("keyup", e => {
  if (e.code === "Escape" && relockOnKeyup) { relockOnKeyup = false; reclaim(); }
});
new MutationObserver(syncInput).observe($("settings"), { attributes: true, attributeFilter: ["class"] });
new MutationObserver(syncInput).observe($("modsScreen"), { attributes: true, attributeFilter: ["class"] });

async function quit() {
  if (state === "quit") return;
  state = "quit"; leavingGame = true;
  audio.stopMusic(); audio.stopAmbience(); audio.mute(true);
  if (piaule) { try { piaule.dispose(); } catch {} piaule = null; }
  teardownGame(); closePanel(true); closeMods(true); show("lobby", false); show("hud", false); show("quitScreen");
  // on prévient le serveur, sans jamais attendre plus de 0,4 s (une connexion lente bloquait la fermeture)
  const bye = Promise.allSettled([net.leaveGame(), net.social?.leave(true)]);
  await Promise.race([bye, new Promise(r => setTimeout(r, 400))]);
  quitApp(); // sur PC ferme le jeu ; sur le web l'écran de fin reste affiché
}

// ---------- Amis ----------
function refreshFriends() {
  const n = friendsData.incoming.length, online = friendsData.friends.filter(f => f.online).length;
  $("friendsBadge").textContent = n; show("friendsBadge", n > 0);
  $("escFriendsCount").textContent = `${online}/${friendsData.friends.length}` + (n ? ` · ${n} demande${n > 1 ? "s" : ""}` : "");
  if (state === "game" && !panelOpen()) return; // liste cachée en partie : redessinée à son ouverture
  renderFriends(friendsData, { party, onAction: friendAction, onProfile: f => { audio.play("click"); openProfileOf(f.id); } });
}
function friendAction(act, f) {
  const s = net.social; if (!s) return;
  if (act === "accept") s.send("friend:accept", f.id);
  if (act === "decline") s.send("friend:decline", f.id);
  if (act === "remove") { if (confirm(`Retirer ${f.name} de tes amis ?`)) s.send("friend:remove", f.id); }
  if (act === "invite") s.send("party:invite", f.id);
  if (act === "request") s.send("party:request", f.id);
  if (act === "join" && f.partyId) s.send("party:join", f.partyId);
}
$("addFriendForm").onsubmit = e => {
  e.preventDefault();
  const v = $("addFriendInput").value.trim(); if (!v) return;
  net.social?.send("friend:request", v); $("addFriendInput").value = ""; audio.play("click");
};
$("copyHandle").onclick = () => { navigator.clipboard?.writeText($("myHandle").textContent); toast("Identifiant copié", "ok", { timeout: 1500, sound: "click" }); };
// éviter que la saisie dans les champs déclenche les commandes du jeu
for (const id of ["addFriendInput", "loginName"]) $(id).addEventListener("keydown", e => { if (e.code !== "Escape") e.stopPropagation(); });

// ---------- Ping ----------
let ping = null;
function onPong(t) {
  if (typeof t !== "number") return;
  ping = performance.now() - t; if (game) game.rtt = ping; else renderServerChip();
  try { if (net.game?.connection?.isOpen) net.game.send("rtt", { ping: Math.round(ping), view: Math.round(game?.viewDelay?.() || 110) }); } catch {} // pour la compensation de latence côté serveur
}
setInterval(() => {
  const room = net.game || net.social;
  if (room?.connection?.isOpen) try { room.send("ping", performance.now()); } catch {}
}, 1500);

// ---------- Boucle principale ----------
let winFocused = true; addEventListener("focus", () => { winFocused = true; }); addEventListener("blur", () => { winFocused = false; });
let cpuSum = 0;
let last = performance.now(), statT = 0, statN = 0, ftSum = 0, ftMax = 0;
// 1 % low : fenêtre glissante de 5 s, remise à zéro quand le plafond, la partie, le focus ou la visibilité changent.
const lowWin = new FrameWindow();
let statScene, statCap;
/** Plafond d'images voulu à cet instant (0 = illimité). */
function currentCap() {
  if (bis && !bis.board) return 30; // dossier opaque, seul le DOM est affiché
  if (bench?.active) return 0; // test de performance : mesure sans plafond
  let cap = settings.fpsCap || 0; // ∞ = illimité, y compris en mode performance
  if (state !== "game" && !bis?.board && !piaule) { const lc = settings.lobbyFps ?? 60; cap = lc ? (cap ? Math.min(cap, lc) : lc) : cap; } // menus : réglage « FPS dans le lobby »
  // fenêtre au second plan : suivi par les évènements focus/blur (document.hasFocus() se trompe dans l'appli PC)
  if (document.hidden || (!winFocused && state !== "game" && !bis?.board && !piaule)) cap = 15;
  else if (!winFocused) cap = cap ? Math.min(cap, 60) : 60; // en partie mais fenêtre au second plan
  return cap;
}
// Cadence des images.
// Illimité : une image à chaque requestAnimationFrame.
// Plafond : on dort avec une minuterie jusqu'à un peu avant l'échéance, puis on attend activement les dernières
// fractions de milliseconde dans une seule tâche, et l'image part à l'instant voulu. Mesuré sous Windows : les
// minuteries du navigateur se réveillent 1 à 2 ms trop tard ; la marge suit leur retard réel récent.
// (Avant : l'approche finale enchaînait des dizaines de milliers de messages par seconde ; chaque message crée un
//  objet du navigateur, et le ramasse-miettes du navigateur bloquait ensuite le jeu 4 à 5 ms, plusieurs fois par
//  seconde → images en retard et 1 % low à ~170 pour un plafond de 360.)
// Dans les deux cas, l'intervalle s'allonge si la carte graphique ne suit pas (gpuPace.js) : une image de plus ne
// ferait que grossir sa file d'attente, et la file pleine fige tout pendant 20 à 50 ms.
// Jamais de rattrapage : après une image en retard, la suivante attend au moins 85 % de l'intervalle (avant : deux
// images collées après chaque retard, ce qui se voit et tire le 1 % low vers le bas).
// Une image dessinée doit aussi être PRISE par le navigateur avant qu'on dessine la suivante, sinon elle n'est jamais
// montrée (mesuré : 28 % d'images perdues avec les effets avancés, pour un compteur parfait à 360). Le
// requestAnimationFrame demandé après chaque image sert de signal. Attention : un requestAnimationFrame qui ne
// s'accompagne d'aucun dessin fait attendre le navigateur un rafraîchissement d'écran entier (mesuré : trous de 17 ms) ;
// on n'en demande donc que juste après un dessin (signal) ou pour dessiner dedans (illimité).
const tick = new MessageChannel();
tick.port1.onmessage = () => { spinning = false; pace(); };
/** Intervalle voulu entre deux images (ms) ; 0 : une image à chaque requestAnimationFrame. */
function frameInterval() { const cap = currentCap(); return Math.max(cap ? 1000 / cap : 0, gpuPace.iv); }
let frameDue = 0, frameCap = -1, rafId = 0, sleepT = 0, sleepAt = 0, spinning = false, timerLate = 1.2;
let rafDraws = false, shown = true, gate = 0; // rAF qui dessine ou simple signal ; image précédente prise ; minuterie qui limite l'attente du signal
let missRate = 0, gateOff = 0; // écran plus lent que le plafond (navigateur avec VSync) : attendre le signal ne servirait qu'à ralentir
const lateLog = new Float32Array(256), lateSort = new Float32Array(256); let lateN = 0;
function driveFrames() {
  if ((rafId && rafDraws) || sleepT || spinning || gate) return;
  if (document.hidden) { sleepT = setTimeout(hiddenFrame, 1000 / 15); return; } // onglet caché : pas de requestAnimationFrame
  if (frameInterval()) return pace();
  const now = performance.now();
  if (!gpuPace.ready(now)) { sleepAt = now + 1; sleepT = setTimeout(wake, 1); return; }
  askFrame(true);
}
function askFrame(draws) { rafDraws = draws; shown = draws; if (!rafId) rafId = requestAnimationFrame(rafFrame); }
function rafFrame() {
  rafId = 0; shown = true;
  if (rafDraws) { rafDraws = false; try { loop(gpuPace.hold()); } finally { driveFrames(); } return; }
  // la suite passe par un message : elle s'exécute après l'envoi de l'image à l'écran (dessinée ici, elle la remplacerait)
  if (gate) { clearTimeout(gate); gate = 0; yieldThenPace(); }
}
// onglet qui passe au second plan : le requestAnimationFrame en attente ne viendra pas, la minuterie prend le relais
document.addEventListener("visibilitychange", () => { if (document.hidden && rafId) { cancelAnimationFrame(rafId); rafId = 0; rafDraws = false; shown = true; if (gate) { clearTimeout(gate); gate = 0; } driveFrames(); } });
function hiddenFrame() { sleepT = 0; try { loop(performance.now()); } finally { driveFrames(); } }
function yieldThenPace() { spinning = true; tick.port2.postMessage(0); } // rend la main au navigateur (affichage de l'image, réseau, souris)
function gateEnd() { gate = 0; yieldThenPace(); }
function pace() {
  const cap = currentCap(), iv = frameInterval();
  if (!iv || document.hidden) return driveFrames();
  // réglages bas : jamais d'attente active, elle prenait presque deux fois le temps du jeu au processeur
  const lazy = settings.perfMode || settings.quality === "low" || (state !== "game" && !bis?.board && !piaule), margin = lazy ? 0.5 : Math.min(1.2, Math.max(0.6, timerLate));
  let now = performance.now();
  if (cap !== frameCap || frameDue - now > iv * 1.5) { frameCap = cap; frameDue = now; }
  const wait = frameDue - now;
  const sleep = Math.floor(wait - margin); // le navigateur compte les délais en millisecondes entières
  if (sleep >= 1) { sleepAt = now + sleep; sleepT = setTimeout(wake, sleep); return; }
  // image précédente pas encore prise : on rend la main au lieu d'attendre activement (attente limitée)
  if (!shown && now > gateOff && now < frameDue + iv * 0.4) { gate = setTimeout(gateEnd, Math.max(1, Math.ceil(frameDue + iv * 0.4 - now))); return; }
  if (timerLate > 0.8) timerLate = Math.max(0.8, timerLate - 0.01); // marge gonflée par un incident (et plus aucun réveil pour la corriger) : elle redescend
  if (wait > 0 && !lazy) { const end = frameDue - 0.01; while (now < end) now = performance.now(); } // dernière ligne droite : moins de ~2 ms
  if (!gpuPace.ready(now)) { sleepAt = now + 1; sleepT = setTimeout(wake, 1); return; } // file de la carte pleine : on la laisse se vider
  frameDue = Math.max(frameDue + iv, now + iv * 0.85);
  if (now > gateOff) {
    missRate += ((shown ? 0 : 1) - missRate) * 0.02; gpuPace.missed = !shown;
    if (missRate > 0.45) { gateOff = now + 5000; missRate = 0.2; }
  }
  try { loop(now); } finally { askFrame(false); pace(); } // prépare la suivante (dormir, ou attendre que celle-ci soit prise)
}
function wake() {
  sleepT = 0;
  // retard de la minuterie : 99e centile des 256 derniers réveils (un retard isolé ne fait pas attendre activement
  // pendant des secondes ; un retard qui revient, si)
  const late = Math.min(4, performance.now() - sleepAt); // au-delà : le jeu était occupé (chargement), pas la minuterie
  if (late < 2.5) lateLog[lateN++ & 255] = late;
  if (late > timerLate && late < 2.5) timerLate += (late - timerLate) * 0.1;
  if ((lateN & 15) === 0 && lateN >= 64) { const n = Math.min(lateN, 256); lateSort.set(lateLog.subarray(0, n)); const s = lateSort.subarray(0, n).sort(); timerLate = s[Math.floor(n * 0.9)]; }
  // la suite passe par un message : une minuterie relancée depuis une minuterie est bridée à 4 ms par le navigateur
  yieldThenPace();
}
// ---------- Test de performance (Paramètres › Graphismes) ----------
function benchBox() {
  let el = document.getElementById("benchBox");
  if (!el) { el = document.createElement("div"); el.id = "benchBox"; el.style.cssText = "position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:60;min-width:340px;max-width:92vw;padding:16px 20px;border-radius:12px;background:rgba(10,14,20,.9);border:1px solid rgba(255,255,255,.12);color:#e8eef6;font:14px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45)"; document.body.appendChild(el); }
  return el;
}
async function startBench() {
  if (state !== "lobby" || bench?.active) { toast("Lance le test de performance depuis le menu principal.", "info"); return; }
  const box = benchBox(), esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  show("lobby", false); show("musicBtn", false); camera.clearViewOffset(); camera.fov = settings.fov || 75; camera.updateProjectionMatrix();
  const end = () => { removeEventListener("keydown", cancel); show("lobby", true); show("musicBtn", true); releaseWorld(); bench = null; abortBench = null; };
  abortBench = () => { bench?.stop(); end(); box.remove(); }; // partie lancée par le chef pendant le test
  const cancel = e => { if (e.key === "Escape" && bench?.active) { bench.stop(); end(); box.remove(); toast("Test de performance annulé.", "info"); } };
  addEventListener("keydown", cancel);
  bench = new Bench({ renderer, camera, postfx, applyGraphics, loadMapData, getWorld, gpuClock,
    onStep: (i, n, label) => { box.innerHTML = `<b>⏱️ Test de performance</b> — qualité <b>${label}</b> (${i + 1}/${n})<div style="height:6px;margin:10px 0 6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden"><div style="height:100%;width:${(i + 1) / n * 100}%;background:#f2b33a;transition:width .3s"></div></div><span style="opacity:.7;font-size:12px">Parcours automatique dans la Ville · Échap : annuler</span>`; },
    onDone: (res, rec, slow) => {
      end(); const label = { low: "Basse", medium: "Moyenne", high: "Haute", ultra: "Ultra" }[rec];
      box.innerHTML = `<b>⏱️ Résultats du test de performance</b>
        <table style="width:100%;margin:10px 0;border-collapse:collapse;font-size:13px"><tr style="opacity:.65;text-align:left"><th style="padding:3px 6px">Qualité</th><th style="padding:3px 6px">Images/s</th><th style="padding:3px 6px">1 % bas</th><th style="padding:3px 6px">Carte graphique</th></tr>
        ${res.map(r => `<tr style="${r.level === rec ? "background:rgba(242,179,58,.16);font-weight:600" : ""}"><td style="padding:3px 6px">${r.level === rec ? "✓ " : ""}${esc(r.label)}</td><td style="padding:3px 6px">${r.avg}</td><td style="padding:3px 6px">${r.low}</td><td style="padding:3px 6px">${r.gpu != null ? r.gpu + " ms" : "—"}</td></tr>`).join("")}</table>
        <div style="margin-bottom:12px">${slow ? "Même en Basse, ça reste juste : choisis <b>Basse</b> et active le <b>mode performance</b>." : `Conseil : <b>${label}</b> — le plus beau réglage qui reste fluide sur ta machine.`}</div>
        <div style="display:flex;gap:8px;justify-content:flex-end"><button id="benchKeep" style="padding:7px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer">Garder mes réglages</button><button id="benchApply" style="padding:7px 14px;border-radius:8px;border:0;background:#f2b33a;color:#1a1206;font-weight:700;cursor:pointer">Appliquer « ${label} »</button></div>`;
      box.querySelector("#benchKeep").onclick = () => box.remove();
      box.querySelector("#benchApply").onclick = () => { settings.quality = rec; settings.gfx = null; if (slow) settings.perfMode = true; saveSettings("quality"); applyGraphics(); box.remove(); toast(`Qualité « ${label} » appliquée.`, "success"); };
    } });
  box.innerHTML = "<b>⏱️ Test de performance</b> — préparation de la Ville…";
  try { await bench.start(); } catch (e) { bench?.stop(); end(); box.remove(); toast("Test de performance impossible : " + (e?.message || e), "error"); }
}
addEventListener("proto:bench", startBench);
function loop(now) {
  const frameMs = now - last, dt = Math.min(0.1, frameMs / 1000); last = now;
  if (bis && !bis.board) return;
  if (film) { hideWebGPU(); if (state !== "lobby") leaveFilm(); return; }
  if (gfxDirty && !(game && game.compiling)) applyGraphics();
  if (shownEmote && (state !== "lobby" || lobbyChar?.overlay !== shownEmote)) { shownEmote = null; try { net.social?.send("lobby:emote", ""); } catch {} }
  gpuPace.tick(now, frameMs, currentCap()); gpuPace.begin(now); if (!busy && !(game && (game.compiling || game.warmSteps))) animPace.tick(now, state !== "game"); // la carte graphique suit-elle ? (sinon l'intervalle s'allonge)
  if (state === "piaule") { if (piaule) { piaule.avance(dt); postfx.draw(renderer, piaule.piece.scene, camera); } }
  else if (bis?.board) bis.render(dt, now, renderer, postfx);
  else if (state === "game" && game) {
    const t0 = settings.showFrameTime ? performance.now() : 0;
    if (!game.compiling) { game.update(dt); game.render(); } // (shaders de la carte encore en compilation parallèle : on attend)
    if (settings.showFrameTime) cpuSum += performance.now() - t0;
  }
  else if (bench?.active) bench.frame(dt, frameMs); // test de performance (parcours dans la Ville)
  else if (lobby && range?.active) {
    lobby.key.shadow.autoUpdate = true; idleElapsed = 0;
    range.update(dt); lobbyChar.update(dt); for (const lm of lobbyMembers.values()) { lm.char.root.visible=true; lm.char.update(dt); } updateLobbyLabels();
    postfx.draw(renderer, lobby.scene, camera);
  }
  else if (lobby) {
    // rotation du personnage à la souris (glisser), avec un peu d'inertie
    if (!lobbyDrag.on) { lobbyDrag.v *= Math.exp(-dt * 5); lobbyDrag.rot += lobbyDrag.v * dt; }
    lobbyChar.root.rotation.y = lobbyDrag.rot;
    // Lobby : personnage en idle, caméra qui respire légèrement, emote de temps en temps
    const t = now / 1000;
    // La caméra, l'éclairage et l'affichage continuent à chaque image.
    // Seuls le squelette immobile et son ombre peuvent partager une pose.
    const tab = recompenses.ouvert ? "recompenses" : document.body.dataset.tab;
    const idle = state === "lobby" && !lobbyDrag.on && Math.abs(lobbyDrag.v) < .001 &&
      !lobbyChar.emoting && !lobbyDance && !cosPrev && !showcase && gpu.api !== "WebGPU";
    idleElapsed += dt;
    const poseChanged = !idle || idleElapsed >= 1 / 480 || tab !== lastPoseTab || lobbyChar.skin !== lastPoseSkin;
    const posed = idleElapsed;
    if (poseChanged) { lobbyChar.update(idleElapsed); idleElapsed = 0; lastPoseTab = tab; lastPoseSkin = lobbyChar.skin; }
    lobby.key.shadow.autoUpdate = !idle;
    if (poseChanged) lobby.key.shadow.needsUpdate = true;
    updateShowcase(dt); updateCosPreview(dt);
    if (lobbyDance && !lobbyChar.emoting) { lobbyDance(); lobbyDance = null; }
    const showParty=tab==="play" || !tab; paintEmoteStop();
    if (poseChanged) friendTurn ^= 1; let rank = 0;
    for (const lm of lobbyMembers.values()) {
      lm.char.root.visible=showParty;
      // ami immobile : 240 poses par seconde, une moitié des amis à chaque passage ; en pleine emote : 480 comme moi
      // (avant : une pose par image et par ami, 4 000 FPS tombaient à 1 700)
      const mine = poseChanged && (lm.char.emoting || (rank & 1) === friendTurn); rank++; lm.wait = (lm.wait || 0) + (poseChanged ? posed : 0);
      lm.char.root.reusePose = !mine && !!lm.posed && !lm.char.emoting;
      if(mine && (showParty || lm.char.emoting)){lm.char.update(Math.min(lm.wait,.1));lm.wait=0;lm.posed=true;}
      if(lm.stopDance&&(!lm.char.emoting||!showParty)){lm.stopDance();lm.stopDance=null;}
    }
    if (poseChanged) updateLobbyLabels();
    if (!(settings.perfMode && settings.ultraPerf)) lobby.update?.(t);
    lobby.ring.material.color.setHSL(0.11, 0.85, 0.5 + 0.08 * Math.sin(t * 2));
    const narrow = viewport.x < 900;
    const lockerEmote = tab === "skins" && lockCat === "emotes";
    const shopEmote = tab === "shop" && shopSel?.type === "emote";
    const preview = lockerEmote || shopEmote;
    // Décentrer le rendu dans l'espace libre entre les panneaux sans tourner le personnage.
    const shift = lockerEmote ? Math.min(660, viewport.x * .54) / 2 + 21
      : shopEmote ? ((viewport.x >= 1600 ? 720 : Math.min(560, viewport.x * .44)) - 270) / 2 : 0;
    const room = viewport.x - (lockerEmote ? 2 * shift : 2 * shift + 610);
    // Dans le passe, garder la silhouette entre le bandeau et les chapitres.
    const passView = tab === "pass" || tab === "cochons" || tab === "recompenses";
    const mesures = passView ? tab === "recompenses" ? { haut: 70, rail: 225 } : (tab === "pass" ? mesuresPasse : mesuresCochons)(viewport.x, viewport.y) : null, rail = mesures?.rail, haut = mesures?.haut;
    const distance = passView ? Math.max(4.1, 3.04 * viewport.y / Math.max(230, viewport.y - haut - rail))
      : preview ? Math.max(4.6, 3.6 * viewport.y / Math.max(320, room)) : 4.6;
    camera.position.set((narrow ? 0 : -0.6) + Math.sin(t * 0.25) * 0.08, 1.35 + Math.sin(t * 0.4) * 0.03, distance);
    if (passView) camera.lookAt(.09, 1.01 - (rail - haut) * .364 * distance / viewport.y, 0);
    else camera.lookAt(preview || narrow ? 0 : -0.2, preview ? 1.19 : 1.0, 0);
    lobby.fill.intensity = preview ? 1.75 : .6;
    camera.rotation.z = 0;
    if (camera.fov !== 40) { camera.fov = 40; camera.updateProjectionMatrix(); }
    if (preview) camera.setViewOffset(viewport.x, viewport.y, -shift, 0, viewport.x, viewport.y);
    if (poseChanged) postfx.draw(renderer, lobby.scene, camera);
    else {
      lobbyChar.root.reusePose = true; for (const lm of lobbyMembers.values()) lm.char.root.reusePose = true;
      try { postfx.draw(renderer, lobby.scene, camera); }
      finally { lobbyChar.root.reusePose = false; }
    }
    if (preview) camera.clearViewOffset();
  }
  gpuPace.end();
  const capNow = currentCap();
  // résolution dynamique (en partie seulement), voir dynres.js
  if (state === "game" && settings.dynRes !== false && !game?.compiling && dynRes.step(frameMs, capNow, settings.dynLevel)) requestGraphics();
  // Statistiques : FPS, ping, frame time (moyen et pire image)
  if (statScene !== game || statCap !== capNow || document.hidden || !winFocused) {
    statScene = game; statCap = capNow; lowWin.clear(); statN = statT = ftSum = ftMax = cpuSum = 0;
    return;
  }
  if (settings.showLow) lowWin.push(now, frameMs);
  statN++; statT += frameMs; ftSum += frameMs; ftMax = Math.max(ftMax, frameMs);
  if (statT >= (settings.fpsRefresh || 500)) {
    const fps = Math.round(statN * 1000 / statT), cls = (v, w, b) => v >= b ? "bad" : v >= w ? "warn" : "";
    perfLine(0, settings.showFps, `${fps} FPS`, fps < 30 ? "bad" : fps < 55 ? "warn" : "");
    perfLine(1, settings.showLow, settings.showLow ? `1 % low · ${lowWin.lowFps()} FPS` : "", "");
    perfLine(2, settings.showPing, `Ping ${ping == null ? "—" : Math.round(ping) + " ms"}`, ping == null ? "" : cls(ping, 80, 150));
    perfLine(3, settings.showFrameTime, `Frame ${(ftSum / statN).toFixed(1)} ms · max ${ftMax.toFixed(1)}${state === "game" ? ` · CPU ${(cpuSum / statN).toFixed(2)} ms` : ""}${isDesktop && settings.vsync !== false ? " · VSync" : ""}`, cls(ftMax, 25, 50));
    statN = 0; statT = 0; ftSum = 0; ftMax = 0; cpuSum = 0;
  }
}
/** Compteur (FPS, 1 % low, ping, frame time) : les lignes sont créées une fois, seul leur texte change (pas de innerHTML). */
let perfEls = null;
function perfLine(i, on, text, cls) {
  if (!perfEls) { perfEls = [0, 1, 2, 3].map(() => Object.assign(document.createElement("span"), { hidden: true })); $("perf").replaceChildren(...perfEls); }
  const el = perfEls[i];
  if (el.hidden === on) el.hidden = !on;
  if (!on) return;
  if (el.textContent !== text) el.textContent = text;
  if (el.className !== cls) el.className = cls;
}
