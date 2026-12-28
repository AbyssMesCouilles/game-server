// Lueurs éloignées uniquement. Le corps conserve ses ombres,
// son squelette et ses réactions. Les lueurs liées à plusieurs os restent seules.
import * as T from "three";
import {uploadSpan} from "./spriteBatch.js";

const CAP = 64, MIN = 3, FAR_SQ = 8 * 8;
const view = new T.Matrix4();
// À désactiver pour revenir aux lots par type sur toute la ville.
const SHARE_CITY_EYES = true;
const CITY_ROWS = 16;

// Les pupilles de la ville utilisent la même triangulation. Conserver les
// coordonnées originales en float32 (pas de remise à l'échelle à l'écran).
// Une ligne par variante : 96 positions et une couleur, soit 24,25 Kio au total.
function cityTable(group, source) {
  const geo=group.eyes.geometry, width=geo.attributes.position.count+1;
  const data=new Float32Array(CITY_ROWS*width*4);
  const texture=new T.DataTexture(data,width,CITY_ROWS,T.RGBAFormat,T.FloatType);
  const material=source.clone();
  material.customProgramCacheKey=()=>"lueurs-ville-1";
  material.onBeforeCompile=shader=>{
    source.onBeforeCompile(shader);
    shader.uniforms.zEyeRows={value:texture};
    shader.vertexShader="uniform highp sampler2D zEyeRows;\nattribute float zRow;\n"+shader.vertexShader
      .replace("#include <begin_vertex>", "vec3 transformed = texelFetch(zEyeRows, ivec2(gl_VertexID, int(zRow)), 0).xyz;")
      .replace("#include <color_vertex>", "vColor.xyz = texelFetch(zEyeRows, ivec2(textureSize(zEyeRows, 0).x - 1, int(zRow)), 0).rgb;");
  };
  geo.setAttribute("zRow",new T.InstancedBufferAttribute(new Float32Array(CAP),1).setUsage(T.DynamicDrawUsage));
  group.eyes.material=material;
  group.rows=new Map();
  group.texture=texture;
  return group;
}
function addRow(group, kit) {
  const row=group.rows.size, {position,color}=kit.eyes.attributes;
  const data=group.texture.image.data;
  let j=row*(position.count+1)*4;
  for(let i=0;i<position.count;i++,j+=4){
    data[j]=position.getX(i);data[j+1]=position.getY(i);data[j+2]=position.getZ(i);
  }
  data[j]=color.getX(0);data[j+1]=color.getY(0);data[j+2]=color.getZ(0);
  group.rows.set(kit,row);
  group.texture.needsUpdate=true;
}

export class HordeBatch {
  constructor(game, preview) {
    this.scene = game.scene;
    this.camera = game.camera;
    this.groups = new Map();
    this.batches = [];
    this.enabled = !!game.renderer.isWebGLRenderer;
    if (!this.enabled) return;
    const caps=game.renderer.capabilities;
    this.shareEyes = SHARE_CITY_EYES && game.world?.map?.id==="apocalypse" &&
      caps?.isWebGL2 && caps.vertexTextures && caps.maxAttributes>=11;
    this.material = preview.kit.eyeMat.clone();
    this.body = preview.kit.mat.clone();
    this.body.defines.PROTO_TWO_BONES = 1;
    this.material.customProgramCacheKey = () => "lueurs-horde-1";
    this.material.onBeforeCompile = shader => {
      // Même ordre des produits que sur le modèle individuel. Prémultiplier
      // la tête et la vue sur le CPU décale les contours de quelques pixels.
      shader.vertexShader = "attribute mat4 zBone, zView;\n" + shader.vertexShader
        .replace("#include <skinning_vertex>", "transformed = (zBone * vec4(transformed,1.)).xyz;")
        .replace("#include <project_vertex>", `
          vec4 mvPosition = zView * vec4(transformed,1.);
          gl_Position = projectionMatrix * mvPosition;
        `);
    };
    this.group(preview.kit); // préparer le programme au chargement
  }

