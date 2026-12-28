// Portée en mètres, roulis maximal en radians, durée en millisecondes,
// fraction de montée et amplitude du retour. Pas de bruit périodique.
const impacts = {
  stomp:  [15, .0130, 238, .15, .21],
  fall:   [18, .0115, 260, .19, .16],
  roar:   [20, .0080, 245, .36, .09],
  scream: [13, .0075, 185, .28, .13],
  emerge: [ 6, .0065, 145, .21, .15],
  land:   [ 8, .0070, 155, .15, .19],
  pounce: [ 7, .0090, 168, .18, .18],
  breach: [10, .0085, 180, .18, .12],
  blast:  [14, .0120, 215, .14, .19],
  van:    [19, .0125, 256, .19, .20],
  hook:   [17, .0095, 175, .30, .08],
  order:  [14, .0065, 225, .36, .06],
};
const smooth = t => t*t*(3-2*t);

export class HordeImpulse {
  constructor() {
    this.active = false;
    this.next = -Infinity;
    this.quiet = Object.create(null);
  }
  start(kind, at, listener, yaw, level, now=performance.now()) {
    const preset = impacts[kind];
    if (!(level > 0) || !at || !listener || !Array.isArray(preset)) return false;
    const [range,roll,duration,rise,returnRatio] = preset;
    const dx=at.x-listener.x, dy=(at.y??0)-listener.y, dz=at.z-listener.z;
    const distance=Math.hypot(dx,dy,dz);
    if (!(distance < range) || !Number.isFinite(yaw)) return false;
    // Un événement rapproché reste silencieux jusqu'à une accalmie de
    // cette famille. Aucune file d'attente ni cumul pendant une vague.
    const blocked = this.quiet[kind] > now;
    this.quiet[kind] = now + 700;
    if (blocked || now < this.next) return false;

    // Même axe horizontal que la caméra. La direction est figée au choc :
    // tourner la souris pendant le retour ne peut pas inverser la secousse.
    const side = (dz*Math.sin(yaw)-dx*Math.cos(yaw)) / (Math.hypot(dx,dz)||1);
    const direction = (side<0 ? -1 : 1)*(.38+.62*Math.abs(side));
    this.amplitude = direction*roll*smooth(1-distance/range);
    this.began = now;
    this.duration = duration;
    this.rise = rise;
    this.returnRatio = returnRatio;
    this.next = now + duration + 270;
    this.active = true;
    return true;
  }
  sample(level, aiming, scoped, now=performance.now()) {
    if (!this.active) return 0;
    const t = (now-this.began)/this.duration;
    if (!(level > 0) || t>=1 || t<0) { this.active=false; return 0; }
    if (t===0) return 0;
    // Trois phases à tangentes nulles : choc, contre-mouvement, repos.
    const k = t<this.rise ? smooth(t/this.rise)
      : t<.68 ? 1-(1+this.returnRatio)*smooth((t-this.rise)/(.68-this.rise))
      : -this.returnRatio*smooth((1-t)/.32);
    return this.amplitude*k*(Math.min(level,100)/100)*(scoped ? .08 : aiming ? .28 : 1);
  }
}
