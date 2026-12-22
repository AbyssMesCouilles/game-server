// Protocole 1. Les coordonnées sont arrondies comme dans les messages d'origine.
// Les entiers courts évitent l'encodage des décimales en float64 par MessagePack.
const q = (x, scale) => Math.round(x * scale);
function state(m) {
  return [m.ts, q(m.x, 1000), q(m.y, 1000), q(m.z, 1000), q(m.ry, 1000), q(m.pitch, 100), m.anim, q(m.lean, 10), 1];
}
function readState(m) {
  if (!Array.isArray(m)) return m || {};
  const k = m[8] === 1;
  return { ts: m[0], x: k ? m[1] / 1000 : m[1], y: k ? m[2] / 1000 : m[2], z: k ? m[3] / 1000 : m[3],
    ry: k ? m[4] / 1000 : m[4], pitch: k ? m[5] / 100 : m[5], anim: m[6], lean: k ? m[7] / 10 : m[7] };
}
function fire(o, dirs, charge, vt, stamp) {
  const a = [q(o.x, 1000), q(o.y, 1000), q(o.z, 1000), q(charge, 1000), vt, stamp];
  for (const d of dirs) a.push(q(d.x, 10000), q(d.y, 10000), q(d.z, 10000));
  return a;
}
function readFire(a) {
  if (!Array.isArray(a)) return a || {};
  if (a.length < 9 || a.length > 6 + 3 * 64 || a.length % 3) return null;
  const d = [];
  for (let i = 6; i < a.length; i += 3) d.push({ x: a[i] / 10000, y: a[i+1] / 10000, z: a[i+2] / 10000 });
  return { o: { x: a[0] / 1000, y: a[1] / 1000, z: a[2] / 1000 }, c: a[3] / 1000, vt: a[4], zt: a[5], d };
}
function shot({ sid, w, s, o, ends }) {
  const a = [sid, w, s, q(o.x, 100), q(o.y, 100), q(o.z, 100)];
  for (const e of ends) a.push(q(e.x, 100), q(e.y, 100), q(e.z, 100), e.h, e.m || "", e.mid || 0);
  return a;
}
function readShot(a) {
  if (!Array.isArray(a)) return a;
  const ends = [];
  for (let i = 6; i < a.length; i += 6) ends.push({ x: a[i] / 100, y: a[i+1] / 100, z: a[i+2] / 100, h: a[i+3], m: a[i+4], mid: a[i+5] });
  return { sid: a[0], w: a[1], s: a[2], o: { x: a[3] / 100, y: a[4] / 100, z: a[5] / 100 }, ends };
}
module.exports = { state, readState, fire, readFire, shot, readShot };
