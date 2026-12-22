import * as T from "three";
import {v,halo,release,smooth,bell,clamp,mix,sin,cos,PI} from "./craft.js";
import {manor} from "./manor.js";
import {actor,eyelids} from "./actor.js";
import {lulu} from "./lulu.js";
import {lens} from "./lens.js";
import {sound,choices,lines} from "./sound.js";
import {screen} from "./screen.js";

function flight(keys){
  const path=new T.CatmullRomCurve3(keys.map(([,x,y,z])=>v(x,y,z)),false,"catmullrom",.41);
  return t=>{
    const last=keys.length-1;
    if(t<=keys[0][0])return path.points[0].clone();
    for(let i=0;i<last;i++){
      const a=keys[i][0],b=keys[i+1][0];
      if(t<=b){
        // Tangentes des intervalles courts limitées pour éviter une secousse en fin de ruée.
        const f=mix((t-a)/(b-a),smooth(a,b,t),b-a<.65?.82:.31);
        return path.getPoint((i+f)/last);
      }
    }
    return path.points[last].clone();
  };
}
const entrance=flight([[18.1,2.62,.56,-1.65],[18.94,1.54,2.22,-.36],[19.68,.85,1.43,.44],
  [20.46,.82,1.73,.78],[20.79,.138,1.69,.86],[21.57,.41,1.84,1.01],[22.39,.94,1.48,1.21],
  [23.35,1.11,1.8,.43],[24.16,.72,1.66,.76]]);
const leave=flight([[0,.72,1.66,.76],[.5,1.24,2.05,-.39],[1.34,-.79,2.74,-2.84],
  [2.37,.3,1.82,-5.72],[2.96,.47,2.5,-7.12],[3.38,-.13,2.41,-8.32],[3.91,0,2.68,-10.58],
  [4.56,.39,2.2,-14.6],[5.32,-.41,3.17,-19],[5.83,0,2.7,-22.56]]);
