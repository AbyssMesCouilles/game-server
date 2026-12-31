// Vague 3, lot « motifs-a » : six revêtements d'armes (toile de voilure, cire, crochet, jacquard, feu d'artifice, papier bulle).
// Chaque motif se raccorde sur ses quatre bords. Ce fichier n'importe JAMAIS items.js ni vague3/motifs.js.
// Bon à savoir : sur presque toutes les armes, la partie la plus vue de l'image est sa bande du haut, autour du point (130, 34).
// Contrôle du lot : LOT=motifs-a node --test --test-force-exit test/vague3.test.cjs
import { S, clamp, step, rgb, mix, seeded, field, swirl, at, disc, round, radial, star } from "../sugarAtelierMotifs.js";
const { sin, cos, PI, abs, max, min, hypot, floor } = Math, TAU = PI * 2;

/** Trait suivi d'un seul geste : contour foncé, matière, reflet. */
const cord = (g, path, layers) => { g.lineCap = g.lineJoin = "round"; for (const [w, c, dx = 0, dy = 0] of layers) { g.save(); g.translate(dx, dy); g.lineWidth = w; g.strokeStyle = c; g.beginPath(); path(g); g.stroke(); g.restore(); } };

/** Fond nuageux : calculé sur une petite image de 64 points (et un point de marge qui se raccorde), puis agrandi en douceur. Seize fois moins de calcul. */
function nappe(g, k, p, couleur) {
  const n = 66, c = document.createElement("canvas"); c.width = c.height = n; const q = c.getContext("2d"), im = q.createImageData(n, n), d = im.data;
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const v = couleur(swirl(x * 4 - 2, y * 4 - 2, k, p)); d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255; }
  q.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, -4, -4, 264, 264);
}

// Emblèmes des cachets de cire, dans un cercle de rayon 1 : remplissage dans la couleur courante.
const EMBLEMES = {
  avion(q) { q.beginPath(); q.ellipse(0, 0, 0.17, 0.95, 0, 0, TAU); q.fill(); q.beginPath(); q.moveTo(0, -0.38); q.lineTo(0.98, 0.2); q.lineTo(0.98, 0.42); q.lineTo(0, 0.14); q.lineTo(-0.98, 0.42); q.lineTo(-0.98, 0.2); q.fill(); q.beginPath(); q.moveTo(0, 0.52); q.lineTo(0.42, 0.8); q.lineTo(0.42, 0.96); q.lineTo(-0.42, 0.96); q.lineTo(-0.42, 0.8); q.fill(); },
  etoile(q) { q.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? 0.44 : 1; q.lineTo(sin(a) * r, 0.06 - cos(a) * r); } q.fill(); },
  coeur(q) { q.beginPath(); q.moveTo(0, 0.86); q.bezierCurveTo(-1.35, -0.1, -0.86, -1.02, 0, -0.42); q.bezierCurveTo(0.86, -1.02, 1.35, -0.1, 0, 0.86); q.fill(); },
  nuage(q) { q.beginPath(); for (const [x, y, r] of [[-0.55, 0.16, 0.4], [-0.08, -0.2, 0.52], [0.52, 0.1, 0.44]]) { q.moveTo(x + r, y); q.arc(x, y, r, 0, TAU); } q.rect(-0.6, 0.1, 1.15, 0.46); q.fill(); },
  cle(q) { q.lineWidth = 0.3; q.beginPath(); q.arc(0, -0.54, 0.4, 0, TAU); q.stroke(); q.fillRect(-0.16, -0.16, 0.32, 1.14); q.fillRect(0, 0.34, 0.58, 0.25); q.fillRect(0, 0.72, 0.46, 0.25); },
};

