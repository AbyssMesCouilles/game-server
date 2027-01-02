// « Mariage sur la péniche » : fabrique public/data/maps/peniche.json, et seulement ce fichier.   node tools/carte-peniche.cjs
const fs = require("fs"), path = require("path"), G = require("../src/peniche");
const PONT = G.PONT, FOND = 1.1, B = [], D = [], lights = [], crates = [], ladders = [], spawns = [], spots = [], hab = [], PI = Math.PI;
const bt = (x, y, z, w, h, d, o) => ({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2], ...o });
const bloc = (x, y, z, w, h, d, color, look = "paint", mat = "wood", o = {}) => B.push(bt(x, y, z, w, h, d, { look, color, mat, climbable: true, ...o }));
const solide = (x, y, z, w, h, d, mat = "wood") => B.push(bt(x, y, z, w, h, d, { look: "paint", mat, climbable: true, hidden: true }));
const deco = (x, y, z, w, h, d, color, look = "paint", o = {}) => D.push(bt(x, y, z, w, h, d, { look, color, ...o }));
const cyl = (x, z, y0, y1, r, color, look = "paint", o = {}) => D.push({ type: "cyl", x, z, y0, y1, r, seg: 16, look, color, ...o });
const tige = (axis, x, y, z, r, len, color, look = "paint") => D.push({ type: "cyl", axis, x, y, z, r, len, seg: 10, look, color });
const boule = (x, y, z, r, color, look = "paint", o = {}) => D.push({ type: "sphere", x, y, z, r, look, color, detail: 1, ...o });
const NOIR = "1d2a33", ROUGE = "9a2f2a", CREME = "f4ecd8", BOIS = "c9a071", OR = "d9b25a", BLANC = "fbf7ee", ROSE = "f3a9b8", VERT = "4f7a48";

// ---------- Coque : flancs noirs, liston rouge, étrave et poupe arrondies ----------
for (const s of [-1, 1]) {
  bloc(0, -.6, s * 6.3, 40, PONT + .6, .4, NOIR, "paint", "metal"); deco(0, PONT - .55, s * 6.53, 40, .28, .08, ROUGE); deco(0, .55, s * 6.52, 40, .1, .06, CREME);
  for (let x = -18; x <= 18; x += 4) { D.push({ type: "cyl", axis: "z", x, y: 2.35, z: s * 6.3, r: .36, len: .5, seg: 20, look: "paint", color: OR }); D.push({ type: "cyl", axis: "z", x, y: 2.35, z: s * 6.3, r: .27, len: .54, seg: 20, look: "window", color: "ffe2a0" }); }
}
for (const [x, w, d] of [[21.3, 2.6, 12.2], [23.5, 1.8, 10], [25, 1.2, 7], [25.9, .6, 4]]) { bloc(x, -.6, 0, w, PONT + .6, d, NOIR, "paint", "metal"); deco(x, PONT - .55, 0, w + .04, .28, d + .14, ROUGE); deco(x, PONT - .015, 0, w, .03, d - .1, BOIS); }
for (const [x, w, d] of [[-22, 4, 12.6], [-24.9, 1.8, 11], [-26.2, .8, 8]]) { bloc(x, -.6, 0, w, PONT + .6, d, NOIR, "paint", "metal"); deco(x, PONT - .55, 0, w + .04, .28, d + .14, ROUGE); deco(x, PONT - .015, 0, w, .03, d - .1, BOIS); }
bloc(0, FOND - .4, 0, 40, .4, 12.2, "b08a62"); bloc(-20.1, FOND, 0, .3, PONT - FOND - .2, 12.2, "d9c6a2");

