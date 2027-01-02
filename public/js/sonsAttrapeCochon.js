// Sons du mode Attrape-cochon, fabriqués sur place (aucun fichier). opts.s : le nom, opts.k : la force.
const H = { cochon_pomme: 1.15, cochon_cochanus: .7, cochon_statue: .66, cochon_bierre: .82, cochon_trauma: 1.3, cochon_citron: 1.2, cochon_rappeur: .85, cochon_chicha: .78, cochon_cite: .88, cochon_debile: 1.05 };
export function sonAttrape(A, dest, o) {
  const k = o.k ?? .6, r = (a, b) => a + Math.random() * (b - a), t = (type, f0, f1, dur, vol, delay = 0, a = .005) => A.tone({ type, f0, f1, dur, vol, delay, a, dest }), n = (type, f0, f1, dur, vol, delay = 0, q = 1, a = .003) => A.noise({ type, f0, f1, dur, vol, delay, q, a, dest });
  switch (o.s) {
    case "couine": { // couinement : deux voix rauques qui montent puis se cassent
      const h = (H[o.cochon] || 1) * r(.92, 1.1), d = r(.22, .34) + k * .22, base = 520 * h * (1 + k * .45), courbe = [0, .5, 1, .82, 1, .6, 0].map(v => v * (.1 + .09 * k));
      for (const [de, type, v] of [[1, "sawtooth", 1], [1.51, "square", .22], [2.02, "sawtooth", .35]]) A.shapedTone({ dur: d, type, curve: courbe.map(c => c * v), fcurve: [.7, 1.25, 1.45, 1.3, 1.55, 1.05, .8].map(c => c * base * de * r(.985, 1.015)), dest });
      n("bandpass", 1900 * h, 2800 * h, d * .9, .05 + .05 * k, 0, 1.6, .02); break; }
    case "prend": n("lowpass", 900, 200, .14, .4); t("sine", 190, 90, .16, .35); t("triangle", 520, 780, .12, .12, .05); break;
    case "vole": n("bandpass", 700, 2200, .12, .3, 0, 1.4); t("triangle", 300, 620, .1, .2); t("triangle", 620, 930, .13, .2, .09); break;
    case "perd": t("sine", 620, 190, .28, .2); n("bandpass", 1800, 500, .2, .2, 0, 1.2); break;
    case "glisse": n("bandpass", 1400, 3000, .16, .28, 0, 3); t("sine", 340, 700, .13, .15); break;
    case "plonge": n("bandpass", 320, 1500, .32, .28, 0, 1.2, .05); break;
    case "aplat": n("lowpass", 520, 90, .24, .6); t("sine", 95, 42, .22, .5); n("bandpass", 1500, 700, .34, .12, .06, 1, .03); break;
    case "epaule": n("lowpass", 700, 140, .13, .55); t("sine", 130, 55, .14, .5); break;
    case "chute": t("sine", 1050, 260, .55, .12, 0, .05); break;
    case "choc": n("lowpass", 420, 50, .5, .9); t("sine", 78, 30, .5, .8); n("highpass", 2600, 1800, .12, .2); break;
    case "serre": n("bandpass", 480, 260, .1, .25, 0, 1.4); break;
    case "pare": t("triangle", 440, 880, .09, .2); t("triangle", 880, 1320, .12, .16, .07); n("lowpass", 800, 200, .09, .3); break;
    case "ruade": n("bandpass", 260, 820, .42, .16, 0, 2.2, .2); break;
    case "coup": n("lowpass", 800, 120, .16, .5); t("square", 150, 70, .12, .16); break;
    case "boost": t("sawtooth", 160, 620, .4, .12, 0, .03); n("bandpass", 500, 3400, .5, .26, 0, 1.1, .05); t("triangle", 660, 1320, .2, .14, .12); break;
    case "tremplin": t("sine", 150, 560, .24, .34); t("triangle", 300, 1020, .2, .12, .03); n("lowpass", 1200, 300, .1, .25); break;
    case "courant": n("bandpass", 300, 950, .6, .2, 0, .8, .1); break;
    case "sabots": n("bandpass", r(900, 1300), 500, .03, .22 * k, 0, 1.5, .001); break;
    case "moulin": for (let i = 0; i < 9; i++) n("bandpass", r(800, 1400), 600, .03, .2, i * .035, 1.4, .001); break;
    case "derape": n("bandpass", 1500, 700, .3, .2, 0, 2.2, .01); break;
    case "tic": t("square", 1180, 1180, .05, .09); t("sine", 590, 590, .07, .12); break;
    case "gong": t("sine", 196, 190, 1.1, .3); t("sine", 297, 290, .8, .14); t("triangle", 590, 580, .4, .1); break;
  }
}
