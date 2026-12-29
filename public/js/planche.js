// Planche d'images des intérieurs et des rues : rayons garnis, affiches, écrans, tapis, façades d'appareils.
// Tout est dessiné ici, une seule fois, puis gardé sur le disque. Une image = un rectangle à deux triangles dans le décor.
import P from "../../shared/planche.js";

const F = "Segoe UI, Arial, sans-serif", TAU = Math.PI * 2;
const seeded = a => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const B = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const A = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const O = (g, x, y, r, c, ry = r, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, rot, 0, TAU); g.fill(); };
const PL = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const TR = (g, pts, c, l = 2) => { g.strokeStyle = c; g.lineWidth = l; g.lineJoin = g.lineCap = "round"; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const T = (g, s, x, y, px, c, a = "center", w = 700, max) => { g.font = w + " " + px + "px " + F; g.textAlign = a; g.textBaseline = "middle"; g.fillStyle = c; g.fillText(s, x, y, max); };
const D = (g, x0, y0, x1, y1, ...s) => { const d = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => d.addColorStop(i / (s.length - 1), c)); return d; };
const pick = (r, l) => l[Math.floor(r() * l.length)];
/** Volume d'un objet posé sur un rayon : un bord clair à gauche, un bord sombre à droite. */
const relief = (g, x, y, w, h) => { B(g, x, y, Math.max(1, w * .12), h, "#ffffff2e"); B(g, x + w * .82, y, w * .18, h, "#0000003a"); };
const lignes = (g, x, y, w, n, pas, c, r, ep = 1.5) => { for (let i = 0; i < n; i++) B(g, x, y + i * pas, w * (.62 + r() * .38), ep, c); };
const fondRayon = (g, w, h, c = "#1d1a18") => { g.fillStyle = D(g, 0, 0, 0, h, "#0b0a0a", c); g.fillRect(0, 0, w, h); };

const VIVES = ["#e4523c", "#f2a53a", "#3f86c9", "#4aa86a", "#8a5cc0", "#e87fa8", "#f0d24c", "#2f6f7e", "#f6f1e4", "#c23a55"];
function livres(g, w, h, r, pal) {
  fondRayon(g, w, h, "#2a1d14"); let x = 2;
  while (x < w - 8) {
    if (r() < .07 && w - x > 60) { let y = h; for (let k = 0; k < 4; k++) { const t = 9 + r() * 8, l = 34 + r() * 14; y -= t; B(g, x + r() * 4, y, l, t - 1, pick(r, pal)); B(g, x + 6, y + t * .3, l * .5, 2, "#f4e6c388"); } x += 56; continue; }
    const t = 8 + r() * 15, k = h * (.68 + r() * .27), c = pick(r, pal), y = h - k; B(g, x, y, t, k, c); relief(g, x, y, t, k);
    if (r() < .55) { B(g, x, y + 7, t, 2, "#e9cf8f"); B(g, x, y + k - 13, t, 2, "#e9cf8f"); }
    g.save(); g.translate(x + t / 2, y + k * .5); g.rotate(-Math.PI / 2); B(g, -k * .22, -1.4, k * (.25 + r() * .2), 2.8, r() < .5 ? "#fff4d8cc" : "#1c1a1aaa"); g.restore();
    B(g, x + t, y, 1, k, "#0009"); x += t + 1;
  }
}
/** Rangée d'objets identiques avec une variation : f(x, largeur, i). */
const rangee = (g, w, h, n, f, marge = .06) => { const l = w / n; for (let i = 0; i < n; i++) f(i * l + l * marge, l * (1 - marge * 2), i); };
function boite(g, x, y, w, h, c, r) { B(g, x, y, w, h, c); relief(g, x, y, w, h); A(g, x + w * .12, y + h * .14, w * .76, h * .26, 2, "#fffbe9"); B(g, x + w * .2, y + h * .24, w * (.3 + r() * .3), 2, "#2a2a30"); O(g, x + w / 2, y + h * .66, w * .24, pick(r, VIVES), h * .15); }
function bouteille(g, x, y, w, h, verre, etiq) { const c = x + w / 2; A(g, x + w * .1, y + h * .36, w * .8, h * .64, w * .16, verre); A(g, c - w * .16, y + h * .04, w * .32, h * .42, w * .08, verre); B(g, c - w * .18, y, w * .36, h * .08, etiq); B(g, x + w * .1, y + h * .58, w * .8, h * .26, etiq); B(g, x + w * .2, y + h * .66, w * .5, 2, "#0007"); B(g, x + w * .2, y + h * .42, w * .1, h * .5, "#ffffff55"); }
function conserve(g, x, y, w, h, c, r) { B(g, x, y + 4, w, h - 6, "#aab0b4"); B(g, x, y + h * .2, w, h * .62, c); O(g, x + w / 2, y + 5, w / 2, "#d5dade", 4); O(g, x + w / 2, y + h * .52, w * .27, "#fff6de", h * .17); O(g, x + w / 2, y + h * .52, w * .15, pick(r, VIVES), h * .1); relief(g, x, y + 4, w, h - 5); }
function cagette(g, x, y, w, h, coul, r, n = 26, tige) {
  B(g, x, y, w, h, "#7a5330"); B(g, x + 3, y + 3, w - 6, h - 6, "#38261a");
  for (let i = 0; i < n; i++) { const a = x + 8 + r() * (w - 16), b = y + 8 + (i / n) * (h - 20), q = 7 + r() * 3, c = pick(r, coul); O(g, a + 1, b + 2, q, "#0006"); O(g, a, b, q, c); O(g, a - q * .3, b - q * .35, q * .28, "#ffffff70"); if (tige) B(g, a - .7, b - q - 1, 1.6, 4, tige); }
  B(g, x, y + h - 9, w, 9, "#a87a4a"); B(g, x, y + h - 9, w, 1.5, "#d8ab76"); A(g, x + w / 2 - 13, y + h - 13, 26, 13, 2, "#fdf6dc"); T(g, (1 + Math.floor(r() * 8)) + ",50", x + w / 2, y + h - 6, 9, "#c23a2c");
}
const affiche = (g, w, h, fond) => { g.fillStyle = fond; g.fillRect(0, 0, w, h); };
const bordPapier = (g, w, h) => { g.strokeStyle = "#0003"; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); };
function cadre(g, w, h, c, f) { B(g, 0, 0, w, h, c); B(g, 0, 0, w, 3, "#ffffff40"); B(g, 0, h - 3, w, 3, "#0005"); B(g, 7, 7, w - 14, h - 14, "#efe6d2"); g.save(); g.beginPath(); g.rect(11, 11, w - 22, h - 22); g.clip(); g.translate(11, 11); f(g, w - 22, h - 22); g.restore(); }
function ecran(g, w, h, f) { B(g, 0, 0, w, h, "#07090c"); g.save(); g.beginPath(); g.rect(4, 4, w - 8, h - 8); g.clip(); g.translate(4, 4); f(g, w - 8, h - 8); g.restore(); g.fillStyle = D(g, 0, 0, w, h, "#ffffff22", "#ffffff00", "#ffffff00"); g.fillRect(4, 4, w - 8, h - 8); }
const montagnes = (g, w, h, y, c, r, a = 18) => { const p = [[0, h]]; for (let i = 0; i <= 9; i++) p.push([i * w / 9, y + (i % 2 ? -a : a) * (.5 + r() * .8)]); p.push([w, h]); PL(g, p, c); };
const bonhomme = (g, x, y, k, peau, habit, cheveux) => { PL(g, [[x - 22 * k, y + 52 * k], [x - 15 * k, y + 19 * k], [x + 15 * k, y + 19 * k], [x + 22 * k, y + 52 * k]], habit); B(g, x - 4 * k, y + 9 * k, 8 * k, 12 * k, peau); O(g, x, y, 11 * k, peau, 13 * k); PL(g, [[x - 12 * k, y - 1 * k], [x - 10 * k, y - 14 * k], [x, y - 17 * k], [x + 11 * k, y - 13 * k], [x + 12 * k, y]], cheveux); };
function moquette(g, w, h, a, b, c, motif) { B(g, 0, 0, w, h, a); g.strokeStyle = b; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); g.strokeStyle = c; g.lineWidth = 2; g.strokeRect(15, 15, w - 30, h - 30); motif(); for (let x = 2; x < w; x += 5) { B(g, x, 0, 2, 4, "#efe4c8"); B(g, x, h - 4, 2, 4, "#efe4c8"); } }
function trame(g, w, h, r, n = 900, a = "#00000018", b = "#ffffff14") { for (let i = 0; i < n; i++) B(g, r() * w, r() * h, 1 + r() * 2, 1, i % 2 ? a : b); }
function devanture(g, w, h, nuit, f) { g.fillStyle = D(g, 0, 0, 0, h, nuit[0], nuit[1]); g.fillRect(0, 0, w, h); f(); g.fillStyle = D(g, 0, 0, w * .7, h, "#ffffff3c", "#ffffff08", "#ffffff26"); g.fillRect(0, 0, w, h); PL(g, [[w * .12, 0], [w * .3, 0], [w * .1, h], [0, h], [0, h * .6]], "#ffffff12"); g.strokeStyle = "#2b2f36"; g.lineWidth = 8; g.strokeRect(0, 0, w, h); B(g, w / 2 - 2, 0, 4, h, "#2b2f36"); }
function croisee(g, w, h, f) { B(g, 0, 0, w, h, "#e8e2d4"); g.save(); g.beginPath(); g.rect(8, 8, w - 16, h - 16); g.clip(); f(); g.restore(); B(g, w / 2 - 3, 6, 6, h - 12, "#e8e2d4"); B(g, 6, h * .36, w - 12, 5, "#e8e2d4"); B(g, 0, h - 7, w, 7, "#b9b1a0"); g.strokeStyle = "#0003"; g.lineWidth = 2; g.strokeRect(8, 8, w - 16, h - 16); }
function borne(g, w, h, f) { ecran(g, w, h, (g, w, h) => { f(g, w, h); for (let y = 0; y < h; y += 3) B(g, 0, y, w, 1, "#0002"); }); }
function distributeur(g, w, h, r, c, titre) {
  B(g, 0, 0, w, h, c); relief(g, 0, 0, w, h); A(g, 8, 8, w - 16, 36, 4, "#ffffffee"); T(g, titre, w / 2, 27, 21, c, "center", 900, w - 26);
  B(g, 8, 50, w - 50, 192, "#0c1520"); g.fillStyle = D(g, 8, 50, 8, 242, "#dff3ff55", "#dff3ff18"); g.fillRect(8, 50, w - 50, 192);
  for (let j = 0; j < 5; j++) {
    rangee(g, w - 54, 30, 6, (x, l) => { const col = pick(r, VIVES); if (j < 3) { A(g, 10 + x, 56 + j * 38, l, 28, 3, col); B(g, 10 + x + 2, 60 + j * 38, 2, 20, "#fff8"); } else { A(g, 10 + x, 58 + j * 38, l, 25, 2, col); B(g, 11 + x, 66 + j * 38, l - 2, 6, "#fff7"); } });
    B(g, 8, 86 + j * 38, w - 50, 3, "#c9d3da");
  }
  B(g, w - 38, 54, 30, 40, "#10161c"); T(g, "2B", w - 23, 66, 12, "#7dffb0"); for (let i = 0; i < 12; i++) A(g, w - 36 + (i % 3) * 10, 100 + Math.floor(i / 3) * 11, 8, 8, 2, "#e5e9ec"); B(g, w - 34, 152, 22, 5, "#0b0e11"); B(g, w - 34, 166, 22, 16, "#2a333b");
  A(g, 14, 254, w - 28, 40, 4, "#11161b"); B(g, 18, 258, w - 36, 6, "#33404a"); T(g, "POUSSEZ", w / 2, 282, 11, "#8fa0ac");
}

