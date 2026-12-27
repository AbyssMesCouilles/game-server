const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../shared/stats");
const layout = require("../shared/fixtures");
const maps = require("../src/maps");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
global.location=new URL("http://localhost");
global.window={addEventListener(){}};global.document={addEventListener(){}};

const guns = ["dragon","drumshot","elephant","ducks"];
const objects = ["breadstick","chair","crt","extinguisher"];
const newMaps = ["casino","funfair","market","tokyo","nordik","apocalypse"];
const client = {sessionId:"a"};
const aim = {o:{x:0,y:1.55,z:0},d:{x:0,y:0,z:1}};
const player = () => ({x:0,y:0,z:0,ry:0,hp:100,ar:0,sh:0,team:-1,hits:0,shots:0,sl:-1,
  inv:Array.from({length:5},()=>({k:"",a:0,n:0,r:0}))});
function room() {
  const r=Object.create(PlaygroundRoom.prototype);
  r.state={mode:"playground",phase:"live",players:new Map([["a",player()]]),pickups:new Map(),projs:new Map(),deploys:new Map()};
  for(const key of ["props","npcs","prefs","last","rtt","projs","accs","reloads","history","dropInfo","furniture","burns","lastHurt","healStart","adren"])r[key]=new Map();
  const boxes=[]; boxes.near=()=>boxes;
  return Object.assign(r,{M:{inHole:()=>false},boxes,alive:()=>true,gravK:1,events:[],
    broadcast(type,m){this.events.push([type,m]);},shotFx(m){this.events.push(["shot",m]);},
    targetsFor:()=>[],umbrellaRay:()=>null,umbrellaAt:()=>null,clientOf:()=>null,notifyNews(){}});
}
function equip(r,kind){
  const p=r.state.players.get("a");
  r.setSlot(p,0,kind,0,null,1,"a");p.sl=0;r.refreshWeapon("a");
  return p;
}

test("Le butin aléatoire contient les quatre armes et aucun meuble",()=>{
  for(const k of guns) {
    const r=room();r.enabled=[k];r.M.spots=[[0,0,0]];
    assert.ok(S.def(k).spawn>0);
    r.spawnPickup();
    const [id,pk]=r.state.pickups.entries().next().value;
    assert.equal(pk.kind,k);
    assert.equal(pk.ammo,65535);
    assert.equal(S.rollRarity(k)>=0,true);
    assert.ok(id.startsWith("p"));
  }
  for(const k of objects)assert.equal(S.def(k).spawn,0);
});

test("Tir serveur, nombre de plombs, consommation et délai de chaque arme",()=>{
  for(const k of guns){
    const r=room(),p=equip(r,k),d=S.def(k);
    const msg={...aim,d:Array(d.pellets||1).fill(aim.d)};
    r.onFire(client,msg);r.onFire(client,msg);
    assert.equal(p.inv[0].a,d.mag-1,k);
    assert.equal(p.shots,1);
    assert.equal(r.events[0][1].ends.length,d.pellets||0);
    r.last.set("afire",Date.now()-d.cd);
    r.onFire(client,msg);
    assert.equal(p.shots,2);
  }
});

test("Le canard poursuit le zombie plutôt que l'allié puis explose une fois",()=>{
  const r=room();
  equip(r,"ducks");r.onFire(client,aim);
  const [pr]=r.projs.values();
  assert.equal(pr.kind,"duck");
  r.state.players.set("b",{...player(),x:-.1,z:.3});
  r.horde={forTargets:fn=>fn({x:.7,y:0,z:7},"z:1")};
  const bursts=[];r.explodeAt=(...args)=>bursts.push(args);
  r.stepProj(pr,.03);
  assert.ok(pr.vx>0);
  assert.equal(r.projs.size,1);
  for(let i=0;i<100 && r.projs.size;i++)r.stepProj(pr,.05);
  assert.equal(r.state.projs.size,0);
  assert.equal(bursts.length,1);
  assert.equal(bursts[0][6],"ducks");
  assert.equal(bursts[0][3],S.def("ducks").proj.explode.r);
});

