const cables = [
  [[-24,9.2,-28.8],[13,6.2,-30.8]],
  [[-24,8.2,35.2],[12,5.2,35.2]]
];
const gates = [[-45.1,0,-45.1],[-18.9,0,-45.1],[-18.9,0,-18.9],[-45.1,0,-18.9]];
function distance(p,[x,y,z]) { return Math.hypot(p.x-x,p.y-y,p.z-z); }
function track(skate) { return gates.map(([x,y,z],i)=>[x,!skate && i===1 ? 4 : y,z]); }
// Passant tenu : juste devant le porteur, décalé vers sa gauche (le pistolet dépasse à droite). Même calcul des deux côtés.
const REACH = 3.2;
function held(p, ry) { const s=Math.sin(ry),c=Math.cos(ry); return [p.x+s*.38+c*.34,p.y,p.z+c*.38-s*.34]; }
// Gestes incompatibles avec un passant dans les bras
const DROP = new Set(["ladder","climb","prone","pronemove","slide","emote"]);
module.exports = { cables, distance, track, REACH, held, DROP };
