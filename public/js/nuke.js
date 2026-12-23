// Champignon stylisé de l'hélicoptère abattu, et sa fumée quand il est touché : des boules grumeleuses OPAQUES animées
// dans le vertex shader. Deux appels de dessin en tout (nuage, anneaux). Pas de grands sprites transparents superposés :
// chaque pixel n'est colorié qu'une fois ou presque, ce qui reste léger pour une petite carte graphique intégrée.
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import HELI from "../../shared/heli.js";

const TRAIL = 48, CAP = 64, DOME = 14, STEM = 24, SKIRT = 22, N = TRAIL + CAP + DOME + STEM + SKIRT;
// le plan lointain de la caméra suit le brouillard (120 m sur certaines cartes) : au-delà des 4/5, toute la distance
// restante est tassée devant ce plan (l'ordre des profondeurs est conservé), sinon ce qui se passe au loin serait coupé
const SIZE = 1.45; // hauteur finale : ~200 m, bien au-dessus des immeubles du fond
const FAR = `{ float a = projectionMatrix[2][2], b = projectionMatrix[3][2], w0 = 0.8 * b / (a + 1.0), w = gl_Position.w, d0 = b / w0 - a; if (w > w0) gl_Position.z = w * (d0 + (0.999999 - d0) * (1.0 - w0 / w)); }`;
/** Matière visible jusqu'à l'horizon : ni brouillard ni coupure au plan lointain (hélicoptère en chute). */
export function farMaterial(src) {
  const m = src.clone(); m.userData = {}; m.fog = false;
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n" + FAR); };
  m.customProgramCacheKey = () => "loin"; return m;
}

