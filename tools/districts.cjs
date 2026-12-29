// node tools/districts.cjs — génération déterministe des quartiers. Unités en mètres.
const fs=require("node:fs"),city=require("../shared/apocalypse");
let m;
function start(id,name,desc,half,theme={}){
 m={id,name,desc,half,wall:{height:4,thick:1},theme:{fog:"9da8b3",fogNear:55,fogFar:215,sun:2.2,sunAz:137,sunElev:32,groundMat:"asphalt",outside:"city",noPoles:true,...theme}};
 for(const key of "containers crates barriers barrels boxes decor holes spawns spots lights ladders npcRoutes beds shelters doors propsGrab".split(" "))m[key]=[];
}
function end(){
 m.pickupCount=Math.min(40,Math.ceil(m.spots.length*.64));
 fs.writeFileSync(__dirname+"/../public/data/maps/"+m.id+".json",JSON.stringify(m,(k,v)=>typeof v==="number"?+v.toFixed(3):v)+"\n");
}
function box(x,y,z,w,h,d,color,look="paint",solid=true,extra={}){
 const b={look,color,min:[x-w/2,y,z-d/2],max:[x+w/2,y+h,z+d/2],...extra};
 if(solid) Object.assign(b,{mat:look==="wood"?"wood":look==="brick"?"concrete":"metal",climbable:true});
 (solid?m.boxes:m.decor).push(b);return b;
}
const art=(x,y,z,w,h,d,color,look,extra)=>box(x,y,z,w,h,d,color,look,false,extra);
const cyl=(x,y,z,r,h,color,r2=r,look="paint",seg=12)=>m.decor.push({type:"cyl",x,z,y0:y,y1:y+h,r,r2,seg,look,color});
const bulb=(x,y,z,r,color)=>m.decor.push({type:"sphere",x,y,z,r,look:"light",color});
const sign=(text,x,y,z,w,h,color="192435")=>art(x,y,z,w,h,.09,color,"sign",{text});
const prop=(k,x,z,y=0)=>m.propsGrab.push({k,x,y,z});
const spot=(x,z,y=0)=>m.spots.push([x,y+.04,z]);
function spawn(x,z,y=0){m.spawns.push([x,y,z]);spot(x+1,z,y)}
function ladder(x,z,y,nx=0,nz=1){m.ladders.push({x,z,nx,nz,y0:0,y1:y})}
function counter(x,z,w,c){box(x,0,z,w,1,1,c,"wood");box(x,1,z,w+.2,.1,1.25,"dcc9a9");spot(x,z,1.1)}
function propSet(x,z){["breadstick","chair","crt","extinguisher"].forEach((k,i)=>prop(k,x+i*2,z))}
const colors=["f05c45","57bbc2","ffb532","8d62aa","5fb77c","ec5974"];
start("apocalypse","Apocalypse","La ville morte • décombres, toits et catacombes",82,{
 sun:1.58,sunColor:"eee6da",sunAz:117,sunElev:21,skyColor:"a5adb0",fog:"a5adb0",fogNear:14,fogFar:83,
 hemi:2.65,hemiSky:"dde4e8",hemiGround:"b6b2aa",envIntensity:.16,ground:"asphaltRuin",groundTint:"d6d7d6",wall:"ruin",outside:"waste",
 noVariants:["night","snow","cycle","storm"]
});
m.mode="decharge";
for(const x of [-5,-2,2,5])spawn(x,10);
require("./ruins.cjs")({city,m,box,art,cyl,sign,ladder,prop});
end();
function finish(){require("./district-details.cjs")({m,art,cyl,colors});end()}
start("casino","Casino","Le Grand Minuit • tables, machines, balcon et salle des coffres",36,{skyColor:"241632",fog:"35223f",outside:"interior",ground:"tile",groundTint:"882342",wall:"woodDark",sun:1.5,hemi:1.65});
for(const s of [-1,1]){
 for(let z=-26;z<=26;z+=13){
   const x=s*14;
   box(x,0,z,6,.9,3.5,"694626","wood");
   box(x,.9,z,6.3,.16,3.8,"197554");
   cyl(x,1.06,z,1.2,.09,"eabd69");cyl(x,1.15,z,.98,.08,"521635");
   for(let i=0;i<12;i++)art(x+Math.cos(i*Math.PI/6)*.84,1.23,z+Math.sin(i*Math.PI/6)*.84,.21,.04,.21,i%2?"080e1c":"fc3833");
   for(let k=-1;k<=1;k++)cyl(x+2*k,0,z+2.55,.4,.7,"e2b464",.34);
   spot(x,z,1.24);spawn(s*23,z);
 }
 for(let i=-10;i<=10;i++){
   const x=s*30,z=i*3;
   box(x,0,z,2,2.3,1.9,"282441","metalSheet");
   art(x-s,1,z,.14,.95,1.6,colors[(10+i)%6],"light");
   for(let j=-1;j<=1;j++)art(x-s*1.08,1.3,z+j*.42,.1,.34,.29,"fff0c5");
   bulb(x,2.5,z,.3,"ffe184");
 }
 box(s*26,4,0,9,.38,65,"654535","wood");ladder(s*21.5,-22,4.38,-s,0);ladder(s*21.5,22,4.38,-s,0);
 for(let z=-25;z<=25;z+=10)spot(s*26,z,4.38);
 for(let z=-21;z<22;z+=14){box(s*6,0,z,1,8,1,"bd8f48");cyl(s*6,7,z,1.5,1,"f8c953",1.9)}
 box(s*6,0,-28,1,5,13,"594449","metalSheet");
}
box(0,0,-22,6,3.6,.8,"666e7c","metalSheet");
sign("GRAND MINUIT",0,4,-22,12,2,"941139");
for(let x=-4;x<5;x+=2)for(let z=-32;z<-25;z+=2){art(x,0,z,1,.43,.78,"ffbc43");spot(x,z,.46)}
counter(0,27,10,"862738");propSet(-3,24);finish();
start("funfair","Parc d’attractions","La fête des lucioles • grande roue, carrousel et baraques de tir",48,{sunElev:31,skyColor:"b69ac2",fog:"bf9dbd",fogNear:56,fogFar:143,outside:"trees",ground:"tile",groundTint:"c58872",wall:"wood",hemi:1.85});
for(const s of [-1,1])for(let z=-35;z<=35;z+=14){
 const x=s*29,c=colors[(35+z)/14];
 box(x,0,z-3,10,3.25,.32,c,"wood");
 for(let k of [-1,1])box(x+k*4.7,0,z, .28,3.4,6,c,"wood");
 counter(x,z+2.7,7,c);
 for(let i=-5;i<=5;i++)art(x+i,3.35,z,1,.22,7,i%2?c:"fff3cb");
 for(let i=-3;i<=3;i++)bulb(x+i,1.7,z-2,.32,colors[i+3]||c);
 spawn(s*40,z);spot(s*20,z);prop("chair",x,z+5)
}
for(let x of [-11,11])box(x,0,-24,2,16,2,"228994");
art(0,14,-24,22,.8,1,"f5ba41");
for(let i=0;i<20;i++){
 const a=i*Math.PI/10,x=Math.cos(a)*14,y=16+Math.sin(a)*14;
 art(x*.5,16+(y-16)*.5,-24,14,.19,.3,"ffdb83","paint",{rotZ:Math.atan2(y-16,x)});
 const mid=a+Math.PI/20;
 art(Math.cos(mid)*13.83,15.87+Math.sin(mid)*13.83,-24,4.42,.26,.42,"a8c5dc","paint",{rotZ:mid+Math.PI/2});
 bulb(x,y,-24,.42,colors[i%6]);art(x,y-1,-24,2.5,1.75,2,colors[i%6]);
}
box(0,0,14,3,6,3,"ffd168");cyl(0,5,14,9,4,"cf284a",.3);
for(let i=0;i<12;i++){const x=6*Math.cos(i*Math.PI/6),z=14+6*Math.sin(i*Math.PI/6);box(x,0,z,.16,5,.16,"f6cb7b");art(x,.85,z,1.7,.75,.7,colors[i%6]);art(x+.62,1.42,z,.7,.65,.6,colors[i%6]);spot(x+1,z)}
propSet(-3,2);finish();
function retail(maze){
 start(maze?"nordik":"market",maze?"NORDIK · Labyrinthe":"Supermarché",maze?"Mobilier, cuisines et parcours fléché dans un entrepôt géant":"Rayons frais, caisses et réserve",maze?64:42,{wall:"tile",outside:"interior",ground:"tile",groundTint:maze?"d3c6ae":"c2cdcf",hemi:2.1,skyColor:"dce9f3",fog:"dce9f3"});
 const n=maze?5:3;
 for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
   const x=i*11,z=j*10,k=(i+n)*11+j+n,c=colors[k%6];
   if(!maze){
     if(!j){counter(x,0,5,c);art(x+2,1.1,0,1,.65,.5,"283440");prop("extinguisher",x,-1.5);continue}
     box(x,0,z,2,2.35,7,"b9bdc0","metalSheet");
     for(let h=0;h<4;h++)for(let u=-3;u<=3;u++)art(x, h*.58+.09,z+u,2.16,.44,.86,colors[(k+h+u+6)%6]);
     sign(["FRAIS","PAIN","ÉPICERIE","BOISSONS","FRUITS","SURGELÉS"][k%6],x,2.45,z+3.5,3.6,.7,"247268");
     if(j===1)prop("breadstick",x+2,z);
   }else{
     const flip=((k*17+k*k*3)%13)<6;
     box(x,0,z,flip?9:.35,3.4,flip ? .35:8.6,k%5?"efdca9":"21579d","wood");
     art(x+2,.015,z+2,3.7,.035,3.4,c);
     if(k%3===0){
       box(x+2,0,z+2,3,.58,1.4,c);box(x+2,.58,z+1.45,3,.75,.32,c);
       for(let dx of [-1.4,1.4])art(x+2+dx,.55,z+2,.34,.42,1.42,c);
     }else{box(x+2,0,z+2,2,.8,1.4,"c19264","wood");art(x+2,.8,z+2,2.45,.15,1.9,"efe6cf")}
     if(k%10===0)prop("chair",x+1,z+4);
     if(k%7===0)prop("crt",x+3,z+4);
     if(i%2===0)sign("→ "+(k+1),x,3.5,z,3,.86,"2057ac");
   }
   if((i+j)%3===0)spawn(x-3,z+2);else spot(x-3,z+2);
   if(!(k%4))art(x,6,z,7,.12,.42,"faf9ef","light");
 }
 sign(maze?"NORDIK":"MARKET",0,5,-m.half+1,18,4,maze?"1957ac":"127350");
 propSet(-3,m.half-2);finish()
}
retail(false);retail(true);
start("tokyo","Toits de Tokyo","Néons, ponts suspendus et rooftops sous la pluie",51,{rain:"light",outside:"neon",skyColor:"1b1739",fog:"493e67",fogFar:164,sun:1.32,hemi:1.96,groundTint:"24233c",hideWalls:true});
for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
 const x=i*32,z=j*32,h=12,k=3*(i+1)+j+1,c=colors[k%6];
 box(x,0,z,23,h,23,"464868","tile");
 for(let s of [-1,1]){
   for(let a=1;a<12;a+=2){
     art(x,a,z+s*11.5,22,.72,.11,c,"light");art(x+s*11.5,a,z,.11,.72,22,"76bcfa","light");
   }
   ladder(x,z+s*11.5,h,0,s);art(x+8*s,h,z+7,.1,6,.1,"537697");
 }
 box(x,h,z,6,2.3,5,"675a7a","metalSheet");
 for(let u of [-2,2])cyl(x+u,h+2.3,z,.74,.3,"2a273f");
 sign(["東京","ネオン","新宿","夜空","TOKYO","渋谷","ラーメン","光","ホテル"][k],x,h+3,z,9,2.6,"761570");
 art(x,h+2.9,z,10,.1,.2,c,"light");
 if(i<1)box(x+16,h-.3,z+5,9,.3,3,"748599","metalSheet");
 if(j<1)box(x-5,h-.3,z+16,3,.3,9,"748599","metalSheet");
 spawn(x+6,z+6,h);spawn(x-6,z-6,h);spot(x+6,z-6,h);
 prop("extinguisher",x+4,z,h);prop("crt",x-4,z,h);
}
finish();
