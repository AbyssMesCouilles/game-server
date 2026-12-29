// Ciel de sucre. Construction au premier équipement, sur le squelette du
// personnage : aucun accessoire de tenue ne devient un objet animé séparé.
import * as T from "three";
import { dressStudio, studioPack } from "./sugarStudio.js";
import { SoftBox } from "./outfitBatch.js";
const snow="#fff7e9", icing="#fff8fa", pink="#f478a8", coral="#f25a56", gold="#eca33a", lemon="#ffe883";
const tide="#23b7bd", mint="#81e7d3", navy="#17304e", sky="#69d8ff", ink="#2b2445", cocoa="#46293a";
const details=[
  // id, nom, rareté, canal, peau, cheveux, iris, haut, bas, gants, bottes, liserés
  ["s1_alizee","Alizée","#46b6ff","pass","#b96c4c","#502e37","#27535c","#198196",navy,"#603744","#7c493d",lemon],
  ["s1_sorbet","Sorbet Polaire","#a26bff","pass",snow,null,"#286b84","#83dfd8","#586ba6",snow,"#474370",pink],
  ["s1_cirrus","Impératrice Cirrus","#ffe600","pass","#98566b","#ffc0d9","#55255b","#ba5493","#652971","#ffdfed","#fbc97c",gold],
  ["s1_moka","Moka","#46b6ff","shop","#8a4a35","#30242b","#341d25","#cd8044","#3f5357","#472e29","#56352c","#bcde8e"],
  ["s1_azur","Azur 96","#a26bff","shop","#1b4772",null,sky,icing,"#214373",navy,"#457fc9",sky],
  ["s1_praline","Praline","#ffa040","shop","#f2b492","#af325b","#753c54","#e75a75","#633352","#ffcfaa","#b52855",snow],
  ["s1_yumi","Yumi","#ffa040","pass","#ffcfb0","#ed75af","#784384","#fff5fa","#a74b9a","#ffcfb0","#fff2f5","#f43f85"],
  ["s1_tapioca","Tapioca","#ffa040","pass","#fff0d1","#653949","#49233b","#8ae1bc","#603447","#7d5343","#764032","#f9cb68"],
  ["s1_neko","Néko Néon","#ffa040","pass","#e0a27f","#3d2858","#12b5da","#242045","#403265","#e06fa5","#2e2354","#53f1e1"],
  ["s1_sakura","Sakura","#ffa040","pass","#fcd6be","#53203c","#b63c6f","#cb395e","#6a2545","#fcd6be","#f0c1ca","#ffe39f"],
  ["s1_nobi","Nobi","#ffe600","pass","#ffe4d5","#b3a6f9","#6257c0","#b1a6ed","#8474c7","#fff6e8","#ffefdb","#ffda6e"],
  ["s1_perline","Perline","#ffe600","pass","#ad604a","#72e3df","#2866a3","#088baa","#6058b3","#91f5e3","#1b7fab","#f4a5da"],
  ["s1_glutmother","Glutmother","#ffe600","pass","#f4c8a7","#fffaf2","#af2430","#29212a","#fff9f5","#f4c8a7","#f4ebe9","#84233a"],
  ["s1_glutmother_eclipse","Glutmother - Éclipse","#ffe600","pass","#d99376","#30234a","#25dbeb","#11112c","#292548","#d99376","#141628","#efb858"],
];
export const SUGAR_SKINS=details.map(([id,name,rar,source,skin,hair,eyes,cloth,pants,glove,shoe,trim])=>({
  id,name,rar,[source]:true,model:id,season:1,cols:[cloth,trim,pants],
  ...(id==="s1_glutmother_eclipse"?{variantOf:"s1_glutmother"}:{})
}));
const part=(shape,a,b,col,params)=>({shape,a,b,col,...params});
export const SUGAR_MODELS=Object.fromEntries(details.map(([id,,rar,source,skin,hair,eyes,cloth,pants,glove,shoe,trim])=>{
  const mech=id==="s1_azur",fox=id==="s1_sorbet",queen=id==="s1_cirrus";
  const street=id.startsWith("s1_glutmother"),studio=street||["s1_yumi","s1_sakura","s1_tapioca","s1_nobi","s1_perline","s1_neko"].includes(id);
  return [id,{
    studio,street,articulated:studio, sugar:id,trim,rough:mech ? .34:.63,metal:mech ? .32:.035,
    pelvis:part("box",.33,.23,pants),belly:part("box",street?.258:queen||studio?.285:.325,street?.186:.225,street?skin:cloth),
    chest:part("box",mech ? .427:street?.345:studio?.368:.402,street?.213:.259,cloth),neck:part("cyl",.056,.054,skin),
    shoulder:part("sphere",mech ? .085:.073,0,street?skin:cloth),upperArm:part("cyl",street?.051:.068,street?.043:.058,street?skin:cloth),
    foreArm:part("cyl",street?.045:.055,street?.033:.047,queen||street||id==="s1_yumi"?skin:cloth),hand:part("sphere",studio?.037:.047,0,glove),
    thigh:part("cyl",.088,.073,id==="s1_yumi"?"#ffecf3":pants),shin:part("cyl",.072,.057,street?pants:shoe),
    foot:part("box",.12,.085,shoe),head:part("sphere",mech ? .154:studio?.148:fox ? .142:.134,0,skin,{oy:.118,sy:fox ? .97:1.045}),
    face:mech ? null : {skin,eyes,hair,brow:street?"#502439":hair||"#734458",mouth:"#702a44",ears:!fox},
    eyes:mech ? "#60faff":null
  }];
}));

