// Effets avancés (désactivés par défaut, pour les PC puissants), en une chaîne légère faite sur mesure :
// - occlusion ambiante GTAO calculée depuis la profondeur déjà rendue (aucun second rendu de la scène), en demi-résolution
// - ombres de contact : rayons lancés dans l'image vers le soleil (petits détails que la carte d'ombres ne voit pas)
// - sol mouillé (cartes de pluie) : reflets par rayons lancés dans l'image, flaques avec ronds de pluie, rien sous les toits
// - halo lumineux en cascade (13 + 9 échantillons par niveau), reflets d'objectif (lens flare), rayons de soleil
// Tout est assemblé en UNE passe finale (tonalité et couleurs comprises). Rien n'est créé tant que c'est coupé.
// Avant : GTAO de three.js redessinait toute la scène pour ses normales et parcourait chaque objet à chaque image
// (pics de 12 à 23 ms sous la pluie) ; ici le coût ne dépend plus que du nombre de pixels.
import * as THREE from "three";
import { basicRender } from "./basicRender.js";
import { aa } from "./aa.js";
import { compactOn } from "./settings.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { generateMagicSquareNoise } from "three/addons/shaders/GTAOShader.js";

// occlusion : [échantillons, rayon (m)] · ombres de contact : [pas, longueur (m)] · reflets : [pas]
const AO = { low: [8, 0.35], medium: [12, 0.4], high: [16, 0.45], ultra: [24, 0.5] };
const CS = { low: [6, .28], medium: [9, .36], high: [12, 0.45], ultra: [20, 0.65] };
const SSR = { low: [8], medium: [14], high: [20], ultra: [32] };
// halo : force, seuil de nuit, seuil de jour (luminosité HDR à partir de laquelle ça brille ; le ciel de jour monte à ~2,9)
const BLOOM = { low: [.045, 1.1, 3.6], medium: [.06, 1., 3.3], high: [0.07, 0.9, 3.0], ultra: [0.1, 0.75, 2.6] };
const MIPS = 5;

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const COMMON = /* glsl */`
#include <packing>
#ifndef PI
#define PI 3.141592653589793
#endif
varying vec2 vUv;
uniform highp sampler2D tDepth;
uniform mat4 proj, projInv;
uniform float near, far;
// Les passes réduites tombent entre quatre texels de profondeur.
// Reprojeter au centre du texel réellement lu évite les bandes sur les pentes.
vec2 depthCenter(vec2 uv) {
  vec2 sz = vec2(textureSize(tDepth, 0));
  return (floor(uv * sz) + .5) / sz;
}
float depthAt(vec2 uv) { return textureLod(tDepth, uv, 0.).x; }
vec3 viewPos(vec2 uv, float d) { vec2 n = uv * 2. - 1.; return vec3(projInv[0][0] * n.x + projInv[3][0], projInv[1][1] * n.y + projInv[3][1], -1.) / (projInv[2][3] * (d * 2. - 1.) + projInv[3][3]); }
float viewZ(vec2 uv) { return perspectiveDepthToViewZ(depthAt(uv), near, far); }
vec2 toUv(vec3 p) { vec4 c = proj * vec4(p, 1.); return c.xy / c.w * .5 + .5; }
bool outside(vec2 uv) { return uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.; }
// normale depuis la profondeur : voisin le plus proche de chaque côté (pas de faux relief sur les bords des objets)
vec3 normalAt(vec2 uv, vec3 P) {
  vec2 px = 1. / vec2(textureSize(tDepth, 0));
  vec2 a = uv - vec2(px.x, 0.), b = uv + vec2(px.x, 0.), c = uv - vec2(0., px.y), d = uv + vec2(0., px.y);
  vec3 l = viewPos(a, depthAt(a)), r = viewPos(b, depthAt(b)), bo = viewPos(c, depthAt(c)), t = viewPos(d, depthAt(d));
  vec3 dx = abs(l.z - P.z) < abs(r.z - P.z) ? P - l : r - P, dy = abs(bo.z - P.z) < abs(t.z - P.z) ? P - bo : t - P;
  return normalize(cross(dx, dy));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

// Copies réduites de la profondeur (un point sur 4, un sur 16 dans chaque sens) pour l'occlusion. Aucune moyenne : chaque point garde SA profondeur.
const REDUIT_FRAG = /* glsl */`
uniform highp sampler2D tDepth;
uniform int pas;
void main() { gl_FragColor = vec4(texelFetch(tDepth, min(ivec2(gl_FragCoord.xy) * pas + pas / 2, textureSize(tDepth, 0) - 1), 0).r, 0., 0., 1.); }`;

// Occlusion ambiante (GTAO, d'après three.js) + ombres de contact. Sortie : r = occlusion, g = distance, b = ombre de contact.
const AO_FRAG = COMMON + /* glsl */`
uniform sampler2D tNoise;
uniform float radius, fade;
uniform vec3 sunView;
uniform float csLen;
#ifdef REDUIT
// Un point lu loin du centre est pris dans une copie réduite : la carte y retrouve ses voisins au lieu de relire toute l'image (le plus gros du
// coût de l'occlusion). Sa position est celle du point vraiment lu, décalée d'un huitième de la distance au plus : invisible sous le grain du calcul.
uniform highp sampler2D tD4, tD16;
uniform vec2 taille;
vec3 pointVu(inout vec2 uv, float loin) {
  vec2 px = uv * taille; float d;
  if (loin < 16.) { px = floor(px); d = texelFetch(tDepth, ivec2(px), 0).r; }
  else if (loin < 64.) { vec2 c = floor(px / 4.); d = texelFetch(tD4, ivec2(c), 0).r; px = min(c * 4. + 2., taille - 1.); }
  else { vec2 c = floor(px / 16.); d = texelFetch(tD16, ivec2(c), 0).r; px = min(c * 16. + 8., taille - 1.); }
  uv = (px + .5) / taille; return viewPos(uv, d);
}
#endif
void main() {
  vec2 uv0 = depthCenter(vUv); float d = depthAt(uv0);
  if (d >= 1.) { gl_FragColor = vec4(1., far, 0., 1.); return; }
  vec3 P = viewPos(uv0, d);
  float dist = -P.z;
#if AO_SAMPLES > 0
  if (dist >= max(fade, 40.)) { gl_FragColor = vec4(1., dist, 0., 1.); return; }
#else
  if (dist >= 40.) { gl_FragColor = vec4(1., dist, 0., 1.); return; }
#endif
  vec3 N = normalAt(uv0, P), V = normalize(-P);
  vec4 nz = texelFetch(tNoise, ivec2(mod(gl_FragCoord.xy, 5.)), 0);
  float ao = 1., cs = 0., k = 1. - smoothstep(fade * .6, fade, dist);
#if AO_SAMPLES > 0
  if (k > 0.) {
    vec3 rv = nz.xyz * 2. - 1., tg = normalize(vec3(rv.xy, 0.)), bt = vec3(-tg.y, tg.x, 0.);
    mat3 K = mat3(tg, bt, vec3(0., 0., 1.));
    const int DIRS = AO_SAMPLES < 30 ? 3 : 5;
    const int STEPS = (AO_SAMPLES + DIRS - 1) / DIRS;
    vec2 stepUV = vec2(proj[0][0],proj[1][1]) * (.5 * radius / (dist * float(STEPS)));
    // relief minimal compté : la profondeur est arrondie (environ 1 cm à 100 m), et cet arrondi ne doit pas passer pour un creux
    float occ = 0., relief = .0001 + 4e-6 * dist * dist;
    for (int i = 0; i < DIRS; ++i) {
      float a = float(i) / float(DIRS) * PI;
      vec3 sd = normalize(K * vec3(cos(a), sin(a), 0.)), sb = normalize(cross(sd, V)), st = cross(sb, V);
      vec3 nis = normalize(N - sb * dot(N, sb)), tn = cross(nis, sb);
      vec2 ch = vec2(dot(V, tn), dot(V, -tn));
      for (int j = 0; j < STEPS; ++j) {
        vec2 delta = sd.xy * stepUV * float(j + 1);
        float f = 2. / float(j + 2);

#ifdef REDUIT
        vec2 u1 = uv0 + delta, u2 = uv0 - delta; float loin = length(delta * taille);
        vec3 s1 = outside(u1) ? vec3(0., 0., 9.) : pointVu(u1, loin) - P, s2 = outside(u2) ? vec3(0., 0., 9.) : pointVu(u2, loin) - P;
#else
        vec2 u1 = depthCenter(uv0 + delta), u2 = depthCenter(uv0 - delta);
        vec3 s1 = viewPos(u1, depthAt(u1)) - P, s2 = viewPos(u2, depthAt(u2)) - P;
#endif
        if (!outside(u1) && abs(s1.z)<1. && dot(N,s1) > relief) ch.x += max(0., (dot(V,normalize(s1))-ch.x)*f);
        if (!outside(u2) && abs(s2.z)<1. && dot(N,s2) > relief) ch.y += max(0., (dot(V,normalize(s2))-ch.y)*f);
      }
      ch = clamp(ch, -1., 1.);
      vec2 sh = sqrt(max(vec2(0.), 1. - ch * ch));
      float nx = dot(nis, st), ny = dot(nis, V);
      occ += nx * .5 * (acos(ch.y) - acos(ch.x) + sh.x * ch.x - sh.y * ch.y) + ny * .5 * (2. - ch.x * ch.x - ch.y * ch.y);
    }
    ao = mix(1., clamp(occ / float(DIRS), 0., 1.), k);
  }
#endif
#if CS_STEPS > 0
  // ombre de contact : un petit rayon vers le soleil ; touché si un objet proche passe devant (épaisseur limitée)
  if (dot(N, sunView) > .05 && dist < 40.) {
    // décalage uniforme (25 valeurs réparties, effacées par le flou 5 x 5) : le cosinus du bruit en répétait certaines,
    // et l'ombre d'un objet proche de la caméra se découpait en peigne
    float jit = fract(atan(nz.y * 2. - 1., nz.x * 2. - 1.) / 6.2831853 + .02);
    vec3 ray = sunView * (csLen / float(CS_STEPS)), p = P + N * (.01 + .0015 * dist) + ray * (jit - 1.);
    for (int i = 0; i < CS_STEPS; ++i) {
      p += ray; vec2 uv = toUv(p);
      if (outside(uv)) break;
      float dz = viewZ(uv) - p.z;
      if (dz > .015 + .002 * dist && dz < .3) { cs = (1. - smoothstep(25., 40., dist)) * (1. - float(i) / float(CS_STEPS) * .4); break; }
    }
  }
#endif
  gl_FragColor = vec4(ao, dist, cs, 1.);
}`;

// Flou séparable sur 5 pixels qui respecte les bords (même distance) : efface le motif 5x5 du bruit de l'occlusion.
const BLUR_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 dir;
void main() {
  vec4 c = textureLod(tSrc, vUv, 0.);
  vec2 sum = c.rb; float wsum = 1.;
  for (int i = -2; i <= 2; ++i) {
    if (i == 0) continue;
    vec4 s = textureLod(tSrc, vUv + dir * float(i), 0.);
    float w = max(0., 1. - abs(s.g - c.g) / (.08 + .04 * c.g));
    sum += s.rb * w; wsum += w;
  }
  sum /= wsum;
  gl_FragColor = vec4(sum.x, c.g, sum.y, 1.);
}`;

