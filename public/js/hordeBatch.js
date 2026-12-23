// Lueurs éloignées uniquement. Le corps conserve ses ombres,
// son squelette et ses réactions. Les lueurs liées à plusieurs os restent seules.
import * as T from "three";

const CAP = 64, MIN = 3, FAR_SQ = 8 * 8;
const view = new T.Matrix4();

export class HordeBatch {
  constructor(game, preview) {
    this.scene = game.scene;
    this.camera = game.camera;
    this.groups = new Map();
    this.enabled = !!game.renderer.isWebGLRenderer;
    if (!this.enabled) return;
    this.material = preview.kit.eyeMat.clone();
    this.body = preview.kit.mat.clone();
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
    this.groups.set(kit, group);
    return group;
  }

  reset() {
    for (const group of this.groups.values()) {
      if (!group) continue;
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
    for (const group of this.groups.values()) {
      if (!group || group.list.length < MIN) continue;
      const {eyes, bone, list} = group;
      const {zBone, zView} = eyes.geometry.attributes;
      for (let i = 0; i < list.length; i++) {
        const m = list[i], data = m.skeleton;
        data.update();
        m.root.updateMatrix();
        view.multiplyMatrices(this.camera.matrixWorldInverse, m.root.matrix).toArray(zView.array, i * 16);
        for (let j = 0; j < 16; j++) zBone.array[i * 16 + j] = data.boneMatrices[bone * 16 + j];
        const e = m.mat.emissive;
        if (!(e.r || e.g || e.b)) m.mesh.material = this.body;
        m.eyes.visible = false;
      }
      zBone.needsUpdate = zView.needsUpdate = true;
      eyes.geometry.instanceCount = list.length;
      eyes.visible = true;
    }
  }

  dispose() {
    this.reset();
    for (const group of this.groups.values()) {
      if (!group) continue;
      group.eyes.removeFromParent();
      group.eyes.geometry.dispose();
    }
    this.groups.clear();
    this.material?.dispose(); this.body?.dispose();
  }
}
