// Ligne de vue contre les seuls murs pleins : un personnage caché derrière un mur n'est ni dessiné ni animé.
// Jamais décidé de près, ni là où son ombre pourrait se voir : l'image reste exactement la même.
const NX = 9, NY = 10, HAUT = { x: 0, y: 1, z: 0 };
const C = 4, clef = (i, j) => (i + 512) * 1024 + j + 512;

/** Murs qui cachent vraiment : boîtes dessinées, opaques et assez grandes (ni vitre, ni grillage, ni boîte invisible, ni porte). */
export function vueDirecte(colliders) {
  const grille = new Map(); let n = 0;
  for (const c of colliders) {
    if (!c.plein) continue; const a = c.max.x - c.min.x, b = c.max.y - c.min.y, d = c.max.z - c.min.z; if ((a > 0.9) + (b > 0.9) + (d > 0.9) < 2) continue; n++;
    for (let i = Math.floor(c.min.x / C); i <= Math.floor(c.max.x / C); i++) for (let j = Math.floor(c.min.z / C); j <= Math.floor(c.max.z / C); j++) { const k = clef(i, j), l = grille.get(k); if (l) l.push(c); else grille.set(k, [c]); }
  }
  let ox = 0, oy = 0, oz = 0, dx = 0, dy = 0, dz = 0;
  /** Le segment o → o + d traverse-t-il cette boîte (loin de ses deux bouts) ? */
  const coupe = c => {
    if (c.disabled) return false; let t0 = 0.002, t1 = 0.985, p, q; const mn = c.min, mx = c.max;
    if (Math.abs(dx) < 1e-7) { if (ox < mn.x || ox > mx.x) return false; } else { p = (mn.x - ox) / dx; q = (mx.x - ox) / dx; if (p > q) { const t = p; p = q; q = t; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false; }
    if (Math.abs(dy) < 1e-7) { if (oy < mn.y || oy > mx.y) return false; } else { p = (mn.y - oy) / dy; q = (mx.y - oy) / dy; if (p > q) { const t = p; p = q; q = t; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false; }
    if (Math.abs(dz) < 1e-7) { if (oz < mn.z || oz > mx.z) return false; } else { p = (mn.z - oz) / dz; q = (mx.z - oz) / dz; if (p > q) { const t = p; p = q; q = t; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false; }
    return true;
  };
  /** Mur qui coupe le segment, ou null. deja : mur trouvé la dernière fois, essayé en premier (presque toujours le bon). */
  const mur = (ax, ay, az, bx, by, bz, deja = null) => {
    ox = ax; oy = ay; oz = az; dx = bx - ax; dy = by - ay; dz = bz - az; if (deja && coupe(deja)) return deja;
    let i = Math.floor(ax / C), j = Math.floor(az / C); const ei = Math.floor(bx / C), ej = Math.floor(bz / C), si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const di = Math.abs(dx) > 1e-7 ? C / Math.abs(dx) : Infinity, dj = Math.abs(dz) > 1e-7 ? C / Math.abs(dz) : Infinity;
    let ti = di === Infinity ? Infinity : ((i + (si > 0 ? 1 : 0)) * C - ax) / dx, tj = dj === Infinity ? Infinity : ((j + (sj > 0 ? 1 : 0)) * C - az) / dz;
    for (let k = 0; k < 160; k++) {
      const l = grille.get(clef(i, j)); if (l) for (let q = 0; q < l.length; q++) if (coupe(l[q])) return l[q];
      if (i === ei && j === ej) return null;
      if (ti < tj) { i += si; ti += di; } else { j += sj; tj += dj; }
    }
    return null;
  };
  let sx = 0, sz = 0, px = 0, py = 0, pz = 0, ix = 0, iy = 0, iz = 0;
  const vise = (e, h) => { ox = ix; oy = iy; oz = iz; dx = px + sx * e - ix; dy = py + h - iy; dz = pz + sz * e - iz; };
  /** Ce mur cache-t-il les quatre coins du morceau ? */
  const couvre = (w, g, d, b, t) => { vise(g, b); if (!coupe(w)) return false; vise(d, b); if (!coupe(w)) return false; vise(d, t); if (!coupe(w)) return false; vise(g, t); return coupe(w); };
  /** Œil dans ce mur ou tout contre : on voit au travers (ses faces ont leur dos tourné, ou passent sous le plan proche de la caméra). */
  const colle = c => ix > c.min.x - 0.2 && ix < c.max.x + 0.2 && iy > c.min.y - 0.2 && iy < c.max.y + 0.2 && iz > c.min.z - 0.2 && iz < c.max.z + 0.2;
  /** Pareil pour les huit coins d'un volume : la face tournée vers l'œil, puis celle d'en face. */
  const volume = (w, p, ux, uz, r, b, t) => { px = p.x - ux; pz = p.z - uz; if (!couvre(w, -r, r, b, t)) return false; px = p.x + ux; pz = p.z + uz; return couvre(w, -r, r, b, t); };
  const vx = new Float64Array(3); let cx = 0, cy = 0, cz = 0, neuf = true;
  return {
    murs: n, mur,
    /** Une fois par image : vitesse de l'œil, pour voir un huitième de seconde en avance ce qu'un coin de mur va découvrir. */
    oeil(p, dt) {
      if (neuf || dt <= 0) { neuf = false; vx.fill(0); } else { const k = Math.min(1, dt * 12), f = 1 / dt; vx[0] += ((p.x - cx) * f - vx[0]) * k; vx[1] += ((p.y - cy) * f - vx[1]) * k; vx[2] += ((p.z - cz) * f - vx[2]) * k; }
      cx = p.x; cy = p.y; cz = p.z;
    },
    /** Vrai si, vu de l'œil exact, UN SEUL mur couvre tout ce que ce personnage peut occuper : pas un pixel de lui ne peut se voir dans cette image.
     *  r : rayon autour de son axe (couché ou avec un fusil lourd, il dépasse de 1,48 m) ; haut : hauteur au-dessus de ses pieds ; bas : profondeur sous ses pieds. m : mémoire. */
    cacheSur(m, p, oeil, r, haut, bas) {
      const ex = p.x - oeil.x, ez = p.z - oeil.z, l = Math.hypot(ex, ez); if (l < r + 0.5) return false;
      ix = oeil.x; iy = oeil.y; iz = oeil.z; sx = -ez / l; sz = ex / l; py = p.y; const ux = ex / l * r, uz = ez / l * r;
      if (m.murSur && !colle(m.murSur) && volume(m.murSur, p, ux, uz, r, -bas, haut)) return true;
      const c = mur(ix, iy, iz, p.x, p.y + 1.1, p.z); if (!c || c === m.murSur || colle(c) || !volume(c, p, ux, uz, r, -bas, haut)) return false; m.murSur = c; return true;
    },
    /** Vrai si on peut voir ne serait-ce qu'un bout du personnage, maintenant ou dans un huitième de seconde.
     *  1. Un seul mur (boîte convexe) cache les quatre coins de sa silhouette, bras et objet compris : caché à coup sûr, vérifié à chaque image.
     *  2. Sinon, quinze fois par seconde, une grille serrée de points (un tous les 22 cm, décalée à chaque passage) : un seul point visible suffit
     *     à le dessiner, et il le reste une demi-seconde. m : mémoire du personnage ; p : ses pieds ; t : heure en ms. */
    voit(m, p, t) {
      const M = m.murs ||= { un: [null, null], pt: new Array(2 * NX * NY).fill(null), t: 0, vu: true, garde: 0, n: 0, ok: 0 }, L = Math.hypot(vx[0], vx[1], vx[2]), a = L > 0.05 ? Math.min(0.125, 1.6 / L) : 0, fin = a ? 2 : 1;
      const ex = p.x - cx, ez = p.z - cz, l = Math.hypot(ex, ez) || 1; sx = -ez / l; sz = ex / l; px = p.x; py = p.y; pz = p.z;
      let seul = true;
      for (let s = 0; s < fin && seul; s++) {
        ix = cx + vx[0] * a * s; iy = cy + vx[1] * a * s; iz = cz + vx[2] * a * s; if (M.un[s] && couvre(M.un[s], -1, 1, -0.06, 2.15)) continue;
        const c = mur(ix, iy, iz, p.x, p.y + 1.1, p.z); if (!c) { M.vu = true; M.ok = 0; M.t = t; M.garde = t + 450; return true; } if (couvre(c, -1, 1, -0.06, 2.15)) M.un[s] = c; else seul = false;
      }
      if (seul) { M.vu = false; M.t = t; return false; }
      if (t < M.garde) return true; if (t < M.t) return M.vu; M.t = t + 55 + Math.random() * 15; M.n = (M.n + 1) % 5;
      const de = (M.n * 0.4 % 1 - 0.5) * 0.2, dh = (M.n * 0.6 % 1 - 0.5) * 0.2;
      for (let s = 0; s < fin; s++) {
        const x = cx + vx[0] * a * s, y = cy + vx[1] * a * s, z = cz + vx[2] * a * s;
        for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
          const e = -0.88 + 1.76 * i / (NX - 1) + de, h = 0.06 + 2 * j / (NY - 1) + dh, k = (s * NX + i) * NY + j, w = mur(x, y, z, p.x + sx * e, p.y + h, p.z + sz * e, M.pt[k] || (j ? M.pt[k - 1] : null));
          if (!w) { M.vu = true; M.ok = 0; M.garde = t + 450; return true; } M.pt[k] = w;
        }
      }
      return M.vu = ++M.ok < 4; // quatre contrôles décalés d'affilée : même une fente de quelques centimètres se trouve
    },
    /** Sous un toit : son ombre au soleil ne peut pas se voir. */
    couvert(p, monde) { return monde.raycast({ x: p.x, y: p.y + 2.05, z: p.z }, HAUT, 14) != null; },
  };
}
