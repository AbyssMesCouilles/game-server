// Vague 3, lot « ecrans » : quatre écrans de chargement. Marche à suivre : RECETTE.md, § 10. Modèles : les scènes s1_ecran_… de loadscreens.js.
// Ce fichier n'importe RIEN : loadscreens.js lui passe ses décors (argument D).
// Contrôle du lot : LOT=ecrans node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
//
// Chaque écran est monté comme un décor de théâtre, du fond vers l'avant :
//   1. un ciel peint au pixel près pour le cadre (calque « fond »), 2. les personnages et les objets en 3D, éclairés pour de vrai,
//   3. des nuages peints posés entre les deux (calque « milieu »), 4. un premier plan flou et la lumière (calque « avant »).
// Rien n'est fabriqué au démarrage : tout naît dans props(), et loadscreens.js libère formes, matières et images après le dessin.

/** Hasard répétable : la même graine donne toujours la même image. */
const hasard = graine => { let s = graine * 9301 + 49297; return () => (s = (s * 16807 + 11) % 2147483647) / 2147483647; };
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const melange = (a, b, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");

/** Dégradé vertical sur tout le cadre : [[position, couleur], …]. */
function degrade(g, L, x = 0, y = 0, w = 1920, h = 1080) { const d = g.createLinearGradient(0, y, 0, y + h); for (const [k, c] of L) d.addColorStop(k, c); g.fillStyle = d; g.fillRect(x, y, w, h); }
/** Tache de lumière ronde, qui meurt en douceur. */
function halo(g, x, y, r, c, a = 1) { const d = g.createRadialGradient(x, y, 0, x, y, r); for (const [k, v] of [[0, 1], [.12, .74], [.25, .46], [.4, .24], [.6, .09], [.8, .025], [1, 0]]) d.addColorStop(k, rgba(c, a * v)); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); }
/** Éclat à quatre branches (flash, étoile). */
function eclat(g, x, y, r, c = "#ffffff", a = 1) {
  halo(g, x, y, r * .8, c, a * .7); g.fillStyle = rgba("#ffffff", a);
  for (const [k, t] of [[1, 0], [.42, Math.PI / 4]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * .045 : r * k, b = t + i * Math.PI / 4; g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } g.closePath(); g.fill(); }
}
/** Cumulus peint, boule par boule, du haut vers le bas. (x, y) : milieu de la base ; gros : boules plus grosses, pour un nuage étiré qui ne fait pas collier de perles ; cols : [lumière, corps, ombre] ; sx, sy : d'où vient la lumière. */
function nuage(g, x, y, w, h, cols, graine, { sx = -.4, sy = -.7, n = 90, gros = 1 } = {}) {
  const r = hasard(graine), L = [], b1 = r() * 6, b2 = r() * 6;
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, env = Math.pow(Math.max(0, 1 - u * u), .62) * (.62 + .24 * Math.sin(u * 5 + b1) + .14 * Math.sin(u * 11 + b2)), v = Math.pow(r(), .7) * env, R = h * gros * (.1 + .17 * r()) * (.55 + .45 * (1 - Math.abs(u))) * (1.15 - v * .45);
    L.push([x + u * w * .5, y - v * h + R * .2, R, v, u]);
  }
  L.sort((a, b) => a[1] - b[1]);
  for (const [px, py, R, v, u] of L) {
    // chaque boule est claire du côté du soleil et se fond dans la couleur de son étage de l'autre côté : pas de cerne
    const k = Math.max(0, Math.min(1, v * 1.15 + u * sx * .45)), corps = melange(cols[2], cols[1], Math.min(1, k * 1.5)), haut = melange(corps, cols[0], .25 + k * .75), bas = melange(corps, cols[2], .35), d = g.createRadialGradient(px + sx * R * .75, py + sy * R * .75, 0, px + sx * R * .75, py + sy * R * .75, R * 1.75);
    d.addColorStop(0, haut); d.addColorStop(.3, melange(haut, corps, .25)); d.addColorStop(.68, corps); d.addColorStop(1, bas);
    g.fillStyle = d; g.beginPath(); g.arc(px, py, R, 0, 7); g.fill();
  }
}
/** Banc de nuages sur toute la largeur. */
function banc(g, y, h, cols, graine, n = 5, o) { const r = hasard(graine + 77); for (let i = 0; i < n; i++) nuage(g, (i + .5) / n * 2100 - 90 + (r() - .5) * 180, y + (r() - .5) * h * .3, 2100 / n * (1.35 + r() * .5), h * (.7 + r() * .6), cols, graine + i * 13, o); }
/** Rayons de lumière partant d'un point. */
function rayons(g, x, y, L, c, a, graine = 3, n = 9, de = 0, a2 = Math.PI * 2) {
  const r = hasard(graine); for (let i = 0; i < n; i++) { const t = de + (i + r() * .7) / n * (a2 - de), e = .02 + r() * .05, d = g.createRadialGradient(x, y, 0, x, y, L); d.addColorStop(0, rgba(c, a * (.5 + r() * .5))); d.addColorStop(1, rgba(c, 0)); g.fillStyle = d; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t - e) * L, y + Math.sin(t - e) * L); g.lineTo(x + Math.cos(t + e) * L, y + Math.sin(t + e) * L); g.fill(); }
}

/** Étoile à cinq branches aux pointes rondes. */
function etoile(g, x, y, r, a = 0) { g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .5 : r, t = a - Math.PI / 2 + i * Math.PI / 5; g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } g.closePath(); g.lineJoin = "round"; g.lineWidth = r * .3; g.stroke(); g.fill(); }
/** Grand coup de brosse de droite à gauche : une pâte pleine, les sillons des poils, une attaque ronde aux poils effilés. pente : de combien le coup descend à gauche.
 *  Rend la fonction qui peint ses coulures, à appeler quand toutes les bandes sont posées. */
function coup(g, x0, x1, y, h, col, graine, pente = 0, coulures = 2) {
  const r = hasard(graine), sombre = melange(col, "#4a1470", .3), clair = melange(col, "#fff4e0", .4), b = r() * 6, w = x1 - x0;
  // le bord : la brosse est ronde, elle a tremblé, et quelques paquets de poils ont filé plus loin que les autres
  const bord = i => { const k = i / h * 2 - 1; return x0 + h * .95 * (1 - Math.sqrt(Math.max(0, 1 - k * k))) + 26 * Math.sin(i / h * 5 + b) + 13 * Math.sin(i / h * 13 + b * 2) + 7 * Math.sin(i / h * 31 + b * 5); };
  const haut = (x, i) => { const k = (x1 - x) / w; return y + i + pente * k * k + 9 * Math.sin(k * 3.4 + b) - (i / h - .5) * 16 * k; };
  // un poil : large à droite, une pointe qui s'arrondit à gauche
  const poil = (i, x, e, c, a, fin) => { const n = 9, L = [], f = Math.min(w * .5, fin); g.fillStyle = rgba(c, a); g.beginPath(); for (let j = 0; j <= n; j++) { const q = j / n, X = x + f * q * q + (j === n ? x1 - x - f : 0); L.push([X, haut(X, i), e * Math.min(1, Math.pow(q, .6))]); } L.forEach(([X, Y, E], j) => j ? g.lineTo(X, Y - E / 2) : g.moveTo(X, Y)); L.reverse().forEach(([X, Y, E]) => g.lineTo(X, Y + E / 2)); g.closePath(); g.fill(); };
  for (let i = 2; i < h; i += 3) poil(i, bord(i) - r() * 16, 11, col, 1, 70 + r() * 110);
  for (let i = 0; i < 12; i++) { const v = (.06 + r() * .88) * h; poil(v, bord(v) - 18 - Math.pow(r(), 2) * 95, 3 + r() * 5, col, 1, 130 + r() * 120); }
  for (let i = 1; i < h; i += 1.6) poil(i, bord(i) + (r() - .25) * 80, .8 + r() * 2.4, r() < .55 ? sombre : clair, .1 + r() * .3, 160);
  // une crête de pâte accroche la lumière en haut, une ombre la borde en bas
  for (const [i, c, e, q] of [[4, clair, 5, .5], [9, clair, 2.5, .5], [h - 4, sombre, 6, .3], [h - 10, sombre, 2.5, .28]]) poil(i, bord(i) + 34, e, c, q, 260);
  return () => { for (let i = 0; i < coulures; i++) {
    const x = bord(h * .86) + 24 + (i + r() * .6) * 74, y0 = haut(x, h) - 16, l = 46 + r() * r() * 150, q = 6 + r() * 5, t = q * .42, R = q * 1.05;
    // la goutte : une pointe qui sort de la pâte, un fil qui s'épaissit, puis une perle ronde
    const d = g.createLinearGradient(x - R, 0, x + R, 0); d.addColorStop(0, melange(col, clair, .55)); d.addColorStop(.45, col); d.addColorStop(1, melange(col, sombre, .6)); g.fillStyle = d;
    g.beginPath(); g.moveTo(x, y0 - 26); g.bezierCurveTo(x - t * .6, y0, x - t, y0 + 14, x - t, y0 + l * .55); g.bezierCurveTo(x - t, y0 + l * .8, x - R, y0 + l * .86, x - R, y0 + l); g.arc(x, y0 + l, R, Math.PI, 0, true); g.bezierCurveTo(x + R, y0 + l * .86, x + t, y0 + l * .8, x + t, y0 + l * .55); g.bezierCurveTo(x + t, y0 + 14, x + t * .6, y0, x, y0 - 26); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(x - R * .35, y0 + l - R * .1, R * .2, R * .36, .3, 0, 7); g.fill();
  } };
}

