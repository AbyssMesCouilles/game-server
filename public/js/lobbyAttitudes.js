// Attitudes du salon : chaque tenue a la sienne. Une attitude est une image clé, plus des petits gestes de temps en temps.
//
//   l / r : bras gauche / droit, direction du bras puis de l'avant-bras        H : mains posées (at, p, f, n, curl)
//   s : buste [penché, tourné]    h : tête [levée, tournée]    ft : pieds [gauche x y z, droit x y z]
//   up : bassin plus haut ou plus bas    yaw : corps entier    hip : bassin    roll : corps penché sur le côté    dx : de côté
//   ex : visage    F : doigts des mains libres    prop : objet    beat : [force, vitesse]    lk : regards    sw : balancement
//   dec : objet posé à côté [x, z]
//   g : gestes [période, début, tenue, élan, image clé partielle]    de : attitude dont on part    m : en miroir
//
// Tout est préparé une fois par tenue ; ensuite, aucun objet n'est créé d'une image à l'autre.
import {estLongue} from "./bonus/styles.js";
import {attitudes as v3Attitudes,variantes as v3Variantes} from "./vague3/poses.js";
const hipL={p:[.205,1.12,.075],f:[-.3,-.72,.5],n:[-1,.02,-.1],curl:"loose"},hipR={p:[-.205,1.12,.075],f:[.3,-.72,.5],n:[1,.02,-.1],curl:"loose"};
const pocL={p:[.2,1.0,.07],f:[-.1,-1,.2],n:[-1,0,-.05],curl:"loose"},pocR={p:[-.2,1.0,.07],f:[.1,-1,.2],n:[1,0,-.05],curl:"loose"};
const backL={p:[.03,1.06,-.2],f:[-1,-.25,-.1],n:[0,0,-1],curl:"loose"},backR={p:[-.03,1.02,-.2],f:[1,-.25,-.1],n:[0,0,-1],curl:"loose"};
const crossR={at:"chest",p:[.145,-.075,.232],f:[1,.22,-.12],n:[.05,-.1,-1],curl:"rest"},crossL={at:"chest",p:[-.15,-.125,.228],f:[-1,.12,-.2],n:[-.05,.05,-1],curl:"rest"};
const chinR={at:"head",p:[-.055,-.055,.125],f:[.42,.86,-.12],n:[.38,.3,-.85],curl:"fist"},elbowL={at:"chest",p:[0,-.2,.265],f:[-.95,.12,.28],n:[0,.1,-1],curl:"loose"};
const napeR={at:"head",p:[-.1,.1,-.13],f:[.8,.25,-.35],n:[.35,-.05,.9],curl:"rest"},napeL={at:"head",p:[.1,.1,-.13],f:[-.8,.25,-.35],n:[-.35,-.05,.9],curl:"rest"};
const hairR={at:"head",p:[-.13,.2,.06],f:[.55,.45,-.65],n:[.6,-.75,-.1],curl:"cup"},browR={at:"head",p:[-.152,.128,.095],f:[.66,.72,.02],n:[.28,-.5,-.75],curl:"flat"};
const heartR={at:"chest",p:[.045,-.03,.165],f:[.93,.3,-.12],n:[0,.05,-1],curl:"flat"},heartL={at:"chest",p:[-.045,-.03,.165],f:[-.93,.3,-.12],n:[0,.05,-1],curl:"flat"};
const kneeL={p:[.1,.6,.44],f:[-.05,-.5,.86],n:[0,-1,-.3],curl:"rest"},kneeR={p:[-.1,.6,.44],f:[.05,-.5,.86],n:[0,-1,-.3],curl:"rest"};
const DOWN_L=[.24,-1,-.03,.05,-1,.22],DOWN_R=[-.21,-1,-.04,-.08,-1,.28],AK_L=[.95,-.61,.04,-.74,-.65,.29],AK_R=[-.95,-.61,.04,.74,-.65,.29],FOLD_L=[.45,-.8,.4,-.9,.15,.4],FOLD_R=[-.45,-.8,.4,.9,.2,.4],UP_R=[-.6,-.5,.5,.5,.85,.2],BACK_L=[.45,-.85,-.45,-.6,-.6,-.45],BACK_R=[-.45,-.85,-.45,.6,-.6,-.45];
const HIGH_R=[-.85,.45,.15,.6,.4,-.55],HIGH_L=[.85,.45,.15,-.6,.4,-.55];
const SIT={up:-.43,hip:.12,ft:[.17,.127,.44,-.17,.127,.4],s:[.02,0],h:[.06,-.12],sw:.03};
const phoneR={at:"chest",p:[-.06,.02,.3],f:[.35,.75,.35],n:[.1,.45,-.9],curl:"phone"},cupR={at:"chest",p:[-.1,-.03,.27],f:[.75,.1,.6],n:[.65,0,-.55],curl:"hold"},stickR={at:"chest",p:[-.17,.02,.26],f:[.5,.15,.8],n:[.8,.05,-.45],curl:"handle"};

