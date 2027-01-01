import * as T from "three";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";

// Les coques ont les mêmes sommets et les mêmes coutures UV. Fabriquer le
// patron une fois : une sphère Three non indexée contient 240 sommets pour
// un peu plus d'une cinquantaine de couples position/UV distincts.
const balls=new Map();
export function roundVolume(r,detail=1){
  if(!balls.has(detail)){
    const g=new T.IcosahedronGeometry(1,detail);
    balls.set(detail,mergeVertices(g,1e-6));g.dispose();
  }
  return balls.get(detail).clone().scale(r,r,r);
}

// Les données de position et les UV restent en flottants. Normales et
// couleurs occupent des mots normalisés sur quatre canaux, alignés aussi
// pour les formats WebGPU. Le groupe entier reste sur 32 bits en cas de HDR.
export function compactSurface(g){
  const n=g.getAttribute("normal"),c=g.getAttribute("color");
  if(n&&n.itemSize===3&&!n.normalized){
    const a=n.array,N=new Int16Array(n.count*4);
    for(let i=0,j=0;i<a.length;i+=3,j+=4){
      N[j]=Math.round(a[i]*32767);N[j+1]=Math.round(a[i+1]*32767);N[j+2]=Math.round(a[i+2]*32767);
    }
    g.setAttribute("normal",new T.BufferAttribute(N,4,true));
  }
  if(c&&c.itemSize===3&&!c.normalized){
    const a=c.array,C=new Uint16Array(c.count*4);
    for(let i=0,j=0;i<a.length;i+=3,j+=4){
      if(a[i]<0||a[i+1]<0||a[i+2]<0||a[i]>1||a[i+1]>1||a[i+2]>1)return g;
      C[j]=Math.round(a[i]*65535);C[j+1]=Math.round(a[i+1]*65535);C[j+2]=Math.round(a[i+2]*65535);C[j+3]=65535;
    }
    g.setAttribute("color",new T.BufferAttribute(C,4,true));
  }
  return g;
}

/**
 * Une matière transparente partagée entre des couleurs à trois et à quatre canaux change de programme à chaque objet
 * dessiné : trois recalculait sa clé à chaque image (vitres d'Aéropostale, Aéroport, Cascades, Roseraie : 27 µs par image).
 * Une matière par format : chaque objet garde exactement son programme, donc la même image au point près.
 */
export function matieresParFormat(scene){
  const vues=new Map();
  scene.traverse(o=>{
    const m=o.material,c=o.isMesh&&!Array.isArray(m)&&m.transparent&&m.vertexColors&&o.geometry.attributes.color;
    if(!c)return;
    const v=vues.get(m)||vues.set(m,{quatre:false,trois:[]}).get(m);
    if(c.itemSize===4)v.quatre=true;else v.trois.push(o);
  });
  for(const [m,v] of vues)if(v.quatre&&v.trois.length){
    const copie=m.clone();
    copie.onBeforeCompile=m.onBeforeCompile;copie.customProgramCacheKey=m.customProgramCacheKey;
    // propre à la partie : libérée avec elle, contrairement à la matière partagée
    // parFormat : le moteur WebGPU continue de la refuser (webgpu.js), comme avant
    copie.userData={...m.userData,shared:false,parFormat:true};
    for(const o of v.trois)o.material=copie;
  }
}

