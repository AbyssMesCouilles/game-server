// Trois plans indépendants de la saison Ciel de sucre. Les repères (x,z)
// décrivent le centre en plan, y le dessous. Jeu et serveur lisent les mêmes
// boîtes. Les accessoires amovibles restent des meubles, pas du butin.
// Génération sélective : node tools/sky-districts.cjs [aeropostale|roseraie|cascades]
const fs=require("node:fs"),path=require("node:path");
const S=Math.sin,C=Math.cos,PI=Math.PI,tau=2*PI,both=[-1,1];
const pearl="fff3dd",snow="ffffff",candy="eb6d99",berry="bc416f",blush="ffc3d7",
      teal="248da1",sea="42cfc8",navy="244560",foam="b9f5ee",honey="ffc653",bronze="b27742",
      oak="c28653",moss="447e67",leaf="6bbd7b",lime="bbdc72",lilac="ad98dc",milk="fffbee";
const round=n=>Math.round(n*1000)/1000;

function district(id,name,desc,H,tint){
 const m={id,name,desc,half:H,wall:{height:2.4,thick:.64},theme:{
   wall:"porcelain",outside:"sugar",ground:"tile",groundTint:tint,groundMat:"concrete",
   fog:"ebdff4",fogNear:64,fogFar:214,sun:2.36,sunColor:"fff2d8",sunAz:134,sunElev:38,
   hemi:1.78,hemiSky:"e1f4ff",hemiGround:"ffc8bc",envIntensity:.45,noPoles:true,
   turbidity:3.5,rayleigh:1.43,sugar:true
 }};
 for(const key of "boxes decor spawns spots holes ladders crates barrels barriers containers doors npcRoutes beds shelters lights propsGrab".split(" "))m[key]=[];
 const raw=(x,y,z,w,h,d,color,look,other)=>({min:[x-w/2,y,z-d/2],max:[x+w/2,y+h,z+d/2],look,color,...other});
 function solid(x,y,z,w,h,d,color=pearl,look="porcelain",mat="concrete",climbable=true){
   m.boxes.push(raw(x,y,z,w,h,d,color,look,{mat,climbable}));
 }
 function art(x,y,z,w,h,d,color=pearl,look="paint",rotY=0,rotZ=0,rotX=0){
   const e=raw(x,y,z,w,h,d,color,look);
   if(rotY)e.rotY=rotY;if(rotZ)e.rotZ=rotZ;if(rotX)e.rotX=rotX;
   m.decor.push(e);
 }
 const orb=(x,y,z,rx,ry,rz,color,look="paint",yaw=0)=>m.decor.push({type:"sphere",x,y,z,r:1,sx:rx,sy:ry,sz:rz,look,color,...(yaw?{rotY:yaw}:{})});
 const cyl=(x,y,z,r,h,color,r2=r,seg=12,look="paint")=>m.decor.push({type:"cyl",x,y0:y,y1:y+h,z,r,r2,color,seg,look});
 const mark=(text,x,y,z,w,h,color,yaw=0)=>m.decor.push(raw(x,y,z,w,h,.08,color,"sign",{text,...(yaw?{rotY:yaw}:{})}));
 const spawn=(x,z,y=0)=>m.spawns.push([x,y,z]);
 const loot=(x,z,y=0)=>m.spots.push([x,y+.04,z]);
 const ladder=(x,z,y1,nx,nz,y0=0)=>m.ladders.push({x,z,nx,nz,y0,y1});
 const prop=(k,x,z,y=0)=>m.propsGrab.push({k,x,y,z});
 const crate=(x,z,lvl=0)=>m.crates.push({id:"c"+m.crates.length,x,z,lvl});
 const drum=(x,z,y=0)=>m.barrels.push({id:"g"+m.barrels.length,x,z,y});
 const road=(x,z,w,d,c,y=0)=>art(x,y+.003,z,w,.012,d,c);
 function beam([x,y,z],[a,b,c],h,col,d=h,look="paint"){
   const u=a-x,v=b-y,t=c-z;
   art((x+a)/2,(y+b-h)/2,(z+c)/2,Math.hypot(u,v,t)+.015,h,d,col,look,Math.atan2(-t,u),Math.atan2(v,Math.hypot(u,t)));
 }
 function ring(x,y,z,r,w,h,c,n=28,look="paint"){
   for(let i=0;i<n;i++){
     const a=tau*i/n;
     art(x+r*C(a),y,z+r*S(a),w,h,2*r*Math.tan(PI/n)+.009,c,look,-a);
   }
 }
 function arc(x,y,z,r,rise,t,color,yaw=0,n=16){
   const at=a=>[x+r*C(a)*C(yaw),y+rise*S(a),z-r*C(a)*S(yaw)];
   for(let i=0;i<n;i++)beam(at(i*PI/n),at((i+1)*PI/n),t,color,t);
 }
 // Un seul sens de progression par volée. Une contremarche de 25 cm
 // respecte le pas du joueur et les petites foulées des PNJ.
 function stairs(x,z,y,dx,dz,width,rise,len,color=pearl){
   const count=Math.ceil(rise/.25),step=len/count;
   for(let k=0;k<count;k++){
     const a=(k+.5)*step,height=(k+1)*rise/count;
     solid(x+dx*a,y,z+dz*a,dx?step:width,height,dz?step:width,color,"porcelain","concrete",false);
     if(!k||!(k%4)||k===count-1)art(x+dx*(a-step*.36),y+height,z+dz*(a-step*.36),dx?.063:width,.012,dz?.063:width,honey);
   }
   for(const s of both)beam([x+dz*s*(width*.5-.06),y+.12,z+dx*s*(width*.5-.06)],
     [x+dx*len+dz*s*(width*.5-.06),y+rise+.12,z+dz*len+dx*s*(width*.5-.06)],.112,teal);
 }
 function pillar(x,z,y,h,width=.75,accent=teal){
   solid(x,y,z,width,h,width,pearl,"porcelain","concrete",false);
   for(const [dy,d,c] of [[0,.28,accent],[.28,.09,honey],[h-.31,.09,honey],[h-.22,.22,accent]])
     art(x,y+dy,z,width+.19,d,width+.19,c);
 }
 function pane(x,z,y,w,h,yaw=false){
   solid(x,y,z,yaw?.09:w,h,yaw?w:.09,"bddceb","glass","glass",false);
   const dx=yaw?0:1,dz=yaw?1:0;
   for(let s of both)art(x+s*dx*w*.5,y,z+s*dz*w*.5,.135,h,.135,teal);
   art(x,y+h-.066,z,yaw?.17:w,.08,yaw?w:.17,honey);
 }
 function tree(x,z,y,size=1,pink=false){
   // La couronne commence à trois mètres : ni le joueur ni sa caméra, qui le suit de dos, ne passent dans le feuillage.
   const low=Math.max(4.35*size,3.05+1.23*size);
   solid(x,y,z,size*.42,low,size*.42,"a67c5b","paint","wood",false);
   cyl(x,y,z,size*.46,.26*size,"c99a72",size*.3,10);
   for(let i=0;i<5;i++){
     const a=i*tau/5+x*.5,b=low+.31*size*(1+C(a*2+z)),t=x+C(a)*1.06*size,v=z+S(a)*1.06*size;
     beam([x,y+low-1.6*size,z],[t,y+b,v],.168*size,oak);
     orb(t,y+b,v,1.49*size,1.23*size,1.34*size,pink?[blush,"ff93bc","ffe2ed"][i%3]:["5fa889",leaf,"84c994"][i%3],"leaves",a);
     m.decor.at(-1).detail=2;
   }
   orb(x,y+low+1.12*size,z,1.79*size,1.55*size,1.72*size,pink?"ffcadf":"98d687","leaves");
   m.decor.at(-1).detail=2;
 }
 function planter(x,z,y,w,d,rose=false,h=1.12){
   solid(x,y,z,w,h,d,rose?"f2c3b9":"e5dac2","porcelain");
   art(x,y+h-.17,z,w+.06,.12,d+.06,pearl);
   art(x,y+h-.04,z,w-.07,.09,d-.07,moss);
   const n=Math.max(1,Math.ceil(Math.max(w,d)/1.4));
   for(let k=0;k<n;k++){
     const u=(k+.5)/n-.5,X=x+(w>d?u*w:0),Z=z+(d>=w?u*d:0);
     orb(X,y+h+.11,Z,.89,.46,.8,k%2?leaf:moss);
     if(rose||k%2===0)orb(X+.27,y+h+.51,Z,.23,.18,.22,rose?(k%2?candy:blush):honey);
   }
 }
 // Les rambardes extérieures prolongent la collision d'enceinte de la carte,
 // sans couvrir les repères de la zone réduite.
 function edge(c){
   for(let j=0;j<4;j++){
     const a=j*PI/2,p=H+.22;
     // Limite invisible au-dessus de l'enceinte : personne ne sort par un toit ou une terrasse haute. Les balles passent.
     m.boxes.push(raw(S(a)*(H+.32),0,C(a)*(H+.32),Math.abs(C(a))*2*H+.64,40,Math.abs(S(a))*2*H+.64,pearl,"porcelain",{mat:"concrete",climbable:false,pass:true,hidden:true}));
     for(let y of [.33,1.96,2.38])art(S(a)*p,y,C(a)*p,H*2,.13,.66,y===1.96?honey:c,"paint",a);
     for(let k=-H+4;k<H;k+=8){
       const x=C(a)*k+S(a)*H,z=C(a)*H-S(a)*k;
       art(x,0,z,.47,2.66,.47,c);cyl(x,2.65,z,.26,.21,pearl,.22,8,"light");
     }
   }
 }
 // ---- Mobilier de couvert, commun aux trois quartiers ----
 // Chariot à bagages : caisse pleine à hauteur de poitrine, ridelles et roues.
 function cart(x,z,along,color,y=0){
   const at=(a,b)=>along?[x+b,z+a]:[x+a,z+b],box=(f,a,h,b,w,t,d,...o)=>{const [X,Z]=at(a,b);f(X,y+h,Z,along?d:w,t,along?w:d,...o)};
   box(solid,0,0,0,3.3,1.32,1.75,color,"paint","metal");
   box(art,0,1.32,0,3.42,.09,1.87,honey);box(art,0,.28,0,3.36,.1,1.81,pearl);
   for(const [a,c,h] of [[-1.02,blush,.52],[.02,foam,.7],[1.03,milk,.44]])box(art,a,1.4,.05*a,.92,h,1.24,c);
   for(const a of both)for(const b of both){const [X,Z]=at(a*1.1,b*.86);m.decor.push({type:"cyl",x:X,y:y+.24,z:Z,r:.24,len:.17,axis:along?"x":"z",seg:12,look:"rubber",color:"27323d"})}
   box(art,1.95,.2,0,.7,.09,.13,navy);
 }
 // Nacelle amarrée : on se cache derrière le panier, le ballon reste haut.
 function balloon(x,z,y,c,c2,k=1){
   solid(x,y,z,2.1,1.16,2.1,"d9a878","paint","wood");
   art(x,y+1.14,z,2.24,.13,2.24,c);
   for(const s of both)for(const t of both){
     beam([x+s*.95,y+1.2,z+t*.95],[x+s*1.28*k,y+4.9*k,z+t*1.28*k],.055,navy);
     cyl(x+s*1.12,y+.38,z+t*1.12,.2,.52,c2,.2,8);
   }
   cyl(x,y+4.72*k,z,1.18*k,1.72*k,c,2.42*k,16);
   orb(x,y+8.1*k,z,3.05*k,3.15*k,3.05*k,milk);m.decor.at(-1).detail=3;
   ring(x,y+7.86*k,z,3.03*k,.12,.52*k,c,24);
   ring(x,y+6.44*k,z,2.46*k,.12,.16*k,honey,20);
   for(let i=0;i<8;i++){const a=tau*i/8;let p=null;for(let j=0;j<=6;j++){const b=-.28+j*.3,q=[x+3.08*k*C(b)*C(a),y+(8.1+3.18*S(b))*k,z+3.08*k*C(b)*S(a)];if(p)beam(p,q,.2*k,i%2?c:c2);p=q}}
   cyl(x,y+11.15*k,z,.5*k,.22*k,honey,.3*k,10);
 }
 // Avion de voltige posé sur la piste, hélice au repos. Fuselage et ailes servent d'abri.
 function plane(x,z,t,c){
   solid(x,.42,z,1.5,1.3,6.2,c,"paint","metal");
   art(x,1.72,z+t*.3,1.18,.4,1.9,"b9edf5");art(x,1.72,z-t*1.5,1.02,.24,1.7,c);
   for(const [y,w] of [[.62,8.6],[2.34,8.2]]){art(x,y,z+t*1.1,w,.13,1.5,y<1?honey:milk);art(x,y+.13,z+t*1.1,w-.5,.02,.5,c)}
   for(const s of both){beam([x+s*3.2,.7,z+t*.7],[x+s*3.2,2.4,z+t*.7],.08,navy);beam([x+s*3.2,.7,z+t*1.6],[x+s*3.2,2.4,z+t*1.6],.08,navy);beam([x+s*.6,1.6,z+t*1.1],[x+s*.9,2.4,z+t*1.1],.08,navy);
     m.decor.push({type:"cyl",x:x+s*.92,y:.36,z:z+t*1.7,r:.36,len:.2,axis:"x",seg:14,look:"rubber",color:"27323d"})}
   m.boxes.push(raw(x,.42,z+t*1.1,8.4,.52,1.4,c,"paint",{mat:"metal",climbable:true,hidden:true}));
   orb(x,1.08,z+t*3.2,.68,.66,.62,pearl);orb(x,1.08,z+t*3.8,.2,.2,.24,honey);
   art(x,.98,z+t*3.62,2.7,.2,.06,navy,"paint",0,.5);
   art(x,1.3,z-t*2.9,2.9,.1,.9,honey);art(x,1.36,z-t*2.95,.12,1.24,.96,c);
 }
 // Comptoir à auvent : trois côtés pleins, un quatrième pour entrer.
 function kiosk(x,z,y,face,c,text){
   const [u,v]=[Math.round(S(face)),Math.round(C(face))],at=(a,b)=>[x+a*v+b*u,z-a*u+b*v],box=(f,a,h,b,w,t,d,...o)=>{const [X,Z]=at(a,b);f(X,y+h,Z,u?d:w,t,u?w:d,...o)};
   box(solid,0,0,1.7,4.6,1.14,.6,c);box(art,0,1.14,1.72,4.8,.1,.84,pearl);
   for(const s of both){box(solid,s*2.15,0,.2,.34,2.95,2.5,pearl);box(art,s*2.15,2.7,.2,.42,.13,2.6,honey)}
   box(solid,0,2.95,.35,5.2,.24,3.9,c);box(art,0,3.19,.35,4.9,.12,3.6,pearl);
   for(let i=-2;i<=2;i++)box(art,i*1.02,2.6,2.36,.98,.38,.09,i%2?milk:c);
   if(text){const [X,Z]=at(0,2.42);mark(text,X,y+3.02,Z,3.6,.68,c,face)}
 }
 // Lanterneau de toiture, ou banc de lumière : abri bas en verre dépoli peint.
 function skylight(x,z,y,w,d,c){
   solid(x,y,z,w,1.18,d,pearl);
   art(x,y+1.18,z,w+.18,.12,d+.18,c);art(x,y+1.3,z,w-.5,.16,d-.5,"c9f3fb");
   for(const s of both)art(x+(w>d?s*w*.25:0),y+1.46,z+(w>d?0:s*d*.25),w>d?.1:w-.4,.05,w>d?d-.4:.1,honey);
 }
 // Banc double dossier.
 function bench(x,z,y,along,c,w=3.4){
   const b=(f,o,h,a,t,e,...q)=>f(x+(along?o:0),y+h,z+(along?0:o),along?e:a,t,along?a:e,...q);
   b(solid,0,0,w,.5,1.5,"e0b98c","paint","wood");b(solid,0,.5,w,.72,.2,c,"paint","wood");
   for(const s of both)b(art,s*.42,.5,w-.1,.07,.58,pearl);
 }
 // Parasol sur pied, à deux mètres et demi du sol.
 function parasol(x,z,y,c){
   solid(x,y,z,.26,2.72,.26,"c08a58","paint","wood",false);cyl(x,y,z,.62,.22,pearl,.5,12);
   cyl(x,y+2.66,z,2.5,.86,c,.18,16);cyl(x,y+2.6,z,2.56,.1,pearl,2.52,16);orb(x,y+3.6,z,.17,.17,.17,honey);
 }
 function done(){
   m.pickupCount=Math.min(52,Math.ceil(m.spots.length*.62));
   return JSON.parse(JSON.stringify(m,(_,v)=>typeof v==="number"?round(v):v));
 }
 return {m,solid,art,orb,cyl,mark,spawn,loot,ladder,prop,crate,drum,road,beam,ring,arc,stairs,pillar,pane,tree,planter,edge,cart,balloon,kiosk,skylight,bench,parasol,plane,done};
}