// Pièces de patron en mètres. Les volumes de révolution passent tous par
// les mêmes conventions, y compris ceux qui décorent les sacs.
const HALF=Math.PI*.5,TAU=2*Math.PI;
function tools(put){
  const ellipse=(b,c,x,y,z,w,h,d,rz=0,rx=0,ry=0,n=10)=>{
    const m=put(b,s=>new T.SphereGeometry(1/s,n,Math.max(4,n>>1)),c,x,y,z,rx,ry,rz);
    if(m)m.scale.set(w,h,d);return m;
  };
  const cone=(b,c,x,y,z,top,bot,h,rz=0,rx=0,depth=1,n=12)=>{
    const m=put(b,s=>new T.CylinderGeometry(top/s,bot/s,h/s,n),c,x,y,z,rx,0,rz);
    if(m)m.scale.z=depth;return m;
  };
  const bead=(b,c,x,y,z,r,l=r)=>ellipse(b,c,x,y,z,r,l,r,0,0,0,7);
  const strap=(b,c,x,y,z,w,h,d,rz=0,rx=0,ry=0)=>{
    const r=Math.min(w,h,d)*.29;
    return put(b,s=>r>.007?new SoftBox(w/s,h/s,d/s,1,r/s):new T.BoxGeometry(w/s,h/s,d/s),c,x,y,z,rx,ry,rz);
  };
  const ring=(b,c,x,y,z,r,t,rx=0,ry=0,rz=0,n=16)=>
    put(b,s=>new T.TorusGeometry(r/s,t/s,5,n),c,x,y,z,rx,ry,rz);
  const line=(b,c,a,z,r,t=r,n=7)=>{
    const v=new T.Vector3(z[0]-a[0],z[1]-a[1],z[2]-a[2]);
    const m=put(b,s=>new T.CylinderGeometry(t/s,r/s,v.length()/s,n),c,(a[0]+z[0])/2,(a[1]+z[1])/2,(a[2]+z[2])/2,0,0,0);
    if(m)m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
  };
  const star=(b,c,x,y,z,r)=>{
    for(const i of [-1,1]){
      cone(b,c,x,y+i*r*.5,z,i<0 ? .33*r:0,i>0 ? .33*r:0,r,0,0,.58,4);
      cone(b,c,x+i*r*.36,y,z,i>0 ? .27*r:0,i<0 ? .27*r:0,r*.72,HALF,0,.57,4);
    }
  };
  return {ellipse,bead,cone,strap,ring,line,star};
}

