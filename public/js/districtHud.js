import A from "../../shared/apocalypse.js";
import {settings,keyLabel} from "./settings.js";
import {DistrictMarkers,closestSite} from "./districtMarkers.js";
export {closestSite};

// Les six silhouettes du quartier occupent une seule ligne de la texture
// d'étiquettes (6 × 42 = 252 px). Même dessin sur le panneau et sous WebGPU.
const symbols=[
  ["#65f2bc","Infirmerie","M9 3H15V9H21V15H15V21H9V15H3V9H9Z"],
  ["#80cbff","Transmissions","M12 11V21 M8 21H16 M8 7Q4 11 8 15 M16 7Q20 11 16 15 M5 4Q-2 11 5 18 M19 4Q26 11 19 18 M10 11A2 2 0 1 0 14 11A2 2 0 1 0 10 11"],
  ["#ffca58","Énergie","M14 2L4 14H11L10 22L20 10H13Z"],
  ["#ffbc6c","Ravitaillement","M3 6H21V20H3Z M3 10H21 M10 10V13H14V10 M6 6V3H18V6"],
  ["#ccaeff","Crypte","M4 20V11A8 8 0 0 1 20 11V20 M2 20H22 M12 8V16 M8 12L12 16L16 12"],
  ["#87eaff","Toit","M3 18V21H21V18 M5 10L12 3L19 10 M12 3V16"]
];
// Part aussi dans l'ouvrier qui peint les étiquettes : rien d'extérieur, la table est donnée.
function drawSymbol(ctx,id,x=0,table=symbols){
  const [color,,shape]=table[id];
  ctx.save();ctx.translate(x,0);
  ctx.fillStyle="rgba(11,17,24,.94)";ctx.strokeStyle=color;ctx.lineWidth=1.7;
  ctx.beginPath();ctx.roundRect(4,2,34,32,10);ctx.fill();ctx.stroke();
  ctx.fillStyle=color;
  ctx.beginPath();ctx.moveTo(16,34);ctx.lineTo(26,34);ctx.lineTo(21,40);ctx.fill();
  ctx.translate(9,6);ctx.lineWidth=2;ctx.lineCap=ctx.lineJoin="round";
  const p=new Path2D(shape);
  if(id===0 || id===2)ctx.fill(p);else ctx.stroke(p);
  ctx.restore();
}
function canvas(parent){
  const c=document.createElement("canvas");c.width=c.height=84;
  c.getContext("2d").scale(2,2);parent.append(c);return c;
}
function setSymbol(c,id){
  if(c.icon===id)return;
  c.icon=id;const ctx=c.getContext("2d");ctx.clearRect(0,0,42,42);drawSymbol(ctx,id);
}
function write(el,s){if(el.textContent!==s)el.textContent=s}
export class DistrictHud {
  constructor(view){
    this.view=view;
    this.markers=new DistrictMarkers();
    this.focus=-1;
    const layer=view.g.tagLayer, root=view.ui;
    if(layer.dom){
      this.fallback=Array.from({length:3},()=>{
        const c=canvas(root);c.className="district-pin";c.hidden=true;return c;
      });
    }else{
      this.tag=layer.add();
      this.tag.icons={visible:this.markers.visible,tile:42,table:symbols,code:String(drawSymbol),dessin:drawSymbol};
    }
    root.insertAdjacentHTML("beforeend",`
      <div class="district-info">
        <div class="district-card">
          <div class="district-symbol"></div>
          <div class="district-copy"><small></small><strong></strong><span></span></div>
          <div class="district-use"><kbd></kbd><b></b><span></span></div>
        </div>
        <div class="district-mission"></div>
      </div>
      <div class="district-controls"></div>`);
    const find=q=>root.querySelector(q);
    this.panel=find(".district-card");
    this.icon=canvas(find(".district-symbol"));
    this.type=find(".district-copy small");this.name=find(".district-copy strong");
    this.detail=find(".district-copy span");this.key=find(".district-use kbd");
    this.action=find(".district-use b");this.price=find(".district-use span");
    this.mission=find(".district-mission");this.controls=find(".district-controls");
    this.next=0;this.ready=false;
    root.classList.toggle("still",settings.uiAnim===false);
  }
  project(){
    const {ui,g,h,hp}=this.view;
    if(ui.hidden)return;
    const pins=this.markers.project(g.camera,g.pos,hp,h.S.phase!=="wave",g.aiming,this.focus,innerWidth,innerHeight);
    if(this.tag){this.tag.show(pins.length>0);return}
    for(let i=0;i<this.fallback.length;i++){
      const c=this.fallback[i],p=pins[i];
      if(c.hidden===!!p)c.hidden=!p;
      if(!p)continue;
      setSymbol(c,p.icon);
      c.style.transform="translate3d("+p.x+"px,"+p.y+"px,0) translate(-50%,-50%) scale("+p.size/42+")";
      c.style.opacity=p.opacity;
    }
  }
  update(now){
    const {g,h,hp,ui}=this.view,hide=!!(h.ended||h.benchOpen||g.invOpen||g.dead);
    if(ui.hidden!==hide){
      ui.hidden=hide;
      if(hide){
        this.tag?.show(false);this.focus=-1;ui.classList.remove("near");
        for(const c of this.fallback||[])c.hidden=true;
      }else this.next=0;
    }
    if(hide)return;
    const focus=closestSite(g.pos,hp,true,this.focus);
    const ready=focus>=0 && this.view.near()===focus;
    const prep=h.S.phase!=="wave";
    if(this.focus!==focus){
      ui.classList.toggle("still",settings.uiAnim===false);
      this.focus=focus;this.next=0;ui.classList.toggle("near",focus>=0);
    }
    if(focus>=0){
      const scrap=h.me()?.scrap||0,key=settings.binds.interact;
      if(this.ready!==ready || this.rev!==this.view.revision || this.scrap!==scrap || this.bind!==key || !this.next){
        this.ready=ready;this.rev=this.view.revision;this.scrap=scrap;this.bind=key;
        this.describe(focus);
      }
    }
    // Seuls les comptes à rebours et la distance à l'établi sont périodiques.
    if(now<this.next && this.prep===prep && this.cells===this.view.cells && this.spent===this.view.spent)return;
    this.next=now+125;this.prep=prep;this.cells=this.view.cells;this.spent=this.view.spent;
    const read=k=>this.view.cd[k]>now?Math.ceil((this.view.cd[k]-now)/1000)+"s":k.slice(3);
    write(this.mission,this.spent?"":this.cells===3?(prep?"Surcharge prête pour la prochaine vague":"[6] SURCHARGE · 25 m"):prep?
      "SURCHARGE    "+(this.cells&1?"✓":"◇")+" Crypte    "+(this.cells&2?"✓":"◇")+" Toit":"");
    write(this.controls,"×2 Saut   ["+read("KeyJ")+"] Ruée   ["+read("KeyU")+"] Grappin   ["+read("KeyO")+"] Frappe ↓   •   Établi "+Math.round(Math.hypot(g.pos.x,g.pos.z-13.6))+" m");
  }
  describe(i){
    const {hp,max,tier,cells,spent}=this.view,s=A.sites[i],icon=this.markers.pins[i].icon;
    const [color,type]=symbols[icon];
    setSymbol(this.icon,icon);
    if(this.color!==color){this.panel.style.setProperty("--tint",color);this.color=color}
    let description,category,action,cost=0,price;
    if(i>=3){
      const cell=s.y && !spent && !(cells&(s.y<0?1:2));
      category="Cache  /  "+type;
      description=cell?"Condensateur de surcharge et butin":"Équipement et ferraille";
      action="Fouiller";price="+"+A.cacheReward(s)+" ferraille";
    }else{
      const stats=A.stationStats[i][tier[i]],full=hp[i]>=Math.max(max[i],A.maxHealth(tier[i],this.view.h.perks.architect||0));
      category=type+"  /  Niv. "+(tier[i]+1)+"  ·  "+(hp[i]?hp[i]+" / "+max[i]+" PV":"Hors service");
      description=i===0?"Soigne "+stats.power+" PV dans un rayon de "+stats.radius+" m":
        i===1?"Largage au début de chaque vague":stats.power+" dégâts dans un rayon de "+stats.radius+" m";
      action=full?"En ligne":hp[i]?"Réparer":"Activer";
      cost=full?0:hp[i]?A.repairCost:s.cost;
      price=full?"PV max":cost+" ferraille";
    }
    const showKey=this.ready && (i>=3 || cost>0) && this.scrap>=cost;
    write(this.type,category);write(this.name,s.name);write(this.detail,description);
    write(this.action,cost>this.scrap?"Fonds insuffisants":!this.ready && (i>=3||cost)?"Approche-toi":action);
    write(this.price,price);
    this.panel.classList.toggle("short",this.scrap<cost);
    this.key.hidden=!showKey;
    if(showKey)write(this.key,keyLabel(this.bind));
  }
  dispose(){this.tag?.remove()}
}
