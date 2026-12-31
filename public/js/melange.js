// Mélange des trois animations de base (repos, marche, course). Mêmes calculs que le mixeur de three.js, dans le même ordre, mais
// une seule recherche de clé par animation et des valeurs rangées côte à côte (une ligne par clé) : le mixeur en faisait 53.
// Les doigts sont sautés quand le personnage a des mains sculptées : poseHand les repose tous juste après.
const NOMS = ["Idle", "Walk", "Run"], tables = new WeakMap(), DOIGT = /Hand(Thumb|Index|Middle|Ring|Pinky)\d/;

/** Pistes rangées par clé : quaternions des os, puis position du bassin. null si les pistes n'ont pas les mêmes instants. */
function table(clip, ordre) {
  let t = tables.get(clip); if (t !== undefined) return t; tables.set(clip, null);
  const Q = clip.tracks.filter(x => x.name.endsWith(".quaternion")), P = clip.tracks.filter(x => x.name.endsWith(".position")), T = clip.tracks[0].times, n = T.length;
  if (P.length !== 1 || Q.length + 1 !== clip.tracks.length || Q.length !== ordre.length || clip.tracks.some(x => x.times.length !== n || x.times.some((v, i) => v !== T[i]))) return null;
  const V = ordre.map(nom => Q.find(x => x.name === nom)?.values); if (V.some(v => !v)) return null;
  const l = ordre.length * 4 + 3, D = new Float32Array(n * l), S = new Float64Array(n * ordre.length * 2);
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < V.length; i++) for (let j = 0; j < 4; j++) D[k * l + i * 4 + j] = V[i][k * 4 + j];
    for (let j = 0; j < 3; j++) D[k * l + V.length * 4 + j] = P[0].values[k * 3 + j];
  }
  // angle et sinus entre deux clés : toujours les mêmes, préparés une fois (0 : clés trop proches, mélange droit)
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < V.length; i++) {
    const a = k * l + i * 4, b = a + l, c = D[a] * D[b] + D[a + 1] * D[b + 1] + D[a + 2] * D[b + 2] + D[a + 3] * D[b + 3], q = 1 - c * c, o = (k * V.length + i) * 2;
    if (q > Number.EPSILON) { S[o + 1] = Math.sqrt(q); S[o] = Math.atan2(S[o + 1], Math.abs(c)); }
  }
  t = { T, n, l, D, S }; tables.set(clip, t); return t;
}

const LU = new Float64Array(300);
/** Lit une animation à l'instant t dans R (comme l'interpolant de three.js). de : premier os lu. */
function lis(t, x, R, de, os) {
  const { T, n, l, D, S } = t; let k = 1;
  if (x < T[0]) k = 0; else if (x >= T[n - 1]) k = n; else { let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (x < T[m]) b = m; else a = m; } k = b; }
  if (k === 0 || k === n) { const o = (k ? n - 1 : 0) * l; for (let i = de * 4; i < l; i++) R[i] = D[o + i]; return; }
  const A = (k - 1) * l, B = k * l, u = (x - T[k - 1]) / (T[k] - T[k - 1]);
  for (let i = de, s = ((k - 1) * os + de) * 2; i < os; i++, s += 2) {
    const j = i * 4, a = A + j, b = B + j; let x0 = D[a], y0 = D[a + 1], z0 = D[a + 2], w0 = D[a + 3];
    const x1 = D[b], y1 = D[b + 1], z1 = D[b + 2], w1 = D[b + 3];
    if (w0 !== w1 || x0 !== x1 || y0 !== y1 || z0 !== z1) {
      const d = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 >= 0 ? 1 : -1, si = S[s + 1];
      let f = 1 - u, g = u; if (si) { const an = S[s]; f = Math.sin(f * an) / si; g = Math.sin(g * an) / si; }
      const droit = f === 1 - g; g *= d; x0 = x0 * f + x1 * g; y0 = y0 * f + y1 * g; z0 = z0 * f + z1 * g; w0 = w0 * f + w1 * g;
      if (droit) { const r = 1 / Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0 + w0 * w0); x0 *= r; y0 *= r; z0 *= r; w0 *= r; }
    }
    R[j] = x0; R[j + 1] = y0; R[j + 2] = z0; R[j + 3] = w0;
  }
  const v = 1 - u, i = os * 4; for (let j = i; j < i + 3; j++) R[j] = D[A + j] * v + D[B + j] * u;
}
/** Mélange R dans M (poids m de R), comme _slerp de three.js. */
function mele(M, R, m, de, os) {
  for (let i = de; i < os; i++) {
    const j = i * 4; let x0 = M[j], y0 = M[j + 1], z0 = M[j + 2], w0 = M[j + 3]; const x1 = R[j], y1 = R[j + 1], z1 = R[j + 2], w1 = R[j + 3];
    if (w0 === w1 && x0 === x1 && y0 === y1 && z0 === z1) continue;
    const c = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1, d = c >= 0 ? 1 : -1, q = 1 - c * c; let f = 1 - m, g = m;
    if (q > Number.EPSILON) { const si = Math.sqrt(q), an = Math.atan2(si, c * d); f = Math.sin(f * an) / si; g = Math.sin(g * an) / si; }
    const droit = f === 1 - g; g *= d; x0 = x0 * f + x1 * g; y0 = y0 * f + y1 * g; z0 = z0 * f + z1 * g; w0 = w0 * f + w1 * g;
    if (droit) { const r = 1 / Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0 + w0 * w0); x0 *= r; y0 *= r; z0 *= r; w0 *= r; }
    M[j] = x0; M[j + 1] = y0; M[j + 2] = z0; M[j + 3] = w0;
  }
  const i = os * 4; for (let j = i; j < i + 3; j++) M[j] = M[j] * (1 - m) + R[j] * m;
}

