import {v,sin,smooth,bell,PI,TAU} from "./craft.js";
import {knight,pendant} from "./knight.js";
import {chapel,astral} from "./chapel.js";
import {actor} from "./actor.js";
import {chapterLines} from "./sound.js";
import {classes,icon} from "./ui.js";

export function encounter({stage,skin,app,view,light,sfx,save,next}){
  const room=chapel(stage,light),stars=astral(stage,light),hero=actor(stage,skin);
  const friend=knight(stage),amulet=pendant(stage,light),panel=app.panel;
  friend.root.position.set(.936,.026,.079);friend.root.rotation.y=-.58;
  friend.root.traverse(m=>{if(m.isMesh)m.castShadow=true;});
  const cam=view.camera,eye=v(),focus=v(),point=amulet.root.position;
  const pauses={knight:3.8,wound:5,gift:4.65,pulse:3,vow:3.37,guard:3,mage:3.6,medic:2.8,arnold:3.7};
  let t=0,mark=0,duration=0,phase="load",job=null,dream=false;
  const playerLook=v(.86,1.28,.32);
  function move(to){
    phase=to;mark=t;
    panel.replaceChildren();app.say("");
    if(phase==="choose"){
      panel.innerHTML='<div class="vocation"><div class="kicker">Le pacte de l’amulette</div><div class="choose-title">Choisis ta voie</div><div class="cards">'+
        classes.map((c,i)=>'<button class="role" data-pick="'+i+'" style="--tone:'+c.color+';--mist:'+c.color+'45;--delay:'+i*.1+'s">'+
          icon(c)+'<strong>'+c.name+'</strong><small>'+c.motto+'</small><em>'+(i+1)+'　CHOISIR</em></button>').join("")+'</div></div>';
    }else if(chapterLines[phase]){
      app.say(chapterLines[phase]);
      panel.innerHTML='<div class="speaker kicker">'+(dream?"L’amulette":"Chevalier Christophe")+'</div>';
      duration=sfx.say(phase)??pauses[phase];
    }
  }
  function select(i){
    if(phase!=="choose"||!classes[i])return;
    job=classes[i];sfx.move("gem");move(job.id);
  }
  panel.onclick=e=>{
    const b=e.target.closest("[data-pick]");
    if(b)select(Number(b.dataset.pick));
  };
  function advance(u){
    if(phase==="load"&&u>1.31)move("reveal");
    else if(phase==="reveal"&&u>1.76)move("knight");
    else if(phase==="knight"&&u>duration+.24)move("wound");
    else if(phase==="wound"&&u>duration+.34)move("gift");
    else if(phase==="gift"&&u>duration+.19){sfx.move("gem");move("bond");}
    else if(phase==="bond"&&u>2.58){
      dream=true;room.room.visible=hero.root.visible=friend.root.visible=false;
      stage.fog=null;stars.root.visible=true;move("pulse");
    }else if(phase==="pulse"&&u>duration+.55)move("vow");
    else if(phase==="vow"&&u>duration+.26)move("choose");
    else if(job&&phase===job.id&&u>duration+.33)move("arnold");
    else if(phase==="arnold"&&u>duration+.38){
      save.job=job.id;save.save();move("return");sfx.move("node");
    }else if(phase==="return"&&u>1.43)next("map");
  }
  panel.innerHTML='<div class="waiting"><div class="spinner"></div><div class="kicker">La galerie des veilleurs</div>Chevalier Christophe</div>';
  return {answer:select,draw(time,dt){
    t=time;advance(t-mark);
    const u=t-mark,talk=sfx.level();
    let fov=35,aperture=5,flash=0,fade=0;
    sfx.update(t,dream?0:.51);
    if(!dream){
      const pain=phase==="wound"?bell(u,1.8,.71):phase==="reveal"?.67:.12;
      const gift=phase==="gift",bond=phase==="bond";
      const give=gift?smooth(.19,2.02,u):bond?1-smooth(.23,1.76,u):0;
      const reach=gift?smooth(1.09,2.86,u):bond?1:0;
      friend.pose(t,talk,give,pain);
      const hand=friend.hand;
      playerLook.set(.86,1.26,.3).lerp(hand,reach);
      if(bond)playerLook.lerp(v(-.27,1.71,1.22),smooth(.18,1.8,u));
      hero.update(25+t,dt,playerLook,.14*reach,0,-1,reach);
      point.copy(hand).lerp(hero.palmPoint,bond?1:gift?smooth(1.92,3.42,u):0);
      point.y+=.01*sin(5*t)+.091*sin(PI*(gift?smooth(1.92,3.42,u):0));
      if(bond)point.lerp(v(-.145,1.52,.936),smooth(.05,1.68,u));
      amulet.root.rotation.set(.068*sin(3*t),.27*sin(t)+.29*(1-reach),sin(3*t)*.085);
      amulet.animate(t,0,bond?smooth(0,1.9,u):0);
      if(phase==="load"||phase==="reveal"){
        const f=phase==="load"?0:smooth(0,1.76,u);
        eye.set(-1.31+.42*f,.69+.44*f,4.83-1.13*f);
        focus.set(.24,1.01,.14);fade=phase==="load"?0:1-smooth(0,.53,u);
      }else if(phase==="knight"||phase==="wound"){
        const k=phase==="wound"?smooth(0,duration,u):0;
        eye.set(-.06+.38*k,1.46-.54*k,2.09+.74*k);
        focus.set(.79,1.22-.26*k,.264);fov=33+5*k;aperture=7;
      }else if(gift){
        const f=smooth(.29,2.77,u);
        eye.set(.38-.61*f,1.49+.043*f,2.79-1.04*f);
        focus.set(.61,1.16,.41).lerp(point,.98*f);fov=32-3*f;
      }else{
        const f=smooth(0,2.48,u);
        eye.set(.463-.51*f,1.42+.161*f,2.65-1.28*f);
        focus.copy(hero.head).lerp(point,.57+.43*f);fov=37;
        flash=2.5*smooth(1.92,2.58,u);
      }
      room.update(t);
    }else{
      const choose=phase==="choose",out=phase==="return";
      const grow=job&&phase===job.id?1-smooth(0,.97,u):0;
      const k=out?smooth(0,1.3,u):0;
      const intro=phase==="pulse"?1-smooth(0,1.65,u):0;
      flash=2.45*intro+.43*grow;
      eye.set(.083*sin(t*.76),.043*sin(t*1.1),3.62-1.93*intro+.09*sin(t*.62)-2.31*k);
      focus.set(0,0,0);fov=34;aperture=1.73;
      amulet.root.visible=!choose;
      point.set(0,.067+.052*sin(2.36*t),0);
      amulet.root.scale.setScalar(3.36+.12*sin(3*t)+talk*.41+1.3*grow);
      amulet.root.rotation.set(.091*sin(3*t),.27*sin(1.7*t)+TAU*grow,.073*sin(t));
      amulet.animate(t,talk,1,job?.color);
      stars.update(t,talk,job?.color);
      if(out)fade=smooth(.35,1.31,u);
    }
    cam.position.copy(eye);cam.lookAt(focus);cam.fov=fov;cam.updateProjectionMatrix();
    view.render(stage,t,{focus:eye.distanceTo(focus),aperture,flash});
    app.fade(fade);
  },dispose(){hero.dispose();room.dispose();}};
}