// ---------- Rayons et vitrines ----------
const RAYONS = {
  uni: (g, w, h) => B(g, 0, 0, w, h, "#fff"),
  livres1: (g, w, h, r) => livres(g, w, h, r, ["#7a2f2a", "#2e4a63", "#3f5b3a", "#b08a44", "#5a3a5e", "#c9b48a", "#23323c", "#8e5a34"]),
  livres2: (g, w, h, r) => livres(g, w, h, r, ["#e4523c", "#3f86c9", "#f0d24c", "#4aa86a", "#f4efe2", "#8a5cc0", "#e87fa8", "#2c3440"]),
  classeurs(g, w, h, r) {
    fondRayon(g, w, h);
    rangee(g, w, h, 11, (x, l) => { const c = pick(r, ["#c8473c", "#3c6fa6", "#3a8a5c", "#e0a63a", "#4a4f57"]); B(g, x, 8, l, h - 8, c); relief(g, x, 8, l, h - 8); B(g, x + 3, 22, l - 6, 40, "#fbf7ea"); lignes(g, x + 5, 28, l - 10, 4, 8, "#555", r); O(g, x + l / 2, h - 22, 5, "#14161a"); O(g, x + l / 2, h - 22, 3, "#5a616a"); }, .03);
  },
  revues(g, w, h, r) {
    B(g, 0, 0, w, h, "#3c2d22"); const noms = ["AILES", "MOTEUR", "JARDIN", "CIEL", "PIXEL", "CUISINE", "STYLE", "FOOT", "SCIENCE", "ROCK", "MER", "CHATS"];
    for (let i = 0; i < 12; i++) {
      const x = 6 + (i % 4) * 61, y = 4 + Math.floor(i / 4) * 83, c = pick(r, VIVES); B(g, x + 2, y + 3, 55, 74, "#0006"); B(g, x, y, 55, 74, c); g.fillStyle = D(g, x, y, x, y + 74, "#ffffff40", "#00000030"); g.fillRect(x, y, 55, 74);
      g.save(); g.beginPath(); g.rect(x, y, 55, 74); g.clip(); if (i % 3) bonhomme(g, x + 30, y + 40, .8, pick(r, ["#e8b996", "#8a5a3c", "#f3d3b4"]), pick(r, VIVES), pick(r, ["#2a1a12", "#d8a640", "#7a3a22"])); else { O(g, x + 30, y + 44, 18, pick(r, VIVES)); O(g, x + 24, y + 38, 6, "#fff9"); } g.restore();
      B(g, x, y, 55, 15, "#fffdf4"); T(g, noms[i], x + 27, y + 8, 12, "#1c1c22", "center", 900, 51); lignes(g, x + 4, y + 58, 26, 3, 5, "#fffd", r); B(g, 0, y + 78, w, 5, "#6a4d38");
    }
  },
  conserves(g, w, h, r) { fondRayon(g, w, h); for (const y of [2, h / 2 + 2]) rangee(g, w, h / 2, 9, (x, l) => conserve(g, x, y, l, h / 2 - 3, pick(r, ["#c8342c", "#2f7a4a", "#d98a24", "#2f5f9a", "#7a3a7a"]), r)); },
  bocaux(g, w, h, r) {
    fondRayon(g, w, h, "#2c241d");
    rangee(g, w, h, 8, (x, l) => { const c = pick(r, ["#b8482a", "#7a8a2c", "#d9a03a", "#8a2f4a", "#c9b27a", "#4a2a1c"]); A(g, x, 34, l, h - 36, 6, "#cfdde0"); A(g, x + 2, 46, l - 4, h - 50, 5, c); for (let i = 0; i < 9; i++) O(g, x + 5 + r() * (l - 10), 54 + r() * (h - 64), 2.6, "#ffffff2c"); A(g, x + 1, 26, l - 2, 12, 3, pick(r, ["#b03a2e", "#d8d2c0", "#3a6a4a"])); A(g, x + 4, h - 44, l - 8, 20, 2, "#fbf3da"); B(g, x + 7, h - 36, l - 15, 2, "#5a4a3a"); B(g, x + 3, 42, 3, h - 52, "#ffffff70"); });
  },
  bouteilles(g, w, h, r) { fondRayon(g, w, h, "#241c18"); rangee(g, w, h, 11, (x, l) => { const k = 6 + r() * 18; bouteille(g, x, k, l, h - k, pick(r, ["#2f5a34", "#5a2a1a", "#7d9aa0", "#1d3a2c", "#8a5a1c"]), pick(r, ["#f4e8c8", "#c23a2c", "#e8c24a", "#ffffff"])); }); },
  paquets(g, w, h, r) { fondRayon(g, w, h); rangee(g, w, h, 7, (x, l) => { const k = 10 + r() * 12; boite(g, x, k, l, h - k, pick(r, VIVES), r); }, .02); },
  boissons(g, w, h, r) {
    g.fillStyle = D(g, 0, 0, 0, h, "#d8f0ff", "#8fb6cc"); g.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j++) {
      const y = j * 63;
      rangee(g, w, 60, j % 2 ? 12 : 9, (x, l) => { const c = pick(r, VIVES); if (j % 2) { A(g, x, y + 24, l, 34, 3, c); O(g, x + l / 2, y + 25, l / 2, "#dfe5e8", 2.5); B(g, x + l * .3, y + 32, l * .4, 14, "#ffffffb0"); relief(g, x, y + 24, l, 34); } else bouteille(g, x, y + 4, l, 55, pick(r, ["#7fc0da", "#4a2a1a", "#d97a2a", "#5aa84a"]), c); });
      B(g, 0, y + 58, w, 5, "#f3f8fa"); B(g, 0, y + 61, w, 2, "#6a8494");
    }
  },
  surgeles(g, w, h, r) {
    g.fillStyle = D(g, 0, 0, 0, h, "#eaf7ff", "#a9cfe2"); g.fillRect(0, 0, w, h);
    for (const y of [4, 62]) rangee(g, w, 56, 6, (x, l) => { const c = pick(r, ["#3a78b8", "#3f9a6a", "#c8504a", "#6a5ab0"]); A(g, x, y, l, 53, 3, c); B(g, x, y, l, 14, "#f6fbff"); O(g, x + l / 2, y + 33, l * .3, pick(r, ["#8fce6a", "#f0b04a", "#f4d9c0", "#e88a7a"]), 12); lignes(g, x + 4, y + 5, l - 10, 2, 4, "#2a4a6a", r); });
    for (let i = 0; i < 120; i++) B(g, r() * w, r() * h, 2, 1, "#ffffff80");
  },
  fruits(g, w, h, r) { cagette(g, 0, 0, w / 3, h, ["#d83a2c", "#c22a24", "#e85a3a"], r, 26, "#4a3320"); cagette(g, w / 3, 0, w / 3, h, ["#f39a2a", "#ffb03c", "#ee8420"], r); cagette(g, w * 2 / 3, 0, w / 3, h, ["#f2d94c", "#e8c838", "#c8d850"], r); },
  legumes(g, w, h, r) { cagette(g, 0, 0, w / 3, h, ["#5a9a3a", "#7ab84c", "#3f7a2c"], r, 20); cagette(g, w / 3, 0, w / 3, h, ["#e8742a", "#f08a3c"], r, 24, "#4f8a3a"); cagette(g, w * 2 / 3, 0, w / 3, h, ["#6a2f6a", "#7d3f80", "#c23a2c"], r, 22, "#3f6a2c"); },
  pains(g, w, h, r) {
    g.fillStyle = D(g, 0, 0, 0, h, "#4a3424", "#7a573a"); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { g.save(); g.translate(14 + i * 13, 62); g.rotate(-.12 + r() * .1); A(g, -6, -56, 12, 116, 6, pick(r, ["#c98a44", "#d79a50", "#b87836"])); for (let k = 0; k < 6; k++) TR(g, [[-4, -42 + k * 17], [4, -50 + k * 17]], "#f0cd8c", 2.4); g.restore(); }
    for (const y of [34, 88]) for (let i = 0; i < 4; i++) { const x = 146 + i * 30; O(g, x + 1, y + 3, 14, "#0005", 12); O(g, x, y, 14, pick(r, ["#c27f3c", "#d2924c"]), 12); TR(g, [[x - 7, y - 3], [x + 7, y - 5]], "#f3d59a", 2.4); TR(g, [[x - 6, y + 3], [x + 7, y + 1]], "#f3d59a", 2.4); }
  },
  gateaux(g, w, h, r) {
    g.fillStyle = D(g, 0, 0, 0, h, "#fff6ea", "#f3dcc6"); g.fillRect(0, 0, w, h);
    for (const y of [54, 114]) {
      B(g, 0, y, w, 4, "#c9b39a");
      for (let i = 0; i < 7; i++) {
        const x = 19 + i * 36, k = Math.floor(r() * 4), c = pick(r, ["#f7a8c0", "#8a4a2c", "#fff2dc", "#f2c14c", "#c23a55"]);
        if (k === 0) { B(g, x - 14, y - 26, 28, 26, "#e8c48c"); B(g, x - 14, y - 26, 28, 8, c); B(g, x - 14, y - 13, 28, 3, "#fff"); O(g, x, y - 30, 4, "#d8283c"); }
        else if (k === 1) { PL(g, [[x - 11, y], [x - 14, y - 15], [x + 14, y - 15], [x + 11, y]], "#d8a05a"); O(g, x, y - 18, 14, c, 9); O(g, x - 3, y - 24, 8, c, 6); O(g, x, y - 30, 3.4, "#d8283c"); }
        else if (k === 2) { A(g, x - 16, y - 13, 32, 13, 6, "#c98a44"); A(g, x - 13, y - 15, 26, 7, 4, c); }
        else { O(g, x, y - 12, 13, c, 12); O(g, x, y - 12, 4.6, "#f3dcc6"); for (let q = 0; q < 8; q++) B(g, x - 10 + r() * 20, y - 21 + r() * 16, 3, 1.6, pick(r, VIVES)); }
      }
    }
  },
  bonbons(g, w, h, r) { fondRayon(g, w, h, "#5a3444"); rangee(g, w, h, 7, (x, l) => { A(g, x, 22, l, h - 24, 8, "#e6f2f4"); for (let i = 0; i < 46; i++) O(g, x + 4 + r() * (l - 8), 40 + r() * (h - 50), 3.6, pick(r, VIVES)); A(g, x + 3, 12, l - 6, 13, 4, "#e4523c"); O(g, x + l / 2, 10, 4, "#f6d24c"); B(g, x + 3, 30, 3, h - 42, "#ffffffa0"); }); },
  medocs(g, w, h, r) {
    g.fillStyle = D(g, 0, 0, 0, h, "#b9cbca", "#eef5f4"); g.fillRect(0, 0, w, h);
    for (const y of [4, 62]) {
      let x = 3;
      while (x < w - 22) {
        const l = 18 + r() * 24, k = 34 + r() * 20, c = pick(r, ["#2f8f6a", "#2f7fbf", "#d8483c", "#e8a23a", "#6a5ab0", "#3fb0b0"]), b = y + 54;
        B(g, x, b - k, l, k, "#fdfefe"); B(g, x, b - k, l, k * .3, c); B(g, x + l * .14, b - k * .52, l * .56, 2, "#334"); B(g, x + l * .14, b - k * .36, l * .36, 2, "#99a");
        if (r() < .4) { B(g, x + l - 9, b - 11, 2.4, 7, c); B(g, x + l - 11.4, b - 8.7, 7, 2.4, c); } B(g, x + l, b - k, 1.5, k, "#0002"); x += l + 2;
      }
      B(g, 0, y + 54, w, 3, "#a9bcbb");
    }
  },
  flacons(g, w, h, r) { fondRayon(g, w, h, "#39444c"); rangee(g, w, h, 12, (x, l) => { const c = pick(r, VIVES), k = 62 + r() * 34; A(g, x, h - k, l, k, 4, c); A(g, x + l * .25, h - k - 13, l * .5, 14, 2, "#f2f4f5"); B(g, x + 2, h - k * .62, l - 4, k * .3, "#fffc"); relief(g, x, h - k, l, k); }); },
  peintures(g, w, h, r) { fondRayon(g, w, h, "#3a3a3a"); for (const y of [2, 62]) rangee(g, w, 58, 7, (x, l) => { const c = pick(r, VIVES); B(g, x, y + 8, l, 48, "#b9bfc4"); B(g, x, y + 20, l, 26, "#f4f4f0"); O(g, x + l / 2, y + 33, 10, c); O(g, x + l / 2, y + 9, l / 2, "#dde2e5", 5); O(g, x + l / 2, y + 9, l * .38, c, 3.4); PL(g, [[x + l * .6, y + 9], [x + l * .75, y + 9], [x + l * .7, y + 26]], c); relief(g, x, y + 8, l, 48); }); },
  outils(g, w, h, r) {
    B(g, 0, 0, w, h, "#c9a877"); for (let y = 8; y < h; y += 14) for (let x = 8; x < w; x += 14) O(g, x, y, 1.7, "#6a5236");
    const acier = "#8d969d", bois = "#7a4a26", rouge = "#c23a2c", mart = (x, y) => { B(g, x - 3, y, 7, 74, bois); A(g, x - 17, y - 8, 36, 14, 3, acier); }; mart(32, 22); mart(70, 24);
    for (const [x, k] of [[106, 74], [126, 64], [144, 54], [160, 46]]) { B(g, x - 3, 24, 7, k, acier); O(g, x, 22, 9, acier); O(g, x, 22, 4, "#c9a877"); O(g, x, 24 + k, 8, acier); PL(g, [[x - 4, 34 + k], [x + 4, 34 + k], [x + 2, 24 + k], [x - 2, 24 + k]], "#c9a877"); }
    for (let i = 0; i < 4; i++) { const x = 188 + i * 15; B(g, x - 1.5, 44, 3, 44, acier); A(g, x - 5, 16, 10, 30, 4, pick(r, [rouge, "#e8a23a", "#2f6fae"])); }
    PL(g, [[16, 134], [116, 124], [116, 134], [20, 152]], "#b9c2c8"); for (let x = 20; x < 112; x += 6) PL(g, [[x, 150 - (x - 20) * .17], [x + 3, 156 - (x - 20) * .17], [x + 6, 149 - (x - 20) * .17]], "#b9c2c8"); A(g, 108, 118, 34, 30, 8, bois); O(g, 124, 133, 8, "#c9a877");
    O(g, 186, 142, 24, "#e8a23a"); O(g, 186, 142, 11, "#c9a877"); O(g, 226, 150, 15, "#23262a"); O(g, 226, 150, 7, "#c9a877"); B(g, 0, 176, w, 5, "#6a4a2c");
    rangee(g, w, 66, 9, (x, l) => { const c = pick(r, [rouge, "#2f6fae", "#3a8a5c", "#e8a23a"]); A(g, x, 196, l, 54, 2, c); B(g, x + 3, 214, l - 6, 14, "#fff9"); });
  },
  tiroirs(g, w, h, r) { B(g, 0, 0, w, h, "#5a6570"); for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) { const x = 3 + i * 28, y = 3 + j * 24; B(g, x, y, 26, 22, "#7d8a96"); B(g, x + 1, y + 1, 24, 13, "#c5d2da"); for (let k = 0; k < 7; k++) B(g, x + 3 + r() * 18, y + 4 + r() * 8, 3, 2, pick(r, ["#6a5a3a", "#8d969d", "#c9a23a"])); A(g, x + 8, y + 15, 10, 4, 2, "#e8edf0"); } },
  jouets(g, w, h, r) {
    fondRayon(g, w, h, "#3c4a6a"); const ours = (x, c) => { O(g, x, 94, 18, c, 21); O(g, x, 64, 15, c); O(g, x - 11, 52, 6, c); O(g, x + 11, 52, 6, c); O(g, x, 69, 7, "#f4e2c4", 6); O(g, x - 5, 61, 2, "#1a1210"); O(g, x + 5, 61, 2, "#1a1210"); O(g, x, 66, 2.4, "#1a1210"); }; ours(26, "#a8703c"); ours(226, "#e8a8b8");
    for (let i = 0; i < 6; i++) { const x = 56 + (i % 3) * 22, y = 94 - Math.floor(i / 3) * 22; B(g, x, y, 21, 21, pick(r, VIVES)); T(g, "ABCDEF"[i], x + 10, y + 11, 14, "#fff", "center", 900); }
    O(g, 146, 96, 20, "#e4523c"); g.save(); g.beginPath(); g.arc(146, 96, 20, 0, TAU); g.clip(); B(g, 126, 90, 40, 12, "#fff"); g.restore(); B(g, 172, 92, 32, 14, "#3f86c9"); B(g, 178, 80, 16, 13, "#f0d24c"); O(g, 179, 107, 6, "#1b1b1f"); O(g, 197, 107, 6, "#1b1b1f"); PL(g, [[132, 60], [146, 10], [160, 60]], "#8a5cc0");
  },
  disques(g, w, h, r) { B(g, 0, 0, w, h, "#4a3323"); for (let i = 0; i < 4; i++) { const x = 5 + i * 63, c = pick(r, VIVES), c2 = pick(r, VIVES); B(g, x + 2, 34, 58, 58, "#0006"); O(g, x + 34, 40, 27, "#101014"); B(g, x, 34, 58, 58, c); for (let k = 0; k < 4; k++) O(g, x + 29, 63, 24 - k * 6, k % 2 ? c : c2); T(g, ["NOVA", "ROUX", "MIDI", "OUEST"][i], x + 29, 84, 12, "#fff", "center", 900); } B(g, 0, 96, w, 28, "#6a4a30"); B(g, 0, 96, w, 3, "#a87a50"); },
  linge(g, w, h, r) { fondRayon(g, w, h, "#4a4038"); for (const y of [58, 118]) rangee(g, w, 56, 5, (x, l) => { let b = y; for (let k = 0; k < 4; k++) { const c = pick(r, ["#f2ece0", "#a8c4d4", "#e8b8a8", "#b8cfa8", "#d8c890"]); b -= 12; A(g, x, b, l, 12, 5, c); B(g, x + 4, b + 9, l - 8, 1.6, "#0002"); } }); B(g, 0, 58, w, 3, "#8a6a4a"); },
  vetements(g, w, h, r) { g.fillStyle = D(g, 0, 0, 0, h, "#2a2522", "#4a4038"); g.fillRect(0, 0, w, h); B(g, 0, 14, w, 5, "#b9c0c6"); for (let i = 0; i < 13; i++) { const x = 6 + i * 19, c = pick(r, ["#c8473c", "#2f5f8a", "#e8e0d0", "#3a3f48", "#c9a24a", "#5a7a4a", "#a85a7a"]); TR(g, [[x + 9, 15], [x + 9, 24], [x, 34]], "#9aa2a8", 1.6); PL(g, [[x - 2, 34], [x + 16, 30], [x + 20, 44], [x + 17, 150 + r() * 26], [x + 1, 152 + r() * 26]], c); B(g, x + 12, 44, 3, 100, "#0003"); B(g, x + 2, 44, 2, 96, "#ffffff28"); } },
  chaussures(g, w, h, r) {
    fondRayon(g, w, h, "#5a4a3c");
    for (const y of [54, 114]) { B(g, 0, y, w, 4, "#a98c6a"); for (let i = 0; i < 6; i++) { const x = 6 + i * 42, c = pick(r, ["#e4523c", "#f4f1ea", "#23262c", "#3f86c9", "#7a4a2a"]); A(g, x, y - 7, 34, 7, 3, c === "#f4f1ea" ? "#d2cfc6" : "#f4f1ea"); PL(g, [[x + 1, y - 7], [x + 2, y - 26], [x + 13, y - 26], [x + 19, y - 17], [x + 33, y - 13], [x + 34, y - 7]], c); TR(g, [[x + 13, y - 21], [x + 19, y - 15]], "#fff", 1.6); B(g, x + 5, y - 15, 12, 2.4, "#ffffffa0"); } }
  },
  poissons(g, w, h, r) {
    g.fillStyle = D(g, 0, 0, 0, h, "#e8f4f8", "#b5d3dd"); g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) B(g, r() * w, r() * h, 5, 4, i % 2 ? "#ffffffb0" : "#8fb4c440");
    for (let i = 0; i < 10; i++) { const x = 26 + (i % 5) * 50, y = 32 + Math.floor(i / 5) * 56, c = pick(r, ["#7d93a0", "#e8836a", "#5a7a8a", "#c9ced0"]); O(g, x + 2, y + 5, 20, "#0003", 9); O(g, x, y, 20, c, 9); O(g, x, y + 3, 17, "#ffffff66", 4); PL(g, [[x + 16, y], [x + 27, y - 9], [x + 27, y + 9]], c); O(g, x - 13, y - 2, 2.6, "#fff"); O(g, x - 13, y - 2, 1.4, "#111"); TR(g, [[x - 7, y - 6], [x - 8, y + 6]], "#0004", 1.5); }
  },
  sushis(g, w, h, r) {
    B(g, 0, 0, w, h, "#2b1d15");
    for (const y of [34, 90]) {
      A(g, 6, y - 22, w - 12, 44, 5, "#8a5a34"); B(g, 6, y + 14, w - 12, 4, "#5a3820");
      for (let i = 0; i < 8; i++) {
        const x = 24 + i * 30;
        if ((i + (y > 50 ? 1 : 0)) % 2) { A(g, x - 12, y - 8, 24, 16, 6, "#fbf6ec"); A(g, x - 13, y - 13, 26, 11, 5, pick(r, ["#f08a5a", "#e4523c", "#f6c0a8"])); for (let k = 0; k < 3; k++) TR(g, [[x - 8 + k * 7, y - 12], [x - 4 + k * 7, y - 4]], "#fff9", 1.4); }
        else { O(g, x, y - 2, 11, "#16241c"); O(g, x, y - 2, 8.6, "#fbf6ec"); O(g, x, y - 2, 4, pick(r, ["#5aa84a", "#f08a5a", "#f0d24c"])); }
      }
    }
  },
  fromages(g, w, h, r) {
    B(g, 0, 0, w, h, "#5a4030");
    for (const y of [56, 116]) {
      B(g, 0, y, w, 4, "#c9a878");
      for (let i = 0; i < 6; i++) {
        const x = 22 + i * 42, c = pick(r, ["#f2d27a", "#f4ead0", "#e8b04a", "#f0e0b0"]);
        if (i % 3 === 0) { O(g, x, y - 13, 18, "#c98a3a", 13); O(g, x, y - 16, 18, c, 11); }
        else if (i % 3 === 1) { PL(g, [[x - 17, y], [x - 17, y - 21], [x + 18, y - 9], [x + 18, y]], c); for (let k = 0; k < 4; k++) O(g, x - 11 + r() * 20, y - 5 - r() * 7, 2.6, "#c98a3a"); }
        else { B(g, x - 15, y - 17, 30, 17, c); B(g, x - 15, y - 17, 30, 3, "#fff8"); }
      }
    }
  },
  colis(g, w, h, r) {
    B(g, 0, 0, w, h, "#3c3a36"); let y = h;
    for (const k of [58, 64, 60]) { let x = 0; y -= k; while (x < w - 10) { const l = Math.min(w - x, 46 + r() * 40); B(g, x + 1, y + 1, l - 2, k - 2, pick(r, ["#b98a56", "#a87a48", "#c79a64"])); B(g, x + l / 2 - 5, y + 1, 10, k - 2, "#d9bb8a"); A(g, x + 6, y + k - 24, 22, 15, 1, "#fbf8f0"); lignes(g, x + 8, y + k - 20, 16, 3, 4, "#444", r); B(g, x + l - 4, y + 1, 3, k - 2, "#0003"); x += l; } }
  },
};