// ---------- Pont (deux trémies d'escalier) ----------
const T1 = [-14.6, -10, 2.4, 4.4], T2 = [10, 14.6, -4.4, -2.4]; // x0, x1, z0, z1
const dalle = (x0, x1, z0, z1) => bloc((x0 + x1) / 2, PONT - .22, (z0 + z1) / 2, x1 - x0, .22, z1 - z0, BOIS);
dalle(-20, T1[0], -6.1, 6.1); dalle(T1[0], T1[1], -6.1, T1[2]); dalle(T1[0], T1[1], T1[3], 6.1); dalle(T1[1], T2[0], -6.1, 6.1); dalle(T2[0], T2[1], -6.1, T2[2]); dalle(T2[0], T2[1], T2[3], 6.1); dalle(T2[1], 20, -6.1, 6.1);
for (let z = -5.5; z <= 5.5; z += 1) for (const [a, b] of [[-20, -15], [-9.6, 9.6], [15, 20]]) if (Math.abs(z) > 4.5 || a !== -9.6) deco((a + b) / 2, PONT, z, b - a, .006, .025, "7c5a36");
const marches = (T, sens) => { const n = 10, L = T[1] - T[0], h = (PONT - FOND) / n; for (let i = 0; i < n; i++) { const x = sens > 0 ? T[0] + (i + .5) * L / n : T[1] - (i + .5) * L / n; bloc(x, FOND, (T[2] + T[3]) / 2, L / n + .01, h * (i + 1) - .005, T[3] - T[2], i % 2 ? "c79c68" : "b58a58"); } };
marches(T1, 1); marches(T2, -1);
for (const [T, s] of [[T1, -1], [T2, 1]]) { for (const z of [T[2] - .05, T[3] + .05]) { solide((T[0] + T[1]) / 2, PONT, z, T[1] - T[0], .95, .1); tige("x", (T[0] + T[1]) / 2, PONT + .95, z, .035, T[1] - T[0], OR, "carPaint"); for (let i = 0; i <= 4; i++) cyl(T[0] + i * (T[1] - T[0]) / 4, z, PONT, PONT + .95, .025, CREME); } const x = s < 0 ? T[0] - .05 : T[1] + .05; solide(x, PONT, (T[2] + T[3]) / 2, .1, .95, 2); tige("z", x, PONT + .95, (T[2] + T[3]) / 2, .035, 2.1, OR, "carPaint"); }

// ---------- Garde-corps : quatre ouvertures pour passer par-dessus bord ----------
for (const s of [-1, 1]) for (const [a, b] of [[-23.6, -17], [-14, -3.2], [-.4, 9], [12, 20], [20, 22.4]]) {
  const z = s * (a >= 20 ? 5.9 : 6.22); solide((a + b) / 2, PONT, z, b - a, 1, .1, "metal"); tige("x", (a + b) / 2, PONT + 1, z, .04, b - a, OR, "carPaint"); tige("x", (a + b) / 2, PONT + .5, z, .02, b - a, CREME); const n = Math.max(1, Math.round((b - a) / 1.5)); for (let i = 0; i <= n; i++) { const x = a + i * (b - a) / n; cyl(x, z, PONT, PONT + 1, .03, CREME); if (i % 2) boule(x, PONT + 1.05, z, .14, i % 4 === 1 ? ROSE : BLANC); }
  for (let i = 0; i < n; i++) { const x = a + (i + .5) * (b - a) / n; for (let j = -2; j <= 2; j++) boule(x + j * .2, PONT + .76 + j * j * .045, z + s * .03, .085, j % 2 ? "6a9a5a" : VERT, "paint", { sx: 1.3 }); }
}
for (const [x, d] of [[-26.55, 7.6], [26.15, 3.6]]) { solide(x, PONT, 0, .1, 1, d, "metal"); tige("z", x, PONT + 1, 0, .04, d, OR, "carPaint"); for (const z of [-.5, 0, .5]) cyl(x, z * d, PONT, PONT + 1, .03, CREME); }
for (const z of [-4.1, 4.1]) bloc(24.9, PONT, z * .78, .5, .55, .5, NOIR, "paint", "metal"); // bittes d'amarrage

