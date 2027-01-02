// « Tes idées » : trois revêtements d'armes (pull de mamie, immeuble d'en face, ticket de caisse). Mêmes règles que vague3/motifs*.js :
// 256 × 256, raccord sur les quatre bords. Sur le flanc d'un fusil on voit surtout la bande y = -17 à 77.
import { ajouteMotifs, S, rgb, seeded } from "../sugarAtelierMotifs.js";

// Ce que le jeu sait du joueur (main.js) : ses amis pour le prénom du pull, ses achats pour le ticket. Rien ne sort de son ordinateur.
let potes = [], achats = [];
/** Renvoie vrai si la liste a changé (le motif déjà peint est alors à refaire). */
export function infosIdees(amis, tickets) { const a = JSON.stringify([potes, achats]); potes = amis; achats = tickets; return a !== JSON.stringify([potes, achats]); }

// Lettres en mailles, 3 × 5 : chaque chiffre est une rangée de trois bits
const LETTRES = { A: "25755", B: "65656", C: "34443", D: "65556", E: "74647", F: "74644", G: "34553", H: "55755", I: "72227", J: "11152", K: "55655", L: "44447", M: "57755", N: "65555", O: "25552", P: "65644", Q: "25563", R: "65655", S: "34216", T: "72222", U: "55557", V: "55552", W: "55775", X: "55255", Y: "55222", Z: "71247", 0: "75557", 1: "26227", 2: "61247", 3: "61216", 4: "55711", 5: "74616", 6: "34757", 7: "71222", 8: "75757", 9: "75716" };
const prenom = () => {
  const L = potes.map(n => String(n).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7)).filter(n => n.length > 1);
  return L.length ? L[Math.floor(Date.now() / 86400000) % L.length] : "MAMIE"; // un pote différent chaque jour
};

