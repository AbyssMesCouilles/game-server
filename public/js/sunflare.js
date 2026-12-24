// Reflet du soleil dans l'objectif : un petit éclat sur le soleil et quelques taches de bokeh (hexagones doux) alignées
// vers le centre de l'image. Un seul appel de dessin, seulement quand le soleil est à l'écran et que rien ne le cache.
import * as THREE from "three";
import { postfx } from "./postfx.js";

// position sur l'axe soleil → centre (0 = soleil, 1 = centre), taille (part de la hauteur), couleur, force, forme (0 éclat, 1 bokeh)
const SPOTS = [
  [0, 0.34, 0xffe2b8, 0.42, 0], [0, 0.075, 0xfff6e2, 0.9, 0],
  [0.42, 0.055, 0xffc37a, 0.16, 1], [0.7, 0.1, 0x9fd8ff, 0.09, 1], [1.22, 0.05, 0xb8ffd0, 0.13, 1],
  [1.45, 0.17, 0xffb0c8, 0.07, 1], [1.72, 0.08, 0xffd9a0, 0.12, 1], [2.05, 0.27, 0xa8c4ff, 0.055, 1],
];
const VERT = `attribute vec4 iA; attribute vec3 iC; uniform vec2 uSun; uniform float uAspect, uGhost; varying vec2 vP; varying vec4 vC;
void main() { vP = position.xy; vC = vec4(iC * iA.z * mix(1., uGhost, iA.w), iA.w); gl_Position = vec4(uSun * (1. - iA.x) + position.xy * iA.y * vec2(1. / uAspect, 1.) * 2., 0., 1.); }`;
const FRAG = `uniform float uK; varying vec2 vP; varying vec4 vC;
void main() {
  float a;
  if (vC.w > .5) { vec2 p = abs(vP); float h = max(p.x * .866 + p.y * .5, p.y); a = smoothstep(1., .9, h / .86) * (.55 + .75 * smoothstep(.55, .86, h)); }
  else { float r = length(vP); a = pow(max(0., 1. - r), 3.); }
  if (a < .003) discard;
  gl_FragColor = vec4(vC.rgb * a * uK, 1.);
}`;

export function buildSunFlare(scene, world) {
  const n = SPOTS.length, g = new THREE.InstancedBufferGeometry(); g.instanceCount = n;
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new Float32Array(n * 4), C = new Float32Array(n * 3), c = new THREE.Color();
  SPOTS.forEach(([t, size, col, k, shape], i) => { A.set([t, size, k, shape], i * 4); C.set(c.set(col).toArray(), i * 3); });
  g.setAttribute("iA", new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute("iC", new THREE.InstancedBufferAttribute(C, 3));
  const u = { uSun: { value: new THREE.Vector2() }, uK: { value: 0 }, uAspect: { value: 1 }, uGhost: { value: 1 } };
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 999; mesh.visible = false; mesh.name = "reflet du soleil"; scene.add(mesh);
  const dir = new THREE.Vector3(), p = new THREE.Vector3(), look = new THREE.Vector3(); let k = 0, seen = false, t = 0;
  return {
    mesh,
    update(dt, camera) {
      const f = scene.fog?.color, day = f && 0.2126 * f.r + 0.7152 * f.g + 0.0722 * f.b > 0.2;
      dir.copy(world.sunOffset).normalize(); camera.getWorldDirection(look);
      let want = 0;
      if (day && dir.dot(look) > 0.2) {
        p.copy(camera.position).addScaledVector(dir, 100).project(camera);
        const edge = Math.max(Math.abs(p.x), Math.abs(p.y));
        if (edge < 1.15) {
          u.uSun.value.set(p.x, p.y); u.uAspect.value = camera.aspect;
          if ((t -= dt) <= 0) { t = 0.06; seen = world.raycast(camera.position, dir, 160) == null; }
          if (seen) want = THREE.MathUtils.smoothstep(1.15 - edge, 0, 0.3);
        } else t = 0;
      } else t = 0;
      k += (want - k) * Math.min(1, dt * 12); if (k < 0.004) k = 0;
      // image HDR des effets avancés : plus fort, la tonalité vient après ; soleil au centre : le bokeh s'efface (tout se superposerait)
      u.uK.value = k * (postfx.active ? 1.9 : 0.75); u.uGhost.value = THREE.MathUtils.smoothstep(Math.hypot(u.uSun.value.x * camera.aspect, u.uSun.value.y), 0.12, 0.6); mesh.visible = k > 0;
    },
    dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); },
  };
}
