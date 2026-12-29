import * as T from "three";

// Coupe par anneaux. Profil en mètres [hauteur, rayon X, rayon Z, déport Z,
// ombrage du pli]. Les anneaux continus partagent leurs normales et leurs
// sommets. Une seule surface par matière après montage sur les os.
function cut(rows,scale,n=14,exponent=.81){
  const xyz=[],colors=[],uv=[],indices=[];
  const arc=t=>Math.sign(t)*Math.pow(Math.abs(t),exponent);
  for(let k=0;k<rows.length;k++){
    const [y,w,d,z=0,shade=1]=rows[k];
    for(let j=0;j<n;j++){
      const t=j*2*Math.PI/n, u=arc(Math.sin(t)),v=arc(Math.cos(t));
      xyz.push(w*u/scale,y/scale,(z+d*v)/scale);
      colors.push(shade,shade,shade);uv.push(j/n,k/(rows.length-1));
      if(k){
        const a=(k-1)*n+j,b=(k-1)*n+(j+1)%n;
        indices.push(a,b,a+n,b,b+n,a+n);
      }
    }
  }
  const top=(rows.length-1)*n;
  for(let k=1;k<n-1;k++)indices.push(0,k+1,k,top,top+k,top+k+1);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// Rayon cintré en fonction de la distance à l'articulation. Le revers
// reçoit une ombre de contact, intégrée directement au coloris du tissu.
export function sleeve(part,j,length,scale) {
  const l=length*scale;
  const profile=part==="thigh" ?
    [[-.022,.59,.46],[.015,1,.69],[.15,1.12,1],[.45,1.06,1],[.7,.94,1],[.84,1,.98],[.875,.97,.72],[.91,1.01,.94],[.99,.92,.85],[1.056,.56,.45]]:
    part==="shin" ?
    [[-.045,.73,.58],[.025,.96,.82],[.145,1,1],[.334,1.04,1],[.73,.91,1],[.805,1,.87],[.84,.95,.62],[.855,1.1,.91],[.94,1.11,.96],[.956,.97,.51],[1.06,.87,.71]]:
    part==="upperArm" ?
    [[-.18,.37,.65],[-.11,.93,.93],[.04,1.14,1],[.22,1.1,1],[.64,1,1],[.77,1.03,.99],[.817,.94,.69],[.868,1.04,.99],[1,.94,.81],[1.094,.7,.57]]:
    [[-.067,.7,.5],[.02,1,.97],[.28,1.08,1],[.67,.93,1],[.8,.94,.75],[.81,1.038,.99],[.96,1.05,.98],[.978,.9,.69],[1.04,.75,.56]];
  return cut(profile.map(([p,k,c])=>{
    const r=(j.a+(j.b-j.a)*p)*k;
    return [(p-.5)*l,r,part==="thigh"?r*1.07:r,0,c];
  }),scale,12,.92);
}

export function tailor(model,b,put) {
  const {chest,belly,pelvis,hand,foot,trim}=model;
  const suit=(bone,rows,tint,n=16,r=.8)=>put(bone,s=>cut(rows,s,n,r),tint,0,0,0);
  const w=chest.a*.5,d=chest.b*.5,e=belly.a*(belly.shape==="box"?.5:1),j=belly.b*(belly.shape==="box"?.5:.8),p=pelvis.a*.5,f=pelvis.b*.5;
  suit(b.Hips,[
    [-.099,p*.72,f*.82,0,.68],[-.059,p*.99,f,0,.93],[-.003,p*1.08,f*1.09],
    [.095,p*1.06,f*1.07,0,.84],[.148,p*.9,f*.9,0,.52],[.18,p*.7,f*.64,0,.57]
  ],pelvis.col,16,.7);
  // Veste ajustée aux épaules, taille souple recouvrant le pantalon.
  suit(b.Spine2,[
    [-.282,e*.8,j*.72,.05,.55],[-.26,e*1.03,j*1.02,.05,.65],
    [-.251,e*1.085,j*1.1,.049,.98],[-.222,e*1.08,j*1.08,.045,1],
    [-.216,e*1.046,j*1.04,.044,.72],[-.203,e*1.098,j*1.115,.04,.99],
    [-.176,e*1.07,j*1.082,.034,1],[-.123,e*1.04,j*1.055,.025,.94],
    [-.052,w*.93,d*.95,.012,.97],[.01,w*.994,d],
    [.079,w*1.025,d*1.01,-.011],[.119,w,d*.933,-.019],
    [.144,w*.82,d*.79,-.022,.93],[.159,w*.5,d*.63,-.024,.8],
    [.168,w*.29,d*.46,-.024,.72]
  ],model.street ? belly.col : chest.col,20,.73);
  if(chest.col!==belly.col)suit(b.Spine2,[
    [-.268,e*.98,j*.97,.05,.6],[-.25,e*1.102,j*1.13,.049,.94],
    [-.214,e*1.103,j*1.116,.044,.84],[-.20,e*1.12,j*1.131,.04,1],
    [-.11,e*1.104,j*1.105,.023,.97],[-.101,e*1.05,j*1.08,.021,.82]
  ],belly.col);
  if(model.street) suit(b.Spine2,[
    [-.078,w*.95,d*.997,.018,.62],[-.073,w*.98,d*1.048,.018,.98],
    [-.064,w*.99,d*1.062,.015],[-.008,w*1.054,d*1.095,.002],
    [.077,w*1.078,d*1.076,-.01],[.098,w*1.058,d*1.027,-.014],
    [.106,w*1.04,d*1.01,-.015,.71]
  ],chest.col,24,.73);
  if(!model.street)suit(b.Spine2,[[.103,.115,.091,-.014,.55],[.138,.132,.103,-.021,1],[.17,.106,.081,-.022,.96],[.176,.074,.064,-.023,.73]],chest.col);
  for(const side of ["Left","Right"]){
    const wrist=b[side+"Hand"], dir=side==="Left" ? 1:-1;
    if(hand && wrist && !model.articulated){
      // Doigts repliés et phalanges, sans masquer le pouce levé de Louis.
      const r=hand.a;
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.405*r;
        const g=put(wrist,s=>new T.SphereGeometry(1/s,7,5),hand.col,x,.055+r*(.50-.046*i),r*.327,-.18,0,.12*dir);
        g.scale.set(r*.272,r*(.46-.021*i),r*.565);
      }
    }
    if(!foot)continue;
    // Le repère Mixamo Foot a Y vers l'orteil, Z vers le sol.
    const shoe=b[side+"Foot"],r=Math.max(.059,Math.min(.08,foot.a*.57));
    const boot=(rows,c)=>put(shoe,s=>cut(rows,s,16,.76),c,0,0,0,-Math.PI/2);
    boot([[-.124,r*.92,.131,.067,.56],[-.12,r*1.04,.144,.068,.77],[-.105,r*1.077,.149,.069,1],[-.101,r*1.055,.149,.069,.75]],"#222033");
    boot([[-.106,r*1.059,.148,.069,.68],[-.101,r*1.087,.15,.069,1],[-.085,r*1.087,.151,.068,1],[-.08,r*1.06,.148,.068,.78]],trim||"#cecbd0");
    boot([[-.086,r,.146,.069,.79],[-.067,r*1.047,.148,.07,1],[-.045,r*.973,.134,.062,1],[-.028,r*.96,.102,.036],[-.002,r*.933,.078,.005],[.026,r,.075,.002],[.042,r*1.03,.072,.002,.84],[.051,r*.94,.064,.001,.55]],foot.col);
    for(let i=0;i<3;i++)put(shoe,s=>new T.BoxGeometry(1.15*r/s,.011/s,.009/s),i===0&&trim ? trim:"#fcf4e9",0,.089+.025*i,.009+.011*i,.45,dir*(i-1)*.073,.09*dir);
  }
}
