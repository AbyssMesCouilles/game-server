import * as T from "three";
import {portrait} from "./portrait.js";
import {Character} from "../character.js";
import {v,clamp,sin,cos,abs,smooth,bell} from "./craft.js";

const pos=b=>b.getWorldPosition(v()), rot=b=>b.getWorldQuaternion(new T.Quaternion());
const quat=(pitch,yaw=0,roll=0)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,"YXZ"));
function turn(b,q){
  b.quaternion.copy(rot(b.parent).invert().multiply(q).multiply(rot(b)));
  b.updateWorldMatrix(true,false);
}
function aim(b,child,target){
  const start=pos(b);
  turn(b,new T.Quaternion().setFromUnitVectors(pos(child).sub(start).normalize(),target.clone().sub(start).normalize()));
}
// Résolution géométrique du coude ou du genou à partir d'une cible et du plan de flexion.
function chain(a,b,c,end,hint){
  const p=pos(a), l=pos(b).distanceTo(p), k=pos(c).distanceTo(pos(b));
  const dir=end.clone().sub(p),d=Math.max(abs(l-k)+.0001,Math.min(l+k-.0002,dir.length()));
  dir.normalize(); hint.addScaledVector(dir,-hint.dot(dir)).normalize();
  const along=(l*l-k*k+d*d)/(2*d);
  aim(a,b,p.addScaledVector(dir,along).addScaledVector(hint,Math.sqrt(Math.max(0,l*l-along*along))));
  aim(b,c,end);
}
export function eyelids(t) {
  return clamp(.38*smooth(7.55,8.37,t)-.36*smooth(8.37,8.71,t)+.98*smooth(8.95,10.1,t)
    -.91*bell(t,10.29,.14)-.77*bell(t,11.31,.12));
}

function expression(F,face,t,pain,shock,yaw,pitch,speech){
  const open=eyelids(t),blink=Math.max(bell(t%4.76,2.46,.072),bell(t%8.7,5.03,.094));
  const alert=shock*.48+.16*sin(t*2.1),squint=pain*.76;
  if(face)face.pose(t,open,blink,pain,shock,yaw,pitch,speech);
  else for(const [i,e] of F.eyes.entries()){
    e.scale.y=Math.max(.016,(open+alert*open-squint*(i%2?.77:1))*(1-blink));
  }
  for(const [i,b] of F.brows.entries()){
    const s=i%2?1:-1;
    b.position.y=b.userData.y0+(.014*shock+.007*sin(2*t+i)-.008*pain+.005*speech*s)/F.s;
    b.rotation.z=s*(.33*pain-.23*shock-.12*speech);
  }
  const m=F.mouth;
  if(face||!m)return;
  const k=.065+.06*sin(t*3)+.25*pain+.61*shock+speech;
  m.p.position.y=m.y0-m.h*k/F.s;
  m.mid.scale.y=1+k*2.87; m.p.scale.x=1-.3*shock+.21*pain-.25*speech;
  m.teeth.visible=pain>.48;
  for(let i=0;i<2;i++){m.corners[i].rotation.z=(i?1:-1)*(.15+.37*pain);m.corners[i].scale.y=1+k;}
}
const clampSigned=n=>Math.max(-1,Math.min(1,n));

