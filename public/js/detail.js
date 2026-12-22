// Modèles détaillés (effets avancés, PC puissant) : le feuillage devient de vraies feuilles (cartes découpées qui
// bougent au vent, ombres tachetées au sol), les roues reçoivent des jantes chromées à 5 branches. Ajouté par-dessus le
// décor existant en 2 appels de dessin (instances) : ~40 000 feuilles au maximum sur la carte la plus boisée.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const LEAF = { leaves: 0x3f6b2a, leavesDark: 0x2c4f22 }, SNOW = { leaves: 0xdfe8e4, leavesDark: 0xc8d8d4 };
const MAX_LEAVES = 42000, CELL = 24;
/** Range des objets par zone de 24 m : un InstancedMesh par zone, que la caméra et les ombres peuvent ignorer. */
function byCell(list) { const m = new Map(); for (const d of list) { const k = Math.floor(d.x / CELL) + "," + Math.floor(d.z / CELL); if (!m.has(k)) m.set(k, []); m.get(k).push(d); } return [...m.values()]; }

let leafTex = null, rimGeo = null;
/** Grappe de feuilles pointues avec nervure (nuances de gris, teintées par la couleur de chaque arbre). */
function leafTexture() {
  if (leafTex) return leafTex;
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), R = seeded(7);
  for (let i = 0; i < 11; i++) {
    const x = 18 + R() * 92, y = 18 + R() * 92, l = 22 + R() * 18, w = l * 0.42, v = (150 + R() * 105) | 0;
    g.save(); g.translate(x, y); g.rotate(R() * Math.PI * 2);
    g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -w, l / 2, 0); g.quadraticCurveTo(0, w, -l / 2, 0); g.fill();
    g.strokeStyle = "rgba(0,0,0,0.28)"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-l / 2, 0); g.lineTo(l / 2, 0); g.stroke();
    g.restore();
  }
  leafTex = new THREE.CanvasTexture(c); leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.anisotropy = 4;
  return leafTex;
}
/** Jante pour une roue de rayon 1, axe X : disque, moyeu, 5 rayons (une seule géométrie). */
function rimGeometry() {
  if (rimGeo) return rimGeo;
  const parts = [new THREE.CylinderGeometry(0.64, 0.64, 0.035, 22).rotateZ(Math.PI / 2), new THREE.CylinderGeometry(0.2, 0.25, 0.09, 12).rotateZ(Math.PI / 2).translate(0.035, 0, 0)];
  for (let k = 0; k < 5; k++) parts.push(new THREE.BoxGeometry(0.05, 0.5, 0.11).translate(0.03, 0.3, 0).rotateX(k / 5 * Math.PI * 2));
  return (rimGeo = mergeGeometries(parts.map(g => (g.index ? g.toNonIndexed() : g))));
}

/** Détails d'une carte (groupe à ajouter à la scène). snow : feuillage enneigé. */
export function buildDetail(MAP, { snow = false } = {}) {
  const group = new THREE.Group(); group.name = "modèles détaillés";
  const decor = MAP.decor || [], R = seeded(3), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  // ---- feuillage : cartes de feuilles réparties sur la surface de chaque boule de feuillage ----
  const fol = decor.filter(d => d.type === "sphere" && /^leaves/.test(d.look || ""));
  if (fol.length) {
    const area = fol.reduce((n, d) => n + d.r * d.r, 0), per = Math.min(70, MAX_LEAVES / Math.max(1, area));
    const nOf = d => Math.max(8, Math.round(d.r * d.r * per));
    const time = { value: 0 }, mat = new THREE.MeshLambertMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
    // vent : chaque carte flotte un peu (déplacement en mètres, quelle que soit sa taille)
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = time;
      sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float sw = sin(uTime * 1.6 + ip.x * 0.7 + ip.z * 0.5) * 0.05 + sin(uTime * 3.3 + ip.y * 2.1) * 0.02;
        transformed += vec3(sw, sw * 0.4, sw * 0.7) / max(0.3, length(instanceMatrix[0].xyz));`);
    };
    mat.customProgramCacheKey = () => "feuilles-v1";
    const card = new THREE.PlaneGeometry(0.9, 0.9);
    for (const cell of byCell(fol)) {
    const mesh = new THREE.InstancedMesh(card, mat, cell.reduce((n, d) => n + nOf(d), 0));
    let i = 0;
    for (const d of cell) {
      const base = d.color && !snow ? parseInt(d.color, 16) : (snow ? SNOW : LEAF)[d.look] ?? LEAF.leaves;
      for (let k = 0, n = nOf(d); k < n; k++) {
        const u = R() * 2 - 1, th = R() * Math.PI * 2, rr = Math.sqrt(1 - u * u), rad = d.r * (0.8 + R() * 0.32);
        p.set(d.x + rr * Math.cos(th) * rad * (d.sx || 1), d.y + u * rad * (d.sy || 1), d.z + rr * Math.sin(th) * rad * (d.sz || 1));
        q.setFromEuler(e.set(R() * Math.PI, R() * Math.PI * 2, R() * Math.PI));
        const sc = Math.min(1.4, d.r * (0.5 + R() * 0.35)); s.setScalar(sc);
        mesh.setMatrixAt(i, m4.compose(p, q, s));
        mesh.setColorAt(i++, col.setHex(base).multiplyScalar(0.7 + R() * 0.55 + (u > 0.3 ? 0.15 : 0))); // dessus plus clair
      }
    }
    mesh.castShadow = mesh.receiveShadow = true; mesh.staticShadow = true; mesh.computeBoundingSphere();
    mesh.onBeforeRender = () => { time.value = performance.now() / 1000; };
    group.add(mesh);
    }
  }
  // ---- jantes : des deux côtés de chaque roue (cylindre couché en caoutchouc) ----
  const wheels = decor.filter(d => d.type === "cyl" && d.look === "rubber" && d.axis && d.r > 0.18 && d.r < 0.75);
  if (wheels.length) {
    const chrome = new THREE.MeshStandardMaterial({ color: 0xc4c8d0, metalness: 0.92, roughness: 0.22 });
    for (const cell of byCell(wheels)) {
    const rims = new THREE.InstancedMesh(rimGeometry(), chrome, cell.length * 2);
    let i = 0;
    for (const d of cell) {
      const half = (d.len || 0.3) / 2 + 0.002, ry = (d.axis === "x" ? 0 : -Math.PI / 2) + (d.rotY || 0);
      for (const side of [1, -1]) {
        q.setFromEuler(e.set(0, ry + (side < 0 ? Math.PI : 0), 0));
        p.set(side * half, 0, 0).applyEuler(e.set(0, (d.axis === "x" ? 0 : -Math.PI / 2) + (d.rotY || 0), 0)).add(s.set(d.x, d.y ?? d.r, d.z));
        rims.setMatrixAt(i++, m4.compose(p, q, s.setScalar(d.r)));
      }
    }
    rims.castShadow = false; rims.receiveShadow = true; rims.computeBoundingSphere();
    group.add(rims);
    }
  }
  return group;
}

export function disposeDetail(group) {
  const seen = new Set();
  group.traverse(o => { if (!o.isInstancedMesh) return; o.dispose(); for (const x of [o.material, o.geometry]) if (x !== rimGeo && !seen.has(x)) { seen.add(x); x.dispose(); } });
}
