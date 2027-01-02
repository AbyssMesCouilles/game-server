// Matière des armes : acier grené et rayé, polymère granité, bois veiné et verni, arêtes usées jusqu'au métal nu, creux assombris.
// Un seul programme et un seul appel de dessin par arme : le genre de matière voyage dans uv.y, l'usure aussi, la couleur et l'ombre
// des creux dans la couleur des sommets, et le détail vient d'une petite texture fabriquée au chargement (aucun fichier).
import * as THREE from "three";
import { packSurface, surfaceMat } from "./surface.js";

const ACIER = 0, POLYMERE = 1, BOIS = 2, PEINT = 3;
const N = 256;
/** Texture de détail qui se répète : R grain, G rayures dans la longueur, B veines du bois, A granité. */
function detail() {
  let g = 9173; const al = () => (g = (g * 16807) % 2147483647) / 2147483647, d = new Uint8Array(N * N * 4), F = Array.from({ length: 4 }, () => new Float32Array(N * N));
  const bruit = (n, seedFn) => { const T = Float32Array.from({ length: n * n }, seedFn), s = t => t * t * (3 - 2 * t); return (x, y) => { const X = x * n / N, Y = y * n / N, i = Math.floor(X), j = Math.floor(Y), u = s(X - i), v = s(Y - j), a = (p, q) => T[(q % n) * n + p % n]; return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; }; };
  const b8 = bruit(8, al), b32 = bruit(32, al), b64 = bruit(64, al), b128 = bruit(128, al), w4 = bruit(4, al);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x;
    F[0][i] = b8(x, y) * 0.35 + b32(x, y) * 0.25 + b64(x, y) * 0.2 + b128(x, y) * 0.2;
    const onde = y / N * 9 + w4(x, y) * 1.6 + b8(x, y) * 0.35; F[2][i] = (0.5 + 0.5 * Math.sin(onde * Math.PI * 2)) * 0.6 + b128((x >> 3) + 5, y) * 0.4; }
  for (let k = 0; k < 90; k++) { const y0 = Math.floor(al() * N), x0 = Math.floor(al() * N), l = 12 + al() * 70, p = (al() - 0.5) * 0.22, f = 0.3 + al() * 0.7; for (let t = 0; t < l; t++) { const x = (x0 + t) % N, y = ((Math.round(y0 + t * p) % N) + N) % N, i = y * N + x; F[1][i] = Math.max(F[1][i], f * Math.sin(Math.PI * t / l)); } }
  const c = 8, P = Array.from({ length: (N / c) ** 2 }, () => [al() * c, al() * c, 0.6 + al() * 0.4]), m = N / c;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let h = 0; const X = Math.floor(x / c), Y = Math.floor(y / c); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = P[((Y + b + m) % m) * m + (X + a + m) % m], dx = (X + a) * c + q[0] - x, dy = (Y + b) * c + q[1] - y; h = Math.max(h, q[2] * (1 - Math.hypot(dx, dy) / 5.2)); } F[3][y * N + x] = h; }
  for (let i = 0; i < N * N; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = Math.max(0, Math.min(255, F[k][i] * 255));
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let MAT = null;
export function matArme() {
  if (MAT) return MAT;
  MAT = surfaceMat.clone(); MAT.userData = { shared: true }; const uDetail = { value: detail() };
  MAT.onBeforeCompile = sh => {
    sh.uniforms.uDetail = uDetail;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOp; varying vec3 vOn; varying vec2 vGenre;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOp = position; vOn = normal; vGenre = vec2(floor(uv.y * 8.0), fract(uv.y * 8.0));");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vOp; varying vec3 vOn; varying vec2 vGenre; uniform sampler2D uDetail; float armeH; float armeUse; float armeGenre;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
{ vec3 an = abs(vOn); vec2 q = an.x > an.y && an.x > an.z ? vOp.zy : an.y > an.z ? vOp.zx : vOp.xy;
  armeGenre = floor(vGenre.x + 0.5); vec4 fin = texture2D(uDetail, q * 13.0), gros = texture2D(uDetail, q * 3.1 + 0.37);
  float use = clamp((vGenre.y - 0.05) / 0.9, 0.0, 1.0), rest = use * (0.14 + 0.86 * smoothstep(0.5, 0.64, gros.r * 0.72 + fin.r * 0.34));
  if (armeGenre < 0.5) { // acier : grain, traînées d'huile, rayures claires
    diffuseColor.rgb *= 0.8 + 0.28 * fin.r + 0.26 * (gros.r - 0.45); diffuseColor.rgb += vec3(0.16) * fin.g * smoothstep(0.42, 0.62, gros.r);
    diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.rgb * 1.5, vec3(0.3, 0.305, 0.315)), rest * 0.7); armeH = fin.r * 0.00012 - fin.g * 0.00018;
  } else if (armeGenre < 1.5) { // polymère : granité moulé
    diffuseColor.rgb *= 0.84 + 0.3 * fin.a * 0.5 + 0.2 * (gros.r - 0.45); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + 0.015, rest * 0.55); armeH = fin.a * 0.00034;
  } else if (armeGenre < 2.5) { // bois : veines longues, pores, vernis
    float v = texture2D(uDetail, vec2(q.x * 0.9, q.y * 4.2)).b; diffuseColor.rgb *= mix(vec3(0.58, 0.52, 0.48), vec3(1.16, 1.12, 1.06), v); diffuseColor.rgb *= 0.9 + 0.2 * texture2D(uDetail, vec2(q.x * 3.0, q.y * 26.0)).r;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.45 + vec3(0.03, 0.018, 0.008), rest * 0.6); armeH = v * 0.00016;
  } else { // peinture mate : éclats jusqu'au métal sur les arêtes
    diffuseColor.rgb *= 0.86 + 0.2 * fin.r + 0.24 * (gros.r - 0.45); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.245, 0.25), rest * 0.8); armeH = fin.a * 0.00018 - rest * 0.0002;
  } armeUse = rest; }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
{ vec3 an = abs(vOn); vec2 q = an.x > an.y && an.x > an.z ? vOp.zy : an.y > an.z ? vOp.zx : vOp.xy; float t = texture2D(uDetail, q * 5.0 + 0.11).r - 0.45;
  roughnessFactor = clamp(roughnessFactor + t * (armeGenre < 0.5 ? 0.42 : 0.26) - armeUse * (armeGenre < 0.5 || armeGenre > 2.5 ? 0.16 : 0.1), 0.12, 1.0); }`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nif (armeGenre > 2.5) metalnessFactor = mix(metalnessFactor, 0.75, armeUse);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{ vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition); float hx = dFdx(armeH), hy = dFdy(armeH); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  float loin = 1.0 - smoothstep(1.5, 5.0, length(vViewPosition)); vec3 gr = sign(det) * (hx * r1 + hy * r2) * loin; normal = normalize(abs(det) * normal - gr); }`);
  };
  MAT.customProgramCacheKey = () => "arme-v1"; return MAT;
}

