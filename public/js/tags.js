// Étiquettes qui suivent un point du monde (pseudos des joueurs, noms des objets au sol), dessinées dans l'image 3D.
// En HTML, chaque déplacement obligeait le navigateur à recalculer la page et à repeindre le texte : mesuré dans l'appli PC en
// 1440p sur Ville, quatre pseudos coûtaient un tiers des images par seconde et 80 Mo de mémoire vidéo.
// Ici, chaque texte est peint une seule fois dans une case de texture ; toutes les étiquettes partent en un appel de dessin,
// au pixel près. Avec le moteur WebGPU expérimental (autre canevas), chaque étiquette est un petit canevas HTML.
import * as THREE from "three";
import { gpu } from "./platform.js";
import { settings } from "./settings.js";

const COLS = 2, ROWS = 16, MAX = COLS * ROWS; // joueurs, objets proches et jusqu’à 16 infectés
const W = 256, H = 72, FOOT = 8;              // case en pixels de page ; FOOT : marge sous le bas de l'étiquette (ombre du texte)
const SHADOWS = [["#000", 3, 1], ["rgba(0,0,0,0.8)", 6, 0]];

let fonts = null;
const font = k => (fonts ||= (() => { const s = getComputedStyle(document.documentElement), f = n => s.getPropertyValue(n).trim() || "sans-serif"; return { ui: f("--ui"), display: f("--display") }; })())[k];

