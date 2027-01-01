// Ciel de sucre, deuxième vague : dix emotes. Poses, accessoires sculptés, visages et trois musiques originales.
// Repère du personnage : +Z devant, +X à sa gauche, sol à 0. Tout est créé au lancement de l'emote et libéré à la fin.
import * as THREE from "three";
import { sugarTexture } from "./sugarAtelierEffets.js";
import { anneau, nappe, zone } from "./auSol.js";
import { suitSol } from "./solVisible.js";
const { sin, cos, PI, min, max, abs, floor } = Math, TAU = PI * 2;
const ease = x => (x = min(1, max(0, x)), x * x * (3 - 2 * x)), seg = (t, a, b) => ease((t - a) / (b - a));
const hump = (t, a, b, c, d) => seg(t, a, b) * (1 - seg(t, c, d)), lerp = (a, b, k) => a + (b - a) * k, fract = x => x - floor(x);
const pop = x => (x = min(1, max(0, x)), 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2), seed = i => fract(sin(i * 127.1 + 3.7) * 4375.85);
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

export const ATELIER_EMOTES = [
  { id: "s1_the", label: "Barista des nuages", icon: "🧋", dur: 10, music: true },
  { id: "s1_claquettes", label: "Claquettes en sucre", icon: "🎩", dur: 9, music: true },
  { id: "s1_orchestre", label: "Chef des nuages", icon: "🎼", dur: 12, music: true },
  { id: "s1_ronde", label: "La grande ronde", icon: "🎀", dur: 8 },
  { id: "s1_tchin", label: "À la nôtre !", icon: "🥤", dur: 5 },
  { id: "s1_nuage", label: "Nuage privé", icon: "☁️", dur: 9 },
  { id: "s1_jongle", label: "Jongleur de macarons", icon: "🤹", dur: 7 },
  { id: "s1_ombrelle", label: "Averse de bonbons", icon: "☂️", dur: 8 },
  { id: "s1_bulle", label: "Bulle de gomme", icon: "🫧", dur: 5 },
  { id: "s1_cerfvolant", label: "Cerf-volant", icon: "🪁", dur: 8 },
].map(e => ({ ...e, quest: true, season: 1, wave: 1, shop: !["s1_claquettes", "s1_ronde", "s1_bulle", "s1_cerfvolant"].includes(e.id) }));
const B_THE = 60 / 104, B_CLAQ = 60 / 152, B_VALSE = 60 / 150, B_RONDE = .5;