// Sol mouillé : surfaces tournées vers le ciel, à l'air libre (carte des toits), flaques avec ronds de pluie animés.
// Reflet par rayon lancé dans l'image (profondeur), sinon le ciel. Sortie : rgb = reflet ajouté, a = assombrissement.
const SSR_FRAG = COMMON + /* glsl */`
uniform sampler2D tColor;
uniform highp sampler2D tRoof;
uniform mat4 camWorld, view;
uniform float time, wet, roofHalf, roofSize, fade;
uniform vec3 sky;
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
vec2 ripple(vec2 p, float t) { // ronds de pluie : une goutte par case, à un instant au hasard
  vec2 g = floor(p), f = fract(p) - .5, o = vec2(hash(g + 7.), hash(g + 13.)) - .5;
  float ph = fract(t + hash(g)), r = length(f - o * .5), front = ph * .55;
  float w = sin((r - front) * 42.) * (1. - ph) * smoothstep(.12, 0., abs(r - front)) * smoothstep(.5, .3, r);
  return (f - o * .5) / max(r, 1e-3) * w;
}
void main() {
  vec2 uv0 = depthCenter(vUv); float d = depthAt(uv0);
  if (d >= 1.) { gl_FragColor = vec4(0.); return; }
  vec3 P = viewPos(uv0, d), N = normalAt(uv0, P);
  vec3 W = (camWorld * vec4(P, 1.)).xyz, Nw = (camWorld * vec4(N, 0.)).xyz;
  float dist = -P.z, open = smoothstep(.75, .9, Nw.y) * (1. - smoothstep(fade * .6, fade, dist));
  vec2 ruv = (W.zx + roofHalf) / roofSize;
  if (!outside(ruv) && W.y < textureLod(tRoof, ruv, 0.).r - .25) open = 0.; // sous un toit : sec
  if (open <= 0.) { gl_FragColor = vec4(0.); return; }
  float n = vnoise(W.xz * .21) * .65 + vnoise(W.xz * .83) * .35, puddle = smoothstep(.56, .64, n), wetK = wet * open;
  vec2 rp = (ripple(W.xz * 2.6, time * .9) + ripple(W.xz * 2.6 + 3.7, time * .9 + .5)) * (.05 + .1 * puddle);
  vec3 Nr = normalize((view * vec4(normalize(vec3(rp.x, 1., rp.y)), 0.)).xyz);
  N = normalize(mix(N, Nr, .85));
  vec3 Vd = normalize(P), R = reflect(Vd, N);
  float fres = .06 + .94 * pow(1. - clamp(dot(-Vd, N), 0., 1.), 5.);
  vec3 col = sky * (.7 + .5 * clamp((camWorld * vec4(R, 0.)).y, 0., 1.)); // pas d'objet touché : le ciel couvert
  float len = .14; vec3 p = P + N * .03;
  for (int i = 0; i < SSR_STEPS; ++i) {
    len *= 1.16; p += R * len;
    vec2 uv = toUv(p);
    if (outside(uv) || p.z > -near) break;
    float dz = viewZ(uv) - p.z;
    if (dz > 0. && dz < .35 + len * 2.) {
      vec3 a = p - R * len, b = p; // affinage du point touché
      for (int k = 0; k < 4; ++k) { vec3 m = (a + b) * .5; if (viewZ(toUv(m)) - m.z > 0.) b = m; else a = m; }
      uv = toUv(b);
      float edge = smoothstep(0., .07, min(min(uv.x, 1. - uv.x), min(uv.y, 1. - uv.y)));
      col = mix(col, min(textureLod(tColor, uv, 0.).rgb, vec3(12.)), edge);
      break;
    }
  }
  float refl = fres * wetK * (.6 + .4 * puddle);
  gl_FragColor = vec4(col * refl, wetK * (.1 + .22 * puddle));
}`;

