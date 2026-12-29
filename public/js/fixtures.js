import * as T from "three";
import {makeFixtureItem} from "./items.js";
import {lotMat} from "./surface.js";

// Un seul lot instancié par matériau. Les meubles restent en place quand on
// en retire un accessoire, même lors d'une reconnexion.
export function installFixtures(g){
  const props=new Map(), meshes=[], groups=new Map(),models=new Map();
  for(const [i,p] of (g.world.map.fixtures||[]).entries()){
    const id="fixed-"+i,k=p.k;
    if(!models.has(k)){
      const it=makeFixtureItem(k);
      if(k==="breadstick"){it.rotation.y=1.43;it.scale.setScalar(.93)}
      if(k==="extinguisher"){it.rotation.x=-Math.PI/2;it.scale.setScalar(1.23)}
      if(k==="crt")it.scale.setScalar(1.49);
      const bounds=new T.Box3().setFromObject(it),c=bounds.getCenter(new T.Vector3());
      it.position.set(-c.x,-bounds.min.y,-c.z);
      it.updateMatrixWorld(true);
      models.set(k,it);
    }
    const offset=new T.Matrix4().makeTranslation(p.x,p.y+p.mount,p.z);
    const obj={...p,kind:k,n:1,rar:0,parts:[]};props.set(id,obj);
    models.get(k).traverse(m=>{
      if(!m.isMesh || !m.visible)return;
      const key=m.geometry.uuid+m.material.uuid;
      if(!groups.has(key))groups.set(key,{source:m,list:[]});
      groups.get(key).list.push({obj,matrix:offset.clone().multiply(m.matrixWorld)});
    });
  }
  for(const {source,list} of groups.values()){
    const mesh=new T.InstancedMesh(source.geometry,lotMat(source.material),list.length);mesh.castShadow=true;
    list.forEach(({obj,matrix},i)=>{mesh.setMatrixAt(i,matrix);obj.parts.push({mesh,i,list})});
    g.scene.add(mesh);meshes.push(mesh);
  }
  const matrix=new T.Matrix4();
  function remove(id){
    const x=props.get(id);if(!x)return;
    // Remplacer l'instance enlevée par la dernière. Aucun sommet à dessiner
    // pour les objets pris, même dans les rayons remplis du supermarché.
    for(const {mesh,i,list} of x.parts){
      const end=--mesh.count;
      if(i!==end){
        mesh.getMatrixAt(end,matrix);
        mesh.setMatrixAt(i,matrix);
        mesh.instanceMatrix.needsUpdate=true;
        list[i]=list[end];
        list[i].obj.parts.find(part=>part.mesh===mesh && part.i===end).i=i;
      }
      list.pop();
      mesh.visible=mesh.count>0;
    }
    props.delete(id);
  }
  g.room.onMessage("furniture",ids=>{for(const id of ids)remove(id)});
  return {props,dispose(){for(const mesh of meshes){mesh.removeFromParent();mesh.dispose()}props.clear()}};
}
