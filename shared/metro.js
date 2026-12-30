// Mètres et secondes. La salle et les clients utilisent la même courbe ; aucune
// position de wagon n'est envoyée en continu. Le signe de la voie indique le quai.
const STOP=29, HALF=11.86, RAIL=3.25, FLOOR=1.10, ROOF=3.68, GATES=[-8,0,8], DOOR=1.24;
const DWELL=11, LEG=23, CYCLE=LEG*2;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
function pose(t,side,out={}) {
  const u=((t+(side<0?LEG+4:0))%CYCLE+CYCLE)%CYCLE;
  const a=u%LEG, dir=u<LEG?1:-1, k=(a-DWELL)/(LEG-DWELL);
  out.x=dir*STOP*(2*smooth(k)-1);
  out.velocity=k>0 && k<1 ? dir*12*STOP*k*(1-k)/(LEG-DWELL):0;
  out.open=smooth((a-.32)/1.08)*(1-smooth((a-DWELL+1.46)/1.02));
  out.warning=a>DWELL-3 && a<DWELL;
  out.seconds=a<=DWELL ? DWELL-a : LEG-a;
  out.dir=dir; out.station=a<DWELL; out.z=side*RAIL;
  return out;
}
function car(side,boxes) {
  const p={side,parts:[],x:0,open:0};
  function add(x,y,z,w,h,d,slide=0) {
    const b={min:[0,y,side*(RAIL+z)-d*.5],max:[0,y+h,side*(RAIL+z)+d*.5],mat:"metal",metro:true};
    boxes.push(b); p.parts.push({x,w,slide,b});
  }
  add(0,.22,0,HALF*2,FLOOR-.22,3.26);
  add(0,ROOF-.17,0,HALF*2,.17,3.26);
  add(0,FLOOR,-1.53,HALF*2,ROOF-FLOOR,.12);
  for(const s of [-1,1])add(s*(HALF-.098),FLOOR,0,.196,ROOF-FLOOR,3.1);
  const wall=(l,r)=>add((l+r)/2,FLOOR,1.54,r-l,ROOF-FLOOR,.12);
  let l=-HALF;
  for(const gate of GATES) {
    wall(l,gate-DOOR); l=gate+DOOR;
    for(const s of [-1,1])add(gate+s*DOOR*.5,FLOOR,1.56,DOOR,ROOF-FLOOR,.12,s*DOOR);
  }
  wall(l,HALF);
  return p;
}
function update(p,t) {
  const prev=p.x, open=p.open;
  pose(t,p.side,p);
  if (p.x!==prev || p.open!==open || !p.ready) {
    for(const part of p.parts) {
      const x=p.x+part.x+part.slide*p.open;
      part.b.min[0]=x-part.w*.5;part.b.max[0]=x+part.w*.5;
    }
    p.ready=true;
  }
  return p.x-prev;
}
module.exports = { car,update,pose,GATES,DOOR,FLOOR,ROOF,HALF,STOP,CYCLE,RAIL };
