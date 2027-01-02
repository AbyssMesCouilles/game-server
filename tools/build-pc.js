// Client modulaire. Les dépendances communes restent dans le jeu de base.
// Le client web reste un seul fichier et fonctionne avec les anciens .exe.
const path = require("node:path"), fs = require("node:fs");
const esbuild = require("esbuild");
const {threePatches} = require("./three-patches");
const root = path.resolve(__dirname,".."), dest = path.join(root,"public/build/pc");
const owners = {"dch.js":"decharge","postfx.js":"effects","escalade.js":"escalade","dance.js":"dance","temporary.js":"temporary","heist.js":"heist","minuit.js":"minuit","piaule.js":"piaule","vue.js":"cochon"};
const bridge = {name:"installed-packs",setup(build){
  build.onResolve({filter:/\/(dch|postfx|escalade|dance|temporary|heist|minuit)\.js$/},args=>{
    // shared/heist.js et shared/minuit.js (règles) restent dans la base ; les fichiers d'un module se lisent entre eux
    if(args.importer.endsWith("boot.js") || args.path.includes("/shared/") || /[\\/]heist\w*\.js$/.test(args.importer) && args.path.endsWith("/heist.js"))return;
    return {path:path.basename(args.path),namespace:"mounted"};
  });
  build.onLoad({filter:/.*/,namespace:"mounted"},({path})=>({contents:"export const "+({
    "dch.js":"{HordeView,KILL_ICON={}}","postfx.js":"{postfx}","escalade.js":"{escalationLabel}",
    "dance.js":"{danceLabel}","temporary.js":"{updateLava}","heist.js":"{HeistView}","minuit.js":"{Minuit}"
  })[path]+"=globalThis.prototypeContent;"}));
  build.onResolve({filter:/\/morne\/story\.js$/},()=>({path:"locked",namespace:"story"}));
  build.onLoad({filter:/.*/,namespace:"story"},()=>({contents:"export function play(){}"}));
}};
module.exports=async function buildPC(define){
  const built=await esbuild.build({absWorkingDir:root,entryPoints:{app:"public/js/pc/boot.js"}, outdir:dest, define:{...define,__WEBGPU_URL__:JSON.stringify("./webgpu.js")},
    format:"esm",platform:"browser",target:"es2020",bundle:true,splitting:true,minify:true,metafile:true,
    legalComments:"none",plugins:[bridge,threePatches]});
  const outputs=built.metafile.outputs,groups={},packs={base:[],decharge:[],effects:[],escalade:[],dance:[],temporary:[],heist:[],minuit:[],piaule:[],cochon:[]};
  function visit(file,owner){
    const used=groups[file] ||= new Set();
    if(used.has(owner))return;
    used.add(owner);
    for(const imp of outputs[file].imports)if(!imp.external && imp.kind!=="dynamic-import")visit(imp.path,owner);
  }
  for(const [file,o] of Object.entries(outputs))if(o.entryPoint)visit(file,owners[path.basename(o.entryPoint)]||"base");
  for(const file of Object.keys(outputs)){
    const used=groups[file],pack=used.size===1?[...used][0]:"base";
    packs[pack].push(path.basename(file));
  }
  for(const name of Object.keys(packs))if(!packs[name].length)throw Error("Module PC absent : "+name);
  for(const file of fs.readdirSync(dest)){
    if(/^[a-zA-Z0-9_-]+-[A-Z0-9]{8}\.js$/.test(file) && !groups["public/build/pc/"+file])
      fs.unlinkSync(path.join(dest,file));
  }
  // cartes compressées pour le paquet PC : 27 Mo -> 3,5 Mo
  const cartes=path.join(root,"public/data/maps"),gz=path.join(dest,"cartes"),zlib=require("node:zlib");
  fs.rmSync(gz,{recursive:true,force:true});fs.mkdirSync(gz,{recursive:true});
  for(const f of fs.readdirSync(cartes))if(f.endsWith(".json"))
    fs.writeFileSync(path.join(gz,f+".gz"),zlib.gzipSync(JSON.stringify(JSON.parse(fs.readFileSync(path.join(cartes,f)))),{level:9}));
  for(const files of Object.values(packs))files.sort();
  fs.writeFileSync(path.join(dest,"layout.json"),JSON.stringify(packs));
};
