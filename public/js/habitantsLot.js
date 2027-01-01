// Tous les habitants et passants en deux dessins (un pour le corps de soldat habillé, un pour les tenues cousues), et deux
// dans la carte d'ombres. Leurs os sont dans une seule table : une ligne par personnage, envoyée seulement quand sa pose change.
// Mêmes modèles, mêmes poses, mêmes couleurs que les personnages dessinés un par un. Tout cas particulier (mort, otage, arme,
// emote avec décor, tenue transparente ou animée…) repasse au personnage normal, image pour image.
// En Ultra performance (couleurs unies), les matières réalistes passent toutes au shader simple (tools/three-patches.js), celles des lots
// aussi : il contient les mêmes morceaux, le motif, la couleur et la lueur sont donc les mêmes ; rugosité et métal n'y servent à rien.
import * as T from "three";

const MAX = 64, LARGE = 512, TETE = 8, OS_MAX = (LARGE - TETE) / 4, SOMMETS = 150000, INDEX = 800000;
const RIEN = [], M = new T.Matrix4();

// Table d'une ligne : [numéro du motif], puis pour chaque partie (0 : corps, 1 : visière ou métal) [couleur, rugosité] [lueur, métal], puis les os dès la 8e case.
function peau(s, U, partie, look) {
  Object.assign(s.uniforms, U);
  // L’octet libre de la tenue cousue contient le poids du tissu. La rafale
  // utilise une case libre de la table de pose, sans envoi ni dessin de plus.
  const cloth=partie==="partie";
  const attrib=cloth?"vec2 partie":"float "+partie+"; attribute float souplesse";
  s.vertexShader = `attribute vec4 skinIndex; attribute vec4 skinWeight; ${look ? `attribute ${attrib}; varying highp vec2 hQui;` : ""} uniform highp sampler2D hOs;
    mat4 hOsDe(float b, int r) { int c = ${TETE} + int(b) * 4; return mat4(texelFetch(hOs, ivec2(c, r), 0), texelFetch(hOs, ivec2(c + 1, r), 0), texelFetch(hOs, ivec2(c + 2, r), 0), texelFetch(hOs, ivec2(c + 3, r), 0)); }
  ` + s.vertexShader
    .replace("#include <skinbase_vertex>", "")
    .replace("#include <skinnormal_vertex>", "objectNormal = (hPose * vec4(objectNormal, 0.)).xyz;")
    .replace("#include <skinning_vertex>", "transformed = (hPose * vec4(transformed, 1.)).xyz;")
    .replace("#include <batching_vertex>", `#include <batching_vertex>
      int hRang = int(getIndirectIndex(gl_DrawID)); mat4 hPose = hOsDe(skinIndex.x, hRang) * skinWeight.x + hOsDe(skinIndex.y, hRang) * skinWeight.y;
      if (skinWeight.z + skinWeight.w > 0.) hPose += hOsDe(skinIndex.z, hRang) * skinWeight.z + hOsDe(skinIndex.w, hRang) * skinWeight.w;
      ${look ? `hQui = vec2(float(hRang), ${cloth?"partie.x":partie});` : ""}`);
  if (!look) return;
  s.vertexShader=s.vertexShader.replace("#include <project_vertex>", `
    float tissu=${cloth?"partie.y/255.":"souplesse"};
    if (tissu>0.) {
      vec4 vent=texelFetch(hOs,ivec2(5,hRang),0);
      if (vent.w>.001) {
        vec3 pos=(batchingMatrix*vec4(transformed,1.)).xyz;
        float phase=dot(pos,vec3(8.8,10.7,4.4));
        float flap=.84+.19*sin(6.1*vent.z-phase)+.093*sin(11.8*vent.z+phase*1.72);
        vec3 shift=vec3(vent.x*flap,.007*vent.w*sin(7.6*vent.z-phase),vent.y*flap);
        transformed += (shift*mat3(batchingMatrix))*tissu;
      }
    }
    #include <project_vertex>`);
  s.fragmentShader = "varying highp vec2 hQui; uniform highp sampler2D hOs; uniform sampler2DArray hMotifs; uniform sampler2D hVisiere;\n" + s.fragmentShader
    .replace("#include <map_fragment>", `int hRang = int(hQui.x + .5), hPart = int(hQui.y + .5);
      vec4 hA = texelFetch(hOs, ivec2(1 + hPart * 2, hRang), 0), hB = texelFetch(hOs, ivec2(2 + hPart * 2, hRang), 0); diffuseColor.rgb = hA.rgb;
      #ifdef USE_MAP
        vec2 hX = dFdx(vMapUv), hY = dFdy(vMapUv); float hMotif = texelFetch(hOs, ivec2(0, hRang), 0).x;
        if (hPart > 0) diffuseColor *= textureGrad(hVisiere, vMapUv, hX, hY);
        else if (hMotif < 0.) diffuseColor *= textureGrad(map, vMapUv, hX, hY);
        else diffuseColor *= textureGrad(hMotifs, vec3(vMapUv, hMotif), hX, hY);
      #endif`)
    .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = hB.rgb;")
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = hA.a;")
    .replace("#include <metalnessmap_fragment>", "float metalnessFactor = hB.a;");
}

