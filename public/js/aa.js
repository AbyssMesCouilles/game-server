// Anticrénelage changeable en direct. L'image de la scène est dessinée dans une cible à part, avec exactement les mêmes
// shaders et les mêmes couleurs que l'écran (cible « XR » de three.js : tons et sRGB appliqués pendant le dessin), puis
// une ou deux passes la recopient à l'écran : FXAA, SMAA, FSR 1 (agrandir puis affiner) ou simple copie (MSAA).
// Quand le canevas fait déjà ce qui est demandé (MSAA ×4 choisi au lancement, ou rien), aucune passe : coût nul.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";

const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const mat = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
const COPY = "uniform sampler2D tDiffuse; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.); }";

// FXAA : seuils de contraste (absolu, relatif) et lissage des détails fins
const FXAA = { low: [0.0833, 0.166, 0.4], medium: [0.0312, 0.1, 0.75], high: [0.0312, 0.063, 1] };
// SMAA : seuil de détection des bords et longueur de recherche le long d'un bord
const SMAA = { low: ["0.15", "4"], medium: ["0.1", "8"], high: ["0.05", "32"] };

// FSR 1 (AMD FidelityFX Super Resolution, licence MIT), réécrit en GLSL : EASU agrandit en suivant le sens des bords.
const EASU = `
uniform sampler2D tDiffuse; uniform vec2 inSize, outSize;
vec3 T(ivec2 p) { return texelFetch(tDiffuse, clamp(p, ivec2(0), ivec2(inSize) - 1), 0).rgb; }
float L(vec3 c) { return c.g + 0.5 * (c.r + c.b); }
void edge(inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e) {
  float dx = d - b, dy = e - a;
  float lx = clamp(abs(dx) / max(max(abs(d - c), abs(c - b)), 1e-5), 0., 1.);
  float ly = clamp(abs(dy) / max(max(abs(e - c), abs(c - a)), 1e-5), 0., 1.);
  dir += vec2(dx, dy) * w; len += (lx * lx + ly * ly) * w;
}
void tap(inout vec3 sum, inout float tot, vec2 off, vec2 dir, vec2 len, float lob, float clp, vec3 c) {
  vec2 v = vec2(dot(off, dir), dot(off, vec2(-dir.y, dir.x))) * len;
  float d2 = min(dot(v, v), clp), wb = 0.4 * d2 - 1., wa = lob * d2 - 1.;
  float w = (1.5625 * wb * wb - 0.5625) * wa * wa;
  sum += c * w; tot += w;
}
void main() {
  vec2 pp = gl_FragCoord.xy * inSize / outSize - 0.5, fp = floor(pp); pp -= fp; ivec2 p = ivec2(fp);
  vec3 b = T(p + ivec2(0, -1)), c = T(p + ivec2(1, -1)), e = T(p + ivec2(-1, 0)), f = T(p), g = T(p + ivec2(1, 0)), h = T(p + ivec2(2, 0));
  vec3 i = T(p + ivec2(-1, 1)), j = T(p + ivec2(0, 1)), k = T(p + ivec2(1, 1)), l = T(p + ivec2(2, 1)), n = T(p + ivec2(0, 2)), o = T(p + ivec2(1, 2));
  float bL = L(b), cL = L(c), eL = L(e), fL = L(f), gL = L(g), hL = L(h), iL = L(i), jL = L(j), kL = L(k), lL = L(l), nL = L(n), oL = L(o);
  vec2 dir = vec2(0.); float len = 0.;
  edge(dir, len, (1. - pp.x) * (1. - pp.y), bL, eL, fL, gL, jL);
  edge(dir, len, pp.x * (1. - pp.y), cL, fL, gL, hL, kL);
  edge(dir, len, (1. - pp.x) * pp.y, fL, iL, jL, kL, nL);
  edge(dir, len, pp.x * pp.y, gL, jL, kL, lL, oL);
  float r = dot(dir, dir); dir = r < 1. / 32768. ? vec2(1., 0.) : dir * inversesqrt(r);
  len *= 0.5; len *= len;
  float stretch = 1. / max(abs(dir.x), abs(dir.y));
  vec2 len2 = vec2(1. + (stretch - 1.) * len, 1. - 0.5 * len);
  float lob = 0.5 - 0.29 * len, clp = 1. / lob, tot = 0.; vec3 sum = vec3(0.);
  #define TAP(x, y, col) tap(sum, tot, vec2(x, y) - pp, dir, len2, lob, clp, col);
  TAP(0., -1., b) TAP(1., -1., c) TAP(-1., 0., e) TAP(0., 0., f) TAP(1., 0., g) TAP(2., 0., h)
  TAP(-1., 1., i) TAP(0., 1., j) TAP(1., 1., k) TAP(2., 1., l) TAP(0., 2., n) TAP(1., 2., o)
  gl_FragColor = vec4(clamp(sum / tot, min(min(f, g), min(j, k)), max(max(f, g), max(j, k))), 1.);
}`;
// RCAS affine sans créer de halo.
const RCAS = `
uniform sampler2D tDiffuse;
vec3 T(ivec2 p) { return texelFetch(tDiffuse, clamp(p, ivec2(0), textureSize(tDiffuse, 0) - 1), 0).rgb; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 b = T(p + ivec2(0, -1)), d = T(p + ivec2(-1, 0)), e = T(p), f = T(p + ivec2(1, 0)), h = T(p + ivec2(0, 1));
  vec3 mn = min(min(b, d), min(f, h)), mx = max(max(b, d), max(f, h));
  vec3 lo = min(mn, e) / (4. * mx + 1e-4), hi = (1. - max(mx, e)) / min(4. * mn - 4., vec3(-1e-4)), lb = max(-lo, hi);
  float lobe = max(-0.1875, min(max(lb.r, max(lb.g, lb.b)), 0.)) * 0.87;
  gl_FragColor = vec4((lobe * (b + d + f + h) + e) / (4. * lobe + 1.), 1.);
}`;

