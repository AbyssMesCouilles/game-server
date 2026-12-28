import M from "../../shared/minuit.js";
import {Theatre} from "./minuitScene.js";
import {net} from "./net.js";
import {audio} from "./audio.js";
import {settings} from "./settings.js";
const $=id=>document.getElementById("mb"+id);
const clean=s=>String(s||"").replace(/[<>&"']/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const stars=n=>"★".repeat(n||0)+"☆".repeat(3-(n||0));
const time=n=>String(n.toFixed(2)).replace(".",",")+" s";
const btn=(op,name,cls="",attr="")=>`<button data-op="${op}" class="${cls}" ${attr}>${name}</button>`;
const set=(node,text)=>{if(node&&node.textContent!==text)node.textContent=text};
const theme=(x,r)=>`<div class="mb-medallion"><div><b>${x}</b><span>${r}</span></div></div>`;
const roomKeys=/^[A-Za-z0-9_-]{4,32}$/;
const escapeCode=s=>roomKeys.test(s)?s:"";
const labels={seal:"Écho scellé",rewind:"Retour à minuit",open:"Coffre ouvert",take:"Diamant en main",shard:"Éclat récupéré",alarm:"Repéré !",shield:"Bouclier consommé",portal:"Passage secret"};
const sound={seal:"equip",rewind:"close",open:"quest",take:"pickup",shard:"coin",alarm:"error",tool:"slide",portal:"open",shield:"hit"};
const controls=["left","right","forward","back"];
const keyHints=["←","→","↑","↓"];

export class Minuit {
  constructor(exit){
    this.exit=exit;this.data=net.me.minuit||{};this.mode="album";
    this.floor=M.openFloor(this.data);this.tool="dash";this.held=new Set();
    this.life=new AbortController();const signal=this.life.signal;
    this.root=document.createElement("section");this.root.id="minuit";document.body.append(this.root);
    this.root.addEventListener("click",e=>{
      const b=e.target.closest("[data-op]");if(!b||b.disabled||this.waiting)return;
      audio.play("click");this.op(b.dataset.op);
    },{signal});
    for(const type of ["keydown","keyup"])addEventListener(type,e=>this.key(e),{capture:true,signal});
    addEventListener("blur",()=>this.release(),{signal});
    document.addEventListener("visibilitychange",()=>{if(document.hidden)this.release()},{signal});
    this.menu();
  }
  menu(error=""){
    this.stage="menu";this.release();
    const data=this.data,total=M.stars(data),unlocked=M.openFloor(data);
    const campaign=M.campaign(this.mode);
    const v=M.VARIANTS.find(v=>v.id===this.mode),f=M.clock(this.mode,this.floor);
    const best=data.best||{},record=best[campaign?(this.mode==="silent"?"s":"")+this.floor:this.mode];
    const score=this.mode==="daily"&&record?.day!==M.today()?null:record;
    const levels=M.FLOORS.map(o=>{
      const s=best[(this.mode==="silent"?"s":"")+o.id];
      return btn("floor-"+o.id,`<b>${pad(o.id)}</b><small>${o.id>unlocked?"Verrouillé":stars(s?.stars)}</small>`,o.id===this.floor?"chosen":"",o.id>unlocked?"disabled":"");
    }).join("");
    this.root.className="mb-menu";
    this.root.innerHTML=`<div class="mb-atlas">
      <header>${btn("exit","← &nbsp; Salon","back")}<span>ÉQUIPE DE 1 À 4</span><span class="gold">${total} / 36 ★</span>${btn("guide","Règles & touches")}</header>
      <div class="mb-hero"><div><span class="mb-over">GRAND HÔTEL &nbsp; • &nbsp; BUREAU DES CASSES</span><h1>MINUIT <i>BIS</i></h1>
      <p>Si tu ne peux pas être à deux endroits à la fois, reviens hier.</p></div>${theme("XII","00:00")}</div>
      <div class="mb-nav">${M.VARIANTS.map(o=>btn("mode-"+o.id,o.name,o===v?"chosen":"")).join("")}</div>
      <div class="mb-columns">
      <section><span class="mb-over">${campaign?"DOSSIER "+pad(f.level)+" / 12":this.mode==="daily"?"DÉFI DU "+new Date().toLocaleDateString("fr-FR",{timeZone:"UTC"}):"RECORD • ÉTAGE "+(record?.stage||0)}</span>
      <h2>${campaign?f.name:v.name}</h2>
      <p>${v.desc} ${campaign?f.hint:""}</p>
      ${campaign?`<div class="mb-floors">${levels}</div>`:`<div class="mb-poster">${theme(this.mode==="daily"?"24":"∞",this.mode==="daily"?"HEURES":"ÉTAGES")}<p>${this.mode==="daily"?"Tout le monde joue le même plan avec Pas de côté. Le plan et ton record du jour changent à minuit UTC.":"Trois vies pour aller le plus haut possible. Un nouvel étage après chaque réussite et une amélioration à choisir en équipe."}</p></div>`}
      <div class="mb-stats"><span>${this.mode==="endless"?"3 vies":f.pads.length+" dalle"+(f.pads.length>1?"s":"")+" · "+f.seconds+" s par boucle"}</span><span>${score?score.score+" pts · "+time(score.time):"Aucun record"}</span></div>
      </section>
      <section>
       <span class="mb-over">TON OUTIL &nbsp; / &nbsp; ESPACE</span>
       <div class="mb-tools">${M.TOOLS.map((t,i)=>{
          const ok=t.stars<=total&&(this.mode!=="daily"||!i);
          return btn("tool-"+t.id,`<b>${t.name}</b><small>${ok?t.desc:this.mode==="daily"?"Indisponible aujourd’hui":t.stars+" ★ pour débloquer"}</small>`,this.tool===t.id?"chosen":"",ok?"":"disabled");
       }).join("")}</div>
       ${btn("create","Préparer le casse &nbsp; →","primary")}
       <form id="mbJoin"><input id="mbCode" maxlength="32" spellcheck="false" placeholder="Code de l’équipe" aria-label="Code de l’équipe"><button type="submit">Rejoindre</button></form>
       <p class="mb-error" id="mbError" role="alert">${clean(error)}</p>
      </section></div></div>`;
    $("Join").onsubmit=e=>{e.preventDefault();const code=$("Code").value.trim();if(escapeCode(code))this.join(code);else set($("Error"),"Entre le code de l’équipe.")};
  }
  guide(){
    this.root.insertAdjacentHTML("beforeend",`<div class="mb-curtain" id="mbGuide"><div class="mb-paper"><span class="mb-over">LE PLAN DU CASSE</span>
      <h2>Se voler du temps</h2>
      <ol>
        <li>Marche sur une dalle dorée et appuie sur <kbd>E</kbd>. Ton écho rejouera ta course et restera sur la dalle à chaque boucle.</li>
        <li>Allume toutes les dalles au même moment. Tes coéquipiers peuvent en tenir une chacun. La grille reste ouverte jusqu’au prochain retour à minuit.</li>
        <li>Prends le diamant au nord et rapporte-le sur le cercle vert. Le rouge te renvoie au départ. Traverse avec <kbd>Espace</kbd>.</li>
      </ol>
      <p>Une étoile pour le diamant, une pour les trois éclats turquoise, une pour un casse sans alarme. Les éclats restent acquis entre les boucles.</p>
      <p>Déplace-toi avec tes touches habituelles ou les flèches. <kbd>R</kbd> termine ton tour. <kbd>1</kbd> à <kbd>4</kbd> signalent une dalle à l’équipe.</p>
      ${btn("close","Compris","primary")}</div></div>`);
  }
  async op(op){
    const [act,id]=op.split("-");
    if(act==="exit")return this.exit();
    if(act==="close")return $("Guide")?.remove();
    if(act==="guide")return this.guide();
    if(act==="pause")return this.pause();
    if(act==="resume")return this.resume();
    if(act==="back")return this.leave();
    if(act==="floor"){this.floor=Number(id);return this.menu()}
    if(act==="mode"){this.mode=id;if(id==="daily")this.tool="dash";return this.menu()}
    if(act==="tool"){this.tool=id;return this.menu()}
    if(act==="create")return this.join();
    if(act==="invite"){
      net.social?.send("bis:invite",this.room.roomId);set($("Msg"),"Invitation envoyée au salon. Même serveur requis.");return;
    }
    if(act==="copy"){
      try{await navigator.clipboard.writeText(this.room.roomId);set($("Msg"),"Code copié.")}catch{set($("Msg"),"Sélectionne le code avec la souris.")}return;
    }
    if(act==="go")this.room?.send("go",id);
    if(act==="mark")this.room?.send("mark",Number(id));
    if(act==="action")this.room?.send("act",id);
  }
  async join(id){
    if(this.waiting||this.room||this.life.signal.aborted)return;
    this.waiting=true;
    set($("Error"),"Ouverture du musée…");
    const opt={tool:this.tool,token:net.token,mode:this.mode,level:this.floor};
    try{
      const room=id?await net.client.joinById(id,opt):await net.client.create("minuit",opt);
      if(this.life.signal.aborted||room.name!=="minuit"){room.leave(true);if(!this.life.signal.aborted)this.menu("Cette partie n’est pas un casse.");return}
      this.room=room;this.modeRoom=room.roomId;
      net.setStatus("minuit");
      const on=(key,fn)=>room.onMessage(key,m=>{if(this.room===room)fn(m)});
      on("plan",m=>{
        this.board?.dispose();this.board=new Theatre(m.level);
        this.plan=m;this.mode=m.level.mode;
        if(M.campaign(this.mode))this.floor=m.level.idx;
        this.lastSend=0;this.lastBits=0;
        this.stage="";this.result=null;this.paused=false;
        this.roster(m);
      });
      on("crew",m=>{if(this.board)this.roster(m)});
      on("echo",list=>this.board?.echoes(list));
      on("frame",f=>{if(this.board)this.frame(f)});
      on("mark",([key,i])=>{
        const p=this.board?.pads[i];if(!p)return;
        p.until=performance.now()+2600;
        this.speak((this.members.find(m=>m.key===key)?.name||"Équipe")+" → Dalle "+"ABCD"[i]);audio.play("notify");
      });
      on("events",a=>{
        for(const [ev,p,id] of a){
          if(ev==="seal"||ev==="alarm")this.board?.crew.get(p)?.char.setMood(ev==="alarm"?"hurt":"happy",.65);
          if(labels[ev])this.speak(labels[ev]+(ev==="seal"?" · "+"ABCD"[id]:""));
          if(sound[ev])audio.play(sound[ev],{vol:.52});
        }
      });
      on("backup",b=>{net.backup=b});
      on("result",result=>{
        if(result.data){this.data=result.data;net.me.minuit=result.data}
        this.result=result;this.results();audio.play(result.win?"equip":"error");
      });
      room.onLeave(()=>{if(this.room===room)this.leave("L’équipe s’est déconnectée.")});
      room.send("hello");
    }catch(e){if(!this.life.signal.aborted)this.menu(id?"Code inconnu, équipe complète ou casse déjà lancé. Vérifie le serveur.":"Échec de la préparation. Vérifie le niveau et la connexion.")}
    finally{this.waiting=false}
  }
  roster({owner,members}){
    this.members=members;this.lead=owner===this.room.sessionId;
    this.board.roster(members,this.room.sessionId);
    if(this.stage==="ready")this.staging();
    if(this.result)this.results();
  }
  staging(){
    this.root.className="mb-stage";
    const L=this.plan.level;
    this.root.innerHTML=`<div class="mb-dossier"><span class="mb-over">${M.VARIANTS.find(v=>v.id===L.mode).name} &nbsp; / &nbsp; ${pad(L.idx)}</span>
    <h2>${L.name}</h2><p>${L.hint}</p>
    <div class="mb-band">${this.members.map(m=>`<div><b>${clean(m.name)}</b><span>${M.TOOLS.find(t=>t.id===m.tool)?.name}</span></div>`).join("")}</div>
    <small>CODE D’ÉQUIPE &nbsp; • &nbsp; ${this.members.length}/4</small><div class="mb-code"><code>${clean(this.modeRoom)}</code>${btn("copy","Copier")}</div>
    <p id="mbMsg" role="status">Même serveur requis pour rejoindre.</p>
    ${this.lead?btn("go-start",this.members.length>1?"Lancer en équipe":"Lancer le casse","primary")+btn("invite","Inviter mon salon"):"<p>Le chef lance la partie.</p>"}
    ${btn("back","Retour")}${btn("guide","Règles")}</div>`;
  }
  hud(){
    const L=this.plan.level;
    this.root.className="mb-stage";
    this.root.innerHTML=`<div class="mb-infos"><div class="mb-time"><span id="mbLoop"></span><b id="mbTime"></b><i id="mbClock"></i></div>
      <div class="mb-task"><b id="mbGoal"></b><span id="mbSub"></span></div>
      <div class="mb-steals"><b id="mbLoot"></b>${btn("pause","Ⅱ")}</div></div>
      <div id="mbSay" role="status"></div><div id="mbCountdown"></div>
      <div class="mb-strip"><span>${L.pads.map((a,i)=>btn("mark-"+i,"ABCD"[i],"",`id="mbPad${i}" title="Signaler avec ${i+1}"`)).join("")}</span>
      ${btn("action-seal","<kbd>E</kbd> Écho","","id=mbSeal")}
      ${btn("action-tool","<kbd>Espace</kbd> <span id=mbTool></span>")}
      ${btn("action-rewind","<kbd>R</kbd> Boucle")}</div>`;
  }
  frame(f){
    this.board.frame(f);
    if(f.phase===this.stage&&f.phase==="ready")return;
    if(f.phase!==this.stage){
      const from=this.stage;this.stage=f.phase;
      if(f.phase==="ready"){this.staging();return}
      if(f.phase==="result")return;
      if(!["play","rewind","count"].includes(from))this.hud();
      if(f.phase==="play"){this.lastSend=0;this.keys(true);audio.play("play",{vol:.45})}
      if(f.phase==="rewind")this.release();
    }
    if(!this.room||!$("Goal")||f.phase==="result")return;
    const L=this.plan.level,me=f.team.find(a=>a[0]===this.room.sessionId);if(!me)return;
    const [id,x,z,,sealed,cool,,guard]=me;
    const tool=this.members.find(m=>m.key===id)?.tool;
    const padId=L.pads.findIndex((v,i)=>M.near(x/100,z/100,v,.98)&&!(this.board.ghosts.some(g=>g.pad===i)));
    const label=f.carrier?(f.carrier===id?"Retourne sur le cercle vert":"Escorte le diamant jusqu’à la sortie"):f.gate?"Prends le diamant au nord":sealed?"Écho prêt · Attends ton équipe":padId>=0?"Appuie sur E pour laisser un écho":"Rejoins une dalle dorée";
    set($("Goal"),label);
    set($("Sub"),f.alarms?f.alarms+" alarme"+(f.alarms>1?"s":""):L.mode==="endless"?"Étage "+L.idx+" · "+this.plan.lives+" vies":L.name+" · Aucun signal");
    set($("Loop"),"BOUCLE "+f.n+" / "+L.loops);
    set($("Countdown"),f.phase==="count"?String(Math.ceil(f.left/100)):f.phase==="rewind"?"MINUIT BIS":"");
    const age=f.t*M.STEP;
    set($("Time"),"00:"+pad(Math.ceil(Math.max(0,L.seconds-age))));
    $("Time").classList.toggle("urgent",L.seconds-age<5);
    $("Clock").style.transform="scaleX("+Math.max(0,1-age/L.seconds)+")";
    set($("Loot"),"♦ "+((f.shards&1)+(f.shards>>1&1)+(f.shards>>2&1))+" / 3");
    set($("Tool"),cool?(cool/100).toFixed(1)+" s":guard?"Bouclier prêt":tool==="ward"?"Esquive":M.TOOLS.find(t=>t.id===tool)?.name);
    $("Seal").classList.toggle("hot",padId>=0&&!sealed);
    for(let i=0;i<L.pads.length;i++)$("Pad"+i).classList.toggle("active",!!(f.pads&(1<<i)));
  }
  speak(text){
    const msg=$("Say");if(!msg)return;
    msg.textContent=text;msg.classList.remove("rise");void msg.offsetWidth;msg.classList.add("rise");
  }
  results(){
    const r=this.result,L=this.plan.level;
    this.stage="result";this.release();this.paused=false;
    const run=L.mode==="endless";
    const next=run&&r.win?r.offers.map(k=>{
      const v=M.BONUSES.find(o=>o.id===k);
      return btn("go-"+k,v?`<b>${v.name}</b><small>${v.desc}</small>`:"Étage suivant","perk");
    }).join(""):(r.next?btn("go-next","Casse suivant →","primary"):"")+btn("go-retry",run&&r.lives?"Réessayer · "+r.lives+" vie(s)":run?"Nouvelle ascension":"Rejouer",r.next?"":"primary");
    this.root.innerHTML=`<div class="mb-curtain"><section class="mb-paper">
       <span class="mb-over">${L.name} &nbsp; / &nbsp; ${r.win?"BUTIN EXTRAIT":"CASSE MANQUÉ"}</span>
       <h2>${r.win?(run?"Étage "+L.idx+" franchi":"Le casse est fait !"):r.reason}</h2>
       <strong class="mb-stars">${stars(r.stars)}</strong>
       <p>${time(r.seconds)} &nbsp; · &nbsp; ${r.loot}/3 éclats &nbsp; · &nbsp; ${r.alarms} alarme(s)</p>
       <h3>${run?r.combo:r.score} points ${r.pb?"· Record !":""}</h3>
       <p>${!r.played?"Participe au casse pour enregistrer ton score.":run&&r.win?"Choisissez un avantage pour poursuivre l’ascension.":r.win&&r.stars===3?"Aucune alarme, tous les éclats. Un sans-faute.":r.win?"Tous les éclats et aucune alarme pour les trois étoiles.":"Laisse un écho avec E, puis traverse les rayons avec ton outil."}</p>
       <div class="mb-decide">${this.lead?next:"<p>Le chef choisit la suite.</p>"}</div>
       ${btn("back","Choisir un autre casse")}${btn("exit","Retour au salon")}
    </section></div>`;
  }
  key(e){
    if(this.life.signal.aborted||e.isComposing)return;
    if(e.code==="Escape"){
      e.stopImmediatePropagation();e.preventDefault();
      if(e.type!=="keydown"||e.repeat||this.waiting)return;
      if($("Guide"))return $("Guide").remove();
      if(this.stage==="menu")return this.exit();
      if(this.stage==="ready"||this.stage==="result")return this.leave();
      return this.paused?this.resume():this.pause();
    }
    if(!this.room||e.target?.matches?.("input")||e.ctrlKey||e.altKey||e.metaKey)return;
    if(!["play","count"].includes(this.stage)||this.paused)return;
    const k=e.code,down=e.type==="keydown";
    e.stopImmediatePropagation();
    if(k==="Space"||k.startsWith("Arrow"))e.preventDefault();
    if(down&&e.repeat)return;
    if(down&&(k==="Space"||k==="KeyE"||k==="KeyR")){
      this.room.send("act",k==="Space"?"tool":k==="KeyE"?"seal":"rewind");return;
    }
    if(down&&/^Digit[1-4]$/.test(k)){this.room.send("mark",Number(k[5])-1);return}
    if(down)this.held.add(k);else this.held.delete(k);this.keys();
  }
  keys(force=false){
    if(!this.room)return;
    const h=this.held;
    let bits=0;
    for(let i=0;i<4;i++)if(h.has(settings.binds[controls[i]])||h.has(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"][i]))bits|=1<<i;
    if(bits===this.lastBits&&!force)return;
    this.lastBits=bits;this.lastSend=performance.now();this.room.send("keys",bits);
  }
  release(){this.held.clear();if(this.lastBits)this.keys()}
  pause(){
    if(this.paused||!this.room)return;
    this.release();this.paused=true;
    this.root.insertAdjacentHTML("beforeend",`<div id="mbPause" class="mb-curtain"><div class="mb-paper"><h2>Quitter le casse ?</h2><p>La pendule continue de tourner. Tes précédents records restent enregistrés.</p>${btn("resume","Reprendre","primary")}${btn("back","Quitter la partie")}</div></div>`);
  }
  resume(){this.paused=false;$("Pause")?.remove()}
  render(dt,now,r,fx){
    if(this.lastBits&&this.stage==="play"&&now-this.lastSend>180)this.keys(true);
    this.board?.render(dt,now,r,fx);
  }
  leave(reason=""){
    const room=this.room;this.room=null;this.paused=false;this.held.clear();
    if(room?.connection?.isOpen)room.leave(true).catch(()=>{});
    this.lastBits=0;
    this.board?.dispose();this.board=null;
    if(!this.life.signal.aborted){net.setStatus("lobby");net.social?.send("me:get");this.menu(reason)}
  }
  dispose(){
    this.life.abort();this.leave();this.root.remove();
  }
}

