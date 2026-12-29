// Braquage : où l'on peut marcher dans un lieu, et le chemin d'un point à un autre. Le relevé des sols (long) est fait une fois
// par l'outil tools/heist/build.cjs et enregistré avec le lieu ; le serveur ne fait que le relire et chercher des chemins.
const R = 0.29, HAUT = 1.82, MARCHE = 0.46, CELL = 0.35;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Relevé des sols praticables : { cell, half, runs: [j, i0, n, y×100, …] }. M : carte du serveur (boîtes avec near). seeds : points de départ. */
function releve(M, seeds) {
  const H = M.half, N = Math.floor(2 * H / CELL) + 1, at = i => i * CELL - H, cells = new Map(), nodes = [];
  const boxes = M.boxes.filter(b => !b.door && !(b.pass && b.max[1] - b.min[1] > 60));
  const G = 2, W = Math.ceil(2 * H / G) + 2, grid = Array.from({ length: W * W }, () => []);
  const gi = v => clamp(Math.floor((v + H) / G) + 1, 0, W - 1);
  for (const b of boxes) for (let i = gi(b.min[0] - 0.5); i <= gi(b.max[0] + 0.5); i++) for (let j = gi(b.min[2] - 0.5); j <= gi(b.max[2] + 0.5); j++) grid[j * W + i].push(b);
  const touch = (b, x, z, r) => (x - clamp(x, b.min[0], b.max[0])) ** 2 + (z - clamp(z, b.min[2], b.max[2])) ** 2 < r * r;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = at(i), z = at(j); if (Math.abs(x) > H - R || Math.abs(z) > H - R) continue;
    const near = grid[gi(z) * W + gi(x)].filter(b => touch(b, x, z, R)), here = near.filter(b => touch(b, x, z, 0.12));
    const ys = new Set(here.map(b => b.max[1])); if (!M.inHole(x, z)) ys.add(0);
    for (const y of ys) {
      if (near.some(b => b.max[1] > y + MARCHE && b.min[1] < y + HAUT)) continue;
      if (here.some(b => b.max[1] > y + 1e-6 && b.max[1] <= y + MARCHE)) continue; // une marche plus haute au même endroit
      const n = { i, j, y, id: nodes.length }; nodes.push(n); const k = j * N + i; let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(n);
    }
  }
  const from = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? [] : cells.get(j * N + i) || []);
  const start = []; for (const [x, y, z] of seeds) { let best = null, d = 1.2; const ci = Math.round((x + H) / CELL), cj = Math.round((z + H) / CELL);
    for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) for (const n of from(ci + u, cj + v)) { const e = Math.hypot(u, v) * CELL + Math.abs(n.y - y); if (e < d) { d = e; best = n; } }
    if (best) start.push(best); }
  const seen = new Set(start), todo = [...start];
  while (todo.length) { const a = todo.pop(); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (u || v) for (const b of from(a.i + u, a.j + v)) if (!seen.has(b) && Math.abs(b.y - a.y) <= MARCHE) { seen.add(b); todo.push(b); } }
  const keep = [...seen].sort((a, b) => a.j - b.j || a.y - b.y || a.i - b.i), runs = [];
  for (let k = 0; k < keep.length;) { const a = keep[k]; let n = 1; while (k + n < keep.length && keep[k + n].j === a.j && Math.abs(keep[k + n].y - a.y) < 1e-6 && keep[k + n].i === a.i + n) n++; runs.push(a.j, a.i, n, Math.round(a.y * 100)); k += n; }
  return { cell: CELL, half: H, runs };
}

