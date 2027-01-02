// Modèles serrés (.gsm) : un GLB dont les nombres sont écrits en différences, rangés octet par octet, puis
// compressés (gzip, lu par le navigateur lui-même). Déplié au chargement, on retrouve un GLB ordinaire, même disposition.
// Fichier partagé avec l'outil qui les fabrique (tools/serre-modeles.cjs). Mode par accesseur : [type, bits, mini[], maxi[]].
const OCTETS = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, NB = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const LIT = { 5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32" }, ECRIT = { 5120: "setInt8", 5121: "setUint8", 5122: "setInt16", 5123: "setUint16", 5125: "setUint32", 5126: "setFloat32" };
const place = (j, a) => { const v = j.bufferViews[a.bufferView], n = NB[a.type], o = OCTETS[a.componentType]; return { de: (v.byteOffset || 0) + (a.byteOffset || 0), pas: v.byteStride || n * o, n, o }; };
/** GLB → { j, bin } */
export function ouvreGlb(b) { const d = new DataView(b.buffer, b.byteOffset, b.byteLength), l = d.getUint32(12, true); return { j: JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + l))), bin: b.subarray(28 + l) }; }
/** Octets serrés (avant gzip). choix(j, i, nom) rend le nombre de bits d'un accesseur, ou 0 pour le laisser intact. */
export function serre(b, choix) {
  const { j, bin } = ouvreGlb(b), dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), nom = {}, S = [], fait = new Set(), vues = new Set();
  for (const m of j.meshes) for (const p of m.primitives) { nom[p.indices] = "indices"; for (const k in p.attributes) nom[p.attributes[k]] = k; }
  const H = { m: {}, v: [], l: bin.length };
  j.accessors.forEach((a, i) => {
    const bits = nom[i] && a.bufferView != null ? choix(j, i, nom[i]) : 0; if (!bits) return; fait.add(i); const { de, pas, n, o } = place(j, a), N = a.count;
    if (bits === 32) { const P = new Uint8Array(N * n * 4); for (let c = 0; c < n; c++) { let av = 0; for (let q = 0; q < N; q++) { const v = dv.getInt32(de + q * pas + c * 4, true); let d = v - av | 0; av = v; d = d << 1 ^ d >> 31; for (let k = 0; k < 4; k++) P[(c * 4 + k) * N + q] = d >>> k * 8 & 255; } } H.m[i] = [32]; S.push(P); return; } // décimaux gardés au bit près
    const R = 2 ** bits - 1, lo = Array(n).fill(Infinity), hi = Array(n).fill(-Infinity), lit = LIT[a.componentType], A = new Float64Array(N * n);
    for (let q = 0; q < N; q++) for (let c = 0; c < n; c++) { const v = A[q * n + c] = dv[lit](de + q * pas + c * o, true); if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
    const P = new Uint8Array(N * n * 2); if (a.componentType !== 5126) { if (bits !== 16) throw Error("un entier reste exact"); const z = o === 2 && a.componentType === 5122 ? -32768 : o === 1 && a.componentType === 5120 ? -128 : 0; lo.fill(z); hi.fill(z + R); } // entiers : rien n'est arrondi
    for (let c = 0; c < n; c++) { let av = 0; const e = hi[c] - lo[c] || 1; for (let q = 0; q < N; q++) { const v = Math.round((A[q * n + c] - lo[c]) / e * R); let d = v - av << 16 >> 16; av = v; d = d >= 0 ? d * 2 : -d * 2 - 1; /* écarts comptés en rond sur 16 bits */ P[c * N * 2 + q] = d & 255; P[c * N * 2 + N + q] = d >> 8; } }
    H.m[i] = [bits, lo, hi]; S.push(P);
  });
  // vues qui ne servent pas aux accesseurs serrés : images, formes, squelettes, telles quelles
  const pris = new Set([...fait].map(i => j.accessors[i].bufferView)); j.accessors.forEach((a, i) => { if (!fait.has(i) && pris.has(a.bufferView)) throw Error("vue partagée"); });
  j.bufferViews.forEach((v, i) => { if (!pris.has(i)) { H.v.push(i); S.push(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); } });
  const t = new TextEncoder().encode(JSON.stringify({ ...H, j })), T = new Uint8Array(4 + t.length + S.reduce((s, x) => s + x.length, 0)); new DataView(T.buffer).setUint32(0, t.length, true); T.set(t, 4); let at = 4 + t.length; for (const x of S) { T.set(x, at); at += x.length; } return T;
}
/** L'inverse : rend un GLB complet (ArrayBuffer). */
export function deplie(b) {
  const l = new DataView(b.buffer, b.byteOffset).getUint32(0, true), { m, v, l: taille, j } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + l))), t = new TextEncoder().encode(JSON.stringify(j)), lt = t.length + 3 & ~3, lb = taille + 3 & ~3;
  const out = new Uint8Array(28 + lt + lb), d = new DataView(out.buffer), B = 28 + lt; d.setUint32(0, 0x46546c67, true); d.setUint32(4, 2, true); d.setUint32(8, out.length, true); d.setUint32(12, lt, true); d.setUint32(16, 0x4e4f534a, true); out.fill(32, 20, 20 + lt); out.set(t, 20); d.setUint32(20 + lt, lb, true); d.setUint32(24 + lt, 0x004e4942, true);
  let at = 4 + l; for (const i of Object.keys(m).map(Number).sort((a, b) => a - b)) {
    const a = j.accessors[i], [bits, lo, hi] = m[i], { de, pas, n, o } = place(j, a), N = a.count;
    if (bits === 32) { for (let c = 0; c < n; c++) { let av = 0; const p = at + c * 4 * N; for (let q = 0; q < N; q++) { const z = b[p + q] | b[p + N + q] << 8 | b[p + 2 * N + q] << 16 | b[p + 3 * N + q] << 24; av = av + (z >>> 1 ^ -(z & 1)) | 0; d.setInt32(B + de + q * pas + c * 4, av, true); } } at += N * n * 4; continue; }
    const R = 2 ** bits - 1, met = ECRIT[a.componentType], flot = a.componentType === 5126;
    for (let c = 0; c < n; c++) { const e = (hi[c] - lo[c] || 0) / R, p0 = at + c * N * 2, p1 = p0 + N; let av = 0; for (let q = 0; q < N; q++) { const z = b[p0 + q] | b[p1 + q] << 8; av = av + (z & 1 ? -(z + 1 >> 1) : z >> 1) & 65535; const x = lo[c] + av * e; d[met](B + de + q * pas + c * o, flot ? x : Math.round(x), true); } } at += N * n * 2;
  }
  for (const i of v) { const q = j.bufferViews[i]; out.set(b.subarray(at, at + q.byteLength), B + (q.byteOffset || 0)); at += q.byteLength; } return out.buffer;
}
/** Télécharge et déplie un modèle serré. */
export async function chargeSerre(url) { const r = await fetch(url); if (!r.ok) throw Error(url + " : " + r.status); return deplie(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())); }
