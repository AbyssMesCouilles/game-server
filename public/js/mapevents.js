// Événements de carte, « doucement sur le gameplay » : de temps en temps, il se passe quelque chose autour des joueurs.
// Un avion de ligne décolle au ras de l'aéroport, le train traverse un tunnel, une pluie de météores tombe sur la Lune,
// la sirène de la centrale retentit, la torchère de la plateforme s'emballe, le cargo du port sonne, le centre
// commercial passe une annonce, un hélicoptère survole la ville, des oiseaux traversent la campagne.
// Purement visuel et sonore : rien ne touche les joueurs, rien ne bloque. Seul l'hélicoptère peut être abattu (le serveur
// valide les tirs, voir src/heli.js) : il s'écrase hors de la carte dans un énorme champignon. Le serveur choisit le moment et une graine
// (tout le monde voit le même trajet) ; chaque événement construit ses objets, les anime puis les libère.
// Jamais de lumière ajoutée en cours de partie (elle ferait recompiler tous les shaders) : feux et lampes sont des
// matières lumineuses.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { setExtraDark } from "./power.js";
import { packSurface, surfaceMat } from "./surface.js";
import { settings } from "./settings.js";
import { Nuke, farMaterial } from "./nuke.js";
import HELI from "../../shared/heli.js";

const seeded = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const MAT = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25, ...o });
const GLOW = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** Cylindre couché sur l'axe x : rayon r0 côté -x, r1 côté +x. */
const cylX = (r0, r1, len, x, y, z, seg = 14) => new THREE.CylinderGeometry(r1, r0, len, seg).rotateZ(-Math.PI / 2).translate(x, y, z);
/** Pièces { geo, mat } → un groupe, une géométrie fusionnée par matière (peu d'appels de dessin). */
function assemble(parts, shadow = true) {
  const by = new Map(); for (const { geo, mat } of parts) { if (!by.has(mat)) by.set(mat, []); by.get(mat).push(geo.index ? geo.toNonIndexed() : geo); }
  const g = new THREE.Group();
  for (const [mat, list] of by) { const m = new THREE.Mesh(mergeGeometries(list, false), mat); m.castShadow = shadow && !mat.transparent; g.add(m); }
  return g;
}
function freeGroup(g) { g.removeFromParent(); const mats = new Set(); g.traverse(o => { o.geometry?.dispose(); if (o.material) mats.add(o.material); }); for (const m of mats) { m.map?.dispose(); m.dispose(); } }
function spriteTex(stops) {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  for (const [k, col] of stops) gr.addColorStop(k, col); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Moment (s) où un trajet p(t) passe au plus près de l'écoute, et cette distance. */
function closest(pathAt, dur, L) { let tc = 0, dc = Infinity; const p = new THREE.Vector3(); for (let t = 0; t <= dur; t += 0.1) { pathAt(t, p); const d = p.distanceTo(L); if (d < dc) { dc = d; tc = t; } } pathAt(tc, p); return { tc, dc, at: p.clone() }; }
/** Passage en ligne droite au-dessus de la carte (près du centre), dans une direction tirée au sort. */
function crossing(r, half, alt, speed, before, after) {
  const a = r() * Math.PI * 2, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), mid = new THREE.Vector3((r() - 0.5) * half * 0.5, 0, (r() - 0.5) * half * 0.5);
  return { a, dir, mid, dur: (before + after) / speed, at: (t, out) => out.copy(mid).addScaledVector(dir, -before + speed * t).setY(alt(t)) };
}

