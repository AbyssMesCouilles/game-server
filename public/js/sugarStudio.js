// Collection du deuxième volet de Ciel de sucre. Ces motifs sont assemblés
// une fois par le même compilateur de tenues que les six premiers personnages.
import * as T from "three";

const cream="#fff7ed", snow="#fffaff", rose="#ff689e", gold="#ffc867", ink="#2c1d39", mint="#75e7d1";
const pi=Math.PI, tau=2*pi;

function hands(b,model,put) {
  const tint=model.hand.col, up=new T.Vector3(0,1,0);
  for(const side of ["Left","Right"]) {
    // Paume et métacarpiens raccordés aux phalanges de ce squelette.
    const wrist=b[side+"Hand"];
    if(!wrist)continue;
    put(wrist,s=>new T.CapsuleGeometry(.03/s,.039/s,3,9),tint,0,.021,0);
    const palm=put(wrist,s=>new T.SphereGeometry(1/s,10,7),tint,0,.083,-.008);
    palm.scale.set(.033,.065,.05);
    for(const finger of ["Index","Middle","Ring","Pinky","Thumb"]){
      const first=b[side+"Hand"+finger+"1"];
      if(first&&finger!=="Thumb"){
        const p=first.position;
        const base=put(wrist,s=>new T.CapsuleGeometry(.015/s,p.length()*.36,2,7).translate(0,p.length()*.81,0),tint,0,0,0);
        base.quaternion.setFromUnitVectors(up,p.clone().normalize());
      }
      for(let j=1;j<=3;j++){
        const bone=b[side+"Hand"+finger+j];
        if(!bone)continue;
        const tip=b[side+"Hand"+finger+(j+1)]||bone.children.find(n=>n.isBone);
        const len=tip?.position.length()||bone.position.length()*.83;
        if(!len)continue;
        const dir=tip?tip.position.clone().normalize():up;
        const r=finger==="Thumb"?.012:finger==="Pinky"?.008:.0096;
        const mesh=put(bone,s=>new T.CapsuleGeometry(r/s,Math.max(.001,len-r*.45/s),2,6).translate(0,len*.48,0),tint,0,0,0);
        mesh.quaternion.setFromUnitVectors(up,dir);
      }
    }
  }
}

