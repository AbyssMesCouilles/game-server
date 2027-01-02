import { foliageWind } from "./breeze.js";
import { pluie } from "./pluie.js";
import { graine as seeded } from "../../shared/hasard.js";
import PL from "../../shared/planche.js";
import { dessinePlanche } from "./planche.js";
import {roundVolume,compactSurface,signage,highrise,crateFace,containerFace,meadow} from "./streetscape.js";
import { dressSky, softCube, porcelain, stream } from "./skyDistrict.js";
import { AnimauxLot, matiereAnimale } from "./animauxLot.js";
import { relieDecor } from "./decorFondu.js";
import {ashfall,paintAsphalt,paintSigns,paintMasonry,bakeDistrict,trimDistrict,SIGN_ROWS} from "./ashfall.js";
// Construction des décors : la map Playground (conteneurs) et la scène du lobby.
import * as THREE from "three";
import { trackTexture, plainWorld } from "./plain.js";
import { buildDetail, disposeDetail } from "./detail.js";
import { batchFor } from "./spriteBatch.js";
import { Sky } from "three/addons/objects/Sky.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { cacheAll, cachePut, cacheGet, cacheDel, cacheKeys, hash } from "./diskcache.js";
import { buildLifts } from "./lifts.js";
import { buildDayCycle } from "./daycycle.js";
import { storm } from "./storm.js";
import VIE from "../../shared/vie.js";
import { installDarkZones, buildPower, clearDarkZones } from "./power.js";
installDarkZones(); // zones sans courant (interrupteurs) : ajoutées aux shaders avant toute compilation

// ---------- Textures procédurales ----------
// Cache disque : une texture dessinée est enregistrée (PNG, sans perte) puis relue aux lancements suivants
// version des textures = empreinte du code qui les dessine : une texture modifiée dans une mise à jour est redessinée automatiquement
const TEXV = "t:" + __WORLD_ART__ + ":";
const TEXDISK = new Map(); let TEXKEY = null;
/** Charge en mémoire les textures déjà enregistrées sur le disque (à appeler au démarrage). */
export async function loadTextureCache() {
  const all = await cacheAll("tex");
  for (const k of all.keys()) if (!String(k).startsWith(TEXV)) cacheDel("tex", k); // anciennes versions : supprimées
  await Promise.all([...all].map(async ([k, blob]) => { if (!String(k).startsWith(TEXV) || !(blob instanceof Blob)) return; try { TEXDISK.set(k.slice(TEXV.length), await createImageBitmap(blob)); } catch {} }));
  return TEXDISK.size;
}
function canvasTex(w, h, draw, repeatX = 1, repeatY = 1, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  // dessin en mémoire vive, pas sur la carte graphique : son enregistrement sur le disque (toBlob) n'attend plus le GPU
  // (avant : ~120 ms d'image figée juste après un chargement, quand la carte graphique compilait encore les shaders)
  const g2 = c.getContext("2d", { willReadFrequently: true });
  const key = TEXKEY ? TEXKEY + "@" + w + "x" + h : null; TEXKEY = null;
  const bmp = key && TEXDISK.get(key);
  // déjà sur le disque : on recopie l'image au lieu de la redessiner, puis on la libère (chaque texture n'est faite
  // qu'une fois par lancement et le canevas la garde : l'image décodée faisait double emploi en mémoire)
  if (bmp) { g2.drawImage(bmp, 0, 0); TEXDISK.delete(key); bmp.close(); }
  else {
    draw(g2, w, h);
    if (key) (window.requestIdleCallback || setTimeout)(() => c.toBlob(b => { if (b) cachePut("tex", TEXV + key, b); }, "image/png"), { timeout: 4000 });
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return trackTexture(t);
}
/** Texture procédurale gardée d'une partie à l'autre (avant : redessinée à chaque entrée en jeu, ~50 ms pour le sol de 1024²). */
const TEXMEMO = new Map();
function memoTex(key, make) { let t = TEXMEMO.get(key); if (!t) { TEXKEY = "memo:" + key; t = make(); TEXKEY = null; TEXMEMO.set(key, t); } return trackTexture(t.clone()); } // copie : même image (dessinée une fois), réglages propres (répétition des murs…)
/** Grain : n petits rectangles (1 à 3 px) noirs ou blancs semi-transparents. Écrits directement dans les pixels, avec
 *  la même couverture des bords que le canvas (avant : un fillRect par grain, jusqu'à 80 000 par texture, ~170 ms). */
function speckle(g, w, h, n, alpha, light = false) {
  const img = g.getImageData(0, 0, w, h), d = img.data, v = light ? 255 : 0;
  for (let i = 0; i < n; i++) {
    const a = Math.round(Math.random() * alpha * 255) / 255; // alpha d'une couleur de canvas : 8 bits
    const x0 = Math.random() * w, y0 = Math.random() * h, x1 = Math.min(w, x0 + 1 + Math.random() * 2), y1 = Math.min(h, y0 + 1 + Math.random() * 2);
    if (a <= 0) continue;
    for (let py = Math.floor(y0); py < y1; py++) {
      const cy = Math.min(py + 1, y1) - Math.max(py, y0);
      for (let px = Math.floor(x0); px < x1; px++) {
        const k = a * cy * (Math.min(px + 1, x1) - Math.max(px, x0)), o = (py * w + px) * 4; // part du pixel couverte
        // mélange « par-dessus » du canvas (exact aussi sur un fond transparent)
        const ad = d[o + 3] / 255, oa = k + ad * (1 - k); if (oa <= 0) continue;
        const keep = ad * (1 - k) / oa, add = v * k / oa;
        d[o] = d[o] * keep + add; d[o + 1] = d[o + 1] * keep + add; d[o + 2] = d[o + 2] * keep + add; d[o + 3] = oa * 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
}

const texCache = new Map();
let contSide=null,contRoof=null;
function containerMaterials(hex){
  if(texCache.has(hex))return texCache.get(hex);
  // Toute la flotte partage le relief et la patine. La teinte des conteneurs
  // est cuite dans les sommets, comme celle de leur toit.
  if(!contSide){
    TEXKEY="cargo:patine";
    const map=canvasTex(512,256,(g,w,h)=>{containerFace(g,w,h,seeded(707));speckle(g,w,h,4500,.14)});
    TEXKEY="cargo:relief";
    const bumpMap=canvasTex(512,128,(g,w,h)=>{
      for(let x=0;x<w;x++){const v=Math.round(155+76*Math.sin((x%32)*Math.PI/16));g.fillStyle="rgb("+v+","+v+","+v+")";g.fillRect(x,0,1,h)}
    },1,1,false);
    TEXKEY="cargo:toit";
    const roofMap=canvasTex(256,256,(g,w,h)=>{
      g.fillStyle="#bfc5bf";g.fillRect(0,0,w,h);
      for(let x=4;x<w;x+=16){g.fillStyle="#9da3a8";g.fillRect(x,9,3,h-18);g.fillStyle="#d5d9dc";g.fillRect(x+3,9,2,h-18)}
      speckle(g,w,h,4500,.24);
    });
    contSide=new THREE.MeshStandardMaterial({map,bumpMap,bumpScale:2.1,roughness:.72,metalness:.35,vertexColors:true});
    contRoof=new THREE.MeshStandardMaterial({map:roofMap,vertexColors:true,roughness:.85,metalness:.3});
    for(const [m,part] of [[contSide,"side"],[contRoof,"roof"]]){
      m.userData.desc="cont:0:"+part;m.userData.defTint=0xffffff;
    }
  }
  const tint=new THREE.Color(hex);
  const mats={side:{isTint:true,base:contSide,tint},roof:{isTint:true,base:contRoof,tint:tint.clone().multiplyScalar(.7)}};
  texCache.set(hex,mats);
  return mats;
}

function groundMaterial(size = 1024) {
  const map = memoTex("ground" + size, () => canvasTex(size, size, (g, w, h) => {
    g.fillStyle = "#5a5852"; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 60000, 0.25); speckle(g, w, h, 20000, 0.12, true);
    for (let i = 0; i < 30; i++) { // taches
      const x = Math.random() * w, y = Math.random() * h, r = 30 + Math.random() * 120;
      const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, "rgba(30,28,25,0.25)"); grd.addColorStop(1, "rgba(30,28,25,0)");
      g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.strokeStyle = "rgba(20,20,20,0.35)"; g.lineWidth = 2; // joints de dalles
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
    for (let i = 0; i < 25; i++) { // fissures
      g.strokeStyle = "rgba(15,15,15,0.4)"; g.lineWidth = 1; g.beginPath();
      let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke();
    }
  }, 12, 12));
  return new THREE.MeshLambertMaterial({ map }); // Lambert : bien moins coûteux, rendu identique sur un sol mat
}

function concreteMaterial() {
  const map = memoTex("concrete", () => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#8d8a82"; g.fillRect(0, 0, w, h); speckle(g, w, h, 20000, 0.2); speckle(g, w, h, 8000, 0.15, true);
    for (let x = 0; x < w; x += 128) { g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x, 0, 2, h); }
    const dirt = g.createLinearGradient(0, h, 0, 0); dirt.addColorStop(0, "rgba(50,45,35,0.5)"); dirt.addColorStop(0.4, "rgba(50,45,35,0)");
    g.fillStyle = dirt; g.fillRect(0, 0, w, h);
  }));
  return new THREE.MeshLambertMaterial({ map });
}

// ---------- Cartes du Playground (public/data/maps/<id>.json) ----------
export let MAP = null;
const mapCache = new Map(), pendingMaps = new Map();
// Conserver les cartes récemment visitées, sans garder tous les JSON en mémoire.
const mapLimit = navigator.deviceMemory >= 8 ? 6 : navigator.deviceMemory <= 2 ? 2 : 4;
/** Variantes d'ambiance (même carte, mêmes collisions) : enneigée, nuit, orage. */
export const VARIANTS = { snow: "Enneigée", night: "Nuit", storm: "Orage", cycle: "Jour et nuit" };
const VARIANT_THEME = {
  snow: { fog: "dfe6ee", fogNear: 25, fogFar: 150, skyColor: "cdd6e0", sun: 1.7, sunColor: "eef4ff", sunElev: 35, hemi: 1.25, hemiSky: "eef4ff", hemiGround: "a8b0b8", ground: "snow", groundTint: null, snow: true, rain: null, envIntensity: 0.6, groundMat: "grass" },
  night: { fog: "0e1420", fogNear: 22, fogFar: 115, skyColor: "0a0f1c", sun: 1.0, sunElev: 38, sunColor: "9fb4ff", hemi: 0.9, hemiSky: "5a6a98", hemiGround: "2a2a30", envIntensity: 0.25, rain: null, snow: null },
  cycle: { cycle: true }, // le soleil tourne : voir daycycle.js
  storm: { fog: "6a7078", fogNear: 16, fogFar: 105, skyColor: "5a6068", sun: 0.9, sunColor: "c8ccd0", hemi: 0.95, hemiSky: "9aa4ac", hemiGround: "3a3a3a", envIntensity: 0.3, rain: "heavy", snow: null, lightning: true },
};
// Le salon prépare uniquement les données. Ne jamais changer la carte active
// depuis une requête lancée avant un changement de salon.
/** Carte en JSON, ou en JSON compressé (paquet PC) : reconnue à ses deux premiers octets. */
async function lisCarte(r) {
  if (!r.ok) return null;
  const b = await r.arrayBuffer(), u = new Uint8Array(b, 0, 2);
  if (u[0] !== 31 || u[1] !== 139) return JSON.parse(new TextDecoder().decode(b));
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
}
export async function prefetchMap(id) {
  if (!mapCache.has(id)) {
    if (!pendingMaps.has(id)) pendingMaps.set(id, fetch(`data/maps/${id}.json`).then(lisCarte).finally(() => pendingMaps.delete(id)));
    const data = await pendingMaps.get(id);
    if (!data) return null;
    mapCache.set(id, data);
    if (mapCache.size > mapLimit) mapCache.delete(mapCache.keys().next().value);
    return data;
  }
  const cached = mapCache.get(id);
  mapCache.delete(id); mapCache.set(id, cached);
  return cached;
}
export async function loadMapData(id = "conteneur", variant = null) {
  const M = await prefetchMap(id);
  if (!M) {
    if (id !== "conteneur") return loadMapData("conteneur", variant);
    throw Error("Carte introuvable");
  }
  MAP = variant && VARIANT_THEME[variant] ? { ...M, id: M.id + "@" + variant, baseId: M.id, theme: { ...(M.theme || {}), ...VARIANT_THEME[variant] } } : M;
  return MAP;
}
// un seul décor construit à la fois (libéré quand on change de carte : moins de mémoire)
let built = null, liteWorld = false, skySize = 256, bareWorld = false, plainOn = false;
/** Réglages du décor, appliqués en direct à la carte affichée : décor hors carte, ciel, effets d'ambiance, couleurs unies. */
export function setLiteWorld(on, size = 256, bare = false, plain = false) { liteWorld = !!on; skySize = size; bareWorld = bare; plainOn = plain; if (built) styleWorld(built); }
/** Carte graphique réinitialisée (veille, pilote) : le ciel et les reflets n'existaient que dans sa mémoire, on les redessine. */
export function rebakeWorld() { if (!built) return; built.setSky(0); styleWorld(built); built.sun.shadow.staticDirty = true; }
function styleWorld(w) { w.setLite(liteWorld); w.setSky(skySize); w.setBare(bareWorld); w.setPlain(plainOn); if (!plainOn) w.relie(); }
const reusable = M => built && built.id === M.id;
/** Modèles détaillés (effets avancés) : feuilles, jantes, vitres réfléchissantes, appliqués à la carte suivante et en direct. */
let detailWorld = false;
export function setWorldDetail(on) { detailWorld = !!on; }
// ---------- Cache disque du décor construit ----------
// clé = carte (avec sa variante) + mode léger + empreinte des données de la carte + empreinte du code de construction :
// si l'un change (mise à jour), la carte est simplement reconstruite et ré-enregistrée.
const worldMem = new Map(), mapHash = new WeakMap(), codeHash = __WORLD_ART__;
function worldKey(M) {
  let h = mapHash.get(M); if (!h) { h = hash(JSON.stringify(M)); mapHash.set(M, h); }
  return "w5:" + M.id + "|" + (liteWorld ? 1 : 0) + "|" + h + "|" + codeHash;
}
/** Lit le décor construit de cette carte depuis le disque (s'il existe), avant getWorld. */
export async function loadWorldCache(M = MAP) {
  if (reusable(M)) return;
  const key = worldKey(M); if (worldMem.has(key)) return;
  const v = await cacheGet("world", key); if (v && Array.isArray(v.meshes)) { worldMem.clear(); worldMem.set(key, v); }
  else if (!loadWorldCache.cleaned) { loadWorldCache.cleaned = true; cacheKeys("world").then(keys => { for (const k of keys) if (!String(k).endsWith("|" + codeHash)) cacheDel("world", k); }); } // décors d'une ancienne version : supprimés
}
/** Libère le décor construit (après le test de performance : la Ville ne reste pas en mémoire au menu). */
/** Au salon : seules les données de la dernière carte utile restent (les autres se relisent depuis le disque). */
export function trimMaps() { while (mapCache.size > 1) mapCache.delete(mapCache.keys().next().value); MAP = null; }
export function releaseWorld() { if (built) { disposeWorld(built); built = null; } worldMem.clear(); }
export function getWorld(renderer, M = MAP) {
  if (reusable(M)) { styleWorld(built); return built; }
  if (built) disposeWorld(built);
  const key = worldKey(M), cached = worldMem.get(key) || null;
  worldMem.clear(); // les attributs utilisés restent vivants avec leur scène
  built = buildPlayground(renderer, M, { lite: liteWorld, cached, cacheKey: key,
    onRecord: data => (window.requestIdleCallback || setTimeout)(() => { cachePut("world", key, data); }, { timeout: 4000 }), // enregistré sans bloquer
    onBadCache: () => { worldMem.delete(key); import("./diskcache.js").then(d => d.cacheDel("world", key)); } });
  built.id = M.id; built.fromCache = !!cached; styleWorld(built);
  return built;
}
export function releaseShadows(light) {
  const s = light?.shadow;
  if (!s) return;
  s.map?.dispose(); s.staticMap?.dispose();
  s.map = s.staticMap = null;
  s.staticDirty = s.needsUpdate = true;
}
function disposeWorld(w) {
  w.troupe?.dispose();
  w.plain.set(false); // objets et matières d'origine remis en place avant d'être libérés
  clearDarkZones(); w.cycle?.dispose();
  w.scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { for(const t of [m.map,m.bumpMap,m.alphaMap])t?.dispose();m.dispose(); }); });
  w.skyScene?.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
  releaseShadows(w.sun);
  w.environment()?.dispose(); // libère également les reflets créés par WebGPU
  for (const target of w.skyTargets) target.dispose();
}