// ---------- Timonerie à la poupe ----------
const tx = -20.3; bloc(tx, PONT, 0, 4.4, .12, 5, "6b4a2e", "wood"); for (const s of [-1, 1]) { bloc(tx, PONT, s * 2.45, 4.4, 1.05, .12, CREME); bloc(tx, PONT + 2.05, s * 2.45, 4.4, .35, .12, CREME); for (const x of [-2.1, 0, 2.1]) bloc(tx + x, PONT + 1.05, s * 2.45, .14, 1, .12, CREME); }
bloc(tx - 2.15, PONT, 0, .12, 2.4, 5, CREME); for (const s of [-1, 1]) bloc(tx + 2.15, PONT, s * 1.65, .12, 2.4, 1.6, CREME); bloc(tx + 2.15, PONT + 2.1, 0, .12, .3, 1.8, CREME); bloc(tx, PONT + 2.4, 0, 5.2, .16, 5.8, ROUGE); deco(tx, PONT + 2.37, 0, 5.3, .07, 5.9, CREME);
bloc(tx - 1.5, PONT + .12, 0, .7, .85, 2.4, "7a4e2c", "wood"); D.push({ type: "cyl", axis: "x", x: tx - 1.06, y: PONT + 1.25, z: 0, r: .5, len: .06, seg: 24, look: "wood", color: "5a3418" }); for (let i = 0; i < 4; i++) { const a = i * PI / 4; for (const s of [-1, 1]) boule(tx - 1.03, PONT + 1.25 + Math.sin(a) * .6 * s, Math.cos(a) * .6 * s, .07, "5a3418"); }
cyl(tx - 1.6, 2, PONT + 2.56, PONT + 4.1, .28, NOIR); cyl(tx - 1.6, 2, PONT + 3.5, PONT + 3.8, .295, ROUGE); solide(tx - 1.6, PONT + 2.56, 2, .5, 1.5, .5, "metal"); ladders.push({ x: tx + 2.3, z: -2, nx: 1, nz: 0, y0: PONT, y1: PONT + 2.56 });

// ---------- Piste de danse, scène du DJ et barnum ----------
for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) if ((i + j) & 1) deco(-5.5 + i, PONT, -4 + j, 1, .012, 1, BLANC); else deco(-5.5 + i, PONT, -4 + j, 1, .01, 1, "2c2a33");
bloc(G.DJ[0], PONT, 0, 1, 1.05, 2.6, "241f2e"); deco(G.DJ[0] - .52, PONT + .12, 0, .03, .8, 2.3, "ff5fa2", "light"); deco(G.DJ[0] - .54, PONT + .2, 0, .03, .64, 2.1, "241f2e"); for (const z of [-.55, .55]) { cyl(G.DJ[0], z, PONT + 1.05, PONT + 1.1, .26, "0e0e12"); cyl(G.DJ[0], z, PONT + 1.1, PONT + 1.11, .09, OR); } deco(G.DJ[0], PONT + 1.05, 0, .4, .08, .35, "5b5b66");
for (const z of [-2.1, 2.1]) { bloc(G.DJ[0] + .1, PONT, z, .7, 1.7, .7, "16151b", "paint"); for (const y of [.5, 1.2]) D.push({ type: "cyl", axis: "x", x: G.DJ[0] - .26, y: PONT + y, z, r: .24, len: .04, seg: 18, look: "paint", color: "3a3a46" }); }
const bx = 15.2; for (const x of [9.9, 20.3]) for (const z of [-5.6, 5.6]) { cyl(x, z, PONT, PONT + 2.9, .07, BLANC); solide(x, PONT, z, .16, 2.9, .16); } bloc(bx, PONT + 2.9, 0, 10.8, .14, 11.6, BLANC, "paint", "sand"); for (const z of [-5.82, 5.82]) for (let i = 0; i < 9; i++) deco(10.4 + i * 1.2, PONT + 2.62, z, 1.1, .3, .03, i % 2 ? ROSE : BLANC); deco(9.9, PONT + 2.1, 0, .05, .8, 4.9, BLANC); deco(bx, PONT + 3.04, 0, 8, .22, 8, BLANC); deco(bx, PONT + 3.26, 0, 4, .2, 4, ROSE); solide(bx, PONT + 3.04, 0, 8, .22, 8); solide(bx, PONT + 3.26, 0, 4, .2, 4); ladders.push({ x: 20.72, z: 2.5, nx: 1, nz: 0, y0: PONT, y1: PONT + 3.04 });
const table = (x, z, y = PONT) => { cyl(x, z, y, y + .72, .78, BLANC, "paint", { seg: 24 }); cyl(x, z, y + .72, y + .76, .82, "ffffff", "paint", { seg: 24 }); solide(x, y, z, 1.25, .76, 1.25); cyl(x, z, y + .76, y + 1, .06, OR); boule(x, y + 1.08, z, .17, ROSE); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4; cyl(x + Math.cos(a) * .52, z + Math.sin(a) * .52, y + .76, y + .775, .14, "e8eef2"); cyl(x + Math.cos(a + .4) * .5, z + Math.sin(a + .4) * .5, y + .76, y + .93, .03, "f7e7a0", "window"); } };
const chaise = (x, z, ry) => { const s = Math.sin(ry), c = Math.cos(ry); bloc(x, PONT, z, .42, .45, .42, OR, "paint"); bloc(x - s * .2, PONT + .45, z - c * .2, Math.abs(c) > .5 ? .42 : .05, .5, Math.abs(c) > .5 ? .05 : .42, OR, "paint"); };
table(12.2, 3.2); table(17.4, 3.4); table(17.4, -3); for (const [x, z, r] of [[12.2, 4.4, PI], [12.2, 2, 0], [17.4, 4.6, PI], [17.4, 2.2, 0], [18.6, -3, -PI / 2], [16.2, -3, PI / 2]]) chaise(x, z, r);
for (const [x, z, r, s, p] of [[12.2, 4.4, PI, "gentleman"], [17.4, 2.2, 0, "romantique"], [18.6, -3, -PI / 2, "vacancier"]]) hab.push({ skin: s, at: [x, z, PONT], ry: r, act: "seat", fixe: 1, ...(p ? { prop: p } : {}) });