export const ATTITUDES={
  naturel:{lk:.3},
  croise:{H:{R:crossR,L:crossL},l:FOLD_L,r:FOLD_R,ft:[.13,.127,.12,-.15,.127,-.06],s:[-.1,.06],h:[.06,-.16],roll:-.035,g:[[7,2.5,.5,.3,{h:[.2,-.16]}]]},
  videur:{de:"croise",ex:"fierce",ft:[.25,.127,.02,-.25,.127,-.02],roll:0,hip:.1,s:[-.16,0],h:[-.02,-.05],lk:.45},
  poches:{H:{R:pocR,L:pocL},l:[.6,-.9,-.12,-.4,-.85,.35],r:[-.6,-.9,-.12,.4,-.85,.35],s:[.02,-.08],h:[.06,-.2],roll:.03,ft:[.15,.127,.1,-.15,.127,-.05],g:[[8,3,.6,.5,{s:[-.14,-.1],h:[.22,.15],up:.012}]]},
  dos:{yaw:2.45,hip:0,H:{L:hipL},l:AK_L,s:[-.06,-.42],h:[.08,-1.1],ft:[.13,.127,.1,-.14,.127,-.04],lk:.05,ex:"smirk",g:[[7.5,3,.9,.8,{s:[-.02,-.12],h:[.04,-.35]}]]},
  dos_nuque:{de:"dos",yaw:-2.5,H:{L:napeL,R:napeR},l:HIGH_L,r:HIGH_R,s:[-.1,.4],h:[.1,1.05],ex:"cool",g:[[8,3,1,.8,{s:[-.2,.1],h:[.25,.3]}]]},
  magazine:{H:{L:hipL,R:napeR},l:AK_L,r:HIGH_R,s:[-.13,.1],h:[.1,-.3],roll:.06,dx:-.03,ft:[.2,.127,.15,-.09,.127,-.05],ex:"cool",g:[[7,3,1,.7,{h:[.02,.25],s:[-.05,.25]}]]},
  mannequin:{ft:[.02,.127,.2,-.05,.127,-.1],l:[.32,-1,-.14,.18,-1,.06],r:[-.32,-1,-.1,-.2,-1,.1],s:[-.17,.2],h:[.12,-.4],roll:.045,dx:-.035,lk:.05,F:{R:"rest",L:"rest"},g:[[6.5,2,1.5,.7,{H:{R:hipR},r:AK_R,h:[.04,.1],s:[-.12,-.1],roll:-.04,dx:.03}]]},
  timide:{H:{R:{p:[-.035,1.0,.2],f:[.55,-.8,.1],n:[.3,.1,-1],curl:"loose"},L:{p:[.035,.98,.225],f:[-.55,-.8,.1],n:[-.3,.1,-1],curl:"loose"}},l:[.3,-1,.12,-.4,-.8,.45],r:[-.3,-1,.12,.4,-.8,.45],ft:[.075,.127,.03,-.075,.127,.03],hip:.15,s:[.08,-.08],h:[-.24,.22],ex:"unsure",sw:.12,lk:.08,g:[[5.5,2,1.1,.45,{h:[.05,-.15],s:[0,.02]}]]},
  boxeur:{H:{R:{at:"chest",p:[-.085,.1,.24],f:[.25,.8,.35],n:[.75,-.1,-.5],curl:"fist"},L:{at:"chest",p:[.12,.12,.34],f:[-.25,.75,.45],n:[-.75,-.1,-.5],curl:"fist"}},l:[.35,-.6,.7,-.2,.85,.4],r:[-.45,-.8,.35,.3,.9,.35],ft:[.17,.127,.2,-.19,.127,-.17],s:[.16,-.1],h:[-.02,-.18],up:-.045,beat:[.03,7.2],ex:"focus",lk:.05,g:[[3.6,1.2,.05,.16,{H:{L:{at:"chest",p:[0,.13,.62],f:[-.05,.05,1],n:[-.1,-1,0],curl:"fist"}},l:[.1,.1,1,0,.1,1],s:[.1,-.42]}]]},
  rythme:{l:[.45,-.8,.25,-.3,.35,.85],r:[-.45,-.8,.25,.3,.35,.85],beat:[.028,5.6],sw:.2,s:[-.02,0],h:[.08,-.1],hip:.2,ft:[.19,.127,.06,-.17,.127,-.05],F:{R:"loose",L:"loose"},ex:"happy",g:[[4.5,1.4,.9,.35,{r:[-.7,-.1,.4,.1,1,.2],h:[.15,.25]}]]},
  telephone:{prop:"phone",H:{R:phoneR,L:hipL},l:AK_L,r:[-.35,-.85,.35,.2,.6,.7],s:[.04,-.05],h:[-.3,-.14],roll:.03,lk:.03,ex:"focus",g:[[7,3.2,1,.35,{h:[.06,-.2],s:[-.05,-.05]}]]},
  selfie:{prop:"phone",H:{R:{at:"head",p:[-.34,.12,.42],f:[.15,.95,.15],n:[.55,-.15,-.8],curl:"phone"},L:{at:"head",p:[.216,.02,.188],f:[.24,1,.06],n:[-.07,0,1],curl:"vee"}},l:[.7,-.6,.36,-.4,.95,.36],r:[-.65,.05,.75,-.2,.5,.8],s:[-.1,-.2],h:[.12,-.35],roll:-.05,ex:"kawaii",lk:.03,g:[[5,2,.8,.4,{h:[.02,-.15],roll:.04}]]},
  lunettes:{ex:"cool",H:{L:pocL},l:[.6,-.9,-.12,-.4,-.85,.35],r:DOWN_R,s:[-.12,-.1],h:[.02,-.2],yaw:-.22,ft:[.09,.127,.12,-.1,.127,-.05],g:[[6,.6,1.5,.5,{H:{R:{at:"head",p:[-.105,.045,.17],f:[.65,.72,-.1],n:[.35,-.1,-.9],curl:"ok"}},r:UP_R,h:[-.08,-.1]}]]},
  epaules:{H:{L:{at:"chest",p:[-.21,.06,.21],f:[-1,.1,.12],n:[.1,-.2,-1],curl:"flat"},R:{at:"chest",p:[.05,.01,.27],f:[.55,.75,-.15],n:[.2,0,-1],curl:"cup"}},l:[-.3,-.1,.95,-1,.05,.35],r:[-.35,-.8,.5,.55,.8,.25],s:[-.06,-.25],h:[.05,.35],ex:"effort",ft:[.2,.127,.03,-.2,.127,-.03],g:[[5,1.5,1.2,.7,{s:[-.03,-.5],h:[.05,.55]}]]},
  coucou:{H:{L:hipL},l:AK_L,r:DOWN_R,ex:"happy",s:[-.08,.08],h:[.08,.12],yaw:.28,roll:-.05,dx:.03,ft:[.17,.127,-.03,-.1,.127,.16],g:[[6,.6,1.6,.4,{r:[-.7,.05,.35,-.1,1,.2],h:[.14,-.05],roll:.05}]],wave:.28,F:{R:"rest"}},
  gardeavous:{hip:.02,ft:[.07,.127,0,-.07,.127,0],l:[.16,-1,.02,.02,-1,.06],r:[-.16,-1,.02,-.02,-1,.06],s:[-.13,0],h:[.06,0],lk:0,sw:.01,F:{R:"flat",L:"flat"},ex:"focus",g:[[7,2,2,.45,{H:{R:browR},r:[-.89,.2,.4,.69,.7,-.11]}]]},
  repos:{hip:.05,H:{R:backR,L:backL},l:BACK_L,r:BACK_R,ft:[.23,.127,.01,-.23,.127,-.01],s:[-.16,0],h:[.05,0],lk:.4,sw:.02,ex:"focus"},
  cheveux:{H:{L:hipL},l:AK_L,r:DOWN_R,s:[-.12,.05],h:[.05,-.2],roll:.03,ex:"smirk",g:[[6.2,.6,1.4,.8,{H:{R:hairR},r:UP_R,h:[.2,-.38],s:[-.2,-.05]}]]},
  nuque:{H:{R:{at:"head",p:[-.07,.0,-.12],f:[.75,-.1,-.4],n:[.3,-.05,.9],curl:"rest"}},r:HIGH_R,s:[.03,-.05],h:[-.1,.2],roll:-.03,ex:"unsure",g:[[6,2.2,1,.5,{h:[.08,-.2],s:[-.08,-.05]}]]},
  montre:{H:{L:{at:"chest",p:[.02,-.05,.3],f:[-.95,.1,.2],n:[0,-.8,-.55],curl:"fist"},R:hipR},l:[.5,-.7,.5,-.85,.25,.4],r:AK_R,s:[.03,.02],h:[-.26,.06],ex:"pout",tap:1,lk:.04,g:[[6,3,1.3,.4,{h:[.12,-.45],s:[-.08,-.1]}]]},
  pense:{H:{R:chinR,L:elbowL},l:[.4,-.85,.35,-.86,.1,.45],r:[-.3,-.8,.5,.3,.9,.2],s:[.01,-.12],h:[-.04,-.2],ex:"focus",g:[[7,3,1.2,.6,{h:[.2,.25],s:[-.06,.02]}]]},
  pouf:{de:SIT,prop:"pouf",H:{R:kneeR,L:kneeL},l:[.35,-.8,.5,-.15,-.6,.8],r:[-.35,-.8,.5,.15,-.6,.8],ex:"happy",g:[[6,2,1,.5,{h:[.16,.25],s:[-.08,.12]}]]},
  detente:{de:SIT,prop:"pouf",H:{R:{p:[-.27,.57,-.17],f:[-.35,-.35,-.8],n:[0,-1,0],curl:"flat"},L:{p:[.27,.57,-.17],f:[.35,-.35,-.8],n:[0,-1,0],curl:"flat"}},l:[.4,-.8,-.45,.1,-1,-.2],r:[-.4,-.8,-.45,-.1,-1,-.2],s:[-.3,.05],h:[-.02,-.1],ft:[.12,.127,.72,-.16,.127,.45],ex:"cool",g:[[7,2,1.6,.8,{h:[.3,.15]}]]},
  caisse:{de:SIT,prop:"caisse",H:{R:{p:[-.03,.68,.42],f:[.7,-.35,.45],n:[.5,.1,-.7],curl:"hold"},L:{p:[.04,.65,.44],f:[-.7,-.35,.4],n:[-.5,.1,-.7],curl:"hold"}},l:[.25,-.75,.65,-.3,-.35,.85],r:[-.25,-.75,.65,.3,-.35,.85],s:[.38,0],h:[.2,-.12],ft:[.24,.127,.42,-.24,.127,.4],ex:"focus",g:[[6.5,2.5,1,.5,{h:[-.2,.05],s:[.45,0]}]]},
  valise:{de:SIT,prop:"valise",H:{R:chinR,L:{p:[.05,.64,.33],f:[-.8,-.15,.5],n:[0,-1,-.1],curl:"rest"}},l:[.35,-.8,.45,-.55,-.4,.7],r:[-.15,-.7,.7,.1,.95,-.1],s:[.36,-.1],h:[.14,-.25],ft:[.12,.127,.46,-.1,.127,.36],ex:"serein",lk:.25,g:[[8,3,1.2,.7,{h:[.32,.2]}]]},
  tabouret:{prop:["tabouret","tasse"],up:-.2,hip:.2,H:{R:cupR,L:{p:[.15,.84,.27],f:[-.2,-.35,.9],n:[0,-1,-.2],curl:"rest"}},l:[.4,-.85,.35,-.2,-.5,.8],r:[-.4,-.85,.3,.4,.4,.8],ft:[.17,.127,.4,-.15,.4,.24],s:[0,-.05],h:[.05,-.2],ex:"happy",g:[[7,2,.9,.7,{H:{R:{at:"head",p:[-.05,-.055,.215],f:[.75,.15,.5],n:[.6,.1,-.6],curl:"hold"}},h:[.12,-.05]}]]},
  comptoir:{prop:"comptoir",H:{L:{p:[.4,1.085,.24],f:[-.75,0,.65],n:[0,-1,0],curl:"rest"},R:hipR},l:[.75,-.62,.25,-.2,-.1,.95],r:AK_R,roll:-.11,dx:.05,ft:[-.02,.127,.13,-.17,.127,-.04],s:[-.02,.1],h:[.06,-.3],ex:"smirk",g:[[6.5,2.5,1,.5,{h:[.18,.1],s:[-.1,0]}]]},
  poteau:{prop:"poteau",H:{R:crossR,L:crossL},l:FOLD_L,r:FOLD_R,roll:-.13,dx:.06,ft:[.02,.127,.16,-.16,.127,-.02],s:[-.04,-.05],h:[.02,-.25],ex:"cool",g:[[7,3,1,.5,{h:[-.14,.2]}]]},
  ballon:{prop:"ballon",H:{L:hipL,R:hipR},l:AK_L,r:AK_R,ft:[.13,.37,.27,-.16,.127,-.06],s:[-.12,-.05],h:[.04,-.16],ex:"proud",hip:.2,g:[[5,2,.7,.4,{h:[-.24,.1],ft:[.17,.37,.31,-.16,.127,-.06]}]]},
  canne:{prop:"canne",hip:.05,H:{R:{p:[0,.965,.33],f:[.55,-.35,.6],n:[0,-1,-.15],curl:"cup"},L:{p:[.01,.995,.335],f:[-.6,-.35,.55],n:[0,-1,-.15],curl:"cup"}},l:[.4,-.9,.25,-.5,-.35,.8],r:[-.4,-.9,.25,.5,-.35,.8],ft:[.2,.127,0,-.2,.127,0],s:[-.04,0],h:[.05,-.08],ex:"proud",lk:.3},
  tasse:{prop:"tasse",H:{R:cupR,L:pocL},l:[.6,-.9,-.12,-.4,-.85,.35],r:[-.4,-.85,.3,.4,.4,.8],s:[-.06,-.1],h:[.05,-.2],ex:"serein",g:[[6.4,1.6,1,.7,{H:{R:{at:"head",p:[-.05,-.055,.215],f:[.75,.15,.5],n:[.6,.1,-.6],curl:"hold"}},h:[.14,-.05]}]]},
  livre:{prop:"livre",H:{R:{at:"chest",p:[-.05,-.04,.32],f:[.35,.4,.7],n:[.05,.8,-.55],curl:"rest"},L:hipL},l:AK_L,r:[-.35,-.85,.35,.2,.35,.85],s:[.03,0],h:[-.3,-.08],ex:"focus",lk:.12,g:[[8,4,1,.5,{h:[.1,.3]}]]},
  sucette:{prop:"sucette",H:{R:stickR,L:hipL},l:AK_L,r:[-.45,-.75,.4,.3,.75,.5],roll:.04,s:[-.08,-.05],h:[.05,-.15],ex:"happy",g:[[5,1.4,.9,.5,{H:{R:{at:"head",p:[-.09,-.13,.2],f:[.55,.2,.6],n:[.75,.1,-.45],curl:"handle"}},h:[.02,-.05]}]]},
  ombrelle:{prop:"ombrelle",H:{R:{at:"chest",p:[-.19,-.03,.2],f:[.25,.13,.96],n:[.91,-.34,-.19],curl:"handle"},L:hipL},l:AK_L,r:[-.45,-.8,.3,.15,.7,.7],s:[-.1,.05],h:[.08,-.2],roll:.03,ft:[.04,.127,.15,-.1,.127,-.05],ex:"serein",sw:.14,g:[[7,3,1,.6,{h:[.12,.25]}]]},
  miroir:{prop:"miroir",H:{L:{at:"chest",p:[.15,.09,.33],f:[-.35,.3,.75],n:[-.8,.05,-.4],curl:"handle"}},l:[.45,-.65,.55,-.2,.75,.6],r:DOWN_R,s:[-.05,.1],h:[.02,.3],lk:.03,ex:"smirk",g:[[5.5,1,1.5,.8,{H:{R:hairR},r:UP_R,h:[.08,.18]}]]},
  fleur:{prop:"fleur",H:{R:stickR,L:backL},l:BACK_L,r:[-.45,-.75,.4,.3,.75,.5],ft:[.08,.127,.05,-.08,.127,-.02],s:[-.05,0],h:[.03,-.15],ex:"serein",sw:.12,g:[[6,1.8,1.3,.6,{H:{R:{at:"head",p:[-.08,-.17,.22],f:[.55,.2,.6],n:[.75,.1,-.45],curl:"handle"}},h:[-.14,-.05],s:[.04,0]}]]},
  eventail:{prop:"eventail",H:{R:{at:"head",p:[-.13,-.17,.23],f:[.5,.3,.6],n:[.75,.1,-.5],curl:"handle"},L:elbowL},l:[.4,-.85,.35,-.86,.1,.45],r:[-.35,-.75,.5,.2,.9,.3],s:[-.08,.08],h:[.03,-.25],ex:"smirk",fan:1,g:[[7,3,1.1,.6,{h:[.15,.2]}]]},
  toi:{H:{L:hipL},l:AK_L,r:DOWN_R,s:[-.04,-.3],h:[.05,.2],yaw:-.3,ft:[.24,.127,.12,-.2,.127,-.12],ex:"smirk",g:[[5.6,.6,1.1,.3,{r:[-.3,-.05,1,-.05,.05,1],H:{R:{at:"chest",p:[-.12,.08,.58],f:[.05,.05,1],n:[1,0,0],curl:"ell"}},s:[-.06,.25],h:[.02,-.28]}]]},
  pouce:{H:{L:pocL},l:[.6,-.9,-.12,-.4,-.85,.35],r:DOWN_R,s:[-.02,.12],h:[.08,.14],yaw:.18,roll:-.04,dx:.03,ft:[.1,.127,-.04,-.13,.127,.14],ex:"happy",g:[[5.4,.6,1.7,.35,{H:{R:{at:"chest",p:[-.16,.02,.38],f:[.75,.05,.6],n:[.6,0,-.75],curl:"thumb"}},r:[-.35,-.6,.6,.2,.4,.9],h:[.16,-.1],roll:.04}]]},
  rire:{H:{R:{at:"chest",p:[.02,-.25,.19],f:[.95,-.1,-.1],n:[0,.05,-1],curl:"rest"},L:hipL},l:AK_L,r:[-.45,-.8,.4,.85,-.2,.45],s:[-.02,0],h:[.12,-.1],ex:"laugh",beat:[.012,13],g:[[6,1.5,1.6,.6,{s:[-.28,0],h:[.34,-.1]}]]},
  bagarre:{H:{R:{at:"chest",p:[-.035,-.04,.29],f:[.8,.1,.25],n:[.4,0,-.8],curl:"fist"},L:{at:"chest",p:[.045,-.04,.31],f:[-.75,.35,.3],n:[-.6,0,-.65],curl:"cup"}},l:[.65,-.65,.4,-.75,.15,.6],r:[-.65,-.65,.4,.75,.15,.6],ft:[.24,.127,.05,-.24,.127,-.05],hip:.15,s:[.02,0],h:[-.03,-.08],ex:"fierce",g:[[5,1,.5,.5,{roll:.03,h:[.04,.5]}],[5,3,.5,.5,{roll:-.03,h:[.04,-.55]}]]},
  muscles:{H:{L:hipL,R:hipR},l:AK_L,r:AK_R,ft:[.24,.127,.03,-.24,.127,-.03],hip:.1,s:[-.16,0],h:[.03,-.1],ex:"proud",g:[[6,.6,2,.45,{H:{L:null,R:null},l:[1,.12,.12,-.35,1,.05],r:[-1,.12,.12,.35,1,.05],s:[-.22,.12],h:[.05,.55],ex:"effort"}]],F:{L:"fist",R:"fist"}},
  rouage:{hip:0,l:[.2,-1,0,0,0,1],r:[-.2,-1,0,0,-.75,.65],ft:[.15,.127,0,-.15,.127,0],s:[0,0],h:[0,-.3],F:{L:"flat",R:"flat"},sw:0,lk:0,br:.15,ex:"robot",g:[[4.4,.6,1.7,.16,{l:[.2,-1,0,0,-.75,.65],r:[-.2,-1,0,0,0,1],h:[0,.35]}],[8.8,5.2,1,.14,{s:[.22,0]}]]},
  titube:{l:[.18,-.05,1,.1,-.25,1],r:[-.25,-.35,.95,-.05,.05,1],ft:[.16,.127,.12,-.13,.127,-.12],s:[.12,-.1],h:[.1,.15],roll:.07,sw:.25,F:{L:"claw",R:"loose"},ex:"zombie",g:[[6,2,.9,.7,{roll:-.07,h:[-.2,-.3],r:[-.2,.05,1,-.05,-.4,.95]}]]},
  flotte:{l:[.75,-.55,.35,.35,-.1,.9],r:[-.75,-.55,.35,-.35,-.1,.9],air:.045,up:.09,ft:[.08,.21,-.02,-.08,.17,-.12],s:[.02,0],h:[.03,-.1],sw:.16,F:{L:"rest",R:"rest"},ex:"serein",g:[[7,2.4,1.2,.9,{l:[.9,.2,.3,.6,.7,.4],r:[-.9,.2,.3,-.6,.7,.4],h:[.18,-.1]}]]},
  depart:{H:{L:{p:[.12,.66,.36],f:[-.5,-.3,.7],n:[0,-1,-.25],curl:"rest"},R:{p:[.1,.72,.33],f:[.7,-.2,.55],n:[0,-1,-.2],curl:"rest"}},up:-.17,l:[.3,-.8,.5,-.35,-.55,.75],r:[-.15,-.8,.55,.4,-.55,.7],ft:[.14,.127,.36,-.15,.127,-.4],s:[.36,-.05],h:[.26,-.1],hip:.1,ex:"focus",beat:[.012,4]},
  accroupi:{up:-.56,hip:.08,H:{R:{p:[-.05,.6,.5],f:[.6,-.6,.35],n:[.5,.1,-.7],curl:"loose"},L:{p:[.06,.57,.52],f:[-.6,-.6,.35],n:[-.5,.1,-.7],curl:"loose"}},l:[.45,-.35,.8,-.45,-.45,.75],r:[-.45,-.35,.8,.45,-.45,.75],ft:[.25,.127,.13,-.25,.127,.1],s:[.4,0],h:[.24,-.14],ex:"cool",g:[[6,2.5,.6,.35,{h:[.42,-.14]}]]},
  arbre:{hip:0,H:{R:{at:"chest",p:[-.012,-.01,.25],f:[.1,1,.08],n:[1,0,0],curl:"flat"},L:{at:"chest",p:[.012,-.01,.25],f:[-.1,1,.08],n:[-1,0,0],curl:"flat"}},l:[.75,-.65,.3,-.8,.3,.5],r:[-.75,-.65,.3,.8,.3,.5],ft:[.01,.127,0,-.13,.53,.09],s:[-.05,0],h:[.03,0],ex:"calm",sw:.02,lk:.02,g:[[9,3,2,1.2,{roll:.025,h:[.12,0]}]]},
  sort:{H:{L:backL},l:BACK_L,r:[-.55,-.55,.6,-.1,.55,.8],F:{R:"claw"},s:[-.14,-.1],h:[-.02,-.35],ex:"smirk",g:[[6,1.6,1.4,.7,{r:[-.6,.05,.7,-.15,1,.35],h:[.16,-.42],s:[-.2,-.15]}]]},
  griffes:{l:[.65,-.45,.6,-.05,.55,.8],r:[-.65,-.45,.6,.05,.55,.8],F:{L:"claw",R:"claw"},ft:[.23,.127,.07,-.23,.127,-.05],up:-.05,s:[.14,0],h:[.1,-.1],ex:"fierce",sw:.12,g:[[5.4,1.6,.7,.3,{l:[.75,.1,.6,.1,1,.35],r:[-.75,.1,.6,-.1,1,.35],s:[-.12,0],h:[.24,-.1]}]]},
  ceinture:{H:{L:{p:[.13,1.04,.17],f:[-.35,-.9,.1],n:[-.35,0,-.9],curl:"loose"},R:{p:[-.13,1.04,.17],f:[.35,-.9,.1],n:[.35,0,-.9],curl:"loose"}},l:[.75,-.8,.05,-.65,-.6,.45],r:[-.75,-.8,.05,.65,-.6,.45],ft:[.24,.127,.08,-.2,.127,-.04],s:[-.14,-.02],h:[.02,-.15],roll:-.03,ex:"smirk",g:[[6.6,1.6,1,.4,{H:{R:{at:"head",p:[-.13,.17,.15],f:[.7,.4,-.2],n:[.2,-.55,-.75],curl:"ok"}},r:UP_R,h:[-.12,-.15]}]]},
  majordome:{hip:.08,H:{R:{at:"chest",p:[.03,-.24,.2],f:[.97,.05,-.05],n:[0,.05,-1],curl:"flat"},L:backL},l:BACK_L,r:[-.45,-.85,.3,.9,-.1,.4],ft:[.075,.127,.02,-.075,.127,-.02],s:[-.13,0],h:[.06,-.08],ex:"serein",g:[[8,2.5,.7,.9,{s:[.3,0],h:[-.12,0]}]]},
  coeur:{H:{R:heartR},l:DOWN_L,r:[-.45,-.8,.4,.8,.3,.5],s:[-.12,.05],h:[.1,-.18],ex:"serein",F:{L:"rest"},g:[[7,2.4,1.1,.8,{l:[.75,-.25,.6,.45,.2,.85],h:[.18,.1]}]]},
  froid:{H:{R:{at:"chest",p:[.17,.03,.16],f:[.85,.4,-.2],n:[-.1,-.1,-1],curl:"rest"},L:{at:"chest",p:[-.17,-.01,.18],f:[-.85,.4,-.2],n:[.1,-.1,-1],curl:"rest"}},l:[.25,-.9,.5,-.85,.5,.3],r:[-.25,-.9,.5,.85,.5,.3],ft:[.08,.127,.02,-.08,.127,-.02],s:[.09,0],h:[-.07,-.12],ex:"cold",beat:[.004,34],g:[[5,2,.8,.4,{h:[.03,.35]}]]},

  s1_trone:{de:SIT,name:"Mon trône",prop:"pouf",H:{R:{at:"head",p:[-.15,.0,.09],f:[.3,.9,.05],n:[.85,.1,-.3],curl:"fist"},L:{p:[.2,.63,.32],f:[-.35,-.4,.8],n:[0,-1,-.2],curl:"rest"}},l:[.4,-.8,.4,-.2,-.5,.8],r:[-.6,-.7,.4,.3,.95,.05],s:[-.06,.05],h:[-.02,-.25],roll:.06,ft:[.05,.36,.56,-.13,.127,.36],ex:"smirk",g:[[7,2.5,1.3,.6,{h:[.16,.1],ft:[.05,.42,.6,-.13,.127,.36]}]]},
  s1_escale:{de:"valise",s:[.02,.1],h:[.24,.2],H:{R:{p:[-.2,.57,-.12],f:[-.4,-.3,-.7],n:[0,-1,0],curl:"flat"},L:{at:"head",p:[.152,.128,.115],f:[-.66,.5,.02],n:[-.28,-.6,-.7],curl:"flat"}},r:[-.4,-.85,-.3,-.05,-1,-.15],l:[.75,.05,.6,-.7,.65,-.1],ft:[.13,.127,.6,-.13,.127,.36],ex:"awe",g:[[7,2,1.6,.9,{h:[.12,-.35],s:[0,-.12]}]]},
  s1_parasol:{de:"ombrelle",m:1,yaw:.5,s:[-.12,-.3],h:[.1,-.62],ex:"happy",g:[[6,2,1.3,.7,{s:[-.05,.1],h:[.16,-.2],roll:-.05}]]},
  s1_selfie:{de:"selfie",kick:1,ft:[.224,.5,-.42,-.08,.127,-.03],roll:.05},
  s1_tabouret:{de:"tabouret",m:1,s:[-.05,.12],h:[.08,.1],ex:"joy",ft:[.17,.127,.42,-.12,.42,.26]},
  s1_podium:{de:"dos",yaw:2.75,H:{L:hipL},r:[-.45,-1,.1,-.2,-.9,.55],s:[-.1,-.55],h:[.12,-1.15],roll:.06,ft:[.03,.127,.18,-.07,.127,-.08],ex:"cheeky",g:[[6,2.2,1.1,1,{H:{R:hairR},r:UP_R,h:[.2,-1]}]]},
  s1_ring:{de:"boxeur",beat:[.045,8.4],g:[[4.2,.7,.04,.2,{H:{L:{at:"chest",p:[0,.13,.62],f:[-.05,.05,1],n:[-.1,-1,0],curl:"fist"}},s:[.1,-.42]}],[4.2,1.25,.05,.2,{H:{R:{at:"chest",p:[-.02,.15,.6],f:[.05,.05,1],n:[.1,-1,0],curl:"fist"}},s:[.1,.45]}]]},
  s1_gourmandise:{de:"sucette",H:{R:{at:"head",p:[-.09,-.13,.2],f:[.55,.2,.6],n:[.75,.1,-.45],curl:"handle"},L:napeL},l:HIGH_L,roll:-.05,ex:"cheeky",g:[[5,2,1,.5,{H:{R:{at:"chest",p:[-.25,.05,.36],f:[.45,.15,.8],n:[.85,.05,-.4],curl:"handle"}},r:[-.6,-.5,.5,-.05,.7,.7],h:[.1,-.35]}]]},
  s1_lecture:{de:SIT,prop:["pouf","livre"],H:{R:{at:"chest",p:[-.05,-.07,.34],f:[.35,.4,.7],n:[.05,.8,-.55],curl:"rest"},L:{at:"head",p:[.06,-.055,.125],f:[-.42,.86,-.12],n:[-.38,.3,-.85],curl:"fist"}},l:[.2,-.75,.6,-.15,.95,.1],r:[-.3,-.85,.4,.2,.3,.9],s:[.2,.05],h:[-.2,-.1],ft:[.08,.127,.5,-.12,.127,.38],ex:"focus",lk:.1,g:[[8,3.5,1.3,.5,{h:[.18,.15],ex:"awe"}]]},
  s1_lampadaire:{de:"poteau",H:{R:pocR,L:{at:"head",p:[.13,.17,.13],f:[-.7,.4,-.2],n:[-.2,-.55,-.75],curl:"ok"}},l:HIGH_L,r:[-.6,-.9,-.12,.4,-.85,.35],h:[-.1,-.3],ex:"smirk"},
  s1_balle:{de:"ballon",H:{R:crossR,L:crossL},l:FOLD_L,r:FOLD_R,m:1,ex:"cool",s:[-.16,.08]},
  s1_zen:{de:"arbre",H:{R:{at:"head",p:[-.012,.42,.02],f:[.12,1,0],n:[1,0,0],curl:"flat"},L:{at:"head",p:[.012,.42,.02],f:[-.12,1,0],n:[-1,0,0],curl:"flat"}},l:[.55,.85,.1,-.45,1,0],r:[-.55,.85,.1,.45,1,0],g:[[9,2.5,2.4,1.2,{roll:.05,h:[.06,.1]}]]},
};
// Vague 3 : les poses du lot vivent dans vague3/poses.js, qui reçoit les mains et les bras tout prêts.
Object.assign(ATTITUDES,v3Attitudes({hipL,hipR,pocL,pocR,backL,backR,crossR,crossL,chinR,elbowL,napeR,napeL,hairR,browR,heartR,heartL,kneeL,kneeR,DOWN_L,DOWN_R,AK_L,AK_R,FOLD_L,FOLD_R,UP_R,BACK_L,BACK_R,HIGH_R,HIGH_L,SIT,phoneR,cupR,stickR}));