function aeropostale(){
 const d=district("aeropostale","Aéropostale","Deux terminaux de dirigeables, ponts d’embarquement et tour de fret",68,"e3e8e4");
 const {m,solid,art,orb,cyl,mark,spawn,loot,ladder,prop,crate,drum,road,beam,ring,arc,stairs,pillar,pane,tree,planter,edge,cart,balloon,kiosk,skylight,bench,parasol,plane}=d;
 edge(teal);
 // La coque ovale est nervurée à sa surface, la nacelle suspendue aux
 // deux ceintures. Câbles d'amarrage sur les bittes du toit des terminaux.
 function dirigible(x,y,z,k,c,team){
   const along=t=>[x+t[0]*k,y+t[1]*k,z+t[2]*k];
   orb(x,y,z,7.55*k,7.55*k,21.9*k,milk);
   m.decor.at(-1).detail=2;
   for(let j=0;j<8;j++){
     const a=tau*j/8;
     for(let i=-8;i<8;i++){
       const at=n=>{const u=n*PI/16;return along([7.59*C(u)*C(a),7.59*C(u)*S(a),-22*S(u)])};
       beam(at(i),at(i+1),k*(j%4===0?.73:.174),j%4===0?c:honey,k*(j%4===0?.61:.177));
     }
   }
   for(const s of both){
     const at=i=>along([6.4*C(tau*i/24),6.4*S(tau*i/24),s*11.86]);
     for(let i=0;i<24;i++)beam(at(i),at(i+1),.22*k,c,.76*k);
     art(x+s*6.3*k,y-.29*k,z+17*k,8*k,.58*k,7.8*k,c,"paint",s*.22);
     art(x+s*8.1*k,y-.32*k,z+18*k,1.89*k,.69*k,6*k,honey,"paint",s*.22);
     for(const t of both)beam(along([s*4,-5.6,t*8.6]),along([s*2,-10,t*5.5]),.18*k,navy);
     art(x+s*2.15*k,y-10.65*k,z,.18*k,1.19*k,9.8*k,navy);
     for(let u=-4;u<=4;u++)art(x+s*2.27*k,y-10.59*k,z+u*1.11*k,.15*k,.88*k,.76*k,"94e8ef");
     if(team)beam(along([s*4.6,-5.9,0]),[x+s*5,10,z],.107,navy);
   }
   art(x,y+2*k,z+17.97*k,.63*k,7.19*k,7.2*k,c,"paint",0,0,.24);
   art(x,y-11.49*k,z,4.3*k,3.06*k,12*k,c);
   art(x,y-11.61*k,z,4.55*k,.36*k,12.2*k,honey);
   art(x,y-8.58*k,z,4.55*k,.28*k,12.2*k,pearl);
   orb(x,y,z-21.19*k,2.15*k,2.15*k,1.54*k,c);
 }
 dirigible(87,32,-56,.75,lilac,false);
 for(const s of both){
   const c=s<0?candy:teal,X=s*44;
   dirigible(X,26,0,1,c,true);
   road(s*19,0,14,124,"69899b");
   for(let k=-7;k<=7;k++){
     art(s*19,.019,k*8,.24,.014,4.15,pearl);
     for(const t of both)art(s*19+t*6.32,.02,k*8,.16,.012,7.11,honey);
   }
   // Hall public traversant, deux grandes baies d'embarquement sur les
   // façades et des bureaux latéraux. Le pont central laisse passer dessous.
   for(const t of both){
     const Z=t*24;
     for(let u of both){
       const x=X+u*7.28;
       solid(x,0,Z,9.45,1.12,.56,c);
       solid(x,3.67,Z,9.45,1.08,.56,pearl);
       for(let j=-1;j<=1;j++)pane(x+j*3.09,Z,1.12,3.08,2.55);
       solid(x,5,Z,9.45,1.22,.46,pearl);
       solid(x,8.24,Z,9.45,1.48,.46,c);
       pane(x,Z,6.22,9.43,2.02);
       pillar(X+u*2.41,Z,0,9.71,.35,c);
     }
     solid(X,3.11,Z,5.18,1.63,.51,pearl);
     solid(X,7.94,Z,5.18,1.77,.51,pearl);
     mark(s<0?"TERMINAL A":"TERMINAL B",X,3.34,Z+t*.34,5.56,1.12,c);
     ladder(X+7,Z+t*.33,5,0,t);
     solid(X,0,t*10,9,1.09,1.31,c);
     art(X,1.09,t*10,9.18,.078,1.52,pearl);
     for(const u of both)art(X+u*3,1.17,t*10,.99,.53,.31,navy);
     loot(X,t*10,1.16);spawn(X,t*18);
     ladder(X-7,Z+t*.34,10,0,t);
     for(let y of [4.56,9.57])solid(X,y,t*16,24,y>9?.43:.44,16,pearl,"tile");
     solid(X,9.57,t*4,24,.43,8,pearl,"tile");
     // Passerelles de la piste terminées sur les deux mezzanines.
     solid(s*21,4.54,t*16,22,.46,4.8,c,"paint","metal");
     for(const u of both){
       const z=t*16+u*2.19;
       for(let h of [.03,.88])art(s*21,5+h,z,21.8,.09,.12,h?c:honey);
       for(let i=0;i<5;i++)art(s*(11+5*i),5,z,.13,.96,.13,navy);
     }
     stairs(s*28,t*7,0,0,t,3.8,5,6.6);
     arc(s*18,8.1,t*16,7,4.5,.28,pearl);
     for(const a of [11,25]){
       pillar(s*a,t*16+2.27,0,5,.59,c);
       beam([s*a,5,t*16+2.27],[s*a,8.1,t*16],.29,c);
     }
     solid(X,0,t*8.1,23.62,4.55,.32,c,"paint","metal",true);
     // Le passage central du hall communique par ses côtés avec les bureaux.
     loot(X-5,t*14,5);loot(X+2,t*21,10);loot(s*19,t*16,5);
   }
   for(const u of both){
     const x=X+u*12;
     for(const z of [-21,-11,-4,4,11,21])pillar(x,z,0,9.75,.61,c);
     for(const z of [-19.9,-11.31,-5.47,5.47,11.31,19.9]){
       const width=Math.abs(z)===19.9?7.96:Math.abs(z)>10?4.53:3.16;
       solid(x,0,z,.39,5,width,pearl);
       solid(x,5,z,.39,1.26,width,c);
       solid(x,8.19,z,.39,1.56,width,c);
       pane(x,z,6.26,width,1.93,true);
     }
     for(let h of [4.15,9.1])art(x+u*.17,h,0,.37,.23,48,honey);
   }
   for(let k=-2;k<=2;k++){
     const x=X+2.64*k;
     art(x,9.21,0,.82,.19,48,c);
     art(x,9.01,0,.21,.15,43,milk,"light");
   }
   ladder(X+s*12.39,0,10,s,0);
   prop("crt",X-2,3);prop("extinguisher",X+5,6);
   loot(X,0);loot(X,0,10);loot(X+4,-3);
   // Aire surélevée au pied des ponts.
   solid(0,4.54,s*16,20,.46,8,pearl);
   stairs(0,s*29,0,0,-s,4,5,9);
   for(const u of both){
     pillar(u*8,s*18,0,4.55,1.33,c);
     pillar(u*8,s*14,0,4.55,1.33,c);
     planter(u*6.7,s*19,5,4.5,1.16,s===1);
     loot(u*7,s*16,5);
     // Arches logistiques et fret à côté de chaque piste.
     for(let k=0;k<3;k++){
       const x=u*(12+k*9),z=s*(39+k%2*7);
       solid(x,0,z,6.8,2.29,3.15,k===1?c:"ffd98a","paint","metal");
       for(let n=-7;n<=7;n++)if(Math.abs(n)!==5)art(x+n*.45,.12,z,.13,2.05,3.24,k===1?(c===candy?"d4527f":"1f7f92"):"f3c266");
       for(const n of both){
         art(x+n*2.21,0,z,.17,2.42,3.34,navy);
         art(x+n*2.21,2.29,z,.19,.14,3.42,navy);
       }
       crate(x+u*4.13,z);loot(x,z,2.29);
     }
     for(let i=0;i<3;i++)tree(u*61,s*(12+i*19),0,1.07,i%2===0);
     spawn(u*43,s*51);spawn(u*19,s*55);spawn(u*8,s*28);
     spawn(u*26,s*22);spawn(u*36,s*13,5);loot(u*24.6,s*30);
     drum(u*11,s*8);drum(u*20,s*47);
     prop("chair",u*37,s*19);
   }
   for(let k=-2;k<=2;k++)planter(k*11,s*59,0,6.2,2.3,k%2===0);
   // Aires de décollage : une montgolfière, un convoi à bagages et un comptoir par angle.
   for(const t of both){
     balloon(s*49,t*39,0,t<0?c:honey,t<0?honey:blush);
     art(s*49,.005,t*39,8.6,.012,8.6,t<0?"f7c9d9":"c9efe9");art(s*49,.011,t*39,7.6,.012,7.6,"f3efe4");
     for(let k=0;k<3;k++)cart(s*(36.5+k*4.3),t*57.6,false,[candy,teal,honey][k]);
     kiosk(s*53,t*50,0,t>0?PI:0,t<0?candy:teal,t<0?"BILLETS":"BAGAGES");
     bench(s*36,t*47.5,0,false,t<0?teal:candy);bench(s*36.8,t*36,0,true,honey);
     planter(s*54.2,t*33,0,2,5,true);planter(s*58.4,t*60,0,4.6,1.7,true);planter(s*43,t*33,0,5.6,1.7,false,1.3);
     plane(s*19,t*26.5,t,t<0?c:honey);if(s>0)cart(0,t*47.5,false,t<0?teal:candy);
     cart(s*27.5,t*23.5,true,t<0?teal:candy);cart(s*28.2,t*2.4,true,honey);
     bench(s*50,t*10,0,true,c);bench(s*37.5,t*2.6,0,true,c);
     // Mezzanine et toiture : bancs d'attente, lanterneaux et coffres techniques.
     planter(X+1.6,t*13.4,5,3.4,1.2,true,1);bench(X+s*7,t*14,5,true,c,3);
     skylight(X-6.4,t*18.5,10,5.6,2.6,c);skylight(X+6.4,t*18.5,10,5.6,2.6,c);
     skylight(X-6.4,t*7,10,2.6,5.6,honey);skylight(X+6.4,t*7,10,2.6,5.6,honey);
     skylight(X,t*12.6,10,4.6,2.6,c);
   }
   m.npcRoutes.push([[s*58,-42],[s*58,42],[s*56.8,42],[s*56.8,-42]]);
 }
 // Tour de tri. À l'intérieur, accès au toit depuis le sol par les deux
 // escaliers extérieurs et sur les côtés par les échelles.
 solid(0,4.54,0,16,.46,24,foam);
 solid(0,10.14,0,13,.46,13,teal);
 for(const s of both){
   for(const t of both){
     pillar(s*6.5,t*10,0,4.55,1.51,teal);
     pillar(s*5.6,t*5.6,0,10.14,.81,berry);
     solid(s*4.07,5,t*5.6,3.03,1.23,.47,pearl);
     pane(s*4.07,t*5.6,6.23,3.02,2.37);
     solid(s*4.07,8.6,t*5.6,3.03,1.62,.47,candy);
     solid(s*5.6,5,t*4.07,.47,5.14,3.03,teal);
     crate(s*5,t*7);crate(s*5+1.1,t*7);crate(s*5,t*7,1);
   }
   ladder(s*6.56,0,10.6,s,0,5);
   spawn(s*12,0);loot(0,s*8,5);
 }
 solid(0,0,0,4,2.38,4,"8ccfcd","porcelain","metal");
 solid(0,10.6,0,3,1.1,3,navy,"paint","metal");art(0,11.7,0,3.16,.12,3.16,honey);
 cyl(0,11.8,0,1.03,2.06,pearl,.56);
 for(const s of both){skylight(s*3.9,s*3.7,10.6,3.2,1.5,candy);bench(s*2.7,0,5,true,s<0?candy:teal,3)}
 orb(0,14.5,0,1.42,1.42,1.42,honey);
 ring(0,10.605,0,2.9,.2,.017,honey);
 loot(-3.6,0,10.6);loot(0,1.4,5);prop("breadstick",2,4,5);
 return d.done();
}

