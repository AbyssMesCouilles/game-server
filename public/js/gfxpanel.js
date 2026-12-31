// Paramètres graphiques, fenêtre de droite : carte graphique, mémoire vidéo du jeu AVANT et APRÈS les modifications en
// attente (en direct, avant d'appliquer) et temps GPU mesuré par image. Sur PC, la mémoire vidéo est lue par le lanceur
// (compteurs de Windows, comme le Gestionnaire des tâches) ; dans le navigateur, elle est estimée (réglages + ressources).
import { compactOn, aaOf, aaRatios, valueFor as val, advanced, postActive } from "./settings.js";
import { isDesktop, gpu } from "./platform.js";
import { gpuPace } from "./gpuPace.js";

const P = { renderer: null, scene: () => null, cpu: () => "" };
/** main.js fournit le moteur de rendu, la scène affichée et le texte du processeur. */
export function setGfxProvider(p) { Object.assign(P, p); }

// ---------- Temps GPU par image : mesuré en permanence pour régler la cadence (gpuPace.js) ----------
export const gpuClock = {
  on: false,
  get ms() { return gpu.api === "WebGPU" ? 0 : gpuPace.ms; },
  get n() { return gpu.api === "WebGPU" ? 0 : gpuPace.n; },
  get ext() { return gpuPace.ext; },
};

// ---------- Carte graphique ----------
let sys = null, sysT = 0;
/** Lanceur PC : cartes graphiques (nom, mémoire) et mémoire vidéo utilisée par le jeu / en tout. */
export async function refreshGpuInfo() {
  if (!isDesktop || performance.now() - sysT < 1200) return;
  sysT = performance.now();
  try { sys = JSON.parse(await window.__TAURI__.core.invoke("gpu_info")); } catch { sys = null; }
}
function rendererString() { try { const gl = P.renderer.getContext(), d = gl.getExtension("WEBGL_debug_renderer_info"); return d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ""; } catch { return ""; } }
/** Nom lisible de la carte utilisée (texte du pilote : « ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 SUPER (0x…) Direct3D11 … »). */
function gpuName(r) {
  const c = [...r.matchAll(/(?:NVIDIA|GeForce|AMD|Radeon|Intel|Arc|Apple|Qualcomm|Adreno|Mali)[^,()/]*/gi)].map(m => m[0].trim()).sort((a, b) => b.length - a.length);
  return c[0] || r.replace(/^ANGLE \(|\)$/g, "") || "Carte graphique";
}
function adapter(r) {
  const list = sys?.adapters?.filter(a => a.vram > 0) || [];
  return list.find(a => r.toLowerCase().includes(a.name.toLowerCase())) || list.sort((a, b) => b.vram - a.vram)[0] || null;
}

// ---------- Estimation de la mémoire vidéo selon les réglages ----------
const MB = 1048576, GB = 1073741824;

/** Parts qui dépendent des réglages (octets) : image à l'écran, effets avancés, ombres, textures des skins, modèles détaillés. */
function vramParts(v) {
  const R = aaRatios(v, innerWidth, innerHeight, devicePixelRatio), A = aaOf(v), out = innerWidth * innerHeight * R.out * R.out;
  const px = out * R.scene * R.scene, aa = A.mode === "fsr" ? 4 : A.samples, on = (k, d = "high") => (v[k] ?? d) !== "off";
  const sh = val(v, "shadows"), tex = val(v, "textures") || 128;
  const fx = postActive(v), scale = val(v, "fxScale") ** 2;
  return {
    screen: out * 12 + (fx ? 0 : px * aa * 8) + (A.mode === "smaa" ? px * 20 : A.mode === "fxaa" ? px * 8 : A.mode === "fsr" ? px * 4 + out * 4 : 0),
    fx: fx ? px * ((compactOn(v) ? 8 : 12) * (aa ? aa + 1 : 1) + (on("fxAo") || on("fxShadows") ? 16 * scale : 0) + (on("fxRefl") ? 16 * scale : 0) + (on("fxBloom") || v.fxFlare !== false ? 4/3 : 0) + (v.fxFlare !== false ? .25 : 0) + (v.fxRays !== false ? .25 : 0)) : 0,
    shadows: sh * sh * 6, // deux cartes (décor fixe, personnages) : profondeur 16 bits et couleur 8 bits
    skins: 28 * tex * tex * 4 * 4 / 3,
    detail: advanced(v) && v.fxDetail ? 9 * MB : 0, // ~40 000 feuilles (matrices, couleurs) + jantes
  };
}
const PART_LABEL = { screen: "Image et anticrénelage", fx: "Effets avancés", shadows: "Ombres", skins: "Textures des tenues", detail: "Modèles détaillés", assets: "Décor, personnages, sons visuels" };
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

