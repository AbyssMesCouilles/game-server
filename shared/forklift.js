// Chariot élévateur (Port, Conteneur) : géométrie partagée par le serveur et le jeu.
// Repère : position = centre du châssis au sol ; avant = (sin ry, cos ry) comme les joueurs. Le conteneur porté est
// posé en travers sur les fourches (son grand côté perpendiculaire à l'avant du chariot).
"use strict";
const BODY = { len: 3.0, wid: 1.5, h: 1.2 }; // châssis plein (le poste de conduite au-dessus reste ouvert : on peut viser le conducteur)
const FORK = { from: 1.5, to: 3.1, max: 3.2, speed: 0.8 }; // fourches : de l'avant du châssis à 3,1 m ; levée max (m) et vitesse (m/s)
const CARGO = { len: 6.06, wid: 2.44, h: 2.59 }; // conteneur de 20 pieds
const DRIVE = { fwd: 7, back: 3, acc: 4, wheelbase: 1.8, steer: 0.62 };
const SEAT = { back: 0.35, y: 0.95 }; // place du conducteur (en retrait du centre)

const fwd = ry => [Math.sin(ry), Math.cos(ry)];
/** Pose du conteneur porté par le chariot v ({ x, z, ry, fork }). */
function carryPose(v) { const [fx, fz] = fwd(v.ry), d = FORK.from + CARGO.wid / 2 + 0.05; return { x: v.x + fx * d, z: v.z + fz * d, ry: v.ry + Math.PI / 2, y: v.fork }; }
/** Les fourches sont-elles glissées sous le conteneur c ({ x, z, ry }) ? (de face, centrées, enfoncées) */
function underCargo(v, c) {
  const p = carryPose(v), da = Math.abs(Math.atan2(Math.sin(2 * (p.ry - c.ry)), Math.cos(2 * (p.ry - c.ry)))) / 2; // écart d'angle, au demi-tour près
  return Math.hypot(p.x - c.x, p.z - c.z) < 0.8 && da < 0.35;
}
/** Boîtes de collision (AABB) d'un rectangle orienté, découpé en n morceaux le long de son grand côté. */
function obbBoxes(cx, cz, ry, len, wid, y0, y1, n) {
  const ax = [Math.sin(ry), Math.cos(ry)], side = [Math.cos(ry), -Math.sin(ry)], out = [];
  for (let i = 0; i < n; i++) {
    const t = -len / 2 + (i + 0.5) * len / n, mx = cx + ax[0] * t, mz = cz + ax[1] * t, hl = len / n / 2, hw = wid / 2;
    const ex = Math.abs(ax[0]) * hl + Math.abs(side[0]) * hw, ez = Math.abs(ax[1]) * hl + Math.abs(side[1]) * hw;
    out.push({ min: [mx - ex, y0, mz - ez], max: [mx + ex, y1, mz + ez] });
  }
  return out;
}
/** Collisions du chariot (châssis) et du conteneur (posé ou porté). */
function bodyBoxes(v) { return obbBoxes(v.x, v.z, v.ry, BODY.len, BODY.wid, 0, BODY.h, 2); }
function cargoBoxes(c) { return obbBoxes(c.x, c.z, c.ry, CARGO.len, CARGO.wid, c.y || 0, (c.y || 0) + CARGO.h, 4); }
function seat(v) { const [fx, fz] = fwd(v.ry); return { x: v.x - fx * SEAT.back, y: SEAT.y, z: v.z - fz * SEAT.back }; }

module.exports = { BODY, FORK, CARGO, DRIVE, SEAT, carryPose, underCargo, obbBoxes, bodyBoxes, cargoBoxes, seat };
