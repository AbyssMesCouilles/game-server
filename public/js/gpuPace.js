// Cadence réglée sur la carte graphique.
// Quand elle est plus lente que le jeu (effets avancés, haute résolution), le navigateur accepte quand même les images
// bien plus vite qu'elle ne les dessine : elles s'entassent dans sa file, puis tout s'arrête 20 à 50 ms le temps
// qu'elle se vide. Le compteur affiche 350 images/s, mais le jeu calcule ses images par rafales, une sur quatre n'est
// jamais montrée et la souris a dix images de retard : saccades violentes. Mesuré (Ultra sous la pluie, RTX 4080
// SUPER) : 45 blocages de 53 ms en 3 s sans plafond, 28 % d'images perdues avec un plafond à 360.
// Ici, chaque image porte une mesure du temps de la carte, lue plus tard sans jamais attendre. L'intervalle entre deux
// images suit ce temps, un peu plus long si des images restent en file. Elles partent à intervalle régulier et la file
// reste presque vide. Rien ne change quand c'est le processeur ou le plafond du joueur qui limite.
const RING = 16; // images suivies en même temps

export const gpuPace = {
  gl: null, ext: null, free: [], busy: [], at: new Float64Array(RING), head: 0, cur: null, curAt: 0,
  last: 0, ms: 0, n: 0, end0: 0, // temps de la carte : dernière image, moyenne glissante, nombre de mesures ; fin de la dernière image
  wg: 0, wgAt: 0,       // moteur WebGPU : images en vol, départ de la plus ancienne
  cpu: 1, own: 1,       // temps du jeu par image, et intervalle entre deux images quand rien ne le limite (blocages exclus)
  k: 1, calm: 0, up: 0, // allongement quand la file grossit, durée sans retard (ms), instant de la dernière hausse
  missed: false,        // l'image précédente n'a pas été montrée à temps : navigateur et carte débordés
  iv: 0, off: false,    // intervalle imposé (ms, 0 = aucun) ; off : comparaisons en débogage
  attach(gl) {
    this.gl = gl; this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2") || null;
    gl.canvas?.addEventListener?.("webglcontextlost", () => { this.free.length = this.busy.length = 0; this.cur = this.gl = null; this.iv = 0; });
  },
  measure(ms) { this.last = ms; this.ms = this.n++ ? this.ms * 0.92 + ms * 0.08 : ms; },
  /** Sans mesure directe : durée d'une image = écart entre deux fins, quand la seconde attendait derrière la première. */
  done(at, now) { if (at < this.end0) this.measure(Math.min(100, now - this.end0)); else this.ms *= 0.999; this.end0 = now; },
  /** Lit les mesures arrivées (jamais d'attente). */
  poll(now) {
    const { gl, ext, busy } = this; if (!gl) return;
    while (busy.length) {
      const q = busy[0], done = ext ? gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) : gl.getSyncParameter(q, gl.SYNC_STATUS) === gl.SIGNALED;
      if (!done) {
        if (now - this.at[this.head] < 1000) return;
        // mesure perdue (mise en veille, pilote) : on repart de zéro au lieu de retenir le jeu
        for (const x of busy) ext ? gl.deleteQuery(x) : gl.deleteSync(x);
        busy.length = 0; return;
      }
      const at = this.at[this.head]; busy.shift(); this.head = (this.head + 1) % RING;
      if (!ext) { gl.deleteSync(q); this.done(at, now); continue; }
      const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.free.push(q);
      if (this.wg || ms > 100 || gl.getParameter(ext.GPU_DISJOINT_EXT)) continue;
      this.measure(ms);
    }
  },
  /** Image dessinée par le moteur WebGPU : sa fin est annoncée par une promesse. */
  follow(p) {
    const at = performance.now(); if (!this.wg++) this.wgAt = at;
    const end = () => { this.wg--; const now = performance.now(); this.wgAt = now; this.done(at, now); };
    p.then(end, end);
  },
  /** Âge de la plus ancienne image en file (ms). */
  age(now) { return Math.max(this.busy.length ? now - this.at[this.head] : 0, this.wg ? now - this.wgAt : 0); },
  /** Peut-on envoyer une image de plus ? (file pleine : non, on la laisse se vider) */
  ready(now) {
    this.poll(now); const m = this.ms;
    return this.off || Math.max(this.busy.length, this.wg) < (m > 5 ? 2 : m > 2 ? 3 : m > 1 ? 4 : 6) || this.age(now) < 4;
  },
  /** Au départ d'une image : la carte suit-elle ? frameMs : temps depuis la précédente ; cap : plafond (0 = illimité). */
  tick(now, frameMs, cap) {
    if (this.off || !this.gl) { this.iv = 0; return; }
    const base = this.ms * 1.02 + 0.05, own = cap ? 1000 / cap : Math.max(this.own, this.cpu + 0.1);
    // en retard : une image attend depuis plus de deux images de travail (délai de lecture des mesures compris)
    const late = base > own * 0.5 && this.age(now) > Math.max(6, this.ms * 2 + 3), missed = this.missed; this.missed = false;
    if (late || missed) {
      this.calm = 0;
      // une hausse à la fois : la suivante seulement si une image partie APRÈS la précédente hausse est encore en retard
      if (late ? now - this.age(now) > this.up : this.k < 1.08) { this.k = Math.min(3, this.k * (late ? 1.05 : 1.01) + 0.002); this.up = now; }
    } else { this.calm += frameMs; if (this.k > 1) this.k = Math.max(1, this.k - (this.k - 0.99) * Math.min(1, frameMs / (this.calm > 1500 ? 800 : 8000))); }
    if (!this.iv && !cap && !late && !missed) this.own += (Math.min(frameMs, this.own * 1.5 + 0.1) - this.own) * 0.04;
    // retour à la cadence normale seulement quand la marge est nette : pas d'aller-retour permanent
    const need = base * this.k;
    this.iv = this.iv ? (need > own * 0.95 ? need : 0) : late || need > own * 1.1 ? Math.max(need, own) : 0;
  },
  begin(now) {
    const { gl, ext } = this;
    if (!gl || this.cur || this.busy.length >= RING) return;
    this.curAt = now;
    if (ext) { this.cur = this.free.pop() || gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.cur); } else this.cur = true;
  },
  end() {
    const { gl, ext } = this; if (!this.cur) return;
    if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT); else this.cur = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this.at[(this.head + this.busy.length) % RING] = this.curAt;
    this.busy.push(this.cur); this.cur = null;
    const d = performance.now() - this.curAt; this.cpu += (Math.min(d, this.cpu * 1.5 + 0.1) - this.cpu) * 0.04;
  },
};
