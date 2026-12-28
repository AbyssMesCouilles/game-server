// Minuit Bis. Les plans, le déplacement et les faisceaux ont la même horloge sur le client et le serveur.
const FLOORS = [
  ["La réception",1,0,24,"Pose un écho sur la dalle, puis laisse-le ouvrir la grille au tour suivant."],
  ["Billetterie",1,1,22,"La lumière rouge te ramène au départ. Traverse-la en pleine esquive."],
  ["Les jumeaux",2,0,23,"Deux dalles. Fais-les tenir par deux échos ou répartis les rôles."],
  ["Galerie des miroirs",2,2,23,"Une paire de portes violettes relie les ailes du musée."],
  ["Le grand salon",2,2,20,"Les faisceaux suivent le rythme de l’horloge. Lis leur trajectoire."],
  ["Les réserves",3,1,23,"Un troisième verrou protège les réserves. Cherche les trois lettres."],
  ["Service de nuit",3,2,20,"Tes échos doivent d’abord refaire le trajet enregistré."],
  ["Les archives",3,3,22,"Une esquive bien placée te permet de traverser une barrière rouge."],
  ["Gare fantôme",3,3,19,"Coupe par les portails pour gagner du temps sur les longues traversées."],
  ["La salle des cartes",4,2,21,"Chaque aile cache sa propre dalle. Rassemble les trois éclats en chemin."],
  ["La tour de verre",4,3,20,"Repère la fenêtre entre les deux balayages avant de sortir le diamant."],
  ["Le douzième coup",4,4,18,"Quatre échos, quatre gardiens. Le dernier trajet est le tien."]
].map(([name,pads,beams,seconds,hint],idx)=>({id:idx+1,name,pads,beams,seconds,hint}));
const VARIANTS = [
  ["album","Les douze coups","12 casses à découvrir, trois étoiles par salle."],
  ["daily","Casse du jour","Un plan commun renouvelé à minuit UTC. Un seul outil pour tous."],
  ["endless","L’ascenseur","Monte sans fin avec trois vies. Choisis un avantage entre les étages."],
  ["silent","Silence absolu","Zéro droit à l’erreur. Un seul faisceau touché et c’est terminé."]
].map(([id,name,desc])=>({id,name,desc}));
const TOOLS=[
  ["dash","Pas de côté","Esquive longue. Traverse les faisceaux.",0],
  ["freeze","Arrêt sur image","Fige tous les faisceaux pendant 2,4 s.",2],
  ["ward","Porte-bonheur","Absorbe un contact avec la lumière à chaque boucle.",5],
  ["phase","Hors champ","Traverse la lumière pendant 1,6 s, sans bondir.",9]
].map(([id,name,desc,stars])=>({id,name,desc,stars}));
const BONUSES=[
  ["time","Seconde chance","+2 s par boucle"],
  ["tempo","Allure légère","+8 % de vitesse"],
  ["life","Ascenseur de secours","Récupère une vie"],
  ["recharge","Remontoir","Outil rechargé 15 % plus vite"]
].map(([id,name,desc])=>({id,name,desc}));
const today=()=>Math.floor(Date.now()/86400000);
const stars=data=>FLOORS.reduce((s,f)=>s+(data?.best?.[f.id]?.stars||0),0);
const openFloor=data=>Math.min(FLOORS.length,1+(data?.cleared||0));
const campaign=mode=>mode==="album"||mode==="silent";
const clock=(mode,idx=1,day=today(),run=0)=>{
  const level=mode==="daily"?4+((day*37)%8):mode==="endless"?Math.min(12,idx+1):idx;
  const floor=FLOORS[level-1]||FLOORS[0];
  const seed=mode==="daily"?day:mode==="endless"?run+idx*73:level*431;
  const random=(()=>{let a=(seed^0x55ef1023)>>>0;return ()=>((a=(Math.imul(1664525,a)+1013904223)>>>0)/4294967296)})();
  const shuffle=list=>{for(let i=list.length-1;i>0;--i){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}return list};
  const pads=shuffle([[-9.7,-4.8],[9.7,4.8],[-9.7,4.8],[9.7,-4.8]]).slice(0,floor.pads);
  const walls=[[-2.48,-5.75,.46,3.5],[2.48,-5.75,.46,3.5],[-1.98,-4,1.44,.48],[1.98,-4,1.44,.48]];
  const blocks=[],add=(x,z,w,h)=>{walls.push([x,z,w,h]);blocks.push([x,z,w,h])};
  // L'allée centrale et le passage horizontal sont toujours libres. Chaque alcôve
  // est ouverte sur au moins deux côtés, quelles que soient les permutations.
  for(const s of [-1,1])for(const t of [-1,1]){
    const kind=level===1?0:Math.floor(random()*4);
    if(!kind)add(s*6.7,t*3.9,1.3,3.8);
    if(kind===1){add(s*5.4,t*2.65,3.8,1.1);add(s*7.3,t*5.5,1.15,1.8)}
    if(kind===2){add(s*4.55,t*5.05,1.25,3.8);add(s*8,t*2.05,2.35,.85)}
    if(kind===3){add(s*6,t*5.8,3.3,1.13);add(s*5.9,t*2.7,1.25,1.55)}
  }
  const stations=shuffle([[-1,-1],[1,1],[-1,1],[1,-1]]);
  if(level===2)stations[0]=pads[0].map(Math.sign);
  const beams=stations.slice(0,floor.beams).map(([s,t],i)=>[s,t,random()*6.28,.92+level*.046+random()*.28+(mode==="endless"?Math.min(.65,idx*.015):0)]);
  const portals=level>=4?[[stations[0][0]*10.75,0],[-stations[0][0]*10.75,0]]:[];
  const shards=shuffle([[-10.4,1.7],[10.4,-1.7],[3.46,-6.48],[-3.46,6.48],[-4.4,0],[4.4,0],[-3.46,-6.48],[3.46,6.48]]).slice(0,3);
  return {mode,idx,day,seed,level,name:floor.name,hint:floor.hint,seconds:floor.seconds+(mode==="silent"?-3:0),
    loops:pads.length+(mode==="silent"?1:mode==="endless"?2:3),pads,beams,portals,shards,walls,blocks,
    spawn:[0,5.95],vault:[0,-5.85],gate:[0,-4,2.65,.5],theme:(seed+level)%3};
};
const STEP=1/30, R=.32;
const between=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const near=(x,z,point,d=1)=> (x-point[0])**2+(z-point[1])**2<=d*d;
const beamAt=([s,t,phase,speed],time)=>[s*(6.55+Math.sin(phase+speed*time)*1.7),t*3.6,2.75];
function move(p,dx,dz,L,opened){
  let x=between(p.x+dx,-11.55,11.55),z=p.z;
  const count=L.walls.length+(opened?0:1);
  for(let i=0;i<count;i++){
    const [cx,cz,w,d]=L.walls[i]||L.gate;
    if(Math.abs(x-cx)<w*.5+R && Math.abs(z-cz)<d*.5+R-.0001)x=cx+(p.x<cx?-1:1)*(w*.5+R);
  }
  z=between(z+dz,-7.03,7.03);
  for(let i=0;i<count;i++){
    const [cx,cz,w,d]=L.walls[i]||L.gate;
    if(Math.abs(x-cx)<w*.5+R-.0001&&Math.abs(z-cz)<d*.5+R)z=cz+(p.z<cz?-1:1)*(d*.5+R);
  }
  p.x=x;p.z=z;
}
function point(path,time){
  const i=Math.min(path.length/2-1,Math.max(0,time*Math.max(10,(path.length/2-1)/6))),a=Math.floor(i)*2,b=Math.min(a+2,path.length-2),f=i%1;
  return [(path[a]+(path[b]-path[a])*f)*.01,(path[a+1]+(path[b+1]-path[a+1])*f)*.01];
}
// Préversion : aucune salle ni invitation tant que le mode n’est pas publié.
const OPEN=false;
module.exports={OPEN,FLOORS,VARIANTS,TOOLS,BONUSES,clock,stars,openFloor,campaign,today,near,STEP,R,beamAt,move,point};

