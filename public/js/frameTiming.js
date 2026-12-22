// Le plafond fixe une cadence. Une image tardive ne doit jamais entraîner
// un deuxième rendu immédiat. Rattraper au plus 5 % d'un intervalle par image.
export function nextDeadline(due, now, interval) {
  return Math.max(due + interval, now + interval * 0.95);
}

// Fenêtre de cinq secondes, quelle que soit la limite d'images. Le compteur
// conserve les temps réels (attente comprise) et trie seulement les durées
// distinctes, à la microseconde, lors du rafraîchissement de l'ATH.
export class FrameWindow {
  constructor(capacity = 16384) {
    this.times = new Float64Array(capacity);
    this.durations = new Float64Array(capacity);
    this.counts = new Map();
    this.clear();
  }
  clear() {
    this.head = this.size = 0;
    this.counts.clear();
  }
  push(now, ms) {
    const cap = this.times.length;
    while (this.size && now - this.times[this.head] >= 5000) {
      const old = this.durations[this.head], count = this.counts.get(old);
      if (count === 1) this.counts.delete(old);
      else this.counts.set(old, count - 1);
      this.head = (this.head + 1) % cap;
      this.size--;
    }
    if (this.size === cap) {
      const times = new Float64Array(cap * 2), durations = new Float64Array(cap * 2);
      for (let i = 0; i < cap; i++) {
        times[i] = this.times[(this.head + i) % cap];
        durations[i] = this.durations[(this.head + i) % cap];
      }
      this.times = times; this.durations = durations; this.head = 0;
    }
    const i = (this.head + this.size) % this.times.length, us = Math.round(ms * 1000);
    this.times[i] = now; this.durations[i] = us;
    this.counts.set(us, (this.counts.get(us) || 0) + 1);
    this.size++;
  }
  lowFps() {
    if (this.size < 100) return "—";
    const n = Math.ceil(this.size / 100);
    let left = n, total = 0;
    for (const us of [...this.counts.keys()].sort((a, b) => b - a)) {
      const take = Math.min(left, this.counts.get(us));
      total += take * us; left -= take;
      if (!left) break;
    }
    return total > 0 ? Math.round(1e6 * n / total) : "—";
  }
}
