// Résolution dynamique : baisse la définition de la 3D quand les images ralentissent, puis la remonte.
// Agressivité : fps = seuil sous lequel on baisse, wait = temps passé sous ce seuil (ms), step = taille du pas, min = plancher.
export const DYN = {
  low:    { label: "Douce",   fps: 45,  wait: 2500, step: 0.1,  min: 0.7 },
  medium: { label: "Moyenne", fps: 52,  wait: 1500, step: 0.1,  min: 0.6 },
  high:   { label: "Forte",   fps: 85,  wait: 700,  step: 0.1,  min: 0.5 },
  ultra:  { label: "Extrême", fps: 120, wait: 300,  step: 0.15, min: 0.5 },
};
const round = x => Math.round(x * 100) / 100;
export class DynRes {
  constructor() { this.reset(); }
  reset() { this.scale = 1; this.slow = this.fast = this.sum = this.n = 0; this.before = this.up = 0; this.from = 1; this.hold = 0; this.useless = 20000; this.climb = 4000; this.sinceUp = 1e9; }
  /** Une image de plus. cap : plafond d'images (0 = illimité). Renvoie true si la définition change. */
  step(ms, cap, level) {
    const o = DYN[level] || DYN.medium, dt = Math.min(ms, 100), tgt = cap ? 1000 / Math.min(cap, 240) : 0;
    this.sinceUp += dt; if (this.hold > 0) { this.hold -= dt; return false; }
    // jamais plus exigeant que le plafond choisi : à 30 images/s voulues, une image de 33 ms est normale
    const limit = Math.max(1000 / o.fps, tgt * 1.35);
    this.sum += dt; this.n++;
    if (dt > limit) { this.slow += dt; this.fast = 0; } else if (dt < Math.max(limit * 0.92, tgt * 1.08)) { this.fast += dt; this.slow = Math.max(0, this.slow - dt); }
    if (this.slow > o.wait) {
      const mean = this.sum / this.n; this.slow = this.sum = this.n = 0;
      if (this.up) { // essai vers le haut : gardé s'il ne ralentit rien, on continue jusqu'à la pleine définition
        const cost = mean > this.up * 1.06;
        if (!cost && this.scale < 1) { this.up = mean; this.from = this.scale; this.scale = round(Math.min(1, this.scale + o.step)); return true; }
        const back = cost && this.scale !== this.from; if (cost) this.scale = this.from;
        this.up = this.before = 0; this.hold = this.useless; this.useless = Math.min(120000, this.useless * 2); return back;
      }
      if ((this.before && mean > this.before * 0.96) || this.scale <= o.min) { // moins de pixels n'a rien changé (processeur, écran), ou plancher atteint : on essaie de rendre la netteté
        this.up = mean; this.before = 0; this.from = this.scale; this.scale = round(Math.min(1, this.scale + o.step)); return this.scale !== this.from;
      }
      if (this.sinceUp < 6000) this.climb = Math.min(60000, this.climb * 2); // remontée trop tôt : la prochaine attendra plus longtemps
      this.before = mean; this.from = this.scale; this.scale = round(Math.max(o.min, this.scale - o.step)); return true;
    }
    if (this.fast > this.climb) {
      this.fast = this.slow = this.sum = this.n = 0; this.before = this.up = 0;
      if (this.scale < 1) { this.scale = round(Math.min(1, this.scale + o.step)); this.sinceUp = 0; return true; }
      this.climb = 4000;
    }
    return false;
  }
}
