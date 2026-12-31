// Interrupteurs : zones de la carte privées de courant (plongées dans le noir) et leurs tableaux électriques.
// L'obscurité est appliquée dans les shaders de three.js (matières opaques) : cohérente vu de dedans comme de dehors,
// sans lumière ni passe de rendu en plus, et sans coût quand aucune zone n'est coupée (un seul test par pixel).
// Les voyants des tableaux et les effets transparents (flammes, flashs, fumées) restent visibles dans le noir.
import * as THREE from "three";
import { fuse } from "./surface.js";

const MAX_DARK = 8; // boîtes sombres à la fois (la base lunaire en compte 7)
const DMIN = Array.from({ length: MAX_DARK }, () => new THREE.Vector4()), DMAX = Array.from({ length: MAX_DARK }, () => new THREE.Vector4());
export const darkBounds = { min: DMIN, max: DMAX }; globalThis.__dark = darkBounds; // lu par tools/three-patches.js (16)
const EDGE = 0.25; // fondu au bord d'une zone (m) : plus fin qu'un mur, la face extérieure reste éclairée

let installed = false;
/** À appeler avant toute compilation de matière : ajoute les zones sombres aux shaders de three.js. Les uniformes sont
 *  partagés (mêmes objets Vector4 dans chaque matière) : les modifier suffit, rien à recompiler. */
export function installDarkZones() {
  if (installed) return; installed = true;
  for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k]?.uniforms; if (u) { u.darkMin = { value: DMIN }; u.darkMax = { value: DMAX }; } }
  THREE.ShaderChunk.common += `
uniform vec4 darkMin[ ${MAX_DARK} ];
uniform vec4 darkMax[ ${MAX_DARK} ];
varying vec3 vDarkW;
float darkZone( vec3 p ) {
	if ( darkMin[ 0 ].w <= 0.0 ) return 1.0;
	float d = 0.0;
	for ( int i = 0; i < ${MAX_DARK}; i ++ ) {
		if ( darkMin[ i ].w <= 0.0 ) break;
		vec3 a = p - darkMin[ i ].xyz, b = darkMax[ i ].xyz - p;
		float e = min( min( min( a.x, a.y ), a.z ), min( min( b.x, b.y ), b.z ) );
		d = max( d, clamp( e / darkMax[ i ].w, 0.0, 1.0 ) * darkMin[ i ].w );
	}
	return 1.0 - d;
}
`;
  THREE.ShaderChunk.fog_vertex += `
	vDarkW = transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz );
`;
  THREE.ShaderChunk.opaque_fragment = `
#ifdef OPAQUE
	outgoingLight *= darkZone( vDarkW );
#endif
` + THREE.ShaderChunk.opaque_fragment;
}
// Boîtes sombres « en plus » (événements : le tunnel du train), écrites après celles des zones sans courant
let ZN = 0, EXTRA = [];
function writeExtra() { let i = ZN; for (const x of EXTRA) { if (i >= MAX_DARK) break; if (!(x.k > 0.001)) continue; const b = x.b; DMIN[i].set(b[0], b[1], b[2], x.k); DMAX[i].set(b[3], b[4], b[5], x.e ?? EDGE); i++; } for (; i < MAX_DARK; i++) DMIN[i].w = 0; }
/** list : [{ b: [x0, y0, z0, x1, y1, z1], k: obscurité 0 → 1, e: fondu au bord (m) }] ; vide : plus rien. */
export function setExtraDark(list) { EXTRA = list || []; writeExtra(); }
/** Plus aucune zone sombre (fin de partie, autre carte, salon). */
export function clearDarkZones() { ZN = 0; EXTRA = []; for (const v of DMIN) v.w = 0; }

// Scintillement : coupure (les néons hésitent puis meurent) et retour du courant (ils clignotent avant de tenir)
const OFF = [[0.06, 0.65], [0.12, 0.1], [0.2, 0.8], [0.27, 0.3], [Infinity, 1]];
const ON = [[0.08, 0.25], [0.18, 1], [0.27, 0.1], [0.42, 0.9], [0.52, 0.2], [Infinity, 0]];
const curve = (seq, t) => { for (const [end, v] of seq) if (t < end) return v; return seq[seq.length - 1][1]; };

