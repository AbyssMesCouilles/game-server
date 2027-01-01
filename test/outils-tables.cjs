// Outils communs des essais « tables » : le code du jeu compilé pour Node, et une fausse carte graphique.
const assert = require("node:assert/strict"), path = require("path"), root = path.join(__dirname, "..");
/** Compile les fichiers voulus (chemins depuis la racine) avec three.js, sans navigateur. */
exports.charge = async (...fichiers) => {
  const r = await require("esbuild").build({ stdin: { contents: fichiers.map(f => `export * from "./${f}";`).join("") + 'export * as THREE from "three";', resolveDir: root }, bundle: true, format: "cjs", platform: "node", write: false, logLevel: "error" });
  const g2d = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
  globalThis.window ??= {}; globalThis.document ??= { createElement: () => ({ getContext: () => g2d }) };
  const m = { exports: {} }; new Function("module", "exports", "require", r.outputFiles[0].text)(m, m.exports, require); return m.exports;
};
/** Reçoit les envois comme three.js les fait : lignes occupées d'une table, plages d'un tampon. n : nombre d'envois. */
exports.Carte = class {
  constructor() { this.m = new Map(); this.n = 0; }
  tex(t) {
    assert.ok(t.version > 0, "table jamais envoyée"); let s = this.m.get(t); if (!s) this.m.set(t, s = { d: new t.image.data.constructor(t.image.data.length), v: 0 });
    if (s.v !== t.version) { const { data, width, height } = t.image; s.d.set(data.subarray(0, (t.usedRows || height) * data.length / height)); s.v = t.version; this.n++; } return s.d;
  }
  buf(a) {
    let s = this.m.get(a); if (!s) { this.m.set(a, s = { d: a.array.slice(), v: a.version }); return s.d; }
    if (s.v !== a.version) { const R = a.updateRanges.length ? a.updateRanges : [{ start: 0, count: a.array.length }]; for (const r of R) s.d.set(a.array.subarray(r.start, r.start + r.count), r.start); a.clearUpdateRanges(); s.v = a.version; this.n++; } return s.d;
  }
};
/** Le tri d'un lot, puis la vérification : chaque place que le dessin va lire est bien sur la carte. Rend les numéros dessinés. */
exports.lot = (T, b, carte, cam) => {
  b.updateMatrixWorld(); b.onBeforeRender({ coordinateSystem: T.WebGLCoordinateSystem }, null, cam, b.geometry, b.material); const M = carte.tex(b._matricesTexture), I = carte.tex(b._indirectTexture), ids = [...I.subarray(0, b._multiDrawCount)];
  for (const i of ids) assert.deepEqual(M.slice(i * 16, i * 16 + 16), b._matricesTexture.image.data.slice(i * 16, i * 16 + 16));
  return ids;
};
