// Mode nuit du launcher : icônes, lucioles et étoiles filantes. Rien ici ne tourne tant que la nuit n'est pas choisie.
// NUIT.icone(nom) → <svg> de nuit, ou null si le nom n'existe pas (le launcher garde alors son trait de jour).
// NUIT.ciel(canvas, options) → { dessine(maintenant), arrete() } : lucioles et étoiles filantes, à la cadence de l'appelant.
// Chaque dessin est propre à la nuit : verre teinté, lampe allumée dedans, petit détail nocturne. Classes : v verre, l lampe, t trait, o ombre.
const NUIT = (() => {
  const LUNE = (x, y, r) => `<path class="l" d="M${x + r * .25} ${y - r}a${r} ${r} 0 1 0 ${r * .82} ${r * 1.32}a${r * .84} ${r * .84} 0 0 1 ${-r * .82} ${-r * 1.32}z"/>`;
  const ASTRE = (x, y, r) => `<path class="l" d="M${x} ${y - r}q${r * .18} ${r * .82} ${r} ${r}q${-r * .82} ${r * .18} ${-r} ${r}q${-r * .18} ${-r * .82} ${-r} ${-r}q${r * .82} ${-r * .18} ${r} ${-r}z"/>`;
  const D = {
    // Bascule : le jour est un soleil-bonbon, la nuit une lune endormie avec son lampion.
    jour: `<g class="t"><path d="M12 2.2v2.6M12 19.2v2.6M2.200 12h2.600M19.200 12h2.600M5 5l1.900 1.900M17.100 17.100 19 19M19 5l-1.900 1.900M6.900 17.100 5 19"/></g><circle class="v" cx="12" cy="12" r="5.200"/><path class="l" d="M12 8.600a3.400 3.400 0 1 1-3.400 3.400 2.300 2.300 0 0 1 4.600 0 1.200 1.200 0 0 1-2.400 0z"/>`,
    nuit: `<path class="v" d="M13.500 2.600a9.600 9.600 0 1 0 7.900 13.200A8 8 0 0 1 13.500 2.600z"/><path class="t" d="M7 13.200q1.300 1.200 2.600 0M18.200 3v3.200"/><path class="l" d="M16.200 8.200a2 2 0 0 1 4 0 2 2 0 0 1-4 0zM9.600 16.900q1.300.7 2.500-.2"/>`,
    // Pages
    accueil: `<path class="v" d="M3.200 11.400 12 3.600l8.800 7.800v7.200a2 2 0 0 1-2 2H5.200a2 2 0 0 1-2-2z"/><path class="l" d="M9.300 20.600v-5.200a2.700 2.700 0 0 1 5.400 0v5.200z"/><path class="t" d="M1.800 12.400 12 3.400l10.200 9M17.600 7.400V3.200"/>${LUNE(12, 9.300, 1.500)}`,
    notes: `<path class="t" d="M2.500 6.800 8.600 9M2.200 12.600l5.200-.5M4.800 19l4-3.600"/><path class="v" d="m15 4.400 2.200 4.700 5 .7-3.700 3.600.9 5.200-4.600-2.500-4.700 2.500.9-5.200-3.700-3.600 5.100-.7z"/>${ASTRE(14.900, 11.800, 3)}`,
    modes: `<path class="t" d="M12 1.800v2.400M12 19.600v2.600M9.600 21l2.400-1.400 2.400 1.400"/><path class="v" d="M12 4.800c5 0 8.400 3.200 8.400 7.200S17 19.200 12 19.200 3.600 16 3.600 12 7 4.800 12 4.800z"/><path class="l" d="M12 6.600c1.900 1.200 2.900 3.200 2.900 5.400s-1 4.200-2.900 5.400c-1.900-1.200-2.900-3.200-2.900-5.400s1-4.200 2.900-5.400z"/><path class="o" d="M7.300 6.200q-2.300 5.800 0 11.600M16.700 6.200q2.300 5.800 0 11.600"/><path class="t" d="M8.600 4.600h6.800M8.600 19.400h6.800"/>`,
    installation: `<path class="v" d="M12 2.600c5.600 0 9.800 2 9.800 4.900S17.600 12.400 12 12.400 2.200 10.400 2.200 7.500 6.400 2.600 12 2.600z"/><path class="l" d="M12 4c2 .9 3 2 3 3.500s-1 2.600-3 3.500c-2-.9-3-2-3-3.500S10 4.900 12 4z"/><path class="t" d="M8.400 12.200v2.200h7.200v-2.200M12 16.400v5M9.400 19.200l2.600 2.600 2.600-2.600"/>`,
    reglages: `<path class="v" d="m12 2 1.500 2.500 2.800-.8.700 2.800 2.900.7-.8 2.900L21.600 12l-2.500 1.900.8 2.900-2.900.7-.7 2.800-2.800-.8L12 22l-1.500-2.500-2.800.8-.7-2.800-2.900-.7.8-2.900L2.400 12l2.500-1.900-.8-2.900 2.900-.7.700-2.800 2.800.8z"/>${LUNE(11.700, 12.200, 4)}`,
    // Actions
    pause: `<rect class="v" x="5" y="3.600" width="5" height="16.800" rx="2.500"/><rect class="v" x="14" y="3.600" width="5" height="16.800" rx="2.500"/><path class="l" d="M7.500 8.400a1.500 1.500 0 0 1 1.500 1.500v4.200a1.500 1.500 0 0 1-3 0V9.900a1.500 1.500 0 0 1 1.500-1.500zM16.500 8.400a1.500 1.500 0 0 1 1.500 1.500v4.200a1.500 1.500 0 0 1-3 0V9.900a1.500 1.500 0 0 1 1.500-1.500z"/>`,
    dossier: `<path class="v" d="M2.600 6.800a2 2 0 0 1 2-2h4.200l2.300 2.600h8.300a2 2 0 0 1 2 2v8.400a2 2 0 0 1-2 2H4.600a2 2 0 0 1-2-2z"/><path class="o" d="M2.800 10.800h18.400"/>${ASTRE(12, 15.200, 3.400)}`,
    outil: `<path class="v" d="M8.800 8.400h6.400l1.700 9.800a2 2 0 0 1-2 2.400H9.100a2 2 0 0 1-2-2.400z"/><path class="t" d="M9 8.200V6a3 3 0 0 1 6 0v2.200M7.600 20.800h8.800"/><path class="l" d="M12 10.400q2.900 3 1.900 5.400a2.100 2.100 0 0 1-3.800 0q-.7-1.700.6-3 .5 1 1 .9.900-1.100.3-3.300z"/>`,
    corbeille: `<path class="v" d="M5.400 8.200h13.200l-1.200 11a2 2 0 0 1-2 1.800H8.600a2 2 0 0 1-2-1.800z"/><path class="t" d="M3.800 7.200 17.600 4M9.400 5.800l-.4-1.900 3.600-.8.400 1.900"/><path class="o" d="M9.700 11.600l.4 6M14.300 11.600l-.4 6"/>${ASTRE(20.200, 9.200, 2)}`,
    copie: `<rect class="o" x="3" y="3" width="12.600" height="12.600" rx="3"/><rect class="v" x="8" y="8" width="13" height="13" rx="3"/>${LUNE(14.200, 14.700, 3.300)}`,
    cadenas: `<path class="t" d="M7.800 10.600V8a4.200 4.200 0 0 1 8.400 0v2.600"/><rect class="v" x="4.600" y="10.400" width="14.800" height="10.600" rx="3.200"/><path class="l" d="M12 12.800a2 2 0 0 1 1 3.700l.5 2.100h-3l.5-2.100a2 2 0 0 1 1-3.700z"/>`,
    journal: `<path class="v" d="M5 5.600a2.600 2.600 0 0 1 2.600-2.600H19v18H7.600A2.600 2.600 0 0 1 5 18.400z"/><path class="t" d="M5 18.200a2.400 2.400 0 0 1 2.600-2.200H19M15.600 3v6l-1.700-1.300L12.200 9V3"/>${ASTRE(9, 9.800, 2.200)}`,
    coche: `<circle class="v" cx="12" cy="12" r="9.200"/><path class="k" d="m7.400 12.400 3.200 3.200 6-6.800"/>`,
    // État du serveur : phare allumé, phare voilé, phare éteint.
    bon: `<path class="v" d="M9.600 9h4.800l1.500 12H8.100z"/><path class="l" d="M9.200 4.600h5.600V9H9.200z"/><path class="t" d="M8.200 4.600 12 2l3.800 2.600M17.400 5.400l4-1.400M17.400 8l4 1.400M6.600 5.400l-4-1.400M6.600 8l-4 1.400M7.200 21.200h9.600"/>`,
    lent: `<path class="v" d="M9.600 9h4.800l1.500 12H8.100z"/><path class="l" d="M9.200 4.600h5.600V9H9.200z"/><path class="t" d="M8.200 4.600 12 2l3.800 2.600M7.200 21.200h9.600M17.600 6.800h3.200M3.200 6.800h3.200"/>`,
    coupe: `<path class="v" d="M9.600 9h4.800l1.500 12H8.100z"/><path class="t" d="M9.200 4.600h5.600V9H9.200zM8.200 4.600 12 2l3.800 2.600M7.200 21.200h9.600"/><path class="o" d="M18 4.600h3.400L18 8.600h3.400"/>`,
    jouer: `<path class="v" d="M12 2.400a9.600 9.600 0 1 1 0 19.200 9.600 9.600 0 0 1 0-19.200z"/><path class="l" d="M9.800 7.500q0-1.200 1.100-.6l6 4.100q1 .8 0 1.600l-6 4.500q-1.100.6-1.100-.6z"/>`,
    // Fenêtre
    reduire: `<path class="t" d="M5 15.500q7 4 14 0"/>`, agrandir: `<path class="t" d="M9 4.800H6.800a2 2 0 0 0-2 2V9M15 4.800h2.200a2 2 0 0 1 2 2V9M9 19.200H6.800a2 2 0 0 1-2-2V15M15 19.200h2.200a2 2 0 0 0 2-2V15"/>${ASTRE(12, 12, 2.600)}`,
    restaurer: `<path class="t" d="M4.800 9H7a2 2 0 0 0 2-2V4.800M19.200 9H17a2 2 0 0 1-2-2V4.800M4.800 15H7a2 2 0 0 1 2 2v2.200M19.200 15H17a2 2 0 0 0-2 2v2.200"/>`, fermer: `<path class="t" d="M6 6q4.500 4.500 6 6t6 6M18 6q-4.500 4.500-6 6t-6 6"/>`,
  };
  const moules = {};
  function icone(nom) {
    if (!D[nom]) return null;
    if (!moules[nom]) { const m = document.createElement("template"); m.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="ic-nuit" viewBox="0 0 24 24" aria-hidden="true">${D[nom]}</svg>`; moules[nom] = m.content.firstChild; }
    return moules[nom].cloneNode(true);
  }
  /** Une luciole est une tache pré-dessinée : aucun dégradé ni flou n'est recalculé pendant l'animation. */
  function ciel(c, { count = 20, colors = ["#ffe08a", "#ffb3d4", "#a8fbe6"], filantes = true } = {}) {
    const r = Math.random, g = c.getContext("2d"), points = colors.map(k => { const t = document.createElement("canvas"); t.width = t.height = 48; const p = t.getContext("2d"), d = p.createRadialGradient(24, 24, 0, 24, 24, 24); d.addColorStop(0, "#fff"); d.addColorStop(.12, k); d.addColorStop(.3, k + "66"); d.addColorStop(1, k + "00"); p.fillStyle = d; p.fillRect(0, 0, 48, 48); return t; });
    const l = Array.from({ length: Math.min(40, count) }, (_, i) => ({ x: r(), y: .3 + r() * .62, a: r() * 7, b: r() * 7, v: .3 + r() * .5, t: 11 + r() * 15, i: points[i % points.length] }));
    let avant = 0, suivante = 4 + r() * 6, trait = null, temps = 0;
    function dessine(now) {
      const dt = Math.min(.1, (now - avant) / 1000); avant = now; temps += dt;
      const k = Math.min(1, devicePixelRatio) * .75, W = Math.round(innerWidth * k), H = Math.round(innerHeight * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter";
      for (const p of l) { p.a += p.v * dt; const x = p.x + Math.sin(p.a) * .035 + Math.sin(p.a * .43 + p.b) * .05, y = p.y + Math.cos(p.a * .8 + p.b) * .05, e = Math.sin(temps * p.v * 2.2 + p.b), s = p.t * k; if (e <= -.35) continue; g.globalAlpha = Math.min(1, (e + .35) * .8); g.drawImage(p.i, x * W - s / 2, y * H - s / 2, s, s); }
      if (filantes && !trait && temps > suivante) trait = { x: .12 + r() * .6, y: .08 + r() * .18, d: 0, l: .16 + r() * .12, c: colors[r() * colors.length | 0] };
      if (trait) { trait.d += dt / .95; const u = trait.d, q = Math.max(0, u - .32), x1 = (trait.x + trait.l * u) * W, y1 = trait.y * H + trait.l * u * W * .36, x0 = (trait.x + trait.l * q) * W, y0 = trait.y * H + trait.l * q * W * .36, d = g.createLinearGradient(x0, y0, x1, y1); d.addColorStop(0, trait.c + "00"); d.addColorStop(1, "#ffffff"); g.globalAlpha = Math.sin(Math.min(1, u) * Math.PI); g.strokeStyle = d; g.lineWidth = 2.2 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); if (u >= 1) { trait = null; suivante = temps + 7 + r() * 12; } }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    }
    return { dessine, arrete() { c.width = 1; } };
  }
  return { icone, ciel, noms: Object.keys(D) };
})();