/** Tenue → son attitude, avec sa touche à elle (miroir, regard, rythme, visage). Une tenue absente en reçoit une au hasard, toujours la même. */
export const SKIN_ATTITUDES={
  default:["naturel"],recrue:["gardeavous",{ex:"unsure"}],infirmier:["pouce"],urban:["accroupi"],artificier:["caisse",{m:1}],desert:["repos",{yaw:.3}],mecano:["epaules"],tireur:["lunettes",{m:1}],commando:["videur",{m:1}],cowboy:["ceinture"],soldat:["gardeavous"],brute:["bagarre"],
  fantome:["flotte"],pyro:["toi",{ex:"hype"}],tigre:["griffes",{m:1,up:-.08}],acier:["repos",{ex:"robot",lk:.15}],arctic:["froid"],clown:["rire"],chef:["tasse",{m:1}],samourai:["canne"],elite:["croise",{yaw:.35}],dragon:["griffes"],lave:["muscles",{ex:"fierce"}],glace:["mannequin",{m:1,ex:"cold"}],
  toxique:["titube",{m:1,sw:.12}],galaxie:["flotte",{m:1,air:.07,up:.12}],gold:["magazine"],neon:["rythme"],robot:["rouage"],phenix:["sort",{m:1,ex:"fierce"}],chrome:["miroir"],pirate:["ballon",{m:1,ex:"cheeky"}],
  mannequin:["mannequin"],automate:["rouage",{m:1,g:[[5.6,1,1.4,.12,{r:[-.2,-1,0,0,1,.1],h:[0,.4]}]]}],golem:["videur",{up:-.03}],astronaute:["flotte",{air:.06,ex:"awe",F:{L:"loose",R:"loose"}}],epouvantail:["titube",{l:[1,.05,.05,.35,-1,.1],r:[-1,.05,.05,-.35,-1,.1],ex:"dizzy",g:[[6,2,.9,.7,{roll:-.09,h:[-.25,-.3]}]]}],pixel:["rythme",{m:1,beat:[.03,9]}],scaphandrier:["valise"],nounours:["timide",{m:1,ex:"kawaii"}],bonhomme:["coeur"],alien:["pense",{m:1}],
  ninja:["accroupi",{m:1,ex:"focus",yaw:.4}],tele:["coucou",{m:1}],chevalier:["canne",{m:1,yaw:.3,ex:"focus"}],momie:["titube"],squelette:["detente"],pompier:["muscles"],pingouin:["froid",{m:1,ex:"unsure",sw:.2}],diable:["sort"],zombie:["titube",{l:[.3,.3,1,.1,.1,1],r:[-.2,.1,1,-.1,-.35,1],sw:.32}],revenant:["dos",{ex:"zombie"}],ogre:["bagarre",{m:1,up:-.05}],plombier:["pouce",{m:1}],streameur:["selfie"],
  cyborg:["croise",{m:1,ex:"robot",lk:.45}],viking:["muscles",{m:1,g:[[6,1,1.8,.5,{H:{R:null},r:[-.7,.5,.3,-.1,1,.1],s:[-.24,-.1],h:[.2,0]}]],ex:"shout"}],gentleman:["majordome"],pharaon:["pouf",{H:{R:{p:[-.2,.64,.36],f:[.05,-.3,.95],n:[0,-1,-.2],curl:"flat"},L:{p:[.2,.64,.36],f:[-.05,-.3,.95],n:[0,-1,-.2],curl:"flat"}},s:[-.1,0],h:[.08,0],lk:.3,ex:"proud",g:[]}],hotdog:["rire",{m:1,ex:"joy"}],
  louis:["poches"],louis_chantier:["caisse"],louis_pixlow:["telephone"],louis_burger:["tabouret"],louis_noel:["coucou",{ex:"joy"}],fermier:["poteau",{ex:"serein"}],explorateur:["comptoir",{m:1,ex:"happy"}],bonbon:["sucette"],abeille:["timide"],hockey:["depart"],pilote:["lunettes"],plongeur:["epaules",{m:1,ex:"serein"}],lutin:["pouf",{ex:"kawaii",beat:[.008,6]}],boxeur:["boxeur"],magicien:["majordome",{m:1,ex:"smirk"}],
  marbre:["pense",{lk:.02,br:.3,sw:0,g:[],ex:"calm"}],hacker:["telephone",{m:1,ex:"smirk"}],electrique:["depart",{m:1,ex:"hype",beat:[.02,9]}],glitch:["rouage",{g:[[3.1,.4,.5,.1,{h:[.2,.5],l:[.6,-.2,.7,-.2,1,.3]}],[4.7,2.2,.3,.09,{roll:.12,s:[.1,.3]}]]}],lapin:["fleur"],djneon:["rythme",{ex:"cool",H:{R:{at:"head",p:[-.165,.07,-.015],f:[.1,.96,-.25],n:[1,0,-.08],curl:"cup"}},r:HIGH_R,g:[[4,1.4,.8,.3,{l:[.6,.55,.4,.05,1,.2]}]]}],sorciere:["eventail",{m:1}],
  perenoel:["tasse",{ex:"joy"}],renne:["nuque"],leopard:["magazine",{m:1,ex:"fierce"}],rockabilly:["cheveux"],arcenciel:["selfie",{m:1,ex:"joy"}],graffeur:["dos_nuque"],vacancier:["detente",{m:1}],highlander:["poches",{m:1,ex:"proud"}],romantique:["fleur",{m:1,ex:"kawaii"}],apiculteur:["livre",{m:1}],reveur:["valise",{m:1,h:[.26,.1],ex:"awe"}],sentinelle:["gardeavous",{m:1,lk:.5,g:[]}],
  s1_alveole:["mannequin",{ex:"proud",yaw:.3}],s1_seraphin:["gardeavous",{ex:"focus",yaw:-.25}],s1_paon:["canne",{ex:"smirk",yaw:-.3}],s1_facette:["rythme",{ex:"joy",yaw:-.15}],s1_ramure:["fleur",{ex:"proud",yaw:.25}],s1_koi:["ombrelle",{m:1,ex:"proud",yaw:-.2}],s1_sprint:["lunettes",{m:1,ex:"focus",yaw:.3}],s1_ozone:["poches",{ex:"cool",yaw:.3}],
  s1_opaline:["mannequin",{m:1,ex:"proud",h:[.16,-.12],yaw:-.2}],s1_kaolin:["majordome",{ex:"smirk",yaw:.25}],s1_griotte:["magazine",{m:1,ex:"cool"}],s1_bergamote:["timide",{ex:"kawaii",h:[-.02,-.1],yaw:.2}],
  s1_rosalie:["coeur",{H:{R:heartR,L:hipL},l:AK_L,ft:[.02,.127,.2,-.05,.127,-.1],ex:"smirk",yaw:.15,g:[]}],s1_kumo:["croise",{ex:"focus",lk:.08,sw:.02,hip:.1,roll:0,ft:[.13,.127,.02,-.13,.127,0],g:[]}],
  s1_ambroise:["ceinture",{ex:"smirk",H:{R:{at:"chest",p:[-.11,0,.2],f:[.3,.93,.1],n:[.1,.05,-1],curl:"loose"},L:{at:"chest",p:[.11,0,.2],f:[-.3,.93,.1],n:[-.1,.05,-1],curl:"loose"}}}],
  s1_eglantin:["fleur",{ex:"kawaii",H:{R:stickR,L:heartL},l:[.45,-.8,.4,-.8,.3,.5],yaw:.2}],
  s1_comtesse:["sucette",{ex:"proud",yaw:.35}],s1_albatre:["mannequin",{m:1,ex:"proud",lk:.35}],s1_vesper:["rythme",{ex:"focus",m:1}],s1_dolores:["eventail",{ex:"fierce",yaw:.3}],s1_paloma:["cheveux",{m:1,ex:"joy"}],s1_isidore:["livre",{ex:"smirk"}],s1_cassis:["epaules",{m:1,ex:"cool",yaw:-.3}],s1_jules:["poches",{ex:"cheeky",yaw:-.25}],
  s1_zephyr:["montre",{ex:"proud"}],s1_guimaudrak:["detente",{ex:"proud",lk:.3}],s1_umbra:["dos",{m:1,ex:"cool"}],s1_medusine:["ombrelle"],s1_globille:["tasse",{H:{R:cupR,L:hipL},l:AK_L,ex:"kawaii",beat:[.012,5]}],s1_nougat:["arbre"],s1_nuagine:["coeur",{m:1,ex:"kawaii",sw:.18}],s1_fizz:["comptoir",{ex:"cheeky"}],s1_turbulence:["montre",{m:1,ex:"focus"}],s1_rainette:["ballon"],s1_arlequin:["eventail"],s1_triboule:["sucette",{m:1,ex:"joy"}],
};

