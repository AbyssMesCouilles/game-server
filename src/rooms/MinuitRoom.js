const {Room}=require("colyseus");
const {Casse}=require("../minuit");
const M=require("../../shared/minuit");
const accounts=require("../accounts");
const progression=require("../progression");
const sessions=new Map();
const tools=new Map(M.TOOLS.map(t=>[t.id,t]));

function setup(o){
  const mode=M.VARIANTS.some(v=>v.id===o.mode)?o.mode:"album";
  const level=M.campaign(mode)&&Number.isInteger(o.level)&&M.FLOORS[o.level-1]?o.level:1;
  return {mode,level,day:M.today(),run:Math.floor(Math.random()*1000000),bonuses:{}};
}
function record(acc,L,r,combo){
  const data=acc.minuit||={};
  const old=data.best||={};
  const metric=L.mode==="album"?String(L.idx):L.mode==="silent"?"s"+L.idx:L.mode;
  const daily=L.mode==="daily",endless=L.mode==="endless";
  // Un casse commencé avant minuit et fini après ne remplace jamais le record du nouveau jour.
  const late=daily&&old[metric]?.day>L.day;
  const last=daily&&old[metric]?.day!==L.day?null:old[metric];
  const score=endless?combo:r.score;
  if(L.mode==="album"&&L.idx===M.openFloor(data))data.cleared=Math.max(data.cleared||0,L.idx);
  const pb=!late&&score>(last?.score||0);
  if(!late)old[metric]={stars:Math.max(r.stars,last?.stars||0),score:Math.max(score,last?.score||0),
    time:Math.min(r.seconds,last?.time||Infinity),stage:Math.max(L.idx,last?.stage||0),day:L.day};
  const first=!late&&(!last||(endless&&L.idx>last.stage));
  const news=progression.record(acc,"minuit",{first,clean:r.clean,loot:r.loot,mode:L.mode,level:L.idx});
  return {pb,news,data};
}
class MinuitRoom extends Room{
  onCreate(options){
    // Une place de plus que l'équipe : revenir par le code pendant que l'ancienne place attend encore. joinable garde la limite de quatre.
    this.maxClients=5;
    this.setPrivate(true);
    this.setPatchRate(null);
    this.opts=setup(options);
    this.lives=3;this.combo=0;this.crew=new Map();this.retours=new Map();this.since=Date.now();
    this.prepare();
    sessions.set(this.roomId,this);
    this.onMessage("hello",c=>this.welcome(c));
    this.onMessage("ping",(c,t)=>{if(Number.isFinite(t))c.send("pong",t)});
    this.onMessage("keys",(c,keys)=>this.sim.input(c.sessionId,keys));
    this.onMessage("act",(c,cmd)=>this.sim.action(c.sessionId,cmd));
    this.onMessage("mark",(c,i)=>{
      const e=this.crew.get(c.sessionId);
      if(!e||Date.now()-e.lastMark<850||!Number.isInteger(i)||!this.sim.level.pads[i])return;
      e.lastMark=Date.now();this.broadcast("mark",[c.sessionId,i]);
    });
    this.onMessage("go",(c,cmd)=>{
      if(this.owner!==c.sessionId)return;
      if(this.sim.phase==="ready"){
        if(cmd==="start"){this.sim.start();this.since=Date.now();this.broadcast("frame",this.sim.packet())}
        return;
      }
      if(!this.sim.result)return;
      const win=this.sim.result.win,endless=this.opts.mode==="endless";
      if(endless){
        if(this.lives<=0){
          if(cmd!=="retry")return;
          this.opts=setup({mode:"endless"});this.lives=3;this.combo=0;
        }else if(win){
          if(!this.offers().includes(cmd))return;
          if(cmd==="life")this.lives++;
          else this.opts.bonuses[cmd]=(this.opts.bonuses[cmd]||0)+1;
          this.opts.level++;
        }else if(cmd!=="retry")return;
      }else if(cmd==="next"){
        if(!win||!M.campaign(this.opts.mode)||this.opts.level>=M.FLOORS.length)return;
        const a=c.userData.acc;
        if(this.opts.level>=M.openFloor(a.minuit))return;
        this.opts.level++;
      }else if(cmd!=="retry")return;
      if(this.opts.mode==="daily")this.opts.day=M.today();
      this.prepare();this.sim.start();this.since=Date.now();
      for(const o of this.clients)this.welcome(o);
    });
    let acc=0;
    this.setSimulationInterval(dt=>{
      const sim=this.sim;
      // tout le monde a perdu sa connexion : la pendule attend le premier revenu
      if(!this.clients.length){acc=0;return}
      if(sim.result||sim.phase==="ready"){
        if(Date.now()-this.since>300000){this.since=Infinity;this.disconnect()}
        acc=0;return;
      }
      acc=Math.min(acc+dt,200);
      let stepped=false;
      while(acc+1e-5>=1000/30){
        acc-=1000/30;sim.step();stepped=true;
        if(sim.result)break;
      }
      if(!stepped)return;
      const event=sim.events.length>0;
      if(event){
        if(sim.events.some(e=>e[0]==="rewind"))this.broadcast("echo",[...sim.echoes.values()]);
        this.broadcast("events",sim.events.splice(0));
      }
      if(event||sim.result||!this.half)this.broadcast("frame",sim.packet());
      this.half=!this.half;
      if(sim.result)this.finish();
    },1000/30);
  }
  onAuth(c,options){
    if(!M.OPEN)return false;
    const acc=accounts.byToken.get(options.token);
    if(!acc||!this.accepts(acc))return false;
    if(!this.crew.size&&M.campaign(this.opts.mode)&&this.opts.level>M.openFloor(acc.minuit))return false;
    return acc;
  }
  onJoin(c,options,acc){
    if(!this.accepts(acc))throw Error("Équipe déjà en jeu");
    progression.ensure(acc);
    const old=this.absent(acc);
    if(old){
      // page rechargée ou jeu relancé : il reprend sa place, sans attendre la fin de l'ancienne connexion
      const e=c.userData=this.crew.get(old);
      this.crew.delete(old);this.crew.set(c.sessionId,e);this.sim.rename(old,c.sessionId);
      if(this.owner===old||e.chef)this.owner=c.sessionId;
      e.chef=false;this.retours.get(old).reject(false);
      if(this.clients.length<2)this.sim.resume();
      this.broadcast("crew",this.roster());
      return;
    }
    const t=tools.get(options.tool);
    const tool=t&&M.stars(acc.minuit)>=t.stars&&this.opts.mode!=="daily"?t.id:"dash";
    c.userData={acc,tool,lastMark:0};
    this.crew.set(c.sessionId,c.userData);
    this.owner||=c.sessionId;
    this.since=Date.now();
    // sorti en plein casse, il revient au départ de la boucle en cours
    if(this.sim.phase!=="ready"&&!this.sim.result)this.sim.add(c.sessionId,acc.skin,tool);
    this.assemble(c);
  }
  /** Place gardée d'un joueur dont la connexion est tombée. */
  absent(acc){
    for(const [id,e] of this.crew)if(e.acc.id===acc.id&&this.retours.has(id))return id;
    return null;
  }
  /** Un joueur du casse en cours peut toujours y revenir ; les autres entrent avant le départ ou entre deux casses. */
  accepts(acc){
    if(this.absent(acc))return true;
    if([...this.crew.values()].some(o=>o.acc.id===acc.id))return false;
    return this.joinable||this.crew.size<4&&this.partis.has(acc.id);
  }
  /** On rejoint une équipe avant le départ ou entre deux casses. */
  get joinable(){return this.crew.size<4&&(this.sim.phase==="ready"||!!this.sim.result)}
  /** Nouveau casse, avec le plan prévu pour la taille actuelle de l'équipe. */
  prepare(){
    this.partis=new Set();
    this.sim=new Casse({...this.opts,crew:Math.max(1,this.crew.size)});
    for(const [id,{acc,tool}] of this.crew)this.sim.add(id,acc.skin,tool);
    for(const e of this.crew.values())e.bilan=null;
    this.half=false;
  }
  /** L'équipe a changé. Avant le départ, le plan suit sa taille ; « except » demandera le sien lui-même. */
  assemble(except){
    if(this.sim.phase==="ready"){
      this.prepare();
      for(const c of this.clients)if(c!==except&&this.crew.has(c.sessionId))this.welcome(c);
    }
    this.broadcast("crew",this.roster());
  }
  roster(){
    return {owner:this.owner,members:Array.from(this.crew,([key,{acc,tool}])=>({key,name:acc.name,skin:acc.skin,tool}))};
  }
  offers(){
    const opts=M.BONUSES.filter(b=>b.id==="life"?this.lives<4:(this.opts.bonuses[b.id]||0)<3).map(b=>b.id);
    if(!opts.length)return ["continue"];
    const i=this.sim.level.seed%opts.length;
    return [...opts.slice(i),...opts.slice(0,i)].slice(0,3);
  }
  welcome(c){
    c.send("plan",{level:this.sim.level,lives:this.lives,combo:this.combo,bonuses:this.opts.bonuses,...this.roster()});
    c.send("echo",[...this.sim.echoes.values()]);
    c.send("frame",this.sim.packet());
    if(this.sim.result)this.report(c);
  }
  report(c){
    const {result:r,level:L}=this.sim,e=this.crew.get(c.sessionId),personal=e?.bilan||{};
    c.send("result",{...r,...personal,combo:this.combo,lives:this.lives,
      next:r.win&&M.campaign(L.mode)&&L.idx<M.FLOORS.length&&L.idx<M.openFloor(this.crew.get(c.sessionId)?.acc.minuit),
      offers:L.mode==="endless"&&r.win?this.offers():[]});
    // les récompenses ne s'annoncent qu'une fois
    delete personal.news;
  }
  finish(){
    this.since=Date.now();
    const s=this.sim,r=s.result,L=s.level,endless=L.mode==="endless";
    if(endless){if(r.win)this.combo+=r.score;else this.lives--}
    // le score compte aussi pour celui dont la connexion vient de tomber : il lira son bilan en revenant
    for(const [id,e] of this.crew){
      const played=s.players.get(id)?.contributed;
      e.bilan={played,...(r.win&&played?record(e.acc,L,r,this.combo):{})};
    }
    for(const c of this.clients){
      const e=this.crew.get(c.sessionId);if(!e)continue;
      this.report(c);
      if(r.win&&e.bilan.played)c.send("backup",accounts.backupOf(e.acc));
    }
  }
  async onLeave(c,consented){
    const id=c.sessionId,e=this.crew.get(id);if(!e)return;
    const present=()=>[...this.crew.keys()].find(k=>k!==id&&!this.retours.has(k));
    if(!consented){
      // Connexion tombée : place gardée 20 s. Un équipier présent peut mener la suite en attendant.
      this.sim.input(id,0);
      const wait=this.allowReconnection(c,20);this.retours.set(id,wait);
      const next=present();
      if(this.owner===id&&next){this.owner=next;e.chef=true;this.broadcast("crew",this.roster())}
      try{
        await wait;this.retours.delete(id);
        if(e.chef){e.chef=false;this.owner=id}
        if(this.clients.length<2)this.sim.resume();
        this.broadcast("crew",this.roster());
        return;
      }catch{this.retours.delete(id)}
    }
    if(!this.crew.delete(id))return;
    this.partis.add(e.acc.id);
    this.sim.remove(id);
    if(this.owner===id)this.owner=present()||this.crew.keys().next().value;
    if(this.crew.size)this.assemble();
  }
  onDispose(){sessions.delete(this.roomId)}
}
MinuitRoom.prototype.onUncaughtException=require("../garde-fou");
module.exports={MinuitRoom,sessions,setup,record};

