// Cadence réglée sur la carte graphique.
// Quand elle est plus lente que le jeu (effets avancés, haute résolution), le navigateur accepte quand même les images
// bien plus vite qu'elle ne les dessine : elles s'entassent dans sa file, puis tout s'arrête 20 à 50 ms le temps
// qu'elle se vide. Le compteur affiche 350 images/s, mais le jeu calcule ses images par rafales, une sur quatre n'est
// jamais montrée et la souris a dix images de retard : saccades violentes. Mesuré (Ultra sous la pluie, RTX 4080
// SUPER) : 45 blocages de 53 ms en 3 s sans plafond, 28 % d'images perdues avec un plafond à 360.
// Ici, chaque image en charge porte une mesure du temps de la carte, lue plus tard sans jamais attendre. L'intervalle entre deux
// images suit ce temps, un peu plus long si des images restent en file. Elles partent à intervalle régulier et la file
// reste presque vide. Rien ne change quand c'est le processeur ou le plafond du joueur qui limite.
const RING = 16; // images suivies en même temps
const LOURD = 12, LEGER = 10; // temps de la carte (ms) au-dessus duquel l'attente passe par une minuterie, et au-dessous duquel elle la quitte
const FLOOR = 0.21, KICK = 18; // rendu direct : intervalle minimal, et durée de la relance (ms)