// Une seule planche d'enseignes par carte, y compris les différents numéros
// d'allées. Garder le texte lisible même si les matières sont en mode uni.
export function signage(map,canvasTex){
  const rects=new Map(),labels=[],unique=new Map();
  for(const d of map.decor||[])if(d.look==="sign"){
    const key=d.color+"|"+d.text;
    if(!unique.has(key)){unique.set(key,labels.length);labels.push(d)}
    rects.set(d,unique.get(key));
  }
  if(!labels.length)return null;
  const across=Math.min(4,Math.ceil(Math.sqrt(labels.length))),down=Math.ceil(labels.length/across);
  const width=512,height=96;
  const mapTex=canvasTex(width*across,height*down,(g,w,h)=>{
    const day=!!map.theme?.sugar;
    g.fillStyle=day?"#143a56":"#121927";g.fillRect(0,0,w,h);
    g.textAlign="center";g.textBaseline="middle";
    for(let j=0;j<labels.length;j++){
      const label=labels[j],color="#"+(label.color||"efbb45");
      g.save();g.translate(j%across*width,Math.floor(j/across)*height);
      g.fillStyle=color;g.fillRect(3,3,width-6,height-6);
      g.fillStyle=day?"#164963":"#121926";g.fillRect(8,8,width-16,height-19);
      g.fillStyle=color;
      for(const x of [15,482]){
        g.fillRect(x,17,14,55);g.fillStyle="#dfe9ef";g.fillRect(x+3,23,8,8);g.fillRect(x+3,57,8,8);g.fillStyle=color;
      }
      g.font="900 56px Segoe UI, Arial, sans-serif";g.fillStyle="#fff9e9";
      g.fillText(label.text,256,45,width-79);
      g.restore();
    }
  });
  const material=new T.MeshBasicMaterial({map:mapTex});
  material.userData.desc="looks:sign";
  return {material,fit(g,d){
    const uv=g.getAttribute("uv"),j=rects.get(d),x=j%across,y=Math.floor(j/across);
    for(let i=0;i<uv.count;i++)
      uv.setXY(i,(x+.006+uv.getX(i)*.988)/across,1-(y+.034+(1-uv.getY(i))*.932)/down);
  }};
}

// Support filigrané des toits et façades. Tous les détails ci-dessous sont
// calculés au chargement et intégrés aux matériaux existants.
export function highrise(g,w,h,r,warehouse){
  const tip=warehouse?"#e2e4e1":"#c8d6dd",base=warehouse?"#81888b":"#7b91a6";
  const grad=g.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,tip);grad.addColorStop(1,base);
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  const floors=warehouse?2:7,n=warehouse?7:10,row=h/(floors+.45);
  for(let i=0;i<floors;i++){
    g.fillStyle="#35455f40";g.fillRect(0,row*(.29+i),w,2);
    for(let j=0;j<n;j++){
      const x=j*w/n+3,y=(i+.46)*row,l=w/n-7,b=warehouse?.27*row:.52*row;
      g.fillStyle=r()<.33?"#65829b":"#405877";g.fillRect(x,y,l,b);
      g.fillStyle="#97bdd1";g.fillRect(x+1,y+1,l-2,b*.37);
      g.fillStyle=tip;g.fillRect(x+l*.51,y,2,b);g.fillRect(x-1,y+b,l+2,2);
    }
  }
  g.fillStyle="#3845557a";g.fillRect(0,h-6,w,6);g.fillRect(0,0,w,5);
}

export function crateFace(g,w,h,r){
  g.fillStyle="#c4965c";g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=32){
    g.fillStyle=y%64?"#9d6843":"#ae7744";g.fillRect(2,y+1,w-4,30);
    for(let i=0;i<34;i++){g.fillStyle=i%3?"#6b4b3242":"#f8cf8855";g.fillRect(r()*w,y+r()*29,8+43*r(),.8+r())}
  }
  for(const [col,line] of [["#503825",30],["#e8ba78",22],["#b8834e",16]]){
    g.lineWidth=line;g.strokeStyle=col;g.strokeRect(13,13,w-26,h-26);
    g.beginPath();g.moveTo(14,h-14);g.lineTo(w-14,14);g.stroke();
  }
  for(const x of [0,w-38])for(const y of [0,h-38]){
    g.fillStyle="#58666c";g.fillRect(x,y,38,38);
    g.fillStyle="#a3a5a0";g.fillRect(x+5,y+5,27,3);
    g.fillStyle="#283139";g.beginPath();g.arc(x+19,y+18,5,0,7);g.fill();
  }
  g.fillStyle="#f1dfc1";g.fillRect(147,161,68,45);
  for(let i=0;i<14;i++){g.fillStyle="#303432";g.fillRect(154+4*i,169,1+~~(r()*3),17)}
  g.font="bold 10px monospace";g.fillText("P • 0927",155,200);
  g.fillStyle="#4c3326";
  for(let i=0;i<2;i++){
    const x=56+26*i;
    g.fillRect(x-4,66,8,27);g.beginPath();g.moveTo(x-12,70);g.lineTo(x,52);g.lineTo(x+12,70);g.fill();
  }
  g.fillRect(41,98,57,4);
}

