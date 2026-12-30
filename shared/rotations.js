// Décisions partagées entre les deux côtés. Les distances sont en mètres.
const { weapons } = require("./weapons.json");
const builds = new Set(["rot_mousse", "rot_tremplin", "rot_courant", "rot_rail"]);
const anchors = new Set(["rot_grappin", "rot_liane", "rot_mur", "rot_mousse", "rot_rail"]);
const pads = new Set(["rot_tremplin", "rot_courant"]);
const foam = { radius: 1.32, height: .35 };
function spec(k, fx = {}) {
  const d = weapons[k], r = d.rotation;
  const duration = builds.has(k) ? fx.buildTime : k === "rot_aile" ? fx.glideTime : k === "rot_mur" ? fx.wallTime : k === "rot_surf" ? fx.surfTime : 1;
  const reach = k === "rot_mousse" ? fx.foamRange : k === "rot_rail" ? fx.railRange : k === "rot_grappin" || k === "rot_liane" ? fx.hookRange : 1;
  const extra = k === "rot_mousse" ? fx.foamTime : k === "rot_courant" ? fx.airTime : k === "rot_tremplin" ? fx.padTime : k === "rot_rail" ? fx.railTime : 1;
  return { ttl: r.time * (duration || 1) * (extra || 1), range: r.range * (reach || 1) * (pads.has(k) ? fx.padRange || 1 : 1), cd: Math.round(d.cd * (fx.rotCd || 1)) };
}
const airOnly = k => k === "rot_pilon" || k === "rot_aile";
function destination(k, o, d, h) {
  if (!h || h.kind !== "world" || !h.normal) return;
  const n = h.normal;
  if (k === "rot_mur" && n[1] || k === "rot_mousse" && n[1] < 0) return;
  const t = h.t, p = o.map((x,i) => x + d[i] * t);
  if (k === "rot_liane" && p[1] < o[1] + 1.5 || k === "rot_rail" && t < 4 || k === "rot_grappin" && t < 1.6) return;
  if (k === "rot_mousse") {
    p[0] += n[0] * foam.radius; p[2] += n[2] * foam.radius;
    p[1] += n[1] > 0 ? foam.height : 0;
  }
  return p;
}
module.exports = { builds, anchors, pads, foam, spec, airOnly, destination };