// Reflets du sol mouillé étirés verticalement, comme les traînées de lumière d'une route sous la pluie.
const STREAK_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 dir;
void main() {
  vec4 c = textureLod(tSrc, vUv, 0.) * .2;
  for (int i = 1; i <= 4; ++i) { float w = .2 * (1. - float(i) / 5.); c += (textureLod(tSrc, vUv + dir * float(i), 0.) + textureLod(tSrc, vUv - dir * float(i), 0.)) * w; }
  gl_FragColor = c / (.2 + .2 * (.8 + .6 + .4 + .2) * 2. / 2.);
}`;

// Halo : réduction 13 échantillons (la première avec le seuil et la moyenne de Karis : pas de scintillement des
// pixels isolés très brillants), puis remontée en tente 3x3 additionnée niveau par niveau.
const DOWN_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 texel;
uniform float threshold;
vec3 s(float x, float y) { return textureLod(tSrc, vUv + vec2(x, y) * texel, 0.).rgb; }
#ifdef PREFILTER
float kw(vec3 c) { return 1. / (1. + max(c.r, max(c.g, c.b))); }
#endif
void main() {
  vec3 a = s(-2., 2.), b = s(0., 2.), c = s(2., 2.), d = s(-2., 0.), e = s(0., 0.), f = s(2., 0.), g = s(-2., -2.), h = s(0., -2.), i = s(2., -2.);
  vec3 j = s(-1., 1.), k = s(1., 1.), l = s(-1., -1.), m = s(1., -1.);
#ifdef PREFILTER
  vec3 g0 = (a + b + d + e) * .25, g1 = (b + c + e + f) * .25, g2 = (d + e + g + h) * .25, g3 = (e + f + h + i) * .25, g4 = (j + k + l + m) * .25;
  float w0 = kw(g0) * .125, w1 = kw(g1) * .125, w2 = kw(g2) * .125, w3 = kw(g3) * .125, w4 = kw(g4) * .5;
  vec3 col = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  float br = max(col.r, max(col.g, col.b)), knee = threshold * .5, rq = clamp(br - threshold + knee, 0., 2. * knee);
  col *= max(rq * rq / (4. * knee + 1e-4), br - threshold) / max(br, 1e-4);
  col = min(col, vec3(40.));
#else
  vec3 col = e * .125 + (a + c + g + i) * .03125 + (b + d + f + h) * .0625 + (j + k + l + m) * .125;
#endif
  gl_FragColor = vec4(col, 1.);
}`;
const UP_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 texel;
vec3 s(float x, float y) { return textureLod(tSrc, vUv + vec2(x, y) * texel, 0.).rgb; }
void main() {
  // Filtre 1-2-1 séparable. Regrouper les quatre texels par axe en
  // deux lectures bilinéaires, y compris pour les dimensions impaires.
  vec2 f = fract(vUv / texel - .5);
  vec2 w = (.75 - .5 * f);
  vec2 a = -(.25 * (1. - f)) / w - f;
  vec2 b = 1. + .25 * f / (1. - w) - f;
  vec3 top = mix(s(b.x,a.y), s(a.x,a.y), w.x);
  vec3 bottom = mix(s(b.x,b.y), s(a.x,b.y), w.x);
  gl_FragColor = vec4(mix(bottom,top,w.y),1.);
}`;

// Reflets d'objectif : images fantômes colorées à l'opposé des lumières vives, halo circulaire, traînées horizontales.
const FLARE_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tSrc;
uniform float amount, aspect;
vec3 tex(vec2 uv) { return textureLod(tSrc, uv, 0.).rgb; }
vec3 chroma(vec2 uv, vec2 dir, float k) { return vec3(tex(uv + dir * k).r, tex(uv).g, tex(uv - dir * k).b); }
void main() {
  vec2 uv = 1. - vUv, gv = (vec2(.5) - uv) * .36, dir = normalize(gv + 1e-5);
  vec3 r = vec3(0.);
  for (int i = 1; i < 6; ++i) {
    vec2 o = uv + gv * float(i);
    float w = pow(max(0., 1. - length(vec2(.5) - o) / .7071), 8.);
    float fi = float(i) * 1.9;
    r += chroma(o, dir, .004 * float(i)) * w * (.55 + .45 * vec3(sin(fi), sin(fi + 2.1), sin(fi + 4.2)));
  }
  vec2 hv = dir * vec2(1., aspect) * .45;
  float hw = pow(max(0., 1. - length(vec2(.5) - (uv + hv)) / .7071), 6.);
  r += chroma(uv + hv, dir, .012) * hw * .5;
  vec3 st = vec3(0.);
  for (int k = -6; k <= 6; ++k) st += tex(vUv + vec2(float(k) * .024, 0.)) * exp(-abs(float(k)) * .4);
  r += st * vec3(.3, .5, 1.) * .045;
  gl_FragColor = vec4(r * amount, 1.);
}`;

