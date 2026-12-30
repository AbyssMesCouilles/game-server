import * as T from "three";
import Rail from "../../shared/metro.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { audio } from "./audio.js";

const dark=0x183045,white=0xe3ebe7, trim=0x394e62,black=0x121c2a;
const {HALF,DOOR,ROOF,FLOOR,GATES}=Rail;

// Une seule texture typographique pour les deux stations et les girouettes.
const panels=[
  ["Opaline","OPALINE","01","#087876"],["Aurore","AURORE","02","#b75228"],
  ["sortie","SORTIE     ↑","S","#234883"],["ligneA","02    AURORE     →","A","#153244"],
  ["ligneB","←    OPALINE    01","B","#193442"],["cafe","CAFÉ DES QUAIS","●","#913845"],
  ["info","POINT INFO","i","#185984"],["transfert","01    ↔    02","M","#132f49"],
  ["01","01","M","#087876"],["02","02","M","#b75228"],
  ["a","AURORE","A","#11191e"],["b","OPALINE","B","#11191e"]
];
function atlas(){
  const c=document.createElement("canvas"); c.width=1024;c.height=1200;
  const ctx=c.getContext("2d");
  panels.forEach(([id,name,n,col],i)=>{
    const y=i*100;
    ctx.fillStyle=col;ctx.fillRect(0,y,1024,100);
    if(id==="01"||id==="02"){
      ctx.font="bold 89px Arial";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.save();ctx.scale(4,1);ctx.fillStyle="white";ctx.fillText(id,128,y+54);ctx.restore();return;
    }
    ctx.fillStyle=i>=10?"#ffbf5c":"#f1ffc8";ctx.beginPath();ctx.arc(66,y+50,39,0,Math.PI*2);ctx.fill();
    ctx.font="bold 48px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=col;
    ctx.fillText(n,66,y+53);
    ctx.fillStyle=i>=10?"#ffbf5c":"#fff";ctx.font=i>=10?"bold 76px monospace":"bold 71px Arial";ctx.fillText(name,544,y+55,786);
    ctx.fillRect(950,y+16,56,5);ctx.fillRect(956,y+28,50,5);
  });
  const map = new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map});
}
function sign(boards,material) {
  const parts=[];
  for(const b of boards) {
    const tile=panels.findIndex(v=>v[0]===b.design),p=new T.PlaneGeometry(b.w,b.h),uv=p.attributes.uv;
    for(let i=0;i<4;i++) uv.setY(i,1-(tile*100+2+(1-uv.getY(i))*96)/1200);
    p.rotateY(b.ry);p.translate(b.x,b.y,b.z);parts.push(p);
  }
  const merged=mergeGeometries(parts);for(const geo of parts)geo.dispose();
  return new T.Mesh(merged,material);
}
const rubber=0x142431;
function kit(g,mats) {
  const groups=new Map(),color=new T.Color();
  function block(x,y,z,w,h,d,col,type="mat",tilt=0){
    const b=new T.BoxGeometry(w,h,d);
    b.rotateZ(tilt);b.translate(x,y+h*.5,z);
    const colors=new Float32Array(b.attributes.position.count*3);color.setHex(col);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    b.setAttribute("color",new T.BufferAttribute(colors,3));
    if(!groups.has(type))groups.set(type,[]); groups.get(type).push(b);
  }
  function finish(){
    for(const [key,parts] of groups) {
      const mesh=new T.Mesh(mergeGeometries(parts),mats[key]);
      for(const geo of parts)geo.dispose();
      g.add(mesh);
    }
  }
  return {block,finish};
}
function buildCar(mats,side) {
  const g=new T.Group(), {block:b,finish}=kit(g,mats);
  const hue=side>0?0x089b9b:0xe37142, metal=0x89a0aa;
  b(0,.42,0,23.72,.68,3.26,trim);
  b(0,1.05,0,23.54,.05,3.19,0xb3b7b4);
  b(0,ROOF-.17,0,23.72,.17,3.26,0xa8b7ba);
  b(0,ROOF,0,21.8,.105,2.22,metal);
  for(const j of [-8,0,8]){
    b(j,ROOF+.1,0,3.9,.21,1.6,trim);
    for(let i=-4;i<=4;i++)b(j+.4*i,ROOF+.275,0,.235,.06,1.4,metal);
    b(j,3.473,0,7.87,.033,.31,0xeaffff,"light");
    for(const a of [-1,1]) {
      b(j+a*1.58,1.095,-.83*side,.055,2.43,.055,0xffc84e);
      b(j,1.1,.007,2.18,.012,3,0x759ea6);
    }
    b(j,.19,0,3.61,.51,2.86,rubber);
  }
  for(const s of [-1,1]){
    for(let i=-5;i<6;i++) {
      const a=i*2.04;
      b(a,.096,s*1.11,.47,.49,.25,black);
      b(a,.17,s*1.245,.28,.23,.022,metal);
    }
    b(s*11.776,1.08,0,.17,2.43,3.13,white);
    b(s*11.881,1.87,0,.048,1.55,2.98,black);
    b(s*11.911,2,0,.02,.97,2.54,0x29506a);
    b(s*11.938,2,0,.025,.97,.092,trim);
    for(const i of [-1,1]) {
      b(s*11.94,2.064,i*.67,.031,.053,1.06,0x142431);
      b(s*11.959,2.187,i*.76,.033,.115,.83,0x1d3f53);
      b(s*11.943,2.841,i*.52,.019,.082,.922,0x476674);
      b(s*11.93,1.28,i*1.08,.08,.37,.634,dark);
      b(s*11.93,.72,i*1.14,.19,.31,.55,black);
      b(s*12.03,.745,i*1.14,.055,.132,.39,metal);
      b(s*11.945,1.71,i*1.16,.055,.058,.45,0xffbd62,"light");
    }
    for(let n=-2;n<=2;n++) b(s*11.99,.763+n*.05,0,.11,.026,1.24,black);
    b(s*11.96,1.47,0,.07,.062,.888,white);
    b(s*11.94,1.96,0,.07,.038,2.88,hue);
    b(s*11.91,1.24,0,.088,.28,3.04,hue);
    for (const a of [-1,1])b(s*12.007,1.37,1.12*a,.071,.19,.33,0xfff4c4,"light");
    b(s*11.92,.65,0,.21,.34,2.9,rubber);
    b(s*11.98,.73,0,.33,.17,1.7,metal);
    b(0,.89,s*1.65,23.45,.107,.045,0xe3ae44);
    b(0,3.35,s*1.58,23.7,.21,.154,hue);
    b(0,3.11,s*1.575,23.69,.24,.129,white);
  }
  function sidePanel(x,w,s) {
    const z=s*1.53;
    b(x,1.1,z,w,.88,.142,white);
    b(x,1.33,z,w,.27,.15,hue);
    b(x,1.64,z,w,.04,.152,trim);
    const n=Math.max(1,Math.round(w/1.89)), span=w/n;
    for(let i=0;i<n;i++) {
      const a=x-w/2+(i+.5)*span;
      b(a,1.94,z,span,1.23,.073,0x30647e,"glass");
      b(a+.5*span-.08,1.95,z,.165,1.25,.14,dark);
      b(a,2.98,z,span,.12,.14,dark);b(a,1.94,z,span,.094,.14,dark);
      b(a,2.81,z,span,.029,.088,metal);
      b(a,2.82,z,.85*span,.09,.082,0x9fc0cd,"glass");
    }
  }
  sidePanel(0,23.5,-side);
  for(let i=-1;i<=1;i++){
    const x=i*7.7;
    b(x,1.13,-side*1.18,5.5,.36,.55,trim);
    for(let j=-3;j<=3;j++){
      b(x+j*.77,1.49,-side*1.18,.742,.096,.54,j?0x388da8:hue);
      b(x+j*.77,1.565,-side*1.418,.74,.428,.069,j?0x388da8:hue);
    }
    b(x,3.035,-side*.537,6.13,.045,.037,0xf9c153);
    for(let j=-3;j<=3;j++) {
      b(x+j*.75,2.864,-side*.537,.026,.155,.031,white);
      b(x+j*.75,2.819,-side*.537,.176,.049,.056,0xf9c153);
    }
  }
  let start=-HALF;
  for(const x of GATES) {
    const end=x-DOOR;
    sidePanel((start+end)*.5,end-start,side);
    for(const s of [-1,1])b(x+s*DOOR,1.09,side*1.534,.12,2.13,.204,black);
    b(x,3.25,side*1.672,.86,.113,.061,0xffffff,"beacon");
    start=x+DOOR;
  }
  sidePanel((start+HALF)*.5,HALF-start,side);
  finish();
  const names=["a","b"].map(design=>sign([-1,1].map(s=>({x:s*11.94,y:3.19,z:0,w:2.22,h:.301,ry:Math.PI*.5*s,design})),mats.sign));
  for(const label of names)g.add(label);
  const doors=[];
  for(const s of [-1,1]) {
    const part=new T.Group(), {block,finish}=kit(part,mats);
    for(const a of GATES) {
      const x=a+s*DOOR/2,z=side*1.668;
      block(x,1.08,z,DOOR,2.06,.078,hue);
      block(x,1.19,z,DOOR,.437,.092,white);
      block(x,1.79,z,DOOR*.84,1.18,.09,dark);
      block(x,1.89,z,DOOR*.7,1,.093,0x406b7d);
      block(x-s*.565,1.08,z,.068,2.06,.11,rubber);
      block(x-s*.43,1.65,z+side*.055,.11,.114,.049,0xcff3bf,"light");
    }
    finish();g.add(part);doors.push({node:part,s});
  }
  return {g,doors,names};
}
function rollingSound() {
  const ctx=audio.ctx;if(!ctx || !audio.noiseBuf)return;
  const n=ctx.createBufferSource(), f=ctx.createBiquadFilter(), amp=ctx.createGain(), body=ctx.createOscillator(), bass=ctx.createGain();
  n.buffer=audio.noiseBuf;n.loop=true; n.connect(f).connect(amp);
  f.type="lowpass";f.Q.value=1.4; amp.gain.value=0; amp.connect(audio.sfx);
  body.type="triangle";body.connect(bass).connect(amp);bass.gain.value=.12;
  n.start();body.start();
  return {
    speed(v,d){
      const at=ctx.currentTime;
      f.frequency.setTargetAtTime(90+v*46,at,.12);body.frequency.setTargetAtTime(34+v*7,at,.16);
      amp.gain.setTargetAtTime(.024*v/(1+d*.23),at,.15);
    },
    stop(){n.stop();body.stop();amp.disconnect();}
  };
}
export class Metro {
  constructor(g) {
    this.game=g;this.start=performance.now();this.next=0;this.target=this.start;
    this.root=new T.Group(); g.scene.add(this.root);
    const signMat=atlas(), mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.21});
    const light=new T.MeshBasicMaterial({vertexColors:true});
    const glass=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.39,depthWrite:false,roughness:.13,metalness:.36});
    this.root.add(sign(g.world.map.boards,signMat));this.materials=[signMat,light,mat,glass];
    this.colliders=[];this.cars=[];
    for(const side of [1,-1]){
      const boxes=[],p=Rail.car(side,boxes),beacon=new T.MeshBasicMaterial({color:0x7aedc1});
      const geo=buildCar({mat,light,glass,sign:signMat,beacon},side);this.materials.push(beacon);
      this.root.add(geo.g);
      for(const b of boxes){
        const c={min:new T.Vector3(),max:new T.Vector3(),mat:"metal",metro:true,climbable:false};
        b.client=c;this.colliders.push(c);g.world.dynamic.push(c);
      }
      this.cars.push({p,geo,beacon,boxes,sound:rollingSound(),stamp:0,at:new T.Vector3()});
    }
    this.board=document.createElement("div");
    this.board.style.cssText="position:absolute;left:50%;bottom:16%;transform:translateX(-50%);padding:7px 14px;font:700 13px system-ui;letter-spacing:.05em;pointer-events:none;white-space:nowrap;border-radius:4px;color:white;background:#10223ddd;border-left:4px solid #40e9de";
    this.board.hidden=true;document.getElementById("hud")?.appendChild(this.board);
    g.room.onMessage("metroTime",m=>{
      const now=performance.now(),half=m.ms==null?0:Math.min(240,Math.max(0,now-m.ms)*.5);
      this.target=now-m.t-half;
      if(!this.sync){this.start=this.target;this.sync=true;this.reset=true;}
    });
  }
  step(dt) {
    const g=this.game,now=performance.now();
    if(this.sync && now>this.next){g.room.send("metroTime",now);this.next=now+28000;}
    this.start+=Math.max(-dt*32,Math.min(dt*32,this.target-this.start));
    const t=(now-this.start)*.001,p=g.pos;
    let text="", gust=0;
    for(const c of this.cars) {
      const car=c.p, side=car.side, oldX=car.x, prev=car.open, alert=car.warning;
      const dx=Rail.update(car,t),x=car.x,z=car.z,v=Math.abs(car.velocity);
      if(!c.init || dx || prev!==car.open){
        for(const b of c.boxes) { b.client.min.fromArray(b.min); b.client.max.fromArray(b.max); }
        c.geo.g.position.set(x,0,z);
        for(const gate of c.geo.doors)gate.node.position.x=gate.s*DOOR*car.open;
      }
      c.geo.names[0].visible=car.dir>0;c.geo.names[1].visible=car.dir<0;
      const inside=Math.abs(p.x-oldX)<HALF-.12 && Math.abs(p.z-z)<1.554 && p.y>=FLOOR-.15 && p.y<ROOF+1.45;
      if(c.init && !this.reset && !g.dead && !g.driving) {
        if(inside && Math.abs(dx)<3 && dx) {
          p.x+=dx;g.camPivot.x+=dx;
        } else if(Math.abs(p.z-z)<1.89 && p.y<FLOOR-.12 && Math.abs(p.x-x)<HALF+.32 && dx) {
          // Écarter vers la bande de sécurité, jamais coincer contre le quai.
          p.z=side*(Rail.RAIL-2.04);g.vel.z=-side*1.4;
        }
        if(prev>.91 && car.open<=.91 && Math.abs(p.z-z)<1.93 && Math.abs(p.z-z)>1.12 &&
          (p.z-z)*side>0 && p.y<ROOF-.18 && Math.abs(p.x-x)<HALF) {
          p.z=z+side*(inside?1.09:2.15);g.camPivot.z=p.z;
        }
      }
      c.at.set(Math.max(x-HALF,Math.min(x+HALF,p.x)),1.6,z);
      const d=c.at.distanceTo(p);
      if(d<32) {
        if(c.init && !this.reset) {
          if (!alert && car.warning) audio.play("liftDing",{...g.spatial(c.at),vol:.74});
          if ((!prev && car.open>0) || (prev>=1 && car.open<1)) audio.play("liftGate",{...g.spatial(c.at),vol:.86});
        }
        if(car.warning)c.beacon.color.setHex(Math.floor(t*5)%2?0xff4320:0x762113);
        else c.beacon.color.setHex(car.open>.85?0x7cffc6:0xf6bc4b);
        if(d<9 && !inside)gust+=v*.093*(1-d/9);
        if(!g.dead && !g.invOpen && (inside || d<4 && p.y<3.13)){
          const target=car.dir>0?"AURORE":"OPALINE";
          text=car.station && car.warning?"ÉLOIGNE-TOI DES PORTES":(side>0?"A":"B")+"  ·  "+target+"   /   "+(car.station?"Départ dans ":"Arrivée dans ")+Math.ceil(car.seconds)+" s";
        }
      }
      if(now>c.stamp){ c.sound?.speed(v,d);c.stamp=now+100; }
      c.init=true;
    }
    g.me.shelter=.18;g.me.trainGust=gust;
    if(this.label!==text){this.label=text;this.board.hidden=!text;this.board.textContent=text;}
    this.reset=false;
  }
  dispose() {
    const D=this.game.world.dynamic;
    for(const c of this.colliders){const i=D.indexOf(c);if(i>=0)D.splice(i,1);}
    this.board.remove();
    this.root.removeFromParent();this.root.traverse(o=>o.geometry?.dispose());
    for(const m of this.materials){m.map?.dispose();m.dispose();}
    for(const c of this.cars)c.sound?.stop();
  }
}
