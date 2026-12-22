import * as T from "three";
import {v,group,mesh,mat,ink,oval,beam,curve,hoop,glow,put,sin,cos,PI,TAU,bell} from "./craft.js";

// Christophe s'appuie sur son épée. La main droite sert de point d'attache à l'amulette.
export function knight(scene,small=false){
  const root=group(scene),body=group(root,0,.58),head=group(body,0,.673);
  const steel=mat(0x6e83a9,{metalness:.36,roughness:.33}),silver=mat(0xbfd6eb,{metalness:.35,roughness:.27});
  const gold=mat(0xe6a64e,{metalness:.23,roughness:.3}),wine=mat(0x8b183a),red=mat(0xd73645);
  const iron=mat(0x232942),hole=ink(0x131126),wrap=mat(0xe1d2ad),skin=mat(0xcb865f),hair=mat(0x633544);
  const pupil=ink(0x23182b),white=ink(0xfff5dc);
  const cape=mesh(body,new T.CylinderGeometry(.21,.66,1.1,20,1,true,PI*.52,PI*.96),wine,0,-.022,-.064);
  cape.material.side=T.DoubleSide;
  oval(body,steel,0,.065,0,.35,.426,.247);
  for(const s of [-1,1]){
    const knee=v(s*.25,s<0?.31:.54,.34);
    beam(root,iron,v(0,.56,0),knee,.17,.148);
    const foot=v(s*.34,.12,s<0?.075:.52);
    beam(root,steel,foot,knee,.122,.15);
    oval(root,silver,knee.x,knee.y,knee.z,.16,.175,.168);
    oval(root,iron,foot.x,.097,foot.z+.069,.156,.098,.233);
    oval(body,steel,s*.326,.26,0,.205,.161,.196);
    oval(body,silver,s*.348,.31,0,.195,.113,.201);
    for(let i=0;i<3;i++)oval(body,gold,s*(.24+i*.091),.29,.185,.019);
    oval(body,iron,s*.184,-.12,.159,.065,.092,.06);
  }
  // Bandage en diagonale, cuirasse fendue et écharpe.
  for(let i=0;i<4;i++)curve(body,wrap,[[-.31,.08+i*.03,.105],[-.16,.005+i*.03,.234],[.12,-.111+i*.03,.227],[.31,-.14+i*.03,.083]],.025);
  curve(body,iron,[[.09,.326,.185],[.076,.243,.231],[.112,.209,.232],[.081,.158,.239]],.008);
  oval(body,wine,-.078,.045,.253,.067,.047,.012);
  oval(body,red,0,.396,0,.302,.117,.271);
  oval(body,wine,0,.35,.043,.298,.084,.242).rotation.z=.1;
  const clasp=mesh(body,new T.OctahedronGeometry(.068),gold,.157,.354,.249);clasp.scale.y=1.45;
  oval(head,steel,0,.036,-.014,.295,.303,.275);
  oval(head,iron,0,.001,.128,.269,.257,.185);
  oval(head,skin,0,-.017,.163,.226,.199,.174);
  oval(head,hair,0,-.113,.192,.213,.155,.147);
  const jaw=oval(head,hole,0,-.127,.334,.055,.018,.012);
  const eyes=[];
  for(const s of [-1,1]){
    oval(head,hair,s*.071,-.089,.34,.099,.04,.025).rotation.z=-s*.19;
    oval(head,steel,s*.243,-.055,.119,.067,.188,.145).rotation.z=-s*.14;
    oval(head,gold,s*.277,.017,.157,.042);
    const eye=group(head,s*.09,.008,.316),iris=group(eye);
    oval(eye,white,0,0,0,.048,.041,.025);
    oval(iris,pupil,-.009,-.002,.019,.024,.031,.012);
    oval(iris,white,-.017,.009,.03,.007);
    const brow=oval(head,hair,s*.094,.063,.311,.07,.017,.021);
    eyes.push({s,eye,iris,brow});
  }
  oval(head,skin,0,-.045,.34,.041,.04,.033);
  mesh(head,new T.SphereGeometry(.318,32,14,0,TAU,0,1.36),silver,0,.05,.028);
  const brim=hoop(head,gold,0,.117,.026,.313,.021);brim.rotation.x=PI/2;
  curve(head,gold,[[0,.109,.35],[0,.273,.26],[0,.37,.02],[0,.285,-.18]],.022);
  const crest=group(head,0,.356,.022);
  for(let i=0;i<6;i++){
    const f=i/5;
    oval(crest,i%2?wine:red,0,.05+.116*sin(PI*f)-.112*f,-.42*f,.075,.116,.108).rotation.x=.6-f;
  }
  const sword=group(root,.604,0,.481);
  beam(sword,silver,v(0,0,0),v(0,.82,0),.031,.085,4);
  beam(sword,gold,v(-.178,.81),v(.178,.81),.036);
  beam(sword,iron,v(0,.82),v(0,1.14),.039);
  oval(sword,gold,0,1.14,0,.062);
  const hands=[];
  for(const s of [-1,1]){
    const upper=beam(body,iron,v(),v(0,.3),.106,.092),lower=beam(body,steel,v(),v(0,.3),.09,.115);
    const palm=oval(body,silver,0,0,0,.099,.073,.106);
    hands.push({s,upper,lower,palm});
  }
  const hand=v(),up=v(0,1,0);
  function link(q,a,b){
    q.position.lerpVectors(a,b,.5);q.scale.y=a.distanceTo(b)/.3;
    q.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
  }
  if(small)head.scale.setScalar(2.15);
  function pose(t,talk=0,give=0,ache=0){
    const breath=sin(t*2.59)*.013+sin(t*4.13)*.009;
    body.rotation.set(.21+.23*ache+breath-.21*give,-.082,.04+.07*ache);
    body.position.y=.57+breath-.059*ache;
    head.position.y=(small?.931:.673)+breath;
    head.rotation.set((small?-.846:-.308)+.25*ache-.098*talk+breath,-.165+.05*cos(t*1.5),-.07-.113*ache);
    crest.rotation.x=.078*sin(t*4.1)+.26*ache;
    const blink=Math.max(bell(t%3.73,.77,.099),bell(t%7.12,2.1,.083));
    for(const {s,eye,iris,brow} of eyes){
      eye.scale.y=Math.max(.025,(1-.73*ache)*(1-blink));
      iris.position.set(.005*sin(t*3)+.006*give,.005-.013*give,0);
      brow.position.y=.061+.009*talk-.008*ache;
      brow.rotation.z=-s*(.24+.22*ache+.09*talk);
    }
    jaw.scale.y=.008+.035*talk+.018*ache;
    jaw.scale.x=.057-.018*talk+.009*ache;
    cape.rotation.z=.047*cos(2*t);
    const grip=body.worldToLocal(sword.localToWorld(v(0,.963,0)));
    for(const {s,upper,lower,palm} of hands){
      const elbow=v(s*.467,.013,.183);
      link(upper,v(.352*s,.255,.067),elbow);
      palm.position.copy(grip);
      if(s<0){
        elbow.x-=give*.13;
        palm.position.set(-.102,.039,.423).lerp(v(-.642,.33,.51),give);
      }
      link(lower,elbow,palm.position);
      if(s<0)hand.copy(palm.getWorldPosition(v())).add(v(0,.197,0));
    }
  }
  pose(0);
  return {root,hand,pose};
}