// Générateur pseudo-aléatoire fixe : le décor hors carte est toujours le même

// ---------- Matières des décors (créées à la demande, partagées) ----------
const lookCache = new Map();
/** Matière d'un décor. Les variantes de couleur partagent UNE matière (la couleur est mise dans les sommets) :
 *  toutes les voitures, peintures, murs colorés… d'un même type se dessinent en un seul appel. Renvoie un repère
 *  { isTint, base, tint } que addStatic sait traiter ; baseMat() donne la vraie matière. */
function lookMat(name, color) {
  const base = baseMat(name); if (!base) return null;
  const key = name + "|" + (color || "");
  if (!lookCache.has(key)) lookCache.set(key, { isTint: true, base, tint: new THREE.Color(color ? parseInt(color, 16) : base.userData.defTint) });
  return lookCache.get(key);
}
const baseCache = new Map();
function baseMat(name) {
  if (baseCache.has(name)) return baseCache.get(name);
  TEXKEY = "base:" + name; // première texture de cette matière : gardée sur le disque
  const c = null;
  let m;
  switch (name) {
    case "porcelain":
      m=new THREE.MeshLambertMaterial({map:canvasTex(256,256,porcelain)});m.userData.metres=.25;break;
    case "frost":
      m=new THREE.MeshLambertMaterial({transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});break;
    case "silkFall":
      m=new THREE.MeshLambertMaterial({map:canvasTex(256,256,(g,w,h)=>stream(g,w,h,seeded(691))),transparent:true,opacity:.62,depthWrite:false});break;
    case "ruinSigns": m = new THREE.MeshBasicMaterial({ map:canvasTex(512,SIGN_ROWS*72,(g,w,h)=>paintSigns(g,w,seeded(8003))) });break;
    case "vaultStone":
      m = new THREE.MeshLambertMaterial({emissive:0x211f1b,map:canvasTex(512,512,(g,w,h)=>{
        paintMasonry(g,w,seeded(5041));speckle(g,w,h,40800,.13);
      })});m.userData.metres=.25;break;
    case "ruin": m = new THREE.MeshLambertMaterial({map:canvasTex(512,512,(g,w,h)=>{
      const r=seeded(812);g.fillStyle="#faf9f6";g.fillRect(0,0,w,h);
      for(let i=0;i<130;i++){
        const x=r()*w,y=r()*h,d=r()*85+6,gr=g.createRadialGradient(x,y,0,x,y,d);
        gr.addColorStop(0,"rgba(19,22,23,.19)");gr.addColorStop(1,"rgba(19,22,23,0)");
        g.fillStyle=gr;g.fillRect(x-d,y-d,d*2,d*2);
      }
      for(let i=0;i<200;i++){
        g.fillStyle="rgba(16,15,15,.078)";g.fillRect(r()*512,r()*512,1+r()*8,12+r()*170);
      }
      for(let i=0;i<13;i++){
        let x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.strokeStyle="rgba(14,19,19,.55)";
        for(let j=0;j<8;j++)g.lineTo(x+=r()*29-14,y+=r()*21-4);
        g.stroke();
      }
      speckle(g,w,h,49500,.15);
    })});break;
    case "brick": m = new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#6b3326"; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) { g.fillStyle = `hsl(${10 + Math.random() * 8},${40 + Math.random() * 15}%,${30 + Math.random() * 10}%)`; g.fillRect(x + 1, y + 1, 30, 14); }
      speckle(g, w, h, 4000, 0.2);
    }, 1, 1), color: c || 0xffffff }); m.map.repeat.set(0.5, 0.5); break;
    case "plaster": m = new THREE.MeshLambertMaterial({ color: c || 0xd8d0c0, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, 0.12); const d = g.createLinearGradient(0, h, 0, h * 0.6); d.addColorStop(0, "rgba(60,50,40,0.25)"); d.addColorStop(1, "rgba(60,50,40,0)"); g.fillStyle = d; g.fillRect(0, 0, w, h); }) }); break;
    case "wood": case "woodDark": m = new THREE.MeshLambertMaterial({ color: c || (name === "wood" ? 0xffffff : 0x8a6f55), map: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#9a7650"; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) { g.fillStyle = `rgba(0,0,0,${0.12 + Math.random() * 0.12})`; g.fillRect(x, 0, 2, h); for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(60,40,20,0.15)"; g.fillRect(x + 4 + Math.random() * 24, 0, 1, h); } }
      speckle(g, w, h, 3000, 0.15);
    }) }); break;
    case "roof": m = new THREE.MeshLambertMaterial({ color: c || 0xa0482e, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 20) { g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, y, w, 3); for (let x = (y / 20) % 2 ? 12 : 0; x < w; x += 24) g.fillRect(x, y, 2, 20); } speckle(g, w, h, 3000, 0.15); }) }); break;
    case "metalSheet": m = new THREE.MeshStandardMaterial({ color: c || 0x9aa1a8, roughness: 0.6, metalness: 0.45, map: canvasTex(256, 128, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 170 + 50 * Math.sin(x / 6); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h); } speckle(g, w, h, 3000, 0.2); }) }); break;
    case "glass": m = new THREE.MeshStandardMaterial({ color: c || 0x8fb8cc, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.35, depthWrite: false }); break;
    case "window": m = new THREE.MeshStandardMaterial({ color: c || 0x2b3a46, roughness: 0.15, metalness: 0.7 }); break;
    case "tile": m = new THREE.MeshLambertMaterial({ color: c || 0xe9e6df, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } speckle(g, w, h, 2000, 0.06); }), emissive: 0x1a1a18 }); break;
    case "grass": m = new THREE.MeshLambertMaterial({ color: c || 0xffffff, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#4d6b2e"; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `hsla(${80 + Math.random() * 30},${35 + Math.random() * 25}%,${22 + Math.random() * 18}%,0.8)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 3); } }) }); break;
    case "dirt": m = new THREE.MeshLambertMaterial({ color: c || 0xffffff, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#7a6248"; g.fillRect(0, 0, w, h); speckle(g, w, h, 12000, 0.25); speckle(g, w, h, 5000, 0.12, true); }) }); break;
    case "bark": m = new THREE.MeshLambertMaterial({ color: c || 0x5b4330, map: canvasTex(64, 256, (g, w, h) => { g.fillStyle = "#8a7058"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.35})`; g.fillRect(x, 0, 2, h); } }) }); break;
    case "leaves": m = new THREE.MeshLambertMaterial({ color: c || 0x3f6b2a }); foliageWind(m); break;
    case "leavesDark": m = new THREE.MeshLambertMaterial({ color: c || 0x2c4f22 }); foliageWind(m); break;
    case "rock": m = new THREE.MeshLambertMaterial({ color: c || 0x8a8780, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#9a978f"; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, 0.35); speckle(g, w, h, 2000, 0.2, true); }) }); break;
    case "hay": m = new THREE.MeshLambertMaterial({ color: c || 0xd8b55a, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#c9a648"; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${120 + Math.random() * 80},${90 + Math.random() * 60},30,0.6)`; g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 6); g.stroke(); } }) }); break;
    case "carPaint": m = new THREE.MeshStandardMaterial({ color: c || 0xb03030, roughness: 0.35, metalness: 0.55 }); break;
    case "rubber": m = new THREE.MeshLambertMaterial({ color: 0x1b1b1b }); break;
    case "hazard": m = new THREE.MeshLambertMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#e8b818"; g.fillRect(0, 0, w, h); g.fillStyle = "#1a1a1a"; for (let i = -h; i < w; i += 32) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + 16, h); g.lineTo(i + 16 + h, 0); g.lineTo(i + h, 0); g.fill(); } }) }); break;
    case "paint": m = new THREE.MeshLambertMaterial({ color: c || 0xcccccc }); break;
    // grillage : la maille est dans l'opacité seule (la couleur ne noircit plus en s'éloignant) et fondue au loin au lieu
    // d'être tranchée ; ses coordonnées sont en mètres (voir staticBox) : étirée sur un mur, elle faisait de gros traits noirs
    case "fence": m = new THREE.MeshLambertMaterial({ color: c || 0x9aa3a8, side: THREE.DoubleSide, transparent: true, alphaTest: 0.04, depthWrite: false, forceSinglePass: true, alphaMap: canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.strokeStyle = "#fff"; g.lineWidth = 2;
      for (let i = -h; i < w; i += 16) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); }
    }, 1, 1, false) }); m.userData.metres = 1 / 0.6; break;
    case "light": m = new THREE.MeshBasicMaterial({ color: c || 0xfff4d6 }); break;
    case "neonSign": m = new THREE.MeshBasicMaterial({ color: c || 0x46b6ff }); break;
    case "water": m = new THREE.MeshStandardMaterial({ color: c || 0x2f5d6e, roughness: 0.15, metalness: 0.3 }); break;
    // halo lumineux au sol (lampadaires la nuit) : aucune vraie lumière, juste un dégradé additif (gratuit)
    case "glowPool": m = new THREE.MeshBasicMaterial({ color: c || 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, "rgba(255,255,255,0.55)"); r.addColorStop(0.5, "rgba(255,255,255,0.2)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); }, 1, 1) }); break;
    case "snow": m = new THREE.MeshLambertMaterial({ color: c || 0xf4f8ff, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#f2f6fc"; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, 0.06); speckle(g, w, h, 1500, 0.08, true); }) }); break;
    case "mud": m = new THREE.MeshLambertMaterial({ color: c || 0x4a3c2c, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#5a4a38"; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, 0.3); speckle(g, w, h, 2000, 0.2, true); }) }); break;
    // images d'intérieur (rayons garnis, écrans, affiches, tapis) : une seule grande planche, voir shared/planche.js
    case "img": case "imgLum": { TEXKEY = null; const map = memoTex("planche", () => canvasTex(PL.L, PL.H, dessinePlanche)); map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
      m = name === "img" ? new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 }) : new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 }); break; }
    default: TEXKEY = null; return null;
  }
  m.userData.shared = true;
  m.userData.defTint = m.color.getHex(); m.color.setHex(0xffffff); m.vertexColors = true; // la couleur vient des sommets
  TEXKEY = null; // (matière sans texture : la clé ne doit pas déborder sur une autre texture)
  m.userData.desc = "base:" + name; baseCache.set(name, m); return m;
}
function themedGround(kind, lite, tint) {
  if(kind==="meadow"){
    const map=memoTex("meadow",()=>canvasTex(512,512,(g,w,h)=>meadow(g,w,h,seeded(705))));
    map.repeat.set(.095,.095);
    return new THREE.MeshLambertMaterial({map});
  }
  if(kind==="asphaltRuin"){
    const map=memoTex("ashStreet",()=>canvasTex(768,768,(g,w,h)=>{
      paintAsphalt(g,w,seeded(1931));speckle(g,w,h,78000,.135);speckle(g,w,h,27000,.083,true);
    }));
    map.repeat.set(1/17,1/17);
    return new THREE.MeshLambertMaterial({map,color:tint?parseInt(tint,16):0xffffff});
  }
  if (kind === "regolith") { // Lune : poussière grise, petits cratères, cailloux
    const m = new THREE.MeshLambertMaterial({ color: tint ? parseInt(tint, 16) : 0xa2a2aa, map: memoTex("regolith", () => canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = "#9c9c9c"; g.fillRect(0, 0, w, h); speckle(g, w, h, 30000, 0.22);
      for (let i = 0; i < 80; i++) { const x = Math.random() * w, y = Math.random() * h, r = 3 + Math.random() * 20, gr = g.createRadialGradient(x, y, r * 0.4, x, y, r);
        gr.addColorStop(0, "rgba(70,70,74,0.32)"); gr.addColorStop(0.78, "rgba(50,50,54,0.16)"); gr.addColorStop(0.9, "rgba(215,215,220,0.28)"); gr.addColorStop(1, "rgba(215,215,220,0)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    })) }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(0.07, 0.07); return m;
  }
  if (kind === "sea") { // mer sombre (les vagues dérivent : voir buildPlayground)
    const m = new THREE.MeshStandardMaterial({ color: tint ? parseInt(tint, 16) : 0x22323a, roughness: 0.22, metalness: 0.4, map: memoTex("sea", () => canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#4e6470"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1100; i++) { const x = Math.random() * w, y = Math.random() * h, l = 4 + Math.random() * 16; g.strokeStyle = Math.random() < 0.5 ? `rgba(205,225,235,${0.12 + Math.random() * 0.22})` : `rgba(15,25,35,${0.15 + Math.random() * 0.25})`;
        g.lineWidth = 1 + Math.random() * 1.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 2.5, x + l, y); g.stroke(); }
    })) }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(0.12, 0.12); return m;
  }
  for (const k of ["grass", "dirt", "tile", "mud", "snow"]) if (kind === k) {
    const b = baseMat(k), m = b.clone(); m.vertexColors = false; m.color.setHex(tint ? parseInt(tint, 16) : b.userData.defTint); m.map = trackTexture(b.map.clone()); m.map.needsUpdate = true; m.map.repeat.set(0.25, 0.25); m.userData = {}; return m;
  }
  const m = groundMaterial(lite ? 512 : 1024); m.map.repeat.set(0.1, 0.1); if (tint) m.color.setHex(parseInt(tint, 16)); return m;
}

function barrelMaterials() {
  const side = memoTex("barrel", () => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#a8231b"; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 6000, 0.2);
    for (const y of [h * 0.18, h * 0.5, h * 0.82]) { g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, y - 6, w, 4); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(0, y - 2, w, 3); }
    // pictogramme "inflammable"
    for (const cx of [w * 0.25, w * 0.75]) {
      g.save(); g.translate(cx, h * 0.5); g.rotate(Math.PI / 4); g.fillStyle = "#f2b33d"; g.fillRect(-34, -34, 68, 68); g.strokeStyle = "#111"; g.lineWidth = 4; g.strokeRect(-30, -30, 60, 60); g.restore();
      g.fillStyle = "#111"; g.beginPath(); g.moveTo(cx, h * 0.5 - 24); g.quadraticCurveTo(cx + 22, h * 0.5 + 2, cx, h * 0.5 + 20); g.quadraticCurveTo(cx - 22, h * 0.5 + 2, cx, h * 0.5 - 24); g.fill();
    }
    for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(60,30,15,${Math.random() * 0.4})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 14, 2 + Math.random() * 10); }
  }));
  return {
    side: new THREE.MeshStandardMaterial({ map: side, roughness: 0.5, metalness: 0.55 }),
    cap: new THREE.MeshStandardMaterial({ color: 0x7d1a14, roughness: 0.45, metalness: 0.6 }),
  };
}