/** Boîte à outils d'une scène : cadre = { cam, fov } de l'écran. */
function atelier({ THREE: T, mat }, { cam, fov }) {
  const oeil = new T.PerspectiveCamera(fov, 16 / 9, .1, 400); oeil.position.set(...cam[0]); oeil.lookAt(...cam[1]);
  const marionnette = root => {
    const q = new T.Quaternion(), p = new T.Quaternion(), M = new T.Matrix4(), V = (...a) => new T.Vector3(...a), os = n => root.getObjectByName("mixamorig" + n), ou = n => os(n).getWorldPosition(V());
    const pose = (o, mondeQ) => { o.quaternion.copy(o.parent.getWorldQuaternion(p).invert().multiply(mondeQ)); o.updateWorldMatrix(false, true); };
    const vise = (n, enfant, d) => { const o = os(n), a = ou(enfant).sub(ou(n)).normalize(); pose(o, o.getWorldQuaternion(new T.Quaternion()).premultiply(q.setFromUnitVectors(a, d.clone().normalize()))); };
    const M_ = {
      root, os, ou,
      /** Un point, puis une direction, donnés par rapport au personnage (x : sa gauche, z : devant lui). */
      ici: p => root.localToWorld(V(...p)).toArray(), vers: d => V(...d).applyQuaternion(root.getWorldQuaternion(new T.Quaternion())).toArray(),
      /** Rend un os à sa position de repos : l'image ne dépend plus de l'instant de la marche. */
      repos(n) { const o = os(n), r = o.userData.rest; if (r) { o.quaternion.set(r[3], r[4], r[5], r[6]); o.updateWorldMatrix(false, true); } },
      /** Tourne un os de a radians autour d'un axe de la scène. */
      tourne(n, axe, a) { const o = os(n); pose(o, o.getWorldQuaternion(new T.Quaternion()).premultiply(q.setFromAxisAngle(V(...axe).normalize(), a))); },
      /** Pose une main : le creux de la main va en P, les doigts vers F, la paume tournée vers N, le coude tiré vers C. */
      main(cote, P, F, N, C) {
        const s = ou(cote + "Arm"), l1 = s.distanceTo(ou(cote + "ForeArm")), l2 = ou(cote + "ForeArm").distanceTo(ou(cote + "Hand")), f = V(...F).normalize(), n = V(...N); n.addScaledVector(f, -n.dot(f)).normalize();
        const but = V(...P).addScaledVector(f, -.085).addScaledVector(n, -.032), d = but.clone().sub(s), L = Math.min(d.length(), (l1 + l2) * .995); d.normalize();
        const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), c = V(...C); c.addScaledVector(d, -c.dot(d)).normalize();
        const coude = s.clone().addScaledVector(d, a).addScaledVector(c, h), fin = s.clone().addScaledVector(d, L); vise(cote + "Arm", "ForeArm".replace(/^/, cote), coude.clone().sub(s)); vise(cote + "ForeArm", cote + "Hand", fin.sub(coude));
        // l'os de la main : y vers le bout des doigts, x vers le dos de la main
        const x = n.negate(); pose(os(cote + "Hand"), new T.Quaternion().setFromRotationMatrix(M.makeBasis(x, f, V().crossVectors(x, f))));
      },
      /** Ferme le poing autour d'un manche : P sur le manche, A son sens (côté pouce), F vers où pointe l'avant-bras. */
      poing(cote, P, A, F, C) { const a = V(...A).normalize(), f = V(...F); f.addScaledVector(a, -f.dot(a)).normalize(); const n = V().crossVectors(f, a); if (cote === "Right") n.negate(); M_.main(cote, P, f.toArray(), n.toArray(), C); },
    };
    return M_;
  };
  const image = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  return {
    image,
    /** Où tombe un point de la scène dans le cadre, en points. */
    pixel(x, y, z) { oeil.updateMatrixWorld(); const v = new T.Vector3(x, y, z).project(oeil); return [(v.x + 1) * 960, (1 - v.y) * 540]; },
    /** Petites choses qui volent, une seule forme répétée, un seul dessin : boîte [x, y, z, l, h, p], taille, couleurs. */
    vol(n, [x, y, z, l, h, p], s, cols, graine, geo = new T.SphereGeometry(1, 10, 6).scale(1, .16, .72)) {
      const r = hasard(graine), o = this.sculpture();
      for (let i = 0; i < n; i++) { const k = s * (.55 + r() * .8); o.met(geo, cols[i % cols.length], [x + (r() - .5) * l, y + r() * h, z + (r() - .5) * p], [r() * 6, r() * 6, r() * 6], k); }
      return o.rend({ roughness: .45, side: T.DoubleSide, emissive: 0x6a3a40 });
    },
    /** Le metteur en scène : passe une seule fois, quand tous les personnages sont en place et juste avant le dessin, pour finir une pose à la main. f reçoit une marionnette par personnage, dans l'ordre de chars. */
    regie(f) {
      const o = new T.Object3D(); let fait = false;
      o.updateMatrixWorld = function (force) { if (!fait && this.parent) { fait = true; let sc = this; while (sc.parent) sc = sc.parent; const L = sc.children.filter(c => c.getObjectByName("mixamorigHips")).map(marionnette); for (const m of L) m.root.updateWorldMatrix(true, true); f(L); } T.Object3D.prototype.updateMatrixWorld.call(this, force); };
      return o;
    },
    /** Assombrit les bords dans la couleur de la scène (le voile noir du jeu grise les ciels clairs). */
    bords(g, c, a) { g.save(); g.globalCompositeOperation = "multiply"; const d = g.createRadialGradient(960, 500, 560, 960, 500, 1180); d.addColorStop(0, rgba(c, 0)); d.addColorStop(1, rgba(c, a)); g.fillStyle = d; g.fillRect(0, 0, 1920, 1080); g.restore(); },
    /** Image peinte qui remplit exactement le cadre à d mètres de l'œil : (0, 0) en haut à gauche, 1920 × 1080. couche : fond, milieu, avant ; flou en points. */
    calque(couche, d, peindre, flou = 0) {
      const t = image(1920, 1080, flou ? g => { const c = document.createElement("canvas"); c.width = 1920; c.height = 1080; peindre(c.getContext("2d")); g.filter = `blur(${flou}px)`; g.drawImage(c, 0, 0); g.filter = "none"; } : peindre); t.generateMipmaps = false; t.minFilter = T.LinearFilter;
      const h = 2 * d * Math.tan(fov * Math.PI / 360), o = new T.Mesh(new T.PlaneGeometry(h * 16 / 9, h), new T.MeshBasicMaterial({ map: t, fog: false, toneMapped: false, transparent: couche !== "fond", depthWrite: false, depthTest: couche === "milieu" }));
      o.quaternion.copy(oeil.quaternion); o.position.set(0, 0, -d).applyQuaternion(oeil.quaternion).add(oeil.position); o.renderOrder = { fond: -9, milieu: 1, avant: 60 }[couche]; return o;
    },
    /** Terrasse de nuage, presque plate sur le dessus (y = 0), ronde au bord. teinte(k, v) : couleur selon la place, de gauche (0) à droite (1), et le hasard. */
    terrasse(graine, teinte) {
      const r = hasard(graine), sol = this.sculpture(), place = x => Math.max(0, Math.min(1, (x + 5) / 10));
      for (let i = 0; i < 64; i++) { const a = i * 2.4, q = Math.sqrt((i + .4) / 64), x = Math.cos(a) * q * 4.9, z = .1 + Math.sin(a) * q * 2.7, R = .75 + r() * .5, c = teinte(place(x), r()); sol.met(new T.SphereGeometry(1, 26, 16), c, [x, -.24 - q * q * .22 + r() * .05, z], [0, 0, 0], [R * 1.25, .3 + r() * .05, R]); }
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, R = .7 + r() * .45; sol.met(new T.SphereGeometry(1, 22, 14), teinte(place(Math.cos(a) * 5.2), 0), [Math.cos(a) * 5.2, -.75 - r() * .3, .1 + Math.sin(a) * 2.9], [0, 0, 0], [R * 1.1, R * .8, R]); }
      const o = sol.rend({ roughness: 1 }); o.castShadow = false; return o;
    },
    /** Lueurs additives réunies en un seul dessin : [x, y, z, taille, couleur, force]. */
    lueurs(L) {
      const n = L.length, P = new Float32Array(n * 12), C = new Float32Array(n * 12), U = new Float32Array(n * 8), I = [], c = new T.Color(), v = new T.Vector3(), g = new T.BufferGeometry();
      L.forEach(([x, y, z, s, col, a = 1], i) => { c.set(col).multiplyScalar(a); for (let k = 0; k < 4; k++) { const e = k & 1, f = k >> 1; v.set((e - .5) * s, (f - .5) * s, 0).applyQuaternion(oeil.quaternion); P.set([x + v.x, y + v.y, z + v.z], (i * 4 + k) * 3); C.set([c.r, c.g, c.b], (i * 4 + k) * 3); U.set([e, f], (i * 4 + k) * 2); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); });
      g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("color", new T.BufferAttribute(C, 3)); g.setAttribute("uv", new T.BufferAttribute(U, 2)); g.setIndex(I);
      const o = new T.Mesh(g, new T.MeshBasicMaterial({ map: image(128, 128, k => halo(k, 64, 64, 64, "#ffffff", 1)), vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending })); o.renderOrder = 5; return o;
    },
    /** Sculpture : on ajoute des formes colorées, tout sort en un seul dessin. */
    sculpture() {
      const L = [], c = new T.Color(), m = new T.Matrix4(), n = new T.Matrix3(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3();
      const S = {
        /** r : rotation [x, y, z] ; s : échelle (nombre ou [x, y, z]) ; dans : matrice du groupe. */
        met(geo, col, p = [0, 0, 0], r = [0, 0, 0], s = 1, dans) { m.compose(new T.Vector3(...p), q.setFromEuler(e.set(...r)), typeof s === "number" ? new T.Vector3(s, s, s) : new T.Vector3(...s)); if (dans) m.premultiply(dans); L.push([geo, col, m.clone()]); return S; },
        rend(o = {}) {
          let nv = 0, ni = 0; for (const [g] of L) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
          const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = new Uint32Array(ni); let a = 0, b = 0;
          for (const [g, col, M] of L) {
            const gp = g.attributes.position, gn = g.attributes.normal, k = gp.count; c.set(col); n.getNormalMatrix(M);
            for (let i = 0; i < k; i++) { v.fromBufferAttribute(gp, i).applyMatrix4(M).toArray(P, (a + i) * 3); v.fromBufferAttribute(gn, i).applyMatrix3(n).normalize().toArray(N, (a + i) * 3); C[(a + i) * 3] = c.r; C[(a + i) * 3 + 1] = c.g; C[(a + i) * 3 + 2] = c.b; }
            if (g.index) for (let i = 0; i < g.index.count; i++) I[b++] = g.index.getX(i) + a; else for (let i = 0; i < k; i++) I[b++] = a + i;
            a += k;
          }
          for (const [g] of L) g.dispose();
          const G = new T.BufferGeometry(); G.setAttribute("position", new T.BufferAttribute(P, 3)); G.setAttribute("normal", new T.BufferAttribute(N, 3)); G.setAttribute("color", new T.BufferAttribute(C, 3)); G.setIndex(new T.BufferAttribute(I, 1));
          const o2 = new T.Mesh(G, mat(0xffffff, { vertexColors: true, roughness: .5, ...o })); o2.castShadow = o2.receiveShadow = true; return o2;
        },
      };
      return S;
    },
  };
}

