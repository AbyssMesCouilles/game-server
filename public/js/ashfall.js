import * as T from "three";
import city from "../../shared/apocalypse.js";
import {redefini} from "./redefini.js";

// La géométrie des immeubles et des débris ne change jamais. Écrire les panneaux
// teintés directement évite ~9 000 BoxGeometry et autant de conversions en triangles.
// Deux groupes au plus, les petits objets ne projettent pas d'ombre.
export function bakeDistrict(decor,faces,look,add) {
  const batches=[[],[]];
  for(const d of decor)if(d.min&&d.look==="ruin"){
    const x=d.max[0]-d.min[0],y=d.max[1]-d.min[1],z=d.max[2]-d.min[2];
    batches[+(x*y*z<.15&&Math.max(x,y,z)<1.2)].push(d);
  }
  const euler=new T.Euler(),mat=new T.Matrix4(),rot=new T.Matrix3(),v=new T.Vector3(),n=new T.Vector3();
  for(let group=0;group<batches.length;group++){
    const batch=batches[group],count=batch.length*24;
    if(!count)continue;
    const pos=new Float32Array(count*3),norm=new Float32Array(count*3),tint=new Float32Array(count*3),uv=new Float32Array(count*2);
    const index=count<65536?new Uint16Array(count*1.5):new Uint32Array(count*1.5);
    let b=0,k=0;
    for(const d of batch){
      const [x,y,z]=d.min,[X,Y,Z]=d.max,cr=look("ruin",d.color).tint;
      mat.makeRotationFromEuler(euler.set(d.rotX||0,d.rotY||0,d.rotZ||0,"YZX"));
      rot.setFromMatrix4(mat);
      mat.scale(v.set(X-x,Y-y,Z-z)).setPosition((x+X)/2,(y+Y)/2,(z+Z)/2);
      // Même grain sur un linteau de vingt mètres et une marche de pierre.
      const repeatX=Math.max(1,(X-x)/4.5),repeatY=Math.max(1,(Y-y)/4.5),repeatZ=Math.max(1,(Z-z)/4.5);
      for(const f of faces){
        const u=f.ax[0][0]===0?repeatX:repeatZ,w=f.ax[1][0]===1?repeatY:repeatZ;
        n.fromArray(f.n).applyMatrix3(rot);
        index[k++]=b;index[k++]=b+1;index[k++]=b+2;
        index[k++]=b+1;index[k++]=b+3;index[k++]=b+2;
        for(let i=0;i<5;i++){
          if(i===3)continue;
          v.fromArray(f.p,i*3).applyMatrix4(mat).toArray(pos,b*3);
          n.toArray(norm,b*3);cr.toArray(tint,b*3);
          uv[b*2]=f.u[i*2]*u;uv[b*2+1]=f.u[i*2+1]*w;b++;
        }
      }
    }
    const geo=new T.BufferGeometry().setIndex(new T.BufferAttribute(index,1));
    geo.setAttribute("position",new T.BufferAttribute(pos,3));
    geo.setAttribute("normal",new T.BufferAttribute(norm,3));
    geo.setAttribute("uv",new T.BufferAttribute(uv,2));
    geo.setAttribute("color",new T.BufferAttribute(tint,3));
    add(geo,look("ruin").base,!!group,true);
  }
}