/** Une étiquette. line : { t, size, font, weight, color, sp } ; bars : { hp, sh, adren } (vie et bouclier de 0 à 1). */
class Tag {
  constructor(layer) {
    this.layer = layer; this.lines = []; this.bars = null; this.key = ""; this.shown = false; this.opacity = 1; this.x = this.y = 0; this.slot = -1; this.dirty = true; this.el = null;
    if (layer.dom) { this.el = document.createElement("canvas"); this.el.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px`; this.el.hidden = true; layer.root.appendChild(this.el); }
  }
  /** Texte, du haut vers le bas : chaque ligne est une liste de morceaux. Repeint seulement s'il change. */
  text(lines) { const key = JSON.stringify(lines); if (key !== this.key) { this.key = key; this.lines = lines; this.dirty = true; } }
  setBars(hp, sh, adren) {
    const b = this.bars; if (b && b.hp === hp && b.sh === sh && b.adren === adren) return;
    if (!b || this.el || (b.sh > 0) !== (sh > 0)) this.dirty = true; // la barre de bouclier décale le nom
    if (b) { b.hp = hp; b.sh = sh; b.adren = adren; }
    else this.bars = { hp, sh, adren };
  }
  show(on) { if (this.shown !== on) { this.shown = on; if (this.el) this.el.hidden = !on; } }
  /** Bas de l'étiquette, en pixels de page. */
  place(x, y, opacity) {
    if (this.el && (x !== this.x || y !== this.y)) this.el.style.transform = `translate(${x - W / 2}px, ${y - H + FOOT}px)`;
    if (this.el && opacity !== this.opacity) this.el.style.opacity = opacity;
    this.x = x; this.y = y; this.opacity = opacity;
  }
  remove() { this.layer.drop(this); this.el?.remove(); }
}

function paint(g, tag, k) {
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
  if (tag.icons) { tag.icons.paint(g); return; }
  let bottom = H - FOOT - (tag.bars ? (tag.bars.sh > 0 ? 12 : 6 + 2*(tag.infected||0)) : 0);
  for (let i = tag.lines.length - 1; i >= 0; i--) {
    const parts = tag.lines[i]; let total = 0, asc = 0, desc = 0;
    for (const p of parts) {
      g.font = `${p.weight || 600} ${p.size}px ${font(p.font || "ui")}`; g.letterSpacing = (p.sp || 0) + "px";
      const m = g.measureText(p.t); p.w = m.width; total += m.width; asc = Math.max(asc, m.fontBoundingBoxAscent); desc = Math.max(desc, m.fontBoundingBoxDescent);
    }
    const fit = Math.min(1, (W - 14) / total); let x = (W - total * fit) / 2;
    for (const p of parts) {
      g.font = `${p.weight || 600} ${p.size}px ${font(p.font || "ui")}`; g.letterSpacing = (p.sp || 0) + "px"; g.fillStyle = p.color || "#e9edf2";
      for (const [c, blur, dy] of p.glow ? [...SHADOWS, [p.glow, 6, 0]] : SHADOWS) { g.shadowColor = c; g.shadowBlur = blur * k; g.shadowOffsetY = dy * k; g.fillText(p.t, x, bottom - desc, p.w * fit); }
      x += p.w * fit;
    }
    g.shadowColor = "transparent"; bottom -= asc + desc;
  }
  if (tag.el && tag.bars) { // (en WebGL, les barres sont dessinées par le shader : aucune repeinte quand la vie change)
    const bar = (y, v, c) => { g.save(); g.beginPath(); g.roundRect(W / 2 - 30, y, 60, 3, 1.5); g.clip(); g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(W / 2 - 30, y, 60, 3); g.fillStyle = c; g.fillRect(W / 2 - 30, y, 60 * v, 3); g.restore(); };
    bar(H - FOOT - 3, tag.bars.hp, tag.bars.adren ? "#ffe14a" : tag.infected && tag.bars.hp>=.35 ? "#9fdf56" : "#e8504a"); if (tag.bars.sh > 0) bar(H - FOOT - 9, tag.bars.sh, "#4fb6ff");
  }
}

const OVER = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const VS = `uniform vec4 uA[${MAX}]; uniform vec4 uB[${MAX}]; uniform vec2 uView; uniform vec2 uCell;
varying vec2 vUv; varying vec2 vPx; flat varying vec4 vBars; varying float vOp;
void main() {
  vec4 a = uA[gl_InstanceID]; vBars = uB[gl_InstanceID]; vOp = a.w;
  float c = mod(a.z, ${COLS}.0), r = floor(a.z / ${COLS}.0);
  vUv = (vec2(c, r) + position.xy) / vec2(${COLS}.0, ${ROWS}.0);
  vPx = position.xy * vec2(${W}.0, ${H}.0);
  // Une bande de pictogrammes partage une case et le lot des pseudos.
  // Échantillonnage subpixel seulement pour les repères en mouvement.
  vec2 p = (a.xy + position.xy * uCell) / uView;
  if (vBars.w < 0.0) {
    vec2 tile = (vec2(vBars.y, 0.0) + position.xy) * (-vBars.w);
    vUv = (vec2(c,r) + tile / vec2(${W}.0, ${H}.0)) / vec2(${COLS}.0, ${ROWS}.0);
    p = (a.xy + (position.xy - 0.5) * vBars.z) / uView;
  }
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`;
const FS = `uniform sampler2D map; uniform float uPx;
varying vec2 vUv; varying vec2 vPx; flat varying vec4 vBars; varying float vOp;
vec4 bar(vec4 under, float y, float v, vec3 color) {
  float halfWidth = vBars.w > 1.5 ? 46.0 : 30.0;
  float radius = 1.5 + vBars.w;
  vec2 p = vPx - vec2(${W / 2}.0, y + 1.5 - vBars.w);
  vec2 q = vec2(max(abs(p.x) - halfWidth + radius, 0.0), p.y);
  float m = clamp((radius - length(q)) / uPx + 0.5, 0.0, 1.0), f = clamp(((v * 2.0 - 1.0) * halfWidth - p.x) / uPx + 0.5, 0.0, 1.0);
  vec4 top = mix(vec4(0.0, 0.0, 0.0, 0.5), vec4(color, 1.0), f) * m;
  return top + under * (1.0 - top.a);
}
void main() {
  vec4 c = texture2D(map, vUv);
  if (vBars.x >= 0.0) {
    vec3 color = vBars.z > 0.5 ? vec3(1.0, 0.882, 0.29) : vec3(0.91, 0.314, 0.29);
    if (vBars.w > 0.5 && vBars.z < 0.5) {
      float t = clamp(vPx.x / 64.0 - 1.5, 0.0, 1.0);
      color = vBars.x < 0.35 ? mix(vec3(1.0,0.23,0.16),vec3(1.0,0.54,0.29),t)
        : mix(vec3(0.435,0.816,0.29),vec3(0.784,0.941,0.416),t);
    }
    c = bar(c, ${H - FOOT - 3}.0, vBars.x, color);
    if (vBars.y > 0.0) c = bar(c, ${H - FOOT - 9}.0, vBars.y, vec3(0.31, 0.714, 1.0));
  }
  gl_FragColor = c * vOp;
}`;

export class TagLayer {
  constructor(renderer, root) {
    this.renderer = renderer; this.root = root; this.dom = gpu.launcher?.api === "webgpu"; this.tags = new Set(); this.used = new Array(MAX).fill(null);
    this.cw = this.ch = 0; this.k = 0; this.size = new THREE.Vector2(); this.at = new THREE.Vector2();
    if (this.dom) return;
    const geo = this.geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const four = () => Array.from({ length: MAX }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, uA: { value: four() }, uB: { value: four() }, uView: { value: new THREE.Vector2() }, uCell: { value: new THREE.Vector2() }, uPx: { value: 1 } }, vertexShader: VS, fragmentShader: FS, ...OVER });
    const mesh = this.mesh = new THREE.Mesh(geo, this.mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.numbers = new NumberLayer(geo); this.scene.add(mesh, this.numbers.mesh); this.cam = new THREE.Camera(); this.cam.matrixWorldAutoUpdate = false;
    this.canvas = document.createElement("canvas"); this.g = this.canvas.getContext("2d", { willReadFrequently: true }); this.cell = new THREE.Texture(this.canvas); this.atlas = null;
  }
  add() { const t = new Tag(this); this.tags.add(t); return t; }
  drop(t) { this.tags.delete(t); if (t.slot >= 0) this.used[t.slot] = null; t.slot = -1; }
  /** Taille des cases : celle de l'image rendue, pour des textes au pixel près. Image très réduite (modes performance) : texte agrandi pour rester lisible. */
  fit(k, zoom) {
    const cw = Math.round(W * k * zoom), ch = Math.round(H * k * zoom);
    if (cw === this.cw && ch === this.ch) return;
    this.cw = this.canvas.width = cw; this.ch = this.canvas.height = ch; this.k = k * zoom;
    this.atlas?.dispose(); const w = cw * COLS, h = ch * ROWS, t = this.atlas = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h);
    t.premultiplyAlpha = true; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.mat.uniforms.map.value = t; this.mat.uniforms.uCell.value.set(cw, ch); this.mat.uniforms.uPx.value = 1 / this.k;
    for (const x of this.tags) x.dirty = true;
  }
  /** Après la scène (et les effets avancés) : un appel de dessin par-dessus l'image. */
  draw() {
    if (this.dom) {
      for (const t of this.tags) if (t.shown && t.dirty) { const k = devicePixelRatio; t.dirty = false; t.el.width = Math.round(W * k); t.el.height = Math.round(H * k); paint(t.el.getContext("2d"), t, k); }
      return;
    }
    if (!this.tags.size && !this.numbers.items.size) return;
    const R = this.renderer, U = this.mat.uniforms, k = this.ratio = R.getPixelRatio(), zoom = Math.max(1, 0.62 / k); let n = 0;
    R.getDrawingBufferSize(this.size);
    for (const t of this.tags) {
      if (!t.shown || n >= MAX) continue;
      if (!n) this.fit(k, zoom);
      if (t.slot < 0) {
        let s = this.used.indexOf(null); if (s < 0) { s = this.used.findIndex(o => !o.shown); if (s < 0) continue; this.used[s].slot = -1; this.used[s].dirty = true; }
        this.used[s] = t; t.slot = s; t.dirty = true;
      }
      if (t.slot < 0) continue;
      if (t.dirty) { t.dirty = false; paint(this.g, t, this.k); this.at.set((t.slot % COLS) * this.cw, Math.floor(t.slot / COLS) * this.ch); R.copyTextureToTexture(this.cell, this.atlas, null, this.at); }
      if (t.icons) {
        const { visible, tile } = t.icons;
        for (let i = 0; i < visible.length && n < MAX; i++, n++) {
          const p = visible[i];
          U.uA.value[n].set(p.x * k, p.y * k, t.slot, p.opacity);
          U.uB.value[n].set(-1, p.icon, p.size * k, -tile);
        }
        continue;
      }
      U.uA.value[n].set(Math.round(t.x * this.ratio - this.cw / 2), Math.round(t.y * this.ratio + FOOT * this.k - this.ch), t.slot, t.opacity);
      const b = t.bars; U.uB.value[n].set(b ? b.hp : -1, b ? b.sh : 0, b?.adren ? 1 : 0, t.infected||0); n++;
    }
    this.mesh.visible = n > 0; if (!this.numbers.update(k, zoom, this.size) && !n) return;
    this.geo.instanceCount = n; U.uView.value.copy(this.size);
    const { autoClear, info } = R, reset = info.autoReset; R.autoClear = info.autoReset = false; R.setRenderTarget(null);
    try { R.render(this.scene, this.cam); } finally { R.autoClear = autoClear; info.autoReset = reset; }
  }
  dispose() { for (const t of [...this.tags]) t.remove(); if (!this.dom) { this.atlas?.dispose(); this.cell.dispose(); this.numbers.dispose(); this.geo.dispose(); this.mat.dispose(); } }
}

// ---------- Chiffres de dégâts ----------
// Dix chiffres en trois styles, peints une fois (ombre et couleur dans deux cases : l'ombre d'un chiffre ne salit pas son voisin),
// puis tous les nombres visibles en un appel de dessin. Mêmes tailles, couleurs et mouvements que l'ancienne version HTML.
const STYLES = [{ size: 26, color: "#fff", glow: ["rgba(255,60,60,0.8)", 10] }, { size: 34, color: "#fff", glow: ["rgba(255,60,60,0.8)", 10] }, { size: 36, color: "#ffd84a", glow: ["rgba(255,200,0,0.9)", 12] }];
const GW = 52, GH = 76, BIG = 1.25, CAP = 512; // case d'un chiffre en pixels de page, finesse (les chiffres grossissent jusqu'à 1,5)
const FLOAT = [.2, 1.5, -.3, .9, -1.7], DCH = [.18, 1.45, -.25, .9, -1.6]; // fin du rebond, puis taille et hauteur (en lignes) au départ, au rebond et à la fin
const bez = p => { let t = p; for (let i = 0; i < 5; i++) { const u = 1 - t, x = 1.74 * u * t * t + t * t * t - p, d = 3.48 * u * t - 1.74 * t * t + 3 * t * t; if (Math.abs(d) < 1e-5) break; t = Math.min(1, Math.max(0, t - x / d)); } return 3 * (1 - t) * t * t + t * t * t; }; // ease-out du CSS
const NVS = `attribute vec4 iPos; attribute vec2 iTile; uniform vec2 uView; uniform vec2 uGlyph; varying vec2 vUv; varying float vOp;
void main() { vUv = (iTile + position.xy) / vec2(20.0, 3.0); vOp = iPos.w; vec2 p = (iPos.xy + (position.xy - 0.5) * uGlyph * iPos.z) / uView; gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0); }`;
const NFS = `uniform sampler2D map; varying vec2 vUv; varying float vOp; void main() { gl_FragColor = texture2D(map, vUv) * vOp; }`;

class NumberLayer {
  constructor(quad) {
    this.items = new Set(); this.k = 0; this.canvas = document.createElement("canvas"); this.g = this.canvas.getContext("2d", { willReadFrequently: true }); this.wide = [];
    const geo = this.geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", quad.attributes.position); geo.setIndex(quad.index);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage); this.tile = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("iPos", this.pos); geo.setAttribute("iTile", this.tile);
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, uView: { value: new THREE.Vector2() }, uGlyph: { value: new THREE.Vector2() } }, vertexShader: NVS, fragmentShader: NFS, ...OVER });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 1;
  }
  /** style : 0 normal, 1 gros, 2 tête ; dch : mouvement de la Décharge. Rend l'objet à déplacer (x, y en pixels de page) ou à relancer (t0). */
  add(value, style, x, y, dch = false) { const o = { text: String(value), style, x, y, dch, t0: performance.now(), life: settings.uiAnim === false ? 350 : 900 }; this.items.add(o); return o; }
  paint(k) {
    this.k = k; const s = k * BIG, w = Math.round(GW * s), h = Math.round(GH * s), c = this.canvas, g = this.g; c.width = w * 20; c.height = h * 3;
    STYLES.forEach((S, r) => {
      for (let i = 0; i < 20; i++) {
        const d = String(i % 10); g.save(); g.beginPath(); g.rect(i * w, r * h, w, h); g.clip(); g.setTransform(s, 0, 0, s, i * w, r * h);
        g.font = `700 ${S.size}px ${font("display")}`; g.textAlign = "center"; g.textBaseline = "alphabetic"; const m = g.measureText(d);
        if (i < 10) this.wide[r * 10 + i] = m.width; S.line = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
        const y = GH / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2; g.fillStyle = S.color;
        if (i < 10) for (const [col, blur, dy] of [["#000", 4, 2], [S.glow[0], S.glow[1], 0]]) { g.shadowColor = col; g.shadowBlur = blur * s; g.shadowOffsetX = 4000; g.shadowOffsetY = dy * s; g.fillText(d, GW / 2 - 4000 / s, y); } // ombre seule : le chiffre est dessiné hors de la case
        else g.fillText(d, GW / 2, y);
        g.restore();
      }
    });
    this.tex?.dispose(); const t = this.tex = new THREE.CanvasTexture(c); t.flipY = false; t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; this.mat.uniforms.map.value = t; this.mat.uniforms.uGlyph.value.set(GW * k, GH * k);
  }
  /** Remplit les tampons ; rend le nombre de cases à dessiner. */
  update(k, zoom, size) {
    if (!this.items.size) { this.mesh.visible = false; return 0; }
    if (this.k !== k * zoom) this.paint(k * zoom);
    const now = performance.now(), P = this.pos.array, T = this.tile.array; let n = 0;
    for (const o of this.items) {
      const p = (now - o.t0) / o.life; if (p >= 1) { this.items.delete(o); continue; }
      const S = STYLES[o.style]; let scale = 1, ty = 0, op = 1;
      if (o.life === 900) {
        const [cut, s0, y1, s2, y2] = o.dch ? DCH : FLOAT, early = p < cut, e = bez(early ? p / cut : (p - cut) / (1 - cut));
        op = 1 - bez(p); scale = early ? s0 + (1 - s0) * e : 1 + (s2 - 1) * e; ty = early ? y1 * e : y1 + (y2 - y1) * e;
      }
      let w = 0; for (const c of o.text) w += this.wide[o.style * 10 + +c] || 0;
      for (const shade of [0, 10]) {
        let x = -w / 2;
        for (const c of o.text) {
          const a = this.wide[o.style * 10 + +c]; if (a === undefined || n >= CAP) continue;
          P[n * 4] = (o.x + (x + a / 2) * scale * zoom) * k; P[n * 4 + 1] = (o.y + ty * S.line * zoom) * k; P[n * 4 + 2] = scale; P[n * 4 + 3] = op;
          T[n * 2] = +c + shade; T[n * 2 + 1] = o.style; n++; x += a;
        }
      }
    }
    this.mesh.visible = n > 0; this.geo.instanceCount = n; this.mat.uniforms.uView.value.copy(size);
    for (const a of [this.pos, this.tile]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    return n;
  }
  dispose() { this.items.clear(); this.tex?.dispose(); this.geo.dispose(); this.mat.dispose(); }
}

/** Lignes d'un pseudo. */
export const nameLines = (name, side, spotted) => [...(spotted ? [[{ t: "📡", size: 13, color: "#ff5a4a", glow: "rgba(255,60,40,0.9)" }]] : []),
  [{ t: name || " ", size: 13, color: side === "ally" ? "#6fc8ff" : side === "enemy" ? "#ff6a5a" : spotted ? "#ff5a4a" : undefined, glow: spotted ? "rgba(255,60,40,0.9)" : undefined }]];
/** Lignes d'un objet au sol : nom (et quantité), puis rareté. */
export const itemLines = (name, n, color, rarity) => [[{ t: name, size: 15, weight: 700, font: "display", color, sp: 1 }], [...(n > 1 ? [{ t: `×${n} `, size: 12 }] : []), { t: rarity, size: 11, color, sp: 1 }]];
