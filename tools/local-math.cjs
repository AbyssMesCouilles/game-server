const src = require('node:fs').readFileSync('public/build/app.js','utf8');
// Secours pour S1.12.0 sans node_modules. N'exécute que les classes mathématiques
// et trois méthodes r170 du bundle local. Les noms peuvent changer après compilation.
function block(str, start) {
  const i = src.indexOf(str,start);
  if(i<0) throw Error(str);
  let j=src.indexOf('{',i), n=1;
  while(n) { const c=src[++j]; if(c==='{') n++; if(c==='}') n--; }
  return src.slice(i,j+1);
}
module.exports = Function(`const M6=2000, K_=2001, ${['D','tt','rt','Sa','bs','x5','Fd'].map(k=>block(k+'=class',298000))};
bs.DEFAULT_ORDER="XYZ";
class BatchedMesh { ${['getBoundingSphereAt','setMatrixAt','getMatrixAt'].map(k=>block(k+'(e,s){',690000)).join('\n')} }
return {Vector3:D,Matrix4:tt,Quaternion:rt,Sphere:Sa,Euler:bs,Plane:x5,Frustum:Fd,BatchedMesh}`)();