/** Matière que le lot sait reproduire : opaque, mate ou métallique, sans relief ni lueur dessinée, côté face. */
export const simple = m => m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && m.visible && !m.transparent && m.opacity === 1 && !m.emissiveMap && !m.roughnessMap && !m.metalnessMap && !m.alphaMap && !m.aoMap && !m.bumpMap
  && !m.alphaTest && !m.flatShading && !m.wireframe && m.depthWrite && m.depthTest && m.side === T.FrontSide && m.envMapIntensity === 1;
/** Tenue cousue : toutes ses matières en une seule forme (numéro de matière par sommet), ou null si elle doit rester seule. */
export function coudre(meshes) {
  if (!meshes?.length || meshes.length > 2) return null; const sk = meshes[0].skeleton; let n = 0, k = 0;
  for (const m of meshes) {
    const a = m.geometry.attributes; if (!m.isSkinnedMesh || m.skeleton !== sk || !m.visible || !m.castShadow || m.receiveShadow || !simple(m.material) || m.material.map || m.material.normalMap || !m.material.vertexColors || !m.geometry.index) return null;
    if (!(a.normal?.array instanceof Int8Array) || !(a.color?.array instanceof Uint16Array) || a.color.itemSize !== 3 || !(a.skinIndex?.array instanceof Uint8Array) || !(a.skinWeight?.array instanceof Uint8Array)) return null;
    n += a.position.count; k += m.geometry.index.count;
  }
  const g = forme(n, k); let v = 0, t = 0;
  meshes.forEach((m, q) => {
    const a = m.geometry.attributes, c = a.position.count, I = m.geometry.index;
    for (const s of ["position", "color", "skinIndex", "skinWeight"]) g.attributes[s].array.set(a[s].array, v * a[s].itemSize);
    for (let i = 0; i < c; i++) { for (let j = 0; j < 3; j++) g.attributes.normal.array[(v + i) * 4 + j] = a.normal.array[i * 3 + j]; g.attributes.partie.array[(v + i) * 4] = q; g.attributes.partie.array[(v+i)*4+1] = a.souplesse?.array[i] || 0; }
    for (let i = 0; i < I.count; i++) g.index.array[t++] = I.array[i] + v;
    v += c;
  });
  return g;
}
function forme(n, k) {
  const g = new T.BufferGeometry(), B = (s, A, i, norme) => g.setAttribute(s, new T.BufferAttribute(new A(n * i), i, norme));
  B("position", Float32Array, 3); B("normal", Int8Array, 4, true); B("color", Uint16Array, 3, true); B("skinIndex", Uint8Array, 4); B("skinWeight", Uint8Array, 4, true); B("partie", Uint8Array, 4);
  g.setIndex(new T.BufferAttribute(new Uint32Array(k), 1)); return g;
}

export class HabitantsLot {
  /** Il faut WebGL et l'envoi groupé ; sinon tout reste dessiné un par un. */
  static ok(game) { const r = game.renderer; return !!r.isWebGLRenderer && !!r.getContext().getExtension("WEBGL_multi_draw"); }

