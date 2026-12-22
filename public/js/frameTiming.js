// Mesure du 1 % low sur une fenêtre glissante de 5 s, quelle que soit la cadence (même 10 000 images/s).
// Histogramme par pas de 10 µs : ajout et calcul en temps constant, sans tri ni allocation pendant la partie
// (avant : tri de 8 192 valeurs à chaque rafraîchissement du compteur, et fenêtre tronquée à 4 s au-delà de 2 000 FPS).
const BIN = 0.01, BINS = 5000; // 10 µs × 5 000 = 50 ms ; au-delà : dernière case (la somme exacte est gardée)
const binOf = ms => Math.min(BINS, (ms / BIN) | 0);

export class FrameWindow {
  constructor(span = 5000) {
    this.span = span; this.cap = 4096;
    this.t = new Float64Array(this.cap); this.d = new Float64Array(this.cap);
    this.cnt = new Uint32Array(BINS + 1); this.sum = new Float64Array(BINS + 1);
    this.clear();
  }
  clear() { this.head = 0; this.size = 0; this.top = 0; this.cnt.fill(0); this.sum.fill(0); }
  push(now, ms) {
    while (this.size && now - this.t[this.head] >= this.span) {
      const b = binOf(this.d[this.head]);
      if (--this.cnt[b] === 0) this.sum[b] = 0; else this.sum[b] -= this.d[this.head];
      this.head = (this.head + 1) % this.cap; this.size--;
    }
    if (this.size === this.cap) this.grow();
    const i = (this.head + this.size) % this.cap, b = binOf(ms);
    this.t[i] = now; this.d[i] = ms; this.size++;
    this.cnt[b]++; this.sum[b] += ms; if (b > this.top) this.top = b;
  }
  grow() {
    const cap = this.cap * 2, t = new Float64Array(cap), d = new Float64Array(cap);
    for (let i = 0; i < this.size; i++) { const j = (this.head + i) % this.cap; t[i] = this.t[j]; d[i] = this.d[j]; }
    this.t = t; this.d = d; this.cap = cap; this.head = 0;
  }
  /** FPS moyen des 1 % d'images les plus lentes de la fenêtre (« — » tant qu'il y a moins de 100 images). */
  lowFps() {
    if (this.size < 100) return "—";
    const n = Math.ceil(this.size / 100); let left = n, ms = 0, b = this.top;
    while (b > 0 && !this.cnt[b]) b--;
    this.top = b;
    for (; b >= 0 && left > 0; b--) {
      const c = this.cnt[b]; if (!c) continue;
      if (c <= left) { ms += this.sum[b]; left -= c; } else { ms += this.sum[b] / c * left; left = 0; }
    }
    return ms > 0 ? Math.round(1000 * n / ms) : "—";
  }
}
