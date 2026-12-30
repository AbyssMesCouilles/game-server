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

// Le fantôme de placement et le serveur partagent la géométrie de visée.
// Le serveur reprend toujours le calcul avec ses propres obstacles et limites.
function plan(k,o,d,chest,range,trace,blocked,area) {
  let b,n;
  if (anchors.has(k)) {
    const hit = trace(o,d,range);
    b = destination(k,o,d,hit);
    if (!b) return {error:k === "rot_liane" ? "Accroche la liane plus haut" : "Vise une surface solide à portée"};
    n = hit.normal;
    if (k === "rot_rail") for (let i=0;i<3;i++) b[i] += n[i]*.46;
    if (k === "rot_mousse" && trace(b,[0,1,0],1.85).kind !== "none") return {error:"Il faut de la place au-dessus de la mousse"};
  } else if (pads.has(k)) {
    const hit = trace(o,d,range);
    if (hit.kind === "world" && hit.normal[1] > .9) b = o.map((v,i)=>v+d[i]*hit.t);
    else {
      const scale=2.3/(Math.hypot(d[0],d[2])||1);
      const a=[chest[0]+d[0]*scale,chest[1]-.14,chest[2]+d[2]*scale], h=trace(a,[0,-1,0],3);
      if (h.kind !== "world" || h.normal[1] < .9 || blocked(chest,a)) return {error:"Vise un sol dégagé"};
      b=[a[0],a[1]-h.t,a[2]];
    }
    if (trace(b,[0,1,0],2.3).kind !== "none") return {error:"Plafond trop bas"};
    n=[0,1,0];
  } else return {};
  if (blocked(chest,b)) return {error:"Passage bloqué"};
  const building=builds.has(k), margin=k==="rot_mousse"?foam.radius:pads.has(k)?1.08:0;
  if (Math.max(Math.abs(b[0]),Math.abs(b[2])) + margin > area.limit) return {error:"Hors de la zone de jeu"};
  if (building && area.metro) {
    if (Math.abs(chest[2]) < 4.95 && chest[1] < 4.9) return {error:"Construis depuis le quai"};
    if (Math.abs(b[2]) < 4.95 + margin && b[1] < 4.3) return {error:"Garde la voie dégagée"};
  }
  if (area.circle && Math.hypot(b[0],b[2])+margin > area.circle-.5) return {error:"Vise l’intérieur du cercle"};
  const bench=area.bench;
  if (building && bench && b[1]<2 && Math.hypot(b[0]-bench[0],b[2]-bench[1]) < margin+1.65) return {error:"Laisse l’établi accessible"};
  return {b,n};
}
module.exports = { builds, anchors, pads, foam, spec, airOnly, destination, plan };
