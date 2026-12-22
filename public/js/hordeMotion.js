// Une horloge commune aux zombies, avancée par les ticks du serveur.
// Les événements de dégâts et d'inventaire ne la font pas avancer.
export class HordeClock {
  receive(stamp, now) {
    if (stamp == null || (stamp === 0 && this.tick == null)) return false; // avant la première vague ou ancien serveur
    if (this.tick != null) {
      const diff = (stamp - this.tick) | 0;
      if (diff <= 0) return false;
      this.tick += diff;
      const jitter = Math.max(0, now - this.received - diff);
      this.margin += (Math.min(85, jitter) - this.margin) * (jitter > this.margin ? 0.7 : 0.035);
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
    const wanted = Math.min(this.tick + 35, now - this.offset - 65 - this.margin);
    if (this.view == null || wanted - this.view > 350) this.view = wanted;
    // Après un paquet retardé on rattrape progressivement, jamais à reculons.
    this.view = Math.max(this.view, Math.min(wanted, this.view + dt * 1350));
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
    const k = span ? Math.max(0, Math.min((view - a.t) / span, span <= 100 ? 1.45 : 1)) : 1;
    dest.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * Math.min(1, k), a.z + (b.z - a.z) * k);
    const turn = b.ry - a.ry;
    ry = a.ry + Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, k);
  }
  // Même après une longue image ou une rafale réseau, limiter le saut visuel.
  const step = 16 * Math.min(dt, 0.12), d2 = pos.distanceToSquared(dest); // 16 m/s au plus, sur le temps réel écoulé
  if (d2 > step * step) pos.lerp(dest, step / Math.sqrt(d2)); else pos.copy(dest);
  const dr = ry - root.rotation.y;
  root.rotation.y += Math.atan2(Math.sin(dr), Math.cos(dr)) * Math.min(1, dt * 32);
}