export function containerFace(g,w,h,r){
  const grad=g.createLinearGradient(0,0,32,0);
  for(const [x,k] of [[0,183],[.16,232],[.25,249],[.35,189],[.78,192],[.9,136],[1,182]]){
    grad.addColorStop(x,"rgb("+k+","+k+","+k+")");
  }
  g.fillStyle=grad;
  for(let i=0;i<w;i+=32){g.save();g.translate(i,0);g.fillRect(0,0,32,h);g.restore()}
  for(let i=0;i<28;i++){
    const x=r()*w,y=r()*h,size=4+r()*24,gr=g.createRadialGradient(x,y,0,x,y,size);
    gr.addColorStop(0,"#7f392778");gr.addColorStop(1,"#75412d00");
    g.fillStyle=gr;g.fillRect(x-size,y-size,size*2,size*2);
  }
  g.strokeStyle="#33363d";g.lineWidth=13;g.strokeRect(0,0,w,h);
  g.strokeStyle="#c6c8c5";g.lineWidth=3;g.strokeRect(7,7,w-14,h-14);
  for(let x of [12,w-24]){
    g.fillStyle="#676a6e";g.fillRect(x,7,11,h-14);
    for(let y=19;y<h;y+=48){g.fillStyle="#b4b2af";g.fillRect(x+2,y,7,5)}
  }
  for(const x of [54,107]){
    g.fillStyle="#676869";g.fillRect(x,7,5,h-14);
    g.fillStyle="#d0d2cb";g.fillRect(x+1,8,2,h-16);
    for(let y of [27,119,194]){g.fillStyle="#46464a";g.fillRect(x-6,y,18,8)}
  }
  g.fillStyle="#ebeeee";g.fillRect(345,36,123,60);
  g.fillStyle="#303139";g.font="bold 25px monospace";g.fillText("PT • 07",354,62);
  g.font="bold 15px monospace";g.fillText("MAX 30 480",355,83);
  g.fillStyle="#333537";g.fillRect(363,143,83,47);
  for(let x=374;x<=430;x+=22){g.fillStyle="#fff";g.fillRect(x,149,11,35)}
}

export function meadow(g,w,h,r){
  g.fillStyle="#9cc483";g.fillRect(0,0,w,h);
  for(let i=0;i<100;i++){
    const x=r()*w,y=r()*h,radius=5+r()*75,gr=g.createRadialGradient(x,y,0,x,y,radius);
    gr.addColorStop(0,i%3?"#6f8a4528":"#f1f9ca48");gr.addColorStop(1,"#c8d68a00");
    g.fillStyle=gr;g.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  for(let i=0;i<3800;i++){g.fillStyle=i%2?"#334e2433":"#ffffb04f";g.fillRect(r()*w,r()*h,1+r()*2,2+r()*4)}
  for(let i=0;i<55;i++){
    const x=r()*w,y=r()*h;
    g.fillStyle=i%3?"#f7ffdc":"#ffc0c3";
    for(let j=0;j<5;j++){g.beginPath();g.arc(x+Math.cos(j*1.26)*2,y+Math.sin(j*1.26)*2,1.39,0,7);g.fill()}
    g.fillStyle="#ffb541";g.fillRect(x-1,y-1,2,2);
  }
}
