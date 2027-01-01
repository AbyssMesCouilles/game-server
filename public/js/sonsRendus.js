// Sons de combat rendus d'avance. Un tir entendu fabriquait 20 à 45 nœuds audio sur le fil du jeu, au milieu de l'image.
// Les recettes de audio.js sont jouées telles quelles hors ligne, pendant le chargement de la partie, puis relues à vitesse normale :
// une source pour le son direct, une pour l'écho. Volume, direction et lieu passent par les mêmes nœuds qu'avant, réglés à chaque tir.
// Chaque variante est un tirage complet de la recette (hauteur, bruit, douilles). Le direct et l'écho ne partagent aucun tirage :
// n'importe quel direct va donc avec n'importe quel écho, et 8 × 4 font 32 tirs différents.
import { voix } from "./degaine.js";
const CORPS = 8, ECHOS = 4, DUREE = 1.45;
// Silence : 120 dB sous le maximum. Mémoire : 68 Mo à 48 kHz, le double à 96 kHz ; au-delà du plafond, les armes absentes restent en direct.
const MUET = 1e-6, PLAFOND = 140e6;

// Coups de feu dont la recette ne dépend que de l'arme, de la distance et du silencieux. Absents, donc joués en direct :
// « charge » et l'arc-en-ciel (force du tir), les canards (nombre de voix limité), les armes du mode zombies.
const ARMES = ["pistol", "ar", "ak", "smg", "lmg", "revolver", "shotgun", "tacshotgun", "sniper", "sniper_heavy", "pulse", "ricochet", "dragee"];
const SANS_DISTANCE = ["bulle", "sausage", "pillow", "chicken", "rpg"];
const SUCREES = ["s1_sirop", "s1_perles", "s1_berlingot", "s1_macaron", "s1_reglisse", "s1_filsucre", "s1_montgolfiere"];
const ETOUFFEE = { sniper: "muet:sniper", sniper_heavy: "muet:sniper", ar: "muet:ar", ak: "muet:ar", dmr: "muet:ar" };
const directes = new Set([...SANS_DISTANCE, ...SUCREES]), sucrees = new Set([...SUCREES, "s1_arcenciel", "quack"]), loin = new Map(ARMES.map(w => [w, w + ":loin"]));
const SOLS = { metal: "pas:metal", wood: "pas:wood", concrete: "pas:concrete" };

/** Table qui contient ce son, ou null s'il se joue en direct. */
export function cleDe(nom, o) {
  if (nom === "gunshot") {
    const w = o.w || "pistol";
    if (!sucrees.has(w) && (o.s || w === "silenced")) { const k = ETOUFFEE[w] || "muet:pistol"; return o.far ? k + ":loin" : k; }
    if (directes.has(w)) return w;
    const l = loin.get(w); return l ? o.far ? l : w : null;
  }
  if (nom === "impact") return o.mat === "cloth" ? null : o.mat === "metal" ? "impact:metal" : o.mat === "wood" ? "impact:wood" : "impact";
  if (nom === "step" && !o.crouch) { const k = SOLS[o.mat] || "pas"; return o.run ? k + ":course" : k; }
  return null;
}
const tir = o => ["gunshot", o];
export const RECETTES = [
  ...ARMES.flatMap(w => [tir({ w }), tir({ w, far: true })]),
  ...[...SANS_DISTANCE, ...SUCREES].map(w => tir({ w })),
  ...["pistol", "ar", "sniper"].flatMap(w => [tir({ w, s: true }), tir({ w, s: true, far: true })]),
  ...["metal", "wood", "concrete"].map(mat => ["impact", { mat }]),
  ...["metal", "wood", "concrete", "asphalt"].flatMap(mat => [["step", { mat, run: false }], ["step", { mat, run: true }]]),
];

export class SonsRendus {
  constructor(audio) { this.a = audio; this.tables = new Map(); this.pret = false; this.octets = 0; }

