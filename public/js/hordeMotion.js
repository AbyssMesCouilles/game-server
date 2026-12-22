// Une horloge commune aux zombies, avancée par les ticks du serveur.
// Les événements de dégâts et d'inventaire ne la font pas avancer.
export class HordeClock {
  receive(stamp, now) {
    if (stamp == null || (stamp === 0 && this.tick == null)) return false; // avant la première vague ou ancien serveur
    if (this.tick != null) {
      const diff = (stamp - this.tick) | 0;
      if (diff <= 0) return false;
      this.tick += diff;
      // Un serveur saturé espace aussi ses propres ticks. Cette pause était
      // invisible si le retard de transport restait constant.
      const elapsed = now - this.received;
      const gap = Math.max(0, elapsed - diff, Math.min(diff, elapsed) - 42);
      const desired = Math.min(85, gap);
      this.margin += (desired - this.margin) * (desired > this.margin ? 0.65 : 0.035);
    } else {
      this.tick = stamp;
      this.margin = 0;
    }
    this.received = now;
    this.offset = Math.min(now - this.tick, (this.offset ?? Infinity) + 0.4);
    return true;
  }
  sample(now, dt) {
    if (this.tick == null) return 0;
    const wanted = Math.min(this.tick + 70, now - this.offset - 65 - this.margin);
    if (this.view == null) this.view = wanted;
    // Rattrapage progressif. La simulation ne consomme pas le temps perdu
    // en une seule image, même si plusieurs états sont livrés ensemble.
    // Au-delà des états conservés, repartir dans la fenêtre réellement
    // disponible. Les positions affichées restent limitées par sampleZombie.
    if (wanted - this.view > 300) this.view = wanted - 90;
    const delta = wanted - this.view;
    if (delta > 0) {
      // Distinguer un blocage isolé d'une cadence durablement faible.
      const typical = this.frameTime ?? 0.016;
      const budget = Math.min(dt, Math.max(0.017, typical * 1.5)) * 1000;
      this.frameTime = typical * 0.8 + dt * 0.2;
      const rate = 1 + Math.min(0.45, Math.max(0, delta - budget) / 180);
      this.view += Math.min(delta, budget * rate);
    }
    return this.view;
  }
}

export function readZombie(s, p) {
  p.x = s.xy ? ((s.xy >>> 14) - 8192) / 100 : s.x;
  p.z = s.xy ? ((s.xy & 16383) - 8192) / 100 : s.z;
  p.y = s.y;
  p.ry = s.xy ? s.face * Math.PI / 127 : s.ry;
  return p;
}

export function recordZombie(o, tick) {
  const h = o.samples;
  if (h.length && h[h.length - 1].t === tick) return;
  const p = readZombie(o.s, h.length >= 10 ? h.shift() : {});
  p.t = tick;
  h.push(p);
}

export function sampleZombie(o, view, dt) {
  const h = o.samples, root = o.m.root, pos = root.position, dest = o.target;
  let ry;
  if (!h.length) {
    dest.set(o.s.x, o.s.y, o.s.z); ry = o.s.ry;
    dest.lerp(pos, Math.exp(-dt * 12));
  } else {
    let i = h.length - 1;
    while (i > 1 && h[i - 1].t > view) i--;
    const b = h[i], a = h[Math.max(0, i - 1)], span = b.t - a.t;
    // Décélérer pendant un trou au lieu de figer la horde d'un coup.
    // Garder l'extrapolation bornée, surtout après un recul ou une collision.
    let k = span ? Math.max(0, Math.min(1, (view - a.t) / span)) : 1;
    if (view > b.t && span >= 10 && span <= 110) {
      const lead = Math.min(70, view - b.t);
      k += Math.min(1.5, lead * (1 - lead / 140) / span);
    }
    dest.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * Math.min(1, k), a.z + (b.z - a.z) * k);
    const turn = b.ry - a.ry;
    ry = a.ry + Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, k);
  }
  // Même après une longue image ou une rafale réseau, limiter le saut visuel.
  const normalSpeed = o.T?.charge || (o.T?.speed ?? 4) * 1.4;
  const step = Math.min(16 * dt, Math.max(0.16, normalSpeed * dt)), d2 = pos.distanceToSquared(dest);
  if (d2 > step * step) pos.lerp(dest, step / Math.sqrt(d2)); else pos.copy(dest);
  const dr = ry - root.rotation.y;
  root.rotation.y += Math.atan2(Math.sin(dr), Math.cos(dr)) * Math.min(1, dt * 32);
}