// Gabarit d'un cube unité (6 faces, non indexé) : les boîtes statiques sont écrites directement dans de grands tableaux
// (avant : 6 géométries par boîte puis fusion → ~18 000 objets temporaires pour la Ville). Mêmes sommets, normales et UV que BoxGeometry.
let UNIT_FACES = null;
function unitFaces() {
  if (UNIT_FACES) return UNIT_FACES;
  const g = new THREE.BoxGeometry(1, 1, 1), ng = g.toNonIndexed(), P = ng.attributes.position.array, N = ng.attributes.normal.array, U = ng.attributes.uv.array;
  UNIT_FACES = g.groups.map(gr => ({ p: P.slice(gr.start * 3, (gr.start + gr.count) * 3), n: N.slice(gr.start * 3, (gr.start + gr.count) * 3), u: U.slice(gr.start * 2, (gr.start + gr.count) * 2), count: gr.count }));
  // axe (et sens) de la position qui donne u et v sur chaque face : sert à caler la texture d'un morceau sur son mur d'origine
  for (const F of UNIT_FACES) F.ax = [0, 1].map(c => { for (let a = 0; a < 3; a++) for (const s of [1, -1]) if ([...Array(F.count).keys()].every(i => Math.abs(F.u[i * 2 + c] - (s > 0 ? F.p[i * 3 + a] + 0.5 : 0.5 - F.p[i * 3 + a])) < 1e-6)) return [a, s]; return [0, 1]; });
  g.dispose(); ng.dispose(); return UNIT_FACES;
}
/** UV d'un sommet (x, y, z) d'un morceau de mur, calée sur la boîte d'origine par = [x0, y0, z0, x1, y1, z1]. */
const PW = [0, 0, 0];
function parUV(B, F, x, y, z, par) {
  PW[0] = x; PW[1] = y; PW[2] = z;
  const [a, s] = F.ax[0], [b, t] = F.ax[1], nu = (PW[a] - par[a]) / (par[a + 3] - par[a]), nv = (PW[b] - par[b]) / (par[b + 3] - par[b]);
  B.u.push2(s > 0 ? nu : 1 - nu, t > 0 ? nv : 1 - nv);
}
/** Motif à l'échelle réelle : k répétitions par mètre, quelle que soit la taille du bloc. */
function metreUV(B, F, x, y, z, k) { PW[0] = x; PW[1] = y; PW[2] = z; B.u.push2(PW[F.ax[0][0]] * k, PW[F.ax[1][0]] * k); }
/** Tableaux qui grandissent (évite des milliers de petits Float32Array). */
class Grow { constructor(n = 4096) { this.a = new Float32Array(n); this.n = 0; } push3(x, y, z) { if (this.n + 3 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } this.a[this.n++] = x; this.a[this.n++] = y; this.a[this.n++] = z; }
  push2(x, y) { if (this.n + 2 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } this.a[this.n++] = x; this.a[this.n++] = y; } get array() { return this.a.subarray(0, this.n); } }



// Deux triangles par face. Les sommets b et d sont partagés à l'intérieur
// d'une face uniquement, de façon à conserver ses UV et ses normales.
function indexQuads(g) {
  const count = g.attributes.position.count;
  const indices = count < 65535 ? new Uint16Array(count * 1.5) : new Uint32Array(count * 1.5);
  for (let i = 0, n = 0; i < count; i += 4) {
    indices[n++] = i; indices[n++] = i + 1; indices[n++] = i + 2;
    indices[n++] = i + 1; indices[n++] = i + 3; indices[n++] = i + 2;
  }
  g.setIndex(new THREE.BufferAttribute(indices, 1));
}
function mergeStatic(geos) {
  if (geos.length === 1) return geos[0];
  // Conserver les index des sphères, cylindres et boîtes lors de la fusion.
  if (geos.some(g => g.index)) for (const g of geos) if (!g.index) {
    const n = g.attributes.position.count;
    const seq = n < 65535 ? new Uint16Array(n) : new Uint32Array(n);
    for (let i = 0; i < n; i++) seq[i] = i;
    g.setIndex(new THREE.BufferAttribute(seq, 1));
  }
  return mergeGeometries(geos, false);
}