const NAMES=Object.keys(ATTITUDES).filter(k=>!k.startsWith("s1_")), N=27;
const DEF={l:DOWN_L,r:DOWN_R,ft:[.177,.127,.065,-.177,.127,-.065],s:[-.12,-.1],h:[.1,-.2],up:0,yaw:0,hip:.48,roll:0,dx:0};
const flip3=v=>[-v[0],v[1],v[2]], flip6=v=>[-v[0],v[1],v[2],-v[3],v[4],v[5]], flipFeet=v=>[-v[3],v[4],v[5],-v[0],v[1],v[2]];
const flipHand=h=>h&&{...h,p:flip3(h.p),f:flip3(h.f),n:flip3(h.n)};
const swap=o=>{const r={};if("R" in o)r.L=o.R;if("L" in o)r.R=o.L;return r;};
/** Image clé vue dans un miroir. */
function mirror(K) {
  const o={...K};
  if(K.l||K.r){delete o.l;delete o.r;if(K.r)o.l=flip6(K.r);if(K.l)o.r=flip6(K.l);}
  if(K.H){const h=swap(K.H);o.H={};for(const s in h)o.H[s]=flipHand(h[s]);}
  if(K.F)o.F=swap(K.F); if(K.ft)o.ft=flipFeet(K.ft);
  if(K.s)o.s=[K.s[0],-K.s[1]]; if(K.h)o.h=[K.h[0],-K.h[1]];
  for(const k of ["yaw","hip","roll","dx"])if(K[k]!=null)o[k]=-K[k];
  return o;
}
const flat=K=>Float32Array.of(...K.l,...K.r,...K.ft,...K.s,...K.h,K.up,K.yaw,K.hip,K.roll,K.dx);
function resolve(name) { const a=typeof name==="string"?ATTITUDES[name]:name; return a.de?{...resolve(a.de),m:0,...a}:a; }
/** Prépare une attitude et sa touche personnelle : nombres à plat, gestes complets, mains rangées. */
export function compile(name,touch) {
  let A={...DEF,...resolve(name)}; const own=resolve(name), flipped=!!own.m!==!!touch?.m;
  let g=A.g||[];
  A={...A,...touch}; g=touch?.g||g;
  if(flipped){A=mirror(A);g=g.map(x=>[...x.slice(0,4),mirror(x[4])]);}
  const base=flat(A), props=[].concat(A.prop||[]);
  return {name,flip:flipped,base,H:A.H||{},F:A.F||null,ex:A.ex||null,props,key:props.length?props.join("+")+(flipped?"-":"")+(A.dec||""):"",br:A.br??1,sw:A.sw??.07,lk:A.lk??.18,dec:A.dec&&(flipped?[-A.dec[0],A.dec[1]]:A.dec),beat:A.beat||null,air:A.air||0,wave:A.wave||0,tap:A.tap||0,fan:A.fan||0,kick:!!A.kick&&!flipped,
    g:g.map(([T,a,hold,lead,K])=>({T,a,hold,lead,ex:K.ex||null,H:K.H||null,K:flat({...A,...K})}))};
}
/** Coupe des tenues à jupe. Assis ou genou levé, l'ourlet suivrait les cuisses : ces tenues ont leur version de chaque attitude.
 *  longue : robe jusqu'au sol ; courte : jupe courte, ou robe ouverte devant. */
