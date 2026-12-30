// node tools/metro.cjs — source de la carte, en mètres. Les trains sont dans
// shared/metro.js, les panneaux typographiques dans public/js/metro.js.
const fs=require("node:fs"), path=require("node:path");
const M={
  id:"metro",name:"Métro",desc:"Ligne Azur • D’Opaline à Aurore, saute dans une rame, couvre les quais depuis les passerelles ou prends les tunnels de service.",
  half:54,wall:{height:11,thick:1},theme:{sun:.62,sunElev:38,sunAz:122,hemi:2.03,hemiSky:"edfbff",hemiGround:"9eafb9",fog:"567689",fogNear:26,fogFar:115,groundTint:"796f64",groundMat:"concrete",noPoles:true,hideWalls:true},
  containers:[],crates:[],barriers:[],barrels:[],holes:[],boxes:[],decor:[],ladders:[],spawns:[],spots:[],lights:[],npcRoutes:[],habitants:[],doors:[],propsGrab:[],boards:[],pickupCount:47
};
const q=x=>Math.round(x*1000)/1000;
function piece(dst,x,y,z,w,h,d,color,look,mat){
  const b={min:[q(x-w/2),q(y),q(z-d/2)],max:[q(x+w/2),q(y+h),q(z+d/2)],look,color};
  if(mat){b.mat=mat;b.climbable=h<2.4;}
  dst.push(b);return b;
}
const box=(x,y,z,w,h,d,color,look="paint",mat="concrete")=>piece(M.boxes,x,y,z,w,h,d,color,look,mat);
const trim=(x,y,z,w,h,d,color,look="paint")=>piece(M.decor,x,y,z,w,h,d,color,look);
const lamp=(x,y,z,w,h,d,color="e9fbff")=>trim(x,y,z,w,h,d,color,"light");
const board=(x,y,z,w,h,ry,design)=>M.boards.push({x,y,z,w,h,ry,design});
const picture=(x,y,z,w,h,ry,img,bright=false)=>M.decor.push({x,y,z,w,h,ry,img,look:bright?"imgLum":"img",color:"ffffff",type:"img"});
function pole(x,y,z,r,h,color) { M.decor.push({type:"cyl",x,y0:y,y1:q(y+h),z,r,r2:r,seg:10,color,look:"paint"}); }
const chalk="e6e9df", ink="182537",mid="435965",yellow="ffb034",blue="1b7797",green="0d9393",wine="a4414f",ochre="b66335",dark="253447",silver="a9bec2";
const faces=s=>s===1?Math.PI:0;
function bench(x,z,s,col) {
  box(x,1.1,z,3.35,.46,.64,mid,"paint","metal");
  box(x,1.56,z+s*.28,3.35,.53,.085,mid,"paint","metal");
  for(let i=-2;i<=2;i++) {
    const a=x+i*.66;
    trim(a,1.56,z,.6,.065,.6,i?col:yellow);
    trim(a,1.63,z+s*.219,.6,.42,.052,i?col:yellow);
    trim(a+.31,1.53,z,.04,.23,.45,silver);
  }
}
function stationFurniture(x,z,s,col) {
  box(x,1.1,z,1.08,2.05,.86,col,"paint","metal");
  trim(x,1.13,z-s*.417,1.024,2,.055,ink);
  picture(x,2.13,z-s*.452,.94,1.85,faces(s),s===1?"distrib1":"distrib2",true);
  lamp(x,3.17,z,1.08,.06,.84,"84ecff");
  trim(x,1.27,z-s*.45,.71,.18,.07,ink);
}
function table(x,z,s,col) {
  box(x,1.1,z,1.45,.82,.85,"976044","wood","wood");
  trim(x,1.88,z,1.52,.06,.88,"d8b279","wood");
  for(const dx of [-.4,.2]){
    M.decor.push({type:"cyl",x:x+dx,z,y0:1.94,y1:2.11,r:.075,r2:.06,seg:10,color:dx>0?col:chalk,look:"paint"});
  }
  trim(x,1.1,z-s*.44,1.35,.68,.03,col);
}
function island(x,z,col) {
  box(x,1.1,z,1.6,.55,1.16,ink,"paint","metal");
  box(x,1.65,z,.45,1.95,.36,mid,"metalSheet","metal");
  for(const s of [-1,1]){
    trim(x,1.67,z+s*.18,1.35,1.85,.09,col);
    picture(x,2.62,z+s*.24,1.17,1.59,faces(-s),"planMetro",true);
  }
}
// Double voie, canal central de repli et contre-rails.
trim(0,.004,0,108,.02,10,"323d47");
for(const s of [-1,1]){
  const z=s*3.25;
  for(let j=-53;j<54;j+=.78)trim(j,.023,z,.22,.061,2.53,"514945","woodDark");
  for(const dz of [-.76,.76]){
    trim(0,.084,z+dz,108,.095,.137,"738189");
    trim(0,.179,z+dz,108,.02,.095,"c6d4d6");
  }
  trim(0,.03,s*1.23,108,.086,.095,yellow);
  for(let x=-49;x<=49;x+=3.45)lamp(x,.087,s*1.06,.55,.04,.12,"72dbdf");
  // Les quais sont plus hauts que la voie. Marches latérales dans quatre niches.
  for(const dx of [-1,1]) {
    box(dx*31.5,0,s*10.9,45,1.1,11.8,"8d9fa7","tile");
    trim(dx*31.5,1.1,s*5.085,45,.022,.17,"eeeeea");
    trim(dx*31.5,1.106,s*5.49,45,.018,.32,yellow);
    for(let x=9.15;x<53.88;x+=.48)trim(dx*x,1.126,s*5.49,.29,.012,.18,"fadc85");
    // Filets de guidage et signalétique de ligne sur le sol.
    for(const z of [6.42,13.1]){
      trim(dx*31.4,1.115,s*z,44.78,.008,.075,dx>0?"d49264":"40c7ad");
      for(let x=11;x<54;x+=4.8) pole(dx*x,1.115,s*z,.115,.009,"f5ecd2");
    }
    for(let x=10;x<54;x+=2)trim(dx*x,1.101,s*11,.026,.014,10.56,"556f77");
    for(const a of [11.25,50.7])for(let i=0;i<4;i++) {
      // repères jaunes des échelles latérales
      const x=dx*(a+(i-1.5)*.66);
      box(x,0,s*4.986,.66,(i+1)*.275,.26,"f5c642","paint","metal");
    }
    for(const a of [12,22,35,48]) M.ladders.push({x:dx*a,z:s*5,nx:0,nz:-s,y0:0,y1:1.1});
    // Mur du quai avec deux grandes entrées de galerie.
    for(const [a,b] of [[9,15],[20,29],[34,53.6]])box(dx*(a+b)/2,1.1,s*16.6,b-a,4.8,.38,"d9e1dd","tile");
    box(dx*31.4,5.9,s*16.6,44.8,3.85,.38,mid);
    for(const [a,b] of [[9,15],[20,29],[34,53.6]])for(const [y,height,c] of [[1.1,.33,ink],[3.72,.7,dx>0?ochre:green],[4.42,.08,ink]]){
      trim(dx*(a+b)/2,y,s*16.37,b-a,height,.085,c);
    }
    for(const a of [12.5,24.5,46.8]) {
      board(dx*a,4.068,s*16.318,4.7,.61,faces(s),dx>0?"Aurore":"Opaline");
    }
    for(const x of [17.5,31.5]){
      board(dx*x,5.23,s*16.29,4.8,.74,faces(s),"sortie");
      lamp(dx*x,5.72,s*16.34,5.04,.1,.14);
      for (const i of [-1,1]) trim(dx*(x+i*2.48),1.1,s*16.6,.16,4.8,.47,ink);
    }
    // Passerelle au-dessus des voies. Les marches et les nez de marche ont la même empreinte.
    const center=dx*40.5;
    box(center,5.58,s*3.275,4.8,.32,6.55,mid,"metalSheet","metal");
    for(let i=0;i<16;i++) {
      const y=1.1+(i+1)*.30,z=s*(14.3-(i+.5)*.485);
      box(center,1.1,z,4.79,y-1.1,.486,"657882","tile");
      trim(center,q(y),z+s*.205,4.72,.021,.056,yellow);
      for(const edge of [-1,1]) {
        const x=center+edge*2.4;
        box(x,1.1,z,.106,y-1.1+.83,.486,mid,"paint","metal");
        trim(x,y+.83,z,.145,.075,.49,"dfdfe3");
      }
    }
    for(const edge of [-1,1]){
      const x=center+edge*2.344;
      box(x,5.90,s*3.275,.108,.9,6.56,mid,"paint","metal");
      trim(x,6.80,s*3.275,.132,.06,6.55,"dbddd6");
      lamp(x,5.75,s*3.275,.14,.07,6.55,"73ffff");
    }
    const col=dx>0?ochre:green;
    for(const x of [14.2,23.6,33.8,47.7]) {
      const a=dx*x, z=s*9.58;
      box(a,1.1,z,.92,8.34,.97,"a5b9bc","metalSheet","metal");
      for(const [y,h,w,c] of [[1.1,.24,1.21,ink],[2.6,.65,.989,col],[4.92,.31,1.12,ink],[8.52,.94,1.43,mid]])trim(a,y,z,w,h,w+.05,c);
      lamp(a,4.83,z,1.025,.08,1.036);
      trim(a,8.84,s*7.9,.35,.63,16.1,mid);
      for(const i of [-1,1]){
        trim(a+i*.47,2.62,z,.015,.61,.65,ink);
        lamp(a+i*.486,2.884,z,.015,.058,.46,dx>0?"ffae62":"65fff9");
      }
      trim(a,4.07,z,1.01,.71,1.04,ink);
      board(a,4.41,z-s*.536,.98,.61,faces(s),dx>0?"02":"01");
    }
    bench(dx*19.2,s*10.1,s,col); bench(dx*30.4,s*10.1,s,col);
    stationFurniture(dx*21.1,s*15.86,s,col);
    stationFurniture(dx*45.15,s*15.86,s,col);
    island(dx*17.25,s*7.9,col);island(dx*29.9,s*7.9,col);
    picture(dx*26.45,2.73,s*16.355,2.05,1.34,faces(s),dx>0?"tableau1":"tableau3");
    picture(dx*48.8,2.77,s*16.34,1.25,1.61,faces(s),"affiche2",true);
    picture(dx*50.3,2.77,s*16.34,1.25,1.61,faces(s),"affiche7",true);
    // Quais de correspondance et panneaux suspendus face aux voyageurs.
    for(const a of [17.8,30.5,49.6]) {
      board(dx*a,4.56,s*6.712,4.65,.79,faces(s),s>0?"ligneA":"ligneB");
      trim(dx*a,4.105,s*6.78,4.83,.91,.11,ink);
      board(dx*a,4.56,s*6.85,4.65,.79,faces(-s),s>0?"ligneA":"ligneB");
      lamp(dx*a,4.09,s*6.78,4.58,.045,.108,"aefbff");
      for(const side of [-1,1])pole(dx*a+1.68*side,5.014,s*6.78,.034,4.65,mid);
    }
    for (let a=10;a<54;a+=2.8) {
      trim(dx*a,9.36,s*8.41,.098,.26,16.8,mid);
      for(const z of [3,7.7,13.45])lamp(dx*a,9.208,s*z,2.56,.11,.23,z===7.7?"ffedbe":"d7fcff");
    }
    for(const [x,z] of [[11,10],[14,14],[17.6,6.58],[18,12.9],[22.9,7.1],[26.8,14.9],[28.6,11.7],[34.6,6.7],[35.6,13.9],[44.1,12.4],[48.7,7.4],[51,12]])M.spots.push([dx*x,1.1,s*z]);
    for(const [x,z] of [[51,14.6],[24.6,13.55],[11.6,7.12],[45.8,7.8],[31.3,12.8]])M.spawns.push([dx*x,1.1,s*z]);
    M.npcRoutes.push([[dx*12,s*12,1.1],[dx*18,s*12,1.1],[dx*17,s*14.3,1.1],[dx*31,s*14.3,1.1],[dx*31,s*12,1.1]]);
    M.habitants.push({skin:"gentleman",at:[dx*26.5,s*14,1.1],ry:faces(s),act:"phone",fixe:1});
  }
  // Galerie marchande et zones de service, avec raccourcis vers les deux stations.
  box(0,0,s*21.42,107.9,1.1,9.28,s===1?"7c9da1":"a99a92","tile");
  box(0,0,s*26.15,108,10,.35,"213648","metalSheet");
  box(0,6.55,s*21.58,108,.32,9.5,"304052","metalSheet");
  for(const a of [-49,-39,-31,-21,-12,-5,5,12,21,31,39,49]){
    const z=s*(Math.abs(a)%2===1?23.7:20);
    box(a,1.1,z,1.35,4.85,1.35,mid,"tile");
    trim(a,2.6,z,1.4,.35,1.4,blue);
    lamp(a,6.46,s*21.38,5.8,.06,.26);
    if(Math.abs(a)<40)M.spots.push([a,1.1,s*21.8]);
  }
  for(const dx of [-1,1]){
    const col=s===1?wine:blue;
    box(dx*43,1.1,s*23.54,6,1.14,1,col,"wood","wood");
    trim(dx*43,2.22,s*23.54,6.2,.091,1.08,chalk);
    for(let n=-2;n<=2;n+=2) M.decor.push({type:"cyl",x:dx*43+n,z:s*23.36,y0:2.31,y1:2.54,r:.082,r2:.08,seg:12,color:"ffa352",look:"paint"});
    M.habitants.push({skin:s>0?"gentleman":"infirmier",at:[dx*42.95,s*24.59,1.1],ry:faces(s),act:"desk",fixe:1});
    for(let n=-2;n<=2;n++){
      trim(dx*43+n,5.25,s*23.58,.035,1.28,.035,mid);
      lamp(dx*43+n,5.16,s*23.58,.37,.147,.33,s>0?"ffcb87":"91f9ff");
    }
    trim(dx*43,3.98,s*25.8,10.8,1.4,.32,col);
    board(dx*43,4.66,s*25.58,8.64,1.25,faces(s),s===1?"cafe":"info");
    picture(dx*43,3.04,s*25.96,3,1.56,faces(s),s===1?"menuCafe":"planMetro",true);
    for (const r of [-1,1])table(dx*43+r*5,s*20.36,s,col);
    for (const x of [15,27,34]) {
      bench(dx*x,s*25.25,s,col);picture(dx*x,3.41,s*25.935,2.65,1.74,faces(s),"tableau"+(1+Math.floor(x/6)%4));
    }
    box(dx*18,1.1,s*21.2,2.63,1.35,.82,ink,"metalSheet","metal");
    box(dx*8,1.1,s*23,2.9,1.57,1.26,ochre,"wood","wood");
    trim(dx*8,2.12,s*23,2.94,.13,1.29,"dba35f");
    M.spawns.push([dx*37,1.1,s*22.57]);M.spots.push([dx*47.8,1.1,s*22.4]);
  }
  for(let i=0;i<6;i++) {
    const x=(i-2.5)*1.34;
    box(x,1.1,s*19.4,.26,1.04,1.26,"73939e","metalSheet","metal");
    lamp(x,2.15,s*19.11,.178,.03,.32,i===1 || i===5?"fc344a":"40f7ad");
  }
  // Entrées du tunnel et renfoncement au milieu pour remonter sur le quai.
  box(0,0,s*10.9,18.01,1.1,11.8,"60727b");
  box(0,1.1,s*16.61,18.2,8.48,.38,ink);
  for (let n=0;n<6;n++) {
    const x=-7.5+n*3;
    box(x,0,s*5.28,.44,6.59,.5,ink,"metalSheet");
    trim(x,1.1,s*5.0,.35,1.26,.16,yellow);
    trim(x,1.1,s*4.909,.35,.58,.065,mid);
    lamp(x,4.21,s*5.07,.59,.18,.16,"ffcd8d");
    trim(x,5.18,s*2.55,.52,.54,5.45,ink);
    trim(x,5.39,s*11,.31,.35,11.7,"30455b");
    lamp(x,5.29,s*11,.38,.12,2.31,"bad8ff");
  }
  for(const x of [-2.8,2.8])box(x,1.1,s*(x<0?8.45:13.57),1.3,1.48,3.42,mid,"metalSheet","metal");
  M.spots.push([0,1.1,s*10.37],[-4.5,1.1,s*10],[4.5,1.1,s*9]);
  board(0,3.2,s*16.37,5.32,1.18,faces(s),"transfert");
}
// Verrières fermées et pignons techniques.
box(0,9.64,0,108,.36,33.6,"536476","metalSheet");
box(0,5.75,0,18.1,.21,33.6,ink,"metalSheet");
for (const a of [-1,1]){
  box(a*53.81,0,0,.4,9.75,52.1,"415668","metalSheet");
  for(const s of [-1,1]){
    trim(a*53.55,.01,s*3.22,.085,5.02,4.92,"111923");
    for (let n=0;n<5;n++)trim(a*53.43,1+n*.57,s*3.25,.11,.073,4.73,mid);
    lamp(a*53.35,2.92,s*.96,.14,.19,.19,"ff4c35");
    box(a*51.56,.1,s*3.24,.33,1.07,2.31,yellow,"paint","metal");
  }
  M.spots.push([a*40.5,5.90,0],[a*40.5,5.90,4.4],[a*40.5,5.90,-4.4]);
  M.propsGrab.push({k:"chair",x:a*49,y:1.1,z:19.4},{k:"breadstick",x:a*41,y:1.1,z:19.3},{k:"extinguisher",x:a*12.9,y:1.1,z:15.86},{k:"crt",x:a*26.3,y:1.1,z:-20.3});
}
for(let x=-48;x<52;x+=4) {
  trim(x,4.88,0,3.84,.11,.23,mid);
  if(Math.abs(x-40)>4&&Math.abs(x+40)>4)lamp(x,4.84,0,2.14,.055,.11,"86e4e9");
}
const out=path.resolve(__dirname,"../public/data/maps/metro.json");
fs.writeFileSync(out,JSON.stringify(M)+"\n");