test("Dragon enflamme la cible et le fusil à éléphant la repousse",()=>{
  const r=room(),t=player(); r.state.players.set("b",t);
  const hits=new Map([["b",{v:24,d:[0,0,1],head:false}]]);
  r.flushDamage("a",hits,S.stats("dragon"));
  assert.equal(r.burns.get("b").weapon,"dragon");
  r.flushDamage("a",hits,S.stats("elephant"));
  assert.equal(r.events.at(-1)[1].impulse.z,14);
});

test("Les perforantes passent une partie du gilet, sans ignorer le bouclier",()=>{
  const hp=mods=>{
    const r=room(),t={...player(),ar:100,sh:10};
    r.state.players.set("b",t);
    r.flushDamage("a",new Map([["b",{v:50,d:[0,0,1]}]]),S.stats("ar",0,mods));
    assert.equal(t.sh,0);assert.equal(t.ar,60);
    return t.hp;
  };
  assert.ok(hp(["apRounds"])<hp([]));
});

test("Prise du décor unique, bloquée à travers un mur, remplacement aux pieds",()=>{
  const r=room(),a=equip(r,"ar"),b=player();r.state.players.set("b",b);
  for(let i=1;i<5;i++)r.setSlot(a,i,"pistol",0,null,1,"a");
  const pk={kind:"breadstick",x:0,y:0,z:1.4,n:1,rar:0,ammo:5};
  r.furniture.set("fixed-0",pk);
  r.boxes.push({min:[-2,0,.5],max:[2,3,.6]});
  r.manualPickup(client,"fixed-0");assert.equal(a.weapon,"ar");
  r.boxes.pop();r.manualPickup(client,"fixed-0");
  r.manualPickup({sessionId:"b"},"fixed-0");
  assert.equal(a.weapon,"breadstick");assert.equal(a.inv[0].a,5);
  assert.equal(b.sl,-1);
  assert.equal(r.furniture.size,0);
  assert.equal(r.state.pickups.size,1);
  const [drop]=r.state.pickups.values();
  assert.equal(drop.kind,"ar");assert.equal(drop.z,a.z);
  assert.equal(r.events.filter(([type])=>type==="furniture").length,1);
});

test("Un coup validé consomme une seule utilisation jusqu'à épuisement",()=>{
  for(const k of ["breadstick","extinguisher"]){
    const r=room(),p=equip(r,k),n=S.def(k).uses;
    assert.equal(p.inv[0].a,n);
    for(let i=n-1;i>=0;i--){
      r.last.clear();r.onMelee(client);r.onMelee(client);
      assert.equal(p.inv[0].a,i);
    }
    assert.equal(p.weapon,"fists");
    assert.equal(r.events.length,n);
  }
});

test("TV lancée, trajectoire et dégâts réels, brisée sans réapparition au sol",()=>{
  const r=room(),p=equip(r,"crt");r.gravK=.42;r.onThrow(client,aim);
  const [pr]=r.projs.values();
  assert.equal(pr.kind,"thrown_crt");assert.equal(pr.grav,12*.42);
  assert.equal(p.weapon,"fists");
  let amount=0;r.damage=(_a,_b,n)=>{amount=n};r.stun=()=>{};
  r.projEnd(pr,{sid:"b",t:player()});
  assert.equal(amount,Math.round(S.stats("crt").throwable.dmg));
  assert.equal(r.state.pickups.size,0);assert.equal(r.projs.size,0);
  assert.equal(r.events.at(-1)[1].k,"crt");
});

