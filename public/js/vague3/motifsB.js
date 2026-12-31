// Vague 3, lot « motifs-b » : six revêtements d'armes, pour l'orchestre, les petits métiers du ciel et la fête surprise.
// Chaque motif se raccorde sur ses quatre bords. Ce fichier n'importe JAMAIS items.js ni vague3/motifs.js.
// Repère utile : sur le flanc d'un fusil, on voit surtout la bande de l'image qui va de y = -17 à y = 77 (crosse : jusqu'à 124).
import { S, clamp, step, rgb, mix, ramp, field, swirl, at, disc, round, radial, star } from "../sugarAtelierMotifs.js";

const { sin, cos, PI, abs, min, max, floor, sqrt } = Math, TAU = PI * 2;
const css = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`, NOIR = [0, 0, 0], BLANC = [255, 255, 255];
/** Tirage reproductible de n valeurs entre 0 et 1, lu ensuite par la peinture point par point. */
const grain = (R, n) => { const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = R(); return t; };
/** Dégradé vertical. */
const chute = (g, y0, y1, stops) => { const q = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([t, c]) => q.addColorStop(t, c)); return q; };
/** Trait qui passe par des points. */
const trait = (g, P, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); };
const carre = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

/** Peintures : s1_x(g, R) { … } sur une image de 256 × 256. Garde la forme « deux espaces, s1_x(g ». */
export const MOTIFS = {
  s1_seizepas(g, R) { // boîte à rythmes : des pastilles éteintes, une colonne allumée et sa traîne. Tout le reste se répète tous les 32 points : l'image peut sauter d'un pas sans trembler
    const G = grain(R, 4096), C = ["#ff5f9a", "#ff9a3d", "#ffe27a", "#3fd8d0"].map(rgb), E = ["#76183f", "#83390f", "#87661a", "#0d615f"].map(rgb), nuit = rgb("#15131f"), P = 32, L = [1, 0, 0, 0, 0, 0, 0.12, 0.42];
    field(g, (x, y) => { const k = 0.86 + 0.28 * G[(y & 127) * 32 + (x & 31)]; return [38 * k, 35 * k, 47 * k]; });
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const c = C[(j + 3) % 4], l = L[i], bas = mix(E[(j + 3) % 4], c, l * 0.9);
      at(g, i * P + 16, j * P + 14, 30, q => {
        if (l > 0.3) { q.fillStyle = radial(q, 0, 0, 27, [[0, `rgba(${c},${0.75 * l})`], [0.5, `rgba(${c},${0.42 * l})`], [1, `rgba(${c},0)`]]); q.fillRect(-27, -27, 54, 54); }
        carre(q, -14, -14, 28, 29, 6, css(nuit)); carre(q, -12.5, -12.5, 25, 25, 5, css(mix(bas, NOIR, 0.42)));
        carre(q, -12.5, -12.5, 25, 22.5, 5, css(mix(bas, BLANC, 0.2 + 0.2 * l))); carre(q, -12.5, -11, 25, 21, 5, l > 0.9 ? radial(q, 0, 0, 16, [[0, "#ffffff"], [0.22, css(mix(c, BLANC, 0.7))], [0.62, css(c)], [1, css(mix(c, E[(j + 3) % 4], 0.3))]]) : css(bas));
      });
    }
  },
  s1_lutherie(g, R) { // table de violon : érable ondé en livre ouvert, filets, ouïes, cordes et chevalet
    const G = grain(R, 4096), A = ["#742d0b", "#ab5514", "#df8a26", "#fcc868"].map(rgb), acajou = rgb("#8a3a1c"), brun = rgb("#3a1710"), noir = rgb("#1a0b0a"), ivoire = rgb("#f6e6c4"), bois = Array.from({ length: 256 }, (_, i) => ramp(A, i / 255));
    // le vernis ne dépend que de la distance au bord : une couleur et une épaisseur par ligne, calculées une fois
    const bord = Array.from({ length: 65 }, (_, e) => e <= 6 ? mix(brun, acajou, e / 9) : e < 9 || e > 11 && e < 14 ? noir : e < 12 ? ivoire : mix(brun, acajou, step(10, 26, e))), voile = Array.from({ length: 65 }, (_, e) => e < 14 ? 0 : 1 - 0.88 * (1 - step(7, 50, e)));
    field(g, (x, y) => {
      const Y = (y + 6) % 128, e = min(Y, 128 - Y); if (!voile[e]) return bord[e]; const u = x / S * TAU, v = y / S * TAU, q = abs(Y - 64), b = y + 6 < 128 || y > 249 ? 0 : 1.7;
      const o = 0.5 + 0.5 * sin(u * 17 + q * 0.07 + 1.3 * sin(u * 2 + v + b) + 0.7 * sin(u * 5 - v * 2)), a = 0.62 + 0.38 * sin(u * 3 + v * 2 + b);
      const fil = G[(y * 53) & 4095] * 0.13 + G[((y * 64) + (x >> 3)) & 4095] * 0.1;
      return mix(bord[e], bois[clamp((0.12 + 0.74 * o * o * a + fil) * 255, 0, 255) | 0], voile[e]);
    });
    const ouie = (m, q) => {
      q.scale(m, 1); for (const [d, c] of [[1.1, "rgba(255,226,160,.75)"], [0, "#170a0a"]]) {
        for (let i = 0; i <= 60; i++) { const t = i / 30 - 1, s = abs(t), x = t < 0 ? 1 : -1; disc(q, x * (12 * step(0.55, 1, s) - 3 * s * (1 - s) * 2) + d, t * 27 - (t < 0 ? -1 : 1) * 7 * step(0.74, 1, s) + d, 3.3 - 2.1 * step(0.2, 0.85, s), c); }
        disc(q, 10.5 + d, -19 + d, 4, c); disc(q, -10.5 + d, 19 + d, 4, c); q.fillStyle = c; q.fillRect(-6 + d, -0.9 + d, 12, 1.8);
      }
    };
    at(g, 64, 27, 40, q => ouie(1, q), PI / 2); at(g, 64, 89, 40, q => ouie(-1, q), PI / 2);
    g.fillStyle = "rgba(60,20,10,.45)"; g.fillRect(63, 42, 9, 36); carre(g, 58, 39, 11, 38, 3, "#4a1c0c"); carre(g, 59.5, 40.5, 8, 35, 2, "#ffe9bc"); g.fillStyle = "#c08a48"; g.fillRect(65, 41, 2.5, 34);
    for (let i = 0; i < 4; i++) { const y = 47.5 + i * 7; g.fillStyle = "rgba(50,16,8,.5)"; g.fillRect(0, y + 2, S, 1.4); g.fillStyle = i ? "#f4f0ea" : "#ffd98a"; g.fillRect(0, y, S, 1.7); }
    for (const x of [64, 192]) at(g, x, 186, 16, q => { disc(q, 1.5, 2.5, 12, "rgba(40,12,6,.5)"); disc(q, 0, 0, 11.5, radial(q, 0, 0, 12, [[0, "#6a5560"], [0.5, "#241820"], [1, "#0f080c"]], -4, -4)); round(q, 0, 0, 6, 1.6, "#e2b04e"); disc(q, 0, 0, 3, "#fff6e6"); });
  },
  s1_couchant(g, R) { // gouache : le ciel du soir à gros coups de brosse, le soleil sur l'horizon, la mer, des éclaboussures
    const G = grain(R, 4096), C = { nuit: "#2b2a6e", violet: "#7a4fd0", rose: "#ff3f80", orange: "#ff7a26", or: "#ffb440", turquoise: "#1fc6ba" }, nuit = rgb(C.nuit), Z = [C.nuit, C.violet, C.rose, C.orange, C.or].map(rgb);
    field(g, (x, y) => y > 194 ? nuit : ramp(Z, (y + G[(y * 64 + (x >> 4)) & 4095] * 14 - 6) / 174));
    const coup = (x, y, l, w, c, turn = 0) => {
      const n = Math.round(w / 1.5), v = (R() - 0.5) * 9, k = R(), col = k > 0.5 ? mix(rgb(c), BLANC, (k - 0.5) * 0.34) : mix(rgb(c), nuit, (0.5 - k) * 0.4), ligne = (q, a, b, d) => { q.beginPath(); q.moveTo(-l / 2 + a, d); q.quadraticCurveTo(0, d + v, l / 2 - b, d); q.stroke(); };
      const B = Array.from({ length: n }, (_, i) => { const t = R(), d = i / (n - 1) * 2 - 1; return [l * (0.02 + 0.1 * R() + 0.05 * d * d), l * (0.02 + 0.3 * R() * R() + 0.05 * d * d), d * w / 2, css(t > 0.5 ? mix(col, BLANC, (t - 0.5) * 0.3) : mix(col, nuit, (0.5 - t) * 0.34))]; });
      at(g, x, y, l / 2 + w, q => {
        q.lineCap = "round"; q.strokeStyle = "rgba(43,20,84,.34)"; q.lineWidth = 2.6; ligne(q, l * 0.08, l * 0.12, w / 2 + 1.6);
        q.lineWidth = 2.3; for (const [a, b, d, e] of B) { q.strokeStyle = e; ligne(q, a, b, d); } q.strokeStyle = "rgba(255,244,226,.38)"; q.lineWidth = 1.1; ligne(q, l * 0.06, l * 0.3, -w / 2);
      }, turn);
    };
    for (const [c, y, h] of [["nuit", 0, 9], ["violet", 32, 14], ["rose", 78, 17], ["orange", 126, 17], ["or", 166, 10]]) for (let i = 0; i < 8; i++) coup((i + R() * 0.6) * 32, y + ((i * 3) % 4 / 1.5 - 1) * h, 54 + R() * 44, 11 + R() * 5, C[c], (R() - 0.5) * 0.16);
    coup(70, 62, 60, 7, C.violet, 0.05); coup(196, 50, 54, 7, C.rose, -0.06); coup(120, 104, 70, 6, C.or, 0.04); coup(18, 112, 56, 6, C.rose, -0.05); coup(226, 92, 48, 5, C.or, 0.03);
    disc(g, 150, 188, 40, radial(g, 150, 188, 40, [[0.6, "rgba(255,246,190,.85)"], [1, "rgba(255,232,150,0)"]])); g.save(); g.beginPath(); g.arc(150, 188, 29, 0, TAU); g.clip(); g.fillStyle = "#fff6cc"; g.fillRect(118, 156, 64, 40); for (const [y, c] of [[166, "#fffdf0"], [174, "#fff0ac"], [182, "#fffbe0"], [189, "#ffe48c"]]) { trait(g, [[116, y + 3], [184, y - 3]], 5, c); trait(g, [[120 + R() * 20, y + 5], [184, y]], 1, "rgba(240,160,40,.5)"); } g.restore();
    for (let i = 0; i < 9; i++) coup(i * 29 + R() * 10, 196 + (i % 3) * 11, 60 + R() * 36, 10 + R() * 4, i % 4 === 2 ? "#4a3aa8" : C.nuit, (R() - 0.5) * 0.06); for (let i = 0; i < 8; i++) coup((i * 32 + R() * 14), 232 + (i % 3) * 9, 60 + R() * 30, 11 + R() * 4, i % 3 === 1 ? "#4a3aa8" : C.nuit, (R() - 0.5) * 0.08);
    for (const [x, y, l, w, c] of [[150, 195, 58, 4.5, C.or], [146, 204, 40, 4, C.orange], [156, 213, 46, 4, C.or], [149, 223, 26, 3.5, C.rose], [40, 208, 34, 3.5, C.rose], [232, 219, 36, 3.5, C.violet], [84, 228, 40, 3.5, C.turquoise]]) coup(x, y, l, w, c);
    for (const [x, y, l, c] of [[34, 82, 26, C.rose], [92, 44, 22, C.violet], [206, 138, 24, C.orange], [240, 40, 18, C.violet], [112, 142, 20, C.orange]]) at(g, x, y, l + 8, q => { q.lineCap = "round"; q.strokeStyle = "rgba(43,20,84,.35)"; q.lineWidth = 3.4; q.beginPath(); q.moveTo(1.2, 0); q.lineTo(1.2, l); q.stroke(); q.strokeStyle = c; q.lineWidth = 3; q.beginPath(); q.moveTo(0, 0); q.lineTo(0, l); q.stroke(); disc(q, 0, l, 2.7, c); disc(q, -0.8, l - 0.6, 0.9, "rgba(255,255,255,.8)"); });
    for (const [x, y, r, t] of [[48, 20, 6.4, 0.55], [190, 66, 5.8, -2.5], [22, 146, 5.4, 0.9]]) { // peinture jetée : une flaque et ses gouttes, toutes du même côté
      const T = [[0, 0, r, r * 0.86, 0], [r * 0.7, r * 0.42, r * 0.62, r * 0.5, 0.5], [r * 0.5, -r * 0.55, r * 0.55, r * 0.44, -0.5], [-r * 0.6, r * 0.45, r * 0.5, r * 0.5, 0], [r * 1.5, -r * 0.05, r * 0.7, r * 0.2, 0]];
      for (let i = 0; i < 9; i++) { const d = r * (1.9 + 3 * R()), a = (R() - 0.5) * 0.9, k = r * (0.44 - 0.055 * d / r) * (0.6 + 0.7 * R()); T.push([cos(a) * d, sin(a) * d, max(1, k * 1.45), max(0.9, k), a]); }
      at(g, x, y, r * 6, q => { for (const [c, d] of [["rgba(20,24,84,.45)", 1.5], [C.turquoise, 0]]) { q.fillStyle = c; for (const [u, v, a, b, e] of T) { q.beginPath(); q.ellipse(u + d * sin(t), v + d * cos(t), a, b, e, 0, TAU); q.fill(); } } q.strokeStyle = "rgba(200,255,242,.75)"; q.lineWidth = 1.2; q.lineCap = "round"; q.beginPath(); q.arc(0, 0, r * 0.58, 3.4 - t, 4.7 - t); q.stroke(); }, t);
    }
  },
  s1_chapiteau(g, R) { // toile de cirque : rayures, lambrequin festonné, guirlande dont la lumière court. Tout, sauf les ampoules, se répète tous les 64 points : l'image saute d'autant et seule la lumière bouge
    for (let i = 0; i < 8; i++) { const q = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0), [a, b, c] = i & 1 ? ["#fff0d8", "#f6dcb8", "#c79a80"] : ["#f83674", "#de1f60", "#931043"]; q.addColorStop(0, c); q.addColorStop(0.3, a); q.addColorStop(0.65, b); q.addColorStop(1, c); g.fillStyle = q; g.fillRect(i * 32, 0, 32, S); }
    const F = [1, 0.45, 0, 0];
    for (const y of [-8, 120, 248]) {
      const feston = (d, r) => { g.beginPath(); g.moveTo(-2, y + 14); for (let i = 0; i < 8; i++) { g.lineTo(i * 32 + 16 - r, y + 20 + d); g.arc(i * 32 + 16, y + 21 + d, r, PI, 0, true); } g.lineTo(S + 2, y + 14); g.closePath(); };
      g.fillStyle = "rgba(90,14,46,.36)"; feston(5, 16); g.fill(); g.fillStyle = "#7a1f3a"; feston(1.5, 16); g.fill(); g.fillStyle = chute(g, y + 14, y + 36, [[0, "#a8620e"], [0.35, "#e59f24"], [0.75, "#f9bd3c"], [1, "#d88f1e"]]); feston(-0.5, 12.6); g.fill();
      for (let i = 0; i <= 8; i++) { disc(g, i * 32, y + 25, 3.6, "#7a1f3a"); disc(g, i * 32, y + 24.4, 2.5, "#fff1de"); g.save(); g.translate(i * 32 + 16, y + 25); star(g, 5.5, "#7a1f3a"); g.restore(); }
      g.fillStyle = chute(g, y, y + 19, [[0, "#5a1230"], [0.4, "#7a1f3a"], [1, "#4c0e28"]]); g.fillRect(0, y, S, 19); g.fillStyle = "#ffd873"; g.fillRect(0, y, S, 2); g.fillRect(0, y + 17.5, S, 2.2);
      for (let i = -1; i <= 12; i++) { const l = F[(i + 12) % 4]; const x = (i + 0.5) * S / 12; if (l) { g.fillStyle = radial(g, x, y + 9.7, 17, [[0, `rgba(255,220,130,${0.95 * l})`], [0.4, `rgba(255,180,80,${0.5 * l})`], [1, "rgba(255,170,80,0)"]]); g.fillRect(x - 17, y - 8, 34, 35); }
        disc(g, x, y + 9.7, 5.8, l ? "#ffc65a" : "#8a4a24"); disc(g, x, y + 9.7, 4.4, l > 0.9 ? "#fffbe8" : l ? "#ffd98a" : "#b06a34"); disc(g, x - 1.5, y + 8, 1.3, l ? "#fffdf4" : "#e8b98a"); }
    }
  },
  s1_baudruche(g, R) { // ballons à sculpter : des boudins de latex pincés bout à bout, serrés en biais, quelques nœuds
    const C = [["#f2247c", "#8a0a48"], ["#06a89a", "#02504b"], ["#fbab00", "#a85400"], ["#7446e4", "#351b86"]].map(c => c.map(rgb)), fond = rgb("#2c1238"), D = [0, 0.38, 0.8, 0.22];
    field(g, (x, y) => {
      const a = (8 * x + 4 * y) / S, i = floor(a), u = (a - i) * 2 - 1, b = (2 * x - 4 * y) / S + D[i & 3], w = (b - floor(b)) * 2 - 1, W = abs(w), r = W < 0.45 ? 1 : 0.2 + 0.8 * sqrt(max(0, 1 - ((W - 0.45) / 0.53) ** 2)), t = u / r, T = abs(t);
      if (T > 1) return fond; const [c, o] = C[i & 3], h = sqrt(1 - t * t), pli = W > 0.72 ? (W - 0.72) * 2.2 * (0.5 + 0.5 * sin(t * 11)) : 0;
      let q = mix(o, c, clamp(h * 1.25 - 0.18 - pli)); q = mix(q, BLANC, 0.16 * step(0.35, 1, t) * h * (1 - W));
      return mix(fond, mix(q, BLANC, max(0.96 * step(0.05, 0.5, 1 - ((t + 0.42) / 0.17) ** 2 - ((w + 0.1) / 0.6) ** 4), 0.8 * step(0.1, 0.6, 1 - ((t + 0.4) / 0.17) ** 2 - ((w - 0.66) / 0.09) ** 2), 0.42 * step(0, 0.7, 1 - ((t - 0.6) / 0.14) ** 2 - ((w + 0.1) / 0.5) ** 4))), clamp((1 - T) * r * 11 + 0.15));
    });
    for (const [i, n] of [[1, 0], [6, 1], [3, -1], [4, 2]]) { const a = (i + 0.5) * S, b = (n - D[i & 3]) * S, y = (a - 4 * b) / 20, x = (a - 4 * y) / 8, [c, o] = C[i & 3].map(css);
      at(g, x, y, 14, q => { q.rotate(0.46); q.scale(1.15, 1.15); q.fillStyle = "rgba(30,8,40,.55)"; q.beginPath(); q.ellipse(0.6, 5, 8, 7, 0, 0, TAU); q.fill(); q.fillStyle = o; q.beginPath(); q.moveTo(-2.4, -3); q.quadraticCurveTo(-2, 4, -7, 8); q.lineTo(7, 8); q.quadraticCurveTo(2, 4, 2.4, -3); q.fill(); for (const x of [-2.4, 0, 2.4]) trait(q, [[x * 0.4, 0], [x, 7]], 0.8, c); q.fillStyle = c; q.beginPath(); q.ellipse(0, 8.4, 7.4, 2.7, 0, 0, TAU); q.fill(); q.fillStyle = o; q.beginPath(); q.ellipse(0, 8.6, 4.6, 1.2, 0, 0, TAU); q.fill(); trait(q, [[-5, 7], [-2.5, 6.5]], 1, "#fff"); q.fillStyle = c; q.beginPath(); q.ellipse(0, -0.5, 4.6, 2.3, -0.15, 0, TAU); q.fill(); q.strokeStyle = o; q.lineWidth = 0.9; q.stroke(); trait(q, [[-2.6, -1.4], [0, -1.7]], 1, "#fff"); }); }
  },
  s1_cartonplein(g, R) { // colis : kraft cannelé, ruban adhésif en croix, pictogrammes à l'encre, une cible déjà touchée
    const G = grain(R, 4096), kraft = rgb("#b98548"), clair = rgb("#cc9c5e"), creux = rgb("#8c5e32"), encre = "#2a1c16", rouge = "#d81f35";
    const cannelure = Array.from({ length: S }, (_, y) => 0.55 * (0.5 + 0.5 * sin(y / S * TAU * 42)) ** 3), sombre = [150, 108, 64], pale = [226, 192, 140];
    field(g, (x, y) => { const n = G[(y * 64 + (x >> 2)) & 4095]; if (n > 0.992) return sombre; if (n < 0.006) return pale; const c = mix(mix(kraft, clair, swirl(x, y, 1, 1)), creux, cannelure[y]), k = 0.93 + n * 0.12; c[0] *= k; c[1] *= k; c[2] *= k; return c; });
    const ambre = [[0, "#4e2a0e"], [0.07, "#7c4a1c"], [0.93, "#86521f"], [1, "#5a3212"]], scotch = (x, y, w, h) => {
      const l = w > h, q = l ? chute(g, y, y + h, ambre) : g.createLinearGradient(x, 0, x + w, 0); if (!l) ambre.forEach(([t, c]) => q.addColorStop(t, c));
      g.fillStyle = "rgba(60,32,12,.4)"; g.fillRect(x + (l ? 0 : 2.5), y + (l ? 2.5 : 0), w, h); g.fillStyle = q; g.fillRect(x, y, w, h);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.lineCap = "round"; for (let i = 0; i < 7; i++) { const p = (i + R()) * S / 7, a = 6 + R() * 16; trait(g, l ? [[p, y - 2], [p + a, y + h + 2]] : [[x - 2, p], [x + w + 2, p + a]], 1.2 + R() * 1.6, i & 1 ? "rgba(255,222,170,.3)" : "rgba(50,24,6,.3)"); } g.restore();
      g.fillStyle = "rgba(255,226,176,.3)"; l ? g.fillRect(x, y + h * 0.16, w, 5) : g.fillRect(x + w * 0.16, y, 5, h); g.fillStyle = "rgba(255,240,210,.55)"; l ? g.fillRect(x, y + h * 0.2, w, 1.4) : g.fillRect(x + w * 0.2, y, 1.4, h);
    };
    scotch(0, 144, S, 32); scotch(4, 0, 32, S);
    const pose = (x, y, fn, turn = 0) => at(g, x, y, 34, q => { q.lineCap = q.lineJoin = "round"; q.strokeStyle = q.fillStyle = encre; q.lineWidth = 4; fn(q); }, turn);
    const fleches = q => { for (const x of [-12, 12]) { q.beginPath(); q.moveTo(x, -21); q.lineTo(x + 10, -8); q.lineTo(x + 4, -8); q.lineTo(x + 4, 12); q.lineTo(x - 4, 12); q.lineTo(x - 4, -8); q.lineTo(x - 10, -8); q.closePath(); q.fill(); } q.fillRect(-22, 16, 44, 4.5); };
    const verre = q => { q.beginPath(); q.moveTo(-13, -21); q.lineTo(13, -21); q.quadraticCurveTo(13, 0, 3, 3); q.lineTo(3, 14); q.lineTo(11, 20); q.lineTo(-11, 20); q.lineTo(-3, 14); q.lineTo(-3, 3); q.quadraticCurveTo(-13, 0, -13, -21); q.fill(); trait(q, [[5, -23], [0, -14], [5, -10], [1, -3]], 2.4, css(clair)); };
    const parapluie = q => { q.beginPath(); q.moveTo(-22, 0); q.bezierCurveTo(-20, -26, 20, -26, 22, 0); for (let i = 2; i >= -1; i--) q.quadraticCurveTo(i * 11 - 5.5, -7, i * 11 - 11, 0); q.fill(); q.beginPath(); q.moveTo(0, -22); q.lineTo(0, 15); q.arc(-5, 15, 5, 0, PI * 0.9); q.stroke(); for (const [x, y] of [[-14, -23], [15, -22], [21, -13]]) trait(q, [[x, y], [x - 1.5, y - 5]], 2.6, encre); };
    const cible = q => { for (const [r, w] of [[25, 4], [16.5, 3.6], [8.5, 3.4]]) { q.strokeStyle = rouge; q.lineWidth = w; q.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 1.04; q.lineTo(cos(a) * (r + 0.7 * sin(a * 2 + r)), sin(a) * (r + 0.6 * cos(a * 3 + r))); } q.stroke(); } for (const [x, y] of [[2, -2], [15, 9], [-13, 12]]) { q.save(); q.translate(x, y); star(q, 6.8, "#f4dcb0", 7, 0.62); q.restore(); disc(q, x, y, 3.4, "#1c100c"); } };
    const tampon = q => { q.globalAlpha = 0.9; round(q, 0, 0, 23, 3.6, rouge); round(q, 0, 0, 17.5, 1.6, rouge); star(q, 14, rouge); q.globalAlpha = 1; for (let i = 0; i < 26; i++) disc(q, G[i] * 46 - 23, G[i + 40] * 46 - 23, 0.8 + G[i + 80], "rgba(204,158,98,.75)"); };
    const dechirure = q => { q.save(); q.beginPath(); const P = [[-25, -6], [-17, -15], [-8, -11], [2, -18], [11, -12], [24, -14], [20, -3], [26, 5], [15, 9], [10, 17], [-1, 12], [-10, 17], [-16, 9], [-26, 8]]; P.forEach(p => q.lineTo(p[0], p[1])); q.closePath(); q.fillStyle = "#5e3c1e"; q.fill(); q.lineWidth = 5; q.strokeStyle = "#ecca92"; q.stroke(); q.clip(); for (let x = -27; x < 28; x += 6) { q.fillStyle = "#c8975a"; q.fillRect(x, -20, 3, 40); q.fillStyle = "#e6bd80"; q.fillRect(x, -20, 1.2, 40); } q.restore(); };
    pose(72, 29, fleches); pose(142, 31, cible, 0.1); pose(212, 29, parapluie); pose(74, 108, dechirure, -0.1); pose(143, 110, verre); pose(213, 108, tampon, -0.3); pose(82, 214, verre, 0.06); pose(148, 212, tampon, 0.35); pose(214, 214, fleches);
  },
};

/** Motifs vivants : s1_x: { scroll: [0.012, -0.11], beat: [1.6, 0.16, 0.24] } Garde la forme « deux espaces, s1_x: { ». */
export const VIVANTS = {
  s1_seizepas: { scroll: [-0.5, 0], pixel: 8, beat: [PI * 4, 0.2, 0.42] },
  s1_couchant: { scroll: [0, 0.02], beat: [0.8, 0.1, 0.22] },
  s1_chapiteau: { scroll: [-0.75, 0], pixel: 4, beat: [PI * 1.5, 0.1, 0.3] },
  s1_baudruche: { beat: [1.1, 0.05, 0.2] },
};

/** Matières : s1_x: ["atelier", ["#ffffff"], rugosité, métal] ou ["atelier", ["#ffffff"], rugosité, métal, "#ffffff", lueur]. Garde la forme « s1_x: ["atelier" ». */
export const MATIERES = {
  s1_seizepas: ["atelier", ["#ffffff"], 0.55, 0.05, "#ffffff", 0.3],
  s1_lutherie: ["atelier", ["#ffffff"], 0.14, 0.1],
  s1_couchant: ["atelier", ["#ffffff"], 0.45, 0.02, "#ffffff", 0.16],
  s1_chapiteau: ["atelier", ["#ffffff"], 0.7, 0, "#ffd98a", 0.2],
  s1_baudruche: ["atelier", ["#ffffff"], 0.12, 0.05, "#ffffff", 0.13],
  s1_cartonplein: ["atelier", ["#ffffff"], 0.95, 0],
};
