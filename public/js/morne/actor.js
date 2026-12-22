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
  const head=v(),hips=v(),palmPoint=v();
  function update(t,dt,look,startle,speech,fright=-1,reach=0){
    // Impulsion, suspension, réception sur le pied arrière, puis pas de rattrapage.
    const leap=clamp((fright-.068)/.295), jump=4*leap*(1-leap);
    const brace=bell(fright,.047,.058)+1.28*bell(fright,.424,.091);
    const recover=smooth(1.2,2.6,fright);
    const retreat=smooth(.056,.49,fright)*(1-recover);
    const guard=smooth(.03,.24,fright)*(1-smooth(.7,1.86,fright));
    const sit=smooth(11.63,13.46,t),tuck=smooth(14.76,15.87,t),rise=smooth(15.79,17.74,t);
    const pain=bell(t,11.35,.68)+bell(t,13.97,1.28)+.58*bell(t,17.95,.73);
    const recoil=startle+.3*bell(t,18.8,.26);
    const lift=smooth(11,11.62,t),prop=smooth(11.28,12.62,t),touch=smooth(12.19,13.38,t)-smooth(18.03,18.7,t);
    const breath=.012*sin(t*2.58)+.006*sin(t*4.64);
    const height=.173+.037*sit+.23*tuck+.508*rise+breath*rise+.188*jump-.137*brace-.045*guard-.05*reach;
    const z=.012+.04*sit+.33*tuck+.05*rise-.28*retreat;
    const bend=-1.49+.11*lift+1.22*sit+.71*tuck-.55*rise+.066*pain-.33*recoil+.14*brace+.106*reach;
    const swing=.22*rise+.39*guard+.4*reach+.27*tuck*(1-rise)+.13*sin(t*1.67)*rise;
    pivot.rotation.set(bend,swing,-.084+.092*rise-.13*pain+.12*recoil,"YXZ");
    pivot.position.set(-.56-.11*tuck*(1-rise)-.54*retreat,height,z);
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
    const hPitch=.145*lift+.15*pain+.067*sin(2.11*t)+.19*tuck*(1-rise)-pitch-.12*recoil+.12*brace;
    const lean=.067*guard+.134*lift*(1-rise)+.19*pain+breath+.047*speech;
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
      const step=left?.224:.026,phase=clamp((fright-step)/.33);
      const back=smooth(step,step+.33,fright)-smooth(1.2+step,2.26+step,fright);
      foot.x-=(left?.47:.65)*back;
      foot.z-=(left?.31:.24)*back;
      foot.y+=jump*.17+.104*sin(Math.PI*phase)+.095*sin(Math.PI*smooth(1.2+step,2.26+step,fright));
      chain(b[k+"UpLeg"],b[k+"Leg"],b[k+"Foot"],foot,v(.24*s,.94*(1-rise),-.11+sit*1.17));
      const ankle=b[k+"Foot"],toe=b[k+"ToeBase"];
      if(toe)aim(ankle,toe, pos(ankle).add(v(.08+s*.3,1-1.39*sit,.085+.91*sit)));
      const hand=v(-.56+s*.57,.086,-.12+breath);
      hand.lerp(v(hips.x+s*.43,.076,hips.z-.23),prop);
      if(left)hand.lerp(v(-.12,.093,.52),tuck);
      const lowered=v(hips.x+s*.31,height+.075,hips.z+.172+.091*sin(2.2*t));
      lowered.lerp(v(hips.x+(left?.58:.07),height+(left?.51:.63)+.048*sin(t*18)*recoil,
        hips.z+(left?.22:.48)),guard);
      if(left)lowered.lerp(v(-.024,1.19,.54),reach);
      if(left)lowered.add(v(.061,.18,.26).multiplyScalar(speech));
      hand.lerp(lowered,smooth(15.82,17.26,t));
      if(!left)hand.lerp(head.clone().add(v(-.161,.069+sin(t*6)*.015,.106).applyQuaternion(rot(b.Head))),touch);
      chain(b[k+"Arm"],b[k+"ForeArm"],b[k+"Hand"],hand,v(s*.62,.15-prop,.78*touch-.42*(1-touch)));
      const palm=b[k+"Hand"],finger=b[k+"HandMiddle1"];
      if(finger)aim(palm,finger,pos(palm).add(v(.22*s,-.19-.71*rise,.81-.56*rise)
        .lerp(v(.21,.62,-.6),left?0:touch).lerp(v(.06,.91,.12),guard).lerp(v(.89,.21,.24),left?reach:0)));
      if(left)palmPoint.copy(pos(palm)).add(v(.064,.204,.084));
      for(const key of ["Index","Middle","Ring","Pinky"])for(let j=1;j<=3;j++){
        const bone=b[k+"Hand"+key+j];if(bone)bone.quaternion.multiply(quat(.16+.14*rise-.15*recoil));
      }
    }
    if(F){
      const fear=Math.max(recoil,.81*guard);
      const glance=.86*bell(fright,1.18,.099);
      expression(F,face,t,pain,fear,yaw-glance,pitch,speech);
    }
    person.updateAccessories();
  }
  return {head,hips,palmPoint,update,root:person.root,dispose(){face?.dispose();person.dispose();}};
}

