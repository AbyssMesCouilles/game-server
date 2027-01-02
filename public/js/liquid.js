// Liquide « physique » des boissons (soins) : la surface reste horizontale quand on incline la bouteille, elle penche et
// clapote quand la bouteille bouge (ressort amorti sur l'accélération), ménisque clair au bord, bulles qui montent,
// lueur. Une coque intérieure coupée par un plan dans le shader : aucune simulation lourde, et rien n'est calculé
// quand la boisson n'est pas dessinée (mise à jour dans onBeforeRender).
import * as THREE from "three";

const _c = new THREE.Vector3();
const VERT_PARS = "#include <common>\nvarying vec3 vLiqW; varying float vLiqY;";
const VERT_MAIN = "#include <worldpos_vertex>\nvLiqY = transformed.y; vLiqW = (modelMatrix * vec4(transformed, 1.0)).xyz;";
const FRAG_PARS = `#include <common>
varying vec3 vLiqW; varying float vLiqY;
uniform vec3 uFill, uN, uSurf, uBase;
uniform float uTime, uGlow;
float liqHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`;

/** Matière d'un liquide (une par bouteille : ses réglages de surface lui sont propres ; le programme est partagé). */
export function liquidMaterial({ color, surface = color, base = color, glow = 0, emissive = color }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0, emissive, emissiveIntensity: glow, side: THREE.DoubleSide });
  const u = m.userData.liq = { uFill: { value: new THREE.Vector3() }, uN: { value: new THREE.Vector3(0, 1, 0) }, uBase: { value: new THREE.Color(base) }, uSurf: { value: new THREE.Color(surface) }, uTime: { value: 0 }, uGlow: { value: glow } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", VERT_PARS).replace("#include <worldpos_vertex>", VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", FRAG_PARS)
      // au-dessus de la surface : rien (on voit l'intérieur de la coque = la surface du liquide)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfloat liqH = dot(vLiqW - uFill, uN);\nif (liqH > 0.0) discard;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = uSurf; else diffuseColor.rgb = mix(mix(uBase, diffuseColor.rgb, smoothstep(-0.018, -0.010, vLiqY)), uSurf, smoothstep(-0.006, 0.0, liqH) * 0.75);")
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nif (!gl_FrontFacing) normal = normalize((viewMatrix * vec4(uN, 0.0)).xyz);")
      // bulles : petites cellules qui montent dans le liquide, et surface plus lumineuse
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nvec3 liqQ = (vLiqW - uFill) * 150.0; liqQ.y -= uTime * 5.0;\nfloat liqB = step(0.94, liqHash(floor(liqQ))) * (1.0 - smoothstep(0.12, 0.24, length(fract(liqQ) - 0.5))) * smoothstep(0.0, 0.01, -liqH);\ntotalEmissiveRadiance += uSurf * (liqB * 1.6 + (gl_FrontFacing ? 0.0 : 0.35 * (uGlow + 0.3)));");
  };
  m.customProgramCacheKey = () => "liquide-v2";
  return m;
}

// Fraction du disque unité sous la cote x, ou sa primitive pour intégrer le long du cylindre.
function disk(x, integral) {
  if (x <= -1) return 0;
  if (x >= 1) return integral ? x : 1;
  const r = Math.sqrt(1 - x * x);
  const area = 0.5 + (Math.asin(x) + x * r) / Math.PI;
  return integral ? x * area + 2 * r * r * r / (3 * Math.PI) : area;
}

// Projection sur la normale de la surface, échelle du modèle comprise.
function fillOffset(params, matrix, n, level) {
  const e = matrix.elements;
  const x = n.x * e[0] + n.y * e[1] + n.z * e[2];
  const y = n.x * e[4] + n.y * e[5] + n.z * e[6];
  const z = n.x * e[8] + n.y * e[9] + n.z * e[10];
  const radial = Math.sqrt(x * x + z * z);
  if (params.radius) {
    const r = params.radius;
    return Math.sqrt(x * x + y * y + z * z) * (level ? -r + (params.high + r) * level : -r - 0.0001);
  }
  if (params.radiusTop !== params.radiusBottom) return cupHeight(params, level, y, radial);
  const a = Math.abs(y) * params.height / 2;
  const b = radial * params.radiusTop;
  if (!level) return -a - b - 0.0001;
  const target = (0.5 + params.high / params.height) * level;
  if (b <= a * 1e-6) return (2 * target - 1) * a;
  // Cherche le plan qui conserve le volume initial, même bouteille retournée.
  let lo = -a - b, hi = a + b;
  for (let i = 0; i < 13; i++) {
    const h = (lo + hi) / 2;
    const volume = a < b * 1e-5 ? disk(h / b, false)
      : (disk((h + a) / b, true) - disk((h - a) / b, true)) * b / (2 * a);
    if (volume < target) lo = h;
    else hi = h;
  }
  return (lo + hi) / 2;
}