  /** voulue : définition des motifs demandée par le réglage en cours (character.js). */
  constructor(game, chars = [], voulue = null) {
    this.voulue = voulue; this.game = game; this.renderer = game.renderer; this.scene = game.scene; this.enabled = true; this.tour = 0; this.vus = 0; this.seuls = 0; this.attendus = 0; this.vuAllege = 0; this.cadre = null;
    this.places = new Array(MAX).fill(null); this.formes = new Map(); this.motifs = []; this.sales = new Uint8Array(MAX);
    this.data = new Float32Array(LARGE * MAX * 4); this.table = new T.DataTexture(this.data, LARGE, MAX, T.RGBAFormat, T.FloatType); this.table.needsUpdate = true;
    this.U = { hOs: { value: this.table }, hMotifs: { value: null }, hVisiere: { value: null } };
    this.ombre = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, colorWrite: false });
    this.ombre.onBeforeCompile = s => peau(s, { hOs: this.U.hOs }, "", false); this.ombre.customProgramCacheKey = () => "habitants-ombre-1";
    this.cousu = this.lot(new T.MeshStandardMaterial({ color: "#ffffff", vertexColors: true }), "habitants-cousus-2", "partie", SOMMETS, INDEX, forme(3, 3)); this.soldat = null;
    const s = chars.find(c => c.one?.mesh); if (s) this.habille(s);
  }
  lot(mat, clef, partie, v, k, premiere) {
    mat.onBeforeCompile = s => peau(s, this.U, partie, true); mat.customProgramCacheKey = () => clef;
    const b = new T.BatchedMesh(MAX, v, k, mat); b.name = clef; b.customDepthMaterial = this.ombre; b.castShadow = true;
    b.frustumCulled = b.perObjectFrustumCulled = b.sortObjects = b.matrixAutoUpdate = false; b.boundingSphere = new T.Sphere(); b.vus = 0;
    const id = b.addGeometry(premiere); for (let i = 0; i < MAX; i++) { b.addInstance(id); b.setVisibleAt(i, false); }
    // une seule table de positions pour les deux lots
    if (this.cousu) { b._matricesTexture.dispose(); b._matricesTexture = this.cousu._matricesTexture; }
    this.scene.add(b); return b;
  }
  /** Lot du corps de soldat : la matière vient du premier rencontré, tous partagent la même forme et le même relief. */
  habille(c) {
    const src = c.one.mat, mat = src.clone(), corps = c.materials.find(m => !/visor/i.test(m.name)), visiere = c.materials.find(m => /visor/i.test(m.name)), g = c.one.mesh.geometry;
    this.base = corps.userData.base?.map || corps.map; mat.map = this.base; mat.emissiveMap = null; mat.color = new T.Color(1, 1, 1); mat.emissive = new T.Color(0, 0, 0); mat.visible = true;
    this.relief = src.normalMap; this.U.hVisiere.value = visiere.map; this.motifsNeufs(corps.map?.image?.width || 512);
    this.soldat = this.lot(mat, "habitants-soldats-2", "visiere", g.attributes.position.count, g.index.count, g); this.corps = g;
  }

  /** Pendant le chargement : la tenue de chacun est cousue et son motif envoyé. Avant, c'était fait dans l'image où il
   *  apparaissait (4 à 11 ms d'image figée), et la table entière était refaite quand une couche manquait. */
  prepare(attendus = 0) {
    this.attendus = attendus; const g = this.game, vus = new Set(), tous = [...g.npcPool?.values() || RIEN, [...g.npcs?.values() || RIEN].map(o => o.char)].flat();
    const s = this.soldat ? null : tous.find(c => !c.model && c.one?.mesh?.visible); if (s) this.habille(s);
    if (this.soldat && this.portes().size + 2 + this.attendus > this.couches) this.refait(this.cote);
    let envoi = false;
    for (const c of tous) {
      if (vus.has(c.skin)) continue; vus.add(c.skin); const p = { un: null }; this.tenue(p, c);
      if (p.un && p.id >= 0 && this.motif(p.un.mat.map, true) >= 0) envoi = true;
    }
    if (envoi) { const gl = this.renderer.getContext(); this.renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, this.gl); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
    // rien n'est encore parti vers la carte graphique : le premier envoi prend tout, ces plages seraient renvoyées pour rien
    const f = this.cousu.geometry; for (const a of [...Object.values(f.attributes), f.index]) a?.clearUpdateRanges();
  }

  /** Une tenue de plus, prête d'avance (passant qui remplacera un disparu). */
  ajoute(c) { const p = { un: null }; this.tenue(p, c); if (p.un && p.id >= 0) { this.attendus = Math.max(0, this.attendus - 1); this.motif(p.un.mat.map); } }

  // ---------- Motifs des tenues : une couche par motif, copiée telle quelle ----------
  /** Motifs différents portés dans la partie (personnages en réserve compris). */
  portes() {
    const vus = new Set(); for (const l of [...this.game.npcPool?.values() || RIEN, [...this.game.npcs?.values() || RIEN].map(o => o.char)]) for (const c of l) if (c.one && !c.model && c.one.mat.map !== this.base) vus.add(c.one.mat.map);
    return vus;
  }
  motifsNeufs(cote) {
    // autant de couches que de motifs différents dans la partie, plus ceux des passants à venir, plus deux d'avance
    const vus = this.portes();
    this.motifsLibres(); const r = this.renderer, gl = r.getContext(), n = this.couches = Math.max(4, vus.size + 2 + this.attendus); this.cote = cote;
    const t = this.gl = gl.createTexture(), tex = this.U.hMotifs.value = new T.DataArrayTexture(null, 1, 1, 1);
    r.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(cote)) + 1, gl.SRGB8_ALPHA8, cote, cote, n);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, w, gl.CLAMP_TO_EDGE);
    const p = r.properties.get(tex); p.__webglTexture = t; p.__webglInit = true; this.finesse = 0;
  }
  /** Table refaite : chacun retrouve sa couche tout de suite, y compris ceux déjà passés dans cette image. */
  refait(cote) {
    this.motifsNeufs(cote);
    for (const p of this.places) if (p) { p.motif = null; if (!p.un || !p.pris) continue; const map = p.un.mat.map; if (map !== this.base && map.image.width !== cote) continue; p.motif = this.motif(map); p.map = map; p.version = map.version; this.data[p.i * LARGE * 4] = p.motif; this.sales[p.i] = 1; }
  }
  motifsLibres() {
    const tex = this.U.hMotifs.value; if (!tex) return; this.renderer.getContext().deleteTexture(this.gl); this.renderer.properties.remove(tex); this.renderer.state.unbindTexture?.(); this.U.hMotifs.value = null; this.motifs.length = 0; this.gl = null;
  }
  /** Couche de ce motif : -1 pour la texture d'origine, -2 si elle ne peut pas entrer dans le lot.
   *  serie : plusieurs motifs à la suite, les niveaux réduits sont calculés une seule fois à la fin (voir prepare). */
  motif(map, serie = false) {
    if (map === this.base) return -1;
    if (!map?.isCanvasTexture || map.wrapS !== T.ClampToEdgeWrapping || map.wrapT !== T.ClampToEdgeWrapping || map.minFilter !== T.LinearMipmapLinearFilter || map.magFilter !== T.LinearFilter || map.colorSpace !== T.SRGBColorSpace || map.image.width !== map.image.height) return -2;
    // nouvelle définition des tenues (réglage) : tout est recopié. Une tenue restée à une autre taille que celle du réglage est dessinée
    // seule : elle ne fait jamais refaire la table (deux tailles mêlées la faisaient refaire à chaque image).
    if (map.image.width !== this.cote) { if (this.voulue && map.image.width !== this.voulue()) return -2; this.refait(map.image.width); }
    let i = this.motifs.findIndex(x => x.map === map); if (i >= 0 && this.motifs[i].v === map.version) return i;
    if (i < 0) {
      i = this.motifs.length;
      if (i >= this.couches) { // plein : la place d'un motif que plus personne ne porte, sinon une table plus grande
        i = this.motifs.findIndex((_, k) => !this.places.some(p => p && p.motif === k));
        if (i < 0) { this.refait(this.cote); return this.motif(map, serie); }
      }
    }
    const r = this.renderer, gl = r.getContext(), A = gl.TEXTURE_2D_ARRAY, e = gl.getExtension("EXT_texture_filter_anisotropic"), f = Math.min(map.anisotropy, r.capabilities.getMaxAnisotropy());
    r.state.bindTexture(A, this.gl);
    if (e && f !== this.finesse) { this.finesse = f; gl.texParameterf(A, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.max(1, f)); }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, map.flipY); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, map.premultiplyAlpha); gl.pixelStorei(gl.UNPACK_ALIGNMENT, map.unpackAlignment); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texSubImage3D(A, 0, 0, 0, i, this.cote, this.cote, 1, gl.RGBA, gl.UNSIGNED_BYTE, map.image); if (!serie) gl.generateMipmap(A);
    this.motifs[i] = { map, v: map.version, seul: 0, garde: false }; return i;
  }
  /** La table du lot contient déjà chaque motif. La copie « un par un » de la même image, envoyée au chargement, ne sert qu'aux
   *  personnages dessinés seuls : elle est rendue à la carte graphique tant que personne n'est dessiné seul avec (5 Mo par tenue en
   *  Ultra, 75 Mo sur la Ville). Revu toutes les 2 secondes ; une copie qui a servi reste encore 20 secondes. */
  allege(S, t) {
    this.vuAllege = t; const g = this.game, seuls = new Set(), note = c => { const m = c?.one?.mat?.map; if (m) seuls.add(m); for (const x of c?.materials || RIEN) if (x.map) seuls.add(x.map); };
    note(g.me); for (const r of g.remotes?.values() || RIEN) note(r.char); for (const o of g.npcs.values()) if (o.char.root.visible && !o.char.placeLot?.pris) note(o.char);
    for (const x of this.motifs) {
      const map = x?.map; if (!map || x.garde || !S.get(map).__webglTexture) continue;
      // revenue sans passer par rend() : quelqu'un d'inconnu la dessine, elle reste pour de bon
      if (map.libreLot) { map.libreLot = false; x.garde = true; continue; }
      if (seuls.has(map)) { x.seul = t; continue; }
      if (x.seul && t - x.seul < 20000) continue;
      map.libreLot = true; map.dispose();
    }
  }
  /** Quelqu'un va être dessiné seul avec un motif dont la copie a été rendue (passant touché, joueur qui met la tenue) : la copie
   *  est refaite sur la carte graphique à partir de la couche de la table, sans rien renvoyer depuis la mémoire du jeu. Avant, le
   *  dessin d'origine (1024 points de côté en Ultra) repartait en entier au moment du tir. */
  rend(map, S) {
    map.libreLot = false; const i = this.motifs.findIndex(x => x?.map === map), x = this.motifs[i];
    // motif absent de la table ou changé depuis : envoi normal, depuis le dessin d'origine
    if (!x || x.v !== map.version || map.image.width !== this.cote || S.get(map).__webglTexture) return;
    const r = this.renderer, gl = r.getContext(), src = map.source; x.seul = performance.now();
    src.dataReady = false; try { r.initTexture(map); } finally { src.dataReady = true; } // la place est réservée, rien n'est envoyé
    const tex = S.get(map).__webglTexture; if (!tex) return;
    const avant = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); if (!this.cadre || !gl.isFramebuffer(this.cadre)) this.cadre = gl.createFramebuffer(); // refait après un redémarrage de la carte graphique
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.cadre); gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.gl, 0, i);
    // copie impossible ou refusée par le pilote : envoi normal depuis le dessin d'origine, comme avant
    if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) map.needsUpdate = true;
    else { gl.getError(); r.state.bindTexture(gl.TEXTURE_2D, tex); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, this.cote, this.cote); gl.generateMipmap(gl.TEXTURE_2D); r.state.unbindTexture(); if (gl.getError()) map.needsUpdate = true; }
    gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, null, 0, 0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, avant);
  }
  /** Personnage dessiné seul dans cette image : ses motifs rendus reviennent avant le dessin. */
  seul(c, S) { const m = c.one?.mat?.map; if (m?.libreLot) this.rend(m, S); for (const x of c.materials || RIEN) if (x.map?.libreLot) this.rend(x.map, S); }

  // ---------- Une place par personnage ----------
  /** Ce personnage peut-il être dessiné par le lot dans cette image ? Couleurs unies sans Ultra performance : un par un, comme toujours. */
  permis(o, c) {
    return !(globalThis.PLAIN3D && !this.game.slowAnims) && !o.tenu && !o.state.dead && !c.ragdoll && !c.hostage && !c.held && !c.healing && !c.emoteFx && !c.styleFx && !c.evoMeshes?.length && !c.extras?.length && !c.skateBoard && !(c.heat > 0) && !c.pullBar?.visible;
  }
  /** Forme et matières de sa tenue, revues quand la tenue change. */
  tenue(p, c) {
    const m = c.model, un = !m && c.one?.mesh?.visible ? c.one : null; p.skin = c.skin; p.modele = m || un; p.id = -1; p.sk = null; p.motif = null; p.mats = RIEN;
    if (m) {
      const clef = m.meshes[0]?.geometry; let id = this.formes.get(clef);
      if (id === undefined) { // première fois qu'on voit cette tenue : cousue en une forme, ajoutée si la place le permet
        id = -1; const g = coudre(m.meshes), b = this.cousu;
        if (g) { try { id = b.addGeometry(g); } catch { id = -1; } let os = 0; for (const x of g.attributes.skinIndex.array) if (x > os) os = x; if (os >= OS_MAX) id = -1; g.dispose(); }
        this.formes.set(clef, id);
      }
      if (id < 0 || !m.meshes.every(x => simple(x.material) && !x.material.map && x.material.vertexColors)) return;
      p.lot = this.cousu; p.id = id; p.sk = m.meshes[0].skeleton; p.mats = m.meshes.map(x => x.material);
    } else if (un) {
      if (!this.soldat) this.habille(c); const s = un.mat, corps = c.materials.find(x => !/visor/i.test(x.name)), visiere = c.materials.find(x => /visor/i.test(x.name));
      if (un.mesh.geometry !== this.corps || !simple(s) || s.normalMap !== this.relief || visiere.map !== this.U.hVisiere.value || visiere.emissiveMap) return;
      p.lot = this.soldat; p.id = 0; p.sk = un.mesh.skeleton; p.mats = [corps, visiere]; p.un = un;
    }
    p.nb = Math.min(OS_MAX, p.sk?.bones.length || 0); if (p.sk && p.sk.bones.length > OS_MAX) p.id = -1;
  }
  montre(p, v) { if (p.vu === v) return; p.vu = v; p.lot.setVisibleAt(p.i, v); p.lot.vus += v ? 1 : -1; }
  /** Rend le personnage à son dessin normal. */
  lache(p) { if (p.vu) this.montre(p, false); if (!p.pris) return; p.pris = false; p.c.pivot.visible = true; p.c.root.reusePose = false; }
  libere(i) { const p = this.places[i]; this.lache(p); p.c.placeLot = null; this.places[i] = null; }

  /** Juste avant le dessin : corps déjà posés, tenue et pièces rangées. */
  prepareRender() {
    const g = this.game; if (!this.enabled || !g.npcs || g.warmSteps > 3) return;
    const tour = ++this.tour, S = this.renderer.properties; this.vus = this.seuls = 0;
    if (this.gl && S.get(this.U.hMotifs.value).__webglTexture !== this.gl) { this.U.hMotifs.value = null; this.motifs.length = 0; this.refait(this.cote); }
    for (const o of g.npcs.values()) {
      const c = o.char; let p = c.placeLot;
      if (!p) { const i = this.places.indexOf(null); if (i < 0) { this.seuls++; if (c.root.visible) this.seul(c, S); continue; } p = c.placeLot = this.places[i] = { c, i, tour, vu: false, pris: false, inv: new T.Matrix4(), v: new Float64Array(16), x: NaN, y: 0, z: 0, q: 0, w: 0, skin: null, modele: null, lot: null, id: -1, sk: null, nb: 0, mats: RIEN, motif: null, un: null }; }
      p.tour = tour;
      if (!c.root.visible) { this.montre(p, false); continue; }
      if (!this.permis(o, c)) { this.lache(p); this.seuls++; this.seul(c, S); continue; }
      if (p.skin !== c.skin || p.modele !== (c.model || (c.one?.mesh?.visible ? c.one : null))) { this.lache(p); this.tenue(p, c); }
      if (p.id < 0 || p.un && !p.un.mesh.visible) { this.lache(p); this.seuls++; this.seul(c, S); continue; }
      this.pose(o, c, p); if (!p.pris) this.seul(c, S);
    }
    for (let i = 0; i < MAX; i++) if (this.places[i] && this.places[i].tour !== tour) this.libere(i);
    this.envoie(S);
    if (g.me) this.seul(g.me, S); for (const r of g.remotes?.values() || RIEN) if (r.char) this.seul(r.char, S);
    if (!g.warmSteps && !(tour & 63)) { const t = performance.now(); if (t - this.vuAllege > 2000) this.allege(S, t); }
    this.cousu.visible = this.cousu.vus > 0 || g.warmSteps > 0; if (this.soldat) this.soldat.visible = this.soldat.vus > 0 || g.warmSteps > 0;
  }
  pose(o, c, p) {
    const root = c.root, D = this.data, i = p.i, d = i * LARGE * 4, neuf = !p.pris;
    if (p.un) { // motif de la tenue : revu si la texture a changé
      const map = p.un.mat.map; if (p.motif === null || p.map !== map || p.version !== map.version) { p.motif = this.motif(map); p.map = map; p.version = map.version; D[d] = p.motif; this.sales[i] = 1; }
      if (p.motif < -1) { this.lache(p); this.seuls++; return; }
    }
    if (neuf || !p.vu) { p.lot.setGeometryIdAt(i, p.id); p.x = NaN; }
    if (neuf || o.neuve) { // la pose vient d'être recalculée : les os sont relus une seule fois
      root.reusePose = false; c.posee = true; root.updateMatrixWorld(); p.sk.update(); const B = p.sk.boneMatrices, n = p.nb * 16;
      if(c.fabric) c.fabric.u.toArray(D,d+20);
      else D[d+23]=0;
      D.set(B.length > n ? B.subarray(0, n) : B, d + TETE * 4); p.inv.copy(root.matrixWorld).invert(); p.x = NaN; o.neuve = false; this.sales[i] = 1;
    }
    const P = root.position, Q = root.quaternion;
    if (p.x !== P.x || p.y !== P.y || p.z !== P.z || p.q !== Q.y || p.w !== Q.w) { // il a bougé depuis : tout le corps suit
      p.x = P.x; p.y = P.y; p.z = P.z; p.q = Q.y; p.w = Q.w; root.updateMatrix(); root.matrixWorld.copy(root.matrix); this.cousu.setMatrixAt(i, M.multiplyMatrices(root.matrix, p.inv));
      for (const a of c.accessories || RIEN) if (a.visible && (!a.userData.lot || (a.userData.seul ??= a.children.some(m => m.visible)))) a.updateWorldMatrix(false, true);
    }
    const V = p.v; let k = 0, change = neuf;
    for (const m of p.mats) {
      const u = m.color, e = m.emissive, f = m.emissiveIntensity, a = e.r * f, b = e.g * f, z = e.b * f;
      if (V[k] !== u.r || V[k + 1] !== u.g || V[k + 2] !== u.b || V[k + 3] !== m.roughness || V[k + 4] !== a || V[k + 5] !== b || V[k + 6] !== z || V[k + 7] !== m.metalness) { V[k] = u.r; V[k + 1] = u.g; V[k + 2] = u.b; V[k + 3] = m.roughness; V[k + 4] = a; V[k + 5] = b; V[k + 6] = z; V[k + 7] = m.metalness; change = true; }
      k += 8;
    }
    if (change) { D.set(V, d + 4); this.sales[i] = 1; }
    if (neuf) { p.pris = true; c.pivot.visible = false; }
    root.reusePose = true; this.montre(p, true); this.vus++;
  }
  /** N'envoie que les lignes changées ; la table entière seulement la première fois. */
  envoie(S) {
    const t = this.sales, tex = S.get(this.table).__webglTexture; if (!tex || this.table.version !== S.get(this.table).__version) { t.fill(0); this.table.needsUpdate = true; return; }
    const r = this.renderer, gl = r.getContext(); let lie = false;
    for (let i = 0; i < MAX; i++) if (t[i]) {
      t[i] = 0; const p = this.places[i]; if (!p) continue;
      if (!lie) { lie = true; r.state.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i, TETE + p.nb * 4, 1, gl.RGBA, gl.FLOAT, this.data, i * LARGE * 4);
    }
  }
  /** Coupe ou remet le lot en pleine partie (tests) : les personnages reprennent aussitôt leur dessin normal. */
  active(v) { this.enabled = v; if (!v) { this.reset(); this.cousu.visible = false; if (this.soldat) this.soldat.visible = false; } }
  reset() { for (let i = 0; i < MAX; i++) if (this.places[i]) this.libere(i); }
  dispose() {
    this.reset(); this.enabled = false; for (const b of [this.cousu, this.soldat]) if (b) { b.removeFromParent(); b.dispose(); b.material.dispose(); }
    this.ombre.dispose(); this.table.dispose(); if (this.cadre) { this.renderer.getContext().deleteFramebuffer(this.cadre); this.cadre = null; } for (const x of this.motifs) if (x?.map) x.map.libreLot = false; this.motifsLibres(); this.formes.clear(); this.game = this.base = this.relief = this.corps = null; this.U.hVisiere.value = null;
  }
}
