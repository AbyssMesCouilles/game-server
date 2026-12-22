import * as T from "three";
import {v,group,mesh,mat,ink,put,oval,beam,curve,hoop,glow,sin,cos,abs,exp,PI,TAU,clamp,mix,smooth,bell,dice} from "./craft.js";

// Lulu. Les mèches, la traîne et les poignets suivent le vol avec du retard.
function ribbon(parent,material,points,widths,depth=1){
  const path=new T.CatmullRomCurve3(points.map(p=>v(...p))), N=24;
  const tube=new T.TubeGeometry(path,N,1,12,false), a=tube.attributes.position;
  for(let i=0;i<=N;i++){
    const point=path.getPointAt(i/N), k=i/N*(widths.length-1), j=Math.floor(k);
    const w=mix(widths[j],widths[j+1]??widths[j],k-j);
    for(let m=0;m<=12;m++){
      const n=i*13+m;
      a.setXYZ(n,point.x+(a.getX(n)-point.x)*w,point.y+(a.getY(n)-point.y)*w,point.z+(a.getZ(n)-point.z)*w*depth);
    }
  }
  tube.computeVertexNormals(); return mesh(parent,tube,material);
}

export function lulu(scene,halo) {
  const rig=group(scene), trunk=group(rig), head=group(trunk,0,.145,0);
  const pearl=mat(0xdfeaff,{emissive:0x789bea,emissiveIntensity:.79,roughness:.45});
  const frost=mat(0xc3d4ff,{emissive:0x799afa,emissiveIntensity:.52});
  const mist=mat(0x9082fd,{emissive:0x6345b4,emissiveIntensity:.63,roughness:.34});
  const locks=mat(0x544295,{emissive:0x281766,roughness:.38});
  const black=ink(0x180d31), plum=ink(0x462054), shine=ink(0xf8ffff), lip=ink(0xff83ae);
  const ribbonM=mat(0x632653,{emissive:0x4b0d3e}), jewel=ink(0xffc062);
  const white=ink(0xc5faff), blush=ink(0xf39fc5);
  const eyes=[],arms=[],curls=[];
  // Visage en poire avec une ligne de joues douce.
  const face=oval(head,pearl,0,0,0,.363,.309,.309,56);
  const p=face.geometry.attributes.position;
  for(let i=0;i<p.count;i++) p.setX(i,p.getX(i)*(1-.081*p.getY(i)));
  face.geometry.computeVertexNormals();
  oval(head,locks,0,.057,-.096,.41,.343,.319,40);
  for(const s of [-1,1]){
    const socket=group(head,s*.149,.001,.277);socket.rotation.y=s*.37;
    const eye=group(socket);
    oval(eye,black,0,.005,0,.081,.105,.034,30);
    oval(eye,plum,0,.004,.007,.074,.095,.033);
    const iris=group(eye);
    oval(iris,ink(0x8867f4),0,-.009,.025,.064,.079,.022);
    oval(iris,ink(0x44f6ef),0,-.035,.031,.057,.052,.019);
    oval(iris,black,0,.006,.042,.047,.069,.016);
    oval(iris,shine,-.024,.042,.058,.022,.024,.004);
    oval(iris,white,.026,-.037,.059,.009);
    for(const j of [0,1])beam(eye,black,v(s*.061,.051-j*.025,.012),v(s*(.106-j*.012),.093-j*.044,.001),.014,.0006);
    const brow=group(socket,0,.136,-.014);
    ribbon(brow,plum,[[-.052,0,0],[0,.014,.009],[.053,.004,0]],[.003,.012,.003]);
    eyes.push({eye,iris,brow,s});
    const cheek=group(head,s*.236,-.087,.222);cheek.rotation.y=s*.59;
    oval(cheek,blush,0,0,0,.061,.026,.012);
    for(let j=-1;j<=1;j++)oval(cheek,shine,j*.024,.003+.005*cos(j*3),.014,.0043);
    const hair=group(head,s*.305,.146,.036);
    ribbon(hair,locks,[[0,.04,0],[s*.084,-.13,.058],[s*.06,-.32,.064],[s*.199,-.365,0],[s*.245,-.27,-.025]],[.065,.104,.069,.046,.001],1.34);
    ribbon(hair,mist,[[s*.062,-.056,.142],[s*.065,-.211,.177],[s*.076,-.315,.146],[s*.207,-.346,.045]],[.001,.021,.013,.001]);
    curls.push([hair,s]);
    // Petits bras souples avec mains en forme de moufles.
    const shoulder=group(trunk,.142*s,-.143,0);
    ribbon(shoulder,frost,[[0,0,0],[s*.088,-.081,.039],[s*.183,-.107,.126]],[.065,.056,.038]);
    const h=group(shoulder,s*.204,-.11,.156);
    oval(h,pearl,0,0,0,.062,.074,.051);
    for(let j=-1;j<=1;j++)oval(h,pearl,s*j*.029,.047+.012*cos(j*2),0,.022,.05,.029);
    oval(h,pearl,-s*.044,.003,.034,.025,.046,.029).rotation.z=s*.77;
    arms.push({shoulder,h,s});
  }
  ribbon(head,locks,[[.25,.172,.067],[.12,.288,.135],[-.074,.245,.199],[-.237,.172,.197],[-.345,.092,.156]],[.073,.127,.102,.076,.001]);
  ribbon(head,mist,[[.176,.309,.192],[.042,.304,.263],[-.111,.232,.292],[-.248,.17,.252]],[.002,.022,.017,.001]);
  ribbon(head,locks,[[.081,.315,.132],[.211,.239,.164],[.301,.127,.171],[.354,.083,.139]],[.064,.088,.054,.001]);
  const tuft=group(head,0,.315,-.02);
  ribbon(tuft,mist,[[0,0,0],[-.05,.126,-.03],[.07,.194,-.05],[.104,.27,-.098]],[.072,.056,.032,.001]);
  const bow=group(head,.267,.261,.148);bow.rotation.z=-.47;
  for(const s of [-1,1]){
    oval(bow,ribbonM,s*.078,.02,0,.096,.071,.048).rotation.z=s*.31;
    const ear=mesh(bow,new T.ConeGeometry(.059,.16,6),ribbonM,s*.128,.085,0);ear.rotation.z=-s*.54;
    oval(bow,lip,s*.073,.017,.047,.035,.007,.008).rotation.z=s*.31;
  }
  mesh(bow,new T.OctahedronGeometry(.068),jewel,0,0,.061);
  const jaw=group(head,0,-.119,.288);jaw.rotation.x=.37;
  const mouth=oval(jaw,black,0,0,0,.09,.046,.016,36);
  const mp=mouth.geometry.attributes.position;
  for(let i=0;i<mp.count;i++)mp.setY(i,mp.getY(i)+.36*mp.getX(i)**2);
  mouth.geometry.computeVertexNormals();
  const tongue=oval(jaw,lip,0,-.019,.012,.043,.018,.008);
  for(const s of [-1,1])for(const i of [0,1]){
    const tooth=mesh(jaw,new T.ConeGeometry(i?.011:.018,i?.022:.046,9),shine,s*(i?.029:.055),i?.03:.021,.017);
    tooth.rotation.z=PI+s*.12;
  }
  // Pèlerine festonnée et camée solaire.
  for(let i=0;i<10;i++)oval(trunk,mist,.168*sin(i*TAU/10),-.183,.144*cos(i*TAU/10),.079,.073,.071);
  oval(trunk,ribbonM,0,-.181,.208,.064,.078,.032);
  mesh(trunk,new T.OctahedronGeometry(.047),jewel,0,-.186,.24).scale.y=1.28;
  const tail=ribbon(trunk,frost,[[0,-.089,0],[0,-.295,-.022],[.06,-.474,-.11],[.201,-.571,-.167],[.322,-.548,-.144],[.372,-.463,-.091]],[.127,.19,.158,.088,.041,.001]);
  const tp=tail.geometry.attributes.position,rest=tp.array.slice();
  const light=put(rig,new T.PointLight(0x73ddff,1.42,3.65),0,.041,.53);
  // Le halo reste derrière le personnage, même quand il tourne le dos à la caméra.
  const aura=group(scene);
  const haze=glow(aura,halo,0x599fff,0,0,0,2.65,.78);
  glow(aura,halo,0x5b72ff,0,-.35,0,1.68,.72);
  const dust=group(scene),rand=dice(),trail=[];
  const mote=ink(0xaceaff);
  for(let i=0;i<36;i++)trail.push({q:mesh(dust,new T.OctahedronGeometry(1),mote),seed:rand(),life:0});
  const previous=v(),speed=v(),motion=v(),look=v();
  let last=-1;
  return {
    rig,
    animate(t,pos,target,eye,dt,talk,mood,surprise,fade){
      const live=fade>.001;rig.visible=aura.visible=dust.visible=live;if(!live)return;
      aura.position.subVectors(pos,eye).setLength(.59).add(pos);aura.scale.setScalar(fade);
      if(last<0||dt>.3||t<last){previous.copy(pos);speed.setScalar(0);}
      const d=Math.min(.06,dt);
      motion.subVectors(pos,previous).multiplyScalar(1/Math.max(.001,dt)).clampLength(0,10);
      speed.lerp(motion,1-exp(-dt*9));previous.copy(pos);last=t;
      rig.position.copy(pos);rig.scale.setScalar(fade);
      look.subVectors(target,pos).normalize();
      rig.rotation.set(-Math.asin(look.y)*.69,Math.atan2(look.x,look.z),-.079*speed.x+.036*sin(t*2.7),"YXZ");
      trunk.rotation.x=.039*sin(t*4)-.029*speed.z;
      head.rotation.z=.068*sin(2.71*t)+.184*sin(t*1.05)+surprise*.16;
      head.rotation.y=.088*sin(3.13*t)+.045*speed.x;
      head.rotation.x=.062*sin(4.8*t)+.051*talk;
      const exasperated=mood==="fed", sly=mood==="sly";
      const blink=1-.974*maxBlink(t);
      for(const {eye,iris,brow,s} of eyes){
        eye.scale.y=blink*(exasperated?.71:sly&&s<0?.75:1+.17*surprise);
        iris.position.set(.012*sin(t*2.4)+.006*s,.008*cos(t*3.3),0);
        brow.rotation.z=s*(exasperated?.48:sly?-.27:.08*sin(t*4));
        brow.position.y=.129+.022*surprise+.012*talk+(sly?s*.016:0);
      }
      for(const {shoulder,h,s} of arms){
        shoulder.rotation.z=s*(.53+.53*sin(t*3+s)+.47*talk+.87*surprise+(exasperated?.56:0));
        shoulder.rotation.y=-s*(.18+.48*cos(t*3.4+s));h.rotation.z=s*(sin(10*t)*.31+.26);
      }
      for(const [q,s] of curls)q.rotation.z=.083*sin(t*4+s)-.051*speed.x;
      tuft.rotation.z=.19*sin(t*4)+.046*speed.x;
      jaw.scale.set((sly?1.15:1)-.22*talk,.53+talk*.89+surprise*.21,1);
      tongue.visible=talk>.16;
      for(let i=0;i<tp.count;i++){
        const k=i/(tp.count-1),u=k*k;
        tp.setXYZ(i,rest[i*3]+u*(.154*sin(t*4-k*3)-speed.x*.041),rest[i*3+1]+u*(.074*cos(t*4.3-k*2)-.035*speed.y),rest[i*3+2]+u*(.138*cos(t*2.5-k*3)-.042*speed.z));
      }
      tp.needsUpdate=true;tail.geometry.computeVertexNormals();tail.frustumCulled=false;
      light.intensity=fade*(.68+.128*sin(3*t)+talk*.25);haze.material.opacity=.7+.1*cos(t*1.8);
      for(const pt of trail){
        pt.life-=d;
        if(pt.life<=0){
          pt.max=pt.life=.31+.82*rand();
          pt.q.position.copy(pos).add(v((rand()-.5)*.82,rand()*.56-.54,(rand()-.5)*.58));
        }
        pt.q.position.y+=d*(.11+pt.seed*.28);pt.q.rotation.y=t+pt.seed*4;
        const r=(.004+.011*pt.seed)*sin(PI*pt.life/pt.max)*fade;
        pt.q.scale.set(r,1.83*r,r);
      }
    }
  };
}
function maxBlink(t){return Math.max(bell(t%4.7,1.32,.069),bell(t%7.9,4.34,.064));}
