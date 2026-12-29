// Décor compacté des cartes enrichies : boîtes et cylindres simples en centimètres, à plat, pour des fichiers quatre fois plus légers.
// emballe(liste) -> { c: couleurs, l: matières, b: boîtes par 8, y: cylindres par 9, s: boules par 6 (rayon négatif : petite boule simplifiée), i: images par 10, r: le reste } ; deballe fait l'inverse.
const cm = v => Math.round(v * 100);
function emballe(liste) {
  const P = { c: [], l: [], b: [], y: [], s: [], i: [], r: [] }, idx = (t, v) => { let i = t.indexOf(v); if (i < 0) i = t.push(v) - 1; return i; };
  for (const d of liste) {
    const n = Object.keys(d).filter(k => k !== "k").length;
    if (d.min && n === 4 && d.color) P.b.push(...d.min.map(cm), ...d.max.map((v, i) => cm(v) - cm(d.min[i])), idx(P.c, d.color), idx(P.l, d.look));
    else if (d.type === "cyl" && n === 10 && d.y1 !== undefined && d.color) P.y.push(cm(d.x), cm(d.z), cm(d.y0), cm(d.y1), cm(d.r), cm(d.r2), d.seg, idx(P.c, d.color), idx(P.l, d.look));
    else if (d.type === "sphere" && (n === 7 || (n === 8 && d.detail === 0)) && d.color) P.s.push(cm(d.x), cm(d.y), cm(d.z), d.detail === 0 ? -cm(d.r) : cm(d.r), idx(P.c, d.color), idx(P.l, d.look));
    else if (d.type === "img" && (n === 10 || (n === 11 && d.flat === 1)) && d.color) P.i.push(idx(P.l, d.img), cm(d.x), cm(d.y), cm(d.z), cm(d.w), cm(d.h), cm(d.ry), d.flat ? 1 : 0, idx(P.c, d.color), idx(P.l, d.look));
    else { const e = { ...d }; delete e.k; P.r.push(e); }
  }
  return P;
}
function deballe(P) {
  const o = P.r.slice(), b = P.b, y = P.y, m = v => v / 100;
  for (let i = 0; i < b.length; i += 8) o.push({ min: [m(b[i]), m(b[i + 1]), m(b[i + 2])], max: [m(b[i] + b[i + 3]), m(b[i + 1] + b[i + 4]), m(b[i + 2] + b[i + 5])], look: P.l[b[i + 7]], color: P.c[b[i + 6]] });
  for (let i = 0; i < y.length; i += 9) o.push({ type: "cyl", x: m(y[i]), z: m(y[i + 1]), y0: m(y[i + 2]), y1: m(y[i + 3]), r: m(y[i + 4]), r2: m(y[i + 5]), seg: y[i + 6], look: P.l[y[i + 8]], color: P.c[y[i + 7]] });
  for (let s = P.s || [], i = 0; i < s.length; i += 6) o.push({ type: "sphere", x: m(s[i]), y: m(s[i + 1]), z: m(s[i + 2]), r: m(Math.abs(s[i + 3])), ...(s[i + 3] < 0 ? { detail: 0 } : {}), look: P.l[s[i + 5]], color: P.c[s[i + 4]] });
  for (let a = P.i || [], i = 0; i < a.length; i += 10) o.push({ type: "img", img: P.l[a[i]], x: m(a[i + 1]), y: m(a[i + 2]), z: m(a[i + 3]), w: m(a[i + 4]), h: m(a[i + 5]), ry: m(a[i + 6]), ...(a[i + 7] ? { flat: 1 } : {}), look: P.l[a[i + 9]], color: P.c[a[i + 8]] });
  return o;
}
/** Carte prête à construire : son décor compacté est déplié à la suite du décor ordinaire. */
const deplie = M => M.paquet ? { ...M, decor: [...(M.decor || []), ...deballe(M.paquet)], paquet: null } : M;
module.exports = { emballe, deballe, deplie };