// couleurs et reflets propres aux armes : les aciers du jeu, presque noirs et très métalliques, ne renvoyaient rien
let REGLAGES = null;
function reglages(m) {
  const M = (c, r, k, g) => ({ m: new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k }), g });
  return REGLAGES ||= new Map([[m.metal, M(0x3a3e44, 0.46, 0.6, ACIER)], [m.steel, M(0x7d838b, 0.34, 0.8, ACIER)], [m.poly, M(0x202225, 0.72, 0, POLYMERE)], [m.rubber, M(0x1b1c1e, 0.86, 0, POLYMERE)], [m.wood, M(0x6b4528, 0.5, 0, BOIS)],
    [m.olive, M(0x5f6a42, 0.62, 0.05, PEINT)], [m.tan, M(0xb29868, 0.62, 0.05, PEINT)], [m.green, M(0x46603f, 0.6, 0.05, PEINT)], [m.white, M(0xdcdad3, 0.48, 0.05, PEINT)], [m.red, M(0xb8281f, 0.46, 0.05, PEINT)], [m.gold, M(0xdcab3c, 0.26, 0.95, ACIER)], [m.darkGold, M(0x94701f, 0.34, 0.92, ACIER)]]);
}
export const connue = (mat, m) => reglages(m).has(mat);
/** Range une pièce d'arme ; rend la matière à utiliser. uv.x de la pièce = usure (1 sur les arêtes) si elle vient de armesModeles.js. */
export function packArme(geo, mat, m, use) {
  const R = reglages(m).get(mat); if (!R || !geo.attributes.uv) return packSurface(geo, mat);
  const uv = geo.attributes.uv, n = uv.count, U = new Float32Array(n); if (use) for (let i = 0; i < n; i++) U[i] = uv.getX(i) > 0.5 ? 1 : 0;
  packSurface(geo, R.m); for (let i = 0; i < n; i++) uv.setY(i, (R.g + 0.05 + 0.9 * U[i]) / 8); return matArme();
}

const DIRS = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if (a || b || c) { const l = Math.hypot(a, b, c); DIRS.push([a / l, b / l, c / l]); }
/** Ombre des creux, calculée une fois par modèle dans une grille de 6 mm et posée dans la couleur des sommets. */
export function creux(geo) {
  const P = geo.attributes.position.array, Q = geo.attributes.normal.array, C = geo.attributes.color?.array; if (!C) return; geo.computeBoundingBox();
  const h = 0.006, b = geo.boundingBox, x0 = b.min.x - 3 * h, y0 = b.min.y - 3 * h, z0 = b.min.z - 3 * h, nx = Math.ceil((b.max.x - x0) / h) + 4, ny = Math.ceil((b.max.y - y0) / h) + 4, nz = Math.ceil((b.max.z - z0) / h) + 4; if (nx * ny * nz > 3e6) return;
  const G = new Uint8Array(nx * ny * nz), at = (x, y, z) => { const i = (x - x0) / h | 0, j = (y - y0) / h | 0, k = (z - z0) / h | 0; return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i; };
  for (let t = 0; t < P.length; t += 9) { const ax = P[t], ay = P[t + 1], az = P[t + 2], ux = P[t + 3] - ax, uy = P[t + 4] - ay, uz = P[t + 5] - az, vx = P[t + 6] - ax, vy = P[t + 7] - ay, vz = P[t + 8] - az, n = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) / (h * 0.9)));
    if (n > 400) continue; for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const a = i / n, c = j / n, o = at(ax + ux * a + vx * c, ay + uy * a + vy * c, az + uz * a + vz * c); if (o >= 0) G[o] = 1; } }
  for (let i = 0; i < P.length; i += 3) { const a = Q[i], c = Q[i + 1], d = Q[i + 2], x = P[i] + a * h * 1.6, y = P[i + 1] + c * h * 1.6, z = P[i + 2] + d * h * 1.6; let o = 0, s = 0;
    for (const D of DIRS) { const w = D[0] * a + D[1] * c + D[2] * d; if (w < 0.25) continue; s += w; for (let k = 1; k <= 7; k++) { const q = at(x + D[0] * h * k, y + D[1] * h * k, z + D[2] * h * k); if (q < 0) break; if (G[q]) { o += w * (1 - (k - 1) / 7); break; } } }
    const l = 1 - 0.72 * (s ? o / s : 0); C[i] *= l; C[i + 1] *= l; C[i + 2] *= l; }
}