// Volume jusqu'à la cote t (0..1) d'un tronc de cône de rayon r + d*t, sans le facteur commun π*h.
function volume(t, r, d) { return t * (r * r + t * d * (r + t * d / 3)); }
const sat = x => Math.max(0, Math.min(1, x));

/** On part du bout le plus bas et on intègre seulement les disques traversés par le plan.
 *  Les tranches entièrement pleines sont comptées en bloc. */
function cupHeight(shape, level, axial, radial) {
  const { radiusBottom: bottom, radiusTop: top, height: h, high } = shape;
  const a = Math.abs(axial) * h, r = axial < 0 ? top : bottom, d = (axial < 0 ? bottom : top) - r;
  const b = radial * Math.max(bottom, top);
  if (!level) return -a / 2 - b - 0.0001;
  const target = volume(sat(0.5 + high / h) * level, bottom, top - bottom);
  let lo = -b, hi = a + b;
  for (let i = 0; i < 12; i++) {
    const y = (lo + hi) * 0.5, start = a ? sat((y - b) / a) : 0, end = a ? sat((y + b) / a) : 1;
    const step = (end - start) / 8;
    let v = volume(start, r, d);
    if (step) for (let j = 0; j < 8; j++) {
      const t = start + (j + 0.5) * step, radius = r + d * t, x = (y - a * t) / (radial * radius);
      v += step * radius * radius * disk(x, false);
    }
    if (v < target) lo = y; else hi = y;
  }
  return (lo + hi - a) * 0.5;
}

const _q = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _rot = new THREE.Matrix4();

/** Coque centrée, axe Y. À 1 on retrouve la hauteur initiale, à 0 même le fond disparaît. */
export function animateLiquid(mesh, high) {
  const u = mesh.material.userData.liq, shape = { ...mesh.geometry.parameters, high };
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector2();
  const w = new THREE.Vector2(), speed = new THREE.Vector2();
  let last = -1;
  mesh.name = "liquid"; mesh.userData.level = 1; mesh.castShadow = false;
  mesh.onBeforeRender = () => {
    const now = performance.now() / 1000, dt = now - last, mat = mesh.matrixWorld;
    _c.setFromMatrixPosition(mat); _q.setFromRotationMatrix(_rot.extractRotation(mat));
    if (last < 0 || dt > 0.12 || _c.distanceToSquared(p) > 0.25 || Math.abs(q.dot(_q)) < 0.85) {
      w.set(0, 0); speed.set(0, 0); v.set(0, 0);
    } else if (dt > 0) {
      // Vitesse du centre et contribution du poignet (bras de levier de 4 cm).
      _dq.copy(q).conjugate().premultiply(_q);
      const arm = _dq.w < 0 ? -0.08 : 0.08;
      const vx = (_c.x - p.x - arm * _dq.z) / dt, vz = (_c.z - p.z + arm * _dq.x) / dt;
      speed.x += 3.2 * (vx - v.x); speed.y += 3.2 * (vz - v.y);
      v.set(vx, vz);
      // Solution exacte entre deux changements de vitesse : w'' + 9w' + (12² + 4.5²)w = 0.
      const decay = Math.exp(-4.5 * dt), c = decay * Math.cos(12 * dt), s = decay * Math.sin(12 * dt) / 12;
      const x = w.x, z = w.y;
      w.set((c + 4.5 * s) * x + s * speed.x, (c + 4.5 * s) * z + s * speed.y);
      speed.set((c - 4.5 * s) * speed.x - 164.25 * s * x, (c - 4.5 * s) * speed.y - 164.25 * s * z);
    }
    if (dt > 0 || last < 0) { last = now; p.copy(_c); q.copy(_q); }
    const k = 1 / Math.sqrt(1 + 12 * w.lengthSq()), n = u.uN.value.set(w.x * k, 1, w.y * k).normalize();
    const h = fillOffset(shape, mat, n, sat(mesh.userData.level ?? 1));
    u.uFill.value.copy(_c).addScaledVector(n, h);
    u.uTime.value = now;
  };
  return mesh;
}
