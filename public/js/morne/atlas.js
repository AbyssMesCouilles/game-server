import * as T from "three";
import {v,group,mesh,ink,oval,hoop,glow,clamp,smooth,bell,sin,cos,PI,TAU} from "./craft.js";
import {grounds} from "./grounds.js";
import {miniature} from "./actor.js";
import {knight} from "./knight.js";
import {classes,icon} from "./ui.js";

function route(stage,halo,coords){
  const path=new T.CatmullRomCurve3(coords.map(([x,z])=>v(x,.14,z)));
  const tube=new T.TubeGeometry(path,160,.038,7,false);
  mesh(stage,tube,ink(0xfffae2));
  const tip=glow(stage,halo,0xffea94,0,0,0,1.23,1.3);
  const sparks=[];
  for(let i=0;i<16;i++){
    const f=(i+1)/17,p=path.getPointAt(f);
    const point=glow(stage,halo,0xffffd4,p.x,p.y,p.z,.49,1.16);
    sparks.push({f,point});
  }
  return {path,update(t,value){
    tube.setDrawRange(0,Math.floor(160*value)*42);
    tip.visible=value>0&&value<1;
    if(tip.visible)tip.position.copy(path.getPointAt(value));
    for(const {point,f} of sparks){
      point.visible=f<value;
      point.material.opacity=.67+.47*sin(12*f-t*3);
    }
  }};
}

