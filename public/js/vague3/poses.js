// Vague 3, lot « poses » : huit poses de casier. Marche à suivre : RECETTE.md, § 5. Modèles : s1_trone … s1_zen dans lobbyAttitudes.js.
// Ce fichier n'importe RIEN : lobbyAttitudes.js et lobbyProps.js lui passent leurs mains, leurs bras et leurs aides (argument K).
// Contrôle du lot : LOT=poses node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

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
/** Main refermée AUTOUR d'une barre qui passe par c : f = doigts, n = creux de la paume. Écart mesuré sur les os des doigts, mains fines comme mains épaisses. */
const serre=(c,f,n,at)=>({...(at?{at}:{}),p:c.map((x,i)=>x-f[i]*.025+n[i]*.004),f,n,curl:"handle"});
/** Main fixe dans le repère du sol alors que le corps est tourné de a (playAttitude tourne les mains avec le corps). */
const fixe=(h,a)=>{const c=Math.cos(a),d=Math.sin(a),t=v=>[v[0]*c-v[2]*d,v[1],v[2]*c+v[0]*d];return {...h,p:t(h.p),f:t(h.f),n:t(h.n)};};
/** Pointe du stylo dans la main. */
const PLUME=[-.024,.05,.088];
/** Main droite sur le bord du volant, dont le centre est c : a = angle du volant (0 = main à trois heures, positif = la main monte). */
const VOLANT=.096, volant=(a,c,at)=>{const C=Math.cos(a),S=Math.sin(a),d=[-C,S*.9,-S*.42];return {...(at?{at}:{}),p:c.map((v,i)=>v+d[i]*(VOLANT+.012)),f:[-.05,.42,.9],n:[C,-S*.9,S*.42],curl:"bar"};};
/** Critique : main droite, la pointe du stylo au-dessus du carnet. */
const plume=(x,y,z)=>vise([.15+x,.818+y,.35+z],[.72,-.3,.5],[.2,-.85,-.35],PLUME,"hold");
/** Critique : main gauche, l'index sur la joue ou sous le menton. */
const joue={at:"head",p:[.075,-.06,.145],f:[-.22,.9,-.4],n:[-.55,-.05,-.8],curl:"point"}, menton={at:"head",p:[.05,-.05,.155],f:[-.25,.85,-.45],n:[-.5,-.1,-.8],curl:"point"};
/** Hauteur du carnet et de son coussin (mètres, à partir du guéridon) : sur la cuisse du dessus, ou plus bas en robe longue. */
const CARNET=.008, ROBE=-.055;
/** Centre du volant du bolide : assez haut pour que l'avant-bras passe au-dessus du capot. */
const VROUM=[.03,.77,.4];
/** Repère du violoncelle : o = bout de la pique, puis ses axes (largeur, manche, table). P(x, y, z) donne un point de l'instrument dans le repère du sol. */
const CELLO=(()=>{const o=[-.075,.05,.6],n=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);},Y=n([.265,1,-.36]),a=n([1,0,.12]),d=a[0]*Y[0]+a[1]*Y[1]+a[2]*Y[2],X=n(a.map((x,i)=>x-Y[i]*d)),Z=[X[1]*Y[2]-X[2]*Y[1],X[2]*Y[0]-X[0]*Y[2],X[0]*Y[1]-X[1]*Y[0]];return {o,X,Y,Z,P:(x,y,z)=>o.map((v,i)=>v+X[i]*x+Y[i]*y+Z[i]*z)};})();
/** Point de la mèche qui touche les cordes, dans la main de l'archet. */
const MECHE=[-.3,.03,.05];

/** Attitudes : K = { hipL, hipR, pocL, pocR, backL, backR, crossR, crossL, chinR, elbowL, napeR, napeL, hairR, browR, heartR, heartL, kneeL, kneeR,
 *  DOWN_L, DOWN_R, AK_L, AK_R, FOLD_L, FOLD_R, UP_R, BACK_L, BACK_R, HIGH_R, HIGH_L, SIT, phoneR, cupR, stickR }. Rend { s1_x:{de,H,l,r,s,h,ft,ex,prop,g} }.
 *  Garde la forme « deux espaces, s1_x:{ » (sans espace après les deux-points). */
