// Vague 3, lot « poses » : huit poses de casier. Marche à suivre : RECETTE.md, § 5. Modèles : s1_trone … s1_zen dans lobbyAttitudes.js.
// Ce fichier n'importe RIEN : lobbyAttitudes.js et lobbyProps.js lui passent leurs mains, leurs bras et leurs aides (argument K).
// Contrôle du lot : LOT=poses node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : chaque pose reprend telle quelle une attitude debout déjà livrée.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
const provisoire=de=>({de});
// ===== fin du gabarit ================================================================================================

/** Liste du casier : {id:"s1_x",name:"Nom",season:1,wave:3,shop:true} (ou quest:true). Lignes DÉFINITIVES, posées par le socle : n'y touche pas. */
export const POSES=[
  {id:"s1_critique",name:"Critique de mode",season:1,wave:3,shop:true},
  {id:"s1_mesures",name:"Entre deux mesures",season:1,wave:3,shop:true},
  {id:"s1_sousvoile",name:"Sous voile",season:1,wave:3,quest:true},
  {id:"s1_mailles",name:"Maille après maille",season:1,wave:3,shop:true},
  {id:"s1_bolide",name:"Bolide en carton",season:1,wave:3,quest:true},
  {id:"s1_echelle",name:"La dernière de la rangée",season:1,wave:3,shop:true},
  {id:"s1_attente",name:"Vous êtes prêts ?",season:1,wave:3,shop:true},
  {id:"s1_retourne",name:"Parapluie retourné",season:1,wave:3,quest:true},
];

// Repères : x positif = la gauche du personnage, z positif = devant lui, y = 0 au sol. Les mains données sans « at » sont fixes dans ce repère.
// Enchaîner des gestes : quand la fin d'un geste recouvre le début du suivant (même élan), la somme des deux vaut toujours 1.
// La tête et le buste passent alors d'une image clé à l'autre sans revenir au repos, et une main ne saute que de la moitié de l'écart.

/** Main droite posée pour qu'un point de l'objet tenu (repère de la main : index → auriculaire, doigts, creux de la paume) touche le point t. */
const vise=(t,f,n,o,curl,at)=>{const u=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);},F=u(f),d=F[0]*n[0]+F[1]*n[1]+F[2]*n[2],N=u(n.map((x,i)=>x-F[i]*d)),X=[N[1]*F[2]-N[2]*F[1],N[2]*F[0]-N[0]*F[2],N[0]*F[1]-N[1]*F[0]];
  return {...(at?{at}:{}),p:t.map((x,i)=>x-X[i]*o[0]-F[i]*o[1]-N[i]*o[2]),f:F,n:N,curl};};
/** Pointe du stylo dans la main. */
const PLUME=[-.024,.05,.088];

/** Attitudes : K = { hipL, hipR, pocL, pocR, backL, backR, crossR, crossL, chinR, elbowL, napeR, napeL, hairR, browR, heartR, heartL, kneeL, kneeR,
 *  DOWN_L, DOWN_R, AK_L, AK_R, FOLD_L, FOLD_R, UP_R, BACK_L, BACK_R, HIGH_R, HIGH_L, SIT, phoneR, cupR, stickR }. Rend { s1_x:{de,H,l,r,s,h,ft,ex,prop,g} }.
 *  Garde la forme « deux espaces, s1_x:{ » (sans espace après les deux-points). */
