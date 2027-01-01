// Petites scènes des cochons du passe : chacun a la sienne, jouée seconde par seconde. Les gestes passent par les déformations du modèle,
// le reste (odeurs, jus, fumée, éclats) tient dans un seul lot dessiné d'un coup, et rien ne tourne quand rien ne se passe.
import * as THREE from "three";
import { audio } from "./audio.js";

const V3 = THREE.Vector3, lisse = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bosse = (t, a, d) => t > a && t < a + d ? Math.sin((t - a) / d * Math.PI) : 0, hasard = (a, b) => a + Math.random() * (b - a);
const ressort = (t, f, k) => t > 0 ? Math.exp(-k * t) * Math.sin(f * t) : 0;
/** Valeur d'une suite d'étapes [temps, valeur], adoucie entre deux. */
const etapes = (L, t) => { if (t <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (t < L[i][0]) return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * lisse(L[i - 1][0], L[i][0], t); return L[L.length - 1][1]; };

// ---------- Le lot : fumée (0), éclat (1), goutte (2), ruban d'odeur (3) ----------
const MAX = 220, L = [], RUBANS = new Map(); let lot = null, avant = 0, minuterie = 0, A, B, C;
export function lotEffets() {
  if (lot) return lot; const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  [A, B, C] = ["iA", "iB", "iC"].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 iA, iB, iC; varying vec2 vU; varying vec4 vC; varying float vM;
      void main() { vU = position.xy; vC = iB; vM = iC.w; vec4 mv = viewMatrix * vec4(iA.xyz, 1.); vec2 d = (viewMatrix * vec4(iC.xyz, 0.)).xy; float l = length(d), s = fract(iC.w) * 6.283;
        vec2 ax = l > 1e-4 ? d / l : vec2(sin(s), cos(s)); if (iC.w >= 1. && iC.w < 2.) ax = vec2(0., 1.); vec2 pe = vec2(ax.y, -ax.x);
        mv.xy += (ax * vU.y * (1. + l) + pe * vU.x / sqrt(1. + l * .6)) * iA.w; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vM;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { float d = length(vU), a = vC.a, add = 0.; vec3 c = vC.rgb;
        if (vM < 1.) { vec2 q = vU * 1.7 + fract(vM) * 57.; float k = .6 * n(q) + .4 * n(q * 2.3); a *= pow(smoothstep(1., .05, d + (k - .5) * .5), 1.4) * (.5 + .7 * k); c *= .82 + .3 * k + .1 * vU.y; }
        else if (vM < 2.) { vec2 q = abs(vU); float e = max(0., 1. - d); a *= min(1., e * e * (.03 / (q.x + .02) + .03 / (q.y + .02)) + smoothstep(.16, 0., d)); add = 1.; }
        else if (vM < 3.) { if (d > 1.) discard; float z = sqrt(1. - d * d); c *= .62 + .5 * z; c += .75 * smoothstep(.3, .05, distance(vU, vec2(-.33, .38))); a *= mix(1., .72, z); }
        else { a *= exp(-vU.x * vU.x * 4.5) * smoothstep(1., .25, abs(vU.y)); add = .35; }
        if (a < .004) discard; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - add)); }` });
  g.userData.shared = m.userData.shared = true; lot = new THREE.Mesh(g, m); lot.frustumCulled = false; lot.renderOrder = 6; lot.name = "effetsCochons"; return lot;
}
const sceneDe = o => { while (o.parent) o = o.parent; return o.isScene ? o : null; };
function pret(bag) { const s = sceneDe(bag); if (!s) return false; lotEffets(); if (lot.parent !== s) { L.length = 0; s.add(lot); } clearTimeout(minuterie); minuterie = setTimeout(videEffets, 4500); return true; }
export function videEffets() { L.length = 0; RUBANS.clear(); if (lot) { lot.geometry.instanceCount = 0; lot.removeFromParent(); } }
const Q = new THREE.Quaternion(), P = new V3(), D = new V3(), Z = new V3();
/** Lâche un grain : m = sorte, p et v dans le repère du sac. o : r rayon, r1 rayon final, c couleur, a opacité, vie, g pesanteur, f frein, porte (vitesse du porteur). */
function grain(bag, m, p, v, o) {
  if (L.length >= MAX - 60) return; bag.getWorldQuaternion(Q);
  L.push({ m: m + Math.random() * .98, p: bag.localToWorld(new V3(...p)), v: new V3(...v).applyQuaternion(Q).add(o.porte ? D.copy(o.porte).multiplyScalar(m === 2 ? .85 : .3) : Z), r: o.r, r1: o.r1 ?? o.r, c: o.c, a: o.a ?? 1, t: 0, vie: o.vie, g: o.g || 0, f: o.f || 0, sol: o.sol ?? -1e9, pose: 0 });
}
/** Avance tout le lot, une seule fois par image, quel que soit le nombre de cochons. */
function avanceLot(t) {
  if (!lot?.parent) return; const dt = Math.min(.05, t - avant); if (dt < .002) return; avant = t; let n = 0;
  const ecrit = (x, y, z, s, c, a, dx, dy, dz, m) => { if (n >= MAX) return; A.setXYZW(n, x, y, z, s); B.setXYZW(n, c[0], c[1], c[2], a); C.setXYZW(n++, dx, dy, dz, m); };
  for (const R of RUBANS.values()) for (const q of R) ecrit(...q);
  for (let i = L.length - 1; i >= 0; i--) {
    const g = L[i]; g.t += dt; if (g.t >= g.vie) { L.splice(i, 1); continue; } const k = g.t / g.vie;
    if (!g.pose) { g.v.y -= g.g * dt; if (g.f) g.v.multiplyScalar(Math.exp(-g.f * dt)); g.p.addScaledVector(g.v, dt); if (g.p.y < g.sol) { g.p.y = g.sol; g.pose = 1; g.t = Math.max(g.t, g.vie - .35); } }
    const go = g.m >= 2 && g.m < 3, s = g.r + (g.r1 - g.r) * (1 - (1 - k) ** 2), e = go && !g.pose ? Math.min(1.6, g.v.length() * .35) : 0; if (e) D.copy(g.v).normalize().multiplyScalar(e); else D.set(0, 0, 0);
    ecrit(g.p.x, g.p.y, g.p.z, g.pose ? s * 1.5 : s, g.c, g.a * (go ? 1 - lisse(.8, 1, k) : g.m < 1 ? lisse(0, .12, k) * (1 - k) ** 1.3 : Math.sin(Math.min(1, k) * Math.PI)), D.x, D.y, D.z, g.m);
  }
  lot.geometry.instanceCount = n; if (n) { clearTimeout(minuterie); minuterie = setTimeout(videEffets, 4500); for (const a of [A, B, C]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } } else if (!RUBANS.size) lot.removeFromParent();
}

// ---------- Ce que le matériau sait faire : braise, éclat qui traverse, nez mouillé ----------
const PEAU = {
  cochon_chicha: I => ["#include <emissivemap_fragment>", `float fb = distance(vFx, vec3(${I.braise.map(v => v.toFixed(4))})); totalEmissiveRadiance += mix(vec3(1., .16, .02), vec3(1., .62, .18), uFx.x * .6) * uFx.x * 2.6 * smoothstep(.021, .003, fb) * (.65 + .35 * sin(vFx.x * 900. + uFx.w * 7.) * sin(vFx.y * 800. - uFx.w * 5.));`],
  cochon_statue: () => ["#include <emissivemap_fragment>", `float fq = vFx.y * .8 - vFx.z * .5 + .35 * vFx.x, fd = (fq - uFx.x) / .034, fe = (fq - uFx.x + .075) / .012; totalEmissiveRadiance += vec3(.72, .93, 1.) * uFx.y * (exp(-fd * fd) + .5 * exp(-fe * fe)) * (.22 + 2.2 * diffuseColor.rgb);`],
  cochon_debile: I => ["#include <roughnessmap_fragment>", `roughnessFactor = mix(roughnessFactor, .2, uFx.x * smoothstep(.05, .2, diffuseColor.r) * smoothstep(${(I.nez.r * 1.1).toFixed(4)}, ${(I.nez.r * .55).toFixed(4)}, distance(vFx.xy, vec2(${I.nez.c.map(v => v.toFixed(4))}))) * step(vFx.z, ${(I.nez.bout + .09).toFixed(4)}));`],
};
/** Copie du matériau avec son réglage uFx (une par sac, un seul programme graphique par cochon). */
export function matiereEffet(src, id, I) {
  const f = PEAU[id]; if (!f) return src; const [ou, code] = f(I), M = src.clone(), u = { value: new THREE.Vector4() }; M.userData = { shared: true, fx: u };
  M.onBeforeCompile = s => { s.uniforms.uFx = u; s.vertexShader = "varying vec3 vFx;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vFx = position;"); s.fragmentShader = "varying vec3 vFx; uniform vec4 uFx;\n" + s.fragmentShader.replace(ou, ou + "\n" + code); };
  M.customProgramCacheKey = () => id; return M;
}
/** Déformations propres aux nouveaux cochons : groin à sa taille, narines qui s'ouvrent, et la tête qui rentre dans la coquille. */
export function deformations(mesh, I, id) {
  const g = mesh.geometry, p = g.attributes.position, n = p.count, col = g.attributes.color, { c, r, bout } = I.nez, T = Array.from({ length: id === "cochon_coquillage" ? 5 : 4 }, () => new Float32Array(n * 3)), am = Math.min(.045, r * .55), prof = Math.max(.085, r * 1.5), rn = r * .27;
  for (let i = 0; i < n; i++) {
    const X = p.getX(i), Y = p.getY(i), ZZ = p.getZ(i), x = X - c[0], y = Y - c[1], j = i * 3, w = (1 - lisse(r * .3, prof, ZZ - bout)) * (1 - lisse(r * 1.12, r * 1.6, Math.hypot(x, y)));
    if (w) {
      T[0][j] = am * w; T[0][j + 2] = x * .3 * w; T[1][j + 1] = am * w; T[1][j + 2] = y * .3 * w; T[2][j] = x * .22 * w; T[2][j + 1] = y * .22 * w; T[2][j + 2] = -am * .66 * w;
      for (const N of I.narines) { const a = X - N[0], b = Y - N[1], d = Math.hypot(a, b) / rn, k = .5 * Math.exp(-((d / 1.25) ** 2)) * (1 - lisse(r * .35, r * .8, ZZ - bout)); T[3][j] += a * k; T[3][j + 1] += b * k * .8; T[3][j + 2] -= .1 * rn * Math.exp(-(((d - 1.5) / .5) ** 2)) * w; }
    }
    if (T[4] && col.getW(i) < .5) { const k = lisse(bout + .05, bout + .13, ZZ), h = Math.max(0, Y + .035); T[4][j] = -X * .1 * k; T[4][j + 1] = -h * .5 * k; T[4][j + 2] = (1 - lisse(.02, .1, h)) * 0 + h * .25 * k; }
  }
  g.morphAttributes.position = T.map(a => new THREE.BufferAttribute(a, 3)); g.morphTargetsRelative = true; g.computeBoundingSphere(); mesh.updateMorphTargets();
}

// ---------- Les scènes ----------
const BRUME = [.95, .93, .88], BRUME2 = [.93, .9, .74], BLANC = [.93, .95, .97], JUS = [1, .66, .01], PULPE = [1, .78, .12], BAVE = [.9, .95, 1];
const narine = (F, k) => { const N = F.I.narines[k], c = F.I.nez.c; return [N[0] + F.nx * .03, N[1] + F.ny * .03, F.I.nez.bout - .004]; };
/** Un ruban d'odeur : il ondule dans l'air, puis file dans la narine, aspiré par à-coups. s : avancée de sa tête (1 = entrée de la narine). */
function ruban(bag, R, F, w, t) {
  const fin = narine(F, w.n), N = 16; let ox, oy, oz;
  for (let i = 0; i <= N; i++) {
    const s = w.s - i / N * .62; if (s > 1 || s < 0) { ox = undefined; continue; } const u = s * s * (1.6 - .6 * s), l = 1 - u, on = l * (.5 + .5 * l);
    P.set(w.d[0] + (fin[0] - w.d[0]) * u + Math.sin(s * 9 + w.f + t * 1.7) * .03 * on, w.d[1] + (fin[1] - w.d[1]) * u + Math.cos(s * 7.5 + w.f * 2 + t * 1.3) * .034 * on, w.d[2] + (fin[2] - w.d[2]) * u + Math.sin(s * 6 + w.f) * .02 * on); bag.localToWorld(P);
    if (ox !== undefined) { const dx = ox - P.x, dy = oy - P.y, dz = oz - P.z, lg = Math.hypot(dx, dy, dz) || 1, ep = (.005 + .0095 * l) * (1 - .6 * i / N), e = lg * .95 / ep, a = w.a * Math.sin(Math.min(1, (i + 1) / N * 1.05) * Math.PI) ** .7 * lisse(0, .18, s); R.push([(ox + P.x) / 2, (oy + P.y) / 2, (oz + P.z) / 2, ep, w.c, a, dx / lg * e, dy / lg * e, dz / lg * e, 3.5]); }
    ox = P.x; oy = P.y; oz = P.z;
  }
}
// Coquillage : [début, durée, force, regard du nez en x, en y]
const RENIFLE = [[1.1, .18, .35, 0, 0], [1.45, .18, .45, 0, .1], [2.02, .15, .6, -.8, .1], [2.2, .15, .65, -.85, .2], [2.4, .17, .7, -.9, .25], [3.1, .14, .6, .8, .05], [3.27, .14, .65, .85, .15], [3.44, .17, .75, .9, .25], [4.05, .9, .9, .1, .85], [5.45, .15, .5, .3, .2], [5.64, .16, .55, .3, .25]];
const FERME = -.40;
// Il rouvre avec son groin : [instant, hauteur du nez] et [instant, part ouverte]. Un premier essai retombe, le second passe.
const POUSSE = [[5.95, 0], [6.1, -.4], [6.48, .75], [6.6, .7], [6.85, .1], [6.98, -.05], [7.5, 1.2], [7.75, 1.05], [8.4, 0]], LEVE = [[6.14, 0], [6.5, .3], [6.6, .28], [6.82, .06], [7.02, .06], [7.52, .97], [7.8, 1]];
const SCENES = {
  cochon_coquillage: { duree: 8.5, retard: .75, auto: [26, 48], sons: [[.27, "clac", .8], [.43, "clac", .25], ...RENIFLE.map(([t, d, f]) => [t, d > .5 ? "hume" : "renifle", f]), [5.02, "souffle", .6], [6.2, "grince", .4], [6.78, "clac", .25], [7.05, "grince", .6], [7.5, "ouvre", .5]],
    joue(F, t, dt, bag) {
      const choc = t - .28, ferme = t < .28 ? lisse(.02, .28, t) ** 2.2 : 1 - .05 * Math.abs(ressort(choc, 21, 10)) - etapes(LEVE, t) - .05 * ressort(t - 7.7, 9, 4);
      let asp = 0, rx = 0, ry = 0; for (const [a, d, f, x, y] of RENIFLE) { asp = Math.max(asp, bosse(t, a, d) ** .7 * f); if (t > a - .25) { rx = x; ry = y; } }
      if (t > 5.9) rx = ry = 0; rx *= F.cote; const v = 1 - Math.exp(-dt * 8); F.rx += (rx - F.rx) * v; F.ry += (ry - F.ry) * v;
      const cache = lisse(.14, .28, t) * (1 - lisse(7.02, 7.56, t)), gele = t > .5 && t < 1.05, expire = bosse(t, 5.02, .38), po = etapes(POUSSE, t), effort = bosse(t, 6.1, .6) + bosse(t, 7, .75);
      F.x = F.rx * .7 + ressort(choc, 34, 9) * .15 + Math.sin(t * 41) * .02 * asp + Math.sin(t * 57) * .025 * effort; F.y = F.ry * .65 + asp * .25 - .6 * ressort(choc, 26, 8) - expire * .15 + po;
      F.z = asp * .3 + (choc > 0 ? Math.max(0, 1 - choc / .2) * .5 : 0) - effort * .45 - expire * .12; F.n = asp * .95 - expire * .25 + (gele ? -.25 : .06 + .06 * Math.sin(t * 4)) * cache - effort * .3; F.rentre = cache;
      if (F.piece) { const a = FERME * (ferme - .02 * asp * cache), s = Math.sin(a), c = Math.cos(a), [, hy, hz] = F.I.charniere; F.piece.rotation.x = a; F.piece.position.set(0, hy - (hy * c - hz * s), hz - (hy * s + hz * c)); }
      // l'air qu'il inspire : de fines traînées presque transparentes, qui n'avancent que lorsqu'il renifle
      if (!F.odeurs) F.odeurs = [[1, 0, .1], [1.75, -1, .05], [1.95, -1, .25], [2.85, 1, .1], [3.05, 1, .3], [3.7, -.35, 1], [3.8, .4, 1.1], [4, 0, 1.2], [5.3, .4, .3]].map(([a, x, y], i) => ({ t: a, n: i & 1, c: i % 3 ? BRUME : BRUME2, f: hasard(0, 6), s: 0, a: 0, d: [x * F.cote * .17 + hasard(-.03, .03), F.I.nez.c[1] + y * .12 + hasard(-.02, .02), F.I.nez.bout - hasard(.11, .18) + Math.abs(x) * .06] }));
      const R = []; for (const w of F.odeurs) if (t > w.t && w.s < 1.62) { w.s += dt * (.16 + 2.4 * asp); w.a = .075 * lisse(w.t, w.t + .4, t) * (1 - lisse(5.7, 6.1, t)); ruban(bag, R, F, w, t); }
      if (R.length && pret(bag)) RUBANS.set(F, R); else RUBANS.delete(F);
      if (expire && F.cadence(26, dt)) F.grain(0, narine(F, Math.random() < .5 ? 0 : 1), [hasard(-.05, .05), -.1, -hasard(.22, .36)], { r: .007, r1: .034, c: BLANC, a: .16, vie: .55, f: 3 });
    } },
  cochon_debile: { duree: 3.5, retard: .7, auto: [18, 40], sons: [[.2, "langue", .8], [.56, "slurp", 1], [1.62, "slurp", .8], [2.62, "flop", .7]],
    joue(F, t, dt) {
      const av = etapes([[0, 0], [.17, -.13], [.34, 1], [.56, .12], [.72, 0], [2.22, 0], [2.42, 1], [2.66, -.12], [2.84, .07], [3.05, 0]], t), le = etapes([[.34, 0], [.56, 1], [.92, .95], [1.22, .05], [1.42, 0], [1.66, 1], [1.84, .8], [2.14, .05], [2.42, 0]], t), es = etapes([[.9, 0], [1.22, 1], [1.42, 1], [1.66, .05], [1.84, .2], [2.14, 1], [2.42, 0]], t), W = F.piece?.morphTargetInfluences; if (W) { W[0] = av; W[1] = le; W[2] = es; }
      const touche = lisse(.5, .6, t) * (1 - lisse(2.2, 2.34, t)), frotte = Math.sin(t * 31) * .025 * touche, fin = t - 2.3;
      F.x = touche * (es * .8 - le * .55) + frotte + ressort(fin, 24, 6) * .25; F.y = touche * (.22 + .28 * le) + bosse(t, .3, .25) * .12 + ressort(fin, 20, 6) * .22; F.z = -touche * .45 + lisse(.17, .5, t) * (1 - touche) * (t < .6 ? .4 : 0) + Math.max(0, ressort(fin, 18, 5)) * .25; F.n = -touche * .45 + bosse(t, 2.36, .5) * .55 + bosse(t, .1, .35) * .3; F.mouille = Math.max(F.mouille, lisse(.55, 1.2, t) * (1 - lisse(2.9, 3.4, t)));
      if (t > .6 && t < 2.3 && F.cadence(4, dt)) F.grain(2, [F.I.nez.c[0] + F.x * .05 + hasard(-.03, .03), F.I.nez.c[1] + hasard(-.02, .05), F.I.nez.bout - .02], [hasard(-.25, .25) + (es - le) * .25, hasard(.15, .5), -hasard(.1, .4)], { r: hasard(.0018, .0042), c: BAVE, a: .6, vie: 1.2, g: 9.8 });
      if (F.passe(t, 2.64)) for (let i = 0; i < 4; i++) F.grain(2, [-.06 + hasard(-.02, .02), -.1, F.I.nez.bout + .03], [hasard(-.4, .3), hasard(0, .5), -hasard(.1, .5)], { r: hasard(.002, .0045), c: BAVE, a: .6, vie: 1.2, g: 9.8 });
    } },
  cochon_citron: { duree: 3.2, retard: 0, sons: [[.05, "gicle", 1], [.38, "gicle", .9], [1.3, "goutte", .5], [2.1, "goutte", .4]],
    joue(F, t, dt, bag) {
      // pressé deux fois, pile sur les deux « groink », puis il reprend sa forme en tremblotant comme de la gelée
      const p1 = lisse(0, .1, t) * (1 - lisse(.2, .32, t)), p2 = lisse(.34, .46, t) * (1 - lisse(.62, .74, t)), p = Math.max(p1, p2 * 1.12), ge = ressort(t - .72, 22, 5) * .055, s = p * .15 + Math.sin(t * 70) * .004 * p - ge, tor = (p1 - p2) * .05;
      bag.scale.set(1 + s * .55, 1 - s, 1 + s * .5); bag.rotateY(tor); F.x = Math.sin(t * 52) * .06 * p + ressort(t - .74, 24, 5) * .2; F.y = p * .35 - ge * 3; F.z = p * .8 - ge * 2; F.n = p * .95 + bosse(t, 1.25, .2) * .4 + bosse(t, 2.05, .2) * .4 - .15 * (t > .8 ? 1 : 0) * (1 - lisse(2.6, 3.1, t));
      if (p > .35 && F.cadence(130 * p, dt)) for (const k of [0, 1]) { const N = F.I.narines[k], cote = Math.sign(N[0]), gros = Math.random() < .14; F.grain(2, narine(F, k), [cote * hasard(.12, .42), hasard(-.1, .35) + .35 * Math.sin(t * 30), -hasard(1, 1.8) * p], { r: gros ? hasard(.005, .0075) : hasard(.002, .005), c: gros ? PULPE : JUS, a: gros ? .95 : .82, vie: 1.4, g: 9.8 }); if (Math.random() < .25) F.grain(0, narine(F, k), [cote * hasard(.05, .3), hasard(-.05, .2), -hasard(.6, 1.2)], { r: .006, r1: .035, c: [1, .9, .35], a: .22, vie: .4, f: 5 }); }
      for (const [a, k] of [[1.28, 0], [2.08, 1]]) { if (t > a - .42 && t < a) { const h = lisse(a - .42, a, t), N = narine(F, k); F.goutte = [bag.localToWorld(new V3(N[0], N[1] - .012 - .016 * h, N[2] - .003)), .003 + .0042 * h]; } if (F.passe(t, a)) { const N = narine(F, k); F.goutte = null; F.grain(2, [N[0], N[1] - .03, N[2] - .003], [0, -.1, 0], { r: .0072, c: JUS, a: .9, vie: 1.4, g: 9.8 }); } }
      if (F.goutte && pret(bag)) { const [q, r] = F.goutte; RUBANS.set(F, [[q.x, q.y, q.z, r, JUS, .9, 0, .55, 0, 2.5]]); } else RUBANS.delete(F);
    } },
  cochon_chicha: { duree: 5.6, retard: .7, auto: [15, 15], sons: [[.1, "tire", 1], [1.62, "expire", 1], [3.1, "rond", .45], [3.7, "rond", .5]],
    joue(F, t, dt, bag) {
      const tire = lisse(.05, .5, t) * (1 - lisse(1.05, 1.25, t)), garde = lisse(.4, 1.2, t) * (1 - lisse(1.6, 2.5, t)), ex = lisse(1.58, 1.75, t) * (1 - lisse(2.35, 2.75, t)), g = garde * .028 - ex * .012, ronds = [3.1, 3.7];
      bag.scale.set(1 + g, 1 + g * .7, 1 + g * .6); F.braise = Math.max(.1, tire * (.85 + .15 * Math.sin(t * 31) * Math.sin(t * 17))); let pop = 0; for (const a of ronds) pop += bosse(t, a - .12, .24);
      F.x = Math.sin(t * 52) * .05 * ex; F.y = -tire * .35 + garde * .15 + ex * .5 + pop * .15; F.z = -tire * .25 + ex * .3 + pop * .35; F.n = -tire * .45 + ex * .8 + Math.sin(t * 24) * .08 * ex - pop * .3; const por = F.porteV;
      if (ex > .15 && F.cadence(46 * ex, dt)) for (const k of [0, 1]) { const c = Math.sign(F.I.narines[k][0]), e = hasard(.34, .46); F.grain(0, narine(F, k), [c * hasard(.07, .17), -hasard(.16, .3), -hasard(.5, .8)], { r: hasard(.007, .011), r1: hasard(.05, .09), c: [e + .3, e + .31, e + .34], a: .3, vie: hasard(1.1, 1.8), f: 2.1, g: -.14, porte: por }); }
      const { c, r, bout } = F.I.nez; for (const [i, a] of ronds.entries()) if (F.passe(t, a)) for (let k = 0; k < 20; k++) { const q = k / 20 * Math.PI * 2, x = Math.cos(q), y = Math.sin(q), e = .024; F.grain(0, [c[0] - r * .2 + x * e, c[1] - r * 1.15 + y * e, bout - .01], [x * .12 - .04, y * .12 + .03 + i * .04, -.62 - i * .1], { r: .0085, r1: .022, c: [.8, .81, .84], a: .4, vie: 1.4 + i * .12, f: 1.5, g: -.05, porte: por }); }
      if (F.passe(t, 4.55)) for (let i = 0; i < 6; i++) F.grain(2, [F.I.braise[0] + hasard(-.008, .008), F.I.braise[1] - .01, F.I.braise[2] + .003], [hasard(-.06, .06), 0, hasard(-.05, .05)], { r: hasard(.0015, .0035), c: [.33, .32, .31], a: .9, vie: 1.1, g: 1.6, f: 1.5 });
    } },
  cochon_statue: { duree: 2.7, retard: .6, auto: [14, 24], sons: [[.1, "lueur", .6], [1.22, "ting", 1]],
    joue(F, t) {
      F.lueur = [-.24 + .62 * lisse(0, 1.35, t) ** 1.15, .8 * lisse(0, .2, t) * (1 - lisse(1.2, 1.5, t))]; if (F.passe(t, 1.2)) F.grain(1, F.I.oeil, [0, 0, 0], { r: .018, r1: .05, c: [.8, .96, 1], a: .85, vie: .55 }); if (F.passe(t, 1.36)) F.grain(1, [-F.I.oeil[0], F.I.oeil[1], F.I.oeil[2]], [0, 0, 0], { r: .008, r1: .028, c: [.8, .96, 1], a: .6, vie: .4 });
      F.n = bosse(t, 1.85, .25) * .6; F.y = bosse(t, 1.85, .25) * .2; F.x = F.z = 0; // il a failli bouger… personne n'a rien vu
    } },
};
export const aEffet = id => id === "cochon_bierre" || !!SCENES[id];
export function nouvelEffet(id, I) {
  const S = SCENES[id]; if (!I) return null;
  const F = { id, I, S, t0: 0, der: -1, suite: 0, x: 0, y: 0, z: 0, n: 0, rentre: 0, rx: 0, ry: 0, nx: 0, ny: 0, cote: 1, mouille: 0, braise: .1, lueur: [0, 0], reste: 0, u: null, piece: null, opts: null, bag: null, sol: 0, porteV: null, filet: 0,
    passe: (t, a) => t >= a && F.der < a, cadence: (n, dt) => { F.reste += n * dt; if (F.reste < 1) return false; F.reste = Math.min(1, F.reste - 1); return true; }, grain: (m, p, v, o) => { if (pret(F.bag)) grain(F.bag, m, p, v, m === 2 ? { ...o, sol: F.sol + .006, porte: F.porteV } : o); } };
  return F;
}
/** Lance la scène (après le « groink » s'il y en a un). Faux si elle est déjà en cours. opts : réglages du son ; null = muette. */
export function lanceEffet(F, t, opts, retard = F?.S?.retard) { if (!F?.S || F.t0) return false; F.t0 = t + retard; F.der = -1; F.opts = opts; F.cote = Math.random() < .5 ? -1 : 1; F.odeurs = null; F.goutte = null; F.reste = 0; return true; }
function range(F) { F.t0 = 0; F.x = F.y = F.z = F.n = F.rentre = F.rx = F.ry = 0; F.lueur = [0, 0]; F.braise = .1; F.goutte = F.odeurs = null; RUBANS.delete(F); F.bag?.scale.set(1, 1, 1); if (F.piece) { F.piece.rotation.set(0, 0, 0); F.piece.position.set(0, 0, 0); const W = F.piece.morphTargetInfluences; if (W) W.fill(0); } }
/** Chaque image, près du joueur. E : état du groin (ressort), v : vitesse du sac. */
export function animeEffet(F, E, bag, racine, dt, t) {
  F.bag = bag; F.porteV = E.v; const S = F.S; if (!S) return; F.sol = racine.getWorldPosition(P).y;
  if (S.auto && !F.t0) { if (!F.suite) F.suite = t + hasard(...S.auto) * (S.auto[0] === S.auto[1] ? .4 : 1); else if (t > F.suite) { lanceEffet(F, t, null, 0); F.suite = t + S.duree + hasard(...S.auto) - (S.auto[0] === S.auto[1] ? S.duree : 0); } }
  const q = F.t0 ? t - F.t0 : -1;
  if (q >= 0) {
    if (q > S.duree) range(F); else { F.nx = E.x; F.ny = E.y; S.joue(F, q, dt, bag); if (F.opts) for (const [a, nom, k] of S.sons) if (F.passe(q, a)) audio.play("cochonFx", { ...F.opts, fx: nom, k, cochon: F.id }); F.der = q; }
  }
  if (F.id === "cochon_debile") { F.mouille = Math.max(0, F.mouille - dt / 7); F.u?.value.set(F.mouille, 0, 0, 0);
    if (F.piece) { const libre = 1 - lisse(.05, .3, q) * (1 - lisse(2.7, 3.2, q)), a = -E.y * .3 * libre + Math.sin(t * 1.9) * .025 * libre, b = E.x * .42 * libre; F.piece.rotation.set(a, 0, b); P.set(...F.I.langue); D.copy(P).applyEuler(F.piece.rotation); F.piece.position.copy(P).sub(D); } }
  else if (F.id === "cochon_chicha") { F.u?.value.set(F.braise, 0, 0, t % 100); F.filet += dt; if (F.filet > .2) { F.filet = 0; F.grain(0, F.I.braise, [hasard(-.01, .01), .09, 0], { r: .003, r1: .02, c: [.72, .73, .76], a: .26, vie: 1.5, f: .4, g: -.03 }); } }
  else if (F.id === "cochon_statue") F.u?.value.set(F.lueur[0], F.lueur[1], 0, 0);
  avanceLot(t);
}
export function calmeEffet(F) { range(F); F.suite = 0; F.mouille = 0; F.u?.value.set(0, 0, 0, 0); }
