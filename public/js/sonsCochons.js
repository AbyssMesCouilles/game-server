// « Groink groink » : une corde vocale rauque passée dans trois résonances de groin, un reniflement, un clap sec. Une voix par cochon.
// h : hauteur, l : longueur, r : rauque, n : souffle, m : deuxième cri par rapport au premier
const VOIX = {
  cochon_pomme: { h: 1.28, l: .9, r: 46, n: .8, m: 1.16 },    // petit et vif
  cochon_cite: { h: .84, l: .86, r: 38, n: 1.2, m: .92 },     // grave et sec
  cochon_bierre: { h: .76, l: 1.25, r: 27, n: 1.35, m: .84 }, // rond, traîne comme un rot
  cochon_emo: { h: 1, l: 1.3, r: 33, n: .9, m: .8 },          // soupire
  cochon_trauma: { h: 1.5, l: .8, r: 61, n: 1.1, m: 1.3 },    // affolé
  cochon_cube: { h: .88, l: .8, r: 42, n: .9, m: 1 },         // carré, deux fois la même note
  cochon_citron: { h: 1.36, l: .95, r: 52, n: 1.3, m: .8 },   // pressé : ça couine puis ça retombe
  cochon_neige: { h: 1.05, l: 1.15, r: 70, n: 1.25, m: 1.05 }, // il grelotte
  cochon_debile: { h: 1.12, l: 1.4, r: 24, n: 1.5, m: .7 },   // baveux
  cochon_ferrero: { h: .96, l: 1, r: 34, n: 1, m: 1.12 },     // gourmand
  cochon_coquillage: { h: 1.18, l: .85, r: 48, n: 1.4, m: 1.2 }, // plein de nez
  cochon_cochanus: { h: .68, l: 1.3, r: 29, n: 1.7, m: .9 },  // énorme
  cochon_rappeur: { h: .8, l: .7, r: 40, n: .8, m: 1.34 },    // en rythme
  cochon_jiangshi: { h: .74, l: 1.55, r: 19, n: 1.1, m: .72 }, // d'outre-tombe
  cochon_chicha: { h: .7, l: 1.2, r: 22, n: 1.6, m: .88 },    // enfumé
  cochon_statue: { h: .62, l: 1.1, r: 36, n: .5, m: 1 },      // métal creux
  cochon_monocle: { h: .92, l: 1.05, r: 30, n: .6, m: 1.06 }, // distingué
};
const CRI = [.55, .72, 1.25, 1.55, 1.3, .9, .7], FORCE = [0, .55, .8, 1, .85, .45, 0], RESO = [[430, 820, 560], [1150, 1900, 1350], [2500, 2900, 2600]];
function un(A, dest, t, d, h, V, force) {
  const c = A.ctx, sortie = c.createGain(), rauque = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  sortie.gain.value = 0; sortie.gain.setValueCurveAtTime(FORCE.map(v => v * force), t, d); sortie.connect(dest);
  rauque.gain.setValueAtTime(.55, t); lfo.type = "square"; lfo.frequency.setValueAtTime(V.r, t); lfo.frequency.linearRampToValueAtTime(V.r * 1.5, t + d);
  lg.gain.setValueAtTime(.45, t); lg.gain.linearRampToValueAtTime(.16, t + d * .55); lfo.connect(lg).connect(rauque.gain); lfo.start(t); lfo.stop(t + d + .05); A.keep(lfo, t + d);
  for (const [i, pts] of RESO.entries()) { const f = c.createBiquadFilter(), g = c.createGain(); f.type = "bandpass"; f.Q.value = [3.2, 5, 6][i]; f.frequency.setValueCurveAtTime(pts.map(v => v * Math.sqrt(h)), t, d); g.gain.value = [1.5, 1.1, .6][i]; rauque.connect(f).connect(g).connect(sortie); }
  for (const de of [1, 1.013]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.setValueCurveAtTime(CRI.map(v => v * 165 * h * de), t, d); o.connect(rauque); o.start(t); o.stop(t + d + .05); A.keep(o, t + d); }
  A.noise({ dur: d * .5, vol: .11 * V.n * force, type: "bandpass", f0: 900 * h, f1: 1900 * h, q: 1.4, a: .02, dest, at: t });
  A.noise({ dur: .035, vol: .12 * force, type: "bandpass", f0: 1700 * h, q: 1.1, a: .001, dest, at: t + d * .93 });
}
export function groinkGroink(A, dest, id) {
  const V = VOIX[id] || VOIX.cochon_monocle, t = A.ctx.currentTime + .005, h = V.h * (.95 + Math.random() * .1), d = .27 * V.l;
  un(A, dest, t, d, h, V, .3); un(A, dest, t + .34, d * 1.12, h * V.m, V, .34);
}