// Les rues rayonnent autour de l'établi. Le tampon d'indices est organisé en
// secteurs puis en couronnes, sans dupliquer les sommets ni les triangles.
// Les triangles à cheval sur plusieurs rues agrandissent les bornes du secteur.
const slices=24,rings=5;
function districtIndex(geometry){
  const index=geometry.index.array,xyz=geometry.attributes.position.array;
  const keys=new Uint8Array(index.length/3),cells=new Array(slices*rings);
  for(let i=0;i<index.length;i+=3){
    const a=3*index[i],b=3*index[i+1],c=3*index[i+2];
    const x=(xyz[a]+xyz[b]+xyz[c])/3,z=(xyz[a+2]+xyz[b+2]+xyz[c+2])/3;
    const angle=Math.min(slices-1,Math.floor((Math.atan2(z,x)+Math.PI)*(slices/(2*Math.PI))));
    const loX=Math.min(xyz[a],xyz[b],xyz[c]),hiX=Math.max(xyz[a],xyz[b],xyz[c]);
    const loZ=Math.min(xyz[a+2],xyz[b+2],xyz[c+2]),hiZ=Math.max(xyz[a+2],xyz[b+2],xyz[c+2]);
    // Les longues façades et le sol de 400 m (mode uni) traversent plusieurs
    // quartiers. Au milieu du tampon ils ne bloquent pas le retrait des extrémités.
    const key=hiX-loX>16||hiZ-loZ>16 ? (slices/2)*rings : angle*rings+Math.min(rings-1,Math.floor(Math.sqrt(x*x+z*z)/19));
    keys[i/3]=key;
    const cell=cells[key] ||= {loX:Infinity,loY:Infinity,loZ:Infinity,hiX:-Infinity,hiY:-Infinity,hiZ:-Infinity,end:0};
    cell.loX=Math.min(cell.loX,loX);cell.hiX=Math.max(cell.hiX,hiX);
    cell.loY=Math.min(cell.loY,xyz[a+1],xyz[b+1],xyz[c+1]);cell.hiY=Math.max(cell.hiY,xyz[a+1],xyz[b+1],xyz[c+1]);
    cell.loZ=Math.min(cell.loZ,loZ);cell.hiZ=Math.max(cell.hiZ,hiZ);
    cell.end+=3;
  }
  const active=cells.filter(Boolean);
  let n=0;
  for(const cell of active){const count=cell.end;cell.end=n;n+=count}
  const sorted=new index.constructor(index.length);
  for(let i=0;i<index.length;i+=3){
    const cell=cells[keys[i/3]],p=cell.end;
    sorted[p]=index[i];sorted[p+1]=index[i+1];sorted[p+2]=index[i+2];cell.end+=3;
  }
  index.set(sorted);
  return active;
}
const frustum=new T.Frustum(),clip=new T.Matrix4();
function outside(cell){
  const planes=frustum.planes;
  for(let k=0;k<6;k++){
    const p=planes[k],v=p.normal;
    if(v.x*(v.x<0?cell.loX:cell.hiX)+v.y*(v.y<0?cell.loY:cell.hiY)+v.z*(v.z<0?cell.loZ:cell.hiZ)+p.constant<-.04)return true;
  }
  return false;
}
export function trimDistrict(mesh,cached){
  const geometry=mesh.geometry;
  if(redefini(mesh,"onBeforeRender"))return;
  if(!geometry.index||geometry.index.count<30000||mesh.material.transparent||mesh.dynamicGeometry)return;
  const cells=cached||districtIndex(geometry);
  // Ne couper qu'un préfixe et un suffixe entiers, à distance du champ.
  // Les cases du milieu, même invisibles, restent dans le même appel de dessin.
  // Les maillages statiques de la carte sont déjà en coordonnées du monde.
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem);
    let lo=0,hi=cells.length-1;
    while(lo<=hi&&outside(cells[lo]))lo++;
    while(hi>lo&&outside(cells[hi]))hi--;
    const start=lo?cells[lo-1].end:0;
    // decorFondu.js : la forme n'est plus qu'une partie d'un tampon partagé
    geometry.setDrawRange((geometry.partie?.i||0)+start,cells[hi].end-start);
  };
  // Le lancer de rayon et les ombres doivent toujours disposer de la scène entière.
  mesh.onAfterRender=()=>{const p=geometry.partie;geometry.setDrawRange(p?p.i:0,p?p.n:Infinity);};
  return cells;
}

