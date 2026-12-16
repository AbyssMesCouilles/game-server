// Génère les cartes du Playground (sauf Conteneur, figée) dans public/data/maps/.
// Lancer : node tools/gen_maps.js
// Toutes les collisions sont des boîtes alignées (comme le jeu) ; le décor sans collision va dans "decor".
const fs = require("fs");
const path = require("path");
const OUT = path.join(__dirname, "..", "public", "data", "maps");

function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r2 = v => Math.round(v * 100) / 100;

class MapBuilder {
  constructor(o) {
    Object.assign(this, { id: o.id, name: o.name, desc: o.desc, half: o.half || 50, theme: o.theme || {} });
    this.rnd = mulberry(o.seed || 1);
    this.boxes = []; this.decor = []; this.crates = []; this.barriers = []; this.barrels = []; this.containers = []; this.lights = [];
    this.spawns = []; this.spots = []; this.occ = []; this.nc = 0; this.nb = 0; this.ng = 0;
  }
  R(a, b) { return a + this.rnd() * (b - a); }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }
  occupy(x0, z0, x1, z1) { this.occ.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]); }
  free(x0, z0, x1, z1, m = 1.5) {
    const H = this.half - 1.5;
    if (x0 < -H || x1 > H || z0 < -H || z1 > H) return false;
    return !this.occ.some(a => x0 - m < a[2] && x1 + m > a[0] && z0 - m < a[3] && z1 + m > a[1]);
  }
  /** Boîte de collision (visible sauf hidden). */
  box(x0, y0, z0, x1, y1, z1, look = "concrete", mat = "concrete", climbable = false, extra = {}) {
    const b = { min: [r2(Math.min(x0, x1)), r2(Math.min(y0, y1)), r2(Math.min(z0, z1))], max: [r2(Math.max(x0, x1)), r2(Math.max(y0, y1)), r2(Math.max(z0, z1))], mat, look, climbable, ...extra };
    if (b.max[0] - b.min[0] < 0.01 || b.max[1] - b.min[1] < 0.01 || b.max[2] - b.min[2] < 0.01) return null;
    this.boxes.push(b); return b;
  }
  deco(d) {
    if (d.min && d.max) for (let i = 0; i < 3; i++) if (d.min[i] > d.max[i]) [d.min[i], d.max[i]] = [d.max[i], d.min[i]];
    this.decor.push(d);
  }
  /** Mur le long de X (de x0 à x1, centré en z), avec ouvertures [{a, b, yb, yt}] en x. */
  wallX(x0, x1, z, t, y0, y1, open, look, mat = "concrete", color) {
    const ops = (open || []).filter(o => o.b > x0 && o.a < x1).sort((p, q) => p.a - q.a); let x = x0;
    const ex = color ? { color } : {};
    for (const o of ops) {
      if (o.a > x) this.box(x, y0, z - t / 2, o.a, y1, z + t / 2, look, mat, false, ex);
      if (o.yb > y0) this.box(o.a, y0, z - t / 2, o.b, o.yb, z + t / 2, look, mat, o.yb - y0 <= 1.3, ex);
      if (o.yt < y1) this.box(o.a, o.yt, z - t / 2, o.b, y1, z + t / 2, look, mat, false, ex);
      x = Math.max(x, o.b);
    }
    if (x < x1) this.box(x, y0, z - t / 2, x1, y1, z + t / 2, look, mat, false, ex);
  }
  wallZ(z0, z1, x, t, y0, y1, open, look, mat = "concrete", color) {
    const ops = (open || []).filter(o => o.b > z0 && o.a < z1).sort((p, q) => p.a - q.a); let z = z0;
    const ex = color ? { color } : {};
    for (const o of ops) {
      if (o.a > z) this.box(x - t / 2, y0, z, x + t / 2, y1, o.a, look, mat, false, ex);
      if (o.yb > y0) this.box(x - t / 2, y0, o.a, x + t / 2, o.yb, o.b, look, mat, o.yb - y0 <= 1.3, ex);
      if (o.yt < y1) this.box(x - t / 2, o.yt, o.a, x + t / 2, y1, o.b, look, mat, false, ex);
      z = Math.max(z, o.b);
    }
    if (z < z1) this.box(x - t / 2, y0, z, x + t / 2, y1, z1, look, mat, false, ex);
  }
  /** Dalle (sol d'étage / toit) avec un trou rectangulaire éventuel (cage d'escalier). */
  slab(x0, z0, x1, z1, y, th, hole, look, mat = "concrete", climbable = true) {
    if (!hole) return this.box(x0, y - th, z0, x1, y, z1, look, mat, climbable);
    const [hx0, hz0, hx1, hz1] = hole;
    this.box(x0, y - th, z0, hx0, y, z1, look, mat, climbable);
    this.box(hx1, y - th, z0, x1, y, z1, look, mat, climbable);
    this.box(hx0, y - th, z0, hx1, y, hz0, look, mat, climbable);
    this.box(hx0, y - th, hz1, hx1, y, z1, look, mat, climbable);
  }
  /** Volée de marches (colonnes pleines) de y0 à y0+rise, le long de X (+1/-1) ou Z ("z+1"/"z-1"). */
  steps(xs, zs, axis, dir, y0, rise, width, look = "stairs", mat = "concrete") {
    const N = Math.ceil(rise / 0.3), h = rise / N, d = 0.36;
    for (let k = 0; k < N; k++) {
      const a = dir > 0 ? k * d : -(k + 1) * d, b = a + d, top = y0 + (k + 1) * h;
      if (axis === "x") this.box(xs + a, y0, zs, xs + b, top, zs + width, look, mat, true);
      else this.box(xs, y0, zs + a, xs + width, top, zs + b, look, mat, true);
    }
    return N * d;
  }
  /**
   * Bâtiment accessible : murs avec portes et fenêtres, étages, escaliers en épingle (cage dans un coin),
   * toit plat accessible avec parapet (ou toit fermé). Retourne des infos utiles (intérieur, niveaux).
   */
  building(o) {
    const { x0, z0, x1, z1 } = o, floors = o.floors || 2, fh = o.fh || 3.2, t = o.t || 0.3, look = o.look || "plaster", mat = o.mat || "concrete", color = o.color;
    const ix0 = x0 + t, iz0 = z0 + t, ix1 = x1 - t, iz1 = z1 - t;
    const roofAccess = o.roofAccess !== false, H = floors * fh;
    this.occupy(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5);
    // cage d'escalier : deux voies côte à côte (montée vers +x puis retour vers -x)
    const N = Math.ceil(fh / 0.3), L = N * 0.36, lane = 1.3, land = 1.2;
    const sx = o.stairX ?? (ix0 + land), sz = o.stairZ ?? iz0 + 0.05, runs = roofAccess ? floors : floors - 1;
    const laneZ = f => (f % 2 === 0 ? sz : sz + lane);
    for (let f = 0; f < runs; f++) {
      if (f % 2 === 0) this.steps(sx, laneZ(f), "x", 1, f * fh, fh, lane, o.stairLook || "stairs", mat);
      else this.steps(sx + L, laneZ(f), "x", -1, f * fh, fh, lane, o.stairLook || "stairs", mat);
    }
    // murs : portes au rez-de-chaussée, fenêtres à chaque étage
    const win = (a, b) => { const out = []; const n = Math.floor((b - a) / 3.2); for (let i = 0; i < n; i++) { const c = a + (i + 0.5) * (b - a) / n; out.push({ a: c - 0.6, b: c + 0.6 }); } return out; };
    for (let f = 0; f < floors; f++) {
      const y0 = f * fh, y1 = (f + 1) * fh;
      const openX = (side) => {
        const ops = (o.windows === false ? [] : win(x0 + 1, x1 - 1)).map(w => ({ ...w, yb: y0 + 1.0, yt: y0 + 2.1 }));
        if (f === 0) for (const dr of o.doors || []) if (dr.side === side) { const c = x0 + (x1 - x0) * dr.at; ops.push({ a: c - (dr.w || 1.4) / 2, b: c + (dr.w || 1.4) / 2, yb: y0, yt: y0 + (dr.h || 2.4) }); }
        return merge(ops);
      };
      const openZ = (side) => {
        const ops = (o.windows === false ? [] : win(z0 + 1, z1 - 1)).map(w => ({ ...w, yb: y0 + 1.0, yt: y0 + 2.1 }));
        if (f === 0) for (const dr of o.doors || []) if (dr.side === side) { const c = z0 + (z1 - z0) * dr.at; ops.push({ a: c - (dr.w || 1.4) / 2, b: c + (dr.w || 1.4) / 2, yb: y0, yt: y0 + (dr.h || 2.4) }); }
        return merge(ops);
      };
      this.wallX(x0, x1, z0 + t / 2, t, y0, y1, openX("s"), look, mat, color);
      this.wallX(x0, x1, z1 - t / 2, t, y0, y1, openX("n"), look, mat, color);
      this.wallZ(z0 + t, z1 - t, x0 + t / 2, t, y0, y1, openZ("w"), look, mat, color);
      this.wallZ(z0 + t, z1 - t, x1 - t / 2, t, y0, y1, openZ("e"), look, mat, color);
      // plancher de l'étage (trou au-dessus de la volée qui y arrive)
      if (f >= 1) { const g = f - 1, hz = laneZ(g); this.slab(ix0, iz0, ix1, iz1, f * fh, 0.2, [sx - 0.05, hz, sx + L + 0.05, hz + lane], o.floorLook || "tile", "concrete"); }
      // sol intérieur du rez-de-chaussée (léger, pour le son et l'aspect)
      if (f === 0 && o.groundFloor !== false) this.box(ix0, 0, iz0, ix1, 0.02, iz1, o.floorLook || "tile", "concrete", true);
    }
    // toit
    if (roofAccess) {
      const g = floors - 1, hz = laneZ(g);
      this.slab(x0, z0, x1, z1, H, 0.25, [sx - 0.05, hz, sx + L + 0.05, hz + lane], o.roofLook || "concrete", "concrete");
      // parapet (on peut l'enjamber) + garde-corps autour de la trémie
      const p = 0.25, ph = H + 1.0;
      this.box(x0, H, z0, x1, ph, z0 + p, o.parapetLook || look, mat, true, color ? { color } : {});
      this.box(x0, H, z1 - p, x1, ph, z1, o.parapetLook || look, mat, true, color ? { color } : {});
      this.box(x0, H, z0 + p, x0 + p, ph, z1 - p, o.parapetLook || look, mat, true, color ? { color } : {});
      this.box(x1 - p, H, z0 + p, x1, ph, z1 - p, o.parapetLook || look, mat, true, color ? { color } : {});
      this.box(sx - 0.05, H, hz + lane, sx + L + 0.05, H + 0.9, hz + lane + 0.12, "metalSheet", "metal", true);
    } else if (o.pitched) {
      this.box(x0, H - 0.25, z0, x1, H, z1, o.ceilLook || "woodDark", "wood", true);
      const ridge = (z1 - z0) * 0.32, rl = o.roofLook || "roof";
      for (let i = 0; i < 6; i++) { // toit à deux pans (décor, sans collision au-dessus du plafond)
        const k0 = i / 6, k1 = (i + 1) / 6, zz0 = z0 - 0.4 + (z1 - z0 + 0.8) * k0 / 2, zz1 = z0 - 0.4 + (z1 - z0 + 0.8) * k1 / 2;
        const zA = z1 + 0.4 - (z1 - z0 + 0.8) * k1 / 2, zB = z1 + 0.4 - (z1 - z0 + 0.8) * k0 / 2;
        this.deco({ look: rl, color: o.roofColor, min: [x0 - 0.4, H, zz0], max: [x1 + 0.4, H + ridge * (k1 + 0.05), zz1] });
        this.deco({ look: rl, color: o.roofColor, min: [x0 - 0.4, H, zA], max: [x1 + 0.4, H + ridge * (k1 + 0.05), zB] });
      }
    } else this.box(x0, H - 0.25, z0, x1, H, z1, o.roofLook || "concrete", "concrete", true);
    // emplacements d'objets à chaque étage et sur le toit
    const cx = (ix0 + ix1) / 2 + (ix1 - ix0) * 0.2, cz = (iz0 + iz1) / 2 + (iz1 - iz0) * 0.15;
    for (let f = 0; f < floors; f++) this.spots.push([r2(cx), f === 0 ? 0.02 : f * fh, r2(cz)]);
    if (roofAccess) this.spots.push([r2((x0 + x1) / 2 + 1), H, r2((z0 + z1) / 2 + 1)]);
    return { ix0, iz0, ix1, iz1, H, fh, floors };
  }
  /** Voiture : caisse + habitacle (collisions), roues et vitres (décor). axis : "x" ou "z". */
  car(x, z, axis = "x", color, kind = "sedan") {
    const dims = { sedan: [4.3, 1.8, 1.05, 1.55, 2.2], van: [5.0, 2.0, 2.15, 2.15, 0], bus: [10.5, 2.5, 3.0, 3.0, 0], pickup: [5.2, 1.9, 1.1, 1.8, 2.0] }[kind];
    const [Lc, W, hb, ht, cab] = dims, col = color || this.pick(["b03030", "2f5f8a", "d8d4c8", "3a3d40", "e0b23a", "2e6b45", "6d2a6b"]);
    const ax = axis === "x", hx = ax ? Lc / 2 : W / 2, hz = ax ? W / 2 : Lc / 2;
    this.occupy(x - hx - 0.3, z - hz - 0.3, x + hx + 0.3, z + hz + 0.3);
    this.box(x - hx, 0.3, z - hz, x + hx, hb, z + hz, "carPaint", "metal", true, { color: col });
    if (cab) { const cx0 = ax ? x - cab / 2 + (kind === "pickup" ? -1 : -0.2) : x - W / 2 + 0.1, cz0 = ax ? z - W / 2 + 0.1 : z - cab / 2 + (kind === "pickup" ? -1 : -0.2);
      const cx1 = ax ? cx0 + cab : x + W / 2 - 0.1, cz1 = ax ? z + W / 2 - 0.1 : cz0 + cab;
      this.box(cx0, hb, cz0, cx1, ht, cz1, "carPaint", "metal", true, { color: col });
      this.deco({ look: "window", min: [ax ? cx0 + 0.1 : cx0 - 0.02, hb + 0.1, ax ? cz0 - 0.02 : cz0 + 0.1], max: [ax ? cx1 - 0.1 : cx1 + 0.02, ht - 0.06, ax ? cz1 + 0.02 : cz1 - 0.1] });
    } else this.deco({ look: "window", min: [ax ? x - hx + 0.3 : x - hx - 0.02, hb - 0.9, ax ? z - hz - 0.02 : z - hz + 0.3], max: [ax ? x + hx - 0.3 : x + hx + 0.02, hb - 0.25, ax ? z + hz + 0.02 : z + hz - 0.3] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wx = ax ? x + sx * (hx - 0.75) : x + sx * (hx - 0.05), wz = ax ? z + sz * (hz - 0.05) : z + sz * (hz - 0.75);
      const wr = kind === "bus" ? 0.5 : 0.36;
      this.deco({ type: "cyl", look: "rubber", x: wx, y: wr, z: wz, r: wr, len: 0.3, axis: ax ? "z" : "x", seg: 12 });
    }
  }
  tree(x, z, kind = "pine", s = 1) {
    if (!this.free(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 0.6)) return false;
    this.occupy(x - 0.5, z - 0.5, x + 0.5, z + 0.5);
    const h = (kind === "pine" ? this.R(7, 11) : this.R(5, 8)) * s, tr = 0.22 * s;
    this.box(x - tr * 1.2, 0, z - tr * 1.2, x + tr * 1.2, kind === "pine" ? h * 0.5 : h * 0.6, z + tr * 1.2, "bark", "wood", false, { hidden: true });
    this.deco({ type: "cyl", look: "bark", x, z, r: tr * 1.3, r2: tr * 0.8, y0: 0, y1: kind === "pine" ? h * 0.55 : h * 0.62, seg: 7 });
    if (kind === "pine") {
      for (let i = 0; i < 3; i++) { const y0 = h * (0.28 + i * 0.2), rr = (2.2 - i * 0.55) * s; this.deco({ type: "cone", look: i % 2 ? "leaves" : "leavesDark", x, z, r: rr, y0, y1: y0 + h * 0.36, seg: 8 }); }
    } else {
      for (let i = 0; i < 3; i++) this.deco({ type: "sphere", look: i % 2 ? "leaves" : "leavesDark", x: x + this.R(-1, 1) * s, y: h * this.R(0.68, 0.85), z: z + this.R(-1, 1) * s, r: this.R(1.6, 2.3) * s, sy: 0.8 });
    }
    return true;
  }
  bush(x, z, r = 1) { this.deco({ type: "sphere", look: this.pick(["leaves", "leavesDark"]), x, y: r * 0.55, z, r, sy: 0.7 }); }
  rock(x, z, sx, sy, sz) {
    if (!this.free(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, 0.8)) return false;
    this.occupy(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2);
    this.box(x - sx / 2, 0, z - sz / 2, x + sx / 2, sy, z + sz / 2, "rock", "concrete", true);
    this.deco({ type: "sphere", look: "rock", x, y: sy * 0.45, z, r: Math.max(sx, sz) * 0.42, sy: sy / Math.max(sx, sz) * 1.6 });
    return true;
  }
  crate(x, z, lvl = 0) { this.crates.push({ id: "c" + (++this.nc), x: r2(x), z: r2(z), lvl }); }
  barrier(x, z, alongX) { this.barriers.push({ id: "b" + (++this.nb), x: r2(x), z: r2(z), alongX }); }
  barrel(x, z) { this.barrels.push({ id: "g" + (++this.ng), x: r2(x), z: r2(z) }); }
  /** Place n objets aléatoires (caisses, barrières, bidons) sur les zones libres. */
  scatter({ crates = 0, barriers = 0, barrels = 0 }) {
    const place = (w, d, m) => { for (let i = 0; i < 400; i++) { const x = this.R(-this.half + 4, this.half - 4), z = this.R(-this.half + 4, this.half - 4); if (this.free(x - w / 2, z - d / 2, x + w / 2, z + d / 2, m)) { this.occupy(x - w / 2, z - d / 2, x + w / 2, z + d / 2); return [x, z]; } } return null; };
    for (let i = 0; i < crates; i++) { const p = place(2.4, 1.2, 1.5); if (!p) continue; this.crate(p[0] - 0.6, p[1]); if (this.rnd() < 0.5) this.crate(p[0] + 0.6, p[1]); if (this.rnd() < 0.3) this.crate(p[0], p[1], 1); }
    for (let i = 0; i < barriers; i++) { const ax = this.rnd() < 0.5, p = place(ax ? 3.6 : 0.7, ax ? 0.7 : 3.6, 1.5); if (p) this.barrier(p[0], p[1], ax); }
    for (let i = 0; i < barrels; i++) { const p = place(0.6, 0.6, 2); if (p) this.barrel(p[0], p[1]); }
  }
  scatterPoints(n, list, margin = 2) {
    for (let i = 0, tries = 0; i < n && tries < 3000; tries++) {
      const x = this.R(-this.half + 4, this.half - 4), z = this.R(-this.half + 4, this.half - 4);
      if (!this.free(x - 0.6, z - 0.6, x + 0.6, z + 0.6, margin)) continue;
      if (list.some(p => Math.hypot(p[0] - x, p[2] - z) < 6)) continue;
      list.push([r2(x), 0, r2(z)]); i++;
    }
  }
  save() {
    const out = { id: this.id, name: this.name, desc: this.desc, half: this.half, wall: { height: this.theme.wallH || 3.6, thick: 1 }, theme: this.theme,
      containers: this.containers, crates: this.crates, barriers: this.barriers, barrels: this.barrels, boxes: this.boxes, decor: this.decor,
      holes: [], spawns: this.spawns, spots: this.spots, lights: this.lights };
    fs.writeFileSync(path.join(OUT, this.id + ".json"), JSON.stringify(out));
    console.log(`${this.id.padEnd(9)} ${this.boxes.length} boîtes, ${this.decor.length} décors, ${this.crates.length} caisses, ${this.barriers.length} barrières, ${this.barrels.length} bidons, ${this.spawns.length} apparitions, ${this.spots.length} emplacements`);
  }
}
/** Fusionne des ouvertures qui se chevauchent. */
function merge(ops) {
  ops.sort((a, b) => a.a - b.a); const out = [];
  for (const o of ops) { const l = out[out.length - 1]; if (l && o.a < l.b + 0.15) { l.b = Math.max(l.b, o.b); l.yb = Math.min(l.yb, o.yb); l.yt = Math.max(l.yt, o.yt); } else out.push({ ...o }); }
  return out;
}

