// Objets des attitudes du salon : un seul maillage chacun, fabriqué à la première utilisation puis gardé.
// Les objets tenus sont construits dans le repère de la main : x = de l'index vers l'auriculaire, y = les doigts, z = devant la paume.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { objets as v3Objets } from "./vague3/poses.js";

const paint=(g,c)=>{const n=g.attributes.position.count,a=new Float32Array(n*3),k=new T.Color(c);for(let i=0;i<n;i++)k.toArray(a,i*3);g.setAttribute("color",new T.BufferAttribute(a,3));g.deleteAttribute("uv");return g.index?g.toNonIndexed():g;};
const at=(g,x,y,z,rx=0,ry=0,rz=0)=>g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1)));
const cyl=(a,b,h,n=20)=>new T.CylinderGeometry(a,b,h,n), ball=(r,n=18)=>new T.SphereGeometry(r,n,Math.ceil(n*.7)), torus=(r,q,arc=Math.PI*2,n=28)=>new T.TorusGeometry(r,q,8,n,arc);
/** Boîte aux arêtes adoucies. */
function box(w,h,d,b=.008) { const s=new T.Shape(),x=w/2-b,y=h/2-b;s.moveTo(-x,-y-b);s.lineTo(x,-y-b);s.quadraticCurveTo(x+b,-y-b,x+b,-y);s.lineTo(x+b,y);s.quadraticCurveTo(x+b,y+b,x,y+b);s.lineTo(-x,y+b);s.quadraticCurveTo(-x-b,y+b,-x-b,y);s.lineTo(-x-b,-y);s.quadraticCurveTo(-x-b,-y-b,-x,-y-b);
  const e=Math.min(b*.7,d*.3),g=new T.ExtrudeGeometry(s,{depth:d-e*2,bevelEnabled:true,bevelSize:0,bevelThickness:e,bevelSegments:2,curveSegments:4});return g.translate(0,0,-(d-e*2)/2); }
/** Tube rayé (sucre d'orge) le long d'une courbe. */
function candy(curve,r,len,a,b,turns) { const g=new T.TubeGeometry(curve,Math.ceil(len*70),r,16,false).toNonIndexed(),u=g.attributes.uv,n=u.count,c=new Float32Array(n*3),A=new T.Color(a),B=new T.Color(b);
  for(let i=0;i<n;i+=3){const m=(u.getX(i)+u.getX(i+1)+u.getX(i+2))/3,v=(u.getY(i)+u.getY(i+1)+u.getY(i+2))/3,k=((m*turns+v)%1+1)%1<.42?A:B;for(let j=0;j<3;j++)k.toArray(c,(i+j)*3);}
  g.setAttribute("color",new T.BufferAttribute(c,3));g.deleteAttribute("uv");return g; }