// Version miniature. La tête et les accessoires sont agrandis sur une
// instance du skin, jamais sur le personnage du salon.
export function miniature(scene,skin){
  const p=new Character(skin),b=p.bones,root=p.root,F=p.model?.face,face=portrait(F);
  scene.add(root);p.mixer?.update(0);
  const rest=Object.values(b||{}).map(bone=>[bone,bone.quaternion.clone()]);
  const scale=F?.pupils.length?5.81:4.91;
  if(b?.Head)b.Head.scale.multiplyScalar(scale);
  for(const a of p.accessories||[])if(a.userData.at==="head")a.scale.multiplyScalar(scale);
  root.traverse(m=>{if(m.isSkinnedMesh)m.frustumCulled=false;});
  const at=v(),one=v(1,1,1);
  function pose(t,point,bounce,walking){
    root.position.copy(at);root.rotation.set(0,0,0);root.scale.copy(one);
    const phase=t*14,step=sin(phase)*walking;
    const bop=.034*sin(t*3.94)+.081*Math.abs(step);
    if(b?.Head){
      for(const [bone,q] of rest)bone.quaternion.copy(q);
      root.updateMatrixWorld(true);
      turn(b.Head,quat(-.67+.064*sin(t*3.6),-.085*cos(t*2.69),.069*sin(t*2.37)-.097*step));
      for(const s of [-1,1]){
        const k=s<0?"Right":"Left";
        const arm=b[k+"Arm"],leg=b[k+"UpLeg"];
        const spread=.17+.29*bounce+.049*cos(t*4);
        aim(arm,b[k+"ForeArm"],pos(arm).add(v(s*spread,-.4+.34*bounce,.067-.31*step*s)));
        aim(b[k+"ForeArm"],b[k+"Hand"],pos(b[k+"ForeArm"]).add(v(s*spread,-.29+.62*bounce,.14-.14*step*s)));
        aim(leg,b[k+"Leg"],pos(leg).add(v(.075*s,-.47,.19*s*step+.21*bounce)));
        aim(b[k+"Leg"],b[k+"Foot"],pos(b[k+"Leg"]).add(v(0,-.45,.15*s*step-.24*bounce)));
      }
      if(F)expression(F,face,t+27,0,.32*bounce,0,.17,0);
      p.updateAccessories();
    }
    root.rotation.set(0,-.64*walking,.046*step+.041*sin(t*3.41));
    root.scale.set(.95-.078*bounce,.91+.08*bounce,.94);
    root.position.copy(point);root.position.y+=bop+.67*bounce;
  }
  return {pose,dispose(){face?.dispose();p.dispose();}};
}
