// Salon de la Saison 1 : une terrasse ronde posée sur des nuages barbe à papa. Même contrat que buildLobbyStage (world.js) :
// { scene, ring, key, fill } et scene.userData.fx, avec en plus update(t) (t en secondes) pour le vent, facultatif.
// Sept dessins en tout : les nuages ont leur lumière peinte dans les sommets (aucun calcul d'éclairage), et le ciel
// lointain est une seule image. Rien n'est alloué pendant l'animation.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { compactSurface } from "./streetscape.js";

const DECK_Z = -1.2, tau = Math.PI * 2;
function seeded(a) { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Ciel peint une fois : plus profond en haut et sur les côtés, là où sont les textes, clair derrière le personnage. */
function backdrop() {
  const w = 1024, h = 576, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d"), r = seeded(41), sky = g.createLinearGradient(0, 0, 0, h);
  for (const [k, c] of [[0, "#1f5fa6"], [.22, "#3f93cc"], [.45, "#8fd0e4"], [.6, "#f6c9dc"], [.74, "#f3a5c6"], [1, "#b96fae"]]) sky.addColorStop(k, c);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const blob = (x, y, a, b, c, k) => { g.save(); g.translate(x, y); g.scale(1, b / a); const q = g.createRadialGradient(0, 0, 0, 0, 0, a); q.addColorStop(0, c + k); q.addColorStop(.55, c + k); q.addColorStop(1, c + "00"); g.fillStyle = q; g.fillRect(-a, -a, a * 2, a * 2); g.restore(); };
  blob(w * .53, h * .5, 330, 250, "#fff3df", "48");
  // bancs de nuages flous, du plus lointain au plus proche : ombre dessous, corps rose, crête claire
  for (let i = 0; i < 26; i++) {
    const low = i > 8, x = r() * w, y = h * (low ? .5 + r() * .24 : .1 + r() * .26), s = low ? 60 + r() * 70 : 34 + r() * 36, pink = i % 3;
    for (let k = -3; k <= 3; k++) {
      const u = x + k * s * .5, p = s * (1 - Math.abs(k) * .2) * (.7 + r() * .4);
      blob(u, y + p * .16, p, p * .42, pink ? "#dd86b8" : "#8fb2dc", "4a"); blob(u, y, p * .9, p * .4, pink ? "#ffb9d6" : "#eef6ff", "66"); blob(u + p * .08, y - p * .14, p * .6, p * .24, "#fff6f0", "5c");
    }
  }
  for (const side of [0, w]) { const v = g.createLinearGradient(side, 0, side ? w * .68 : w * .32, 0); v.addColorStop(0, "rgba(24,38,88,.42)"); v.addColorStop(1, "rgba(24,38,88,0)"); g.fillStyle = v; g.fillRect(0, 0, w, h); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
}

/** Un paquet de volutes fusionnées. list : [x, y, z, rayon, écrasement, teinte 0 rose, 1 blanc, 2 menthe]. */
function puffs(list, haze = 0) {
  const ball = new T.SphereGeometry(1, 18, 12), P = ball.attributes.position, n = P.count, ix = ball.index.array;
  const pos = new Float32Array(n * list.length * 3), col = new Float32Array(n * list.length * 3), idx = new Uint32Array(ix.length * list.length);
  const tones = [["c863a8", "ff97c4", "ffdfe6"], ["98a6e0", "f2d3ea", "fff8f4"], ["4fb0c4", "96e6da", "eafff6"]].map(a => a.map(c => new T.Color("#" + c))), far = new T.Color("#f6bfd8"), c = new T.Color();
  list.forEach(([x, y, z, s, flat, tone], j) => {
    for (let i = 0; i < n; i++) {
      const a = P.getX(i), b = P.getY(i), d = P.getZ(i), o = (j * n + i) * 3, wave = 1 + .055 * Math.sin(a * 5.1 + j) * Math.sin(b * 4.3 + j * 2) + .035 * Math.sin(d * 7.7 + j * 3);
      pos[o] = x + a * s * wave; pos[o + 1] = y + b * s * flat * wave; pos[o + 2] = z + d * s * wave;
      const light = Math.min(1, Math.max(0, .44 + b * .46 + a * .13 + d * .1)), [lo, mid, hi] = tones[tone];
      if (light < .55) c.copy(lo).lerp(mid, light / .55); else c.copy(mid).lerp(hi, (light - .55) / .45);
      c.lerp(far, haze); col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
    }
    for (let i = 0; i < ix.length; i++) idx[j * ix.length + i] = ix[i] + j * n;
  });
  ball.dispose();
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); return compactSurface(g);
}
/** Formes simples et colorées, fusionnées en un seul objet. */
function parts(list) {
  const geos = list.map(([g, color, x = 0, y = 0, z = 0]) => {
    const o = g.index ? g.toNonIndexed() : g; if (o !== g) g.dispose();
    o.deleteAttribute("uv"); o.translate(x, y, z);
    const c = new T.Color("#" + color), n = o.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    o.setAttribute("color", new T.BufferAttribute(a, 3)); return o;
  });
  const g = mergeGeometries(geos); geos.forEach(o => o.dispose()); g.computeBoundingSphere(); return compactSurface(g);
}

export function buildLobbySky() {
  const scene = new T.Scene(), r = seeded(96);
  scene.background = backdrop(); scene.fog = new T.Fog(0xf3b4d0, 15, 46); scene.matrixAutoUpdate = false;
  const still = o => { o.matrixAutoUpdate = false; o.updateMatrix(); scene.add(o); return o; };

  // Terrasse : dalle nacrée, anneaux bonbon, socle du personnage (haut à y = .12) et balises sucettes au fond
  const disc = (r0, r1, color, y) => [new T.RingGeometry(r0, r1, 72).rotateX(-Math.PI / 2), color, 0, y, DECK_Z];
  const candies = [];
  for (const [x, z, h, c] of [[-5.5, -5.1, 1.9, "ef6f9f"], [5.5, -5.1, 1.9, "35b8be"], [-3.4, -6.4, 1.45, "ffc653"], [3.4, -6.4, 1.45, "ffc653"]])
    candies.push([new T.CylinderGeometry(.045, .06, h, 10), "fff6ea", x, h / 2, z], [new T.CylinderGeometry(.36, .36, .13, 28).rotateX(Math.PI / 2), c, x, h + .3, z], [new T.TorusGeometry(.215, .035, 6, 26), "fffaf2", x, h + .3, z + .07], [new T.CylinderGeometry(.09, .09, .16, 14).rotateX(Math.PI / 2), "fffaf2", x, h + .3, z], [new T.CylinderGeometry(.2, .26, .1, 16), c, x, .05, z]);
  // Repères de piste en sucre sur le pourtour, intégrés au maillage de la terrasse.
  for(let i=0;i<48;i++){
    const a=i*tau/48, major=i%4===0, radius=major?2.21:2.16;
    candies.push([new T.BoxGeometry(major?.072:.026,.008,major?.25:.12).rotateY(a),
      major?"f6b64e":"fff9eb",Math.sin(a)*radius,.006,DECK_Z+Math.cos(a)*radius]);
  }
  still(new T.Mesh(parts([
    disc(0, 1.9, "f0bfd0", 0), disc(1.9, 2.02, "e8b04a", 0), disc(2.02, 4.7, "ecd3da", 0), disc(4.7, 4.95, "42b9bd", 0), disc(4.95, 6.3, "f0b3ca", 0), disc(6.3, 6.9, "ef8fb4", 0),
    [new T.CylinderGeometry(6.9, 6.2, .7, 72, 1, true), "d2769f", 0, -.35, DECK_Z],
    [new T.CylinderGeometry(1.25, 1.31, .05, 64), "fff4e6", 0, .095, 0], [new T.CylinderGeometry(1.33, 1.38, .07, 64), "3fb6bb", 0, .035, 0], ...candies,
  ]), new T.MeshLambertMaterial({ vertexColors: true }))).receiveShadow = true;
  const ring = new T.Mesh(new T.TorusGeometry(1.29, .014, 8, 96), new T.MeshBasicMaterial({ color: 0xf2b33d }));
  ring.rotation.x = Math.PI / 2; ring.position.y = .115; still(ring);

  // Nuages proches : ils cachent le bord de la terrasse. Plus loin, une mer de volutes qui dérive.
  const cloud = new T.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }), near = [], sea = [];
  for (let i = 0; i < 25; i++) {
    const a = -.42 + (i / 24) * (Math.PI + .84), R = 7.35 + r() * .7, s = .85 + r() * .75;
    near.push([Math.cos(a) * R, -.42 + r() * .34, DECK_Z - Math.sin(a) * R, s, .72, i % 7 === 3 ? 2 : i % 3 === 1 ? 1 : 0]);
  }
  for (let i = 0; i < 46; i++) {
    const a = .1 + r() * (Math.PI - .2), R = 12 + r() * 15, s = 1.7 + r() * 2.1;
    sea.push([Math.cos(a) * R * 1.2, -2.6 + r() * 1.1 + (R - 12) * .075, -2 - Math.sin(a) * R, s, .62, i % 9 === 4 ? 2 : i % 3 === 0 ? 1 : 0]);
  }
  still(new T.Mesh(puffs(near), cloud)).name = "Nuages de la terrasse";
  const drift = still(new T.Mesh(puffs(sea, .22), cloud)); drift.name = "Mer de nuages";

  // Montgolfière dragée et petit dirigeable, au loin, dans un seul objet
  const gore = (x, y, z, k) => { const out = []; for (let i = 0; i < 10; i++) out.push([new T.SphereGeometry(k, 3, 14, i * tau / 10, tau / 10, 0, Math.PI * .83), i % 2 ? "fff3e2" : "ee6c9c", x, y, z]); return out; };
  const craft = still(new T.Mesh(parts([
    ...gore(6.1, 4.15, -15, 1.25), [new T.CylinderGeometry(.68, .3, .5, 16, 1, true), "ffc653", 6.1, 2.9, -15], [new T.CylinderGeometry(.24, .2, .3, 12), "c98a4e", 6.1, 2.2, -15],
    ...[[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].map(([a, b]) => [new T.CylinderGeometry(.012, .012, .5, 4), "4a5a78", 6.1 + a, 2.55, -15 + b]),
    [new T.SphereGeometry(1, 22, 14).scale(1.75, .6, .6), "fff3e2", -6.6, 4.7, -17], [new T.TorusGeometry(.57, .05, 6, 28).rotateY(Math.PI / 2), "35b8be", -6.1, 4.7, -17], [new T.TorusGeometry(.5, .05, 6, 28).rotateY(Math.PI / 2), "35b8be", -7.4, 4.7, -17],
    [new T.BoxGeometry(.8, .22, .26), "35b8be", -6.5, 4.02, -17], [new T.BoxGeometry(.5, .95, .06), "ffc653", -8.15, 4.7, -17], [new T.BoxGeometry(.5, .06, .95), "ffc653", -8.15, 4.7, -17],
  ]), new T.MeshLambertMaterial({ vertexColors: true, fog: false }))); craft.name = "Ballons du salon";

  // Sucre en suspension
  const N = 70, at = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { at[i * 3] = (r() - .5) * 15; at[i * 3 + 1] = r() * 4.6; at[i * 3 + 2] = -7.5 + r() * 6; }
  const dust = new T.BufferGeometry(); dust.setAttribute("position", new T.BufferAttribute(at, 3)); dust.computeBoundingSphere();
  const sugar = still(new T.Points(dust, new T.PointsMaterial({ color: 0xfff4e4, size: .034, transparent: true, opacity: .75, depthWrite: false, fog: false }))); sugar.name = "Sucre en suspension";

  // Lumières : une seule porte une ombre. La lueur d'ensemble est ambiante, donc gratuite.
  const key = new T.SpotLight(0xfff0d8, 88, 22, .45, .7, 1.6);
  key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0005; scene.add(key, key.target);
  const rim = new T.DirectionalLight(0xffa8cf, 1.5); rim.position.set(-4, 3.4, -5); scene.add(rim);
  const fill = new T.HemisphereLight(0xe4f4ff, 0xf0a9c8, .6); scene.add(fill);
  scene.add(new T.AmbientLight(0xfff0f4, 1.05));
  scene.userData.fx = { sun: key };

  /** Vent : à appeler avec le temps en secondes (rien à faire en mode économie : l'image fixe est complète). */
  const update = t => {
    drift.position.x = Math.sin(t * .045) * 1.1; drift.position.y = Math.sin(t * .11) * .08; drift.updateMatrix();
    craft.position.x = Math.sin(t * .06) * .5; craft.position.y = Math.sin(t * .37) * .13; craft.updateMatrix();
    sugar.position.x = Math.sin(t * .13) * .4; sugar.position.y = Math.sin(t * .21) * .22; sugar.updateMatrix();
  };
  update(0);
  return { scene, ring, key, fill, update };
}