export function play({skin,audio,signal,finish}){
  let app,stage,view,world,hero,ghost,sfx,frame,light,dead=false;
  let t=0,mode="opening",mark=0,step=0,id="",duration=0,selected="",last=0;
  const eye=v(),focus=v(),lastPosition=v(),from=v(),home=v(.72,1.66,.76);
  const elapsed=()=>t-mark;
  function close(){
    if(dead)return;dead=true;cancelAnimationFrame(frame);
    window.removeEventListener("resize",resize); signal.removeEventListener("abort",close);
    sfx?.dispose();hero?.dispose();world?.dispose();if(stage)release(stage);light?.dispose();view?.dispose();app?.dispose();finish();
  }
  function resize(){view?.resize();}
  function set(next){mode=next;mark=t;from.copy(lastPosition);}
  function speak(key){
    set("speaking");id=key;app.say(lines[id]);duration=sfx.say(id)??Math.max(2.6,lines[id].length*.065);
  }
  function answer(index){
    if(mode!=="waiting"||!choices[step]?.[index])return;
    [selected,id]=choices[step][index];app.options(null);app.say(selected,true);set("answer");
    duration=step===2?1.59:Math.max(1.22,selected.length*.055);
  }
  function cue(){
    if(mode==="opening"&&t>=20.24)speak("hello");
    else if(mode==="answer"&&elapsed()>duration)speak(id);
    else if(mode==="speaking"&&elapsed()>duration+.31){
      app.say("");
      if(id==="bye")speak("follow");
      else if(id==="follow"){set("leaving");sfx.move();}
      else{if(id!=="hello")step++;set("waiting");app.options(step);}
    }
  }
  function position(u){
    const a=t*2.9;
    const drift=home.clone().add(v(.067*cos(a*.5),.071*sin(a),.064*sin(2*t)));
    if(mode==="leaving")return from.clone().lerp(leave(u),smooth(0,.42,u));
    if(t<24.16&&(mode==="opening"||id==="hello"))return entrance(t);
    if(mode==="answer")drift.add(v(.14*sin(u*4),-.1*bell(u,.35,.21),-.12*sin(2*u)));
    if(mode==="speaking"){
      const f=clamp(u/duration), rush=bell(u,.62,.274);
      if(id==="teeth"||id==="door"||id==="bye"){
        drift.add(v(-.66*rush,.185*sin(6*u)-.09*rush,.105*rush));
      }else if(id==="here"||id==="clock"){
        drift.add(v(.53*sin(f*PI*2),.58*sin(f*PI),-1.12*sin(f*PI)));
      }else if(id==="who"||id==="head"){
        drift.add(v(.27*sin(6*f),.295*cos(8*f),.36*sin(PI*f)));
      }else if(id==="follow")drift.add(v(.29*sin(f*PI),.35*f,-.6*f));
    }
    return from.clone().lerp(drift,smooth(0,.32,u));
  }
  const fired=new Set();
  function once(key,at,kind){if(at&&!fired.has(key)){fired.add(key);sfx.move(kind);}}
  function draw(dt){
    cue();
    const u=elapsed(),exit=mode==="leaving",talking=mode==="speaking",asking=mode==="answer";
    const pos=position(u);lastPosition.copy(pos);
    const rush=talking&&["teeth","door","bye"].includes(id)?bell(u,.62,.24):0;
    const shock=bell(t,20.89,.26)+rush, speech=asking?(.4+.22*sin(23*u))*smooth(0,.12,u)*smooth(duration,duration-.24,u):0;
    const open=exit?smooth(1.68,2.96,u)*smooth(5.78,5.21,u):0;
    once("enter",t>18.18);once("greeting",t>20.45);once(id+"rush",rush>.19);
    once("door",exit&&u>=1.68,"door");once("slam",exit&&u>=5.72,"slam");
    hero.update(t,dt,pos,shock,speech);
    const cam=view.camera,head=hero.head;
    let fov=37,roll=0,focusDist,aperture=4,eyes=1,blur=0,exposure=.96;
    let fade=1-smooth(0,1.04,t);
    const grim=id==="bye"&&talking,closeup=talking&&id!=="hello"&&id!=="follow";
    hero.root.visible=true;
    if(t<7.15){
      const k=t/7.15;
      eye.set(13-18*k,8.1-5.4*k,54-24*k);focus.set(0,7.1+2.4*k,-10);
      fov=36.5-3.5*k;roll=.018*sin(t*.63);aperture=1.54;exposure=.87;
      fade=Math.max(fade,smooth(6.86,7.15,t));
    }else if(t<8.81){
      const k=t-7.15;
      eye.copy(head).add(v(-.37+.13*k,.82-.11*k,.23));focus.copy(head);
      fov=28;roll=-.47+k*.117;aperture=9;fade=1-smooth(7.15,7.54,t);
    }else if(t<10.62){
      hero.root.visible=false;
      eye.copy(head).add(v(.02,.09,0));focus.set(1.2*cos(t*3),10,-9.79);
      fov=72;roll=-.27+.22*sin(t*2.45);eyes=eyelids(t);blur=11*(1-eyes)+2.4*bell(t,9.7,.3);
    }else if(t<12.59){
      const f=smooth(10.62,12.59,t);
      eye.copy(head).add(v(-.47-.72*f,.46+.37*f,.43+.6*f));focus.copy(head).add(v(.04,-.045,.05));
      fov=33;roll=-.12+.1*f;aperture=8.5;
    }else if(t<15.44){
      const f=(t-12.59)/2.85;
      eye.set(-2.45+.97*f,.53+.47*f,2.37-.74*f);focus.copy(head).multiplyScalar(.76).addScaledVector(hero.hips,.24);
      fov=35;roll=.043*sin(t*2);
    }else if(t<18.48){
      const f=smooth(15.44,18.48,t);
      eye.set(1.11-f*1.21,.28+f*.86,3.14-f*.17);
      focus.lerpVectors(hero.hips,head,.52+f*.14);fov=35-7*f;
    }else if(t<20.58){
      eye.set(-1.67+.42*(t-18.48),1.73,3.27);focus.lerpVectors(head,pos,.59);fov=36;
    }else if(t<21.96){
      hero.root.visible=false;
      eye.copy(head).add(v(-.06,0,-.085));focus.copy(pos).add(v(0,.071,0));
      fov=64+shock*9;roll=.091*shock;aperture=4;focusDist=eye.distanceTo(focus)-.272;
    }else if(exit){
      if(u<1.1){
        eye.set(-1.15,1.64,3.52);focus.lerpVectors(head,pos,.62);fov=43;
      }else{
        const k=smooth(1.1,5.46,u);
        hero.root.visible=false;
        eye.set(1.03*cos(u*1.6)*(1-k),1.37+.97*k,1.43-7.41*k);
        focus.set(pos.x*.66,mix(pos.y+.27,2.64,k),-3.89-5.8*smooth(1.18,3.94,u));fov=45-9*k;aperture=1.6;
        roll=.042*sin(u*3)*(1-k)+bell(u,5.73,.11)*.023;
      }
      fade=smooth(6.09,7.28,u);
    }else if(asking){
      eye.copy(head).add(v(1.21-.14*u,.086,.89));focus.copy(head).add(v(0,-.061,0));fov=28;aperture=10;
    }else if(closeup){
      const k=clamp(u/duration);
      eye.set(-.19-.55*k,1.72+.16*sin(t*1.6),2.29+.23*k);focus.lerpVectors(head,pos,.84).add(v(0,.04,0));
      fov=38-.9*k+3*rush;roll=grim?-.054:.014*sin(t*2);aperture=8;focusDist=eye.distanceTo(pos)-.26;
    }else {
      const wait=mode==="waiting";
      eye.set(-.31+.175*sin(t*.58),1.69+.058*cos(t*.66),wait?3.75:3.26);
      focus.lerpVectors(head,pos,.54);focus.y-=wait?.068:.016;
      if(wait)focus.x+=.49;
      fov=wait?34:31;aperture=5.3;
    }
    const kick=bell(t,3.84,.26)*.037+shock*.014;
    eye.y+=kick*sin(56*t);eye.x+=kick*cos(43*t);
    cam.position.copy(eye);cam.lookAt(focus);cam.rotateZ(roll);cam.fov=fov;cam.updateProjectionMatrix();
    const target=head.clone().lerp(eye,t<21.96||closeup?.8:.27);
    if(exit)target.lerp(v(0,2.1,-28),smooth(.4,1.07,u));
    ghost.animate(t,pos,target,eye,dt,sfx.level(),grim?"fed":id==="teeth"||id==="door"?"sly":"play",shock,
      smooth(18.15,18.98,t)*(exit?1-smooth(5.18,5.88,u):1));
    world.update(t,eye,open);sfx.update(t,pos.x);
    view.render(stage,t,{focus:focusDist??eye.distanceTo(focus),aperture,eyes,blur,exposure,flash:bell(t,3.37,.081)});
    app.fade(fade);
    if(exit&&u>7.42)close();
  }
  function tick(now){
    if(dead)return;
    try{
      const dt=last?Math.min(.18,(now-last)/1000):0;last=now;t+=dt;
      draw(dt);
      if(!dead)frame=requestAnimationFrame(tick);
    }catch(err){console.error("Morne Story",err);close();}
  }
  if(signal.aborted)return finish();
  signal.addEventListener("abort",close,{once:true});
  try{
    app=screen(answer,close);view=lens(app.canvas);
    window.addEventListener("resize",resize);
    stage=new T.Scene();light=halo();
    sfx=sound(audio,signal);
    world=manor(stage,light);hero=actor(stage,skin);ghost=lulu(stage,light);
    frame=requestAnimationFrame(tick);
  }catch(error){console.error("Morne Story",error);close();}
}