export const attitudes=K=>{
  // Critique : le stylo au-dessus du carnet, et les trois petits traits qui tuent.
  const plume=(x,y,z)=>vise([.15+x,.818+y,.35+z],[.72,-.3,.5],[.2,-.85,-.35],PLUME,"hold");
  const joue={at:"head",p:[.098,-.105,.15],f:[-.2,.97,-.1],n:[-.62,.05,-.78],curl:"point"}, menton={at:"head",p:[.082,-.05,.128],f:[-.12,.97,-.16],n:[-.62,.05,-.78],curl:"point"};
  return {
  s1_critique:{de:K.SIT,prop:["v3_defile","v3_stylo"],H:{R:plume(0,.03,0),L:menton},l:[.75,-.62,.3,-.55,.8,.25],r:[-.45,-.8,.4,.35,-.2,.9],s:[-.03,.1],h:[.1,-.3],yaw:0,hip:.1,roll:-.035,ft:[-.1,.37,.55,-.15,.127,.37],ex:"smirk",lk:.05,sw:.03,
    g:[[8.5,1.5,.35,.65,{h:[-.26,-.34]}],[8.5,3.4,.35,.45,{h:[.2,-.24],s:[-.1,.1],ex:"unsure"}],
      [8.5,5.1,.06,.2,{H:{R:plume(.012,0,.008),L:joue},h:[-.15,.1],s:[.05,.02],ex:"focus"}],[8.5,5.36,.06,.2,{H:{R:plume(-.008,0,.012),L:joue},h:[-.15,.1],s:[.05,.02],ex:"focus"}],[8.5,5.62,.5,.2,{H:{R:plume(.02,0,.004),L:joue},h:[-.15,.1],s:[.05,.02],ex:"focus"}]]},
  s1_mesures:provisoire("poches"),
  s1_sousvoile:provisoire("magazine"),
  s1_mailles:provisoire("mannequin"),
  s1_bolide:provisoire("timide"),
  s1_echelle:provisoire("rythme"),
  s1_attente:provisoire("videur"),
  s1_retourne:provisoire("naturel"),
};};

/** Variantes pour les tenues à jupe : K = les mêmes, plus { ASSISE, PIEDS, COTE, EQUILIBRE, BALLON, visage }.
 *  Rend { longue: { s1_x: ["attitude de remplacement", { touches }] }, courte: { … } }. */
export const variantes=K=>{
  // Critique en jupe : debout, elle note sur le guéridon posé devant la chaise.
  const note=(x,z,y=0)=>vise([-.3+x,.818+y,.26+z],[.25,-.55,.8],[.1,-.8,-.55],PLUME,"hold"), index={at:"head",p:[.082,-.05,.128],f:[-.12,.97,-.16],n:[-.62,.05,-.78],curl:"point"};
  return {
  longue:{
    s1_critique:["s1_critique",{up:-.37,ft:[.1,.17,.3,-.06,.15,.33]}],
  },
  courte:{
    s1_critique:["s1_critique",{prop:["v3_defile","v3_gueridon","v3_stylo"],dec:[-.46,-.06],up:0,ft:K.PIEDS,hip:.3,H:{R:note(.03,.02,.12),L:index},r:[-.4,-.85,.35,.05,-.5,.85],l:[.6,-.75,.3,-.5,.8,.25],s:[.02,-.12],h:[.08,-.2],
      g:[[8.5,1.5,.35,.65,{h:[-.24,-.3]}],[8.5,3.4,.35,.45,{h:[.2,-.1],s:[-.08,-.1],ex:"unsure"}],[8.5,5.1,.06,.2,{H:{R:note(.012,.008,.03)},h:[-.14,-.4],s:[.3,-.2],roll:.05,up:-.03,ex:"focus"}],[8.5,5.36,.06,.2,{H:{R:note(-.008,.012,.03)},h:[-.14,-.4],s:[.3,-.2],roll:.05,up:-.03,ex:"focus"}],[8.5,5.62,.5,.2,{H:{R:note(.02,.004,.03)},h:[-.14,-.4],s:[.3,-.2],roll:.05,up:-.03,ex:"focus"}]]}],
  }};};

/** Objets : K = { T, mergeGeometries, paint, at, cyl, ball, torus, box, candy, line, ROSE, FRAISE, CREME, MENTHE, CIEL, OR, CHOCO, NUIT }.
 *  Rend { nom: { make: () => [[forme, couleur], …] } } (même forme que PROPS de lobbyProps.js). Préfixe tes noms par « v3_ ». */
