// Recettes partagées par les cartes habitées : raccourcis de meubles, murs percés d'ouvertures, petits décors de rue.
const { Piece, K, tablee, r2, P } = require("./carte.cjs");
const E = (img, o = {}) => ["etagere", 1.2, 0.42, { w: 1.2, h: 2, d: 0.4, img, ...o }, o.n || 2, { h: 1 }], pl = (n = 2) => ["plante", 0.55, 0.55, { h: 1.2 }, n];
const sieges = (n, nb, p) => ["sieges", n * 0.6, 0.65, { n, color: "3f6a8a" }, nb, { p }], T = (gens, o = {}) => ["tablee", 0.95, 2.05, { gens, ...o }, 1, { c: 1, m: 0.45 }];
const eau = ["fontaine_eau", 0.45, 0.45, {}, 1, {}], jette = ["poubelle", 0.4, 0.4, {}, 1], froid = (n = 1) => ["frigo", 0.8, 0.75, {}, n, { h: 1 }];
const rangs = (img, n, o) => ["double", 1.6, 0.9, { d: 0.42, w: 1.6, h: 1.6, img }, n, { c: 1, m: 0.7, ...o }];
const boisson = (i = 1) => ["distributeur", 0.95, 0.85, { img: "distrib" + i }, 1, { h: 1 }];
const lit = (color, n = 1, w = 1.4) => ["lit", w + 0.1, 2.1, { w, color }, n, { dv: 0.4 }], hopital = n => ["lit", 1, 2.1, { w: 0.95, color: "dfe9ee", drap: "9ccbe0" }, n, { dv: 0.4 }];
const canape = (color, p) => ["canape", 1.8, 0.9, { w: 1.8, color }, 1, { p }], bureau = (n = 1, p) => ["bureau", 1.5, 1.5, { pc: "pc1", chaise: 1 }, n, { p }];
const cuisine = (color = "7a8f86") => ["plan_travail", 2, 0.65, { w: 2, color, plaques: 1, evier: 1 }, 1], armoire = (n = 1) => ["armoire", 1.1, 0.55, { w: 1.1 }, n, { h: 1 }];
const bain = [["lavabo", 0.7, 0.5, {}, 1], ["baignoire", 1.7, 0.8, {}, 1], ["toilettes", 0.6, 0.8, {}, 1]], livres = (n = 1, w = 1.6) => ["bibliotheque", w, 0.4, { w, h: 2 }, n, { h: 1 }];
const barbier = (L, x, z, ry) => K.coiffeuse(L, x, z, ry, { w: 1.1 });
const LAVE = (L, x, z, ry) => { K.machine(L, x, z, ry, { w: 0.7, h: 0.95, d: 0.62, color: "e8edf0" }); L.image("hublot", x + Math.sin(ry) * 0.33, L.y() + 0.28, z + Math.cos(ry) * 0.33, 0.44, ry); };
const ARC = (i => (L, x, z, ry) => { const n = i++ % 4; L.masse(x, L.y(), z, 0.7, 1.8, 0.7); L.art(x, L.y(), z, 0.66, 0.95, 0.66, ["b8323f", "2f5fa8", "7a3fa0", "2f8a5a"][n]); L.art(x - Math.sin(ry) * 0.1, L.y() + 0.95, z - Math.cos(ry) * 0.1, 0.56, 0.85, 0.56, "1c1f28"); L.image("arcade" + (n + 1), x + Math.sin(ry) * 0.2, L.y() + 1.05, z + Math.cos(ry) * 0.2, 0.5, ry); })(0);
/** Repère local : D(dx, dz) = point du monde, dx à droite, dz vers l'avant. */
const repere = (x, z, ry) => (dx, dz) => [x + dx * Math.cos(ry) + dz * Math.sin(ry), z - dx * Math.sin(ry) + dz * Math.cos(ry)];
/** Boîte décorative dans le repère d'un meuble (quarts de tour seulement). */
const arto = (L, x, z, ry) => { const D = repere(x, z, ry), q = Math.abs(Math.sin(ry)) > 0.7; return (dx, y, dz, w, h, d, c, look, rot) => { const p = D(dx, dz); return L.art(p[0], L.y() + y, p[1], q ? d : w, h, q ? w : d, c, look, rot); }; };
const masso = (L, x, z, ry) => { const D = repere(x, z, ry), q = Math.abs(Math.sin(ry)) > 0.7; return (dx, y, dz, w, h, d, mat) => { const p = D(dx, dz); L.masse(p[0], L.y() + y, p[1], q ? d : w, h, q ? w : d, mat); }; };
/** Mur droit percé d'ouvertures. ax "x" : le long de x, à la profondeur z = f ; trous : [début, fin, bas, haut]. */
function paroi(L, ax, f, e, a, b, y0, y1, trous = [], look = "plaster", color = "c9b79a", o = {}) {
  const bande = o.bande, box = { ...o }; delete box.bande; const put = (p, q, u, v) => { if (q - p <= 0.01 || v - u <= 0.01) return; if (bande && u === y0 && v - u > 1.2) for (const [h, k, c] of [[0.02, 0.92, bande], [0.94, 0.06, "4a3a34"]]) ax === "x" ? L.art((p + q) / 2, u + h, f + e / 2, q - p + 0.02, k, e + 0.03, c) : L.art(f + e / 2, u + h, (p + q) / 2, e + 0.03, k, q - p + 0.02, c); ax === "x" ? L.box(p, u, f, q, v, f + e, look, color, { mat: "concrete", ...box }) : L.box(f, u, p, f + e, v, q, look, color, { mat: "concrete", ...box }); };
  let t = a; for (const [p, q, u, v] of trous.slice().sort((m, n) => m[0] - n[0])) { put(t, p, y0, y1); put(p, q, y0, y0 + u); put(p, q, y0 + v, y1); t = q; } put(t, b, y0, y1);
}
/** Plafonniers (et halo au sol si on le demande) d'une salle. */
function eclaire(L, x0, z0, x1, z1, y, h, color = "fff3d6", halo = null) {
  const cz = (z0 + z1) / 2, w = x1 - x0; if (halo) L.art((x0 + x1) / 2, y + 0.014, cz, w - 0.5, 0.01, z1 - z0 - 0.5, halo, "glowPool");
  const n = Math.max(1, Math.round(w / 4)); for (let i = 0; i < n; i++) L.art(x0 + w * (i + 0.5) / n, y + h - 0.07, cz, 1.2, 0.06, 0.28, color, "light");
}
/** Vélo, vu de côté le long de son axe. */
const velo = (L, x, z, ry, o = {}) => { const q = Math.abs(Math.sin(ry)) > 0.7, A = arto(L, x, z, ry), y = L.y(), c = o.color || ["c9473f", "3f8a7a", "4a7ab8", "e0b43f"][Math.floor(L.rnd() * 4)]; for (const s of [-0.52, 0.52]) { for (let i = 0; i < 6; i++) { const a = i / 6 * P * 2, p = repere(x, z, ry)(s + Math.cos(a) * 0.29, 0); L.art(p[0], y + 0.32 + Math.sin(a) * 0.29, p[1], q ? 0.05 : 0.2, 0.05, q ? 0.2 : 0.05, "22242a", "paint", q ? { rotX: -(a + P / 2) } : { rotZ: a + P / 2 }); } A(s, 0.3, 0, 0.06, 0.06, 0.1, "b8bcc2"); } A(0, 0.5, 0, 0.75, 0.05, 0.05, c); A(-0.16, 0.34, 0, 0.05, 0.5, 0.05, c); A(-0.16, 0.84, 0, 0.26, 0.06, 0.14, "2a2422"); A(0.42, 0.34, 0, 0.05, 0.62, 0.05, c); A(0.42, 0.95, 0, 0.05, 0.05, 0.5, "2f343a"); A(0.6, 0.66, 0, 0.28, 0.2, 0.3, "8a7a5c"); masso(L, x, z, ry)(0, 0, 0, 1.5, 0.95, 0.4, "metal"); };
/** Étal couvert : marchandise, montants, toile rayée et vendeur. */
const stand = (img, c, skin = "fermier") => (L, x, z, ry) => { const y = L.y(), q = Math.abs(Math.sin(ry)) > 0.7; L.masse(x, y, z, q ? 0.9 : 2.2, 0.95, q ? 2.2 : 0.9); L.art(x, y, z, q ? 0.85 : 2.1, 0.9, q ? 2.1 : 0.85, "8a6240"); L.image(img, x, y + 0.93, z, 2, ry, { h: 0.8, flat: 1 }); for (const s of [-1, 1]) for (const k of [-1, 1]) L.cyl(x + (q ? k * 0.42 : s * 1.05), y, z + (q ? s * 1.05 : k * 0.42), 0.03, 2.3, "6c5038"); for (let i = 0; i < 6; i++) L.art(x + (q ? 0 : (i - 2.5) * 0.4), y + 2.3, z + (q ? (i - 2.5) * 0.4 : 0), q ? 1.5 : 0.4, 0.05, q ? 0.4 : 1.5, i % 2 ? "f2ede2" : c); L.gens(x - Math.sin(ry) * 0.85, z - Math.cos(ry) * 0.85, ry, "talk", { skin }); };
const terrasse = (g, c = "c9473f") => (L, x, z) => { tablee(L, x, z, { gens: g, color: "3f5148", chaise: "3f5148" }); L.cyl(x + 0.62, L.y(), z, 0.03, 2.3, "d8d2c4"); L.cyl(x + 0.62, L.y() + 2.1, z, 1.25, 0.4, c, 0.05, "paint", 8); };
const linge = (L, x, z) => { const y = L.y(); for (const s of [-1, 1]) { L.cyl(x + s * 1.6, y, z, 0.04, 2, "6b7076"); L.masse(x + s * 1.6, y, z, 0.12, 2, 0.12, "metal"); } L.art(x, y + 1.92, z, 3.2, 0.015, 0.015, "e8e6e0"); for (let i = 0; i < 5; i++) L.art(x - 1.2 + i * 0.6, y + 1.2, z, 0.44, 0.72, 0.02, ["e9e4da", "7fa8c9", "c9473f", "e5c46a", "8fb59a"][i]); };
const panier = (L, x, z, ry) => { const y = L.y(), s = Math.round(Math.sin(ry)); L.cyl(x, y, z, 0.07, 3.1, "4c5258"); L.masse(x, y, z, 0.2, 3.1, 0.2, "metal"); L.art(x + s * 0.3, y + 2.7, z, 0.05, 1, 1.6, "f2efe8"); L.cyl(x + s * 0.6, y + 2.9, z, 0.24, 0.04, "d9632f"); };
/** Meubles du kit sans orientation, ramenés à la signature commune (L, x, z, ry, options). */
const F = (n, o) => (L, x, z, ry, p) => K[n](L, x, z, { ...o, ...p });
/** Sol le plus haut (moins de 0,3 m) sous un point. */
const auSol = L => (x, z) => { let y = 0; for (const l of [L.M.boxes, L.m.boxes]) for (const b of l) if (b.max[1] < 0.3 && !b.hidden && b.look !== "stairs" && x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2]) y = Math.max(y, b.max[1]); return y; };
/** Semis au hasard, toujours avec un passage autour. */
const semeur = (L, pose) => (x0, z0, x1, z1, n, l, m = 0.85) => { for (let i = 0, e = 0; i < n && e < n * 14; e++) { const [f, w, d, o] = l[Math.floor(L.rnd() * l.length)], x = x0 + L.rnd() * (x1 - x0), z = z0 + L.rnd() * (z1 - z0), ry = Math.floor(L.rnd() * 4) * P / 2; if (pose(f, x, z, ry, w, d, o, m)) i++; } };
/** Point libre pour un joueur ou un objet, au plus près de l'endroit voulu. */
const degage = L => { const libre = (x, y, z) => ![L.M.boxes, L.m.boxes].some(l => l.some(b => x > b.min[0] - 0.55 && x < b.max[0] + 0.55 && z > b.min[2] - 0.55 && z < b.max[2] + 0.55 && b.max[1] > y + 0.06 && b.min[1] < y + 1.8)); return (x, y, z, R = null) => { for (let r = 0; r < 5; r += 0.35) for (let a = 0; a < (r ? 14 : 1); a++) { const u = r2(x + Math.cos(a * 0.45) * r), v = r2(z + Math.sin(a * 0.45) * r); if ((!R || (u > R[0] && u < R[2] && v > R[1] && v < R[3])) && libre(u, y, v)) return [u, y, v]; } return null; }; };
/** Jardinière basse, avec ou sans fleurs. */
const JARD = (L, x, z, ry, o = {}) => { const A = arto(L, x, z, ry), D = repere(x, z, ry), w = o.w || 1.4, n = Math.round(w / 0.32), y = L.y(); masso(L, x, z, ry)(0, 0, 0, w, 0.5, 0.5); A(0, 0, 0, w, 0.42, 0.5, o.color || "8a5a3c"); A(0, 0.42, 0, w - 0.08, 0.02, 0.42, "3a2a20"); for (let i = 0; i < n; i++) { const p = D((i - (n - 1) / 2) * 0.32, (i % 2 ? 0.07 : -0.07)); L.boule(p[0], y + 0.58 + (i % 3) * 0.06, p[1], 0.2, ["4f9a4a", "3c7f4f", "6fa84a"][i % 3]); if (o.fleur) for (const k of [-0.1, 0.1]) L.boule(p[0] + k, y + 0.78 + (i % 3) * 0.05, p[1] - k * 0.8, 0.055, o.fleur); } };
/** Îlots au milieu des grandes salles, tant qu'il reste un vrai passage autour. */
const combler = (p, l, n) => { if (l.length) for (let i = 0, k = 0; k < n && i < n + l.length; i++) { const r = l[i % l.length].slice(); r[4] = 1; r[5] = { ...(r[5] || {}), c: 1, m: r[5]?.m || 0.75 }; k += p.meuble([r]); } };
module.exports = { combler, JARD, E, pl, sieges, T, eau, jette, froid, rangs, boisson, lit, hopital, canape, bureau, cuisine, armoire, bain, livres, barbier, LAVE, ARC, repere, arto, masso, paroi, eclaire, velo, stand, terrasse, linge, panier, F, auSol, semeur, degage };