// =====================================================================
// FORÊT : arbres serrés, rochers, cabane, tour de guet, tas de bûches
// =====================================================================
function forest() {
  const m = new MapBuilder({ id: "forest", name: "Forêt", desc: "Forêt dense : arbres, rochers, une cabane et une tour de guet.", half: 50, seed: 11,
    theme: { ground: "grass", groundMat: "wood", fog: "9fb39a", fogNear: 45, fogFar: 200, sun: 2.3, sunElev: 52, sunAz: 120, hemiSky: "d3ebc6", hemiGround: "3d4a2a", hemi: 0.75, outside: "trees", wall: "woodDark", noPoles: true, turbidity: 4 } });
  // cabane en bois (accessible, un étage + toit accessible)
  m.building({ x0: -8, z0: -6, x1: 4, z1: 4, floors: 2, fh: 3.0, look: "wood", mat: "wood", floorLook: "woodDark", roofLook: "woodDark", parapetLook: "woodDark", doors: [{ side: "s", at: 0.7 }, { side: "e", at: 0.5 }], stairLook: "woodDark" });
  // tour de guet : plateforme à 5,5 m sur pilotis, escalier en bois
  const tx = 28, tz = -26;
  m.occupy(tx - 3, tz - 3, tx + 3, tz + 10);
  for (const [px, pz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) m.box(tx + px - 0.15, 0, tz + pz - 0.15, tx + px + 0.15, 5.3, tz + pz + 0.15, "woodDark", "wood");
  m.slab(tx - 2.5, tz - 2.5, tx + 2.5, tz + 2.5, 5.5, 0.2, null, "wood", "wood");
  const tl = Math.ceil(5.5 / 0.3) * 0.36;
  m.steps(tx - 2.4, tz + 2.5 + tl, "z", -1, 0, 5.5, 1.3, "woodDark", "wood"); // monte vers la plateforme
  for (const [a, b, c, d] of [[tx - 1.1, tz + 2.4, tx + 2.5, tz + 2.5], [tx + 2.4, tz - 2.5, tx + 2.5, tz + 2.5], [tx - 2.5, tz - 2.5, tx + 2.5, tz - 2.4], [tx - 2.5, tz - 2.5, tx - 2.4, tz + 2.5]]) m.box(a, 5.5, b, c, 6.5, d, "woodDark", "wood", true);
  m.deco({ look: "roof", color: "6a4a30", min: [tx - 2.8, 8.2, tz - 2.8], max: [tx + 2.8, 8.4, tz + 2.8] });
  for (const [px, pz] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) m.deco({ look: "woodDark", min: [tx + px - 0.08, 6.5, tz + pz - 0.08], max: [tx + px + 0.08, 8.2, tz + pz + 0.08] });
  m.spots.push([tx, 5.5, tz]);
  // tas de bûches et troncs couchés (couverture basse)
  for (const [x, z, ax] of [[-25, 10, 1], [14, 22, 0], [-12, -30, 1], [34, 8, 0], [-36, -12, 0], [6, -18, 1]]) {
    const L = 6, w = 1.2; if (!m.free(x - L / 2, z - L / 2, x + L / 2, z + L / 2, 1)) continue;
    m.occupy(ax ? x - L / 2 : x - w / 2, ax ? z - w / 2 : z - L / 2, ax ? x + L / 2 : x + w / 2, ax ? z + w / 2 : z + L / 2);
    m.box(ax ? x - L / 2 : x - w / 2, 0, ax ? z - w / 2 : z - L / 2, ax ? x + L / 2 : x + w / 2, 1.0, ax ? z + w / 2 : z + L / 2, "bark", "wood", true, { hidden: true });
    for (const [o, y] of [[-0.42, 0.3], [0, 0.3], [0.42, 0.3], [-0.21, 0.78], [0.21, 0.78]]) m.deco({ type: "cyl", look: "bark", x: ax ? x : x + o, y, z: ax ? z + o : z, r: 0.28, len: L, axis: ax ? "x" : "z", seg: 9 });
  }
  // rochers
  for (let i = 0; i < 26; i++) m.rock(m.R(-44, 44), m.R(-44, 44), m.R(1.5, 4), m.R(1.0, 2.4), m.R(1.5, 4));
  // arbres : beaucoup, mais des clairières restent ouvertes
  const clear = [[-2, -1, 13], [28, -26, 6], [-30, 30, 9], [25, 28, 8]];
  for (let i = 0, n = 0; i < 2500 && n < 150; i++) {
    const x = m.R(-46, 46), z = m.R(-46, 46);
    if (clear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue;
    if (m.tree(x, z, m.rnd() < 0.6 ? "pine" : "oak", m.R(0.85, 1.2))) n++;
  }
  for (let i = 0; i < 60; i++) { const x = m.R(-46, 46), z = m.R(-46, 46); if (m.free(x - 1, z - 1, x + 1, z + 1, 0.5)) m.bush(x, z, m.R(0.7, 1.2)); }
  m.scatter({ crates: 8, barriers: 2, barrels: 6 });
  m.scatterPoints(22, m.spawns, 2);
  m.scatterPoints(34, m.spots, 1);
  m.save();
}

// =====================================================================
// CENTRE COMMERCIAL : atrium à ciel ouvert, galerie à l'étage, boutiques, escaliers, parking
// =====================================================================
function mall() {
  const m = new MapBuilder({ id: "mall", name: "Centre commercial", desc: "Deux niveaux de boutiques autour d'un atrium, galerie vitrée et parking.", half: 50, seed: 22,
    theme: { ground: "dirt", groundMat: "asphalt", fog: "c9d2da", fogNear: 70, fogFar: 260, sun: 2.4, sunElev: 62, hemi: 0.95, outside: "city", wall: "plaster", noPoles: true } });
  const X0 = -38, X1 = 38, Z0 = -28, Z1 = 28, FH = 4.2, t = 0.4;
  // parking (sol en asphalte autour du bâtiment) : voitures garées
  m.box(-50, 0, -50, 50, 0.01, Z0 - 0.5, "paint", "asphalt", true, { color: "3e3f42" });
  m.box(-50, 0, Z1 + 0.5, 50, 0.01, 50, "paint", "asphalt", true, { color: "3e3f42" });
  for (let x = -44; x <= 44; x += 3.2) for (const z of [-46, -39, 39, 46]) if (m.rnd() < 0.55) m.car(x, z, "z", undefined, m.rnd() < 0.15 ? "van" : "sedan");
  for (const [x, z] of [[-45, 0], [45, 0], [-45, -12], [45, 14]]) m.car(x, z, "x", undefined, "pickup");
  // façade : murs extérieurs sur deux niveaux, grandes entrées au milieu de chaque côté
  const ent = c => [{ a: c - 2.5, b: c + 2.5, yb: 0, yt: 3.2 }];
  for (const f of [0, 1]) {
    const y0 = f * FH, y1 = (f + 1) * FH, wins = f ? [-30, -18, 18, 30].map(c => ({ a: c - 2, b: c + 2, yb: y0 + 1, yt: y0 + 2.6 })) : [];
    m.wallX(X0, X1, Z0 + t / 2, t, y0, y1, f ? wins : ent(0), "plaster", "concrete", "e9e4da");
    m.wallX(X0, X1, Z1 - t / 2, t, y0, y1, f ? wins : ent(0), "plaster", "concrete", "e9e4da");
    m.wallZ(Z0 + t, Z1 - t, X0 + t / 2, t, y0, y1, f ? [] : ent(0), "plaster", "concrete", "e9e4da");
    m.wallZ(Z0 + t, Z1 - t, X1 - t / 2, t, y0, y1, f ? [] : ent(0), "plaster", "concrete", "e9e4da");
  }
  m.occupy(X0, Z0, X1, Z1);
  // sol carrelé du rez-de-chaussée
  m.box(X0 + t, 0, Z0 + t, X1 - t, 0.02, Z1 - t, "tile", "concrete", true, { color: "e6e1d8" });
  // atrium central (ciel ouvert) ; galerie de 5 m tout autour à l'étage ; boutiques de 9 m de profondeur sur les côtés longs
  const AX0 = -20, AX1 = 20, AZ0 = -9, AZ1 = 9, SD = 9;
  // étage : plancher partout sauf l'atrium et les trémies d'escaliers
  const stairs = [[-16, AZ0 + 0.3, 1], [12, AZ1 - 1.6, -1]]; // escaliers dans l'atrium, montant vers la galerie
  const slabY = FH;
  // plancher découpé : bandes nord et sud (boutiques + galerie), bandes est/ouest
  m.box(X0 + t, slabY - 0.25, Z0 + t, X1 - t, slabY, AZ0 - 5, "tile", "concrete", true, { color: "d9d3c7" });
  m.box(X0 + t, slabY - 0.25, AZ1 + 5, X1 - t, slabY, Z1 - t, "tile", "concrete", true, { color: "d9d3c7" });
  m.box(X0 + t, slabY - 0.25, AZ0 - 5, AX0 - 5, slabY, AZ1 + 5, "tile", "concrete", true, { color: "d9d3c7" });
  m.box(AX1 + 5, slabY - 0.25, AZ0 - 5, X1 - t, slabY, AZ1 + 5, "tile", "concrete", true, { color: "d9d3c7" });
  // galerie : coursives autour de l'atrium (bord vitré)
  m.box(AX0 - 5, slabY - 0.25, AZ0 - 5, AX1 + 5, slabY, AZ0, "tile", "concrete", true, { color: "cfc8bb" });
  m.box(AX0 - 5, slabY - 0.25, AZ1, AX1 + 5, slabY, AZ1 + 5, "tile", "concrete", true, { color: "cfc8bb" });
  m.box(AX0 - 5, slabY - 0.25, AZ0, AX0, slabY, AZ1, "tile", "concrete", true, { color: "cfc8bb" });
  m.box(AX1, slabY - 0.25, AZ0, AX1 + 5, slabY, AZ1, "tile", "concrete", true, { color: "cfc8bb" });
  // garde-corps vitrés (on voit à travers, les balles sont arrêtées des deux côtés)
  const rail = (x0, z0, x1, z1) => m.box(x0, slabY, z0, x1, slabY + 1.05, z1, "glass", "metal", true, { pass: true });
  rail(AX0, AZ0 - 0.1, AX1, AZ0 + 0.05); rail(AX0, AZ1 - 0.05, AX1, AZ1 + 0.1);
  rail(AX0 - 0.1, AZ0, AX0 + 0.05, AZ1); rail(AX1 - 0.05, AZ0, AX1 + 0.1, AZ1);
  // escaliers (volées droites dans l'atrium, le long des garde-corps) : ouverture dans le garde-corps en haut
  m.steps(-16, AZ0 + 0.15, "x", 1, 0, FH, 1.5, "tile", "concrete");
  m.steps(16, AZ1 - 1.65, "x", -1, 0, FH, 1.5, "tile", "concrete");
  // les marches arrivent au bord de la galerie : on retire le garde-corps en face (remplacé par deux morceaux)
  m.boxes = m.boxes.filter(b => !(b.look === "glass" && b.min[0] === AX0 && b.max[0] === AX1));
  rail(AX0, AZ0 - 0.1, -16 - 0.2, AZ0 + 0.05); rail(-16 + 6.3, AZ0 - 0.1, AX1, AZ0 + 0.05);
  rail(AX0, AZ1 - 0.05, 16 - 6.3, AZ1 + 0.1); rail(16 + 0.2, AZ1 - 0.05, AX1, AZ1 + 0.1);
  // palier : la dernière marche touche la galerie (plancher d'atrium manquant sous la volée est normal)
  // boutiques : cloisons + vitrines au rez-de-chaussée et à l'étage, côtés nord et sud
  const shopCols = ["c94f3d", "3d7ec9", "3dc98a", "c9b03d", "9a3dc9", "3dc2c9", "e07b39", "6b8e23"];
  for (const side of [-1, 1]) {
    const zIn = side < 0 ? Z0 + t : Z1 - t, zFront = side < 0 ? Z0 + t + SD : Z1 - t - SD;
    for (const f of [0, 1]) {
      const y0 = f * FH + (f ? 0 : 0), y1 = (f + 1) * FH - (f ? 0 : 0.25);
      let k = 0;
      for (let x = X0 + t; x < X1 - t - 1; x += 9.4, k++) {
        const xa = x, xb = Math.min(X1 - t, x + 9.4);
        if (xb - xa < 4) continue;
        // cloison de séparation
        if (xa > X0 + t + 0.1) m.box(xa - 0.12, y0, Math.min(zIn, zFront), xa + 0.12, y1, Math.max(zIn, zFront), "plaster", "concrete", false, { color: "efeae0" });
        // vitrine : porte au milieu, vitres de chaque côté
        const c = (xa + xb) / 2, col = shopCols[(k + (side > 0 ? 3 : 0) + f * 2) % shopCols.length];
        m.box(xa + 0.15, y0, zFront - 0.06, c - 1.1, y0 + 2.7, zFront + 0.06, "glass", "metal", false, { pass: true });
        m.box(c + 1.1, y0, zFront - 0.06, xb - 0.15, y0 + 2.7, zFront + 0.06, "glass", "metal", false, { pass: true });
        m.box(xa, y0 + 2.7, zFront - 0.2, xb, y1, zFront + 0.2, "paint", "concrete", false, { color: col });
        m.deco({ look: "neonSign", color: col, min: [c - 1.6, y0 + 2.95, zFront + side * -0.22], max: [c + 1.6, y0 + 3.45, zFront + side * -0.21] });
        // comptoir / rayon (couverture)
        m.box(c - 1.8, y0, (zIn + zFront) / 2 - 0.5, c + 1.8, y0 + 1.05, (zIn + zFront) / 2 + 0.5, "woodDark", "wood", true);
        m.spots.push([r2(c + 2.5), y0 + (f ? 0 : 0.02), r2((zIn + zFront) / 2 + side * 2.2)]);
      }
    }
  }
  // toit au-dessus des boutiques de l'étage (la galerie et l'atrium restent ouverts)
  m.box(X0, 2 * FH - 0.3, Z0, X1, 2 * FH, Z0 + t + SD + 0.2, "concrete", "concrete", true);
  m.box(X0, 2 * FH - 0.3, Z1 - t - SD - 0.2, X1, 2 * FH, Z1, "concrete", "concrete", true);
  // atrium : fontaine, bancs, jardinières (couverture)
  m.box(-3, 0, -3, 3, 0.7, 3, "rock", "concrete", true);
  m.deco({ type: "cyl", look: "water", x: 0, z: 0, r: 2.6, y0: 0.55, y1: 0.72, seg: 20 });
  m.deco({ type: "cyl", look: "rock", x: 0, z: 0, r: 0.5, y0: 0.7, y1: 2.6, seg: 10 });
  for (const [x, z, w, d] of [[-12, -4, 4, 1], [-12, 4, 4, 1], [12, -4, 4, 1], [12, 4, 4, 1], [-6, -7, 1, 1], [6, 7, 1, 1]]) {
    m.box(x - w / 2, 0, z - d / 2, x + w / 2, 0.9, z + d / 2, "woodDark", "wood", true);
    if (w < 2) m.bush(x, z, 0.9);
  }
  // aire de restauration (côtés est / ouest) : tables
  for (const x of [-31, -27, 27, 31]) for (const z of [-4, 0, 4]) m.box(x - 0.6, 0, z - 0.6, x + 0.6, 0.78, z + 0.6, "paint", "wood", true, { color: "c8c0b0" });
  m.lights.push({ x: -30, y: 3.2, z: 0, i: 30, d: 26, c: "fff0d0" }, { x: 30, y: 3.2, z: 0, i: 30, d: 26, c: "fff0d0" }, { x: 0, y: 3.2, z: -21, i: 25, d: 30, c: "fff4e0" }, { x: 0, y: 3.2, z: 21, i: 25, d: 30, c: "fff4e0" });
  for (let x = -34; x <= 34; x += 8) for (const z of [-20, 20]) m.deco({ look: "light", min: [x - 0.8, FH - 0.32, z - 0.1], max: [x + 0.8, FH - 0.28, z + 0.1] });
  // points d'apparition : parking + intérieur ; objets partout (y compris l'étage)
  for (const [x, z] of [[-44, -34], [-20, -34], [0, -34], [20, -34], [44, -34], [-44, 34], [-20, 34], [0, 34], [20, 34], [44, 34], [-44, 0], [44, 0], [-25, 0], [25, 0], [-8, -6], [8, 6]]) m.spawns.push([x, 0, z]);
  for (const [x, z] of [[-24, -13], [0, -13], [24, -13], [-24, 13], [0, 13], [24, 13], [-24, 0], [24, 0]]) m.spots.push([x, FH, z]);
  for (const [x, z] of [[-8, 0], [8, 0], [0, -6], [0, 6], [-30, -6], [30, 6]]) m.spots.push([x, 0.02, z]);
  for (const [x, z] of [[-40, -44], [-10, -44], [20, -44], [40, 44], [10, 44], [-30, 44]]) m.spots.push([x, 0, z]);
  // bidons et caisses : zone de livraison derrière le centre
  for (let i = 0; i < 4; i++) m.crate(-46 + i * 1.2, -20); m.crate(-45.4, -20, 1);
  for (const [x, z] of [[-46, -16], [-46, -23], [46, 18], [46, -18]]) m.barrel(x, z);
  for (const [x, z, a] of [[-46, 8, false], [46, -8, false]]) m.barrier(x, z, a);
  m.save();
}

// =====================================================================
// VILLE : rues, trottoirs, immeubles accessibles de 1 à 4 étages, toits reliés, voitures
// =====================================================================
function city() {
  const m = new MapBuilder({ id: "city", name: "Ville", desc: "Rues, voitures, immeubles accessibles de plusieurs hauteurs et toits reliés.", half: 50, seed: 33,
    theme: { fog: "b4bcc4", fogNear: 60, fogFar: 240, sun: 2.5, sunElev: 55, sunAz: 150, outside: "city", wall: "brick", noPoles: true } });
  // trottoirs (marche de 15 cm) autour des pâtés de maisons ; rues de 10 m
  const blocks = [[-46, -46, -18, -18], [-10, -46, 18, -18], [26, -46, 46, -18], [-46, -10, -18, 18], [26, -10, 46, 18], [-46, 26, -18, 46], [-10, 26, 18, 46], [26, 26, 46, 46]];
  for (const [x0, z0, x1, z1] of blocks) m.box(x0, 0, z0, x1, 0.15, z1, "paint", "concrete", true, { color: "9b9890" });
  // passages piétons (décor)
  for (const [x, z, ax] of [[-14, 0, 0], [22, 0, 0], [0, -14, 1], [0, 22, 1]]) for (let i = -2; i <= 2; i++) m.deco({ look: "paint", color: "e8e6e0", min: ax ? [x + i * 1.2 - 0.3, 0.005, z - 2] : [x - 2, 0.005, z + i * 1.2 - 0.3], max: ax ? [x + i * 1.2 + 0.3, 0.015, z + 2] : [x + 2, 0.015, z + i * 1.2 + 0.3] });
  // immeubles accessibles (hauteurs variées)
  const B = [
    { x0: -44, z0: -44, x1: -30, z1: -32, floors: 3, look: "brick", doors: [{ side: "n", at: 0.5 }, { side: "e", at: 0.5 }] },
    { x0: -28, z0: -44, x1: -20, z1: -34, floors: 2, look: "plaster", color: "d8c8a8", doors: [{ side: "n", at: 0.5 }] },
    { x0: -8, z0: -44, x1: 6, z1: -32, floors: 4, look: "plaster", color: "c8d0d8", doors: [{ side: "n", at: 0.3 }, { side: "w", at: 0.5 }] },
    { x0: 8, z0: -44, x1: 16, z1: -36, floors: 1, look: "brick", doors: [{ side: "n", at: 0.5 }], roofAccess: true },
    { x0: 28, z0: -44, x1: 44, z1: -32, floors: 2, look: "plaster", color: "e0d6c0", doors: [{ side: "n", at: 0.5 }, { side: "w", at: 0.6 }] },
    { x0: -44, z0: -8, x1: -32, z1: 6, floors: 2, look: "brick", doors: [{ side: "e", at: 0.5 }] },
    { x0: 30, z0: -8, x1: 44, z1: 4, floors: 3, look: "plaster", color: "c0c8b8", doors: [{ side: "w", at: 0.5 }] },
    { x0: -44, z0: 30, x1: -32, z1: 44, floors: 3, look: "plaster", color: "d0c0c0", doors: [{ side: "s", at: 0.5 }] },
    { x0: -8, z0: 30, x1: 4, z1: 44, floors: 2, look: "brick", doors: [{ side: "s", at: 0.5 }, { side: "e", at: 0.5 }] },
    { x0: 28, z0: 30, x1: 44, z1: 44, floors: 4, look: "brick", doors: [{ side: "s", at: 0.5 }, { side: "w", at: 0.4 }] },
  ];
  const info = B.map(b => m.building({ ...b, fh: 3.2, floorLook: "tile", roofLook: "concrete", parapetLook: b.look, t: 0.3 }));
  // bâtiments fermés (volumes pleins, toits en hauteur) pour varier
  for (const [x0, z0, x1, z1, h] of [[-28, -30, -20, -22, 9], [10, -32, 16, -22, 6], [-44, 10, -36, 16, 7], [36, 8, 44, 16, 11], [-28, 34, -20, 44, 8], [8, 34, 16, 44, 5]]) {
    m.occupy(x0, z0, x1, z1); m.box(x0, 0, z0, x1, h, z1, "brick", "concrete", false, { color: "c8a090" });
    m.box(x0, h, z0, x1, h + 0.2, z1, "concrete", "concrete", true);
  }
  // passerelle entre deux toits (bloc nord-ouest 3 étages ↔ 2 étages)
  m.box(-30, 6.4, -38.6, -28, 6.6, -37.4, "woodDark", "wood", true);
  // place centrale : statue, bancs, arbres
  m.box(-2, 0, -2, 2, 1.2, 2, "rock", "concrete", true);
  m.deco({ type: "cyl", look: "metalSheet", color: "5f6b5a", x: 0, z: 0, r: 0.45, y0: 1.2, y1: 3.6, seg: 10 });
  m.deco({ type: "sphere", look: "metalSheet", color: "5f6b5a", x: 0, y: 3.9, z: 0, r: 0.45 });
  for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) m.tree(x, z, "oak", 0.8);
  // voitures dans les rues (couverture), un bus, des camionnettes
  const cars = [[-14, -30, "z"], [-15, -8, "z"], [-12, 12, "z", "van"], [22, -26, "z"], [21, 8, "z"], [24, 30, "z", "van"], [-30, -14, "x"], [-6, -15, "x"], [10, -13, "x", "pickup"], [34, -14, "x"],
    [-34, 22, "x"], [-8, 21, "x", "van"], [14, 23, "x"], [36, 21, "x"], [3, -24, "z"], [-24, 1, "z"]];
  for (const [x, z, ax, k] of cars) m.car(x, z, ax, undefined, k || "sedan");
  m.car(4, 13, "x", "e0b23a", "bus");
  // lampadaires (décor)
  for (let i = -40; i <= 40; i += 16) for (const [x, z] of [[i, -17.5], [i, 17.5], [-17.5, i], [17.5, i]]) {
    if (Math.abs(i) < 6) continue;
    m.deco({ type: "cyl", look: "metalSheet", color: "3a3d40", x, z, r: 0.08, y0: 0, y1: 5.5, seg: 6 }); m.deco({ look: "light", min: [x - 0.25, 5.4, z - 0.25], max: [x + 0.25, 5.55, z + 0.25] });
  }
  m.scatter({ crates: 6, barriers: 10, barrels: 8 });
  for (const [x, z] of [[-22, -40], [0, -24], [22, -40], [-40, -22], [-22, 0], [22, -2], [40, 22], [22, 40], [0, 24], [-22, 40], [-40, 22], [40, -22], [12, 0], [-12, -2], [0, 12], [0, -12]]) m.spawns.push([x, 0, z]);
  m.scatterPoints(22, m.spots, 1);
  void info;
  m.save();
}

// =====================================================================
// VILLAGE DE CAMPAGNE : maisons, église et clocher, grange avec foin, ferme, clôtures, tracteurs
// =====================================================================
function village() {
  const m = new MapBuilder({ id: "village", name: "Village de campagne", desc: "Maisons, église avec clocher, grange à foin, champs et clôtures.", half: 50, seed: 44,
    theme: { ground: "grass", groundMat: "wood", fog: "c9d6e0", fogNear: 60, fogFar: 240, sun: 2.6, sunElev: 38, sunAz: 110, sunColor: "ffe6c4", hemiSky: "d8e6ff", hemiGround: "4a5232", hemi: 0.7, outside: "hills", wall: "rock", noPoles: true } });
  // chemins de terre (décor plat)
  m.deco({ look: "dirt", min: [-50, 0.005, -3], max: [50, 0.02, 3] });
  m.deco({ look: "dirt", min: [-3, 0.005, -50], max: [3, 0.02, 50] });
  // maisons (toits à deux pans, accessibles à l'intérieur ; étage)
  const houses = [
    { x0: -26, z0: -18, x1: -16, z1: -8, color: "e8dcc4", doors: [{ side: "n", at: 0.5 }] },
    { x0: -26, z0: 8, x1: -16, z1: 18, color: "dccfb4", doors: [{ side: "s", at: 0.5 }] },
    { x0: 14, z0: 8, x1: 24, z1: 18, color: "e6d8bc", doors: [{ side: "s", at: 0.4 }] },
    { x0: 26, z0: -20, x1: 36, z1: -10, color: "d6c8a8", doors: [{ side: "w", at: 0.5 }] },
  ];
  for (const h of houses) m.building({ ...h, floors: 2, fh: 3.0, look: "plaster", floorLook: "woodDark", roofAccess: false, pitched: true, roofLook: "roof", roofColor: "a0482e" });
  // église : nef haute + clocher accessible (plateforme à 9 m)
  m.building({ x0: -12, z0: 20, x1: 4, z1: 34, floors: 1, fh: 6, look: "rock", floorLook: "tile", roofAccess: false, pitched: true, roofLook: "roof", roofColor: "5a5f66", doors: [{ side: "s", at: 0.5, w: 2.2, h: 3.2 }], windows: true });
  const bx = 5.5, bz = 30; // clocher à côté de la nef (on monte jusqu'à la plateforme du sommet)
  m.building({ x0: bx, z0: bz - 4, x1: bx + 5, z1: bz + 4, floors: 3, fh: 3.0, look: "rock", floorLook: "woodDark", roofLook: "woodDark", parapetLook: "rock", doors: [{ side: "n", at: 0.5 }], stairX: bx + 0.31, stairZ: bz - 3.65 });
  for (const [px, pz] of [[0.25, -3.75], [4.75, -3.75], [0.25, 3.75], [4.75, 3.75]]) m.deco({ look: "rock", min: [bx + px - 0.2, 10, bz + pz - 0.2], max: [bx + px + 0.2, 12.6, bz + pz + 0.2] });
  m.deco({ type: "cone", look: "roof", color: "4a4f55", x: bx + 2.5, z: bz, r: 4.2, y0: 12.6, y1: 17, seg: 4 });
  // grange : grand volume en bois, bottes de foin, mezzanine
  const gx0 = 18, gz0 = 26, gx1 = 38, gz1 = 42;
  m.occupy(gx0, gz0, gx1, gz1);
  const gt = 0.3, GH = 7;
  m.wallX(gx0, gx1, gz0 + gt / 2, gt, 0, GH, [{ a: 25, b: 31, yb: 0, yt: 4.5 }], "wood", "wood", "a33a2a");
  m.wallX(gx0, gx1, gz1 - gt / 2, gt, 0, GH, [{ a: 26, b: 30, yb: 0, yt: 3.5 }], "wood", "wood", "a33a2a");
  m.wallZ(gz0 + gt, gz1 - gt, gx0 + gt / 2, gt, 0, GH, [{ a: 32, b: 34, yb: 1.2, yt: 2.4 }], "wood", "wood", "a33a2a");
  m.wallZ(gz0 + gt, gz1 - gt, gx1 - gt / 2, gt, 0, GH, [{ a: 32, b: 34, yb: 1.2, yt: 2.4 }], "wood", "wood", "a33a2a");
  m.box(gx0, GH - 0.3, gz0, gx1, GH, gz1, "woodDark", "wood", true);
  for (let i = 0; i < 5; i++) { const k0 = i / 5, k1 = (i + 1) / 5; m.deco({ look: "roof", color: "5d4636", min: [gx0 - 0.4, GH, gz0 - 0.4 + 8.4 * k0], max: [gx1 + 0.4, GH + 3 * (k1 + 0.05), gz0 - 0.4 + 8.4 * k1] }); m.deco({ look: "roof", color: "5d4636", min: [gx0 - 0.4, GH, gz1 + 0.4 - 8.4 * k1], max: [gx1 + 0.4, GH + 3 * (k1 + 0.05), gz1 + 0.4 - 8.4 * k0] }); }
  // mezzanine à 3,5 m (escalier en bois)
  m.box(gx0 + gt, 3.3, gz1 - 6, gx1 - gt, 3.5, gz1 - gt, "woodDark", "wood", true);
  m.box(gx0 + gt, 3.5, gz1 - 6.1, gx1 - 6, 4.5, gz1 - 6, "woodDark", "wood", true);
  m.steps(gx1 - 1.6, gz1 - 6 - Math.ceil(3.5 / 0.3) * 0.36, "z", 1, 0, 3.5, 1.3, "woodDark", "wood");
  m.spots.push([28, 3.5, gz1 - 3], [22, 3.5, gz1 - 2.5]);
  for (const [x, z, s] of [[21, 29, 1], [21, 31, 1], [23, 29, 0], [34, 30, 1], [34, 32, 0], [36, 30, 1]]) m.box(x - 0.9, 0, z - 0.6, x + 0.9, 1.2, z + 0.6, "hay", "wood", true, s ? {} : { });
  m.box(21 - 0.9, 1.2, 29 - 0.6, 21 + 0.9, 2.4, 29 + 0.6, "hay", "wood", true);
  // champs : bottes de foin rondes et clôtures en bois
  const fence = (x0, z0, x1, z1) => { m.box(x0, 0, z0, x1, 1.0, z1, "wood", "wood", true); };
  fence(-46, -46, -20, -45.8); fence(-46, -30, -20, -29.8); fence(-46.2, -46, -46, -30); fence(-20.2, -46, -20, -38); fence(-20.2, -35, -20, -30);
  for (const [x, z] of [[-40, -40], [-32, -36], [-26, -42], [-38, -33]]) { m.box(x - 0.8, 0, z - 0.6, x + 0.8, 1.4, z + 0.6, "hay", "wood", true, { hidden: true }); m.deco({ type: "cyl", look: "hay", x, y: 0.7, z, r: 0.7, len: 1.2, axis: "z", seg: 14 }); m.occupy(x - 1, z - 1, x + 1, z + 1); }
  fence(20, -46, 46, -45.8); fence(20, -30, 46, -29.8); fence(19.8, -46, 20, -40); fence(19.8, -36, 20, -30);
  for (let x = 23; x < 45; x += 3) for (let z = -43; z < -32; z += 2.2) m.deco({ type: "sphere", look: "leaves", color: "5f8a2e", x, y: 0.35, z, r: 0.45, sy: 0.8 }); // potager
  // puits, charrettes, tracteurs
  m.box(-6, 0, -6, -4, 0.9, -4, "rock", "concrete", true); m.deco({ type: "cyl", look: "woodDark", x: -5, z: -5, r: 0.06, y0: 0.9, y1: 2.4 }); m.deco({ look: "roof", min: [-6.3, 2.3, -6.3], max: [-3.7, 2.5, -3.7] });
  m.car(8, -24, "x", "2e6b45", "pickup"); m.car(-34, 0, "z", "b5362a", "van");
  m.box(30, 0, -4, 33, 1.3, -1.5, "woodDark", "wood", true); m.occupy(30, -4, 33, -1.5);
  // arbres et haies
  for (let i = 0, n = 0; i < 1500 && n < 55; i++) { const x = m.R(-46, 46), z = m.R(-46, 46); if (Math.abs(x) < 4 || Math.abs(z) < 4) continue; if (m.tree(x, z, m.rnd() < 0.7 ? "oak" : "pine", m.R(0.8, 1.1))) n++; }
  for (let i = 0; i < 40; i++) { const x = m.R(-46, 46), z = m.R(-46, 46); if (m.free(x - 1, z - 1, x + 1, z + 1, 0.5) && Math.abs(x) > 4 && Math.abs(z) > 4) m.bush(x, z, m.R(0.6, 1.1)); }
  m.scatter({ crates: 8, barriers: 2, barrels: 6 });
  m.scatterPoints(20, m.spawns, 2);
  m.scatterPoints(28, m.spots, 1);
  m.save();
}

// =====================================================================
// CENTRALE NUCLÉAIRE : réacteur, salle des turbines avec passerelles, tuyauteries, cuves, conteneurs
// =====================================================================
function nuclear() {
  const m = new MapBuilder({ id: "nuclear", name: "Centrale nucléaire", desc: "Salle des turbines et passerelles, tuyauteries, cuves et stockage de conteneurs.", half: 52, seed: 55,
    theme: { fog: "c8c4b0", fogNear: 60, fogFar: 250, sun: 2.4, sunElev: 48, sunAz: 160, sunColor: "fff0d0", turbidity: 8, outside: "plant", noPoles: true } });
  // réacteur : bâtiment cylindrique (collision : octogone approximé par des boîtes), accès par une porte
  const RX = -24, RZ = -22, RR = 11;
  m.occupy(RX - RR - 1, RZ - RR - 1, RX + RR + 1, RZ + RR + 1);
  m.deco({ type: "cyl", look: "paint", color: "d6d2c8", x: RX, z: RZ, r: RR, y0: 0, y1: 16, seg: 32 });
  m.deco({ type: "sphere", look: "paint", color: "d6d2c8", x: RX, y: 16, z: RZ, r: RR, sy: 0.5 });
  m.box(RX - RR * 0.92, 0, RZ - RR * 0.38, RX + RR * 0.92, 16, RZ + RR * 0.38, "paint", "concrete", false, { hidden: true });
  m.box(RX - RR * 0.38, 0, RZ - RR * 0.92, RX + RR * 0.38, 16, RZ + RR * 0.92, "paint", "concrete", false, { hidden: true });
  m.box(RX - RR * 0.7, 0, RZ - RR * 0.7, RX + RR * 0.7, 16, RZ + RR * 0.7, "paint", "concrete", false, { hidden: true });
  m.box(RX - 1.5, 0, RZ + RR - 0.1, RX + 1.5, 3, RZ + RR + 0.6, "hazard", "metal", false);
  // salle des turbines : long hangar ouvert aux extrémités, turbines (couverture) et passerelles à 4 m
  const TX0 = -6, TX1 = 40, TZ0 = -32, TZ1 = -12, TH = 9;
  m.occupy(TX0, TZ0, TX1, TZ1);
  m.wallX(TX0, TX1, TZ0 + 0.2, 0.4, 0, TH, [{ a: 8, b: 12, yb: 0, yt: 4 }, { a: 26, b: 30, yb: 0, yt: 4 }], "metalSheet", "metal", "8f9aa3");
  m.wallX(TX0, TX1, TZ1 - 0.2, 0.4, 0, TH, [{ a: 2, b: 6, yb: 0, yt: 4 }, { a: 18, b: 22, yb: 0, yt: 4 }, { a: 33, b: 37, yb: 0, yt: 4 }], "metalSheet", "metal", "8f9aa3");
  m.wallZ(TZ0 + 0.4, TZ1 - 0.4, TX0 + 0.2, 0.4, 0, TH, [{ a: -25, b: -19, yb: 0, yt: 5 }], "metalSheet", "metal", "8f9aa3");
  m.wallZ(TZ0 + 0.4, TZ1 - 0.4, TX1 - 0.2, 0.4, 0, TH, [{ a: -25, b: -19, yb: 0, yt: 5 }], "metalSheet", "metal", "8f9aa3");
  m.box(TX0, TH - 0.3, TZ0, TX1, TH, TZ1, "metalSheet", "metal", true, { color: "6f7a83" });
  m.box(TX0 + 0.4, 0, TZ0 + 0.4, TX1 - 0.4, 0.02, TZ1 - 0.4, "paint", "concrete", true, { color: "6e7d6a" });
  for (const x of [4, 18, 32]) { // turbines : gros cylindres couchés
    m.box(x - 4, 0, -24.4, x + 4, 4.4, -19.6, "paint", "metal", false, { hidden: true });
    m.deco({ type: "cyl", look: "paint", color: "3f7a5a", x, y: 2.3, z: -22, r: 2.3, len: 8, axis: "x", seg: 18 });
    m.deco({ look: "paint", color: "2f3a40", min: [x - 4.2, 0, -24.6], max: [x + 4.2, 0.6, -19.4] });
  }
  // passerelles (deux côtés) à 4 m, reliées par une passerelle transversale ; escaliers aux deux bouts
  m.box(TX0 + 0.5, 3.8, TZ0 + 0.5, TX1 - 0.5, 4.0, TZ0 + 2.3, "metalSheet", "metal", true, { color: "c8a83a" });
  m.box(TX0 + 0.5, 3.8, TZ1 - 2.3, TX1 - 0.5, 4.0, TZ1 - 0.5, "metalSheet", "metal", true, { color: "c8a83a" });
  m.box(24.5, 3.8, TZ0 + 2.3, 26.3, 4.0, TZ1 - 2.3, "metalSheet", "metal", true, { color: "c8a83a" });
  const SL = Math.ceil(3.8 / 0.3) * 0.36;
  // garde-corps côté intérieur, ouverts au niveau de la passerelle transversale et en haut des escaliers
  m.box(TX0 + 0.5, 4.0, TZ0 + 2.3, 24.4, 5.0, TZ0 + 2.4, "metalSheet", "metal", true); m.box(26.4, 4.0, TZ0 + 2.3, TX1 - 2.6, 5.0, TZ0 + 2.4, "metalSheet", "metal", true);
  m.box(-1.0, 4.0, TZ1 - 2.4, 24.4, 5.0, TZ1 - 2.3, "metalSheet", "metal", true); m.box(26.4, 4.0, TZ1 - 2.4, TX1 - 0.5, 5.0, TZ1 - 2.3, "metalSheet", "metal", true);
  m.steps(TX1 - 2.5 - SL, TZ0 + 2.45, "x", 1, 0, 3.8, 1.7, "metalSheet", "metal");    // arrive au bout est de la passerelle sud
  m.steps(TX0 + 2.0 + SL, TZ1 - 4.15, "x", -1, 0, 3.8, 1.7, "metalSheet", "metal");  // arrive au bout ouest de la passerelle nord
  for (const x of [0, 10, 24, 34]) for (const z of [TZ0 + 1.4, TZ1 - 1.4]) m.box(x - 0.12, 0, z - 0.12, x + 0.12, 3.8, z + 0.12, "metalSheet", "metal");
  m.spots.push([4, 4, TZ0 + 1.4], [30, 4, TZ1 - 1.4], [25.4, 4, -22]);
  m.lights.push({ x: 10, y: 7, z: -22, i: 35, d: 30, c: "e8f0ff" }, { x: 28, y: 7, z: -22, i: 35, d: 30, c: "e8f0ff" });
  // salle de contrôle (bâtiment accessible, 2 étages + toit)
  m.building({ x0: -44, z0: 6, x1: -30, z1: 18, floors: 2, fh: 3.4, look: "plaster", color: "c9c6bf", floorLook: "tile", doors: [{ side: "e", at: 0.4 }, { side: "s", at: 0.6 }] });
  // cuves (couverture haute) et tuyauteries
  for (const [x, z, r, h] of [[10, 10, 3.2, 8], [18, 10, 3.2, 8], [10, 18, 2.4, 6], [-12, 14, 2.8, 7]]) {
    m.occupy(x - r - 0.5, z - r - 0.5, x + r + 0.5, z + r + 0.5);
    m.box(x - r * 0.85, 0, z - r * 0.85, x + r * 0.85, h, z + r * 0.85, "paint", "metal", false, { hidden: true });
    m.deco({ type: "cyl", look: "paint", color: "e4e4de", x, z, r, y0: 0, y1: h, seg: 20 });
    m.deco({ type: "sphere", look: "paint", color: "e4e4de", x, y: h, z, r, sy: 0.35 });
    m.deco({ look: "hazard", min: [x - r - 0.02, 1.5, z - 0.6], max: [x - r + 0.02, 2.1, z + 0.6] });
  }
  // tuyauteries : basses (on se cache derrière, on les enjambe) et hautes (décor)
  for (const [x0, x1, z, y] of [[-20, 6, 2, 0.6], [24, 46, 2, 0.6], [-46, -30, -4, 0.6]]) {
    m.box(x0, 0, z - 0.5, x1, 1.1, z + 0.5, "paint", "metal", true, { hidden: true });
    m.deco({ type: "cyl", look: "paint", color: "8a5a2b", x: (x0 + x1) / 2, y, z, r: 0.5, len: x1 - x0, axis: "x", seg: 12 });
  }
  // conteneurs de stockage (empilés)
  m.containers.push([26, 24, true, true, 0, "2f5f8a"], [26, 24, true, true, 1, "9c2f24"], [26, 28, true, true, 0, "2e6b45"], [38, 34, false, true, 0, "b5762a"], [40, 24, false, false, 0, "6d6f73"], [12, 40, true, true, 0, "2f5f8a"], [-6, 40, true, false, 0, "9c2f24"]);
  for (const c of m.containers) { const l = c[2] ? 12.19 : 6.06, sx = c[3] ? l : 2.44, sz = c[3] ? 2.44 : l; m.occupy(c[0] - sx / 2, c[1] - sz / 2, c[0] + sx / 2, c[1] + sz / 2); }
  // clôture grillagée autour du réacteur (on voit et on tire à travers)
  for (const [x0, z0, x1, z1] of [[-40, -38, -8, -37.9], [-40, -8, -14, -7.9], [-40.1, -38, -40, -8]]) m.box(x0, 0, z0, x1, 2.6, z1, "fence", "metal", false, { pass: true });
  // panneaux, barrières, bidons
  m.scatter({ crates: 8, barriers: 10, barrels: 12 });
  for (const [x, z] of [[-46, -46], [-10, -46], [44, -44], [46, -2], [46, 44], [10, 46], [-20, 46], [-46, 40], [-46, 24], [-4, 26], [30, 12], [0, 0], [-34, -2], [20, -2], [-16, 30], [40, 44]]) m.spawns.push([x, 0, z]);
  m.scatterPoints(26, m.spots, 1);
  m.save();
}

fs.mkdirSync(OUT, { recursive: true });
forest(); mall(); city(); village(); nuclear();
