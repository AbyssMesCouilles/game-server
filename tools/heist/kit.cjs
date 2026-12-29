// Atelier des lieux du Braquage. On décrit des pièces (rectangles) et des ouvertures entre elles : le kit construit les murs, les
// portes, les vitres, les sols, les plafonds, les plinthes, puis place les gardes, le butin et les objets.
// Unités : mètres. x vers l'est, z vers le sud, y vers le haut. ry = 0 regarde vers +z (sud), PI/2 vers +x (est).
const TUILES = require("../../shared/planche").TUILES;
const ECRANS = /^(tele|pc|dab|caisse|arcade|horaires|cctv|menuLed|sortie|distrib)/;
const EP = 0.18; // épaisseur des murs
const r2 = v => Math.round(v * 1000) / 1000;
const hex = c => { const n = parseInt(c, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const ton = (c, k) => hex(c).map(v => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, k) => { const A = hex(a), B = hex(b); return A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Couleur moyenne des textures : la teinte est corrigée pour que le résultat à l'écran soit la couleur demandée.
const MOY = { wood: "8d6d48", woodDark: "856444", dirt: "7a6349", grass: "4c7734", brick: "663025", rock: "9a978f" }, lin = v => (v / 255) ** 2.2;
const teinte = (look, c) => { const M = MOY[look]; if (!M || !c) return c; const m = hex(M); return hex(c).map((v, i) => Math.max(0, Math.min(255, Math.round(Math.min(1, lin(v) / lin(m[i])) ** (1 / 2.2) * 255))).toString(16).padStart(2, "0")).join(""); };

// Sols : matière, couleur, taille du motif (m), bruit des pas
const SOLS = {
  marbre: ["tile", "e9e4da", 4, "concrete"], marbreNoir: ["tile", "3a3b42", 4, "concrete"], carrelage: ["tile", "d6dcdd", 2, "concrete"], damier: ["tile", "cfc7b6", 3, "concrete"], terre: ["dirt", "8a7052", 5, "dirt"],
  parquet: ["wood", "b98554", 3, "wood"], parquetSombre: ["wood", "6d4a32", 3, "wood"], planches: ["woodDark", "8c6b4a", 3, "wood"], beton: ["concrete", "a5a6a3", 2.5, "concrete"], metal: ["tile", "848c93", 2, "metal"], tole: ["metalSheet", "9aa1a8", 2, "metal"],
  moquette: ["paint", "7d2f3b", 4, "wood"], moquetteBleue: ["paint", "2f4560", 4, "wood"], moquetteVerte: ["paint", "2f5a49", 4, "wood"], tapis: ["paint", "8c3b2e", 4, "wood"], lino: ["paint", "c3cbc6", 4, "concrete"], blanc: ["paint", "eceff0", 4, "concrete"],
  herbe: ["grass", "7c9a55", 6, "grass"], gravier: ["rock", "a59d8c", 5, "dirt"], pave: ["tile", "8f8b83", 3, "concrete"], asphalte: ["paint", "3b3e42", 6, "concrete"], neige: ["snow", "f0f4fa", 6, "dirt"], lune: ["snow", "9c9ca6", 7, "dirt"], sable: ["snow", "dcc493", 7, "dirt"],
};

class Lieu {
  constructor(o) {
    this.o = o; this.half = o.half; this.rnd = mulberry([...o.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 17));
    this.m = { id: "heist-" + o.id, mode: "heist", name: o.nom, desc: o.desc, half: o.half, wall: { height: o.mur ?? 5, thick: 1 }, theme: { fog: "0d1320", fogNear: 60, fogFar: 170, sun: 0.9, sunColor: "9fb4e8", sunAz: 140, sunElev: 48, skyColor: "0d1320", hemi: 1.75, hemiSky: "dfe6f5", hemiGround: "a39c92", envIntensity: 0.35, groundMat: "asphalt", outside: "city", noPoles: true, ...o.theme },
      containers: [], crates: [], barriers: [], barrels: [], boxes: [], decor: [], holes: [], spawns: [], spots: [], lights: [], ladders: [], npcRoutes: [], beds: [], shelters: [], doors: [], propsGrab: [], pickupCount: 0 };
    this.h = { gardes: [], butin: [], objets: [], cameras: [], lasers: [], postes: [], cachettes: [], entrees: [], zones: [], etages: [], armes: o.armes || {}, cible: o.cible || 240, notes: o.notes || [] };
    this.floors = []; this.fl = null; this.k = 1; this.doorN = 0; this.gid = 0;
  }
  // ---------- volumes de base ----------
  box(x0, y0, z0, x1, y1, z1, look = "paint", color = "ffffff", o = {}) {
    const b = { min: [r2(Math.min(x0, x1)), r2(Math.min(y0, y1)), r2(Math.min(z0, z1))], max: [r2(Math.max(x0, x1)), r2(Math.max(y0, y1)), r2(Math.max(z0, z1))], mat: o.mat || (look === "wood" || look === "woodDark" ? "wood" : look === "metalSheet" || look === "carPaint" ? "metal" : "concrete"), look, color: teinte(look, this.k === 1 ? color : ton(color, this.k)), climbable: o.climbable ?? true };
    if (o.par) b.par = [0, 0, 0, o.par, o.par, o.par]; for (const q of ["hidden", "pass", "brk"]) if (o[q]) b[q] = o[q]; this.m.boxes.push(b); return b;
  }
  /** Boîte posée par son centre : x, y (dessous), z, largeur, hauteur, profondeur. */
  bloc(x, y, z, w, h, d, look, color, o) { return this.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, look, color, o); }
  /** Détail sans collision. rot : { rotX, rotY, rotZ }. */
  art(x, y, z, w, h, d, color = "ffffff", look = "paint", rot = null) { const o = { min: [r2(x - w / 2), r2(y), r2(z - d / 2)], max: [r2(x + w / 2), r2(y + h), r2(z + d / 2)], look, color: teinte(look, look === "glowPool" ? ton(color, this.k * 0.5) : this.k === 1 || look === "light" ? color : ton(color, this.k)), ...rot }; this.m.decor.push(o); return o; }
  cyl(x, y, z, r, h, color = "ffffff", r2_ = r, look = "paint", seg = 12) { this.m.decor.push({ type: "cyl", x: r2(x), z: r2(z), y0: r2(y), y1: r2(y + h), r: r2(r), r2: r2(r2_), seg, look, color: teinte(look, this.k === 1 || look === "light" ? color : ton(color, this.k)) }); }
  boule(x, y, z, r, color = "ffffff", look = "paint", o = {}) { this.m.decor.push({ type: "sphere", x: r2(x), y: r2(y), z: r2(z), r: r2(r), look, color: this.k === 1 || look === "light" ? color : ton(color, this.k), ...o }); }
  /** Collision invisible (le meuble détaillé est dessiné à côté avec art/cyl). */
  masse(x, y, z, w, h, d, mat = "wood") { this.m.boxes.push({ min: [r2(x - w / 2), r2(y), r2(z - d / 2)], max: [r2(x + w / 2), r2(y + h), r2(z + d / 2)], mat, look: "paint", hidden: true, climbable: true }); }
  /** Petit repère tourné : place(x, z, ry)(dx, dz) donne la position réelle d'un point du meuble. */
  rep(x, z, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry); return (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c]; }
  panneau(texte, x, y, z, w, h, color = "192435", ry = 0) { const e = Math.abs(Math.sin(ry)) > 0.7; this.m.decor.push({ min: [r2(x - (e ? 0.05 : w / 2)), r2(y), r2(z - (e ? w / 2 : 0.05))], max: [r2(x + (e ? 0.05 : w / 2)), r2(y + h), r2(z + (e ? w / 2 : 0.05))], look: "sign", text: texte, color }); }
  /** Image de la planche posée sur un mur (face à ry) ou au sol (flat) ; w en mètres, hauteur déduite. (x, y, z) : milieu du bas. */
  image(nom, x, y, z, w, ry = 0, o = {}) { const t = TUILES[nom]; if (!t) throw new Error("image inconnue : " + nom); const W = w || t.m, H = o.h || W * t.h / t.w; this.m.decor.push({ type: "img", img: nom, x: r2(x), y: r2(o.flat ? y : y + H / 2), z: r2(z), w: r2(W), h: r2(H), ry: r2(ry), ...(o.flat ? { flat: 1 } : {}), look: o.lum ?? ECRANS.test(nom) ? "imgLum" : "img", color: o.color || (this.k === 1 ? "ffffff" : ton("ffffff", this.k)) }); }
  lampe(x, y, z, i = 26, d = 18, c = "ffe2b0") { this.m.lights.push({ x, y, z, i, d, c }); }

  // ---------- plan : étages, pièces, ouvertures ----------
  /** Nouvel étage : y = niveau du sol, h = hauteur sous plafond. Les pièces suivantes s'y rangent. */
  etage(y, h, nom = "") { this.fl = { y, h, nom, rooms: [], opens: [], trous: [] }; this.floors.push(this.fl); this.h.etages.push({ y, h, nom }); return this; }
  /** Pièce rectangulaire. o : sol, mur (couleur), bas (soubassement), accent (plinthe et corniche), plafond (couleur ou false), sombre, lum (couleur, ou false). */
  piece(id, nom, x0, z0, x1, z1, o = {}) { const R = { id, nom, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), sol: "carrelage", mur: "e6e0d4", accent: "f4f1ea", plafond: "e9e7e1", lum: "fff1d6", ...o, y: this.fl.y, h: o.h || this.fl.h }; this.fl.rooms.push(R); return R; }
  p(id) { for (const f of this.floors) { const r = f.rooms.find(q => q.id === id); if (r) return r; } throw new Error(this.o.id + " : pièce inconnue " + id); }
  /** Mur commun entre deux pièces (b = null : façade ; cote : "n", "s", "e", "o"). Renvoie { ax, c, a, b } : ax = axe du mur. */
  mitoyen(a, b, cote) {
    const A = this.p(a); if (!b) { const s = { n: ["x", A.z0], s: ["x", A.z1], o: ["z", A.x0], e: ["z", A.x1] }[cote]; if (!s) throw new Error(this.o.id + " : côté manquant pour " + a); return { ax: s[0], c: s[1], a: s[0] === "x" ? A.x0 : A.z0, b: s[0] === "x" ? A.x1 : A.z1, f: A.f }; }
    const B = this.p(b), eq = (u, v) => Math.abs(u - v) < 0.02;
    for (const [ax, c1, c2, a0, a1, b0, b1] of [["x", A.z1, B.z0, A.x0, A.x1, B.x0, B.x1], ["x", A.z0, B.z1, A.x0, A.x1, B.x0, B.x1], ["z", A.x1, B.x0, A.z0, A.z1, B.z0, B.z1], ["z", A.x0, B.x1, A.z0, A.z1, B.z0, B.z1]]) if (eq(c1, c2)) { const lo = Math.max(a0, b0), hi = Math.min(a1, b1); if (hi - lo > 0.6) return { ax, c: c1, a: lo, b: hi }; }
    throw new Error(this.o.id + " : " + a + " et " + b + " ne se touchent pas");
  }
  /** Ouverture. type : porte, arche, vitre, guichet, fenetre. o : at (0 à 1 le long du mur commun, ou at en mètres avec m:true), w, h, lock ("crochet" ou "carte"), ouverte, cote (façade). */
  ouvre(type, a, b, o = {}) {
    const M = this.mitoyen(a, b, o.cote), F = this.floors.find(f => f.rooms.some(r => r.id === a)), w = o.w || { porte: 1.3, arche: 2.4, vitre: 2.6, guichet: 3, fenetre: 1.8 }[type], at = o.m != null ? o.m : M.a + (M.b - M.a) * (o.at ?? 0.5);
    if (at - w / 2 < M.a + 0.12 || at + w / 2 > M.b - 0.12) throw new Error(`${this.o.id} : ouverture ${type} ${a}/${b || o.cote} trop près d'un angle (${at.toFixed(1)}, mur ${M.a} à ${M.b})`);
    F.opens.push({ type, ax: M.ax, c: M.c, at, w, h: o.h || (type === "porte" ? 2.25 : type === "arche" ? 2.6 : 2.4), y0: o.y0 ?? { vitre: 0.05, guichet: 1.08, fenetre: 0.95 }[type] ?? 0, lock: o.lock, lockD: o.lockD, ouverte: o.ouverte, inn: o.inn || 1, cadre: o.cadre || "8a7a62", id: o.id }); return this;
  }
  porte(a, b, o) { return this.ouvre("porte", a, b, o); } arche(a, b, o) { return this.ouvre("arche", a, b, o); } vitre(a, b, o) { return this.ouvre("vitre", a, b, o); } guichet(a, b, o) { return this.ouvre("guichet", a, b, o); } fenetre(a, cote, o) { return this.ouvre("fenetre", a, null, { cote, ...o }); }
  /** Trémie (escalier, vide sur hall) : le plancher de l'étage courant n'y est pas posé, ni le plafond de l'étage du dessous. */
  tremie(x0, z0, x1, z1) { this.fl.trous.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]); return this; }
  /** Escalier droit. (x, z) : milieu de la première marche ; dir : "n", "s", "e", "o" (sens de la montée). Renvoie la longueur. */
  escalier(x, z, dir, w, y0, y1, o = {}) {
    const n = Math.ceil((y1 - y0) / 0.2), run = o.giron || 0.3, u = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] }[dir], look = o.look || "stairs", col = o.color || "b9b2a4";
    for (let i = 0; i < n; i++) { const c = [x + u[0] * run * (i + 0.5), z + u[1] * run * (i + 0.5)], top = y0 + (y1 - y0) * (i + 1) / n, a = u[0] ? run : w, b = u[0] ? w : run, base = o.plein ? y0 : Math.max(y0, top - 0.42); this.box(c[0] - a / 2, base, c[1] - b / 2, c[0] + a / 2, top, c[1] + b / 2, look, col); this.art(c[0] - u[0] * run * 0.42, top, c[1] - u[1] * run * 0.42, u[0] ? 0.05 : w, 0.012, u[0] ? w : 0.05, o.nez || "d8b25a"); }
    if (o.rampe !== false) for (const s of [-1, 1]) for (let i = 0; i < n; i += 3) { const c = [x + u[0] * run * (i + 0.5) + (u[0] ? 0 : s * (w / 2 - 0.05)), z + u[1] * run * (i + 0.5) + (u[0] ? s * (w / 2 - 0.05) : 0)], top = y0 + (y1 - y0) * (i + 1) / n; this.art(c[0], top, c[1], 0.05, 0.92, 0.05, "4a4038"); this.art(c[0] + u[0] * run, top + 0.86, c[1] + u[1] * run, u[0] ? run * 3.2 : 0.07, 0.07, u[0] ? 0.07 : run * 3.2, "7a5636", "wood", u[0] ? { rotZ: u[0] * Math.atan2(y1 - y0, n * run) } : { rotX: -u[1] * Math.atan2(y1 - y0, n * run) }); }
    return n * run;
  }
  garde_corps(x0, z0, x1, z1, y, color = "b9bcc0") { const a = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = a ? Math.abs(x1 - x0) : Math.abs(z1 - z0), n = Math.max(1, Math.round(L / 1.2)); this.m.boxes.push({ min: [r2(Math.min(x0, x1) - 0.05), y, r2(Math.min(z0, z1) - 0.05)], max: [r2(Math.max(x0, x1) + 0.05), r2(y + 1.02), r2(Math.max(z0, z1) + 0.05)], mat: "metal", look: "paint", hidden: true, climbable: true, pass: true }); for (let i = 0; i <= n; i++) { const k = i / n; this.art(x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k, 0.05, 1, 0.05, color); } for (const h of [0.35, 0.65, 0.98]) this.art((x0 + x1) / 2, y + h, (z0 + z1) / 2, a ? L : 0.04, 0.04, a ? 0.04 : L, h > 0.9 ? ton(color, 0.8) : color); }

  // ---------- construction du plan ----------
  batir() {
    for (const F of this.floors) if (F.y < -0.5) { const l = F.rooms; this.m.holes.push([Math.min(...l.map(r => r.x0)), Math.min(...l.map(r => r.z0)), Math.max(...l.map(r => r.x1)), Math.max(...l.map(r => r.z1))]); } // sous-sol : le terrain est ouvert, le rez-de-chaussée le recouvre
    for (const [fi, F] of this.floors.entries()) {
      const up = this.floors[fi + 1], y = F.y, lignes = new Map();
      for (const R of F.rooms) {
        this.k = R.sombre ? 0.42 : 1; const S = SOLS[R.sol] || SOLS.carrelage, w = R.x1 - R.x0, d = R.z1 - R.z0, yb = Math.abs(y) > 0.05 || this.floors.some(f => f.y < -0.5) ? y - 0.22 : -0.08;
        if (R.sol) for (const q of this.moins([R.x0, R.z0, R.x1, R.z1], F.trous)) this.box(q[0], yb, q[1], q[2], y + 0.02, q[3], S[0], R.teinte || S[1], { par: S[2], mat: S[3], climbable: false });
        if (R.tapis) this.art((R.x0 + R.x1) / 2, y + 0.02, (R.z0 + R.z1) / 2, w * 0.62, 0.012, d * 0.62, R.tapis);
        if (R.plafond) { const t = y + R.h; for (const q of this.moins([R.x0, R.z0, R.x1, R.z1], up ? up.trous : [])) { if (!(up && up.rooms.some(r => r.x0 <= q[0] + 0.01 && r.x1 >= q[2] - 0.01 && r.z0 <= q[1] + 0.01 && r.z1 >= q[3] - 0.01))) this.box(q[0], t, q[1], q[2], t + 0.2, q[3], "paint", R.plafond, { climbable: false }); else this.art((q[0] + q[2]) / 2, t - 0.02, (q[1] + q[3]) / 2, q[2] - q[0], 0.02, q[3] - q[1], R.plafond); } }
        if (R.lum && !R.sombre) this.eclaire(R);
        // plinthes et corniches côté pièce
        for (const [ax, c, a, b, s] of [["x", R.z0, R.x0, R.x1, 1], ["x", R.z1, R.x0, R.x1, -1], ["z", R.x0, R.z0, R.z1, 1], ["z", R.x1, R.z0, R.z1, -1]]) {
          const key = ax + "|" + r2(c); if (!lignes.has(key)) lignes.set(key, { ax, c, iv: [], faces: [] }); const L = lignes.get(key); L.iv.push([a, b]); L.faces.push({ a, b, s, R });
        }
        this.h.zones.push({ nom: R.nom, x0: r2(R.x0), z0: r2(R.z0), x1: r2(R.x1), z1: r2(R.z1), y0: y, y1: r2(y + R.h + 0.1), ...(R.sombre ? { sombre: true } : {}) }); this.k = 1;
      }
      for (const L of lignes.values()) this.mur(F, L);
    }
  }
  /** Rectangle moins des trous : liste de rectangles. */
  moins(r, trous) { let l = [r]; for (const t of trous) { const n = []; for (const q of l) { const x0 = Math.max(q[0], t[0]), z0 = Math.max(q[1], t[1]), x1 = Math.min(q[2], t[2]), z1 = Math.min(q[3], t[3]); if (x0 >= x1 - 0.01 || z0 >= z1 - 0.01) { n.push(q); continue; } if (q[1] < z0 - 0.01) n.push([q[0], q[1], q[2], z0]); if (q[3] > z1 + 0.01) n.push([q[0], z1, q[2], q[3]]); if (q[0] < x0 - 0.01) n.push([q[0], z0, x0, z1]); if (q[2] > x1 + 0.01) n.push([x1, z0, q[2], z1]); } l = n; } return l; }
  eclaire(R) { const w = R.x1 - R.x0, d = R.z1 - R.z0, nx = Math.max(1, Math.round(w / 6)), nz = Math.max(1, Math.round(d / 6)), y = R.y + R.h; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = R.x0 + (i + 0.5) * w / nx, z = R.z0 + (j + 0.5) * d / nz; if (R.lustre) { this.cyl(x, y - 0.75, z, 0.02, 0.75, "8a6a35"); this.cyl(x, y - 0.95, z, 0.42, 0.22, R.lum, 0.2, "light"); this.cyl(x, y - 0.74, z, 0.45, 0.05, "c99a3f"); } else { this.art(x, y - 0.05, z, w > d ? 1.5 : 0.34, 0.04, w > d ? 0.34 : 1.5, "d5d7d8"); this.art(x, y - 0.062, z, w > d ? 1.38 : 0.24, 0.02, w > d ? 0.24 : 1.38, R.lum, "light"); } this.art(x, (R.sol ? R.y : Math.max(...this.floors.filter(f => f.y < R.y - 1).map(f => f.y))) + 0.034, z, 3.6, 0.004, 3.6, R.lum, "glowPool"); } }
  mur(F, L) {
    const iv = L.iv.sort((a, b) => a[0] - b[0]), segs = []; for (const [a, b] of iv) { const q = segs[segs.length - 1]; if (q && a <= q[1] + 0.02) q[1] = Math.max(q[1], b); else segs.push([a, b]); }
    const y = F.y, X = L.ax === "x", up = this.floors.find(f => f.y > y + 1 && f.rooms.some(r => X ? r.z0 <= L.c + 0.02 && r.z1 >= L.c - 0.02 && r.x0 < L.iv[L.iv.length - 1][1] && r.x1 > L.iv[0][0] : r.x0 <= L.c + 0.02 && r.x1 >= L.c - 0.02 && r.z0 < L.iv[L.iv.length - 1][1] && r.z1 > L.iv[0][0])), opens = F.opens.filter(o => o.ax === L.ax && Math.abs(o.c - L.c) < 0.03).sort((a, b) => a.at - b.at);
    const put = (a, b, y0, y1, look, color, e = EP, off = 0, o = {}) => X ? this.box(a, y0, L.c + off - e / 2, b, y1, L.c + off + e / 2, look, color, o) : this.box(L.c + off - e / 2, y0, a, L.c + off + e / 2, y1, b, look, color, o);
    const deco = (a, b, y0, h, e, off, color, look = "paint") => X ? this.art((a + b) / 2, y0, L.c + off, b - a, h, e, color, look) : this.art(L.c + off, y0, (a + b) / 2, e, h, b - a, color, look);
    for (const [s0, s1] of segs) {
      const h = Math.max(...L.faces.filter(f => f.b > s0 + 0.01 && f.a < s1 - 0.01).map(f => f.R.h)), t = y + h, tw = up ? up.y - 0.001 : t + 0.2, here = opens.filter(o => o.at > s0 && o.at < s1);
      const parts = []; let c = s0 - (segs.length ? EP / 2 : 0); const fin = s1 + EP / 2;
      for (const o of here) { const a = o.at - o.w / 2, b = o.at + o.w / 2; if (a > c + 0.01) parts.push([c, a, y, tw]); if (o.y0 > 0.06) parts.push([a, b, y, y + o.y0]); if (y + o.h < tw - 0.02) parts.push([a, b, y + o.h, tw]); c = b; this.ouverture(F, L, o, put, deco); }
      if (fin > c + 0.01) parts.push([c, fin, y, tw]);
      for (const [a, b, y0, y1] of parts) {
        const ext = [-1, 1].some(side => this.libre(L, side, a, b).length); put(a, b, y0, y1, ext ? this.o.extMat || "brick" : "paint", ext ? this.o.exterieur || "b7a88f" : L.faces[0].R.mur, EP, 0, ext ? { par: this.o.extPar || 2, climbable: false } : { climbable: false });
        for (const f of L.faces) { const u = Math.max(a, f.a + EP / 2), v = Math.min(b, f.b - EP / 2); if (v - u < 0.03) continue; const R = f.R, off = f.s * (EP / 2 + 0.008), kk = this.k, y2 = Math.min(y1, y + R.h); if (y2 - y0 < 0.02) continue; this.k = R.sombre ? 0.42 : 1;
          deco(u, v, y0, y2 - y0, 0.016, off, R.mur, R.matiere || "paint"); if (R.bas && y0 < y + 0.5) { deco(u, v, y0, Math.min(1.05, y2 - y0), 0.03, f.s * (EP / 2 + 0.018), R.bas, R.basMat || "paint"); if (y1 > y + 1.04) deco(u, v, y + 1.03, 0.06, 0.05, f.s * (EP / 2 + 0.03), R.accent); }
          if (y0 < y + 0.05) deco(u, v, y0, 0.12, 0.035, f.s * (EP / 2 + 0.022), R.accent); if (y2 > y + R.h - 0.05) deco(u, v, y + R.h - 0.1, 0.1, 0.06, f.s * (EP / 2 + 0.03), R.accent); this.k = kk; }
        for (const side of [-1, 1]) for (const [a1, b1] of this.libre(L, side, a, b)) { if (y1 > tw - 0.05 && y > -1) deco(a1, b1, up ? tw - 0.12 : tw - 0.16, up ? 0.2 : 0.4, up ? 0.12 : 0.24, side * (EP / 2 + (up ? 0.05 : 0.09)), this.o.corniche || "ded4c1"); }
      }
    }
  }
  /** Morceaux du mur [a, b] sans pièce de ce côté : la façade. */
  libre(L, side, a, b) { let l = [[a, b]]; for (const f of L.faces) if (f.s === side) { const n = []; for (const [u, v] of l) { if (f.b <= u + 0.01 || f.a >= v - 0.01) { n.push([u, v]); continue; } if (f.a > u + 0.25) n.push([u, f.a]); if (f.b < v - 0.25) n.push([f.b, v]); } l = n; } return l.filter(([u, v]) => v - u > 0.2); }
  ouverture(F, L, o, put, deco) {
    const X = L.ax === "x", a = o.at - o.w / 2, b = o.at + o.w / 2, y = F.y, c = o.cadre, top = y + o.h;
    const cadre = (u, v, y0, h) => { deco(u, v, y0, h, EP + 0.09, 0, c); };
    if (o.type !== "vitre" || o.y0 > 0.2) { cadre(a - 0.07, a, y + (o.y0 > 0.06 ? o.y0 : 0), o.h - (o.y0 > 0.06 ? o.y0 : 0) + 0.07); cadre(b, b + 0.07, y + (o.y0 > 0.06 ? o.y0 : 0), o.h - (o.y0 > 0.06 ? o.y0 : 0) + 0.07); cadre(a, b, top, 0.07); }
    if (o.type === "porte") { const id = o.id || "p" + (++this.doorN), d = { id, x: X ? r2(o.at) : r2(L.c), y: y + 0.02, z: X ? r2(L.c) : r2(o.at), ax: L.ax, w: o.w, h: o.h, inn: o.inn }; if (o.lock) { d.lock = o.lock; if (o.lockD) d.lockD = o.lockD; } if (o.ouverte) d.ouverte = true; this.m.doors.push(d);
      if (o.lock) for (const s of [-1, 1]) { const u = b + 0.24, off = s * (EP / 2 + 0.03); if (X) { this.art(u, y + 1.12, L.c + off, 0.13, 0.2, 0.045, "2a2e36"); this.art(u, y + 1.25, L.c + off + s * 0.02, 0.07, 0.03, 0.02, o.lock === "carte" ? "ff4a3a" : "ffb84a", "light"); } else { this.art(L.c + off, y + 1.12, u, 0.045, 0.2, 0.13, "2a2e36"); this.art(L.c + off + s * 0.02, y + 1.25, u, 0.02, 0.03, 0.07, o.lock === "carte" ? "ff4a3a" : "ffb84a", "light"); } } }
    if (o.type === "vitre" || o.type === "guichet" || o.type === "fenetre") { const y0 = y + o.y0, n = Math.max(1, Math.round(o.w / 1.5)); for (let i = 0; i < n; i++) { const u = a + o.w * i / n, v = a + o.w * (i + 1) / n; put(u + 0.02, v - 0.02, y0, top - (o.type === "guichet" ? 0 : 0), "glass", "bfe0ea", 0.05); if (i) deco(u - 0.025, u + 0.025, y0, o.h - o.y0, 0.09, 0, c); } if (o.type === "guichet") { put(a, b, y0 - 0.05, y0, "woodDark", "6a4a32", 0.62); } deco(a, b, y0 - 0.04, 0.05, EP + 0.12, 0, c); }
  }

  /** Sol extérieur ou cour (sans murs). */
  sol(x0, z0, x1, z1, genre, o = {}) { const S = SOLS[genre], y = o.y || 0; this.box(x0, y ? y - 0.25 : -0.09, z0, x1, y + 0.012, z1, S[0], o.teinte || S[1], { par: S[2], mat: S[3], climbable: false }); if (o.nom) this.zone(o.nom, x0, z0, x1, z1, { ...o, y }); }
  zone(nom, x0, z0, x1, z1, o = {}) { const y = o.y || 0; (this.dehors ||= []).push({ nom, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), y0: y, y1: y + (o.h || 6), ...(o.sombre ? { sombre: true } : {}) }); }
  /** Grille ou barreaux : on voit et on tire au travers, on ne passe pas. */
  grille(x0, z0, x1, z1, y, h = 2.4, color = "3b4046", pas = 0.16) { const a = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = a ? Math.abs(x1 - x0) : Math.abs(z1 - z0), n = Math.round(L / pas); this.m.boxes.push({ min: [r2(Math.min(x0, x1) - 0.04), y, r2(Math.min(z0, z1) - 0.04)], max: [r2(Math.max(x0, x1) + 0.04), r2(y + h), r2(Math.max(z0, z1) + 0.04)], mat: "metal", look: "paint", hidden: true, pass: true, climbable: true }); for (let i = 0; i <= n; i++) this.art(x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n, 0.035, h, 0.035, color); for (const u of [0.06, h * 0.5, h - 0.06]) this.art((x0 + x1) / 2, y + u, (z0 + z1) / 2, a ? L : 0.05, 0.05, a ? 0.05 : L, ton(color, 0.85)); }
  // ---------- gardes, butin, objets ----------
  /** Point d'une pièce : pos("hall", 0.5, 0.2) = au milieu en largeur, à 20 % en profondeur. */
  pos(id, u = 0.5, v = 0.5, m = 0.6) { const R = this.p(id); return [r2(R.x0 + m + (R.x1 - R.x0 - 2 * m) * u), R.y + 0.02, r2(R.z0 + m + (R.z1 - R.z0 - 2 * m) * v)]; }
  y() { return (this.fl?.y || 0) + 0.02; }
  /** Garde. o.route : [[x, z, pause, geste, ry], …] ou o.poste : [x, z, ry]. o : d (difficulté mini), act, duo, carte, casque, lampe, boucle:false, hasard (rayon), balaye, y. */
  garde(look, o = {}) { const y = o.y != null ? o.y + 0.02 : this.y(), g = { id: o.id || "g" + (++this.gid), look }; if (o.route) g.route = o.route.map(q => { const l = [q[0], q.y ?? q[5] ?? y, q[1]]; if (q[2]) { l[3] = q[2]; l[4] = q[3] || "garde"; if (q[4] != null) l[5] = r2(q[4]); } return l; }); else g.poste = [o.poste[0], y, o.poste[1], r2(o.poste[2] || 0)]; for (const k of ["d", "act", "duo", "carte", "casque", "lampe", "boucle", "hasard", "balaye", "pas", "sansCasque", "arme", "graine"]) if (o[k] != null) g[k] = o[k]; this.h.gardes.push(g); return g; }
  /** Deux gardes qui discutent face à face. */
  duo(look, x, z, ry = 0, o = {}) { const u = Math.sin(ry) * 0.55, v = Math.cos(ry) * 0.55, a = "g" + (++this.gid), b = "g" + (++this.gid); this.garde(Array.isArray(look) ? look[0] : look, { ...o, id: a, duo: b, act: "discute", poste: [x - u, z - v, ry] }); this.garde(Array.isArray(look) ? look[1] : look, { ...o, id: b, duo: a, act: "discute", poste: [x + u, z + v, ry + Math.PI] }); }
  butin(k, x, y, z, o = {}) { this.h.butin.push({ k, p: [r2(x), r2(y), r2(z)], ry: r2(o.ry || 0), ...(o.t ? { t: o.t } : {}), ...(o.v ? { v: o.v } : {}), ...(o.d ? { d: o.d } : {}), ...(o.nu ? { nu: 1 } : {}) }); }
  objet(k, x, y, z) { this.h.objets.push({ k, p: [r2(x), r2(y), r2(z)] }); }
  camera(x, y, z, ry, o = {}) { this.h.cameras.push({ p: [r2(x), r2(y), r2(z)], ry: r2(ry), arc: o.arc ?? 0.8, periode: o.periode || 9, phase: o.phase || 0, d: o.d || 2 }); }
  laser(a, b, o = {}) { this.h.lasers.push({ a: a.map(r2), b: b.map(r2), ...(o.on ? { on: o.on, off: o.off, phase: o.phase || 0 } : {}), d: o.d || 3 }); }
  /** Console de sécurité : coupe caméras et lasers un moment. */
  poste(x, y, z, ry = 0, ms = 45000) { this.h.postes.push({ p: [r2(x), r2(y), r2(z)], ry: r2(ry), ms }); }
  cachette(x, y, z, ry = 0, genre = "armoire") { this.h.cachettes.push({ p: [r2(x), r2(y), r2(z)], ry: r2(ry), genre }); }
  entree(nom, x, z, ry, desc = "", y = 0) { this.h.entrees.push({ nom, desc, p: [r2(x), r2(y + 0.02), r2(z), r2(ry)] }); this.m.spawns.push([r2(x), r2(y + 0.02), r2(z)]); }
  fini() { this.batir(); this.h.etages = this.floors.map(f => ({ y: f.y, h: f.h, nom: f.nom })); this.h.zones.push(...(this.dehors || [])); this.m.heist = this.h; return this; }
}
module.exports = { Lieu, SOLS, ton, mix, mulberry, r2, EP };