// ---------- Papiers, affiches, tableaux ----------
const PAPIERS = {
  journal(g, w, h, r) {
    B(g, 0, 0, w, h, "#f1ebdb"); T(g, "LE QUOTIDIEN", w / 2, 20, 23, "#1b1b1e", "center", 900, w - 14); B(g, 8, 34, w - 16, 1.6, "#333"); T(g, "DU CIEL DE SUCRE  ·  ÉDITION DU MATIN", w / 2, 41, 8, "#444", "center", 600, w - 18); B(g, 8, 47, w - 16, 1, "#333");
    T(g, "UN HÉLICOPTÈRE PERD", w / 2, 60, 15, "#1b1b1e", "center", 800, w - 16); T(g, "SES BILLETS EN VOL", w / 2, 76, 15, "#1b1b1e", "center", 800, w - 16);
    g.fillStyle = D(g, 0, 88, 0, 150, "#8d99a3", "#c9ccc8"); g.fillRect(8, 88, 112, 64); O(g, 62, 114, 20, "#3c4248", 8); B(g, 30, 102, 64, 2.4, "#23272b"); B(g, 78, 111, 28, 4, "#3c4248"); for (let i = 0; i < 12; i++) B(g, 20 + r() * 84, 124 + r() * 24, 6, 3, "#e9efe0");
    lignes(g, 126, 90, 54, 11, 6, "#8a857a", r); for (const x of [8, 68, 128]) lignes(g, x, 160, 52, 15, 6, "#8a857a", r);
  },
  journal2(g, w, h, r) {
    B(g, 0, 0, w, h, "#efe9d8"); g.fillStyle = D(g, 0, 0, w, 0, "#0000", "#00000012", "#00000038", "#00000010", "#0000"); g.fillRect(0, 0, w, h); T(g, "SPORTS", 64, 14, 15, "#1b1b1e", "center", 900); T(g, "MÉTÉO", 188, 14, 15, "#1b1b1e", "center", 900);
    B(g, 10, 24, 108, 52, "#9aa39a"); O(g, 46, 50, 9, "#f2f2ee"); bonhomme(g, 84, 46, .5, "#c8a184", "#55606a", "#2a2a2a"); for (const x of [10, 66]) lignes(g, x, 84, 48, 16, 6, "#8f897c", r);
    for (let i = 0; i < 4; i++) { O(g, 146 + i * 28, 42, 8, i % 2 ? "#e2a83a" : "#9aa8b4"); T(g, (12 + i * 3) + "°", 146 + i * 28, 62, 10, "#333"); } for (const x of [134, 190]) lignes(g, x, 84, 48, 16, 6, "#8f897c", r);
  },
  affiche1(g, w, h) {
    affiche(g, w, h, D(g, 0, 0, 0, h, "#2b1446", "#c23a78", "#ffb24a")); O(g, w / 2, 84, 34, "#ffe08a"); for (let i = 0; i < 6; i++) B(g, 0, 84 + i * 7, w, 2 + i * .6, "#c23a78");
    for (const x of [18, 30, 98, 112]) { B(g, x, 74, 4, 60, "#1d0f2e"); for (let a = -2; a <= 2; a++) TR(g, [[x + 2, 74], [x + 2 + a * 9, 64 + Math.abs(a) * 7]], "#1d0f2e", 4); }
    T(g, "LAGON", w / 2, 28, 32, "#fff6d8", "center", 900, w - 16); T(g, "LES VACANCES", w / 2, 150, 14, "#fff6d8"); T(g, "à deux pas du chaos", w / 2, 168, 10, "#ffe3c0", "center", 600); bordPapier(g, w, h);
  },
  affiche2(g, w, h) {
    affiche(g, w, h, "#f4e6c2"); B(g, 0, 0, w, 40, "#c23a2c"); T(g, "GRAND CIRQUE", w / 2, 21, 17, "#fff4d0", "center", 900, w - 12); for (let i = 0; i < 9; i++) PL(g, [[w / 2, 52], [8 + i * 12.5, 124], [20 + i * 12.5, 124]], i % 2 ? "#fff4d0" : "#d8483c");
    B(g, 12, 124, 104, 16, "#2f5f8a"); O(g, w / 2, 50, 5, "#e8b03a"); O(g, w / 2, 112, 13, "#f6d7b8"); O(g, w / 2, 113, 4, "#e4523c"); T(g, "CE SOIR", w / 2, 156, 17, "#c23a2c", "center", 900); T(g, "clowns, fauves et popcorn", w / 2, 174, 9, "#5a3a2a", "center", 600, w - 12); bordPapier(g, w, h);
  },
  affiche3(g, w, h) {
    affiche(g, w, h, D(g, 0, 0, 0, h, "#0c1a2c", "#1d4a62")); O(g, 92, 40, 18, "#f4efd2"); O(g, 86, 36, 16, "#12263a"); PL(g, [[0, 140], [30, 96], [58, 128], [84, 88], [128, 142], [128, 188], [0, 188]], "#081019"); B(g, 52, 104, 20, 36, "#e8c24a"); PL(g, [[48, 104], [62, 88], [76, 104]], "#b9862a");
    T(g, "LA NUIT", w / 2, 66, 23, "#e4523c", "center", 900, w - 10); T(g, "DES PIGEONS", w / 2, 84, 15, "#f4efd2", "center", 800, w - 10); T(g, "AU CINÉMA MERCREDI", w / 2, 166, 10, "#9fc4d0", "center", 700, w - 10); bordPapier(g, w, h);
  },
  affiche4(g, w, h) {
    affiche(g, w, h, "#e84a3c"); O(g, w / 2, 90, 52, "#f8eccc"); A(g, 46, 48, 36, 86, 9, "#7a1f1c"); B(g, 56, 30, 16, 24, "#7a1f1c"); B(g, 54, 26, 20, 7, "#e8c24a"); A(g, 46, 78, 36, 28, 2, "#fff6e0"); T(g, "FIZZ", w / 2, 93, 17, "#e84a3c", "center", 900);
    T(g, "BUVEZ", w / 2, 14, 13, "#fff6e0", "center", 900); T(g, "FIZZ COLA", w / 2, 160, 22, "#fff6e0", "center", 900, w - 10); T(g, "ça pique, c'est bon", w / 2, 178, 9, "#ffe0c8", "center", 600); bordPapier(g, w, h);
  },
  affiche5(g, w, h) {
    affiche(g, w, h, "#fbfaf4"); T(g, "CHAT PERDU", w / 2, 20, 19, "#1c1c22", "center", 900, w - 10); B(g, 18, 36, 92, 82, "#c8dce4"); O(g, 64, 98, 26, "#e8984a", 20); O(g, 64, 72, 17, "#e8984a", 15); PL(g, [[49, 66], [50, 48], [61, 59]], "#e8984a"); PL(g, [[79, 66], [78, 48], [67, 59]], "#e8984a");
    O(g, 58, 70, 3, "#3f7a3a"); O(g, 70, 70, 3, "#3f7a3a"); O(g, 64, 77, 2.4, "#c25a5a"); for (const s of [-1, 1]) TR(g, [[64 + s * 6, 78], [64 + s * 22, 75]], "#fff", 1.4);
    T(g, "« Biscotte »", w / 2, 132, 13, "#1c1c22"); T(g, "Rousse, gourmande,", w / 2, 147, 9.5, "#444", "center", 600); T(g, "déteste les grenades.", w / 2, 158, 9.5, "#444", "center", 600); T(g, "RÉCOMPENSE", w / 2, 175, 13, "#d8372c", "center", 900); bordPapier(g, w, h);
  },
  affiche6(g, w, h) {
    affiche(g, w, h, D(g, 0, 0, 0, h, "#1a1030", "#4a1f6a")); for (let i = 0; i < 9; i++) { g.globalAlpha = .5; PL(g, [[w / 2, 60], [i * 16 - 4, 188], [i * 16 + 8, 188]], VIVES[i]); } g.globalAlpha = 1; O(g, w / 2, 58, 22, "#d8dfe8"); for (let i = -2; i <= 2; i++) TR(g, [[w / 2 + i * 8, 38], [w / 2 + i * 8, 78]], "#6a7488", 1); for (let i = -1; i <= 1; i++) TR(g, [[43, 58 + i * 10], [85, 58 + i * 10]], "#6a7488", 1);
    T(g, "BAL DES", w / 2, 108, 18, "#fff", "center", 900); T(g, "NÉONS", w / 2, 132, 30, "#7af0ff", "center", 900); T(g, "samedi · 23 h", w / 2, 160, 13, "#ffd4f0", "center", 700); bordPapier(g, w, h);
  },
  affiche7(g, w, h) {
    affiche(g, w, h, "#e9f2ec"); B(g, 0, 0, w, 34, "#2f8f6a"); T(g, "LAVEZ-VOUS", w / 2, 18, 17, "#fff", "center", 900, w - 10); PL(g, [[34, 60], [62, 52], [90, 66], [84, 104], [44, 100]], "#f0c4a0"); for (let i = 0; i < 4; i++) A(g, 42 + i * 12, 44 - (i % 3) * 4, 9, 30, 4, "#f0c4a0"); for (let i = 0; i < 16; i++) O(g, 26 + (i * 37) % 80, 82 + (i * 23) % 34, 6, i % 2 ? "#ffffff" : "#bfe4f4");
    T(g, "LES MAINS", w / 2, 134, 18, "#2f8f6a", "center", 900); T(g, "Les vraies victoires", w / 2, 154, 10, "#456", "center", 600); T(g, "commencent au lavabo.", w / 2, 166, 10, "#456", "center", 600); bordPapier(g, w, h);
  },
  affiche8(g, w, h) {
    affiche(g, w, h, "#f2c23c"); O(g, w / 2, 84, 46, "#fff"); PL(g, [[28, 98], [38, 74], [88, 74], [100, 98], [100, 112], [28, 112]], "#23262c"); PL(g, [[42, 84], [47, 77], [80, 77], [86, 84]], "#9fd4ea"); O(g, 44, 112, 9, "#111"); O(g, 86, 112, 9, "#111"); B(g, 54, 64, 22, 10, "#f2c23c"); T(g, "TAXI", 65, 69, 8, "#111", "center", 900);
    T(g, "TAXI ÉTOILE", w / 2, 20, 18, "#23262c", "center", 900, w - 8); T(g, "Partout en ville,", w / 2, 150, 12, "#23262c"); T(g, "même sous les balles.", w / 2, 165, 11, "#23262c", "center", 600); bordPapier(g, w, h);
  },
  tableau1: (g, w, h, r) => cadre(g, w, h, "#6a4326", (g, w, h) => { g.fillStyle = D(g, 0, 0, 0, h, "#7ab4d8", "#f4e4c4"); g.fillRect(0, 0, w, h); montagnes(g, w, h, h * .5, "#6a86a0", r); montagnes(g, w, h, h * .66, "#4a6a5a", r, 10); B(g, 0, h * .8, w, h, "#7a9a4a"); for (let i = 0; i < 7; i++) PL(g, [[10 + i * 24, h * .88], [16 + i * 24, h * .62], [22 + i * 24, h * .88]], "#2f5038"); }),
  tableau2: (g, w, h) => cadre(g, w, h, "#c9a24a", (g, w, h) => { g.fillStyle = D(g, 0, 0, 0, h, "#e8743c", "#ffd48a", "#3a6a8a"); g.fillRect(0, 0, w, h); O(g, w * .62, h * .46, 14, "#fff2c4"); B(g, 0, h * .56, w, h, "#2f5a78"); for (let i = 0; i < 12; i++) B(g, w * .5 + ((i * 29) % 50) - 10, h * .6 + i * 3, 16, 1.6, "#ffe0a0b0"); PL(g, [[40, h * .7], [74, h * .7], [68, h * .8], [46, h * .8]], "#3a2418"); PL(g, [[56, h * .66], [56, h * .24], [76, h * .62]], "#fff8ea"); }),
  tableau3: (g, w, h, r) => cadre(g, w, h, "#23262c", (g, w, h) => { B(g, 0, 0, w, h, "#f2ead8"); for (let i = 0; i < 12; i++) { g.globalAlpha = .85; const c = pick(r, VIVES); if (i % 3 === 0) O(g, r() * w, r() * h, 8 + r() * 16, c); else if (i % 3 === 1) B(g, r() * w, r() * h, 10 + r() * 36, 6 + r() * 20, c); else TR(g, [[r() * w, r() * h], [r() * w, r() * h]], "#1c1c22", 2 + r() * 3); } g.globalAlpha = 1; }),
  tableau4: (g, w, h) => cadre(g, w, h, "#8a6a34", (g, w, h) => { g.fillStyle = D(g, 0, 0, 0, h, "#3c4a3a", "#23281f"); g.fillRect(0, 0, w, h); bonhomme(g, w / 2, h * .42, 1.5, "#e2b48e", "#3a2a3e", "#4a2e1e"); O(g, w / 2 - 6, h * .42, 2, "#1a1210"); O(g, w / 2 + 6, h * .42, 2, "#1a1210"); TR(g, [[w / 2 - 6, h * .5], [w / 2, h * .515], [w / 2 + 6, h * .5]], "#8a3a34", 2); PL(g, [[w / 2 - 12, h * .47], [w / 2, h * .455], [w / 2 + 12, h * .47], [w / 2, h * .48]], "#4a2e1e"); }),
  tableau5: (g, w, h) => cadre(g, w, h, "#7a4a2a", (g, w, h) => { B(g, 0, 0, w, h, "#c9a878"); B(g, 0, h * .62, w, h, "#7a4a2c"); O(g, w * .5, h * .68, 44, "#e8e0d0", 12); for (const [x, y, c] of [[.36, .54, "#d83a2c"], [.46, .48, "#f2b03a"], [.56, .54, "#5a9a3a"], [.64, .6, "#f39a2a"], [.42, .62, "#7a2f6a"]]) { O(g, w * x, h * y, 12, c); O(g, w * x - 4, h * y - 4, 3, "#fff9"); } bouteille(g, w * .74, h * .14, 22, h * .56, "#2f5a34", "#f4e8c8"); }),
  tableau6: (g, w, h, r) => cadre(g, w, h, "#1d2026", (g, w, h) => { g.fillStyle = D(g, 0, 0, 0, h, "#101a34", "#4a3a6a"); g.fillRect(0, 0, w, h); for (let i = 0; i < 13; i++) { const x = i * 13, k = 24 + r() * 50; B(g, x, h - k, 12, k, "#0a0f1c"); for (let y = h - k + 4; y < h - 4; y += 6) for (let q = 2; q < 10; q += 4) if (r() < .55) B(g, x + q, y, 2.4, 3, pick(r, ["#ffe08a", "#ffb86a", "#8ad4ff"])); } O(g, w * .8, 18, 9, "#f4efd2"); }),
  tableau7: (g, w, h, r) => cadre(g, w, h, "#d8c8a8", (g, w, h) => { B(g, 0, 0, w, h, "#dfe8e0"); A(g, w / 2 - 14, h * .6, 28, h * .32, 8, "#3f6a9a"); for (let i = 0; i < 9; i++) { const a = -2.6 + i * .27, x = w / 2 + Math.cos(a) * 32, y = h * .5 + Math.sin(a) * 34, c = pick(r, ["#e4523c", "#f0b04a", "#e87fa8", "#fff"]); TR(g, [[w / 2, h * .62], [x, y]], "#4a7a3a", 2); for (let k = 0; k < 5; k++) O(g, x + Math.cos(k * 1.26) * 5, y + Math.sin(k * 1.26) * 5, 4, c); O(g, x, y, 3, "#f0d24c"); } }),
  tableau8: (g, w, h, r) => cadre(g, w, h, "#4a3222", (g, w, h) => { g.fillStyle = D(g, 0, 0, 0, h, "#9fb8c4", "#dfe6e0"); g.fillRect(0, 0, w, h); B(g, 0, h * .64, w, h, "#3f6a78"); PL(g, [[28, h * .66], [134, h * .66], [118, h * .84], [44, h * .84]], "#5a3820"); for (const x of [52, 82, 110]) { B(g, x, 12, 3, h * .56, "#3a2418"); for (let k = 0; k < 3; k++) PL(g, [[x - 13, 18 + k * 17], [x + 15, 18 + k * 17], [x + 18, 32 + k * 17], [x - 16, 32 + k * 17]], "#f6efdc"); } B(g, 82, 8, 14, 7, "#c23a2c"); for (let i = 0; i < 14; i++) B(g, r() * w, h * (.7 + r() * .3), 14, 1.4, "#ffffff50"); }),
  calendrier(g, w, h) {
    B(g, 0, 0, w, h, "#fbf9f2"); g.fillStyle = D(g, 0, 0, 0, 50, "#7ac0e0", "#f6d0e0"); g.fillRect(0, 0, w, 50); O(g, 30, 32, 12, "#fff"); O(g, 44, 28, 14, "#fff"); O(g, 58, 33, 11, "#fff"); B(g, 0, 50, w, 15, "#c23a2c"); T(g, "DÉCEMBRE", w / 2, 58, 11, "#fff", "center", 900);
    for (let i = 0; i < 31; i++) T(g, String(i + 1), 10 + ((i + 1) % 7) * 12, 74 + Math.floor((i + 1) / 7) * 11, 7.5, (i + 1) % 7 === 6 ? "#c23a2c" : "#444", "center", 600); g.strokeStyle = "#c23a2c"; g.lineWidth = 2; g.beginPath(); g.arc(34, 118, 6, 0, TAU); g.stroke();
  },
  horloge(g, w, h) { B(g, 0, 0, w, h, "#2b2f36"); O(g, w / 2, h / 2, 56, "#fbf8ee"); for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(i * TAU / 12); B(g, -1.6, -52, 3.2, i % 3 ? 7 : 12, "#23262c"); g.restore(); } TR(g, [[w / 2, h / 2], [w / 2 + 22, h / 2 - 20]], "#23262c", 6); TR(g, [[w / 2, h / 2], [w / 2 - 12, h / 2 - 40]], "#23262c", 4); TR(g, [[w / 2 - 4, h / 2 - 10], [w / 2 + 14, h / 2 + 38]], "#d8372c", 2); O(g, w / 2, h / 2, 5, "#d8372c"); },
  planMetro(g, w, h) {
    B(g, 0, 0, w, h, "#f6f7f4"); B(g, 0, 0, w, 24, "#20406a"); T(g, "RÉSEAU MÉTROPOLITAIN", w / 2, 12, 13, "#fff", "center", 800, w - 16); g.strokeStyle = "#8ab8d8"; g.lineWidth = 8; g.globalAlpha = .35; g.beginPath(); g.moveTo(0, 160); g.bezierCurveTo(80, 150, 120, 190, 252, 158); g.stroke(); g.globalAlpha = 1;
    for (const [c, p] of [["#e4523c", [[14, 60], [70, 60], [110, 100], [190, 100], [238, 60]]], ["#2f8f6a", [[30, 170], [30, 110], [90, 80], [150, 80], [150, 40], [230, 40]]], ["#3f86c9", [[14, 140], [80, 140], [120, 110], [170, 140], [240, 140]]], ["#f0b03a", [[60, 178], [110, 130], [110, 60], [180, 34]]]]) { TR(g, p, c, 6); for (const [x, y] of p) { O(g, x, y, 5.4, "#1c1c22"); O(g, x, y, 3.4, "#fff"); } }
    O(g, 110, 100, 9, "#1c1c22"); O(g, 110, 100, 6, "#fff"); for (const [x, y, s] of [[70, 50, "Gare"], [190, 112, "Hôpital"], [150, 30, "Stade"], [80, 152, "Marché"], [226, 74, "Port"]]) T(g, s, x, y, 9, "#23262c", "center", 700); bordPapier(g, w, h);
  },
  carteMonde(g, w, h) {
    B(g, 0, 0, w, h, "#a9cfe0"); const C = (p, c) => PL(g, p.map(([x, y]) => [x * w, y * h]), c); C([[.06, .2], [.22, .12], [.32, .24], [.24, .42], [.2, .5], [.13, .36]], "#8fb86a"); C([[.24, .54], [.33, .6], [.3, .78], [.26, .92], [.23, .72]], "#c9b45a"); C([[.45, .22], [.56, .14], [.58, .3], [.48, .36]], "#d89a5a"); C([[.45, .42], [.58, .42], [.62, .56], [.54, .8], [.49, .62]], "#e0b45a"); C([[.58, .16], [.86, .12], [.92, .28], [.78, .48], [.7, .56], [.62, .4]], "#9ab85a"); C([[.78, .66], [.9, .64], [.92, .8], [.8, .82]], "#c98a5a");
    for (let i = 1; i < 8; i++) B(g, i * w / 8, 0, 1, h, "#ffffff60"); for (let i = 1; i < 5; i++) B(g, 0, i * h / 5, w, 1, "#ffffff60"); g.strokeStyle = "#6a4a2c"; g.lineWidth = 5; g.strokeRect(0, 0, w, h);
  },
  diplome(g, w, h, r) { B(g, 0, 0, w, h, "#3a2a1c"); B(g, 6, 6, w - 12, h - 12, "#f6efd8"); T(g, "DIPLÔME", w / 2, 22, 15, "#5a3a1c", "center", 800); lignes(g, 28, 36, 68, 4, 7, "#8a7a60", r); O(g, w - 28, h - 24, 8, "#c23a2c"); PL(g, [[w - 34, h - 20], [w - 36, h - 6], [w - 28, h - 12], [w - 20, h - 6], [w - 22, h - 20]], "#a82a22"); },
  ardoise(g, w, h) { B(g, 0, 0, w, h, "#7a4f2c"); B(g, 8, 8, w - 16, h - 16, "#23302b"); T(g, "Plat du jour", w / 2, 28, 16, "#fdfbe8", "center", 600); TR(g, [[24, 40], [100, 40]], "#f0c86a", 2); [["Soupe chaude", "4"], ["Tarte maison", "6"], ["Croque géant", "7"], ["Café long", "2"], ["Remontant", "9"]].forEach(([s, p], i) => { T(g, s, 16, 60 + i * 21, 12, "#e8efe4", "left", 600, 76); T(g, p, w - 16, 60 + i * 21, 13, "#f0c86a", "right"); }); T(g, "merci, bonne chance", w / 2, h - 18, 10, "#9fc4b0", "center", 600); },
  menuCafe(g, w, h) { B(g, 0, 0, w, h, "#3a2418"); for (let i = 0; i < 3; i++) { const x = 6 + i * 82; B(g, x, 6, 76, h - 12, "#f8ecd2"); B(g, x, 6, 76, 40, ["#c98a4a", "#8a5a3a", "#e4a0a8"][i]); O(g, x + 38, 30, 14, "#fffaf0", 10); O(g, x + 38, 27, 11, "#5a321c", 5); T(g, ["CAFÉS", "ENCAS", "GLACES"][i], x + 38, 56, 13, "#5a321c", "center", 900); for (let k = 0; k < 4; k++) { B(g, x + 6, 68 + k * 11, 40, 3, "#a08064"); T(g, String(2 + k + i), x + 66, 70 + k * 11, 10, "#c23a2c"); } } },
  menuRamen(g, w, h) {
    B(g, 0, 0, w, h, "#2a1712");
    for (let i = 0; i < 4; i++) { const x = 6 + i * 61; B(g, x, 6, 57, h - 12, "#c23a2c"); B(g, x + 3, 9, 51, 62, "#f4dcae"); O(g, x + 28, 46, 23, "#f8f4ea", 17); O(g, x + 28, 41, 20, ["#c9762a", "#8a4a1c", "#d8a23a", "#a83a22"][i], 11); for (let k = 0; k < 4; k++) TR(g, [[x + 14 + k * 5, 40], [x + 20 + k * 5, 44], [x + 24 + k * 5, 39]], "#f6e3a8", 2); O(g, x + 36, 37, 5, "#fff"); O(g, x + 36, 37, 2.4, "#f0a83a"); B(g, x + 14, 31, 9, 8, "#1c2a1e"); T(g, ["味噌", "醤油", "塩", "辛"][i], x + 28, 84, 17, "#fff4d8", "center", 900); T(g, ["MISO", "SHOYU", "SHIO", "FEU"][i] + " " + (7 + i), x + 28, 104, 11, "#ffd27a", "center", 800); }
  },
  annonces(g, w, h, r) { B(g, 0, 0, w, h, "#7a5230"); B(g, 6, 6, w - 12, h - 12, "#c79a62"); trame(g, w, h, r, 700, "#5a381c50", "#f0cf9a40"); for (let i = 0; i < 15; i++) { const x = 14 + (i % 5) * 47 + r() * 6, y = 14 + Math.floor(i / 5) * 46 + r() * 5; g.save(); g.translate(x + 18, y + 18); g.rotate((r() - .5) * .22); B(g, -18, -18, 38, 38, "#0003"); B(g, -19, -20, 38, 38, pick(r, ["#fffdf2", "#fff2a8", "#cfe8f4", "#f8cfd8", "#d6efcf"])); lignes(g, -14, -8, 28, 5, 5, "#777", r); O(g, 0, -17, 3, pick(r, ["#d8372c", "#2f6fae", "#2f8f5a"])); g.restore(); } },
  tableauNoir(g, w, h, r) {
    B(g, 0, 0, w, h, "#8a5a34"); B(g, 9, 9, w - 18, h - 18, "#23493c"); for (let i = 0; i < 26; i++) { g.fillStyle = "#ffffff0a"; g.beginPath(); g.ellipse(r() * w, r() * h, 40 * r(), 14 * r(), r(), 0, TAU); g.fill(); }
    T(g, "7 × 8 = 56", 78, 40, 24, "#f4f6ea", "center", 600); T(g, "La grenade roule,", 24, 84, 17, "#f4f6ea", "left", 600); T(g, "l'élève court.", 24, 106, 17, "#f4f6ea", "left", 600); TR(g, [[24, 124], [150, 124]], "#f0c86a", 2);
    TR(g, [[230, 140], [230, 40], [330, 140], [230, 140]], "#f4f6ea", 2.4); TR(g, [[230, 128], [242, 128], [242, 140]], "#f4f6ea", 2); T(g, "a² + b² = c²", 290, 160, 16, "#9fe0ff", "center", 600); g.strokeStyle = "#ffd27a"; g.lineWidth = 2; g.beginPath(); g.arc(318, 56, 14, 0, TAU); g.stroke(); T(g, "Interro lundi !", 100, 154, 16, "#ff9f8a", "center", 700);
  },
  tableauBlanc(g, w, h) { B(g, 0, 0, w, h, "#aab2b8"); B(g, 5, 5, w - 10, h - 10, "#fbfcfb"); T(g, "OBJECTIFS", 52, 20, 14, "#2f5fae", "center", 900); for (let i = 0; i < 4; i++) { g.strokeStyle = "#444"; g.lineWidth = 1.6; g.strokeRect(14, 34 + i * 21, 11, 11); if (i < 2) TR(g, [[16, 40 + i * 21], [19, 44 + i * 21], [26, 33 + i * 21]], "#2f8f5a", 2.4); B(g, 32, 38 + i * 21, 62, 3, "#667"); } TR(g, [[120, 20], [120, 112], [236, 112]], "#23262c", 2.4); [30, 48, 40, 66, 80].forEach((k, i) => B(g, 128 + i * 21, 112 - k, 14, k, VIVES[i])); TR(g, [[132, 74], [156, 58], [178, 62], [200, 38], [226, 24]], "#d8372c", 2.4); PL(g, [[232, 18], [218, 22], [228, 32]], "#d8372c"); },
  sortie(g, w, h) { B(g, 0, 0, w, h, "#1f9a55"); T(g, "SORTIE", 80, 31, 21, "#fff", "center", 900, 78); O(g, 22, 15, 5, "#fff"); TR(g, [[22, 22], [19, 36], [28, 44], [27, 53]], "#fff", 5); TR(g, [[19, 36], [12, 46], [6, 47]], "#fff", 5); TR(g, [[21, 25], [31, 31]], "#fff", 4); },
  croix(g, w, h) { B(g, 0, 0, w, h, "#0f3a26"); for (const [k, c] of [[0, "#26d07a"], [9, "#8affc0"]]) { B(g, 32 + k / 2, 8 + k, 28 - k, 76 - 2 * k, c); B(g, 8 + k, 32 + k / 2, 76 - 2 * k, 28 - k, c); } },
  avis(g, w, h) { B(g, 0, 0, w, h, "#e6d3a4"); T(g, "RECHERCHÉ", w / 2, 16, 13, "#4a2c18", "center", 900, w - 8); B(g, 16, 28, 60, 54, "#cdb682"); bonhomme(g, w / 2, 50, .62, "#b08a62", "#4a3a2a", "#2a1c12"); B(g, 37, 48, 18, 4, "#1c140e"); T(g, "« Le Meunier »", w / 2, 92, 10, "#4a2c18"); T(g, "500", w / 2, 108, 18, "#8a2f1c", "center", 900); bordPapier(g, w, h); },
  billets(g, w, h) { B(g, 0, 0, w, h, "#7fae86"); g.strokeStyle = "#e8f2dc"; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8); O(g, w / 2, h / 2, 13, "#cfe2c4"); T(g, "20", w / 2, h / 2, 15, "#2f5a3a", "center", 900); T(g, "20", 14, 13, 9, "#e8f2dc"); T(g, "20", w - 14, h - 12, 9, "#e8f2dc"); },
  prix(g, w, h) { B(g, 0, 0, w, h, "#fff3c4"); T(g, "3,90", w / 2, 15, 17, "#c23a2c", "center", 900); bordPapier(g, w, h); },
};