  /** Joue un tirage prêt. Faux : le son n'est pas rendu, il se fabrique en direct. */
  joue(nom, o) {
    const t = this.tables.get(cleDe(nom, o)); if (!t) return false;
    const A = this.a, d = A.out(o.vol ?? 1, o.pan || 0, o.rel);
    const h = nom === "gunshot" && o.arme ? voix(o.arme) : 1; this.lit(this.tire(t.corps), d, h); if (t.echos) this.lit(this.tire(t.echos), A.sfxReverb(), h);
    return true;
  }
  lit(tampon, sortie, hauteur = 1) {
    const c = this.a.ctx, s = c.createBufferSource(); s.buffer = tampon; if (hauteur !== 1) s.playbackRate.value = hauteur; s.connect(sortie); s.start(); this.a.keep(s, c.currentTime + tampon.duration / hauteur);
  }
  /** Au hasard, mais jamais un des derniers tirages entendus : ils sont rangés à la fin de la liste. */
  tire(L) {
    const n = L.length, i = Math.floor(Math.random() * Math.ceil(n * 0.6)), b = L[i];
    for (let k = i + 1; k < n; k++) L[k - 1] = L[k]; L[n - 1] = b; return b;
  }

  /** Prépare les tables, huit à la fois : le rendu a lieu sur ses propres fils, celui du jeu ne fait que monter les recettes.
   *  À trois, elles attendaient le fil du jeu, occupé par la carte : 0,3 s de chargement en plus à la première partie.
   *  « armes » : sons des armes déjà dans la partie, servis en premier. */
  async prepare(armes = new Set()) {
    const apres = ([nom, o]) => nom === "gunshot" && !o.s && !armes.has(o.w) ? 1 : 0, file = RECETTES.slice().sort((a, b) => apres(a) - apres(b)), poste = async () => {
      while (file.length && !this.fini) {
        const [nom, o] = file.shift(), cle = cleDe(nom, o); if (this.tables.has(cle)) continue;
        try {
          const t = await this.rends(nom, o), poids = [...t.corps, ...t.echos || []].reduce((s, b) => s + b.length * 4, 0);
          if (!this.fini && this.octets + poids < PLAFOND) { this.tables.set(cle, t); this.octets += poids; }
        } catch (e) { console.warn("son en direct", cle, e); }
      }
    };
    await Promise.all(Array.from({ length: 8 }, poste)); this.pret = true;
  }
  libere() { this.fini = true; this.tables.clear(); this.octets = 0; }

  /** Joue la recette CORPS fois hors ligne, chaque fois sur ses propres voies, et garde chaque voie jusqu'à son dernier son. */
  async rends(nom, o, duree = DUREE) {
    const A = this.a, f = A.ctx.sampleRate, voies = CORPS + (nom === "gunshot" ? ECHOS : 0), off = new OfflineAudioContext(voies, Math.ceil(duree * f), f), bus = off.createChannelMerger(voies);
    bus.connect(off.destination); let fin = 0;
    // Un contexte préparé puis abandonné n'est jamais rendu à la mémoire (3 Mo et plus chacun, 30 Mo par partie) : il va jusqu'au bout, dans le vide.
    const refait = () => { off.startRendering().catch(() => {}); return this.rends(nom, o, fin + 0.5); };
    // les recettes ne connaissent du moteur que l'heure et ces quatre fabriques
    const ctx = { state: "running", currentTime: 0, sampleRate: f }; for (const k of ["createGain", "createOscillator", "createBufferSource", "createBiquadFilter"]) ctx[k] = () => off[k]();
    for (let i = 0; i < CORPS; i++) {
      const corps = off.createGain(), echo = off.createGain(); corps.connect(bus, 0, i); if (CORPS + i < voies) echo.connect(bus, 0, CORPS + i);
      const F = Object.create(A, Object.getOwnPropertyDescriptors({ ctx, rendus: null, quiet: false, sfx: corps, out: () => corps, sfxReverb: () => echo, keep: (_s, t) => { if (t > fin) fin = t; } }));
      F.play(nom, o);
      // recette longue (fusil à lunette, pompe) : on repart avec la bonne durée dès le premier tirage
      if (!i && fin + 0.45 > duree) return refait();
    }
    if (fin + 0.06 > duree) return refait();
    const R = await off.startRendering(), L = [];
    for (let i = 0; i < voies; i++) {
      const d = R.getChannelData(i); let n = d.length; while (n > 1 && Math.abs(d[n - 1]) < MUET) n--;
      const b = A.ctx.createBuffer(1, n, f); b.copyToChannel(d.subarray(0, n), 0); L.push(b);
    }
    // une recette sans écho (Lance-dragées, saucisse) ne lit qu'une source
    const echos = L.slice(CORPS).filter(b => b.length > 1); return { corps: L.slice(0, CORPS), echos: echos.length === ECHOS ? echos : null };
  }
}