function buildPlayground(renderer, MAP, opts = {}) {
  MAP = VIE.deplie(MAP); // décor compacté des cartes enrichies
  MAP=require("../../shared/fixtures")(require("../../shared/panes")(MAP));
  const scene = new THREE.Scene(), TH = MAP.theme || {}, lite = !!opts.lite, cached = opts.cached || null; // cached : décor déjà construit, relu du disque performance.mark("w:start");
  const borders = [];     // limites invisibles de la carte (voir plus bas)
  const colliders = [];   // boîtes alignées { min, max, mat, climbable, disabled, mesh }
  const solids = [];      // meshes pour la collision caméra
  const props = new Map(); // id -> { type, collider, mat }
  const HALF = MAP.half;
  // extra : ce qui n'existe pas en décor allégé (hors carte, cendres, ciel de fumée), construit à la première demande.
  // bare : ambiance sans utilité pour jouer (pluie, neige, étoiles, flammes, animaux), cachée en Ultra performance.
  const extras = [], ambience = [], moving = new Set(); let bare = false, liteNow = true;
  const extra = make => extras.push({ make, objs: null, update: null }), deco = (...objs) => ambience.push(...objs);
  const buckets = new Map(); // matériau -> géométries statiques à fusionner (1 appel de dessin par matériau)
  let into = buckets;
  const addStatic = (geo, mat, small = false, baked = false) => {
    if (cached && into === buckets) { geo.dispose(); return; } // décor relu du disque : rien à fusionner
    let tint = null;
    if (mat && mat.isTint) { tint = mat.tint; mat = mat.base; } else if (mat && mat.vertexColors) tint = new THREE.Color(mat.userData.defTint ?? 0xffffff);
    if (mat.vertexColors && !baked) { // couleur de la variante, dans chaque sommet
      const n = geo.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = tint.r; a[i * 3 + 1] = tint.g; a[i * 3 + 2] = tint.b; }
      geo.setAttribute("color", new THREE.BufferAttribute(a, 3));
    }
    const key = small ? (smallKeys.get(mat) || (smallKeys.set(mat, { small: mat }), smallKeys.get(mat))) : mat;
    if (!into.has(key)) into.set(key, []); into.get(key).push(geo);
  };
  const smallKeys = new Map();
  const real = m => (m && m.isTint ? m.base : m);

  // Ciel physique calculé UNE fois dans une cubemap (au lieu de recalculer le shader à chaque image)
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(58), THREE.MathUtils.degToRad(135));
  const skyScene = new THREE.Scene(), sky = new Sky(); sky.scale.setScalar(50); skyScene.add(sky);
  // ciel affiché : l'éclat autour du soleil est adouci (il blanchissait la moitié de l'écran). Les reflets et la lumière
  // de la carte gardent le ciel d'origine : uGlow vaut 1 seulement pendant le dessin du ciel affiché.
  dressSky(skyScene,sky,TH,seeded(TH.sugar?65011:513));
  const glow = sky.material.uniforms.uGlow = { value: 0 };
  sky.material.fragmentShader = "uniform float uGlow;\n" + sky.material.fragmentShader.replace("gl_FragColor = vec4( retColor, 1.0 );", "float lum = max( retColor.r, max( retColor.g, retColor.b ) ); if ( uGlow > 0.5 && lum > SKY_KNEE ) retColor *= ( SKY_KNEE + SKY_ROOM * ( 1.0 - exp( ( SKY_KNEE - lum ) / SKY_ROOM ) ) ) / lum;\n gl_FragColor = vec4( retColor, 1.0 );").replaceAll("SKY_KNEE", "0.7").replaceAll("SKY_ROOM", "0.4");
  // nuages : chaque face est dessinée avec anticrénelage (une seule fois) ; le ciel du cycle, sans nuage, garde le trajet direct
  const clouds = !TH.cycle && !TH.skyColor;
  const drawSky = () => { glow.value = 1; try { if (clouds) softCube(renderer, skyScene, cubeCam); else cubeCam.update(renderer, skyScene); } finally { glow.value = 0; } };
  const u = sky.material.uniforms;
  if (TH.sunElev != null) sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(TH.sunElev), THREE.MathUtils.degToRad(TH.sunAz ?? 135));
  u.turbidity.value = TH.turbidity ?? (TH.snow ? 3.4 : 4.8); u.rayleigh.value = TH.rayleigh ?? (TH.outside==="lagoon" ? 2.45 : 2.05); u.mieCoefficient.value = 0.0038; u.mieDirectionalG.value = 0.76; u.sunPosition.value.copy(sunDir);
  // Ciel et reflets : refaits en direct quand le réglage change. Taille 0 (Ultra performance) : ciel uni, sans reflets.
  const skyTargets = [], plainSky = new THREE.Color(); let cubeCam = null, cubeSize = 0, env = null, fixedSky = null;
  const setSky = size => {
    if (size && !env) {
      const pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(skyScene, 0.04);
      skyTargets.push(target); env = target.texture; pmrem.dispose();
    }
    if (!size) { // Ultra performance : reflets et ciel rendus à la carte graphique
      for (const t of skyTargets.splice(0)) t.dispose(); env = null; cubeCam = null; cubeSize = 0;
    }
    scene.environment = size ? env : null;
    if (fixedSky || TH.skyColor) return;
    // Ciel de sucre : de grands nuages aux bords francs, donc deux fois plus fin, en 32 bits par point au lieu de 64.
    if (TH.sugar && clouds) size = Math.min(1024, size * 2);
    if (size && size !== cubeSize) {
      if (cubeCam) { const old = cubeCam.renderTarget; skyTargets.splice(skyTargets.indexOf(old), 1); old.dispose(); }
      const cube = new THREE.WebGLCubeRenderTarget(cubeSize = size, TH.sugar && clouds ? { colorSpace: THREE.SRGBColorSpace } : { type: THREE.HalfFloatType }); skyTargets.push(cube);
      cubeCam = new THREE.CubeCamera(0.1, 100, cube);
      drawSky();
    }
    // brouillard du cycle jour et nuit : le ciel uni garde la même couleur que lui
    scene.background = size && cubeCam ? cubeCam.renderTarget.texture : scene.fog && TH.cycle ? scene.fog.color : plainSky.set(TH.fog ? parseInt(TH.fog, 16) : 0xb9c4cc);
  };
  // Le ciel de sucre garde ses couleurs telles quelles à l'écran. Avec les effets avancés, l'image entière passe ensuite par
  // la courbe du film, qui le grisait : il y entre donc un peu plus lumineux.
  if (TH.sugar && clouds) scene.onBeforeRender = (r, sc, cam, target) => { scene.backgroundIntensity = target?.texture.type === THREE.HalfFloatType ? 1.55 : 1; };
  setSky(skySize); scene.environmentIntensity = 0.55;
  performance.mark("w:sky");
  scene.fog = new THREE.Fog(TH.fog ? parseInt(TH.fog, 16) : 0xb9c4cc, TH.fogNear ?? 60, TH.fogFar ?? 260);
  if (TH.skyColor) scene.background = new THREE.Color(parseInt(TH.skyColor, 16)); // nuit, brouillard épais : ciel uni (moins cher)
  if (TH.envIntensity != null) scene.environmentIntensity = TH.envIntensity;

  const sun = new THREE.DirectionalLight(TH.sunColor ? parseInt(TH.sunColor, 16) : 0xfff1dc, TH.sun ?? 2.6);
  sun.position.copy(sunDir).multiplyScalar(50); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 120; // ombres autour du joueur
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(TH.hemiSky ? parseInt(TH.hemiSky, 16) : 0xcfe0ff, TH.hemiGround ? parseInt(TH.hemiGround, 16) : 0x5b5246, TH.hemi ?? 0.6));
  // Lumière réutilisable pour les flashs (explosions, tirs) : jamais ajoutée/retirée → pas de recompilation des shaders
  const flashLight = new THREE.PointLight(0xffa040, 0, 30, 1.6); scene.add(flashLight);

  // Sol avec des ouvertures (escaliers et trappe vers le souterrain)
  const extent=TH.sugar?MAP.half+MAP.wall.thick:200;
  const shape = new THREE.Shape([new THREE.Vector2(-extent,-extent),new THREE.Vector2(extent,-extent),new THREE.Vector2(extent,extent),new THREE.Vector2(-extent,extent)]);
  for (const [x0, z0, x1, z1] of MAP.holes || []) shape.holes.push(new THREE.Path([new THREE.Vector2(x0, -z0), new THREE.Vector2(x0, -z1), new THREE.Vector2(x1, -z1), new THREE.Vector2(x1, -z0)]));
  const ground = new THREE.Mesh(new THREE.ShapeGeometry(shape), themedGround(TH.ground, lite, TH.groundTint));
  if(TH.outside==="lagoon")ground.material.color.multiplyScalar(1.65);
  // La racine du décor reste à l'origine. Évite de forcer le parcours
  // des matrices statiques et des personnages cachés à chaque rendu.
  scene.matrixAutoUpdate = false;
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.matrixAutoUpdate = false; ground.updateMatrix();
  scene.add(ground);

  const collider = (cx, cy, cz, sx, sy, sz, mat, climbable = true, mesh = null) => {
    const col = { min: new THREE.Vector3(cx - sx / 2, cy, cz - sz / 2), max: new THREE.Vector3(cx + sx / 2, cy + sy, cz + sz / 2), mat, climbable, disabled: false, mesh };
    colliders.push(col); return col;
  };
  // Boîte statique : fusionnée avec les autres du même matériau
  const fastBuckets = new Map(); // matériau -> { p, n, u, c } écrits directement
  const staticBox = (cx, cy, cz, sx, sy, sz, materials, mat, climbable = true, par = null) => {
    const F = unitFaces(), oy = cy + sy / 2, arr = Array.isArray(materials);
    if (!cached) for (let f = 0; f < 6; f++) {
      let m = arr ? materials[f] : materials, tint = null;
      if (m && m.isTint) { tint = m.tint; m = m.base; } else if (m && m.vertexColors) tint = new THREE.Color(m.userData.defTint ?? 0xffffff);
      let B = fastBuckets.get(m); if (!B) fastBuckets.set(m, B = { p: new Grow(), n: new Grow(), u: new Grow(), c: m.vertexColors ? new Grow() : null });
      const T = F[f], k = m.userData.metres || (TH.sugar && m === baseCache.get("tile") ? .25 : 0); // grandes dalles du ciel : même carreau que le sol
      for (let i = 0; i < T.count; i++) {
        if (i === 3 || i === 5) continue; // indexQuads partage b et d
        const x = T.p[i * 3] * sx + cx, y = T.p[i * 3 + 1] * sy + oy, z = T.p[i * 3 + 2] * sz + cz;
        B.p.push3(x, y, z); B.n.push3(T.n[i * 3], T.n[i * 3 + 1], T.n[i * 3 + 2]); if (k) metreUV(B, T, x, y, z, k); else if (par) parUV(B, T, x, y, z, par); else B.u.push2(T.u[i * 2], T.u[i * 2 + 1]);
        if (B.c) B.c.push3(tint.r, tint.g, tint.b);
      }
    }
    return collider(cx, cy, cz, sx, sy, sz, mat, climbable);
  };
  // Objets destructibles : un seul "InstancedMesh" par type (1 appel de dessin pour toutes les caisses, etc.)
  const groups = new Map(); // clé -> { geo, material, list: [{ matrix, col }] }
  const propBox = (cx, cy, cz, sx, sy, sz, material, mat, geo = null, rotY = 0) => {
    const key = geo || material;
    if (!groups.has(key)) groups.set(key, { geo: geo || new THREE.BoxGeometry(1, 1, 1), material, list: [] });
    const col = collider(cx, cy, cz, sx, sy, sz, mat, true, null);
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy + sy / 2, cz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), geo ? new THREE.Vector3(1, 1, 1) : new THREE.Vector3(sx, sy, sz));
    groups.get(key).list.push({ matrix, col });
    return col;
  };

  // Murs d'enceinte en béton (non escaladables)
  const wallMat = (TH.wall && lookMat(TH.wall)) || concreteMaterial(); if (!TH.wall) { wallMat.map.repeat.set(6, 1); wallMat.userData.desc = "wall"; }
  const H = MAP.wall.height, T = MAP.wall.thick, S = HALF * 2 + T * 2;
  // matière à motif (brique, crépi, tôle…) : une répétition tous les 4 m (étirée sur 100 m, elle rayait le mur de traits sombres)
  const tile = TH.wall ? [0, 0, 0, 4, H, 4] : null;
  if (TH.hideWalls) { collider(0, 0, -HALF - T / 2, S, H, T, "concrete", false); collider(0, 0, HALF + T / 2, S, H, T, "concrete", false); collider(-HALF - T / 2, 0, 0, T, H, S, "concrete", false); collider(HALF + T / 2, 0, 0, T, H, S, "concrete", false); }
  else {
  staticBox(0, 0, -HALF - T / 2, S, H, T, wallMat, "concrete", false, tile);
  staticBox(0, 0, HALF + T / 2, S, H, T, wallMat, "concrete", false, tile);
  staticBox(-HALF - T / 2, 0, 0, T, H, S, wallMat, "concrete", false, tile);
  staticBox(HALF + T / 2, 0, 0, T, H, S, wallMat, "concrete", false, tile);
  }

  // Conteneurs maritimes (2,44 m de large, 2,59 m de haut)
  const COLORS = [0x2f5f8a, 0x9c2f24, 0x2e6b45, 0xb5762a, 0x6d6f73, 0x8a3b1f, 0x1f4f6e];
  const CW = 2.44, CH = 2.59;
  (MAP.containers || []).forEach(([x, z, long, alongX, level, color], i) => {
    const len = long ? 12.19 : 6.06, hex = color ? parseInt(color, 16) : COLORS[i % COLORS.length];
    const mats = containerMaterials(hex);
    staticBox(x, level * CH, z, alongX ? len : CW, CH, alongX ? CW : len, [mats.side, mats.side, mats.roof, mats.roof, mats.side, mats.side], "metal");
  });

  performance.mark("w:ground");
  // Boîtes statiques générées : souterrain, escaliers, conteneurs ouverts, garde-corps
  const looks = {
    // légère auto-illumination : le souterrain reste lisible sans ajouter de lumières (coûteuses)
    concrete: concreteMaterial(), stairs: new THREE.MeshLambertMaterial({ color: 0x8a8780, emissive: 0x24221e }),
    tunnelWall: new THREE.MeshLambertMaterial({ color: 0x5d5a55, emissive: 0x2a2722 }), tunnelFloor: new THREE.MeshLambertMaterial({ color: 0x45433f, emissive: 0x1c1a17 }),
    tunnelCeil: new THREE.MeshLambertMaterial({ color: 0x3a3936, emissive: 0x161513 }),
  };
  const signs=signage(MAP,canvasTex);
  if(signs)looks.sign=signs.material;
  for (const [k, m] of Object.entries(looks)) m.userData.desc = "looks:" + k;
  const SNOWY = { grass: ["snow", null], leaves: ["leaves", "dfe8e4"], leavesDark: ["leavesDark", "c8d8d4"], hay: ["hay", "e8e4d8"], roof: ["roof", "e8eef4"] };
  const lookOf = (look, color) => {
    if (TH.snow && SNOWY[look]) { const [l, c] = SNOWY[look]; return lookMat(l, c ?? color) || lookMat(look, color); } // variante enneigée : végétation et toits sous la neige
    if (look === "container" || look === "containerRoof") { const cm = containerMaterials(parseInt(color || "6d6f73", 16)); return look === "container" ? cm.side : cm.roof; }
    return looks[look] || lookMat(look, color) || looks.concrete;
  };
  const noShadow = new Set(), passMats = new Set();
  if(TH.sugar)for(const name of ["frost","silkFall"])if(MAP.decor.some(d=>d.look===name)){
    const mat=baseMat(name);noShadow.add(mat);passMats.add(mat);
  }
  if (TH.wall === "fence") noShadow.add(wallMat.isTint ? wallMat.base : wallMat);
  // Murs cassables (planches, cloisons) : fusionnés par matériau comme le décor, mais jamais mis en cache disque.
  // Casser un panneau = ramener ses sommets en un point (aucun appel de dessin en plus, aucune géométrie recréée).
  const brk = new Map(), debrisMats = new Map();
  const breakBox = b => {
    const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, sx = b.max[0] - b.min[0], sy = b.max[1] - b.min[1], sz = b.max[2] - b.min[2], oy = b.min[1] + sy / 2;
    let m = lookOf(b.look, b.color), tint = null;
    if (m && m.isTint) { tint = m.tint; m = m.base; } else if (m && m.vertexColors) tint = new THREE.Color(m.userData.defTint ?? 0xffffff);
    let B = brk.get(m); if (!B) brk.set(m, B = { p: new Grow(1024), n: new Grow(1024), u: new Grow(1024), c: m.vertexColors ? new Grow(1024) : null, items: [] });
    const start = B.p.n / 3;
    for (const T of unitFaces()) for (let i = 0; i < T.count; i++) {
      const x = T.p[i * 3] * sx + cx, y = T.p[i * 3 + 1] * sy + oy, z = T.p[i * 3 + 2] * sz + cz;
      B.p.push3(x, y, z); B.n.push3(T.n[i * 3], T.n[i * 3 + 1], T.n[i * 3 + 2]); if (b.par) parUV(B, T, x, y, z, b.par); else B.u.push2(T.u[i * 2], T.u[i * 2 + 1]);
      if (B.c) B.c.push3(tint.r, tint.g, tint.b);
    }
    const item = { start, count: B.p.n / 3 - start, dead: false }; B.items.push(item);
    const dk = m.uuid + (tint ? tint.getHexString() : ""); // éclats : même matière, teinte en couleur unie
    if (!debrisMats.has(dk)) { const d = m.clone(); d.vertexColors = false; if (tint) d.color.copy(m.color).multiply(tint); debrisMats.set(dk, d); }
    props.set(b.id, { type: "wall", collider: collider(cx, b.min[1], cz, sx, sy, sz, b.mat, b.climbable ?? true), mat: debrisMats.get(dk), brk: item, dust: b.look === "wood" ? 0x8a6a43 : 0xc8c2b4 });
  };
  for (const b of MAP.boxes || []) {
    const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, sx = b.max[0] - b.min[0], sy = b.max[1] - b.min[1], sz = b.max[2] - b.min[2];
    if (b.brk) { breakBox(b); continue; } // mur cassable
    if (b.hidden && b.pass) { borders.push({ min: new THREE.Vector3(...b.min), max: new THREE.Vector3(...b.max), mat: b.mat, climbable: false, disabled: false, mesh: null, pass: true }); continue; } // limite de la carte : retient les joueurs, ni dessinée, ni visible sur le plan
    if (b.hidden) { collider(cx, b.min[1], cz, sx, sy, sz, b.mat, b.climbable); continue; } // collision seule (le visuel est dans le décor)
    const m = lookOf(b.look, b.color);
    if (b.look === "glass" || b.look === "fence") noShadow.add(real(m));
    if (b.pass && b.look!=="glass") passMats.add(real(m));
    const col = staticBox(cx, b.min[1], cz, sx, sy, sz, m, b.mat, b.climbable, b.par); col.pass = b.look!=="glass" && !!b.pass;
    col.plein = !b.pass && b.look !== "glass" && b.look !== "fence" && !real(m).transparent && !real(m).alphaTest; // cache vraiment ce qui est derrière (vueDirecte.js)
  }
  performance.mark("w:boxes");
  // décor sans collision : néons, feuillages, roues, troncs, cheminées…
  const neon = new THREE.MeshBasicMaterial({ color: 0xfff4d6 }); neon.userData.desc = "neon";
  const horseList = [];
  if(!cached&&MAP.id==="apocalypse")bakeDistrict(MAP.decor,unitFaces(),lookOf,addStatic);
  for (const d of MAP.decor || []) {
    if (d.type === "horse") { horseList.push(d); continue; }
    if (d.type === "carousel") { (scene.userData.carousels ||= []).push(d); continue; } // tapis à bagages : construit et animé plus bas
    if (cached) continue; // géométrie déjà dans le cache disque
    if (MAP.id==="apocalypse"&&d.min&&d.look==="ruin") continue; // panneaux assemblés directement
    const m = d.look === "sign" ? signs.material : d.look === "light" && !d.color ? neon : d.look === "light" ? lookMat("neonSign", d.color) : !d.look ? neon : lookOf(d.look, d.color);
    let g;
    if(d.look==="ruinSigns"){
      const [x,y,z]=d.min,[a,b,c]=d.max;
      g=new THREE.PlaneGeometry(a-x,b-y);
      g.translate((a+x)/2,(b+y)/2,(c+z)/2);
      const uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setY(i,1-(d.plate+.95-uv.getY(i)*.9)/SIGN_ROWS);
    }
    else if (d.type === "cyl") {
      if (d.axis) { g = new THREE.CylinderGeometry(d.r, d.r, d.len || 1, d.seg || 10); if (d.axis === "x") g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); g.translate(d.x, d.y ?? d.r, d.z); } // couché
      else { g = new THREE.CylinderGeometry(d.r2 ?? d.r, d.r, d.y1 - d.y0, d.seg || 10); g.translate(d.x, (d.y0 + d.y1) / 2, d.z); }
    }
    else if (d.type === "cone" && d.axis) { g = new THREE.ConeGeometry(d.r, d.len || 1, d.seg || 8); g.rotateZ(d.axis === "-x" ? Math.PI / 2 : -Math.PI / 2); g.translate(d.x + (d.axis === "-x" ? -1 : 1) * (d.len || 1) / 2 * 0, d.y ?? d.y0, d.z); } // couché (pointe vers ±x)
    else if (d.type === "cone") { g = new THREE.ConeGeometry(d.r, d.y1 - d.y0, d.seg || 8); g.translate(d.x, (d.y0 + d.y1) / 2, d.z); }
    else if (d.type === "img") { // image plate : w × h mètres, posée au mur (ry) ou au sol (flat)
      const t = PL.TUILES[d.img] || PL.TUILES.uni; g = new THREE.PlaneGeometry(d.w, d.h); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (t.x + (d.miroir ? 1 - uv.getX(i) : uv.getX(i)) * t.w) / PL.L, 1 - (t.y + (1 - uv.getY(i)) * t.h) / PL.H);
      if (d.flat) g.rotateX(-Math.PI / 2); if (d.ry) g.rotateY(d.ry); g.translate(d.x, d.y, d.z); noShadow.add(real(m));
    }
    else if (d.type === "sphere") { g = d.detail===1&&MAP.id==="apocalypse"?new THREE.SphereGeometry(d.r,8,6):roundVolume(d.r,d.detail??1); if (d.sy || d.sx || d.sz) g.scale(d.sx || 1, d.sy || 1, d.sz || 1); g.translate(d.x, d.y, d.z); }
    else { g = new THREE.BoxGeometry(d.max[0] - d.min[0], d.max[1] - d.min[1], d.max[2] - d.min[2]); g.translate((d.min[0] + d.max[0]) / 2, (d.min[1] + d.max[1]) / 2, (d.min[2] + d.max[2]) / 2); }
    if(d.look==="sign")signs.fit(g,d);
    if(d.rotX){const c=new THREE.Vector3();g.computeBoundingBox();g.boundingBox.getCenter(c);g.translate(0,-c.y,-c.z);g.rotateX(d.rotX);g.translate(0,c.y,c.z);}
    if(d.rotZ){const c=new THREE.Vector3();g.computeBoundingBox();g.boundingBox.getCenter(c);g.translate(-c.x,-c.y,0);g.rotateZ(d.rotZ);g.translate(c.x,c.y,0);}
    if (d.rotY) { const c = new THREE.Vector3(); g.computeBoundingBox(); g.boundingBox.getCenter(c); g.translate(-c.x, 0, -c.z); g.rotateY(d.rotY); g.translate(c.x, 0, c.z); }
    g.computeBoundingBox(); const bs = g.boundingBox.getSize(new THREE.Vector3());
    addStatic(g, m, bs.x * bs.y * bs.z < 0.15 && Math.max(bs.x, bs.y, bs.z) < 1.2); // petit objet : pas d'ombre
    if (real(m) === neon || real(m).isMeshBasicMaterial) noShadow.add(real(m));
  }
  performance.mark("w:decor");
  // lumières d'ambiance (souterrain, intérieurs) : peu nombreuses, jamais ajoutées/retirées en jeu
  const lamps = MAP.lights || ((MAP.holes || []).length ? [{ x: 0, y: -1.2, z: 0, i: 40, d: 45, c: "ffe2b0" }] : []);
  const lampLights = []; // gardées pour les interrupteurs (une zone sans courant éteint ses lampes)
  for (const L of lamps.slice(0, 4)) { const pl = new THREE.PointLight(parseInt(L.c || "ffe2b0", 16), L.i, L.d, 1.0); pl.position.set(L.x, L.y, L.z); scene.add(pl); lampLights.push({ light: pl, base: L.i }); }

  // Caisses en bois (destructibles)
  const wood = MAP.crates?.length ? new THREE.MeshStandardMaterial({ roughness:.83, map:memoTex("crate",()=>canvasTex(256,256,(g,w,h)=>{
    crateFace(g,w,h,seeded(708));speckle(g,w,h,4200,.17);
  })) }) : null;
  for (const c of MAP.crates || []) props.set(c.id, { type: "crate", collider: propBox(c.x, c.lvl * 1.1, c.z, 1.1, 1.1, 1.1, wood, "wood"), mat: wood });

  // Barrières béton (destructibles)
  const jersey = MAP.barriers?.length ? concreteMaterial() : null;
  for (const b of MAP.barriers || [])
    props.set(b.id, { type: "barrier", collider: propBox(b.x, b.y || 0, b.z, b.alongX ? 3.6 : 0.7, 0.9, b.alongX ? 0.7 : 3.6, jersey, "concrete"), mat: jersey });

  // Bidons d'essence : explosent quand on les frappe ou qu'on leur tire dessus
  if(MAP.barrels?.length){
  const bm = barrelMaterials(), barrelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.92, 20);
  // Les deux fonds sont contigus et partagent la même matière.
  const bottom = barrelGeo.groups.pop();
  barrelGeo.groups[1].count += bottom.count;
  const barrelMats = [bm.side, bm.cap];
  for (const g of MAP.barrels || []) {
    const col = propBox(g.x, g.y || 0, g.z, 0.6, 0.92, 0.6, barrelMats, "metal", barrelGeo, Math.random() * Math.PI);
    props.set(g.id, { type: "barrel", collider: col, mat: bm.side });
  }
  }
  // Portes des bâtiments : panneau en bois sur une charnière (bord de l'ouverture), qui pivote vers l'intérieur.
  // Ouverte, sa collision est désactivée (passage libre pour les joueurs, les balles et les explosions).
  const doors = new Map(); let doorTick = null; // animation des portes (ajoutée aux mises à jour du monde plus bas)
  if ((MAP.doors || []).length) {
    const doorMat = new THREE.MeshStandardMaterial({ roughness: 0.72, map: memoTex("door", () => canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = "#6e4a2c"; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) { g.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.1})`; g.fillRect(x, 0, 2, h); }
      speckle(g, w, h, 2500, 0.18);
      g.strokeStyle = "#4a3018"; g.lineWidth = 7; g.strokeRect(14, 14, w - 28, h * 0.42); g.strokeRect(14, h * 0.5, w - 28, h * 0.44); // deux panneaux moulurés
    })) });
    const knobMat = new THREE.MeshStandardMaterial({ color: 0xc9b06a, metalness: 0.85, roughness: 0.3 }), panelGeo = new THREE.BoxGeometry(1, 1, 1), knobGeo = new THREE.SphereGeometry(0.045, 10, 8);
    // tous les panneaux en un dessin, toutes les poignées en un autre (Ville : 31 portes, 93 dessins avant)
    const N = MAP.doors.length, panels = new THREE.InstancedMesh(panelGeo, doorMat, N), knobs = new THREE.InstancedMesh(knobGeo, knobMat, N * 2), mP = new THREE.Matrix4(), mL = new THREE.Matrix4();
    panels.castShadow = panels.receiveShadow = true;
    const place = D => {
      const { pw, ph, i, pivot } = D; pivot.rotation.y = D.base + D.a; pivot.updateMatrix(); mP.copy(pivot.matrix);
      panels.setMatrixAt(i, mL.makeScale(pw, ph, 0.06).setPosition(pw / 2, ph / 2, 0).premultiply(mP));
      for (const s of [0, 1]) knobs.setMatrixAt(i * 2 + s, mL.makeTranslation(pw - 0.12, 1.0, s ? 0.06 : -0.06).premultiply(mP));
      panels.instanceMatrix.needsUpdate = knobs.instanceMatrix.needsUpdate = true;
    };
    for (const d of MAP.doors) {
      const pw = d.w - 0.06, ph = d.h - 0.04, base = d.ax === "x" ? 0 : -Math.PI / 2, openA = (d.ax === "x" ? -d.inn : d.inn) * 1.72;
      const pivot = new THREE.Group(); pivot.position.set(d.ax === "x" ? d.x - d.w / 2 + 0.03 : d.x, (d.y || 0) + 0.02, d.ax === "x" ? d.z : d.z - d.w / 2 + 0.03); pivot.rotation.y = base;
      const col = collider(d.x, d.y || 0, d.z, d.ax === "x" ? d.w : 0.12, d.h, d.ax === "x" ? 0.12 : d.w, "wood", false); col.id = d.id; col.door = true;
      const D = { d, pivot, col, base, openA, a: 0, target: 0, pw, ph, i: doors.size, place }; doors.set(d.id, D); place(D);
    }
    for (const m of [panels, knobs]) { m.petit = true; m.matrixAutoUpdate = false; m.computeBoundingSphere(); m.boundingSphere.radius += 2; scene.add(m); } // marge : une porte ouverte reste dans la sphère
    doorTick = dt => { let moved = false; for (const D of doors.values()) { if (D.a === D.target) continue; const sp = D.kick ? 9 : 4.2, step = Math.sign(D.target - D.a) * Math.min(Math.abs(D.target - D.a), dt * sp); D.a += step; if (Math.abs(D.target - D.a) < 0.002) { D.a = D.target; D.kick = false; } D.place(D); moved = true; } if (moved) sun.shadow.staticDirty = true; };
  }
  // Ascenseurs (cabine mobile, portes palières) : voir lifts.js
  const lifts = buildLifts(scene, MAP, collider);
  // Interrupteurs : zones électriques et tableaux (voir power.js)
  const power = buildPower(scene, MAP, lampLights);
  /** Ouvre / ferme une porte (instant : sans animation, à l'arrivée dans la partie). */
  const setDoor = (id, open, instant = false, kick = false) => { const D = doors.get(id); if (!D) return; D.target = open ? D.openA : 0; D.kick = kick; D.col.disabled = open; if (instant) { D.a = D.target; D.place(D); sun.shadow.staticDirty = true; } };
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const grp of groups.values()) {
    const im = new THREE.InstancedMesh(grp.geo, grp.material, grp.list.length);
    grp.list.forEach((it, i) => { im.setMatrixAt(i, it.matrix); it.col.inst = { im, i, matrix: it.matrix }; it.col.mesh = im; });
    im.petit = im.castShadow = im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); scene.add(im); solids.push(im);
  }

  // Décor hors-carte (sans collision, fusionné) : toujours AU-DELÀ des murs, jamais à l'intérieur
  const shed = new THREE.MeshStandardMaterial({ color: 0x6d7278, roughness: 0.85, metalness: 0.15 }); shed.userData.desc = "shed";
  const rnd = seeded(MAP.id ? [...MAP.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) : 7), outside = TH.outside || "warehouses"; // mode performance : rien hors carte
  const ring = (n, fn) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd() * 0.2; fn(a, Math.cos(a), Math.sin(a)); } };
  const edge = (cx, cz) => Math.max(Math.abs(cx), Math.abs(cz)); // distance au bord (carte carrée)
  extra(() => {
  const far = into = new Map();
  if (outside === "warehouses" || outside === "city") {
    const city=outside==="city";
    const skyline=new THREE.MeshLambertMaterial({map:memoTex(city?"tours":"hangars",()=>canvasTex(256,256,
      (g,w,h)=>highrise(g,w,h,seeded(1066),!city)))});
    ring(outside === "city" ? 22 : 14, (a, ca, sa) => {
      const w = 18 + rnd() * 24, dpt = 14 + rnd() * 16, h = outside === "city" ? 12 + rnd() * (38 + 23*Math.cos(3*a)) : 8 + rnd() * 15;
      const r = Math.hypot(w, dpt) / 2, d = HALF + 8 + r + rnd() * 40;
      const geo = new THREE.BoxGeometry(w, h, dpt); geo.rotateY(-a); geo.translate(ca * d, h / 2, sa * d); addStatic(geo, skyline);
      const top=new THREE.BoxGeometry(w*.57,1.67,dpt*.58);
      top.rotateY(-a).translate(ca*d,h+.81,sa*d);addStatic(top,skyline);
    });
  }
  if (outside === "trees" || outside === "hills") {
    const leaves = TH.snow ? lookMat("leavesDark", "c8d8d4") : lookMat("leavesDark"), bark = lookMat("bark");
    for (let i = 0; i < 160; i++) {
      const a = rnd() * Math.PI * 2, d = HALF + 4 + rnd() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (edge(x, z) < HALF + 3) continue;
      const h = 7 + rnd() * 9, cone = new THREE.ConeGeometry(1.8 + rnd() * 1.6, h * 0.8, 7); cone.translate(x, h * 0.6, z); addStatic(cone, leaves);
      const tr = new THREE.CylinderGeometry(0.2, 0.3, h * 0.3, 6); tr.translate(x, h * 0.15, z); addStatic(tr, bark);
    }
    if (outside === "hills") ring(9, (a, ca, sa) => { const r = 30 + rnd() * 25, d = HALF + r * 0.6 + 25; const g = new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.26+.17*Math.abs(sa), 1); g.translate(ca * d, -2, sa * d); addStatic(g, TH.snow ? lookMat("snow") : lookMat("grass")); });
  }
  if (outside === "junk") { // casse : montagnes de ferraille au loin, puis les ruines d'une ville qui brûle
    const rustA = lookMat("metalSheet", "6a3a22"), rustB = lookMat("metalSheet", "4a3a30"), ruin = new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.95 }); ruin.userData.desc = "ruin";
    ring(14, (a, ca, sa) => { const r = 14 + rnd() * 16, d = HALF + r * 0.55 + 6; const g = new THREE.SphereGeometry(r, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.45 + rnd() * 0.35, 1); g.translate(ca * d, -1, sa * d); addStatic(g, rnd() < 0.5 ? rustA : rustB); });
    ring(26, (a, ca, sa) => { const w = 10 + rnd() * 18, h = 12 + rnd() * 34, d = HALF + 70 + rnd() * 50; const geo = new THREE.BoxGeometry(w, h, w * 0.8); geo.rotateY(-a); geo.translate(ca * d, h / 2 - 2, sa * d); addStatic(geo, ruin); });
  }
  if (outside === "moon") { // Lune : collines grises et grands cratères au loin
    const rk = lookMat("rock", "e6e6ee"), rk2 = lookMat("rock", "c8c8d2");
    ring(12, (a, ca, sa) => { const r = 28 + rnd() * 30, d = HALF + r * 0.55 + 20; const g = new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.22 + rnd() * 0.18, 1); g.translate(ca * d, -1.5, sa * d); addStatic(g, rnd() < 0.5 ? rk : rk2); });
    ring(8, (a, ca, sa) => { const r = 14 + rnd() * 10, d = HALF + 70 + rnd() * 40, g = new THREE.TorusGeometry(r, 3 + rnd() * 2, 6, 24); g.rotateX(Math.PI / 2); g.scale(1, 0.35, 1); g.translate(ca * d, 0, sa * d); addStatic(g, rk2); });
  }
  if(outside==="lagoon"){
    const water=lookMat("water","29b5c7");
    const sheet=new THREE.BoxGeometry(540,.12,540); sheet.translate(0,-.18,0); addStatic(sheet,water);
    ring(10,(a,x,z)=>{const r=8+12*rnd(),d=100+55*rnd(),g=new THREE.IcosahedronGeometry(r,1);g.scale(1,.45,1);g.translate(x*d,-1,z*d);addStatic(g,lookMat("grass"));});
  }
  if (outside === "sea") { // plateforme : la mer jusqu'à l'horizon, d'autres plateformes au loin (leurs torchères : theme.flares)
    ring(7, (a, ca, sa) => { const d = HALF + 90 + rnd() * 110, x = ca * d, z = sa * d, w = 16 + rnd() * 14, h = 18 + rnd() * 14;
      for (const [dx, dz] of [[-w / 3, -w / 3], [w / 3, -w / 3], [-w / 3, w / 3], [w / 3, w / 3]]) { const g = new THREE.CylinderGeometry(1.2, 1.4, h * 0.45, 8); g.translate(x + dx, h * 0.22 - 2, z + dz); addStatic(g, shed); }
      const deck = new THREE.BoxGeometry(w, h * 0.35, w * 0.8); deck.rotateY(-a); deck.translate(x, h * 0.62, z); addStatic(deck, shed);
      const tower = new THREE.BoxGeometry(3, h * 0.9, 3); tower.translate(x + w / 4, h * 0.8 + h * 0.45, z); addStatic(tower, shed); });
  }
  if (outside === "canal") { // péniche : deux berges, peupliers, maisons d'éclusier et un pont au loin
    const herbe = lookMat("grass"), quai = lookMat("plaster", "b9ad98"), tronc = lookMat("wood", "6b5138"), feuille = new THREE.MeshLambertMaterial({ color: 0x5f8a3e }), feuille2 = new THREE.MeshLambertMaterial({ color: 0x86a04a }), toit = lookMat("roof", "a8563e"), murs = [lookMat("plaster", "f0dcc0"), lookMat("plaster", "e6b8a0"), lookMat("plaster", "d8dcc8")], boite = (x, y, z, w, h, d, m) => { const q = new THREE.BoxGeometry(w, h, d); q.translate(x, y + h / 2, z); addStatic(q, m); };
    for (const s of [-1, 1]) {
      boite(0, -2, s * 27, 520, 3.1, 2, quai); boite(0, -2, s * 128, 520, 3.3, 200, herbe);
      for (let i = 0; i < 44; i++) { const x = -230 + i * 10.7 + rnd() * 3, z = s * (33 + rnd() * 5), h = 9 + rnd() * 6, t = new THREE.CylinderGeometry(.22, .34, 4, 6), f = new THREE.SphereGeometry(1, 8, 7); t.translate(x, 3, z); addStatic(t, tronc); f.scale(1.5 + rnd() * .6, h / 2, 1.5 + rnd() * .6); f.translate(x, 3.4 + h / 2, z); addStatic(f, rnd() < .6 ? feuille : feuille2); }
      for (let i = 0; i < 9; i++) { const x = -190 + i * 46 + rnd() * 14, z = s * (48 + rnd() * 16), w = 9 + rnd() * 5, h = 5 + rnd() * 3; boite(x, 1.2, z, w, h, 8, murs[i % 3]); const r = new THREE.CylinderGeometry(.01, 5.6, 3.4, 4, 1); r.rotateY(Math.PI / 4); r.scale(w / 7.6, 1, 1.1); r.translate(x, 1.2 + h + 1.7, z); addStatic(r, toit); }
      for (let i = 0; i < 7; i++) { const g = new THREE.SphereGeometry(40 + rnd() * 25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1.5, .3, 1); g.translate(-240 + i * 80, -1, s * (170 + rnd() * 40)); addStatic(g, herbe); }
    }
    for (const x of [-120, 140]) { boite(x, 8.5, 0, 7, 1.6, 64, quai); for (const s of [-1, 0, 1]) boite(x, -2, s * 13, 5, 10.6, 2.4, quai); for (const s of [-1, 1]) boite(x + s * 3.2, 10.1, 0, .5, 1, 64, quai); }
  }
  if (outside === "plant") { // centrale : tours de refroidissement et pylônes au loin
    for (const [x, z, r] of [[-HALF - 45, -20, 16], [-HALF - 50, 25, 14], [HALF + 50, -35, 17]]) {
      const g = new THREE.CylinderGeometry(r * 0.72, r, 42, 24, 1, true); g.translate(x, 21, z); addStatic(g, lookMat("paint", "c9c6bf"));
    }
    ring(16, (a, ca, sa) => { const d = HALF + 20 + rnd() * 30, w = 16 + rnd() * 18, h = 8 + rnd() * 10; const geo = new THREE.BoxGeometry(w, h, w * 0.7); geo.rotateY(-a); geo.translate(ca * (d + w * 0.5), h / 2, sa * (d + w * 0.5)); addStatic(geo, shed); });
  }
  into = buckets;
  return { objs: [...far].map(([m, geos]) => {
    const g = compactSurface(mergeStatic(geos)), o = new THREE.Mesh(g, m); for (const x of geos) if (x !== g) x.dispose();
    o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.staticShadow = o.decorFixe = true; if (outside === "canal") { o.dehors = true; o.castShadow = false; } scene.add(o); return o;
  }) };
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.7, roughness: 0.4 }); poleMat.userData.desc = "pole";
  if (!TH.noPoles) for (const [x, z] of [[-28, -28], [28, -28], [-28, 28], [28, 28]]) { const g = new THREE.CylinderGeometry(0.1, 0.14, 9, 8); g.translate(x, 4.5, z); addStatic(g, poleMat); g.dispose(); }

  performance.mark("w:props");
  // Décor relu du disque : on recrée les meshes fusionnés tels quels (matières retrouvées par leur nom)
  const resolveMat = d => { if (!d) return null; const [k, ...r] = d.split(":"), v = r.join(":");
    if (k === "base") return baseMat(v); if (k === "looks") return looks[v]; if (k === "wall") return wallMat; if (k === "neon") return neon; if (k === "shed") return shed; if (k === "pole") return poleMat;
    if (k === "cont") { const [hex, part] = v.split(":"); return real(containerMaterials(Number(hex))[part]); }  return null; };
  let cacheOk = !!cached;
  if (cached) for (const e of cached.meshes) {
    const mat = resolveMat(e.desc); if (!mat) { cacheOk = false; continue; }
    const g = new THREE.BufferGeometry(); for (const [name, [size, arr, normalized]] of Object.entries(e.attrs)) g.setAttribute(name, new THREE.BufferAttribute(arr, size, normalized));
    if (e.index) g.setIndex(new THREE.BufferAttribute(e.index, 1));
    const m = new THREE.Mesh(g, mat);
    if(e.sectors)trimDistrict(m,e.sectors);
    m.castShadow = e.cast; m.receiveShadow = e.recv; m.matrixAutoUpdate = false; m.decorFixe = true; scene.add(m); if (e.solid) solids.push(m);
  }
  if (cached && !cacheOk) opts.onBadCache?.();
  if (cached) cached.meshes = null; // les tableaux ne tiennent plus que par leurs formes : libérés quand le décor est réuni
  const record = !cached && opts.cacheKey ? [] : null;
  // Fusion : un mesh par matériau (les boîtes écrites directement d'abord, puis les autres formes du même matériau)
  for (const [m, B] of fastBuckets) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(B.p.array.slice(), 3)); g.setAttribute("normal", new THREE.BufferAttribute(B.n.array.slice(), 3)); g.setAttribute("uv", new THREE.BufferAttribute(B.u.array.slice(), 2));
    if (B.c) g.setAttribute("color", new THREE.BufferAttribute(B.c.array.slice(), 3));
    indexQuads(g);
    if (!buckets.has(m)) buckets.set(m, []); buckets.get(m).unshift(g);
  }
  for (const [key, geos] of buckets) {
    const small = !!key.small, mat = small ? key.small : key;
    const merged = compactSurface(mergeStatic(geos));
    const m = new THREE.Mesh(merged, mat); m.castShadow = !small; m.receiveShadow = true; m.matrixAutoUpdate = false; m.decorFixe = true; scene.add(m);
    const solid = mat !== shed && mat !== poleMat && mat !== neon && !passMats.has(mat) && !(mat.transparent && mat.opacity < 0.5); if (solid) solids.push(m);
    if (noShadow.has(mat)) m.castShadow = m.receiveShadow = false;
    if (record) { if (!mat.userData.desc) record.bad = true; record.push({ desc: mat.userData.desc, cast: m.castShadow, recv: m.receiveShadow, solid, index: merged.index?.array, attrs: Object.fromEntries(Object.entries(merged.attributes).map(([n, a]) => [n,[a.itemSize,a.array,a.normalized]])) }); }
    if(merged.index?.count>=30000){
      const sectors=trimDistrict(m);
      if(sectors&&record)record[record.length-1].sectors=sectors;
    }
    geos.forEach(g => g !== merged && g.dispose());
  }
  buckets.clear(); fastBuckets.clear();

  for (const [m, B] of brk) { // murs cassables : un mesh par matériau (sommets modifiables)
    const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(B.p.array.slice(), 3); pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", pos); g.setAttribute("normal", new THREE.BufferAttribute(B.n.array.slice(), 3)); g.setAttribute("uv", new THREE.BufferAttribute(B.u.array.slice(), 2));
    if (B.c) g.setAttribute("color", new THREE.BufferAttribute(B.c.array.slice(), 3));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.petit = mesh.dynamicGeometry = true; scene.add(mesh); solids.push(mesh);
    const orig = pos.array.slice(); for (const it of B.items) { it.pos = pos; it.orig = orig; }
  }
  performance.mark("w:merge");
  if (record && !record.bad && record.length) opts.onRecord?.({ meshes: record });
  /** Active / désactive un objet destructible (mesh + collision). */
  const setProp = (id, alive) => {
    const p = props.get(id); if (!p || p.collider.disabled === !alive) return;
    sun.shadow.staticDirty = true; // ombres du décor à refaire (objet détruit ou réparé)
    p.collider.disabled = !alive;
    if (p.brk) { // mur cassable : sommets ramenés en un point (cassé) ou recopiés (remis en place)
      const it = p.brk, a = it.pos.array, s = it.start * 3, e = s + it.count * 3; if (it.dead === !alive) return; it.dead = !alive;
      if (alive) a.set(it.orig.subarray(s, e), s); else { const x = it.orig[s], y = it.orig[s + 1], z = it.orig[s + 2]; for (let k = s; k < e; k += 3) { a[k] = x; a[k + 1] = y; a[k + 2] = z; } }
      it.pos.addUpdateRange(s, e - s); it.pos.needsUpdate = true; return;
    }
    const { im, i, matrix } = p.collider.inst; im.setMatrixAt(i, alive ? matrix : zero); im.instanceMatrix.addUpdateRange(i * 16, 16); im.instanceMatrix.needsUpdate = true;
  };

  // Grille spatiale (cases de 8 m) : on ne teste que les boîtes proches
  const CELL = 8, grid = new Map(); let stamp = 0;
  const cellKey = (i, j) => i * 100003 + j;
  for (const c of borders.length ? colliders.concat(borders) : colliders) {
    for (let i = Math.floor(c.min.x / CELL); i <= Math.floor(c.max.x / CELL); i++) for (let j = Math.floor(c.min.z / CELL); j <= Math.floor(c.max.z / CELL); j++) {
      const k = cellKey(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c);
    }
  }
  const qOut = [];
  /** Boîtes dont la case touche le rectangle (x0,z0)-(x1,z1). Le tableau renvoyé est réutilisé : à copier si on le garde. */
  const dynamic = []; // collisions mobiles (chariot élévateur, conteneur porté) : testées en plus de la grille
  const query = (x0, z0, x1, z1) => {
    stamp++; qOut.length = 0;
    const i0 = Math.floor(Math.min(x0, x1) / CELL), i1 = Math.floor(Math.max(x0, x1) / CELL), j0 = Math.floor(Math.min(z0, z1) / CELL), j1 = Math.floor(Math.max(z0, z1) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = grid.get(cellKey(i, j)); if (l) for (const c of l) if (c._q !== stamp) { c._q = stamp; qOut.push(c); } }
    for (const c of dynamic) if (c.max.x >= Math.min(x0, x1) && c.min.x <= Math.max(x0, x1) && c.max.z >= Math.min(z0, z1) && c.min.z <= Math.max(z0, z1)) qOut.push(c);
    return qOut;
  };
  // Rayon contre les boîtes de collision (bien plus rapide que de tester chaque triangle des décors fusionnés)
  const raycast = (o, d, far, out = null, sight = false) => {
    let best = far;
    const ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z, fx = Math.abs(dx) < 1e-9, fy = Math.abs(dy) < 1e-9, fz = Math.abs(dz) < 1e-9;
    const list = far < 400 ? query(o.x, o.z, o.x + d.x * far, o.z + d.z * far) : colliders;
    for (const c of list) {
      if (c.disabled || c.pass || (sight && c.plein===false)) continue;
      let t0 = 0, t1 = best;
      const mn = c.min, mx = c.max;
      // les trois axes à la suite, sans tableau ni clé : ce rayon part plusieurs fois par image
      if (fx) { if (ox < mn.x || ox > mx.x) continue; }
      else { let a = (mn.x - ox) / dx, b = (mx.x - ox) / dx; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
      if (fy) { if (oy < mn.y || oy > mx.y) continue; }
      else { let a = (mn.y - oy) / dy, b = (mx.y - oy) / dy; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
      if (fz) { if (oz < mn.z || oz > mx.z) continue; }
      else { let a = (mn.z - oz) / dz, b = (mx.z - oz) / dz; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
      if (t0 > 1e-4 && t0 < best) { best = t0; if (out) { out.c = c; } }
    }
    if (out && best < far) { // normale de la face touchée
      const p = { x: o.x + d.x * best, y: o.y + d.y * best, z: o.z + d.z * best }, c = out.c;
      let bestAx = "y", bd = Infinity, sg = 1;
      for (const ax of ["x", "y", "z"]) for (const [v, s] of [[c.min[ax], -1], [c.max[ax], 1]]) { const dd = Math.abs(p[ax] - v); if (dd < bd) { bd = dd; bestAx = ax; sg = s; } }
      out.n = { x: 0, y: 0, z: 0 }; out.n[bestAx] = sg; out.t = best;
    }
    return best < far ? best : null;
  };
  const holes = MAP.holes || [];
  const inHole = (x, z) => holes.some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3]);
  // échelles : barreaux et montants (décor) ; la montée est gérée par le jeu
  const ladderMat = baseMat("metalSheet"), ladders = MAP.ladders || [], ladderGeos = [];
  for (const L of ladders) {
    const ax = Math.abs(L.nx) > 0.5, w = 0.25, h = L.y1 - L.y0, ox = L.x + L.nx * 0.06, oz = L.z + L.nz * 0.06;
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(ax ? 0.05 : 0.05, h, ax ? 0.05 : 0.05); g.translate(ox + (ax ? 0 : s * w), L.y0 + h / 2, oz + (ax ? s * w : 0)); addLadder(g); }
    for (let y = L.y0 + 0.3; y < L.y1; y += 0.3) { const g = new THREE.BoxGeometry(ax ? 0.04 : w * 2, 0.035, ax ? w * 2 : 0.04); g.translate(ox, y, oz); addLadder(g); }
  }
  if (ladderGeos.length) { const m = new THREE.Mesh(mergeGeometries(ladderGeos, false), ladderMat); m.castShadow = true; m.matrixAutoUpdate = false; scene.add(m); } // un seul appel de dessin
  function addLadder(g) { const ng = g.toNonIndexed(); g.dispose(); const n = ng.attributes.position.count; ng.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.55), 3)); ladderGeos.push(ng); }
  const updaters = [], hooks = {};
  if((MAP.baseId||MAP.id)==="cascades"){
    const flow=baseMat("silkFall").map;
    updaters.push(dt=>{if(!bare)flow.offset.y=(flow.offset.y+dt*.78)%1;});
  }
  if(MAP.smog?.length){
    const weather=ashfall(scene,MAP);
    updaters.push(dt=>weather(dt,liteNow,bare));
  }
  if (doorTick) updaters.push(doorTick);
  // Chevaux : silhouette réaliste (formes lissées) en 3 morceaux animés : corps qui respire, cou + tête qui broutent, queue qui fouette
  const chevaux = horseList.map(d => buildHorse(d, lite)), troupe = chevaux.length && AnimauxLot.ok(renderer) ? new AnimauxLot(scene, chevaux) : null; // un seul envoi pour tous
  for (const h of chevaux) { if (!troupe) scene.add(h.root); updaters.push(h.update); }
  if (troupe) updaters.push(() => troupe.range());
  for (const d of scene.userData.carousels || []) { const c = buildCarousel(d); scene.add(c.root); updaters.push(c.update); }
  // Pluie : traits qui tombent autour de la caméra (un seul appel de dessin, positions recyclées)
  // hauteur du plus haut toit / objet par case d'1 m : la pluie et la neige s'arrêtent dessus (avant : elles traversaient les bâtiments)
  let roofAt = () => -Infinity;
  // effets avancés : soleil (ombres de contact, rayons), sol mouillé sous la pluie (carte des toits : sec à l'abri)
  const fx = scene.userData.fx = { sun, sky: { uniforms: u, cycle: !!TH.cycle }, decharge: MAP.id === "decharge", wet: TH.rain ? (TH.rain === "heavy" ? 1 : 0.7) : 0, rays: !TH.rain && !TH.skyColor };
  // nuit et orage : lampadaires allumés. Têtes plus lumineuses (le halo des effets avancés les fait briller) et flaque
  // de lumière au sol sous chacun (dégradé additif, pas de vraie lumière : gratuit, un seul appel de dessin)
  const fc = scene.fog.color, dark = 0.2126 * fc.r + 0.7152 * fc.g + 0.0722 * fc.b < 0.2;
  baseMat("light").color.setScalar(dark ? 3.2 : 1);
  const heads = dark && MAP.mode !== "heist" ? (MAP.decor || []).filter(d => d.look === "light" && d.max?.[1] > 2.5 && d.min) : [];
  if (heads.length) {
    const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc98a, map: baseMat("glowPool").map, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), heads.length);
    const m4 = new THREE.Matrix4();
    heads.forEach((d, i) => pool.setMatrixAt(i, m4.makeTranslation((d.min[0] + d.max[0]) / 2, 0.04, (d.min[2] + d.max[2]) / 2)));
    pool.renderOrder = 1; pool.frustumCulled = false; scene.add(pool); deco(pool);
  }
  if (TH.rain || TH.snow) {
    const HF = Math.ceil(MAP.half || 60) + 4, W = HF * 2, top = new Float32Array(W * W).fill(-Infinity);
    for (const c of colliders) { if (c.max.y - c.min.y < 0.05 && c.max.y < 0.3) continue;
      const x0 = Math.max(0, Math.floor(c.min.x + HF)), x1 = Math.min(W - 1, Math.floor(c.max.x + HF - 1e-3)), z0 = Math.max(0, Math.floor(c.min.z + HF)), z1 = Math.min(W - 1, Math.floor(c.max.z + HF - 1e-3));
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * W + z; if (c.max.y > top[k]) top[k] = c.max.y; } }
    roofAt = (x, z) => { const ix = Math.floor(x + HF), iz = Math.floor(z + HF); return ix < 0 || iz < 0 || ix >= W || iz >= W ? -Infinity : top[ix * W + iz]; };
    if (TH.rain) {
      const roof = new THREE.DataTexture(top.map(v => Math.max(v, -1000)), W, W, THREE.RedFormat, THREE.FloatType);
      roof.minFilter = roof.magFilter = THREE.NearestFilter; roof.needsUpdate = true;
      Object.assign(fx, { roof, roofHalf: HF, roofSize: W });
    }
  }
  // Les précipitations restent calculées contre les toits. Plafonner les
  // transferts de sommets par seconde sur les machines à très haut FPS.
  const weather = fn => {
    let elapsed = 0;
    return (dt, cam) => {
      if (bare) return;
      elapsed += dt;
      if (elapsed < 1 / 120) return;
      fn(elapsed, cam); elapsed = 0;
    };
  };
  if (TH.rain) updaters.push(pluie(scene, { lite, forte: TH.rain === "heavy", fx, deco, cachee: () => bare }));
  if (TH.snow) { // flocons : points blancs qui tombent lentement en dérivant (un seul appel de dessin)
    const N = lite ? 900 : 2200, R = 24, H = 16, pos = new Float32Array(N * 3), seeds = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { seeds[i * 4] = (Math.random() * 2 - 1) * R; seeds[i * 4 + 1] = Math.random() * H; seeds[i * 4 + 2] = (Math.random() * 2 - 1) * R; seeds[i * 4 + 3] = Math.random() * 6; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.9, depthWrite: false }));
    pts.frustumCulled = false; scene.add(pts); deco(pts); let t = 0;
    updaters.push(weather((dt, cam) => { t += dt; for (let i = 0; i < N; i++) { const ph = seeds[i * 4 + 3], y = ((seeds[i * 4 + 1] - t * 1.3) % H + H) % H;
      const fx = cam.x + seeds[i * 4] + Math.sin(t * 0.8 + ph) * 0.6, fz = cam.z + seeds[i * 4 + 2] + Math.cos(t * 0.6 + ph) * 0.6, fy = cam.y - 4 + y;
      pos[i * 3] = fx; pos[i * 3 + 1] = fy < roofAt(fx, fz) ? -9999 : fy; pos[i * 3 + 2] = fz; }
      geo.attributes.position.needsUpdate = true; }));
  }
  if (TH.lightning) { // orage : éclairs (trait visible au loin, la lumière ambiante s'emballe un instant) ; « red » = ciel en feu de la Décharge
    const hemiL = scene.children.find(o => o.isHemisphereLight), base = hemiL?.intensity || 1, red = TH.lightning === "red", baseCol = hemiL?.color.clone(); let next = 4 + Math.random() * 6, fl = 0; const bolts = storm(scene, red ? 0xff9a6a : 0xdfe8ff);
    // point d'impact : à 50-90 m du joueur (au-delà, le brouillard de l'orage coupe la vue), de préférence hors de la carte
    const spot = cam => { let best = null; for (let i = 0; i < 8; i++) { const a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 40, p = new THREE.Vector3(cam.x + Math.cos(a) * d, 0, cam.z + Math.sin(a) * d); best = p; if (Math.max(Math.abs(p.x), Math.abs(p.z)) > HALF + 4) break; } return best; };
    updaters.push((dt, cam) => { next -= dt; if (next <= 0) { fl = 0.35; next = (red ? 8 : 5) + Math.random() * 9;
        if (cam && Math.random() < 0.65) { const at = spot(cam); bolts.strike(at); hooks.strike?.(at); }
        else hooks.strike?.(null); } // éclair caché dans les nuages : tonnerre lointain
      bolts.update(dt); if (fl > 0) { fl -= dt; const on = fl > 0.25 || (fl > 0.1 && fl < 0.17); if (hemiL) { hemiL.intensity = base * (on ? (red ? 3 : 4) : 1); if (red) hemiL.color.setHex(on ? 0xff7a5a : baseCol.getHex()); } } else if (hemiL) { hemiL.intensity = base; if (red) hemiL.color.copy(baseCol); } });
  }
  if (TH.ash) extra(() => {
    // Décharge. Les 1 540 particules conservent leur position de départ en
    // mémoire vidéo. Seuls le temps et la position de la caméra changent.
    const time = { value: 0 };
    function cloud(count, color, size, opacity, additive, speed, bottom, freqX, freqZ, amplitude) {
      const geo = new THREE.BufferGeometry(), pos = new Float32Array(count * 3), phase = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        pos[i*3] = (Math.random() * 2 - 1) * 22;
        pos[i*3 + 1] = Math.random() * 14;
        pos[i*3 + 2] = (Math.random() * 2 - 1) * 22;
        phase[i] = Math.random() * 6;
      }
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
      const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      mat.onBeforeCompile = shader => {
        shader.uniforms.uTime = time;
        shader.uniforms.drift = { value: new THREE.Vector4(speed, bottom, freqX, freqZ) };
        shader.uniforms.amplitude = { value: amplitude };
        shader.vertexShader = "attribute float phase; uniform float uTime, amplitude; uniform vec4 drift;\n" +
          shader.vertexShader.replace("#include <begin_vertex>", `
            vec3 transformed = position;
            transformed.y = mod(position.y + uTime * drift.x, 14.0) + drift.y;
            transformed.xz += vec2(sin(uTime * drift.z + phase), cos(uTime * drift.w + phase)) * amplitude;
          `);
      };
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false; scene.add(points);
      return points;
    }
    const ash = cloud(1400, 0x8a8480, 0.06, 0.75, false, -0.7, -4, 0.5, 0.4, 0.9);
    const emb = cloud(140, 0xff7a2a, 0.09, 0.9, true, 1.1, -3, 1.3, 1.1, 0.5);
    return { objs: [ash, emb], update: (dt, cam) => {
      time.value += dt;
      ash.position.copy(cam); emb.position.copy(cam);
      emb.material.opacity = 0.6 + 0.3 * Math.sin(time.value * 7);
    } };
  });
  if (TH.apoc) { // ciel de fin du monde : dégradé sang et braise (remplace le ciel physique, trop clair)
    const c = document.createElement("canvas"); c.width = 16; c.height = 256; const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 256);
    for (const [k, col] of [[0, "#050202"], [0.22, "#14060a"], [0.36, "#2e0c08"], [0.44, "#6a1a0c"], [0.485, "#b8401a"], [0.5, "#7a2a12"], [0.56, "#2a1410"], [1, "#0a0605"]]) gr.addColorStop(k, col);
    g.fillStyle = gr; g.fillRect(0, 0, 16, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; scene.background = fixedSky = t;
  }
  if (TH.apoc) extra(() => { // ciel apocalyptique : soleil rouge voilé, nuages de fumée qui dérivent, lueurs d'incendies à l'horizon
    const tex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); for (let i = 0; i < 22; i++) { const x = 30 + Math.random() * 68, y = 30 + Math.random() * 68, r = 16 + Math.random() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const glowT = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    // sprites groupés : un appel de dessin par lot (avant : 32 pour ce ciel), dessinés avant les effets proches
    const spr = (map, color, op, blend = THREE.NormalBlending) => batchFor(scene, map, blend, false, -1).add(color, op);
    const sunS = spr(glowT, 0xff4a1a, 0.85, THREE.AdditiveBlending); sunS.position.copy(sunDir).multiplyScalar(240); sunS.scale.setScalar(70);
    const clouds = []; for (let i = 0; i < 22; i++) { const s = spr(tex, new THREE.Color().setHSL(0.03, 0.45, 0.08 + Math.random() * 0.1), 0.55 + Math.random() * 0.3); const a = Math.random() * Math.PI * 2, r = 150 + Math.random() * 90; s.position.set(Math.cos(a) * r, 30 + Math.random() * 45, Math.sin(a) * r); s.scale.set(90 + Math.random() * 70, 40 + Math.random() * 30, 1); s.userData = { a, r, sp: (Math.random() - 0.5) * 0.004 }; clouds.push(s); }
    const fires = []; for (let i = 0; i < 9; i++) { const s = spr(glowT, new THREE.Color().setHSL(0.04 + Math.random() * 0.04, 1, 0.5), 0.5, THREE.AdditiveBlending); const a = Math.random() * Math.PI * 2, r = 190 + Math.random() * 40; s.position.set(Math.cos(a) * r, 4 + Math.random() * 6, Math.sin(a) * r); s.scale.set(70 + Math.random() * 50, 26 + Math.random() * 16, 1); fires.push(s); }
    let t = 0; return { objs: [sunS, ...clouds, ...fires], update: dt => { t += dt; for (const s of clouds) { s.userData.a += s.userData.sp * dt; s.position.x = Math.cos(s.userData.a) * s.userData.r; s.position.z = Math.sin(s.userData.a) * s.userData.r; } for (let i = 0; i < fires.length; i++) fires[i].material.opacity = 0.4 + 0.15 * Math.sin(t * 1.7 + i * 2.3); } };
  });
  // Mer : vagues qui dérivent, et l'eau continue jusqu'à l'horizon
  if (TH.ground === "sea") {
    const far = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), ground.material); far.position.y = -0.06; far.dehors = ground.dehors = true; far.matrixAutoUpdate = false; far.updateMatrix(); scene.add(far);
    updaters.push(dt => { const o = ground.material.map.offset; o.x = (o.x + dt * 0.006) % 1; o.y = (o.y + dt * 0.003) % 1; });
  }
  // Ciel de la Lune : étoiles fixes et la Terre (éclairée par le soleil : on voit ses phases)
  if (TH.stars) {
    const n = lite ? 700 : 1800, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = Math.random() * 0.98, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = 440; pos[i * 3] = Math.cos(a) * s * r; pos[i * 3 + 1] = u * r - 15; pos[i * 3 + 2] = Math.sin(a) * s * r; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9, depthWrite: false }));
    stars.frustumCulled = false; stars.renderOrder = -2; scene.add(stars); deco(stars);
    let earth = null;
    if (TH.earth) {
      const tex = canvasTex(512, 256, (gg, w, h) => { gg.fillStyle = "#1e4f9a"; gg.fillRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = h * 0.15 + Math.random() * h * 0.7, r = 12 + Math.random() * 46; gg.fillStyle = Math.random() < 0.6 ? "#3f7a3a" : "#9a7a4a"; gg.beginPath(); gg.ellipse(x, y, r, r * (0.4 + Math.random() * 0.5), Math.random() * 3, 0, 7); gg.fill(); }
        for (let i = 0; i < 60; i++) { gg.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.45})`; gg.beginPath(); gg.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 3 + Math.random() * 8, Math.random(), 0, 7); gg.fill(); }
        gg.fillStyle = "#f2f6ff"; gg.fillRect(0, 0, w, h * 0.06); gg.fillRect(0, h * 0.94, w, h * 0.06); });
      earth = new THREE.Mesh(new THREE.SphereGeometry(26, 32, 20), new THREE.MeshLambertMaterial({ map: tex, fog: false, emissive: 0x0a1428 }));
      const halo = new THREE.Mesh(new THREE.SphereGeometry(28, 32, 20), new THREE.MeshBasicMaterial({ color: 0x5a9aff, transparent: true, opacity: 0.12, fog: false, depthWrite: false, side: THREE.BackSide }));
      earth.add(halo); earth.rotation.z = 0.4; scene.add(earth); deco(earth);
    }
    updaters.push((dt, cam) => { if (!cam) return; stars.position.copy(cam); if (earth) { earth.position.set(cam.x - 230, cam.y + 190, cam.z - 300); earth.rotation.y += dt * 0.01; } });
  }
  // Bras en treillis inclinés (torchère de la plateforme) : deux membrures et des diagonales, un seul appel de dessin
  if (TH.booms?.length) {
    const geos = [], up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion();
    const bar = (p, q2, r) => { const len = p.distanceTo(q2), g = new THREE.CylinderGeometry(r, r, len, 6); q.setFromUnitVectors(up, dir.subVectors(q2, p).normalize()); g.applyQuaternion(q); g.translate((p.x + q2.x) / 2, (p.y + q2.y) / 2, (p.z + q2.z) / 2); geos.push(g.toNonIndexed()); };
    for (const [x0, y0, z0, x1, y1, z1] of TH.booms) {
      const A = new THREE.Vector3(x0, y0, z0), B = new THREE.Vector3(x1, y1, z1), n = Math.max(4, Math.round(A.distanceTo(B) / 2.6));
      for (const [dy, dz] of [[0.7, -0.7], [0.7, 0.7], [-0.7, 0]]) bar(a.copy(A).add(new THREE.Vector3(0, dy, dz)), b.copy(B).add(new THREE.Vector3(0, dy * 0.6, dz * 0.6)), 0.12);
      for (let i = 0; i < n; i++) { const p = A.clone().lerp(B, i / n), q2 = A.clone().lerp(B, (i + 1) / n), k0 = 1 - 0.4 * i / n, k1 = 1 - 0.4 * (i + 1) / n;
        bar(p.clone().add(new THREE.Vector3(0, 0.7 * k0, (i % 2 ? 0.7 : -0.7) * k0)), q2.clone().add(new THREE.Vector3(0, -0.7 * k1, 0)), 0.06);
        bar(p.clone().add(new THREE.Vector3(0, 0.7 * k0, -0.7 * k0)), p.clone().add(new THREE.Vector3(0, 0.7 * k0, 0.7 * k0)), 0.05); }
    }
    const boom = new THREE.Mesh(mergeGeometries(geos, false), new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 0.75, metalness: 0.45 })); boom.castShadow = true; boom.matrixAutoUpdate = false; scene.add(boom);
  }
  // Torchères : flamme vivante, lueur et fumée (la première éclaire la plateforme)
  if (TH.flares?.length) {
    const fire = memoTex("flareFire", () => canvasTex(64, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h * 0.62, 2, w / 2, h * 0.55, h * 0.5); gr.addColorStop(0, "rgba(255,250,210,1)"); gr.addColorStop(0.3, "rgba(255,190,70,0.95)"); gr.addColorStop(0.65, "rgba(255,80,20,0.6)"); gr.addColorStop(1, "rgba(120,20,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
    const smoke = memoTex("flareSmoke", () => canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, "rgba(40,34,30,0.75)"); gr.addColorStop(1, "rgba(40,34,30,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
    const flames = [];
    TH.flares.forEach(([x, y, z, s], i) => {
      const parts = [];
      for (let k = 0; k < (i === 0 && !lite ? 5 : 2); k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: fire, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: i !== 0 })); sp.position.set(x + (Math.random() - 0.5) * s * 0.3, y + s * 0.8, z); sp.scale.set(s * 1.4, s * 3.2, 1); scene.add(sp); deco(sp); parts.push({ sp, ph: Math.random() * 6 }); }
      const puffs = []; if (i === 0 && !lite) for (let k = 0; k < 8; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, transparent: true, depthWrite: false })); sp.position.set(x, y + s * 2, z); scene.add(sp); deco(sp); puffs.push({ sp, t: k / 8 }); }
      let light = null; if (i === 0) { light = new THREE.PointLight(0xff8a3a, 60, 90, 1.4); light.position.set(x, y + s * 1.5, z); scene.add(light); }
      flames.push({ x, y, z, s, parts, puffs, light });
    });
    let t = 0, boost = 1; hooks.flareBoost = k => { boost = k; }; // événement « la torchère s'emballe »
    updaters.push(dt => { t += dt;
      for (const F of flames) {
        const B = F === flames[0] ? boost : 1;
        for (const P of F.parts) { const f = 0.8 + 0.25 * Math.sin(t * 11 + P.ph) + 0.12 * Math.sin(t * 23 + P.ph * 2); P.sp.scale.set(F.s * 1.3 * (0.9 + 0.1 * f) * (1 + (B - 1) * 0.5), F.s * 3.2 * f * B, 1); P.sp.material.opacity = 0.75 + 0.25 * f; }
        for (const P of F.puffs) { P.t = (P.t + dt * 0.08) % 1; const k = P.t; P.sp.position.set(F.x + k * 14, F.y + F.s * 2 + k * 18, F.z + Math.sin(k * 5) * 2); P.sp.scale.setScalar(F.s * (1.5 + k * 7)); P.sp.material.opacity = 0.55 * (1 - k) * Math.min(1, k * 6); }
        if (F.light) F.light.intensity = (55 + 18 * Math.sin(t * 9) + 8 * Math.sin(t * 21)) * (0.6 + 0.4 * B);
      }
    });
  }
  // Train en marche : le sol, la voie et le paysage défilent (le convoi, lui, ne bouge pas)
  if (TH.scroll) {
    const v = TH.scroll.speed || 25, gm = ground.material, rep = gm.map ? gm.map.repeat.x : 0.25;
    const track = new THREE.Mesh(new THREE.PlaneGeometry(400, 5.2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: (() => { const tx = canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#6e665c"; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, 0.35); g.fillStyle = "#4a3a2a"; for (let x = 4; x < w; x += 32) g.fillRect(x, h * 0.2, 14, h * 0.6); }); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(400 / 2.4, 1); return tx; })() }));
    track.position.y = 0.025; track.receiveShadow = true; scene.add(track); moving.add(track);
    const L = (HALF + 90) * 2, rand = seeded(91), trees = [], poles = [];
    const coneG = new THREE.ConeGeometry(2.2, 7, 7).translate(0, 5.5, 0), trunkG = new THREE.CylinderGeometry(0.22, 0.3, 2.4, 6).translate(0, 1.2, 0), poleG = new THREE.CylinderGeometry(0.12, 0.16, 7.5, 6).translate(0, 3.75, 0), barG = new THREE.BoxGeometry(0.12, 0.12, 2.2).translate(0, 7, 0);
    const leafM = new THREE.MeshLambertMaterial({ color: 0x2f5a2c }), barkM = new THREE.MeshLambertMaterial({ color: 0x5a4030 }), poleM = new THREE.MeshLambertMaterial({ color: 0x5a4632 });
    const nT = lite ? 60 : 140, nP = Math.ceil(L / 38);
    const cones = new THREE.InstancedMesh(coneG, leafM, nT), trunks = new THREE.InstancedMesh(trunkG, barkM, nT), polesM = new THREE.InstancedMesh(poleG, poleM, nP), bars = new THREE.InstancedMesh(barG, poleM, nP);
    for (let i = 0; i < nT; i++) { let z; do z = (rand() * 2 - 1) * (HALF + 80); while (Math.abs(z) < 9); trees.push({ x: (rand() - 0.5) * L, z, s: 0.7 + rand() * 0.8 }); }
    for (let i = 0; i < nP; i++) poles.push({ x: -L / 2 + i * 38, z: 4.6 });
    for (const im of [cones, trunks, polesM, bars]) { im.castShadow = false; im.frustumCulled = false; /* pas d'ombre : le cache des ombres du décor fixe reste valable */ im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p3 = new THREE.Vector3();
    const place = () => {
      trees.forEach((T, i) => { m4.compose(p3.set(T.x, 0, T.z), q, sc.setScalar(T.s)); cones.setMatrixAt(i, m4); trunks.setMatrixAt(i, m4); });
      poles.forEach((P, i) => { m4.compose(p3.set(P.x, 0, P.z), q, sc.setScalar(1)); polesM.setMatrixAt(i, m4); bars.setMatrixAt(i, m4); });
      for (const im of [cones, trunks, polesM, bars]) im.instanceMatrix.needsUpdate = true;
    };
    place();
    updaters.push(dt => {
      const d = v * dt;
      if (gm.map) gm.map.offset.x = (gm.map.offset.x + d * rep) % 1;
      track.material.map.offset.x = (track.material.map.offset.x + d / 2.4) % 1;
      for (const T of trees) { T.x -= d * (Math.abs(T.z) > 60 ? 0.85 : 1); if (T.x < -L / 2) T.x += L; }
      for (const P of poles) { P.x -= d; if (P.x < -L / 2) P.x += L; }
      place();
    });
  }
  updaters.push((dt, cam) => { if (!liteNow) for (const x of extras) x.update?.(dt, cam); });
  const update = (dt, cam) => { for (const f of updaters) f(dt, cam); };
  const setLite = on => {
    if (on === liteNow) return; liteNow = on;
    if (on && !extras.some(x => x.objs)) return;
    for (const x of extras) { if (!on && !x.objs) { const r = x.make(); x.objs = r.objs; x.update = r.update; } for (const o of x.objs || []) o.visible = !on; }
    sun.shadow.staticDirty = true;
  };
  const setBare = on => { if (on === bare) return; bare = on; for (const o of ambience) o.visible = !on; };
  // sol et voie qui défilent (train, mer) : leur motif donne la vitesse, ils sont gardés même en couleurs unies
  const plain = plainWorld(scene, () => [...own, ...extras.flatMap(x => (x.objs || []).filter(o => o.isMesh))], new Set(TH.scroll || TH.ground === "sea" ? scene.children.filter(o => o.material === ground.material || moving.has(o)) : []));
  // Sans reflets, le ciel n'éclaire plus rien : une lumière ambiante de sa couleur moyenne le remplace (aucun coût, aucun
  // shader en plus). Moyenne mesurée une seule fois, sur un ciel de 8 × 8 pixels par face.
  let skyMean = null;
  const measureSky = () => {
    const rt = new THREE.WebGLCubeRenderTarget(8, { type: THREE.FloatType }), cam = new THREE.CubeCamera(0.1, 100, rt), px = new Float32Array(256); let r = 0, g = 0, b = 0;
    try { cam.update(renderer, skyScene); for (let f = 0; f < 6; f++) { renderer.readRenderTargetPixels(rt, 0, 0, 8, 8, px, f); for (let i = 0; i < 256; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; } } } finally { rt.dispose(); }
    skyMean = Number.isFinite(r + g + b) && r + g + b > 0 ? new THREE.Color(r / 384, g / 384, b / 384) : scene.fog.color.clone();
  };
  const skyLight = new THREE.AmbientLight(0xffffff, 0); skyLight.visible = false; scene.add(skyLight);
  const setPlain = on => {
    if (on && !skyMean) measureSky();
    plain.set(on, !bare); skyLight.visible = on;
    if(on)for(const mesh of scene.children)if(mesh.name==="décor uni")trimDistrict(mesh);
  };
  updaters.push(() => { if (skyLight.visible) { const f = skyMean, l = 0.21 * f.r + 0.72 * f.g + 0.07 * f.b, k = 0.6; // un peu moins teintée, jamais trop sombre : les couleurs restent justes la nuit et au couchant
    skyLight.color.setRGB(l + (f.r - l) * k, l + (f.g - l) * k, l + (f.b - l) * k); skyLight.intensity = Math.PI * scene.environmentIntensity * 0.75 * Math.max(1, 0.16 / (l + 1e-4)); } });
  const setExtras = on => { const p = plain.on; if (on !== liteNow && p) plain.set(false); setLite(on); }; // le décor fusionné est refait avec ou sans le hors carte
  // ombres du décor fixe en cache (voir tools/three-patches.js) : tout ce qui ne bouge jamais est marqué
  scene.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && o.matrixAutoUpdate === false) o.staticShadow = true; });
  sun.shadow.cacheStatic = true; sun.shadow.staticDirty = true;
  // modèles détaillés : ajoutés / retirés en direct (paramètres), vitres plus réfléchissantes
  let detail = null;
  const setDetail = on => {
    if (on && !detail) { detail = buildDetail(MAP, { snow: !!TH.snow }); scene.add(detail); }
    else if (!on && detail) { scene.remove(detail); disposeDetail(detail); detail = null; }
    sun.shadow.staticDirty = true;
    const win = lookMat("window"); if (win) { win.roughness = on ? 0.04 : 0.15; win.metalness = on ? 0.95 : 0.7; win.envMapIntensity = on ? 2.2 : 1; }
  };
  setDetail(detailWorld);
  const sunOffsetV = sun.position.clone();
  // Variante « Jour et nuit » : soleil, lune, ciel et étoiles qui tournent (phase donnée par le serveur)
  const cycle = TH.cycle ? buildDayCycle({ renderer, scene, sun, sunOffset: sunOffsetV, sky, skyScene, drawSky: () => { if (!cubeCam) return false; drawSky(); return true; }, TH }) : null;
  if (cycle) updaters.push((dt, cam) => cycle.update(dt, cam));
  const own = [...scene.children];
  return { skyScene, setLite: setExtras, setSky, setBare, plain, setPlain, environment: () => env, get lite() { return liteNow; }, skyTargets, cycle, hooks, update, scene, sun, sunOffset: sunOffsetV, colliders, solids, props, setProp, flashLight, inHole, raycast, query, ladders, artSheet:MAP.loose?.some(b=>b.kind==="frame"||b.kind==="pc") ? baseMat("img").map : null, spawns: MAP.spawns, groundMat: TH.groundMat || "asphalt", map: MAP, setDetail, doors, setDoor, lifts, power, dynamic, troupe, relie: () => relieDecor(scene, renderer) };
}

// ---------- Scène du lobby ----------
export function buildLobbyStage() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0e12);
  scene.fog = new THREE.Fog(0x0b0e12, 9, 24);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.55, metalness: 0.3 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.35, metalness: 0.7 }));
  pad.position.y = 0.06; pad.receiveShadow = true; scene.add(pad);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0xf2b33d }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.125; scene.add(ring);

  const key = new THREE.SpotLight(0xffe6c4, 60, 20, 0.45, 0.6, 1.6);
  key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; scene.add(key, key.target);
  const rim = new THREE.SpotLight(0x6fb6ff, 50, 20, 0.5, 0.7, 1.6); rim.position.set(-3, 4, -4); scene.add(rim, rim.target);
  const rim2 = new THREE.SpotLight(0xf2b33d, 25, 20, 0.5, 0.8, 1.6); rim2.position.set(4, 2, -3); scene.add(rim2, rim2.target);
  const fill = new THREE.HemisphereLight(0x8899aa, 0x111111, 0.6); scene.add(fill);

  // Panneaux lumineux en arrière-plan
  const strip = new THREE.MeshBasicMaterial({ color: 0x23303d });
  const panels = new THREE.InstancedMesh(new THREE.PlaneGeometry(.06, 6), strip, 9);
  const matrix = new THREE.Matrix4();
  for (let i = -4; i <= 4; i++) panels.setMatrixAt(i + 4, matrix.makeTranslation(i * 1.6, 3, -7 - Math.abs(i) * .4));
  scene.add(panels);
  scene.userData.fx = { sun: key }; // effets avancés : ombres de contact vers la lumière principale
  return { scene, ring, key, fill };
}

