import * as T from "three";

// Le ciel est photographié par la caméra cubique de la carte. Aucun nuage
// de ce groupe n'entre dans la liste de dessin d'une image de jeu.
export function dressSky(skyScene, sky, theme, rand){
  if(theme.skyColor||theme.cycle)return;
  const sweet=!!theme.sugar;
  // Dégradé en lumière linéaire. Conserver la direction et la luminance du
  // disque solaire pour les reflets du générateur PMREM.
  if(sweet)sky.material.fragmentShader=sky.material.fragmentShader.replace(
    "gl_FragColor = vec4( retColor, 1.0 );",
    `float altitude=clamp(direction.y,0.,1.);
     vec3 zenith=mix(vec3(.70,.96,1.),vec3(.073,.51,.89),smoothstep(0.,.7,altitude));
     vec3 horizon=mix(vec3(1.,.75,.84),zenith,smoothstep(-.07,.29,direction.y));
     float sunDisc=pow(max(0.,dot(direction,vSunDirection)),42.);
     retColor=mix(horizon,retColor,.10+sunDisc*.51)+sunDisc*vec3(.32,.27,.14);
     gl_FragColor = vec4( retColor, 1.0 );`);
  const geo=new T.SphereGeometry(1,14,10),source=geo.attributes.position,ix=geo.index.array;
  const points=[],colors=[],indices=[];
  const bottom=new T.Color(),rim=new T.Color(),top=new T.Color(),shade=new T.Color();
  function puff(a,r,y,w,h,d,sun){
    const cos=Math.cos(a),sin=Math.sin(a),first=points.length/3;
    for(let i=0;i<source.count;i++){
      const x=source.getX(i),v=source.getY(i),z=source.getZ(i);
      const rise=v<0?v*.64:v;
      points.push(cos*(r+z*d)+sin*x*w,y+rise*h,sin*(r+z*d)-cos*x*w);
      const slope=(v+.58)*.58+x*.104-z*.13;
      shade.copy(bottom).lerp(rim,Math.max(0,Math.min(1,slope*1.64))).lerp(top,Math.max(0,Math.min(1,(slope-.45)*1.92)));
      shade.multiplyScalar(sun);
      colors.push(shade.r,shade.g,shade.b);
    }
    for(let i=0;i<ix.length;i++)indices.push(first+ix[i]);
  }
  // Des masses indépendantes, à trois altitudes. Les petites volutes hachent
  // la base des grands cumulus, sans déconstruire la silhouette du sommet.
  const count=sweet?31:18;
  for(let i=0;i<count;i++){
    const high=i>=count*.61,blush=sweet?i%4!==0:i%6===1;
    const a=i*2.39996+rand()*.3,r=17+rand()*2,height=high?5.8+rand()*7:rand()*3.2-.46;
    const wide=(high?1.8:3.1)+rand()*2.9,n=high?7:12;
    bottom.setHex(blush?(sweet?0xe499c1:0xe4c4d9):0xc7dbef);
    rim.setHex(blush?(sweet?0xffbadc:0xffecf4):0xf3faff);
    top.setHex(blush?0xfff3ec:0xffffff);
    const sun=.96+rand()*.19;
    for(let k=0;k<n;k++){
      const u=(k/(n-1))*2-1,peak=1-u*u;
      const size=(.33+peak*.39)*wide*(.55+rand()*.46);
      puff(a+u*wide/r,r+rand()*1.6,height+peak*wide*.14+rand()*.49,size,size*(.59+rand()*.55),size*.91,sun);
      if(k%2===0)puff(a+u*wide/r,r-.53,height+.06,size*.76,size*.37,size*.74,sun+.015);
    }
  }
  const cloud=new T.BufferGeometry();
  cloud.setAttribute("position",new T.Float32BufferAttribute(points,3));
  cloud.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  cloud.setIndex(indices);
  const mesh=new T.Mesh(cloud,new T.MeshBasicMaterial({vertexColors:true}));
  mesh.name="Ciel de sucre";mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;
  skyScene.add(mesh);geo.dispose();
}

// Dessine un ciel dans sa cubemap avec anticrénelage : chaque face passe par une image à plat (4 échantillons, deux fois
// plus fine jusqu'à 1024) puis est réduite. Sans cela, le bord des nuages montait en escalier. Tout est rendu ensuite.
export function softCube(renderer,scene,cubeCam){
  const cube=cubeCam.renderTarget,size=Math.max(cube.width,Math.min(1024,cube.width*2));
  const flat=new T.WebGLRenderTarget(size,size,{samples:4,type:T.HalfFloatType});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{face:{value:flat.texture}},
    vertexShader:"varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader:"uniform sampler2D face;varying vec2 at;void main(){gl_FragColor=vec4(texture2D(face,at).rgb,1.);}"}));
  quad.frustumCulled=false;
  const view=new T.Camera(),old=renderer.getRenderTarget(),side=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
  if(cubeCam.coordinateSystem!==renderer.coordinateSystem){cubeCam.coordinateSystem=renderer.coordinateSystem;cubeCam.updateCoordinateSystem()}
  cubeCam.updateMatrixWorld();
  try{
    for(let i=0;i<6;i++){
      renderer.setRenderTarget(flat);renderer.render(scene,cubeCam.children[i]);
      renderer.setRenderTarget(cube,i);renderer.render(quad,view);
    }
  }finally{
    renderer.setRenderTarget(old,side,level);
    flat.dispose();quad.geometry.dispose();quad.material.dispose();
  }
}

// Émail des terminaux et des thermes. Les bords sont peints une fois dans
// la texture partagée. Les reflets chauds viennent des couleurs des sommets.
export function porcelain(g,w,h){
  const sheen=g.createLinearGradient(0,0,0,h);
  sheen.addColorStop(0,"#eeeeef");sheen.addColorStop(.04,"#fff");sheen.addColorStop(.72,"#fbfafb");sheen.addColorStop(1,"#e6edf2");
  g.fillStyle=sheen;g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=h/4)for(let x=0;x<w;x+=w/4){
    g.fillStyle="#6571892a";g.fillRect(x,y,w/4,1);g.fillRect(x,y,1,h/4);
    g.fillStyle="#ffffffaa";g.fillRect(x+1,y+1,w/4-1,1);
  }
}
export function stream(g,w,h,r){
  const base=g.createLinearGradient(0,0,w,0);
  base.addColorStop(0,"#b8e5ee");base.addColorStop(.44,"#faffff");base.addColorStop(.68,"#c2e0f6");base.addColorStop(1,"#b8e5ee");
  g.fillStyle=base;g.fillRect(0,0,w,h);
  for(let i=0;i<470;i++){
    const x=r()*w,y=r()*h,a=2+r()*5,b=r()*88+4;
    g.fillStyle=i%2?"#ffffff61":"#507baf29";
    g.fillRect(x,y,a,b);if(y+b>h)g.fillRect(x,y-h,a,b);
  }
}