// ressources de la scène affichée (textures et géométries déjà sur la carte graphique), mesurées toutes les 5 s au plus
let assets = 0, assetsT = -1e9, assetsScene = null;
const TEX = ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap", "alphaMap", "bumpMap", "envMap", "lightMap", "specularMap"];
function texBytes(t) {
  if (t.isRenderTargetTexture) return 0;
  const img = t.image, faces = Array.isArray(img) ? img.length : 1, im = Array.isArray(img) ? img[0] : img;
  const w = im?.width || 0, h = im?.height || 0, bpp = t.type === 1016 ? 8 : t.type === 1015 ? 16 : 4; // HalfFloat, Float
  return w * h * bpp * faces * (t.generateMipmaps !== false && t.minFilter >= 1008 ? 4 / 3 : 1);
}
function measureAssets() {
  const scene = P.scene();
  if (!scene || (scene === assetsScene && performance.now() - assetsT < 5000)) return assets;
  const T = new Set(), Gs = new Set(); let b = 0;
  const addT = t => { if (t?.isTexture && !T.has(t)) { T.add(t); b += texBytes(t); } };
  scene.traverse(o => {
    const g = o.geometry;
    if (g) for (const a of [...Object.values(g.attributes), g.index]) if (a && !Gs.has(a)) { Gs.add(a); b += a.array?.byteLength || 0; } // un tampon partagé ne compte qu'une fois
    if (o.isInstancedMesh) b += o.instanceMatrix.array.byteLength + (o.instanceColor?.array.byteLength || 0);
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) for (const k of TEX) addT(m[k]);
  });
  addT(scene.background); addT(scene.environment);
  assets = b; assetsT = performance.now(); assetsScene = scene;
  return b;
}

const fmt = b => b >= GB ? (b / GB).toFixed(2).replace(".", ",") + " Go" : Math.round(b / MB) + " Mo";
const fmtD = b => (b >= 0 ? "+" : "−") + fmt(Math.abs(b));
const pct = (x, tot) => Math.max(0, Math.min(100, x / tot * 100)).toFixed(2) + "%";

