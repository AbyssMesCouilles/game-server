// Liquide « physique » des boissons (soins) : la surface reste horizontale quand on incline la bouteille, elle penche et
// clapote quand la bouteille bouge (ressort amorti sur l'accélération), ménisque clair au bord, bulles qui montent,
// lueur. Une coque intérieure coupée par un plan dans le shader : aucune simulation lourde, et rien n'est calculé
// quand la boisson n'est pas dessinée (mise à jour dans onBeforeRender).
import * as THREE from "three";

const _c = new THREE.Vector3();
const VERT_PARS = "#include <common>\nvarying vec3 vLiqW;";
const VERT_MAIN = "#include <worldpos_vertex>\nvLiqW = (modelMatrix * vec4(transformed, 1.0)).xyz;";
const FRAG_PARS = `#include <common>
varying vec3 vLiqW;
uniform vec3 uFill, uN, uSurf;
uniform float uTime, uGlow;
float liqHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`;

/** Matière d'un liquide (une par bouteille : ses réglages de surface lui sont propres ; le programme est partagé). */
export function liquidMaterial({ color, surface = color, glow = 0, emissive = color }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0, emissive, emissiveIntensity: glow, side: THREE.DoubleSide });
  const u = m.userData.liq = { uFill: { value: new THREE.Vector3() }, uN: { value: new THREE.Vector3(0, 1, 0) }, uSurf: { value: new THREE.Color(surface) }, uTime: { value: 0 }, uGlow: { value: glow } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", VERT_PARS).replace("#include <worldpos_vertex>", VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", FRAG_PARS)
      // au-dessus de la surface : rien (on voit l'intérieur de la coque = la surface du liquide)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfloat liqH = dot(vLiqW - uFill, uN);\nif (liqH > 0.0) discard;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = uSurf; else diffuseColor.rgb = mix(diffuseColor.rgb, uSurf, smoothstep(-0.006, 0.0, liqH) * 0.75);")
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nif (!gl_FrontFacing) normal = normalize((viewMatrix * vec4(uN, 0.0)).xyz);")
      // bulles : petites cellules qui montent dans le liquide, et surface plus lumineuse
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nvec3 liqQ = vLiqW * 150.0; liqQ.y -= uTime * 5.0;\nfloat liqB = step(0.94, liqHash(floor(liqQ))) * smoothstep(0.24, 0.12, length(fract(liqQ) - 0.5)) * smoothstep(0.0, -0.01, liqH);\ntotalEmissiveRadiance += uSurf * (liqB * 1.6 + (gl_FrontFacing ? 0.0 : 0.35 * (uGlow + 0.3)));");
  };
  m.customProgramCacheKey = () => "liquide-v1";
  return m;
}

/** Fait vivre un liquide : niveau entre `low` et `high` (hauteur de la surface par rapport au centre du récipient, en m),
 *  mesh.userData.level (1 plein → 0 vide). */
export function animateLiquid(mesh, low, high) {
  const u = mesh.material.userData.liq, st = { t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector2(), wv: new THREE.Vector2() };
  mesh.userData.level = 1; mesh.castShadow = false;
  mesh.onBeforeRender = () => {
    const now = performance.now() / 1000, dt = st.t ? Math.min(1 / 30, Math.max(1e-4, now - st.t)) : 0;
    _c.setFromMatrixPosition(mesh.matrixWorld);
    if (dt && (!_c.equals(st.p) || st.v.lengthSq()+st.w.lengthSq()+st.wv.lengthSq()>1e-8)) {
      // accélération de la bouteille (lissée) → la surface vise la gravité apparente, puis oscille (ressort peu amorti)
      const vx = (_c.x - st.p.x) / dt, vy = (_c.y - st.p.y) / dt, vz = (_c.z - st.p.z) / dt;
      const ax = (vx - st.v.x) / dt, az = (vz - st.v.z) / dt;
      st.v.x += (vx - st.v.x) * 0.5; st.v.y = vy; st.v.z += (vz - st.v.z) * 0.5;
      const tx = THREE.MathUtils.clamp(-ax / 9.81, -0.7, 0.7), tz = THREE.MathUtils.clamp(-az / 9.81, -0.7, 0.7);
      st.wv.x += ((tx - st.w.x) * 130 - st.wv.x * 4.5) * dt; st.wv.y += ((tz - st.w.y) * 130 - st.wv.y * 4.5) * dt;
      st.w.x = THREE.MathUtils.clamp(st.w.x + st.wv.x * dt, -0.8, 0.8); st.w.y = THREE.MathUtils.clamp(st.w.y + st.wv.y * dt, -0.8, 0.8);
    }
    st.t = now; st.p.copy(_c);
    const idle = 0.03 * Math.sin(now * 2.3), lv = mesh.userData.level ?? 1;
    u.uN.value.set(st.w.x + idle, 1, st.w.y + idle * 0.6).normalize();
    u.uFill.value.copy(_c); u.uFill.value.y += low + (high - low) * lv;
    u.uTime.value = now;
  };
  return mesh;
}