export function dressSugar(model,b,put){
  const {ellipse:E,bead:B,cone:C,strap:P,ring:R,line:L,star}=tools(put);
  const id=model.sugar, head=b.Head,neck=b.Neck,ch=b.Spine2,hip=b.Hips,coat=model.chest.col,trim=model.trim;
  const both=fn=>{for(const i of [-1,1])fn(i,i<0?"Right":"Left")};
  const cuff=(bone,c,y,r,height)=>C(bone,c,0,y,0,r,r*.97,height,0,0,1,14);
  const badge=(x,y,z,c,d)=>{
    C(ch,c,x,y,z,.043,.043,.018,0,HALF);star(ch,d,x,y,z+.014,.032);
  };
  const piped=(c,accent)=>{
    both((i,k)=>{
      cuff(b[k+"ForeArm"],c,.183,.059,.077);
      cuff(b[k+"ForeArm"],accent,.15,.063,.015);
      cuff(b[k+"Leg"],c,.115,.079,.081);
      cuff(b[k+"Leg"],accent,.155,.079,.016);
    });
  };
  const bow=(node,x,y,z,c,r)=>{
    both(i=>E(node,c,x+i*r*.77,y,z,r,r*.63,r*.33,i*.25));
    E(node,trim,x,y,z+.015,r*.48,r*.57,r*.43);
    both(i=>P(node,c,x+i*r*.4,y-r,z-.007,r*.55,r*1.68,r*.22,i*.25));
  };
  const bangs=(c,offset=0)=>{
    for(let i=-2;i<=2;i++){
      const x=i*.042;
      E(head,c,x,.211+offset+.009*(i%2),.097-.019*i*i,.034,.068,.047,.51+i*.042,0,-i*.16);
    }
  };
  const halo=(c,level)=>{
    for(let j=0;j<10;j++){
      const a=j*TAU/10;
      E(neck,c,.113*Math.cos(a),level+.021*Math.cos(a*2),.109*Math.sin(a),.069,.051,.066);
    }
  };
  if(model.studio){
    dressStudio(model,b,put,{ellipse:E,bead:B,cone:C,strap:P,ring:R,line:L,star,both,bow,badge,bangs,halo,cuff});
    return;
  }
  switch(id){
    case "s1_alizee": {
      const leather="#673b33",fur="#ffdda9";
      // Blouson d'aviatrice, foulard bifide, ailettes sur le casque.
      E(head,leather,0,.19,-.034,.159,.114,.146,0,0,0,16);bangs("#502e37",.013);
      C(head,navy,0,.234,-.007,.146,.162,.031,.065);
      both((i,k)=>{
        C(head,leather,.139*i,.115,-.011,.073,.073,.055,HALF);
        C(head,gold,.169*i,.115,-.011,.051,.051,.018,HALF);
        C(head,tide,.181*i,.115,-.011,.037,.037,.012,HALF);
        R(head,gold,.068*i,.229+.005*i,.113,.055,.011,-.26,.31*i);
        E(head,"#225e7e",.068*i,.229+.005*i,.115,.056,.055,.025,0,-.26,.31*i,14);
        E(head,sky,.058*i,.249+.005*i,.135,.027,.011,.004,.31,-.17,.2*i);
        B(head,snow,.048*i,.247+.005*i,.141,.007);
        for(let j=0;j<3;j++)P(head,lemon,.17*i,.125+.014*j,-.082,.015,.011,.066+.021*j,0,.4);
        P(ch,leather,i*.118,.082,.108,.043,.26,.027,-.12*i,-.24);
        P(ch,gold,i*.118,.055,.131,.054,.044,.019,-.12*i);
        P(ch,leather,i*.118,.055,.147,.031,.021,.012,-.12*i);
        cuff(b[k+"Arm"],navy,.13,.077,.061);
      });
      C(neck,coral,0,.005,.009,.114,.128,.077);
      L(neck,coral,[-.069,.037,-.077],[-.276,.027,-.19],.04,.05);
      L(neck,coral,[-.246,.03,-.19],[-.397,.079,-.29],.052,.007);
      L(neck,"#bf385a",[-.063,.02,-.083],[-.291,-.104,-.219],.037,.018);
      halo(fur,-.059);piped(leather,gold);badge(-.088,.017,.15,gold,lemon);
      break;
    }
    case "s1_sorbet":
      // Grandes oreilles de fennec, masque rose et queue de givre bicolore.
      both((i,k)=>{
        C(head,mint,.119*i,.287,-.016,.006,.084,.243,-.34*i,-.12,.58,7);
        C(head,pink,.121*i,.296,.018,.003,.054,.176,-.34*i,-.12,.39,7);
        E(head,snow,.09*i,.188,.044,.064,.079,.075,-.3*i);
        for(let j=0;j<3;j++)C(head,snow,.128*i,.104-.029*j,.046,.053,.004,.111,(.63+j*.19)*i,0,.83,7);
        E(head,pink,.086*i,.091,.12,.031,.014,.009,.12*i);
        E(head,snow,.019*i,.101,.137,.034,.021,.033,-.12*i);
        C(b[k+"Arm"],snow,0,.05,0,.079,.095,.106);
        C(b[k+"Arm"],pink,0,.12,0,.083,.085,.037);
      });
      E(head,ink,0,.114,.171,.021,.015,.011);
      E(head,icing,0,.237,.075,.041,.059,.05,-.45);
      C(neck,pink,0,.034,-.002,.138,.143,.063);
      halo(icing,-.042);piped("#4487a2",pink);
      star(ch,lemon,0,.05,.178,.046);
      for(let j=0;j<8;j++){
        const f=j/7,th=f*2.08-.17,r=.069+.043*Math.sin(f*3.5)-.022*f;
        E(hip,j===5?pink:j>5?snow:mint,.36*Math.sin(th),.13-.24*Math.cos(th),-.163-.151*Math.sin(f*2),r*1.35,r,1.12*r,th);
      }
      break;
    case "s1_cirrus":
      // Diadème suspendu et traîne nuageuse à plusieurs rangées.
      for(let j=0;j<15;j++){
        const a=j*TAU/15;
        E(head,j%3===0?"#ffdbea":"#f99fca",.134*Math.sin(a),.18+.057*Math.cos(a),.114*Math.cos(a)-.024,.073,.079,.067,a*.2);
      }
      E(head,"#ffaed7",0,.303,-.076,.128,.122,.135);
      E(head,"#ffdeeb",-.055,.335,-.016,.094,.084,.091);
      R(head,gold,0,.285,-.024,.163,.014,HALF-.17);
      for(let j=-2;j<=2;j++){
        const u=j*.61,x=.163*Math.sin(u),z=.163*Math.cos(u)-.024,l=.144-Math.abs(j)*.028;
        C(head,gold,x,.262+l*.43,z,.003,.033,l,-u*.35,.12,.51,6);
        B(head,lemon,x*1.04,.264+l,z+.003,.017);
      }
      star(head,lemon,0,.245,.175,.055);
      both((i,k)=>{
        B(head,gold,i*.132,.094,.022,.014,.031);B(head,sky,i*.135,.051,.025,.02,.029);
        E(b[k+"Arm"],icing,0,.067,0,.096,.113,.096);
        cuff(b[k+"Arm"],gold,.152,.082,.033);
        P(ch,gold,.062*i,.051,.134,.03,.213,.023,-i*.66);
      });
      for(let j=0;j<13;j++){
        const a=j*TAU/13;
        E(hip,j%2?"#ef88b8":"#fbb6d8",.188*Math.sin(a),-.028-.04*Math.cos(a),.149*Math.cos(a),.082,.103,.082);
      }
      C(hip,"#a24582",0,.066,0,.158,.193,.108,0,0,.82);
      C(hip,gold,0,.074,0,.181,.19,.029,0,0,.83);
      star(hip,lemon,0,.065,.164,.048);badge(0,.038,.154,gold,sky);
      piped("#de8cb0",gold);
      break;
    case "s1_moka": {
      const cap="#629773",milk="#f9d499";
      both((i,k)=>{
        for(let j=0;j<3;j++){
          const x=(.124-.009*j)*i,z=.052-j*.065;
          E(head,"#30242b",x,.152-.014*j,z,.031,.075,.039,i*.084);
          C(head,gold,x,.129-.014*j,z,.033,.033,.012);
        }
        E(head,"#422f33",.017*i,.082,.121,.023,.009,.011,-i*.14);
        cuff(b[k+"Arm"],milk,.156,.071,.046);
        P(hip,cocoa,.167*i,-.015,0,.09,.127,.153,.072*i);
        P(hip,"#b87641",.173*i,.018,.041,.093,.062,.097,.072*i);
      });
      E(head,cap,.012,.23,-.023,.151,.096,.151,-.1);
      C(head,"#355e53",.008,.206,-.011,.15,.146,.029,-.09);
      E(head,cap,.015,.203,.123,.159,.016,.108,-.09,.16);
      P(head,milk,.018,.235,.124,.083,.049,.018,-.086);
      B(head,cocoa,.018,.235,.135,.011,.017);
      P(ch,cocoa,-.02,.062,.133,.056,.394,.026,.85,-.12);
      P(ch,cap,.097,.013,.154,.115,.102,.04,-.06);
      P(ch,milk,.098,.038,.18,.124,.037,.023,-.06);
      E(ch,cocoa,.099,.009,.182,.015,.024,.009,-.4);
      C(neck,milk,0,.026,0,.109,.122,.065);
      piped("#355e53",milk);
      break;
    }

    case "s1_azur":
      E(head,"#102f58",0,.109,.097,.149,.113,.074,0,0,0,18);
      R(head,icing,0,.111,.113,.129,.016).scale.y=.79;
      E(head,sky,-.052,.177,.148,.042,.009,.005,.23);
      E(head,icing,-.093,.159,.147,.01,.01,.006);
      R(head,sky,0,.294,0,.124,.009,HALF-.15);
      both((i,k)=>{
        C(head,icing,i*.145,.103,0,.081,.071,.069,HALF);
        C(head,tide,i*.182,.103,0,.05,.05,.024,HALF);
        C(head,lemon,i*.195,.103,0,.023,.023,.007,HALF);
        L(head,sky,[.151*i,.129,-.041],[.19*i,.253,-.106],.017,.009);
        B(head,lemon,.19*i,.253,-.106,.02);
        E(b[k+"Arm"],icing,0,.047,0,.102,.117,.102);
        cuff(b[k+"Arm"],sky,.143,.088,.026);
        E(b[k+"ForeArm"],"#477dc2",0,.113,0,.08,.124,.08);
        L(b[k+"Leg"],sky,[-.056,.141,.01],[-.082,.287,.019],.027,.016);
      });
      C(ch,navy,0,.041,.144,.096,.085,.03,0,HALF);
      R(ch,tide,0,.041,.162,.075,.009);
      E(ch,sky,0,.041,.161,.062,.064,.02);
      E(ch,icing,-.019,.057,.18,.021,.018,.009);
      piped(icing,sky);
      break;
    case "s1_praline":
      bangs("#a42f55",.009);
      both((i,k)=>{
        E(head,coral,.156*i,.183,-.044,.092,.095,.089);
        for(let j=0;j<4;j++){
          const f=j/3;
          E(head,j%2?"#dd4a6d":"#eb6886",i*(.203+.027*Math.sin(f*4)),.173-.151*f,-.076-.031*f,.066,.049,.067,-i*(f+.3));
        }
        B(head,coral,.155*i,.235,.022,.037);
        L(head,"#539771",[.155*i,.243,.022],[.116*i,.309,.009],.006,.004);
        E(head,"#ff776c",.067*i,.097,.12,.029,.012,.007);
        for(let j=0;j<3;j++)B(head,"#80393f",i*(.056+j*.01),.098+.009*(j%2),.13-.005*j,.003);
        P(ch,snow,.122*i,.108,.119,.047,.246,.029,-.25*i,-.27);
        E(b[k+"Arm"],pink,0,.064,0,.087,.112,.087);
        for(let j=0;j<3;j++)cuff(b[k+"ForeArm"],snow,.039+j*.07,.062-j*.003,.026);
      });
      C(head,snow,-.054,.278,-.023,.113,.103,.109,.25);
      for(let j=0;j<6;j++){
        const x=.077*Math.cos(j*TAU/6);
        E(head,j%2?snow:icing,x-.071,.341+x*.21,.074*Math.sin(j*TAU/6)-.018,.069,.073,.071);
      }
      C(head,pink,-.053,.259,-.021,.111,.108,.02,.25);
      P(ch,snow,0,-.019,.137,.23,.207,.026);
      P(hip,snow,0,-.024,.142,.31,.219,.036,-.06);
      P(hip,coral,0,.071,.173,.336,.039,.025,-.06);
      for(let j=-2;j<=2;j++)E(hip,pink,j*.059,-.124-j*.004,.141,.036,.041,.02);
      bow(neck,0,-.023,.145,coral,.048);
      badge(0,.005,.169,coral,lemon);
      break;
  }
}

