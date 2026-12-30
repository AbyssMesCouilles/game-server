import {Vector3} from "three";
import {attitudeFor,attitudeState,playAttitude} from "./lobbyAttitudes.js";
import {POSES as V3_POSES} from "./vague3/poses.js";

export const LOBBY_IDLES=[
  {id:"s1_peace",name:"Double V",season:1,pass:true},
  {id:"s1_papatte",name:"Petite patte",season:1,pass:true},
  {id:"s1_casque",name:"À mon rythme",season:1,pass:true},
  {id:"s1_reverence",name:"Révérence",season:1,pass:true},
  {id:"s1_nuit",name:"Cinq minutes de plus",season:1,pass:true},
  {id:"s1_nage",name:"En apesanteur",season:1,pass:true},
  {id:"s1_clin",name:"Œil pour œil",season:1,pass:true},
  {id:"s1_salute",name:"Salut du pilote",season:1,pass:true},
  {id:"s1_breeze",name:"Dans la brise",season:1,shop:true},
  {id:"s1_daydream",name:"Tête dans les nuages",season:1,shop:true},
  {id:"s1_crown",name:"Altesse",season:1,pass:true},
  {id:"s1_coeur",name:"Avec le cœur",season:1,wave:1,shop:true},
  {id:"s1_commandant",name:"Commandant de bord",season:1,wave:1,shop:true},
  {id:"s1_decroche",name:"Décrocher la lune",season:1,wave:1,quest:true},
  {id:"s1_cadrage",name:"Cadrage parfait",season:1,wave:1,shop:true},
  {id:"s1_heros",name:"Héros du ciel",season:1,wave:1,quest:true},
  {id:"s1_chut",name:"Surprise en cuisine",season:1,wave:1,shop:true},
  {id:"s1_funambule",name:"Sur le fil",season:1,wave:1,shop:true},
  {id:"s1_etire",name:"Grand réveil",season:1,wave:1,quest:true},
  {id:"s1_trone",name:"Mon trône",season:1,wave:1,shop:true},
  {id:"s1_escale",name:"En escale",season:1,wave:1,quest:true},
  {id:"s1_parasol",name:"Sous l’ombrelle",season:1,wave:1,shop:true},
  {id:"s1_selfie",name:"Souriez !",season:1,wave:1,shop:true},
  {id:"s1_tabouret",name:"Pause goûter",season:1,wave:1,shop:true},
  {id:"s1_podium",name:"Dernier regard",season:1,wave:1,shop:true},
  {id:"s1_ring",name:"Premier round",season:1,wave:1,quest:true},
  {id:"s1_gourmandise",name:"Trop sucré",season:1,wave:1,shop:true},
  {id:"s1_lecture",name:"Encore un chapitre",season:1,wave:1,quest:true},
  {id:"s1_lampadaire",name:"Rendez-vous à minuit",season:1,wave:1,shop:true},
  {id:"s1_balle",name:"Balle au pied",season:1,wave:1,quest:true},
  {id:"s1_zen",name:"Équilibre parfait",season:1,wave:1,quest:true},
  ...V3_POSES,
];
const known=new Set(LOBBY_IDLES.map(p=>p.id));
export const idleId=id=>known.has(id)?id:"none";

