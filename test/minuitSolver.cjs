// Joueur automatique de Minuit Bis. Il cherche son chemin avec le vrai move(), les vrais faisceaux et la vraie vitesse,
// puis joue la simulation seulement par input() et action(), comme un vrai client.
// Balayage long : node test/minuitSolver.cjs balayage [jours] [étages] [graines]
const M=require("../shared/minuit"),{Casse}=require("../src/minuit");
const {STEP,near}=M;
const HOLD=3,CELL=.25;
const DIRS=[0,1,2,4,8,5,9,6,10];

/** Distance de marche jusqu'au but, murs et portails compris (sert de guide à la recherche). */
function field(L,opened,[gx,gz],radius){
  const n=.25,w=Math.round(23.1/n)+1,h=Math.round(14.06/n)+1,dist=new Float64Array(w*h).fill(Infinity),px=i=>-11.55+i*n,pz=j=>-7.03+j*n;
  const boxes=opened?L.walls:[...L.walls,L.gate];
  const free=(x,z)=>!boxes.some(([a,b,c,d])=>Math.abs(x-a)<c/2+M.R-.02&&Math.abs(z-b)<d/2+M.R-.02);
  const open=new Uint8Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)open[j*w+i]=free(px(i),pz(j))?1:0;
  const buckets=[],put=(k,d)=>{if(d<dist[k]){dist[k]=d;(buckets[Math.floor(d*4)]||=[]).push([k,d])}};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(open[j*w+i]&&near(px(i),pz(j),[gx,gz],radius))put(j*w+i,0);
  for(let b=0;b<buckets.length;b++)for(let q=0;q<(buckets[b]?.length||0);q++){
    const [k,d]=buckets[b][q];if(d>dist[k])continue;
    const i=k%w,j=(k-i)/w;
    for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++){
      if(!a&&!c||i+a<0||j+c<0||i+a>=w||j+c>=h)continue;
      const o=(j+c)*w+i+a;if(open[o]&&(!a||!c||open[j*w+i+a]&&open[(j+c)*w+i]))put(o,d+n*Math.hypot(a,c));
    }
    L.portals.forEach((p,e)=>{
      const to=L.portals[1-e],tx=to[0]-Math.sign(to[0])*1.07;
      if(!near(px(i),pz(j),[tx,to[1]],.3))return;
      for(let v=0;v<h;v++)for(let u=0;u<w;u++)if(open[v*w+u]&&near(px(u),pz(v),p,.73))put(v*w+u,d+.1);
    });
  }
  return (x,z)=>{
    const i=Math.round((x+11.55)/n),j=Math.round((z+7.03)/n);let best=Infinity;
    for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++){const u=i+a,v=j+c;if(u<0||v<0||u>=w||v>=h)continue;const d=dist[v*w+u]+Math.hypot(px(u)-x,pz(v)-z);if(d<best)best=d}
    return best;
  };
}
/** Copie fidèle d'un pas de Casse.step() pour un seul joueur. Rend false si la lumière le touche. */
function tick(s,bits,sim,margin){
  const L=sim.level,x=(bits&2?1:0)-(bits&1?1:0),z=(bits&8?1:0)-(bits&4?1:0),k=x&&z?Math.SQRT1_2:1;
  if(x||z)s.face=Math.atan2(x,z);
  s.t++;s.light+=STEP;
  s.safe=Math.max(0,s.safe-STEP);s.cool=Math.max(0,s.cool-STEP);s.tele=Math.max(0,s.tele-STEP);
  if(s.dash>0){M.move(s,13.5*STEP*s.vx,13.5*STEP*s.vz,L,s.opened);s.dash-=STEP}
  else M.move(s,x*k*STEP*s.speed,z*k*STEP*s.speed,L,s.opened);
  if(!s.tele&&L.portals.length){
    const p=L.portals.findIndex(a=>near(s.x,s.z,a,.73));
    if(p>=0){const to=L.portals[1-p];s.x=to[0]-Math.sign(to[0])*1.07;s.z=to[1];s.tele=1}
  }
  if(s.safe>0)return true;
  return !L.beams.some(b=>M.lit(b,s.light,s.x,s.z,margin));
}
/** Plus court trajet daté jusqu'au but. Rend la liste des commandes, une par pas, ou null. */
function route(sim,p,goal,radius,{margin=0,dash=true,limit=30000}={}){
  const h=field(sim.level,sim.open,goal,radius),seen=new Set(),queue=[];
  const last=Math.floor(sim.level.seconds/STEP)-1;
  const push=o=>{
    const cost=o.t+1.02*h(o.x,o.z)/(o.speed*STEP);if(!(cost<=last+12))return;
    const key=Math.round(o.x/CELL)+"|"+Math.round(o.z/CELL)+"|"+Math.floor(o.t/HOLD)+"|"+Math.ceil(o.cool*4)+"|"+Math.ceil(o.safe*5);
    if(seen.has(key))return;seen.add(key);
    o.f=cost;let i=queue.length;queue.push(o);
    while(i){const j=(i-1)>>1;if(queue[j].f<=o.f)break;queue[i]=queue[j];i=j}queue[i]=o;
  };
  const pop=()=>{
    const top=queue[0],o=queue.pop();
    if(queue.length){let i=0;for(;;){let j=2*i+1;if(j>=queue.length)break;if(j+1<queue.length&&queue[j+1].f<queue[j].f)j++;if(queue[j].f>=o.f)break;queue[i]=queue[j];i=j}queue[i]=o}
    return top;
  };
  push({x:p.x,z:p.z,face:p.face,safe:p.safe,cool:p.cool,tele:p.tele,dash:p.dash,vx:p.vx,vz:p.vz,t:sim.tick,light:sim.lightTime,speed:sim.speed,opened:sim.open,from:null,bits:0,n:0});
  while(queue.length&&limit--){
    const o=pop();
    if(near(o.x,o.z,goal,radius)){
      const out=[];for(let s=o;s.from;s=s.from){for(let i=s.n-1;i>=0;i--)out.push([s.bits,s.tool&&i===0])}
      return out.reverse();
    }
    if(o.t>=last)continue;
    for(const bits of DIRS)for(let tool=0;tool<=(dash&&bits&&o.cool<=0&&sim.level.beams.length?1:0);tool++){
      const s={...o,from:o,bits,tool:!!tool,n:tool?8:HOLD};
      if(tool){
        s.face=Math.atan2((bits&2?1:0)-(bits&1?1:0),(bits&8?1:0)-(bits&4?1:0));
        s.dash=.24;s.cool=2.4*sim.recharge;s.vx=Math.sin(s.face);s.vz=Math.cos(s.face);s.safe=Math.max(.42,s.safe);
      }
      let ok=true;for(let i=0;i<s.n&&ok;i++)ok=tick(s,bits,sim,margin);
      if(ok)push(s);
    }
  }
  return null;
}
/** Joue un casse entier, seul. Rend le résultat du jeu, avec le temps de chaque boucle. */
function play(opts,{shards=true,slow=1,...how}={}){
  const sim=opts instanceof Casse?opts:new Casse(opts);
  sim.speed*=slow;
  const L=sim.level,p=sim.add("solo","default","dash");
  sim.start();
  const loops=[];let stuck="";
  const wait=()=>{for(let i=0;i<200&&sim.phase!=="play"&&!sim.result;i++)sim.step()};
  const go=(goal,r)=>{
    if(near(p.x,p.z,goal,r))return true;
    const path=route(sim,p,goal,r,how)||how.margin&&route(sim,p,goal,r,{...how,margin:0});if(!path){stuck="aucun chemin vers "+goal;return false}
    const round=sim.round;
    for(const [bits,tool] of path){
      sim.input("solo",bits);if(tool)sim.action("solo","tool");
      sim.step();if(sim.result||sim.round!==round||sim.phase!=="play")break;
    }
    sim.input("solo",0);
    return sim.result||near(p.x,p.z,goal,r+.02);
  };
  // les éclats sont répartis par le plus court détour : un par boucle tant qu'il en reste
  const nextShard=goal=>{
    const left=L.shards.map((s,i)=>i).filter(i=>!(sim.shards&(1<<i)));if(!shards||!left.length)return null;
    const h=field(L,sim.open,goal,.9),mine=(x,z)=>i=>field(L,sim.open,L.shards[i],.7)(x,z)+h(...L.shards[i]),cost=mine(p.x,p.z);
    return L.shards[left.sort((a,b)=>cost(a)-cost(b))[0]];
  };
  wait();
  const count=L.pads.length;
  for(let i=0;i<count&&!sim.result&&!stuck;i++){
    const s=nextShard(L.pads[i]);if(s&&!go(s,.7))break;
    if(!go(L.pads[i],.9))break;
    loops.push(+(sim.tick*STEP).toFixed(2));
    sim.action("solo","seal");sim.step();wait();
  }
  if(!sim.result&&!stuck)for(let s;(s=nextShard([0,-3]))&&go(s,.7););
  // la grille s'ouvre quand les échos sont arrivés ; on les attend à l'abri de l'allée centrale
  if(!sim.result&&!stuck&&go([0,-3.2],.5)){
    while(!sim.open&&!sim.result&&sim.phase==="play")sim.step();
    if(sim.open&&go(L.vault,.95)&&go(L.spawn,1.1))loops.push(+(sim.tick*STEP).toFixed(2));
  }
  return {win:false,stars:0,...sim.result,stuck,loops,seconds:L.seconds,allowed:L.loops,sim};
}
/** Un humain qui hésite : un quart plus lent, et il garde 30 cm entre lui et la lumière. */
const PRUDENT={margin:.3,slow:.75};
module.exports={play,route,field,PRUDENT};

