// Un flux par module. Les images et cartes du site ne sont pas dupliquées dans le dépôt.
// Format PTP1 : longueur LE du répertoire JSON, répertoire [nom,octets][], puis les fichiers.
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const root = path.join(__dirname,"../public");
const sha = () => crypto.createHash("sha256");
const safe = p => /^[\w.@/ -]+$/.test(p) && !p.split("/").some(s=>!s || s==="." || s==="..");
function generate(){
  const layout=require("../public/build/pc/layout.json");
  const index = {format:1, version:require("../shared/patchnotes.json").version,packs:{}};
  const files = {},seen=new Set();
  for(const [pack,chunks] of Object.entries(layout))
    files[pack]=chunks.map(f=>["build/"+f,"build/pc/"+f]);
  for(const file of ["index.html","css/style.css","css/minuit.css","build/webgpu.js","favicon.ico"])files.base.push([file,file]);
  for(const url of Object.keys(require("../public/build/manifest.json").assets).sort()){
    if(url.startsWith("/audio/morne/"))continue;
    const id=/^\/(?:data|img)\/maps\/(?:apocalypse|decharge)[.@]/.test(url)?"decharge":"base";
    files[id].push([url.slice(1),url.slice(1)]);
  }
  const streams={};
  for(const [id,entries] of Object.entries(files)){
    const table=entries.map(([file,src])=>{
      if(!safe(file)||!safe(src)||seen.has(file))throw Error("Fichier ambigu "+file);
      seen.add(file);
      return [file,fs.statSync(path.join(root,src)).size];
    });
    const list=Buffer.from(JSON.stringify(table)),header=Buffer.alloc(4);
    header.writeUInt32LE(list.length);
    const prefix=Buffer.concat([header,list]),hash=sha().update(prefix);
    const paths=entries.map(([,src])=>path.join(root,src));
    for(const p of paths)hash.update(fs.readFileSync(p));
    index.packs[id]={size:table.reduce((n,v)=>n+v[1],prefix.length),sha:hash.digest("hex")};
    streams[id]={prefix,paths};
  }
  index.build=sha().update(JSON.stringify(index.packs)).digest("hex").slice(0,12);
  const exe=path.join(root,"download/PrototypeLauncher.exe");
  if(fs.existsSync(exe))index.launcher={version:require("../public/download/pc-launcher.json").version,
    sha:sha().update(fs.readFileSync(exe)).digest("hex"),size:fs.statSync(exe).size};
  return {index,streams};
}
function mount(app){
  const {index,streams}=generate();
  app.get("/pc/manifest.json",(_req,res)=>res.set("Cache-Control","no-store").json(index));
  app.get("/pc/:id.ptp",async(req,res)=>{
    const {id}=req.params;
    if(!Object.hasOwn(streams,id))return res.sendStatus(404);
    const meta=index.packs[id],stream=streams[id];
    if(req.query.v!==meta.sha)return res.sendStatus(409);
    res.set({"Cache-Control":"private,no-store","Content-Type":"application/octet-stream","Content-Length":String(meta.size)});
    if(req.method==="HEAD")return res.end();
    try{
      res.write(stream.prefix);
      for(const p of stream.paths){
        if(res.destroyed)return;
        const bytes=await fs.promises.readFile(p);
        if(res.destroyed)return;
        if(!res.write(bytes))await new Promise(resolve=>{
          const done=()=>{res.off("drain",done);res.off("close",done);resolve()};
          res.once("drain",done);res.once("close",done);
        });
      }
      res.end();
    }catch(err){res.destroy(err)}
  });
}
module.exports={generate,mount};
