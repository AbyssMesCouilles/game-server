// Une maquette d'horloger sur velours bleu. Marqueterie et ombres fixes sont
// gravées au chargement. Les pièces statiques partagent six géométries.
import * as T from "three";
import M from "../../shared/minuit.js";
import {Character} from "./character.js";

const GOLD=0xf3bc58, IVORY=0xffedbe, CYAN=0x33f6ed, COAL=0x112136,RED=0xff354e;
export const colors=[0xffd458,0x51e2ff,0xf691ff,0x8affb8];
const FADE=1/60;
function inlay(L){
  const el=document.createElement("canvas");el.width=1536;el.height=960;
  const g=el.getContext("2d");
  const pair=[["#1c4052","#193548"],["#3f3150","#322940"],["#123b41","#143439"]][L.theme];
  g.translate(768,480);g.scale(64,64);
  for(let u=-12;u<12;u++)for(let v=-8;v<8;v++){
    g.fillStyle=pair[(u+v+20)%2];g.fillRect(u,v,1.01,1.01);
    g.fillStyle="#fff8b710";g.fillRect(u,v,.98,.016);
  }
  const line=(x,z,w,h,c)=>{g.strokeStyle=c;g.lineWidth=.024;g.strokeRect(x,z,w,h)};
  const circle=(x,z,r,c,l)=>{g.beginPath();g.arc(x,z,r,0,2*Math.PI);g.strokeStyle=c;g.lineWidth=l;g.stroke()};
  const text=(s,x,z,size,c)=>{g.font="bold "+size*64+"px Georgia";g.fillStyle=c;g.textAlign="center";g.save();g.scale(1/64,1/64);g.fillText(s,x*64,z*64);g.restore()};
  for(const d of [.12,.22,.34])line(-12+d,-7.5+d,24-d*2,15-d*2,"#ebb15e77");
  for(const x of [-1.55,1.55]){
    g.fillStyle="#b1905033";g.fillRect(x-.055,-4,.11,11.5);g.fillRect(x-.15,-4,.025,11.5);
  }
  g.fillStyle="#6c264699";g.fillRect(-1.42,-4,2.84,11.5);
  for(const r of [1.75,2.06,2.2,2.95,3.05])circle(0,0,r,"#ffd48154",.023);
  for(let k=0;k<60;k++){
    g.save();g.rotate(k*Math.PI/30);g.fillStyle="#ffdd9799";
    g.fillRect(-.015,2.22,.03,k%5===0?.36:.13);g.restore();
  }
  const nums=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
  nums.forEach((n,i)=>text(n,Math.sin(i*Math.PI/6)*2.78,-Math.cos(i*Math.PI/6)*2.78+.12,.32,"#ebc577b0"));
  for(const [x,z,w,h] of L.walls){
    const tone=g.createRadialGradient(x,z,.1,x,z,Math.max(w,h));
    tone.addColorStop(0,"#000a");tone.addColorStop(1,"#0000");g.fillStyle=tone;
    g.fillRect(x-w,z-h,w*2,h*2);
    line(x-w*.5-.18,z-h*.5-.18,w+.36,h+.36,"#eba44599");
  }
  for(const [i,[x,z]] of L.pads.entries()){
    circle(x,z,1.16,"#fed886",.045);circle(x,z,1.26,"#ffd78b77",.022);
    for(const v of [-1,1]){g.fillStyle="#ffe59895";g.fillRect(x+1.3*v,z,.43*v,.04)}
    text("ABCD"[i],x,z+.31,.9,"#fff1bc");
  }
  circle(0,5.95,1.2,"#78ffb4",.085);circle(0,5.95,1.32,"#8affda",.03);
  text("SORTIE",0,6.11,.4,"#b5ffe5");
  for(const [x,z] of L.portals){circle(x,z,.92,"#d989ff",.06);circle(x,z,.76,"#ffcaff",.04)}
  // zone balayée par chaque gardien, bordée de crans le long de sa course
  for(const [x,z,ax,az,hw,hh] of L.beams){
    const w=ax+hw,h=az+hh;
    g.fillStyle="#ff32461c";g.fillRect(x-w,z-h,w*2,h*2);
    g.fillStyle="#ef716390";
    for(const k of [-1,1])for(let i=-(ax||az);i<=(ax||az);i+=.23){
      if(ax)g.fillRect(x+i,z+k*h,.12,.05);else g.fillRect(x+k*w,z+i,.05,.12);
    }
  }
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;return tex;
}

