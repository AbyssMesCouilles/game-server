import * as T from "three";
import {clamp,mesh,sin,cos,smooth} from "./craft.js";

// Surfaces en léger relief posées sur le crâne. L'iris glisse derrière les deux
// paupières et garde son diamètre pendant le clignement.
const vertexShader=`
  varying vec2 p;
  void main(){
    p=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const eyeShader=`
  varying vec2 p;
  uniform float lid,side,fear;
  uniform vec2 gaze;
  uniform vec3 color;
  void main(){
    float arc=sqrt(max(0.,1.-p.x*p.x));
    float line=.11*p.x*side-.17*arc;
    float upper=line+arc*lid*.93,lower=line-arc*lid*.54;
    float rim=min(upper-p.y,p.y-lower);
    if(abs(p.x)>.99||rim<-.075*arc)discard;
    vec2 q=vec2(p.x,p.y*.84)-gaze;
    float r=length(q)*(.99+fear*.54);
    float a=atan(q.y,q.x);
    vec3 ink=vec3(.009,.004,.012);
    vec3 iris=color*(1.75+.22*sin(51.*a+r*12.)+.16*cos(37.*a))+.031;
    iris+=vec3(.12,.16,.18)*max(0.,-q.y*2.);
    iris=mix(ink,iris,smoothstep(.30,.34,r)*(1.-smoothstep(.47,.54,r)));
    vec3 c=mix(iris,vec3(.84,.79,.75),smoothstep(.57,.61,r));
    c*=.61+.29*smoothstep(0.,.6,upper-p.y);
    c+=vec3(1.1,1.31,1.46)*(1.-smoothstep(.081,.119,length(q-vec2(-.169,.189))));
    c+=vec3(.63,.48,.35)*(1.-smoothstep(.022,.053,length(q-vec2(.24,-.11))));
    c=mix(ink,c,smoothstep(.0,.066,rim));
    gl_FragColor=vec4(c,1.);
  }
`;
const mouthShader=`
  varying vec2 p;
  uniform float move,ache,side;
  void main(){
    float x=p.x*(1.+side*.47);
    float arc=pow(max(0.,1.-x*x),1.-min(.46,side*.46));
    float y=p.y+.20*ache*x*x+.04*x;
    float top=.066+.25*move, bottom=-.044-.84*move;
    if(arc<.003||y>arc*top||y<arc*bottom)discard;
    vec3 c=vec3(.028,.004,.011);
    if(y<-.38*move-.09-x*x*.66)c=vec3(.39,.064,.092);
    if(move>.13&&y>arc*top-.12*move-.21*ache+.078*x*x)c=vec3(.73,.65,.63);
    gl_FragColor=vec4(c,1.);
  }
`;

export function portrait(F) {
  if(!F?.pupils.length||!F.mouth)return null;
  const parts=[],lids=[];
  function surface(parent,w,h,z,fragmentShader,params){
    const uniforms={};
    for(const [k,value] of Object.entries(params))uniforms[k]={value};
    const geo=new T.PlaneGeometry(w/F.s,h/F.s,24,12);
    const points=geo.attributes.position;
    for(let i=0;i<points.count;i++){
      const d=points.getX(i)**2+points.getY(i)**2;
      points.setZ(i,-d*F.s*3.35);
    }
    // Le jeu fusionne le blanc des yeux et les commissures avec les autres
    // maillages. On rétracte leurs os sur cette copie privée du personnage.
    const sheet=mesh(parent.parent,geo,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}));
    sheet.position.copy(parent.position);
    sheet.position.z+=z/F.s;
    parent.scale.setScalar(.0001);
    parts.push(sheet);
    return sheet;
  }
  for(const [i,p] of F.pupils.entries()){
    const anchor=p.parent,side=i?1:-1;
    for(const m of anchor.children)m.visible=false;
    const panel=surface(anchor,.047,.04,.009,eyeShader,{lid:0,gaze:new T.Vector2(),side,fear:0,color:p.material.color.clone()});
    const flat=Math.abs(anchor.position.z-F.mouth.p.position.z)*F.s<.0015;
    panel.rotation.set(flat?0:-.18,flat?0:side*.32,0);
    lids.push(panel.material.uniforms);
  }
  const lips=F.mouth.p;
  for(const m of lips.children)m.visible=false;
  const mouth=surface(lips,.066,.04,.009,mouthShader,{move:0,ache:0,side:0});
  if((F.pupils[0].parent.position.z-lips.position.z)*F.s>.002)mouth.rotation.x=.385;
  return {
    pose(t,open,blink,pain,shock,yaw,pitch,speech){
      for(const [i,l] of lids.entries()){
        const tension=pain*(i?.45:.66);
        l.lid.value=clamp(open*(.82+.061*sin(3*t)+.49*shock-tension)*(1-blink*(1-.94*clamp(shock*2))));
        l.fear.value=shock;
        l.gaze.value.set(.23*yaw+(i?-.049:.049)+.086*Math.tanh(sin(3.5*t)*9),
          .12*pitch+.048*cos(4*t)+.116*shock-.19*(1-smooth(10.7,12.9,t)));
      }
      const u=mouth.material.uniforms;
      u.move.value=clamp(.044+.035*sin(3*t)+.39*pain+.97*shock+speech);
      u.ache.value=clamp(pain+.26*shock+.1);u.side.value=shock+speech*.7;
    },
    dispose(){for(const p of parts){p.removeFromParent();p.material.dispose();p.geometry.dispose();}}
  };
}