test("Décor déterministe et mobilier accessible sur les six cartes, y compris sous terre",()=>{
  for(const {id} of [...maps.list(),{id:"apocalypse"}]){
    const m=maps.get(id),raw=require("../public/data/maps/"+id+".json");
    const fixtures=layout(require("../shared/panes")(raw)).fixtures;
    assert.deepEqual(m.data.fixtures,fixtures,id);
    if(newMaps.includes(id))assert.deepEqual(new Set(fixtures.map(f=>f.k)),new Set(objects),id);
    for(const [i,p] of fixtures.entries()){
      assert.ok(!m.spots.some(([x,y,z])=>Math.hypot(x-p.x,z-p.z)<.75 && Math.abs(y-p.y)<1),id);
      if(!newMaps.includes(id))continue;
      const r=room(),a=r.state.players.get("a"),key="fixed-"+i;
      r.boxes=m.boxes; r.furniture.set(key,{...p,kind:p.k,rar:0,n:1,ammo:S.def(p.k).uses||0});
      Object.assign(a,{x:p.x,y:p.y,z:p.z+1.25});
      r.manualPickup(client,key);
      assert.equal(a.weapon,p.k,id+" "+key);
    }
  }
});

test("Les quatre armes tirent depuis un départ de chaque nouvelle carte, à travers le protocole compact",()=>{
  const wire=require("../shared/wire");
  for(const id of newMaps){
    const M=maps.get(id);
    const [x,y,z]=M.spawns[0];
    for(const k of guns){
      const r=room(),p=equip(r,k);
      r.boxes=M.boxes;r.M=M;
      Object.assign(p,{x,y,z});
      const packet=wire.fire({x,y:y+1.55,z},Array(S.def(k).pellets||1).fill(aim.d),1,null,0);
      r.onFire(client,wire.readFire(packet));
      assert.equal(p.shots,1,id+" "+k);
      assert.equal(wire.readShot(wire.shot(r.events[0][1])).w,k);
    }
  }
});

test("Modèles 3D, baguette qui raccourcit réellement, meubles instanciés et retirés",async()=>{
  const T=await import("three");
  const {makeFixtureItem,makeItem}=await import("../public/js/items.js");
  const {installFixtures}=await import("../public/js/fixtures.js");
  const size=o=>new T.Box3().setFromObject(o).getSize(new T.Vector3());
  for(const k of [...guns,...objects]) assert.ok(size(makeItem(k)).length()>0,k);
  const chair=size(makeFixtureItem("chair"));
  assert.ok(chair.y>=.99 && chair.z>.53);
  assert.ok(size(makeItem("chair")).y<.2);
  const baguette=makeItem("breadstick"),other=makeItem("breadstick"),total=size(other).z;
  let prev=Infinity;
  for(let i=5;i>0;i--){
    baguette.userData.wear(i);const next=size(baguette).z;
    assert.ok(next<prev);assert.equal(size(other).z,total);prev=next;
  }
  const scene=new T.Scene(), map=maps.get("nordik").data;
  let remove;
  const group=installFixtures({scene,world:{map},room:{onMessage:(name,fn)=>{remove=fn}}});
  assert.ok(scene.children.length<=4);
  const keys=[...group.props.keys()];
  for(const key of keys){
    remove([key,key]);
    assert.equal(scene.children.reduce((n,o)=>n+o.count,0),group.props.size);
  }
  group.dispose();assert.equal(scene.children.length,0);
});

test("Mods débloqués et compatibles, effets réels et couleurs d'amélioration",async()=>{
  const {makeItem}=await import("../public/js/items.js");
  const {comparison}=await import("../public/js/weaponui.js");
  for(const mod of ["drum","apRounds","shortbarrel","folding"]){
    const equipped={ar:{[S.MODS[mod].slot]:mod}};
    assert.deepEqual(S.activeMods("ar",equipped,[]),[]);
    assert.deepEqual(S.activeMods("ar",equipped,[mod]),[mod]);
    const html=comparison("ar",0,[mod]);
    assert.match(html,/class="gain"/);assert.match(html,/class="loss"/);
    assert.doesNotMatch(html,/NaN|undefined/);
    for(const k in S.W)if(S.compatible(mod,k))assert.ok(makeItem(k,[mod]).children.length);
  }
  assert.equal(S.stats("ar",0,["drum"]).mag,S.def("ar").mag+9);
  assert.equal(S.stats("ar",0,["folding"]).move,1.06);
  assert.ok(makeItem("ar",["shortbarrel"]).userData.muzzle.z<makeItem("ar").userData.muzzle.z);
  assert.ok(makeItem("drumshot",["drum"]).userData.mag);
});