export function dressStudio(model,b,put,h){
  const {ellipse:E,bead:B,cone:C,strap:P,ring:R,line:L,star,both,bow,badge,bangs,halo,cuff}=h;
  const id=model.sugar, head=b.Head,neck=b.Neck,ch=b.Spine2,hip=b.Hips;
  const coat=model.chest.col,trim=model.trim,hair=model.face.hair;
  hands(b,model,put);
  // Pans évasés, avec ourlet contrastant et plis radiaux en relief.
  const skirt=(base,edge,len,width)=>{
    const top=.145;
    C(hip,base,0,top-len/2,0,.166,width,len,0,0,.79,24);
    for(let j=0;j<18;j++){
      const a=j*tau/18;
      L(hip,j%3===0?edge:base,[Math.sin(a)*.174,top-.035,.141*Math.cos(a)],
        [Math.sin(a)*width,top-len+.01,.79*width*Math.cos(a)],.008,.013);
    }
    C(hip,edge,0,top-len+.02,0,width-.009,width+.009,.037,0,0,.80,36);
    C(hip,trim,0,top-.02,0,.185,.193,.057,0,0,.85,24);
  };
  const flower=(node,x,y,z,size,petal,heart=gold)=>{
    for(let j=0;j<5;j++){
      const a=j*tau/5;
      E(node,petal,x+size*.55*Math.sin(a),y+size*.55*Math.cos(a),z,.36*size,.58*size,.25*size,-a);
    }
    B(node,heart,x,y,z+size*.23,size*.34);
  };
  const cheeks=c=>both(i=>{
    E(head,c,i*.073,.097,.129,.029,.011,.007,i*.13,0,i*.43);
    for(let n=-1;n<=1;n++)P(head,"#ffdfd6",i*(.073+.01*n),.097,.136-.005*n,.003,.011,.004,-.44);
  });
  const hairCap=(shade,back=.14)=>{
    E(head,shade,0,.112,-.076,.166,back,.102,0,0,0,16);
    bangs(shade,.019);
    both(i=>E(head,shade,.138*i,.115,.022,.032,.115,.055,.075*i));
  };
  const lace=(node,y,c,r)=>{
    for(let n=0;n<14;n++)B(node,c,r*Math.sin(n*tau/14),y,r*Math.cos(n*tau/14),.017,.023);
  };

  if(model.street){
    const dark=id==="s1_glutmother_eclipse";
    const shadow=dark?"#7659a6":"#dbcaca",mark=dark?"#82faff":"#ad2847", pant=model.pelvis.col;
    const seam=dark?"#594f89":"#cb97a6", metal=dark?gold:"#ac697b";
    // Des mèches pointues, décalées sur deux couronnes, un V qui cadre les yeux.
    E(head,hair,0,.171,-.033,.187,.155,.159,0,0,0,20);
    E(head,hair,0,.231,.024,.158,.082,.103,0,0,0,18);
    for(let j=0;j<13;j++){
      const a=.84+j*(tau-1.68)/12, x=Math.sin(a),z=Math.cos(a);
      const tip=[x*(.2+.044*(j%3)),.015+(j%3)*.038,z*.226-.039];
      L(head,shadow,[x*.101,.183,z*.111-.01],tip,.078,.002,6);
      L(head,hair,[x*.106,.209,z*.116],tip,.077,.001,7);
    }
    for(const [i,x,y] of [[-1,-.15,.091],[1,.16,.087],[-.8,-.095,.185],[.77,.104,.182],[-.25,-.022,.125],[.34,.024,.168]]){
      const px=i*.114,pz=.113-Math.abs(i)*.042;
      E(head,hair,px,.226,pz,.06,.063,.049,-i*.18);
      L(head,hair,[px,.228,pz],[x,y,.169-Math.abs(i)*.045],.055,.001,8);
    }
    both((i,k)=>{
      L(head,hair,[i*.125,.16,.052],[i*.093,-.047,.082],.056,.002,6);
      L(head,hair,[i*.152,.17,-.064],[i*.204,-.019,-.048],.055,.001,6);
      E(head,shadow,i*.172,.114,.003,.014,.063,.041,.1*i);
      R(head,metal,.177*i,.062,.036,.022,.003,0,.25*i);
      // Coutures des cargos, poches à soufflet et sangles des mollets.
      const thigh=b[k+"UpLeg"],leg=b[k+"Leg"];
      C(thigh,pant,0,.2,0,.098,.097,.397,0,0,1.05,16);
      C(leg,pant,0,.215,0,.132,.091,.43,0,0,1.07,20);
      C(leg,pant,0,.407,0,.14,.136,.041,i*.053);
      E(leg,pant,0,.026,-.005,.092,.073,.097);
      C(leg,shadow,0,.384,0,.137,.137,.012);
      for(let j=0;j<3;j++)C(leg,j===1?seam:pant,0,.081+j*.023,0,.108+j*.003,.108+j*.003,j===1?.009:.022,i*.08,0,1.06);
      E(thigh,pant,0,.37,0,.094,.088,.095);
      P(thigh,seam,i*.064,.225,-.071,.103,.143,.07,-i*.07);
      P(thigh,pant,i*.064,.225,-.077,.098,.136,.071,-i*.07);
      P(thigh,pant,i*.066,.177,-.089,.106,.048,.071,-i*.07);
      B(thigh,metal,i*.069,.182,-.127,.009);
      P(thigh,trim,0,.083,-.104,.131,.012,.008,.08*i);
      P(thigh,metal,.045*i,.098,-.111,.012,.028,.009,.08*i);
      L(thigh,seam,[.097*i,.03,0],[.092*i,.369,0],.004);
      L(leg,seam,[.093*i,.056,0],[.13*i,.351,0],.004);
      cuff(b[k+"ForeArm"],trim,.212,.041,.016);
    });
    if(dark)C(ch,gold,0,.097,-.015,.188,.188,.009,0,0,.637,22);
    C(hip,pant,0,.125,0,.183,.185,.073,0,0,.82,24);
    C(hip,seam,0,.157,0,.184,.185,.01,0,0,.82,24);
    P(hip,pant,0,.035,.137,.084,.197,.026);
    for(let j=0;j<4;j++)both(i=>B(hip,metal,i*.023,.108-j*.042,.153,.009));
    both(i=>P(hip,pant,i*.104,.128,.116,.025,.071,.021,-i*.17));
    B(ch,"#aa6965",0,-.165,.133,.006);
    if(dark){
      R(head,gold,0,.313,-.043,.17,.009,pi/2,.18,.12);
      star(head,mark,.135,.209,.118,.04);
      star(ch,trim,.11,.035,.114,.025);
    }
    return;
  }

  switch(id){
    case "s1_yumi": {
      const berry="#d72772", peach="#ffb3d6";
      hairCap(hair);cheeks("#f97f98");
      skirt("#ec559d",snow,.31,.279);
      both((i,k)=>{
        // Deux couettes en spirale, des rubans bicolores et des chaussettes de dentelle.
        for(let j=0;j<5;j++){
          E(head,j%2?peach:hair,i*(.183+.032*Math.cos(j*1.49)),.224-j*.063,-.059-j*.015,.073-j*.005,.086-j*.007,.079-j*.005,.42*i*Math.cos(j));
        }
        bow(head,i*.146,.241,.018,peach,.052);
        star(head,gold,i*.15,.246,.052,.029);
        E(b[k+"Arm"],peach,0,.054,0,.083,.107,.083);
        cuff(b[k+"Arm"],snow,.128,.077,.034);
        cuff(b[k+"ForeArm"],berry,.196,.052,.032);
        lace(b[k+"ForeArm"],.205,cream,.055);
        cuff(b[k+"Leg"],peach,.102,.077,.056);
        lace(b[k+"Leg"],.079,snow,.078);
        bow(b[k+"Foot"],0,.089,.027,berry,.033);
        P(ch,berry,.086*i,.085,.118,.043,.209,.019,.6*i);
      });
      bow(neck,0,-.051,.154,berry,.063);
      star(neck,gold,0,-.052,.186,.031);
      bow(hip,-.116,.098,.128,peach,.053);
      break;
    }
    case "s1_tapioca":
      cheeks("#ffac91");
      halo(cream,-.008);
      both((i,k)=>{
        E(head,hair,.117*i,.239,0,.076,.073,.056);
        E(head,"#edb499",.117*i,.239,.037,.047,.045,.024);
        E(head,hair,.138*i,.08,-.048,.045,.088,.099,-.31*i);
        B(head,"#744738",.073*i,.058,.104,.008);
        E(b[k+"Hand"],hair,0,.054,0,.051,.05,.049);
        cuff(b[k+"Arm"],cream,.129,.073,.056);
        cuff(b[k+"Leg"],mint,.216,.07,.049);
        P(ch,trim,i*.124,.083,.12,.034,.217,.033,-.12*i);
      });
      C(head,"#33866e",0,.259,-.005,.062,.129,.085,0,0,1,18);
      E(head,coat,0,.228,.112,.142,.018,.102);
      P(head,"#ffd6ac",.05,.32,.003,.024,.146,.023,-.31);
      P(ch,"#814639",0,-.037,.139,.279,.209,.035);
      P(hip,"#814639",0,.044,.139,.305,.222,.039);
      P(hip,mint,0,.04,.163,.18,.095,.012);
      for(let j=0;j<5;j++)B(hip,ink,.032*(j-2),.021+(j%2)*.026,.177,.015);
      bow(neck,0,-.033,.156,"#683248",.049);
      break;
    case "s1_neko":
      hairCap(hair,.178);cheeks("#db7894");
      both((i,k)=>{
        C(head,ink,i*.106,.266,-.01,.002,.084,.171,-.29*i,0,.61,4);
        C(head,trim,i*.116,.27,.009,.001,.047,.105,-.29*i,0,.84,4);
        E(head,rose,i*.163,.127,-.006,.035,.083,.075);
        R(head,trim,i*.19,.13,-.01,.048,.009,0,pi/2);
        E(head,ink,i*.19,.13,-.01,.017,.038,.038);
        P(ch,trim,i*.043,.069,.147,.01,.173,.01,i*.115);
        B(ch,rose,i*.033,-.015,.149,.012);
        cuff(b[k+"ForeArm"],rose,.126,.063,.078);
        cuff(b[k+"ForeArm"],trim,.176,.057,.018);
        for(let j=0;j<3;j++)cuff(b[k+"Leg"],j%2?rose:trim,.164+j*.033,.073,.016);
        P(b[k+"UpLeg"],trim,.076*i,.195,-.043,.021,.312,.032,-.03*i);
      });
      P(head,trim,-.074,.19,.113,.06,.013,.025,-.45);
      P(head,rose,-.091,.181,.115,.049,.011,.026,.76);
      R(neck,ink,0,-.04,-.041,.163,.055,pi/2);
      P(ch,"#5d4ab2",0,-.095,.151,.217,.097,.024);
      star(ch,trim,0,-.094,.171,.045);
      for(let i=0;i<9;i++)B(hip,i%2?ink:rose,.18*Math.sin(i*.32),-.09+.006*i*i,-.159-i*.019,.037);
      break;
    case "s1_sakura":
      hairCap(hair,.184);cheeks("#ff9f9f");skirt("#791d48","#ffc6d2",.342,.27);
      both((i,k)=>{
        B(head,hair,i*.131,.233,-.073,.088);
        R(head,trim,i*.131,.238,-.026,.061,.01);
        flower(head,i*.135,.212,.045,.055,rose);
        flower(head,i*.151,.17,.051,.032,snow);
        for(let j=0;j<4;j++)B(head,j%2?rose:gold,i*.168,.141-.018*j,.022,.009);
        C(b[k+"ForeArm"],coat,0,.094,0,.078,.106,.209,0,0,.97);
        cuff(b[k+"ForeArm"],trim,.174,.105,.019);
        flower(b[k+"ForeArm"],0,.112,-.096,.039,"#ffadbf");
        P(ch,snow,i*.071,.086,.116,.054,.21,.032,i*.78,-.22);
      });
      C(ch,"#632654",0,-.116,.027,.183,.172,.113,0,0,.82,24);
      C(ch,trim,0,-.116,.027,.185,.178,.019,0,0,.83,24);
      flower(ch,0,-.112,.184,.044,rose);
      bow(hip,0,.144,-.148,trim,.101);
      flower(hip,.147,-.071,.166,.042,"#ffcdd6");
      break;
    case "s1_nobi":
      hairCap(hair);cheeks("#ef7ca9");
      E(head,coat,0,.146,-.068,.19,.181,.164);
      both((i,k)=>{
        const len=i<0?.163:.133;
        E(head,coat,i*.114,.343,-.048,.059,len,.053,-.3*i);
        E(head,"#ffd6df",i*.114,.343,-.018,.041,len*.83,.035,-.3*i);
        E(head,cream,.15*i,.106,.011,.043,.111,.072);
        E(b[k+"Arm"],cream,0,.091,0,.083,.134,.082);
        cuff(b[k+"ForeArm"],coat,.089,.071,.146);
        cuff(b[k+"ForeArm"],cream,.178,.07,.05);
        E(b[k+"Foot"],cream,0,.149,-.039,.086,.096,.076);
        for(let j=-1;j<=1;j++)B(b[k+"Foot"],"#ffccdc",j*.039,.193,.006,.021);
      });
      star(head,trim,-.098,.255,.093,.057);
      halo(cream,-.02);
      P(ch,"#7964ad",0,-.086,.148,.221,.1,.033);
      for(let j=0;j<3;j++)star(ch,trim,(j-1)*.068,-.074-j*.013,.171,.026);
      B(hip,snow,0,-.009,-.13,.091);
      break;
    case "s1_perline":
      hairCap(hair,.189);cheeks("#ef9299");skirt("#57d6cb",trim,.274,.285);
      E(head,coat,0,.215,-.024,.219,.147,.192,0,0,0,18);
      R(head,trim,0,.207,-.01,.197,.019,pi/2,0,0,24);
      for(let j=-3;j<=3;j++){
        const a=j*.41;
        B(head,j%2?mint:cream,.188*Math.sin(a),.208,.184*Math.cos(a),.022);
      }
      both((i,k)=>{
        for(let j=0;j<7;j++){
          const t=.67*j;
          E(head,j%2?hair:"#61b5ec",i*(.164+.032*Math.sin(t)),.156-j*.054,-.048-.026*j,.036,.072,.047,.33*i*Math.cos(t));
        }
        for(let j=0;j<5;j++)B(ch,cream,i*(.026*j+.017),.042+.012*j,.138-.0019*j*j,.015);
        E(b[k+"Arm"],"#9970da",0,.06,0,.091,.102,.093);
        lace(b[k+"ForeArm"],.187,snow,.059);
        E(b[k+"Leg"],mint,.082*i,.248,0,.026,.12,.06,-.31*i);
      });
      star(ch,trim,0,.037,.164,.061);
      star(head,cream,.102,.288,.116,.037);
      E(ch,"#b0fff5",0,-.088,.158,.039,.067,.03);
      break;
  }
}

