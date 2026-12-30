// Simulation autoritaire à pas fixe. Aucun déplacement ni enregistrement fourni par le client.
const M=require("../shared/minuit");
const {near,STEP}=M;
const q=n=>Math.round(n*100);
const sample=p=>{p.trace.push(q(p.x),q(p.z))};
class Casse {
  constructor({mode="album",level=1,day=M.today(),run=0,bonuses={},crew=1}={}){
    this.level=M.clock(mode,level,day,run,crew);
    const L=this.level;
    L.seconds+=Math.min(6,(bonuses.time||0)*2);
    this.speed=5.75*(1+.08*Math.min(3,bonuses.tempo||0));
    this.recharge=1-.15*Math.min(3,bonuses.recharge||0);
    this.players=new Map();
    this.echoes=new Map();
    this.round=1;this.elapsed=0;this.tick=0;this.time=0;this.lightTime=0;this.frozen=0;
    this.open=false;this.carrier=null;this.shards=0;this.alarms=0;this.pressed=0;this.result=null;
    this.phase="ready";this.delay=0;this.events=[];
  }
  add(id,skin,tool){
    const p={id,skin,tool,contributed:false,alarms:0};
    this.players.set(id,p);this.spawn(p);
    // Entré en cours de boucle : son futur écho aura attendu au départ jusque-là.
    for(let i=3;i<=this.tick;i+=3)sample(p);
    return p;
  }
  /** Le même joueur, revenu par une autre connexion : place, écho et diamant restent les siens. */
  rename(old,id){
    const p=this.players.get(old);if(!p)return;
    this.players.delete(old);p.id=id;this.players.set(id,p);
    if(this.carrier===old)this.carrier=id;
    for(const e of this.echoes.values())if(e.owner===old)e.owner=id;
  }
  /** Personne n'était connecté : la pendule attendait, un court décompte rend la main. */
  resume(){
    if(this.phase==="play"){this.phase="count";this.delay=1.5}
  }
  remove(id){
    this.players.delete(id);this.drop(id);
    // Un équipier en moins : ceux qui restent gardent de quoi sceller toutes les dalles, même seuls.
    if(this.players.size&&this.phase!=="ready"&&!this.result)
      this.level.loops=Math.max(this.level.loops,this.round+this.level.pads.length-this.echoes.size);
  }
  drop(id){
    if(this.carrier!==id)return;
    this.carrier=null;this.events.push(["drop",id]);
  }
  spawn(p){
    const [x,z]=this.level.spawn;
    Object.assign(p,{x,z,dx:0,dz:0,face:0,dash:0,cool:0,safe:0,tele:0,shield:p.tool==="ward",sealed:0,last:this.tick,trace:[]});
    sample(p);
  }
  start(){
    if(this.phase!=="ready"||!this.players.size)return;
    this.phase="count";this.delay=2.1;
  }
  input(id,bits){
    const p=this.players.get(id);
    if(!p||p.sealed||this.result||!Number.isInteger(bits)||bits<0||bits>15)return;
    const x=(bits&2?1:0)-(bits&1?1:0),z=(bits&8?1:0)-(bits&4?1:0),k=x&&z?Math.SQRT1_2:1;
    p.dx=x*k;p.dz=z*k;p.last=this.tick;
    if(x||z)p.face=Math.atan2(x,z);
  }
  seal(p){
    const pad=this.level.pads.findIndex((point,i)=>near(p.x,p.z,point,.98)&&!this.echoes.has(i));
    if(pad<0||this.carrier===p.id)return false;
    sample(p);
    const path=p.trace;this.echoes.set(pad,{pad,path,skin:p.skin,owner:p.id,round:this.round});
    p.sealed=1;p.contributed=true;
    this.events.push(["seal",p.id,pad]);return true;
  }
  action(id,cmd){
    const p=this.players.get(id);
    if(this.phase!=="play"||!p||p.sealed)return;
    if(cmd==="seal"){this.seal(p);return}
    if(cmd==="rewind"){if(this.carrier!==id){if(!this.seal(p))p.sealed=2}return}
    if(cmd!=="tool"||p.cool>0)return;
    if(p.tool==="freeze"){
      this.frozen=2.4;p.cool=7*this.recharge;
    }else if(p.tool==="phase"){
      p.safe=1.6;p.cool=5*this.recharge;
    }else{
      p.dash=p.tool==="dash"?.24:.15;p.cool=2.4*this.recharge;
      p.vx=Math.sin(p.face);p.vz=Math.cos(p.face);
      p.safe=Math.max(.42,p.safe);
    }
    this.events.push(["tool",id,p.tool]);
  }
  hit(p){
    if(p.safe>0)return;
    if(p.shield){p.shield=false;p.safe=1.5;this.events.push(["shield",p.id]);return}
    this.alarms++;p.alarms++;this.events.push(["alarm",p.id]);
    if(this.level.mode==="silent"){this.finish(false,"L’alarme a sonné");return}
    this.drop(p.id);
    [p.x,p.z]=this.level.spawn;p.safe=1.4;p.dash=0;
  }
  step(){
    if(this.result || this.phase==="ready")return;
    if(this.phase!=="play"){
      this.delay-=STEP;
      if(this.delay>1e-6)return;
      if(this.phase==="rewind"){
        this.round++;this.tick=this.time=this.lightTime=this.frozen=this.pressed=0;
        this.open=false;this.carrier=null;
        for(const p of this.players.values())this.spawn(p);
        this.events.push(["reset",this.round]);
      }
      this.phase="play";this.delay=0;
    }
    this.tick++;this.time=this.tick*STEP;this.elapsed+=STEP;
    if(this.frozen>0)this.frozen=Math.max(0,this.frozen-STEP);
    else this.lightTime+=STEP;
    const L=this.level;
    // Seul un écho tient une dalle : celui d'un tour passé, ou celui qu'un équipier vient de sceller.
    let mask=0,all=true;
    for(const echo of this.echoes.values()){
      if(echo.round===this.round || this.time>=M.arrival(echo.path))mask|=1<<echo.pad;
    }
    for(const p of this.players.values()){
      if(p.sealed)continue;
      all=false;
      if(this.tick-p.last>16)p.dx=p.dz=0;
      for(const k of ["safe","cool","tele"])if(p[k]>0)p[k]=Math.max(0,p[k]-STEP);
      if(p.dash>0){
        M.move(p,13.5*STEP*p.vx,13.5*STEP*p.vz,L,this.open);
        p.dash-=STEP;
      }else M.move(p,p.dx*STEP*this.speed,p.dz*STEP*this.speed,L,this.open);
      if(Math.abs(p.x)>1.2||p.z<4.5)p.contributed=true;
      if(!p.tele&&L.portals.length){
        const portal=L.portals.findIndex(a=>near(p.x,p.z,a,.73));
        if(portal!==-1){
          const to=L.portals[1-portal];p.x=to[0]-Math.sign(to[0])*1.07;p.z=to[1];p.tele=1;
          this.events.push(["portal",p.id]);
        }
      }
      for(const b of L.beams)if(M.lit(b,this.lightTime,p.x,p.z)){this.hit(p);if(this.result)return;break}
      if(this.tick%3===0)sample(p);
      for(let i=0;i<L.shards.length;i++)if(!(this.shards&(1<<i))&&near(p.x,p.z,L.shards[i],.76)){
        this.shards|=1<<i;this.events.push(["shard",p.id,i]);
      }
      if(!this.carrier&&this.open&&near(p.x,p.z,L.vault,1)){
        this.carrier=p.id;this.events.push(["take",p.id]);
      }
      if(this.carrier===p.id&&near(p.x,p.z,L.spawn,1.18)){this.finish(true);return}
    }
    this.pressed=mask;
    if(!all&&!this.open&&mask===(1<<L.pads.length)-1){
      this.open=true;this.events.push(["open"]);
    }
    if(all||this.time>=L.seconds){
      if(this.round>=L.loops){this.finish(false,"Plus de boucles");return}
      for(const p of this.players.values())if(!p.sealed)this.seal(p);
      this.phase="rewind";this.delay=1.25;this.events.push(["rewind"]);
    }
  }
  finish(win,reason=""){
    if(this.result)return;
    const loot=(this.shards&1)+((this.shards>>1)&1)+((this.shards>>2)&1);
    const clean=this.alarms===0;
    const stars=win?1+Number(clean)+Number(loot===3):0;
    const score=win?Math.max(1,Math.round(1000+stars*300+100*loot+200*(this.level.loops-this.round)-this.elapsed*6-this.alarms*70)):0;
    this.phase="result";this.result={win,reason,stars,loot,clean,score,seconds:+this.elapsed.toFixed(2),round:this.round,alarms:this.alarms};
  }
  packet(){
    return {t:this.tick,phase:this.phase,n:this.round,loops:this.level.loops,left:q(this.delay),lights:q(this.lightTime),freeze:q(this.frozen),
      pads:this.pressed,gate:this.open,carrier:this.carrier,shards:this.shards,alarms:this.alarms,
      team:Array.from(this.players.values(),p=>[p.id,q(p.x),q(p.z),q(p.face),p.sealed,q(p.cool),q(p.safe),p.shield?1:0,p.dash>0?1:0])};
  }
}
module.exports={Casse};