test("Poussée de l’extincteur en jeu, plafond de vitesse et arrêt sans réserve",async()=>{
  const {Arsenal}=await import("../public/js/arsenal.js");
  const {Vector3}=await import("three");
  let sent=0;
  const game={...Arsenal,st:S.stats("extinguisher"),kind:"extinguisher",sl:0,ammo:[24],ammoLock:[],vel:new Vector3(),onGround:true,
    room:{send(){sent++;}},camera:{getWorldDirection:v=>v.set(0,-.8,.6)},canAct:()=>true,faceAim(){},sendState(){},extinguisherFx(){},renderAmmo(){}};
  for(let i=0;i<28;i++){game.meleeReady=0;game.melee();}
  assert.equal(sent,24);assert.equal(game.onGround,false);
  assert.ok(game.vel.z<0 && game.vel.z>=-15.001 && game.vel.y>0 && game.vel.y<=10);
});

test("La viande Deluxe retombe sur les dalles des catacombes",()=>{
  const r=room();
  r.M=maps.get("apocalypse");r.boxes=r.M.boxes;
  let lure;
  r.horde={addLure(...args){lure=args;}};
  r.projEnd({kind:"meat",item:"meatDeluxe",owner:"a",x:1,y:-4.34,z:-6},null);
  assert.equal(lure[1],-4.42);
  assert.equal(lure[5],"meatDeluxe");
});

test("Invitation du client seulement à courte portée et en vue directe du meuble",async()=>{
  const {Arsenal}=await import("../public/js/arsenal.js");
  const {Vector3}=await import("three");
  const game={...Arsenal,room:{state:{mode:"playground",pickups:new Map()}},world:{raycast:()=>null},
    pickups:new Map(),pickLabels:new Map(),inv:[],myMods:()=>[],placeFor:()=>({i:0}),
    dom:{pickCard:{classList:{toggle(){}},dataset:{}}},pos:new Vector3()};
  for(const kind of objects){
    game.furniture={props:new Map([["fixed-7",{kind,x:0,y:0,z:1.2,rar:0,n:1}]])};
    game.world.raycast=()=>null;game.scanPickups();
    assert.equal(game.pickTarget,"fixed-7");
    assert.doesNotMatch(game.dom.pickCard.innerHTML,/automatique/);
    game.world.raycast=()=>.65;game.scanPickups();
    assert.equal(game.pickTarget,null);
  }
});

test("Les canards en vol partagent la géométrie avec des ailes indépendantes",async()=>{
  const {Arsenal}=await import("../public/js/arsenal.js");
  const {Scene}=await import("three");
  const projs={onAdd(fn){this.add=fn;},onRemove(fn){this.remove=fn;}};
  const game={...Arsenal,room:{state:{projs}},scene:new Scene(),projMeshes:new Map(),spatial:()=>({vol:1})};
  game.bindProjectiles();
  const data={kind:"duck",x:0,y:1,z:0,vx:0,vy:0,vz:21,onChange(){}};
  projs.add(data,"j1");projs.add(data,"j2");
  game.updateProjectiles(.02);
  const [one,two]=game.scene.children;
  assert.equal(one.children.length,3);
  assert.equal(one.children[0].geometry,two.children[0].geometry);
  assert.notEqual(one.userData.wings[0],two.userData.wings[0]);
  assert.notEqual(one.userData.wings[0].rotation.z,0);
  projs.remove(null,"j1");projs.remove(null,"j2");
  assert.equal(game.scene.children.length,0);
});
