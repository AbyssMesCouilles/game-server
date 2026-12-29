const { test } = require("node:test");
const assert = require("node:assert/strict");
const wall = { min: [-3, -3, 2], max: [3, 3, 2.2], look: "plaster" };

test("Braquage : seule une occultation complète masque un personnage", async () => {
  const { RoomSight } = await import("../public/js/sight.js");
  for (const axis of [0, 1, 2]) {
    const rotate = v => [...v.slice(axis), ...v.slice(0, axis)];
    const sight = new RoomSight({boxes:[{...wall,min:rotate(wall.min),max:rotate(wall.max)}]});
    sight.update({x:0,y:0,z:0});
    assert(sight.hidden(...rotate([0,0,5]),1,1,1));
    assert(!sight.hidden(...rotate([0,0,1.9]),1,1,1));
    assert(!sight.hidden(...rotate([6,0,5]),1,1,1));
  }
  for (const flags of [{hidden:true},{pass:true},{brk:true},{look:"glass"},{look:"fence"}]) {
    const sight = new RoomSight({boxes:[{...wall,...flags}]});
    sight.update({x:0,y:0,z:0});
    assert(!sight.hidden(0,0,5,.5,.5,.5));
  }
});

test("Braquage : le passage redevient visible dès la commande d’ouverture", async () => {
  const { RoomSight } = await import("../public/js/sight.js");
  const D = {d:{x:0,y:-1,z:2,ax:"x"},pw:1.6,ph:2,a:0,target:0};
  const sight = new RoomSight({},new Map([["porte",D]]));
  sight.update({x:0,y:0,z:0});
  assert(sight.hidden(0,0,6,1,1,1));
  D.target=1.72; assert(!sight.hidden(0,0,6,1,1,1));
  D.target=0; D.a=.3; assert(!sight.hidden(0,0,6,1,1,1));
  D.a=0; sight.update({x:0,y:0,z:4}); assert(!sight.hidden(0,0,6,1,1,1));
});
