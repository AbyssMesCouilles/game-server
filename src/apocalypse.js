const A=require("../shared/apocalypse");
const D=require("../shared/decharge");
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(x,m)=>Math.max(-m,Math.min(m,x));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const inside=(b,x,z,k=0)=>Math.max(Math.abs(x-b.x),Math.abs(z-b.z))<b.r+k;
const roof=(x,z)=>A.blocks.find(b=>inside(b,x,z));
// Les trémies ne sont pas un sol praticable. Les esquiver dans la rue
// évite aux groupes de marcher au-dessus des escaliers ouverts.
const pits=A.mouths.map(j=>{
  const {start,end,half}=A.vault, span=(end-start)*.5;
  const [x,z]=j.at((start+end)*.5);
  return {x,z,rx:j.u?span:half,rz:j.u?half:span};
});
const solids=A.blocks.map(({x,z,r})=>({x,z,rx:r,rz:r})).concat(pits);
function clear(x,z,u,v){
  // Intersection segment / emprise au sol, uniquement à la réévaluation du trajet.
  const dx=u-x||1e-8,dz=v-z||1e-8;
  for(const b of solids){
    const w=b.rx+.36,h=b.rz+.36;
    const a=(b.x-w-x)/dx,c=(b.x+w-x)/dx,e=(b.z-h-z)/dz,f=(b.z+h-z)/dz;
    if(Math.max(0,Math.min(a,c),Math.min(e,f))<Math.min(1,Math.max(a,c),Math.max(e,f)))return false;
  }
  return true;
}
const nodes=solids.flatMap(b=>[-1,1].flatMap(i=>[-1,1].map(j=>[b.x+i*(b.rx+1.3),b.z+j*(b.rz+1.3)])));
const paths=nodes.map(([x,z])=>nodes.map(([u,v])=>clear(x,z,u,v)?Math.hypot(x-u,z-v):Infinity));
for(const k of paths.keys())for(const row of paths)for(let j=0;j<row.length;j++)row[j]=Math.min(row[j],row[k]+paths[k][j]);
function path(Z,x,z){
  if(clear(Z.x,Z.z,x,z))return null;
  let goal=-1,best=Infinity;
  for(let i=0;i<nodes.length;i++){
    const [a,b]=nodes[i],d=Math.hypot(x-a,z-b);
    if(d<best && clear(x,z,a,b)){best=d;goal=i}
  }
  if(goal<0)return null;
  let point=null;best=Infinity;
  for(let i=0;i<nodes.length;i++){
    const [a,b]=nodes[i],d=Math.hypot(Z.x-a,Z.z-b);
    if(d>.7 && d+paths[i][goal]<best && clear(Z.x,Z.z,a,b)){point=nodes[i];best=d+paths[i][goal]}
  }
  return point;
}
class District {
  constructor(h,ST){
    this.h=h; this.room=h.room;this.ST=ST;
    this.tiers=[0,0,0];this.builtBy=[0,0,0];this.cells=0;this.used=false;
    this.sites=A.sites.map(()=>0);this.jobs=[];this.cycle=0;this.nextPulse=0;
    this.room.onMessage?.("city:slam",client=>{
      const sid=client.sessionId,p=this.room.state.players.get(sid);
      if(!p||p.dead||p.spec||p.loading||h.ended||!this.room.ready(sid,"slam",6300))return;
      for(const q of h.zs.values())if(!q.dead&&dist(q,p)<5&&Math.abs(q.y-p.y)<2)h.damage(sid,q.id,55,"shock",null,false);
      this.send("land",{x:p.x,y:p.y,z:p.z});
    });
    this.room.onMessage?.("city:upgrade",(client,m)=>this.upgrade(client,m));
    this.room.onMessage?.("city:pulse",client=>this.overload(client));
    this.room.onMessage?.("city:use",(client,i)=>this.use(client,i));
  }
  send(op,data={}){ this.room.broadcast("city",{op,...data}); }
  snapshot(){
    return {hp:this.sites,tier:this.tiers,max:this.tiers.map((v,i)=>A.maxHealth(v,this.builtBy[i])),cells:this.cells,spent:this.used};
  }
  sync(client){client.send("city",{op:"sites",...this.snapshot()});}
  changed(){this.send("sites",this.snapshot());}
  upgrade(client,m){
    const i=m?.i,h=this.h;
    if(!Number.isInteger(i)||i<0||i>2||m.tier!==this.tiers[i]||m.tier>=2||!this.sites[i])return;
    const p=h.canShop(client);
    if(!p||p.loading||!h.pay(client,p,A.upgradeCost[m.tier]))return;
    this.sites[i]=A.maxHealth(++this.tiers[i],this.builtBy[i]);
    this.send("repair",{i,by:p.name,tier:this.tiers[i]});this.changed();
  }
  overload(client){
    const h=this.h,p=this.room.state.players.get(client.sessionId);
    if(!p||p.dead||p.spec||p.loading||h.ended||h.S.phase!=="wave"||this.cells!==3||this.used)return;
    this.used=true;
    const now=Date.now();
    for(const q of h.zs.values()){
      if(q.dead||q.jump||q.entry||Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)>25)continue;
      const prior=q.stunUntil||0;
      h.damage(client.sessionId,q.id,65,"shock",null,false);
      q.stunUntil=Math.max(prior,now+(q.T.boss?900:3600));
    }
    this.send("overload",{x:p.x,y:p.y,z:p.z});this.changed();
  }
  use(client,i){
    const h=this.h,sid=client.sessionId,p=this.room.state.players.get(sid),s=A.sites[i];
    if(!s||!Number.isInteger(i)||!p||p.dead||p.loading||p.spec||h.ended||Math.hypot(p.x-s.x,p.y-s.y,p.z-s.z)>3.5||!this.room.ready(sid,"district",500))return;
    if(s.kind==="depot"){
      if(this.sites[i])return;
      const reward=A.cacheReward(s);
      this.sites[i]=1;p.scrap+=reward;
      // Un condensateur dans les catacombes, un autre sur les toits.
      if(s.y && !this.used)this.cells|=s.y<0?1:2;
      const k=pick(s.y?["dragon","elephant","kit","drumshot"]:["bandage","grenade","shield_small","pistol","smg","meatDeluxe"]);
      this.room.drop(k,s.x+.95,s.y+.12,s.z,null,s.y?3:1,65535,1);
      client.send("notice",{text:"Récupération · +"+reward+" 🔩",color:"#61ffbd"});
    }else{
      const skill=Math.max(this.builtBy[i],h.perk(sid,"architect"));
      const max=A.maxHealth(this.tiers[i],skill);
      if(this.sites[i]>=max)return;
      if(!h.pay(client,p,this.sites[i]?A.repairCost:s.cost))return;
      this.builtBy[i]=skill;this.sites[i]=max;
      this.send("repair",{i,by:p.name});
    }
    this.changed();
  }
  begin(n,now){
    this.send("raid",{n});this.cycle=n;
    const h=this.h;
    // Débarquements en petits groupes. Les sièges sont réservés dans le plafond de horde.
    this.perches=now+120;this.openers=2+Math.min(2,Math.floor(n/3));
    this.nextVan=now+700;this.remaining=Math.min(6,2+Math.floor(n/2));this.roofs=now+900;
    if(this.sites[1]>0){
      const tier=this.tiers[1],r=A.stationStats[1][tier];
      const goods=["kit","vest",pick(["ar","shotgun","dragon","ducks"])];
      if(tier)goods.push("meatDeluxe");
      if(tier===2)goods.push("meatBomb");
      goods.forEach((k,i)=>this.room.drop(k,-8+i*1.1,.2,6.6,null,r.rarity,65535,1));
      this.wreck(1,r.wear);
    }
  }
  reset(){
    if(this.used)this.cells=0;this.used=false;
    this.sites.fill(0,3);this.changed();this.jobs=[];this.mark=null;
  }
  wreck(i,n){
    if(!this.sites[i])return;
    this.sites[i]=Math.max(0,this.sites[i]-n);this.changed();
    if(!this.sites[i])this.send("wreck",{i});
  }
  step(now){
    const h=this.h;
    if(now>=this.nextPulse){
      this.nextPulse=now+1500;
      const med=A.stationStats[0][this.tiers[0]],grid=A.stationStats[2][this.tiers[2]];
      if(this.sites[0]>0)for(const [,p] of h.alivePlayers())if(Math.abs(p.y)<2 && dist(p,A.sites[0])<med.radius && p.hp<p.mhp){p.hp=Math.min(p.mhp,p.hp+med.power);this.send("pulse",{x:p.x,z:p.z})}
      if(this.sites[2]>0)for(const q of h.zs.values())if(!q.dead && Math.abs(q.y)<2 && dist(q,A.sites[2])<grid.radius)h.damage(null,q.id,grid.power,"pulse",null,false);
    }
    if(h.S.phase!=="wave")return;
    for(let i=this.jobs.length-1;i>=0;i--){
      const j=this.jobs[i];if(now<j.at)continue;
      const [x,z]=A.vanRoute(j.lane,j.side,j.depth,1);
      if(!j.crashed){
        j.crashed=true;j.exits=0;
        this.send("crash",{x,z,van:true,lane:j.lane});
        for(const [sid,p] of h.alivePlayers())if(dist(p,{x,z})<4 && Math.abs(p.y)<3)h.hurt(null,sid,14,"zboom",{x:0,y:6,z:0});
      }
      // Ouverture des portes, puis projections décalées sur la chaussée.
      // Les places restantes comptent toujours dans le plafond et la fin de vague.
      const k=j.passengers.shift(),n=j.exits++,side=n%2?-1:1;
      const angle=Math.atan2(-x,-z)+side*(.28+.2*n),u=Math.sin(angle),v=Math.cos(angle);
      const q=h.spawn(k,now,{at:[x+u*1.6,z+v*1.6],side:"in"});
      if(!q.T.burrow && !q.T.fly){
        q.y=q.s.y=.72;q.ry=q.s.ry=angle;
        this.leap(q,x+u*(4+n*.5),0,z+v*(4+n*.5),now);
        q.jump.ms=580+55*n;q.jump.height=1.15+.3*(n%3);
        h.updateTgt(q);
      }
      if(j.passengers.length)j.at=now+100;else this.jobs.splice(i,1);
    }
    const room=h.maxAlive()-h.aliveCount()-this.reserved();
    // Embuscade scénarisée, réservée à l'ouverture. Les grimpeurs sont prélevés
    // dans la composition de la vague (y compris le choix du joueur en Ultimate).
    if(this.openers && now>=this.perches && room>0){
      const n=h.queue.findIndex(k=>["mime","thief","saboteur","twin","clever","faker","suicide"].includes(k));
      if(n>=0){
        const [x,z,y]=A.poles[(this.cycle+this.openers)%4],angle=Math.atan2(-x,-z);
        const q=h.spawn(h.queue.splice(n,1)[0],now,{at:[x+Math.sin(angle)*.36,z+Math.cos(angle)*.36],side:"in"});
        q.entry={x,z,y,start:now,angle};q.ry=angle;h.setSt(q,this.ST.PERCH);
        this.send("perch",{x,z,y,id:q.id});this.openers--;
      }else this.openers=0;
      this.perches=now+480;return;
    }
    if(now>=this.nextVan && this.remaining && h.queue.length && room>=3){
      const lane=(this.cycle+this.remaining)%4,side=pick([-1,1]),depth=15+Math.random()*12,ms=3550;
      this.remaining--;this.nextVan=now+4500;
      this.jobs.push({lane,side,depth,at:now+ms,passengers:h.queue.splice(0,Math.min(room,5))});
      this.send("van",{lane,side,depth,ms});
    }else if(now>=this.roofs && h.queue.length && room>0){
      this.roofs=now+3300;
      const b=pick(A.blocks.filter(b=>b.r===7 && Math.abs(b.x)<30 && Math.abs(b.z)<30));
      const q=h.spawn(h.queue.shift(),now,{at:[b.x,b.z],side:"in"});
      q.y=b.h;q.s.y=b.h;q.roof=b;h.updateTgt(q);
      this.send("roof",{x:q.x,y:q.y,z:q.z});
    }
  }
  reserved(){return this.jobs.reduce((n,j)=>n+j.passengers.length,0)}
  // Les Y sont les pieds. Le signe seul ne suffit pas aux paliers supérieurs
  // et un rayon 3D seul traverserait le plafond des catacombes.
  sameFloor(a,b,limit=1.8){
    const ay=a.y||0, by=b.y||0;
    if(Math.abs(ay-by)>limit)return false;
    if((ay<-.16)!==(by<-.16))return false;
    if(ay<-.16){
      const from=A.passage(a.x,a.z), to=A.passage(b.x,b.z);
      if(from===to)return true;
      if(from && to)return false;
      // Le segment doit réellement passer par l'ouverture de la galerie.
      const j=from||to, u=j.along(a.x,a.z), v=j.along(b.x,b.z);
      const t=(A.vault.hub-u)/(v-u);
      return Math.abs(j.cross(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)-A.vault.side)<A.vault.half;
    }
    if(ay>3 || by>3)return roof(a.x,a.z)===roof(b.x,b.z);
    return true;
  }
  floorCost(q,p){
    if(this.sameFloor(q,p))return 0;
    return (p.y<-.16)!==(q.y<-.16) ? 32 : Math.abs(p.y-q.y)+8;
  }
  // Recaler un personnage lâché par un porteur, projeté ou décroché.
  settle(q,source){
    const y=source.y||0;
    q.tunnel=y<-.16 ? A.passage(source.x,source.z)||source.tunnel||A.mouths[0] : null;
    q.roof=y>3 ? roof(source.x,source.z)||source.roof||null : null;
    q.y=q.roof?.h??0;q.route=q.assault=q.stairGoal=null;q.routeAt=0;
    this.constrain(q);
  }
  // Le chemin mémorisé n'est valable que pour la destination courante.
  street(q,x,z,speed,go,now){
    if(!(q.routeAt>now) || Math.abs(q.routeX-x)+Math.abs(q.routeZ-z)>3){
      q.routeAt=now+330;q.routeX=x;q.routeZ=z;q.route=path(q,x,z);
    }
    if(!q.route)return false;
    if(Math.hypot(q.x-q.route[0],q.z-q.route[1])<.5){
      q.routeAt=0;
      return false;
    }
    return go(...q.route,speed);
  }
  leaveRoof(q,tx,tz,go,now){
    const r=q.roof;
    let dx=tx-r.x,dz=tz-r.z;
    if(Math.max(Math.abs(dx),Math.abs(dz))<.01)dx=1;
    const l=Math.max(Math.abs(dx),Math.abs(dz));
    const x=r.x+dx/l*(r.r-.5),z=r.z+dz/l*(r.r-.5);
    if(Math.hypot(q.x-x,q.z-z)>.65)return go(x,z,5.8);
    this.leap(q,x+dx/l*3,0,z+dz/l*3,now);return true;
  }
  constrain(q){
    q.x=clamp(q.x,80);q.z=clamp(q.z,80);
    if(q.entry||q.jump||q.fly||q.held)return;
    if(q.roof){
      const b=q.roof;
      q.x=b.x+clamp(q.x-b.x,b.r-.36);q.z=b.z+clamp(q.z-b.z,b.r-.36);q.y=b.h;
      return;
    }
    if(q.tunnel){
      const V=A.vault,j=q.tunnel,edge=V.hub-.55;
      let a=Math.min(V.end+.4,j.along(q.x,q.z)),b=j.cross(q.x,q.z);
      if(a>=edge){
        b=Math.min(V.side+V.half-.45,Math.max(V.side-V.half+.45,b));
        [q.x,q.z]=j.at(a,b);
      }else{q.x=clamp(q.x,edge);q.z=clamp(q.z,edge)}
      q.y=V.floor*(1-Math.min(1,Math.max(0,(a-V.start+.32)/(V.end-V.start))));
      return;
    }
    if(q.T.fly)return;
    for(const b of solids){
      const dx=q.x-b.x,dz=q.z-b.z;
      const dX=Math.abs(dx)-b.rx,dZ=Math.abs(dz)-b.rz;
      if(dX>=.46||dZ>=.46)continue;
      if(dX>dZ)q.x=b.x+(Math.sign(dx)||1)*(b.rx+.46);
      else q.z=b.z+(Math.sign(dz)||1)*(b.rz+.46);
    }
  }
  leap(q,x,y,z,now,b=null){
    q.jump={x:q.x,y:q.y,z:q.z,u:x,v:y,w:z,at:now,ms:850+Math.min(650,Math.hypot(x-q.x,z-q.z)*40),b};
    this.h.setSt(q,this.ST.KNOCK);
  }
  before(q,dt,now){
    const h=this.h,st=this.ST;
    if(q.entry){
      const e=q.entry,t=(now-e.start)/1000;
      if(t<3.04){
        let closest=null,best=28;
        for(const [sid,p] of h.alivePlayers()){
          const d=dist(q,p);if(Math.abs(p.y)<1.5 && d<best){best=d;closest=p}
        }
        if(closest){e.tx=closest.x;e.tz=closest.z}
        const yaw=Math.atan2((e.tx||0)-e.x,(e.tz||0)-e.z);
        q.ry+=Math.atan2(Math.sin(yaw-q.ry),Math.cos(yaw-q.ry))*Math.min(1,dt*7);
        const climb=Math.min(1,t/1.52),squat=Math.min(1,Math.max(0,(t-2.56)/.48));
        q.y=e.y*(climb-Math.sin(climb*6*Math.PI)*.023)-squat*.43;
        q.x=e.x+Math.sin(q.ry)*.29;q.z=e.z+Math.cos(q.ry)*.29;
        if(!e.cried && t>1.7){this.send("roof",{x:q.x,y:q.y,z:q.z});e.cried=true}
        return true;
      }
      const tx=e.tx||0,tz=e.tz||0,k=Math.min(1,12/Math.max(.1,Math.hypot(tx-e.x,tz-e.z)));
      let x=e.x+(tx-e.x)*k,z=e.z+(tz-e.z)*k;
      if(!clear(e.x,e.z,x,z) || this.room.M.inHole(x,z)){x=e.x*.62;z=e.z*.62}
      q.entry=null;this.leap(q,x,0,z,now);q.jump.ambush=true;
      // Une détente courte puis une vraie chute vers la cible, sans flotter au-dessus du mât.
      q.jump.height=q.y*.25+1.15;
      q.jump.ms=Math.min(1010,720+24*Math.hypot(x-q.x,z-q.z));
      h.setSt(q,st.POUNCE);
    }
    if(q.landUntil>now)return true;
    if(q.jump){
      const j=q.jump,t=Math.min(1,(now-j.at)/j.ms);
      q.x=j.x+(j.u-j.x)*t;q.z=j.z+(j.w-j.z)*t;
      q.y=j.y+(j.v-j.y)*t+4*t*(1-t)*(j.height??(3+Math.abs(j.v-j.y)*.34));
      if(t===1){
        q.roof=j.b;q.jump=null;h.setSt(q,j.ambush?st.LAND:st.RUN);
        if(j.ambush){
          q.landUntil=now+330;
          for(const [sid,p] of h.alivePlayers())if(dist(q,p)<1.65&&this.sameFloor(q,p,1.4))
            h.hurt(q,sid,8,"zcharge",{x:Math.sin(q.ry)*3,y:2.5,z:Math.cos(q.ry)*3});
        }
        q.routeAt=0;this.send("land",{x:q.x,y:q.y,z:q.z,ambush:!!j.ambush})}
      return true;
    }
    if(q.sleepUntil>now){h.setSt(q,st.KNOCK);return true}
    if(q.escape){
      if(now>=q.fleeUntil){h.kill(q,null,"escape","tr",null);q.escape=null;return true}
      const go=(x,z,v)=>{h.move(q,x,z,v,dt);h.setSt(q,st.RUN);this.constrain(q);return true};
      const [x,z]=q.escape;
      if(q.roof)return this.leaveRoof(q,x,z,go,now);
      if(q.tunnel && this.gallery(q,x,0,z,go,now))return true;
      return this.street(q,x,z,7,go,now)||go(x,z,7);
    }
    if(q.attach){
      const p=this.room.state.players.get(q.attach);
      if(!p||p.dead||p.spec||now>q.release||p.anim==="slide"){
        q.attach=null;q.stunUntil=now+1200;
        this.settle(q,p||{x:q.x,y:q.y-.92,z:q.z});
        return false;
      }
      q.x=p.x-Math.sin(p.ry)*.52;q.z=p.z-Math.cos(p.ry)*.52;q.y=p.y+.92;
      if(now>=q.nibble){q.nibble=now+800;h.hurt(q,q.attach,5,"bite",null)}
      return true;
    }
    return false;
  }
  flee(q,now){q.escape=[Math.sign(q.x||1)*79,Math.sign(q.z||1)*79];q.fleeUntil=now+3200}
  // Couche distincte pour le sous-sol. Un changement de couche passe toujours
  // par le palier d'un escalier, y compris si la cible change à mi-chemin.
  gallery(q,x,y,z,go,now){
    const V=A.vault,speed=q.escape?7:Math.max(3.15,q.spd);
    const toward=(j,a)=>go(...j.at(a),speed);
    const underground=y<-.16,target=underground?A.passage(x,z):null;
    if(!q.tunnel){
      if(!underground)return false;
      let j=q.stairGoal;
      if(!j){
        let best=Infinity;
        for(const m of A.mouths){
          const [a,b]=m.at(V.end+.55);
          const distance=Math.hypot(q.x-a,q.z-b)+(target && target!==m?15:0);
          if(distance<best){best=distance;j=m}
        }
        q.stairGoal=j;
      }
      const [a,b]=j.at(V.end+.55);
      if(Math.hypot(q.x-a,q.z-b)>.65){
        if(this.street(q,a,b,speed,go,now))return true;
        return go(a,b,speed);
      }
      q.tunnel=j;q.route=q.assault=q.stairGoal=null;q.routeAt=0;
    }
    const j=q.tunnel,a=j.along(q.x,q.z);
    // La salle centrale est commune. Pour changer d'escalier, il faut
    // franchir les deux encadrements et non couper dans les angles.
    if(!underground){
      if(a>=V.end-.04){q.tunnel=null;q.y=0;q.routeAt=0;this.constrain(q);return true}
      if(a<V.hub-.8 && Math.abs(j.cross(q.x,q.z)-V.side)>V.half-1)return toward(j,V.hub-1);
      return toward(j,V.end+.27);
    }
    if(a>=V.hub-.54 && target!==j)return toward(j,V.hub-1.5);
    if(target && target!==j){
      const [u,v]=target.at(V.hub-1.5);
      if(Math.hypot(q.x-u,q.z-v)>.68)return go(u,v,speed);
      q.tunnel=target;return true;
    }
    if(target && a<V.hub-.8 && Math.abs(j.cross(q.x,q.z)-V.side)>V.half-1)return toward(j,V.hub-1);
    // Une cible commune dans la salle peut déclencher les capacités de
    // portée normale. Un coude opaque oblige à finir d'abord le trajet.
    if(!this.sameFloor(q,{x,y,z})) {
      if(a>V.hub && !target)return toward(j,V.hub-1.5);
      return go(x,z,speed);
    }
    return false;
  }
  think(q,p,tg,tx,tz,d,dt,now){
    const h=this.h,st=this.ST,k=q.k,sid=tg.sid;
    const go=(x,z,v)=>{h.move(q,x,z,v,dt);h.setSt(q,st.RUN);this.constrain(q);return true};
    const hit=()=>{q.s.as=(q.s.as+1)%256;h.setSt(q,st.ATTACK)};
    const ty=p?.y??tg.L?.y??0, b=ty>3 ? roof(tx,tz) : null;
    if(q.roof && q.roof!==b)return this.leaveRoof(q,tx,tz,go,now);
    if(!q.roof && (q.tunnel || ty<-.16)){
      if(this.gallery(q,tx,ty,tz,go,now))return true;
    }else q.stairGoal=null;
    if(b && !q.roof){
      const dx=q.x-b.x,dz=q.z-b.z,l=Math.max(Math.abs(dx),Math.abs(dz),.001);
      if(l<b.r+4){this.leap(q,b.x+dx/l*(b.r-2),b.h,b.z+dz/l*(b.r-2),now,b);return true}
      tx=b.x+dx/l*(b.r+1);tz=b.z+dz/l*(b.r+1);
    }
    if(p && !q.roof && !q.tunnel && !b && !q.T.fly){
      // Les barricades canalisent les groupes qui convergent vers le centre.
      if(!q.assault && Math.hypot(q.x,q.z)>16 && Math.hypot(tx,tz)<15){
        let bd=21;
        for(let i=0;i<3;i++)if(h.barAlive(i)){
          const [x,z]=D.gatePos(i,h.R),l=Math.hypot(q.x-x,q.z-z);
          if(l<bd){bd=l;q.assault={x,z,i}}
        }
      }
      if(q.assault){
        const a=q.assault;
        if(!h.barAlive(a.i)||Math.hypot(tx,tz)>22)q.assault=null;
        else if(dist(a,q)>1.3)return this.street(q,a.x,a.z,q.spd,go,now)||go(a.x,a.z,q.spd);
        else{h.setSt(q,st.BREAK);if(q.T.boom)h.lightFuse(q,now);else h.hitBar(a.i,dt*(k==="crusher"?650:q.T.barDps),q);return true}
      }
      if(k==="saboteur"||k==="crusher"||k==="suicide"||d>7){
        for(let i=0;i<3;i++)if(this.sites[i]>0){
          const a=A.sites[i],l=dist(a,q);
          if(l>(k==="saboteur"?23:5))continue;
          if(l>1.6)return this.street(q,a.x,a.z,q.spd,go,now)||go(a.x,a.z,q.spd);
          h.setSt(q,st.BREAK);if(now>=(q.sabotage||0)){this.wreck(i,k==="crusher"?300:k==="saboteur"?90:34);q.sabotage=now+1050}
          return true;
        }
      }
    }
    if(!q.tunnel && !q.roof && (!q.T.fly||b)){
      if(this.street(q,tx,tz,q.spd*(q.hasteUntil>now?1.35:1),go,now))return true;
      if(b)return go(tx,tz,q.spd);
    }
    if(!this.sameFloor(q,p||tg.L))return false;
    if(k==="clever" && tg.L && d<1.6){
      const L=tg.L,dx=-Math.sign(q.x||1),dz=-Math.sign(q.z||1);
      let u=clamp(L.x+dx*23,76),v=clamp(L.z+dz*23,76),y=.08;
      if(q.tunnel){
        const j=A.passage(q.x,q.z);
        [u,v]=j ? j.at(A.vault.hub-2) : [dx*8,dz*8];
        y=A.vault.floor+.08;
      }else{
        // Ne pas planter un steak dans un mur ni le laisser suspendu au
        // niveau d'un toit après un lancer vers la rue.
        if(roof(u,v))u=Math.round(u/36)*36;
        if(this.room.M.inHole(u,v)){u=Math.round(u/36)*36;v=Math.round(v/36)*36}
      }
      this.send("toss",{x:L.x,y:L.y,z:L.z,u,v,ty:y});
      L.x=L.s.x=u;L.y=L.s.y=y;L.z=L.s.z=v;
      if(L.pk){const item=this.room.state.pickups.get(L.pk);if(item){item.x=u;item.y=y;item.z=v}}
      for(const other of h.zs.values())if(other.tg?.L===L){other.retarget=0;other.tg=null}
      this.flee(q,now);return true;
    }
    if(!p)return false;
    if(k==="thief"&&d<1.55 && p.scrap>0){
      q.loot=Math.min(100,p.scrap);p.scrap-=q.loot;
      this.room.clientOf(sid)?.send("notice",{text:"Voleur ! −"+q.loot+" 🔩 · rattrape-le",color:"#ff833a"});
      this.flee(q,now);return true;
    }
    if(k==="parasite"&&d<1.35 && now>=(q.release||0)+1800){
      q.attach=sid;q.release=now+5000;q.nibble=now;
      this.room.clientOf(sid)?.send("notice",{text:"Parasite ! Glisse pour le décrocher",color:"#d8fc5f"});return true;
    }
    if(k==="mime"&&d>3&&d<12 && (p.anim==="sprint"||p.anim==="slide"||p.anim==="jump")){
      q.hasteUntil=now+650;
      if(p.anim==="jump" && !q.roof && !q.tunnel && now>(q.mimic||0)){q.mimic=now+2100;this.leap(q,q.x+(tx-q.x)*.45,0,q.z+(tz-q.z)*.45,now);return true}
      if(p.anim==="slide")q.crawl=true;
    }else if(k==="mime")q.crawl=false;
    if(now<(q.skillAt||0))return false;
    q.skillAt=now+350;
    if(k==="butcher" && d>4 && d<15){
      hit();q.skillAt=now+6400;
      this.send("hook",{id:q.id,sid,x:q.x,y:q.y,z:q.z,u:p.x,v:p.z,end:p.y+1});
      h.hurt(q,sid,7,"hook",{x:(q.x-tx)*14/d,y:2,z:(q.z-tz)*14/d});
    }
    if(k==="drummer"||k==="director"){
      q.skillAt=now+(k==="director"?7500:3500);
      this.send("order",{id:q.id,k,x:q.x,y:q.y,z:q.z,sid});
      h.setSt(q,st.ROAR);q.roarUntil=now+610;
      for(const o of h.zs.values())if(!o.dead && this.sameFloor(q,o) && (k==="director"||dist(q,o)<15)){
        o.hasteUntil=now+2700;
        if(k==="director"){o.tg={kind:"p",sid};o.retarget=now+2900}
      }
      return true;
    }
    if(k==="gourmet" && (q.meals||0)<3)for(const o of h.zs.values()){
      if(o===q||o.dead||o.T.heavy||o.k==="gourmet"||o.k==="suicide"||dist(q,o)>1.6||!this.sameFloor(q,o))continue;
      h.kill(o,null,"meal","tr",null);q.meals=(q.meals||0)+1;
      q.hp+=70;q.mhp+=70;q.s.mhp=q.mhp;q.s.hp=q.hp;q.spd*=1.18;q.T={...q.T,dmg:q.T.dmg+6};
      this.send("grow",{id:q.id,n:q.meals});q.skillAt=now+3500;break;
    }
    if(k==="twin"){
      if(!q.brother||q.brother.dead||!this.sameFloor(q,q.brother))q.brother=[...h.zs.values()].find(o=>o!==q&&!o.dead&&o.k==="twin"&&dist(q,o)<10&&this.sameFloor(q,o));
      const other=q.brother;
      if(other&&q.id<other.id&&dist(q,other)<12){
        const x=other.x-q.x,z=other.z-q.z,t=Math.max(0,Math.min(1,((tx-q.x)*x+(tz-q.z)*z)/(x*x+z*z||1)));
        if(Math.hypot(q.x+t*x-tx,q.z+t*z-tz)<.72)h.hurt(q,sid,9,"chain",{x:0,y:2,z:0});
        this.send("chain",{id:q.id,other:other.id});q.skillAt=now+850;
      }
    }
    if(k==="colossus"&&d<34){
      q.skillAt=now+2350;
      for(const delay of [0,420])this.room.clock.setTimeout(()=>{if(!q.dead&&!h.ended&&!p.dead)h.shootArrow(q,sid,Date.now())},delay);
    }
    if(k==="crusher"&&d>4&&d<26){
      const x=tx,z=tz,y=q.y;q.skillAt=now+4700;
      this.send("car",{x:q.x,y,z:q.z,u:x,v:z});hit();
      this.room.clock.setTimeout(()=>{
        if(h.ended||q.dead)return;
        this.send("crash",{x,y,z});
        for(const [s,o] of h.alivePlayers())if(Math.hypot(o.x-x,o.z-z)<4.6&&this.sameFloor({x,y,z},o,2.1))h.hurt(q,s,33,"car",{x:0,y:7,z:0});
      },1400);
    }
    return false;
  }
}
module.exports={District,clear,path};
