// Étiquettes qui suivent un point du monde (pseudos des joueurs, noms des objets au sol), dessinées dans l'image 3D.
// En HTML, chaque déplacement obligeait le navigateur à recalculer la page et à repeindre le texte : mesuré dans l'appli PC en
// 1440p sur Ville, quatre pseudos coûtaient un tiers des images par seconde et 80 Mo de mémoire vidéo.
// Ici, chaque texte est peint une seule fois, dans un ouvrier (tagPainter.js), puis rangé dans une case de texture ; toutes les étiquettes partent en un appel de dessin,
// au pixel près. Avec le moteur WebGPU expérimental (autre canevas), chaque étiquette est un petit canevas HTML.
import * as THREE from "three";
import { gpu } from "./platform.js";
import { settings } from "./settings.js";
import { Atelier } from "./tagPainter.js";

const COLS = 2, ROWS = 16, MAX = COLS * ROWS; // joueurs, objets proches et jusqu’à 16 infectés
const W = 256, H = 72, FOOT = 8;              // case en pixels de page ; FOOT : marge sous le bas de l'étiquette (ombre du texte)

let fonts = null;
const font = k => (fonts ||= (() => { const s = getComputedStyle(document.documentElement), f = n => s.getPropertyValue(n).trim() || "sans-serif"; return { ui: f("--ui"), display: f("--display") }; })())[k];