// ---------- Cheval réaliste (procédural) ----------
const horseMat = matiereAnimale(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 }));
/** Tapis à bagages (aéroport) : bande qui tourne en ovale, valises et sacs qui défilent dessus. */
function buildCarousel(d) {
  const root = new THREE.Group(), W = d.w || 6, Dd = d.d || 3, y = d.y || 0.58, r = Dd / 2 - 0.35, half = W / 2 - Dd / 2;
  const len = 4 * half + 2 * Math.PI * r, cols = [0x2a5a8a, 0x8a2a2a, 0x2a2a2a, 0x6a5a3a, 0x3a7a4a, 0xd8a030, 0x5a3a7a, 0xc8c8c8];
  const at = (s, out) => { s = ((s % len) + len) % len; // point sur l'ovale (sens anti-horaire)
    if (s < 2 * half) return out.set(-half + s, 0, -r); s -= 2 * half;
    if (s < Math.PI * r) { const a = -Math.PI / 2 + s / r; return out.set(half + Math.cos(a) * r, 0, Math.sin(a) * r); } s -= Math.PI * r;
    if (s < 2 * half) return out.set(half - s, 0, r); s -= 2 * half; const a = Math.PI / 2 + s / r; return out.set(-half + Math.cos(a) * r, 0, Math.sin(a) * r); };
  // Un lot par forme, couleurs par instance. Les bornes couvrent tout le tour.
  const batch = (geo, material, count, shadow) => {
    const mesh = new THREE.InstancedMesh(geo, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), half + r + 1);
    mesh.castShadow = shadow;
    root.add(mesh);
    return mesh;
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const cases = batch(new THREE.BoxGeometry(0.55, 0.22, 0.38), material, 6, true);
  const rolls = batch(new THREE.CapsuleGeometry(0.12, 0.35, 4, 8).rotateZ(Math.PI / 2), material, 3, true);
  const slats = batch(new THREE.BoxGeometry(0.34, 0.015, 0.5), new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.8, metalness: 0.3 }), 40, false);
  const bags = [];
  for (let i = 0, box = 0, roll = 0; i < 9; i++) {
    const mesh = i % 3 === 2 ? rolls : cases, index = mesh === rolls ? roll++ : box++;
    mesh.setColorAt(index, new THREE.Color(cols[i % cols.length]));
    bags.push({ mesh, index, s: i * len / 9 + Math.random() * 0.4, rot: Math.random() * 0.6 - 0.3 });
  }
  root.position.set(d.x, y, d.z);
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), matrix = new THREE.Matrix4();
  function place(mesh, index, s, height, rot) {
    at(s, v); at(s + 0.05, v2);
    matrix.makeRotationY(Math.atan2(v2.x - v.x, v2.z - v.z) + rot).setPosition(v.x, height, v.z);
    mesh.setMatrixAt(index, matrix);
  }
  let phase = 0, elapsed = 0;
  const update = (dt, cam) => {
    elapsed += dt;
    if (cam && (root.position.distanceToSquared(cam) > 2500 || elapsed < 1 / 60)) return;
    phase = (phase + 0.45 * elapsed) % len;
    elapsed = 0;
    for (let i = 0; i < 40; i++) place(slats, i, phase + i * len / 40, 0.01, 0);
    for (const b of bags) place(b.mesh, b.index, phase + b.s, 0.13, b.rot);
    slats.instanceMatrix.needsUpdate = cases.instanceMatrix.needsUpdate = rolls.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { root, update };
}
function buildHorse(d, lite) {
  const coat = new THREE.Color(parseInt(d.color || "6b4426", 16)), light = coat.clone().lerp(new THREE.Color(1, 1, 1), 0.25);
  const dark = coat.getHSL({}).l > 0.6 ? new THREE.Color(0x9a948c) : coat.clone().multiplyScalar(0.28), hoofC = new THREE.Color(0x1a1612), eyeC = new THREE.Color(0x050505), pink = coat.clone().lerp(new THREE.Color(0x2a2220), 0.6);
  const seg = lite ? 10 : 16, parts = { body: [], neck: [], tail: [], l0: [], l1: [], l2: [], l3: [] };
  const LEGP = [[-0.17, 1.05, 0.55], [0.17, 1.05, 0.55], [-0.17, 1.12, -0.6], [0.17, 1.12, -0.6]]; // pivots des pattes (épaules / hanches)
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
  const put = (group, geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    if (group[0] === "l") { const p = LEGP[+group[1]]; x -= p[0]; y -= p[1]; z -= p[2]; } // pattes : coordonnées relatives à leur pivot
    geo = geo.index ? geo.toNonIndexed() : geo;
    for (const n of Object.keys(geo.attributes)) if (n !== "position" && n !== "normal") geo.deleteAttribute(n);
    geo.applyMatrix4(M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)));
    const c = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { c[i] = color.r; c[i + 1] = color.g; c[i + 2] = color.b; }
    geo.setAttribute("color", new THREE.BufferAttribute(c, 3)); parts[group].push(geo);
  };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, seg), sph = r => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), cyl = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, seg);
  // --- corps : tonneau, poitrail, croupe, garrot, ventre ---
  put("body", cap(0.36, 0.85), coat, 0, 1.18, 0, Math.PI / 2, 0, 0, 0.92, 1, 1.05);
  put("body", sph(0.4), coat, 0, 1.24, 0.52, 0, 0, 0, 0.88, 1.02, 0.95);
  put("body", sph(0.42), coat, 0, 1.25, -0.55, 0, 0, 0, 0.95, 0.95, 1.05);
  put("body", sph(0.22), coat, 0, 1.47, 0.42, 0, 0, 0, 0.8, 0.7, 1.4);
  put("body", sph(0.3), light, 0, 1.0, 0.05, 0, 0, 0, 0.9, 0.55, 1.6);
  // --- pattes : avant-bras / genou / canon / boulet / paturon / sabot ; postérieurs avec jarret vers l'arrière ---
  [-0.17, 0.17].forEach((sx, i) => {
    const fz = 0.55, F = "l" + i, Hh = "l" + (i + 2);
    put(F, cyl(0.07, 0.1, 0.5), coat, sx, 0.83, fz); put(F, sph(0.068), coat, sx, 0.56, fz + 0.01);
    put(F, cyl(0.045, 0.05, 0.4), coat, sx, 0.36, fz); put(F, sph(0.055), dark, sx, 0.16, fz + 0.01);
    put(F, cyl(0.045, 0.05, 0.1), dark, sx, 0.1, fz + 0.025, 0.25); put(F, cyl(0.065, 0.075, 0.08), hoofC, sx, 0.04, fz + 0.04);
    const hz = -0.62;
    put("body", sph(0.17), coat, sx, 0.98, hz + 0.05, 0, 0, 0, 0.7, 1.4, 1); // cuisse
    put(Hh, cyl(0.06, 0.09, 0.42), coat, sx, 0.72, hz - 0.06, -0.35); put(Hh, sph(0.065), coat, sx, 0.52, hz - 0.14); // jarret
    put(Hh, cyl(0.045, 0.05, 0.38), coat, sx, 0.33, hz - 0.12, 0.08); put(Hh, sph(0.055), dark, sx, 0.15, hz - 0.1);
    put(Hh, cyl(0.045, 0.05, 0.1), dark, sx, 0.09, hz - 0.085, 0.25); put(Hh, cyl(0.065, 0.075, 0.08), hoofC, sx, 0.04, hz - 0.07);
  });
  // --- cou + tête (pivot au garrot ; local : +y le long du cou, +z vers l'avant) ---
  put("neck", cyl(0.17, 0.27, 0.8), coat, 0, 0.38, 0);
  put("neck", new THREE.BoxGeometry(0.06, 0.82, 0.16), dark, 0, 0.42, -0.17, -0.05); // crinière
  put("neck", cap(0.14, 0.22), coat, 0, 0.83, 0.12, 1.05);                          // crâne
  put("neck", cap(0.105, 0.26), coat, 0, 0.7, 0.36, 1.25);                          // chanfrein
  put("neck", sph(0.11), pink, 0, 0.62, 0.52, 0, 0, 0, 1, 0.85, 1.1);               // bout du nez
  put("neck", sph(0.085), coat, 0, 0.66, 0.24, 0, 0, 0, 1.15, 0.9, 1.3);            // ganache
  for (const s of [-1, 1]) {
    put("neck", new THREE.ConeGeometry(0.045, 0.16, 8), coat, s * 0.07, 1.02, 0.05, -0.2, 0, s * -0.25);   // oreilles
    put("neck", sph(0.028), eyeC, s * 0.115, 0.84, 0.18);                                                   // yeux
    put("neck", sph(0.018), new THREE.Color(0x0a0808), s * 0.05, 0.6, 0.6);                                 // naseaux
  }
  put("neck", new THREE.BoxGeometry(0.05, 0.12, 0.14), dark, 0, 0.98, 0.17, 0.4);  // toupet
  // --- queue (pivot à la croupe) ---
  put("tail", cyl(0.05, 0.06, 0.2), dark, 0, -0.08, -0.04, 0.6);
  put("tail", new THREE.CylinderGeometry(0.07, 0.13, 0.75, 10), dark, 0, -0.45, -0.12, 0.15);
  const mk = list => { const g = mergeGeometries(list, false); list.forEach(x => x.dispose()); const m = new THREE.Mesh(g, horseMat); m.castShadow = true; m.receiveShadow = true; return m; };
  const root = new THREE.Group(), body = mk(parts.body), neck = new THREE.Group(), tail = new THREE.Group();
  neck.add(mk(parts.neck)); tail.add(mk(parts.tail));
  neck.position.set(0, 1.38, 0.62); tail.position.set(0, 1.42, -0.95);
  const legs = [0, 1, 2, 3].map(i => { const L = new THREE.Group(); L.position.set(...LEGP[i]); L.add(mk(parts["l" + i])); return L; });
  root.add(body, neck, tail, ...legs); root.position.set(d.x, d.y || 0, d.z); root.rotation.y = d.rot || 0;
  const ph = Math.random() * 10; let t = ph, graze = Math.random() < 0.5 ? 1 : 0, next = 3 + Math.random() * 6, g = graze;
  // promenade dans l'enclos : il broute, puis va au pas vers un autre coin, en tournant doucement
  const pen = d.pen, goal = new THREE.Vector3(), walkK = { v: 0 }; let walking = false, stride = 0;
  const update = (dt, cam) => {
    t += dt; next -= dt;
    if (next <= 0) {
      if (pen && !walking && Math.random() < 0.6) { walking = true; graze = 0; next = 25; goal.set(pen[0] + Math.random() * (pen[2] - pen[0]), 0, pen[1] + Math.random() * (pen[3] - pen[1])); }
      else { walking = false; graze = graze ? 0 : 1; next = graze ? 5 + Math.random() * 8 : 3 + Math.random() * 6; }
    }
    if (walking) {
      const dx = goal.x - root.position.x, dz = goal.z - root.position.z, dist = Math.hypot(dx, dz);
      if (dist < 0.4) { walking = false; next = 2 + Math.random() * 4; }
      else { let a = Math.atan2(dx, dz) - root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); root.rotation.y += Math.max(-dt * 0.9, Math.min(dt * 0.9, a));
        const sp = 0.85 * Math.max(0, Math.cos(a)); root.position.x += Math.sin(root.rotation.y) * sp * dt; root.position.z += Math.cos(root.rotation.y) * sp * dt; }
    }
    walkK.v += ((walking ? 1 : 0) - walkK.v) * Math.min(1, dt * 3);
    if (cam && root.position.distanceToSquared(cam) > 3600) return; // loin : on n'anime pas
    stride += dt * 5.2 * walkK.v; const sw = Math.sin(stride) * 0.38 * walkK.v;
    legs[0].rotation.x = sw; legs[3].rotation.x = sw; legs[1].rotation.x = -sw; legs[2].rotation.x = -sw; // pas : diagonales ensemble
    body.position.y = Math.abs(Math.sin(stride)) * 0.025 * walkK.v;
    g += (graze - g) * Math.min(1, dt * 1.2);
    neck.rotation.x = 0.45 + g * 1.35 + Math.sin(t * (g > 0.5 ? 2.2 : 0.7)) * (g > 0.5 ? 0.06 : 0.04) + Math.sin(stride * 2) * 0.05 * walkK.v;  // broute / tête haute / hoche en marchant
    neck.rotation.y = Math.sin(t * 0.37) * 0.15 * (1 - g);
    tail.rotation.z = Math.sin(t * 1.9) * 0.22 + (Math.sin(t * 0.31) > 0.92 ? Math.sin(t * 11) * 0.35 : 0);    // fouette les mouches
    tail.rotation.x = 0.1 + Math.sin(t * 1.3) * 0.05;
    body.scale.y = 1 + Math.sin(t * 1.6) * 0.008;                                                          // respiration
  };
  update(0);
  return { root, update };
}
