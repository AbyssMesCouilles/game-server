// Test de performance intégré : un parcours automatique dans la Ville (la caméra suit un trottoir, comme un joueur), à
// chaque niveau de qualité ; on mesure les images par seconde (moyenne et 1 % les plus lentes) et le temps de la carte
// graphique, puis on propose le meilleur réglage pour cette machine. Les réglages du joueur ne changent que s'il accepte.
import * as THREE from "three";
import { settings } from "./settings.js";

export const BENCH_LEVELS = [["low", "Basse"], ["medium", "Moyenne"], ["high", "Haute"], ["ultra", "Ultra"]];
const SEG = 6.5, WARM = 1.4, SPEED = 6.5; // durée par niveau (s), chauffe ignorée (shaders, ombres), vitesse (m/s)

/** Points d'un trajet bouclé (le plus long trottoir de la carte), et sa longueur. */
function routeOf(M) {
  const R = (M.npcRoutes || []).map(r => r.map(p => new THREE.Vector3(p[0], (p[2] || 0) + 1.65, p[1])));
  const len = r => r.reduce((s, p, i) => s + p.distanceTo(r[(i + 1) % r.length]), 0);
  const best = R.sort((a, b) => len(b) - len(a))[0] || [new THREE.Vector3(-20, 1.7, -20), new THREE.Vector3(20, 1.7, -20), new THREE.Vector3(20, 1.7, 20), new THREE.Vector3(-20, 1.7, 20)];
  return { pts: best, len: len(best) };
}
function along(R, s, out) {
  s %= R.len; for (let i = 0; i < R.pts.length; i++) { const a = R.pts[i], b = R.pts[(i + 1) % R.pts.length], d = a.distanceTo(b); if (s <= d) return out.copy(a).lerp(b, d ? s / d : 0); s -= d; }
  return out.copy(R.pts[0]);
}
const pct = (arr, p) => { if (!arr.length) return 0; const a = arr.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };

export class Bench {
  /** o : { renderer, camera, postfx, applyGraphics, loadMapData, getWorld, gpuClock, onStep(i, n, label), onDone(results, rec) } */
  constructor(o) { this.o = o; this.active = false; this.p = new THREE.Vector3(); this.q = new THREE.Vector3(); }
  async start() {
    const { loadMapData, getWorld, renderer } = this.o;
    this.saved = { quality: settings.quality, gfx: settings.gfx, perfMode: settings.perfMode, dynRes: settings.dynRes };
    settings.perfMode = false; settings.dynRes = false; // mesure brute (ni mode performance, ni résolution dynamique)
    const M = await loadMapData("city"); this.world = getWorld(renderer, M); this.route = routeOf(M);
    this.shadow = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    this.gpu0 = this.o.gpuClock.on; this.o.gpuClock.on = true;
    this.res = []; this.lvl = -1; this.s = 0; this.active = true; this.next();
  }
  next() {
    this.lvl++;
    if (this.lvl >= BENCH_LEVELS.length) return this.finish();
    settings.quality = BENCH_LEVELS[this.lvl][0]; settings.gfx = null; this.o.applyGraphics();
    this.t = 0; this.frames = []; this.gpu = []; this.o.onStep?.(this.lvl, BENCH_LEVELS.length, BENCH_LEVELS[this.lvl][1]);
  }
  frame(dt, frameMs) {
    if (!this.active) return;
    this.t += dt; this.s += SPEED * dt;
    if (this.t > WARM) { this.frames.push(frameMs); if (this.o.gpuClock.ms > 0) this.gpu.push(this.o.gpuClock.ms); }
    const { camera, renderer, postfx } = this.o, W = this.world;
    along(this.route, this.s, this.p); along(this.route, this.s + 6, this.q); this.q.y = this.p.y - 0.15;
    camera.position.copy(this.p); camera.lookAt(this.q);
    W.update?.(dt, camera.position);
    const sun = W.sun, sx = Math.round(this.p.x / 2) * 2, sz = Math.round(this.p.z / 2) * 2; // ombres autour de la caméra (comme en partie)
    if (sx !== this.sx || sz !== this.sz) { this.sx = sx; this.sz = sz; sun.target.position.set(sx, 0, sz); sun.position.copy(sun.target.position).add(W.sunOffset); sun.shadow.staticDirty = true; }
    renderer.shadowMap.needsUpdate = true;
    if (postfx.active) postfx.render(W.scene, camera); else renderer.render(W.scene, camera);
    if (this.t >= SEG) {
      const n = this.frames.length, avg = n ? 1000 / (this.frames.reduce((a, b) => a + b, 0) / n) : 0, low = n ? 1000 / pct(this.frames, 0.99) : 0;
      this.res.push({ level: BENCH_LEVELS[this.lvl][0], label: BENCH_LEVELS[this.lvl][1], avg: Math.round(avg), low: Math.round(low), gpu: this.gpu.length ? +(this.gpu.reduce((a, b) => a + b, 0) / this.gpu.length).toFixed(1) : null });
      this.next();
    }
  }
  /** Arrêt (fin ou annulation) : réglages et état d'origine rétablis. */
  stop() {
    if (!this.active) return; this.active = false;
    Object.assign(settings, this.saved); this.o.applyGraphics();
    this.o.renderer.shadowMap.autoUpdate = this.shadow; this.o.gpuClock.on = this.gpu0;
  }
  finish() {
    this.stop();
    // conseil : le plus haut niveau qui reste fluide (moyenne ≥ 60 i/s et 1 % bas ≥ 45 i/s) ; sinon Basse + mode performance
    const ok = this.res.filter(r => r.avg >= 60 && r.low >= 45), rec = ok.length ? ok[ok.length - 1].level : "low";
    this.o.onDone?.(this.res, rec, !ok.length);
  }
}