// ---------- Buffet, pyramide de coupes, arche fleurie ----------
bloc(-9, PONT, -5.1, 4.6, .9, 1, BLANC); deco(-9, PONT + .9, -5.1, 4.7, .04, 1.1, "ffffff"); for (let i = 0; i < 5; i++) { cyl(-10.8 + i * .9, -5.1, PONT + .94, PONT + .97, .3, "dfe6ea", "carPaint"); for (let k = 0; k < 5; k++) boule(-10.8 + i * .9 + Math.cos(k * 1.26) * .16, PONT + 1.02, -5.1 + Math.sin(k * 1.26) * .16, .07, ["e8a24c", "c9483e", "8fb04e", "f3d27a", "a05a3a"][i]); }
bloc(-11.9, PONT, -1.2, 1.1, .8, 1.1, BLANC); [3, 2, 1].forEach((n, l) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) cyl(-11.9 + (i - (n - 1) / 2) * .2, -1.2 + (j - (n - 1) / 2) * .2, PONT + .8 + l * .2, PONT + .98 + l * .2, .075, "fbe9a8", "window", { seg: 8 }); });
for (let i = 0; i <= 14; i++) { const a = i / 14 * PI, y = PONT + Math.sin(a) * 2.7, z = Math.cos(a) * 1.9; boule(22, y, z, .27, i % 3 ? VERT : "6a9a5a"); boule(22 + (i % 2 ? .16 : -.16), y + .08, z, .17, i % 2 ? ROSE : BLANC); } for (const z of [-1.9, 1.9]) solide(22, PONT, z, .35, 1.6, .35); deco(18.5, PONT, 0, 6.4, .014, 1.5, "c8394f");
// guirlandes d'ampoules, de la timonerie au barnum
for (const [za, zb] of [[-2.4, -5.4], [2.4, 5.4], [0, 0]]) for (let i = 1; i < 40; i++) { const k = i / 40, x = tx + 2.4 + k * (10 - tx - 2.4), y = PONT + 2.75 + k * .2 - Math.sin(k * PI * 3) ** 2 * .45, z = za + (zb - za) * k; boule(x, y, z, .05, ["ffe6a8", "ffd0dc", "fff6dc"][i % 3], "light"); }
for (const [x, z] of [[-7.2, 5.5], [-7.2, -5.9], [7.4, 5.5], [7.4, -5.5]]) { cyl(x, z, PONT, PONT + 3, .05, CREME); solide(x, PONT, z, .12, 3, .12); } for (const [x, z] of [[-16.6, 4.9], [-16.6, -4.9], [8, 5.2]]) { bloc(x, PONT, z, .9, .7, .9, "b5653e"); boule(x, PONT + 1.05, z, .62, VERT); for (let i = 0; i < 6; i++) boule(x + Math.cos(i) * .45, PONT + 1.15 + i % 3 * .15, z + Math.sin(i) * .45, .13, i % 2 ? ROSE : BLANC); }
// valises des mariés, caisses de limonade
crates.push(...[[-15.7, 0, PONT], [-15.7, 1.15, PONT], [6.9, -4.2, PONT]].map(([x, z, y], i) => ({ id: "c" + i, x, z, lvl: y / 1.1 })), ...[[-4, 4.9], [-5.2, 4.9], [3.5, -5], [18.4, 4.6], [18.4, 3.4]].map(([x, z], i) => ({ id: "k" + i, x, z, lvl: FOND / 1.1 })));

