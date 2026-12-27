import * as T from "three";

// Profils cousus par anneaux (hauteur, largeur, profondeur, déport, influence
// de l'os parent). Les coutures de coude et genou suivent les deux segments.
export function anatomy(b,id,P) {
  const s=P.s,r=b.rnd,heavy=P.sh>.245,wide=heavy?1.32:1,swollen=["suicide","gourmet"].includes(id);
  const skin=["#929178","#8e927c","#a39b89","#83918a"][Math.floor(r()*4)];
  const ash="#655854",tear="#692e26",old="#352c2a",ivory="#d2c19a",steel="#6c716f";
  const cloth=({mime:"#333337",thief:"#48372d",butcher:"#5c3d38",shield:"#38464d",suicide:"#393c32",pitcher:"#635244",saboteur:"#596257",parasite:"#783634",twin:"#61513e",gourmet:"#897b65",drummer:"#564641",faker:"#4b5755",clever:"#47442e",crusher:"#40332c",director:"#653442",colossus:"#343934"})[id];
  const paint = id==="mime" ? "#e4dcd1" : skin;
  const glove = id==="mime" ? "#c9c2b1" : ["shield","thief","saboteur","clever"].includes(id) ? "#493932" : skin;
  const iris = ({parasite:"#e9779d",suicide:"#ff6330",director:"#e294b2",clever:"#a4ded2",shield:"#8abfde",twin:"#ffd29d",mime:"#cee8ec",crusher:"#ff803d"})[id] || "#f6d48a";
  const trouser=id==="mime"?"#292527":heavy?"#423c34":"#3c4143";
  function profile(bone,color,rows,n=10,blend=null,rough=.035){
    const positions=[],idx=[],weights=[],tones=[];
    const [x,y,z]=b.pos[bone],c=new T.Color(color);
    for(let i=0;i<rows.length;i++){
      const [h,w,d,offset=0,k=0]=rows[i];
      for(let j=0;j<n;j++){
        const a=j/n*Math.PI*2,q=1+(r()-.5)*rough*2;
        positions.push(x+Math.sin(a)*w*s*q,y+(h+(r()-.5)*rough*.1)*s,z+(offset+Math.cos(a)*d*q)*s);
        weights.push(k);tones.push(.7+r()*.27+.12*Math.cos(a));
        if(i){const v=i*n+j,u=i*n+(j+1)%n;idx.push(v-n,u-n,v,u-n,u,v)}
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(positions,3));g.setIndex(idx);g.computeVertexNormals();
    b.parts.push({bone,color:c,g,glow:false,jit:.07,weights,tones,blend});
  }
  const lump=(bone,c,x,y,z,a,h,d,zr=0,glow=false)=>b.add("sph",[s,7,5],bone,c,[x*s,y*s,z*s],[0,0,zr],[a,h,d],{glow,jit:.15});
  const strip=(bone,c,x,y,z,a,h,d,angle=0,rx=0)=>b.add("box",[a*s,h*s,d*s],bone,c,[x*s,y*s,z*s],[rx,0,angle]);
  // Centre de gravité, cage thoracique voûtée et couture du col déchiré.
  const wd=P.sh,belly=swollen?.274:wd*.79;
  profile("hips",trouser,[[-.12,.02,.025],[-.071,P.hx+.08,.118],[.051,wd*.88,.136],[.117,wd*.76,.105],[.122,.02,.025]]);
  profile("spine",cloth,[[-.091,wd*.69,.108,0,.8],[-.04,wd*.92,.126,0,.5],[.066,swollen?.32:wd*.82,belly,.021],[.15,swollen?.335:wd*.82,belly,.025],[.24,wd,.16],[.271,wd*.91,.13]],13,"hips");
  profile("chest",cloth,[[-.105,wd*.76,.125,0,.96],[-.02,wd*.93,.155,0,.55],[.079,wd,.17,.014],[.175,wd+.011,.165],[.227,wd,.135,-.024],[.277,wd*.65,.11,-.038],[.311,.068,.08,-.025]],14,"spine");
  if(id==="mime") for(const [y,w,d,z] of [[.011,.198,.166,.006],[.09,.206,.18,.014],[.171,.219,.177,.002],[.249,.184,.139,-.027]]) {
    profile("chest","#cecabd",[[y-.017,w,d,z],[y+.017,w,d,z]],14,null,.008);
  }
  profile("hips",old,[[.043,wd*.91,.142],[.096,wd*.9,.146]]);
  strip("hips",steel,0,.071,.148,.094,.046,.014);
  for(let j=0;j<6;j++){
    const x=(r()-.5)*wd*1.68;
    strip("chest",j%3?ash:tear,x,.04+r()*.19,.165-.17*(x/wd)**2*.45,.012+r()*.018,.045+r()*.076,.006,r()-.5);
    b.add("cone",[s*.036,s*(.08+r()*.16),4],"spine",cloth,[x*s,-.02*s,.108*s],[Math.PI,0,r()*.41-.2]);
  }
  profile("neck",skin,[[-.16,.087,.084,-.04,.85],[-.043,.074,.08,-.012,.35],[.07,.056,.056]],9,"chest");
  // Crâne anguleux, orbites creusées, pommettes et mandibule indépendante.
  profile("head",paint,[[.02,.054,.063,.052],[.056,.088,.096,.026],[.086,.107,.113,.013],[.14,.111,.117],[.175,.119,.123],[.213,.103,.106],[.247,.062,.077],[.259,.008,.008]],14,null,.028);
  lump("head",old,0,.037,.099,.085,.048,.04);
  lump("jaw",ash,0,-.009,.044,.083,.031,.05);
  lump("jaw",tear,0,.012,.066,.067,.013,.032);
  lump("head",ash,0,.097,.127,.021,.037,.026);
  for(let j=-3;j<=3;j++){
    if(j!==-2)strip("head",ivory,j*.016,.049,.145-.0017*j*j,.013,.021+r()*.01,.012,.09*j);
    strip("jaw",ivory,j*.015,.022,.089-.0014*j*j,.012,.018+r()*.01,.01,-j*.086);
  }
  for(const i of [-1,1]){
    const a=i<0?"R":"L";
    lump("head",skin,i*.113,.115,.002,.017,.032,.021,i*.19);
    lump("head",id==="mime" ? "#af4345" : ash,i*.065,.09,.095,.041,.028,.019,i*.23);
    lump("head","#241f1d",i*.05,.132,.103,.049,.037,.024,-i*.18);
    lump("brow"+a,paint,0,0,0,.05,.015,.019,i*.12);
    lump("gaze",iris,.05*i,0,0,.021,.016,.012,0,true);
    lump("gaze","#2e1f14",.05*i,0,.011,.006,.012,.005);
    strip("head",id==="mime" ? "#211d1b" : tear,i*.066,.084,.117,.006,.058,.005,i*.34);
    lump("neck",ash,i*.045,-.009,.048,.012,.083,.014,-i*.31);
    // Épaules, manche déchirée, radius, doigts et phalanges.
    const arm="arm"+a,fore="fore"+a,hand="hand"+a,thigh="thigh"+a,shin="shin"+a,foot="foot"+a;
    profile(arm,cloth,[[-P.up,.061*wide,.059*wide],[-P.up*.67,.077*wide,.078*wide],[-.055,.081*wide,.087*wide],[.01,.086*wide,.092*wide],[.062,.057,.06,0,.33],[.07,.009,.012,0,.64]],9,"chest");
    profile(fore,skin,[[-P.fore-.02,.028,.032],[-P.fore*.82,.039*wide,.037*wide],[-P.fore*.41,.054*wide,.067*wide],[-.058,.062*wide,.065*wide],[.005,.058*wide,.057*wide,0,.46],[.047,.035,.04,0,.89]],9,arm);
    for(let j=0;j<3;j++)strip(fore,j===1?tear:ash,i*.025,-.085-j*.024,.053*wide,.012,.065,.008,i*(.21+r()*.4));
    lump(hand,glove,0,-.025,0,.053,.068,.037);
    lump(hand,glove,-i*.049,-.045,.024,.018,.047,.021,i*-.51);
    for(let j=-1.5;j<=1.5;j++){
      const len=.066+r()*.047;
      strip("knuckles"+a,glove,.023*j,-len*.4,.002,.018,len,.022,j*.136,-.24);
      strip("knuckles"+a,ash,.028*j,-len*.82,.022,.013,.036,.015,j*.136,-.84);
    }
    profile(thigh,trouser,[[-P.th-.03,.069*wide,.061*wide],[-P.th*.64,.073*wide,.083*wide],[-.16,.092*wide,.096*wide],[-.04,.101*wide,.112*wide,0,.2],[.06,.087,.08,0,.88]],10,"hips");
    profile(shin,trouser,[[-P.sn,.052*wide,.054*wide],[-P.sn+.072,.068*wide,.071*wide],[-P.sn*.37,.071*wide,.079*wide,-.016],[0,.078*wide,.074*wide,0,.43],[.071,.051,.047,0,.89]],9,thigh);
    lump(shin,old,0,-.02,.06,.066*wide,.081,.039);
    for(let j=0;j<2;j++)strip(shin,ash,0,-.086-j*.101,.058,.11,.017,.016,.21*i);
    lump(foot,old,0,-.02,.049,.076*wide,.071,.154);
    strip(foot,"#211e1a",0,-.068,.047,.138*wide,.034,.269);
    for(let j=0;j<3;j++)strip(foot,ash,0,.036,.045+j*.024,.084,.011,.012,j%2?.18:-.17);
    lump("stA"+a,tear,0,-.024,0,.074,.07,.069);
    lump("stL"+a,tear,0,-.034,0,.094,.07,.091);
  }
  lump("stNeck",tear,0,0,0,.066,.081,.058);
  const hair=id==="director"?"#57352c":id==="twin"?"#847460":"#2b2723";
  for(let j=0;j<(id==="director"?18:9);j++){
    const a=j*.79,x=Math.sin(a),z=-Math.abs(Math.cos(a));
    lump("head",hair,x*.084,.218+r()*.02,z*.044,.031,.053,.052,-x*.52);
    if(id==="director"||id==="twin")lump("head",hair,x*.102,.127,z*.074,.032,.114,.03,x*.12);
  }
}
