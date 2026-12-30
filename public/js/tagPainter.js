// Peinture des étiquettes (pseudos, vie des infectés, objets au sol) et des chiffres de dégâts, à l'écart du jeu.
// Peindre dans un canvas puis le donner à la carte graphique bloquait l'image de 4 à 20 ms : le navigateur devait relire le
// canvas et attendre que la carte ait fini. Un ouvrier (Worker) peint avec le même code et rend un simple tableau de pixels.
// Sans ouvrier (vieux navigateur, erreur, silence de plus de 5 s), la même peinture se fait ici, comme avant.

/** Tout ce qui peint. Cette fonction part aussi, en texte, dans l'ouvrier : elle ne doit rien utiliser d'extérieur. */
function peintre(W, H, FOOT, GW, GH, BIG, STYLES) {
  const SHADOWS = [["#000", 3, 1], ["rgba(0,0,0,0.8)", 6, 0]];
  const police = (p, fam) => `${p.weight || 600} ${p.size}px ${fam[p.font || "ui"]}`;
  function etiquette(g, tag, k, fam) {
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    let bottom = H - FOOT - (tag.bars ? (tag.bars.sh > 0 ? 12 : 6 + 2 * (tag.infected || 0)) : 0);
    for (let i = tag.lines.length - 1; i >= 0; i--) {
      const parts = tag.lines[i]; let total = 0, asc = 0, desc = 0;
      for (const p of parts) {
        g.font = police(p, fam); g.letterSpacing = (p.sp || 0) + "px";
        const m = g.measureText(p.t); p.w = m.width; total += m.width; asc = Math.max(asc, m.fontBoundingBoxAscent); desc = Math.max(desc, m.fontBoundingBoxDescent);
      }
      const fit = Math.min(1, (W - 14) / total); let x = (W - total * fit) / 2;
      for (const p of parts) {
        g.font = police(p, fam); g.letterSpacing = (p.sp || 0) + "px"; g.fillStyle = p.color || "#e9edf2";
        for (const [c, blur, dy] of p.glow ? SHADOWS.concat([[p.glow, 6, 0]]) : SHADOWS) { g.shadowColor = c; g.shadowBlur = blur * k; g.shadowOffsetY = dy * k; g.fillText(p.t, x, bottom - desc, p.w * fit); }
        x += p.w * fit;
      }
      g.shadowColor = "transparent"; bottom -= asc + desc;
    }
  }
  /** Dix chiffres en trois styles : l'ombre dans une case, la couleur dans une autre. Rend les largeurs et les hauteurs de ligne. */
  function chiffres(g, k, fam) {
    const s = k * BIG, w = Math.round(GW * s), h = Math.round(GH * s), wide = [], line = [];
    STYLES.forEach((S, r) => {
      for (let i = 0; i < 20; i++) {
        const d = String(i % 10); g.save(); g.beginPath(); g.rect(i * w, r * h, w, h); g.clip(); g.setTransform(s, 0, 0, s, i * w, r * h);
        g.font = `700 ${S.size}px ${fam.display}`; g.textAlign = "center"; g.textBaseline = "alphabetic"; const m = g.measureText(d);
        if (i < 10) wide[r * 10 + i] = m.width; line[r] = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
        const y = GH / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2; g.fillStyle = S.color;
        // ombre seule : le chiffre est peint hors de la case, son ombre y revient
        if (i < 10) for (const [col, blur, dy] of [["#000", 4, 2], [S.glow[0], S.glow[1], 0]]) { g.shadowColor = col; g.shadowBlur = blur * s; g.shadowOffsetX = 4000; g.shadowOffsetY = dy * s; g.fillText(d, GW / 2 - 4000 / s, y); }
        else g.fillText(d, GW / 2, y);
        g.restore();
      }
    });
    return { wide, line };
  }
  /** Pixels prêts pour la carte graphique (couleurs multipliées par l'opacité). */
  function pixels(g, w, h) {
    const d = g.getImageData(0, 0, w, h).data;
    for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a && a < 255) { d[i] = Math.round(d[i] * a / 255); d[i + 1] = Math.round(d[i + 1] * a / 255); d[i + 2] = Math.round(d[i + 2] * a / 255); } }
    return new Uint8Array(d.buffer);
  }
  /** Une demande : { k, fam } et soit les lignes d'une étiquette, soit des pictogrammes, soit les chiffres. */
  function peins(toile, m, dessin) {
    const g = toile.getContext("2d", { willReadFrequently: true });
    const w = m.chiffres ? Math.round(GW * m.k * BIG) * 20 : Math.round(W * m.k), h = m.chiffres ? Math.round(GH * m.k * BIG) * 3 : Math.round(H * m.k);
    toile.width = w; toile.height = h; let plus = null;
    if (m.chiffres) plus = chiffres(g, m.k, m.fam);
    else if (m.icons) { g.setTransform(m.k, 0, 0, m.k, 0, 0); for (let i = 0; i < m.icons.table.length; i++) dessin(g, i, m.icons.step * i, m.icons.table); }
    else etiquette(g, m, m.k, m.fam);
    return { id: m.id, k: m.k, w, h, px: pixels(g, w, h), plus };
  }
  return { police, etiquette, peins };
}

