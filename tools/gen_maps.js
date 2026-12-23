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
    this.spawns = []; this.spots = []; this.occ = []; this.nc = 0; this.nb = 0; this.ng = 0; this.ladders = []; this.npcRoutes = []; this.beds = []; this.shelters = []; this.doors = [];
  }
  R(a, b) { return a + this.rnd() * (b - a); }
  /** Repère : tout ce qui sera créé après pourra être monté d'un bloc (liftSince). */
  mark() { return { b: this.boxes.length, d: this.decor.length, l: this.ladders.length, s: this.spots.length, o: this.doors.length }; }
  /** Monte de dy ce qui a été créé depuis le repère (bâtiment posé sur un pont, une plateforme…). */
  liftSince(k, dy) {
    for (const b of this.boxes.slice(k.b)) { b.min[1] = r2(b.min[1] + dy); b.max[1] = r2(b.max[1] + dy); }
    for (const d of this.decor.slice(k.d)) { if (d.min) { d.min[1] = r2(d.min[1] + dy); d.max[1] = r2(d.max[1] + dy); } if (d.y != null) d.y = r2(d.y + dy); if (d.y0 != null) { d.y0 = r2(d.y0 + dy); d.y1 = r2(d.y1 + dy); } }
    for (const L of this.ladders.slice(k.l)) { L.y0 = r2(L.y0 + dy); L.y1 = r2(L.y1 + dy); }
    for (const p of this.spots.slice(k.s)) p[1] = r2(p[1] + dy);
    for (const d of this.doors.slice(k.o)) d.y = r2((d.y || 0) + dy);
  }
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
    const runs = roofAccess ? floors : floors - 1;
    // coin de la cage d'escalier : le premier qui ne gêne aucune porte (zone de 1,6 m derrière chaque porte)
    const doorZones = (o.doors || []).map(dr => {
      const w = (dr.w || 1.4) / 2 + 0.5;
      if (dr.side === "s" || dr.side === "n") { const c = x0 + (x1 - x0) * dr.at, z = dr.side === "s" ? iz0 : iz1; return [c - w, Math.min(z, z + (dr.side === "s" ? 1.8 : -1.8)), c + w, Math.max(z, z + (dr.side === "s" ? 1.8 : -1.8))]; }
      const c = z0 + (z1 - z0) * dr.at, x = dr.side === "w" ? ix0 : ix1; return [Math.min(x, x + (dr.side === "w" ? 1.8 : -1.8)), c - w, Math.max(x, x + (dr.side === "w" ? 1.8 : -1.8)), c + w];
    });
    const fits = (ax, az) => { const r = [ax - 0.3, az - 0.1, ax + L + 0.3, az + 2 * lane + 0.1]; return !doorZones.some(d => r[0] < d[2] && r[2] > d[0] && r[1] < d[3] && r[3] > d[1]); };
    const cands = [[ix0 + land, iz0 + 0.05], [ix0 + land, iz1 - 2 * lane - 0.05], [ix1 - land - L, iz0 + 0.05], [ix1 - land - L, iz1 - 2 * lane - 0.05]];
    const pickC = runs > 0 ? (cands.find(([a, b]) => fits(a, b)) || cands[0]) : cands[0];
    const sx = o.stairX ?? pickC[0], sz = o.stairZ ?? pickC[1];
    this.lastStairs = [sx - 0.3, sz - 0.1, sx + L + 1.4, sz + 2 * lane + 0.1];
    const laneZ = f => (f % 2 === 0 ? sz : sz + lane);
    for (let f = 0; f < runs; f++) {
      if (f % 2 === 0) this.steps(sx, laneZ(f), "x", 1, f * fh, fh, lane, o.stairLook || "stairs", mat);
      else this.steps(sx + L, laneZ(f), "x", -1, f * fh, fh, lane, o.stairLook || "stairs", mat);
    }
    // portes (pour le jeu : panneau qui s'ouvre) : au milieu du mur, côté intérieur
    for (const dr of o.doors || []) { const w = dr.w || 1.4, h = dr.h || 2.4;
      if (dr.side === "s" || dr.side === "n") this.doors.push({ x: r2(x0 + (x1 - x0) * dr.at), z: r2(dr.side === "s" ? z0 + t / 2 : z1 - t / 2), ax: "x", w, h, inn: dr.side === "s" ? 1 : -1 });
      else this.doors.push({ x: r2(dr.side === "w" ? x0 + t / 2 : x1 - t / 2), z: r2(z0 + (z1 - z0) * dr.at), ax: "z", w, h, inn: dr.side === "w" ? 1 : -1 }); }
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
    if (o.furnish) for (let f = 0; f < floors; f++) this.furnish(ix0, iz0, ix1, iz1, f * fh + (f ? 0 : 0.02) + (o.baseY || 0), o.furnish, doorZones, f);
    if (roofAccess) this.spots.push([r2((x0 + x1) / 2 + 1), H, r2((z0 + z1) / 2 + 1)]);
    return { ix0, iz0, ix1, iz1, H, fh, floors };
  }
  /** Meubles d'un étage, contre les murs, sans gêner l'escalier ni les portes. */
  furnish(ix0, iz0, ix1, iz1, y, kind, doorZones, floor) {
    const blocked = [this.lastStairs, ...doorZones];
    const ok = (a, b, c, d) => !blocked.some(z => z && a < z[2] + 0.4 && c > z[0] - 0.4 && b < z[3] + 0.4 && d > z[1] - 0.4);
    const put = (w, dpt, h, look, color, coll = true, along = "n") => {
      // essaie le long du mur nord, puis sud, est, ouest
      for (const side of [along, "s", "e", "w", "n"]) for (let t = 0; t < 8; t++) {
        const k = this.rnd();
        let a, b;
        if (side === "n" || side === "s") { a = ix0 + 0.2 + k * (ix1 - ix0 - w - 0.4); b = side === "n" ? iz1 - dpt - 0.05 : iz0 + 0.05; }
        else { b = iz0 + 0.2 + k * (iz1 - iz0 - w - 0.4); a = side === "e" ? ix1 - dpt - 0.05 : ix0 + 0.05; }
        const ww = side === "n" || side === "s" ? w : dpt, dd = side === "n" || side === "s" ? dpt : w;
        if (a < ix0 || b < iz0 || a + ww > ix1 || b + dd > iz1 || !ok(a, b, a + ww, b + dd)) continue;
        blocked.push([a, b, a + ww, b + dd]);
        if (coll) this.box(a, y, b, a + ww, y + h, b + dd, look, look === "metalSheet" ? "metal" : "wood", h <= 1.3, color ? { color } : {});
        else this.deco({ look, color, min: [a, y, b], max: [a + ww, y + h, b + dd] });
        return [a, b, ww, dd];
      }
      return null;
    };
    const P = this.pick.bind(this), wood = ["8a6a48", "6b4a30", "a07a52", "5a4030"], fabric = ["7a3a3a", "3a5a7a", "4a6a3a", "8a7a5a", "5a4a6a"];
    if (kind === "home") {
      const t = put(1.4, 0.8, 0.76, "woodDark", P(wood), true, "n"); // table
      if (t) for (const dx of [0.15, t[2] - 0.6]) this.deco({ look: "woodDark", color: P(wood), min: [t[0] + dx, y, t[1] - 0.55], max: [t[0] + dx + 0.45, y + 0.9, t[1] - 0.1] });
      put(2.0, 0.85, 0.8, "paint", P(fabric), true, "s"); // canapé
      put(1.2, 0.4, 1.9, "woodDark", P(wood), true, "e");  // bibliothèque
      if (floor > 0) { const b = put(2.0, 1.4, 0.5, "paint", "d8d4cc", true, "n"); if (b) this.beds.push([r2(b[0] + b[2] / 2), r2(b[1] + b[3] / 2), r2(y + 0.56), b[2] >= b[3] ? 1 : 0]); if (b) this.deco({ look: "paint", color: P(fabric), min: [b[0], y + 0.5, b[1] + 0.1], max: [b[0] + b[2], y + 0.56, b[1] + b[3] - 0.1] }); }
      else { put(2.4, 0.6, 0.92, "paint", "c8c0b0", true, "w"); // plan de travail
        // abri (passants qui rentrent quand il pleut) : un point libre au milieu de la pièce
        const cx = (ix0 + ix1) / 2, cz = (iz0 + iz1) / 2; if (!blocked.some(z => z && cx > z[0] - 0.5 && cx < z[2] + 0.5 && cz > z[1] - 0.5 && cz < z[3] + 0.5)) this.shelters.push([r2(cx), r2(cz), r2(y)]); }
    } else if (kind === "terminal") { if (floor > 0) this.furnish(ix0, iz0, ix1, iz1, y, "office", doorZones, floor); // rez-de-chaussée : aménagé à part (hall de l'aéroport)
    } else if (kind === "office") {
      for (let i = 0; i < 3; i++) { const d = put(1.5, 0.75, 0.76, "paint", "c8c4bc", true, i % 2 ? "s" : "n"); if (d) this.deco({ look: "window", min: [d[0] + 0.5, y + 0.76, d[1] + 0.3], max: [d[0] + 1.0, y + 1.1, d[1] + 0.34] }); }
      put(1.0, 0.5, 1.4, "metalSheet", "6a7078", true, "e"); // armoire
    } else if (kind === "farm") {
      put(1.8, 1.2, 1.2, "hay", null, true, "n"); put(1.8, 1.2, 1.2, "hay", null, true, "s"); put(1.4, 0.7, 0.9, "woodDark", P(wood), true, "e");
    }
  }
  /** Collision d'un cylindre vertical : tranches de boîtes qui épousent le cercle (au lieu d'un carré grossier). */
  cylBox(x, z, r, y0, y1, mat = "metal", climbable = false, step = 0.7) {
    const n = Math.max(3, Math.ceil(2 * r / step)), w = 2 * r / n;
    for (let i = 0; i < n; i++) { const a = -r + i * w, mid = a + w / 2, h = Math.sqrt(Math.max(0, r * r - mid * mid)); this.box(x + a, y0, z - h, x + a + w, y1, z + h, "paint", mat, climbable, { hidden: true }); }
  }
  /** Collision d'un cylindre couché (axe x ou z, centre à la hauteur yc) : tranches horizontales. */
  cylBoxLying(x, yc, z, r, len, axis = "x", mat = "metal", step = 0.5) {
    const n = Math.max(3, Math.ceil(2 * r / step)), w = 2 * r / n;
    for (let i = 0; i < n; i++) {
      const a = -r + i * w, mid = a + w / 2, h = Math.sqrt(Math.max(0, r * r - mid * mid)), y0 = Math.max(0, yc + a), y1 = yc + a + w;
      if (axis === "x") this.box(x - len / 2, y0, z - h, x + len / 2, y1, z + h, "paint", mat, i >= n - 2, { hidden: true });
      else this.box(x - h, y0, z - len / 2, x + h, y1, z + len / 2, "paint", mat, i >= n - 2, { hidden: true });
    }
  }
  /** Panneau avec texte (enseigne). */
  sign(x0, y0, z0, x1, y1, z1, text, color) { this.deco({ look: "sign", text, color, min: [x0, y0, z0], max: [x1, y1, z1] }); }
  /** Échelle contre un mur : (x, z) sur la face, n = direction vers l'extérieur. */
  ladder(x, z, nx, nz, y0, y1) { this.ladders.push({ x: r2(x), z: r2(z), nx, nz, y0, y1 }); }
  /** Rangée de petits bâtiments séparés par des ruelles (3 m), le long d'un axe. */
  row(x0, z0, x1, z1, axis, opt = {}) {
    const len = axis === "x" ? x1 - x0 : z1 - z0; let a = 0, k = 0;
    while (a < len - 4) {
      const w = Math.min(len - a, 7 + this.rnd() * 5), b = a + w;
      const bx0 = axis === "x" ? x0 + a : x0, bx1 = axis === "x" ? x0 + b : x1, bz0 = axis === "x" ? z0 : z0 + a, bz1 = axis === "x" ? z1 : z0 + b;
      if (k % 3 === 1 || w < 6.5) { // fermé, toit plat, une échelle côté ruelle
        const h = 4 + Math.floor(this.rnd() * 3) * 1.5;
        this.occupy(bx0, bz0, bx1, bz1); this.box(bx0, 0, bz0, bx1, h, bz1, opt.look || "brick", "concrete", false, { color: this.pick(["c8a090", "b8b0a0", "d0c0a8", "a89888"]) });
        this.box(bx0, h, bz0, bx1, h + 0.2, bz1, "concrete", "concrete", true);
        if (axis === "x") this.ladder(bx1, (bz0 + bz1) / 2, 1, 0, 0, h + 0.2); else this.ladder((bx0 + bx1) / 2, bz1, 0, 1, 0, h + 0.2);
      } else {
        const side = opt.door || (axis === "x" ? "s" : "w");
        this.building({ x0: bx0, z0: bz0, x1: bx1, z1: bz1, floors: 1 + (this.rnd() < 0.5 ? 1 : 0), fh: 3.2, look: opt.look || "plaster", color: this.pick(["e0d6c0", "d0c4b0", "c8d0c4", "d8c8c8"]), doors: [{ side, at: 0.5 }], furnish: opt.furnish || "home" });
      }
      a = b + 3; k++; // ruelle
    }
  }
  /** Trajet des passants autour d'un pâté de maisons (sur le trottoir). */
  route(x0, z0, x1, z1, y = 0.15, inset = 0.9) { this.npcRoutes.push([[x0 + inset, z0 + inset], [x1 - inset, z0 + inset], [x1 - inset, z1 - inset], [x0 + inset, z1 - inset]].map(([a, b]) => [r2(a), r2(b), y])); }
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
  /** Un point (pieds) est-il dans une boîte de collision ? (cylindre du joueur : rayon 0,45 m, 1,8 m de haut) */
  blockedAt(x, y, z, r = 0.45) {
    return this.boxes.some(b => !b.pass && x + r > b.min[0] && x - r < b.max[0] && z + r > b.min[2] && z - r < b.max[2] && y + 1.8 > b.min[1] && y + 0.25 < b.max[1]);
  }
  /** Déplace les apparitions et emplacements d'objets coincés dans un mur vers le point libre le plus proche (même hauteur). */
  fixPoints(list, label) {
    let moved = 0;
    for (const p of list) {
      if (!this.blockedAt(p[0], p[1], p[2])) continue;
      let ok = null;
      for (let rad = 0.5; rad <= 12 && !ok; rad += 0.5) for (let a = 0; a < 16 && !ok; a++) { const x = p[0] + Math.cos(a / 16 * Math.PI * 2) * rad, z = p[2] + Math.sin(a / 16 * Math.PI * 2) * rad; if (Math.abs(x) < this.half - 1.5 && Math.abs(z) < this.half - 1.5 && !this.blockedAt(x, p[1], z)) ok = [r2(x), p[1], r2(z)]; }
      if (ok) { p[0] = ok[0]; p[2] = ok[2]; moved++; }
    }
    if (moved) console.log(`  ${this.id} : ${moved} ${label} sorti(s) d'un mur`);
  }
  /** Décor de détail ajouté à toutes les cartes (selon le thème) : bancs, poubelles, jardinières, bornes, palettes, pneus,
   *  souches, buissons, fleurs, flaques… Petits objets bas (on se cache derrière, on peut monter dessus), placés sur les zones libres. */
  enrich() {
    const STYLE = { city: "urban", nightparking: "urban", postapo: "ruin", harbor: "industrial", construction: "industrial", airport: "urban", nuclear: "industrial",
      forest: "nature", farm: "nature", cemetery: "nature", village: "nature", war: "ruin" }[this.id];
    if (!STYLE) return;
    const n = Math.round((this.half * this.half) / 55), P = this.pick.bind(this), R = this.R.bind(this);
    const spot = (w, d, m = 0.6) => { for (let i = 0; i < 60; i++) { const x = R(-this.half + 3, this.half - 3), z = R(-this.half + 3, this.half - 3); if (this.free(x - w / 2, z - d / 2, x + w / 2, z + d / 2, m)) { this.occupy(x - w / 2, z - d / 2, x + w / 2, z + d / 2); return [x, z]; } } return null; };
    const props = {
      bench: () => { const ax = this.rnd() < 0.5, p = spot(ax ? 1.8 : 0.6, ax ? 0.6 : 1.8); if (!p) return; const [x, z] = p, w = ax ? 0.9 : 0.25, d = ax ? 0.25 : 0.9;
        this.box(x - w, 0, z - d, x + w, 0.45, z + d, "woodDark", "wood", true, { color: "8a5a32" }); this.deco({ look: "woodDark", color: "7a4a2a", min: ax ? [x - 0.9, 0.45, z + 0.15] : [x + 0.15, 0.45, z - 0.9], max: ax ? [x + 0.9, 0.9, z + 0.25] : [x + 0.25, 0.9, z + 0.9] }); },
      bin: () => { const p = spot(0.6, 0.6); if (!p) return; this.box(p[0] - 0.28, 0, p[1] - 0.28, p[0] + 0.28, 0.95, p[1] + 0.28, "paint", "metal", true, { hidden: true }); this.deco({ type: "cyl", look: "metalSheet", color: P(["2e6b45", "3a3d40", "2f5f8a"]), x: p[0], z: p[1], r: 0.28, y0: 0, y1: 0.95, seg: 12 }); },
      planter: () => { const p = spot(1.4, 1.4); if (!p) return; this.box(p[0] - 0.65, 0, p[1] - 0.65, p[0] + 0.65, 0.55, p[1] + 0.65, "concrete", "concrete", true); this.bush(p[0], p[1], 0.75); },
      hydrant: () => { const p = spot(0.4, 0.4); if (!p) return; this.deco({ type: "cyl", look: "paint", color: "c82a2a", x: p[0], z: p[1], r: 0.14, y0: 0, y1: 0.7, seg: 10 }); this.deco({ type: "sphere", look: "paint", color: "c82a2a", x: p[0], y: 0.72, z: p[1], r: 0.15 }); },
      pallets: () => { const p = spot(1.3, 1.3); if (!p) return; const h = 0.15 * (1 + Math.floor(this.rnd() * 5)); this.box(p[0] - 0.6, 0, p[1] - 0.5, p[0] + 0.6, h, p[1] + 0.5, "wood", "wood", true, { color: "b89a6a" }); },
      tires: () => { const p = spot(1, 1); if (!p) return; const k = 1 + Math.floor(this.rnd() * 3); for (let i = 0; i < k; i++) this.deco({ type: "cyl", look: "rubber", x: p[0], y: 0.12 + i * 0.24, z: p[1], r: 0.38, len: 0.24, axis: "x", seg: 14 }); this.box(p[0] - 0.38, 0, p[1] - 0.38, p[0] + 0.38, 0.24 * k, p[1] + 0.38, "rubber", "concrete", true, { hidden: true }); },
      stump: () => { const p = spot(0.8, 0.8); if (!p) return; this.box(p[0] - 0.3, 0, p[1] - 0.3, p[0] + 0.3, 0.5, p[1] + 0.3, "bark", "wood", true, { hidden: true }); this.deco({ type: "cyl", look: "bark", x: p[0], z: p[1], r: 0.35, r2: 0.3, y0: 0, y1: 0.5, seg: 9 }); },
      log: () => { const ax = this.rnd() < 0.5, p = spot(ax ? 3 : 0.8, ax ? 0.8 : 3); if (!p) return; this.box(p[0] - (ax ? 1.4 : 0.3), 0, p[1] - (ax ? 0.3 : 1.4), p[0] + (ax ? 1.4 : 0.3), 0.6, p[1] + (ax ? 0.3 : 1.4), "bark", "wood", true, { hidden: true }); this.deco({ type: "cyl", look: "bark", x: p[0], y: 0.3, z: p[1], r: 0.3, len: 2.8, axis: ax ? "x" : "z", seg: 10 }); },
      bushes: () => { const p = spot(1.5, 1.5, 0.3); if (!p) return; for (let i = 0; i < 3; i++) this.bush(p[0] + R(-0.6, 0.6), p[1] + R(-0.6, 0.6), R(0.45, 0.8)); },
      flowers: () => { const x = R(-this.half + 3, this.half - 3), z = R(-this.half + 3, this.half - 3); const c = P(["e84a6a", "f0d040", "8a5ad8", "f0f0f0", "f08a2a"]); for (let i = 0; i < 6; i++) this.deco({ type: "sphere", look: "paint", color: c, x: x + R(-0.8, 0.8), y: 0.12, z: z + R(-0.8, 0.8), r: 0.07 }); },
      rocks: () => { const p = spot(1.2, 1.2); if (!p) return; this.rock(p[0], p[1], R(0.6, 1.2), R(0.3, 0.7), R(0.6, 1.2)); },
      puddle: () => { const x = R(-this.half + 3, this.half - 3), z = R(-this.half + 3, this.half - 3), r = R(0.6, 1.6); this.deco({ type: "cyl", look: "water", color: "3a5a6a", x, z, r, y0: 0.005, y1: 0.012, seg: 14 }); },
      debris: () => { const p = spot(1.6, 1.6, 0.3); if (!p) return; for (let i = 0; i < 4; i++) { const w = R(0.2, 0.6); this.deco({ look: "concrete", color: "8a847a", min: [p[0] + R(-0.7, 0.5), 0, p[1] + R(-0.7, 0.5)], max: [p[0] + R(-0.5, 0.7) + w, R(0.08, 0.35), p[1] + R(-0.5, 0.7) + w] }); } },
      sign: () => { const p = spot(0.4, 0.4); if (!p) return; this.deco({ type: "cyl", look: "metalSheet", color: "8a8a8a", x: p[0], z: p[1], r: 0.04, y0: 0, y1: 2.2, seg: 6 }); this.deco({ look: "paint", color: P(["2f5f8a", "c82a2a", "e8c020"]), min: [p[0] - 0.3, 1.8, p[1] - 0.02], max: [p[0] + 0.3, 2.35, p[1] + 0.02] }); },
    };
    const SETS = { urban: ["bench", "bench", "bin", "bin", "planter", "hydrant", "sign", "puddle", "flowers"], industrial: ["pallets", "pallets", "tires", "tires", "bin", "puddle", "sign", "debris"],
      nature: ["bushes", "bushes", "stump", "log", "flowers", "flowers", "rocks", "puddle"], ruin: ["debris", "debris", "tires", "pallets", "puddle", "rocks", "bin"] }[STYLE];
    for (let i = 0; i < n; i++) props[SETS[i % SETS.length]]();
  }
  save() {
    if (!this.noEnrich) this.enrich();
    this.fixPoints(this.spawns, "point(s) d'apparition"); this.fixPoints(this.spots, "emplacement(s) d'objet");
    if (this.killY != null) { // chute mortelle : uniquement des points posés sur un sol (une boîte juste dessous)
      const onFloor = p => this.boxes.some(b => !b.pass && p[0] > b.min[0] + 0.3 && p[0] < b.max[0] - 0.3 && p[2] > b.min[2] + 0.3 && p[2] < b.max[2] - 0.3 && Math.abs(b.max[1] - p[1]) < 0.06);
      const n0 = this.spawns.length + this.spots.length; this.spawns = this.spawns.filter(onFloor); this.spots = this.spots.filter(onFloor);
      if (this.spawns.length + this.spots.length < n0) console.log(`  ${this.id} : ${n0 - this.spawns.length - this.spots.length} point(s) sans sol retiré(s)`);
    }
    const out = { id: this.id, name: this.name, desc: this.desc, half: this.half, ...(this.mode ? { mode: this.mode } : {}), wall: { height: this.theme.wallH || 3.6, thick: 1 }, theme: this.theme,
      containers: this.containers, crates: this.crates, barriers: this.barriers, barrels: this.barrels, boxes: this.boxes, decor: this.decor,
      holes: [], spawns: this.spawns, spots: this.spots, lights: this.lights, ladders: this.ladders, npcRoutes: this.npcRoutes, beds: this.beds, shelters: this.shelters,
      ...(this.doors.length ? { doors: this.doors.map((d, i) => ({ id: "d" + (i + 1), ...d })) } : {}), ...(this.killY != null ? { killY: this.killY, killName: this.killName || "La chute" } : {}) };
    require("./breakables").mark(out); // murs en planches et cloisons : panneaux cassables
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
  const m = new MapBuilder({ id: "forest", name: "Forêt", desc: "Forêt dense : arbres, rochers, une cabane et une tour de guet.", half: 62, seed: 11,
    theme: { ground: "grass", groundMat: "wood", fog: "9fb39a", fogNear: 45, fogFar: 200, sun: 2.3, sunElev: 52, sunAz: 120, hemiSky: "d3ebc6", hemiGround: "3d4a2a", hemi: 0.75, outside: "trees", wall: "woodDark", noPoles: true, turbidity: 4 } });
  // cabane en bois (accessible, un étage + toit accessible)
  m.building({ x0: -8, z0: -6, x1: 4, z1: 4, floors: 2, fh: 3.0, look: "wood", mat: "wood", floorLook: "woodDark", roofLook: "woodDark", parapetLook: "woodDark", doors: [{ side: "s", at: 0.7 }, { side: "e", at: 0.5 }], stairLook: "woodDark", furnish: "home" });
  m.building({ x0: 36, z0: 36, x1: 46, z1: 44, floors: 1, fh: 3.0, look: "wood", mat: "wood", floorLook: "woodDark", roofLook: "woodDark", parapetLook: "woodDark", doors: [{ side: "s", at: 0.4 }], stairLook: "woodDark", furnish: "farm" });
  m.ladder(41, 36, 0, -1, 0, 3.0);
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
  for (let i = 0, n = 0; i < 4000 && n < 230; i++) {
    const x = m.R(-58, 58), z = m.R(-58, 58);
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
  const m = new MapBuilder({ id: "mall", name: "Centre commercial", desc: "Deux niveaux de boutiques à thème autour d'un atrium, galerie vitrée et grand parking.", half: 60, seed: 22,
    theme: { ground: "dirt", groundMat: "asphalt", fog: "c9d2da", fogNear: 70, fogFar: 260, sun: 2.4, sunElev: 62, hemi: 1.25, hemiGround: "8a8478", outside: "city", wall: "plaster", noPoles: true } });
  const X0 = -38, X1 = 38, Z0 = -28, Z1 = 28, FH = 4.2, t = 0.4;
  // parking (sol en asphalte autour du bâtiment) : voitures garées
  m.box(-60, 0, -60, 60, 0.01, Z0 - 0.5, "paint", "asphalt", true, { color: "3e3f42" });
  m.box(-60, 0, Z1 + 0.5, 60, 0.01, 60, "paint", "asphalt", true, { color: "3e3f42" });
  for (let x = -54; x <= 54; x += 3.2) for (const z of [-55, -47, -39, 39, 47, 55]) { if (m.rnd() < 0.5) m.car(x, z, "z", undefined, m.rnd() < 0.15 ? "van" : "sedan"); m.deco({ look: "paint", color: "d8d4c8", min: [x - 1.62, 0.012, z - 2.4], max: [x - 1.52, 0.02, z + 2.4] }); }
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

        // boutique à thème : enseigne + aménagement propre (rayons, comptoirs = couverture)
        shopInterior(m, SHOPS[(k * 3 + (side > 0 ? 5 : 0) + f * 7) % SHOPS.length], xa + 0.3, Math.min(zIn, zFront) + 0.3, xb - 0.3, Math.max(zIn, zFront) - 0.3, y0 + (f ? 0 : 0.02), side, zFront, c);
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
  const m = new MapBuilder({ id: "city", name: "Ville", desc: "Rues, ruelles, grand parking, immeubles meublés de plusieurs hauteurs, échelles et passants.", half: 68, seed: 33,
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
  const info = B.map((b, i) => m.building({ ...b, fh: 3.2, floorLook: "tile", roofLook: "concrete", parapetLook: b.look, t: 0.3, furnish: i % 2 ? "office" : "home" }));
  for (const [x0, z0, x1, z1] of blocks) m.route(x0, z0, x1, z1);
  // bâtiments fermés (volumes pleins, toits en hauteur) pour varier
  for (const [x0, z0, x1, z1, h] of [[-28, -30, -20, -22, 9], [10, -32, 16, -22, 6], [-44, 10, -36, 16, 7], [36, 8, 44, 16, 11], [-28, 34, -20, 44, 8], [8, 34, 16, 44, 5]]) {
    m.occupy(x0, z0, x1, z1); m.box(x0, 0, z0, x1, h, z1, "brick", "concrete", false, { color: "c8a090" });
    m.box(x0, h, z0, x1, h + 0.2, z1, "concrete", "concrete", true);
    m.ladder((x0 + x1) / 2, z0, 0, -1, 0.15, h + 0.2);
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
  cityOutskirts(m);
  m.scatter({ crates: 10, barriers: 14, barrels: 10 });
  for (const [x, z] of [[-60, 0], [60, 0], [0, 60], [0, -60], [58, -50], [58, 50], [-58, 50], [-58, -50], [-22, -40], [0, -24], [22, -40], [-40, -22], [-22, 0], [22, -2], [40, 22], [22, 40], [0, 24], [-22, 40], [-40, 22], [40, -22], [12, 0], [-12, -2], [0, 12], [0, -12]]) m.spawns.push([x, 0, z]);
  m.scatterPoints(22, m.spots, 1);
  void info;
  m.save();
}

// =====================================================================
// VILLAGE DE CAMPAGNE : maisons, église et clocher, grange avec foin, ferme, clôtures, tracteurs
// =====================================================================
function village() {
  const m = new MapBuilder({ id: "village", name: "Village de campagne", desc: "Maisons meublées, église avec clocher, grange à foin, champs, clôtures et ferme.", half: 58, seed: 44,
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
  houses.push({ x0: -50, z0: 30, x1: -40, z1: 40, color: "e8dcc4", doors: [{ side: "e", at: 0.5 }] }, { x0: 40, z0: 44, x1: 50, z1: 54, color: "dccfb4", doors: [{ side: "w", at: 0.5 }] }, { x0: -48, z0: -54, x1: -38, z1: -46, color: "e6d8bc", doors: [{ side: "n", at: 0.5 }] });
  for (const h of houses) m.building({ ...h, floors: 2, fh: 3.0, look: "plaster", floorLook: "woodDark", roofAccess: false, pitched: true, roofLook: "roof", roofColor: "a0482e", furnish: "home" });
  // église : nef haute + clocher accessible (plateforme à 9 m)
  m.building({ x0: -12, z0: 20, x1: 4, z1: 34, floors: 1, fh: 6, look: "rock", floorLook: "tile", roofAccess: false, pitched: true, roofLook: "roof", roofColor: "5a5f66", doors: [{ side: "s", at: 0.5, w: 2.2, h: 3.2 }], windows: true });
  for (let r = 0; r < 4; r++) for (const sx of [-1, 1]) m.box(-4 + sx * 3 - 1.4, 0.02, 24 + r * 2, -4 + sx * 3 + 1.4, 0.5, 24.5 + r * 2, "woodDark", "wood", true);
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
  const m = new MapBuilder({ id: "nuclear", name: "Centrale nucléaire", desc: "Salle des turbines et passerelles, tuyauteries, cuves avec échelles et stockage de conteneurs.", half: 60, seed: 55,
    theme: { fog: "c8c4b0", fogNear: 60, fogFar: 250, sun: 2.4, sunElev: 48, sunAz: 160, sunColor: "fff0d0", turbidity: 8, outside: "plant", noPoles: true } });
  // réacteur : bâtiment cylindrique (collision : octogone approximé par des boîtes), accès par une porte
  const RX = -24, RZ = -22, RR = 11;
  m.occupy(RX - RR - 1, RZ - RR - 1, RX + RR + 1, RZ + RR + 1);
  m.deco({ type: "cyl", look: "paint", color: "d6d2c8", x: RX, z: RZ, r: RR, y0: 0, y1: 16, seg: 32 });
  m.deco({ type: "sphere", look: "paint", color: "d6d2c8", x: RX, y: 16, z: RZ, r: RR, sy: 0.5 });
  m.cylBox(RX, RZ, RR, 0, 16, "concrete", false, 1.0); // collision qui suit le mur rond
  m.box(RX - 1.5, 0, RZ + RR - 0.3, RX + 1.5, 3, RZ + RR + 0.3, "hazard", "metal", false);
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
    m.box(x - 4.2, 0, -24.6, x + 4.2, 0.6, -19.4, "paint", "metal", true, { hidden: true }); // socle
    m.cylBoxLying(x, 2.3, -22, 2.3, 8, "x");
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
  // salle de contrôle (bâtiment accessible, 2 étages + toit)
  m.building({ x0: -44, z0: 6, x1: -30, z1: 18, floors: 2, fh: 3.4, look: "plaster", color: "c9c6bf", floorLook: "tile", doors: [{ side: "e", at: 0.4 }, { side: "s", at: 0.6 }] });
  // cuves (couverture haute) et tuyauteries
  for (const [x, z, r, h] of [[10, 10, 3.2, 8], [18, 10, 3.2, 8], [10, 18, 2.4, 6], [-12, 14, 2.8, 7]]) {
    m.occupy(x - r - 0.5, z - r - 0.5, x + r + 0.5, z + r + 0.5);
    m.cylBox(x, z, r, 0, h);
    m.deco({ type: "cyl", look: "paint", color: "e4e4de", x, z, r, y0: 0, y1: h, seg: 20 });
    m.deco({ type: "sphere", look: "paint", color: "e4e4de", x, y: h, z, r, sy: 0.07 });
    m.deco({ look: "hazard", min: [x - r - 0.02, 1.5, z - 0.6], max: [x - r + 0.02, 2.1, z + 0.6] });
    m.cylBox(x, z, r * 0.95, h, h + 0.2, "metal", true); // plateforme ronde au sommet
    m.ladder(x, z - r, 0, -1, 0, h + 0.2);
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

// ---------- Boutiques à thème (centre commercial) ----------
const SHOPS = [
  { name: "MODE & CO", col: "c94f3d", kind: "clothes" }, { name: "HIGH-TECH", col: "3d7ec9", kind: "tech" }, { name: "SPORT 2000", col: "3dc98a", kind: "sport" },
  { name: "ÉPICERIE", col: "c9b03d", kind: "grocery" }, { name: "LIBRAIRIE", col: "9a6a3d", kind: "books" }, { name: "CAFÉ", col: "6b3d2a", kind: "cafe" },
  { name: "JOUETS", col: "e07b39", kind: "toys" }, { name: "PHARMACIE", col: "2fae5a", kind: "pharma" }, { name: "BIJOUX", col: "b89a3d", kind: "jewel" },
  { name: "CHAUSSURES", col: "9a3dc9", kind: "shoes" },
];
function shopInterior(m, S, x0, z0, x1, z1, y, side, zFront, c) {
  const back = side < 0 ? z0 : z1, dir = side < 0 ? 1 : -1; // fond de la boutique, direction vers la vitrine
  m.sign(c - 1.9, y + 2.92, zFront + dir * 0.21, c + 1.9, y + 3.5, zFront + dir * 0.23, S.name, S.col); // côté galerie : visible de l'extérieur
  const P = m.pick.bind(m), w = x1 - x0, cols = ["d83a3a", "3a7ad8", "3ad87a", "e8c83a", "8a3ad8", "e87a3a", "f0f0f0", "202020"];
  const za = dir > 0 ? back : back - 0.5, zb = za + 0.5, front = dir > 0 ? zb : za; // rayonnage du fond
  const shelf = (look, color, h = 1.8, items = true) => {
    m.box(x0, y, za, x1, y + h, zb, look, look === "metalSheet" ? "metal" : "wood", false, color ? { color } : {});
    if (items) for (let lvl = 0.4; lvl < h - 0.1; lvl += 0.45) for (let x = x0 + 0.1; x < x1 - 0.25; x += 0.22 + m.rnd() * 0.12)
      m.deco({ look: "paint", color: P(cols), min: [x, y + lvl, front - 0.02], max: [x + 0.16, y + lvl + 0.16 + m.rnd() * 0.12, front + dir * 0.14] });
  };
  const counter = (xa, xb, zz, h = 1.05, look = "woodDark", color) => m.box(xa, y, zz - 0.35, xb, y + h, zz + 0.35, look, "wood", true, color ? { color } : {});
  const mid = (z0 + z1) / 2;
  switch (S.kind) {
    case "clothes":
      for (const xx of [x0 + 1.2, x0 + w / 2, x1 - 1.6]) { m.box(xx - 0.8, y, mid - 0.05, xx + 0.8, y + 1.5, mid + 0.05, "metalSheet", "metal", false); for (let k = 0; k < 7; k++) m.deco({ look: "paint", color: P(cols), min: [xx - 0.75 + k * 0.22, y + 0.6, mid - 0.25], max: [xx - 0.6 + k * 0.22, y + 1.45, mid + 0.25] }); }
      for (const xx of [x0 + 0.6, x1 - 0.6]) { m.deco({ type: "cyl", look: "paint", color: "e8e0d8", x: xx, z: back + dir * 0.8, r: 0.18, y0: y, y1: y + 1.6 }); m.deco({ type: "sphere", look: "paint", color: "e8e0d8", x: xx, y: y + 1.75, z: back + dir * 0.8, r: 0.13 }); }
      break;
    case "tech":
      shelf("paint", "2a2d31", 2.2, false);
      for (let x = x0 + 0.3; x < x1 - 1; x += 1.3) m.deco({ look: "light", color: P(["5fa8ff", "7fd0ff", "a0ffd8"]), min: [x, y + 1.2, front], max: [x + 1.1, y + 1.9, front + dir * 0.02] });
      counter(x0 + 1.5, x1 - 1.5, mid, 0.95, "paint", "e8e8e8");
      for (let x = x0 + 1.8; x < x1 - 1.8; x += 0.7) m.deco({ look: "window", min: [x, y + 0.95, mid - 0.2], max: [x + 0.4, y + 1.05, mid + 0.1] });
      break;
    case "sport":
      shelf("metalSheet", "c8c8c8");
      for (let i = 0; i < 9; i++) m.deco({ type: "sphere", look: "paint", color: P(["f08a2a", "ffffff", "2a8af0", "f0d02a"]), x: x0 + 1 + m.rnd() * (w - 2), y: y + 0.13, z: mid + (m.rnd() - 0.5) * 2, r: 0.12 });
      m.box(x0 + 1, y, mid - 0.4, x0 + 3.2, y + 0.9, mid + 0.4, "paint", "concrete", true, { color: "3dc98a" });
      break;
    case "grocery":
      for (const zz of [mid - 1.2, mid + 1.2]) {
        m.box(x0 + 1, y, zz - 0.35, x1 - 1, y + 1.6, zz + 0.35, "metalSheet", "metal", false, { color: "d8d8d8" });
        for (let x = x0 + 1.1; x < x1 - 1.2; x += 0.25) for (const lv of [0.35, 0.85, 1.3]) m.deco({ look: "paint", color: P(cols), min: [x, y + lv, zz - 0.42], max: [x + 0.18, y + lv + 0.22, zz + 0.42] });
      }
      break;
    case "books":
      shelf("woodDark", "5a3a22", 2.1);
      for (const xx of [x0 + w * 0.3, x0 + w * 0.7]) { m.box(xx - 0.9, y, mid - 0.45, xx + 0.9, y + 0.8, mid + 0.45, "woodDark", "wood", true); for (let k = 0; k < 6; k++) m.deco({ look: "paint", color: P(cols), min: [xx - 0.8 + k * 0.27, y + 0.8, mid - 0.2], max: [xx - 0.6 + k * 0.27, y + 0.86, mid + 0.15] }); }
      break;
    case "cafe":
      counter(x0 + 0.5, x0 + w * 0.55, back + dir * 1.0, 1.1, "woodDark");
      m.deco({ look: "metalSheet", color: "9aa3ab", min: [x0 + 1, y + 1.1, back + dir * 1.0 - 0.2], max: [x0 + 1.5, y + 1.6, back + dir * 1.0 + 0.2] });
      for (const [xx, zz] of [[x0 + w * 0.3, mid + dir * 0.8], [x0 + w * 0.7, mid + dir * 0.8], [x0 + w * 0.75, mid - dir * 0.6]]) {
        m.box(xx - 0.45, y, zz - 0.45, xx + 0.45, y + 0.75, zz + 0.45, "paint", "wood", true, { color: "c8b8a0" });
        for (const s2 of [-1, 1]) m.deco({ look: "woodDark", min: [xx + s2 * 0.6 - 0.2, y, zz - 0.2], max: [xx + s2 * 0.6 + 0.2, y + 0.85, zz + 0.2] });
      }
      break;
    case "toys":
      shelf("paint", "f0c040");
      for (let i = 0; i < 10; i++) { const xx = x0 + 0.8 + m.rnd() * (w - 1.6), zz = mid + (m.rnd() - 0.5) * 2.4; if (i % 2) m.deco({ type: "sphere", look: "paint", color: "8a5a32", x: xx, y: y + 0.3, z: zz, r: 0.3 }); else m.deco({ look: "paint", color: P(cols), min: [xx - 0.25, y, zz - 0.25], max: [xx + 0.25, y + 0.5, zz + 0.25] }); }
      m.box(x0 + w / 2 - 1, y, mid - 0.5, x0 + w / 2 + 1, y + 1.0, mid + 0.5, "paint", "wood", true, { color: "e07b39" });
      break;
    case "pharma":
      shelf("paint", "f4f4f4"); counter(x0 + 1, x1 - 1, mid, 1.05, "paint", "f4f4f4");
      m.deco({ look: "light", color: "3aff7a", min: [c - 0.3, y + 2.2, front], max: [c + 0.3, y + 2.8, front + dir * 0.02] });
      break;
    case "jewel":
      for (const xx of [x0 + 1.5, x1 - 1.5]) {
        m.box(xx - 0.9, y, mid - 0.4, xx + 0.9, y + 0.9, mid + 0.4, "paint", "wood", true, { color: "1e1e22" });
        m.deco({ look: "glass", min: [xx - 0.9, y + 0.9, mid - 0.4], max: [xx + 0.9, y + 1.15, mid + 0.4] });
        for (let k = 0; k < 5; k++) m.deco({ look: "paint", color: "ffcc44", min: [xx - 0.7 + k * 0.3, y + 0.92, mid - 0.05], max: [xx - 0.6 + k * 0.3, y + 0.97, mid + 0.05] });
      }
      break;
    case "shoes":
      shelf("paint", "e8e0d8", 1.6);
      for (const xx of [x0 + w * 0.35, x0 + w * 0.65]) m.box(xx - 0.6, y, mid - 0.6, xx + 0.6, y + 0.45, mid + 0.6, "paint", "wood", true, { color: "9a3dc9" });
      break;
  }
}

// ---------- Ville : faubourgs (ruelles, grand parking à l'est) ----------
function cityOutskirts(m) {
  for (const b of [[-66, -66, -50, 66], [50, -66, 66, -36], [50, 36, 66, 66], [-48, 50, 48, 66], [-48, -66, 48, -50]]) m.box(b[0], 0, b[1], b[2], 0.15, b[3], "paint", "concrete", true, { color: "9b9890" });
  m.row(-64, -62, -54, 62, "z", { door: "e" });
  m.row(-46, 54, 46, 64, "x", { door: "s" });
  m.row(-46, -64, 46, -54, "x", { door: "n" });
  m.row(53, -64, 64, -40, "z", { door: "w" }); m.row(53, 40, 64, 64, "z", { door: "w" });
  const PX0 = 50.5, PX1 = 66, PZ0 = -34, PZ1 = 34;
  m.occupy(PX0, PZ0, PX1, PZ1);
  m.box(PX0, 0, PZ0, PX1, 0.01, PZ1, "paint", "asphalt", true, { color: "34363a" });
  for (let z = PZ0 + 2; z < PZ1 - 2; z += 2.8) for (const x of [54.5, 62.5]) {
    m.deco({ look: "paint", color: "e8e6e0", min: [x - 2.6, 0.012, z - 0.05], max: [x + 2.6, 0.02, z + 0.05] });
    if (m.rnd() < 0.55) m.car(x, z + 1.4, "x", undefined, m.rnd() < 0.2 ? "van" : "sedan");
  }
  m.box(57.9, 0, -33, 59.1, 0.2, 33, "paint", "concrete", true, { color: "8a8a84" });
  for (const z of [-28, -10, 10, 28]) { m.deco({ type: "cyl", look: "metalSheet", color: "3a3d40", x: 58.5, z, r: 0.1, y0: 0.2, y1: 7, seg: 6 }); m.deco({ look: "light", min: [58, 6.9, z - 0.5], max: [59, 7.05, z + 0.5] }); }
  m.route(50, -66, 66, -36); m.route(50, 36, 66, 66); m.route(-66, -66, -50, 66);
  for (const [x, z] of [[56, -20], [62, 0], [56, 20], [-58, -30], [-58, 30], [0, 52], [0, -52]]) m.spots.push([x, 0.15, z]);
}


// =====================================================================
//  Aides communes aux nouvelles cartes
// =====================================================================
/** Points d'apparition répartis sur une grille, sur les zones libres. */
function autoSpawns(m, n = 18) {
  const H = m.half - 6;
  for (let i = 0, tries = 0; m.spawns.length < n && tries < 4000; tries++) {
    const x = m.R(-H, H), z = m.R(-H, H);
    if (!m.free(x - 0.8, z - 0.8, x + 0.8, z + 0.8, 1)) continue;
    if (m.spawns.some(s => Math.hypot(s[0] - x, s[2] - z) < 12)) continue;
    m.spawns.push([+x.toFixed(2), 0, +z.toFixed(2)]);
  }
}
/** Lampadaire : poteau + tête lumineuse + halo au sol (aucune vraie lumière). */
function lamp(m, x, z, h = 6, color = "ffd9a0", pool = true) {
  m.box(x - 0.1, 0, z - 0.1, x + 0.1, h, z + 0.1, "metalSheet", "metal", false, { color: "2a2d31" });
  m.deco({ look: "light", color, min: [x - 0.35, h - 0.05, z - 0.2], max: [x + 0.35, h + 0.1, z + 0.2] });
  if (pool) m.deco({ look: "glowPool", color, min: [x - 4.5, 0.03, z - 4.5], max: [x + 4.5, 0.035, z + 4.5] });
}
/** Ruine : bâtiment accessible dont des pans de murs ont disparu (on garde les murs, on ajoute des trous). */
function ruin(m, x0, z0, x1, z1, opt = {}) {
  const info = m.building({ x0, z0, x1, z1, floors: opt.floors || 2, fh: 3.2, look: opt.look || "brick", color: opt.color, doors: opt.doors || [{ side: "s", at: 0.5 }], roofAccess: opt.roof ?? false, floorLook: "concrete", furnish: opt.furnish });
  for (let i = 0; i < (opt.rubble ?? 4); i++) { const x = m.R(x0 + 1, x1 - 1), z = m.R(z0 + 1, z1 - 1), s = m.R(0.6, 1.4); m.box(x - s, 0, z - s * 0.7, x + s, m.R(0.3, 0.8), z + s * 0.7, "rock", "concrete", true, { color: "8a847a" }); }
  return info;
}
/** Avion de ligne (fuselage rond, ailes, dérive) : on peut monter sur les ailes. */
function airplane(m, x, z, len = 24, color = "e8ecef", stripe = "2f5f8a") {
  const r = 1.9, yc = 2.4, hl = len / 2;
  m.occupy(x - hl - 2, z - 13, x + hl + 2, z + 13);
  m.cylBoxLying(x, yc, z, r, len, "x");
  m.deco({ type: "cyl", look: "paint", color, x, y: yc, z, r, len, axis: "x", seg: 18 });
  for (const s of [-1, 1]) m.deco({ look: "paint", color: stripe, min: [x - hl + 1, yc - 0.35, z + s * (r - 0.02) - 0.02], max: [x + hl - 1, yc - 0.05, z + s * (r - 0.02) + 0.02] });
  for (let k = 0; k < 9; k++) for (const s of [-1, 1]) m.deco({ look: "window", min: [x - hl + 4 + k * 2, yc + 0.5, z + s * (r - 0.05) - 0.03], max: [x - hl + 4.5 + k * 2, yc + 0.85, z + s * (r - 0.05) + 0.03] });
  m.deco({ type: "sphere", look: "paint", color, x: x + hl, y: yc, z, r, sy: 1, sx: 1.6 });
  m.deco({ type: "sphere", look: "window", x: x + hl + 1.6, y: yc + 0.6, z, r: 0.8, sy: 0.4 });
  m.deco({ type: "cone", look: "paint", color, x: x - hl - 2.5, y: yc, z, r, axis: "-x", len: 5, seg: 16 });
  m.box(x - hl - 2, yc - 0.5, z - 0.6, x - hl, yc + 0.5, z + 0.6, "paint", "metal", true, { color, hidden: true });
  for (const s of [-1, 1]) { // ailes et moteurs
    m.box(x - 2.5, yc - 0.9, z + s * r * 0.6, x + 2.5, yc - 0.6, z + s * 12.5, "paint", "metal", true, { color });
    m.deco({ type: "cyl", look: "metalSheet", color: "9aa1a8", x: x + 1.5, y: yc - 1.6, z: z + s * 6, r: 0.75, len: 3.4, axis: "x", seg: 14 });
    m.box(x - 0.2, yc - 2.3, z + s * 6 - 0.7, x + 3.2, yc - 0.9, z + s * 6 + 0.7, "paint", "metal", true, { hidden: true });
    m.box(x - hl - 0.5, yc + 0.6, z + s * 0.3, x - hl + 2.5, yc + 0.8, z + s * 4.5, "paint", "metal", true, { color }); // empennage
  }
  m.box(x - hl - 0.5, yc + r - 0.2, z - 0.15, x - hl + 3, yc + r + 3.5, z + 0.15, "paint", "metal", false, { color: stripe }); // dérive
  for (const dx of [-hl + 4, 2, hl - 4]) m.deco({ type: "cyl", look: "rubber", x: x + dx, y: 0.4, z, r: 0.4, len: 1.6, axis: "z", seg: 10 });
  m.steps(x - 1, z + r - 0.2, "z", 1, 0, yc - 0.6, 1.2, "metalSheet", "metal"); // escalier vers l'aile
  m.spots.push([x, yc - 0.6, z + 8], [x, yc - 0.6, z - 8]);
}

// =====================================================================
// AÉROPORT : piste, terminal à 2 étages, hangar ouvert, tour de contrôle, avions
// =====================================================================
function airport() {
  const m = new MapBuilder({ id: "airport", name: "Aéroport", desc: "Piste et avions sur le tarmac, terminal à étages, hangar, tour de contrôle.", half: 64, seed: 71,
    theme: { fog: "c8d4dc", fogNear: 70, fogFar: 280, sun: 2.7, sunElev: 50, sunAz: 120, outside: "hills", noPoles: true, groundTint: "b8b8b8" } });
  // piste (marquages au sol)
  m.deco({ look: "paint", color: "2c2e31", min: [-62, 0.006, -50], max: [62, 0.01, -36] });
  for (let x = -58; x < 58; x += 8) m.deco({ look: "paint", color: "f0f0f0", min: [x, 0.012, -43.3], max: [x + 4, 0.016, -42.7] });
  for (const z of [-49, -37]) m.deco({ look: "paint", color: "e8c83a", min: [-62, 0.012, z - 0.15], max: [62, 0.016, z + 0.15] });
  airplane(m, -22, -43, 26); airplane(m, 26, -10, 22, "f2f2f2", "c94f3d");
  // terminal (2 étages, grandes baies) + passerelle
  m.building({ x0: -52, z0: 24, x1: -14, z1: 44, floors: 2, fh: 4, look: "plaster", color: "d8dde2", floorLook: "tile", doors: [{ side: "s", at: 0.2 }, { side: "s", at: 0.5 }, { side: "s", at: 0.8 }, { side: "e", at: 0.5 }], furnish: "terminal" });
  // hall d'arrivée : comptoirs d'enregistrement, portique de sécurité avec file d'attente, tapis à bagages (animé côté client)
  for (let x = -42; x <= -24; x += 4.5) { m.box(x, 0.02, 41.3, x + 3.4, 1.05, 42.1, "paint", "wood", true, { color: "3a4a5a" }); m.deco({ look: "window", min: [x + 1.2, 1.05, 41.5], max: [x + 1.9, 1.45, 41.55] }); m.deco({ look: "paint", color: "c8302a", min: [x + 0.1, 0.7, 41.28], max: [x + 3.3, 0.85, 41.3] }); }
  m.sign(-40, 2.9, 43.6, -26, 3.5, 43.65, "ENREGISTREMENT", "3d7ec9");
  for (const x of [-33.75, -32.25]) m.box(x - 0.12, 0.02, 31.0, x + 0.12, 2.25, 31.6, "metalSheet", "metal", false, { color: "b8c0c8" });
  m.deco({ look: "metalSheet", color: "b8c0c8", min: [-33.87, 2.25, 31.0], max: [-32.13, 2.45, 31.6] }); m.deco({ look: "light", color: "4fd18b", min: [-33.2, 2.3, 30.95], max: [-32.8, 2.4, 31.0] });
  m.box(-31.9, 0.02, 30.0, -30.7, 1.0, 33.2, "metalSheet", "metal", true, { color: "6a7078" }); m.deco({ look: "rubber", min: [-31.85, 1.0, 29.4], max: [-30.75, 1.03, 33.8] }); m.deco({ look: "window", min: [-31.7, 1.0, 31.2], max: [-30.9, 1.5, 31.9] });
  m.sign(-36, 2.9, 24.35, -30, 3.5, 24.4, "CONTRÔLE DE SÉCURITÉ", "c8302a");
  for (const [x0, x1, z] of [[-37.6, -33.8, 26.4], [-37.4, -33.8, 28.2]]) { m.deco({ look: "paint", color: "c8302a", min: [x0, 0.88, z - 0.02], max: [x1, 0.94, z + 0.02] }); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 2) m.deco({ type: "cyl", look: "metalSheet", color: "c8ccd0", x, z, r: 0.04, y0: 0, y1: 0.98, seg: 6 }); }
  m.box(-24.5, 0.02, 30.0, -18.5, 0.55, 33.0, "metalSheet", "metal", true, { color: "8a9298" }); m.deco({ look: "rubber", min: [-24.3, 0.55, 30.2], max: [-18.7, 0.58, 32.8] });
  m.sign(-25, 2.9, 43.6, -18, 3.5, 43.65, "BAGAGES", "e8c83a"); m.deco({ type: "carousel", x: -21.5, z: 31.5, w: 6, d: 3, y: 0.58 });
  for (let x = -50; x < -16; x += 3.4) m.deco({ look: "glass", min: [x, 1, 23.9], max: [x + 2.6, 3.4, 24.02] });
  m.sign(-40, 8.4, 23.6, -26, 9.6, 23.7, "TERMINAL 2", "3d7ec9");
  m.box(-14, 4.0, 30, 6, 4.25, 32.5, "metalSheet", "metal", true, { color: "9aa1a8" }); // passerelle
  m.box(-14, 4.25, 30, 6, 5.2, 30.15, "metalSheet", "metal", true); m.box(-14, 4.25, 32.35, 6, 5.2, 32.5, "metalSheet", "metal", true);
  for (const x of [-6, 2]) m.box(x - 0.2, 0, 31, x + 0.2, 4.0, 31.5, "metalSheet", "metal");
  m.ladder(6, 31.25, 1, 0, 0, 4.25);
  // hangar : grand volume ouvert côté piste, mezzanine avec escalier
  const HX0 = 22, HX1 = 54, HZ0 = 14, HZ1 = 44, HH = 10;
  m.occupy(HX0, HZ0, HX1, HZ1);
  m.wallX(HX0, HX1, HZ1 - 0.2, 0.4, 0, HH, [{ a: 36, b: 40, yb: 0, yt: 3 }], "metalSheet", "metal", "7d868f");
  m.wallZ(HZ0, HZ1 - 0.4, HX0 + 0.2, 0.4, 0, HH, [{ a: 26, b: 30, yb: 0, yt: 3 }], "metalSheet", "metal", "7d868f");
  m.wallZ(HZ0, HZ1 - 0.4, HX1 - 0.2, 0.4, 0, HH, [], "metalSheet", "metal", "7d868f");
  m.wallX(HX0, HX1, HZ0 + 0.2, 0.4, 7, HH, [], "metalSheet", "metal", "7d868f"); // grande porte ouverte (linteau)
  m.box(HX0, HH - 0.3, HZ0, HX1, HH, HZ1, "metalSheet", "metal", true, { color: "5f676f" });
  m.box(HX0 + 0.4, 3.8, HZ1 - 6, HX1 - 0.4, 4.0, HZ1 - 0.4, "metalSheet", "metal", true, { color: "c8a83a" });
  m.steps(HX0 + 1, HZ1 - 7.4, "x", 1, 0, 3.8, 1.3, "metalSheet", "metal");
  m.sign(30, 7.6, 13.9, 46, 8.8, 14.0, "HANGAR 4", "e07b39");
  for (const [x, z] of [[30, 26], [44, 30], [38, 20]]) { m.crate(x, z); m.crate(x + 1.1, z); m.crate(x + 0.55, z, 1); }
  m.spots.push([38, 4, HZ1 - 3], [48, 0, 22], [28, 0, 36]);
  // tour de contrôle
  const TX = -50, TZ = -10;
  m.occupy(TX - 4, TZ - 4, TX + 4, TZ + 4);
  m.cylBox(TX, TZ, 2.2, 0, 14, "concrete");
  m.deco({ type: "cyl", look: "paint", color: "d8d4cc", x: TX, z: TZ, r: 2.2, y0: 0, y1: 14, seg: 20 });
  m.cylBox(TX, TZ, 4, 14, 14.3, "concrete", true);
  m.deco({ type: "cyl", look: "glass", x: TX, z: TZ, r: 3.9, y0: 14.3, y1: 16.6, seg: 16 });
  m.deco({ type: "cyl", look: "paint", color: "3a3d40", x: TX, z: TZ, r: 4.2, y0: 16.6, y1: 17.1, seg: 16 });
  m.box(TX - 3.95, 14.3, TZ - 3.95, TX + 3.95, 15.3, TZ - 3.8, "metalSheet", "metal", true, { hidden: true });
  m.ladder(TX + 2.2, TZ, 1, 0, 0, 14.3); m.spots.push([TX + 1.5, 14.3, TZ + 1.5]);
  // véhicules de piste, chariots à bagages, cônes
  m.car(4, 10, "x", "e8c83a", "van"); m.car(-4, -26, "z", "f0f0f0", "pickup"); m.car(10, -26, "x", "c94f3d", "bus");
  for (const [x, z] of [[-30, 14], [-26, 14], [-22, 14], [14, 4]]) { m.occupy(x - 1, z - 0.7, x + 1, z + 0.7); m.box(x - 0.9, 0.3, z - 0.6, x + 0.9, 0.9, z + 0.6, "metalSheet", "metal", true, { color: "6a7078" }); m.box(x - 0.6, 0.9, z - 0.4, x + 0.6, 1.4, z + 0.4, "paint", "wood", true, { color: m.pick(["3a5a7a", "7a3a3a", "2a2a2a", "8a7a5a"]) }); }
  for (let i = 0; i < 14; i++) { const x = m.R(-55, 55), z = m.R(-33, -24); m.deco({ type: "cone", look: "paint", color: "ff7a1a", x, z, r: 0.18, y0: 0, y1: 0.55, seg: 8 }); }
  m.containers.push([0, 50, true, true, 0, "2f5f8a"], [0, 50, true, true, 1, "9c2f24"], [14, 54, false, true, 0, "2e6b45"]);
  for (const c of m.containers) { const l = c[2] ? 12.19 : 6.06, sx = c[3] ? l : 2.44, sz = c[3] ? 2.44 : l; m.occupy(c[0] - sx / 2, c[1] - sz / 2, c[0] + sx / 2, c[1] + sz / 2); }
  m.scatter({ crates: 10, barriers: 12, barrels: 8 });
  autoSpawns(m, 20); m.scatterPoints(30, m.spots, 1); m.save();
}

// =====================================================================
// PARKING DE NUIT : parking à deux niveaux, rangées de voitures, lampadaires, cabine
// =====================================================================
function nightParking() {
  const m = new MapBuilder({ id: "nightparking", name: "Parking de nuit", desc: "Parking éclairé par les lampadaires, étage couvert, voitures pour se cacher.", half: 50, seed: 88,
    theme: { fog: "0e1420", fogNear: 22, fogFar: 115, skyColor: "0a0f1c", sun: 1.0, sunElev: 38, sunAz: 210, sunColor: "9fb4ff", hemi: 0.95, hemiSky: "5a6a98", hemiGround: "2a2a30", envIntensity: 0.25, turbidity: 1, rayleigh: 0.2, outside: "city", noPoles: true, groundTint: "a0a4ac" } });
  // marquages et rangées de voitures
  for (const z of [-36, -24, -12, 12, 24, 36]) for (let x = -44; x <= 44; x += 2.8) {
    if (Math.abs(x) < 6 && Math.abs(z) < 30) continue;
    m.deco({ look: "paint", color: "c8c8c0", min: [x - 0.05, 0.008, z - 2.5], max: [x + 0.05, 0.012, z + 2.5] });
    if (m.rnd() < 0.5 && m.free(x + 0.1, z - 2.3, x + 2.7, z + 2.3, 0.1)) m.car(x + 1.4, z, "z", m.pick(["b03030", "2f5f8a", "d8d4c8", "3a3d40", "e0b23a", "2e6b45", "6d2a6b", "1a1a1a"]), m.rnd() < 0.15 ? "van" : m.rnd() < 0.2 ? "pickup" : "sedan");
  }
  // parking couvert à étage (dalle à 3,4 m sur piliers, escaliers aux deux bouts, toit accessible par échelle)
  const X0 = -18, X1 = 18, Z0 = -6, Z1 = 6, Y = 3.4;
  m.occupy(X0, Z0, X1, Z1);
  m.slab(X0, Z0, X1, Z1, Y, 0.3, [X0 + 0.5, Z0 + 0.5, X0 + 4.5, Z0 + 2.0], "concrete", "concrete");
  for (let x = X0 + 1; x < X1; x += 6) for (const z of [Z0 + 0.5, Z1 - 0.5]) m.box(x - 0.3, 0, z - 0.3, x + 0.3, Y - 0.3, z + 0.3, "concrete", "concrete");
  m.steps(X0 + 0.5, Z0 + 0.5, "x", 1, 0, Y, 1.5, "stairs");
  m.box(X0, Y, Z0, X1, Y + 1, Z0 + 0.25, "concrete", "concrete", true); m.box(X0, Y, Z1 - 0.25, X1, Y + 1, Z1, "concrete", "concrete", true);
  m.box(X1 - 0.25, Y, Z0, X1, Y + 1, Z1, "concrete", "concrete", true);
  for (const x of [-10, 0, 10]) { m.deco({ look: "light", color: "e8f4ff", min: [x - 0.8, Y - 0.32, -0.1], max: [x + 0.8, Y - 0.3, 0.1] }); m.deco({ look: "glowPool", color: "c8e0ff", min: [x - 3.5, 0.03, -3.5], max: [x + 3.5, 0.035, 3.5] }); }
  for (const x of [-12, 4]) m.car(x, 0, "x", m.pick(["2f5f8a", "b03030", "d8d4c8"]));
  for (const x of [-12, 6]) { m.box(x - 2, Y, -1, x + 2, Y + 1.1, 1, "carPaint", "metal", true, { color: m.pick(["3a3d40", "e0b23a", "2e6b45"]) }); m.box(x - 1, Y + 1.1, -0.9, x + 1.2, Y + 1.6, 0.9, "carPaint", "metal", true, { color: "2a2d31" }); } // voitures à l'étage
  m.spots.push([0, Y, 3], [12, Y, -3], [-8, 0, 3]);
  // lampadaires (halos lumineux au sol)
  for (const z of [-30, -18, 18, 30]) for (const x of [-36, -18, 0, 18, 36]) if (m.free(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0.2)) { m.occupy(x - 0.3, z - 0.3, x + 0.3, z + 0.3); lamp(m, x, z, 7); }
  // cabine du gardien, barrière, bornes de paiement, conteneurs-poubelles
  m.building({ x0: 36, z0: -4, x1: 42, z1: 4, floors: 1, fh: 3, look: "plaster", color: "c8c4b8", doors: [{ side: "w", at: 0.5 }], roofAccess: false, furnish: "office" });
  m.deco({ look: "light", color: "ffe08a", min: [35.9, 1.2, -2.5], max: [35.95, 2.2, -0.5] });
  m.box(30, 0, -0.1, 35.5, 1.0, 0.1, "hazard", "metal", false, { pass: true });
  for (const [x, z] of [[-46, -46], [46, -46], [-46, 46], [46, 46]]) { m.occupy(x - 1.2, z - 1, x + 1.2, z + 1); m.box(x - 1.1, 0, z - 0.8, x + 1.1, 1.4, z + 0.8, "paint", "metal", true, { color: "2e6b45" }); }
  m.sign(-8, 5.0, -6.3, 8, 6.0, -6.2, "PARKING P2", "46b6ff");
  m.scatter({ crates: 6, barriers: 14, barrels: 6 });
  autoSpawns(m, 18); m.scatterPoints(30, m.spots, 1); m.save();
}

// =====================================================================
// GUERRE : no man's land boueux, tranchées de sacs de sable, bunkers, ruines, carcasses de chars. Brouillard et pluie.
// =====================================================================
function war() {
  const m = new MapBuilder({ id: "war", name: "Guerre", desc: "No man's land sous la pluie et le brouillard : tranchées, bunkers, ruines et chars détruits.", half: 58, seed: 1916,
    theme: { fog: "7a8084", fogNear: 10, fogFar: 78, skyColor: "7a8084", sun: 1.0, sunElev: 40, sunAz: 200, sunColor: "c8ccd0", hemi: 0.9, hemiSky: "9aa4ac", hemiGround: "3a342c", envIntensity: 0.35, rain: "heavy", ground: "mud", groundTint: "e8d8c0", outside: "hills", noPoles: true, groundMat: "dirt" } });
  const sand = (x0, z0, x1, z1, h = 1.1) => m.box(x0, 0, z0, x1, h, z1, "paint", "concrete", true, { color: "a8946a" });
  // deux lignes de tranchées (sacs de sable en zigzag) face à face
  for (const side of [-1, 1]) {
    const z = side * 34;
    for (let x = -50; x < 50; x += 10) { const zz = z + (Math.floor((x + 50) / 10) % 2 ? 2.5 : -2.5) * side; m.occupy(x, zz - 1, x + 8, zz + 1); sand(x, zz - 0.4, x + 8, zz + 0.4); if (m.rnd() < 0.5) sand(x + 8, Math.min(zz, z - 2.5 * side) - 0.4, x + 8.8, Math.max(zz, z + 2.5 * side) + 0.4); }
    // bunker en béton (entrée côté arrière, meurtrière vers l'avant)
    for (const bx of [-30, 0, 30]) {
      const bz = side * 46;
      m.building({ x0: bx - 5, z0: bz - 3.5, x1: bx + 5, z1: bz + 3.5, floors: 1, fh: 2.6, look: "concrete", color: "8a8a80", t: 0.6, windows: false, doors: [{ side: side > 0 ? "n" : "s", at: 0.5, h: 2.1 }], roofAccess: true });
      m.box(bx - 3, 1.5, side > 0 ? bz - 3.6 : bz + 3.0, bx + 3, 1.9, side > 0 ? bz - 3.0 : bz + 3.6, "paint", "concrete", false, { hidden: true, pass: true });
    }
  }
  // cratères (décor) et barbelés (on voit et on tire à travers)
  for (let i = 0; i < 26; i++) { const x = m.R(-52, 52), z = m.R(-26, 26), r = m.R(1.5, 3.5); m.deco({ type: "cyl", look: "mud", color: "3a3026", x, z, r, y0: 0.01, y1: 0.03, seg: 14 }); }
  for (let i = 0; i < 12; i++) { const x = m.R(-50, 44), z = m.R(-24, 24); if (!m.free(x, z - 0.3, x + 6, z + 0.3, 0.5)) continue; m.box(x, 0, z - 0.25, x + 6, 1.0, z + 0.25, "fence", "metal", false, { pass: true }); }
  // carcasses de chars (caisse + tourelle + canon) et hérissons tchèques
  for (const [x, z, rot] of [[-18, -6, 0], [22, 8, 1], [-40, 14, 1]]) {
    const ax = rot ? "z" : "x", L = 7, W = 3.4; m.occupy(x - 4, z - 4, x + 4, z + 4);
    if (ax === "x") { m.box(x - L / 2, 0.3, z - W / 2, x + L / 2, 1.9, z + W / 2, "paint", "metal", true, { color: "4a4f3a" }); m.box(x - 1.4, 1.9, z - 1.3, x + 1.6, 2.8, z + 1.3, "paint", "metal", true, { color: "3e4332" }); m.deco({ type: "cyl", look: "paint", color: "2f3326", x: x + 3.6, y: 2.4, z, r: 0.14, len: 4, axis: "x", seg: 8 }); }
    else { m.box(x - W / 2, 0.3, z - L / 2, x + W / 2, 1.9, z + L / 2, "paint", "metal", true, { color: "4a4f3a" }); m.box(x - 1.3, 1.9, z - 1.4, x + 1.3, 2.8, z + 1.6, "paint", "metal", true, { color: "3e4332" }); m.deco({ type: "cyl", look: "paint", color: "2f3326", x, y: 2.4, z: z + 3.6, r: 0.14, len: 4, axis: "z", seg: 8 }); }
    m.deco({ type: "sphere", look: "rock", color: "2a2520", x, y: 0.2, z, r: 2.6, sy: 0.12 });
  }
  for (let i = 0; i < 16; i++) { const x = m.R(-50, 50), z = m.R(-22, 22); if (!m.free(x - 0.7, z - 0.7, x + 0.7, z + 0.7, 0.5)) continue; m.occupy(x - 0.7, z - 0.7, x + 0.7, z + 0.7); m.box(x - 0.7, 0, z - 0.1, x + 0.7, 1.1, z + 0.1, "metalSheet", "metal", true, { color: "3a3d40" }); m.box(x - 0.1, 0, z - 0.7, x + 0.1, 1.1, z + 0.7, "metalSheet", "metal", true, { color: "3a3d40" }); }
  // village en ruines au centre
  ruin(m, -12, -18, -2, -10, { floors: 2, rubble: 5 }); ruin(m, 6, 10, 16, 18, { floors: 2, look: "plaster", color: "a8a090", rubble: 5 }); ruin(m, 30, -20, 40, -12, { floors: 1, rubble: 3, roof: true });
  m.scatter({ crates: 10, barriers: 0, barrels: 6 });
  autoSpawns(m, 20); m.scatterPoints(34, m.spots, 1); m.save();
}

// =====================================================================
// POST-APO : ville morte, immeubles éventrés, voitures brûlées, bus renversé, barricades de tôle, bidons toxiques
// =====================================================================
function postApo() {
  const m = new MapBuilder({ id: "postapo", name: "Post-apo", desc: "Ville abandonnée sous un ciel orange : ruines, épaves, barricades et bidons toxiques.", half: 58, seed: 2077,
    theme: { fog: "b08a5a", fogNear: 28, fogFar: 165, sun: 2.1, sunElev: 22, sunAz: 250, sunColor: "ffcc99", turbidity: 14, rayleigh: 3, hemi: 0.7, hemiSky: "e0b080", hemiGround: "4a3a2a", ground: "dirt", groundTint: "b8b8b0", outside: "city", noPoles: true, groundMat: "dirt" } });
  // route défoncée en croix
  m.deco({ look: "paint", color: "3a3a38", min: [-58, 0.006, -5], max: [58, 0.01, 5] }); m.deco({ look: "paint", color: "3a3a38", min: [-5, 0.006, -58], max: [5, 0.01, 58] });
  // immeubles éventrés (accessibles, toits plats)
  for (const [x0, z0, x1, z1, f, look, color] of [[-46, -46, -30, -32, 3, "brick", null], [-24, -46, -12, -34, 2, "plaster", "b8a890"], [14, -46, 30, -30, 4, "plaster", "a8a8a0"], [36, -44, 48, -32, 2, "brick", null],
    [-46, 14, -32, 28, 2, "plaster", "b0a080"], [-24, 30, -10, 46, 3, "brick", null], [14, 16, 26, 28, 2, "brick", null], [32, 30, 48, 46, 3, "plaster", "a09888"]])
    ruin(m, x0, z0, x1, z1, { floors: f, look, color, roof: true, doors: [{ side: z0 < 0 ? "n" : "s", at: 0.5 }, { side: x0 < 0 ? "e" : "w", at: 0.5 }], furnish: m.rnd() < 0.5 ? "home" : undefined, rubble: 3 });
  // tas de gravats, voitures brûlées, bus couché, barricades
  for (let i = 0; i < 14; i++) { const x = m.R(-50, 50), z = m.R(-50, 50); m.rock(x, z, m.R(1.5, 3.2), m.R(0.6, 1.4), m.R(1.5, 3)); }
  for (const [x, z, ax] of [[-14, -2, "x"], [12, 3, "x"], [2, -18, "z"], [-2, 20, "z"], [24, -2, "x"], [-30, 2, "x"]]) m.car(x, z, ax, m.pick(["2a2622", "3a2a20", "4a3a30"]), "sedan");
  m.car(-38, -14, "x", "8a6a2a", "bus");
  for (const [x0, z0, x1, z1] of [[-8, 8, -6, 14], [6, -14, 8, -8], [18, 8, 24, 10], [-24, -10, -18, -8]]) { m.occupy(x0, z0, x1, z1); m.box(x0, 0, z0, x1, 2.2, z1, "metalSheet", "metal", true, { color: m.pick(["7a5a3a", "6a6a60", "8a4a2a"]) }); }
  m.containers.push([40, 4, true, false, 0, "6d5a3a"], [40, 4, true, false, 1, "7a3a2a"], [-44, 40, false, true, 0, "5a5a50"]);
  for (const c of m.containers) { const l = c[2] ? 12.19 : 6.06, sx = c[3] ? l : 2.44, sz = c[3] ? 2.44 : l; m.occupy(c[0] - sx / 2, c[1] - sz / 2, c[0] + sx / 2, c[1] + sz / 2); }
  // flaques toxiques (décor lumineux vert)
  for (let i = 0; i < 8; i++) { const x = m.R(-50, 50), z = m.R(-50, 50), r = m.R(1, 2.2); m.deco({ type: "cyl", look: "neonSign", color: "5aff3a", x, z, r, y0: 0.01, y1: 0.025, seg: 12 }); }
  m.scatter({ crates: 10, barriers: 8, barrels: 18 });
  autoSpawns(m, 20); m.scatterPoints(34, m.spots, 1); m.save();
}

// =====================================================================
// CIMETIÈRE : allées de tombes, mausolées, chapelle, arbres morts, grille en fer, crépuscule
// =====================================================================
function cemetery() {
  const m = new MapBuilder({ id: "cemetery", name: "Cimetière", desc: "Au crépuscule : rangées de tombes, mausolées, chapelle et arbres morts.", half: 50, seed: 1313,
    theme: { fog: "5a4c66", fogNear: 16, fogFar: 100, skyColor: "5a4c66", sun: 1.7, sunElev: 16, sunAz: 260, sunColor: "ffa070", turbidity: 10, rayleigh: 2.5, hemi: 1.0, hemiSky: "9a8ab0", hemiGround: "2a2a22", envIntensity: 0.3, ground: "grass", groundTint: "e8f0d8", outside: "trees", noPoles: true, groundMat: "grass" } });
  // allées en gravier
  m.deco({ look: "paint", color: "8a8478", min: [-50, 0.006, -1.5], max: [50, 0.01, 1.5] }); m.deco({ look: "paint", color: "8a8478", min: [-1.5, 0.006, -50], max: [1.5, 0.01, 50] });
  // chapelle au centre-nord (porte côté allée), clocher décoratif
  m.building({ x0: -7, z0: 30, x1: 7, z1: 44, floors: 1, fh: 6, look: "rock", color: "b0aca0", doors: [{ side: "s", at: 0.5, w: 2, h: 3 }], roofAccess: false, pitched: true, roofLook: "roof", roofColor: "3a3a44", windows: true });
  m.deco({ look: "rock", color: "a8a498", min: [-1.5, 6, 41], max: [1.5, 12, 44] }); m.deco({ type: "cone", look: "roof", color: "3a3a44", x: 0, z: 42.5, r: 2.3, y0: 12, y1: 15, seg: 4 });
  m.sign(-2.5, 4.0, 29.6, 2.5, 4.8, 29.7, "REQUIESCAT", "b89a3d");
  // mausolées (petits bâtiments en pierre, on peut entrer)
  for (const [x, z, side] of [[-34, 30, "s"], [26, 34, "s"], [-36, -32, "n"], [30, -30, "n"]]) m.building({ x0: x - 3.5, z0: z - 3, x1: x + 3.5, z1: z + 3, floors: 1, fh: 3.2, look: "rock", color: "9a968c", windows: false, doors: [{ side, at: 0.5 }], roofAccess: true });
  // rangées de tombes (stèles basses : on se cache derrière, on peut monter dessus)
  for (let z = -42; z <= 24; z += 4) for (let x = -44; x <= 44; x += 3) {
    if (Math.abs(x) < 4 || Math.abs(z) < 4 || m.rnd() < 0.2 || !m.free(x - 0.5, z - 0.9, x + 0.5, z + 0.9, 0.2)) continue;
    const kind = m.rnd();
    if (kind < 0.55) { m.box(x - 0.45, 0, z - 0.1, x + 0.45, 0.85 + m.rnd() * 0.4, z + 0.1, "rock", "concrete", true, { color: m.pick(["8a8680", "a09c94", "6a6660"]) }); m.deco({ look: "dirt", color: "5a4a38", min: [x - 0.4, 0.01, z + 0.15], max: [x + 0.4, 0.12, z + 1.9] }); }
    else if (kind < 0.8) { m.box(x - 0.08, 0, z - 0.08, x + 0.08, 1.3, z + 0.08, "woodDark", "wood", true); m.deco({ look: "woodDark", min: [x - 0.4, 0.85, z - 0.07], max: [x + 0.4, 1.0, z + 0.07] }); }
    else { m.box(x - 0.5, 0, z - 0.9, x + 0.5, 0.5, z + 0.9, "rock", "concrete", true, { color: "7a766e" }); m.box(x - 0.35, 0.5, z - 0.9, x + 0.35, 1.4, z - 0.75, "rock", "concrete", true, { color: "8a8680" }); }
    m.occupy(x - 0.5, z - 0.9, x + 0.5, z + 1.9);
  }
  // arbres morts, buissons, lanternes
  for (let i = 0; i < 18; i++) {
    const x = m.R(-46, 46), z = m.R(-46, 46); if (!m.free(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 0.6)) continue;
    m.occupy(x - 0.5, z - 0.5, x + 0.5, z + 0.5); const h = m.R(4, 7);
    m.box(x - 0.25, 0, z - 0.25, x + 0.25, h * 0.7, z + 0.25, "bark", "wood", false, { hidden: true });
    m.deco({ type: "cyl", look: "bark", color: "3a3028", x, z, r: 0.3, r2: 0.12, y0: 0, y1: h, seg: 6 });
    for (let k = 0; k < 3; k++) { const a = m.rnd() * 6.28; m.deco({ type: "cyl", look: "bark", color: "3a3028", x: x + Math.cos(a) * 0.9, z: z + Math.sin(a) * 0.9, r: 0.07, y0: h * 0.55, y1: h * 0.95, seg: 5 }); }
  }
  for (const [x, z] of [[-3, -20], [3, -20], [-3, 10], [3, 10], [-20, 3], [20, 3], [-20, -3], [20, -3]]) { m.occupy(x - 0.2, z - 0.2, x + 0.2, z + 0.2); lamp(m, x, z, 2.6, "ffb060"); }
  // grille en fer (on voit et on tire à travers) avec portail ouvert au sud
  m.box(-49, 0, -49.2, -3, 2.2, -49, "fence", "metal", false, { pass: true }); m.box(3, 0, -49.2, 49, 2.2, -49, "fence", "metal", false, { pass: true });
  m.scatter({ crates: 6, barriers: 0, barrels: 4 });
  autoSpawns(m, 18); m.scatterPoints(30, m.spots, 1); m.save();
}

// =====================================================================
//  Cheval (décor) : corps, cou, tête, pattes, crinière, queue ; une boîte de collision invisible
// =====================================================================
function horse(m, x, z, rot = 0, color = "6b4426", pen = null) {
  m.deco({ type: "horse", x: r2(x), z: r2(z), rot, color, pen }); // modèle détaillé et animé côté client (il se promène dans l'enclos : pas de collision)
}
/** Clôture en bois (basse : on l'enjambe), le long de x ou z. */
function fence(m, x0, z0, x1, z1) {
  const ax = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = ax ? x1 - x0 : z1 - z0;
  m.box(Math.min(x0, x1) - (ax ? 0 : 0.05), 0, Math.min(z0, z1) - (ax ? 0.05 : 0), Math.max(x0, x1) + (ax ? 0 : 0.05), 1.1, Math.max(z0, z1) + (ax ? 0.05 : 0), "wood", "wood", true, { hidden: true });
  for (const y of [0.45, 0.9]) m.deco({ look: "wood", color: "8a6a48", min: ax ? [Math.min(x0, x1), y, z0 - 0.04] : [x0 - 0.04, y, Math.min(z0, z1)], max: ax ? [Math.max(x0, x1), y + 0.12, z0 + 0.04] : [x0 + 0.04, y + 0.12, Math.max(z0, z1)] });
  for (let k = 0; k <= Math.abs(L); k += 2.5) { const px = ax ? Math.min(x0, x1) + k : x0, pz = ax ? z0 : Math.min(z0, z1) + k; m.deco({ look: "woodDark", min: [px - 0.07, 0, pz - 0.07], max: [px + 0.07, 1.2, pz + 0.07] }); }
}

// =====================================================================
// FERME : grange avec grenier à foin, maison, silo, champs, enclos avec chevaux, tracteur
// =====================================================================
function farm() {
  const m = new MapBuilder({ id: "farm", name: "Ferme", desc: "Grange et grenier à foin, silo, champs de maïs, enclos avec des chevaux, tracteurs.", half: 56, seed: 404,
    theme: { fog: "c8d8e0", fogNear: 70, fogFar: 260, sun: 2.6, sunElev: 45, sunAz: 140, outside: "hills", noPoles: true, ground: "grass", groundTint: "e8f0d0", groundMat: "grass" } });
  // grange : rez-de-chaussée ouvert (grandes portes), grenier à foin accessible par escalier, toit à deux pans
  m.building({ x0: -40, z0: -20, x1: -18, z1: -4, floors: 2, fh: 4, look: "wood", color: "a8302a", t: 0.3, doors: [{ side: "e", at: 0.5, w: 4, h: 3.6 }, { side: "w", at: 0.5, w: 2.4, h: 3 }], roofAccess: false, pitched: true, roofLook: "roof", roofColor: "5a5a60", floorLook: "woodDark", windows: false });
  for (const [x, z] of [[-36, -16], [-35, -15], [-24, -8], [-23, -7]]) { m.box(x - 0.8, 4, z - 0.6, x + 0.8, 5.2, z + 0.6, "hay", "wood", true); }
  for (const [x, z] of [[-30, -16], [-29, -9]]) { m.box(x - 0.8, 0.02, z - 0.6, x + 0.8, 1.2, z + 0.6, "hay", "wood", true); }
  m.spots.push([-30, 4, -12], [-22, 0.02, -12]);
  // maison de la ferme (meublée) et silo (échelle jusqu'au sommet)
  m.building({ x0: 18, z0: -44, x1: 32, z1: -32, floors: 2, fh: 3.2, look: "plaster", color: "e8dcc0", doors: [{ side: "n", at: 0.5 }, { side: "w", at: 0.5 }], roofAccess: false, pitched: true, roofLook: "roof", roofColor: "8a3a2a", furnish: "home" });
  m.occupy(-12, -30, -4, -22); m.cylBox(-8, -26, 3, 0, 14, "metal");
  m.deco({ type: "cyl", look: "metalSheet", color: "c8ccd0", x: -8, z: -26, r: 3, y0: 0, y1: 14, seg: 20 }); m.deco({ type: "sphere", look: "metalSheet", color: "a8acb0", x: -8, y: 14, z: -26, r: 3, sy: 0.08 });
  m.cylBox(-8, -26, 2.85, 14, 14.2, "metal", true); m.ladder(-8, -23, 0, 1, 0, 14.2); m.spots.push([-8, 14.2, -26]);
  // enclos avec chevaux
  const PX0 = 4, PX1 = 34, PZ0 = 6, PZ1 = 30;
  m.occupy(PX0, PZ0, PX1, PZ1);
  fence(m, PX0, PZ0, PX1, PZ0); fence(m, PX0, PZ1, PX1, PZ1); fence(m, PX0, PZ0, PX0, PZ0 + 9); fence(m, PX0, PZ0 + 13, PX0, PZ1); fence(m, PX1, PZ0, PX1, PZ1);
  const colors = ["6b4426", "1e1a18", "c8a070", "8a5a32", "e8e4dc", "5a3a22"];
  [[10, 12, 0.4], [18, 20, 2.1], [26, 11, -0.8], [14, 16, 3.6], [29, 24, 1.2], [22, 15, -2.4]].forEach(([x, z, r], i) => horse(m, x, z, r, colors[i], [PX0 + 1.6, PZ0 + 1.6, PX1 - 1.6, PZ1 - 7]));
  m.box(PX1 - 6, 0, PZ1 - 3, PX1 - 1, 0.6, PZ1 - 1.6, "woodDark", "wood", true); m.deco({ look: "water", min: [PX1 - 5.9, 0.5, PZ1 - 2.9], max: [PX1 - 1.1, 0.56, PZ1 - 1.7] }); // abreuvoir
  // écurie (petit bâtiment ouvert) dans l'enclos
  m.building({ x0: 6, z0: 24, x1: 14, z1: 29.5, floors: 1, fh: 3, look: "wood", color: "8a5a32", doors: [{ side: "s", at: 0.5, w: 3 }], roofAccess: true, windows: false });
  // champs de maïs (rangées : on s'y cache, on voit à travers en hauteur)
  for (let x = -48; x < -14; x += 1.6) for (const [z0, z1] of [[10, 26], [30, 48]]) m.deco({ look: "leaves", color: "7a9a3a", min: [x, 0, z0], max: [x + 0.5, 1.9 + Math.sin(x) * 0.2, z1] });
  for (const [z0, z1] of [[10, 26], [30, 48]]) for (let k = 0; k < 6; k++) m.spots.push([-46 + k * 6, 0, (z0 + z1) / 2]);
  m.occupy(-48, 10, -14, 26); m.occupy(-48, 30, -14, 48);
  // tracteurs, bottes de foin rondes, puits, éolienne
  for (const [x, z, ax] of [[0, -10, "x"], [40, -10, "z"]]) { m.occupy(x - 2.5, z - 2.5, x + 2.5, z + 2.5); const X = ax === "x"; m.box(x - (X ? 1.8 : 0.8), 0.5, z - (X ? 0.8 : 1.8), x + (X ? 1.8 : 0.8), 1.6, z + (X ? 0.8 : 1.8), "paint", "metal", true, { color: "2e8a3a" }); m.box(x - (X ? 1.6 : 0.7), 1.6, z - (X ? 0.7 : 1.6), x + (X ? 0 : 0.7), 2.7, z + (X ? 0.7 : 0), "glass", "metal", true); for (const [dx, dz, r] of [[1.2, 0.9, 0.5], [1.2, -0.9, 0.5], [-1.1, 0.95, 0.85], [-1.1, -0.95, 0.85]]) m.deco({ type: "cyl", look: "rubber", x: x + (X ? dx : dz), y: r, z: z + (X ? dz : dx), r, len: 0.4, axis: X ? "z" : "x", seg: 12 }); }
  for (const [x, z] of [[44, 20], [46, 26], [42, 30], [-10, 6], [-4, 40]]) { m.occupy(x - 0.9, z - 0.9, x + 0.9, z + 0.9); m.box(x - 0.8, 0, z - 0.6, x + 0.8, 1.4, z + 0.6, "hay", "wood", true, { hidden: true }); m.deco({ type: "cyl", look: "hay", x, y: 0.7, z, r: 0.7, len: 1.2, axis: "z", seg: 14 }); }
  m.occupy(38, -32, 44, -26); m.box(39, 0, -31, 43, 8, -27, "metalSheet", "metal", false, { hidden: true, pass: true }); for (const [dx, dz] of [[0, 0], [4, 0], [0, 4], [4, 4]]) m.deco({ look: "metalSheet", color: "8a8a8a", min: [39 + dx - 0.08, 0, -31 + dz - 0.08], max: [39 + dx + 0.08, 9, -31 + dz + 0.08] });
  m.deco({ type: "cyl", look: "metalSheet", color: "c8ccd0", x: 41, z: -29, r: 1.9, y0: 9, y1: 12, seg: 14 }); m.box(39, 9, -31, 43, 9.1, -27, "metalSheet", "metal", true, { hidden: true }); m.ladder(39, -29, -1, 0, 0, 9.1);
  m.scatter({ crates: 10, barriers: 0, barrels: 6 });
  autoSpawns(m, 20); m.scatterPoints(30, m.spots, 1); m.save();
}

// =====================================================================
// PORT : quais, grues, piles de conteneurs, cargo amarré (on monte à bord), entrepôts
// =====================================================================
function harbor() {
  const m = new MapBuilder({ id: "harbor", name: "Port", desc: "Quais et grues, piles de conteneurs, cargo amarré où l'on peut monter, entrepôts.", half: 60, seed: 900,
    theme: { fog: "a8b8c4", fogNear: 50, fogFar: 220, sun: 2.4, sunElev: 35, sunAz: 110, outside: "warehouses", noPoles: true, groundTint: "c8c8c8" } });
  // bassin (eau) au nord, quai bordé de bollards
  m.deco({ look: "water", color: "2a5a6e", min: [-60, 0.02, 30], max: [60, 0.05, 60] });
  for (let x = -56; x <= 56; x += 6) { m.box(x - 0.25, 0, 29.4, x + 0.25, 0.6, 29.9, "paint", "metal", true, { color: "2a2d31" }); }
  m.box(-60, 0, 29.9, 60, 0.3, 30.1, "hazard", "concrete", true);
  // cargo : coque (boîtes), pont à 4 m, château arrière à étages, passerelle depuis le quai
  const SX0 = -34, SX1 = 30, SZ0 = 36, SZ1 = 50, D = 4;
  m.box(SX0, 0, SZ0, SX1, D, SZ0 + 0.4, "paint", "metal", false, { color: "8a2a22" }); m.box(SX0, 0, SZ1 - 0.4, SX1, D, SZ1, "paint", "metal", false, { color: "8a2a22" });
  m.box(SX0, 0, SZ0, SX0 + 0.4, D, SZ1, "paint", "metal", false, { color: "8a2a22" }); m.box(SX1 - 0.4, 0, SZ0, SX1, D, SZ1, "paint", "metal", false, { color: "8a2a22" });
  m.box(SX0, D - 0.3, SZ0, SX1, D, SZ1, "metalSheet", "metal", true, { color: "6a7a5a" });
  for (const x of [SX0 + 0.5, SX1 - 0.9]) m.box(x, D, SZ0, x + 0.4, D + 1, SZ1, "paint", "metal", true, { color: "e8e8e0" });
  m.box(SX0, D, SZ0, SX1, D + 1, SZ0 + 0.3, "paint", "metal", true, { color: "e8e8e0" }); m.box(SX0, D, SZ1 - 0.3, SX1, D + 1, SZ1, "paint", "metal", true, { color: "e8e8e0" });
  m.building({ x0: SX0 + 1, z0: SZ0 + 1, x1: SX0 + 11, z1: SZ1 - 1, floors: 3, fh: 3, look: "paint", color: "e8e8e0", baseY: D, doors: [{ side: "e", at: 0.5 }], furnish: "office" });
  m.boxes.filter(b => b.min[0] >= SX0 + 1 - 0.01 && b.max[0] <= SX0 + 11 + 0.01 && b.min[2] >= SZ0 + 1 - 0.01 && b.max[2] <= SZ1 - 1 + 0.01).forEach(b => { b.min[1] += D; b.max[1] += D; });
  m.decor.filter(d => d.min && d.min[0] >= SX0 + 1 - 0.01 && d.max[0] <= SX0 + 11 + 0.01 && d.min[2] >= SZ0 + 1 - 0.01 && d.max[2] <= SZ1 - 1 + 0.01).forEach(d => { d.min[1] += D; d.max[1] += D; });
  m.ladders.forEach(L => { if (L.x >= SX0 && L.x <= SX0 + 12 && L.z >= SZ0) { L.y0 += D; L.y1 += D; } });
  m.spots = m.spots.map(p => (p[0] >= SX0 + 1 && p[0] <= SX0 + 11 && p[2] >= SZ0 + 1 && p[2] <= SZ1 - 1 ? [p[0], p[1] + D, p[2]] : p));
  m.steps(4, 31, "z", 1, 0, D, 1.6, "metalSheet", "metal"); // passerelle quai → pont
  for (const [x, lv, col] of [[0, 0, "2f5f8a"], [0, 1, "c94f3d"], [16, 0, "2e6b45"]]) m.box(x - 6.1, D + lv * 2.59, 43 - 1.22, x + 6.1, D + (lv + 1) * 2.59, 43 + 1.22, "metalSheet", "metal", true, { color: col }); // conteneurs sur le pont
  m.spots.push([-10, D, 43], [20, D, 39], [10, D + 2.6, 43]);
  // piles de conteneurs sur le quai, grues portiques
  for (const [x, z, lv] of [[-44, 10, 2], [-44, 13, 1], [-30, 10, 1], [-30, 18, 3], [28, 8, 2], [28, 11, 1], [44, 16, 2], [44, -6, 1], [12, -8, 2], [-14, -10, 1]]) for (let l = 0; l < lv; l++) m.containers.push([x, z, true, true, l, m.pick(["2f5f8a", "9c2f24", "2e6b45", "b5762a", "6d6f73"])]);
  for (const c of m.containers) { const l = c[2] ? 12.19 : 6.06, sx = c[3] ? l : 2.44, sz = c[3] ? 2.44 : l; m.occupy(c[0] - sx / 2, c[1] - sz / 2, c[0] + sx / 2, c[1] + sz / 2); }
  for (const x of [-16, 40]) { m.occupy(x - 6, 18, x + 6, 32); for (const [dx, dz] of [[-5, 19], [5, 19], [-5, 28], [5, 28]]) m.box(x + dx - 0.4, 0, dz - 0.4, x + dx + 0.4, 18, dz + 0.4, "paint", "metal", false, { color: "e0b23a" }); m.box(x - 6, 18, 18.5, x + 6, 19.5, 28.5, "paint", "metal", true, { color: "e0b23a" }); m.ladder(x - 5, 19.4, 0, 1, 0, 19.5); /* face +z du pied de grue (avant : orientée vers l'intérieur du pied) */ m.spots.push([x, 19.5, 23]); }
  // entrepôts accessibles au sud
  m.building({ x0: -50, z0: -50, x1: -26, z1: -30, floors: 1, fh: 7, look: "metalSheet", color: "8a96a0", doors: [{ side: "n", at: 0.3, w: 4, h: 4.5 }, { side: "e", at: 0.5 }], roofAccess: true, windows: false });
  m.building({ x0: 10, z0: -50, x1: 36, z1: -32, floors: 2, fh: 4, look: "brick", doors: [{ side: "n", at: 0.5, w: 3 }, { side: "w", at: 0.5 }], furnish: "office" });
  m.car(-6, -24, "x", "e0b23a", "van"); m.car(46, -30, "z", "3a3d40", "pickup"); m.car(-20, 4, "x", "2f5f8a", "bus");
  m.scatter({ crates: 14, barriers: 8, barrels: 10 });
  autoSpawns(m, 20); m.scatterPoints(30, m.spots, 1); m.save();
}

// =====================================================================
// CHANTIER : immeuble en construction (dalles sans murs), échafaudages, grue, tas de sable, engins
// =====================================================================
function construction() {
  const m = new MapBuilder({ id: "construction", name: "Chantier", desc: "Immeuble en construction ouvert à tous les étages, échafaudages, grue, tas de sable et engins.", half: 52, seed: 1234,
    theme: { fog: "d8d0c0", fogNear: 60, fogFar: 230, sun: 2.7, sunElev: 52, sunAz: 160, outside: "city", noPoles: true, ground: "dirt", groundTint: "d8c8a8", groundMat: "dirt" } });
  // immeuble : 5 dalles sur poteaux, escalier sur toute la hauteur, garde-corps partiels
  const X0 = -18, X1 = 10, Z0 = -14, Z1 = 8, FH = 3.4, N = 5;
  m.occupy(X0, Z0, X1, Z1);
  const L = Math.ceil(FH / 0.3) * 0.36, sx = X0 + 1, sz = Z0 + 0.5, lane = 1.3;
  for (let f = 0; f < N; f++) {
    if (f % 2 === 0) m.steps(sx, sz, "x", 1, f * FH, FH, lane, "concrete", "concrete"); else m.steps(sx + L, sz + lane, "x", -1, f * FH, FH, lane, "concrete", "concrete");
    if (f >= 1) { const hz = (f - 1) % 2 === 0 ? sz : sz + lane; m.slab(X0, Z0, X1, Z1, f * FH, 0.25, [sx - 0.05, hz, sx + L + 0.05, hz + lane], "concrete", "concrete"); }
    for (let x = X0 + 0.5; x <= X1 - 0.3; x += 5.5) for (const z of [Z0 + 0.3, Z1 - 0.3, (Z0 + Z1) / 2]) if (!(x < sx + L + 1 && z < sz + 2 * lane + 0.5)) m.box(x - 0.25, f * FH, z - 0.25, x + 0.25, (f + 1) * FH - 0.25, z + 0.25, "concrete", "concrete");
    if (f >= 1 && f % 2 === 0) m.wallX(X0, X1, Z1 - 0.15, 0.3, f * FH, f * FH + 1.0, [], "brick", "concrete");
    m.spots.push([(X0 + X1) / 2 + 3, f * FH + (f ? 0 : 0.02), (Z0 + Z1) / 2 + 2]);
  }
  m.slab(X0, Z0, X1, Z1, N * FH, 0.25, [sx - 0.05, ((N - 1) % 2 === 0 ? sz : sz + lane), sx + L + 0.05, ((N - 1) % 2 === 0 ? sz : sz + lane) + lane], "concrete", "concrete");
  m.spots.push([0, N * FH, 0]);
  // échafaudage sur la façade sud (plateformes tous les 2 m, échelle)
  for (let y = 2; y <= 12; y += 2) m.box(X0, y - 0.1, Z0 - 1.6, X1, y, Z0 - 0.4, "woodDark", "wood", true);
  for (let x = X0; x <= X1; x += 3.5) for (const z of [Z0 - 1.55, Z0 - 0.45]) m.deco({ look: "metalSheet", color: "c8ccd0", min: [x - 0.04, 0, z - 0.04], max: [x + 0.04, 12.8, z + 0.04] });
  m.ladder(X1 + 0.2, Z0 - 1.0, 1, 0, 0, 12);
  // grue à tour (mât + flèche), échelle jusqu'à la cabine
  const CX = 26, CZ = -6; m.occupy(CX - 2, CZ - 2, CX + 2, CZ + 2);
  m.box(CX - 1, 0, CZ - 1, CX + 1, 26, CZ + 1, "paint", "metal", false, { color: "e0b23a", pass: true });
  m.box(CX - 1.6, 26, CZ - 1.6, CX + 1.6, 28.5, CZ + 1.6, "paint", "metal", true, { color: "e0b23a" });
  m.deco({ look: "paint", color: "e0b23a", min: [CX - 30, 28.5, CZ - 0.6], max: [CX + 10, 29.5, CZ + 0.6] });
  m.deco({ look: "metalSheet", color: "5a5a5a", min: [CX - 22, 12, CZ - 0.05], max: [CX - 21.9, 28.5, CZ + 0.05] });
  m.box(CX - 23.5, 10.5, CZ - 1.2, CX - 20.5, 12, CZ + 1.2, "metalSheet", "metal", true, { color: "3a3d40" }); // charge suspendue
  m.ladder(CX + 1, CZ, 1, 0, 0, 26); m.spots.push([CX, 28.5, CZ]);
  // tas de sable et graviers, buses en béton, engins
  for (const [x, z, r] of [[-38, 26, 5], [30, 30, 4], [-40, -34, 4]]) { m.occupy(x - r, z - r, x + r, z + r); m.deco({ type: "cone", look: "dirt", color: "d8c090", x, z, r, y0: 0, y1: r * 0.6, seg: 14 }); m.box(x - r * 0.55, 0, z - r * 0.55, x + r * 0.55, r * 0.35, z + r * 0.55, "dirt", "concrete", true, { hidden: true }); }
  for (const [x, z] of [[-30, 20], [-26, 20], [16, 24], [20, 24]]) { m.occupy(x - 1, z - 1.6, x + 1, z + 1.6); m.cylBoxLying(x, 0.9, z, 0.9, 3, "z", "concrete"); m.deco({ type: "cyl", look: "concrete", x, y: 0.9, z, r: 0.9, len: 3, axis: "z", seg: 14 }); }
  m.car(-34, -12, "x", "e0b23a", "pickup"); m.car(38, 20, "z", "e8c83a", "van");
  m.containers.push([-40, 2, false, false, 0, "6d6f73"], [40, -36, false, true, 0, "2f5f8a"]);
  for (const c of m.containers) { const l = c[2] ? 12.19 : 6.06, sx2 = c[3] ? l : 2.44, sz2 = c[3] ? 2.44 : l; m.occupy(c[0] - sx2 / 2, c[1] - sz2 / 2, c[0] + sx2 / 2, c[1] + sz2 / 2); }
  for (let x = -50; x <= 50; x += 4) { m.deco({ look: "paint", color: "ff7a1a", min: [x, 0, -50.2], max: [x + 3.6, 1.1, -50.1] }); }
  m.scatter({ crates: 12, barriers: 16, barrels: 8 });
  autoSpawns(m, 20); m.scatterPoints(30, m.spots, 1); m.save();
}

// =====================================================================
// DÉCHARGE (mode zombies) : casse auto sous un ciel rouge, montagnes de ferraille autour d'un cercle (construit par le jeu).
// Le centre (rayon 28) et les trois couloirs d'arrivée des zombies restent dégagés.
// =====================================================================
function decharge() {
  const m = new MapBuilder({ id: "decharge", name: "La Décharge", desc: "Casse auto envahie par les morts : survis dans le cercle de ferraille.", half: 46, seed: 666,
    theme: { fog: "3a1610", fogNear: 14, fogFar: 88, sun: 1.25, sunElev: 7, sunAz: 205, sunColor: "ff6a2a", turbidity: 20, rayleigh: 4.5, hemi: 0.62, hemiSky: "c0583a", hemiGround: "2a1810",
      ground: "dirt", groundTint: "6a5a4a", outside: "junk", noPoles: true, groundMat: "dirt", envIntensity: 0.28, wall: "metalSheet", wallH: 5, apoc: true, ash: true, lightning: "red" } });
  m.mode = "decharge"; m.noEnrich = true;
  const GATES = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6], CLEAR = 28.5, COR = 4.6;
  const inCorridor = (x, z, pad = 0) => GATES.some(a => { const al = x * Math.cos(a) + z * Math.sin(a), lat = -x * Math.sin(a) + z * Math.cos(a); return al > 0 && Math.abs(lat) < COR + pad; });
  const okAt = (x, z, w = 1, d = 1) => { for (const [cx, cz] of [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x, z]]) { if (Math.hypot(cx, cz) < CLEAR || inCorridor(cx, cz, 0.6) || Math.abs(cx) > 44.5 || Math.abs(cz) > 44.5) return false; } return m.free(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.4); };
  const RUST = ["6a3a22", "7a4a2a", "5a4030", "8a5a3a", "4a3a30", "6a5a4a", "3a3a3a"];
  // sol : terre battue, taches d'huile, flaques toxiques
  m.deco({ type: "cyl", look: "mud", color: "4a3a2e", x: 0, z: 0, r: 25.5, y0: 0.004, y1: 0.009, seg: 48 });
  for (let i = 0; i < 40; i++) { const a = m.R(0, 6.28), r = m.R(2, 44), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) > 44 || Math.abs(z) > 44) continue; m.deco({ type: "cyl", look: "paint", color: m.pick(["15110e", "1e1712", "2a2018"]), x, z, r: m.R(0.4, 1.8), y0: 0.01, y1: 0.014, seg: 12 }); }
  for (let i = 0; i < 6; i++) { const a = m.R(0, 6.28), r = m.R(30, 42), x = Math.cos(a) * r, z = Math.sin(a) * r; if (inCorridor(x, z)) continue; m.deco({ type: "cyl", look: "neonSign", color: "6aff3a", x, z, r: m.R(0.8, 1.8), y0: 0.012, y1: 0.02, seg: 12 }); }
  // montagnes de ferraille (collisions en gradins) avec des épaves dessus
  const pile = (x, z, s) => {
    if (!okAt(x, z, s * 2, s * 2)) return false; m.occupy(x - s, z - s, x + s, z + s);
    for (let k = 0; k < 3; k++) { const w = s * (1 - k * 0.3), h = 1.3 + k * 1.3; m.box(x - w, 0, z - w, x + w, h, z + w, "metalSheet", "metal", false, { hidden: true }); }
    for (let i = 0; i < 7; i++) m.deco({ type: "sphere", look: "metalSheet", color: m.pick(RUST), x: x + m.R(-s, s) * 0.6, y: m.R(0.4, 2.2), z: z + m.R(-s, s) * 0.6, r: m.R(s * 0.45, s * 0.85), sy: m.R(0.45, 0.7) });
    for (let i = 0; i < 5; i++) { const w = m.R(0.8, 2.2), h = m.R(0.4, 1.2), cx = x + m.R(-s, s) * 0.7, cz = z + m.R(-s, s) * 0.7, y = m.R(0.8, 3.4); m.deco({ look: m.pick(["carPaint", "metalSheet", "metalSheet"]), color: m.pick(RUST), min: [cx - w, y, cz - w * 0.5], max: [cx + w, y + h, cz + w * 0.5] }); }
    for (let i = 0; i < 4; i++) m.deco({ type: "cyl", look: "rubber", x: x + m.R(-s, s) * 0.8, y: m.R(0.3, 2.6), z: z + m.R(-s, s) * 0.8, r: 0.42, len: 0.28, axis: m.pick(["x", "z"]), seg: 12 });
    return true;
  };
  for (let i = 0, n = 0; i < 400 && n < 16; i++) { const a = m.R(0, 6.28), r = m.R(32, 41); if (pile(Math.cos(a) * r, Math.sin(a) * r, m.R(3, 5.5))) n++; }
  // cubes de voitures compressées empilés
  const cube = (x, z, lvl, col) => m.box(x - 1, lvl * 1.25, z - 1.9, x + 1, lvl * 1.25 + 1.2, z + 1.9, "carPaint", "metal", true, { color: col });
  for (let i = 0, n = 0; i < 300 && n < 9; i++) { const a = m.R(0, 6.28), r = m.R(30, 42), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!okAt(x, z, 2.4, 4.2)) continue; m.occupy(x - 1.2, z - 2.1, x + 1.2, z + 2.1); const h = 1 + Math.floor(m.rnd() * 3); for (let k = 0; k < h; k++) cube(x + m.R(-0.15, 0.15), z, k, m.pick(RUST)); n++; }
  // épaves de voitures au sol
  for (let i = 0, n = 0; i < 300 && n < 10; i++) { const a = m.R(0, 6.28), r = m.R(29.5, 42), x = Math.cos(a) * r, z = Math.sin(a) * r, ax = m.rnd() < 0.5 ? "x" : "z"; if (!okAt(x, z, ax === "x" ? 5 : 2.4, ax === "x" ? 2.4 : 5)) continue; m.car(x, z, ax, m.pick(RUST), m.rnd() < 0.2 ? "van" : "sedan"); n++; }
  // conteneurs rouillés et un bus couché
  for (const [x, z, alongX] of [[-40, -36, true], [38, 38, false], [-40, 22, false]]) if (okAt(x, z, alongX ? 12.5 : 2.6, alongX ? 2.6 : 12.5)) { m.containers.push([x, z, true, alongX, 0, m.pick(["6d3a2a", "5a4a3a", "3a4a3a"])]); m.occupy(x - (alongX ? 6.2 : 1.3), z - (alongX ? 1.3 : 6.2), x + (alongX ? 6.2 : 1.3), z + (alongX ? 1.3 : 6.2)); }
  // grue à électroaimant
  const crane = (x, z) => { if (!okAt(x, z, 3, 3)) return; m.occupy(x - 1.6, z - 1.6, x + 1.6, z + 1.6); m.box(x - 1.2, 0, z - 1.2, x + 1.2, 1.4, z + 1.2, "hazard", "metal", true); m.box(x - 0.35, 1.4, z - 0.35, x + 0.35, 13, z + 0.35, "metalSheet", "metal", false, { color: "c8a02a" });
    const dx = -Math.sign(x) * 1, dz = -Math.sign(z) * 1; m.deco({ look: "metalSheet", color: "c8a02a", min: [Math.min(x, x + dx * 11) - 0.25, 12.4, Math.min(z, z + dz * 0.01) - 0.25], max: [Math.max(x, x + dx * 11) + 0.25, 12.9, Math.max(z, z + dz * 0.01) + 0.25] });
    const mx = x + dx * 10; m.deco({ type: "cyl", look: "metalSheet", color: "2a2a2a", x: mx, z, r: 0.03, y0: 6.6, y1: 12.4, seg: 4 }); m.deco({ type: "cyl", look: "metalSheet", color: "3a3a3a", x: mx, z, r: 1.1, y0: 6.2, y1: 6.6, seg: 18 }); };
  crane(-38, 36); crane(39, -10);
  // broyeur
  if (okAt(-30, -38, 7, 5)) { m.occupy(-33.5, -40.5, -26.5, -35.5); m.box(-33.5, 0, -40.5, -26.5, 3.6, -35.5, "hazard", "metal", true); m.box(-32.5, 3.6, -39.5, -27.5, 5.4, -36.5, "metalSheet", "metal", true, { color: "5a5a50" }); m.sign(-31, 4.2, -35.45, -29, 4.9, -35.42, "BROYEUR", "e8b818"); }
  // poteaux d'éclairage orangés autour du cercle
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6 + 0.5, x = Math.cos(a) * 29.5, z = Math.sin(a) * 29.5; if (!inCorridor(x, z)) lamp(m, x, z, 7, "ffa050"); }
  // bidons explosifs au bord des couloirs (à faire sauter au passage des zombies)
  for (const a of GATES) for (const [al, lat] of [[27, 3.3], [34, -3.3]]) m.barrel(Math.cos(a) * al - Math.sin(a) * lat, Math.sin(a) * al + Math.cos(a) * lat);
  // pancartes
  m.sign(-44.9, 3, -6, -44.8, 4.4, 2, "DÉCHARGE MUNICIPALE", "c83a2a");
  m.lights.push({ x: 0, y: 9, z: 0, i: 26, d: 44, c: "ff9a60" }, { x: 0, y: 6, z: 32, i: 18, d: 26, c: "ff6a2a" });
  m.spawns.push([0, 0, 0], [2, 0, 1.5], [-2, 0, 1.5], [0, 0, -2.5]);
  m.save();
}

// =====================================================================
// BASE LUNAIRE : modules pressurisés reliés par des couloirs autour d'un dôme central, fusée sur son pas de tir,
// atterrisseur, panneaux solaires, antenne, cratères et rovers. Faible gravité : on saute presque trois fois plus haut.
// =====================================================================
function lune() {
  const m = new MapBuilder({ id: "lune", name: "Base lunaire", desc: "Modules reliés par des couloirs, fusée sur son pas de tir, cratères et rovers. Faible gravité : on saute très haut.", half: 56, seed: 4242,
    theme: { skyColor: "020308", fog: "0c0d14", fogNear: 150, fogFar: 380, sun: 3.0, sunElev: 26, sunAz: 235, sunColor: "f2f4ff", hemi: 0.78, hemiSky: "8a90a8", hemiGround: "4a4a52",
      envIntensity: 0.3, ground: "regolith", groundTint: "a2a2aa", groundMat: "dirt", outside: "moon", wall: "fence", wallH: 4, noPoles: true, stars: true, earth: true, gravity: 0.42, noVariants: ["snow", "storm"] } });
  const WHITE = "dfe4ea", PANEL = "b8c0c8", ORANGE = "e07a2a";
  // couloir pressurisé (sans murs aux extrémités : il relie deux portes)
  const tube = (x0, z0, x1, z1, axis) => {
    m.occupy(x0, z0, x1, z1); const top = 3.1;
    if (axis === "z") { for (const x of [x0 + 0.15, x1 - 0.15]) m.wallZ(z0, z1, x, 0.3, 0, top, [{ a: (z0 + z1) / 2 - 0.9, b: (z0 + z1) / 2 + 0.9, yb: 1.1, yt: 2.2 }], "paint", "metal", PANEL); }
    else { for (const z of [z0 + 0.15, z1 - 0.15]) m.wallX(x0, x1, z, 0.3, 0, top, [{ a: (x0 + x1) / 2 - 0.9, b: (x0 + x1) / 2 + 0.9, yb: 1.1, yt: 2.2 }], "paint", "metal", PANEL); }
    m.box(x0, top, z0, x1, top + 0.25, z1, "metalSheet", "metal", true, { color: "c8ccd0" });
    m.box(x0 + 0.3, 0, z0 + 0.3, x1 - 0.3, 0.03, z1 - 0.3, "tile", "concrete", true);
  };
  // dôme central (accès par 4 couloirs) et ses modules
  m.building({ x0: -7, z0: -7, x1: 7, z1: 7, floors: 1, fh: 4.4, look: "paint", color: WHITE, doors: [{ side: "n", at: 0.5 }, { side: "s", at: 0.5 }, { side: "e", at: 0.5 }, { side: "w", at: 0.5 }], roofAccess: false, furnish: "office" });
  m.deco({ type: "sphere", look: "glass", x: 0, y: 4.35, z: 0, r: 6.6, sy: 0.55 });
  m.sign(-2.2, 3.2, -7.05, 2.2, 3.9, -7.02, "MODULE CENTRAL", "2f5f8a");
  tube(-1.7, 7, 1.7, 16, "z"); tube(-1.7, -16, 1.7, -7, "z"); tube(7, -1.7, 16, 1.7, "x"); tube(-16, -1.7, -7, 1.7, "x");
  m.building({ x0: -5, z0: 16, x1: 5, z1: 30, floors: 1, fh: 3.6, look: "paint", color: WHITE, doors: [{ side: "s", at: 0.5 }, { side: "n", at: 0.5 }], furnish: "home" });
  m.building({ x0: -5, z0: -30, x1: 5, z1: -16, floors: 1, fh: 3.6, look: "paint", color: WHITE, doors: [{ side: "n", at: 0.5 }, { side: "s", at: 0.3 }], furnish: "office" });
  m.building({ x0: 16, z0: -5, x1: 30, z1: 5, floors: 2, fh: 3.2, look: "paint", color: WHITE, doors: [{ side: "w", at: 0.5 }, { side: "e", at: 0.5 }], furnish: "office" });
  m.building({ x0: -30, z0: -5, x1: -16, z1: 5, floors: 1, fh: 3.6, look: "paint", color: WHITE, doors: [{ side: "e", at: 0.5 }, { side: "w", at: 0.6 }], furnish: "home" });
  for (const [x, z] of [[-5.3, 23], [5.3, 23], [23, -5.3], [23, 5.3]]) m.deco({ look: "paint", color: ORANGE, min: [x - 0.06, 2.6, z - 1.5], max: [x + 0.06, 2.9, z + 1.5] });
  // fusée sur son pas de tir (tour avec plateformes et échelles, bras d'accès à la capsule)
  const RX = -38, RZ = -33, TX = -38, TZ = -40.5;
  m.occupy(RX - 4, RZ - 4, RX + 4, RZ + 4); m.occupy(TX - 3, TZ - 3, TX + 3, TZ + 3);
  m.box(RX - 4, 0, RZ - 4, RX + 4, 0.6, RZ + 4, "concrete", "concrete", true);
  m.cylBox(RX, RZ, 2.2, 0.6, 27, "metal");
  m.deco({ type: "cyl", look: "paint", color: "eef0f2", x: RX, z: RZ, r: 2.2, y0: 0.6, y1: 27, seg: 24 });
  m.deco({ type: "cyl", look: "paint", color: "1a1a1e", x: RX, z: RZ, r: 2.25, y0: 12, y1: 13.2, seg: 24 });
  m.deco({ type: "cone", look: "paint", color: "c83a2a", x: RX, z: RZ, r: 2.2, y0: 27, y1: 33, seg: 24 });
  for (const [dx, dz] of [[2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) m.deco({ look: "paint", color: "c83a2a", min: [RX + dx - (dx ? 0.6 : 0.08), 0.6, RZ + dz - (dz ? 0.6 : 0.08)], max: [RX + dx + (dx ? 0.6 : 0.08), 5, RZ + dz + (dz ? 0.6 : 0.08)] });
  for (const [dx, dz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) m.box(TX + dx - 0.25, 0, TZ + dz - 0.25, TX + dx + 0.25, 24, TZ + dz + 0.25, "metalSheet", "metal", false, { color: "c8302a" });
  for (const y of [8, 16, 24]) m.box(TX - 2.5, y - 0.2, TZ - 2.5, TX + 2.5, y, TZ + 2.5, "metalSheet", "metal", true, { color: "6a6e74" });
  m.ladder(TX + 2.5, TZ - 1.5, 1, 0, 0, 24); m.ladder(TX - 2.5, TZ + 1.5, -1, 0, 0, 16); m.ladder(TX - 1.2, TZ - 2.5, 0, -1, 0, 8);
  m.box(TX - 0.8, 15.8, TZ + 2.5, TX + 0.8, 16, RZ - 2.1, "metalSheet", "metal", true, { color: "6a6e74" }); // bras d'accès
  m.spots.push([TX, 8, TZ], [TX, 16, TZ], [TX, 24, TZ]);
  // atterrisseur sur son aire (corps sur 4 jambes, échelle jusqu'à l'écoutille)
  const LX = 37, LZ = -37;
  m.occupy(LX - 9, LZ - 9, LX + 9, LZ + 9);
  m.deco({ type: "cyl", look: "hazard", x: LX, z: LZ, r: 8.5, y0: 0.005, y1: 0.03, seg: 32 });
  for (const [dx, dz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) { m.deco({ type: "cyl", look: "metalSheet", color: "c8c0a0", x: LX + dx, z: LZ + dz, r: 0.12, y0: 0, y1: 3.4, seg: 6 }); m.deco({ type: "cyl", look: "metalSheet", color: "c8c0a0", x: LX + dx, z: LZ + dz, r: 0.6, y0: 0, y1: 0.12, seg: 12 }); }
  m.box(LX - 2.6, 3, LZ - 2.6, LX + 2.6, 6.2, LZ + 2.6, "paint", "metal", true, { color: "d8b84a" });
  m.box(LX - 1.6, 6.2, LZ - 1.6, LX + 1.6, 7.6, LZ + 1.6, "paint", "metal", true, { color: "c8ccd0" });
  m.ladder(LX, LZ + 2.6, 0, 1, 0, 6.2); m.spots.push([LX, 6.2, LZ], [LX, 7.6, LZ]);
  // antenne parabolique (mât, plateforme et échelle)
  const AX = 40, AZ = 36; m.occupy(AX - 3, AZ - 3, AX + 3, AZ + 3);
  m.box(AX - 0.5, 0, AZ - 0.5, AX + 0.5, 12, AZ + 0.5, "metalSheet", "metal", false, { color: "9aa0a8" });
  m.box(AX - 2.4, 12, AZ - 1.8, AX + 0.5, 12.25, AZ + 1.8, "metalSheet", "metal", true, { color: "6a6e74" }); m.ladder(AX + 0.5, AZ, 1, 0, 0, 12.25);
  m.deco({ type: "sphere", look: "paint", color: "eef0f2", x: AX, y: 14.2, z: AZ - 0.6, r: 3, sy: 0.35 }); m.deco({ type: "cyl", look: "metalSheet", color: "5a5e64", x: AX, z: AZ - 0.6, r: 0.08, y0: 14, y1: 16.4, seg: 6 });
  m.spots.push([AX, 12.25, AZ]);
  // panneaux solaires (couverts bas, en rangées)
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
    const x = 18 + i * 4.2, z = 16 + row * 5; if (!m.free(x - 1.7, z - 1, x + 1.7, z + 1, 0.3)) continue; m.occupy(x - 1.7, z - 1, x + 1.7, z + 1);
    m.box(x - 1.6, 0, z - 0.9, x + 1.6, 1.05, z + 0.9, "paint", "metal", true, { hidden: true });
    m.deco({ look: "glass", color: "1a2c58", min: [x - 1.6, 0.95, z - 0.9], max: [x + 1.6, 1.05, z + 0.9] }); m.deco({ type: "cyl", look: "metalSheet", color: "8a8e94", x, z, r: 0.08, y0: 0, y1: 0.95, seg: 6 });
  }
  // cratères : bourrelets de roche (bosses à couvert) autour d'un fond sombre
  const crater = (x, z, r) => {
    if (!m.free(x - r - 1, z - r - 1, x + r + 1, z + r + 1, 0.5)) return false; m.occupy(x - r - 1, z - r - 1, x + r + 1, z + r + 1);
    m.deco({ type: "cyl", look: "rock", color: "b4b4bc", x, z, r: r * 0.92, y0: 0.004, y1: 0.012, seg: 28 });
    const n = Math.max(10, Math.round(r * 2.4));
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r, s = 0.8 + m.rnd() * 0.6, h = 0.4 + m.rnd() * 0.6;
      m.box(cx - s * 0.55, 0, cz - s * 0.55, cx + s * 0.55, h, cz + s * 0.55, "rock", "concrete", true, { hidden: true });
      m.deco({ type: "sphere", look: "rock", color: m.pick(["f2f2f8", "e4e4ec", "fafaff"]), x: cx, y: h * 0.35, z: cz, r: s * 0.8, sy: Math.min(1, h / s * 1.4) });
    }
    return true;
  };
  for (let i = 0, n = 0; i < 300 && n < 9; i++) if (crater(m.R(-46, 46), m.R(-46, 46), m.R(3.5, 7))) n++;
  // rovers, conteneurs de ravitaillement, caisses et réservoirs
  m.car(-24, 24, "x", "e8e8e0", "pickup"); m.car(28, -18, "z", "e8e8e0", "pickup"); m.car(-12, -44, "x", "d8d8d0", "van");
  for (const [x, z, ax, col] of [[-42, 14, false, "e8e8e0"], [44, 8, false, ORANGE], [10, 44, true, "e8e8e0"]]) { const sx = ax ? 6.06 : 2.44, sz = ax ? 2.44 : 6.06; if (m.free(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, 0.5)) { m.containers.push([x, z, false, ax, 0, col]); m.occupy(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2); } }
  for (const [x, z] of [[-22, 34], [24, -30], [-36, 6]]) { m.cylBox(x, z, 1.4, 0, 3.4, "metal"); m.deco({ type: "cyl", look: "paint", color: "dfe4ea", x, z, r: 1.4, y0: 0, y1: 3.4, seg: 18 }); m.deco({ type: "sphere", look: "paint", color: "dfe4ea", x, y: 3.4, z, r: 1.4, sy: 0.5 }); m.occupy(x - 1.6, z - 1.6, x + 1.6, z + 1.6); }
  m.scatter({ crates: 12, barriers: 8, barrels: 7 });
  m.lights.push({ x: 0, y: 3.6, z: 0, i: 22, d: 16, c: "dfe8ff" }, { x: LX, y: 9, z: LZ, i: 26, d: 22, c: "ffe2b0" }, { x: 0, y: 3, z: 23, i: 14, d: 12, c: "cfe0ff" });
  autoSpawns(m, 20); m.scatterPoints(28, m.spots, 1); m.save();
}

// =====================================================================
// TRAIN EN MARCHE : un convoi de huit voitures lancé à travers la campagne. On se bat dedans, dessus et de wagon en
// wagon (passerelles entre les voitures). Tomber du train est mortel. Le décor défile (effet géré par le jeu).
// =====================================================================
function train() {
  const m = new MapBuilder({ id: "train", name: "Train en marche", desc: "Un convoi lancé à pleine vitesse : on se bat dans les voitures, sur les toits, de wagon en wagon. Gare à la chute !", half: 72, seed: 7070,
    theme: { fog: "c8d4dc", fogNear: 70, fogFar: 280, sun: 2.6, sunElev: 42, sunAz: 140, outside: "hills", noPoles: true, ground: "grass", groundTint: "e0ecd0", groundMat: "grass", hideWalls: true, scroll: { speed: 26 } } });
  m.noEnrich = true; m.killY = 0.85; m.killName = "La chute";
  const FL = 1.3, W = 1.55, GAP = 1.5;
  const floor = (x0, x1, look = "woodDark", color) => m.box(x0, FL - 0.3, -W, x1, FL, W, look, "metal", true, color ? { color } : {});
  const chassis = (x0, x1) => {
    m.deco({ look: "metalSheet", color: "26282c", min: [x0 + 0.3, 0.62, -1.15], max: [x1 - 0.3, FL - 0.3, 1.15] });
    for (const bx of [x0 + 2.1, x1 - 2.1]) { m.deco({ look: "metalSheet", color: "1e2024", min: [bx - 1.3, 0.3, -1.0], max: [bx + 1.3, 0.75, 1.0] });
      for (const dx of [-0.85, 0.85]) for (const s of [-1, 1]) m.deco({ type: "cyl", look: "metalSheet", color: "3a3a3e", x: bx + dx, y: 0.46, z: s * 0.76, r: 0.46, len: 0.12, axis: "z", seg: 16 }); }
  };
  const ladderEnd = (x, dir, top) => m.ladder(x, 1.05, dir, 0, FL, top);
  const passenger = (x0, x1, col, name) => {
    floor(x0, x1); chassis(x0, x1); const top = FL + 2.55;
    const wins = []; for (let x = x0 + 1.7; x < x1 - 1.7; x += 1.95) wins.push({ a: x - 0.55, b: x + 0.55, yb: FL + 1.0, yt: FL + 2.0 });
    m.wallX(x0, x1, -W + 0.06, 0.12, FL, top, wins, "paint", "metal", col); m.wallX(x0, x1, W - 0.06, 0.12, FL, top, wins, "paint", "metal", col);
    const door = [{ a: -0.55, b: 0.55, yb: FL, yt: FL + 2.1 }];
    m.wallZ(-W + 0.12, W - 0.12, x0 + 0.06, 0.12, FL, top, door, "paint", "metal", col); m.wallZ(-W + 0.12, W - 0.12, x1 - 0.06, 0.12, FL, top, door, "paint", "metal", col);
    m.box(x0, top, -W - 0.05, x1, top + 0.15, W + 0.05, "metalSheet", "metal", true, { color: "3a3d40" });
    m.deco({ look: "paint", color: "e8d8a0", min: [x0 + 0.2, FL + 2.15, -W - 0.02], max: [x1 - 0.2, FL + 2.3, W + 0.02] }); // filet doré de la livrée
    for (let x = x0 + 1.25; x < x1 - 1.2; x += 1.95) for (const s of [-1, 1]) m.box(x - 0.42, FL, s > 0 ? W - 0.72 : -W + 0.12, x + 0.42, FL + 0.5, s > 0 ? W - 0.12 : -W + 0.72, "paint", "wood", true, { color: "4a1c1c" });
    m.lights.length < 2 && m.lights.push({ x: (x0 + x1) / 2, y: FL + 2.2, z: 0, i: 6, d: 10, c: "ffe2b0" });
    ladderEnd(x0, -1, top + 0.15); ladderEnd(x1, 1, top + 0.15);
    m.spots.push([(x0 + x1) / 2 - 2, FL, 0], [(x0 + x1) / 2 + 3, top + 0.15, 0]);
    if (name) m.sign(x0 + 2, FL + 2.35, -W - 0.07, x0 + 5, FL + 2.5, -W - 0.05, name, "e8d8a0");
  };
  const flat = (x0, x1, cargo) => {
    floor(x0, x1, "metalSheet", "4a4038"); chassis(x0, x1);
    for (const z of [-W, W - 0.12]) m.box(x0, FL, z, x1, FL + 0.32, z + 0.12, "metalSheet", "metal", true, { color: "5a4a3a" });
    cargo(x0, x1); m.spots.push([(x0 + x1) / 2, FL, 0.6]);
  };
  const tank = (x0, x1) => {
    floor(x0, x1, "metalSheet", "2a2a2e"); chassis(x0, x1); const xc = (x0 + x1) / 2, len = x1 - x0 - 1.6, yc = FL + 1.4;
    m.cylBoxLying(xc, yc, 0, 1.4, len, "x", "metal"); m.deco({ type: "cyl", look: "paint", color: "1c1c20", x: xc, y: yc, z: 0, r: 1.4, len, axis: "x", seg: 20 });
    m.deco({ type: "cyl", look: "paint", color: "e8c020", x: xc, y: yc, z: 0, r: 1.42, len: 0.6, axis: "x", seg: 20 });
    m.box(x0 + 1, yc + 1.38, -0.4, x1 - 1, yc + 1.5, 0.4, "fence", "metal", true, { color: "6a6e74" }); m.ladder(xc - len / 2, 0, -1, 0, FL, yc + 1.5);
    m.sign(xc - 2.5, yc + 0.2, 1.43, xc + 2.5, yc + 0.8, 1.45, "INFLAMMABLE", "e8c020"); m.spots.push([xc, yc + 1.5, 0]);
  };
  const boxcar = (x0, x1) => {
    floor(x0, x1); chassis(x0, x1); const top = FL + 2.7, xm = (x0 + x1) / 2, door = [{ a: xm - 1.3, b: xm + 1.3, yb: FL, yt: FL + 2.3 }];
    m.wallX(x0, x1, -W + 0.06, 0.12, FL, top, door, "paint", "metal", "7a3a24"); m.wallX(x0, x1, W - 0.06, 0.12, FL, top, door, "paint", "metal", "7a3a24");
    for (const x of [x0 + 0.06, x1 - 0.06]) m.wallZ(-W + 0.12, W - 0.12, x, 0.12, FL, top, [{ a: -0.55, b: 0.55, yb: FL, yt: FL + 2.1 }], "paint", "metal", "7a3a24");
    m.box(x0, top, -W - 0.05, x1, top + 0.15, W + 0.05, "metalSheet", "metal", true, { color: "5a2a1a" });
    for (const [x, z, l] of [[x0 + 1.4, -0.6, 0], [x0 + 1.4, 0.6, 0], [x0 + 1.4, 0, 1], [x1 - 1.4, 0.5, 0]]) m.crate(x, z, (FL + l * 1.1) / 1.1);
    ladderEnd(x0, -1, top + 0.15); m.spots.push([xm, FL, 0], [xm, top + 0.15, 0]);
  };
  const loco = (x0, x1) => {
    floor(x0, x1, "metalSheet", "2a2a2e"); chassis(x0, x1); const cab0 = x0 + 0.2, cab1 = x0 + 4.6, top = FL + 2.9;
    // cabine (à l'arrière de la loco, côté train), fenêtres et portes latérales
    m.wallX(cab0, cab1, -W + 0.06, 0.12, FL, top, [{ a: cab0 + 1.4, b: cab0 + 2.4, yb: FL, yt: FL + 2.1 }, { a: cab0 + 2.9, b: cab0 + 3.9, yb: FL + 1.1, yt: FL + 2.1 }], "paint", "metal", "1f4a7a");
    m.wallX(cab0, cab1, W - 0.06, 0.12, FL, top, [{ a: cab0 + 1.4, b: cab0 + 2.4, yb: FL, yt: FL + 2.1 }, { a: cab0 + 2.9, b: cab0 + 3.9, yb: FL + 1.1, yt: FL + 2.1 }], "paint", "metal", "1f4a7a");
    m.wallZ(-W + 0.12, W - 0.12, cab0 + 0.06, 0.12, FL, top, [{ a: -0.55, b: 0.55, yb: FL, yt: FL + 2.1 }], "paint", "metal", "1f4a7a");
    m.wallZ(-W + 0.12, W - 0.12, cab1 - 0.06, 0.12, FL, top, [{ a: -1.0, b: 1.0, yb: FL + 1.2, yt: FL + 2.1 }], "paint", "metal", "1f4a7a");
    m.box(cab0, top, -W - 0.05, cab1, top + 0.15, W + 0.05, "metalSheet", "metal", true, { color: "1a1c20" });
    m.box(cab0 + 2.6, FL, -0.8, cab0 + 3.8, FL + 1.1, 0.8, "metalSheet", "metal", true, { color: "3a3d40" }); // pupitre
    // capot moteur, cheminée, phare et chasse-pierres
    m.box(cab1, FL, -1.15, x1 - 1.2, FL + 2.4, 1.15, "paint", "metal", true, { color: "1f4a7a" });
    m.deco({ look: "paint", color: "e8c020", min: [cab1, FL + 1.0, -1.17], max: [x1 - 1.2, FL + 1.25, 1.17] });
    for (const z of [-W, W - 0.1]) m.box(cab1, FL, z, x1, FL + 1.0, z + 0.1, "fence", "metal", true, { color: "c8c8c8" });
    m.deco({ type: "cyl", look: "metalSheet", color: "1a1a1a", x: x1 - 3, z: 0, r: 0.3, y0: FL + 2.4, y1: FL + 3.2, seg: 10 });
    m.box(x1 - 1.2, FL, -1.15, x1 - 0.2, FL + 1.8, 1.15, "paint", "metal", true, { color: "c83a2a" });
    m.deco({ look: "light", color: "fff2c0", min: [x1 - 0.22, FL + 1.3, -0.25], max: [x1 - 0.12, FL + 1.6, 0.25] });
    m.deco({ look: "hazard", min: [x1 - 0.2, 0.25, -1.5], max: [x1 + 0.6, 1.0, 1.5] });
    ladderEnd(x0, -1, top + 0.15);
    m.spots.push([cab0 + 1.5, FL, 0], [(cab1 + x1) / 2, FL + 2.4, 0]);
  };
  const caboose = (x0, x1) => {
    floor(x0, x1); chassis(x0, x1); const top = FL + 2.4;
    m.wallX(x0 + 1.2, x1 - 1.2, -W + 0.06, 0.12, FL, top, [{ a: x0 + 3, b: x0 + 4, yb: FL + 1, yt: FL + 2 }, { a: x1 - 4, b: x1 - 3, yb: FL + 1, yt: FL + 2 }], "paint", "metal", "a82a1e");
    m.wallX(x0 + 1.2, x1 - 1.2, W - 0.06, 0.12, FL, top, [{ a: x0 + 3, b: x0 + 4, yb: FL + 1, yt: FL + 2 }, { a: x1 - 4, b: x1 - 3, yb: FL + 1, yt: FL + 2 }], "paint", "metal", "a82a1e");
    for (const x of [x0 + 1.26, x1 - 1.26]) m.wallZ(-W + 0.12, W - 0.12, x, 0.12, FL, top, [{ a: -0.55, b: 0.55, yb: FL, yt: FL + 2.1 }], "paint", "metal", "a82a1e");
    m.box(x0 + 1.2, top, -W - 0.05, x1 - 1.2, top + 0.15, W + 0.05, "metalSheet", "metal", true, { color: "3a1a14" });
    const cx = (x0 + x1) / 2; m.box(cx - 1.6, top + 0.15, -1.1, cx + 1.6, top + 1.4, 1.1, "paint", "metal", true, { color: "a82a1e" }); // vigie
    for (const x of [x0, x1 - 1.2]) for (const z of [-W, W - 0.1]) m.box(x, FL, z, x + 1.2, FL + 1.0, z + 0.1, "fence", "metal", true, { color: "c8c8c8" });
    m.ladder(x0 + 1.2, 1.05, -1, 0, FL, top + 0.15); m.spots.push([cx, FL, 0], [cx, top + 1.4, 0]);
  };
  // composition (de l'arrière vers la locomotive, qui roule vers +x)
  const plan = [["caboose", 11], ["flatC", 14], ["passenger", 15], ["tank", 13], ["passenger2", 15], ["flatK", 14], ["boxcar", 13], ["loco", 15]];
  const total = plan.reduce((s, p) => s + p[1], 0) + GAP * (plan.length - 1); let x = -total / 2;
  plan.forEach(([kind, len], i) => {
    const x0 = x, x1 = x + len;
    if (kind === "caboose") caboose(x0, x1);
    else if (kind === "flatC") flat(x0, x1, (a, b) => { m.box(a + 1.3, FL, -1.22, a + 7.4, FL + 2.59, 1.22, "metalSheet", "metal", true, { color: "2f5f8a" }); m.box(a + 8.3, FL, -1.22, a + 11.4, FL + 2.59, 1.22, "metalSheet", "metal", true, { color: "c94f3d" }); m.box(a + 8.3, FL + 2.59, -1.22, a + 11.4, FL + 5.18, 1.22, "metalSheet", "metal", true, { color: "2e6b45" }); m.ladder(a + 11.4, 0, 1, 0, FL, FL + 5.18); m.spots.push([a + 4, FL + 2.59, 0], [a + 10, FL + 5.18, 0]); });
    else if (kind === "passenger") passenger(x0, x1, "2a4a32", "VOITURE 1");
    else if (kind === "passenger2") passenger(x0, x1, "5a2a3a", "VOITURE-RESTAURANT");
    else if (kind === "tank") tank(x0, x1);
    else if (kind === "flatK") flat(x0, x1, (a, b) => { const mk = m.mark(); m.car((a + b) / 2 - 1.5, 0, "x", "c8a02a", "pickup"); m.liftSince(mk, FL); for (const [cx, cz, l] of [[b - 1.4, -0.7, 0], [b - 1.4, 0.7, 0], [b - 1.4, 0, 1], [a + 1.4, 0.6, 0]]) m.crate(cx, cz, (FL + l * 1.1) / 1.1); });
    else if (kind === "boxcar") boxcar(x0, x1);
    else if (kind === "loco") loco(x0, x1);
    if (i < plan.length - 1) { // passerelle et attelage
      m.box(x1, FL - 0.12, -0.95, x1 + GAP, FL, 0.95, "metalSheet", "metal", true, { color: "3a3d40" });
      m.deco({ look: "metalSheet", color: "1a1a1a", min: [x1 - 0.2, 0.75, -0.2], max: [x1 + GAP + 0.2, 1.0, 0.2] });
    }
    x = x1 + GAP;
  });
  // ballast et rails sous le train (le sol défile, voir le jeu)
  for (const z of [-0.72, 0.72]) m.deco({ look: "metalSheet", color: "8a8e94", min: [-m.half, 0.04, z - 0.05], max: [m.half, 0.16, z + 0.05] });
  // apparitions : tout le long du convoi (dans les voitures et sur les plateaux), au moins 7 m d'écart
  for (let x = -total / 2 + 1.5; x < total / 2 - 1.5; x += 2.5) for (const z of [0, -0.3, 0.3]) {
    const p = [r2(x), FL, z]; if (m.blockedAt(p[0], p[1], p[2], 0.4)) continue;
    if (!m.boxes.some(b => p[0] > b.min[0] + 0.3 && p[0] < b.max[0] - 0.3 && p[2] > b.min[2] + 0.2 && p[2] < b.max[2] - 0.2 && Math.abs(b.max[1] - FL) < 0.06)) continue;
    if (m.spawns.some(s => Math.abs(s[0] - p[0]) < 7)) continue; m.spawns.push(p); break;
  }
  m.save();
}

// =====================================================================
// PLATEFORME PÉTROLIÈRE : un délire industriel dystopique. Plateforme rouillée au milieu d'une mer noire, sous un ciel de
// smog : pont principal, pont inférieur, pont des réservoirs, quartiers d'habitation avec héliport, tour de forage, torchère
// en feu, grues, passerelle vers une plateforme satellite. La mer est mortelle.
// =====================================================================
function plateforme() {
  const m = new MapBuilder({ id: "plateforme", name: "Plateforme pétrolière", desc: "Plateforme rouillée au milieu d'une mer noire : passerelles, torchère en feu, tour de forage et smog. Ne tombe pas.", half: 62, seed: 6660,
    theme: { skyColor: "1c1714", fog: "2a221c", fogNear: 30, fogFar: 175, sun: 1.25, sunElev: 11, sunAz: 250, sunColor: "ff8a4a", turbidity: 18, rayleigh: 3, hemi: 0.72, hemiSky: "8a5a3a", hemiGround: "141210",
      envIntensity: 0.28, ground: "sea", outside: "sea", noPoles: true, hideWalls: true, apoc: true, ash: true, lightning: true,
      flares: [[54, 31, -2, 2.4], [-150, 22, 120, 1.4], [170, 18, -90, 1.2]], booms: [[25.5, 9.2, -2, 54, 29.2, -2]] } });
  m.noEnrich = true; m.killY = 3; m.killName = "La mer";
  const D = 9, RUST = "6a4a32", YEL = "c8a02a";
  const rail = (x0, z0, x1, z1, y) => m.box(x0, y, z0, x1, y + 1.1, z1, "fence", "metal", false, { color: YEL });
  // jambes de la plateforme et entretoises (sous les ponts)
  for (const [x, z] of [[-21, -17], [21, -17], [-21, 17], [21, 17]]) { m.cylBox(x, z, 2.4, 0, D - 0.4, "metal"); m.deco({ type: "cyl", look: "paint", color: "7a5a2a", x, z, r: 2.4, y0: -2, y1: D - 0.4, seg: 18 }); m.deco({ type: "cyl", look: "hazard", x, z, r: 2.45, y0: 0.2, y1: 1.4, seg: 18 }); }
  for (const z of [-17, 17]) m.deco({ look: "metalSheet", color: RUST, min: [-21, 4.2, z - 0.4], max: [21, 5, z + 0.4] });
  for (const x of [-21, 21]) m.deco({ look: "metalSheet", color: RUST, min: [x - 0.4, 4.2, -17], max: [x + 0.4, 5, 17] });
  // pont principal (et garde-corps, ouverts aux escaliers et à la passerelle)
  m.box(-26, D - 0.4, -22, 26, D, 22, "metalSheet", "metal", true, { color: "4a4640" });
  rail(-26, -22, -16, -21.9, D); rail(-11, -22, 26, -21.9, D); rail(-26, 21.9, -3, 22, D); rail(3, 21.9, 26, 22, D); rail(-26, -22, -25.9, 22, D); rail(25.9, -22, 26, 22, D);
  // pont inférieur au sud (escalier depuis le pont principal)
  m.box(-26, 4.1, -38, -2, 4.5, -22, "metalSheet", "metal", true, { color: "3e3a34" });
  rail(-26, -38, -2, -37.9, 4.5); rail(-26, -38, -25.9, -22, 4.5); rail(-2.1, -38, -2, -22, 4.5);
  m.steps(-16, -22 - Math.ceil(4.5 / 0.3) * 0.36, "z", 1, 4.5, 4.5, 1.6, "metalSheet", "metal");
  for (const [x, z] of [[-24, -36], [-4, -36]]) { m.cylBox(x, z, 0.8, 0, 4.1, "metal"); m.deco({ type: "cyl", look: "paint", color: "7a5a2a", x, z, r: 0.8, y0: -2, y1: 4.1, seg: 12 }); }
  m.box(-18, 4.5, -34, -8, 6.0, -30, "metalSheet", "metal", true, { color: "5a5e64" }); m.box(-24, 4.5, -28, -20, 7.1, -24, "metalSheet", "metal", true, { color: "8a2a22" }); // pompes, armoire
  m.sign(-23.9, 5.5, -28.05, -20.1, 6.6, -28.02, "POMPE 3", "e8c020");
  m.spots.push([-12, 4.5, -26], [-6, 4.5, -34], [-22, 4.5, -34]);
  // pont des réservoirs (en hauteur, au nord-ouest), escalier, réservoirs avec échelles
  m.box(-26, 14.6, -6, -8, 15, 21.9, "metalSheet", "metal", true, { color: "4a4640" });
  for (const [x, z] of [[-25.5, -5.5], [-8.5, -5.5], [-25.5, 21.4], [-8.5, 21.4]]) m.box(x - 0.3, D, z - 0.3, x + 0.3, 14.6, z + 0.3, "metalSheet", "metal", false, { color: RUST });
  rail(-26, -6, -14, -5.9, 15); rail(-26, 21.8, -8, 21.9, 15); rail(-8.1, -6, -8, 16.5, 15);
  m.steps(-8 + Math.ceil(6 / 0.3) * 0.36, 17, "x", -1, D, 6, 1.6, "metalSheet", "metal");
  for (const [x, z] of [[-20, 2], [-20, 13]]) { m.cylBox(x, z, 2.6, 15, 21, "metal"); m.deco({ type: "cyl", look: "paint", color: "9a9488", x, z, r: 2.6, y0: 15, y1: 21, seg: 20 }); m.deco({ type: "sphere", look: "paint", color: "9a9488", x, y: 21, z, r: 2.6, sy: 0.3 }); m.ladder(x + 2.6, z, 1, 0, 15, 21.5); m.spots.push([x, 21.6, z]); }
  m.spots.push([-14, 15, 6], [-12, 15, 18]);
  // quartiers d'habitation sur le pont (3 étages), héliport sur le toit
  const mk = m.mark();
  m.building({ x0: 6, z0: -20, x1: 24, z1: -6, floors: 3, fh: 3, look: "paint", color: "b8b0a0", doors: [{ side: "n", at: 0.3 }, { side: "w", at: 0.5 }], furnish: "office", roofAccess: true });
  m.liftSince(mk, D);
  m.deco({ type: "cyl", look: "paint", color: "2a2a2e", x: 15, z: -13, r: 6, y0: D + 9.02, y1: D + 9.05, seg: 32 }); m.deco({ type: "cyl", look: "paint", color: "e8c020", x: 15, z: -13, r: 5.3, y0: D + 9.05, y1: D + 9.07, seg: 32 });
  m.deco({ look: "paint", color: "e8e8e0", min: [13.2, D + 9.07, -15.5], max: [13.9, D + 9.09, -10.5] }); m.deco({ look: "paint", color: "e8e8e0", min: [16.1, D + 9.07, -15.5], max: [16.8, D + 9.09, -10.5] }); m.deco({ look: "paint", color: "e8e8e0", min: [13.9, D + 9.07, -13.35], max: [16.1, D + 9.09, -12.65] });
  m.sign(6.5, D + 2.3, -5.96, 14, D + 2.9, -5.93, "LOGEMENTS · CONSORTIUM PETRA", "c83a2a");
  // tour de forage (treillis), plancher de forage, deux paliers et échelle intérieure
  const DX = -2, DZ = 10; m.box(DX - 4.5, D, DZ - 4.5, DX + 4.5, D + 1.2, DZ + 4.5, "metalSheet", "metal", true, { color: "3a3a3e" });
  m.steps(DX - 4.5 - 4 * 0.36, DZ - 1, "x", 1, D, 1.2, 1.6, "metalSheet", "metal");
  for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) m.box(DX + dx - 0.25, D + 1.2, DZ + dz - 0.25, DX + dx + 0.25, 42, DZ + dz + 0.25, "metalSheet", "metal", false, { color: YEL });
  for (let y = D + 5; y < 42; y += 4) { m.deco({ look: "metalSheet", color: YEL, min: [DX - 3, y, DZ - 3.1], max: [DX + 3, y + 0.2, DZ - 2.9] }); m.deco({ look: "metalSheet", color: YEL, min: [DX - 3, y, DZ + 2.9], max: [DX + 3, y + 0.2, DZ + 3.1] }); m.deco({ look: "metalSheet", color: YEL, min: [DX - 3.1, y, DZ - 3], max: [DX - 2.9, y + 0.2, DZ + 3] }); m.deco({ look: "metalSheet", color: YEL, min: [DX + 2.9, y, DZ - 3], max: [DX + 3.1, y + 0.2, DZ + 3] }); }
  for (const y of [22, 32]) { m.box(DX - 2.8, y - 0.2, DZ - 2.8, DX + 2.8, y, DZ + 2.8, "fence", "metal", true, { color: "6a6e74" }); m.spots.push([DX, y, DZ - 1.5]); }
  m.box(DX + 2.9, D + 1.2, DZ + 1.0, DX + 3.0, 32, DZ + 2.2, "metalSheet", "metal", false, { color: YEL }); m.ladder(DX + 3.0, DZ + 1.6, 1, 0, D + 1.2, 32);
  m.deco({ look: "paint", color: "2a2a2e", min: [DX - 2, 42, DZ - 2], max: [DX + 2, 43.5, DZ + 2] }); m.deco({ type: "sphere", look: "light", color: "ff2a1a", x: DX, y: 44, z: DZ, r: 0.35 });
  m.deco({ type: "cyl", look: "metalSheet", color: "4a4a4e", x: DX, z: DZ, r: 0.25, y0: D + 1.2, y1: 30, seg: 8 }); // train de tiges
  m.spots.push([DX + 1.5, D + 1.2, DZ + 1.5]);
  // torchère : bras en treillis au-dessus de la mer et flamme (dessinée par le jeu, voir theme.flares)
  m.deco({ type: "cyl", look: "metalSheet", color: "3a3230", x: 54, z: -2, r: 0.7, y0: 29, y1: 31, seg: 12 });
  // grues sur piédestal
  for (const [x, z, dir] of [[21, 17, -1], [-22, -17.5, 1]]) {
    m.cylBox(x, z, 1.3, D, D + 7, "metal"); m.deco({ type: "cyl", look: "paint", color: YEL, x, z, r: 1.3, y0: D, y1: D + 7, seg: 16 });
    m.box(x - 2, D + 7, z - 1.6, x + 2, D + 9.6, z + 1.6, "paint", "metal", true, { color: YEL }); m.ladder(x + 2 * dir, z, dir, 0, D, D + 9.6);
    m.deco({ look: "paint", color: YEL, min: [Math.min(x, x + dir * 26) , D + 9.6, z - 0.4], max: [Math.max(x, x + dir * 26), D + 10.4, z + 0.4] });
    m.deco({ type: "sphere", look: "light", color: "ff2a1a", x: x + dir * 26, y: D + 10.6, z, r: 0.25 }); m.spots.push([x, D + 9.6, z]);
  }
  // conteneurs, tuyauteries, caisses, bidons sur le pont principal
  for (const [x0, z0, x1, z1, col, h] of [[-4, -20, 2, -17.5, "2f5f8a", 2.59], [-4, -17.5, 2, -15, "9c2f24", 2.59], [-4, -20, 2, -17.5, "6d6f73", 5.18], [10, 2, 22.2, 4.44, "2e6b45", 2.59], [10, 6, 16, 8.44, "b5762a", 2.59]])
    m.box(x0, D + (h > 2.6 ? 2.59 : 0), z0, x1, D + h, z1, "metalSheet", "metal", true, { color: col });
  m.ladder(2, -18.75, 1, 0, D, D + 5.18); m.spots.push([-1, D + 5.18, -18.7], [16, D + 2.59, 3.2]);
  for (const z of [-3.5, -1.5]) { m.cylBoxLying(-6, D + 0.55, z, 0.5, 26, "x", "metal"); m.deco({ type: "cyl", look: "paint", color: z < -2 ? "8a2a22" : "5a5e64", x: -6, y: D + 0.55, z, r: 0.5, len: 26, axis: "x", seg: 12 }); }
  for (const [x, z, l] of [[8, 14, 0], [9.2, 14, 0], [8.6, 14, 1], [-24, 16, 0], [-22.8, 16, 0], [22, -2, 0], [12, 19, 0], [12, 17.8, 0]]) m.crate(x, z, (D + l * 1.1) / 1.1);
  for (const [x, z] of [[4, 18], [5, 18.8], [-24.5, 8], [24.5, 12], [-10, -20.5]]) m.barrels.push({ id: "g" + (++m.ng), x, z, y: D });
  for (const [x, z, ax] of [[-14, -12, true], [18, 12, false]]) m.barriers.push({ id: "b" + (++m.nb), x, z, alongX: ax, y: D });
  m.sign(-25.95, D + 1.6, -4, -25.92, D + 2.6, 4, "DANGER · GAZ INFLAMMABLE", "e8c020");
  // passerelle vers la plateforme satellite (au nord) et la plateforme
  m.box(-1.6, D - 0.3, 22, 1.6, D, 34, "fence", "metal", true, { color: "6a6e74" }); rail(-1.7, 22, -1.6, 34, D); rail(1.6, 22, 1.7, 34, D);
  m.box(-11, D - 0.4, 34, 11, D, 47, "metalSheet", "metal", true, { color: "4a4640" });
  rail(-11, 46.9, 11, 47, D); rail(-11, 34, -1.7, 34.1, D); rail(1.7, 34, 11, 34.1, D); rail(-11, 34, -10.9, 47, D); rail(10.9, 34, 11, 47, D);
  for (const [x, z] of [[-9, 36], [9, 36], [-9, 45], [9, 45]]) { m.cylBox(x, z, 1, 0, D - 0.4, "metal"); m.deco({ type: "cyl", look: "paint", color: "7a5a2a", x, z, r: 1, y0: -2, y1: D - 0.4, seg: 12 }); }
  const mk2 = m.mark(); m.building({ x0: -9, z0: 39, x1: -1, z1: 46, floors: 1, fh: 3.2, look: "metalSheet", color: "8a96a0", doors: [{ side: "s", at: 0.5 }, { side: "e", at: 0.5 }], roofAccess: true }); m.liftSince(mk2, D);
  m.box(3, D, 40, 7, D + 2.2, 44, "metalSheet", "metal", true, { color: "8a2a22" }); m.deco({ type: "cyl", look: "metalSheet", color: "5a5e64", x: 5, z: 42, r: 0.5, y0: D + 2.2, y1: D + 4.5, seg: 10 }); // tête de puits
  m.spots.push([5, D + 2.2, 42], [8, D, 37], [-5, D + 3.2, 42]);
  // projecteurs et feux d'obstacle rouges
  m.lights.push({ x: 0, y: D + 8, z: 0, i: 30, d: 34, c: "ffd8a0" }, { x: 15, y: D + 11, z: -13, i: 16, d: 18, c: "ffe2c0" }, { x: 0, y: D + 6, z: 40, i: 14, d: 16, c: "ffc890" });
  for (const [x, y, z] of [[-26, D + 1.2, -22], [26, D + 1.2, -22], [-26, D + 1.2, 22], [26, D + 1.2, 22], [6, D + 9.2, -20], [24, D + 9.2, -6]]) m.deco({ type: "sphere", look: "light", color: "ff2a1a", x, y, z, r: 0.18 });
  // apparitions : ponts, réservoirs, quartiers, satellite
  for (const p of [[-20, D, -14], [-10, D, -8], [0, D, -10], [8, D, 0], [20, D, 8], [-18, D, 10], [-6, D, 18], [18, D, 18], [-20, 15, 8], [-14, 15, 18], [-14, 4.5, -32], [-6, 4.5, -26], [0, D, 40], [-6, D, 36], [8, D, 45], [12, D + 3, -10], [20, D + 6, -16], [14, D + 9, -9]]) m.spawns.push(p);
  m.save();
}

fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const ALL = { forest, mall, city, village, nuclear, airport, nightParking, war, postApo, cemetery, farm, harbor, construction, decharge, lune, train, plateforme };
for (const [k, f] of Object.entries(ALL)) if (!only.length || only.includes(k)) f();
