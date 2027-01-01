// Correctifs de three.js 0.170 appliqués à la compilation du jeu (plugin esbuild).
// Chaque motif doit exister une seule fois : si three.js change, la compilation échoue au lieu de casser le jeu en silence.
//
// Mesuré en partie (Conteneur, VSync coupée) : sans ces correctifs, three.js réévaluait le programme de plusieurs
// matériaux À CHAQUE IMAGE (paramètres + clé de cache en chaînes ≈ 20 Ko alloués par image, ~50 Mo/s à 2 500 FPS) :
// le ramasse-miettes tournait sans arrêt et faisait les pires images (1 % low).
const fs = require("fs");

function patch(src) {
  const rep = (a, b) => {
    const n = src.split(a).length - 1;
    if (n !== 1) throw new Error(`three.js : motif trouvé ${n} fois au lieu d'une : ${a.slice(0, 80)}`);
    src = src.replace(a, b);
  };
  // 1) Transparents double face : three.js les dessine en deux passes (dos puis face) et marque le matériau
  //    « modifié » deux fois par image → réévaluation du programme à chaque image. Une seule passe par défaut
  //    (forceSinglePass), comme la plupart des jeux : rendu identique pour les effets (anneaux, halos, rayons).
  rep("this.forceSinglePass = false;", "this.forceSinglePass = true;");
  // « Couleurs unies » (réglage Textures, Ultra performance) : quand globalThis.PLAIN3D est vrai, les matières réalistes
  // (métal, rugosité, relief) passent par le shader Lambert, bien plus court : même couleur, sans reflets. Les matières
  // elles-mêmes ne changent pas ; public/js/plain.js les fait réévaluer quand le réglage change.
  rep("const shaderID = shaderIDs[ material.type ];\n\n\t\t// heuristics", "const shaderID = globalThis.PLAIN3D && material.isMeshStandardMaterial && ! ( material.transmission > 0 ) ? 'lambert' : shaderIDs[ material.type ];\n\n\t\t// heuristics");
  rep("const shaderID = shaderIDs[ material.type ];\n\t\tlet uniforms;", "const shaderID = globalThis.PLAIN3D && material.isMeshStandardMaterial && ! ( material.transmission > 0 ) ? 'lambert' : shaderIDs[ material.type ];\n\t\tlet uniforms;");
  rep("const envMap = ( material.isMeshStandardMaterial ? cubeuvmaps : cubemaps ).get( material.envMap || environment );\n\t\tconst envMapCubeUVHeight", "const envMap = globalThis.PLAIN3D && material.isMeshStandardMaterial ? null : ( material.isMeshStandardMaterial ? cubeuvmaps : cubemaps ).get( material.envMap || environment );\n\t\tconst envMapCubeUVHeight");
  // changement du réglage : le programme et ses valeurs sont repris au prochain dessin, sans parcourir les scènes
  rep("let programs = materialProperties.programs;", "if ( material.isMeshStandardMaterial && materialProperties.plain3d !== !! globalThis.PLAIN3D ) { materialProperties.plain3d = !! globalThis.PLAIN3D; materialProperties.programs = undefined; }\n\t\t\tlet programs = materialProperties.programs;");
  rep("let needsProgramChange = false;", "let needsProgramChange = material.isMeshStandardMaterial === true && materialProperties.plain3d !== !! globalThis.PLAIN3D;");
  rep("const HAS_BUMPMAP = !! material.bumpMap;", "const HAS_BUMPMAP = !! material.bumpMap && ! globalThis.PLAIN3D;");
  rep("const HAS_NORMALMAP = !! material.normalMap;", "const HAS_NORMALMAP = !! material.normalMap && ! globalThis.PLAIN3D;");
  rep("const HAS_METALNESSMAP = !! material.metalnessMap;", "const HAS_METALNESSMAP = !! material.metalnessMap && ! globalThis.PLAIN3D;");
  rep("const HAS_ROUGHNESSMAP = !! material.roughnessMap;", "const HAS_ROUGHNESSMAP = !! material.roughnessMap && ! globalThis.PLAIN3D;");
  rep("refreshUniformsCommon( uniforms, material );\n\t\t\trefreshUniformsStandard( uniforms, material );", "refreshUniformsCommon( uniforms, material );\n\t\t\tif ( uniforms.metalness === undefined ) return;\n\t\t\trefreshUniformsStandard( uniforms, material );");
  rep("if ( material.isMeshStandardMaterial && material.envMap === null && scene.environment !== null ) {", "if ( material.isMeshStandardMaterial && material.envMap === null && scene.environment !== null && m_uniforms.envMapIntensity !== undefined ) {");
  // FSR : la scène est dessinée dans une image plus petite que l'écran ; les particules (taille en pixels) suivent.
  rep("materials.refreshMaterialUniforms( m_uniforms, material, _pixelRatio, _height,", "materials.refreshMaterialUniforms( m_uniforms, material, _pixelRatio * ( _this.pointScale || 1 ), _height,");
  // 2) Ombres : un seul matériau de profondeur pour tous les objets → il bascule instancié ↔ normal ↔ animé
  //    plusieurs fois par passe d'ombre, et chaque bascule réévalue son programme. Un matériau par type d'objet.
  rep("_depthMaterial = new MeshDepthMaterial( { depthPacking: RGBADepthPacking } ),",
    "_depthMaterial = new MeshDepthMaterial( { depthPacking: RGBADepthPacking } ), _depthMaterialI = new MeshDepthMaterial( { depthPacking: RGBADepthPacking } ), _depthMaterialS = new MeshDepthMaterial( { depthPacking: RGBADepthPacking } ),");
  rep("result = ( light.isPointLight === true ) ? _distanceMaterial : _depthMaterial;",
    "result = ( light.isPointLight === true ) ? _distanceMaterial : object.isInstancedMesh === true ? _depthMaterialI : object.isSkinnedMesh === true ? _depthMaterialS : object.isBatchedMesh === true ? _depthMaterialB : _depthMaterial;");
  rep("_depthMaterialS = new MeshDepthMaterial( { depthPacking: RGBADepthPacking } ),",
    "_depthMaterialS = new MeshDepthMaterial( { depthPacking: RGBADepthPacking } ), _depthMaterialB = new MeshDepthMaterial( { depthPacking: RGBADepthPacking } ),");
  // 4) Caches des uniforms à virgule : des tableaux JS ordinaires, nés au même endroit que ceux des booléens → V8 les
  //    crée en format générique et chaque nombre décimal stocké était alloué (≈ 10 Ko par image). Float64Array :
  //    mêmes valeurs exactes, aucune allocation. Remplis de zéros = la valeur de départ d'un uniform dans WebGL.
  rep("class SingleUniform {\n\n\tconstructor( id, activeInfo, addr ) {\n\n\t\tthis.id = id;\n\t\tthis.addr = addr;\n\t\tthis.cache = [];",
    "const _floatCache = { 0x1406: 1, 0x8b50: 2, 0x8b51: 3, 0x8b52: 4, 0x8b5a: 4, 0x8b5b: 9, 0x8b5c: 16 };\nclass SingleUniform {\n\n\tconstructor( id, activeInfo, addr ) {\n\n\t\tthis.id = id;\n\t\tthis.addr = addr;\n\t\tthis.cache = _floatCache[ activeInfo.type ] ? new Float64Array( _floatCache[ activeInfo.type ] ) : [];");
  // 5) Copie d'une matrice dans le cache d'un uniform : élément par élément (≈ 0,25 ms par image en Décharge, la fonction
  //    reçoit des tableaux de types différents et V8 la ralentit) → copie native en un bloc quand le cache est typé.
  rep("function copyArray( a, b ) {\n\n\tfor ( let i = 0, l = b.length; i < l; i ++ ) {",
    "function copyArray( a, b ) {\n\n\tif ( a.BYTES_PER_ELEMENT !== undefined && b.length <= a.length ) { a.set( b ); return; }\n\n\tfor ( let i = 0, l = b.length; i < l; i ++ ) {");
  // 6) Programmes gardés pour toute la session : three.js détruisait un shader dès que plus aucun matériau ne
  //    l'utilisait → à chaque sortie de partie ~15-18 shaders détruits, puis recompilés au chargement suivant (mesuré).
  //    Quelques dizaines de programmes au plus : gardés, ils ne coûtent presque rien. Les identifiants des shaders
  //    personnalisés sont gardés aussi (sinon une nouvelle clé de cache, donc une recompilation, pour les mêmes shaders).
  rep("\t\tif ( -- program.usedTimes === 0 ) {\n\n\t\t\t// Remove from unordered set\n\t\t\tconst i = programs.indexOf( program );\n\t\t\tprograms[ i ] = programs[ programs.length - 1 ];\n\t\t\tprograms.pop();\n\n\t\t\t// Free WebGL resources\n\t\t\tprogram.destroy();\n\n\t\t}",
    "\t\t-- program.usedTimes; // gardé (tools/three-patches.js)");
  rep("\t\t\tif ( shaderStage.usedTimes === 0 ) this.shaderCache.delete( shaderStage.code );",
    "\t\t\t// étape gardée : même code → même identifiant → même programme réutilisé (tools/three-patches.js)");
  // 3) Bogue de three.js 0.170 : le contrôle des couleurs d'un BatchedMesh lit « colorTexture » (inexistant, donc
  //    toujours différent de null) au lieu de « _colorsTexture » → son programme était réévalué à chaque image.
  rep("object.isBatchedMesh && materialProperties.batchingColor === true && object.colorTexture === null",
    "object.isBatchedMesh && materialProperties.batchingColor === true && object._colorsTexture === null");
  rep("object.isBatchedMesh && materialProperties.batchingColor === false && object.colorTexture !== null",
    "object.isBatchedMesh && materialProperties.batchingColor === false && object._colorsTexture !== null");
  // 9) Couleurs de sommets à quatre composantes (la 4e ne sert qu'à l'alignement) : une matière opaque partagée avec des
  //    formes à trois composantes changeait de programme deux fois par image. Sans transparence, la 4e n'a aucun effet.
  const ALPHA = "geometry.attributes.color && geometry.attributes.color.itemSize === 4", SEEN = " && ( material.transparent === true || material.alphaTest > 0 || material.alphaHash === true || material.blending !== NormalBlending || material.isShaderMaterial === true || material.onBeforeCompile !== Object.getPrototypeOf( material ).onBeforeCompile )"; // remplacé sur cette matière précise : public/js/redefini.js
  rep("vertexAlphas: material.vertexColors === true && !! " + ALPHA, "vertexAlphas: material.vertexColors === true && !! " + ALPHA + SEEN);
  rep("const vertexAlphas = material.vertexColors === true && !! " + ALPHA, "const vertexAlphas = material.vertexColors === true && !! " + ALPHA + SEEN);
  // 10) Clé d'une texture (14 valeurs jointes en texte) : refaite à chaque envoi, donc à chaque image pour la table des os
  //     de chaque personnage. La dernière clé est gardée tant qu'aucune des valeurs n'a changé.
  const KEYS = ["wrapS", "wrapT", "wrapR", "magFilter", "minFilter", "anisotropy", "internalFormat", "format", "type", "generateMipmaps", "premultiplyAlpha", "flipY", "unpackAlignment", "colorSpace"];
  rep("\t\tconst array = [];\n\n\t\tarray.push( texture.wrapS );", `\t\tconst old = _texKeys.get( texture );\n\t\tif ( old !== undefined && ${KEYS.map(k => `old.${k} === texture.${k}`).join(" && ")} ) return old.key;\n\n\t\tconst array = [];\n\n\t\tarray.push( texture.wrapS );`);
  rep("\t\tarray.push( texture.colorSpace );\n\n\t\treturn array.join();", `\t\tarray.push( texture.colorSpace );\n\n\t\tconst key = array.join();\n\t\t_texKeys.set( texture, { key, ${KEYS.map(k => `${k}: texture.${k}`).join(", ")} } );\n\t\treturn key;`);
  rep("\tfunction getTextureCacheKey( texture ) {", "\tconst _texKeys = new WeakMap();\n\tfunction getTextureCacheKey( texture ) {");
  // 11) Envoi d'un vecteur ou d'une couleur : trois nombres passés un par un à la carte sont trois objets alloués.
  //     Par un tableau réutilisé, rien n'est alloué.
  rep("function setValueV3f( gl, v ) {", "const _send3 = new Float32Array( 3 );\nfunction setValueV3f( gl, v ) {");
  rep("gl.uniform3f( this.addr, v.x, v.y, v.z );", "_send3[ 0 ] = v.x; _send3[ 1 ] = v.y; _send3[ 2 ] = v.z; gl.uniform3fv( this.addr, _send3 );");
  rep("gl.uniform3f( this.addr, v.r, v.g, v.b );", "_send3[ 0 ] = v.r; _send3[ 1 ] = v.g; _send3[ 2 ] = v.b; gl.uniform3fv( this.addr, _send3 );");
  // 8) compileAsync : un matériau compilé sans programme (objet ignoré par le rendu) faisait planter la vérification
  //    « prêt ? » dans un minuteur → la promesse ne se terminait JAMAIS (préchargement des cartes et des skins bloqué en
  //    silence). Un matériau sans programme n'a rien à attendre.
  rep("\t\t\t\t\t\tif ( program.isReady() ) {", "\t\t\t\t\t\tif ( program === undefined || program.isReady() ) {");
  // 9) Tampons des géométries vérifiés à chaque image pour chaque objet dessiné : boucle for…in sur les attributs, puis
  //    une recherche dans un dictionnaire (WeakMap) par attribut → la fonction JS la plus coûteuse du jeu (5 % du temps).
  //    Liste des attributs gardée par géométrie (vidée par setAttribute / deleteAttribute) et version déjà envoyée
  //    notée sur l'attribut (un symbole par moteur de rendu) : un attribut inchangé est passé en une comparaison.
  rep("function WebGLAttributes( gl ) {\n", "function WebGLAttributes( gl ) {\n\n\tconst _glv = Symbol( 'glv' );\n");
  rep("\tfunction update( attribute, bufferType ) {\n\n\t\tif ( attribute.isInterleavedBufferAttribute ) attribute = attribute.data;\n",
    "\tfunction update( attribute, bufferType ) {\n\n\t\tif ( attribute.isInterleavedBufferAttribute ) attribute = attribute.data;\n\n\t\tif ( attribute[ _glv ] === attribute.version ) return;\n");
  rep("buffers.set( attribute, createBuffer( attribute, bufferType ) );", "buffers.set( attribute, createBuffer( attribute, bufferType ) ); attribute[ _glv ] = attribute.version;");
  rep("updateBuffer( data.buffer, attribute, bufferType );", "updateBuffer( data.buffer, attribute, bufferType ); attribute[ _glv ] = attribute.version;");
  rep("\t\t\tbuffers.delete( attribute );", "\t\t\tbuffers.delete( attribute ); attribute[ _glv ] = undefined;");
  rep("\t\tfor ( const name in geometryAttributes ) {\n\n\t\t\tattributes.update( geometryAttributes[ name ], gl.ARRAY_BUFFER );\n\n\t\t}",
    "\t\tconst list = geometry._attrList || ( geometry._attrList = Object.values( geometryAttributes ) );\n\n\t\tfor ( let i = 0, n = list.length; i < n; i ++ ) attributes.update( list[ i ], gl.ARRAY_BUFFER );");
  rep("\tsetAttribute( name, attribute ) {\n\n\t\tthis.attributes[ name ] = attribute;\n", "\tsetAttribute( name, attribute ) {\n\n\t\tthis.attributes[ name ] = attribute; this._attrList = null;\n");
  rep("\tdeleteAttribute( name ) {\n\n\t\tdelete this.attributes[ name ];\n", "\tdeleteAttribute( name ) {\n\n\t\tdelete this.attributes[ name ]; this._attrList = null;\n");
  // Le VAO est déjà propre au programme et à la géométrie. Tant que la liste
  // ci-dessus, l'index et les attributs par instance sont identiques, inutile
  // de reparcourir les entrées du programme. Conserver le contrôle d'origine
  // pour les données entrelacées et l'envoi des nouvelles valeurs des buffers.
  const checkLayout = "updateBuffers = needsUpdate( object, geometry, program, index );\n\n\t\tif ( updateBuffers ) saveCache( object, geometry, program, index );";
  rep(checkLayout,
    "const layout = geometry._attrList;\n" +
    "\t\tif ( ! layout || layout !== state._layout || index !== state.index || object.instanceMatrix !== state._im || object.instanceColor !== state._ic ) {\n" +
    "\t\t\t" + checkLayout + "\n" +
    "\t\t\tstate._layout = layout && ! layout.some( a => a.isInterleavedBufferAttribute ) && ! object.instanceMatrix?.data && ! object.instanceColor?.data ? layout : null;\n" +
    "\t\t\tstate._im = object.instanceMatrix; state._ic = object.instanceColor;\n" +
    "\t\t}");
  // Les lots mobiles transmettent en général une seule plage par image.
  // Pas besoin de trier et fusionner celle-ci avec elle-même.
  const subRange = "// Not using update ranges\n\t\t\tgl.bufferSubData( bufferType, 0, array );";
  rep(subRange, subRange + "\n\n\t\t} else if ( updateRanges.length === 1 ) {\n\n\t\t\tconst range = updateRanges[ 0 ];\n\t\t\tgl.bufferSubData( bufferType, range.start * array.BYTES_PER_ELEMENT, array, range.start, range.count );\n\t\t\tattribute.clearUpdateRanges();");
  // 10) Ombres du décor fixe gardées en cache (shadow.cacheStatic) : le décor (objets marqués staticShadow) est dessiné
  //     dans une carte à part seulement quand la zone d'ombre bouge (shadow.staticDirty) ; à chaque mise à jour, cette
  //     carte est recopiée (blit couleur + profondeur, quasi gratuit) puis seuls les objets mobiles sont dessinés.
  //     Mesuré en Décharge : les ombres prenaient 43 % du temps de la carte graphique, une image sur trois.
  rep("function WebGLShadowMap( renderer, objects, capabilities ) {\n", "function WebGLShadowMap( renderer, objects, capabilities ) {\n\n\t// une profondeur neuve par carte : un clone partagerait la même texture que l'original\n\tconst _shadowDepth = ( w, h ) => { const d = new DepthTexture( w, h, UnsignedShortType ); d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter; return d; };\n\tlet _shadowPass = 0; // 0 : tout, 1 : décor fixe seul, 2 : tout sauf le décor fixe\n");
  rep("\t\t\trenderer.setRenderTarget( shadow.map );\n\t\t\trenderer.clear();\n", "\t\t\tif ( shadow.cacheStatic === true && shadow.getViewportCount() === 1 && this.type !== VSMShadowMap ) {\n\n\t\t\t\tif ( ! shadow.staticMap || shadow.staticMap.width !== shadow.map.width || shadow.staticMap.height !== shadow.map.height ) { if ( shadow.staticMap ) shadow.staticMap.dispose(); shadow.staticMap = shadow.map.clone(); if ( shadow.map.depthTexture ) shadow.staticMap.depthTexture = _shadowDepth( shadow.map.width, shadow.map.height ); shadow.staticDirty = true; }\n\t\t\t\tif ( shadow.staticDirty ) {\n\t\t\t\t\trenderer.setRenderTarget( shadow.staticMap ); renderer.clear();\n\t\t\t\t\tconst vp0 = shadow.getViewport( 0 ); _viewport.set( _viewportSize.x * vp0.x, _viewportSize.y * vp0.y, _viewportSize.x * vp0.z, _viewportSize.y * vp0.w ); _state.viewport( _viewport );\n\t\t\t\t\tshadow.updateMatrices( light, 0 ); _frustum = shadow.getFrustum(); _shadowPass = 1; renderObject( scene, camera, shadow.camera, light, this.type ); _shadowPass = 0;\n\t\t\t\t\tshadow.staticDirty = false;\n\t\t\t\t}\n\t\t\t\trenderer.setRenderTarget( shadow.map );\n\t\t\t\tconst _gl = renderer.getContext(), _p = renderer.properties, _w = shadow.map.width, _h = shadow.map.height;\n\t\t\t\t_state.bindFramebuffer( _gl.READ_FRAMEBUFFER, _p.get( shadow.staticMap ).__webglFramebuffer ); _state.bindFramebuffer( _gl.DRAW_FRAMEBUFFER, _p.get( shadow.map ).__webglFramebuffer );\n\t\t\t\t_gl.blitFramebuffer( 0, 0, _w, _h, 0, 0, _w, _h, shadow.map.depthTexture ? _gl.DEPTH_BUFFER_BIT : _gl.COLOR_BUFFER_BIT | _gl.DEPTH_BUFFER_BIT, _gl.NEAREST ); _state.bindFramebuffer( _gl.READ_FRAMEBUFFER, null ); _state.bindFramebuffer( _gl.DRAW_FRAMEBUFFER, null ); renderer.setRenderTarget( shadow.map );\n\t\t\t\t_shadowPass = 2;\n\n\t\t\t} else {\n\n\t\t\t\trenderer.setRenderTarget( shadow.map );\n\t\t\t\trenderer.clear();\n\n\t\t\t}\n");
  rep("\t\t\tshadow.needsUpdate = false;\n\n\t\t}\n\n\t\t_previousType = this.type;", "\t\t\tshadow.needsUpdate = false; _shadowPass = 0;\n\n\t\t}\n\n\t\t_previousType = this.type;");
  rep("if ( ( object.castShadow || ( object.receiveShadow && type === VSMShadowMap ) ) && ( ! object.frustumCulled || _frustum.intersectsObject( object ) ) ) {", "if ( ( object.castShadow || ( object.receiveShadow && type === VSMShadowMap ) ) && ( _shadowPass === 0 || ( _shadowPass === 1 ) === ( object.staticShadow === true ) ) && ( ! object.frustumCulled || _frustum.intersectsObject( object ) ) ) {");
  // 11) Ombres douces : three.js lisait 17 fois la carte d'ombres par pixel (profondeur rangée dans une couleur, comparée à
  //     la main). La vraie profondeur est lue par le comparateur de la carte graphique, qui mélange 4 points par lecture :
  //     les poids du filtre 3 × 3 (1-f, 1, 1, f) / 3 par axe se séparent, 4 lectures bien placées donnent la même valeur.
  //     La carte d'ombres n'écrit plus de couleur du tout. Ombres des lampes ponctuelles (non utilisées) : inchangées.
  for (const n of ["", "I", "S", "B"]) {
    const a = `_depthMaterial${n} = new MeshDepthMaterial( { depthPacking: RGBADepthPacking } )`;
    rep(a, a.replace("RGBADepthPacking }", "RGBADepthPacking, colorWrite: false }"));
  }
  rep("shadow.map = new WebGLRenderTarget( _shadowMapSize.x, _shadowMapSize.y, pars );",
    "const hw = shadow.isPointLightShadow !== true && this.type !== VSMShadowMap; if ( hw ) pars.format = RedFormat;\n\t\t\t\tshadow.map = new WebGLRenderTarget( _shadowMapSize.x, _shadowMapSize.y, pars );\n\t\t\t\tif ( hw ) shadow.map.depthTexture = _shadowDepth( _shadowMapSize.x, _shadowMapSize.y );");
  rep("const shadowMap = ( light.shadow && light.shadow.map ) ? light.shadow.map.texture : null;",
    "const shadowMap = ( light.shadow && light.shadow.map ) ? light.shadow.map.depthTexture || light.shadow.map.texture : null;");
  rep("textures.setTexture2D( v[ i ] || emptyTexture, units[ i ] );",
    "textures.setTexture2D( v[ i ] || ( this.type === 0x8b62 ? emptyShadowTexture : emptyTexture ), units[ i ] );");
  rep("const emptyShadowTexture = /*@__PURE__*/ new DepthTexture( 1, 1 );",
    "const emptyShadowTexture = new DepthTexture( 1, 1 ); emptyShadowTexture.compareFunction = LessEqualCompare; emptyShadowTexture.needsUpdate = true;");
  const chunk = (name, edit) => {
    const m = src.match(new RegExp(`var ${name} = ("(?:[^"\\\\]|\\\\.)*");`));
    if (!m) throw new Error("three.js : shader introuvable : " + name);
    let g = JSON.parse(m[1]);
    const r = (a, b) => { const n = g.split(a).length - 1; if (n !== 1) throw new Error(`three.js, ${name} : motif trouvé ${n} fois : ${a.slice(0, 80)}`); g = g.replace(a, () => b); };
    edit(r, () => g, v => { g = v; });
    src = src.replace(m[0], () => `var ${name} = ${JSON.stringify(g)};`);
  };
  // Le constructeur des corps de zombies garantit au plus deux poids par sommet.
  // Éviter les huit lectures de texels inutiles, en gardant le même ordre de
  // multiplication et les quatre poids sur tous les autres personnages.
  for (const [name, z, w] of [
    ["skinbase_vertex", "mat4 boneMatZ = getBoneMatrix( skinIndex.z );", "mat4 boneMatW = getBoneMatrix( skinIndex.w );"],
    ["skinning_vertex", "skinned += boneMatZ * skinVertex * skinWeight.z;", "skinned += boneMatW * skinVertex * skinWeight.w;"],
    ["skinnormal_vertex", "skinMatrix += skinWeight.z * boneMatZ;", "skinMatrix += skinWeight.w * boneMatW;"]
  ]) chunk(name, r => { r(z, "#ifndef PROTO_TWO_BONES\n\t" + z); r(w, w + "\n\t#endif"); });
  chunk("shadowmap_pars_fragment", (r, get, set) => {
    r("uniform sampler2D directionalShadowMap[", "uniform sampler2DShadow directionalShadowMap[");
    r("uniform sampler2D spotShadowMap[", "uniform sampler2DShadow spotShadowMap[");
    const g = get(), a = g.indexOf("float getShadow("), b = g.indexOf("vec2 cubeToUV(");
    if (a < 0 || b < a) throw new Error("three.js : getShadow introuvable");
    set(g.slice(0, a) + `float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
	vec3 p = shadowCoord.xyz / shadowCoord.w;
	p.z += shadowBias;
	if ( p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0 ) return 1.0;
	vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
	vec2 f = fract( p.xy * shadowMapSize + 0.5 ), c = p.xy - f * texelSize;
	vec2 wa = 2.0 - f, wb = 1.0 + f, a = c - ( 1.0 - f ) / wa * texelSize, b = c + ( 1.0 + f / wb ) * texelSize;
	float shadow = ( wa.x * wa.y * textureLod( shadowMap, vec3( a, p.z ), 0.0 ) + wb.x * wa.y * textureLod( shadowMap, vec3( b.x, a.y, p.z ), 0.0 )
		+ wa.x * wb.y * textureLod( shadowMap, vec3( a.x, b.y, p.z ), 0.0 ) + wb.x * wb.y * textureLod( shadowMap, vec3( b, p.z ), 0.0 ) ) / 9.0;
	return mix( 1.0, shadow, shadowIntensity );
}
` + g.slice(b));
  });
  // 12) Lumières sans effet sur le pixel : une lampe éteinte ou trop loin (couleur nulle) et l'ombre d'une face qui tourne
  //     le dos au soleil (éclairage déjà nul) étaient calculées en entier pour rien.
  chunk("lights_fragment_begin", (r, get, set) => {
    const call = "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
    const parts = get().split(call); if (parts.length !== 4) throw new Error("three.js : lumières directes introuvables");
    set(parts[0] + "if ( directLight.visible ) " + call + parts[1] + "if ( directLight.visible ) " + call + parts[2] + call + parts[3]);
    r("directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[",
      "directLight.color *= ( receiveShadow && LIT_SIDE ) ? getShadow( directionalShadowMap[");
    r("directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[",
      "directLight.color *= ( directLight.visible && receiveShadow && LIT_SIDE ) ? getShadow( spotShadowMap[");
    set("#if defined( USE_CLEARCOAT ) || defined( TOON )\n#define LIT_SIDE true\n#else\n#define LIT_SIDE dot( geometryNormal, directLight.direction ) > 0.0\n#endif\n" + get());
  });
  // 13) Ciel dessiné après les objets opaques, seulement là où il se voit (avant : tout l'écran, puis recouvert).
  rep("renderList.unshift( boxMesh, boxMesh.geometry, boxMesh.material, 0, 0, null );",
    "boxMesh.material.depthTest = true; renderList.push( boxMesh, boxMesh.geometry, boxMesh.material, 0, 0, null );");
  //     Pareil pour un fond en image (salon, écrans de chargement) : il est dessiné à la profondeur la plus lointaine.
  rep("renderList.unshift( planeMesh, planeMesh.geometry, planeMesh.material, 0, 0, null );",
    "planeMesh.material.depthTest = true; renderList.push( planeMesh, planeMesh.geometry, planeMesh.material, 0, 0, null );");
  // Un seul parcours des composantes modifiées au lieu de deux copies.
  // Le cache reste en double précision, seul le tampon WebGL est arrondi.
  for (const dim of [3, 4]) {
    const tmp = "mat" + dim + "array", upload = "gl.uniformMatrix" + dim + "fv( this.addr, false, " + tmp + " );";
    rep(tmp + ".set( elements );\n\n\t\t" + upload + "\n\n\t\tcopyArray( cache, elements );",
        "for (let i=0; i<" + dim*dim + "; i++) " + tmp + "[i] = cache[i] = elements[i];\n\t\t" + upload);
  }
  // Horde (public/js/hordeLot.js) : n'envoyer que les lignes occupées de la table des os.
  rep("state.texSubImage2D( _gl.TEXTURE_2D, 0, 0, 0, image.width, image.height, glFormat, glType, image.data );",
    "state.texSubImage2D( _gl.TEXTURE_2D, 0, 0, 0, image.width, texture.usedRows || image.height, glFormat, glType, image.data );");
  // Matrices de peau : écrire directement dans la texture des os. Les
  // matrices non affines conservent le produit 4x4 d'origine.
  const boneProduct = "_offsetMatrix.multiplyMatrices( matrix, boneInverses[ i ] );\n\t\t\t_offsetMatrix.toArray( boneMatrices, i * 16 );";
  rep(boneProduct, `
    const a = matrix.elements, b = boneInverses[i].elements;
    if (a[3] || a[7] || a[11] || a[15] !== 1 || b[3] || b[7] || b[11] || b[15] !== 1) {
      ${boneProduct}
      continue;
    }
    const dst = i * 16;
    for (let j=0; j<16; j+=4) {
      const x=b[j], y=b[j+1], z=b[j+2], k=dst+j, t=j===12;
      boneMatrices[k]   = a[0]*x+a[4]*y+a[8]*z+(t?a[12]:0);
      boneMatrices[k+1] = a[1]*x+a[5]*y+a[9]*z+(t?a[13]:0);
      boneMatrices[k+2] = a[2]*x+a[6]*y+a[10]*z+(t?a[14]:0);
      boneMatrices[k+3] = t?1:0;
    }`);
  // Les tableaux de Matrix4 / Vector3 ne sont pas des nombres : le test de
  // Three les convertissait deux fois en chaîne pour chaque appel de dessin.
  rep("if ( firstElem <= 0 || firstElem > 0 ) return array;",
      "if ( typeof firstElem === 'number' ) return array;");
  // Les matériaux natifs remplacent la valeur des uniforms, jamais leur
  // enveloppe. Résoudre les noms une fois, au choix du programme. Garder le
  // parcours original pour les shaders personnalisés et leurs objets mutables.
  rep("materialProperties.needsLights = materialNeedsLights( material );",
      "materialProperties.needsLights = materialNeedsLights( material );\n" +
      "materialProperties.fixedUniforms = !material.isShaderMaterial && material.onBeforeCompile === Material.prototype.onBeforeCompile;");
  const list = "materialProperties.uniformsList = WebGLUniforms.seqWithValue( progUniforms.seq, materialProperties.uniforms );";
  rep(list, list + `
    if (materialProperties.fixedUniforms) {
      const seq = materialProperties.uniformsList;
      seq.bindings = seq.map(u => materialProperties.uniforms[u.id]);
    }`);
  const uploadList = "static upload( gl, seq, values, textures ) {";
  rep(uploadList, uploadList + `
    const refs = seq.bindings;
    if (refs) {
      for (let i=0; i<seq.length; i++) {
        const v=refs[i];
        if (v.needsUpdate !== false) seq[i].setValue(gl,v.value,textures);
      }
      return;
    }`);
  // Le soleil, les lampes et la caméra sont communs au rendu en cours.
  // Leurs textures restent liées à chaque changement de matériau.
  rep("markUniformsLightsNeedsUpdate( m_uniforms, refreshLights );", `
    if (materialProperties.fixedUniforms) {
      const frame = info.render.frame;
      const changed = program.lightFrame !== frame || program.lightCamera !== camera.id;
      markUniformsLightsNeedsUpdate(m_uniforms, changed);
      m_uniforms.directionalShadowMatrix.needsUpdate = changed;
      program.lightFrame = frame;
      program.lightCamera = camera.id;
    } else {
      program.lightFrame = -1;
      markUniformsLightsNeedsUpdate(m_uniforms, refreshLights);
    }`);
  // 14) Parcours de la scène : un personnage compte une soixantaine d'os, visités un par un (scène, puis ombres) pour ne
  //     rien y trouver. Une branche sans rien à dessiner est notée et sautée ; tout ajout d'objet efface la note de ses parents.
  const dessin = "for ( let p = this; p !== null && p.hasDraw === false; p = p.parent ) p.hasDraw = undefined;";
  rep("\t\tthis.frustumCulled = true;\n\t\tthis.renderOrder = 0;", "\t\tthis.frustumCulled = true;\n\t\tthis.renderOrder = 0;\n\t\tthis.hasDraw = undefined;");
  rep("\t\t\tobject.parent = this;\n\t\t\tthis.children.push( object );", "\t\t\tobject.parent = this; " + dessin + "\n\t\t\tthis.children.push( object );");
  rep("\n\t\tobject.parent = this;\n\t\tthis.children.push( object );", "\n\t\tobject.parent = this; " + dessin + "\n\t\tthis.children.push( object );");
  rep("\t\tfunction projectObject( object, camera, groupOrder, sortObjects ) {", "\t\tfunction drawable( o ) { let d = !! ( o.isMesh || o.isLine || o.isPoints || o.isSprite || o.isLight || o.isLOD ); for ( const c of o.children ) if ( drawable( c ) ) d = true; return o.hasDraw = d; }\n\t\tfunction projectObject( object, camera, groupOrder, sortObjects ) {");
  rep("\t\t\t\tprojectObject( children[ i ], camera, groupOrder, sortObjects );", "\t\t\t\tconst c = children[ i ]; if ( c.hasDraw === true || ( c.hasDraw === undefined && drawable( c ) ) ) projectObject( c, camera, groupOrder, sortObjects );");
  rep("\t\t\trenderObject( children[ i ], camera, shadowCamera, light, type );", "\t\t\tif ( children[ i ].hasDraw !== false ) renderObject( children[ i ], camera, shadowCamera, light, type );");
  // 15) Valeurs d'une matière déjà à jour. À chaque objet dessiné, three.js recopiait toutes les valeurs de sa matière
  //     (couleurs, réglages, repères des textures, brouillard converti par des puissances), puis les comparait une par une
  //     avec celles de la carte. Une photo des valeurs dit en une passe si quelque chose a changé ; sinon rien n'est recopié,
  //     et si le programme servait déjà cette matière, seules les textures, les lumières et les uniforms inconnus passent.
  rep("\tfunction refreshFogUniforms( uniforms, fog ) {", `
	const _bits = new Float64Array( 40 );
	function repere( t ) {
		if ( t.matrixAutoUpdate !== true ) return NaN;
		const s = t.__rep || ( t.__rep = new Float64Array( 9 ).fill( NaN ) ), o = t.offset, r = t.repeat, c = t.center;
		if ( s[ 0 ] !== o.x || s[ 1 ] !== o.y || s[ 2 ] !== r.x || s[ 3 ] !== r.y || s[ 4 ] !== t.rotation || s[ 5 ] !== c.x || s[ 6 ] !== c.y ) {
			s[ 0 ] = o.x; s[ 1 ] = o.y; s[ 2 ] = r.x; s[ 3 ] = r.y; s[ 4 ] = t.rotation; s[ 5 ] = c.x; s[ 6 ] = c.y;
			s[ 7 ] = s[ 7 ] >= 0 ? s[ 7 ] + 1 : 0;
		}
		return s[ 7 ] + t.id * 1048576;
	}
	// Vrai si aucune valeur n'a changé depuis le dernier appel pour cette matière.
	function memesValeurs( p, m, fog, scene, versEcran ) {
		if ( m.isMeshStandardMaterial ? m.isMeshPhysicalMaterial === true : ! ( m.isMeshLambertMaterial || m.isMeshBasicMaterial || m.isMeshDepthMaterial ) ) return false;
		if ( m.specularMap || m.displacementMap ) return false;
		const neuve = p.photo === null || p.photo === undefined;
		if ( neuve ) { p.photo = new Float64Array( 40 ).fill( NaN ); p.riche = !! ( m.alphaMap || m.bumpMap || m.normalMap || m.emissiveMap || m.lightMap || m.aoMap || m.roughnessMap || m.metalnessMap || p.envMap ); }
		const b = _bits, c = m.color, e = m.emissive, t = m.map;
		b[ 0 ] = m.opacity; b[ 1 ] = m.alphaTest; b[ 2 ] = versEcran ? m.side : m.side + 8; b[ 3 ] = t ? repere( t ) : 0;
		if ( c ) { b[ 4 ] = c.r; b[ 5 ] = c.g; b[ 6 ] = c.b; } else b[ 4 ] = b[ 5 ] = b[ 6 ] = 0;
		if ( e ) { b[ 7 ] = e.r; b[ 8 ] = e.g; b[ 9 ] = e.b; b[ 10 ] = m.emissiveIntensity; } else b[ 7 ] = b[ 8 ] = b[ 9 ] = b[ 10 ] = 0;
		if ( m.isMeshStandardMaterial ) { b[ 11 ] = m.roughness; b[ 12 ] = m.metalness; } else b[ 11 ] = b[ 12 ] = 0;
		if ( fog && m.fog === true ) { const f = fog.color, l = fog.isFog; b[ 13 ] = f.r; b[ 14 ] = f.g; b[ 15 ] = f.b; b[ 16 ] = l ? fog.near : fog.density; b[ 17 ] = l ? fog.far : - 1; } else b[ 13 ] = b[ 14 ] = b[ 15 ] = b[ 16 ] = b[ 17 ] = 0;
		let fin = 18;
		// Les autres textures : leur présence ne peut changer qu'avec le programme.
		if ( p.riche ) {
			fin = 40;
			b[ 18 ] = m.roughnessMap ? repere( m.roughnessMap ) : 0; b[ 19 ] = m.metalnessMap ? repere( m.metalnessMap ) : 0;
			b[ 20 ] = m.alphaMap ? repere( m.alphaMap ) : 0;
			b[ 21 ] = m.bumpMap ? repere( m.bumpMap ) : 0; b[ 22 ] = m.bumpMap ? m.bumpScale : 0;
			if ( m.normalMap ) { b[ 23 ] = repere( m.normalMap ); b[ 24 ] = m.normalScale.x; b[ 25 ] = m.normalScale.y; } else b[ 23 ] = b[ 24 ] = b[ 25 ] = 0;
			b[ 26 ] = m.emissiveMap ? repere( m.emissiveMap ) : 0;
			b[ 27 ] = m.lightMap ? repere( m.lightMap ) : 0; b[ 28 ] = m.lightMap ? m.lightMapIntensity : 0;
			b[ 29 ] = m.aoMap ? repere( m.aoMap ) : 0; b[ 30 ] = m.aoMap ? m.aoMapIntensity : 0;
			if ( p.envMap ) { const r = p.envMapRotation; b[ 31 ] = p.envMap.id; b[ 32 ] = r.x; b[ 33 ] = r.y; b[ 34 ] = r.z; b[ 35 ] = m.reflectivity || 0; b[ 36 ] = m.refractionRatio || 0; b[ 37 ] = m.ior || 0; b[ 38 ] = m.envMapIntensity === undefined ? 0 : m.envMapIntensity; b[ 39 ] = scene.environmentIntensity === undefined ? 0 : scene.environmentIntensity; }
			else b[ 31 ] = b[ 32 ] = b[ 33 ] = b[ 34 ] = b[ 35 ] = b[ 36 ] = b[ 37 ] = b[ 38 ] = b[ 39 ] = 0;
		}
		const s = p.photo;
		for ( let i = 0; i < fin; i ++ ) if ( s[ i ] !== b[ i ] ) { for ( ; i < fin; i ++ ) s[ i ] = b[ i ]; p.valeurs = ( p.valeurs || 0 ) + 1; return false; }
		return true;
	}
	function refreshFogUniforms( uniforms, fog ) {`);
  rep("\t\t\tconst parameters = programCache.getParameters( material, lights.state, shadowsArray, scene, object );", "\t\t\tmaterialProperties.photo = null;\n\t\t\tconst parameters = programCache.getParameters( material, lights.state, shadowsArray, scene, object );");
  rep("\t\trefreshFogUniforms: refreshFogUniforms,", "\t\trefreshFogUniforms: refreshFogUniforms,\n\t\tmemesValeurs: memesValeurs,");
  rep("\t\t\t\tif ( fog && material.fog === true ) {\n\n\t\t\t\t\tmaterials.refreshFogUniforms( m_uniforms, fog );\n\n\t\t\t\t}\n\n\t\t\t\tmaterials.refreshMaterialUniforms(",
    "\t\t\t\tconst memes = materials.memesValeurs( materialProperties, material, fog, scene, _currentRenderTarget === null );\n" +
    "\t\t\t\tif ( ! memes && fog && material.fog === true ) {\n\n\t\t\t\t\tmaterials.refreshFogUniforms( m_uniforms, fog );\n\n\t\t\t\t}\n\n\t\t\t\tif ( ! memes ) materials.refreshMaterialUniforms(");
  rep("\t\t\t\tWebGLUniforms.upload( _gl, getUniformList( materialProperties ), m_uniforms, textures );\n\n\t\t\t}\n\n\t\t\tif ( material.isShaderMaterial && material.uniformsNeedUpdate === true ) {",
    "\t\t\t\tconst liste = getUniformList( materialProperties );\n" +
    "\t\t\t\tif ( memes && liste.bindings && program.derniere === materialProperties && program.valeurs === materialProperties.valeurs ) WebGLUniforms.upload( _gl, liste.mobiles, m_uniforms, textures );\n" +
    "\t\t\t\telse { WebGLUniforms.upload( _gl, liste, m_uniforms, textures ); program.derniere = materialProperties; program.valeurs = materialProperties.valeurs; }\n\n\t\t\t}\n\n\t\t\tif ( material.isShaderMaterial && material.uniformsNeedUpdate === true ) {");
  rep("      seq.bindings = seq.map(u => materialProperties.uniforms[u.id]);",
    "      seq.bindings = seq.map(u => materialProperties.uniforms[u.id]);\n" +
    "      const mob = seq.filter( u => ! _photographies.has( u.id ) ); mob.bindings = mob.map( u => materialProperties.uniforms[ u.id ] ); seq.mobiles = mob;");
  rep("class WebGLUniforms {", "const _photographies = new Set( [ 'opacity', 'diffuse', 'emissive', 'mapTransform', 'alphaMapTransform', 'bumpMapTransform', 'normalMapTransform', 'emissiveMapTransform', 'roughnessMapTransform', 'metalnessMapTransform', 'lightMapTransform', 'aoMapTransform', 'bumpScale', 'normalScale', 'alphaTest', 'envMapRotation', 'flipEnvMap', 'envMapIntensity', 'reflectivity', 'ior', 'refractionRatio', 'lightMapIntensity', 'aoMapIntensity', 'metalness', 'roughness', 'fogColor', 'fogNear', 'fogFar', 'fogDensity' ] );\nclass WebGLUniforms {");
  // 16) Zones sans courant (public/js/power.js) : deux tableaux de 8 vecteurs renvoyés à chaque changement de programme,
  //     soit 66 envois par image, alors qu'ils ne changent presque jamais. Un numéro de version, compté une fois par rendu.
  rep("function setValueV4fArray( gl, v ) {", `let _nuitV = 0; const _nuitP = new Float64Array( 64 );
function versionNuit() { const d = globalThis.__dark; if ( ! d ) return; const p = _nuitP; let k = 0, ch = false;
	for ( let i = 0; i < 8; i ++ ) { const a = d.min[ i ], b = d.max[ i ];
		if ( p[ k ] !== a.x || p[ k + 1 ] !== a.y || p[ k + 2 ] !== a.z || p[ k + 3 ] !== a.w || p[ k + 4 ] !== b.x || p[ k + 5 ] !== b.y || p[ k + 6 ] !== b.z || p[ k + 7 ] !== b.w ) {
			p[ k ] = a.x; p[ k + 1 ] = a.y; p[ k + 2 ] = a.z; p[ k + 3 ] = a.w; p[ k + 4 ] = b.x; p[ k + 5 ] = b.y; p[ k + 6 ] = b.z; p[ k + 7 ] = b.w; ch = true; }
		k += 8; }
	if ( ch ) _nuitV ++; }
function setValueV4fArray( gl, v ) {

	if ( ( this.id === 'darkMin' || this.id === 'darkMax' ) && globalThis.__dark ) { if ( this.nuit === _nuitV ) return; this.nuit = _nuitV; }`);
  rep("\t\t\tif ( scene.matrixWorldAutoUpdate === true ) scene.updateMatrixWorld();", "\t\t\tversionNuit();\n\t\t\tif ( scene.matrixWorldAutoUpdate === true ) scene.updateMatrixWorld();");
  // 17) Uniforms communs cherchés par leur nom à chaque objet dessiné : trouvés une fois pour toutes.
  rep("\t\t\tparseUniform( info, addr, this );\n\n\t\t}\n\n\t}", "\t\t\tparseUniform( info, addr, this );\n\n\t\t}\n\n\t\tconst m = this.map; this.uVue = m.modelViewMatrix; this.uNormale = m.normalMatrix; this.uMonde = m.modelMatrix; this.uProj = m.projectionMatrix; this.uCam = m.viewMatrix; this.uOrtho = m.isOrthographic; this.uExpo = m.toneMappingExposure; this.uOmbre = m.receiveShadow;\n\n\t}");
  for (const [nom, u, v] of [["modelViewMatrix", "uVue", "object.modelViewMatrix"], ["normalMatrix", "uNormale", "object.normalMatrix"], ["modelMatrix", "uMonde", "object.matrixWorld"], ["projectionMatrix", "uProj", "camera.projectionMatrix"], ["viewMatrix", "uCam", "camera.matrixWorldInverse"], ["isOrthographic", "uOrtho", "camera.isOrthographicCamera === true"], ["toneMappingExposure", "uExpo", "_this.toneMappingExposure"], ["receiveShadow", "uOmbre", "object.receiveShadow"]])
    rep(`p_uniforms.setValue( _gl, '${nom}', ${v} );`, `if ( p_uniforms.${u} !== undefined ) p_uniforms.${u}.setValue( _gl, ${v} );`);
  // 18) Tables de données envoyées à chaque image (os, lots) : leurs réglages de filtrage font partie de leur clé, inutile de les renvoyer.
  rep("\t\t\tsetTextureParameters( textureType, texture );\n\n\t\t\tlet mipmap;\n\t\t\tconst mipmaps = texture.mipmaps;", "\t\t\tif ( texture.isDataTexture !== true || texture.compareFunction || forceUpload === true || ! ( textureProperties.regle === textureProperties.__webglTexture ) ) { setTextureParameters( textureType, texture ); textureProperties.regle = textureProperties.__webglTexture; }\n\n\t\t\tlet mipmap;\n\t\t\tconst mipmaps = texture.mipmaps;");
  // 19) Anticrénelage MSAA fondu droit dans la toile par public/js/aa.js (directOut) : ni texture ni profondeur intermédiaires.
  rep("if ( renderTarget.samples > 0 ) {\n\n\t\t\tif ( useMultisampledRTT( renderTarget ) === false ) {", "if ( renderTarget.samples > 0 && renderTarget.directOut !== true ) {\n\n\t\t\tif ( useMultisampledRTT( renderTarget ) === false ) {");
  // 20) Lampe éteinte (l'éclair des tirs, presque toujours) : ni distance ni atténuation calculées pour chaque pixel.
  chunk("lights_pars_begin", r => r("out IncidentLight light ) {\n\t\tvec3 lVector = pointLight.position - geometryPosition;",
    "out IncidentLight light ) {\n\t\tif ( pointLight.color == vec3( 0.0 ) ) { light.color = vec3( 0.0 ); light.direction = vec3( 0.0, 1.0, 0.0 ); light.visible = false; return; }\n\t\tvec3 lVector = pointLight.position - geometryPosition;"));
  // 21) Joueur caché en entier derrière un mur (game.js, vueFraiche) : absent de l'image, présent dans les ombres.
  rep("\t\tfunction projectObject( object, camera, groupOrder, sortObjects ) {\n\n\t\t\tif ( object.visible === false ) return;", "\t\tfunction projectObject( object, camera, groupOrder, sortObjects ) {\n\n\t\t\tif ( object.visible === false || object.derriere === true ) return;");
  // 22) Décor fixe (public/js/decorFondu.js) : des objets de même matière qui partagent leurs tampons et se suivent dans la
  //     liste triée partent en un seul envoi, dans le même ordre.
  rep("\t\tthis.renderOrder = 0;\n\t\tthis.hasDraw = undefined;", "\t\tthis.renderOrder = 0;\n\t\tthis.hasDraw = undefined;\n\t\tthis.lotDecor = null;\n\t\tthis.plages = null;");
  rep("\t\t\t\tif ( object.layers.test( camera.layers ) ) {\n\n\t\t\t\t\trenderObject( object, scene, camera, geometry, material, group );", `\t\t\t\tconst lot = object.lotDecor;
				if ( lot !== null && overrideMaterial === null && i + 1 < l && renderList[ i + 1 ].object.lotDecor === lot ) {
					const n = lot.suite( renderList, i, _this, scene, camera ), e = lot.ensemble;
					objects.update( e ); renderObject( e, scene, camera, e.geometry, material, null ); i += n - 1; continue;
				}
				if ( object.layers.test( camera.layers ) ) {

					renderObject( object, scene, camera, geometry, material, group );`);
  rep("\t\t\t} else {\n\n\t\t\t\trenderer.render( drawStart, drawCount );", "\t\t\t} else if ( object.plages !== null && object.plages.n > 1 ) {\n\n\t\t\t\trenderer.renderMultiDraw( object.plages.debuts, object.plages.nombres, object.plages.n );\n\n\t\t\t} else if ( object.plages !== null ) {\n\n\t\t\t\trenderer.render( object.plages.debuts[ 0 ] / object.plages.pas, object.plages.nombres[ 0 ] );\n\n\t\t\t} else {\n\n\t\t\t\trenderer.render( drawStart, drawCount );");
  // 23) Objets de même forme. Le moteur JavaScript lit un champ en un instant tant que les objets vus à cet endroit du code ont
  //     leurs champs dans le même ordre ; à partir de cinq ordres différents, il repart chercher à chaque fois. Or three.js et le
  //     jeu posent des champs un par un, plus tard, selon l'objet : 24 formes d'objets, 11 de matières, un quart du temps de
  //     calcul. Les champs sont donc posés dès la naissance, vides (undefined, ce que répond déjà un champ absent) ou avec la
  //     fonction dont l'objet hérite : aucune valeur ne change. Ne jamais demander si un de ces champs « existe » (Object.hasOwn,
  //     in) : voir public/js/redefini.js. Essais : test/formes.test.cjs.
  // Fiches du moteur : leurs champs sont relevés dans le code de three.js lui-même, aucun ne peut manquer.
  const champs = (motif, dont) => {
    const l = [...new Set([...src.matchAll(motif)].map(m => m[1]))];
    for (const c of dont) if (!l.includes(c)) throw new Error("three.js : champ de fiche introuvable : " + c);
    return l.map(c => "\tthis." + c + " = undefined;\n").join("");
  };
  const ficheMatiere = champs(/\b(?:(?:materialProperties|properties\.get\( material \))\.|p\.(?=photo\b|riche\b|valeurs\b))(\w+)/g, ["__version", "programs", "currentProgram", "uniforms", "uniformsList", "fixedUniforms", "photo", "riche", "valeurs", "toneMapping"]);
  const ficheTexture = champs(/\b(?:textureProperties|properties\.get\( texture \))\.(\w+)/g, ["__webglInit", "__webglTexture", "__version", "__cacheKey", "__currentAnisotropy", "regle"]);
  rep("function WebGLProperties() {\n", "function FicheMatiere() {\n" + ficheMatiere + "}\nfunction FicheTexture() {\n" + ficheTexture + "}\nfunction WebGLProperties() {\n");
  rep("\t\t\tmap = {};\n\t\t\tproperties.set( object, map );", "\t\t\tmap = object.isMaterial === true ? new FicheMatiere() : object.isTexture === true ? new FicheTexture() : {};\n\t\t\tproperties.set( object, map );");
  rep("\t\tthis.isMesh = true;\n\n\t\tthis.type = 'Mesh';\n", "\t\tthis.isMesh = true;\n\n\t\tthis.type = 'Mesh';\n\t\tthis.decorFixe = undefined; this.staticShadow = undefined; this.dynamicGeometry = undefined;\n\t\tthis.onBeforeRender = this.onBeforeRender; this.onAfterRender = this.onAfterRender;\n");
  rep("\t\tthis.isMaterial = true;\n", "\t\tthis.onBeforeCompile = this.onBeforeCompile; this.customProgramCacheKey = this.customProgramCacheKey; this.breezeFields = undefined;\n\t\tthis.isMaterial = true;\n");
  rep("\t\tthis.isBufferGeometry = true;\n", "\t\tthis.isBufferGeometry = true;\n\t\tthis._listeners = undefined; this.partie = undefined; this.parameters = undefined; this._attrList = undefined;\n");
  // 24) Matrices : une seule copie de updateMatrix, updateMatrixWorld et updateWorldMatrix servait aux os, aux groupes, aux objets et
  //     aux lots, qui n'ont pas les mêmes champs. Chaque famille reçoit la sienne, mot pour mot : le moteur JavaScript note alors,
  //     pour chaque copie, l'unique forme qu'il y voit. (corpsRigide.js appelle la copie d'Object3D sur la racine : même calcul.)
  /** Texte d'une fonction, de sa première ligne jusqu'à l'accolade fermante de même retrait. */
  const bloc = (debut, depuis = 0) => {
    const a = src.indexOf(debut, depuis), ligne = src.lastIndexOf("\n", a) + 1, retrait = src.slice(ligne).match(/^\t*/)[0], f = src.indexOf("\n" + retrait + "}", a) + retrait.length + 2;
    if (a < 0 || f <= a) throw new Error("three.js : fonction introuvable : " + debut);
    return { texte: src.slice(ligne, f), debut: ligne, fin: f };
  };
  const objet3D = src.indexOf("class Object3D extends EventDispatcher {");
  const matrices = ["\tupdateMatrix() {", "\tupdateMatrixWorld( force ) {", "\tupdateWorldMatrix( updateParents, updateChildren ) {"].map(d => bloc(d, objet3D).texte).join("\n\n");
  if (/\bsuper\b|\}\n\tto/.test(matrices) || matrices.split("\n\t}").length !== 4) throw new Error("three.js : boucles de matrices inattendues");
  for (const famille of ["Mesh extends Object3D", "Group extends Object3D", "Bone extends Object3D", "InstancedMesh extends Mesh"]) rep("class " + famille + " {\n", "class " + famille + " {\n\n" + matrices + "\n");
  // 25) setProgram, appelée pour chaque objet dessiné, relisait jusqu'à seize fois les mêmes champs de l'objet, de la matière et de
  //     la géométrie : lus une fois au début. Aucun ne peut changer pendant l'appel (natures de l'objet et de la matière, numéro,
  //     tableaux de la géométrie ; onBeforeCompile, seule fonction du jeu appelée au milieu, ne touche qu'au shader).
  {
    const { texte, debut, fin } = bloc("function setProgram( camera, scene, geometry, material, object ) {"), i = texte.indexOf("\n");
    const lus = { oLot: "object.isBatchedMesh", oCopies: "object.isInstancedMesh", oOs: "object.isSkinnedMesh", mStandard: "material.isMeshStandardMaterial", mShader: "material.isShaderMaterial", mLambert: "material.isMeshLambertMaterial", mBasique: "material.isMeshBasicMaterial", mNumero: "material.id", mReflets: "material.envMap", mBrouillard: "material.fog", gFormes: "geometry.morphAttributes", gAttributs: "geometry.attributes" };
    let corps = texte.slice(i);
    for (const [nom, champ] of Object.entries(lus)) {
      const motif = new RegExp("(?<![\\w$.])" + champ.replace(".", "\\.") + "\\b(?! = )", "g");
      if (corps.split(nom).length > 1 || !motif.test(corps) || new RegExp("(?<![\\w$.])" + champ.replace(".", "\\.") + " [-+*/|&?]*= ").test(corps)) throw new Error("three.js : setProgram a changé : " + champ);
      corps = corps.replace(motif, nom);
    }
    src = src.slice(0, debut) + texte.slice(0, i) + "\n\n\t\t\tconst " + Object.entries(lus).map(([nom, champ]) => nom + " = " + champ).join(", ") + ";" + corps + src.slice(fin);
  }
  // 26) Dessin d'un objet : huit copies de la même suite de fonctions (renderObject, renderBufferDirect, setProgram, memesValeurs), une par
  //     famille de matière (réaliste, Lambert, unie, autre) et d'objet (ordinaire, autre). Une matière réaliste et une matière unie n'ont
  //     pas les mêmes champs : dans une copie, le moteur JavaScript n'en voit qu'une sorte. Même code, mêmes variables partagées (les
  //     copies naissent dans la même fermeture), donc mêmes appels à la carte graphique dans le même ordre.
  {
    const N = 8, liste = f => Array.from({ length: N }, (_, k) => f(k)).join("");
    const copie = (texte, paires, k) => { for (const [a, b, n] of paires) { if (texte.split(a).length - 1 !== n) throw new Error("three.js : copie impossible : " + a); texte = texte.split(a).join(b + k + "("); } return "\n\n" + texte; };
    const dessin = bloc("function renderObject( object, scene, camera, geometry, material, group ) {"), direct = bloc("this.renderBufferDirect = function ( camera, scene, geometry, material, object, group ) {"), programme = bloc("function setProgram( camera, scene, geometry, material, object ) {");
    if (/\bthis\.|\barguments\b/.test(direct.texte.replace("this.renderBufferDirect", "")) || /\bthis\./.test(programme.texte + dessin.texte)) throw new Error("three.js : le dessin dépend de this");
    const copies = liste(k => copie(dessin.texte, [["function renderObject(", "function renderObject", 1], ["_this.renderBufferDirect(", "renderBufferDirect", 3]], k) +
      copie(direct.texte, [["this.renderBufferDirect = function (", "function renderBufferDirect", 1], ["setProgram(", "setProgram", 1]], k) +
      copie(programme.texte, [["function setProgram(", "function setProgram", 1], ["materials.memesValeurs(", "materials.memesValeurs", 1]], k));
    const choix = "\n\n\t\tfunction renderChoix( object, scene, camera, geometry, material, group ) {\n\n\t\t\tswitch ( material.sorte + object.sorte ) {\n\n" + liste(k => "\t\t\t\tcase " + k + ": return renderObject" + k + "( object, scene, camera, geometry, material, group );\n") + "\n\t\t\t}\n\n\t\t\trenderObject( object, scene, camera, geometry, material, group );\n\n\t\t}";
    src = src.slice(0, dessin.fin) + copies + choix + src.slice(dessin.fin);
    const suite = bloc("function renderObjects( renderList, scene, camera ) {"), appel = /(?<=\t| )renderObject\(/g;
    if (suite.texte.match(appel)?.length !== 2) throw new Error("three.js : renderObjects a changé");
    src = src.slice(0, suite.debut) + suite.texte.replace(appel, "renderChoix(") + src.slice(suite.fin);
    const photo = bloc("function memesValeurs( p, m, fog, scene, versEcran ) {");
    src = src.slice(0, photo.fin) + liste(k => copie(photo.texte, [["function memesValeurs(", "function memesValeurs", 1]], k)) + src.slice(photo.fin);
    rep("\t\tmemesValeurs: memesValeurs,", "\t\tmemesValeurs: memesValeurs,\n" + liste(k => "\t\tmemesValeurs" + k + ": memesValeurs" + k + ",\n").slice(0, -1));
    // Étiquettes : hors des boucles for…in (une matière recopiée champ par champ ne doit pas les emporter).
    const sortes = { Material: 6, MeshStandardMaterial: 0, MeshPhysicalMaterial: 6, MeshLambertMaterial: 2, MeshBasicMaterial: 4, Object3D: 1, Mesh: 0, InstancedMesh: 1, SkinnedMesh: 1, BatchedMesh: 1 };
    rep("\nexport { ACESFilmicToneMapping,", "\n" + Object.entries(sortes).map(([c, v]) => "Object.defineProperty( " + c + ".prototype, 'sorte', { value: " + v + " } );\n").join("") + "\nexport { ACESFilmicToneMapping,");
  }
  return src;
}