// ---------- Écrans ----------
const ECRANS = {
  tele1: (g, w, h) => ecran(g, w, h, (g, w, h) => { g.fillStyle = D(g, 0, 0, w, h, "#1d3f7a", "#3f8ad0"); g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) B(g, 122, 10 + i * 13, 74, 8, i % 2 ? "#5aa0dc" : "#2f6ab0"); bonhomme(g, 66, 50, 1.25, "#f0c4a0", "#23262c", "#3a2418"); PL(g, [[60, 76], [66, 92], [72, 76]], "#e4523c"); B(g, 0, h - 27, w, 16, "#d8372c"); T(g, "FLASH INFO", 8, h - 19, 12, "#fff", "left", 900); T(g, "l'hélico a encore perdu", 86, h - 19, 9.5, "#fff", "left", 600); B(g, 0, h - 11, w, 11, "#f4f4f0"); T(g, "MÉTÉO : pluie de billets possible en soirée", 6, h - 5, 7.5, "#23262c", "left", 600); }),
  tele2: (g, w, h) => ecran(g, w, h, (g, w, h) => { B(g, 0, 0, w, h, "#3f9a4a"); for (let i = 0; i < 8; i++) if (i % 2) B(g, i * w / 8, 0, w / 8, h, "#479f52"); g.strokeStyle = "#f4f8f0"; g.lineWidth = 2; g.strokeRect(10, 10, w - 20, h - 20); B(g, w / 2 - 1, 10, 2, h - 20, "#f4f8f0"); g.beginPath(); g.arc(w / 2, h / 2, 20, 0, TAU); g.stroke(); [[40, 40], [70, 78], [96, 36], [58, 56], [130, 50], [150, 80], [176, 44], [120, 88]].forEach(([x, y], i) => { O(g, x, y + 4, 5, "#0004", 2); O(g, x, y, 4.4, i % 2 ? "#e4523c" : "#f0d24c"); }); O(g, 108, 62, 3, "#fff"); B(g, 6, 5, 74, 13, "#101a2a"); T(g, "ROUX 2 - 1 JAUNES", 43, 12, 8, "#fff"); }),
  tele3: (g, w, h, r) => ecran(g, w, h, (g, w, h) => { g.fillStyle = D(g, 0, 0, 0, h, "#8ad4f0", "#ffd0e0"); g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) O(g, r() * w, 14 + r() * 26, 15, "#ffffffd0", 8); B(g, 0, h - 26, w, 26, "#7ac46a"); O(g, 74, 74, 18, "#f0a03a"); O(g, 74, 50, 13, "#f0a03a"); PL(g, [[63, 44], [64, 28], [73, 39]], "#f0a03a"); PL(g, [[85, 44], [84, 28], [75, 39]], "#f0a03a"); O(g, 69, 49, 2.4, "#111"); O(g, 79, 49, 2.4, "#111"); O(g, 146, 84, 10, "#a8a8b0", 8); O(g, 156, 78, 6, "#a8a8b0"); O(g, 158, 77, 1.4, "#111"); TR(g, [[137, 84], [122, 78]], "#a8a8b0", 2); }),
  pc1: (g, w, h) => ecran(g, w, h, (g, w, h) => { B(g, 0, 0, w, h, "#f4f6f8"); B(g, 0, 0, w, 10, "#2f5fae"); B(g, 0, 10, 26, h, "#dfe5ec"); for (let i = 0; i < 6; i++) B(g, 4, 16 + i * 10, 17, 3, "#8a97a6"); for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) B(g, 31 + i * 21, 16 + j * 9, 19, 7, j ? (i + j) % 3 ? "#fff" : "#e4eef8" : "#9fc0e4"); }),
  pc2: (g, w, h, r) => ecran(g, w, h, (g, w, h) => { B(g, 0, 0, w, h, "#12161f"); for (let j = 0; j < 12; j++) { let x = 6 + Math.floor(r() * 3) * 8; for (let i = 0; i < 4 && x < w - 16; i++) { const l = 6 + r() * 20; B(g, x, 6 + j * 6.6, l, 2.6, pick(r, ["#7ad0ff", "#ffb86a", "#8affa0", "#d8dee8", "#ff8ab0"])); x += l + 4; } } }),
  pc3: (g, w, h) => ecran(g, w, h, (g, w, h) => { g.fillStyle = D(g, 0, 0, w, h, "#2f6a8a", "#8a5aa0"); g.fillRect(0, 0, w, h); O(g, 84, 26, 12, "#ffe8b0"); PL(g, [[0, h], [34, 40], [60, 66], [84, 46], [w, h]], "#1d3a4a"); B(g, 0, h - 9, w, 9, "#10161fdd"); for (let i = 0; i < 5; i++) A(g, 4 + i * 9, h - 7, 6, 5, 1, VIVES[i]); for (let i = 0; i < 3; i++) A(g, 6, 6 + i * 15, 10, 10, 2, "#ffffffb0"); }),
  dab(g, w, h) { B(g, 0, 0, w, h, "#28405e"); relief(g, 0, 0, w, h); T(g, "DISTRIBUTEUR", w / 2, 12, 12, "#fff", "center", 900, w - 10); B(g, 14, 24, 72, 50, "#0b1420"); g.fillStyle = D(g, 16, 26, 16, 72, "#2f7fbf", "#1d4f86"); g.fillRect(16, 26, 68, 46); T(g, "Bonjour", 50, 42, 13, "#fff"); T(g, "insérez votre carte", 50, 58, 7, "#cfe4f8", "center", 600); B(g, 94, 28, 20, 5, "#0b0e12"); B(g, 92, 24, 24, 3, "#7dffb0"); for (let i = 0; i < 12; i++) A(g, 34 + (i % 3) * 19, 84 + Math.floor(i / 3) * 12, 16, 9, 2, i > 8 ? ["#d8483c", "#e5e9ec", "#3fae6a"][i - 9] : "#e5e9ec"); A(g, 20, 138, 84, 9, 2, "#0b0e12"); B(g, 30, 141, 64, 7, "#7fae86"); },
  caisse: (g, w, h) => ecran(g, w, h, (g, w, h) => { B(g, 0, 0, w, h, "#0c2a1c"); T(g, "TOTAL", 8, 15, 12, "#5affa0", "left"); T(g, "12,50", w - 8, 34, 24, "#8affc0", "right", 900); }),
  arcade1: (g, w, h, r) => borne(g, w, h, (g, w, h) => { B(g, 0, 0, w, h, "#05060f"); for (let i = 0; i < 40; i++) B(g, r() * w, r() * h, 1.5, 1.5, "#ffffffa0"); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = 14 + i * 16, y = 20 + j * 13, c = ["#ff5a8a", "#7af0ff", "#b0ff6a"][j]; B(g, x, y, 9, 5, c); B(g, x + 1, y - 2, 2, 2, c); B(g, x + 6, y - 2, 2, 2, c); B(g, x, y + 5, 2, 2, c); B(g, x + 7, y + 5, 2, 2, c); } PL(g, [[52, 108], [58, 96], [64, 108]], "#fff"); B(g, 57, 74, 2, 12, "#ffe14a"); T(g, "0420", 18, 8, 9, "#fff"); }),
  arcade2: (g, w, h) => borne(g, w, h, (g, w, h) => { B(g, 0, 0, w, h, "#000014"); g.strokeStyle = "#3f6aff"; g.lineWidth = 4; for (const [x, y, a, b] of [[8, 8, 100, 100], [24, 24, 30, 18], [64, 24, 30, 18], [24, 56, 18, 38], [56, 56, 38, 14], [56, 84, 38, 10]]) g.strokeRect(x, y, a, b); g.fillStyle = "#ffe14a"; g.beginPath(); g.moveTo(50, 50); g.arc(50, 50, 7, .6, 5.7); g.fill(); for (let i = 0; i < 6; i++) O(g, 62 + i * 7, 50, 1.6, "#ffe8c0"); for (const [x, c] of [[18, "#ff5a5a"], [100, "#7af0ff"]]) { A(g, x - 5, 45, 11, 11, 4, c); B(g, x - 3, 49, 2, 2, "#fff"); B(g, x + 2, 49, 2, 2, "#fff"); } }),
  arcade3: (g, w, h) => borne(g, w, h, (g, w, h) => { g.fillStyle = D(g, 0, 0, 0, h, "#2a1050", "#ff6a8a"); g.fillRect(0, 0, w, h * .5); O(g, w / 2, h * .42, 18, "#ffe08a"); B(g, 0, h * .5, w, h, "#3f7a3a"); PL(g, [[w * .46, h * .5], [w * .54, h * .5], [w * 1.05, h], [-w * .05, h]], "#3a3d46"); for (let i = 0; i < 5; i++) B(g, w / 2 - 1 - i * .5, h * .53 + i * i * 2.6, 2 + i, 3 + i, "#f4f4f0"); A(g, 42, 84, 34, 17, 4, "#e4523c"); A(g, 47, 78, 24, 9, 3, "#8a1f1c"); B(g, 43, 98, 8, 7, "#111"); B(g, 67, 98, 8, 7, "#111"); T(g, "TOUR 2/3", 26, 10, 9, "#fff"); }),
  arcade4: (g, w, h) => borne(g, w, h, (g, w, h) => { g.fillStyle = D(g, 0, 0, 0, h, "#14304a", "#2f6a5a"); g.fillRect(0, 0, w, h); B(g, 0, 92, w, 28, "#6a4a2c"); B(g, 6, 6, 44, 6, "#5aff7a"); B(g, 66, 6, 30, 6, "#ffd24a"); B(g, 96, 6, 14, 6, "#d8372c"); T(g, "K.O.", w / 2, 10, 9, "#fff", "center", 900); const f = (x, c, s) => { O(g, x, 46, 7, "#f0c4a0"); B(g, x - 6, 53, 12, 20, c); TR(g, [[x + s * 5, 57], [x + s * 21, 55]], c, 5); TR(g, [[x - 3, 73], [x - 7, 92]], "#23262c", 5); TR(g, [[x + 3, 73], [x + 9, 92]], "#23262c", 5); }; f(38, "#e4523c", 1); f(80, "#3f86c9", -1); PL(g, [[59, 44], [63, 53], [72, 54], [64, 59], [66, 68], [59, 62], [51, 67], [54, 58], [47, 53], [56, 53]], "#ffe14a"); }),
  horaires: (g, w, h) => ecran(g, w, h, (g, w, h) => { B(g, 0, 0, w, h, "#0b1016"); B(g, 0, 0, w, 20, "#1f4a8a"); T(g, "DÉPARTS", 8, 10, 13, "#fff", "left", 900); T(g, "13:37", w - 8, 10, 13, "#ffe14a", "right", 900); [["13:42", "LAGON", "2"], ["13:50", "PORT", "1"], ["14:05", "NORDIK", "4"], ["14:12", "LUNE (navette)", "9"], ["14:30", "CASINO", "3"]].forEach(([a, b, c], i) => { const y = 32 + i * 18; if (i % 2) B(g, 0, y - 9, w, 18, "#141c26"); T(g, a, 8, y, 12, "#ffb84a", "left"); T(g, b, 62, y, 12, "#f4f4ea", "left"); T(g, c, w - 26, y, 12, "#7af0ff"); }); }),
  cctv: (g, w, h) => ecran(g, w, h, (g, w, h) => { for (let i = 0; i < 4; i++) { const x = (i % 2) * w / 2, y = Math.floor(i / 2) * h / 2; g.fillStyle = D(g, x, y, x, y + h / 2, "#4a5a54", "#1f2a26"); g.fillRect(x + 1, y + 1, w / 2 - 2, h / 2 - 2); PL(g, [[x + 6, y + h / 2 - 2], [x + 24, y + 22], [x + 50, y + 22], [x + 68, y + h / 2 - 2]], "#7a8a80"); if (i !== 2) bonhomme(g, x + 28 + i * 6, y + 28, .4, "#b9c4bc", "#1a221e", "#1a221e"); T(g, "CAM " + (i + 1), x + 5, y + 7, 7, "#d8f0e0", "left"); O(g, x + w / 2 - 8, y + 7, 2.4, "#ff4a3a"); } }),
  radio: (g, w, h) => ecran(g, w, h, (g, w, h) => { g.fillStyle = D(g, 0, 0, 0, h, "#0c1c26", "#16323e"); g.fillRect(0, 0, w, h); const c = "#cfe6ee"; B(g, w / 2 - 3, 20, 6, 104, c); g.strokeStyle = c; g.lineWidth = 4; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { g.globalAlpha = .85; g.beginPath(); g.moveTo(w / 2, 34 + i * 11); g.quadraticCurveTo(w / 2 + s * 40, 32 + i * 11, w / 2 + s * (30 - Math.abs(i - 3) * 2), 52 + i * 11); g.stroke(); } g.globalAlpha = 1; TR(g, [[18, 24], [w / 2, 18], [w - 18, 24]], c, 6); O(g, w / 2 + 9, 66, 11, "#9fc4d060", 14); }),
  menuLed: (g, w, h) => ecran(g, w, h, (g, w, h) => { B(g, 0, 0, w, h, "#14101c"); T(g, "MENU", 34, 16, 17, "#ff6ad5", "center", 900); [["BURGER", "6"], ["FRITES", "3"], ["NACHOS", "4"], ["SODA", "2"]].forEach(([s, p], i) => { T(g, s, 12, 34 + i * 14, 11, "#fff", "left"); T(g, p, 96, 34 + i * 14, 11, "#ffe14a", "right"); }); const x = 176; O(g, x, 34, 42, "#e0a050", 19); B(g, x - 42, 37, 84, 7, "#5a9a3a"); B(g, x - 40, 44, 80, 10, "#6a3420"); B(g, x - 41, 52, 82, 5, "#f0c23a"); A(g, x - 42, 57, 84, 15, 6, "#d8954a"); for (let i = 0; i < 9; i++) O(g, x - 28 + i * 7, 24 + (i % 3) * 4, 1.8, "#fff2d0"); }),
};

