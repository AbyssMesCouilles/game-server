// Une maquette d'horloger sur velours bleu. Marqueterie et ombres fixes sont
// gravées au chargement. Les pièces statiques partagent six géométries.
import * as T from "three";
import M from "../../shared/minuit.js";
import {Character} from "./character.js";

const GOLD=0xf3bc58, IVORY=0xffedbe, CYAN=0x33f6ed, COAL=0x112136,RED=0xff354e;
const colors=[0xffd458,0x51e2ff,0xf691ff,0x8affb8];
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
  for(const [s,t] of L.beams){
    g.fillStyle="#ff324620";g.fillRect(s*6.55-1.72,t*3.6-2.75,3.44,5.5);
    for(const k of [-1,1])for(let i=0;i<15;i++){
      g.fillStyle="#ef716390";g.fillRect(s*6.55-1.69+i*.23,t*3.6+k*2.75,.12,.05);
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
        this.fix("gem",0xc3fdff,x,1.46*scale,z,.48,.8,.48);
      }
    }
    const [gx,gz]=L.vault;
    cyl(0x663e39,gx,.14,gz,2.05,.3,2.05);cyl(GOLD,gx,.3,gz,1.86,.09,1.86);cyl(COAL,gx,.4,gz,1.66,.15,1.66);
    this.prize=this.obj(sc,"gem",0xffcf64,gx,1.4,gz,1.3,1.8,1.3,true);
    this.gate=new T.Group();sc.add(this.gate);
    for(let k=-4;k<=4;k++)this.obj(this.gate,"cube",GOLD,k*.29,.72,-4,.1,1.42,.11);
    this.obj(this.gate,"cube",0xef9058,0,1.38,-4,2.64,.14,.2);
    this.pads=L.pads.map(([x,z])=>{
      const off=this.ring(sc,GOLD,x,.045,z,1.97),on=this.ring(sc,CYAN,x,.055,z,1.97);
      const spot=this.ring(sc,IVORY,x,.07,z,2.65);on.visible=spot.visible=false;
      return {x,z,off,on,spot};
    });
    for(const [x,z] of L.portals)for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      this.fix("gem",0xcd7aff,x+.8*Math.sin(a),.25,z+.8*Math.cos(a),.2,.46,.2);
    }
    this.shards=L.shards.map(([x,z])=>this.obj(sc,"gem",0x9bfffc,x,.5,z,.5,1,.5,true));
    this.lasers=L.beams.map(()=>{
      const g=new T.Group();sc.add(g);
      const bar=this.obj(g,"cube",RED,0,.46,0,.088,.08,5.5,true);
      this.obj(g,"cube",0xc63c33,0,.04,0,.19,.05,5.5);
      for(const s of [-1,1]){
        this.obj(g,"round",0x341f31,0,.34,s*2.74,.48,.68,.48);
        this.obj(g,"orb",RED,0,.8,s*2.74,.28,.38,.28,true);
      }
      return {g,bar};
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
      const char=new Character(p.skin);char.root.scale.setScalar(.86);root.add(char.root);
      const own=p.key===self;
      this.obj(root,"round",0x102031,0,.013,0,1.02,.012,1.02);
      this.ring(root,colors[i],0,.036,0,1.11);
      if(own){const arrow=this.obj(root,"post",0xffffff,0,2.21,0,.26,-.3,.26,true);arrow.rotation.x=.09}
      root.position.set(0,0,5.95);
      this.crew.set(p.key,{char,root,own,tx:0,tz:5.95,dx:0,dz:0,face:0,hidden:false,last:0});
    }
  }
  echoes(list){
    for(const g of this.ghosts){
      g.root.removeFromParent();g.trail.removeFromParent();
      g.trail.geometry.dispose();this.assets.delete(g.trail.geometry);
    }
    this.ghostMat||=this.res(new T.LineBasicMaterial({color:0x6aeade,transparent:true,opacity:.42,depthWrite:false}));
    this.ghosts=list.map(e=>{
      const root=new T.Group();this.scene.add(root);
      const points=[];
      for(let i=0;i<e.path.length;i+=2)points.push(new T.Vector3(e.path[i]/100,.068,e.path[i+1]/100));
      const trail=new T.Line(this.res(new T.BufferGeometry().setFromPoints(points)),this.ghostMat);this.scene.add(trail);
      this.obj(root,"post",0x24979d,0,.56,0,.8,.85,.8);
      this.obj(root,"orb",CYAN,0,1.18,0,.64,.68,.64,true);
      this.obj(root,"cube",0x133754,0,1.22,.28,.46,.16,.12);
      for(const s of [-1,1])this.obj(root,"orb",CYAN,.34*s,.69,0,.22,.32,.22);
      this.ring(root,CYAN,0,.055,0,.95);
      return {root,trail,path:e.path};
    });
  }
  resize(w,h){
    if(this.width===w&&this.height===h)return;
    this.width=w;this.height=h;
    const c=this.camera,span=Math.max(8.89,13.38*h/w);
    c.left=-span*w/h;c.right=-c.left;c.top=span;c.bottom=-span;
    c.position.set(0,33,15.5);c.lookAt(0,0,0);c.updateProjectionMatrix();
  }
  frame(f){
    const now=performance.now();
    this.pads.forEach((p,i)=>{p.on.visible=!!(f.pads&(1<<i));p.off.visible=!p.on.visible});
    this.shards.forEach((o,i)=>o.visible=!(f.shards&(1<<i)));
    for(const [id,x,z,face,seal,cool,safe,guard,dash] of f.team){
      const a=this.crew.get(id);if(!a)continue;
      const dt=(now-a.last)*.001;a.last=now;
      a.dx=dt>0?(x*.01-a.tx)/dt:0;a.dz=dt>0?(z*.01-a.tz)/dt:0;
      a.tx=x*.01;a.tz=z*.01;a.face=face*.01;
      if(!a.root.visible||Math.abs(a.tx-a.root.position.x)+Math.abs(a.tz-a.root.position.z)>2.9){
        a.root.position.set(a.tx,0,a.tz);a.dz=a.dx=0;
      }
      a.root.visible=seal!==2;a.dash=dash;a.safe=safe;
    }
    this.last=now;this.snap=f;
  }
  render(dt,now,renderer,postfx){
    const f=this.snap,t=now*.001;if(!f)return;
    this.resize(innerWidth,innerHeight);
    const delta=f.phase==="play"?Math.min(.09,(now-this.last)*.001):0;
    const ease=1-Math.exp(-dt*24);
    const aim=f.gate?-1.75:0;this.gate.position.y+=(aim-this.gate.position.y)*ease;
    this.lasers.forEach(({g,bar},i)=>{
      const [x,z]=M.beamAt(this.L.beams[i],f.lights*.01+(f.freeze?0:delta));
      g.position.set(x,0,z);bar.scale.x=.1+Math.sin(14*t)*.025;
    });
    this.shards.forEach((o,i)=>{o.position.y=.51+Math.sin(3.5*t+i)*.125;o.rotation.y=t*2});
    this.pads.forEach((p,i)=>{
      p.spot.visible=now<p.until;
      if(p.spot.visible)p.spot.scale.setScalar(2.85+.24*Math.cos(t*15));
    });
    const time=f.t*M.STEP+delta;
    for(const g of this.ghosts){
      const [x,z]=M.point(g.path,time);const pos=g.root.position;
      if(Math.abs(x-pos.x)+Math.abs(z-pos.z)>.0001)g.root.rotation.y=Math.atan2(x-pos.x,z-pos.z);
      pos.set(x,Math.sin(t*4)*.07,z);
    }
    for(const [key,a] of this.crew){
      if(!a.root.visible)continue;
      const pos=a.root.position,old=a.char.root.rotation;
      const d=Math.min(delta,.046),k=a.own?1-Math.exp(-dt*50):ease;
      pos.x+=(a.tx+d*a.dx-pos.x)*k;pos.z+=(a.tz+d*a.dz-pos.z)*k;
      pos.y=a.dash?.22:0;
      old.y+=Math.atan2(Math.sin(a.face-old.y),Math.cos(a.face-old.y))*ease;
      a.elapsed=(a.elapsed||0)+dt;
      if(a.elapsed>=FADE){a.char.update(a.elapsed,Math.min(7,Math.hypot(a.dx,a.dz)));a.elapsed=0}
    }
    const carrier=this.crew.get(f.carrier);
    if(carrier){this.prize.position.copy(carrier.root.position);this.prize.position.y=2.68}
    else this.prize.position.set(0,1.42+.12*Math.sin(3*t),-5.85);
    this.prize.scale.setScalar(carrier?.75:1.25);this.prize.rotation.y=t*2.12;
    postfx.draw(renderer,this.scene,this.camera);
  }
  dispose(){
    for(const a of this.crew.values())a.char.dispose();
    for(const o of this.assets)o.dispose();
    this.assets.clear();this.crew.clear();this.scene.clear();
  }
}

