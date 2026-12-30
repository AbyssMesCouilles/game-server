
import { makeItem } from "./items.js";
// ===== Atelier de nuit du launcher (ajouté à loadscreens.js par desktop/art/nuit.cjs, jamais livré dans le jeu) =====
const alea = g => () => { g = (g * 16807) % 2147483647; return (g - 1) / 2147483646; };
const toile = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); return c; };
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const LUEURS = [], lueur2 = (o, r, c, f = 1) => { LUEURS.push({ o, r, c, f }); return o; };
/** Papier éclairé du dedans : le cœur est vif, les bords gardent la couleur sombre. */
const braise = (o, bord = "vec3(.62,.16,.34)", f = 1.1) => { const m = new THREE.MeshStandardMaterial({ color: 0x160818, roughness: 1, emissive: 0xffffff, fog: false, ...o }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ float fc = clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.); totalEmissiveRadiance *= mix(" + bord + ", vec3(" + f + "), pow(fc, 1.1)); }"); }; m.customProgramCacheKey = () => "braise" + bord + f; return m; };
const OR_N = () => mat(0xe0a950, { metalness: 0.55, roughness: 0.32, emissive: 0x4a2208, emissiveIntensity: 0.6 });

/** Dirigeable éclairé de l'intérieur : fuseaux de papier de soie, cerceaux en ombre, nacelle allumée, guirlande de proue en poupe. */
function dirigeable(x, y, z, s, ry, [a, b, chaud], rz = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0, ry, rz); g.scale.setScalar(s);
  const prof = Array.from({ length: 41 }, (_, i) => { const t = i / 40, k = t * 2 - 1; return new THREE.Vector2(Math.max(0.001, Math.pow(1 - Math.pow(Math.abs(k), 2.3), 0.62) * (1 - 0.12 * k)), k * 2.75); });
  const peau = toile(1536, 768, (c, w, h) => {
    const n = 16; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(i * w / n, 0, w / n + 1, h); }
    c.fillStyle = a; c.fillRect(0, h * 0.47, w, h * 0.06); c.fillStyle = "#ffe7b0"; c.fillRect(0, h * 0.462, w, 5); c.fillRect(0, h * 0.533, w, 5);
  });
  const lueur = toile(1536, 768, (c, w, h) => {
    c.drawImage(peau, 0, 0);
    c.globalCompositeOperation = "multiply"; let r = c.createLinearGradient(0, 0, 0, h);
    [[0, "#2c1048"], [0.15, "#83307a"], [0.34, chaud], [0.47, "#fff0c0"], [0.6, chaud], [0.84, "#83307a"], [1, "#2c1048"]].forEach(k => r.addColorStop(...k)); c.fillStyle = r; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(90,24,80,.42)"; for (let i = 0; i < 16; i++) c.fillRect(i * w / 16 - 2, 0, 5, h); for (let i = 1; i < 12; i++) c.fillRect(0, i * h / 12, w, 4);
  });
  const env = mesh(new THREE.LatheGeometry(prof, 64), braise({ emissiveMap: tex(lueur), color: 0x2a1230, roughness: 0.45, side: THREE.DoubleSide }, "vec3(.30,.09,.30)", "1.06"), 0, 0, 0, Math.PI / 2); g.add(env); lueur2(env, 3.4, chaud, 0.5);
  const au = OR_N(), aile = new THREE.MeshStandardMaterial({ color: a, emissive: a, emissiveIntensity: 0.22, roughness: 0.5 });
  for (const r of [0, 1, 2, 3]) { const f = mesh(new THREE.SphereGeometry(0.62, 20, 14), aile, Math.cos(r * Math.PI / 2) * 0.62, Math.sin(r * Math.PI / 2) * 0.62, -2.25, 0, 0, r * Math.PI / 2); f.scale.set(1, 0.09, 0.82); g.add(f); }
  const nac = mesh(new THREE.CapsuleGeometry(0.24, 1.15, 8, 20), mat(0x6a3158, { roughness: 0.4 }), 0, -1.22, 0.25, Math.PI / 2); g.add(nac);
  const vit = new THREE.MeshBasicMaterial({ color: 0xffd890 }); for (let i = 0; i < 6; i++) g.add(mesh(new THREE.BoxGeometry(0.485, 0.15, 0.13), vit, 0, -1.19, -0.3 + i * 0.22));
  g.add(mesh(new THREE.TorusGeometry(0.25, 0.022, 8, 28), au, 0, -1.22, 0.86), mesh(new THREE.TorusGeometry(0.25, 0.022, 8, 28), au, 0, -1.22, -0.36), mesh(new THREE.SphereGeometry(0.09, 14, 10), au, 0, 0, 2.78));
  for (const k of [-1, 1]) { g.add(mesh(new THREE.CapsuleGeometry(0.09, 0.3, 6, 12), au, k * 0.55, -1.05, -0.1, Math.PI / 2), mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), au, k * 0.4, -1.1, -0.1, 0, 0, Math.PI / 2)); const d = new THREE.Mesh(new THREE.CircleGeometry(0.3, 28), new THREE.MeshBasicMaterial({ color: 0xffe0f0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); d.position.set(k * 0.55, -1.05, -0.36); g.add(d); }
  const am = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 8, 6), new THREE.MeshBasicMaterial(), 34), M = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 34; i++) { const t = i / 33 * 2 - 1; am.setMatrixAt(i, M.makeTranslation(0, -1.55 + t * t * 1.5, t * 2.7)); am.setColorAt(i, col.set(["#ffe2a0", "#ff9ac8", "#a0f0e4"][i % 3])); } g.add(am);
  return g;
}
/** Lampion de papier : rond plissé, bonbon noué aux deux bouts, étoile. */
function lampion(x, y, z, r, coul, genre = 0, ry = 0) {
  const g = new THREE.Group(), au = OR_N(); g.position.set(x, y, z); g.rotation.y = ry;
  const c = new THREE.Color(coul), hs = "#" + c.getHexString(), papier = braise({ emissiveMap: tex(toile(256, 128, (k, w, h) => {
    const l = k.createLinearGradient(0, 0, 0, h); l.addColorStop(0, "#7c1f5c"); l.addColorStop(0.2, hs); l.addColorStop(0.42, hs); l.addColorStop(0.6, "#fff0bd"); l.addColorStop(0.76, hs); l.addColorStop(1, "#8c2a5e"); k.fillStyle = l; k.fillRect(0, 0, w, h);
    k.fillStyle = "rgba(120,30,80,.28)"; for (let i = 0; i < 16; i++) k.fillRect(i * 16, 0, 3, h);
  })) }, `vec3(${c.r.toFixed(2)},${c.g.toFixed(2)},${c.b.toFixed(2)})*.55`);
  lueur2(g, r * 5.2, hs, 0.8);
  if (genre === 2) { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? r * 0.56 : r * 1.25; i ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
    const e = new THREE.ExtrudeGeometry(sh, { depth: r * 0.3, bevelEnabled: true, bevelSize: r * 0.16, bevelThickness: r * 0.22, bevelSegments: 3 }); e.translate(0, 0, -r * 0.15); g.add(new THREE.Mesh(e, new THREE.MeshBasicMaterial({ color: 0xffd874, fog: false }))); }
  else {
    const pr = Array.from({ length: 33 }, (_, i) => { const t = i / 32 * Math.PI; return new THREE.Vector2(Math.max(0.002, Math.sin(t) * r * (genre ? 1 : 0.985 + 0.03 * Math.cos(i * Math.PI))), -Math.cos(t) * r * 0.9); });
    const b = new THREE.Mesh(new THREE.LatheGeometry(pr, 30), papier); g.add(b);
    if (genre === 1) { b.rotation.z = Math.PI / 2; for (const k of [-1, 1]) { const n = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, r * 0.8, 14, 1, true), new THREE.MeshStandardMaterial({ color: coul, emissive: coul, emissiveIntensity: 0.55, side: THREE.DoubleSide, flatShading: true })); n.position.x = k * r * 1.18; n.rotation.z = k * Math.PI / 2; g.add(n); } }
    else { g.add(mesh(new THREE.CylinderGeometry(r * 0.36, r * 0.36, r * 0.16, 18), au, 0, r * 0.88), mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, r * 0.14, 18), au, 0, -r * 0.88), mesh(new THREE.ConeGeometry(r * 0.13, r * 0.75, 8), mat(coul, { emissive: coul, emissiveIntensity: 0.35 }), 0, -r * 1.3)); }
  }
  return g;
}
const BONB = [0xff6fa8, 0xffa65c, 0xc07bff, 0x62d8cc, 0xffd066];
/** Fil tendu entre deux points, lampions pendus dessous. */
function guirlande(p, q, creux, n, r, graine = 1) {
  const g = new THREE.Group(), A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), pt = t => new THREE.Vector3().lerpVectors(A, B, t).add(new THREE.Vector3(0, -creux * 4 * t * (1 - t), 0));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => pt(i / 20))), 60, 0.009, 5), mat(0x3a1a4a)));
  for (let i = 0; i < n; i++) { const v = pt((i + 0.5) / n), genre = (i + graine) % 3 === 1 ? 1 : (i + graine) % 5 === 0 ? 2 : 0; g.add(lampion(v.x, v.y - r * 1.12, v.z, r * (0.86 + 0.24 * ((i * 7 + graine) % 5) / 4), BONB[(i + graine) % 5], genre)); }
  return g;
}
/** Mât en sucre d'orge, boule d'or au sommet. */
function mat_sucre(x, z, h, c1 = "#ff6fa8") {
  const t = tex(toile(128, 512, (c, w, H) => { c.fillStyle = "#fff0f4"; c.fillRect(0, 0, w, H); c.strokeStyle = c1; c.lineWidth = 30; for (let i = -2; i < 10; i++) { c.beginPath(); c.moveTo(-10, i * 64 + 74); c.lineTo(w + 10, i * 64 - 0); c.stroke(); } })), g = new THREE.Group();
  t.wrapT = THREE.RepeatWrapping; g.add(mesh(new THREE.CylinderGeometry(0.055, 0.065, h, 18), new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, emissive: 0x4a1840, emissiveIntensity: 0.35 }), x, h / 2 - 0.2, z), mesh(new THREE.SphereGeometry(0.11, 18, 12), OR_N(), x, h - 0.16, z)); return g;
}
/** Ponton en gaufrette, bords au caramel. */
function ponton(x0, x1, z0, z1) {
  const w = x1 - x0, d = z1 - z0, t = tex(toile(512, 512, (c, W, H) => { c.fillStyle = "#8a4f4c"; c.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const X = i * 128 + 12, Y = j * 128 + 12, g = c.createLinearGradient(X, Y, X + 104, Y + 104); g.addColorStop(0, "#4a2440"); g.addColorStop(0.5, "#5f3148"); g.addColorStop(1, "#74404c"); c.fillStyle = g; c.fillRect(X, Y, 104, 104); } }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 1.1, d / 1.1); const g = new THREE.Group(), cote = mat(0x7a4048, { roughness: 0.9 });
  g.add(mesh(new THREE.BoxGeometry(w, 0.12, d), [cote, cote, new THREE.MeshStandardMaterial({ map: t, roughness: 1 }), cote, cote, cote], (x0 + x1) / 2, -0.062, (z0 + z1) / 2)); for (let x = x0 + 0.35; x < x1; x += 1.1) g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 12), mat(0x7a3a4a), x, -0.35, z1 - 0.1)); return g;
}
/** Vignettes de jour : mêmes scènes, ciel pastel de la même teinte, nuages clairs, pas d'étoiles. */
let JOUR = false;
const palir = (c, t) => { const h = new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace); return "#" + new THREE.Color().setHSL(h.h, Math.max(0.62, h.s), 0.6 + t * 0.29, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace); };
const dejour = o => ({ ...o, ciel: o.ciel.map(([t, c], i) => [t, palir(o.ciel[Math.min(o.ciel.length - 1, i + 1)][1], t)]), hemi: [0xffffff, new THREE.Color((o.hemi || [0, 0xffb0d0])[1]).lerp(new THREE.Color(0xffffff), 0.45), ((o.hemi || [])[2] || 1.05) * 1.2] });
/** Barbe à papa de nuit : grosses boules et mèches, liseré rose là où la lune passe au travers. */
const NUEES = { proche: ["#24134f", "#5c2b86", "#c9639f", "vec3(1.,.46,.66)*.75"], loin: ["#4a2380", "#94469a", "#f08fb0", "vec3(1.,.6,.6)*.7"], avant: ["#130a38", "#331863", "#7d3d8c", "vec3(.9,.36,.72)*.6"] };
function nuees(L, genre) {
  const [bas, mil, haut, bord] = JOUR ? ["#e88fc0", "#ffc4de", "#fff4f8", "vec3(1.,.8,.9)*.35"] : NUEES[genre], per = 74, R = alea(L.length * 77 + genre.length), m = mat(0xffffff, { roughness: 1, emissive: 0x2a1050, emissiveIntensity: 0.35 }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), d = new THREE.Color(); let n = 0;
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "{ float fc = clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.); float hautN = smoothstep(-.35, .8, normal.y); totalEmissiveRadiance += vColor * hautN * .5 + " + bord + " * smoothstep(.25, 1., normal.y) * .3; totalEmissiveRadiance += " + bord + " * pow(1. - fc, 2.2) * hautN; }"); }; m.customProgramCacheKey = () => "nuees" + genre;
  const I = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 30, 22), m, L.length * per);
  for (const [x, y, z, w, h, dp] of L) for (let i = 0; i < per; i++) {
    const gros = i < 16, a = i * 2.4 + x, k = gros ? Math.sqrt((i + 0.4) / 16) : 0.2 + R() * 0.8, dome = Math.sqrt(Math.max(0, 1 - k * k * 0.92)), T = gros ? h * (0.3 + 0.2 * dome) : h * (0.09 + Math.pow(R(), 1.6) * 0.2), up = gros ? dome * 0.55 : dome * (0.82 + R() * 0.16) + 0.06;
    p.set(x + Math.cos(a) * k * w * 0.5, y + h * up, z + Math.sin(a) * k * dp * 0.5); M.compose(p, q, s.set(T * 1.15, T, T)); I.setMatrixAt(n, M); I.setColorAt(n++, c.set(bas).lerp(d.set(mil), Math.min(1, up * 1.9)).lerp(d.set(haut), Math.max(0, up * 1.5 - 0.55)));
  }
  I.castShadow = I.receiveShadow = true; return I;
}
/** Lâcher de lampions au loin : petites lanternes volantes. */
function envol(n, [x, y, z, w, h, d], r, graine) { const g = new THREE.Group(), R = alea(graine); for (let i = 0; i < n; i++) { const q = r * (0.45 + R()), l = lampion(x + (R() - 0.5) * w, y + R() * h, z + (R() - 0.5) * d, q, [0xffa65c, 0xff8a7c, 0xffc466, 0xff7fb0][i % 4], 0); while (l.children.length > 1) l.remove(l.children[1]); g.add(l); } return g; }

