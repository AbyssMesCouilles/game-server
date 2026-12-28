const {test, before, after} = require("node:test");
const assert = require("node:assert/strict");
const {once} = require("node:events");
const {createHash} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const {mount} = require("../src/pc-download");
const digest = data=>createHash("sha256").update(data).digest("hex");
let server,base,index;
before(async()=>{
  const app=express();
  mount(app);
  server=app.listen(0,"127.0.0.1");
  await once(server,"listening");
  base="http://127.0.0.1:"+server.address().port;
  const res=await fetch(base+"/pc/manifest.json");
  assert.equal(res.status,200);
  assert.match(res.headers.get("cache-control"),/no-store/);
  index=await res.json();
});
after(()=>server?.close());

test("Catalogue PC · six modules indépendants, Morne réservé et exécutable vérifiable",()=>{
  assert.equal(index.format,1);
  assert.deepEqual(Object.keys(index.packs).sort(),["base","dance","decharge","effects","escalade","temporary"]);
  assert.equal(index.version,require("../shared/patchnotes.json").version);
  const file=path.join(__dirname,"../public/download/PrototypeLauncher.exe");
  if(fs.existsSync(file)){
    assert.equal(index.launcher.sha,digest(fs.readFileSync(file)));
    assert.equal(index.launcher.size,fs.statSync(file).size);
    assert.equal(index.launcher.version,require("../desktop/src-tauri/tauri.conf.json").version);
  }
});
test("Paquets PC · chaque chemin appartient à un seul module et les tailles correspondent aux octets livrés",async()=>{
  const owners=new Map(),scripts=new Map();
  for(const [id,p] of Object.entries(index.packs)){
    const res=await fetch(base+"/pc/"+id+".ptp?v="+p.sha);
    assert.equal(res.status,200);
    const buf=Buffer.from(await res.arrayBuffer());
    assert.equal(Number(res.headers.get("content-length")),buf.length);
    assert.equal(buf.length,p.size);assert.equal(digest(buf),p.sha);
    let offset=4+buf.readUInt32LE(0);
    const table=JSON.parse(buf.subarray(4,offset));
    assert.ok(table.length);
    for(const [name,size] of table){
      assert.ok(!owners.has(name),name);
      assert.ok(!name.includes("..")&&!name.startsWith("/")&&!name.includes("morne/"),name);
      if(name.endsWith(".js"))scripts.set(name,buf.subarray(offset,offset+size).toString());
      offset+=size;owners.set(name,id);
    }
    assert.equal(offset,buf.length);
  }
  for(const name of ["index.html","build/app.js","css/style.css","data/maps/conteneur.json"])assert.equal(owners.get(name),"base",name);
  for(const name of ["apocalypse","decharge"])assert.equal(owners.get("data/maps/"+name+".json"),"decharge");
  for(const [name,src] of scripts){
    // Une dépendance statique doit être présente même dans une installation minimale.
    for(const [,chunk] of src.matchAll(/(?:from|import)\s*["']\.\/([\w-]+\.js)["']/g)){
      const owner=owners.get("build/"+chunk);
      assert.ok(owner==="base"||owner===owners.get(name),name+" dépend de "+chunk);
    }
  }
  const layout=require("../public/build/pc/layout.json");
  for(const [id,files] of Object.entries(layout))for(const f of files)assert.equal(owners.get("build/"+f),id);
});
test("Le serveur refuse un module inconnu et une version obsolète",async()=>{
  for(const k of ["morne","constructor","toString"])assert.equal((await fetch(base+"/pc/"+k+".ptp?v=x")).status,404);
  assert.equal((await fetch(base+"/pc/base.ptp?v=ancienne")).status,409);
  assert.equal((await fetch(base+"/pc/base.ptp")).status,409);
});
test("L’interface de jeu peut préparer des fichiers sans gérer ni désinstaller le jeu",()=>{
  const {permissions:remote}=require("../desktop/src-tauri/capabilities/default.json");
  const local=require("../desktop/src-tauri/capabilities/launcher.json");
  assert.equal(local.remote,undefined);
  assert.ok(remote.includes("allow-stage-content")&&remote.includes("allow-return-launcher"));
  for(const p of ["allow-library","allow-choose-folder","allow-drive-list","allow-play-installed"]){
    assert.ok(local.permissions.includes(p)&&!remote.includes(p));
  }
  assert.ok(!remote.includes("allow-install-update"));
});
