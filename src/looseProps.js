const C=require("./combat");
class LooseProps {
  constructor(R) {
    this.R=R; this.list=R.M.data.loose||[]; this.tipped=new Map(); this.cool=new Map();
    this.next=0;
  }
  sync(client) {
    if(this.tipped.size)client.send("loose",{past:Array.from(this.tipped.values(),x=>x.msg)});
  }
  reset() {
    if(this.tipped.size)this.R.broadcast("loose",{reset:true});
    this.cool.clear();this.tipped.clear();
  }
  hit(o,d,max) {
    let nearest=max+.045, id=-1;
    for(const b of this.list.alongRay(o,d,max+.045)){
      const i=b.index;
      const dx=b.x-o[0],dz=b.z-o[2];
      if(Math.abs(dx*d[2]-dz*d[0])>b.w+b.d || this.tipped.has(i))continue;
      const h=C.rayBox(o,d,b);
      if(h && h.t>=0 && h.t<nearest){nearest=h.t;id=i;}
    }
    if(id>=0)this.fall(id,d[0],d[2]);
  }
  melee(p,range) {
    let chosen=-1, best=range+.26;
    const o=[p.x,p.y+1.23,p.z], fx=Math.sin(p.ry),fz=Math.cos(p.ry);
    for(const b of this.list.near(p.x-range-.7,p.z-range-.7,p.x+range+.7,p.z+range+.7)) {
      const i=b.index, dx=b.x-p.x,dz=b.z-p.z,d=Math.hypot(dx,dz);
      if (d>best+(b.kind==="vend"?.36:0) || dx*fx+dz*fz<.75*d || Math.abs(b.y-o[1])>.88 || this.tipped.has(i)) continue;
      const dest=b.kind==="vend" ? [b.x+.45*Math.sin(b.angle),b.y,b.z+.45*Math.cos(b.angle)] : [b.x,b.y,b.z];
      if(!C.blocked(o,dest,this.R.boxes,this.R.alive)){best=d;chosen=i;}
    }
    if(chosen>=0)this.fall(chosen,fx,fz);
  }
  blast(x,y,z,r) {
    for(const b of this.list.near(x-r,z-r,x+r,z+r)) {
      const i=b.index;
      if (b.kind==="vend" || this.tipped.has(i) || (b.x-x)**2+(b.y-y)**2+(b.z-z)**2>r*r)continue;
      if(!C.blocked([x,y,z],[b.x,b.y,b.z],this.R.boxes,this.R.alive)) this.fall(i,b.x-x,b.z-z);
    }
  }
  fall(id,dx,dz) {
    const b=this.list[id], R=this.R, now=Date.now();
    if(b.kind==="vend") {
      if(R.noPickups || R.horde || this.cool.get(id)>now)return;
      const gift=Math.random()<.28;
      this.cool.set(id,now+(gift?35000:1100));
      R.broadcast("loose",{vend:id,gift});
      if(!gift)return;
      const x=b.x+.86*Math.sin(b.angle),z=b.z+.86*Math.cos(b.angle),y=R.groundBelow(x,b.y-.44,z);
      if(!Number.isFinite(y))return;
      const pool=["soda","coffee","shield_small","soda","s1_bubbletea"];
      R.drop(pool[Math.floor(Math.random()*pool.length)],x,y+.035,z,null,0,0,1);
      return;
    }
    const dist=Math.hypot(dx,dz)||1, wall=b.kind==="frame", offset=wall?.56:b.kind==="pc"?.66:.77;
    const x=b.x+offset*(wall?Math.sin(b.angle):dx/dist), z=b.z+offset*(wall?Math.cos(b.angle):dz/dist);
    const y=R.groundBelow(x,b.y-.31,z);
    const msg={id,x,z,y:Number.isFinite(y)?Math.min(y,b.y-.04):b.y-2};
    this.tipped.set(id,{msg,after:now+35000}); R.broadcast("loose",msg);
  }
  visible(p,b) {
    const x=b.x-p.x,z=b.z-p.z,d2=x*x+z*z;
    if (d2<225) return true;
    if(x*Math.sin(p.ry)+z*Math.cos(p.ry)<=-.24*Math.sqrt(d2))return false;
    return !C.blocked([p.x,p.y+1.52,p.z],[b.x,b.y,b.z],this.R.boxes,this.R.alive,true);
  }
  step(now) {
    if(!this.tipped.size || now<this.next)return;
    this.next=now+1500;
    for(const [id,item] of this.tipped) {
      if(item.after>now)continue;
      const b=this.list[id]; let seen=false;
      for(const p of this.R.state.players.values()) {
        if(p.loading)continue;
        // Le sol et l’emplacement initial doivent tous les deux être hors vue.
        if(this.visible(p,b) || this.visible(p,item.msg)) { seen=true;break; }
      }
      if(seen) continue;
      this.tipped.delete(id);this.R.broadcast("loose",{restore:id});
    }
  }
}
module.exports=LooseProps;
