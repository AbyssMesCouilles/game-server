import * as THREE from "three";
import { DROP } from "./specialTracks.js";
import { anneau, nappe, socle, zone } from "./auSol.js";
import { suitSol } from "./solVisible.js";

const { sin, cos, PI, max, min, abs, exp } = Math, TAU = 2 * PI;
const clamp = x => min(1, max(0, x));
const ease = x => (x = clamp(x), x * x * (3 - 2 * x));
const fract = x => x - Math.floor(x);
const seed = i => fract(sin(i * 172.3 + 13.04) * 705.83);
const beat = a => (.5 + .5 * cos(a)) ** 4;
const pulse = (t, start, width) => max(0, 1 - abs(t - start) / width);
const bounce = t => t < DROP ? 0 : sin(min(PI, (t - DROP) * 8.6));

// Les emotes restent dans le repère du modèle. Ni déplacement réseau ni modification des collisions.
export const stagePose = {
  watchawatcha(t, V, w, bass, hit = 0, ch = null) {
    const live = t >= DROP, a = (t - DROP) * TAU * 115 / 60;
    const groove = live ? 1 : .38, nod = live ? .5 * beat(a) + .5 * bass : beat(a), wave = sin(a * .5);
    const kick = bounce(t), pump = live ? .7 * nod + .3 * wave : .25 * wave;
    // après le drop : vrai headbang sur chaque coup de basse (tête qui plonge, buste qui suit), et entre deux coups la
    // tête repart en arrière, menton levé — « ce son est incroyable »
    const hype = live ? ease((t - DROP - .3) / .7) : 0, bang = hype * min(1, hit * 1.7);
    return {
      bob: (.205 + .015 * nod + kick * .24 + .025 * bang + (ch?.emoteFx?.leve || 0)) * w, thrust: (.095 - .16 * kick) * w,
      pitch: (.06 - .29 * kick + .05 * bang) * w, roll: .055 * wave * groove, sway: .10 * wave,
      spine: [.12 + .19 * nod * groove * (1 - .5 * hype) - .40 * kick + .26 * bang, -.16 * wave],
      head: [-.24 * nod * (1 - hype) + .24 * kick - .7 * bang + .16 * hype, (.24 - .12 * hype) * sin(a * .25)],
      arms: {
        R: [V(-.52, -.5 + pump + .6 * kick, .73), V(.26 + .22 * wave, .24 + pump + .5 * kick, .7)],
        L: [V(.44, -.80 + .54 * kick, .59), V(-.55, -.28 + .6 * kick, .76)],
      },
      legs: { R: [V(-.66, .46, .74), V(.8, -.5, -.24)], L: [V(.33, -.09, .94), V(.06, -1, .08 + .18 * wave + .4 * kick)] }
    };
  },
  ohreally(t, V, w) {
    // Deux pas glissés, deux poussées des paumes puis moulinets alternés sur huit temps.
    const n = (t - .05) * 103 / 60, a = n * TAU, side = sin(a / 2), k = beat(a), rise = sin(a - .65);
    const roll = ease((n % 8) - 3) * ease(8 - n % 8), slide = sin(a * .25);
    const arm = sign => {
      const sync = roll * sign, push = .47 + .43 * cos(a + sync * PI / 2), sweep = .35 * slide + .27 * sync * cos(a);
      return [V(.48 * sign + sweep, -.87 + .86 * push, .64 + push),
        V(-.24 * sign + sweep, .7 - .85 * push + .5 * sync * sin(a), .85)];
    };
    return { arms: { R: arm(-1), L: arm(1) }, drop: (.118 + .072 * k) * w,
      feet: { R: [-.22 - .11 * max(0, -side), .095 + .09 * max(0, side), .15 * slide],
        L: [.22 + .11 * max(0, side), .095 + .09 * max(0, -side), -.15 * slide] },
      spine: [.07 + .15 * rise, .28 * side], sway: -.18 * slide, roll: .09 * side,
      head: [.14 * rise, -.25 * side], thrust: -.04 * k };
  },
  pinkdiamond(t, V, w) {
    const raise = ease(t / 1.2), gaze = ease((t - .56) / .9);
    return { arms: { R: [V(-.75, -.75 + .93 * raise, .54), V(-.80, .06 + .31 * raise, .53)],
        L: [V(.7, -.78, .08), V(-.72, -.35, .28)] },
      legs: { R: [V(-.2, -1, .08), V(0, -1, .06)], L: [V(.26, -.97, -.05), V(0, -1, -.04)] },
      head: [.06 + .20 * gaze, -.47 * gaze], sway: .21 * w, spine: [-.12, -.1], roll: -.045 * w };
  },
  coconus(t, V, w) {
    const a = t * TAU * 102 / 60, sway = sin(a / 2), lift = beat(a * .5 - .4);
    return { arms: { R: [V(-.79, .08, .48), V(.67, .88, -.24)],
        L: [V(.56 + .25 * sway, -.68 + .48 * lift, .56), V(.28 + .38 * sway, .52 + .31 * lift, .81)] },
      feet: { R: [-.19, .09 + .06 * max(0, sway), .07], L: [.19, .09 + .06 * max(0, -sway), -.08] },
      drop: (.07 + .055 * beat(a)) * w, head: [-.11 + .07 * cos(a), .16 * sway],
      roll: .12 * sway, sway: .26 * sway * w, spine: [-.04, .14 * sway] };
  },
  "92i"(t, V, w) {
    const a = t * TAU * 95 / 60, walk = sin(a * .5), pose = ease((t - 2.7) / .7) * ease((6.6 - t) / .6);
    const lift = .93 * pose + .09 * beat(a), step = walk * (1 - pose);
    return { arms: { R: [V(-.39, -.88 + lift * .84, .44), V(.2 + .56 * lift, .51 + .44 * lift, .86 - .92 * lift)],
        L: [V(.45 + .23 * pose, -.95, -.26 * step), V(-.33 - .53 * pose, -.88 + pose * .72, .32)] },
      feet: { R: [-.125 - .08 * pose, .095 + .10 * max(0, step), .22 * cos(a / 2) * (1 - pose)],
        L: [.125 + .08 * pose, .095 + .10 * max(0, -step), -.22 * cos(a / 2) * (1 - pose)] },
      drop: (.08 - .03 * beat(a)) * w, roll: .04 * walk, sway: -.21 * step + .32 * pose,
      spine: [-.13, .12 * walk], head: [.13 - .09 * lift, -.31 * walk] };
  },
};

