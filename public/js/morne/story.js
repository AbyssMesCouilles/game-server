import {Scene} from "three";
import {halo,release} from "./craft.js";
import {lens} from "./lens.js";
import {sound} from "./sound.js";
import {screen} from "./screen.js";
import {prologue} from "./director.js";
import {atlas} from "./atlas.js";
import {encounter} from "./encounter.js";
import {classes,style} from "./ui.js";

// L'avancement est propre au joueur sur ce poste. Aucun état de combat n'est modifié.
function progress(player){
  const key="proto.morne.v1."+player;
  let data;
  try{data=JSON.parse(localStorage.getItem(key));}catch{}
  const job=classes.find(c=>c.id===data?.job)?.id;
  return {
    visited:!!data?.visited,entered:!!data?.entered,revealed:!!data?.revealed,job,
    save(){
      try{localStorage.setItem(key,JSON.stringify(this));}catch{}
    }
  };
}

export function play({skin,player,audio,signal,finish}){
  const save=progress(player),scenes={prologue,map:atlas,encounter};
  let frame,app,view,light,stage,sfx,controller,part,dead=false;
  let t=0,last=0,pending=save.visited?"map":"prologue",previous;
  function clear(){
    controller?.abort();part?.dispose();sfx?.dispose();
    if(stage)release(stage);
    part=stage=sfx=null;
  }
  function close(){
    if(dead)return;
    dead=true;cancelAnimationFrame(frame);
    window.removeEventListener("resize",resize);signal.removeEventListener("abort",close);
    clear();light?.dispose();view?.dispose();app?.dispose();finish();
  }
  function resize(){view?.resize();}
  function begin(name){
    clear();t=last=0;
    app.options(null);app.say("");app.fade(1);
    app.panel.replaceChildren();app.panel.onclick=null;
    if(name==="map"&&!save.visited){save.visited=true;save.save();}
    controller=new AbortController();stage=new Scene();
    sfx=sound(audio,controller.signal,name);
    part=scenes[name]({stage,skin,app,view,light,sfx,save,previous,close,next:id=>{pending=id;}});
    previous=name;
  }
  function tick(now){
    if(dead)return;
    try{
      if(pending){const id=pending;pending=null;begin(id);}
      const dt=last?Math.min(.18,(now-last)/1000):0;
      last=now;t+=dt;
      part.draw(t,dt);
      if(!dead)frame=requestAnimationFrame(tick);
    }catch(err){console.error("Morne Story",err);close();}
  }
  if(signal.aborted)return finish();
  signal.addEventListener("abort",close,{once:true});
  try{
    app=screen(index=>part?.answer?.(index),close);
    const css=document.createElement("style");css.textContent=style;
    app.panel.parentNode.append(css);
    view=lens(app.canvas);light=halo();
    window.addEventListener("resize",resize);
    frame=requestAnimationFrame(tick);
  }catch(err){console.error("Morne Story",err);close();}
}
