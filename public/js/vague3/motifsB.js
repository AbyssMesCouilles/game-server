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
    const G = grain(R, 4096), C = ["#ff5f9a", "#ff9a3d", "#ffe27a", "#3fd8d0"].map(rgb), E = ["#76183f", "#83390f", "#94690a", "#0d615f"].map(rgb), nuit = rgb("#15131f"), P = 32, L = [1, 0, 0, 0, 0, 0, 0.12, 0.42];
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
  s1_lutherie(g, R) { // violon verni : érable ondé, filets, ouïes, chevalet, cordes, cordier et touche d'ébène. Tout l'instrument tient entre y = 0 et y = 72, la hauteur du flanc d'un fusil
    const G = grain(R, 4096), A = ["#3f0f08", "#6a1c0a", "#9a380e", "#d67c26", "#ffc65e"].map(rgb), acajou = rgb("#5e1d0d"), brun = rgb("#2c0f0c"), noir = rgb("#160908"), ivoire = rgb("#f3dcae"), bois = Array.from({ length: 256 }, (_, i) => ramp(A, i / 255)), M = 36.5, calme = Array.from({ length: S }, (_, x) => 0.3 + 0.7 * step(22, 50, abs(x - 66)));
    // deux panneaux : le filet du haut borde le flanc (y = -18), l'autre suit le milieu du dessus de l'arme (y = 97). Couleur et épaisseur du vernis : une fois par ligne
    const L = Array.from({ length: S }, (_, y) => { const e = min(abs(y - 97), abs(y - 238), y + 18), m = y < 97 || y > 238 ? M : 167.5; return [e < 7 ? mix(brun, acajou, e / 12) : e < 9.5 || e > 12 && e < 15 ? noir : e < 13 ? ivoire : mix(brun, acajou, step(12, 34, e)), e < 15 ? 0 : 1 - 0.9 * (1 - step(12, 54, e)), abs(y - m), m > 99 ? 1.7 : 0]; });
    field(g, (x, y) => {
      const [bord, voile, q, b] = L[y]; if (!voile) return bord; const u = x / S * TAU, v = y / S * TAU;
      const o = 0.5 + 0.5 * sin(u * 17 + q * 0.07 + 1.3 * sin(u * 2 + v + b) + 0.7 * sin(u * 5 - v * 2)), a = (0.55 + 0.45 * sin(u * 3 + v * 2 + b)) * (b ? 1 : calme[x]);
      const fil = G[(y * 53) & 4095] * 0.1 + G[((y * 64) + (x >> 3)) & 4095] * 0.08;
      return mix(bord, bois[clamp((0.14 + 0.72 * o * o * o * a + fil) * 255, 0, 255) | 0], voile);
    });
    const ouie = (m, q) => {
      q.scale(m * 0.9, 0.9); for (const [d, c] of [[1.2, "rgba(226,140,62,.7)"], [0, "#0e0606"]]) {
        for (let i = 0; i <= 60; i++) { const t = i / 30 - 1, s = abs(t), x = t < 0 ? 1 : -1; disc(q, x * (12 * step(0.55, 1, s) - 3 * s * (1 - s) * 2) + d, t * 27 - (t < 0 ? -1 : 1) * 7 * step(0.74, 1, s) + d, 3.5 - 2.2 * step(0.2, 0.85, s), c); }
        disc(q, 10.5 + d, -19 + d, 4.2, c); disc(q, -10.5 + d, 19 + d, 4.2, c); q.fillStyle = c; q.fillRect(-6 + d, -0.9 + d, 12, 1.8);
      }
    };
    at(g, 66, M - 21, 40, q => ouie(1, q), PI / 2); at(g, 66, M + 21, 40, q => ouie(-1, q), PI / 2);
    const plaque = (P, c) => { g.fillStyle = c; g.beginPath(); P.forEach(([x, y]) => g.lineTo(x, M + y)); g.closePath(); g.fill(); }, ebene = chute(g, M - 13, M + 13, [[0, "#1a1013"], [0.22, "#4a363c"], [0.4, "#24171b"], [1, "#0c0608"]]);
    for (const [d, c] of [[2.4, "rgba(24,6,3,.6)"], [0, ebene]]) { plaque([[112, d - 12.5], [238, d - 10.5], [238, d + 10.5], [112, d + 12.5]], c); plaque([[3, d - 4], [10, d - 6], [34, d - 11], [37, d - 8], [37, d + 8], [34, d + 11], [10, d + 6], [3, d + 4]], c); }
    g.fillStyle = "#f6e2b6"; g.fillRect(236, M - 10.5, 3, 21);
    // chevalet posé à plat : deux pieds écartés à gauche, taille pincée, épaules, couronne arrondie sous les cordes
    const chevalet = q => { q.beginPath(); q.moveTo(0, -7.4); q.lineTo(0, -15); q.lineTo(3.4, -15); q.bezierCurveTo(6, -11, 8, -6.6, 10, -5.6); q.bezierCurveTo(12, -5.6, 12, -12.6, 15.4, -12.6); q.quadraticCurveTo(18.6, -12, 19.6, -9); q.quadraticCurveTo(22.6, 0, 19.6, 9); q.quadraticCurveTo(18.6, 12, 15.4, 12.6); q.bezierCurveTo(12, 12.6, 12, 5.6, 10, 5.6); q.bezierCurveTo(8, 6.6, 6, 11, 3.4, 15); q.lineTo(0, 15); q.lineTo(0, 7.4); q.quadraticCurveTo(6.4, 5, 6.4, 0); q.quadraticCurveTo(6.4, -5, 0, -7.4); q.closePath(); };
    g.save(); g.translate(56, M); g.lineJoin = "round"; g.save(); g.translate(1.8, 2.4); g.fillStyle = "rgba(16,4,2,.62)"; chevalet(g); g.fill(); g.restore(); const q = g.createLinearGradient(0, 0, 21, 0); [[0, "#b9793a"], [0.4, "#dda55c"], [0.75, "#f0cc8a"], [1, "#ffe9b8"]].forEach(([t, c]) => q.addColorStop(t, c)); chevalet(g); g.strokeStyle = "#2c0e06"; g.lineWidth = 2.2; g.stroke(); g.fillStyle = q; g.fill(); g.restore();
    for (let i = 0; i < 4; i++) { const y = M - 8.3 + i * 5; g.fillStyle = "rgba(20,5,2,.55)"; g.fillRect(33, y + 1.6, 79, 1.2); g.fillStyle = i ? "#f2ece2" : "#ffcf70"; g.fillRect(33, y, 204, 1.5); disc(g, 32, y + 0.8, 1.9, "#e2b04e"); disc(g, 31.5, y + 0.3, 0.7, "#fff6dc"); }
    for (const x of [64, 192]) at(g, x, 167.5, 16, q => { disc(q, 1.5, 2.5, 12, "rgba(24,6,3,.6)"); disc(q, 0, 0, 11.5, radial(q, 0, 0, 12, [[0, "#6a5560"], [0.5, "#241820"], [1, "#0f080c"]], -4, -4)); round(q, 0, 0, 6, 1.6, "#e2b04e"); disc(q, 0, 0, 3, "#fff6e6"); });
  },
  s1_couchant(g, R) { // gouache : le ciel du soir à gros coups de brosse, surtout chaud. La nuit (la mer) ne prend que 40 points sur 256, et le soleil s'y reflète
    const G = grain(R, 4096), C = { nuit: "#231d64", violet: "#6328b4", rose: "#e0165a", orange: "#f04e06", or: "#f6920e", turquoise: "#0aa89c" }, nuit = rgb(C.nuit), Z = [C.violet, C.rose, C.orange, C.or].map(rgb), H = 216;
    field(g, (x, y) => y > H ? nuit : ramp(Z, (y + G[(y * 64 + (x >> 4)) & 4095] * 14 - 16) / 162));
    const coup = (x, y, l, w, c, turn = 0) => {
      const n = Math.round(w / 1.5), v = (R() - 0.5) * 9, k = R(), col = k > 0.5 ? mix(rgb(c), BLANC, (k - 0.5) * 0.22) : mix(rgb(c), nuit, (0.5 - k) * 0.24), ligne = (q, a, b, d) => { q.beginPath(); q.moveTo(-l / 2 + a, d); q.quadraticCurveTo(0, d + v, l / 2 - b, d); q.stroke(); };
      const B = Array.from({ length: n }, (_, i) => { const t = R(), d = i / (n - 1) * 2 - 1; return [l * (0.02 + 0.1 * R() + 0.05 * d * d), l * (0.02 + 0.3 * R() * R() + 0.05 * d * d), d * w / 2, css(t > 0.5 ? mix(col, BLANC, (t - 0.5) * 0.22) : mix(col, nuit, (0.5 - t) * 0.24))]; });
      at(g, x, y, l / 2 + w, q => {
        q.lineCap = "round"; q.strokeStyle = "rgba(70,16,84,.32)"; q.lineWidth = 2.6; ligne(q, l * 0.08, l * 0.12, w / 2 + 1.6);
        q.lineWidth = 2.3; for (const [a, b, d, e] of B) { q.strokeStyle = e; ligne(q, a, b, d); } q.strokeStyle = "rgba(255,240,214,.36)"; q.lineWidth = 1.1; ligne(q, l * 0.06, l * 0.3, -w / 2);
      }, turn); return css(col);
    };
    for (const [c, y, h] of [["violet", 10, 9], ["rose", 56, 20], ["orange", 116, 20], ["or", 172, 20]]) for (let i = 0; i < 8; i++) coup((i + R() * 0.6) * 32, y + ((i * 3) % 4 / 1.5 - 1) * h, 54 + R() * 44, 11 + R() * 5, C[c], (R() - 0.5) * 0.16);
    coup(66, 24, 70, 8, C.rose, 0.05); coup(196, 12, 78, 8, C.rose, -0.05); coup(128, 2, 56, 6, C.orange, 0.04); coup(120, 88, 70, 7, C.or, 0.04); coup(18, 100, 56, 6, C.rose, -0.05); coup(226, 80, 48, 6, C.or, 0.03);
    // le soleil : cœur jaune, bord orange franc, coups de brosse à l'intérieur
    const X = 150; disc(g, X, H, 46, radial(g, X, H, 46, [[0.62, "rgba(255,96,14,.9)"], [0.8, "rgba(255,120,20,.55)"], [1, "rgba(255,140,30,0)"]])); disc(g, X, H, 33, "#ff5a0a"); g.save(); g.beginPath(); g.arc(X, H, 28.5, 0, TAU); g.clip(); g.fillStyle = "#ffdc50"; g.fillRect(X - 32, H - 32, 64, 40);
    for (const [y, c] of [[-26, "#ffc62e"], [-19, "#ffe066"], [-12, "#ffe98a"], [-5, "#ffdb52"]]) { trait(g, [[X - 34, H + y + 3], [X + 34, H + y - 3]], 6, c); trait(g, [[X - 26 + R() * 20, H + y + 4], [X + 34, H + y - 1]], 1, "rgba(244,130,10,.6)"); } g.restore();
    // la mer du soir, puis les reflets chauds, larges sous le soleil et semés partout ailleurs
    for (let i = 0; i < 18; i++) coup(i * 29 + R() * 10, H + 5 + (i % 3) * 11, 58 + R() * 36, 10 + R() * 3, i % 4 === 2 ? "#4c2a9c" : C.nuit, (R() - 0.5) * 0.06);
    for (const [x, y, l, w, c] of [[X, 5, 66, 6, C.or], [X - 5, 14, 54, 6, C.orange], [X + 6, 23, 58, 5.5, C.or], [X - 2, 32, 40, 5.5, C.rose], [X + 4, 40, 50, 5, C.orange], [30, 8, 58, 5.5, C.orange], [70, 20, 46, 5.5, C.rose], [10, 27, 52, 5, C.or], [232, 17, 44, 5.5, C.rose], [216, 34, 50, 5, C.orange], [66, 38, 52, 5, C.or]]) coup(x, H + y, l, w, c);
    // trois coulures : elles naissent, larges, sous un coup de brosse de la même teinte, s'affinent, et finissent en goutte allongée
    for (const [x, y, l, w, c] of [[42, 66, 34, 9, C.rose], [214, 120, 24, 8, C.orange], [96, 26, 12, 7, C.violet]]) {
      const e = coup(x + 6, y, 62, 13, c, 0.02), goutte = q => { q.beginPath(); q.moveTo(-w, 0); q.bezierCurveTo(-w * 0.35, 1, -2.2, l * 0.2, -1.5, l * 0.6); q.bezierCurveTo(-1.5, l * 0.78, -3.3, l * 0.86, -3.3, l); q.bezierCurveTo(-3.3, l + 5, 3.3, l + 5, 3.3, l); q.bezierCurveTo(3.3, l * 0.86, 1.5, l * 0.78, 1.5, l * 0.6); q.bezierCurveTo(2.2, l * 0.2, w * 0.35, 1, w, 0); q.closePath(); q.fill(); };
      at(g, x, y + 4, l + 12, q => { q.save(); q.beginPath(); q.rect(-14, 4, 30, l + 12); q.clip(); q.translate(1.8, 0.8); q.fillStyle = "rgba(60,12,70,.42)"; goutte(q); q.restore(); q.fillStyle = e; goutte(q); q.lineCap = "round"; trait(q, [[-1.7, l - 2], [-1.7, l + 1]], 1.2, "rgba(255,255,255,.75)"); });
    }
    // peinture jetée : une flaque au bord irrégulier, six gouttes de tailles variées tout autour
    for (const [x, y, r, p] of [[190, 40, 8, 0.4], [104, 140, 9, 2], [22, 182, 7.5, 4.1]]) {
      const T = [2.9, 1.3, 2.2, 0.9, 3.3, 1.7].map((k, i) => { const a = p + i * TAU / 6 + (R() - 0.5) * 0.7, d = r * (1.55 + 0.9 * R()) + k; return [cos(a) * d, sin(a) * d, k, a]; }), tache = q => { q.beginPath(); for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU, k = r * (0.86 + 0.13 * sin(a * 3 + p) + 0.12 * sin(a * 5 - p * 2) + 0.1 * sin(a * 8 + p * 3)); q.lineTo(cos(a) * k * 1.12, sin(a) * k * 0.9); } q.fill(); for (const [u, v, k, a] of T) { q.beginPath(); q.ellipse(u, v, k * 1.25, k * 0.9, a, 0, TAU); q.fill(); } };
      at(g, x, y, r * 4, q => { q.save(); q.translate(1, 1.6); q.fillStyle = "rgba(60,12,70,.45)"; tache(q); q.restore(); q.fillStyle = C.turquoise; tache(q); q.lineCap = "round"; trait(q, [[-r * 0.45, -r * 0.3], [-r * 0.1, -r * 0.48], [r * 0.2, -r * 0.44]], 1.5, "rgba(214,255,246,.85)"); });
    }
  },
  s1_chapiteau(g, R) { // toile de cirque : rayures, lambrequin festonné, guirlande dont la lumière court. Tout, sauf les ampoules, se répète tous les 64 points : l'image saute d'autant et seule la lumière bouge. Une rayure est centrée sur x = 0 : le flanc et le dessus se raccordent des deux côtés
    for (let i = 0; i < 9; i++) { const x = i * 32 - 16, q = g.createLinearGradient(x, 0, x + 32, 0), [a, b, c] = i & 1 ? ["#ffe9c4", "#f8d49c", "#c08a62"] : ["#ea2064", "#cc1452", "#840a3a"]; [[0, c], [0.24, b], [0.5, a], [0.76, b], [1, c]].forEach(([t, k]) => q.addColorStop(t, k)); g.fillStyle = q; g.fillRect(x, 0, 32, S); }
    const F = [1, 0.45, 0, 0];
    for (const y of [-8, 120, 248]) {
      const feston = (d, r) => { g.beginPath(); g.moveTo(-18, y + 14); for (let i = 0; i < 9; i++) { g.lineTo(i * 32 - r, y + 20 + d); g.arc(i * 32, y + 21 + d, r, PI, 0, true); } g.lineTo(S + 18, y + 14); g.closePath(); };
      g.fillStyle = "rgba(90,14,46,.36)"; feston(5, 16); g.fill(); g.fillStyle = "#7a1f3a"; feston(1.5, 16); g.fill(); g.fillStyle = chute(g, y + 14, y + 36, [[0, "#a8620e"], [0.35, "#e59f24"], [0.75, "#f9bd3c"], [1, "#d88f1e"]]); feston(-0.5, 12.6); g.fill();
      for (let i = 0; i <= 8; i++) { disc(g, i * 32 + 16, y + 25, 3.6, "#7a1f3a"); disc(g, i * 32 + 16, y + 24.4, 2.5, "#ffe9c4"); g.save(); g.translate(i * 32, y + 25); star(g, 5.5, "#7a1f3a"); g.restore(); }
      g.fillStyle = chute(g, y, y + 19, [[0, "#5a1230"], [0.4, "#7a1f3a"], [1, "#4c0e28"]]); g.fillRect(0, y, S, 19); g.fillStyle = "#ffd873"; g.fillRect(0, y, S, 2); g.fillRect(0, y + 17.5, S, 2.2);
      for (let i = -1; i <= 12; i++) { const l = F[(i + 12) % 4]; const x = (i + 0.5) * S / 12; if (l) { g.fillStyle = radial(g, x, y + 9.7, 17, [[0, `rgba(255,220,130,${0.95 * l})`], [0.4, `rgba(255,180,80,${0.5 * l})`], [1, "rgba(255,170,80,0)"]]); g.fillRect(x - 17, y - 8, 34, 35); }
        disc(g, x, y + 9.7, 5.8, l ? "#ffc65a" : "#8a4a24"); disc(g, x, y + 9.7, 4.4, l > 0.9 ? "#fffbe8" : l ? "#ffd98a" : "#b06a34"); disc(g, x - 1.5, y + 8, 1.3, l ? "#fffdf4" : "#e8b98a"); }
    }
  },
  s1_baudruche(g, R) { // ballons à sculpter : quatre gros boudins par image, un par couleur, pincés bout à bout, serrés en biais, et deux nœuds bien noués
    const C = [["#d6065a", "#660332"], ["#008a7e", "#013a36"], ["#f59000", "#8c3b00"], ["#5423c6", "#1f0c60"]].map(c => c.map(rgb)), fond = rgb("#1d0a2a"), D = [0.05, 0.78, 0.25, 0.55];
    field(g, (x, y) => {
      const a = 4 * (x + y) / S, i = floor(a), u = (a - i) * 2 - 1, b = 2 * (x - y) / S + D[i & 3], w = (b - floor(b)) * 2 - 1, W = abs(w), r = W < 0.5 ? 0.9 : 0.12 + 0.78 * sqrt(max(0, 1 - ((W - 0.5) / 0.49) ** 2)), t = u / r, T = abs(t);
      if (T > 1) return fond; const [c, o] = C[i & 3], h = sqrt(1 - t * t), pli = W > 0.78 ? (W - 0.78) * 2.6 * (0.5 + 0.5 * sin(t * 10)) : 0;
      let q = mix(o, c, clamp(h * 1.3 - 0.16 - pli - 0.22 * step(0.1, 1, t))); if (t < 0) q = mix(q, BLANC, 0.1 * step(0, 0.5, -t) * h * (1 - W));
      return mix(fond, mix(q, BLANC, max(0.96 * step(0.05, 0.55, 1 - ((t + 0.44) / 0.115) ** 2 - ((w + 0.08) / 0.52) ** 4), 0.9 * step(0.1, 0.6, 1 - ((t + 0.42) / 0.12) ** 2 - ((w - 0.6) / 0.06) ** 2), 0.16 * step(0, 0.7, 1 - ((t - 0.66) / 0.1) ** 2 - ((w + 0.1) / 0.44) ** 4))), clamp((1 - T) * r * 18 + 0.15));
    });
    // un nœud naît du pincement : col court et étroit, collerette de latex au bord ondulé, couchée dans le prolongement de son boudin
    for (const [i, n] of [[1, 1], [6, 1]]) { const s = (i + 0.5) * 64, d = (n - D[i & 3]) * 128, [c, o] = C[i & 3], bord = css(o), clair = css(mix(c, BLANC, 0.44));
      at(g, (s + d) / 2, (s - d) / 2, 24, q => {
        // le bord ondulé : trois vagues inégales
        const V = [[-5.6, 16.4, -2.6, 14.4], [0.6, 18.8, 3.2, 14.6], [6.4, 16.2, 7.9, 11]], vague = () => V.forEach(v => q.quadraticCurveTo(...v));
        const forme = () => { q.beginPath(); q.moveTo(-1, -1); q.bezierCurveTo(-1.3, 5, -2.6, 7.4, -7.8, 11.6); vague(); q.bezierCurveTo(2.8, 7.2, 1.3, 5, 1, -1); q.closePath(); };
        q.lineJoin = q.lineCap = "round"; q.save(); q.shadowColor = "rgba(20,4,30,.8)"; q.shadowBlur = 5; q.shadowOffsetX = 1; q.shadowOffsetY = 2; q.fillStyle = bord; forme(); q.fill(); q.fill(); q.restore();
        q.fillStyle = radial(q, 0, 0, 17, [[0, bord], [0.3, css(mix(c, o, 0.3))], [0.55, css(mix(c, BLANC, 0.1))], [1, css(mix(c, BLANC, 0.24))]]); forme(); q.fill();
        // trois plis partent du col, puis l'ourlet du bord prend la lumière
        for (const [x, y] of [[-3, 11.4], [0.3, 12.2], [3.4, 11]]) { q.fillStyle = css(mix(c, o, 0.75)); q.beginPath(); q.moveTo(-0.4, 4); q.quadraticCurveTo(x * 0.3 - 0.5, 8, x, y); q.quadraticCurveTo(x * 0.3 + 0.7, 8, 0.4, 4); q.fill(); }
        q.strokeStyle = bord; q.lineWidth = 1.3; forme(); q.stroke(); q.save(); q.translate(0, -1.3); q.strokeStyle = clair; q.lineWidth = 1.1; q.beginPath(); q.moveTo(-6.6, 12.2); vague(); q.stroke(); q.restore();
      }, -1.7); }
  },
  s1_cartonplein(g, R) { // colis : kraft à fines cannelures, ruban adhésif translucide coupé en dents de scie, pictogrammes à l'encre, une cible déjà touchée, un coin arraché
    const G = grain(R, 4096), encre = "#241a17", rouge = "#d4142c", K = [0.97, 1.045, 1.015, 0.9].map(k => [168 * k, 129 * k, 88 * k]);
    field(g, (x, y) => { const c = K[y & 3], n = G[((y >> 1) * 61 + (x >> 1) * 7) & 4095], k = n > 0.994 ? 0.8 : 0.965 + n * 0.07; return [c[0] * k, c[1] * k, c[2] * k]; });
    // une bande de ruban, à plat le long de x, de x0 à x1, large de 40 points, centrée sur y = 0. travers : les cannelures du carton la croisent, sinon elles la suivent
    const bande = (q, x0, x1, travers, plis) => {
      const forme = () => { q.beginPath(); for (let i = 0; i <= 10; i++) q.lineTo(x0 + (i & 1 ? 4 : 0), i * 4 - 20); for (let i = 10; i >= 0; i--) q.lineTo(x1 - (i & 1 ? 4 : 0), i * 4 - 20); q.closePath(); };
      q.save(); q.translate(1, 1.6); q.fillStyle = "rgba(50,28,12,.32)"; forme(); q.fill(); q.restore(); q.save(); forme(); q.clip(); q.fillStyle = "rgba(112,60,18,.82)"; q.fillRect(x0, -20, x1 - x0, 40);
      // le carton se devine dessous
      for (const [d, c] of [[0, "rgba(255,214,156,.07)"], [2, "rgba(46,20,4,.1)"]]) { q.fillStyle = c; if (travers) for (let x = Math.ceil(x0 / 4) * 4; x < x1; x += 4) q.fillRect(x + d, -20, 1.6, 40); else for (let y = -20; y < 20; y += 4) q.fillRect(x0, y + d, x1 - x0, 1.6); }
      q.fillStyle = chute(q, -16, -4, [[0, "rgba(255,230,190,0)"], [0.5, "rgba(255,230,190,.26)"], [1, "rgba(255,230,190,0)"]]); q.fillRect(x0, -16, x1 - x0, 12); q.fillStyle = "rgba(48,22,6,.6)"; q.fillRect(x0, -20, x1 - x0, 1.2); q.fillRect(x0, 18.8, x1 - x0, 1.2);
      // plis : le ruban, replié sur lui-même, fait un petit triangle plus sombre au bord net
      for (const [x, h, s] of plis) { q.fillStyle = "rgba(58,26,6,.42)"; q.beginPath(); q.moveTo(x - 6, s * 21); q.lineTo(x + 2, s * (20 - h)); q.lineTo(x + 7, s * 21); q.fill(); trait(q, [[x - 6, s * 20], [x + 2, s * (20 - h)]], 1, "rgba(255,226,182,.36)"); }
      q.restore();
    };
    // le ruban de fermeture suit le dessus de l'arme, descend au milieu de chaque flanc (x = 0, donc raccord des deux côtés) et s'arrête à y = 58
    for (const x of [0, S]) for (const y of [0, -S]) { g.save(); g.translate(x, y); g.rotate(PI / 2); bande(g, 70, S + 58, true, [[92, 17, 1], [276, 19, -1]]); g.restore(); }
    for (const x of [0, S]) { g.save(); g.translate(x, 160); bande(g, -98, 98, false, [[-62, 18, 1], [58, 15, -1]]); g.restore(); }
    const pose = (x, y, fn, turn = 0) => at(g, x, y, 34, q => { q.lineCap = q.lineJoin = "round"; q.strokeStyle = q.fillStyle = encre; q.lineWidth = 4; fn(q); }, turn);
    const fleches = q => { for (const x of [-12, 12]) { q.beginPath(); q.moveTo(x, -21); q.lineTo(x + 10, -8); q.lineTo(x + 4, -8); q.lineTo(x + 4, 12); q.lineTo(x - 4, 12); q.lineTo(x - 4, -8); q.lineTo(x - 10, -8); q.closePath(); q.fill(); } q.fillRect(-22, 16, 44, 4.5); };
    const verre = q => { q.beginPath(); q.moveTo(-13, -21); q.lineTo(13, -21); q.quadraticCurveTo(13, 0, 3, 3); q.lineTo(3, 14); q.lineTo(11, 20); q.lineTo(-11, 20); q.lineTo(-3, 14); q.lineTo(-3, 3); q.quadraticCurveTo(-13, 0, -13, -21); q.fill(); trait(q, [[5, -23], [0, -14], [5, -10], [1, -3]], 2.4, "#ad8759"); };
    const parapluie = q => { q.beginPath(); q.moveTo(-22, 0); q.bezierCurveTo(-20, -26, 20, -26, 22, 0); for (let i = 2; i >= -1; i--) q.quadraticCurveTo(i * 11 - 5.5, -7, i * 11 - 11, 0); q.fill(); q.beginPath(); q.moveTo(0, -22); q.lineTo(0, 15); q.arc(-5, 15, 5, 0, PI * 0.9); q.stroke(); for (const [x, y] of [[-14, -23], [15, -22], [21, -13]]) trait(q, [[x, y], [x - 1.5, y - 5]], 2.6, encre); };
    const cible = q => { for (const [r, w] of [[25, 4], [16.5, 3.6], [8.5, 3.4]]) { q.strokeStyle = rouge; q.lineWidth = w; q.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 1.04; q.lineTo(cos(a) * (r + 0.7 * sin(a * 2 + r)), sin(a) * (r + 0.6 * cos(a * 3 + r))); } q.stroke(); } for (const [x, y] of [[2, -2], [15, 9], [-13, 12]]) { q.save(); q.translate(x, y); star(q, 6.8, "#ecd6b2", 7, 0.62); q.restore(); disc(q, x, y, 3.4, "#1c100c"); } };
    const tampon = q => { q.globalAlpha = 0.9; round(q, 0, 0, 23, 3.6, rouge); round(q, 0, 0, 17.5, 1.6, rouge); star(q, 14, rouge); q.globalAlpha = 1; for (let i = 0; i < 26; i++) disc(q, G[i] * 46 - 23, G[i + 40] * 46 - 23, 0.8 + G[i + 80], "rgba(168,129,88,.8)"); };
    // le coin arraché : on voit les vagues du carton ondulé, une ombre sous le bord, et le papier replié à droite
    const dechirure = q => {
      const P = [[-24, -11], [-17, -14], [-12, -12.5], [-5, -16], [2, -14], [9, -17], [11, -9], [9.5, -3], [12, 4], [10, 10], [12, 15], [3, 13.5], [-3, 16], [-10, 13], [-16, 15.5], [-23, 12], [-21.5, 5], [-25, -2]], trou = () => { q.beginPath(); P.forEach(p => q.lineTo(p[0], p[1])); q.closePath(); };
      trou(); q.fillStyle = "#7c5734"; q.fill(); q.save(); q.clip(); for (let x = -26; x < 14; x += 5) { q.fillStyle = "#c79a68"; q.fillRect(x, -20, 2.6, 40); q.fillStyle = "#e6c496"; q.fillRect(x + 0.4, -20, 1, 40); } q.translate(1.2, 3); q.strokeStyle = "rgba(40,20,8,.5)"; q.lineWidth = 5; trou(); q.stroke(); q.restore();
      P.forEach((p, i) => trait(q, [p, P[(i + 1) % P.length]], 1 + 1.6 * G[i + 200], "#ead0a6"));
      const lambeau = d => { q.beginPath(); q.moveTo(9 + d, -17 + d); q.bezierCurveTo(15 + d, -19 + d, 20 + d, -14 + d, 25 + d, -15.5 + d); [[23, -9], [26.5, -4], [23.5, 1], [26, 7], [22, 10], [23, 14.5]].forEach(p => q.lineTo(p[0] + d, p[1] + d)); q.quadraticCurveTo(17 + d, 13 + d, 12 + d, 15 + d); q.quadraticCurveTo(7 + d, 0, 9 + d, -17 + d); q.closePath(); };
      q.fillStyle = "rgba(50,26,10,.42)"; lambeau(2.2); q.fill(); const l = q.createLinearGradient(8, 0, 26, 0); [[0, "#8f6a42"], [0.2, "#d6b587"], [0.42, "#f0dab4"], [1, "#d2ae7e"]].forEach(([k, c]) => l.addColorStop(k, c)); q.fillStyle = l; lambeau(0); q.fill(); q.strokeStyle = "rgba(110,74,40,.7)"; q.lineWidth = 0.8; q.stroke();
    };
    pose(56, 29, fleches); pose(128, 31, cible, 0.1); pose(200, 29, parapluie); pose(56, 104, dechirure, -0.08); pose(128, 107, verre); pose(200, 107, q => { q.scale(0.9, 0.9); tampon(q); }, -0.3); pose(56, 208, verre, 0.06); pose(128, 206, tampon, 0.35); pose(200, 206, fleches);
  },
};