export class Melange {
  /** null si le modèle ne s'y prête pas : le mixeur de three.js continue alors comme avant. */
  static de(char) { const m = new Melange(char); return m.ok ? m : null; }
  constructor(char) {
    this.c = char; const A = NOMS.map(n => char.actions[n]), ref = A[0]?.getClip(); this.ok = false; if (!ref || A.some(a => !a)) return;
    // doigts d'abord : une seule borne suffit à les sauter
    const noms = ref.tracks.filter(x => x.name.endsWith(".quaternion")).map(x => x.name).sort((a, b) => DOIGT.test(b) - DOIGT.test(a));
    this.doigts = noms.filter(n => DOIGT.test(n)).length; this.T = A.map(a => table(a.getClip(), noms)); if (this.T.some(t => !t)) return;
    const R = char.mixer.getRoot(), noeud = nom => R.getObjectByName(nom.split(".")[0]); this.os = noms.map(n => noeud(n)); this.bassin = noeud(ref.tracks.find(x => x.name.endsWith(".position")).name);
    if (!this.bassin) return;
    this.A = A; this.n = noms.length; this.M = new Float64Array(this.n * 4 + 3); this.vu = new Float64Array(this.n * 4 + 3).fill(NaN); this.ok = true;
  }
  update(dt) {
    const { A, T, n, M, vu, os, c } = this, de = c.model?.hands && !c.lod ? this.doigts : 0; let W = 0, reste = false;
    A[0].time += dt; const d = A[0].getClip().duration; if (A[0].time >= d) A[0].time -= Math.floor(A[0].time / d) * d;
    for (let i = 0; i < 3; i++) { const w = A[i].weight; if (!(w > 0)) continue; if (w < 1e-7) { if (w > 1e-17) reste = true; continue; } if (!W) { lis(T[i], A[i].time, M, de, n); W = w; } else { lis(T[i], A[i].time, LU, de, n); W += w; mele(M, LU, w / W, de, n); } }
    // comme le mixeur : une valeur inchangée n'est pas réécrite (les poses gardent la main dessus)
    // reste : un poids s'éteint encore ; trop petit pour se voir, il suffit au mixeur pour tout réécrire (sinon un bras lancé dérive)
    for (let i = de, j = de * 4; i < n; i++, j += 4) {
      const x = M[j], y = M[j + 1], z = M[j + 2], w = M[j + 3]; if (!reste && vu[j] === x && vu[j + 1] === y && vu[j + 2] === z && vu[j + 3] === w) continue;
      vu[j] = x; vu[j + 1] = y; vu[j + 2] = z; vu[j + 3] = w; os[i]?.quaternion.set(x, y, z, w);
    }
    const j = n * 4, P = this.bassin.position; if (reste || vu[j] !== M[j] || vu[j + 1] !== M[j + 1] || vu[j + 2] !== M[j + 2]) { P.x = vu[j] = M[j]; P.y = vu[j + 1] = M[j + 1]; P.z = vu[j + 2] = M[j + 2]; }
  }
}
