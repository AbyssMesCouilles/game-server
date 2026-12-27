import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import A from "../../shared/apocalypse.js";
import {audio} from "./audio.js";
import {settings,keyLabel} from "./settings.js";

const V=(x,y,z)=>new T.Vector3(x,y,z);
const red=0xfd4825,yellow=0xf7ba55,black=0x1d2734,steel=0x556877;
function build(draw){
  const parts=[];
  function part(g,color,x,y,z,roll=0){
    const c=new T.Color(color),n=g.attributes.position.count,values=new Float32Array(n*3);
    for(let i=0;i<n;i++)c.toArray(values,3*i);
    g.setAttribute("color",new T.BufferAttribute(values,3));
    g.rotateZ(roll);g.translate(x,y,z);parts.push(g);
  }
  draw((color,x,y,z,w,h,d,r)=>part(new T.BoxGeometry(w,h,d),color,x,y,z,r),part);
  const out=mergeGeometries(parts);for(const p of parts)p.dispose();return out;
}
function vehicle(box,part){
  box(black,0,.53,0,2.14,.4,5.1);
  box(0xc27736,0,1.16,.14,2.21,1,4.85);
  box(0xc98c49,0,2,-.85,2.17,1.3,3.12);
  // Carrosserie arrachée, tôles soudées, phares protégés par une grille.
  box(0x302c2a,0,2.66,-.88,2.2,.09,3.12);
  box(0x948378,-.08,2.74,-1.1,1.8,.1,2.34,.045);
  box(black,0,1.02,2.81,2.31,.1,.12);
  box(0x968a7a,0,1.56,2.39,2.21,.08,.1);
  box(0x473a33,0,1.17,-2.45,2.11,1.58,.11);
  for(let n=0;n<5;n++)box(0x61574d,(n-2)*.32,2,1.815,.045,.89,.055,.15);
  box(steel,-.4,2.03,1.86,1.25,.1,.07,.43);
  box(0x69584e,.6,1.98,1.88,.95,.11,.07,-.55);
  box(black,0,2,1.22,2.05,.89,1.1);
  box(steel,0,2.49,1.22,2.2,.11,1.3);
  box(steel,0,.59,2.63,2.36,.22,.21);
  box(black,0,1.1,2.61,1.06,.48,.12);
  for(let i=0;i<5;i++)box(steel,0,.93+i*.08,2.69,1,.024,.04);
  for(let i of [-1,1]){
    box(0xa69d88,i*.51,1.5,-2.53,.96,1.94,.13,.025*i);
    box(black,i*.51,2,-2.61,.71,.54,.03);
    box(0x633f36,i*.42,1.45,-2.63,1,.12,.04,i*.56);
    box(red,i*.99,.94,-2.64,.14,.43,.07);
    box(0x62402d,i*1.12,1.01,.36,.06,.3,.96);
    box(0x756557,i*1.13,.93,-1.72,.04,.16,.68);
    box(black,i*.55,1,2.77,.11,1.12,.14,-.12*i);
    box(0xffed96,i*.83,1.19,2.61,.42,.32,.12);
    box(red,i*.55,2.63,.96,.63,.23,.26);
    box(steel,i*1.07,1.96,1.19,.08,.99,.09);
    box(0x662b23,i*1.115,1.33,-.48,.05,.16,3.79);
    for(let j of [-1,1]){
      part(new T.CylinderGeometry(.48,.48,.32,12),black,i*1.09,.47,j*1.72,Math.PI/2);
      part(new T.CylinderGeometry(.25,.25,.36,10),steel,i*1.1,.47,j*1.72,Math.PI/2);
    }
    for(let j=0;j<3;j++){
      box(black,i*1.1,2,-1.83+j, .065,.57,.86);
      box(0x849556,i*1.16,1.93,-1.83+j,.26,.32,.3);
      box(red,i*1.3,1.98,-1.83+j,.02,.05,.22);
      box(0x91a362,i*1.28,1.7,-1.65+j,.5,.12,.12,-i*.54);
    }
  }
}
function station(kind){
  return build((box,part)=>{
    box(black,0,.1,0,1.7,.2,1.38);
    box(kind==="depot"?0x96712a:steel,0,.58,0,1.54,.83,1.24);
    for(const i of [-1,1])box(black,i*.56,.57,0,.14,.95,1.3);
    box(0xc9b9a8,0,1,0,1.66,.11,1.3);
    if(kind==="med"){
      part(new T.CylinderGeometry(.29,.38,.65,12),0xebdfcd,0,1.4,0);
      box(0xfaf7dc,0,1.86,0,1.22,.68,.77);
      for(const i of [-1,1]){
        box(red,0,1.86,i*.4,.15,.56,.04);box(red,0,1.86,i*.4,.54,.15,.04);
        box(steel,i*.43,1.94,.57,.13,.16,.47);
      }
    }else if(kind==="radio"){
      box(black,0,1.35,0,1.23,.67,.74);
      for(let i of [-1,1])box(steel,i*.57,2.27,0,.07,2.47,.07,i*.15);
      box(yellow,0,1.39,.39,.58,.24,.04);
    }else if(kind==="grid"){
      for(let i of [-1,1])for(let j=0;j<7;j++)part(new T.CylinderGeometry(.24,.27,.12,10),j%2?yellow:black,i*.4,1.1+j*.14,0);
    }else box(yellow,0,.67,.64,.5,.27,.06);
  });
}
const forward=new T.Vector3(0,0,1);
const cableDir=new T.Vector3();
function looseWheel(){
  return build((b,p)=>{
    p(new T.CylinderGeometry(.46,.46,.28,14),black,0,0,0,Math.PI/2);
    p(new T.CylinderGeometry(.24,.24,.34,12),steel,0,0,0,Math.PI/2);
    p(new T.CylinderGeometry(.1,.1,.4,8),0x482f24,0,0,0,Math.PI/2);
  });
}
export class DistrictView{
  constructor(h){
    this.h=h;this.g=h.g;this.root=new T.Group();h.scene.add(this.root);
    this.mat=new T.MeshLambertMaterial({vertexColors:true});
    this.assets={van:build(vehicle),wheel:looseWheel(),door:build(b=>{
      b(0xa88152,0,0,0,1,1.86,.095);b(black,0,.38,0,.79,.62,.14);
      b(steel,.08,-.17,0,1.12,.18,.17,.27);
    }),meat:build((b,p)=>p(new T.SphereGeometry(.28,8,6),red,0,0,0))};
    this.actions=[];this.sites=A.sites.map(s=>{
      const obj=this.mesh(this.assets[s.kind] ||=station(s.kind));obj.position.set(s.x,s.y,s.z);return obj;
    });
    this.signal=this.sites.slice(0,3).map(obj=>{
      const status=this.mesh(this.assets.signal ||=build(b=>{
        for(let i=0;i<4;i++)b(0x65efa4,0,.03,i*.28-.42,.06,.075,.14);
      }));
      obj.add(status);status.position.set(.78,.8,0);status.visible=false;return status;
    });
    this.hp=[];this.tier=[0,0,0];this.max=[300,300,300];this.cells=0;this.revision=0;this.next=0;this.cd={};this.ui=document.createElement("div");this.ui.className="district-ui";document.body.appendChild(this.ui);
    this.tags=A.sites.map(()=>{const e=document.createElement("span");e.className="district-tag";this.ui.append(e);return e});
    this.controls=document.createElement("div");this.controls.className="district-controls";this.ui.append(this.controls);
    this.mission=document.createElement("div");this.mission.className="district-mission";this.ui.append(this.mission);
    this.msg=document.createElement("div");this.msg.className="district-msg";this.ui.append(this.msg);
    h.room.onMessage("city",m=>this.event(m));
  }
  mesh(g){const o=new T.Mesh(g,this.mat);this.root.add(o);return o}
  flash(text){
    this.msg.textContent=text;this.msg.animate([{opacity:0,transform:"translate(-50%,12px)"},{opacity:1,offset:.12},{opacity:1,offset:.78},{opacity:0}],3000)
  }
  event(m){
    const h=this.h,g=this.g,at=V(m.x||0,m.y||.5,m.z||0),o=h.zs.get(m.id);
    switch(m.op){
      case "sites":
        if(this.cells!==3 && m.cells===3)this.flash("SURCHARGE PRÊTE   /   [6] EN COMBAT");
        this.hp=m.hp;this.cells=m.cells;this.spent=m.spent;this.tier=m.tier;this.max=m.max;this.revision++;
        this.sites.forEach((a,i)=>{a.visible=i<3||!m.hp[i];a.scale.y=i<3&&!m.hp[i] ? .48:1+.08*(m.tier[i]||0)});
        this.signal.forEach((obj,i)=>{obj.visible=m.hp[i]>0;obj.scale.z=.55+.23*m.tier[i]});break;
      case "overload":
        h.fx.explosion(at,"shock",m.y);this.flash("SURCHARGE   /   ONDE DE CHOC");audio.play("gunshot",{...g.spatial(at),w:"pulse"});break;
      case "repair":this.flash(A.sites[m.i].name+(m.tier?" · NIVEAU "+(1+m.tier):" · EN LIGNE"));audio.play("equip");break;
      case "wreck":this.flash(A.sites[m.i].name+" · HORS SERVICE");this.explode(this.sites[m.i].position.clone());break;
      case "pulse":h.fx.sparks(at,7,0x69ffb9,1.9);break;
      case "raid":audio.play("nuclearRaid");break;
      case "crash":
        this.explode(at);
        if(m.van){
          h.fx.sparks(at,settings.perfMode?10:24,yellow,7);
          for(const a of this.actions)if(a.m.op==="van" && a.m.lane===m.lane)a.t=a.life;
          if(!settings.perfMode)for(let n=0;n<3;n++){
            const angle=Math.atan2(-at.x,-at.z)+[1.22,-1.18,1.72][n];
            this.actions.push({m:{op:"shard",n,x:at.x,z:at.z,dx:Math.sin(angle),dz:Math.cos(angle)},obj:this.mesh(n===2?this.assets.wheel:this.assets.door),t:0,life:2.1});
          }
        }
        break;
      case "perch":audio.play("claw",g.spatial(at));h.fx.sparks(at,8,0xe6bc83,2);break;
      case "roof":audio.zsfx?.("shriek",g.spatial(at));break;
      case "land":h.fx.dust(at,9,0xa48a75,1.5);break;
      case "fake":if(o)o.m.feign=performance.now()+2900;break;
      case "grow":if(o)o.m.root.scale.setScalar(1+.14*m.n);break;
      case "order":
        if(m.k==="director")this.flash("DIRECTRICE   /   "+(m.sid===g.sid?"TU ES LA CIBLE":"TRAQUE EN COURS"));
        audio.play(m.k==="director"?"nuclearRaid":"drumRoll",g.spatial(at));h.fx.sparks(at,14,yellow,4.5);break;
      case "van": case "car":case "toss":{
        const obj=this.mesh(m.op==="toss"?this.assets.meat:this.assets.van);
        this.actions.push({m,obj,t:0,life:(m.ms||1400)/1000});
        if(m.op==="van")audio.play("convoy");break;
      }
      case "hook":case "chain":this.line(m);break;
    }
  }
  line(m){
    this.cable ||=build(b=>b(0xffc764,0,0,0,.047,.047,1));
    this.actions.push({m,obj:this.mesh(this.cable),t:0,life:m.op==="chain" ? .87:.38});
  }
  explode(p){
    const d=p.distanceTo(this.g.pos);
    this.g.detail.blast(p);this.h.fx.explosion(p,"grenade",p.y-.5);audio.zsfx?.("zboom",this.g.spatial(p));this.g.addTrauma(Math.max(0,.52-d/49))
  }
  key(code){
    const g=this.g,now=performance.now();
    if(g.dead||g.invOpen||g.onLadder||g.climb||g.mantle||g.stun>0||g.driving)return false;
    if(g.bound("jump",code)&&!g.onGround&&!this.jumped){
      this.jumped=true;g.vel.y=8.8;audio.play("jetpack",{vol:.32});return true
    }
    if(code==="Digit6" || code==="Numpad6"){
      if(this.cells===3&&!this.spent&&this.h.S.phase==="wave")this.h.room.send("city:pulse");
      else g.notice(this.spent?"Surcharge épuisée":this.cells===3?"Disponible en combat":"Fouille la crypte et les toits pour charger l’impulsion","#96e9fd");
      return true;
    }
    if(!["KeyJ","KeyU","KeyO"].includes(code))return false;
    if(this.cd[code]>now)return true;
    if(code==="KeyO"){
      if(g.onGround)return true;
      this.cd[code]=now+6500;g.vel.y=-22;this.slam=true;
    }else{
      const dir=g.camera.getWorldDirection(new T.Vector3()),hook=code==="KeyU";
      let dist=6,dur=.22;
      if(hook){
        const origin=g.camera.position,r=g.world.raycast(origin,dir,32);
        if(!r||r>=32){g.notice("Grappin · vise une façade à moins de 32 m","#ffbe57");return true}
        const v=origin.clone().addScaledVector(dir,r);
        this.line({op:"hook",x:g.pos.x,z:g.pos.z,y:g.pos.y+1,u:v.x,v:v.z,end:v.y});
        // La caméra est derrière l'épaule. Partir du joueur, pas de la
        // caméra, et atteindre la corniche avant la fin de la traction.
        dir.subVectors(v,g.pos);dir.y=0;
        const block=g.pos.y>=-.15 && A.blocks.find(b=>Math.abs(v.x-b.x)<b.r+.45 && Math.abs(v.z-b.z)<b.r+.45 && v.y>=b.h-4.5);
        const lift=Math.max(1,(block?block.h:v.y)-g.pos.y+(block?1.6:.65));
        dist=Math.max(1,dir.length()+(block?2.6:.15));
        const gravity=22*g.gravK;
        dur=Math.max(.23,dist/26,Math.sqrt(2*lift/gravity));
        g.vel.y=Math.min(31.5,lift/dur+gravity*dur*.5);g.onGround=false;
      }
      dir.y=0;dir.normalize();g.dash={dir,dist,dur,t:0};g.slide=null;this.cd[code]=now+(hook?5000:2800);
      audio.play("jetpack",{vol:.48});
    }
    return true;
  }
  network(scrap){
    const rows=this.tier.map((v,i)=>{
      const cost=A.upgradeCost[v],r=A.stationStats[i][v],on=this.hp[i]>0;
      const effect=i===0?"+"+r.power+" PV dans un rayon de "+r.radius+" m":i===1?"Ravitaillement en début de vague · −"+r.wear+" PV":r.power+" dégâts dans un rayon de "+r.radius+" m";
      const label=!on?"Réactiver sur place":!cost?"Niveau maximum":"Renforcer · "+cost+" 🔩";
      return `<article><h4>${A.sites[i].name}</h4><b>Niv. ${v+1} · ${this.hp[i]||0} / ${this.max[i]} PV</b>
        <p>${effect}</p><button class="btn" data-station="${i}" data-tier="${v}" ${!on||!cost||scrap<cost?"disabled":""}>${label}</button></article>`;
    });
    return `<div class="bn-network"><h3>Réseau du quartier</h3>
      <p>Active les installations sur place. Chaque renfort augmente leur efficacité et les répare entièrement. Le niveau survit à la destruction.</p>
      <div>${rows.join("")}</div>
      <h4>Surcharge collective · ${this.spent?"Utilisée":this.cells===3?"Prête":this.cells?"1 / 2":"0 / 2"}</h4>
      <p>Récupère un condensateur dans la crypte et un autre sur les toits. En pleine vague, appuie sur <kbd>6</kbd> pour électrocuter et étourdir la horde à moins de 25 m de toi. Une charge partagée par toute l’équipe.</p></div>`;
  }
  near(){
    const p=this.g.pos;
    return A.sites.findIndex((s,i)=>(i<3||!this.hp[i])&&Math.hypot(s.x-p.x,s.y-p.y,s.z-p.z)<2.95);
  }
  interact(){const i=this.near();if(i<0)return false;this.h.room.send("city:use",i);return true}
  update(dt){
    const h=this.h,g=this.g,now=performance.now();
    g.scene.userData.underground=g.pos.y< -2.5;
    if(g.dead || h.ended)this.slam=false;
    if(g.onGround){
      this.jumped=false;
      if(this.slam){this.slam=false;if(!g.dead){h.room.send("city:slam");h.fx.dust(g.pos.clone(),24,0xf38744,2)}}
    }
    for(let i=this.actions.length-1;i>=0;i--){
      const a=this.actions[i],{m,obj}=a;a.t+=dt;const t=a.t/a.life;
      if(t>=1){obj.removeFromParent();this.actions.splice(i,1);continue}
      if(m.op==="van"){
        const [x,z]=A.vanRoute(m.lane,m.side,m.depth,t),[u,v]=A.vanRoute(m.lane,m.side,m.depth,t+.004);
        obj.position.set(x,.06+.14*Math.abs(Math.sin(t*28)),z);
        obj.rotation.set(.05*Math.sin(t*19),Math.atan2(u-x,v-z),m.side*.41*Math.sin(t*11)*Math.sin(Math.PI*t),"YXZ");
        if(a.t>=(a.nextDust||0) && !settings.perfMode && (a.nextDust=a.t+.055))h.fx.dust(obj.position.clone(),2,0x857972,1);
      }else if(m.op==="shard"){
        const tire=m.n===2,d=(1-(1-t)**3)*(tire?9:5),u=Math.min(1,t*2.1);
        const y=1.55*(1-u)+(tire?.46:.08)+Math.abs(Math.sin(t*6.55))*(1-t)**2*4.4;
        obj.position.set(m.x+m.dx*d,y-Math.max(0,t-.87)*8,m.z+m.dz*d);
        obj.rotation.set(tire?d*3:u*2.5*Math.PI,Math.atan2(m.dx,m.dz),tire?.3*Math.sin(t*9):u*Math.PI,"YXZ");
        if(!a.bounced && t>.48){a.bounced=true;h.fx.dust(obj.position.clone(),4,0x867d6f,1.2)}
      }else if(m.op==="car"||m.op==="toss"){
        const base=m.y??0,y=base+(1-t)*1.2+((m.ty??base)-base)*t+Math.sin(t*Math.PI)*(base< -2?1.6:6);
        obj.position.set(m.x+(m.u-m.x)*t,y,m.z+(m.v-m.z)*t);obj.rotation.set(t*9,t*5,t*4)
      }else{
        const from=h.zs.get(m.id)?.m.root.position,to=h.zs.get(m.other)?.m.root.position;
        const p=from||(a.from ||= V(m.x,m.id?(m.y??0)+1:m.y,m.z)),q=to||(a.to ||= V(m.u,m.end??((m.y??0)+1),m.v));
        if(!Number.isFinite(p.x+q.x)){obj.visible=false;continue}
        obj.position.lerpVectors(p,q,.5);if(m.other)obj.position.y+=.78;
        obj.scale.z=p.distanceTo(q);obj.quaternion.setFromUnitVectors(forward,cableDir.subVectors(q,p).normalize());
      }
    }
    this.ui.hidden=h.ended||h.benchOpen||g.invOpen||g.dead;
    if(this.ui.hidden||now<this.next)return;this.next=now+65;
    const near=this.near(),prep=h.S.phase!=="wave";
    A.sites.forEach((s,i)=>{
      const d=g.pos.distanceTo(this.sites[i].position),e=this.tags[i],v=V(s.x,s.y+2.7,s.z).project(g.camera);
      e.hidden=(g.pos.y< -2.5?s.y>=0:s.y<0&&d>10)||(!prep&&d>7)||!this.sites[i].visible||v.z>1||v.z< -1||Math.abs(v.x)>1||Math.abs(v.y)>1;
      if(e.hidden)return;
      const x=Math.round(v.x*innerWidth*.5),y=Math.round(v.y*innerHeight*.5);
      if(e._x!==x||e._y!==y){
        e._x=x;e._y=y;
        e.style.transform="translate(calc(-50% + "+x+"px), "+(-y)+"px)";
      }
      const value=i>=3?(s.y<0?"✢ CRYPTE":s.y?"◆ TOIT":"◆ FOUILLE"):this.hp[i]?this.hp[i]+" PV":"⚡ HS";
      const task=i>=3?"Ouvrir":this.hp[i]>=this.max[i]?"En ligne · niv. "+(this.tier[i]+1):this.hp[i]?"Réparer · 40 🔩":"Activer · "+s.cost+" 🔩";
      const txt=near===i?(i<3&&this.hp[i]>=this.max[i]?"":"["+keyLabel(settings.binds.interact)+"] ")+task:value+" · "+s.name+"   "+Math.round(d)+" m";
      if(e.textContent!==txt)e.textContent=txt;
      e.classList.toggle("active",i===near);
    });
    const read=k=>this.cd[k]>now?Math.ceil((this.cd[k]-now)/1000)+"s":k.slice(3);
    const note=this.spent?"":this.cells===3?(prep?"Surcharge prête pour la prochaine vague":"[6] SURCHARGE · 25 m"):prep?"SURCHARGE    "+(this.cells&1?"✓":"◇")+" Crypte    "+(this.cells&2?"✓":"◇")+" Toit":"";
    if(this.mission.textContent!==note)this.mission.textContent=note;
    const text="×2 Saut   ["+read("KeyJ")+"] Ruée   ["+read("KeyU")+"] Grappin   ["+read("KeyO")+"] Frappe ↓   •   Établi "+Math.round(Math.hypot(g.pos.x,g.pos.z-13.6))+" m";
    if(this.controls.textContent!==text)this.controls.textContent=text;
  }
  dispose(){
    this.g.scene.userData.underground=false;this.ui.remove();this.root.removeFromParent();this.mat.dispose();this.cable?.dispose();for(const g of Object.values(this.assets))g.dispose()
  }
}