function roseraie(){
 const d=district("roseraie","Roseraie de cristal","Verrière botanique, kiosques, promenades fleuries et galeries suspendues",60,"e8e3ce");
 const {m,solid,art,orb,cyl,mark,spawn,loot,ladder,prop,crate,drum,road,beam,ring,arc,stairs,pillar,pane,tree,planter,edge,cart,balloon,kiosk,skylight,bench,parasol,plane}=d;
 edge(moss);
 // Les douves fleuries entourent un jardin d'hiver. Axes cardinaux
 // traversants au sol, coursives en hauteur et bosquets denses dans les angles.
 for(let j=0;j<4;j++){
   const u=C(PI*j/2),v=S(PI*j/2),at=(a,b)=>[u*a-v*b,v*a+u*b];
   const A=(a,b,y,w,h,e,col,look)=>art(u*a-v*b,y,v*a+u*b,j%2?e:w,h,j%2?w:e,col,look);
   const B=(a,b,y,w,h,e,col,look)=>solid(u*a-v*b,y,v*a+u*b,j%2?e:w,h,j%2?w:e,col,look);
   const P=(a,b,w,e,h=1.11)=>planter(...at(a,b),0,j%2?e:w,j%2?w:e,true,h);
   const c=j%2?teal:"d9507f";
   A(39.5,0,.014,38,8e-3,6.5,"e8bfa1");
   for(const side of both){
     // Verrières entre les portes, avec baies cassables.
     for(let n=0;n<3;n++){
       const b=side*(5+n*5.18);
       B(18,b,0,.4,.95,4.92,teal);
       B(18,b,3.89,.4,1.13,4.94,pearl);
       const [x,z]=at(18,b);
       pane(x,z,.95,4.91,2.94,!v);
       pillar(...at(18,b-side*2.53),0,9,.52,c);
       A(18,b,8.56,.92,.58,5.24,teal);
       A(18,b,9.13,1.03,.24,5.24,honey);
       A(18,b,5.52,.26,.15,5.26,teal);
       if(n!==1)A(18,b,7.11,.24,.12,5.26,honey);
     }
     // Bancs, treilles et roses palissées sur le pourtour.
     for(let a=0;a<3;a++){
       const b=side*(7+4.6*a);
       const [x,z]=at(18.37,b);
       cyl(x,0,z,.59,.82,"ab7367",.76,8);
       for(let l=0;l<4;l++){
         const [X,Z]=at(18.43,b+.35*S(l*3.6+j));
         orb(X,1+l*.85,Z,.56,.62,.62,l%2?leaf:"6b9a70");
         orb(X+.33*u,1.35+l*.82,Z+.33*v,.39,.36,.38,l%2?blush:candy);
       }
     }
     B(14.7,side*9,0,2.31,.67,6.8,"d8a97a","paint","wood");
     A(15.65,side*9,.66,.28,.51,6.8,oak);
     A(38,side*3.08,.028,40,.016,.18,pearl);
     P(28.5,side*5.8,11,1.8,1.4);
     P(45.5,side*10,14.5,2.4,1.23);
     tree(...at(34,side*10),0,1.45,true);
     tree(...at(52,side*5),0,1.2,true);
     loot(...at(30,side*3));spawn(...at(47,side*6));
     P(26.2,side*19.5,2,9.4,2.01);
     P(39.3,side*18,12.7,2.34);
   }
   pillar(...at(18,18),0,9.34,.88,teal);
   B(18,0,4.2,.51,.65,5.41,snow);
   A(18,0,8.55,1.03,.78,5.53,teal);
   const [x,z]=at(18,0);
   arc(x,2.96,z,2.49,1.54,.34,honey,j%2?0:PI/2);
   // Chaque branche de la galerie dispose d'une issue. Les fentes centrales
   // sont laissées libres devant les quatre échelles intérieures.
   B(15,0,4.7,6,.3,24,"f8d9d0","tile");
   B(15,15,4.7,6,.3,6,pearl,"tile");
   for(const side of both)B(12.23,side*7.6,5,.22,.75,8.5,moss);
   ladder(...at(11.95,0),5,-u,-v);
   loot(...at(15,1),5);spawn(...at(15,9),5);
   spawn(...at(23,-9));spawn(...at(29,0));
   drum(...at(22,14));
   prop(["breadstick","chair","extinguisher","crt"][j],...at(15,-9),5);
   // Hauts rubans de l'ossature et petits pendentifs dorés.
   if(j===1)for(let a=-15;a<=15;a+=5){
     const [p,q]=at(0,a);arc(p,9.01,q,18,6.49,.16,pearl,PI/2,12);
   }
   // Un belvédère par quartier. On peut entrer sous le pont ou monter
   // via l'escalier du jardin en prenant le sentier latéral.
   B(32,31,4.64,14,.36,14,pearl,"tile");
   B(22,26,4.65,6,.35,4.1,teal);
   B(16.2,21,4.65,5.6,.35,6.05,teal);
   B(16.2,26,4.65,5.6,.35,4.1,teal);
   stairs(...at(47,31),0,-u,-v,4,5,8);
   for(const t of both)for(const b of both)pillar(...at(32+t*6.3,31+b*6.3),0,9,.74,teal);
   for(const t of both){
     B(32+t*6.2,31,0,.31,3.36,4,moss);
     B(32,31+t*6.18,0,4,3.36,.32,moss);
     A(32,31+t*6.19,8.89,13.4,.32,.36,teal);
     A(32+t*6.19,31,8.89,.36,.32,13.4,teal);
     B(32,31+t*6.3,5,8.3,.91,.28,blush);
   }
   const [X,Z]=at(32,31);
   cyl(X,9.16,Z,9.8,4,c,1.87,8,"paint");cyl(X,13.15,Z,1.9,.76,honey,.5,8);
   orb(X,14.18,Z,.59,.59,.59,honey);
   for(let t=0;t<8;t++)beam([X+9.78*C(t*PI/4),9.2,Z+9.78*S(t*PI/4)],[X+1.79*C(t*PI/4),13.14,Z+1.79*S(t*PI/4)],.13,honey);
   B(32,31,0,3.2,1.18,3.2,pearl);orb(X,1.96,Z,1.09,1.02,1.09,blush);
   loot(...at(32,27));loot(...at(32,31),5);loot(...at(22,26),5);
   spawn(...at(36,33),5);
   for(let k=0;k<4;k++){
     tree(...at(52,24+8*k),0,1.21+.13*k,k%2===0);
     P(28+6*k,49,4.77,2.51,1.84);
     crate(...at(23+6*k,42));
   }
   P(48,42,2.7,11);
   spawn(...at(44,45));loot(...at(48,22));
   m.npcRoutes.push([[...at(9.6,-1.3)],[...at(49,-1.3)],[...at(49,1.3)],[...at(9.6,1.3)]]);
 }
 // Verrière facettée, dais de roses et bassin central aux trois vasques.
 for(let a=-15;a<=15;a+=5)arc(0,9.07,a,18,6.51,.17,teal,0,12);
 for(let n=0;n<10;n++){
   const a=n*PI/10,b=(n+1)*PI/10;
   const p=[18*C(a),9.13+6.51*S(a),0],q=[18*C(b),9.13+6.51*S(b),0];
   beam(p,q,.063,n%2?"a8deee":"fff2ed",36,"frost");
 }
 ring(0,.024,0,10.6,.33,.04,teal);
 solid(0,0,0,7,.86,7,pearl);cyl(0,.12,0,4.1,.72,"c39757",4.34,16);
 cyl(0,.86,0,3.84,.05,"70e5df",3.84,18,"water");
 solid(0,.86,0,2.14,4,2.14,teal);
 for(let k=0;k<3;k++){
   const y=2.05+k*1.41,r=2.95-k*.72;
   cyl(0,y,0,r*.55,.58,pearl,r,20);cyl(0,y+.58,0,r,.125,honey,r,20);
 }
 for(let i=0;i<9;i++){
   const a=i*tau/9;
   orb(S(a)*.86,6.08,C(a)*.86,.7,1.1,.63,i%2?candy:blush);
 }
 orb(0,6.83,0,.91,.98,.91,honey);
 for(const s of both){
   mark("JARDIN DE VERRE",0,8.47,s*18.68,9,1.3,berry);
   for(const t of both){
     planter(6.4*s,7.4*t,0,4.31,1.59,true);
     tree(9*s,9*t,0,1.15,true);
     loot(6*s,4*t);
   }
 }
 return d.done();
}

