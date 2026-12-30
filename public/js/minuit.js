import M from "../../shared/minuit.js";
import {Theatre,colors} from "./minuitScene.js";
import {minuitSound} from "./minuitSound.js";
import {net} from "./net.js";
import {audio} from "./audio.js";
import {settings,keyLabel} from "./settings.js";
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
const labels={seal:"Écho scellé",rewind:"Retour à minuit",open:"La grille est ouverte !",take:"Diamant en main",drop:"Le diamant est retourné au coffre",shard:"Éclat récupéré",alarm:"Repéré !",shield:"Bouclier consommé",portal:"Passage secret"};
const ring={seal:0x33f6ed,shard:0x9bfffc,alarm:0xff354e,shield:0xffedbe,portal:0xd989ff,take:0xffcf64};
const controls=["left","right","forward","back"];
const arrows=["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"];
const css=n=>"#"+n.toString(16).padStart(6,"0");
const cap=action=>`<kbd>${clean(keyLabel(settings.binds[action]))}</kbd>`;
const walkKeys=()=>["forward","left","back","right"].map(k=>keyLabel(settings.binds[k])).join(" ");

export class Minuit {
  /** exit : retour au salon. code : salle à rejoindre tout de suite (invitation). */
  constructor(exit,code=""){
    this.exit=exit;this.sound=minuitSound(audio);this.lag=60;this.data=net.me.minuit||{};this.mode="album";
    this.floor=M.openFloor(this.data);this.tool="dash";this.held=new Set();
    this.life=new AbortController();const signal=this.life.signal;
    this.root=document.createElement("section");this.root.id="minuit";document.body.append(this.root);
    this.root.addEventListener("click",e=>{
      const b=e.target.closest("[data-op]");if(!b||b.disabled||this.waiting&&b.dataset.op!=="exit")return;
      audio.play("click");this.op(b.dataset.op);
    },{signal});
    for(const type of ["keydown","keyup"])addEventListener(type,e=>this.key(e),{capture:true,signal});
    for(const type of ["mousedown","mouseup"])addEventListener(type,e=>{
      if(type==="mouseup"||!e.target.closest?.("#minuit button,#minuit input,.mb-paper"))this.press("Mouse"+e.button,type==="mousedown",e);
    },{signal});
    addEventListener("blur",()=>this.release(),{signal});
    document.addEventListener("visibilitychange",()=>{if(document.hidden)this.release()},{signal});
    this.menu();
    if(code)this.join(code);
  }
  menu(error=""){
    this.stage="menu";this.release();this.sound.mood("menu");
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
      <div class="mb-stats"><span>${this.mode==="endless"?"3 vies":f.pads.length+" dalle"+(f.pads.length>1?"s":"")+" · "+f.seconds+" s par boucle"}</span><span>${score?score.score+" pts · "+(this.mode==="endless"?"étage "+score.stage:time(score.time)):"Aucun record"}</span></div>
      </section>
      <section>
       <span class="mb-over">TON OUTIL &nbsp; / &nbsp; ${clean(keyLabel(settings.binds.jump))}</span>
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
        <li>Marche sur une dalle dorée et appuie sur ${cap("interact")}. Ton écho rejouera ta course et restera sur la dalle à chaque boucle.</li>
        <li>Quand chaque dalle a son écho, la grille s’ouvre jusqu’au prochain retour à minuit. Chaque équipier ajoute une dalle au plan.</li>
        <li>Prends le diamant au nord et rapporte-le sur le cercle vert. Le rouge te renvoie au départ. Traverse avec ${cap("jump")}.</li>
      </ol>
      <p>Une étoile pour le diamant, une pour les trois éclats turquoise, une pour un casse sans alarme. Les éclats restent acquis entre les boucles.</p>
      <p>Déplace-toi avec tes touches habituelles ou les flèches. ${cap("reload")} termine ton tour. ${cap("slot1")} à ${cap("slot4")} signalent une dalle à l’équipe.</p>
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
    if(act==="action")this.act(id);
  }
  async join(id){
    if(this.waiting||this.room||this.life.signal.aborted)return;
    this.waiting=true;
    set($("Error"),"Ouverture du musée…");
    const opt={tool:this.tool,token:net.token,mode:this.mode,level:this.floor};
    try{
      const room=id?await net.client.joinById(id,opt):await net.client.create("minuit",opt);
      if(this.life.signal.aborted||room.name!=="minuit"){room.leave(true);if(!this.life.signal.aborted)this.menu("Cette partie n’est pas un casse.");return}
      this.modeRoom=room.roomId;
      net.setStatus("minuit");
      this.bind(room);
    }catch(e){if(!this.life.signal.aborted)this.menu(id?"Code inconnu, équipe complète ou casse déjà lancé. Vérifie le serveur.":"Échec de la préparation. Vérifie le niveau et la connexion.")}
    finally{this.waiting=false}
  }
  /** Branche une connexion, la première ou celle d'un retour après coupure. */
  bind(room){
      this.room=room;
      const on=(key,fn)=>room.onMessage(key,m=>{if(this.room===room)fn(m)});
      on("plan",m=>{
        this.board?.dispose();this.board=new Theatre(m.level);
        this.plan=m;this.mode=m.level.mode;
        if(M.campaign(this.mode))this.floor=m.level.idx;
        this.held.clear();this.lastSend=0;this.lastBits=0;
        this.stage="";this.result=null;this.paused=false;this.cool=0;
        this.speed=5.75*(1+.08*Math.min(3,m.bonuses?.tempo||0));
        this.roster(m);
      });
      on("crew",m=>{if(this.board)this.roster(m)});
      on("echo",list=>this.board?.echoes(list));
      on("frame",f=>{if(this.board)this.frame(f)});
      on("pong",sent=>{
        // aller-retour, plus l'attente moyenne du prochain pas du serveur
        const trip=performance.now()-sent+17;this.lag+=(Math.min(400,trip)-this.lag)*(this.pings++?.2:1);
      });
      on("mark",([key,i])=>{
        const p=this.board?.pads[i];if(!p)return;
        p.until=performance.now()+2600;
        this.speak((this.members.find(m=>m.key===key)?.name||"Équipe")+" → Dalle "+"ABCD"[i]);this.sound.fx("mark");
      });
      on("events",a=>{
        for(const [ev,p,id] of a)this.event(ev,p,id);
      });
      on("backup",b=>{net.backup=b});
      on("result",result=>{
        if(result.data){this.data=result.data;net.me.minuit=result.data}
        const fresh=!this.result&&this.stage!=="";
        this.result=result;this.results();
        if(fresh)this.sound.fx(result.win?"win":"lose");
        if(result.news?.length)this.onUnlock?.(result.news);
      });
      room.onLeave(code=>{
        if(this.room!==room)return;
        if(code===1000||code===4000)this.leave("L’équipe s’est déconnectée.");
        else this.comeBack(room);
      });
      room.send("hello");this.pings=0;this.pingAt=0;
  }
  /** Connexion coupée : le serveur garde la place 20 s, on retente sans quitter l'écran du casse. */
  async comeBack(lost){
    const box=document.createElement("div");box.className="reconnect";box.textContent="Connexion perdue… reconnexion";document.body.append(box);
    this.release();
    for(let i=0;i<10&&this.room===lost;i++){
      try{
        const room=await net.client.reconnect(lost.reconnectionToken);
        if(this.room!==lost)room.leave(true).catch(()=>{});
        else{this.bind(room);box.textContent="Reconnecté !";setTimeout(()=>box.remove(),1500);return}
      }catch{await new Promise(r=>setTimeout(r,2000))}
    }
    box.remove();
    if(this.room===lost){const code=this.modeRoom;this.leave("Connexion perdue. Clique sur Rejoindre pour retrouver ton équipe.");if($("Code"))$("Code").value=code}
  }
  /** Ce qui vient de se passer dans la salle : un mot, un son, un anneau au sol. */
  event(ev,p,id){
    const board=this.board;if(!board)return;
    const self=p===this.room.sessionId,at=board.spot(p),L=this.plan.level;
    if(ev==="seal"||ev==="alarm")board.crew.get(p)?.char.setMood(ev==="alarm"?"hurt":"happy",.65);
    if(ev==="tool"){if(!self||id!=="dash"&&id!=="ward")this.sound.fx(id);return}
    if(ev==="reset")return;
    if(labels[ev]){
      const who=!self&&p&&this.members.length>1?this.members.find(m=>m.key===p)?.name:"";
      this.speak((who?who+" · ":"")+labels[ev]+(ev==="seal"?" · "+"ABCD"[id]:""),ev);
    }
    this.sound.fx(ev);
    if(ev==="open")board.wave(L.gate[0],L.gate[1],0xffd458,3.4);
    else if(ev==="seal")board.wave(...L.pads[id],ring.seal,2.6);
    else if(ev==="shard")board.wave(...L.shards[id],ring.shard,1.8);
    else if(ev==="portal"){for(const o of L.portals)board.wave(...o,ring.portal,1.7)}
    else if(ring[ev]&&at)board.wave(at.x,at.z,ring[ev],ev==="alarm"?4:2.4);
    if(ev==="alarm")this.flash(self?"alarm":"warn");
    if(ev==="open"||ev==="take")this.flash("gold");
  }
  flash(kind){
    const o=$("Flash");if(!o)return;
    o.className="";void o.offsetWidth;o.className=kind;
  }
  act(id){
    if(!this.room||this.stage!=="play"||this.paused)return;
    if(id==="tool"){
      const now=performance.now(),tool=this.members.find(m=>m.key===this.room.sessionId)?.tool;
      if((tool==="dash"||tool==="ward")&&!this.cool&&!(now<this.lunged)&&!this.done){
        this.lunged=now+900;this.board.dash(tool==="dash"?8*M.STEP:5*M.STEP);this.sound.fx("dash");
      }
    }
    this.room.send("act",id);
  }
  roster({owner,members}){
    this.members=members;this.lead=owner===this.room.sessionId;
    this.board.roster(members,this.room.sessionId);this.team();
    if(this.stage==="ready")this.staging();
    if(this.result)this.results();
  }
  staging(){
    this.root.className="mb-stage";this.sound.mood("menu");
    const L=this.plan.level;
    this.root.innerHTML=`<div class="mb-dossier"><span class="mb-over">${M.VARIANTS.find(v=>v.id===L.mode).name} &nbsp; / &nbsp; ${pad(L.idx)}</span>
    <h2>${L.name}</h2><p>${L.hint}</p>
    <p class="mb-plan">${L.pads.length} dalle${L.pads.length>1?"s":""} · ${L.seconds} s par boucle · ${L.loops} boucles${this.members.length>1?" · une dalle de plus par équipier":""}</p>
    <div class="mb-band">${this.members.map(m=>`<div><b style="color:${css(this.board.crew.get(m.key)?.color||colors[0])}">● ${clean(m.name)}${m.key===this.room.sessionId?" · toi":""}</b><span>${M.TOOLS.find(t=>t.id===m.tool)?.name}</span></div>`).join("")}</div>
    <small>CODE D’ÉQUIPE &nbsp; • &nbsp; ${this.members.length}/4</small><div class="mb-code"><code>${clean(this.modeRoom)}</code>${btn("copy","Copier")}</div>
    <p id="mbMsg" role="status">${this.members.length>3?"Équipe au complet.":"Même serveur requis pour rejoindre."}</p>
    ${this.lead?btn("go-start",this.members.length>1?"Lancer en équipe":"Lancer le casse","primary")+btn("invite","Inviter mon salon"):"<p>Le chef lance la partie.</p>"}
    ${btn("back","Retour")}${btn("guide","Règles")}</div>`;
  }
  hud(){
    const L=this.plan.level;
    this.root.className="mb-stage";
    this.root.innerHTML=`<div class="mb-infos"><div class="mb-time"><span id="mbLoop"></span><b id="mbTime"></b><i id="mbClock"></i></div>
      <div class="mb-task"><b id="mbGoal"></b><span id="mbSub"></span></div>
      <div class="mb-steals"><b id="mbLoot"></b>${btn("pause","Ⅱ")}</div></div>
      <div id="mbFlash"></div><div id="mbTeam"></div>
      <div id="mbSay" role="status"></div><div id="mbTurn"><i></i><i></i></div><div id="mbCountdown"></div>
      <div class="mb-strip"><span>${L.pads.map((a,i)=>btn("mark-"+i,"ABCD"[i],"",`id="mbPad${i}" title="Signaler à l’équipe avec ${clean(keyLabel(settings.binds["slot"+(i+1)]))}"`)).join("")}</span>
      ${btn("action-seal",cap("interact")+" Écho","","id=mbSeal")}
      ${btn("action-tool",cap("jump")+" <span id=mbTool></span>","","id=mbToolBtn")}
      ${btn("action-rewind",cap("reload")+" Boucle")}</div>`;
    this.goalText="";this.team();
  }
  /** Rappel des équipiers, avec leur couleur. */
  team(){
    const box=$("Team");if(!box)return;
    box.innerHTML=this.members.length<2?"":this.members.map(m=>`<span data-key="${clean(m.key)}"><i style="background:${css(this.board.crew.get(m.key)?.color||colors[0])}"></i>${clean(m.name)}<em></em></span>`).join("");
  }
  /** Quoi faire maintenant : titre, précision, endroit à montrer. */
  objective(f,me){
    const L=this.plan.level,b=this.board,[id,x,z,,sealed]=me,age=f.t*M.STEP,here=[x/100,z/100];
    const first=L.mode==="album"&&L.idx===1&&!this.data.cleared,k=a=>keyLabel(settings.binds[a]);
    if(f.phase==="rewind")return ["Retour à minuit",first?"Tout recommence, sauf tes échos et tes éclats.":"",null];
    if(f.carrier===id)return ["Rapporte le diamant sur le cercle vert",first?"Dernière ligne droite : c’est la sortie.":"",L.spawn];
    if(f.carrier)return ["Escorte le diamant jusqu’à la sortie","",L.spawn];
    if(f.gate)return ["Grille ouverte : prends le diamant",first?"Il est au nord, derrière la grille. Elle se referme au prochain retour à minuit.":"",L.vault];
    if(sealed)return [sealed===1?"Écho prêt · Attends ton équipe":"Tour terminé · Attends ton équipe","",null];
    const free=L.pads.map((v,i)=>i).filter(i=>!(f.pads&(1<<i))&&!b.ghosts.some(g=>g.pad===i));
    const under=L.pads.findIndex((v,i)=>M.near(...here,v,.98)&&!b.ghosts.some(g=>g.pad===i));
    if(under>=0)
      return ["Appuie sur "+k("interact")+" pour laisser un écho",first?"Le temps repart à zéro. Ton écho refera ce trajet et tiendra la dalle à ta place.":"",null];
    if(free.length){
      const near=free.reduce((a,i)=>Math.hypot(L.pads[i][0]-here[0],L.pads[i][1]-here[1])<Math.hypot(L.pads[a][0]-here[0],L.pads[a][1]-here[1])?i:a);
      return ["Rejoins la dalle "+"ABCD"[near],first?"Déplace-toi avec "+walkKeys()+" ou les flèches, jusqu’au cercle doré.":"",L.pads[near]];
    }
    const eta=Math.ceil(Math.max(0,...b.ghosts.map(g=>g.arrival))-age);
    return ["Attends devant la grille",first?"Ton écho court vers la dalle et ouvrira la grille. Les éclats turquoise valent une étoile de plus.":eta>0?"Tes échos arrivent dans "+eta+" s":"",[L.gate[0],L.gate[1]+.9]];
  }
  frame(f){
    this.board.frame(f);
    if(f.phase===this.stage&&f.phase==="ready")return;
    if(f.phase!==this.stage){
      const from=this.stage;this.stage=f.phase;
      if(f.phase==="ready"){this.staging();return}
      if(f.phase==="result")return;
      if(!["play","rewind","count"].includes(from))this.hud();
      this.sound.mood(f.phase==="rewind"?"hush":"play");this.counted=0;
      this.root.classList.toggle("mb-back",f.phase==="rewind");
      if(f.phase==="play"){this.lunged=0;this.keys(true);this.sound.fx("go")}
    }
    if(f.phase==="count"&&this.counted!==(this.counted=Math.ceil(f.left/100))&&this.counted)this.sound.fx("count");
    if(!this.room||!$("Goal")||f.phase==="result")return;
    const L=this.plan.level,me=f.team.find(a=>a[0]===this.room.sessionId);if(!me)return;
    const [id,x,z,,sealed,cool,,guard]=me;
    this.cool=cool;this.done=!!sealed;
    const tool=this.members.find(m=>m.key===id)?.tool;
    const onPad=L.pads.some((v,i)=>M.near(x/100,z/100,v,.98)&&!this.board.ghosts.some(g=>g.pad===i));
    const [goal,detail,target]=this.objective(f,me);
    for(const ghost of this.board.ghosts){
      const button=$("Pad"+ghost.pad),left=ghost.arrival-f.t*M.STEP;
      const eta=left>0&&f.phase==="play"&&!(f.pads&(1<<ghost.pad))?Math.ceil(left):0;
      set(button,"ABCD"[ghost.pad]+(eta?" · "+eta+"s":""));
    }
    this.board.goal=target;
    if(goal!==this.goalText){
      this.goalText=goal;set($("Goal"),goal);
      const box=$("Goal").parentNode;box.classList.remove("new");void box.offsetWidth;box.classList.add("new");
    }
    const status=(L.mode==="endless"?"Étage "+L.idx+" · "+this.plan.lives+" vie"+(this.plan.lives>1?"s":""):L.name)+" · "+(f.alarms?f.alarms+" alarme"+(f.alarms>1?"s":""):"Aucune alarme");
    set($("Sub"),detail||status);
    $("Goal").parentNode.classList.toggle("coach",L.mode==="album"&&L.idx===1&&!this.data.cleared&&!!detail);
    for(const o of $("Team").children){
      const p=f.team.find(a=>a[0]===o.dataset.key);
      set(o.lastChild,!p?"":f.carrier===p[0]?"♦":p[4]===1?"écho":p[4]?"attend":"");
    }
    set($("Loop"),"BOUCLE "+f.n+" / "+f.loops);$("Loop").classList.toggle("urgent",f.n>=f.loops);
    set($("Countdown"),f.phase==="count"?String(Math.ceil(f.left/100)):f.phase==="rewind"?"MINUIT BIS":"");
    const age=f.t*M.STEP;
    if(f.phase==="play")this.sound.clock(L.seconds-age,L.seconds);
    set($("Time"),"00:"+pad(Math.ceil(Math.max(0,L.seconds-age))));
    $("Time").classList.toggle("urgent",L.seconds-age<5);
    $("Clock").style.transform="scaleX("+Math.max(0,1-age/L.seconds)+")";
    set($("Loot"),"♦ "+((f.shards&1)+(f.shards>>1&1)+(f.shards>>2&1))+" / 3");
    set($("Tool"),cool?(cool/100).toFixed(1)+" s":guard?"Bouclier prêt":tool==="ward"?"Esquive":M.TOOLS.find(t=>t.id===tool)?.name);
    $("Seal").classList.toggle("hot",onPad&&!sealed&&f.carrier!==id);
    $("ToolBtn").classList.toggle("cold",cool>0);
    for(let i=0;i<L.pads.length;i++)$("Pad"+i).classList.toggle("active",!!(f.pads&(1<<i)));
  }
  speak(text,kind=""){
    const msg=$("Say");if(!msg)return;
    msg.textContent=text;msg.className="";void msg.offsetWidth;msg.className="rise "+kind;
  }
  results(){
    const r=this.result,L=this.plan.level;
    this.stage="result";this.release();this.paused=false;this.root.className="mb-stage";this.sound.mood("end");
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
       <p>${!r.played?"Participe au casse pour enregistrer ton score.":run&&r.win?"Choisissez un avantage pour poursuivre l’ascension.":r.win&&r.stars===3?"Aucune alarme, tous les éclats. Un sans-faute.":r.win?"Tous les éclats et aucune alarme pour les trois étoiles.":"Laisse un écho avec "+clean(keyLabel(settings.binds.interact))+", puis traverse les rayons avec ton outil."}</p>
       <div class="mb-decide">${this.lead?next:"<p>Le chef choisit la suite.</p>"}</div>
       ${btn("back","Choisir un autre casse")}${btn("exit","Retour au salon")}
    </section></div>`;
  }
  key(e){
    if(this.life.signal.aborted||e.isComposing)return;
    if(e.code==="Escape"){
      e.stopImmediatePropagation();e.preventDefault();
      if(e.type!=="keydown"||e.repeat)return;
      if($("Guide"))return $("Guide").remove();
      if(this.stage==="menu")return this.exit();
      if(this.stage==="ready"||this.stage==="result")return this.leave();
      return this.paused?this.resume():this.pause();
    }
    if(e.type==="keyup"&&this.held.delete(e.code)){this.keys();return}
    if(!this.room||e.target?.matches?.("input")||e.ctrlKey||e.altKey||e.metaKey)return;
    this.press(e.code,e.type==="keydown",e);
  }
  /** Touche ou bouton de souris, selon les réglages du joueur. */
  press(k,down,e){
    if(!this.room||!["play","count","rewind"].includes(this.stage))return;
    if(!down){this.held.delete(k);this.keys();return}
    if(this.paused||$("Guide"))return;
    const b=settings.binds,act=k===b.jump?"tool":k===b.interact?"seal":k===b.reload?"rewind":"";
    const mark=[b.slot1,b.slot2,b.slot3,b.slot4].indexOf(k),walk=controls.some(c=>b[c]===k)||arrows.includes(k);
    e.stopImmediatePropagation?.();
    if(act||walk||mark>=0||k==="Tab")e.preventDefault();
    if(e.repeat)return;
    if(act)return this.act(act);
    if(mark>=0)return this.room.send("mark",mark);
    // la touche reste retenue pendant le rembobinage : on repart sans la relâcher
    if(walk){this.held.add(k);this.keys()}
  }
  keys(force=false){
    if(!this.room)return;
    const h=this.held;
    let bits=0;
    for(let i=0;i<4;i++)if(h.has(settings.binds[controls[i]])||h.has(arrows[i]))bits|=1<<i;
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
    if(this.room&&now>this.pingAt){this.pingAt=now+(this.pings<4?250:1500);this.room.send("ping",performance.now())}
    if(!this.board)return;
    const d=this.board.drive||={bits:0,speed:0,lag:0};
    d.bits=this.lastBits||0;d.speed=this.speed;d.lag=this.lag;
    this.board.render(dt,now,r,fx);
  }
  leave(reason=""){
    const room=this.room;this.room=null;this.paused=false;this.held.clear();
    if(room?.connection?.isOpen)room.leave(true).catch(()=>{});
    this.lastBits=0;
    this.board?.dispose();this.board=null;
    if(!this.life.signal.aborted){net.setStatus("lobby");net.social?.send("me:get");this.menu(reason)}
  }
  dispose(){
    this.life.abort();this.leave();this.sound.dispose();this.root.remove();
  }
}

