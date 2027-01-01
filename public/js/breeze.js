import * as T from "three";
import Rail from "../../shared/metro.js";
import {redefini} from "./redefini.js";

// Un front de vent traverse la scène en diagonale. Le même déphasage spatial
// est repris dans le shader des arbres et dans la suspension des vêtements.
const clock = { value:0 };
export function windClock() { clock.value = performance.now()*.001; }
const installed = new WeakSet();
const sky=new T.Vector3(0,1,0), sample=new T.Vector3();
// Un toit coupe progressivement le vent extérieur. Le souffle d’une rame suit
// son sens de circulation sur toute sa longueur, pour les passants aussi.
export function windZone(g,c,now) {
  const p=c.root.position;
  if (g.metro) {
    c.shelter=.18; c.trainGust=0; c.trainV=0;
    for(const train of g.metro.cars) {
      const car=train.p;
      const along=Math.abs(p.x-car.x), side=Math.abs(p.z-car.z);
      if(!car.velocity || along>19 || side>9 || p.y>5.2) continue;
      if(along<Rail.HALF && side<1.6 && p.y<Rail.ROOF) { c.shelter=.04; c.trainV=car.velocity; continue; }
      const d=Math.hypot(Math.max(0,along-Rail.HALF),side,Math.max(0,p.y-3.2));
      c.trainGust+=car.velocity*.145*Math.max(0,1-d/9);
    }
  } else if (!c.windAt || now>=c.windAt) {
    c.windAt=now+385+Math.random()*185;
    sample.copy(p); sample.y+=1.65;
    const roof=g.world.raycast(sample,sky,16);
    c.shelter=roof==null?1:.16+roof*.022;
  }
}
function hook(m, kind, source, uniforms) {
  if (!m || installed.has(m)) return;
  installed.add(m);
  const prev=m.onBeforeCompile, key=m.customProgramCacheKey();
  if (!redefini(m,"onBeforeCompile")) m.breezeFields=uniforms;
  m.customProgramCacheKey=()=>key+"|brise3:"+kind;
  m.onBeforeCompile=function(shader,renderer) {
    prev.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=source[0]+"\n"+shader.vertexShader.replace("#include <project_vertex>",source[1]+"\n#include <project_vertex>");
  };
  m.needsUpdate=true;
}
const treeShader = ["uniform float briseT;", `
  {
    vec3 w = transformed;
    #ifdef USE_INSTANCING
      w = (instanceMatrix * vec4(w,1.)).xyz;
    #endif
    w = (modelMatrix * vec4(w,1.)).xyz;
    vec2 d = cameraPosition.xz - w.xz;
    float localWind = (1.-smoothstep(625.,4225.,dot(d,d))) * smoothstep(.22,4.8,w.y);
    float phase = dot(w.xz,vec2(.115,.071));
    float front = max(0.,sin(briseT*1.18-phase));
    float gust = (.31+.69*front*front)*(.86+.14*sin(briseT*.56+.8*phase));
    float flutter = sin(briseT*3.55+dot(w,vec3(.86,1.2,.54)));
    vec3 shift = vec3(.127,.009,.046)*gust + vec3(.015,.014,.023)*flutter*gust;
    #ifdef USE_INSTANCING
      shift += .019*vec3(1.,.4,-.68)*sin(6.3*briseT+w.y*3.)*gust;
      shift = vec3(dot(instanceMatrix[0].xyz,shift),dot(instanceMatrix[1].xyz,shift),dot(instanceMatrix[2].xyz,shift)) / max(.01,dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz));
    #endif
    transformed += shift * localWind;
  }`];
export function foliageWind(m) { hook(m,"arbres",treeShader,{briseT:clock}); }