// ---------- Poses ----------
const grip = (p, k, side, curl = "hold") => ({ p, f: [side * .45, .12, 1], n: [side, 0, -.2], k, curl });
const stand = (w = .15) => ({ R: [-w, .125, -.03], L: [w, .125, .04] });
const rest = V => ({ R: [V(-.24, -.95, .12), V(-.05, -.85, .5)], L: [V(.24, -.95, .12), V(.05, -.85, .5)] });
/** Trajets des mains, partagés par la pose et par l'accessoire. */
const theHands = t => {
  const b = sin(t / B_THE * PI * 4), sh = 1 - seg(t, 4.3, 4.8), up = seg(t, 4.4, 5) * (1 - seg(t, 6.9, 7.3)), sip = hump(t, 7.6, 8, 8.75, 9.1), hail = seg(t, 9, 9.35);
  const R = mix3([-.17, 1.2, .36], [-.2 + .02 * b, 1.33 + .075 * b, .35], sh), L = mix3([.17, 1.1, .36], [.02 + .02 * b, 1.25 + .075 * b, .4], sh);
  return { R: mix3(R, [-.25, 1.5, .4], up), L: mix3(L, [.24, 1.62, .34], hail), sh, up, sip, hail };
};
const jongleHand = (t, s) => { const a = t * TAU / .9 + (s > 0 ? PI : 0); return [s * (.2 + .055 * cos(a)), 1.1 + .06 * sin(a), .37]; };
export const atelierPose = {
  s1_the(t, V, w) {
    const h = theHands(t), g = sin(t / B_THE * PI), k = w * (1 - seg(t, 7, 7.4)), a = rest(V);
    a.R = [V(-.55, -.75, .35), V(.3, .35, .85)]; a.L = [V(.5, -.75, .4), V(-.35, .3, .85)];
    const L = h.sip > .001 ? { at: "head", p: mix3([.16, -.3, .3], [.055, -.085, .235], h.sip), f: [-.5, .1, 1], n: [-1, 0, -.2], k: h.sip * w, curl: "hold" } : grip(h.L, w, -1);
    return { arms: a, hands: { R: grip(h.R, max(k, .0001), 1), L }, fingers: { L: "hold", R: "loose" }, fingersK: w, feet: stand(), feetW: w, flat: .5,
      sway: .09 * g * w, bob: -.02 * abs(g) * w, spine: [.05 - .1 * h.hail - .05 * h.sip, .1 * g * h.sh], head: [.16 * h.up - .12 * h.sh + .1 * h.sip - .2 * h.hail, -.18 * h.up + .12 * g * h.sh], roll: .03 * g * h.sh };
  },
  s1_claquettes(t, V, w) {
    const a = t / B_CLAQ * PI, tw = hump(t, 2.7, 3, 4.4, 4.8), fin = seg(t, 7.5, 7.9), k = 1 - fin, l = max(0, sin(a)), r = max(0, -sin(a)), g = sin(a / 2);
    const R = mix3(mix3([-.33, .98, .27], [-.44, 1.45, .3], tw), [-.52, 1.78, .16], fin);
    return { arms: { R: [V(-.7, -.6, .35), V(-.2, .1 + tw, .8)], L: [V(.95, -.25 + .25 * g + .3 * fin, .1), V(.72, .45 + .35 * g + .3 * fin, .35)] }, hands: { R: { p: R, f: [.1, .25 + .6 * max(tw, fin), 1], n: [1, 0, -.1], k: w, curl: "hold" } }, fingers: { L: "flat" }, fingersK: w,
      feet: { R: [-.15 - .1 * r * k, .125 + .15 * r * k, -.02 + .13 * r * k], L: [.15 + .1 * l * k, .125 + .15 * l * k, .04 + .13 * l * k + .12 * fin] }, feetW: w, flat: .35, drop: .03 * w,
      sway: .17 * g * w * k, roll: .05 * g * w * k, bob: .025 * abs(sin(a)) * w * k, spine: [.04 - .14 * fin, -.12 * g * k], head: [-.05 - .16 * fin, .22 * g * k + .2 * fin] };
  },
  s1_orchestre(t, V, w) { // battue à trois temps : bas, dehors, haut ; la main gauche fait monter les nuances
    const b = t / B_VALSE % 3, P = [[-.2, 1.08, .42], [-.46, 1.24, .36], [-.24, 1.55, .36]], i = floor(b), q = ease(fract(b) * 1.25), p = mix3(P[(i + 2) % 3], P[i], q); p[1] += .07 * sin(q * PI) * (i === 1 ? 1 : 0);
    const n = sin(t * .9), grand = seg(t, 9.6, 10.6), cut = seg(t, 11.1, 11.3);
    const R = mix3(p, [-.42, 1.7 - .55 * cut, .3], grand), L = mix3([.34 + .05 * n, 1.28 + .16 * n, .38], [.42, 1.7 - .5 * cut, .3], grand);
    return { arms: { R: [V(-.65, -.5, .5), V(-.1, .5, .8)], L: [V(.65, -.5, .5), V(.1, .5, .8)] }, hands: { R: { p: R, f: [.15, .4, 1], n: [.35, -1, .2], k: w, curl: "hold" }, L: { p: L, f: [-.1, .55, .8], n: [-.3, .8 - 1.6 * cut, .5], k: w, curl: cut > .5 ? "fist" : "loose" } },
      feet: stand(.13), feetW: w, flat: .5, sway: .16 * sin(t * PI * 2 / (B_VALSE * 6)) * w, bob: .03 * sin(q * PI) * (i === 2 ? 1 : 0) * w + .03 * grand * (1 - cut), spine: [.05 - .16 * grand + .3 * cut, .14 * n], head: [-.08 - .2 * grand + .45 * cut, .3 * n * (1 - grand)] };
  },
  s1_ronde(t, V, w) { // pas chassés : le corps tourne sur lui-même, les bras tendus vers les voisins
    const a = t / B_RONDE * PI, h = abs(sin(a)), l = max(0, sin(a)), r = max(0, -sin(a)), up = .22 * sin(a / 2);
    return { arms: { R: [V(-1, .12 + up, .22), V(-1, .3 + up, .3)], L: [V(1, .12 - up, .22), V(1, .3 - up, .3)] }, fingers: { R: "flat", L: "flat" }, fingersK: w,
      legs: { R: [V(-.14, -.9, .7 * r), V(-.05, -1, -.9 * r)], L: [V(.14, -.9, .7 * l), V(.05, -1, -.9 * l)] }, spin: TAU * ease(fract(t / 4) * 1.6) * 1, bob: .1 * h * w, roll: .07 * sin(a) * w, spine: [-.08, 0], head: [-.12, .22 * sin(a / 2)] };
  },
  s1_tchin(t, V, w) {
    const go = hump(t, .9, 1.45, 2, 2.4), sip = hump(t, 2.5, 2.95, 3.9, 4.3), k = beatHit(t);
    const R = sip > .001 ? { at: "head", p: mix3([-.18, -.3, .3], [-.05, -.085, .235], sip), f: [.5, .1, 1], n: [1, 0, -.2], k: w, curl: "hold" } : grip(mix3([-.17, 1.17, .34], [-.12, 1.5 + .03 * k, .5], go), w, 1);
    return { arms: { R: [V(-.5, -.6, .6), V(.2, .4, .9)], L: [V(.9, -.6, 0), V(-.65, -.65, .3)] }, hands: { R, L: { p: [.2, 1.02, .06], f: [-.35, -.7, .45], n: [-1, 0, 0], k: w, curl: "loose" } }, feet: { R: [-.14, .125, .02 + .1 * go], L: [.15, .125, -.05] }, feetW: w, flat: .4,
      spine: [.12 * go - .12 * sip, .1 * go], head: [-.14 * go - .14 * sip, .06 * go], bob: .02 * go };
  },
  s1_nuage(t, V, w) { // assis sur son nuage, les jambes se balancent, puis un petit somme
    const lift = seg(t, .1, .9) * (1 - seg(t, 8.3, 8.9)), k = sin(t * 2.6), nap = hump(t, 4.2, 5, 7.4, 7.8), y = .035 * sin(t * 1.5) * lift;
    return { arms: { R: [V(-.42, -.88, -.1), V(-.12, -.92, .2)], L: [V(.42, -.88, -.1), V(.12, -.92, .2)] }, hands: { L: { at: "head", p: [.17, -.03, .06], f: [-.35, 1, 0], n: [-1, .1, 0], k: nap * w, curl: "fist" } }, fingers: { R: "flat", L: "loose" }, fingersK: w,
      legs: { R: [mixV(V, [-.12, -1, .05], [-.14, -.12, 1], lift), V(-.02, -1, .1 + .34 * k * lift * (1 - .7 * nap))], L: [mixV(V, [.12, -1, .05], [.14, -.12, 1], lift), V(.02, -1, .1 - .34 * k * lift * (1 - .7 * nap))] },
      bob: (.02 + y) * lift, spine: [-.06 + .12 * nap, 0], head: [.05 + .22 * nap - .1 * lift, .3 * sin(t * .8) * (1 - nap)], roll: .035 * sin(t * 1.1) * lift };
  },
  s1_jongle(t, V, w) {
    const eat = hump(t, 5.5, 5.9, 6.4, 6.8), up = 1 - seg(t, 5.2, 5.5), H = s => { const p = jongleHand(min(t, 5.4), s); return { p, f: [-s * .15, .12, 1], n: [-s * .1, 1, .05], k: w, curl: "cup" }; };
    return { arms: { R: [V(-.45, -.85, .2), V(.1, .05, 1)], L: [V(.45, -.85, .2), V(-.1, .05, 1)] }, hands: { L: H(1), R: eat > .001 ? { at: "head", p: mix3([-.18, -.32, .3], [-.045, -.005, .2], eat), f: [.45, .75, -.1], n: [.3, .1, -1], k: w, curl: "hold" } : H(-1) }, feet: stand(.17), feetW: w, flat: .5,
      sway: .05 * sin(t * 3.5) * up, bob: -.02 * abs(sin(t * 3.5)) * up, head: [-.3 * up * w + .03, .1 * sin(t * 7) * up], spine: [-.05 * up, 0] };
  },
  s1_ombrelle(t, V, w) {
    const g = sin(t * 2.4), look = hump(t, 1.2, 1.6, 2.8, 3.2), l = max(0, g), r = max(0, -g);
    return { arms: { R: [V(-.5, -.7, .5), V(.15, .85, .45)], L: [V(.8, -.5, .25), V(.6, .1, .75)] }, hands: { R: { p: [-.2, 1.34 + .015 * g, .3], f: [.55, .2, .9], n: [1, 0, -.35], k: w, curl: "hold" }, L: { p: [.5, 1.22 + .03 * g, .36], f: [.45, .05, 1], n: [0, 1, 0], k: w, curl: "cup" } },
      feet: { R: [-.14 - .06 * r, .125 + .06 * r, -.02], L: [.14 + .06 * l, .125 + .06 * l, .04] }, feetW: w, flat: .4, sway: .12 * g * w, roll: .05 * g * w, head: [-.2 * look, .16 + .2 * g * (1 - look)], spine: [-.04, .06 * g] };
  },
  s1_bulle(t, V, w) { // elle gonfle, il louche dessus, elle éclate, il sursaute
    const g = seg(t, .6, 3.5), boom = hump(t, 3.6, 3.68, 3.9, 4.5), puff = .02 * sin(t * 5) * (t < 3.6 ? 1 : 0), hip = s => ({ p: [s * .205, 1.1, .075], f: [-s * .3, -.72, .5], n: [-s, .02, -.1], k: w * (1 - boom), curl: "loose" });
    return { arms: { R: [V(-.85, -.55 + .5 * boom, .1), V(.65 - 1.1 * boom, -.65 + 1.5 * boom, .3)], L: [V(.85, -.55 + .5 * boom, .1), V(-.65 + 1.1 * boom, -.65 + 1.5 * boom, .3)] }, hands: { R: hip(-1), L: hip(1) }, fingers: { R: "flat", L: "flat" }, fingersK: w * boom,
      feet: stand(.17), feetW: w, flat: .5, spine: [-.1 * g * (t < 3.6 ? 1 : 0) - .22 * boom + puff, 0], head: [-.12 * g * (t < 3.6 ? 1 : 0) - .2 * boom, .03 * sin(t * 3)], bob: .07 * boom * w, sway: .05 * sin(t * 2) };
  },
  s1_cerfvolant(t, V, w) {
    const g = sin(t * 1.7), pull = max(0, sin(t * 3.4)) ** 3;
    return { arms: { R: [V(-.4, -.5, .7), V(.15, .45, .9)], L: [V(.4, -.8, .4), V(-.2, .2, .95)] }, hands: { R: { p: [-.1 + .1 * g, 1.5 - .1 * pull, .42 - .08 * pull], f: [.35, .6, .8], n: [1, -.1, -.2], k: w, curl: "fist" }, L: { p: [.12 + .06 * g, 1.17, .36], f: [-.45, .15, 1], n: [-1, 0, -.2], k: w, curl: "hold" } },
      feet: { R: [-.17, .125, -.14], L: [.17, .125, .12] }, feetW: w, flat: .4, pitch: -.1 * w - .07 * pull * w, sway: .16 * g * w, roll: .06 * g * w, drop: .04 * w, head: [-.32 * w, .2 * g], spine: [-.1 - .05 * pull, .1 * g] };
  },
};
function mixV(V, a, b, k) { return V(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)); }
function beatHit(t) { return max(0, 1 - abs(t - 1.5) / .12); }
export const ATELIER_FACES = {
  s1_the: t => (t < 4.4 ? "happy" : t < 7.4 ? "calm" : t < 9 ? "happy" : "proud"), s1_claquettes: t => (t < 7.5 ? "joy" : "proud"), s1_orchestre: t => (t < 9.6 ? "calm" : "proud"),
  s1_ronde: "joy", s1_tchin: t => (t < 2.4 ? "joy" : "calm"), s1_nuage: t => (t > 4.3 && t < 7.5 ? "calm" : "happy"), s1_jongle: t => (t < 5.3 ? "awe" : "joy"), s1_ombrelle: "happy", s1_bulle: t => (t < 3.6 ? "calm" : t < 4.5 ? "awe" : "happy"), s1_cerfvolant: "awe",
};