/** Contenu de la fenêtre de droite. cur = réglages appliqués, next = réglages avec les modifications en attente. */
function animatedSample(v){
  const shadows=val(v,"shadows"), tex=val(v,"textures"), fx=postActive(v), bloom=fx&&v.fxBloom!=="off", refl=fx&&v.fxRefl!=="off";
  const scale=aaRatios(v,innerWidth,innerHeight,devicePixelRatio).scene;
  return `<div class="gfx-demo" aria-label="Aperçu animé indicatif des réglages">
    <div style="filter:blur(${Math.max(0,(1-scale)*2.6)}px)">
    <i class="gs-back" style="filter:${tex?"none":"grayscale(.55) blur(3px)"}"></i>
    <i class="gs-van" style="--shadow:${shadows?"7px 6px "+(2+2048/shadows)+"px #000a":"none"};--shine:${bloom?"0 0 18px 5px #fff9ad":"none"};--mirror:${refl?.34:0}"></i></div>
    <small>Aperçu indicatif · ${Math.round(scale*100)} % · ${shadows?"Ombres "+shadows:"Sans ombres"}</small></div>`;
}
export function gfxSideHtml(cur, next) {
  const r = rendererString(), ad = adapter(r), name = ad?.name || gpuName(r), total = ad?.vram || 0;
  const a = vramParts(cur), b = vramParts(next), base = measureAssets() + 48 * MB, delta = sum(b) - sum(a);
  const measured = sys?.game > 0, before = measured ? sys.game : base + sum(a), after = Math.max(64 * MB, before + delta);
  const other = measured && sys.used > sys.game ? sys.used - sys.game : 0;
  const changed = Math.abs(delta) > 0.5 * MB, step = Math.max(before, after) > 2 * GB ? GB : GB / 4, zoom = Math.ceil(Math.max(before, after) * 1.2 / step) * step;
  const lines = Object.keys(PART_LABEL).filter(k => k === "assets" || a[k] || b[k]).map(k => {
    const x = k === "assets" ? base : a[k], y = k === "assets" ? base : b[k], d = y - x;
    return `<li class="${Math.abs(d) > 0.5 * MB ? (d > 0 ? "up" : "down") : ""}"><span>${PART_LABEL[k]}</span><b>${Math.abs(d) > 0.5 * MB ? `${fmt(x)} → ${fmt(y)}` : fmt(y)}</b></li>`;
  }).join("");
  const pr = P.renderer?.getPixelRatio?.() || 1, w = Math.round(innerWidth * pr), h = Math.round(innerHeight * pr);
  return `${animatedSample(next)}<div class="gs-gpu"><div class="gs-chip" aria-hidden="true"><i></i></div><div><b>${name}</b><span>${total ? fmt(total) + " de mémoire vidéo · " : ""}${gpu.api || "WebGL 2"}</span></div></div>
  <div class="gs-sec">Mémoire vidéo du jeu</div>
  <div class="gs-big"><span>${fmt(before)}</span>${changed ? `<em class="${delta > 0 ? "up" : "down"}">→ ${fmt(after)} <small>${fmtD(delta)}</small></em>` : ""}</div>
  <div class="gs-bar" role="img" aria-label="Mémoire vidéo du jeu : avant ${fmt(before)}, après ${fmt(after)}">
    <i class="gs-before" style="width:${pct(before, zoom)}"></i><i class="gs-after ${delta > 0 ? "up" : "down"}" style="width:${pct(after, zoom)}"></i>
  </div>
  <div class="gs-scale"><span>0</span><span>${fmt(zoom / 2)}</span><span>${fmt(zoom)}</span></div>
  ${total ? `<div class="gs-card" role="img" aria-label="Carte graphique : ${fmt(total)}"><i class="gs-other" style="width:${pct(other, total)}"></i><i class="gs-game" style="left:${pct(other, total)};width:${pct(after, total)}"></i></div>` : ""}
  <div class="gs-legend"><span><i class="before"></i>Avant ${fmt(before)}</span><span><i class="after ${delta > 0 ? "up" : "down"}"></i>Après ${fmt(after)}</span>${other ? `<span><i class="other"></i>Autres applications ${fmt(other)}</span>` : ""}${total ? `<span class="gs-free">Libre ${fmt(Math.max(0, total - other - after))} sur ${fmt(total)}</span>` : ""}</div>
  <div class="gs-src">${measured ? "Mesurée par Windows (Gestionnaire des tâches) ; « après » : estimation des modifications" : "Estimation à partir des réglages et des ressources chargées"}</div>
  <ul class="gs-parts">${lines}</ul>
  <div class="gs-sec">Performance</div>
  <div class="gs-row"><span>Temps GPU par image</span><b>${gpu.api === "WebGPU" || gpuClock.ext === null ? "non mesurable" : gpuClock.n > 5 ? gpuClock.ms.toFixed(2).replace(".", ",") + " ms" : "mesure…"}</b></div>
  <div class="gs-row"><span>Résolution de rendu</span><b>${w} × ${h}</b></div>
  ${P.cpu() ? `<div class="gs-row"><span>Processeur</span><b>${P.cpu()}</b></div>` : ""}`;
}
