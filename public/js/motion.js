// Chaque joueur a sa propre horloge. Les impacts, les changements d'arme et
// les mises à jour des autres joueurs ne doivent jamais déplacer cette horloge.
const BASE = 110, MAX = 300, STEP = 50;
export function resetMotion(r, p, now) {
  r.snaps = [{ t: now, x: p.x, y: p.y, z: p.z, ry: p.ry ?? r.state.ry }];
  r.lastTs = r.state.ts;
  r.offset = r.viewTs = r.playhead = null;
  r.delay = BASE;
  r.need = BASE - 20;
  r.last.copy(r.char.root.position);
}

export function addMotion(r, p, now) {
  const snaps = r.snaps, last = snaps[snaps.length - 1];
  if (p.ts === r.lastTs) return;
  if (r.lastTs != null && p.ts < r.lastTs) resetMotion(r, p, now); // horloge 32 bits
  const offset = now - p.ts;
  r.offset = r.offset == null ? offset : Math.min(offset, r.offset + 1);
  r.lastTs = p.ts;
  const t = p.ts + r.offset;
  if (snaps !== r.snaps || t <= last.t) return;
  const prev = snaps[snaps.length - 2];
  const idle = prev && prev.x === last.x && prev.y === last.y && prev.z === last.z;
  // Les paquets de présence d'un joueur immobile ne sont pas de la gigue.
  if (idle && t - last.t > 120) snaps.push({ ...last, t: t - STEP });
  else if (!idle && t - last.t < 600) {
    const gap = Math.min(MAX - 20, now - last.t);
    r.need += (gap - r.need) * (gap > r.need ? 0.65 : 0.04);
  }
  snaps.push({ t, x: p.x, y: p.y, z: p.z, ry: p.ry });
  if (snaps.length > 40) snaps.splice(0, snaps.length - 40);
}

export function sampleMotion(r, now, dt, out) {
  // Ne jamais rejouer les positions à l'envers en augmentant la marge.
  const want = Math.min(MAX, Math.max(BASE, r.need + 20));
  r.delay += (want - r.delay) * Math.min(1, dt * (want > r.delay ? 4 : 1));
  const t = r.playhead = Math.max(r.playhead ?? -Infinity, now - r.delay);
  const s = r.snaps;
  let i = s.length - 1;
  while (i > 1 && s[i - 1].t > t) i--;
  const b = s[i], a = s[Math.max(0, i - 1)], span = b.t - a.t;
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  // Un envoi forcé juste après un autre peut donner une vitesse aberrante.
  // N'extrapoler que les pas plausibles, au plus 85 ms et 80 cm.
  const extra = span >= 16 && span <= 160 && t > b.t
    ? Math.min(85, 0.8 * span / (Math.sqrt(dx*dx + dy*dy + dz*dz) || 1)) : 0;
  const k = span > 0 ? Math.max(0, Math.min(t - a.t, span + extra)) / span : 1;
  out.set(a.x + dx*k, a.y + dy*k, a.z + dz*k);
  r.viewTs = r.offset == null ? null : Math.round(a.t + span * k - r.offset) >>> 0;
  return b.ry;
}