export const objets=K=>{
  const {T,at,mergeGeometries,line}=K, TAU=Math.PI*2, V=(...p)=>new T.Vector3(...p);
  // ---- Petites aides : des formes à points partagés, trois à six fois plus légères que des triangles séparés.
  /** Pavé aux arêtes adoucies, 24 points : les arêtes prennent la lumière sans une seule face de plus à calculer. */
  const bloc=(w,h,d,b=.008)=>{const H=[w/2,h/2,d/2],P=[],N=[],I=[],id=(a,s)=>a*8+(s[0]>0?1:0)+(s[1]>0?2:0)+(s[2]>0?4:0);
    for(let a=0;a<3;a++)for(let k=0;k<8;k++){const s=[k&1?1:-1,k&2?1:-1,k&4?1:-1];P.push(...s.map((v,i)=>v*(i===a?H[i]:H[i]-Math.min(b,H[i]*.9))));N.push(...s.map((v,i)=>i===a?v:0));}
    const A=V(),B=V(),C=V(),tri=(i,j,k)=>{A.fromArray(P,i*3);B.fromArray(P,j*3);C.fromArray(P,k*3);const n=B.clone().sub(A).cross(C.clone().sub(A));n.dot(A.add(B).add(C))>0?I.push(i,j,k):I.push(i,k,j);};
    const quad=(i,j,k,l)=>{tri(i,j,k);tri(i,k,l);};
    for(let a=0;a<3;a++){const b1=(a+1)%3,c=(a+2)%3,S=(x,y,z)=>{const s=[0,0,0];s[a]=x;s[b1]=y;s[c]=z;return s;};
      for(const u of [-1,1]){quad(id(a,S(u,-1,-1)),id(a,S(u,1,-1)),id(a,S(u,1,1)),id(a,S(u,-1,1)));for(const v of [-1,1])quad(id(a,S(u,v,-1)),id(b1,S(u,v,-1)),id(b1,S(u,v,1)),id(a,S(u,v,1)));}}
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])tri(id(0,[x,y,z]),id(1,[x,y,z]),id(2,[x,y,z]));
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(P,3));g.setAttribute("normal",new T.Float32BufferAttribute(N,3));g.setIndex(I);return g;};
  /** Tube le long de points. */
  const tube=(pts,r,n=12,q=6,ferme=false)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p)),ferme),n,r,q,ferme);
  /** Barre droite entre deux points. */
  const barre=(a,b,r,r2=r,q=8)=>{const A=V(...a),B=V(...b),D=B.clone().sub(A),g=new T.CylinderGeometry(r2,r,D.length(),q,1);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),D.normalize()));return g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2);};
  /** Volume de révolution : profil [[rayon, hauteur], …] de bas en haut. */
  const tour=(prof,n=20)=>new T.LatheGeometry(prof.map(([r,y])=>new T.Vector2(r,y)),n);
  const bille=(r,n=10,m=7)=>new T.SphereGeometry(r,n,m), anneau=(r,q,n=20,k=6)=>new T.TorusGeometry(r,q,k,n);
  /** Colle toutes les formes en un seul maillage. Couleur : un nombre, ou une fonction (x, y, z, numéro du point) → nombre ou Color. */
  const colle=L=>{const k=new T.Color(),G=L.map(([g,c])=>{const p=g.attributes.position,a=new Float32Array(p.count*3);if(!g.index)g.setIndex([...Array(p.count).keys()]);
      for(let i=0;i<p.count;i++){const v=typeof c==="function"?c(p.getX(i),p.getY(i),p.getZ(i),i):c;(v.isColor?v:k.set(v)).toArray(a,i*3);}
      g.setAttribute("color",new T.BufferAttribute(a,3));g.deleteAttribute("uv");return g;});return [[mergeGeometries(G),null]];};
  /** Couleur qui glisse de a (en bas, y0) à b (en haut, y1). */
  const fondu=(a,b,y0,y1)=>{const A=new T.Color(a),B=new T.Color(b),C=new T.Color();return (x,y)=>C.copy(A).lerp(B,Math.max(0,Math.min(1,(y-y0)/(y1-y0))));};
  const tourne=(L,x,y,z,ry)=>L.map(([g,c])=>[at(g,x,y,z,0,ry),c]);
  const DORE=0xe9b44c,DORE2=0xb97a26,PAPIER=0xfffaf0,ENCRE=0x4a4460;
  return {
  // Chaise dorée de défilé, posée de côté : le dossier sert d'accoudoir. Le carnet attend sur le genou.
  v3_defile:{make:()=>{const or=fondu(DORE2,DORE,0,.35),o=[],pied=(x,z,h,dz=0)=>{o.push([barre([x*1.1,0,z*1.08],[x,h,z+dz],.0105,.0135),or]);for(const y of [.1,.3])o.push([at(anneau(.0165,.006,9,5),x*1.03,y,z*1.03,Math.PI/2),DORE]);};
      for(const s of [-1,1]){pied(s*.175,.165,.43);pied(s*.165,-.175,.8,-.05);o.push([barre([s*.182,.2,.172],[s*.172,.2,-.183],.008),or]);}
      for(const y of [.16,.25])o.push([barre([-.18,y,.172],[.18,y,.172],.008),or]);o.push([barre([-.172,.2,-.183],[.172,.2,-.183],.008),or]);
      o.push([at(bloc(.41,.034,.39,.013),0,.434,-.002),DORE]);
      for(const [y,r] of [[.8,.016],[.72,.009],[.545,.009]]){const z=-.183-(y-.43)*.115;o.push([tube([[-.172,y-.012,z],[0,y+.006,z-.018],[.172,y-.012,z]],r,8,7),DORE]);}
      for(let i=-2;i<=2;i++)o.push([barre([i*.056,.545,-.205],[i*.056,.72,-.232],.0065,.0065,6),DORE]);for(const s of [-1,1])o.push([at(bille(.022,9,6),s*.166,.815,-.228),DORE]);
      const c=new T.SphereGeometry(1,20,10),p=c.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=v=>Math.sign(v)*Math.pow(Math.abs(v),.5);p.setXYZ(i,q(x)*.188,y*.034-(1-Math.abs(x)*.5)*0,q(z)*.182);}c.computeVertexNormals();o.push([at(c,0,.47,0),fondu(0xd9527f,0xff7fae,.445,.48)]);
      o.push([at(bille(.012,8,5),0,.503,0),DORE]);
      const L=tourne(o,.012,0,-.03,-1.28);
      const n=[[at(bloc(.185,.03,.225,.006),-.012,-.022,.004,0,.16),0x5a2447],[at(bloc(.176,.022,.226,.003),-.007,-.022,.005,0,.16),PAPIER],[at(bloc(.186,.0035,.05,.001),-.012,-.0068,.06,0,.16),DORE]];n.push([at(bloc(.135,.009,.19,.004),0,0,0),0xe2457f],[at(bloc(.126,.008,.18,.003),0,.008,0),PAPIER]);for(let i=0;i<5;i++)n.push([at(new T.PlaneGeometry([.09,.075,.095,.06,.085][i],.004),[-.008,-.015,-.005,-.022,-.01][i],.0125,-.06+i*.024,-Math.PI/2),ENCRE]);
      for(let i=0;i<6;i++)n.push([at(anneau(.008,.0018,8,4),-.05+i*.02,.006,-.096,0,Math.PI/2),DORE]);
      for(const [g,c] of n)L.push([at(g,.16,.8,.34,-.05,-.35,-.04),c]);return colle(L);},rough:.42},
  // Le guéridon des tenues à jupe : même place que le genou, sous le carnet.
  v3_gueridon:{make:()=>{const or=fondu(DORE2,DORE,0,.4),o=[[tour([[0,.752],[.145,.752],[.158,.758],[.158,.77],[.148,.776],[0,.776]],28),or],[at(anneau(.158,.007,32,6),0,.764,0,Math.PI/2),DORE],[tour([[.03,.75],[.013,.7],[.011,.5],[.022,.46],[.011,.42],[.013,.2],[.028,.15],[.012,.11]],12),or]];
      for(let i=0;i<3;i++){const a=i/3*TAU+.5,c=Math.cos(a),d=Math.sin(a);o.push([tube([[c*.012,.16,d*.012],[c*.08,.13,d*.08],[c*.13,.03,d*.13],[c*.165,.012,d*.165]],.009,8,7),or]);}return colle(o.map(([g,c])=>[g.translate(.16,0,.34),c]));},rough:.42},
  v3_stylo:{hand:1,make:()=>{const a=[-.034,-.03,-.034],b=PLUME,p=k=>a.map((x,i)=>x+(b[i]-x)*k);return colle([[barre(p(.06),p(.9),.0056,.0056,10),0xfff3e4],[barre(p(.56),p(.88),.0064,.006,10),DORE],[barre(p(.88),p(1),.0056,.0007,10),DORE2],[barre(p(.3),p(.33),.0064,.0064,10),DORE],[bille(.0078,9,7).translate(...p(.03)),0xff7fae]]);},rough:.35},
};};