// Tous les noms, marquages d'urgence et affiches sur une seule texture.
// L'éclairage est éteint, le lettrage reste lisible en couleurs unies.
export const SIGN_ROWS=20;
export function paintSigns(g,w,r){
  const names=[...city.blocks.map(b=>b.sign),"OSSUAIRE  /  03","ZONE FERMÉE","ÉVACUATION","SILENCE"];
  for(let i=0;i<names.length;i++){
    g.save();g.translate(0,i*72);
    const warning=i>15;
    g.fillStyle=["#4d403b","#444342","#38474b","#474e45"][i%4];g.fillRect(0,0,w,72);
    g.fillStyle=i===16?"#926a32":warning?"#762d20":["#873a2d","#5a544a","#384956","#3a4946"][i%4];g.fillRect(4,4,w-8,64);
    g.strokeStyle="#b2a68e";g.strokeRect(7.5,7.5,w-15,57);
    g.fillStyle="#dfd6bc";g.font="900 41px Arial, sans-serif";g.textBaseline="middle";g.textAlign="center";
    g.fillText(names[i],w/2,38,w-110);
    for(const side of [0,1]){
      const x=side?w-26:26;g.fillStyle="#a49a7f";
      g.fillRect(x-7,19,14,32);g.fillStyle="#3d3931";
      g.fillRect(x-5,21,10,6);g.fillRect(x-5,43,10,6);
    }
    for(let k=0;k<170;k++){
      g.fillStyle=r()>.7?"#b0916950":"#110e1455";
      g.fillRect(r()*w,r()*68,1+r()*9,1+r()*4);
    }
    for(let k=0;k<8;k++){g.fillStyle="#1a19182e";g.fillRect(r()*w,1,2+r()*12,8+r()*55)}
    g.restore();
  }
}
function wash(g,x,y,radius,rgb,strength){
  const stain=g.createRadialGradient(x,y,0,x,y,radius);
  stain.addColorStop(0,"rgba("+rgb+","+strength+")");stain.addColorStop(1,"rgba("+rgb+",0)");
  g.fillStyle=stain;g.fillRect(x-radius,y-radius,radius*2,radius*2);
}
export function paintMasonry(g,w,r){
  g.fillStyle="#494e50";g.fillRect(0,0,w,w);
  for(let j=0;j<10;j++){
    const h=w/10,y=j*h;
    for(let i=-1;i<5;i++){
      const x=(i+j%2*.5)*w/5;
      const c=152+Math.floor(r()*57);
      g.fillStyle="rgb("+(c+7)+","+c+","+(c-7)+")";
      g.fillRect(x+1,y+2,w/5-2,h-4);
      g.fillStyle="rgba(255,240,216,.42)";g.fillRect(x+2,y+2,w/5-3,2);
      g.fillStyle="rgba(22,17,12,.37)";g.fillRect(x+1,y+h-5,w/5-2,4);
      for(let k=0;k<7;k++){
        g.fillStyle="rgba(30,28,18,.22)";
        g.fillRect(x+r()*w/5,y+h-4-r()*4,r()*14,2+r()*7);
      }
    }
  }
  for(let k=0;k<64;k++)wash(g,w*r(),w*r(),12+r()*72,"43,49,42",.31);
}
export function paintAsphalt(g,w,r){
  g.fillStyle="#737676";g.fillRect(0,0,w,w);
  for(let i=0;i<186;i++){
    const radius=12+r()*109,x=r()*w,y=r()*w;
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      const a=x+w*u,b=y+w*v;
      if(a< -radius||b< -radius||a>w+radius||b>w+radius)continue;
      wash(g,a,b,radius,i%3?"34,32,30":"182,175,164",.25);
    }
  }
  // Fissures secondaires, bords de bitume arrachés et longues marques de freinage.
  function crack(x,y,angle,len,depth){
    const path=new Path2D();path.moveTo(x,y);
    for(let n=0;n<len;n++){
      angle+=.97*(r()-.5);x+=Math.cos(angle)*7;y+=Math.sin(angle)*7;
      path.lineTo(x,y);
      if(depth&&r()<.19)crack(x,y,angle+(r()<.5?1:-1),7,0);
    }
    g.strokeStyle="#cfc9af66";g.lineWidth=depth?3.5:1.8;g.stroke(path);
    g.strokeStyle="#151818cb";g.lineWidth=depth?2.4:1.2;g.stroke(path);
  }
  for(let i=0;i<8;i++){
    const x=135+r()*(w-270),y=142+r()*(w-284);
    wash(g,x,y,65,"25,24,23",.34);
    for(let j=0;j<3;j++)crack(x,y,2.1*j+r(),12+r()*11,1);
  }
  for(let t=0;t<3;t++){
    g.save();g.translate(w*.5+(r()-.5)*w*.52,w*.5+(r()-.5)*w*.53);g.rotate(r()*4);
    for(let k=-68;k<68;k+=2){
      const s=.11*(k/71)**2;
      for(const side of [-1,1]){
        g.fillStyle="rgba(20,19,19,"+(.125-s)+")";g.fillRect(k,side*33+k*k*.004,2,11);
      }
    }
    g.restore();
  }
}