// Le personnage fournit seulement les maillages et les os. Aucune action du jeu ne tourne ici.
export function actor(scene,skin) {
  const person=new Character(skin), b=person.bones, pivot=person.pivot;
  scene.add(person.root); person.mixer?.update(0);person.root.updateMatrixWorld(true);
  const rest=Object.values(b||{}).map(o=>[o,o.quaternion.clone()]);
  const F=person.model?.face,face=portrait(F);
  let yaw=0,pitch=0;
  const head=v(),hips=v();
  function update(t,dt,look,startle,speech){
    const sit=smooth(11.63,13.46,t),tuck=smooth(14.76,15.87,t),rise=smooth(15.79,17.74,t);
    const pain=bell(t,11.35,.68)+bell(t,13.97,1.28)+.58*bell(t,17.95,.73);
    const recoil=startle+.3*bell(t,18.8,.26);
    const lift=smooth(11,11.62,t),prop=smooth(11.28,12.62,t),touch=smooth(12.19,13.38,t)-smooth(18.03,18.7,t);
    const breath=.012*sin(t*2.58)+.006*sin(t*4.64);
    const height=.173+.037*sit+.23*tuck+.508*rise+breath*rise-.101*recoil;
    const z=.012+.04*sit+.33*tuck+.05*rise-.17*recoil;
    const bend=-1.49+.11*lift+1.22*sit+.71*tuck-.55*rise+.066*pain-.24*recoil;
    const swing=.22*rise+.27*tuck*(1-rise)+.13*sin(t*1.67)*rise;
    pivot.rotation.set(bend,swing,-.084+.092*rise-.13*pain+.12*recoil,"YXZ");
    pivot.position.set(-.56-.11*tuck*(1-rise),height,z);
    if(!b?.Head){head.set(-.5,height+.76*cos(bend),z+.76*sin(bend));return;}
    for(const [bone,q] of rest)bone.quaternion.copy(q);
    person.root.updateMatrixWorld(true);
    pivot.position.add(pivot.position.clone().sub(pos(b.Hips)));pivot.updateWorldMatrix(true,true);
    hips.copy(pos(b.Hips));
    const goal=look.clone().sub(pos(b.Head));
    const tracking=smooth(18.05,19.11,t), lag=1-Math.exp(-dt*9);
    yaw+=lag*(clampSigned(Math.atan2(goal.x,goal.z)-swing)*tracking-yaw);
    pitch+=lag*(clampSigned(Math.atan2(goal.y,Math.hypot(goal.x,goal.z)))*tracking-pitch);
    const hYaw=-.19+.13*rise+(.16*sin(t*2.8)-.14*pain)*(1-tracking)+yaw*.78;
    const hPitch=.145*lift+.15*pain+.067*sin(2.11*t)+.19*tuck*(1-rise)-pitch-.12*recoil;
    const lean=.134*lift*(1-rise)+.19*pain+breath+.047*speech;
    turn(b.Spine1,quat(lean*.48,.12*yaw,.05*pain));
    turn(b.Spine2,quat(lean*.52,.14*yaw,.009*sin(t*2)));
    turn(b.Neck,quat(hPitch*.44,hYaw*.4,.073*sin(t*2)));
    turn(b.Head,quat(hPitch*.56,hYaw*.6,.116*pain-.12*recoil));
    head.copy(pos(b.Head)).add(v(0,.102,.058).applyQuaternion(rot(b.Head)));
    for(const s of [-1,1]){
      const k=s<0?"Right":"Left",left=s>0;
      const foot=v(hips.x+s*.205,.107,z+1.01).lerp(v(hips.x+s*.257,.099,left?.79:.58),sit);
      foot.lerp(v(-.56+s*.21,.105,left?.16:.67),tuck);
      foot.lerp(v(-.56+s*.203,.104,.42-s*.114),rise);
      chain(b[k+"UpLeg"],b[k+"Leg"],b[k+"Foot"],foot,v(.24*s,.94*(1-rise),-.11+sit*1.17));
      const ankle=b[k+"Foot"],toe=b[k+"ToeBase"];
      if(toe)aim(ankle,toe, pos(ankle).add(v(.08+s*.3,1-1.39*sit,.085+.91*sit)));
      const hand=v(-.56+s*.57,.086,-.12+breath);
      hand.lerp(v(hips.x+s*.43,.076,hips.z-.23),prop);
      if(left)hand.lerp(v(-.12,.093,.52),tuck);
      const lowered=v(hips.x+s*.31,height+.075,hips.z+.172+.091*sin(2.2*t));
      lowered.add(v(s*.16,.435,.326).multiplyScalar(recoil));
      if(left)lowered.add(v(.061,.18,.26).multiplyScalar(speech));
      hand.lerp(lowered,smooth(15.82,17.26,t));
      if(!left)hand.lerp(head.clone().add(v(-.161,.069+sin(t*6)*.015,.106).applyQuaternion(rot(b.Head))),touch);
      chain(b[k+"Arm"],b[k+"ForeArm"],b[k+"Hand"],hand,v(s*.62,.15-prop,.78*touch-.42*(1-touch)));
      const palm=b[k+"Hand"],finger=b[k+"HandMiddle1"];
      if(finger)aim(palm,finger,pos(palm).add(v(.22*s,-.19-.71*rise,.81-.56*rise).lerp(v(.21,.62,-.6),left?0:touch)));
      for(const key of ["Index","Middle","Ring","Pinky"])for(let j=1;j<=3;j++){
        const bone=b[k+"Hand"+key+j];if(bone)bone.quaternion.multiply(quat(.16+.14*rise-.15*recoil));
      }
    }
    if(F)expression(F,face,t,pain,recoil,yaw,pitch,speech);
    person.updateAccessories();
  }
  return {head,hips,update,root:person.root,dispose(){face?.dispose();person.dispose();}};
}