// ---------- Façades d'appareils, sols, tissus et murs ----------
const FACADES = {
  distrib1: (g, w, h, r) => distributeur(g, w, h, r, "#c23a2c", "FIZZ"),
  distrib2: (g, w, h, r) => distributeur(g, w, h, r, "#2f6fae", "ENCAS"),
  clavier(g, w, h) { B(g, 0, 0, w, h, "#23262c"); for (let j = 0; j < 4; j++) for (let i = 0; i < 14; i++) A(g, 4 + i * 8.4, 4 + j * 9, 7, 7.4, 1.4, j === 3 && i > 3 && i < 9 ? "#d8dee4" : (i + j) % 11 === 0 ? "#e4523c" : "#e8ecef"); },
  plaques(g, w, h) { B(g, 0, 0, w, h, "#16181c"); g.strokeStyle = "#8d969d"; g.lineWidth = 4; g.strokeRect(1, 1, w - 2, h - 2); for (const [x, y, r] of [[34, 36, 20], [90, 34, 16], [34, 88, 16], [90, 88, 21]]) { O(g, x, y, r, "#2a2d33"); g.strokeStyle = "#c24a2a"; g.lineWidth = 2.4; for (let k = r - 3; k > 3; k -= 5) { g.beginPath(); g.arc(x, y, k, 0, TAU); g.stroke(); } } },
  four(g, w, h) { B(g, 0, 0, w, h, "#c9ced2"); B(g, 0, 0, w, 24, "#aab0b5"); for (let i = 0; i < 4; i++) { O(g, 20 + i * 18, 12, 6, "#23262c"); B(g, 19 + i * 18, 6, 2, 6, "#fff"); } B(g, 88, 6, 30, 12, "#0c1a14"); T(g, "12:00", 103, 12, 9, "#5affa0"); A(g, 10, 28, w - 20, 6, 3, "#6a7076"); A(g, 14, 42, w - 28, 68, 5, "#15171b"); g.fillStyle = D(g, 14, 42, 14, 110, "#5a2a10", "#1a1210"); g.fillRect(20, 48, w - 40, 56); for (let i = 0; i < 3; i++) B(g, 20, 62 + i * 15, w - 40, 2, "#8d969d"); O(g, 62, 74, 24, "#d8954a", 9); },
  hublot(g, w, h, r) { B(g, 0, 0, w, h, "#f2f4f5"); relief(g, 0, 0, w, h); B(g, 6, 6, 42, 14, "#d5dadd"); O(g, 66, 13, 7, "#9aa2a8"); B(g, 80, 7, 36, 12, "#0c1a24"); T(g, "0:42", 98, 13, 9, "#7af0ff"); O(g, w / 2, 72, 43, "#9aa2a8"); O(g, w / 2, 72, 37, "#dfe5e8"); O(g, w / 2, 72, 31, "#22384a"); g.save(); g.beginPath(); g.arc(w / 2, 72, 30, 0, TAU); g.clip(); for (let i = 0; i < 11; i++) O(g, 40 + r() * 46, 74 + r() * 26, 10, pick(r, ["#e4523c", "#f4f1ea", "#3f86c9", "#f0d24c"]), 7, r() * 3); B(g, 20, 66, 90, 3, "#ffffff50"); g.restore(); O(g, w / 2 - 12, 58, 8, "#ffffff60", 5, -.6); },
  frigo(g, w, h, r) { B(g, 0, 0, w, h, "#e6e9ea"); relief(g, 0, 0, w, h); B(g, 0, 78, w, 4, "#9aa2a8"); A(g, 12, 38, 6, 32, 3, "#8d969d"); A(g, 12, 92, 6, 60, 3, "#8d969d"); B(g, 40, 98, 40, 50, "#fff8d0"); lignes(g, 45, 106, 30, 5, 7, "#8a8060", r); O(g, 60, 98, 4, "#e4523c"); B(g, 78, 20, 30, 38, "#a8d4e8"); O(g, 93, 34, 7, "#f0a03a"); O(g, 93, 20, 3, "#3f86c9"); for (let i = 0; i < 5; i++) O(g, 34 + r() * 74, 160 + r() * 40, 4.6, pick(r, VIVES)); },
  microOndes(g, w, h) { B(g, 0, 0, w, h, "#2c3036"); A(g, 6, 7, 82, h - 14, 4, "#0c0e11"); g.fillStyle = D(g, 8, 10, 86, 64, "#4a3a1c", "#1c1710"); g.fillRect(12, 13, 70, h - 26); O(g, 47, 48, 20, "#d8dcd8", 6); B(g, 92, 10, 26, 12, "#0c2a1c"); T(g, "1:30", 105, 16, 9, "#5affa0"); for (let i = 0; i < 9; i++) A(g, 92 + (i % 3) * 9, 28 + Math.floor(i / 3) * 10, 7, 7, 1.5, "#c9ced2"); },
  casiers(g, w, h) { B(g, 0, 0, w, h, "#33506a"); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = 2 + i * 51, y = 2 + j * 93; B(g, x, y, 49, 90, "#4a7090"); B(g, x, y, 3, 90, "#6a92b2"); B(g, x + 46, y, 3, 90, "#2f4c64"); for (let k = 0; k < 4; k++) B(g, x + 13, y + 10 + k * 5, 23, 2, "#23384a"); B(g, x + 38, y + 42, 5, 13, "#c9d2d8"); B(g, x + 15, y + 34, 19, 9, "#f4f1e4"); } },
  coffres(g, w, h) { B(g, 0, 0, w, h, "#6a6f74"); for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) { const x = 3 + i * 41, y = 3 + j * 31; g.fillStyle = D(g, x, y, x, y + 28, "#c4a85a", "#8a7234"); g.fillRect(x, y, 38, 28); g.strokeStyle = "#4a3c1c"; g.lineWidth = 1.5; g.strokeRect(x + 2, y + 2, 34, 24); O(g, x + 11, y + 15, 4, "#3a2f18"); O(g, x + 25, y + 15, 4, "#3a2f18"); B(g, x + 12, y + 5, 14, 5, "#f0e4b8"); } },
  compteur(g, w, h) { B(g, 0, 0, w, h, "#9aa1a8"); relief(g, 0, 0, w, h); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { B(g, 10 + i * 15, 14 + j * 26, 11, 20, "#e8ecef"); B(g, 12 + i * 15, (i + j) % 4 ? 17 + j * 26 : 25 + j * 26, 7, 7, (i + j) % 4 ? "#23262c" : "#d8372c"); } PL(g, [[46, 92], [62, 118], [30, 118]], "#f2c230"); T(g, "!", 46, 109, 15, "#1c1c1c", "center", 900); },
  tapis1: (g, w, h, r) => { moquette(g, w, h, "#8a2f2a", "#d8b46a", "#2f3a5a", () => { for (let k = 0; k < 3; k++) { const s = 56 - k * 17; PL(g, [[w / 2 - s * 1.5, h / 2], [w / 2, h / 2 - s], [w / 2 + s * 1.5, h / 2], [w / 2, h / 2 + s]], ["#2f3a5a", "#d8b46a", "#8a2f2a"][k]); } for (const [x, y] of [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]]) { O(g, x, y, 11, "#d8b46a"); O(g, x, y, 6, "#2f3a5a"); } }); trame(g, w, h, r, 1600); },
  tapis2: (g, w, h, r) => { moquette(g, w, h, "#e6dcc6", "#4a6a72", "#c98a4a", () => { for (let i = 0; i < 9; i++) TR(g, [[20 + i * 25, 26], [32 + i * 25, h / 2], [20 + i * 25, h - 26]], i % 2 ? "#4a6a72" : "#c98a4a", 6); }); trame(g, w, h, r, 1600); },
  tapis3: (g, w, h, r) => { moquette(g, w, h, "#2f4a5e", "#e8d9b4", "#e87a4a", () => { for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { O(g, 48 + i * 52, 52 + j * 52, 19, ["#e87a4a", "#e8d9b4", "#7ab0b0", "#e8b04a"][(i + j) % 4]); O(g, 48 + i * 52, 52 + j * 52, 10, "#2f4a5e"); } }); trame(g, w, h, r, 1600); },
  tapis4: (g, w, h, r) => { g.clearRect(0, 0, w, h); for (const [k, c] of [[93, "#efe6d2"], [86, "#c9684a"], [74, "#efe6d2"], [66, "#4a7a72"], [46, "#efe6d2"], [40, "#e0a84a"], [20, "#c9684a"]]) O(g, w / 2, h / 2, k, c); g.save(); g.beginPath(); g.arc(w / 2, h / 2, 92, 0, TAU); g.clip(); trame(g, w, h, r, 1400); g.restore(); },
  paillasson(g, w, h, r) { B(g, 0, 0, w, h, "#8a6a42"); trame(g, w, h, r, 1800, "#5a4226a0", "#c9a468a0"); g.strokeStyle = "#3a2a1a"; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); T(g, "ENTREZ", w / 2, 30, 20, "#2a1c12", "center", 900); T(g, "essuyez vos bottes", w / 2, 52, 11, "#2a1c12"); },
  tatami(g, w, h, r) { B(g, 0, 0, w, h, "#c9c088"); for (let y = 0; y < h; y += 3) B(g, 0, y, w, 1, y % 2 ? "#a89f64" : "#d8cf9a"); trame(g, w, h, r, 900, "#8a824a40", "#f0e8b840"); B(g, 0, 0, w, 7, "#2f3a2c"); B(g, 0, h - 7, w, 7, "#2f3a2c"); B(g, 0, 0, 2, h, "#7a7244"); },
  shoji(g, w, h) { B(g, 0, 0, w, h, "#4a3222"); g.fillStyle = D(g, 0, 0, 0, h, "#fff8e6", "#f0e2c0"); g.fillRect(6, 6, w - 12, h - 12); for (let i = 1; i < 3; i++) B(g, i * w / 3 - 2, 6, 4, h - 12, "#4a3222"); for (let i = 1; i < 5; i++) B(g, 6, i * h / 5 - 2, w - 12, 4, "#4a3222"); },
  noren1(g, w, h) { for (let i = 0; i < 4; i++) { B(g, i * 63, 0, 63, h, "#b8302a"); g.fillStyle = D(g, i * 63, 0, i * 63 + 62, 0, "#0003", "#0000", "#ffffff14", "#0004"); g.fillRect(i * 63, 0, 63, h); T(g, "ラーメン"[i], i * 63 + 32, 50, 42, "#fff4dc", "center", 900); B(g, i * 63 + 61, 8, 2, h, "#3a0f0c"); } B(g, 0, 0, w, 7, "#6a4326"); },
  noren2(g, w, h) { for (let i = 0; i < 4; i++) { B(g, i * 63, 0, 63, h, "#22406a"); g.fillStyle = D(g, i * 63, 0, i * 63 + 62, 0, "#0003", "#0000", "#ffffff14", "#0004"); g.fillRect(i * 63, 0, 63, h); B(g, i * 63 + 61, 8, 2, h, "#0c1a30"); } T(g, "ゆ", w / 2, 50, 58, "#fff8ea", "center", 900); O(g, 32, 50, 17, "#fff8ea"); O(g, 32, 50, 11, "#22406a"); O(g, w - 32, 50, 17, "#fff8ea"); O(g, w - 32, 50, 11, "#22406a"); B(g, 0, 0, w, 7, "#6a4326"); },
  cible(g, w, h) { B(g, 0, 0, w, h, "#3a2a1e"); O(g, 46, 46, 43, "#16181c"); for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? "#f0e6c8" : "#1c1f24"; g.beginPath(); g.moveTo(46, 46); g.arc(46, 46, 36, i * TAU / 20, (i + 1) * TAU / 20); g.fill(); } for (const [r, c] of [[36, "#c23a2c"], [23, "#2f8f5a"]]) { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.arc(46, 46, r, 0, TAU); g.stroke(); } O(g, 46, 46, 6, "#2f8f5a"); O(g, 46, 46, 3, "#c23a2c"); TR(g, [[56, 34], [70, 18]], "#f0d24c", 3); TR(g, [[40, 56], [28, 74]], "#3f86c9", 3); },
  damier(g) { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) B(g, i * 15, j * 15, 15, 15, (i + j) % 2 ? "#23262c" : "#f2efe6"); },
  marbre(g, w, h, r) { B(g, 0, 0, w, h, "#ece9e4"); for (let i = 0; i < 16; i++) { let x = r() * w, y = 0; const p = [[x, y]]; while (y < h) { x += (r() - .45) * 26; y += 10 + r() * 14; p.push([x, y]); } g.globalAlpha = .25 + r() * .3; TR(g, p, pick(r, ["#9aa0a4", "#b9a98a", "#7d858c"]), .8 + r() * 2.4); } g.globalAlpha = 1; },
  carreaux(g, w, h) { B(g, 0, 0, w, h, "#b9c4c8"); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 31 + 1, y = j * 31 + 1; B(g, x, y, 29, 29, (i + j) % 5 === 0 ? "#7fb0c0" : "#eef3f4"); B(g, x, y, 29, 2, "#ffffffb0"); B(g, x, y + 27, 29, 2, "#0000001c"); } },
  vitrail(g, w, h, r) { B(g, 0, 0, w, h, "#1c1a1e"); const c = ["#c23a4a", "#2f6fae", "#e8b03a", "#3a8a5c", "#7a4aa0", "#e8784a"]; for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) { const x = 5 + i * 29, y = 5 + j * 27; PL(g, [[x + 13, y + 1], [x + 26, y + 13], [x + 13, y + 25], [x + 1, y + 13]], pick(r, c)); PL(g, [[x + 1, y + 1], [x + 12, y + 1], [x + 1, y + 11]], pick(r, c)); PL(g, [[x + 26, y + 25], [x + 15, y + 25], [x + 26, y + 15]], pick(r, c)); } O(g, w / 2, 62, 30, "#1c1a1e"); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; O(g, w / 2 + Math.cos(a) * 17, 62 + Math.sin(a) * 17, 8, c[i % 6]); } O(g, w / 2, 62, 8, "#ffe08a"); },
  graffiti1(g, w, h) { g.clearRect(0, 0, w, h); g.font = "900 78px Impact, " + F; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.save(); g.translate(w / 2, h / 2 + 4); g.rotate(-.07); g.lineWidth = 16; g.strokeStyle = "#14141c"; g.strokeText("SUCRE", 0, 0, w - 30); g.lineWidth = 7; g.strokeStyle = "#7af0ff"; g.strokeText("SUCRE", 0, 0, w - 30); g.fillStyle = D(g, 0, -40, 0, 40, "#ffd24a", "#ff4aa0"); g.fillText("SUCRE", 0, 0, w - 30); g.restore(); for (const x of [40, 118, 196]) B(g, x, 92, 4, 26, "#ff4aa0"); },
  graffiti2(g, w, h) { g.clearRect(0, 0, w, h); g.lineJoin = "round"; O(g, 62, 62, 46, "#14141c"); O(g, 62, 62, 41, "#f0d24c"); O(g, 47, 54, 9, "#14141c", 12); O(g, 77, 54, 9, "#14141c", 12); TR(g, [[38, 78], [50, 90], [74, 90], [86, 78]], "#14141c", 6); TR(g, [[44, 40], [54, 60]], "#14141c", 4); g.font = "900 46px Impact, " + F; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 11; g.strokeStyle = "#14141c"; g.strokeText("ICI ET LÀ", 180, 62, 130); g.fillStyle = "#5affa0"; g.fillText("ICI ET LÀ", 180, 62, 130); },
  graffiti3(g, w, h) { g.clearRect(0, 0, w, h); TR(g, [[16, 84], [44, 30], [66, 92], [90, 26], [112, 88], [140, 34], [170, 76]], "#e4523c", 9); TR(g, [[20, 104], [168, 98]], "#e4523c", 6); g.font = "700 28px " + F; g.textAlign = "center"; g.fillStyle = "#3f86c9"; g.fillText("on est là", 96, 118); },
  rideauFer(g, w, h, r) { for (let y = 0; y < h; y += 9) { g.fillStyle = D(g, 0, y, 0, y + 9, "#b9c0c5", "#8b949b", "#626b73"); g.fillRect(0, y, w, 9); } for (let i = 0; i < 34; i++) B(g, r() * w, r() * h, 2 + r() * 12, 1 + r() * 20, "#6a4a3018"); B(g, 0, h - 14, w, 14, "#4a5259"); A(g, w / 2 - 18, h - 11, 36, 7, 3, "#23282d"); B(g, 0, 0, 6, h, "#4a5259"); B(g, w - 6, 0, 6, h, "#4a5259"); },
  vitrine1: (g, w, h, r) => devanture(g, w, h, ["#5a4632", "#c9a468"], () => { for (const y of [70, 128]) { B(g, 0, y, w, 5, "#7a5230"); for (let i = 0; i < 8; i++) { const x = 20 + i * 31, c = pick(r, VIVES); if (i % 2) { B(g, x - 9, y - 26, 18, 26, c); B(g, x - 9, y - 26, 18, 6, "#fff7"); } else bouteille(g, x - 8, y - 38, 16, 38, c, "#fff4d8"); } } for (const x of [60, 190]) O(g, x, 16, 15, "#fff0c090", 9); }),
  vitrine2: (g, w, h) => devanture(g, w, h, ["#3a4654", "#9fb4c4"], () => { for (const [x, c] of [[52, "#c23a55"], [104, "#e8d9b4"], [186, "#2f5f8a"]]) { B(g, x - 2, 112, 4, 32, "#23262c"); PL(g, [[x - 20, 60], [x + 20, 60], [x + 15, 116], [x - 15, 116]], c); O(g, x, 42, 10, "#e8dccb", 12); B(g, x - 14, 142, 28, 4, "#23262c"); } T(g, "SOLDES", 128, 24, 22, "#ffe14a", "center", 900); }),
  vitrine3: (g, w, h, r) => devanture(g, w, h, ["#16222c", "#2f4452"], () => { for (let i = 0; i < 6; i++) { g.save(); g.translate(14 + (i % 3) * 78, 14 + Math.floor(i / 3) * 62); const a = pick(r, VIVES), b = pick(r, VIVES); ecran(g, 70, 48, (g, w, h) => { g.fillStyle = D(g, 0, 0, w, h, a, b); g.fillRect(0, 0, w, h); }); g.restore(); } B(g, 0, 138, w, 6, "#4a5a66"); }),
  fenetre1: (g, w, h) => croisee(g, w, h, () => { g.fillStyle = D(g, 0, 0, 0, h, "#ffe2a4", "#d8a45a"); g.fillRect(0, 0, w, h); O(g, w / 2, 40, 16, "#fff6d8", 11); B(g, 0, h * .7, w, 40, "#8a5a34"); B(g, 78, h * .5, 26, 40, "#6a4326"); PL(g, [[0, 0], [30, 0], [14, h], [0, h]], "#c2563e"); PL(g, [[w, 0], [w - 30, 0], [w - 14, h], [w, h]], "#c2563e"); }),
  fenetre2: (g, w, h) => croisee(g, w, h, () => { g.fillStyle = D(g, 0, 0, w, h, "#3f5a6e", "#8fb0c4", "#4a6478"); g.fillRect(0, 0, w, h); for (let y = 8; y < h * .7; y += 7) B(g, 0, y, w, 4, "#d8dce0b0"); PL(g, [[10, h], [54, 0], [80, 0], [36, h]], "#ffffff26"); }),
  fenetre3: (g, w, h) => croisee(g, w, h, () => { g.fillStyle = D(g, 0, 0, w, h, "#1d2c3a", "#4a6a80", "#23323f"); g.fillRect(0, 0, w, h); B(g, 0, h * .55, w, 3, "#e8dcc0"); B(g, 0, h * .55, w, h, "#efe6d2d0"); for (let i = 0; i < 9; i++) B(g, i * 14, h * .56, 2, 80, "#c9bfa8"); A(g, 30, h * .86 - 18, 20, 18, 3, "#b8563a"); O(g, 40, h * .7, 13, "#5a9a4a", 11); PL(g, [[70, 0], [90, 0], [46, h], [26, h]], "#ffffff1c"); }),
  porte1(g, w, h) { B(g, 0, 0, w, h, "#d8d2c4"); B(g, 8, 8, w - 16, h - 8, "#2f5a4a"); for (const [y, k] of [[22, 88], [124, 104]]) { B(g, 22, y, w - 44, k, "#264a3d"); g.strokeStyle = "#4a7a68"; g.lineWidth = 3; g.strokeRect(22, y, w - 44, k); } B(g, 34, 34, w - 68, 34, "#9fc4d0"); O(g, w - 21, 124, 5, "#e8c86a"); B(g, 48, 108, 28, 6, "#e8c86a"); T(g, "7", w / 2, 88, 20, "#e8c86a", "center", 900); },
  porte2(g, w, h) { B(g, 0, 0, w, h, "#4a5056"); B(g, 7, 7, w - 14, h - 7, "#7a838a"); relief(g, 7, 7, w - 14, h - 7); for (let i = 0; i < 6; i++) B(g, 24, 200 + i * 7, w - 48, 3, "#5a626a"); B(g, 78, 116, 30, 7, "#c9d0d5"); B(g, 100, 110, 9, 20, "#c9d0d5"); B(g, 22, 40, 50, 30, "#f2c230"); T(g, "PRIVÉ", 47, 55, 14, "#1c1c1c", "center", 900); },
  plaque1(g, w, h) { B(g, 0, 0, w, h, "#1f5a3a"); g.strokeStyle = "#f4f6ee"; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8); T(g, "RUE DU SUCRE", w / 2, h / 2 + 1, 15, "#f4f6ee", "center", 800, w - 16); },
  plaque2(g, w, h) { B(g, 0, 0, w, h, "#20406a"); g.strokeStyle = "#f4f6ee"; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8); T(g, "IMP. DES ROUX", w / 2, h / 2 + 1, 15, "#f4f6ee", "center", 800, w - 16); },
};
const DESSINS = { ...RAYONS, ...PAPIERS, ...ECRANS, ...FACADES };