// Trois lots instanciés pour toute la ville. Aucun éclairage dynamique par feu,
// aucun mouvement de particules côté CPU. Le brouillard masque les plans lointains.
function instances(scene,sources,layers,material,order){
  const p=new T.PlaneGeometry(),g=new T.InstancedBufferGeometry(),count=sources.length*layers;
  g.index=p.index;g.setAttribute("position",p.attributes.position);g.setAttribute("uv",p.attributes.uv);
  const data=new Float32Array(count*4);
  for(let k=0;k<layers;k++)for(let i=0;i<sources.length;i++)data.set(sources[i],(k*sources.length+i)*4);
  g.setAttribute("origin",new T.InstancedBufferAttribute(data,4));g.instanceCount=count;
  const mesh=new T.Mesh(g,material);
  mesh.frustumCulled=false;mesh.renderOrder=order;mesh.matrixAutoUpdate=false;
  scene.add(mesh);return mesh;
}
export function ashfall(scene,{smog,embers=[],scars=[]}) {
 const clock={value:0},density={value:.45};
 const clouds=instances(scene,smog,8,new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{clock,density,haze:{value:scene.fog.color}},
   vertexShader:`
   attribute vec4 origin;
   uniform float clock;
   varying vec2 p;
   varying float opacity;
   varying float phase;
   uniform vec3 haze;
   uniform float density;
   varying vec3 tint;
   void main(){
     float seed=float(gl_InstanceID)*.618034;
     float ratio=fract(seed+clock*.075/origin.w);
     float radius=(2.5+ratio*7.5)*origin.w;
     vec3 source=origin.xyz;
     source.y+=origin.w*(.8+ratio*14.);
     source.x+=ratio*(sin(seed*37.+clock*.42)*1.65+ratio*9.)*origin.w;
     source.z+=sin(seed*55.)*ratio*2.;
     vec4 v=modelViewMatrix*vec4(source,1.);
     float depth=-v.z;
     tint=mix(vec3(.018,.022,.025),haze,smoothstep(19.,91.,depth));
     phase=seed*33.+clock*.23;
     opacity=(.86-ratio*.8)*smoothstep(0.,.095,ratio)*smoothstep(2.,8.,depth)*(1.-smoothstep(22.,85.,depth));
     v.xy+=position.xy*radius;
     gl_Position=opacity>.001?projectionMatrix*v:vec4(2.,2.,2.,1.);
     opacity*=density;
     p=uv-.5;
   }`,
   fragmentShader:`
   varying vec2 p;
   varying float opacity;
   varying float phase;
   varying vec3 tint;
   void main(){
     vec2 d=p+.042*sin(p.yx*15.+phase)+.024*cos(p.yx*22.-phase);
     float a=opacity*(1.-smoothstep(.03,.5,length(d)));
     gl_FragColor=vec4(tint,a);
     #include <colorspace_fragment>
   }`
 }),2);
 const stains=instances(scene,scars,1,new T.ShaderMaterial({
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
   vertexShader:`
   attribute vec4 origin;
   varying vec2 p;
   varying float alpha;
   void main(){
     p=uv*2.-1.;
     vec4 v=modelViewMatrix*vec4(origin.x+p.x*origin.z,.001,origin.y-p.y*origin.z,1.);
     alpha=1.-smoothstep(21.,56.,-v.z);
     gl_Position=alpha>.001?projectionMatrix*v:vec4(2.,2.,2.,1.);
   }`,
   fragmentShader:`
   varying vec2 p;
   varying float alpha;
   void main(){
     vec2 a=abs(p);
     float ragged=dot(a,a)+.11*sin(p.x*19.)*cos(p.y*14.)+.055*sin(p.y*27.+p.x*33.);
     gl_FragColor=vec4(.012,.011,.01,alpha*(1.-smoothstep(.035,.85,ragged))*.52);
     #include <colorspace_fragment>
   }`
 }),1);
 const lights=instances(scene,embers,2,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{clock,count:{value:embers.length}},
   vertexShader:`
   attribute vec4 origin;
   uniform float clock,count;
   varying vec2 p;
   varying float alpha;
   varying float floorGlow;
   void main(){
     p=uv*2.-1.;
     float k=float(gl_InstanceID);
     floorGlow=step(count,k);
     float seed=mod(k,count)*2.097;
     float t=clock*8.+seed;
     float flame=.85+.08*sin(t)+.07*sin(2.73*t);
     vec3 world=origin.xyz;
     vec4 v=modelViewMatrix*vec4(world,1.);
     float scale=origin.w*flame;
     if(floorGlow>.5){
       world.y=(world.y>0.?0.:origin.w>1.5?-4.5:world.y-origin.w*.399)+.012;
       world.xz+=vec2(p.x,-p.y)*scale*1.27;
       v=modelViewMatrix*vec4(world,1.);
     }else v.xy+=p*vec2(.82,.95)*scale;
     alpha=flame*(1.-smoothstep(12.,36.,-v.z))*smoothstep(.24,1.63,-v.z);
     gl_Position=alpha>.001?projectionMatrix*v:vec4(2.,2.,2.,1.);
   }`,
   fragmentShader:`
   varying vec2 p;
   varying float alpha;
   varying float floorGlow;
   void main(){
     float r=max(0.,1.-length(p));
     vec3 color=mix(vec3(1.,.24,.045),vec3(1.,.49,.14),r*r*r*r);
     gl_FragColor=vec4(color,alpha*(floorGlow>.5?.32*r*r:.52*r*r*r));
     #include <colorspace_fragment>
   }`
 }),3);
 const outside=scene.fog,crypt=new T.Fog(0x454c4d,6,32);
 return (dt,lite,bare)=>{
   clock.value+=dt;
   const below=scene.userData.underground;
   clouds.visible=!below&&!bare;
   clouds.geometry.instanceCount=smog.length*(lite?4:8);
   density.value=lite?.63:.45;
   stains.visible=!below&&!bare;
   lights.visible=!bare||!!below;
   lights.geometry.instanceCount=embers.length*(bare?1:2);
   scene.fog=below?crypt:outside;
 };
}