/** Peintures : s1_x(g, R) { … } sur une image de 256 × 256. */
export const MOTIFS = {
  s1_toile(g) { // toile de parachute : fuseaux gonflés, trame anti-déchirure, coutures sanglées, œillets et poignée d'ouverture
    const O = rgb("#ff5a2b"), I = rgb("#fff3e2"), T = rgb("#b89a5e"), B = rgb("#6b3a22");
    field(g, (x, y) => {
      const u = (x + y) & 255, v = (x - y) & 255, s = ((u + 32) & 63) - 31.5, d = abs(s), h = (v % 16) - 7.5;
      if (d < 7) { const k = d > 5.6 ? 0 : 1, fil = d > 2.4 && d < 4.4 && abs(h) < 5; return fil ? [255, 244, 220] : k ? mix(T, B, (d > 1.8 && d < 5 ? 0.22 : 0) + 0.1 * (v & 1)) : B; }
      const fronce = 0.085 * sin(v / S * TAU * 16) * step(20, 7, d), plein = 0.8 + 0.22 * step(6, 26, d) + fronce, trame = !(u & 15) || !(v & 15) ? 0.79 : !(u & 7) || !(v & 7) ? 0.93 : 1, c = (u >> 6) & 1 ? O : I, l = min(1.02, plein) * trame;
      return [min(255, c[0] * (0.25 + 0.75 * l)), min(255, c[1] * l), min(255, c[2] * l * (0.94 + 0.06 * l))];
    });
    for (const [x, y] of [[32, 32], [160, 160], [96, 160], [224, 32]]) at(g, x, y, 17, q => {
      disc(q, 1.5, 2.5, 13, "rgba(70,30,15,.4)"); disc(q, 0, 0, 12.5, "#5a3018"); q.fillStyle = radial(q, 0, 0, 11, [[0, "#fff0c0"], [0.5, "#dda24c"], [1, "#94601f"]], -4, -5); q.beginPath(); q.arc(0, 0, 11, 0, TAU); q.fill();
      round(q, 0, 0, 7.4, 1.2, "#8a5a20"); disc(q, 0, 0, 5.4, "#2c1713"); q.strokeStyle = "rgba(255,250,225,.95)"; q.lineWidth = 1.7; q.beginPath(); q.arc(0, 0, 9.2, 3.4, 4.7); q.stroke();
    });
    at(g, 126, 34, 50, q => {
      const etrier = p => { p.moveTo(-3, -6.5); p.lineTo(17, -11.6); p.quadraticCurveTo(24, -13, 24, -6); p.lineTo(24, 6); p.quadraticCurveTo(24, 13, 17, 11.6); p.lineTo(-3, 6.5); p.quadraticCurveTo(-6, 5.6, -6, 3); p.lineTo(-6, -3); p.quadraticCurveTo(-6, -5.6, -3, -6.5); p.closePath(); };
      cord(q, etrier, [[8.6, "rgba(80,30,20,.35)", 1, 3.4], [8.6, "#5e0a1a"], [6, "#e3263a"], [1.8, "#ff9c92", -0.7, -1.5]]);
      const sangle = (dx, dy, m, c) => { q.fillStyle = c; q.beginPath(); q.moveTo(-39 + dx - m, -5.4 + dy - m); q.lineTo(1 + dx + m, -5.4 + dy - m); q.lineTo(-1.6 + dx + m, dy); q.lineTo(1 + dx + m, 5.4 + dy + m); q.lineTo(-39 + dx - m, 5.4 + dy + m); q.fill(); };
      sangle(1, 2.6, 0.8, "rgba(70,25,18,.38)"); sangle(0, 0, 1.2, "#4a0815"); sangle(0, 0, 0, "#a5152c"); q.fillStyle = "rgba(255,190,170,.5)"; q.fillRect(-39, -4, 39, 1.1); q.fillStyle = "rgba(60,4,16,.5)"; q.fillRect(-12, -5.4, 2, 10.8);
      q.strokeStyle = "#ffe6d2"; q.lineWidth = 1.2; q.strokeRect(-35.5, -3, 19.5, 6); q.beginPath(); q.moveTo(-35.5, -3); q.lineTo(-16, 3); q.moveTo(-16, -3); q.lineTo(-35.5, 3); q.stroke();
    }, -PI / 4);
    at(g, 204, 84, 18, q => { q.globalAlpha = 0.85; const E = "#2f3f86"; round(q, 0, 0, 14, 2, E); q.fillStyle = E; q.beginPath(); q.arc(0, -1, 9, PI, 0); q.quadraticCurveTo(6, -4, 3, -1); q.quadraticCurveTo(0, -4, -3, -1); q.quadraticCurveTo(-6, -4, -9, -1); q.fill(); q.strokeStyle = E; q.lineWidth = 1.1; q.beginPath(); for (const x of [-8.5, -3, 3, 8.5]) { q.moveTo(x, -1); q.lineTo(0, 8); } q.stroke(); disc(q, 0, 8, 2.2, E); }, -0.2);
    at(g, 34, 126, 18, q => { q.globalAlpha = 0.85; round(q, 0, 0, 13, 2, "#1f8f8a"); round(q, 0, 0, 10, 1, "#1f8f8a"); q.lineCap = q.lineJoin = "round"; q.strokeStyle = "#1f8f8a"; q.lineWidth = 3; q.beginPath(); q.moveTo(-5, 0); q.lineTo(-1.4, 4); q.lineTo(5.4, -4.4); q.stroke(); }, 0.12);
  },
  s1_cire(g, R) { // cire à cacheter : coulures laquées, ficelle prise dedans, cinq cachets en creux
    nappe(g, 1.1, 1.3, n => mix([128, 10, 32], [190, 24, 52], step(0.15, 0.9, n)));
    for (const y0 of [58, 143, 226]) {
      const L = [30, 21, 27, 35, 19, 28, 23, 39, 34].map((w, i) => [w, (i % 2 ? 14 : 30) + R() * 20]), K = [L[8], ...L, L[0]];
      for (const dy of [-S, 0, S]) {
        const path = (p, m = 0) => { let x = -L[8][0]; p.moveTo(x, y0 + dy - m); for (const [w, l] of K) { p.bezierCurveTo(x + w * 0.24, y0 + dy - m, x + w * 0.1, y0 + dy + l - m, x + w * 0.5, y0 + dy + l - m); p.bezierCurveTo(x + w * 0.9, y0 + dy + l - m, x + w * 0.76, y0 + dy - m, x + w, y0 + dy - m); x += w; } };
        g.save(); const q = g.createLinearGradient(0, y0 + dy - 26, 0, y0 + dy + 46); q.addColorStop(0, "rgba(190,24,52,0)"); q.addColorStop(0.36, "#c41d3c"); q.addColorStop(1, "#ea3f5c");
        g.fillStyle = q; g.shadowColor = "rgba(62,2,16,.8)"; g.shadowBlur = 5; g.shadowOffsetY = 4; g.beginPath(); path(g); g.lineTo(S + 40, y0 + dy - 26); g.lineTo(-40, y0 + dy - 26); g.fill(); g.restore();
        g.strokeStyle = "rgba(255,150,165,.55)"; g.lineWidth = 1.6; g.beginPath(); path(g, 2.4); g.stroke();
        let x = -L[8][0]; for (const [w, l] of K) { g.strokeStyle = "rgba(255,214,220,.55)"; g.lineCap = "round"; g.lineWidth = w * 0.11; g.beginPath(); g.moveTo(x + w * 0.38, y0 + dy + l * 0.36); g.lineTo(x + w * 0.36, y0 + dy + l * 0.78); g.stroke(); x += w; }
      }
    }
    const Y = (x, k) => 34 + k * 128 - x + 3 * sin(x / S * TAU);
    for (let k = -1; k <= 4; k++) {
      const line = p => { for (let x = -12; x <= S + 12; x += 6) p.lineTo(x, Y(x, k)); };
      cord(g, line, [[9, "rgba(50,0,12,.55)", 1, 3.5], [8.6, "#5a1020"], [6.6, "#fff0da"]]);
      g.lineCap = "butt"; g.lineWidth = 2.7; g.strokeStyle = "#d2203f"; g.beginPath(); for (let x = -16; x < S + 16; x += 6.4) { g.moveTo(x - 3.4, Y(x, k) - 0.9); g.lineTo(x + 3.4, Y(x, k) + 0.9); } g.stroke();
      cord(g, line, [[1.1, "rgba(255,255,255,.75)", 0, -1.9]]);
    }
    [["avion", 128, 1], ["coeur", 0, 0], ["etoile", 192, 2], ["cle", 0, 1], ["nuage", 100, 2]].forEach(([nom, x, k], i) => at(g, x, Y(x, k), 38, q => {
      const bord = (r, m = 1) => { q.beginPath(); for (let a = 0; a < 40; a++) { const t = a / 40 * TAU, k = r + m * (1.7 * sin(3 * t + i * 2) + 1.2 * sin(5 * t + i)); q.lineTo(cos(t) * k, sin(t) * k); } q.closePath(); };
      q.save(); q.shadowColor = "rgba(50,0,14,.85)"; q.shadowBlur = 7; q.shadowOffsetY = 4; q.fillStyle = "#7d0c22"; bord(28); q.fill(); q.restore();
      q.fillStyle = radial(q, 0, 0, 30, [[0, "#ff7d90"], [0.45, "#e0314f"], [1, "#9c1029"]], -10, -13); bord(27); q.fill();
      disc(q, 0, 0, 19.5, "#6a0a1c"); q.fillStyle = radial(q, 0, 0, 20, [[0, "#c21f3e"], [0.7, "#a5142f"], [1, "#7d0c22"]], 6, 8); q.beginPath(); q.arc(0.7, 1, 18.4, 0, TAU); q.fill(); round(q, 0, 0, 15.8, 1, "rgba(255,170,150,.45)");
      q.strokeStyle = "rgba(255,190,196,.85)"; q.lineWidth = 1.5; q.beginPath(); q.arc(0, 0, 19.6, 0.3, 1.9); q.stroke();
      for (const [d, c] of [[1.5, "#4a0512"], [0, "#e8a63e"], [-0.7, "#ffe09a"]]) { q.save(); q.translate(d * 0.7, d); q.scale(12.8, 12.8); if (d < 0) q.globalAlpha = 0.75; q.fillStyle = q.strokeStyle = c; if (d < 0) { q.beginPath(); q.rect(-2, -2, 4, 1.95); q.clip(); } EMBLEMES[nom](q); q.restore(); }
      q.strokeStyle = "rgba(255,246,246,.95)"; q.lineCap = "round"; q.lineWidth = 3; q.beginPath(); q.arc(0, 0, 23.4, 3.6, 4.5); q.stroke(); disc(q, cos(4.85) * 23.4, sin(4.85) * 23.4, 1.6, "rgba(255,246,246,.95)");
    }, (i % 3 - 1) * 0.16));
  },
  s1_granny(g, R) { // carrés de mamie : trois tours de brides au crochet, coins ajourés, bordure réglisse
    // Chaque carré : tour franc, tour clair de la même famille, cœur opposé. F fraise, C citron, M menthe, T turquoise, L lilas, O mandarine.
    const tons = { F: ["#ff4a80", "#ff88ad", "#ffd84a"], C: ["#ffcb1f", "#ffe262", "#ff4a80"], M: ["#38cc92", "#86eab8", "#ff5f8f"], T: ["#0fa3b4", "#48d4d6", "#ff8f2e"], L: ["#8c62f0", "#b999ff", "#ffe04f"], O: ["#ff7a1a", "#ffb04a", "#1fb4bd"] };
    const K = rgb("#1f1a2a"), K2 = rgb("#3a3350"), cases = [..."FTCLMFTCOTLMMOTC"].map(k => [2, 1, 0].map(i => rgb(tons[k][i])));
    const Q = [0, 9.5, 19.2, 28.4, 32], forme = new Float32Array(4096), tour = new Uint8Array(4096), duvet = Array.from({ length: 4096 }, () => R());
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
      const X = i - 31.5, Y = j - 31.5, ax = abs(X), ay = abs(Y), m = max(ax, ay), n = min(ax, ay), rond = hypot(X, Y); let e = m + 0.16 * max(0, n - m * 0.72) * 1.2, k = 0, t = ax > ay ? Y : X;
      if (rond < 9.5) { e = rond; t = Math.atan2(Y, X) * 6; } else if (m < 9.5) e = 9.7; while (k < 3 && e >= Q[k + 1]) k++;
      const r = (e - Q[k]) / (Q[k + 1] - Q[k]), bombe = 0.5 + 0.5 * sin(clamp(r) * PI); let l;
      if (k === 0) l = (0.16 + 0.84 * step(1.2, 2.9, rond)) * (0.62 + 0.48 * bombe * (0.55 + 0.45 * abs(cos(Math.atan2(Y, X) * 4))));
      else if (k === 3) l = step(0.1, 1, cos((t + abs(r - 0.5) * 5) / 8 * TAU));
      else {
        const cote = Q[k] + 5, pas = cote * 2 / (k === 1 ? 2 : 4), a = ((t + cote) / pas % 1 + 1) % 1, jour = min(a, 1 - a) * pas, bride = 0.5 + 0.5 * cos((a - 0.5) * pas / 3.7 * TAU + (abs(r - 0.42) - 0.3) * 2.6);
        l = (0.56 + 0.44 * bombe) * (0.72 + 0.42 * bride); const trou = min(jour / 1.9 + max(0, r - 0.34) * 2.2, hypot(ax - Q[k] - 3, ay - Q[k] - 3) / 2.6); l *= 0.14 + 0.86 * step(0.35, 1, trou);
      }
      forme[j * 64 + i] = l; tour[j * 64 + i] = k;
    }
    field(g, (x, y) => { const q = (y & 63) * 64 + (x & 63), k = tour[q]; if (k === 3) return mix(K, K2, forme[q]); const c = cases[(y >> 6) * 4 + (x >> 6)][k], l = forme[q] * (0.95 + 0.1 * duvet[((y >> 1) * 61 + (x >> 1) * 7) & 4095]), h = max(0, l - 1) * 90; return [min(255, c[0] * l + h), min(255, c[1] * l + h), min(255, c[2] * l + h)]; });
  },
  s1_jacquard(g, R) { // jacquard : mailles en « v », avions, nuages, zigzags et neige ; un seul avion est rouge
    const P = { c: "#fff0d2", n: "#1b2444", m: "#33427a", s: "#2f8fe8", r: "#ff5f9e", b: "#ffffff", x: "#e3263a" }, col = {}; for (const k in P) col[k] = rgb(P[k]);
    const N = 64, M = Array.from({ length: N }, () => Array(N).fill("c")), put = (l, x, y, c) => l.forEach((q, j) => { for (let i = 0; i < q.length; i++) if (q[i] !== ".") M[(y + j + N) % N][(x + i + N) % N] = q[i] === "#" ? c : q[i]; }), bande = (y, h, f) => { for (let j = 0; j < h; j++) for (let x = 0; x < N; x++) M[(y + j + N) % N][x] = typeof f === "string" ? f : f(x, j); };
    const AVION = ["..##.......", "..###......", "...###.....", "#...###....", "##########.", "###########", "##########.", "#...###....", "...###.....", "..###......", "..##......."], NUAGE = ["..###...", ".####.#.", "########", "########", ".######."], cote = (x, j) => x & 1 ? "n" : "m";
    const FLOCON = ["...b...", ".b.b.b.", "..bbb..", "bbb.bbb", "..bbb..", ".b.b.b.", "...b..."], nuages = (y, d) => { for (let i = 0; i < 6; i++) put(NUAGE, d + floor(i * 10.7), y, i & 1 ? "r" : "b"); };
    for (let i = 0; i < 5; i++) { put(AVION, 26 + i * 13, 3, i ? "n" : "x"); for (const y of [2, 14]) put(["r.r.r"], 21 + i * 13, y, "r"); }
    bande(16, 3, cote); bande(19, 7, "n"); for (let i = 0; i < 4; i++) { put(FLOCON, i * 16, 19, "b"); put([".b.", "b.b", ".b."], 10 + i * 16, 21, "b"); }
    bande(27, 7, "s"); nuages(28, 1);
    bande(34, 3, cote); bande(40, 6, (x, j) => { const z = abs((x & 7) - 4); return z === j || z === j - 1 ? "n" : z === j - 2 ? "r" : "c"; });
    bande(48, 1, "n"); bande(49, 11, "s"); nuages(52, 6); bande(60, 1, "n"); bande(62, 3, cote);
    const V = [0, 1, 1, 0], duvet = Array.from({ length: 4096 }, () => R());
    field(g, (x, y) => { const i = x & 3, k = y + 4 - V[i] * 2, row = (k >> 2) % N, j = k & 3, c = col[M[row][x >> 2]], l = [1.02, 0.95, 1, 0.8][i] * [1.08, 1.05, 0.98, 0.76][j] * (0.98 + 0.1 * duvet[(row * 64 + (x >> 2)) & 4095]) + (c === col.n ? 0.1 : 0); return [min(255, c[0] * l), min(255, c[1] * l), min(255, c[2] * l)]; });
  },
  s1_bouquetfinal(g, R) { // bouquet final : sept fleurs de feu d'artifice, retombées et étincelles dans la nuit prune
    const A = rgb("#241148"), B = rgb("#8a2f6a"); nappe(g, 0.45, 2.4, n => mix(A, B, step(0.05, 1.15, n)));
    const rose = "#ff8fbd", turq = "#6ff0e6", or = "#ffd36a", eclat = (q, x, y, r, c) => { q.save(); q.translate(x, y); star(q, r, c, 4, 0.26); disc(q, 0, 0, r * 0.3, "#ffffff"); q.restore(); };
    const halo = (q, r, c) => { q.fillStyle = radial(q, 0, 0, r, [[0, c + "88"], [0.45, c + "33"], [1, c + "00"]]); q.fillRect(-r, -r, r * 2, r * 2); };
    const fleur = (r, c, c2, n, tombe) => q => {
      halo(q, r * 1.25, c); q.lineCap = "round";
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + 0.12, k = i % 2 ? 0.74 : 1, X = cos(a) * r * k, Y = sin(a) * r * k + tombe * r * 0.5 * k, mx = cos(a) * r * k * 0.62, my = sin(a) * r * k * 0.62 - tombe * r * 0.06;
        const l = q.createLinearGradient(0, 0, X, Y); l.addColorStop(0, "#ffffff"); l.addColorStop(0.3, c); l.addColorStop(1, i % 2 ? c2 : c); q.strokeStyle = l; q.lineWidth = r > 28 ? 2.1 : 1.6; q.beginPath(); q.moveTo(cos(a) * r * 0.14, sin(a) * r * 0.14); q.quadraticCurveTo(mx, my, X, Y); q.stroke();
        eclat(q, X, Y, r > 28 ? 5 : 3.8, i % 2 ? c2 : c); if (tombe) for (let d = 1; d < 4; d++) disc(q, X + cos(a) * d * 1.2, Y + d * 4.6, 1.3 - d * 0.22, c);
      }
      disc(q, 0, 0, r * 0.13, "#ffffff");
    };
    const anneaux = (r, c, c2, n) => q => { halo(q, r * 1.25, c); for (const [k, m, w, e] of [[1, n, 2.5, c], [0.72, n, 1.9, c], [0.42, n >> 1, 2, c2]]) for (let i = 0; i < m; i++) { const a = (i + (k < 1 && k > 0.5 ? 0.5 : 0)) / m * TAU; disc(q, cos(a) * r * k, sin(a) * r * k, w, e); if (k === 1) disc(q, cos(a) * r * k, sin(a) * r * k, 1, "#ffffff"); } eclat(q, 0, 0, r * 0.26, "#ffffff"); };
    const F = [[58, 58, 42, fleur(42, rose, or, 18, 0)], [178, 44, 33, anneaux(33, turq, rose, 16)], [134, 128, 37, fleur(37, or, "#fff0b8", 16, 0.7)], [26, 160, 30, anneaux(30, rose, turq, 14)], [220, 136, 36, fleur(36, turq, "#ffffff", 16, 0)], [92, 224, 29, fleur(29, turq, or, 14, 0)], [186, 218, 27, fleur(27, rose, "#ffd9ea", 14, 0.45)], [118, 14, 14, fleur(14, or, rose, 10, 0)], [240, 74, 13, fleur(13, rose, or, 10, 0)]], ecart = (a, b) => min(abs(a - b), S - abs(a - b));
    for (const [x, y, r, f] of F) at(g, x, y, r * 1.5 + 6, f);
    for (let i = 0, n = 0; i < 34 && n < 900; n++) { const X = R() * S, Y = R() * S; if (F.some(f => hypot(ecart(f[0], X), ecart(f[1], Y)) < f[2] + 7)) continue; i++; const c = [rose, turq, or, "#ffffff"][i % 4], r = 0.8 + R() * 0.9; at(g, X, Y, 5, q => i % 7 ? disc(q, 0, 0, r, c) : eclat(q, 0, 0, 4.4, c)); }
  },
  s1_papierbulle(g, R) { // papier bulle : rangées en quinconce, une bulle sur neuf déjà éclatée
    g.fillStyle = "#229fa7"; g.fillRect(0, 0, S, S); const h = S / 10, morte = new Set([2, 14, 24, 28, 38, 42, 56, 68, 79]);
    const pleine = q => { // pastille gonflée : dessus plat, flanc sombre, reflet du ciel en haut, reflet rose en bas
      q.fillStyle = radial(q, 1.5, 3.5, 16, [[0.68, "rgba(8,74,88,.72)"], [1, "rgba(8,74,88,0)"]]); q.beginPath(); q.arc(1.5, 3.5, 16, 0, TAU); q.fill(); disc(q, 0, 0, 13, "#0f6570");
      const l = q.createLinearGradient(-6, -12, 6, 12); l.addColorStop(0, "#43cbcb"); l.addColorStop(0.5, "#1b919a"); l.addColorStop(1, "#0f6a75"); q.fillStyle = l; q.beginPath(); q.arc(0, 0, 12.1, 0, TAU); q.fill();
      const p = q.createLinearGradient(-5, -8, 5, 8); p.addColorStop(0, "#16828d"); p.addColorStop(1, "#40c8c7"); q.fillStyle = p; q.beginPath(); q.arc(0.3, 0.5, 7.6, 0, TAU); q.fill();
      q.lineCap = "round"; q.strokeStyle = "rgba(255,184,216,.95)"; q.lineWidth = 2; q.beginPath(); q.arc(0, 0, 9.9, 0.3, 1.5); q.stroke();
      q.fillStyle = "#ffffff"; q.beginPath(); q.arc(0, 0, 11, 3.25, 5); q.arc(2, 2.6, 9.6, 4.9, 3.4, true); q.fill(); disc(q, 4.6, -8.8, 1.4, "#ffffff");
    };
    const plate = s => q => { // bulle éclatée : film retombé, contour cabossé, quelques plis mous, plus aucun reflet franc
      const bord = (r, m = 1) => { q.beginPath(); for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, k = r * (1 + m * (0.06 * sin(2 * a + s) + 0.05 * sin(3 * a + s * 2.3) + 0.03 * sin(5 * a + s))); q.lineTo(cos(a) * k, sin(a) * k); } q.closePath(); };
      disc(q, 0, 0, 13, "#17808a"); q.fillStyle = "#0d5f6a"; bord(12); q.fill(); const l = q.createLinearGradient(-6, -8, 6, 9); l.addColorStop(0, "#0f6974"); l.addColorStop(0.45, "#1f8f98"); l.addColorStop(1, "#46c2c4"); q.fillStyle = l; bord(10.8); q.fill(); bord(10.8); q.clip();
      q.rotate(s * 1.9); const pli = (dx, dy, e, c) => { q.fillStyle = c; q.beginPath(); for (const [a, L, b] of [[0.2, 11, 4], [2.1, 9, -4.5], [3.5, 10, 4], [5.1, 8, -3.5]]) { const u = cos(a), v = sin(a), X = u * 12, Y = v * 12, x = X - u * L, y = Y - v * L, mx = (X + x) / 2 - v * b, my = (Y + y) / 2 + u * b; q.moveTo(X - v * e + dx, Y + u * e + dy); q.quadraticCurveTo(mx + dx, my + dy, x + dx, y + dy); q.quadraticCurveTo(mx + v * e * 0.9 + dx, my - u * e * 0.9 + dy, X + v * e + dx, Y - u * e + dy); } q.fill(); };
      pli(0.9, 1.1, 2.1, "rgba(7,68,80,.6)"); pli(0, 0, 1.2, "rgba(130,222,220,.8)");
    };
    for (let j = 0; j < 10; j++) for (let i = 0; i < 8; i++) { const n = j * 8 + i; at(g, (i + (j & 1) / 2) * 32 + 8, j * h + 8, 20, morte.has(n) ? plate(n) : pleine, 0); }
  },
};

/** Motifs vivants : défilement (largeurs d'image par seconde) et battement de lueur (rythme, plancher, plafond). */
export const VIVANTS = {
  s1_bouquetfinal: { scroll: [0.02, 0.012], beat: [1.4, 0.12, 0.45] },
  s1_papierbulle: { beat: [0.9, 0.12, 0.3] },
};

/** Matières : ["atelier", ["#ffffff"], rugosité, métal, couleur de lueur, force de lueur]. */
export const MATIERES = {
  s1_toile: ["atelier", ["#ffffff"], 0.75, 0],
  s1_cire: ["atelier", ["#ffffff"], 0.15, 0.04],
  s1_granny: ["atelier", ["#ffffff"], 0.95, 0],
  s1_jacquard: ["atelier", ["#ffffff"], 0.95, 0],
  s1_bouquetfinal: ["atelier", ["#ffffff"], 0.35, 0.1, "#ffffff", 0.3],
  s1_papierbulle: ["atelier", ["#ffffff"], 0.2, 0.04, "#ffffff", 0.2],
};