class Nav {
  constructor(d) {
    this.c = d.cell; this.h = d.half; this.N = Math.floor(2 * d.half / d.cell) + 1;
    let n = 0; for (let k = 2; k < d.runs.length; k += 4) n += d.runs[k];
    this.n = n; this.I = new Int16Array(n); this.J = new Int16Array(n); this.Y = new Float32Array(n); this.head = new Int32Array(this.N * this.N).fill(-1); this.next = new Int32Array(n).fill(-1);
    let id = 0; for (let k = 0; k < d.runs.length; k += 4) for (let u = 0; u < d.runs[k + 2]; u++, id++) { const i = d.runs[k + 1] + u, j = d.runs[k], q = j * this.N + i; this.I[id] = i; this.J[id] = j; this.Y[id] = d.runs[k + 3] / 100; this.next[id] = this.head[q]; this.head[q] = id; }
    this.wall = new Uint8Array(n); // nombre de voisins manquants : les gardes marchent au milieu, pas en rasant les murs
    for (let a = 0; a < n; a++) { let m = 0; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if ((u || v) && this.at(this.I[a] + u, this.J[a] + v, this.Y[a]) < 0) m++; this.wall[a] = m; }
    this.G = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n); this.stamp = 0; this.heapN = new Int32Array(n * 2 + 8); this.heapF = new Float32Array(n * 2 + 8);
  }
  X(a) { return this.I[a] * this.c - this.h; } Z(a) { return this.J[a] * this.c - this.h; }
  /** Case voisine au même niveau (marches comprises), -1 sinon. */
  at(i, j, y, m = MARCHE) { if (i < 0 || j < 0 || i >= this.N || j >= this.N) return -1; for (let a = this.head[j * this.N + i]; a >= 0; a = this.next[a]) if (Math.abs(this.Y[a] - y) <= m) return a; return -1; }
  nearest(x, y, z, r = 3) {
    const i = Math.round((x + this.h) / this.c), j = Math.round((z + this.h) / this.c), R0 = Math.ceil(r / this.c); let best = -1, bd = Infinity;
    for (let k = 0; k <= R0; k++) { if (best >= 0 && k * this.c > bd) break;
      for (let u = -k; u <= k; u++) for (let v = -k; v <= k; v++) { if (Math.max(Math.abs(u), Math.abs(v)) !== k || i + u < 0 || j + v < 0 || i + u >= this.N || j + v >= this.N) continue;
        for (let a = this.head[(j + v) * this.N + i + u]; a >= 0; a = this.next[a]) { const d = Math.hypot(this.X(a) - x, this.Z(a) - z) + Math.abs(this.Y[a] - y) * 2; if (d < bd && Math.abs(this.Y[a] - y) < 2.2) { bd = d; best = a; } } } }
    return best;
  }
  /** Peut-on aller tout droit de a à b, à plat (sans traverser un socle ni un gradin) ? */
  direct(ax, ay, az, bx, by, bz) {
    const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / (this.c * 0.6)); let y = ay;
    for (let k = 1; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, a = this.at(Math.round((x + this.h) / this.c), Math.round((z + this.h) / this.c), y); if (a < 0 || Math.abs(this.Y[a] - ay) > 0.08) return false; y = this.Y[a]; }
    return Math.abs(y - by) < MARCHE;
  }
  /** Chemin lissé [[x, y, z], …] (sans le point de départ), ou null. max : cases explorées au plus. */
  path(ax, ay, az, bx, by, bz, max = 60000) {
    const s = this.nearest(ax, ay, az), e = this.nearest(bx, by, bz); if (s < 0 || e < 0) return null;
    const { I, J, Y, G, from, mark, heapN, heapF, wall, c } = this, st = ++this.stamp, ei = I[e], ej = J[e]; let hn = 0, seen = 0;
    const push = (a, f) => { let k = hn++; while (k > 0) { const p = (k - 1) >> 1; if (heapF[p] <= f) break; heapF[k] = heapF[p]; heapN[k] = heapN[p]; k = p; } heapF[k] = f; heapN[k] = a; };
    const pop = () => { const top = heapN[0], f = heapF[--hn], a = heapN[hn]; let k = 0; for (;;) { let q = 2 * k + 1; if (q >= hn) break; if (q + 1 < hn && heapF[q + 1] < heapF[q]) q++; if (heapF[q] >= f) break; heapF[k] = heapF[q]; heapN[k] = heapN[q]; k = q; } heapF[k] = f; heapN[k] = a; return top; };
    const est = a => { const u = Math.abs(I[a] - ei), v = Math.abs(J[a] - ej); return (Math.max(u, v) + 0.414 * Math.min(u, v)) * c; };
    const done = this.done ||= new Int32Array(this.n);
    G[s] = 0; from[s] = -1; mark[s] = st; push(s, est(s)); let ok = s === e;
    while (hn && !ok) {
      const a = pop(); if (done[a] === st) continue; done[a] = st; if (a === e) { ok = true; break; } if (++seen > max) break;
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (u || v) {
        const b = this.at(I[a] + u, J[a] + v, Y[a]); if (b < 0 || done[b] === st) continue;
        if (u && v && (this.at(I[a] + u, J[a], Y[a]) < 0 || this.at(I[a], J[a] + v, Y[a]) < 0)) continue; // pas de coin coupé
        const g = G[a] + (u && v ? 1.414 : 1) * c * (1 + wall[b] * 0.09) + Math.abs(Y[b] - Y[a]) * 0.4 + (Math.abs(Y[b] - Y[a]) > 0.3 ? 1.6 : 0);
        if (mark[b] === st && G[b] <= g) continue;
        if (hn >= heapN.length - 4) continue;
        mark[b] = st; G[b] = g; from[b] = a; push(b, g + est(b));
      }
    }
    if (!ok) return null;
    const raw = []; for (let a = e; a >= 0; a = from[a]) raw.push([this.X(a), Y[a], this.Z(a)]); raw.reverse();
    const out = []; let k = 0, p = [ax, ay, az];
    while (k < raw.length - 1) { // tirer la corde : on garde le point le plus loin atteignable tout droit
      let q = Math.min(raw.length - 1, k + 40);
      while (q > k + 1 && !(Math.abs(raw[q][1] - p[1]) < 0.02 && this.direct(p[0], p[1], p[2], raw[q][0], raw[q][1], raw[q][2]))) q--;
      p = raw[q]; out.push([+p[0].toFixed(2), +p[1].toFixed(2), +p[2].toFixed(2)]); k = q;
    }
    if (!out.length) out.push(raw[raw.length - 1]);
    return out;
  }
  random(rnd, y = null, near = null, r = 1e9) { for (let k = 0; k < 40; k++) { const a = Math.floor(rnd() * this.n); if (this.wall[a] > 1 || (y != null && Math.abs(this.Y[a] - y) > 0.5)) continue; if (near && Math.hypot(this.X(a) - near[0], this.Z(a) - near[2]) > r) continue; return [this.X(a), this.Y[a], this.Z(a)]; } return null; }
}
const cache = new Map();
/** Relevé d'un lieu, relu une seule fois par serveur. */
Nav.of = M => { let n = cache.get(M.id); if (!n) cache.set(M.id, n = new Nav(M.data.heist.nav)); return n; };
module.exports = { Nav, releve };
