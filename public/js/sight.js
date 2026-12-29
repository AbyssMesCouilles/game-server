// Les volumes de collision invisibles, les cloisons destructibles et les vitres
// n'occultent rien. Les plans traversent uniquement des boîtes opaques du décor.
const SOLID = new Set(["paint", "plaster", "tile", "concrete", "wood", "woodDark", "brick", "metalSheet", "metal", "stone"]);
const MARGIN = .16; // toutes les positions de la caméra dans ce cube sont valides

function wall(lo, hi, axis, door = null) {
  const u = (axis + 1) % 3, v = (axis + 2) % 3;
  return {
    p: (lo[axis] + hi[axis]) * .5, half: (hi[axis] - lo[axis]) * .5,
    a: lo[u] + .008, b: hi[u] - .008, c: lo[v] + .008, d: hi[v] - .008,
    area: (hi[u] - lo[u]) * (hi[v] - lo[v]), door,
    sign: 0, sa: 0, sb: 0, sc: 0, sd: 0
  };
}

// Enveloppe de toutes les droites joignant le cube de la caméra aux bords du mur.
// Les pentes extrêmes permettent de réutiliser la projection sans trou aux angles.
function lower(x, d) { x += MARGIN; return x / (x > 0 ? d - MARGIN : d + MARGIN); }
function upper(x, d) { x -= MARGIN; return x / (x > 0 ? d + MARGIN : d - MARGIN); }
function project(rows, x, y, z) {
  for (let i = 0; i < rows.length; i++) {
    const w = rows[i], dx = w.p - x, d = Math.abs(dx);
    w.sign = d < w.half + MARGIN + .32 ? 0 : dx < 0 ? -1 : 1;
    if (!w.sign) continue;
    w.sa = lower(w.a - y, d); w.sb = upper(w.b - y, d);
    w.sc = lower(w.c - z, d); w.sd = upper(w.d - z, d);
  }
}

function blocked(rows, x, y, z, rx, ry, rz) {
  for (let i = 0; i < rows.length; i++) {
    const w = rows[i], t = (x - w.p) * w.sign;
    if (t <= rx || (w.door && (w.door.target || w.door.a))) continue;
    // Le volume entier, marges comprises, doit être dans les quatre demi-espaces.
    if (y - ry < w.a + w.sa * t + Math.abs(w.sa) * rx || y + ry > w.b + w.sb * t - Math.abs(w.sb) * rx) continue;
    if (z - rz >= w.c + w.sc * t + Math.abs(w.sc) * rx && z + rz <= w.d + w.sd * t - Math.abs(w.sd) * rx) return true;
  }
  return false;
}

export class RoomSight {
  constructor(map, doors) {
    this.rows = [[], [], []]; this.x = Infinity; this.y = this.z = 0;
    this.generation = 0;
    for (const b of map.boxes || []) {
      if (b.hidden || b.pass || b.brk || !SOLID.has(b.look)) continue;
      const a = b.min, h = b.max, x = h[0] - a[0], y = h[1] - a[1], z = h[2] - a[2];
      if (y < 1 && x >= 2 && z >= 2) this.rows[1].push(wall(a, h, 1));
      else if (y >= 1.7 && x < 1 && z >= 1.35) this.rows[0].push(wall(a, h, 0));
      else if (y >= 1.7 && z < 1 && x >= 1.35) this.rows[2].push(wall(a, h, 2));
    }
    // Le battant est moins large que le cadre. Dès qu'il bouge, laisser tout le passage libre.
    this.doors = [];
    if (doors) for (const D of doors.values()) {
      const { x, y = 0, z, ax } = D.d, u = ax === "x" ? D.pw * .5 : .03, v = ax === "x" ? .03 : D.pw * .5;
      const i = ax === "x" ? 2 : 0;
      this.rows[i].push(wall([x - u, y + .02, z - v], [x + u, y + .02 + D.ph, z + v], i, D));
      this.doors.push({ D, open: false });
    }
    for (const r of this.rows) r.sort((a,b) => b.area - a.area);
  }
  update({ x, y, z }) {
    for (let i = 0; i < this.doors.length; i++) {
      const q = this.doors[i], open = !!(q.D.target || q.D.a);
      if (open !== q.open) { q.open = open; this.generation++; }
    }
    if (Math.abs(x - this.x) < MARGIN && Math.abs(y - this.y) < MARGIN && Math.abs(z - this.z) < MARGIN) return;
    this.x = x; this.y = y; this.z = z; this.generation++;
    project(this.rows[0], x, y, z); project(this.rows[1], y, z, x); project(this.rows[2], z, x, y);
  }
  hidden(x, y, z, rx, ry, rz) {
    return blocked(this.rows[1], y, z, x, ry, rz, rx) ||
      blocked(this.rows[0], x, y, z, rx, ry, rz) || blocked(this.rows[2], z, x, y, rz, rx, ry);
  }
}
