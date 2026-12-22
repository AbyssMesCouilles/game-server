import * as T from "three";
import {v,group,mesh,mat,ink,oval,beam,box,hoop,bake,tex,glow,put,dice,TAU,PI,sin,cos} from "./craft.js";

// Une maquette du domaine, construite autour de la route jouable.
export function grounds(scene,halo){
  const rand=dice(8837),set=group(scene);
  const rock=mat(0x465b79,{flatShading:true}),stone=mat(0xb8c9c5),chalk=mat(0xf0e1bf),slate=mat(0x39496b),roof=mat(0x553e73),tile=mat(0x853f5a);
  const gold=mat(0xecad52),glass=ink(0xffdc81),wood=mat(0x8e5943),fern=mat(0x205d58),green=mat(0x2f9371),mint=mat(0x71c783),scarlet=mat(0xe46a49);
  const grass=tex(512,512,(c,w,h)=>{
    c.fillStyle="#36b599";c.fillRect(0,0,w,h);
    for(let i=0;i<4600;i++){
      c.fillStyle=i%3?"#9cf5af09":"#12516b0e";
      c.beginPath();c.ellipse(rand()*w,rand()*h,rand()*32,rand()*17,0,0,TAU);c.fill();
    }
    for(let i=0;i<24000;i++){c.fillStyle=i%2?"#eeeeff20":"#22284421";c.fillRect(rand()*w,rand()*h,1.4,1.3);}
  });
  grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.repeat.set(.143,.143);
  const turf=mat(0xffffff,{map:grass}),edge=mat(0x6ebf71);
  const sea=mesh(scene,new T.PlaneGeometry(110,110),ink(0x45bbb7),0,-2.5);sea.rotation.x=-PI/2;
  const wave=ink(0x98ede2);
  for(let i=0;i<320;i++)oval(set,wave,rand()*32-16,-2.47,rand()*24-14,.09+rand()*.55,.013,.018+rand()*.029,6);
  // Strates de la falaise et rebord d'herbe.
  function island(path,height){
    const points=path.map(([x,z])=>new T.Vector2(x,-z));
    const shape=new T.Shape(points);
    for(const [m,y,d] of [[rock,height-.25,4.6],[edge,height-.065,.21]]){
      const q=mesh(set,new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false}),m,0,y-d);
      q.rotation.x=-PI/2;
    }
    const q=mesh(set,new T.ExtrudeGeometry(shape,{depth:.034,bevelEnabled:true,bevelSegments:1,bevelSize:.06,bevelThickness:.045}),turf,0,height-.079);
    q.rotation.x=-PI/2;
    for(const [x,z] of path){
      const size=.28+rand()*.55;
      const crag=mesh(set,new T.DodecahedronGeometry(size),rock,x,height-1.79,z);
      crag.scale.y=1.61/size;crag.rotation.y=rand()*4;
    }
  }
  island([[-2.9,-4.3],[.4,-6.1],[4.2,-5.4],[5.9,-4.4],[6.15,-2],[5.73,.74],[4.09,1.07],[3.3,2.85],[1.36,4.23],[-.58,4.29],[-1.9,3.47],[-2.92,3.42],[-3.29,1.91],[-2.89,.43],[-3.77,-1.2]],0);
  island([[6.05,.99],[8.45,.05],[11.4,-.68],[12.6,3.67],[10.04,6.7],[8.3,6.64],[7.28,5.49],[6.57,4.3],[6,2.7]],0);
  island([[-4.78,-1.42],[-4.62,1.3],[-5.18,2.36],[-6.65,3.29],[-8.85,3.69],[-11.4,1.48],[-11,-3.2],[-8.9,-5.4],[-6.5,-4.83]],0);
  island([[-12,8.4],[-10,6.2],[-8,5.74],[-6.98,5],[-4.7,6.2],[-1.75,8],[-1.9,11],[-12,12]],.36);
  island([[.84,9.38],[3.63,5.77],[5.4,5.01],[6.1,7.29],[10,9.35],[10,13],[0,13]],.12);
  for(let i=0;i<42;i++){
    const x=rand()*46-23,z=-16+rand()*6,h=1.3+rand()*4.7;
    mesh(set,new T.ConeGeometry(2+rand()*3,h,7),i%2?green:rock,x,h*.5-2.65,z).rotation.z=rand()*.4-.2;
  }
  function pine(x,z,h,y=0){
    const p=group(set,x,y,z);
    beam(p,wood,v(),v(0,h*.53),h*.074,h*.039);
    const color=[fern,fern,green,mint][Math.floor(rand()*4)];
    for(let i=0;i<3;i++)mesh(p,new T.ConeGeometry(h*(.281-.059*i),h*.57,7),color,0,h*(.41+i*.184)).rotation.y=i;
    p.rotation.z=rand()*.16-.08;
  }
  for(let i=0;i<103;i++){
    const x=rand()*24-12,z=rand()*3.3+6.3;
    if(x< -4.7||x>3.53)pine(x,z,.77+rand()*2.63,x<0?.36:.12);
    else{rand();rand();rand();}
  }
  for(const [x,z,h] of [[-9,1,2.2],[-8.4,1.5,1.3],[-7.9,-1.8,2.4],[-5.36,-1.48,1.8],[-4.9,-.65,1.1],[-2.42,-1.42,2.8],[-1.91,-1.04,1.28],[-2.48,2.82,.78],[2.36,2.62,1.02],[2.94,2,1.56],[5.21,-2.61,2.32],[4.79,-1.73,1.2],[5.73,-1.88,1.45],[9.53,2,1.73],[9,.99,1.35],[9.28,4.55,1.62],[6.94,3.57,.85]])pine(x,z,h);
  // Ponts avec tablier en lattes et petits garde-corps.
  function bridge(x,z,len,angle){
    const g=group(set,x,0,z);g.rotation.y=angle;
    for(let i=0;i<16;i++)box(g,i%2?wood:stone,(i-7.5)*len/16,-.064,0,len/16,.142,1.26);
    for(const side of [-1,1]){
      for(let i=0;i<5;i++)box(g,slate,(i-2)*len/4,.031,side*.622,.101,.59,.101);
      box(g,wood,0,.26,side*.622,len,.08,.08);
    }
  }
  bridge(-3.98,.79,3.01,-.26);bridge(5.87,.78,2.35,-.827);
  const flags=[];
  const manor=group(set,1.41,0,-1.84);
  let main=true;
  const base=(x,z)=>main?group(manor,x-1.41,0,z+1.84):group(set,x,0,z);
  function spire(x,z,h,r,cap=roof){
    const g=base(x,z);
    mesh(g,new T.CylinderGeometry(r,r*1.09,h,10),stone,0,h*.5);
    for(let i=0;i<10;i++){
      const a=i*TAU/10;
      const lane=group(g,sin(a)*r,h*.72,cos(a)*r);lane.rotation.y=a;
      box(lane,slate,0,0,0,r*.38,r*.76,.08);
      box(lane,glass,0,0,.052,r*.22,r*.59,.04);
    }
    mesh(g,new T.CylinderGeometry(r*1.13,r,.22,10),chalk,0,h);
    mesh(g,new T.ConeGeometry(r*1.36,r*2.69,10),cap,0,h+r*1.36);
    mesh(g,new T.ConeGeometry(r*1.49,r*.91,10),cap,0,h+r*.44);
    oval(g,gold,0,h+r*2.69,0,.092,.142,.092,10);
    for(const y of [h*.11,h*.51,h*.93])mesh(g,new T.CylinderGeometry(r*1.096,r*1.096,.062,10),gold,0,y);
    if(!main&&r>.5)flags.push([x,h+r*2.69,z]);
  }
  function house(x,z,w,h,cap=roof){
    const p=base(x,z);
    box(p,chalk,0,h/2,0,w,h,w*.64);
    const capGeo=new T.CylinderGeometry(.001,w*.83,w*.49,4);
    const q=mesh(p,capGeo,cap,0,h+w*.245);q.rotation.y=PI/4;q.scale.z=.64;
    for(const side of [-1,1]){
      box(p,stone,side*w*.44,h*.5,w*.32,w*.08,h,.1);
      for(const y of [.38,.77]){
        box(p,slate,side*w*.275,h*y,w*.32,w*.12,h*.23,.11);
        box(p,glass,side*w*.275,h*y,w*.32+.059,w*.082,h*.181,.04);
      }
    }
    box(p,wood,0,h*.23,w*.32,w*.18,h*.46,.14);
    box(p,slate,w*.26,h+w*.31,-.09,w*.115,w*.42,.21);
  }
  house(1.42,-3.09,3.73,2.21);spire(-.56,-2.8,2.44,.64);spire(3.37,-2.81,2.84,.74);
  spire(1.37,-3.98,3.68,.7);spire(.5,-2.08,1.76,.38);spire(2.39,-2.08,1.76,.38);
  manor.scale.set(.87,.558,.646);main=false;
  const clock=group(set,1.413,.92,-1.58);
  mesh(clock,new T.CircleGeometry(.286,30),glass);
  hoop(clock,gold,0,0,.013,.308,.041);
  for(const s of [-1,1])beam(clock,slate,v(0,0,.03),v(s*.113,.164,.03),.026);
  house(-6.52,-2.44,2.1,1.3,tile);spire(-7.41,-2.62,1.98,.52,tile);
  house(-8.61,-.53,.99,.83,tile);house(-7.78,-.39,.86,.69,tile);
  // L'arche du manoir marque le départ à droite.
  const gate=group(set,6.8,0,1.64);gate.rotation.y=.73;gate.scale.set(1.24,1.45,1.05);
  for(const s of [-1,1]){
    box(gate,stone,s*.99,.82,0,.43,1.64,.73);
    box(gate,chalk,s*.99,1.57,0,.56,.18,.84);
    box(gate,slate,s*.99,.19,0,.61,.38,.82);
    mesh(gate,new T.ConeGeometry(.397,.92,4),roof,s*.99,2.082,0).rotation.y=.78;
    oval(gate,gold,s*.99,2.57,0,.086,.126,.086,9);
  }
  mesh(gate,new T.TorusGeometry(.923,.177,8,31,PI),chalk,0,1.19,0);
  mesh(gate,new T.OctahedronGeometry(.213),gold,0,2.12,.17);
  const doors=[];
  for(const s of [-1,1]){
    const panel=group(scene,6.8,0,1.64);panel.rotation.y=.73;
    const hinge=group(panel,s*.934,.03,0);doors.push(hinge);
    box(hinge,slate,-s*.458,.942,0,.916,1.88,.097);
    for(const y of [.32,.99,1.66])box(hinge,gold,-s*.458,y,.055,.916,.072,.04);
    oval(hinge,gold,-s*.773,.96,.117,.084,.084,.071);
  }
  for(let i=0;i<340;i++){
    const x=rand()*18-9,z=rand()*7.2-3.65;
    if(!(x>-2&&x<2.15&&z<3.46||x<-5.74&&x>-8&&z<2||x>6.7&&z>1.27))continue;
    const p=mesh(set,new T.DodecahedronGeometry(.029+rand()*.039),[mint,chalk,gold,scarlet][i%4],x,.048,z);
    p.scale.y=.82;
  }
  bake(set);
  const sails=[];
  function flag(x,y,z,k){
    const pole=group(scene,x,y,z);pole.scale.setScalar(k);
    beam(pole,gold,v(),v(0,1.13),.035,.027);oval(pole,gold,0,1.17,0,.057,.092,.057,10);
    const g=new T.PlaneGeometry(.71,.39,10,2),a=g.attributes.position;
    for(let i=0;i<a.count;i++)if(i>=11&&i<22)a.setX(i,a.getX(i)-.18*(i-11)/10);
    const cloth=mesh(pole,g,mat(0xffc040,{side:T.DoubleSide,emissive:0x955021}),.373,.899);
    sails.push({a,phase:x});
    return pole;
  }
  for(const p of flags)flag(...p,.74);
  const cloud=[];
  for(let i=0;i<15;i++){
    const x=rand()*26-13,z=i%2?-6.53:5.65;
    const sprite=glow(scene,halo,0xb2f6f2,x,i%2?1.03:.3,z,6+rand()*4,.37,.8+rand());
    cloud.push([sprite,x]);
  }
  scene.background=new T.Color(0x70deda);
  scene.fog=new T.Fog(0x78dbd5,26.48,32.9);
  const sun=put(scene,new T.DirectionalLight(0xffe5b5,2.23),-7,15,6);
  put(scene,new T.HemisphereLight(0xd1e4ff,0x6a7399,1.92));
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:11,bottom:-11,far:39});sun.shadow.camera.updateProjectionMatrix();
  for(const m of set.children)m.castShadow=true;
  put(scene,new T.DirectionalLight(0xffede2,.81),2,2,8);
  return {flag,update(t,open){
    doors[0].rotation.y=1.49*open;doors[1].rotation.y=-1.49*open;
    for(const {a,phase} of sails){
      for(let i=0;i<a.count;i++){const f=(i%11)/10;a.setZ(i,f*.128*sin(8*f-t*7+phase));}
      a.needsUpdate=true;
    }
    for(const [p,x] of cloud)p.position.x=x+1.6*sin(t*.17+x);
  },dispose(){sun.shadow.dispose();}};
}