export function atlas({stage,skin,app,view,light,sfx,save,previous,next,close}){
  const panel=app.panel,cam=new T.OrthographicCamera(-10,10,10/2.14,-10/2.14,.1,64);
  const land=grounds(stage,light);
  const start=[8.29,3.82],center=[.66,1.88],end=[-6.12,.23];
  const path=route(stage,light,[start,[6.82,1.66],[5.4,.23],[4.51,-.49],[3.1,-.28],[2.45,1.46],center]);
  const path2=route(stage,light,[center,[-.82,1.91],[-2.32,1.36],[-4,.8],end]);
  const gold=ink(0xffbe3b),white=ink(0xfffee3);
  function marker([x,z]){
    const root=group(stage,x,.135,z);
    mesh(root,new T.CylinderGeometry(.394,.448,.117,30),white);
    mesh(root,new T.CylinderGeometry(.3,.3,.127,30),gold);
    const ring=hoop(root,white,0,.044,0,.517,.027);ring.rotation.x=-PI/2;
    glow(root,light,0xffeb86,0,.079,0,1.77,.71);
    return {root,ring};
  }
  const nodes=[marker(start),marker(center),marker(end)];
  const flag1=land.flag(1.51,.06,1.75,1),flag2=land.flag(-6.69,.06,.09,1.22);
  const buddy=knight(stage,true);buddy.root.position.set(-.95,.049,1.49);buddy.root.rotation.y=.29;
  const hero=miniature(stage,skin),point=v();
  const shade=oval(stage,ink(0x142740,{transparent:true,opacity:.38,depthWrite:false}),0,0,0,.46,.014,.32);
  const job=classes.find(c=>c.id===save.job),back=previous==="encounter";
  // La couleur de la classe accompagne le saut de sortie du niveau.
  const burst=group(stage),spark=ink(job?.color||0xffdb6d),dust=[];
  for(let i=0;i<22;i++){
    const piece=mesh(burst,new T.OctahedronGeometry(.053),i%3?spark:white);
    dust.push(piece);
  }
  const splash=glow(burst,light,job?.color||0xffd16b,0,.42,0,2.83,.9);
  let state=save.entered?"ready":"start",time=0,mark=0,hop=back?.21:-5,loading="",flagSound=false;
  function controls(){
    const active=state==="ready";
    const badge=job?'<div class="map-job" style="--tone:'+job.color+'">'+icon(job)+job.name+'</div>':"";
    const pin=(x,y,id,text,subtitle,primary=true)=>'<div class="pin" style="left:'+x+'%;top:'+y+'%"><button data-action="'+id+'" data-pick class="'+(primary?"launch":"")+'">'+text+'</button><div class="minor">'+subtitle+'</div></div>';
    let prompt="";
    if(active){
      if(job)prompt+=pin(19.4,55.5,"level","01 · La cour des ronces","",true);
      prompt+=pin(50.2,67.3,"visit",job?"Revoir Christophe":"Chevalier Christophe",job?"":"Lancer le niveau",!job);
    }else if(state==="start")prompt=pin(85,77.8,"enter","Entrer au manoir","",true);
    panel.innerHTML='<div class="map-shade"></div><div class="map-titles"><div class="kicker">Morne Story</div><div class="map-title">Le domaine de Morne</div>'+badge+'</div>'+prompt+
      '<button class="corner" data-action="quit">Échap · Quitter</button><button class="replay" data-action="replay">↺　Revoir le prologue</button>';
  }
  function act(id){
    if(id==="quit")return close();
    if(loading)return;
    if(id==="replay"||id==="visit"&&state==="ready"){
      loading=id==="visit"?"encounter":"prologue";mark=time;sfx.move("door");
    }else if(id==="enter"&&state==="start"){
      state="walking";mark=time;sfx.move("door");controls();
    }else if(id==="level"&&state==="ready"&&job){
      // Niveau 01 en attente de son contenu. On peut seulement se placer sur le pion.
      state="towards";mark=time;sfx.move("pop");controls();
    }else if(id==="visit"&&state==="level"){
      state="return";mark=time;sfx.move("pop");controls();
    }
  }
  panel.onclick=e=>act(e.target.closest("button")?.dataset.action);
  function pick(i){
    if(i===0)act(state==="start"?"enter":job&&state==="ready"?"level":"visit");
    if(i===1&&job)act("visit");
  }
  function select(e){
    if(loading||!["start","ready","level"].includes(state))return;
    const box=viewElement.getBoundingClientRect();
    const x=100*(e.clientX-box.left)/box.width,y=100*(e.clientY-box.top)/box.height;
    if(state==="start"&&x>76&&y>30)act("enter");
    if(state!=="start"&&x>40&&x<59&&y>30&&y<69)act("visit");
    if(state==="ready"&&job&&x>12&&x<26&&y>23&&y<59)act("level");
  }
  const viewElement=app.canvas.parentNode;
  function tap(e){if(!e.target.closest("button"))select(e);}
  viewElement.addEventListener("click",tap);
  controls();
  return {answer:pick,draw(t){
    time=t;
    const u=t-mark,first=state==="walking",travelling=state==="towards"||state==="return";
    const progress=state==="start"?0:first?smooth(.18,2.51,u):1;
    const walk=first?smooth(.42,3.51,u):state==="start"?0:1;
    const trail=job?(back&&!save.revealed?smooth(.78,2.65,t):1):0;
    if(trail===1&&!save.revealed){save.revealed=true;save.save();}
    const step=travelling?smooth(.02,2.02,u):0;
    const pos=state==="level"?1:state==="return"?1-step:step;
    if(pos>0)path2.path.getPointAt(pos,point);else path.path.getPointAt(walk,point);
    point.y=.21;
    if((first&&u>=3.51)||(travelling&&u>=2.02)){
      state=state==="towards"?"level":"ready";
      if(first){save.entered=true;save.save();}
      hop=t;sfx.move("pop");controls();
      if(state==="level"){
        const elem=document.createElement("div");elem.className="pin";elem.style.cssText="left:50%;top:68%";
        elem.innerHTML='<button data-pick data-action="visit">Retour à Christophe</button>';panel.append(elem);
      }
    }
    const bounce=sin(PI*clamp((t-hop)/.61));
    if(back&&!flagSound&&t>.21){sfx.move("pop");flagSound=true;}
    const walking=first?smooth(0,.06,walk)*smooth(1,.93,walk):travelling?sin(PI*step):0;
    hero.pose(t,point,bounce,walking);
    const f=clamp((t-hop)/1.03);
    burst.visible=f>0&&f<1;
    if(burst.visible){
      burst.position.copy(point);splash.material.opacity=1.2*(1-f)**2;
      dust.forEach((m,i)=>{
        const a=TAU*i/22,r=.38+(1-(1-f)**2)*(.64+.4*sin(i*47));
        m.position.set(r*sin(a),.13+f*(5+2.8*sin(i*16))-f*f*4.9,r*cos(a));
        m.rotation.set(a,9*f,a+f*5);m.scale.set(1-f,2.28*(1-f),1-f);
      });
    }
    shade.position.set(point.x,.214,point.z);
    shade.scale.x=.45-.23*bounce;
    buddy.pose(t,0,0,.3+.19*sin(t*1.39));
    buddy.root.visible=state!=="start"&&progress>.81;
    buddy.root.scale.setScalar(.82*smooth(.81,1,progress));
    path.update(t,progress);path2.update(t,trail);
    for(let i=0;i<3;i++){
      const f=i===0?1:i===1?smooth(.87,1,progress):smooth(.86,1,trail);
      const n=nodes[i];n.root.visible=f>0;n.root.scale.setScalar(f);
      n.ring.scale.setScalar(.96+.12*sin(3*t+i));
    }
    flag1.visible=progress>=1;flag2.visible=trail>=1;
    land.update(t,state==="start"?0:first?smooth(0,.82,u):1);sfx.update(t,0);
    const dolly=loading?smooth(0,.71,u):0;
    cam.zoom=1+.39*dolly+.044*bell(t,.01,.52);cam.updateProjectionMatrix();
    cam.position.set(0,16,20+dolly);cam.lookAt(0,0,dolly);view.map(stage,cam);
    app.fade(Math.max(1-smooth(0,.55,t),dolly));
    if(loading&&u>.74)next(loading);
  },dispose(){
    viewElement.removeEventListener("click",tap);hero.dispose();land.dispose();
  }};
}
