import{a as le}from"./chunk-J77X5VUW.js";import{j as re,k as ne}from"./chunk-TYONU4H3.js";import"./chunk-23EEGTHU.js";import{r as ce}from"./chunk-5CSENJKJ.js";import{$ as O,A as Q,C as $,Da as k,I as ee,Ka as se,L as te,M as x,R as oe,U as P,Y as y,f as q,ia as H,j as Z,k as K,l as Y,la as ie,m as X,ma as V,p as N,s as F,sa as L,y as I,ya as ae,z as J}from"./chunk-ZI44EC32.js";import{g as U}from"./chunk-R3G7C6BS.js";U();U();var be={name:"GTAOShader",defines:{PERSPECTIVE_CAMERA:1,SAMPLES:16,NORMAL_VECTOR_TYPE:1,DEPTH_SWIZZLING:"x",SCREEN_SPACE_RADIUS:0,SCREEN_SPACE_RADIUS_SCALE:100,SCENE_CLIP_BOX:0},uniforms:{tNormal:{value:null},tDepth:{value:null},tNoise:{value:null},resolution:{value:new x},cameraNear:{value:null},cameraFar:{value:null},cameraProjectionMatrix:{value:new y},cameraProjectionMatrixInverse:{value:new y},cameraWorldMatrix:{value:new y},radius:{value:.25},distanceExponent:{value:1},thickness:{value:1},distanceFallOff:{value:1},scale:{value:1},sceneBoxMin:{value:new P(-1,-1,-1)},sceneBoxMax:{value:new P(1,1,1)}},vertexShader:`

		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}`,fragmentShader:`
		varying vec2 vUv;
		uniform highp sampler2D tNormal;
		uniform highp sampler2D tDepth;
		uniform sampler2D tNoise;
		uniform vec2 resolution;
		uniform float cameraNear;
		uniform float cameraFar;
		uniform mat4 cameraProjectionMatrix;
		uniform mat4 cameraProjectionMatrixInverse;		
		uniform mat4 cameraWorldMatrix;
		uniform float radius;
		uniform float distanceExponent;
		uniform float thickness;
		uniform float distanceFallOff;
		uniform float scale;
		#if SCENE_CLIP_BOX == 1
			uniform vec3 sceneBoxMin;
			uniform vec3 sceneBoxMax;
		#endif
		
		#include <common>
		#include <packing>

		#ifndef FRAGMENT_OUTPUT
		#define FRAGMENT_OUTPUT vec4(vec3(ao), 1.)
		#endif

		vec3 getViewPosition(const in vec2 screenPosition, const in float depth) {
			vec4 clipSpacePosition = vec4(vec3(screenPosition, depth) * 2.0 - 1.0, 1.0);
			vec4 viewSpacePosition = cameraProjectionMatrixInverse * clipSpacePosition;
			return viewSpacePosition.xyz / viewSpacePosition.w;
		}

		float getDepth(const vec2 uv) {  
			return textureLod(tDepth, uv.xy, 0.0).DEPTH_SWIZZLING;
		}

		float fetchDepth(const ivec2 uv) {   
			return texelFetch(tDepth, uv.xy, 0).DEPTH_SWIZZLING;
		}

		float getViewZ(const in float depth) {
			#if PERSPECTIVE_CAMERA == 1
				return perspectiveDepthToViewZ(depth, cameraNear, cameraFar);
			#else
				return orthographicDepthToViewZ(depth, cameraNear, cameraFar);
			#endif
		}

		vec3 computeNormalFromDepth(const vec2 uv) {
			vec2 size = vec2(textureSize(tDepth, 0));
			ivec2 p = ivec2(uv * size);
			float c0 = fetchDepth(p);
			float l2 = fetchDepth(p - ivec2(2, 0));
			float l1 = fetchDepth(p - ivec2(1, 0));
			float r1 = fetchDepth(p + ivec2(1, 0));
			float r2 = fetchDepth(p + ivec2(2, 0));
			float b2 = fetchDepth(p - ivec2(0, 2));
			float b1 = fetchDepth(p - ivec2(0, 1));
			float t1 = fetchDepth(p + ivec2(0, 1));
			float t2 = fetchDepth(p + ivec2(0, 2));
			float dl = abs((2.0 * l1 - l2) - c0);
			float dr = abs((2.0 * r1 - r2) - c0);
			float db = abs((2.0 * b1 - b2) - c0);
			float dt = abs((2.0 * t1 - t2) - c0);
			vec3 ce = getViewPosition(uv, c0).xyz;
			vec3 dpdx = (dl < dr) ? ce - getViewPosition((uv - vec2(1.0 / size.x, 0.0)), l1).xyz : -ce + getViewPosition((uv + vec2(1.0 / size.x, 0.0)), r1).xyz;
			vec3 dpdy = (db < dt) ? ce - getViewPosition((uv - vec2(0.0, 1.0 / size.y)), b1).xyz : -ce + getViewPosition((uv + vec2(0.0, 1.0 / size.y)), t1).xyz;
			return normalize(cross(dpdx, dpdy));
		}

		vec3 getViewNormal(const vec2 uv) {
			#if NORMAL_VECTOR_TYPE == 2
				return normalize(textureLod(tNormal, uv, 0.).rgb);
			#elif NORMAL_VECTOR_TYPE == 1
				return unpackRGBToNormal(textureLod(tNormal, uv, 0.).rgb);
			#else
				return computeNormalFromDepth(uv);
			#endif
		}

		vec3 getSceneUvAndDepth(vec3 sampleViewPos) {
			vec4 sampleClipPos = cameraProjectionMatrix * vec4(sampleViewPos, 1.);
			vec2 sampleUv = sampleClipPos.xy / sampleClipPos.w * 0.5 + 0.5;
			float sampleSceneDepth = getDepth(sampleUv);
			return vec3(sampleUv, sampleSceneDepth);
		}
		
		void main() {
			float depth = getDepth(vUv.xy);
			if (depth >= 1.0) {
				discard;
				return;
			}
			vec3 viewPos = getViewPosition(vUv, depth);
			vec3 viewNormal = getViewNormal(vUv);

			float radiusToUse = radius;
			float distanceFalloffToUse = thickness;
			#if SCREEN_SPACE_RADIUS == 1
				float radiusScale = getViewPosition(vec2(0.5 + float(SCREEN_SPACE_RADIUS_SCALE) / resolution.x, 0.0), depth).x;
				radiusToUse *= radiusScale;
				distanceFalloffToUse *= radiusScale;
			#endif

			#if SCENE_CLIP_BOX == 1
				vec3 worldPos = (cameraWorldMatrix * vec4(viewPos, 1.0)).xyz;
				float boxDistance = length(max(vec3(0.0), max(sceneBoxMin - worldPos, worldPos - sceneBoxMax)));
				if (boxDistance > radiusToUse) {
					discard;
					return;
				}
			#endif
			
			vec2 noiseResolution = vec2(textureSize(tNoise, 0));
			vec2 noiseUv = vUv * resolution / noiseResolution;
			vec4 noiseTexel = textureLod(tNoise, noiseUv, 0.0);
			vec3 randomVec = noiseTexel.xyz * 2.0 - 1.0;
			vec3 tangent = normalize(vec3(randomVec.xy, 0.));
			vec3 bitangent = vec3(-tangent.y, tangent.x, 0.);
			mat3 kernelMatrix = mat3(tangent, bitangent, vec3(0., 0., 1.));

			const int DIRECTIONS = SAMPLES < 30 ? 3 : 5;
			const int STEPS = (SAMPLES + DIRECTIONS - 1) / DIRECTIONS;
			float ao = 0.0;
			for (int i = 0; i < DIRECTIONS; ++i) {
				
				float angle = float(i) / float(DIRECTIONS) * PI;
				vec4 sampleDir = vec4(cos(angle), sin(angle), 0., 0.5 + 0.5 * noiseTexel.w); 
				sampleDir.xyz = normalize(kernelMatrix * sampleDir.xyz);

				vec3 viewDir = normalize(-viewPos.xyz);
				vec3 sliceBitangent = normalize(cross(sampleDir.xyz, viewDir));
				vec3 sliceTangent = cross(sliceBitangent, viewDir);
				vec3 normalInSlice = normalize(viewNormal - sliceBitangent * dot(viewNormal, sliceBitangent));
				
				vec3 tangentToNormalInSlice = cross(normalInSlice, sliceBitangent);
				vec2 cosHorizons = vec2(dot(viewDir, tangentToNormalInSlice), dot(viewDir, -tangentToNormalInSlice));
				
				for (int j = 0; j < STEPS; ++j) {
					vec3 sampleViewOffset = sampleDir.xyz * radiusToUse * sampleDir.w * pow(float(j + 1) / float(STEPS), distanceExponent);	

					vec3 sampleSceneUvDepth = getSceneUvAndDepth(viewPos + sampleViewOffset);
					vec3 sampleSceneViewPos = getViewPosition(sampleSceneUvDepth.xy, sampleSceneUvDepth.z);
					vec3 viewDelta = sampleSceneViewPos - viewPos;
					if (abs(viewDelta.z) < thickness) {
						float sampleCosHorizon = dot(viewDir, normalize(viewDelta));
						cosHorizons.x += max(0., (sampleCosHorizon - cosHorizons.x) * mix(1., 2. / float(j + 2), distanceFallOff));
					}		

					sampleSceneUvDepth = getSceneUvAndDepth(viewPos - sampleViewOffset);
					sampleSceneViewPos = getViewPosition(sampleSceneUvDepth.xy, sampleSceneUvDepth.z);
					viewDelta = sampleSceneViewPos - viewPos;
					if (abs(viewDelta.z) < thickness) {
						float sampleCosHorizon = dot(viewDir, normalize(viewDelta));
						cosHorizons.y += max(0., (sampleCosHorizon - cosHorizons.y) * mix(1., 2. / float(j + 2), distanceFallOff));
					}
				}

				vec2 sinHorizons = sqrt(1. - cosHorizons * cosHorizons);
				float nx = dot(normalInSlice, sliceTangent);
				float ny = dot(normalInSlice, viewDir);
				float nxb = 1. / 2. * (acos(cosHorizons.y) - acos(cosHorizons.x) + sinHorizons.x * cosHorizons.x - sinHorizons.y * cosHorizons.y);
				float nyb = 1. / 2. * (2. - cosHorizons.x * cosHorizons.x - cosHorizons.y * cosHorizons.y);
				float occlusion = nx * nxb + ny * nyb;
				ao += occlusion;
			}

			ao = clamp(ao / float(DIRECTIONS), 0., 1.);		
		#if SCENE_CLIP_BOX == 1
			ao = mix(ao, 1., smoothstep(0., radiusToUse, boxDistance));
		#endif
			ao = pow(ao, scale);

			gl_FragColor = FRAGMENT_OUTPUT;
		}`};function ve(e=5){let a=Math.floor(e)%2===0?Math.floor(e)+1:Math.floor(e),o=de(a),s=o.length,t=new Uint8Array(s*4);for(let n=0;n<s;++n){let r=o[n],c=2*Math.PI*r/s,d=new P(Math.cos(c),Math.sin(c),0).normalize();t[n*4]=(d.x*.5+.5)*255,t[n*4+1]=(d.y*.5+.5)*255,t[n*4+2]=127,t[n*4+3]=255}let i=new se(t,a,a);return i.wrapS=N,i.wrapT=N,i.needsUpdate=!0,i}function de(e){let a=Math.floor(e)%2===0?Math.floor(e)+1:Math.floor(e),o=a*a,s=Array(o).fill(0),t=Math.floor(a/2),i=a-1;for(let n=1;n<=o;){if(t===-1&&i===a?(i=a-2,t=0):(i===a&&(i=0),t<0&&(t=a-1)),s[t*a+i]!==0){i-=2,t++;continue}else s[t*a+i]=n++;i++,t--}return s}var j={low:[8,.35],medium:[12,.4],high:[16,.45],ultra:[24,.5]},B={low:[6,.28],medium:[9,.36],high:[12,.45],ultra:[20,.65]},ue={low:[8],medium:[14],high:[20],ultra:[32]},_={low:[.045,1.1,3.6],medium:[.06,1,3.3],high:[.07,.9,3],ultra:[.1,.75,2.6]},G=5,he="varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",W=`
#include <packing>
#ifndef PI
#define PI 3.141592653589793
#endif
varying vec2 vUv;
uniform highp sampler2D tDepth;
uniform mat4 proj, projInv;
uniform float near, far;
// Les passes r\xE9duites tombent entre quatre texels de profondeur.
// Reprojeter au centre du texel r\xE9ellement lu \xE9vite les bandes sur les pentes.
vec2 depthCenter(vec2 uv) {
  vec2 sz = vec2(textureSize(tDepth, 0));
  return (floor(uv * sz) + .5) / sz;
}
float depthAt(vec2 uv) { return textureLod(tDepth, uv, 0.).x; }
vec3 viewPos(vec2 uv, float d) { vec2 n = uv * 2. - 1.; return vec3(projInv[0][0] * n.x + projInv[3][0], projInv[1][1] * n.y + projInv[3][1], -1.) / (projInv[2][3] * (d * 2. - 1.) + projInv[3][3]); }
float viewZ(vec2 uv) { return perspectiveDepthToViewZ(depthAt(uv), near, far); }
vec2 toUv(vec3 p) { vec4 c = proj * vec4(p, 1.); return c.xy / c.w * .5 + .5; }
bool outside(vec2 uv) { return uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.; }
// normale depuis la profondeur : voisin le plus proche de chaque c\xF4t\xE9 (pas de faux relief sur les bords des objets)
vec3 normalAt(vec2 uv, vec3 P) {
  vec2 px = 1. / vec2(textureSize(tDepth, 0));
  vec2 a = uv - vec2(px.x, 0.), b = uv + vec2(px.x, 0.), c = uv - vec2(0., px.y), d = uv + vec2(0., px.y);
  vec3 l = viewPos(a, depthAt(a)), r = viewPos(b, depthAt(b)), bo = viewPos(c, depthAt(c)), t = viewPos(d, depthAt(d));
  vec3 dx = abs(l.z - P.z) < abs(r.z - P.z) ? P - l : r - P, dy = abs(bo.z - P.z) < abs(t.z - P.z) ? P - bo : t - P;
  return normalize(cross(dx, dy));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`,xe=`
uniform highp sampler2D tDepth;
uniform int pas;
void main() { gl_FragColor = vec4(texelFetch(tDepth, min(ivec2(gl_FragCoord.xy) * pas + pas / 2, textureSize(tDepth, 0) - 1), 0).r, 0., 0., 1.); }`,ge=W+`
uniform sampler2D tNoise;
uniform float radius, fade;
uniform vec3 sunView;
uniform float csLen;
#ifdef REDUIT
// Un point lu loin du centre est pris dans une copie r\xE9duite : la carte y retrouve ses voisins au lieu de relire toute l'image (le plus gros du
// co\xFBt de l'occlusion). Sa position est celle du point vraiment lu, d\xE9cal\xE9e d'un huiti\xE8me de la distance au plus : invisible sous le grain du calcul.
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
    // relief minimal compt\xE9 : la profondeur est arrondie (environ 1 cm \xE0 100 m), et cet arrondi ne doit pas passer pour un creux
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
  // ombre de contact : un petit rayon vers le soleil ; touch\xE9 si un objet proche passe devant (\xE9paisseur limit\xE9e)
  if (dot(N, sunView) > .05 && dist < 40.) {
    // d\xE9calage uniforme (25 valeurs r\xE9parties, effac\xE9es par le flou 5 x 5) : le cosinus du bruit en r\xE9p\xE9tait certaines,
    // et l'ombre d'un objet proche de la cam\xE9ra se d\xE9coupait en peigne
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
}`,Se=`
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
}`,we=W+`
uniform sampler2D tColor;
uniform highp sampler2D tRoof;
uniform mat4 camWorld, view;
uniform float time, wet, roofHalf, roofSize, fade;
uniform vec3 sky;
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
vec2 ripple(vec2 p, float t) { // ronds de pluie : une goutte par case, \xE0 un instant au hasard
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
  vec3 col = sky * (.7 + .5 * clamp((camWorld * vec4(R, 0.)).y, 0., 1.)); // pas d'objet touch\xE9 : le ciel couvert
  float len = .14; vec3 p = P + N * .03;
  for (int i = 0; i < SSR_STEPS; ++i) {
    len *= 1.16; p += R * len;
    vec2 uv = toUv(p);
    if (outside(uv) || p.z > -near) break;
    float dz = viewZ(uv) - p.z;
    if (dz > 0. && dz < .35 + len * 2.) {
      vec3 a = p - R * len, b = p; // affinage du point touch\xE9
      for (int k = 0; k < 4; ++k) { vec3 m = (a + b) * .5; if (viewZ(toUv(m)) - m.z > 0.) b = m; else a = m; }
      uv = toUv(b);
      float edge = smoothstep(0., .07, min(min(uv.x, 1. - uv.x), min(uv.y, 1. - uv.y)));
      col = mix(col, min(textureLod(tColor, uv, 0.).rgb, vec3(12.)), edge);
      break;
    }
  }
  float refl = fres * wetK * (.6 + .4 * puddle);
  gl_FragColor = vec4(col * refl, wetK * (.1 + .22 * puddle));
}`,Ee=`
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 dir;
void main() {
  vec4 c = textureLod(tSrc, vUv, 0.) * .2;
  for (int i = 1; i <= 4; ++i) { float w = .2 * (1. - float(i) / 5.); c += (textureLod(tSrc, vUv + dir * float(i), 0.) + textureLod(tSrc, vUv - dir * float(i), 0.)) * w; }
  gl_FragColor = c / (.2 + .2 * (.8 + .6 + .4 + .2) * 2. / 2.);
}`,fe=`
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
}`,Re=`
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 texel;
vec3 s(float x, float y) { return textureLod(tSrc, vUv + vec2(x, y) * texel, 0.).rgb; }
void main() {
  // Filtre 1-2-1 s\xE9parable. Regrouper les quatre texels par axe en
  // deux lectures bilin\xE9aires, y compris pour les dimensions impaires.
  vec2 f = fract(vUv / texel - .5);
  vec2 w = (.75 - .5 * f);
  vec2 a = -(.25 * (1. - f)) / w - f;
  vec2 b = 1. + .25 * f / (1. - w) - f;
  vec3 top = mix(s(b.x,a.y), s(a.x,a.y), w.x);
  vec3 bottom = mix(s(b.x,b.y), s(a.x,b.y), w.x);
  gl_FragColor = vec4(mix(bottom,top,w.y),1.);
}`,ye=`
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
}`,Te=W+`
uniform vec2 sunUv;
uniform vec3 sunCol;
uniform float aspect;
void main() {
  vec2 dd = (vUv - sunUv) / float(RAYS) * .9, uv = vUv - dd * hash(gl_FragCoord.xy);
  float acc = 0., w = 1.;
  for (int i = 0; i < RAYS; ++i) { uv -= dd; acc += step(.99999, depthAt(clamp(uv, 0., 1.))) * w; w *= .962; }
  float far = length((vUv - sunUv) * vec2(aspect, 1.));
  gl_FragColor = vec4(sunCol * acc / float(RAYS) * exp(-far * 3.2), 1.); // seulement pr\xE8s du soleil : ailleurs, ils voilaient toute l'image
}`,Pe=`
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
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, sat); // vie basse : couleurs qui s'\xE9teignent
  gl_FragColor = vec4(c, 1.);
#ifdef SRGB_TRANSFER
  gl_FragColor = sRGBTransferOETF(gl_FragColor);
#endif
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; // pas de bandes dans les d\xE9grad\xE9s
}`,pe={[K]:"ACES_FILMIC_TONE_MAPPING",[Y]:"AGX_TONE_MAPPING",[X]:"NEUTRAL_TONE_MAPPING",[Z]:"REINHARD_TONE_MAPPING"},S=(e,a,o={})=>new oe(Math.max(1,e),Math.max(1,a),{type:J,depthBuffer:!1,...o}),g=(e,a,o={},s={})=>new ie({vertexShader:he,fragmentShader:e,uniforms:a,defines:o,depthTest:!1,depthWrite:!1,toneMapped:!1,...s}),b={proj:{value:new y},projInv:{value:new y},near:{value:.05},far:{value:500}},M=new P,C=new P,w=new x,Ie={...le,active:!1,saturation:1,key:"",cfg:null,t:null,m:null,quad:null,comps:new Map,noise:null,w:0,h:0,clock:0,options(e,a){let o=(t,i,n)=>i[t??n]?t??n:"off",s=e.fxOn&&!e.perfMode?{ao:o(e.fxAo,j,"medium"),cs:o(e.fxShadows,B,"high"),ssr:o(e.fxRefl,ue,"high"),bloom:o(e.fxBloom,_,"high"),flare:e.fxFlare!==!1,rays:e.fxRays!==!1,aa:a.mode==="fsr"?4:a.samples,scale:e.fxScale??.5,compact:ce(e)}:null;return s&&s.ao==="off"&&s.cs==="off"&&s.ssr==="off"&&s.bloom==="off"&&!s.flare&&!s.rays&&(s=null),s},keyOf(e,a){let o=this.options(e,a);return o?JSON.stringify(o):""},next:null,isReady(e){return this.next?.key===e&&this.next.done},async warm(e,a,o,s,t){let i=this.options(a,o),n=JSON.stringify(i);this.dropNext();let r=this.next={key:n,done:!1},c=this.chain();this.renderer=e,this.t=this.m=null,this.comps=new Map,this.cfg=i,this.build(i);let d=e.getRenderTarget(),h=new Set,E=s.userData.fx||{},v=p=>p.traverse(u=>{for(let m of[].concat(u.material||[])){let T=e.properties.get(m).currentProgram;T&&h.add(T)}});try{let p=!!(this.m.ssr&&E.wet&&E.roof),u=new L(2,2),m=new k,T=new V,z=A=>{let D=new H(u,A);D.frustumCulled=!1,m.add(D)};e.setRenderTarget(this.t.scene),e.compile(s,t),v(s);for(let A of Object.values(this.m))z(A);e.setRenderTarget(this.t.mips?.[0]||this.t.aoA||this.t.scene),e.compile(m,T),v(m),m.clear(),z(this.composite(e,p,!1)),this.m.rays&&E.rays&&z(this.composite(e,p,!0)),e.setRenderTarget(null),e.compile(m,T),v(m),u.dispose()}finally{e.setRenderTarget(d),r.chain=this.chain(),this.restore(c)}for(let p=performance.now()+8e3;performance.now()<p;await new Promise(u=>setTimeout(u,16))){for(let u of h)u.isReady()&&h.delete(u);if(!h.size)break}r.done=!0},chain(){return{t:this.t,m:this.m,comps:this.comps,cfg:this.cfg,noise:this.noise,quad:this.quad,w:this.w,h:this.h,compact:this.compact}},restore(e){Object.assign(this,e)},dropNext(){let e=this.next;if(this.next=null,e?.chain){let a=this.chain(),o=this.active;this.restore(e.chain),this.dispose(),this.restore(a),this.active=o}},follow(e){this.renderer.getDrawingBufferSize(w),this.resize(Math.max(1,Math.round(w.x*e)),Math.max(1,Math.round(w.y*e)))},configure(e,a,o,s=1){let t=this.options(a,o),i=t?JSON.stringify(t):"";this.renderer=e,i!==this.key&&(this.dispose(),this.key=i,this.cfg=t,t&&this.isReady(i)?(this.restore(this.next.chain),this.next=null):(this.dropNext(),t&&this.build(t))),this.contact=t&&B[t.cs],this.ao=t&&j[t.ao],this.bloom=t&&_[t.bloom],this.active=!!t,ne.configure(e,o,s,!!t),t&&(e.getDrawingBufferSize(w),this.resize(Math.max(1,Math.round(w.x*s)),Math.max(1,Math.round(w.y*s))))},build(e){e.aa=Math.min(e.aa,this.renderer.capabilities.maxSamples),this.noise=ve(),this.quad=new re;let a=this.renderer.extensions.has("EXT_color_buffer_float")?{format:Q,internalFormat:"R11F_G11F_B10F"}:{},o=this.renderer.getContext(),s=e.compact&&a.format&&(!e.aa||o.getInternalformatParameter(o.RENDERBUFFER,o.R11F_G11F_B10F,o.SAMPLES)?.includes(e.aa));this.compact=!!s;let t=this.t={scene:S(2,2,{...s?a:{},samples:e.aa,depthBuffer:!0,depthTexture:new ae(2,2,I)}),aoA:e.ao!=="off"||e.cs!=="off"?S(2,2):null,aoB:e.ao!=="off"||e.cs!=="off"?S(2,2):null,ssr:e.ssr!=="off"?S(2,2):null,ssrB:e.ssr!=="off"?S(2,2):null,flare:e.flare?S(2,2,a):null,rays:e.rays?S(2,2,a):null,mips:e.bloom!=="off"||e.flare?Array.from({length:G},()=>S(2,2,a)):null},i={type:I,format:$,minFilter:F,magFilter:F};e.ao!=="off"&&a.format&&(t.d4=S(2,2,i),t.d16=S(2,2,i));let n={value:t.scene.depthTexture},r=this.m={};if(t.aoA){let[d,h]=j[e.ao]||[0,0],[E,v]=B[e.cs]||[0,0];r.ao=g(ge,{...b,tDepth:n,tNoise:{value:this.noise},radius:{value:h},fade:{value:120},sunView:{value:new P(0,1,0)},csLen:{value:v}},{AO_SAMPLES:d,CS_STEPS:E,...t.d4?{REDUIT:1}:{}}),t.d4&&(Object.assign(r.ao.uniforms,{tD4:{value:t.d4.texture},tD16:{value:t.d16.texture},taille:{value:new x}}),r.reduit=g(xe,{tDepth:n,pas:{value:4}})),r.blur=g(Se,{tSrc:{value:null},dir:{value:new x}})}t.ssr&&(r.ssr=g(we,{...b,tDepth:n,tColor:{value:t.scene.texture},tRoof:{value:null},camWorld:{value:new y},view:{value:new y},time:{value:0},wet:{value:1},roofHalf:{value:0},roofSize:{value:1},fade:{value:120},sky:{value:new O}},{SSR_STEPS:ue[e.ssr][0]})),t.ssr&&(r.streak=g(Ee,{tSrc:{value:t.ssr.texture},dir:{value:new x}})),t.mips&&(r.pre=g(fe,{tSrc:{value:null},texel:{value:new x},threshold:{value:1}},{PREFILTER:1}),r.down=g(fe,{tSrc:{value:null},texel:{value:new x},threshold:{value:1}}),r.up=g(Re,{tSrc:{value:null},texel:{value:new x}},{},{blending:q,transparent:!0})),t.flare&&(r.flare=g(ye,{tSrc:{value:t.mips[1].texture},amount:{value:1},aspect:{value:1}})),t.rays&&(r.rays=g(Te,{...b,tDepth:n,sunUv:{value:new x},sunCol:{value:new O},aspect:{value:1}},{RAYS:32})),this.w=this.h=0;let c=this.renderer;if(c?.compileAsync){let d=new k,h=new L(2,2),E=c.getRenderTarget();for(let v of Object.values(r)){let p=new H(h,v);p.frustumCulled=!1,d.add(p)}try{c.setRenderTarget(t.mips?.[0]||t.aoA||t.scene),c.compileAsync(d,new V).catch(()=>{}).finally(()=>h.dispose())}finally{c.setRenderTarget(E)}}},resize(e,a){if(e===this.w&&a===this.h)return;this.w=e,this.h=a;let o=this.t,s=Math.ceil(e*this.cfg.scale),t=Math.ceil(a*this.cfg.scale);o.scene.setSize(e,a),o.aoA?.setSize(s,t),o.aoB?.setSize(s,t),o.ssr?.setSize(s,t),o.ssrB?.setSize(s,t),o.d4?.setSize(Math.ceil(e/4),Math.ceil(a/4)),o.d16?.setSize(Math.ceil(e/16),Math.ceil(a/16)),o.flare?.setSize(Math.ceil(e/4),Math.ceil(a/4)),o.rays?.setSize(Math.ceil(e/4),Math.ceil(a/4)),o.mips?.forEach((i,n)=>i.setSize(Math.max(1,e>>n+1),Math.max(1,a>>n+1)))},composite(e,a,o){let s=(a?1:0)+(o?2:0)+4*e.toneMapping,t=this.comps.get(s);if(t&&t.outputSpace===e.outputColorSpace)return t.material;let i=this.cfg,n={};this.t.aoA&&(n.USE_AO=1),a&&(n.USE_SSR=1),i.bloom!=="off"&&(n.USE_BLOOM=1),i.flare&&(n.USE_FLARE=1),o&&(n.USE_RAYS=1),pe[e.toneMapping]&&(n[pe[e.toneMapping]]=1),e.outputColorSpace===ee&&(n.SRGB_TRANSFER=1),t?.material.dispose();let r=this.t,c=g(Pe,{tScene:{value:r.scene.texture},tAO:{value:r.aoA?.texture},tSSR:{value:r.ssrB?.texture},tBloom:{value:r.mips?.[0].texture},tFlare:{value:r.flare?.texture},tRays:{value:r.rays?.texture},aoK:{value:1},csK:{value:.5},bloomK:{value:0},sat:{value:1},toneMappingExposure:{value:1}},n);return this.comps.set(s,{material:c,outputSpace:e.outputColorSpace}),c},target(){return this.active&&this.t?this.t.scene:null},pass(e,a,o){this.quad.material=a,e.setRenderTarget(o),this.quad.render(e)},render(e,a,o=this.renderer,s=null){let t=this.t,i=this.m,n=this.cfg,r=e.userData.fx||{},c=o.info,d=o.autoClear,h=s||o.getRenderTarget(),E=c.autoReset;s||c.reset(),c.autoReset=!1,s?w.set(s.width,s.height):o.getDrawingBufferSize(w),this.resize(w.x,w.y),a.updateMatrixWorld(),b.proj.value.copy(a.projectionMatrix),b.projInv.value.copy(a.projectionMatrixInverse),b.near.value=a.near,b.far.value=a.far,o.setRenderTarget(t.scene),o.render(e,a),o.autoClear=!1;let v=e.fog,p=v?v.near+(v.far-v.near)*.45:150,u=r.interieur===!0,m=u||v&&.2126*v.color.r+.7152*v.color.g+.0722*v.color.b>.2;if(i.ao){let l=i.ao.uniforms;l.fade.value=p,r.sun?(M.copy(r.sun.position).sub(r.sun.target.position).normalize().transformDirection(a.matrixWorldInverse),l.sunView.value.copy(M)):l.sunView.value.set(0,0,0),t.d4&&(l.taille.value.set(t.scene.width,t.scene.height),i.reduit.uniforms.pas.value=4,this.pass(o,i.reduit,t.d4),i.reduit.uniforms.pas.value=16,this.pass(o,i.reduit,t.d16)),this.pass(o,i.ao,t.aoA),i.blur.uniforms.tSrc.value=t.aoA.texture,i.blur.uniforms.dir.value.set(1/t.aoA.width,0),this.pass(o,i.blur,t.aoB),i.blur.uniforms.tSrc.value=t.aoB.texture,i.blur.uniforms.dir.value.set(0,1/t.aoA.height),this.pass(o,i.blur,t.aoA)}let T=!!(i.ssr&&r.wet&&r.roof);if(T){let l=i.ssr.uniforms;l.camWorld.value.copy(a.matrixWorld),l.view.value.copy(a.matrixWorldInverse),l.time.value=this.clock=performance.now()/1e3,l.wet.value=r.wet,l.tRoof.value=r.roof,l.roofHalf.value=r.roofHalf,l.roofSize.value=r.roofSize,l.fade.value=p,v&&l.sky.value.copy(v.color),this.pass(o,i.ssr,t.ssr),i.streak.uniforms.dir.value.set(0,1.6/t.ssr.height),this.pass(o,i.streak,t.ssrB)}if(t.mips){let l=_[n.bloom]||_.high,R=t.mips;i.pre.uniforms.tSrc.value=t.scene.texture,i.pre.uniforms.texel.value.set(1/t.scene.width,1/t.scene.height),i.pre.uniforms.threshold.value=l[m?2:1],this.pass(o,i.pre,R[0]);for(let f=1;f<G;f++)i.down.uniforms.tSrc.value=R[f-1].texture,i.down.uniforms.texel.value.set(1/R[f-1].width,1/R[f-1].height),this.pass(o,i.down,R[f]);for(let f=G-1;f>0;f--)i.up.uniforms.tSrc.value=R[f].texture,i.up.uniforms.texel.value.set(1/R[f].width,1/R[f].height),this.pass(o,i.up,R[f-1])}i.flare&&(i.flare.uniforms.amount.value=u?0:m?.025:.035,i.flare.uniforms.aspect.value=t.scene.width/t.scene.height,this.pass(o,i.flare,t.flare));let z=!1;if(i.rays&&r.rays&&r.sun){M.copy(r.sun.position).sub(r.sun.target.position).normalize();let l=M.dot(a.getWorldDirection(C));l>.15&&(C.copy(a.position).addScaledVector(M,1e3).project(a),i.rays.uniforms.sunUv.value.set(C.x*.5+.5,C.y*.5+.5),i.rays.uniforms.sunCol.value.copy(r.sun.color).multiplyScalar(.36*r.sun.intensity/2.6*te.smoothstep(l,.15,.9)),i.rays.uniforms.aspect.value=t.scene.width/t.scene.height,this.pass(o,i.rays,t.rays),z=!0)}let A=this.composite(o,T,z),D=A.uniforms;D.sat.value=this.saturation,D.toneMappingExposure.value=o.toneMappingExposure,D.bloomK.value=(_[n.bloom]||[0])[0]*(u?.4:1),D.csK.value=m?.55:.3,this.pass(o,A,h),o.autoClear=d,c.autoReset=E},dispose(){if(this.t){for(let e of Object.values(this.t))(Array.isArray(e)?e:[e]).forEach(a=>a?.dispose());this.t.scene.depthTexture&&this.t.scene.depthTexture.dispose();for(let e of Object.values(this.m))e.dispose();for(let e of this.comps.values())e.material.dispose();this.comps.clear(),this.noise?.dispose(),this.quad?.dispose(),this.t=this.m=this.cfg=null,this.active=!1}}};export{Ie as postfx};