// ---------- Cale : cuisine, réserve, salle des machines ----------
const cloison = (x, z0, z1) => bloc(x, FOND, (z0 + z1) / 2, .14, PONT - .22 - FOND, z1 - z0, "e9dcc2"); deco(0, PONT - .25, 0, 9.4 * 2, .03, 12, CREME); for (const s of [-1, 1]) deco(s * 17.3, PONT - .25, 0, 5.2, .03, 12, CREME); for (const s of [-1, 1]) deco(0, FOND, s * 6.07, 40, PONT - FOND - .25, .04, "e2d3b4"); for (let z = -5.5; z <= 5.5; z += 1) deco(0, FOND, z, 40, .006, .025, "86643f"); cloison(-8.6, -6.1, -2.4); cloison(-8.6, -.8, 6.1); cloison(6.4, -6.1, .8); cloison(6.4, 2.4, 6.1);
bloc(-2, FOND, -5.5, 8, .92, 1.1, "dfe5e8", "carPaint", "metal"); deco(-2, FOND + .92, -5.5, 8.1, .05, 1.2, "aab4ba", "carPaint"); for (let i = 0; i < 3; i++) cyl(-4.5 + i * 1.6, -5.5, FOND + .97, FOND + 1.22, .22, ["b8bec4", "c9483e", "b8bec4"][i], "carPaint"); bloc(-1, FOND, 0, 3.6, .9, 1.3, "c9a272", "wood"); for (let i = 0; i < 4; i++) { cyl(-2.2 + i * .8, 0, FOND + .9, FOND + .98, .24, "fff4f6"); boule(-2.2 + i * .8, FOND + 1.02, 0, .07, "d6324a"); }
bloc(-18, FOND, -3.2, 2.6, 1.3, 2.2, "3f6b52", "carPaint", "metal"); tige("x", -18, FOND + 1.42, -3.2, .14, 2.4, "b87a3a", "carPaint"); for (let i = 0; i < 4; i++) cyl(-18.9 + i * .6, -3.2, FOND + 1.3, FOND + 1.6, .12, "c8ccd0", "carPaint"); cyl(-18, 1.2, FOND, FOND + 1.5, .55, "8a3a2e", "carPaint"); solide(-18, FOND, 1.2, .95, 1.5, .95, "metal");
bloc(12.5, FOND, 5.1, 5, 1.5, .8, "8a5f3a", "wood"); for (let i = 0; i < 12; i++) cyl(10.4 + i * .38, 5.1, FOND + 1.5, FOND + 1.78, .055, i % 3 ? "3e6b3a" : "7a2a3a", "window"); for (const z of [0, 3]) bloc(18.2, FOND, z, 1.2, .5, 2.1, "e8e2d6"); deco(18.2, FOND + .5, 0, 1.1, .1, 1.5, "c65a6e"); deco(18.2, FOND + .5, 3, 1.1, .1, 1.5, "5a7ec6");
for (const [x, z] of [[-17, 0], [-4, 1], [2, -2.5], [9, 1.5], [16, 1]]) { cyl(x, z, PONT - .34, PONT - .22, .16, "ffe2a8", "light"); } for (const [x, z] of [[-14.5, -1], [-1, 0], [13, 1.5]]) lights.push({ x, y: PONT - .6, z, i: 26, d: 14, c: "ffe4b8" }); lights.push({ x: 15.2, y: PONT + 2.5, z: 0, i: 8, d: 11, c: "ffe0c0" }, { x: 1, y: PONT + 2.6, z: 0, i: 7, d: 12, c: "ffc9a8" });

// ---------- Invités ----------
for (const [s, x, z, ry, act, prop] of [["gentleman", -9.8, -3.7, PI, "sip", "tasse"], ["vacancier", -8.3, -3.7, PI, "eat"], ["romantique", -12.9, -3.6, .6, "chat"], ["gentleman", -12.3, -2.5, 3.6, "chat"], ["default", -18.9, -1.4, PI / 2, "phone"], ["romantique", 20.9, .6, PI, "chat"], ["gentleman", 20.9, -.7, 0, "chat"], ["explorateur", 24.1, 1.6, 1.2, "sip", "tasse"]]) hab.push({ skin: s, at: [x, z, act === "phone" ? PONT + .12 : PONT], ry, act, fixe: 1, ...(prop ? { prop } : {}) });
hab.push({ skin: "vacancier", at: [-3.2, -4.3, FOND], ry: PI, act: "desk", fixe: 1 });