export class Theatre {
  constructor(L){
    this.L=L;this.scene=new T.Scene();this.scene.background=new T.Color(0x071222);
    this.camera=new T.OrthographicCamera(-14,14,9,-9,.1,95);
    this.assets=new Set();this.crew=new Map();this.ghosts=[];this.last=0;
    this.target=new T.Vector3();this.temp=new T.Object3D();
    const geometry=this.geometry={cube:new T.BoxGeometry(),round:new T.CylinderGeometry(.5,.5,1,20),gem:new T.OctahedronGeometry(.55),
      arc:new T.TorusGeometry(.5,.032,6,40),post:new T.CylinderGeometry(.34,.5,1,8),orb:new T.SphereGeometry(.5,10,8)};
    for(const geo of Object.values(geometry))this.assets.add(geo);
    this.mat=this.res(new T.MeshLambertMaterial());
    this.mats=new Map();this.fixed=new Map();
    this.build();
  }
  res(o){this.assets.add(o);return o}
  obj(group,kind,color,x,y,z,w,h,d,light=false){
    const key=color*2+Number(light);
    let mat=this.mats.get(key);
    if(!mat){
      mat=this.res(light?new T.MeshBasicMaterial({color,toneMapped:false}):new T.MeshLambertMaterial({color}));
      this.mats.set(key,mat);
    }
    const o=new T.Mesh(this.geometry[kind],mat);
    o.position.set(x,y,z);o.scale.set(w,h,d);group.add(o);return o;
  }
  ring(group,color,x,y,z,r){
    const o=this.obj(group,"arc",color,x,y,z,r,r,r,true);o.rotation.x=-Math.PI/2;return o;
  }
  fix(kind,c,x,y,z,w,h,d,angle=0){
    let list=this.fixed.get(kind);if(!list)this.fixed.set(kind,list=[]);
    list.push([c,x,y,z,w,h,d,angle]);
  }
  build(){
    const {scene:sc,L}=this;
    const key=new T.DirectionalLight(0xffedc2,2.05);key.position.set(-5,12,6);
    sc.add(new T.HemisphereLight(0xc7e4ff,0x724f70,1.62),key);
    const carpet=new T.Mesh(this.res(new T.PlaneGeometry(24,15)),this.res(new T.MeshBasicMaterial({map:this.res(inlay(L))})));
    carpet.rotation.x=-Math.PI/2;sc.add(carpet);
    const block=(...args)=>this.fix("cube",...args),cyl=(...args)=>this.fix("round",...args);
    block(0x111c32,0,-.43,0,24.9,.83,15.9);
    block(0x805332,0,-.69,0,25,.14,16.1);
    for(const s of [-1,1]){
      block(GOLD,s*12.12,.04,0,.18,.2,15.4);block(GOLD,0,.04,7.61*s,24.5,.2,.18);
      for(let k=-3;k<=3;k++){
        const x=s*12.34,z=k*2.45;
        cyl(0x2e455d,x,.44,z,.54,1.1,.54);cyl(GOLD,x,1,z,.58,.09,.58);
        this.fix("orb",IVORY,x,1.23,z,.35,.49,.35);
        if(k!==3)block(0x985337,x,.42,z+1.225,.12,.18,2.45);
      }
      for(let k=0;k<9;k++){
        const x=s*(k+2.3),h=1.2+Math.sin(k*2.2)*.4;
        block(0x183148,x,h*.5,-7.68,.98,h,.33);
        for(let i=0;i<3;i++)block(0xcb9d65,x+.22*(i-1),h*.5,-7.44,.035,h*.86,.035);
        block(GOLD,x,h,-7.68,1.04,.11,.5);
      }
      for(const z of [-6,-3,0,3,6]){
        const x=s*14;const r=1.28+Math.sin(z)*.3;
        cyl(0x493638,x,-1,z,r*2,.55,r*2);
        cyl(0x886044,x,-.66,z,1.7*r,.2,1.7*r);
        cyl(0x101728,x,-.54,z,1.51*r,.16,1.51*r);
        for(let a=0;a<24;a++){
          const u=a*Math.PI/12;
          block(0xae8157,x+Math.sin(u)*r,-.76,z+Math.cos(u)*r,.16,.36,.33,u);
          if(a%4===0)block(0x8f643e,x+Math.sin(u)*r*.4,-.48,z+Math.cos(u)*r*.4,.1,.09,r*.7,u);
        }
        cyl(GOLD,x,-.46,z,.42,.24,.42);
      }
    }
    for(const [x,z,w,h] of L.walls){
      const scale=Math.abs(x)<3?1.2:.75;
      block(COAL,x,.4*scale,z,w,.8*scale,h);
      for(const y of [.08,.67,.81])block(y===.81?0xa87b55:GOLD,x,y*scale,z,w+.04,.065,h+.04);
      block(0x29405a,x,.88*scale,z,w*.92,.09,h*.92);
      const long=h>w;for(let k=-1;k<=1;k++){
        const a=long?0:k*w*.28,b=long?k*h*.28:0;
        block(0x705042,x+a,.979*scale,z+b,long?w*.91:w*.23,.13,long?h*.23:h*.91);
        if(k!==0)continue;
        cyl(GOLD,x,1.13*scale,z,.48,.23,.48);
        this.fix("orb",0xb97a44,x,1.36*scale,z,.42,.42,.42);
      }
    }
    const [gx,gz]=L.vault;
    cyl(0x663e39,gx,.14,gz,2.05,.3,2.05);cyl(GOLD,gx,.3,gz,1.86,.09,1.86);cyl(COAL,gx,.4,gz,1.66,.15,1.66);
    // pierres taillées : facettes éclairées, assez lumineuses pour se repérer de loin
    const cut=(color,glow)=>this.res(new T.MeshLambertMaterial({color,emissive:glow,flatShading:true}));
    const gold=cut(0xffd873,0x8a5200),ice=cut(0x5cfff0,0x12a5ad);
    this.prize=this.obj(sc,"gem",GOLD,gx,1.4,gz,1.3,1.8,1.3);this.prize.material=gold;
    // Les dix pièces de la grille montent ensemble. Une seule soumission GPU.
    this.gate=this.res(new T.InstancedMesh(this.geometry.cube,this.mat,10));sc.add(this.gate);
    const tint=new T.Color();
    for(let i=0;i<10;i++){
      const bar=i<9,part=this.temp;
      part.position.set(bar?(i-4)*.29:0,bar?.72:1.38,-4);
      part.scale.set(bar?.1:2.64,bar?1.42:.14,bar?.11:.2);
      part.updateMatrix();this.gate.setMatrixAt(i,part.matrix);
      this.gate.setColorAt(i,tint.setHex(bar?GOLD:0xef9058));
    }
    this.pads=L.pads.map(([x,z])=>{
      const off=this.ring(sc,GOLD,x,.045,z,1.97),on=this.ring(sc,CYAN,x,.055,z,1.97);
      const spot=this.ring(sc,IVORY,x,.07,z,2.65);on.visible=spot.visible=false;
      return {x,z,off,on,spot};
    });
    for(const [x,z] of L.portals)for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      this.fix("gem",0xcd7aff,x+.8*Math.sin(a),.25,z+.8*Math.cos(a),.2,.46,.2);
    }
    this.shards=L.shards.map(([x,z])=>{const o=this.obj(sc,"gem",CYAN,x,.5,z,.62,1.15,.62);o.material=ice;return o});
    this.beds=L.shards.map(([x,z])=>this.ring(sc,CYAN,x,.05,z,1.15));
    this.lasers=L.beams.map(([,,,,hw,hh])=>{
      const g=new T.Group(),half=hw||hh;if(hw)g.rotation.y=Math.PI/2;sc.add(g);
      const bar=this.obj(g,"cube",RED,0,.46,0,.088,.08,half*2,true);
      const rail=this.obj(g,"cube",0xc63c33,0,.04,0,.19,.05,half*2);
      for(const s of [-1,1]){
        this.obj(g,"round",0x341f31,0,.34,s*half,.48,.68,.48);
        this.obj(g,"orb",RED,0,.8,s*half,.28,.38,.28,true);
      }
      return {g,bar,rail,red:rail.material};
    });
    this.hot=this.mats.get(RED*2+1);
    this.ice=this.res(new T.MeshBasicMaterial({color:0x9fe9ff,toneMapped:false}));
    // repère d'objectif, sortie allumée quand le diamant est en route, anneaux d'événements réutilisés
    this.mark=new T.Group();this.mark.visible=false;sc.add(this.mark);
    this.arrow=this.obj(this.mark,"post",0xffffff,0,2.3,0,.62,-.8,.62,true);
    this.halo=this.ring(this.mark,0xffffff,0,.08,0,2.3);
    this.exit=this.ring(sc,0x78ffb4,0,.075,L.spawn[1],2.5);this.exit.visible=false;
    this.waves=Array.from({length:8},()=>{
      const m=new T.Mesh(this.geometry.arc,this.res(new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false})));
      m.rotation.x=-Math.PI/2;m.visible=false;sc.add(m);return {m,age:1,size:3};
    });
    for(const [kind,list] of this.fixed){
      const mesh=this.res(new T.InstancedMesh(this.geometry[kind],this.mat,list.length));
      const shade=new T.Color(),o=this.temp;
      for(let i=0;i<list.length;i++){
        const [c,x,y,z,w,h,d,a]=list[i];o.position.set(x,y,z);o.rotation.y=a;o.scale.set(w,h,d);o.updateMatrix();
        mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,shade.setHex(c));
      }
      sc.add(mesh);
    }
    this.fixed.clear();
  }
  roster(members,self){
    for(const [id,m] of this.crew){
      if(members.some(p=>p.key===id))continue;
      m.char.dispose();m.root.removeFromParent();this.crew.delete(id);
    }
    for(const [i,p] of members.entries()){
      if(this.crew.has(p.key))continue;
      const root=new T.Group();this.scene.add(root);
      const char=new Character(p.skin);char.root.scale.setScalar(1.12);root.add(char.root);
      const own=p.key===self;
      this.obj(root,"round",0x5f8292,0,.013,0,1.12,.012,1.12);
      this.ring(root,colors[i],0,.036,0,1.24);
      if(own){const arrow=this.obj(root,"post",0xffffff,0,2.62,0,.26,-.3,.26,true);arrow.rotation.x=.09}
      root.position.set(0,0,5.95);
      this.crew.set(p.key,{char,root,own,color:colors[i],tx:0,tz:5.95,dx:0,dz:0,face:0,last:0});
      if(own)this.me=this.crew.get(p.key);
    }
  }
  echoes(list){
    const old=new Map(this.ghosts.map(g=>[g.pad,g]));
    this.ghostMat||=this.res(new T.LineBasicMaterial({color:0x6aeade,transparent:true,opacity:.42,depthWrite:false}));
    this.ghosts=list.map(e=>{
      const cached=old.get(e.pad);
      if(cached&&cached.owner===e.owner&&cached.path.length===e.path.length&&cached.path.every((v,i)=>v===e.path[i])){
        old.delete(e.pad);return cached;
      }
      const root=new T.Group();this.scene.add(root);
      const coords=new Float32Array(Math.max(0,e.path.length-2)*3);
      let n=0;
      for(let i=2;i<e.path.length;i+=2){
        const ax=e.path[i-2],az=e.path[i-1],bx=e.path[i],bz=e.path[i+1];
        if((ax-bx)**2+(az-bz)**2>=40000||ax===bx&&az===bz)continue;
        coords[n++]=ax/100;coords[n++]=.068;coords[n++]=az/100;
        coords[n++]=bx/100;coords[n++]=.068;coords[n++]=bz/100;
      }
      const geo=this.res(new T.BufferGeometry());
      geo.setAttribute("position",new T.BufferAttribute(coords.subarray(0,n),3));
      const trail=new T.LineSegments(geo,this.ghostMat);this.scene.add(trail);
      this.obj(root,"post",0x24979d,0,.56,0,.8,.85,.8);
      this.obj(root,"orb",CYAN,0,1.18,0,.64,.68,.64,true);
      this.obj(root,"cube",0x133754,0,1.22,.28,.46,.16,.12);
      for(const s of [-1,1])this.obj(root,"orb",CYAN,.34*s,.69,0,.22,.32,.22);
      this.ring(root,this.crew.get(e.owner)?.color||CYAN,0,.055,0,.95);
      return {root,trail,owner:e.owner,path:e.path,pad:e.pad,arrival:M.arrival(e.path)};
    });
    for(const g of old.values()){
      g.root.removeFromParent();g.trail.removeFromParent();
      g.trail.geometry.dispose();this.assets.delete(g.trail.geometry);
    }
  }
  /** Anneau qui s'ouvre au sol : écho scellé, grille, éclat, alarme, portail. */
  wave(x,z,color,size=3){
    const o=this.waves.reduce((a,b)=>b.age>a.age?b:a);
    o.age=0;o.size=size;o.m.material.color.setHex(color);o.m.position.set(x,.1,z);o.m.visible=true;
  }
  /** Où est cet équipier (position affichée). */
  spot(id){return this.crew.get(id)?.root.position}
  /** Déplacement local, sans attendre le serveur : mêmes murs et même vitesse que lui. */
  steer(dt,now){
    const a=this.me,f=this.snap,d=this.drive;
    if(!a||!d||f.phase!=="play"||a.sealed||!a.synced)return false;
    const b=d.bits,x=(b&2?1:0)-(b&1?1:0),z=(b&8?1:0)-(b&4?1:0),k=x&&z?Math.SQRT1_2:1;
    if(x||z)a.head=Math.atan2(x,z);
    for(let left=Math.min(dt,.1);left>1e-5;){
      const step=Math.min(left,M.STEP,a.rush>0?a.rush:1);left-=step;
      if(a.rush>0){M.move(a.pos,13.5*step*Math.sin(a.lunge),13.5*step*Math.cos(a.lunge),this.L,f.gate);a.rush-=step;if(a.rush<1e-5)a.rush=0}
      else if(x||z)M.move(a.pos,x*k*step*d.speed,z*k*step*d.speed,this.L,f.gate);
    }
    // Le tampon couvre toujours au moins 512 ms, même à plusieurs milliers d’images/s.
    if(now-a.log[a.write].t>=4){
      const h=a.log[a.write=(a.write+1)%a.log.length];h.t=now;h.x=a.pos.x;h.z=a.pos.z;
    }
    a.pace=x||z||a.rush>0?6:0;
    return true;
  }
  dash(seconds){
    const a=this.me;if(!a?.synced)return;
    a.rush=seconds;a.lunge=a.head;
  }
  /** Compare la position du serveur à celle que l'on avait au même instant, et rattrape l'écart en douceur. */
  settle(a,now){
    const reset=()=>{
      a.pos||={};a.off||={};a.pos.x=a.tx;a.pos.z=a.tz;a.off.x=a.off.z=0;a.rush=0;a.write=0;a.synced=true;a.pace=0;
      a.log||=Array.from({length:129},()=>({}));for(const h of a.log){h.t=now;h.x=a.tx;h.z=a.tz}
    };
    if(!a.synced||this.snap?.phase!=="play")return reset();
    const when=now-(this.drive?.lag||0),n=a.log.length;
    let h=a.log[a.write];
    for(let i=0;i<n-1&&h.t>when;i++)h=a.log[(a.write-i-1+n)%n];
    const ex=a.tx-h.x,ez=a.tz-h.z,gap=Math.hypot(ex,ez);
    if(gap>1.7)return reset();
    if(gap<.03)return;
    const k=a.pace?.16:.4,mx=ex*k,mz=ez*k;
    a.pos.x+=mx;a.pos.z+=mz;a.off.x-=mx;a.off.z-=mz;
    for(const o of a.log){o.x+=mx;o.z+=mz}
  }
  resize(w,h){
    if(this.width===w&&this.height===h)return;
    this.width=w;this.height=h;
    // Laisser les quatre coins visibles à côté du dossier de préparation.
    const panel=this.snap?.phase==="ready"&&w>860?Math.min(500,Math.max(342,w*.29))+w*.045:0;
    const c=this.camera,span=Math.max(8.89,13.38*h/(w-panel));
    c.left=-span*w/h;c.right=-c.left;c.top=span;c.bottom=-span;
    c.left+=span*panel/h;c.right+=span*panel/h;
    c.position.set(0,33,15.5);c.lookAt(0,0,0);c.updateProjectionMatrix();
  }
  frame(f){
    const now=performance.now();
    this.pads.forEach((p,i)=>{p.on.visible=!!(f.pads&(1<<i));p.off.visible=!p.on.visible});
    this.shards.forEach((o,i)=>o.visible=this.beds[i].visible=!(f.shards&(1<<i)));
    for(const [id,x,z,face,seal,cool,safe,guard,dash] of f.team){
      const a=this.crew.get(id);if(!a)continue;
      const dt=(now-a.last)*.001;a.last=now;
      a.dx=dt>0?(x*.01-a.tx)/dt:0;a.dz=dt>0?(z*.01-a.tz)/dt:0;
      a.tx=x*.01;a.tz=z*.01;a.face=face*.01;
      if(!a.root.visible||Math.abs(a.tx-a.root.position.x)+Math.abs(a.tz-a.root.position.z)>2.9){
        a.root.position.set(a.tx,0,a.tz);a.dz=a.dx=0;
      }
      a.root.visible=seal!==2;a.dash=dash;a.safe=safe;a.sealed=seal;
      if(a.own){a.head??=face*.01;if(f.phase!=="play")a.head=face*.01;this.settle(a,now)}
    }
    if((this.snap?.phase==="ready")!==(f.phase==="ready"))this.width=0;
    this.last=now;this.snap=f;
  }
  render(dt,now,renderer,postfx){
    const f=this.snap,t=now*.001;if(!f)return;
    this.resize(innerWidth,innerHeight);
    const since=Math.max(0,(now-this.last)*.001),delta=f.phase==="play"?Math.min(.09,since):0;
    const back=f.phase==="rewind"?Math.max(0,f.left*.01-since)/1.25:0;
    const ahead=this.steer(dt,now);
    const ease=1-Math.exp(-dt*24);
    const aim=f.gate?-1.75:0;this.gate.position.y+=(aim-this.gate.position.y)*ease;
    this.lasers.forEach(({g,bar,rail,red},i)=>{
      // la lumière est montrée à l'instant où ton prochain pas comptera : ce que tu vois est ce qui te touche
      const [x,z]=M.beamAt(this.L.beams[i],f.lights*.01+(f.freeze||f.phase!=="play"?0:delta+(ahead?this.drive.lag*.001:0)));
      g.position.set(x,0,z);bar.scale.x=f.freeze?.05:.1+Math.sin(14*t)*.025;bar.material=f.freeze?this.ice:this.hot;rail.material=f.freeze?this.ice:red;
    });
    this.shards.forEach((o,i)=>{o.position.y=.51+Math.sin(3.5*t+i)*.125;o.rotation.y=t*2});
    this.pads.forEach((p,i)=>{
      p.spot.visible=now<p.until;
      if(p.spot.visible)p.spot.scale.setScalar(2.85+.24*Math.cos(t*15));
    });
    for(const o of this.waves){
      if(!o.m.visible)continue;
      o.age+=dt*1.7;const k=1-(1-Math.min(1,o.age))**3;
      o.m.scale.set(.6+o.size*k*2,.6+o.size*k*2,1+2*(1-k));o.m.material.opacity=1-o.age;
      if(o.age>=1)o.m.visible=false;
    }
    this.mark.visible=!!this.goal&&f.phase==="play";
    if(this.mark.visible){
      this.mark.position.set(this.goal[0],0,this.goal[1]);
      this.arrow.position.y=2.35+Math.sin(t*5)*.22;this.halo.scale.setScalar(2.25+Math.sin(t*5)*.22);
    }
    this.exit.visible=!!f.carrier;if(f.carrier)this.exit.scale.setScalar(2.6+.2*Math.sin(t*7));
    const time=f.t*M.STEP+delta;
    for(const g of this.ghosts){
      const [x,z]=M.point(g.path,f.phase==="rewind"?back*g.arrival:time);const pos=g.root.position;
      if(Math.abs(x-pos.x)+Math.abs(z-pos.z)>.0001)g.root.rotation.y=Math.atan2(x-pos.x,z-pos.z);
      pos.set(x,Math.sin(t*4)*.07,z);
    }
    for(const [key,a] of this.crew){
      if(!a.root.visible)continue;
      const pos=a.root.position,old=a.char.root.rotation;
      const mine=ahead&&a.own,d=Math.min(delta,.046);
      if(mine){
        const fade=Math.exp(-dt*13);a.off.x*=fade;a.off.z*=fade;
        pos.x=a.pos.x+a.off.x;pos.z=a.pos.z+a.off.z;
      }else if(f.phase==="rewind"){
        // tout le monde glisse à reculons jusqu'au cercle de départ
        const k=1-Math.exp(-dt*5);pos.x+=(this.L.spawn[0]-pos.x)*k;pos.z+=(this.L.spawn[1]-pos.z)*k;
      }else{pos.x+=(a.tx+d*a.dx-pos.x)*ease;pos.z+=(a.tz+d*a.dz-pos.z)*ease}
      pos.y=(mine?a.rush>0:a.dash)?.22:0;
      const face=mine?a.head:a.face;
      old.y+=Math.atan2(Math.sin(face-old.y),Math.cos(face-old.y))*ease;
      a.elapsed=(a.elapsed||0)+dt;
      if(a.elapsed>=FADE){a.char.update(a.elapsed,mine?a.pace:f.phase==="play"?Math.min(7,Math.hypot(a.dx,a.dz)):0);a.elapsed=0}
    }
    const carrier=this.crew.get(f.carrier);
    if(carrier){this.prize.position.copy(carrier.root.position);this.prize.position.y=2.75}
    else this.prize.position.set(0,1.42+.12*Math.sin(3*t),-5.85);
    this.prize.scale.setScalar(carrier?.75:1.25);this.prize.rotation.y=t*2.12;
    postfx.draw(renderer,this.scene,this.camera);
  }
  dispose(){
    for(const a of this.crew.values())a.char.dispose();
    for(const o of this.assets)o.dispose();
    this.assets.clear();this.mats.clear();this.crew.clear();this.scene.clear();
    this.ghosts=[];this.me=this.snap=null;
  }
}