export const MOTIFS = {
  i_pull(g) { // jersey : 32 × 32 mailles en V, frise de cochons, prénom d'un pote
    const ROUGE = ["#a3222f", "#b32c39"], CREME = "#f6ead2", VERT = "#1f5a48", N = 32, P = S / N, nom = prenom(), M = Array.from({ length: N }, () => new Uint8Array(N));
    const pose = (x, y, v) => { M[(y + N) % N][(x + N) % N] = v; };
    for (let x = 0; x < N; x++) { for (const y of [0, 15]) pose(x, y, 2); for (const y of [1, 14]) if (x % 2) pose(x, y, 1); for (const y of [17, 30]) pose(x, y, x % 4 < 2 ? 1 : 0); }
    const larg = nom.length * 4 - 1, x0 = (N - larg) >> 1; [...nom].forEach((l, i) => [...(LETTRES[l] || "00000")].forEach((r, j) => { for (let b = 0; b < 3; b++) if (+r >> (2 - b) & 1) pose(x0 + i * 4 + b, 5 + j, 1); }));
    const COCHON = ["#...#", "#####", "#.#.#", "#####", ".###."]; for (let k = 0; k < 4; k++) COCHON.forEach((l, j) => [...l].forEach((c, i) => c === "#" && pose(k * 8 + 1 + i, 21 + j, 1)));
    g.fillStyle = "#6e1520"; g.fillRect(0, 0, S, S); g.lineCap = "round"; g.lineJoin = "round";
    for (let j = -1; j <= N; j++) for (let i = 0; i < N; i++) {
      const v = M[(j + N) % N][i], x = i * P, y = j * P, c = v === 1 ? CREME : v === 2 ? VERT : ROUGE[(i * 7 + j * 3 & 3) === 0 ? 1 : 0];
      for (const [w, t, d] of [[4.3, v === 1 ? "#b8a078" : v === 2 ? "#0e3428" : "#741722", .9], [3, c, 0]]) { g.strokeStyle = t; g.lineWidth = w; g.beginPath(); g.moveTo(x + 1.3, y + .6 + d); g.lineTo(x + P / 2, y + P * .86 + d); g.lineTo(x + P - 1.3, y + .6 + d); g.stroke(); }
    }
  },
  i_immeuble(g) { // façade : quatre étages de huit fenêtres éteintes ; la lumière vient d'une image à part (voir vie)
    g.fillStyle = "#4a3d5c"; g.fillRect(0, 0, S, S); const R = seeded(5);
    for (let y = 0; y < S; y += 8) for (let x = (y / 8 & 1) * 8 - 8; x < S; x += 16) { const k = 62 + R() * 22; g.fillStyle = `rgb(${k + 14},${k},${k + 32})`; g.fillRect(x + .5, y + .5, 15, 7); }
    for (let j = 0; j < 4; j++) { g.fillStyle = "#2c2338"; g.fillRect(0, j * 64 + 57, S, 7); g.fillStyle = "#8a78a4"; g.fillRect(0, j * 64 + 56, S, 2);
      for (let i = 0; i < 8; i++) { const x = i * 32 + 5, y = j * 64 + 9; g.fillStyle = "#cfc2e0"; g.fillRect(x - 2, y - 2, 26, 41); g.fillStyle = "#15121f"; g.fillRect(x, y, 22, 37); g.fillStyle = "#26324a"; g.fillRect(x, y, 22, 12); g.fillStyle = "#cfc2e0"; g.fillRect(x + 10, y, 2, 37); g.fillRect(x, y + 15, 22, 2); if ((i * 5 + j * 3) % 7 === 2) { g.fillStyle = "#9a4a2a"; g.fillRect(x, y + 34, 22, 6); g.fillStyle = "#58a858"; for (let k = 0; k < 5; k++) g.fillRect(x + 1 + k * 4, y + 29 + k % 2 * 2, 3, 6); } } }
  },
  i_ticket(g) { // ticket de caisse : les vrais achats du joueur, huit lignes, code-barres
    g.fillStyle = "#faf8f1"; g.fillRect(0, 0, S, S); const L = achats.slice(0, 5), vide = [["Un cochon", "?"], ["Pull moche", "600"], ["Encore un sac", "800"], ["Regrets", "offert"], ["Baguette", "0,95"]]; if (L.length < 3) L.push(...vide.slice(0, 5 - L.length));
    g.fillStyle = "#1b1b22"; g.textBaseline = "middle"; let y = 16; const ligne = (a, b, gras) => { g.font = `${gras ? 800 : 700} ${gras ? 24 : 20}px Consolas,monospace`; g.textAlign = "left"; g.fillText(a.length > 14 ? a.slice(0, 13) + "…" : a, 8, y); g.textAlign = "right"; g.fillText(b, S - 8, y); y += 27; };
    g.fillStyle = "#ffe45c"; g.fillRect(0, 30, S, 26); g.fillStyle = "#1b1b22"; // un coup de surligneur
    for (const [a, b] of L) ligne(a, b); g.fillRect(8, y - 12, S - 16, 2); y += 2; g.fillStyle = "#c8202c"; ligne("TOTAL", "chut", true); g.fillStyle = "#1b1b22";
    const R = seeded(11); for (let x = 10; x < S - 12;) { const w = 1 + Math.floor(R() * 4); if (y < 232) g.fillRect(x, y - 8, w, 244 - y); x += w + 1 + Math.floor(R() * 3); }
  },
};
/** Lumières de l'immeuble : mêmes fenêtres, avec les gens dedans. L'image saute d'une fenêtre toutes les trois secondes : elles s'allument et s'éteignent sans rien repeindre. */
export function lumieres() {
  const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"), R = seeded(29); g.fillStyle = "#000"; g.fillRect(0, 0, S, S);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
    if (R() > .56) continue; const x = i * 32 + 5, y = j * 64 + 9, q = R(), [a, b, d] = rgb(["#ffcf73", "#ffb25a", "#9fd0ff", "#ffd99a", "#ff9ab8"][Math.floor(R() * 5)]), l = g.createLinearGradient(0, y, 0, y + 37); l.addColorStop(0, `rgb(${a},${b},${d})`); l.addColorStop(1, `rgb(${a * .62 | 0},${b * .55 | 0},${d * .5 | 0})`);
    g.fillStyle = l; g.fillRect(x, y, 10, 15); g.fillRect(x + 12, y, 10, 15); g.fillRect(x, y + 17, 10, 20); g.fillRect(x + 12, y + 17, 10, 20); g.fillStyle = "#1a0f16";
    if (q < .3) { g.beginPath(); g.arc(x + 11, y + 15, 5, 0, 7); g.fill(); g.fillRect(x + 4, y + 20, 14, 17); } else if (q < .45) { g.beginPath(); g.ellipse(x + 11, y + 26, 9, 7, 0, 0, 7); g.fill(); g.fillRect(x + 4, y + 16, 3, 6); g.fillRect(x + 15, y + 16, 3, 6); } else if (q < .62) { g.fillStyle = "#b8304e"; g.fillRect(x, y, 6, 37); g.fillRect(x + 16, y, 6, 37); }
  }
  return c;
}
export const MATIERES = { i_pull: ["atelier", ["#ffffff"], .95, 0], i_immeuble: ["atelier", ["#ffffff"], .7, .05], i_ticket: ["atelier", ["#ffffff"], .8, 0] };
ajouteMotifs(MOTIFS, {});