export const attitudes=K=>{
  // Critique : le stylo au-dessus du carnet, et les trois petits traits qui tuent.

  // Violoncelle : l'archet posé sur les cordes, puis décollé pour battre la mesure.
  const archet=(y,z,f=0)=>vise(CELLO.P(0,.73+y,.1+z),[0,-.8+f*.5,.6+f],[0,-.6-f,-.8],MECHE,"hold"), manche={p:CELLO.P(.034,.985,.018),f:[-.28,.12,.95],n:[-1,.1,-.25],curl:"hold"};
  // Sous voile : les deux sangles de devant passent dans les poings, comme les cordes d'une balançoire.
  const sangle=k=>({p:[k*.292,1.47,.125],f:[-k*.3,.05,.95],n:[-k*.95,0,-.3],curl:"bar"});
  // Maille après maille : une aiguille dans chaque poing, le tricot pend entre les deux.
  const aiguille=(k)=>({p:[k*.128,.972,.352],f:[-k*.42,.1,.9],n:[-k*.72,-.62,-.25],curl:"hold"});
  // Escabeau : la main visse l'étoile d'un quart de tour ; plus tard elle redescend au menton. Le dernier geste s'ajoute au précédent (même main).
  const etoile=q=>({p:[-.43+.012*q,2.062,.178+.018*q],f:[-.18,1,.15],n:[.1+.75*q,-.1,1-.45*q],curl:"cup"}), rampe={p:[.412,1.3,.07],f:[-.12,-.28,.95],n:[.04,-1,-.26],curl:"cup"}, menton2={at:"head",p:[-.05,-.075,.135],f:[.42,.88,-.1],n:[.38,.25,-.88],curl:"point"};
  const DESCENTE=[7.6,2.9,2.15,.95,{H:{R:menton2},r:[-.95,-.25,.45,-.05,.9,.45],up:.19,dx:-.04,ft:[.07,.345,.0,-.1,.327,0],s:[-.04,-.05],h:[.02,.02],roll:0,ex:"proud"}];
  // Bolide : les jambes descendent tout droit sous le plancher du salon, cachées par le carton. Pliées sous le capot, elles y faisaient passer les longs manteaux.
  // Vous êtes prêts ? (écrit en miroir : m vaut 1, la montre est donc au poignet gauche)
  const poing={p:[.225,1.147,-.04],f:[-.72,-.42,.07],n:[-.05,-.4,-.9],curl:"fist"}, poignet=(x,y,z)=>({at:"chest",p:[x,y,z],f:[.95,.1,.16],n:[.02,-.72,-.68],curl:"fist"}), quoi=k=>({...(k<0?{at:"chest",p:[-.35,-.13,.27]}:{p:[.39,1.15,.23]}),f:[k*.55,.12,.8],n:[-k*.12,1,.12],curl:"flat"});
  // Parapluie : le manche suit la direction D ; les deux poings sont calculés sur la même ligne, au repos (v = 0) comme sous la rafale (v = 1).
  const manchePluie=(gauche,v)=>{const a=.76+.34*v,D=[0,Math.sin(a),Math.cos(a)],c=[.0,1.165+.15*v,.45-.07*v],n=gauche?[-1,0,0]:[1,0,0],f=[0,-D[2],D[1]];return serre(c.map((x,i)=>x+(gauche?D[i]*.122:0)),f,n);};
  return {
  s1_critique:{de:K.SIT,up:-.405,prop:["v3_defile","v3_stylo"],H:{R:plume(0,.03+CARNET,0),L:menton},l:[.75,-.62,.3,-.55,.8,.25],r:[-.45,-.8,.4,.35,-.2,.9],s:[-.03,.1],h:[.1,-.3],yaw:0,hip:.1,roll:-.035,ft:[-.1,.37,.55,-.15,.127,.37],ex:"smirk",lk:.05,sw:.03,
    g:[[8.5,1.5,.35,.65,{h:[-.26,-.34]}],[8.5,3.4,.35,.45,{h:[.2,-.24],s:[-.1,.1],ex:"unsure"}],
      [8.5,5.1,.06,.2,{H:{R:plume(.012,CARNET,.008),L:joue},h:[-.15,.1],s:[.05,.02],ex:"focus"}],[8.5,5.36,.06,.2,{H:{R:plume(-.008,CARNET,.012),L:joue},h:[-.15,.1],s:[.05,.02],ex:"focus"}],[8.5,5.62,.5,.2,{H:{R:plume(.02,CARNET,.004),L:joue},h:[-.15,.1],s:[.05,.02],ex:"focus"}]]},
  s1_mesures:{de:K.SIT,prop:["v3_violoncelle","v3_archet"],H:{R:archet(0,0),L:manche},l:[.6,-.7,.4,-.4,.3,.85],r:[-.6,-.75,.35,.2,-.45,.85],s:[.15,.28],h:[-.04,-.02],yaw:0,hip:0,roll:.0,ft:[.44,.127,-.03,-.4,.127,.01],ex:"calm",lk:.03,sw:.05,
    g:[[8.5,2.2,.9,.6,{h:[.14,-.34],s:[.12,.26],roll:-.02,ex:"serein"}],[8.5,4.3,.04,.24,{H:{R:archet(.06,.02,.2)},h:[.06,.02],s:[.14,.24],roll:-.01,ex:"serein"}],[8.5,4.82,.04,.24,{H:{R:archet(.06,.02,.2)},h:[.06,-.18],s:[.14,.24],roll:-.01,ex:"serein"}]]},
  s1_sousvoile:{prop:"v3_voile",H:{R:sangle(-1),L:sangle(1)},l:[.7,-.6,.35,.15,.85,.5],r:[-.7,-.6,.35,-.15,.85,.5],up:.035,air:.012,kick:1,ft:[.095,.225,-.075,-.08,.29,.0],hip:.12,s:[.03,.03],h:[-.16,-.14],roll:.015,ex:"happy",lk:.22,sw:.16,
    g:[[7,1.8,.75,.5,{h:[-.3,.05],s:[.12,0],up:-.02,ft:[.09,.165,-.06,-.07,.16,.025],ex:"effort"}],[7,3.55,.55,.4,{h:[.05,.32],s:[-.05,.05],up:.065,ft:[.12,.31,-.05,-.11,.36,.06],ex:"unsure"}]]},
  s1_mailles:{de:K.SIT,prop:["v3_pelote","v3_tricot"],up:-.3,H:{R:aiguille(-1),L:aiguille(1)},l:[.6,-.75,.25,-.45,-.05,.9],r:[-.6,-.75,.25,.45,-.05,.9],s:[.1,0],h:[-.2,.02],hip:.06,ft:[-.055,.14,.5,.06,.127,.44],ex:"focus",lk:.05,sw:.04,
    g:[[7.5,1.7,.25,.45,{h:[-.1,.42],s:[.02,.06],ex:"awe"}],[7.5,2.4,.25,.45,{h:[-.1,-.02],s:[.02,0],ex:"awe"}],[7.5,3.1,.3,.45,{h:[-.1,-.42],s:[.02,-.06],ex:"awe"}],[7.5,4.45,.05,.22,{h:[-.3,0],s:[.04,0],ex:"happy"}],[7.5,4.95,.05,.22,{h:[-.3,0],s:[.04,0],ex:"happy"}]]},
  s1_bolide:{prop:["v3_bolide","v3_volant"],up:-.645,hip:0,H:{R:volant(.25,VROUM)},l:[.75,.3,.3,.15,1,.12],r:[-.95,.15,.3,.6,.1,.8],F:{L:"fist",R:"bar"},ft:[.05,-.405,.0,-.05,-.405,.03],s:[-.02,.12],h:[.04,-.1],roll:.125,ex:"joy",lk:.05,sw:.05,beat:[.006,21],
    g:[[6.8,1.5,.55,.36,{H:{R:volant(1.15,VROUM)},roll:-.14,s:[.04,-.16],h:[0,.24],l:[.85,.3,.3,.3,1,.2],ex:"focus"}],[6.8,3.3,1,.34,{roll:0,s:[-.12,0],h:[.12,-.05],l:[.5,.75,.15,-.05,1,.05],up:-.63,ex:"shout"}]]},
  s1_echelle:{prop:"v3_escabeau",H:{R:etoile(0),L:rampe},l:[.55,-.75,.2,.1,-.35,.9],r:[-.3,.95,.2,-.08,1,.12],up:.235,dx:-.045,kick:1,ft:[.17,.54,-.36,-.05,.327,.0],hip:.1,s:[-.08,.05],h:[.36,-.42],roll:.05,ex:"effort",lk:.02,sw:.04,
    g:[[7.6,1,.12,.24,{H:{R:etoile(1)},h:[.4,-.46]}],[7.6,1.75,.12,.24,{H:{R:etoile(1)},h:[.4,-.46]}],DESCENTE,
      [7.6,4.95,.35,.3,{H:{R:menton2},h:[.7,-.86],ex:"unsure"}]]},
  s1_attente:{m:1,prop:"v3_montre",H:{R:poignet(-.03,.0,.31),L:poing},r:[-.5,-.7,.5,.85,.25,.4],l:K.AK_L,ft:[.1,.127,-.04,-.2,.127,.15],hip:-.45,roll:-.055,dx:.045,s:[.02,.04],h:[-.27,.08],ex:"pout",tap:1,lk:.03,sw:.05,
    g:[[7,1.5,.5,.42,{h:[.34,.42],s:[-.14,.08],ex:"unsure"}],[7,2.86,.85,.5,{H:{R:quoi(-1),L:quoi(1)},r:[-.7,-.6,.4,-.3,.1,.95],l:[.7,-.6,.4,.3,.1,.95],h:[.06,-.1],s:[-.06,-.02],up:.012,ex:"talk"}],[7,5,.7,.3,{H:{R:poignet(-.02,.085,.27)},h:[-.22,.06],s:[.08,.05],ex:"focus"}]]},
  s1_retourne:{prop:"v3_retourne",yaw:1.0,H:{R:manchePluie(0,0),L:manchePluie(1,0)},l:[.3,-.6,.75,-.15,.1,1],r:[-.3,-.6,.75,.15,.1,1],up:-.085,hip:.3,ft:[.1,.127,-.02,-.11,.127,-.5],s:[.4,0],h:[.2,-.3],ex:"effort",lk:.04,sw:.06,beat:[.007,15],
    g:[[6.6,2,.75,.32,{H:{R:manchePluie(0,1),L:manchePluie(1,1)},s:[.02,-.04],h:[-.02,-.22],up:-.05,ft:[.1,.127,.0,-.11,.127,-.46],ex:"pain"}],[6.6,4.5,.5,.5,{s:[.5,.02],h:[.24,-.34],up:-.098,ex:"fierce",H:{R:manchePluie(0,-.25),L:manchePluie(1,-.25)}}]]},
  };};

/** Tenues dont la queue, le sabre ou les basques traverseraient le carton du Bolide : elles posent debout à côté (variante « queue », branchée par emotes.js). */
export const QUEUES=["diable","s1_sorbet","s1_neko","s1_guimaudrak","s1_nougat","s1_gaspard"];

/** Variantes pour les tenues à jupe : K = les mêmes, plus { ASSISE, PIEDS, COTE, EQUILIBRE, BALLON, visage }.
 *  Rend { longue: { s1_x: ["attitude de remplacement", { touches }] }, courte: { … }, queue: { … } }. */