// Les particules d'un même effet sont dessinées en un lot, sans allocation par image.
function batch(parent, geo, mat, count) {
  const m = new THREE.InstancedMesh(geo, mat, count);
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.count = 0; parent.add(m);
  return m;
}
const marker = new THREE.Object3D();
function put(m, i, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  marker.position.set(x, y, z); marker.rotation.set(rx, ry, rz); marker.scale.set(sx, sy, sz);
  marker.updateMatrix(); m.setMatrixAt(i, marker.matrix);
}
function flush(m, count) { m.count = count; m.instanceMatrix.needsUpdate = true; }
function group(parent, x = 0, y = 0, z = 0) {
  const obj = new THREE.Group(); obj.position.set(x, y, z); parent.add(obj); return obj;
}
const paint = (color, opt) => new THREE.MeshStandardMaterial({ color, roughness: .54, ...opt });
const flat = (color, opt) => new THREE.MeshBasicMaterial({ color, ...opt });
const glow = (color, opacity = 1, map = null) => flat(color, { transparent: true, opacity, map, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
}
const box = (parent, mat, w, h, d, x, y, z) => mesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const rim = (parent, mat, r, tube, x, y, z) => mesh(parent, new THREE.TorusGeometry(r, tube, 6, 36), mat, x, y, z);
function clean(...objects) {
  const released = new Set();
  for (const obj of objects) {
    obj.removeFromParent();
    obj.traverse(m => {
      if (m.isInstancedMesh) m.dispose();
      for (const res of [m.geometry, m.material]) if (res && !released.has(res)) { res.dispose(); released.add(res); }
    });
  }
}

function speaker(c) {
  const g = group(c.root), cab = group(g, 0, .54, -.23);
  const vinyl = paint(0x12131d), iron = paint(0x38374b, { metalness: .55 }), trim = paint(0x898494, { metalness: .7 });
  const neon = flat(0x53e8ff), accent = flat(0xe254ff);
  box(cab, vinyl, 2.12, 1.05, .88, 0, 0, 0);
  box(cab, iron, 2.06, .98, .04, 0, 0, .45);
  for (const s of [-1, 1]) {
    box(cab, neon, 2.03, .014, .018, 0, .48 * s, .48);
    box(cab, trim, .036, 1.06, .9, s * 1.04, 0, 0);
  }
  const woofers = [];
  for (const x of [-.54, .54]) {
    const cone = group(cab, x, 0, .51);
    rim(cab, vinyl, .40, .056, x, 0, .49);
    rim(cab, neon, .42, .015, x, 0, .545);
    const bowl = new THREE.CylinderGeometry(.35, .145, .075, 36, 1, true);
    bowl.rotateX(PI / 2);
    mesh(cone, bowl, paint(0x161123, { side: THREE.DoubleSide }), 0, 0, .008);
    rim(cone, accent, .233, .009, 0, 0, .005);
    mesh(cone, new THREE.SphereGeometry(.15, 24, 12), vinyl).scale.z = .68;
    rim(cone, neon, .15, .013, 0, 0, .015);
    const wave = rim(cab, glow(0x8795ff), .405, .013, x, 0, .56);
    woofers.push({ cone, wave });
  }
  const bars = batch(cab, new THREE.BoxGeometry(.115, .023, .025), neon, 17);
  const sparks = batch(g, new THREE.OctahedronGeometry(1), glow(0xffffff), 108);
  for (let i = 0; i < 108; i++) sparks.setColorAt(i, new THREE.Color([0xff56a3, 0x7eeaff, 0xffc25f][i % 3]));
  // l'enceinte se pose sur le sol qu'on voit ; celui qui est assis dessus monte avec elle (leve)
  const fx = { leve: 0 }, sol = suitSol(c, () => { g.position.y = fx.leve = socle(c, 0, -.23, 1.06, .45); });
  let last = -1;
  return Object.assign(fx, {
    update(t) {
      sol(t); const d = t - DROP, live = d >= 0, kick = live ? exp(-5 * d) : 0, a = d * TAU * 115 / 60;
      const level = max(beat(a) * .57, c.overlay.level || 0, kick), hit = live ? c.overlay.hit || 0 : 0;
      const amp = live ? .03 + .081 * level : .003 + .012 * level;
      cab.position.y = .54 + amp * .12 * sin(47 * t);
      cab.rotation.z = live ? amp * .095 * cos(t * 62) : 0;
      // RVB : après le drop, un arc-en-ciel complet toutes les ~0,35 s et un éclat à chaque coup de basse
      const hue = live ? fract(.88 + d * 2.8) : .54;
      neon.color.setHSL(hue, .98, min(.8, .49 + .19 * level + .2 * hit));
      accent.color.setHSL(live ? fract(hue + .5) : .83, 1, min(.85, .62 + .15 * hit));
      for (const { cone, wave } of woofers) {
        if (live) wave.material.color.setHSL(fract(hue + .25), 1, .62);
        cone.position.z = .51 + amp * (.55 + .5 * cos(t * 72));
        const phase = fract(a / TAU);
        wave.visible = live; wave.scale.setScalar(1 + .68 * phase);
        wave.position.z = .61 + .5 * phase; wave.material.opacity = .6 * (1 - phase);
      }
      if (t - last < 1 / 60 && (last >= DROP) === live) return;
      last = t;
      const n = 3 + Math.round(level * (live ? 14 : 5));
      for (let i = 0; i < n; i++) put(bars, i, 0, -.31 + i * .039, .49, 1);
      flush(bars, n);
      if (!live) return;
      for (let i = 0; i < 108; i++) {
        const side = i % 2 ? 1 : -1, r = seed(i), angle = i * 2.4, life = .55 + .8 * r;
        const f = fract(d / life);
        const speed = .9 + r + kick, size = (.012 + .024 * r) * (1 - f);
        put(sparks, i, side * .54 + cos(angle) * (.28 + f * speed), .54 + sin(angle) * .29 + f * (speed * 3 - 2.6 * f),
          .41 + f * (.35 + .75 * seed(i + 3)), size, 2.1 * size, size, f * 5, angle, angle + f);
      }
      flush(sparks, 108);
    },
    dispose() { clean(g); },
  });
}

function diamond(c, { holdInHand, fxGlowTex }) {
  const g = group(c.root), hand = group(g), gem = group(hand, 0, .18);
  // Taillage brillant, deux triangles par facette de couronne et un pavillon pointu.
  const vertices = [], colors = [], shade = new THREE.Color();
  const point = (i, r, y) => [r * cos(i * TAU / 10), y, r * sin(i * TAU / 10)];
  function face(a, b, d, color) {
    vertices.push(...a, ...b, ...d); shade.set(color);
    for (let i = 0; i < 3; i++) colors.push(shade.r, shade.g, shade.b);
  }
  for (let i = 0; i < 10; i++) {
    const a = point(i, .178, .018), b = point(i + 1, .178, .018);
    const p = point(i - .5, .10, .103), q = point(i + .5, .10, .103);
    face(a, b, [0,-.18,0], [0xfa1682,0xbc0e73,0xff54b6][i % 3]);
    face(a, q, b, i % 2 ? 0xff83d4 : 0xffc2ea);
    face(p, q, a, i % 2 ? 0xff34a1 : 0xff52bc);
    face(p, q, [0,.103,0], 0xffdef6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  mesh(gem, geo, flat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  const light = mesh(gem, new THREE.PlaneGeometry(.83, .83), glow(0xff2998, .82, fxGlowTex()));
  const glint = group(gem, -.09, .095, .11);
  const white = flat(0xfff9ff);
  box(glint, white, .014, .19, .014); box(glint, white, .13, .014, .014);
  const beam = mesh(g, new THREE.CylinderGeometry(.33, .76, 13, 32, 1, true), glow(0xff278f, .15), 0, 6.5, 0);
  const aura = mesh(g, new THREE.CircleGeometry(1.3, 36), glow(0xff168e, .88, fxGlowTex()), 0, .026, 0);
  aura.rotation.x = -PI / 2;
  const band = rim(g, glow(0xff88ca, .84), .69, .012, 0, .033, 0); band.rotation.x = PI / 2;
  const dust = batch(g, new THREE.OctahedronGeometry(1), glow(0xff88ce), 58);
  const halo = nappe(aura, () => anneau(0, 1.3, 48, 10)), cercle = nappe(band, () => new THREE.TorusGeometry(.69, .012, 6, 96).rotateX(PI / 2));
  const sol = suitSol(c, () => { const Z = zone(c, -1.35, 1.35, -1.35, 1.35); halo.pose(Z); halo.suit(); cercle.pose(Z); });
  let last = -1;
  return {
    update(t) {
      sol(t); hand.visible = holdInHand(c, hand, "Right", .09); hand.quaternion.identity();
      gem.rotation.y = t * 1.47; light.rotation.y = -gem.rotation.y;
      glint.scale.setScalar(.25 + beat(t * 4) * .9);
      const k = ease(t / .65), a = cos(t * 3.1);
      beam.material.opacity = k * (.125 + .025 * a); band.scale.setScalar(.97 + .06 * a); cercle.suit(.97 + .06 * a);
      if (t - last < 1 / 60) return;
      last = t;
      for (let i = 0; i < 58; i++) {
        const angle = i * 2.4 + .49 * t, r = .43 + .35 * seed(i);
        const f = fract(seed(i+1) + t * (.19 + .23 * seed(i+7))), size = k * sin(PI * f) * (.008 + .014 * seed(i+9));
        put(dust, i, r * cos(angle), 3.8 * (1 - f), r * sin(angle), size, size * 2.25, size, 0, angle);
      }
      flush(dust, 58);
    },
    dispose() { halo.jette(); cercle.jette(); clean(g); },
  };
}

// Surface libre inclinable, ballottement amorti et gouttes balistiques quand le lait dépasse le bord.
function coconutMilk(root, cup) {
  const radius = .107, rimY = .054, N = 40;
  const milk = flat(0xfffae9, { side: THREE.DoubleSide });
  const surface = mesh(cup, new THREE.CircleGeometry(radius, 32), milk);
  const attr = surface.geometry.attributes.position, disk = attr.array.slice();
  attr.setUsage(THREE.DynamicDrawUsage);
  const drops = batch(root, new THREE.SphereGeometry(1, 6, 4), milk, N);
  const pool = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3() }));
  const up = new THREE.Vector3(), inv = new THREE.Quaternion(), source = new THREE.Vector3();
  const velocity = new THREE.Vector3(), prev = new THREE.Vector3(), delta = new THREE.Vector3();
  let sx = 0, sz = 0, vx = 0, vz = 0, level = .041, carry = 0, count = 0, last = -1;
  return t => {
    const dt = last < 0 ? 0 : min(.075, max(0, t - last));
    if (last >= 0 && dt < 1/100) return;
    last = t;
    up.set(0, 1, 0).applyQuaternion(inv.copy(cup.quaternion).invert());
    if (dt) {
      delta.subVectors(cup.position, prev).multiplyScalar(1 / dt).clampLength(0, 3);
      const ax = (delta.x - velocity.x) * 9, az = (delta.z - velocity.z) * 9;
      velocity.lerp(delta, 1 - exp(-dt * 9));
      const steps = Math.ceil(dt * 120), h = dt / steps;
      for (let i = 0; i < steps; i++) {
        vx += (-150 * (sx + up.x / up.y + ax * .023) - 10 * vx) * h;
        vz += (-150 * (sz + up.z / up.y + az * .023) - 10 * vz) * h;
        sx += vx * h; sz += vz * h;
      }
    }
    prev.copy(cup.position);
    const slope = Math.hypot(sx, sz), excess = level + radius * slope - rimY;
    if (excess > 0 && level > -.022) {
      const x = sx / slope, z = sz / slope;
      source.set(x * radius, rimY, z * radius).applyQuaternion(cup.quaternion).add(cup.position);
      carry += min(57, 580 * excess) * dt;
      while (carry >= 1 && count < N) {
        const drop = pool[count++];
        drop.p.copy(source);
        drop.v.set(.48 * x + .13 * sin(101*t), .19 + 3 * excess, .48 * z + .13 * cos(97*t))
          .applyQuaternion(cup.quaternion).addScaledVector(velocity, .68);
        level -= .00037; carry--;
      }
      carry = min(carry, 1);
    }
    for (let i = 0; i < attr.count; i++) {
      const x = disk[i*3], z = disk[i*3+1];
      attr.setXYZ(i, x, min(rimY, max(-.048, level + x * sx + z * sz)), z);
    }
    attr.needsUpdate = true;
    for (let i = 0; i < count; i++) {
      const drop = pool[i], { p, v } = drop;
      p.addScaledVector(v, dt); p.y -= .5 * 9.81 * dt * dt; v.y -= 9.81 * dt;
      if (p.y <= .012) {
        pool[i--] = pool[--count]; pool[count] = drop;
      } else put(drops, i, p.x, p.y, p.z, .012, .017 + .005 * abs(v.y), .012, Math.atan2(-v.z, -v.y), 0, Math.atan2(v.x, -v.y));
    }
    flush(drops, count);
  };
}

function beach(c, { holdInHand, onHead, sunglasses }) {
  const g = group(c.root), cup = group(g), hat = new THREE.Group(), shades = sunglasses();
  const hidden = (c.accessories ?? []).filter(a => a.userData.at === "head" && a.visible);
  for (const a of hidden) a.visible = false;
  const straw = paint(0xf4bf5c), weave = paint(0xca8037);
  mesh(hat, new THREE.CylinderGeometry(.295, .302, .022, 36), straw);
  mesh(hat, new THREE.CylinderGeometry(.132, .179, .137, 28), straw, 0, .069, 0);
  mesh(hat, new THREE.CylinderGeometry(.167, .18, .039, 28), paint(0xf04834), 0, .031, 0);
  for (const r of [.198, .24, .285]) rim(hat, weave, r, .003, 0, .012, 0).rotation.x = PI / 2;
  const brim = group(hat, -.247, -.026, .18);
  onHead(c, hat, .215, .012); onHead(c, shades, .128, .154);
  shades.scale.multiplyScalar(1.23);
  const shell = paint(0x854622, { flatShading: true });
  mesh(cup, new THREE.CylinderGeometry(.126, .120, .059, 16, 1, true), shell, 0, .024, 0);
  mesh(cup, new THREE.SphereGeometry(.12, 16, 7, 0, TAU, PI / 2, PI / 2), shell, 0, -.005, 0);
  rim(cup, paint(0xffe9b9), .115, .012, 0, .052, 0).rotation.x = PI / 2;
  mesh(cup, new THREE.CylinderGeometry(.107, .105, .118, 20, 1, true), paint(0xffebce, { side: THREE.BackSide }), 0, -.005, 0);
  const milk = coconutMilk(g, cup);
  return {
    brim,
    update(t) {
      if (!holdInHand(c, cup, "Left", .11)) return;
      const a = t * TAU * 102 / 60;
      cup.position.y += .054;
      cup.rotation.set(.19 + .31 * sin(a * .5), 0, -.22 - .57 * beat(a * .5 - .4) + .15 * cos(a));
      hat.rotation.z = .075 * sin(a * .5);
      milk(t);
    },
    dispose() { clean(g, hat, shades); for (const a of hidden) a.visible = true; },
  };
}

let moneyTexture;
function banknote() {
  if (moneyTexture) return moneyTexture;
  const cv = document.createElement("canvas"); cv.width = 192; cv.height = 88;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#adffac"; ctx.fillRect(0, 0, 192, 88);
  ctx.lineWidth = 4; ctx.strokeStyle = ctx.fillStyle = "#137049"; ctx.strokeRect(7, 7, 178, 74);
  ctx.beginPath(); ctx.arc(96, 44, 32, 0, TAU); ctx.fill();
  ctx.font = "bold 20px Arial"; ctx.fillText("92", 16, 30); ctx.fillText("92", 149, 73);
  ctx.fillStyle = "#bcffac"; ctx.font = "bold 58px Arial"; ctx.fillText("$", 80, 64);
  moneyTexture = new THREE.CanvasTexture(cv); moneyTexture.colorSpace = THREE.SRGBColorSpace;
  return moneyTexture;
}

function premiere(c, { holdInHand, fxGlowTex }) {
  const g = group(c.root), cigar = group(g);
  // à cheval sur un bord, le tapis a des points juste sous ses galons, pour que les galons restent entiers
  const fine = large => { const q = new THREE.BoxGeometry(large ? 1.32 : .021, large ? .022 : .021, large ? 4.3 : 4.29, large ? 14 : 1, 1, 43), P = q.attributes.position; if (!large) return q.translate(0, .002, 0); for (let i = 0; i < P.count; i++) if (abs(abs(P.getX(i)) - .566) < .02) P.setX(i, Math.sign(P.getX(i)) * .604); return q; };
  const toiles = [], toile = (m, large) => toiles.push(nappe(m, () => fine(large), { lisse: large, lampe: [c, -.66, .66, -2.15, 2.15, .031] }));
  toile(box(g, paint(0xca1034), 1.32, .022, 4.3, 0, .018, 0), true);
  const gold = paint(0xffc558, { metalness: .58, roughness: .32 });
  for (const s of [-1, 1]) toile(box(g, gold, .021, .021, 4.29, .604 * s, .021, 0), false);
  const sol = suitSol(c, () => { const Z = zone(c, -.66, .66, -2.15, 2.15, .12); for (const n of toiles) { n.pose(Z); n.suit(); } });
  mesh(cigar, new THREE.CylinderGeometry(.019, .017, .205, 10), paint(0x743517), 0, .046, 0);
  mesh(cigar, new THREE.CylinderGeometry(.02, .02, .031, 10), gold, 0, .047, 0);
  const tip = mesh(cigar, new THREE.CylinderGeometry(.019, .02, .018, 10), flat(0xff6226), 0, .153, 0);
  const smoke = batch(g, new THREE.PlaneGeometry(.11, .11), glow(0x999baf, .34, fxGlowTex()), 11);
  const bills = batch(g, new THREE.PlaneGeometry(.19, .088), flat(0xffffff, { map: banknote(), side: THREE.DoubleSide }), 44);
  const flashes = batch(g, new THREE.PlaneGeometry(1, 1), glow(0xe8f5ff, 1, fxGlowTex()), 6);
  const ember = new THREE.Vector3();
  let last = -1;
  return {
    update(t) {
      sol(t); if (holdInHand(c, cigar, "Right", .077)) {
        cigar.rotation.set(1.24, 0, .34);
        ember.set(0, .162, 0).applyQuaternion(cigar.quaternion).add(cigar.position);
        tip.material.color.setHSL(.055, 1, .53 + .24 * beat(t * 6));
      }
      if (t - last < 1 / 60) return;
      last = t;
      for (let i = 0; i < 11; i++) {
        const u = fract(t * 1.13 + i / 11);
        put(smoke, i, ember.x + .056 * sin(8 * u + 2 * t), ember.y + .51 * u, ember.z, .45 + u * 1.25, 1 - u, 1);
      }
      flush(smoke, 11);
      for (let i = 0; i < 44; i++) {
        const a = i * 2.4, r = .39 + .81 * seed(i), fall = fract(seed(44 + i) + t * (.41 + .14 * seed(i + 2)));
        const y = 3.15 * (1 - fall), flutter = t * 4 + i;
        put(bills, i, r * cos(a) + .19 * cos(flutter), y, r * sin(a) + .12 * sin(flutter),
          1, 1, 1, .73 * sin(flutter * 1.45), a + t, .45 * cos(flutter) + .25);
      }
      flush(bills, 44);
      // Flashes localisés, aucun éclair plein écran.
      let n = 0;
      for (let i = 0; i < 2; i++) {
        const elapsed = t * 2.05 + i * .22, shot = Math.floor(elapsed);
        const k = pulse(fract(elapsed), .18, .18);
        if (k <= 0) continue;
        const x = ((shot + i) % 2 ? 1 : -1) * (.83 + .38 * seed(shot + i)), y = .81 + 1.02 * seed(shot + i + 5);
        put(flashes, n++, x, y, -.45, k);
        put(flashes, n++, x, y, -.45, .12 * k, 1.42 * k, 1, 0, 0, -.46);
        put(flashes, n++, x, y, -.45, 1.42 * k, .12 * k, 1, 0, 0, -.46);
      }
      flush(flashes, n);
    },
    dispose() { for (const n of toiles) n.jette(); clean(g); },
  };
}

export function stageEffects(helpers) {
  return { watchawatcha: speaker, pinkdiamond: c => diamond(c, helpers), coconus: c => beach(c, helpers), "92i": c => premiere(c, helpers) };
}
