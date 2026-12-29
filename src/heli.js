// Hélicoptère des événements de carte, côté serveur : il traverse la carte, encaisse les tirs, tombe. Le serveur tient
// les points de vie et décide de l'instant de la chute ; tout le reste (trajectoire, point d'impact) en découle.
const H = require("../shared/heli");
// ce qui explose au contact ; ce qui le traverse ; le reste (flèches, boules de neige, haches…) tape et disparaît
const BOOM = new Set(["rocket", "zrocket", "grenade", "chicken", "sticky", "flare", "shock", "dragee", "duck", "montgolfiere", "bonbombe"]), PASS = new Set(["meat", "c4", "smoke", "healnade", "boomerang", "meringue", "nuee", "leurre", "caramel", "geyser", "petards"]);
const HP = n => 340 + 40 * Math.min(5, Math.max(1, n)); // ~3,5 s de fusil d'assaut au but pour un joueur seul, il passe à portée ~9 s
const MUL = { crit: 1.5, sniper: 2.2, boom: 4, proj: 1.6 };

class Heli {
  constructor(room, seed, now = Date.now()) {
    this.room = room; this.seed = seed >>> 0; this.t0 = now; this.F = H.flight(this.seed, room.M.half); this.pose = {};
    this.mhp = this.hp = HP(room.state.players.size); this.down = null; this.by = "";
  }
  time(now = Date.now()) { return (now - this.t0) / 1000; }
  over(now) { const t = this.time(now); return this.down ? t > this.down.t + this.down.dur + H.NUKE_TIME : t > this.F.dur; }
  flying(now) { return !this.down && this.time(now) < this.F.dur; }
  /** Balle : le tireur voyait l'appareil là où il était un aller-retour plus tôt (plafonné, comme pour les joueurs). */
  ray(sid, o, d, range, now = Date.now()) {
    if (!this.flying(now)) return null;
    const back = Math.min(280, this.room.rtt.get(sid) || 80);
    return H.ray(H.cruise(this.F, Math.max(0, this.time(now - back)), this.pose), o, d, range);
  }
  /** Projectile du serveur : affiché chez tous avec le même retard que l'appareil, rien à rembobiner. */
  near(x, y, z, now = Date.now()) { return this.flying(now) ? H.near(H.cruise(this.F, this.time(now), this.pose), [x, y, z]) : null; }
  /** Un projectile vient-il de l'atteindre ? (il est alors consommé) */
  touch(pr) {
    if (PASS.has(pr.kind) || pr.y < 24 || !this.room.state.players.has(pr.owner)) return false;
    const n = this.near(pr.x, pr.y, pr.z); if (!n) return false;
    // roquettes : fusée de proximité, elles éclatent au plus près de l'appareil (il file à 26 m/s, elles à 36)
    const past = pr.kind.endsWith("rocket") && n.d < 4 && pr.airD < n.d; pr.airD = n.d;
    if (!past && n.d > pr.radius + 0.1) return false;
    if (BOOM.has(pr.kind)) { this.room.projEnd(pr, null); return true; } // l'explosion fait les dégâts (blast)
    const st = pr.st || {}, dmg = pr.kind.startsWith("thrown_") ? st.throwable?.dmg : st.dmg;
    if (pr.kind.startsWith("thrown_")) this.room.projEnd(pr, null); else this.room.removeProj(pr.id);
    this.hurt(pr.owner, (dmg || 20) * MUL.proj * (n.crit ? MUL.crit : 1), n.at, n.crit); return true;
  }
  /** Souffle d'une explosion en altitude. */
  blast(x, y, z, radius, dmg, by) {
    if (y < 20 || !this.room.state.players.has(by)) return;
    const n = this.near(x, y, z); if (!n || n.d > radius) return;
    this.hurt(by, dmg * MUL.boom * Math.min(1, 1.6 * (1 - n.d / radius)), n.at, false);
  }
  hurt(sid, amount, at, crit) {
    const a = this.room.state.players.get(sid), dmg = Math.round(amount); if (!a || !(dmg > 0) || !this.flying()) return;
    this.hp = Math.max(0, this.hp - dmg); a.hits++;
    if (this.hp <= 0) { this.down = H.fallOf(this.F, this.time()); this.by = a.name; this.room.heliDown?.(a.name, this.down.dur); }
    this.room.broadcast("heli", { s: this.seed, by: sid, a: dmg, c: crit ? 1 : 0, p: at.map(v => +v.toFixed(2)), h: +(this.hp / this.mhp).toFixed(3), ...(this.down ? { d: this.down.t, n: a.name } : {}) });
  }
  /** État complet pour un joueur qui arrive en cours de route. */
  sync() { return { k: "heli", s: this.seed, t: this.time(), h: +(this.hp / this.mhp).toFixed(3), ...(this.down ? { d: this.down.t } : {}) }; }
}
module.exports = { Heli, HP, MUL };
