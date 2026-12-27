// Ornemente les volumes jouables sans ajouter de colliders ni déplacer les
// points d'apparition. Les formes partagent paint et light, teintés par sommet.
module.exports=function decorate({m,art,cyl,colors}){
 const {id,half:H}=m,pi=Math.PI,tau=2*pi,C=Math.cos,S=Math.sin;
 const gold="e5ac50",ivory="fff0c7",lamp="ffe4a0",red="bf2544",wine="611938",ink="22263d",teal="20818d";
 function piece(x,y,z,w,h,d,c,yaw=0,lit=false){
   art(x,y,z,w,h,d,c,lit?"light":"paint",yaw?{rotY:yaw}:{});
 }
 function beam([x,y,z],[a,b,c],w,color,d=w,lit=false){
   const u=a-x,v=b-y,t=c-z;
   art((x+a)/2,(y+b-w)/2,(z+c)/2,Math.hypot(u,v,t)+.01,w,d,color,lit?"light":"paint",
       {rotZ:Math.atan2(v,Math.hypot(u,t)),rotY:Math.atan2(-t,u)});
 }
 function round(x,y,z,r,w,h,c,n=24,lit=false){
   for(let k=0;k<n;k++){
     const a=k*tau/n;
     piece(x+C(a)*r,y,z+S(a)*r,w,h,2*r*Math.tan(pi/n)+.014,c,-a,lit);
   }
 }
 // Coordonnées des quatre façades et des décors placés au-delà des limites.
 function rim(side,p,y,q,w,h,d,c,lit=false){
   const a=side*pi/2;
   piece(C(a)*p+S(a)*q,y,C(a)*q-S(a)*p,w,h,d,c,a,lit);
 }
 const pair=[-1,1];
 if(id==="funfair"){
   // Place centrale, couronnes peintes, deux allées colorées au pied des stands.
   for(const s of pair){
     piece(s*24,.005,0,16,.01,86,"c7a277");
     for(const x of [16.2,17,31.7])piece(s*x,.018,0,.31,.008,86,x===17?ivory:teal);
     for(let k=-10;k<=10;k++)piece(s*18.5,.021,k*4,.95,.011,.95,colors[(k+10)%6],.785);
   }
   for(const z of [-24,14]){
     const x=0,r=z===14?11:13;
     cyl(x,.003,z,r,.021,"d5ae79",r,"paint",36);
     for(const d of [r-1.2,r-.3])round(x,.026,z,d,.37,.015,d===r-.3?teal:red,36);
     for(let k=0;k<24;k++){
       const a=k*pi/12;
       piece(x+C(a)*(r-2.4),.029,z+S(a)*(r-2.4),.69,.018,.69,k%2?ivory:gold,pi/4-a);
     }
   }
   for(const s of pair)for(let z=-35;z<=35;z+=14){
     const x=s*29,c=colors[(35+z)/14];
     for(const p of pair){
       piece(x+p*4.68,0,z+2.87,.42,3.53,.42,ivory);
       piece(x+p*4.68,3.53,z+2.87,.33,1.59,.33,gold);
       piece(x+p*4.68+.61,4.54,z+2.87,1.23,.57,.11,c);
     }
     for(let k=-5;k<=5;k++){
       piece(x+k,2.96,z+3.5,.988,.4,.17,k%2?c:ivory);
       piece(x+k,3.14,z+3.61,.15,.15,.06,lamp,0,true);
     }
     piece(x,1.33,z-2,8,.12,.88,gold);
     for(let i=-2;i<=2;i++){
       const v=x+i*1.48;
       piece(v,2.12,z-2.79,1,.75,.17,ivory);
       piece(v,2.22,z-2.67,.5,.5,.09,c);
     }
     for(let u=-3;u<=3;u++)piece(x+u,.15,z+3.22,.76,.59,.073,ivory,.01);
   }
   // Carrousel à chapiteau côtelé, chevalets dorés et petits chevaux de bois.
   for(let j=0;j<24;j++){
     const a=j*pi/12,x=C(a),z=S(a);
     beam([x*.32,9,14+z*.32],[x*9,5.07,14+z*9],.106,j%2?gold:ivory,j%2?.23:1.03);
     piece(x*8.88,4.51,14+z*8.88,.31,.6,2.36,j%2?gold:red,-a);
     piece(x*9.06,4.68,14+z*9.06,.13,.21,.21,lamp,-a,true);
     if(j%2)continue;
     const X=x*6,Z=14+z*6;
     for(const s of pair)piece(X+s*.55,.43,Z,.2,.5,.33,"794629",s*.22);
     piece(X,1.56,Z,.69,.17,.79,wine);
     piece(X+.87,1.7,Z,.65,.34,.44,ivory);
     piece(X+.66,1.86,Z,.24,.36,.35,"784222");
     for(const s of pair)piece(X+.82,1.98,Z+s*.23,.095,.08,.053,ink);
   }
   round(0,4.4,14,8.93,.22,.12,ivory,24,true);
   cyl(0,9,14,.14,2.75,gold);
   piece(1.23,10.61,14,2.56,1,.13,red);
   // Grande roue ajourée, nacelles vitrées, moyeu et suspension latérale.
   for(const s of pair){
     beam([s*11,1,-24],[0,16,-24],.63,teal,.84);
     beam([s*11,15,-24],[0,16,-24],.47,gold,.87);
   }
   for(let j=0;j<20;j++){
     const a=j*pi/10,x=C(a)*14,y=16+S(a)*14,c=colors[j%6];
     piece(x,y-.49,-24,2.61,.97,2.09,"214b66");
     piece(x,y+.74,-24,2.81,.21,2.36,ivory);
     for(const s of pair)piece(x+.82*s,y-.66,-22.91,.12,1.45,.12,gold);
     piece(x,y-.95,-22.9,2.35,.46,.11,c);
     beam([C(a)*11.87,16+S(a)*11.87,-23.74],[C(a+pi/10)*11.87,16+S(a+pi/10)*11.87,-23.74],.17,c,.17,true);
   }
   for(let j=0;j<2;j++)m.decor.push({type:"cyl",axis:"z",x:0,y:16,z:-24,len:j?2.4:2,r:j?1.13:2.18,seg:20,color:j?red:gold,look:j?"light":"paint"});
   // Guirlandes en travers des allées. Les câbles restent hauts et les
   // ancrages sont sur les stands ou au-delà de la palissade.
   for(const z of [-35,-7,7,35]){
     for(const s of pair)piece(s*24.32,3.4,z,.19,6.83,.19,teal);
     const at=k=>[k*2.026,6.55+k*k*.024,z];
     for(let k=-12;k<12;k++){
       beam(at(k),at(k+1),.067,ink);
       const [x,y]=at(k);
       piece(x,y-.29,z,.19,.32,.19,k%2?lamp:"f17566",0,true);
       if(k%2===0)cyl(x+1,y-.68,z,.035,.62,colors[(k+12)%6],.39,"paint",4);
     }
   }
   // Montagnes russes hors piste. Deux rails réels sur traverses et chevalets.
   const track=t=>[76*C(t),13+8*S(5*t)+3*C(9*t),76*S(t)];
   for(let i=0;i<96;i++){
     const a=i*tau/96,b=(i+1)*tau/96;
     const [x,y,z]=track(a);
     for(const s of pair)beam([x+s*C(a),y,z+s*S(a)],[(76+s)*C(b),track(b)[1],(76+s)*S(b)],.35,red);
     beam([x-1.22*C(a),y-.22,z-1.22*S(a)],[x+1.22*C(a),y-.22,z+1.22*S(a)],.28,gold);
     if(!(i%3))for(const s of pair)beam([x+s*3*C(a),0,z+s*3*S(a)],[x,y-.33,z],.37,teal);
   }
   for(let side=0;side<4;side++)for(let i=-2;i<=2;i++){
     const a=side*pi/2,x=C(a)*i*19+S(a)*55,z=C(a)*55-S(a)*i*19;
     cyl(x,0,z,6,5,colors[(i+side+2)%6],6,"paint",10);
     cyl(x,5,z,6.5,5,"f6c366",.14,"paint",10);
     cyl(x,10,z,.13,2,ivory);
     piece(x+1,11,z,2.1,.96,.14,red);
   }
   return;
 }
 if(id==="casino"){
   // Moquette Art déco et motif en étoile sous chaque lustre.
   for(const s of pair){
     for(const x of [4.3,4.76,8.1,19.7,20.2])piece(s*x,.005,0,x===4.3?.32:.091,.012,70,gold);
     for(const z of [-26,-13,0,13,26]){
       const x=s*14;
       piece(x,.003,z,9.6,.012,8.1,wine);
       for(const t of pair){
         piece(x+4.67*t,.014,z,.123,.012,8,gold);
         piece(x,.015,z+3.94*t,9.41,.012,.11,gold);
         piece(x+2.07*t,1.063,z,1.31,.021,1.75,"194339");
         for(let n=-1;n<=1;n++){
           piece(x+2*t,1.09,z+n*.51,.61,.026,.44,ivory,n*.12);
           piece(x+2*t,1.12,z+n*.51,.17,.019,.17,n?ink:red,.74);
         }
       }
       for(let k=-1;k<=1;k++){
         cyl(x+k*2,.7,z+2.55,.45,.16,red);
         cyl(x+k*2,.1,z+2.55,.43,.083,ink);
       }
     }
     for(let k=-10;k<=10;k++){
       const x=s*30,z=k*3;
       piece(x-s*1.15,.85,z,.39,.12,1.69,gold);
       for(let j=-1;j<=1;j++)piece(x-s*1.171,1.38,z+j*.42,.075,.17,.16,[red,ink,teal][(k+j+12)%3]);
       piece(x-s*1.08,1.99,z,.12,.17,1.63,gold);
     }
     // Balustrade ajourée, interrompue aux paliers des deux échelles.
     for(let z=-32;z<=32;z+=2){
       const x=s*21.72;
       if(Math.abs(z)===22)continue;
       piece(x,4.38,z,.19,1.16,.19,gold);
       piece(x,5.44,z,.28,.17,2.03,gold);
       piece(x,4.46,z,.22,.12,2.03,"c38851");
     }
     piece(s*21.38,4.05,0,.28,.18,65,"ffba52",0,true);
     piece(s*26,4.38,0,5.85,.012,63,wine);
     for(const t of pair)piece(s*26+t*2.82,4.393,0,.16,.012,63,gold);
     for(let z=-21;z<22;z+=14){
       const x=s*6;
       for(const y of [0,.51,6.61,6.98])cyl(x,y,z,.91,.19,y===.51?ivory:gold,.91,"paint",8);
       for(const p of pair)piece(x+p*.51,.7,z,.08,5.8,.39,"664231");
       if(z===-21)piece(x,7.8,0,.57,.55,69,gold);
       if(s===1)piece(0,7.9,z,12,.42,.6,"7f4039");
     }
   }
   for(const z of [-14,0,14]){
     for(let k=0;k<16;k++){
       const a=k*pi/8;
       piece(2.1*S(a),.003,z+2.1*C(a),.45,.016,k%2?1.35:2.64,k%2?gold:"ddb47a",a);
       const y=k%2?6.36:5.91;
       piece(2.85*S(a),y,z+2.85*C(a),.19,7.14-y,.19,lamp,a,true);
       if(!(k%2))beam([0,8.1,z],[2.85*S(a),7.12,z+2.85*C(a)],.082,gold);
     }
     round(0,.007,z,3.79,.17,.013,gold);
     round(0,7,z,2.85,.24,.31,gold,16);
     round(0,6.41,z,1.7,.19,.33,lamp,16,true);
     for(const s of pair)beam([s*6,8.11,z],[0,8.11,z],.25,gold);
     cyl(0,5.31,z,.33,1.98,gold,1.4,"paint",12);
   }
   for(let side=0;side<4;side++){
     rim(side,0,0,H+1,74,13,1,wine);
     for(let j=-5;j<=5;j++){
       const p=j*6.48;
       rim(side,p,1,H+.43,5.79,11.44,.25,"381935");
       rim(side,p,3.9,H+.25,4.77,7.3,.23,"8a2945");
       rim(side,p,5,H+.1,3.81,5.31,.24,wine);
       rim(side,p,0,H-.09,.19,12.71,.25,gold);
       rim(side,p,5.63,H-.23,.13,3.99,.12,lamp,true);
     }
     for(const y of [3.74,11.3,12.74])rim(side,0,y,H-.17,72,.23,.63,gold);
     rim(side,0,11.87,H-.26,72,.12,.37,lamp,true);
   }
   // Porte blindée, garniture circulaire et poignées du coffre.
   for(let j=0;j<2;j++)m.decor.push({type:"cyl",axis:"z",x:0,y:1.8,z:-21.62,len:j?.54:.34,r:j?1.22:1.66,seg:20,color:j?"34435d":gold,look:"paint"});
   for(let j=0;j<8;j++){
     const a=j*pi/4;
     beam([0,1.8,-21.27],[C(a)*.95,1.8+S(a)*.95,-21.27],.12,gold);
   }
   for(const s of pair)piece(s*4.71,0,-22,.31,4.4,.37,gold);
   for(let j=-7;j<=7;j++)piece(j*.77,6,-22,.18,.19,.2,lamp,0,true);
   return;
 }
 if(id==="tokyo"){
   // Ligne d'horizon découpée et antennes. Les tours et leur couronnement
   // restent au-delà des murs. Deux couleurs de fenêtre par groupe d'étages.
   for(let side=0;side<4;side++)for(let j=-4;j<=4;j++){
     const p=j*15,k=j+side*9+4,h=15+(k*19)%38,q=65+(k*7)%14;
     rim(side,p,-1,q,13,h,12,k%2?"232542":"322741");
     rim(side,p,h-1,q,8,2,6,"394260");
     rim(side,p,h+.78,q,.27,5,.27,"505773");
     rim(side,p,h+5.65,q,.42,.5,.42,"f03d62",true);
     for(let y=4;y<h-2;y+=3){
       const x=(y+k)%3;
       rim(side,p-2+x,y,q-6.12,7+x,.75,.16,(y+k)%4?"607ccf":"ffb171",true);
       rim(side,p+4.87,y,q-6.12,1.27,.57,.16,"737cae",true);
     }
   }
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
     const x=i*32,z=j*32,k=(i+1)*3+j+1,c=colors[k%6];
     for(const s of pair){
       // Trames verticales, liserés de sécurité et armatures des enseignes.
       for(let n=-4;n<=4;n++){
         piece(x+n*2.5,0,z+s*11.568,.37,11.87,.18,ink);
         piece(x+s*11.568,0,z+n*2.5,.18,11.87,.37,ink);
       }
       piece(x+s*10.8,12,z,.16,.028,21.6,c,0,true);
       piece(x,12,z+s*10.8,21.6,.028,.16,c,0,true);
       piece(x+s*2.17,14.27,z,.18,3.63,.24,ink);
       piece(x+s*4.66,14.9,z,.14,2.87,.14,c,0,true);
       piece(x+s*8,18,z+7,.23,.36,.23,"ff4367",0,true);
       for(let u=-2;u<=2;u++)piece(x+u,12.31,z+s*2.51,.46,1.53,.11,ink);
       for(let v=-1;v<=1;v++)piece(x-2.2,12.66+.38*v,z+s*2.55,1.2,.1,.14,"629ad6",0,true);
       for(let u=-3;u<=3;u++){
         if(i<1)piece(x+16+u,12,z+5+s*1.33,.72,.046,.15,"fbcc6f",0,true);
         if(j<1)piece(x-5+s*1.33,12,z+16+u,.15,.046,.72,"fbcc6f",0,true);
       }
     }
     round(x+5.05,12.003,z-5.27,3.07,.19,.021,"c2c6cd",16);
     for(const s of pair)piece(x+5.05+s*1.03,12.006,z-5.27,.5,.03,3.25,"bac2d3");
     piece(x+5.05,12.004,z-5.27,1.72,.031,.48,"bac2d3");
     piece(x,17.61,z,9.56,.14,.2,c,0,true);
   }
   return;
 }
 if(id!=="nordik"&&id!=="market")return;
 const maze=id==="nordik",blue=maze?"13579d":"136654",accent=maze?"faba28":"f7943c",n=maze?5:3;
 // Bardage, bandeau, fenêtres hautes et fermes métalliques périphériques.
 for(let side=0;side<4;side++){
   rim(side,0,0,H+.44,H*2+2,10,.76,"c1c7ce");
   rim(side,0,4,H-.19,H*2,2.1,.46,blue);
   rim(side,0,5.73,H-.48,H*2,.34,.21,accent);
   rim(side,0,9.74,H-.19,H*2,.41,.62,"3e4550");
   for(let j=-n;j<=n;j++){
     const p=j*11;
     rim(side,p,6.65,H-.12,9.78,2.25,.23,"9db3c5");
     rim(side,p,6.87,H-.24,9.47,1.77,.17,"ceddea",true);
     for(let u=-1;u<2;u++)rim(side,p+2.4*u,6.76,H-.42,.11,2.03,.12,ink);
     rim(side,p-5.5,0,H-.61,.38,10,.36,"79838f");
   }
 }
 for(let i=-n;i<=n;i++){
   const x=i*11;
   piece(x,9.18,0,.23,.36,H*2,"79838f");
   for(let j=-n;j<=n;j++){
     const z=j*10,k=(i+n)*11+j+n,c=colors[k%6];
     if(!(k%4)&&(maze||j)){
       piece(x,9.21,z,6.34,.21,.23,"79838f");
       for(const s of pair)piece(x+s*3,6.11,z,.056,3.18,.056,"69757d");
     }
     if(!maze){
       if(!j){
         // Bande de caisse, ruban du tapis, lecteur, borne et paniers emboîtés.
         piece(x-.5,1.101,z,3.43,.037,.89,"303c44");
         piece(x+2,1.19,z+.271,.75,.36,.03,"58ebb0",0,true);
         for(let u=-1;u<=1;u++)piece(x-1.79+u*.22,1.14,z,.14,.26,.39,colors[2+u]);
         for(let k=0;k<4;k++)piece(x+1.1,1.108+.11*k,z+.09,.76,.14,.68,k%2?blue:accent);
         for(let t of pair)piece(x+t*3.42,.004,0,.17,.019,10,accent);
         piece(x,4.55,0,5,.65,.49,blue);piece(x,4.57,.26,4.4,.16,.07,accent);
         piece(x,9.21,0,4.68,.21,.23,"79838f");
         for(let s of pair)piece(x+s*2.15,5.18,0,.07,4.18,.07,"505266");
         continue;
       }
       // Prix en liseré, barrettes de confiseries, conserves et portes froides.
       for(let h=0;h<4;h++){
         piece(x,h*.58+.031,z,2.31,.071,7.12,ivory);
         for(const s of pair){
           piece(x+s*1.16,h*.58+.026,z,.044,.092,6.94,blue);
           piece(x+s*1.191,h*.58+.026,z+s*(h-2),.03,.091,.55,"ffbd4e");
         }
       }
       for(const s of pair){
         piece(x,0,z+s*3.55,2.04,2.43,.15,c);
         piece(x,2.36,z+s*3.55,2.12,.12,.18,blue);
         for(let h=0;h<3;h++){
           piece(x,.17+h*.65,z+s*3.67,1.7,.5,.14,ivory);
           piece(x,.25+h*.65,z+s*3.75,1.22,.33,.052,colors[(k+h)%6]);
         }
       }
       for(let u=-2;u<=2;u++)cyl(x,2.35,z+u*.73,.21,.42,colors[(k+u+6)%6],.18,"paint",6);
     }else{
       // Flèches jaunes peintes dans les allées, vitrines, lits et lampes
       // montées sur les meubles existants. Aucune emprise neuve au sol.
       const dir=i%2?1:-1,flip=((k*17+k*k*3)%13)<6;
       piece(x-4.93,.004,z,.84,.012,10,"6f7f92");
       for(const t of pair)piece(x-4.93+t*.16,.017,z,.134,.018,.57,accent,t*dir*.74);
       const mounted=(u,y,w,h,d,col,offset)=>piece(x+(flip?u:offset),y,z+(flip?offset:u),flip?w:d,h,flip?d:w,col);
       mounted(-1.51,1.34,2.28,1.36,.09,ink,.196);
       mounted(-1.51,1.43,2.09,1.17,.061,ivory,.284);
       mounted(-1.51,1.51,1.88,.99,.056,c,.323);
       mounted(-1.98,1.63,.48,.7,.04,ivory,.372);
       if(k%3===0){
         for(const t of pair)piece(x+2+t*.68,.584,z+2,1.17,.174,1.06,ivory);
         piece(x+1.28,.67,z+1.76,.74,.73,.31,"ffd893",.19);
       }else if(k%3===1){
         piece(x+2,.95,z+2.28,2.26,.12,1.22,c);
         for(const t of pair)piece(x+2+t*.56,.95,z+1.42,.94,.23,.42,"fbf8f3");
       }else{
         cyl(x+2,.95,z+2,.153,.64,"8f6850");
         cyl(x+2,1.49,z+2,.46,.47,"ffe4af",.28,"paint",8);
         for(let b=0;b<3;b++)piece(x+2.78,.95+b*.083,z+2.46,.58,.082,.49,colors[(b+k)%6],b*.32);
       }
       if(!(i%2))piece(x,3.25,z,.13,.36,.12,blue);
     }
   }
 }
}