// Les coordonnées des paumes suivent la tête, donc le V et le doigt sous
// l’œil restent en place pendant la respiration et les regards de côté.
const peaceHands={
  R:{at:"head",p:[-.216,.059,.188],f:[-.24,1,.06],n:[.07,0,1],k:1,curl:"vee"},
  L:{at:"head",p:[.216,.059,.188],f:[.24,1,.06],n:[-.07,0,1],k:1,curl:"vee"}
};
const winkHands={
  R:{at:"head",p:[-.05,-.039,.172],f:[.24,1,-.18],n:[.13,.02,-1],k:1,curl:"point"},
  L:{p:[.184,1.15,.088],f:[-.33,-.79,.39],n:[-1,.05,.04],k:1,curl:"hold"}
};
// Mains posées : p part de la tête, du haut du buste (« chest ») ou du sol ; f = direction des doigts, n = côté de la
// paume. Le garde-fou (guard.js) les ramène ensuite à la surface de chaque tenue, mince ou large.
const hipL={p:[.205,1.12,.075],f:[-.3,-.72,.5],n:[-1,.02,-.1],k:1,curl:"loose"}, hipR={p:[-.205,1.12,.075],f:[.3,-.72,.5],n:[1,.02,-.1],k:1,curl:"loose"};
const casqueHands={ L:hipL, R:{at:"head",p:[-.165,.07,-.015],f:[.1,.96,-.25],n:[1,0,-.08],k:1,curl:"cup"} };
const bowHands={ R:{at:"chest",p:[.045,-.03,.165],f:[.93,.3,-.12],n:[0,.05,-1],k:1,curl:"flat"} };
const nuitHands={ R:{at:"head",p:[-.02,.012,.15],f:[.86,.5,-.02],n:[.1,-.04,-1],k:1,curl:"flat"} };
const nuitFingers={L:"fist"};
const saluteHands={ R:{at:"head",p:[-.152,.128,.095],f:[.66,.72,.02],n:[.28,-.5,-.75],k:1,curl:"flat"} };
const dreamHands={
  R:{at:"head",p:[-.055,-.055,.125],f:[.42,.86,-.12],n:[.38,.3,-.85],k:1,curl:"fist"},
  L:{at:"chest",p:[.0,-.2,.265],f:[-.95,.12,.28],n:[0,.1,-1],k:1,curl:"loose"}
};
const crownHands={ R:hipR };
const hipHands={ L:hipL };
// Deuxième vague : mains posées des nouvelles poses.
const heartHands={
  R:{at:"chest",p:[-.034,.012,.245],f:[.5,.8,.12],n:[.45,-.1,-.6],k:1,curl:"heart"},
  L:{at:"chest",p:[.034,.012,.245],f:[-.5,.8,.12],n:[-.45,-.1,-.6],k:1,curl:"heart"}
};
const crossHands={
  R:{at:"chest",p:[.145,-.075,.232],f:[1,.22,-.12],n:[.05,-.1,-1],k:1,curl:"rest"},
  L:{at:"chest",p:[-.15,-.125,.228],f:[-1,.12,-.2],n:[-.05,.05,-1],k:1,curl:"rest"}
};
const lookHands={
  R:{at:"head",p:[-.115,.035,.285],f:[.04,1,.05],n:[.05,0,1],k:1,curl:"ell"},
  L:{at:"head",p:[.115,.035,.285],f:[-.04,1,.05],n:[-.05,0,1],k:1,curl:"ell"}
};
const heroHands={L:hipL,R:hipR};
const hushHands={R:{at:"head",p:[-.012,-.052,.185],f:[.12,1,-.04],n:[.95,0,-.35],k:1,curl:"point"},L:hipL};
const wakeHands={R:{at:"head",p:[-.03,-.02,.17],f:[.8,.45,-.1],n:[.1,-.05,-1],k:1,curl:"flat"}};
const newPose=()=>({
  arms:{L:[new Vector3(),new Vector3()],R:[new Vector3(),new Vector3()]},
  feet:{L:[.179,.127,.069],R:[-.169,.127,-.085]},flat:.16,
  spine:[0,0],head:[0,0],lift:0,yaw:0,hip:.48,roll:0,dx:0,props:null,att:attitudeState(),wake:{R:{...wakeHands.R,p:[...wakeHands.R.p],f:[...wakeHands.R.f]}}
});
const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
const gesture=(t,period,start,hold,lead)=>ease(((t%period)-start)/lead)*(1-ease(((t%period)-start-lead-hold)/lead));