function stickerTex() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 64; const g = c.getContext("2d");
  g.fillStyle = "#f2c230"; g.beginPath(); g.moveTo(32, 4); g.lineTo(61, 58); g.lineTo(3, 58); g.closePath(); g.fill();
  g.strokeStyle = "#1c1c1c"; g.lineWidth = 4; g.stroke();
  g.fillStyle = "#1c1c1c"; g.beginPath(); g.moveTo(36, 18); g.lineTo(24, 40); g.lineTo(32, 40); g.lineTo(28, 54); g.lineTo(41, 32); g.lineTo(33, 32); g.closePath(); g.fill(); // éclair
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Zones électriques de la carte et leurs tableaux. lamps : lumières ponctuelles du décor [{ light, base }]. */
export function buildPower(scene, MAP, lamps = []) {
  clearDarkZones();
  const zones = new Map(), list = MAP.power || [];
  if (!list.length) return { zones, set() {}, step() {}, near() { return null; }, reset() {} };
  const body = new THREE.MeshStandardMaterial({ color: 0x8c9196, metalness: 0.55, roughness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2e31, metalness: 0.4, roughness: 0.6 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: 0.5 });
  const sticker = new THREE.MeshBasicMaterial({ map: stickerTex(), alphaTest: 0.5 });
  const box = (m, w, h, d, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const inside = (b, p) => p.x > b[0] && p.x < b[3] && p.y > b[1] && p.y < b[4] && p.z > b[2] && p.z < b[5];
  for (const P of list) {
    const { x, y, z, n } = P.sw, g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(n[0], n[1]); scene.add(g); // +z local = face avant
    box(body, 0.52, 0.72, 0.12, 0, 0, 0.06, g); box(dark, 0.44, 0.06, 0.02, 0, -0.22, 0.125, g); // coffret, grille d'aération
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), sticker); st.position.set(-0.1, 0.18, 0.121); g.add(st);
    box(dark, 0.06, 0.2, 0.05, 0.14, 0.02, 0.135, g); // glissière du levier
    const lever = new THREE.Group(); lever.position.set(0.14, 0.02, 0.16); g.add(lever); box(red, 0.04, 0.16, 0.04, 0, 0.08, 0, lever); box(red, 0.09, 0.04, 0.05, 0, 0.16, 0.02, lever);
    // voyant : transparent (donc jamais assombri) — il reste visible dans le noir
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0x3cff6a, transparent: true, opacity: 1 })); led.position.set(-0.16, -0.08, 0.125); g.add(led);
    fuse(lever); fuse(g);
    const myLamps = lamps.filter(l => P.boxes.some(b => inside(b, l.light.position)));
    zones.set(P.id, { P, on: true, s: 0, seq: null, t: 0, lever, led, lamps: myLamps });
  }
  let dirty = true;
  const upload = () => {
    let i = 0;
    for (const Z of zones.values()) { if (Z.s <= 0.001) continue; for (const b of Z.P.boxes) { if (i >= MAX_DARK) break; DMIN[i].set(b[0], b[1], b[2], Z.s * Z.P.k); DMAX[i].set(b[3], b[4], b[5], EDGE); i++; } }
    ZN = i; writeExtra(); // puis les boîtes des événements
    for (const Z of zones.values()) for (const l of Z.lamps) l.light.intensity = l.base * (1 - Z.s * Z.P.k);
  };
  return {
    zones,
    /** Courant rétabli ou coupé (instant : à l'arrivée dans la partie, sans scintillement). */
    set(id, on, instant = false) {
      const Z = zones.get(id); if (!Z || (Z.on === on && !instant)) return;
      Z.on = on; Z.lever.rotation.x = on ? 0 : Math.PI * 0.8; Z.led.material.color.setHex(on ? 0x3cff6a : 0xff3a2a);
      if (instant) { Z.seq = null; Z.s = on ? 0 : 1; } else { Z.seq = on ? ON : OFF; Z.t = 0; }
      dirty = true;
    },
    step(dt) {
      for (const Z of zones.values()) if (Z.seq) { Z.t += dt; Z.s = curve(Z.seq, Z.t); if (Z.t > 0.6) { Z.seq = null; Z.s = Z.on ? 0 : 1; } dirty = true; }
      if (dirty) { dirty = false; upload(); }
    },
    /** Tableau à portée de main (devant soi, à moins de 1,8 m). */
    near(p, yaw) {
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (const Z of zones.values()) {
        const { x, y, z, n } = Z.P.sw, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
        if (d < 1.8 && Math.abs(p.y + 1.35 - y) < 1.2 && (dx * n[0] + dz * n[1]) < 0.05 && (d < 0.6 || (dx * fx + dz * fz) / d > 0.3)) return Z;
      }
      return null;
    },
    reset() { clearDarkZones(); for (const Z of zones.values()) for (const l of Z.lamps) l.light.intensity = l.base; },
  };
}
