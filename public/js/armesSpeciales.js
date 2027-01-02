// Même repère que les armes classiques. Les sous-ensembles mobiles ont leur propre fusion dans items.js.
import * as THREE from "three";
import { crayon, bloc, poignee, pontet, canon, tourne, tambour, goupille, poseRail, lunette } from "./armesModeles.js";

const X = Math.PI / 2;
function base(g, m, id, mat = m.poly) {
  const p = crayon(g, "special." + id);
  poignee(p, mat, m.rubber);
  pontet(p, m.metal);
  return p;
}
function projectile(g, id, y, z) {
  const o = new THREE.Group();
  o.name = "payload";
  o.position.set(0, y, z);
  g.add(o);
  return crayon(o, "munition." + id);
}
function plaque(p, mat, w, h, l, y, z, x = 0, rx = 0) {
  return p(mat, () => bloc(w, h, l), x, y, z, rx);
}
function crosse(p, m, mat, fin = -.31) {
  p.profil(mat, [[fin,-.035],[fin,.07],[fin+.03,.082],[-.11,.082],[-.066,.064],[-.018,.061],[-.018,.016],[fin+.07,.005],[fin+.03,-.035]], .046,
    { name: "stock", trous: [[[fin+.045,.026],[fin+.045,.059],[-.115,.059],[-.085,.04]]] });
  p(m.rubber, () => bloc(.051,.112,.016), 0,.018,fin,0,"stock");
}
function nervures(p, mat, w, h, y, z, n, pas) {
  for (let i = 0; i < n; i++) plaque(p,mat,w,h,.006,y,z+i*pas,0,-.28);
}
// Tirant fin entre deux points, pour la corde et les élastiques.
function lien(p, mat, a, b, r) {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const o = p(mat, () => new THREE.CylinderGeometry(r,r,v.length(),6));
  o.position.set(...a).addScaledVector(v,.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
}
function bille(p, mat, x,y,z, w,h=w,l=w) {
  p(mat, () => new THREE.SphereGeometry(1,10,6).scale(w,h,l),x,y,z);
}
function bague(p, mat, y,z,r,e = .004) {
  p(mat, () => new THREE.TorusGeometry(r,e,5,16),0,y,z);
}

export const SPECIALES = {
  rpg(g,m) {
    const p = base(g,m,"rpg");
    p.tube(m.olive,-.34,.645,.05,.07,{s:18});
    p.tube(m.metal,-.37,-.29,.074,.07,{r2:.051});
    p.tube(m.rubber,-.371,-.369,.062,.07);
    p.tube(m.wood,-.245,-.04,.054,.07);
    for (const z of [-.24,-.05,.22,.3,.59,.644]) p.tube(m.metal,z-.008,z+.008,.056,.07);
    plaque(p,m.poly,.036,.098,.044,-.008,.26);
    nervures(p,m.rubber,.039,.075,-.008,.247,3,.013);
    plaque(p,m.metal,.032,.055,.082,.111,.18,.046);
    p.tube(m.steel,.117,.247,.019,.145,{x:.046});
    p.tube(m.lens,.115,.118,.016,.145,{x:.046});
    const q = projectile(g,"rpg",.07,.75);
    q(m.olive, () => tourne([[.035,-.125],[.035,-.097],[.046,-.086],[.046,-.055],[.032,.015],[.009,.092],[.001,.1]],18));
    q.tube(m.gold,-.078,-.066,.047,0);
    q.tube(m.steel,.071,.099,.016,0,{r2:.006});
    return { muzzle:[0,.07,.68], fore:.26, port:[0,.07,.66] };
  },
  flamethrower(g,m) {
    const p = base(g,m,"flamme");
    p.profil(m.steel,[[-.055,.018],[-.055,.068],[-.02,.088],[.18,.088],[.25,.066],[.25,.02],[.175,.012],[.15,-.006],[.08,-.006],[.065,.018]],.054);
    p(m.red, () => tourne([[0,-.13],[.047,-.13],[.06,-.119],[.06,-.11],[.056,-.107],[.056,.078],[.06,.085],[.06,.094],[.036,.112],[.026,.114],[.026,.13],[0,.13]],18).rotateX(-X),0,-.08,.12,0,"mag");
    p.tube(m.metal,.18,.566,.019,.055);
    canon(p,m.steel,.53,.615,.028,.055);
    for (let i=0;i<7;i++) p.tube(m.steel,.32+i*.025,.331+i*.025,.026,.055);
    plaque(p,m.poly,.044,.067,.07,.004,.25);
    p.tube(m.gold,.26,.597,.006,.021,{x:.018});
    bille(p,m.orange,.018,.023,.601,.011,.014,.024);
    goupille(p,m.metal,.073,.061,.066,.026);
    goupille(p,m.white,.075,.061,.066,.021);
    plaque(p,m.red,.077,.004,.018,.066,.07,0,-.78);
    return { muzzle:[0,.055,.62], fore:.25 };
  },
  grenadelauncher(g,m) {
    const p = base(g,m,"grenade");
    crosse(p,m,m.olive);
    plaque(p,m.metal,.053,.076,.105,.047,-.004);
    p.tube(m.olive,.042,.201,.07,.04,{s:24});
    for (let i=0;i<6;i++) {
      const x = .047*Math.sin(i*Math.PI/3), y = .04+.047*Math.cos(i*Math.PI/3);
      p.tube(m.metal,.055,.188,.024,y,{x});
      p.tube(m.rubber,.2,.203,.019,y,{x});
    }
    for (const z of [.048,.195]) p.tube(m.steel,z-.006,z+.006,.072,.04,{s:24});
    canon(p,m.metal,.201,.595,.035,.06);
    plaque(p,m.poly,.052,.062,.145,.003,.303);
    nervures(p,m.rubber,.056,.047,0,.258,6,.018);
    plaque(p,m.olive,.033,.018,.262,.114,.121);
    poseRail(p,m.metal,.008,.215,.123);
    bague(p,m.steel,.06,.581,.036);
    return { muzzle:[0,.06,.6], fore:.3, port:[0,.06,.2] };
  },
  flaregun(g,m) {
    const p = base(g,m,"fusee",m.red);
    p.profil(m.red,[[-.032,.011],[-.04,.062],[-.022,.083],[.063,.083],[.112,.05],[.105,.013]],.044);
    canon(p,m.orange,.064,.228,.027,.06);
    for (const z of [.077,.12,.204]) p.tube(m.metal,z,z+.009,.028,.06);
    goupille(p,m.steel,.056,.03,.078,.011);
    goupille(p,m.poly,.057,.03,.078,.005);
    plaque(p,m.metal,.015,.033,.018,.083,-.024,0,-.52);
    plaque(p,m.red,.008,.014,.018,.091,.195);
    nervures(p,m.poly,.045,.021,.054,-.016,4,.012);
    return { muzzle:[0,.06,.23] };
  },
  crossbow(g,m) {
    const p = base(g,m,"arbalete",m.wood);
    crosse(p,m,m.wood);
    p.profil(m.wood,[[-.1,.015],[-.1,.063],[.51,.063],[.483,.02],[.36,.02],[.315,-.012],[.185,-.012],[.129,.015]],.05);
    for (const s of [-1,1]) {
      plaque(p,m.steel,.011,.01,.47,.066,.247,s*.015);
      plaque(p,m.metal,.31,.031,.029,.045,.419,s*.145).rotation.y=s*.27;
      p(m.gold,()=>new THREE.CylinderGeometry(.025,.025,.034,14),s*.286,.05,.38);
      lien(p,m.rubber,[s*.3,.074,.38],[0,.074,.047],.0025);
    }
    nervures(p,m.poly,.052,.024,.012,.21,5,.019);
    const q = projectile(g,"carreau",.075,.25);
    q.tube(m.steel,-.2,.183,.006,0);
    q.tube(m.metal,.17,.233,.015,0,{r2:.0005,s:5});
    plaque(q,m.red,.004,.029,.051,0,-.165);
    return { muzzle:[0,.075,.5], fore:.25, port:[0,.075,.3] };
  },
  harpoon(g,m) {
    const p = base(g,m,"harpon",m.rubber);
    p.profil(m.olive,[[-.195,-.038],[-.195,.034],[-.12,.048],[.225,.048],[.25,.012],[.17,-.029],[.085,-.029],[.062,.01],[-.032,.01],[-.14,-.025]],.057);
    p.tube(m.steel,.152,.59,.027,.03);
    p.tube(m.metal,.02,.766,.007,.065);
    p.tube(m.steel,.735,.828,.021,.065,{s:6,r2:.0004});
    p.profil(m.steel,[[.697,.034],[.756,.065],[.786,.065],[.745,.037],[.747,.05]],.008,{b:.001});
    for (const z of [.227,.548]) p.tube(m.rubber,z,z+.025,.032,.03);
    goupille(p,m.metal,.096,-.011,.118,.034);
    for (let i=0;i<4;i++) p(m.tan,()=>new THREE.TorusGeometry(.031,.004,5,16).rotateY(X),.033+i*.007,-.011,.118);
    lien(p,m.tan,[.043,-.04,.118],[.029,.007,.558],.002);
    return { muzzle:[0,.065,.82] };
  },
  slingshot(g,m) {
    const p = crayon(g,"special.fronde");
    p(m.wood,()=>tourne([[0,-.067],[.017,-.064],[.014,-.044],[.012,.021],[.019,.048],[.012,.066],[0,.068]],12).rotateX(-X));
    for (let i=0;i<7;i++) p(m.tan,()=>new THREE.TorusGeometry(.014,.003,5,12).rotateX(X),0,-.042+i*.009,0);
    for (const s of [-1,1]) {
      lien(p,m.wood,[0,.043,0],[s*.036,.086,.018],.012);
      lien(p,m.wood,[s*.036,.082,.018],[s*.036,.137,.018],.01);
      bille(p,m.red,s*.036,.128,.018,.012,.009,.012);
      lien(p,m.rubber,[s*.036,.128,.018],[s*.012,.123,-.021],.0035);
    }
    plaque(p,m.wood,.033,.02,.006,.123,-.023);
    bille(p,m.steel,0,.124,-.012,.011);
    return { muzzle:[0,.13,.05] };
  },
  railgun(g,m) {
    const p = base(g,m,"rail");
    crosse(p,m,m.poly,-.26);
    p.profil(m.white,[[-.064,.023],[-.064,.104],[-.038,.13],[.287,.13],[.33,.112],[.46,.112],[.49,.083],[.448,.035],[.221,.035],[.186,.01],[.014,.01]],.07);
    p(m.cyan,()=>bloc(.04,.05,.1),0,-.015,.07,0,"mag");
    poseRail(p,m.metal,.075,.307,.13);
    lunette(p,m,m.lens,{y:.168,yr:.137,z:.201,l:.241,r:.016});
    for (const s of [-1,1]) {
      plaque(p,m.metal,.018,.051,.393,.09,.633,s*.025);
      plaque(p,m.cyan,.004,.009,.37,.09,.622,s*.034);
      plaque(p,m.steel,.006,.017,.22,.078,.214,s*.036,-.08);
    }
    for (const z of [.471,.555,.64]) bague(p,m.cyan,.09,z,.041,.006);
    canon(p,m.metal,.766,.84,.024,.09);
    nervures(p,m.poly,.072,.033,.084,-.02,5,.016);
    return { muzzle:[0,.09,.84], fore:.32, top:[0,.13,.215], under:[0,.02,.44] };
  },
  pulse(g,m) {
    const p = base(g,m,"pulse");
    crosse(p,m,m.poly,-.28);
    p.profil(m.white,[[-.09,.047],[-.09,.099],[-.056,.13],[.151,.13],[.211,.094],[.211,.036],[.159,.013],[-.022,.013]],.085);
    p(m.shockBlue,()=>tourne([[0,-.065],[.026,-.065],[.031,-.059],[.031,-.05],[.027,-.047],[.027,.057],[.023,.065],[0,.065]]).rotateX(-X),0,-.03,.13,0,"mag");
    p.tube(m.shockBlue,.195,.391,.04,.08);
    for (const z of [.215,.27,.325]) bague(p,m.steel,.08,z,.05,.01);
    plaque(p,m.poly,.048,.041,.182,.006,.273);
    p(m.metal,()=>tourne([[.043,-.09],[.052,-.068],[.073,.006],[.113,.07],[.116,.084],[.108,.09],[.1,.08],[.079,.047],[.05,.02]],24),0,.08,.46);
    p.tube(m.shockBlue,.498,.524,.083,.08,{s:24});
    for (const r of [.034,.065]) bague(p,m.steel,.08,.524,r);
    for (const s of [-1,1]) for (const r of [.018,.032])
      p(m.shockBlue,()=>new THREE.TorusGeometry(r,.003,5,16).rotateY(X),s*.043,.073,.057);
    return { muzzle:[0,.08,.56], fore:.27 };
  },
  charge(g,m) {
    const p = base(g,m,"charge");
    p.profil(m.white,[[-.047,.045],[-.028,.086],[.077,.086],[.106,.072],[.106,.032],[.067,.01],[-.013,.01]],.044);
    p(m.cyan,()=>bloc(.034,.02,.045),0,-.077,-.019,-.22,"mag");
    canon(p,m.metal,.081,.17,.023,.062);
    for (const z of [.116,.151]) bague(p,m.cyan,.062,z,.025,.006);
    for (const s of [-1,1]) {
      plaque(p,m.poly,.005,.023,.084,.054,.031,s*.022);
      for (let i=0;i<4;i++) plaque(p,m.cyan,.006,.007+i*.003,.01,.052,.004+i*.017,s*.023);
    }
    plaque(p,m.metal,.021,.011,.03,.089,-.008);
    return { muzzle:[0,.062,.17], top:[0,.09,.05] };
  },
  ricochet(g,m) {
    const p = base(g,m,"rebond");
    crosse(p,m,m.white);
    p.profil(m.white,[[-.081,.029],[-.062,.089],[.251,.089],[.32,.076],[.36,.053],[.334,.019],[.188,.019],[.158,.004],[.006,.004]],.053);
    p(m.cyan,()=>bloc(.035,.12,.05),0,-.05,.15,0,"mag");
    canon(p,m.steel,.304,.58,.019,.055);
    for (const z of [.42,.5]) {
      p.tube(m.poly,z-.022,z+.022,.027,.055);
      bague(p,m.cyan,.055,z,.029,.007);
    }
    for (const s of [-1,1]) {
      plaque(p,m.poly,.005,.046,.237,.048,.106,s*.027);
      for (let i=0;i<4;i++) plaque(p,m.cyan,.006,.006,.052,.048,.03+i*.044,s*.028,i%2 ? .55 : -.55);
    }
    poseRail(p,m.steel,-.035,.13,.089);
    return { muzzle:[0,.055,.58], fore:.26 };
  },
  drumshot(g,m) {
    const p = base(g,m,"tambour");
    crosse(p,m,m.metal,-.33);
    p.profil(m.metal,[[-.08,.018],[-.08,.076],[-.049,.1],[.282,.1],[.31,.072],[.274,.021],[.183,.021],[.159,-.008],[.082,-.008],[.052,.014]],.055);
    tambour(p,m.metal,.1,.072);
    g.getObjectByName("mag").scale.setScalar(1.36);
    plaque(p,m.olive,.076,.048,.27,.078,.17);
    poseRail(p,m.steel,-.047,.293,.102);
    canon(p,m.steel,.281,.7,.019,.068);
    plaque(p,m.olive,.058,.062,.21,.061,.39);
    nervures(p,m.poly,.061,.038,.055,.316,8,.021);
    goupille(p,m.gold,.08,.079,.083,.006);
    p.tube(m.metal,.615,.687,.024,.068);
    for (const z of [.626,.646,.666]) bague(p,m.steel,.068,z,.024,.002);
    return { muzzle:[0,.068,.7], fore:.3, top:[0,.106,.1], under:[0,.036,.44] };
  },
  elephant(g,m) {
    const p = base(g,m,"elephant",m.wood);
    crosse(p,m,m.wood,-.34);
    p.profil(m.metal,[[-.072,.025],[-.072,.068],[-.044,.099],[.17,.099],[.209,.058],[.145,.013],[-.034,.013]],.079);
    for (const s of [-1,1]) {
      canon(p,m.steel,.144,.776,.026,.075,s*.026);
      plaque(p,m.gold,.004,.031,.129,.057,.045,s*.04);
      plaque(p,m.wood,.005,.021,.114,.057,.045,s*.041);
    }
    plaque(p,m.metal,.012,.009,.6,.097,.458);
    plaque(p,m.gold,.108,.054,.035,.075,.27);
    p.tube(m.metal,.12,.564,.013,.025);
    p(m.wood,()=>tourne([[0,-.097],[.023,-.097],[.029,-.089],[.029,-.075],[.026,-.069],[.026,.065],[.03,.074],[.03,.087],[.023,.097],[0,.097]],16).scale(1.32,.86,1),0,.028,.27,0,"pump");
    goupille(p,m.gold,.09,.058,.105,.009);
    bille(p,m.gold,0,.105,.749,.005);
    return { muzzle:[0,.075,.78], fore:.25, top:[0,.1,.06], under:[0,.02,.42], port:[0,.03,.08], rail:true };
  },
  chicken(g,m) {
    const p = lanceur(g,m,"poule",m.olive,.09,.08);
    // Deux ailes plaquées sur le tube, un œuf dans le viseur.
    for (const s of [-1,1]) for (let i=0;i<3;i++)
      bille(p,m.tan,s*.077,.063+i*.023,.162+i*.026,.012,.021,.075);
    bille(p,m.chicken,0,.181,.11,.013,.02,.013);
    const q = projectile(g,"poule",.09,.5);
    bille(q,m.chicken,0,0,.009,.055,.055,.059);
    for (let i=-1;i<=1;i++) bille(q,m.comb,0,.054-i*i*.008,.01+i*.022,.011,.026,.015);
    for (const s of [-1,1]) {
      bille(q,m.white,s*.029,.012,.051,.014);
      bille(q,m.poly,s*.03,.014,.062,.006);
      bille(q,m.comb,s*.009,-.028,.054,.011,.022,.011);
    }
    q.tube(m.beak,.05,.093,.019,-.003,{s:5,r2:.001});
    return { muzzle:[0,.09,.52], fore:.25 };
  },
  sausage(g,m) {
    const p = lanceur(g,m,"grill",m.red,.08,.05);
    for (let i=0;i<6;i++) bague(p,m.steel,.08,.174+i*.026,.051,.003);
    const q = projectile(g,"saucisse",.08,.5);
    q(m.sausage,()=>new THREE.CapsuleGeometry(.035,.1,5,14).rotateX(X));
    q.tube(m.sausage,.081,.099,.006,0,{r2:.015,s:7});
    bague(q,m.tan,0,.086,.007,.002);
    // Moutarde en zigzag.
    for (let i=0;i<6;i++) plaque(q,m.beak,.025,.006,.005,.033,-.01+i*.011).rotation.y=i%2 ? .49 : -.49;
    return { muzzle:[0,.08,.52], fore:.25 };
  },
  pillow(g,m) {
    const p = lanceur(g,m,"sieste",m.tan,.11,.09);
    for (const s of [-1,1]) {
      // Trois petits Z en relief sur chaque flanc.
      for (let i=0;i<3;i++) {
        const z=.124+i*.077, y=.091+i*.016, x=s*.092;
        for (const dy of [-.02,.02]) plaque(p,m.pillow,.009,.007,.04,y+dy,z,x);
        plaque(p,m.pillow,.009,.007,.055,y,z,x,.82);
      }
    }
    const q = projectile(g,"oreiller",.11,.52);
    q(m.pillow,()=>{
      const geo = new THREE.BoxGeometry(.18,.106,.1,10,6,6), a = geo.attributes.position;
      for (let i=0;i<a.count;i++) {
        const x=a.getX(i), y=a.getY(i), z=a.getZ(i);
        const gonfle=(1-(x/.09)**2)*(1-(y/.053)**2);
        a.setXYZ(i,x*(1-.08*(z/.05)**2),y*(1-.14*(z/.05)**2),z*(.26+.91*gonfle));
      }
      geo.computeVertexNormals();
      return geo;
    });
    for (const s of [-1,1]) {
      plaque(q,m.s1Pink,.18,.004,.005,s*.053,0);
      plaque(q,m.s1Pink,.004,.106,.005,0,0,s*.09);
    }
    plaque(q,m.white,.026,.016,.004,-.029,0,.102);
    return { muzzle:[0,.11,.55], fore:.25 };
  },
};

function lanceur(g,m,id,mat,y,r) {
  const p = base(g,m,id,id==="poule" ? m.wood : m.poly);
  p(mat,()=>tourne([[0,-.275],[r*.9,-.275],[r,-.26],[r,.243],[r*1.06,.25],[r*1.06,.275],[r*.89,.275],[r*.89,.2],[0,.2]],20),0,y,.22);
  for (const z of [-.01,.063,.382,.473]) bague(p,m.metal,y,z,r,.006);
  plaque(p,m.wood,.046,.071,.085,y-r-.022,.25);
  goupille(p,m.gold,r*2+.01,y,.029,.012);
  return p;
}