export function studioPack(id,{ellipse:E,bead:B,cone:C,strap:P,ring:R,line:L,star}){
  const o=null,both=fn=>{for(const i of [-1,1])fn(i)};
  switch(id){
    case "s1_lapinou":
      E(o,rose,0,-.063,-.114,.188,.208,.099);
      both(i=>{
        E(o,cream,.089*i,.161,-.146,.052,.16,.047,-.25*i);
        E(o,"#ffb9cc",.09*i,.163,-.173,.036,.126,.036,-.25*i);
        E(o,cream,.109*i,-.206,-.175,.063,.071,.051);
      });
      E(o,cream,0,.007,-.177,.163,.136,.091);
      both(i=>{
        E(o,ink,.055*i,.012,-.266,.012,.021,.006);
        E(o,rose,.089*i,-.018,-.254,.024,.012,.008);
        E(o,rose,.041*i,-.127,-.226,.053,.037,.018,.2*i);
      });
      B(o,rose,0,-.012,-.27,.014);B(o,gold,0,-.132,-.256,.024);
      break;
    case "s1_boba":
      C(o,"#93efda",0,-.058,-.154,.15,.109,.364,0,0,1,24);
      C(o,"#eab887",0,-.142,-.154,.135,.117,.206,0,0,1,24);
      for(let i=0;i<16;i++){
        const a=2.39*i;
        B(o,"#482439",.116*Math.sin(a),-.216+(i%3)*.036,-.154+.116*Math.cos(a),.024);
      }
      E(o,cream,0,.124,-.154,.152,.089,.152);
      C(o,"#823454",0,.133,-.154,.162,.162,.027);
      C(o,rose,.043,.226,-.15,.022,.022,.196,-.26);
      star(o,cream,0,.037,-.304,.068);
      break;
    case "s1_chatconsole":
      P(o,"#6954bc",0,-.017,-.123,.303,.348,.131);
      P(o,ink,0,.013,-.193,.255,.179,.023);
      P(o,mint,0,.017,-.207,.215,.126,.013);
      both(i=>{
        C(o,rose,.101*i,.172,-.12,.001,.078,.115,-.28*i,0,.76,4);
        P(o,ink,.046*i,.012,-.221,.015,.034,.01);
        B(o,i<0?rose:mint,-.086-i*.024,-.12+i*.011,-.2,.019);
      });
      P(o,ink,.076,-.12,-.195,.024,.08,.014);
      P(o,ink,.076,-.12,-.194,.079,.024,.017);
      break;
    case "s1_eventail":
      for(let j=-6;j<=6;j++){
        const a=j*.185, x=Math.sin(a),y=Math.cos(a);
        P(o,j%2?"#f7658b":"#be395c",.204*x,.204*y-.166,-.14,.081,.266,.022,-a);
        L(o,gold,[0,-.182,-.157],[.318*x,.318*y-.161,-.157],.005);
        B(o,cream,.275*x,.275*y-.166,-.167,.013);
      }
      B(o,gold,0,-.172,-.173,.031);
      for(let j=0;j<5;j++)B(o,rose,0,-.21-.023*j,-.163,.014);
      break;
    case "s1_lune":
      for(let j=0;j<=16;j++){
        const a=-2.19+.27*j, r=.014+.061*Math.sin(j*pi/16);
        B(o,gold,.141*Math.cos(a),.163*Math.sin(a),-.153,r);
      }
      star(o,cream,-.07,.059,-.18,.086);
      for(let j=-2;j<=2;j++)B(o,j%2?snow:"#c5cbff",.076*j,-.144-.012*j*j,-.154,.075);
      break;
    case "s1_coquille":
      for(let j=-4;j<=4;j++){
        const a=j*.3;
        E(o,j%2?"#c6aaff":"#fdbae0",.139*Math.sin(a),-.113+.12*Math.cos(a),-.119,.056,.171,.065,-a);
        B(o,snow,.267*Math.sin(a),-.113+.249*Math.cos(a),-.143,.017);
      }
      B(o,"#aafffb",0,-.13,-.174,.083);
      break;
    case "s1_cadenas":
      R(o,"#e8b0b3",0,.105,-.139,.11,.019);
      both(i=>E(o,"#bd2349",.06*i,-.045,-.154,.109,.159,.077,-i*.68));
      B(o,ink,0,-.034,-.232,.035);
      C(o,ink,0,-.083,-.231,.012,.029,.077);
      for(let j=0;j<9;j++)R(o,"#e8b0b3",-.14-.036*Math.sin(j*.4),.05-j*.034,-.159,.024,.005,0,j%2*.96);
      break;
    case "s1_ailesclipse":
      both(i=>{
        for(let j=0;j<6;j++){
          const x=.215+j*.041,y=.155-j*.057;
          E(o,j%2?"#58419b":"#372561",i*x,y,-.123,.056,.241-j*.011,.037,-i*(1.14-.116*j));
          L(o,gold,[i*.127,.001,-.16],[i*(x+.101),y+.083,-.161],.009,.002);
        }
      });
      R(o,gold,0,.026,-.212,.126,.014);
      B(o,"#2e214b",0,.026,-.204,.11);
      star(o,"#97ecfd",0,.023,-.318,.061);
      break;
    default:return false;
  }
  return true;
}
