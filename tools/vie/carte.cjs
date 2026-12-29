// Enrichisseur de cartes : relit une carte existante, retire ses propres ajouts (marqués k:"vie"), puis en écrit de nouveaux.
// Il se fait passer pour un Lieu du kit de mobilier : tous les meubles K.xxx(L, x, z, ry, options) fonctionnent tels quels.
//   const L = new Carte("city"); L.niveau = 3.2; K.lit(L, x, z, ry); L.fin();
// Piece : une salle rectangulaire qui sait où il reste de la place (portes, escaliers et fenêtres respectés).
const fs = require("fs"), path = require("path");
const { Lieu } = require("../heist/kit.cjs"), K = require("../heist/meubles.cjs");
const DOSSIER = path.join(__dirname, "../../public/data/maps/"), P = Math.PI, r2 = v => Math.round(v * 100) / 100;
const LISTES = ["boxes", "decor", "doors", "spots", "spawns", "npcRoutes", "ladders", "lights"];
const coupe = (a, b, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;

class Carte extends Lieu {
  constructor(id) {
    const M = JSON.parse(fs.readFileSync(DOSSIER + id + ".json", "utf8"));
    super({ id: "vie-" + id, nom: "", desc: "", half: M.half });
    this.M = M; this.fichier = DOSSIER + id + ".json"; this.niveau = 0; this.occ = [];
    for (const k of ["boxes", "decor", "doors"]) M[k] = (M[k] || []).filter(b => b.k !== "vie");
    M.habitants = []; M.shops = [];
    this.m = Object.fromEntries([...LISTES, "propsGrab", "beds", "shelters", "holes"].map(k => [k, []]));
  }
  y() { return this.niveau; }
  objet() {} butin() {} garde() {} duo() {} poste() {}
  /** Habitant immobile : geste, accessoire tenu (journal, livre, tasse). */
  gens(x, z, ry, act, o = {}) { this.M.habitants.push({ skin: o.skin || SKINS[Math.floor(this.rnd() * SKINS.length)], at: [r2(x), r2(z), r2(o.y ?? this.niveau)], ry: r2(ry), act, ...(o.prop ? { prop: o.prop } : {}), ...(o.shop ? { shop: o.shop } : {}), fixe: 1 }); }
  /** Vrai si un rectangle au sol est libre dehors (volumes de la carte et ajouts). */
  libre(R, m = 0.3, y0 = 0.2, y1 = 2.4) {
    const y = this.niveau; if (this.occ.some(o => coupe(R, o, m))) return false;
    for (const l of [this.M.boxes, this.m.boxes]) for (const b of l) if (b.max[1] > y + y0 && b.min[1] < y + y1 && coupe(R, [b.min[0], b.min[2], b.max[0], b.max[2]], m)) return false;
    return true;
  }
  /** Meuble dehors si la place est libre ; w × d dans le repère du meuble. */
  pose(nom, x, z, ry, w, d, o, m) { const q = Math.abs(Math.sin(ry)) > 0.7, a = (q ? d : w) / 2, b = (q ? w : d) / 2, R = [x - a, z - b, x + a, z + b]; if (!this.libre(R, m)) return false; this.occ.push(R); (typeof nom === "function" ? nom : K[nom])(this, x, z, ry, o); return true; }
  fin() {
    const M = this.M, net = b => { for (const k in b) if (typeof b[k] === "number") b[k] = r2(b[k]); for (const k of ["min", "max"]) if (b[k]) b[k] = b[k].map(r2); b.k = "vie";
      // petites formes allégées : moins de triangles, sans différence visible à hauteur de joueur
      if (b.type === "sphere" && b.r < 0.24 && b.detail === undefined && b.look !== "light") b.detail = 0; if (b.type === "cyl" && b.y1 !== undefined) { const r = Math.max(b.r, b.r2 || 0); if (r <= 0.06) b.seg = Math.min(b.seg, 5); else if (r < 0.26) b.seg = Math.min(b.seg, 8); }
      return b; };
    for (const k of ["boxes", "doors"]) M[k].push(...this.m[k].map(net)); M.paquet = require("../../shared/vie").emballe(this.m.decor.map(net));
    fs.writeFileSync(this.fichier, JSON.stringify(M)); return { ko: Math.round(fs.statSync(this.fichier).size / 1024), boites: this.m.boxes.length, decor: this.m.decor.length, gens: M.habitants.length, commerces: M.shops.length };
  }
}
const SKINS = ["default", "vacancier", "gentleman", "streameur", "romantique", "explorateur", "mecano", "cowboy", "pilote"];

class Piece {
  /** porte : liste de { x, z } ; libres : zones interdites (escaliers…). */
  constructor(L, x0, z0, x1, z1, y, portes = [], interdits = []) {
    Object.assign(this, { L, x0, z0, x1, z1, y, portes }); this.occ = [...interdits]; this.fen = [];
    for (const p of portes) this.occ.push([p.x - 0.95, p.z - 1.5, p.x + 0.95, p.z + 1.5], [p.x - 1.5, p.z - 0.95, p.x + 1.5, p.z + 0.95]);
    for (const l of [L.M.boxes, L.m.boxes]) for (const b of l) if (Math.abs(b.min[1] - y) < 0.2 && b.max[1] - b.min[1] > 0.7 && b.max[1] - b.min[1] < 1.25 && coupe([x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3], [b.min[0], b.min[2], b.max[0], b.max[2]]) && !b.hidden) this.fen.push([b.min[0] - 0.05, b.min[2] - 0.4, b.max[0] + 0.05, b.max[2] + 0.4], [b.min[0] - 0.4, b.min[2] - 0.05, b.max[0] + 0.4, b.max[2] + 0.05]);
  }
  va(R, m = 0) { return R[0] >= this.x0 - 1e-6 && R[2] <= this.x1 + 1e-6 && R[1] >= this.z0 - 1e-6 && R[3] <= this.z1 + 1e-6 && !this.occ.some(o => coupe(R, o, m)); }
  /** Place contre un mur : renvoie [x, z, ry] du milieu du meuble, tourné vers la salle. */
  mur(w, d, { haut = false, cotes = null, devant = 0.55 } = {}) {
    const L = this.L, C = cotes || ["n", "s", "e", "o"].sort(() => L.rnd() - 0.5), e = 0.03;
    for (const c of C) {
      const h = c === "n" || c === "s", a = h ? this.x0 : this.z0, b = h ? this.x1 : this.z1, n = Math.floor((b - a - w) / 0.15), pas = L.rnd() < 0.5;
      for (let i = 0; i <= n; i++) {
        const t = pas ? a + 0.02 + i * 0.15 : b - 0.02 - w - i * 0.15, f = q => c === "n" ? [t, this.z0 + e, t + w, this.z0 + e + q] : c === "s" ? [t, this.z1 - e - q, t + w, this.z1 - e] : c === "o" ? [this.x0 + e, t, this.x0 + e + q, t + w] : [this.x1 - e - q, t, this.x1 - e, t + w];
        const R = f(d); if (!this.va(f(d + devant)) || (haut && this.fen.some(o => coupe(R, o)))) continue;
        this.occ.push(R, f(d + devant * 0.9)); return [(R[0] + R[2]) / 2, (R[1] + R[3]) / 2, { n: 0, s: P, o: P / 2, e: -P / 2 }[c], c];
      }
    }
    return null;
  }
  /** Place au milieu, avec un passage de 0,8 m tout autour. */
  centre(w, d, m = 0.75) {
    const cx = (this.x0 + this.x1) / 2, cz = (this.z0 + this.z1) / 2; let best = null, bd = 1e9;
    for (let x = this.x0 + w / 2 + m; x <= this.x1 - w / 2 - m; x += 0.25) for (let z = this.z0 + d / 2 + m; z <= this.z1 - d / 2 - m; z += 0.25) { const q = Math.hypot(x - cx, z - cz); if (q < bd && this.va([x - w / 2, z - d / 2, x + w / 2, z + d / 2], m)) { bd = q; best = [x, z, 0]; } }
    if (best) this.occ.push([best[0] - w / 2, best[1] - d / 2, best[0] + w / 2, best[1] + d / 2]); return best;
  }
  /** Recette : [meuble, largeur, profondeur, options, nombre, { h: haut, c: au milieu, p: [geste, accessoire] }]. */
  meuble(liste) {
    const L = this.L; L.niveau = this.y; let n = 0;
    for (const [nom, w, d, o = {}, nb = 1, f = {}] of liste) for (let i = 0; i < nb; i++) {
      const p = f.c ? this.centre(w, d, f.m) : this.mur(w, d, { haut: !!f.h, devant: f.dv, cotes: f.cotes }); if (!p) break; n++;
      const op = typeof o === "function" ? o(i) : o; if (nom === "sieges") K.sieges(L, p[0], p[1], p[2], op.n || 3, op); else if (nom === "tablee") tablee(L, p[0], p[1], op); else if (typeof nom === "function") nom(L, p[0], p[1], p[2], op, this); else if (/^(tabouret|ronde|plante|poubelle|cartons|caisse|lampadaire|cuve|fut|tonneau|chevalet)$/.test(nom)) (nom === "caisse" ? K.caisse(L, p[0], p[1], 0.8, op) : K[nom](L, p[0], p[1], nom === "chevalet" ? p[2] : op, op)); else K[nom](L, p[0], p[1], p[2], op);
      if (f.p && (f.p[2] === undefined || i < f.p[2])) { const u = nom === "sieges" ? (i % 2 ? 0.6 : -0.6) : 0, q = p[2]; L.gens(p[0] + Math.cos(q) * u, p[1] - Math.sin(q) * u, q, f.p[0], { prop: f.p[1] }); }
    }
    return n;
  }
  /** Tableaux et affiches sur les murs, entre les fenêtres. */
  murs(images, n = 4, haut = 1.3) {
    const L = this.L; L.niveau = this.y;
    for (let i = 0, k = 0; i < n * 8 && k < n; i++) {
      const c = Math.floor(L.rnd() * 4), h = c < 2, t = L.rnd(), x = h ? this.x0 + 0.8 + t * (this.x1 - this.x0 - 1.6) : c === 2 ? this.x0 + 0.04 : this.x1 - 0.04, z = h ? (c ? this.z1 - 0.04 : this.z0 + 0.04) : this.z0 + 0.8 + t * (this.z1 - this.z0 - 1.6), R = [x - 0.45, z - 0.45, x + 0.45, z + 0.45];
      if (this.fen.some(o => coupe(R, o)) || (this.aff ||= []).some(o => coupe(R, o, 0.2)) || this.portes.some(p => coupe(R, [p.x - 0.8, p.z - 0.8, p.x + 0.8, p.z + 0.8])) || (this.esc || []).some(o => coupe(R, o))) continue;
      this.aff.push(R); k++; L.image(images[k % images.length], x, this.y + haut, z, 0.7, [0, P, P / 2, -P / 2][c]);
    }
  }
  /** Comptoir complet : rayonnage, vendeur, comptoir, caisse, place du client. Renvoie { x, z, ry } côté client. */
  comptoir(type, o = {}) {
    const L = this.L; L.niveau = this.y; let p = null, w = o.w || 2.6;
    for (; !p && w >= 1.4; w -= 0.3) p = this.mur(w, 2.05, { devant: 1.15, cotes: o.cotes }); if (!p) return null; w += 0.3;
    const [x, z, ry] = p, D = (dx, dz) => [x + dx * Math.cos(ry) + dz * Math.sin(ry), z - dx * Math.sin(ry) + dz * Math.cos(ry)];
    const f = D(0, -0.84); if (!this.fen.some(q => coupe([f[0] - 0.5, f[1] - 0.5, f[0] + 0.5, f[1] + 0.5], q))) K.etagere(L, f[0], f[1], ry, { img: o.img || "paquets", w: Math.min(w, 1.8), h: 2, d: 0.34 });
    const c = D(0, 0.72); K.comptoir(L, c[0], c[1], ry, { w: w - 0.75, h: 1, d: 0.55, color: o.color || "7a5236", plateau: o.plateau });
    const k = D(-0.35, 0.72); L.art(k[0], this.y + 1.04, k[1], 0.3, 0.2, 0.3, "2b2f36"); L.image("caisse", ...((q = D(-0.35, 0.55)) => [q[0], this.y + 1.06, q[1]])(), 0.26, ry + P);
    const v = D(0.2, 0.05); L.gens(v[0], v[1], ry, o.act || "desk", { skin: o.skin || "chef", shop: type }); const s = D(0, 1.55); return { x: r2(s[0]), z: r2(s[1]), y: r2(this.y), ry };
  }
}
/** Petite table à deux chaises face à face, avec ses convives. */
function tablee(L, x, z, o = {}) {
  K.table(L, x, z, 0, { w: 0.8, d: 0.8, color: o.color || "8a5f3c", nappe: o.nappe }); const y = L.y() + 0.78;
  for (const s of [-1, 1]) { K.chaise(L, x, z + s * 0.72, s > 0 ? P : 0, { color: o.chaise || "5d4030", tissu: o.tissu }); L.cyl(x + 0.1 * s, y, z + s * 0.2, 0.11, 0.015, "f2efe8"); L.cyl(x - 0.2 * s, y, z + s * 0.16, 0.035, 0.09, ["e9d7b0", "b7412f", "f4f1ea"][(s + 1) % 3]); }
  const g = o.gens || []; g.forEach((a, i) => a && L.gens(x, z + (i ? 0.72 : -0.72), i ? P : 0, a, { prop: a === "read" ? "journal" : a === "sip" ? "tasse" : "" }));
}
module.exports = { Carte, Piece, K, coupe, tablee, r2, P };