/** Une étiquette. line : { t, size, font, weight, color, sp } ; bars : { hp, sh, adren } (vie et bouclier de 0 à 1). */
class Tag {
  constructor(layer) {
    this.layer = layer; this.lines = []; this.bars = null; this.key = ""; this.shown = false; this.opacity = 1; this.x = this.y = 0; this.slot = -1; this.dirty = true; this.el = null;
    this.busy = this.fresh = this.up = false; this.px = null; this.pxk = 0; // demande en cours, pixels à envoyer, case remplie, pixels reçus et leur finesse
    this.recu = r => { this.busy = false; this.px = r.px; this.pxk = r.k; this.fresh = true; };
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

/** Moteur WebGPU seulement : étiquette peinte dans son propre canevas. */
function paint(g, tag, k) {
  atelier.P.etiquette(g, tag, k, familles());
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
    this.want = 0; this.atlas = null; this.relire = () => { for (const t of this.tags) t.dirty = true; this.numbers.demande(this.numbers.want); };
    atelier.surPolices.add(this.relire); this.resize(this.finesse()); this.swap(); // atlas et chiffres prêts dès le chargement
  }
  add() { const t = new Tag(this); this.tags.add(t); return t; }
  drop(t) { this.tags.delete(t); if (t.slot >= 0) this.used[t.slot] = null; t.slot = -1; t.up = false; }
  /** Finesse des cases : celle de l'image rendue, pour des textes au pixel près. Image très réduite (modes performance) : texte agrandi pour rester lisible. */
  finesse() { const k = this.ratio = this.renderer.getPixelRatio(); this.zoom = Math.max(1, 0.62 / k); return k * this.zoom; }
  /** Nouvelle finesse : tout est redemandé, l'ancien atlas sert jusqu'à l'arrivée des nouveaux textes. */
  resize(k) { this.want = k; for (const t of this.tags) t.dirty = true; this.numbers.demande(k); }
  swap() {
    this.k = this.want; const cw = this.cw = Math.round(W * this.k), ch = this.ch = Math.round(H * this.k);
    this.atlas?.dispose(); const t = this.atlas = new THREE.DataTexture(null, cw * COLS, ch * ROWS); t.source.dataReady = false; // place réservée, remplie case par case
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.renderer.initTexture(t);
    this.mat.uniforms.map.value = t; this.mat.uniforms.uCell.value.set(cw, ch); this.mat.uniforms.uPx.value = 1 / this.k;
    for (const x of this.tags) { x.up = false; x.fresh = true; }
  }
  ask(t) {
    t.dirty = false; t.busy = true;
    const i = t.icons; atelier.demande(i ? { k: this.want, icons: { code: i.code, table: i.table, step: i.tile } } : { k: this.want, fam: familles(), lines: t.lines, bars: t.bars && { sh: t.bars.sh }, infected: t.infected || 0 }, t.recu, i?.dessin);
  }
  /** Envoi d'un tableau de pixels dans une case : aucune relecture, donc aucune attente. */
  upload(t) {
    const R = this.renderer, gl = R.getContext(); t.fresh = false; t.up = true;
    R.state.activeTexture(gl.TEXTURE0); R.state.bindTexture(gl.TEXTURE_2D, R.properties.get(this.atlas).__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (t.slot % COLS) * this.cw, Math.floor(t.slot / COLS) * this.ch, this.cw, this.ch, gl.RGBA, gl.UNSIGNED_BYTE, t.px);
  }
  /** Après la scène (et les effets avancés) : un appel de dessin par-dessus l'image. */
  draw() {
    if (this.dom) {
      for (const t of this.tags) if (t.shown && t.dirty) { const k = devicePixelRatio; t.dirty = false; t.el.width = Math.round(W * k); t.el.height = Math.round(H * k); paint(t.el.getContext("2d"), t, k); }
      return;
    }
    if (!this.tags.size && !this.numbers.items.size) return;
    const R = this.renderer, U = this.mat.uniforms, fin = this.finesse(), k = this.ratio, zoom = this.zoom; let n = 0;
    if (fin !== this.want) this.resize(fin);
    if (this.want !== this.k) { let pret = true; for (const t of this.tags) if (t.shown && t.pxk !== this.want) { pret = false; break; } if (pret) this.swap(); }
    if (atelier.attente.size) atelier.veille(performance.now());
    R.getDrawingBufferSize(this.size);
    for (const t of this.tags) {
      if (t.dirty && !t.busy) this.ask(t);
      if (!t.shown || n >= MAX || !t.px) continue; // pas encore peinte (quelques millisecondes, la toute première fois)
      if (t.slot < 0) {
        let s = this.used.indexOf(null); if (s < 0) { s = this.used.findIndex(o => !o.shown); if (s < 0) continue; this.used[s].slot = -1; this.used[s].up = false; }
        this.used[s] = t; t.slot = s; t.fresh = true;
      }
      if (t.slot < 0) continue;
      if (t.fresh && t.pxk === this.k) this.upload(t);
      if (!t.up) continue;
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
  dispose() { for (const t of [...this.tags]) t.remove(); if (!this.dom) { atelier.surPolices.delete(this.relire); this.atlas?.dispose(); this.numbers.dispose(); this.geo.dispose(); this.mat.dispose(); } }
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

const familles = () => ({ ui: font("ui"), display: font("display") });
const atelier = new Atelier(W, H, FOOT, GW, GH, BIG, STYLES); // prêt dès le menu

class NumberLayer {
  constructor(quad) {
    this.items = new Set(); this.k = this.want = 0; this.tex = null; this.wide = new Array(30).fill(0); this.line = [0, 0, 0];
    const geo = this.geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", quad.attributes.position); geo.setIndex(quad.index);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage); this.tile = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("iPos", this.pos); geo.setAttribute("iTile", this.tile);
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, uView: { value: new THREE.Vector2() }, uGlyph: { value: new THREE.Vector2() } }, vertexShader: NVS, fragmentShader: NFS, ...OVER });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 1;
  }
  /** style : 0 normal, 1 gros, 2 tête ; dch : mouvement de la Décharge. Rend l'objet à déplacer (x, y en pixels de page) ou à relancer (t0). */
  add(value, style, x, y, dch = false) { const o = { text: String(value), style, x, y, dch, t0: performance.now(), life: settings.uiAnim === false ? 350 : 900 }; this.items.add(o); return o; }
  /** Planche des chiffres, peinte dans l'ouvrier ; l'ancienne sert jusqu'à son arrivée. */
  demande(k) { this.want = k; atelier.demande({ chiffres: true, k, fam: familles() }, r => { if (r.k === this.want && !this.fini) this.recu(r); }); }
  recu(r) {
    this.k = r.k; this.wide = r.plus.wide; this.line = r.plus.line; this.tex?.dispose();
    const t = this.tex = new THREE.DataTexture(r.px, r.w, r.h); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.mat.uniforms.map.value = t; this.mat.uniforms.uGlyph.value.set(GW * r.k, GH * r.k);
  }
  /** Remplit les tampons ; rend le nombre de cases à dessiner. */
  update(k, zoom, size) {
    if (!this.items.size) { this.mesh.visible = false; return 0; }
    const now = performance.now(), P = this.pos.array, T = this.tile.array; let n = 0;
    for (const o of this.items) {
      const p = (now - o.t0) / o.life; if (p >= 1) { this.items.delete(o); continue; }
      let scale = 1, ty = 0, op = 1;
      if (o.life === 900) {
        const [cut, s0, y1, s2, y2] = o.dch ? DCH : FLOAT, early = p < cut, e = bez(early ? p / cut : (p - cut) / (1 - cut));
        op = 1 - bez(p); scale = early ? s0 + (1 - s0) * e : 1 + (s2 - 1) * e; ty = early ? y1 * e : y1 + (y2 - y1) * e;
      }
      let w = 0; for (const c of o.text) w += this.wide[o.style * 10 + +c] || 0;
      for (const shade of [0, 10]) {
        let x = -w / 2;
        for (const c of o.text) {
          const a = this.wide[o.style * 10 + +c]; if (a === undefined || n >= CAP) continue;
          P[n * 4] = (o.x + (x + a / 2) * scale * zoom) * k; P[n * 4 + 1] = (o.y + ty * this.line[o.style] * zoom) * k; P[n * 4 + 2] = scale; P[n * 4 + 3] = op;
          T[n * 2] = +c + shade; T[n * 2 + 1] = o.style; n++; x += a;
        }
      }
    }
    this.mesh.visible = n > 0; this.geo.instanceCount = n; this.mat.uniforms.uView.value.copy(size);
    for (const a of [this.pos, this.tile]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    return n;
  }
  dispose() { this.fini = true; this.items.clear(); this.tex?.dispose(); this.geo.dispose(); this.mat.dispose(); }
}

/** Lignes d'un pseudo. */
export const nameLines = (name, side, spotted) => [...(spotted ? [[{ t: "📡", size: 13, color: "#ff5a4a", glow: "rgba(255,60,40,0.9)" }]] : []),
  [{ t: name || " ", size: 13, color: side === "ally" ? "#6fc8ff" : side === "enemy" ? "#ff6a5a" : spotted ? "#ff5a4a" : undefined, glow: spotted ? "rgba(255,60,40,0.9)" : undefined }]];
/** Lignes d'un objet au sol : nom (et quantité), puis rareté. */
export const itemLines = (name, n, color, rarity) => [[{ t: name, size: 15, weight: 700, font: "display", color, sp: 1 }], [...(n > 1 ? [{ t: `×${n} `, size: 12 }] : []), { t: rarity, size: 11, color, sp: 1 }]];
