const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync, readdirSync} = require("node:fs");
const {join} = require("node:path");
const {createHash} = require("node:crypto");
const THREE = require("three");

/** Largeur et hauteur : PNG, ou WebP rangé sous un nom en .png (deux fois plus léger, les navigateurs lisent le contenu). */
function taille(d) {
  if (d.toString("latin1", 0, 4) !== "RIFF") return [d.readUInt32BE(16), d.readUInt32BE(20)];
  const k = d.toString("latin1", 12, 16);
  if (k === "VP8X") return [1 + d.readUIntLE(24, 3), 1 + d.readUIntLE(27, 3)];
  if (k === "VP8L") { const b = d.readUInt32LE(21); return [(b & 0x3fff) + 1, ((b >>> 14) & 0x3fff) + 1]; }
  return [d.readUInt16LE(26) & 0x3fff, d.readUInt16LE(28) & 0x3fff];
}
test("Les aperçus publiés sont référencés par contenu dans le lanceur et le client",()=>{
  const root = join(__dirname,"../public");
  const {assets} = require("../public/build/manifest.json");
  const js = readFileSync(join(root,"build/app.js"),"utf8");
  const files = readdirSync(join(root,"img/preview"));
  assert.ok(files.includes("season0.jpg"));
  for (const file of files) {
    const path = "/img/preview/"+file;
    const data = readFileSync(join(root,path));
    const hash = createHash("sha256").update("public"+path).update("\0").update(data).digest("hex").slice(0,20);
    assert.deepEqual(assets[path],[hash,data.length]);
    assert.ok(js.includes(path) && js.includes(hash),path);
    if(file.endsWith(".png"))assert.deepEqual(taille(data),[240,320],file);
  }
});

/** spriteBatch.js, avec un faux choix de moteur graphique (gpu). */
const sprites = () => import("data:text/javascript;base64,"+Buffer.from(
  readFileSync(require.resolve("../public/js/spriteBatch.js"),"utf8")
    .replace('import * as THREE from "three";','const THREE=await import("'+require("node:url").pathToFileURL(require.resolve("three")).href+'");')
    .replace('import { gpu } from "./platform.js";','export const gpu={api:"",launcher:null};')
).toString("base64"));

test("Particules : expiration, plages GPU, rebouclage et reprise sans perte",async()=>{
  const {ParticleBuffer} = await sprites();
  const buf = new ParticleBuffer(new THREE.Scene(),{cap:4});
  const emit=(i,life)=>buf.emit(i,1,0,0,0,0,new THREE.Color(),1,life);
  emit(1,.1);emit(2,1);emit(3,1);buf.update(.2);
  assert.deepEqual(buf.geo.drawRange,{start:1,count:2});
  assert.equal(buf.posAttr.updateRanges[0].start,3);
  emit(4,1);emit(5,1);buf.update(.1);
  assert.deepEqual(buf.geo.drawRange,{start:0,count:4});
  assert.equal(buf.p[0],5);
  buf.update(2);assert.equal(buf.pts.visible,false);
  emit(6,1);buf.update(.1);assert.deepEqual(buf.geo.drawRange,{start:0,count:1});
  buf.clear();assert.equal(buf.pts.visible,false);
  buf.dispose();
});

test("Moteur WebGPU : le tampon part en entier, et WebGL aussi reçoit tout s'il prend le relais",async()=>{
  const {uploadSpan,gpu} = await sprites();
  const a = new THREE.InstancedBufferAttribute(new Float32Array(30),3);
  gpu.launcher = {api:"webgpu"};
  uploadSpan(a,6,7,true);assert.deepEqual(a.updateRanges,[]);assert.equal(a.version,1);
  gpu.launcher.api = "auto"; // moteur abandonné : WebGL n'a pas vu passer l'objet 6
  uploadSpan(a,2,3,true);assert.deepEqual(a.updateRanges,[{start:0,count:30}]);
  uploadSpan(a,4,5,true);assert.deepEqual(a.updateRanges,[{start:0,count:30}]); // image pas encore dessinée : l'envoi reste dû
  a.clearUpdateRanges();uploadSpan(a,4,5,true);assert.deepEqual(a.updateRanges,[{start:12,count:3}]);
});