// ---------------------------------------------------------------- modèles
function planeModel() {
  const W = MAT(0xf1f3f5), B = MAT(0x1d4f9c), G = MAT(0x8d949c, { metalness: 0.6 }), D = MAT(0x1c2226, { roughness: 0.3 });
  const g = assemble([
    { geo: cylX(2, 2, 30, 0, 0, 0, 18), mat: W }, { geo: new THREE.SphereGeometry(2, 18, 12).scale(2.2, 1, 1).translate(15, 0, 0), mat: W },
    { geo: cylX(0.35, 2, 9, -19.5, 0.5, 0, 18), mat: W }, { geo: box(6.5, 0.4, 34, -1, -0.9, 0), mat: W },
    { geo: cylX(0.95, 0.95, 4.2, 1.5, -2, 6.5), mat: G }, { geo: cylX(0.95, 0.95, 4.2, 1.5, -2, -6.5), mat: G },
    { geo: box(3.4, 0.25, 12, -19, 0.9, 0), mat: W }, { geo: box(5, 6.5, 0.35, -19.5, 3.9, 0), mat: B },
    { geo: box(26, 0.5, 4.06, -1, 0.6, 0), mat: D }, { geo: box(30, 0.35, 4.08, -1, -0.2, 0), mat: B },
  ]);
  const s = new THREE.SphereGeometry(0.4, 8, 6), strobe = new THREE.Mesh(s, GLOW(0xffffff));
  for (const [c, z] of [[0xff3030, -17], [0x30ff60, 17]]) { const o = new THREE.Mesh(s, GLOW(c)); o.position.set(-1, -0.7, z); g.add(o); }
  strobe.position.set(-21.6, 1.3, 0); g.add(strobe);
  return { g, strobe };
}
function heliModel() {
  const body = MAT(0x23314a), white = MAT(0xe8e8e0), glass = MAT(0x26323c, { roughness: 0.08, metalness: 0.7 }), dark = MAT(0x17191b);
  const parts = [
    { geo: new THREE.SphereGeometry(1.25, 16, 12).scale(1.9, 1, 1).translate(0.3, 0, 0), mat: body },
    { geo: new THREE.SphereGeometry(1.0, 14, 10).scale(1.15, 0.85, 1.05).translate(1.75, 0.15, 0), mat: glass },
    { geo: cylX(0.16, 0.36, 5.6, -3.6, 0.35, 0, 10), mat: body }, { geo: box(1.1, 1.3, 0.12, -6.2, 0.95, 0), mat: body },
    { geo: box(2.4, 0.22, 2.56, 0.2, -0.1, 0), mat: white }, { geo: box(0.4, 0.45, 0.4, 0.2, 1.3, 0), mat: dark },
  ];
  for (const z of [-0.85, 0.85]) { parts.push({ geo: box(3.4, 0.08, 0.09, 0.3, -1.45, z), mat: dark }); for (const x of [-0.6, 1.2]) parts.push({ geo: box(0.06, 0.55, 0.06, x, -1.18, z * 0.92), mat: dark }); }
  // tout dans la matière commune du jeu : un dessin pour la carlingue, un par rotor
  const g = new THREE.Group(), solid = [], one = list => { const geos = list.map(({ geo, mat }) => { const x = geo.index ? geo.toNonIndexed() : geo; packSurface(x, mat); return x; }), m = new THREE.Mesh(mergeGeometries(geos, false), surfaceMat); m.castShadow = true; solid.push(m); return m; };
  const rotor = new THREE.Group(), tail = new THREE.Group(); rotor.position.set(0.2, 1.58, 0); tail.position.set(-6.3, 1.0, 0.16);
  rotor.add(one([{ geo: box(11, 0.05, 0.3, 0, 0, 0), mat: dark }, { geo: box(0.3, 0.05, 11, 0, 0, 0), mat: dark }])); tail.add(one([{ geo: box(0.06, 1.6, 0.16, 0, 0, 0), mat: dark }]));
  const blur = new THREE.Mesh(new THREE.CircleGeometry(5.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x15181b, transparent: true, opacity: 0.13, depthWrite: false })); rotor.add(blur);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), GLOW(0xff3030)); beacon.position.set(-0.2, -1.0, 0); g.add(one(parts), rotor, tail, beacon);
  return { g, rotor, tail, beacon, blur, solid, dispose() { g.removeFromParent(); g.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== surfaceMat) o.material.dispose(); }); } };
}
function birdFlock(r, n, color, size) {
  const v = new Float32Array([0.16, 0, 0, -0.12, 0, 0, -0.04, 0.14, 0.62, 0.16, 0, 0, -0.04, 0.14, -0.62, -0.12, 0, 0].map(x => x * size));
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(v, 3)); geo.computeVertexNormals();
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), n); im.frustumCulled = false;
  const birds = Array.from({ length: n }, (_, i) => { const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2); return { back: Math.abs(k) * 1.7 + r() * 0.8, side: k * 1.5 + (r() - 0.5) * 0.8, up: (r() - 0.5) * 2, ph: r() * 6, f: 6 + r() * 3, glide: r() * 4 }; });
  return { im, birds };
}

