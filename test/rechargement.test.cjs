const test = require("node:test"), assert = require("node:assert/strict");
const {registerHooks}=require("node:module");
registerHooks({load(url,context,next){
  if(url.endsWith(".json")) context={...context,importAttributes:{type:"json"}};
  return next(url,context);
}});
global.location=new URL("http://localhost");
global.window={addEventListener(){},matchMedia:()=>({matches:false})};
global.localStorage={getItem(){}};
global.document={addEventListener(){},getElementById:()=>null};
let T, Character, makeItem, ObjetsJetes, mainGauche;
test.before(async () => {
  T = await import("three");
  ({ Character } = await import("../public/js/character.js"));
  ({ makeItem } = await import("../public/js/items.js"));
  ({ ObjetsJetes } = await import("../public/js/objetsJetes.js"));
  ({ mainGauche } = await import("../public/js/rechargement.js"));
});
function setup(t) {
  const scene = new T.Scene(), pos = new T.Vector3();
  const fx = new ObjetsJetes({ scene, pos, fx: {}, spatial: () => ({ vol: 0 }), detail: { ground: () => ({ y: 0, bounce: .4 }) } });
  t.after(() => { fx.dispose(); assert.equal(scene.children.length, 0); });
  return fx;
}
function joueur(held, held2 = null) {
  const root = new T.Group();
  root.add(held);
  if (held2) root.add(held2);
  return Object.assign(Object.create(Character.prototype), { root, held, held2, healing: "", healItems: {}, handMag: null });
}
test("chute, rebonds et repos identiques à 30, 144 et 1000 i/s", t => {
  const fx = setup(t);
  t.mock.method(Math, "random", () => .73);
  function chute(fps) {
    const src = new T.Mesh(new T.BoxGeometry(.02, .15, .055));
    src.position.y = 1.4;
    const o = fx.ajoute(src, new T.Vector3(1, .4, .2), 6, "metal");
    const etapes = [];
    for (let i = 1; i <= fps * 3; i++) {
      fx.tick(1 / fps);
      if (!(i % (fps / 2))) etapes.push([...o.position, ...o.quaternion]);
    }
    assert.ok(fx.L[0].pose_);
    assert.ok(Math.abs(o.position.y - .013) < .001);
    for (let i = 0; i < fps * 6; i++) fx.tick(1 / fps);
    assert.equal(fx.L.length, 0);
    return etapes;
  }
  const ref = chute(30);
  for (const fps of [144, 1000]) assert.deepEqual(chute(fps), ref);
});
for (const mod of ["", "extmag", "drum", "s0_drum"]) {
  test("un seul lâcher et annulation immédiate " + mod, t => {
    const fx = setup(t), it = makeItem("ar", mod ? [mod] : []), c = joueur(it);
    const mag = it.userData.mag;
    if (mod === "s0_drum") assert.equal(mag.children.length, 1);
    for (const k of [.13, .22, .25, .43]) {
      const st = { mode: "mag", k };
      c.setReloadState(st);
      c.animateParts(it, st);
      mainGauche(c, it, st, { rest: new T.Vector3(), poche: new T.Vector3(), poignee: new T.Vector3() });
    }
    assert.equal(fx.L.length, 1);
    assert.ok(c.handMag && !mag.visible);
    c.setReloadState(null);
    assert.equal(c.handMag, null);
    assert.ok(mag.visible && mag.position.equals(mag.userData.home));
    c.animateParts(it, { mode: "mag", k: .51 });
    assert.equal(fx.L.length, 2);
  });
}
test("deux mains, fin distante et mort en plein geste", t => {
  const fx = setup(t), c = joueur(makeItem("ar"), makeItem("ar"));
  c.playReload("mag", 1);
  c.remoteReload.start -= 300;
  const st = c.currentReload();
  for (const it of [c.held, c.held2]) c.animateParts(it, st);
  assert.equal(fx.L.length, 2);
  c.remoteReload.start -= 1000;
  assert.equal(c.currentReload(), null);
  for (const it of [c.held, c.held2]) {
    assert.ok(it.userData.mag.visible);
    c.animateParts(it, { mode: "mag", k: .15 });
  }
  c.startRagdoll();
  for (const it of [c.held, c.held2]) assert.ok(it.userData.mag.position.equals(it.userData.mag.userData.home));
});
test("pompe, culasse et roquette restaurées", () => {
  for (const [kind, mode, name] of [["shotgun","pump","pump"],["rpg","rocket","payload"],["sniper_tac","single","bolt"]]) {
    const it = makeItem(kind), c = joueur(it), p = it.userData[name];
    assert.ok(p, kind);
    c.animateParts(it, { mode, k: .4 });
    assert.ok(!p.visible || !p.position.equals(p.userData.home));
    c.setReloadState(null);
    assert.ok(p.visible && p.position.equals(p.userData.home));
  }
});
test("changement d’arme avant le retour en main", t => {
  setup(t);
  const it = makeItem("ar"), c = joueur(it);
  c.itemCache = new Map([["ar||", it]]);
  c.heldKey = "ar||";
  c.animateParts(it, { mode: "mag", k: .35 });
  assert.equal(it.userData.mag.visible, false);
  c.setWeapon("shotgun");
  assert.ok(it.userData.mag.visible);
  c.setWeapon("ar");
  assert.equal(c.held, it);
  assert.ok(it.userData.mag.position.equals(it.userData.mag.userData.home));
});
test("boisson annulée, bouteille vide unique et libération du liquide", t => {
  const fx = setup(t), c = joueur(makeItem("ar"));
  c.itemCache = new Map([["ar||", c.held]]);
  c.setHealing("shield_small", 2);
  const it = c.healItems.shield_small;
  let libere = 0;
  it.userData.liquid.material.addEventListener("dispose", () => libere++);
  c.healT = 1.95;
  c.setHealing("", 0, false);
  assert.equal(fx.L.length, 0);
  c.setHealing("shield_small", 2);
  c.jetteVide(true);
  c.setHealing("", 0, true);
  assert.equal(fx.L.length, 1);
  fx.L[0].o.traverse(o => assert.notEqual(o.material, it.userData.liquid.material));
  c.dispose();
  assert.equal(libere, 1);
  assert.equal(it.parent, null);
});
test("ancrages, pièces et budgets des modèles spéciaux après fusion", () => {
  // y et z de la bouche, appui, pièce mobile, port de chargement.
  const refs = {
    rpg: [.07,.68,.26,"payload",[0,.07,.66]],
    flamethrower: [.055,.62,.25,"mag"],
    grenadelauncher: [.06,.6,.3,null,[0,.06,.2]],
    flaregun: [.06,.23], crossbow: [.075,.5,.25,"payload",[0,.075,.3]],
    harpoon: [.065,.82], slingshot: [.13,.05],
    railgun: [.09,.84,.32,"mag"], pulse: [.08,.56,.27,"mag"],
    charge: [.062,.17,null,"mag"], ricochet: [.055,.58,.26,"mag"],
    drumshot: [.068,.7,.3,"mag"], elephant: [.075,.78,.25,"pump",[0,.03,.08]],
    chicken: [.09,.52,.25,"payload"], sausage: [.08,.52,.25,"payload"], pillow: [.11,.55,.25,"payload"],
  };
  for (const [kind, [y,z,fore=null,piece=null,port=null]] of Object.entries(refs)) {
    const it = makeItem(kind), u = it.userData;
    assert.deepEqual(u.muzzle.toArray(), [0,y,z], kind);
    assert.equal(u.fore, fore, kind);
    assert.deepEqual(u.port?.toArray() ?? null, port, kind);
    assert.deepEqual(["mag","pump","bolt","payload"].filter(k => u[k]), piece ? [piece] : [], kind);
    let tris = 0, appels = 0;
    it.traverseVisible(o => {
      if (!o.isMesh) return;
      const geo = o.geometry;
      assert.ok(geo.attributes.position.array.every(Number.isFinite), kind);
      tris += (geo.index || geo.attributes.position).count / 3;
      appels += Array.isArray(o.material) ? geo.groups.length : 1;
    });
    assert.ok(tris > 0 && tris <= 4000 && appels >= 1 && appels <= 4, kind);
  }
});
test("applyHold réutilise les vecteurs et laisse les pièces au repos hors rechargement", t => {
  setup(t);
  const bras = { RightHand: new T.Group(), LeftArm: new T.Group(), RightArm: new T.Group() };
  bras.RightArm.position.x = -.18;
  bras.LeftArm.position.x = .18;
  for (const [weapon, mode] of [["ar","mag"], ["shotgun","shell"], ["shotgun","pump"], ["rpg","rocket"]]) {
    const c = joueur(makeItem(weapon));
    Object.assign(c, { weapon, pivot: c.root, aimPitch: 0, recoilT: -1, inspectT: -1,
      gripHand(side, palm) { assert.ok(Number.isFinite(palm.lengthSq()), side); } });
    const st = { mode, k: .4, phase: .2 };
    c.setReloadState(st);
    c.applyHold(bras);
    const spy = t.mock.method(T.Vector3.prototype, "clone");
    for (let i = 0; i < 40; i++) {
      st.k = .4 + i / 100;
      st.phase = i / 40;
      c.applyHold(bras);
    }
    assert.equal(spy.mock.callCount(), 0, mode);
    spy.mock.restore();
    c.setReloadState(null);
    const repos = t.mock.method(c, "animateParts");
    c.applyHold(bras);
    assert.equal(repos.mock.callCount(), 0);
  }
});