// ---------- Accessoires ----------
const std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: .5, ...o });
const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
const free = g => { g.removeFromParent(); g.traverse(m => { if (m.isInstancedMesh) m.dispose(); m.geometry?.dispose(); m.material?.dispose(); }); };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S3 = new THREE.Vector3(), A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), C3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), HQ = new THREE.Quaternion();
const inst = (g, geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; g.add(m); return m; };
const put = (m, i, x, y, z, s, rx = 0, ry = 0, rz = 0, sy = s, sz = s) => m.setMatrixAt(i, M.compose(A3.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S3.set(max(s, 1e-4), max(sy, 1e-4), max(sz, 1e-4))));
/** Images toujours tournées vers la caméra : la carte graphique garde la place, la taille et l'inclinaison de chacune. */
export const facing = m => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
  vec2 tilt = normalize(instanceMatrix[0].xy + vec2(1e-6, 0.0));
  mvPosition.xy += mat2(tilt.x, tilt.y, -tilt.y, tilt.x) * position.xy * length(instanceMatrix[0].xyz) * length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * mvPosition;`); }; m.customProgramCacheKey = () => "atelier-face"; return m; };
const card = tex => facing(new THREE.MeshBasicMaterial({ map: sugarTexture(tex), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
/** Creux de la main (repère du personnage), une fois les mains posées. */
const palm = (c, side, out) => { if (!c.bones?.[side + "HandMiddle1"]) return false; c.handFrame(side, B3, HQ); out.set(0, .082, -.034).applyQuaternion(HQ).add(B3); return true; };
const mouth = (c, out) => { const h = c.bones?.Head; if (!h) return false; const k = 1 / (h.getWorldScale(S3).x || 1); out.set(0, .055 * k, .125 * k); h.localToWorld(out); c.root.worldToLocal(out); return true; };
const link = (m, a, b) => { C3.subVectors(b, a); const L = C3.length() || 1e-4; m.position.copy(a).addScaledVector(C3, .5); m.quaternion.setFromUnitVectors(UP, C3.divideScalar(L)); m.scale.set(1, L, 1); };

/** Grand gobelet : thé au lait dégradé, perles au fond, opercule et grosse paille. */
function cup(tea = 0xe9b98a, straw = 0xff6fae) {
  const g = new THREE.Group(), glass = std(0xffffff, { transparent: true, opacity: .28, roughness: .08, depthWrite: false });
  g.liquid = add(g, lathe([[0, -.078], [.032, -.078], [.043, .05], [0, .05]]), std(tea, { roughness: .25 }));
  add(g, lathe([[0, -.085], [.034, -.085], [.0365, -.082], [.05, .078], [.053, .083], [.047, .083]]), glass);
  add(g, lathe([[.052, .078], [.054, .088], [.045, .094], [0, .096]]), std(0xfff4fa, { roughness: .3 }));
  g.pearls = inst(g, new THREE.SphereGeometry(.0085, 8, 6), std(0x2a120e, { roughness: .18 }), 26);
  for (let i = 0; i < 26; i++) { const a = i * 2.4; put(g.pearls, i, cos(a) * .0345, -.071 + floor(i / 9) * .013, sin(a) * .0345, 1); }
  const s = add(g, new THREE.CylinderGeometry(.0065, .0065, .2, 10), std(straw), .006, .09, 0); s.rotation.z = -.06;
  add(g, new THREE.TorusGeometry(.0455, .0035, 6, 28).rotateX(PI / 2), std(0xffcf6a, { metalness: .6, roughness: .3 }), 0, .012, 0); return g;
}
const macaronGeo = () => [lathe([[0, .02], [.026, .017], [.036, .008], [.037, .003], [.031, .002]], 18), lathe([[0, -.02], [.026, -.017], [.036, -.008], [.037, -.003], [.031, -.002]], 18), new THREE.CylinderGeometry(.031, .031, .009, 18)];
function macaron(col) { const g = new THREE.Group(), G = macaronGeo(), m = std(col, { roughness: .75, side: THREE.DoubleSide }); add(g, G[0], m); add(g, G[1], m); add(g, G[2], std(0xfff3e2)); return g; }
/** Petit nuage rond, fusionné à partir de boules. */
function cloud(list, mat) { const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 20, 14), m = inst(g, geo, mat, list.length); m.castShadow = true; list.forEach((b, i) => put(m, i, b[0], b[1], b[2], b[3], 0, 0, 0, b[3] * (b[4] || .85))); return g; }
const cloudMat = (o = {}) => std(0xffffff, { roughness: 1, emissive: 0xffc9e2, emissiveIntensity: .3, ...o });
/** Bouffée d'images (cœurs, étoiles…) qui montent en tournant doucement. */
function burst(g, tex, n, size) { const m = inst(g, new THREE.PlaneGeometry(1, 1), card(tex), n); return (t, x, y, z, speed = 1, wide = .5) => { m.visible = t > 0 && t < 1.2; if (!m.visible) return; for (let i = 0; i < n; i++) { const a = i * 2.4, k = t / 1.2, r = wide * (.3 + .7 * seed(i)) * (1 - (1 - k) ** 2); put(m, i, x + cos(a) * r, y + (k * (.5 + .5 * seed(i + 9)) - k * k * .25) * speed, z + sin(a) * r, size * (.7 + .5 * seed(i + 3)) * pop(k * 6) * (1 - ease((k - .6) / .4)), 0, 0, .4 * sin(a + t * 3)); } m.instanceMatrix.needsUpdate = true; }; }

// Joueurs qui font la même emote à plusieurs : chacun retrouve ses voisins ici (repères du monde).
const together = new Set();
function mate(me, reach) { let best = null, d = reach; for (const o of together) if (o !== me && o.id === me.id && o.c.root.parent && o.c.root.parent === me.c.root.parent) { const q = o.c.root.position.distanceTo(me.c.root.position); if (q < d) { d = q; best = o; } } return best; }
/** Le nouveau venu se cale sur la mesure de celui qui dansait déjà. */
const join = (me, reach, period) => { const o = mate(me, reach); if (o && me.c.overlay && o.c.overlay) me.c.overlay.t = o.c.overlay.t % period; };

/** Petite trousse commune, reprise par demandeEmotes.js. */
export const atelierKit = { add, lathe, free, inst, put, palm, ease, seg, hump, lerp, fract, pop, seed, mix3, rest };
export const atelierEffects = {
  s1_the(c) {
    const g = new THREE.Group(); c.root.add(g); const steel = std(0xffd6e8, { metalness: .75, roughness: .22 }), gold = std(0xffcf6a, { metalness: .8, roughness: .25 });
    const sh = new THREE.Group(); g.add(sh); add(sh, lathe([[0, -.1], [.036, -.1], [.04, -.094], [.05, .03], [.05, .036]]), steel); add(sh, lathe([[.051, .034], [.051, .046], [.036, .082], [.024, .09], [.024, .112], [.02, .118], [0, .118]]), gold); add(sh, new THREE.TorusGeometry(.0505, .004, 6, 28).rotateX(PI / 2), gold, 0, .034, 0);
    const K = cup(); g.add(K); const jet = add(g, new THREE.CylinderGeometry(.008, .005, 1, 8), std(0xe9b98a, { roughness: .2 })); const hearts = burst(g, "coeur", 9, .09), mist = burst(g, "nuage", 8, .16), p = new THREE.Vector3(), q = new THREE.Vector3(), m = new THREE.Vector3();
    return { update() {}, rig(t) {
      const h = theHands(t), fill = seg(t, 5.1, 6.9); if (!palm(c, "Right", p) || !palm(c, "Left", q)) return;
      if (h.sh > .5) { sh.position.lerpVectors(p, q, .5); sh.rotation.set(.35, 0, .45); } else { sh.position.copy(p); sh.rotation.set(.1, 0, lerp(.45, -2.05, h.up)); } sh.scale.setScalar(pop(t / .3) * (1 - seg(t, 7, 7.3))); sh.visible = t < 7.3;
      K.visible = t > 4.45; K.scale.setScalar(max(.001, pop((t - 4.45) / .3) * (1 - seg(t, 9.75, 10)))); K.position.copy(q); K.rotation.set(-.25 * h.sip, 0, .05); K.liquid.scale.y = max(.05, fill); K.liquid.position.y = -.078 * (1 - fill);
      jet.visible = t > 5.1 && t < 6.9; if (jet.visible) { p.set(.118, 0, 0).applyAxisAngle(A3.set(0, 0, 1), sh.rotation.z + PI / 2).add(sh.position); m.copy(q); m.y -= .06 - .1 * fill; link(jet, p, m); }
      mist(t - 7, sh.position.x, sh.position.y, sh.position.z, .5, .25); hearts(t - 9.15, q.x, q.y + .1, q.z, 1, .4);
    }, dispose() { free(g); } };
  },
  s1_claquettes(c) {
    const g = new THREE.Group(); c.root.add(g); const cane = new THREE.Group(); g.add(cane);
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d"); x.fillStyle = "#fff7fb"; x.fillRect(0, 0, 64, 64); x.fillStyle = "#ff4f94"; for (const o of [-64, 0, 64]) { x.beginPath(); x.moveTo(o, 64); x.lineTo(o + 30, 64); x.lineTo(o + 94, 0); x.lineTo(o + 64, 0); x.fill(); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(14, 1);
    add(cane, new THREE.TubeGeometry(Object.assign(new THREE.Curve(), { getPoint: (u, o = new THREE.Vector3()) => o.copy(CANE(u)) }), 60, .0135, 10), std(0xffffff, { map: tx, roughness: .25 }));
    add(cane, new THREE.SphereGeometry(.0165, 12, 8), std(0xffcf6a, { metalness: .7, roughness: .3 }), 0, -.9, 0);
    const floorM = new THREE.MeshBasicMaterial({ color: 0xffc4e2, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide }), ring = add(g, new THREE.RingGeometry(.62, .7, 48).rotateX(-PI / 2), floorM, 0, .012, 0), stars = inst(g, new THREE.PlaneGeometry(1, 1), card("etoile"), 18), p = new THREE.Vector3(); ring.castShadow = false;
    let Z = null; const cercle = nappe(ring, () => anneau(.62, .7)), sol = suitSol(c, () => { Z = zone(c, -1.1, 1.1, -1.1, 1.1); cercle.pose(Z); });
    return { update(t) {
      sol(t); const n = floor(t / B_CLAQ), k = fract(t / B_CLAQ), on = pop(t / .4) * (1 - seg(t, 8.6, 9)); ring.scale.setScalar(on * (1 + .05 * (1 - k))); cercle.suit(on * (1 + .05 * (1 - k))); floorM.opacity = .35 + .35 * (1 - k);
      for (let i = 0; i < 18; i++) { const b = floor(i / 6), u = (k + b) / 3, a = i % 6 / 6 * TAU + (n - b) * 1.1, r = .55 + .5 * u; put(stars, i, cos(a) * r, .06 + .55 * u - .5 * u * u + Z.y(cos(a) * r, sin(a) * r), sin(a) * r, n >= b ? .11 * on * (1 - u) : 0, 0, 0, a + u * 4); } stars.instanceMatrix.needsUpdate = true;
    }, rig(t) { if (!palm(c, "Right", p)) return; const tw = hump(t, 2.7, 3, 4.4, 4.8), fin = seg(t, 7.5, 7.9); cane.position.copy(p); cane.scale.setScalar(max(.001, pop(t / .3) * (1 - seg(t, 8.75, 9))) * (tw + fin > .01 ? 1 : min(1.15, max(.6, (p.y - .02) / .9)))); cane.rotation.set(0, 0, TAU * 3 * ease((t - 2.75) / 1.95) + fin * 2.55); },
    dispose() { tx.dispose(); cercle.jette(); free(g); } };
  },
  s1_orchestre(c) {
    const g = new THREE.Group(); c.root.add(g); const baton = new THREE.Group(); g.add(baton); add(baton, new THREE.CylinderGeometry(.0028, .0055, .34, 8), std(0xfffaf0), 0, .17, 0); add(baton, lathe([[0, -.045], [.012, -.036], [.015, -.015], [.007, .012], [0, .012]], 14), std(0xff5f9e, { roughness: .3 }));
    const tints = [0xffc4e0, 0xbdeef0, 0xffe6ac, 0xd3c4ff, 0xc9f2d2], sing = [], ink = std(0x5a2a4e, { roughness: .6 }), cheek = std(0xff8fb8, { roughness: 1 }), tongue = std(0xff6f96);
    for (let i = 0; i < 5; i++) { const s = cloud([[0, 0, 0, .15], [-.13, -.03, -.01, .11], [.13, -.03, -.01, .11], [-.07, .08, -.03, .1], [.07, .09, -.03, .11]], cloudMat({ emissive: tints[i], color: tints[i], emissiveIntensity: .35 }));
      for (const e of [-1, 1]) { add(s, new THREE.SphereGeometry(.013, 10, 8), ink, e * .048, .022, .143); const k = add(s, new THREE.SphereGeometry(.018, 10, 8), cheek, e * .088, -.012, .118); k.scale.z = .35; }
      s.mouth = add(s, new THREE.SphereGeometry(.026, 14, 10), ink, 0, -.03, .136); s.lick = add(s, new THREE.SphereGeometry(.015, 10, 8), tongue, 0, -.043, .148); g.add(s); sing.push(s); }
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d"); x.fillStyle = x.strokeStyle = "#fff"; x.lineWidth = 6; for (const o of [14, 42]) { x.beginPath(); x.ellipse(o, 50, 10, 7.5, -.4, 0, TAU); x.fill(); x.beginPath(); x.moveTo(o + 8, 48); x.lineTo(o + 8, 14); x.stroke(); } x.lineWidth = 10; x.beginPath(); x.moveTo(20, 16); x.lineTo(52, 11); x.stroke();
    const nt = new THREE.CanvasTexture(cv), notes = inst(g, new THREE.PlaneGeometry(1, 1), facing(new THREE.MeshBasicMaterial({ map: nt, transparent: true, depthWrite: false, side: THREE.DoubleSide })), 15), col = new THREE.Color(), p = new THREE.Vector3(); for (let i = 0; i < 15; i++) notes.setColorAt(i, col.set([0xff5f9e, 0x2fb8bc, 0xf0a020, 0x8a6aff, 0x46b46a][i % 5]));
    return { update(t) {
      const b = t / B_VALSE, end = seg(t, 11.1, 11.3), grand = seg(t, 9.6, 10.4), on = 1 - seg(t, 11.65, 12);
      for (let i = 0; i < 5; i++) { const a = (i - 2) * .62, s = sing[i], v = i === 2 ? 1 : i % 2 ? (b % 3 >= 1 ? 1 : 0) : (b % 3 < 1.2 ? 1 : 0), o = max(grand, v * (.55 + .45 * abs(sin(b * PI)))) * (1 - end); s.position.set(sin(a) * 1.05, 1.62 + .42 * cos(a * 1.35) + .04 * sin(t * 2 + i), -.28 - .42 * cos(a)); s.rotation.set(0, a * -.35, .1 * sin(b * PI / 3 + i)); s.scale.setScalar(max(.001, pop((t - i * .09) / .4) * on * (1 + .07 * o))); s.mouth.scale.set(.85 + .25 * o, .22 + o, .5); s.lick.scale.set(1, .1 + .7 * o, .4); }
      for (let i = 0; i < 15; i++) { const u = fract(t * .42 + i / 15), q = i % 5, a = (q - 2) * .62; put(notes, i, sin(a) * (1.05 + .3 * u) + .07 * sin(u * 9 + i), 1.75 + .42 * cos(a * 1.35) + u * .75, -.1 - .3 * cos(a), .13 * pop(u * 6) * (1 - ease((u - .55) / .45)) * on * (1 - end) * min(1, t), 0, 0, .3 * sin(u * 7 + i)); } notes.instanceMatrix.needsUpdate = true;
    }, rig(t) { if (!palm(c, "Right", p)) return; baton.position.copy(p); C3.set(.12, .55, .85).normalize(); baton.quaternion.setFromUnitVectors(UP, C3); baton.scale.setScalar(max(.001, pop(t / .3) * (1 - seg(t, 11.7, 12)))); }, dispose() { nt.dispose(); free(g); } };
  },
  s1_ronde(c) {
    const me = { id: "s1_ronde", c }, g = new THREE.Group(), n = 30, cols = [0xff7ab4, 0x6fded6, 0xffd36a], col = new THREE.Color(); join(me, 7, 4); together.add(me); c.root.add(g);
    const band = inst(g, new THREE.SphereGeometry(1, 10, 8), std(0xffffff, { emissive: 0xffc4e0, emissiveIntensity: .25 }), n * 2), hearts = burst(g, "coeur", 10, .13), a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < n * 2; i++) band.setColorAt(i, col.set(cols[i % 3]));
    return { update() {}, rig(t) { // seul : deux rubans suivent les mains ; à plusieurs : une guirlande relie les danseurs
      const o = mate(me, 7), on = min(1, t * 3) * (1 - seg(t, 7.6, 8));
      for (const s of [0, 1]) { if (!palm(c, s ? "Left" : "Right", a)) continue; if (o && !s) { o.c.root.updateMatrixWorld(); b.set(0, 1.35, 0); o.c.root.localToWorld(b); c.root.worldToLocal(b); } const x = s ? 1 : -1, tail = !(o && !s);
        for (let i = 0; i < n; i++) { const u = i / (n - 1); if (tail) put(band, s * n + i, a.x + x * u * .5 * cos(u * 2 + t), a.y - .5 * u * u + .07 * sin(u * 11 - t * 9), a.z - u * .35 + .07 * cos(u * 9 - t * 7), .02 * (1 - .75 * u) * on); else put(band, i, lerp(a.x, b.x, u), lerp(a.y, b.y, u) - .3 * sin(u * PI) + .04 * sin(u * 14 - t * 8), lerp(a.z, b.z, u), .026 * on); } }
      band.instanceMatrix.needsUpdate = true; hearts(o ? t % 2 : -1, 0, 1.75, 0, 1, .6);
    }, dispose() { together.delete(me); free(g); } };
  },
  s1_tchin(c) {
    const me = { id: "s1_tchin", c }, g = new THREE.Group(); together.add(me); c.root.add(g); if (mate(me, 4)) { const o = mate(me, 4); if (c.overlay && o.c.overlay?.t < .9) c.overlay.t = o.c.overlay.t; }
    const K = cup([0xe9b98a, 0xb79cff, 0x9fe0b0, 0xffa6c8][together.size % 4], 0x2fb8bc); g.add(K); const hearts = burst(g, "coeur", 12, .12), drops = burst(g, "goutte", 9, .05), p = new THREE.Vector3(), b = new THREE.Vector3(0, 1.7, .55);
    return { update() {}, rig(t) { if (!palm(c, "Right", p)) return; const sip = hump(t, 2.5, 2.95, 3.9, 4.3), go = hump(t, .9, 1.45, 2, 2.4); K.position.copy(p); K.rotation.set(.12 * go - .25 * sip, 0, -.05); K.scale.setScalar(max(.001, pop(t / .3) * (1 - seg(t, 4.7, 5)))); K.liquid.scale.y = 1 - .4 * seg(t, 3, 3.9); K.liquid.position.y = -.031 * seg(t, 3, 3.9);
      const o = t > 1.45 && t < 2.8 ? mate(me, 4) : null; if (o) { b.copy(o.c.root.position); c.root.worldToLocal(b); b.multiplyScalar(.5).setY(1.75); } drops(t - 1.5, p.x, p.y + .1, p.z, .5, .2); hearts(o ? t - 1.5 : -1, b.x, b.y, b.z, 1.2, .6); }, dispose() { together.delete(me); free(g); } };
  },
  s1_nuage(c) {
    const mat = cloudMat(), s = cloud([[0, -.02, 0, .3, .55], [-.27, -.05, .02, .21, .7], [.27, -.05, .02, .21, .7], [0, -.05, .19, .22, .62], [-.17, -.04, -.18, .21, .75], [.17, -.04, -.18, .21, .75], [-.4, -.09, -.02, .12, .8], [.4, -.09, -.02, .12, .8], [-.12, .08, -.27, .15, .9], [.12, .1, -.27, .16, .9]], mat); c.root.add(s);
    const zz = burst(s, "etoile", 7, .09), hips = new THREE.Vector3(), under = inst(s, new THREE.SphereGeometry(1, 10, 8), std(0xffe0ee, { roughness: 1, transparent: true, opacity: .75 }), 6);
    return { update() {}, rig(t) { const b = c.bones?.Hips; if (!b) return; b.getWorldPosition(hips); c.root.worldToLocal(hips); s.position.set(hips.x, hips.y - (c.seatH?.() ?? .11) - .115, hips.z - .02); const k = pop((t - .1) / .5) * (1 - seg(t, 8.5, 9)); s.scale.set(max(.001, k * (1 + .02 * sin(t * 2))), max(.001, k), max(.001, k)); s.rotation.z = .03 * sin(t * 1.1);
      for (let i = 0; i < 6; i++) { const u = fract(t * .5 + i / 6), a = i * 2.4; put(under, i, cos(a) * .25, -.18 - .3 * u, sin(a) * .18, .055 * (1 - u) * min(1, t)); } under.instanceMatrix.needsUpdate = true; zz(t > 5 && t < 7.4 ? (t - 5) % 1.2 : -1, .25, .8, .1, .8, .25); }, dispose() { free(s); } };
  },
  s1_jongle(c) {
    const g = new THREE.Group(); c.root.add(g); const L = [0xff8cc0, 0x8fdcb4, 0xffcf6a].map(k => { const m = macaron(k); m.scale.setScalar(1.9); g.add(m); return m; }), P = 1.35, crumbs = burst(g, "macaron", 6, .035), a = new THREE.Vector3(), b = new THREE.Vector3();
    return { update() {}, rig(t) { // cascade à trois : lancé d'une main, rattrapé par l'autre
      if (!palm(c, "Right", a) || !palm(c, "Left", b)) return; a.y += .03; b.y += .03;
      for (let i = 0; i < 3; i++) { const m = L[i], q = t / P * 2 + i * 2 / 3, n = floor(q), u = fract(q), from = (n + i) % 2 ? a : b, to = from === a ? b : a, fly = min(1, u / .72); m.position.lerpVectors(from, to, fly); m.position.y += 3.1 * fly * (1 - fly); m.rotation.set(q * 5, 0, q * 3 + i);
        if (t > 5.2) { if (i === 0) { m.position.copy(a); m.position.y -= .01 * seg(t, 5.4, 5.8); m.rotation.set(1.2, .3, .3); m.scale.setScalar(1.9 * (t > 6.35 ? 0.001 : t > 6.05 ? .85 : 1)); } else { m.scale.setScalar(max(.001, 1.9 * (1 - seg(t, 5.2, 5.5)))); } } else m.scale.setScalar(1.9 * max(.001, pop((t - i * .1) / .3))); }
      crumbs(t - 6.05, a.x, a.y, a.z + .03, .2, .12); }, dispose() { free(g); } };
  },
  s1_ombrelle(c) {
    const g = new THREE.Group(), o = new THREE.Group(), top = new THREE.Group(); c.root.add(g); g.add(o); o.add(top); const n = 8, R = .62, H = .27, pos = [], colr = [], idx = [], k = new THREE.Color(), tone = [0xff8cc0, 0xfff4e6];
    for (let s = 0; s < n; s++) for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) { const u = i / 8, v = j / 6, a = (s + v) / n * TAU, sag = 1 - .09 * sin(v * PI) * u * u, r = R * sin(u * 1.45) / sin(1.45) * sag; pos.push(cos(a) * r, H * cos(u * 1.45) + .03 * sin(v * PI) * u * u, sin(a) * r); k.set(tone[s % 2]); if (u > .86) k.set(0x6fd6d2); colr.push(k.r, k.g, k.b); if (i < 8 && j < 6) { const q = s * 63 + i * 7 + j; idx.push(q, q + 1, q + 7, q + 1, q + 8, q + 7); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3)); geo.setIndex(idx); geo.computeVertexNormals(); add(top, geo, std(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: .6 }));
    const gold = std(0xffcf6a, { metalness: .7, roughness: .3 }), balls = inst(top, new THREE.SphereGeometry(.014, 8, 6), gold, 9); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; put(balls, i, cos(a) * R, H * cos(1.45), sin(a) * R, 1); } put(balls, 8, 0, H + .02, 0, 1.6); top.position.y = .62;
    add(o, new THREE.CylinderGeometry(.008, .008, .98, 10), std(0xfff4e6), 0, .4, 0); add(o, new THREE.TorusGeometry(.038, .011, 8, 18, PI), std(0xff5f9e, { roughness: .3 }), .038, -.09, 0).rotation.z = PI;
    const N2 = 26, rain = inst(g, new THREE.PlaneGeometry(1, 1), card("bonbon"), N2), p = new THREE.Vector3(); let Z = null; const sol = suitSol(c, () => { Z = zone(c, -2, 2, -2, 2, .25); }); for (let i = 0; i < N2; i++) rain.setColorAt(i, k.set([0xff8cc0, 0x6fded6, 0xffd36a, 0xb79cff, 0xff9d7a][i % 5]));
    return { update() {}, rig(t) { sol(t); if (!palm(c, "Right", p)) return; const op = pop((t - .15) / .45) * (1 - seg(t, 7.4, 7.8)), sc = pop(t / .3) * (1 - seg(t, 7.7, 8)); o.position.copy(p); o.rotation.set(-.12, 0, -.2 + .05 * sin(t * 2.4)); o.scale.setScalar(max(.001, sc)); top.scale.set(max(.12, op), 1.6 - .6 * op, max(.12, op)); top.rotation.y = t * 1.4;
      A3.set(0, .62 + H * .55, 0).applyQuaternion(o.quaternion); const cx = p.x + A3.x, cy = p.y + A3.y, cz = p.z + A3.z, on = min(1, max(0, t - .5) * 2) * (1 - seg(t, 7, 7.6));
      for (let i = 0; i < N2; i++) { const u = fract(t * .75 + seed(i)), a = i * 2.4 + floor(t * .75 + seed(i)) * 1.7, r = 1.05 * Math.sqrt(seed(i + 40)), hit = r < R, y0 = 3.1, yh = hit ? cy + .16 * (1 - r / R) : .05 + Z.y(cx + cos(a) * r, cz + sin(a) * r), q = u / .6; let x = cos(a) * r, z = sin(a) * r, y; if (q < 1) y = lerp(y0, yh, q * q); else { const e = (u - .6) / .4; if (hit) { const f = R + .1 + e * .35; x = lerp(x, cos(a) * f, min(1, e * 1.6)); z = lerp(z, sin(a) * f, min(1, e * 1.6)); y = max(.05 + Z.y(cx + x, cz + z), yh + .75 * e - 3.4 * e * e); } else y = yh + .12 * abs(sin(e * PI * 2)) * (1 - e); } put(rain, i, cx + x, y, cz + z, .085 * on * (1 - ease((u - .9) / .1)), 0, 0, a + u * 7); } rain.instanceMatrix.needsUpdate = true; }, dispose() { free(g); } };
  },
  s1_bulle(c) {
    const g = new THREE.Group(); c.root.add(g); const ball = add(g, new THREE.SphereGeometry(1, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xff7ab8, roughness: .12, clearcoat: 1, transparent: true, opacity: .82 })), gl = add(ball, new THREE.SphereGeometry(.16, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }), -.45, .55, .62), bits = inst(g, new THREE.SphereGeometry(1, 8, 6), std(0xff7ab8, { roughness: .2 }), 18), p = new THREE.Vector3(); gl.scale.set(1.3, .8, .5); gl.castShadow = false;
    return { update() {}, rig(t) { if (!mouth(c, p)) return; const r = .012 + .165 * seg(t, .5, 3.5) + .008 * sin(t * 9) * (t > 1 ? 1 : 0); ball.visible = t > .4 && t < 3.6; ball.scale.setScalar(r); ball.position.set(p.x, p.y - r * .1, p.z + r * .95); bits.visible = t >= 3.6 && t < 4.7; if (!bits.visible) return; const e = t - 3.6; for (let i = 0; i < 18; i++) { const a = i * 2.4, y = 1 - i / 9, q = Math.sqrt(1 - min(1, y * y)); put(bits, i, p.x + cos(a) * q * (.17 + e * 1.1), p.y + y * (.17 + e * .9) - 3.2 * e * e, p.z + .16 + sin(a) * q * (.17 + e * 1.1), .02 * (.6 + .6 * seed(i)) * (1 - e / 1.1)); } bits.instanceMatrix.needsUpdate = true; }, dispose() { free(g); } };
  },
  s1_cerfvolant(c) {
    const g = new THREE.Group(), kite = new THREE.Group(); c.root.add(g); g.add(kite); const sh = [[0, .42], [-.32, .08], [0, -.46], [.32, .08]], tone = [0xff7ab4, 0x6fded6, 0xffd36a, 0xb79cff];
    for (let i = 0; i < 4; i++) { const a = sh[i], b = sh[(i + 1) % 4], geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([0, .08, .06, a[0], a[1], 0, b[0], b[1], 0], 3)); geo.computeVertexNormals(); add(kite, geo, std(tone[i], { side: THREE.DoubleSide, roughness: .7, emissive: tone[i], emissiveIntensity: .18 })); }
    const wood = std(0xfff0d8); add(kite, new THREE.CylinderGeometry(.007, .007, .88, 6), wood, 0, -.02, -.004); const bar = add(kite, new THREE.CylinderGeometry(.007, .007, .64, 6), wood, 0, .08, -.004); bar.rotation.z = PI / 2;
    const face = new THREE.Mesh(new THREE.CircleGeometry(.1, 24), new THREE.MeshBasicMaterial({ map: sugarTexture("nuage"), transparent: true })); face.position.set(0, .06, .07); kite.add(face);
    const line = add(g, new THREE.CylinderGeometry(.0028, .0028, 1, 5), std(0xffffff)), tail = inst(g, new THREE.OctahedronGeometry(1), std(0xffffff, { roughness: .6 }), 9), k = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), reel = add(g, new THREE.CylinderGeometry(.026, .026, .1, 14), std(0xff5f9e, { roughness: .35 })); for (let i = 0; i < 9; i++) tail.setColorAt(i, k.set(tone[i % 4]));
    return { update() {}, rig(t) { if (!palm(c, "Right", a) || !palm(c, "Left", b)) return; const s = pop(t / .4) * (1 - seg(t, 7.6, 8)), up = seg(t, .1, 1.3), x = .75 * sin(t * 1.7 - .5) * up, y = 1.7 + (1.35 + .28 * sin(t * 3.4)) * up, z = .6 + .95 * up; reel.position.copy(b); reel.rotation.z = PI / 2; reel.rotation.x = t * 9; reel.scale.setScalar(max(.001, s)); kite.position.set(x, y, z); kite.rotation.set(-.35, -.25 * x, -.55 * cos(t * 1.7 - .5) * up); kite.scale.setScalar(max(.001, s));
      b.set(0, .02, .06).applyEuler(kite.rotation).add(kite.position); link(line, a, b); line.visible = s > .5; for (let i = 0; i < 9; i++) { const u = (i + 1) / 9; A3.set(.13 * sin(u * 6 - t * 7) * u, -.46 - u * .85, 0).applyEuler(kite.rotation); put(tail, i, x + A3.x, y + A3.y, z + A3.z - .1 * u, .042 * s, 0, t * 3, u * 6 - t * 7, .022 * s, .012 * s); } tail.instanceMatrix.needsUpdate = true; }, dispose() { free(g); } };
  },
};
/** Silhouette de la canne : longue tige puis crosse. */
const CV = new THREE.Vector3();
function CANE(u) { if (u < .8) return CV.set(0, -.9 + u / .8 * .95, 0); const a = (u - .8) / .2 * PI * 1.1; return CV.set(0, .05 + .062 * sin(a), .062 - .062 * cos(a)); }

// ---------- Musiques originales (jouées par le petit orchestre d'audio.js) ----------
export const atelierMusic = {
  s1_the(K) { // bossa de comptoir : piano électrique, basse ronde, shaker en doubles croches
    const b = B_THE, ch = [[62, 65, 69, 72], [55, 65, 71, 76], [60, 64, 67, 71], [57, 61, 67, 70]], mel = [[0, 81], [1.5, 79], [2.5, 77], [4, 76], [5.5, 74], [6.5, 77], [8, 79], [9.5, 76], [10.5, 72], [12, 73], [13.5, 76], [14.5, 81], [16, 84]];
    for (let i = 0; i < 16; i++) { const c = ch[floor(i / 4) % 4], t = i * b; K.bass(t, c[0] - 24, b * .8, "triangle", 500, .8); K.bass(t + b * .75, c[0] - 17, b * .3, "triangle", 500, .5); if (i % 2 === 0) { K.keys(t, c, b * .9, 1); K.keys(t + b * 1.5, c, b * .4, .8); } for (let q = 0; q < 4; q++) K.hat(t + q * b / 4, false, t < 4.4 ? (q % 2 ? .9 : 1.5) : .5); if (i % 2) K.clap(t, .35); else K.kick(t, .55); }
    for (const [q, m] of mel) K.pluck(q * b, m, b * .5, .9, "triangle"); [0, 4, 7, 12].forEach((n, i) => K.pluck(16.2 * b + i * .06, 72 + n, .5, .9, "triangle")); K.keys(16.2 * b, [60, 64, 67, 71, 74], .7, 1.2);
  },
  s1_claquettes(K) { // swing de music-hall : contrebasse qui marche, claquettes en triolets
    const b = B_CLAQ, walk = [48, 52, 55, 57, 53, 57, 60, 57, 50, 53, 57, 60, 55, 53, 52, 50], mel = [[0, 76], [.67, 77], [1, 79], [2.67, 76], [4, 81], [4.67, 79], [5, 77], [6.67, 74], [8, 77], [8.67, 78], [9, 79], [10.67, 81], [12, 83], [13, 79], [14, 74]];
    for (let i = 0; i < 19; i++) { const t = i * b; K.bass(t, walk[i % 16] - 12, b * .7, "triangle", 420, .95); K.hat(t, i % 2 === 1, .8); if (i % 2) K.hat(t + b * .67, false, .7); K.snare(t, .28); K.hat(t + b * .34, false, 1.6); K.snare(t + b * .67, .4); if (i % 4 === 1) K.keys(t, [64, 67, 69, 72], b * .4, .9); }
    for (const [q, m] of mel) K.lead(q * b, m, b * .5, .75); const e = 19 * b; [0, .16, .32].forEach((d, i) => { K.snare(e + d, .8); K.lead(e + d, [79, 83, 84][i], i === 2 ? .7 : .13, 1); }); K.kick(e + .32, 1); K.chord(e + .32, [60, 64, 67, 72], .7, 1.2);
  },
  s1_orchestre(K) { // valse : cordes, pizzicati, un chœur de nuages, puis le grand accord final
    const b = B_VALSE, ch = [[48, 64, 67, 72], [45, 60, 64, 69], [53, 65, 69, 72], [55, 62, 67, 71]], mel = [[0, 79, 2], [2, 76, 1], [3, 81, 2], [5, 79, 1], [6, 77, 1], [7, 76, 1], [8, 77, 1], [9, 74, 3], [12, 76, 2], [14, 79, 1], [15, 84, 2], [17, 83, 1], [18, 81, 1], [19, 79, 1], [20, 77, 1], [21, 79, 3]];
    for (let i = 0; i < 24; i++) { const c = ch[floor(i / 3) % 4], t = i * b; if (i % 3 === 0) { K.bass(t, c[0] - 12, b * 1.6, "triangle", 420, .9); K.chord(t, c.slice(1), b * 2.7, .55, 1500); } else for (const m of c.slice(1)) K.pluck(t, m, b * .22, .5, "triangle"); }
    for (const [q, m, l] of mel) { K.lead(q * b, m, l * b * .85, .8); K.keys(q * b, [m - 12, m], l * b * .8, .7); }
    for (let i = 0; i < 12; i++) K.pluck(9.6 + i * .11, 60 + [0, 4, 7, 12, 16, 19, 24, 19, 24, 28, 31, 36][i], .2, .7, "triangle"); K.chord(9.7, [48, 60, 64, 67, 72, 76], 1.35, 1.3, 3000); K.snare(11.15, .7); K.kick(11.15, 1); K.chord(11.15, [48, 60, 64, 67, 72], .25, 1.5, 3500);
  },
};
// Petits outils partagés avec la troisième vague (sugarSpectacle.js).
export { ease, seg, hump, lerp, fract, pop, seed, mix3, std, add, lathe, free, inst, put, card, palm, cloud, cloudMat, burst, together, mate, join };