// ---------------------------------------------------------------- événements
const EVENTS = {
  /** Avion de ligne : passe à 26 m au-dessus de la carte puis grimpe (aéroport, au décollage). */
  plane(ctx, r) {
    const P = planeModel(), half = ctx.map.half, climb = Math.tan(THREE.MathUtils.degToRad(9));
    const C = crossing(r, half, t => 0, 72, 380, 420), y0 = 26;
    const alt = s => y0 + Math.max(0, s + 60) * climb, pathAt = (t, out) => { C.at(t, out); out.y = alt(-380 + 72 * t); return out; };
    ctx.scene.add(P.g); const near = closest(pathAt, C.dur, ctx.listener());
    P.g.position.copy(pathAt(0, new THREE.Vector3())); ctx.sound("jetFly", P.g.position, { peak: near.tc, dur: C.dur, ref: 130 }); // le son suit l'avion
    let t = 0; const p = new THREE.Vector3();
    return { update(dt) { t += dt; pathAt(t, p); const s = -380 + 72 * t, pitch = THREE.MathUtils.degToRad(s + 60 > 0 ? 9 : 3);
      P.g.position.copy(p); P.g.rotation.set(Math.sin(t * 0.7) * 0.03, -C.a, pitch, "YZX"); P.strobe.visible = t % 1.1 < 0.08; return t < C.dur; },
      dispose() { freeGroup(P.g); } };
  },
  /** Hélicoptère : traverse la carte à 34 m, nez baissé. Touché, il fume ; abattu, il part en vrille et s'écrase au loin.
   *  Tout se calcule à partir de l'horloge de l'événement (shared/heli.js) : même image chez tous au même moment. */
  heli(ctx, _r, seed, m0 = {}) {
    const H = heliModel(), F = HELI.flight(seed, ctx.map.half), N = new Nuke(ctx.scene), far = farMaterial(surfaceMat), P = {}, p = new THREE.Vector3();
    let t0 = performance.now() - (m0.t || 0) * 1000, hp = m0.h ?? 1, D = null, boom = false, puffT = 0, spin = 26, snd = null, tail = null;
    const clock = () => (performance.now() - t0) / 1000, place = t => { HELI.poseAt(F, D, t, P); H.g.position.set(P.x, P.y, P.z); H.g.rotation.set(P.roll, P.yaw, P.pitch, "YZX"); };
    ctx.scene.add(H.g); place(clock());
    // shaders de la chute et du champignon compilés dès son arrivée, pendant qu'il approche : pas d'image figée ensuite
    const warm = new THREE.Group(); warm.add(new THREE.Mesh(H.solid[0].geometry, far)); warm.children[0].castShadow = false; ctx.compile?.(warm); ctx.compile?.(N.group);
    const now0 = clock();
    if (m0.d == null && now0 < F.dur - 1) snd = ctx.sound("heliFly", H.g.position, { dur: F.dur - now0, ref: 80 }); // le son suit l'appareil
    const fall = at => { if (D) return; D = HELI.fallOf(F, at); hp = 0; for (const o of H.solid) o.material = far; H.blur.visible = false; snd?.stop(0.25); snd = null; tail = H.tail;
      const left = D.t + D.dur - clock(); place(clock()); if (left > 0.6) snd = ctx.sound("heliFall", H.g.position, { dur: left, ref: 170 }); };
    if (m0.d != null) fall(m0.d);
    const explode = T => { boom = true; H.g.visible = false; snd?.stop(0.08); const at = new THREE.Vector3(D.x, 0, D.z), d = at.distanceTo(ctx.listener()); N.explode(at);
      if (T < 1) snd = ctx.sound("nuke", at, { delay: Math.min(1.5, d / 340), ref: 380 }); return at; };
    let hitWave = false;
    return { seed,
      /** Message « heli » du serveur : balle encaissée (h : solidité restante), ou état complet à l'arrivée. */
      msg(m) {
        if (m.t != null) t0 = performance.now() - m.t * 1000;
        if (m.h != null) hp = m.h;
        if (m.p) { H.g.updateMatrixWorld(); const at = H.g.localToWorld(new THREE.Vector3(...m.p)); ctx.hit?.(at, m); }
        if (m.d != null && !D) { if (m.t == null) t0 = performance.now() - m.d * 1000; fall(m.d); if (m.n) ctx.downed?.(m.n); }
      },
      update(dt) { const t = clock();
        if (!D) { if (t >= F.dur) return false; }
        const T = D ? t - D.t - D.dur : -1;
        if (T >= HELI.NUKE_TIME) return false;
        if (!boom) { place(t);
          if (D) spin += (7 - spin) * Math.min(1, dt * 0.5);
          H.rotor.rotation.y += dt * spin; H.beacon.visible = t % (D ? 0.3 : 1) < 0.12;
          H.tail.rotation.z += dt * 40; if (tail && t > D.t + 0.25) { tail.visible = false; tail = null; } // rotor de queue arraché
          puffT -= dt; const bad = D ? 1 : Math.max(0, (0.8 - hp) / 0.8);
          if (bad > 0 && puffT <= 0) { puffT = D ? 0.075 : 0.13 - 0.05 * bad; H.g.updateMatrixWorld(); H.g.localToWorld(p.set(D ? -4.6 : -0.6, 1.1, 0));
            N.puff(t, p, D ? 1.9 + Math.random() * 1.3 : 0.6 + 0.62 * bad, D ? 3 : 1.4 + 1.6 * bad); }
          if (T >= 0) explode(T);
        }
        N.update(t, T, ctx.listener());
        if (boom) { ctx.flash?.(2.6 * Math.exp(-T / 0.2) + 0.3 * Math.exp(-T / 1.4)); // éclair : exposition de l'image, aucune lumière ajoutée
          const w = T - Math.min(1.5, N.at.distanceTo(ctx.listener()) / 340); if (w > 0 && w < 3) { ctx.shake?.(hitWave ? 0.42 * (1 - w / 3) : 0.95); hitWave = true; } } // le souffle arrive avec le son
        return true; },
      dispose() { snd?.stop(); H.dispose(); N.dispose(); far.dispose(); ctx.flash?.(0); } };
  },
  /** Vol d'oiseaux (ou de mouettes) en V, battements d'ailes et vol plané. */
  birds(ctx, r, gulls = false) {
    const F = birdFlock(r, gulls ? 14 : 22, gulls ? 0xf2f2ee : 0x1c1c1e, gulls ? 1.6 : 1), C = crossing(r, ctx.map.half, () => 0, gulls ? 9 : 12, 160, 160), alt = 20 + r() * 8;
    ctx.scene.add(F.im); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3(), tmp = new THREE.Vector3(), side = new THREE.Vector3(-C.dir.z, 0, C.dir.x);
    const near = closest((t, out) => C.at(t, out).setY(alt), C.dur, ctx.listener());
    if (near.dc < 90) C.at(0, p).setY(alt), ctx.sound(gulls ? "gulls" : "birds", p, { vol: 0.75, ref: 60, len: 6 }); // p : tête du vol
    let t = 0;
    return { update(dt) { t += dt; C.at(t, p);
      F.birds.forEach((b, i) => { const flap = (t + b.glide) % 5 < 3.6 ? Math.sin(t * b.f + b.ph) : 0.35;
        e.set(0, -C.a, Math.sin(t * 0.9 + b.ph) * 0.08, "YZX"); q.setFromEuler(e); sc.set(1, flap, 1);
        m4.compose(tmp.copy(p).addScaledVector(C.dir, -b.back).addScaledVector(side, b.side).setY(alt + b.up + Math.sin(t * 0.6 + b.ph) * 0.4), q, sc); F.im.setMatrixAt(i, m4); });
      F.im.instanceMatrix.needsUpdate = true; return t < C.dur; },
      dispose() { F.im.removeFromParent(); F.im.geometry.dispose(); F.im.material.dispose(); F.im.dispose(); } };
  },
  gulls(ctx, r) { return EVENTS.birds(ctx, r, true); },
  /** Pluie de météores (Lune) : traînées dans le ciel, trois impacts au loin (éclair, nuage de poussière). */
  meteors(ctx, r) {
    const half = ctx.map.half, g = new THREE.Group(); ctx.scene.add(g);
    const head = GLOW(0xfff0d6), geo = new THREE.CylinderGeometry(0.42, 0.01, 34, 6).translate(0, -17, 0); // tête en haut, traînée derrière
    const flashT = spriteTex([[0, "rgba(255,250,230,1)"], [0.4, "rgba(255,220,150,0.6)"], [1, "rgba(255,200,120,0)"]]), dustT = spriteTex([[0, "rgba(170,170,176,0.85)"], [0.6, "rgba(150,150,156,0.35)"], [1, "rgba(140,140,146,0)"]]);
    const list = [], impacts = [];
    for (let i = 0; i < 46; i++) { // traînées : très haut dans le ciel, presque à l'horizontale (elles se consument avant de descendre)
      const a = r() * Math.PI * 2, d = 40 + r() * 160, va = r() * Math.PI * 2, sp = 110 + r() * 70;
      list.push({ t0: r() * 11, life: 0.9 + r() * 0.9, p: new THREE.Vector3(Math.cos(a) * d, 165 + r() * 70, Math.sin(a) * d), v: new THREE.Vector3(Math.cos(va) * sp, -18 - r() * 22, Math.sin(va) * sp), m: null });
    }
    for (const t0 of [2.5, 6, 9.2]) { // impacts au sol, hors de la carte
      const a = r() * Math.PI * 2, d = half + 50 + r() * 110, at = new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), v = new THREE.Vector3((r() - 0.5) * 60, -140, (r() - 0.5) * 60);
      list.push({ t0, life: 1.2, p: at.clone().addScaledVector(v, -1.2), v, m: null }); impacts.push({ t: t0 + 1.2, at, done: false, flash: null, dust: [] });
    }
    let t = 0; const up = new THREE.Vector3(0, 1, 0), dirv = new THREE.Vector3();
    return { update(dt) { t += dt;
      for (const M of list) { const k = (t - M.t0) / M.life;
        if (k < 0) continue; if (k > 1) { if (M.m) { M.m.visible = false; } continue; }
        if (!M.m) { M.m = new THREE.Mesh(geo, head.clone()); M.m.frustumCulled = false; g.add(M.m); M.m.position.copy(M.p); M.m.quaternion.setFromUnitVectors(up, dirv.copy(M.v).normalize().negate()); if (M.p.distanceTo(ctx.listener()) < 260) ctx.sound("meteor", M.m.position, { vol: 0.5, ref: 200, len: 2 }); }
        M.m.position.copy(M.p).addScaledVector(M.v, k * M.life); M.m.material.opacity = Math.min(1, k * 6, (1 - k) * 4); }
      for (const I of impacts) { if (t < I.t) continue; const k = t - I.t;
        if (!I.done) { I.done = true; I.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); I.flash.position.copy(I.at).setY(4); g.add(I.flash);
          for (let j = 0; j < 7; j++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustT, transparent: true, depthWrite: false })); s.position.copy(I.at).add(new THREE.Vector3((r() - 0.5) * 10, 2 + r() * 4, (r() - 0.5) * 10)); g.add(s); I.dust.push({ s, v: new THREE.Vector3((r() - 0.5) * 8, 3 + r() * 6, (r() - 0.5) * 8) }); }
          const d = I.at.distanceTo(ctx.listener()); ctx.sound("meteorHit", I.at, { vol: 0.95, ref: 150, len: 2, delay: Math.min(1.5, d / 340) }); }
        I.flash.scale.setScalar(30 + k * 40); I.flash.material.opacity = Math.max(0, 1 - k * 2.5);
        for (const D of I.dust) { D.s.position.addScaledVector(D.v, dt); D.v.y -= dt * 1.2; D.s.scale.setScalar(8 + k * 9); D.s.material.opacity = Math.max(0, 0.75 * (1 - k / 4.5)); } }
      return t < 15; },
      dispose() { freeGroup(g); geo.dispose(); head.dispose(); flashT.dispose(); dustT.dispose(); } };
  },
  /** Tunnel (train) : il arrive de l'avant, avale le convoi puis le relâche ; dedans, nuit noire et lampes qui défilent.
   *  Les voitures restent éclairées (leurs plafonniers) : seuls les côtés, le toit et le dessous plongent dans le noir. */
  tunnel(ctx) {
    const v = ctx.map.theme?.scroll?.speed || 26, L = 180, X0 = 62 + L / 2 + 40, dur = (2 * X0) / v;
    const tex = (() => { const c = document.createElement("canvas"); c.width = 128; c.height = 128; const g = c.getContext("2d"); g.fillStyle = "#5d5c58"; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},0,0.05)`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
      g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); g.fillStyle = "rgba(20,18,16,0.35)"; g.fillRect(0, 96, 128, 32);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(L / 6, 2); return t; })();
    const wall = new THREE.MeshLambertMaterial({ map: tex }), stone = MAT(0x77736c, { roughness: 0.9, metalness: 0 }), lamp = GLOW(0xffb35a);
    const parts = [{ geo: box(L, 10.5, 1, 0, 4.75, -9), mat: wall }, { geo: box(L, 10.5, 1, 0, 4.75, 9), mat: wall }, { geo: box(L, 1.2, 19, 0, 10.6, 0), mat: wall }];
    for (const e of [-1, 1]) { parts.push({ geo: box(2.4, 12.5, 3, e * L / 2, 5.75, -10), mat: stone }, { geo: box(2.4, 12.5, 3, e * L / 2, 5.75, 10), mat: stone }, { geo: box(2.4, 2.4, 23, e * L / 2, 11.2, 0), mat: stone }); }
    for (let x = -L / 2 + 6; x < L / 2; x += 12) for (const z of [-8.45, 8.45]) parts.push({ geo: box(0.7, 0.22, 0.12, x, 6.4, z), mat: lamp });
    const g = assemble(parts, false); g.position.x = X0; ctx.scene.add(g);
    // sifflet en tête du convoi ; grondement au point du tunnel le plus proche : il arrive de l'avant, enveloppe, puis s'éloigne derrière
    const ear = new THREE.Vector3(), nearT = () => { const e = ctx.listener(); return ear.set(Math.max(g.position.x - L / 2, Math.min(g.position.x + L / 2, e.x)), e.y + 3, e.z); };
    ctx.sound("whistle", new THREE.Vector3(62, 4, 0), { vol: 0.8, ref: 80, len: 2 }); ctx.sound("tunnel", nearT, { vol: 0.8, t0: 0, t1: dur - 1.6, ref: 18, len: dur });
    let t = 0;
    return { update(dt) { t += dt; const gx = X0 - v * t, x0 = gx - L / 2, x1 = gx + L / 2; g.position.x = gx;
      const k = 0.9, e = 1.5; // côtés, dessus et dessous du convoi (dans le tunnel)
      setExtraDark([{ b: [x0, -12, -40, x1, 40, -1.65], k, e }, { b: [x0, -12, 1.65, x1, 40, 40], k, e }, { b: [x0, 4.4, -1.65, x1, 40, 1.65], k, e }, { b: [x0, -12, -1.65, x1, 0.95, 1.65], k, e }]);
      return t < dur; },
      dispose() { setExtraDark([]); freeGroup(g); tex.dispose(); } };
  },
  /** Centrale : exercice d'alerte — sirène et gyrophares orange sur les toits les plus hauts. */
  alarm(ctx) {
    const roofs = (ctx.map.boxes || []).filter(b => (b.max[0] - b.min[0]) * (b.max[2] - b.min[2]) > 30 && b.max[1] - b.min[1] < 1.5 && b.max[1] > 4).sort((a, b) => b.max[1] - a.max[1]);
    const spots = []; for (const b of roofs) { const c = new THREE.Vector3((b.min[0] + b.max[0]) / 2, b.max[1], (b.min[2] + b.max[2]) / 2); if (spots.every(s => s.distanceTo(c) > 15)) spots.push(c); if (spots.length >= 3) break; }
    const g = new THREE.Group(), base = MAT(0x2a2c2e), beam = GLOW(0xff8a1a, 0.5), bulb = GLOW(0xffa040), heads = [];
    const coneG = new THREE.ConeGeometry(1.7, 9, 16, 1, true).rotateZ(Math.PI / 2).translate(-4.5, 0, 0);
    for (const s of spots) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.2, 8), base); b.position.copy(s).setY(s.y + 1.1); g.add(b); // mât : au-dessus des acrotères
      const h = new THREE.Group(); h.position.copy(s).setY(s.y + 2.35); const bl = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), bulb); h.add(bl);
      for (const ry of [0, Math.PI]) { const c = new THREE.Mesh(coneG, beam); c.rotation.y = ry; h.add(c); } g.add(h); heads.push(h); }
    ctx.scene.add(g); const near = () => spots.reduce((a, b) => b.distanceTo(ctx.listener()) < a.distanceTo(ctx.listener()) ? b : a); ctx.sound("siren", spots.length ? near : null, { vol: spots.length ? 0.7 : 0.5, ref: 110 }); ctx.notice("⚠ Exercice d'alerte à la centrale : pas de panique", "#ffb04a");
    let t = 0;
    return { update(dt) { t += dt; for (const h of heads) h.rotation.y += dt * 4.2; return t < 13; }, dispose() { freeGroup(g); coneG.dispose(); } };
  },
  /** Plateforme : la torchère s'emballe (flamme trois fois plus haute), le grondement couvre tout un instant. */
  flare(ctx) {
    const F = ctx.map.theme?.flares?.[0]; if (!F) return null;
    const at = new THREE.Vector3(F[0], F[1], F[2]);
    ctx.sound("flareRoar", at, { ref: 100, len: 9 }); ctx.sound("rigHorn", at, { vol: 0.5, ref: 100, delay: 0.6, len: 3 });
    let t = 0;
    return { update(dt) { t += dt; const k = t < 1.2 ? t / 1.2 : t < 6 ? 1 : Math.max(0, 1 - (t - 6) / 2); ctx.world.hooks?.flareBoost?.(1 + 1.8 * k); return t < 8.2; },
      dispose() { ctx.world.hooks?.flareBoost?.(1); } };
  },
  /** Cargo du port : coup de corne de brume, panache de vapeur, puis des mouettes. */
  horn(ctx, r) {
    const top = (ctx.map.boxes || []).filter(b => b.min[2] > 30 && b.max[1] > 6).sort((a, b) => b.max[1] - a.max[1])[0];
    const at = top ? new THREE.Vector3((top.min[0] + top.max[0]) / 2, top.max[1] + 0.5, (top.min[2] + top.max[2]) / 2) : new THREE.Vector3(20, 12, 43);
    ctx.sound("horn", at, { ref: 140, len: 4 });
    const steamT = spriteTex([[0, "rgba(245,245,245,0.9)"], [0.6, "rgba(235,235,235,0.35)"], [1, "rgba(230,230,230,0)"]]), g = new THREE.Group(), puffs = [];
    for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamT, transparent: true, depthWrite: false, opacity: 0 })); s.position.copy(at); g.add(s); puffs.push({ s, t0: i * 0.25, dx: (r() - 0.5) * 2 }); }
    ctx.scene.add(g); let t = 0, gulls = null;
    return { update(dt) { t += dt;
      for (const P of puffs) { const k = (t - P.t0) / 3.2; if (k < 0 || k > 1) { P.s.visible = false; continue; } P.s.visible = true; P.s.position.set(at.x + P.dx + k * 3, at.y + k * 7, at.z); P.s.scale.setScalar(1.5 + k * 5); P.s.material.opacity = 0.8 * (1 - k); }
      if (!gulls && t > 2.5) gulls = EVENTS.birds(ctx, r, true);
      const alive = gulls ? gulls.update(dt) : true; return t < 4 || alive; },
      dispose() { freeGroup(g); steamT.dispose(); gulls?.dispose(); } };
  },
  /** Centre commercial : annonce au micro (carillon + message). */
  pa(ctx, r) {
    const MSG = ["Le propriétaire d'une trottinette rouge est attendu à l'accueil.", "Le centre commercial fermera ses portes dans quinze minutes.", "Promotion au rayon high-tech : moins 50 % sur les grille-pains connectés.",
      "Un petit garçon prénommé Kévin attend ses parents près de la fontaine.", "Rappel : il est interdit de courir avec des fusées dans les allées.", "Le stand de crêpes vous offre la deuxième crêpe… à moitié prix."];
    ctx.sound("chime", null, { vol: 0.5 }); let t = 0, said = false;
    return { update(dt) { t += dt; if (!said && t > 0.9) { said = true; ctx.notice("📢 " + MSG[Math.floor(r() * MSG.length)], "#9fd0ff"); } return t < 3; }, dispose() {} };
  },
};

/** Événements de la carte en cours : start(kind, seed, état) au signal du serveur, update(dt) à chaque image. */
export class MapEvents {
  constructor(ctx) { this.ctx = ctx; this.live = []; }
  /** m : message complet du serveur (hélicoptère déjà en route pour qui arrive en cours de partie). */
  start(kind, seed, m) {
    const make = EVENTS[kind]; if (!make) return;
    const same = kind === "heli" && this.live.find(e => e.seed === seed); if (same) { same.msg(m || {}); return; } // recalage à l'arrivée
    // chaque événement garde ses sons : interrompu (partie quittée, réglage coupé), il les emporte avec lui
    const snds = [], ctx = Object.assign(Object.create(this.ctx), { sound: (...a) => { const h = this.ctx.sound(...a); if (h) snds.push(h); return h; } });
    try { const ev = make(ctx, seeded((seed >>> 0) || 1), seed, m); if (ev) { ev.snds = snds; this.live.push(ev); } } catch (e) { console.warn("événement de carte", kind, e); for (const h of snds) h.stop(); }
  }
  /** Nouvelles de l'hélicoptère : touché, abattu. */
  heli(m) { this.live.find(e => e.seed === m.s && e.msg)?.msg(m); }
  update(dt) {
    if (settings.mapEvents === false && this.live.length) return this.dispose();
    for (let i = this.live.length - 1; i >= 0; i--) { const ev = this.live[i]; if (!ev.update(dt)) { ev.dispose(); this.live.splice(i, 1); } }
  }
  dispose() { for (const ev of this.live) { for (const h of ev.snds) h.stop(0.15); ev.dispose(); } this.live = []; }
}