const VS = `
attribute vec4 iA; attribute vec4 iB; // type, u, v, hasard ; position et naissance (fumée)
uniform float uT, uNow; uniform vec3 uAt, uSun;
varying vec3 vCol; varying vec3 vP; varying float vLit, vHeat;
float lump(vec3 p, float r) { return sin(p.x * 3.1 + r) * sin(p.y * 2.7 + r * 1.7) * sin(p.z * 3.3 + r * 2.3) + 0.45 * sin(p.x * 5.9 + r * 3.1) * sin(p.y * 6.3 + r) * sin(p.z * 5.5 + r * 1.3); }
void main() {
  float type = iA.x, rnd = iA.w, T = max(uT, 0.0), s = 0.0, heat = 0.0, shade = 1.0; vec3 c = uAt, macro = vec3(0.0, 1.0, 0.0);
  float H = 11.0 + 100.0 * (1.0 - exp(-T / 3.0)) + T * 0.5, R = 5.0 + 25.0 * (1.0 - exp(-max(T - 0.5, 0.0) / 2.4)), r = 11.0 + 8.0 * (1.0 - exp(-T / 2.0));
  float th = iA.y * 6.28318;
  if (type > 4.5) { // fumée de l'appareil touché
    float age = uNow - iB.w, k = age / iA.z; c = iB.xyz + vec3(0.0, age * 1.1, 0.0);
    s = age < 0.0 || k > 1.0 ? 0.0 : iA.y * (0.4 + 0.9 * sqrt(k)) * (1.0 - smoothstep(0.5, 1.0, k)); heat = 1.25 * exp(-age / 0.4) * step(1.25, iA.y); shade = 0.35;
  } else if (uT >= 0.0) {
    if (type < 0.5) { // chapeau : tore qui roule sur lui-même (monte au centre, retombe dehors)
      float ph = iA.z * 6.28318 - 5.0 * (1.0 - exp(-T / 4.0)) - 0.28 * T, cp = cos(ph), sp = sin(ph);
      c += vec3(cos(th) * (R + r * cp), H + 0.8 * r * sp, sin(th) * (R + r * cp)); macro = vec3(cos(th) * cp, sp, sin(th) * cp);
      s = r * (0.56 + 0.26 * rnd); heat = 1.25 * exp(-T / 2.6) + 0.95 * smoothstep(0.35, -1.0, cp + 0.45 * sp) * exp(-T / 6.5); shade = 0.82 + 0.18 * sp;
    } else if (type < 1.5) { // dôme qui referme le dessus
      float q = sqrt(iA.z); c += vec3(cos(th) * R * q, H + r * (0.62 + 0.3 * (1.0 - q)), sin(th) * R * q); macro = normalize(vec3(cos(th) * q, 1.3, sin(th) * q));
      s = r * (0.62 + 0.24 * rnd); heat = 1.2 * exp(-T / 2.3);
    } else if (type < 2.5) { // colonne aspirée vers le haut
      float k = fract(iA.z + T * 0.055), w = 5.5 + 8.0 * pow(1.0 - k, 3.0) + 5.0 * smoothstep(0.7, 1.0, k); th += T * 0.25 + k * 2.0;
      c += vec3(cos(th) * w * 0.5, k * H, sin(th) * w * 0.5); macro = vec3(cos(th), 0.0, sin(th));
      s = w * (0.72 + 0.25 * rnd) * smoothstep(0.0, 0.05, k) * smoothstep(0.0, 0.7, T); heat = 1.2 * exp(-T / 2.4) + 0.75 * k * exp(-T / 5.5); shade = 0.62 + 0.25 * k;
    } else { // jupe de poussière au sol
      float d = 8.0 + 46.0 * (1.0 - exp(-T / 2.8)) * (0.7 + 0.4 * rnd); s = (4.0 + 8.0 * (1.0 - exp(-T / 3.0))) * (0.65 + 0.5 * iA.z);
      c += vec3(cos(th) * d, s * 0.25, sin(th) * d); macro = vec3(cos(th) * 0.6, 0.8, sin(th) * 0.6); heat = 1.1 * exp(-T / 0.8); shade = 0.7;
    }
    s *= smoothstep(-0.05, 0.3, T) * ${SIZE}; c = uAt + (c - uAt) * ${SIZE};
  }
  vec3 q = position + rnd * 7.0; float e = 0.12, f = lump(q, rnd * 9.0);
  vec3 grad = vec3(lump(q + vec3(e, 0, 0), rnd * 9.0), lump(q + vec3(0, e, 0), rnd * 9.0), lump(q + vec3(0, 0, e), rnd * 9.0)) - f;
  vec3 n = normalize(position - grad / e * 0.16), nn = normalize(n + macro * (type > 4.5 ? 0.0 : 0.75));
  vP = position * 2.0 + rnd * 7.0; vHeat = heat * (0.85 + 0.35 * f);
  float lit = clamp(dot(nn, uSun) * 0.55 + 0.5, 0.0, 1.0); vLit = lit * shade * (0.72 + 0.28 * n.y);
  vCol = mix(vec3(0.075, 0.055, 0.05), type > 2.5 && type < 3.5 ? vec3(0.8, 0.6, 0.42) : type > 4.5 ? vec3(0.5) : vec3(1.0, 0.78, 0.6), vLit);
  gl_Position = projectionMatrix * viewMatrix * vec4(c + position * s * (1.0 + 0.2 * f), 1.0); ${FAR}
}`;
const FS = `
uniform vec3 uFog; uniform float uFade, uHaze, uDay;
varying vec3 vCol; varying vec3 vP; varying float vLit, vHeat;
void main() {
  float n = sin(vP.x * 4.3) * sin(vP.y * 3.9 + vP.x) * sin(vP.z * 4.7 - vP.y), h = vHeat + n * 0.16 * min(1.0, vHeat * 2.0);
  float n2 = sin(vP.x * 9.1 + vP.y * 3.0) * sin(vP.y * 8.3 - vP.z * 2.0) * sin(vP.z * 8.9 + vP.x * 2.0);
  vec3 col = vCol * (0.92 + 0.2 * n + 0.16 * n2) * uDay;
  col = mix(col, vec3(0.75, 0.09, 0.012), smoothstep(0.18, 0.5, h)); col = mix(col, vec3(2.2, 0.62, 0.07), smoothstep(0.42, 0.78, h)); col = mix(col, vec3(4.2, 2.9, 1.3), smoothstep(0.78, 1.3, h));
  gl_FragColor = vec4(mix(col, uFog, uHaze * (1.0 - 0.7 * smoothstep(0.2, 0.7, h))), uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// anneaux : condensation autour de la colonne, onde de choc au ras du sol (arrêtée avant la carte)
const RVS = `
attribute float iK; uniform float uT; uniform vec3 uAt; varying float vA;
void main() {
  float T = uT, R, y, w, a; vec3 dir = vec3(position.x, 0.0, position.z), side = normal;
  if (iK < 0.5) { float k = max(T - 0.9, 0.0); R = 16.0 + 50.0 * (1.0 - exp(-k / 1.5)); y = 58.0 + 3.0 * k; w = 2.2 + 1.2 * k; a = 0.75 * smoothstep(0.0, 0.4, k) * (1.0 - smoothstep(1.6, 4.6, k)); }
  else { R = 6.0 + 62.0 * T; y = 1.5; w = 5.0; a = 0.8 * (1.0 - smoothstep(45.0, 80.0, R)); }
  vec4 v = viewMatrix * vec4(uAt + (dir * R + vec3(0.0, y, 0.0) + side * w * vec3(1.0, 0.75, 1.0)) * ${SIZE}, 1.0);
  float f = abs(dot(normalize((viewMatrix * vec4(side, 0.0)).xyz), normalize(v.xyz))); vA = T < 0.0 || a <= 0.0 ? 0.0 : a * f * f;
  gl_Position = vA < 0.0 || T < 0.0 || a <= 0.0 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * v; ${FAR}
}`;
const RFS = `
varying float vA; uniform vec3 uFog; uniform float uDay;
void main() { gl_FragColor = vec4(mix(vec3(0.95), uFog, 0.25) * max(uDay, 0.35), vA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Nuke {
  constructor(scene, rnd = Math.random) {
    this.scene = scene; this.head = 0; this.at = null;
    const ico = new THREE.IcosahedronGeometry(1, 3); ico.deleteAttribute("uv"); ico.deleteAttribute("normal");
    const src = mergeVertices(ico), geo = this.geo = new THREE.InstancedBufferGeometry(); ico.dispose(); geo.index = src.index; geo.setAttribute("position", src.attributes.position);
    const A = new Float32Array(N * 4), B = this.B = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); let i = 0;
    const put = (t, u, v) => { A.set([t, u, v, rnd()], i * 4); B.array[i * 4 + 3] = -99; i++; };
    for (let k = 0; k < TRAIL; k++) put(5, 0, 1);
    for (let k = 0; k < CAP; k++) put(0, ((k % 16) + (k >> 4) * 0.25 + rnd() * 0.5) / 16, ((k >> 4) + rnd() * 0.4) / 4);
    for (let k = 0; k < DOME; k++) put(1, k * 0.382, (k + 0.5) / DOME);
    for (let k = 0; k < STEM; k++) put(2, k * 0.382, k / STEM);
    for (let k = 0; k < SKIRT; k++) put(3, (k + rnd() * 0.6) / SKIRT, rnd());
    this.A = new THREE.InstancedBufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute("iA", this.A); geo.setAttribute("iB", B); geo.instanceCount = TRAIL;
    const u = this.u = { uT: { value: -1 }, uNow: { value: 0 }, uAt: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uFog: { value: new THREE.Color() }, uFade: { value: 1 }, uHaze: { value: 0.2 }, uDay: { value: 1 } };
    // « transparent » seulement pour le fondu de fin : la profondeur reste écrite, et le décor proche passe d'abord
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true });
    const ringG = this.ringG = new THREE.InstancedBufferGeometry(), tor = new THREE.TorusGeometry(1, 0.001, 8, 72).rotateX(Math.PI / 2);
    ringG.index = tor.index; for (const k of ["position", "normal"]) ringG.setAttribute(k, tor.attributes[k]); ringG.setAttribute("iK", new THREE.InstancedBufferAttribute(new Float32Array([0, 1]), 1)); ringG.instanceCount = 2;
    // fondu de fin : une passe de profondeur seule d'abord, pour ne voir que la surface du nuage et pas les boules du dedans
    const pre = mat.clone(); pre.uniforms = u; pre.colorWrite = false;
    this.group = new THREE.Group(); this.pre = new THREE.Mesh(geo, pre); this.cloud = new THREE.Mesh(geo, mat); this.ring = new THREE.Mesh(ringG, new THREE.ShaderMaterial({ uniforms: u, vertexShader: RVS, fragmentShader: RFS, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    for (const m of [this.pre, this.cloud, this.ring]) { m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; this.group.add(m); }
    this.pre.renderOrder = -3; this.cloud.renderOrder = -2; this.ring.renderOrder = -1; scene.add(this.group);
  }
  /** Bouffée de fumée (size > 1,25 : elle sort en flammes). */
  puff(now, p, size, life) {
    const i = this.head; this.head = (i + 1) % TRAIL; this.A.array[i * 4 + 1] = size; this.A.array[i * 4 + 2] = life; this.B.array.set([p.x, p.y, p.z, now], i * 4);
    for (const a of [this.A, this.B]) { a.clearUpdateRanges(); a.addUpdateRange(0, TRAIL * 4); a.needsUpdate = true; }
    this.lastPuff = now + life; this.cloud.visible = true;
  }
  explode(at) { this.at = at; this.u.uAt.value.copy(at); this.geo.instanceCount = N; this.cloud.visible = this.ring.visible = true; }
  /** now : horloge de l'événement ; T : temps depuis l'explosion (négatif avant). */
  update(now, T, camera) {
    const u = this.u, fog = this.scene.fog, sun = this.scene.userData.fx?.sun; u.uNow.value = now; u.uT.value = this.at ? T : -1;
    if (fog) { u.uFog.value.copy(fog.color); u.uDay.value = THREE.MathUtils.clamp(0.22 + 1.25 * (0.2126 * fog.color.r + 0.7152 * fog.color.g + 0.0722 * fog.color.b), 0.25, 1); } // nuit : fumée sombre
    if (sun) u.uSun.value.copy(sun.position).sub(sun.target.position).normalize();
    const d = this.at ? this.at.distanceTo(camera) : 80, end = THREE.MathUtils.smoothstep(T, HELI.NUKE_TIME - 5, HELI.NUKE_TIME);
    u.uHaze.value = Math.min(0.85, THREE.MathUtils.clamp(d / (fog?.far || 260) * 0.2, 0.08, 0.24) + 0.5 * end); u.uFade.value = 1 - end; // se fond dans la brume
    if (!this.at) this.cloud.visible = now < (this.lastPuff || 0); else { this.ring.visible = T < 5.6; this.pre.visible = end > 0; }
  }
  dispose() { this.group.removeFromParent(); for (const m of [this.pre, this.cloud, this.ring]) { m.geometry.dispose(); m.material.dispose(); } }
}