// ---------- 1. Le grand défilé ----------
const DEFILE = { cam: [[.25, .8, 7.6], [.12, 1.42, 0]], fov: 35 };
/** La démarche de défilé : Ombelle avance le pied gauche, Dame Cachet le droit. La hanche monte, les épaules répondent, l'étoffe suit la jambe. Ombelle marche à tout petits pas : sa cloche se balance sans se soulever, ses chaussures restent dessous. */
const DEMARCHE = L => {
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  for (const [m, s, k, j, r] of [[L[0], 1, 1.15, .2, .08], [L[1], -1, 1.2, .72, .3]]) {
    const av = s > 0 ? "Left" : "Right", ar = s > 0 ? "Right" : "Left"; for (const c of [av, ar]) for (const o of ["UpLeg", "Leg", "Foot"]) m.repos(c + o);
    m.tourne("Hips", Y, -s * .22 * k); m.tourne("Hips", Z, -s * .1 * k); m.tourne("Spine", Z, s * .16 * k); m.tourne("Spine", Y, s * .4 * k); m.tourne("Neck", Y, -s * .18 * k); m.tourne("Neck", Z, -s * .06 * k);
    m.tourne(av + "UpLeg", X, -j); m.tourne(av + "Leg", X, j * .45); m.tourne(ar + "UpLeg", X, r);
  }
  // Ombelle : une main sur la hanche, l'autre qui balance ; Dame Cachet : la main sur son cachet, l'autre bras en arrière
  const main = (m, cote, p, f, n, c) => m.main(cote, m.ici(p), m.vers(f), m.vers(n), m.vers(c));
  main(L[0], "Left", [.215, 1, .06], [-.5, -.25, .82], [-.8, -.35, -.45], [1, .05, -.35]); main(L[0], "Right", [-.42, 1.02, .24], [-.35, -.85, .4], [.92, -.1, -.35], [-.7, 0, -.8]);
  main(L[1], "Right", [-.1, 1.06, .17], [.93, .24, -.16], [.12, .05, -1], [-1, -.3, -.2]); main(L[1], "Left", [.3, .86, -.16], [.15, -.95, -.3], [-.95, 0, .2], [.6, 0, -1]);
};
/** Le podium, sa rampe d'ampoules, l'arche-voilure et le premier rang : des nuages à lunettes noires, venus juger. */
function defile(D) {
  const { THREE: T, giant } = D, A = atelier(D, DEFILE), S = A.sculpture(), M = A.sculpture(), out = [], lum = [], OR = "#e2a83e", IV = "#fff3e2", CO = "#ff6a3d", NO = "#20172e";
  out.push(A.calque("fond", 120, g => {
    degrade(g, [[0, "#f3a6c0"], [.26, "#f9bccb"], [.52, "#ffd2b4"], [.68, "#ffe3a6"], [1, "#ffe9c4"]]);
    halo(g, 985, 560, 760, "#fff0b8", .95); g.globalCompositeOperation = "soft-light"; rayons(g, 985, 560, 1300, "#ffffff", .8, 5, 13, Math.PI, Math.PI * 2); g.globalCompositeOperation = "source-over";
    for (const [x, y, w, h, k, sx] of [[300, 420, 640, 110, 4, .6], [470, 442, 360, 70, 6, .6], [1610, 330, 600, 100, 8, -.6], [1430, 350, 340, 62, 11, -.6]]) nuage(g, x, y, w, h, ["#fff1dc", "#ffd8cc", "#fac3cb"], k, { sx, sy: -.2, n: 46, gros: 2.1 });
    banc(g, 700, 190, ["#fff6df", "#ffd9bf", "#f2a9b4"], 21, 6, { sx: 0, sy: -.5 });
  }, 2));
  out.push(A.calque("milieu", 24, g => {
    const c = ["#fffaf0", "#ffd6cd", "#e88fae"];
    g.save(); g.translate(985, 596); g.scale(1, .16); halo(g, 0, 0, 640, "#fff0cc", 1); g.restore();
    nuage(g, 190, 860, 900, 640, c, 31, { sx: .75, sy: -.35, n: 130 }); nuage(g, 1760, 860, 880, 560, c, 47, { sx: -.75, sy: -.35, n: 130 });
  }, 1.5));
  // le podium : lattes d'ivoire, liseré d'or, bande corail au milieu
  const pod = new T.Mesh(new T.BoxGeometry(5.2, .3, 26), new T.MeshStandardMaterial({ roughness: .32, map: A.image(512, 1024, g => {
    degrade(g, [[0, "#ffe9cf"], [.7, "#fbe3d2"], [1, "#e3b3b4"]], 0, 0, 512, 1024); g.fillStyle = "rgba(190,120,110,.16)"; for (let i = 0; i < 26; i++) g.fillRect(0, i * 39.4, 512, 2);
    g.fillStyle = OR; g.fillRect(16, 0, 5, 1024); g.fillRect(491, 0, 5, 1024);
  }) })); pod.position.set(0, -.13, -6); pod.receiveShadow = true; out.push(pod);
  for (const s of [-1, 1]) {
    S.met(new T.CylinderGeometry(.045, .045, 26, 10), OR, [s * 2.62, .05, -6], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 30; i++) { const z = 5.4 - i * .72; M.met(new T.SphereGeometry(.062, 14, 10), "#fff2c0", [s * 2.62, .15, z]); S.met(new T.CylinderGeometry(.045, .05, .07, 10), OR, [s * 2.62, .07, z]); lum.push([s * 2.62, .15, z + .05, .62, "#ffb04a", .8]); }
  }
  // l'arche : une voile de parachute, corail et ivoire, au bout du podium
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI, b = (i + 1) / 12 * Math.PI, fz = new T.Shape(), R = 3.55, r = 2.75; fz.moveTo(Math.cos(a) * r, Math.sin(a) * r); fz.lineTo(Math.cos(a) * R, Math.sin(a) * R); const m = (a + b) / 2; fz.quadraticCurveTo(Math.cos(m) * R * 1.13, Math.sin(m) * R * 1.13, Math.cos(b) * R, Math.sin(b) * R); fz.lineTo(Math.cos(b) * r, Math.sin(b) * r); fz.quadraticCurveTo(Math.cos(m) * r * 1.06, Math.sin(m) * r * 1.06, Math.cos(a) * r, Math.sin(a) * r);
    S.met(new T.ExtrudeGeometry(fz, { depth: .5, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 3, curveSegments: 8 }), i % 2 ? IV : CO, [0, 1.6, -13]);
    M.met(new T.SphereGeometry(.09, 12, 8), "#fff2c0", [Math.cos(m) * 3.15, 1.6 + Math.sin(m) * 3.15, -12.3]); lum.push([Math.cos(m) * 3.15, 1.6 + Math.sin(m) * 3.15, -12.2, 1, "#ffc060", .8]);
  }
  for (const s of [-1, 1]) S.met(new T.BoxGeometry(.86, 1.7, .6), IV, [s * 3.15, .75, -12.75]).met(new T.CylinderGeometry(.5, .5, .1, 24), OR, [s * 3.15, 1.62, -12.75]);
  // le premier rang
  const r = hasard(12), flash = [], tons = ["#fff4ee", "#ffdfe8", "#e6f6f2", "#fff0cf"], G = new T.Matrix4(), Q = new T.Quaternion();
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = 1.9 - i * 1.62, k = .74 + r() * .16, t = tons[(i + (s > 0 ? 2 : 0)) % 4]; G.compose(new T.Vector3(s * (3.42 + r() * .12), .1, z), Q.setFromAxisAngle(new T.Vector3(0, 1, 0), -s * (.62 + r() * .3)), new T.Vector3(k, k, k));
    for (const [x, y, zz, R] of [[0, .42, 0, .42], [-.38, .28, 0, .3], [.38, .27, 0, .31], [-.2, .68, -.04, .27], [.2, .72, -.04, .3], [0, .12, .02, .3]]) S.met(new T.SphereGeometry(R, 20, 14), t, [x, y, zz], [0, 0, 0], 1, G);
    if (s < 0 ? i === 1 : i === 3) {
      // celui-là est photographe : l'appareil devant les yeux
      S.met(new T.BoxGeometry(.42, .27, .16), NO, [0, .52, .44], [0, 0, 0], 1, G).met(new T.CylinderGeometry(.1, .115, .16, 20), OR, [0, .5, .56], [Math.PI / 2, 0, 0], 1, G).met(new T.CylinderGeometry(.08, .08, .02, 20), "#5cc2e2", [0, .5, .645], [Math.PI / 2, 0, 0], 1, G).met(new T.BoxGeometry(.13, .1, .1), OR, [.1, .7, .44], [0, 0, 0], 1, G);
      flash.push(A.pixel(...new T.Vector3(.1, .72, .55).applyMatrix4(G).toArray()));
    } else {
      for (const e of [-1, 1]) S.met(new T.SphereGeometry(.125, 16, 12), NO, [e * .15, .5, .37], [0, e * .25, 0], [1, .82, .4], G);
      S.met(new T.CylinderGeometry(.018, .018, .14, 6), NO, [0, .52, .42], [0, 0, Math.PI / 2], 1, G);
    }
    S.met(new T.TorusGeometry(.05, .014, 6, 12, Math.PI), "#b0506a", [0, i % 3 ? .3 : .27, .43], [0, 0, i % 3 ? 0 : Math.PI], 1, G);
    for (const e of [-1, 1]) S.met(new T.SphereGeometry(.06, 10, 8), "#ff9db4", [e * .3, .38, .3], [0, 0, 0], [1, .7, .4], G);
  }
  out.push(S.rend({ roughness: .55 }), M.rend({ emissive: 0xffd9a0, emissiveIntensity: .75 }), A.lueurs(lum));
  out.push(giant("s1_secours", 7.6, 5.1, -15, 6, -.5, -.12));
  out.push(A.vol(46, [0, 2.75, 1.4, 8, 1.7, 4], .05, ["#ff86ac", "#fff0dc", "#ffa98a", "#ffc2d2"], 23), A.vol(40, [0, .4, -7, 9, 4.6, 6], .07, ["#ff86ac", "#fff0dc", "#ffa98a"], 29), A.vol(26, [0, .035, 1.5, 4.4, .01, 6], .055, ["#ff86ac", "#ffb7a0", "#ffc2d2"], 31, new T.SphereGeometry(1, 10, 6).scale(1, .3, .72)));
  // les ombres au pied de chacun, et la démarche : une épaule qui part, la hanche qui la contredit, l'étoffe qui balance
  for (const [x, z, q] of [[-.95, 2.38, 1.4], [.92, .7, .5], [-.02, -1.9, .45], [2.05, -1.3, .45]]) { const o = D.shadowBlob(x, z, q); o.position.y = .032; o.renderOrder = 2; out.push(o); }
  out.push(A.regie(DEMARCHE));
  const eclair = new T.PointLight(0xfff0dc, 7, 9, 1.6); eclair.position.set(-.6, 3, 4.6); const suite = new T.PointLight(0xffe8d8, 5, 6, 1.6); suite.position.set(.7, 2.7, 1.9); out.push(eclair, suite);
  out.push(A.calque("avant", .6, g => {
    A.bords(g, "#b0508a", .28);
    const c = document.createElement("canvas"); c.width = 1920; c.height = 1080; const k = c.getContext("2d"), t = ["#ffc9c4", "#d9709c", "#8f4588"];
    nuage(k, 40, 1230, 620, 330, t, 71, { sx: .7, sy: -.6, n: 60 }); nuage(k, 1880, 1240, 640, 360, t, 73, { sx: -.7, sy: -.6, n: 60 });
    const r = hasard(41); for (const [i, [x, y]] of [[150, 190], [330, 70], [640, 130], [1290, 90], [1810, 300], [90, 420], [1660, 60], [1370, 1010], [700, 1030]].entries()) { k.save(); k.translate(x, y); k.rotate(r() * 6); k.fillStyle = ["#ff8fb0", "#fff0dc", "#ffb39a"][i % 3]; k.beginPath(); k.ellipse(0, 0, 26 + r() * 22, 12 + r() * 10, 0, 0, 7); k.fill(); k.restore(); }
    g.filter = "blur(11px)"; g.drawImage(c, 0, 0); g.filter = "none";
    g.globalCompositeOperation = "screen"; halo(g, 985, 470, 560, "#ffcf8a", .2); flash.forEach(([x, y], i) => eclat(g, x, y, [140, 80][i], "#fff3d8", .95));
  }));
  return out;
}