/** Lac de lave en caramel : plaques de croûte sombre en perspective, cœur brûlant entre elles. */
function lave(g, W, H, hy) {
  const R = alea(19), d = g.createLinearGradient(0, hy, 0, H); d.addColorStop(0, "#ffd98a"); d.addColorStop(0.16, "#ff9a4a"); d.addColorStop(0.5, "#ff5a3c"); d.addColorStop(1, "#e02a52"); g.fillStyle = d; g.fillRect(0, hy, W, H - hy);
  for (let r = 0; r < 15; r++) { const t = Math.pow((r + 0.6) / 15, 1.7), y = hy + t * (H - hy) * 1.04, l = W * (0.035 + t * 0.2), h = (H - hy) * (0.008 + t * 0.115), n = Math.ceil(W / l) + 1;
    for (let i = 0; i < n; i++) { if (R() < 0.2) continue; const x = (i + (r % 2) * 0.5 + (R() - 0.5) * 0.4) * l, k = 0.62 + R() * 0.34, q = g.createLinearGradient(0, y - h, 0, y + h); q.addColorStop(0, "#b8406a"); q.addColorStop(0.35, "#5a1c52"); q.addColorStop(1, "#2c0f3c"); g.globalAlpha = 0.35 + t * 0.6; g.fillStyle = q; g.beginPath();
      for (let j = 0; j <= 9; j++) { const a = j / 9 * Math.PI * 2, z = k * (0.82 + 0.18 * Math.sin(a * 3 + i * 2.1 + r)); g.lineTo(x + Math.cos(a) * l * 0.5 * z, y + Math.sin(a) * h * 0.5 * z); } g.closePath(); g.fill(); } }
  g.globalAlpha = 1; g.globalCompositeOperation = "screen"; const b = g.createLinearGradient(0, hy - H * 0.2, 0, hy + H * 0.12); b.addColorStop(0, "rgba(255,110,60,0)"); b.addColorStop(0.62, "rgba(255,130,70,.5)"); b.addColorStop(1, "rgba(255,110,60,0)"); g.fillStyle = b; g.fillRect(0, hy - H * 0.2, W, H * 0.32); g.globalCompositeOperation = "source-over";
}
/** Ciel peint : dégradé, brume de sucre, étoiles, lune en bonbon et son reflet dans le lac de sirop. */
function cielDeNuit(W, H, hor, o) {
  const R = alea(o.graine || 7), hy = Math.round(hor * H), c = toile(W, H, g => {
    const d = g.createLinearGradient(0, 0, 0, hy); (o.ciel || [[0, "#0b0a34"], [0.34, "#25155f"], [0.62, "#5c2787"], [0.84, "#b4458f"], [1, "#ff8f92"]]).forEach(k => d.addColorStop(...k)); g.fillStyle = d; g.fillRect(0, 0, W, hy);
    g.globalCompositeOperation = "screen"; for (let i = 0; i < 90; i++) { const t = R(), x = t * W * 1.2 - W * 0.1, y = hy * (0.62 - t * 0.5) + (R() - 0.5) * hy * 0.42, r = H * (0.06 + R() * 0.16), q = g.createRadialGradient(x, y, 0, x, y, r), k = ["120,60,200", "210,70,170", "50,120,190", "240,120,170"][i % 4]; q.addColorStop(0, `rgba(${k},${0.05 + R() * 0.07})`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.globalCompositeOperation = "source-over"; const E = ["#ffffff", "#ffe3f1", "#cfe8ff", "#ffe9b8"];
    if (!JOUR) for (let i = 0; i < 1100; i++) { const x = R() * W, y = Math.pow(R(), 1.25) * hy * 0.96, s = (0.5 + Math.pow(R(), 5) * 2.6) * H / 1440; g.globalAlpha = (0.35 + R() * 0.65) * (1 - y / hy * 0.75); g.fillStyle = E[i % 4]; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
    if (!JOUR) for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * hy * 0.66, s = (7 + R() * 17) * H / 1440; g.globalAlpha = 0.9; g.fillStyle = E[i % 4]; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = k % 2 ? s * 0.13 : s; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
    g.globalAlpha = 1; lune(g, W, H, o.lune);
  });
  const g = c.getContext("2d"); if (o.lave) { lave(g, W, H, hy); return c; } reflet(g, c, hy, W, H, 1, 5); if (JOUR) { g.globalCompositeOperation = "destination-over"; g.fillStyle = o.ciel[1][1]; g.fillRect(0, hy, W, H - hy); return c; } const v = g.createLinearGradient(0, hy, 0, H); v.addColorStop(0, "rgba(255,150,170,.28)"); v.addColorStop(0.12, "rgba(110,40,130,.34)"); v.addColorStop(1, "rgba(20,10,60,.78)"); g.fillStyle = v; g.fillRect(0, hy, W, H - hy);
  return c;
}
function lune(g, W, H, { x, y, r, croissant, horloge }) {
  const X = x * W, Y = y * H, Q = r * H; let q = g.createRadialGradient(X, Y, Q * 0.7, X, Y, Q * 3.4); q.addColorStop(0, croissant ? "rgba(255,170,200,.16)" : "rgba(255,206,190,.62)"); q.addColorStop(0.18, "rgba(255,150,190,.32)"); q.addColorStop(0.5, "rgba(190,90,210,.13)"); q.addColorStop(1, "rgba(120,60,200,0)");
  g.globalCompositeOperation = "screen"; g.fillStyle = q; g.fillRect(X - Q * 4, Y - Q * 4, Q * 8, Q * 8); g.globalCompositeOperation = "source-over";
  const d = toile(Math.ceil(Q * 2 + 8), Math.ceil(Q * 2 + 8), (k, w) => { const m = w / 2; k.beginPath(); k.arc(m, m, Q, 0, 7); k.clip(); const f = k.createRadialGradient(m - Q * 0.25, m - Q * 0.3, Q * 0.1, m, m, Q * 1.05); f.addColorStop(0, "#fffbe9"); f.addColorStop(0.55, "#ffe9c6"); f.addColorStop(0.85, "#ffc6b4"); f.addColorStop(1, "#f799b4"); k.fillStyle = f; k.fillRect(0, 0, w, w);
    k.lineCap = "round"; for (let b = 0; b < 3; b++) { k.strokeStyle = b % 2 ? "rgba(255,255,255,.4)" : "rgba(247,140,160,.3)"; k.lineWidth = Q * 0.085; k.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 3.6 + b * 2.09, z = Q * (0.12 + t * 0.95); k.lineTo(m + Math.cos(a) * z, m + Math.sin(a) * z); } k.stroke(); }
    for (const [cx, cy, cr] of [[-0.42, 0.1, 0.17], [0.28, -0.4, 0.13], [0.36, 0.3, 0.2], [-0.12, 0.56, 0.11], [-0.2, -0.5, 0.09], [0.02, 0.02, 0.08]]) { k.fillStyle = "rgba(232,130,140,.32)"; k.beginPath(); k.arc(m + cx * Q, m + cy * Q, cr * Q, 0, 7); k.fill(); k.fillStyle = "rgba(255,238,214,.75)"; k.beginPath(); k.arc(m + (cx + 0.02) * Q, m + (cy + 0.028) * Q, cr * Q * 0.86, 0, 7); k.fill(); }
    if (horloge) { k.strokeStyle = "#5a2360"; k.fillStyle = "#5a2360"; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, z = i % 3 ? 0.035 : 0.065; k.beginPath(); k.arc(m + Math.cos(a) * Q * 0.82, m + Math.sin(a) * Q * 0.82, Q * z, 0, 7); k.fill(); } k.lineWidth = Q * 0.06; for (const [a, z] of [[-Math.PI / 2, 0.68], [-Math.PI / 2 - 0.12, 0.46]]) { k.beginPath(); k.moveTo(m, m); k.lineTo(m + Math.cos(a) * z * Q, m + Math.sin(a) * z * Q); k.stroke(); } k.beginPath(); k.arc(m, m, Q * 0.08, 0, 7); k.fill(); }
    if (croissant) { k.globalCompositeOperation = "destination-out"; k.beginPath(); k.arc(m + Q * 0.46, m - Q * 0.24, Q * 0.86, 0, 7); k.fill(); } });
  g.drawImage(d, X - d.width / 2, Y - d.width / 2);
}
/** Copie renversée sous la ligne d'eau, ondulée ligne par ligne. */
function reflet(g, src, hy, W, H, force, amp) { g.save(); g.globalAlpha = force; for (let y = hy; y < H; y += 2) { const t = (y - hy) / (H - hy), dx = Math.sin(y * 0.09 + Math.sin(y * 0.021) * 3) * amp * (0.4 + t * 2.4), s = 2 * hy - y - 2; if (s >= 0) g.drawImage(src, 0, s, W, 2, dx - 20, y, W + 40, 2); } g.restore(); }

const AMIS = {
  A: [{ skin: "s1_cirrus", emote: "seasonPose", at: 1, bag: "s1_aureole", x: 0.02, z: 0.35, ry: 0.06 }, { skin: "s1_neko", idle: "s1_clin", x: -0.98, z: -0.25, ry: 0.3 }, { skin: "s1_yumi", idle: "s1_peace", x: 0.98, z: -0.2, ry: -0.24 }, { skin: "s1_glutmother_eclipse", idle: "s1_commandant", x: 1.92, z: -0.6, ry: -0.35 }, { skin: "s1_sakura", idle: "s1_daydream", x: -1.86, z: -0.75, ry: 0.42 }],
};
const NUITS = {
  B: () => ({ cam: [[0, 0.55, 3.7], [0, 1.4, 0]], fov: 46, decale: -8.3, eau: -0.3, graine: 21, lune: { x: 0.6, y: 0.3, r: 0.2, croissant: 1 }, chars: [{ ...AMIS.A[0], idle: "s1_decroche", emote: null, x: 0, z: 0.1 }, { ...AMIS.A[1], x: -1.05, z: 0.25, idle: "s1_peace" }, { ...AMIS.A[2], x: 1.02, z: 0.2, idle: "s1_coeur" }],
    ciel: [[0, "#08102e"], [0.3, "#171a5e"], [0.6, "#4a2a8e"], [0.85, "#d0508e"], [1, "#ffa27c"]],
    persos: () => [nuees([[-1.2, -0.62, 0, 3.6, 0.72, 2.4], [1.2, -0.62, 0, 3.6, 0.72, 2.4]], "loin"), mat_sucre(-1.9, -0.9, 3.3), guirlande([-1.9, 3.1, -0.9], [2.9, 4.1, -0.6], 0.5, 8, 0.17, 2)],
    decor: () => [dirigeable(5, 5.2, -9, 1.05, -1.0, ["#8f6bff", "#ffd9ee", "#ffa8c0"], -0.05), envol(60, [1, 1, -13, 26, 10, 10], 0.2, 9)],
    nuages: () => [nuees([[-7, -0.6, -8, 8, 2.6, 4], [7, -0.6, -8, 8, 2.8, 4], [0, -0.8, -12, 12, 2.6, 4]], "proche")], avant: () => [nuees([[-2.6, -0.42, 1.4, 2.6, 0.6, 1], [2.5, -0.4, 1.4, 2.4, 0.6, 1]], "avant"), lampion(2.35, 0.36, 1.3, 0.17, 0xffa65c, 0)] }),
  C: () => ({ cam: [[0, 1.0, 4.9], [0, 1.42, 0]], fov: 44, decale: -8.3, eau: -0.42, graine: 33, lune: { x: 0.69, y: 0.36, r: 0.33 }, chars: AMIS.A,
    persos: () => [ponton(-2.7, 2.9, -1.5, 0.62), mat_sucre(-2.45, -1.2, 3), mat_sucre(2.65, -1.2, 3, "#c07bff"), guirlande([-2.45, 2.78, -1.2], [2.65, 2.78, -1.2], 0.3, 9, 0.15, 1)],
    decor: () => [dirigeable(2.6, 5.0, -8, 1.02, 1.2, ["#ff6fa8", "#ffe9d2", "#ffb070"], 0.06), dirigeable(-7.6, 5.4, -20, 1.1, -0.9, ["#8f6bff", "#ffd9ee", "#ff9fc8"]), envol(34, [-1, 1, -15, 26, 9, 8], 0.17, 5)],
    nuages: () => [nuees([[-7.5, -0.5, -9, 8, 2.2, 4], [7.6, -0.5, -9, 8, 2.8, 4], [0.5, -0.5, -13, 12, 2.4, 4]], "proche"), ...[[-3.3, 0.6], [3.7, -2.4], [-4.4, -4], [1.6, -6], [-1.4, -4.6]].map(([x, z], i) => lampion(x, -0.24, z, 0.17, BONB[i], 0))],
    avant: () => [nuees([[-3.3, -0.35, 1.7, 3, 0.62, 1], [3.6, -0.3, 1.8, 2.6, 0.62, 1]], "avant"), lampion(3.05, 1.55, 1.7, 0.2, 0xff6fa8, 0)] }),
};
/** Vignette des cartes : le ciel et ses dirigeables, sans personnage. */
const petit = (graine, chars, o = {}) => () => ({ cam: [[0, 0.95, 3.5], [0, 1.2, 0]], fov: 40, eau: -0.42, graine, lune: { x: 0.5, y: 0.36, r: 0.27 }, chars, persos: () => [ponton(-2.4, 2.4, -1.5, 0.6), ...(o.plus?.() || [])], decor: () => [envol(24, [0, 1.2, -13, 24, 8, 6], 0.19, graine), ...(o.loin?.() || [])], nuages: () => [nuees([[-6.5, -0.5, -9, 8, 2.4, 4], [6.5, -0.5, -9, 8, 2.4, 4]], "proche")], avant: () => o.pres?.() || [], ...o.vue });
/** Vignettes des modes : un objet géant, une teinte, un ou deux personnages, cadrés serré. On doit reconnaître le mode sans lire. */
const plan = (graine, ciel, chars, o) => () => ({ cam: [[0, 1.25, 3], [0, 1.24, 0]], fov: 40, eau: -0.42, graine, ciel, lune: { x: -3, y: 0.3, r: 0.2 }, chars, decor: () => [], nuages: () => [nuees([[-5.5, -0.7, -9, 8, 2, 4], [5.5, -0.7, -9, 8, 2, 4]], "loin")], avant: () => [], ...o });
const sol = (c, e = 0x000000, map = null) => mesh(new THREE.BoxGeometry(14, 0.1, 7), new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, emissive: map ? 0xffffff : e, emissiveMap: map, map }), 0, -0.052, -1.6);
const vif = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, fog: false, ...o });
const DORE = () => mat(0xffc24a, { metalness: 0.65, roughness: 0.28, emissive: 0x7a4206, emissiveIntensity: 0.75 });
/** Arme géante posée de profil. */
function geante(kind, x, y, z, taille, coul, rz = 0, ry = -Math.PI / 2) {
  const g = new THREE.Group(), i = makeItem(kind), o = i.group || i.root || i, b = new THREE.Box3().setFromObject(o), t = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  // En sucre coloré : chaque arme garde ses pièces claires et foncées, mais se voit de loin.
  const C = new THREE.Color(coul); o.traverse(q => { if (!q.isMesh) return; const v = Math.min(1, new THREE.Color(q.material.color || 0x222222).getHSL({}).l * 1.6); q.material = mat(C.clone().multiplyScalar(0.55 + v * 0.6).getHex(), { metalness: 0.25, roughness: 0.3, emissive: C, emissiveIntensity: 0.22 }); });
  o.position.sub(c); g.add(o); g.scale.setScalar(taille / Math.max(t.x, t.y, t.z)); g.rotation.set(0, kind === "pistol" ? -ry : ry, 0); const p = new THREE.Group(); p.add(g); p.position.set(x, y, z); p.rotation.z = rz; return p;
}
/** Enseigne au néon : le score du duel, tube blanc et halo coloré. */
function neon(texte, c1, c2) {
  const m = tex(toile(1024, 448, (g, w, h) => { g.textAlign = "center"; g.textBaseline = "middle"; g.font = "900 330px Arial, sans-serif"; g.lineJoin = "round"; const d = g.createLinearGradient(150, 0, w - 150, 0); d.addColorStop(0, c1); d.addColorStop(0.42, c1); d.addColorStop(0.58, c2); d.addColorStop(1, c2);
    g.shadowColor = "#ffffff"; g.shadowBlur = 0; g.strokeStyle = d; g.lineWidth = 34; g.strokeText(texte, w / 2, h / 2 + 12); g.strokeStyle = "#fff8ee"; g.lineWidth = 11; g.strokeText(texte, w / 2, h / 2 + 12); }));
  const o = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.44), vif(0xffffff, { map: m, transparent: true })); o.position.set(0, 2.16, -1.5); lueur2(o, 2.2, c1, 0.7); return o;
}
/** Boule à facettes et ses rayons. */
function facettes(x, y, z, r) {
  const R = alea(5), g = new THREE.Group(), C = ["#ffffff", "#ffb3dc", "#ff5fb0", "#b06bff", "#6be6ff", "#ffe08a", "#5a2b9c", "#3a1a78"];
  const m = tex(toile(1024, 512, (k, w, h) => { k.fillStyle = "#1c0b40"; k.fillRect(0, 0, w, h); for (let j = 0; j < 16; j++) for (let i = 0; i < 32; i++) { k.fillStyle = C[Math.floor(R() * 8)]; k.fillRect(i * 32 + 2, j * 32 + 2, 28, 28); } }));
  g.add(mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.MeshStandardMaterial({ map: m, emissiveMap: m, emissive: 0xffffff, emissiveIntensity: 0.62, metalness: 0.3, roughness: 0.2 })), mesh(new THREE.CylinderGeometry(0.02, 0.02, 3, 8), OR_N(), 0, r + 1.5));
  [[-2.7, 0xff5fb0], [-1.5, 0x6be6ff], [1.5, 0xffd36a], [2.7, 0xb06bff]].forEach(([dx, c]) => { const l = 3.4, q = new THREE.Mesh(new THREE.ConeGeometry(0.62, l, 28, 1, true), vif(c, { transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); const v = new THREE.Vector3(dx, -1.7, -0.3).normalize(); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), v); q.position.copy(v).multiplyScalar(l / 2 + r * 0.6); g.add(q); });
  g.position.set(x, y, z); lueur2(g, r * 3, "#ff8fd0", 0.8); return g;
}
/** Chambre forte : mur blindé, porte ronde ouverte, or qui éclaire par-derrière. */
function coffre() {
  const g = new THREE.Group(), acier = mat(0x5d4a86, { metalness: 0.6, roughness: 0.35 }), clair = mat(0xa58fd0, { metalness: 0.7, roughness: 0.25 }), or = DORE(), forme = new THREE.Shape([[-7, -0.1], [7, -0.1], [7, 4], [-7, 4]].map(p => new THREE.Vector2(...p))), trou = new THREE.Path(); trou.absarc(0.35, 1.3, 1.12, 0, Math.PI * 2, true); forme.holes.push(trou);
  g.add(mesh(new THREE.ExtrudeGeometry(forme, { depth: 0.3, bevelEnabled: false, curveSegments: 48 }), mat(0x3a2866, { metalness: 0.4, roughness: 0.5 }), 0, 0, -1.6), mesh(new THREE.TorusGeometry(1.16, 0.09, 14, 64), or, 0.35, 1.3, -1.28));
  const fond = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), vif(0xf09a2e)); fond.position.set(0.35, 1.3, -3.2); g.add(fond); lueur2(fond, 2.2, "#ffa030", 0.35);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 9 - j; i++) g.add(mesh(new THREE.BoxGeometry(0.27, 0.13, 0.4), or, 0.35 + (i - (8 - j) / 2) * 0.3, 0.35 + j * 0.145, -2.4));
  const p = new THREE.Group(); p.position.set(1.5, 1.3, -1.2); p.rotation.y = -1.05; const d = 1.1;
  p.add(mesh(new THREE.CylinderGeometry(1.12, 1.2, 0.3, 56), acier, d, 0, 0, Math.PI / 2), mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.34, 56), clair, d, 0, 0, Math.PI / 2), mesh(new THREE.TorusGeometry(0.42, 0.05, 12, 40), or, d, 0, 0.27));
  for (let i = 0; i < 3; i++) p.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 10), or, d, 0, 0.27, 0, 0, i * Math.PI / 3)); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; p.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 12), or, d + Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0.02, Math.PI / 2)); }
  g.add(p); return g;
}
/** Vitrine de musée : socle, verre, diamant qui brille. */
function vitrine(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); const or = DORE(), d = mesh(new THREE.OctahedronGeometry(0.3), new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x38c8e8, emissiveIntensity: 1, flatShading: true, roughness: 0.1 }), 0, 1.3, 0, 0.1, 0.5); d.scale.y = 1.15; lueur2(d, 1.3, "#7ff0ff", 1);
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.72, 0.9), mat(0x3b2a78, { roughness: 0.3 }), 0, 0.36), mesh(new THREE.BoxGeometry(0.98, 0.07, 0.98), or, 0, 0.75), d);
  const v = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.1, 0.86), new THREE.MeshStandardMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false })); v.position.y = 1.33; g.add(v); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(new THREE.BoxGeometry(0.03, 1.1, 0.03), or, a * 0.43, 1.33, b * 0.43)); g.add(mesh(new THREE.BoxGeometry(0.92, 0.05, 0.92), or, 0, 1.9)); return g;
}
/** Montagne de ferraille : pneus, bidons, tôles, et un fût géant qui déborde. */
function ferraille() {
  const g = new THREE.Group(), R = alea(23), T = [0x7a5a4a, 0x55606a, 0x8a4a3a, 0x3f5a55, 0x6a6a52], glu = vif(0xa8ff3c);
  for (let i = 0; i < 90; i++) { const x = (R() - 0.5) * 7.5, h = Math.max(0.1, 1.75 - Math.abs(x + 0.2) * 0.22) * (0.5 + R() * 0.5), y = R() * h, z = -2.6 + (1 - y / 2.4) * 0.7 + R() * 0.3, m = mat(T[i % 5], { metalness: 0.45, roughness: 0.6 }), k = i % 4;
    g.add(k === 0 ? mesh(new THREE.TorusGeometry(0.27, 0.11, 10, 22), mat(0x24222e, { roughness: 0.9 }), x, y, z + 0.2, R() * 1.2, R(), R()) : k === 1 ? mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.55, 18), m, x, y, z, R() * 3, R() * 3, R() * 3) : mesh(new THREE.BoxGeometry(0.3 + R() * 0.7, 0.16 + R() * 0.4, 0.4), m, x, y, z, R() * 0.8, R() * 0.8, R() * 1.4)); }
  const f = new THREE.Group(); f.scale.setScalar(0.8); f.position.set(1.5, 0.62, -0.7); f.rotation.set(0.35, 0, 1.12); f.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.6, 36), mat(0xe0a92a, { metalness: 0.3, roughness: 0.45, emissive: 0x3a2400 }))); for (const y of [-0.78, -0.27, 0.27, 0.78]) f.add(mesh(new THREE.TorusGeometry(0.61, 0.035, 8, 40), mat(0x7a5416, { metalness: 0.5 }), 0, y, 0, Math.PI / 2));
  const e = new THREE.Mesh(new THREE.CircleGeometry(0.54, 32), glu); e.position.y = 0.81; e.rotation.x = -Math.PI / 2; f.add(e); g.add(f); const p = mesh(new THREE.CylinderGeometry(0.95, 1, 0.03, 40), glu, 0.75, 0.02, 0.05); p.scale.z = 0.42; g.add(p); lueur2(p, 2, "#a8ff3c", 0.9); return g;
}
/** Escalier de gâteaux : une arme géante par marche, la poêle d'or tout en haut. */
const marches = inv => {
  const X = [-1.72, -0.62, 0.48, 1.62], H = inv ? [0.86, 0.6, 0.34, 0.08] : [0.08, 0.34, 0.6, 0.86], A = ["pistol", "smg", "ar", "pan"], C = [0xff7fb0, 0xffb45c, 0x7fe0d0, 0xffd45a]; if (inv) { A.reverse(); C.reverse(); }
  const haut = inv ? 0 : 3; return plan(inv ? 91 : 61, inv ? [[0, "#020a2c"], [0.4, "#0c2f7a"], [0.75, "#2f7fd0"], [1, "#a6ecff"]] : [[0, "#3a0d3e"], [0.4, "#a02a5c"], [0.75, "#ff7a4c"], [1, "#ffd98a"]], [{ skin: inv ? "s1_azur" : "s1_moka", idle: inv ? "s1_decroche" : "s1_peace", x: X[haut] + (inv ? 0.18 : -0.12), y: H[haut], z: -0.1, ry: inv ? 0.35 : -0.35 }], {
    cam: [[0, 1.6, 4.25], [0, 1.36, 0]], hemi: inv ? [0x8fd0ff, 0x2a5ab0, 1.4] : [0xffb0a0, 0xc04a4a, 1.3], lampes: [[-1.6, 2.6, 1.6, inv ? 0x7fd8ff : 0xffa060, 8], [1.6, 2.6, 1.6, inv ? 0x5f9fff : 0xffc070, 8]],
    persos: () => X.flatMap((x, i) => [mesh(new THREE.BoxGeometry(1.06, H[i] + 1.2, 1.1), mat(C[i], { roughness: 0.4, emissive: C[i], emissiveIntensity: 0.18 }), x, (H[i] - 1.2) / 2, -0.2), mesh(new THREE.BoxGeometry(1.1, 0.1, 1.16), mat(0xf0d8cc, { roughness: 0.6, emissive: 0x2a1a18 }), x, H[i] - 0.04, -0.2),
      ...(i === haut ? [] : [geante(A[i], x, H[i] + 0.62, 0.1, 1.15, C[i], inv ? -0.3 : 0.3, inv ? Math.PI / 2 : -Math.PI / 2)])]).concat(geante("pan", X[haut] + (inv ? 0.82 : -0.82), H[haut] + 1.28, 0.3, 1.0, 0xffc83a, inv ? 0.5 : -0.5)) });
};
const cible = (x, y, z, r) => { const g = new THREE.Group(); [[1, 0xff5f8f], [0.8, 0xfff4ea], [0.6, 0xff5f8f], [0.4, 0xfff4ea], [0.2, 0xffc83a]].forEach(([k, c], i) => g.add(mesh(new THREE.CylinderGeometry(r * k, r * k, 0.16, 56), mat(c, { roughness: 0.4, emissive: c, emissiveIntensity: 0.3 }), 0, 0, i * 0.05, Math.PI / 2))); g.add(mesh(new THREE.TorusGeometry(r, 0.07, 12, 64), OR_N(), 0, 0, 0.06)); g.position.set(x, y, z); g.rotation.y = 0.18; return g; };
const duel = (graine, texte, ciel, c1, c2, G, D) => plan(graine, ciel, [...G.map(([skin, weapon, x, z]) => ({ skin, weapon, aim: 1, x, z, ry: Math.PI / 2 - 0.42 })), ...D.map(([skin, weapon, x, z]) => ({ skin, weapon, aim: 1, x, z, ry: -Math.PI / 2 + 0.42 }))], { cam: [[0, 1.3, 3.1], [0, 1.36, 0]], lampes: [[-2, 1.9, 1.7, c1, 12], [2, 1.9, 1.7, c2, 12], [0, 2.4, 1.6, 0xffe0c0, 3]], persos: () => [sol(JOUR ? 0x9a78cc : 0x2a1a4c), neon(texte, "#" + new THREE.Color(c1).getHexString(), "#" + new THREE.Color(c2).getHexString())] });
Object.assign(NUITS, {
  dance: plan(41, [[0, "#1b0440"], [0.4, "#5a1090"], [0.75, "#c02a9c"], [1, "#ff7fc0"]], [{ skin: "s1_sakura", emote: "disco", at: 0.8, x: -1.2, z: 0.1, ry: 0.35 }, { skin: "s1_nobi", emote: "robot", at: 1, x: 1.2, z: 0.1, ry: -0.35 }], { lampes: [[-1.6, 2.4, 1.3, 0xff5fc0, 10], [1.6, 2.4, 1.3, 0x5fd8ff, 10], [0, 0.3, 1.4, 0xb06bff, 5]],
    persos: () => [facettes(0, 1.78, -1.2, 0.72), sol(0xffffff, 0, (() => { const R = alea(9), t = tex(toile(1024, 512, (k, w, h) => { k.fillStyle = "#160830"; k.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) { k.fillStyle = ["#ff4fa8", "#7a3cff", "#28c8e8", "#ffc040", "#3a1670", "#54208c"][Math.floor(R() * 6)]; k.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); } })); return t; })())] }),
  heist: plan(51, [[0, "#1a0b2c"], [1, "#6a3a1c"]], [{ skin: "s1_neko", idle: "s1_chut", x: -1.12, z: 0.35, ry: 0.35 }], { hemi: [0xffd890, 0x7a4a20, 1.1], lampes: [[0.35, 1.4, -0.6, 0xffb040, 16], [-1.4, 2.2, 1.6, 0xffc080, 6]], nuages: () => [], persos: () => [sol(0x5a3a3c), coffre(), ...Array.from({ length: 46 }, (_, i) => mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 18), DORE(), -0.5 + ((i * 37) % 46) / 46 * 2.3, 0.02 + (i % 4) * 0.026, -0.7 + ((i * 17) % 23) / 23 * 0.9, 0.2 * (i % 3), 0, 0.15 * (i % 2)))] }),
  minuit: plan(71, [[0, "#030a2e"], [0.4, "#0e2a6c"], [0.75, "#2c57a8"], [1, "#8fb6ff"]], [{ skin: "s1_perline", idle: "s1_chut", x: -1.42, z: 0.25, ry: 0.5 }], { cam: [[0, 1.25, 3.1], [0, 1.3, 0]], lune: { x: 0.52, y: 0.4, r: 0.45, horloge: 1 }, hemi: [0x9fc0ff, 0x2c3f90, 1.2], lampes: [[1.05, 1.5, 1.2, 0x7ff0ff, 9], [-1.6, 2.4, 1.4, 0xffc890, 6]], nuages: () => [], persos: () => [sol(0x1f2a6a), vitrine(1.05, 0)] }),
  decharge: plan(81, [[0, "#04180f"], [0.4, "#17452a"], [0.75, "#5a8a2c"], [1, "#d8f06a"]], [{ skin: "s1_azur", weapon: "shotgun", aim: 1, x: -1.3, z: 0.7, ry: Math.PI - 0.75 }], { hemi: [0xc8ff8a, 0x4a6a2a, 1.25], lampes: [[1, 0.4, 0.9, 0xa8ff3c, 9], [-1.4, 2.4, 1.6, 0xffd890, 5], [0.6, 2.6, -3, 0xd8ff90, 16], [-0.9, 1.6, -1.2, 0xffb070, 8]], nuages: () => [], persos: () => [sol(0x3f4a34), ferraille(), zombie("boss", 0.4, -4.9, -0.2, ZST.ROAR, 0.8)] }),
  escalade: marches(false), reverse: marches(true),
  // Le sol est de la lave : elle éclaire tout par-dessous, il ne reste que deux colonnes de gâteau.
  lava: plan(111, [[0, "#1a0420"], [0.35, "#5c1038"], [0.65, "#c83a2c"], [0.88, "#ff7a3c"], [1, "#ffd27a"]], [{ skin: "s1_nobi", idle: "s1_funambule", x: -1.05, y: 0.35, z: -0.1, ry: 0.3 }, { skin: "s1_sakura", idle: "s1_decroche", x: 1.0, y: 0.72, z: -0.2, ry: -0.2 }], { lave: 1, cam: [[0, 1.85, 3.9], [0, 1.25, 0]], fov: 42, hemi: [0xff9a6a, 0xff5a20, 1.5], lampes: [[-1.2, -0.1, 1.3, 0xff6a20, 16], [1.2, 0, 1.3, 0xff5a20, 16], [0, 0.4, 2, 0xff8a40, 6]],
    persos: () => [[-1.05, 0.35, 0xff8fb8], [1.0, 0.72, 0x74dccf]].flatMap(([x, y, c], i) => { const z = i ? -0.2 : -0.1; return [mesh(new THREE.CylinderGeometry(0.6, 0.57, 0.18, 36), mat(c, { roughness: 0.35, emissive: c, emissiveIntensity: 0.2 }), x, y - 0.09, z), ...[0, 1, 2, 3, 4].map(k => mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.22, 32), mat(k % 2 ? 0xffe6d2 : 0x8a4638, { roughness: 0.8 }), x, y - 0.28 - k * 0.22, z))]; }), nuages: () => [] }),
  playground: plan(121, [[0, "#03222e"], [0.4, "#0c5f6c"], [0.75, "#35b8a8"], [1, "#d0ffe0"]], [{ skin: "s1_yumi", weapon: "sniper_tac", aim: 1, x: 1.05, z: 0.35, ry: -Math.PI / 2 - 0.1 }], { hemi: [0xb0fff0, 0x2f8a80, 1.3], lampes: [[-1.4, 2.4, 1.4, 0xffb0c0, 8], [1.6, 2.4, 1.6, 0xfff0c0, 7]], persos: () => [sol(0x2f8f86), cible(-1.05, 1.36, -0.9, 1.12), cible(2.35, 2.05, -2.6, 0.5)] }),
  "1v1": duel(131, "1 v 1", [[0, "#22041c"], [0.45, "#7a1240"], [0.8, "#e0405c"], [1, "#ffb08a"]], 0xff4f7a, 0xffb03c, [["s1_neko", "revolver", -1.15, 0.2]], [["s1_alizee", "deagle", 1.15, 0.2]]),
  "2v2": duel(141, "2 v 2", [[0, "#04142e"], [0.45, "#0f4a78"], [0.8, "#2fa8b8"], [1, "#b8fff0"]], 0xff7fb0, 0x3fe8d8, [["s1_moka", "ar", -1.0, 0.45], ["s1_yumi", "smg", -1.95, -0.3]], [["s1_cirrus", "ar", 1.0, 0.45], ["s1_tapioca", "shotgun", 1.95, -0.3]]),
  "1v2": duel(151, "1 v 2", [[0, "#12052e"], [0.45, "#40148a"], [0.8, "#8a4ae0"], [1, "#e0b0ff"]], 0xffc040, 0xa86bff, [["s1_perline", "shotgun", -1.2, 0.4]], [["s1_azur", "smg", 0.95, 0.4], ["s1_nobi", "ar", 1.9, -0.3]]),
  cartes: petit(101, [], { loin: () => [dirigeable(1.5, 2.5, -4.6, 0.86, 1.1, ["#ff5f9e", "#ffe9d2", "#ffb070"], 0.06), dirigeable(-6.4, 3.4, -13, 0.95, -0.8, ["#8f6bff", "#ffd9ee", "#ff9fc8"])], vue: { persos: () => [], cam: [[0, 1.4, 3.5], [0, 2, 0]], eau: -1.4, lune: { x: 0.3, y: 0.36, r: 0.24 }, nuages: () => [nuees([[-6, -1.5, -9, 8, 2.6, 4], [6, -1.5, -9, 9, 2.8, 4], [0, -1.6, -13, 12, 2.4, 4]], "proche")] } }),
});
/** Rend une nuit calque par calque. Renvoie les toiles, de la plus lointaine à la plus proche. */
export async function launcherNuit(id, renderer, W, H, plus = {}) {
  LUEURS.length = 0; JOUR = !!plus.jour; const o = JOUR ? dejour(NUITS[id]()) : { ...NUITS[id](), ...plus }, lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }), enc = c => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.min(1, c) ** (1 / 2.4) - 0.055));
  const { sc, cam, chars } = build({ sky: [[0, "#000"], [1, "#000"]], ground: 0, fog: [0x7c3a92, 9, 46], hemi: o.hemi || [0x8f7cff, 0xb03f86, 1.05], key: [0xffb8b0, 1.25, [2.6, 4.6, 4.6]], rim: [0xa98cff, 3.4, [-3.5, 4, -5]], cam: o.cam, fov: o.fov, chars: o.chars });
  cam.aspect = W / H; cam.filmOffset = o.decale || 0; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); sc.background = null;
  const contre = new THREE.DirectionalLight(0xffa0a8, 3); contre.position.set(5, 3, -4); sc.add(contre);
  for (const [x, y, z, c, i] of o.lampes || [[-1.4, 2.3, 0.9, 0xffa050, 6], [1.7, 2.3, 0.9, 0xff8a70, 6], [0.2, 0.5, 2.2, 0xff80a0, 2]]) { const l = new THREE.PointLight(c, i, 9, 1.7); l.position.set(x, y, z); sc.add(l); }
  const sac = { decor: o.decor(), nuages: o.nuages(), persos: o.persos(), avant: o.avant() }, sol = sc.children.find(q => q.geometry?.type === "PlaneGeometry"); sol.visible = false;
  for (const q of sc.children) if (!q.isLight && q !== sol && (chars.some(c => c.root === q) || q.isMesh)) sac.persos.push(q);
  for (const l of Object.values(sac)) for (const q of l) if (!q.parent) sc.add(q);
  const hor = (1 - new THREE.Vector3(0, 0, -1e5).project(cam).y) / 2, tout = Object.values(sac).flat(), rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), old = renderer.getRenderTarget(), sm = renderer.shadowMap.enabled, al = renderer.getClearAlpha(), clip = renderer.clippingPlanes; rt.texture.colorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true;
  const rend = async (part, miroir) => {
    for (const q of tout) q.visible = sac[part].includes(q); sc.scale.y = miroir ? -1 : 1; sc.position.y = miroir ? 2 * o.eau : 0; sc.updateMatrixWorld(true); renderer.clippingPlanes = miroir ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), o.eau)] : [new THREE.Plane(new THREE.Vector3(0, 1, 0), -o.eau)];
    renderer.setClearColor(0, 0); renderer.shadowMap.needsUpdate = true; const px = new Uint8Array(W * H * 4);
    for (let n = 0; n < 2; n++) { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(old); await new Promise(r => setTimeout(r, 250)); }
    return toile(W, H, g => { const im = g.createImageData(W, H), d = im.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((H - 1 - y) * W + x) * 4, j = (y * W + x) * 4, a = px[i + 3]; d[j + 3] = a; if (a === 255) { d[j] = px[i]; d[j + 1] = px[i + 1]; d[j + 2] = px[i + 2]; } else if (a) for (let k = 0; k < 3; k++) d[j + k] = enc(lin[px[i + k]] * 255 / a); } g.putImageData(im, 0, 0); });
  };
  const halo = (src, force) => { const w = W >> 2, h = H >> 2, p = toile(w, h, g => { g.drawImage(src, 0, 0, w, h); const im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]), l = d[i] * 0.45 + d[i + 1] * 0.45 + d[i + 2] * 0.1, k = Math.max(0, Math.min(1, (l - 172) / 60)) * Math.max(0, Math.min(1, (m - 225) / 25)); d[i + 3] *= k; } g.putImageData(im, 0, 0); });
    const g = src.getContext("2d"); g.save(); g.globalCompositeOperation = "lighter"; for (const [b, a] of [[H / 260, 0.5], [H / 90, 0.42], [H / 34, 0.4]]) { const f = toile(w, h, k => { k.filter = `blur(${(b / 2).toFixed(1)}px)`; k.drawImage(p, 0, 0); }); g.globalAlpha = a * force; g.drawImage(f, 0, 0, W, H); } g.restore(); };
  const luis = (src, objs) => { const g = src.getContext("2d"), v = new THREE.Vector3(), e = new THREE.Vector3(); g.save(); g.globalCompositeOperation = "lighter"; for (const { o: q, r, c, f } of LUEURS) { let a = q; while (a.parent && a.parent !== sc) a = a.parent; if (!objs.includes(a)) continue; q.getWorldPosition(v); q.getWorldScale(e); const dist = -v.clone().applyMatrix4(cam.matrixWorldInverse).z; if (dist < 0.2) continue; const Rr = r * Math.abs(e.x) / dist / Math.tan(cam.fov * Math.PI / 360) * H / 2; v.project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H, d = g.createRadialGradient(X, Y, 0, X, Y, Rr), k = new THREE.Color(c), h = s => `rgba(${[k.r, k.g, k.b].map(u => enc(u)).join()},${s * f})`; d.addColorStop(0, h(0.42)); d.addColorStop(0.22, h(0.26)); d.addColorStop(0.55, h(0.07)); d.addColorStop(1, h(0)); g.fillStyle = d; g.fillRect(X - Rr, Y - Rr, 2 * Rr, 2 * Rr); } g.restore(); };
  const vues = { ciel: cielDeNuit(W, H, hor, o) }, F = { decor: [0.5, 0.75], nuages: [0.55, 0.8], persos: [0.42, 0.6], avant: [0, 0.4] };
  for (const part of ["decor", "nuages", "persos", "avant"]) {
    const [m, b] = F[part], droit = await rend(part, false); halo(droit, b); sc.updateMatrixWorld(true); luis(droit, sac[part]);
    vues[part] = toile(W, H, g => { if (part === "avant") g.filter = `blur(${H / 420}px)`; else g.filter = "none"; g.imageSmoothingQuality = "high"; g.drawImage(droit, 0, 0); });
    if (m) { const r = await rend(part, true); halo(r, b * 0.6); luis(r, sac[part]); const g = vues[part].getContext("2d"); g.globalCompositeOperation = "destination-over"; g.globalAlpha = m; for (let y = Math.floor(hor * H) - 2; y < H; y += 2) { const t = (y / H - hor) / (1 - hor); g.globalAlpha = Math.max(0, m * (1 - t * 0.55)); g.drawImage(r, 0, y, W, 2, Math.sin(y * 0.11 + Math.sin(y * 0.03) * 3) * H / 700 * (0.3 + t * 2), y, W, 2); } }
  }
  renderer.clippingPlanes = clip; renderer.shadowMap.enabled = sm; renderer.setClearAlpha(al); for (const c of chars) c.dispose(); rt.dispose();
  return vues;
}
const enB64 = async (cv, q) => { const b = await new Promise(r => cv.toBlob(r, "image/webp", q)); return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(",")[1]); f.readAsDataURL(b); }); };
/** Prépare un calque pour le voyage : taille utile, et transparence des halos arrondie (le webp la garde sans perte, elle pèse lourd). */
const leger = (cv, w, pas) => toile(w, Math.round(w * cv.height / cv.width), (g, W, H) => { g.imageSmoothingQuality = "high"; g.drawImage(cv, 0, 0, W, H); const im = g.getImageData(0, 0, W, H), d = im.data; for (let i = 3; i < d.length; i += 4) if (d[i] < 244) d[i] = d[i] < pas ? 0 : Math.round(d[i] / pas) * pas; else d[i] = 255; g.putImageData(im, 0, 0); });
export async function nuitImages(id, renderer, W, H, sortie, plus) {
  const v = await launcherNuit(id, renderer, W, H, plus), out = {};
  if (sortie !== "vue") for (const k in v) out[k] = await enB64(k === "ciel" ? v[k] : leger(v[k], { decor: 1600, nuages: 1600, persos: 2240, avant: 1280 }[k], k === "persos" ? 8 : 6), k === "persos" ? 0.86 : k === "ciel" ? 0.88 : 0.8);
  const [w, h] = sortie === "calques" ? [1920, 1080] : [W, H]; out[sortie === "calques" ? "affiche" : "vue"] = await enB64(toile(w, h, g => { g.imageSmoothingQuality = "high"; for (const k in v) g.drawImage(v[k], 0, 0, w, h); }), 0.86);
  return out;
}
