"use strict";
const $ = id => document.getElementById(id);
const {core:{invoke},event} = window.__TAURI__;
const icons = {
  play:"M6 4 20 12 6 20Z",
  box:"M3 7 12 2 21 7V17L12 22 3 17ZM3 7 12 12 21 7M12 12V22M7.5 4.5 16.5 9.5",
  boxes:"M12 2 22 7 12 12 2 7ZM2 12 12 17 22 12M2 17 12 22 22 17",
  disk:"M2 14 5 4H19L22 14V20H2ZM2 14H22M6 17H7M11 17H12",
  refresh:"M20 5V10H15M20 10A8 8 0 1 0 19 16",
  down:"M12 3V16M6 10 12 16 18 10M3 16V21H21V16",
  sliders:"M3 7H7M11 7H21M7 5H11V9H7ZM3 17H13M17 17H21M13 15H17V19H13Z",
  trash:"M3 6H21M9 6V3H15V6M6 6 7 21H17L18 6M10 10V17M14 10V17",
  folder:"M2 5H9L12 8H22V20H2ZM3 12H21",
  right:"M9 5 16 12 9 19",
  shield:"M12 2 21 6V11Q21 18 12 22 3 18 3 11V6ZM8 12 11 15 16 9",
  speed:"M3 18A10 10 0 1 1 21 18ZM12 14 17 8M4 12 6 13M12 5V7",
  escalade:"M3 20H9V15H15V10H21V4M4 11 11 4M5 4H11V10",
  dance:"M3 6H6C12 6 12 18 18 18H21M17 14 21 18 17 22M3 18H6Q8 18 10 15M14 9Q16 6 18 6H21M17 2 21 6 17 10",
  temporary:"M12 3A9 9 0 1 1 11.9 3ZM12 7V12L16 14",
  decharge:"M6 17Q2 16 2 11A10 9 0 0 1 22 11Q22 16 18 17V21H6ZM10 21V18M14 21V18M7 10 9 12H7ZM17 10 15 12H17Z",
  effects:"M10 4 12.4 11 19 13 12.4 15 10 22 7.6 15 1 13 7.6 11ZM19 1V7M16 4H22",
  lock:"M5 10H19V21H5ZM8 10V7A4 4 0 1 1 16 7V10M12 14V17",
};
const icon = id => `<i data-icon="${id}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[id]}"/></svg></i>`;
document.querySelectorAll("[data-icon]").forEach(i=>i.outerHTML=icon(i.dataset.icon));
const modules = {
  base:["Jeu de base","Playground · 1 vs 1 · 2 vs 2 · 1 vs 2","box"],
  escalade:["Escalade d’armes","Inclut l’Escalade inversée","escalade"],
  dance:["Valse des armes","Une nouvelle arme toutes les 30 secondes","dance"],
  temporary:["Modes temporaires","Le sol est de la lave","temporary"],
  decharge:["Décharge","Survie, Apocalypse et défis personnalisés","decharge"],
  effects:["Effets avancés","Effets graphiques activables dans les paramètres","effects"],
  morne:["Morne Story","Verrouillé · Bientôt disponible","lock"]
};
const optional=Object.keys(modules).filter(k=>k!=="morne"&&k!=="base");
const bytes=n=>{
  if(n==null)return "—";
  const u=Math.max(0,Math.min(4,Math.floor(Math.log2(n||1)/10)));
  return (n/1024**u).toLocaleString("fr-FR",{maximumFractionDigits:u?2:0})+" "+["o","Ko","Mo","Go","To"][u];
};
const esc=s=>String(s??"").replace(/[<>&"']/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&#39;"}[c]));
const sum=ns=>ns.reduce((n,b)=>n+b,0);
const root=p=>p.slice(0,3).toUpperCase();
const normalize=p=>p.trim().replaceAll("/","\\").replace(/\\+$/,"").replace(/^([A-Za-z]):$/,"$1:\\");
const join=(parent,name)=>parent.replace(/\\+$/,"")+"\\"+name;
const newer=(v,old)=>v&&v.localeCompare(old,"en",{numeric:true})>0;
let state,catalog,selected=new Set(["base",...optional]),parent="",drives=[],scanning=false,tested=false,busy=false,current="home",online=false;
function status(message,type=""){
  $("status").textContent=message;
  $("status").className=type;
}
function show(name){
  current=name;
  for(const pane of document.querySelectorAll(".pane"))pane.hidden=pane.id!==name;
  for(const b of document.querySelectorAll("nav button")) {
    if(b.dataset.tab===name)b.setAttribute("aria-current","page");
    else b.removeAttribute("aria-current");
  }
  if(name==="disks"){
    $("path").value=parent;
    renderDrives();
  }
}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>show(b.dataset.tab));
const installed=()=>!!state?.installed.packs.base;
const available=id=>catalog?.packs[id]||state?.installed.packs[id]||state?.installed.pending[id];
const size=()=>sum([...selected].map(id=>available(id)?.size||0));
function removingOnly(){
  if(!installed() || parent.toLowerCase()!==state.installed.parent.toLowerCase())return false;
  const ids=Object.keys({...state.installed.packs,...state.installed.pending});
  return selected.size<ids.length && [...selected].every(k=>ids.includes(k));
}
const changed=id=>!!catalog&&(catalog.packs[id].sha!==state.installed.packs[id]?.sha);
const names=ids=>ids.map(k=>modules[k][0]).join(", ");
function describe(){
  if(state.running)return "Ferme PROTOTYPE puis vérifie les mises à jour pour continuer.";
  if(state.damaged.length)return "Fichiers à réparer · "+names(state.damaged);
  if(!installed())return "Jeu prêt à installer";
  if(Object.keys(state.installed.pending).length)return "Téléchargement prêt à installer";
  if(Object.keys(state.installed.packs).some(changed))return "Mise à jour du jeu disponible";
  if(newer(catalog?.launcher?.version,$("version").textContent))return "Nouvelle version du lanceur disponible";
  return "Le jeu est à jour";
}
function render(){
  $("check").disabled=busy;
  if(!state){$("usePath").disabled=true;$("browse").disabled=true;return}
  const game=state.installed,blocked=busy||state.running,has=installed(),total=size();
  const update=Object.keys(game.packs).some(changed), pending=Object.keys(game.pending).length;
  const moving=has&&parent.toLowerCase()!==game.parent.toLowerCase();
  const changedSelection=Object.keys(game.packs).length!==selected.size||[...selected].some(k=>!game.packs[k]);
  const repair=state.damaged.length>0;
  const action=!online?"Vérifier":!has?"Installer":repair?"Réparer":update?"Mettre à jour":changedSelection||moving||pending?"Appliquer":"Jouer";
  $("primary").innerHTML=icon(action==="Jouer"?"play":!online?"refresh":"down")+action;
  $("primary").disabled=blocked;
  $("browse").disabled=blocked;
  $("path").disabled=blocked;
  $("primary").dataset.action=action;
  $("gameVersion").textContent=(game.version||catalog?.version||"—")+(update?" · Mise à jour":"");
  $("gameSize").textContent=has?bytes(state.used)+" · "+game.parent.slice(0,2):catalog?bytes(total):"—";
  $("sizeTitle").textContent=has?"Sur le disque":"Sélection";
  $("gameCount").textContent=Object.keys(game.packs).length+" / "+(optional.length+1);
  $("updates").hidden=!newer(catalog?.launcher?.version,$("version").textContent);
  $("updates").disabled=blocked||!online;
  $("uninstall").hidden=!has;
  $("uninstall").disabled=blocked;
  $("packs").innerHTML=Object.entries(modules).map(([id,[title,desc,symbol]])=>{
    const locked=id==="morne",active=game.packs[id],staged=game.pending[id];
    const label=locked?"":id==="base"?"Obligatoire":state.damaged.includes(id)?"À réparer":staged?"Téléchargé":active?(selected.has(id)?"Installé":"À retirer"):"";
    return `<label class="row ${locked?"locked":""}">${icon(symbol)}
      <div><b>${title}</b>${label?`<em class="${active&&selected.has(id)&&!state.damaged.includes(id)?"":"warn"}">${label}</em>`:""}<small>${desc}</small></div>
      <span class="size">${locked?"+1 Go":bytes(available(id)?.size)}</span>
      <input type="checkbox" value="${id}" aria-label="${title}" ${selected.has(id)?"checked":""} ${blocked||id==="base"||locked?"disabled":""}></label>`;
  }).join("");
  $("amount").textContent=total?bytes(total):"—";
  const full=sum(Object.values(catalog?.packs||game.packs).map(p=>p.size));
  $("bar").firstElementChild.style.width=(full?100*total/full:0)+"%";
  const need=removingOnly()?0:sum([...selected].map(k=>changed(k)&&game.pending[k]?.sha!==available(k)?.sha||state.damaged.includes(k)?available(k)?.size||0:0));
  $("estimate").textContent=selected.size+" / 6 contenus"+(online?" · "+bytes(need)+" à télécharger":"");
  $("directory").textContent=join(parent,"PROTOTYPE");
  $("apply").textContent=!has?"Installer":moving?"Déplacer et appliquer":repair?"Réparer":changedSelection||pending?"Appliquer les changements":update?"Mettre à jour":"À jour";
  if(removingOnly())$("apply").textContent="Retirer les contenus décochés";
  $("apply").disabled=blocked||(!online&&!removingOnly())||!(changedSelection||pending||repair||update||moving);
  $("moveHint").textContent=has?"Le déplacement s’effectue quand tu appliques les changements. Les fichiers valides sont réutilisés.":"Le dossier du jeu sera créé lors de l’installation.";
  $("usePath").disabled=blocked;
  if(current==="disks")renderDrives();
}
$("packs").onchange=e=>{
  const input=e.target;
  if(!optional.includes(input.value))return;
  if(input.checked)selected.add(input.value);else selected.delete(input.value);
  render();
  $("packs").querySelector(`input[value="${input.value}"]`).focus({preventScroll:true});
};
function rank(d){
  if(d.speed)return 1e6+d.speed;
  if(d.removable)return 1;
  if(d.device?.bus==="NVMe")return 5;
  if(d.device?.media==="SSD")return 4;
  if(d.device?.media==="HDD")return 2;
  return 3;
}
function renderDrives(){
  const p=normalize($("path").value);
  $("destination").textContent=p?join(p,"PROTOTYPE"):"Choisis un dossier";
  $("measure").disabled=scanning||busy;
  $("measure").querySelector("span").textContent=scanning?"Analyse en cours…":"Tester les débits";
  const best=drives.filter(d=>d.free>=size()).sort((a,b)=>rank(b)-rank(a)||b.free-a.free)[0];
  $("drives").innerHTML=drives.map((d,i)=>{
    const m=d.device||{},media=m.media==="Unspecified"?"":m.media;
    const type=[media,m.bus].filter(Boolean).join(" · ")||(d.removable?"Amovible":"Disque local");
    const here=d.root===root(p),used=d.total-d.free;
    return `<button class="drive ${here?"selected":""}" data-drive="${i}" aria-pressed="${here}">
      <div class="drive-head">${icon("disk")}<b>${esc(d.label||"Disque")} (${esc(d.root.slice(0,2))})</b>${best===d?"<em>Recommandé</em>":""}<span>${esc(type)}</span></div>
      <small>${esc(m.model||"Disque local")}${d.speed?" · "+d.speed.toLocaleString("fr-FR")+" Mo/s en lecture":tested?" · Débit indisponible":""}</small>
      <div class="meter"><span style="width:${100*used/d.total}%"></span></div>
      <div class="drive-meta"><span>${bytes(used)} utilisés sur ${bytes(d.total)}</span><span>${bytes(d.free)} libres</span></div></button>`;
  }).join("")||(scanning?"Recherche des disques…":"Aucun disque détecté. Choisis un dossier manuellement.");
  $("explain").textContent=(best?.speed?"Recommandation selon les débits mesurés et l’espace libre.":"Estimation selon le type de disque et l’espace libre.")+" Le test de lecture utilise un fichier temporaire de 16 Mo par disque accessible.";
}
async function scan(measure=false){
  if(scanning)return;
  scanning=true;renderDrives();
  try{
    const list=await invoke("drive_list",{measure});
    if(!measure&&tested)for(const d of list)d.speed=drives.find(x=>x.root===d.root&&x.label===d.label)?.speed;
    drives=list;tested||=measure;
  }catch(e){status(String(e),"error")}
  finally{scanning=false;renderDrives()}
}
$("drives").onclick=e=>{
  const btn=e.target.closest("[data-drive]");
  if(!btn||busy)return;
  const d=drives[btn.dataset.drive],def=state?.default||"";
  $("path").value=d.root===root(parent)?parent:d.root===root(def)?def:d.root+"Jeux";
  renderDrives();
};
$("measure").onclick=()=>scan(true);
$("path").oninput=renderDrives;
$("browse").onclick=async()=>{
  try{const path=await invoke("choose_folder");if(path)$("path").value=path;renderDrives()}catch(e){status(String(e),"error")}
};
$("usePath").onclick=()=>{
  const path=normalize($("path").value);
  if(!/^[a-z]:\\/i.test(path))return status("Choisis un dossier sur un disque local.","error");
  parent=path;show("install");render();
};
function confirmChange(title,detail,action){
  const dlg=$("confirm");
  $("question").textContent=title;$("detail").textContent=detail;$("confirmAction").textContent=action;
  dlg.returnValue="";dlg.showModal();
  return new Promise(resolve=>dlg.onclose=()=>resolve(dlg.returnValue==="yes"));
}
async function run(action,reset=false){
  if(busy)return;
  busy=true;render();
  const label={prune:"Retrait des contenus…",check:"Vérification des mises à jour…",install:"Préparation des fichiers…",remove:"Désinstallation…",play:"Lancement du jeu…",update_launcher:"Mise à jour du lanceur…"};
  status(label[action]||"Lecture de l’installation…","wait");
  try{
    if(action==="play"){await invoke("play_installed");return}
    const result=await invoke("library",{action,ids:[...selected],parent});
    state=result;
    if(result.catalog){catalog=result.catalog;online=true}
    if(reset||action==="install"||action==="prune"||action==="remove"){
      parent=state.installed.parent||state.default;
      selected=new Set(installed()?[...Object.keys(state.installed.packs),...Object.keys(state.installed.pending)]:["base",...optional]);
    }
    if(action==="install"||action==="prune"||action==="remove"){
      show("home");scan();
      status(action==="prune"?"Contenus retirés · Progression conservée":action==="remove"?"Jeu désinstallé · Progression conservée":"Installation à jour · Prêt à jouer","ok");
    }else if(action!=="local")status(describe(),state.running||state.damaged.length?"error":"ok");
    return true;
  }catch(e){
    if(action==="check"||action==="play")online=false;
    status(String(e),"error");
  }finally{busy=false;$("progress").hidden=true;render()}
}
async function apply(){
  if(!state||busy)return;
  const removed=[...Object.keys(state.installed.packs),...Object.keys(state.installed.pending)].filter(k=>!selected.has(k));
  if(removed.length&&!await confirmChange("Retirer ces contenus ?",names(removed)+". Ta progression reste disponible si tu les réinstalles.","Appliquer"))return;
  await run(removingOnly()?"prune":"install");
}
$("primary").onclick=()=>{
  const action=$("primary").dataset.action;
  if(action==="Installer")return show("install");
  if(action==="Vérifier")return run("check");
  if(action==="Jouer")return run("play");
  return apply();
};
$("apply").onclick=apply;
$("check").onclick=()=>run("check",!state);
$("updates").onclick=()=>run("update_launcher");
$("uninstall").onclick=async()=>{
  if(await confirmChange("Désinstaller PROTOTYPE ?",bytes(state.used+state.pendingSize)+" de contenus seront retirés. Ta progression, tes réglages et le lanceur seront conservés.","Désinstaller"))await run("remove");
};
event.listen("pc-progress",({payload:{id,bytes:n,total}})=>{
  if(!busy||!total)return;
  $("progress").hidden=false;
  const pct=Math.round(n/total*100);
  $("progress").firstElementChild.style.width=pct+"%";
  status((modules[id]?.[0]||"Launcher")+" · "+bytes(n)+" / "+bytes(total)+" · "+pct+" %","wait");
});
(async()=>{
  scan();
  if(!await run("local",true))return;
  if(await run("check")&&!state.running&&Object.keys(state.installed.pending).length)await apply();
})();