  group(kit) {
    if (this.groups.has(kit)) return this.groups.get(kit);
    const src = kit.eyes, indices = src.attributes.skinIndex;
    const bone = indices.getX(0);
    for (let i = 0; i < indices.count; i++) {
      if (indices.getX(i) !== bone || src.attributes.skinWeight.getX(i) !== 1) {
        this.groups.set(kit, null);
        return null;
      }
    }
    // En cas de variante différente (couleurs par sommet, accessoires, etc.)
    // conserver un lot indépendant. Les autres cartes gardent leur chemin.
    const {position,color}=src.attributes, table=this.city;
    const shared=this.shareEyes && kit.rig[bone][0]==="gaze" &&
      color.array.every((v,i)=>v===color.array[i%3]) &&
      (!table || (table.rows.size<CITY_ROWS && table.bone===bone &&
        table.eyes.geometry.attributes.position.count===position.count &&
        table.eyes.geometry.index.count===src.index.count &&
        src.index.array.every((v,i)=>v===table.eyes.geometry.index.array[i])));
    if(shared && table){
      addRow(table,kit);
      this.groups.set(kit,table);
      return table;
    }
    const geo = new T.InstancedBufferGeometry();
    geo.setIndex(src.index.clone());
    for (const key of ["position", "color"]) geo.setAttribute(key, src.attributes[key].clone());
    for (const key of ["zBone", "zView"]) geo.setAttribute(key,
      new T.InstancedBufferAttribute(new Float32Array(CAP * 16), 16).setUsage(T.DynamicDrawUsage));
    geo.instanceCount = 0;
    const eyes = new T.Mesh(geo, this.material);
    eyes.frustumCulled = false;
    this.scene.add(eyes);
    const group = { eyes, bone, list: [] };
    if(shared){
      this.city=cityTable(group,this.material);
      addRow(group,kit);
    }
    this.batches.push(group);
    this.groups.set(kit, group);
    return group;
  }

  reset() {
    for (const group of this.batches) {
      for (const m of group.list) {
        m.eyes.visible = true;
        m.mesh.material = m.mat;
      }
      group.list.length = 0;
      group.eyes.visible = false;
    }
  }

  update(zombies, camera) {
    this.reset();
    if (!this.enabled || zombies.size < MIN) return;
    for (const {m, gold} of zombies.values()) {
      if (gold || !m.root.visible || !m.skeleton?.rig || m.root.position.distanceToSquared(camera) < FAR_SQ) continue;
      const group = this.group(m.kit);
      if (group && group.list.length < CAP) group.list.push(m);
    }
    this.camera.updateMatrixWorld();
    for (const group of this.batches) {
      if (group.list.length < MIN) continue;
      const {eyes, bone, list} = group;
      const {zBone, zView, zRow} = eyes.geometry.attributes;
      for (let i = 0; i < list.length; i++) {
        const m = list[i], data = m.skeleton;
        if(zRow)zRow.array[i]=group.rows.get(m.kit);
        data.update();
        m.root.updateMatrix();
        view.multiplyMatrices(this.camera.matrixWorldInverse, m.root.matrix).toArray(zView.array, i * 16);
        for (let j = 0; j < 16; j++) zBone.array[i * 16 + j] = data.boneMatrices[bone * 16 + j];
        const e = m.mat.emissive;
        if (!(e.r || e.g || e.b)) m.mesh.material = this.body;
        m.eyes.visible = false;
      }
      uploadSpan(zBone, 0, list.length);
      uploadSpan(zView, 0, list.length);
      if (zRow) uploadSpan(zRow, 0, list.length);
      eyes.geometry.instanceCount = list.length;
      eyes.visible = true;
    }
  }

  dispose() {
    this.reset();
    for (const group of this.batches) {
      group.eyes.removeFromParent();
      group.eyes.geometry.dispose();
      if(group.texture){group.texture.dispose();group.eyes.material.dispose();}
    }
    this.batches.length=0;
    this.city=null;
    this.groups.clear();
    this.material?.dispose(); this.body?.dispose();
  }
}
