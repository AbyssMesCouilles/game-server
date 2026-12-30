// Les meubles font partie du plan de la carte. Seule la partie détachable
// est répliquée par la salle, indépendamment des butins et de leur rotation.
function layout(m){
  if(m.id==="decharge")return m;
  const decor=[...(m.decor||[])],boxes=[...(m.boxes||[])],spots=[...(m.spots||[])];
  const points=[...(m.propsGrab||[])];
  // Deux coins repas sur les terrasses opposées, à l'écart des passerelles.
  if(m.id==="tokyo")for(const x of [-32,32]){
    const z=x+4;
    points.push({k:"chair",x:x-1.5,y:12,z},{k:"breadstick",x,y:12,z});
  }
  if(!points.length && spots.length>=8 && !["lune","plateforme","train"].includes(m.id)){
    // Les anciennes cartes ont déjà des emplacements libres et vérifiés dans
    // les pièces. On en réserve quatre à demeure, sans superposition de loot.
    for(const k of ["chair","breadstick","crt","extinguisher"]){
      const i=spots.findIndex(([x,y,z])=>y<.15 && !points.some(u=>Math.hypot(x-u.x,z-u.z)<5) &&
        !m.spawns?.some(t=>Math.hypot(x-t[0],z-t[2])<2.3) &&
        !boxes.some(b=>b.min[1]<1.6 && b.max[1]>.17 && x>b.min[0]-.87 && x<b.max[0]+.87 && z>b.min[2]-.61 && z<b.max[2]+.61));
      if(i>=0){const [x,,z]=spots.splice(i,1)[0];points.push({k,x,y:0,z})}
    }
  }
  const fixtures=[];
  for(const p of points){
    const {k,x,z}=p;
    // Les repères de butin sont parfois à y=0 même sur le trottoir d'une
    // rue. Poser les pieds de chaque meuble au niveau du revêtement.
    let y=p.y??0;
    for(const b of boxes){
      if(b.max[1]>y && b.max[1]<=(p.y??0)+.17 && b.min[0]<=x && b.max[0]>=x && b.min[2]<=z && b.max[2]>=z)y=b.max[1];
    }
    if(boxes.some(b=>b.min[1]<y+1.34 && b.max[1]>y+.19 && x>b.min[0]-.32 && x<b.max[0]+.32 && z>b.min[2]-.22 && z<b.max[2]+.22))continue;
    const add=(a,h,c,w,v,d,color,solid=false)=>(solid?boxes:decor).push({min:[x+a-w/2,y+h,z+c-d/2],max:[x+a+w/2,y+h+v,z+c+d/2],color,look:"paint",...(solid?{mat:"wood",climbable:true}:{})});
    let mount=0;
    if(k==="crt"){
      add(0,.05,0,1.5,.58,.71,"583d2d",true);
      for(const s of [-1,1])add(.61*s,0,0,.091,.05,.58,"372821");
      add(0,.63,0,1.63,.07,.81,"8a6652");
      for(const s of [-1,1]){add(.38*s,.11,.363,.694,.445,.04,"86644a");add(.19*s,.31,.4,.115,.032,.037,"c6b394")}
      mount=.7;
    }else if(k==="breadstick"){
      add(0,0,0,1.64,.81,.64,"7d5438",true);
      add(0,.81,0,1.84,.09,.83,"bb9570");
      add(0,.90,0,1.23,.036,.46,"ede0bb");
      add(.77,.90,-.22,.16,.26,.16,"97794d");mount=.936;
    }else if(k==="extinguisher"){
      add(0,0,-.173,.45,1.44,.12,"5b5a55",true);add(0,0,0,.59,.07,.52,"393839");
      add(0,.25,0,.35,.07,.38,"423f3d");add(0,1.16,-.1,.38,.24,.03,"bb3021");
      add(0,1.2,-.075,.073,.12,.017,"f6eee2");add(0,1.245,-.075,.19,.038,.017,"f6eee2");
      mount=.32;
    }
    fixtures.push({k,x,y,z,mount});
  }
  return require("./looseProps")({...m,boxes,decor,spots,fixtures});
}
module.exports=layout;