/** Motifs vivants : s1_x: { scroll: [0.012, -0.11], beat: [1.6, 0.16, 0.24] } Garde la forme « deux espaces, s1_x: { ». */
export const VIVANTS = {
  s1_seizepas: { scroll: [-0.5, 0], pixel: 8, beat: [PI * 4, 0.2, 0.42] },
  s1_couchant: { scroll: [0, 0.02], beat: [0.8, 0.1, 0.22] },
  s1_chapiteau: { scroll: [-0.75, 0], pixel: 4, beat: [PI * 1.5, 0.1, 0.3] },
  s1_baudruche: { beat: [1.1, 0.03, 0.14] },
};

/** Matières : s1_x: ["atelier", ["#ffffff"], rugosité, métal] ou ["atelier", ["#ffffff"], rugosité, métal, "#ffffff", lueur]. Garde la forme « s1_x: ["atelier" ». */
export const MATIERES = {
  s1_seizepas: ["atelier", ["#ffffff"], 0.55, 0.05, "#ffffff", 0.3],
  s1_lutherie: ["atelier", ["#ffffff"], 0.14, 0.1],
  s1_couchant: ["atelier", ["#ffffff"], 0.45, 0.02, "#ffffff", 0.16],
  s1_chapiteau: ["atelier", ["#ffffff"], 0.7, 0, "#ffd98a", 0.2],
  s1_baudruche: ["atelier", ["#ffffff"], 0.12, 0.05, "#ffffff", 0.09],
  s1_cartonplein: ["atelier", ["#ffffff"], 0.95, 0],
};