const threePatches = {
  name: "three-patches",
  setup(build) {
    build.onLoad({ filter: /[\\/]three[\\/]build[\\/]three\.module\.js$/ }, args => ({ contents: patch(fs.readFileSync(args.path, "utf8")), loader: "js" }));
  },
};
// Correctifs du moteur expérimental. Les index et les poids des squelettes
// restent partagés avec le contexte WebGL qui peut reprendre la même image.
function patchGPU(src) {
  function rep(a, b) {
    if (src.split(a).length !== 2) throw Error("Motif WebGPU absent ou ambigu dans three.js : " + a);
    src = src.replace(a, b);
  }
  // Les armes au sol utilisent un BatchedMesh sans index.
  rep("passEncoderGPU.drawIndexed( counts[ i ], count, starts[ i ] / bytesPerElement, 0, firstInstance );",
    "if (hasIndex) passEncoderGPU.drawIndexed( counts[ i ], count, starts[ i ] / bytesPerElement, 0, firstInstance ); else passEncoderGPU.draw(counts[i], count, starts[i], firstInstance);");
  // Le pilote accepte les index 16 bits et les vecteurs uint16x4 directement.
  // Les convertir en place invaliderait les tampons et formats du moteur de secours.
  rep("attribute.normalized === false && ( array.constructor === Int16Array",
    "!(usage & GPUBufferUsage.INDEX) && attribute.itemSize === 1 && attribute.normalized === false && ( array.constructor === Int16Array");
  rep("geometryAttribute.normalized === false && ( geometryAttribute.array.constructor === Int16Array",
    "geometryAttribute.itemSize === 1 && geometryAttribute.normalized === false && ( geometryAttribute.array.constructor === Int16Array");
  // La quatrième composante porte l'intensité des zones sans courant.
  rep("a[ offset + 4 ] !== v.w", "a[ offset + 3 ] !== v.w");
  // Une profondeur multisample n'a aucun niveau de mipmap en WGSL.
  rep("const level = this.levelNode === null ? '0' : this.levelNode.build( builder, 'int' );",
    "if (this.textureNode.value.isMultisampleRenderTargetTexture) return builder.format('textureDimensions(' + textureProperty + ')', this.getNodeType(builder), output); const level = this.levelNode === null ? '0' : this.levelNode.build( builder, 'int' );");
  // Les fonctions d'origine, maintenant posées sur chaque matière (23), n'étaient pas recopiées : elles effaceraient la clé de NodeMaterial.
  rep("for ( const key in material ) {\n\n\t\t\t\tnodeMaterial[ key ] = material[ key ];",
    "for ( const key in material ) {\n\n\t\t\t\tif ( ( key === 'onBeforeCompile' || key === 'customProgramCacheKey' ) && material[ key ] === Object.getPrototypeOf( material )[ key ] ) continue;\n\t\t\t\tnodeMaterial[ key ] = material[ key ];");
  // Une matière partagée peut être détruite après la perte du périphérique.
  rep("nodeBuilderState.usedTimes --;", "if (!nodeBuilderState) return super.delete(object); nodeBuilderState.usedTimes --;");
  return src;
}

const gpuPatches = {
  name: "three-webgpu",
  setup(build) {
    build.onResolve({ filter: /^three$/ }, () => ({ path: require.resolve("three/webgpu") }));
    build.onLoad({ filter: /[\\/]three[\\/]build[\\/]three\.webgpu\.js$/ }, args => ({ contents: patchGPU(fs.readFileSync(args.path, "utf8")), loader: "js" }));
  },
};
module.exports = { threePatches, gpuPatches, patch, patchGPU };
