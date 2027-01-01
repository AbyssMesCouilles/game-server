// Cochon Bierre : la bière penche et clapote dans la chope, la mousse ballotte, et elle déborde dans les gros mouvements.
// La chope du modèle est pleine : la bière est une image collée dessus. C'est donc l'image qui est décalée, côté par côté.
import * as THREE from "three";

const AXE = -.0866, BORD = .1, RAYON = .115; // axe et bord de la chope, dans le repère du sac (mètres)
/** Les deux pièces du modèle à animer, reconnues à leur forme. */
export function reperePieces(modele) {
  for (const m of modele.children) {
    if (m.material.name === "groin" || m.name === "repos") continue; const n = m.geometry.index.count / 3; m.geometry.computeBoundingBox(); const B = m.geometry.boundingBox;
    if (B.min.y > .08 && n > 3000) m.name = "mousse"; else if (!m.material.transparent && B.min.y < -.19 && B.max.y > .14 && B.max.y < .15) { m.name = "biere"; m.material = matiereBiere(m.material); }
  }
}
/** Copie du matériau dont le trait bière/mousse suit uBiere : x et z = pente, y = clapot, w = temps. Une copie par sac, un seul programme graphique. */
export function matiereBiere(src) {
  const M = src.clone(), u = { value: new THREE.Vector4() }; M.userData = { shared: true, biere: u };
  M.onBeforeCompile = s => {
    s.uniforms.uBiere = u;
    s.vertexShader = "varying vec3 vBiere;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vBiere = position;");
    s.fragmentShader = "varying vec3 vBiere; uniform vec4 uBiere;\n" + s.fragmentShader.replace("#include <map_fragment>", `
      vec2 bq = vec2(vBiere.x, vBiere.z + .0866); float ba = atan(bq.y, bq.x);
      float bh = dot(bq, uBiere.xz) + uBiere.y * (sin(ba * 3. + uBiere.w * 9.) + .6 * sin(ba * 5. - uBiere.w * 13.));
      float bw = vBiere.y < .078 ? smoothstep(-.17, .078, vBiere.y) : 1. - smoothstep(.078, .139, vBiere.y);
      vec4 sampledDiffuseColor = textureGrad(map, vMapUv + vec2(0., 2.967 * bh * bw), dFdx(vMapUv), dFdy(vMapUv)); diffuseColor *= sampledDiffuseColor;`);
  };
  M.customProgramCacheKey = () => "biere"; return M;
}
export const nouvelleBiere = () => ({ u: null, mousse: null, x: 0, z: 0, vx: 0, vz: 0, clapot: 0, saut: 0, vs: 0, coule: 0, tombe: 0 });

const pente = v => .32 * Math.tanh(v / .32), A = new THREE.Vector3(), Dir = new THREE.Vector3(), Or = new THREE.Vector3(), Qm = new THREE.Quaternion(), Em = new THREE.Euler();
/** F : pesanteur ressentie moins la pesanteur normale, vue du sac ; v : vitesse du sac ; racine : le perso. */
export function animeBiere(B, F, dt, t, bag, racine, v, cri) {
  const but = { x: -F.x / 9.8, z: -F.z / 9.8 };
  for (let r = dt; r > 1e-5;) { // ressort lent : un peu plus d'un aller-retour par seconde
    const h = Math.min(r, .008); r -= h;
    B.vx += ((but.x - B.x) * 75 - 2.6 * B.vx) * h; B.x += B.vx * h; B.vz += ((but.z - B.z) * 75 - 2.6 * B.vz) * h; B.z += B.vz * h;
    B.vs += (F.y * .9 - 260 * B.saut - 9 * B.vs) * h; B.saut += B.vs * h;
  }
  const agite = Math.hypot(B.vx, B.vz); B.clapot += (Math.min(.007, agite * .0016) - B.clapot) * Math.min(1, dt * 5);
  const x = pente(B.x), z = pente(B.z); B.u?.value.set(-x, B.clapot, -z, t % 1000);
  if (B.mousse) { // la mousse penche comme la surface, tassée ou soulevée par les sauts
    Em.set(-z * .42, 0, x * .42); B.mousse.quaternion.setFromEuler(Em); const s = 1 + Math.max(-.1, Math.min(.16, B.saut * 3)); B.mousse.scale.set(1, s, 1);
    Or.set(0, BORD, AXE); B.mousse.position.copy(Or).sub(A.set(0, BORD * s, AXE).applyQuaternion(Qm.copy(B.mousse.quaternion))); B.mousse.position.x -= x * .035; B.mousse.position.z -= z * .035;
  }
  // déborde : départ, arrêt ou demi-tour en courant (une marche ou une course régulière reste sous 14), atterrissage, chope la tête en bas, « groink groink »
  let choc = false; if (v.y < -2.6) B.tombe = t; else if (B.tombe && v.y > -.6) { choc = t - B.tombe < .2; B.tombe = 0; }
  bag.getWorldQuaternion(Qm); const verse = 1 - 2 * (Qm.x * Qm.x + Qm.z * Qm.z) < .1, fort = agite / 14; // verse : le haut de la chope ne regarde plus vers le ciel
  if (t > B.coule && (verse || fort > 1 || choc || cri)) { B.coule = t + (verse ? .07 : .6); eclabousse(bag, racine, v, x, z, verse ? 2 : Math.min(14, 7 + Math.round(fort * 3)), verse, t); }
}
export function calmeBiere(B) { B.x = B.z = B.vx = B.vz = B.clapot = B.saut = B.vs = 0; B.u?.value.set(0, 0, 0, 0); if (B.mousse) { B.mousse.quaternion.identity(); B.mousse.position.set(0, 0, 0); B.mousse.scale.set(1, 1, 1); } }

