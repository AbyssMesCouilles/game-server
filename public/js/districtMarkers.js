import { Vector3 } from "three";
import A from "../../shared/apocalypse.js";

// Le rayon d'action conserve une marge sur les 3,5 m acceptés par le serveur.
const USE = 2.95;
const distance2 = (p,s) => (p.x-s.x)**2 + (p.y-s.y)**2 + (p.z-s.z)**2;
export function closestSite(p,hp,preview=false,last=-1) {
  let id=-1, best=Infinity;
  for(let i=0;i<A.sites.length;i++){
    const s=A.sites[i];
    if((i>=3 && hp[i]) || (p.y< -2.5)!==(s.y<0)) continue;
    const d=distance2(p,s), radius=preview?(last===i?5.4:4.6):USE;
    if(d<radius*radius && d<best){id=i;best=d}
  }
  return id;
}

// Un seul panneau reste fixe à proximité. Les autres repères sont ancrés
// dans le décor, sans lissage temporel de la position qui les ferait traîner.
export class DistrictMarkers {
  constructor(){
    this.point=new Vector3();
    this.candidates=[];
    this.visible=[];
    this.pins=A.sites.map((s,i)=>({
      id:i,icon:i<3?i:s.y<0?4:s.y>0?5:3,selected:false,
      x:0,y:0,opacity:0,size:0,score:0
    }));
  }
  project(cam,p,hp,prep,aim,focus,w,h){
    const list=this.candidates,out=this.visible,v=this.point;
    const size=Math.max(28,Math.min(48,h*.033)),gap=size*1.28;
    const limit=focus>=0 || aim || !prep ? 1 : 3;
    list.length=out.length=0;
    for(let i=0;i<this.pins.length;i++){
      const b=this.pins[i],s=A.sites[i],prior=b.selected;
      b.selected=false;
      if((focus>=0 && i!==focus) || (i>=3 && hp[i]) || (p.y< -2.5)!==(s.y<0)) continue;
      const d2=distance2(p,s);
      if((!prep && d2>49) || (aim && d2>25) || d2>80*80) continue;
      const height=i>=3 ? 1.75 : !hp[i] ? 2.1 : i===1 ? 4.05 : 3.05;
      v.set(s.x,s.y+height,s.z).project(cam);
      if(v.z>=1 || v.z<=-1 || Math.abs(v.x)>.966 || v.y>.87 || v.y<-.79) continue;
      const x=v.x*w*.5,y=v.y*h*.5,center=x*x+y*y;
      // Laisser le centre de la lunette et le réticule libres.
      const clear=Math.min(1,Math.max(0,(Math.sqrt(center)/size-.48)*1.6));
      if(!clear && aim) continue;
      b.x=w*.5+x; b.y=h*.5-y;
      b.opacity=(.3+.7*clear)*(i===focus?1:Math.max(.57,.95-d2*.00011));
      b.size=size*(i===focus?1.13:1-.14*Math.min(1,d2/900));
      b.score=d2*.00046 + v.x*v.x + v.y*v.y - (prior?.16:0) - (s.y>0?.36:0);
      let k=list.length;
      while(k && list[k-1].score>b.score){list[k]=list[k-1];k--}
      list[k]=b;
    }
    for(let i=0;i<list.length && out.length<limit;i++){
      const b=list[i];
      let ok=true;
      for(let j=0;j<out.length;j++){
        const other=out[j];
        if(Math.abs(b.x-other.x)<gap && Math.abs(b.y-other.y)<gap){ok=false;break}
      }
      if(ok){b.selected=true;out.push(b)}
    }
    return out;
  }
}