const COUPE={s1_comtesse:"longue",s1_dolores:"longue"};
for(const s of ["koi","opaline","alveole","paloma","facette","bergamote","yumi","sakura","perline","cirrus","praline","medusine","nuagine","rainette"])COUPE["s1_"+s]="courte";
export const robeLongue=id=>COUPE[id]==="longue"||estLongue(id);
/** Attitudes et coupes des tenues d'un lot (vague3/tenues.js) : les deux tables sont lues au moment de l'appel. */
export function ajouteAttitudes(attitudes,robes) { Object.assign(SKIN_ATTITUDES,attitudes); Object.assign(COUPE,robes); }
const ASSISE={ft:[.075,.127,.46,-.075,.127,.42],hip:.35,yaw:.35,g:[]}, PIEDS=[.13,.127,.08,-.13,.127,-.05], COTE=[.5,-.12];
const EQUILIBRE={ft:[-.03,.2,.03,-.06,.127,-.03]}, BALLON={ft:PIEDS,dec:[.3,.12]}, visage={at:"head",p:[.06,-.055,.125],f:[-.42,.86,-.12],n:[-.38,.3,-.85],curl:"fist"};
/** Attitude de départ → attitude de remplacement et sa touche. */
const VARIANTES={
  longue:{pouf:["pouf",ASSISE],detente:["detente",ASSISE],caisse:["caisse",{...ASSISE,s:[.2,0]}],valise:["valise",{...ASSISE,s:[.2,-.1]}],s1_trone:["s1_trone",ASSISE],s1_escale:["s1_escale",ASSISE],s1_lecture:["s1_lecture",ASSISE],
    tabouret:["tabouret",{...ASSISE,ft:[.075,.127,.36,-.075,.127,.32]}],s1_tabouret:["s1_tabouret",{...ASSISE,ft:[.075,.127,.36,-.075,.127,.32]}],s1_selfie:["selfie",{kick:0,ft:PIEDS}],
    accroupi:["croise",{ex:"cool"}],depart:["videur",{ex:"focus"}]},
  courte:{pouf:["coeur",{prop:"pouf",dec:COTE,ex:"happy"}],detente:["mannequin",{prop:"pouf",dec:COTE,ex:"cool"}],caisse:["croise",{prop:"caisse",dec:COTE,ex:"focus"}],valise:["pense",{prop:"valise",dec:COTE,ex:"serein"}],
    tabouret:["tasse",{prop:["tabouret","tasse"],dec:COTE,H:{R:cupR,L:hipL},l:AK_L,ex:"happy"}],s1_tabouret:["tasse",{m:1,prop:["tabouret","tasse"],dec:COTE,H:{R:cupR,L:hipL},l:AK_L,ex:"joy"}],
    s1_trone:["mannequin",{prop:"pouf",dec:COTE,H:{L:hipL,R:hipR},l:AK_L,r:AK_R,ex:"smirk"}],s1_escale:["magazine",{prop:"valise",dec:COTE,H:{R:hipR,L:{at:"head",p:[.152,.128,.115],f:[-.66,.5,.02],n:[-.28,-.6,-.7],curl:"flat"}},r:AK_R,l:[.75,.05,.6,-.7,.65,-.1],s:[-.08,.1],h:[.2,.2],ex:"awe",g:[[7,2,1.6,.9,{h:[.12,-.3]}]]}],
    s1_lecture:["livre",{prop:["pouf","livre"],dec:COTE,H:{R:{at:"chest",p:[-.05,-.04,.32],f:[.35,.4,.7],n:[.05,.8,-.55],curl:"rest"},L:visage},l:[.2,-.75,.6,-.15,.95,.1]}],accroupi:["croise",{ex:"cool"}],depart:["videur",{ex:"focus"}]},
};
for(const V of Object.values(VARIANTES))Object.assign(V,{ballon:["ballon",BALLON],s1_balle:["s1_balle",{...BALLON,dec:[.56,.12]}],arbre:["arbre",EQUILIBRE],s1_zen:["s1_zen",EQUILIBRE]});
{const X=v3Variantes({ASSISE,PIEDS,COTE,EQUILIBRE,BALLON,visage,hipL,hipR,pocL,pocR,backL,backR,crossR,crossL,chinR,elbowL,napeR,napeL,hairR,browR,heartR,heartL,kneeL,kneeR,DOWN_L,DOWN_R,AK_L,AK_R,FOLD_L,FOLD_R,UP_R,BACK_L,BACK_R,HIGH_R,HIGH_L,SIT,phoneR,cupR,stickR});for(const k in X)Object.assign(VARIANTES[k]||={},X[k]);}
const made=new Map();
/** Attitude d'une tenue, ou d'une pose du casier, adaptée à la coupe de la tenue portée. */
export function attitudeFor(id,skin=id) {
  const V=VARIANTES[COUPE[skin]], key=V?id+"|"+COUPE[skin]:id;
  let a=made.get(key), w; if(a)return a;
  if(ATTITUDES[id])w=[id];
  else if(SKIN_ATTITUDES[id])w=SKIN_ATTITUDES[id];
  else { let h=7; for(let i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))>>>0; w=[NAMES[h%NAMES.length],{m:h>>8&1}]; }
  a=compile(...(V&&V[w[0]]||w)); made.set(key,a); return a;
}