// Directions de bras exprimées dans le repère du joueur, pieds verrouillés
// par l'IK existante. La pose est propre à chaque mannequin, sans minuteries.
export function lobbyPose(ch,dt) {
  const p=ch.lobbyPose ||= newPose(), t=(ch.lobbyT=(ch.lobbyT||0)+dt);
  const air=Math.sin(t*1.9),sway=Math.sin(t*.88), glint=Math.sin(t*3.1);
  const l=p.arms.L,r=p.arms.R, f=p.feet;
  let tilt=-.155+.024*air, turn=-.14+.072*sway, pitch=.15+.035*air, yaw=-.25+.092*Math.sin(t*.79);
  let stance=.177,lean=.065;
  l[0].set(.24,-1,-.03);l[1].set(.05,-1,.22+.05*air);
  r[0].set(-.21,-1,-.04);r[1].set(-.08,-1,.28-.051*air);
  const base=ch.lobbyIdle==="none"||!ch.lobbyIdle ? ch.lobbyBase : ch.lobbyIdle;
  p.hands=p.fingers=p.expression=null; p.kick=false;p.props=null;p.lift=p.yaw=p.roll=p.dx=0;p.hip=.48;
  f.R[1]=f.L[1]=.127;
  switch(base){
    case "s1_yumi":
    case "s1_peace":{
      const bounce=.5+.5*Math.sin(t*2.65);
      p.expression="kawaii";p.hands=peaceHands;p.kick=true;
      stance=.124;lean=.056;tilt=-.045+.025*air;turn=-.19+.07*sway;
      pitch=.084+.07*bounce;yaw=-.19+.046*air;
      f.L[1]=.49+.055*bounce;
      l[0].set(.85,-.57,.36);r[0].set(-.85,-.57,.36);
      l[1].set(-.5,.99,.36);r[1].set(.5,.99,.36);
      break;
    }
    case "s1_glutmother":case "s1_glutmother_eclipse":
    case "s1_clin":
      p.expression="glut";p.hands=winkHands;
      pitch=-.032+.025*air;yaw=-.119+.031*sway;turn=-.125;tilt=-.088+.016*air;
      stance=.183;lean=.04;
      r[0].set(-.39,-.85,.5);r[1].set(.24,.95,-.06);
      l[0].set(.95,-.61,.14);l[1].set(-.74,-.65,.29);break;
    case "s1_tapioca":case "s1_papatte":
      p.expression="happy";pitch+=.084*air;yaw+=.19*sway;
      l[0].set(.4,-.8,.34);l[1].set(-.34,.55+.22*glint,.81);
      r[0].set(-.4,-.8,.34);r[1].set(.34,.52-.22*glint,.81);stance=.134;break;
    case "s1_neko":case "s1_casque":
      p.expression="cool";pitch+=.11*Math.sin(6*t);turn+=.14*glint;
      r[0].set(-.92,-.18,.46);r[1].set(.55,.87,-.3);
      p.hands=casqueHands;l[0].set(.95,-.61,.06);l[1].set(-.74,-.65,.29);break;
    case "s1_sakura":case "s1_reverence":{
      const bow=gesture(t,6.4,.35,.62,.86);p.expression=bow>.63?"calm":"happy";
      // Une main sur le cœur, l'autre ouverte sur le côté : elle balaie l'air pendant le salut.
      p.hands=bowHands;r[0].set(-.45,-.8,.4);r[1].set(.8,.3,.5);
      l[0].set(.5+.3*bow,-.82+.3*bow,-.06-.3*bow);l[1].set(.42+.35*bow,-.72+.3*bow,.42-.45*bow);
      tilt-=.45*bow;pitch-=.29*bow;stance=.1;lean=.03;break;
    }
    case "s1_nobi":case "s1_nuit":
      p.expression="calm";yaw+=.13*air;pitch+=.06*sway;
      // Il bâille dans sa main et s'étire de l'autre bras.
      p.hands=nuitHands;p.fingers=nuitFingers;pitch+=.1;tilt-=.05;
      l[0].set(.92,.42+.1*air,.02);l[1].set(-.12,1,-.16+.06*sway);
      r[0].set(-.4,-.75,.5);r[1].set(.5,.8,.2);stance=.126;break;
    case "s1_perline":case "s1_nage":
      p.expression="joy";turn+=.27*sway;pitch+=.092*glint;
      l[0].set(.96,.24+.22*air,.18);l[1].set(.63,.58+.34*sway,.28);
      r[0].set(-.95,-.31-.21*air,.22);r[1].set(-.93,.16+.21*glint,.39);
      f.R[1]=.21+.047*sway;break;
    case "s1_salute":{
      const k=.74+.26*gesture(t+.8,5.9,.5,2,.32);
      p.hands=saluteHands;r[0].set(-.89,.05+.19*k,.57);r[1].set(.69,.38+.35*k,-.11);
      l[0].set(.3,-.97,-.1);l[1].set(.06,-.97,.2);
      yaw+=.19*sway;pitch+=.08*k;tilt+=.022*air;stance=.148;break;
    }
    case "s1_breeze":{
      const flare=gesture(t+.8,7,1.4,1.46,.85);
      l[0].set(1,-.21+.19*air+.22*flare,.076);l[1].set(.91,.25+.32*flare,.51);
      r[0].set(-1,-.4+.22*flare,-.03);r[1].set(-.91,.14-.13*air,.61);
      pitch+=.14+.14*flare;yaw+=.37*sway;tilt-=.08;turn+=.11*air;stance=.195;break;
    }
    case "s1_daydream":{
      // Menton posé sur la main, l'autre bras croisé sous le coude.
      p.hands=dreamHands;r[0].set(-.3,-.8,.5);r[1].set(.3,.9,.2);
      l[0].set(.4,-.85,.35);l[1].set(-.86,.1,.45);
      yaw+=.27+.16*sway;pitch+=.06+.05*air;tilt+=.068;turn-=.19;stance=.143;break;
    }
    case "s1_crown":{
      const wave=gesture(t,6.4,2.3,1.2,.5);
      p.hands=crownHands;l[0].set(.82,-.55,.2);l[1].set(.1+.25*Math.sin(7.8*t)*wave,.95,.24);
      r[0].set(-.95,-.61,.06);r[1].set(.74,-.65,.29);
      turn+=.22;pitch+=.14;yaw-=.156;lean=.093;break;
    }
    case "s1_alizee":{
      const k=gesture(t,8.8,2.2,1.6,.49);
      p.hands=hipHands;l[0].set(.95,-.61,.06);l[1].set(-.74,-.65,.29);
      r[0].set(-.31-.58*k,-1+1.18*k,.25+.2*k);r[1].set(.22+.42*k,-.65+1.51*k,.6-.74*k);
      yaw-=.24*k;pitch+=.15*k;turn-=.079;break;
    }
    case "s1_sorbet":
      l[0].set(.47,-.82,.3);l[1].set(-.4,.74+.11*air,.52);
      r[0].set(-.47,-.82,.3);r[1].set(.4,.74-.11*air,.52);
      pitch+=.074*glint;yaw+=.2*Math.tanh(4*sway);stance=.136;break;
    case "s1_cirrus":
      l[0].set(.96,-.28+.26*air,.28);l[1].set(.62,.78-.31*air,.44);
      r[0].set(-.48,-.74,.29);r[1].set(.74,.36+.17*air,.17);
      pitch+=.15;turn+=.15;tilt-=.08;yaw-=.13;stance=.144;break;
    case "s1_moka":{
      const k=gesture(t,7.4,1.3,1.65,.51);
      l[0].set(.26,-.87,.44);l[1].set(-.66,.71,.14);
      r[0].set(-.29-.31*k,-1+.81*k,.05+.78*k);
      r[1].set(.11+.33*k,-.83+1.6*k,.37-.59*k+1.8*k*(1-k));
      pitch-=.12*k;turn-=.13;break;
    }
    case "s1_azur":
      p.hands=crownHands;l[0].set(.5,-.75,.4);l[1].set(-.5,.8,.3);
      r[0].set(-.95,-.61,.06);r[1].set(.74,-.65,.29);
      yaw+=.28*Math.tanh(5*sway);pitch+=.035*glint;stance=.204;break;
    case "s1_praline":{
      const k=gesture(t+.5,6.7,.1,1.53,.36);
      p.hands=hipHands;l[0].set(.95,-.61,.06);l[1].set(-.74,-.65,.29);
      r[0].set(-.32-.48*k,-.85+.68*k,.32+.09*k);
      r[1].set(-.18+.34*Math.sin(t*9)*k,-.9+1.82*k,.46-.35*k);
      pitch+=k*.075;yaw+=k*.19;tilt+=.12*k;break;
    }
    case "s1_coeur":{
      // Le cœur bat deux fois, puis se tend vers celui qui regarde.
      const b=t%1.15,beat=Math.max(0,1-Math.abs(b-.12)/.12)+.7*Math.max(0,1-Math.abs(b-.38)/.12);
      p.expression="kawaii";p.hands=heartHands;heartHands.R.p[2]=heartHands.L.p[2]=.245+.022*beat;
      l[0].set(.72,-.6,.35);l[1].set(-.7,.3,.65);r[0].set(-.72,-.6,.35);r[1].set(.7,.3,.65);
      turn=.05*sway;tilt=-.07-.03*beat;pitch=.06;yaw=.1*sway;stance=.13;break;
    }
    case "s1_commandant":{
      const nod=gesture(t,6.2,2.4,.5,.3);
      p.hands=crossHands;l[0].set(.45,-.8,.4);l[1].set(-.9,.15,.4);r[0].set(-.45,-.8,.4);r[1].set(.9,.2,.4);
      tilt=-.12+.018*air;turn=.1+.04*sway;pitch=.02+.15*nod;yaw=-.1+.12*sway;stance=.2;break;
    }
    case "s1_decroche":{
      // Sur la pointe des pieds, le bras tendu vers la lune.
      const k=gesture(t,4.8,.6,1.6,.7);
      p.expression="awe";p.fingers={R:"loose",L:"flat"};
      r[0].set(-.3,.9+.1*k,.32);r[1].set(-.12+.08*sway,1,.24);l[0].set(.78,-.62,-.2);l[1].set(.6,-.6,-.12);
      f.R[1]=.127+.05*k;f.L[1]=.13+.17*k;tilt=-.16-.07*k;pitch=-.3-.08*k;yaw=-.18;turn=-.22;stance=.12;lean=-.07;break;
    }
    case "s1_cadrage":{
      const scan=Math.sin(t*.7);
      p.hands=lookHands;l[0].set(.8,-.3,.6);l[1].set(-.6,.75,.3);r[0].set(-.8,-.3,.6);r[1].set(.6,.75,.3);
      tilt=.05+.02*air;turn=.3*scan;yaw=.25*scan;pitch=-.03+.04*glint;stance=.17;break;
    }
    case "s1_heros":{
      p.expression="proud";p.hands=heroHands;l[0].set(.95,-.61,-.02);l[1].set(-.74,-.65,.29);r[0].set(-.95,-.61,-.02);r[1].set(.74,-.65,.29);
      tilt=-.2+.02*air;turn=.05*sway;pitch=-.08+.03*air;yaw=-.22+.16*sway;stance=.23;lean=.02;break;
    }
    case "s1_chut":{
      const look=Math.sin(t*1.1);
      p.expression="smirk";p.hands=hushHands;r[0].set(-.5,-.75,.45);r[1].set(.45,.85,.3);l[0].set(.95,-.61,.06);l[1].set(-.74,-.65,.29);
      tilt=.1+.02*air;turn=.16*look;pitch=.05;yaw=.3*look;stance=.12;break;
    }
    case "s1_funambule":{
      const w=Math.sin(t*2.3)+.5*Math.sin(t*3.7);
      p.fingers={L:"flat",R:"flat"};l[0].set(1,.05+.15*w,.05);l[1].set(1,.16+.22*w,.12);r[0].set(-1,.05-.15*w,.05);r[1].set(-1,.16-.22*w,.12);
      tilt=-.04;turn=.05*w;pitch=.12;yaw=.05*w;stance=.035;lean=.17;break;
    }
    case "s1_etire":{
      // Un bâillement derrière la main, puis le grand étirement : les bras montent en s’écartant.
      const up=gesture(t+1,6.5,2.4,1.3,1), side=4*up*(1-up);
      p.expression=up>.3?"joy":"calm";
      // Une même cible du bâillement à l’étirement. Un arc éloigne le poignet
      // du front sans changer brutalement de solveur en plein mouvement.
      p.hands=p.wake;const h=p.wake.R;
      h.p[0]=-.03-.44*up-.26*side;h.p[1]=-.02+.405*up;h.p[2]=.17-.08*up+.14*side;
      h.f[0]=.8-up;h.f[1]=.45+.55*up;
      r[0].set(-.5-.05*up-.3*side,-.62+1.5*up,.45-.4*up);r[1].set(.5-.3*up,.8+.2*up,.35-.35*up);l[0].set(.35+.2*up+.45*side,-.95+1.85*up,.1);l[1].set(.1-.3*up+.8*side,-.9+1.9*up,.3-.3*up);
      f.L[1]=.127+.04*up;f.R[1]=.127+.04*up;tilt=-.02-.2*up;pitch=.12-.36*up;yaw=.12*sway;turn=.04*sway;stance=.15;break;
    }
    case "louis_pull":
      l[0].set(.42,-.84,.35);l[1].set(-.15,.82,.58);
      r[0].set(-.32,-.96,.08);r[1].set(.48,-.78,.32);break;
    case "s1_trone":case "s1_escale":case "s1_parasol":case "s1_selfie":
    case "s1_tabouret":case "s1_podium":case "s1_ring":case "s1_gourmandise":
    case "s1_lecture":case "s1_lampadaire":case "s1_balle":case "s1_zen":
    default:
      // Toutes les autres tenues, et les poses ci-dessus : voir lobbyAttitudes.js.
      if(ch.attBase!==base||ch.attSkin!==ch.skin){ch.attBase=base;ch.attSkin=ch.skin;ch.att=attitudeFor(base||"default",String(ch.skin||base).split("~")[0]);}
      playAttitude(p,ch.att,t);
      l[0].normalize();l[1].normalize();r[0].normalize();r[1].normalize();return p;
  }
  l[0].normalize();l[1].normalize();r[0].normalize();r[1].normalize();
  f.L[0]=stance;f.R[0]=-stance;f.L[2]=lean;f.R[2]=-lean;
  if(p.kick){f.L[2]=-.421;f.L[0]=.224;f.R[0]=-.08;}
  // Robe jusqu'au sol : les deux pieds restent dessous, posés.
  if(ch.robe){p.kick=false;f.L[0]=.12;f.R[0]=-.12;f.L[1]=f.R[1]=.127;f.L[2]=.05;f.R[2]=-.05;}
  p.spine[0]=tilt;p.spine[1]=turn;p.head[0]=pitch;p.head[1]=yaw;
  return p;
}
