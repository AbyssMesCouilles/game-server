import * as T from "three";
import {v,put,group,mesh,beam,box,oval,hoop,ink,mat,glow,tex,dice,PI,TAU,cos,sin,bake} from "./craft.js";
import {lancet} from "./manor.js";

export function chapel(scene,halo){
  const room=group(scene),hall=group(room),rand=dice(204);
  const blue=mat(0x293252),stone=mat(0x68667d),jet=mat(0x241c32),trim=mat(0xad763e,{metalness:.31});
  const ruby=mat(0x691c38),silk=mat(0xdca861),glass=ink(0xffe2ab,{map:lancet(),alphaTest:.5});
  const flame=ink(0xffe589),candles=[];
  const tiles=[0x39384f,0x424154,0x49435b].map(c=>mat(c,{roughness:.39,metalness:.16}));
  for(let x=-7;x<=7;x++)for(let z=-10;z<6;z++)box(hall,tiles[Math.floor(rand()*3)],x,-.04,z,.991,.08,.991);
  box(hall,ruby,0,.008,0,2.31,.016,19);
  for(const s of [-1,1])for(const x of [1.02,1.09])box(hall,trim,s*x,.019,0,.027,.007,19);
  for(let i=0;i<4;i++)box(hall,stone,0,.079*(i+1),-3-i*.53,6,.158*(i+1),.54);
  box(hall,jet,0,.32,-6.47,7,.64,3.73);
  box(hall,blue,0,4,-8.56,17,8,.45);
  for(let i=-3;i<=3;i++){
    const x=i*1.84;
    mesh(hall,new T.PlaneGeometry(1.42,5.68),glass,x,3.62,-8.19);
    box(hall,stone,x+.92,3.71,-8,.28,7.42,.65);
    glow(room,halo,0xff9135,x,3,-7.99,3.61,.52,6);
  }
  for(const z of [1.9,-1.65,-4.9,-7.5]){
    for(const m of [blue,trim]){
      mesh(hall,new T.TorusGeometry(3.38,m===blue?.21:.04,9,52,PI),m,0,3.52,z+(m===trim?.213:0));
    }
    for(const s of [-1,1]){
      const x=s*3.38;
      beam(hall,stone,v(x,0,z),v(x,3.59,z),.31,.23,12);
      for(const y of [.22,.59,3.37,3.61])box(hall,trim,x,y,z,.68,.132,.68);
      const banner=group(hall,x-s*.59,2.53,z);
      box(banner,ruby,0,0,0,.84,1.83,.043);
      for(const a of [-1,1])box(banner,trim,a*.376,0,.023,.026,1.8,.024);
      mesh(banner,new T.OctahedronGeometry(.163),silk,0,0,.053).scale.y=2.32;
      beam(banner,trim,v(-.49,.92),v(.49,.92),.048);
      box(hall,jet,s*5,3,z,.39,6,4.11);
      for(let i=0;i<6;i++){
        const point=v(x-s*(.28+rand()*.61),z< -4?.66:0,z+.38+rand());
        const h=.113+.33*rand();
        beam(hall,silk,point,point.clone().add(v(0,h)),.042);
        const q=oval(room,flame,point.x,point.y+h+.052,point.z,.031,.074,.031,9);
        candles.push(q);
        glow(room,halo,0xff9b3e,q.position.x,q.position.y,q.position.z,.72,.91);
      }
    }
  }
  for(let i=0;i<4;i++){
    const r=1.62+.068*i;
    hoop(hall,trim,0,4,-7.55,r,.046);
  }
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    beam(hall,trim,v(0,4,-7.56),v(1.62*cos(a),4+1.62*sin(a),-7.56),.036);
  }
  bake(hall);
  const moon=put(room,new T.DirectionalLight(0x89adff,2.24),-2,6,-3);
  moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);
  Object.assign(moon.shadow.camera,{left:-3,right:3,top:3,bottom:-3,far:18});moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.normalBias=.021;
  put(room,new T.HemisphereLight(0xffecd8,0x9986b6,.84));
  put(room,new T.PointLight(0x75a5ff,6.2,6),-1.6,1.68,1.7);
  const torch=put(room,new T.PointLight(0xff9d49,13,7),2.1,1.8,1.04);
  const motes=[];
  for(let i=0;i<62;i++){
    const p=mesh(room,new T.OctahedronGeometry(.009),flame,rand()*8-4,rand()*4,rand()*6-5);
    motes.push([p,p.position.x,p.position.y]);
  }
  scene.fog=new T.FogExp2(0x473564,.066);
  scene.background=new T.Color(0x140e24);
  return {room,update(t){
    torch.intensity=12.4+sin(t*5)+.54*cos(t*11);
    candles.forEach((c,i)=>{c.scale.y=.076+.02*sin(i+t*12);c.rotation.z=.2*cos(i+t*7);});
    for(const [p,x,y] of motes){p.position.x=x+.41*sin(t+y);p.position.y=(y+.119*t)%4;}
  },dispose(){moon.shadow.dispose();}};
}

// Chambre de l'amulette, au-delà du vitrail.
export function astral(scene,halo){
  const root=group(scene),rand=dice(1943),runes=group(root),sky=group(root);
  const lines=ink(0xffda90,{transparent:true,opacity:.59,depthWrite:false});
  const stars=ink(0xffebb9),soft=ink(0x80c4f4);
  const disk=tex(512,512,c=>{
    const g=c.createRadialGradient(256,256,0,256,256,263);
    g.addColorStop(0,"#316784");g.addColorStop(.43,"#312656");g.addColorStop(1,"#080b20");
    c.fillStyle=g;c.fillRect(0,0,512,512);
  });
  mesh(sky,new T.PlaneGeometry(15,10),ink(0xffffff,{map:disk}),0,0,-4);
  for(let i=0;i<1150;i++){
    const a=rand()*TAU,r=.69+rand()*5.71;
    mesh(sky,new T.OctahedronGeometry(.004+.015*rand()**4),i%3?stars:soft,cos(a)*r,sin(a)*r,-rand()*3.98);
  }
  for(let i=0;i<76;i++){
    const a=TAU*i/76,r=i%4===0?.99:.861;
    beam(runes,lines,v(.79*sin(a),.79*cos(a),-.45),v(r*sin(a),r*cos(a),-.45),.004,.002);
    if(i%4===0)mesh(runes,new T.OctahedronGeometry(.022),stars,1.07*sin(a),1.07*cos(a),-.45);
  }
  for(const r of [.61,.66,.786,.971,1.12,1.15,1.86,1.89])hoop(runes,lines,0,0,-.45,r,.003);
  bake(sky);bake(runes);
  const aura=glow(root,halo,0x45bed8,0,0,-.51,3.6,.67);
  put(root,new T.DirectionalLight(0xffddb5,3.51),4,2,6);
  put(root,new T.HemisphereLight(0x96deff,0x8258a6,1.38));
  root.visible=false;
  return {root,update(t,level,color){
    runes.rotation.z=t*.127;sky.rotation.z=-t*.027;
    const size=1+.061*level+.013*sin(t*4);runes.scale.setScalar(size);
    aura.material.opacity=.41+.27*level;if(color)aura.material.color.set(color);
  }};
}