/** Empreinte du dessin : change dès qu'une image est retouchée (textures et décors gardés sur le disque refaits). */
export const PLANCHE_V = (() => { let h = 2166136261; const s = [JSON.stringify(P.TUILES), ...Object.values(DESSINS), livres, conserve, bouteille, cagette, bonhomme, cadre, ecran, devanture, croisee, distributeur].map(String).join("|"); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); })();
export const TUILES = P.TUILES;
export const manquantes = Object.keys(P.TUILES).filter(k => !DESSINS[k]);
/** Dessine toute la planche. Le bord de chaque image est étiré de deux pixels : pas de liseré quand on la voit de loin. */
export function dessinePlanche(g, w, h) {
  g.clearRect(0, 0, w, h); const kx = w / P.L, ky = h / P.H; let n = 0;
  for (const [nom, t] of Object.entries(P.TUILES)) {
    const f = DESSINS[nom]; if (!f) continue; const r = seeded(7000 + 131 * ++n);
    g.save(); g.scale(kx, ky); g.translate(t.x, t.y); g.beginPath(); g.rect(0, 0, t.w, t.h); g.clip(); f(g, t.w, t.h, r); g.restore();
  }
  const c = g.canvas;
  for (const t of Object.values(P.TUILES)) { const x = t.x * kx, y = t.y * ky, a = t.w * kx, b = t.h * ky; g.drawImage(c, x, y, 1, b, x - 2, y, 2, b); g.drawImage(c, x + a - 1, y, 1, b, x + a, y, 2, b); g.drawImage(c, x, y, a, 1, x, y - 2, a, 2); g.drawImage(c, x, y + b - 1, a, 1, x, y + b, a, 2); }
}
