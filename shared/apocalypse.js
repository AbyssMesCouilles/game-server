// Les axes des convois restent libres. Les emprises et hauteurs pilotent à la fois
// les collisions, les parcours sur les toits et la génération du décor.
const blocks=[
 [-53,-54,10,14,"URGENCES"],[-57,-19,8,20,"HÔTEL"],[-54,18,10,7,"CINÉMA"],[-49,55,7,4,"GARAGE"],
 [-17,-57,9,6,"POSTE"],[-18,-19,7,10,"RADIO 88"],[-19,19,7,6,"SILO"],[-17,55,8,13,"PHARMACIE"],
 [18,-54,9,8,"DÉPÔT"],[20,-18,7,5,"POLICE"],[18,20,7,8,"ABRI 03"],[21,52,6,4,"CAFÉ"],
 [55,-51,9,5,"MÉTRO"],[53,-19,9,17,"DEPT 9"],[60,19,8,11,"HALL"],[54,54,10,14,"ARCHIVES"]
].map(([x,z,r,h,sign])=>({x,z,r,h,sign}));
// Quatre galeries rejoignent une salle commune. L'axe latéral est décalé des vans.
const vault={floor:-4.5,side:6,half:2.45,hub:10,start:18,end:29,steps:18};
const mouths=[[1,0],[0,1],[-1,0],[0,-1]].map(([u,v])=>({
 u,v,at:(a,b=vault.side)=>[a*u-b*v,a*v+b*u],along:(x,z)=>x*u+z*v,cross:(x,z)=>z*u-x*v
}));
function passage(x,z){
 return mouths.find(m=>m.along(x,z)>vault.hub && Math.abs(m.cross(x,z)-vault.side)<vault.half+.4);
}
const poles=[[-8.6,-10.2,6.1],[11,7.7,5.2],[-9.25,11.8,6.6],[9,-9.2,5.65]];
const sites=[
 ["med",6,5,"Tourelle médicale",160],["radio",-6,5,"Radio de ravitaillement",100],
 ["grid",0,-8,"Générateur haute tension",120],
 ["depot",-35,0,"Fourgon de secours",0],["depot",35,0,"Camion postal",0],
 ["depot",0,-34,"Ambulance",0],["depot",0,34,"Caisse militaire",0],
 ["depot",36,36,"Cartons du marché",0],["depot",-36,-36,"Garage",0],
 ["depot",36,-36,"Matériel de chantier",0],["depot",-36,36,"Conteneur militaire",0],
 ["depot",-7,-6,"Reliquaire",0,-4.5],["depot",7,6,"Réserve de la crypte",0,-4.5],
 ["depot",-54,18,"Cache sur le toit",0,9],["depot",18,-54,"Cache sur le toit",0,5],
 ["depot",54,54,"Cache sur le toit",0,7]
].map(([kind,x,z,name,cost,y])=>({kind,x,z,name,cost,y:y<0?y:y?blocks.find(b=>b.x===x&&b.z===z).h:0}));
const specials=[
 // id, nom, silhouette, santé, vitesse, attaque, portée
 ["mime","Le Mime","walker",105,3,14,1.3],
 ["thief","Le Voleur","sprinter",80,4.8,6,1.2],
 ["butcher","Le Boucher","bullie",310,2.15,24,1.65],
 ["shield","Le Bouclier","armored",220,1.9,18,1.5],
 ["suicide","Le Suicideur","bloater",105,4.3,54,1],
 ["pitcher","Le Lanceur","giant",320,2.3,26,1.8],
 ["saboteur","Le Mécanicien","walker",155,3.7,15,1.4],
 ["parasite","Le Parasite","brood",48,4.1,5,1.1],
 ["twin","Le Frère siamois","starved",130,2.9,12,1.35],
 ["gourmet","Le Gastronomique","bloater",260,2.1,21,1.55],
 ["drummer","Le Batteur","screamer",190,2.6,13,1.5],
 ["faker","Le Faux mort","walker",145,2.8,19,1.3],
 ["clever","Le Stratège","sprinter",95,4.8,11,1.2],
 ["crusher","Le Compacteur","giant",2100,2.25,38,2.4],
 ["director","Madame la Directrice","mother",1550,2.6,27,1.95],
 ["colossus","Le Colosse ambulant","boss",2700,2,33,2.6]
];
const types=specials.map(([id,name,model,hp,speed,dmg,reach],i)=>{
 const boss=i>=13,heavy=boss||model==="giant"||model==="bullie";
 return {id,name,model,city:true,hp,speed,dmg,reach,boss,heavy,cd:boss?2100:1450,wind:heavy?550:370,
 score:boss?900:95,scrap:boss?190:22,xp:boss?100:13,r:heavy ? .76:.45,h:model==="brood" ? .92:heavy?2.6:1.82,
 barDps:heavy?50:19,boom:id==="suicide",thrower:id==="pitcher",armor:id==="shield" ? .16 : 0,limbs:heavy?2:1};
});
const byId=Object.fromEntries(types.map(t=>[t.id,t]));
function wave(n){
 const total=Math.min(72,14+n*4), counts={};
 const add=k=>counts[k]=(counts[k]||0)+1;
 for(let i=0;i<total;i++){
   if(i%6===0)add(["walker","sprinter","archer","starved","rider","bullie"][(n+i/6)%6]);
   else add(types[(i*5+n*3+Math.floor(i/13))%13].id);
 }
 if(n%3===0)add(types[13+(n/3-1)%3].id);
 return counts;
}
// Le même trajet sert au serveur et aux modèles, sans envoyer de positions par image.
function vanRoute(lane,side,depth,t){
 const q=Math.min(1,Math.max(0,t)), along=76-(76-depth)*(1-(1-q)**1.45);
 const cross=side*(Math.sin(q*7)*3.9+Math.sin(q*13)*1.5)*Math.sin(q*Math.PI);
 const c=[0,1,0,-1][lane],s=[-1,0,1,0][lane];
 return [c*along-s*cross,s*along+c*cross];
}
// Les coûts et portées affichés sont ceux employés par la simulation.
const cacheReward=s=>s.y?250:120, repairCost=40;
const stationStats=[
  [ {radius:12,power:7}, {radius:15,power:10}, {radius:18,power:14} ],
  [ {wear:65,rarity:2}, {wear:45,rarity:2}, {wear:30,rarity:3} ],
  [ {radius:9,power:26}, {radius:11,power:36}, {radius:14,power:48} ]
];
const upgradeCost=[180,320];
const maxHealth=(tier,skill)=>300+150*tier+90*skill;
module.exports={cacheReward,repairCost,stationStats,upgradeCost,maxHealth,poles,vault,mouths,passage,blocks,sites,types,byId,wave,vanRoute};
