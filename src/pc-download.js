// Un flux par module. Les images et cartes du site ne sont pas dupliquées dans le dépôt.
// Format PTP1 : longueur LE du répertoire JSON, répertoire [nom,octets][], puis les fichiers.
// Le launcher 0.4 reprend un téléchargement coupé (Range) et ne prend que les fichiers modifiés (répertoire .json).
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
  for(const file of ["index.html","css/style.css","css/minuit.css","css/heist.css","css/passe.css","css/cochons.css","css/recompenses.css","css/shops.css","build/webgpu.js","favicon.ico"])files.base.push([file,file]);
  for(const url of Object.keys(require("../public/build/manifest.json").assets).sort()){
    // Les visuels du launcher passent par son propre flux, jamais dans le jeu.
    if(url.startsWith("/audio/morne/")||url.startsWith("/img/launcher/"))continue;
    const lieu=/^\/(?:data|img)\/maps\/(apocalypse|decharge|heist-|cochon-)/.exec(url)?.[1],id=!lieu?"base":lieu==="heist-"?"heist":lieu==="cochon-"?"cochon":"decharge";
    const carte=/^\/data\/maps\/([\w@.-]+\.json)$/.exec(url),gz=carte&&"build/pc/cartes/"+carte[1]+".gz";
    files[id].push([url.slice(1),gz&&fs.existsSync(path.join(root,gz))?gz:url.slice(1)]);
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
    const parts=[prefix.length];
    const sums=paths.map((p,i)=>{
      const bytes=fs.readFileSync(p);
      hash.update(bytes);parts.push(table[i][1]);
      return sha().update(bytes).digest("hex");
    });
    const size=parts.reduce((n,v)=>n+v,0);
    index.packs[id]={size,sha:hash.digest("hex")};
    streams[id]={prefix,paths,parts,table:{format:1,id,sha:index.packs[id].sha,size,prefix:prefix.length,
      files:table.map(([name,bytes],i)=>[name,bytes,sums[i]])}};
  }
  index.build=sha().update(JSON.stringify(index.packs)).digest("hex").slice(0,12);
  const exe=path.join(root,"download/PrototypeLauncher.exe");
  if(fs.existsSync(exe))index.launcher={version:require("../public/download/pc-launcher.json").version,
    sha:sha().update(fs.readFileSync(exe)).digest("hex"),size:fs.statSync(exe).size};
  return {index,streams};
}
/** Une seule plage « bytes=a-b » ou « bytes=a- ». undefined : tout le paquet, null : plage impossible. */
function parseRange(value,size){
  if(!value)return;
  const m=/^bytes=(\d+)-(\d*)$/.exec(value);
  if(!m)return;
  const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),size-1):size-1;
  return start<size && start<=end ? [start,end+1] : null;
}
function mount(app){
  const {index,streams}=generate();
  app.get("/pc/manifest.json",(_req,res)=>res.set("Cache-Control","no-store").json(index));
  // Répertoire d’un paquet avec l’empreinte de chaque fichier.
  app.get("/pc/:id.json",(req,res)=>{
    const {id}=req.params;
    if(!Object.hasOwn(streams,id))return res.sendStatus(404);
    if(req.query.v!==index.packs[id].sha)return res.sendStatus(409);
    res.set("Cache-Control","private,no-store").json(streams[id].table);
  });
  app.get("/pc/:id.ptp",async(req,res)=>{
    const {id}=req.params;
    if(!Object.hasOwn(streams,id))return res.sendStatus(404);
    const meta=index.packs[id],stream=streams[id];
    if(req.query.v!==meta.sha)return res.sendStatus(409);
    const range=parseRange(req.headers.range,meta.size);
    if(range===null)return res.set("Content-Range","bytes */"+meta.size).sendStatus(416);
    const [from,to]=range||[0,meta.size];
    res.set({"Cache-Control":"private,no-store","Content-Type":"application/octet-stream","Content-Length":String(to-from),"Accept-Ranges":"bytes"});
    if(range)res.status(206).set("Content-Range",`bytes ${from}-${to-1}/${meta.size}`);
    if(req.method==="HEAD")return res.end();
    try{
      let at=0;
      for(let i=0;i<stream.parts.length&&at<to;i++){
        const n=stream.parts[i],a=Math.max(from-at,0),b=Math.min(to-at,n);
        at+=n;
        if(a>=b)continue;
        if(res.destroyed)return;
        const bytes=i?await fs.promises.readFile(stream.paths[i-1]):stream.prefix;
        if(res.destroyed)return;
        if(!res.write(a||b<n?bytes.subarray(a,b):bytes))await new Promise(resolve=>{
          const done=()=>{res.off("drain",done);res.off("close",done);resolve()};
          res.once("drain",done);res.once("close",done);
        });
      }
      res.end();
    }catch(err){res.destroy(err)}
  });
}
module.exports={generate,mount,parseRange};