// Poids au repos. Chaque valeur est stockée sur un seul octet, avec les
// couleurs et indices de peau déjà partagés entre les exemplaires de la tenue.
const lim = x=>Math.max(0,Math.min(1,x));
export function markFabric(g,L) {
  const count=L.pos.length/3, a=new Uint8Array(count);
  let any=false;
  for(let i=0;i<count;i++) {
    const bone = L.w[i][0][0], x=L.pos[i*3],y=L.pos[i*3+1],z=L.pos[i*3+2];
    let v=0;
    if (typeof bone === "string") {
      if (bone.startsWith("Spine") || bone==="Hips") {
        // Plis des pans, du col et du dos. Un torse près du corps bouge peu.
        const edge=lim((Math.hypot(x,z)-.094)*10);
        v=(.053+.24*lim((1.31-y)*3.2)+.22*lim((-z-.115)*13))*edge;
      } else if (bone.endsWith("Arm")) v=.07*lim((1.55-y)*4);
      else if (bone.endsWith("UpLeg")) v=.075*lim((1-y)*5);
      else if (bone==="Head" && z<-.112) v=.42*lim((-z-.112)*8)*lim((1.81-y)*4);
    }
    a[i]=Math.round(v*255); if(a[i]) any=true;
  }
  for (const seg of L.fabric || []) {
    for(let i=seg.from;i<seg.to;i++) {
      const t=lim((seg.pin-L.pos[3*i+1])/seg.length);
      a[i]=Math.round(255*t*t*(3-2*t)*seg.strength);
    }
    any=true;
  }
  if(any) g.setAttribute("souplesse",new T.BufferAttribute(a,1,true));
}
const fabricShader=[`attribute float souplesse;
uniform vec4 brise;
`,`
  if (souplesse>0.) {
    // Déformation en mètres après le skinning. Même vent pour un modèle en cm
    // ou en mètres, même si le personnage est de profil ou tourné de dos.
    vec3 w=(modelMatrix*vec4(transformed,1.)).xyz;
    float phase=dot(w,vec3(8.8,10.7,4.4));
    float wave = .84+.19*sin(6.1*brise.z-phase)+.093*sin(11.8*brise.z+phase*1.72);
    vec3 bend = vec3(brise.x*wave, .007*brise.w*sin(7.6*brise.z-phase), brise.y*wave)*souplesse;
    mat3 basis=mat3(modelMatrix);
    transformed += (bend * basis) / max(vec3(.00000001),vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
  }`];

