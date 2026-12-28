import {Vector3} from "three";

export const LOBBY_IDLES=[
  {id:"s1_salute",name:"Salut du pilote",season:1,pass:true},
  {id:"s1_breeze",name:"Dans la brise",season:1,shop:true},
  {id:"s1_daydream",name:"Tête dans les nuages",season:1,shop:true},
  {id:"s1_crown",name:"Altesse",season:1,pass:true},
];
const known=new Set(LOBBY_IDLES.map(p=>p.id));
export const idleId=id=>known.has(id)?id:"none";

const newPose=()=>({
  arms:{L:[new Vector3(),new Vector3()],R:[new Vector3(),new Vector3()]},
  feet:{L:[.179,.127,.069],R:[-.169,.127,-.085]},flat:.16,
  spine:[0,0],head:[0,0]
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
  const key=ch.lobbyIdle==="none"||!ch.lobbyIdle ? ch.lobbyBase : ch.lobbyIdle;
  switch(key){
    case "s1_salute":{
      const k=.74+.26*gesture(t+.8,5.9,.5,2,.32);
      r[0].set(-.89,.05+.19*k,.57);r[1].set(.69,.38+.35*k,-.11);
      l[0].set(.52,-.97,-.23);l[1].set(-.56,-.51,.43);
      yaw+=.19*sway;pitch+=.08*k;tilt+=.022*air;stance=.148;break;
    }
    case "s1_breeze":{
      const flare=gesture(t+.8,7,1.4,1.46,.85);
      l[0].set(1,-.21+.19*air+.22*flare,.076);l[1].set(.91,.25+.32*flare,.51);
      r[0].set(-1,-.4+.22*flare,-.03);r[1].set(-.91,.14-.13*air,.61);
      pitch+=.14+.14*flare;yaw+=.37*sway;tilt-=.08;turn+=.11*air;stance=.195;break;
    }
    case "s1_daydream":{
      r[0].set(.22,-.84,.77);r[1].set(.35,.79,-.12+.08*sway);
      l[0].set(.21,-.91,.42);l[1].set(-.86,.35,.34);
      yaw+=.27+.16*sway;pitch+=.092+.11*air;tilt+=.068;turn-=.19;stance=.143;break;
    }
    case "s1_crown":{
      const wave=gesture(t,6.4,2.3,1.2,.5);
      l[0].set(.78,-.61,.16);l[1].set(-.33+.25*Math.sin(7.8*t)*wave,.95,.19);
      r[0].set(-.38,-.87,-.09);r[1].set(.67,-.53,.41);
      turn+=.22;pitch+=.14;yaw-=.156;lean=.093;break;
    }
    case "s1_alizee":{
      const k=gesture(t,8.8,2.2,1.6,.49);
      l[0].set(.54,-.92,-.3);l[1].set(-.69,-.56,.45);
      r[0].set(-.31-.58*k,-1+1.18*k,.25+.2*k);r[1].set(.22+.42*k,-.65+1.51*k,.6-.74*k);
      yaw-=.24*k;pitch+=.15*k;turn-=.079;break;
    }
    case "s1_sorbet":
      l[0].set(.47,-.82,.3);l[1].set(-.55,.74+.11*air,.52);
      r[0].set(-.47,-.82,.3);r[1].set(.55,.74-.11*air,.52);
      pitch+=.074*glint;yaw+=.2*Math.tanh(4*sway);stance=.136;break;
    case "s1_cirrus":
      l[0].set(.96,-.28+.26*air,.28);l[1].set(.62,.78-.31*air,.44);
      r[0].set(-.48,-.74,.29);r[1].set(.74,.36+.17*air,.17);
      pitch+=.15;turn+=.15;tilt-=.08;yaw-=.13;stance=.144;break;
    case "s1_moka":{
      const k=gesture(t,7.4,1.3,1.65,.51);
      l[0].set(.26,-.87,.44);l[1].set(-.66,.71,.14);
      r[0].set(-.29-.31*k,-1+.81*k,.05+.78*k);
      r[1].set(.11+.33*k,-.83+1.6*k,.37-.59*k);
      pitch-=.12*k;turn-=.13;break;
    }
    case "s1_azur":
      l[0].set(.34,-.77,.39);l[1].set(-.76,.65,.19);
      r[0].set(-.27,-.63,.52);r[1].set(.83,.32,.08);
      yaw+=.28*Math.tanh(5*sway);pitch+=.035*glint;stance=.204;break;
    case "s1_praline":{
      const k=gesture(t+.5,6.7,.1,1.53,.36);
      l[0].set(.54,-.92,-.3);l[1].set(-.69,-.56,.45);
      r[0].set(-.32-.48*k,-.85+.68*k,.32+.09*k);
      r[1].set(-.18+.34*Math.sin(t*9)*k,-.9+1.82*k,.46-.35*k);
      pitch+=k*.075;yaw+=k*.19;tilt+=.12*k;break;
    }
    case "louis_pull":
      l[0].set(.42,-.84,.35);l[1].set(-.15,.82,.58);
      r[0].set(-.32,-.96,.08);r[1].set(.48,-.78,.32);break;
    default:{
      // Deux attitudes calmes pour les tenues précédentes.
      const look=gesture(t,11.8,3.7,1.3,.7);
      if(ch.lobbyVariant){l[0].set(.51,-.95,-.29);l[1].set(-.58,-.62,.45)}
      r[0].x-=.048*air;yaw-=look*.33;pitch+=.07*look;
      break;
    }
  }
  l[0].normalize();l[1].normalize();r[0].normalize();r[1].normalize();
  f.L[0]=stance;f.R[0]=-stance;f.L[2]=lean;f.R[2]=-lean;
  p.spine[0]=tilt;p.spine[1]=turn;p.head[0]=pitch;p.head[1]=yaw;
  return p;
}
