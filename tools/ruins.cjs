// La ville est cuite une fois hors ligne. Les débris utilisent les mêmes matières
// teintées par sommet que les façades, sans objet animé individuel.
module.exports=function ruins({city,m,box,art,cyl,ladder,prop}){
 let seed=31937;const r=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296),pick=a=>a[Math.floor(r()*a.length)];
 const lead="454847",rust="764e39",black="252829",chalk="d8d4be",bone="b3a78a",red="853b31";
 const gravel=["686662","b7aca0","7c8182","757774","4a4949","887367","989999"];
 const fog=m.smog=[],embers=m.embers=[],scars=m.scars=[];
 const overVoid=(x,z)=>city.mouths.some(q=>q.along(x,z)>city.vault.start&&q.along(x,z)<city.vault.end&&
    Math.abs(q.cross(x,z)-city.vault.side)<city.vault.half);
 function imprint(x,z,radius){
   // Aucune flaque ni trace de suie en suspension dans l'ouverture des galeries.
   const {start,end,half,side}=city.vault;
   if(!city.mouths.some(q=>q.along(x,z)>start-radius&&q.along(x,z)<end+radius&&Math.abs(q.cross(x,z)-side)<half+radius))
      scars.push([x,z,radius]);
 }
 // Les grands tracés et les petits accidents ont des graines indépendantes.
 let speck=149;const nick=()=>((speck=Math.imul(speck,16807)>>>0)/4294967296);
 const plate=(id,x,y,z,w,h,rotY=0,rotZ=0)=>art(x,y,z,w,h,.025,"ffffff","ruinSigns",{plate:id,rotY,rotZ});
 // Un segment est défini par ses deux ancrages. Z puis Y est l'ordre de rotation du client.
 function span([x,y,z],[a,b,c],d,color=lead) {
   const dx=a-x,dy=b-y,dz=c-z;
   chunk((a+x)/2,(b+y-d)/2,(c+z)/2,Math.hypot(dx,dy,dz)+d*.35,d,d,color,
     Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(-dz,dx));
 }
 function wire([x,y,z],[a,b,c],sag,broken=false) {
   let prev=[x,y,z];
   for(let j=1;j<=8;j++){
     const t=j/8,p=[x+(a-x)*t,y+(b-y)*t-sag*4*t*(1-t),z+(c-z)*t];
     span(prev,p,.047,black);prev=p;
   }
   if(broken)span(prev,[a-.19,b-1.21,c-.07],.057,rust);
 }
 const chunk=(x,y,z,w,h,d,c,rotZ=0,rotY=0,rotX=0)=>art(x,y,z,w,h,d,c,"ruin",rotX?{rotZ,rotY,rotX}:rotY?{rotZ,rotY}:rotZ?{rotZ}:{});
 const ball=(x,y,z,size,c,sx=1,sy=1,sz=1)=>m.decor.push({type:"sphere",x,y,z,r:size,detail:size<.13?0:1,look:"paint",color:c,sx,sy,sz});
 function rubble(x,z,radius,n,y=0){
   if(!y)imprint(x,z,radius*1.18);
   for(let j=0;j<n;j++){
     const a=r()*6.283,k=r(),size=radius*(.14+.32*r())*(1-k*.75);
     chunk(x+Math.cos(a)*radius*k,y+size*(1-k)*.21,z+Math.sin(a)*radius*k,size*1.55,size*.77,size,pick(gravel),r()-.45,a,r()-.4);
   }
   // Fers à béton ancrés dans la chape. Les gravats anciens de la crypte
   // n'ont ni armatures modernes ni pointes flottantes.
   for(let j=0;j<3;j++){
     const u=x+r()*radius*.51,v=z+r()-.5,a=r()*1.6-.8,b=r()-.5;
     if(y<0||j>Math.abs(Math.round(x*3+z))%4)continue;
     span([u,y-.03,v],[u+radius*.39*a,y+radius*(.38+.26*b),v+radius*.42*b],.045,rust);
   }
 }
 function trash(x,z){
   imprint(x+.6,z+.45,1.35);
   for(let j=0;j<4;j++){
     const a=x+r()*1.45,b=z+r();
     ball(a,.21,b,.26,pick(["363b3b","292d2b","44453e"]),1.13,1.17);chunk(a,.48,b,.12,.11,.13,black,.4);
   }
   chunk(x-.4,0,z,.7,.64,.53,"a5906e",.16,.3);
   for(let j=0;j<7;j++){
     const u=x+r()*4-2,h=.005+r()*.006,v=z+r()*3-1.5,color=pick(["aeaa99","948976","555451"]),rotY=r()*4;
     if(!overVoid(u,v))art(u,h,v,.17,.009,.25,color,"paint",{rotY});
   }
 }
 function burntCar(x,z,yaw,bus=false){
   imprint(x,z,bus?4.9:3.21);
   const C=Math.cos(yaw),S=Math.sin(yaw),col=bus?"a4874e":pick(["6c534a","697875","575b60","5d473f"]);
   const a=(u,y,v,w,h,d,c,tilt=0,lean=0)=>chunk(x+u*C+v*S,y,z-u*S+v*C,w,h,d,c,tilt,yaw,lean);
   const half=bus?4:2.05,cap=bus?2.12:1.5;
   a(0,.23,0,2,.65,half*2,col,-.075);a(0,.8,-.2,1.78,cap-.82,bus?7.5:2,black);
   a(0,cap-.04,-.22,1.96,.15,bus?7.7:2.17,col,.064);
   // Jantes nues, vitres béantes, feux morts, calandre et portière éventrée.
   for(const s of [-1,1]){
     for(const k of [-1,1]){
       const u=s*.96,v=k*(bus?2.92:1.3);
       for(let t=0;t<2;t++)m.decor.push({type:"cyl",axis:"x",len:t?.055:.34,r:t?.19:.36,
          x:x+(u+t*s*.17)*C+v*S,y:.325,z:z-(u+t*s*.17)*S+v*C,rotY:yaw,seg:t?7:10,
          look:"paint",color:t?lead:"20201f"});
     }
     for(let j=0;j<(bus?8:3);j++)a(s*.93,.82,j-1.18-(bus?2.54:0),.085,cap-.81,.108,col);
     a(s*.72,.56,-half-.02,.39,.16,.08,"69372f");
     a(0,.34,s*(half+.04),1.96,.13,.14,"706e67",s*.081);
     if(bus)a(s*1.01,.57,-.05,.066,.103,7.76,"b9a674");
   }
   a(0,.49,half+.01,1.06,.31,.11,black);
   for(let j=0;j<2;j++)a(0,.53+j*.13,half+.073,.91,.036,.04,"797771",-.06);
   if(!bus){
     a(0,1.08,1.34,1.9,.1,1.23,rust,.066,.47);
     a(1.47,.24,-1.13,1.22,.72,.117,col,-.16);
     a(1.5,1.11,-1.13,1.2,.062,.091,lead,-.27);
     a(1.99,.68,-1.13,.07,.34,.09,col);
   }
   if(bus||nick()<.32)embers.push([x+S*1.82,1.02,z+C*1.82,.74]);
   trash(x-1,z-2);fog.push([x,1.2,z,bus?1.17:.74]);
 }
 // Pylônes de signalisation, points de départ des embuscades.
 for(const [x,z,y] of city.poles){
   cyl(x,0,z,.155,y+2.4,"5c6061",.127,"metalSheet");
   cyl(x,0,z,.31,.9,lead);cyl(x,.91,z,.16,.22,"b69347");
   for(let i=1;i<10;i++)chunk(x,y-4.1+i*.51,z,.52,.043,.116,lead);
   chunk(x,y+1.6,z,2.45,.13,.17,lead,.13);
   const to=city.blocks.find(b=>Math.abs(x-b.x)<12&&Math.abs(z-b.z)<12);
   if(to)wire([x-.88,y+1.55,z],[to.x-Math.sign(x)*to.r,Math.min(y+2,to.h-.3),to.z],1.15);
   for(let s of [-1,1])chunk(x+s*.9,y+1.36,z,.13,.46,.12,rust);
   chunk(x+.75,y+1.23,z,.84,.27,.41,"383632",.29);
   rubble(x,z,1.14,9);
 }
 // Ruines des quartiers extérieurs, entrepôts et tours dont il reste les plateaux.
 for(const q of city.mouths)for(let j=-4;j<=4;j++){
   const [x,z]=q.at(93+r()*17,j*21),h=8+r()*38,w=7+r()*9;
   const lean=r()*.14-.07;
   chunk(x,-2,z,w,h,w,pick(["55595b","616868","474b4c"]),lean);
   const cx=x-Math.sin(lean)*h*.5;
   for(let k=0;k<4;k++){
     chunk(cx,h-2.35+k*3,z,w+1,.55,w+1,lead,.03*k);
     for(let s of [-1,1])chunk(cx+s*(w*.4),h-5.2+k*3,z,.61,3.45,.61,lead);
   }
   if(j%2===0)fog.push([x,h-2,z,2.6]);
 }
 for(const [i,{x,z,r:R,h}] of city.blocks.entries()){
   const stone=["a5a8a8","908279","888a88","716a62","a6a39b","878889","625f5b","8b9591"][i%8];
   const low=[3,6,8,9,11,12].includes(i),front=z<0?1:-1;
   box(x,0,z,2*R,h,2*R,stone,"ruin").mat="concrete";
   ladder(x+R+.04,z,h,1,0);ladder(x-R-.04,z,h,-1,0);
   // Parois calcinées, balcons manquants, plaques de blindage, baies murées.
   for(let face=0;face<4;face++){
     const q=city.mouths[face],f=(u,y,depth,w,b,c,d=.14,ang=0,look="ruin")=>{
       const [a,l]=q.at(R+depth,u);
       art(x+a,y,z+l,face%2?w:d,b,face%2?d:w,c,look,ang?(face%2?{rotZ:ang}:{rotX:ang}):{});
     };
     f(0,.025,.57,2*R+1,.11,"929493",1.2);
     // Un angle soufflé par îlot. La structure porteuse reste entière, les restes
     // de maçonnerie dessinent une brèche irrégulière sur les deux pans contigus.
     if(face===i%4||face===(i+1)%4){
       const dir=face===i%4?1:-1;
       for(let y=0;y<h-1;y+=1.05){
         const wide=1+nick()*1.8+1.16*Math.sin(Math.PI*y/h);
         f((R-wide*.5)*dir,y,.095,wide,1.07,"353638",.169);
         f((R-wide)*dir,y,.18,.24+nick()*.45,.63+nick()*.62,"a7a198",.38,nick()-.5);
         if(y>1&&nick()<.42)f((R-wide*.53)*dir,y+.25,.36,wide,.11,rust,.62,nick()-.5);
       }
     }
     const blast=(r()-.5)*R;
     for(let y=.9;y<h-.7;y+=low?4.25:3.18){
       const broken=(y>h*.4 && (i+face)%3!==1)||r()<.25;
       if(broken){
         f(blast,y,.028,R*.85,Math.min(3.35,h-y),"262727",.11);
         // Les échelles restent visibles jusque sur leur palier.
         const opening=face%2===0&&Math.abs(blast)<R*.43+.46;
         const slant=r()*.33-.16;
         if(!opening)f(blast,y+.16,.16,R*.85,.21,"939189",.64,slant);
         for(let j=0;j<4;j++){
           const u=blast+R*(j-1.6)*.21,b=1.7*r()+.2,a=r()*.6-.3;
           if(!opening)f(u,y,.14,.12,b,rust,.09,a);
         }
       }
       if(!low)f(0,y-.28,.1,2*R,.17,lead,.25);
       for(let u=-R+1.8;u<R-1;u+=low?5:3.2){
         if(broken && Math.abs(u-blast)<R*.47)continue;
         if(face%2===0 && Math.abs(u)<1.45)continue;
         const w=low?3.1:i%3===1?1.12:2.08,b=Math.min(h-y-.2,low?2.45:1.91);
         if(b<=0)continue;
         f(u,y,.063,w,b,pick(["212526","181c1f","383b3a","2c2e2d"]),.09);
         if(r()<.38)f(u,y,.13,.12,b,"6b6d6b");
         if(r()<.31){f(u,y+.55,.2,w+.26,.22,"7c6d55",.12,.23);f(u,y+.87,.19,w+.27,.19,"867760",.12,-.33)}
         else if(!low && r()<.34)f(u,y-.08,.41,w+.3,.16,"a09e98",.95,r()*.16-.08);
       }
     }
     for(let j=0;j<3;j++){
       const u=(r()-.5)*R*1.94;
       f(u,h-.17,.035,.05+r()*.24,.36+r()*2,lead,.13,r()*.26-.13);
     }
     const [u,v]=q.at(R+1.5,(face%2?1:-1)*R*.63);
     rubble(x+u,z+v,1.54+r()*1.32,14);
     if((face+i)%2===0)trash(x+u+1,z+v+1);
   }
   // Sur les tables de toit, le centre et les deux sorties d'échelle restent libres.
   const X=x-R*.56,Z=z+R*.55;
   art(x,h-.017,z,2*R+.42,.04,2*R+.42,"6c7171","ruin");
   const floors=[2,4,1,0,1,2,0,3,1,0,2,0,1,4,2,3][i];
   for(let l=0;l<floors;l++){
     const y=h+3*l,w=R*(1.35-.16*l),deep=R*.58,tilt=l===floors-1?.27*(i%2?1:-1):0;
     const level=u=>2.94+u*Math.tan(tilt);
     for(let s of [-1,1])for(let a of [-1,1]){
       if(l===floors-1 && a===1 && s===1)continue;
       const u=s*(w/2-.25);
       chunk(x+u,y,z-R*.61+a*(deep/2-.25),.43,level(u),.43,stone);
     }
     chunk(x,y+2.77,z-R*.61,w+.41,.33,deep+.3,"a8a29a",tilt);
     chunk(x-w*.45,y,z-R*.63,.18,level(-w*.45),deep-.21,lead);
     if(tilt){
       // Armatures arrachées sous la dalle, diagonale de contreventement sur le flanc.
       for(let k=0;k<5;k++){
         const u=w*(nick()-.5),Y=y+level(u),v=z-R*.61+deep*.5;
         span([x+u,Y,v],[x+u+nick()-.5,Y-.6-nick(),v+.38],.06,rust);
       }
       span([x-w*.46,y+.02,z-R*.61+deep*.44],[x-w*.46,y+level(-w*.46),z-R*.61-deep*.44],.18,lead);
     }
     if(l%2===0)chunk(x,y,z-R*.82,w-.38,1.67,.14,stone,.12);
   }
   rubble(x+R*.55,z-R*.55,1.8,14,h);rubble(X,Z,2,14,h);
   // Identité propre à chaque îlot.
   if(i===0||i===7){
     chunk(x,h+1,z+R-.21,4,.83,.34,red);chunk(x,h-.64,z+R-.24,.8,4,.3,red);
     for(let s of [-1,1])chunk(x+s*1.4,h,z+R-.24,.14,1,.14,lead);
   }else if(i===5||i===13){
     for(let k=0;k<6;k++){
       for(const a of [-1,1])chunk(X+a*.65,h+2*k,Z,.097,2.07,.11,rust);
       chunk(X,h+2*k-.2,Z,.08,2.43,.09,lead,k%2?.59:-.59);
     }
     for(let j=0;j<4;j++)chunk(X,h+9+j,Z,4.6-j*.72,.11,.15,lead,.11);
   }else if(i===6||i===8||i===3){
     for(let k=0;k<2;k++){
       const X1=x+(k?1:-1)*R*.57,H=4+k*3;
       cyl(X1,h,Z,1.86,H,"737675",1.86,"metalSheet");cyl(X1,h+H,Z,1.91,.83,lead,.27);
       for(const y of [1,H-.8])cyl(X1,h+y,Z,1.9,.18,rust);
     }
   }else if(i===2||i===9||i===14){
     chunk(x,h+1,z+R-.71,2*R-.4,3,.33,lead,.11);
     for(let j=-1;j<=1;j++)chunk(x+j*R*.65,h,z+R-.62,.18,3.2,.17,rust);
   }else if(i===10){
     // Clocher mutilé, au-dessus de la bouche de l'abri.
     for(let a of [-1,1])for(let b of [-1,1])chunk(X+a*1.36,h,Z+b*1.36,.62,6,.62,stone);
     chunk(X,h+6,Z,3.9,.46,3.9,stone,.09);cyl(X,h+6.4,Z,2.7,4,lead,.25,"ruin",4);
     chunk(X,h+10.2,Z,.18,2.5,.19,lead);chunk(X,h+11.7,Z,1.75,.19,.19,lead);
   }else{
     cyl(X,h,Z,1.48,4.1,"655e54",1.52,"metalSheet");cyl(X,h+4.1,Z,1.59,.91,lead,.08);
   }
   if(i%3!==0)fog.push([x+R*.42,h,z-R*.52,.9+r()]);
   const side=z<0?z+R+.18:z-R-.18;
   chunk(x+1,0,side,4,2.85,.25,black);
   for(let k=0;k<3;k++)chunk(x+1,.51+k*.62,side+front*.2,4.2,.21,.17,"8c765c",r()*.54-.27);
   // Chaque façade fait face au centre. L'enseigne usée, les affiches et le
   // fléchage de la crypte sont prélevés sur la même planche de lettrages.
   const tilt=(nick()-.5)*.21,face=front===1?0:Math.PI;
   const seq=(u,y,v,w,b,d,c,t=0)=>chunk(x+u,y,side+front*v,w,b,d,c,t,face);
   const label=(n,u,y,v,w,b,t=0)=>plate(n,x+u,y,side+front*v,w,b,face,t);
   seq(0,2.84,.56,7.32,1.18,.34,lead,tilt);
   label(i,0,2.9,.75,7.15,1.06,tilt);
   for(let s of [-1,1])seq(s*2.66,3.25,.28,.103,.14,.84,rust);
   // Baies de chargement, marquises, devantures déco et abris d'urgence.
   if([3,6,8,12].includes(i)){
     for(let n=0;n<7;n++)seq(.96,.19+n*.34,.27,4.09,.19,.23,"75766f",n===6?.12:0);
     for(let s of [-1,1])for(let k=0;k<6;k++)seq(1+s*2.24,.1+k*.44,.28,.29,.47,.32,k%2?"b29760":black);
     seq(0,3.93,1.12,9,.22,2.8,"747474",-.08);
     for(let n=0;n<4;n++)seq(-3+n*2,4,1.03,.13,.15,2.43,lead);
   }else if([1,2,11,14].includes(i)){
     const c=i===11?"a85b45":"767770";
     for(let n=0;n<9;n++){
       if(n===6)continue;
       const u=(n-4)*.87;
       seq(u,2.56,1.11,.85,.145,2.35,n%2?c:"b7ab91",n===7?-.25:0);
       seq(u,2.23+(n===7?-.1:0),2.23,.86,.38,.135,n%2?c:"b7ab91");
     }
     for(let s of [-1,1])for(let j=0;j<4&&j*2<h;j++)
       seq(s*(R-.94),j*2,.18,.83,Math.min(h-j*2,1.98),.78,j%2?lead:"afa899");
   }else{
     const c=[0,7].includes(i)?red:"6b776d";
     seq(-3.69,.2,.35,1.92,2.12,.47,c);
     if(c===red){seq(-3.69,1.15,.65,1.49,.42,.13,chalk);seq(-3.69,.64,.65,.42,1.48,.13,chalk)}
     else label(17,-3.69,.7,.61,1.71,.82);
     for(let s of [-1,1]){
       const u=s*(R-1.54);
       seq(u,0,.32,.2,h,.31,rust);
       seq(u,h*.6,.3,.41,.19,.61,lead);
       seq(u*.82,h*.57,.56,2.04,1.21,.76,"797b79");
       for(let k=0;k<5;k++)seq(u*.82,h*.57+.13+k*.21,.94,1.76,.067,.06,black);
     }
   }
   if([2,9,14].includes(i)){
     // Affiches à moitié arrachées et barres traversantes visibles par les brèches.
     for(let k=-1;k<=1;k++){
       const u=k*R*.56;
       label(18+k,u,h+1.97+u*Math.tan(.11),front*(z+R-.71-side)+.21,R*.53,1.06,.11*front);
     }
   }
   if(i%2)prop(pick(["chair","crt","extinguisher","breadstick"]),x+2,z+R+1.6);
 }
 for(let x=-78;x<80;x+=5)for(let z of [-72,-36,0,36,72]){
   for(let f of [0,1]){
     const X=f?z:x,Z=f?x:z;
     if(r()>.39)art(X,.006,Z,f?.105:2.45,.008,f?2.45:.105,"ad9c75");
     const d=r()*4.3-2;
     if(r()>.4)imprint(X+d,Z-d,.63+r()*1.04);
     for(let j=0;j<2;j++){
       const a=X+4*r()-2,b=Z+4*r()-2;
       if(!overVoid(a,b))chunk(a,-.009,b,.06+r()*.28,.05+r()*.13,.08+r()*.21,pick(gravel),.15,r()*4);
     }
   }
 }
 for(const [x,z] of [[-31,-42],[30,-25],[42,6],[7,38],[-38,25],[-7,-34],[-12,8],[9,-11],[-4,16],[58,40],[-45,72],[12,72],[-70,-27]]){
   const angle=r()>.52?.29:1.2;
   const u=x-Math.sin(angle)*6,h=Math.cos(angle)*6;
   span([x,-.03,z],[u,h,z],.17,lead);
   chunk(u,h-.09,z,2,.19,.31,lead,angle);
   chunk(u+.69*Math.cos(angle),h+.69*Math.sin(angle)-.19,z,.62,.12,.38,"858379",angle);
   if(angle<.5)wire([u-.7,h-.19,z],[u+.5,h-1.31,z],.88,true);
   rubble(x,z,2.25,21);trash(x-1,z+1);
 }
 for(const [x,z,a,b] of [[-28,-40,.68,1],[28,42,.75],[-41,27,1.3],[43,-28,2],[6,-59,-.24],[-7,62,-.81,1],[8,10,.68],[-7,-8,-.92],[-30,7,1],[10,-35,1.3],[37,56,.43],[-66,-28,1.1],[-22,-34,1.4],[-32,49,-.37]]){
   burntCar(x,z,a,b);rubble(x+2,z-1,2.7,18);
 }
 // Câbles sous charge et câbles rompus dans les rues latérales uniquement.
 for(const [i,j] of [[0,1],[1,2],[1,5],[4,8],[6,7],[6,10],[8,9],[9,13],[11,15],[13,14],[14,15]]){
   const A=city.blocks[i],B=city.blocks[j];
   const mount=(b,o)=>[b.x+Math.sign(o.x-b.x)*(b.r-.36),b.h+2.3,b.z+Math.sign(o.z-b.z)*(b.r-.46)];
   const a=mount(A,B),b=mount(B,A);
   for(const p of [a,b])chunk(p[0],p[1]-2.36,p[2],.1,2.63,.13,lead);
   wire(a,b,1.2+nick()*.42);
   if(i%2)wire([a[0],a[1]-.5,a[2]],[a[0]*.8+b[0]*.2,a[1]-2.9,a[2]*.8+b[2]*.2],.71,true);
 }
 // Marques d'évacuation au sol, avaloirs et rails affleurant sous le goudron.
 for(const q of city.mouths){
   for(let k=0;k<8;k++){
     const [x,z]=q.at(12,-3.3+k*.91);
     if(k!==5)chunk(x,.004,z,q.u?2.6:.45,.009,q.u?.45:2.6,k%2?"938e81":"88877d",0,nick()*.05);
   }
   for(const a of [10,32,49,65]){
     const [x,z]=q.at(a,-4.3);
     cyl(x,.001,z,.55,.023,lead,.55,"ruin",10);
     for(let j=-2;j<=2;j++)chunk(x,.024,z+j*.153,.8-.11*Math.abs(j),.006,.055,black);
   }
 }
 // Viaduc éventré, travées tombées en accordéon, fers saillants.
 for(let i=0;i<7;i++){
   const z=-69+i*12,y=i===2?4:i===3?1.8:7.2;
   chunk(69,0,z,1.64,y,1.1,"979894",.08);
   chunk(69,y,z,7,.8,11.6,"818383",i*.029,0,i===2?.54:i===3?-.12:.034);
   for(let s of [-1,1]){
     const tilt=i*.029,bend=i===2?.54:i===3?-.12:.034;
     chunk(69+s*3*Math.cos(tilt),y+.72+s*3*Math.sin(tilt),z,.3,.54,11.6,lead,tilt,0,bend);
     if(i===2||i===3)for(let j=-1;j<=1;j++){
       const x=69+s*2.46+j*.34,Y=y+.34-(i===2?1:-1)*5.4*Math.sin(bend);
       span([x,Y,z+(i===2?1:-1)*4.6],[x+nick()*.54,Y-.89,z+(i===2?1:-1)*6.91],.097,rust);
     }
   }
   rubble(69,z-2,3,19);
 }
 // Charniers et galeries. Les volumes de collision ne contiennent que le gros œuvre.
 const {floor,half,hub,start,end,steps,side}=city.vault;
 const stone=(x,y,z,w,h,d,c="aaaaa6")=>Object.assign(box(x,y,z,w,h,d,c,"vaultStone"),{mat:"concrete",climbable:false});
 const sand=["aea898","b6b3a8","a6a29b","928f88","c1bdb1"];
 function candle(x,y,z,scale=1){
   const h=.34*scale;
   cyl(x,y,z,.087*scale,h,"d9c6a6",.073*scale,"paint",7);
   cyl(x,y+h,z,.049*scale,.146*scale,"ffca7d",.005,"light",6);
   embers.push([x,y+h+.059*scale,z,scale]);
 }
 // Claveaux jointifs. Les extrémités des cordes sont calculées sur la même
 // ellipse pour les quatre orientations et pour les cintres de la grande salle.
 function arch(q,a,b,y,rx,ry,thickness,depth,lining=false){
   const N=rx>3?15:11, turn=Math.atan2(-q.u,-q.v);
   let U=rx,V=0;
   for(let i=1;i<=N;i++){
     const angle=i*Math.PI/N,u=Math.cos(angle)*rx,v=Math.sin(angle)*ry;
     const [x,z]=q.at(a,b+(u+U)*.5),key=!lining&&i===(N+1)*.5;
     const h=thickness*(key?1.37:1);
     chunk(x,y+(v+V-h)*.5,z,Math.hypot(u-U,v-V)+thickness*.19,h,depth+(key?.12:0),
          lining?"787973":key?"d3be9e":pick(sand),Math.atan2(v-V,u-U),turn);
     U=u;V=v;
   }
 }
 const pier=4.82;
 for(const x of [-pier,pier])for(const z of [-pier,pier]){
   cyl(x,floor,z,.69,.22,"b3ae9d",.64,"ruin",8);
   cyl(x,floor+.21,z,.59,.26,"837e72",.42,"ruin",8);
   cyl(x,floor+.46,z,.417,1.95,"bbb1a1",.38,"ruin",9);
   for(let y=1;y<2.25;y+=.59)cyl(x,floor+y,z,.432,.071,"747168",.43,"ruin",9);
   cyl(x,floor+2.35,z,.43,.36,"c4bba7",.75,"ruin",8);
   chunk(x,floor+2.7,z,1.36,.17,1.36,"bcb3a4");
   chunk(x,floor+2.87,z,.82,1.28,.82,"978f80");
   candle(x*.88,floor,z*.88,.91);
 }
 // Rosace centrale aux dalles fendues. L'éclairage provient des veilleuses.
 for(let k=0;k<32;k++){
   const a=k*Math.PI/16;
   for(let b of [2.04,2.67]){
     chunk(Math.cos(a)*b,floor+.001,Math.sin(a)*b,.13,.016,b*.179,k%4===0?"b4a06e":"706250",0,-a);
   }
   if(!(k%2))chunk(Math.cos(a)*2.34,floor+.009,Math.sin(a)*2.34,.32,.016,.149,"a69266",0,-a);
 }

 stone(0,floor-.4,0,hub*2,.4,hub*2);stone(0,-.38,0,hub*2,.34,hub*2,"77797a");
 for(const [j,q] of city.mouths.entries()){
   function local(k,a,y,b,w,h,d,c,...rest){const [x,z]=q.at(a,b);return k(x,y,z,j%2?d:w,h,j%2?w:d,c,...rest)}
   const [a,b]=q.at(start,side-half),[c,d]=q.at(end,side+half);
   m.holes.push([Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)]);
   const slab=(a,y,b,w,h,d,c)=>local(stone,a,y,b,w,h,d,c);
   slab((hub+end)/2,floor-.4,side,end-hub,.4,half*2);
   slab((hub+start)/2,-.4,side,start-hub,.36,half*2);
   slab(end+.16,floor,side,.32,-floor,half*2);
   for(let s of [-1,1]){
     slab((hub+end)/2,floor,side+s*(half+.15),end-hub+.1,-floor,.3);
     const extent=hub-half-s*side;
     slab(hub+.15,floor,s*(hub-extent*.5),.3,-floor,extent);
     for(let k=0;k<4;k++)local(chunk,start+1+k*2.8,.02,side+s*(half+.12),2.43,.34,.36,lead);
     for(let l=0;l<3;l++)local(chunk,11.87+l*2.87,floor+1.08,side+s*(half-.03),1.13,.84,.14,"48463f");
   }
   for(let k=0;k<steps;k++){
     const height=-floor*(k+1)/steps;
     slab(start+(k+.5)*(end-start)/steps,floor,side,(end-start)/steps+.004,height,half*2,"999997");
   }
   arch(q,pier,0,floor+2.67,pier,1.23,.33,.66);
   arch(q,(start+hub)/2,side,floor+2.18,half,1.83,.19,start-hub,true);
   for(const arc of [10.45,13.59,16.79,28.5]){
     const top=arc===28.5,y=top?0:floor;
     for(let s of [-1,1]){
       const b=side+s*2.38;
       local(chunk,arc,y,b,.63,2.22,.44,"bcb7ac");
       local(chunk,arc,y,b,.81,.37,.68,"a9a191");
       local(chunk,arc,y+1.94,b,.76,.24,.69,"b1aa97");
       if(top){
         local(chunk,arc,y+.48,b,.66,.61,.47,"6e6559");
         local(chunk,arc,y+1.81,b,.72,.11,.51,"9a8150");
       }
     }
     arch(q,arc,side,y+2.14,2.38,1.74,.45,.59);
     if(top){
       local(chunk,arc,3.14,side,.69,.58,3.13,lead);
       for(const s of [-1,1]){
         const [x,z]=q.at(arc+.354*s);
         plate(16,x,3.14,z,3.11,.58,Math.atan2(q.u*s,q.v*s));
       }
     }
   }
   const [x,z]=q.at(end+.57,side+half+1.05);rubble(x,z,1.24,11);
   for(let k=-8;k<3;k+=2.18){
     local(chunk,hub-.18,floor,k-.99,.4,3.51,.16,"988f7e");
     for(let tier=0;tier<3;tier++){
       local(chunk,hub-.05,floor+.29+tier*1.13,k,.11,.9,1.86,"161718");
       local(chunk,hub-.31,floor+.17+tier*1.13,k,.65,.13,2.01,"9e998f");
       const base=floor+.302+tier*1.13,filled=nick();
       if(filled<.13){
         // Niches maçonnées et tablettes funéraires.
         local(chunk,hub-.24,base,k,.16,.89,1.86,"71695e");
         local(chunk,hub-.35,base+.24,k,.095,.41,.71,"ab956e");
         local(chunk,hub-.41,base+.3,k,.044,.28,.068,lead);
         local(chunk,hub-.41,base+.46,k,.044,.053,.22,lead);
         continue;
       }
       const dir=nick()<.45?-1:1;
       if(filled>.24){
         const off=k+dir*(.34+.28*nick()),delta=(nick()-.5)*.56;
         const [x,z]=q.at(hub-.43,off),y=base+.225;
         ball(x,y,z,.185,filled>.71?bone:"918772",.91,1.11,.9);
         local(chunk,hub-.47,base,off,.183,.127,.221,"a09478");
         for(const s of [-1,1]){
           const a=delta+s*.43,dx=.148*Math.cos(a),db=.148*Math.sin(a);
           ball(x-q.u*dx-q.v*db,y-.011,z-q.v*dx+q.u*db,.048,"171615");
         }
       }
       for(let n=0;n<1+Math.floor(filled*4);n++){
         const u=hub-.41+nick()*.12,b=k-dir*(.21+nick()*.14);
         const [x,z]=q.at(u,b);
         chunk(x,base+.062*n,z,.62+nick()*.38,.075,.09,n%2?"968167":"6c5a43",nick()*.14-.07,Math.atan2(-q.u,-q.v)+nick()*.26-.13);
       }
     }
   }
   for(const [a,b] of [[9,-7.4],[9,1.54],[11.89,side-1.91],[15.12,side+1.9],[23,side-1.99]]){
     const y=a<start?floor:floor-floor*(1+Math.floor((a-start)*steps/(end-start)))/steps;
     const [x,z]=q.at(a,b);
     candle(x,y,z,1.24);
     candle(x+.19*q.v,y,z-.19*q.u,.72);
   }
   for(const b of [-5.86,-1.53]){
     const [x,z]=q.at(8.79,b);
     cyl(x,-1.44,z,.028,1.07,rust,.028,"ruin",5);
     cyl(x,-1.54,z,.18,.16,lead,.05,"ruin",6);
     cyl(x,-1.83,z,.13,.29,"ffb75e",.13,"light",6);
     cyl(x,-1.88,z,.18,.063,lead,.18,"ruin",6);
     embers.push([x,-1.71,z,1.74]);
   }
   const [tx,tz]=q.at(6,0);rubble(tx,tz,1.2,12,floor);
 }
 chunk(0,-1.41,-9.38,4.43,.72,.21,lead);
 for(const s of [-1,1])chunk(1.7*s,-.72,-9.41,.082,.36,.082,rust);
 plate(16,0,-1.41,-9.25,4.38,.72);
 prop("extinguisher",2,-6,floor);prop("chair",-5,4,floor);
};