for (const [x, z] of [[-23.5, 2.9], [-23.5, -2.9], [-16.3, -2.7], [-9.3, 5.2], [-3, 5.3], [3, 5.3], [3, -5.3], [-4.5, -5.4], [14.5, .9], [19.4, -4.8], [23.6, 0], [14.1, 5]]) spawns.push([x, PONT, z]); for (const [x, z] of [[-17.5, 4.6], [-11.5, -3.5], [3.5, 3.5], [9, -1], [15.2, -2]]) spawns.push([x, FOND, z]);
for (const [x, z] of [[-25.2, 0], [-20.6, 1.4], [-15.6, 5.3], [-12.2, 1.2], [-6.6, -3], [0, 4.9], [5.6, 4.9], [1, -5.1], [8.4, -3.9], [14.9, -4.9], [14.9, 2], [19.5, 1.4], [24.9, 1]]) spots.push([x, PONT + .02, z]); for (const [x, z] of [[-18.8, 3], [-15.5, -4.8], [-10, 0], [-6.5, 3.5], [-4.5, -3.5], [2.6, 1.6], [5, -4.6], [8, 4.4], [12, .6], [16.3, -4.8], [16.4, 4.6]]) spots.push([x, FOND + .02, z]); spots.push([tx, PONT + 2.58, 0], [bx, PONT + 3.48, 0]);

const M = { id: "peniche", name: "Mariage sur la péniche", desc: "Le bateau penche du côté où il y a le plus de monde, le gâteau roule, et le DJ refuse d'arrêter.", half: 34, wall: { height: 3.6, thick: 1 },
  theme: { ground: "sea", groundTint: "3f6f6c", outside: "canal", hideWalls: true, noPoles: true, noVariants: ["night", "snow", "cycle", "storm"], fog: "f0cfae", fogNear: 70, fogFar: 260, sun: 2.5, sunElev: 17, sunAz: 205, sunColor: "ffd2a0", turbidity: 6, rayleigh: 2.2, hemi: .95, hemiSky: "ffe6cc", hemiGround: "6f6a58", envIntensity: .5 },
  killY: .75, killName: "Le canal", pickupCount: 22, containers: [], crates, barriers: [], barrels: [], boxes: B, decor: D, holes: [], spawns, spots, lights, ladders, npcRoutes: [], beds: [], shelters: [], doors: [], habitants: hab };
module.exports = M;
if (require.main === module) {
  const maps = require("../src/maps"), m = maps.build("peniche", structuredClone(M)), err = []; const libre = (p, r = .32, h = 1.75) => !m.boxes.some(b => p[0] > b.min[0] - r && p[0] < b.max[0] + r && p[2] > b.min[2] - r && p[2] < b.max[2] + r && p[1] + .1 < b.max[1] && p[1] + h > b.min[1]), porte = p => m.boxes.some(b => p[0] > b.min[0] && p[0] < b.max[0] && p[2] > b.min[2] && p[2] < b.max[2] && Math.abs(b.max[1] - p[1]) < .09);
  for (const [nom, L] of [["départ", spawns], ["objet", spots], ["invité", hab.filter(h => h.act !== "seat").map(h => [h.at[0], h.at[2], h.at[1]])]]) for (const p of L) { if (!libre(p, nom === "objet" ? .1 : .3)) err.push(nom + " dans un meuble " + p); if (!porte(p)) err.push(nom + " dans le vide " + p); }
  for (const b of B) for (let i = 0; i < 3; i++) if (b.min[i] >= b.max[i]) err.push("boîte retournée " + JSON.stringify(b));
  for (let x = -G.LX; x <= G.LX; x += .25) for (let z = -G.LZ; z <= G.LZ; z += .25) if (!libre([x, PONT, z], .4, 1)) err.push("le gâteau cogne en " + x + "," + z);
  console.log(`péniche : ${B.length} boîtes, ${D.length} décors, ${spawns.length} départs, ${spots.length} objets, ${hab.length} invités`); for (const e of err.slice(0, 20)) console.log("  -", e);
  fs.writeFileSync(path.join(__dirname, "../public/data/maps/peniche.json"), JSON.stringify(M, (k, v) => typeof v === "number" ? +v.toFixed(3) : v) + "\n"); process.exitCode = err.length ? 1 : 0;
}