// ---------- Paquets de mousse et gouttes de bière : 48 au plus pour toute la scène, dessinés d'un coup, rien quand rien ne vole ----------
const MAX = 48, L = []; let lot = null, avant = 0, minuterie = 0; const M4 = new THREE.Matrix4(), Qi = new THREE.Quaternion(), P = new THREE.Vector3(), E3 = new THREE.Vector3(), BLANC = new THREE.Color(0xfff6e2), AMBRE = new THREE.Color(0xd98a14);
export function lotBiere() {
  if (lot) return lot; lot = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: .45 }), MAX);
  lot.geometry.userData.shared = lot.material.userData.shared = true; lot.setColorAt(0, BLANC); lot.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lot.frustumCulled = false; lot.count = 0; lot.name = "mousseVolante"; return lot;
}
function eclabousse(bag, racine, v, x, z, n, verse, t) {
  let s = racine; while (s.parent) s = s.parent; if (!s.isScene) return; lotBiere(); if (lot.parent !== s) { L.length = 0; s.add(lot); } if (!L.length) avant = t;
  const sol = racine.getWorldPosition(P).y, a0 = Math.atan2(-z, -x), cote = Math.hypot(x, z) > .05;
  for (let i = 0; i < n && L.length < MAX; i++) {
    const a = cote ? a0 + (Math.random() - .5) * 1.7 : Math.random() * 6.283; Dir.set(Math.cos(a), 0, Math.sin(a));
    const p = new THREE.Vector3(Dir.x * RAYON, BORD + .045 + Math.random() * .05, AXE + Dir.z * RAYON); bag.localToWorld(p); bag.getWorldQuaternion(Qi);
    const w = Dir.multiplyScalar(.45 + Math.random() * .8).setY(verse ? .5 : .9 + Math.random() * 1.1).applyQuaternion(Qi), ambre = Math.random() < (verse ? .6 : .35), r = ambre ? .004 + Math.random() * .006 : .006 + Math.random() ** 2 * .015;
    L.push({ p, v: new THREE.Vector3(v.x, v.y * .5, v.z).clampLength(0, 9).multiplyScalar(.75).add(w), r, ambre, sol: Math.min(sol, p.y - .2), pose: 0, fin: t + 2.2 });
  }
  clearTimeout(minuterie); minuterie = setTimeout(videLot, 2600); // le porteur a disparu en plein vol : rien ne reste en l'air
}
function videLot() { L.length = 0; if (lot) { lot.count = 0; lot.removeFromParent(); } }
/** Avance les gouttes ; appelé par chaque Cochon Bierre animé, compté une seule fois par instant. */
export function avanceLot(t) {
  if (!L.length) return; const dt = Math.min(.05, t - avant); if (dt < .002) return; avant = t;
  for (let i = L.length - 1; i >= 0; i--) {
    const g = L[i]; if (g.pose) { if (t - g.pose > .7) L.splice(i, 1); continue; } if (t > g.fin) { L.splice(i, 1); continue; }
    g.v.y -= 9.8 * dt; g.p.addScaledVector(g.v, dt); if (g.p.y < g.sol + .012) { g.p.y = g.sol + .012; g.pose = t; }
  }
  lot.count = L.length; if (!L.length) { lot.removeFromParent(); return; }
  L.forEach((g, i) => {
    if (g.pose) { const k = 1 - (t - g.pose) / .7; Qi.identity(); E3.set(g.r * 1.7 * k, g.r * .3 * k, g.r * 1.7 * k); } // flaque qui disparaît
    else { const q = Math.min(1.7, 1 + g.v.length() * .09); Qi.setFromUnitVectors(A.set(0, 1, 0), P.copy(g.v).normalize()); E3.set(g.r / Math.sqrt(q), g.r * q, g.r / Math.sqrt(q)); }
    lot.setMatrixAt(i, M4.compose(g.p, Qi, E3)); lot.setColorAt(i, g.ambre ? AMBRE : BLANC);
  });
  lot.instanceMatrix.needsUpdate = lot.instanceColor.needsUpdate = true;
}
export const gouttes = () => L.length;
