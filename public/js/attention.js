import { Vector3 } from "three";
import { windZone } from "./breeze.js";
import S from "../../shared/stats.js";

const az = new Vector3(), eyes = new Vector3();
function glance(g,c,players,now) {
  c.gazeTarget=0; c.gazePitch=0;
  const p=c.root.position;
  if (p.distanceToSquared(g.camera.position)>400) return;
  windZone(g,c,now);
  if (c.ragdoll || c.aiming || c.overlay || c.healing || c.hostage || c.inspectT>=0 || c.guardLook!==undefined ||
      c.state!=="idle" && c.state!=="walk" || c.pauseLook>now) return;
  let nearest=24, yaw=0, target;
  for (const other of players) {
    if(other===c) continue;
    const q=other.root.position, dx=q.x-p.x, dz=q.z-p.z, dy=q.y-p.y;
    const ds=dx*dx+dz*dz;
    if (ds<.13 || ds>nearest || Math.abs(dy)>1.6) continue;
    const y=Math.atan2(dx,dz)-c.root.rotation.y, a=Math.atan2(Math.sin(y),Math.cos(y));
    if (Math.abs(a)>1.67) continue;
    nearest=ds; yaw=a; target=q;
  }
  if (!target) { c.startLook=0; return; }
  if(c.startLook && now-c.startLook>1750) {
    c.pauseLook=now+2100+Math.random()*2400; c.startLook=0; return;
  }
  eyes.copy(p); eyes.y+=1.52;
  az.subVectors(target,p);
  const dist=az.length();
  if(g.world.raycast(eyes,az.normalize(),dist-.18,null,true)!=null)return;
  if(!c.startLook)c.startLook=now;
  c.gazeTarget=Math.max(-.92,Math.min(.92,yaw*.74));
  c.gazePitch=Math.asin(az.y)*.55;
}

// Détection à cadence réduite, transition continue dans le squelette.
export function socialLife(g,dt) {
  const c=g.me;
  if (!g.dead && !g.heist && !g.invOpen && !g.inspecting && !g.reload && !g.aiming && !g.heal &&
      !g.wheel.open && !c.overlay && !c.hostage && g.anim==="idle" && c.attackT<0 && S.W[g.kind]?.mag &&
      Math.abs((g.idleYaw??g.yaw)-g.yaw)<.09 && Math.abs((g.idlePitch??g.pitch)-g.pitch)<.09) {
    g.calmT=(g.calmT||0)+dt;
    if (g.calmT>(g.nextLook||21)) {
      g.calmT=0; g.nextLook=28+Math.random()*17;
      c.inspect(true); g.room.send("inspect",{mag:true});
    }
  } else {
    g.calmT=0; g.idleYaw=g.yaw; g.idlePitch=g.pitch;
  }
  g.sightT=(g.sightT||0)-dt; if(g.sightT>0)return;
  if(g.heist) { c.shelter=.09; return; }
  g.sightT=.135;
  const people=g.lookingAt ||= [];people.length=0;
  if(!g.dead && !g.driving) people.push(c);
  for(const r of g.remotes.values()) if(!r.state.dead && !r.state.loading && !r.isSpec) people.push(r.char);
  const now=performance.now();
  for(const actor of people) glance(g,actor,people,now);
  for(const o of g.npcs.values()) if(o.char.root.visible && !o.state.dead)glance(g,o.char,people,now);
}
