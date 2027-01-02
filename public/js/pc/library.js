const options = {
  escalade:"Escalade d’armes", dance:"Valse des armes", temporary:"Modes temporaires",
  decharge:"Décharge", heist:"Braquage", minuit:"Minuit Bis", cochon:"Attrape-cochon", piaule:"La piaule", effects:"Effets avancés"
};
const pack = (mode,format) => mode==="lava" ? "temporary" : mode==="reverse" ? "escalade" :
  mode==="escalade" && format==="dance" ? "dance" : mode;
const size = n=>n<1024 ? n+" o" : n>=1048576 ? (n/1048576).toLocaleString("fr-FR",{maximumFractionDigits:2})+" Mo" :
  (n/1024).toLocaleString("fr-FR",{maximumFractionDigits:1})+" Ko";
export function installMenu(info) {
  const absent = id => Object.hasOwn(options,id) && !info.installed.includes(id);
  const staged = new Set(info.pending);
  const modal = document.createElement("dialog");
  const invoke = window.__TAURI__.core.invoke;
  let busy = false;
  modal.className="pc-content";
  document.body.append(modal);
  function open(id){
    if(busy)return;
    modal.innerHTML=`<form method="dialog"><button aria-label="Fermer">✕</button></form>
      <small>PROTOTYPE  /  CONTENUS PC</small><h2>${options[id]||"Téléchargements"}</h2>
      <p>Tu peux télécharger en jouant. Les fichiers seront installés une fois le jeu fermé. Le retrait se fait dans le lanceur.</p>
      <div>${Object.keys(options).filter(k=>!id || id===k).map(k=>`<section><b>${options[k]}<small>${size(info.sizes[k])}</small></b>
        ${!absent(k)?"Installé":staged.has(k)?"Prêt à installer":'<button data-get="'+k+'">Télécharger</button>'}</section>`).join("")}</div>
      <p role="status"></p><button data-return>Fermer le jeu et ${staged.size?"installer":"revenir au lanceur"}</button>`;
    if(!modal.open)modal.showModal();
  }
  modal.addEventListener("keydown",e=>e.stopPropagation());
  modal.addEventListener("click",async e=>{
    if(busy)return;
    if(e.target.closest("[data-return]")){
      try{await invoke("return_launcher")}catch(err){modal.querySelector("[role=status]").textContent=String(err)}
      return;
    }
    const id=e.target.closest("[data-get]")?.dataset.get;
    if(!id)return;
    busy=true;
    const out=modal.querySelector("[role=status]");
    modal.querySelectorAll("button").forEach(b=>b.disabled=true);
    out.textContent="Téléchargement…";
    try{
      await invoke("stage_content",{id});
      staged.add(id);
      busy=false;open();
      modal.querySelector("[role=status]").textContent=options[id]+" est prêt pour l’installation.";
    }catch(err){
      busy=false;out.textContent=String(err);
      modal.querySelectorAll("button").forEach(b=>b.disabled=false);
    }
  });
  modal.oncancel=e=>{if(busy)e.preventDefault()};
  document.querySelector(".modes-head h2").insertAdjacentHTML("afterend",'<button class="btn small" data-pc-download="">↓ Contenus PC</button>');
  for(const b of document.querySelectorAll(".mode-big")) {
    const id=pack(b.dataset.mode);
    if(absent(id))b.querySelector("i").textContent="↓ Télécharger · "+size(info.sizes[id]);
    if(id==="morne")b.querySelector("i").textContent="🔒 Bientôt · +1 Go";
  }
  document.addEventListener("click",e=>{
    const btn=e.target.closest("[data-pc-download]");
    if(btn){e.stopPropagation();open(btn.dataset.pcDownload)}
  },true);
  return {absent,missing(mode,format){const id=pack(mode,format);if(!absent(id))return false;open(id);return true}};
}
