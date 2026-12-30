// Revêtements d'armes de l'atelier (Saison 1, deuxième vague) : dix-huit motifs peints à la main sur un canevas de 256 points.
// Chaque motif se raccorde sur ses quatre bords. Les motifs vivants font défiler leur image ou battre leur lumière, sans rien redessiner.
const S = 256, { sin, cos, PI, abs, min, hypot, floor, sqrt } = Math, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ramp = (cols, t) => { t = clamp(t) * (cols.length - 1); const i = min(cols.length - 2, floor(t)); return mix(cols[i], cols[i + 1], t - i); };
const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

/** Remplit l'image point par point : f(x, y) rend une couleur [r, v, b]. */
function field(g, f) {
  const im = g.createImageData(S, S), d = im.data;
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) { const c = f(x, y); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
  g.putImageData(im, 0, 0);
}
/** Relief nuageux qui se raccorde : ondes entières qui se déforment entre elles. */
function swirl(x, y, k = 1.3, p = 0) {
  const u = x / S * TAU, v = y / S * TAU, a = sin(u + k * sin(v * 2 + p) + p), b = cos(v + k * sin(u * 2 - p * 2) + p);
  return 0.5 + 0.25 * sin(2 * u + 2.1 * b + p) + 0.17 * cos(3 * v + 2.3 * a) + 0.08 * sin(5 * u + 4 * v + 2 * a * b);
}
/** Dessine un élément, et ses copies de l'autre côté quand il dépasse un bord. */
function at(g, x, y, r, fn, turn = 0) {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
    const X = x + dx, Y = y + dy; if (X < -r || X > S + r || Y < -r || Y > S + r) continue;
    g.save(); g.translate(X, Y); if (turn) g.rotate(turn); fn(g); g.restore();
  }
}
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const round = (g, x, y, r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
function radial(g, x, y, r, stops, hx = x, hy = y) { const q = g.createRadialGradient(hx, hy, 0, x, y, r); stops.forEach(([t, c]) => q.addColorStop(t, c)); return q; }
function star(g, r, c, n = 5, k = 0.45) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * PI / n, q = i % 2 ? r * k : r; g.lineTo(sin(a) * q, -cos(a) * q); } g.closePath(); g.fill(); }
function flower(g, r, petal, heart, edge) {
  for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * TAU / 5); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * 0.62, -r * 0.35, -r * 0.5, -r, 0, -r * 0.84); g.bezierCurveTo(r * 0.5, -r, r * 0.62, -r * 0.35, 0, 0);
    g.fillStyle = radial(g, 0, 0, r, [[0, heart], [0.55, petal], [1, petal]]); g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 1.4; g.stroke(); } g.restore(); }
  for (let i = 0; i < 6; i++) disc(g, cos(i * TAU / 6) * r * 0.2, sin(i * TAU / 6) * r * 0.2, r * 0.055, edge || heart); disc(g, 0, 0, r * 0.1, edge || heart);
}
function sprite(g, rows, x, y, s, c) { g.fillStyle = c; rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === "#") g.fillRect(x + i * s, y + j * s, s, s); }); }