// MSAA : l'image multi-échantillons est résolue droit dans la toile (une seule opération de la carte graphique). Avant, elle
// était résolue dans une texture, couleur ET profondeur, puis recopiée par un shader : 73 µs par image en 1440p au lieu de 12.
// Même image au pixel près. La profondeur résolue ne servait à personne.
let directOk = true; // faux si la toile du pilote refuse la copie (formats différents) : retour au chemin par texture
const DROP = [0x8CE0, 0x8D00]; // COLOR_ATTACHMENT0, DEPTH_ATTACHMENT : contenu inutile une fois l'image montrée

export const aa = {
  on: false, key: "", scale: 1, rt: null, quad: null, passes: null, toCanvas: false, checked: false,
  /** o : { mode, level, samples } (voir aaOf), scale : part du canevas calculée en 3D, hdr : effets avancés actifs. */
  configure(renderer, o, scale, hdr) {
    const gl = renderer.getContext(), canvas = gl.getContextAttributes()?.antialias ? 4 : 0, max = gl.getParameter(gl.MAX_SAMPLES);
    const samples = o.mode === "msaa" ? Math.min(o.samples, max) : o.mode === "fsr" ? Math.min(4, max) : 0;
    const pass = o.mode === "fxaa" || o.mode === "smaa" || o.mode === "fsr";
    // les effets avancés anticrènellent leur propre image ; sinon le canevas suffit s'il correspond déjà
    const on = pass || (!hdr && samples !== canvas), key = on ? [o.mode, o.level, samples, hdr].join() : "";
    this.renderer = renderer; this.scale = scale;
    if (key === this.key) return;
    this.dispose(); this.key = key; this.on = on; if (!on) return;
    this.quad = new FullScreenQuad();
    // RGBA8 imposé : sinon la texture serait en sRGB et le tampon multi-échantillons non, et la copie de l'un vers l'autre échouerait (écran noir)
    this.rt = new THREE.WebGLRenderTarget(4, 4, { internalFormat: "RGBA8", samples: hdr ? 0 : samples, depthBuffer: !hdr, resolveDepthBuffer: false, colorSpace: renderer.outputColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    this.rt.isXRRenderTarget = true;
    // seulement avec un canevas ordinaire (déjà anticrénelé, il refuserait la copie) ; la taille est vérifiée par target()
    this.toCanvas = o.mode === "msaa" && !hdr && samples > 0 && !canvas; this.checked = false;
    const src = { value: this.rt.texture };
    if (o.mode === "fxaa") {
      let f = FXAAShader.fragmentShader; const v = FXAA[o.level];
      for (const [name, x] of [["_ContrastThreshold = 0.0312", v[0]], ["_RelativeThreshold = 0.063", v[1]], ["_SubpixelBlending = 1.0", v[2]]]) f = f.replace(name, name.split(" ")[0] + " = " + Number(x).toFixed(4));
      this.passes = [mat(f, { tDiffuse: src, resolution: { value: new THREE.Vector2() } })];
    } else if (o.mode === "smaa") {
      const s = this.smaa = new SMAAPass(4, 4); s.renderToScreen = true; const [th, steps] = SMAA[o.level];
      s.materialEdges.defines.SMAA_THRESHOLD = th; s.materialWeights.defines.SMAA_MAX_SEARCH_STEPS = steps;
      for (const m of [s.materialEdges, s.materialWeights, s.materialBlend]) { m.depthTest = m.depthWrite = false; m.toneMapped = false; }
      this.passes = [];
    } else if (o.mode === "fsr") {
      this.up = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
      this.passes = [mat(EASU, { tDiffuse: src, inSize: { value: new THREE.Vector2() }, outSize: { value: new THREE.Vector2() } }), mat(RCAS, { tDiffuse: { value: this.up.texture } })];
    } else this.passes = [mat(COPY, { tDiffuse: src })];
    this.w = this.h = this.iw = this.ih = 0;
    // compilés tout de suite, en parallèle : pas d'à-coup au premier affichage
    if (renderer.compileAsync) {
      const sc = new THREE.Scene(), geo = new THREE.PlaneGeometry(2, 2);
      for (const m of [...this.passes, ...(this.smaa ? [this.smaa.materialEdges, this.smaa.materialWeights, this.smaa.materialBlend] : [])]) sc.add(new THREE.Mesh(geo, m));
      renderer.compileAsync(sc, new THREE.Camera()).catch(() => {}).finally(() => geo.dispose());
    }
  },
  /** Cible de la scène, à la bonne taille pour un canevas de w × h pixels. */
  target(w, h) {
    const iw = Math.max(1, Math.round(w * this.scale)), ih = Math.max(1, Math.round(h * this.scale));
    if (iw !== this.iw || ih !== this.ih) { this.iw = iw; this.ih = ih; this.rt.setSize(iw, ih); }
    if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.up?.setSize(w, h); this.smaa?.setSize(w, h); }
    // décidé avant le dessin : three-patches.js (19) laisse alors les échantillons à direct(), sans les fondre dans la texture
    this.rt.directOut = this.toCanvas && directOk && iw === w && ih === h;
    return this.rt;
  },
  /** Résout l'image multi-échantillons droit dans la toile. Faux si le pilote refuse : finish() la recopie alors comme avant. */
  direct() {
    const r = this.renderer, gl = r.getContext(), st = r.state, P = r.properties.get(this.rt), from = P.__webglMultisampledFramebuffer;
    if (!from) return false; // rien n'a été dessiné (carte graphique perdue)
    if (!this.checked) for (let i = 0; i < 8 && gl.getError(); i++);
    r.setRenderTarget(null);
    st.bindFramebuffer(gl.READ_FRAMEBUFFER, from); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // vérifié une seule fois par réglage : lire l'erreur attend la carte graphique
    if (!this.checked) {
      this.checked = true;
      if (gl.getError()) {
        // refusée : l'image, encore intacte, passe par la texture dès cette image-ci, et pour toute la session
        directOk = false; st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.__webglFramebuffer);
        gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        st.bindFramebuffer(gl.READ_FRAMEBUFFER, null); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        return false;
      }
    }
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, DROP);
    st.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    return true;
  },
  /** Recopie la scène à l'écran avec la méthode choisie. */
  finish() {
    if (this.rt.directOut && this.direct()) return;
    const r = this.renderer, P = this.passes, q = this.quad, clear = r.autoClear;
    r.autoClear = false;
    if (this.smaa) this.smaa.render(r, null, this.rt);
    else {
      if (this.up) { const u = P[0].uniforms; u.inSize.value.set(this.iw, this.ih); u.outSize.value.set(this.w, this.h); q.material = P[0]; r.setRenderTarget(this.up); q.render(r); }
      else P[0].uniforms.resolution?.value.set(1 / this.iw, 1 / this.ih);
      q.material = P[P.length - 1]; r.setRenderTarget(null); q.render(r);
    }
    r.setRenderTarget(null); r.autoClear = clear;
  },
  dispose() {
    this.rt?.dispose(); this.up?.dispose(); this.smaa?.dispose(); this.quad?.dispose(); for (const m of this.passes || []) m.dispose();
    this.rt = this.up = this.smaa = this.quad = this.passes = null; this.on = false; this.key = "";
  },
};
