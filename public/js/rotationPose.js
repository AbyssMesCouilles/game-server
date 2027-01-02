import {Vector3, Quaternion} from "three";

// Poses en surimpression. Aucune de ces transformations ne touche au corps
// de collision, à la direction de visée ou à la vitesse du personnage.
const A=new Vector3(), B=new Vector3(), pair=[A,B];
const lean=(n,s)=>Math.max(-s,Math.min(s,n));
const ease=x=>x*x*(3-2*x);
const joints=["UpLeg","Leg","Foot","Arm","ForeArm","Hand"];
export function resetTravel(c) {
  const l=c.flightClip;
  if (!l?.active) return;
  for(const b of l.bones) b.joint.quaternion.copy(b.saved);
  l.active=false;
}
export function saveTravel(c) {
  if(!c.flightClip) {
    const bones=[];
    for(const side of ["Left","Right"]) for (const key of joints) {
      const joint=c.bones[side+key];
      if(joint) bones.push({joint,saved:new Quaternion()});
    }
    c.flightClip={bones};
  }
  for(const b of c.flightClip.bones)b.saved.copy(b.joint.quaternion);
  c.flightClip.active=true;
}
export function travelBody(c,dt) {
  const a=c.travel, live=a&& !c.ragdoll && !c.overlay && !c.isDown && !c.stunned && !c.healing && c.proneW<.3 && c.slideW<.3;
  c.travelW=Math.max(0,Math.min(1,(c.travelW||0)+(live?8:-7.4)*dt));
  if(live)c.travelPose=a;
  if(!c.travelW || c.ragdoll || c.overlay || c.isDown || c.healing) {
    c.travelPose=null; c.travelW=0; return;
  }
  const o=c.travelPose, w=ease(c.travelW), k=o.k, t=o.age||0;
  const turn=lean((c.yawRateS||0)*.054,.23);
  let x=0,y=0,z=0,drop=0;
  if (o.corps) { o.corps(c,w,t); return; } // pose apportée par un mode (Attrape-cochon)
  switch(k) {
    case "rot_surf": drop=.128+.024*Math.sin(7*t); x=.21; y=.48; z=turn; break;
    case "rot_aile": x=.25+.036*Math.cos(5*t); z=turn*.65; break;
    case "rot_grappin": x=-.16; y=-.18; break;
    case "rot_liane": x=-.22+.28*Math.sin(t*3.1); z=.09*Math.sin(t*4); break;
    case "rot_rail": x=-.24; y=-.14; break;
    case "rot_mur":
      o.side=Math.sin(c.root.rotation.y)*o.n[2]-Math.cos(c.root.rotation.y)*o.n[0];
      z=-o.side*.29; x=.22; break;
    case "rot_fusee": x=.39;y=.13;break;
    case "rot_pilon": drop=.25; x=.42; y=-.29; break;
    case "rot_ressort": x=-.11;z=.07;break;
  }
  if (c.aiming) {x*=.32; z*=.32; y=0;}
  c.pivot.position.y-=w*drop;
  c.pivot.rotation.x+=w*x; c.pivot.rotation.y+=w*y; c.pivot.rotation.z+=w*z;
}
export function travelBones(c,limb,legIK,canGrip) {
  const o=c.travelPose;
  if(!o || c.ragdoll || c.overlay || c.proneW>.28 || c.crouchW>.55)return;
  const k=o.k,w=ease(c.travelW),t=o.age||0;
  if (o.os) { o.os(c,limb,legIK,w,t,canGrip); return; }
  for(let s=-1;s<=1;s+=2) {
    const side=s===1?"Left":"Right";
    if(k==="rot_surf" && o.mesh) {
      A.set(s*.088,.215,-s*.34).applyQuaternion(o.mesh.quaternion).add(c.root.position);
      legIK(side,A,w);
    } else {
      const stride=s*Math.sin(t*14.2);
      if(k==="rot_mur") {
        A.set(-o.side*.21,-.96,.24+.69*stride);
        B.set(o.side*.46,-.78,-.56+.35*stride);
      } else if (k==="rot_pilon") {
        A.set(.21*s,-.51,.87); B.set(.09*s,-.6,-.84);
      } else if(k==="rot_fusee" || k==="rot_ressort") {
        A.set(s*.16,-.75,s*.65+.08); B.set(0,-.85,-.53);
      } else if(k==="rot_aile") {
        A.set(.17*s,-.96,-.22+s*.14); B.set(.05*s,-.7,-.58+.09*Math.sin(t*5));
      } else {
        A.set(.2*s,-.78,.48+s*.32+.13*Math.cos(t*4)); B.set(.09*s,-.94,-.4+s*.26);
      }
      A.normalize(); B.normalize(); limb(side,"UpLeg","Leg","Foot",pair,w);
    }
    if(!canGrip)continue;
    if(k==="rot_aile" && o.mesh && w>.96) {
      A.set(.39*s,-.25,.015).applyQuaternion(o.mesh.quaternion).add(o.mesh.position);
      c.armIK(side,A,s===-1); c.curlFingers?.(side,.85,s===-1); continue;
    }
    if(k==="rot_aile") { A.set(s*.7,.22,.36); B.set(.27*s,.68,.22); }
    else if(k==="rot_surf") { A.set(s*.92,-.32,.33*s); B.set(s*.82,-.28,.37); }
    else if(k==="rot_mur") {
      if(s*o.side>0) { A.set(s,.1,0); B.set(s,.4,.21); }
      else { A.set(s*.4,-.6,s*.72*Math.cos(t*14.2)); B.set(0,.24,1); }
    } else if(k==="rot_liane" || k==="rot_grappin" || k==="rot_rail") {
      const high=k==="rot_liane"?1:k==="rot_rail"?.24:.48;
      A.set(.19*s,high-.41,.92); B.set(-.48*s,high,.33);
    } else { A.set(.4*s,-.88,-.43); B.set(.27*s,-.85,.52); }
    A.normalize(); B.normalize(); limb(side,"Arm","ForeArm","Hand",pair,w);
  }
}