// ---------- 2. Répétition générale ----------
const ORCHESTRE = { cam: [[0, 4.42, 8], [0, 4.7, 0]], fov: 35 };
/** Le kiosque au crépuscule, monté trois mètres au-dessus du sol pour flotter dans les nuages : six colonnes, un lambrequin de fête, des guirlandes d'ampoules, et le chœur des nuages derrière le Major. */
function orchestre(D) {
  const { THREE: T, giant } = D, A = atelier(D, ORCHESTRE), S = A.sculpture(), M = A.sculpture(), out = [], lum = [], OR = "#d99a3a", IV = "#ffeede", RO = "#ff7fa8", CZ = -.9, R = 4.15, pt = (a, q = R) => [Math.sin(a) * q, CZ + Math.cos(a) * q], RC = R - .3;
  const haut = new T.Group(); haut.position.y = 3;
  out.push(haut, A.calque("fond", 120, g => {
    degrade(g, [[0, "#1b1440"], [.26, "#46277c"], [.46, "#8a3f9c"], [.6, "#e0709a"], [.7, "#ffb48a"], [1, "#ffcf9a"]]);
    const r = hasard(9); for (let i = 0; i < 260; i++) { const y = Math.pow(r(), 1.6) * 520; g.fillStyle = `rgba(255,${225 + r() * 30 | 0},${200 + r() * 55 | 0},${(.25 + r() * .7) * (1 - y / 560)})`; g.beginPath(); g.arc(r() * 1920, y, .7 + r() * 1.7, 0, 7); g.fill(); }
    for (const [x, y, k] of [[600, 210, 26], [1330, 150, 34], [1500, 330, 20], [420, 370, 18]]) eclat(g, x, y, k, "#ffe9c0", .8);
    halo(g, 960, 760, 900, "#ffc890", .75);
    banc(g, 640, 130, ["#ffc3b0", "#c469a4", "#6d3a92"], 12, 5, { sx: 0, sy: .5 });
    banc(g, 790, 220, ["#ffd9b4", "#e88aa6", "#8a469c"], 33, 5, { sx: 0, sy: -.6 });
  }, 2));
  out.push(A.calque("milieu", 13.9, g => {
    const c = ["#ffd9bc", "#de7fa6", "#6d3a92"]; degrade(g, [[0, "rgba(176,92,158,0)"], [.12, "rgba(168,84,156,1)"], [1, "#4a2878"]], 0, 606, 1920, 474);
    nuage(g, 960, 800, 1500, 190, c, 58, { sx: 0, sy: -.6, n: 130 }); nuage(g, 180, 960, 1000, 380, c, 51, { sx: .5, sy: -.5, n: 130 }); nuage(g, 1760, 960, 1000, 380, c, 55, { sx: -.5, sy: -.5, n: 130 });
  }, 1));
  // le plancher rond, marqueté
  const sol = new T.Mesh(new T.CylinderGeometry(R + .35, R + .5, .3, 72), ["#a34f74", "#fff", "#5a2a6a"].map((c, i) => new (i === 1 ? T.MeshLambertMaterial : T.MeshStandardMaterial)(i === 1 ? { color: 0xffeede, map: A.image(1024, 1024, g => {
    g.fillStyle = "#b5693f"; g.fillRect(0, 0, 1024, 1024); const r = hasard(6);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.save(); g.translate(512, 512); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 520, -Math.PI / 6, Math.PI / 6); g.closePath(); g.clip(); for (let i = 0; i < 16; i++) { g.fillStyle = ["#c67a48", "#b4663c", "#d08a54", "#a85a38"][r() * 4 | 0]; g.fillRect(i * 34, -300, 32.5, 600); } g.restore(); }
    g.strokeStyle = "#ffd98a"; g.lineWidth = 7; for (const q of [150, 166, 470]) { g.beginPath(); g.arc(512, 512, q, 0, 7); g.stroke(); }
    g.fillStyle = "#ffdf9c"; g.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? 46 : i % 4 ? 96 : 138, a = i * Math.PI / 8; g.lineTo(512 + Math.cos(a) * q, 512 + Math.sin(a) * q); } g.fill();
  }) } : { color: c, roughness: .5 })));
  sol.position.set(0, -.14, CZ); sol.receiveShadow = true; haut.add(sol);
  S.met(new T.TorusGeometry(R + .38, .07, 8, 90), OR, [0, 0, CZ], [Math.PI / 2, 0, 0]);
  // colonnes, balustrade, lambrequin
  const col = [.72, 1.75, 2.62].flatMap(a => [a, -a]), H = 3.78;
  for (const a of col) { const [x, z] = pt(a, RC);
    // le fût s'arrête au chapiteau ; le chapiteau et ses deux consoles portent la couronne du toit
    for (const s of [-1, 1]) S.met(new T.TorusGeometry(.5, .03, 8, 16, Math.PI / 2).rotateZ(s > 0 ? Math.PI / 2 : 0), OR, [x + Math.cos(a) * s * .57, H - .36, z - Math.sin(a) * s * .57], [0, a, 0]);
    S.met(new T.CylinderGeometry(.075, .09, H - .1, 18), IV, [x, (H - .1) / 2, z]).met(new T.CylinderGeometry(.2, .24, .16, 24), OR, [x, .08, z]).met(new T.TorusGeometry(.12, .035, 8, 24), OR, [x, .24, z], [Math.PI / 2, 0, 0]).met(new T.TorusGeometry(.105, .03, 8, 24), OR, [x, 1.02, z], [Math.PI / 2, 0, 0]).met(new T.TorusGeometry(.1, .028, 8, 24), OR, [x, H - .2, z], [Math.PI / 2, 0, 0]).met(new T.CylinderGeometry(.19, .09, .24, 24), OR, [x, H - .02, z]).met(new T.CylinderGeometry(.22, .22, .05, 24), IV, [x, H + .12, z]);
    for (let i = 0; i < 5; i++) S.met(new T.TorusGeometry(.082, .012, 6, 20), RO, [x, 1.3 + i * .42, z], [Math.PI / 2 + .5, 0, 0]);
  }
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, [x, z] = pt(a), f = new T.Shape(); f.moveTo(-.335, .55); f.lineTo(-.335, .04); f.absarc(0, .04, .335, Math.PI, Math.PI * 2, false); f.lineTo(.335, .55);
    S.met(new T.ExtrudeGeometry(f, { depth: .035, bevelEnabled: false, curveSegments: 10 }), i % 2 ? RO : IV, [x, H - .28, z], [0, a, 0]); const y = H - .6; S.met(new T.SphereGeometry(.045, 10, 8), OR, [x, y, z]); }
  S.met(new T.LatheGeometry([[RC - .2, 0], [R + .03, 0], [R + .03, .18], [RC - .2, .18], [RC - .2, 0]].map(([x, y]) => new T.Vector2(x, y)), 90), IV, [0, H + .14, CZ]).met(new T.TorusGeometry(RC - .2, .045, 8, 90), OR, [0, H + .16, CZ], [Math.PI / 2, 0, 0]);
  for (const [a0, a1] of [[1.75, 2.62], [2.62, 3.66], [-1.75, -2.62], [.72, 1.75], [-.72, -1.75]]) for (const y of [.42, .92]) { const L = []; for (let i = 0; i <= 12; i++) { const [x, z] = pt(a0 + (a1 - a0) * i / 12, RC); L.push(new T.Vector3(x, y, z)); if (y > .5 && i && i < 12) S.met(new T.CylinderGeometry(.022, .022, .88, 8), IV, [x, .46, z]); } S.met(new T.TubeGeometry(new T.CatmullRomCurve3(L), 24, y > .5 ? .045 : .025, 8), y > .5 ? OR : IV); }
  // guirlandes d'ampoules : du lustre vers les colonnes, et de colonne en colonne au fond
  const guirlande = (p, q, creux, n) => { const L = []; for (let i = 0; i <= n * 2; i++) { const k = i / n / 2; L.push(new T.Vector3(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k - Math.sin(k * Math.PI) * creux, p[2] + (q[2] - p[2]) * k)); } S.met(new T.TubeGeometry(new T.CatmullRomCurve3(L), n * 4, .012, 5), "#4a2450"); for (let i = 1; i < n * 2; i += 2) { const v = L[i]; S.met(new T.CylinderGeometry(.022, .028, .06, 8), OR, [v.x, v.y - .02, v.z]); M.met(new T.SphereGeometry(.052, 12, 10), "#fff0c4", [v.x, v.y - .09, v.z], [0, 0, 0], [1, 1.2, 1]); lum.push([v.x, v.y - .09, v.z + .04, .62, "#ffae52", .85]); } };
  for (const a of col) { const [x, z] = pt(a, RC - .12); guirlande([0, H + .1, CZ], [x, H - .08, z], .55, 8); }
  for (const [a, b] of [[1.75, 2.62], [2.62, 3.66], [-1.75, -2.62]]) { const [x, z] = pt(a, RC - .1), [x2, z2] = pt(b, RC - .1); guirlande([x, H - .16, z], [x2, H - .16, z2], .62, 6); }
  // l'estrade du Major et deux pupitres
  S.met(new T.CylinderGeometry(.72, .8, .8, 40), "#7a2f63", [.3, .4, -2.2]).met(new T.TorusGeometry(.74, .035, 8, 48), OR, [.3, .8, -2.2], [Math.PI / 2, 0, 0]).met(new T.TorusGeometry(.79, .025, 8, 48), OR, [.3, .2, -2.2], [Math.PI / 2, 0, 0]);
  const pages = []; for (const [x, z, ry] of [[-1.62, -.75, .35], [2.62, -.35, -.5]]) {
    const G = new T.Matrix4().makeRotationY(ry).setPosition(x, 0, z); S.met(new T.CylinderGeometry(.018, .018, 1.1, 8), OR, [0, .6, 0], [0, 0, 0], 1, G); for (let i = 0; i < 3; i++) S.met(new T.CylinderGeometry(.014, .014, .42, 6), OR, [Math.sin(i * 2.09) * .16, .1, Math.cos(i * 2.09) * .16], [Math.cos(i * 2.09) * -1, 0, Math.sin(i * 2.09) * 1], 1, G);
    S.met(new T.BoxGeometry(.62, .42, .02), OR, [0, 1.25, 0], [-.32, 0, 0], 1, G); S.met(new T.BoxGeometry(.56, .38, .012), "#fff8ec", [0, 1.262, .02], [-.32, 0, 0], 1, G); for (let i = 0; i < 5; i++) { const v = (i - 2) * .062; S.met(new T.BoxGeometry(.48, .006, .004), "#a07aa0", [0, 1.262 + v * .95, .029 - v * .33], [-.32, 0, 0], 1, G); S.met(new T.SphereGeometry(.019, 8, 6), "#5a2a62", [-.18 + i * .09, 1.262 + ((i * 2) % 5 - 2) * .05, .034 - ((i * 2) % 5 - 2) * .017], [0, 0, 0], [1, .8, .4], G); }
  }
  // le chœur : cinq petits nuages, un par voix, et la baguette du Major
  [[-1.66, 2.22, "#ff9dc0", 1], [-.72, 2.98, "#86dfd8", 0], [1.42, 3, "#bfa0ff", 1], [2.02, 2.42, "#a2e39a", 1], [-1.74, 2.98, "#ffd36a", 0]].forEach(([x, y, c, ouvert], i) => {
    const G = new T.Matrix4().makeRotationZ((i % 2 ? .1 : -.1)).scale(new T.Vector3(1.12, 1.12, 1.12)).setPosition(x, y, -2.75);
    for (const [a, b, d, q] of [[0, 0, 0, .19], [-.2, -.04, 0, .14], [.2, -.04, 0, .145], [-.09, .13, -.03, .14], [.1, .12, -.03, .15]]) S.met(new T.SphereGeometry(q, 20, 14), c, [a, b, d], [0, 0, 0], 1, G);
    for (const e of [-1, 1]) S.met(new T.SphereGeometry(.02, 10, 8), "#33204a", [e * .07, .03, .183], [0, 0, 0], [1, 1.25, .5], G).met(new T.SphereGeometry(.026, 10, 8), "#ff8fae", [e * .125, -.02, .165], [0, 0, 0], [1, .7, .4], G);
    S.met(new T.SphereGeometry(ouvert ? .034 : .026, 12, 10), "#8a2f50", [0, -.045, .185], [0, 0, 0], ouvert ? [.85, 1.15, .4] : [1.3, .6, .4], G);
  });
  S.met(new T.CylinderGeometry(.008, .015, .56, 8), "#fff8ea", [-.25, 2.85, -2.27], [.1, 0, .5]).met(new T.SphereGeometry(.03, 12, 10), OR, [-.103, 2.585, -2.3]);
  // des notes d'or montent du pavillon
  for (const [x, y, z, k, rz, deux] of [[-3.3, 2.1, -5.4, .36, .2, 1], [-2.75, 2.65, -5.4, .3, -.15, 0], [-5.9, 1.1, -5.6, .3, .1, 0], [2.95, 2.3, -5.4, .32, -.2, 1], [3.55, 2.6, -5.4, .28, .15, 0]]) {
    const G = new T.Matrix4().makeRotationZ(rz).scale(new T.Vector3(k, k, k)).setPosition(x, y, z);
    for (const e of deux ? [-.38, .38] : [0]) M.met(new T.SphereGeometry(.24, 18, 12), "#ffd070", [e, 0, 0], [0, 0, .4], [1, .72, .5], G).met(new T.CylinderGeometry(.06, .06, 1.1, 8), "#ffd070", [e + .2, .55, 0], [0, 0, 0], 1, G);
    M.met(new T.BoxGeometry(deux ? .82 : .4, .18, .08), "#ffd070", deux ? [.2, 1.06, 0] : [.36, .98, 0], [0, 0, deux ? 0 : -.6], 1, G); lum.push([x, y + .5 * k, z, 1.1, "#ffb050", .4]);
  }
  haut.add(S.rend({ roughness: .42 }), M.rend({ emissive: 0xffc878, emissiveIntensity: .9 }), A.lueurs(lum));
  for (const [x, y, z, c, k] of [[0, 3.1, .9, 0xffc27a, 15], [-3, 2.2, 1.9, 0xffa564, 11], [2.6, 2.7, 2.2, 0xffb070, 8], [0, 2.9, -3, 0xff8ab8, 10], [.35, 2, -.8, 0xffd9b0, 4]]) { const l = new T.PointLight(c, k, 10, 1.5); l.position.set(x, y, z); haut.add(l); }
  // le Major pèse sur son estrade : une ombre douce autour de lui, une plus serrée sous chaque semelle
  for (const [x, z, q] of [[.28, -2.18, .62], [.31, -1.86, .27], [.22, -2.46, .27]]) { const o = D.shadowBlob(x, z, q); o.position.y = .806; o.renderOrder = 2; haut.add(o); }
  haut.add(giant("s1_gramophone", -5.85, 1, -7.6, 6.4, .35, .06), giant("s1_metronome", 5.6, 2, -7.6, 6.2, -.35, -.06));
  out.push(A.calque("avant", .6, g => {
    A.bords(g, "#2a1258", .62);
    g.globalCompositeOperation = "screen"; halo(g, 960, 330, 800, "#ff9a5a", .2); g.filter = "blur(5px)"; for (const [x, y, q, a] of [[44, 700, 60, .3], [150, 880, 36, .24], [1886, 730, 66, .3], [1770, 900, 40, .24], [30, 960, 30, .3]]) { g.fillStyle = `rgba(255,150,70,${a})`; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }
  }));
  return out;
}