export const variantes=K=>{
  // Critique en jupe : debout, elle note sur le guéridon posé devant la chaise.
  const note=(x,z,y=0)=>vise([-.312+x,.818+CARNET+y,.26+z],[.25,-.55,.8],[.1,-.8,-.55],PLUME,"hold"), index={at:"head",p:[.05,-.12,.1],f:[-.25,.85,-.45],n:[-.5,-.1,-.8],curl:"point"};
  // Violoncelle en jupe : debout, l'instrument appuyé contre l'épaule, l'archet levé qui bat la mesure (écrit en miroir : m vaut 1).
  const debout=(x,ft)=>{const c=CELLO.P(-.03,1.0,.02);return ["s1_mesures",{m:1,up:0,dec:[x,-.1],ft,hip:-.4,roll:-.045,dx:.02,H:{L:{p:[x-c[0],c[1],c[2]-.1],f:[.3,.2,.95],n:[.95,0,-.25],curl:"hold"},R:baton(0)},ex:"serein",l:[.55,-.7,.35,.2,.3,.9],r:[-.55,-.75,.3,.1,.6,.75],s:[-.06,.08],h:[.02,.22],
    g:[[8.5,2.2,.9,.6,{h:[.12,-.45],s:[-.08,-.06],roll:0,ex:"calm"}],[8.5,4.3,.04,.24,{H:{R:baton(1)},h:[-.04,.02],roll:0,ex:"serein"}],[8.5,4.82,.04,.24,{H:{R:baton(1)},h:[-.04,-.08],roll:0,ex:"serein"}]]}];};
  const baton=k=>({at:"chest",p:[-.19,-.06-.05*k,.29+.05*k],f:[.3,-.1-.35*k,.95],n:[.875,.39,-.235],curl:"handle"});
  // Tricot en jupe : debout, tournée vers la pelote, elle présente son ouvrage, l'aiguille bien serrée dans le poing.
  // L'autre poing se cale sur la hanche : le corps est décalé et penché, la main « hanche » commune resterait à 4 cm de la taille.
  const HANCHE={p:[-.11,1.175,-.02],f:[.72,-.42,.07],n:[.05,-.4,-.9],curl:"fist"};
  const montre=(x,ft)=>["s1_mailles",{m:1,up:0,yaw:-.3,dec:[x,-.17],ft,hip:0,roll:-.075,dx:.05,H:{R:HANCHE,L:fixe(serre([x-.125,.984,.203],[.42,-.91,0],[.4,.19,-.9]),-.3)},r:K.AK_R,l:[.7,-.6,.3,.5,-.3,.8],s:[-.05,.18],h:[-.02,.42],ex:"proud",
    g:[[7.5,1.7,.3,.5,{h:[-.16,.5],s:[.05,.2],ex:"focus"}],[7.5,2.5,.3,.5,{h:[.02,.42],s:[-.02,.2],ex:"awe"}],[7.5,4.4,.7,.45,{h:[.08,-.2],s:[-.1,.02],ex:"happy"}]]}];
  // Bolide en jupe : debout sur le siège, pieds serrés, l'ourlet et la traîne au-dessus du carton (courte), ou à côté, le volant brandi comme un trophée (longue).
  const HAUT=.23, C0=[.015,1.12+HAUT,.36], C1={at:"chest",p:[-.17,.02,.33],f:[-.05,.75,.6],n:[.98,.05,.1],curl:"bar"};
  const aCote=["s1_bolide",{dec:[1.02,-.22],up:0,ft:[.1,.127,.04,-.1,.127,-.03],roll:0,hip:.2,F:{L:"rest",R:"bar"},H:{R:C1,L:K.hipL},l:K.AK_L,r:[-.5,-.7,.4,.1,.8,.5],s:[-.1,-.08],h:[.08,.1],ex:"proud",beat:null,
    g:[[6.8,1.5,.6,.45,{h:[-.02,.45],s:[-.06,.12],ex:"smirk"}],[6.8,3.4,.9,.45,{H:{R:{...C1,p:[-.19,.17,.36]}},s:[-.18,-.05],h:[.2,-.05],ex:"shout"}]]}];
  // Escabeau en jupe : la même scène, les deux pieds côte à côte sur la marche (« air » presque nul : la pose est au-dessus du sol).
  const ech={kick:0,air:.0001,ft:[.055,.327,.015,-.075,.327,-.01]};
  return {
  queue:{s1_bolide:aCote},
  longue:{
    s1_retourne:["s1_retourne",{up:-.02,ft:[.09,.127,-.02,-.09,.127,-.16],s:[.3,0],hip:.2}],
    s1_echelle:["s1_echelle",{...ech,dx:-.05,ft:[.03,.327,.01,-.09,.327,-.01]}],
    s1_bolide:aCote,
    s1_mailles:["s1_mailles",{prop:["v3_pelote","v3_tricot_robe"],up:-.29,ft:[.075,.127,.46,-.075,.127,.42],hip:.1}],
    s1_sousvoile:["s1_sousvoile",{kick:0,up:.105,ft:[.055,.295,.03,-.055,.29,0],g:[[7,1.8,.75,.5,{h:[-.3,.05],s:[.12,0],up:.075,ft:[.05,.255,.03,-.05,.25,.01],ex:"effort"}],[7,3.55,.55,.4,{h:[.05,.32],s:[-.05,.05],up:.13,ft:[.06,.345,.06,-.06,.34,.03],ex:"unsure"}]]}],
    s1_mesures:debout(.585,[.1,.127,.04,-.1,.127,-.03]),
    s1_critique:["s1_critique",{prop:["v3_defile_robe","v3_stylo"],up:-.37,ft:[.1,.17,.3,-.06,.15,.33],H:{R:plume(0,.03+ROBE,0),L:menton},
      g:[[8.5,1.5,.35,.65,{h:[-.26,-.34]}],[8.5,3.4,.35,.45,{h:[.2,-.24],s:[-.1,.1],ex:"unsure"}],...[[5.1,.06,.012,0,.008],[5.36,.06,-.008,0,.012],[5.62,.5,.02,0,.004]].map(([a,t,x,y,z])=>[8.5,a,t,.2,{H:{R:plume(x,y+ROBE,z),L:joue},h:[-.15,.1],s:[.05,.02],ex:"focus"}])]}],
  },
  courte:{
    s1_retourne:["s1_retourne",{up:-.045,ft:[.09,.127,-.03,-.1,.127,-.32],s:[.36,0]}],
    s1_echelle:["s1_echelle",ech],
    s1_bolide:["s1_bolide",{up:HAUT,air:.0001,yaw:.35,dx:-.06,ft:[.04,.127+HAUT,-.02,-.04,.127+HAUT,-.05],H:{R:volant(.25,C0)},roll:.07,l:[.85,-.05,.35,.1,1,.2],g:[[6.8,1.5,.55,.36,{H:{R:volant(1.15,C0)},roll:-.08,s:[.06,-.22],h:[0,.24],l:[.95,-.15,.35,.35,.9,.25],ex:"focus"}],[6.8,3.3,1,.34,{roll:0,s:[-.12,0],h:[.12,-.05],l:[.8,.2,.25,-.05,1,.1],up:HAUT+.012,ex:"shout"}]]}],
    s1_mailles:montre(.42,K.PIEDS),
    s1_sousvoile:["s1_sousvoile",{kick:0,up:.03,ft:[-.03,.215,.05,.045,.225,-.04],g:[[7,1.8,.75,.5,{h:[-.3,.05],s:[.12,0],up:-.005,ft:[-.02,.175,.05,.04,.185,-.03],ex:"effort"}],[7,3.55,.55,.4,{h:[.05,.32],s:[-.05,.05],up:.06,ft:[-.03,.29,.07,.045,.3,-.03],ex:"unsure"}]]}],
    s1_mesures:debout(.525,K.PIEDS),
    s1_critique:["s1_critique",{prop:["v3_defile","v3_gueridon","v3_stylo"],dec:[-.472,-.06],up:0,ft:K.PIEDS,hip:.3,H:{R:note(.03,.02,.12),L:index},r:[-.4,-.85,.35,.05,-.5,.85],l:[.6,-.75,.3,-.5,.8,.25],s:[.02,-.12],h:[.08,-.2],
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
  const barre=(a,b,r,r2=r,q=8,ouvert=false)=>{const A=V(...a),B=V(...b),D=B.clone().sub(A),g=new T.CylinderGeometry(r2,r,D.length(),q,1,ouvert);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),D.normalize()));return g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2);};
  /** Volume de révolution : profil [[rayon, hauteur], …] de bas en haut. */
  const tour=(prof,n=20)=>new T.LatheGeometry(prof.map(([r,y])=>new T.Vector2(r,y)),n);
  const cylindre=(a,b,h,n=10)=>new T.CylinderGeometry(a,b,h,n);
  const bille=(r,n=10,m=7)=>new T.SphereGeometry(r,n,m), anneau=(r,q,n=20,k=6)=>new T.TorusGeometry(r,q,k,n);
  /** Colle toutes les formes en un seul maillage. Couleur : un nombre, ou une fonction (x, y, z, numéro du point) → nombre ou Color. */
  const colle=L=>{const k=new T.Color(),G=L.map(([g,c])=>{const p=g.attributes.position,a=new Float32Array(p.count*3);if(!g.index)g.setIndex([...Array(p.count).keys()]);
      for(let i=0;i<p.count;i++){const v=typeof c==="function"?c(p.getX(i),p.getY(i),p.getZ(i),i):c;(v.isColor?v:k.set(v)).toArray(a,i*3);}
      g.setAttribute("color",new T.BufferAttribute(a,3));g.deleteAttribute("uv");return g;});return [[mergeGeometries(G),null]];};
  /** Couleur qui glisse de a (en bas, y0) à b (en haut, y1). */
  const fondu=(a,b,y0,y1)=>{const A=new T.Color(a),B=new T.Color(b),C=new T.Color();return (x,y)=>C.copy(A).lerp(B,Math.max(0,Math.min(1,(y-y0)/(y1-y0))));};
  const tourne=(L,x,y,z,ry)=>L.map(([g,c])=>[at(g,x,y,z,0,ry),c]);
  const CREME2=0xfff3e4,FRANGE=0xff5f8f,DORE=0xe9b44c,DORE2=0xb97a26,PAPIER=0xfffaf0,ENCRE=0x4a4460;
  /** Tricot rayé sur ses deux aiguilles, le long des points pts ; pend = les franges tombent au lieu de reposer par terre. */
  const tricot=(pts,N,pend=0)=>{const o=[],RAYE=[0xff5f8f,0xfff3e4,0x35c4b5,0xfff3e4,0xffd84a,0xfff3e4],ax=line(...pts),U=8,p=[],I=[],t=V(),q=V();
      for(let j=0;j<=N;j++){const k=j/N,P=ax.getPointAt(k),D=ax.getTangentAt(k),nx=[0,D.z,-D.y],w=.086+.008*Math.sin(k*7),haut=Math.max(0,1-k*N/4.9);for(let i=0;i<=U;i++){const u=i/U*2-1,r=((j%2)?.006:0)+((i%2)?.005:0)+.016*Math.cos(u*2.6+k*5)*(k<.9?1:.3)*k;p.push(P.x+u*w+.012*Math.sin(k*9)*k,Math.max(.006,P.y+nx[1]*-r+.05*(1-Math.abs(u))*haut),P.z-nx[2]*r+.045*(1-Math.abs(u))*haut);}}
      for(let j=0;j<N;j++)for(let i=0;i<U;i++){const a=j*(U+1)+i,b=a+1,c=a+U+1;I.push(a,c,b,b,c,c+1);}
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(I);g.computeVertexNormals();const A=new T.Color();o.push([g,(x,y,z,i)=>{const j=Math.floor(i/(U+1)),c=A.set(RAYE[Math.floor(j/4)%6]);return c.multiplyScalar(((j+i%(U+1))%2)?.86:1);}]);
      for(let i=0;i<7;i++){const x=(i-3)*.026+.325;if(pend){const p=ax.getPointAt(1),u=(i-3)*.024;o.push([barre([p.x+u,p.y+.004,p.z],[p.x+u*1.1+.006,p.y-.055,p.z+.012],.0055,.0035,5),i%2?0xfff3e4:FRANGE]);continue;}o.push([barre([x+.01,.016,.845],[x*1.02+.01+(i-3)*.003,.008,.9],.0055,.0035,5),i%2?0xfff3e4:FRANGE]);}
      for(const s of [-1,1]){const a=[s*.15,.975,.36],b=[-s*.055,1.07,.47];o.push([barre(a,b,.0065,.0065,8),0xf0c27a],[barre(b,b.map((v,i)=>v+(b[i]-a[i])*.09),.0065,.001,8),0xf0c27a],[at(bille(.017,10,7),s*.165,.968,.35),s>0?0x35c4b5:0xffd84a]);}
      for(let i=0;i<9;i++){const u=(i-4)*.0225;o.push([at(anneau(.0125,.0045,9,5),u*.86,1.045-Math.abs(u)*.46,.447-Math.abs(u)*.5,.5,Math.PI/2),i%2?0xff5f8f:0xfff3e4]);}
      o.push([tube([[-.13,.98,.36],[-.21,.93,.36],[-.27,.75,.3],[-.27,.55,.2],[-.24,.42,.13]],.0042,14,5),0xff5f8f]);return colle(o);};
  /** Chaise de défilé, carnet et coussin : dy = hauteur du carnet. */
  const chaise=dy=>{const or=fondu(DORE2,DORE,0,.35),o=[],pied=(x,z,h,dz=0)=>{o.push([barre([x*1.06,0,z*1.08],[x,h,z+dz],.0105,.0135),or]);for(const y of [.1,.3])o.push([at(anneau(.0165,.006,9,5),x*(1.06-.06*y/h),y,z*1.08+(dz-z*.08)*y/h,Math.PI/2),DORE]);};
      for(const s of [-1,1]){pied(s*.143,.165,.43);pied(s*.135,-.175,.8,-.05);o.push([barre([s*.149,.2,.172],[s*.141,.2,-.183],.008),or]);}
      for(const y of [.16,.25])o.push([barre([-.147,y,.172],[.147,y,.172],.008),or]);o.push([barre([-.141,.2,-.183],[.141,.2,-.183],.008),or]);
      o.push([at(bloc(.335,.034,.325,.013),0,.434,.0375),DORE]);for(const s of [-1,1])o.push([barre([s*.1412,.432,-.206],[s*.143,.432,-.11],.0095),DORE]);
      // On s'assoit de travers : le dossier est sur le côté, et le bord x négatif de la chaise se trouve derrière le corps. Les basques de Gaspard Hélice
      // (deux pales) y pendent : la chaise est étroite et avancée sous les cuisses pour finir devant la première. La seconde passe dans le dossier, ouvert sous
      // la traverse, puis entre les montants et l'assise, qui s'arrête 6 cm avant eux : deux longerons les relient.
      for(const [y,r] of [[.8,.016],[.738,.009]]){const z=-.183-(y-.43)*.115;o.push([tube([[-.141,y-.012,z],[0,y+.006,z-.018],[.141,y-.012,z]],r,8,7),DORE]);}
      for(let i=-3;i<=3;i++)o.push([at(bille(i?.016:.02,9,6),i*.037,.768+.018*(1-(i/3)**2)-.012,-.2215-.018*(1-(i/3)**2)),DORE]);for(const s of [-1,1])o.push([at(bille(.022,9,6),s*.136,.815,-.228),DORE]);
      const c=new T.SphereGeometry(1,20,10),p=c.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=v=>Math.sign(v)*Math.pow(Math.abs(v),.5);p.setXYZ(i,q(x)*.153,y*.034,q(z)*.15);}c.computeVertexNormals();o.push([at(c,0,.47,.0375),fondu(0xd9527f,0xff7fae,.445,.48)]);
      o.push([at(bille(.012,8,5),0,.503,.0375),DORE]);
      const L=tourne(o,.024,0,.008,-1.28);
      const n=[[at(bloc(.185,.03,.225,.006),-.012,-.022,.004,0,.16),0x5a2447],[at(bloc(.176,.022,.226,.003),-.007,-.022,.005,0,.16),PAPIER],[at(bloc(.186,.0035,.05,.001),-.012,-.0068,.06,0,.16),DORE]];n.push([at(bloc(.135,.009,.19,.004),0,0,0),0xe2457f],[at(bloc(.126,.008,.18,.003),0,.008,0),PAPIER]);for(let i=0;i<5;i++)n.push([at(new T.PlaneGeometry([.09,.075,.095,.06,.085][i],.004),[-.008,-.015,-.005,-.022,-.01][i],.0125,-.06+i*.024,-Math.PI/2),ENCRE]);
      for(let i=0;i<6;i++)n.push([at(anneau(.008,.0018,8,4),-.05+i*.02,.006,-.096,0,Math.PI/2),DORE]);
      for(const [g,c] of n)L.push([at(g,.16,.8+dy,.34,-.05,-.35,-.04),c]);
      {const g=new T.SphereGeometry(1,18,10),p=g.attributes.position,q=v=>Math.sign(v)*Math.pow(Math.abs(v),.55);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=y<0?1+y*.5:1;p.setXYZ(i,q(x)*.112*k,y*(y<0?.062:.026),q(z)*.124*k);}g.computeVertexNormals();
        const l=[];for(let i=0;i<24;i++){const a=i/24*TAU;l.push([q(Math.cos(a))*.113,0,q(Math.sin(a))*.125]);}
        L.push([at(g,.155,.75+dy,.343,-.05,-.19,-.04),fondu(0x2fa99b,0x74e2d2,.69+dy,.765+dy)],[at(tube(l,.0042,40,5,true),.155,.75+dy,.343,-.05,-.19,-.04),CREME2]);for(const x of [-1,1])for(const z of [-1,1])L.push([at(bille(.0085,7,5),.155+x*.104*Math.cos(.19)-z*.116*Math.sin(.19),.75+dy+x*-.004,.343+x*.104*Math.sin(.19)+z*.116*Math.cos(.19)),0xffd84a]);}
      return colle(L);};
  return {
  // Chaise dorée de défilé, posée de côté : le dossier sert d'accoudoir. Le carnet attend sur le genou, calé par un coussin mou.
  // En robe longue, il descend avec les cuisses ; debout, il est sur le guéridon, le coussin caché sous la nappe.
  v3_defile:{make:()=>chaise(CARNET),rough:.42},
  v3_defile_robe:{make:()=>chaise(ROBE),rough:.42},
  // Violoncelle au vernis ambre et tabouret de piano. La caisse est une peau tendue sur un contour, plus sombre vers les bords.
  v3_violoncelle:{make:()=>{const o=[],P0=.28,H=[[.03,.002],[.1,.012],[.148,.045],[.166,.105],[.155,.165],[.122,.2],[.128,.212],[.098,.235],[.086,.28],[.093,.325],[.118,.352],[.11,.364],[.128,.41],[.13,.455],[.113,.51],[.07,.548],[.026,.56]],lisse=(a,b,k)=>new T.SplineCurve(H.slice(a,b).map(p=>new T.Vector2(...p))).getPoints(k).map(p=>[p.x*.93,p.y]),D=[...lisse(0,6,9),...lisse(6,11,6),...lisse(11,17,9)],C=[...D,...D.map(([x,y])=>[-x,y]).reverse()],n=C.length,cy=.27,AMBRE=0xf0a23c,ACAJOU=0x8a3f1c,ROUX=0xc56a24;
      const table=(z,s)=>{const R=s>0?[[1,0],[.955,.006],[.72,.016],[.38,.024]]:[[1,0],[.6,.018]],m=R.length,p=[],col=[],I=[],A=[ACAJOU,ROUX,AMBRE,0xf8b85a];for(const [k,dz] of R)for(const [x,y] of C){p.push(x*k,P0+cy+(y-cy)*k,z+s*dz);}p.push(0,P0+cy,z+s*.027);
        for(let r=0;r<m-1;r++)for(let i=0;i<n;i++){const a=r*n+i,b=r*n+(i+1)%n,q=[a,b,b+n,a,b+n,a+n];s>0?I.push(...q):I.push(...q.reverse());}for(let i=0;i<n;i++){const q=[(m-1)*n+i,(m-1)*n+(i+1)%n,m*n];s>0?I.push(...q):I.push(...q.reverse());}
        const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(I);g.computeVertexNormals();o.push([g,(x,y,zz,i)=>A[Math.min(3,Math.floor(i/n))]]);};
      table(.042,1);table(-.042,-1);
      {const p=[],I=[];for(const z of [.042,-.042])for(const [x,y] of C)p.push(x*.985,P0+cy+(y-cy)*.985,z);for(let i=0;i<n;i++){const a=i,b=(i+1)%n;I.push(a,a+n,b,b,a+n,b+n);}const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(I);g.computeVertexNormals();o.push([g,ROUX]);}
      const zt=.066, noir=0x2a1d1c;
      for(const s of [-1,1]){o.push([tube([[s*.05,.462,zt-.007],[s*.062,.475,zt-.009],[s*.06,.5,zt-.006],[s*.05,.525,zt-.002],[s*.04,.55,zt+.001],[s*.036,.575,zt],[s*.047,.587,zt-.003]],.0042,11,4),noir],[at(bille(.0075,7,5),s*.052,.466,zt-.006),noir],[at(bille(.007,7,5),s*.045,.584,zt-.002),noir]);}
      o.push([at(bloc(.075,.03,.008,.003),0,.525,zt+.018),0xf6d9a2],[at(tour([[.0,0],[.02,.003],[.024,.03],[.014,.13],[0,.135]],10),0,.35,zt+.016),noir]);
      o.push([at(new T.CylinderGeometry(.013,.02,.5,8,1),0,.92,.075,.02),noir],[at(new T.CylinderGeometry(.013,.017,.34,9,1),0,.985,.052),AMBRE],[at(bloc(.044,.06,.05,.012),0,.835,.046),ROUX],[at(bloc(.03,.004,.012,.001),0,1.168,.082),PAPIER]);
      o.push([at(bloc(.034,.12,.036,.01),0,1.215,.052),AMBRE]);{const sp=[];for(let i=0;i<=13;i++){const a=i*.62,r=.036-i*.0021;sp.push([0,1.296+Math.sin(a-1.7)*r,.045-Math.cos(a-1.7)*r]);}o.push([tube(sp,.0125,22,6),AMBRE],[at(bille(.012,8,6).scale(1.6,1,1),0,1.296,.045),ROUX]);}
      for(const [s,y] of [[1,1.19],[-1,1.205],[1,1.225],[-1,1.24]])o.push([barre([0,y,.05],[s*.05,y,.05],.005,.004,6),noir],[at(bille(.013,8,5).scale(.7,1.15,.55),s*.058,y,.05),noir]);
      for(let i=0;i<4;i++){const x=(i-1.5);o.push([barre([x*.008,.47,zt+.026],[x*.013,.54,zt+.036],.0011,.0011,3),0xf4ead8],[barre([x*.013,.54,zt+.036],[x*.007,1.168,.088],.0011,.0011,3),0xf4ead8]);}
      o.push([barre([0,-.046,0],[0,.29,0],.005,.006,8),DORE],[at(tour([[0,0],[.012,.004],[.014,.02],[.008,.03]],9),0,.268,0),noir],[bille(.009,8,5).translate(0,-.046,0),noir]);
      const M=new T.Matrix4().makeBasis(V(...CELLO.X),V(...CELLO.Y),V(...CELLO.Z)).setPosition(...CELLO.o);for(const [g] of o)g.applyMatrix4(M);
      const laque=fondu(0x3a1d22,0x6b3034,0,.4);o.push([at(tour([[0,.402],[.17,.402],[.182,.41],[.182,.43],[.17,.44],[0,.44]],26),0,0,-.02),laque],[at(tour([[.166,.438],[.186,.452],[.186,.476],[.165,.49],[.09,.495],[0,.488]],22),0,0,-.02),fondu(0xd9527f,0xff7fae,.44,.49)],[at(anneau(.183,.004,26,5),0,.44,-.02,Math.PI/2),DORE],[at(tour([[.03,.402],[.022,.36],[.02,.3],[.034,.24],[.034,.2],[.02,.17]],12),0,0,-.02),laque],[at(anneau(.034,.006,14,5),0,.22,-.02,Math.PI/2),DORE]);
      for(let i=0;i<3;i++){const a=i/3*TAU+Math.PI/2+Math.PI,c=Math.cos(a),d=Math.sin(a);o.push([tube([[c*.015,.2,d*.015-.02],[c*.08,.16,d*.08-.02],[c*.13,.05,d*.13-.02],[c*.18,.018,d*.18-.02]],.013,9,7),laque],[at(bille(.017,8,6),c*.182,.017,d*.182-.02),DORE]);}
      return colle(o);},rough:.34},
  v3_archet:{hand:1,make:()=>{const y=MECHE[1],z=MECHE[2],s=z-.03,b=[];for(let i=0;i<=8;i++){const k=i/8;b.push([.045-k*.66,y,s+.012*Math.sin(k*Math.PI)]);}return colle([[tube(b,.0052,14,6),0x8a3f1c],[barre([.012,y,z],[-.6,y,z],.0024,.0024,4),0xfffaf0],[at(bloc(.05,.013,.022,.003),.012,y,z-.012),0x2a1d1c],[at(bille(.006,8,5),.012,y+.007,z-.012),0xfff3e4],[at(bloc(.018,.01,.028,.003),-.606,y,z-.012,0,.25),0x8a3f1c],[barre([.045,y,s],[.062,y,s],.006,.0055,8),DORE],[barre([-.03,y,s+.001],[-.075,y,s+.003],.0063,.0063,8),DORE]]);},rough:.4},
  // Petite voile de parachute : huit fuseaux gonflés, douze suspentes, quatre sangles. Les sangles de devant passent dans les mains.
  v3_voile:{make:()=>{const o=[],SABLE=0xd8c39a,ORANGE=0xff6a3d,IVOIRE=0xfff3e0,n=8,R=.56,Y=2.075,HA=.21,bord=(a,k)=>{const lob=Math.abs(Math.cos(a*n/2)),r=Math.sin(k*1.5)/Math.sin(1.5);return [Math.cos(a)*R*r*(1-.05*lob*k),Y+HA*(Math.cos(k*1.5)-Math.cos(1.5))/(1-Math.cos(1.5))+.035*lob*k*k*k+.014*(1-lob)*Math.sin(k*3),Math.sin(a)*R*r*(1-.05*lob*k)];};
      for(let i=0;i<n;i++){const p=[],I=[],u=6,v=8;for(let j=0;j<=v;j++)for(let q=0;q<=u;q++)p.push(...bord((i+q/u-.5)/n*TAU,.1+.9*j/v));for(let j=0;j<v;j++)for(let q=0;q<u;q++){const a=j*(u+1)+q,b=a+1,c=a+u+1;I.push(a,b,c,b,c+1,c);}const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(I);g.computeVertexNormals();const A=new T.Color(i%2?IVOIRE:ORANGE),B=new T.Color(i%2?0xffd9b8:0xe2452a),C=new T.Color();o.push([g,(x,y,z,m)=>C.copy(A).lerp(B,Math.pow(Math.floor(m/(u+1))/v,2.2)*.75)]);}
      {const b=[];for(let i=0;i<n*4;i++)b.push(bord(i/(n*4)*TAU,1));o.push([tube(b,.009,56,5,true),0xff7fae]);const c=[];for(let i=0;i<12;i++)c.push(bord(i/12*TAU,.1));o.push([tube(c,.011,18,5,true),DORE]);}
      const plat=(a,b,l=.028)=>{const A=V(...a),B=V(...b),D=B.clone().sub(A),g=bloc(l,D.length(),.006,.002);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),D.normalize()));return g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2);};
      for(const s of [-1,1])for(const f of [1,-1]){const m=f>0?[s*.335,1.79,.12]:[s*.315,1.79,-.13],bas=f>0?[s*.292,1.47,.125]:[s*.1,1.3,-.01];
        o.push([plat(bas,m),SABLE],[at(anneau(.02,.006,12,5),...m,0,s*.5),DORE],[at(bloc(.034,.02,.012,.003),bas[0]+(m[0]-bas[0])*.82,bas[1]+(m[1]-bas[1])*.82,bas[2]+(m[2]-bas[2])*.82),0xc49a5a]);if(f>0){o.push([plat(bas,[s*.085,1.11,.01]),SABLE]);for(const y of [1.415,1.53])o.push([at(anneau(.017,.007,12,6),s*(.292+(y-1.47)*.13),y,.125,Math.PI/2),ORANGE]);}
        for(const d of [-1,0,1]){const a=Math.atan2(f*(.55+(d>0?.35:d<0?-.45:0)),s*(.55+(d<0?.35:d>0?-.45:0))),e=bord(Math.round(a/TAU*n*2)/(n*2)*TAU,1);o.push([barre(m,e,.0022,.0022,4),0xfff3e4]);}}
      return colle(o);},side:T.DoubleSide,rough:.62},
  // Pelote géante, tricot rayé qui descend des genoux jusqu'au sol, deux aiguilles. Les brins sont de vrais tours de laine en relief.
  v3_pelote:{make:()=>{const o=[],R=.31,cy=.302,FR=0xff5f8f,F2=0xe2457a,F3=0xff86aa,C=[0,cy,-.03],b=new T.SphereGeometry(R*.985,20,12);o.push([b.translate(...C),fondu(0xb52f60,F2,0,.45)]);
      // Trois ceintures de neuf brins, presque perpendiculaires et posées l'une sur l'autre : la laine couvre toute la pelote.
      const brin=(n,dec,c,h)=>{const r=Math.sqrt(R*R-dec*dec)+h,g=new T.TorusGeometry(r,.0195,3,22);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),n));g.translate(C[0]+n.x*dec,C[1]+n.y*dec,C[2]+n.z*dec);o.push([g,c]);};
      const e=new T.Euler(.5,.35,.62);[[1,0,0],[0,1,0],[0,0,1]].forEach((d,k)=>{const n=V(...d).applyEuler(e).normalize();for(let i=0;i<9;i++)brin(n,-.154+i*.0385,(i+k)%3===1?F3:(i+k)%4===3?0xf04a7e:FR,.005-k*.005);});
      return colle(o);},rough:.9},
  v3_tricot:{make:()=>tricot([[0,.985,.4],[.012,.93,.425],[.05,.87,.475],[.125,.8,.545],[.21,.7,.605],[.265,.53,.625],[.28,.32,.61],[.285,.13,.61],[.29,.035,.645],[.305,.016,.73],[.33,.016,.85]],44),side:T.DoubleSide,rough:.92},
  // Robe longue : l'ouvrage vient de commencer, il s'arrête au-dessus des genoux.
  v3_tricot_robe:{make:()=>tricot([[0,.985,.4],[.012,.94,.415],[.04,.885,.44],[.07,.83,.465],[.09,.785,.485]],16,1),side:T.DoubleSide,rough:.92},
  // Bolide en carton : flancs découpés, capot en trois pans, assiettes en guise de roues, feutre rouge et ruban adhésif.
  v3_bolide:{make:()=>{const o=[],KR=0xc79a63,K2=0xa87843,CL=0xe2bd86,ROUGE=0xe23b4e,X=.36,E=.012,forme=(pts)=>{const s=new T.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;};
      const prof=[[-.44,.004],[-.45,.40],[-.36,.47],[-.2,.44],[.08,.43],[.19,.57],[.4,.555],[.82,.36],[.86,.27],[.85,.004]],carton=fondu(K2,KR,0,.4);
      for(const s of [-1,1]){const g=new T.ExtrudeGeometry(forme(prof),{depth:E,bevelEnabled:false});g.applyMatrix4(new T.Matrix4().makeBasis(V(0,0,1),V(0,1,0),V(-1,0,0)));o.push([g.translate(s*X+E/2,0,0),(x,y,z,i)=>carton(x,y)]);
        for(let i=1;i<9;i++){const a=prof[i],b=prof[i+1];o.push([barre([s*X,a[1],a[0]],[s*X,b[1],b[0]],.0075,.0075,5,true),CL]);}}
      const pan=(a,b,l=X*2,e=E,c=KR)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),g=bloc(l,e,d,.003);return [at(g,0,(a[1]+b[1])/2,(a[0]+b[0])/2,-Math.atan2(b[1]-a[1],b[0]-a[0])),c];};
      o.push(pan(prof[5],prof[6]),pan(prof[6],prof[7]),pan(prof[7],prof[8]),pan(prof[8],prof[9],X*2,E,fondu(K2,KR,0,.3)),pan(prof[0],prof[1],X*2,E,fondu(K2,KR,0,.4)),pan(prof[1],prof[2]));
      o.push([at(bloc(.46,.22,.3,.012),0,.11,-.05),(x,y)=>carton(x,y)],[at(bloc(.42,.014,.26,.005),0,.225,-.05),0xff9dbb]);
      o.push([barre([-X,.571,.19],[X,.571,.19],.0085,.0085,6),CL]);
      const disque=(r,n=26)=>new T.CircleGeometry(r,n),un=forme([[-.045,.03],[-.012,.075],[.02,.078],[.018,-.052],[.045,-.05],[.046,-.076],[-.044,-.078],[-.043,-.052],[-.014,-.05],[-.012,.035],[-.03,.012]]);
      const colleSur=(M,dz)=>(g,c)=>o.push([g.translate(0,0,dz).applyMatrix4(M),c]);
      for(const s of [-1,1]){const M=new T.Matrix4().makeBasis(V(0,0,-s),V(0,1,0),V(s,0,0)).setPosition(s*(X+E/2),.27,.145),p=(g,c,d)=>colleSur(M,d)(g,c);p(disque(.118,22),PAPIER,.002);p(new T.RingGeometry(.1,.109,22),ROUGE,.003);p(new T.ShapeGeometry(un),ROUGE,.0035);
        for(let i=0;i<3;i++){const g=new T.ShapeGeometry(forme([[0,0],[.17-i*.03,.006],[.171-i*.03,.014],[.002,.01]]));o.push([g.applyMatrix4(new T.Matrix4().makeBasis(V(0,0,-1),V(0,1,0),V(s,0,0))).translate(s*(X+E/2+.002),.335-i*.028,-.235),ROUGE]);if(s<0)g.index.array.reverse();}}
      {const a=prof[6],b=prof[7],t=-Math.atan2(b[1]-a[1],b[0]-a[0]),M=new T.Matrix4().compose(V(0,.4765,.59),new T.Quaternion().setFromEuler(new T.Euler(t-Math.PI/2,0,0)),V(1,1,1)),p=(g,c,d)=>colleSur(M,d)(g,c);p(disque(.125,24),PAPIER,.0);p(new T.RingGeometry(.106,.115,24),ROUGE,.001);p(new T.ShapeGeometry(un).scale(1.08,1.08,1),ROUGE,.0015);}
      for(const s of [-1,1])for(const z of [.6,-.27]){const M=new T.Matrix4().makeBasis(V(0,0,-s),V(s,0,0),V(0,-1,0)).setPosition(s*(X+.008),.168,z);o.push([tour([[.12,0],[.16,.012],[.166,.031],[.158,.035],[.126,.02],[.116,.009],[0,.012]],20).applyMatrix4(M),PAPIER]);
        for(const [a,b,c,h] of [[.128,.15,0xff7fae,.0305],[.052,.066,0x35c4b5,.0135],[0,.036,0xffd84a,.0145]]){const g=a?new T.RingGeometry(a,b,22):disque(b,14);if(a>.1){const q=g.attributes.position;for(let i=0;i<q.count;i++)q.setZ(i,Math.hypot(q.getX(i),q.getY(i))>.14?.0325:.0225);}else g.translate(0,0,h);o.push([g.rotateX(-Math.PI/2).applyMatrix4(M),c]);}o.push([at(bille(.017,7,5),s*(X+.025),.168,z),ROUGE]);}
      const ruban=(w,h,d,x,y,z,rx,ry,rz,c)=>o.push([at(bloc(w,h,d,.001),x,y,z,rx,ry,rz),c]);
      for(const s of [-1,1]){ruban(.05,.004,.11,s*.24,.577,.19,0,s*.12,0,0xffb3cf);ruban(.004,.09,.045,s*(X+.008),.4,-.41,.1,0,0,0x7fdcc4);ruban(.09,.004,.05,s*.28,.566,.36,0,s*.2,0,0x7fdcc4);ruban(.004,.05,.12,s*(X+.008),.47,.32,.16,0,0,0xffb3cf);
        o.push([at(tour([[0,0],[.05,0],[.056,.03],[.05,.034],[.044,.012],[0,.012]],15),s*.17,.2,.858,Math.PI/2),(x,y,z)=>Math.hypot(x-s*.17,y-.2)<.045?0xffe27a:0xffc23d]);
        o.push([at(new T.CylinderGeometry(.034,.034,.13,14,1,true),s*.13,.13,-.49,Math.PI/2),0xd9b384],[at(anneau(.034,.004,14,4),s*.13,.13,-.555),CL],[at(new T.CircleGeometry(.033,14),s*.13,.13,-.553,0,Math.PI),0x5a3a28]);}
      {const r=[];for(let i=0;i<=8;i++){const a=-(.2+.6*i/8)*Math.PI;r.push([Math.cos(a)*.085,.16+Math.sin(a)*.055,.865]);}o.push([tube(r,.0065,12,5),ROUGE]);}
      o.push([at(bloc(.76,.012,.13,.004),0,.63,-.42,-.12),KR],[at(bloc(.012,.17,.05,.003),-.2,.545,-.425),K2],[at(bloc(.012,.17,.05,.003),.2,.545,-.425),K2],[at(bloc(.762,.003,.03,.001),0,.644,-.47,-.12),ROUGE]);for(const s of [-1,1])o.push([at(bloc(.012,.09,.14,.003),s*.38,.64,-.42,-.12),CL]);
      return colle(o);},rough:.88},
  v3_volant:{hand:1,make:()=>{const R=VOLANT,c=[0,.012,R+.03],o=[[anneau(R,.0135,30,7),0xd8a868],[new T.CylinderGeometry(R*.99,R*.99,.006,28,1).rotateX(Math.PI/2),0xc79a63]];for(let i=0;i<3;i++){const a=i/3*TAU+Math.PI/2;o.push([at(bloc(.02,R*.9,.004,.001),Math.cos(a)*R*.5,Math.sin(a)*R*.5,-.004,0,0,a-Math.PI/2),0xe23b4e],[at(bloc(.02,R*.9,.004,.001),Math.cos(a)*R*.5,Math.sin(a)*R*.5,.004,0,0,a-Math.PI/2),0xe23b4e]);}
      for(const s of [-1,1])o.push([at(new T.CylinderGeometry(.027,.03,.012,16),0,0,s*.007,s*Math.PI/2),0xffd84a]);for(let i=0;i<4;i++)o.push([at(anneau(.0155,.0045,10,4),Math.cos(i*1.57+.5)*R,Math.sin(i*1.57+.5)*R,0,0,Math.PI/2,0),0x7fdcc4]);
      return colle(o.map(([g,k])=>[g.rotateX(Math.PI/2).translate(...c),k]));},rough:.85},
  // Marchepied de lampiste avec sa rampe, et trois étoiles au bout de leur fil : la dernière est celle qu'il visse.
  v3_escabeau:{make:()=>{const o=[],B0=0xc98a52,B1=0xe0aa6c,B2=0x9a5f35,bois=fondu(B2,B1,0,.23),TURQ=0x35c4b5;
      const marche=(w,d,x,y,z)=>{o.push([at(bloc(w,.034,d,.008),x,y-.017,z),bois]);for(const s of [-1,0,1])o.push([at(bloc(w-.03,.0025,.006,.001),x,y+.0005,z+s*d*.27),B2]);o.push([at(bloc(w+.006,.012,.012,.004),x,y-.004,z+d/2),TURQ]);};
      marche(.73,.3,.085,.2,-.01);marche(.62,.19,.07,.102,.225);
      for(const s of [-1,1]){const x=.07+s*.285;for(const [a,b] of [[[x,.0,-.19],[x,.185,-.1]],[[x,.0,.33],[x,.185,.07]]])o.push([at(barre(a,b,.021,.019,8),0,0,0),bois]);o.push([barre([x,.075,-.15],[x,.075,.22],.012,.012,7),B2]);for(const z of [-.19,.33])o.push([at(cylindre(.026,.024,.02),x,.01,z),TURQ]);}
      o.push([barre([-.215,.075,-.155],[.355,.075,-.155],.012,.012,7),B2]);
      o.push([barre([.425,.17,.05],[.415,1.22,.08],.019,.0165,10),fondu(B2,B1,.2,1.1)],[barre([.425,.17,-.11],[.42,.76,.045],.012,.011,8),B2],[at(tour([[.0,0],[.026,.002],[.028,.012],[.02,.024],[.036,.038],[.044,.058],[.043,.076],[.03,.094],[.012,.101],[0,.102]],16),.415,1.195,.081),0xffe08a]);for(const y of [.4,1.06])o.push([at(anneau(.0195,.006,12,5),.425,y,.056+(y-.4)*.022,Math.PI/2),TURQ]);
      const astre=(x,y,z,R,a,b)=>{const p=[],q=[];for(let i=0;i<10;i++){const t=i/10*TAU+Math.PI/2,r=i%2?R*.5:R;q.push([Math.cos(t)*r,Math.sin(t)*r]);}for(const s of [1,-1])for(let i=0;i<10;i++){const u=q[i],w=q[(i+1)%10],c=[0,0,s*R*.42];s>0?p.push(...c,...u,0,...w,0):p.push(...c,...w,0,...u,0);}
        const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.computeVertexNormals();o.push([at(g,x,y,z,0,.18),(X,Y,Z,i)=>i%3===0?a:b],[at(tour([[.02,0],[.022,.014],[.016,.028],[.013,.05],[0,.056]],10),x,y+R*.86,z),DORE],[barre([x,y+R+.03,z],[x,3.5,z],.0028,.0028,4,true),0x6b4a63],[at(anneau(.009,.0025,8,4),x,y+R+.045,z),DORE]);};
      astre(-.445,2.152,.215,.098,0xfff4c4,0xffc94a);astre(-.74,2.215,.17,.082,0xfff7da,0xffd976);astre(-1.0,2.25,.12,.074,0xfff7da,0xffd976);
      return colle(o);},rough:.5},
  // Grosse montre : boîtier doré, cadran rose, bracelet crème surpiqué. Elle entoure la base de la main, au-dessus des manchettes.
  v3_montre:{hand:1,make:()=>{const y=-.058,z0=-.016,o=[],br=new T.CylinderGeometry(1,1,.03,22,1,true),B2=br.clone();br.scale(.041,1,.036);B2.scale(.0375,1,.0325);B2.index.array.reverse();{const n=B2.attributes.normal;for(let i=0;i<n.array.length;i++)n.array[i]*=-1;}o.push([br,CREME2],[B2,0xe9d5bd]);
      for(const s of [-1,1]){const t=[];for(let i=0;i<20;i++){const a=i/20*TAU;t.push([Math.cos(a)*.0393,s*.015,Math.sin(a)*.0343]);}o.push([tube(t,.0022,20,4,true),CREME2]);for(let i=2;i<9;i++){const a=i/22*TAU*1.0+.35;o.push([at(bloc(.005,.0014,.0014,.0004),Math.cos(a)*.0415,s*.0105,Math.sin(a)*.0365,0,Math.PI/2-a),0xff7fae]);}}
      o.push([at(bloc(.022,.036,.007,.002),0,0,.037),DORE],[at(bloc(.012,.024,.009,.002),0,0,.0375),CREME2]);
      const c=[],p=(g,k)=>c.push([g,k]);p(tour([[0,0],[.034,0],[.039,.004],[.04,.012],[.036,.0175],[.0325,.0165],[.0318,.013]],26),DORE);p(new T.CircleGeometry(.0325,26).rotateX(-Math.PI/2).translate(0,.0135,0),0xff7fae);p(new T.RingGeometry(.0185,.0195,22).rotateX(-Math.PI/2).translate(0,.0138,0),0xffd3e2);
      for(let i=0;i<12;i++){const a=i/12*TAU,L=i%3?.0045:.0075;p(at(new T.PlaneGeometry(i%3?.0018:.0032,L),Math.sin(a)*(.0296-L/2),.0141,-Math.cos(a)*(.0296-L/2),-Math.PI/2,0,-a),i%3?0xfff3e4:0xfffaf0);}
      const aig=(a,l,w,h,k)=>p(at(bloc(w,.0012,l,.0004),Math.sin(a)*(l/2-.003),h,-Math.cos(a)*(l/2-.003),0,-a),k);aig(-1.05,.0165,.0034,.0152,0x4a2036);aig(.95,.0245,.0025,.0164,0x4a2036);aig(2.75,.026,.0011,.0174,DORE);p(bille(.0028,7,5).translate(0,.0172,0),DORE);
      p(at(cylindre(.0052,.0052,.008,10),.044,.0085,0,0,0,Math.PI/2),DORE);p(at(cylindre(.0036,.0036,.0066,8),.038,.0085,-.017,0,.42,Math.PI/2),DORE);p(at(cylindre(.0036,.0036,.0066,8),.038,.0085,.017,0,-.42,Math.PI/2),DORE);
      for(const [g] of c)g.rotateX(-Math.PI/2).translate(0,0,-.034);return colle([...o,...c].map(([g,k])=>[g.translate(0,y,z0),k]));},rough:.38,metal:.05},
  // Parapluie retourné : la toile fait corolle vers l'avant, une baleine a lâché.
  v3_retourne:{hand:1,make:()=>{const o=[],n=8,R=.43,H0=.54,cr=k=>[Math.sin(k*1.25)/Math.sin(1.25)*R,H0+.285*Math.pow(k,1.75)],pt=(a,k)=>{const i=Math.round((a/TAU*n)%n),d=Math.abs(Math.cos(a*n/2)),creux=1-d,[r,y]=cr(k),casse=Math.max(0,1-Math.abs(((a/TAU*n-2+n*1.5)%n)-n/2)*1.05)*Math.max(0,k-.55)*2.2;return [Math.cos(a)*r*(1-.1*creux*k+.06*casse),y-.055*creux*k*k-casse*.2,Math.sin(a)*r*(1-.1*creux*k+.06*casse)];};
      for(let i=0;i<n;i++){const p=[],I=[],u=6,v=7;for(let j=0;j<=v;j++)for(let q=0;q<=u;q++)p.push(...pt((i+q/u)/n*TAU,.05+.95*j/v));for(let j=0;j<v;j++)for(let q=0;q<u;q++){const a=j*(u+1)+q,b=a+1,c=a+u+1;I.push(a,c,b,b,c,c+1);}const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(I);g.computeVertexNormals();const A=new T.Color(i%2?0xffa3bd:0xff7fae),B=new T.Color(i%2?0xff86a8:0xe25a8e),C=new T.Color();o.push([g,(x,y,z,m)=>C.copy(A).lerp(B,1-Math.floor(m/(u+1))/v)]);}
      for(let i=0;i<n;i++){const a=i/n*TAU,q=[];for(let j=0;j<=6;j++){const e=pt(a,.05+.98*j/6);q.push([e[0]*1.012,e[1]-.004,e[2]*1.012]);}o.push([tube(q,.0046,8,5),DORE],[at(bille(.0095,7,5),...q[6]),0xffe08a]);const m=pt(a,.5);o.push([barre([Math.cos(a)*.014,.38,Math.sin(a)*.014],[m[0],m[1]-.006,m[2]],.0032,.0032,5,true),DORE2]);}
      {const b=[];for(let i=0;i<48;i++)b.push(pt(i/48*TAU,1));o.push([tube(b,.0045,48,4,true),0xfff3e4]);}
      o.push([barre([0,-.24,0],[0,.56,0],.0105,.0085,10),0xf6e3c4],[at(cylindre(.017,.017,.035,12),0,.38,0),DORE],[at(tour([[.018,0],[.02,.012],[.01,.03],[.005,.07],[0,.075]],10),0,.54,0),DORE]);
      {const c=[[0,-.22,0],[0,-.27,0],[.012,-.315,0],[.045,-.335,0],[.078,-.315,0],[.086,-.28,0]];o.push([tube(c,.0135,14,8),0xe2457a],[at(bille(.0145,9,6),.086,-.276,0),DORE],[at(anneau(.0125,.004,12,5),0,-.215,0,Math.PI/2),DORE]);}
      return colle(o.map(([g,k])=>[g.rotateZ(Math.PI/2).translate(0,-.012,.004),k]));},side:T.DoubleSide,rough:.55},
  // Le guéridon des tenues à jupe : même place que le genou, sous le carnet.
  v3_gueridon:{make:()=>{const or=fondu(DORE2,DORE,0,.4),n=32,rang=[[0,.781],[.1,.781],[.152,.779],[.165,.77],[.174,.735],[.19,.685],[.192,.672]],p=[],I=[],R=new T.Color(0xffb3cf),C=new T.Color(CREME2),o=[];
      // Nappe à festons : plate dessus, elle ondule en tombant.
      rang.forEach(([r,y],j)=>{const k=Math.max(0,j-3)/3;for(let i=0;i<=n;i++){const a=i/n*TAU,f=Math.cos(a*8);p.push(Math.cos(a)*r*(1+.045*f*k),y-(j===6?.012*f:0),Math.sin(a)*r*(1+.045*f*k));}});
      for(let j=0;j<rang.length-1;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;I.push(a,a+1,b,a+1,b+1,b);}
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(I);g.computeVertexNormals();o.push([g,(x,y,z,i)=>Math.floor(i/(n+1))>4?C:R],[tour([[.03,.75],[.013,.7],[.011,.5],[.022,.46],[.011,.42],[.013,.2],[.028,.15],[.012,.11]],12),or]);
      for(let i=0;i<3;i++){const a=i/3*TAU+.5,c=Math.cos(a),d=Math.sin(a);o.push([tube([[c*.012,.16,d*.012],[c*.08,.13,d*.08],[c*.13,.03,d*.13],[c*.165,.012,d*.165]],.009,8,7),or]);}return colle(o.map(([g,c])=>[g.translate(.16,0,.34),c]));},rough:.42},
  v3_stylo:{hand:1,make:()=>{const a=[-.034,-.03,-.034],b=PLUME,p=k=>a.map((x,i)=>x+(b[i]-x)*k);return colle([[barre(p(.06),p(.9),.0056,.0056,10),0xfff3e4],[barre(p(.56),p(.88),.0064,.006,10),DORE],[barre(p(.88),p(1),.0056,.0007,10),DORE2],[barre(p(.3),p(.33),.0064,.0064,10),DORE],[bille(.0078,9,7).translate(...p(.03)),0xff7fae]]);},rough:.35},
};};