const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x)), out=new Float32Array(N), KG=[0,0];
const hold=()=>({at:"",p:[0,0,0],f:[0,0,0],n:[0,0,0],k:0,curl:"rest"});
const mix=(o,a,b,k)=>{for(let i=0;i<3;i++)o[i]=a[i]+(b[i]-a[i])*k;};
export const attitudeState=()=>{const R=hold(),L=hold();return {R,L,both:{R,L},free:[{},{R:"rest"},{L:"rest"},{R:"rest",L:"rest"}]};};
/** Remplit la pose p du salon pour l'attitude A à l'instant t. */
export function playAttitude(p,A,t) {
  const S=p.att, B=A.base; out.set(B); let ex=A.ex, G=null, kg=0;
  for(let j=0;j<A.g.length;j++) {
    const g=A.g[j], u=t%g.T-g.a, k=KG[j]=ease(u/g.lead)*(1-ease((u-g.lead-g.hold)/g.lead));
    if(k<=0)continue; for(let i=0;i<N;i++)out[i]+=(g.K[i]-B[i])*k; if(k>=kg){kg=k;G=g;} if(g.ex&&k>.5)ex=g.ex;
  }
  const air=Math.sin(t*1.9)*A.br, sway=Math.sin(t*.88)*A.sw, look=Math.tanh(3.2*Math.sin(t*.47))*A.lk*(1-kg);
  const l=p.arms.L, r=p.arms.R, f=p.feet;
  l[0].set(out[0],out[1],out[2]);l[1].set(out[3],out[4],out[5]+.03*air);r[0].set(out[6],out[7],out[8]);r[1].set(out[9],out[10],out[11]-.03*air);
  if(A.wave&&kg>0)(A.flip?l:r)[1].x+=A.wave*Math.sin(t*8.5)*kg;
  let up=out[22]+.004*air, pitch=out[20]+.025*air;
  if(A.beat){const b=.5-.5*Math.cos(t*A.beat[1]);up-=A.beat[0]*b;pitch-=A.beat[0]*2.2*b;}
  if(A.air)up+=A.air*Math.sin(t*1.3);
  for(let i=0;i<3;i++){f.L[i]=out[12+i];f.R[i]=out[15+i];}
  if(A.air){const y=A.air*Math.sin(t*1.3-.5);f.L[1]+=y;f.R[1]+=y;}
  if(A.tap)(A.flip?f.R:f.L)[1]+=.022*Math.max(0,Math.sin(t*9))*(1-kg);
  p.lift=up;p.yaw=out[23];p.hip=out[24];p.roll=out[25]+sway*.12;p.dx=out[26];p.kick=A.kick;p.expression=ex;
  p.spine[0]=out[18]+.022*air;p.spine[1]=out[19]+sway;p.head[0]=pitch;p.head[1]=out[21]+look;
  let free=0;
  for(let q=0;q<2;q++) {
    const s=q?"L":"R", a=A.H[s], has=G&&G.H&&s in G.H, b=has?G.H[s]:a, o=S[s]; o.k=0;
    if(a&&b&&a!==b&&(a.at||"")===(b.at||"")){o.at=a.at||"";mix(o.p,a.p,b.p,kg);mix(o.f,a.f,b.f,kg);mix(o.n,a.n,b.n,kg);o.curl=(kg>.5?b:a).curl;o.k=1;}
    else { const h=!has?a:b&&(!a||kg>.5)?b:a; if(h){o.at=h.at||"";mix(o.p,h.p,h.p,0);mix(o.f,h.f,h.f,0);mix(o.n,h.n,h.n,0);o.curl=h.curl;o.k=!has?1:!a?kg:h===a?(b?1-2*kg:1-kg):2*kg-1;} }
    if(o.k>.001){ if(!o.at){o.p[1]+=(Math.abs(o.p[1]-1.06)<.08&&A.props[0]!=="canne"&&A.props[0]!=="comptoir"?up:0);const c=Math.cos(p.yaw),d=Math.sin(p.yaw);turn(o.p,c,d);turn(o.f,c,d);turn(o.n,c,d);} }
    else free|=q?2:1;
    if(A.fan&&q===(A.flip?1:0))o.f[0]+=.22*Math.sin(t*5.2);
  }
  const c=Math.cos(p.yaw),d=Math.sin(p.yaw); turn(f.L,c,d);turn(f.R,c,d);
  p.hands=S.both; const F=S.free[free]; if(A.F)for(const s in F)F[s]=A.F[s]||"rest"; else for(const s in F)F[s]="rest"; p.fingers=F; p.props=A;
}
function turn(v,c,d) { const x=v[0]; v[0]=x*c+v[2]*d; v[2]=v[2]*c-x*d; }