// ---------- 3. La relève de nuit ----------
const RELEVE = { cam: [[0, 4.6, 7.7], [0, 5.05, 0]], fov: 36 };
/** Madame Vermillon serre le manche dans ses deux poings et suit sa brosse du regard. */
const RELEVE_GESTES = L => {
  const m = L[3], [a, b] = BROSSE.map(([x, y, z]) => [x, y + 3, z]), A = b.map((v, i) => v - a[i]), P = t => a.map((v, i) => v + A[i] * t);
  m.tourne("Spine", [0, 0, 1], .07); m.tourne("Neck", [0, 0, 1], .1); m.tourne("Neck", [0, 1, 0], .3);
  m.poing("Left", P(.57), A, [0, .3, -1], [-.8, -.7, 0]); m.poing("Right", P(.12), A, [.2, .2, -1], [.7, -.8, .1]);
};
/** Le manche de la grande brosse : sa queue, puis la naissance de la brosse. */
const BROSSE = [[3, 1.66, .02], [1.5, 2.72, -.2]];
/** À droite, Madame Vermillon finit de peindre le couchant ; à gauche, Lumignon allume déjà la nuit. Ils se croisent sur un nuage, trois mètres au-dessus du sol. */
function releve(D) {
  const { THREE: T, giant } = D, A = atelier(D, RELEVE), S = A.sculpture(), out = [], OR = "#e0a040", BO = "#b5733c", haut = new T.Group(); haut.position.y = 3;
  out.push(haut, A.calque("fond", 120, g => {
    degrade(g, [[0, "#0f1438"], [.3, "#1f2560"], [.55, "#443a8c"], [.72, "#8a5cae"], [1, "#c98ac0"]]);
    const r = hasard(5); for (let i = 0; i < 240; i++) { const x = r() * 1500, y = Math.pow(r(), 1.3) * 640; g.fillStyle = `rgba(${200 + r() * 55 | 0},${210 + r() * 40 | 0},255,${(.2 + r() * .6) * (1 - x / 1700)})`; g.beginPath(); g.arc(x, y, .6 + r() * 1.5, 0, 7); g.fill(); }
    // le couchant, encore humide, coup de brosse par coup de brosse
    const gouttes = [["#5b2f96", 1440, -40, 138, 34, 2], ["#8f3aa6", 1255, 72, 118, -26, 1], ["#c9449a", 1375, 166, 112, 22, 2], ["#ff7f6a", 1330, 352, 104, 20, 1], ["#f0608c", 1195, 254, 122, -12, 2], ["#ffbd5a", 1300, 520, 104, 14, 1], ["#ff9d55", 1150, 436, 104, 18, 2], ["#ffd97c", 1215, 604, 130, 0, 0]].map(([c, x, y, h, pente, n], i) => coup(g, x, 1990, y, h, c, 100 + i * 7, pente, n)); for (const f of gouttes) f();
    halo(g, 1640, 640, 420, "#fff0b0", .9); g.fillStyle = "#fff6cf"; g.beginPath(); g.arc(1640, 640, 78, 0, 7); g.fill();
    for (let i = 0; i < 6; i++) nuage(g, i * 390 - 20, 790 + (i % 2) * 26, 700, 190, i > 3 ? ["#fff0c4", "#ffb087", "#c96a9a"] : i > 2 ? ["#ffd0b8", "#c07ab0", "#6d4a9c"] : ["#b8a4e0", "#6f5cb0", "#3a3480"], 14 + i, { sx: i > 3 ? 0 : .7, sy: i > 3 ? -.8 : -.1 });
  }));
  out.push(A.calque("milieu", 12.5, g => {
    degrade(g, [[0, "rgba(110,86,176,0)"], [.1, "rgba(110,86,176,1)"], [1, "#3a2c78"]], 0, 660, 1920, 420);
    { g.globalCompositeOperation = "source-atop"; const d = g.createLinearGradient(700, 0, 1920, 0); d.addColorStop(0, "rgba(232,140,160,0)"); d.addColorStop(1, "rgba(240,150,150,.95)"); g.fillStyle = d; g.fillRect(0, 600, 1920, 480); g.globalCompositeOperation = "source-over"; }
    for (let i = 0; i < 9; i++) { const k = Math.min(1, i / 6); nuage(g, i * 240, 790 + (i % 3) * 12, 520, 150 + (i % 2) * 40, [melange("#c4b4ee", "#ffdcb8", k), melange("#8a78c8", "#f0a0a8", k), melange("#6e56b0", "#a868b0", k)], 180 + i, { sx: .5, sy: -.5, n: 70 }); }
    nuage(g, 480, 830, 900, 210, ["#b8a6e8", "#7866bc", "#4a3f96"], 80, { sx: .7, sy: -.3, n: 130 }); nuage(g, 1330, 840, 900, 230, ["#ffd0b4", "#d684ac", "#7c56a4"], 84, { sx: .5, sy: -.6, n: 130 });
    nuage(g, 120, 980, 900, 330, ["#c9b6ee", "#7a66bc", "#40378a"], 81, { sx: .5, sy: -.6, n: 130 }); nuage(g, 900, 960, 900, 210, ["#e8c4e4", "#9a78c4", "#54459a"], 83, { sx: .7, sy: -.4, n: 130 }); nuage(g, 1720, 990, 950, 330, ["#ffe2b8", "#f59a98", "#a05aa6"], 87, { sx: .1, sy: -.8, n: 130 });
  }, 1));
  // le nuage où tout le monde se croise
  haut.add(A.terrasse(19, (k, v) => melange(melange("#8f83d6", "#e7dcff", v * .5 + .4), "#ffd3c4", k * .8)));
  // l'escabeau, les pots de peinture et la grande brosse de Madame Vermillon
  const V = new T.Matrix4().makeRotationY(-.35).setPosition(2.45, 0, .25);
  for (const s of [-1, 1]) for (const f of [-1, 1]) S.met(new T.BoxGeometry(.05, .66, .06), BO, [s * .34, .3, f * .24], [f * -.22, 0, 0], 1, V);
  S.met(new T.BoxGeometry(.8, .05, .36), BO, [0, .58, 0], [0, 0, 0], 1, V).met(new T.BoxGeometry(.72, .04, .16), BO, [0, .28, .32], [0, 0, 0], 1, V); for (const s of [-1, 1]) S.met(new T.BoxGeometry(.06, .02, .4), "#3fc0b4", [s * .3, .612, 0], [0, 0, 0], 1, V);
  const pose = [[2.45, .25, .85]]; [["#ff8a4a", 3.25, .95, .26, -.75, .35], ["#f0508c", 2.8, 1.25, .22, .7, -.3], ["#7a3aa8", 1.5, 1.05, .2, -.6, .25], ["#ffc84e", 3.6, 1.6, .24, .8, .5]].forEach(([c, x, z, R, pli, tour]) => {
    S.met(new T.CylinderGeometry(R, R * .82, R * 1.7, 28), "#e9e4f0", [x, R * .85, z]).met(new T.TorusGeometry(R, .02, 8, 32), "#b9b2cc", [x, R * 1.7, z], [Math.PI / 2, 0, 0]).met(new T.CylinderGeometry(R * .95, R * .95, .02, 28), c, [x, R * 1.66, z]).met(new T.TorusGeometry(R * 1.07, .013, 8, 34, Math.PI).rotateX(pli).rotateY(tour), "#8f86a8", [x, R * 1.62, z]);
    // les deux oreilles, à l'opposé l'une de l'autre : l'anse pivote entre elles
    for (const s of [-1, 1]) S.met(new T.SphereGeometry(.03, 12, 8), "#8f86a8", [x + Math.cos(tour) * s * R * 1.05, R * 1.62, z - Math.sin(tour) * s * R * 1.05]); pose.push([x, z, R * 1.9]);
    for (const [a, l] of [[.3, .55], [.9, .3], [-.6, .42]]) S.met(new T.CapsuleGeometry(R * .13, R * l * 1.5, 4, 10), c, [x + Math.sin(a) * R * .97, R * (1.55 - l * .6), z + Math.cos(a) * R * .97], [0, 0, 0]);
  });
  // la grande brosse : le manche passe dans ses deux poings, les poils sont encore chargés du rose de la bande qu'elle finit
  const bloc = (l, h, e, q) => { const f = new T.Shape(), a = l / 2 - q, c = h / 2 - q; f.absarc(a, c, q, 0, Math.PI / 2).absarc(-a, c, q, Math.PI / 2, Math.PI).absarc(-a, -c, q, Math.PI, Math.PI * 1.5).absarc(a, -c, q, Math.PI * 1.5, Math.PI * 2); return new T.ExtrudeGeometry(f, { depth: e - .04, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 4, curveSegments: 6 }).translate(0, 0, .02 - e / 2); };
  { const p = new T.Vector3(...BROSSE[0]), d = new T.Vector3(...BROSSE[1]).sub(p), L = d.length(), G = new T.Matrix4().compose(p, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)), r = hasard(7), met = (g, c, p, t = [0, 0, 0], e = 1) => S.met(g, c, p, t, e, G);
    met(new T.CylinderGeometry(.021, .025, L + .28, 16), "#3fc0b4", [0, L / 2 - .14, 0]); met(new T.SphereGeometry(.036, 16, 12), OR, [0, -.28, 0]); met(new T.CylinderGeometry(.05, .032, .16, 18), OR, [0, L - .06, 0]);
    met(bloc(.5, .13, .13, .05), "#c98244", [0, L + .06, 0]); met(bloc(.53, .13, .15, .03), "#d9d4ea", [0, L + .18, 0]); for (const y of [.145, .215]) met(bloc(.545, .022, .165, .008), "#a8a0c4", [0, L + y, 0]); for (const x of [-.2, 0, .2]) met(new T.SphereGeometry(.014, 10, 8), "#fff6ff", [x, L + .18, .078]);
    // les poils : une masse serrée, écrasée d'un côté par l'appui, blonde à la base et trempée de peinture au bout
    for (let k = 0; k < 4; k++) for (let i = 0; i < 26; i++) { const u = (i + (k % 2) * .5) / 25.5 * 2 - 1, z = (k - 1.5) * .034, l = .25 + .05 * (1 - u * u) + r() * .035, t = -u * .16 - .1, e = .9 + r() * .3; met(new T.CapsuleGeometry(.0135, l * .62, 3, 7), i % 3 ? "#f3dcb6" : "#e2bd8c", [u * .235, L + .23 + l * .31, z], [0, 0, t * .5], e); met(new T.CapsuleGeometry(.0155, l * .5, 3, 7).translate(0, l * .25, 0), ["#f0608c", "#ff7d9c", "#e2487c", "#f0608c", "#ff94a8"][r() * 5 | 0], [u * .243 - Math.sin(t * .5) * l * .5, L + .23 + l * .5, z], [0, 0, t], [e, e, e]); } }
  // l'éclair de Grondin
  const f = new T.Shape([[.1, .5], [-.16, .02], [0, .02], [-.1, -.42], [.18, .12], [.02, .12]].map(([x, y]) => new T.Vector2(x, y))), E = A.sculpture(); E.met(new T.ExtrudeGeometry(f, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }), "#ffe27a", [.86, 2.02, .6], [0, 0, -.16], .36);
  haut.add(S.rend({ roughness: .5 }), E.rend({ emissive: 0xffc840, emissiveIntensity: .8 }), A.lueurs([[-1.7, 2.6, .8, 3.8, "#ffb850", .75], [-1.7, 2.6, .9, 1.4, "#ff9a3a", .8], [-8.3, 6.8, -12.4, 4.4, "#ffb040", .75], [-8.3, 6.8, -12.3, 2.2, "#ffd070", .5], [.86, 2.02, .65, .9, "#ffd050", .7]]));
  const l = new T.PointLight(0xffc46a, 16, 9, 1.5); l.position.set(-1.8, 2.6, 1.9); haut.add(l);
  const lh = new T.PointLight(0xffc46a, 60, 9, 1.4); lh.position.set(-8.5, 7.6, -10.6); haut.add(lh);
  for (const [x, z, q] of [[-1.2, .8, .75], [-2.75, 1.15, .6], [.2, .7, .5], [.36, .95, .24], [.02, .54, .24], [-2.72, -1.5, 1.2], ...pose]) { const o = D.shadowBlob(x, z, q); o.position.y = .1; o.renderOrder = 2; haut.add(o); }
  haut.add(giant("s1_hotte", -9, 6.1, -14, 5.6, .3, .1), giant("s1_turbine", -2.72, .8, -1.6, 2.4, .2), A.regie(RELEVE_GESTES));
  out.push(A.calque("avant", .6, g => {
    A.bords(g, "#1a1250", .5);
    // les étoiles du haut attendent leur tour
    for (const [x, y, q] of [[700, 110, 11], [860, 210, 9], [980, 90, 12], [1130, 170, 9], [1040, 320, 10], [760, 330, 8]]) { g.fillStyle = "#5a64a8"; g.strokeStyle = "#5a64a8"; etoile(g, x, y, q, x % 3 * .2 - .2); }
    for (const [x, y, q] of [[455, 70, 13], [590, 215, 15], [404, 236, 11]]) { halo(g, x, y, q * 7, "#ffb84a", .7); g.fillStyle = "#fff3c0"; g.strokeStyle = "#ffcf62"; etoile(g, x, y, q, .15); }
    const c = document.createElement("canvas"); c.width = 1920; c.height = 1080; const k = c.getContext("2d");
    nuage(k, 60, 1250, 720, 230, ["#a898e4", "#5a4aa4", "#2a2468"], 91, { sx: .5, n: 60 }); nuage(k, 1850, 1262, 760, 240, ["#ffd0a8", "#e07a98", "#7a3f96"], 93, { sx: 0, sy: -.9, n: 60 }); g.filter = "blur(12px)"; g.drawImage(c, 0, 0); g.filter = "none";
    g.globalCompositeOperation = "screen"; halo(g, 1640, 640, 700, "#ff9a5a", .22);
  }));
  return out;
}

