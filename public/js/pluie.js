import * as THREE from "three";

// Pluie calculée par la carte graphique. Avant, le processeur replaçait les 2 200 gouttes et renvoyait 52 Ko, 120 fois par seconde :
// à 1 000 images par seconde, une image sur huit était donc plus longue que les autres. Ici les gouttes ne changent jamais en mémoire :
// seuls le temps et la caméra sont envoyés. Même chute, même vent, et chaque goutte s'arrête toujours au toit (carte des toits de world.js).
const R = 22, H = 18, LONG = 0.55, VENT = 2.5;

export function pluie(scene, { lite, forte, fx, deco, cachee, hasard = Math.random }) {
  const N = lite ? 900 : 2200, graines = new Float32Array(N * 6), bout = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const x = (hasard() * 2 - 1) * R, y = hasard() * H, z = (hasard() * 2 - 1) * R;
    graines.set([x, y, z, x, y, z], i * 6); bout[i * 2 + 1] = 1; // haut et bas du trait
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(graines, 3)); geo.setAttribute("bout", new THREE.BufferAttribute(bout, 1));
  const vit = forte ? 26 : 18, u = { chute: { value: 0 }, oeil: { value: new THREE.Vector3() }, toits: { value: fx.roof }, toitsDemi: { value: fx.roofHalf }, toitsCote: { value: fx.roofSize } };
  const mat = new THREE.LineBasicMaterial({ color: 0xaab4c0, transparent: true, opacity: 0.35, depthWrite: false });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
attribute float bout;
uniform float chute, toitsDemi, toitsCote;
uniform vec3 oeil;
uniform highp sampler2D toits;`).replace("#include <begin_vertex>", `float haut = oeil.y - 4. + mod(position.y - chute, ${H.toFixed(1)});
vec3 transformed = vec3(oeil.x + position.x + (haut - oeil.y) * ${(VENT / vit).toFixed(8)}, haut, oeil.z + position.z);
ivec2 caseToit = ivec2(floor(transformed.zx + toitsDemi));
float toit = any(lessThan(caseToit, ivec2(0))) || any(greaterThanEqual(caseToit, ivec2(int(toitsCote)))) ? -1e9 : texelFetch(toits, caseToit, 0).r;
if (haut - ${LONG} < toit) transformed.y = -9999.; // sous un toit : la goutte est cachée
transformed -= vec3(${(VENT / vit * LONG).toFixed(8)}, ${LONG}, 0.) * bout;`);
  };
  mat.customProgramCacheKey = () => "pluie" + vit;
  const traits = new THREE.LineSegments(geo, mat); traits.frustumCulled = false; scene.add(traits); deco(traits);
  let t = 0;
  return (dt, cam) => {
    if (cachee()) return;
    t += dt; u.chute.value = t * vit % H; // le modulo garde la précision après des heures de partie
    u.oeil.value.copy(cam);
  };
}