export const SKY_BAGS={s1_lapinou:"🐰",s1_boba:"🧋",s1_chatconsole:"🎮",s1_eventail:"🪭",s1_lune:"🌙",s1_coquille:"🐚",s1_cadenas:"🔒",s1_ailesclipse:"🪽",s1_ballon:"🎈",s1_aureole:"🪽",s1_bocal:"🐠",s1_gaufre:"🧇"};
export function makeSugarPack(id,group) {
  const mats=new Map();
  const put=(_,geo,c,x,y,z,rx,ry,rz)=>{
    if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.49,metalness:.09}));
    const m=new T.Mesh(geo(1),mats.get(c));m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;
    group.add(m);return m;
  };
  const {ellipse:E,bead:B,cone:C,strap:P,ring:R,line:L,star}=tools(put);
  const o=null, both=fn=>{for(const i of [-1,1])fn(i)};
  P(o,navy,0,-.05,-.03,.209,.28,.065);
  both(i=>P(o,navy,i*.096,0,.021,.028,.36,.04,-i*.1));
  if(studioPack(id,tools(put)))return;
  if(id==="s1_ballon"){
    for(let j=0;j<12;j++){
      const a=TAU*j/12;
      const segment=put(o,()=>new T.SphereGeometry(.196,5,12,a,TAU/12,0,Math.PI*.89),[pink,icing,sky,lemon][j%4],0,.135,-.171,0,0,0);
      segment.scale.y=1.12;
    }
    C(o,gold,0,-.074,-.171,.078,.042,.056);
    R(o,gold,0,-.089,-.171,.065,.009,HALF);
    for(const i of [-1,1])for(const d of [-1,1])L(o,cocoa,[.04*i,-.09,-.17+.04*d],[.072*i,-.209,-.17+.06*d],.005);
    C(o,"#b26a3b",0,-.252,-.17,.101,.077,.105,0,0,.87,8);
    C(o,lemon,0,-.206,-.17,.106,.106,.022,0,0,.87,8);
    R(o,snow,0,.067,-.171,.188,.006,HALF);
    for(let j=0;j<8;j++)B(o,gold,.185*Math.cos(j*TAU/8),.069,-.171+.185*Math.sin(j*TAU/8),.012);
    star(o,lemon,0,.164,-.372,.051);
  }else if(id==="s1_aureole"){
    both(i=>{
      for(let j=0;j<5;j++){
        const f=j/4,c=[icing,"#ffd7e4",pink,"#d89de4","#b2c8ff"][j];
        E(o,c,i*(.24-f*.051),.102-.266*f,-.118-f*.008,.071,.27-.115*f,.035,-i*(.844+f*.84));
        E(o,lemon,i*(.214-f*.037),.092-.228*f,-.156-f*.008,.009,.196-.081*f,.006,-i*(.844+f*.84));
      }
      for(let j=0;j<3;j++)B(o,icing,i*(.064+.044*j),.056-.027*j,-.163,.048);
    });
    R(o,gold,0,.233,-.08,.129,.012,HALF-.33,0,0,30);
    R(o,gold,0,.005,-.171,.078,.012);
    E(o,"#bb6cbd",0,.005,-.176,.078,.078,.027);
    star(o,lemon,0,.005,-.209,.081);
  }else if(id==="s1_bocal"){
    E(o,navy,0,-.015,-.135,.213,.231,.135,0,0,0,20);
    E(o,"#248ecc",0,-.005,-.162,.201,.202,.147,0,0,0,20);
    R(o,sky,0,-.008,-.218,.19,.013,0,0,0,24);
    E(o,mint,0,-.114,-.236,.155,.061,.063);
    C(o,icing,0,.166,-.129,.134,.158,.066,0,0,.84);
    C(o,tide,0,.213,-.129,.101,.138,.032,0,0,.86);
    E(o,coral,.021,.004,-.316,.094,.054,.031);
    C(o,gold,-.089,.004,-.32,.007,.058,.083,-HALF,0,.36,6);
    E(o,lemon,.029,.036,-.333,.037,.021,.011,.31);
    B(o,ink,.077,.011,-.338,.011);B(o,icing,.082,.014,-.349,.004);
    for(let j=0;j<3;j++)R(o,icing,.112-.013*j,.042+.029*j,-.3,.009+.004*j,.003);
    E(o,icing,-.095,.111,-.267,.049,.012,.01,.65);
    for(let j=0;j<4;j++)E(o,j%2?tide:mint,-.107+.027*j,-.116,-.282,.019,.054,.011,.79-j*.47);
  }else if(id==="s1_gaufre"){
    P(o,"#df853c",0,-.031,-.128,.334,.356,.125);
    for(let i=-2;i<=2;i++){
      P(o,"#ffbb5a",i*.071,-.031,-.198,.022,.321,.034);
      P(o,"#ffbd67",0,i*.072-.031,-.201,.316,.025,.031);
    }
    both(i=>{
      C(o,pink,.073*i,-.235,-.123,.062,.051,.096);
      C(o,navy,.073*i,-.29,-.123,.047,.055,.033);
      C(o,sky,.073*i,-.323,-.123,.043,.009,.034);
      E(o,icing,i*.196,.055,-.128,.104,.045,.026,.64*i);
      E(o,snow,i*.193,-.008,-.126,.083,.035,.025,.53*i);
    });
    P(o,lemon,0,-.009,-.239,.111,.079,.031,.46);
    for(let j=0;j<4;j++)B(o,icing,0,.114+.032*j,-.123,.092-.015*j,.047);
    B(o,coral,0,.255,-.123,.037);
    L(o,"#58934a",[0,.28,-.12],[.039,.327,-.13],.007,.004);
  }
}
