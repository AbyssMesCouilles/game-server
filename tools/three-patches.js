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
  // 10) Ombres du décor fixe gardées en cache (shadow.cacheStatic) : le décor (objets marqués staticShadow) est dessiné
  //     dans une carte à part seulement quand la zone d'ombre bouge (shadow.staticDirty) ; à chaque mise à jour, cette
  //     carte est recopiée (blit couleur + profondeur, quasi gratuit) puis seuls les objets mobiles sont dessinés.
  //     Mesuré en Décharge : les ombres prenaient 43 % du temps de la carte graphique, une image sur trois.
  rep("function WebGLShadowMap( renderer, objects, capabilities ) {\n", "function WebGLShadowMap( renderer, objects, capabilities ) {\n\n\tlet _shadowPass = 0; // 0 : tout, 1 : décor fixe seul, 2 : tout sauf le décor fixe\n");
  rep("\t\t\trenderer.setRenderTarget( shadow.map );\n\t\t\trenderer.clear();\n", "\t\t\tif ( shadow.cacheStatic === true && shadow.getViewportCount() === 1 && this.type !== VSMShadowMap ) {\n\n\t\t\t\tif ( ! shadow.staticMap || shadow.staticMap.width !== shadow.map.width || shadow.staticMap.height !== shadow.map.height ) { if ( shadow.staticMap ) shadow.staticMap.dispose(); shadow.staticMap = shadow.map.clone(); shadow.staticDirty = true; }\n\t\t\t\tif ( shadow.staticDirty ) {\n\t\t\t\t\trenderer.setRenderTarget( shadow.staticMap ); renderer.clear();\n\t\t\t\t\tconst vp0 = shadow.getViewport( 0 ); _viewport.set( _viewportSize.x * vp0.x, _viewportSize.y * vp0.y, _viewportSize.x * vp0.z, _viewportSize.y * vp0.w ); _state.viewport( _viewport );\n\t\t\t\t\tshadow.updateMatrices( light, 0 ); _frustum = shadow.getFrustum(); _shadowPass = 1; renderObject( scene, camera, shadow.camera, light, this.type ); _shadowPass = 0;\n\t\t\t\t\tshadow.staticDirty = false;\n\t\t\t\t}\n\t\t\t\trenderer.setRenderTarget( shadow.map );\n\t\t\t\tconst _gl = renderer.getContext(), _p = renderer.properties, _w = shadow.map.width, _h = shadow.map.height;\n\t\t\t\t_state.bindFramebuffer( _gl.READ_FRAMEBUFFER, _p.get( shadow.staticMap ).__webglFramebuffer ); _state.bindFramebuffer( _gl.DRAW_FRAMEBUFFER, _p.get( shadow.map ).__webglFramebuffer );\n\t\t\t\t_gl.blitFramebuffer( 0, 0, _w, _h, 0, 0, _w, _h, _gl.COLOR_BUFFER_BIT | _gl.DEPTH_BUFFER_BIT, _gl.NEAREST ); _state.bindFramebuffer( _gl.READ_FRAMEBUFFER, null ); _state.bindFramebuffer( _gl.DRAW_FRAMEBUFFER, null ); renderer.setRenderTarget( shadow.map );\n\t\t\t\t_shadowPass = 2;\n\n\t\t\t} else {\n\n\t\t\t\trenderer.setRenderTarget( shadow.map );\n\t\t\t\trenderer.clear();\n\n\t\t\t}\n");
  rep("\t\t\tshadow.needsUpdate = false;\n\n\t\t}\n\n\t\t_previousType = this.type;", "\t\t\tshadow.needsUpdate = false; _shadowPass = 0;\n\n\t\t}\n\n\t\t_previousType = this.type;");
  rep("if ( ( object.castShadow || ( object.receiveShadow && type === VSMShadowMap ) ) && ( ! object.frustumCulled || _frustum.intersectsObject( object ) ) ) {", "if ( ( object.castShadow || ( object.receiveShadow && type === VSMShadowMap ) ) && ( _shadowPass === 0 || ( _shadowPass === 1 ) === ( object.staticShadow === true ) ) && ( ! object.frustumCulled || _frustum.intersectsObject( object ) ) ) {");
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
module.exports = { threePatches, gpuPatches, patch };
