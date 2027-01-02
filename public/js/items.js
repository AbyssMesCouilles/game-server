// Modèles 3D des armes et objets (formes simples, très légères).
// Convention : l'origine = le centre de la poignée (là où se referme la main droite),
// +Z = vers l'avant (canon), +Y = vers le haut, +X = côté gauche de l'arme.
// userData : muzzle (bout du canon), fore (z de la main gauche, armes à deux mains), mag / pump / bolt / payload (pièces animées).
import { graine as seeded } from "../../shared/hasard.js";
import { atelierMotif, atelierLife, atelierWrap } from "./sugarAtelierMotifs.js";
import { V3_MATIERES } from "./vague3/motifs.js";
import { MATIERES as IDEES_MATIERES, infosIdees, lumieres } from "./idees/motifs.js";
import * as THREE from "three";
import { cacheGet, cachePut } from "./diskcache.js";
import { packSurface, surfaceMat } from "./surface.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { liquidMaterial, animateLiquid } from "./liquid.js";
import { ROT_BUILDERS, ROT_ICONS } from "./rotationArt.js";
import { SWEET_BUILDERS, SWEET_SVG } from "./sweetArsenal.js";

let M = null;
function mats() {
  if (M) return M;
  const std = (color, rough = 0.6, metal = 0.2, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  M = {
    crust: std(0xbb6522, .91, 0), crumb: std(0xf3d595, .95, 0), flour: std(0xeaa958, .88, 0),
    canvas: std(0x19645c, .88, 0), screen: std(0x355459, .18, .38),
    metal: std(0x2a2d31, 0.38, 0.75), steel: std(0x6b7078, 0.3, 0.85), poly: std(0x17191c, 0.85, 0.05), wood: std(0x6b4426, 0.7, 0.05),
    olive: std(0x4a5236, 0.8, 0.1), tan: std(0xa08a64, 0.8, 0.05), white: std(0xeeeae0, 0.9, 0), red: std(0xc62828, 0.6, 0.1),
    orange: std(0xff7a1a, 0.5, 0.1, { emissive: 0xff5a00, emissiveIntensity: 0.9 }), cyan: std(0x7ff0ff, 0.4, 0.1, { emissive: 0x00c8ff, emissiveIntensity: 1.2 }),
    gold: std(0xd9a93a, 0.3, 0.9), rubber: std(0x111111, 0.95, 0), chicken: std(0xf4f0e6, 0.9, 0), comb: std(0xd8282c, 0.7, 0), beak: std(0xf2b33d, 0.6, 0),
    sausage: std(0xb35a3c, 0.55, 0.05), pillow: std(0xf6f2ff, 0.95, 0), lens: std(0x101a2a, 0.1, 0.9), glowRed: std(0xff2020, 0.4, 0, { emissive: 0xff0000, emissiveIntensity: 2 }),
    green: std(0x3c5a3a, 0.8, 0.1),
    s1Pink: std(0xff9ccd, 0.34, 0.05), s1Turq: std(0x3cc4cb, 0.36, 0.1), s1Mint: std(0xb4efcf, 0.4, 0), s1Cream: std(0xfff3ea, 0.5, 0),
    s1Soap: std(0xff9fdc, 0.1, 0, { transparent: true, opacity: 0.55, emissive: 0xff7ac8, emissiveIntensity: 0.25 }), s1Film: std(0xa9f1f7, 0.05, 0.1, { transparent: true, opacity: 0.38, depthWrite: false, emissive: 0x7be9f2, emissiveIntensity: 0.35 }),
    blueGlow: std(0x3aa0ff, 0.2, 0.1, { emissive: 0x1a70ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }), glass: std(0xcfe6ff, 0.1, 0.2, { transparent: true, opacity: 0.45 }), glassClear: std(0xeef6ff, 0.04, 0, { transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.8 }),
    amberGlass: std(0xc8843a, 0.05, 0.05, { transparent: true, opacity: 0.32, depthWrite: false, envMapIntensity: 1.5 }),
    amber: std(0xb8742a, 0.2, 0.1, { transparent: true, opacity: 0.85 }), cork: std(0x9a7a52, 0.9, 0), apple: std(0xc8282c, 0.45, 0.05), leaf: std(0x3a8a3a, 0.7, 0),
    cup: std(0xf0ece4, 0.6, 0), coffee: std(0x3a2214, 0.3, 0), vest: std(0x3a4630, 0.85, 0.05), smokeCan: std(0x8a9096, 0.5, 0.5), shockBlue: std(0x2a6cff, 0.4, 0.2, { emissive: 0x2a6cff, emissiveIntensity: 0.7 }),
    darkGold: std(0x8a6a1a, 0.3, 0.9),
    adrYellow: std(0xffd21a, 0.35, 0.15, { emissive: 0x6a5000, emissiveIntensity: 0.5 }), adrLiquid: std(0xfff04a, 0.2, 0.1, { emissive: 0xffd000, emissiveIntensity: 1.4 }),
    superGold: std(0xf2c040, 0.2, 0.95, { emissive: 0x6a4a00, emissiveIntensity: 0.4 }), superLiquid: std(0x7af0ff, 0.15, 0.1, { emissive: 0x2ad8ff, emissiveIntensity: 1.8 }),
    s0Glow: std(0x7af0ff, 0.3, 0.2, { emissive: 0x7af0ff, emissiveIntensity: 1.8 }), s0Pink: std(0xff6ad5, 0.3, 0.1, { emissive: 0xff6ad5, emissiveIntensity: 2 }),
    s0Glass: std(0x7af0ff, 0.05, 0.3, { transparent: true, opacity: 0.35, emissive: 0x2a8aff, emissiveIntensity: 0.4 }), s0Drum: std(0x1a2a6a, 0.35, 0.7),
    bone: std(0xd8cfb4, 0.6, 0), rot: std(0x3a4a2a, 0.85, 0.05), zglow: std(0x5aff2a, 0.3, 0.1, { emissive: 0x5aff2a, emissiveIntensity: 2.2 }), flesh: std(0x9a2a2a, 0.5, 0.05), c4: std(0xc8b890, 0.8, 0), sinew: std(0x5a2a22, 0.6, 0.1),
    roidLiquid: std(0xff3a2a, 0.15, 0.1, { emissive: 0xff2a10, emissiveIntensity: 1.2, transparent: true, opacity: 0.9 }), rust: std(0x7a4a2a, 0.7, 0.5),
    wrapper: std(0x5a2a8a, 0.45, 0.35), choco: std(0x4a2a14, 0.7, 0), sprayWhite: std(0xf2f2f0, 0.35, 0.3), patch: std(0x3ad87a, 0.6, 0, { emissive: 0x0a6a2a, emissiveIntensity: 0.5 }),
  };
  return M;
}
const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const CY = (r, l, seg = 10, r2 = r) => new THREE.CylinderGeometry(r2, r, l, seg).rotateX(Math.PI / 2); // axe Z
const geoCache = new Map();
const G = (key, make) => { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); };

/** Liquide d'une boisson (pièce à part, jamais fusionnée) : niveau entre low et high autour du centre du récipient. */
function liquid(g, key, geoFn, look, low, high, y = 0) {
  const mesh = new THREE.Mesh(G(key, geoFn), liquidMaterial(look)); mesh.name = "liquid"; mesh.position.y = y; g.add(mesh);
  return animateLiquid(mesh, low, high);
}
const SHIELD_LIQ = { color: 0x1c64d8, surface: 0x8fe4ff, glow: 0.85, emissive: 0x1a70ff };

function part(g, key, geoFn, mat, x, y, z, rx = 0, name) {
  const m = new THREE.Mesh(G(key, geoFn), mat);
  m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true;
  if (name) m.name = name;
  g.add(m); return m;
}