// Les anciens modèles sont assemblés en repère d'os. Conserver les attaches,
// les pièces faciales, les pieds, les mains et les protections rigides.
function legacy(g,sk,base) {
  if (g.userData.windChecked || !sk || !g.attributes.skinIndex) return;
  g.userData.windChecked=true;
  const {position:p,skinIndex:idx}=g.attributes, a=new Uint8Array(p.count);
  const names=sk.bones.map(b=>b.name.replace("mixamorig",""));
  let any=false;
  for(let i=0;i<p.count;i++) {
    const b=names[idx.getX(i)];
    if(!b)continue;
    let weight=0;
    if (b==="Hips" || b.startsWith("Spine")) weight=base?.067:.14;
    if(b.endsWith("Arm") || b.endsWith("UpLeg")) weight=.048;
    if(!base && b==="Head" && p.getZ(i)<-9) weight=.3*lim((-p.getZ(i)-9)*.14);
    if(weight>0){a[i]=Math.round(weight*255);any=true;}
  }
  if(any) g.setAttribute("souplesse",new T.BufferAttribute(a,1,true));
}
/** Matière de tissu d'essai : elle sert seulement à préparer le shader des tenues qui bougent au vent (warmup.js). */
export function tissuTemoin(m) { hook(m,"tissu",fabricShader,{brise:{value:new T.Vector4()}}); return m; }
export function fitBreeze(c) {
  const f=c.fabric ||= {u:new T.Vector4(),x:0,z:0,vx:0,vz:0,turn:0,bank:0,t:0,lift:0};
  for(const mesh of c.model?.meshes || c.bodyMeshes || []) {
    const g=mesh.geometry;
    if(!g.hasAttribute("souplesse")) legacy(g,mesh.skeleton,!c.model);
    if(g.hasAttribute("souplesse")) hook(mesh.material,"tissu",fabricShader,{brise:{value:f.u}});
  }
  // La visière du modèle historique est fusionnée après la pose.
  if(!c.model && c.one?.mesh) {
    const m=c.one.mesh;
    legacy(m.geometry,m.skeleton,true);
    if(m.geometry.hasAttribute("souplesse"))hook(m.material,"tissu",fabricShader,{brise:{value:f.u}});
  }
}
export function gust(c,dt,speed) {
  const f=c.fabric; if (!f || c.ragdoll) return;
  const p=c.root.position, t=performance.now()*.001;
  if(c.lod && !c.faceNear) { f.last=0; f.u.set(0,0,t,0); f.bank=f.lift=0; return; }
  f.t+=dt;
  if(f.t<.011 && f.last) return;
  const h=Math.min(.05,Math.max(.001,f.t)); f.t=0;
  const phase=p.x*.115+p.z*.071;
  const front=Math.max(0,Math.sin(t*1.18-phase));
  const w=(.31+.69*front*front)*(.86+.14*Math.sin(t*.56+.8*phase));
  const angle=c.root.rotation.y;
  const dx=p.x-f.px,dz=p.z-f.pz, airborne=c.state==="jump" || c.state==="fall";
  const k=f.last && dx*dx+dz*dz<1.5 ? 1/Math.max(.008,t-f.last) : 0;
  const vx=k?dx*k-(c.trainV||0):0, vz=k?dz*k:0, v2=vx*vx+vz*vz;
  const drag=.005*Math.min(1,13/Math.sqrt(v2+.01));
  f.indoor=(f.indoor??1)+((c.shelter??1)-(f.indoor??1))*Math.min(1,h*4);
  const slip=c.trainGust||0, air=f.indoor*w+Math.abs(slip);
  const spin=f.last ? Math.atan2(Math.sin(angle-f.angle),Math.cos(angle-f.angle)) : 0;
  f.angle=angle;
  f.turn+=(Math.max(-.046,Math.min(.046,spin*.009/h))-f.turn)*Math.min(1,h*10);
  const tx=.07*(w*f.indoor+slip)-drag*vx-Math.cos(angle)*f.turn;
  const tz=(.023+.012*Math.sin(t*.85-phase))*w*f.indoor-drag*vz+Math.sin(angle)*f.turn;
  // Ressort amorti, intégré avec petits pas uniquement à basse fréquence.
  const n=Math.ceil(h/.0167) || 1;
  for(let i=0;i<n;i++) {
    const d=h/n;
    f.vx+=((tx-f.x)*138-f.vx*14)*d; f.x+=f.vx*d;
    f.vz+=((tz-f.z)*138-f.vz*14)*d; f.z+=f.vz*d;
  }
  f.u.set(f.x,f.z,t,Math.min(1.6,air+Math.sqrt(v2)*.085));
  const side=Math.cos(angle)*f.x-Math.sin(angle)*f.z;
  f.bank=side*(1+.2*Math.sin(t*4.3+phase));
  f.lift=f.z*Math.cos(angle)+f.x*Math.sin(angle)+(airborne?.035:0);
  f.last=t; f.px=p.x; f.pz=p.z;
}
const q=new T.Quaternion(),turn=new T.Euler();
export function accessoryGust(c,a,at) {
  const f=c.fabric; if(!f || c.ragdoll || c.lod && !c.faceNear)return;
  const bag=a===c.bag, head=at==="head";
  if(!bag && !head && at!=="back")return;
  const gain=head?.39:bag?1.43:.71;
  a.quaternion.multiply(q.setFromEuler(turn.set(f.lift*gain,f.bank*gain*.4,-f.bank*gain)));
  if(bag) a.position.y+=Math.min(.014,Math.abs(f.lift)*.2);
}