const line=(...p)=>new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v)));
const ROSE=0xf79ac4,FRAISE=0xe8488a,CREME=0xfff3e4,MENTHE=0x7fdcc4,CIEL=0x6cc3e8,OR=0xe9b44c,CHOCO=0x6b4131,NUIT=0x2c2f47;
const PROPS={
  // Au sol : repère du personnage, pieds à zéro.
  pouf:{make:()=>{const o=[];for(const [x,y,z,r,c] of [[0,.24,-.06,.25,0xffe3f0],[.19,.2,.03,.19,0xffd0e6],[-.19,.2,.03,.19,0xffd9ea],[.2,.19,-.19,.18,0xffc4df],[-.2,.19,-.19,.18,0xffcbe3],[0,.18,-.28,.18,0xffbcda],[0,.17,.11,.17,0xffe9f3],[.29,.12,-.07,.12,0xfff4f9],[-.29,.12,-.07,.12,0xfff4f9]]){const g=ball(r,22);g.scale(1,.86,1);o.push([at(g,x,y,z),c]);}const top=cyl(.23,.3,.1,30);o.push([at(top,0,.445,-.07),0xffeaf4]);o.push([at(torus(.235,.05),0,.445,-.07,Math.PI/2),0xffeaf4]);return o;},rough:.95},
  caisse:{make:()=>{const o=[[at(box(.56,.46,.42),0,.235,-.09),CREME]];for(const y of [.05,.425])o.push([at(box(.585,.055,.445),0,y,-.09),FRAISE]);for(const x of [-.26,.26])o.push([at(box(.05,.36,.445),x,.235,-.09),FRAISE]);o.push([at(cyl(.09,.09,.012,28),0,.235,.127,Math.PI/2),MENTHE],[at(torus(.09,.012),0,.235,.13),OR]);return o;}},
  valise:{make:()=>{const o=[[at(box(.64,.44,.34,.03),0,.255,-.07),CIEL]];for(const x of [-.19,.19])o.push([at(box(.05,.452,.352,.03),x,.255,-.07),CHOCO],[at(box(.06,.05,.02),x,.33,.107),OR]);for(const x of [-.29,.29])for(const y of [.065,.445])o.push([at(box(.075,.075,.355,.02),x,y,-.07),OR]);o.push([at(torus(.055,.011,Math.PI),0,.4,.11,.25),CHOCO],[at(cyl(.045,.045,.01,24),.05,.2,.103,Math.PI/2),ROSE],[at(box(.09,.05,.01),-.07,.16,.103,0,0,.25),CREME]);for(const x of [-.25,.25])for(const z of [-.19,.05])o.push([at(cyl(.028,.028,.03,14),x,.028,z,0,0,Math.PI/2),NUIT]);return o;}},
  tabouret:{make:()=>{const o=[[at(cyl(.19,.2,.05,30),0,.705,-.05),ROSE],[at(torus(.19,.025),0,.705,-.05,Math.PI/2),FRAISE],[at(cyl(.028,.028,.66),0,.36,-.05),OR],[at(cyl(.2,.22,.025,30),0,.0125,-.05),OR],[at(torus(.18,.012),0,.3,-.05,Math.PI/2),OR]];for(const a of [0,Math.PI/2])o.push([at(cyl(.008,.008,.36,8),0,.3,-.05,Math.PI/2,0,a),OR]);return o;},metal:.25},
  comptoir:{make:()=>[[at(cyl(.27,.25,.035,40),.47,1.045,.2),CREME],[at(torus(.265,.02,Math.PI*2,40),.47,1.045,.2,Math.PI/2),FRAISE],[at(cyl(.03,.035,1.02),.47,.52,.2),OR],[at(cyl(.17,.2,.03,30),.47,.015,.2),OR],[at(cyl(.04,.03,.11,20),.58,1.115,.12),MENTHE],[at(ball(.036,14),.58,1.17,.12),CREME],[at(cyl(.005,.005,.12,8),.595,1.2,.12,0,0,-.2),FRAISE]],metal:.15},
  poteau:{make:()=>[[candy(line([.37,.02,-.05],[.37,1,-.05],[.37,1.75,-.05],[.33,1.98,-.05],[.2,2.08,-.05],[.07,2,-.05],[.04,1.88,-.05]),.05,2.4,FRAISE,CREME,9)],[at(cyl(.13,.16,.05,30),.37,.025,-.05),OR],[at(torus(.055,.014),.37,.09,-.05,Math.PI/2),OR],[at(ball(.085),.04,1.79,-.05),0xffe9a8],[at(cyl(.03,.075,.05,20),.04,1.875,-.05),OR]]},
  ballon:{make:()=>{const g=new T.IcosahedronGeometry(.15,3),n=g.attributes.position,c=new Float32Array(n.count*3),v=new T.Vector3(),k=new T.Color();for(let i=0;i<n.count;i+=3){v.set(0,0,0);for(let j=0;j<3;j++)v.add(new T.Vector3().fromBufferAttribute(n,i+j));const a=Math.atan2(v.z,v.x)/Math.PI*3+6,y=v.y/(v.length()||1);k.set(Math.abs(y)>.88?OR:[ROSE,CREME,CIEL][Math.floor(a)%3]);for(let j=0;j<3;j++)k.toArray(c,(i+j)*3);}g.setAttribute("color",new T.BufferAttribute(c,3));g.deleteAttribute("uv");return [[at(g,.13,.15,.33,.3)]];},rough:.35},
  canne:{make:()=>[[candy(line([0,.02,.34],[0,.5,.34],[0,.9,.34]),.019,.9,FRAISE,CREME,7)],[at(ball(.036),0,.925,.34),OR],[at(torus(.021,.007),0,.875,.34,Math.PI/2),OR],[at(cyl(.022,.018,.04,16),0,.02,.34),OR]],metal:.1},
  // Dans la main.
  phone:{hand:1,make:()=>[[at(box(.074,.15,.009,.012),0,.035,.012),ROSE],[at(box(.066,.14,.002,.009),0,.035,.0175),NUIT],[at(box(.056,.05,.001,.004),0,.06,.0188),CIEL],[at(box(.056,.03,.001,.004),0,.012,.0188),CREME],[at(cyl(.009,.009,.004,14),-.02,.09,.0065,Math.PI/2),NUIT]],rough:.35},
  tasse:{hand:1,make:()=>[[at(cyl(.038,.03,.095,26),-.012,0,.022,0,0,Math.PI/2),CREME],[at(cyl(.0385,.0355,.03,26),-.012,0,.022,0,0,Math.PI/2),ROSE],[at(cyl(.034,.034,.004,24),-.0585,0,.022,0,0,Math.PI/2),CHOCO],[at(ball(.017,12),-.063,.005,.028),CREME],[at(torus(.026,.007,Math.PI),-.012,0,-.012,0,Math.PI,Math.PI/2),CREME]]},
  livre:{hand:1,make:()=>{const o=[];for(const s of [-1,1])o.push([at(box(.115,.165,.008),s*.056,.02,.018,0,-s*.22),MENTHE],[at(box(.104,.153,.014,.004),s*.052,.02,.028,0,-s*.22),CREME]);for(const s of [-1,1])for(let i=0;i<5;i++)o.push([at(box(.07,.003,.001,.001),s*.054,.065-i*.02,.0365,0,-s*.22),0xb9a99a]);return o;}},
  sucette:{hand:1,make:()=>{const o=[[at(cyl(.0045,.0045,.19,10),-.03,0,.02,0,0,Math.PI/2),CREME],[at(cyl(.043,.043,.018,30),-.155,0,.02),CREME]];o[1][0].translate(.155,0,-.02);o[1][0].applyMatrix4(new T.Matrix4().makeRotationX(Math.PI/2));o[1][0].translate(-.155,0,.02);const p=[];for(let i=0;i<40;i++){const a=i*.42,r=.003+i*.00093;p.push(new T.Vector3(-.155+Math.cos(a)*r,Math.sin(a)*r,0));}for(const z of [.029,.011])o.push([new T.TubeGeometry(new T.CatmullRomCurve3(p),90,.0042,6).translate(0,0,z),FRAISE]);o.push([at(torus(.043,.009),-.155,0,.02),ROSE]);return o;},rough:.25},
  ombrelle:{hand:1,make:()=>{const o=[[at(cyl(.008,.008,.86,10),-.34,0,.02,0,0,Math.PI/2),OR],[at(ball(.016,12),.095,0,.02),FRAISE],[at(cyl(.001,.014,.06,12),-.79,0,.02,0,0,Math.PI/2),OR]];for(let i=0;i<8;i++){const g=new T.SphereGeometry(.47,5,8,i*Math.PI/4,Math.PI/4,0,1.02);g.applyMatrix4(new T.Matrix4().makeRotationZ(Math.PI/2));g.translate(-.3,0,.02);o.push([g,i%2?ROSE:CREME]);}const e=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2,r=.4+.012*Math.abs(Math.cos(a*4));e.push(new T.Vector3(-.3-.243,Math.cos(a)*r,.02+Math.sin(a)*r));}o.push([new T.TubeGeometry(new T.CatmullRomCurve3(e,true),96,.008,6,true),FRAISE]);return o;},side:T.DoubleSide,rough:.8},
  miroir:{hand:1,make:()=>[[at(cyl(.0085,.011,.12,14),-.01,0,.02,0,0,Math.PI/2),OR],[at(torus(.06,.011),-.135,0,.02),OR],[at(cyl(.058,.058,.008,32),0,0,0,Math.PI/2),0xd8f1fb].map((g,i)=>i?g:g.translate(-.135,0,.022)),[at(cyl(.058,.058,.006,32),0,0,0,Math.PI/2),ROSE].map((g,i)=>i?g:g.translate(-.135,0,.014))],rough:.18},
  fleur:{hand:1,make:()=>{const o=[[new T.TubeGeometry(line([.08,0,.02],[-.05,.004,.022],[-.16,0,.03]),14,.004,7),0x4fae7d],[at(ball(.017,14),-.172,0,.034),OR]];for(let i=0;i<7;i++){const a=i/7*Math.PI*2,g=ball(.024,12);g.scale(.45,1.15,.8);o.push([at(g,-.165,Math.cos(a)*.032,.032+Math.sin(a)*.032,a),i%2?ROSE:FRAISE]);}const f=ball(.02,10);f.scale(1.5,.25,.7);o.push([at(f,-.07,.02,.022,0,0,.6),0x62c48f]);return o;}},
  eventail:{hand:1,make:()=>{const o=[];for(let i=0;i<11;i++){const a=(i-5)*.19,g=box(.17,.036,.0025,.006);g.translate(-.125,0,0);o.push([at(g,-.03,0,.02+(i%2)*.003,0,0,a),i%2?ROSE:CREME]);const h=box(.05,.03,.003,.005);h.translate(-.205,0,0);o.push([at(h,-.03,0,.0205+(i%2)*.003,0,0,a),i%2?FRAISE:OR]);}o.push([at(ball(.009,10),-.03,0,.022),OR]);return o;},side:T.DoubleSide},
};
// Vague 3 : objets des poses du lot (vague3/poses.js), faits avec les mêmes aides.
Object.assign(PROPS,v3Objets({T,mergeGeometries,paint,at,cyl,ball,torus,box,candy,line,ROSE,FRAISE,CREME,MENTHE,CIEL,OR,CHOCO,NUIT}));
/** Vrai si cet objet de pose existe (contrôle des lots). */
export const propConnu=kind=>!!PROPS[kind];
const made=new Map(), F=new T.Vector3(), X=new T.Vector3(), Z=new T.Vector3(), W=new T.Vector3();
function mesh(kind) {
  let m=made.get(kind);
  if(!m){const P=PROPS[kind];m={g:mergeGeometries(P.make().map(([g,c])=>c==null?g:paint(g,c))),mat:new T.MeshStandardMaterial({vertexColors:true,roughness:P.rough??.6,metalness:P.metal||0,side:P.side??T.FrontSide})};made.set(kind,m);}
  const o=new T.Mesh(m.g,m.mat);o.name="objet-salon";o.castShadow=o.receiveShadow=true;o.matrixAutoUpdate=false;return o;
}
/** Place les objets d'une attitude sur le personnage. */
function attach(ch,A) {
  const list=[];
  for(const kind of A.props) {
    const o=mesh(kind); list.push(o);
    if(!PROPS[kind].hand){ const seat=/pouf|caisse|valise|tabouret/.test(kind)?.065:0; if(A.flip)o.matrix.makeRotationY(kind==="poteau"||kind==="comptoir"?Math.PI:0);if(A.flip&&(kind==="poteau"||kind==="comptoir"))o.matrix.setPosition(0,0,kind==="poteau"?-.1:.4);if(A.flip&&kind==="ballon")o.matrix.setPosition(-.26,0,0);if(A.dec)o.matrix.setPosition(A.dec[0],0,A.dec[1]);else if(seat)o.matrix.setPosition(0,0,seat);ch.root.add(o);continue; }
    // La main libre tient toujours l'objet du même côté : la droite, ou la gauche en miroir (sauf le miroir de poche).
    const side=(kind==="miroir")!==A.flip?"Left":"Right", b=ch.bones, hand=b[side+"Hand"], mid=b[side+"HandMiddle1"], a=b[side+"HandIndex1"], c=b[side+"HandPinky1"];
    if(!mid||!a||!c)continue;
    F.copy(mid.position);const len=F.length();F.normalize();X.subVectors(c.position,a.position);X.addScaledVector(F,-X.dot(F)).normalize();
    side==="Right"?Z.crossVectors(F,X):Z.crossVectors(X,F);
    const k=1/(hand.getWorldScale(W).x||1); o.matrix.makeBasis(X,F,Z);o.matrix.scale(W.set(k,k,k));o.matrix.setPosition(F.x*len*.92+Z.x*.02*k,F.y*len*.92+Z.y*.02*k,F.z*len*.92+Z.z*.02*k);
    hand.add(o);
  }
  return list;
}
/** Appelé à chaque image du salon : ne fait rien tant que l'attitude ne change pas. */
export function lobbyProps(ch,A) {
  const key=A?.key||"", S=ch.lobbyProp; if(!S&&!key||S&&S.key===key&&S.bones===ch.bones)return;
  if(S)for(const o of S.list)o.removeFromParent();
  ch.lobbyProp=key?{key,bones:ch.bones,list:attach(ch,A)}:null; ch.root.reusePose=false;
}
