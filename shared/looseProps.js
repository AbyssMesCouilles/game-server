// La même extraction est utilisée lors du chargement du serveur et à la
// construction du décor client. Les identifiants sont les indices de cette liste.
const {deplie} = require("./vie");
module.exports = function extract(map) {
  if (map.loose || map.id?.startsWith("heist-")) return map;
  const m=deplie(map), decor=m.decor||[], boxes=m.boxes||[], gone=new Set(), loose=[];
  const inside=(b,x,z,r=.02)=>x>b.min[0]-r && x<b.max[0]+r && z>b.min[2]-r && z<b.max[2]+r;
  const onTable=(x,y,z)=>boxes.some(b=>Math.abs(b.max[1]-y)<.065 && inside(b,x,z) && b.max[0]-b.min[0]>.32 && b.max[2]-b.min[2]>.32);
  function add(kind,x,y,z,w,h,d,angle=0,img,color) {
    const ax=Math.abs(Math.cos(angle)),az=Math.abs(Math.sin(angle));
    const rx=(ax*w+az*d)/2,rz=(az*w+ax*d)/2;
    loose.push({kind,x,y,z,w,h,d,angle,img,color,min:[x-rx,y-h/2,z-rz],max:[x+rx,y+h/2,z+rz]});
  }
  const monitors=[];
  for(const e of decor) {
    if (e.type==="img" && !e.flat) {
      const {x,y,z,w,h,ry=0,img}=e;
      if(/^distrib\d+$/.test(img)) {
        add("vend",x-.365*Math.sin(ry),y,z-.365*Math.cos(ry),w+.08,h+.08,.79,ry,img);
      } else if(/^tableau\d+$/.test(img)) {
        add("frame",x,y,z,w,h,.058,ry,img); gone.add(e);
      } else if(/^pc\d+$/.test(img) && onTable(x,y-h/2-.13,z)) {
        add("pc",x,y,z,w,h,.074,ry,img); gone.add(e); monitors.push(e);
      }
    } else if (e.type==="cyl" && !e.axis && e.r>=.032 && e.r<.11 && e.y1-e.y0>.074 &&
               e.y1-e.y0<.32 && e.look!=="bark" && onTable(e.x,e.y0,e.z)) {
      add("cup",e.x,(e.y1+e.y0)*.5,e.z,2*e.r,e.y1-e.y0,2*e.r,0,null,e.color);
      gone.add(e);
    }
  }
  // Les écrans des bureaux sont des plans sur un pied et une coque décoratifs.
  if(monitors.length) for(const b of decor) {
    if(!b.min || b.max[1]-b.min[1]>.52) continue;
    for(const t of monitors) {
      if(b.min[1]<t.y-t.h/2-.01 || b.max[1]>t.y+t.h/2+.04)continue;
      if(Math.abs((b.min[1]+b.max[1])*.5-t.y)>.06)continue;
      if(inside(b,t.x,t.z,.04) && Math.max(b.max[0]-b.min[0],b.max[2]-b.min[2])<t.w+.12)gone.add(b);
    }
  }
  for(const f of m.fixtures||[]) if(f.k==="breadstick") {
    add("cup",f.x-.46,f.y+f.mount+.064,f.z,.092,.128,.092,0,null,"e2943c");
  }
  return {...m,loose,decor:gone.size?decor.filter(d=>!gone.has(d)):decor};
};