// ---------- 4. La photo de classe ----------
const BANDE = { cam: [[.1, 4.42, 6.7], [.1, 3.94, 0]], fov: 36 };
/** Dame Violoncelle tend le bras : deux doigts en V, pile au-dessus du chignon de Mamie Pelote. */
const BANDE_GESTES = L => { L[2].tourne("Spine", [0, 0, 1], .1); L[2].tourne("Neck", [0, 0, 1], -.06); L[2].main("Right", [-.52, 5.19, .04], [-.06, 1, .05], [0, 0, 1], [-.7, -.8, 0]); };
/** Cinq amis serrés devant l'appareil, un par collection, dans un cadre de papier jaune festonné, la même marge partout. */
function bande(D) {
  const { THREE: T, giant } = D, A = atelier(D, BANDE), S = A.sculpture(), out = [], OR = "#eeb648", cols = ["#ff7fa8", "#fff3e2", "#4fc6bd", "#ffd06a", "#b79af0"], haut = new T.Group(); haut.position.y = 3; out.push(haut);
  out.push(A.calque("fond", 120, g => {
    degrade(g, [[0, "#38b6c8"], [.3, "#86dcdc"], [.52, "#d8f3ea"], [.66, "#ffe6da"], [1, "#ffc6d6"]]);
    g.globalCompositeOperation = "soft-light"; rayons(g, 960, 700, 1500, "#ffffff", .75, 8, 15, Math.PI, Math.PI * 2); g.globalCompositeOperation = "source-over";
    const c = ["#ffffff", "#ffdfe9", "#f5a9c6"]; for (const [x, y, w, h, k] of [[330, 340, 520, 120, 6], [500, 362, 300, 74, 7], [1590, 290, 560, 130, 9], [1400, 314, 300, 74, 10], [1010, 236, 300, 70, 13]]) nuage(g, x, y, w, h, c, k, { n: 44, gros: 2 });
    banc(g, 700, 200, c, 22, 6);
  }, 2.5));
  out.push(A.calque("milieu", 11.5, g => {
    const c = ["#ffffff", "#ffd9e6", "#f094ba"]; degrade(g, [[0, "rgba(255,214,226,0)"], [.1, "rgba(255,206,221,1)"], [1, "#f5a5c4"]], 0, 446, 1920, 634);
    for (let i = 0; i < 9; i++) nuage(g, i * 240, 590 + (i % 3) * 14, 540, 170 + (i % 2) * 40, c, 380 + i, { n: 70 });
    nuage(g, 200, 830, 980, 460, c, 41, { n: 130 }); nuage(g, 1740, 830, 980, 460, c, 45, { n: 130 }); nuage(g, 960, 800, 1100, 240, c, 48, { n: 120 });
  }, 1.5));
  // la guirlande de fanions
  for (const [p, q, creux, n] of [[[-4.4, 3.45, -1.6], [.25, 3.3, -2], .5, 15], [[.25, 3.3, -2], [4.6, 3.5, -1.6], .5, 15]]) {
    const L = []; for (let i = 0; i <= n; i++) { const k = i / n; L.push(new T.Vector3(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k - Math.sin(k * Math.PI) * creux, p[2] + (q[2] - p[2]) * k)); }
    S.met(new T.TubeGeometry(new T.CatmullRomCurve3(L), 40, .014, 6), "#fff6ea"); for (let i = 0; i < n; i++) { const a = L[i], b = L[i + 1], f = new T.Shape([new T.Vector2(-.13, 0), new T.Vector2(.13, 0), new T.Vector2(0, -.32)]); S.met(new T.ExtrudeGeometry(f, { depth: .012, bevelEnabled: true, bevelSize: .012, bevelThickness: .006, bevelSegments: 2 }), cols[i % 5], [(a.x + b.x) / 2, (a.y + b.y) / 2 - .02, a.z], [.1 * Math.sin(i * 2), 0, Math.atan2(b.y - a.y, b.x - a.x)]); }
  }
  // le marchepied des grands
  S.met(new T.BoxGeometry(1.5, .48, .7), "#ff9dbf", [.04, .22, -.6]).met(new T.BoxGeometry(1.58, .06, .78), "#fff3e2", [.04, .47, -.6]);
  haut.add(S.rend({ roughness: .5, side: T.DoubleSide }), A.terrasse(27, (k, v) => melange("#f3a6c4", "#ffd3e0", .25 + v * .6)));
  haut.add(giant("s1_sacasac", -2.75, .64, -.6, 2.2, .42, .05), giant("s1_bonbonne", 3.4, 1.02, -1.1, 3.6, -.3, -.04), A.regie(BANDE_GESTES));
  haut.add(A.vol(80, [0, 1.2, -.9, 8, 2.6, 3], .042, cols, 17, new T.BoxGeometry(1.6, 1, .08)), A.vol(12, [0, 2.4, 2, 6, .9, 1], .034, cols, 16, new T.BoxGeometry(1.6, 1, .08)), A.vol(36, [0, .08, 1, 7, .02, 3], .042, cols, 18, new T.BoxGeometry(1.6, .1, 1)));
  const fl = new T.PointLight(0xffffff, 4, 12, 1.5); fl.position.set(.3, 2.2, 5); haut.add(fl);
  for (const [x, z, q] of [[-1.36, .3, .95], [-.46, .85, .5], [1.38, .1, .7], [.66, 1.15, .75], [-2.75, -.55, .9], [3.4, -.95, .72]]) { const o = D.shadowBlob(x, z, q); o.position.y = .1; o.renderOrder = 2; haut.add(o); }
  out.push(A.calque("avant", .6, g => {
    const c = document.createElement("canvas"); c.width = 1920; c.height = 1080; const k = c.getContext("2d"), r = hasard(3); for (const [i, [x, y]] of [[150, 420], [420, 130], [1500, 120], [1770, 330], [240, 820], [1250, 890]].entries()) { k.save(); k.translate(x, y); k.rotate(r() * 6); k.fillStyle = cols[i % 5]; k.fillRect(-22, -13, 44, 26); k.restore(); } g.filter = "blur(8px)"; g.drawImage(c, 0, 0); g.filter = "none";
    // la lumière vient de face : l'ombre de la bonbonne se peint, juste sous son pied
    g.save(); g.globalCompositeOperation = "multiply"; g.translate(1703, 758); g.rotate(.09); g.scale(1, .2); for (const [q, a] of [[210, .62], [130, .7]]) { const d = g.createRadialGradient(0, 0, 0, 0, 0, q); d.addColorStop(0, rgba("#b0588c", a)); d.addColorStop(.45, rgba("#b0588c", a * .6)); d.addColorStop(1, rgba("#b0588c", 0)); g.fillStyle = d; g.fillRect(-q, -q, q * 2, q * 2); } g.restore();
    // reflet du papier glacé, puis le cadre : même marge des quatre côtés, bord en festons
    const m = 96, d = g.createLinearGradient(m, m, m + 1000, 984); d.addColorStop(0, "rgba(255,255,255,.3)"); d.addColorStop(.34, "rgba(255,255,255,.1)"); d.addColorStop(.345, "rgba(255,255,255,0)"); d.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = d; g.fillRect(0, 0, 1920, 1080);
    const q = document.createElement("canvas"); q.width = 1920; q.height = 1080; const f = q.getContext("2d"), pa = f.createLinearGradient(0, 0, 1920, 1080); pa.addColorStop(0, "#fff3c8"); pa.addColorStop(.5, "#ffe6a4"); pa.addColorStop(1, "#ffd994");
    // le bord : des ronds à cheval sur la marge, un à chaque coin ; d'abord le liseré clair, puis le papier
    const rang = r => { f.beginPath(); for (const [n, x0, y0, x1, y1] of [[36, m, m, 1920 - m, m], [36, m, 1080 - m, 1920 - m, 1080 - m], [18, m, m, m, 1080 - m], [18, 1920 - m, m, 1920 - m, 1080 - m]]) for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; f.moveTo(x + r, y); f.arc(x, y, r, 0, 7); } f.fill(); }, marge = () => { f.beginPath(); f.rect(0, 0, 1920, 1080); f.rect(m, m, 1920 - 2 * m, 1080 - 2 * m); f.fill("evenodd"); };
    f.fillStyle = "#fffdf4"; rang(28); f.fillStyle = pa; rang(23); marge();
    f.fillStyle = "rgba(255,255,255,.5)"; f.beginPath(); for (let j = 0; j < 24; j++) for (let i = 0; i < 41; i++) { const x = i * 48 + (j % 2) * 24, y = j * 48 - 12; if (x > m + 6 && x < 1914 - m && y > m + 6 && y < 1074 - m) continue; f.moveTo(x + 6, y); f.arc(x, y, 6, 0, 7); } f.fill();
    g.save(); g.shadowColor = "rgba(120,50,100,.45)"; g.shadowBlur = 16; g.shadowOffsetY = 5; g.drawImage(q, 0, 0); g.restore();
    // tout ce qui raconte reste dans la bande que garde un écran très large (de y = 160 à y = 780)
    griffonnage(g, 372, 256); const [sx, sy] = A.pixel(-2.7, 3.83, -.6); oiseau(g, sx, sy, .85);
  }));
  return out;
}
/** Le petit oiseau, enfin sorti : il s'est posé sur la poignée du sac. (x, y) : ses pattes ; k : taille. */
function oiseau(g, x, y, k) {
  g.save(); g.translate(x, y); g.scale(k, k);
  const boule = (a, b, rx, ry, rot, c1, c2, c3) => { const d = g.createRadialGradient(a - rx * .35, b - ry * .45, 2, a, b, Math.max(rx, ry) * 1.15); d.addColorStop(0, c1); d.addColorStop(.55, c2); d.addColorStop(1, c3); g.fillStyle = d; g.beginPath(); g.ellipse(a, b, rx, ry, rot, 0, 7); g.fill(); };
  boule(52, -34, 26, 10, -.5, "#ffd95c", "#f9b93a", "#dd8a2a");
  g.strokeStyle = "#f08a3c"; g.lineWidth = 5; g.lineCap = "round"; for (const a of [-14, 12]) { g.beginPath(); g.moveTo(a, -8); g.lineTo(a, 6); g.moveTo(a, 5); g.lineTo(a - 9, 10); g.moveTo(a, 5); g.lineTo(a + 8, 10); g.stroke(); }
  boule(0, -44, 47, 43, 0, "#fff3a8", "#ffd84f", "#f0a433"); boule(4, -28, 27, 20, 0, "#fffbe4", "#fff0b4", "#ffdf7a"); boule(29, -42, 24, 16, .5, "#ffe470", "#fbc040", "#e2952c");
  g.fillStyle = "#ffb92e"; for (const [a, r] of [[-8, -.5], [0, 0], [8, .5]]) { g.save(); g.translate(a, -84); g.rotate(r); g.beginPath(); g.ellipse(0, -7, 4, 11, 0, 0, 7); g.fill(); g.restore(); }
  for (const a of [-27, 6]) { g.fillStyle = "#33204a"; g.beginPath(); g.arc(a, -56, 7.5, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(a - 2.5, -59, 2.8, 0, 7); g.fill(); }
  g.fillStyle = "rgba(255,120,120,.55)"; for (const a of [-37, 19]) { g.beginPath(); g.ellipse(a, -43, 7, 4.5, 0, 0, 7); g.fill(); }
  g.fillStyle = "#f07a2e"; g.beginPath(); g.moveTo(-20, -48); g.quadraticCurveTo(-11, -53, -2, -48); g.quadraticCurveTo(-10, -34, -13, -33); g.quadraticCurveTo(-16, -36, -20, -48); g.fill(); g.restore();
}
/** Au feutre blanc, dans le ciel de la photo : cinq têtes, dans l'ordre des amis, et un cœur. */
function griffonnage(g, x, y) {
  g.save(); g.translate(x, y); g.rotate(-.05); g.scale(.68, .68); g.translate(-x, -y); g.lineCap = g.lineJoin = "round"; g.lineWidth = 6.4; g.strokeStyle = "#ffffff"; g.shadowColor = "rgba(20,80,120,.55)"; g.shadowBlur = 5; g.shadowOffsetY = 2; const trait = L => { g.beginPath(); L.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); }, rond = (a, b, r, de = .2, a2 = 6.55) => { g.beginPath(); g.ellipse(a, b, r, r * .94, 0, de, a2); g.stroke(); };
  const X = x, Y = y, h = hasard(8); for (let j = 0; j < 5; j++) { const i = [0, 2, 1, 4, 3][j], r = 27, a = 0; x = y = 0; g.save(); g.translate(X - 290 + j * 112, Y + (h() - .5) * 10); g.rotate((h() - .5) * .26); rond(a, y, r, .5, 6.9); g.fillStyle = "#ffffff"; for (const s of [-1, 1]) { g.beginPath(); g.arc(a + s * 9, y - 4, 3.2, 0, 7); g.fill(); } rond(a, y + 4, 11, .3, 2.8);
    if (i === 0) { g.beginPath(); g.arc(a, y - 40, 15, Math.PI, 0); g.closePath(); g.stroke(); trait([[a, y - 40], [a, y - 27]]); }
    if (i === 1) { rond(a, y - 40, 9); trait([[a - 14, y - 26], [a + 4, y - 50]]); }
    if (i === 2) { rond(a, y - 34, 9); trait([[a - 6, y - 40], [a - 20, y - 56]]); trait([[a + 6, y - 40], [a + 20, y - 56]]); }
    if (i === 3) { trait([[a - 28, y - 22], [a + 28, y - 22]]); trait([[a - 16, y - 24], [a - 15, y - 54], [a + 15, y - 54], [a + 16, y - 24]]); }
    if (i === 4) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(a + s * 32, y + 1, 9, 19, s * -.25, 0, 7); g.stroke(); }
    g.restore(); }
  x = X; y = Y;
  g.strokeStyle = "#ffffff"; g.fillStyle = "#ff7fa8"; g.translate(x + 268, y + 2); g.rotate(.12); g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-46, -8, -22, -36, 0, -12); g.bezierCurveTo(22, -36, 46, -8, 0, 26); g.fill(); g.stroke(); g.restore();
}