export function pendant(scene,halo){
  const root=group(scene),ring=group(root),petals=group(root),gold=mat(0xf6b855,{emissive:0x773605,metalness:.34});
  const core=ink(0x6ffff4),light=put(root,new T.PointLight(0x53efe4,.53,3.1),0,0,.133);
  const gem=mesh(root,new T.OctahedronGeometry(.087),core);gem.scale.set(.86,1.31,.67);
  hoop(root,gold,0,0,0,.119,.013);hoop(ring,gold,0,0,0,.152,.006);
  hoop(root,gold,0,.153,0,.029,.007);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    const p=mesh(petals,new T.OctahedronGeometry(.011),gold,.145*sin(a),.145*cos(a),0);
    p.rotation.z=-a;p.scale.y=i%3===0?4.8:1.84;
  }
  const aura=glow(root,halo,0x28f2ff,0,0,.044,.71,.63);
  return {root,animate(t,voice,awaken,color){
    const glowPower=1+.18*sin(5*t)+.61*voice+.3*bell(t%2,.2,.089);
    ring.rotation.y=t*1.6*awaken;petals.rotation.z=t*.4*awaken;
    gem.rotation.y=t*2;gem.scale.y=1.16+.27*glowPower;
    light.intensity=(.073+.34*awaken)*glowPower;
    aura.material.opacity=.43*glowPower;
    if(color){aura.material.color.set(color);core.color.set(color);light.color.set(color);}
  }};
}
