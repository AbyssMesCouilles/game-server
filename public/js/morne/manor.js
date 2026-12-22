import * as T from "three";
import {v,group,mesh,mat,ink,box,beam,oval,hoop,curve,bake,glow,tex,dice,put,PI,TAU,sin,cos,exp,abs,smooth,bell} from "./craft.js";

function masonry(random,slate=false) {
  const map=tex(768,768,(c,w,h)=>{
    c.fillStyle=slate?"#22243b":"#393946"; c.fillRect(0,0,w,h);
    const dy=slate?48:96,dx=slate?72:192;
    for(let y=0;y<h;y+=dy)for(let x=-dx+(y/dy%2)*dx/2;x<w;x+=dx){
      const l=slate?20+random()*12:40+random()*16;
      c.fillStyle="hsl("+(slate?234:258)+" 13% "+l+"%)";
      c.fillRect(x+1,y+2,dx-2,dy-3);
      c.fillStyle="#beb7c744";c.fillRect(x+1,y+2,dx-2,3);
      c.fillStyle="#0a0b2144";c.fillRect(x+2,y+dy-6,dx-2,5);
    }
    for(let i=0;i<41000;i++){
      c.fillStyle=random()<.5?"#fff1":"#0002";c.fillRect(random()*w,random()*h,random()*5,random()*4);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(slate?2:3,slate?2:4);
  return mat(0xffffff,{map,bumpMap:map,bumpScale:.032});
}
export function lancet() {
  return tex(192,448,(c,w,h)=>{
    const path=new Path2D("M 8 446 L 8 142 Q 8 67 96 6 Q 184 66 184 142 L184 446 Z");
    c.clip(path);
    const g=c.createLinearGradient(0,0,56,448);
    g.addColorStop(0,"#ff7336");g.addColorStop(.6,"#ffbd55");g.addColorStop(1,"#fff4bf");
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.strokeStyle="#301932";c.lineWidth=16;c.stroke(path);
    c.beginPath();c.moveTo(96,448);c.lineTo(96,158);
    for(const x of [12,180]){c.moveTo(96,168);c.quadraticCurveTo(96,121,x,106);}
    for(const y of [215,350]) {c.moveTo(0,y);c.lineTo(w,y);}
    c.lineWidth=9;c.stroke();c.beginPath();c.arc(96,87,31,0,TAU);c.stroke();
    c.lineWidth=2;c.globalAlpha=.48;
    for(let i=-400;i<600;i+=56){c.beginPath();c.moveTo(0,i);c.lineTo(w,i+280);c.moveTo(0,i);c.lineTo(w,i-280);c.stroke();}
  });
}

function estate(scene,halo,rand) {
  const shell=group(scene), windows=group(scene), lamps=group(scene);
  const stone=masonry(rand), slate=masonry(rand,true), iron=mat(0x191629,{roughness:.38,metalness:.36}),
    ash=mat(0x888197), trim=mat(0x514967), brass=mat(0xb99054,{metalness:.5}), dark=mat(0x161528),
    lit=ink(0xffd588), hot=ink(0xffbb57), glass=lancet(), bright=ink(0xffe8b9,{map:glass,alphaTest:.5}), off=ink(0x191932,{map:glass,alphaTest:.5});
  function finial(x,y,z,h=1.9){
    beam(shell,iron,v(x,y,z),v(x,y+h,z),.095,.001);
    oval(shell,brass,x,y+.35,z,.13,.16,.13,9);
    beam(shell,iron,v(x-.28,y+.72,z),v(x+.28,y+.72,z),.045);
  }
  function windowAt(x,y,z,w,h,on=rand()>.42){
    mesh(windows,new T.PlaneGeometry(w,h),on?bright:off,x,y,z);
    for(const side of [-1,1]){
      box(shell,trim,x+side*w*.52,y-h*.12,z,.109,h*.78,.2);
      beam(shell,ash,v(x+side*w*.52,y+h*.26,z),v(x,y+h*.54,z),.067);
    }
    box(shell,ash,x,y-h*.5,z,w+.32,.14,.33);
  }
  function spire(x,z,r,h,roof){
    const body=mesh(shell,new T.CylinderGeometry(r,r*1.055,h,8),stone,x,h*.5,z);body.rotation.y=PI/8;
    for(const y of [.5,4.1,8.2,h-.4,h]){
      const ledge=mesh(shell,new T.CylinderGeometry(r+.2,r+.12,.29,8),trim,x,y,z);ledge.rotation.y=PI/8;
    }
    for(let i=0;i<8;i++){
      const a=PI/8+i*PI/4;
      beam(shell,trim,v(x+r*1.04*sin(a),0,z+r*1.04*cos(a)),v(x+r*sin(a),h,z+r*cos(a)),.13);
    }
    for(let y=2.5;y<h-.95;y+=3.95) for(const a of [-PI/4,0,PI/4]){
      const p=group(windows,x+r*.988*sin(a),y,z+r*.988*cos(a));p.rotation.y=a;
      mesh(p,new T.PlaneGeometry(r*.54,2.47),rand()>.33?bright:off);
      box(p,ash,0,-1.27,0,1.4,.13,.28);
    }
    for(const [f,u,d,k] of [[0,1.24,.88,.16],[.16,.88,.34,.52],[.68,.34,.029,.32]]){
      const q=mesh(shell,new T.CylinderGeometry(r*d,r*u,k*roof,8),slate,x,h+roof*(f+k*.5),z);q.rotation.y=PI/8;
      for(let i=0;i<8;i++){
        const a=PI/8+i*PI/4;
        beam(shell,iron,v(x+r*u*sin(a),h+roof*f,z+r*u*cos(a)),v(x+r*d*sin(a),h+roof*(f+k),z+r*d*cos(a)),.051,.029);
      }
    }
    finial(x,h+roof,z);
  }
  // Ailes en retrait, pavillons de pierre et flèches à huit pans.
  box(shell,stone,0,7.4,-16,25,5.2,9);
  box(shell,stone,0,8.46,-12.72,7.3,7.32,5.45);
  // Le passage reste creux pour que Lulu puisse réellement entrer dans la maison.
  for(const s of [-1,1]){
    box(shell,stone,s*7.25,2.4,-16,10.5,4.8,9);
    box(shell,stone,s*2.61,2.4,-12.72,2.08,4.8,5.45);
  }
  for(const s of [-1,1]){
    const roof=box(shell,slate,0,11.89,-16+s*2.65,25.7,.46,7.02);roof.rotation.x=s*.76;
    box(shell,iron,0,10.03,-16+s*4.75,25.9,.28,.42);
    for(const z of [-11.47,-20.54])for(const y of [.42,4,7.13,9.89])box(shell,trim,s*7.36,y,z,10.73,.23,.38);
    for(const x of [4.9,6.88,8.88,10.9]){
      for(const y of [2.4,5.57,8.55])windowAt(s*x,y,-11.39,1.01,2.33);
      box(shell,trim,s*(x+.9),5,-11.37,.24,10,.4);
    }
    for(const x of [5.7,9.55]){
      box(shell,stone,s*x,11.25,-12.75,1.8,2.45,2.4);
      windowAt(s*x,11.23,-11.51,1,1.92,true);
      for(const sign of [-1,1]) box(shell,slate,s*x+.55*sign,12.65,-12.55,.16,1.95,2.94).rotation.z=sign*.75;
      finial(s*x,13.34,-12.5,1.37);
    }
    spire(s*12.17,-12.03,2.32,s===1?12.32:13.05,s===1?6.73:7.84);
    spire(s*3.72,-10.65,1.07,11.83,5.06);
    spire(s*8.91,-18.72,1.58,s===1?16.2:13.87,s===1?6.9:4.5);
    box(shell,stone,6.95*s,14.48,-16,1.24,4.23,1.05);
    box(shell,trim,6.95*s,16.4,-16,1.52,.36,1.26);
  }
  for(const s of [-1,1]){
    const face=new T.Shape();face.moveTo(-3.68,0);face.lineTo(3.68,0);face.lineTo(0,5.98);
    if(s===1)mesh(shell,new T.ExtrudeGeometry(face,{depth:4.5,bevelEnabled:false}),stone,0,12,-14.5).geometry.computeBoundingSphere();
    const r=box(shell,slate,1.92*s,14.9,-12.73,.46,7.89,6.37);r.rotation.z=s*.557;
    beam(shell,ash,v(s*4.05,11.5,-9.48),v(0,18.12,-9.48),.14);
    for(const y of [3.9,8.33,11.84])box(shell,trim,s*2.64,y,-9.96,2.05,.23,.48);
    windowAt(s*2.19,6.1,-9.93,.87,3.4,true);
    windowAt(s*.89,6.1,-9.93,.87,3.4,true);
  }
  finial(0,17.99,-10,2.55);
  const clock=group(shell,0,11,-9.44);
  mesh(clock,new T.CircleGeometry(1.56,64),lit);
  for(const r of [1.33,1.54,1.79])hoop(clock,iron,0,0,.03,r,.084);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    box(clock,iron,sin(a)*1.13,cos(a)*1.13,.07,.082,.29,.08).rotation.z=-a;
  }
  for(const [a,l] of [[-.15,1.09],[.22,.78]])beam(clock,iron,v(0,0,.1),v(l*sin(a),l*cos(a),.1),.07,.03);
  glow(lamps,halo,0xff994d,0,11,-9.11,7,.53);
  // Perron, doubles portes et lumière du vestibule derrière les battants.
  for(let i=0;i<6;i++)box(shell,ash,0,.072*(i+1),-7.25-i*.475,6.54-i*.14,.144*(i+1),.51);
  box(shell,dark,0,.435,-9.76,5,.87,.68);
  const hall=group(scene),crimson=mat(0x8b1936);
  box(hall,dark,0,.72,-17.2,4.2,.28,14.8);
  box(hall,crimson,0,.866,-17.2,1.58,.015,14.8);
  box(hall,dark,0,3,-23.65,4.2,5,.4);
  mesh(hall,new T.PlaneGeometry(2.48,3.6),bright,0,2.85,-23.41);
  for(let i=0;i<5;i++){
    const z=-11-i*2.55;
    mesh(hall,new T.TorusGeometry(1.38,.12,8,32,PI),trim,0,3.14,z);
    for(const s of [-1,1]){
      box(hall,dark,s*1.65,2.73,z,.18,4,2.57);
      beam(hall,trim,v(s*1.38,.86,z),v(s*1.38,3.14,z),.144,.121);
      box(hall,brass,s*1.38,3.14,z,.33,.094,.33);
      box(hall,brass,s*.73,.877,z,.03,.009,2.55);
      oval(hall,lit,s*1.2,2.49,z,.073,.18,.073,10);
      glow(lamps,halo,0xff8a32,s*1.2,2.48,z+.1,1.42,.84);
    }
  }
  bake(hall);
  mesh(shell,new T.CircleGeometry(1.55,36,0,PI),hot,0,4.74,-9.89);
  mesh(shell,new T.TorusGeometry(1.64,.21,6,40,PI),ash,0,4.74,-9.7);
  const doors=[];
  for(const s of [-1,1]){
    const pivot=group(scene,s*1.575,.86,-9.61);doors.push(pivot);
    box(pivot,iron,-s*.783,1.96,0,1.57,3.92,.24);
    for(const y of [1,2.91]){
      box(pivot,trim,-s*.78,y,.14,1.29,1.55,.09);
      box(pivot,dark,-s*.78,y,.2,1.15,1.39,.04);
    }
    hoop(pivot,brass,-s*1.25,2,.32,.128,.03);
    for(const x of [1.84,2.49]){
      beam(shell,ash,v(s*x,.7,-9.3),v(s*x,5,-9.3),.23,.17,12);
      box(shell,trim,s*x,4.87,-9.3,.65,.28,.65);
    }
    for(let i=0;i<4;i++)beam(shell,iron,v(0,4.74,-9.77),v(s*1.51*cos(i*.38),4.74+1.51*sin(i*.38),-9.77),.05);
  }
  function lamp(x,z,h){
    beam(shell,iron,v(x,0,z),v(x,h,z),.085,.049);
    for(const [y,r] of [[.16,.22],[h-.31,.1],[h,.21],[h+.59,.26]])beam(shell,iron,v(x,y-.08,z),v(x,y+.06,z),r,r*.87);
    box(shell,lit,x,h+.32,z,.31,.53,.31);
    for(const a of [-1,1])for(const b of [-1,1])beam(shell,iron,v(x+a*.16,h,z+b*.16),v(x+a*.21,h+.58,z+b*.21),.022);
    mesh(shell,new T.ConeGeometry(.41,.32,4),iron,x,h+.82,z).rotation.y=PI/4;
    oval(shell,brass,x,h+1,z,.059);
    glow(lamps,halo,0xff8937,x,h+.32,z+.22,3.5,.83);
  }
  for(const s of [-1,1]){
    for(const z of [-8,-2.8,4.1,8.5,13.15,18.3])lamp(s*(z===-8?3.6:z<4?3.03:2.59),z,2.25);
    for(const x of [4.47,7.87,11.28])lamp(x*s,-8.67,1.41);
    for(let i=0;i<120;i++){
      const z=4+i*.32, x=s*2.78;
      beam(shell,iron,v(x,0,z),v(x,1.15,z),.028);
      beam(shell,iron,v(x,1.15,z),v(x,1.33,z),.075,0);
    }
    for(const y of [.4,.94])box(shell,iron,s*2.78,y,23.17,.074,.066,38.34);
  }
  bake(shell);bake(windows);
  return k=>{hall.visible=k>0;doors[0].rotation.y=-1.2*k;doors[1].rotation.y=1.2*k;};
}

// La lune et les nuages restent à l'infini quand le travelling passe sous les branches.
function sky(scene){
  const m=new T.ShaderMaterial({
    uniforms:{time:{value:0},flash:{value:0}},side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray; uniform float time,flash;
    float h(vec2 p){return fract(sin(dot(mod(p,2048.),vec2(125.17,78.23)))*41223.187);}
    float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+1.),u.x),u.y);}
    float f(vec2 p){float s=0.,a=.53;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.67,1.23,-1.23,1.67)*p+15.;a*=.5;}return s;}
    void main(){
      vec3 d=normalize(ray);vec2 p=vec2(atan(d.x,-d.z),d.y*2.);
      float dist=length(d-normalize(vec3(-.67,.29,-1.)));
      vec3 col=mix(vec3(.13,.12,.27),vec3(.009,.014,.066),smoothstep(-.06,.68,d.y));
      col+=vec3(.29,.46,.71)*exp(-dist*4.5);
      col+=vec3(.35,.51,.69)*exp(-abs(d.y)*9.);
      float grain=h(floor(p*490.));
      col+=smoothstep(.998,1.,grain)*.48;
      float moon=1.-smoothstep(.095,.097,dist);
      col+=moon*(vec3(1.55,1.85,1.98)-f(p*17.)*.78);
      vec2 q=p*vec2(3.,5.)+vec2(time*.03,0.);
      float cloud=f(q+f(q*.9)*1.3);
      col=mix(col,vec3(.027,.031,.09)+vec3(.1,.19,.34)*exp(-dist*3.)+flash*.52,smoothstep(.34,.76,cloud)*.87);
      col+=vec3(.35,.55,.87)*flash*.9;
      gl_FragColor=vec4(col,1.);
    }`
  });
  const dome=mesh(scene,new T.SphereGeometry(150,44,24),m);
  dome.renderOrder=-2;
  return (t,flash,cam)=>{dome.position.copy(cam);m.uniforms.time.value=t;m.uniforms.flash.value=flash;};
}

function grounds(scene,halo,rand) {
  const hill=group(scene),trees=group(scene), paving=group(scene);
  const rock=mat(0x383448,{flatShading:true}), bark=mat(0x231b2a), fir=mat(0x121c2c), fir2=mat(0x1a2433);
  mesh(hill,new T.CylinderGeometry(21,31,25,21),rock,0,-12.56,-14);
  for(let i=0;i<104;i++){
    const a=i*2.4,r=20+rand()*2;
    const q=mesh(hill,new T.DodecahedronGeometry(1),rock,cos(a)*r,-5.6-rand()*4,sin(a)*r-14);
    q.rotation.y=rand()*5;q.scale.set(1.8+rand()*2,5+rand()*2,1.1+rand()*1.5);
  }
  box(hill,rock,0,-.76,23,5.9,1.44,40);
  for(let i=0;i<9;i++)box(hill,rock,0,-9,6+i*4.4,5.6,17,1.74);
  const tile=tex(384,384,(c,w,h)=>{
    c.fillStyle="#847e8c";c.fillRect(0,0,w,h);
    for(let i=0;i<16000;i++){c.fillStyle=rand()<.5?"#fff1":"#0001";c.fillRect(rand()*w,rand()*h,rand()*8,rand()*3);}
    c.strokeStyle="#494253";c.lineWidth=5;c.strokeRect(0,0,w,h);
    c.lineWidth=2;c.strokeStyle="#cac8d4";c.strokeRect(3,3,w-6,h-6);
  });
  const tiles=[0x8d97b8,0xaba3bf,0x69718b,0x8e92a6].map(color=>mat(color,{map:tile,roughness:.34,metalness:.18,bumpMap:tile,bumpScale:.013}));
  for(let j=-14;j<54;j++){
    const w=j>5?2:10;
    for(let i=-w;i<=w;i++)box(paving,tiles[Math.floor(rand()*4)],i*1.12+(j%2)*.18,-.058+rand()*.004,j*.8,1.119,.111,.798);
  }
  for(let i=0;i<210;i++){
    const x=(rand()>.5?-1:1)*(5+rand()*28),z=rand()*56-30;
    if(z< -9&&abs(x)<16)continue;
    const y=Math.hypot(x,z+14)>20?-7-rand()*10:0;
    const h=2.8+rand()*10;
    beam(trees,bark,v(x,y,z),v(x,y+h,z),.33,.05);
    for(let j=0;j<5;j++){
      const geo=new T.ConeGeometry(h*(.174-j*.024),h*.411,16,1,true);
      const pts=geo.attributes.position;
      for(let k=17;k<34;k++){
        const f=k%2?.7:1;
        pts.setXYZ(k,pts.getX(k)*f,pts.getY(k)+h*(k%2?.11:.024*cos(k*3.87)),pts.getZ(k)*f);
      }
      geo.computeVertexNormals();
      const q=mesh(trees,geo,i%2?fir:fir2,x,y+h*(.38+j*.145),z);
      q.rotation.y=rand()*5;q.rotation.z=rand()*.08-.04;
    }
  }
  function branch(pos,dir,r,depth){
    const next=pos.clone().add(dir);
    beam(trees,bark,pos,next,r,r*.61);
    if(!depth)return;
    for(const side of [-1,1]){
      const d=dir.clone().multiplyScalar(.68+rand()*.17);
      d.applyAxisAngle(v(0,0,1),side*(.23+rand()*.61)).applyAxisAngle(v(0,1,0),rand()-.5);
      d.y+=.12;branch(next,d,r*.65,depth-1);
    }
  }
  for(const s of [-1,1])for(const [x,z,h] of [[6.92,-4,2.65],[8.5,3.3,3.23],[13,7,4.19],[14,-7,3.45]])branch(v(s*x,-.55,z),v(s*.42,h,.14),.39,5);
  // Silhouette lointaine en deux plans, irrégulière jusque sur la ligne de crête.
  const edge=dice(967);
  for(let j=0;j<2;j++){
    const n=2600,positions=[],indices=[];
    for(let i=0;i<=n;i++){
      const a=i*TAU/n,r=51+25*j+4*sin(7*a),x=cos(a)*r,z=sin(a)*r;
      const h=1+j*5.8+3*sin(8*a)+2.1*sin(17*a+j)+1.7*cos(33*a)+.48*sin(107*a)+edge()**3*2.4;
      positions.push(x,-35,z,x,h,z);
      if(i)indices.push(2*i-2,2*i-1,2*i,2*i,2*i-1,2*i+1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);
    mesh(scene,geo,ink(j?0x383757:0x171d35,{side:T.DoubleSide}));
  }
  const grave=mat(0x686579);
  for(let i=0;i<54;i++){
    const p=group(hill,(rand()>.5?1:-1)*(3.94+rand()*7),0,rand()*10-6);
    p.rotation.z=rand()*.38-.19;p.rotation.y=rand()-.5;
    box(p,grave,0,.37,0,.46,.77,.16);
    oval(p,grave,0,.78,0,.23,.21,.079,9);box(p,bark,0,.64,.083,.04,.31,.025);box(p,bark,0,.68,.086,.2,.04,.02);
  }
  const reeds=[mat(0x775045),mat(0x3a3846),mat(0x2c353b)];
  for(let i=0;i<2300;i++){
    const x=(rand()>.5?1:-1)*(1.8+rand()*5),z=rand()*10-6;
    const size=.05+rand()**2*.49;
    const q=mesh(hill,new T.ConeGeometry(.025,size,3),reeds[i%3],x,size*.39,z);q.rotation.z=rand()*1.5-.75;
  }
  bake(hill);bake(trees);bake(paving);
  const haze=[];
  for(let i=0;i<46;i++){
    const r=i*2.4,d=5+rand()*30;
    const p=glow(scene,halo,0x779dce,d*cos(r),d<11?.1:rand()*4-3,d*sin(r),10+rand()*17,.115,1+rand()*4);
    haze.push([p,p.position.x]);
  }
  return t=>{for(const [p,x] of haze)p.position.x=x+2.5*sin(t*.2+x);};
}
function weather(scene,rand){
  const leaf=new T.Shape();leaf.moveTo(0,-.8);
  for(const s of [[-.61,-.26],[-.4,-.24],[-.72,.18],[-.28,.11],[0,.88],[.27,.11],[.69,.18],[.4,-.23],[.6,-.25],[0,-.8]])leaf.lineTo(...s);
  const leaves=put(scene,new T.InstancedMesh(new T.ShapeGeometry(leaf),mat(0xffffff,{side:T.DoubleSide}),490));
  leaves.frustumCulled=false;
  const helper=new T.Object3D(), cfg=[];
  for(let i=0;i<490;i++){
    const still=i>230;
    const x=(rand()-.5)*(i<48?36:13),z=i<48?rand()*48-12:rand()*11-6,y=rand();
    cfg.push({x,y,z,l:.035+rand()*.11,still});
    leaves.setColorAt(i,new T.Color([0xe98431,0x882e1f,0xc95421,0xf8b04d][i%4]));
    if(still){helper.position.set(x,.01+rand()*.008,z);helper.rotation.set(-1.57,.07,rand()*TAU);helper.scale.setScalar(.08+y*.04);helper.updateMatrix();leaves.setMatrixAt(i,helper.matrix);}
  }
  const birds=[],coal=ink(0x090916);
  for(let i=0;i<16;i++){
    const p=group(scene),wings=[];
    oval(p,coal,0,0,0,.24,.115,.122,10);oval(p,coal,.19,.075,0,.112,.108,.102,9);
    beam(p,coal,v(.26,.06,0),v(.44,.04,0),.058,.003);beam(p,coal,v(-.19,.01,0),v(-.42,.04,0),.064,.094);
    for(const s of [-1,1]){
      const wing=group(p),tip=group(wing,0,0,s*.37);
      oval(wing,coal,0,.015,s*.19,.155,.035,.24,10);
      for(let j=0;j<5;j++)oval(tip,coal,-.17+j*.067,0,s*(.121+j*.017),.054,.019,.222,8).rotation.y=s*(j-3)*.19;
      wings.push([wing,tip,s]);
    }
    birds.push({p,wings});
  }
  const bolt=group(scene),white=ink(0xe6f9ff,{fog:false});
  let a=v(28,31,-32);
  for(let i=0;i<17;i++){
    const b=a.clone().add(v(rand()*3-1.65,-1.67,0));beam(bolt,white,a,b,.084,.055);
    if(i%4===1){let p=b;for(let k=0;k<6;k++){const q=p.clone().add(v(rand()*1.5,-1.04,0));beam(bolt,white,p,q,.044,.01);p=q;}}
    a=b;
  }
  bake(bolt);
  return (t,flash)=>{
    bolt.visible=flash>.25;
    for(let i=0;i<=230;i++){
      const {x,y,z,l}=cfg[i],a=t*(.68+y*.33)+i;
      helper.position.set(x+sin(a)*1.63+cos(t*.5+i)*.86,(1-(y+t*(.11+l*.39))%1)*(i<48?22:7),z+.62*sin(a*1.67));
      helper.rotation.set(a*2.1,a*.8,sin(a)*1.3);helper.scale.setScalar(l*(i<48?2.25:1));helper.updateMatrix();leaves.setMatrixAt(i,helper.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
    for(let i=0;i<birds.length;i++){
      const {p,wings}=birds[i];p.visible=t<8;
      if(!p.visible)continue;
      const f=t*(6.8+i*.14)+i;
      p.position.set(-21+t*4.35+i*.87,6+sin(i*5)*1.76+t*.89+sin(f)*.08,4+cos(i)*5+i*.65);
      p.rotation.y=.29+.17*sin(t);p.rotation.z=.18+.16*sin(i);
      for(const [wing,tip,s] of wings){wing.rotation.x=s*.76*cos(f);tip.rotation.x=s*.74*cos(f-.94);}
    }
  };
}
export function manor(scene,halo){
  const rand=dice(1756);
  scene.background=new T.Color(0x0c1028);scene.fog=new T.FogExp2(0x455584,.017);
  const air=sky(scene),doors=estate(scene,halo,rand),mist=grounds(scene,halo,rand),fall=weather(scene,rand);
  const moon=put(scene,new T.DirectionalLight(0x9abfff,2.78),-7,9,-5);
  const fill=put(scene,new T.HemisphereLight(0xbabcdc,0x44355b,1.1));
  const lamp=put(scene,new T.PointLight(0xff8c4b,17,9),-2.9,2.65,1.3);
  put(scene,new T.PointLight(0xffb16c,44,10),0,3.45,-7);
  put(scene,new T.PointLight(0x577af8,15,6),2.61,2.71,2.83);
  moon.castShadow=true;Object.assign(moon.shadow.camera,{left:-4,right:4,bottom:-4,top:4,far:30});moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.mapSize.set(1024,1024);moon.shadow.normalBias=.015;moon.shadow.bias=-.0004;
  return { update(t,cam,open){
    const flash=bell(t,3.31,.046)*.95+bell(t,3.51,.091)*.7;
    air(t,flash,cam);mist(t);fall(t,flash);doors(open);
    moon.intensity=2.78+flash*7;fill.intensity=1.23+flash*2.45;lamp.intensity=17+sin(t*7)+.43*cos(t*14);
  },dispose(){moon.shadow.dispose();}};
}