export const gpuPace = {
  gl: null, ext: null, free: [], busy: [], at: new Float64Array(RING), head: 0, cur: null, curAt: 0, startAt: 0,
  last: 0, ms: 0, n: 0, end0: 0, // temps de la carte : dernière image, moyenne glissante, nombre de mesures ; fin de la dernière image
  wg: 0, wgAt: 0,       // moteur WebGPU : images en vol, départ de la plus ancienne
  cpu: 1, own: 1,       // temps du jeu par image, et intervalle entre deux images quand rien ne le limite (blocages exclus)
  k: 1, calm: 0, up: 0, // allongement quand la file grossit, durée sans retard (ms), instant de la dernière hausse
  missed: false,        // l'image précédente n'a pas été montrée à temps : navigateur et carte débordés
  iv: 0, off: false,    // intervalle imposé (ms, 0 = aucun) ; off : comparaisons en débogage
  skip: 0,
  // Rendu direct illimité (sans effets avancés). Mesuré dans l'appli PC en 1440p : l'affichage du navigateur a deux
  // rythmes. Le rapide prépare l'image suivante pendant que la précédente part (5 000 images/s au salon) ; il suffit
  // d'une pause de quelques millisecondes, donc d'une seule minuterie, pour tomber dans le lent (3 700) et y rester.
  // Alors ici : jamais de minuterie, l'attente se fait dans le requestAnimationFrame (hold), avec un plancher FLOOR.
  // Sans plancher, le jeu remplit la file du pilote, qui bloque ensuite 10 à 40 ms (1 % low à 120 en DirectX 11 sur 12).
  // Une image sur vingt porte une mesure : sur DirectX 11 sur 12, tout mesurer divise la cadence par trois.
  direct: false, sampling: false, pressure: 0, lateSamples: 0, nextAdjust: 0,
  low: false, lat: 0, // faible latence : une seule image en file ; lat : délai moyen entre le départ d'une image et sa fin sur la carte (ms)
  avg: 1, due: 0, kick: false, stalls: 0, stallAt: 0, lag: 8, // lag : délai normal de retour d'une mesure (ms), selon le moteur graphique
  kickAt: 0, kickGap: 0, slow: 0, relances: 0, fx: false, heavy: false, heavyAt: 0, freeAt: 0, freeGap: 3000,
  // Débit réel quand le pilote annonce mal le temps de la carte (DirectX 11 sur 12 : moitié du vrai ; OpenGL : rien) : sa file débordait et
  // le jeu gelait 200 à 600 ms, plusieurs fois par seconde. Deux gels proches : l'intervalle est calé sur les images vraiment passées.
  debit: 0, gels: 0, gelAt: 0, voulue: false, depuis: 0, passees: 0, debitFin: 0, tenue: 30000, // debit : vrai temps de la carte / temps annoncé, 0 = le pilote dit vrai
  gel(now, frameMs) {
    if (this.lag <= 8 || !this.ext || this.wg || this.ms < 0.8 || this.n < 60) { this.debit = this.gels = this.depuis = 0; return; } // seul DirectX 11 sur 12 annonce la moitié du vrai temps ; carte peu chargée : un gel vient d'ailleurs (chargement, fenêtre réduite)
    if (!this.depuis || now - this.depuis > 4000 && now - this.gelAt > 2500) { this.depuis = now; this.passees = 0; }
    this.passees++;
    if (this.debit && now > this.debitFin) { this.debit *= 0.95; this.debitFin = now + this.tenue; if (this.debit < 1.05) this.debit = 0; } // on retente un peu plus vite, de plus en plus rarement
    if (this.voulue) { this.voulue = false; if (frameMs > 15) return; } // notre propre pause de relance
    if (frameMs < 45) return;
    this.gels = now - this.gelAt < 2500 ? this.gels + 1 : 1; this.gelAt = now;
    // un gel isolé vient du jeu ou du système ; et une file qui déborde a laissé passer beaucoup d'images (pendant un chargement : très peu)
    if (this.gels < 2 || this.passees < 120) return;
    const vrai = (now - this.depuis) / this.passees * 1.06 / this.ms;
    if (this.debit) this.tenue = Math.min(240000, this.tenue * 2); // rechute
    // un rapport et non une durée : il suit la scène. Le pilote se trompe au plus du simple au double et quelques
    this.debit = Math.min(2.6, Math.max(vrai, this.debit * 1.08)); this.debitFin = now + this.tenue; this.gels = 0; this.depuis = now; this.passees = 0;
  },
  /** Intervalle que la carte sait tenir (ms) : envoyer plus vite ne fait que remplir la file, qui se vide ensuite d'un coup. */
  plancher() { return Math.max(this.ms > 0.8 && this.ms <= LOURD && this.ext && !this.wg ? this.ms * Math.max(this.low ? 1.1 : 1.05, this.debit) : 0, 0); },
  resetSampling(now) {
    this.debit = this.gels = this.depuis = 0;
    this.pressure = this.lateSamples = this.skip = this.iv = this.slow = this.stalls = 0; this.kick = false;
    this.k = 1; this.nextAdjust = this.due = this.kickAt = this.freeAt = now; this.kickGap = 700; this.freeGap = 3000;
  },
  /** Attente maximale : un tiers de plus que le travail réel de la carte ou du jeu (0,4 ms de marge pour le navigateur). */
  top() { return Math.max(this.ms, Math.min(this.own, this.cpu + 0.4), FLOOR) * 1.35; },
  /** Une mesure est revenue : la file s'allonge-t-elle ? Le délai normal est de quelques images, à la cadence du moment. */
  feedback(now, sent) {
    if (sent < this.nextAdjust) return; // ne pas réagir deux fois au même retard
    const age = now - sent, limit = Math.max(this.lag, this.avg * 4 + this.ms * 1.5 + 3);
    if (age > limit) {
      if (++this.lateSamples < 2) return;
      // Jamais plus d'un tiers au-dessus du travail réel. « own » (intervalle observé) ne compte que près du temps du jeu :
      // sinon une lenteur passagère était apprise comme normale, l'attente s'ajoutait à elle-même et le jeu tombait à 20 images/s.
      const top = this.top(), work = top / 1.35;
      this.pressure = Math.max(this.pressure, Math.min(top, Math.max((this.pressure || work) * 1.06, this.ms * 1.02)));
      this.nextAdjust = now;
    } else {
      this.lateSamples = 0;
      if (!this.pressure || age >= limit * .7) return;
      const calm = now - this.stallAt;
      // Après une grosse transition l'attente suffit parfois à elle seule à
      // quadrupler la durée de chaque image. Une mesure achevée sans retard
      // permet de rendre rapidement cet excédent. Conserver une marge au-dessus
      // du travail récent, puis la détente lente habituelle près de la limite.
      const safe = Math.max(this.ms, this.cpu) * 1.12 + .08;
      if (calm > 100 && this.pressure > safe && sent > this.stallAt) {
        this.pressure = Math.max(safe, this.pressure * .85);
      } else if (calm > 1500) {
        this.pressure *= .985;
        if (this.pressure < Math.max(this.own * .97, FLOOR)) this.pressure = 0;
      } else return;
      this.nextAdjust = now;
    }
  },
  /** File du pilote pleine : il retient le jeu au milieu d'un dessin (3 à 7 ms). Répété, on espace les images avant qu'il ne bloque. */
  stall(now, d) {
    if (d < this.cpu * 2.5 + 1.2 || d > 60) { // (au-delà de 60 ms : chargement, pas la file)
      if (this.pressure && now - this.stallAt > 1500 && now - this.nextAdjust > 100 && !this.lateSamples) { this.pressure *= 0.99; this.nextAdjust = now; if (this.pressure < this.cpu) this.pressure = 0; }
      return;
    }
    this.stalls = now - this.stallAt < 400 ? this.stalls + 1 : 1; this.stallAt = now;
    if (this.stalls < 3) return; // un pic isolé vient du jeu, pas de la file
    // cadence réelle du moment, blocages compris : c'est ce que le pilote sait absorber (3 ms au plus : au-delà, la carte est seule en cause)
    this.pressure = Math.min(3, Math.max(this.pressure * 1.05, this.avg)); this.stalls = 1;
  },
  /** Début d'un requestAnimationFrame illimité : attend l'échéance (moins de 3 ms) et rend l'heure de départ de l'image. */
  hold() {
    let now = performance.now();
    if (this.off || !this.sampling && !this.debit) return now;
    if (this.kick) {
      // Relance du rythme rapide : le navigateur n'y revient qu'après une image plus longue qu'un rafraîchissement
      // standard (16,7 ms ; mesuré : 12 ms sans effet, 17 ms à chaque fois). Une seule fois, au salon, quand rien ne bouge.
      const end = now + (this.kick === true ? KICK : this.kick); this.kick = false; this.voulue = true; while (now < end) now = performance.now();
      this.due = now; return now;
    }
    const sol = this.plancher(), iv = Math.max(FLOOR, this.pressure, sol);
    if (this.due - now > iv * 1.5) this.due = now;
    while (now < this.due) now = performance.now();
    this.due = Math.max(this.due + iv, now + iv * (sol ? 0.85 : 0.6));
    return now;
  },
  /** Rythme lent alors que le jeu et la carte ont fini depuis longtemps : relancer, de moins en moins souvent si c'est sans effet. */
  rhythm(now, frameMs) {
    if (this.lag <= 8) {
      // Tout à-coup (chargement, évènement, réglage changé) fait tomber le navigateur dans son rythme lent, de 35 à 45 % d'images en
      // moins, et il y reste. Signature mesurée : une image met 3 à 5 cadences à finir au lieu de 10 à 15 en partie, 5,5 à 6,5 au salon.
      // attente encore imposée alors que la file est courte : on l'enlève pour voir (de moins en moins souvent si elle revient)
      if (this.pressure && this.lat < this.avg * 5.4 && this.ms < 2 && now - this.freeAt > this.freeGap && now - this.stallAt > 1500) { this.pressure = 0; this.freeAt = now; this.freeGap = Math.min(60000, this.freeGap * 2); this.kick = true; this.kickAt = now; return; }
      if (this.kick || this.pressure || this.avg < 0.26 || this.avg > 1.6 || this.n < 60) { this.slow = 0; return; }
      if (this.lat > this.avg * 5.4) { this.slow = 0; if (now - this.kickAt > 4000) this.kickGap = 1200; return; }
      this.slow += frameMs;
      if (this.slow < 350 || now - this.kickAt < this.kickGap) return;
      this.kick = true; this.kickAt = now; this.kickGap = Math.min(20000, this.kickGap * 2); this.slow = 0; this.relances++;
      return;
    }
    if (this.kick || this.pressure || this.cpu > 0.12 || this.avg > 0.6) { this.slow = 0; return; }
    // Une relance de 18 ms coûte plus qu’elle ne rapporte près de 4 000 i/s.
    if (this.avg < 0.26) { this.slow = 0; if (now - this.kickAt > 20000) this.kickGap = 2500; return; }
    this.slow += frameMs;
    if (this.slow < 250 || now - this.kickAt < this.kickGap) return;
    this.kick = true; this.kickAt = now; this.kickGap = Math.min(60000, Math.max(2500, this.kickGap * 2)); this.slow = 0;
  },
  attach(gl) {
    this.gl = gl; this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2") || null;
    // DirectX 11 sur 12 rend les mesures par paquets : 10 à 20 ms de délai au salon à 4 700 images/s sans aucun blocage,
    // 44 ms quand la file est pleine. DirectX 11 : 1 à 3 ms.
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    this.lag = /11on12/i.test(info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || "") ? 27 : 8;
    gl.canvas?.addEventListener?.("webglcontextlost", () => { this.free.length = this.busy.length = 0; this.cur = this.gl = null; this.iv = 0; });
    // Contexte rendu par le pilote : sans ceci, plus aucune régulation jusqu'à la fermeture du jeu (gels de 300 ms et plus)
    gl.canvas?.addEventListener?.("webglcontextrestored", () => { this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2") || null; this.gl = gl; this.head = this.n = this.ms = 0; this.sampling = false; this.resetSampling(performance.now()); });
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
      if (this.wg || ms > 100 || (ms > 2 + this.ms * 4 && gl.getParameter(ext.GPU_DISJOINT_EXT))) continue; // question bloquante (jusqu'à 2 ms) : seulement si la mesure est suspecte
      this.measure(ms); const l = Math.min(200, now - at); this.lat += (l - this.lat) * (this.lat ? 0.08 : 1);
      if (this.sampling) this.feedback(now, at);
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
    if (this.sampling && !this.off) return this.age(now) < 150; // attente par minuterie : seulement si la carte est vraiment bloquée (sinon gels de 40 ms)
    // seulement quand la carte est la limite : sinon la file est déjà presque vide et attendre ne ferait que perdre des images
    if (this.low && !this.off && m > 3) return Math.max(this.busy.length, this.wg) < 1 || this.age(now) > 150;
    return this.off || Math.max(this.busy.length, this.wg) < (m > 5 ? 2 : m > 2 ? 3 : m > 1 ? 4 : 6) || this.age(now) < 4;
  },
  /** Au départ d'une image : la carte suit-elle ? frameMs : temps depuis la précédente ; cap : plafond (0 = illimité). */
  tick(now, frameMs, cap) {
    if (this.off || !this.gl) { this.iv = 0; return; }
    if (this.direct && !cap) this.gel(now, frameMs); else this.debit = 0;
    // Effets avancés : rythme direct, avec le temps de la carte comme plancher. La minuterie, elle, perd un rafraîchissement du navigateur
    // de temps en temps : sous l'orage (3,5 ms par image), 13 images par seconde duraient 18 ms (132 images/s, 1 % low 52 ; maintenant 320 et 267).
    if (!this.fx) this.heavy = false; else if (this.n > 60 && now - this.heavyAt > 5000 && this.ms > (this.heavy ? LEGER : LOURD) !== this.heavy) { this.heavy = !this.heavy; this.heavyAt = now; }
    const sample = this.direct && !this.heavy && !!this.ext && !this.wg && !cap;
    if (sample !== this.sampling) {
      this.sampling = sample;
      this.resetSampling(now);
      // Retour au rendu direct (effets avancés coupés, plafond retiré) : le navigateur restait dans son rythme lent, sans
      // jamais en sortir (mesuré sur Ville : 1 650 images/s au lieu de 2 500 à 3 000). Une seule pause de 60 ms suffit.
      if (sample) this.kick = 60;
    }
    if (sample) {
      if (!this.pressure) this.own += (Math.min(frameMs, this.own * 1.5 + .1) - this.own) * .04;
      this.avg += (Math.min(frameMs, this.avg * 2 + .2) - this.avg) * .02;
      // En sortie de chargement, stall() peut avoir fixé exactement 3 ms à cause de trois
      // gros dessins. Ne pas entretenir cette attente dans hold() une fois le travail
      // retombé. Garder la marge du navigateur même si own vient du salon, plus léger.
      if (this.pressure) this.pressure = Math.min(this.pressure, Math.max(this.ms, this.cpu + .4) * 1.35);
      this.iv = this.pressure > LOURD ? this.pressure : 0; // au-delà, une vraie minuterie (pace) coûte moins cher
      this.rhythm(now, frameMs);
      this.missed = false;
      return;
    }
    const base = this.ms * 1.02 + 0.05, own = cap ? 1000 / cap : Math.max(this.own, this.cpu + 0.1);
    // La durée GPU vient d'une requête asynchrone. Si elle arrive en retard
    // après une grosse image, ne pas confondre cette latence avec une file
    // pleine. Inclure l'attente déjà imposée par le régulateur dans le seuil.
    const timed = this.ext && !this.wg, age = this.age(now);
    const queued = !timed || this.busy.length >= 2;
    const late = queued && base > own * .5 && age > Math.max(6, this.ms * 2 + 3, timed ? this.iv * 2.25 : 0);
    const missed = this.missed; this.missed = false;
    if (late || missed) {
      this.calm = 0;
      // une hausse à la fois : la suivante seulement si une image partie APRÈS la précédente hausse est encore en retard
      if (late ? now - age > this.up : this.k < 1.08) {
        // Avec les mesures matérielles, ready() limite déjà le nombre d'images en vol.
        this.k = Math.min(timed ? 1.4 : 3, this.k * (late ? 1.05 : 1.01) + .002);
        this.up = now;
      }
    } else {
      this.calm += frameMs;
      const decay = timed ? (queued ? 1100 : 260) : (this.calm > 1500 ? 800 : 8000);
      if (this.k > 1) this.k = Math.max(1, this.k - (this.k - .99) * Math.min(1, frameMs / decay));
    }
    if (!this.iv && !cap && !late && !missed) this.own += (Math.min(frameMs, this.own * 1.5 + 0.1) - this.own) * 0.04;
    // retour à la cadence normale seulement quand la marge est nette : pas d'aller-retour permanent
    const need = base * this.k;
    this.iv = this.iv ? (need > own * 0.95 ? need : 0) : late || need > own * 1.1 ? Math.max(need, own) : 0;
  },
  begin(now) {
    const { gl, ext } = this; this.startAt = now;
    if (!gl || this.cur || this.busy.length >= RING) return;
    // Une mesure sur quatre quand il reste une marge nette. Reprendre dès
    // le premier retard, et toujours mesurer les paires de fences sans timer GPU.
    if (this.sampling) {
      const stride = this.pressure || this.lateSamples ? 10 : 20;
      if (this.skip < stride - 1 && now - this.curAt < 16) { this.skip++; return; }
    } else if (ext && this.n >= 16 && !this.iv && !this.wg && this.busy.length < 2 &&
        this.calm > 100 && this.ms < .35 && this.last < .4 && now - this.curAt < 2 && this.skip < 3) {
      this.skip++; return;
    }
    this.skip = 0;
    this.curAt = now;
    if (ext) { this.cur = this.free.pop() || gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.cur); } else this.cur = true;
  },
  end() {
    const { gl, ext } = this;
    if (this.sampling) { const t = performance.now(), d = t - this.startAt; this.stall(t, d); this.cpu += (Math.min(d, this.cpu * 1.5 + 0.1) - this.cpu) * 0.04; }
    if (!this.cur) return;
    if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT); else this.cur = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this.at[(this.head + this.busy.length) % RING] = this.curAt;
    this.busy.push(this.cur); this.cur = null;
    if (this.sampling) return;
    const d = performance.now() - this.curAt; this.cpu += (Math.min(d, this.cpu * 1.5 + 0.1) - this.cpu) * 0.04;
  },
};