const DOUBLE = {}; // matériaux double face (toile du parapluie)
const umbrellaCloth = () => DOUBLE.um ||= new THREE.MeshStandardMaterial({ color: 0x23233a, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide });
/** Toile du joueur local : translucide, on vise au travers (les autres voient la vraie toile). */
export const umbrellaClear = () => DOUBLE.umc ||= new THREE.MeshStandardMaterial({ color: 0x5c66a8, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, transparent: true, opacity: 0.24, depthWrite: false });
const UMB_R = 1.05; // rayon de la toile ouverte : le même que sur le serveur (weapons.json « umbrella.r »)
/** Toile ouverte : huit pans tendus entre les baleines, creux vers le porteur. */
function canopyGeo() {
  const rings = 5, seg = 48, pos = [], uv = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
    const k = i / rings, a = j / seg * Math.PI * 2, between = 1 - Math.abs(Math.cos(a * 4)); // 0 sur une baleine, 1 au milieu d'un pan
    const r = UMB_R * Math.sin(k * 1.05) / Math.sin(1.05) * (1 - 0.09 * between * k * k), z = 0.44 * (1 - k * k) - 0.05 * between * k;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, z); uv.push(j / seg, k);
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Les huit baleines et leurs contre-fiches, en une seule forme (un appel de dessin au lieu de huit). */
function ribsGeo() {
  const geos = [], a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const bar = (r0, z0, r1, z1, ang, w) => {
    a.set(Math.cos(ang) * r0, Math.sin(ang) * r0, z0); b.set(Math.cos(ang) * r1, Math.sin(ang) * r1, z1);
    const g = new THREE.BoxGeometry(w, a.distanceTo(b), w); g.applyQuaternion(q.setFromUnitVectors(Y, b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); geos.push(g);
  };
  const at = k => [UMB_R * Math.sin(k * 1.05) / Math.sin(1.05), 0.44 * (1 - k * k) - 0.012];
  for (let i = 0; i < 8; i++) { const ang = i / 8 * Math.PI * 2; for (let s = 0; s < 4; s++) { const p = at(s / 4), n = at((s + 1) / 4); bar(p[0], p[1], n[0], n[1], ang, 0.009); } const m = at(0.5); bar(0.01, 0.06, m[0], m[1], ang, 0.007); }
  return mergeGeometries(geos, false);
}
const stickyGoo = () => DOUBLE.goo ||= new THREE.MeshStandardMaterial({ color: 0x5aff6a, roughness: 0.25, metalness: 0, emissive: 0x1a8a2a, emissiveIntensity: 0.9 });
const sodaCan = () => DOUBLE.soda ||= new THREE.MeshStandardMaterial({ color: 0xd8282c, roughness: 0.3, metalness: 0.75 });
const shieldGlow = () => DOUBLE.sg ||= new THREE.MeshStandardMaterial({ color: 0x3aa0ff, roughness: 0.2, metalness: 0.1, emissive: 0x1a70ff, emissiveIntensity: 1.2 });
// Une chaise ouverte sur ses croisillons dans le décor. La même toile et
// les mêmes pivots se replient contre le cadre une fois dans les mains.
function gardenChair(g, m, open) {
  const tube = (x, y, z, endY, endZ) => {
    const dy = endY-y, dz = endZ-z;
    const leg = part(g, "chair.tube", () => CY(.016, 1, 8), m.steel, x, y+dy/2, z+dz/2, -Math.atan2(dy, dz));
    leg.scale.z = Math.hypot(dy,dz);
  };
  const depth = open ? .25 : .044, knee = open ? .45 : .615;
  for (const s of [-1, 1]) {
    const x = s*.242;
    tube(x,.02,depth,knee,-depth);
    tube(x,.02,-depth,knee,depth);
    tube(x,knee,-depth,1,-depth-(open ? .113 : .02));
    part(g,"chair.axle",()=>CY(.025,.055,8).rotateY(Math.PI/2),m.rubber,x,knee*.5,0);
    for(const j of [-1,1])part(g,"chair.foot",()=>B(.046,.04,.055),m.rubber,x,.02,depth*j);
  }
  for (const z of [-depth,depth]) part(g,"chair.bar",()=>CY(.016,.514,8).rotateY(Math.PI/2),m.steel,0,knee,z);
  const panel = (y,z,rx) => {
    part(g,"chair.panel",()=>B(.461,.026,.46),m.canvas,0,y,z,rx);
    for (const x of [-.192,-.166,.166,.192]) part(g,"chair.stripe",()=>B(.014,.028,.459),m.bone,x,y,z,rx);
  };
  panel(open?knee:.383,0,open?0:Math.PI/2);
  panel(open ? .762 : .792,open ? -.315 : -.055, open ? 1.77 : 1.62);
  if (!open) {
    // La barre inférieure sert de poignée. L'axe de frappe local est +Z.
    for (const o of g.children) {
      o.position.applyAxisAngle(_chairAxis, Math.PI/2);
      o.rotation.x += Math.PI/2;
      o.position.z -= .14;
    }
    part(g,"chair.bar",()=>CY(.016,.514,8).rotateY(Math.PI/2),m.steel,0,0,0);
  }
  return {muzzle:[0,0,.86]};
}
const _chairAxis = new THREE.Vector3(1,0,0);

// Un seul maillage par stade, partagé entre tous les joueurs. Quand la
// baguette casse, les entailles restantes gardent leur taille et leur place.
function baguette(g,m,uses) {
  const length = .17*uses, whole = uses===5;
  part(g,"bread.base",()=>new THREE.SphereGeometry(.056,10,7).scale(1,.89,1.62),m.crust,0,0,-.077);
  const loaf=part(g,"bread.loaf",()=>CY(.056,1,12),m.crust,0,0,(length-.08)/2);
  loaf.scale.set(1,.89,length+.08);
  for (let i=0;i<uses;i++) {
    const cut = part(g,"bread.score",()=>new THREE.SphereGeometry(1,8,5).scale(.046,.012,.024).rotateY(.64),m.flour,0,.043,.073+i*.17);
    part(g,"bread.slit",()=>new THREE.SphereGeometry(1,8,5).scale(.039,.008,.008).rotateY(.64),m.crumb,0,.05,cut.position.z);
  }
  if(whole)part(g,"bread.end",()=>new THREE.SphereGeometry(.056,10,7).scale(1,.89,1.46),m.crust,0,0,length);
  else {
    part(g,"bread.break",()=>CY(.05,.018,9).scale(1,.87,1),m.crumb,0,0,length);
    for(const s of [-1,1]) part(g,"bread.chip",()=>new THREE.IcosahedronGeometry(.018),m.crumb,s*.022,-s*.014,length+.01);
  }
  return {muzzle:[0,0,length]};
}
const BUILDERS = {
  dragon(g,m){
    const d=BUILDERS.shotgun(g,m);
    for(let i=0;i<6;i++)part(g,"dragon.fin",()=>CY(.025,.018,8),i%2?m.red:m.gold,0,.075,.47+i*.033);
    return d;
  },
  drumshot(g,m){
    const d=BUILDERS.autoshotgun(g,m);
    g.getObjectByName("mag").scale.setScalar(1.36);
    part(g,"dr.feed",()=>B(.076,.044,.27),m.olive,0,.08,.17);
    return d;
  },
  elephant(g,m){
    const d=BUILDERS.shotgun(g,m);
    for(const side of [-1,1])part(g,"ele.tube",()=>CY(.026,.62,12),m.steel,side*.026,.075,.46);
    part(g,"ele.band",()=>B(.108,.054,.035),m.gold,0,.075,.27);
    d.muzzle[2]=.78;return d;
  },
  ducks(g,m){
    part(g,"duck.grip",()=>B(.04,.12,.048),m.poly,0,-.025,0,-.22);
    part(g,"duck.tube",()=>CY(.09,.5,12),m.beak,0,.09,.21);
    part(g,"duck.head",()=>new THREE.SphereGeometry(.076,12,8),m.gold,0,.11,.49);
    part(g,"duck.bill",()=>B(.09,.016,.08),m.red,0,.1,.565);
    for(const side of [-1,1])part(g,"duck.eye",()=>new THREE.SphereGeometry(.012,6,4),m.poly,side*.05,.125,.54);
    return {muzzle:[0,.11,.6],fore:.25};
  },
  // Saison 1 : Lance-dragées (bocal de confiserie sur un lanceur rose) et Canon à bulles (anneau à savon doré)
  s1_dragees(g, m) {
    part(g, "drg.grip", () => B(0.034, 0.1, 0.046), m.s1Turq, 0, -0.012, 0, -0.22);
    part(g, "drg.body", () => CY(0.052, 0.34, 14), m.s1Pink, 0, 0.055, 0.08);
    for (const z of [-0.04, 0.03, 0.1]) part(g, "drg.stripe", () => CY(0.0535, 0.022, 14), m.s1Cream, 0, 0.055, z);
    part(g, "drg.tube", () => CY(0.04, 0.3, 14), m.s1Turq, 0, 0.055, 0.38);
    part(g, "drg.bell", () => CY(0.044, 0.07, 16, 0.064), m.s1Pink, 0, 0.055, 0.55);
    part(g, "drg.ring", () => new THREE.TorusGeometry(0.062, 0.009, 6, 20), m.gold, 0, 0.055, 0.585);
    part(g, "drg.collar", () => new THREE.CylinderGeometry(0.036, 0.046, 0.035, 14), m.gold, 0, 0.118, 0.1);
    part(g, "drg.stock", () => B(0.034, 0.075, 0.18), m.s1Cream, 0, 0.025, -0.17);
    part(g, "drg.pad", () => B(0.04, 0.09, 0.025), m.s1Pink, 0, 0.02, -0.27);
    part(g, "drg.jar", () => new THREE.SphereGeometry(0.076, 16, 12), m.glassClear, 0, 0.19, 0.1);
    part(g, "drg.cap", () => new THREE.CylinderGeometry(0.034, 0.04, 0.02, 14), m.gold, 0, 0.265, 0.1);
    const jar = new THREE.Group(); jar.name = "mag"; jar.position.set(0, 0.19, 0.1); g.add(jar);
    part(jar, "drg.candies", () => mergeGeometries(Array.from({ length: 16 }, (_, i) => { // toutes les dragées du bocal en un seul dessin
      const a = i * 2.4, r = 0.046 * (1 - i / 36), geo = new THREE.SphereGeometry(0.019, 7, 5).scale(1, 0.72, 1.25).rotateY(a).translate(Math.cos(a) * r, -0.046 + i * 0.0052, Math.sin(a) * r);
      packSurface(geo, [m.s1Pink, m.s1Turq, m.s1Mint, m.s1Cream][i % 4]); return geo;
    }), false), surfaceMat, 0, 0, 0);
    return { muzzle: [0, 0.055, 0.6], fore: 0.28 };
  },
  s1_bulles(g, m) {
    part(g, "bub.grip", () => B(0.034, 0.1, 0.046), m.s1Pink, 0, -0.012, 0, -0.22);
    part(g, "bub.body", () => B(0.075, 0.09, 0.28), m.s1Turq, 0, 0.055, 0.06);
    part(g, "bub.deck", () => B(0.05, 0.02, 0.24), m.s1Cream, 0, 0.108, 0.06);
    part(g, "bub.neck", () => CY(0.024, 0.2, 12), m.s1Cream, 0, 0.06, 0.29);
    part(g, "bub.fan", () => CY(0.036, 0.04, 14), m.s1Pink, 0, 0.06, 0.22);
    part(g, "bub.hoop", () => new THREE.TorusGeometry(0.098, 0.012, 8, 28), m.gold, 0, 0.06, 0.44);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; part(g, "bub.bead", () => new THREE.SphereGeometry(0.0115, 6, 5), m.s1Pink, Math.cos(a) * 0.112, 0.06 + Math.sin(a) * 0.112, 0.44); }
    part(g, "bub.arm", () => B(0.012, 0.012, 0.115), m.gold, 0, 0.12, 0.4, -0.78);
    part(g, "bub.arm", () => B(0.012, 0.012, 0.115), m.gold, 0, 0, 0.4, 0.78);
    part(g, "bub.film", () => new THREE.SphereGeometry(0.092, 16, 10).scale(1, 1, 0.45), m.s1Film, 0, 0.06, 0.455, 0, "payload");
    part(g, "bub.tank", () => new THREE.CylinderGeometry(0.044, 0.044, 0.13, 14), m.s1Soap, 0, -0.055, 0.14, 0, "mag");
    part(g, "bub.stock", () => B(0.034, 0.075, 0.18), m.s1Mint, 0, 0.03, -0.16);
    return { muzzle: [0, 0.06, 0.5], fore: 0.27 };
  },
  breadstick(g,m){
    return baguette(g,m,5);
  },
  chair(g,m){
    return gardenChair(g,m,false);
  },
  crt(g,m){
    part(g,"crt.case",()=>B(.52,.38,.37),m.poly,0,.03,.2);
    part(g,"crt.frame",()=>B(.425,.336,.032),m.metal,-.024,.03,.387);
    part(g,"crt.screen",()=>new THREE.SphereGeometry(.219,14,12).scale(1,.76,.31),m.screen,-.024,.03,.38);
    for(let i=0;i<2;i++)part(g,"crt.btn",()=>CY(.02,.03),m.metal,.218,i*.06,.4);
    for(let i=0;i<8;i++)part(g,"crt.vent",()=>B(.048,.005,.018),m.steel,.218,-.126+i*.01,.384);
    part(g,"crt.antenna",()=>B(.095,.036,.073),m.metal,0,.234,.2);
    for(const s of [-1,1]){
      part(g,"crt.antennaRod",()=>CY(.004,.225,6),m.steel,s*.073,.326,.2,-Math.PI/2).rotateY(s*.62);
      part(g,"crt.foot",()=>B(.064,.03,.22),m.rubber,s*.17,-.174,.2);
    }
    return {muzzle:[0,.03,.42]};
  },
  extinguisher(g,m){
    part(g,"ext.bottle",()=>CY(.098,.43,12),m.red,0,-.14,.19);
    part(g,"ext.tag",()=>CY(.099,.14,12),m.bone,0,-.14,.18);
    part(g,"ext.tube",()=>CY(.028,.48,8),m.poly,0,0,.2);
    part(g,"ext.jet",()=>CY(.04,.16,10,.084),m.rubber,0,0,.51);
    part(g,"ext.neck",()=>CY(.04,.082,10),m.gold,0,-.14,.423);
    part(g,"ext.bridge",()=>B(.047,.16,.042),m.steel,0,-.074,.436);
    part(g,"ext.pressure",()=>CY(.029,.022,10).rotateY(Math.PI/2),m.bone,.031,-.07,.432);
    part(g,"ext.grip",()=>B(.035,.09,.03),m.rubber,0,-.04,0);
    return {muzzle:[0,0,.59],fore:.26};
  },
  meatDeluxe(g,m){const d=BUILDERS.meat(g,m);part(g,"meat.ring",()=>CY(.06,.05),m.gold,0,0,.05);return d},
  meatBomb(g,m){const d=BUILDERS.meat(g,m);part(g,"meat.cap",()=>B(.08,.058,.07),m.poly,0,.058,.03);part(g,"meat.led",()=>B(.02,.016,.023),m.red,0,.093,.03);return d},
  chainsaw(g, m) { // corps orange, guide et chaîne
    part(g, "cs.body", () => B(0.13, 0.15, 0.3), m.orange, 0, 0, -0.02); part(g, "cs.cover", () => B(0.135, 0.05, 0.22), m.poly, 0, 0.09, -0.04);
    part(g, "cs.handle", () => B(0.03, 0.03, 0.2), m.rubber, 0, 0.15, 0.0); part(g, "cs.hpost", () => B(0.03, 0.09, 0.03), m.rubber, 0, 0.11, 0.09);
    part(g, "cs.pull", () => B(0.02, 0.04, 0.05), m.rubber, 0.075, 0.03, -0.12); part(g, "cs.guard", () => B(0.14, 0.11, 0.015), m.poly, 0, 0.1, 0.13);
    part(g, "cs.chain", () => B(0.03, 0.085, 0.56), m.poly, 0, -0.03, 0.38); part(g, "cs.bar", () => B(0.034, 0.06, 0.55), m.steel, 0, -0.03, 0.38);
    part(g, "cs.tip", () => CY(0.042, 0.03, 12), m.steel, 0, -0.03, 0.66);
    return { muzzle: [0, -0.03, 0.62] };
  },
  umbrella(g, m) { // fermé (toile roulée) ; ouvert en visée (la toile se déplie devant soi)
    part(g, "um.shaft", () => CY(0.008, 0.78), m.steel, 0, 0, 0.2); part(g, "um.hook", () => new THREE.TorusGeometry(0.035, 0.01, 6, 12, Math.PI), m.poly, 0, -0.035, -0.19);
    part(g, "um.furl", () => new THREE.ConeGeometry(0.04, 0.52, 10).rotateX(Math.PI / 2), umbrellaCloth(), 0, 0, 0.36, 0, "furl");
    for (const [k, geo, mat, name] of [["um.canopy", canopyGeo, umbrellaCloth(), "canopy"], ["um.ribs", ribsGeo, m.steel, "rib"]]) part(g, k, geo, mat, 0, 0, 0.16, 0, name).visible = false;
    return { muzzle: [0, 0, 0.6] };
  },
  boomerang(g, m) {
    const a = part(g, "bm.a", () => B(0.045, 0.012, 0.28), m.wood, -0.06, 0, 0.08); a.rotation.y = -0.65;
    const b = part(g, "bm.b", () => B(0.045, 0.012, 0.28), m.wood, 0.06, 0, 0.08); b.rotation.y = 0.65;
    part(g, "bm.band", () => B(0.05, 0.014, 0.03), m.red, 0, 0, -0.03);
    return { muzzle: [0, 0, 0.2] };
  },
  harpoon(g, m) { // fusil sous-marin : crosse, tube, harpon et sa corde
    part(g, "hp.body", () => B(0.06, 0.08, 0.42), m.olive, 0, 0, 0.02); part(g, "hp.grip", () => B(0.035, 0.11, 0.05), m.rubber, 0, -0.08, -0.02);
    part(g, "hp.tube", () => CY(0.028, 0.46), m.steel, 0, 0.03, 0.36); part(g, "hp.spear", () => CY(0.008, 0.66), m.metal, 0, 0.065, 0.42);
    part(g, "hp.tip", () => new THREE.ConeGeometry(0.024, 0.1, 6).rotateX(Math.PI / 2), m.steel, 0, 0.065, 0.78);
    part(g, "hp.coil", () => new THREE.TorusGeometry(0.035, 0.009, 6, 12), m.tan, 0.04, -0.01, 0.1);
    return { muzzle: [0, 0.065, 0.82] };
  },
  sticky(g, m) { part(g, "sk.ball", () => new THREE.SphereGeometry(0.065, 12, 10), stickyGoo(), 0, 0, 0); part(g, "sk.band", () => new THREE.TorusGeometry(0.066, 0.01, 6, 16).rotateX(Math.PI / 2), m.steel, 0, 0, 0); part(g, "sk.led", () => new THREE.SphereGeometry(0.012, 6, 4), m.glowRed, 0, 0.068, 0); return { muzzle: [0, 0, 0.08] }; },
  healnade(g, m) { part(g, "hn.can", () => new THREE.CylinderGeometry(0.042, 0.042, 0.15, 12), m.white, 0, 0, 0); part(g, "hn.band", () => new THREE.CylinderGeometry(0.044, 0.044, 0.04, 12), m.green, 0, 0, 0); part(g, "hn.cap", () => new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10), m.steel, 0, 0.09, 0); for (const [w, h] of [[0.05, 0.016], [0.016, 0.05]]) part(g, "hn.x" + w, () => B(w, h, 0.006), m.green, 0, 0.0, 0.045); return { muzzle: [0, 0, 0.08] }; },
  deploy_shield(g, m) { part(g, "dsh.case", () => B(0.32, 0.22, 0.07), m.steel, 0, 0, 0.05); part(g, "dsh.glow", () => B(0.28, 0.025, 0.075), shieldGlow(), 0, 0.06, 0.05); part(g, "dsh.handle", () => B(0.12, 0.03, 0.03), m.rubber, 0, 0.13, 0.05); return { muzzle: [0, 0, 0.1] }; },
  renifleur(g, m) { part(g, "rn.boucle", () => new THREE.TorusGeometry(0.05, 0.013, 8, 22).rotateY(Math.PI / 2), m.red, 0, 0, 0.03); part(g, "rn.poignee", () => B(0.035, 0.035, 0.1), m.poly, 0, -0.045, 0.03); part(g, "rn.anneau", () => new THREE.TorusGeometry(0.016, 0.005, 6, 14), m.steel, 0, 0.055, 0.04); },
  sensor(g, m) { part(g, "sn.body", () => B(0.08, 0.1, 0.08), m.poly, 0, 0, 0.03); part(g, "sn.dish", () => new THREE.CylinderGeometry(0.05, 0.02, 0.02, 12).rotateX(Math.PI / 2), m.steel, 0, 0.06, 0.06); part(g, "sn.led", () => new THREE.SphereGeometry(0.012, 6, 4), m.glowRed, 0.03, 0.06, 0.08); return { muzzle: [0, 0, 0.1] }; },
  soda(g, m) { part(g, "so.can", () => new THREE.CylinderGeometry(0.033, 0.033, 0.12, 16), sodaCan(), 0, 0, 0); part(g, "so.top", () => new THREE.CylinderGeometry(0.03, 0.033, 0.012, 16), m.steel, 0, 0.066, 0); part(g, "so.band", () => new THREE.CylinderGeometry(0.0335, 0.0335, 0.03, 16), m.white, 0, 0.01, 0); return { muzzle: [0, 0.07, 0] }; },
  // tourelle repliée, portée à deux mains (dépliée une fois posée : voir deploys.js)
  turret(g, m) {
    part(g, "tur.case", () => B(0.2, 0.13, 0.26), m.olive, 0, 0, 0.02); part(g, "tur.lid", () => B(0.205, 0.02, 0.265), m.poly, 0, 0.075, 0.02);
    part(g, "tur.barrel", () => CY(0.016, 0.22), m.metal, 0, 0.03, 0.2); part(g, "tur.grip", () => B(0.04, 0.03, 0.12), m.rubber, 0, 0.1, -0.02);
    part(g, "tur.led", () => new THREE.SphereGeometry(0.012, 6, 4), m.glowRed, 0.07, 0.08, 0.13);
    for (const x of [-0.06, 0.06]) part(g, "tur.leg" + x, () => B(0.015, 0.015, 0.24), m.steel, x, -0.07, 0.0);
    return { muzzle: [0, 0.03, 0.32] };
  },
  pistol(g, m) {
    part(g, "p.grip", () => B(0.03, 0.1, 0.045), m.poly, 0, -0.01, 0, -0.25);
    part(g, "p.slide", () => B(0.032, 0.04, 0.19), m.metal, 0, 0.06, 0.055);
    part(g, "p.frame", () => B(0.03, 0.022, 0.12), m.poly, 0, 0.032, 0.04);
    part(g, "p.mag", () => B(0.026, 0.02, 0.04), m.metal, 0, -0.065, 0.006, -0.25, "mag");
    return { muzzle: [0, 0.065, 0.15], top: [0, 0.085, 0.06] };
  },
  pistol_sil(g, m) {
    const d = BUILDERS.pistol(g, m);
    part(g, "ps.sil", () => CY(0.016, 0.15, 12), m.metal, 0, 0.065, 0.225);
    return { ...d, muzzle: [0, 0.065, 0.3] };
  },
  revolver(g, m) {
    part(g, "r.grip", () => B(0.03, 0.1, 0.04), m.wood, 0, -0.01, -0.005, -0.35);
    part(g, "r.frame", () => B(0.034, 0.05, 0.09), m.steel, 0, 0.05, 0.04);
    part(g, "r.cyl", () => CY(0.022, 0.045, 12), m.steel, 0, 0.052, 0.055, 0, "mag");
    part(g, "r.barrel", () => CY(0.009, 0.17, 10), m.steel, 0, 0.068, 0.17);
    return { muzzle: [0, 0.068, 0.255], top: [0, 0.08, 0.1] };
  },
  charge(g, m) {
    part(g, "c.grip", () => B(0.032, 0.1, 0.045), m.poly, 0, -0.01, 0, -0.22);
    part(g, "c.body", () => B(0.04, 0.05, 0.2), m.white, 0, 0.06, 0.06);
    part(g, "c.coil1", () => CY(0.026, 0.02, 14), m.cyan, 0, 0.06, 0.12);
    part(g, "c.coil2", () => CY(0.026, 0.02, 14), m.cyan, 0, 0.06, 0.155);
    part(g, "c.mag", () => B(0.026, 0.02, 0.04), m.cyan, 0, -0.065, 0.006, -0.22, "mag");
    return { muzzle: [0, 0.062, 0.17], top: [0, 0.09, 0.05] };
  },
  smg(g, m) {
    part(g, "s.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "s.recv", () => B(0.045, 0.07, 0.3), m.metal, 0, 0.05, 0.08);
    part(g, "s.barrel", () => CY(0.01, 0.1, 10), m.metal, 0, 0.055, 0.28);
    part(g, "s.mag", () => B(0.03, 0.14, 0.035), m.poly, 0, -0.04, 0.13, 0.05, "mag");
    part(g, "s.stock", () => B(0.02, 0.03, 0.18), m.metal, 0, 0.04, -0.15);
    return { muzzle: [0, 0.055, 0.33], fore: 0.17, top: [0, 0.09, 0.06], under: [0, 0.01, 0.22], stock: [0, 0.04, -0.15] };
  },
  smg_sil(g, m) {
    const d = BUILDERS.smg(g, m);
    part(g, "ss.sil", () => CY(0.02, 0.18, 12), m.metal, 0, 0.055, 0.42);
    return { ...d, muzzle: [0, 0.055, 0.51] };
  },
  ar(g, m) {
    part(g, "a.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "a.recv", () => B(0.05, 0.08, 0.42), m.metal, 0, 0.05, 0.13);
    part(g, "a.guard", () => B(0.046, 0.06, 0.22), m.olive, 0, 0.05, 0.38);
    part(g, "a.barrel", () => CY(0.011, 0.18, 10), m.metal, 0, 0.055, 0.56);
    part(g, "a.mag", () => B(0.035, 0.16, 0.06), m.poly, 0, -0.06, 0.15, 0.15, "mag");
    part(g, "a.stock", () => B(0.045, 0.1, 0.26), m.olive, 0, 0.03, -0.22, 0, "stock");
    part(g, "a.sight", () => B(0.012, 0.03, 0.03), m.metal, 0, 0.105, 0.5);
    return { muzzle: [0, 0.055, 0.65], fore: 0.24, top: [0, 0.095, 0.1], under: [0, 0.01, 0.4], stock: [0, 0.03, -0.22] };
  },
  ak(g, m) {
    part(g, "k.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.25);
    part(g, "k.recv", () => B(0.05, 0.075, 0.4), m.metal, 0, 0.05, 0.12);
    part(g, "k.guard", () => B(0.05, 0.06, 0.2), m.wood, 0, 0.045, 0.36);
    part(g, "k.barrel", () => CY(0.011, 0.24, 10), m.metal, 0, 0.06, 0.56);
    part(g, "k.mag", () => B(0.035, 0.17, 0.06), m.metal, 0, -0.07, 0.18, 0.35, "mag");
    part(g, "k.stock", () => B(0.045, 0.1, 0.28), m.wood, 0, 0.02, -0.23, 0.08, "stock");
    return { muzzle: [0, 0.06, 0.68], fore: 0.24, top: [0, 0.09, 0.1], under: [0, 0.01, 0.38], stock: [0, 0.02, -0.23] };
  },
  lmg(g, m) {
    part(g, "l.grip", () => B(0.032, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "l.recv", () => B(0.07, 0.1, 0.45), m.metal, 0, 0.055, 0.12);
    part(g, "l.mag", () => B(0.09, 0.1, 0.12), m.olive, 0, -0.065, 0.13, 0, "mag");
    part(g, "l.barrel", () => CY(0.014, 0.42, 10), m.metal, 0, 0.06, 0.56);
    part(g, "l.handle", () => B(0.015, 0.04, 0.1), m.poly, 0, 0.13, 0.25);
    part(g, "l.stock", () => B(0.05, 0.1, 0.25), m.poly, 0, 0.03, -0.2, 0, "stock");
    return { muzzle: [0, 0.06, 0.78], fore: 0.25, top: [0, 0.11, 0.05], under: [0, 0.0, 0.45], stock: [0, 0.03, -0.2] };
  },
  shotgun(g, m) {
    part(g, "sg.grip", () => B(0.03, 0.09, 0.045), m.wood, 0, -0.01, 0, -0.35);
    part(g, "sg.recv", () => B(0.05, 0.07, 0.22), m.metal, 0, 0.05, 0.06);
    part(g, "sg.barrel", () => CY(0.018, 0.5, 12), m.metal, 0, 0.075, 0.42);
    part(g, "sg.tube", () => CY(0.014, 0.4, 10), m.metal, 0, 0.035, 0.38);
    part(g, "sg.pump", () => B(0.05, 0.05, 0.16), m.wood, 0, 0.035, 0.27, 0, "pump");
    part(g, "sg.stock", () => B(0.045, 0.11, 0.3), m.wood, 0, 0.0, -0.24, 0.12, "stock");
    return { muzzle: [0, 0.075, 0.67], fore: 0.25, top: [0, 0.1, 0.06], under: [0, 0.0, 0.42], stock: [0, 0.0, -0.24], port: [0, 0.03, 0.08] };
  },
  tacshotgun(g, m) {
    part(g, "ts.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "ts.recv", () => B(0.055, 0.075, 0.24), m.poly, 0, 0.05, 0.07);
    part(g, "ts.barrel", () => CY(0.017, 0.38, 12), m.metal, 0, 0.075, 0.37);
    part(g, "ts.tube", () => CY(0.015, 0.32, 10), m.metal, 0, 0.035, 0.34);
    part(g, "ts.pump", () => B(0.055, 0.05, 0.14), m.poly, 0, 0.035, 0.26, 0, "pump");
    part(g, "ts.stock", () => B(0.03, 0.08, 0.24), m.poly, 0, 0.03, -0.2, 0, "stock");
    return { muzzle: [0, 0.075, 0.56], fore: 0.25, top: [0, 0.1, 0.08], under: [0, 0.0, 0.36], stock: [0, 0.03, -0.2], port: [0, 0.03, 0.08] };
  },
  sniper_tac(g, m) {
    part(g, "st.grip", () => B(0.03, 0.09, 0.04), m.tan, 0, -0.005, 0, -0.25);
    part(g, "st.recv", () => B(0.05, 0.07, 0.3), m.metal, 0, 0.05, 0.07);
    part(g, "st.barrel", () => CY(0.012, 0.55, 10), m.metal, 0, 0.06, 0.5);
    part(g, "st.scope", () => CY(0.022, 0.28, 14), m.metal, 0, 0.12, 0.07, 0, "scope");
    part(g, "st.lens", () => CY(0.019, 0.01, 14), m.lens, 0, 0.12, 0.215);
    part(g, "st.bolt", () => B(0.04, 0.012, 0.012), m.steel, -0.04, 0.06, -0.03, 0, "bolt");
    part(g, "st.stock", () => B(0.05, 0.12, 0.32), m.tan, 0, 0.02, -0.25, 0, "stock");
    return { muzzle: [0, 0.06, 0.78], fore: 0.26, top: [0, 0.145, 0.07], under: [0, 0.01, 0.38], stock: [0, 0.02, -0.25], port: [0, 0.08, 0.05], scope: true };
  },
  sniper_heavy(g, m) {
    part(g, "sh.grip", () => B(0.034, 0.1, 0.045), m.poly, 0, -0.005, 0, -0.25);
    part(g, "sh.recv", () => B(0.065, 0.09, 0.42), m.green, 0, 0.055, 0.1);
    part(g, "sh.barrel", () => CY(0.02, 0.72, 12), m.metal, 0, 0.065, 0.66);
    part(g, "sh.brake", () => B(0.05, 0.04, 0.07), m.metal, 0, 0.065, 1.03);
    part(g, "sh.scope", () => CY(0.03, 0.34, 16), m.metal, 0, 0.14, 0.08, 0, "scope");
    part(g, "sh.lens", () => CY(0.026, 0.01, 16), m.lens, 0, 0.14, 0.255);
    part(g, "sh.bolt", () => B(0.05, 0.014, 0.014), m.steel, -0.05, 0.06, -0.06, 0, "bolt");
    part(g, "sh.stock", () => B(0.055, 0.13, 0.34), m.green, 0, 0.02, -0.3, 0, "stock");
    part(g, "sh.legL", () => B(0.012, 0.012, 0.2), m.metal, 0.03, 0.02, 0.55);
    part(g, "sh.legR", () => B(0.012, 0.012, 0.2), m.metal, -0.03, 0.02, 0.55);
    return { muzzle: [0, 0.065, 1.07], fore: 0.26, top: [0, 0.18, 0.08], under: [0, 0.0, 0.5], stock: [0, 0.02, -0.3], port: [0, 0.09, 0.05], scope: true };
  },
  rpg(g, m) {
    part(g, "rp.grip", () => B(0.032, 0.1, 0.045), m.poly, 0, -0.01, 0, -0.2);
    part(g, "rp.tube", () => CY(0.05, 1.0, 14), m.olive, 0, 0.07, 0.15);
    part(g, "rp.front", () => B(0.03, 0.09, 0.04), m.poly, 0, 0.0, 0.26);
    part(g, "rp.sight", () => B(0.03, 0.05, 0.06), m.metal, 0.05, 0.12, 0.2);
    part(g, "rp.rocket", () => new THREE.ConeGeometry(0.045, 0.2, 12).rotateX(Math.PI / 2), m.olive, 0, 0.07, 0.75, 0, "payload");
    return { muzzle: [0, 0.07, 0.68], fore: 0.26, mag: null, port: [0, 0.07, 0.66] };
  },
  flamethrower(g, m) {
    part(g, "f.grip", () => B(0.032, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "f.body", () => B(0.05, 0.07, 0.3), m.steel, 0, 0.05, 0.1);
    part(g, "f.nozzle", () => CY(0.02, 0.36, 12), m.metal, 0, 0.055, 0.42);
    part(g, "f.tank", () => new THREE.CylinderGeometry(0.06, 0.06, 0.26, 14), m.red, 0, -0.08, 0.12, 0, "mag");
    part(g, "f.pilot", () => new THREE.SphereGeometry(0.014, 8, 6), m.orange, 0, 0.03, 0.6);
    return { muzzle: [0, 0.055, 0.62], fore: 0.25 };
  },
  ricochet(g, m) {
    part(g, "rc.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "rc.body", () => B(0.05, 0.075, 0.44), m.white, 0, 0.05, 0.14);
    part(g, "rc.ring1", () => CY(0.03, 0.02, 14), m.cyan, 0, 0.055, 0.42);
    part(g, "rc.ring2", () => CY(0.03, 0.02, 14), m.cyan, 0, 0.055, 0.5);
    part(g, "rc.mag", () => B(0.035, 0.12, 0.05), m.cyan, 0, -0.05, 0.15, 0, "mag");
    part(g, "rc.stock", () => B(0.04, 0.09, 0.22), m.white, 0, 0.03, -0.2);
    return { muzzle: [0, 0.055, 0.58], fore: 0.26 };
  },
  chicken(g, m) {
    part(g, "ch.grip", () => B(0.032, 0.09, 0.04), m.wood, 0, -0.005, 0, -0.2);
    part(g, "ch.tube", () => CY(0.08, 0.55, 16), m.olive, 0, 0.09, 0.22);
    const p = new THREE.Group(); p.name = "payload"; p.position.set(0, 0.09, 0.5); g.add(p);
    part(p, "ch.head", () => new THREE.SphereGeometry(0.05, 10, 8), m.chicken, 0, 0, 0);
    part(p, "ch.comb", () => B(0.012, 0.04, 0.04), m.comb, 0, 0.05, 0);
    part(p, "ch.beak", () => new THREE.ConeGeometry(0.015, 0.04, 6).rotateX(Math.PI / 2), m.beak, 0, -0.005, 0.05);
    return { muzzle: [0, 0.09, 0.52], fore: 0.25 };
  },
  sausage(g, m) {
    part(g, "sa.grip", () => B(0.032, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "sa.tube", () => CY(0.05, 0.55, 14), m.red, 0, 0.08, 0.22);
    part(g, "sa.sau", () => new THREE.CapsuleGeometry(0.035, 0.1, 4, 8).rotateX(Math.PI / 2), m.sausage, 0, 0.08, 0.5, 0, "payload");
    return { muzzle: [0, 0.08, 0.52], fore: 0.25 };
  },
  pillow(g, m) {
    part(g, "pi.grip", () => B(0.032, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "pi.tube", () => CY(0.11, 0.55, 16, 0.08), m.tan, 0, 0.11, 0.22);
    part(g, "pi.pil", () => B(0.18, 0.1, 0.1), m.pillow, 0, 0.11, 0.52, 0, "payload");
    return { muzzle: [0, 0.11, 0.55], fore: 0.25 };
  },
  dmr(g, m) {
    part(g, "dm.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "dm.recv", () => B(0.05, 0.08, 0.5), m.tan, 0, 0.05, 0.16);
    part(g, "dm.barrel", () => CY(0.012, 0.34, 10), m.metal, 0, 0.055, 0.58);
    part(g, "dm.mag", () => B(0.035, 0.1, 0.06), m.poly, 0, -0.04, 0.15, 0.1, "mag");
    part(g, "dm.stock", () => B(0.045, 0.11, 0.28), m.tan, 0, 0.03, -0.24, 0, "stock");
    part(g, "dm.scope", () => CY(0.022, 0.22, 12), m.poly, 0, 0.115, 0.12);
    return { muzzle: [0, 0.055, 0.75], fore: 0.26, top: [0, 0.1, 0.12], under: [0, 0.01, 0.42], stock: [0, 0.03, -0.24], scope: true };
  },
  burst(g, m) {
    part(g, "bu.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "bu.recv", () => B(0.052, 0.085, 0.4), m.poly, 0, 0.05, 0.12);
    part(g, "bu.guard", () => B(0.05, 0.065, 0.2), m.metal, 0, 0.05, 0.37);
    part(g, "bu.barrel", () => CY(0.011, 0.16, 10), m.metal, 0, 0.055, 0.54);
    part(g, "bu.mag", () => B(0.035, 0.13, 0.06), m.metal, 0, -0.05, 0.14, 0.2, "mag");
    part(g, "bu.stock", () => B(0.045, 0.1, 0.24), m.poly, 0, 0.03, -0.2, 0, "stock");
    part(g, "bu.rail", () => B(0.02, 0.012, 0.3), m.metal, 0, 0.1, 0.15);
    return { muzzle: [0, 0.055, 0.62], fore: 0.24, top: [0, 0.1, 0.1], under: [0, 0.01, 0.4], stock: [0, 0.03, -0.2] };
  },
  doublebarrel(g, m) {
    part(g, "db.grip", () => B(0.03, 0.09, 0.045), m.wood, 0, -0.01, 0, -0.35);
    part(g, "db.recv", () => B(0.06, 0.06, 0.12), m.steel, 0, 0.05, 0.05);
    part(g, "db.b1", () => CY(0.016, 0.5, 10), m.metal, 0.017, 0.06, 0.36);
    part(g, "db.b2", () => CY(0.016, 0.5, 10), m.metal, -0.017, 0.06, 0.36);
    part(g, "db.fore", () => B(0.05, 0.035, 0.18), m.wood, 0, 0.03, 0.25);
    part(g, "db.stock", () => B(0.045, 0.11, 0.3), m.wood, 0, 0.0, -0.22, 0.12, "stock");
    return { muzzle: [0, 0.06, 0.61], fore: 0.25, top: [0, 0.09, 0.05], under: [0, 0.0, 0.3], stock: [0, 0.0, -0.22], port: [0, 0.06, 0.12] };
  },
  crossbow(g, m) {
    part(g, "cb.grip", () => B(0.03, 0.09, 0.045), m.poly, 0, -0.01, 0, -0.2);
    part(g, "cb.body", () => B(0.05, 0.05, 0.6), m.wood, 0, 0.04, 0.2);
    part(g, "cb.bow", () => B(0.6, 0.03, 0.03), m.metal, 0, 0.05, 0.46);
    part(g, "cb.stock", () => B(0.045, 0.1, 0.22), m.wood, 0, 0.02, -0.2, 0, "stock");
    part(g, "cb.bolt", () => CY(0.008, 0.4, 6), m.steel, 0, 0.075, 0.25, 0, "payload");
    return { muzzle: [0, 0.075, 0.5], fore: 0.25, port: [0, 0.075, 0.3] };
  },
  axe(g, m) {
    part(g, "ax.handle", () => B(0.03, 0.03, 0.5), m.wood, 0, 0, 0.14);
    part(g, "ax.head", () => B(0.012, 0.16, 0.1), m.steel, 0, 0.05, 0.36);
    return { muzzle: [0, 0.05, 0.42] };
  },
  machete(g, m) {
    part(g, "mc.handle", () => B(0.028, 0.032, 0.13), m.poly, 0, 0, 0.0);
    part(g, "mc.blade", () => B(0.004, 0.05, 0.4), m.steel, 0, 0.008, 0.26);
    return { muzzle: [0, 0, 0.46] };
  },
  grenadelauncher(g, m) {
    part(g, "gl.grip", () => B(0.03, 0.09, 0.045), m.poly, 0, -0.01, 0, -0.2);
    part(g, "gl.drum", () => CY(0.07, 0.16, 12), m.olive, 0, 0.04, 0.12);
    part(g, "gl.tube", () => CY(0.035, 0.42, 12), m.metal, 0, 0.06, 0.38);
    part(g, "gl.fore", () => B(0.04, 0.06, 0.12), m.poly, 0, 0.0, 0.3);
    part(g, "gl.stock", () => B(0.045, 0.1, 0.22), m.olive, 0, 0.03, -0.2, 0, "stock");
    return { muzzle: [0, 0.06, 0.6], fore: 0.3, port: [0, 0.06, 0.2] };
  },
  knife(g, m) {
    part(g, "kn.handle", () => B(0.026, 0.03, 0.11), m.poly, 0, 0, 0.0);
    part(g, "kn.guard", () => B(0.05, 0.012, 0.012), m.steel, 0, 0, 0.06);
    part(g, "kn.blade", () => B(0.004, 0.032, 0.17), m.steel, 0, 0.004, 0.15);
    return { muzzle: [0, 0, 0.23] };
  },
  bat(g, m) {
    part(g, "bt.handle", () => CY(0.016, 0.3, 10), m.rubber, 0, 0, 0.05);
    part(g, "bt.body", () => CY(0.022, 0.55, 12, 0.038), m.steel, 0, 0, 0.47);
    part(g, "bt.band", () => CY(0.04, 0.03, 12), m.metal, 0, 0, 0.62);
    return { muzzle: [0, 0, 0.75] };
  },
  baton(g, m) {
    part(g, "bn.body", () => CY(0.018, 0.5, 10), m.poly, 0, 0, 0.17);
    part(g, "bn.tip", () => CY(0.021, 0.05, 10), m.cyan, 0, 0, 0.42);
    return { muzzle: [0, 0, 0.45] };
  },
  pan(g, m) {
    part(g, "pn.handle", () => B(0.022, 0.016, 0.22), m.poly, 0, 0, 0.08);
    part(g, "pn.body", () => new THREE.CylinderGeometry(0.13, 0.11, 0.035, 18), m.metal, 0, 0.0, 0.32);
    return { muzzle: [0, 0, 0.45] };
  },
  grenade(g, m) {
    part(g, "gr.body", () => new THREE.SphereGeometry(0.035, 10, 8), m.olive, 0, 0, 0.0);
    part(g, "gr.lever", () => B(0.01, 0.05, 0.012), m.steel, 0, 0.03, -0.02);
    return { muzzle: [0, 0, 0.04] };
  },
  // ---------- armes ajoutées : construites à partir d'un gabarit (poignée, corps, canon, chargeur, crosse, lunette) ----------
  // pistolets : culasse au-dessus de la poignée, chargeur DANS la poignée (pas devant)
  deagle(g, m) { part(g, "de.grip", () => B(0.036, 0.12, 0.05), m.poly, 0, -0.015, -0.005, -0.25); part(g, "de.slide", () => B(0.042, 0.055, 0.25), m.steel, 0, 0.065, 0.075); part(g, "de.frame", () => B(0.036, 0.025, 0.16), m.metal, 0, 0.03, 0.05); part(g, "de.mag", () => B(0.03, 0.02, 0.042), m.metal, 0, -0.072, 0.006, -0.25, "mag"); return { muzzle: [0, 0.07, 0.2], top: [0, 0.095, 0.07] }; },
  autopistol(g, m) { part(g, "ap.grip", () => B(0.03, 0.1, 0.045), m.poly, 0, -0.01, 0, -0.25); part(g, "ap.slide", () => B(0.032, 0.04, 0.18), m.poly, 0, 0.06, 0.05); part(g, "ap.frame", () => B(0.03, 0.022, 0.12), m.poly, 0, 0.032, 0.04); part(g, "ap.sel", () => B(0.034, 0.012, 0.02), m.orange, 0, 0.06, -0.025); part(g, "ap.mag", () => B(0.026, 0.12, 0.036), m.metal, 0, -0.1, 0.018, -0.25, "mag"); return { muzzle: [0, 0.065, 0.14], top: [0, 0.085, 0.06] }; }, // chargeur long qui dépasse de la poignée
  derringer(g, m) { part(g, "dr.grip", () => B(0.028, 0.07, 0.035), m.wood, 0, -0.005, -0.005, -0.4); part(g, "dr.b1", () => CY(0.011, 0.09, 8), m.gold, 0, 0.04, 0.06); part(g, "dr.b2", () => CY(0.011, 0.09, 8), m.gold, 0, 0.062, 0.06); return { muzzle: [0, 0.05, 0.11] }; },
  pdw(g, m) { return gen(g, m, "pw", { body: [0.05, 0.08, 0.36], bodyMat: m.poly, barrel: 0.06, mag: [0.04, 0.02, 0.22], magY: 0.075, magZ: 0.12, stock: 0.12, twoHand: 0.2 }); },
  vector(g, m) { return gen(g, m, "vc", { body: [0.045, 0.1, 0.3], bodyMat: m.white, barrel: 0.08, mag: [0.028, 0.14, 0.04], stock: 0.2, stockMat: m.poly, twoHand: 0.18 }); },
  bullpup(g, m) { return gen(g, m, "bp", { body: [0.05, 0.09, 0.62], bodyMat: m.olive, bodyZ: 0.05, barrel: 0.14, mag: [0.028, 0.12, 0.05], magZ: -0.14, twoHand: 0.3, scope: true }); },
  battlerifle(g, m) { return gen(g, m, "br", { body: [0.05, 0.07, 0.45], bodyMat: m.tan, barrel: 0.3, mag: [0.03, 0.13, 0.06], stock: 0.28, twoHand: 0.3 }); },
  carbine(g, m) { return gen(g, m, "crb", { body: [0.042, 0.06, 0.34], bodyMat: m.metal, barrel: 0.55, barrelR: 0.011, mag: [0.026, 0.05, 0.06], stock: 0.34, stockMat: m.wood, foreMat: m.wood, twoHand: 0.34, scope: true, scopeL: 0.3 }); }, // fusil de précision (bois, lunette, canon long)
  lever(g, m) { return gen(g, m, "lv", { body: [0.04, 0.06, 0.3], bodyMat: m.steel, barrel: 0.55, barrelR: 0.012, stock: 0.32, stockMat: m.wood, foreMat: m.wood, twoHand: 0.32, noMag: true }); },
  autoshotgun(g, m) { const d = gen(g, m, "as", { body: [0.06, 0.09, 0.5], bodyMat: m.poly, barrel: 0.3, barrelR: 0.022, noMag: true, stock: 0.26, twoHand: 0.32 }); part(g, "as.drum", () => CY(0.075, 0.07, 16).rotateY(Math.PI / 2), m.metal, 0, -0.04, 0.1, 0, "mag"); return d; }, // chargeur tambour
  sawedoff(g, m) { part(g, "so.grip", () => B(0.035, 0.1, 0.05), m.wood, 0, -0.02, -0.01, -0.5); part(g, "so.b1", () => CY(0.018, 0.3, 10), m.steel, 0.018, 0.05, 0.17); part(g, "so.b2", () => CY(0.018, 0.3, 10), m.steel, -0.018, 0.05, 0.17); return { muzzle: [0, 0.05, 0.33], top: [0, 0.075, 0.1] }; },
  semisniper(g, m) { return gen(g, m, "ss", { body: [0.05, 0.08, 0.5], bodyMat: m.green, barrel: 0.5, mag: [0.03, 0.1, 0.06], stock: 0.3, twoHand: 0.35, scope: true, scopeL: 0.32 }); },
  antimat(g, m) { const d = gen(g, m, "am", { body: [0.07, 0.1, 0.6], bodyMat: m.metal, barrel: 0.75, barrelR: 0.022, mag: [0.04, 0.12, 0.08], stock: 0.35, twoHand: 0.4, scope: true, scopeL: 0.4 }); part(g, "am.brake", () => B(0.07, 0.045, 0.09), m.steel, 0, 0.05, 1.07); d.muzzle = [0, 0.05, 1.12]; return d; },
  hmg(g, m) { const d = gen(g, m, "hm", { body: [0.1, 0.12, 0.55], bodyMat: m.olive, barrel: 0.5, barrelR: 0.024, mag: [0.12, 0.12, 0.14], magX: 0.11, stock: 0.25, twoHand: 0.4 }); part(g, "hm.jacket", () => CY(0.035, 0.4, 8), m.metal, 0, 0.05, 0.6); return d; },
  musket(g, m) { return gen(g, m, "mk", { body: [0.04, 0.055, 0.3], bodyMat: m.wood, barrel: 0.75, barrelR: 0.013, stock: 0.35, stockMat: m.wood, foreMat: m.wood, twoHand: 0.4, noMag: true }); },
  railgun(g, m) { const d = gen(g, m, "rg", { body: [0.07, 0.1, 0.55], bodyMat: m.white, barrel: 0.35, mag: [0.04, 0.05, 0.1], magMat: m.cyan, stock: 0.2, twoHand: 0.32, scope: true }); for (const z of [0.45, 0.55, 0.65]) part(g, "rg.c" + z, () => CY(0.04, 0.025, 14), m.cyan, 0, 0.05, z); return d; },
  flaregun(g, m) { part(g, "fg.grip", () => B(0.032, 0.1, 0.045), m.red, 0, -0.01, 0, -0.25); part(g, "fg.body", () => B(0.04, 0.05, 0.1), m.red, 0, 0.05, 0.04); part(g, "fg.barrel", () => CY(0.026, 0.14, 12), m.orange, 0, 0.06, 0.15); return { muzzle: [0, 0.06, 0.23] }; },
  snowball(g, m) { const d = gen(g, m, "sb", { body: [0.12, 0.12, 0.35], bodyMat: m.cyan, barrel: 0.15, barrelR: 0.04, barrelMat: m.white, noMag: true, twoHand: 0.25 }); part(g, "sb.hopper", () => new THREE.SphereGeometry(0.08, 10, 8), m.white, 0, 0.16, 0.05, 0, "payload"); return d; },
  slingshot(g, m) { part(g, "sl.handle", () => CY(0.014, 0.12, 6).rotateX(Math.PI / 2), m.wood, 0, 0, 0); for (const x of [-0.035, 0.035]) part(g, "sl.f" + x, () => CY(0.01, 0.08, 6).rotateX(Math.PI / 2), m.wood, x, 0.09, 0.02); part(g, "sl.band", () => B(0.07, 0.006, 0.01), m.rubber, 0, 0.13, 0.02); return { muzzle: [0, 0.13, 0.05] }; },
  katana(g, m) { part(g, "kt.grip", () => B(0.025, 0.025, 0.24), m.poly, 0, 0, 0.02); part(g, "kt.guard", () => B(0.07, 0.015, 0.07), m.gold, 0, 0, 0.15); part(g, "kt.blade", () => B(0.006, 0.03, 0.75), m.steel, 0, 0, 0.53); return { muzzle: [0, 0, 0.9] }; },
  sledge(g, m) { part(g, "sg.handle", () => B(0.03, 0.03, 0.8), m.wood, 0, 0, 0.25); part(g, "sg.head", () => B(0.1, 0.1, 0.22), m.metal, 0, 0, 0.66, Math.PI / 2); return { muzzle: [0, 0, 0.75] }; },
  guitar(g, m) { part(g, "gt.neck", () => B(0.04, 0.02, 0.45), m.wood, 0, 0, 0.12); part(g, "gt.body", () => B(0.26, 0.05, 0.32), m.red, 0, 0, 0.5); part(g, "gt.head", () => B(0.05, 0.02, 0.1), m.poly, 0, 0, -0.14); return { muzzle: [0, 0, 0.68] }; },
  shovel(g, m) { part(g, "sv.handle", () => B(0.025, 0.025, 0.6), m.wood, 0, 0, 0.15); part(g, "sv.blade", () => B(0.17, 0.01, 0.22), m.metal, 0, 0, 0.56); return { muzzle: [0, 0, 0.68] }; },
  molotov(g, m) { part(g, "ml.bottle", () => CY(0.035, 0.16, 10).rotateX(Math.PI / 2), m.green, 0, 0, 0); part(g, "ml.rag", () => B(0.025, 0.06, 0.025), m.tan, 0, 0.1, 0); return { muzzle: [0, 0, 0.04] }; },
  nanmidas(g, m) { // pistolet doré à canon long, gravures sombres
    part(g, "nm.grip", () => B(0.032, 0.11, 0.045), m.darkGold, 0, -0.012, -0.004, -0.3);
    part(g, "nm.frame", () => B(0.036, 0.055, 0.12), m.gold, 0, 0.05, 0.05);
    part(g, "nm.cyl", () => CY(0.026, 0.05, 8), m.darkGold, 0, 0.052, 0.07, 0, "mag");
    part(g, "nm.barrel", () => CY(0.012, 0.3, 10), m.gold, 0, 0.07, 0.25);
    part(g, "nm.rib", () => B(0.012, 0.012, 0.3), m.darkGold, 0, 0.085, 0.25);
    part(g, "nm.gem", () => new THREE.OctahedronGeometry(0.012), m.glowRed, 0, 0.05, 0.11);
    return { muzzle: [0, 0.07, 0.41], top: [0, 0.09, 0.12] };
  },
  dualuzi(g, m) { // au sol et dans les fiches : deux Uzi croisés (en main, le personnage en tient un dans chaque main)
    for (const s of [-1, 1]) { const h = new THREE.Group(); BUILDERS.uzi(h, m); for (const o of [...h.children]) o.name = ""; h.position.set(s * 0.07, 0, 0); h.rotation.set(0, s * 0.34, 0); g.add(h); }
    return { muzzle: [0.1, 0.055, 0.22], top: [0, 0.09, 0.05] };
  },
  pulse(g, m) {
    part(g, "pu.grip", () => B(0.034, 0.1, 0.045), m.poly, 0, -0.015, 0, -0.2);
    part(g, "pu.body", () => B(0.085, 0.11, 0.3), m.white, 0, 0.075, 0.06);
    part(g, "pu.stock", () => B(0.05, 0.085, 0.2), m.poly, 0, 0.05, -0.18);
    part(g, "pu.core", () => CY(0.04, 0.16, 18), m.shockBlue, 0, 0.08, 0.27);
    part(g, "pu.horn", () => CY(0.115, 0.17, 26, 0.045), m.metal, 0, 0.08, 0.46);
    part(g, "pu.lens", () => CY(0.085, 0.012, 24), m.shockBlue, 0, 0.08, 0.525);
    for (const [k, z] of [[0, 0.215], [1, 0.27], [2, 0.325]]) part(g, "pu.ring" + k, () => new THREE.TorusGeometry(0.054, 0.009, 8, 24), m.steel, 0, 0.08, z);
    part(g, "pu.mag", () => CY(0.03, 0.13, 14).rotateX(Math.PI / 2), m.shockBlue, 0, -0.03, 0.13, 0, "mag");
    part(g, "pu.under", () => B(0.045, 0.04, 0.17), m.poly, 0, 0.005, 0.27);
    return { muzzle: [0, 0.08, 0.56], fore: 0.27 };
  },
  uzi(g, m) {
    part(g, "uz.grip", () => B(0.032, 0.12, 0.045), m.poly, 0, -0.02, 0.0, -0.1);
    part(g, "uz.body", () => B(0.045, 0.06, 0.22), m.metal, 0, 0.055, 0.06);
    part(g, "uz.mag", () => B(0.022, 0.14, 0.03), m.metal, 0, -0.1, 0.0, -0.1, "mag");
    part(g, "uz.barrel", () => CY(0.01, 0.05, 8), m.steel, 0, 0.055, 0.195);
    return { muzzle: [0, 0.055, 0.22], top: [0, 0.09, 0.05] };
  },
  minigun(g, m) {
    part(g, "mg.grip", () => B(0.035, 0.1, 0.05), m.poly, 0, -0.03, 0, -0.2);
    part(g, "mg.body", () => B(0.13, 0.13, 0.3), m.metal, 0, 0.05, 0.08);
    part(g, "mg.box", () => B(0.12, 0.14, 0.16), m.olive, 0.11, -0.04, 0.06, 0, "mag");
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(g, "mg.b" + i, () => CY(0.011, 0.5, 6), m.steel, Math.cos(a) * 0.035, 0.05 + Math.sin(a) * 0.035, 0.47); }
    part(g, "mg.ring", () => CY(0.055, 0.03, 12), m.metal, 0, 0.05, 0.62);
    part(g, "mg.handle", () => B(0.03, 0.03, 0.2), m.poly, 0, 0.14, 0.08);
    return { muzzle: [0, 0.05, 0.73], fore: 0.3, top: [0, 0.12, 0.1], under: [0, -0.02, 0.3] };
  },
  smoke(g, m) { part(g, "sm.can", () => CY(0.035, 0.12, 10).rotateX(Math.PI / 2), m.smokeCan, 0, 0, 0); part(g, "sm.top", () => CY(0.037, 0.02, 10).rotateX(Math.PI / 2), m.green, 0, 0.06, 0); return { muzzle: [0, 0, 0.04] }; },
  shock(g, m) { part(g, "shk.ball", () => new THREE.SphereGeometry(0.04, 12, 10), m.shockBlue, 0, 0, 0); part(g, "sk.lever", () => B(0.01, 0.05, 0.012), m.steel, 0, 0.035, -0.02); return { muzzle: [0, 0, 0.04] }; },
  shield_small(g, m) {
    part(g, "ss.flask", () => new THREE.SphereGeometry(0.047, 18, 14), m.glassClear, 0, 0, 0);
    liquid(g, "ss.liq", () => new THREE.SphereGeometry(0.043, 22, 16), SHIELD_LIQ, -0.03, 0.022);
    part(g, "ss.neck", () => CY(0.014, 0.05, 8).rotateX(Math.PI / 2), m.glass, 0, 0.055, 0);
    part(g, "ss.cork", () => CY(0.016, 0.02, 8).rotateX(Math.PI / 2), m.cork, 0, 0.088, 0, 0, "payload");
    return {};
  },
  shield_big(g, m) {
    part(g, "sb.jug", () => CY(0.057, 0.165, 18).rotateX(Math.PI / 2), m.glassClear, 0, 0, 0);
    liquid(g, "sb.liq", () => CY(0.052, 0.15, 20).rotateX(Math.PI / 2), SHIELD_LIQ, -0.066, 0.045);
    part(g, "sb.cap", () => CY(0.03, 0.03, 10).rotateX(Math.PI / 2), m.white, 0, 0.095, 0, 0, "payload");
    part(g, "sb.label", () => CY(0.058, 0.03, 18).rotateX(Math.PI / 2), m.white, 0, -0.045, 0);
    return {};
  },
  alcohol(g, m) {
    part(g, "al.body", () => CY(0.04, 0.17, 18).rotateX(Math.PI / 2), m.amberGlass, 0, 0, 0);
    liquid(g, "al.liq", () => CY(0.036, 0.16, 18).rotateX(Math.PI / 2), { color: 0x5a2806, surface: 0xd8963a, glow: 0.12, emissive: 0x4a2008 }, -0.07, 0.035);
    part(g, "al.neck", () => CY(0.014, 0.08, 8, 0.03).rotateX(Math.PI / 2), m.amber, 0, 0.12, 0);
    part(g, "al.label", () => CY(0.041, 0.06, 12).rotateX(Math.PI / 2), m.tan, 0, -0.01, 0);
    part(g, "al.cork", () => CY(0.012, 0.02, 8).rotateX(Math.PI / 2), m.cork, 0, 0.165, 0, 0, "payload");
    return {};
  },
  apple(g, m) { part(g, "ap.fruit", () => new THREE.SphereGeometry(0.045, 12, 10).scale(1, 0.9, 1), m.apple, 0, 0, 0); part(g, "ap.leaf", () => B(0.025, 0.004, 0.012), m.leaf, 0.01, 0.045, 0); return {}; },
  coffee(g, m) { part(g, "cf.cup", () => CY(0.035, 0.08, 12, 0.03).rotateX(Math.PI / 2), m.cup, 0, 0, 0); part(g, "cf.lid", () => CY(0.037, 0.012, 12).rotateX(Math.PI / 2), m.coffee, 0, 0.045, 0); return {}; },
  syringe(g, m) { part(g, "sy.body", () => CY(0.009, 0.1, 8).rotateX(Math.PI / 2), m.glass, 0, 0, 0); part(g, "sy.liq", () => CY(0.007, 0.06, 8).rotateX(Math.PI / 2), m.red, 0, -0.012, 0); part(g, "sy.needle", () => CY(0.0015, 0.05, 4).rotateX(Math.PI / 2), m.steel, 0, 0.075, 0); part(g, "sy.plunger", () => CY(0.012, 0.006, 8).rotateX(Math.PI / 2), m.poly, 0, -0.055, 0); return {}; },
  vest(g, m) {
    part(g, "vs.front", () => B(0.3, 0.32, 0.05), m.vest, 0, 0, 0.06); part(g, "vs.back", () => B(0.3, 0.32, 0.05), m.vest, 0, 0, -0.06);
    part(g, "vs.plate", () => B(0.2, 0.18, 0.02), m.poly, 0, 0.03, 0.09);
    return {};
  },
  bandage(g, m) { part(g, "bd.roll", () => CY(0.045, 0.1, 14), m.white, 0, 0, 0); return {}; },
  // barre énergétique : emballage violet ouvert d'un côté
  energybar(g, m) { part(g, "eb.wrap", () => B(0.034, 0.1, 0.02), m.wrapper, 0, -0.012, 0); part(g, "eb.bar", () => B(0.03, 0.035, 0.017), m.choco, 0, 0.05, 0); part(g, "eb.band", () => B(0.036, 0.012, 0.022), m.gold, 0, 0.02, 0); return {}; },
  // spray médical : bombe blanche à croix rouge, buse en haut
  medspray(g, m) { part(g, "ms.can", () => CY(0.025, 0.12, 12).rotateX(Math.PI / 2), m.sprayWhite, 0, 0, 0); part(g, "ms.band", () => CY(0.026, 0.03, 12).rotateX(Math.PI / 2), m.red, 0, 0.01, 0);
    part(g, "ms.cap", () => CY(0.012, 0.025, 8).rotateX(Math.PI / 2), m.poly, 0, 0.072, 0); part(g, "ms.noz", () => B(0.008, 0.008, 0.02), m.poly, 0, 0.08, 0.012); return {}; },
  // patch régénérant : pochette verte lumineuse
  regenpatch(g, m) { part(g, "rp.p", () => B(0.07, 0.07, 0.006), m.patch, 0, 0, 0); part(g, "rp.c1", () => B(0.04, 0.012, 0.007), m.white, 0, 0, 0.001); part(g, "rp.c2", () => B(0.012, 0.04, 0.007), m.white, 0, 0, 0.001); return {}; },
  // adrénaline : stylo injecteur jaune et noir (aiguille vers +Y)
  adrenaline(g, m) { part(g, "ad.body", () => CY(0.013, 0.12, 10).rotateX(Math.PI / 2), m.adrYellow, 0, 0, 0); part(g, "ad.win", () => CY(0.0135, 0.03, 10).rotateX(Math.PI / 2), m.adrLiquid, 0, 0.01, 0);
    part(g, "ad.tip", () => CY(0.01, 0.025, 8).rotateX(Math.PI / 2), m.rubber, 0, 0.07, 0); part(g, "ad.needle", () => CY(0.0015, 0.03, 4).rotateX(Math.PI / 2), m.steel, 0, 0.095, 0); part(g, "ad.cap", () => CY(0.014, 0.02, 10).rotateX(Math.PI / 2), m.red, 0, -0.068, 0); return {}; },
  // super adrénaline : injecteur doré, liquide cyan lumineux
  superadrenaline(g, m) { part(g, "sa.body", () => CY(0.014, 0.13, 10).rotateX(Math.PI / 2), m.superGold, 0, 0, 0); part(g, "sa.win", () => CY(0.0145, 0.05, 10).rotateX(Math.PI / 2), m.superLiquid, 0, 0.012, 0);
    part(g, "sa.tip", () => CY(0.011, 0.025, 8).rotateX(Math.PI / 2), m.rubber, 0, 0.077, 0); part(g, "sa.needle", () => CY(0.0015, 0.03, 4).rotateX(Math.PI / 2), m.steel, 0, 0.102, 0); part(g, "sa.cap", () => CY(0.015, 0.022, 10).rotateX(Math.PI / 2), m.superLiquid, 0, -0.075, 0); return {}; },
  // ---------- mode Décharge ----------
  // bout de viande avec son os
  meat(g, m) { part(g, "mt.flesh", () => new THREE.SphereGeometry(0.07, 10, 8).scale(1.3, 0.8, 1), m.flesh, 0, 0, 0.02); part(g, "mt.bone", () => CY(0.012, 0.2, 6), m.bone, 0, 0.0, 0.02); return { muzzle: [0, 0, 0.1] }; },
  // stéroïdes : grosse seringue au liquide rouge
  steroids(g, m) { part(g, "st.body", () => CY(0.017, 0.13, 10).rotateX(Math.PI / 2), m.glass, 0, 0, 0); part(g, "st.liq", () => CY(0.014, 0.1, 10).rotateX(Math.PI / 2), m.roidLiquid, 0, -0.01, 0);
    part(g, "st.plunger", () => CY(0.005, 0.06, 6).rotateX(Math.PI / 2), m.steel, 0, -0.09, 0); part(g, "st.thumb", () => CY(0.02, 0.006, 10).rotateX(Math.PI / 2), m.poly, 0, -0.12, 0); part(g, "st.needle", () => CY(0.0015, 0.04, 4).rotateX(Math.PI / 2), m.steel, 0, 0.085, 0); return {}; },
  // C4 : pain d'explosif avec détonateur
  // tas de boulons (ferraille lâchée pour un coéquipier)
  scrap(g, m) {
    for (const [i, [x, y, z, r, a]] of [[-0.05, 0, 0.02, 0.4, 0.3], [0.05, 0.005, -0.02, 1.1, -0.4], [0, 0.045, 0.01, 0.2, 1.2], [-0.02, 0, -0.07, 0.9, 0.8], [0.04, 0, 0.07, 0.1, -1]].entries()) {
      const b = new THREE.Group(); part(b, "bo.head", () => new THREE.CylinderGeometry(0.03, 0.03, 0.02, 6), i % 2 ? m.steel : m.gold, 0, 0.03, 0); part(b, "bo.rod", () => new THREE.CylinderGeometry(0.013, 0.013, 0.07, 8), m.steel, 0, -0.01, 0);
      b.position.set(x, y, z); b.rotation.set(1.3 + a * 0.3, r * 3, a); g.add(b);
    }
    return {};
  },
  c4(g, m) { part(g, "c4.block", () => B(0.07, 0.04, 0.12), m.c4, 0, 0, 0.02); part(g, "c4.tape", () => B(0.075, 0.042, 0.02), m.poly, 0, 0, 0.02); part(g, "c4.box", () => B(0.03, 0.02, 0.04), m.poly, 0, 0.03, 0.0); part(g, "c4.led", () => new THREE.SphereGeometry(0.006, 6, 4), m.glowRed, 0.01, 0.043, 0.0); return { muzzle: [0, 0, 0.08] }; },
  // arc de l'archer pourri : bois noirci, os aux extrémités, corde en tendon
  zbow(g, m) {
    part(g, "zb.grip", () => B(0.03, 0.1, 0.04), m.sinew, 0, 0, 0);
    for (const s of [1, -1]) { part(g, "zb.limb" + s, () => B(0.022, 0.42, 0.03).rotateX(s * 0.32), m.wood, 0, s * 0.24, 0.06); part(g, "zb.tip" + s, () => new THREE.ConeGeometry(0.018, 0.07, 5).rotateX(s > 0 ? 0 : Math.PI), m.bone, 0, s * 0.46, 0.13); }
    part(g, "zb.string", () => B(0.003, 0.9, 0.003), m.sinew, 0, 0, 0.16);
    part(g, "zb.arrow", () => CY(0.006, 0.6, 5), m.bone, 0, 0.02, 0.12, 0, "payload");
    return { muzzle: [0, 0.02, 0.45], fore: null, port: [0, 0.02, 0.2] };
  },
  // le Zombifier : lance-roquettes de casse, cage thoracique en guise de canon, crânes, tuyaux qui suintent de lueur verte
  zombifier(g, m) {
    part(g, "zf.grip", () => B(0.034, 0.11, 0.05), m.sinew, 0, -0.015, 0, -0.2);
    part(g, "zf.tube", () => CY(0.075, 0.9, 12), m.rust, 0, 0.08, 0.12);
    for (let i = 0; i < 6; i++) part(g, "zf.rib" + i, () => new THREE.TorusGeometry(0.085, 0.012, 5, 12, Math.PI * 1.6).rotateY(Math.PI / 2), m.bone, 0, 0.08, -0.18 + i * 0.1);
    part(g, "zf.mouth", () => CY(0.11, 0.12, 12, 0.08), m.metal, 0, 0.08, 0.6);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(g, "zf.tooth" + i, () => new THREE.ConeGeometry(0.014, 0.07, 4).rotateX(Math.PI / 2), m.bone, Math.cos(a) * 0.09, 0.08 + Math.sin(a) * 0.09, 0.68); }
    part(g, "zf.skull", () => new THREE.SphereGeometry(0.075, 10, 8).scale(1, 1, 1.15), m.bone, 0, 0.2, 0.02);
    part(g, "zf.jaw", () => B(0.08, 0.03, 0.06), m.bone, 0, 0.15, 0.06);
    for (const s of [1, -1]) { part(g, "zf.eye" + s, () => new THREE.SphereGeometry(0.016, 6, 5), m.zglow, s * 0.028, 0.21, 0.09); part(g, "zf.horn" + s, () => new THREE.ConeGeometry(0.018, 0.12, 5).rotateZ(s * -0.6), m.poly, s * 0.07, 0.26, 0.0); }
    part(g, "zf.pipe", () => CY(0.014, 0.5, 6), m.rot, 0.08, 0.0, 0.15);
    part(g, "zf.vial", () => CY(0.03, 0.12, 8).rotateX(Math.PI / 2), m.zglow, -0.08, 0.02, 0.05);
    part(g, "zf.sight", () => B(0.02, 0.06, 0.05), m.metal, 0.06, 0.17, 0.3);
    part(g, "zf.load", () => new THREE.SphereGeometry(0.07, 8, 6), m.bone, 0, 0.08, 0.66, 0, "payload");
    return { muzzle: [0, 0.08, 0.7], fore: 0.28, port: [0, 0.08, 0.6] };
  },
  kit(g, m) {
    part(g, "kt.box", () => B(0.2, 0.12, 0.14), m.red, 0, 0, 0);
    part(g, "kt.c1", () => B(0.06, 0.125, 0.02), m.white, 0, 0, 0.071);
    part(g, "kt.c2", () => B(0.02, 0.125, 0.06), m.white, 0, 0, 0.071);
    return {};
  },
};

/** Gabarit d'arme à feu : o = { body:[l,h,L], bodyMat, bodyZ, barrel (longueur), barrelR, barrelMat, mag:[l,h,L], magY, magZ, magX, magMat, noMag,
 *  stock (longueur), stockMat, foreMat, twoHand (z de la main gauche), scope, scopeL, grip }. Les pièces sont fusionnées ensuite (bake). */
Object.assign(BUILDERS, SWEET_BUILDERS, ROT_BUILDERS); // arsenal de la Saison 1 (sweetArsenal.js)
function gen(g, m, id, o) {
  const [bw, bh, bl] = o.body, bz = (o.bodyZ ?? 0) + bl / 2 - 0.06, top = 0.03 + bh;
  part(g, id + ".grip", () => B(0.032, o.grip || 0.11, 0.045), m.poly, 0, -0.015, 0, -0.25);
  part(g, id + ".body", () => B(bw, bh, bl), o.bodyMat || m.metal, 0, 0.03 + bh / 2, bz);
  const front = bz + bl / 2, br = o.barrelR || 0.012, bLen = o.barrel || 0.1, by = 0.03 + bh * 0.6;
  part(g, id + ".barrel", () => CY(br, bLen, 10), o.barrelMat || m.steel, 0, by, front + bLen / 2);
  if (o.foreMat) part(g, id + ".fore", () => B(bw * 0.9, bh * 0.6, bLen * 0.55), o.foreMat, 0, by - bh * 0.35, front + bLen * 0.28);
  if (!o.noMag && o.mag) part(g, id + ".mag", () => B(...o.mag), o.magMat || m.metal, o.magX || 0, o.magY ?? -o.mag[1] / 2 + 0.01, o.magZ ?? 0.07, 0, "mag");
  if (o.stock) part(g, id + ".stock", () => B(bw * 0.8, bh * 1.1, o.stock), o.stockMat || m.poly, 0, 0.02, bz - bl / 2 - o.stock / 2, 0, "stock");
  if (o.scope) part(g, id + ".scope", () => CY(0.022, o.scopeL || 0.2, 12), m.poly, 0, top + 0.03, bz);
  return { muzzle: [0, by, front + bLen], fore: o.twoHand ?? null, top: [0, top, bz], under: [0, 0.02, front - 0.05] };
}

/** Accessoires visibles des mods (silencieux, lunettes, poignée…). */
function addMods(g, data, mods, m) {
  const mz = data.muzzle ? new THREE.Vector3(...data.muzzle) : null;
  const top = data.top ? new THREE.Vector3(...data.top) : null, under = data.under ? new THREE.Vector3(...data.under) : null;
  // Raccourcir l'avant avant de poser les accessoires de bouche. Le point
  // de départ des tirs et l’appui de la main suivent le nouveau canon.
  if (mz && mods?.includes("shortbarrel")) {
    const pivot=mz.z*.42, shorten=z=>z>pivot ? pivot+(z-pivot)*.72 : z;
    for(const o of g.children){
      if(o.position.z<=pivot || o.name==="mag")continue;
      o.position.z=shorten(o.position.z);o.scale.z*=.72;
    }
    mz.z=shorten(mz.z);
    if(under)under.z=shorten(under.z);
    if(data.fore!=null)data.fore=shorten(data.fore);
    part(g,"mod.sb",()=>CY(.022,.028,10),m.gold,mz.x,mz.y,mz.z-.014);
  }
  for (const id of mods || []) {
    if (id === "silencer" && mz) { part(g, "mod.sil", () => CY(0.019, 0.16, 12), m.metal, mz.x, mz.y, mz.z + 0.08); mz.z += 0.16; }
    if (id === "compensator" && mz) { part(g, "mod.comp", () => CY(0.017, 0.05, 8), m.steel, mz.x, mz.y, mz.z + 0.025); mz.z += 0.05; }
    if (id === "brake" && mz) { part(g, "mod.brake", () => B(0.045, 0.03, 0.06), m.steel, mz.x, mz.y, mz.z + 0.03); mz.z += 0.06; }
    if (id === "flashhider" && mz) { part(g, "mod.fh", () => CY(0.016, 0.06, 6, 0.022), m.metal, mz.x, mz.y, mz.z + 0.03); mz.z += 0.06; }
    if (id === "heavybarrel" && mz) part(g, "mod.hb", () => CY(0.02, 0.2, 10), m.metal, mz.x, mz.y, mz.z - 0.12);
    if (id === "floating" && mz) part(g, "mod.fl", () => CY(0.017, 0.14, 6), m.steel, mz.x, mz.y, mz.z - 0.1);
    if (id === "reddot" && top) { part(g, "mod.rd", () => B(0.03, 0.03, 0.045), m.poly, top.x, top.y + 0.015, top.z); part(g, "mod.rdd", () => B(0.006, 0.006, 0.002), m.glowRed, top.x, top.y + 0.02, top.z - 0.023); }
    if (id === "holo" && top) part(g, "mod.holo", () => B(0.035, 0.035, 0.06), m.poly, top.x, top.y + 0.01, top.z);
    if (id === "scope4" && top) part(g, "mod.s4", () => CY(0.026, 0.3, 14), m.poly, top.x, top.y + 0.01, top.z);
    if (id === "scope8" && top) part(g, "mod.s8", () => CY(0.032, 0.38, 14), m.poly, top.x, top.y + 0.015, top.z);
    if (id === "zoom15" && top) part(g, "mod.z15", () => CY(0.016, 0.07, 10), m.steel, top.x, top.y + 0.01, top.z - 0.2);
    if (id === "vgrip" && under) part(g, "mod.vg", () => B(0.025, 0.08, 0.03), m.poly, under.x, under.y - 0.045, under.z);
    if (id === "bipod" && under) { part(g, "mod.bpL", () => B(0.01, 0.01, 0.2), m.steel, 0.025, under.y - 0.01, under.z + 0.08); part(g, "mod.bpR", () => B(0.01, 0.01, 0.2), m.steel, -0.025, under.y - 0.01, under.z + 0.08); }
    if(id==="drum"){
      const previous=g.getObjectByName("mag");
      const z=previous?.position.z ?? .095;
      if(previous)g.remove(previous);
      part(g,"mod.feed",()=>B(.047,.059,.036),m.steel,0,-.016,z);
      const mag=part(g,"mod.drum",()=>CY(.081,.1,16).rotateY(Math.PI/2),m.metal,0,-.082,z,0,"mag");
      if(previous?.scale.x>1)mag.scale.setScalar(1.35);
    }
    if(id==="apRounds")part(g,"mod.ap",()=>B(.058,.025,.052),m.gold,0,-.042,.08);
    if(id==="folding"){
      const stock=g.getObjectByName("stock");
      let z=-.113;
      if(stock){
        if(!stock.geometry.boundingBox)stock.geometry.computeBoundingBox();
        const half=stock.geometry.boundingBox.max.z;
        z=stock.position.z+half;
        stock.rotation.y=1.1;
        stock.position.x=-Math.sin(stock.rotation.y)*half;
        stock.position.z=z-Math.cos(stock.rotation.y)*half;
      }
      part(g,"mod.hinge",()=>B(.066,.06,.046),m.steel,0,.02,z);
    }
    if (id === "extmag") { const mg = g.getObjectByName("mag"); if (mg) { mg.scale.y = 1.5; mg.position.y -= 0.025; } }
    if (id === "fastmag") { const mg = g.getObjectByName("mag"); if (mg) { const c = mg.clone(); c.name = ""; c.position.x += 0.04; g.add(c); } }
    if (id === "lighttrigger") part(g, "mod.lt", () => B(0.006, 0.02, 0.012), m.gold, 0, 0.02, 0.035);
    // mods exclusifs du passe (Saison 0) : touches lumineuses cyan / magenta
    if (id === "s0_muzzle" && mz) { part(g, "mod.s0m", () => CY(0.021, 0.17, 12), m.metal, mz.x, mz.y, mz.z + 0.085); part(g, "mod.s0mg", () => CY(0.0215, 0.02, 12), m.s0Glow, mz.x, mz.y, mz.z + 0.15); mz.z += 0.17; }
    if (id === "s0_holo" && top) { part(g, "mod.s0h", () => B(0.036, 0.03, 0.055), m.poly, top.x, top.y + 0.012, top.z); part(g, "mod.s0hg", () => B(0.03, 0.024, 0.003), m.s0Glass, top.x, top.y + 0.03, top.z + 0.02); part(g, "mod.s0hd", () => B(0.005, 0.005, 0.002), m.s0Pink, top.x, top.y + 0.03, top.z + 0.022); }
    if (id === "s0_drum") { const mg = g.getObjectByName("mag"); if (mg) { mg.visible = true; const d = new THREE.Mesh(G("mod.s0d", () => CY(0.06, 0.05, 18).rotateY(Math.PI / 2)), m.s0Drum); d.position.copy(mg.position); d.position.y -= 0.03; d.name = "mag"; mg.name = ""; mg.visible = false; g.add(d); part(g, "mod.s0dr", () => CY(0.061, 0.008, 18).rotateY(Math.PI / 2), m.s0Glow, d.position.x, d.position.y, d.position.z); } }
    if (id.startsWith("stock_")) {
      const st = g.getObjectByName("stock"); if (st) st.scale.set(id === "stock_heavy" ? 1.3 : 1, id === "stock_heavy" ? 1.25 : id === "stock_light" ? 0.7 : 1.05, id === "stock_light" ? 0.85 : 1);
    }
  }
  if (mz) data.muzzle = mz.toArray();
}

const ANIMATED = new Set(["mag", "pump", "bolt", "payload", "liquid", "canopy", "furl", "rib", "spin"]); // pièces gardées à part (animées, ou montrées/cachées : toile du parapluie)
const bakeCache = new Map();
/** Fusionne les pièces fixes d'une arme par matière : ~10 meshes → 2 à 4 (beaucoup moins d'appels de dessin). */
function bake(g, key) {
  let baked = bakeCache.get(key);
  const fixed = g.children.filter(o => o.isMesh && o.visible && !ANIMATED.has(o.name));
  if (!baked) {
    const byMat = new Map();
    for (const o of fixed) {
      o.updateMatrix();
      let geo = o.geometry.clone().applyMatrix4(o.matrix); if (geo.index) geo = geo.toNonIndexed();
      for (const n of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(n)) geo.deleteAttribute(n);
      if (o.material.userData.atelier) atelierWrap(geo);
      const mat=packSurface(geo,o.material);
      if (!byMat.has(mat)) byMat.set(mat, []); byMat.get(mat).push(geo);
    }
    baked = [...byMat].map(([mat, geos]) => ({ mat, geo: geos.length > 1 ? mergeGeometries(geos, false) : geos[0] })).filter(b => b.geo);
    bakeCache.set(key, baked);
  }
  for (const o of fixed) g.remove(o);
  for (const b of baked) { const mesh = new THREE.Mesh(b.geo, b.mat); mesh.matrixAutoUpdate=false; mesh.castShadow = true; g.add(mesh); }
}

/** Crée le modèle d'un objet, avec les accessoires des mods actifs. */
// ---------- Revêtements d'armes (textures générées une fois, partagées) ----------
const coatCache = new Map();
function coatTex(draw, size = 128) { const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const blobs = (g, n, S, cols, r0, r1) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); const x = Math.random() * S, y = Math.random() * S, r = r0 + Math.random() * (r1 - r0); g.ellipse(x, y, r, r * (0.5 + Math.random() * 0.6), Math.random() * 3, 0, Math.PI * 2); g.fill(); } };
// ---------- Revêtements de la Saison 0 : textures générées (motif, couleurs, matière, lueur) ----------
// Petites impressions de la collection. Une seule texture de 128 px par
// motif, partagée par les vignettes du passe et les armes équipées.
function printedCoat(g, size, colors, draw) {
  const [a,b,c,d]=colors, grad=g.createLinearGradient(0,0,size,size);
  grad.addColorStop(0,a);grad.addColorStop(.5,b);grad.addColorStop(1,a);
  g.fillStyle=grad;g.fillRect(0,0,size,size);
  for(let y=0;y<4;y++)for(let x=-1;x<5;x++){
    g.save();g.translate((x+.5+(y%2)*.5)*size/4,(y+.5)*size/4);
    g.scale(size/128,size/128);g.fillStyle=(x+y)%2?c:d;
    draw(g,c,d,x,y);g.restore();
  }
}
const PAINT = {
  hearts:(g,S,c)=>printedCoat(g,S,c,(p,a,d,x,y)=>{
    p.rotate((x+y)%2?.22:-.22);p.beginPath();p.moveTo(0,9);
    p.bezierCurveTo(-22,-5,-7,-15,0,-6);p.bezierCurveTo(7,-15,22,-5,0,9);
    p.fill();p.fillStyle="#ffffffa0";p.fillRect(-7,-6,3,2);
  }),
  boba:(g,S,c)=>printedCoat(g,S,c,(p,a,d,x,y)=>{
    p.beginPath();p.arc(0,0,7+(x+y+3)%4,0,2*Math.PI);p.fill();
    p.fillStyle="#fff9";p.beginPath();p.arc(-3,-4,2.5,0,2*Math.PI);p.fill();
    p.fillRect(13,10,3,3);
  }),
  kitty:(g,S,c)=>printedCoat(g,S,c,(p)=>{
    p.fillRect(-10,-5,20,13);p.fillRect(-10,-10,5,6);p.fillRect(5,-10,5,6);
    p.fillStyle=c[0];p.fillRect(-6,-1,3,4);p.fillRect(3,-1,3,4);p.fillRect(-1,4,2,2);
  }),
  petals:(g,S,c)=>printedCoat(g,S,c,(p,a,d,x,y)=>{
    p.rotate(.7*x+.4*y);
    for(let j=0;j<5;j++){p.rotate(2*Math.PI/5);p.beginPath();p.ellipse(0,6,3.6,6,0,0,2*Math.PI);p.fill()}
    p.fillStyle="#ffda76";p.beginPath();p.arc(0,0,2.7,0,2*Math.PI);p.fill();
  }),
  laced:(g,S,c)=>printedCoat(g,S,c,(p,a,d,x,y)=>{
    p.rotate(Math.PI/4);p.lineWidth=2;p.strokeStyle=p.fillStyle;p.strokeRect(-11,-11,22,22);
    p.fillRect(-3,-3,6,6);p.fillStyle="#ffefdb";p.fillRect(-1,-1,2,2);
  }),
  camo: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); for (let i = 0; i < 46; i++) { g.fillStyle = c[1 + (i % (c.length - 1))]; g.beginPath(); const x = R() * S, y = R() * S, r = 6 + R() * 16; for (let k = 0; k <= 8; k++) { const a = k / 8 * 6.283, rr = r * (0.6 + R() * 0.5); k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); } },
  digicamo: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); const p = S / 32; for (let i = 0; i < 500; i++) { g.fillStyle = c[1 + Math.floor(R() * (c.length - 1))]; g.fillRect(Math.floor(R() * 32) * p, Math.floor(R() * 32) * p, p * (1 + Math.floor(R() * 3)), p * (1 + Math.floor(R() * 2))); } },
  noise: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); for (let i = 0; i < 1600; i++) { g.fillStyle = c[1 + Math.floor(R() * (c.length - 1))]; g.globalAlpha = 0.25 + R() * 0.5; g.fillRect(R() * S, R() * S, 1 + R() * 4, 1 + R() * 4); } g.globalAlpha = 1; },
  wood: (g, S, c, R) => { for (let y = 0; y < S; y++) { const v = Math.sin(y * 0.22 + Math.sin(y * 0.05) * 5) * 0.5 + 0.5; g.fillStyle = v > 0.6 ? c[1] : v > 0.3 ? c[0] : c[2]; g.fillRect(0, y, S, 1); } for (let i = 0; i < 6; i++) { g.strokeStyle = c[1]; g.lineWidth = 1.5; g.beginPath(); g.ellipse(R() * S, R() * S, 6 + R() * 6, 3 + R() * 3, 0, 0, 7); g.stroke(); } },
  marble: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); for (let i = 0; i < 18; i++) { let x = R() * S, y = R() * S; g.strokeStyle = c[1 + (i % (c.length - 1))]; g.globalAlpha = 0.4 + R() * 0.4; g.lineWidth = 0.6 + R() * 1.8; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (R() - 0.3) * 22; y += (R() - 0.5) * 14; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1; },
  scales: (g, S, c, R) => { const p = S / 12; for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) { g.fillStyle = R() < 0.5 ? c[0] : c[1]; g.beginPath(); g.arc(x * p + (y % 2) * p / 2, y * p * 0.8, p * 0.55, 0, Math.PI); g.fill(); g.strokeStyle = c[2]; g.lineWidth = 1; g.stroke(); } },
  stripes: (g, S, c) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); g.fillStyle = c[1]; for (let i = -S; i < S * 2; i += S / 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S / 12, 0); g.lineTo(i + S / 12 - S, S); g.lineTo(i - S, S); g.fill(); } },
  pixel: (g, S, c, R) => { const p = S / 16; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = c[Math.floor(R() * c.length)]; g.fillRect(x * p, y * p, p, p); } },
  leopard: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); for (let i = 0; i < 40; i++) { const x = R() * S, y = R() * S, r = 3 + R() * 4; g.fillStyle = c[2]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = c[1]; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + 2, R() * 2, R() * 2 + 4); g.stroke(); } },
  flames: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); for (let x = 0; x < S; x += 10) { const gr = g.createLinearGradient(0, S, 0, 0); gr.addColorStop(0, c[2]); gr.addColorStop(0.6, c[1]); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(x, S); g.quadraticCurveTo(x + 5, S * (0.1 + R() * 0.4), x + 10, S); g.fill(); } },
  lightning: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); for (let i = 0; i < 9; i++) { let x = R() * S, y = 0; g.strokeStyle = c[1]; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); while (y < S) { x += (R() - 0.5) * 14; y += 8 + R() * 8; g.lineTo(x, y); } g.stroke(); } },
  waves: (g, S, c) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); g.strokeStyle = c[1]; g.lineWidth = 3; for (let y = 0; y < S; y += 10) { g.beginPath(); for (let x = 0; x <= S; x += 4) g.lineTo(x, y + Math.sin(x * 0.12 + y) * 3); g.stroke(); } },
  checker: (g, S, c) => { const p = S / 8; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? c[1] : c[0]; g.fillRect(x * p, y * p, p, p); } },
  gradient: (g, S, c) => { const gr = g.createLinearGradient(0, 0, S, S); c.forEach((col, i) => gr.addColorStop(i / Math.max(1, c.length - 1), col)); g.fillStyle = gr; g.fillRect(0, 0, S, S); },
  circuit: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); g.strokeStyle = c[1]; g.lineWidth = 1.4; for (let i = 0; i < 28; i++) { let x = Math.round(R() * 16) * S / 16, y = Math.round(R() * 16) * S / 16; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { if (R() < 0.5) x += (R() < 0.5 ? -1 : 1) * S / 8; else y += (R() < 0.5 ? -1 : 1) * S / 8; g.lineTo(x, y); } g.stroke(); g.fillStyle = c[1]; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); } },
  embers: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); for (let i = 0; i < 70; i++) { const x = R() * S, y = R() * S, r = 1 + R() * 3, gr = g.createRadialGradient(x, y, 0, x, y, r * 2); gr.addColorStop(0, c[1]); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); } },
  frost: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); g.strokeStyle = c[1]; for (let i = 0; i < 26; i++) { const x = R() * S, y = R() * S, r = 4 + R() * 10; g.lineWidth = 0.8; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } } },
  facets: (g, S, c, R) => { for (let i = 0; i < 60; i++) { g.fillStyle = c[Math.floor(R() * c.length)]; g.beginPath(); const x = R() * S, y = R() * S; g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 50, y + (R() - 0.5) * 50); g.lineTo(x + (R() - 0.5) * 50, y + (R() - 0.5) * 50); g.fill(); } },
  nebula: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); for (let i = 0; i < 6; i++) { const x = R() * S, y = R() * S, r = 30 + R() * 50, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c[1 + (i % (c.length - 1))]); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, S, S); } for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${R()})`; g.fillRect(R() * S, R() * S, 1.2, 1.2); } },
  tiger: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); g.fillStyle = c[1]; for (let i = 0; i < 14; i++) { const y = R() * S, x = R() * S, w = S * (0.3 + R() * 0.4); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + (R() - 0.5) * 14, x + w, y + 2); g.quadraticCurveTo(x + w / 2, y + 5 + R() * 5, x, y + 3); g.fill(); } },
  kintsugi: (g, S, c, R) => { g.fillStyle = c[0]; g.fillRect(0, 0, S, S); for (let i = 0; i < 12; i++) { let x = R() * S, y = R() * S; g.strokeStyle = c[1]; g.lineWidth = 1 + R() * 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 30; y += (R() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); } },
};
// ---------- Revêtements de la Saison 1 « Ciel de sucre » : motifs sans raccord visible ----------
const TAU = Math.PI * 2, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Dessine f(x, y) sur les neuf copies voisines : un motif qui dépasse d'un bord revient de l'autre côté. */
const tiled = (S, x, y, f) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) f(x + dx, y + dy); };
/** Couleur calculée point par point : f(u, v) renvoie une position 0…1 dans la palette c (en boucle). */
function shade(g, S, c, f) {
  const im = g.createImageData(S, S), P = c.map(rgb), n = P.length;
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) {
    const k = (f(x / S, y / S) % 1 + 1) % 1 * n, a = Math.floor(k) % n, b = (a + 1) % n, m = k - Math.floor(k), t = m * m * (3 - 2 * m);
    for (let j = 0; j < 3; j++) im.data[i + j] = P[a][j] + (P[b][j] - P[a][j]) * t;
    im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}
/** Cellules (vitrail, reflets d'eau) : f(d1, d2, cellule) renvoie la couleur [r, v, b] d'un point. */
function cells(g, S, R, n, f) {
  const pts = Array.from({ length: n }, () => [R() * S, R() * S]), im = g.createImageData(S, S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) {
    let a = 1e9, b = 1e9, w = 0;
    for (let k = 0; k < n; k++) { let dx = Math.abs(x - pts[k][0]), dy = Math.abs(y - pts[k][1]); if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy; const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; w = k; } else if (d < b) b = d; }
    const c = f(a, b, w); im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}
Object.assign(PAINT, {
  // rubans torsadés aux bords fondus
  guimauve: (g, S, c) => shade(g, S, c, (u, v) => u + v + 0.045 * Math.sin((u - v) * TAU * 2) + 1),
  // berlingots ronds à pales tournantes
  berlingot: (g, S, c, R) => {
    g.fillStyle = c[0]; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9; i++) {
      const x = (i % 3 + 0.5 + (Math.floor(i / 3) % 2 ? 0.25 : -0.25)) * S / 3, y = (Math.floor(i / 3) + 0.5) * S / 3, r = S * 0.135, a0 = R() * TAU;
      tiled(S, x, y, (X, Y) => {
        g.fillStyle = c[3]; g.beginPath(); g.arc(X, Y + 2, r + 2, 0, TAU); g.fill();
        g.fillStyle = c[1]; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); g.fillStyle = c[2];
        for (let k = 0; k < 6; k++) { const a = a0 + k / 6 * TAU; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * r * 0.6, Y + Math.sin(a) * r * 0.6, X + Math.cos(a + 0.45) * r, Y + Math.sin(a + 0.45) * r); g.arc(X, Y, r, a + 0.45, a + 0.95); g.quadraticCurveTo(X + Math.cos(a + 0.5) * r * 0.6, Y + Math.sin(a + 0.5) * r * 0.6, X, Y); g.fill(); }
        g.fillStyle = "rgba(255,255,255,0.6)"; g.beginPath(); g.ellipse(X - r * 0.32, Y - r * 0.42, r * 0.34, r * 0.15, -0.6, 0, TAU); g.fill();
      });
    }
  },
  // dragées serrées, ombre et reflet
  dragees: (g, S, c, R) => {
    g.fillStyle = c[0]; g.fillRect(0, 0, S, S); const n = 6, p = S / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5 + (j % 2) * 0.5 + (R() - 0.5) * 0.22) * p, y = (j + 0.5 + (R() - 0.5) * 0.2) * p, a = R() * 3, col = c[1 + Math.floor(R() * (c.length - 1))];
      tiled(S, x, y, (X, Y) => {
        g.fillStyle = "rgba(80,30,70,0.35)"; g.beginPath(); g.ellipse(X + 1, Y + 2.4, p * 0.56, p * 0.4, a, 0, TAU); g.fill();
        const gr = g.createRadialGradient(X - 3, Y - 4, 1, X, Y, p * 0.6); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.3, col); gr.addColorStop(1, col); g.fillStyle = gr; g.beginPath(); g.ellipse(X, Y, p * 0.55, p * 0.39, a, 0, TAU); g.fill();
      });
    }
  },
  // nuages pommelés sur un ciel dégradé
  nuages: (g, S, c, R) => {
    shade(g, S, [c[0], c[1]], (u, v) => v + 0.03 * Math.sin(u * TAU));
    for (let i = 0; i < 7; i++) {
      const x = R() * S, y = (i + 0.5) * S / 7, w = 13 + R() * 9;
      for (const [col, dy, k] of [[c[3], 3.2, 1], [c[2], 0, 1], ["#ffffff", -2.6, 0.72]]) for (let j = 0; j < 6; j++) {
        const X0 = x + (j - 2.5) * w * 0.42, r = w * k * (0.5 - 0.075 * Math.abs(j - 2.5) + 0.07 * ((j * 7 + i) % 3)); g.fillStyle = col;
        tiled(S, X0, y + dy - r * 0.35, (X, Y) => { g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); });
      }
    }
  },
  // boules de sorbet : bandes onduleuses, grains de fruit et givre
  sorbet: (g, S, c, R) => {
    shade(g, S, [c[0], c[1], c[2], c[1]], (u, v) => v + 0.06 * Math.sin(u * TAU) + 0.03 * Math.sin(u * TAU * 3) + 1);
    for (let i = 0; i < 260; i++) { g.fillStyle = i % 5 ? "rgba(255,255,255,0.5)" : c[3]; const r = i % 5 ? 0.7 : 1.5; tiled(S, R() * S, R() * S, (X, Y) => { g.beginPath(); g.ellipse(X, Y, r, r * 1.5, 0.5, 0, TAU); g.fill(); }); }
  },
  // caramel qui coule sur une crème
  coulure: (g, S, c, R) => {
    g.fillStyle = c[0]; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) { g.fillStyle = c[3]; g.globalAlpha = 0.35; const r = 1 + R() * 2; g.beginPath(); g.arc(R() * S, S * 0.5 + R() * S * 0.5, r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    const n = 8, p = S / n, L = Array.from({ length: n }, () => 0.42 + R() * 0.42);
    for (const [col, d, w] of [["rgba(70,25,10,0.35)", 4, 0.42], [c[1], 0, 0.42]]) {
      g.fillStyle = col; g.fillRect(0, 0, S, S * 0.36 + d);
      for (let i = 0; i < n; i++) { const x = (i + 0.5) * p; g.beginPath(); g.moveTo(x - p * 0.72, S * 0.34 + d); g.quadraticCurveTo(x - p * w, S * 0.38 + d, x - p * w, S * L[i] - p * 0.4 + d); g.arc(x, S * L[i] - p * 0.4 + d, p * w, Math.PI, 0, true); g.quadraticCurveTo(x + p * w, S * 0.38 + d, x + p * 0.72, S * 0.34 + d); g.fill(); }
    }
    g.strokeStyle = c[2]; g.lineWidth = 2; g.lineCap = "round"; for (let i = 0; i < n; i++) { const x = (i + 0.32) * p; g.beginPath(); g.moveTo(x, S * 0.3); g.lineTo(x, S * L[i] - p * 0.45); g.stroke(); }
    const gr = g.createLinearGradient(0, 0, 0, S * 0.2); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); g.fillStyle = gr; g.fillRect(0, 0, S, S * 0.2);
  },
  // nacre : reflets qui glissent d'une teinte à l'autre, stries de coquillage
  nacre: (g, S, c) => {
    shade(g, S, c, (u, v) => u + 0.13 * Math.sin(v * TAU) + 0.07 * Math.sin((u * 2 + v) * TAU) + 0.04 * Math.sin((v * 3 - u) * TAU) + 1);
    g.lineWidth = 0.8; for (let k = -2; k < 22; k++) { g.strokeStyle = k % 2 ? "rgba(255,255,255,0.5)" : "rgba(150,110,170,0.16)"; g.beginPath(); for (let x = 0; x <= S; x += 4) g.lineTo(x, k * S / 16 + 7 * Math.sin(x / S * TAU) + 3 * Math.sin(x / S * TAU * 2)); g.stroke(); }
  },
  // éclats de sucre coloré sertis d'un filet doré
  vitrail: (g, S, c, R) => { const P = c.slice(1).map(rgb), lead = rgb(c[0]); cells(g, S, R, 22, (a, b, w) => { const e = b - a; if (e < 3) return lead; const k = 0.8 + 0.3 * Math.min(1, e / 16), q = P[w % P.length]; return [q[0] * k, q[1] * k, q[2] * k]; }); },
  // reflets du soleil au fond d'un lagon
  lagon: (g, S, c, R) => { const A = rgb(c[0]), B = rgb(c[1]), C = rgb(c[2]); cells(g, S, R, 20, (a, b) => { const e = Math.max(0, 1 - (b - a) / 9), d = Math.min(1, a / 22), k = e * e; return [0, 1, 2].map(j => A[j] + (B[j] - A[j]) * d + (C[j] - A[j]) * k * 0.85); }); },
  // rideaux d'aurore
  aurore1: (g, S, c) => shade(g, S, c, (u, v) => v * 1 + 0.16 * Math.sin(u * TAU + Math.sin(v * TAU)) + 0.05 * Math.sin(u * TAU * 5) + 1),
  // rubans de vent, filets dorés
  rubans: (g, S, c) => {
    const wind = u => 0.13 * Math.sin(u * TAU) + 0.05 * Math.sin(u * TAU * 2 + 1);
    shade(g, S, [c[0], c[1], c[2], c[1], c[0], c[0]], (u, v) => v * 2 + 2 * wind(u) + 0.05 * Math.sin((u * 3 + v) * TAU) + 1); g.lineCap = "round";
    for (let i = 0; i < 5; i++) tiled(S, 0, (i % 2 * 0.5 + 0.02 + i * 0.045) * S, (X, Y) => { g.strokeStyle = i % 2 ? c[2] : c[3]; g.lineWidth = i % 2 ? 1.4 : 3; g.beginPath(); for (let x = 0; x <= S; x += 4) g.lineTo(X + x, Y - wind(x / S) * S); g.stroke(); });
  },
  // émail matelassé, coutures et perles dorées
  matelasse: (g, S, c) => {
    const n = 2, p = S / n; shade(g, S, [c[0], c[1]], (u, v) => 0.5 * Math.max(Math.abs((u * n + v * n + 100) % 1 - 0.5), Math.abs((u * n - v * n + 100) % 1 - 0.5)) * 2);
    g.strokeStyle = c[2]; g.lineWidth = 4.5; for (let i = -n; i <= n * 2; i++) { g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p + S, S); g.moveTo(i * p, 0); g.lineTo(i * p - S, S); g.stroke(); }
    for (let j = 0; j <= n * 2; j++) for (let i = 0; i <= n; i++) { const x = (i + (j % 2) * 0.5) * p, y = j * p / 2; g.fillStyle = c[2]; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); g.fillStyle = c[3]; g.beginPath(); g.arc(x - 1.5, y - 1.5, 3, 0, TAU); g.fill(); }
  },
  // carte des constellations
  constellations: (g, S, c, R) => {
    shade(g, S, [c[0], c[1]], (u, v) => 0.5 + 0.28 * Math.sin(u * TAU) + 0.2 * Math.sin((v + u) * TAU));
    for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(255,240,250,${0.25 + R() * 0.6})`; g.fillRect(R() * S, R() * S, 1.1, 1.1); }
    for (let i = 0; i < 6; i++) { let x = (i % 3 + 0.2 + R() * 0.3) * S / 3, y = (Math.floor(i / 3) + 0.25 + R() * 0.3) * S / 2; const L = [[x, y]]; for (let k = 0; k < 4; k++) { x += 8 + R() * 12; y += (R() - 0.5) * 34; L.push([x, y]); }
      tiled(S, 0, 0, (X, Y) => { g.strokeStyle = c[2]; g.lineWidth = 1.5; g.beginPath(); for (const [a, b] of L) g.lineTo(X + a, Y + b); g.stroke(); L.forEach(([a, b], k) => { const r = k % 2 ? 2.8 : 5.4; g.fillStyle = k % 2 ? c[2] : c[3]; g.beginPath(); for (let q = 0; q < 8; q++) { const w = q * TAU / 8, l = q % 2 ? r * 0.4 : r * 1.35; g.lineTo(X + a + Math.sin(w) * l, Y + b - Math.cos(w) * l); } g.fill(); }); }); }
  },
  // gaufrette croustillante
  gaufre: (g, S, c, R) => {
    const n = 6, p = S / n; g.fillStyle = c[0]; g.fillRect(0, 0, S, S);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * p + 3, y = j * p + 3, w = p - 6; g.fillStyle = c[1]; g.fillRect(x, y, w, w); g.fillStyle = c[2]; g.fillRect(x, y, w, 3); g.fillRect(x, y, 3, w); g.fillStyle = c[3]; g.fillRect(x + 3, y + w - 1.5, w - 3, 1.5); g.fillRect(x + w - 1.5, y + 3, 1.5, w - 3); if (R() < 0.28) { g.fillStyle = c[4]; g.beginPath(); g.arc(x + w / 2, y + w / 2, w * 0.36, 0, TAU); g.fill(); g.fillStyle = "rgba(255,255,255,0.55)"; g.beginPath(); g.arc(x + w * 0.4, y + w * 0.38, w * 0.1, 0, TAU); g.fill(); } }
  },
});
// id : [motif, couleurs, rugosité, métal, lueur (couleur ou null), intensité de la lueur]
const COAT_DEF = {
  // deuxième vague : motifs peints dans sugarAtelierMotifs.js
  s1_tweed: ["atelier", ["#ffffff"], 0.92, 0.02], s1_courrier: ["atelier", ["#ffffff"], 0.7, 0.02], s1_vermicelles: ["atelier", ["#ffffff"], 0.24, 0.05],
  s1_marbreglace: ["atelier", ["#ffffff"], 0.42, 0.03], s1_billesgomme: ["atelier", ["#ffffff"], 0.18, 0.06], s1_fuselage: ["atelier", ["#ffffff"], 0.32, 0.3],
  s1_porcelaine: ["atelier", ["#ffffff"], 0.12, 0.06], s1_dentelle: ["atelier", ["#ffffff"], 0.55, 0.04], s1_carpe: ["atelier", ["#ffffff"], 0.26, 0.2],
  s1_papillon: ["atelier", ["#ffffff"], 0.34, 0.12], s1_sirop: ["atelier", ["#ffffff"], 0.14, 0.1, "#ffffff", 0.3], s1_partie: ["atelier", ["#ffffff"], 0.4, 0.15, "#ffffff", 0.3],
  s1_coffre: ["atelier", ["#ffffff"], 0.34, 0.55], s1_miel: ["atelier", ["#ffffff"], 0.16, 0.12, "#ffffff", 0.3], s1_orage: ["atelier", ["#ffffff"], 0.4, 0.15, "#ffffff", 0.3],
  s1_voielactee: ["atelier", ["#ffffff"], 0.28, 0.2, "#ffffff", 0.3], s1_laque: ["atelier", ["#ffffff"], 0.14, 0.45, "#ffffff", 0.3], s1_mirage: ["atelier", ["#ffffff"], 0.1, 0.5, "#ffffff", 0.3],
  s1_rubanfraise: ["hearts", ["#eb5187","#ffb8de","#fef9ed","#8a4495","#fef9ed","#ffb8de"], 0.26, 0.17],
  s1_sucette: ["guimauve", ["#8a4495","#fef9ed","#ffb8de","#eb5187","#fef9ed","#ffb8de"], 0.26, 0.17],
  s1_matcha: ["boba", ["#217961","#a1e8b0","#fff6c2","#693948","#fff6c2","#a1e8b0"], 0.26, 0.17],
  s1_perles: ["sorbet", ["#693948","#a1e8b0","#fff6c2","#217961"], 0.26, 0.17],
  s1_pixelchat: ["kitty", ["#361864","#7449ed","#fb70c6","#52eeff","#fb70c6","#7449ed"], 0.26, 0.17, "#ffffff", 0.22],
  s1_vinyle: ["rubans", ["#361864","#7449ed","#fb70c6","#52eeff"], 0.26, 0.17],
  s1_neons: ["aurore1", ["#361864","#7449ed","#fb70c6","#52eeff"], 0.26, 0.17, "#ffffff", 0.22],
  s1_sakuralac: ["matelasse", ["#a02148","#f987a9","#fff1de","#632461"], 0.26, 0.17],
  s1_petale: ["petals", ["#632461","#fff1de","#f987a9","#a02148","#fff1de","#f987a9"], 0.26, 0.17],
  s1_coton: ["nuages", ["#353066","#9586e8","#eadbff","#fff3ae"], 0.26, 0.17],
  s1_constell: ["constellations", ["#353066","#9586e8","#fff3ae","#eadbff"], 0.26, 0.17, "#ffffff", 0.22],
  s1_meduse: ["nacre", ["#095c84","#36c9cb","#bdf9fa","#ec90d6","#bdf9fa","#36c9cb"], 0.26, 0.17],
  s1_corail: ["lagon", ["#36c9cb","#095c84","#bdf9fa"], 0.26, 0.17, "#ffffff", 0.22],
  s1_rubanrouge: ["laced", ["#3b152c","#ac2441","#fff1e3","#e299a5","#fff1e3","#ac2441"], 0.26, 0.17, "#ffffff", 0.22],
  s1_cendre: ["matelasse", ["#3b152c","#ac2441","#fff1e3","#e299a5"], 0.26, 0.17],
  // passe bonus (niveaux 101 à 200)
  s1_givreboreal: ["nacre",["#14244d","#25c7b3","#8a6be0","#dffff8","#3fe6cf"],0.14,0.35,"#ffffff",0.18],
  s1_cassisglace: ["sorbet",["#3b1d52","#8a3f9e","#ff8fc6","#ffe9f6"],0.26,0.17],
  s1_cuirdenuit: ["matelasse",["#101119","#2b2e42","#f2c04e","#fff0c2"],0.3,0.3],
  s1_braisecouchant: ["aurore1",["#5a1f3d","#f0743a","#ffcf5c","#ffe3a0"],0.24,0.2,"#ffffff",0.2],
  s1_orblanc: ["kintsugi",["#fffaf0","#f2c04e"],0.2,0.35,"#ffb020",0.15],
  s1_mentheroyale: ["matelasse",["#14584f","#2f9e86","#f4f1e0","#a8efd6"],0.22,0.22],
  s1_citronnade: ["guimauve",["#4cc6f5","#fffef2","#ffe05a","#35b6f0","#fffef2","#ffe05a"],0.24,0.1],
  s1_coeurnoir: ["hearts",["#17101f","#ff4f97","#ffc2db","#3a2040","#ffc2db","#ff4f97"],0.26,0.17,"#ffffff",0.2],
  s1_perlestaro: ["boba",["#6a4aa0","#c9a8f0","#fff0fa","#3f2670","#fff0fa","#c9a8f0"],0.26,0.17],
  s1_jadeimperial: ["marble",["#1f8a68","#8ff0c8","#0c4a3a"],0.1,0.25],
  s1_circuitcitron: ["circuit",["#14161c","#b6ff1f"],0.35,0.5,"#b6ff1f",0.9],
  s1_pechepixel: ["pixel",["#fff0e6","#ffb38f","#ff7a6b","#ffd9c4","#ff9a5c"],0.4,0.1],
  s1_hortensias: ["petals",["#2b2f78","#dcd6ff","#7f9cff","#4f72d8","#dcd6ff","#c6b8ff"],0.26,0.17],
  s1_papierlanterne: ["vitrail",["#191530","#ff8a3a","#c83a2a","#ffb45c","#f2c04e","#3a1c48"],0.3,0.1,"#ffffff",0.3],
  s1_astres: ["constellations",["#171c48","#3b3a9a","#fff3b8","#f0a8d0"],0.24,0.2,"#ffffff",0.25],
  s1_siestementhe: ["nuages",["#3f9a80","#a6ead0","#f4fffa","#ffe3cf"],0.3,0.1],
  s1_abyssal: ["lagon",["#0f5a5c","#0b2b34","#b8ffe9"],0.14,0.25,"#ffffff",0.3],
  s1_ecaillecorail: ["scales",["#c2413f","#ff7a5c","#ffd0b4"],0.3,0.25,"#ff8a6a",0.15],
  s1_soiegrenat: ["laced",["#5e0a1c","#a8122f","#f0c9a4","#e0405a","#f0c9a4","#a8122f"],0.2,0.25,"#ffffff",0.15],
  s1_coutureor: ["kintsugi",["#17141f","#f0c9a4"],0.22,0.6,"#f0a860",0.25],
  s1_ornoir: ["constellations", ["#140f35","#472d7a","#ffc85d","#72e7ff"], 0.26, 0.17, "#ffffff", 0.22],
  camodesert: ["camo", ["#c8a878", "#a8865a", "#e0cca0", "#8a6a40"], 0.8, 0.1], rouille: ["noise", ["#8a4a20", "#5a2a10", "#b86a30", "#3a1a08"], 0.95, 0.3],
  bois: ["wood", ["#8a5a30", "#6a4020", "#a8703a"], 0.45, 0.05], marbre: ["marble", ["#ece8e0", "#9a968e", "#c8c4bc"], 0.22, 0.05],
  chromenoir: [null, ["#15171a"], 0.12, 1], dragon: ["scales", ["#3a0a0a", "#5a0e0e", "#ff5a1a"], 0.4, 0.3, "#ff4a10", 0.7], toxique: ["noise", ["#2a3a1a", "#7cff3a", "#3a5a1a"], 0.6, 0.1, "#7cff3a", 0.5],
  camoneige: ["camo", ["#eef2f6", "#c4ccd4", "#8a96a0", "#ffffff"], 0.8, 0.05],
  bonbon: ["stripes", ["#f4f0ec", "#e0283c"], 0.35, 0.1], pixel: ["pixel", ["#3a8aff", "#ff3a8a", "#ffe03a", "#3ad87a", "#1a1a2a"], 0.5, 0.1], leopard: ["leopard", ["#e0b060", "#2a1a0a", "#8a5a20"], 0.6, 0.05],
  flammes: ["flames", ["#111114", "#ff9a20", "#ff3a10"], 0.5, 0.3, "#ff6a10", 0.6], eclair: ["lightning", ["#141a3a", "#fff23a"], 0.4, 0.3, "#fff23a", 1.1], vagues: ["waves", ["#1a6ab8", "#7ad0ff"], 0.35, 0.2],
  damier: ["checker", ["#f4f4f0", "#141414"], 0.5, 0.1], aurore: ["gradient", ["#0a2a3a", "#2aff9a", "#8a3aff", "#0a1a3a"], 0.3, 0.3, "#3affb0", 0.35],
  s0_bronze: [null, ["#b0703a"], 0.3, 0.95], s0_argent: [null, ["#d8dde2"], 0.18, 1], s0_circuit: ["circuit", ["#0a1230", "#7af0ff"], 0.35, 0.5, "#7af0ff", 1.4],
  s0_braise: ["embers", ["#120a08", "#ff7a20"], 0.8, 0.2, "#ff6a10", 1.2], s0_givre: ["frost", ["#bfe6ff", "#ffffff"], 0.15, 0.3, "#9fdcff", 0.3],
  s0_jade: ["marble", ["#1a7a5a", "#5ad8a0", "#0a4a3a"], 0.12, 0.2], s0_rubis: ["facets", ["#8a0a1a", "#c81a3a", "#ff4a6a", "#5a0a10"], 0.08, 0.4, "#ff1a3a", 0.25],
  s0_nebuleuse: ["nebula", ["#06061a", "#ff3ab8", "#3a8aff", "#8a3aff"], 0.3, 0.3, "#ffffff", 0.5], s0_tigre: ["tiger", ["#e8892a", "#161616"], 0.5, 0.15],
  s0_camoneige: ["digicamo", ["#e8eef4", "#9aa8b8", "#5a6a7a", "#ffffff"], 0.7, 0.1], s0_dorenoir: ["kintsugi", ["#0c0c0e", "#ffc840"], 0.25, 0.85, "#ffb020", 0.4],
  s0_prisme: ["gradient", ["#ff3a3a", "#ffe03a", "#3aff6a", "#3ab4ff", "#a23aff", "#ff3ab8"], 0.12, 0.8, "#ffffff", 0.25],
  s1_guimauve: ["guimauve", ["#ff9fc2", "#fff4f4", "#8fdcc8", "#fff4f4"], 0.62, 0.02], s1_menthe: ["berlingot", ["#7fd8c2", "#ffffff", "#2fa98f", "#4fb8a2"], 0.24, 0.08],
  s1_dragee: ["dragees", ["#b76a9a", "#ff9ec0", "#8fe0d0", "#ffe09a", "#c3a6f2", "#fff3ee"], 0.2, 0.08], s1_nuage: ["nuages", ["#52b4e0", "#a5e0ee", "#ffe2ee", "#e79cc0"], 0.5, 0.04],
  s1_framboise: ["sorbet", ["#d42a68", "#f4709c", "#ffe0d8", "#7c1238"], 0.42, 0.04], s1_caramel: ["coulure", ["#f9e2b8", "#a8501a", "#f2a550", "#d8a868"], 0.16, 0.12],
  s1_nacre: ["nacre", ["#f7eef4", "#ffc4dc", "#cfe9ff", "#c2f1dd", "#e0ccff"], 0.13, 0.42, "#ffffff", 0.08], s1_vitrail: ["vitrail", ["#f3c65a", "#ff6d9e", "#45c6c0", "#ffb35a", "#8f7be8", "#ffd9e6"], 0.12, 0.3, "#ffffff", 0.22],
  s1_aurore: ["aurore1", ["#ff7fb0", "#ffd37e", "#59d6c6", "#7f7fe8"], 0.22, 0.35, "#ffffff", 0.3], s1_zephyr: ["rubans", ["#2ba6b8", "#8ae2dc", "#ffffff", "#ffd36e"], 0.25, 0.25],
  s1_rosedore: ["matelasse", ["#ffc6d8", "#e0608e", "#f0b848", "#fff2c4"], 0.18, 0.25], s1_celeste: ["constellations", ["#2b2a7a", "#8a4bb4", "#ffd98a", "#ffffff"], 0.24, 0.3, "#ffffff", 0.55],
  s1_gaufrette: ["gaufre", ["#e8ad58", "#c47a30", "#94521c", "#f7cf86", "#e05c8c"], 0.66, 0.03], s1_lagon: ["lagon", ["#1fb4c4", "#0f7fa8", "#e8fff4"], 0.1, 0.25, "#ffffff", 0.16],
};
Object.assign(COAT_DEF, V3_MATIERES); Object.assign(COAT_DEF, IDEES_MATIERES);
const coatCanvas = new Map();
// « Fuselage riveté » porte un texte. Sa police vient d'Internet : pas encore là, le texte est peint avec une autre. Cette image-là ne sert
// qu'à la session en cours. (Une police jamais déclarée répond « prête » à check : on vérifie aussi qu'elle est connue.)
const rajdhani = () => { const F = document.fonts; return [...F].some(f => /Rajdhani/.test(f.family)) && F.check("800 26px Rajdhani", "S1·07"); };
/** Image du motif d'un revêtement (pour la texture et pour l'aperçu dans les menus). */
function coatCanvasOf(id) {
  if (coatCanvas.has(id)) return coatCanvas.get(id);
  const D = COAT_DEF[id]; if (!D || !D[0]) return null;
  if (D[0] === "atelier") { const c = atelierMotif(id); if (id === "s1_fuselage") c.sansPolice = !rajdhani(); if (id === "i_pull" || id === "i_ticket") c.sansPolice = true; coatCanvas.set(id, c); return c; }
  const c = document.createElement("canvas"); c.width = c.height = 128; const R = seeded([...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
  PAINT[D[0]](c.getContext("2d"), 128, D[1], R); coatCanvas.set(id, c); return c;
}
/** Arrière-plan CSS d'un revêtement (pastille des menus). Gardé : le motif ne change pas (avant : image PNG
 *  réencodée à chaque affichage d'une pastille, ~8 ms chacune). */
const coatCss = new Map();
// Pastilles gardées sur le disque, toutes dans une seule entrée : relire les motifs depuis la carte graphique prenait 0,6 s à CHAQUE
// lancement. L'empreinte des fichiers qui dessinent les motifs (tools/build-client.js) fait tout repeindre dès que l'un d'eux change.
const SWATCH_ART = typeof __PORTRAITS__ === "undefined" ? "" : __PORTRAITS__, SWATCH_KEY = "pastilles";
const swatchDisk = new Map(), swatchSizes = new Set(); let swatchTimer = 0; // bonnes à garder ; tailles des motifs peints
const swatchOf = c => `url(${c.toDataURL()}) center/cover`;
/** Au tout début du lancement : les pastilles d'une session passée. Pas arrivées à temps : peintes comme la première fois. */
export async function loadCoatSwatches() {
  const disk = SWATCH_ART ? await cacheGet("img", SWATCH_KEY).catch(() => null) : null;
  if (!disk || disk.art !== SWATCH_ART || !Array.isArray(disk.list)) return;
  for (const [id, css] of disk.list) if (COAT_DEF[id] && typeof css === "string") { swatchDisk.set(id, css); if (!coatCss.has(id)) coatCss.set(id, css); }
}
/** Une seule écriture, une fois les menus remplis, dans un temps libre. Une pastille vide (motif perdu par la carte graphique) n'est jamais
 *  gardée : on compare à une toile vide de chaque taille, les anciens motifs font 128 points et ceux de l'atelier 256. */
function keepCoatSwatches() {
  if (!SWATCH_ART || swatchTimer) return;
  swatchTimer = setTimeout(() => (window.requestIdleCallback || setTimeout)(() => {
    swatchTimer = 0; const vides = new Set(["url(data:,) center/cover"]);
    for (const s of swatchSizes) { const c = document.createElement("canvas"); c.width = c.height = s; vides.add(swatchOf(c)); }
    cachePut("img", SWATCH_KEY, { art: SWATCH_ART, list: [...swatchDisk].filter(([, css]) => !vides.has(css)) }).catch(() => {});
  }, { timeout: 4000 }), 1500);
}
export function coatSwatchCss(id) {
  if (coatCss.has(id)) return coatCss.get(id);
  const D = COAT_DEF[id]; if (!D) return null;
  const c = coatCanvasOf(id), css = c ? swatchOf(c) : D[1][0];
  coatCss.set(id, css); if (c && !c.sansPolice) { swatchDisk.set(id, css); swatchSizes.add(c.width); keepCoatSwatches(); } return css;
}
const coatMaps = new Map();
/** Motif d'un revêtement, prêt à poser sur une arme (à part de sa matière : la créer d'avance changerait l'ordre de dessin des pièces). */
export function coatMap(id) {
  if (coatMaps.has(id)) return coatMaps.get(id);
  const cv = coatCanvasOf(id); let map = null; if (cv) { map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; }
  if (map && COAT_DEF[id][0] === "atelier") map.anisotropy = 4; // comme atelierLife : trop tard une fois l'image envoyée
  coatMaps.set(id, map); return map;
}
/** Immeuble : les fenêtres allumées sont une image à part, qui saute d'une fenêtre toutes les trois secondes. */
function fenetres(mat) {
  const t = new THREE.CanvasTexture(lumieres()); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  mat.emissive.set(0xffffff); mat.emissiveMap = t; mat.emissiveIntensity = 0.85; mat.onBeforeRender = () => { const k = Math.floor(performance.now() / 3000); t.offset.set((k * 3 % 8) / 8, (k % 4) / 4); };
}
/** Le pull porte le prénom d'un pote, le ticket les vrais achats : on repeint ces deux motifs quand on les apprend. */
export function majIdees(amis, achats) {
  if (!infosIdees(amis, achats)) return;
  for (const id of ["i_pull", "i_ticket"]) { const vieux = coatCanvas.get(id); if (!vieux) continue; coatCanvas.delete(id); coatCss.delete(id); const neuf = coatCanvasOf(id); vieux.getContext("2d").drawImage(neuf, 0, 0); coatCanvas.set(id, vieux); vieux.sansPolice = true; const m = coatMaps.get(id); if (m) m.needsUpdate = true; }
}
export function coatMaterial(id) {
  if (!id || id === "none") return null;
  if (coatCache.has(id)) return coatCache.get(id);
  const std = o => new THREE.MeshStandardMaterial(o); let mat = null;
  if (COAT_DEF[id]) {
    const [pat, cols, rough, metal, glow, gi] = COAT_DEF[id], map = coatMap(id);
    mat = std({ color: pat ? 0xffffff : cols[0], map, roughness: rough, metalness: metal, ...(glow ? { emissive: glow, emissiveIntensity: gi, emissiveMap: map } : {}) });
    if (pat === "atelier") atelierLife(mat, id); if (id === "i_immeuble") fenetres(mat);
  }
  switch (id) {
    case "camo_foret": mat = std({ roughness: 0.8, metalness: 0.1, map: coatTex((g, S) => { g.fillStyle = "#4a5a32"; g.fillRect(0, 0, S, S); blobs(g, 40, S, ["#2e3a1e", "#6a6a3a", "#3a2a1a"], 8, 22); }) }); break;
    case "camo_urbain": mat = std({ roughness: 0.75, metalness: 0.15, map: coatTex((g, S) => { g.fillStyle = "#8a8e94"; g.fillRect(0, 0, S, S); for (let i = 0; i < 60; i++) { g.fillStyle = ["#4a4e54", "#c8ccd0", "#2a2c30"][i % 3]; g.fillRect(Math.floor(Math.random() * 16) * 8, Math.floor(Math.random() * 16) * 8, 8 + Math.floor(Math.random() * 3) * 8, 8 + Math.floor(Math.random() * 2) * 8); } }) }); break;
    case "carbone": mat = std({ roughness: 0.35, metalness: 0.5, map: coatTex((g, S) => { for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) { g.fillStyle = (x + y) / 8 % 2 ? "#1a1c1e" : "#2c2f33"; g.fillRect(x, y, 8, 8); g.fillStyle = "rgba(255,255,255,0.06)"; g.fillRect(x, y, 8, 2); } }) }); break;
    case "or": mat = std({ color: 0xffc840, roughness: 0.22, metalness: 1 }); break;
    case "diamant": mat = std({ roughness: 0.05, metalness: 0.3, color: 0xbfe8ff, emissive: 0x2a6a8a, emissiveIntensity: 0.35, map: coatTex((g, S) => { g.fillStyle = "#cfefff"; g.fillRect(0, 0, S, S); for (let i = 0; i < 40; i++) { g.fillStyle = `hsla(${190 + Math.random() * 40},80%,${70 + Math.random() * 25}%,0.8)`; g.beginPath(); const x = Math.random() * S, y = Math.random() * S, r = 6 + Math.random() * 14; g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.fill(); } }) }); break;
    case "neon": { const t = coatTex((g, S) => { g.fillStyle = "#000"; g.fillRect(0, 0, S, S); g.strokeStyle = "#fff"; g.lineWidth = 2; for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(0, Math.random() * S); g.lineTo(S, Math.random() * S); g.stroke(); } });
      mat = std({ color: 0x15161a, roughness: 0.4, metalness: 0.4, emissive: 0x3ad8ff, emissiveIntensity: 1.6, emissiveMap: t }); break; }
    case "lave": { const t = coatTex((g, S) => { g.fillStyle = "#000"; g.fillRect(0, 0, S, S); g.strokeStyle = "#fff"; g.lineWidth = 3; for (let i = 0; i < 14; i++) { g.beginPath(); let x = Math.random() * S, y = Math.random() * S; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); } });
      mat = std({ color: 0x1c1410, roughness: 0.9, metalness: 0.1, emissive: 0xff5a10, emissiveIntensity: 1.8, emissiveMap: t }); break; }
    case "cerise": mat = std({ roughness: 0.5, map: coatTex((g, S) => { g.fillStyle = "#f8d8e4"; g.fillRect(0, 0, S, S); for (let i = 0; i < 26; i++) { const x = Math.random() * S, y = Math.random() * S; g.fillStyle = ["#f08ab0", "#ffffff", "#e05a8a"][i % 3]; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.26) * 4, y + Math.sin(k * 1.26) * 4, 3.5, 2.2, k * 1.26, 0, Math.PI * 2); g.fill(); } } }) }); break;
    case "arcenciel": mat = std({ roughness: 0.35, metalness: 0.2, map: coatTex((g, S) => { const gr = g.createLinearGradient(0, 0, S, S); ["#ff3a3a", "#ff9a2a", "#ffe02a", "#3ad85a", "#2a8aff", "#8a3aff"].forEach((c, i, a) => gr.addColorStop(i / (a.length - 1), c)); g.fillStyle = gr; g.fillRect(0, 0, S, S); }) }); break;
    case "zebre": mat = std({ roughness: 0.6, map: coatTex((g, S) => { g.fillStyle = "#f4f4f0"; g.fillRect(0, 0, S, S); g.fillStyle = "#141414"; for (let y = -S; y < S * 2; y += 14) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + Math.sin(x * 0.1 + y) * 6); g.lineTo(S, y + 6); for (let x = S; x >= 0; x -= 8) g.lineTo(x, y + 6 + Math.sin(x * 0.12 + y) * 4); g.fill(); } }) }); break;
    case "galaxie": { const t = coatTex((g, S) => { const gr = g.createRadialGradient(S * 0.4, S * 0.5, 4, S / 2, S / 2, S * 0.7); gr.addColorStop(0, "#8a3aff"); gr.addColorStop(0.5, "#2a1a6a"); gr.addColorStop(1, "#05051a"); g.fillStyle = gr; g.fillRect(0, 0, S, S); for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${Math.random()})`; g.fillRect(Math.random() * S, Math.random() * S, 1.2, 1.2); } });
      mat = std({ map: t, roughness: 0.3, metalness: 0.3, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }); break; }
    case "damas": mat = std({ roughness: 0.3, metalness: 0.85, map: coatTex((g, S) => { for (let y = 0; y < S; y++) { const v = 120 + 60 * Math.sin(y * 0.35 + Math.sin(y * 0.07) * 4); g.fillStyle = `rgb(${v},${v},${v + 8})`; g.fillRect(0, y, S, 1); } }) }); break;
  }
  if (mat) mat.userData.coat = id;
  coatCache.set(id, mat); return mat;
}
export function makeItem(kind, mods = [], coat = null) {
  const m = mats(), g = new THREE.Group(), build = BUILDERS[kind];
  const data = build ? build(g, m) || {} : {};
  addMods(g, data, mods, m);
  const cm = coatMaterial(coat);
  if (cm) { const coatable = new Set([m.metal, m.steel, m.poly, m.wood, m.olive, m.tan, m.green, m.white, m.red, m.gold, m.darkGold, m.s1Pink, m.s1Turq, m.s1Mint, m.s1Cream]); g.traverse(o => { if (o.isMesh && coatable.has(o.material)) { o.material = cm; if (cm.userData.atelier && ANIMATED.has(o.name)) o.geometry = atelierWrap(o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); } }); }
  bake(g, kind + "|" + mods.join(",") + "|" + (cm ? coat : ""));
  g.userData = {
    kind, muzzle: new THREE.Vector3(...(data.muzzle || [0, 0, 0.2])), fore: data.fore ?? null,
    port: data.port ? new THREE.Vector3(...data.port) : null, scope: !!data.scope,
    mag: g.getObjectByName("mag") || null, pump: g.getObjectByName("pump") || null, bolt: g.getObjectByName("bolt") || null, payload: g.getObjectByName("payload") || null, liquid: g.getObjectByName("liquid") || null, spin: g.getObjectByName("spin") || null,
  };
  for (const k of ["mag", "pump", "bolt", "payload"]) { const o = g.userData[k]; if (o) o.userData.home = o.position.clone(); }
  if (kind === "breadstick") {
    let last = 5;
    const mesh = g.children[0];
    const whole = mesh.geometry;
    g.userData.wear = n => {
      if(!Number.isInteger(n) || n===last || n<1 || n>5)return;
      last=n;
      const key="breadstick.cut."+n;
      if(n<5 && !bakeCache.has(key)){
        const slice=new THREE.Group();
        baguette(slice,m,n);bake(slice,key);
      }
      mesh.geometry=n===5 ? whole : bakeCache.get(key)[0].geo;
      g.userData.muzzle.z=.17*n;
    };
  }
  return g;
}

/** Les modèles déployés sont distincts de la version tenue en main. */
export function makeFixtureItem(kind){
  if (kind !== "chair") return makeItem(kind);
  const g = new THREE.Group();
  gardenChair(g,mats(),true); bake(g,"chair.open");
  return g;
}

/** Petites icônes (SVG ou emoji) pour l'inventaire. */
const SVG = {
  pistol: '<svg viewBox="0 0 40 24"><path d="M4 6h30v6H16l-2 9H8l2-9H4z" fill="currentColor"/></svg>',
  rifle: '<svg viewBox="0 0 60 24"><path d="M2 8h10l2-2h30v3h12v3H44v2h-6l-1 8h-5l1-8H22l-3 7h-5l2-7H2z" fill="currentColor"/></svg>',
  shotgun: '<svg viewBox="0 0 60 24"><path d="M2 9h14l3-2h39v3H40v3h-8v-2H20l-4 10h-6l3-9H2z" fill="currentColor"/></svg>',
  sniper: '<svg viewBox="0 0 64 24"><path d="M2 10h12l2-2h46v3H34v2h-6l-2 8h-5l2-8H16l-3 6H8l2-6H2zM22 3h12v4H22z" fill="currentColor"/></svg>',
  smg: '<svg viewBox="0 0 48 24"><path d="M2 7h34v3h8v3H30v8h-5v-8H16l-2 6H9l2-6H2z" fill="currentColor"/></svg>',
  rpg: '<svg viewBox="0 0 64 24"><path d="M2 8h48l10-3v14l-10-3H30v6h-5v-6H16v6h-5v-6H2z" fill="currentColor"/></svg>',
};
const SWEET_ICONS = {
  s1_dragees: '<svg viewBox="0 0 60 30"><circle cx="24" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="22" cy="10" r="2" fill="#ff9ccd"/><circle cx="26.500" cy="9" r="2" fill="#55d6d9"/><circle cx="24" cy="5.500" r="1.700" fill="#ffd27a"/><path d="M3 16h38v-1l8-3v11l-8-3v-1H26l-2 8h-6l2-8h-7l-3 5H3z" fill="currentColor"/><ellipse cx="55" cy="17" rx="3.500" ry="2.500" fill="#ff9ccd"/></svg>',
  s1_bulles: '<svg viewBox="0 0 60 30"><path d="M3 11h26v3h6v4h-6v2h-9l-2 8h-6l2-8H9l-2 4H3z" fill="currentColor"/><circle cx="41" cy="16" r="7" fill="none" stroke="#ffd27a" stroke-width="2"/><circle cx="53" cy="9" r="4.500" fill="#7be9f2" fill-opacity=".35" stroke="#ff9ad6" stroke-width="1.300"/><circle cx="54" cy="21" r="2.500" fill="none" stroke="#7be9f2" stroke-width="1.200"/></svg>',
};
export function itemIcon(kind) {
  const map = { pistol: SVG.pistol, pistol_sil: SVG.pistol, revolver: SVG.pistol, charge: SVG.pistol, smg: SVG.smg, smg_sil: SVG.smg, ar: SVG.rifle, ak: SVG.rifle,
    lmg: SVG.rifle, ricochet: SVG.rifle, shotgun: SVG.shotgun, tacshotgun: SVG.shotgun, sniper_tac: SVG.sniper, sniper_heavy: SVG.sniper, rpg: SVG.rpg,
    flamethrower: "🔥", dmr: SVG.sniper, burst: SVG.rifle, doublebarrel: SVG.shotgun, crossbow: "🏹", axe: "🪓", machete: "🗡️", grenadelauncher: SVG.rpg, chicken: "🐔", sausage: "🌭", pillow: "🛏️", knife: "🔪", bat: "🏏", baton: "⚡", pan: "🍳", grenade: "💣", bandage: "🩹", kit: "➕", fists: "✊",
    nanmidas: '<svg viewBox="0 0 40 24"><path d="M2 6h36v5H16l-2 10H8l2-10H2z" fill="#e0b040"/></svg>', uzi: SVG.smg, dualuzi: '<svg viewBox="0 0 48 34"><path d="M8 2h30v7h6v3h-6v8h-5v-8H20l-2 6h-6l2-6H8z" fill="currentColor" opacity=".55"/><path d="M2 14h30v7h6v3h-6v9h-5v-9H14l-2 6H6l2-6H2z" fill="currentColor"/></svg>', pulse: '<svg viewBox="0 0 64 28"><path d="M2 10h10l2-3h18v3h6l8-6v20l-8-6h-6v2h-8l-2 7h-6l2-7h-6l-3 3H2z" fill="currentColor"/><path d="M51 7q5 7 0 14M57 4q8 10 0 20" fill="none" stroke="#6fc4ff" stroke-width="2.6" stroke-linecap="round"/></svg>', minigun: SVG.rifle,
    deagle: SVG.pistol, autopistol: SVG.pistol, derringer: SVG.pistol, flaregun: "🧨", pdw: SVG.smg, vector: SVG.smg, bullpup: SVG.rifle, battlerifle: SVG.rifle, carbine: SVG.sniper,
    lever: SVG.sniper, autoshotgun: SVG.shotgun, sawedoff: SVG.shotgun, semisniper: SVG.sniper, antimat: SVG.sniper, hmg: SVG.rifle, musket: SVG.sniper, railgun: SVG.rifle,
    snowball: "❄️", slingshot: "🪃", katana: "⚔️", sledge: "🔨", guitar: "🎸", shovel: "⛏️", molotov: "🍶",
    smoke: "💨", shock: "🌀", shield_small: "🧪", shield_big: "🫙", vest: "🦺", alcohol: "🍾", apple: "🍎", coffee: "☕",
    energybar: "🍫", medspray: "🧴", regenpatch: "💚", adrenaline: "💉", superadrenaline: "⚡",
    chainsaw: "🪚", umbrella: "☂️", boomerang: "🪃", harpoon: "🔱", sticky: "🟢", healnade: "💚", deploy_shield: "🛡️", sensor: "📡", renifleur: "🐽", soda: "🥤",
    dragon:"🐉",drumshot:SVG.shotgun,elephant:SVG.sniper,ducks:"🦆",breadstick:"🥖",chair:"🪑",crt:"📺",extinguisher:"🧯",meatDeluxe:"🥩",meatBomb:"💣",meat: "🍖", steroids: "💪", c4: "🧨", zbow: "🏹", turret: '<svg viewBox="0 0 40 28"><path d="M9 5h19v7H9zM28 7h10v3H28zM16 12h4v6h-4zM17 17l-10 10h4l7-7 7 7h4l-10-10z" fill="currentColor"/></svg>', zombifier: '<svg viewBox="0 0 64 24"><path d="M2 8h44l6-4h8v16h-8l-6-4H30v6h-5v-6H16v6h-5v-6H2z" fill="#7aff3a"/><circle cx="54" cy="12" r="3" fill="#1a1a1a"/></svg>' };
  Object.assign(map, SWEET_ICONS, SWEET_SVG);
  if (ROT_ICONS[kind]) return ROT_ICONS[kind];
  return map[kind] || "·";
}