/** D = { THREE, mesh, mat, glowM, gradientTex, glowSprite, shadowBlob, giant, clouds, balloon, biplane, lolly, sweets, cake, skyThrone, PINK, MINT, CREAM, GOLD, SKY }.
 *  Rend { s1_ecran_x: { sky, ground, fog, hemi, key, rim, soft: true, srgb: true, vig, props: () => […], chars: […], cam, fov, bloom } }.
 *  Garde la forme « deux espaces, s1_ecran_x: { ». Sans title ni sub (c'est le choix du plan) : la vignette se fait au banc (RECETTE.md, § 10). */
export const ecrans = D => ({
  s1_ecran_defile: { sky: [[0, "#f7b7c9"], [1, "#ffe0a8"]], ground: 0xffd9d0, fog: [0xffdcc4, 20, 60], hemi: [0xffeef4, 0xf0a0a8, 1.15], key: [0xffeccc, 2.5, [-3.5, 5, 10]], rim: [0xff9cc0, 3, [4, 5, -8]], soft: true, srgb: true, vig: .06,
    props: () => defile(D),
    chars: [{ skin: "s1_ombelle", walk: true, x: -.95, z: 2.35, ry: -.02 }, { skin: "s1_cachet", walk: true, x: .92, z: .7, ry: -.3 }, { skin: "s1_gaspard", walk: true, x: -.02, z: -1.9, ry: .22 }, { skin: "s1_mistral", idle: "none", x: 2.05, z: -1.3, ry: -.15 }],
    ...DEFILE },
  s1_ecran_orchestre: { sky: [[0, "#1b1440"], [.5, "#8a3f9c"], [1, "#ffb48a"]], ground: 0x9a4f94, fog: [0xb8609c, 12, 40], hemi: [0xd8c0ff, 0xb0587a, .95], key: [0xffdcb4, 1.55, [2.5, 5, 9]], rim: [0x5ae6e0, 2.9, [-4, 1.3, -8]], soft: true, srgb: true, vig: .06,
    props: () => orchestre(D),
    chars: [{ skin: "s1_violoncelle", idle: "s1_mesures", x: -.6, y: 3, z: 1.2, ry: .06 }, { skin: "s1_musette", emote: "dance", at: 1.2, x: -2.3, y: 3, z: .5, ry: .5 }, { skin: "s1_potard", emote: "s1_pads", at: 5, x: 1.6, y: 3, z: 1.1, ry: -.3 }, { skin: "s1_helicon", emote: "victory", at: 1, x: .3, y: 3.72, z: -2.2, ry: -.08 }],
    ...ORCHESTRE },
  s1_ecran_releve: { sky: [[0, "#141a44"], [.6, "#ff9fb8"], [1, "#ffd98a"]], ground: 0x4a3c88, fog: [0x7a5cb0, 12, 46], hemi: [0xb8b4ff, 0x9a5a9c, 1.05], key: [0xffe0b0, 1.5, [-3, 5, 9]], rim: [0xff9448, 3.6, [7, 3.5, -6]], soft: true, srgb: true, vig: .06,
    props: () => releve(D),
    chars: [{ skin: "s1_lumignon", emote: "s1_allumage", at: 3.3, x: -1.2, y: 3, z: .8, ry: .1 }, { skin: "s1_barberose", emote: "s1_filsucre", at: 4, x: -2.75, y: 3, z: 1.15, ry: .42 }, { skin: "s1_tess", idle: "none", x: .2, y: 3.055, z: .7, ry: -.12 }, { skin: "s1_vermillon", emote: "victory", at: 1, x: 2.45, y: 3.53, z: .25, ry: 2.75 }],
    ...RELEVE },
  s1_ecran_bande: { sky: [[0, "#3fb8c8"], [1, "#ffd9e4"]], ground: 0xffe3ea, fog: [0xffe3ea, 11, 34], hemi: [0xf6fcff, 0xffb4c8, 1.35], key: [0xfff4e2, 1.9, [1.5, 5, 9]], rim: [0xffffff, 1.6, [-5, 5, -6]], soft: true, srgb: true, vig: 0,
    props: () => bande(D),
    chars: [{ skin: "s1_pelote", idle: "none", x: -.46, y: 3, z: .85, ry: -.3 }, { skin: "s1_ombelle", idle: "none", x: -1.36, y: 3, z: .3, ry: .1 }, { skin: "s1_violoncelle", idle: "s1_peace", x: .04, y: 3.5, z: -.36, ry: 0 }, { skin: "s1_lumignon", emote: "salute", at: .9, x: 1.38, y: 3, z: .1, ry: -.2 }, { skin: "s1_toutou", idle: "s1_trone", x: .66, y: 3.04, z: 1.15, ry: -.05 }],
    ...BANDE },
});