// Rayons de soleil : flou radial du ciel visible (profondeur vide) vers la position du soleil à l'écran.
const RAYS_FRAG = COMMON + /* glsl */`
uniform vec2 sunUv;
uniform vec3 sunCol;
uniform float aspect;
void main() {
  vec2 dd = (vUv - sunUv) / float(RAYS) * .9, uv = vUv - dd * hash(gl_FragCoord.xy);
  float acc = 0., w = 1.;
  for (int i = 0; i < RAYS; ++i) { uv -= dd; acc += step(.99999, depthAt(clamp(uv, 0., 1.))) * w; w *= .962; }
  float far = length((vUv - sunUv) * vec2(aspect, 1.));
  gl_FragColor = vec4(sunCol * acc / float(RAYS) * exp(-far * 3.2), 1.); // seulement près du soleil : ailleurs, ils voilaient toute l'image
}`;

// Passe finale : occlusion, ombres de contact, sol mouillé, halo, reflets, rayons, puis tonalité et couleurs de l'écran.
const COMPOSITE_FRAG = /* glsl */`
#include <tonemapping_pars_fragment>
varying vec2 vUv;
uniform sampler2D tScene, tAO, tSSR, tBloom, tFlare, tRays;
uniform float aoK, csK, bloomK, sat;
void main() {
  vec3 c = textureLod(tScene, vUv, 0.).rgb;
#ifdef USE_AO
  vec4 L = textureLod(tAO, vUv, 0.); c *= mix(1., L.r, aoK) * (1. - L.b * csK);
#endif
#ifdef USE_SSR
  vec4 R = textureLod(tSSR, vUv, 0.); c = c * (1. - R.a) + R.rgb;
#endif
#ifdef USE_BLOOM
  c += textureLod(tBloom, vUv, 0.).rgb * bloomK;
#endif
#ifdef USE_FLARE
  c += textureLod(tFlare, vUv, 0.).rgb;
#endif
#ifdef USE_RAYS
  c += textureLod(tRays, vUv, 0.).rgb;
#endif
#if defined(ACES_FILMIC_TONE_MAPPING)
  c = ACESFilmicToneMapping(c);
#elif defined(AGX_TONE_MAPPING)
  c = AgXToneMapping(c);
#elif defined(NEUTRAL_TONE_MAPPING)
  c = NeutralToneMapping(c);
#elif defined(REINHARD_TONE_MAPPING)
  c = ReinhardToneMapping(c);
#endif
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, sat); // vie basse : couleurs qui s'éteignent
  gl_FragColor = vec4(c, 1.);
#ifdef SRGB_TRANSFER
  gl_FragColor = sRGBTransferOETF(gl_FragColor);
#endif
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; // pas de bandes dans les dégradés
}`;