if(require.main===module&&process.argv[2]==="balayage"){
  const days=Number(process.argv[3])||400,floors=Number(process.argv[4])||40,seeds=Number(process.argv[5])||8,today=M.today();
  const bad=[],t0=Date.now();let n=0,worst=0;
  const check=(name,opts)=>{
    for(const how of [{},PRUDENT]){
      const r=play(opts,how);n++;worst=Math.max(worst,Math.max(...r.loops)/r.seconds);
      if(!r.win||r.stars<3||r.round>r.allowed)bad.push(name+(how===PRUDENT?" (prudent) ":" ")+(r.stuck||r.reason||r.stars+" étoiles"));
    }
  };
  for(let i=1;i<=12;i++)for(const mode of ["album","silent"])check(mode+" "+i,{mode,level:i});
  for(let d=0;d<days;d++)check("jour "+(today+d),{mode:"daily",day:today+d});
  for(let s=0;s<seeds;s++)for(let i=1;i<=floors;i++)check("graine "+s*123457+" étage "+i,{mode:"endless",level:i,run:s*123457});
  console.log(n+" casses joués en "+((Date.now()-t0)/1000).toFixed(1)+" s ; boucle la plus longue : "+Math.round(worst*100)+" % du temps ; échecs : "+bad.length);
  for(const b of bad.slice(0,40))console.log("  "+b);
  process.exitCode=bad.length?1:0;
}
