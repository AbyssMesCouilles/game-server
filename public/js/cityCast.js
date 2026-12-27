// Accessoires construits une fois par variante et fusionnés avec le corps.
// Aucun matériau ou objet de scène supplémentaire pendant l'animation.
export function dressCity(b,k,s) {
  const steel="#71797a", edge="#a6aba4", coal="#242425", red="#8d3327";
  const brass="#b78c4d", leather="#533a2b", bone="#d1c5a8", ivory="#dedaca";
  const h="head", torso="chest", waist="spine", halfPi=Math.PI/2;
  const plate=(p,c,x,y,z,w,d,l,rz=0,rx=0,ry=0,glow=false)=>
    b.add("box",[w*s,d*s,l*s],p,c,[x*s,y*s,z*s],[rx,ry,rz],null,{glow});
  const oval=(p,c,x,y,z,w,d,l,rz=0)=>
    b.add("sph",[s,8,5],p,c,[x*s,y*s,z*s],[0,0,rz],[w,d,l]);
  const pipe=(p,c,x,y,z,rt,rb,l,rx=0,rz=0,depth=1,n=9)=>
    b.add("cyl",[rt*s,rb*s,l*s,n],p,c,[x*s,y*s,z*s],[rx,0,rz],[1,1,depth]);
  const straps=(color=leather,span=.127)=>{
    for(const i of [-1,1]) {
      plate(torso,color,i*span,.146,.137,.046,.319,.032,-i*.15,-.31);
      plate(torso,brass,i*span,.101,.172,.052,.045,.016,-i*.15);
      plate(torso,color,i*span,.101,.183,.028,.021,.01,-i*.15);
    }
  };
  function apron(color,front) {
    straps(color,.143);
    // Le pan bascule avec le ventre, les bretelles suivent la poitrine.
    plate(waist,color,0,.117,front,.421,.648,.029,.025,-.055);
    plate(waist,leather,0,.061,front+.018,.433,.042,.019,.013);
    for(let i=0;i<6;i++) {
      const x=.14*Math.sin(8.8*i);
      oval(waist,i%2?red:"#683930",x,.369-i*.094,front+.037,.045,.073,.012,x*1.95);
    }
  }
  for(const i of [-1,1]) {
    plate(i<0?"browR":"browL",coal,0,0,0,.084,.016,.032,.14*i);
    pipe("jaw",bone,.05*i,.039,.079,.002,.014,.046,0,.14*i,1,5);
  }
  switch(k) {
    case "mime":
      oval(h,coal,-.027,.239,-.024,.156,.062,.151,.21);
      pipe(h,"#19161c",0,.211,0,.139,.123,.037,0,.12);
      oval(h,red,0,.092,.153,.028,.024,.023);
      pipe("neck",red,0,.014,0,.091,.104,.06);
      for (const i of [-1,1]) {
        plate("neck",red,i*.031,-.044,.102,.05,.141,.026,i*.43,.24);
        const a="arm"+(i<0?"R":"L");
        for(let j=0;j<3;j++)pipe(a,ivory,0,-.06-j*.083,0,.086-j*.005,.084-j*.006,.037);
      }
      break;
    case "thief":
      oval(h,"#392f2d",0,.174,-.043,.148,.147,.154);
      pipe(h,coal,0,.208,-.011,.11,.142,.076,0,-.073);
      pipe(h,"#34232a",0,.065,.039,.111,.091,.088,.09,.071,1.13);
      straps();
      oval(torso,"#916737",.065,.114,-.258,.222,.242,.164,-.24);
      pipe(torso,brass,.115,.38,-.238,.112,.041,.112,-.2,-.31);
      pipe(torso,leather,.102,.332,-.243,.078,.071,.033,-.2,-.31);
      for (let j=0;j<5;j++)plate(torso,bone,.023+j*.025,.225-j*.041,-.415,.052,.011,.008,.31);
      break;
    case "butcher":
      apron("#b9ac93",.246);
      pipe("foreR",leather,0,-.123,0,.087,.078,.14);
      // Hachoir, tranchant biseauté, trou et rivets.
      plate("handR",leather,0,-.055,.025,.047,.047,.299);
      plate("handR",steel,0,-.124,.268,.041,.201,.303,.03);
      plate("handR",edge,0,-.221,.268,.023,.039,.297);
      for (const i of [-1,1]) {
        pipe("handR",coal,i*.023,-.069,.37,.019,.019,.005,0,halfPi);
        for(let j=0;j<2;j++)plate("handR",red,.022*i,-.168+j*.022,.183+j*.092,.004,.094,.021,0,.17+j*.37);
      }
      break;
    case "shield": {
      const p="foreL", c="#495862";
      // Une meurtrière réellement ouverte, deux pans latéraux rabattus.
      plate(p,c,-.124,-.153,.174,.611,.879,.081);
      plate(p,steel,-.124,.513,.174,.638,.114,.099);
      plate(p,coal,-.124,-.575,.173,.63,.065,.107);
      plate(p,brass,-.124,.201,.22,.6,.05,.012);
      for(const i of [-1,1]) {
        plate(p,steel,-.124+i*.274,.37,.174,.079,.201,.082);
        plate(p,c,-.124+i*.384,-.018,.122,.203,1.126,.078,0,0,.57*i);
        for(const y of [-.529,.24,.518])pipe(p,edge,-.124+i*.248,y,.216,.019,.019,.023,halfPi,0,1,6);
        plate(p,brass,-.124+i*.083,-.23,.223,.049,.264,.013,-i*.57);
      }
      pipe(h,coal,0,.219,-.02,.111,.162,.093);
      break;
    }
    case "suicide":
      straps(coal);
      for(const i of [-1,1]) {
        pipe(torso,red,i*.15,.113,-.273,.122,.122,.59);
        oval(torso,red,i*.15,.396,-.273,.121,.131,.123);
        pipe(torso,brass,i*.15,.541,-.273,.052,.052,.089);
        for(const y of [-.089,.294])pipe(torso,steel,i*.15,y,-.273,.13,.13,.047);
      }
      plate(waist,coal,0,.18,.293,.346,.191,.048);
      for(let j=0;j<5;j++)plate(waist,"#ff5720",-.133+j*.043,.18,.318,.026,.104,.009,0,0,0,true);
      pipe(waist,steel,.099,.18,.319,.062,.062,.031,halfPi);
      pipe(waist,ivory,.099,.18,.34,.049,.049,.017,halfPi);
      plate(waist,red,.116,.189,.352,.047,.009,.007,.48);
      break;
    case "pitcher":
      for(const i of [-1,1]) {
        const side=i<0?"R":"L";
        oval("arm"+side,"#803c20",0,-.031,0,.146,.116,.154,.28*i);
        pipe("fore"+side,leather,0,-.199,0,.095,.08,.171);
        oval("hand"+side,"#a05a36",0,-.049,-.031,.116,.149,.08);
        for(let j=0;j<4;j++)oval("hand"+side,"#7a4027",-.077+j*.049,-.144,.009,.033,.079,.042,(j-1.5)*.114);
      }
      break;
    case "saboteur":
      straps();
      pipe(h,"#bb8634",0,.238,-.017,.104,.15,.097);
      pipe(h,brass,0,.192,.031,.146,.162,.023,0,0,1.12);
      plate(h,brass,0,.275,-.016,.04,.04,.216);
      plate(torso,steel,0,.125,-.214,.325,.388,.158);
      for(let j=0;j<3;j++)plate(torso,coal,0,.212-j*.048,-.295,.177,.024,.011);
      // Clé dans la main libre pendant l'entrée. Elle reste parallèle à la paume.
      plate("handR",steel,0,-.042,.125,.046,.058,.501);
      plate("handR",edge,0,-.043,.344,.133,.065,.076);
      for(const i of [-1,1])plate("handR",steel,i*.062,-.043,.414,.041,.071,.101,0,0,i*.23);
      break;
    case "parasite":
      for(let j=-3;j<=3;j++) {
        const len=.43-Math.abs(j)*.048, r=j*.39;
        pipe(torso,"#83294d",j*.075,.231,-.147,.031,.063,len,-.88,-r);
        pipe(torso,"#bfa085",j*.075+.19*Math.sin(r),.325,-.281,.002,.039,.246,-1.36,-r);
      }
      for(let j=-2;j<=2;j++)pipe("jaw",bone,j*.024,.046,.09,.001,.009,.078,0,j*.09,1,5);
      break;
    case "twin":
      pipe("neck",coal,0,.008,0,.084,.089,.048);
      for(let j=0;j<7;j++) {
        const x=.036*Math.sin(j*.78);
        plate(torso,"#501f28",x,.018+j*.038,.173,.032,.058,.014,.21*Math.sin(j));
        plate(torso,steel,x,.023+j*.038,.185,.061,.009,.009,.13*Math.sin(j));
      }
      for (const i of [-1,1]) {
        const arm=i<0?"armR":"armL";
        for(let j=0;j<2;j++)pipe(arm,"#cc743c",0,-.134-.076*j,0,.082,.079,.037);
      }
      break;
    case "gourmet":
      apron("#b5b09b",.303);
      pipe(h,ivory,0,.267,-.022,.14,.141,.144,.08,-.12);
      for(let j=0;j<5;j++)oval(h,bone,.102*Math.cos(1.257*j),.362,-.031+.083*Math.sin(1.257*j),.09,.113,.092);
      plate("handR",leather,0,-.048,.039,.048,.05,.297);
      plate("handR",steel,0,-.048,.238,.029,.031,.221);
      plate("handR",steel,0,-.048,.335,.125,.029,.049);
      for(let j=-1;j<=1;j++)pipe("handR",edge,j*.052,-.048,.434,.001,.013,.175,halfPi,0,1,6);
      break;
    case "drummer":
      straps();
      pipe(waist,red,0,.136,.347,.256,.256,.286,-.13,0,1,14);
      for(let i=0;i<2;i++)pipe(waist,brass,0,-.012+i*.303,.365-i*.039,.265,.265,.036,-.13,0,1,14);
      pipe(waist,bone,0,.31,.322,.247,.247,.015,-.13,0,1,14);
      for(let j=0;j<8;j++) {
        const a=2*Math.PI*j/8;
        plate(waist,steel,.257*Math.sin(a),.14+.031*Math.cos(a),.345+.257*Math.cos(a),.022,.261,.024,0,-.13);
      }
      for(const p of ["handL","handR"]) {
        pipe(p,leather,0,-.048,.106,.012,.016,.429,halfPi);
        oval(p,bone,0,-.048,.323,.032,.032,.032);
      }
      break;
    case "faker":
      pipe(h,bone,0,.184,0,.129,.126,.042,0,.13);
      plate(h,ivory,0,.192,.13,.071,.064,.013,.13);
      for(const [w,l] of [[.053,.016],[.016,.049]])plate(h,red,0,.192,.138,w,l,.007,.13);
      pipe("armL",ivory,0,-.169,0,.084,.082,.105);
      for(let j=0;j<4;j++)pipe("foreL",j===2?"#9f6850":bone,0,-.051-j*.053,0,.069-j*.006,.067-j*.006,.052,0,.17*(j%2?1:-1));
      plate("foreL",bone,.062,-.221,0,.046,.212,.011,.31);
      break;
    case "clever":
      pipe(h,"#506a55",0,.233,-.014,.077,.137,.094,0,-.06);
      plate(h,leather,0,.135,.145,.043,.013,.016);
      for(const i of [-1,1]) {
        b.add("tor",[.044*s,.009*s],"head",steel,[i*.056*s,.132*s,.135*s],null,[1,.84,1]);
        plate(h,leather,i*.106,.132,.059,.015,.018,.144);
      }
      straps();
      plate(torso,coal,-.071,.144,-.199,.197,.266,.114);
      pipe(torso,steel,-.132,.428,-.219,.005,.009,.318,0,.19);
      pipe("foreR",leather,0,-.214,0,.06,.057,.062);
      plate("foreR",brass,-.044,-.214,.025,.047,.075,.069);
      break;
    case "crusher":
      for(const i of [-1,1]) {
        const a=i<0?"R":"L",arm="arm"+a,fore="fore"+a;
        pipe(arm,steel,0,-.05,0,.146,.189,.24);
        pipe(arm,coal,0,-.174,0,.184,.198,.063);
        pipe(fore,"#a15327",0,-.267,0,.153,.219,.401);
        for(const y of [-.143,-.371])pipe(fore,coal,0,y,0,y<-.2?.21:.178,y<-.2?.216:.18,.042);
        for(let j=-1;j<=1;j++) {
          plate(fore,brass,j*.102,-.448,.125,.089,.136,.209,-.17*j);
          plate(fore,steel,j*.102,-.507,.171,.073,.051,.124);
        }
        for(let j=0;j<3;j++)plate(torso,j===1?steel:brass,i*.147,.055+j*.077,.169,.283,.056,.084,-i*.29);
      }
      break;
    case "director":
      oval(h,"#593438",0,.208,-.156,.142,.127,.121);
      pipe(h,"#803449",0,.233,-.021,.134,.159,.066,0,.2);
      pipe(h,brass,0,.21,-.02,.157,.164,.019,0,.2);
      for (const i of [-1,1]) {
        plate(torso,ivory,i*.079,.176,.144,.077,.226,.029,-i*.54,-.33);
        plate("arm"+(i<0?"R":"L"),brass,0,.056,0,.176,.047,.176,i*.12);
      }
      for(let j=0;j<3;j++)pipe(waist,brass,0,.081+j*.052,.221,.015,.015,.024,halfPi);
      plate("handR",coal,0,.021,0,.044,.179,.054);
      pipe("handR",red,0,.122,.008,.081,.078,.136,halfPi);
      pipe("handR",bone,0,.122,.204,.162,.069,.298,halfPi,0,1,12);
      pipe("handR",coal,0,.122,.354,.147,.147,.012,halfPi,0,1,12);
      pipe("handR",red,0,.122,.374,.041,.063,.042,halfPi);
      break;
    case "colossus":
      plate(torso,steel,0,.166,-.244,.539,.472,.182);
      plate(torso,"#70483b",0,.401,-.291,1.19,.097,.561);
      for(const i of [-1,1]) {
        plate(torso,brass,i*.504,.198,-.26,.076,.494,.089,-.37*i);
        plate(torso,steel,i*.533,.577,-.063,.042,.312,.043);
        plate(torso,steel,i*.403,.723,-.061,.316,.043,.049);
        // Guetteurs arrimés à la plate-forme.
        const x=i*.376;
        pipe(torso,coal,x,.628,-.311,.145,.107,.343);
        oval(torso,"#839067",x,.891,-.278,.103,.122,.093);
        pipe(torso,"#4c5448",x,.975,-.283,.086,.122,.078);
        for(const side of [-1,1]) {
          plate(torso,"#f4b873",x+.04*side,.904,-.184,.033,.021,.012,side*.18,0,0,true);
          pipe(torso,leather,x+.124*side,.694,-.197,.043,.042,.244,-1.02,side*.26);
        }
        plate(torso,leather,x,.738,-.139,.072,.089,.306);
        pipe(torso,steel,x,.765,.084,.017,.025,.333,halfPi);
      }
      break;
  }
}