/** Le programme de l'ouvrier : il charge les polices de la page, puis répond aux demandes dans l'ordre. */
function ouvrier(P, feuille) {
  const toile = new OffscreenCanvas(1, 1), dessins = {};
  const charge = async () => {
    const css = await (await fetch(feuille)).text();
    for (const [, bloc] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
      const lis = n => (bloc.match(new RegExp("(?:^|[;\\s])" + n + "\\s*:\\s*([^;]+)")) || [])[1]?.trim();
      const o = { style: lis("font-style") || "normal", weight: lis("font-weight") || "400" }, zone = lis("unicode-range"), src = lis("src"); if (zone) o.unicodeRange = zone;
      if (src) self.fonts.add(new FontFace(lis("font-family").replace(/["']/g, ""), src, o));
    }
  };
  const court = (p, ms) => Promise.race([p.then(() => true, () => true), new Promise(r => setTimeout(r, ms, false))]);
  const feuilleLue = feuille ? charge() : Promise.resolve();
  let file = court(feuilleLue, 1500).then(aTemps => { if (!aTemps) feuilleLue.then(() => postMessage({ polices: true }), () => {}); });
  self.onmessage = ({ data: m }) => {
    file = file.then(async () => {
      const besoin = m.chiffres ? [["700 34px " + m.fam.display, "0123456789"]] : (m.lines || []).flat().map(p => [P.police(p, m.fam), p.t]);
      const pretes = Promise.all(besoin.map(([f, t]) => self.fonts.load(f, t)));
      if (!await court(pretes, 1500)) pretes.then(() => postMessage({ polices: true }), () => {});
      const dessin = m.icons ? dessins[m.icons.code] ||= (0, eval)("(" + m.icons.code + ")") : null, r = P.peins(toile, m, dessin);
      postMessage(r, [r.px.buffer]);
    }).catch(e => postMessage({ id: m.id, rate: String(e) }));
  };
}

/** Atelier de peinture, commun à toutes les parties : une demande, une réponse (px : tableau de pixels). */
export class Atelier {
  constructor(...cotes) {
    this.P = peintre(...cotes); this.attente = new Map(); this.id = 0; this.toile = null; this.w = null; this.surPolices = new Set();
    try {
      if (typeof OffscreenCanvas === "undefined" || typeof FontFace === "undefined") return;
      const feuille = document.querySelector('link[rel="stylesheet"][href*="fonts.googleapis"]')?.href || "";
      const url = URL.createObjectURL(new Blob([`(${ouvrier})((${peintre})(...${JSON.stringify(cotes)}), ${JSON.stringify(feuille)});`], { type: "text/javascript" }));
      this.w = new Worker(url); this.w.onerror = () => this.repli(); this.w.onmessage = ({ data: r }) => {
        if (r.polices) { for (const f of this.surPolices) f(); return; }
        const d = this.attente.get(r.id); if (!d) return;
        this.attente.delete(r.id); d.suite(r.rate ? this.ici(d.m, d.dessin) : r);
      };
    } catch { this.w = null; }
  }
  demande(m, suite, dessin = null) {
    m.id = ++this.id;
    if (!this.w) { suite(this.ici(m, dessin)); return; }
    this.attente.set(m.id, { m, suite, dessin, t: performance.now() }); this.w.postMessage(m);
  }
  /** Même peinture, sur place (l'image attend, comme avant). */
  ici(m, dessin) { return this.P.peins(this.toile ||= document.createElement("canvas"), structuredClone(m), dessin); }
  /** Ouvrier muet depuis plus de 5 s : on reprend la main. */
  veille(now) { for (const d of this.attente.values()) { if (now - d.t > 5000) this.repli(); return; } }
  repli() {
    this.w?.terminate(); this.w = null; const reste = [...this.attente.values()]; this.attente.clear();
    for (const d of reste) d.suite(this.ici(d.m, d.dessin));
  }
}
