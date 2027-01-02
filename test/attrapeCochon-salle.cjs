// Robots qui jouent à Attrape-cochon sans réseau ni horloge réelle (voir attrapeCochon.test.cjs).
const W=require("path").join(__dirname,"..");const L0=console.log;console.log=()=>{};
const maps=require(W+"/src/maps"),AC=require(W+"/shared/attrapeCochon"),PH=require(W+"/shared/cochonPhysique"),C=require(W+"/src/combat"),{AttrapeCochon}=require(W+"/src/cochon/partie"),{EventEmitter}=require("events");
const prog=require(W+"/src/progression");prog.record=()=>[];console.log=L0;
const RG=AC.REGLES;
function partie(carte,n,manches,opt={}){
 const M=maps.get("cochon-"+carte),vrai=Date.now;let T=1e12;Date.now=()=>T;const H={},msgs=[];const state={players:new Map(),phase:"live",round:0};
 const R={M,boxes:M.boxes,alive:()=>true,gravK:M.data.theme.gravity??1,state,rtt:new Map(),history:new Map(),bursts:new Map(),stuns:new Map(),accs:new Map(),onMessage:(k,f)=>H[k]=f,broadcast:(k,m)=>{if(k==="c:ev"||k==="c:manche"||k==="ffa")msgs.push([T,k,m]);if(k==="c:ev")ev(m)},clientOf:s=>({sessionId:s,send:(k,m)=>{}}),clients:[],flushMovement(){},refreshWeapon(){},clearSlot(){},sweetForget(){},notifyNews(){},
  ready(s,k,cd){const id=s+k;if((this._r??=new Map()).get(id)>T)return false;this._r.set(id,T+cd);return true},stun(){},rewindFor:()=>150,
  posAt(s,ago){const h=this.history.get(s);if(!h?.length)return state.players.get(s);for(let i=h.length-1;i>=0;i--)if(h[i].t<=T-ago)return h[i];return h[0]},
  canReach(p,t){for(const h of[1.1,1.5])if(!C.blocked([p.x,p.y+h,p.z],[t.x,t.y+h,t.z],M.boxes,()=>true))return true;return false},
  groundBelow(x,y,z){let g=0;for(const b of M.boxes.near(x,z,x,z))if(x>b.min[0]&&x<b.max[0]&&z>b.min[2]&&z<b.max[2]&&b.max[1]<=y+.3&&b.max[1]>g)g=b.max[1];return g},
  chooseSpawn(){return M.spawns[Math.floor(Math.random()*M.spawns.length)]}};
 const G=new AttrapeCochon(R);const B=[];
 for(let i=0;i<n;i++){const sid="s"+i,p={id:"a"+i,name:"J"+i,x:0,y:0,z:0,ry:0,anim:"idle"};state.players.set(sid,p);R.accs.set(sid,{id:p.id,name:p.name});const s=M.spawns[i*2%M.spawns.length];Object.assign(p,{x:s[0],y:s[1],z:s[2]});G.arrive(sid,{id:p.id,name:p.name},p);B.push({sid,p,c:{x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0,sol:true},skill:opt.skill??.75,end:0,fige:0,cd:0,pret:[],libre:0,boost:0})}
 const nx=b=>B.find(q=>q.sid===b);
 function ev(m){const b=m.s&&nx(m.s);if(m.k==="rate"||m.k==="sonne"){if(b)b.fige=Math.max(b.fige,T+m.ms)}if(m.k==="geste"&&m.g==="plonge"&&G.E.tenu&&Math.random()<.3){const q=nx(G.E.tenu);if(q.c.sol&&Math.hypot(q.c.x-b.c.x,q.c.z-b.c.z)<4)q.c.vy=7.4,q.c.sol=false}if(m.k==="ruade"&&b){b.pare=Math.random()<b.skill*.85?T+m.in-60:0}if(m.k==="pousse"&&b){b.c.vx+=m.x;b.c.vz+=m.z}if(m.k==="boost"&&b)b.boost=T+RG.BOOST.ms;if(m.k==="perd"&&m.g==="tacle"&&b)b.fige=T+650}
 const D=M.data.cochon,monde=G.cerveau.monde,st={gardes:[],dur:[],libre:[],captures:0,poof:0,cause:{},perd:{},nul:0,caps:0,wins:new Array(n).fill(0),maxDehors:0,cout:0,tours:0};let prisA=0,libA=0,fini=0,deb=0;
 const debutT=T;while(fini<manches&&T-debutT<manches*400000){T+=33;
  if(state.phase==="end"){break}
  for(const b of B){const p=b.p,c=b.c;if(Math.hypot(p.x-c.x,p.z-c.z)>1.5||state.phase!=="live"&&state.phase!=="fete"){Object.assign(c,{x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0});}
   if(state.phase==="live"){
    const E=G.E,porte=E.tenu===b.sid;let but=null,fuit=null;const q=E.tenu&&!porte?state.players.get(E.tenu):null;const cible=q?R.posAt(E.tenu,150):G.cerveau.passe(150);
    let v=b.end>0?9.4:5.9;if(T<b.fige){v=0}
    if(porte){v*=AC.allurePorteur({id:E.id,boost:T<b.boost,tire:!!E.tire,tard:G.tard,n});let m=null,md=1e9;for(const o of B)if(o!==b){const d=Math.hypot(o.p.x-p.x,o.p.z-p.z);if(d<md){md=d;m=o.p}}
      // vise le point du graphe le plus loin des autres
      if(!b.fu||T>b.fuT){let bs=-1e9;for(const g of D.graphe.points){if(Math.abs(g[1]-p.y)>1.2)continue;let s=0,dm=99;for(const o of B)if(o!==b)dm=Math.min(dm,Math.hypot(o.p.x-g[0],o.p.z-g[2]));s=dm-.3*Math.hypot(g[0]-p.x,g[2]-p.z)+Math.random();if(s>bs){bs=s;b.fu=g}}b.fuT=T+700}but=b.fu;
      if(b.pare&&T>=b.pare){b.pare=0;H["c:g"]({sessionId:b.sid},{g:"serre"})}if(E.tire&&T>(b.ser||0)){b.ser=T+230;H["c:g"]({sessionId:b.sid},{g:"serre"})}
    }else{if(!b.err||T>b.errT){b.err=[(Math.random()-.5)*2.5*(1.3-b.skill),(Math.random()-.5)*2.5*(1.3-b.skill)];b.errT=T+400}const vv=q?nx(E.tenu).c:G.cerveau.c,d=Math.hypot(cible.x-p.x,cible.z-p.z),k=Math.min(.8,d/10);but=[cible.x+vv.vx*k+b.err[0]*Math.min(1,d/3),cible.y,cible.z+vv.vz*k+b.err[1]*Math.min(1,d/3)];
      const ry=Math.atan2(cible.x-p.x,cible.z-p.z);p.ry=ry;
      if(T>=b.fige&&T>b.cd&&Math.abs(cible.y-p.y)<1){if(!E.tenu&&d<1.5){b.cd=T+520+Math.random()*200;H["c:g"]({sessionId:b.sid},{g:"prend",ry})}else if(d<3.1&&d>1.2&&Math.random()<.08*b.skill){b.cd=T+900;c.vx=Math.sin(ry)*10.6;c.vz=Math.cos(ry)*10.6;c.vy=3.2;c.sol=false;b.elan=T+340;H["c:g"]({sessionId:b.sid},{g:"plonge",ry})}else if(E.tenu&&d<1.6&&Math.random()<.15){b.cd=T+700;if(Math.random()<.5){c.vx=Math.sin(ry)*8.9;c.vz=Math.cos(ry)*8.9;b.elan=T+180;H["c:g"]({sessionId:b.sid},{g:"epaule",ry})}else H["c:g"]({sessionId:b.sid},{g:"tire",on:1})}}
      if(E.tire===b.sid)v*=RG.GESTES.tire.k}
    if(T>(b.elan||0)){const dx=but[0]-c.x,dz=but[2]-c.z,l=Math.hypot(dx,dz)||1;v=Math.min(v,l*8);const k=Math.min(1,.033*(c.sol?8:2));c.vx+=(dx/l*v-c.vx)*k;c.vz+=(dz/l*v-c.vz)*k}
    b.end=v>6?b.end-33:Math.min(6000,b.end+20);if(b.end<-2500)b.end=6000;
    // saute quand il bute et que la cible est plus haute
    if(c.sol&&(c.mur>1||but[1]>c.y+.6&&Math.hypot(but[0]-c.x,but[2]-c.z)<3))if(T>=b.fige){c.vy=7.4;c.sol=false}
    const tr=PH.surTremplin(D.tremplins,c.x,c.y,c.z,c.vy,T,b.pret,G.temps(T));if(tr>=0&&but[1]>c.y+1){const w={x:c.vx,y:c.vy,z:c.vz};PH.elan(D.tremplins[tr],w);c.vx=w.x;c.vy=w.y;c.vz=w.z;c.sol=false}
   }else{c.vx=c.vz=0}
   if(state.phase!=="countdown"){PH.avance(c,.033,monde);p.x=c.x;p.y=c.y;p.z=c.z}p.anim="run";let h=R.history.get(b.sid);if(!h)R.history.set(b.sid,h=[]);h.push({t:T,x:p.x,y:p.y,z:p.z,anim:p.anim});if(h.length>20)h.shift()}
  const t0=process.hrtime.bigint(),ph=state.phase;G.step(T);st.cout+=Number(process.hrtime.bigint()-t0)/1e6;st.tours++;
  if(ph!==state.phase&&state.phase==="live"){deb=T;libA=T}
  if(!G.E.tenu&&state.phase==="live"){const c=G.cerveau.c;if(!Number.isFinite(c.x+c.y+c.z))throw Error("NaN "+G.cerveau.etat)}
  while(msgs.length){const [t,k,m]=msgs.shift();if(k==="c:ev"){if(m.k==="prend"){st.captures++;st.libre.push(t-libA);prisA=t}else if(m.k==="vole"){st.gardes.push(t-prisA);prisA=t;st.perd["vol "+m.g]=(st.perd["vol "+m.g]||0)+1}else if(m.k==="perd"){st.gardes.push(t-prisA);libA=t;st.perd[m.g]=(st.perd[m.g]||0)+1}else if(m.k==="poof")st.poof++}
   if(k==="c:manche"&&m.phase==="fete"){fini++;st.dur.push(t-deb);st.cause[m.cause]=(st.cause[m.cause]||0)+1;if(m.sid)st.wins[+m.sid.slice(1)]++;for(const j of G.J.values())if(j.manches>=G.E.cible-1)j.manches=0;G.E.acte=0}}
 }Date.now=vrai;return st}
const med=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]/1000:0,moy=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length/1000:0,F=v=>v.toFixed(1);
module.exports={partie};