const PAINT = {
  s1_tweed(g, R) { // laine tissée : fils de chaîne et de trame, mouchetis, fil d'or
    const chain = "#f7a9c4 #fff1e4 #f7a9c4 #e879a4 #fff1e4 #8fdccb #fff1e4 #f7a9c4 #f7a9c4 #e8b84e #fff1e4 #e879a4 #f7a9c4 #fff1e4 #7a4a86 #fff1e4".split(" ").map(rgb), weft = "#fff1e4 #f7a9c4 #fff1e4 #fff1e4 #e8b84e #f7a9c4 #fff1e4 #8fdccb".split(" ").map(rgb);
    const fleck = Array.from({ length: 4096 }, () => R());
    field(g, (x, y) => {
      const a = x >> 2, b = y >> 2, over = ((a + (b >> 1) * 2 + (b & 1)) & 3) < 2, f = fleck[b * 64 + a], t = over ? (x & 3) : (y & 3), w = over ? (y & 7) : (x & 7);
      const c = over ? chain[a & 15] : weft[b & 7], k = (0.7 + 0.3 * sin((t + 0.5) / 4 * PI)) * (0.88 + 0.12 * sin((w + 0.5) / 8 * PI)) * (0.9 + 0.16 * f);
      return f > 0.985 ? [255, 250, 244] : f < 0.012 ? [122, 74, 134] : [c[0] * k, c[1] * k, c[2] * k];
    });
  },
  s1_courrier(g, R) { // papier par avion : bandes obliques, timbres dentelés, cachets
    g.fillStyle = "#fdf3e1"; g.fillRect(0, 0, S, S); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(150,110,70,${0.03 + R() * 0.05})`; g.fillRect(R() * S, R() * S, 1 + R() * 6, 1); }
    g.strokeStyle = "rgba(70,110,170,.22)"; g.lineWidth = 1; for (let y = 60; y < S; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
    for (let x = -32; x < S + 32; x += 32) for (const [d, c] of [[0, "#e2486a"], [16, "#3f8fc4"]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x + d, 26); g.lineTo(x + d + 10, 26); g.lineTo(x + d + 22, 4); g.lineTo(x + d + 12, 4); g.fill(); }
    const stamp = (x, y, w, h, col, turn, art) => at(g, x, y, hypot(w, h), q => {
      q.shadowColor = "rgba(60,30,20,.35)"; q.shadowBlur = 5; q.shadowOffsetY = 2; q.fillStyle = "#fffaf2"; q.fillRect(-w / 2, -h / 2, w, h); q.shadowColor = "transparent"; q.fillStyle = "#fdf3e1";
      for (let i = 0; i <= w / 6; i++) for (const s of [-1, 1]) disc(q, -w / 2 + i * 6, s * h / 2, 2, "#ead9bd"); for (let i = 0; i <= h / 6; i++) for (const s of [-1, 1]) disc(q, s * w / 2, -h / 2 + i * 6, 2, "#ead9bd");
      const l = q.createLinearGradient(0, -h / 2, 0, h / 2); l.addColorStop(0, col[0]); l.addColorStop(1, col[1]); q.fillStyle = l; q.fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12); art(q);
    }, turn);
    const cloud = (q, x, y, s) => { for (const [a, b, r] of [[-1, 0, 0.7], [0, -0.4, 0.95], [1, 0, 0.75], [0, 0.2, 0.8]]) disc(q, x + a * s, y + b * s, r * s, "#fffaf4"); };
    stamp(70, 92, 78, 62, ["#5cb8dc", "#ffd3e2"], -0.09, q => { cloud(q, -14, 10, 9); cloud(q, 20, -8, 6); disc(q, 14, 8, 8, "#ffe08a"); });
    stamp(196, 166, 62, 78, ["#ff8fb4", "#ffe3b0"], 0.12, q => { q.save(); q.translate(0, -4); star(q, 18, "#fffaf4"); star(q, 11, "#f3b94c"); q.restore(); });
    stamp(84, 214, 70, 54, ["#8fe0d0", "#fff1c9"], 0.05, q => { q.strokeStyle = "#c5304f"; q.lineWidth = 4; q.beginPath(); q.moveTo(-20, 5); q.lineTo(20, -5); q.stroke(); q.lineWidth = 2.5; q.beginPath(); q.moveTo(-5, -12); q.lineTo(5, 12); q.moveTo(-18, -1); q.lineTo(-15, 10); q.stroke(); });
    for (const [x, y, t] of [[128, 82, 0.4], [150, 204, -0.5]]) at(g, x, y, 60, q => { q.globalAlpha = 0.62; round(q, 0, 0, 24, 2.2, "#3d4a86"); round(q, 0, 0, 16, 1.4, "#3d4a86"); star(q, 8, "#3d4a86"); for (let i = -2; i <= 2; i++) { q.beginPath(); q.moveTo(24, i * 6); q.bezierCurveTo(34, i * 6 - 6, 40, i * 6 + 6, 52, i * 6); q.stroke(); } }, t);
  },
  s1_vermicelles(g, R) { // glaçage rose brillant et vermicelles en relief
    field(g, (x, y) => mix([244, 118, 162], [255, 176, 204], step(0.25, 0.8, swirl(x, y, 0.9, 1))));
    const C = ["#fff7ec", "#7fe0cf", "#ffd45e", "#a88cf0", "#ff4f86", "#66bdf0"], put = [];
    for (let n = 0; put.length < 104 && n < 4000; n++) { const x = R() * S, y = R() * S; if (put.every(p => hypot(min(abs(p[0] - x), S - abs(p[0] - x)), min(abs(p[1] - y), S - abs(p[1] - y))) > 19)) put.push([x, y, R() * PI, C[put.length % 6]]); }
    for (const [x, y, a, c] of put) at(g, x, y, 18, q => {
      q.lineCap = "round"; q.save(); q.rotate(-a); q.translate(1.5, 3); q.rotate(a); q.strokeStyle = "rgba(150,30,80,.4)"; q.lineWidth = 8; q.beginPath(); q.moveTo(-8, 0); q.lineTo(8, 0); q.stroke(); q.restore();
      q.strokeStyle = c; q.lineWidth = 7.5; q.beginPath(); q.moveTo(-8, 0); q.lineTo(8, 0); q.stroke(); q.save(); q.rotate(-a); q.translate(-0.7, -1.7); q.rotate(a); q.strokeStyle = "rgba(255,255,255,.62)"; q.lineWidth = 1.8; q.beginPath(); q.moveTo(-6.5, 0); q.lineTo(5, 0); q.stroke(); q.restore();
    }, a);
  },
  s1_marbreglace(g, R) { // crème glacée marbrée : vanille, fraise et pistache qui se mêlent, éclats de chocolat
    const A = ["#fff4dc", "#ffe6c4", "#ff9dbd", "#e8628f", "#ffd0dd", "#fff4dc", "#bfe6b4", "#86c792", "#fff4dc"].map(rgb);
    field(g, (x, y) => { const n = swirl(x + 14 * sin(y / S * TAU * 2), y + 18 * sin(x / S * TAU), 1.9, 0.6), c = ramp(A, n), l = 0.93 + 0.1 * sin(n * 60); return [min(255, c[0] * l), min(255, c[1] * l), min(255, c[2] * l)]; });
    for (let i = 0; i < 46; i++) { const r = 2.5 + R() * 4.5; at(g, R() * S, R() * S, 9, q => { q.fillStyle = "rgba(90,40,50,.25)"; q.fillRect(-r + 1, -r / 2 + 2, r * 2, r); q.fillStyle = "#5a3029"; q.beginPath(); q.moveTo(-r, -r / 2); q.lineTo(r * 0.8, -r * 0.6); q.lineTo(r, r * 0.4); q.lineTo(-r * 0.7, r * 0.55); q.fill(); q.fillStyle = "#93594a"; q.fillRect(-r * 0.7, -r * 0.4, r * 1.2, 1.2); }, R() * PI); }
  },
  s1_billesgomme(g, R) { // boules de gomme serrées, chacune avec son ombre et son reflet
    g.fillStyle = "#7c2b58"; g.fillRect(0, 0, S, S); const C = [["#ff9cc0", "#d13a76"], ["#8ff0de", "#1f9a92"], ["#ffe58c", "#de9a24"], ["#cbb6ff", "#7450cf"], ["#fffaf2", "#dcb2be"], ["#ff8578", "#c42a3c"], ["#93d9ff", "#2b7fc0"]], q = S / 6;
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const c = C[floor(R() * 7)], r = 22.5 + R() * 2; at(g, (i + (j & 1) / 2) * q + R() * 4 - 2, j * q + R() * 4 - 2, 30, p => {
      disc(p, 1, 3, r + 1.5, "rgba(60,10,45,.42)"); p.fillStyle = radial(p, 0, 0, r, [[0, "#ffffff"], [0.14, c[0]], [0.62, c[0]], [1, c[1]]], -r * 0.34, -r * 0.4); p.beginPath(); p.arc(0, 0, r, 0, TAU); p.fill();
      p.strokeStyle = "rgba(255,255,255,.4)"; p.lineWidth = 2; p.beginPath(); p.arc(0, 0, r - 4, 0.5, 1.5); p.stroke(); p.fillStyle = "rgba(255,255,255,.92)"; p.beginPath(); p.ellipse(-r * 0.36, -r * 0.44, r * 0.23, r * 0.13, -0.7, 0, TAU); p.fill();
    }); }
  },
  s1_fuselage(g) { // tôles d'avion vernies : panneaux, rivets, liseré, cocarde étoilée
    const l = g.createLinearGradient(0, 0, 0, S); [[0, "#f6ecd9"], [0.45, "#fffaf0"], [0.5, "#e6d8c0"], [1, "#f6ecd9"]].forEach(([t, c]) => l.addColorStop(t, c)); g.fillStyle = l; g.fillRect(0, 0, S, S);
    g.fillStyle = "#2fb3b8"; g.fillRect(0, 46, S, 40); g.fillStyle = "#14707e"; g.fillRect(0, 82, S, 4); g.fillStyle = "#f3b94c"; g.fillRect(0, 40, S, 5); g.fillStyle = "#ff7fae"; g.fillRect(0, 90, S, 8);
    const seam = (x, y, w, h) => { g.fillStyle = "rgba(90,60,50,.55)"; g.fillRect(x, y, w, h); g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(x + (h > w ? 2 : 0), y + (h > w ? 0 : 2), w, h); };
    seam(0, 127, S, 2); seam(0, 0, S, 2); seam(84, 0, 2, 128); seam(200, 0, 2, 128); seam(40, 128, 2, 128); seam(156, 128, 2, 128);
    const rivet = (x, y) => at(g, x, y, 5, q => { disc(q, 0.7, 1.2, 3, "rgba(80,50,45,.5)"); q.fillStyle = radial(q, 0, 0, 2.8, [[0, "#ffffff"], [1, "#c4ae92"]], -1, -1); q.beginPath(); q.arc(0, 0, 2.7, 0, TAU); q.fill(); });
    for (let x = 6; x < S; x += 12.2) { rivet(x, 9); rivet(x, 119); rivet(x, 136); rivet(x, 247); } for (let y = 21; y < 112; y += 12) for (const x of [77, 93, 193, 209]) rivet(x, y); for (let y = 148; y < 242; y += 12) for (const x of [33, 49, 149, 165]) rivet(x, y);
    at(g, 143, 66, 40, q => { disc(q, 0, 0, 33, "#14707e"); disc(q, 0, 0, 30, "#2fb3b8"); disc(q, 0, 0, 22, "#fffaf0"); star(q, 20, "#e8477c"); star(q, 9, "#f3b94c"); });
    g.fillStyle = "#fffaf0"; g.font = "800 26px Rajdhani, Arial, sans-serif"; g.fillText("S1·07", 8, 75, 64); g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(0, 48, S, 6);
  },
  s1_porcelaine(g, R) { // porcelaine : volutes de nuages, fleurs au bleu de cobalt, filets d'or
    field(g, (x, y) => mix([250, 249, 245], [226, 236, 246], step(0.55, 0.95, swirl(x, y, 1, 2))));
    const B = "#2553a8", D = "#163579", cloud = q => { q.lineCap = "round"; for (const [x, y, r, d] of [[-24, 6, 13, 1], [0, -6, 18, 1], [25, 5, 14, -1]]) { q.fillStyle = radial(q, x, y, r, [[0, "rgba(120,165,225,.0)"], [0.7, "rgba(100,150,220,.25)"], [1, "rgba(50,100,190,.55)"]]); q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); q.strokeStyle = B; q.lineWidth = 2.6; q.beginPath(); for (let i = 0; i <= 44; i++) { const a = PI * (d > 0 ? 0.9 : 0.1) + d * i / 44 * TAU * 1.45, k = r * (1 - i / 44 * 0.86); q.lineTo(x + cos(a) * k, y + sin(a) * k); } q.stroke(); } q.lineWidth = 2; q.beginPath(); q.moveTo(-44, 19); q.quadraticCurveTo(0, 28, 46, 18); q.stroke(); };
    const spray = q => { q.strokeStyle = D; q.lineWidth = 2; q.beginPath(); q.moveTo(-34, 22); q.bezierCurveTo(-12, 20, 8, 4, 34, -20); q.stroke(); for (const [x, y, a] of [[-18, 17, 0.8], [-10, 13, -2.2], [6, 6, 0.6], [12, 0, -2.4], [24, -10, 0.5], [30, -16, -2.6]]) { q.save(); q.translate(x, y); q.rotate(a); q.fillStyle = B; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(6, -6, 15, 0); q.quadraticCurveTo(6, 5, 0, 0); q.fill(); q.restore(); } };
    for (const [x, y] of [[62, 54], [190, 182]]) at(g, x, y, 60, cloud); for (const [x, y, t] of [[196, 74, 0.2], [68, 200, -0.2], [20, 118, 1.3]]) at(g, x, y, 52, spray, t);
    for (const [x, y, r] of [[178, 42, 25], [84, 170, 25], [4, 128, 19], [130, 112, 16], [244, 232, 15]]) at(g, x, y, r + 2, q => flower(q, r, "#8fb4ea", "#f6faff", D), R() * 2);
    g.lineWidth = 2.4; for (const y of [2, 130]) { g.strokeStyle = "#d9a23a"; g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); g.strokeStyle = "#fff0c0"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(0, y - 0.8); g.lineTo(S, y - 0.8); g.stroke(); g.lineWidth = 2.4; }
  },
  s1_dentelle(g) { // dentelle de sucre glace posée sur un satin framboise
    field(g, (x, y) => { const k = 0.5 + 0.5 * sin((x + y) / S * TAU * 2 + 0.6 * sin(y / S * TAU)); return mix([196, 34, 92], [238, 84, 138], k); });
    const W = "#fff8f2"; g.lineCap = "round"; g.save(); g.strokeStyle = "rgba(255,248,242,.55)"; g.lineWidth = 1.1; g.beginPath(); for (let i = -S; i < S * 2; i += 16) { g.moveTo(i, 0); g.lineTo(i + S, S); g.moveTo(i, 0); g.lineTo(i - S, S); } g.stroke(); g.restore();
    const doily = R => q => {
      disc(q, 1.5, 3, R, "rgba(110,8,50,.38)"); disc(q, 0, 0, R * 0.9, "#cf2f69"); q.strokeStyle = W; q.fillStyle = W;
      for (let i = 0; i < 16; i++) { q.save(); q.rotate(i * TAU / 16); q.lineWidth = R * 0.05; q.beginPath(); q.arc(0, -R * 0.9, R * 0.17, 0, TAU); q.stroke(); disc(q, 0, -R * 0.9, R * 0.06, W); q.restore(); }
      round(q, 0, 0, R * 0.7, R * 0.07, W);
      for (let i = 0; i < 8; i++) { q.save(); q.rotate(i * TAU / 8); q.lineWidth = R * 0.05; q.beginPath(); q.moveTo(0, -R * 0.2); q.bezierCurveTo(-R * 0.3, -R * 0.4, -R * 0.16, -R * 0.68, 0, -R * 0.68); q.bezierCurveTo(R * 0.16, -R * 0.68, R * 0.3, -R * 0.4, 0, -R * 0.2); q.stroke(); disc(q, 0, -R * 0.48, R * 0.065, W); q.restore(); }
      flower(q, R * 0.27, W, "#ffc6d8");
    };
    at(g, 64, 64, 62, doily(54)); at(g, 192, 192, 62, doily(54)); at(g, 192, 64, 40, doily(34)); at(g, 64, 192, 40, doily(34));
  },
  s1_carpe(g) { // écailles de carpe porte-bonheur : taches vermillon, blanc et or, liseré nacré
    const W = rgb("#fff7ec"), V = rgb("#f0503a"), O = rgb("#f6a53a"), N = rgb("#33284e"), n = 8, w = S / n, h = w / 2, css = (c, k = 1) => `rgb(${c.map(v => min(255, v * k) | 0)})`;
    g.fillStyle = "#c9413a"; g.fillRect(0, 0, S, S);
    for (let j = 17; j >= -2; j--) for (let i = -1; i <= n; i++) {
      const x = (i + (j & 1 ? 0.5 : 0)) * w, y = j * h, t = swirl((x + S) % S, (y + S) % S, 1.5, 0.35), c = t > 0.64 ? V : t > 0.56 ? O : t < 0.24 ? N : W, r = w * 0.55;
      g.fillStyle = radial(g, x, y, r, [[0, css(c, 0.62)], [0.45, css(c, 0.9)], [0.85, css(mix(c, [255, 240, 220], 0.25))], [1, css(mix(c, [255, 255, 255], 0.55))]]); g.beginPath(); g.arc(x, y, r, 0, PI); g.fill();
      g.strokeStyle = c === N ? "rgba(246,190,90,.9)" : "rgba(170,60,50,.55)"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, PI); g.stroke(); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r - 3, 1.7, 2.6); g.stroke();
    }
  },
  s1_papillon(g, R) { // aile de papillon : cellules irisées cernées de noir, points de craie
    const P = Array.from({ length: 20 }, (_, i) => [((i % 5) + 0.2 + R() * 0.6) * S / 5, (floor(i / 5) + 0.2 + R() * 0.6) * S / 4]), A = ["#ffd65e", "#ff8a4c", "#ff4f8b", "#8a4be0", "#2fb7e8"].map(rgb), K = rgb("#1d1230");
    field(g, (x, y) => {
      let a = 1e9, b = 1e9; for (const p of P) { let dx = abs(p[0] - x), dy = abs(p[1] - y); if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy; const d = sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const e = b - a, c = ramp(A, a / 44 + 0.12 * sin(y / S * TAU)), v = 0.9 + 0.12 * sin(e * 1.1); return mix(K, [min(255, c[0] * v), min(255, c[1] * v), min(255, c[2] * v)], step(4, 8.5, e));
    });
    for (let i = 0; i < 90; i++) { const x = R() * S, y = R() * S, D = P.map(p => hypot(min(abs(p[0] - x), S - abs(p[0] - x)), min(abs(p[1] - y), S - abs(p[1] - y)))).sort((m, n) => m - n); if (D[1] - D[0] < 3.2) at(g, x, y, 4, q => disc(q, 0, 0, 1.3 + R() * 1.4, "#fff6e6")); }
  },
  s1_sirop(g, R) { // sirop pétillant : les bulles montent sans fin
    const A = ["#d8255f", "#ff5a7d", "#ff9a5e", "#ffc25a", "#ff7a6e", "#d8255f"].map(rgb); field(g, (x, y) => ramp(A, (y / S + 0.03 * sin(x / S * TAU * 2) + 1) % 1));
    for (let i = 0; i < 84; i++) { const r = i < 12 ? 11 + R() * 7 : 2 + R() * 6; at(g, R() * S, R() * S, r + 2, q => { q.fillStyle = radial(q, 0, 0, r, [[0, "rgba(255,255,255,.05)"], [0.7, "rgba(255,240,220,.18)"], [1, "rgba(255,250,240,.8)"]]); q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fill(); q.strokeStyle = "rgba(255,255,255,.75)"; q.lineWidth = r > 9 ? 1.6 : 1; q.stroke(); q.fillStyle = "#fff"; q.beginPath(); q.ellipse(-r * 0.36, -r * 0.42, r * 0.24, r * 0.14, -0.7, 0, TAU); q.fill(); }); }
  },
  s1_partie(g) { // partie infinie : le décor d'un jeu d'arcade défile sur l'arme
    g.fillStyle = "#1a0d3a"; g.fillRect(0, 0, S, S); for (let y = 0; y < S; y += 8) { g.fillStyle = "rgba(120,80,220,.16)"; g.fillRect(0, y, S, 2); }
    const F = { nuage: ["...###....", ".#######..", "##########", "##########"], coeur: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."], bonbon: ["#..####..#", "##########", "##########", "#..####..#"], etoile: ["...#...", "...#...", "#######", ".#####.", ".##.##.", "##...##"], avion: ["#...##....", "##..##....", "##########", "##..###...", ".....##..."], piece: [".####.", "##..##", "#.##.#", "#.##.#", "##..##", ".####."] };
    for (const [k, x, y, s, c, c2] of [["nuage", 8, 14, 5, "#7ae4ff", "#2c7fc4"], ["avion", 84, 18, 5, "#ff7ac0", "#a32c86"], ["etoile", 164, 12, 5, "#ffe36a", "#c4822a"], ["piece", 214, 22, 5, "#ffb84e", "#a8542a"], ["coeur", 22, 82, 5, "#ff5c8a", "#a02058"], ["bonbon", 92, 88, 5, "#6af0c8", "#1f8a7c"], ["nuage", 176, 86, 6, "#f0e6ff", "#7f62c8"], ["piece", 70, 148, 5, "#ffb84e", "#a8542a"], ["avion", 120, 150, 5, "#7ae4ff", "#2c7fc4"], ["coeur", 200, 146, 5, "#ff7ac0", "#a32c86"], ["etoile", 14, 146, 5, "#ffe36a", "#c4822a"]]) { sprite(g, F[k], x + 3, y + 3, s, c2); sprite(g, F[k], x, y, s, c); }
    for (let x = 0; x < S; x += 16) { const h = 16 + 8 * floor(2 + 1.6 * sin(x / S * TAU * 2) + 1.2 * cos(x / S * TAU * 3)); g.fillStyle = "#5a2cc0"; g.fillRect(x, S - h, 16, h); g.fillStyle = "#ff7ac0"; g.fillRect(x, S - h, 16, 5); g.fillStyle = "#3a1a86"; g.fillRect(x + 4, S - h + 12, 5, 5); g.fillRect(x + 10, S - 10, 4, 4); }
    g.fillStyle = "#fff"; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % S & ~3, (i * 61) % 190 & ~3, 2, 2);
  },
  s1_coffre(g) { // chambre forte : acier brossé, cadran gravé, verrous de laiton
    field(g, (x, y) => { const n = 0.5 + 0.25 * sin(y * 2.7) + 0.15 * sin(y * 7.1 + 1) + 0.1 * sin(y * 13.3), k = 74 + 26 * n + 16 * sin(x / S * TAU + y / S * TAU); return [k * 0.95, k * 0.98, k * 1.18]; });
    const plate = (x, y, w, h) => { g.fillStyle = "rgba(12,10,28,.75)"; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = "rgba(180,190,220,.35)"; g.fillRect(x, y, w, h); g.fillStyle = "rgba(40,44,70,.82)"; g.fillRect(x + 2, y + 2, w - 2, h - 2); };
    plate(8, 8, 112, 112); plate(136, 136, 112, 112); g.fillStyle = "rgba(10,8,24,.8)"; g.fillRect(126, 0, 4, S); g.fillRect(0, 126, S, 4); g.fillStyle = "rgba(200,210,240,.4)"; g.fillRect(130, 0, 1.5, S); g.fillRect(0, 130, S, 1.5);
    const gold = (q, r) => radial(q, 0, 0, r, [[0, "#fff2c0"], [0.45, "#e9b04a"], [1, "#8a5a1e"]], -r * 0.3, -r * 0.4), dial = q => { disc(q, 2, 4, 47, "rgba(0,0,0,.5)"); disc(q, 0, 0, 46, "#8a5a1e"); q.fillStyle = gold(q, 46); q.beginPath(); q.arc(0, 0, 44, 0, TAU); q.fill(); disc(q, 0, 0, 35, "#1b1836"); for (let i = 0; i < 40; i++) { q.save(); q.rotate(i * TAU / 40); q.fillStyle = "#ffe6a8"; q.fillRect(-0.8, -34, 1.6, i % 5 ? 5 : 9); q.restore(); } q.fillStyle = gold(q, 20); q.beginPath(); q.arc(0, 0, 19, 0, TAU); q.fill(); for (let i = 0; i < 3; i++) { q.save(); q.rotate(i * TAU / 3 + 0.4); q.fillStyle = "#c98f3e"; q.fillRect(-3, -26, 6, 26); disc(q, 0, -26, 4.5, "#ffe6a8"); q.restore(); } disc(q, 0, 0, 7, "#fff2c0"); };
    at(g, 64, 64, 56, dial); at(g, 192, 192, 56, dial);
    for (const [x, y] of [[144, 24], [144, 74], [16, 152], [16, 202]]) { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(x, y + 4, 96, 24); const l = g.createLinearGradient(0, y, 0, y + 24); [[0, "#8a5a1e"], [0.3, "#fff0bc"], [0.55, "#e0a23e"], [1, "#6e4416"]].forEach(([t, c]) => l.addColorStop(t, c)); g.fillStyle = l; g.fillRect(x, y, 92, 24); g.fillStyle = "#23203f"; for (const d of [16, 70]) g.fillRect(x + d, y - 4, 9, 34); }
    for (const [x, y] of [[16, 16], [112, 16], [16, 112], [112, 112], [144, 144], [240, 144], [144, 240], [240, 240]]) { disc(g, x + 1, y + 1.5, 5, "rgba(0,0,0,.5)"); g.save(); g.translate(x, y); g.fillStyle = gold(g, 5); g.beginPath(); g.arc(0, 0, 4.6, 0, TAU); g.fill(); g.restore(); }
  },
  s1_miel(g, R) { // miel d'altitude : alvéoles gorgées de lumière
    const nx = 6, ny = 6, w = S / nx, h = S / ny, K = rgb("#a4520f"), L = rgb("#ffd777"), A = ["#fff3b4", "#ffc83c", "#f08a1a", "#c55a10"].map(rgb), fill = Array.from({ length: 36 }, () => R());
    field(g, (x, y) => {
      let best = 1e9, sec = 1e9, id = 0; const row = floor(y / h); for (let j = row - 1; j <= row + 1; j++) for (let i = -1; i <= nx; i++) { const cx = (i + (j & 1 ? 1 : 0.5)) * w, cy = (j + 0.5) * h, d = hypot(x - cx, (y - cy) * 1.0); if (d < best) { sec = best; best = d; id = ((j + ny) % ny) * nx + (i + nx) % nx; } else if (d < sec) sec = d; }
      const e = sec - best, f = fill[id], rim = step(3.5, 7, e), c = f > 0.3 ? ramp(A, best / 24 * 0.75 + (1 - f) * 0.35) : mix(rgb("#8f430c"), rgb("#d07a1c"), best / 26);
      return mix(e < 2 ? L : mix(L, K, step(0.5, 5, e)), c, rim);
    });
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (fill[j * nx + i] > 0.3) at(g, (i + (j & 1 ? 1 : 0.5)) * w - 6, (j + 0.5) * h - 7, 10, q => { q.fillStyle = "rgba(255,255,240,.85)"; q.beginPath(); q.ellipse(0, 0, 5.4, 2.6, -0.6, 0, TAU); q.fill(); });
  },
  s1_orage(g, R) { // orage sucré : nuées violettes, éclairs qui claquent
    const A = ["#120a30", "#2c1a66", "#5a3aa8", "#a05ac8", "#f29ac8"].map(rgb); field(g, (x, y) => { const n = swirl(x, y, 1.8, 0.9); return ramp(A, step(0.1, 0.95, n) * 0.9 + 0.08 * swirl(y, x, 2.2, 2)); });
    const bolt = (x, y, a, n, w) => { const P = [[x, y]]; for (let i = 0; i < n; i++) { const d = 12 + R() * 14; a += (R() - 0.5) * 1.7; x += sin(a) * d; y += abs(cos(a)) * d; P.push([x, y]); if (w > 2 && R() > 0.58) bolt(x, y, a + (R() > 0.5 ? 0.9 : -0.9), 3, w * 0.5); }
      at(g, 0, 0, S, q => { q.lineJoin = q.lineCap = "round"; for (const [k, c, b] of [[w * 3.4, "rgba(150,120,255,.35)", 12], [w * 1.5, "#cdb8ff", 6], [w * 0.7, "#ffffff", 0]]) { q.shadowColor = "#b79cff"; q.shadowBlur = b; q.lineWidth = k; q.strokeStyle = c; q.beginPath(); P.forEach(p => q.lineTo(p[0], p[1])); q.stroke(); } }); };
    bolt(40, 6, 0.3, 11, 3.4); bolt(150, 40, -0.3, 10, 3); bolt(222, 120, 0.2, 9, 2.6); for (let i = 0; i < 40; i++) at(g, R() * S, R() * S, 4, q => star(q, 1.5 + R() * 2.4, "rgba(255,240,255,.8)", 4, 0.3));
  },
  s1_voielactee(g, R) { // voie lactée : lait de lune et poussière d'étoiles qui dérivent
    const A = ["#0b0b33", "#1d2270", "#4a3bb0", "#b257c8", "#ff9fce", "#fff0d8"].map(rgb); field(g, (x, y) => { const b = 0.5 + 0.5 * sin((x + y) / S * TAU + 1.6 * swirl(x, y, 1.2, 0.4)), n = swirl(x, y, 2.1, 1.7); return ramp(A, clamp(b * b * 0.72 * (0.45 + n) + 0.1 * n)); });
    for (let i = 0; i < 260; i++) { const r = 0.5 + R() * R() * 1.8; at(g, R() * S, R() * S, 3, q => disc(q, 0, 0, r, i % 5 ? "rgba(255,255,255,.88)" : i % 2 ? "#ffd98a" : "#9fe8ff")); }
    for (let i = 0; i < 11; i++) { const r = 6 + R() * 7; at(g, R() * S, R() * S, r * 2, q => { disc(q, 0, 0, r * 1.5, radial(q, 0, 0, r * 1.5, [[0, "rgba(255,255,255,.55)"], [1, "rgba(255,255,255,0)"]])); star(q, r, "#ffffff", 4, 0.13); }); }
  },
  s1_laque(g) { // laque d'éclipse : éventails d'or sur laque noire, lune au cœur
    g.fillStyle = "#0d0a1c"; g.fillRect(0, 0, S, S); const w = S / 4, h = w / 2, gold = g.createLinearGradient(0, -w / 2, 0, w / 2); [[0, "#fff0ba"], [0.4, "#e9af45"], [0.75, "#a86c22"], [1, "#f2c766"]].forEach(([t, c]) => gold.addColorStop(t, c));
    for (let j = -1; j < 10; j++) for (let i = -1; i <= 4; i++) { g.save(); g.translate((i + (j & 1 ? 0.5 : 0)) * w, j * h); g.beginPath(); g.arc(0, 0, w / 2, PI, 0); g.fillStyle = radial(g, 0, 0, w / 2, [[0, "#38245e"], [0.55, "#1b1236"], [1, "#0d0a1c"]]); g.fill(); g.strokeStyle = gold; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, w / 2 - 1.5, PI, 0); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, w / 2 - 6, PI, 0); g.stroke();
      for (let k = 1; k < 10; k++) { const a = PI + k * PI / 10; g.lineWidth = k % 2 ? 1.6 : 0.8; g.beginPath(); g.moveTo(cos(a) * 13, sin(a) * 13); g.lineTo(cos(a) * (w / 2 - 7), sin(a) * (w / 2 - 7)); g.stroke(); if (k % 2) disc(g, cos(a) * (w / 2 - 9.5), sin(a) * (w / 2 - 9.5), 1.7, "#ffe9a8"); }
      g.fillStyle = gold; g.beginPath(); g.arc(0, 0, 11, PI, 0); g.fill(); g.fillStyle = "#0d0a1c"; g.beginPath(); g.arc(3, 0, 8.5, PI, 0); g.fill(); g.restore(); }
  },
  s1_mirage(g) { // mirage irisé : la lumière glisse comme sur une bulle de savon
    field(g, (x, y) => { const p = (swirl(x, y, 1.7, 0.2) * 1.6 + (x + y) / S) * TAU, l = 0.8 + 0.2 * sin(p * 3 + 1); return [(190 + 65 * cos(p)) * l + 20, (178 + 66 * cos(p - 2.1)) * l + 18, (205 + 50 * cos(p - 4.2)) * l + 22].map(v => min(255, v)); });
  },
};

// Défilement [largeurs d'image par seconde] et battement de lumière [rythme, plancher, plafond] des motifs vivants.
const LIVE = {
  s1_sirop: { scroll: [0.012, -0.11], beat: [1.6, 0.16, 0.24] }, s1_partie: { scroll: [0.14, 0], pixel: 64, beat: [3.2, 0.5, 0.68] },
  s1_voielactee: { scroll: [0.018, 0.01], beat: [0.9, 0.5, 0.78] }, s1_mirage: { scroll: [0.05, 0.035], beat: [0.7, 0.1, 0.2] },
  s1_orage: { scroll: [0.012, 0], storm: true }, s1_miel: { beat: [1.1, 0.16, 0.42] }, s1_laque: { beat: [0.8, 0.12, 0.34] },
};
/** Image d'un motif, prête à servir de texture ou de pastille. */
export function atelierMotif(id) {
  const c = document.createElement("canvas"); c.width = c.height = S;
  PAINT[id](c.getContext("2d"), seeded([...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7))); return c;
}
/** Pose le motif à sa vraie taille sur une pièce d'arme (triangles séparés) : chaque facette reçoit l'image de face, sans étirement. */
export function atelierWrap(geo, size = 0.19) {
  const p = geo.attributes.position.array, n = p.length / 3, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 3) {
    const a = i * 3, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2];
    const X = uy * vz - uz * vy, Z = ux * vy - uy * vx, nx = abs(X), ny = abs(uz * vx - ux * vz), nz = abs(Z), side = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2, way = side === 0 ? (X > 0 ? -1 : 1) : side === 2 && Z < 0 ? -1 : 1;
    for (let k = 0; k < 3; k++) { const q = a + k * 3, o = (i + k) * 2; uv[o] = way * p[q + (side === 2 ? 0 : 2)] / size + 0.5; uv[o + 1] = p[q + (side === 1 ? 0 : 1)] / size + 0.62; }
  }
  geo.setAttribute("uv", new geo.attributes.position.constructor(uv, 2)); return geo;
}
/** Donne vie à une matière : l'image glisse et la lumière bat, au moment du dessin, sans aucune allocation. */
export function atelierLife(mat, id) {
  if (mat.map) mat.map.anisotropy = 4; mat.userData.atelier = true;
  const L = LIVE[id]; if (!L) return mat; const map = mat.map;
  mat.onBeforeRender = () => {
    const t = performance.now() / 1000;
    if (L.scroll) { let x = t * L.scroll[0] % 1; const y = t * L.scroll[1] % 1; if (L.pixel) x = floor(x * L.pixel) / L.pixel; map.offset.set(x, y); }
    if (L.beat) mat.emissiveIntensity = L.beat[1] + (L.beat[2] - L.beat[1]) * (0.5 + 0.5 * sin(t * L.beat[0]));
    else if (L.storm) { const k = t % 3.7, f = k < 0.09 || (k > 0.16 && k < 0.24) ? 1 : k < 0.7 ? 0.55 * (0.7 - k) : 0; mat.emissiveIntensity = 0.3 + 1.1 * f; }
  };
  return mat;
}

// Vague 3 : les motifs des lots vivent dans vague3/motifs*.js et peignent avec les mêmes outils.
export { S, clamp, step, rgb, mix, ramp, seeded, field, swirl, at, disc, round, radial, star, flower, sprite };
/** Ajoute des motifs : peintures { id(g, R) { … } }, vivants { id: { scroll, beat } }. */
export function ajouteMotifs(peintures, vivants) { Object.assign(PAINT, peintures); Object.assign(LIVE, vivants); }