const TONE = { [THREE.ACESFilmicToneMapping]: "ACES_FILMIC_TONE_MAPPING", [THREE.AgXToneMapping]: "AGX_TONE_MAPPING", [THREE.NeutralToneMapping]: "NEUTRAL_TONE_MAPPING", [THREE.ReinhardToneMapping]: "REINHARD_TONE_MAPPING" };
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const mat = (frag, uniforms, defines = {}, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const cam = { proj: { value: new THREE.Matrix4() }, projInv: { value: new THREE.Matrix4() }, near: { value: 0.05 }, far: { value: 500 } };
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _size = new THREE.Vector2();

export const postfx = {
  ...basicRender,
  active: false, saturation: 1, key: "", cfg: null, t: null, m: null, quad: null, comps: new Map(), noise: null, w: 0, h: 0, clock: 0,
  /** Réglages (settings.fx…), taille et antialiasing : les cibles et shaders ne sont recréés que si besoin. */
  options(s, mode) {
    const pick = (v, T, d) => (T[v ?? d] ? v ?? d : "off");
    let c = s.fxOn && !s.perfMode ? { ao: pick(s.fxAo, AO, "medium"), cs: pick(s.fxShadows, CS, "high"), ssr: pick(s.fxRefl, SSR, "high"), bloom: pick(s.fxBloom, BLOOM, "high"), flare: s.fxFlare !== false, rays: s.fxRays !== false, aa: mode.mode === "fsr" ? 4 : mode.samples, scale: s.fxScale ?? .5, compact: compactOn(s) } : null;
    // rien d'activé : pas de chaîne du tout (la scène va droit à l'écran, comme sans les effets avancés)
    if (c && c.ao === "off" && c.cs === "off" && c.ssr === "off" && c.bloom === "off" && !c.flare && !c.rays) c = null;
    return c;
  },
  keyOf(s, mode) { const c = this.options(s, mode); return c ? JSON.stringify(c) : ""; },
  next: null, // chaîne préparée à l'avance : { key, chain }
  isReady(key) { return this.next?.key === key && this.next.done; },
  /** Prépare les effets sans toucher au rendu en cours : shaders des passes et de la scène compilés en parallèle. */
  async warm(renderer, s, mode, scene, camera) {
    const c = this.options(s, mode), key = JSON.stringify(c); this.dropNext();
    const n = this.next = { key, done: false }, now = this.chain(); this.renderer = renderer;
    this.t = this.m = null; this.comps = new Map(); this.cfg = c; this.build(c);
    const old = renderer.getRenderTarget(), list = new Set(), fx = scene.userData.fx || {};
    const take = o => o.traverse(x => { for (const m of [].concat(x.material || [])) { const p = renderer.properties.get(m).currentProgram; if (p) list.add(p); } });
    try {
      const wet = !!(this.m.ssr && fx.wet && fx.roof), geo = new THREE.PlaneGeometry(2, 2), sc = new THREE.Scene(), cam0 = new THREE.Camera();
      const add = m => { const q = new THREE.Mesh(geo, m); q.frustumCulled = false; sc.add(q); };
      renderer.setRenderTarget(this.t.scene); renderer.compile(scene, camera); take(scene);
      for (const m of Object.values(this.m)) add(m);
      renderer.setRenderTarget(this.t.mips?.[0] || this.t.aoA || this.t.scene); renderer.compile(sc, cam0); take(sc);
      sc.clear(); add(this.composite(renderer, wet, false)); if (this.m.rays && fx.rays) add(this.composite(renderer, wet, true));
      renderer.setRenderTarget(null); renderer.compile(sc, cam0); take(sc); geo.dispose();
    } finally { renderer.setRenderTarget(old); n.chain = this.chain(); this.restore(now); }
    // le rendu continue : three.js reprend les anciens programmes, ceux-ci restent en réserve
    for (const end = performance.now() + 8000; performance.now() < end; await new Promise(r => setTimeout(r, 16))) { for (const p of list) if (p.isReady()) list.delete(p); if (!list.size) break; }
    n.done = true;
  },
  chain() { return { t: this.t, m: this.m, comps: this.comps, cfg: this.cfg, noise: this.noise, quad: this.quad, w: this.w, h: this.h, compact: this.compact }; },
  restore(c) { Object.assign(this, c); },
  dropNext() { const n = this.next; this.next = null; if (n?.chain) { const now = this.chain(), a = this.active; this.restore(n.chain); this.dispose(); this.restore(now); this.active = a; } },
  /** Suit la taille du canevas en attendant la nouvelle chaîne. */
  follow(scale) { this.renderer.getDrawingBufferSize(_size); this.resize(Math.max(1, Math.round(_size.x * scale)), Math.max(1, Math.round(_size.y * scale))); },
  configure(renderer, s, mode, scale = 1) {
    const c = this.options(s, mode), key = c ? JSON.stringify(c) : "";
    this.renderer = renderer;
    if (key !== this.key) {
      this.dispose(); this.key = key; this.cfg = c;
      if (c && this.isReady(key)) { this.restore(this.next.chain); this.next = null; } else { this.dropNext(); if (c) this.build(c); }
    }
    this.contact = c && CS[c.cs];
    this.ao = c && AO[c.ao];
    this.bloom = c && BLOOM[c.bloom];
    this.active = !!c;
    aa.configure(renderer, mode, scale, !!c);
    if (c) { renderer.getDrawingBufferSize(_size); this.resize(Math.max(1, Math.round(_size.x * scale)), Math.max(1, Math.round(_size.y * scale))); }
  },
  build(c) {
    c.aa = Math.min(c.aa, this.renderer.capabilities.maxSamples);
    this.noise = generateMagicSquareNoise();
    this.quad = new FullScreenQuad();
    // Seuls les effets lumineux ont trois composantes positives sans alpha.
    const rgb = this.renderer.extensions.has("EXT_color_buffer_float")
      ? { format: THREE.RGBFormat, internalFormat: "R11F_G11F_B10F" } : {};
    // R11G11B10 est facultatif avec MSAA. Garder le format 16 bits si le
    // pilote ne prend pas en charge le nombre d'échantillons demandé.
    const gl = this.renderer.getContext();
    const compact = c.compact && rgb.format && (!c.aa ||
      gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)?.includes(c.aa));
    this.compact = !!compact;
    const t = this.t = {
      scene: rt(2, 2, { ...(compact ? rgb : {}), samples: c.aa, depthBuffer: true, depthTexture: new THREE.DepthTexture(2, 2, THREE.FloatType) }),
      aoA: c.ao !== "off" || c.cs !== "off" ? rt(2, 2) : null, aoB: c.ao !== "off" || c.cs !== "off" ? rt(2, 2) : null,
      ssr: c.ssr !== "off" ? rt(2, 2) : null, ssrB: c.ssr !== "off" ? rt(2, 2) : null, flare: c.flare ? rt(2, 2, rgb) : null, rays: c.rays ? rt(2, 2, rgb) : null,
      mips: c.bloom !== "off" || c.flare ? Array.from({ length: MIPS }, () => rt(2, 2, rgb)) : null,
    };
    const red = { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    if (c.ao !== "off" && rgb.format) { t.d4 = rt(2, 2, red); t.d16 = rt(2, 2, red); }
    const depth = { value: t.scene.depthTexture }, m = this.m = {};
    if (t.aoA) {
      const [samples, radius] = AO[c.ao] || [0, 0], [steps, len] = CS[c.cs] || [0, 0];
      m.ao = mat(AO_FRAG, { ...cam, tDepth: depth, tNoise: { value: this.noise }, radius: { value: radius }, fade: { value: 120 }, sunView: { value: new THREE.Vector3(0, 1, 0) }, csLen: { value: len } }, { AO_SAMPLES: samples, CS_STEPS: steps, ...(t.d4 ? { REDUIT: 1 } : {}) });
      if (t.d4) { Object.assign(m.ao.uniforms, { tD4: { value: t.d4.texture }, tD16: { value: t.d16.texture }, taille: { value: new THREE.Vector2() } }); m.reduit = mat(REDUIT_FRAG, { tDepth: depth, pas: { value: 4 } }); }
      m.blur = mat(BLUR_FRAG, { tSrc: { value: null }, dir: { value: new THREE.Vector2() } });
    }
    if (t.ssr) m.ssr = mat(SSR_FRAG, { ...cam, tDepth: depth, tColor: { value: t.scene.texture }, tRoof: { value: null }, camWorld: { value: new THREE.Matrix4() }, view: { value: new THREE.Matrix4() }, time: { value: 0 }, wet: { value: 1 }, roofHalf: { value: 0 }, roofSize: { value: 1 }, fade: { value: 120 }, sky: { value: new THREE.Color() } }, { SSR_STEPS: SSR[c.ssr][0] });
    if (t.ssr) m.streak = mat(STREAK_FRAG, { tSrc: { value: t.ssr.texture }, dir: { value: new THREE.Vector2() } });
    if (t.mips) {
      m.pre = mat(DOWN_FRAG, { tSrc: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: 1 } }, { PREFILTER: 1 });
      m.down = mat(DOWN_FRAG, { tSrc: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: 1 } });
      m.up = mat(UP_FRAG, { tSrc: { value: null }, texel: { value: new THREE.Vector2() } }, {}, { blending: THREE.AdditiveBlending, transparent: true });
    }
    if (t.flare) m.flare = mat(FLARE_FRAG, { tSrc: { value: t.mips[1].texture }, amount: { value: 1 }, aspect: { value: 1 } });
    if (t.rays) m.rays = mat(RAYS_FRAG, { ...cam, tDepth: depth, sunUv: { value: new THREE.Vector2() }, sunCol: { value: new THREE.Color() }, aspect: { value: 1 } }, { RAYS: 32 });
    this.w = this.h = 0;
    const r = this.renderer;
    if (r?.compileAsync) {
      const sc = new THREE.Scene(), geo = new THREE.PlaneGeometry(2, 2), old = r.getRenderTarget();
      for (const x of Object.values(m)) { const q = new THREE.Mesh(geo, x); q.frustumCulled = false; sc.add(q); }
      try { r.setRenderTarget(t.mips?.[0] || t.aoA || t.scene); r.compileAsync(sc, new THREE.Camera()).catch(() => {}).finally(() => geo.dispose()); } finally { r.setRenderTarget(old); }
    }
  },
  resize(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    const t = this.t, hw = Math.ceil(w * this.cfg.scale), hh = Math.ceil(h * this.cfg.scale);
    t.scene.setSize(w, h); t.aoA?.setSize(hw, hh); t.aoB?.setSize(hw, hh); t.ssr?.setSize(hw, hh); t.ssrB?.setSize(hw, hh);
    t.d4?.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); t.d16?.setSize(Math.ceil(w / 16), Math.ceil(h / 16));
    t.flare?.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); t.rays?.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    t.mips?.forEach((m, i) => m.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
  },
  /** Passe finale adaptée à la scène (avec ou sans sol mouillé / rayons) : compilée une fois par combinaison. */
  composite(renderer, wet, rays) {
    const key = (wet ? 1 : 0) + (rays ? 2 : 0) + 4 * renderer.toneMapping;
    const hit = this.comps.get(key);
    if (hit && hit.outputSpace === renderer.outputColorSpace) return hit.material;
    const c = this.cfg, d = {};
    if (this.t.aoA) d.USE_AO = 1; if (wet) d.USE_SSR = 1; if (c.bloom !== "off") d.USE_BLOOM = 1; if (c.flare) d.USE_FLARE = 1; if (rays) d.USE_RAYS = 1;
    if (TONE[renderer.toneMapping]) d[TONE[renderer.toneMapping]] = 1;
    if (renderer.outputColorSpace === THREE.SRGBColorSpace) d.SRGB_TRANSFER = 1;
    hit?.material.dispose();
    const t = this.t;
    const m = mat(COMPOSITE_FRAG, { tScene: { value: t.scene.texture }, tAO: { value: t.aoA?.texture }, tSSR: { value: t.ssrB?.texture }, tBloom: { value: t.mips?.[0].texture }, tFlare: { value: t.flare?.texture }, tRays: { value: t.rays?.texture },
      aoK: { value: 1 }, csK: { value: 0.5 }, bloomK: { value: 0 }, sat: { value: 1 }, toneMappingExposure: { value: 1 } }, d);
    this.comps.set(key, { material: m, outputSpace: renderer.outputColorSpace });
    return m;
  },
  /** Cible où la scène est dessinée (les shaders de la scène se compilent pour elle) : l'image HDR des effets, ou l'écran. */
  target() { return this.active && this.t ? this.t.scene : null; },
  /** Compile en parallèle les shaders de la scène pour la bonne cible (sans attendre). */
  pass(renderer, material, target) { this.quad.material = material; renderer.setRenderTarget(target); this.quad.render(renderer); },
  /** Dessine la scène avec les effets (à la place de renderer.render). La scène peut décrire son soleil et sa pluie
   *  (scene.userData.fx = { sun, wet, roof, roofHalf, roofSize, rays }). */
  render(scene, camera, renderer = this.renderer, out = null) {
    const t = this.t, m = this.m, c = this.cfg, fx = scene.userData.fx || {}, info = renderer.info, autoClear = renderer.autoClear, old = out || renderer.getRenderTarget();
    const reset = info.autoReset; if (!out) info.reset(); info.autoReset = false;
    if (out) _size.set(out.width, out.height); else renderer.getDrawingBufferSize(_size); this.resize(_size.x, _size.y); // résolution dynamique : suit la taille réelle
    camera.updateMatrixWorld();
    cam.proj.value.copy(camera.projectionMatrix); cam.projInv.value.copy(camera.projectionMatrixInverse); cam.near.value = camera.near; cam.far.value = camera.far;
    renderer.setRenderTarget(t.scene); renderer.render(scene, camera);
    renderer.autoClear = false;
    const fog = scene.fog, fade = fog ? fog.near + (fog.far - fog.near) * 0.45 : 150;
    // jour (brouillard clair) : seuil haut, seuls les flashs et explosions brillent ; nuit : néons et lumières
    const dedans = fx.interieur === true, day = dedans || fog && 0.2126 * fog.color.r + 0.7152 * fog.color.g + 0.0722 * fog.color.b > 0.2;
    if (m.ao) {
      const u = m.ao.uniforms; u.fade.value = fade;
      if (!fx.sun) u.sunView.value.set(0,0,0);
      else { _v.copy(fx.sun.position).sub(fx.sun.target.position).normalize().transformDirection(camera.matrixWorldInverse); u.sunView.value.copy(_v); }
      if (t.d4) { u.taille.value.set(t.scene.width, t.scene.height); m.reduit.uniforms.pas.value = 4; this.pass(renderer, m.reduit, t.d4); m.reduit.uniforms.pas.value = 16; this.pass(renderer, m.reduit, t.d16); }
      this.pass(renderer, m.ao, t.aoA);
      m.blur.uniforms.tSrc.value = t.aoA.texture; m.blur.uniforms.dir.value.set(1 / t.aoA.width, 0); this.pass(renderer, m.blur, t.aoB);
      m.blur.uniforms.tSrc.value = t.aoB.texture; m.blur.uniforms.dir.value.set(0, 1 / t.aoA.height); this.pass(renderer, m.blur, t.aoA);
    }
    const wet = !!(m.ssr && fx.wet && fx.roof);
    if (wet) {
      const u = m.ssr.uniforms; u.camWorld.value.copy(camera.matrixWorld); u.view.value.copy(camera.matrixWorldInverse);
      u.time.value = (this.clock = performance.now() / 1000); u.wet.value = fx.wet; u.tRoof.value = fx.roof; u.roofHalf.value = fx.roofHalf; u.roofSize.value = fx.roofSize; u.fade.value = fade;
      if (fog) u.sky.value.copy(fog.color);
      this.pass(renderer, m.ssr, t.ssr);
      m.streak.uniforms.dir.value.set(0, 1.6 / t.ssr.height); this.pass(renderer, m.streak, t.ssrB);
    }
    if (t.mips) {
      const B = BLOOM[c.bloom] || BLOOM.high, mips = t.mips;
      m.pre.uniforms.tSrc.value = t.scene.texture; m.pre.uniforms.texel.value.set(1 / t.scene.width, 1 / t.scene.height); m.pre.uniforms.threshold.value = B[day ? 2 : 1];
      this.pass(renderer, m.pre, mips[0]);
      for (let i = 1; i < MIPS; i++) { m.down.uniforms.tSrc.value = mips[i - 1].texture; m.down.uniforms.texel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); this.pass(renderer, m.down, mips[i]); }
      for (let i = MIPS - 1; i > 0; i--) { m.up.uniforms.tSrc.value = mips[i].texture; m.up.uniforms.texel.value.set(1 / mips[i].width, 1 / mips[i].height); this.pass(renderer, m.up, mips[i - 1]); }
    }
    if (m.flare) { m.flare.uniforms.amount.value = dedans ? 0 : day ? 0.025 : 0.035; m.flare.uniforms.aspect.value = t.scene.width / t.scene.height; this.pass(renderer, m.flare, t.flare); }
    // rayons : seulement face au soleil, sur les cartes au ciel dégagé
    let rays = false;
    if (m.rays && fx.rays && fx.sun) {
      _v.copy(fx.sun.position).sub(fx.sun.target.position).normalize();
      const facing = _v.dot(camera.getWorldDirection(_v2));
      if (facing > 0.15) {
        _v2.copy(camera.position).addScaledVector(_v, 1000).project(camera);
        m.rays.uniforms.sunUv.value.set(_v2.x * 0.5 + 0.5, _v2.y * 0.5 + 0.5);
        m.rays.uniforms.sunCol.value.copy(fx.sun.color).multiplyScalar(0.36 * fx.sun.intensity / 2.6 * THREE.MathUtils.smoothstep(facing, 0.15, 0.9));
        m.rays.uniforms.aspect.value = t.scene.width / t.scene.height; this.pass(renderer, m.rays, t.rays); rays = true;
      }
    }
    const comp = this.composite(renderer, wet, rays), u = comp.uniforms;
    u.sat.value = this.saturation; u.toneMappingExposure.value = renderer.toneMappingExposure; u.bloomK.value = (BLOOM[c.bloom] || [0])[0] * (dedans ? .4 : 1); u.csK.value = day ? 0.55 : 0.3;
    this.pass(renderer, comp, old);
    renderer.autoClear = autoClear; info.autoReset = reset;
  },
  dispose() {
    if (!this.t) return;
    for (const v of Object.values(this.t)) (Array.isArray(v) ? v : [v]).forEach(r => r?.dispose());
    if (this.t.scene.depthTexture) this.t.scene.depthTexture.dispose();
    for (const x of Object.values(this.m)) x.dispose();
    for (const x of this.comps.values()) x.material.dispose();
    this.comps.clear(); this.noise?.dispose(); this.quad?.dispose(); this.t = this.m = this.cfg = null; this.active = false;
  },
};