function cascades(){
 const d=district("cascades","Cascades célestes","Thermes suspendus, aqueduc, terrasses de baignade et galeries sous les chutes",64,"dce9e1");
 const {m,solid,art,orb,cyl,mark,spawn,loot,ladder,prop,crate,drum,road,beam,ring,arc,stairs,pillar,pane,tree,planter,edge,cart,balloon,kiosk,skylight,bench,parasol,plane}=d;
 edge(teal);
 // Quatre plateaux espacés de trois mètres. La galerie sous la ville
 // relie la plage basse au fond de la station, sans marche ni cul-de-sac.
 const levels=[[20,0],[4,3],[-12,6],[-32,9]];
 for(const [k,[z,h]] of levels.entries()){
   const back=levels[k+1]?.[0]??-64,len=z-back;
   solid(0,h+2.54,z-len/2,14,.46,len,pearl,"tile");
   for(const s of both){
     solid(s*35.5,0,z-len/2,57,h+3,len,"d4e0da","tile");
     // Gouttières et balisage du bord des plateaux.
     art(s*35.5,h+2.33,z+.016,57,.42,.11,teal);
     art(s*35.5,h+2.74,z+.044,57,.16,.15,honey);
     art(s*35.5,h+3.007,z-1,57,.014,.22,sea);
     stairs(s*(k%2?36:22),z+5.4,h,0,-1,6,3,5.4);
     stairs(s*(k%2?12:50),z+5.4,h,0,-1,4.2,3,5.4);
     // Le jet tombe face à un mur plein. L'eau ne bouche aucune ligne
     // de tir qui ne serait déjà arrêtée par les murs de la retenue.
     const u=s*(k%2?24:36);
     art(u,h+.04,z+.31,11.5,3.11,.21,"91ebe4","silkFall");
     art(u,h+3.005,z-3,11.51,.058,6.66,"5bd6db","water");
     for(let j=-5;j<=5;j++)orb(u+j,h+.16,z+.56,.78,.26,.61,j%2?snow:foam);
     for(const t of both){
       solid(u+t*6,h,z+.19,.77,3.55,1.8,teal);
       art(u+t*6,h+3.49,z+.19,.94,.19,1.98,honey);
     }
     for(let n=0;n<2;n++)pillar(s*6.4,z-3-n*(len-6),0,h+2.56,1.07,teal);
     for(let y=3;y<h+2.56;y+=3)art(6.98*s,y,z-len/2,.39,.35,len,"427977");
     for(const a of [9,54])ladder(s*a,z+.04,h+3,0,1,h);
     // Petites contre-allées de combat, avec abris et jardinières à mi-hauteur.
     const Z=z-7.8;
     planter(s*19,Z,h+3,7.71,1.49,true);
     planter(s*41,Z,h+3,7.31,1.46,false,1.47);
     tree(s*58,Z,h+3,1.49,k%2===0);
     loot(s*15,Z+2,h+3);loot(s*46,Z,h+3);
     drum(s*49,Z-1,h+3);
     spawn(s*28,Z-1.4,h+3);
     spawn(s*51,Z-1,h+3);
     spawn(s*10,Z,h+3);
     if(k%2)prop(s===1?"breadstick":"extinguisher",s*39,Z+3,h+3);
   }
   for(const s of both){
     // Garde-corps en bout de terrasse et solarium entre les deux escaliers.
     solid(s*63.6,h+3,z-len/2,.8,1.24,len,"d4e0da");art(s*63.6,h+4.24,z-len/2,.94,.13,len,honey);
     bench(s*(k%2?45:44.7),z-3.6,h+3,false,k%2?candy:teal);
     parasol(s*(k%2?48.4:42.2),z-3.8,h+3,k%2?sea:candy);
     planter(s*33.2,z-8.5,h+3,4.6,1.4,k%2===0,1.2);
     planter(s*58,z-7.8,h+3,2.6,4.4,true,1.1);
     if(k%2)planter(s*(k===3?18.6:10.4),z-(k===3?3.4:11.6),h+3,k===3?3.6:1.5,k===3?1.4:4.2,true,1.24);
     else planter(s*17.4,z-12.4,h+3,3,1.4,true,1.24);
   }
   // Allée rose bordée d'or le long de chaque terrasse.
   for(const s of both){
     const from=k?2.45:0,X=s*(from+63)/2,w=63-from;
     road(X,z-9.2,w,1.5,"f3c7cf",h+3);
     for(const t of both)road(X,z-9.2+t*.86,w,.12,honey,h+3);
   }
   if(k)bench(0,z-2,h+3,false,k%2?candy:teal);else planter(0,z-7.6,3,5.2,1.5,true,1.2);
   if(k===0){
     // Voile d'eau traversable, avec passage sec aux deux extrémités.
     art(0,.11,z+.04,7.09,2.87,.09,"99faff","silkFall");
     for(const s of both)art(4.91*s,2.64,z+.16,2.65,.16,.34,milk,"light");
   }
   for(let t=0;t<3;t++){
     const Z=z-3-t*4.66;
     art(0,h+2.39,Z,8.73,.17,.32,milk,"light");
     if(k===0)continue;
     arc(0,h+2.48-1.94,Z,6.35,1.94,.32,"b78a54");
   }
   const Z=z-len*.5;
   for(const s of both){
     solid(s*(k%2?3.89:4.5),0,Z,3.69,1.72,2.51,teal);
     loot(s*1.1,Z);
   }
 }
 // Puits de remontée de la galerie à la terrasse supérieure.
 // Des alcôves à chaque niveau ouvrent un passage vers les deux bords.
 const roofs=m.boxes.filter(b=>b.min[0]===-7&&b.max[0]===7);
 for(const b of roofs.slice(1)){
   m.boxes.splice(m.boxes.indexOf(b),1);
   const z=b.max[2],back=b.min[2],h=b.max[1],mid=(z+back)/2;
   for(const s of both)solid(s*4.62,h-.46,mid,4.76,.46,z-back,pearl,"tile");
   const len=(z-back-5.6)*.5;
   for(const t of both)solid(0,h-.46,mid+t*(len/2+2.8),4.48,.46,len,pearl,"tile");
   ladder(0,mid-2.76,h,0,1);
   for(const s of both){
     art(s*2.32,h,mid,.23,.13,5.92,honey);
     art(s*2.45,0,mid-2.99,.42,h,.42,teal);
   }
 }
 // Deux pavillons de cure au sommet : salles traversantes et terrasses
 // couvertes, reliées par un aqueduc qui enjambe le puits d'arrivée.
 for(const s of both){
   const X=s*32;
   for(const t of both){
     for(const u of both){
       pillar(X+u*10,-50+t*8,12,5.54,1.06,teal);
       solid(X+u*6.1,12,-50+t*8,7.1,1.08,.37,pearl);
       pane(X+u*6.1,-50+t*8,13.08,7.1,2.58);
       solid(X+u*6.1,15.66,-50+t*8,7.12,1.77,.37,teal);
     }
     solid(X+t*10,12,-50,.39,4.94,9.1,pearl);
     ladder(X+t*10.24,-50,17.5,t,0,12);
   }
   solid(X,17.03,-50,21,.47,17,pearl,"tile");
   for(const t of both){skylight(X+t*6,-50+t*3.6,17.5,5,2.4,s<0?sea:candy);bench(X-t*5.6,-50+t*4,17.5,false,honey,3)}
   planter(s*51,-46,12,2.2,7.4,true,1.34);bench(s*56,-54,12,true,teal);parasol(s*56,-50.6,12,candy);
   solid(X,12,-50,7,1.15,3,sea);
   art(X,13.15,-50,7.3,.09,3.31,pearl);
   mark(s===1?"SOURCE":"LAGON",X,16.12,-41.7,6,.91,teal);
   spawn(X,-55,12);loot(X,-46,12);loot(X,-50,17.5);
   prop(s<0?"chair":"crt",X+s*6,-47,12);
   for(const t of both)tree(X+14*t,-59,12,1.12,true);
   solid(s*10.78,17.08,-54,21.56,.42,4.45,teal);
   pillar(s*10.2,-54,12,5.1,1.3,teal);
   for(const t of both){
     art(s*10.78,17.51,-54+t*2,21.56,.11,.28,honey);
     arc(s*10.8,13.02,-54+t*2,10.61,4.04,.51,pearl);
   }
   // Bassins de faible profondeur et transats servant de couvertures.
   const x=s*28;
   road(x,42,39,23,"78d1d4");
   art(x,.02,42,37.1,.041,21.3,"7ee6e7","water");
   for(const t of both){
     for(let u=0;u<4;u++){
       const X=x+t*13.5,Z=34+u*5.13;
       solid(X,0,Z,3.5,.46,1.41,"dcb98f","paint","wood");
       art(X,.46,Z,3.62,.18,1.46,u%2?candy:teal);
       art(X+t*1.42,.62,Z,.66,.28,1.34,pearl);
     }
     planter(x+t*9.6,27,0,7.25,2.42,true,1.52);
     planter(x+t*9.6,57,0,7.25,2.42,false);
   }
   planter(s*36.4,42,0,1.5,5.6,true,1.2);
   for(let u=0;u<3;u++){
     const Z=33+u*9;
     solid(x,0,Z,.42,3.04,.42,"c08a58","paint","wood",false);
     cyl(x,2.85,Z,3.2,1.14,u%2?candy:sea,.24,12);
     for(let k=0;k<12;k++){
       const a=k*tau/12;
       beam([x,4,Z],[x+3.18*C(a),2.9,Z+3.18*S(a)],.112,pearl,.31);
     }
     loot(x+s*3,Z);crate(s*54,Z);spawn(s*11.3,Z);
   }
   m.npcRoutes.push([[s*9,23],[s*9,56],[s*10,56],[s*10,23]]);
 }
 solid(0,12,-63.6,128,1.24,.8,"d4e0da");art(0,13.24,-63.6,128,.13,.94,honey);
 // Place basse : fontaine aux conques entre deux comptoirs, abris bas de part et d'autre de l'allée.
 solid(0,0,42,7.4,.92,7.4,pearl);art(0,.92,42,7.7,.12,7.7,honey);
 cyl(0,1,42,3.36,.07,"70e5df",3.36,20,"water");
 solid(0,.92,42,2,3.3,2,teal);
 for(const [y,q,c] of [[1.75,2.5,pearl],[3,1.75,blush],[4.05,1.05,milk]]){cyl(0,y,42,q*.42,.52,c,q,18);cyl(0,y+.52,42,q,.11,honey,q,18);cyl(0,y+.6,42,q*.9,.05,"8cecea",q*.9,18,"water")}
 for(let i=0;i<8;i++){const a=i*tau/8;beam([.9*C(a),4.5,42+.9*S(a)],[2.2*C(a),2.4,42+2.2*S(a)],.1,"c6f6f4")}
 orb(0,5.05,42,.5,.62,.5,honey);
 for(const s of both){
   planter(0,42+s*12.2,0,6.4,1.7,true,1.2);
   bench(s*5.6,42+s*7.4,0,false,s<0?candy:teal);bench(s*-5.6,42+s*7.4,0,false,s<0?teal:candy);
   kiosk(s*13.4,26.4,0,0,s<0?candy:teal,s<0?"GLACES":"PLONGÉE");
   cart(s*11.6,58.6,false,s<0?honey:sea);
 }
 // Réservoirs et ornement de la ligne d'horizon.
 for(let n=-3;n<=3;n++){
   const x=n*16,h=12+4*C(n);
   cyl(x,0,-72,5.71,h+10,"a2d6d5",4.9,16);
   cyl(x,h+10,-72,5.32,1.4,pearl,5.51,16);
   cyl(x,h+11.4,-72,5.31,3.8,n%2?teal:candy,.34,16);
   orb(x,h+15.66,-72,.73,.77,.73,honey);
   if(n>-3)beam([x-16,h+6,-72],[x,h+6,-72],1.17,pearl);
 }
 return d.done();
}

const build={aeropostale,roseraie,cascades};
if(require.main===module){
 for(const id of process.argv.length>2?process.argv.slice(2):Object.keys(build)){
   if(!Object.hasOwn(build,id))throw new Error("Quartier inconnu : "+id);
   const map=build[id]();
   fs.writeFileSync(path.join(__dirname,"../public/data/maps",id+".json"),JSON.stringify(map)+"\n");
   console.log(id,map.boxes.length,"volumes,",map.decor.length,"détails,",map.spawns.length,"départs");
 }
}
module.exports=build;
